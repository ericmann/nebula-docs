// Validators of docs/SPEC.md 6.1. Each returns error codes in a fixed order; empty means valid.
// Limits arrive as parameters (rule 9). Text is trimmed before length checks.

const BLOCK_ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const FOOTER_KINDS: string[] = ["number_center", "x_of_y_right", "none"];
const PAPERS: string[] = ["letter", "a4"];
const ORIENTATIONS: string[] = ["portrait", "landscape"];

export type AnchorInput = { blockId: string; start: number; end: number; quote: string };

// Characters above "~" (0x7E). charCodeAt is refused by the server compiler (F4001), and on the server both
// text.length and text.charAt(i) cost time in proportion to the string, so a per-character loop over a body is
// quadratic there (a 98 KB save ran past the request time limit). The body is read in slices of SLICE characters,
// each split once, so the work stays linear.
const SLICE = 4096;

function isAscii(text: string): boolean {
  const n = text.length;
  for (let at = 0; at < n; at += SLICE) {
    for (const ch of text.slice(at, at + SLICE).split("")) {
      if (ch > "~") return false;
    }
  }
  return true;
}

export function validateBody(body: string, maxBytes: number, schemaVersion: number): string[] {
  const codes: string[] = [];
  if (body.length > maxBytes) codes.push("too_large");
  if (!isAscii(body)) codes.push("not_ascii");
  const head = `{"schemaVersion":${schemaVersion},"type":"doc",`;
  let envelopeOk = true;
  if (body.slice(0, head.length) !== head) envelopeOk = false;
  if (body.length <= head.length) envelopeOk = false;
  if (body.slice(body.length - 1) !== "}") envelopeOk = false;
  if (!envelopeOk) codes.push("bad_envelope");
  return codes;
}

function requiredText(text: string, max: number): string[] {
  const codes: string[] = [];
  const trimmed = text.trim();
  if (trimmed.length === 0) codes.push("empty");
  if (trimmed.length > max) codes.push("too_long");
  return codes;
}

export function validateTitle(title: string, max: number): string[] {
  return requiredText(title, max);
}

export function validateFolderName(name: string, max: number): string[] {
  return requiredText(name, max);
}

export function validateDisplayName(name: string, max: number): string[] {
  return requiredText(name, max);
}

export function validateComment(body: string, max: number): string[] {
  return requiredText(body, max);
}

export function validateJoinCode(code: string, minLength: number, max: number): string[] {
  const codes: string[] = [];
  const trimmed = code.trim();
  if (trimmed.length < minLength) codes.push("too_short");
  if (trimmed.length > max) codes.push("too_long");
  return codes;
}

export function validateHeaderText(text: string, max: number): string[] {
  const codes: string[] = [];
  if (text.trim().length > max) codes.push("too_long");
  return codes;
}

function isBlockId(id: string): boolean {
  if (id.length < 8) return false;
  if (id.length > 32) return false;
  for (let i = 0; i < id.length; i++) {
    if (BLOCK_ID_CHARS.indexOf(id.charAt(i)) < 0) return false;
  }
  return true;
}

export function validateAnchor(a: AnchorInput, quoteMax: number): string[] {
  const codes: string[] = [];
  if (!isBlockId(a.blockId)) codes.push("bad_block");
  let rangeOk = true;
  if (!Number.isInteger(a.start)) rangeOk = false;
  if (!Number.isInteger(a.end)) rangeOk = false;
  if (a.start < 0) rangeOk = false;
  if (a.end < a.start) rangeOk = false;
  if (!rangeOk) codes.push("bad_range");
  if (a.quote.length > quoteMax) codes.push("quote_too_long");
  return codes;
}

export function validateRev(baseRev: number): string[] {
  const codes: string[] = [];
  let ok = true;
  if (!Number.isInteger(baseRev)) ok = false;
  if (baseRev < 0) ok = false;
  if (!ok) codes.push("bad_rev");
  return codes;
}

export function validateFooterKind(kind: string): string[] {
  const codes: string[] = [];
  if (!FOOTER_KINDS.includes(kind)) codes.push("bad_footer");
  return codes;
}

// Codes in the order bad_paper, bad_orientation.
export function validatePaper(paper: string, orientation: string): string[] {
  const codes: string[] = [];
  if (!PAPERS.includes(paper)) codes.push("bad_paper");
  if (!ORIENTATIONS.includes(orientation)) codes.push("bad_orientation");
  return codes;
}
