import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type J = Record<string, unknown>;

function paragraphs(count: number): J[] {
  const out: J[] = [];
  for (let i = 1; i <= count; i++) {
    const ws: string[] = [];
    for (let w = 1; w <= 40; w++) ws.push(`p${i}w${w}`);
    out.push({ type: "paragraph", content: [{ type: "text", text: ws.join(" ") }] });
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
        const head = v.emptyHead("Zoom test") as { caps: Record<string, boolean> };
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

const zoomSelect = (page: Page) => page.getByRole("combobox", { name: "Zoom" });

async function choose(page: Page, value: string) {
  await zoomSelect(page).selectOption(value);
  await settle(page);
}

test("each step applies a scale transform and never the zoom property", async ({ page }) => {
  await openDoc(page, paragraphs(6));
  const labels = await zoomSelect(page).locator("option").allTextContents();
  expect(labels).toEqual([...config.zoom.steps.map((s) => `${s}%`), "Fit width", "Two pages"]);
  for (const step of config.zoom.steps) {
    await choose(page, String(step));
    const t = await page.locator(".nebula-sheet").evaluate((e) => ({ transform: e.style.transform, origin: getComputedStyle(e).transformOrigin }));
    expect(t.transform).toBe(step === 100 ? "" : `scale(${step / 100})`);
    expect(t.origin).toBe("0px 0px");
    const zoomed = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("*")).filter((e) => e.style.getPropertyValue("zoom") !== "" || getComputedStyle(e).zoom !== "1").length,
    );
    expect(zoomed).toBe(0);
  }
});

test("the page report is identical at 50, 100 and 200", async ({ page }) => {
  await openDoc(page, paragraphs(30));
  const reports: string[] = [];
  for (const step of ["50", "100", "200"]) {
    await choose(page, step);
    reports.push(JSON.stringify({ report: await page.evaluate(() => window.nebulaDocs!.pageReport()), breaks: await page.evaluate(() => window.nebulaDocs!.pageBreaks()) }));
  }
  expect(JSON.parse(reports[1]!).report.count).toBeGreaterThan(2);
  expect(reports[0]).toBe(reports[1]);
  expect(reports[2]).toBe(reports[1]);
});

test("the scroll area matches the scaled stack", async ({ page }) => {
  await openDoc(page, paragraphs(20));
  for (const step of ["50", "200"]) {
    await choose(page, step);
    const geo = await page.evaluate(() => {
      const desk = document.querySelector<HTMLElement>(".nebula-desk")!;
      const sheetEl = document.querySelector<HTMLElement>(".nebula-sheet")!;
      const sheet = sheetEl.getBoundingClientRect();
      const d = desk.getBoundingClientRect();
      const bottom = sheet.bottom - d.top + desk.scrollTop + parseFloat(getComputedStyle(desk).paddingBottom);
      return { scaledH: sheet.height, layoutH: sheetEl.offsetHeight, bottom, scrollH: desk.scrollHeight, scaledW: sheet.width, scrollW: desk.scrollWidth, clientW: desk.clientWidth };
    });
    // The desk scrolls to the bottom of the scaled stack and no further.
    expect(Math.abs(geo.scrollH - geo.bottom)).toBeLessThan(2);
    expect(geo.scaledH).toBeCloseTo(geo.layoutH * Number(step) / 100, 0);
    if (step === "200") expect(geo.scrollW).toBeGreaterThanOrEqual(Math.floor(geo.scaledW));
    else expect(geo.scrollW).toBe(geo.clientW);
  }
});

test("Two pages lays pages out in pairs", async ({ page }) => {
  await openDoc(page, paragraphs(40));
  const before = await page.evaluate(() => window.nebulaDocs!.pageReport());
  expect(before.count).toBeGreaterThan(3);
  await choose(page, "two");
  const boxes = await page.locator(".nebula-pages > .nebula-page").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: r.top, left: r.left, right: r.right, bottom: r.bottom })));
  const scale = await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>(".nebula-sheet")!;
    return s.getBoundingClientRect().width / s.offsetWidth;
  });
  const gap = config.page.gapPx * scale;
  expect(Math.abs(boxes[1]!.top - boxes[0]!.top)).toBeLessThan(0.5);
  expect(boxes[1]!.left - boxes[0]!.right).toBeCloseTo(gap, 0);
  expect(Math.abs(boxes[2]!.left - boxes[0]!.left)).toBeLessThan(0.5);
  expect(boxes[2]!.top - boxes[0]!.bottom).toBeCloseTo(gap, 0);
  // The text of page 2 sits on the second page box, beside page 1.
  const word = before.pages[1]!.firstWords[0]!;
  const rect = await page.evaluate((w) => {
    const walker = document.createTreeWalker(document.querySelector(".ProseMirror")!, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = (n.textContent ?? "").indexOf(w);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + w.length);
      const b = r.getBoundingClientRect();
      return { top: b.top, left: b.left };
    }
    return null;
  }, word);
  expect(rect).not.toBeNull();
  expect(rect!.left).toBeGreaterThan(boxes[1]!.left);
  expect(rect!.left).toBeLessThan(boxes[1]!.right);
  expect(rect!.top).toBeGreaterThan(boxes[1]!.top);
  expect(rect!.top).toBeLessThan(boxes[1]!.bottom);
});

test("the status bar names the zoom", async ({ page }) => {
  await openDoc(page, paragraphs(4));
  const label = page.locator(".nebula-status-zoom");
  await expect(label).toHaveText("100%");
  await choose(page, "50");
  await expect(label).toHaveText("50%");
  await choose(page, "two");
  await expect(label).toHaveText(/^Two pages · \d+%$/);
  await choose(page, "fit");
  await expect(label).toHaveText(/^Fit width · \d+%$/);
});
