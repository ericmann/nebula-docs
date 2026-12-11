import { describe, expect, it } from "vitest";
import {
  accessLabel,
  effectiveRole,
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
import type { Actor, DocFacts } from "../../sp/lib/types";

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
