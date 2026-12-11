// The status bar (docs/SPEC.md 2; docs/mock/Editor.dc.html): the word count ("2,418 words"), recounted at most
// once per animation frame after a change, with places kept for the page indicator, the paper line and the zoom
// (P4-16). createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import { countWords } from "../lib/words";
import { config } from "../../sp/lib/config";
import type { PageSetup } from "../../sp/lib/pagesetup";
import { boxOf, paginationKey } from "../editor/pagination";
import { PAGE_SETUP_EVENT } from "../editor/pageFurniture";
import { OPEN_PANEL_EVENT, paperLine } from "./setupPanel";
import { ZOOM_EVENT } from "./zoomControl";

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
  // "Page X of Y": X is the page of the selection while the editor has focus, else of the top of the visible desk.
  const pageLine = () => {
    const st = paginationKey.getState(editor.state);
    const count = st?.count ?? 1;
    const view = editor.view;
    const dom = view.dom as HTMLElement;
    const box = boxOf(view);
    const pitch = box.heightPx + config.page.gapPx;
    const scale = dom.offsetWidth > 0 ? dom.getBoundingClientRect().width / dom.offsetWidth : 1;
    const top = dom.getBoundingClientRect().top;
    let y = 0;
    const desk = dom.closest<HTMLElement>(".nebula-desk");
    if (view.hasFocus()) {
      try {
        y = (view.coordsAtPos(view.state.selection.head).top - top) / scale;
      } catch {
        y = 0;
      }
    } else if (desk !== null) {
      y = (desk.getBoundingClientRect().top - top) / scale;
    }
    let at = Math.floor(y / pitch) + 1;
    if (at < 1) at = 1;
    if (at > count) at = count;
    page.textContent = `Page ${at} of ${count}`;
  };
  let pageFrame: number | null = null;
  const schedulePage = () => {
    if (pageFrame !== null) return;
    pageFrame = requestAnimationFrame(() => {
      pageFrame = null;
      pageLine();
    });
  };
  editor.on("transaction", schedulePage);
  editor.on("selectionUpdate", schedulePage);
  editor.on("focus", schedulePage);
  editor.on("blur", schedulePage);
  (editor.view.dom as HTMLElement).closest<HTMLElement>(".nebula-desk")?.addEventListener("scroll", schedulePage, { passive: true });
  pageLine();

  // The paper line ("Letter · 8.5 x 11 in · 1 in margins") follows the sheet's page setup and opens the panel.
  const paperButton = document.createElement("button");
  paperButton.type = "button";
  paperButton.className = "nebula-paper-line";
  paper.appendChild(paperButton);
  paperButton.addEventListener("click", () => {
    paperButton.dispatchEvent(new CustomEvent(OPEN_PANEL_EVENT, { bubbles: true, detail: "setup" }));
  });
  const sheet = (editor.view.dom as HTMLElement).closest<HTMLElement>(".nebula-sheet");
  const showPaper = () => {
    const raw = sheet?.dataset.pageSetup;
    if (raw === undefined || raw === "") return;
    try {
      paperButton.textContent = paperLine(JSON.parse(raw) as PageSetup);
    } catch {
      paperButton.textContent = "";
    }
  };
  sheet?.addEventListener(PAGE_SETUP_EVENT, showPaper);
  showPaper();

  // The zoom the control last applied ("100%", "Two pages · 56%"), announced on the desk.
  const desk = (editor.view.dom as HTMLElement).closest<HTMLElement>(".nebula-desk");
  if (desk !== null) {
    zoom.textContent = desk.dataset.zoomLabel ?? "100%";
    desk.addEventListener(ZOOM_EVENT, (e) => {
      const detail = (e as CustomEvent<{ label: string }>).detail;
      zoom.textContent = detail.label;
    });
  }
  return { page, words, paper, zoomSlot: zoom };
}
