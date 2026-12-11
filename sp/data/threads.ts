// Comment threads (docs/SPEC.md 6.2 "Threads", 6.6 "Comments"). A thread never changes documents.rev or the body.
// The booleans of ThreadView and CommentView are decided here for the actor (rule 7); the client only reads them.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { ancestors } from "../lib/folders";
import { authoredSubject, can, docSubject, roleRank } from "../lib/policy";
import type { Actor, Anchor, AnchorUpdate, CommentView, DocFacts, GrantRole, ThreadView } from "../lib/types";
import { validateAnchor, validateComment } from "../lib/validate";
import { loadFor, type DocRow, type Loaded } from "./documents";
import { allFolders, nodesOf } from "./folders";
import { notify } from "./notifications";

type ThreadRecord = {
  id: number;
  documentId: number;
  blockId: string;
  startOffset: number;
  endOffset: number;
  quote: string;
  status: "open" | "resolved";
  authorId: number;
  createdAt: number;
};

type CommentRecord = {
  id: number;
  threadId: number;
  authorId: number;
  body: string;
  editedAt: number;
  removedAt: number | null;
  createdAt: number;
};

async function nameOf(memberId: number, cache: Map<number, string>): Promise<string> {
  const known = cache.get(memberId);
  if (known !== undefined) return known;
  const m = await db.system.members.get(memberId);
  let name = "Someone";
  if (m) name = m.displayName;
  cache.set(memberId, name);
  return name;
}

function checkComment(body: string): string {
  const codes = validateComment(body, config.limits.commentMax);
  if (codes.length > 0) throw new Invalid(codes);
  return body.trim();
}

// Members holding a named editor grant on the document, or on one of its folders: the `comment` recipients besides
// the owner (docs/SPEC.md 6.6). Ascending order and the actor's exclusion are the core's (recipients()).
async function namedEditors(row: DocRow): Promise<number[]> {
  const ids: number[] = [];
  const editor: GrantRole = "editor";
  const rank = roleRank(editor);
  const docGrants = await db.system.grants.list({ where: { targetKind: "doc", targetId: row.id } });
  for (const g of docGrants) {
    if (roleRank(g.role) >= rank) ids.push(g.memberId);
  }
  const folderId = row.folderId;
  if (folderId !== null) {
    const chain: number[] = [folderId];
    for (const a of ancestors(nodesOf(await allFolders()), folderId)) chain.push(a);
    const folderGrants = await db.system.grants.list({ where: { targetKind: "folder", targetId: { in: chain } } });
    for (const g of folderGrants) {
      if (roleRank(g.role) >= rank) ids.push(g.memberId);
    }
  }
  return ids;
}

// Starts a thread on a passage with its first comment (doc.comment), and tells the owner and the named editors.
export async function create(actor: Actor, documentId: number, anchor: Anchor, body: string, nowMs: number): Promise<{ threadId: number; commentId: number }> {
  const loaded = await loadFor(actor, documentId, "doc.comment", nowMs);
  const row = loaded.row;
  const codes: string[] = [];
  for (const c of validateAnchor(anchor, config.limits.quoteMax)) codes.push(c);
  for (const c of validateComment(body, config.limits.commentMax)) codes.push(c);
  if (codes.length > 0) throw new Invalid(codes);
  const nowSec = Math.floor(nowMs / 1000);
  const thread = await db.system.threads.create({
    documentId: row.id,
    blockId: anchor.blockId,
    startOffset: anchor.start,
    endOffset: anchor.end,
    quote: anchor.quote,
    status: "open",
    authorId: actor.memberId,
    revAtCreate: row.rev,
    createdAt: nowSec,
  });
  const comment = await db.system.comments.create({ threadId: thread.id, authorId: actor.memberId, body: body.trim(), createdAt: nowSec });
  await notify(
    actor,
    "comment",
    { documentId: row.id, folderId: null, threadId: thread.id },
    { actorId: actor.memberId, ownerId: row.ownerId, editorIds: await namedEditors(row), participantIds: [], threadAuthorId: actor.memberId, granteeId: 0, newOwnerId: 0 },
    nowMs,
  );
  return { threadId: thread.id, commentId: comment.id };
}

// Adds a reply (doc.comment) to a thread of this document, and tells the thread's earlier participants.
export async function reply(actor: Actor, documentId: number, threadId: number, body: string, nowMs: number): Promise<{ commentId: number }> {
  const loaded = await loadFor(actor, documentId, "doc.comment", nowMs);
  const row = loaded.row;
  const thread = await db.system.threads.get(threadId);
  if (!thread) throw new NotFound("thread");
  if (thread.documentId !== row.id) throw new NotFound("thread");
  const text = checkComment(body);
  const earlier = await db.system.comments.list({ where: { threadId: thread.id }, orderBy: { id: "asc" } });
  const participants: number[] = [thread.authorId];
  for (const c of earlier) participants.push(c.authorId);
  const comment = await db.system.comments.create({ threadId: thread.id, authorId: actor.memberId, body: text, createdAt: Math.floor(nowMs / 1000) });
  await notify(
    actor,
    "reply",
    { documentId: row.id, folderId: null, threadId: thread.id },
    { actorId: actor.memberId, ownerId: row.ownerId, editorIds: [], participantIds: participants, threadAuthorId: thread.authorId, granteeId: 0, newOwnerId: 0 },
    nowMs,
  );
  return { commentId: comment.id };
}

// Every thread of a document as the actor sees it, given facts already loaded and checked for doc.read. Threads in
// ascending id, comments in ascending id.
export async function viewsFor(actor: Actor, facts: DocFacts, documentId: number): Promise<ThreadView[]> {
  const threads: ThreadRecord[] = await db.system.threads.list({ where: { documentId: documentId }, orderBy: { id: "asc" } });
  const out: ThreadView[] = [];
  if (threads.length === 0) return out;
  const ids: number[] = [];
  for (const t of threads) ids.push(t.id);
  const comments: CommentRecord[] = await db.system.comments.list({ where: { threadId: { in: ids } }, orderBy: { id: "asc" } });
  const names = new Map<number, string>();
  const deleteAny = can(actor, "comment.delete_any", docSubject(facts));
  for (const t of threads) {
    const views: CommentView[] = [];
    for (const c of comments) {
      if (c.threadId !== t.id) continue;
      const deleted = c.removedAt !== null;
      let body = c.body;
      if (deleted) body = "";
      let canDelete = deleteAny;
      if (can(actor, "comment.edit_own", authoredSubject(facts, c.authorId))) canDelete = true;
      if (deleted) canDelete = false;
      views.push({
        id: c.id,
        authorName: await nameOf(c.authorId, names),
        body: body,
        createdAt: c.createdAt,
        edited: c.editedAt > 0,
        deleted: deleted,
        mine: c.authorId === actor.memberId,
        canDelete: canDelete,
      });
    }
    out.push({
      id: t.id,
      anchor: { blockId: t.blockId, start: t.startOffset, end: t.endOffset, quote: t.quote },
      open: t.status === "open",
      authorName: await nameOf(t.authorId, names),
      createdAt: t.createdAt,
      canResolve: can(actor, "thread.resolve", authoredSubject(facts, t.authorId)),
      comments: views,
    });
  }
  return out;
}

// The threads of a document (doc.read). A reader without access gets NotFound.
export async function list(actor: Actor, documentId: number, nowMs: number): Promise<ThreadView[]> {
  const loaded = await loadFor(actor, documentId, "doc.read", nowMs);
  return await viewsFor(actor, loaded.facts, loaded.row.id);
}

// A comment of a thread of this document, or NotFound.
async function commentOf(documentId: number, commentId: number): Promise<{ comment: CommentRecord; thread: ThreadRecord }> {
  const comment = await db.system.comments.get(commentId);
  if (!comment) throw new NotFound("comment");
  const thread = await db.system.threads.get(comment.threadId);
  if (!thread) throw new NotFound("comment");
  if (thread.documentId !== documentId) throw new NotFound("comment");
  return { comment: comment, thread: thread };
}

// A thread of this document, or NotFound.
async function threadOf(documentId: number, threadId: number): Promise<ThreadRecord> {
  const thread = await db.system.threads.get(threadId);
  if (!thread) throw new NotFound("thread");
  if (thread.documentId !== documentId) throw new NotFound("thread");
  return thread;
}

// Rewrites the actor's own comment (comment.edit_own: the author only, while they can comment).
export async function editComment(actor: Actor, documentId: number, commentId: number, body: string, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, documentId, "doc.read", nowMs);
  const found = await commentOf(loaded.row.id, commentId);
  if (found.comment.removedAt !== null) throw new NotFound("comment");
  if (!can(actor, "comment.edit_own", authoredSubject(loaded.facts, found.comment.authorId))) throw new Forbidden("comment.edit_own");
  const text = checkComment(body);
  await db.system.comments.update(found.comment.id, { body: text, editedAt: Math.floor(nowMs / 1000) });
  return { ok: true };
}

function mayDelete(actor: Actor, loaded: Loaded, authorId: number): boolean {
  if (can(actor, "comment.edit_own", authoredSubject(loaded.facts, authorId))) return true;
  return can(actor, "comment.delete_any", docSubject(loaded.facts));
}

// Deletes a comment (its author, or the owner through comment.delete_any). The row stays with removedAt set and
// renders as "Comment deleted". When no comment of the thread is left undeleted, the thread goes with its comments.
export async function deleteComment(actor: Actor, documentId: number, commentId: number, nowMs: number): Promise<{ ok: boolean; threadRemoved: boolean }> {
  const loaded = await loadFor(actor, documentId, "doc.read", nowMs);
  const found = await commentOf(loaded.row.id, commentId);
  if (!mayDelete(actor, loaded, found.comment.authorId)) throw new Forbidden("comment.delete");
  if (found.comment.removedAt === null) await db.system.comments.update(found.comment.id, { removedAt: Math.floor(nowMs / 1000) });
  const all = await db.system.comments.list({ where: { threadId: found.thread.id } });
  let live = 0;
  for (const c of all) {
    if (c.id === found.comment.id) continue;
    if (c.removedAt === null) live = live + 1;
  }
  if (live > 0) return { ok: true, threadRemoved: false };
  for (const c of all) await db.system.comments.delete(c.id);
  await db.system.threads.delete(found.thread.id);
  return { ok: true, threadRemoved: true };
}

// Marks a thread resolved (thread.resolve) and tells its author.
export async function resolve(actor: Actor, documentId: number, threadId: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, documentId, "doc.read", nowMs);
  const thread = await threadOf(loaded.row.id, threadId);
  if (!can(actor, "thread.resolve", authoredSubject(loaded.facts, thread.authorId))) throw new Forbidden("thread.resolve");
  if (thread.status !== "open") return { ok: true };
  await db.system.threads.update(thread.id, { status: "resolved", resolvedBy: actor.memberId, resolvedAt: Math.floor(nowMs / 1000) });
  await notify(
    actor,
    "resolved",
    { documentId: loaded.row.id, folderId: null, threadId: thread.id },
    { actorId: actor.memberId, ownerId: loaded.row.ownerId, editorIds: [], participantIds: [], threadAuthorId: thread.authorId, granteeId: 0, newOwnerId: 0 },
    nowMs,
  );
  return { ok: true };
}

// Opens a resolved thread again (thread.resolve).
export async function reopen(actor: Actor, documentId: number, threadId: number, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, documentId, "doc.read", nowMs);
  const thread = await threadOf(loaded.row.id, threadId);
  if (!can(actor, "thread.resolve", authoredSubject(loaded.facts, thread.authorId))) throw new Forbidden("thread.resolve");
  if (thread.status === "open") return { ok: true };
  await db.system.threads.update(thread.id, { status: "open", resolvedBy: null, resolvedAt: 0 });
  return { ok: true };
}

// The last step of a save (docs/SPEC.md 6.2 "Saving"): refreshed offsets for the open threads of this document only.
// Updates naming a thread of another document, a resolved thread or no thread are ignored. The caller has already
// checked doc.edit and the shape of every update.
export async function applyAnchors(documentId: number, anchors: AnchorUpdate[]): Promise<void> {
  if (anchors.length === 0) return;
  const open: ThreadRecord[] = await db.system.threads.list({ where: { documentId: documentId, status: "open" } });
  for (const a of anchors) {
    for (const t of open) {
      if (t.id !== a.threadId) continue;
      if (t.startOffset === a.start && t.endOffset === a.end) continue;
      await db.system.threads.update(t.id, { startOffset: a.start, endOffset: a.end });
    }
  }
}
