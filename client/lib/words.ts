// Word count: runs of non-whitespace (docs/SPEC.md 6.1 "client/lib/words.ts").
export function countWords(text: string): number {
  const runs = text.match(/\S+/g);
  return runs === null ? 0 : runs.length;
}
