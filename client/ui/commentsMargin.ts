// The comment margin (docs/SPEC.md 6.6 "Comments"; docs/mock/Editor.dc.html): beside the page stack, inside the
// sheet's box so it scales and scrolls with the pages (rule 22: the zoom transform carries it). A count line
// ("N open", "N detached", "N resolved") sits above the cards; each open, attached thread has a 252 px card at
// the vertical position of its anchor (P6-16's plugin state), placed by stackCards so none overlap. Selecting a
// card selects its highlight and scrolls it into view; clicking a highlight selects its card.
// createElement and textContent only (rule 11).
import type { Editor } from "@tiptap/core";
import type { Caps, ThreadView } from "../../sp/lib/types";
import { commentKey, onCommentAnchors, type ResolvedThread } from "../editor/commentDecorations";
import { stackCards } from "../lib/cards";
import { nowMs } from "../platform/clock";
import { getServer, ServerError } from "../platform/server";
import { buildCommentCard, type CardActions } from "./commentCard";
import { commentMargin } from "./commentComposer";
import { openCommentsPanel, type CommentsPanel, type PanelEntry } from "./commentsPanel";

// Vertical space between stacked cards and below the count line, in unscaled px.
const CARD_GAP_PX = 8;
// Below this desk width the margin collapses to one "N comments" button (docs/SPEC.md 6.6 "Comments").
const NARROW_DESK_PX = 1180;

type PanelKind = "detached" | "resolved" | "all";

export type CommentsMargin = {
  element: HTMLElement;
  setThreads: (threads: ThreadView[]) => void;
  select: (threadId: number | null) => void;
  // The "N detached" and "N resolved" buttons, and the narrow layout's "N comments".
  detachedButton: HTMLButtonElement;
  resolvedButton: HTMLButtonElement;
  countButton: HTMLButtonElement;
};

// The mount root's document id and caps, as the page wrote them from the server (data-doc-id, data-caps).
function mountContext(sheet: HTMLElement): { docId: number | null; caps: Partial<Caps> } {
  const root = sheet.closest<HTMLElement>("[data-nebula-mount]");
  const id = Number(root?.dataset.docId ?? "");
  let caps: Partial<Caps> = {};
  try {
    const parsed = JSON.parse(root?.dataset.caps ?? "{}") as unknown;
    if (typeof parsed === "object" && parsed !== null) caps = parsed as Partial<Caps>;
  } catch {
    caps = {};
  }
  return { docId: Number.isInteger(id) && id > 0 ? id : null, caps };
}

// The sentence a refused thread action shows in its card.
function refusalSentence(err: unknown): string {
  if (err instanceof ServerError) {
    if (err.code === "network") return "The network failed. Try again.";
    if (err.status === 403 || err.code === "forbidden") return "You do not have permission to do that.";
    if (err.status === 404 || err.code === "not_found") return "This comment is no longer there. Reload the page to see the latest.";
    if (err.code === "rate_limited") return "That was too quick. Wait a moment and try again.";
    if (/[.!?]$/.test(err.message)) return err.message;
  }
  return "That could not be done. Try again.";
}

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

  // Panels and the narrow layout's count button lie over the right edge of the desk, in the desk's row.
  const desk = sheet.parentElement;
  const host = desk?.parentElement ?? sheet;
  host.classList.add("nebula-comments-host");
  const allButton = countButton("nebula-comments-count");
  allButton.hidden = true;
  host.appendChild(allButton);
  let narrow = false;
  let panel: { kind: PanelKind; view: CommentsPanel } | null = null;

  let threads: ThreadView[] = [];
  let placed: { id: number; card: HTMLElement; top: number }[] = [];
  let lastSelected: number | null = null;
  let lastKey = "";
  const context = mountContext(sheet);

  // Replaces the threads everywhere they are drawn: the highlights (which notify the cards) and the cards.
  const replace = (list: ThreadView[]) => {
    threads = list.slice();
    editor.commands.setCommentThreads(threads);
    render();
  };
  // Calls a Server method and replaces the threads with its answer; a refusal rejects with a sentence.
  const act = async (call: (docId: number) => Promise<ThreadView[]>): Promise<void> => {
    const docId = context.docId;
    if (docId === null) throw new Error("This document is not saved yet.");
    let list: ThreadView[];
    try {
      list = await call(docId);
    } catch (err) {
      throw new Error(refusalSentence(err));
    }
    replace(list);
  };
  const actionsFor = (threadId: number): CardActions => ({
    reply: (body) => act((id) => getServer().reply(id, threadId, body)),
    edit: (commentId, body) => act((id) => getServer().editComment(id, commentId, body)),
    remove: (commentId) => act((id) => getServer().deleteComment(id, commentId)),
    resolve: () => act((id) => getServer().resolveThread(id, threadId)),
    reopen: () => act((id) => getServer().reopenThread(id, threadId)),
    relayout: () => place(),
  });

  const anchors = (): ResolvedThread[] => commentKey.getState(editor.state)?.anchors ?? [];
  const selectedId = (): number | null => commentKey.getState(editor.state)?.selected ?? null;

  function select(threadId: number | null): void {
    editor.commands.selectCommentThread(threadId);
    if (threadId === null) return;
    const mark = (editor.view.dom as HTMLElement).querySelector<HTMLElement>(`[data-thread-id="${String(threadId)}"]`);
    mark?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // The threads a panel lists: detached open threads, resolved threads, or (narrow) every open thread.
  function entriesFor(kind: PanelKind): PanelEntry[] {
    const states = new Map<number, ResolvedThread["state"]>();
    for (const a of anchors()) states.set(a.threadId, a.state);
    const out: PanelEntry[] = [];
    for (const t of threads) {
      const state = states.get(t.id) ?? "exact";
      if (kind === "detached" && t.open && state === "detached") out.push({ thread: t, state });
      if (kind === "resolved" && !t.open) out.push({ thread: t, state });
      if (kind === "all" && t.open) out.push({ thread: t, state });
    }
    return out;
  }

  const LABELS: Record<PanelKind, { label: string; empty: string }> = {
    detached: { label: "Detached comments", empty: "No comments have lost their place." },
    resolved: { label: "Resolved comments", empty: "No resolved comments." },
    all: { label: "Comments", empty: "No open comments." },
  };

  function openPanel(kind: PanelKind, opener: HTMLElement): void {
    const returnFocus = panel !== null ? (panel.kind === "all" ? allButton : opener) : opener;
    panel?.view.close();
    const extra: HTMLElement[] = [];
    if (kind === "all") {
      const resolvedHere = countButton("nebula-comment-resolved-count");
      resolvedHere.textContent = resolvedButton.textContent;
      resolvedHere.addEventListener("click", () => openPanel("resolved", allButton));
      extra.push(resolvedHere);
    }
    const view = openCommentsPanel({
      host,
      label: LABELS[kind].label,
      empty: LABELS[kind].empty,
      entries: entriesFor(kind),
      card: (e) =>
        buildCommentCard({
          thread: e.thread,
          state: e.state,
          selected: true,
          nowMs: nowMs(),
          canComment: context.caps.comment === true,
          actions: { ...actionsFor(e.thread.id), relayout: () => undefined },
        }),
      extra,
      returnFocus,
      onClose: () => {
        if (panel?.view === view) panel = null;
      },
    });
    panel = { kind, view };
  }

  detachedButton.addEventListener("click", () => openPanel("detached", detachedButton));
  resolvedButton.addEventListener("click", () => openPanel("resolved", resolvedButton));
  allButton.addEventListener("click", () => openPanel("all", allButton));

  // Below NARROW_DESK_PX of desk width the count line and the cards give way to the "N comments" button; the
  // highlights stay. Measured on the desk with a ResizeObserver, never the window (rule 22).
  const applyWidth = () => {
    if (desk === null) return;
    const next = desk.clientWidth < NARROW_DESK_PX;
    if (next === narrow) return;
    narrow = next;
    counts.hidden = narrow;
    layer.hidden = narrow;
    allButton.hidden = !narrow;
    if (!narrow && panel?.kind === "all") panel.view.close();
  };
  if (desk !== null && typeof ResizeObserver !== "undefined") new ResizeObserver(applyWidth).observe(desk);
  applyWidth();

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
    allButton.textContent = open === 1 ? "1 comment" : `${String(open)} comments`;
    if (panel !== null) panel.view.update(entriesFor(panel.kind));

    const byId = new Map<number, ThreadView>();
    for (const t of threads) byId.set(t.id, t);
    // Only the tops moved (a repagination, an edit elsewhere): place the same cards again, so a reply being
    // written keeps its text and focus.
    const key = JSON.stringify([threads, selected, list.map((a) => [a.threadId, a.state])]);
    if (key === lastKey) {
      const tops = new Map<number, number>();
      for (const a of list) tops.set(a.threadId, a.top ?? 0);
      placed = placed.map((p) => ({ ...p, top: tops.get(p.id) ?? p.top }));
      place();
      return;
    }
    lastKey = key;
    while (layer.firstChild) layer.firstChild.remove();
    const now = nowMs();
    placed = [];
    for (const a of list) {
      const thread = byId.get(a.threadId);
      if (thread === undefined || !thread.open || a.state === "detached") continue;
      const card = buildCommentCard({
        thread,
        state: a.state,
        selected: a.threadId === selected,
        nowMs: now,
        canComment: context.caps.comment === true,
        actions: actionsFor(a.threadId),
      });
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
    place();
  }

  // Stacks the drawn cards at their anchors. Cards start below the count line (and the warning line, if shown).
  function place(): void {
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
    // From the composer (which has already drawn the highlights).
    setThreads: (list: ThreadView[]) => {
      threads = list.slice();
      render();
    },
    select,
    detachedButton,
    resolvedButton,
    countButton: allButton,
  };
}
