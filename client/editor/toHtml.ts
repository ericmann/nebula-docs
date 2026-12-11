// The document as a standalone HTML page (docs/SPEC.md 6.4 "Saving": "Download a copy"). ProseMirror's DOM
// serializer writes into a detached document, which XMLSerializer turns into text (rule 11: no HTML strings go
// into the live DOM). Footnote references get their numbers as text; the notes stay a numbered list at the end.
import type { Editor } from "@tiptap/core";
import { DOMSerializer } from "@tiptap/pm/model";

export function documentToHtml(editor: Editor, title: string): string {
  const page = document.implementation.createHTMLDocument(title);
  const meta = page.createElement("meta");
  meta.setAttribute("charset", "utf-8");
  page.head.insertBefore(meta, page.head.firstChild);

  const serializer = DOMSerializer.fromSchema(editor.schema);
  page.body.appendChild(serializer.serializeFragment(editor.state.doc.content, { document: page }));

  // Numbers are CSS counters in the editor; a downloaded file carries them as text.
  const refs = Array.from(page.body.querySelectorAll("sup.footnote-ref"));
  refs.forEach((ref, i) => {
    ref.textContent = String(i + 1);
  });
  for (const el of Array.from(page.body.querySelectorAll("[contenteditable]"))) el.removeAttribute("contenteditable");

  return "<!DOCTYPE html>\n" + new XMLSerializer().serializeToString(page.documentElement);
}

// A file name for the download: the title without characters file systems refuse.
export function htmlFileName(title: string): string {
  const base = title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  return (base === "" ? "Untitled document" : base) + ".html";
}
