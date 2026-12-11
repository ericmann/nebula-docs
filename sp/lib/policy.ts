// Policy in one place (docs/SPEC.md rule 7). Every comparison against a role, status or access literal lives here.
// Shape per docs/spikes/README.md "Policy shape": plain if statements; no return mixes a call and a read with &&, || or ?:.
import type { Access, Actor, DocFacts, DocRole, MemberStatus, OrgRole } from "./types";

// viewer 1 < commenter 2 < editor 3 < owner 4; "none" (and anything else) is 0.
export function roleRank(role: DocRole | Access): number {
  if (role === "owner") return 4;
  if (role === "editor") return 3;
  if (role === "commenter") return 2;
  if (role === "viewer") return 1;
  return 0;
}

function roleOfRank(rank: number): DocRole | null {
  if (rank === 4) return "owner";
  if (rank === 3) return "editor";
  if (rank === 2) return "commenter";
  if (rank === 1) return "viewer";
  return null;
}

export function isActive(actor: Actor): boolean {
  if (actor.status === "active") return true;
  return false;
}

export function isAdmin(actor: Actor): boolean {
  if (actor.orgRole === "admin") return true;
  return false;
}

export function isGuest(actor: Actor): boolean {
  if (actor.orgRole === "guest") return true;
  return false;
}

export function isPendingStatus(status: MemberStatus): boolean {
  if (status === "pending") return true;
  return false;
}

export function isDeactivatedStatus(status: MemberStatus): boolean {
  if (status === "deactivated") return true;
  return false;
}

export function isActiveAdmin(orgRole: OrgRole, status: MemberStatus): boolean {
  if (status !== "active") return false;
  if (orgRole !== "admin") return false;
  return true;
}

export function grantsAccess(access: Access): boolean {
  if (access === "none") return false;
  return true;
}

export function effectiveRole(actor: Actor, facts: DocFacts): DocRole | null {
  if (actor.status !== "active") return null;
  if (actor.memberId === facts.ownerId) return "owner";
  let best = 0;
  if (facts.docGrant !== null) best = roleRank(facts.docGrant);
  for (const grant of facts.folderGrants) {
    const rank = roleRank(grant);
    if (rank > best) best = rank;
  }
  if (actor.orgRole !== "guest") {
    const rank = roleRank(facts.generalAccess);
    if (rank > best) best = rank;
  }
  return roleOfRank(best);
}

// Access is written exactly as the mock does (docs/SPEC.md 6.6).
export function roleLabel(role: DocRole): string {
  if (role === "owner") return "Owner";
  if (role === "editor") return "Can edit";
  if (role === "commenter") return "Can comment";
  return "Can view";
}

export function accessLabel(access: Access): string {
  if (access === "editor") return "Can edit";
  if (access === "commenter") return "Can comment";
  if (access === "viewer") return "Can view";
  return "No access";
}

export function orgRoleLabel(orgRole: OrgRole): string {
  if (orgRole === "admin") return "Admin";
  if (orgRole === "guest") return "Guest";
  return "Member";
}

export function statusLabel(status: MemberStatus): string {
  if (status === "pending") return "Pending";
  if (status === "deactivated") return "Deactivated";
  return "Active";
}
