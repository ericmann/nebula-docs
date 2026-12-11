import { describe, expect, it } from "vitest";
import { nextSaveAt, retryDelay, saveLabel } from "../../client/lib/saveState";
import { config } from "../../sp/lib/config";

const idle = config.save.idleMs;
const gap = config.save.minIntervalMs;

describe("nextSaveAt", () => {
  it("a save waits for the idle time", () => {
    const change = 1_000_000;
    expect(nextSaveAt(change, Number.NEGATIVE_INFINITY, idle, gap)).toBe(change + idle);
    // A later change pushes the save out again.
    expect(nextSaveAt(change + 300, Number.NEGATIVE_INFINITY, idle, gap)).toBe(change + 300 + idle);
    // An old save does not pull it earlier.
    expect(nextSaveAt(change, change - gap * 10, idle, gap)).toBe(change + idle);
  });

  it("a save never starts inside the minimum interval", () => {
    const start = 1_000_000;
    const change = start + 1;
    const at = nextSaveAt(change, start, idle, gap);
    expect(at).toBeGreaterThanOrEqual(start + gap);
    expect(at).toBe(Math.max(change + idle, start + gap));
    // When the idle time ends later than the interval, the idle time wins.
    expect(nextSaveAt(start + gap, start, idle, gap)).toBe(start + gap + idle);
  });
});

describe("retryDelay", () => {
  it("retry delays follow the configured list and then stop", () => {
    const list = config.save.retryMs;
    for (let i = 0; i < list.length; i++) expect(retryDelay(i, list)).toBe(list[i]);
    expect(retryDelay(list.length, list)).toBeNull();
    expect(retryDelay(list.length + 5, list)).toBeNull();
    expect(retryDelay(-1, list)).toBeNull();
    expect(retryDelay(0, [])).toBeNull();
  });
});

describe("saveLabel", () => {
  it("the three labels read exactly as specified", () => {
    expect(saveLabel("saved", 7)).toBe("Saved · version 7");
    expect(saveLabel("saving", 7)).toBe("Saving");
    expect(saveLabel("unsaved", 7)).toBe("Not saved");
  });
});
