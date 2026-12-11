// "Load demo data" (docs/SPEC.md 6.7). Idempotent: creates only what is absent, marks everything isDemo, never touches
// a non-demo row. Demo members never get an account. Folders and documents arrive in Phase 8.
import { db } from "spacepress/server";
import { Forbidden } from "../lib/errors";
import { can, orgSubject } from "../lib/policy";
import type { Actor, MemberStatus, OrgRole } from "../lib/types";
import * as audit from "./audit";
import { DEMO_PEOPLE } from "./demoContent";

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

function stateOf(members: DemoMember[]): DemoState {
  let present = 0;
  for (const p of DEMO_PEOPLE) {
    if (findByName(members, p.displayName) !== null) present = present + 1;
  }
  if (present === 0) return "empty";
  if (present < DEMO_PEOPLE.length) return "partial";
  return "loaded";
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
  return { state: stateOf(members), members: ordered };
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
  await audit.record(actor.memberId, "demo.load", "org", 0, "created " + String(created), nowMs);
  const after = await demoMembers();
  return { complete: stateOf(after) === "loaded", created: created };
}
