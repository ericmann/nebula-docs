// Block ids (docs/SPEC.md 6.4 "Block ids"; the pattern of 6.1 validateAnchor). Pure: the seed and the
// counter arrive from client/platform/ids.ts.
const BLOCK_ID = /^[a-z0-9]{8,32}$/;

function base36(value: number): string {
  const whole = Math.floor(Math.abs(value));
  return Number.isFinite(whole) ? whole.toString(36) : "0";
}

// The seed in base 36 padded to 8 characters, then the counter in base 36 padded to 4: 12 to 22 characters,
// lowercase letters and digits only. For one seed, distinct counters give distinct ids.
export function formatBlockId(seed: number, n: number): string {
  return base36(seed).padStart(8, "0") + base36(n).padStart(4, "0");
}

export function isBlockId(value: unknown): boolean {
  return typeof value === "string" && BLOCK_ID.test(value);
}
