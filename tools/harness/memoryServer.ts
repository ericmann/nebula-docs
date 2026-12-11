// An in-memory Server for the harness (docs/SPEC.md 4 "The harness"), with the server's own save rules and a fault
// API, so editor tests can force stale, no_lock and network failures without a publish.
import { ServerError, type Server } from "../../client/platform/server";
import { config } from "../../sp/lib/config";
import type { AnchorUpdate, DocSetup, Head, LockView } from "../../sp/lib/types";
import { validatePageSetup } from "../../sp/lib/pagesetup";
import { validateBody, validateHeaderText } from "../../sp/lib/validate";

// versions: every revision the document has had (the body, title and setup at that rev), for readSnapshot.
type Version = { body: string; rev: number; title: string; setup: DocSetup };
type Doc = { head: Head; lockHolder: string | null; lastEditor: string; versions: Map<number, Version> };

function versionOf(head: Head): Version {
  return { body: head.body, rev: head.rev, title: head.title, setup: { ...head.setup, page: { ...head.setup.page } } };
}

function newDoc(head: Head): Doc {
  return { head, lockHolder: null, lastEditor: "", versions: new Map([[head.rev, versionOf(head)]]) };
}

export type MemoryServer = Server & {
  failNext(method: string, code: string): void;
  setHead(docId: number, head: Head): void;
  setLockHolder(docId: number, name: string | null): void;
  calls(): string[];
  saved(docId: number): string;
  images: Map<number, { mime: string; bytes: Uint8Array }>;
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

  function lockView(d: Doc): LockView {
    if (d.lockHolder === null) return { state: "free", holderName: "" };
    if (d.lockHolder === ME) return { state: "mine", holderName: ME };
    return { state: "held", holderName: d.lockHolder };
  }

  return {
    readHead: (docId) =>
      call("readHead", () => {
        const d = doc(docId);
        return { ...d.head, lock: lockView(d) };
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
        void anchors;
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
      } else docs.set(docId, newDoc(head));
    },
    setLockHolder: (docId, name) => {
      const d = doc(docId);
      d.lockHolder = name;
      if (name !== null && name !== ME) d.lastEditor = name;
    },
    calls: () => log.slice(),
    saved: (docId) => doc(docId).head.body,
    images,
  };
}
