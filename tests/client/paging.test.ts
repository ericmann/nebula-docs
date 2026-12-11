import { describe, expect, it } from "vitest";
import { pageOf, paginate, type Measured, type PageBreak } from "../../client/lib/paging";

function text(blockId: string, lines: number[], keepWithNext = false): Measured {
  return { blockId, kind: "text", lineHeights: lines, keepWithNext, rowHeights: [], headerRows: 0 };
}

function brk(blockId: string): Measured {
  return { blockId, kind: "break", lineHeights: [], keepWithNext: false, rowHeights: [], headerRows: 0 };
}

function before(blockId: string): PageBreak {
  return { beforeBlockId: blockId, beforeLine: 0, beforeRow: 0 };
}

describe("paginate", () => {
  const cases: { name: string; blocks: Measured[]; height: number; breaks: PageBreak[] }[] = [
    {
      name: "blocks that fit stay on one page",
      blocks: [text("a", [20, 20]), text("b", [20]), text("c", [20, 20])],
      height: 100,
      breaks: [],
    },
    {
      name: "a block that does not fit moves whole",
      blocks: [text("a", [20, 20, 20]), text("b", [20, 20, 20])],
      height: 100,
      breaks: [before("b")],
    },
    {
      name: "a break block starts a new page",
      blocks: [text("a", [20]), brk("x"), text("b", [20])],
      height: 100,
      breaks: [before("b")],
    },
    {
      name: "two breaks in a row make an empty page",
      blocks: [text("a", [20]), brk("x"), brk("y"), text("b", [20])],
      height: 100,
      breaks: [before("y"), before("b")],
    },
    {
      name: "a trailing break adds no page",
      blocks: [text("a", [20]), brk("x")],
      height: 100,
      breaks: [],
    },
    {
      name: "an empty document has no breaks",
      blocks: [],
      height: 100,
      breaks: [],
    },
  ];
  for (const c of cases) {
    it(c.name, () => {
      expect(paginate(c.blocks, c.height, {})).toEqual(c.breaks);
    });
  }

  it("ignores footnote heights for now and is deterministic", () => {
    const blocks = [text("a", [40, 40]), text("b", [40]), text("c", [40, 40])];
    const first = paginate(blocks, 100, { n1: 50 });
    expect(first).toEqual([before("b"), before("c")]);
    expect(paginate(blocks, 100, {})).toEqual(first);
  });
});

describe("pageOf", () => {
  const order = ["a", "b", "c", "d"];

  it("pageOf is 1 before the first break", () => {
    const breaks = [before("c")];
    expect(pageOf(breaks, "a", 0, order)).toBe(1);
    expect(pageOf(breaks, "b", 3, order)).toBe(1);
    expect(pageOf([], "d", 0, order)).toBe(1);
  });

  it("pageOf counts breaks before a later block", () => {
    const breaks = [before("b"), before("c")];
    expect(pageOf(breaks, "b", 0, order)).toBe(2);
    expect(pageOf(breaks, "c", 0, order)).toBe(3);
    expect(pageOf(breaks, "d", 5, order)).toBe(3);
  });

  it("pageOf of a line after a break inside its block", () => {
    const breaks: PageBreak[] = [{ beforeBlockId: "b", beforeLine: 3, beforeRow: 0 }];
    expect(pageOf(breaks, "b", 2, order)).toBe(1);
    expect(pageOf(breaks, "b", 3, order)).toBe(2);
    expect(pageOf(breaks, "b", 7, order)).toBe(2);
    expect(pageOf(breaks, "c", 0, order)).toBe(2);
  });
});
