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

// Widow and orphan control: a split leaves at least this many lines on each side (SPEC 6.1; a rule, not a tunable).
const MIN_LINES = 2;

function sumFrom(values: number[], from: number): number {
  let total = 0;
  for (let i = from; i < values.length; i++) total += values[i] ?? 0;
  return total;
}

// How many entries from `from` fit, one after another, in `room`.
function countFit(values: number[], from: number, room: number): number {
  let total = 0;
  let count = 0;
  for (let i = from; i < values.length; i++) {
    total += values[i] ?? 0;
    if (total > room) break;
    count += 1;
  }
  return count;
}

// Returns the breaks in document order (the order of `blocks`). Rules (SPEC 6.1):
// - A `break` block ends its page: the break is recorded before the block that follows it, so a trailing break
//   adds no page.
// - A text block may split between lines, leaving at least MIN_LINES lines on each side; when it cannot, it moves
//   whole to the next page. A block may split more than once.
// - A table splits only between body rows and repeats its header rows after each break (their height counts on
//   the new page); it never breaks between the header rows and the first body row.
// - An image never splits; one that does not fit moves whole.
// - A block taller than a page is split at the page height: text at the last line that fits; a table row or an
//   image gets a page of its own and the content after it starts the next page.
// - A keepWithNext block (a heading) never ends a page: when the block after it moves to a new page, the run of
//   keepWithNext blocks just before it moves too, unless that run already starts the page.
// footnoteHeights is accepted for the footnote rule (P4-05) and not used yet.
export function paginate(blocks: Measured[], textHeightPx: number, footnoteHeights: Record<string, number>): PageBreak[] {
  void footnoteHeights;
  const breaks: PageBreak[] = [];
  // For each block that started on the current page: the height used before it. Cleared on every new page.
  let startedHere = new Map<number, number>();
  let used = 0;
  let pendingBreak = false;

  const newPage = (b: PageBreak) => {
    breaks.push(b);
    used = 0;
    startedHere = new Map<number, number>();
  };

  // The first index of the run of keepWithNext blocks that ends just before `i` and started on this page, or `i`.
  const keepRunStart = (i: number): number => {
    let j = i;
    while (j > 0) {
      const prev = blocks[j - 1];
      if (prev === undefined || !prev.keepWithNext || prev.kind === "break" || !startedHere.has(j - 1)) break;
      j -= 1;
    }
    return j;
  };

  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i];
    if (block === undefined) break;
    if (pendingBreak) {
      newPage(wholeBlock(block.blockId));
      pendingBreak = false;
    }
    if (block.kind === "break") {
      pendingBreak = true;
      i += 1;
      continue;
    }
    startedHere.set(i, used);
    const room = textHeightPx - used;
    const height = heightOf(block);
    if (height <= room) {
      used += height;
      i += 1;
      continue;
    }
    // It does not fit what is left of the page.
    if (block.kind === "text") {
      const lines = block.lineHeights;
      const fit = countFit(lines, 0, room);
      const onThisPage = Math.min(fit, lines.length - MIN_LINES);
      if (onThisPage >= MIN_LINES) {
        placeSplitting(block, onThisPage);
        i += 1;
        continue;
      }
      if (used === 0) {
        // Taller than a page and cannot keep MIN_LINES on each side: split at the page height.
        placeSplitting(block, fit > 0 ? fit : 1);
        i += 1;
        continue;
      }
    } else if (block.kind === "table" && tableCanStart(block, room, used === 0)) {
      placeTable(block, room);
      i += 1;
      continue;
    } else if (used === 0) {
      // An image (or anything unsplittable) taller than the page gets the page to itself; the content after it
      // starts the next page, because nothing fits after a full page.
      used += height;
      i += 1;
      continue;
    }
    // Move whole, taking the keepWithNext run before it along when that run does not start the page.
    const runStart = keepRunStart(i);
    const runUsed = startedHere.get(runStart) ?? 0;
    const target = runStart < i && runUsed > 0 ? runStart : i;
    const first = blocks[target];
    if (first === undefined) break;
    newPage(wholeBlock(first.blockId));
    i = target;
  }
  return breaks;

  // A table may start on this page when its header rows and first body row fit (a table never breaks between
  // them), or when the page is empty (then they are placed even if they overflow).
  function tableCanStart(block: Measured, room: number, emptyPage: boolean): boolean {
    const rows = block.rowHeights;
    const header = block.headerRows < rows.length ? block.headerRows : 0;
    if (rows.length - header < 1) return emptyPage;
    if (emptyPage) return true;
    return countFit(rows, 0, room) >= header + 1;
  }

  // Places a table that starts on the current page, splitting it between body rows as often as needed. After each
  // break the header rows repeat, so their height is charged to the new page. A row taller than what a page holds
  // under the header gets that page to itself, and the next row starts the next page.
  function placeTable(block: Measured, room: number): void {
    const rows = block.rowHeights;
    const header = block.headerRows < rows.length ? block.headerRows : 0;
    const headerHeight = sum(rows.slice(0, header));
    let from = 0;
    let fit = countFit(rows, 0, room);
    let count = fit > header ? fit : header + 1;
    for (;;) {
      if (from + count >= rows.length) {
        used += sumFrom(rows, from);
        return;
      }
      newPage({ beforeBlockId: block.blockId, beforeLine: 0, beforeRow: from + count });
      from += count;
      used = headerHeight;
      const rest = sumFrom(rows, from);
      if (used + rest <= textHeightPx) {
        used += rest;
        return;
      }
      fit = countFit(rows, from, textHeightPx - headerHeight);
      count = fit > 0 ? fit : 1;
    }
  }

  // Places a text block that starts on the current page, splitting it as often as needed. `firstCount` is how many
  // of its lines stay on the current page (at least 1; at least MIN_LINES unless the page was empty).
  function placeSplitting(block: Measured, firstCount: number): void {
    const lines = block.lineHeights;
    let from = 0;
    let count = firstCount;
    for (;;) {
      if (count < 1) count = 1;
      if (from + count >= lines.length) {
        used += sumFrom(lines, from);
        return;
      }
      newPage({ beforeBlockId: block.blockId, beforeLine: from + count, beforeRow: 0 });
      from += count;
      if (sumFrom(lines, from) <= textHeightPx) {
        used = sumFrom(lines, from);
        return;
      }
      // Still taller than a page: keep MIN_LINES on each side when possible, else split at the page height.
      const fit = countFit(lines, from, textHeightPx);
      const kept = Math.min(fit, lines.length - from - MIN_LINES);
      count = kept >= MIN_LINES ? kept : fit;
    }
  }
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
