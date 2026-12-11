// Folders (docs/SPEC.md 6.2 "Library"). A folder the actor cannot read is NotFound, never Forbidden.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { ancestors, validateMove, type FolderNode } from "../lib/folders";
import { can, folderSubject, orgSubject, type Subject } from "../lib/policy";
import type { Actor, GrantRole } from "../lib/types";
import { validateFolderName } from "../lib/validate";

export type FolderRow = { id: number; name: string; parentId: number | null; ownerId: number; trashedAt: number | null; createdAt: number };
export type Crumb = { id: number; name: string };
export type FolderView = { id: number; name: string; parentId: number | null; ownerId: number; crumbs: Crumb[]; canManage: boolean };
export type FolderTreeItem = { id: number; name: string; depth: number };

export async function allFolders(): Promise<FolderRow[]> {
  const rows = await db.system.folders.list({ orderBy: { id: "asc" } });
  const out: FolderRow[] = [];
  for (const r of rows) out.push({ id: r.id, name: r.name, parentId: r.parentId, ownerId: r.ownerId, trashedAt: r.trashedAt, createdAt: r.createdAt });
  return out;
}

export function nodesOf(rows: FolderRow[]): FolderNode[] {
  const out: FolderNode[] = [];
  for (const r of rows) out.push({ id: r.id, parentId: r.parentId });
  return out;
}

// The actor's own grants on each folder: folder id -> role.
export async function folderGrantMap(memberId: number): Promise<Map<number, GrantRole>> {
  const rows = await db.system.grants.list({ where: { targetKind: "folder", memberId: memberId } });
  const map = new Map<number, GrantRole>();
  for (const g of rows) map.set(g.targetId, g.role);
  return map;
}

// The actor's grants on the folder itself and its ancestors, nearest first.
export function grantsAlong(rows: FolderRow[], grants: Map<number, GrantRole>, folderId: number): GrantRole[] {
  const out: GrantRole[] = [];
  const chain: number[] = [folderId];
  for (const a of ancestors(nodesOf(rows), folderId)) chain.push(a);
  for (const id of chain) {
    const g = grants.get(id);
    if (g !== undefined) out.push(g);
  }
  return out;
}

function findRow(rows: FolderRow[], id: number): FolderRow | null {
  for (const r of rows) {
    if (r.id === id) return r;
  }
  return null;
}

function subjectFor(rows: FolderRow[], grants: Map<number, GrantRole>, row: FolderRow): Subject {
  return folderSubject(row.ownerId, grantsAlong(rows, grants, row.id));
}

function crumbsFor(rows: FolderRow[], id: number): Crumb[] {
  const chain: number[] = [];
  for (const a of ancestors(nodesOf(rows), id)) chain.push(a);
  const out: Crumb[] = [];
  for (let i = chain.length - 1; i >= 0; i--) {
    const r = findRow(rows, chain[i] as number);
    if (r !== null) out.push({ id: r.id, name: r.name });
  }
  const self = findRow(rows, id);
  if (self !== null) out.push({ id: self.id, name: self.name });
  return out;
}

function byName(a: FolderRow, b: FolderRow): number {
  const x = a.name.toLowerCase();
  const y = b.name.toLowerCase();
  if (x < y) return -1;
  if (y < x) return 1;
  return a.id - b.id;
}

function checkName(name: string): string {
  const codes = validateFolderName(name, config.limits.titleMax);
  if (codes.length > 0) throw new Invalid(codes);
  return name.trim();
}

async function loadManaged(actor: Actor, id: number): Promise<{ rows: FolderRow[]; row: FolderRow }> {
  const rows = await allFolders();
  const row = findRow(rows, id);
  if (row === null) throw new NotFound("folder");
  if (row.trashedAt !== null) throw new NotFound("folder");
  const grants = await folderGrantMap(actor.memberId);
  const subject = subjectFor(rows, grants, row);
  if (!can(actor, "folder.read", subject)) throw new NotFound("folder");
  if (!can(actor, "folder.manage", subject)) throw new Forbidden("folder.manage");
  return { rows: rows, row: row };
}

export async function create(actor: Actor, name: string, parentId: number | null, nowMs: number): Promise<{ id: number }> {
  if (!can(actor, "folder.create", orgSubject())) throw new Forbidden("folder.create");
  const clean = checkName(name);
  const rows = await allFolders();
  if (parentId !== null) {
    const parent = findRow(rows, parentId);
    if (parent === null) throw new NotFound("folder");
    if (parent.trashedAt !== null) throw new NotFound("folder");
    const grants = await folderGrantMap(actor.memberId);
    const subject = subjectFor(rows, grants, parent);
    if (!can(actor, "folder.read", subject)) throw new NotFound("folder");
    if (!can(actor, "folder.manage", subject)) throw new Forbidden("folder.manage");
  }
  // A new folder is a leaf: check the depth it would have, as a move of a fresh id.
  const probe: FolderRow[] = rows.slice();
  probe.push({ id: 0, name: clean, parentId: null, ownerId: actor.memberId, trashedAt: null, createdAt: 0 });
  const codes = validateMove(nodesOf(probe), 0, parentId, config.folder.maxDepth);
  if (codes.length > 0) throw new Invalid(codes);
  const row = await db.system.folders.create({ name: clean, parentId: parentId, ownerId: actor.memberId, createdAt: Math.floor(nowMs / 1000), isDemo: false });
  return { id: row.id };
}

export async function rename(actor: Actor, id: number, name: string): Promise<{ ok: boolean }> {
  const loaded = await loadManaged(actor, id);
  const clean = checkName(name);
  await db.system.folders.update(loaded.row.id, { name: clean });
  return { ok: true };
}

export async function move(actor: Actor, id: number, parentId: number | null): Promise<{ ok: boolean }> {
  const loaded = await loadManaged(actor, id);
  if (parentId !== null) {
    const parent = findRow(loaded.rows, parentId);
    if (parent === null) throw new Invalid(["missing_parent"]);
    if (parent.trashedAt !== null) throw new Invalid(["missing_parent"]);
    const grants = await folderGrantMap(actor.memberId);
    if (!can(actor, "folder.manage", subjectFor(loaded.rows, grants, parent))) throw new Forbidden("folder.manage");
  }
  const codes = validateMove(nodesOf(loaded.rows), id, parentId, config.folder.maxDepth);
  if (codes.length > 0) throw new Invalid(codes);
  await db.system.folders.update(id, { parentId: parentId });
  return { ok: true };
}

// Ids of the folder and every folder below it.
function subtree(rows: FolderRow[], id: number): number[] {
  const out: number[] = [id];
  for (let i = 0; i < out.length; i++) {
    const current = out[i] as number;
    for (const r of rows) {
      if (r.parentId === current && !out.includes(r.id)) out.push(r.id);
    }
  }
  return out;
}

// Trashes the folder, every folder below it, and every document inside them.
export async function trash(actor: Actor, id: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadManaged(actor, id);
  const nowSec = Math.floor(nowMs / 1000);
  for (const fid of subtree(loaded.rows, id)) {
    const r = findRow(loaded.rows, fid);
    if (r !== null && r.trashedAt === null) await db.system.folders.update(fid, { trashedAt: nowSec });
    const docs = await db.system.documents.list({ where: { folderId: fid, trashedAt: null } });
    for (const d of docs) await db.system.documents.update(d.id, { trashedAt: nowSec });
  }
  return { ok: true };
}

export async function get(actor: Actor, id: number): Promise<FolderView> {
  const rows = await allFolders();
  const row = findRow(rows, id);
  if (row === null) throw new NotFound("folder");
  if (row.trashedAt !== null) throw new NotFound("folder");
  const grants = await folderGrantMap(actor.memberId);
  const subject = subjectFor(rows, grants, row);
  if (!can(actor, "folder.read", subject)) throw new NotFound("folder");
  return { id: row.id, name: row.name, parentId: row.parentId, ownerId: row.ownerId, crumbs: crumbsFor(rows, row.id), canManage: can(actor, "folder.manage", subject) };
}

// The actor's own untrashed folders as a tree, each level in name order (lower-cased, then id), for the rail.
export async function listOwned(actor: Actor): Promise<FolderTreeItem[]> {
  const rows = await allFolders();
  const mine: FolderRow[] = [];
  for (const r of rows) {
    if (r.ownerId === actor.memberId && r.trashedAt === null) mine.push(r);
  }
  const out: FolderTreeItem[] = [];
  const roots: FolderRow[] = [];
  for (const r of mine) {
    if (r.parentId === null || findRow(mine, r.parentId) === null) roots.push(r);
  }
  roots.sort(byName);
  // Depth-first, children sorted by name; a stack of [row, depth].
  const stack: FolderTreeItem[] = [];
  for (let i = roots.length - 1; i >= 0; i--) {
    const r = roots[i] as FolderRow;
    stack.push({ id: r.id, name: r.name, depth: 0 });
  }
  const seen = new Set<number>();
  while (stack.length > 0) {
    const item = stack.pop() as FolderTreeItem;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    const kids: FolderRow[] = [];
    for (const r of mine) {
      if (r.parentId === item.id) kids.push(r);
    }
    kids.sort(byName);
    for (let i = kids.length - 1; i >= 0; i--) {
      const k = kids[i] as FolderRow;
      stack.push({ id: k.id, name: k.name, depth: item.depth + 1 });
    }
  }
  return out;
}

// Readable, untrashed subfolders of a readable folder, in name order.
export async function listChildren(actor: Actor, id: number): Promise<FolderRow[]> {
  const rows = await allFolders();
  const parent = findRow(rows, id);
  if (parent === null) throw new NotFound("folder");
  const grants = await folderGrantMap(actor.memberId);
  if (!can(actor, "folder.read", subjectFor(rows, grants, parent))) throw new NotFound("folder");
  const out: FolderRow[] = [];
  for (const r of rows) {
    if (r.parentId !== id) continue;
    if (r.trashedAt !== null) continue;
    if (can(actor, "folder.read", subjectFor(rows, grants, r))) out.push(r);
  }
  out.sort(byName);
  return out;
}
