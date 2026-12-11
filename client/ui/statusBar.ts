// The status bar (docs/SPEC.md 2; docs/mock/Editor.dc.html): the word count ("2,418 words"), recounted at most
// once per animation frame after a change, with places kept for the page indicator, the paper line and the zoom
// (P4-16). createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import { countWords } from "../lib/words";

const GROUPED = new Intl.NumberFormat("en-US");

export function wordLabel(n: number): string {
  return n === 1 ? "1 word" : `${GROUPED.format(n)} words`;
}

export type StatusBar = { page: HTMLElement; words: HTMLElement; paper: HTMLElement; zoomSlot: HTMLElement };

function slot(name: string): HTMLElement {
  const span = document.createElement("span");
  span.className = `nebula-status-${name}`;
  span.dataset.slot = name;
  return span;
}

export function buildStatusBar(bar: HTMLElement, editor: Editor): StatusBar {
  const page = slot("page");
  const words = slot("words");
  const paper = slot("paper");
  const zoom = slot("zoom");
  bar.insertBefore(zoom, bar.firstChild);
  bar.insertBefore(paper, zoom);
  bar.insertBefore(words, paper);
  bar.insertBefore(page, words);

  const count = () => {
    const doc = editor.state.doc;
    words.textContent = wordLabel(countWords(doc.textBetween(0, doc.content.size, " ", " ")));
  };
  let frame: number | null = null;
  editor.on("transaction", ({ transaction }) => {
    if (!transaction.docChanged || frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      count();
    });
  });
  count();
  return { page, words, paper, zoomSlot: zoom };
}
