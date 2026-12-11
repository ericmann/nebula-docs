// Stored bodies are ASCII (docs/SPEC.md rule 20, 6.1 "client/lib/ascii.ts").
// Every UTF-16 code unit above 0x7E is written as a lowercase \uXXXX escape, so a
// character outside the Basic Multilingual Plane becomes its two surrogate escapes.
// Key order is JSON.stringify's: insertion order.
const ESCAPE_LIMIT = 0x7e;

function escapeUnit(code: number): string {
  return "\\u" + code.toString(16).padStart(4, "0");
}

export function toAsciiJson(value: unknown): string {
  const json = JSON.stringify(value);
  let out = "";
  for (let i = 0; i < json.length; i += 1) {
    const code = json.charCodeAt(i);
    out += code > ESCAPE_LIMIT ? escapeUnit(code) : json[i];
  }
  return out;
}

export function fromAsciiJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}
