import { describe, expect, it } from "vitest";
import { buildOutline } from "../../client/lib/outline";

describe("buildOutline", () => {
  it("rows keep document order", () => {
    const rows = buildOutline([
      { blockId: "c", level: 1, text: "Zeta", page: 1 },
      { blockId: "a", level: 2, text: "Alpha", page: 1 },
      { blockId: "b", level: 1, text: "Beta", page: 2 },
    ]);
    expect(rows.map((r) => r.blockId)).toEqual(["c", "a", "b"]);
    expect(rows.map((r) => r.text)).toEqual(["Zeta", "Alpha", "Beta"]);
  });

  it("indent is relative to the shallowest heading", () => {
    const rows = buildOutline([
      { blockId: "a", level: 2, text: "A", page: 1 },
      { blockId: "b", level: 3, text: "B", page: 1 },
      { blockId: "c", level: 4, text: "C", page: 1 },
      { blockId: "d", level: 2, text: "D", page: 1 },
    ]);
    expect(rows.map((r) => r.indent)).toEqual([0, 1, 2, 0]);
    const late = buildOutline([
      { blockId: "a", level: 3, text: "A", page: 1 },
      { blockId: "b", level: 1, text: "B", page: 1 },
    ]);
    expect(late.map((r) => r.indent)).toEqual([2, 0]);
  });

  it("an empty list gives an empty outline", () => {
    expect(buildOutline([])).toEqual([]);
  });

  it("page numbers pass through", () => {
    const rows = buildOutline([
      { blockId: "a", level: 1, text: "A", page: 1 },
      { blockId: "b", level: 2, text: "B", page: 4 },
      { blockId: "c", level: 1, text: "C", page: 9 },
    ]);
    expect(rows).toEqual([
      { blockId: "a", text: "A", page: 1, indent: 0 },
      { blockId: "b", text: "B", page: 4, indent: 1 },
      { blockId: "c", text: "C", page: 9, indent: 0 },
    ]);
  });
});
