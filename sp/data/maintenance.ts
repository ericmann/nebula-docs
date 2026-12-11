// The daily tick (docs/SPEC.md 6.2 "Maintenance"), run only by the cron route; it takes no actor (a SPEC 6.2
// exception). Every state it cleans up is also read correctly when the tick never runs: a purge-due document is gone
// on every read (documents.isGone), an expired lock reads as expired (lockState), and saves prune their own snapshots.
// Each kind of work handles at most config.limits.pageSize documents per run, so one run cannot exhaust a request.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { lockState } from "../lib/locks";
import { purgeDue } from "../lib/trash";
import { pruneAutoSnapshots } from "./bodies";
import { removeEverything, type DocRow } from "./documents";

export type TickResult = { purged: number; pruned: number; unlocked: number };

const DAY_MS = 86400000;

// Trashed documents past config.trash.keepDays, oldest first, with everything that hangs off them.
async function purgeTrash(nowMs: number): Promise<number> {
  // purgeDue is true exactly when trashedAt <= (nowMs - keepDays days) / 1000; `lt` skips rows never trashed (null).
  const latest = Math.floor((nowMs - config.trash.keepDays * DAY_MS) / 1000);
  const rows: DocRow[] = await db.system.documents.list({
    where: { trashedAt: { lt: latest + 1 } },
    orderBy: { trashedAt: "asc", id: "asc" },
    limit: config.limits.pageSize,
  });
  let purged = 0;
  for (const row of rows) {
    const trashedAt = row.trashedAt;
    if (trashedAt === null) continue;
    if (!purgeDue(nowMs, trashedAt, config.trash.keepDays)) continue;
    await removeEverything(row);
    purged = purged + 1;
  }
  return purged;
}

// pruneAuto over every document, a window of config.limits.pageSize documents a day in id order. The window moves
// with the UTC day, so every document is visited once every ceil(total / pageSize) days without stored state.
async function pruneSnapshots(nowMs: number): Promise<number> {
  const size = config.limits.pageSize;
  const total = await db.system.documents.count({});
  if (total === 0) return 0;
  const windows = Math.ceil(total / size);
  const day = Math.floor(nowMs / DAY_MS);
  const offset = (day % windows) * size;
  const rows: DocRow[] = await db.system.documents.list({ orderBy: { id: "asc" }, limit: size, offset: offset });
  let pruned = 0;
  for (const row of rows) {
    await pruneAutoSnapshots(row.id, row.bodyKey);
    pruned = pruned + 1;
  }
  return pruned;
}

// Locks older than config.lock.ttlMs, oldest first. `gt: 0` skips documents nobody holds (null).
async function clearLocks(nowMs: number): Promise<number> {
  const latest = Math.floor((nowMs - config.lock.ttlMs) / 1000);
  const rows: DocRow[] = await db.system.documents.list({
    where: { lockMemberId: { gt: 0 }, lockAt: { lt: latest + 1 } },
    orderBy: { lockAt: "asc", id: "asc" },
    limit: config.limits.pageSize,
  });
  let unlocked = 0;
  for (const row of rows) {
    const holder = row.lockMemberId;
    if (holder === null) continue;
    // Seen from the holder, so only an expired lock (never a live one) is cleared.
    if (lockState(nowMs, holder, row.lockAt, holder, config.lock.ttlMs) !== "expired") continue;
    await db.system.documents.update(row.id, { lockMemberId: null });
    unlocked = unlocked + 1;
  }
  return unlocked;
}

export async function tick(nowMs: number): Promise<TickResult> {
  const purged = await purgeTrash(nowMs);
  const pruned = await pruneSnapshots(nowMs);
  const unlocked = await clearLocks(nowMs);
  return { purged: purged, pruned: pruned, unlocked: unlocked };
}
