// The comment margin (docs/SPEC.md 6.6 "Comments"; docs/mock/Editor.dc.html): beside the page stack, inside the
// sheet's box so it scales and scrolls with the pages (rule 22: the zoom transform carries it). A count line
// ("N open", "N detached", "N resolved") sits above the cards; each open, attached thread has a 252 px card at
// the vertical position of its anchor (P6-16's plugin state), placed by stackCards so none overlap. Selecting a
// card selects its highlight and scrolls it into view; clicking a highlight selects its card.
// createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import type { ThreadView } from "../../sp/lib/types";
import { commentKey, onCommentAnchors, type ResolvedThread } from "../editor/commentDecorations";
import { stackCards } from "../lib/cards";
import { nowMs } from "../platform/clock";
import { buildCommentCard } from "./commentCard";
import { commentMargin } from "./commentComposer";

// Vertical space between stacked cards and below the count line, in unscaled px.
const CARD_GAP_PX = 8;

export type CommentsMargin = {
  element: HTMLElement;
  setThreads: (threads: ThreadView[]) => void;
  select: (threadId: number | null) => void;
  // The "N detached" and "N resolved" buttons (wired by the lists, P6-20).
  detachedButton: HTMLButtonElement;
  resolvedButton: HTMLButtonElement;
};

function countButton(className: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `nebula-comment-count-button ${className}`;
  return b;
}

export function buildCommentsMargin(editor: Editor, sheet: HTMLElement): CommentsMargin {
  const margin = commentMargin(sheet);
  margin.classList.add("nebula-comments");

  const counts = document.createElement("div");
  counts.className = "nebula-comment-counts";
  const openCount = document.createElement("strong");
  openCount.className = "nebula-comment-open-count";
  const detachedButton = countButton("nebula-comment-detached-count");
  const resolvedButton = countButton("nebula-comment-resolved-count");
  counts.appendChild(openCount);
  counts.appendChild(detachedButton);
  counts.appendChild(resolvedButton);
  margin.prepend(counts);

  const layer = document.createElement("div");
  layer.className = "nebula-comment-cards";
  margin.appendChild(layer);

  let threads: ThreadView[] = [];
  let lastSelected: number | null = null;

  const anchors = (): ResolvedThread[] => commentKey.getState(editor.state)?.anchors ?? [];
  const selectedId = (): number | null => commentKey.getState(editor.state)?.selected ?? null;

  function select(threadId: number | null): void {
    editor.commands.selectCommentThread(threadId);
    if (threadId === null) return;
    const mark = (editor.view.dom as HTMLElement).querySelector<HTMLElement>(`[data-thread-id="${String(threadId)}"]`);
    mark?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function render(): void {
    // The count line sits at the page's top margin, like the mock.
    margin.style.paddingTop = sheet.style.paddingTop;
    const list = anchors();
    const selected = selectedId();
    lastSelected = selected;
    const open = threads.filter((t) => t.open).length;
    const detached = list.filter((a) => a.state === "detached").length;
    const resolved = threads.length - open;
    openCount.textContent = `${String(open)} open`;
    detachedButton.textContent = `${String(detached)} detached`;
    resolvedButton.textContent = `${String(resolved)} resolved`;

    const byId = new Map<number, ThreadView>();
    for (const t of threads) byId.set(t.id, t);
    while (layer.firstChild) layer.firstChild.remove();
    const now = nowMs();
    const placed: { id: number; card: HTMLElement; top: number }[] = [];
    for (const a of list) {
      const thread = byId.get(a.threadId);
      if (thread === undefined || !thread.open || a.state === "detached") continue;
      const card = buildCommentCard({ thread, state: a.state, selected: a.threadId === selected, nowMs: now });
      card.addEventListener("click", () => {
        if (selectedId() !== a.threadId) select(a.threadId);
      });
      card.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === card) {
          e.preventDefault();
          select(a.threadId);
        }
      });
      layer.appendChild(card);
      placed.push({ id: a.threadId, card, top: a.top ?? 0 });
    }
    // Cards start below the count line (and the warning line, when shown).
    const floor = layer.offsetTop + CARD_GAP_PX;
    const tops = stackCards(
      placed.map((p) => ({ id: p.id, anchorTop: Math.max(p.top, floor), height: p.card.offsetHeight })),
      CARD_GAP_PX,
    );
    const cardOf = new Map<number, HTMLElement>();
    for (const p of placed) cardOf.set(p.id, p.card);
    for (const t of tops) {
      const card = cardOf.get(t.id);
      if (card !== undefined) card.style.top = `${String(Math.round(t.top - layer.offsetTop))}px`;
    }
  }

  onCommentAnchors(editor, render);
  editor.on("transaction", () => {
    if (selectedId() !== lastSelected) render();
  });
  // Clicking a highlight (or a tinted block) selects its card.
  editor.view.dom.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-thread-id]") : null;
    if (target === null) return;
    const id = Number(target.dataset.threadId);
    if (Number.isInteger(id) && id !== selectedId()) editor.commands.selectCommentThread(id);
  });

  return {
    element: margin,
    setThreads: (list: ThreadView[]) => {
      threads = list.slice();
      render();
    },
    select,
    detachedButton,
    resolvedButton,
  };
}
