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

  it("a footnote key that names no block line is ignored", () => {
    const blocks = [text("a", [40, 40]), text("b", [40]), text("c", [40, 40])];
    const first = paginate(blocks, 100, { n1: 50 });
    expect(first).toEqual([before("b"), before("c")]);
    expect(paginate(blocks, 100, {})).toEqual(first);
  });
});

function at(blockId: string, beforeLine: number): PageBreak {
  return { beforeBlockId: blockId, beforeLine, beforeRow: 0 };
}

function lines(n: number, h = 10): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(h);
  return out;
}

describe("paginate splits text", () => {
  const cases: { name: string; blocks: Measured[]; height: number; breaks: PageBreak[] }[] = [
    {
      // 60 px used, 40 px left: lines 0-3 stay, line 4 starts page 2.
      name: "a long paragraph splits where the page ends",
      blocks: [text("a", lines(6)), text("b", lines(10))],
      height: 100,
      breaks: [at("b", 4)],
    },
    {
      // 90 px used: only one line of b would fit, so b moves whole.
      name: "a split never leaves one line behind",
      blocks: [text("a", lines(9)), text("b", lines(6))],
      height: 100,
      breaks: [before("b")],
    },
    {
      // 50 px left would hold 5 of b's 6 lines; one line may not go alone, so 4 stay and 2 go over.
      name: "a split never carries one line over",
      blocks: [text("a", lines(5)), text("b", lines(6))],
      height: 100,
      breaks: [at("b", 4)],
    },
    {
      // 20 px left holds two of three lines; three lines cannot keep two on each side, so it moves whole.
      name: "a three-line paragraph moves whole",
      blocks: [text("a", lines(8)), text("b", lines(3))],
      height: 100,
      breaks: [before("b")],
    },
    {
      name: "a paragraph spanning three pages splits twice",
      blocks: [text("a", lines(25))],
      height: 100,
      breaks: [at("a", 10), at("a", 20)],
    },
    {
      // b does not fit after the heading and cannot split, so the heading goes with it.
      name: "a heading moves with the paragraph that follows it",
      blocks: [text("a", lines(7)), text("h", [10], true), text("b", lines(3))],
      height: 100,
      breaks: [before("h")],
    },
    {
      name: "two headings in a row move together",
      blocks: [text("a", lines(6)), text("h1", [10], true), text("h2", [10], true), text("b", lines(3))],
      height: 100,
      breaks: [before("h1")],
    },
    {
      // b keeps two lines under the heading, so the heading stays.
      name: "a heading followed by a split paragraph stays with its first lines",
      blocks: [text("a", lines(6)), text("h", [10], true), text("b", lines(8))],
      height: 100,
      breaks: [at("b", 3)],
    },
    {
      name: "a heading that already starts the page does not move again",
      blocks: [text("h", [10], true), text("b", [200])],
      height: 100,
      breaks: [before("b")],
    },
  ];
  for (const c of cases) {
    it(c.name, () => {
      expect(paginate(c.blocks, c.height, {})).toEqual(c.breaks);
    });
  }
});

function table(blockId: string, rowHeights: number[], headerRows: number): Measured {
  return { blockId, kind: "table", lineHeights: [], keepWithNext: false, rowHeights, headerRows };
}

function image(blockId: string, height: number): Measured {
  return { blockId, kind: "image", lineHeights: [height], keepWithNext: false, rowHeights: [], headerRows: 0 };
}

function row(blockId: string, beforeRow: number): PageBreak {
  return { beforeBlockId: blockId, beforeLine: 0, beforeRow };
}

describe("paginate tables, images and oversized blocks", () => {
  const cases: { name: string; blocks: Measured[]; height: number; breaks: PageBreak[] }[] = [
    {
      // 50 px left: the header and rows 1-4 fit, row 5 starts page 2 under the repeated header.
      name: "a table splits between rows",
      blocks: [text("a", lines(5)), table("t", lines(8), 1)],
      height: 100,
      breaks: [row("t", 5)],
    },
    {
      // Page 1 holds the header and rows 1-2. Page 2 holds the repeated 30 px header and four 15 px rows (90 px),
      // so row 7 starts page 3; without the header's charge it would hold six.
      name: "the repeated header height is charged to the new page",
      blocks: [text("a", lines(4)), table("t", [30, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15], 1)],
      height: 100,
      breaks: [row("t", 3), row("t", 7)],
    },
    {
      // 30 px left holds the two header rows but not the first body row: the table moves whole.
      name: "a table never splits inside its header rows",
      blocks: [text("a", lines(7)), table("t", [15, 15, 15, 15], 2)],
      height: 100,
      breaks: [before("t")],
    },
    {
      name: "an image that does not fit moves whole",
      blocks: [text("a", lines(6)), image("i", 50), text("b", lines(2))],
      height: 100,
      breaks: [before("i")],
    },
    {
      name: "an image taller than a page gets a page of its own",
      blocks: [text("a", lines(2)), image("i", 150), text("b", lines(2))],
      height: 100,
      breaks: [before("i"), before("b")],
    },
    {
      name: "a table row taller than a page gets a page of its own",
      blocks: [text("a", lines(5)), table("t", [20, 300, 20], 0), text("b", lines(2))],
      height: 100,
      breaks: [row("t", 1), row("t", 2)],
    },
    {
      name: "a paragraph taller than a page is cut at the page height",
      blocks: [text("a", [60, 60, 60]), text("b", lines(2))],
      height: 100,
      breaks: [at("a", 1), at("a", 2)],
    },
  ];
  for (const c of cases) {
    it(c.name, () => {
      expect(paginate(c.blocks, c.height, {})).toEqual(c.breaks);
    });
  }
});

describe("paginate continuation pages", () => {
  const cases: { name: string; blocks: Measured[]; height: number; breaks: PageBreak[] }[] = [
    {
      // Page 1: a (50 px), then the 20 px header and three 10 px rows (50 px); row 4 starts page 2. Page 2: the
      // repeated header (20) and rows 4-8 (50) leave 30 px, so b keeps two of its four lines there and two go over.
      // Without the header's charge page 2 would have 50 px left and b would fit whole.
      name: "after a split table, the repeated header takes room from the next block on the continuation page",
      blocks: [text("a", lines(5)), table("t", [20, 10, 10, 10, 10, 10, 10, 10, 10], 1), text("b", lines(4))],
      height: 100,
      breaks: [row("t", 4), at("b", 2)],
    },
    {
      // 21 lines: ten on page 1; page 2 could hold ten more, but that would leave one line alone on page 3, so it
      // holds nine and two go to page 3.
      name: "a paragraph spanning three pages leaves at least two lines on the last page",
      blocks: [text("a", lines(21))],
      height: 100,
      breaks: [at("a", 10), at("a", 19)],
    },
    {
      // 20 lines: ten on page 1; the other ten fill page 2 exactly and are not split again.
      name: "a remainder that exactly fills a page is not split again",
      blocks: [text("a", lines(20))],
      height: 100,
      breaks: [at("a", 10)],
    },
  ];
  for (const c of cases) {
    it(c.name, () => {
      expect(paginate(c.blocks, c.height, {})).toEqual(c.breaks);
    });
  }
});

describe("paginate footnotes", () => {
  const cases: { name: string; blocks: Measured[]; height: number; notes: Record<string, number>; breaks: PageBreak[] }[] = [
    {
      // Without the note b would keep 4 lines (40 px left); the 15 px note and 5 px rule leave room for 2.
      name: "a footnote's height shortens its page",
      blocks: [text("a", lines(6)), text("b", lines(6))],
      height: 100,
      notes: { "a:0": 15, rule: 5 },
      breaks: [at("b", 2)],
    },
    {
      // Two 5 px notes and one 10 px rule: 20 px reserved, so 80 px of lines fit on page 1.
      name: "the separator is charged once per page",
      blocks: [text("a", lines(12))],
      height: 100,
      notes: { "a:0": 5, "a:1": 5, rule: 10 },
      breaks: [at("a", 8)],
    },
    {
      // Lines 0-4 of b fit (90 px); line 5 with its 30 px note and the rule would need 135 px, so it starts page 2.
      name: "a line whose footnote does not fit moves with it",
      blocks: [text("a", lines(4)), text("b", lines(8))],
      height: 100,
      notes: { "b:5": 30, rule: 5 },
      breaks: [at("b", 5)],
    },
    {
      name: "two footnotes on one page both reserve room",
      blocks: [text("a", lines(10))],
      height: 100,
      notes: { "a:1": 10, "a:2": 10, rule: 0 },
      breaks: [at("a", 8)],
    },
    {
      // b's note is on page 2: page 1 keeps its full 100 px.
      name: "a footnote on the second page does not shorten the first",
      blocks: [text("a", lines(10)), text("b", lines(3))],
      height: 100,
      notes: { "b:0": 40, rule: 5 },
      breaks: [before("b")],
    },
    {
      // 50 px left: header + 4 rows would fit, but row 2's 15 px note and 5 px rule leave room for header + 2 rows.
      name: "a table row with a footnote reserves room",
      blocks: [text("a", lines(5)), table("t", lines(8), 1)],
      height: 100,
      notes: { "t:2": 15, rule: 5 },
      breaks: [row("t", 3)],
    },
  ];
  for (const c of cases) {
    it(c.name, () => {
      expect(paginate(c.blocks, c.height, c.notes)).toEqual(c.breaks);
    });
  }

  it("paginate is deterministic for the same input", () => {
    const blocks = [text("h", [20], true), text("a", lines(14)), table("t", lines(9), 1), image("i", 60), text("b", lines(7))];
    const notes = { "a:3": 12, "t:4": 8, "b:6": 25, rule: 4 };
    const first = paginate(blocks, 100, notes);
    expect(first.length).toBeGreaterThan(2);
    for (let k = 0; k < 3; k++) expect(paginate(blocks, 100, { rule: 4, "b:6": 25, "t:4": 8, "a:3": 12 })).toEqual(first);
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
