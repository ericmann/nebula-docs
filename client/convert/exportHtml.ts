// The HTML the converter turns into a Word file (docs/SPEC.md 6.6 "Export"). Built node by node from the document
// into a detached HTML document and serialized with XMLSerializer (rule 11: no HTML strings, no innerHTML). Only
// the document itself is written: no comment highlights (they are decorations), no page furniture, no block ids.
// The shapes are the ones pandoc's HTML reader takes back:
// - the title: <div data-custom-style="Title"><p class="title">; headings h1 to h4 by level; alignment as text-align.
// - lists nested as in the document; a check list is <ul class="task-list"> with a checkbox at the start of each item.
// - tables: header rows in <thead> (th), the rest in <tbody>, colspan and rowspan kept.
// - footnotes: <a class="footnote-ref" role="doc-noteref" href="#fnN"><sup>N</sup></a> in the text and
//   <section class="footnotes" role="doc-endnotes"><ol><li id="fnN"> at the end, numbered in footnoteOrder.
// - a pageBreak: <div class="page-break" data-custom-style="Page Break"> holding one no-break space (pandoc drops an
//   empty paragraph); the .docx step turns that paragraph into a page break.
// - images: <img src="image-<imageId>.<ext>">, with the bytes fetched from the same-origin src the editor shows.
import type { Editor } from "@tiptap/core";
import type { Mark, Node as PMNode } from "@tiptap/pm/model";
import { footnoteOrder } from "../lib/exportModel";

export type ExportFile = { name: string; bytes: Uint8Array };
export type ExportedHtml = { html: string; files: ExportFile[] };

export const PAGE_BREAK_STYLE = "Page Break";
export const TITLE_STYLE = "Title";

const MARK_TAGS: Record<string, string> = {
  bold: "strong",
  italic: "em",
  underline: "u",
  strike: "s",
  code: "code",
  subscript: "sub",
  superscript: "sup",
};

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

type Context = {
  page: Document;
  // noteId -> its number (1-based, footnoteOrder).
  numbers: Map<string, number>;
  // How many references to each note have been written (for unique ids).
  refCount: Map<number, number>;
  // imageId -> file name, filled while writing; the bytes are fetched afterwards.
  images: Map<number, { name: string | null; src: string }>;
  imageSrc: (imageId: number) => string;
};

function el(ctx: Context, tag: string, attrs: Record<string, string> = {}): HTMLElement {
  const e = ctx.page.createElement(tag);
  for (const key in attrs) {
    const value = attrs[key];
    if (value !== undefined) e.setAttribute(key, value);
  }
  return e;
}

function alignAttrs(node: PMNode): Record<string, string> {
  const a = String(node.attrs.align ?? "left");
  if (a === "left" || a === "") return {};
  return { style: `text-align: ${a}` };
}

// Wraps a text node in its marks, outermost first.
function withMarks(ctx: Context, inner: Node, marks: readonly Mark[]): Node {
  let out = inner;
  for (let i = marks.length - 1; i >= 0; i--) {
    const mark = marks[i];
    if (mark === undefined) continue;
    let wrap: HTMLElement | null = null;
    if (mark.type.name === "link") {
      const href = String(mark.attrs.href ?? "");
      wrap = href === "" ? null : el(ctx, "a", { href });
    } else {
      const tag = MARK_TAGS[mark.type.name];
      if (tag !== undefined) wrap = el(ctx, tag);
    }
    if (wrap === null) continue;
    wrap.appendChild(out);
    out = wrap;
  }
  return out;
}

function inlineInto(ctx: Context, parent: HTMLElement, node: PMNode): void {
  node.forEach((child) => {
    const name = child.type.name;
    if (child.isText) {
      parent.appendChild(withMarks(ctx, ctx.page.createTextNode(child.text ?? ""), child.marks));
    } else if (name === "hardBreak") {
      parent.appendChild(el(ctx, "br"));
    } else if (name === "footnoteRef") {
      const n = ctx.numbers.get(String(child.attrs.noteId ?? ""));
      if (n === undefined) return;
      const seen = (ctx.refCount.get(n) ?? 0) + 1;
      ctx.refCount.set(n, seen);
      const a = el(ctx, "a", {
        href: `#fn${String(n)}`,
        class: "footnote-ref",
        id: seen === 1 ? `fnref${String(n)}` : `fnref${String(n)}-${String(seen)}`,
        role: "doc-noteref",
      });
      const sup = el(ctx, "sup");
      sup.textContent = String(n);
      a.appendChild(sup);
      parent.appendChild(a);
    } else if (name === "image") {
      parent.appendChild(imageEl(ctx, child));
    }
  });
}

function imageEl(ctx: Context, node: PMNode): HTMLElement {
  const id = Number(node.attrs.imageId);
  const attrs: Record<string, string> = { alt: String(node.attrs.alt ?? "") };
  if (Number.isInteger(id) && id > 0) {
    let entry = ctx.images.get(id);
    if (entry === undefined) {
      entry = { name: null, src: ctx.imageSrc(id) };
      ctx.images.set(id, entry);
    }
    // The extension is known only once the bytes arrive; the src is set then (see fillImages).
    attrs["data-export-image"] = String(id);
  }
  if (node.attrs.widthPx) attrs.width = String(node.attrs.widthPx);
  return el(ctx, "img", attrs);
}

function cellEl(ctx: Context, cell: PMNode): HTMLElement {
  const tag = cell.type.name === "tableHeader" ? "th" : "td";
  const attrs: Record<string, string> = {};
  const colspan = Number(cell.attrs.colspan ?? 1);
  const rowspan = Number(cell.attrs.rowspan ?? 1);
  if (colspan > 1) attrs.colspan = String(colspan);
  if (rowspan > 1) attrs.rowspan = String(rowspan);
  const e = el(ctx, tag, attrs);
  blocksInto(ctx, e, cell);
  return e;
}

function tableEl(ctx: Context, node: PMNode): HTMLElement {
  const table = el(ctx, "table");
  let head: HTMLElement | null = null;
  let body: HTMLElement | null = null;
  let inBody = false;
  node.forEach((row) => {
    let allHeader = row.childCount > 0;
    row.forEach((cell) => {
      if (cell.type.name !== "tableHeader") allHeader = false;
    });
    const tr = el(ctx, "tr");
    row.forEach((cell) => {
      tr.appendChild(cellEl(ctx, cell));
    });
    // Header rows at the top go to thead; once a body row is seen, every later row is in tbody.
    if (allHeader && !inBody) {
      if (head === null) {
        head = el(ctx, "thead");
        table.appendChild(head);
      }
      head.appendChild(tr);
    } else {
      inBody = true;
      if (body === null) {
        body = el(ctx, "tbody");
        table.appendChild(body);
      }
      body.appendChild(tr);
    }
  });
  return table;
}

function blockEl(ctx: Context, node: PMNode): HTMLElement | null {
  const name = node.type.name;
  if (name === "title") {
    // pandoc applies custom-style to a div's paragraphs (not to a bare paragraph).
    const div = el(ctx, "div", { "data-custom-style": TITLE_STYLE });
    const p = el(ctx, "p", { class: "title", ...alignAttrs(node) });
    inlineInto(ctx, p, node);
    div.appendChild(p);
    return div;
  }
  if (name === "heading") {
    const level = Math.min(4, Math.max(1, Number(node.attrs.level) || 1));
    const h = el(ctx, `h${String(level)}`, alignAttrs(node));
    inlineInto(ctx, h, node);
    return h;
  }
  if (name === "paragraph") {
    const p = el(ctx, "p", alignAttrs(node));
    inlineInto(ctx, p, node);
    return p;
  }
  if (name === "blockquote") {
    const q = el(ctx, "blockquote");
    blocksInto(ctx, q, node);
    return q;
  }
  if (name === "codeBlock") {
    const pre = el(ctx, "pre");
    const code = el(ctx, "code");
    code.textContent = node.textContent;
    pre.appendChild(code);
    return pre;
  }
  if (name === "horizontalRule") return el(ctx, "hr");
  if (name === "pageBreak") {
    const div = el(ctx, "div", { class: "page-break", "data-custom-style": PAGE_BREAK_STYLE });
    const p = el(ctx, "p");
    p.textContent = " ";
    div.appendChild(p);
    return div;
  }
  if (name === "bulletList" || name === "orderedList" || name === "taskList") {
    const attrs: Record<string, string> = {};
    if (name === "taskList") attrs.class = "task-list";
    const start = Number(node.attrs.start ?? 1);
    if (name === "orderedList" && start !== 1) attrs.start = String(start);
    const list = el(ctx, name === "orderedList" ? "ol" : "ul", attrs);
    node.forEach((item) => {
      const li = el(ctx, "li");
      blocksInto(ctx, li, item);
      if (item.type.name === "taskItem") {
        const box = el(ctx, "input", { type: "checkbox" });
        if (item.attrs.checked === true) box.setAttribute("checked", "");
        const first = li.firstElementChild;
        if (first !== null && first.tagName.toLowerCase() === "p") {
          first.insertBefore(ctx.page.createTextNode(" "), first.firstChild);
          first.insertBefore(box, first.firstChild);
        } else li.insertBefore(box, li.firstChild);
      }
      list.appendChild(li);
    });
    return list;
  }
  if (name === "table") return tableEl(ctx, node);
  if (name === "image") return imageEl(ctx, node);
  return null;
}

function blocksInto(ctx: Context, parent: HTMLElement, node: PMNode): void {
  node.forEach((child) => {
    if (child.type.name === "footnotes") return;
    const e = blockEl(ctx, child);
    if (e !== null) parent.appendChild(e);
  });
}

// The src the editor shows for each image (the image node view sets it from the server's imageUrl); the export
// fetches the same same-origin URL.
function editorImageSrc(editor: Editor): (imageId: number) => string {
  const root = editor.view.dom as HTMLElement;
  const known = new Map<number, string>();
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== "image") return true;
    const id = Number(node.attrs.imageId);
    const dom = editor.view.nodeDOM(pos);
    const img = dom instanceof HTMLImageElement ? dom : dom instanceof HTMLElement ? dom.querySelector("img") : null;
    const src = img?.getAttribute("src") ?? "";
    if (Number.isInteger(id) && src !== "" && !known.has(id)) known.set(id, src);
    return false;
  });
  return (imageId) => known.get(imageId) ?? root.querySelector<HTMLImageElement>(`img[data-image-id="${String(imageId)}"]`)?.getAttribute("src") ?? "";
}

function extensionOf(mime: string): string {
  return EXTENSIONS[mime.split(";")[0]?.trim().toLowerCase() ?? ""] ?? "png";
}

// Fetches each image's bytes, names its file image-<imageId>.<ext>, and points every img at that file.
async function fillImages(ctx: Context): Promise<ExportFile[]> {
  const files: ExportFile[] = [];
  const ids = Array.from(ctx.images.keys()).sort((a, b) => a - b);
  for (const id of ids) {
    const entry = ctx.images.get(id);
    if (entry === undefined || entry.src === "") continue;
    const res = await fetch(entry.src, { credentials: "same-origin" });
    if (!res.ok) continue;
    const blob = await res.blob();
    const name = `image-${String(id)}.${extensionOf(blob.type)}`;
    entry.name = name;
    files.push({ name, bytes: new Uint8Array(await blob.arrayBuffer()) });
  }
  for (const img of Array.from(ctx.page.querySelectorAll<HTMLElement>("img[data-export-image]"))) {
    const entry = ctx.images.get(Number(img.getAttribute("data-export-image")));
    img.removeAttribute("data-export-image");
    if (entry?.name) img.setAttribute("src", entry.name);
  }
  return files;
}

// Footnote references in document order, outside the notes container.
function refsOf(doc: PMNode): string[] {
  const ids: string[] = [];
  doc.forEach((block) => {
    if (block.type.name === "footnotes") return;
    block.descendants((n) => {
      if (n.type.name === "footnoteRef" && n.attrs.noteId) ids.push(String(n.attrs.noteId));
      return true;
    });
  });
  return ids;
}

/** The document as HTML for the converter, with its images as files. */
export async function exportHtml(editor: Editor): Promise<ExportedHtml> {
  const doc = editor.state.doc;
  const page = document.implementation.createHTMLDocument("");
  const order = footnoteOrder(refsOf(doc));
  const numbers = new Map<string, number>();
  order.forEach((id, i) => numbers.set(id, i + 1));
  const ctx: Context = { page, numbers, refCount: new Map(), images: new Map(), imageSrc: editorImageSrc(editor) };

  blocksInto(ctx, page.body, doc);

  // The notes, in reference order; a note nobody references is left out.
  const notes = new Map<string, PMNode>();
  doc.forEach((block) => {
    if (block.type.name !== "footnotes") return;
    block.forEach((note) => {
      notes.set(String(note.attrs.noteId ?? ""), note);
    });
  });
  if (order.length > 0) {
    const section = el(ctx, "section", { id: "footnotes", class: "footnotes footnotes-end-of-document", role: "doc-endnotes" });
    const ol = el(ctx, "ol");
    order.forEach((id, i) => {
      const li = el(ctx, "li", { id: `fn${String(i + 1)}` });
      const note = notes.get(id);
      if (note !== undefined) blocksInto(ctx, li, note);
      ol.appendChild(li);
    });
    section.appendChild(ol);
    page.body.appendChild(section);
  }

  const files = await fillImages(ctx);
  return { html: "<!DOCTYPE html>\n" + new XMLSerializer().serializeToString(page.documentElement), files };
}
