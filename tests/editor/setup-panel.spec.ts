import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";

type J = Record<string, unknown>;

const d = config.docDefaults;
const letter: PageSetup = {
  paper: "letter",
  orientation: "portrait",
  marginTopMil: d.marginMil,
  marginBottomMil: d.marginMil,
  marginLeftMil: d.marginMil,
  marginRightMil: d.marginMil,
};

function paragraphs(count: number): J[] {
  const out: J[] = [];
  for (let i = 1; i <= count; i++) {
    const ws: string[] = [];
    for (let w = 1; w <= 40; w++) ws.push(`p${i}w${w}`);
    out.push({ type: "paragraph", content: [{ type: "text", text: ws.join(" ") }] });
  }
  return out;
}

async function openDoc(page: Page, content: J[], opts: { openPanel?: boolean } = {}) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    (o: { b: string; openPanel: boolean }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
          stored = v;
          const head = v.emptyHead("Setup test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: o.b });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
          if (o.openPanel) root.dataset.openPanel = "setup";
        },
      });
    },
    { b: body, openPanel: opts.openPanel === true },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await settle(page);
}

async function settle(page: Page) {
  let last = "";
  let same = 0;
  for (let i = 0; i < 100 && same < 4; i++) {
    await page.waitForTimeout(config.paging.debounceMs);
    const now = await page.evaluate(() => `${document.getElementById("nebula-root")!.dataset.pageCount}|${JSON.stringify(window.nebulaDocs?.pageBreaks() ?? [])}`);
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

const panel = (page: Page) => page.getByRole("complementary", { name: "Page setup" });
const pageCount = async (page: Page) => Number(await page.locator("#nebula-root").getAttribute("data-page-count"));

async function openPanel(page: Page) {
  await page.getByRole("button", { name: "Page setup" }).click();
  await expect(panel(page)).toBeVisible();
}

async function setField(page: Page, label: string, value: string) {
  const input = panel(page).getByLabel(label, { exact: true });
  await input.fill(value);
  await input.press("Enter");
  await settle(page);
}

test("changing the left margin to 1.5 in changes the text width and repaginates", async ({ page }) => {
  await openDoc(page, paragraphs(20));
  const before = { count: await pageCount(page), width: await page.locator(".ProseMirror").evaluate((e) => e.getBoundingClientRect().width) };
  await openPanel(page);
  await setField(page, "Left", "1.5 in");
  const after = { count: await pageCount(page), width: await page.locator(".ProseMirror").evaluate((e) => e.getBoundingClientRect().width) };
  const wider = pageBox({ ...letter, marginLeftMil: 1500 }, config.page.dpi);
  expect(after.width).toBe(wider.textWidthPx);
  expect(before.width).toBe(pageBox(letter, config.page.dpi).textWidthPx);
  expect(after.count).toBeGreaterThan(before.count);
  await expect(panel(page).getByLabel("Left", { exact: true })).toHaveValue("1.5 in");
});

test("switching to A4 resizes the pages", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  await openPanel(page);
  await panel(page).getByLabel("Paper").selectOption("a4");
  await settle(page);
  const a4 = pageBox({ ...letter, paper: "a4" }, config.page.dpi);
  const size = await page.locator(".nebula-pages > .nebula-page").first().evaluate((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }));
  expect(size).toEqual({ w: a4.widthPx, h: a4.heightPx });
  await expect(page.locator(".nebula-paper-line")).toHaveText("A4 · 210 x 297 mm · 25.4 mm margins");
});

test("landscape swaps the page's width and height", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  await openPanel(page);
  await panel(page).getByRole("button", { name: "Landscape" }).click();
  await settle(page);
  const box = pageBox(letter, config.page.dpi);
  const size = await page.locator(".nebula-pages > .nebula-page").first().evaluate((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }));
  expect(size).toEqual({ w: box.heightPx, h: box.widthPx });
  await expect(panel(page).getByRole("button", { name: "Landscape" })).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page).getByRole("button", { name: "Portrait" })).toHaveAttribute("aria-pressed", "false");
});

test("a margin under the minimum shows a sentence and is not saved", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  await openPanel(page);
  await setField(page, "Top", "0.1 in");
  const top = panel(page).getByLabel("Top", { exact: true });
  await expect(top.locator("xpath=following-sibling::p[@role='alert']")).toHaveText(/^Margins must be at least 0\.25 in\.$/);
  await page.waitForTimeout(config.save.idleMs + 300);
  const calls = await page.evaluate(() => window.nebulaHarness!.calls().filter((c) => c === "saveSetup").length);
  expect(calls).toBe(0);
  const head = await page.evaluate(async () => (await window.nebulaHarness!.server.readHead(1)).setup.page.marginTopMil);
  expect(head).toBe(d.marginMil);
  // The pages keep the old margin.
  expect(await page.locator(".nebula-sheet").evaluate((e) => getComputedStyle(e).paddingTop)).toBe(`${pageBox(letter, config.page.dpi).top}px`);
});

test("margin guides show only while the panel is open", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  const guide = () => page.locator(".nebula-pages > .nebula-page").first().evaluate((e) => getComputedStyle(e, "::after").borderTopStyle);
  expect(await guide()).not.toBe("dashed");
  await openPanel(page);
  expect(await guide()).toBe("dashed");
  const inset = await page.locator(".nebula-pages > .nebula-page").first().evaluate((e) => getComputedStyle(e, "::after").left);
  expect(inset).toBe(`${pageBox(letter, config.page.dpi).left}px`);
  await panel(page).getByRole("button", { name: "Done" }).click();
  await expect(panel(page)).toBeHidden();
  expect(await guide()).not.toBe("dashed");
  await page.emulateMedia({ media: "print" });
  await openPanel(page);
  expect(await page.locator(".nebula-pages > .nebula-page").first().evaluate((e) => getComputedStyle(e, "::after").display)).toBe("none");
});

test("a change is saved through saveSetup", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  await openPanel(page);
  await setField(page, "Header", "Quarterly plan");
  await setField(page, "Bottom", "30 mm");
  await page.waitForFunction(() => window.nebulaHarness!.calls().includes("saveSetup"), null, { timeout: config.save.idleMs * 3 });
  const setup = await page.evaluate(async () => (await window.nebulaHarness!.server.readHead(1)).setup);
  expect(setup.headerText).toBe("Quarterly plan");
  expect(setup.page.marginBottomMil).toBe(Math.round((30 / 25.4) * 1000));
  const saves = await page.evaluate(() => window.nebulaHarness!.calls().filter((c) => c === "saveSetup").length);
  expect(saves).toBe(1);
});

test("header, footer and the first-page rule update the furniture at once", async ({ page }) => {
  await openDoc(page, [...paragraphs(1), { type: "pageBreak" }, ...paragraphs(1)]);
  await openPanel(page);
  await setField(page, "Header", "Running head");
  await panel(page).getByLabel("Footer").selectOption("x_of_y_right");
  await settle(page);
  const pages = page.locator(".nebula-pages > .nebula-page");
  await expect(pages.nth(0).locator(".nebula-page-header")).toHaveCount(0);
  await expect(pages.nth(1).locator(".nebula-page-header")).toHaveText("Running head");
  await expect(pages.nth(1).locator(".nebula-page-footer")).toHaveText("Page 2 of 2");
  await panel(page).getByLabel("No header on the first page").uncheck();
  await settle(page);
  await expect(pages.nth(0).locator(".nebula-page-header")).toHaveText("Running head");
  await expect(pages.nth(0).locator(".nebula-page-footer")).toHaveText("Page 1 of 2");
});

test("the panel opens from data-open-panel", async ({ page }) => {
  await openDoc(page, paragraphs(2), { openPanel: true });
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByLabel("Paper")).toHaveValue("letter");
  await expect(panel(page).getByLabel("Left", { exact: true })).toHaveValue("1 in");
  // The status bar's paper line opens it as well.
  await panel(page).getByRole("button", { name: "Done" }).click();
  await expect(panel(page)).toBeHidden();
  await expect(page.locator(".nebula-paper-line")).toHaveText("Letter · 8.5 x 11 in · 1 in margins");
  await page.locator(".nebula-paper-line").click();
  await expect(panel(page)).toBeVisible();
});
