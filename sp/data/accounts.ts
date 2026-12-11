// Accounts link a signed-in platform user to a member (docs/SPEC.md 5, 6.7). sp/platform/actor.ts imports only this file.
import { db } from "spacepress/server";
import type { MemberStatus, OrgRole } from "../lib/types";

export type MemberRow = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus; isDemo: boolean };

export type AccountView = {
  memberId: number;
  actingAsMemberId: number | null;
  home: MemberRow;
  acting: MemberRow | null;
};

async function memberRow(id: number): Promise<MemberRow | null> {
  const m = await db.system.members.get(id);
  if (!m) return null;
  return { id: m.id, displayName: m.displayName, orgRole: m.orgRole, status: m.status, isDemo: m.isDemo };
}

// null when the user has no account (signed in, never joined).
export async function findByUserId(userId: number): Promise<AccountView | null> {
  const account = await db.system.accounts.get({ userId: userId });
  if (!account) return null;
  const home = await memberRow(account.memberId);
  if (!home) return null;
  let acting: MemberRow | null = null;
  if (account.actingAsMemberId !== null) acting = await memberRow(account.actingAsMemberId);
  return { memberId: account.memberId, actingAsMemberId: account.actingAsMemberId, home: home, acting: acting };
}
