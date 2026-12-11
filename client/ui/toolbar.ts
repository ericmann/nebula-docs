// The formatting toolbar, first half (docs/mock/Editor.dc.html, in its order): Undo, Redo; a slot for Zoom;
// Paragraph style; Bold, Italic, Underline, Strikethrough; "More formatting" (Subscript, Superscript, Inline
// code). Toggles carry aria-pressed and follow the selection; the style select shows the current block's style.
// The toolbar is one tab stop with arrow-key movement inside it (the toolbar pattern).
import type { Editor } from "@tiptap/core";
import { button, menu, select, separator, setChecked, setDisabled, setPressed, type Menu } from "./controls";

export type Toolbar = {
  element: HTMLElement;
  zoomSlot: HTMLElement;
  styleSelect: HTMLSelectElement;
  setVisible: (visible: boolean) => void;
  refresh: () => void;
};

const UNDO = ["M6 3.5 2.5 7 6 10.5", "M3 7h6.5a3.5 3.5 0 0 1 0 7H8"];
const REDO = ["M10 3.5 13.5 7 10 10.5", "M13 7H6.5a3.5 3.5 0 0 0 0 7H8"];

export const PARAGRAPH_STYLES = [
  { value: "body", label: "Body text" },
  { value: "title", label: "Title" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "h4", label: "Heading 4" },
  { value: "quote", label: "Quote" },
  { value: "code", label: "Code" },
];

// The style of the block holding the selection's start.
export function currentStyle(editor: Editor): string {
  const $from = editor.state.selection.$from;
  const parent = $from.parent;
  if (parent.type.name === "title") return "title";
  if (parent.type.name === "codeBlock") return "code";
  if (parent.type.name === "heading") return "h" + String(parent.attrs.level);
  for (let d = $from.depth - 1; d > 0; d--) {
    if ($from.node(d).type.name === "blockquote") return "quote";
  }
  return "body";
}

function inQuote(editor: Editor): boolean {
  return currentStyle(editor) === "quote";
}

export function applyStyle(editor: Editor, style: string): boolean {
  const chain = editor.chain().focus();
  if (style === "quote") {
    if (inQuote(editor)) return true;
    return chain.setParagraph().wrapIn("blockquote").run();
  }
  if (inQuote(editor)) chain.lift("blockquote");
  if (style === "body") return chain.setParagraph().run();
  if (style === "title") return chain.setNode("title").run();
  if (style === "code") return chain.setCodeBlock().run();
  const level = Number(style.slice(1));
  if (level === 1 || level === 2 || level === 3 || level === 4) return chain.setHeading({ level }).run();
  return false;
}

type MarkToggle = { label: string; mark: string; run: (e: Editor) => boolean };

const MAIN_MARKS: { label: string; text: string; cls: string; mark: string; run: (e: Editor) => boolean }[] = [
  { label: "Bold", text: "B", cls: "nebula-glyph-bold", mark: "bold", run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Italic", text: "I", cls: "nebula-glyph-italic", mark: "italic", run: (e) => e.chain().focus().toggleItalic().run() },
  { label: "Underline", text: "U", cls: "nebula-glyph-underline", mark: "underline", run: (e) => e.chain().focus().toggleUnderline().run() },
  { label: "Strikethrough", text: "S", cls: "nebula-glyph-strike", mark: "strike", run: (e) => e.chain().focus().toggleStrike().run() },
];

const MORE_MARKS: MarkToggle[] = [
  { label: "Subscript", mark: "subscript", run: (e) => e.chain().focus().toggleSubscript().run() },
  { label: "Superscript", mark: "superscript", run: (e) => e.chain().focus().toggleSuperscript().run() },
  { label: "Inline code", mark: "code", run: (e) => e.chain().focus().toggleCode().run() },
];

// Roving focus: exactly one control is in the tab order; arrows, Home and End move between them.
function rove(element: HTMLElement, controls: HTMLElement[]): void {
  let current = 0;
  const focusAt = (i: number) => {
    current = (i + controls.length) % controls.length;
    controls.forEach((c, n) => (c.tabIndex = n === current ? 0 : -1));
    controls[current]?.focus();
  };
  controls.forEach((c, n) => {
    c.tabIndex = n === 0 ? 0 : -1;
    c.addEventListener("focus", () => {
      current = n;
      controls.forEach((o, k) => (o.tabIndex = k === n ? 0 : -1));
    });
  });
  element.addEventListener("keydown", (e) => {
    const at = controls.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    if (e.key === "ArrowRight") focusAt(at + 1);
    else if (e.key === "ArrowLeft") focusAt(at - 1);
    else if (e.key === "Home") focusAt(0);
    else if (e.key === "End") focusAt(controls.length - 1);
    else return;
    e.preventDefault();
  });
}

export function buildToolbar(element: HTMLElement, editor: Editor): Toolbar {
  const undo = button({ label: "Undo", icon: UNDO, onPress: () => editor.chain().focus().undo().run() });
  const redo = button({ label: "Redo", icon: REDO, onPress: () => editor.chain().focus().redo().run() });
  const zoomSlot = document.createElement("span");
  zoomSlot.className = "nebula-zoom-slot";
  const styleSelect = select("Paragraph style", PARAGRAPH_STYLES, (value) => {
    applyStyle(editor, value);
    refresh();
  });
  const marks = MAIN_MARKS.map((m) => ({
    mark: m.mark,
    el: button({ label: m.label, text: m.text, textClass: m.cls, toggle: true, onPress: () => m.run(editor) }),
  }));
  const more: Menu = menu(
    "More formatting",
    "More",
    MORE_MARKS.map((m) => ({ label: m.label, checkable: true, onPick: () => m.run(editor) })),
  );

  element.appendChild(undo);
  element.appendChild(redo);
  element.appendChild(separator());
  element.appendChild(zoomSlot);
  element.appendChild(separator());
  element.appendChild(styleSelect);
  element.appendChild(separator());
  for (const m of marks) element.appendChild(m.el);
  element.appendChild(more.root);

  rove(element, [undo, redo, styleSelect, ...marks.map((m) => m.el), more.trigger]);

  function refresh(): void {
    setDisabled(undo, !editor.can().undo());
    setDisabled(redo, !editor.can().redo());
    for (const m of marks) setPressed(m.el, editor.isActive(m.mark));
    MORE_MARKS.forEach((m, i) => {
      const item = more.items[i];
      if (item) setChecked(item, editor.isActive(m.mark));
    });
    const style = currentStyle(editor);
    if (styleSelect.value !== style) styleSelect.value = style;
  }

  editor.on("transaction", refresh);
  editor.on("selectionUpdate", refresh);
  refresh();

  return {
    element,
    zoomSlot,
    styleSelect,
    setVisible: (visible: boolean) => {
      element.hidden = !visible;
    },
    refresh,
  };
}
