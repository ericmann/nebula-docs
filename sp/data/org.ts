// The organization aggregate (docs/SPEC.md 6.2). One org row per Space.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Conflict, Forbidden, Invalid } from "../lib/errors";
import { can, isGuest, isPendingStatus, orgSubject } from "../lib/policy";
import type { Access, Actor } from "../lib/types";
import { validateDisplayName, validateJoinCode, validateTitle } from "../lib/validate";
import * as audit from "./audit";
import { isGone, type DocRow } from "./documents";

const ACCESS_LEVELS: Access[] = ["none", "viewer", "commenter", "editor"];

// The server compiler types config's string values as plain string, so a select column needs a typed value.
function asAccess(value: string): Access {
  for (const level of ACCESS_LEVELS) {
    if (level === value) return level;
  }
  return ACCESS_LEVELS[0] as Access;
}

export type OrgRow = { id: number; name: string; joinCode: string; defaultGeneralAccess: Access; createdAt: number };

function toOrg(r: { id: number; name: string; joinCode: string; defaultGeneralAccess: Access; createdAt: number }): OrgRow {
  return { id: r.id, name: r.name, joinCode: r.joinCode, defaultGeneralAccess: r.defaultGeneralAccess, createdAt: r.createdAt };
}

// The single row, or null before first-run setup. Takes no actor: the landing page needs it before anyone is a member.
export async function find(): Promise<OrgRow | null> {
  const rows = await db.system.org.list({ orderBy: { id: "asc" }, limit: 1 });
  const first = rows[0];
  if (!first) return null;
  return toOrg(first);
}

// First run: the org row, its first active admin, the account that links the signed-in user to that member.
export async function setup(
  userId: number,
  orgName: string,
  displayName: string,
  joinCode: string,
  nowMs: number,
): Promise<{ orgId: number; memberId: number }> {
  const existing = await db.system.org.count({});
  if (existing > 0) throw new Conflict("already_set_up", null, "The organization is already set up.");
  const codes: string[] = [];
  for (const c of validateTitle(orgName, config.limits.titleMax)) codes.push("org_" + c);
  for (const c of validateDisplayName(displayName, config.limits.titleMax)) codes.push("name_" + c);
  for (const c of validateJoinCode(joinCode, config.join.codeMinLength, config.limits.titleMax)) codes.push("code_" + c);
  if (codes.length > 0) throw new Invalid(codes);
  const nowSec = Math.floor(nowMs / 1000);
  const initialAccess = asAccess(config.orgDefaults.generalAccess);
  const org = await db.system.org.create({
    name: orgName.trim(),
    joinCode: joinCode.trim(),
    defaultGeneralAccess: initialAccess,
    createdAt: nowSec,
  });
  const member = await db.system.members.create({
    displayName: displayName.trim(),
    orgRole: "admin",
    status: "active",
    isDemo: false,
    createdAt: nowSec,
  });
  await db.system.accounts.create({ userId: userId, memberId: member.id });
  await audit.record(member.id, "org.setup", "org", org.id, orgName.trim(), nowMs);
  return { orgId: org.id, memberId: member.id };
}

export async function adminSetJoinCode(actor: Actor, joinCode: string, nowMs: number): Promise<{ ok: boolean }> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const codes = validateJoinCode(joinCode, config.join.codeMinLength, config.limits.titleMax);
  if (codes.length > 0) throw new Invalid(codes);
  const org = await find();
  if (!org) throw new Conflict("not_set_up", null, "The organization is not set up.");
  await db.system.org.update(org.id, { joinCode: joinCode.trim() });
  await audit.record(actor.memberId, "org.join_code", "org", org.id, "", nowMs);
  return { ok: true };
}

export async function adminSetDefaultAccess(actor: Actor, access: Access, nowMs: number): Promise<{ ok: boolean }> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  if (!ACCESS_LEVELS.includes(access)) throw new Invalid(["bad_access"]);
  const org = await find();
  if (!org) throw new Conflict("not_set_up", null, "The organization is not set up.");
  await db.system.org.update(org.id, { defaultGeneralAccess: access });
  await audit.record(actor.memberId, "org.default_access", "org", org.id, access, nowMs);
  return { ok: true };
}

export type AdminCounts = {
  people: { total: number; members: number; guests: number; pending: number };
  documents: { total: number; trashed: number };
  storage: { totalBytes: number; textBytes: number; imageBytes: number };
  activity: { days: number; saves: number; conflicts: number };
};

const DAY_SEC = 86400;

// The admin page's numbers (org.manage). People: pending by status, the rest by organization role (deactivated
// people count under their role). Documents: every one not yet purge-due, and those in the trash. Storage: head and
// snapshot text from their sizeBytes, images from theirs; no body is read. Activity: doc.save and doc.conflict audit
// rows in the last config.admin.countDays days. One audit row per call (rule 15).
export async function adminCounts(actor: Actor, nowMs: number): Promise<AdminCounts> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const members = await db.system.members.list({ orderBy: { id: "asc" } });
  let pending = 0;
  let guests = 0;
  let regular = 0;
  for (const m of members) {
    if (isPendingStatus(m.status)) {
      pending = pending + 1;
    } else if (isGuest({ memberId: m.id, orgRole: m.orgRole, status: m.status })) {
      guests = guests + 1;
    } else {
      regular = regular + 1;
    }
  }
  const docs: DocRow[] = await db.system.documents.list({ orderBy: { id: "asc" } });
  let total = 0;
  let trashed = 0;
  let textBytes = 0;
  for (const d of docs) {
    if (isGone(d, nowMs)) continue;
    total = total + 1;
    if (d.trashedAt !== null) trashed = trashed + 1;
    textBytes = textBytes + d.sizeBytes;
  }
  const snaps = await db.system.snapshots.list({ orderBy: { id: "asc" } });
  for (const sn of snaps) textBytes = textBytes + sn.sizeBytes;
  let imageBytes = 0;
  const images = await db.system.images.list({ orderBy: { id: "asc" } });
  for (const im of images) imageBytes = imageBytes + im.sizeBytes;
  const days = config.admin.countDays;
  const sinceSec = Math.floor(nowMs / 1000) - days * DAY_SEC;
  const saves = await audit.countSince(actor, "doc.save", sinceSec);
  const conflicts = await audit.countSince(actor, "doc.conflict", sinceSec);
  await audit.record(actor.memberId, "admin.counts", "org", 0, "", nowMs);
  return {
    people: { total: members.length, members: regular, guests: guests, pending: pending },
    documents: { total: total, trashed: trashed },
    storage: { totalBytes: textBytes + imageBytes, textBytes: textBytes, imageBytes: imageBytes },
    activity: { days: days, saves: saves, conflicts: conflicts },
  };
}
