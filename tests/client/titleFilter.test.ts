import { describe, expect, it } from "vitest";
import { matchesTitle } from "../../client/lib/titleFilter";

describe("matchesTitle", () => {
  it("an empty needle matches every title", () => {
    expect(matchesTitle("Q1 2027 operating plan", "")).toBe(true);
    expect(matchesTitle("", "   ")).toBe(true);
  });
  it("matching ignores case", () => {
    expect(matchesTitle("Q1 2027 Operating Plan", "operating")).toBe(true);
    expect(matchesTitle("supplier onboarding policy", "POLICY")).toBe(true);
  });
  it("matching trims the needle", () => {
    expect(matchesTitle("Board update, November", "  board  ")).toBe(true);
  });
  it("a needle that is not in the title does not match", () => {
    expect(matchesTitle("Warehouse lease renewal letter", "invoice")).toBe(false);
  });
});
