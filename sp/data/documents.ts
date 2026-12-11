// The document aggregate (docs/SPEC.md 6.2 "Loading facts", "Library", "Locks"). Every function loads the facts once
// with factsFor and passes them to can. A reader without access gets NotFound, never Forbidden.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { bodyKeyFor, emptyBody } from "../lib/library";
import { purgeDue } from "../lib/trash";
import * as audit from "./audit";
import { can, capsFor, docSubject, folderSubject, orgSubject } from "../lib/policy";
import type { Access, Actor, Caps, DocFacts, GrantRole } from "../lib/types";
import { validateTitle } from "../lib/validate";
import { allFolders, folderGrantMap, grantsAlong, type Crumb, type FolderRow } from "./folders";

export type DocRow = {
  id: number;
  title: string;
  folderId: number | null;
  ownerId: number;
  generalAccess: Access;
  rev: number;
  bodyKey: string;
  schemaVersion: number;
  sizeBytes: number;
  wordCount: number;
  paper: "letter" | "a4";
  orientation: "portrait" | "landscape";
  marginTopMil: number;
  marginBottomMil: number;
  marginLeftMil: number;
  marginRightMil: number;
  headerText: string;
  footerKind: "number_center" | "x_of_y_right" | "none";
  firstPageDifferent: boolean;
  lockMemberId: number | null;
  lockAt: number;
  lastEditedBy: number;
  lastSnapshotAt: number;
  isTemplate: boolean;
  updatedAt: number;
  createdAt: number;
  trashedAt: number | null;
  isDemo: boolean;
};

export type Loaded = { facts: DocFacts; row: DocRow };

export type DocMeta = {
  id: number;
  title: string;
  folderId: number | null;
  crumbs: Crumb[];
  ownerId: number;
  ownerName: string;
  rev: number;
  caps: Caps;
  trashed: boolean;
};

const UNTITLED = "Untitled document";

export async function getRow(id: number): Promise<DocRow | null> {
  const r = await db.system.documents.get(id);
  if (!r) return null;
  return r;
}

// The actor's own grant on a document, or null.
export async function docGrantFor(memberId: number, documentId: number): Promise<GrantRole | null> {
  const g = await db.system.grants.get({ targetKind: "doc", targetId: documentId, memberId: memberId });
  if (!g) return null;
  return g.role;
}

// DocFacts from a row, given the folder rows and the actor's folder grants (so lists can load those once).
export function factsFromRow(row: DocRow, docGrant: GrantRole | null, folders: FolderRow[], folderGrants: Map<number, GrantRole>): DocFacts {
  let along: GrantRole[] = [];
  if (row.folderId !== null) along = grantsAlong(folders, folderGrants, row.folderId);
  return { ownerId: row.ownerId, generalAccess: row.generalAccess, docGrant: docGrant, folderGrants: along, trashed: row.trashedAt !== null };
}

// A trashed document past config.trash.keepDays is gone on every read, whether or not the cron has run.
export function isGone(row: DocRow, nowMs: number): boolean {
  if (row.trashedAt === null) return false;
  return purgeDue(nowMs, row.trashedAt, config.trash.keepDays);
}

export async function factsFor(actor: Actor, id: number, nowMs: number): Promise<Loaded> {
  const row = await getRow(id);
  if (row === null) throw new NotFound("document");
  if (isGone(row, nowMs)) throw new NotFound("document");
  const docGrant = await docGrantFor(actor.memberId, id);
  let folders: FolderRow[] = [];
  let grants = new Map<number, GrantRole>();
  if (row.folderId !== null) {
    folders = await allFolders();
    grants = await folderGrantMap(actor.memberId);
  }
  return { facts: factsFromRow(row, docGrant, folders, grants), row: row };
}

// Loads and checks one action; a reader who cannot read is NotFound, any other refusal Forbidden.
export async function loadFor(
  actor: Actor,
  id: number,
  action: "doc.read" | "doc.edit" | "doc.trash" | "doc.share" | "doc.history" | "doc.comment" | "doc.restore_trash" | "doc.delete" | "doc.transfer",
  nowMs: number,
): Promise<Loaded> {
  const loaded = await factsFor(actor, id, nowMs);
  const subject = docSubject(loaded.facts);
  if (!can(actor, "doc.read", subject)) {
    if (!can(actor, action, subject)) throw new NotFound("document");
  }
  if (!can(actor, action, subject)) throw new Forbidden(action);
  return loaded;
}

async function requireManagedFolder(actor: Actor, folderId: number): Promise<void> {
  const folders = await allFolders();
  let target: FolderRow | null = null;
  for (const f of folders) {
    if (f.id === folderId) target = f;
  }
  if (target === null) throw new NotFound("folder");
  if (target.trashedAt !== null) throw new NotFound("folder");
  const grants = await folderGrantMap(actor.memberId);
  const subject = folderSubject(target.ownerId, grantsAlong(folders, grants, target.id));
  if (!can(actor, "folder.read", subject)) throw new NotFound("folder");
  if (!can(actor, "folder.manage", subject)) throw new Forbidden("folder.manage");
}

function cleanTitle(title: string): string {
  const t = title.trim();
  if (t.length === 0) return UNTITLED;
  const codes = validateTitle(t, config.limits.titleMax);
  if (codes.length > 0) throw new Invalid(codes);
  return t;
}

// A new document: the document defaults (schema defaults read config.docDefaults), the org's default access,
// rev 1 and one empty body chunk.
export async function create(actor: Actor, title: string, folderId: number | null, nowMs: number): Promise<{ id: number }> {
  if (!can(actor, "doc.create", orgSubject())) throw new Forbidden("doc.create");
  if (folderId !== null) await requireManagedFolder(actor, folderId);
  const clean = cleanTitle(title);
  const orgs = await db.system.org.list({ orderBy: { id: "asc" }, limit: 1 });
  const org = orgs[0];
  let access: Access = "none";
  if (org) access = org.defaultGeneralAccess;
  const nowSec = Math.floor(nowMs / 1000);
  const body = emptyBody(config.body.schemaVersion);
  const row = await db.system.documents.create({
    title: clean,
    folderId: folderId,
    ownerId: actor.memberId,
    generalAccess: access,
    rev: 1,
    schemaVersion: config.body.schemaVersion,
    sizeBytes: body.length,
    wordCount: 0,
    headerText: "",
    lastEditedBy: actor.memberId,
    updatedAt: nowSec,
    createdAt: nowSec,
    isDemo: false,
  });
  const key = bodyKeyFor(row.id, 1);
  await db.system.bodyChunks.create({ bodyKey: key, seq: 0, body: body });
  await db.system.documents.update(row.id, { bodyKey: key });
  return { id: row.id };
}

export async function rename(actor: Actor, id: number, title: string, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.edit", nowMs);
  const clean = cleanTitle(title);
  await db.system.documents.update(loaded.row.id, { title: clean, updatedAt: Math.floor(nowMs / 1000) });
  return { ok: true };
}

export async function move(actor: Actor, id: number, folderId: number | null, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.trash", nowMs);
  if (folderId !== null) await requireManagedFolder(actor, folderId);
  await db.system.documents.update(loaded.row.id, { folderId: folderId, updatedAt: Math.floor(nowMs / 1000) });
  return { ok: true };
}

export async function memberName(id: number): Promise<string> {
  const m = await db.system.members.get(id);
  if (!m) return "";
  return m.displayName;
}

// Title, breadcrumb, owner, rev and capabilities for the document shell.
export async function meta(actor: Actor, id: number, nowMs: number): Promise<DocMeta> {
  const loaded = await factsFor(actor, id, nowMs);
  if (!can(actor, "doc.read", docSubject(loaded.facts))) throw new NotFound("document");
  const row = loaded.row;
  const crumbs: Crumb[] = [];
  if (row.folderId !== null) {
    const folders = await allFolders();
    const grants = await folderGrantMap(actor.memberId);
    let current: number | null = row.folderId;
    const chain: FolderRow[] = [];
    for (let guard = 0; guard <= folders.length; guard++) {
      if (current === null) break;
      let found: FolderRow | null = null;
      for (const f of folders) {
        if (f.id === current) found = f;
      }
      if (found === null) break;
      chain.push(found);
      current = found.parentId;
    }
    const target = chain[0];
    if (target) {
      const subject = folderSubject(target.ownerId, grantsAlong(folders, grants, target.id));
      if (can(actor, "folder.read", subject)) {
        for (let i = chain.length - 1; i >= 0; i--) {
          const f = chain[i] as FolderRow;
          crumbs.push({ id: f.id, name: f.name });
        }
      }
    }
  }
  return {
    id: row.id,
    title: row.title,
    folderId: row.folderId,
    crumbs: crumbs,
    ownerId: row.ownerId,
    ownerName: await memberName(row.ownerId),
    rev: row.rev,
    caps: capsFor(actor, loaded.facts),
    trashed: row.trashedAt !== null,
  };
}

// ---- Trash, restore, delete forever (docs/SPEC.md 6.2 "Library"). ----

export async function trash(actor: Actor, id: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.trash", nowMs);
  if (loaded.row.trashedAt !== null) return { ok: true };
  await db.system.documents.update(loaded.row.id, { trashedAt: Math.floor(nowMs / 1000), lockMemberId: null });
  return { ok: true };
}

// The owner or an organization admin; an admin restoring someone else's document writes an audit row. A document
// whose folder is in the trash comes back to the top level.
export async function restoreFromTrash(actor: Actor, id: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.restore_trash", nowMs);
  const row = loaded.row;
  if (row.trashedAt === null) return { ok: true };
  let folderId = row.folderId;
  if (folderId !== null) {
    const folder = await db.system.folders.get(folderId);
    if (!folder) folderId = null;
    if (folder && folder.trashedAt !== null) folderId = null;
  }
  await db.system.documents.update(row.id, { trashedAt: null, folderId: folderId });
  if (row.ownerId !== actor.memberId) await audit.record(actor.memberId, "doc.restore_trash", "doc", row.id, row.title, nowMs);
  return { ok: true };
}

async function deleteChunks(bodyKey: string): Promise<void> {
  if (bodyKey === "") return;
  const chunks = await db.system.bodyChunks.list({ where: { bodyKey: bodyKey } });
  for (const c of chunks) await db.system.bodyChunks.delete(c.id);
}

// Removes the row and everything that hangs off it, one write at a time (rule 10). Image files in the bucket cannot
// be deleted from server code (docs/spikes/README.md, spike 3); their rows go, so nothing can read them again.
export async function removeEverything(row: DocRow): Promise<void> {
  await deleteChunks(row.bodyKey);
  const snaps = await db.system.snapshots.list({ where: { documentId: row.id } });
  for (const s of snaps) {
    if (s.bodyKey !== row.bodyKey) await deleteChunks(s.bodyKey);
    await db.system.snapshots.delete(s.id);
  }
  const grants = await db.system.grants.list({ where: { targetKind: "doc", targetId: row.id } });
  for (const g of grants) await db.system.grants.delete(g.id);
  const threads = await db.system.threads.list({ where: { documentId: row.id } });
  for (const t of threads) {
    const comments = await db.system.comments.list({ where: { threadId: t.id } });
    for (const c of comments) await db.system.comments.delete(c.id);
    await db.system.threads.delete(t.id);
  }
  const stars = await db.system.stars.list({ where: { documentId: row.id } });
  for (const s of stars) await db.system.stars.delete(s.id);
  const opens = await db.system.opens.list({ where: { documentId: row.id } });
  for (const o of opens) await db.system.opens.delete(o.id);
  const images = await db.system.images.list({ where: { documentId: row.id } });
  for (const i of images) await db.system.images.delete(i.id);
  const notes = await db.system.notifications.list({ where: { documentId: row.id } });
  for (const n of notes) await db.system.notifications.delete(n.id);
  await db.system.documents.delete(row.id);
}

export async function deleteForever(actor: Actor, id: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.delete", nowMs);
  if (loaded.row.trashedAt === null) throw new Invalid(["not_trashed"]);
  await removeEverything(loaded.row);
  return { ok: true };
}
