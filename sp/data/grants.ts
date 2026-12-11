// Sharing (docs/SPEC.md 6.2 "Sharing"): named grants on documents and folders, and a document's organization-wide
// access. Guests are unaffected by general access because effectiveRole says so; nothing here special-cases them.
import { db } from "spacepress/server";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { ancestors } from "../lib/folders";
import { can, effectiveRole, folderSubject, isActive, orgRoleLabel, roleLabel, roleRank } from "../lib/policy";
import type { Access, Actor, DocRole, GrantRole, MemberStatus, OrgRole } from "../lib/types";
import * as audit from "./audit";
import { loadFor } from "./documents";
import { allFolders, folderGrantMap, grantsAlong, nodesOf, type FolderRow } from "./folders";
import { notify } from "./notifications";

export type TargetKind = "doc" | "folder";

const GRANT_ROLES: GrantRole[] = ["viewer", "commenter", "editor"];
const ACCESS_LEVELS: Access[] = ["none", "viewer", "commenter", "editor"];

type Target = { kind: TargetKind; id: number; ownerId: number; title: string };

function checkKind(targetKind: string): TargetKind {
  if (targetKind === "doc") return "doc";
  if (targetKind === "folder") return "folder";
  throw new Invalid(["bad_target"]);
}

// The target, after doc.share or folder.share. Unreadable or missing is NotFound; readable but not shareable is Forbidden.
async function loadShareable(actor: Actor, kind: TargetKind, id: number, nowMs: number): Promise<Target> {
  if (kind === "doc") {
    const loaded = await loadFor(actor, id, "doc.share", nowMs);
    return { kind: kind, id: loaded.row.id, ownerId: loaded.row.ownerId, title: loaded.row.title };
  }
  const rows = await allFolders();
  let row: FolderRow | null = null;
  for (const r of rows) {
    if (r.id === id) row = r;
  }
  if (row === null) throw new NotFound("folder");
  if (row.trashedAt !== null) throw new NotFound("folder");
  const grants = await folderGrantMap(actor.memberId);
  const subject = folderSubject(row.ownerId, grantsAlong(rows, grants, row.id));
  if (!can(actor, "folder.read", subject)) throw new NotFound("folder");
  if (!can(actor, "folder.share", subject)) throw new Forbidden("folder.share");
  return { kind: kind, id: row.id, ownerId: row.ownerId, title: row.name };
}

// Gives memberId the role on a document or folder: creates the grant, or changes its role. The member must be active
// and must not be the owner. One audit row and one `shared` notification.
export async function shareSet(
  actor: Actor,
  targetKind: TargetKind,
  targetId: number,
  memberId: number,
  role: GrantRole,
  nowMs: number,
): Promise<{ ok: boolean }> {
  const kind = checkKind(targetKind);
  if (!GRANT_ROLES.includes(role)) throw new Invalid(["bad_role"]);
  const target = await loadShareable(actor, kind, targetId, nowMs);
  const m = await db.system.members.get(memberId);
  if (!m) throw new Invalid(["not_active"]);
  if (!isActive({ memberId: m.id, orgRole: m.orgRole, status: m.status })) throw new Invalid(["not_active"]);
  if (m.id === target.ownerId) throw new Invalid(["is_owner"]);
  const nowSec = Math.floor(nowMs / 1000);
  const existing = await db.system.grants.get({ targetKind: kind, targetId: target.id, memberId: m.id });
  if (!existing) {
    await db.system.grants.create({ targetKind: kind, targetId: target.id, memberId: m.id, role: role, grantedBy: actor.memberId, createdAt: nowSec });
  } else if (existing.role !== role) {
    await db.system.grants.update(existing.id, { role: role, grantedBy: actor.memberId });
  }
  await audit.record(actor.memberId, kind + ".share", kind, target.id, "member " + String(m.id) + " " + role, nowMs);
  let documentId = 0;
  let folderId: number | null = null;
  if (kind === "doc") documentId = target.id;
  if (kind === "folder") folderId = target.id;
  await notify(
    actor,
    "shared",
    { documentId: documentId, folderId: folderId, threadId: null },
    { actorId: actor.memberId, ownerId: target.ownerId, editorIds: [], participantIds: [], threadAuthorId: 0, granteeId: m.id, newOwnerId: 0 },
    nowMs,
  );
  return { ok: true };
}

// Removes memberId's grant on a document or folder, with one audit row. No notification: SPEC defines no kind for a
// removal. Removing a grant that does not exist changes nothing and writes nothing.
export async function shareRemove(actor: Actor, targetKind: TargetKind, targetId: number, memberId: number, nowMs: number): Promise<{ ok: boolean }> {
  const kind = checkKind(targetKind);
  const target = await loadShareable(actor, kind, targetId, nowMs);
  const existing = await db.system.grants.get({ targetKind: kind, targetId: target.id, memberId: memberId });
  if (!existing) return { ok: true };
  await db.system.grants.delete(existing.id);
  await audit.record(actor.memberId, kind + ".unshare", kind, target.id, "member " + String(memberId) + " " + existing.role, nowMs);
  return { ok: true };
}

// Sets a document's organization-wide access, with one audit row.
export async function shareGeneralAccess(actor: Actor, documentId: number, access: Access, nowMs: number): Promise<{ ok: boolean }> {
  if (!ACCESS_LEVELS.includes(access)) throw new Invalid(["bad_access"]);
  const loaded = await loadFor(actor, documentId, "doc.share", nowMs);
  if (loaded.row.generalAccess !== access) await db.system.documents.update(loaded.row.id, { generalAccess: access });
  await audit.record(actor.memberId, "doc.general_access", "doc", loaded.row.id, access, nowMs);
  return { ok: true };
}

// Hands a document to newOwnerId (doc.transfer: the owner, or an admin; a trashed document too). The new owner must be
// active; any grant they held on the document goes. When the owner gives it away and stays active, they keep an
// editor grant; an admin's recovery transfer gives the previous owner nothing. One audit row, one `ownership` notification.
export async function transferOwnership(actor: Actor, documentId: number, newOwnerId: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, documentId, "doc.transfer", nowMs);
  const row = loaded.row;
  const m = await db.system.members.get(newOwnerId);
  if (!m) throw new Invalid(["not_active"]);
  if (!isActive({ memberId: m.id, orgRole: m.orgRole, status: m.status })) throw new Invalid(["not_active"]);
  if (m.id === row.ownerId) throw new Invalid(["is_owner"]);
  const previousOwnerId = row.ownerId;
  const nowSec = Math.floor(nowMs / 1000);
  await db.system.documents.update(row.id, { ownerId: m.id });
  const held = await db.system.grants.get({ targetKind: "doc", targetId: row.id, memberId: m.id });
  if (held) await db.system.grants.delete(held.id);
  if (actor.memberId === previousOwnerId) {
    const prev = await db.system.members.get(previousOwnerId);
    let keep = false;
    if (prev) keep = isActive({ memberId: prev.id, orgRole: prev.orgRole, status: prev.status });
    if (keep) {
      const own = await db.system.grants.get({ targetKind: "doc", targetId: row.id, memberId: previousOwnerId });
      if (!own) {
        await db.system.grants.create({ targetKind: "doc", targetId: row.id, memberId: previousOwnerId, role: "editor", grantedBy: actor.memberId, createdAt: nowSec });
      } else {
        await db.system.grants.update(own.id, { role: "editor", grantedBy: actor.memberId });
      }
    }
  }
  await audit.record(actor.memberId, "doc.transfer", "doc", row.id, "from " + String(previousOwnerId) + " to " + String(m.id), nowMs);
  await notify(
    actor,
    "ownership",
    { documentId: row.id, folderId: null, threadId: null },
    { actorId: actor.memberId, ownerId: previousOwnerId, editorIds: [], participantIds: [], threadAuthorId: 0, granteeId: 0, newOwnerId: m.id },
    nowMs,
  );
  return { ok: true };
}

export type AccessSource = "owner" | "direct" | "folder";

export type AccessRow = {
  memberId: number;
  name: string;
  orgRoleLabel: string;
  roleLabel: string;
  grantRole: GrantRole | null;
  source: AccessSource;
  from: string;
  editable: boolean;
};

type Person = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus };

type GrantRecord = { id: number; targetKind: TargetKind; targetId: number; memberId: number; role: GrantRole; grantedBy: number; createdAt: number };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Civil date from days since 1970-01-01 (H. Hinnant's algorithm), UTC like the runtime; no Date here (rule 3).
function civil(days: number): { y: number; m: number; d: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  let m = mp + 3;
  if (m > 12) m = m - 12;
  let y = yoe + era * 400;
  if (m <= 2) y = y + 1;
  return { y: y, m: m, d: d };
}

// "Dec 2", with the year when it is not this year.
function shortDate(atSec: number, nowMs: number): string {
  const c = civil(Math.floor(atSec / 86400));
  const t = civil(Math.floor(nowMs / 86400000));
  const label = (MONTHS[c.m - 1] as string) + " " + String(c.d);
  if (c.y === t.y) return label;
  return label + ", " + String(c.y);
}

async function peopleMap(): Promise<Map<number, Person>> {
  const rows = await db.system.members.list({ orderBy: { id: "asc" } });
  const map = new Map<number, Person>();
  for (const r of rows) map.set(r.id, { id: r.id, displayName: r.displayName, orgRole: r.orgRole, status: r.status });
  return map;
}

function personName(people: Map<number, Person>, id: number): string {
  const p = people.get(id);
  if (p === undefined) return "Someone";
  return p.displayName;
}

function addedBy(actor: Actor, people: Map<number, Person>, g: GrantRecord, nowMs: number): string {
  let who = personName(people, g.grantedBy);
  if (g.grantedBy === actor.memberId) who = "you";
  return "Added by " + who + ", " + shortDate(g.createdAt, nowMs);
}

// Name lower-cased with <, then member id: a total order.
function byName(a: AccessRow, b: AccessRow): number {
  const x = a.name.toLowerCase();
  const y = b.name.toLowerCase();
  if (x < y) return -1;
  if (y < x) return 1;
  return a.memberId - b.memberId;
}

function folderPath(rows: FolderRow[], id: number): string {
  const names: string[] = [];
  const chain: number[] = [];
  for (const a of ancestors(nodesOf(rows), id)) chain.push(a);
  for (let i = chain.length - 1; i >= 0; i--) {
    for (const r of rows) {
      if (r.id === chain[i]) names.push(r.name);
    }
  }
  for (const r of rows) {
    if (r.id === id) names.push(r.name);
  }
  return names.join(" / ");
}

// The label of a person's effective role on the document; a person it gives no role to falls back to the grant's own.
function labelFor(person: Person, ownerId: number, generalAccess: Access, docGrant: GrantRole | null, along: GrantRole[], fallback: GrantRole): string {
  const role: DocRole | null = effectiveRole(
    { memberId: person.id, orgRole: person.orgRole, status: person.status },
    { ownerId: ownerId, generalAccess: generalAccess, docGrant: docGrant, folderGrants: along, trashed: false },
  );
  if (role === null) return roleLabel(fallback);
  return roleLabel(role);
}

// A person's folder grants along the chain (nearest first), and the folder that gives the highest of them.
function alongFor(chain: number[], folderGrants: GrantRecord[], memberId: number): { roles: GrantRole[]; best: number | null } {
  const roles: GrantRole[] = [];
  let best: number | null = null;
  let bestRank = 0;
  for (const fid of chain) {
    for (const g of folderGrants) {
      if (g.memberId !== memberId) continue;
      if (g.targetId !== fid) continue;
      roles.push(g.role);
      const r = roleRank(g.role);
      if (r > bestRank) {
        bestRank = r;
        best = fid;
      }
    }
  }
  return { roles: roles, best: best };
}

// Who can reach a document and why (doc.share): the owner, then direct grants, then people whose access comes from an
// ancestor folder. Within each group, by name then member id.
export async function listAccess(actor: Actor, documentId: number, nowMs: number): Promise<AccessRow[]> {
  const loaded = await loadFor(actor, documentId, "doc.share", nowMs);
  const doc = loaded.row;
  const people = await peopleMap();
  const out: AccessRow[] = [];

  const owner = people.get(doc.ownerId);
  if (owner !== undefined) {
    out.push({
      memberId: owner.id,
      name: owner.displayName,
      orgRoleLabel: orgRoleLabel(owner.orgRole),
      roleLabel: roleLabel("owner"),
      grantRole: null,
      source: "owner",
      from: "Created the document",
      editable: false,
    });
  }

  // Folder grants along the document's folder chain, nearest first.
  let folders: FolderRow[] = [];
  const chain: number[] = [];
  const docFolderId = doc.folderId;
  if (docFolderId !== null) {
    folders = await allFolders();
    chain.push(docFolderId);
    for (const a of ancestors(nodesOf(folders), docFolderId)) chain.push(a);
  }
  let folderGrants: GrantRecord[] = [];
  if (chain.length > 0) folderGrants = await db.system.grants.list({ where: { targetKind: "folder", targetId: { in: chain } }, orderBy: { id: "asc" } });
  const docGrants: GrantRecord[] = await db.system.grants.list({ where: { targetKind: "doc", targetId: doc.id }, orderBy: { id: "asc" } });

  const direct: AccessRow[] = [];
  const seen = new Set<number>();
  seen.add(doc.ownerId);
  for (const g of docGrants) {
    if (seen.has(g.memberId)) continue;
    const p = people.get(g.memberId);
    if (p === undefined) continue;
    seen.add(p.id);
    direct.push({
      memberId: p.id,
      name: p.displayName,
      orgRoleLabel: orgRoleLabel(p.orgRole),
      roleLabel: labelFor(p, doc.ownerId, doc.generalAccess, g.role, alongFor(chain, folderGrants, p.id).roles, g.role),
      grantRole: g.role,
      source: "direct",
      from: addedBy(actor, people, g, nowMs),
      editable: true,
    });
  }
  direct.sort(byName);
  for (const r of direct) out.push(r);

  const viaFolder: AccessRow[] = [];
  for (const g of folderGrants) {
    if (seen.has(g.memberId)) continue;
    const p = people.get(g.memberId);
    if (p === undefined) continue;
    seen.add(p.id);
    const along = alongFor(chain, folderGrants, p.id);
    let fromId = g.targetId;
    if (along.best !== null) fromId = along.best;
    viaFolder.push({
      memberId: p.id,
      name: p.displayName,
      orgRoleLabel: orgRoleLabel(p.orgRole),
      roleLabel: labelFor(p, doc.ownerId, doc.generalAccess, null, along.roles, g.role),
      grantRole: null,
      source: "folder",
      from: "Folder \"" + folderPath(folders, fromId) + "\"",
      editable: false,
    });
  }
  viaFolder.sort(byName);
  for (const r of viaFolder) out.push(r);
  return out;
}

// A folder's direct grants (folder.share), by name then member id.
export async function listFolderAccess(actor: Actor, folderId: number, nowMs: number): Promise<AccessRow[]> {
  const target = await loadShareable(actor, "folder", folderId, nowMs);
  const people = await peopleMap();
  const grants: GrantRecord[] = await db.system.grants.list({ where: { targetKind: "folder", targetId: target.id }, orderBy: { id: "asc" } });
  const out: AccessRow[] = [];
  for (const g of grants) {
    const p = people.get(g.memberId);
    if (p === undefined) continue;
    out.push({
      memberId: p.id,
      name: p.displayName,
      orgRoleLabel: orgRoleLabel(p.orgRole),
      roleLabel: roleLabel(g.role),
      grantRole: g.role,
      source: "direct",
      from: addedBy(actor, people, g, nowMs),
      editable: true,
    });
  }
  out.sort(byName);
  return out;
}
