// Footnotes (docs/SPEC.md 6.4): inline footnoteRef atoms and one footnotes container at the end of the document.
// One appended transaction keeps them consistent: a new reference gets its note (and the container), a deleted
// reference loses its note, notes follow reference order, and an empty container goes away. Numbers are derived
// from order (CSS counters), never stored.
import { Extension, Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { nowMs } from "../platform/clock";

let counter = 0;
export function newNoteId(): string {
  counter = counter + 1;
  return "n" + Math.floor(nowMs()).toString(36) + counter.toString(36);
}

export const FootnoteRef = Node.create({
  name: "footnoteRef",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return { noteId: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("data-note-id") } };
  },
  parseHTML() {
    return [{ tag: 'sup[data-type="footnote-ref"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ["sup", mergeAttributes(HTMLAttributes, { "data-type": "footnote-ref", "data-note-id": String(node.attrs.noteId ?? ""), class: "footnote-ref" })];
  },
});

export const Footnotes = Node.create({
  name: "footnotes",
  content: "footnote+",
  isolating: true,
  parseHTML() {
    return [{ tag: 'ol[data-type="footnotes"]', priority: 60 }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["ol", mergeAttributes(HTMLAttributes, { "data-type": "footnotes", class: "footnotes" }), 0];
  },
});

export const Footnote = Node.create({
  name: "footnote",
  content: "paragraph+",
  defining: true,
  isolating: true,
  addAttributes() {
    return { noteId: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("data-note-id") } };
  },
  parseHTML() {
    return [{ tag: 'li[data-type="footnote"]', priority: 60 }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ["li", mergeAttributes(HTMLAttributes, { "data-type": "footnote", "data-note-id": String(node.attrs.noteId ?? "") }), 0];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    footnotes: { insertFootnote: () => ReturnType };
  }
}

const key = new PluginKey("footnoteSync");

// Reference noteIds in document order, outside the container.
function refsInOrder(doc: PMNode): string[] {
  const ids: string[] = [];
  doc.forEach((block) => {
    if (block.type.name === "footnotes") return;
    block.descendants((n) => {
      if (n.type.name === "footnoteRef" && n.attrs.noteId) ids.push(String(n.attrs.noteId));
    });
  });
  return ids;
}

function container(doc: PMNode): { node: PMNode; pos: number } | null {
  let found: { node: PMNode; pos: number } | null = null;
  doc.forEach((block, offset) => {
    if (block.type.name === "footnotes") found = { node: block, pos: offset };
  });
  return found;
}

export const FootnoteSync = Extension.create({
  name: "footnoteSync",
  addCommands() {
    return {
      insertFootnote:
        () =>
        ({ chain }) =>
          chain().insertContent({ type: "footnoteRef", attrs: { noteId: newNoteId() } }).run(),
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        appendTransaction(trs, _old, state) {
          if (!trs.some((t) => t.docChanged)) return null;
          const doc = state.doc;
          const wanted = refsInOrder(doc);
          const seen = new Set<string>();
          const order: string[] = [];
          for (const id of wanted) {
            if (!seen.has(id)) {
              seen.add(id);
              order.push(id);
            }
          }
          const box = container(doc);
          const existing = new Map<string, PMNode>();
          const currentOrder: string[] = [];
          if (box) {
            box.node.forEach((note) => {
              const id = String(note.attrs.noteId ?? "");
              existing.set(id, note);
              currentOrder.push(id);
            });
          }
          if (order.join(" ") === currentOrder.join(" ")) return null;
          const schema = state.schema;
          const notes: PMNode[] = [];
          for (const id of order) {
            const keep = existing.get(id);
            notes.push(keep ?? schema.nodes.footnote!.create({ noteId: id }, schema.nodes.paragraph!.create()));
          }
          const tr = state.tr;
          if (box) {
            if (notes.length === 0) tr.delete(box.pos, box.pos + box.node.nodeSize);
            else tr.replaceWith(box.pos, box.pos + box.node.nodeSize, schema.nodes.footnotes!.create(null, notes));
          } else if (notes.length > 0) {
            tr.insert(doc.content.size, schema.nodes.footnotes!.create(null, notes));
          }
          return tr;
        },
      }),
    ];
  },
});

export const Image = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      imageId: { default: null, parseHTML: (el: HTMLElement) => (el.getAttribute("data-image-id") ? Number(el.getAttribute("data-image-id")) : null) },
      alt: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("alt") ?? "" },
      widthPx: { default: null, parseHTML: (el: HTMLElement) => (el.getAttribute("width") ? Number(el.getAttribute("width")) : null) },
    };
  },
  parseHTML() {
    return [{ tag: "img[data-image-id]" }];
  },
});
