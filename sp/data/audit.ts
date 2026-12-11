// The audit trail (docs/SPEC.md rule 15). record() is the only audit writer; callers write `audit.record(...)`.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden } from "../lib/errors";
import { can, orgSubject } from "../lib/policy";
import type { Actor } from "../lib/types";

export type AuditRow = {
  id: number;
  actorId: number;
  action: string;
  targetKind: string;
  targetId: number;
  detail: string;
  createdAt: number;
};

export async function record(
  actorId: number,
  action: string,
  targetKind: string,
  targetId: number,
  detail: string,
  nowMs: number,
): Promise<number> {
  const row = await db.system.audit.create({
    actorId: actorId,
    action: action.slice(0, 64),
    targetKind: targetKind.slice(0, 32),
    targetId: targetId,
    detail: detail.slice(0, 191),
    createdAt: Math.floor(nowMs / 1000),
  });
  return row.id;
}

// Newest first, then id descending. page is 1-based.
export async function listRecent(actor: Actor, page: number): Promise<AuditRow[]> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  const size = config.limits.pageSize;
  let p = Math.floor(page);
  if (p < 1) p = 1;
  const rows = await db.system.audit.list({ orderBy: { createdAt: "desc", id: "desc" }, limit: size, offset: (p - 1) * size });
  const out: AuditRow[] = [];
  for (const r of rows) {
    out.push({ id: r.id, actorId: r.actorId, action: r.action, targetKind: r.targetKind, targetId: r.targetId, detail: r.detail, createdAt: r.createdAt });
  }
  return out;
}

// Count of rows with this action since sinceSec (admin counts, PLAN.md Decisions: saves and conflicts).
export async function countSince(actor: Actor, action: string, sinceSec: number): Promise<number> {
  if (!can(actor, "org.manage", orgSubject())) throw new Forbidden("org.manage");
  return await db.system.audit.count({ where: { action: action, createdAt: { gte: sinceSec } } });
}
