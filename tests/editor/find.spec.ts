import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
};

const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

// Loads document 1 with the given blocks before mount (see tests/editor/editor-core.spec.ts).
async function openDoc(page: Page, content: unknown[], caps: Record<string, boolean> = {}) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    ({ b, c }: { b: string; c: Record<string, boolean> }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Find test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify({ ...head.caps, ...c });
        },
      });
    },
    { b: body, c: caps },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const doc = () => [p("The cat sat. A cat ran."), p("No match here."), { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Cat facts" }] }];

const panel = (page: Page) => page.getByRole("search", { name: "Find and replace" });
const count = (page: Page) => panel(page).getByRole("status");
const editorText = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.editor!.getText({ blockSeparator: "|" }));
const currentText = async (page: Page) => await page.locator(".nebula-find-current").allTextContents();
const selected = async (page: Page) =>
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const { from, to } = ed.state.selection;
    return { from, to, text: ed.state.doc.textBetween(from, to) };
  });

async function openFind(page: Page, replace = false) {
  await page.locator(".nebula-editor").click();
  await page.keyboard.press(replace ? "Control+Shift+h" : "Control+f");
  await expect(panel(page).getByRole("textbox", { name: "Find" })).toBeFocused();
}

test("typing a needle highlights every match and shows the count", async ({ page }) => {
  await openDoc(page, doc());
  await openFind(page);
  await page.keyboard.type("cat");
  await expect(page.locator(".nebula-find-match")).toHaveCount(3);
  await expect(count(page)).toHaveText("1 of 3");
  await expect(count(page)).toHaveAttribute("aria-live", "polite");
  expect(await currentText(page)).toEqual(["cat"]);
  await page.keyboard.type("z");
  await expect(page.locator(".nebula-find-match")).toHaveCount(0);
  await expect(count(page)).toHaveText("No matches");
});

test("Next and Previous move the current match and wrap", async ({ page }) => {
  await openDoc(page, doc());
  await openFind(page);
  await page.keyboard.type("cat");
  const next = panel(page).getByRole("button", { name: "Next" });
  const prev = panel(page).getByRole("button", { name: "Previous" });
  const first = await selected(page);
  await next.click();
  await expect(count(page)).toHaveText("2 of 3");
  const second = await selected(page);
  expect(second.from).toBeGreaterThan(first.from);
  await next.click();
  await expect(count(page)).toHaveText("3 of 3");
  expect((await selected(page)).text).toBe("Cat");
  await next.click();
  await expect(count(page)).toHaveText("1 of 3");
  expect((await selected(page)).from).toBe(first.from);
  await prev.click();
  await expect(count(page)).toHaveText("3 of 3");
  // Enter and Shift+Enter in the field do the same.
  await panel(page).getByRole("textbox", { name: "Find" }).press("Enter");
  await expect(count(page)).toHaveText("1 of 3");
  await panel(page).getByRole("textbox", { name: "Find" }).press("Shift+Enter");
  await expect(count(page)).toHaveText("3 of 3");
});

test("Match case narrows the matches", async ({ page }) => {
  await openDoc(page, doc());
  await openFind(page);
  await page.keyboard.type("Cat");
  await expect(count(page)).toHaveText("1 of 3");
  await panel(page).getByRole("checkbox", { name: "Match case" }).check();
  await expect(count(page)).toHaveText("1 of 1");
  expect(await currentText(page)).toEqual(["Cat"]);
});

test("Replace changes one match and moves on", async ({ page }) => {
  await openDoc(page, doc());
  await openFind(page, true);
  await page.keyboard.type("cat");
  await panel(page).getByRole("textbox", { name: "Replace with" }).fill("dog");
  await panel(page).getByRole("button", { name: "Replace", exact: true }).click();
  expect(await editorText(page)).toBe("The dog sat. A cat ran.|No match here.|Cat facts");
  await expect(count(page)).toHaveText("1 of 2");
  expect(await currentText(page)).toEqual(["cat"]);
  expect((await selected(page)).from).toBeGreaterThan(5);
  await panel(page).getByRole("button", { name: "Replace", exact: true }).click();
  expect(await editorText(page)).toBe("The dog sat. A dog ran.|No match here.|Cat facts");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.undo());
  expect(await editorText(page)).toBe("The dog sat. A cat ran.|No match here.|Cat facts");
});

test("Replace all changes every match and one undo restores them", async ({ page }) => {
  await openDoc(page, doc());
  await openFind(page, true);
  await page.keyboard.type("cat");
  await panel(page).getByRole("textbox", { name: "Replace with" }).fill("bird");
  await panel(page).getByRole("button", { name: "Replace all" }).click();
  expect(await editorText(page)).toBe("The bird sat. A bird ran.|No match here.|bird facts");
  await expect(count(page)).toHaveText("No matches");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.undo());
  expect(await editorText(page)).toBe("The cat sat. A cat ran.|No match here.|Cat facts");
  // Escape closes the panel and returns focus to the editor.
  await panel(page).getByRole("textbox", { name: "Find" }).press("Escape");
  await expect(panel(page)).toBeHidden();
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
  await expect(page.locator(".nebula-find-match")).toHaveCount(0);
});

test("highlights are not part of the saved document", async ({ page }) => {
  await openDoc(page, doc());
  const before = await page.evaluate(() => JSON.stringify(window.nebulaHarness!.editor!.getJSON()));
  await openFind(page);
  await page.keyboard.type("cat");
  await expect(page.locator(".nebula-find-match")).toHaveCount(3);
  const during = await page.evaluate(() => JSON.stringify(window.nebulaHarness!.editor!.getJSON()));
  expect(during).toBe(before);
  expect(during).not.toContain("find");
  await page.keyboard.press("Control+s");
  await expect(page.locator("[data-nebula-save-state]")).toHaveText(/Saved/);
  const saved = await page.evaluate(() => window.nebulaHarness!.server.saved(1));
  expect(saved).not.toContain("nebula-find");
  expect(saved).not.toContain("FFE58A");
});

test("replace is disabled when read-only", async ({ page }) => {
  await openDoc(page, doc(), { edit: false });
  await page.locator(".nebula-editor").click();
  await page.keyboard.press("Control+Shift+h");
  await expect(panel(page)).toBeVisible();
  await panel(page).getByRole("textbox", { name: "Find" }).fill("cat");
  await expect(count(page)).toHaveText("1 of 3");
  await expect(panel(page).getByRole("textbox", { name: "Replace with" })).toBeDisabled();
  await expect(panel(page).getByRole("button", { name: "Replace", exact: true })).toBeDisabled();
  await expect(panel(page).getByRole("button", { name: "Replace all" })).toBeDisabled();
  expect(await editorText(page)).toBe("The cat sat. A cat ran.|No match here.|Cat facts");
});
