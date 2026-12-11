// Text search (docs/SPEC.md 6.1 "client/lib/find.ts").
// Order: blocks in the given (document) order, then by start offset within a block.
// Matches never overlap: after a match the search resumes at its end.
export interface FindBlock {
  id: string;
  text: string;
}

export interface FindMatch {
  blockId: string;
  start: number;
  end: number;
}

// Lower-cases one character at a time, keeping a character whose lower-case form has a
// different length, so offsets in the folded text equal offsets in the original.
function fold(text: string): string {
  let out = "";
  for (const c of text) {
    const lower = c.toLowerCase();
    out += lower.length === c.length ? lower : c;
  }
  return out;
}

export function findAll(blocks: FindBlock[], needle: string, matchCase: boolean): FindMatch[] {
  const matches: FindMatch[] = [];
  if (needle.length === 0) return matches;
  const target = matchCase ? needle : fold(needle);
  for (const block of blocks) {
    const hay = matchCase ? block.text : fold(block.text);
    let from = 0;
    for (;;) {
      const at = hay.indexOf(target, from);
      if (at < 0) break;
      matches.push({ blockId: block.id, start: at, end: at + target.length });
      from = at + target.length;
    }
  }
  return matches;
}
