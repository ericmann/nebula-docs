import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";

function ascending(values: number[]): boolean {
  for (let i = 1; i < values.length; i++) {
    const prev = values[i - 1] as number;
    const cur = values[i] as number;
    if (!(cur > prev)) return false;
  }
  return values.length > 0;
}

describe("config", () => {
  it("names the product", () => {
    expect(config.labels.product).toBe("Nebula Docs");
  });

  it("retry delays ascend", () => {
    expect(ascending(config.save.retryMs)).toBe(true);
  });

  it("the lock outlives two heartbeats", () => {
    expect(config.lock.ttlMs).toBeGreaterThan(config.lock.heartbeatMs * 2);
  });

  it("zoom steps ascend", () => {
    expect(ascending(config.zoom.steps)).toBe(true);
  });

  it("every rate limit is a count per minute", () => {
    for (const limit of [config.rate.write, config.rate.save]) {
      expect(limit).toMatch(/^[1-9][0-9]*\/min$/);
    }
  });
});
