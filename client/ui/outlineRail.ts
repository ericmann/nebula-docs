// The outline rail (docs/SPEC.md 2; docs/mock/Editor.dc.html): the title and headings, in document order, through
// buildOutline, indented 12 px per level and rebuilt on every change. Choosing a row scrolls its block into view,
// puts the selection there and marks the row current. Each row's page is pageOf(...) with the pagination plugin's
// current breaks, refreshed after every repagination.
// createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import { buildOutline, type OutlineHeading, type OutlineRow } from "../lib/outline";
import { pageOf as pageOfBreaks } from "../lib/paging";
import { paginationKey } from "../editor/pagination";

export const OUTLINE_EMPTY = "Headings you add will appear here.";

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
    if (next.length === 0) {
      const item = document.createElement("li");
      item.className = "nebula-outline-empty";
      item.textContent = OUTLINE_EMPTY;
      list.appendChild(item);
    }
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
      // The name reads "<heading> page <n>", from the content (no aria-label that could differ from the visible
      // text): the bare number is drawn for the eye, the words for screen readers.
      page.setAttribute("aria-hidden", "true");
      const spoken = document.createElement("span");
      spoken.className = "nebula-sr-only";
      spoken.textContent = ` page ${String(row.page)}`;
      b.appendChild(label);
      b.appendChild(page);
      b.appendChild(spoken);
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

  // Pages from the pagination plugin's breaks: the block ids in document order place each heading.
  const fromBreaks = (blockId: string): number => {
    const st = paginationKey.getState(editor.state);
    if (st === undefined || st.breaks.length === 0) return 1;
    const order: string[] = [];
    editor.state.doc.descendants((node) => {
      const id = node.attrs.id;
      if (typeof id === "string" && id !== "") order.push(id);
      return node.type.name !== "footnotes";
    });
    return pageOfBreaks(st.breaks, blockId, 0, order);
  };
  pageOf = fromBreaks;

  editor.on("transaction", ({ transaction }) => {
    if (transaction.docChanged || transaction.getMeta(paginationKey) !== undefined) refresh();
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
