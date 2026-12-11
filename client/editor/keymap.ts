// The editor's keyboard shortcuts (docs/SPEC.md 6.6), built from the one map in client/lib/shortcuts.ts so the
// bindings and the "Keyboard shortcuts" dialog cannot drift apart. Each id maps to its command here; a few act on
// the page rather than the text (find, replace, comment, print, save, the dialog): those are bound by the page-level
// listeners that already own them (find panel, comment composer, toolbar, saver, dialog) and are left out of this
// keymap so a key does one thing. The link dialog lives in client/ui, so its handler is set from there through
// editor.storage.nebulaKeymap.handlers. Where Tiptap's default binding differs from the map it is removed (bound
// here to do nothing), so one command has one documented binding; Redo keeps its two.
import { Extension, type Editor } from "@tiptap/core";
import { SHORTCUTS } from "../lib/shortcuts";
import { TEXT_BLOCK_TYPES } from "./schema";

export type KeyHandler = (editor: Editor) => boolean;

// Shortcuts the page binds (their listeners live outside the editor and also work when the text is not focused).
export const PAGE_LEVEL: string[] = ["find", "replace", "comment", "print", "save", "shortcuts"];

// Tiptap defaults that are not in the map.
const REMOVED_DEFAULTS: string[] = ["Mod-Shift-s"];

/** "Mod+Shift+X" as a ProseMirror key name ("Mod-Shift-x"). */
export function keyName(keys: string): string {
  const parts = keys.split("+");
  const last = parts[parts.length - 1] ?? "";
  const base = last.length === 1 ? last.toLowerCase() : last;
  return [...parts.slice(0, -1), base].join("-");
}

function setAlign(editor: Editor, align: string): boolean {
  return editor
    .chain()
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

function inQuote(editor: Editor): boolean {
  const $from = editor.state.selection.$from;
  for (let d = $from.depth - 1; d > 0; d--) if ($from.node(d).type.name === "blockquote") return true;
  return false;
}

function heading(level: 1 | 2 | 3 | 4): KeyHandler {
  return (e) => e.chain().setHeading({ level }).run();
}

// The editor commands, by shortcut id.
const COMMANDS: Record<string, KeyHandler> = {
  bold: (e) => e.chain().toggleBold().run(),
  italic: (e) => e.chain().toggleItalic().run(),
  underline: (e) => e.chain().toggleUnderline().run(),
  strike: (e) => e.chain().toggleStrike().run(),
  superscript: (e) => e.chain().toggleSuperscript().run(),
  subscript: (e) => e.chain().toggleSubscript().run(),
  code: (e) => e.chain().toggleCode().run(),
  paragraph: (e) => (inQuote(e) ? e.chain().lift("blockquote").setParagraph().run() : e.chain().setParagraph().run()),
  heading1: heading(1),
  heading2: heading(2),
  heading3: heading(3),
  heading4: heading(4),
  quote: (e) => (inQuote(e) ? true : e.chain().setParagraph().wrapIn("blockquote").run()),
  codeBlock: (e) => e.chain().toggleCodeBlock().run(),
  orderedList: (e) => e.chain().toggleOrderedList().run(),
  bulletList: (e) => e.chain().toggleBulletList().run(),
  taskList: (e) => e.chain().toggleTaskList().run(),
  // Outside a list Tab is not taken, so it still moves focus.
  indent: (e) => (e.isActive("taskItem") ? e.commands.sinkListItem("taskItem") : e.isActive("listItem") ? e.commands.sinkListItem("listItem") : false),
  outdent: (e) => (e.isActive("taskItem") ? e.commands.liftListItem("taskItem") : e.isActive("listItem") ? e.commands.liftListItem("listItem") : false),
  alignLeft: (e) => setAlign(e, "left"),
  alignCenter: (e) => setAlign(e, "center"),
  alignRight: (e) => setAlign(e, "right"),
  alignJustify: (e) => setAlign(e, "justify"),
  undo: (e) => e.commands.undo(),
  redo: (e) => e.commands.redo(),
  footnote: (e) => e.chain().insertFootnote().run(),
  pageBreak: (e) => e.chain().insertContent({ type: "pageBreak" }).run(),
};

type Storage = { handlers: Record<string, KeyHandler> };

declare module "@tiptap/core" {
  interface Storage {
    nebulaKeymap: { handlers: Record<string, KeyHandler> };
  }
}

export const NebulaKeymap = Extension.create<Record<string, never>, Storage>({
  name: "nebulaKeymap",
  // Ahead of every default binding (StarterKit's Mod-Enter hard break, for one).
  priority: 1000,
  addStorage() {
    return { handlers: {} };
  },
  addKeyboardShortcuts() {
    const map: Record<string, () => boolean> = {};
    for (const s of SHORTCUTS) {
      if (PAGE_LEVEL.includes(s.id)) continue;
      for (const keys of s.keys) {
        map[keyName(keys)] = () => {
          const run = this.storage.handlers[s.id] ?? COMMANDS[s.id];
          return run === undefined ? false : run(this.editor);
        };
      }
    }
    for (const k of REMOVED_DEFAULTS) if (map[k] === undefined) map[k] = () => true;
    return map;
  },
});

/** Sets the handler of a shortcut whose command lives outside the editor (the link dialog). */
export function setShortcutHandler(editor: Editor, id: string, handler: KeyHandler): void {
  const storage = editor.storage.nebulaKeymap as Storage | undefined;
  if (storage !== undefined) storage.handlers[id] = handler;
}
