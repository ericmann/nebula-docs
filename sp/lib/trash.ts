// The trash clock (docs/SPEC.md 6.1 "sp/lib/trash.ts"). nowMs is milliseconds; trashedAt is epoch seconds.
const DAY_SEC = 86400;

export function purgeDue(nowMs: number, trashedAt: number, keepDays: number): boolean {
  return nowMs >= (trashedAt + keepDays * DAY_SEC) * 1000;
}

// Whole days left, rounded up, never below zero.
export function daysLeft(nowMs: number, trashedAt: number, keepDays: number): number {
  const remainingMs = (trashedAt + keepDays * DAY_SEC) * 1000 - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (DAY_SEC * 1000));
}
