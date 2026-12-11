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

// The units a block is measured in: rows for a table, lines for anything else, none for a break.
function unitsOf(block: Measured): number[] {
  if (block.kind === "break") return [];
  if (block.kind === "table") return block.rowHeights;
  return block.lineHeights;
}

function wholeBlock(blockId: string): PageBreak {
  return { beforeBlockId: blockId, beforeLine: 0, beforeRow: 0 };
}

// Widow and orphan control: a split leaves at least this many lines on each side (SPEC 6.1; a rule, not a tunable).
const MIN_LINES = 2;

// The cost of a run of units on one page: their heights, the footnotes referenced on them, and the separator rule
// the first time the page gains a footnote. `notes` says whether the page holds a footnote after the run.
type Span = { height: number; notes: boolean };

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
// - Footnotes: footnoteHeights["<blockId>:<line or row>"] is the height of the footnotes referenced on that unit,
//   reserved at the foot of the page that holds it, and footnoteHeights["rule"] is the separator, reserved once on
//   a page with any footnote. A unit and its footnotes always share a page. Only these named keys are read.
export function paginate(blocks: Measured[], textHeightPx: number, footnoteHeights: Record<string, number>): PageBreak[] {
  const lookup = (key: string): number => {
    if (!Object.prototype.hasOwnProperty.call(footnoteHeights, key)) return 0;
    const v = footnoteHeights[key];
    return typeof v === "number" && v > 0 ? v : 0;
  };
  const rule = lookup("rule");

  const breaks: PageBreak[] = [];
  // For each block that started on the current page: the height used before it. Cleared on every new page.
  let startedHere = new Map<number, number>();
  let used = 0;
  let notes = false;
  let pendingBreak = false;

  const newPage = (b: PageBreak) => {
    breaks.push(b);
    used = 0;
    notes = false;
    startedHere = new Map<number, number>();
  };

  const span = (block: Measured, from: number, to: number, hasNotes: boolean): Span => {
    const units = unitsOf(block);
    let height = 0;
    let withNotes = hasNotes;
    for (let k = from; k < to && k < units.length; k++) {
      height += units[k] ?? 0;
      const note = lookup(`${block.blockId}:${k}`);
      if (note > 0) {
        height += note;
        if (!withNotes) height += rule;
        withNotes = true;
      }
    }
    return { height, notes: withNotes };
  };

  // How many units from `from` fit, one after another, in `room`, with their footnotes.
  const countFit = (block: Measured, from: number, room: number, hasNotes: boolean): number => {
    const units = unitsOf(block);
    let count = 0;
    let height = 0;
    let withNotes = hasNotes;
    for (let k = from; k < units.length; k++) {
      const one = span(block, k, k + 1, withNotes);
      if (height + one.height > room) break;
      height += one.height;
      withNotes = one.notes;
      count += 1;
    }
    return count;
  };

  const take = (s: Span) => {
    used += s.height;
    notes = s.notes;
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

  // Places a text block that starts on the current page, splitting it as often as needed. `firstCount` is how many
  // of its lines stay on the current page (at least 1; at least MIN_LINES unless the page was empty).
  const placeSplitting = (block: Measured, firstCount: number): void => {
    const n = block.lineHeights.length;
    let from = 0;
    let count = firstCount;
    for (;;) {
      if (count < 1) count = 1;
      if (from + count >= n) {
        take(span(block, from, n, notes));
        return;
      }
      newPage({ beforeBlockId: block.blockId, beforeLine: from + count, beforeRow: 0 });
      from += count;
      const rest = span(block, from, n, false);
      if (rest.height <= textHeightPx) {
        take(rest);
        return;
      }
      // Still taller than a page: keep MIN_LINES on each side when possible, else split at the page height.
      const fit = countFit(block, from, textHeightPx, false);
      const kept = Math.min(fit, n - from - MIN_LINES);
      count = kept >= MIN_LINES ? kept : fit;
    }
  };

  const headerCount = (block: Measured): number => (block.headerRows < block.rowHeights.length ? block.headerRows : 0);

  // A table may start on this page when its header rows and first body row fit (a table never breaks between
  // them), or when the page is empty (then they are placed even if they overflow).
  const tableCanStart = (block: Measured, room: number, emptyPage: boolean): boolean => {
    const header = headerCount(block);
    if (block.rowHeights.length - header < 1) return emptyPage;
    if (emptyPage) return true;
    return countFit(block, 0, room, notes) >= header + 1;
  };

  // Places a table that starts on the current page, splitting it between body rows as often as needed. After each
  // break the header rows repeat, so their height is charged to the new page (their footnotes are not repeated).
  // A row taller than what a page holds under the header gets that page to itself; the next row starts the next.
  const placeTable = (block: Measured, room: number): void => {
    const rows = block.rowHeights;
    const header = headerCount(block);
    const headerHeight = sum(rows.slice(0, header));
    let from = 0;
    const fit = countFit(block, 0, room, notes);
    let count = fit > header ? fit : header + 1;
    for (;;) {
      if (from + count >= rows.length) {
        take(span(block, from, rows.length, notes));
        return;
      }
      newPage({ beforeBlockId: block.blockId, beforeLine: 0, beforeRow: from + count });
      from += count;
      used = headerHeight;
      const rest = span(block, from, rows.length, false);
      if (used + rest.height <= textHeightPx) {
        take(rest);
        return;
      }
      const more = countFit(block, from, textHeightPx - headerHeight, false);
      count = more > 0 ? more : 1;
    }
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
    const n = unitsOf(block).length;
    const whole = span(block, 0, n, notes);
    if (whole.height <= room) {
      take(whole);
      i += 1;
      continue;
    }
    // It does not fit what is left of the page.
    if (block.kind === "text") {
      const fit = countFit(block, 0, room, notes);
      const onThisPage = Math.min(fit, n - MIN_LINES);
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
      take(whole);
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
