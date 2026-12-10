// The shared types of docs/SPEC.md section 6.1 ("sp/lib/types.ts"). client/ imports this file (rule 17).
export type OrgRole = "admin" | "member" | "guest";
export type MemberStatus = "pending" | "active" | "deactivated";
export type DocRole = "owner" | "editor" | "commenter" | "viewer";
export type GrantRole = "viewer" | "commenter" | "editor";
export type Access = "none" | "viewer" | "commenter" | "editor";

export type Actor = { memberId: number; orgRole: OrgRole; status: MemberStatus };

// folderGrants are the actor's own grants on the document's ancestor folders, nearest first.
export type DocFacts = {
  ownerId: number;
  generalAccess: Access;
  docGrant: GrantRole | null;
  folderGrants: GrantRole[];
  trashed: boolean;
};

// The booleans sent to the client for the open document. The client never decides access (rule 7).
export type Caps = {
  read: boolean;
  edit: boolean;
  comment: boolean;
  history: boolean;
  share: boolean;
  exportDoc: boolean;
  trash: boolean;
  breakLock: boolean;
};
