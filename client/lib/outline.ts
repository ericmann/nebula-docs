// Outline rows (docs/SPEC.md 6.1 "client/lib/outline.ts"). Order: the input's document order.
export interface OutlineHeading {
  blockId: string;
  level: number;
  text: string;
  page: number;
}

export interface OutlineRow {
  blockId: string;
  text: string;
  page: number;
  indent: number;
}

export function buildOutline(headings: OutlineHeading[]): OutlineRow[] {
  const rows: OutlineRow[] = [];
  let minLevel = Number.POSITIVE_INFINITY;
  for (const h of headings) {
    if (h.level < minLevel) minLevel = h.level;
  }
  for (const h of headings) {
    rows.push({ blockId: h.blockId, text: h.text, page: h.page, indent: h.level - minLevel });
  }
  return rows;
}
