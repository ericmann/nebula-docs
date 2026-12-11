import { describe, expect, it } from "vitest";
import { fromAsciiJson, toAsciiJson } from "../../client/lib/ascii";

function maxCode(s: string): number {
  let max = 0;
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c > max) max = c;
  }
  return max;
}

describe("toAsciiJson", () => {
  it("plain ASCII is unchanged JSON", () => {
    const value = { a: "hello world", b: [1, 2, true, null], c: "quote \" and \\ slash" };
    expect(toAsciiJson(value)).toBe(JSON.stringify(value));
  });

  it("a character above 0x7E becomes an escape", () => {
    expect(toAsciiJson("café")).toBe('"caf\\u00e9"');
    expect(toAsciiJson("\u007f")).toBe('"\\u007f"');
    expect(toAsciiJson("—")).toBe('"\\u2014"');
    expect(toAsciiJson("﻿")).toBe('"\\ufeff"');
  });

  it("0x7E itself is not escaped", () => {
    expect(toAsciiJson("~")).toBe('"~"');
  });

  it("an emoji becomes two escapes", () => {
    expect(toAsciiJson("\u{1F600}")).toBe('"\\ud83d\\ude00"');
  });

  it("the output never contains a character above 0x7E", () => {
    const value = {
      title: "Résumé — über 中文 \u{1F680}",
      keys: { "clé": " " },
      list: ["Ā", "￿", "\u{10FFFF}"],
    };
    const out = toAsciiJson(value);
    expect(maxCode(out)).toBeLessThanOrEqual(0x7e);
  });

  it("fromAsciiJson reverses toAsciiJson", () => {
    const value = {
      schemaVersion: 1,
      text: "naïve \u{1F600} ~ \"q\" \\ \n\t",
      nested: [{ x: "é" }, 3.5, false, null],
    };
    expect(fromAsciiJson(toAsciiJson(value))).toEqual(value);
    expect(fromAsciiJson('{"a":1}')).toEqual({ a: 1 });
  });

  it("a document object starts with the schemaVersion envelope", () => {
    const doc = { schemaVersion: 1, type: "doc", content: [{ type: "paragraph" }] };
    expect(toAsciiJson(doc).startsWith('{"schemaVersion":1,"type":"doc"')).toBe(true);
  });
});
