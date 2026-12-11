// Document-level type settings (docs/SPEC.md 5 `fonts.document`; SPEC 6.4 has no font mark): bodyFont and
// bodySizePt live on the doc node. Each change is one undoable transaction holding a document-attribute step.
// The sheet's custom properties follow every doc change, undo included, through the editor's transaction
// listener in client/main.ts (applyDocType).
import type { Editor } from "@tiptap/core";
import { config } from "../../sp/lib/config";

function setDocAttr(editor: Editor, name: string, value: unknown): boolean {
  if (editor.state.doc.attrs[name] === value) return true;
  const tr = editor.state.tr.setDocAttribute(name, value);
  editor.view.dispatch(tr);
  return true;
}

// Only a font of config.fonts.document is accepted.
export function setBodyFont(editor: Editor, font: string): boolean {
  if (!config.fonts.document.includes(font)) return false;
  return setDocAttr(editor, "bodyFont", font);
}

// Only a size of config.fonts.sizesPt is accepted.
export function setBodySize(editor: Editor, sizePt: number): boolean {
  if (!config.fonts.sizesPt.includes(sizePt)) return false;
  return setDocAttr(editor, "bodySizePt", sizePt);
}
