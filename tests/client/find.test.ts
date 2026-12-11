import { describe, expect, it } from "vitest";
import { findAll } from "../../client/lib/find";

describe("findAll", () => {
  it("matches are in document order", () => {
    const blocks = [
      { id: "b2", text: "cat and cat" },
      { id: "b1", text: "no match" },
      { id: "b3", text: "a cat" },
    ];
    expect(findAll(blocks, "cat", true)).toEqual([
      { blockId: "b2", start: 0, end: 3 },
      { blockId: "b2", start: 8, end: 11 },
      { blockId: "b3", start: 2, end: 5 },
    ]);
  });

  it("matches do not overlap", () => {
    expect(findAll([{ id: "a", text: "aaaa" }], "aa", true)).toEqual([
      { blockId: "a", start: 0, end: 2 },
      { blockId: "a", start: 2, end: 4 },
    ]);
    expect(findAll([{ id: "a", text: "aaa" }], "aa", true)).toEqual([{ blockId: "a", start: 0, end: 2 }]);
  });

  it("an empty needle finds nothing", () => {
    expect(findAll([{ id: "a", text: "anything" }], "", false)).toEqual([]);
    expect(findAll([{ id: "a", text: "anything" }], "", true)).toEqual([]);
  });

  it("matchCase distinguishes case", () => {
    const blocks = [{ id: "a", text: "Cat cat CAT" }];
    expect(findAll(blocks, "cat", true)).toEqual([{ blockId: "a", start: 4, end: 7 }]);
    expect(findAll(blocks, "cAt", false)).toEqual([
      { blockId: "a", start: 0, end: 3 },
      { blockId: "a", start: 4, end: 7 },
      { blockId: "a", start: 8, end: 11 },
    ]);
  });

  it("a match at the end of a block is found", () => {
    expect(findAll([{ id: "a", text: "the end" }], "end", true)).toEqual([{ blockId: "a", start: 4, end: 7 }]);
    expect(findAll([{ id: "a", text: "x" }], "x", false)).toEqual([{ blockId: "a", start: 0, end: 1 }]);
  });
});
