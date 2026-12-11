// Save timing and the save label (docs/SPEC.md 6.4 "Saving"). Pure: time arrives as numbers in milliseconds.

export type SaveState = "saved" | "saving" | "unsaved";

// The earliest time a save may start: after `idleMs` of quiet since the last change, and never sooner than
// `minIntervalMs` after the last save started. Pass -Infinity for lastSaveStartMs when nothing was saved yet.
export function nextSaveAt(lastChangeMs: number, lastSaveStartMs: number, idleMs: number, minIntervalMs: number): number {
  const quiet = lastChangeMs + idleMs;
  const spaced = lastSaveStartMs + minIntervalMs;
  return quiet > spaced ? quiet : spaced;
}

// The wait before retry number `attempt` (0 for the first retry), or null once the list is used up.
export function retryDelay(attempt: number, retryMs: number[]): number | null {
  if (!Number.isInteger(attempt) || attempt < 0 || attempt >= retryMs.length) return null;
  return retryMs[attempt] ?? null;
}

export function saveLabel(state: SaveState, rev: number): string {
  if (state === "saving") return "Saving";
  if (state === "unsaved") return "Not saved";
  return "Saved · version " + String(rev);
}
