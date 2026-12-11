// Pure rules for the Word export (docs/SPEC.md 6.6 "Export"). No DOM, no clock (rule 2).

/** Note ids in first-reference order, each once (the order the exported notes are numbered in). */
export function footnoteOrder(refs: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of refs) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** A length in thousandths of an inch as twentieths of a point (Word's page size and margin unit): 1000 mil is 1440. */
export function milToTwips(mil: number): number {
  return Math.round(mil * 1.44);
}
