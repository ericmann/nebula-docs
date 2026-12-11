import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import {
  validateAnchor,
  validateBody,
  validateComment,
  validateDisplayName,
  validateFolderName,
  validateFooterKind,
  validateHeaderText,
  validateJoinCode,
  validatePaper,
  validateRev,
  validateTitle,
} from "../../sp/lib/validate";

const V = config.body.schemaVersion;
const MAX = config.body.maxBytes;
const env = (inner: string) => `{"schemaVersion":${V},"type":"doc",${inner}}`;
const good = env(`"attrs":{},"content":[]`);

describe("validateBody", () => {
  it("accepts a well-formed ASCII body", () => {
    expect(validateBody(good, MAX, V)).toEqual([]);
  });
  it("too_large", () => {
    expect(validateBody(good, good.length - 1, V)).toEqual(["too_large"]);
    expect(validateBody(good, good.length, V)).toEqual([]);
  });
  it("validateBody rejects a character above 0x7E", () => {
    expect(validateBody(env(`"t":"café"`), MAX, V)).toEqual(["not_ascii"]);
    expect(validateBody(env(`"t":"\u007f"`), MAX, V)).toEqual(["not_ascii"]);
  });
  it("validateBody finds a character above 0x7E anywhere in a long body", () => {
    const filler = "a".repeat(10000);
    expect(validateBody(env(`"t":"${filler}"`), MAX, V)).toEqual([]);
    expect(validateBody(env(`"t":"${filler}\u00e9${filler}"`), MAX, V)).toEqual(["not_ascii"]);
    expect(validateBody(env(`"t":"${filler}${filler}${filler}\u0080"`), MAX, V)).toEqual(["not_ascii"]);
  });
  it("validateBody accepts 0x7E", () => {
    expect(validateBody(env(`"t":"~"`), MAX, V)).toEqual([]);
  });
  it("validateBody rejects a wrong schema version", () => {
    expect(validateBody(good, MAX, V + 1)).toEqual(["bad_envelope"]);
  });
  it("bad_envelope when the type or the closing brace is wrong", () => {
    expect(validateBody(`{"schemaVersion":${V},"type":"page","content":[]}`, MAX, V)).toEqual(["bad_envelope"]);
    expect(validateBody(good.slice(0, -1), MAX, V)).toEqual(["bad_envelope"]);
    expect(validateBody("", MAX, V)).toEqual(["bad_envelope"]);
  });
  it("validateBody measures length in characters", () => {
    const body = env(`"t":"${"a".repeat(10)}"`);
    expect(validateBody(body, body.length, V)).toEqual([]);
    expect(validateBody(body, body.length - 1, V)).toEqual(["too_large"]);
  });
  it("reports codes in order", () => {
    expect(validateBody("é", 0, V)).toEqual(["too_large", "not_ascii", "bad_envelope"]);
  });
});

describe("validateTitle", () => {
  const max = config.limits.titleMax;
  it("valid", () => expect(validateTitle("Plan", max)).toEqual([]));
  it("empty", () => expect(validateTitle("   ", max)).toEqual(["empty"]));
  it("too_long", () => expect(validateTitle("x".repeat(max + 1), max)).toEqual(["too_long"]));
  it("titles are trimmed before the length check", () => {
    expect(validateTitle(`  ${"x".repeat(max)}  `, max)).toEqual([]);
  });
});

describe("validateFolderName", () => {
  const max = config.limits.titleMax;
  it("valid", () => expect(validateFolderName("Planning", max)).toEqual([]));
  it("empty", () => expect(validateFolderName("", max)).toEqual(["empty"]));
  it("too_long", () => expect(validateFolderName("y".repeat(max + 1), max)).toEqual(["too_long"]));
});

describe("validateDisplayName", () => {
  const max = config.limits.titleMax;
  it("valid", () => expect(validateDisplayName("Maya Lindqvist", max)).toEqual([]));
  it("empty", () => expect(validateDisplayName(" ", max)).toEqual(["empty"]));
  it("too_long", () => expect(validateDisplayName("z".repeat(max + 1), max)).toEqual(["too_long"]));
});

describe("validateJoinCode", () => {
  const min = config.join.codeMinLength;
  const max = config.limits.titleMax;
  it("valid", () => expect(validateJoinCode("k".repeat(min), min, max)).toEqual([]));
  it("too_short", () => expect(validateJoinCode("k".repeat(min - 1), min, max)).toEqual(["too_short"]));
  it("too_long", () => expect(validateJoinCode("k".repeat(max + 1), min, max)).toEqual(["too_long"]));
  it("trims before measuring", () => expect(validateJoinCode(`  ${"k".repeat(min - 1)}  `, min, max)).toEqual(["too_short"]));
});

describe("validateComment", () => {
  const max = config.limits.commentMax;
  it("valid", () => expect(validateComment("Looks right.", max)).toEqual([]));
  it("empty", () => expect(validateComment("\n ", max)).toEqual(["empty"]));
  it("too_long", () => expect(validateComment("c".repeat(max + 1), max)).toEqual(["too_long"]));
});

describe("validateHeaderText", () => {
  const max = config.limits.headerMax;
  it("empty is valid", () => expect(validateHeaderText("", max)).toEqual([]));
  it("too_long", () => expect(validateHeaderText("h".repeat(max + 1), max)).toEqual(["too_long"]));
});

describe("validateAnchor", () => {
  const q = config.limits.quoteMax;
  const ok = { blockId: "abcd1234", start: 2, end: 5, quote: "abc" };
  it("valid", () => {
    expect(validateAnchor(ok, q)).toEqual([]);
    expect(validateAnchor({ ...ok, start: 3, end: 3 }, q)).toEqual([]);
  });
  it("validateAnchor rejects a short block id", () => {
    expect(validateAnchor({ ...ok, blockId: "abc1234" }, q)).toEqual(["bad_block"]);
  });
  it("rejects upper case, punctuation and a long block id", () => {
    expect(validateAnchor({ ...ok, blockId: "ABCD1234" }, q)).toEqual(["bad_block"]);
    expect(validateAnchor({ ...ok, blockId: "abcd-1234" }, q)).toEqual(["bad_block"]);
    expect(validateAnchor({ ...ok, blockId: "a".repeat(33) }, q)).toEqual(["bad_block"]);
    expect(validateAnchor({ ...ok, blockId: "a".repeat(32) }, q)).toEqual([]);
  });
  it("validateAnchor rejects end before start", () => {
    expect(validateAnchor({ ...ok, start: 5, end: 2 }, q)).toEqual(["bad_range"]);
  });
  it("rejects a negative or fractional offset", () => {
    expect(validateAnchor({ ...ok, start: -1 }, q)).toEqual(["bad_range"]);
    expect(validateAnchor({ ...ok, end: 4.5 }, q)).toEqual(["bad_range"]);
  });
  it("quote_too_long", () => {
    expect(validateAnchor({ ...ok, quote: "q".repeat(q + 1) }, q)).toEqual(["quote_too_long"]);
  });
});

describe("validateRev", () => {
  it("valid", () => {
    expect(validateRev(0)).toEqual([]);
    expect(validateRev(12)).toEqual([]);
  });
  it("validateRev rejects a fraction and a negative", () => {
    expect(validateRev(1.5)).toEqual(["bad_rev"]);
    expect(validateRev(-1)).toEqual(["bad_rev"]);
    expect(validateRev(Number.NaN)).toEqual(["bad_rev"]);
  });
});

describe("validateFooterKind", () => {
  it("accepts the three kinds", () => {
    for (const k of ["number_center", "x_of_y_right", "none"]) expect(validateFooterKind(k)).toEqual([]);
  });
  it("bad_footer", () => {
    expect(validateFooterKind("page_left")).toEqual(["bad_footer"]);
  });
});

describe("validatePaper", () => {
  it("validatePaper accepts letter and a4 in both orientations", () => {
    for (const paper of ["letter", "a4"]) {
      for (const orientation of ["portrait", "landscape"]) expect(validatePaper(paper, orientation)).toEqual([]);
    }
  });
  it("validatePaper rejects anything else", () => {
    expect(validatePaper("legal", "portrait")).toEqual(["bad_paper"]);
    expect(validatePaper("a4", "sideways")).toEqual(["bad_orientation"]);
    expect(validatePaper("A4", "")).toEqual(["bad_paper", "bad_orientation"]);
  });
});
