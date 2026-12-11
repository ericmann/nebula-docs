import { f, files, table } from "spacepress";
import { config } from "./lib/config";

// Every table is deny-all (docs/SPEC.md rule 6). Only sp/data/ reads them, through db.system.
const DENY = { read: false, create: false, update: false, delete: false };

// Application tables (docs/SPEC.md section 5, docs/TDD.md section 8 as amended by SPEC 5). Times are epoch seconds in
// integer columns ending At. Text in a unique key is .max(191): this file may import only spacepress and the
// dependency-free config, and the platform needs the literal. Additive only from the first publish (SPEC 6.8).

export const org = table(
  {
    name: f.text().max(191),
    joinCode: f.text().max(191),
    defaultGeneralAccess: f.select(["none", "viewer", "commenter", "editor"]).default(config.orgDefaults.generalAccess),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
);

export const accounts = table(
  {
    userId: f.integer().unique(),
    memberId: f.integer(),
    actingAsMemberId: f.integer().optional(),
  },
  { access: DENY },
).index(["memberId"]);

export const members = table(
  {
    displayName: f.text().max(191),
    orgRole: f.select(["admin", "member", "guest"]).default("member"),
    status: f.select(["pending", "active", "deactivated"]).default("pending"),
    isDemo: f.boolean().default(false),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["status"]);

export const folders = table(
  {
    name: f.text().max(191),
    parentId: f.integer().optional(),
    ownerId: f.integer(),
    trashedAt: f.integer().optional(),
    createdAt: f.integer().default(0),
    isDemo: f.boolean().default(false),
  },
  { access: DENY },
)
  .index(["ownerId"])
  .index(["parentId"]);

export const documents = table(
  {
    title: f.text().max(191),
    folderId: f.integer().optional(),
    ownerId: f.integer(),
    generalAccess: f.select(["none", "viewer", "commenter", "editor"]).default("none"),
    rev: f.integer().default(1),
    bodyKey: f.text().max(191).default(""),
    schemaVersion: f.integer().default(config.body.schemaVersion),
    sizeBytes: f.integer().default(0),
    wordCount: f.integer().default(0),
    paper: f.select(["letter", "a4"]).default(config.docDefaults.paper),
    orientation: f.select(["portrait", "landscape"]).default(config.docDefaults.orientation),
    marginTopMil: f.integer().default(config.docDefaults.marginMil),
    marginBottomMil: f.integer().default(config.docDefaults.marginMil),
    marginLeftMil: f.integer().default(config.docDefaults.marginMil),
    marginRightMil: f.integer().default(config.docDefaults.marginMil),
    headerText: f.text().max(191).default(""),
    footerKind: f.select(["number_center", "x_of_y_right", "none"]).default(config.docDefaults.footerKind),
    firstPageDifferent: f.boolean().default(config.docDefaults.firstPageDifferent),
    lockMemberId: f.integer().optional(),
    lockAt: f.integer().default(0),
    lastEditedBy: f.integer().default(0),
    lastSnapshotAt: f.integer().default(0),
    isTemplate: f.boolean().default(false),
    updatedAt: f.integer().default(0),
    createdAt: f.integer().default(0),
    trashedAt: f.integer().optional(),
    isDemo: f.boolean().default(false),
  },
  { access: DENY },
)
  .index(["ownerId"])
  .index(["folderId"]);

export const bodyChunks = table(
  {
    bodyKey: f.text().max(191),
    seq: f.integer(),
    body: f.text(),
  },
  { access: DENY },
).index(["bodyKey", "seq"], { unique: true });

export const snapshots = table(
  {
    documentId: f.integer(),
    rev: f.integer(),
    bodyKey: f.text().max(191),
    kind: f.select(["auto", "named", "pre_restore", "import"]).default("auto"),
    label: f.text().max(191).optional(),
    authorId: f.integer(),
    sizeBytes: f.integer().default(0),
    wordCount: f.integer().default(0),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["documentId", "createdAt"]);

export const grants = table(
  {
    targetKind: f.select(["doc", "folder"]),
    targetId: f.integer(),
    memberId: f.integer(),
    role: f.select(["viewer", "commenter", "editor"]),
    grantedBy: f.integer(),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
)
  .index(["targetKind", "targetId", "memberId"], { unique: true })
  .index(["memberId"]);

export const threads = table(
  {
    documentId: f.integer(),
    blockId: f.text().max(64),
    startOffset: f.integer().default(0),
    endOffset: f.integer().default(0),
    quote: f.text(),
    status: f.select(["open", "resolved"]).default("open"),
    authorId: f.integer(),
    revAtCreate: f.integer().default(0),
    resolvedBy: f.integer().optional(),
    resolvedAt: f.integer().default(0),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["documentId", "status"]);

export const comments = table(
  {
    threadId: f.integer(),
    authorId: f.integer(),
    body: f.text(),
    editedAt: f.integer().default(0),
    removedAt: f.integer().optional(), // the TDD's deletedAt: that name is reserved by the platform's softDelete (F3001)
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["threadId"]);

export const images = table(
  {
    documentId: f.integer(),
    mime: f.text().max(64),
    sizeBytes: f.integer().default(0),
    storageRef: f.text().max(191),
    uploadedBy: f.integer(),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["documentId"]);

// Image bytes (docs/spikes/README.md, "Image recipe": storage). The browser uploads here; images.storageRef holds the id.
export const imageFiles = files({
  accept: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  maxBytes: config.image.maxBytes,
  access: { create: "authenticated", read: "owner", delete: "owner" },
});

export const stars = table(
  {
    memberId: f.integer(),
    documentId: f.integer(),
  },
  { access: DENY },
).index(["memberId", "documentId"], { unique: true });

export const opens = table(
  {
    memberId: f.integer(),
    documentId: f.integer(),
    openedAt: f.integer().default(0),
  },
  { access: DENY },
).index(["memberId", "documentId"], { unique: true });

export const notifications = table(
  {
    memberId: f.integer(),
    kind: f.select(["shared", "comment", "reply", "resolved", "ownership"]),
    documentId: f.integer(),
    folderId: f.integer().optional(),
    threadId: f.integer().optional(),
    actorId: f.integer(),
    dedupeKey: f.text().max(191),
    readAt: f.integer().optional(),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["memberId", "dedupeKey"], { unique: true });

export const audit = table(
  {
    actorId: f.integer(),
    action: f.text().max(64),
    targetKind: f.text().max(32),
    targetId: f.integer().default(0),
    detail: f.text().max(191).default(""),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["createdAt"]);

// Spike S1 (docs/spikes/1-browser-server.md). Kept, unused, until the operator drops it (SPEC 6.8).
export const spike1Blobs = table(
  {
    tag: f.text().max(64),
    body: f.text(),
    size: f.integer().default(0),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
);

// Spike S2 (docs/spikes/2-large-text.md). Kept, unused.
export const spike2Texts = table(
  {
    tag: f.text().max(64),
    body: f.text(),
    size: f.integer().default(0),
  },
  { access: DENY },
);

export const spike2Atomic = table(
  {
    tag: f.text().max(64),
  },
  { access: DENY },
);

// Spike S3 (docs/spikes/3-image-bytes.md). Kept, unused.
export const spike3Images = files({
  accept: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  maxBytes: config.image.maxBytes,
  access: { create: "authenticated", read: "owner", delete: "owner" },
});

export const spike3Chunks = table(
  {
    tag: f.text().max(64),
    seq: f.integer().default(0),
    body: f.text(),
  },
  { access: DENY },
);
