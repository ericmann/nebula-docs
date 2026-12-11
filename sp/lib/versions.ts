// The snapshot schedule and pruning (docs/SPEC.md 6.1 "sp/lib/versions.ts").
// nowMs is milliseconds; lastSnapshotAt and createdAt are epoch seconds. lastEditedBy 0 means no previous editor.

export type SnapshotReason = "none" | "interval" | "author_change";
export type SnapRow = { id: number; kind: string; createdAt: number };

export function snapshotReason(
  nowMs: number,
  lastSnapshotAt: number,
  lastEditedBy: number,
  savingMemberId: number,
  minIntervalMs: number,
): SnapshotReason {
  if (lastEditedBy !== 0 && lastEditedBy !== savingMemberId) return "author_change";
  if (nowMs - lastSnapshotAt * 1000 >= minIntervalMs) return "interval";
  return "none";
}

// Total order: oldest first by createdAt, then id.
function olderFirst(a: SnapRow, b: SnapRow): number {
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.id - b.id;
}

// Ids of auto snapshots beyond the newest `keep`, oldest first (createdAt, then id). Never another kind.
export function pruneAuto(snaps: SnapRow[], keep: number): number[] {
  const autos: SnapRow[] = snaps.filter((s: SnapRow) => s.kind === "auto").sort(olderFirst);
  const excess = autos.length - Math.max(keep, 0);
  const ids: number[] = [];
  let taken = 0;
  for (const snap of autos) {
    if (taken >= excess) break;
    ids.push(snap.id);
    taken += 1;
  }
  return ids;
}
