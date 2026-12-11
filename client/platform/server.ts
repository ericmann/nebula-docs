// The one door from the browser to the server (docs/SPEC.md 4). Every editor operation goes through the Server
// interface; the real transport (P3-30) and the harness's in-memory server both implement it.
import type { AnchorUpdate, Head, LockView, StaleDetail } from "../../sp/lib/types";

export type Server = {
  readHead(docId: number): Promise<Head>;
  save(docId: number, body: string, baseRev: number, wordCount: number, anchors: AnchorUpdate[]): Promise<{ rev: number }>;
  acquireLock(docId: number): Promise<LockView>;
  heartbeat(docId: number): Promise<LockView>;
  breakLock(docId: number): Promise<LockView>;
  releaseLock(docId: number): Promise<void>;
  rename(docId: number, title: string): Promise<void>;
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

function notWired(): Promise<never> {
  return Promise.reject(new ServerError(0, "not_wired", "The server is not wired yet."));
}

const unwired: Server = {
  readHead: () => notWired(),
  save: () => notWired(),
  acquireLock: () => notWired(),
  heartbeat: () => notWired(),
  breakLock: () => notWired(),
  releaseLock: () => notWired(),
  rename: () => notWired(),
  createDocument: () => notWired(),
  putImage: () => notWired(),
  imageUrl: (imageId: number) => `/api/img/${imageId}/`,
};

let current: Server = unwired;

export function getServer(): Server {
  return current;
}

export function setServer(server: Server): void {
  current = server;
}
