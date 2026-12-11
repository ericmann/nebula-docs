import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";

type J = { type: string; attrs?: Record<string, unknown>; content?: J[]; text?: string };

type Load = { body: string; setup?: PageSetup; caps?: Record<string, boolean> };

// Opens the harness as a real page would: before mount, the head of document 1 is replaced and the root gets
// data-doc-id and data-caps. The harness assigns window.nebulaHarness just before it mounts, so a setter
// installed by an init script runs at exactly that moment.
async function openDoc(page: Page, load: Load) {
  await page.addInitScript((l: Load) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Core test") as { setup: { page: PageSetup }; caps: Record<string, boolean> };
        if (l.setup) head.setup.page = l.setup;
        v.setHead(1, { ...head, body: l.body });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify({ ...head.caps, ...(l.caps ?? {}) });
      },
    });
  }, load);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

async function json(page: Page): Promise<J> {
  return (await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J;
}

async function focusEnd(page: Page) {
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

const emptyBody = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [] });

test("the editor loads the head body", async ({ page }) => {
  const body = toAsciiJson({
    schemaVersion: config.body.schemaVersion,
    type: "doc",
    attrs: { bodyFont: "Geist", bodySizePt: 12 },
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Plan" }] },
      { type: "paragraph", content: [{ type: "text", text: "Café numbers" }] },
    ],
  });
  await openDoc(page, { body });
  const doc = await json(page);
  expect(doc.content!.map((n) => n.type)).toEqual(["heading", "paragraph"]);
  expect(doc.content![1]!.content![0]!.text).toBe("Café numbers");
  expect(doc.attrs).toMatchObject({ bodyFont: "Geist", bodySizePt: 12 });
  await expect(page.locator(".nebula-editor")).toContainText("Café numbers");
  const sizeVar = await page.evaluate(() => document.querySelector<HTMLElement>(".nebula-sheet")!.style.getPropertyValue("--nebula-doc-size"));
  expect(sizeVar).toBe("12pt");
  // Loading is not an undoable step.
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.can().undo())).toBe(false);
});

test("an empty document shows one paragraph", async ({ page }) => {
  await openDoc(page, { body: emptyBody });
  const doc = await json(page);
  expect(doc.content!.map((n) => n.type)).toEqual(["paragraph"]);
  expect(doc.content![0]!.content ?? []).toEqual([]);
  await expect(page.locator(".nebula-editor p")).toHaveCount(1);
});

test("the sheet is as wide as pageBox says", async ({ page }) => {
  const setup: PageSetup = { paper: "a4", orientation: "landscape", marginTopMil: 750, marginBottomMil: 750, marginLeftMil: 1250, marginRightMil: 500 };
  await openDoc(page, { body: emptyBody, setup });
  const box = pageBox(setup, config.page.dpi);
  const got = await page.evaluate(() => {
    const sheet = document.querySelector<HTMLElement>(".nebula-sheet")!;
    const cs = getComputedStyle(sheet);
    const editor = document.querySelector<HTMLElement>(".nebula-editor")!;
    return {
      width: sheet.getBoundingClientRect().width,
      left: cs.paddingLeft,
      right: cs.paddingRight,
      text: editor.getBoundingClientRect().width,
    };
  });
  expect(got.width).toBe(box.widthPx);
  expect(got.left).toBe(box.left + "px");
  expect(got.right).toBe(box.right + "px");
  expect(got.text).toBe(box.textWidthPx);
  // The frame around it.
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toHaveCount(1);
  expect(await page.locator(".nebula-toolbar").evaluate((e) => e.getBoundingClientRect().height)).toBe(40);
  expect(await page.locator(".nebula-outline").evaluate((e) => e.getBoundingClientRect().width)).toBe(200);
  expect(await page.locator(".nebula-status").evaluate((e) => e.getBoundingClientRect().height)).toBe(26);
  const desk = page.getByLabel("Document pages");
  await expect(desk).toHaveAttribute("tabindex", "0");
  expect(await desk.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(238, 240, 242)");
});

test("typing '# ' starts a heading and '- ' a bulleted list", async ({ page }) => {
  await openDoc(page, { body: emptyBody });
  await focusEnd(page);
  await page.keyboard.type("# Title here");
  await page.keyboard.press("Enter");
  await page.keyboard.type("- first item");
  const doc = await json(page);
  expect(doc.content![0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
  expect(doc.content![0]!.content![0]!.text).toBe("Title here");
  expect(doc.content![1]!.type).toBe("bulletList");
  expect(JSON.stringify(doc.content![1])).toContain("first item");
});

test("**bold** and *italic* autoformat", async ({ page }) => {
  await openDoc(page, { body: emptyBody });
  await focusEnd(page);
  await page.keyboard.type("a **strong** and *slanted* word");
  const doc = await json(page);
  const inline = doc.content![0]!.content!;
  const strong = inline.find((n) => n.text === "strong") as J & { marks?: { type: string }[] };
  const slanted = inline.find((n) => n.text === "slanted") as J & { marks?: { type: string }[] };
  expect(strong.marks!.map((m) => m.type)).toEqual(["bold"]);
  expect(slanted.marks!.map((m) => m.type)).toEqual(["italic"]);
  expect(JSON.stringify(doc)).not.toContain("*");
});

test("undo and redo restore typed text", async ({ page }) => {
  await openDoc(page, { body: emptyBody });
  await focusEnd(page);
  await page.keyboard.type("hello");
  await page.waitForTimeout(700);
  await page.keyboard.type(" world");
  const text = async () => await page.evaluate(() => window.nebulaHarness!.editor!.getText());
  expect(await text()).toBe("hello world");
  await page.keyboard.press("Control+z");
  expect(await text()).toBe("hello");
  await page.keyboard.press("Control+Shift+z");
  expect(await text()).toBe("hello world");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  expect(await text()).toBe("");
});

test("without caps.edit the editor is read-only", async ({ page }) => {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Fixed" }] }] });
  await openDoc(page, { body, caps: { edit: false } });
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.isEditable)).toBe(false);
  await expect(page.locator(".nebula-editor")).toHaveAttribute("contenteditable", "false");
  await page.locator(".nebula-editor p").click();
  await page.keyboard.type("more");
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).toBe("Fixed");
});

// Document 1 whose first readHead fails with `code`.
async function openFailing(page: import("@playwright/test").Page, code: string) {
  await page.addInitScript((c: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => unknown; setHead: (id: number, h: unknown) => void; failNext: (m: string, c: string) => void }) => {
        stored = v;
        v.setHead(1, v.emptyHead("Failing"));
        v.failNext("readHead", c);
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
      },
    });
  }, code);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "error");
}

test("a not_found head shows the page-not-found message", async ({ page }) => {
  await openFailing(page, "not_found");
  const notice = page.getByRole("alert").filter({ hasText: "Page not found" });
  await expect(notice.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(notice).toContainText("The page does not exist, or you do not have access to it.");
  await expect(notice.getByRole("link", { name: "Go to your documents" })).toHaveAttribute("href", "/home/");
  await expect(notice.getByRole("button", { name: "Reload" })).toBeVisible();
});

test("a failed head shows the error message with Reload", async ({ page }) => {
  await openFailing(page, "network");
  const notice = page.getByRole("alert").filter({ hasText: "Something went wrong" });
  await expect(notice.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(notice).toContainText("Your documents are safe. Try again in a moment.");
  await expect(notice).not.toContainText("network");
  const reload = notice.getByRole("button", { name: "Reload" });
  await expect(reload).toBeVisible();
  // Reload asks the page again; the second read succeeds and the document opens.
  await Promise.all([page.waitForEvent("load"), reload.click()]);
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded !== undefined);
});
