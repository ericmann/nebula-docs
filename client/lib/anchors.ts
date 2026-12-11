// Comment anchors (docs/SPEC.md 6.1 "client/lib/anchors.ts"). Pure: blocks and threads arrive as data.
import type { Anchor, AnchorUpdate } from "../../sp/lib/types";

export type AnchorState = "exact" | "moved" | "block" | "detached";
export type ResolvedAnchor = { state: AnchorState; start: number; end: number };
export type TextBlock = { id: string; text: string };
export type AnchoredThread = { id: number; anchor: Anchor };

// detached: no block. exact: the quote still sits at its offsets. moved: the first occurrence of the quote in
// the block. block: the quote is gone, so the thread falls back to the whole block. An empty quote is exact
// only at its own offsets and otherwise block (an empty string "occurs" everywhere, so it never moves).
export function resolveAnchor(anchor: Anchor, block: TextBlock | null): ResolvedAnchor {
  if (block === null) return { state: "detached", start: 0, end: 0 };
  if (block.text.slice(anchor.start, anchor.end) === anchor.quote) {
    return { state: "exact", start: anchor.start, end: anchor.end };
  }
  if (anchor.quote.length > 0) {
    const at = block.text.indexOf(anchor.quote);
    if (at >= 0) return { state: "moved", start: at, end: at + anchor.quote.length };
  }
  return { state: "block", start: 0, end: 0 };
}

// The new offsets of every thread whose anchor resolves as moved. Order: ascending thread id (ids are unique).
export function refreshAnchors(threads: AnchoredThread[], blocks: TextBlock[]): AnchorUpdate[] {
  const byId = new Map<string, TextBlock>();
  for (const block of blocks) {
    if (!byId.has(block.id)) byId.set(block.id, block);
  }
  const updates: AnchorUpdate[] = [];
  for (const thread of threads) {
    const resolved = resolveAnchor(thread.anchor, byId.get(thread.anchor.blockId) ?? null);
    if (resolved.state === "moved") {
      updates.push({ threadId: thread.id, start: resolved.start, end: resolved.end });
    }
  }
  updates.sort((a, b) => a.threadId - b.threadId);
  return updates;
}
