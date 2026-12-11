// Policy in one place (docs/SPEC.md rule 7). Every comparison against a role, status or access literal lives here.
// Shape per docs/spikes/README.md "Policy shape": plain if statements; no return mixes a call and a read with &&, || or ?:.
import type { Access, Actor, Caps, DocFacts, DocRole, GrantRole, MemberStatus, OrgRole } from "./types";

// viewer 1 < commenter 2 < editor 3 < owner 4; "none" (and anything else) is 0.
export function roleRank(role: DocRole | Access): number {
  if (role === "owner") return 4;
  if (role === "editor") return 3;
  if (role === "commenter") return 2;
  if (role === "viewer") return 1;
  return 0;
}

// True only for an editor grant: who counts as a named editor (the `comment` recipients of docs/SPEC.md 6.6).
export function grantCanEdit(role: GrantRole): boolean {
  if (role === "editor") return true;
  return false;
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

export type Action =
  | "org.manage"
  | "member.read_list"
  | "doc.create"
  | "doc.read"
  | "doc.edit"
  | "doc.comment"
  | "thread.resolve"
  | "comment.edit_own"
  | "comment.delete_any"
  | "doc.history"
  | "doc.restore_version"
  | "doc.share"
  | "doc.export"
  | "doc.trash"
  | "doc.restore_trash"
  | "doc.delete"
  | "doc.transfer"
  | "doc.list_meta"
  | "lock.break"
  | "folder.create"
  | "folder.manage"
  | "folder.share"
  | "folder.read"
  | "image.read"
  | "demo.act_as";

// One flat record for every action (PLAN.md Decisions): no narrowing, so can stays plain if statements.
// folderGrants here are the actor's grants on the folder or its ancestors (folder actions); a document's own
// ancestor grants travel inside doc (DocFacts).
export type Subject = {
  doc: DocFacts | null;
  authorId: number | null;
  folderOwnerId: number | null;
  folderGrants: GrantRole[];
  targetIsDemo: boolean;
};

export function orgSubject(): Subject {
  return { doc: null, authorId: null, folderOwnerId: null, folderGrants: [], targetIsDemo: false };
}

export function docSubject(facts: DocFacts): Subject {
  return { doc: facts, authorId: null, folderOwnerId: null, folderGrants: [], targetIsDemo: false };
}

export function authoredSubject(facts: DocFacts, authorId: number): Subject {
  return { doc: facts, authorId: authorId, folderOwnerId: null, folderGrants: [], targetIsDemo: false };
}

export function folderSubject(ownerId: number, grants: GrantRole[]): Subject {
  return { doc: null, authorId: null, folderOwnerId: ownerId, folderGrants: grants.slice(), targetIsDemo: false };
}

export function demoSubject(isDemo: boolean): Subject {
  return { doc: null, authorId: null, folderOwnerId: null, folderGrants: [], targetIsDemo: isDemo };
}

// The capability table of docs/TDD.md section 8 plus the extra rules of docs/SPEC.md 6.1, row for row.
export function can(actor: Actor, action: Action, subject: Subject): boolean {
  if (actor.status !== "active") return false;
  const admin = actor.orgRole === "admin";
  const guest = actor.orgRole === "guest";

  if (action === "org.manage") return admin;
  if (action === "member.read_list") return !guest;
  if (action === "doc.create") return !guest;
  if (action === "folder.create") return !guest;
  if (action === "demo.act_as") {
    if (!admin) return false;
    return subject.targetIsDemo;
  }
  if (action === "folder.manage") {
    if (subject.folderOwnerId === null) return false;
    return subject.folderOwnerId === actor.memberId;
  }
  if (action === "folder.share") {
    if (subject.folderOwnerId === null) return false;
    return subject.folderOwnerId === actor.memberId;
  }
  if (action === "folder.read") {
    if (subject.folderOwnerId === actor.memberId) return true;
    return subject.folderGrants.length > 0;
  }

  const facts = subject.doc;
  if (facts === null) return false;
  const role = effectiveRole(actor, facts);
  let rank = 0;
  if (role !== null) rank = roleRank(role);
  const owner = rank === 4;

  if (action === "doc.list_meta") return admin;
  if (action === "doc.transfer") {
    if (owner) return true;
    return admin;
  }
  if (action === "doc.restore_trash") {
    if (owner) return true;
    return admin;
  }
  if (action === "doc.delete") return owner;
  if (facts.trashed) return false;

  if (action === "doc.read") return rank >= 1;
  if (action === "doc.export") return rank >= 1;
  if (action === "image.read") return rank >= 1;
  if (action === "doc.edit") return rank >= 3;
  if (action === "doc.history") return rank >= 3;
  if (action === "doc.restore_version") return rank >= 3;
  if (action === "doc.comment") return rank >= 2;
  if (action === "comment.edit_own") {
    if (rank < 2) return false;
    return subject.authorId === actor.memberId;
  }
  if (action === "thread.resolve") {
    if (rank >= 3) return true;
    if (rank < 2) return false;
    return subject.authorId === actor.memberId;
  }
  if (action === "comment.delete_any") return owner;
  if (action === "doc.share") return owner;
  if (action === "doc.trash") return owner;
  if (action === "lock.break") return owner;
  return false;
}

// The booleans the client receives for the open document (rule 7).
export function capsFor(actor: Actor, facts: DocFacts): Caps {
  const subject = docSubject(facts);
  return {
    read: can(actor, "doc.read", subject),
    edit: can(actor, "doc.edit", subject),
    comment: can(actor, "doc.comment", subject),
    history: can(actor, "doc.history", subject),
    share: can(actor, "doc.share", subject),
    exportDoc: can(actor, "doc.export", subject),
    trash: can(actor, "doc.trash", subject),
    breakLock: can(actor, "lock.break", subject),
  };
}

export type PersonState = { id: number; orgRole: OrgRole; status: MemberStatus };

// True when changing one person to (nextRole, nextStatus) would leave no active admin (docs/SPEC.md 6.2 "Admin").
export function wouldLeaveNoAdmin(people: PersonState[], changedId: number, nextRole: OrgRole, nextStatus: MemberStatus): boolean {
  let admins = 0;
  for (const p of people) {
    let role = p.orgRole;
    let status = p.status;
    if (p.id === changedId) {
      role = nextRole;
      status = nextStatus;
    }
    if (isActiveAdmin(role, status)) admins = admins + 1;
  }
  if (admins === 0) return true;
  return false;
}
