// The page-fidelity test (docs/SPEC.md 6.5 "Page-fidelity test"): for each fixture of docs/fixtures/fidelity/, what
// the editor reports on screen (window.nebulaDocs.pageReport()) is what Chromium prints through the print layout
// (client/platform/print.ts): the same page count and the same first and last eight words on every page; and the
// editor's report is identical at zoom 50 and 200.
//
// Excluded on both sides by one rule: every word drawn in the page overlay (header, footer, page numbers, the notes
// at the foot of their pages and the repeated table header rows), every word of the footnotes container and of a
// table's header cells, and every bare number (footnote markers are CSS counters, page numbers are digits). Fixture
// words are a stem and a running number, so no body word is excluded by accident.
import { expect, test, type Page } from "@playwright/test";
import type { PageReport } from "../../client/editor/pageReport";
import { config } from "../../sp/lib/config";
import { pdfPages } from "./lib/pdfText";

const FIXTURES = ["plain-50", "tables", "footnotes", "images", "a4-750"];
const WORDS = 8;
const MINUTES = 60 * 1000;

async function openFixture(page: Page, name: string): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  await page.goto(`harness/index.html?fixture=${name}`);
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.setTextSelection(1));
  await settle(page);
}

// Waits until the pagination has run and its result has stopped changing.
async function settle(page: Page): Promise<void> {
  let last = "";
  for (;;) {
    await page.waitForTimeout(config.paging.debounceMs * 6);
    const now = JSON.stringify(await report(page));
    if (now === last) return;
    last = now;
  }
}

function report(page: Page): Promise<PageReport> {
  return page.evaluate(() => window.nebulaDocs!.pageReport());
}

// The words excluded on both sides (see the header comment).
async function excludedWords(page: Page): Promise<Set<string>> {
  const words = await page.evaluate(() => {
    const out: string[] = [];
    const sources = document.querySelectorAll(".nebula-page-overlay, .nebula-editor ol.footnotes, .nebula-editor table th");
    // Text node by text node: textContent would glue the last word of one note to the next note's number.
    for (const el of Array.from(sources)) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) out.push(...(n.textContent ?? "").split(/\s+/));
    }
    return out.filter((w) => w !== "");
  });
  return new Set(words);
}

function keep(excluded: Set<string>): (w: string) => boolean {
  return (w) => !excluded.has(w) && !/^\d+\.?$/.test(w);
}

async function printedPages(page: Page): Promise<string[][]> {
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await page.waitForFunction(() => (window as unknown as { printed: number }).printed > 0);
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  return (await pdfPages(pdf)).map((p) => p.words);
}

for (const name of FIXTURES) {
  test(`${name}: PDF pages equal editor pages`, async ({ page }) => {
    test.setTimeout(4 * MINUTES);
    await openFixture(page, name);
    const editor = await report(page);
    const excluded = await excludedWords(page);
    const ok = keep(excluded);
    const printed = await printedPages(page);
    expect(printed.length).toBe(editor.count);
    const failures: string[] = [];
    editor.pages.forEach((p, i) => {
      const words = (printed[i] ?? []).filter(ok);
      const first = p.firstWords.filter(ok);
      const last = p.lastWords.filter(ok);
      // The editor's eight words, less the excluded ones, against the PDF's words in the same places.
      const pdfFirst = words.slice(0, first.length);
      const pdfLast = last.length === 0 ? [] : words.slice(-last.length);
      if (p.firstWords.length === WORDS && first.length === 0) failures.push(`page ${i + 1}: no comparable first words`);
      if (JSON.stringify(first) !== JSON.stringify(pdfFirst) || JSON.stringify(last) !== JSON.stringify(pdfLast)) {
        failures.push(`page ${i + 1}: editor ${first.join(" ")} ... ${last.join(" ")} | pdf ${pdfFirst.join(" ")} ... ${pdfLast.join(" ")}`);
      }
      if (p.firstWords.length === 0 && words.length > 0) failures.push(`page ${i + 1}: editor empty, pdf ${words.slice(0, WORDS).join(" ")}`);
    });
    expect(failures).toEqual([]);
  });

  test(`${name}: identical at zoom 50 and 200`, async ({ page }) => {
    test.setTimeout(4 * MINUTES);
    await openFixture(page, name);
    const base = await report(page);
    const zoom = page.getByRole("combobox", { name: "Zoom" });
    for (const pct of ["50", "200"]) {
      await zoom.selectOption(pct);
      await settle(page);
      expect(await report(page), `zoom ${pct}`).toEqual(base);
    }
  });
}
