// The pagination plugin (docs/SPEC.md 6.5 "Geometry" and "Pagination"; the digest's "Pagination engine": own-line).
// After config.paging.debounceMs of quiet it measures the document in raw layout (measureBlocks), asks paginate
// for the breaks, and draws them as decorations only (rule 21): one widget at position 0 holds, for each break, a
// zero-width float spacer and a full-width float breaker, so the line boxes after a break are pushed onto the next
// page with no change to the document. A break between table rows pushes the row instead (a table cannot flow
// around a float). The white page boxes are drawn behind the text, in the sheet's .nebula-pages layer, outside the
// editor. Every size comes from pageBox and config (rule 22); nothing is read from the window.
import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { config } from "../../sp/lib/config";
import { pageBox, type PageBox, type PageSetup } from "../../sp/lib/pagesetup";
import { paginate, type Measured, type PageBreak } from "../lib/paging";
import { measureBlocks } from "./measure";
import { drawFurniture, furnitureOf, PAGE_SETUP_EVENT } from "./pageFurniture";
import { installPageReport } from "./pageReport";

// The event frame.ts sends on the sheet when the page setup changes; the setup itself is in data-page-setup.
export { PAGE_SETUP_EVENT };

export type PagingState = { breaks: PageBreak[]; count: number; decorations: DecorationSet };

export const paginationKey = new PluginKey<PagingState>("pagination");

// A leading pseudo-block for the space above the first block on page 1 (a heading's top margin), so paginate
// charges it to the first page.
const TOP = "\u0000top";

function defaultSetup(): PageSetup {
  const d = config.docDefaults;
  return {
    paper: d.paper,
    orientation: d.orientation,
    marginTopMil: d.marginMil,
    marginBottomMil: d.marginMil,
    marginLeftMil: d.marginMil,
    marginRightMil: d.marginMil,
  };
}

function sheetOf(view: EditorView): HTMLElement | null {
  const parent = (view.dom as HTMLElement).parentElement;
  return parent !== null && parent.classList.contains("nebula-sheet") ? parent : null;
}

// The page setup the frame last applied (data-page-setup on the sheet), or the document defaults.
export function setupOf(view: EditorView): PageSetup {
  const raw = sheetOf(view)?.dataset.pageSetup;
  if (raw === undefined || raw === "") return defaultSetup();
  try {
    return JSON.parse(raw) as PageSetup;
  } catch {
    return defaultSetup();
  }
}

export function boxOf(view: EditorView): PageBox {
  return pageBox(setupOf(view), config.page.dpi);
}

// The zoom scale of the page stack: rendered width over layout width.
function scaleOf(view: EditorView): number {
  const el = view.dom as HTMLElement;
  if (el.offsetWidth <= 0) return 1;
  const s = el.getBoundingClientRect().width / el.offsetWidth;
  return s > 0 ? s : 1;
}

type Target = { kind: "float"; y: number; line: number } | { kind: "row"; rowPos: number; line: number };

// Text line boxes of an element (merged client rects), in raw layout coordinates.
function lines(el: HTMLElement, y: (v: number) => number): { top: number; bottom: number }[] {
  const rects: { top: number; bottom: number }[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
    if (n.parentElement?.closest("[data-paging]")) continue;
    range.selectNodeContents(n);
    for (const r of Array.from(range.getClientRects())) {
      if (r.height > 0) rects.push({ top: y(r.top), bottom: y(r.bottom) });
    }
  }
  rects.sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  const out: { top: number; bottom: number }[] = [];
  for (const r of rects) {
    const last = out[out.length - 1];
    if (last !== undefined && r.top < (last.top + last.bottom) / 2) {
      if (r.bottom > last.bottom) last.bottom = r.bottom;
      continue;
    }
    out.push({ top: r.top, bottom: r.bottom });
  }
  return out;
}

function findBlock(doc: PMNode, blockId: string): { node: PMNode; pos: number } | null {
  let found: { node: PMNode; pos: number } | null = null;
  doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.attrs.id === blockId && node.isBlock) {
      found = { node, pos };
      return false;
    }
    return true;
  });
  return found;
}

// Where each break sits in raw layout: `line` is the raw top of the first line box of the new page, and `y` a
// point inside that line (where the breaker starts, so the line is pushed and the one before it is not).
function targetOf(view: EditorView, b: PageBreak, y: (v: number) => number): Target | null {
  const hit = findBlock(view.state.doc, b.beforeBlockId);
  if (hit === null) return null;
  const dom = view.nodeDOM(hit.pos);
  if (!(dom instanceof HTMLElement)) return null;
  const top = y(dom.getBoundingClientRect().top);
  if (hit.node.type.name === "table") {
    if (b.beforeRow > 0) {
      let rowPos = hit.pos + 1;
      for (let r = 0; r < b.beforeRow && r < hit.node.childCount; r++) rowPos += hit.node.child(r).nodeSize;
      const rows = dom.querySelectorAll("tr");
      const row = rows[b.beforeRow];
      if (row === undefined) return null;
      return { kind: "row", rowPos, line: y(row.getBoundingClientRect().top) };
    }
    return { kind: "float", y: top + 1, line: top };
  }
  if (!hit.node.isTextblock) {
    const img = dom.querySelector("img");
    const inner = img !== null ? img.getBoundingClientRect() : dom.getBoundingClientRect();
    return { kind: "float", y: (y(inner.top) + y(inner.bottom)) / 2, line: top };
  }
  const ls = lines(dom, y);
  if (b.beforeLine > 0) {
    const line = ls[b.beforeLine];
    const prev = ls[b.beforeLine - 1];
    if (line === undefined || prev === undefined) return null;
    return { kind: "float", y: (line.top + line.bottom) / 2, line: (prev.bottom + line.top) / 2 };
  }
  const first = ls[0];
  if (first === undefined) return { kind: "float", y: top + 1, line: top };
  return { kind: "float", y: (first.top + first.bottom) / 2, line: top };
}

type Layout = { breaks: PageBreak[]; targets: Target[] };

// Measures and paginates in raw layout: the paging widget hidden and the row pushes switched off.
function layout(view: EditorView, box: PageBox): Layout {
  const dom = view.dom as HTMLElement;
  dom.classList.add("nebula-measuring");
  const hidden: { el: HTMLElement; display: string }[] = [];
  for (const el of Array.from(dom.querySelectorAll<HTMLElement>("[data-paging]"))) {
    hidden.push({ el, display: el.style.display });
    el.style.display = "none";
  }
  try {
    const m = measureBlocks(view);
    const scale = scaleOf(view);
    const origin = dom.getBoundingClientRect().top;
    const y = (v: number) => (v - origin) / scale;
    const blocks: Measured[] = m.blocks;
    const firstEl = firstLeafTop(view, y);
    const lead: Measured[] =
      firstEl > 0 ? [{ blockId: TOP, kind: "image", lineHeights: [firstEl], keepWithNext: false, rowHeights: [], headerRows: 0 }] : [];
    const breaks = paginate(lead.concat(blocks), box.textHeightPx, m.footnoteHeights).filter((b) => b.beforeBlockId !== TOP);
    const targets: Target[] = [];
    const kept: PageBreak[] = [];
    for (const b of breaks) {
      const t = targetOf(view, b, y);
      if (t === null) continue;
      kept.push(b);
      targets.push(t);
    }
    return { breaks: kept, targets };
  } finally {
    for (const h of hidden) h.el.style.display = h.display;
    dom.classList.remove("nebula-measuring");
  }
}

function firstLeafTop(view: EditorView, y: (v: number) => number): number {
  let top = 0;
  let done = false;
  view.state.doc.descendants((node, pos) => {
    if (done) return false;
    if (node.isTextblock || node.isAtom || node.type.name === "table") {
      const dom = view.nodeDOM(pos);
      if (dom instanceof HTMLElement) top = y(dom.getBoundingClientRect().top);
      done = true;
      return false;
    }
    return true;
  });
  return top > 0 ? top : 0;
}

// Turns the raw targets into decorations: page k's content starts at (k - 1) * (height + gap) in real layout.
function decorate(state: EditorState, box: PageBox, l: Layout): DecorationSet {
  if (l.targets.length === 0) return DecorationSet.empty;
  const pitch = box.heightPx + config.page.gapPx;
  const floats: { spacer: number; breaker: number }[] = [];
  const decos: Decoration[] = [];
  let lastLine = 0;
  let lastFloatBottom = 0;
  l.targets.forEach((t, i) => {
    const page = i + 1;
    const pageTop = (page - 1) * pitch;
    const offset = pageTop - lastLine;
    const nextTop = page * pitch;
    if (t.kind === "float") {
      const at = t.y + offset;
      floats.push({ spacer: Math.max(0, at - lastFloatBottom), breaker: Math.max(0, nextTop - at) });
      lastFloatBottom = nextTop;
    } else {
      const rowTop = t.line + offset;
      const node = state.doc.nodeAt(t.rowPos);
      if (node !== null) {
        decos.push(
          Decoration.node(t.rowPos, t.rowPos + node.nodeSize, {
            class: "nebula-page-row",
            style: `--nebula-push: ${Math.max(0, nextTop - rowTop).toFixed(2)}px`,
          }),
        );
      }
      // A pushed row leaves the floats where they were: the next spacer still measures from the last breaker.
    }
    lastLine = t.line;
  });
  const key = floats.map((f) => `${f.spacer.toFixed(2)}/${f.breaker.toFixed(2)}`).join(",");
  if (floats.length > 0) {
    decos.push(
      Decoration.widget(
        0,
        () => {
          const box = document.createElement("div");
          box.className = "nebula-paging";
          box.setAttribute("data-paging", "");
          box.contentEditable = "false";
          box.setAttribute("aria-hidden", "true");
          for (const f of floats) {
            const spacer = document.createElement("div");
            spacer.className = "nebula-paging-spacer";
            spacer.style.marginTop = `${f.spacer.toFixed(2)}px`;
            const breaker = document.createElement("div");
            breaker.className = "nebula-paging-breaker";
            breaker.style.height = `${f.breaker.toFixed(2)}px`;
            box.appendChild(spacer);
            box.appendChild(breaker);
          }
          return box;
        },
        { side: -1, key: `paging:${key}`, ignoreSelection: true },
      ),
    );
  }
  return DecorationSet.create(state.doc, decos);
}

// The page boxes behind the text, the sheet's height and data-page-count on the mount root.
function drawPages(view: EditorView, box: PageBox, count: number): void {
  const sheet = sheetOf(view);
  if (sheet === null) return;
  const pitch = box.heightPx + config.page.gapPx;
  const layer = sheet.querySelector<HTMLElement>(":scope > .nebula-pages");
  if (layer !== null) {
    while (layer.children.length > count) layer.lastElementChild?.remove();
    while (layer.children.length < count) {
      const page = document.createElement("div");
      page.className = "nebula-page";
      layer.appendChild(page);
    }
    const furniture = furnitureOf(sheet);
    Array.from(layer.children).forEach((child, i) => {
      const page = child as HTMLElement;
      const s = page.style;
      s.top = `${i * pitch}px`;
      s.width = `${box.widthPx}px`;
      s.height = `${box.heightPx}px`;
      drawFurniture(page, i + 1, count, box, furniture);
    });
  }
  sheet.style.minHeight = `${count * box.heightPx + (count - 1) * config.page.gapPx}px`;
  const root = sheet.closest<HTMLElement>("[data-nebula-mount]");
  if (root !== null) root.dataset.pageCount = String(count);
}

export const Pagination = Extension.create({
  name: "pagination",
  addProseMirrorPlugins() {
    return [
      new Plugin<PagingState>({
        key: paginationKey,
        state: {
          init: () => ({ breaks: [], count: 1, decorations: DecorationSet.empty }),
          apply(tr, value) {
            const next = tr.getMeta(paginationKey) as PagingState | undefined;
            if (next !== undefined) return next;
            if (!tr.docChanged) return value;
            return { ...value, decorations: value.decorations.map(tr.mapping, tr.doc) };
          },
        },
        props: {
          decorations: (state) => paginationKey.getState(state)?.decorations ?? DecorationSet.empty,
        },
        view: (view) => {
          let timer: ReturnType<typeof setTimeout> | null = null;
          let destroyed = false;
          const run = () => {
            timer = null;
            if (destroyed || !view.dom.isConnected) return;
            const box = boxOf(view);
            const l = layout(view, box);
            const count = l.breaks.length + 1;
            drawPages(view, box, count);
            const tr = view.state.tr.setMeta(paginationKey, { breaks: l.breaks, count, decorations: decorate(view.state, box, l) });
            tr.setMeta("addToHistory", false);
            view.dispatch(tr);
          };
          const schedule = () => {
            if (timer !== null) clearTimeout(timer);
            timer = setTimeout(run, config.paging.debounceMs);
          };
          const sheet = sheetOf(view);
          sheet?.addEventListener(PAGE_SETUP_EVENT, schedule);
          // Images change heights when they load.
          const onLoad = (e: Event) => {
            if (e.target instanceof HTMLImageElement) schedule();
          };
          view.dom.addEventListener("load", onLoad, true);
          if (typeof document !== "undefined" && "fonts" in document) void document.fonts.ready.then(schedule);
          schedule();
          installPageReport(view, () => {
            const st = paginationKey.getState(view.state);
            const box = boxOf(view);
            return { count: st?.count ?? 1, breaks: st?.breaks ?? [], pitch: box.heightPx + config.page.gapPx };
          });
          return {
            update: (v, prev) => {
              if (!v.state.doc.eq(prev.doc)) schedule();
            },
            destroy: () => {
              destroyed = true;
              if (timer !== null) clearTimeout(timer);
              sheet?.removeEventListener(PAGE_SETUP_EVENT, schedule);
              view.dom.removeEventListener("load", onLoad, true);
            },
          };
        },
      }),
    ];
  },
});
