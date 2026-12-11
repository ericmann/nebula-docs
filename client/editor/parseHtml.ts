// Imported HTML into a document (docs/SPEC.md 6.6 "Import"; rule 11: imported HTML reaches the document only through
// the editor's schema parser). The HTML is parsed with DOMParser into a detached document, never into the live page;
// the few shapes pandoc writes that the schema does not read directly are rewritten there (footnotes, check lists,
// images); then ProseMirror's schema parser builds the document, so anything outside the schema is dropped. Links
// must pass safeHref or lose the mark; scripts, styles and unknown elements vanish; every block gets a fresh id.
import { getSchema } from "@tiptap/core";
import { DOMParser as PMDOMParser, type Node as PMNode, type Schema } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import { safeHref } from "../lib/links";
import { createIdSource } from "../platform/ids";
import { fillBlockIds } from "./blockIds";
import { newNoteId } from "./footnotes";
import { documentExtensions } from "./schema";

export type ParsedHtml = {
  doc: PMNode;
  // The src of each image, in order: an image node's imageId is -(index + 1) until the caller uploads it.
  imageSources: string[];
};

let cached: Schema | null = null;

/** The document schema (the editor's own extensions). */
export function documentSchema(): Schema {
  if (cached === null) cached = getSchema(documentExtensions());
  return cached;
}

function unwrap(el: Element): void {
  const parent = el.parentNode;
  if (parent === null) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}

// Footnotes as pandoc writes them: a.footnote-ref (href "#fnN") in the text and li#fnN in section.footnotes (or
// aside / ol.footnotes). They become sup[data-type=footnote-ref] and one ol[data-type=footnotes] at the end.
function rewriteFootnotes(page: Document): void {
  const notes = new Map<string, Element>();
  for (const li of Array.from(page.querySelectorAll("section.footnotes li[id], aside.footnotes li[id], section[role=doc-endnotes] li[id]"))) {
    notes.set(li.id, li);
  }
  const ids = new Map<string, string>();
  const order: string[] = [];
  for (const a of Array.from(page.querySelectorAll("a.footnote-ref, a[role=doc-noteref]"))) {
    const target = (a.getAttribute("href") ?? "").replace(/^#/, "");
    if (!notes.has(target)) {
      unwrap(a);
      continue;
    }
    let noteId = ids.get(target);
    if (noteId === undefined) {
      noteId = newNoteId();
      ids.set(target, noteId);
      order.push(target);
    }
    const sup = page.createElement("sup");
    sup.setAttribute("data-type", "footnote-ref");
    sup.setAttribute("data-note-id", noteId);
    a.replaceWith(sup);
  }
  const list = page.createElement("ol");
  list.setAttribute("data-type", "footnotes");
  for (const target of order) {
    const source = notes.get(target);
    const noteId = ids.get(target);
    if (source === undefined || noteId === undefined) continue;
    for (const back of Array.from(source.querySelectorAll("a.footnote-back, a[role=doc-backlink]"))) back.remove();
    const li = page.createElement("li");
    li.setAttribute("data-type", "footnote");
    li.setAttribute("data-note-id", noteId);
    // A note holds paragraphs; loose inline content is wrapped in one.
    if (source.querySelector("p") === null) {
      const p = page.createElement("p");
      while (source.firstChild) p.appendChild(source.firstChild);
      li.appendChild(p);
    } else {
      while (source.firstChild) li.appendChild(source.firstChild);
    }
    list.appendChild(li);
  }
  for (const box of Array.from(page.querySelectorAll("section.footnotes, aside.footnotes, section[role=doc-endnotes]"))) box.remove();
  if (list.childElementCount > 0) page.body.appendChild(list);
}

// Check lists as pandoc writes them: ul.task-list > li holding an input[type=checkbox] (in a label or a p).
function rewriteTaskLists(page: Document): void {
  for (const ul of Array.from(page.querySelectorAll("ul.task-list"))) {
    ul.setAttribute("data-type", "taskList");
    for (const li of Array.from(ul.children)) {
      if (li.tagName.toLowerCase() !== "li") continue;
      const box = li.querySelector("input[type=checkbox]");
      li.setAttribute("data-type", "taskItem");
      li.setAttribute("data-checked", box !== null && box.hasAttribute("checked") ? "true" : "false");
      if (box !== null) box.remove();
      for (const label of Array.from(li.querySelectorAll(":scope > label"))) unwrap(label);
    }
  }
}

function rewriteLinks(page: Document): void {
  for (const a of Array.from(page.querySelectorAll("a"))) {
    const href = a.getAttribute("href");
    const safe = href === null ? null : safeHref(href);
    if (safe === null) unwrap(a);
    else a.setAttribute("href", safe);
  }
}

function rewriteImages(page: Document): string[] {
  // An image is a block in the schema: a paragraph holding only images (pandoc writes <p><img></p>) gives way to
  // them, or the parser would leave an empty paragraph on each side.
  for (const p of Array.from(page.querySelectorAll("p"))) {
    if (p.querySelector("img") === null) continue;
    if ((p.textContent ?? "").trim() !== "") continue;
    for (const img of Array.from(p.querySelectorAll("img"))) p.before(img);
    p.remove();
  }
  const sources: string[] = [];
  for (const img of Array.from(page.querySelectorAll("img"))) {
    const src = img.getAttribute("src") ?? "";
    sources.push(src);
    img.setAttribute("data-image-id", String(-sources.length));
    img.removeAttribute("src");
    img.removeAttribute("width");
    img.removeAttribute("style");
  }
  return sources;
}

let parser: PMDOMParser | null = null;

// The schema's parser, with the footnote reference rule first: the superscript mark's plain "sup" rule would
// otherwise take sup[data-type=footnote-ref] (mark rules come before node rules at equal priority).
function importParser(): PMDOMParser {
  if (parser !== null) return parser;
  const schema = documentSchema();
  const base = PMDOMParser.fromSchema(schema);
  const refRule = {
    tag: 'sup[data-type="footnote-ref"]',
    node: "footnoteRef",
    getAttrs: (el: HTMLElement) => ({ noteId: el.getAttribute("data-note-id") }),
  };
  parser = new PMDOMParser(schema, [refRule, ...base.rules]);
  return parser;
}

/** Gives every block that carries an id a fresh, unique one. */
export function withFreshIds(doc: PMNode): PMNode {
  const schema = doc.type.schema;
  // Drop whatever ids arrived, then fill them all.
  const cleared = schema.nodeFromJSON(stripIds(doc.toJSON() as Json));
  const state = EditorState.create({ schema, doc: cleared });
  const tr = fillBlockIds(state, createIdSource());
  return tr === null ? cleared : tr.doc;
}

type Json = { type?: string; attrs?: Record<string, unknown>; content?: Json[]; [key: string]: unknown };

function stripIds(node: Json): Json {
  const out: Json = { ...node };
  if (node.attrs !== undefined && Object.prototype.hasOwnProperty.call(node.attrs, "id")) out.attrs = { ...node.attrs, id: null };
  if (node.content !== undefined) out.content = node.content.map(stripIds);
  return out;
}

/** Parses imported HTML into a document under the schema. */
export function parseHtml(html: string): ParsedHtml {
  const page = new DOMParser().parseFromString(html, "text/html");
  for (const el of Array.from(page.querySelectorAll("script, style, noscript, iframe, object, embed, template, link, meta"))) el.remove();
  rewriteFootnotes(page);
  rewriteTaskLists(page);
  rewriteLinks(page);
  const imageSources = rewriteImages(page);
  const parsed = importParser().parse(page.body);
  return { doc: withFreshIds(parsed), imageSources };
}
