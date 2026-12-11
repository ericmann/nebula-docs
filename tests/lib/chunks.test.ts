import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { Invalid } from "../../sp/lib/errors";
import { joinBody, splitBody } from "../../sp/lib/chunks";

const size = config.body.chunkChars;

function seqd(parts: string[]): { seq: number; body: string }[] {
  return parts.map((body, seq) => ({ seq, body }));
}

describe("chunks", () => {
  it("split then join returns the body", () => {
    const body = "ab".repeat(size + 7);
    const parts = splitBody(body, size);
    expect(parts.map((p) => p.length)).toEqual([size, size, 14]);
    expect(joinBody(seqd(parts))).toBe(body);
  });
  it("an empty body is one empty chunk", () => {
    expect(splitBody("", size)).toEqual([""]);
    expect(joinBody(seqd([""]))).toBe("");
  });
  it("a body of exactly chunkChars is one chunk", () => {
    const body = "x".repeat(size);
    expect(splitBody(body, size)).toEqual([body]);
    expect(splitBody(body + "y", size)).toEqual([body, "y"]);
  });
  it("join sorts by seq", () => {
    const input = [
      { seq: 2, body: "c" },
      { seq: 0, body: "a" },
      { seq: 1, body: "b" },
    ];
    expect(joinBody(input)).toBe("abc");
    expect(input.map((c) => c.seq)).toEqual([2, 0, 1]);
  });
  it("join throws on a gap", () => {
    const gap = [
      { seq: 0, body: "a" },
      { seq: 2, body: "c" },
    ];
    expect(() => joinBody(gap)).toThrow(Invalid);
    try {
      joinBody(gap);
    } catch (err) {
      expect((err as Invalid).codes).toEqual(["chunk_gap"]);
    }
    expect(() => joinBody([{ seq: 1, body: "b" }])).toThrow(Invalid);
    expect(() =>
      joinBody([
        { seq: 0, body: "a" },
        { seq: 0, body: "a" },
      ]),
    ).toThrow(Invalid);
  });
});
