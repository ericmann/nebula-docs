import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { pruneAuto, snapshotReason } from "../../sp/lib/versions";

const interval = config.snapshot.minIntervalMs;
const keepAuto = config.snapshot.keepAuto;
const lastAt = 1_700_000_000;
const lastAtMs = lastAt * 1000;

type Snap = { id: number; kind: string; createdAt: number };

function autos(count: number): Snap[] {
  const out: Snap[] = [];
  for (let i = 1; i <= count; i += 1) out.push({ id: i, kind: "auto", createdAt: lastAt + i });
  return out;
}

describe("versions", () => {
  it("a different saver is author_change", () => {
    expect(snapshotReason(lastAtMs + 1, lastAt, 3, 4, interval)).toBe("author_change");
    expect(snapshotReason(lastAtMs + interval * 2, lastAt, 3, 4, interval)).toBe("author_change");
  });
  it("the first save by anyone is not author_change", () => {
    expect(snapshotReason(lastAtMs + 1, lastAt, 0, 4, interval)).toBe("none");
    expect(snapshotReason(lastAtMs + interval, lastAt, 0, 4, interval)).toBe("interval");
  });
  it("the same saver after the interval is interval", () => {
    expect(snapshotReason(lastAtMs + interval, lastAt, 4, 4, interval)).toBe("interval");
    expect(snapshotReason(lastAtMs + interval + 1, lastAt, 4, 4, interval)).toBe("interval");
  });
  it("the same saver inside the interval is none", () => {
    expect(snapshotReason(lastAtMs + interval - 1, lastAt, 4, 4, interval)).toBe("none");
    expect(snapshotReason(lastAtMs, lastAt, 4, 4, interval)).toBe("none");
  });
  it("pruneAuto keeps the newest keep automatic snapshots", () => {
    expect(pruneAuto(autos(5), 3)).toEqual([1, 2]);
    expect(pruneAuto(autos(3), 3)).toEqual([]);
    expect(pruneAuto(autos(2), 3)).toEqual([]);
    // Same createdAt: the higher id is newer.
    const tied: Snap[] = [
      { id: 10, kind: "auto", createdAt: lastAt },
      { id: 11, kind: "auto", createdAt: lastAt },
      { id: 9, kind: "auto", createdAt: lastAt },
    ];
    expect(pruneAuto(tied, 2)).toEqual([9]);
  });
  it("pruneAuto never returns a named, pre_restore or import snapshot", () => {
    const snaps: Snap[] = [
      { id: 1, kind: "named", createdAt: lastAt },
      { id: 2, kind: "pre_restore", createdAt: lastAt + 1 },
      { id: 3, kind: "import", createdAt: lastAt + 2 },
      { id: 4, kind: "auto", createdAt: lastAt + 3 },
      { id: 5, kind: "auto", createdAt: lastAt + 4 },
    ];
    expect(pruneAuto(snaps, 1)).toEqual([4]);
    expect(pruneAuto(snaps, 0)).toEqual([4, 5]);
  });
  it("pruneAuto returns oldest first", () => {
    const snaps: Snap[] = [
      { id: 7, kind: "auto", createdAt: lastAt + 30 },
      { id: 3, kind: "auto", createdAt: lastAt + 10 },
      { id: 9, kind: "auto", createdAt: lastAt + 40 },
      { id: 5, kind: "auto", createdAt: lastAt + 20 },
    ];
    expect(pruneAuto(snaps, 1)).toEqual([3, 5, 7]);
    expect(snaps.map((s) => s.id)).toEqual([7, 3, 9, 5]);
  });
  it("the 201st automatic snapshot removes exactly the oldest automatic one", () => {
    const snaps = autos(keepAuto + 1);
    snaps.push({ id: keepAuto + 10, kind: "named", createdAt: lastAt });
    expect(pruneAuto(snaps, keepAuto)).toEqual([1]);
    expect(pruneAuto(autos(keepAuto), keepAuto)).toEqual([]);
  });
});

// Simulated editing (docs/tuning.md "snapshot.minIntervalMs", "snapshot.keepAuto"): saves at the fastest rate the
// saver allows (config.save.minIntervalMs) for `hours`, by the author `who(ms)` returns at each moment. Returns the
// reasons of the snapshots taken, in order.
function simulate(hours: number, who: (elapsedMs: number) => number, startMs = lastAtMs): string[] {
  const reasons: string[] = [];
  let lastSnapshotAt = 0;
  let lastEditedBy = 0;
  for (let t = 0; t < hours * 3_600_000; t += config.save.minIntervalMs) {
    const now = startMs + t;
    const author = who(t);
    const reason = snapshotReason(now, lastSnapshotAt, lastEditedBy, author, interval);
    if (reason === "interval" || reason === "author_change") {
      reasons.push(reason);
      lastSnapshotAt = Math.floor(now / 1000);
    }
    lastEditedBy = author;
  }
  return reasons;
}

describe("snapshot schedule", () => {
  it("a day of one author's saves yields one snapshot per interval", () => {
    const reasons = simulate(8, () => 1);
    expect(reasons.every((r) => r === "interval")).toBe(true);
    expect(reasons.length).toBe(Math.ceil((8 * 3_600_000) / interval));
  });

  it("alternating authors add one snapshot per change of author", () => {
    // Two authors swap every hour, five minutes past the hour.
    const who = (ms: number) => (Math.floor((ms + 3_300_000) / 3_600_000) % 2 === 0 ? 1 : 2);
    const reasons = simulate(8, who);
    let changes = 0;
    let last = 0;
    for (let t = 0; t < 8 * 3_600_000; t += config.save.minIntervalMs) {
      const a = who(t);
      if (last !== 0 && a !== last) changes += 1;
      last = a;
    }
    expect(changes).toBeGreaterThan(0);
    expect(reasons.filter((r) => r === "author_change").length).toBe(changes);
    // Each change adds one snapshot over the single-author day.
    expect(reasons.length).toBeGreaterThan(simulate(8, () => 1).length);
  });

  it("pruning after a simulated month leaves exactly keepAuto automatic snapshots", () => {
    // Twenty working days of one author at the fastest rate, plus a few named versions that are never pruned.
    const snaps: Snap[] = [];
    let id = 0;
    for (let day = 0; day < 20; day++) {
      const start = lastAtMs + day * 86_400_000;
      for (let i = 0; i < simulate(8, () => 1, start).length; i++) {
        id += 1;
        snaps.push({ id, kind: "auto", createdAt: Math.floor(start / 1000) + i * (interval / 1000) });
      }
      if (day % 5 === 0) {
        id += 1;
        snaps.push({ id, kind: "named", createdAt: Math.floor(start / 1000) });
      }
    }
    const autosBefore = snaps.filter((x) => x.kind === "auto").length;
    expect(autosBefore).toBeGreaterThan(keepAuto);
    const doomed = new Set(pruneAuto(snaps, keepAuto));
    const kept = snaps.filter((x) => !doomed.has(x.id));
    expect(kept.filter((x) => x.kind === "auto").length).toBe(keepAuto);
    expect(kept.filter((x) => x.kind === "named").length).toBe(snaps.filter((x) => x.kind === "named").length);
  });
});
