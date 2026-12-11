import { expect, test, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

type J = Record<string, unknown>;

// Points per CSS pixel (72 / 96).
const PT_PER_PX = 0.75;

function paragraphs(count: number): J[] {
  const out: J[] = [];
  for (let i = 1; i <= count; i++) {
    const ws: string[] = [];
    for (let w = 1; w <= 40; w++) ws.push(`p${i}w${w}`);
    out.push({ type: "paragraph", content: [{ type: "text", text: ws.join(" ") }] });
  }
  return out;
}

// Loads document 1 (footer off, so page text is the document's) with window.print stubbed: the print layout stays
// on until the test sends afterprint, as a closing print dialog would.
async function openDoc(page: Page, content: J[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript((b: string) => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Print test") as { caps: Record<string, boolean>; setup: Record<string, unknown> };
        v.setHead(1, { ...head, body: b, setup: { ...head.setup, footerKind: "none" } });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForTimeout(config.paging.debounceMs * 6);
}

async function printToPdf(page: Page): Promise<Buffer> {
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await page.waitForFunction(() => (window as unknown as { printed: number }).printed > 0);
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: "screen" });
  return pdf;
}

async function pdfPages(pdf: Buffer): Promise<{ words: string[]; width: number; height: number }[]> {
  const doc = await getDocument({ data: new Uint8Array(pdf) }).promise;
  const out: { words: string[]; width: number; height: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    const content = await p.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    const vp = p.getViewport({ scale: 1 });
    out.push({ words: text === "" ? [] : text.split(" "), width: vp.width, height: vp.height });
  }
  return out;
}

test("the PDF has as many pages as the editor", async ({ page }) => {
  await openDoc(page, paragraphs(24));
  const count = Number(await page.locator("#nebula-root").getAttribute("data-page-count"));
  expect(count).toBeGreaterThan(1);
  const pages = await pdfPages(await printToPdf(page));
  expect(pages.length).toBe(count);
});

test("the first and last words of each PDF page match the page report", async ({ page }) => {
  await openDoc(page, paragraphs(14));
  const report = await page.evaluate(() => window.nebulaDocs!.pageReport());
  expect(report.count).toBe(2);
  const pages = await pdfPages(await printToPdf(page));
  expect(pages.length).toBe(report.count);
  pages.forEach((p, i) => {
    expect(p.words.slice(0, 8)).toEqual(report.pages[i]!.firstWords);
    expect(p.words.slice(-8)).toEqual(report.pages[i]!.lastWords);
  });
});

test("the PDF page size is the paper size", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  const d = config.docDefaults;
  const box = pageBox(
    { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil },
    config.page.dpi,
  );
  const pages = await pdfPages(await printToPdf(page));
  expect(pages.length).toBe(1);
  expect(pages[0]!.width).toBeCloseTo(box.widthPx * PT_PER_PX, 0);
  expect(pages[0]!.height).toBeCloseTo(box.heightPx * PT_PER_PX, 0);
});

test("chrome, ruler and margin guides are absent from the PDF", async ({ page }) => {
  await openDoc(page, paragraphs(3));
  await page.getByRole("button", { name: "Page setup" }).click();
  await expect(page.getByRole("complementary", { name: "Page setup" })).toBeVisible();
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await page.waitForFunction(() => (window as unknown as { printed: number }).printed > 0);
  await page.emulateMedia({ media: "print" });
  const hidden = await page.evaluate(() => {
    const shown = (sel: string) => {
      const el = document.querySelector(sel);
      return el !== null && getComputedStyle(el).display !== "none";
    };
    const page1 = document.querySelector(".nebula-pages > .nebula-page")!;
    return {
      toolbar: shown(".nebula-toolbar"),
      ruler: shown(".nebula-ruler"),
      outline: shown(".nebula-outline"),
      status: shown(".nebula-status"),
      panel: shown(".nebula-setup-panel"),
      guide: getComputedStyle(page1, "::after").display,
    };
  });
  expect(hidden).toEqual({ toolbar: false, ruler: false, outline: false, status: false, panel: false, guide: "none" });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const text = (await pdfPages(pdf)).map((p) => p.words.join(" ")).join(" ");
  for (const chrome of ["Outline", "Page setup", "Body text", "words", "Paper", "Export"]) expect(text).not.toContain(chrome);
  expect(text).toContain("p1w1");
});

test("the editor returns to its zoom after printing", async ({ page }) => {
  await openDoc(page, paragraphs(6));
  await page.getByRole("combobox", { name: "Zoom" }).selectOption("75");
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await page.waitForFunction(() => (window as unknown as { printed: number }).printed > 0);
  // In the print layout the transform is gone; a closing print dialog (afterprint) brings it back.
  expect(await page.locator(".nebula-sheet").first().evaluate((e) => e.style.transform)).toBe("none");
  expect(await page.evaluate(() => document.documentElement.classList.contains("nebula-printing"))).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  const after = await page.evaluate(() => ({
    transform: document.querySelector<HTMLElement>(".nebula-sheet")!.style.transform,
    printing: document.documentElement.classList.contains("nebula-printing"),
    hidden: document.querySelectorAll(".nebula-print-hide").length,
    style: document.querySelectorAll("style[data-nebula-print]").length,
  }));
  expect(after).toEqual({ transform: "scale(0.75)", printing: false, hidden: 0, style: 0 });
  await expect(page.locator(".nebula-status-zoom")).toHaveText("75%");
});

test("each computed page prints as its own paper-sized block with break-after: page", async ({ page }) => {
  await openDoc(page, paragraphs(24));
  const count = Number(await page.locator("#nebula-root").getAttribute("data-page-count"));
  expect(count).toBeGreaterThan(2);
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await page.waitForFunction(() => (window as unknown as { printed: number }).printed > 0);
  await page.emulateMedia({ media: "print" });
  const blocks = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>(".nebula-print-pages > .nebula-print-page")).map((b) => {
      const cs = getComputedStyle(b);
      return { height: b.getBoundingClientRect().height, breakAfter: cs.breakAfter, overflow: cs.overflow, sizing: cs.boxSizing };
    }),
  );
  const d = config.docDefaults;
  const box = pageBox(
    { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil },
    config.page.dpi,
  );
  expect(blocks.length).toBe(count);
  blocks.forEach((b, i) => {
    expect(b.height).toBeCloseTo(box.heightPx, 3);
    expect(b.overflow).toBe("hidden");
    expect(b.sizing).toBe("border-box");
    expect(b.breakAfter).toBe(i + 1 < count ? "page" : "auto");
  });
  // The live sheet is off the paper; only the blocks print.
  expect(await page.locator(".nebula-sheet").first().evaluate((e) => getComputedStyle(e).display)).toBe("none");
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  expect(await page.locator(".nebula-print-pages").count()).toBe(0);
});

test("a table crossing two page breaks prints no extra page", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  await page.goto("harness/index.html?fixture=tables");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForTimeout(config.paging.debounceMs * 6);
  const count = Number(await page.locator("#nebula-root").getAttribute("data-page-count"));
  expect(count).toBeGreaterThan(3);
  const pages = await pdfPages(await printToPdf(page));
  expect(pages.length).toBe(count);
});
