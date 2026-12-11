// People of the organization (docs/SPEC.md 6.2, 6.7).
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Conflict, Forbidden, Invalid, NotFound } from "../lib/errors";
import { can, demoSubject, isActive, isDeactivatedStatus, isPendingStatus, orgSubject, wouldLeaveNoAdmin, type PersonState } from "../lib/policy";
import type { Actor, MemberStatus, OrgRole } from "../lib/types";
import { validateDisplayName } from "../lib/validate";
import * as audit from "./audit";

export type Person = {
  id: number;
  displayName: string;
  orgRole: OrgRole;
  status: MemberStatus;
  isDemo: boolean;
  createdAt: number;
  ownedDocs: number;
};

type MemberRecord = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus; isDemo: boolean; createdAt: number };

// Display name lower-cased, compared with <, then id (a total order; no localeCompare on the runtime).
function byName(a: MemberRecord, b: MemberRecord): number {
  const x = a.displayName.toLowerCase();
  const y = b.displayName.toLowerCase();
  if (x < y) return -1;
  if (y < x) return 1;
  return a.id - b.id;
}

async function toPerson(m: MemberRecord): Promise<Person> {
  const owned = await db.system.documents.count({ where: { ownerId: m.id, trashedAt: null } });
  return { id: m.id, displayName: m.displayName, orgRole: m.orgRole, status: m.status, isDemo: m.isDemo, createdAt: m.createdAt, ownedDocs: owned };
}

// Joining is open: any signed-in visitor becomes an active member at once, with no join code and no approval.
// (docs/SPEC.md 6.7 describes a join code and a pending state; the operator removed both for this deployment.)
export async function createJoined(userId: number, displayName: string, nowMs: number): Promise<{ memberId: number }> {
  const existing = await db.system.accounts.get({ userId: userId });
  if (existing) throw new Conflict("already_joined", null, "You have already joined.");
  const codes: string[] = [];
  for (const c of validateDisplayName(displayName, config.limits.titleMax)) codes.push("name_" + c);
  const orgs = await db.system.org.list({ orderBy: { id: "asc" }, limit: 1 });
  const org = orgs[0];
  if (!org) throw new Conflict("not_set_up", null, "The organization is not set up.");
  if (codes.length > 0) throw new Invalid(codes);
  const nowSec = Math.floor(nowMs / 1000);
  const member = await db.system.members.create({
    displayName: displayName.trim(),
    orgRole: "member",
    status: "active",
    isDemo: false,
    createdAt: nowSec,
  });
  await db.system.accounts.create({ userId: userId, memberId: member.id });
  await audit.record(member.id, "member.join", "member", member.id, "", nowMs);
  return { memberId: member.id };
}

export async function get(actor: Actor, id: number): Promise<Person> {
  if (!isActive(actor)) throw new Forbidden("inactive");
  const m = await db.system.members.get(id);
  if (!m) throw new NotFound("member");
  return await toPerson(m);
}

// Every status, for the admin page; page is 1-based.
export async function listPeople(actor: Actor, page: number): Promise<{ people: Person[]; total: number }> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const all = await db.system.members.list({ orderBy: { id: "asc" } });
  const sorted: MemberRecord[] = [];
  for (const m of all) sorted.push(m);
  sorted.sort(byName);
  const size = config.limits.pageSize;
  let p = Math.floor(page);
  if (p < 1) p = 1;
  const people: Person[] = [];
  for (const m of sorted.slice((p - 1) * size, p * size)) people.push(await toPerson(m));
  return { people: people, total: sorted.length };
}

// Active people only (share pickers, mentions), same order.
export async function listActive(actor: Actor): Promise<Person[]> {
  if (!can(actor, "member.read_list", orgSubject())) throw new Forbidden("member.read_list");
  const rows = await db.system.members.list({ where: { status: "active" }, orderBy: { id: "asc" } });
  const sorted: MemberRecord[] = [];
  for (const m of rows) sorted.push(m);
  sorted.sort(byName);
  const out: Person[] = [];
  for (const m of sorted) out.push(await toPerson(m));
  return out;
}

// ---- Admin (docs/SPEC.md 6.2 "Admin"): each needs org.manage and writes one audit row. ----

const APPROVE_ROLES: OrgRole[] = ["member", "guest"];
const ALL_ROLES: OrgRole[] = ["admin", "member", "guest"];

async function loadForAdmin(actor: Actor, memberId: number): Promise<MemberRecord> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const m = await db.system.members.get(memberId);
  if (!m) throw new NotFound("member");
  return m;
}

async function guardLastAdmin(changedId: number, nextRole: OrgRole, nextStatus: MemberStatus): Promise<void> {
  const rows = await db.system.members.list({ orderBy: { id: "asc" } });
  const people: PersonState[] = [];
  for (const r of rows) people.push({ id: r.id, orgRole: r.orgRole, status: r.status });
  if (wouldLeaveNoAdmin(people, changedId, nextRole, nextStatus)) throw new Invalid(["last_admin"]);
}

export async function adminApprove(actor: Actor, memberId: number, orgRole: OrgRole, nowMs: number): Promise<{ ok: boolean }> {
  const m = await loadForAdmin(actor, memberId);
  if (!isPendingStatus(m.status)) throw new Invalid(["not_pending"]);
  if (!APPROVE_ROLES.includes(orgRole)) throw new Invalid(["bad_role"]);
  await db.system.members.update(m.id, { orgRole: orgRole, status: "active" });
  await audit.record(actor.memberId, "member.approve", "member", m.id, orgRole, nowMs);
  return { ok: true };
}

export async function adminSetRole(actor: Actor, memberId: number, orgRole: OrgRole, nowMs: number): Promise<{ ok: boolean }> {
  const m = await loadForAdmin(actor, memberId);
  if (!ALL_ROLES.includes(orgRole)) throw new Invalid(["bad_role"]);
  await guardLastAdmin(m.id, orgRole, m.status);
  await db.system.members.update(m.id, { orgRole: orgRole });
  await audit.record(actor.memberId, "member.role", "member", m.id, orgRole, nowMs);
  return { ok: true };
}

export async function adminDeactivate(actor: Actor, memberId: number, nowMs: number): Promise<{ ok: boolean }> {
  const m = await loadForAdmin(actor, memberId);
  if (isDeactivatedStatus(m.status)) throw new Invalid(["already_deactivated"]);
  await guardLastAdmin(m.id, m.orgRole, "deactivated");
  await db.system.members.update(m.id, { status: "deactivated" });
  await audit.record(actor.memberId, "member.deactivate", "member", m.id, "", nowMs);
  return { ok: true };
}

export async function adminReactivate(actor: Actor, memberId: number, nowMs: number): Promise<{ ok: boolean }> {
  const m = await loadForAdmin(actor, memberId);
  if (!isDeactivatedStatus(m.status)) throw new Invalid(["not_deactivated"]);
  await db.system.members.update(m.id, { status: "active" });
  await audit.record(actor.memberId, "member.reactivate", "member", m.id, "", nowMs);
  return { ok: true };
}

// ---- "View as" (docs/SPEC.md 6.7). home is the account's own member; accounts.memberId never changes. ----

export async function startActingAs(home: Actor, targetMemberId: number, nowMs: number): Promise<{ ok: boolean }> {
  const target = await db.system.members.get(targetMemberId);
  if (!target) throw new NotFound("member");
  if (!can(home, "demo.act_as", demoSubject(target.isDemo))) throw new Forbidden("demo.act_as");
  const account = await db.system.accounts.get({ memberId: home.memberId });
  if (!account) throw new NotFound("account");
  await db.system.accounts.update(account.id, { actingAsMemberId: target.id });
  await audit.record(home.memberId, "member.act_as", "member", target.id, target.displayName, nowMs);
  return { ok: true };
}

export async function stopActingAs(home: Actor, nowMs: number): Promise<{ ok: boolean }> {
  const account = await db.system.accounts.get({ memberId: home.memberId });
  if (!account) throw new NotFound("account");
  const was = account.actingAsMemberId;
  if (was === null) return { ok: true };
  await db.system.accounts.update(account.id, { actingAsMemberId: null });
  await audit.record(home.memberId, "member.act_as_stop", "member", was, "", nowMs);
  return { ok: true };
}
