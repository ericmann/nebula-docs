// "Load demo data" (docs/SPEC.md 6.7). Idempotent: creates only what is absent, marks everything isDemo, never touches
// a non-demo row. Demo members never get an account. Members, then folders (matched by name and parent among demo
// folders), then documents (matched by title among demo documents) with their bodies, then grants. Each step checks
// before it writes, so a run the platform cuts short is finished by running it again.
import { db } from "spacepress/server";
import { Forbidden } from "../lib/errors";
import { bodyKeyFor } from "../lib/library";
import { can, orgSubject } from "../lib/policy";
import type { Actor, GrantRole, MemberStatus, OrgRole } from "../lib/types";
import * as audit from "./audit";
import { writeChunks } from "./bodies";
import { DEMO_CONTENT, DEMO_DOCUMENTS, DEMO_FOLDER_GRANTS, DEMO_FOLDERS, DEMO_PEOPLE, demoBody, demoWordCount, type DemoContent } from "./demoContent";

const DAY_SEC = 86400;

type FolderRow = { id: number; name: string; parentId: number | null };
type DocRow = { id: number; title: string; bodyKey: string };

export type DemoMember = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus };
export type DemoState = "empty" | "partial" | "loaded";
export type DemoStatus = { state: DemoState; members: DemoMember[] };

async function demoMembers(): Promise<DemoMember[]> {
  const rows = await db.system.members.list({ where: { isDemo: true }, orderBy: { id: "asc" } });
  const out: DemoMember[] = [];
  for (const r of rows) out.push({ id: r.id, displayName: r.displayName, orgRole: r.orgRole, status: r.status });
  return out;
}

function findByName(members: DemoMember[], name: string): DemoMember | null {
  for (const m of members) {
    if (m.displayName === name) return m;
  }
  return null;
}

async function demoFolders(): Promise<FolderRow[]> {
  const rows = await db.system.folders.list({ where: { isDemo: true }, orderBy: { id: "asc" } });
  const out: FolderRow[] = [];
  for (const r of rows) out.push({ id: r.id, name: r.name, parentId: r.parentId });
  return out;
}

async function demoDocuments(): Promise<DocRow[]> {
  const rows = await db.system.documents.list({ where: { isDemo: true }, orderBy: { id: "asc" } });
  const out: DocRow[] = [];
  for (const r of rows) out.push({ id: r.id, title: r.title, bodyKey: r.bodyKey });
  return out;
}

function findFolder(folders: FolderRow[], name: string, parentId: number | null): FolderRow | null {
  for (const f of folders) {
    if (f.name === name && f.parentId === parentId) return f;
  }
  return null;
}

function findDocument(docs: DocRow[], title: string): DocRow | null {
  for (const d of docs) {
    if (d.title === title) return d;
  }
  return null;
}

// Every demo member, folder and document present (folders found by walking the fixture's parents in order).
function stateOf(members: DemoMember[], folders: FolderRow[], docs: DocRow[]): DemoState {
  let present = 0;
  let expected = DEMO_PEOPLE.length + DEMO_FOLDERS.length + DEMO_DOCUMENTS.length;
  for (const p of DEMO_PEOPLE) {
    if (findByName(members, p.displayName) !== null) present = present + 1;
  }
  const folderIds = new Map<string, number>();
  for (const f of DEMO_FOLDERS) {
    let parentId: number | null = null;
    if (f.parentKey !== null) parentId = folderIds.get(f.parentKey) ?? -1;
    const row = findFolder(folders, f.name, parentId);
    if (row !== null) {
      folderIds.set(f.key, row.id);
      present = present + 1;
    }
  }
  for (const d of DEMO_DOCUMENTS) {
    const row = findDocument(docs, d.title);
    if (row !== null && row.bodyKey !== "") present = present + 1;
  }
  if (expected < 1) expected = 1;
  if (present === 0) return "empty";
  if (present < expected) return "partial";
  return "loaded";
}

function memberIdOf(members: DemoMember[], key: string): number {
  for (const p of DEMO_PEOPLE) {
    if (p.key !== key) continue;
    const m = findByName(members, p.displayName);
    if (m !== null) return m.id;
  }
  return 0;
}

function contentOf(key: string): DemoContent | null {
  for (const c of DEMO_CONTENT) {
    if (c.key === key) return c;
  }
  return null;
}

// The document's revision: its newest version in the fixture, or 1.
function revOf(content: DemoContent | null): number {
  let rev = 1;
  if (content === null) return rev;
  for (const v of content.versions) {
    if (v.rev > rev) rev = v.rev;
  }
  return rev;
}

// The oldest day the fixture mentions for a document (its first version, or its last edit).
function createdDaysAgo(content: DemoContent | null, editedDaysAgo: number): number {
  let days = editedDaysAgo;
  if (content === null) return days;
  for (const v of content.versions) {
    if (v.daysAgo > days) days = v.daysAgo;
  }
  return days;
}

// Creates the demo folders that are absent, parents first; returns fixture key -> folder id.
async function loadFolders(members: DemoMember[], nowSec: number): Promise<{ ids: Map<string, number>; created: number }> {
  const existing = await demoFolders();
  const ids = new Map<string, number>();
  let created = 0;
  for (const f of DEMO_FOLDERS) {
    let parentId: number | null = null;
    if (f.parentKey !== null) parentId = ids.get(f.parentKey) ?? null;
    const found = findFolder(existing, f.name, parentId);
    if (found !== null) {
      ids.set(f.key, found.id);
      continue;
    }
    const ownerId = memberIdOf(members, f.ownerKey);
    let newId = 0;
    if (parentId === null) {
      const made = await db.system.folders.create({ name: f.name, ownerId: ownerId, createdAt: nowSec, isDemo: true });
      newId = made.id;
    } else {
      const made = await db.system.folders.create({ name: f.name, parentId: parentId, ownerId: ownerId, createdAt: nowSec, isDemo: true });
      newId = made.id;
    }
    ids.set(f.key, newId);
    created = created + 1;
  }
  return { ids: ids, created: created };
}

// Gives a grant when the person has none on the target yet.
async function ensureGrant(targetKind: "doc" | "folder", targetId: number, memberId: number, role: GrantRole, grantedBy: number, nowSec: number): Promise<number> {
  if (memberId < 1 || targetId < 1) return 0;
  const found = await db.system.grants.get({ targetKind: targetKind, targetId: targetId, memberId: memberId });
  if (found) return 0;
  await db.system.grants.create({ targetKind: targetKind, targetId: targetId, memberId: memberId, role: role, grantedBy: grantedBy, createdAt: nowSec });
  return 1;
}

// Creates the demo documents that are absent and writes any body still missing; returns how many rows it wrote.
async function loadDocuments(actor: Actor, members: DemoMember[], folderIds: Map<string, number>, nowSec: number): Promise<number> {
  const existing = await demoDocuments();
  let created = 0;
  for (const d of DEMO_DOCUMENTS) {
    const content = contentOf(d.key);
    const ownerId = memberIdOf(members, d.ownerKey);
    if (ownerId < 1) continue;
    const found = findDocument(existing, d.title);
    let docId = 0;
    let bodyKey = "";
    if (found !== null) {
      docId = found.id;
      bodyKey = found.bodyKey;
    } else {
      const updatedAt = nowSec - d.editedDaysAgo * DAY_SEC;
      const createdAt = nowSec - createdDaysAgo(content, d.editedDaysAgo) * DAY_SEC;
      const fields = {
        title: d.title,
        ownerId: ownerId,
        generalAccess: d.generalAccess,
        rev: revOf(content),
        headerText: content === null ? "" : content.headerText,
        lastEditedBy: ownerId,
        isTemplate: d.isTemplate,
        updatedAt: updatedAt,
        createdAt: createdAt,
        isDemo: true,
      };
      let newId = 0;
      let folderId: number | null = null;
      if (d.folderKey !== null) folderId = folderIds.get(d.folderKey) ?? null;
      if (folderId === null) {
        const made = await db.system.documents.create(fields);
        newId = made.id;
      } else {
        const made = await db.system.documents.create({ title: fields.title, folderId: folderId, ownerId: fields.ownerId, generalAccess: fields.generalAccess, rev: fields.rev, headerText: fields.headerText, lastEditedBy: fields.lastEditedBy, isTemplate: fields.isTemplate, updatedAt: fields.updatedAt, createdAt: fields.createdAt, isDemo: true });
        newId = made.id;
      }
      docId = newId;
      created = created + 1;
    }
    // The body, written under its revision's key; the documents row flips last.
    if (bodyKey === "" && content !== null) {
      const rev = revOf(content);
      const key = bodyKeyFor(docId, rev);
      const body = demoBody(content, 0);
      await writeChunks(key, body);
      await db.system.documents.update(docId, { bodyKey: key, rev: rev, sizeBytes: body.length, wordCount: demoWordCount(content, 0) });
      created = created + 1;
    }
    if (d.trashedDaysAgo !== null) {
      const doc = await db.system.documents.get(docId);
      if (doc && doc.trashedAt === null) {
        await db.system.documents.update(docId, { trashedAt: nowSec - d.trashedDaysAgo * DAY_SEC });
        created = created + 1;
      }
    }
    for (const g of d.grants) created = created + (await ensureGrant("doc", docId, memberIdOf(members, g.memberKey), g.role, ownerId, nowSec));
    // The home account gets its one role, on this document only (docs/SPEC.md 6.7 "Loading").
    if (d.homeRole !== null) created = created + (await ensureGrant("doc", docId, actor.memberId, d.homeRole, ownerId, nowSec));
  }
  return created;
}

// Demo members in fixture order.
export async function status(actor: Actor): Promise<DemoStatus> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const members = await demoMembers();
  const ordered: DemoMember[] = [];
  for (const p of DEMO_PEOPLE) {
    const m = findByName(members, p.displayName);
    if (m !== null) ordered.push(m);
  }
  return { state: stateOf(members, await demoFolders(), await demoDocuments()), members: ordered };
}

export async function load(actor: Actor, nowMs: number): Promise<{ complete: boolean; created: number }> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const nowSec = Math.floor(nowMs / 1000);
  const existing = await demoMembers();
  let created = 0;
  for (const p of DEMO_PEOPLE) {
    if (findByName(existing, p.displayName) !== null) continue;
    await db.system.members.create({ displayName: p.displayName, orgRole: p.orgRole, status: p.status, isDemo: true, createdAt: nowSec });
    created = created + 1;
  }
  const members = await demoMembers();
  const folders = await loadFolders(members, nowSec);
  created = created + folders.created;
  created = created + (await loadDocuments(actor, members, folders.ids, nowSec));
  for (const g of DEMO_FOLDER_GRANTS) {
    const folderId = folders.ids.get(g.folderKey) ?? 0;
    let ownerKey = "";
    for (const f of DEMO_FOLDERS) {
      if (f.key === g.folderKey) ownerKey = f.ownerKey;
    }
    created = created + (await ensureGrant("folder", folderId, memberIdOf(members, g.memberKey), g.role, memberIdOf(members, ownerKey), nowSec));
  }
  await audit.record(actor.memberId, "demo.load", "org", 0, "created " + String(created), nowMs);
  const after = await demoMembers();
  return { complete: stateOf(after, await demoFolders(), await demoDocuments()) === "loaded", created: created };
}
