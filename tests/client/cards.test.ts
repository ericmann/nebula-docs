import { describe, expect, it } from "vitest";
import { stackCards } from "../../client/lib/cards";

const GAP = 10;

describe("stackCards", () => {
  it("cards that do not collide sit at their anchors", () => {
    const cards = [
      { id: 1, anchorTop: 0, height: 40 },
      { id: 2, anchorTop: 100, height: 40 },
      { id: 3, anchorTop: 150, height: 40 },
    ];
    expect(stackCards(cards, GAP)).toEqual([
      { id: 1, top: 0 },
      { id: 2, top: 100 },
      { id: 3, top: 150 },
    ]);
  });

  it("a colliding card is pushed below the one above with the gap", () => {
    const cards = [
      { id: 2, anchorTop: 20, height: 30 },
      { id: 1, anchorTop: 0, height: 50 },
    ];
    const before = JSON.stringify(cards);
    expect(stackCards(cards, GAP)).toEqual([
      { id: 1, top: 0 },
      { id: 2, top: 60 },
    ]);
    expect(JSON.stringify(cards)).toBe(before);
  });

  it("a chain of collisions pushes each card in turn", () => {
    const cards = [
      { id: 1, anchorTop: 0, height: 50 },
      { id: 2, anchorTop: 10, height: 50 },
      { id: 3, anchorTop: 20, height: 50 },
      { id: 4, anchorTop: 500, height: 50 },
    ];
    expect(stackCards(cards, GAP)).toEqual([
      { id: 1, top: 0 },
      { id: 2, top: 60 },
      { id: 3, top: 120 },
      { id: 4, top: 500 },
    ]);
  });

  it("equal anchors are ordered by id", () => {
    const cards = [
      { id: 9, anchorTop: 40, height: 20 },
      { id: 4, anchorTop: 40, height: 30 },
    ];
    expect(stackCards(cards, GAP)).toEqual([
      { id: 4, top: 40 },
      { id: 9, top: 80 },
    ]);
  });

  it("an empty list gives an empty list", () => {
    expect(stackCards([], GAP)).toEqual([]);
  });
});
