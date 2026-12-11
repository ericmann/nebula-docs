// The one error mapping (docs/TDD.md "Error handling"): domain errors from sp/data/ become HttpError once, here.
// A reader without access never reaches Forbidden: sp/data/ throws NotFound when doc.read fails (loadFor), so the
// browser sees 404 for a missing and a forbidden document alike; Forbidden is only for a reader who may see it.
// HttpError's code reaches the browser prefixed "sp_" (docs/spikes/README.md, spike 1).
import { HttpError } from "spacepress/server";
import { Conflict, Forbidden, Invalid, NotFound } from "../lib/errors";
import type { Access, OrgRole } from "../lib/types";

export function toHttpError(e: unknown): never {
  if (e instanceof Forbidden) throw new HttpError(403, "forbidden", e.message);
  if (e instanceof NotFound) throw new HttpError(404, "not_found", e.message);
  if (e instanceof Invalid) throw new HttpError(422, "invalid_input", e.codes.join(","));
  if (e instanceof Conflict) {
    const detail = e.detail;
    if (detail !== null) throw new HttpError(409, e.code, JSON.stringify({ text: e.message, headRev: detail.headRev, editorName: detail.editorName }));
    throw new HttpError(409, e.code, e.message);
  }
  // Anything else is a server failure: the browser learns nothing about it (docs/SPEC.md 8 Phase 8).
  throw new HttpError(500, "error", "Something went wrong.");
}

// Form and JSON inputs arrive as strings or numbers; ids are read with Number() and checked here.
export function idFrom(value: number | string): number {
  const n = Number(value);
  if (!Number.isInteger(n)) throw new Invalid(["bad_id"]);
  if (n < 1) throw new Invalid(["bad_id"]);
  return n;
}

const ORG_ROLES: OrgRole[] = ["admin", "member", "guest"];
const ACCESS_LEVELS: Access[] = ["none", "viewer", "commenter", "editor"];

export function orgRoleFrom(value: string): OrgRole {
  for (const role of ORG_ROLES) {
    if (role === value) return role;
  }
  throw new Invalid(["bad_role"]);
}

export function accessFrom(value: string): Access {
  for (const level of ACCESS_LEVELS) {
    if (level === value) return level;
  }
  throw new Invalid(["bad_access"]);
}
