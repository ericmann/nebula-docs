import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setViewer: (v: { name: string; caps: Record<string, boolean> }) => void;
};

const B1 = "blockaaa0001";
const T1 = "The quick brown fox jumps over the lazy dog.";
const NARROW_TEXT = "Editing needs a wider window. You can read and comment here.";

async function openDoc(page: Page, width: number, caps: Record<string, boolean> = {}) {
  await page.setViewportSize({ width, height: 844 });
  const body = toAsciiJson({
    schemaVersion: config.body.schemaVersion,
    type: "doc",
    content: [{ type: "paragraph", attrs: { id: B1 }, content: [{ type: "text", text: T1 }] }],
  });
  await page.addInitScript(
    ({ b, c }: { b: string; c: Record<string, boolean> }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Narrow test") as { caps: Record<string, boolean> };
          const all = { ...head.caps, ...c };
          v.setHead(1, { ...head, caps: all, body: b });
          v.setViewer({ name: "You", caps: all });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(all);
        },
      });
    },
    { b: body, c: caps },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const editable = (page: Page) => page.evaluate(() => window.nebulaHarness!.editor!.isEditable);
const calls = (page: Page) => page.evaluate(() => window.nebulaHarness!.calls());

test("at 390 px wide the editor is read-only and says why", async ({ page }) => {
  await openDoc(page, 390);
  expect(await editable(page)).toBe(false);
  await expect(page.getByRole("status").filter({ hasText: NARROW_TEXT })).toBeVisible();
  // The bar: the title, the zoom control; no formatting controls, no outline.
  const bar = page.getByRole("toolbar", { name: "Formatting" });
  await expect(bar).toBeVisible();
  await expect(bar.getByText("Narrow test")).toBeVisible();
  await expect(bar.getByRole("combobox", { name: "Zoom" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Bold" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Outline" })).toBeHidden();
  await expect(page.getByRole("complementary", { name: "Page setup" })).toBeHidden();
});

test("no lock is acquired below 900 px", async ({ page }) => {
  await openDoc(page, 390);
  await page.waitForTimeout(config.save.idleMs);
  expect(await calls(page)).not.toContain("acquireLock");
  expect(await calls(page)).not.toContain("heartbeat");
});

test("pages keep their pageBox size at 390 px", async ({ page }) => {
  await openDoc(page, 390);
  const box = pageBox({ paper: "letter", orientation: "portrait", marginTopMil: config.docDefaults.marginMil, marginBottomMil: config.docDefaults.marginMil, marginLeftMil: config.docDefaults.marginMil, marginRightMil: config.docDefaults.marginMil }, config.page.dpi);
  const size = await page.locator(".nebula-pages > *").first().evaluate((el) => ({ w: (el as HTMLElement).offsetWidth, h: (el as HTMLElement).offsetHeight }));
  expect(size).toEqual({ w: box.widthPx, h: box.heightPx });
  // The desk pans sideways: the page is wider than the window.
  const desk = await page.locator(".nebula-desk").evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, overflowX: getComputedStyle(el).overflowX }));
  expect(desk.scroll).toBeGreaterThan(desk.client);
  expect(desk.overflowX).toBe("auto");
});

test("a commenter can still comment at 390 px", async ({ page }) => {
  await openDoc(page, 390, { edit: false, comment: true });
  await page.evaluate((id) => {
    const ed = window.nebulaHarness!.editor!;
    let at = -1;
    ed.state.doc.descendants((n, pos) => {
      if (n.attrs.id === id) at = pos + 1;
      return at < 0;
    });
    ed.view.focus();
    ed.commands.setTextSelection({ from: at + 4, to: at + 9 });
  }, B1);
  await expect(page.getByRole("toolbar", { name: "Formatting" }).getByRole("button", { name: "Comment on selection" })).toBeVisible();
  await page.keyboard.press("Control+Alt+m");
  const composer = page.getByRole("form", { name: "New comment" });
  await composer.getByRole("textbox", { name: "Comment" }).fill("From a phone");
  await composer.getByRole("button", { name: "Comment" }).click();
  await expect(composer).toBeHidden();
  expect(await page.evaluate(async () => (await window.nebulaHarness!.server.listThreads(1)).map((t) => t.anchor.quote))).toEqual(["quick"]);
});

test("widening past 900 px restores editing", async ({ page }) => {
  await openDoc(page, 390);
  expect(await editable(page)).toBe(false);
  await page.setViewportSize({ width: 1400, height: 900 });
  await expect.poll(() => editable(page)).toBe(true);
  expect(await calls(page)).toContain("acquireLock");
  await expect(page.getByRole("status").filter({ hasText: NARROW_TEXT })).toHaveCount(0);
  await expect(page.getByRole("toolbar", { name: "Formatting" }).getByRole("button", { name: "Bold" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Outline" })).toBeVisible();
});
