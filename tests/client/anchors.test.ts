import { describe, expect, it } from "vitest";
import { refreshAnchors, resolveAnchor } from "../../client/lib/anchors";

const BLOCK = { id: "blockaaa0001", text: "The quick brown fox jumps over the lazy dog." };

function anchorOf(quote: string, start: number, end: number) {
  return { blockId: BLOCK.id, start, end, quote };
}

describe("resolveAnchor", () => {
  it("an unchanged quote at its offsets is exact", () => {
    expect(resolveAnchor(anchorOf("brown fox", 10, 19), BLOCK)).toEqual({ state: "exact", start: 10, end: 19 });
  });

  it("a quote that shifted inside its block is moved to its first occurrence", () => {
    const block = { id: BLOCK.id, text: "fox, fox and another fox" };
    expect(resolveAnchor(anchorOf("fox", 21, 24), block)).toEqual({ state: "exact", start: 21, end: 24 });
    expect(resolveAnchor(anchorOf("fox", 20, 23), block)).toEqual({ state: "moved", start: 0, end: 3 });
  });

  it("an edited quote falls back to the block", () => {
    expect(resolveAnchor(anchorOf("brown cat", 10, 19), BLOCK)).toEqual({ state: "block", start: 0, end: 0 });
  });

  it("a missing block is detached", () => {
    expect(resolveAnchor(anchorOf("brown fox", 10, 19), null)).toEqual({ state: "detached", start: 0, end: 0 });
  });

  it("text inserted before the quote moves it", () => {
    const block = { id: BLOCK.id, text: "Very " + BLOCK.text };
    expect(resolveAnchor(anchorOf("brown fox", 10, 19), block)).toEqual({ state: "moved", start: 15, end: 24 });
  });

  it("an empty quote is exact only at its own offsets", () => {
    expect(resolveAnchor(anchorOf("", 4, 4), BLOCK)).toEqual({ state: "exact", start: 4, end: 4 });
    expect(resolveAnchor(anchorOf("", 4, 9), BLOCK)).toEqual({ state: "block", start: 0, end: 0 });
  });
});

describe("refreshAnchors", () => {
  const blocks = [
    { id: "blockaaa0001", text: "Very The quick brown fox jumps." },
    { id: "blockaaa0002", text: "Second paragraph here." },
  ];
  const threads = [
    { id: 9, anchor: { blockId: "blockaaa0001", start: 10, end: 19, quote: "brown fox" } },
    { id: 3, anchor: { blockId: "blockaaa0002", start: 0, end: 6, quote: "Second" } },
    { id: 5, anchor: { blockId: "blockaaa0002", start: 0, end: 9, quote: "paragraph" } },
    { id: 7, anchor: { blockId: "blockaaa0001", start: 0, end: 5, quote: "gone!" } },
    { id: 2, anchor: { blockId: "blockzzz9999", start: 0, end: 4, quote: "Very" } },
  ];

  it("refreshAnchors returns only moved threads", () => {
    const ids = refreshAnchors(threads, blocks).map((u) => u.threadId);
    expect(ids).toEqual([5, 9]);
    expect(refreshAnchors(threads, blocks)).toContainEqual({ threadId: 9, start: 15, end: 24 });
    expect(refreshAnchors(threads, blocks)).toContainEqual({ threadId: 5, start: 7, end: 16 });
  });

  it("refreshAnchors is in ascending thread id", () => {
    const reversed = threads.slice().reverse();
    expect(refreshAnchors(reversed, blocks).map((u) => u.threadId)).toEqual([5, 9]);
    expect(refreshAnchors(threads, blocks)).toEqual(refreshAnchors(reversed, blocks));
  });

  it("an exact thread is not refreshed", () => {
    const exactOnly = threads.slice(1, 2);
    expect(exactOnly.map((t) => t.id)).toEqual([3]);
    expect(refreshAnchors(exactOnly, blocks)).toEqual([]);
  });
});
