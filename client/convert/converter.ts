// The converter wrapper (docs/SPEC.md 6.6 "Converter loading", "Import", "Export"; the digest's "Converter
// choice"): one Web Worker running pandoc, started on the first convert() and reused for the session. The worker and
// its binary are separate files beside the bundle (/nebula/convert-worker.js, /nebula/pandoc.wasm), fetched from
// the same origin only on first use (rule 19). Nothing is sent to the server during a conversion.
// While the worker loads its binary for the first time, onConverterLoading listeners hear `true`, then `false`;
// client/ui/converterProgress.ts draws the line for them (the caller wires the two together).

export type ConvertFile = { name: string; bytes: Uint8Array };

export type ConvertRequest = {
  from: "docx" | "html";
  to: "html" | "docx";
  input: Uint8Array | string;
  files: ConvertFile[];
  referenceDoc: Uint8Array | null;
};

export type ConvertResult = { output: Uint8Array | string; files: ConvertFile[] };

// The one error convert() rejects with. code is "unreadable" when the input cannot be parsed, "unavailable" when
// the converter itself could not be loaded.
export class ConvertError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ConvertError";
    this.code = code;
  }
}

// Messages between this file and client/convert/worker.ts.
export type WorkerRequest = { type: "convert"; id: number; request: ConvertRequest };
export type WorkerReply =
  | { type: "ready" }
  | { type: "failed"; message: string }
  | { type: "result"; id: number; output: Uint8Array | string; files: ConvertFile[] }
  | { type: "error"; id: number; code: string; message: string };

export const WORKER_FILE = "convert-worker.js";
export const BINARY_FILE = "pandoc.wasm";

// Where the worker is published: the bundle's own directory on the Space (the digest's "Static recipe").
let base = "/nebula/";

/** Points the converter at another directory holding convert-worker.js and pandoc.wasm (the harness). */
export function setConverterBase(url: string): void {
  base = url.endsWith("/") ? url : url + "/";
}

/** The URL of a file published beside the worker (the binary, the reference document). */
export function converterAssetUrl(file: string): string {
  return base + file;
}

type Pending = { resolve: (r: ConvertResult) => void; reject: (e: ConvertError) => void };

let worker: Worker | null = null;
let loading = false;
let nextId = 1;
const pending = new Map<number, Pending>();
const listeners = new Set<(loading: boolean) => void>();

function setLoading(on: boolean): void {
  if (on === loading) return;
  loading = on;
  for (const fn of listeners) fn(on);
}

/** Calls fn(true) when the converter starts loading for the first time and fn(false) when it is ready (or failed). */
export function onConverterLoading(fn: (loading: boolean) => void): () => void {
  listeners.add(fn);
  if (loading) fn(true);
  return () => {
    listeners.delete(fn);
  };
}

// Drops the worker after a load failure, so the next convert() tries again.
function fail(message: string): void {
  const w = worker;
  worker = null;
  w?.terminate();
  setLoading(false);
  const all = Array.from(pending.values());
  pending.clear();
  for (const p of all) p.reject(new ConvertError("unavailable", message));
}

function start(): Worker {
  const w = new Worker(base + WORKER_FILE);
  worker = w;
  setLoading(true);
  w.addEventListener("message", (e: MessageEvent<WorkerReply>) => {
    const msg = e.data;
    if (msg.type === "ready") {
      setLoading(false);
      return;
    }
    if (msg.type === "failed") {
      fail(msg.message || "The converter could not be loaded.");
      return;
    }
    const p = pending.get(msg.id);
    if (p === undefined) return;
    pending.delete(msg.id);
    if (msg.type === "result") p.resolve({ output: msg.output, files: msg.files });
    else p.reject(new ConvertError(msg.code, msg.message));
  });
  w.addEventListener("error", (e) => {
    e.preventDefault();
    fail("The converter could not be loaded.");
  });
  return w;
}

/** Converts between .docx and HTML in the worker; starts the worker on the first call. */
export function convert(request: ConvertRequest): Promise<ConvertResult> {
  const w = worker ?? start();
  const id = nextId++;
  return new Promise<ConvertResult>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const message: WorkerRequest = { type: "convert", id, request };
    w.postMessage(message);
  });
}
