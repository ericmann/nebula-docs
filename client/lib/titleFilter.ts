// The library's title filter (docs/SPEC.md 2: titles only, in the browser; no full-text search).
// Trimmed, case-insensitive substring; an empty needle matches everything.
export function matchesTitle(title: string, needle: string): boolean {
  const n = needle.trim().toLowerCase();
  if (n.length === 0) return true;
  return title.toLowerCase().includes(n);
}
