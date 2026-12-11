import { describe, expect, it } from "vitest";
import { footnoteOrder, milToTwips } from "../../client/lib/exportModel";

describe("footnoteOrder", () => {
  it("footnotes are ordered by first reference", () => {
    expect(footnoteOrder(["b", "a", "c"])).toEqual(["b", "a", "c"]);
    expect(footnoteOrder([])).toEqual([]);
  });
  it("a repeated reference is listed once", () => {
    expect(footnoteOrder(["a", "b", "a", "c", "b"])).toEqual(["a", "b", "c"]);
  });
});

describe("milToTwips", () => {
  it("1000 mil is 1440 twips", () => {
    expect(milToTwips(1000)).toBe(1440);
    expect(milToTwips(8500)).toBe(12240);
    expect(milToTwips(1)).toBe(1);
  });
});
