// Starting a thread (docs/SPEC.md 6.6 "Comments"; 6.1 validateAnchor; 5 limits). With caps.comment and a
// non-empty selection, a "Comment" button appears by the selection and the toolbar's "Comment on selection" is
// enabled (Mod+Alt+M does the same); both work in a read-only editor, since a commenter cannot edit. The
// composer is a card in the comment margin with a "Comment" text area, Comment and Cancel. The anchor is
// { blockId, start, end, quote } in the plain text of the selection's first block, the quote cut to
// config.limits.quoteMax from its start. The server decides; the client only shows its sentence (rule 7).
// createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { config } from "../../sp/lib/config";
import type { Anchor, ThreadView } from "../../sp/lib/types";
import { getServer, ServerError } from "../platform/server";

export type CommentComposer = {
  // True when a comment can be started on the current selection.
  canComment: () => boolean;
  // Opens the composer for the current selection; false when there is nothing to comment on.
  open: () => boolean;
  // Replaces the threads (on open, and with every list the server answers).
  setThreads: (threads: ThreadView[]) => void;
  threads: () => ThreadView[];
};

export type ComposerOptions = {
  editor: Editor;
  sheet: HTMLElement;
  docId: number;
  canCommentCap: boolean;
  threads: ThreadView[];
  // The toolbar's "Comment on selection" button, when the toolbar has one.
  toolbarButton?: { element: HTMLElement; setEnabled: (on: boolean) => void; setAction: (fn: () => void) => void };
  onThreads?: (threads: ThreadView[]) => void;
};

const FONT = '"Geist", sans-serif';
const CARD_WIDTH_PX = 252;

// The comment margin beside the sheet: one per sheet, shared with the cards (P6-18).
export function commentMargin(sheet: HTMLElement): HTMLElement {
  const found = sheet.querySelector<HTMLElement>(":scope > .nebula-comment-margin");
  if (found !== null) return found;
  const margin = document.createElement("div");
  margin.className = "nebula-comment-margin";
  margin.setAttribute("role", "region");
  margin.setAttribute("aria-label", "Comment margin");
  Object.assign(margin.style, {
    position: "absolute",
    top: "0",
    left: "calc(100% + 20px)",
    width: `${CARD_WIDTH_PX}px`,
    fontFamily: FONT,
    fontSize: "13px",
    color: "#16181D",
    zIndex: "4",
  });
  sheet.appendChild(margin);
  return margin;
}

type BlockAt = { node: PMNode; pos: number };

// The innermost node holding `pos` that carries a block id and holds text directly.
function blockAt(doc: PMNode, pos: number): BlockAt | null {
  const $pos = doc.resolve(pos);
  for (let d = $pos.depth; d > 0; d--) {
    const node = $pos.node(d);
    const id: unknown = node.attrs.id;
    if (node.isTextblock && typeof id === "string" && id !== "") return { node, pos: $pos.before(d) };
  }
  return null;
}

// The plain-text offset of document position `pos` within the block: the text characters before it.
function offsetIn(block: BlockAt, pos: number): number {
  let n = 0;
  block.node.descendants((child, offset) => {
    if (!child.isText) return true;
    const start = block.pos + 1 + offset;
    const len = (child.text ?? "").length;
    if (start + len <= pos) n += len;
    else if (start < pos) n += pos - start;
    return false;
  });
  return n;
}

// The anchor of the current selection, cut to its first block and to quoteMax; null when nothing is selected
// there.
export function selectionAnchor(editor: Editor): Anchor | null {
  const { from, to, empty } = editor.state.selection;
  if (empty) return null;
  const block = blockAt(editor.state.doc, from);
  if (block === null) return null;
  const blockEnd = block.pos + block.node.nodeSize - 1;
  const text = block.node.textContent;
  const start = offsetIn(block, from);
  let end = offsetIn(block, Math.min(to, blockEnd));
  if (end - start > config.limits.quoteMax) end = start + config.limits.quoteMax;
  if (end <= start) return null;
  return { blockId: String(block.node.attrs.id), start, end, quote: text.slice(start, end) };
}

function scaleOf(editor: Editor): number {
  const el = editor.view.dom as HTMLElement;
  if (el.offsetWidth <= 0) return 1;
  const s = el.getBoundingClientRect().width / el.offsetWidth;
  return s > 0 ? s : 1;
}

// A document position's box in the sheet's unscaled coordinates.
function sheetCoords(editor: Editor, sheet: HTMLElement, pos: number): { top: number; left: number; bottom: number } {
  const origin = sheet.getBoundingClientRect();
  const scale = scaleOf(editor);
  const c = editor.view.coordsAtPos(pos);
  return { top: (c.top - origin.top) / scale, left: (c.left - origin.left) / scale, bottom: (c.bottom - origin.top) / scale };
}

function styleButton(b: HTMLButtonElement, primary: boolean): void {
  Object.assign(b.style, {
    height: "28px",
    padding: "0 10px",
    border: primary ? "1px solid #3D4EE8" : "1px solid #E4E6EA",
    borderRadius: "6px",
    background: primary ? "#3D4EE8" : "#FFFFFF",
    color: primary ? "#FFFFFF" : "#16181D",
    font: "inherit",
    cursor: "pointer",
  });
}

function refusal(body: string): string | null {
  if (body.trim() === "") return "Write a comment before sending it.";
  if (body.length > config.limits.commentMax) return `A comment can be at most ${String(config.limits.commentMax)} characters.`;
  return null;
}

export function buildCommentComposer(options: ComposerOptions): CommentComposer {
  const { editor, sheet, docId, canCommentCap } = options;
  let threads = options.threads.slice();
  const margin = commentMargin(sheet);

  // The line above the cards when the open threads reach openThreadsMax; commenting still works.
  const warning = document.createElement("p");
  warning.className = "nebula-comment-warning";
  warning.setAttribute("role", "status");
  Object.assign(warning.style, {
    margin: "0 0 8px",
    padding: "6px 10px",
    border: "1px solid #EAD48A",
    borderRadius: "6px",
    background: "#FFF8DB",
  });
  warning.hidden = true;
  margin.prepend(warning);

  const setThreads = (list: ThreadView[]) => {
    threads = list.slice();
    editor.commands.setCommentThreads(threads);
    const open = threads.filter((t) => t.open).length;
    warning.hidden = open < config.limits.openThreadsMax;
    warning.textContent = warning.hidden ? "" : `This document has ${String(open)} open comments. Resolve some to keep it easy to follow.`;
    options.onThreads?.(threads);
  };

  const canComment = () => canCommentCap && !composing && selectionAnchor(editor) !== null;

  // The floating "Comment" button by the selection.
  const float = document.createElement("button");
  float.type = "button";
  float.className = "nebula-comment-float";
  float.textContent = "Comment";
  styleButton(float, true);
  Object.assign(float.style, { position: "absolute", zIndex: "5", boxShadow: "0 2px 6px rgba(22,24,29,0.15)" });
  float.hidden = true;
  float.addEventListener("mousedown", (e) => e.preventDefault());
  float.addEventListener("click", () => {
    open();
  });
  if (canCommentCap) sheet.appendChild(float);
  // The margin sits outside the sheet, which the print layout clips; the button sits on the page, so it is hidden
  // before printing (the print layout keeps the sheet's own children).
  window.addEventListener("beforeprint", () => {
    float.hidden = true;
  });

  // The composer card.
  let composing = false;
  const card = document.createElement("form");
  card.className = "nebula-comment-composer";
  card.setAttribute("aria-label", "New comment");
  Object.assign(card.style, {
    position: "absolute",
    left: "0",
    width: `${CARD_WIDTH_PX}px`,
    boxSizing: "border-box",
    padding: "10px",
    border: "1px solid #3D4EE8",
    borderRadius: "8px",
    background: "#FFFFFF",
    boxShadow: "0 2px 8px rgba(22,24,29,0.12)",
  });
  card.hidden = true;
  const quoteLine = document.createElement("p");
  quoteLine.className = "nebula-comment-quote";
  Object.assign(quoteLine.style, { margin: "0 0 6px", color: "#5B616E", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
  const area = document.createElement("textarea");
  area.setAttribute("aria-label", "Comment");
  area.rows = 3;
  Object.assign(area.style, { width: "100%", boxSizing: "border-box", font: "inherit", resize: "vertical" });
  const error = document.createElement("p");
  error.className = "nebula-comment-error";
  error.setAttribute("role", "alert");
  Object.assign(error.style, { margin: "6px 0 0", color: "#B42318" });
  error.hidden = true;
  const actions = document.createElement("div");
  Object.assign(actions.style, { display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" });
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  styleButton(cancel, false);
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Comment";
  styleButton(submit, true);
  actions.appendChild(cancel);
  actions.appendChild(submit);
  card.appendChild(quoteLine);
  card.appendChild(area);
  card.appendChild(error);
  card.appendChild(actions);
  if (canCommentCap) margin.appendChild(card);

  let anchor: Anchor | null = null;
  let busy = false;

  const showError = (text: string) => {
    error.textContent = text;
    error.hidden = false;
  };

  const close = () => {
    composing = false;
    anchor = null;
    card.hidden = true;
    area.value = "";
    error.hidden = true;
    error.textContent = "";
    sync();
  };

  function open(): boolean {
    if (!canComment()) return false;
    anchor = selectionAnchor(editor);
    if (anchor === null) return false;
    composing = true;
    const { from } = editor.state.selection;
    card.style.top = `${Math.max(0, Math.round(sheetCoords(editor, sheet, from).top))}px`;
    quoteLine.textContent = `"${anchor.quote}"`;
    error.hidden = true;
    card.hidden = false;
    sync();
    area.focus();
    return true;
  }

  cancel.addEventListener("click", close);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });
  card.addEventListener("submit", (e) => {
    e.preventDefault();
    if (busy || anchor === null) return;
    const body = area.value;
    const refused = refusal(body);
    if (refused !== null) {
      showError(refused);
      return;
    }
    busy = true;
    getServer()
      .createThread(docId, anchor, body)
      .then((list) => {
        close();
        setThreads(list);
      })
      .catch((err: unknown) => {
        showError(err instanceof ServerError && err.message !== "" ? err.message : "The comment could not be sent. Try again.");
      })
      .finally(() => {
        busy = false;
      });
  });

  // Shows the floating button by the selection's end and enables the toolbar entry.
  function sync(): void {
    const on = canComment();
    options.toolbarButton?.setEnabled(on);
    if (!on) {
      float.hidden = true;
      return;
    }
    const { to } = editor.state.selection;
    try {
      const at = sheetCoords(editor, sheet, to);
      float.style.top = `${Math.round(at.bottom + 4)}px`;
      float.style.left = `${Math.round(at.left)}px`;
      float.hidden = false;
    } catch {
      float.hidden = true;
    }
  }

  if (canCommentCap) {
    options.toolbarButton?.setAction(() => {
      open();
    });
    editor.on("selectionUpdate", sync);
    editor.on("transaction", sync);
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.code === "KeyM") {
        e.preventDefault();
        open();
      }
    });
  }
  options.toolbarButton?.element.toggleAttribute("hidden", !canCommentCap);
  setThreads(threads);
  sync();

  return { canComment, open, setThreads, threads: () => threads.slice() };
}
