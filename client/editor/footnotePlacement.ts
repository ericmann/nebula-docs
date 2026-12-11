// Footnotes at the foot of their page (docs/SPEC.md 6.1 `paginate`, 6.5; docs/mock/Editor.dc.html). The note text
// stays in the document's footnotes container, which is taken out of the paged flow and shown, labeled
// "Footnotes", below the last page only while the selection is in it. On every page that holds references the
// notes are drawn in the room paginate reserved above the bottom margin, under a 160 px rule, numbered as in the
// text, in an overlay outside the document (rule 21), built by cloning the rendered notes (never HTML strings,
// rule 11). Choosing a drawn note moves the selection to the note in the container.
import type { EditorState } from "@tiptap/pm/state";
import { TextSelection } from "@tiptap/pm/state";
import { Decoration, type EditorView } from "@tiptap/pm/view";
import type { PageBox } from "../../sp/lib/pagesetup";

// The overlay above the text that holds drawn notes and repeated table headers; created on first use.
export function overlayOf(sheet: HTMLElement): HTMLElement {
  const found = sheet.querySelector<HTMLElement>(":scope > .nebula-page-overlay");
  if (found !== null) return found;
  const layer = document.createElement("div");
  layer.className = "nebula-page-overlay";
  sheet.appendChild(layer);
  return layer;
}

function footnotesPos(state: EditorState): { pos: number; size: number } | null {
  const doc = state.doc;
  const last = doc.lastChild;
  if (last === null || last.type.name !== "footnotes") return null;
  return { pos: doc.content.size - last.nodeSize, size: last.nodeSize };
}

// The container's decoration: placed below the last page (top in editor px), shown only while being edited.
export function footnotesDecoration(state: EditorState, top: number): Decoration | null {
  const at = footnotesPos(state);
  if (at === null) return null;
  const { from, to } = state.selection;
  const editing = from > at.pos && to < at.pos + at.size;
  return Decoration.node(at.pos, at.pos + at.size, {
    class: editing ? "nebula-notes-editing" : "nebula-notes-hidden",
    style: `--nebula-notes-top: ${top.toFixed(2)}px`,
  });
}

// Puts the selection at the start of the note with this id, in the container.
function selectNote(view: EditorView, noteId: string): void {
  let target = -1;
  view.state.doc.descendants((node, pos) => {
    if (target >= 0) return false;
    if (node.type.name === "footnote" && node.attrs.noteId === noteId) {
      target = pos + 1;
      return false;
    }
    return true;
  });
  if (target < 0) return;
  const sel = TextSelection.near(view.state.doc.resolve(target + 1));
  view.dispatch(view.state.tr.setSelection(sel).scrollIntoView());
  view.focus();
}

// Draws each page's notes at its foot. `pitch` is page height plus gap; `rule` the measured separator height.
export function drawFootnotes(view: EditorView, overlay: HTMLElement, box: PageBox, pitch: number, count: number, rule: number): void {
  for (const old of Array.from(overlay.querySelectorAll(":scope > .nebula-page-notes"))) old.remove();
  const dom = view.dom as HTMLElement;
  const sheet = overlay.parentElement;
  if (sheet === null) return;
  const scale = dom.offsetWidth > 0 ? dom.getBoundingClientRect().width / dom.offsetWidth : 1;
  const sheetTop = sheet.getBoundingClientRect().top;
  const refs = Array.from(dom.querySelectorAll<HTMLElement>("sup.footnote-ref[data-note-id]"));
  const byPage = new Map<number, { n: number; li: HTMLElement; noteId: string }[]>();
  refs.forEach((ref, i) => {
    const noteId = ref.getAttribute("data-note-id") ?? "";
    const li = dom.querySelector<HTMLElement>(`ol.footnotes li[data-note-id="${CSS.escape(noteId)}"]`);
    if (noteId === "" || li === null) return;
    const r = ref.getBoundingClientRect();
    const y = ((r.top + r.bottom) / 2 - sheetTop) / scale;
    let page = Math.floor(y / pitch);
    if (page < 0) page = 0;
    if (page > count - 1) page = count - 1;
    const list = byPage.get(page) ?? [];
    list.push({ n: i + 1, li, noteId });
    byPage.set(page, list);
  });
  for (const [page, notes] of byPage) {
    const slot = document.createElement("div");
    slot.className = "nebula-page-notes";
    const s = slot.style;
    s.top = `${page * pitch}px`;
    s.left = `${box.left}px`;
    s.width = `${box.textWidthPx}px`;
    s.height = `${box.heightPx - box.bottom}px`;
    const block = document.createElement("div");
    block.className = "nebula-page-notes-block";
    block.style.paddingTop = `${Math.max(0, rule).toFixed(2)}px`;
    const list = document.createElement("ol");
    list.className = "nebula-page-notes-list";
    for (const note of notes) {
      const li = note.li.cloneNode(true) as HTMLElement;
      li.removeAttribute("contenteditable");
      for (const el of Array.from(li.querySelectorAll("[contenteditable]"))) el.removeAttribute("contenteditable");
      li.setAttribute("value", String(note.n));
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        selectNote(view, note.noteId);
      });
      list.appendChild(li);
    }
    block.appendChild(list);
    slot.appendChild(block);
    overlay.appendChild(slot);
  }
}
