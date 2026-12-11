// Printing the editor's own pages (docs/SPEC.md 6.5 "Print" and "Browsers"; the digest's "Print recipe" and
// "Pagination engine"). The browser never paginates on its own: printDocument waits for the fonts and a finished
// pagination, adds @page with the paper size and no margin, and switches to the print layout: for each computed
// page, one block of exactly the paper size (box-sizing: border-box, overflow: hidden, break-after: page, the last
// break-after: auto) that shows that page's window of a copy of the laid-out sheet, header, footer, page number and
// footnotes included as drawn. The live sheet, the desk and the chrome are hidden (client/ui/print.css), so the
// browser never fragments a table or a paragraph itself. The layout returns to normal on afterprint. DOM calls only
// (rule 11); nothing is added to the document (rule 21); sizes only from pageBox and config (rule 22).
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";
import { fontsReady } from "./fonts";

export const FIREFOX_NOTICE = "For exact pages, print from a Chromium-based browser";

export type PrintOptions = { notify?: (text: string) => Promise<void> };

type Saved = { el: HTMLElement; prop: "transform"; value: string };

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

// A copy of the sheet for page `index` (0-based): placed so the page's window is at the block's top left, without
// the blocks that start below that window (they cannot show), ids, editing or the two-page places of its pieces.
function pageCopy(sheet: HTMLElement, index: number, pitch: number, widthPx: number): HTMLElement {
  const copy = sheet.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  for (const el of Array.from(copy.querySelectorAll("[id]"))) el.removeAttribute("id");
  for (const el of Array.from(copy.querySelectorAll("[contenteditable]"))) el.removeAttribute("contenteditable");
  copy.classList.remove("nebula-print-hide");
  copy.classList.add("nebula-print-copy");
  copy.setAttribute("aria-hidden", "true");
  copy.style.transform = "none";
  copy.style.position = "absolute";
  copy.style.left = "0px";
  copy.style.top = `${-index * pitch}px`;
  copy.style.margin = "0px";
  copy.style.width = `${widthPx}px`;
  const end = (index + 1) * pitch;
  const sheetTop = sheet.getBoundingClientRect().top;
  // The document's top-level blocks after the window (measured on the live sheet, whose children are the same).
  const live = sheet.querySelector<HTMLElement>(":scope > .nebula-editor");
  const copied = copy.querySelector<HTMLElement>(":scope > .nebula-editor");
  if (live !== null && copied !== null) {
    const liveKids = Array.from(live.children);
    const copyKids = Array.from(copied.children);
    for (let i = liveKids.length - 1; i >= 0; i--) {
      const top = (liveKids[i] as HTMLElement).getBoundingClientRect().top - sheetTop;
      if (top < end) break;
      copyKids[i]?.remove();
    }
  }
  // Page boxes and overlay pieces at their one-column places; those of other pages are dropped.
  for (const layer of Array.from(copy.querySelectorAll<HTMLElement>(":scope > .nebula-pages, :scope > .nebula-page-overlay"))) {
    for (const child of Array.from(layer.children)) {
      const el = child as HTMLElement;
      if (el.dataset.twoTop !== undefined) {
        el.style.top = el.dataset.oneTop ?? "";
        el.style.left = el.dataset.oneLeft ?? "";
      }
      if (Math.floor(px(el.style.top) / pitch) !== index) el.remove();
    }
  }
  return copy;
}

// Switches the page to the print layout; returns the function that switches it back.
export function enterPrintLayout(setup: PageSetup, sheet: HTMLElement): () => void {
  const box = pageBox(setup, config.page.dpi);
  const pitch = box.heightPx + config.page.gapPx;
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

  // The two-page layout and the zoom transform are undone (the copies are taken from the one-column sheet).
  if (sheet.classList.contains("nebula-two-pages")) {
    sheet.classList.remove("nebula-two-pages");
    removed.push({ el: sheet, name: "nebula-two-pages" });
  }
  set(sheet, "transform", "none");

  // Only the path from the body to the sheet stays; its other branches, and the live sheet itself, are hidden.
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
  addClass(sheet, "nebula-print-hide");

  // One paper-sized block per computed page, beside the sheet (so the sheet's ancestors' rules still apply).
  const sheetWidth = sheet.offsetWidth;
  const count = Number(sheet.closest<HTMLElement>("[data-nebula-mount]")?.dataset.pageCount ?? "1") || 1;
  const pages = document.createElement("div");
  pages.className = "nebula-print-pages";
  for (let k = 0; k < count; k++) {
    const block = document.createElement("div");
    block.className = "nebula-print-page";
    const s = block.style;
    s.boxSizing = "border-box";
    s.position = "relative";
    s.overflow = "hidden";
    s.width = `${box.widthPx}px`;
    s.height = `${box.heightPx}px`;
    s.margin = "0px";
    s.padding = "0px";
    s.breakAfter = k + 1 < count ? "page" : "auto";
    s.breakInside = "avoid";
    block.appendChild(pageCopy(sheet, k, pitch, sheetWidth));
    pages.appendChild(block);
  }
  sheet.after(pages);

  return () => {
    pages.remove();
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
  // The copies' images come from the cache, but must be decoded before the print dialog takes its snapshot.
  for (const img of Array.from(document.querySelectorAll<HTMLImageElement>(".nebula-print-pages img"))) {
    await img.decode().catch(() => undefined);
  }
  const done = () => {
    window.removeEventListener("afterprint", done);
    restore?.();
    restore = null;
  };
  window.addEventListener("afterprint", done);
  window.print();
}
