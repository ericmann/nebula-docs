// The advisory edit lock (docs/SPEC.md 6.1 "sp/lib/locks.ts"). nowMs is milliseconds; lockAt is epoch seconds.

export type LockState = "free" | "mine" | "held" | "expired";

export function lockState(
  nowMs: number,
  lockMemberId: number | null,
  lockAt: number,
  actorId: number,
  ttlMs: number,
): LockState {
  if (lockMemberId === null) return "free";
  if (nowMs - lockAt * 1000 >= ttlMs) return "expired";
  if (lockMemberId === actorId) return "mine";
  return "held";
}

// A held lock may be taken only by someone allowed to break it.
export function mayAcquire(state: LockState, canBreak: boolean): boolean {
  if (state === "held") return canBreak;
  return true;
}
