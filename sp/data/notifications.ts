// In-app notifications (docs/SPEC.md 6.6 "Notifications"): one row per recipient per dedupeKey. No email path
// exists; config.notify.email.enabled is false and nothing here reads it.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden, NotFound } from "../lib/errors";
import { dedupeKey, recipients, type NotifyFacts } from "../lib/notify";
import { can, docSubject, isActive } from "../lib/policy";
import type { Actor } from "../lib/types";
import { factsFor } from "./documents";
import { get as getFolder } from "./folders";

export type NotifyKind = "shared" | "comment" | "reply" | "resolved" | "ownership";

export type NotifyTarget = { documentId: number; folderId: number | null; threadId: number | null };

export type NotificationRow = {
  id: number;
  kind: NotifyKind;
  actorName: string;
  title: string | null;
  sentence: string;
  href: string;
  read: boolean;
  createdAt: number;
};

export type NotificationPage = { rows: NotificationRow[]; page: number; pages: number; total: number };

type StoredRow = {
  id: number;
  memberId: number;
  kind: NotifyKind;
  documentId: number;
  folderId: number | null;
  threadId: number | null;
  actorId: number;
  readAt: number | null;
  createdAt: number;
};

// Sentence parts per kind: before the title, and after it.
const SENTENCES: Record<NotifyKind, { lead: string; tail: string }> = {
  shared: { lead: " shared ", tail: " with you" },
  comment: { lead: " commented on ", tail: "" },
  reply: { lead: " replied on ", tail: "" },
  resolved: { lead: " resolved your comment on ", tail: "" },
  ownership: { lead: " made you the owner of ", tail: "" },
};

// A folder share has no document; its key is spelled apart so it never collides with a document's.
function keyFor(kind: NotifyKind, target: NotifyTarget, actorId: number): string {
  if (target.folderId !== null) return dedupeKey(kind + "_folder", target.folderId, target.threadId, actorId);
  return dedupeKey(kind, target.documentId, target.threadId, actorId);
}

// Writes one row per recipient of recipients(kind, facts), in that order. An unread row with the same key is left
// alone; a read one is made unread and new again.
export async function notify(actor: Actor, kind: NotifyKind, target: NotifyTarget, facts: NotifyFacts, nowMs: number): Promise<{ written: number }> {
  if (!isActive(actor)) throw new Forbidden("notify");
  const nowSec = Math.floor(nowMs / 1000);
  const key = keyFor(kind, target, actor.memberId);
  let written = 0;
  for (const memberId of recipients(kind, facts)) {
    const existing = await db.system.notifications.get({ memberId: memberId, dedupeKey: key });
    if (!existing) {
      await db.system.notifications.create({
        memberId: memberId,
        kind: kind,
        documentId: target.documentId,
        folderId: target.folderId,
        threadId: target.threadId,
        actorId: actor.memberId,
        dedupeKey: key,
        readAt: null,
        createdAt: nowSec,
      });
      written = written + 1;
      continue;
    }
    if (existing.readAt !== null) {
      await db.system.notifications.update(existing.id, { readAt: null, createdAt: nowSec });
      written = written + 1;
    }
  }
  return { written: written };
}

function hrefOf(row: StoredRow): string {
  if (row.folderId !== null) return "/folder/" + String(row.folderId) + "/";
  return "/d/" + String(row.documentId) + "/";
}

async function nameOf(memberId: number, cache: Map<number, string>): Promise<string> {
  const known = cache.get(memberId);
  if (known !== undefined) return known;
  const m = await db.system.members.get(memberId);
  let name = "Someone";
  if (m) name = m.displayName;
  cache.set(memberId, name);
  return name;
}

// The title the actor may still see, or null when the document or folder is gone or no longer readable.
async function titleOf(actor: Actor, row: StoredRow, nowMs: number): Promise<string | null> {
  if (row.folderId !== null) {
    try {
      const folder = await getFolder(actor, row.folderId);
      return folder.name;
    } catch (err) {
      if (err instanceof NotFound) return null;
      if (err instanceof Forbidden) return null;
      throw err;
    }
  }
  try {
    const loaded = await factsFor(actor, row.documentId, nowMs);
    if (!can(actor, "doc.read", docSubject(loaded.facts))) return null;
    return loaded.row.title;
  } catch (err) {
    if (err instanceof NotFound) return null;
    throw err;
  }
}

function sentenceOf(kind: NotifyKind, name: string, title: string | null, isFolder: boolean): string {
  const parts = SENTENCES[kind];
  let what = title;
  if (what === null) {
    what = "a document";
    if (isFolder) what = "a folder";
  }
  return name + parts.lead + what + parts.tail;
}

// The actor's own notifications, newest first (createdAt descending, then id descending). page is 1-based.
export async function list(actor: Actor, page: number, nowMs: number): Promise<NotificationPage> {
  if (!isActive(actor)) throw new Forbidden("notifications");
  const size = config.limits.pageSize;
  const total = await db.system.notifications.count({ where: { memberId: actor.memberId } });
  const pages = Math.max(1, Math.ceil(total / size));
  let p = Math.floor(page);
  if (p < 1) p = 1;
  const stored: StoredRow[] = await db.system.notifications.list({
    where: { memberId: actor.memberId },
    orderBy: { createdAt: "desc", id: "desc" },
    limit: size,
    offset: (p - 1) * size,
  });
  const names = new Map<number, string>();
  const rows: NotificationRow[] = [];
  for (const r of stored) {
    const name = await nameOf(r.actorId, names);
    const title = await titleOf(actor, r, nowMs);
    rows.push({
      id: r.id,
      kind: r.kind,
      actorName: name,
      title: title,
      sentence: sentenceOf(r.kind, name, title, r.folderId !== null),
      href: hrefOf(r),
      read: r.readAt !== null,
      createdAt: r.createdAt,
    });
  }
  return { rows: rows, page: p, pages: pages, total: total };
}

// Marks the actor's notification read and returns where to go. Another member's notification is NotFound.
export async function open(actor: Actor, id: number, nowMs: number): Promise<{ href: string }> {
  if (!isActive(actor)) throw new NotFound("notification");
  const row = await db.system.notifications.get(id);
  if (!row) throw new NotFound("notification");
  if (row.memberId !== actor.memberId) throw new NotFound("notification");
  if (row.readAt === null) await db.system.notifications.update(row.id, { readAt: Math.floor(nowMs / 1000) });
  return { href: hrefOf(row) };
}

export async function unreadCount(actor: Actor): Promise<number> {
  if (!isActive(actor)) return 0;
  return await db.system.notifications.count({ where: { memberId: actor.memberId, readAt: null } });
}
