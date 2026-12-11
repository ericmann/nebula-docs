// Block ids (docs/SPEC.md 6.4 "Block ids"). An appended transaction gives every block node that carries an `id`
// attribute an id when it has none (or one that does not match the anchor pattern), and a fresh id to the second
// and later holders, in document order, of a duplicated id. So: an edit inside a block keeps its id; a split keeps
// the id on the first half (the second half has none, keepOnSplit is false); a join keeps the first block; pasted
// blocks arrive without ids (transformPasted strips them) and get new ones; ids are unique in the document.
// The load-time fill runs once on create and is kept out of the undo history.
import { Extension } from "@tiptap/core";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { isBlockId } from "../lib/blockId";
import { createIdSource, type IdSource } from "../platform/ids";

const key = new PluginKey("blockIds");

function carriesId(node: PMNode): boolean {
  return Object.prototype.hasOwnProperty.call(node.attrs, "id");
}

// Returns a transaction setting the missing and duplicated ids, or null when every id is present and unique.
export function fillBlockIds(state: EditorState, source: IdSource): Transaction | null {
  const all = new Set<string>();
  state.doc.descendants((node) => {
    if (carriesId(node) && isBlockId(node.attrs.id)) all.add(String(node.attrs.id));
  });
  const seen = new Set<string>();
  const fixes: { pos: number; id: string }[] = [];
  state.doc.descendants((node, pos) => {
    if (!carriesId(node)) return;
    const id = node.attrs.id;
    if (isBlockId(id) && !seen.has(String(id))) {
      seen.add(String(id));
      return;
    }
    let fresh = source.next();
    while (all.has(fresh)) fresh = source.next();
    all.add(fresh);
    seen.add(fresh);
    fixes.push({ pos, id: fresh });
  });
  if (fixes.length === 0) return null;
  const tr = state.tr;
  for (const fix of fixes) tr.setNodeAttribute(fix.pos, "id", fix.id);
  return tr;
}

function stripIds(fragment: Fragment): Fragment {
  const nodes: PMNode[] = [];
  fragment.forEach((node) => {
    if (node.isText) {
      nodes.push(node);
      return;
    }
    const attrs = carriesId(node) ? { ...node.attrs, id: null } : node.attrs;
    nodes.push(node.type.create(attrs, stripIds(node.content), node.marks));
  });
  return Fragment.fromArray(nodes);
}

export const BlockIds = Extension.create<Record<string, never>, { source: IdSource }>({
  name: "blockIds",
  onCreate() {
    const tr = fillBlockIds(this.editor.state, this.storage.source);
    if (tr) this.editor.view.dispatch(tr.setMeta("addToHistory", false));
  },
  addStorage() {
    return { source: createIdSource() };
  },
  addProseMirrorPlugins() {
    const source = this.storage.source;
    return [
      new Plugin({
        key,
        appendTransaction(trs, _old, state) {
          if (!trs.some((t) => t.docChanged)) return null;
          return fillBlockIds(state, source);
        },
        props: {
          transformPasted(slice) {
            return new Slice(stripIds(slice.content), slice.openStart, slice.openEnd);
          },
        },
      }),
    ];
  },
});
