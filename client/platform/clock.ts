// The browser's one clock (docs/SPEC.md rule 3). client/lib/ receives time as nowMs.
export function nowMs(): number {
  return Date.now();
}
