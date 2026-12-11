import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { fitWidthScale, twoPagesScale } from "../../client/lib/zoom";

const steps = config.zoom.steps;
const min = Math.min(...steps) / 100;
const max = Math.max(...steps) / 100;

describe("fitWidthScale", () => {
  it("fit width fills the desk less its padding", () => {
    // A 1000 px desk with 20 px of padding on each side leaves 960 px for an 800 px page.
    expect(fitWidthScale(1000, 800, 20, steps)).toBeCloseTo(960 / 800, 10);
    expect(fitWidthScale(500, 800, 10, steps)).toBeCloseTo(480 / 800, 10);
  });

  it("scales are clamped to the step range", () => {
    expect(fitWidthScale(10000, 800, 20, steps)).toBe(max);
    expect(fitWidthScale(100, 800, 20, steps)).toBe(min);
    expect(fitWidthScale(1000, 800, 20, [80, 100])).toBe(1);
    expect(fitWidthScale(1000, 0, 20, steps)).toBe(1);
  });
});

describe("twoPagesScale", () => {
  it("two pages fits two pages and a gap", () => {
    // Two 800 px pages and a 16 px gap in 1200 - 2 * 24 px.
    expect(twoPagesScale(1200, 800, 16, 24, steps)).toBeCloseTo((1200 - 48) / (1600 + 16), 10);
  });

  it("scales are clamped to the step range", () => {
    expect(twoPagesScale(100000, 800, 16, 24, steps)).toBe(max);
    expect(twoPagesScale(300, 800, 16, 24, steps)).toBe(min);
  });
});
