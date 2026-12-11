// Creates the Tiptap editor from the document schema, with @tiptap/core directly (no React; docs/SPEC.md 4).
// StarterKit brings the Markdown-style input rules (headings, lists, quote, code, bold, italic) and undo/redo.
import { Editor, type JSONContent } from "@tiptap/core";
import "../ui/comments.css";
import { BlockIds } from "./blockIds";
import { NebulaKeymap } from "./keymap";
import { CommentHighlights } from "./commentDecorations";
import { Pagination } from "./pagination";
import { documentExtensions } from "./schema";

export type EditorOptions = { content?: JSONContent; editable?: boolean };

export function createEditor(element: HTMLElement, options: EditorOptions = {}): Editor {
  return new Editor({
    element,
    extensions: [...documentExtensions(), BlockIds, Pagination, CommentHighlights, NebulaKeymap],
    content: options.content ?? emptyDoc(),
    editable: options.editable ?? true,
    editorProps: { attributes: { class: "nebula-editor", spellcheck: "true" } },
  });
}

function emptyDoc(): JSONContent {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

// The stored body (`{ schemaVersion, type: "doc", attrs?, content }`) as editor content. A body with no blocks
// gets one empty paragraph.
export function bodyToContent(body: unknown): JSONContent {
  if (typeof body !== "object" || body === null) return emptyDoc();
  const b = body as { attrs?: Record<string, unknown>; content?: unknown };
  const content = Array.isArray(b.content) ? (b.content as JSONContent[]) : [];
  const hasBlock = content.some((n) => n.type !== "title" && n.type !== "footnotes");
  const blocks = hasBlock ? content : [...content.filter((n) => n.type === "title"), { type: "paragraph" }];
  const doc: JSONContent = { type: "doc", content: blocks };
  if (b.attrs && typeof b.attrs === "object") doc.attrs = b.attrs;
  return doc;
}

// Replaces the editor's document with a loaded body, outside the undo history: undo never returns to the blank
// document that was shown before the head arrived.
export function loadBody(editor: Editor, body: unknown): void {
  const doc = editor.schema.nodeFromJSON(bodyToContent(body));
  doc.check();
  const tr = editor.state.tr.replaceWith(0, editor.state.doc.content.size, doc.content);
  for (const [name, value] of Object.entries(doc.attrs)) tr.setDocAttribute(name, value);
  tr.setMeta("addToHistory", false);
  editor.view.dispatch(tr);
}
