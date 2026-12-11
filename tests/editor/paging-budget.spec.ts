// The paging budget (docs/SPEC.md 5 `paging.budgetMs`: "Repaginate after a keystroke within the budget on a 50-page
// document"). On the harness with the plain-50 fixture: the time from a keystroke in the middle of the document to
// the end of the repagination it causes (every finished repagination writes data-page-count, even unchanged),
// including the `paging.debounceMs` quiet period, over a run of keystrokes. The median must stay under the budget;
// the median and the 95th percentile are printed for docs/tuning.md.
import { expect, test } from "@playwright/test";
import { config } from "../../sp/lib/config";

const KEYSTROKES = 50;
// docs/fixtures/fidelity/README.md: plain-50 lays out on fifty pages.
const FIXTURE_PAGES = 50;
const MINUTES = 60 * 1000;

function percentile(sorted: number[], p: number): number {
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i] ?? 0;
}

test("median repagination on plain-50 is within the paging budget", async ({ page }) => {
  test.setTimeout(4 * MINUTES);
  await page.goto("harness/index.html?fixture=plain-50");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForTimeout(config.paging.debounceMs * 10);
  expect(Number(await page.locator("#nebula-root").getAttribute("data-page-count"))).toBe(FIXTURE_PAGES);
  // The cursor at the end of the middle paragraph.
  await page.evaluate(() => {
    const paras = document.querySelectorAll(".ProseMirror > p");
    const mid = paras[Math.floor(paras.length / 2)]!;
    const range = document.createRange();
    range.selectNodeContents(mid);
    range.collapse(false);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
    document.querySelector<HTMLElement>(".ProseMirror")!.focus();
  });
  const times: number[] = [];
  for (let i = 0; i < KEYSTROKES; i++) {
    await page.evaluate(() => {
      const root = document.getElementById("nebula-root")!;
      const w = window as unknown as { repagination: Promise<number> };
      w.repagination = new Promise((resolve) => {
        let t0 = 0;
        const onKey = () => {
          t0 = performance.now();
          document.removeEventListener("keydown", onKey, true);
        };
        document.addEventListener("keydown", onKey, true);
        const mo = new MutationObserver(() => {
          if (t0 === 0) return;
          mo.disconnect();
          resolve(performance.now() - t0);
        });
        mo.observe(root, { attributes: true, attributeFilter: ["data-page-count"] });
      });
    });
    await page.keyboard.type("x");
    times.push(await page.evaluate(() => (window as unknown as { repagination: Promise<number> }).repagination));
    await page.waitForTimeout(config.paging.debounceMs * 3);
  }
  times.sort((a, b) => a - b);
  const median = percentile(times, 50);
  const p95 = percentile(times, 95);
  console.log(`paging budget: median ${Math.round(median)} ms, p95 ${Math.round(p95)} ms, max ${Math.round(times[times.length - 1] ?? 0)} ms over ${times.length} keystrokes`);
  expect(median).toBeLessThan(config.paging.budgetMs);
});
