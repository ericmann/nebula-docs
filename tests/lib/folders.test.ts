import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { ancestors, depthOf, validateMove, wouldCreateLoop, type FolderNode } from "../../sp/lib/folders";

// 1 > 2 > 3 > 4, and 5 at the root.
const tree: FolderNode[] = [
  { id: 1, parentId: null },
  { id: 2, parentId: 1 },
  { id: 3, parentId: 2 },
  { id: 4, parentId: 3 },
  { id: 5, parentId: null },
];

// A chain of n folders, ids 1..n, each inside the previous.
function chain(n: number): FolderNode[] {
  const out: FolderNode[] = [];
  for (let i = 1; i <= n; i++) out.push({ id: i, parentId: i === 1 ? null : i - 1 });
  return out;
}

describe("ancestors", () => {
  it("ancestors are nearest first", () => {
    expect(ancestors(tree, 4)).toEqual([3, 2, 1]);
    expect(ancestors(tree, 1)).toEqual([]);
  });
  it("ancestors stop at a missing parent", () => {
    expect(ancestors([{ id: 7, parentId: 6 }, { id: 8, parentId: 7 }], 8)).toEqual([7]);
  });
  it("ancestors stop on a stored loop", () => {
    const loop: FolderNode[] = [
      { id: 1, parentId: 2 },
      { id: 2, parentId: 3 },
      { id: 3, parentId: 1 },
    ];
    expect(ancestors(loop, 1)).toEqual([2, 3]);
  });
});

describe("wouldCreateLoop", () => {
  it("moving a folder into itself is a loop", () => {
    expect(wouldCreateLoop(tree, 2, 2)).toBe(true);
    expect(validateMove(tree, 2, 2, config.folder.maxDepth)).toContain("loop");
  });
  it("moving a folder into its grandchild is a loop", () => {
    expect(wouldCreateLoop(tree, 2, 4)).toBe(true);
    expect(wouldCreateLoop(tree, 4, 2)).toBe(false);
    expect(wouldCreateLoop(tree, 2, 5)).toBe(false);
  });
});

describe("depthOf", () => {
  it("a root folder has depth 1", () => {
    expect(depthOf(tree, 1)).toBe(1);
    expect(depthOf(tree, 5)).toBe(1);
    expect(depthOf(tree, 4)).toBe(4);
  });
});

describe("validateMove", () => {
  const max = config.folder.maxDepth;
  it("a move that would exceed the depth is too_deep", () => {
    const deep = chain(max);
    deep.push({ id: 100, parentId: null });
    expect(validateMove(deep, 100, max, max)).toEqual(["too_deep"]);
    expect(validateMove(deep, 100, max - 1, max)).toEqual([]);
  });
  it("a subtree's depth counts against the limit", () => {
    const deep = chain(max - 1);
    // 100 > 101: a two-level subtree.
    deep.push({ id: 100, parentId: null }, { id: 101, parentId: 100 });
    expect(validateMove(deep, 100, max - 1, max)).toEqual(["too_deep"]);
    expect(validateMove(deep, 100, max - 2, max)).toEqual([]);
  });
  it("a move to a missing parent is missing_parent", () => {
    expect(validateMove(tree, 2, 42, max)).toEqual(["missing_parent"]);
  });
  it("a move to the root is valid", () => {
    expect(validateMove(tree, 3, null, max)).toEqual([]);
  });
  it("orders loop before too_deep", () => {
    expect(validateMove(chain(3), 1, 3, 3)).toEqual(["loop", "too_deep"]);
  });
});
