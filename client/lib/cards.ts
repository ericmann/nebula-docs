// Comment card layout (docs/SPEC.md 6.6 "Comments"): cards sit at their anchor's vertical position and never
// overlap; a later card is pushed down. Pure.
export type CardBox = { id: number; anchorTop: number; height: number };
export type CardTop = { id: number; top: number };

// Order: anchorTop ascending, then id ascending. Each card sits at its anchorTop, or at the previous card's
// bottom plus gapPx when that is lower. The input is not mutated.
export function stackCards(cards: CardBox[], gapPx: number): CardTop[] {
  const ordered = cards.slice().sort((a, b) => a.anchorTop - b.anchorTop || a.id - b.id);
  const placed: CardTop[] = [];
  let floor = Number.NEGATIVE_INFINITY;
  for (const card of ordered) {
    const top = Math.max(card.anchorTop, floor);
    placed.push({ id: card.id, top });
    floor = top + card.height + gapPx;
  }
  return placed;
}
