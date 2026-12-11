// The local harness (docs/SPEC.md section 4): the same client code on a static page, with the in-memory server.
import type { Editor } from "@tiptap/core";
import { mount } from "../../client/main";
import { setConverterBase } from "../../client/convert/converter";
import { exportDocx } from "../../client/convert/exportDocx";
import { exportHtml } from "../../client/convert/exportHtml";
import { importDocx, type ImportResult } from "../../client/convert/importDocx";
import { getServer, setServer } from "../../client/platform/server";
import type { DocSetup } from "../../sp/lib/types";
import a4 from "../../docs/fixtures/fidelity/a4-750.json";
import footnotes from "../../docs/fixtures/fidelity/footnotes.json";
import images from "../../docs/fixtures/fidelity/images.json";
import plain50 from "../../docs/fixtures/fidelity/plain-50.json";
import tables from "../../docs/fixtures/fidelity/tables.json";
import { createMemoryServer, emptyHead, type MemoryServer } from "./memoryServer";

// The page-fidelity fixtures (docs/fixtures/fidelity/), bundled into the harness only.
type Fixture = { setup: unknown; body: unknown; images: { imageId: number; mime: string; base64: string }[] };
const FIXTURES: Record<string, Fixture> = {
  "plain-50": plain50 as Fixture,
  tables: tables as Fixture,
  footnotes: footnotes as Fixture,
  images: images as Fixture,
  "a4-750": a4 as Fixture,
};

declare global {
  interface Window {
    nebulaHarness?: {
      mounted: boolean;
      editor: Editor | null;
      server: MemoryServer;
      failNext: (method: string, code: string) => void;
      setHead: MemoryServer["setHead"];
      setLockHolder: MemoryServer["setLockHolder"];
      calls: () => string[];
      emptyHead: typeof emptyHead;
      getServer: typeof getServer;
      loadFixture: (name: string) => Promise<void>;
      setViewer: MemoryServer["setViewer"];
      seedThreads: MemoryServer["seedThreads"];
      exportHtml: () => ReturnType<typeof exportHtml>;
      exportDocx: (setup: DocSetup, title: string) => Promise<void>;
      mount: typeof mount;
      importDocx: (bytes: number[], name: string, folderId: number | null) => Promise<{ result: ImportResult; messages: string[]; went: string[] }>;
    };
  }
}

const server = createMemoryServer();
setServer(server);

function bytesOf(base64: string): Uint8Array {
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// Makes document 1 the named fixture: its images go into the in-memory server first (their ids must come out as the
// fixture numbers them), then its body and setup become the head. Call before the editor mounts (?fixture=<name>).
async function loadFixture(name: string): Promise<void> {
  const fx = FIXTURES[name];
  if (fx === undefined) throw new Error(`no fixture ${name}`);
  for (const img of fx.images) {
    const { imageId } = await server.putImage(1, img.mime, bytesOf(img.base64));
    if (imageId !== img.imageId) throw new Error(`fixture ${name}: image ${img.imageId} stored as ${imageId}`);
  }
  const head = emptyHead(name);
  server.setHead(1, { ...head, body: JSON.stringify(fx.body), setup: fx.setup as DocSetup });
  const target = document.getElementById("nebula-root");
  if (target !== null) {
    target.dataset.docId = "1";
    target.dataset.caps = JSON.stringify(head.caps);
  }
}
window.nebulaHarness = {
  mounted: false,
  editor: null,
  server,
  failNext: server.failNext,
  setHead: server.setHead,
  setLockHolder: server.setLockHolder,
  calls: server.calls,
  emptyHead,
  getServer,
  loadFixture,
  setViewer: server.setViewer,
  seedThreads: server.seedThreads,
  // The Word export's HTML for the mounted editor (tests/editor/export-html.spec.ts).
  exportHtml: () => {
    const editor = window.nebulaHarness?.editor;
    if (!editor) return Promise.reject(new Error("the editor is not mounted"));
    return exportHtml(editor);
  },
  // The Word export (tests/editor/export-docx.spec.ts).
  exportDocx: (setup, title) => {
    const editor = window.nebulaHarness?.editor;
    if (!editor) return Promise.reject(new Error("the editor is not mounted"));
    return exportDocx(editor, setup, title);
  },
  // Mounts another element (a library root in tests/editor/import-export-controls.spec.ts).
  mount,
  // The Word import, with its messages and navigation recorded instead of shown (tests/editor/import-docx.spec.ts).
  importDocx: async (bytes, name, folderId) => {
    const messages: string[] = [];
    const went: string[] = [];
    const file = new File([new Uint8Array(bytes)], name, { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    const result = await importDocx(file, folderId, {
      message: (text, link) => messages.push(link === null ? text : `${text} ${link.href}`),
      go: (href) => went.push(href),
    });
    return { result, messages, went };
  },
};

// The converter's worker, binary and reference document are built into dist/client/ (published as /nebula/).
setConverterBase("../client/");

function start(): void {
  const root = document.getElementById("nebula-root");
  if (root && window.nebulaHarness) {
    const handle = mount(root);
    window.nebulaHarness.editor = handle.editor;
    window.nebulaHarness.mounted = true;
  }
}

const fixture = new URLSearchParams(window.location.search).get("fixture");
if (fixture !== null) void loadFixture(fixture).then(start);
else start();
