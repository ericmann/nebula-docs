// Sharing (docs/SPEC.md 6.2 "Sharing"): named grants on documents and folders, and a document's organization-wide
// access. Guests are unaffected by general access because effectiveRole says so; nothing here special-cases them.
import { db } from "spacepress/server";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { can, folderSubject, isActive } from "../lib/policy";
import type { Access, Actor, GrantRole } from "../lib/types";
import * as audit from "./audit";
import { loadFor } from "./documents";
import { allFolders, folderGrantMap, grantsAlong, type FolderRow } from "./folders";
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
