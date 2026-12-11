// The converter worker (docs/SPEC.md 6.6; the digest's "Converter choice"): pandoc compiled to WebAssembly, run
// here so a conversion never blocks the page. Built by tools/build-client.mjs as its own file, convert-worker.js,
// with pandoc.wasm beside it. The only network request it makes is fetching that binary from its own directory
// (same origin, rule 19); the binary is instantiated from an ArrayBuffer (the digest's "Static recipe").
// Requests run one at a time; a request that pandoc cannot read answers code "unreadable".
import { createPandocInstance, type PandocInstance } from "pandoc-wasm-core";
import { BINARY_FILE, type ConvertFile, type ConvertRequest, type WorkerReply, type WorkerRequest } from "./converter";

const scope = self as unknown as DedicatedWorkerGlobalScope;

function reply(msg: WorkerReply): void {
  scope.postMessage(msg);
}

async function loadBinary(): Promise<PandocInstance> {
  const res = await fetch(new URL(BINARY_FILE, scope.location.href).href, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`The converter binary answered ${String(res.status)}.`);
  return await createPandocInstance(await res.arrayBuffer());
}

let instance: Promise<PandocInstance> = loadBinary();
instance.then(
  () => reply({ type: "ready" }),
  (e: unknown) => reply({ type: "failed", message: e instanceof Error ? e.message : "The converter could not be loaded." }),
);

class Unreadable extends Error {}

// A .docx is a zip archive: it starts with "PK".
function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

function blobOf(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy.buffer]);
}

async function run(pandoc: PandocInstance, request: ConvertRequest): Promise<{ output: Uint8Array | string; files: ConvertFile[] }> {
  const inName = request.from === "docx" ? "input.docx" : "input.html";
  const outName = request.to === "docx" ? "output.docx" : "output.html";
  const files: Record<string, Blob | string> = {};
  for (const f of request.files) files[f.name] = blobOf(f.bytes);
  if (request.from === "docx") {
    if (typeof request.input === "string" || !looksLikeZip(request.input)) throw new Unreadable("This file is not a Word document.");
    files[inName] = blobOf(request.input);
  } else {
    files[inName] = typeof request.input === "string" ? request.input : new TextDecoder().decode(request.input);
  }
  const options: Record<string, unknown> = { from: request.from, to: request.to, "input-files": [inName], "output-file": outName };
  if (request.from === "docx") options["extract-media"] = "media";
  if (request.referenceDoc !== null) {
    files["reference.docx"] = blobOf(request.referenceDoc);
    options["reference-doc"] = "reference.docx";
  }
  let result: Awaited<ReturnType<PandocInstance["convert"]>>;
  try {
    result = await pandoc.convert(options, null, files);
  } catch (e) {
    // pandoc exits through the runtime on a fatal error; start a fresh instance for the next request.
    instance = loadBinary();
    throw new Unreadable(e instanceof Error ? e.message : "The converter could not read the file.");
  }
  const out = result.files[outName];
  if (!(out instanceof Blob) || out.size === 0) throw new Unreadable(result.stderr.trim() || "The converter could not read the file.");
  const media: ConvertFile[] = [];
  for (const name of Object.keys(result.mediaFiles).sort()) {
    const blob = result.mediaFiles[name];
    if (blob !== undefined) media.push({ name, bytes: new Uint8Array(await blob.arrayBuffer()) });
  }
  const output = request.to === "html" ? await out.text() : new Uint8Array(await out.arrayBuffer());
  return { output, files: media };
}

let queue: Promise<void> = Promise.resolve();

scope.addEventListener("message", (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  if (msg.type !== "convert") return;
  queue = queue.then(async () => {
    let pandoc: PandocInstance;
    try {
      pandoc = await instance;
    } catch (err) {
      reply({ type: "error", id: msg.id, code: "unavailable", message: err instanceof Error ? err.message : "The converter could not be loaded." });
      return;
    }
    try {
      const { output, files } = await run(pandoc, msg.request);
      reply({ type: "result", id: msg.id, output, files });
    } catch (err) {
      // Anything pandoc cannot turn into output is an unreadable input.
      reply({ type: "error", id: msg.id, code: "unreadable", message: err instanceof Error ? err.message : "The converter could not read the file." });
    }
  });
});
