import { describe, expect, it } from "vitest";
import {
  accessLabel,
  authoredSubject,
  can,
  capsFor,
  demoSubject,
  docSubject,
  folderSubject,
  orgSubject,
  type Action,
  type Subject,
  wouldLeaveNoAdmin,
  effectiveRole,
  grantCanEdit,
  grantsAccess,
  isActive,
  isActiveAdmin,
  isAdmin,
  isDeactivatedStatus,
  isGuest,
  isPendingStatus,
  orgRoleLabel,
  roleLabel,
  roleRank,
  statusLabel,
} from "../../sp/lib/policy";
import type { Actor, DocFacts, DocRole, GrantRole, OrgRole } from "../../sp/lib/types";

const member = (over: Partial<Actor> = {}): Actor => ({ memberId: 2, orgRole: "member", status: "active", ...over });
const facts = (over: Partial<DocFacts> = {}): DocFacts => ({
  ownerId: 1,
  generalAccess: "none",
  docGrant: null,
  folderGrants: [],
  trashed: false,
  ...over,
});

describe("effectiveRole", () => {
  it("effectiveRole is null for pending and deactivated actors", () => {
    const f = facts({ ownerId: 2, docGrant: "editor", generalAccess: "editor" });
    expect(effectiveRole(member({ status: "pending" }), f)).toBeNull();
    expect(effectiveRole(member({ status: "deactivated" }), f)).toBeNull();
    expect(effectiveRole(member(), f)).toBe("owner");
  });

  it("the owner is owner whatever the grants say", () => {
    expect(effectiveRole(member(), facts({ ownerId: 2, docGrant: "viewer", folderGrants: ["commenter"] }))).toBe("owner");
    expect(effectiveRole(member({ orgRole: "guest" }), facts({ ownerId: 2 }))).toBe("owner");
  });

  it("the highest of document grant, folder grants and general access wins", () => {
    expect(effectiveRole(member(), facts({ docGrant: "viewer", folderGrants: ["editor", "commenter"] }))).toBe("editor");
    expect(effectiveRole(member(), facts({ docGrant: "commenter", generalAccess: "viewer" }))).toBe("commenter");
    expect(effectiveRole(member(), facts({ docGrant: "viewer", generalAccess: "editor" }))).toBe("editor");
    expect(effectiveRole(member(), facts({ folderGrants: ["viewer", "commenter"] }))).toBe("commenter");
    expect(effectiveRole(member(), facts())).toBeNull();
    expect(effectiveRole(member({ orgRole: "admin" }), facts())).toBeNull();
  });

  it("general access never applies to a guest", () => {
    const guest = member({ orgRole: "guest" });
    expect(effectiveRole(guest, facts({ generalAccess: "editor" }))).toBeNull();
    expect(effectiveRole(member({ orgRole: "admin" }), facts({ generalAccess: "commenter" }))).toBe("commenter");
  });

  it("a guest with a named grant gets that role", () => {
    const guest = member({ orgRole: "guest" });
    expect(effectiveRole(guest, facts({ docGrant: "viewer", generalAccess: "editor" }))).toBe("viewer");
    expect(effectiveRole(guest, facts({ folderGrants: ["commenter"] }))).toBe("commenter");
  });
});

describe("labels and helpers", () => {
  it("labels read exactly as the mock", () => {
    expect(["owner", "editor", "commenter", "viewer"].map((r) => roleLabel(r as "owner"))).toEqual([
      "Owner",
      "Can edit",
      "Can comment",
      "Can view",
    ]);
    expect(["none", "viewer", "commenter", "editor"].map((a) => accessLabel(a as "none"))).toEqual([
      "No access",
      "Can view",
      "Can comment",
      "Can edit",
    ]);
    expect(orgRoleLabel("admin")).toBe("Admin");
    expect(orgRoleLabel("member")).toBe("Member");
    expect(orgRoleLabel("guest")).toBe("Guest");
    expect(statusLabel("pending")).toBe("Pending");
    expect(statusLabel("active")).toBe("Active");
    expect(statusLabel("deactivated")).toBe("Deactivated");
  });

  it("isActiveAdmin is true only for an active admin", () => {
    expect(isActiveAdmin("admin", "active")).toBe(true);
    expect(isActiveAdmin("admin", "pending")).toBe(false);
    expect(isActiveAdmin("admin", "deactivated")).toBe(false);
    expect(isActiveAdmin("member", "active")).toBe(false);
    expect(isActiveAdmin("guest", "active")).toBe(false);
  });

  it("isActive", () => {
    expect(isActive(member())).toBe(true);
    expect(isActive(member({ status: "pending" }))).toBe(false);
    expect(isActive(member({ status: "deactivated" }))).toBe(false);
  });

  it("isAdmin", () => {
    expect(isAdmin(member({ orgRole: "admin" }))).toBe(true);
    expect(isAdmin(member())).toBe(false);
    expect(isAdmin(member({ orgRole: "guest" }))).toBe(false);
  });

  it("isGuest", () => {
    expect(isGuest(member({ orgRole: "guest" }))).toBe(true);
    expect(isGuest(member())).toBe(false);
    expect(isGuest(member({ orgRole: "admin" }))).toBe(false);
  });

  it("isPendingStatus", () => {
    expect(isPendingStatus("pending")).toBe(true);
    expect(isPendingStatus("active")).toBe(false);
    expect(isPendingStatus("deactivated")).toBe(false);
  });

  it("isDeactivatedStatus", () => {
    expect(isDeactivatedStatus("deactivated")).toBe(true);
    expect(isDeactivatedStatus("active")).toBe(false);
    expect(isDeactivatedStatus("pending")).toBe(false);
  });

  it("grantCanEdit is true only for an editor grant", () => {
    expect(grantCanEdit("editor")).toBe(true);
    expect(grantCanEdit("commenter")).toBe(false);
    expect(grantCanEdit("viewer")).toBe(false);
  });

  it("roleRank", () => {
    expect(roleRank("viewer")).toBeLessThan(roleRank("commenter"));
    expect(roleRank("commenter")).toBeLessThan(roleRank("editor"));
    expect(roleRank("editor")).toBeLessThan(roleRank("owner"));
    expect(roleRank("none")).toBeLessThan(roleRank("viewer"));
  });

  it("roleLabel", () => {
    expect(roleLabel("editor")).toBe("Can edit");
  });

  it("accessLabel", () => {
    expect(accessLabel("none")).toBe("No access");
  });

  it("orgRoleLabel", () => {
    expect(orgRoleLabel("guest")).toBe("Guest");
  });

  it("statusLabel", () => {
    expect(statusLabel("deactivated")).toBe("Deactivated");
  });

  it("grantsAccess", () => {
    expect(grantsAccess("none")).toBe(false);
    expect(grantsAccess("viewer")).toBe(true);
    expect(grantsAccess("commenter")).toBe(true);
    expect(grantsAccess("editor")).toBe(true);
  });
});

// ---- can and capsFor (P1-03) ----


type CellRole = DocRole | "none";
const DOC_ROLES: CellRole[] = ["owner", "editor", "commenter", "viewer", "none"];
const ORG_ROLES: OrgRole[] = ["admin", "member", "guest"];
const ME = 7;
const OTHER = 99;

function actorFor(orgRole: OrgRole): Actor {
  return { memberId: ME, orgRole, status: "active" };
}

function factsFor(role: CellRole): DocFacts {
  if (role === "owner") return facts({ ownerId: ME });
  if (role === "none") return facts({ ownerId: OTHER });
  return facts({ ownerId: OTHER, docGrant: role as GrantRole });
}

const FOLDER_ACTIONS: Action[] = ["folder.manage", "folder.share", "folder.read"];
const ORG_ACTIONS: Action[] = ["org.manage", "member.read_list", "doc.create", "folder.create", "demo.act_as"];

function subjectFor(action: Action, role: CellRole): Subject {
  if (FOLDER_ACTIONS.includes(action)) {
    if (role === "owner") return folderSubject(ME, []);
    if (role === "none") return folderSubject(OTHER, []);
    return folderSubject(OTHER, [role as GrantRole]);
  }
  if (ORG_ACTIONS.includes(action)) {
    if (action === "demo.act_as") return demoSubject(true);
    return orgSubject();
  }
  if (action === "comment.edit_own") return authoredSubject(factsFor(role), ME);
  if (action === "thread.resolve") return authoredSubject(factsFor(role), OTHER);
  return docSubject(factsFor(role));
}

// The expected answer, written from docs/TDD.md section 8 and docs/SPEC.md 6.1 independently of can().
const rankOf: Record<CellRole, number> = { none: 0, viewer: 1, commenter: 2, editor: 3, owner: 4 };
function expected(action: Action, role: CellRole, orgRole: OrgRole): boolean {
  const r = rankOf[role];
  const admin = orgRole === "admin";
  switch (action) {
    case "org.manage":
      return admin;
    case "member.read_list":
    case "doc.create":
    case "folder.create":
      return orgRole !== "guest";
    case "demo.act_as":
      return admin;
    case "folder.manage":
    case "folder.share":
      return role === "owner";
    case "folder.read":
      return role !== "none";
    case "doc.read":
    case "doc.export":
    case "image.read":
      return r >= 1;
    case "doc.edit":
    case "doc.history":
    case "doc.restore_version":
      return r >= 3;
    case "doc.comment":
    case "comment.edit_own":
      return r >= 2;
    case "thread.resolve":
      return r >= 3;
    case "comment.delete_any":
    case "doc.share":
    case "doc.trash":
    case "doc.delete":
    case "lock.break":
      return role === "owner";
    case "doc.restore_trash":
    case "doc.transfer":
      return role === "owner" || admin;
    case "doc.list_meta":
      return admin;
  }
}

const ALL_ACTIONS: Action[] = [
  "org.manage",
  "member.read_list",
  "doc.create",
  "doc.read",
  "doc.edit",
  "doc.comment",
  "thread.resolve",
  "comment.edit_own",
  "comment.delete_any",
  "doc.history",
  "doc.restore_version",
  "doc.share",
  "doc.export",
  "doc.trash",
  "doc.restore_trash",
  "doc.delete",
  "doc.transfer",
  "doc.list_meta",
  "lock.break",
  "folder.create",
  "folder.manage",
  "folder.share",
  "folder.read",
  "image.read",
  "demo.act_as",
];

describe("capability table", () => {
  const cases: [string, Action, CellRole, OrgRole][] = [];
  for (const action of ALL_ACTIONS) {
    for (const role of DOC_ROLES) {
      for (const orgRole of ORG_ROLES) cases.push([`${action} / ${role} / ${orgRole}`, action, role, orgRole]);
    }
  }
  it.each(cases)("%s", (_name, action, role, orgRole) => {
    expect(can(actorFor(orgRole), action, subjectFor(action, role))).toBe(expected(action, role, orgRole));
  });
});

describe("can, special rules", () => {
  it("a trashed document allows only restore, delete, transfer and list_meta", () => {
    const owner = actorFor("member");
    const admin = actorFor("admin");
    const trashed = facts({ ownerId: ME, trashed: true });
    const adminView = facts({ ownerId: OTHER, trashed: true });
    for (const action of ALL_ACTIONS) {
      if (FOLDER_ACTIONS.includes(action) || ORG_ACTIONS.includes(action)) continue;
      const allowed = ["doc.restore_trash", "doc.delete", "doc.transfer"].includes(action);
      expect(can(owner, action, authoredSubject(trashed, ME)), action).toBe(allowed);
      const adminAllowed = ["doc.restore_trash", "doc.transfer", "doc.list_meta"].includes(action);
      expect(can(admin, action, authoredSubject(adminView, ME)), `admin ${action}`).toBe(adminAllowed);
    }
  });

  it("an admin without a grant cannot read", () => {
    const admin = actorFor("admin");
    const s = docSubject(facts({ ownerId: OTHER }));
    expect(can(admin, "doc.read", s)).toBe(false);
    expect(can(admin, "doc.edit", s)).toBe(false);
    expect(can(admin, "image.read", s)).toBe(false);
    expect(can(admin, "doc.list_meta", s)).toBe(true);
  });

  it("a pending or deactivated actor can do nothing", () => {
    for (const status of ["pending", "deactivated"] as const) {
      const a: Actor = { memberId: ME, orgRole: "admin", status };
      for (const action of ALL_ACTIONS) {
        for (const role of DOC_ROLES) expect(can(a, action, subjectFor(action, role)), `${status} ${action} ${role}`).toBe(false);
      }
    }
  });

  it("thread.resolve for the author who can comment", () => {
    const a = actorFor("member");
    expect(can(a, "thread.resolve", authoredSubject(factsFor("commenter"), ME))).toBe(true);
    expect(can(a, "thread.resolve", authoredSubject(factsFor("commenter"), OTHER))).toBe(false);
    expect(can(a, "thread.resolve", authoredSubject(factsFor("viewer"), ME))).toBe(false);
    expect(can(a, "thread.resolve", authoredSubject(factsFor("editor"), OTHER))).toBe(true);
  });

  it("comment.edit_own only for the author", () => {
    const a = actorFor("member");
    expect(can(a, "comment.edit_own", authoredSubject(factsFor("commenter"), ME))).toBe(true);
    expect(can(a, "comment.edit_own", authoredSubject(factsFor("owner"), OTHER))).toBe(false);
    expect(can(a, "comment.edit_own", authoredSubject(factsFor("viewer"), ME))).toBe(false);
  });

  it("folder.read by owner or grant", () => {
    const a = actorFor("guest");
    expect(can(a, "folder.read", folderSubject(ME, []))).toBe(true);
    expect(can(a, "folder.read", folderSubject(OTHER, ["viewer"]))).toBe(true);
    expect(can(a, "folder.read", folderSubject(OTHER, []))).toBe(false);
    expect(can(a, "folder.manage", folderSubject(OTHER, ["editor"]))).toBe(false);
  });

  it("demo.act_as only for an admin and a demo target", () => {
    expect(can(actorFor("admin"), "demo.act_as", demoSubject(true))).toBe(true);
    expect(can(actorFor("admin"), "demo.act_as", demoSubject(false))).toBe(false);
    expect(can(actorFor("member"), "demo.act_as", demoSubject(true))).toBe(false);
  });

  it("capsFor mirrors can", () => {
    for (const role of DOC_ROLES) {
      for (const orgRole of ORG_ROLES) {
        for (const trashed of [false, true]) {
          const a = actorFor(orgRole);
          const f = { ...factsFor(role), trashed };
          const s = docSubject(f);
          expect(capsFor(a, f)).toEqual({
            read: can(a, "doc.read", s),
            edit: can(a, "doc.edit", s),
            comment: can(a, "doc.comment", s),
            history: can(a, "doc.history", s),
            share: can(a, "doc.share", s),
            exportDoc: can(a, "doc.export", s),
            trash: can(a, "doc.trash", s),
            breakLock: can(a, "lock.break", s),
          });
        }
      }
    }
    expect(capsFor(actorFor("member"), factsFor("viewer")).edit).toBe(false);
    expect(capsFor(actorFor("member"), factsFor("owner")).breakLock).toBe(true);
  });
});

describe("subject builders", () => {
  it("orgSubject", () => {
    expect(orgSubject()).toEqual({ doc: null, authorId: null, folderOwnerId: null, folderGrants: [], targetIsDemo: false });
  });
  it("docSubject", () => {
    const f = factsFor("editor");
    expect(docSubject(f).doc).toBe(f);
    expect(docSubject(f).authorId).toBeNull();
  });
  it("authoredSubject", () => {
    expect(authoredSubject(factsFor("viewer"), 5).authorId).toBe(5);
  });
  it("folderSubject", () => {
    const grants: GrantRole[] = ["viewer"];
    const s = folderSubject(3, grants);
    grants.push("editor");
    expect(s.folderOwnerId).toBe(3);
    expect(s.folderGrants).toEqual(["viewer"]);
  });
  it("demoSubject", () => {
    expect(demoSubject(true).targetIsDemo).toBe(true);
    expect(demoSubject(false).targetIsDemo).toBe(false);
  });
});

describe("wouldLeaveNoAdmin", () => {
  const people = [
    { id: 1, orgRole: "admin" as const, status: "active" as const },
    { id: 2, orgRole: "member" as const, status: "active" as const },
    { id: 3, orgRole: "admin" as const, status: "pending" as const },
  ];
  it("wouldLeaveNoAdmin is true when the last active admin is demoted", () => {
    expect(wouldLeaveNoAdmin(people, 1, "member", "active")).toBe(true);
  });
  it("wouldLeaveNoAdmin is true when the last active admin is deactivated", () => {
    expect(wouldLeaveNoAdmin(people, 1, "admin", "deactivated")).toBe(true);
  });
  it("wouldLeaveNoAdmin is false while another active admin remains", () => {
    const two = [...people, { id: 4, orgRole: "admin" as const, status: "active" as const }];
    expect(wouldLeaveNoAdmin(two, 1, "member", "active")).toBe(false);
    expect(wouldLeaveNoAdmin(people, 2, "guest", "active")).toBe(false);
    expect(wouldLeaveNoAdmin(people, 2, "admin", "active")).toBe(false);
  });
  it("a pending admin does not count", () => {
    expect(wouldLeaveNoAdmin(people, 1, "guest", "active")).toBe(true);
    expect(wouldLeaveNoAdmin(people, 3, "admin", "active")).toBe(false);
  });
});
