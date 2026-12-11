// "Import .docx" (docs/SPEC.md 6.6 "Import"): the converter turns the file into HTML, the editor's schema parser turns
// that into a document (client/editor/parseHtml.ts, rule 11), and the result becomes a new document titled from the
// file name: created, its images uploaded through putImage, its body stored with importBody (a version of kind
// import). A file pandoc cannot read creates nothing. A failure after the document exists says so, with a link to it.
// Text is set with textContent only (rule 11); every request is same origin (rule 19).
import type { Node as PMNode } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import { config } from "../../sp/lib/config";
import { toAsciiJson } from "../lib/ascii";
import { countWords } from "../lib/words";
import { parseHtml, withFreshIds } from "../editor/parseHtml";
import { getServer, ServerError } from "../platform/server";
import { convert, ConvertError, type ConvertFile } from "./converter";

export const UNREADABLE_TEXT = "This file could not be read as a Word document.";
export const UNFINISHED_TEXT = "The import did not finish.";
export const UNAVAILABLE_TEXT = "The converter could not be loaded. Try again.";
export const IMAGE_TOO_LARGE_TEXT = "[Image left out: too large]";
export const IMAGE_UNSUPPORTED_TEXT = "[Image left out: unsupported format]";

export type ImportUi = {
  // Shows a sentence, with a link when given (the partial document).
  message: (text: string, link: { href: string; text: string } | null) => void;
  // Goes to the new document.
  go: (href: string) => void;
};

export type ImportResult = { ok: true; id: number } | { ok: false; id: number | null; message: string };

const MIME_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

// The default message line: one role="alert" paragraph at the end of the page, reused.
function defaultMessage(text: string, link: { href: string; text: string } | null): void {
  let line = document.getElementById("nebula-import-message");
  if (line === null) {
    line = document.createElement("p");
    line.id = "nebula-import-message";
    line.className = "nebula-import-message";
    line.setAttribute("role", "alert");
    document.body.appendChild(line);
  }
  line.textContent = text;
  if (link !== null) {
    line.appendChild(document.createTextNode(" "));
    const a = document.createElement("a");
    a.href = link.href;
    a.textContent = link.text;
    line.appendChild(a);
  }
}

const DEFAULT_UI: ImportUi = {
  message: defaultMessage,
  go: (href) => {
    window.location.assign(href);
  },
};

/** The new document's title: the file name without its extension. */
export function titleFromFileName(name: string): string {
  const base = name.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "").trim();
  return base === "" ? "Untitled document" : base;
}

function mimeOf(name: string): string | null {
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  return MIME_BY_EXTENSION[ext] ?? null;
}

// The converter's file for an img src (pandoc writes the extracted path, sometimes with a leading "./").
function fileFor(files: ConvertFile[], src: string): ConvertFile | null {
  const clean = decodeURIComponent(src).replace(/^\.\//, "");
  for (const f of files) if (f.name === clean) return f;
  for (const f of files) if (clean.endsWith("/" + f.name) || f.name.endsWith("/" + clean)) return f;
  return null;
}

type Placed = { imageId: number } | { leftOut: string };

// Uploads each image of the document once; an image the server cannot take is left out with a sentence.
async function uploadImages(docId: number, sources: string[], files: ConvertFile[]): Promise<Placed[]> {
  const out: Placed[] = [];
  for (const src of sources) {
    const file = fileFor(files, src);
    const mime = file === null ? null : mimeOf(file.name);
    if (file === null || mime === null || !config.image.types.includes(mime)) {
      out.push({ leftOut: IMAGE_UNSUPPORTED_TEXT });
      continue;
    }
    if (file.bytes.length > config.image.maxBytes) {
      out.push({ leftOut: IMAGE_TOO_LARGE_TEXT });
      continue;
    }
    try {
      const { imageId } = await getServer().putImage(docId, mime, file.bytes);
      out.push({ imageId });
    } catch (err) {
      if (err instanceof ServerError && err.code === "too_large") out.push({ leftOut: IMAGE_TOO_LARGE_TEXT });
      else if (err instanceof ServerError && err.code === "bad_type") out.push({ leftOut: IMAGE_UNSUPPORTED_TEXT });
      else throw err;
    }
  }
  return out;
}

// Points each placeholder image (imageId -(k+1)) at its uploaded id, or replaces it with a paragraph.
function placeImages(doc: PMNode, placed: Placed[]): PMNode {
  const schema = doc.type.schema;
  const state = EditorState.create({ schema, doc });
  const tr = state.tr;
  const found: { pos: number; node: PMNode }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "image") found.push({ pos, node });
    return true;
  });
  // From the end, so earlier positions stay valid.
  for (let i = found.length - 1; i >= 0; i--) {
    const hit = found[i];
    if (hit === undefined) continue;
    const k = -Number(hit.node.attrs.imageId) - 1;
    const p = placed[k];
    if (p !== undefined && "imageId" in p) {
      tr.setNodeMarkup(hit.pos, undefined, { ...hit.node.attrs, imageId: p.imageId });
    } else {
      const text = p !== undefined && "leftOut" in p ? p.leftOut : IMAGE_UNSUPPORTED_TEXT;
      const paragraph = schema.nodes.paragraph;
      if (paragraph === undefined) tr.delete(hit.pos, hit.pos + hit.node.nodeSize);
      else tr.replaceWith(hit.pos, hit.pos + hit.node.nodeSize, paragraph.create(null, schema.text(text)));
    }
  }
  return withFreshIds(tr.doc);
}

/** Imports a .docx file as a new document (in the folder when given) and goes to it. */
export async function importDocx(file: File, folderId: number | null, ui: ImportUi = DEFAULT_UI): Promise<ImportResult> {
  let html: string;
  let files: ConvertFile[];
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await convert({ from: "docx", to: "html", input: bytes, files: [], referenceDoc: null });
    if (typeof result.output !== "string") throw new ConvertError("unreadable", "The converter did not produce HTML.");
    html = result.output;
    files = result.files;
  } catch (err) {
    const text = err instanceof ConvertError && err.code === "unavailable" ? UNAVAILABLE_TEXT : UNREADABLE_TEXT;
    ui.message(text, null);
    return { ok: false, id: null, message: text };
  }
  let parsed: ReturnType<typeof parseHtml>;
  try {
    parsed = parseHtml(html);
  } catch {
    ui.message(UNREADABLE_TEXT, null);
    return { ok: false, id: null, message: UNREADABLE_TEXT };
  }

  const server = getServer();
  let id: number;
  try {
    ({ id } = await server.createDocument(titleFromFileName(file.name), folderId));
  } catch {
    ui.message(UNFINISHED_TEXT, null);
    return { ok: false, id: null, message: UNFINISHED_TEXT };
  }
  const href = `/d/${String(id)}/`;
  try {
    const placed = await uploadImages(id, parsed.imageSources, files);
    const doc = placeImages(parsed.doc, placed);
    const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, ...(doc.toJSON() as Record<string, unknown>) });
    const words = countWords(doc.textBetween(0, doc.content.size, " ", " "));
    await server.importBody(id, body, words, file.name);
  } catch {
    ui.message(UNFINISHED_TEXT, { href, text: "Open the partial document" });
    return { ok: false, id, message: UNFINISHED_TEXT };
  }
  ui.go(href);
  return { ok: true, id };
}
