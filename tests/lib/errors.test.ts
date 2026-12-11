import { describe, expect, it } from "vitest";
import { Conflict, Forbidden, Invalid, NotFound } from "../../sp/lib/errors";

describe("errors", () => {
  it("each error carries its kind", () => {
    const all = [new Forbidden("f"), new NotFound("n"), new Invalid(["x"]), new Conflict("stale", null)];
    expect(all.map((e) => e.kind)).toEqual(["Forbidden", "NotFound", "Invalid", "Conflict"]);
    for (const e of all) {
      expect(e).toBeInstanceOf(Error);
      expect(e.name).toBe(e.kind);
    }
    expect(new Forbidden("f")).not.toBeInstanceOf(NotFound);
  });

  it("Invalid keeps its codes in order", () => {
    const codes = ["too_large", "not_ascii", "bad_envelope"];
    const e = new Invalid(codes);
    codes.push("later");
    expect(e.codes).toEqual(["too_large", "not_ascii", "bad_envelope"]);
  });

  it("Conflict keeps its detail", () => {
    const e = new Conflict("stale", { headRev: 7, editorName: "Ines Halloran" });
    expect(e.code).toBe("stale");
    expect(e.detail).toEqual({ headRev: 7, editorName: "Ines Halloran" });
    expect(new Conflict("no_lock", null).detail).toBeNull();
  });
});
