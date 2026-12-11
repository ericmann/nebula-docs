// The comments panel (docs/SPEC.md 6.6 "Comments"): a labeled region over the right edge of the desk that lists
// threads, each with its original quote in quotation marks and its comments (the detached list from
// "N detached", the resolved list from "N resolved", and every thread from "N comments" when the desk is narrow).
// Escape or Close closes it and returns focus to the control that opened it. createElement and textContent only
// (rule 11).
import type { ThreadView } from "../../sp/lib/types";
import type { AnchorState } from "../lib/anchors";

export type PanelEntry = { thread: ThreadView; state: AnchorState };

export type PanelOptions = {
  // The element the panel is laid over (positioned; the desk's row).
  host: HTMLElement;
  // The region's accessible name and visible heading.
  label: string;
  entries: PanelEntry[];
  empty: string;
  // Builds the card of one entry (the margin's card, with its actions).
  card: (entry: PanelEntry) => HTMLElement;
  // Controls shown under the heading (e.g. "N resolved" in the narrow panel).
  extra?: HTMLElement[];
  returnFocus: HTMLElement | null;
  onClose: () => void;
};

export type CommentsPanel = {
  element: HTMLElement;
  update: (entries: PanelEntry[]) => void;
  close: () => void;
};

export function openCommentsPanel(options: PanelOptions): CommentsPanel {
  const panel = document.createElement("section");
  panel.className = "nebula-comments-panel";
  panel.setAttribute("aria-label", options.label);
  panel.tabIndex = -1;

  const head = document.createElement("div");
  head.className = "nebula-comments-panel-head";
  const heading = document.createElement("h2");
  heading.textContent = options.label;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "nebula-comments-panel-close";
  close.textContent = "Close";
  close.setAttribute("aria-label", `Close ${options.label.toLowerCase()}`);
  head.appendChild(heading);
  head.appendChild(close);
  panel.appendChild(head);
  if (options.extra !== undefined && options.extra.length > 0) {
    const row = document.createElement("div");
    row.className = "nebula-comments-panel-extra";
    for (const el of options.extra) row.appendChild(el);
    panel.appendChild(row);
  }
  const list = document.createElement("ul");
  list.className = "nebula-comments-panel-list";
  panel.appendChild(list);

  // Ascending thread id, so the list does not jump around between updates.
  const fill = (entries: PanelEntry[]) => {
    const keep = panel.contains(document.activeElement) ? document.activeElement : null;
    while (list.firstChild) list.firstChild.remove();
    const sorted = entries.slice().sort((a, b) => a.thread.id - b.thread.id);
    if (sorted.length === 0) {
      const none = document.createElement("li");
      none.className = "nebula-comments-panel-empty";
      none.textContent = options.empty;
      list.appendChild(none);
    }
    for (const e of sorted) {
      const item = document.createElement("li");
      item.className = "nebula-comments-panel-item";
      const quote = document.createElement("p");
      quote.className = "nebula-comments-panel-quote";
      quote.textContent = `"${e.thread.anchor.quote}"`;
      item.appendChild(quote);
      item.appendChild(options.card(e));
      list.appendChild(item);
    }
    // A rebuilt list loses the focused control; keep focus inside the panel.
    if (keep !== null && !panel.contains(keep)) panel.focus();
  };
  fill(options.entries);

  let closed = false;
  const shut = () => {
    if (closed) return;
    closed = true;
    panel.remove();
    options.onClose();
    options.returnFocus?.focus();
  };
  close.addEventListener("click", shut);
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      shut();
    }
  });

  options.host.appendChild(panel);
  close.focus();
  return { element: panel, update: fill, close: shut };
}
