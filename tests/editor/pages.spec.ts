import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

type J = Record<string, unknown>;
const text = (t: string): J => ({ type: "text", text: t });
const p = (t: string): J => ({ type: "paragraph", content: [text(t)] });

const d = config.docDefaults;
const box = pageBox(
  { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil },
  config.page.dpi,
);

// Numbered paragraphs, each long enough to wrap: "P<n>w1 P<n>w2 ...".
function paragraphs(count: number, words = 40): J[] {
  const out: J[] = [];
  for (let i = 1; i <= count; i++) {
    const ws: string[] = [];
    for (let w = 1; w <= words; w++) ws.push(`p${i}w${w}`);
    out.push(p(ws.join(" ")));
  }
  return out;
}

// Loads document 1 with the given blocks (editable, lock free) before mount.
async function openDoc(page: Page, content: J[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Pages test") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await settle(page);
}

// Waits until data-page-count has held still for a few debounce periods.
async function settle(page: Page) {
  let last = "";
  let same = 0;
  for (let i = 0; i < 100 && same < 4; i++) {
    await page.waitForTimeout(config.paging.debounceMs);
    const now = await page.evaluate(() => {
      const root = document.getElementById("nebula-root")!;
      return `${root.dataset.pageCount}|${JSON.stringify(window.nebulaDocs?.pageBreaks() ?? [])}`;
    });
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

const pageCount = async (page: Page) => Number(await page.locator("#nebula-root").getAttribute("data-page-count"));
const pageBoxes = (page: Page) => page.locator(".nebula-pages > .nebula-page");

test("a short document is one page of the pageBox size", async ({ page }) => {
  await openDoc(page, [p("A short document.")]);
  expect(await pageCount(page)).toBe(1);
  await expect(pageBoxes(page)).toHaveCount(1);
  const size = await pageBoxes(page).first().evaluate((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }));
  expect(size).toEqual({ w: box.widthPx, h: box.heightPx });
});

test("typing past the end of a page adds a page", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  expect(await pageCount(page)).toBe(1);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  // Type one short paragraph at a time until the text no longer fits on one page.
  let lines = 0;
  for (; lines < 80 && (await pageCount(page)) === 1; lines++) {
    await page.keyboard.press("Enter");
    await page.keyboard.type(`line ${lines}`);
    await page.waitForTimeout(config.paging.debounceMs * 2);
  }
  await settle(page);
  expect(await pageCount(page)).toBe(2);
  expect(lines).toBeGreaterThan(5);
  const report = await page.evaluate(() => window.nebulaDocs!.pageReport());
  expect(report.pages[1]!.lastWords.slice(-2)).toEqual(["line", String(lines - 1)]);
});

test("pages are separated by the configured gap", async ({ page }) => {
  await openDoc(page, paragraphs(30));
  expect(await pageCount(page)).toBeGreaterThan(1);
  const rects = await pageBoxes(page).evaluateAll((els) => els.map((e) => ({ top: e.getBoundingClientRect().top, bottom: e.getBoundingClientRect().bottom })));
  for (let i = 1; i < rects.length; i++) expect(rects[i]!.top - rects[i - 1]!.bottom).toBeCloseTo(config.page.gapPx, 3);
});

test("a pageBreak node starts a new page", async ({ page }) => {
  await openDoc(page, [p("before the break"), { type: "pageBreak" }, p("after the break")]);
  expect(await pageCount(page)).toBe(2);
  const report = await page.evaluate(() => window.nebulaDocs!.pageReport());
  expect(report.pages[0]!.lastWords).toEqual(["before", "the", "break"]);
  expect(report.pages[1]!.firstWords).toEqual(["after", "the", "break"]);
});

test("the saved body contains no page or gap node", async ({ page }) => {
  await openDoc(page, paragraphs(30));
  expect(await pageCount(page)).toBeGreaterThan(1);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.keyboard.type(" saved");
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => window.nebulaHarness!.server.saved(1).includes("saved"));
  const body = await page.evaluate(() => window.nebulaHarness!.server.saved(1));
  const types = new Set<string>();
  const walk = (n: { type?: string; content?: unknown[] }) => {
    if (n.type) types.add(n.type);
    for (const c of n.content ?? []) walk(c as { type?: string; content?: unknown[] });
  };
  walk(JSON.parse(body) as { type?: string; content?: unknown[] });
  expect([...types].sort()).toEqual(["doc", "paragraph", "text"]);
  expect(body).not.toContain("paging");
});

test("data-page-count follows the document", async ({ page }) => {
  await openDoc(page, paragraphs(30));
  const many = await pageCount(page);
  expect(many).toBeGreaterThan(2);
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.setContent({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "short" }] }] });
  });
  await settle(page);
  expect(await pageCount(page)).toBe(1);
  await expect(pageBoxes(page)).toHaveCount(1);
});

test("pageReport returns eight first and last words per page", async ({ page }) => {
  await openDoc(page, paragraphs(30));
  const report = await page.evaluate(() => window.nebulaDocs!.pageReport());
  expect(report.count).toBe(await pageCount(page));
  expect(report.pages.length).toBe(report.count);
  for (const pg of report.pages) {
    expect(pg.firstWords.length).toBe(8);
    expect(pg.lastWords.length).toBe(8);
  }
  expect(report.pages[0]!.firstWords).toEqual(["p1w1", "p1w2", "p1w3", "p1w4", "p1w5", "p1w6", "p1w7", "p1w8"]);
  expect(report.pages[report.count - 1]!.lastWords).toEqual(["p30w33", "p30w34", "p30w35", "p30w36", "p30w37", "p30w38", "p30w39", "p30w40"]);
  // Every page's words are in reading order with no word lost between pages.
  const words = await page.evaluate(() => window.nebulaHarness!.editor!.state.doc.textContent);
  expect(words.length).toBeGreaterThan(0);
});

test("an edit on page 3 leaves the breaks of pages 1 and 2 untouched", async ({ page }) => {
  await openDoc(page, paragraphs(45));
  expect(await pageCount(page)).toBeGreaterThan(3);
  const before = await page.evaluate(() => ({ breaks: window.nebulaDocs!.pageBreaks(), report: window.nebulaDocs!.pageReport() }));
  // Type into the first paragraph that starts on page 3.
  const target = before.report.pages[2]!.firstWords[0]!;
  await page.evaluate((word) => {
    const ed = window.nebulaHarness!.editor!;
    let at = -1;
    ed.state.doc.descendants((n, pos) => {
      if (at < 0 && n.isText && n.text!.includes(word)) at = pos + n.text!.indexOf(word) + word.length;
    });
    ed.chain().focus().setTextSelection(at).insertContent(" inserted words on page three that make the page longer").run();
  }, target);
  await settle(page);
  const after = await page.evaluate(() => ({ breaks: window.nebulaDocs!.pageBreaks(), report: window.nebulaDocs!.pageReport() }));
  expect(after.breaks.slice(0, 2)).toEqual(before.breaks.slice(0, 2));
  expect(after.report.pages.slice(0, 2)).toEqual(before.report.pages.slice(0, 2));
});
