// Per-member marks on documents: stars, and the "opened" fact /home/ lists (PLAN.md Decisions: table opens).
import { db } from "spacepress/server";
import { NotFound } from "../lib/errors";
import { can, docSubject } from "../lib/policy";
import type { Actor } from "../lib/types";
import { factsFor } from "./documents";

async function requireRead(actor: Actor, documentId: number, nowMs: number): Promise<void> {
  const loaded = await factsFor(actor, documentId, nowMs);
  if (!can(actor, "doc.read", docSubject(loaded.facts))) throw new NotFound("document");
}

export async function star(actor: Actor, documentId: number, nowMs: number): Promise<{ starred: boolean }> {
  await requireRead(actor, documentId, nowMs);
  const existing = await db.system.stars.get({ memberId: actor.memberId, documentId: documentId });
  if (!existing) await db.system.stars.create({ memberId: actor.memberId, documentId: documentId });
  return { starred: true };
}

export async function unstar(actor: Actor, documentId: number, nowMs: number): Promise<{ starred: boolean }> {
  await requireRead(actor, documentId, nowMs);
  const existing = await db.system.stars.get({ memberId: actor.memberId, documentId: documentId });
  if (existing) await db.system.stars.delete(existing.id);
  return { starred: false };
}

export async function isStarred(actor: Actor, documentId: number): Promise<boolean> {
  const existing = await db.system.stars.get({ memberId: actor.memberId, documentId: documentId });
  if (!existing) return false;
  return true;
}

// Creates or updates the actor's opens row. Safe during a page render: read first, write once (digest).
export async function recordOpen(actor: Actor, documentId: number, nowMs: number): Promise<void> {
  const nowSec = Math.floor(nowMs / 1000);
  const existing = await db.system.opens.get({ memberId: actor.memberId, documentId: documentId });
  if (!existing) {
    await db.system.opens.create({ memberId: actor.memberId, documentId: documentId, openedAt: nowSec });
    return;
  }
  if (existing.openedAt !== nowSec) await db.system.opens.update(existing.id, { openedAt: nowSec });
}
