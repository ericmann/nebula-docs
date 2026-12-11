// Repeated table header rows (docs/SPEC.md 6.1 `paginate`: a table repeats its headerRows after a break). Drawn in
// the page overlay at the top of the continuation page, cloned from the rendered header rows (rule 11), never part
// of the document (rule 21) and never selectable. paginate already charged their height to the new page, and the
// pagination plugin pushes the continuation row below them.
import type { EditorView } from "@tiptap/pm/view";
import type { PageBox } from "../../sp/lib/pagesetup";

// page: the 0-based index of the continuation page; rowTop: where the pushed row's top border sits (sheet px).
export type HeaderRepeat = { page: number; tableBlockId: string; headerRows: number; rowTop: number };

function tableElement(view: EditorView, blockId: string): HTMLTableElement | null {
  let found: HTMLTableElement | null = null;
  view.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.type.name === "table" && node.attrs.id === blockId) {
      const dom = view.nodeDOM(pos);
      if (dom instanceof HTMLElement) found = dom instanceof HTMLTableElement ? dom : dom.querySelector("table");
      return false;
    }
    return true;
  });
  return found;
}

function mask(overlay: HTMLElement, className: string, top: number, bottom: number, left: number, width: number): void {
  if (bottom <= top) return;
  const el = document.createElement("div");
  el.className = className;
  const s = el.style;
  s.top = `${top}px`;
  s.height = `${bottom - top}px`;
  s.left = `${left}px`;
  s.width = `${width}px`;
  overlay.appendChild(el);
}

// Draws each repeat at the top of its page (`page` is the 0-based page index; `pitch` is page height plus gap).
export function drawTableHeaders(view: EditorView, overlay: HTMLElement, box: PageBox, pitch: number, repeats: HeaderRepeat[]): void {
  for (const old of Array.from(overlay.querySelectorAll(":scope > .nebula-repeat-header, :scope > .nebula-row-mask"))) old.remove();
  const dom = view.dom as HTMLElement;
  const scale = dom.offsetWidth > 0 ? dom.getBoundingClientRect().width / dom.offsetWidth : 1;
  const editorLeft = dom.getBoundingClientRect().left;
  for (const r of repeats) {
    const source = tableElement(view, r.tableBlockId);
    if (source === null) continue;
    const left = box.left + (source.getBoundingClientRect().left - editorLeft) / scale;
    // The pushed row's cells reach from the old page into the new one: cover that stretch with the bottom
    // margin, the gap and the top margin, so the page edge reads as it does everywhere else.
    const pageBottom = (r.page - 1) * pitch + box.heightPx;
    const pageTop = r.page * pitch;
    mask(overlay, "nebula-row-mask", r.rowTop + 1, pageBottom, left, source.offsetWidth);
    mask(overlay, "nebula-row-mask nebula-row-mask-gap", pageBottom, pageTop, left, source.offsetWidth);
    mask(overlay, "nebula-row-mask", pageTop, pageTop + box.top, left, source.offsetWidth);
    if (r.headerRows < 1) continue;
    const table = document.createElement("table");
    table.className = "nebula-repeat-header";
    table.setAttribute("aria-hidden", "true");
    const colgroup = source.querySelector(":scope > colgroup");
    if (colgroup !== null) table.appendChild(colgroup.cloneNode(true));
    const body = document.createElement("tbody");
    const rows = Array.from(source.querySelectorAll("tr")).slice(0, r.headerRows);
    for (const row of rows) {
      const copy = row.cloneNode(true) as HTMLElement;
      for (const el of Array.from(copy.querySelectorAll("[contenteditable]"))) el.removeAttribute("contenteditable");
      body.appendChild(copy);
    }
    table.appendChild(body);
    const s = table.style;
    s.top = `${r.page * pitch + box.top}px`;
    s.left = `${left}px`;
    s.width = `${source.offsetWidth}px`;
    overlay.appendChild(table);
  }
}
