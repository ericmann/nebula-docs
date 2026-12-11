// An in-memory Server for the harness (docs/SPEC.md 4 "The harness"), with the server's own save rules and a fault
// API, so editor tests can force stale, no_lock and network failures without a publish.
import { ServerError, type Server } from "../../client/platform/server";
import { config } from "../../sp/lib/config";
import type { Anchor, AnchorUpdate, Caps, DocSetup, Head, LockView, ThreadView } from "../../sp/lib/types";
import { validatePageSetup } from "../../sp/lib/pagesetup";
import { validateBody, validateComment, validateHeaderText } from "../../sp/lib/validate";

// versions: every revision the document has had (the body, title and setup at that rev), for readSnapshot, with
// the kind and label the version list would show ("import" / "Imported from <file>" for importBody).
type Version = { body: string; rev: number; title: string; setup: DocSetup; kind: string; label: string };
// Threads as stored (who wrote what); mine, canDelete and canResolve are computed for the current viewer on read.
type StoredComment = { id: number; authorName: string; body: string; createdAt: number; edited: boolean; deleted: boolean };
type StoredThread = { id: number; anchor: Anchor; open: boolean; authorName: string; createdAt: number; comments: StoredComment[] };
type Doc = { head: Head; lockHolder: string | null; lastEditor: string; versions: Map<number, Version>; threads: StoredThread[] };

// The person the harness acts as: a name (for authorship) and the capabilities the server would give them. The
// owner is the one who may break the lock (lock.break is the owner's), and may delete anyone's comment.
export type Viewer = { name: string; caps: Caps };

function versionOf(head: Head, kind = "save", label = ""): Version {
  return { body: head.body, rev: head.rev, title: head.title, setup: { ...head.setup, page: { ...head.setup.page } }, kind, label };
}

function storedFrom(threads: ThreadView[]): StoredThread[] {
  return threads.map((t) => ({
    id: t.id,
    anchor: { ...t.anchor },
    open: t.open,
    authorName: t.authorName,
    createdAt: t.createdAt,
    comments: t.comments.map((c) => ({ id: c.id, authorName: c.authorName, body: c.body, createdAt: c.createdAt, edited: c.edited, deleted: c.deleted })),
  }));
}

function newDoc(head: Head): Doc {
  return { head, lockHolder: null, lastEditor: "", versions: new Map([[head.rev, versionOf(head)]]), threads: storedFrom(head.threads) };
}

export type MemoryServer = Server & {
  failNext(method: string, code: string): void;
  setHead(docId: number, head: Head): void;
  setLockHolder(docId: number, name: string | null): void;
  calls(): string[];
  saved(docId: number): string;
  images: Map<number, { mime: string; bytes: Uint8Array }>;
  setViewer(viewer: Viewer): void;
  seedThreads(docId: number, threads: ThreadView[]): void;
  // The document's versions, ascending rev.
  versions(docId: number): { rev: number; kind: string; label: string }[];
};

const ME = "You";

export function emptyHead(title: string): Head {
  const m = config.docDefaults.marginMil;
  return {
    body: `{"schemaVersion":${config.body.schemaVersion},"type":"doc","content":[]}`,
    rev: 1,
    title,
    caps: { read: true, edit: true, comment: true, history: true, share: true, exportDoc: true, trash: true, breakLock: true },
    setup: {
      page: { paper: "letter", orientation: "portrait", marginTopMil: m, marginBottomMil: m, marginLeftMil: m, marginRightMil: m },
      headerText: "",
      footerKind: "number_center",
      firstPageDifferent: true,
    },
    lock: { state: "free", holderName: "" },
    threads: [],
  };
}

export function createMemoryServer(): MemoryServer {
  const docs = new Map<number, Doc>();
  const faults = new Map<string, string>();
  const log: string[] = [];
  const images = new Map<number, { mime: string; bytes: Uint8Array }>();
  const imageUrls = new Map<number, string>();
  let nextDoc = 2;
  let nextImage = 1;
  docs.set(1, newDoc(emptyHead("Harness document")));

  function doc(id: number): Doc {
    const d = docs.get(id);
    if (!d) throw new ServerError(404, "not_found", "No such document.");
    return d;
  }

  async function call<T>(method: string, run: () => T): Promise<T> {
    log.push(method);
    const fault = faults.get(method);
    if (fault !== undefined) {
      faults.delete(method);
      if (fault === "network") throw new ServerError(0, "network", "The network failed.");
      throw new ServerError(fault === "stale" ? 409 : 400, fault, fault);
    }
    await Promise.resolve();
    return run();
  }

  let viewer: Viewer = { name: ME, caps: emptyHead("").caps };
  let nextThread = 1;
  let nextComment = 1;
  let tick = 1;

  function threadViews(d: Doc): ThreadView[] {
    const owner = viewer.caps.breakLock === true;
    return d.threads
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((t) => ({
        id: t.id,
        anchor: { ...t.anchor },
        open: t.open,
        authorName: t.authorName,
        createdAt: t.createdAt,
        canResolve: viewer.caps.edit === true || (t.authorName === viewer.name && viewer.caps.comment === true),
        comments: t.comments.map((c) => ({
          id: c.id,
          authorName: c.authorName,
          body: c.deleted ? "" : c.body,
          createdAt: c.createdAt,
          edited: c.edited,
          deleted: c.deleted,
          mine: c.authorName === viewer.name,
          canDelete: !c.deleted && (c.authorName === viewer.name || owner),
        })),
      }));
  }

  function checkBody(body: string): void {
    const codes = validateComment(body, config.limits.commentMax);
    if (codes.length > 0) throw new ServerError(422, "invalid_input", codes.join(","), codes);
  }

  function threadOf(d: Doc, threadId: number): StoredThread {
    const t = d.threads.find((x) => x.id === threadId);
    if (t === undefined) throw new ServerError(404, "not_found", "No such thread.");
    return t;
  }

  function commentOf(d: Doc, commentId: number): { thread: StoredThread; comment: StoredComment } {
    for (const thread of d.threads) {
      const comment = thread.comments.find((c) => c.id === commentId);
      if (comment !== undefined) return { thread, comment };
    }
    throw new ServerError(404, "not_found", "No such comment.");
  }

  function forbidden(): never {
    throw new ServerError(403, "forbidden", "You cannot do that.");
  }

  function lockView(d: Doc): LockView {
    if (d.lockHolder === null) return { state: "free", holderName: "" };
    if (d.lockHolder === ME) return { state: "mine", holderName: ME };
    return { state: "held", holderName: d.lockHolder };
  }

  return {
    readHead: (docId) =>
      call("readHead", () => {
        const d = doc(docId);
        return { ...d.head, lock: lockView(d), threads: threadViews(d) };
      }),
    save: (docId: number, body: string, baseRev: number, wordCount: number, anchors: AnchorUpdate[]) =>
      call("save", () => {
        const d = doc(docId);
        const codes = validateBody(body, config.body.maxBytes, config.body.schemaVersion);
        if (codes.length > 0) throw new ServerError(422, codes[0] === "too_large" ? "too_large" : "invalid_input", "Invalid body.", codes);
        if (d.lockHolder !== ME) throw new ServerError(409, "no_lock", "You do not hold the editing lock.");
        if (baseRev !== d.head.rev) {
          throw new ServerError(409, "stale", "A newer version was saved.", [], { headRev: d.head.rev, editorName: d.lastEditor || "Someone" });
        }
        void wordCount;
        // The refreshed anchor offsets apply to this document's own threads only.
        for (const a of anchors) {
          const t = d.threads.find((x) => x.id === a.threadId);
          if (t !== undefined) t.anchor = { ...t.anchor, start: a.start, end: a.end };
        }
        d.head = { ...d.head, body, rev: d.head.rev + 1 };
        d.versions.set(d.head.rev, versionOf(d.head));
        d.lastEditor = ME;
        return { rev: d.head.rev };
      }),
    acquireLock: (docId) =>
      call("acquireLock", () => {
        const d = doc(docId);
        if (d.lockHolder === null || d.lockHolder === ME) d.lockHolder = ME;
        return lockView(d);
      }),
    heartbeat: (docId) =>
      call("heartbeat", () => {
        const d = doc(docId);
        if (d.lockHolder === null) d.lockHolder = ME;
        return lockView(d);
      }),
    breakLock: (docId) =>
      call("breakLock", () => {
        const d = doc(docId);
        d.lockHolder = ME;
        return lockView(d);
      }),
    releaseLock: (docId) =>
      call("releaseLock", () => {
        const d = doc(docId);
        if (d.lockHolder === ME) d.lockHolder = null;
      }),
    rename: (docId, title) =>
      call("rename", () => {
        const d = doc(docId);
        d.head = { ...d.head, title };
      }),
    saveSetup: (docId, setup) =>
      call("saveSetup", () => {
        const d = doc(docId);
        // The server's own checks (docs/SPEC.md 6.5 "Page setup panel"): margins and text area within the limits.
        const codes = validatePageSetup(setup.page, config.page.marginMinMil, config.page.textMinMil).concat(
          validateHeaderText(setup.headerText, config.limits.headerMax),
        );
        if (codes.length > 0) throw new ServerError(422, "invalid_input", codes.join(","), codes);
        d.head = { ...d.head, setup: { ...setup, page: { ...setup.page } } };
      }),
    listThreads: (docId) => call("listThreads", () => threadViews(doc(docId))),
    createThread: (docId, anchor, body) =>
      call("createThread", () => {
        const d = doc(docId);
        if (viewer.caps.comment !== true) forbidden();
        checkBody(body);
        const at = tick++;
        d.threads.push({
          id: nextThread++,
          anchor: { ...anchor },
          open: true,
          authorName: viewer.name,
          createdAt: at,
          comments: [{ id: nextComment++, authorName: viewer.name, body: body.trim(), createdAt: at, edited: false, deleted: false }],
        });
        return threadViews(d);
      }),
    reply: (docId, threadId, body) =>
      call("reply", () => {
        const d = doc(docId);
        if (viewer.caps.comment !== true) forbidden();
        checkBody(body);
        const t = threadOf(d, threadId);
        t.comments.push({ id: nextComment++, authorName: viewer.name, body: body.trim(), createdAt: tick++, edited: false, deleted: false });
        return threadViews(d);
      }),
    editComment: (docId, commentId, body) =>
      call("editComment", () => {
        const d = doc(docId);
        const { comment } = commentOf(d, commentId);
        if (comment.deleted || comment.authorName !== viewer.name) forbidden();
        checkBody(body);
        comment.body = body.trim();
        comment.edited = true;
        return threadViews(d);
      }),
    deleteComment: (docId, commentId) =>
      call("deleteComment", () => {
        const d = doc(docId);
        const { thread, comment } = commentOf(d, commentId);
        if (comment.deleted) return threadViews(d);
        if (comment.authorName !== viewer.name && viewer.caps.breakLock !== true) forbidden();
        comment.deleted = true;
        comment.body = "";
        // A thread whose only comment is deleted is removed.
        if (thread.comments.length === 1) d.threads = d.threads.filter((x) => x.id !== thread.id);
        return threadViews(d);
      }),
    resolveThread: (docId, threadId) =>
      call("resolveThread", () => {
        const d = doc(docId);
        const t = threadOf(d, threadId);
        if (!(viewer.caps.edit === true || (t.authorName === viewer.name && viewer.caps.comment === true))) forbidden();
        t.open = false;
        return threadViews(d);
      }),
    reopenThread: (docId, threadId) =>
      call("reopenThread", () => {
        const d = doc(docId);
        const t = threadOf(d, threadId);
        if (!(viewer.caps.edit === true || (t.authorName === viewer.name && viewer.caps.comment === true))) forbidden();
        t.open = true;
        return threadViews(d);
      }),
    // Only a document still at its first revision takes an imported body (docs/SPEC.md 6.6 "Import").
    importBody: (docId, body, wordCount, fileName) =>
      call("importBody", () => {
        const d = doc(docId);
        if (viewer.caps.edit !== true) forbidden();
        const codes = validateBody(body, config.body.maxBytes, config.body.schemaVersion);
        if (codes.length > 0) throw new ServerError(422, codes[0] === "too_large" ? "too_large" : "invalid_input", "Invalid body.", codes);
        let first = d.head.rev;
        for (const rev of d.versions.keys()) if (rev < first) first = rev;
        if (d.head.rev !== first) throw new ServerError(409, "not_new", "This document already has saves.");
        void wordCount;
        d.head = { ...d.head, body, rev: d.head.rev + 1 };
        d.versions.set(d.head.rev, versionOf(d.head, "import", `Imported from ${fileName}`));
        d.lastEditor = ME;
        return { rev: d.head.rev };
      }),
    readSnapshot: (docId, rev) =>
      call("readSnapshot", () => {
        const v = doc(docId).versions.get(rev);
        if (v === undefined) throw new ServerError(404, "not_found", "No such version.");
        return { body: v.body, rev: v.rev, title: v.title, setup: { ...v.setup, page: { ...v.setup.page } } };
      }),
    createDocument: (title) =>
      call("createDocument", () => {
        const id = nextDoc++;
        docs.set(id, newDoc(emptyHead(title || "Untitled document")));
        return { id };
      }),
    putImage: (docId, mime, bytes) =>
      call("putImage", () => {
        doc(docId);
        // The server's own checks (docs/SPEC.md 6.2 "Images"): an allowed type within the size limit.
        if (!config.image.types.includes(mime)) throw new ServerError(422, "bad_type", "This kind of file is not accepted.");
        if (bytes.length > config.image.maxBytes) throw new ServerError(422, "too_large", "The image is too large.");
        const imageId = nextImage++;
        images.set(imageId, { mime, bytes });
        return { imageId };
      }),
    // A Blob URL of the stored bytes, made once per image so every render of it shares one URL.
    imageUrl: (imageId) => {
      const known = imageUrls.get(imageId);
      if (known !== undefined) return known;
      const img = images.get(imageId);
      if (!img) return "";
      const url = URL.createObjectURL(new Blob([img.bytes as BlobPart], { type: img.mime }));
      imageUrls.set(imageId, url);
      return url;
    },
    failNext: (method, code) => {
      faults.set(method, code);
    },
    setHead: (docId, head) => {
      const d = docs.get(docId);
      if (d) {
        d.head = head;
        d.versions.set(head.rev, versionOf(head));
        if (head.threads.length > 0) d.threads = storedFrom(head.threads);
      } else docs.set(docId, newDoc(head));
    },
    setViewer: (next) => {
      viewer = { name: next.name, caps: { ...next.caps } };
    },
    seedThreads: (docId, threads) => {
      const d = doc(docId);
      d.threads = storedFrom(threads);
      for (const t of threads) {
        if (t.id >= nextThread) nextThread = t.id + 1;
        for (const c of t.comments) if (c.id >= nextComment) nextComment = c.id + 1;
      }
    },
    setLockHolder: (docId, name) => {
      const d = doc(docId);
      d.lockHolder = name;
      if (name !== null && name !== ME) d.lastEditor = name;
    },
    versions: (docId) =>
      Array.from(doc(docId).versions.values())
        .sort((a, b) => a.rev - b.rev)
        .map((v) => ({ rev: v.rev, kind: v.kind, label: v.label })),
    calls: () => log.slice(),
    saved: (docId) => doc(docId).head.body,
    images,
  };
}
