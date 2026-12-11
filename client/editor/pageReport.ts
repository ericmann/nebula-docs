// What the pages hold, for tests, the smoke check and the film (docs/SPEC.md 6.5 "Page-fidelity test"):
// pageReport() returns the page count and the first and last eight words of every page, exposed as
// window.nebulaDocs.pageReport. Words are placed on pages by where the pagination plugin laid them out: page k
// spans [(k - 1) * pitch, k * pitch) from the top of the editor, in unscaled px. Read-only.
import type { EditorView } from "@tiptap/pm/view";
import type { PageBreak } from "../lib/paging";

export type PageReport = { count: number; pages: { firstWords: string[]; lastWords: string[] }[] };

export type ReportSource = () => { count: number; breaks: PageBreak[]; pitch: number };

const WORDS = 8;

let current: { view: EditorView; source: ReportSource } | null = null;

declare global {
  interface Window {
    nebulaDocs?: { pageReport: () => PageReport; pageBreaks: () => PageBreak[] };
  }
}

export function installPageReport(view: EditorView, source: ReportSource): void {
  current = { view, source };
  if (typeof window !== "undefined") window.nebulaDocs = { pageReport, pageBreaks };
}

export function pageBreaks(): PageBreak[] {
  if (current === null) return [];
  return current.source().breaks.map((b) => ({ ...b }));
}

export function pageReport(): PageReport {
  if (current === null) return { count: 0, pages: [] };
  const { view, source } = current;
  const { count, pitch } = source();
  const pages: { firstWords: string[]; lastWords: string[] }[] = [];
  const all: string[][] = [];
  for (let i = 0; i < count; i++) all.push([]);
  const dom = view.dom as HTMLElement;
  const scale = dom.offsetWidth > 0 ? dom.getBoundingClientRect().width / dom.offsetWidth : 1;
  const origin = dom.getBoundingClientRect().top;
  const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
    // The paging widget is not text, and the footnotes container is not on any page (its notes are drawn at the
    // foot of their pages, outside the document).
    if (n.parentElement?.closest("[data-paging], ol.footnotes")) continue;
    const text = n.textContent ?? "";
    const re = /\S+/g;
    for (let m = re.exec(text); m !== null; m = re.exec(text)) {
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      const rect = range.getClientRects()[0];
      if (rect === undefined) continue;
      // The middle of the word: a line's glyphs may reach a pixel above its line box (and so above its page).
      const y = ((rect.top + rect.bottom) / 2 - origin) / scale;
      let page = Math.floor(y / pitch);
      if (page < 0) page = 0;
      if (page > count - 1) page = count - 1;
      all[page]?.push(m[0]);
    }
  }
  for (const words of all) pages.push({ firstWords: words.slice(0, WORDS), lastWords: words.slice(-WORDS) });
  return { count, pages };
}
