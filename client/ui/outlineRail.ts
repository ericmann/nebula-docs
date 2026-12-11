// The outline rail (docs/SPEC.md 2; docs/mock/Editor.dc.html): the title and headings, in document order, through
// buildOutline, indented 12 px per level and rebuilt on every change. Choosing a row scrolls its block into view,
// puts the selection there and marks the row current. Page numbers are 1 until pagination reports them (P4-16).
// createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import { buildOutline, type OutlineHeading, type OutlineRow } from "../lib/outline";

const INDENT_PX = 12;

export type OutlineRail = { refresh: () => void; setPages: (pageOf: (blockId: string) => number) => void };

// The title counts as a level-1 entry, so headings indent from it as they do from a Heading 1.
function headingsOf(editor: Editor, pageOf: (blockId: string) => number): OutlineHeading[] {
  const out: OutlineHeading[] = [];
  editor.state.doc.forEach((node) => {
    const name = node.type.name;
    if (name !== "title" && name !== "heading") return;
    const text = node.textContent.trim();
    const id = node.attrs.id;
    if (text === "" || typeof id !== "string") return;
    out.push({ blockId: id, level: name === "title" ? 1 : Number(node.attrs.level), text, page: pageOf(id) });
  });
  return out;
}

function positionOf(editor: Editor, blockId: string): number | null {
  let found: number | null = null;
  editor.state.doc.forEach((node, offset) => {
    if (found === null && node.attrs.id === blockId) found = offset;
  });
  return found;
}

export function buildOutlineRail(nav: HTMLElement, editor: Editor): OutlineRail {
  nav.setAttribute("aria-label", "Outline");
  const heading = document.createElement("div");
  heading.className = "nebula-outline-heading";
  heading.textContent = "Outline";
  const list = document.createElement("ul");
  list.className = "nebula-outline-list";
  nav.appendChild(heading);
  nav.appendChild(list);

  let pageOf: (blockId: string) => number = () => 1;
  let current: string | null = null;
  let shown = "";

  const choose = (row: OutlineRow) => {
    const pos = positionOf(editor, row.blockId);
    if (pos === null) return;
    current = row.blockId;
    editor.chain().focus().setTextSelection(pos + 1).run();
    const dom = editor.view.nodeDOM(pos);
    if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "start" });
    render(rows);
  };

  let rows: OutlineRow[] = [];

  function render(next: OutlineRow[]): void {
    const key = JSON.stringify(next) + "|" + String(current);
    if (key === shown) return;
    shown = key;
    list.replaceChildren();
    for (const row of next) {
      const item = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nebula-outline-row";
      b.style.paddingLeft = String(8 + row.indent * INDENT_PX) + "px";
      b.dataset.blockId = row.blockId;
      const label = document.createElement("span");
      label.className = "nebula-outline-text";
      label.textContent = row.text;
      const page = document.createElement("span");
      page.className = "nebula-outline-page";
      page.textContent = String(row.page);
      b.appendChild(label);
      b.appendChild(page);
      b.setAttribute("aria-label", `${row.text}, page ${row.page}`);
      if (row.blockId === current) b.setAttribute("aria-current", "location");
      b.addEventListener("click", () => choose(row));
      item.appendChild(b);
      list.appendChild(item);
    }
  }

  const refresh = () => {
    rows = buildOutline(headingsOf(editor, pageOf));
    render(rows);
  };

  editor.on("transaction", ({ transaction }) => {
    if (transaction.docChanged) refresh();
  });
  refresh();

  return {
    refresh,
    setPages: (next) => {
      pageOf = next;
      refresh();
    },
  };
}
