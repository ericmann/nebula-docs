// The keyboard shortcut map (docs/SPEC.md 6.6: "the shortcuts listed in a 'Keyboard shortcuts' dialog"; SPEC 9 item
// 11 as this plan decided it). Data only: the editor binds these keys (P8-02) and the dialog lists them. Keys are
// written "Mod+Shift+X", where Mod is Ctrl, or Command on a Mac. Pure: no DOM, no clock (rule 2).

export type Shortcut = { id: string; group: string; label: string; keys: string[] };

// In the order the dialog shows them, group by group.
export const SHORTCUTS: Shortcut[] = [
  { id: "bold", group: "Text", label: "Bold", keys: ["Mod+B"] },
  { id: "italic", group: "Text", label: "Italic", keys: ["Mod+I"] },
  { id: "underline", group: "Text", label: "Underline", keys: ["Mod+U"] },
  { id: "strike", group: "Text", label: "Strikethrough", keys: ["Mod+Shift+X"] },
  { id: "superscript", group: "Text", label: "Superscript", keys: ["Mod+."] },
  { id: "subscript", group: "Text", label: "Subscript", keys: ["Mod+,"] },
  { id: "code", group: "Text", label: "Inline code", keys: ["Mod+E"] },
  { id: "link", group: "Text", label: "Link", keys: ["Mod+K"] },
  { id: "paragraph", group: "Paragraph", label: "Body text", keys: ["Mod+Alt+0"] },
  { id: "heading1", group: "Paragraph", label: "Heading 1", keys: ["Mod+Alt+1"] },
  { id: "heading2", group: "Paragraph", label: "Heading 2", keys: ["Mod+Alt+2"] },
  { id: "heading3", group: "Paragraph", label: "Heading 3", keys: ["Mod+Alt+3"] },
  { id: "heading4", group: "Paragraph", label: "Heading 4", keys: ["Mod+Alt+4"] },
  { id: "quote", group: "Paragraph", label: "Quote", keys: ["Mod+Shift+B"] },
  { id: "codeBlock", group: "Paragraph", label: "Code block", keys: ["Mod+Alt+C"] },
  { id: "orderedList", group: "Lists", label: "Numbered list", keys: ["Mod+Shift+7"] },
  { id: "bulletList", group: "Lists", label: "Bulleted list", keys: ["Mod+Shift+8"] },
  { id: "taskList", group: "Lists", label: "Checklist", keys: ["Mod+Shift+9"] },
  { id: "indent", group: "Lists", label: "Indent", keys: ["Tab"] },
  { id: "outdent", group: "Lists", label: "Outdent", keys: ["Shift+Tab"] },
  { id: "alignLeft", group: "Alignment", label: "Align left", keys: ["Mod+Shift+L"] },
  { id: "alignCenter", group: "Alignment", label: "Align center", keys: ["Mod+Shift+E"] },
  { id: "alignRight", group: "Alignment", label: "Align right", keys: ["Mod+Shift+R"] },
  { id: "alignJustify", group: "Alignment", label: "Justify", keys: ["Mod+Shift+J"] },
  { id: "undo", group: "Editing", label: "Undo", keys: ["Mod+Z"] },
  { id: "redo", group: "Editing", label: "Redo", keys: ["Mod+Shift+Z", "Mod+Y"] },
  { id: "find", group: "Editing", label: "Find", keys: ["Mod+F"] },
  { id: "replace", group: "Editing", label: "Find and replace", keys: ["Mod+Shift+H"] },
  { id: "comment", group: "Insert", label: "Comment", keys: ["Mod+Alt+M"] },
  { id: "footnote", group: "Insert", label: "Footnote", keys: ["Mod+Alt+F"] },
  { id: "pageBreak", group: "Insert", label: "Page break", keys: ["Mod+Enter"] },
  { id: "print", group: "Document", label: "Print", keys: ["Mod+P"] },
  { id: "save", group: "Document", label: "Save now", keys: ["Mod+S"] },
  { id: "shortcuts", group: "Document", label: "Keyboard shortcuts", keys: ["Mod+/"] },
];

/** A key combination as the person reads it: Mod is Ctrl, or the Command sign on a Mac; Alt is Option on a Mac. */
export function displayKeys(keys: string, mac: boolean): string {
  const parts = keys.split("+");
  // "Mod++" would be a plus key; the map has none, but keep a trailing empty part as "+".
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? "";
    if (part === "" && i === parts.length - 1) out.push("+");
    else if (part === "Mod") out.push(mac ? "⌘" : "Ctrl");
    else if (part === "Alt") out.push(mac ? "Option" : "Alt");
    else if (part !== "") out.push(part);
  }
  return out.join("+");
}
