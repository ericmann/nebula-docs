// The document aggregate (docs/SPEC.md 6.2 "Loading facts", "Library", "Locks"). Every function loads the facts once
// with factsFor and passes them to can. A reader without access gets NotFound, never Forbidden.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { bodyKeyFor, emptyBody, orderDocs, type LibraryDoc } from "../lib/library";
import { lockState, mayAcquire } from "../lib/locks";
import { daysLeft, purgeDue } from "../lib/trash";
import * as audit from "./audit";
import { can, capsFor, docSubject, effectiveRole, folderSubject, isDeactivatedStatus, orgSubject, roleLabel } from "../lib/policy";
import { validatePageSetup } from "../lib/pagesetup";
import type { Access, Actor, Caps, DocFacts, DocRole, DocSetup, GrantRole, LockView } from "../lib/types";
import { validateFooterKind, validateHeaderText, validatePaper, validateTitle } from "../lib/validate";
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
  action:
    | "doc.read"
    | "doc.edit"
    | "doc.trash"
    | "doc.share"
    | "doc.history"
    | "doc.comment"
    | "doc.restore_trash"
    | "doc.delete"
    | "doc.transfer"
    | "lock.break",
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

// The page setup (docs/SPEC.md 6.5 "Page setup panel"): typed columns on the document row. It is not part of the
// body, so rev does not change; updatedAt does.
export async function saveSetup(actor: Actor, id: number, setup: DocSetup, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.edit", nowMs);
  const page = setup.page;
  const codes: string[] = [];
  for (const c of validatePaper(page.paper, page.orientation)) codes.push(c);
  const margins = [page.marginTopMil, page.marginBottomMil, page.marginLeftMil, page.marginRightMil];
  let whole = true;
  for (const m of margins) {
    if (!Number.isInteger(m)) whole = false;
  }
  if (!whole) codes.push("bad_margin");
  for (const c of validatePageSetup(page, config.page.marginMinMil, config.page.textMinMil)) codes.push(c);
  for (const c of validateHeaderText(setup.headerText, config.limits.headerMax)) codes.push(c);
  for (const c of validateFooterKind(setup.footerKind)) codes.push(c);
  if (codes.length > 0) throw new Invalid(codes);
  await db.system.documents.update(loaded.row.id, {
    paper: page.paper,
    orientation: page.orientation,
    marginTopMil: page.marginTopMil,
    marginBottomMil: page.marginBottomMil,
    marginLeftMil: page.marginLeftMil,
    marginRightMil: page.marginRightMil,
    headerText: setup.headerText.trim(),
    footerKind: setup.footerKind,
    firstPageDifferent: setup.firstPageDifferent,
    updatedAt: Math.floor(nowMs / 1000),
  });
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

// ---- The advisory editing lock (docs/SPEC.md 6.2 "Locks", 6.4 "Lock"). lockAt is epoch seconds. ----

// The lock as the actor sees it; the holder's name only while the lock is live.
async function lockView(actor: Actor, lockMemberId: number | null, lockAt: number, nowMs: number): Promise<LockView> {
  const state = lockState(nowMs, lockMemberId, lockAt, actor.memberId, config.lock.ttlMs);
  let holderName = "";
  if (lockMemberId !== null) {
    if (state === "mine" || state === "held") holderName = await memberName(lockMemberId);
  }
  return { state: state, holderName: holderName };
}

// Takes the lock when it is free, the actor's, or expired. Held by someone else: nothing changes and the view says
// so; this is not an error, and reading is never blocked.
export async function acquireLock(actor: Actor, id: number, nowMs: number): Promise<LockView> {
  const loaded = await loadFor(actor, id, "doc.edit", nowMs);
  const row = loaded.row;
  const state = lockState(nowMs, row.lockMemberId, row.lockAt, actor.memberId, config.lock.ttlMs);
  if (!mayAcquire(state, false)) return await lockView(actor, row.lockMemberId, row.lockAt, nowMs);
  const nowSec = Math.floor(nowMs / 1000);
  await db.system.documents.update(row.id, { lockMemberId: actor.memberId, lockAt: nowSec });
  return await lockView(actor, actor.memberId, nowSec, nowMs);
}

// Refreshes lockAt only while the lock is the actor's and live (and the actor may still edit); otherwise returns the
// current view unchanged.
export async function heartbeat(actor: Actor, id: number, nowMs: number): Promise<LockView> {
  const loaded = await loadFor(actor, id, "doc.read", nowMs);
  const row = loaded.row;
  const state = lockState(nowMs, row.lockMemberId, row.lockAt, actor.memberId, config.lock.ttlMs);
  if (state === "mine" && can(actor, "doc.edit", docSubject(loaded.facts))) {
    const nowSec = Math.floor(nowMs / 1000);
    await db.system.documents.update(row.id, { lockAt: nowSec });
    return await lockView(actor, row.lockMemberId, nowSec, nowMs);
  }
  return await lockView(actor, row.lockMemberId, row.lockAt, nowMs);
}

// Clears the lock only when the actor holds it (live or expired); anyone else's lock is left alone.
export async function releaseLock(actor: Actor, id: number, nowMs: number): Promise<LockView> {
  const loaded = await loadFor(actor, id, "doc.read", nowMs);
  const row = loaded.row;
  if (row.lockMemberId !== null && row.lockMemberId === actor.memberId) {
    await db.system.documents.update(row.id, { lockMemberId: null });
    return await lockView(actor, null, row.lockAt, nowMs);
  }
  return await lockView(actor, row.lockMemberId, row.lockAt, nowMs);
}

// The owner takes the lock whatever its state, and an audit row names the previous holder.
export async function breakLock(actor: Actor, id: number, nowMs: number): Promise<LockView> {
  const loaded = await loadFor(actor, id, "lock.break", nowMs);
  const row = loaded.row;
  let previous = "";
  if (row.lockMemberId !== null) previous = await memberName(row.lockMemberId);
  const nowSec = Math.floor(nowMs / 1000);
  await db.system.documents.update(row.id, { lockMemberId: actor.memberId, lockAt: nowSec });
  await audit.record(actor.memberId, "lock.break", "doc", row.id, previous, nowMs);
  return await lockView(actor, actor.memberId, nowSec, nowMs);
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

// ---- Library lists (docs/SPEC.md 6.2 "Library", 6.3). ----

export type ListRow = {
  id: number;
  title: string;
  location: string;
  ownerName: string;
  access: string;
  role: DocRole;
  openThreads: number;
  updatedAt: number;
  starred: boolean;
  daysLeft: number;
};

export type ListPage = { rows: ListRow[]; page: number; pages: number; total: number };

type ListContext = {
  folders: FolderRow[];
  folderGrants: Map<number, GrantRole>;
  docGrants: Map<number, GrantRole>;
  starred: Set<number>;
};

async function listContext(actor: Actor): Promise<ListContext> {
  const folders = await allFolders();
  const folderGrants = await folderGrantMap(actor.memberId);
  const docGrants = new Map<number, GrantRole>();
  const grants = await db.system.grants.list({ where: { targetKind: "doc", memberId: actor.memberId } });
  for (const g of grants) docGrants.set(g.targetId, g.role);
  const starred = new Set<number>();
  const stars = await db.system.stars.list({ where: { memberId: actor.memberId } });
  for (const st of stars) starred.add(st.documentId);
  return { folders: folders, folderGrants: folderGrants, docGrants: docGrants, starred: starred };
}

function folderPath(folders: FolderRow[], folderId: number | null): string {
  if (folderId === null) return "Home";
  const names: string[] = [];
  let current: number | null = folderId;
  for (let guard = 0; guard <= folders.length; guard++) {
    if (current === null) break;
    let found: FolderRow | null = null;
    for (const f of folders) {
      if (f.id === current) found = f;
    }
    if (found === null) break;
    names.push(found.name);
    current = found.parentId;
  }
  const ordered: string[] = [];
  for (let i = names.length - 1; i >= 0; i--) ordered.push(names[i] as string);
  return ordered.join(" / ");
}

// Readable, untrashed (unless trash) rows as LibraryDoc, with the actor's role.
function readable(actor: Actor, ctx: ListContext, rows: DocRow[], nowMs: number, trash: boolean): LibraryDoc[] {
  const out: LibraryDoc[] = [];
  for (const row of rows) {
    if (isGone(row, nowMs)) continue;
    if (trash) {
      if (row.trashedAt === null) continue;
      if (row.ownerId !== actor.memberId) continue;
    } else {
      if (row.trashedAt !== null) continue;
    }
    let grant: GrantRole | null = null;
    const g = ctx.docGrants.get(row.id);
    if (g !== undefined) grant = g;
    const facts = factsFromRow(row, grant, ctx.folders, ctx.folderGrants);
    let role: DocRole | null = null;
    if (trash) {
      role = "owner";
    } else {
      if (!can(actor, "doc.read", docSubject(facts))) continue;
      role = effectiveRole(actor, facts);
    }
    if (role === null) continue;
    let location = "Shared with me";
    if (row.ownerId === actor.memberId) location = folderPath(ctx.folders, row.folderId);
    out.push({
      id: row.id,
      title: row.title,
      updatedAt: row.updatedAt,
      ownerId: row.ownerId,
      ownerName: "",
      folderId: row.folderId,
      location: location,
      role: role,
      openThreads: 0,
      starred: ctx.starred.has(row.id),
      trashedAt: row.trashedAt,
      sizeBytes: row.sizeBytes,
    });
  }
  return out;
}

// Owner names and open thread counts for one page of rows: two `in` queries, no per-row queries.
async function decorate(actor: Actor, docs: LibraryDoc[], nowMs: number): Promise<ListRow[]> {
  const ids: number[] = [];
  const ownerIds: number[] = [];
  for (const d of docs) {
    ids.push(d.id);
    if (!ownerIds.includes(d.ownerId)) ownerIds.push(d.ownerId);
  }
  const names = new Map<number, string>();
  const counts = new Map<number, number>();
  if (ids.length > 0) {
    const owners = await db.system.members.list({ where: { id: { in: ownerIds } } });
    for (const m of owners) names.set(m.id, m.displayName);
    const threads = await db.system.threads.list({ where: { documentId: { in: ids }, status: "open" } });
    for (const t of threads) {
      const c = counts.get(t.documentId);
      counts.set(t.documentId, (c === undefined ? 0 : c) + 1);
    }
  }
  const out: ListRow[] = [];
  for (const d of docs) {
    let ownerName = "";
    const n = names.get(d.ownerId);
    if (n !== undefined) ownerName = n;
    if (d.ownerId === actor.memberId) ownerName = "You";
    let open = 0;
    const c = counts.get(d.id);
    if (c !== undefined) open = c;
    let left = 0;
    if (d.trashedAt !== null) left = daysLeft(nowMs, d.trashedAt, config.trash.keepDays);
    out.push({
      id: d.id,
      title: d.title,
      location: d.location,
      ownerName: ownerName,
      access: roleLabel(d.role),
      role: d.role,
      openThreads: open,
      updatedAt: d.updatedAt,
      starred: d.starred,
      daysLeft: left,
    });
  }
  return out;
}

async function pageOf(actor: Actor, docs: LibraryDoc[], page: number, nowMs: number): Promise<ListPage> {
  const size = config.limits.pageSize;
  const total = docs.length;
  const pages = Math.max(1, Math.ceil(total / size));
  let p = Math.floor(page);
  if (p < 1) p = 1;
  const slice = docs.slice((p - 1) * size, p * size);
  return { rows: await decorate(actor, slice, nowMs), page: p, pages: pages, total: total };
}

async function rowsByIds(ids: number[]): Promise<DocRow[]> {
  if (ids.length === 0) {
    const none: DocRow[] = [];
    return none;
  }
  return await db.system.documents.list({ where: { id: { in: ids } } });
}

// Documents the actor owns or has opened, newest edit first (PLAN.md Decisions, open question 9).
export async function listHome(actor: Actor, page: number, nowMs: number): Promise<ListPage> {
  const ctx = await listContext(actor);
  const owned = await db.system.documents.list({ where: { ownerId: actor.memberId, trashedAt: null } });
  const opens = await db.system.opens.list({ where: { memberId: actor.memberId } });
  const openedIds: number[] = [];
  for (const o of opens) openedIds.push(o.documentId);
  const opened = await rowsByIds(openedIds);
  const all: DocRow[] = [];
  const seen = new Set<number>();
  for (const r of owned) {
    seen.add(r.id);
    all.push(r);
  }
  for (const r of opened) {
    if (!seen.has(r.id)) all.push(r);
  }
  return await pageOf(actor, orderDocs(readable(actor, ctx, all, nowMs, false), "edited"), page, nowMs);
}

// The five most recently opened readable documents, most recent first.
export async function listRecent(actor: Actor, nowMs: number): Promise<ListRow[]> {
  const ctx = await listContext(actor);
  const opens = await db.system.opens.list({ where: { memberId: actor.memberId }, orderBy: { openedAt: "desc", id: "desc" } });
  const ids: number[] = [];
  for (const o of opens) ids.push(o.documentId);
  const rows = await rowsByIds(ids);
  const docs = readable(actor, ctx, rows, nowMs, false);
  const ordered: LibraryDoc[] = [];
  for (const id of ids) {
    for (const d of docs) {
      if (d.id === id && ordered.length < 5) ordered.push(d);
    }
  }
  return await decorate(actor, ordered, nowMs);
}

// Readable documents directly in a readable folder. The page checks the folder first (folders.get).
export async function listFolder(actor: Actor, folderId: number, page: number, nowMs: number): Promise<ListPage> {
  const ctx = await listContext(actor);
  const rows = await db.system.documents.list({ where: { folderId: folderId, trashedAt: null } });
  return await pageOf(actor, orderDocs(readable(actor, ctx, rows, nowMs, false), "title"), page, nowMs);
}

// Readable documents the actor does not own: through a named grant, a folder grant, or the company-wide level
// (never for a guest; can() decides). Every candidate passes can(doc.read).
export async function listShared(actor: Actor, page: number, nowMs: number): Promise<ListPage> {
  const ctx = await listContext(actor);
  const rows = await db.system.documents.list({ where: { ownerId: { ne: actor.memberId }, trashedAt: null } });
  return await pageOf(actor, orderDocs(readable(actor, ctx, rows, nowMs, false), "edited"), page, nowMs);
}

export async function listStarred(actor: Actor, page: number, nowMs: number): Promise<ListPage> {
  const ctx = await listContext(actor);
  const ids: number[] = [];
  for (const id of ctx.starred) ids.push(id);
  const rows = await rowsByIds(ids);
  return await pageOf(actor, orderDocs(readable(actor, ctx, rows, nowMs, false), "edited"), page, nowMs);
}

// The actor's own trashed documents, with daysLeft; purge-due ones are gone.
export async function listTrash(actor: Actor, page: number, nowMs: number): Promise<ListPage> {
  const ctx = await listContext(actor);
  const rows = await db.system.documents.list({ where: { ownerId: actor.memberId } });
  return await pageOf(actor, orderDocs(readable(actor, ctx, rows, nowMs, true), "edited"), page, nowMs);
}

// How many readable documents the actor does not own, and how many of their own are in the trash (the rail).
export async function railCounts(actor: Actor, nowMs: number): Promise<{ shared: number; trash: number }> {
  const ctx = await listContext(actor);
  const others = await db.system.documents.list({ where: { ownerId: { ne: actor.memberId }, trashedAt: null } });
  const mine = await db.system.documents.list({ where: { ownerId: actor.memberId } });
  return { shared: readable(actor, ctx, others, nowMs, false).length, trash: readable(actor, ctx, mine, nowMs, true).length };
}

// ---- Admin recovery list (docs/SPEC.md 6.2 "Admin"). Titles, owners, sizes and trash state; never a body. ----

export type AdminDocRow = {
  id: number;
  title: string;
  ownerName: string;
  sizeBytes: number;
  updatedAt: number;
  trashedAt: number | null;
  daysLeft: number;
};

export type AdminDocLists = { orphaned: AdminDocRow[]; trashed: AdminDocRow[] };

// doc.list_meta depends on no role on a document, only on the actor (an organization admin), so a neutral record
// stands in for the document.
function listMetaSubjectFacts(): DocFacts {
  const facts: DocFacts = { ownerId: 0, generalAccess: "none", docGrant: null, folderGrants: [], trashed: false };
  return facts;
}

// Documents owned by a deactivated member (untrashed, newest edit first, then id descending), and trashed documents
// (soonest purge first: trashedAt ascending, then id) with daysLeft. One audit row per call (rule 15).
export async function adminListDocuments(actor: Actor, nowMs: number): Promise<AdminDocLists> {
  if (!can(actor, "doc.list_meta", docSubject(listMetaSubjectFacts()))) throw new Forbidden("doc.list_meta");
  const members = await db.system.members.list({ orderBy: { id: "asc" } });
  const names = new Map<number, string>();
  const departed = new Set<number>();
  for (const m of members) {
    names.set(m.id, m.displayName);
    if (isDeactivatedStatus(m.status)) departed.add(m.id);
  }
  const rows: DocRow[] = await db.system.documents.list({ orderBy: { id: "asc" } });
  const orphaned: AdminDocRow[] = [];
  const trashed: AdminDocRow[] = [];
  for (const row of rows) {
    if (isGone(row, nowMs)) continue;
    let ownerName = "";
    const known = names.get(row.ownerId);
    if (known !== undefined) ownerName = known;
    let left = 0;
    if (row.trashedAt !== null) left = daysLeft(nowMs, row.trashedAt, config.trash.keepDays);
    const item: AdminDocRow = {
      id: row.id,
      title: row.title,
      ownerName: ownerName,
      sizeBytes: row.sizeBytes,
      updatedAt: row.updatedAt,
      trashedAt: row.trashedAt,
      daysLeft: left,
    };
    if (row.trashedAt !== null) {
      trashed.push(item);
    } else if (departed.has(row.ownerId)) {
      orphaned.push(item);
    }
  }
  orphaned.sort(byEditedDesc);
  trashed.sort(byTrashedAsc);
  await audit.record(actor.memberId, "admin.list_documents", "org", 0, String(orphaned.length) + " orphaned, " + String(trashed.length) + " trashed", nowMs);
  return { orphaned: orphaned, trashed: trashed };
}

function byEditedDesc(a: AdminDocRow, b: AdminDocRow): number {
  if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
  return b.id - a.id;
}

function byTrashedAsc(a: AdminDocRow, b: AdminDocRow): number {
  let x = 0;
  let y = 0;
  if (a.trashedAt !== null) x = a.trashedAt;
  if (b.trashedAt !== null) y = b.trashedAt;
  if (x !== y) return x - y;
  return a.id - b.id;
}
