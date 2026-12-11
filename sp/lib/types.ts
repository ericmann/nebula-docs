// The shared types of docs/SPEC.md section 6.1 ("sp/lib/types.ts"). client/ imports this file (rule 17).
import type { PageSetup } from "./pagesetup";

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

// ---- The document head and its parts (docs/SPEC.md 6.2 "Reading", 6.4). Shared by server and client. ----

export type FooterKind = "number_center" | "x_of_y_right" | "none";

export type DocSetup = { page: PageSetup; headerText: string; footerKind: FooterKind; firstPageDifferent: boolean };

export type LockState = "free" | "mine" | "held" | "expired";

export type LockView = { state: LockState; holderName: string };

export type Anchor = { blockId: string; start: number; end: number; quote: string };

export type AnchorUpdate = { threadId: number; start: number; end: number };

// mine, canDelete and canResolve are decided on the server (rule 7): the client only reads them.
export type CommentView = {
  id: number;
  authorName: string;
  body: string;
  createdAt: number;
  edited: boolean;
  deleted: boolean;
  mine: boolean;
  canDelete: boolean;
};

export type ThreadView = {
  id: number;
  anchor: Anchor;
  open: boolean;
  authorName: string;
  createdAt: number;
  canResolve: boolean;
  comments: CommentView[];
};

export type Head = {
  body: string;
  rev: number;
  title: string;
  caps: Caps;
  setup: DocSetup;
  lock: LockView;
  threads: ThreadView[];
};

export type StaleDetail = { headRev: number; editorName: string };

export type VersionRow = {
  rev: number;
  kind: string;
  label: string;
  authorName: string;
  wordCount: number;
  createdAt: number;
  current: boolean;
};
