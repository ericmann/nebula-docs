// One comment card in the margin (docs/SPEC.md 6.6 "Comments", 6.2 "Threads"; docs/mock/Editor.dc.html): a
// section labeled "Comment from <author>" with the author, the time and the first comment. Only the selected card
// shows the replies in full, the reply box and the thread's actions; the others show "N replies". A block-state
// thread adds the attached-to-paragraph line; a deleted comment reads "Comment deleted"; an edited one shows
// "edited". Every control is shown from a boolean the server sent (rule 7): Reply with caps.comment, Edit with
// `mine`, Delete with `canDelete` (after a confirming step inside the card), Resolve and Reopen with
// `canResolve`. A refusal shows a sentence in the card. createElement and textContent only (rule 11).
import type { CommentView, ThreadView } from "../../sp/lib/types";
import type { AnchorState } from "../lib/anchors";

export const ATTACHED_LINE = "Attached to the paragraph. The quoted words changed after this comment.";
export const DELETED_TEXT = "Comment deleted";

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const DAY_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const KEY = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "2-digit", day: "2-digit" });

// "11:02 AM" today, "Yesterday", "Dec 7" this year, "Dec 7, 2025" before. `createdAt` is in epoch seconds; the
// present arrives from client/platform/clock.ts.
export function cardTime(createdAt: number, nowMs: number): string {
  const ms = createdAt * 1000;
  const day = KEY.format(ms);
  if (day === KEY.format(nowMs)) return TIME.format(ms);
  if (day === KEY.format(nowMs - DAY_MS)) return "Yesterday";
  const sameYear = day.slice(-4) === KEY.format(nowMs).slice(-4);
  return sameYear ? DAY.format(ms) : DAY_YEAR.format(ms);
}

// What the card can ask for. Each resolves once the threads are replaced, or rejects with a sentence to show.
export type CardActions = {
  reply: (body: string) => Promise<void>;
  edit: (commentId: number, body: string) => Promise<void>;
  remove: (commentId: number) => Promise<void>;
  resolve: () => Promise<void>;
  reopen: () => Promise<void>;
  // The card changed height on its own (an edit field, a confirming step, a sentence): place the cards again.
  relayout: () => void;
};

export type CardOptions = {
  thread: ThreadView;
  state: AnchorState;
  selected: boolean;
  nowMs: number;
  // caps.comment, as the server sent it.
  canComment: boolean;
  actions?: CardActions;
};

const PALETTE = ["#2A6B5A", "#8A4B2A", "#6A3D8F", "#3D4EE8", "#7A5C12", "#2F5F8A"];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter((p) => p !== "");
  const first = parts[0]?.charAt(0) ?? "?";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? "") : "";
  return (first + last).toUpperCase();
}

function colorOf(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return PALETTE[sum % PALETTE.length] ?? "#5F646D";
}

function div(className: string, text?: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = className;
  if (text !== undefined) d.textContent = text;
  return d;
}

function smallButton(text: string, label?: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "nebula-card-button";
  b.textContent = text;
  if (label !== undefined) b.setAttribute("aria-label", label);
  Object.assign(b.style, {
    height: "24px",
    padding: "0 8px",
    border: "1px solid #E4E6EA",
    borderRadius: "6px",
    background: "#FFFFFF",
    color: "#16181D",
    font: "inherit",
    cursor: "pointer",
  });
  return b;
}

// Inline styles for the rows and fields the actions add (the card's own look is in comments.css).
function rowStyle(el: HTMLElement): void {
  Object.assign(el.style, { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", marginTop: "6px" });
}

function fieldStyle(el: HTMLTextAreaElement): void {
  Object.assign(el.style, {
    flex: "1",
    minWidth: "0",
    width: "100%",
    boxSizing: "border-box",
    padding: "4px 8px",
    border: "1px solid #E4E6EA",
    borderRadius: "6px",
    font: "inherit",
    resize: "vertical",
  });
}

function header(name: string, when: string, edited: boolean): HTMLDivElement {
  const row = div("nebula-card-head");
  const badge = document.createElement("span");
  badge.className = "nebula-card-avatar";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = initials(name);
  badge.style.background = colorOf(name);
  const who = document.createElement("strong");
  who.textContent = name;
  const time = document.createElement("span");
  time.className = "nebula-card-time";
  time.textContent = when;
  row.appendChild(badge);
  row.appendChild(who);
  row.appendChild(time);
  if (edited) {
    const mark = document.createElement("span");
    mark.className = "nebula-card-edited";
    mark.textContent = "edited";
    mark.style.color = "#5F646D";
    row.appendChild(mark);
  }
  return row;
}

// Leaves a text field on Escape without submitting.
function escapeLeaves(field: HTMLTextAreaElement, leave: () => void): void {
  field.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      leave();
    }
  });
}

export function buildCommentCard(options: CardOptions): HTMLElement {
  const { thread, state, selected, nowMs, canComment, actions } = options;
  const card = document.createElement("section");
  card.className = selected ? "nebula-comment-card nebula-comment-card-selected" : "nebula-comment-card";
  card.dataset.threadId = String(thread.id);
  card.setAttribute("aria-label", `Comment from ${thread.authorName}`);
  if (selected) card.setAttribute("aria-current", "true");
  card.tabIndex = 0;

  // The refusal sentence, shown until the next action.
  const alert = div("nebula-card-error");
  alert.setAttribute("role", "alert");
  Object.assign(alert.style, { marginTop: "6px", color: "#B42318" });
  alert.hidden = true;
  const relayout = () => actions?.relayout();
  const refuse = (sentence: string) => {
    alert.textContent = sentence;
    alert.hidden = false;
    relayout();
  };
  const clear = () => {
    alert.hidden = true;
    alert.textContent = "";
  };
  // Runs an action with its controls disabled; a rejection shows its sentence and changes nothing.
  const run = (controls: HTMLElement[], act: () => Promise<void>) => {
    clear();
    for (const c of controls) c.setAttribute("aria-disabled", "true");
    act().catch((err: unknown) => {
      for (const c of controls) c.removeAttribute("aria-disabled");
      refuse(err instanceof Error && err.message !== "" ? err.message : "That could not be done. Try again.");
    });
  };
  const busy = (el: HTMLElement) => el.getAttribute("aria-disabled") === "true";

  // One comment: header, body, and (on the selected card) its Edit and Delete.
  const commentBlock = (c: CommentView, className: string): HTMLDivElement => {
    const block = div(className);
    block.dataset.commentId = String(c.id);
    block.appendChild(header(c.authorName, cardTime(c.createdAt, nowMs), c.edited && !c.deleted));
    const body = div(c.deleted ? "nebula-card-body nebula-card-deleted" : "nebula-card-body", c.deleted ? DELETED_TEXT : c.body);
    block.appendChild(body);
    if (!selected || actions === undefined || c.deleted) return block;
    const row = div("nebula-card-actions");
    rowStyle(row);
    if (c.mine) {
      const edit = smallButton("Edit", "Edit comment");
      edit.addEventListener("click", () => {
        clear();
        const field = document.createElement("textarea");
        field.className = "nebula-card-field";
        field.setAttribute("aria-label", "Edit comment");
        field.rows = 2;
        field.value = c.body;
        fieldStyle(field);
        const save = smallButton("Save");
        const cancel = smallButton("Cancel");
        const editRow = div("nebula-card-actions");
        rowStyle(editRow);
        editRow.appendChild(save);
        editRow.appendChild(cancel);
        const restore = () => {
          field.replaceWith(body);
          editRow.replaceWith(row);
          relayout();
        };
        save.addEventListener("click", () => {
          if (!busy(save)) run([save, cancel], () => actions.edit(c.id, field.value));
        });
        cancel.addEventListener("click", restore);
        escapeLeaves(field, restore);
        body.replaceWith(field);
        row.replaceWith(editRow);
        relayout();
        field.focus();
      });
      row.appendChild(edit);
    }
    if (c.canDelete) {
      const del = smallButton("Delete", "Delete comment");
      del.addEventListener("click", () => {
        clear();
        const confirm = div("nebula-card-confirm");
        rowStyle(confirm);
        const ask = document.createElement("span");
        ask.textContent = "Delete this comment?";
        const yes = smallButton("Delete");
        const no = smallButton("Cancel");
        confirm.appendChild(ask);
        confirm.appendChild(yes);
        confirm.appendChild(no);
        yes.addEventListener("click", () => {
          if (!busy(yes)) run([yes, no], () => actions.remove(c.id));
        });
        no.addEventListener("click", () => {
          confirm.replaceWith(row);
          relayout();
        });
        row.replaceWith(confirm);
        relayout();
        no.focus();
      });
      row.appendChild(del);
    }
    if (row.childElementCount > 0) block.appendChild(row);
    return block;
  };

  const first = thread.comments[0];
  if (first !== undefined) {
    const block = commentBlock(first, "nebula-card-first");
    card.appendChild(block);
  } else {
    card.appendChild(header(thread.authorName, cardTime(thread.createdAt, nowMs), false));
  }
  if (state === "block") card.appendChild(div("nebula-card-attached", ATTACHED_LINE));

  const replies = thread.comments.slice(1);
  if (selected) {
    for (const r of replies) card.appendChild(commentBlock(r, "nebula-card-reply"));
    const box = div("nebula-card-reply-box");
    if (canComment && thread.open && actions !== undefined) {
      const input = document.createElement("textarea");
      input.className = "nebula-card-reply-input";
      input.rows = 1;
      fieldStyle(input);
      input.style.resize = "none";
      input.placeholder = "Reply";
      input.setAttribute("aria-label", `Reply to ${thread.authorName}`);
      // Enter sends, Shift+Enter adds a line, Escape leaves the field.
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          if (busy(input)) return;
          if (input.value.trim() === "") {
            refuse("Write a reply before sending it.");
            return;
          }
          const body = input.value;
          run([input], () => actions.reply(body));
        }
      });
      escapeLeaves(input, () => {
        input.blur();
        card.focus();
      });
      box.appendChild(input);
    }
    if (thread.canResolve && actions !== undefined) {
      const toggle = thread.open ? smallButton("Resolve", "Resolve thread") : smallButton("Reopen", "Reopen thread");
      toggle.addEventListener("click", () => {
        if (!busy(toggle)) run([toggle], () => (thread.open ? actions.resolve() : actions.reopen()));
      });
      box.appendChild(toggle);
    }
    if (box.childElementCount > 0) card.appendChild(box);
  } else if (replies.length > 0) {
    card.appendChild(div("nebula-card-count", replies.length === 1 ? "1 reply" : `${String(replies.length)} replies`));
  }
  card.appendChild(alert);
  return card;
}
