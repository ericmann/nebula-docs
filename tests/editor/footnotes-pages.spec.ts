import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

type J = Record<string, unknown>;
const text = (t: string): J => ({ type: "text", text: t });
const p = (...content: J[]): J => ({ type: "paragraph", content });
const ref = (noteId: string): J => ({ type: "footnoteRef", attrs: { noteId } });
const note = (noteId: string, t: string): J => ({ type: "footnote", attrs: { noteId }, content: [p(text(t))] });

const d = config.docDefaults;
const box = pageBox(
  { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil },
  config.page.dpi,
);
const pitch = box.heightPx + config.page.gapPx;

function filler(from: number, count: number): J[] {
  const out: J[] = [];
  for (let i = from; i < from + count; i++) {
    const ws: string[] = [];
    for (let w = 1; w <= 40; w++) ws.push(`p${i}w${w}`);
    out.push(p(text(ws.join(" "))));
  }
  return out;
}

async function openDoc(page: Page, content: J[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Footnotes test") as { caps: Record<string, boolean> };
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

// The drawn note blocks: their page (from their top in the sheet) and their numbered texts.
async function drawn(page: Page): Promise<{ page: number; notes: { n: string; text: string }[] }[]> {
  return await page.evaluate((pt) => {
    return Array.from(document.querySelectorAll<HTMLElement>(".nebula-page-overlay > .nebula-page-notes")).map((slot) => ({
      page: Math.round(parseFloat(slot.style.top) / pt) + 1,
      notes: Array.from(slot.querySelectorAll("li")).map((li) => ({ n: li.getAttribute("value") ?? "", text: (li.textContent ?? "").trim() })),
    }));
  }, pitch);
}

test("a footnote is drawn on the page of its reference", async ({ page }) => {
  await openDoc(page, [...filler(1, 14), p(text("The claim on page two"), ref("n1"), text(" ends here.")), { type: "footnotes", content: [note("n1", "Source for the claim.")] }]);
  expect(Number(await page.locator("#nebula-root").getAttribute("data-page-count"))).toBe(2);
  expect(await drawn(page)).toEqual([{ page: 2, notes: [{ n: "1", text: "Source for the claim." }] }]);
  // The container itself is out of the flow, hidden while no note is being edited and shown while one is.
  const container = page.locator(".ProseMirror ol.footnotes");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.setTextSelection(1));
  await expect.poll(() => container.evaluate((e) => getComputedStyle(e).visibility)).toBe("hidden");
  await page.locator(".nebula-page-notes-block li").first().dispatchEvent("mousedown");
  await expect.poll(() => container.evaluate((e) => getComputedStyle(e).visibility)).toBe("visible");
  const inNote = await page.evaluate(() => window.nebulaHarness!.editor!.state.selection.$from.node(1).type.name);
  expect(inNote).toBe("footnotes");
});

test("moving the reference to the next page moves the footnote", async ({ page }) => {
  await openDoc(page, [p(text("Early claim"), ref("n1"), text(".")), ...filler(1, 3), { type: "footnotes", content: [note("n1", "Moving note.")] }]);
  expect((await drawn(page)).map((b) => b.page)).toEqual([1]);
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const paras = [];
    for (let i = 0; i < 16; i++) paras.push({ type: "paragraph", content: [{ type: "text", text: `inserted paragraph ${i} `.repeat(12) }] });
    ed.chain().insertContentAt(0, paras).run();
  });
  await settle(page);
  const blocks = await drawn(page);
  expect(blocks.length).toBe(1);
  expect(blocks[0]!.page).toBeGreaterThan(1);
  expect(blocks[0]!.notes).toEqual([{ n: "1", text: "Moving note." }]);
});

test("two notes on a page are drawn in reference order under one rule", async ({ page }) => {
  await openDoc(page, [
    p(text("First claim"), ref("a"), text(" and second claim"), ref("b"), text(".")),
    ...filler(1, 2),
    { type: "footnotes", content: [note("a", "Note A."), note("b", "Note B.")] },
  ]);
  expect(await drawn(page)).toEqual([
    {
      page: 1,
      notes: [
        { n: "1", text: "Note A." },
        { n: "2", text: "Note B." },
      ],
    },
  ]);
  const rule = await page.locator(".nebula-page-notes-block").evaluate((b) => {
    const before = getComputedStyle(b, "::before");
    return { width: before.width, border: before.borderTopWidth };
  });
  expect(rule).toEqual({ width: "160px", border: "1px" });
  await expect(page.locator(".nebula-page-notes-block")).toHaveCount(1);
});

test("the page body ends above the footnotes", async ({ page }) => {
  const long = "A long note that wraps over several lines of the footnote area. ".repeat(6);
  await openDoc(page, [p(text("Claim"), ref("n1"), text(".")), ...filler(1, 16), { type: "footnotes", content: [note("n1", long)] }]);
  const geo = await page.evaluate((pt) => {
    const sheet = document.querySelector(".nebula-sheet")!.getBoundingClientRect().top;
    const block = document.querySelector(".nebula-page-notes-block")!.getBoundingClientRect().top - sheet;
    let bottom = 0;
    const walker = document.createTreeWalker(document.querySelector(".ProseMirror")!, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.closest("ol.footnotes, [data-paging]")) continue;
      range.selectNodeContents(n);
      for (const r of Array.from(range.getClientRects())) {
        const y = r.bottom - sheet;
        if (r.top - sheet < pt && y > bottom) bottom = y;
      }
    }
    return { block, bottom };
  }, pitch);
  expect(geo.bottom).toBeLessThanOrEqual(geo.block + 0.5);
  expect(geo.block).toBeLessThan(box.heightPx - box.bottom);
});

function table(rows: number): J {
  const cell = (type: string, t: string) => ({ type, content: [p(text(t))] });
  const content = [{ type: "tableRow", content: [cell("tableHeader", "Header A"), cell("tableHeader", "Header B")] }];
  for (let r = 1; r <= rows; r++) content.push({ type: "tableRow", content: [cell("tableCell", `r${r}a`), cell("tableCell", `r${r}b`)] });
  return { type: "table", content };
}

test("a table that crosses a page repeats its header row", async ({ page }) => {
  await openDoc(page, [...filler(1, 6), table(30), p(text("after the table"))]);
  expect(Number(await page.locator("#nebula-root").getAttribute("data-page-count"))).toBeGreaterThan(1);
  const rowBreaks = await page.evaluate(() => window.nebulaDocs!.pageBreaks().filter((b) => b.beforeRow > 0).length);
  expect(rowBreaks).toBeGreaterThan(0);
  const repeat = page.locator(".nebula-page-overlay > .nebula-repeat-header");
  await expect(repeat).toHaveCount(rowBreaks);
  await expect(repeat.first()).toContainText("Header A");
  const geo = await page.evaluate(() => {
    const sheet = document.querySelector(".nebula-sheet")!.getBoundingClientRect().top;
    const head = document.querySelector(".nebula-page-overlay > .nebula-repeat-header")!.getBoundingClientRect();
    const breaks = window.nebulaDocs!.pageBreaks();
    const rowBreak = breaks.find((b) => b.beforeRow > 0)!;
    const row = document.querySelectorAll(".ProseMirror table tr")[rowBreak.beforeRow]!;
    const cellText = row.querySelector("p")!.getBoundingClientRect().top;
    return { headTop: head.top - sheet, headBottom: head.bottom - sheet, rowText: cellText - sheet };
  });
  expect(geo.headTop).toBeCloseTo(pitch + box.top, 0);
  expect(geo.rowText).toBeGreaterThanOrEqual(geo.headBottom - 0.5);
});

test("the repeated header is not in the saved document", async ({ page }) => {
  await openDoc(page, [...filler(1, 6), table(30), p(text("after the table"))]);
  expect(await page.locator(".nebula-repeat-header").count()).toBeGreaterThan(0);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.keyboard.type(" saved");
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => window.nebulaHarness!.server.saved(1).includes("saved"));
  const body = await page.evaluate(() => window.nebulaHarness!.server.saved(1));
  expect(body.split("Header A").length - 1).toBe(1);
  expect(body).not.toContain("repeat");
  expect(await page.locator(".ProseMirror .nebula-repeat-header").count()).toBe(0);
});
