// The one door from the browser to the server (docs/SPEC.md 4). Every editor operation goes through the Server
// interface; the real transport (P3-30) and the harness's in-memory server both implement it.
import type { Anchor, AnchorUpdate, DocSetup, Head, LockView, StaleDetail, ThreadView } from "../../sp/lib/types";

export type Server = {
  readHead(docId: number): Promise<Head>;
  save(docId: number, body: string, baseRev: number, wordCount: number, anchors: AnchorUpdate[]): Promise<{ rev: number }>;
  acquireLock(docId: number): Promise<LockView>;
  heartbeat(docId: number): Promise<LockView>;
  breakLock(docId: number): Promise<LockView>;
  releaseLock(docId: number): Promise<void>;
  rename(docId: number, title: string): Promise<void>;
  saveSetup(docId: number, setup: DocSetup): Promise<void>;
  readSnapshot(docId: number, rev: number): Promise<{ body: string; rev: number; title: string; setup: DocSetup }>;
  // Threads (docs/SPEC.md 6.2 "Threads"): each answers the document's full, fresh list, open and resolved,
  // ascending thread id.
  listThreads(docId: number): Promise<ThreadView[]>;
  createThread(docId: number, anchor: Anchor, body: string): Promise<ThreadView[]>;
  reply(docId: number, threadId: number, body: string): Promise<ThreadView[]>;
  editComment(docId: number, commentId: number, body: string): Promise<ThreadView[]>;
  deleteComment(docId: number, commentId: number): Promise<ThreadView[]>;
  resolveThread(docId: number, threadId: number): Promise<ThreadView[]>;
  reopenThread(docId: number, threadId: number): Promise<ThreadView[]>;
  // doc.importBody: fills a document still at its first revision with an imported body and records a version of
  // kind "import" labeled "Imported from <fileName>" (docs/SPEC.md 6.6 "Import").
  importBody(docId: number, body: string, wordCount: number, fileName: string): Promise<{ rev: number }>;
  createDocument(title: string, folderId: number | null): Promise<{ id: number }>;
  putImage(docId: number, mime: string, bytes: Uint8Array): Promise<{ imageId: number }>;
  imageUrl(imageId: number): string;
};

// The only error a Server method rejects with. code is the server's code without the platform's "sp_" prefix,
// or "network" when the request never got an answer.
export class ServerError extends Error {
  readonly status: number;
  readonly code: string;
  readonly codes: string[];
  readonly detail: StaleDetail | null;
  constructor(status: number, code: string, message: string, codes: string[] = [], detail: StaleDetail | null = null) {
    super(message);
    this.name = "ServerError";
    this.status = status;
    this.code = code;
    this.codes = codes;
    this.detail = detail;
  }
}

// The real transport (docs/spikes/README.md "Transport recipe"): the platform's abilities endpoint, same origin,
// relative URLs only (rule 19), with the bound form's nonce as X-WP-Nonce. Save protocol is "single": one doc.save
// call carries the whole body, so there is no appendPart/commit here.
const APP = "nebula-docs";

function abilityUrl(name: string): string {
  // docSave -> doc-save
  return `/wp-json/wp-abilities/v1/abilities/${APP}/${name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}/run`;
}

function nonce(): string {
  const field = document.querySelector<HTMLInputElement>("form[data-nebula-nonce] input[name=_wpnonce]");
  return field ? field.value : "";
}

type ErrorBody = { code?: unknown; message?: unknown };

function parseJson(text: string): unknown {
  if (text === "") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function staleDetailFrom(message: string): { text: string; detail: StaleDetail | null } {
  const parsed = parseJson(message) as { text?: unknown; headRev?: unknown; editorName?: unknown } | null;
  if (parsed === null || typeof parsed !== "object") return { text: message, detail: null };
  const headRev = Number(parsed.headRev);
  if (!Number.isInteger(headRev)) return { text: message, detail: null };
  return {
    text: typeof parsed.text === "string" ? parsed.text : "A newer version was saved.",
    detail: { headRev, editorName: typeof parsed.editorName === "string" ? parsed.editorName : "" },
  };
}

// Maps a failed answer to the one error type. The code arrives as data.code with the platform's "sp_" prefix; an
// Invalid's codes arrive comma-joined in the message; a stale Conflict's detail arrives as JSON in the message.
export function errorFromResponse(status: number, text: string): ServerError {
  if (status === 429) return new ServerError(429, "rate_limited", "Too many requests. Try again in a minute.");
  const data = parseJson(text) as ErrorBody | null;
  const rawCode = data !== null && typeof data === "object" && data.code !== undefined ? String(data.code) : "";
  const code = rawCode.replace(/^sp_/, "");
  const message = data !== null && typeof data === "object" && typeof data.message === "string" ? data.message : "";
  if (status === 409) {
    if (code === "stale") {
      const stale = staleDetailFrom(message);
      return new ServerError(409, "stale", stale.text, [], stale.detail);
    }
    return new ServerError(409, code === "" ? "conflict" : code, message || "The request conflicts with the current state.");
  }
  if (status === 422) {
    const codes = message
      .split(",")
      .map((c) => c.trim())
      .filter((c) => /^[a-z0-9_]+$/.test(c));
    return new ServerError(422, code === "" ? "invalid_input" : code, message || "The input was not accepted.", codes);
  }
  if (status === 403) return new ServerError(403, "forbidden", message || "You cannot do that.");
  if (status === 404) return new ServerError(404, "not_found", message || "Not found.");
  return new ServerError(status, "network", message || "The server did not answer.");
}

async function send(url: string, init: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw new ServerError(0, "network", e instanceof Error ? e.message : "The network failed.");
  }
  let text = "";
  try {
    text = await res.text();
  } catch (e) {
    throw new ServerError(0, "network", e instanceof Error ? e.message : "The network failed.");
  }
  if (!res.ok) throw errorFromResponse(res.status, text);
  return parseJson(text);
}

function callMutation(name: string, input: object, keepalive = false): Promise<unknown> {
  return send(abilityUrl(name), {
    method: "POST",
    credentials: "same-origin",
    keepalive,
    headers: { "content-type": "application/json", accept: "application/json", "x-wp-nonce": nonce() },
    body: JSON.stringify({ input }),
  });
}

function callQuery(name: string, input: Record<string, string | number>): Promise<unknown> {
  const qs = new URLSearchParams();
  for (const key in input) qs.set(`input[${key}]`, String(input[key]));
  return send(`${abilityUrl(name)}?${qs.toString()}`, {
    method: "GET",
    credentials: "same-origin",
    headers: { accept: "application/json", "x-wp-nonce": nonce() },
  });
}

function extensionFor(mime: string): string {
  const sub = mime.split("/")[1] ?? "bin";
  if (sub === "jpeg") return "jpg";
  if (sub === "svg+xml") return "svg";
  return sub.replace(/[^a-z0-9]/g, "") || "bin";
}

// Image recipe: upload the bytes to the private imageFiles bucket, then attach the file with img.put.
async function uploadImage(mime: string, bytes: Uint8Array): Promise<number> {
  const form = new FormData();
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  form.append("file", new Blob([copy.buffer], { type: mime }), `image.${extensionFor(mime)}`);
  const data = (await send("/wp-json/spacepress/v1/files/imageFiles", {
    method: "POST",
    credentials: "same-origin",
    headers: { accept: "application/json", "x-wp-nonce": nonce() },
    body: form,
  })) as { id?: unknown; data?: { id?: unknown } } | null;
  // The files endpoint answers {data: {id, ...}}; a bare {id} is accepted too.
  let id = NaN;
  if (data !== null && typeof data === "object") id = Number(data.data !== undefined && data.data !== null ? data.data.id : data.id);
  if (!Number.isInteger(id) || id < 1) throw new ServerError(0, "network", "The upload did not return a file id.");
  return id;
}

// Thread operations (sp/actions/threads.ts): each answers the document's fresh ThreadView[]. A non-array answer
// is treated as an unanswered request rather than handed to the UI.
function threadsFrom(data: unknown): ThreadView[] {
  if (!Array.isArray(data)) throw new ServerError(0, "network", "The server did not answer with the comments.");
  return data as ThreadView[];
}

export const realServer: Server = {
  listThreads: async (docId) => threadsFrom(await callQuery("threadList", { documentId: docId })),
  createThread: async (docId, anchor, body) =>
    threadsFrom(
      await callMutation("threadCreate", {
        documentId: docId,
        blockId: anchor.blockId,
        start: anchor.start,
        end: anchor.end,
        quote: anchor.quote,
        body,
      }),
    ),
  reply: async (docId, threadId, body) => threadsFrom(await callMutation("threadReply", { documentId: docId, threadId, body })),
  editComment: async (docId, commentId, body) =>
    threadsFrom(await callMutation("commentEdit", { documentId: docId, commentId, body })),
  deleteComment: async (docId, commentId) => threadsFrom(await callMutation("commentDelete", { documentId: docId, commentId })),
  resolveThread: async (docId, threadId) => threadsFrom(await callMutation("threadResolve", { documentId: docId, threadId })),
  reopenThread: async (docId, threadId) => threadsFrom(await callMutation("threadReopen", { documentId: docId, threadId })),
  readHead: async (docId) => (await callQuery("docHead", { id: docId })) as Head,
  save: async (docId, body, baseRev, wordCount, anchors) =>
    (await callMutation("docSave", { id: docId, body, baseRev, wordCount, anchors })) as { rev: number },
  acquireLock: async (docId) => (await callMutation("docLockAcquire", { id: docId })) as LockView,
  heartbeat: async (docId) => (await callMutation("docLockHeartbeat", { id: docId })) as LockView,
  breakLock: async (docId) => (await callMutation("docLockBreak", { id: docId })) as LockView,
  // Called from pagehide: keepalive lets the request outlive the closing page (sendBeacon cannot carry the nonce).
  releaseLock: async (docId) => {
    await callMutation("docLockRelease", { id: docId }, true);
  },
  rename: async (docId, title) => {
    await callMutation("docRename", { id: docId, title });
  },
  saveSetup: async (docId, setup) => {
    await callMutation("docSaveSetup", { id: docId, setup });
  },
  readSnapshot: async (docId, rev) =>
    (await callQuery("docSnapshot", { id: docId, rev })) as { body: string; rev: number; title: string; setup: DocSetup },
  importBody: async (docId, body, wordCount, fileName) =>
    (await callMutation("docImportBody", { id: docId, body, wordCount, fileName })) as { rev: number },
  createDocument: async (title, folderId) => (await callMutation("docCreate", { title, folderId })) as { id: number },
  putImage: async (docId, mime, bytes) => {
    const fileId = await uploadImage(mime, bytes);
    return (await callMutation("imgPut", { documentId: docId, fileId })) as { imageId: number };
  },
  imageUrl: (imageId: number) => `/api/img/${imageId}/`,
};

let current: Server = realServer;

export function getServer(): Server {
  return current;
}

export function setServer(server: Server): void {
  current = server;
}
