// Body chunking (docs/SPEC.md 6.1 "sp/lib/chunks.ts"). Pure: no database, no clock.
import { Invalid } from "./errors";

export type Chunk = { seq: number; body: string };

// Consecutive slices of chunkChars characters, in body order; the last may be shorter.
// An empty body gives one empty chunk.
export function splitBody(body: string, chunkChars: number): string[] {
  const parts: string[] = [];
  if (body.length === 0) {
    parts.push("");
    return parts;
  }
  for (let at = 0; at < body.length; at += chunkChars) {
    parts.push(body.slice(at, at + chunkChars));
  }
  return parts;
}

// Joins chunks in ascending seq order (the input is not mutated). The seqs must be exactly 0, 1, 2, ...:
// a missing seq, a duplicate, or a first seq other than 0 throws Invalid with code chunk_gap.
export function joinBody(chunks: Chunk[]): string {
  const sorted: Chunk[] = chunks.slice().sort((a: Chunk, b: Chunk) => a.seq - b.seq);
  let out = "";
  let expected = 0;
  for (const chunk of sorted) {
    if (chunk.seq !== expected) {
      throw new Invalid(["chunk_gap"], "chunk sequence has a gap at " + String(expected));
    }
    out += chunk.body;
    expected += 1;
  }
  return out;
}
