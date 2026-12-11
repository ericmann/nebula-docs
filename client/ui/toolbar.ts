// The formatting toolbar (docs/mock/Editor.dc.html, in its order): Undo, Redo; a slot for Zoom; Paragraph style;
// Font and Size in points (document-level attributes, client/editor/docAttrs.ts); Bold, Italic, Underline,
// Strikethrough; "More formatting" (Subscript, Superscript, Inline code); Link; Align; Bulleted list, Numbered list, Checklist; Insert; and the Table menu while the selection is in a table.
// Toggles carry aria-pressed and follow the selection; the style select shows the current block's style.
// The toolbar is one tab stop with arrow-key movement inside it (the toolbar pattern).
import type { Editor } from "@tiptap/core";
import { config } from "../../sp/lib/config";
import { setBodyFont, setBodySize } from "../editor/docAttrs";
import { setShortcutHandler } from "../editor/keymap";
import { TEXT_BLOCK_TYPES } from "../editor/schema";
import { button, menu, select, separator, setChecked, setDisabled, setPressed, type Menu } from "./controls";
import { chooseImage, enableImages } from "./imageInsert";
import { openLinkDialog } from "./linkDialog";
import { buildTableMenu, openTableDialog } from "./tableMenu";
import "./print.css";
import type { PageSetup } from "../../sp/lib/pagesetup";
import { printDocument } from "../platform/print";
import { notifyThenContinue, OPEN_PANEL_EVENT } from "./setupPanel";
import { createZoomControl } from "./zoomControl";
import { bindShortcutsDialog, openShortcutsDialog, SHORTCUTS_TITLE } from "./shortcutsDialog";

export type Toolbar = {
  element: HTMLElement;
  zoomSlot: HTMLElement;
  styleSelect: HTMLSelectElement;
  fontSelect: HTMLSelectElement;
  sizeSelect: HTMLSelectElement;
  setVisible: (visible: boolean) => void;
  refresh: () => void;
  // "Comment on selection" (client/ui/commentComposer.ts): hidden until a composer sets its action, and enabled
  // only while the composer says the selection can be commented on.
  comment: { element: HTMLButtonElement; setEnabled: (on: boolean) => void; setAction: (fn: () => void) => void };
};

const UNDO = ["M6 3.5 2.5 7 6 10.5", "M3 7h6.5a3.5 3.5 0 0 1 0 7H8"];
const REDO = ["M10 3.5 13.5 7 10 10.5", "M13 7H6.5a3.5 3.5 0 0 0 0 7H8"];
const LINK = ["M6.5 9.5a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.8.8", "M9.5 6.5a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.8-.8"];
const BULLETS = ["M6 4h7.5M6 8h7.5M6 12h7.5M3 4h.01M3 8h.01M3 12h.01"];
const NUMBERS = ["M6.5 4h7M6.5 8h7M6.5 12h7M2.6 3v2.5M2.2 10.5h1.4l-1.4 2h1.6"];
const COMMENT = ["M2.5 3.5h11V11H7l-3 2.5V11H2.5z"];
const CHECKS = ["M4.5 2.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z", "M5.5 8.2l1.8 1.8 3.4-3.8"];

export const ALIGNMENTS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
  { value: "justify", label: "Justify" },
];

// Sets `align` on every text block the selection touches.
export function setAlign(editor: Editor, align: string): boolean {
  return editor
    .chain()
    .focus()
    .command(({ tr, state }) => {
      const { from, to } = state.selection;
      let changed = false;
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (TEXT_BLOCK_TYPES.includes(node.type.name)) {
          if (node.attrs.align !== align) tr.setNodeAttribute(pos, "align", align);
          changed = true;
        }
      });
      return changed;
    })
    .run();
}

const LISTS: { label: string; icon: string[]; node: string; run: (e: Editor) => boolean }[] = [
  { label: "Bulleted list", icon: BULLETS, node: "bulletList", run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: "Numbered list", icon: NUMBERS, node: "orderedList", run: (e) => e.chain().focus().toggleOrderedList().run() },
  { label: "Checklist", icon: CHECKS, node: "taskList", run: (e) => e.chain().focus().toggleTaskList().run() },
];

const INSERTS: { label: string; run: (e: Editor) => void }[] = [
  { label: "Table", run: (e) => openTableDialog(e) },
  { label: "Image", run: (e) => chooseImage(e) },
  { label: "Footnote", run: (e) => e.chain().focus().insertFootnote().run() },
  { label: "Page break", run: (e) => e.chain().focus().insertContent({ type: "pageBreak" }).run() },
  { label: "Horizontal rule", run: (e) => e.chain().focus().setHorizontalRule().run() },
];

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
  if (style === "title") {
    // The schema is "title? block+": a title needs a block after it, so the only line of a new document gets an
    // empty paragraph below before it becomes the title (otherwise setNode silently fails).
    return chain
      .command(({ tr, state }) => {
        const { $from } = tr.selection;
        if ($from.depth < 1 || $from.index(0) !== 0) return true;
        const next = tr.doc.childCount > 1 ? tr.doc.child(1) : null;
        const paragraph = state.schema.nodes.paragraph;
        if (paragraph === undefined) return false;
        if (next === null || next.type.name === "footnotes") tr.insert($from.after(1), paragraph.create());
        return true;
      })
      .setNode("title")
      .run();
  }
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

// Roving focus: exactly one visible control is in the tab order; arrows, Home and End move between the visible
// ones. `controls` is in toolbar order; hidden ones (the Table menu outside a table) are skipped.
function rove(element: HTMLElement, controls: HTMLElement[]): () => void {
  const visible = () => controls.filter((c) => c.closest("[hidden]") === null);
  let current: HTMLElement | null = controls[0] ?? null;
  const settle = () => {
    const list = visible();
    if (current === null || !list.includes(current)) current = list[0] ?? null;
    for (const c of controls) c.tabIndex = c === current ? 0 : -1;
  };
  const focusAt = (list: HTMLElement[], i: number) => {
    current = list[(i + list.length) % list.length] ?? null;
    settle();
    current?.focus();
  };
  for (const c of controls) {
    c.addEventListener("focus", () => {
      current = c;
      settle();
    });
  }
  element.addEventListener("keydown", (e) => {
    const list = visible();
    const at = list.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    if (e.key === "ArrowRight") focusAt(list, at + 1);
    else if (e.key === "ArrowLeft") focusAt(list, at - 1);
    else if (e.key === "Home") focusAt(list, 0);
    else if (e.key === "End") focusAt(list, list.length - 1);
    else return;
    e.preventDefault();
  });
  settle();
  return settle;
}

// The toolbar control that is in the tab order (the roving one).
function focusToolbar(element: HTMLElement, controls: HTMLElement[], settle: () => void): boolean {
  if (element.closest("[hidden]") !== null) return false;
  settle();
  const target = controls.find((c) => c.tabIndex === 0 && c.closest("[hidden]") === null);
  if (target === undefined) return false;
  target.focus();
  return true;
}

// Focuses the first thing a person can act on in a region, or the region itself.
function focusRegion(region: HTMLElement): boolean {
  if (region.closest("[hidden]") !== null || region.getClientRects().length === 0) return false;
  const inner = region.querySelector<HTMLElement>(
    'button:not([disabled]):not([hidden]), [tabindex="0"], a[href], input:not([type=hidden]), select, textarea',
  );
  if (inner !== null && inner.getClientRects().length > 0) {
    inner.focus();
    return document.activeElement === inner;
  }
  if (!region.hasAttribute("tabindex")) region.tabIndex = -1;
  region.focus();
  return document.activeElement === region;
}

// Keyboard movement between the editor's regions (docs/SPEC.md 6.6 "fully usable from the keyboard"): Alt+F10 from
// the text moves to the toolbar and Escape on a toolbar control returns to the text; F6 (Shift+F6 backwards) cycles
// toolbar, outline, pages, comments and status bar.
function bindRegionKeys(element: HTMLElement, editor: Editor, controls: HTMLElement[], settle: () => void): void {
  const frame = element.closest<HTMLElement>(".nebula-frame");
  const regions = (): { name: string; el: HTMLElement | null; focus: () => boolean }[] => {
    const outline = frame?.querySelector<HTMLElement>(".nebula-outline") ?? null;
    const comments = frame?.querySelector<HTMLElement>(".nebula-comment-margin") ?? null;
    const status = frame?.querySelector<HTMLElement>(".nebula-status") ?? null;
    const pages = editor.view.dom as HTMLElement;
    return [
      { name: "toolbar", el: element, focus: () => focusToolbar(element, controls, settle) },
      { name: "outline", el: outline, focus: () => (outline === null ? false : focusRegion(outline)) },
      {
        name: "pages",
        el: pages,
        focus: () => {
          editor.view.focus();
          return true;
        },
      },
      { name: "comments", el: comments, focus: () => (comments === null ? false : focusRegion(comments)) },
      { name: "status", el: status, focus: () => (status === null ? false : focusRegion(status)) },
    ];
  };
  editor.view.dom.addEventListener("keydown", (e) => {
    if (e.key === "F10" && e.altKey && !e.ctrlKey && !e.metaKey) {
      if (focusToolbar(element, controls, settle)) e.preventDefault();
    }
  });
  element.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !controls.includes(e.target as HTMLElement)) return;
    e.preventDefault();
    editor.view.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "F6" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (frame === null || !frame.isConnected) return;
    const list = regions();
    const active = document.activeElement;
    let at = list.findIndex((r) => r.el !== null && active instanceof Node && r.el.contains(active));
    if (at < 0) at = e.shiftKey ? 0 : list.length - 1;
    for (let step = 1; step <= list.length; step++) {
      const next = list[(at + (e.shiftKey ? -step : step) + list.length * 2) % list.length];
      if (next !== undefined && next.el !== null && next.focus()) {
        e.preventDefault();
        return;
      }
    }
  });
}

// The text area is a labeled multi-line textbox (docs/SPEC.md 6.6); the editor's own attributes are kept.
function labelTextArea(editor: Editor): void {
  const props = editor.options.editorProps;
  const attrs = typeof props.attributes === "object" && props.attributes !== null ? props.attributes : {};
  editor.setOptions({ editorProps: { ...props, attributes: { ...attrs, role: "textbox", "aria-multiline": "true", "aria-label": "Document" } } });
}

export function buildToolbar(element: HTMLElement, editor: Editor): Toolbar {
  labelTextArea(editor);
  enableImages(editor);
  const undo = button({ label: "Undo", icon: UNDO, onPress: () => editor.chain().focus().undo().run() });
  const redo = button({ label: "Redo", icon: REDO, onPress: () => editor.chain().focus().redo().run() });
  const zoomSlot = document.createElement("span");
  zoomSlot.className = "nebula-zoom-slot";
  const zoom = createZoomControl(editor);
  if (zoom !== null) zoomSlot.appendChild(zoom.select);
  const styleSelect = select("Paragraph style", PARAGRAPH_STYLES, (value) => {
    applyStyle(editor, value);
    refresh();
  });
  // The lists come from config and are written nowhere else (rule 9).
  const fontSelect = select(
    "Font",
    config.fonts.document.map((f) => ({ value: f, label: f })),
    (value) => {
      setBodyFont(editor, value);
      editor.commands.focus();
    },
  );
  const sizeSelect = select(
    "Size in points",
    config.fonts.sizesPt.map((n) => ({ value: String(n), label: String(n) })),
    (value) => {
      setBodySize(editor, Number(value));
      editor.commands.focus();
    },
  );
  const marks = MAIN_MARKS.map((m) => ({
    mark: m.mark,
    el: button({ label: m.label, text: m.text, textClass: m.cls, toggle: true, onPress: () => m.run(editor) }),
  }));
  // The marks, then "Keyboard shortcuts" at the end (docs/SPEC.md 6.6).
  const more: Menu = menu("More formatting", "More", [
    ...MORE_MARKS.map((m) => ({ label: m.label, checkable: true, onPick: () => m.run(editor) })),
    { label: SHORTCUTS_TITLE, onPick: () => openShortcutsDialog() },
  ]);
  bindShortcutsDialog();
  // Mod+K opens the link dialog (client/editor/keymap.ts takes the handler from here).
  setShortcutHandler(editor, "link", (e) => {
    openLinkDialog(e);
    return true;
  });

  const link = button({ label: "Link", icon: LINK, toggle: true, onPress: () => openLinkDialog(editor) });
  const align: Menu = menu(
    "Align",
    "Align",
    ALIGNMENTS.map((a) => ({ label: a.label, checkable: true, onPick: () => setAlign(editor, a.value) })),
  );
  const lists = LISTS.map((l) => ({
    node: l.node,
    el: button({ label: l.label, icon: l.icon, toggle: true, onPress: () => l.run(editor) }),
  }));
  const insert: Menu = menu(
    "Insert",
    "Insert",
    INSERTS.map((i) => ({ label: i.label, onPick: () => i.run(editor) })),
  );
  const table = buildTableMenu(editor);

  element.appendChild(undo);
  element.appendChild(redo);
  element.appendChild(separator());
  element.appendChild(zoomSlot);
  element.appendChild(separator());
  element.appendChild(styleSelect);
  element.appendChild(fontSelect);
  element.appendChild(sizeSelect);
  element.appendChild(separator());
  for (const m of marks) element.appendChild(m.el);
  element.appendChild(more.root);
  element.appendChild(separator());
  element.appendChild(link);
  // Comment on selection (docs/mock/Editor.dc.html: after Link).
  let commentAction: (() => void) | null = null;
  const comment = button({ label: "Comment on selection", icon: COMMENT, onPress: () => commentAction?.() });
  comment.hidden = true;
  setDisabled(comment, true);
  element.appendChild(comment);
  element.appendChild(separator());
  element.appendChild(align.root);
  for (const l of lists) element.appendChild(l.el);
  element.appendChild(separator());
  element.appendChild(insert.root);
  element.appendChild(table.menu.root);
  element.appendChild(separator());
  // Opens the Page setup panel (client/ui/setupPanel.ts), which listens on the frame.
  const pageSetup = button({
    label: "Page setup",
    text: "Page setup",
    onPress: () => element.dispatchEvent(new CustomEvent(OPEN_PANEL_EVENT, { bubbles: true, detail: "setup" })),
  });
  element.appendChild(pageSetup);
  // Print (and Mod+P): the editor's own pages, at the setup the sheet carries (client/platform/print.ts).
  const sheetOfEditor = () => (editor.view.dom as HTMLElement).closest<HTMLElement>(".nebula-sheet");
  const printNow = () => {
    const raw = sheetOfEditor()?.dataset.pageSetup;
    if (raw === undefined) return;
    void printDocument(JSON.parse(raw) as PageSetup, { notify: notifyThenContinue });
  };
  const print = button({ label: "Print", text: "Print", onPress: printNow });
  element.appendChild(print);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "p") {
      e.preventDefault();
      printNow();
    }
  });

  const roving = [
    undo,
    redo,
    ...(zoom !== null ? [zoom.select] : []),
    styleSelect,
    fontSelect,
    sizeSelect,
    ...marks.map((m) => m.el),
    more.trigger,
    link,
    comment,
    align.trigger,
    ...lists.map((l) => l.el),
    insert.trigger,
    table.menu.trigger,
    pageSetup,
    print,
  ];
  const settle = rove(element, roving);
  bindRegionKeys(element, editor, roving, settle);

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
    const docAttrs = editor.state.doc.attrs;
    if (fontSelect.value !== String(docAttrs.bodyFont)) fontSelect.value = String(docAttrs.bodyFont);
    if (sizeSelect.value !== String(docAttrs.bodySizePt)) sizeSelect.value = String(docAttrs.bodySizePt);
    setPressed(link, editor.isActive("link"));
    const blockAlign = String(editor.state.selection.$from.parent.attrs.align ?? "left");
    ALIGNMENTS.forEach((a, i) => {
      const item = align.items[i];
      if (item) setChecked(item, a.value === blockAlign);
    });
    for (const l of lists) setPressed(l.el, editor.isActive(l.node));
    table.refresh();
    settle();
  }

  editor.on("transaction", refresh);
  editor.on("selectionUpdate", refresh);
  refresh();

  return {
    element,
    zoomSlot,
    styleSelect,
    fontSelect,
    sizeSelect,
    setVisible: (visible: boolean) => {
      element.hidden = !visible;
    },
    refresh,
    comment: {
      element: comment,
      setEnabled: (on: boolean) => setDisabled(comment, !on),
      setAction: (fn: () => void) => {
        commentAction = fn;
        comment.hidden = false;
        settle();
      },
    },
  };
}
