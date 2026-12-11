import { describe, expect, it } from "vitest";
import { countWords } from "../../client/lib/words";

describe("countWords", () => {
  it("an empty string has no words", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
  });

  it("runs of whitespace separate words", () => {
    expect(countWords("one two")).toBe(2);
    expect(countWords("  one    two   three  ")).toBe(3);
  });

  it("tabs and newlines count as whitespace", () => {
    expect(countWords("one\ttwo\nthree\r\nfour")).toBe(4);
    expect(countWords("\n\t\n")).toBe(0);
  });

  it("punctuation attached to a word is one word", () => {
    expect(countWords("Hello, world!")).toBe(2);
    expect(countWords("it's well-known (really).")).toBe(3);
  });
});
