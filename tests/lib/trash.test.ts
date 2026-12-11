import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { daysLeft, purgeDue } from "../../sp/lib/trash";

const DAY_MS = 86400 * 1000;
const keep = config.trash.keepDays;
const trashedAt = 1_700_000_000;
const limitMs = trashedAt * 1000 + keep * DAY_MS;

describe("trash", () => {
  it("a document is not due one second before the limit", () => {
    expect(purgeDue(limitMs - 1000, trashedAt, keep)).toBe(false);
  });
  it("it is due at the limit", () => {
    expect(purgeDue(limitMs, trashedAt, keep)).toBe(true);
    expect(purgeDue(limitMs + 1, trashedAt, keep)).toBe(true);
  });
  it("daysLeft rounds up", () => {
    expect(daysLeft(trashedAt * 1000, trashedAt, keep)).toBe(keep);
    expect(daysLeft(trashedAt * 1000 + 1000, trashedAt, keep)).toBe(keep);
    expect(daysLeft(limitMs - DAY_MS - 1, trashedAt, keep)).toBe(2);
    expect(daysLeft(limitMs - 1, trashedAt, keep)).toBe(1);
  });
  it("daysLeft never goes below zero", () => {
    expect(daysLeft(limitMs, trashedAt, keep)).toBe(0);
    expect(daysLeft(limitMs + 10 * DAY_MS, trashedAt, keep)).toBe(0);
  });
});
