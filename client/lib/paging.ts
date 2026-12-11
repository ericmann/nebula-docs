// Page breaking (docs/SPEC.md 6.1 "client/lib/paging.ts"; rule 21: the breaks are computed, never stored in the
// document). Pure and deterministic: heights arrive measured, in CSS px, with the spacing between blocks already
// folded into them by the measurer.

export type Measured = {
  blockId: string;
  kind: "text" | "table" | "image" | "break";
  lineHeights: number[];
  keepWithNext: boolean;
  rowHeights: number[];
  headerRows: number;
};

// A break with beforeLine 0 and beforeRow 0 is before the whole block.
export type PageBreak = { beforeBlockId: string; beforeLine: number; beforeRow: number };

function sum(values: number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

function heightOf(block: Measured): number {
  if (block.kind === "break") return 0;
  if (block.kind === "table") return sum(block.rowHeights);
  return sum(block.lineHeights);
}

function wholeBlock(blockId: string): PageBreak {
  return { beforeBlockId: blockId, beforeLine: 0, beforeRow: 0 };
}

// Returns the breaks in document order (the order of `blocks`). A `break` block ends its page: the break is
// recorded before the block that follows it, so a trailing break adds no page. A block that does not fit the
// remaining height moves whole to the next page; a block on an empty page stays where it is.
// footnoteHeights is accepted for the footnote rule (P4-05) and not used yet.
export function paginate(blocks: Measured[], textHeightPx: number, footnoteHeights: Record<string, number>): PageBreak[] {
  void footnoteHeights;
  const breaks: PageBreak[] = [];
  let used = 0;
  let pendingBreak = false;
  for (const block of blocks) {
    if (pendingBreak) {
      breaks.push(wholeBlock(block.blockId));
      used = 0;
      pendingBreak = false;
    }
    if (block.kind === "break") {
      pendingBreak = true;
      continue;
    }
    const height = heightOf(block);
    if (used > 0 && used + height > textHeightPx) {
      breaks.push(wholeBlock(block.blockId));
      used = 0;
    }
    used += height;
  }
  return breaks;
}

function positionIn(b: PageBreak): number {
  return b.beforeLine > b.beforeRow ? b.beforeLine : b.beforeRow;
}

// The 1-based page holding `line` of `blockId` (a row, for a table): one more than the number of breaks at or
// before that line. `order` is the block ids in document order; a block or break not in it is not placed (page 1
// for an unknown block, an unknown break counts for nothing).
export function pageOf(breaks: PageBreak[], blockId: string, line: number, order: string[]): number {
  const index = order.indexOf(blockId);
  if (index < 0) return 1;
  let page = 1;
  for (const b of breaks) {
    const at = order.indexOf(b.beforeBlockId);
    if (at < 0) continue;
    if (at < index) page += 1;
    else if (at === index && positionIn(b) <= line) page += 1;
  }
  return page;
}
