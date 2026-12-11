// One comment card in the margin (docs/SPEC.md 6.6 "Comments"; docs/mock/Editor.dc.html): a section labeled
// "Comment from <author>" with the author, the time and the first comment. Only the selected card shows the
// replies in full and the reply box; the others show "N replies". A block-state thread adds the attached-to-
// paragraph line; a deleted comment reads "Comment deleted". createElement and textContent only (rule 11).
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

function header(name: string, when: string): HTMLDivElement {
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
  return row;
}

function bodyOf(c: CommentView): HTMLDivElement {
  const d = div(c.deleted ? "nebula-card-body nebula-card-deleted" : "nebula-card-body", c.deleted ? DELETED_TEXT : c.body);
  return d;
}

export type CardOptions = { thread: ThreadView; state: AnchorState; selected: boolean; nowMs: number };

export function buildCommentCard(options: CardOptions): HTMLElement {
  const { thread, state, selected, nowMs } = options;
  const card = document.createElement("section");
  card.className = selected ? "nebula-comment-card nebula-comment-card-selected" : "nebula-comment-card";
  card.dataset.threadId = String(thread.id);
  card.setAttribute("aria-label", `Comment from ${thread.authorName}`);
  if (selected) card.setAttribute("aria-current", "true");
  card.tabIndex = 0;

  const first = thread.comments[0];
  card.appendChild(header(thread.authorName, cardTime(first?.createdAt ?? thread.createdAt, nowMs)));
  if (first !== undefined) card.appendChild(bodyOf(first));
  if (state === "block") card.appendChild(div("nebula-card-attached", ATTACHED_LINE));

  const replies = thread.comments.slice(1);
  if (selected) {
    for (const r of replies) {
      const item = div("nebula-card-reply");
      item.appendChild(header(r.authorName, cardTime(r.createdAt, nowMs)));
      item.appendChild(bodyOf(r));
      card.appendChild(item);
    }
    const box = div("nebula-card-reply-box");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "nebula-card-reply-input";
    input.placeholder = "Reply";
    input.setAttribute("aria-label", `Reply to ${thread.authorName}`);
    box.appendChild(input);
    card.appendChild(box);
  } else if (replies.length > 0) {
    card.appendChild(div("nebula-card-count", replies.length === 1 ? "1 reply" : `${String(replies.length)} replies`));
  }
  return card;
}
