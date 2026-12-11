import { describe, expect, it } from "vitest";
import { formatBlockId, isBlockId } from "../../client/lib/blockId";

const ANCHOR = /^[a-z0-9]{8,32}$/;

describe("formatBlockId", () => {
  it("ids match the anchor pattern", () => {
    const seeds = [0, 1, 35, 1_765_000_000_000, Number.MAX_SAFE_INTEGER, -5, 3.7];
    const counters = [0, 1, 36, 99_999, Number.MAX_SAFE_INTEGER];
    for (const seed of seeds) {
      for (const n of counters) {
        const id = formatBlockId(seed, n);
        expect(id).toMatch(ANCHOR);
        expect(isBlockId(id)).toBe(true);
      }
    }
  });

  it("ids differ for consecutive counters", () => {
    const seen = new Set<string>();
    for (let n = 0; n < 5000; n += 1) seen.add(formatBlockId(1_765_000_000_000, n));
    expect(seen.size).toBe(5000);
  });

  it("ids differ for different seeds", () => {
    expect(formatBlockId(1_765_000_000_000, 1)).not.toBe(formatBlockId(1_765_000_000_001, 1));
    expect(formatBlockId(0, 7)).not.toBe(formatBlockId(1, 7));
  });
});

describe("isBlockId", () => {
  it("accepts only 8 to 32 lowercase letters and digits", () => {
    expect(isBlockId("abcd1234")).toBe(true);
    expect(isBlockId("a".repeat(32))).toBe(true);
    expect(isBlockId("abc123")).toBe(false);
    expect(isBlockId("a".repeat(33))).toBe(false);
    expect(isBlockId("ABCD1234")).toBe(false);
    expect(isBlockId("abcd-1234")).toBe(false);
    expect(isBlockId(null)).toBe(false);
    expect(isBlockId(12345678)).toBe(false);
  });
});
