// Measures the rendered document for paginate (docs/SPEC.md 6.1 `Measured`, 6.5 "Pagination"). Line boxes come
// from Range.getClientRects on the text of each block. Every unit (a line, a table row, an image) is as tall as the
// distance from its own start to the start of the next unit, so the margins between blocks fold into the last line
// before them and the units together cover the whole flow. The first line of the first block in a list or quote
// starts at the container's top, so the container's padding folds into it. Measurements are in unscaled CSS px:
// everything is divided by the current zoom scale, so they are the same at every zoom (rule 22). Read-only: the
// document is never changed, and text is never written (rule 11).
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import type { Measured } from "../lib/paging";

export type Measurement = { blocks: Measured[]; footnoteHeights: Record<string, number>; order: string[] };

type Unit = { block: number; start: number };

// Two decimals: enough for layout, and stable across zoom levels after the division.
function px(value: number): number {
  return Math.round(value * 100) / 100;
}

function idOf(node: PMNode, pos: number): string {
  const id = node.attrs.id;
  return typeof id === "string" && id !== "" ? id : `pos-${pos}`;
}

// Line tops of an element's text, in page coordinates: every text node's client rects, merged into lines (a rect
// whose top is above the middle of the current line belongs to it).
function lineTops(el: HTMLElement): { tops: number[]; rects: { top: number; bottom: number }[] } {
  const rects: { top: number; bottom: number }[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (parent !== null && parent.closest("[data-paging]") !== null) continue;
    range.selectNodeContents(n);
    for (const r of Array.from(range.getClientRects())) {
      if (r.height > 0) rects.push({ top: r.top, bottom: r.bottom });
    }
  }
  rects.sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  const lines: { top: number; bottom: number }[] = [];
  for (const r of rects) {
    const last = lines[lines.length - 1];
    if (last !== undefined && r.top < (last.top + last.bottom) / 2) {
      if (r.bottom > last.bottom) last.bottom = r.bottom;
      continue;
    }
    lines.push({ top: r.top, bottom: r.bottom });
  }
  return { tops: lines.map((l) => l.top), rects: lines };
}

function marginBottom(el: Element): number {
  return parseFloat(getComputedStyle(el).marginBottom) || 0;
}

function marginTop(el: Element): number {
  return parseFloat(getComputedStyle(el).marginTop) || 0;
}

// The zoom scale of the page stack: rendered width over layout width.
function scaleOf(view: EditorView): number {
  const el = view.dom as HTMLElement;
  const layout = el.offsetWidth;
  if (layout <= 0) return 1;
  const s = el.getBoundingClientRect().width / layout;
  return s > 0 ? s : 1;
}

function elementAt(view: EditorView, pos: number): HTMLElement | null {
  const dom = view.nodeDOM(pos);
  return dom instanceof HTMLElement ? dom : null;
}

export function measureBlocks(view: EditorView): Measurement {
  // Paging decorations (P4-08) are taken out of the layout while measuring, and put back.
  const hidden: { el: HTMLElement; display: string }[] = [];
  for (const el of Array.from(view.dom.querySelectorAll<HTMLElement>("[data-paging]"))) {
    hidden.push({ el, display: el.style.display });
    el.style.display = "none";
  }
  try {
    return measure(view);
  } finally {
    for (const h of hidden) h.el.style.display = h.display;
  }
}

function measure(view: EditorView): Measurement {
  const scale = scaleOf(view);
  const origin = (view.dom as HTMLElement).getBoundingClientRect().top;
  const y = (clientY: number) => (clientY - origin) / scale;

  const blocks: Measured[] = [];
  const order: string[] = [];
  const units: Unit[] = [];
  let containerTop: number | null = null;
  let flowEnd = 0;
  let footnotesEl: HTMLElement | null = null;

  const startOf = (el: HTMLElement): number => {
    const top = y(el.getBoundingClientRect().top);
    const start = containerTop !== null && containerTop < top ? containerTop : top;
    containerTop = null;
    return start;
  };
  const endOf = (el: HTMLElement) => {
    flowEnd = y(el.getBoundingClientRect().bottom) + marginBottom(el);
  };

  view.state.doc.descendants((node, pos) => {
    const name = node.type.name;
    if (name === "footnotes") {
      footnotesEl = elementAt(view, pos);
      return false;
    }
    const el = elementAt(view, pos);
    if (name === "table") {
      if (el === null) return false;
      const index = blocks.length;
      const rows = Array.from(el.querySelectorAll("tr"));
      let header = 0;
      for (let r = 0; r < node.childCount; r++) {
        const row = node.child(r);
        let allHeader = row.childCount > 0;
        row.forEach((cell) => {
          if (cell.type.name !== "tableHeader") allHeader = false;
        });
        if (!allHeader || header !== r) break;
        header += 1;
      }
      const start = startOf(el);
      rows.forEach((tr, r) => {
        units.push({ block: index, start: r === 0 ? start : y(tr.getBoundingClientRect().top) });
      });
      blocks.push({ blockId: idOf(node, pos), kind: "table", lineHeights: [], keepWithNext: false, rowHeights: [], headerRows: header });
      order.push(idOf(node, pos));
      endOf(el);
      return false;
    }
    if (name === "image" || name === "horizontalRule") {
      if (el === null) return false;
      const index = blocks.length;
      units.push({ block: index, start: startOf(el) });
      blocks.push({ blockId: idOf(node, pos), kind: "image", lineHeights: [], keepWithNext: false, rowHeights: [], headerRows: 0 });
      order.push(idOf(node, pos));
      endOf(el);
      return false;
    }
    if (name === "pageBreak") {
      blocks.push({ blockId: idOf(node, pos), kind: "break", lineHeights: [], keepWithNext: false, rowHeights: [], headerRows: 0 });
      order.push(idOf(node, pos));
      if (el !== null) endOf(el);
      return false;
    }
    if (node.isTextblock) {
      if (el === null) return false;
      const index = blocks.length;
      const start = startOf(el);
      const { tops } = lineTops(el);
      const starts: number[] = [start];
      for (let l = 1; l < tops.length; l++) starts.push(y(tops[l] ?? 0));
      for (const s of starts) units.push({ block: index, start: s });
      const keep = name === "heading" || name === "title";
      blocks.push({ blockId: idOf(node, pos), kind: "text", lineHeights: [], keepWithNext: keep, rowHeights: [], headerRows: 0 });
      order.push(idOf(node, pos));
      endOf(el);
      return false;
    }
    // A container (list, list item, quote): its top counts for the first leaf inside it.
    if (el !== null && node.isBlock) {
      const top = y(el.getBoundingClientRect().top);
      if (containerTop === null || top < containerTop) containerTop = top;
    }
    return true;
  });

  // Heights: each unit runs to the start of the next one; the last runs to the end of the flow.
  for (let u = 0; u < units.length; u++) {
    const unit = units[u];
    if (unit === undefined) continue;
    const next = units[u + 1];
    const end = next !== undefined ? next.start : flowEnd;
    const height = px(Math.max(0, end - unit.start));
    const block = blocks[unit.block];
    if (block === undefined) continue;
    if (block.kind === "table") block.rowHeights.push(height);
    else block.lineHeights.push(height);
  }

  return { blocks, footnoteHeights: footnoteHeights(view, footnotesEl, blocks, units, y), order };
}

// Each footnote's rendered height under the key of the line (or table row) holding its reference, and the
// separator above the notes under "rule".
function footnoteHeights(
  view: EditorView,
  container: HTMLElement | null,
  blocks: Measured[],
  units: Unit[],
  y: (clientY: number) => number,
): Record<string, number> {
  const out: Record<string, number> = {};
  if (container === null) return out;
  const notes = Array.from(container.querySelectorAll<HTMLElement>("li[data-note-id]"));
  if (notes.length === 0) return out;
  const containerTop = y(container.getBoundingClientRect().top) - marginTop(container);
  const firstTop = y((notes[0] as HTMLElement).getBoundingClientRect().top);
  out.rule = px(Math.max(0, firstTop - containerTop));
  notes.forEach((li, k) => {
    const top = y(li.getBoundingClientRect().top);
    const next = notes[k + 1];
    const end = next !== undefined ? y(next.getBoundingClientRect().top) : y(li.getBoundingClientRect().bottom) + marginBottom(li);
    const height = px(Math.max(0, end - top));
    const noteId = li.getAttribute("data-note-id") ?? "";
    const ref = noteId === "" ? null : view.dom.querySelector<HTMLElement>(`sup.footnote-ref[data-note-id="${CSS.escape(noteId)}"]`);
    if (ref === null) return;
    const key = keyAt(y(ref.getBoundingClientRect().top + ref.getBoundingClientRect().height / 2), blocks, units);
    if (key === null) return;
    out[key] = px((out[key] ?? 0) + height);
  });
  return out;
}

// The "<blockId>:<line or row>" of the unit holding a page y: the last unit starting at or above it.
function keyAt(at: number, blocks: Measured[], units: Unit[]): string | null {
  let found: Unit | null = null;
  for (const u of units) {
    if (u.start <= at) found = u;
    else break;
  }
  if (found === null) return null;
  const block = blocks[found.block];
  if (block === undefined) return null;
  let index = 0;
  for (const u of units) {
    if (u === found) break;
    if (u.block === found.block) index += 1;
  }
  return `${block.blockId}:${index}`;
}
