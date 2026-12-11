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
