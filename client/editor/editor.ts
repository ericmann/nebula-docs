// Creates the Tiptap editor from the document schema, with @tiptap/core directly (no React; docs/SPEC.md 4).
import { Editor, type JSONContent } from "@tiptap/core";
import { BlockIds } from "./blockIds";
import { documentExtensions } from "./schema";

export type EditorOptions = { content?: JSONContent; editable?: boolean };

export function createEditor(element: HTMLElement, options: EditorOptions = {}): Editor {
  return new Editor({
    element,
    extensions: [...documentExtensions(), BlockIds],
    content: options.content ?? { type: "doc", content: [{ type: "paragraph" }] },
    editable: options.editable ?? true,
    editorProps: { attributes: { class: "nebula-editor", spellcheck: "true" } },
  });
}
