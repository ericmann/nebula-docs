// Printing the editor's own pages (docs/SPEC.md 6.5 "Print" and "Browsers"; the digest's "Print recipe" and
// "Pagination engine"). The browser never paginates on its own: printDocument waits for the fonts and a finished
// pagination, adds @page with the paper size and no margin, and switches to the print layout, where the gaps
// between pages are taken out (each page is then exactly the paper's height, so Chromium cuts the PDF at the
// editor's own breaks), the zoom transform and the two-page layout are undone, and everything but the pages is
// hidden (client/ui/print.css). Header, footer, page numbers and footnotes print as drawn. The layout returns to
// normal on afterprint. Text only through textContent (rule 11); sizes only from pageBox and config (rule 22).
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";
import { fontsReady } from "./fonts";

export const FIREFOX_NOTICE = "For exact pages, print from a Chromium-based browser";

export type PrintOptions = { notify?: (text: string) => Promise<void> };

type Saved = { el: HTMLElement; prop: "top" | "height" | "transform" | "minHeight"; value: string };

let restore: (() => void) | null = null;

function frames(n: number): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => {
      if (left <= 0) resolve();
      else requestAnimationFrame(() => step(left - 1));
    };
    step(n);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Asks the pagination plugin to run (the page setup event) and waits until it has drawn.
async function finishedPagination(sheet: HTMLElement): Promise<void> {
  sheet.dispatchEvent(new CustomEvent("nebula-page-setup"));
  await wait(config.paging.debounceMs * 2);
  await frames(2);
}

function px(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

// Switches the page to the print layout; returns the function that switches it back.
export function enterPrintLayout(setup: PageSetup, sheet: HTMLElement): () => void {
  const box = pageBox(setup, config.page.dpi);
  const gap = config.page.gapPx;
  const pitch = box.heightPx + gap;
  const saved: Saved[] = [];
  const set = (el: HTMLElement, prop: Saved["prop"], value: string) => {
    saved.push({ el, prop, value: el.style[prop] });
    el.style[prop] = value;
  };
  const classes: { el: Element; name: string }[] = [];
  const addClass = (el: Element, name: string) => {
    if (el.classList.contains(name)) return;
    el.classList.add(name);
    classes.push({ el, name });
  };
  const removed: { el: Element; name: string }[] = [];

  // @page for this paper, no margin; no browser widows or orphans (paginate already decided them).
  const style = document.createElement("style");
  style.setAttribute("data-nebula-print", "");
  const size = `${setup.paper === "a4" ? "A4" : "letter"} ${setup.orientation}`;
  style.textContent = `@page { size: ${size}; margin: 0; } @media print { * { orphans: 1; widows: 1; } }`;
  document.head.appendChild(style);

  // The two-page layout and the zoom transform are undone for the print.
  if (sheet.classList.contains("nebula-two-pages")) {
    sheet.classList.remove("nebula-two-pages");
    removed.push({ el: sheet, name: "nebula-two-pages" });
  }
  set(sheet, "transform", "none");

  // Only the path from the body to the sheet stays; its other branches are hidden.
  addClass(document.documentElement, "nebula-printing");
  let node: HTMLElement | null = sheet;
  while (node !== null && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement;
    if (parent === null) break;
    addClass(parent, "nebula-print-path");
    for (const child of Array.from(parent.children)) {
      if (child !== node) addClass(child, "nebula-print-hide");
    }
    node = parent;
  }

  // Take the gaps out: every breaker loses one gap, every drawn page and overlay piece moves up one gap per page.
  for (const breaker of Array.from(sheet.querySelectorAll<HTMLElement>(".nebula-paging-breaker"))) {
    set(breaker, "height", `${Math.max(0, px(breaker.style.height) - gap)}px`);
  }
  for (const layer of Array.from(sheet.querySelectorAll<HTMLElement>(":scope > .nebula-pages, :scope > .nebula-page-overlay"))) {
    for (const child of Array.from(layer.children)) {
      const el = child as HTMLElement;
      const top = px(el.dataset.oneTop ?? el.style.top);
      const index = Math.max(0, Math.floor(top / pitch));
      set(el, "top", `${top - index * gap}px`);
    }
  }
  const count = Number(sheet.closest<HTMLElement>("[data-nebula-mount]")?.dataset.pageCount ?? "1") || 1;
  set(sheet, "minHeight", `${count * box.heightPx}px`);
  set(sheet, "height", `${count * box.heightPx}px`);

  return () => {
    for (let i = saved.length - 1; i >= 0; i--) {
      const s = saved[i];
      if (s !== undefined) s.el.style[s.prop] = s.value;
    }
    for (const c of classes) c.el.classList.remove(c.name);
    for (const r of removed) r.el.classList.add(r.name);
    style.remove();
  };
}

// Prints the open document's pages. In Firefox the notice comes first, then the print proceeds.
export async function printDocument(setup: PageSetup, options: PrintOptions = {}): Promise<void> {
  const sheet = document.querySelector<HTMLElement>(".nebula-sheet");
  if (sheet === null) return;
  if (/firefox/i.test(navigator.userAgent)) {
    if (options.notify) await options.notify(FIREFOX_NOTICE);
    else window.alert(FIREFOX_NOTICE);
  }
  await fontsReady();
  await finishedPagination(sheet);
  restore?.();
  restore = enterPrintLayout(setup, sheet);
  const done = () => {
    window.removeEventListener("afterprint", done);
    restore?.();
    restore = null;
  };
  window.addEventListener("afterprint", done);
  window.print();
}
