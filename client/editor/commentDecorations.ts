// Comment highlights (docs/SPEC.md 6.6 "Comments"; rules 11, 21). Each open thread's anchor is resolved with
// resolveAnchor against its block (found by its `id`, drawn as data-id; the block's text is its plain text
// content) on every change, and on every repagination, and drawn as decorations that never enter the document:
// exact and moved as a highlight on the range, block as a tint on the whole block, detached as nothing. Resolved
// threads draw nothing. The plugin state keeps the resolved anchors with their top in page coordinates
// (unscaled px from the top of the sheet); listeners hear when they change (the margin reads them).
import { Extension, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Anchor } from "../../sp/lib/types";
import { resolveAnchor, type AnchorState } from "../lib/anchors";

// What the plugin needs of a thread (a ThreadView fits).
export type CommentThread = { id: number; anchor: Anchor; open: boolean };

// One open thread's anchor as drawn: its state, its offsets in the block's text, its document range (from = to
// for block and detached; for block the range is the whole block) and its top in page coordinates (null when
// detached or not yet measured). In ascending thread id.
export type ResolvedThread = { threadId: number; state: AnchorState; start: number; end: number; from: number; to: number; top: number | null };

export type CommentState = {
  threads: CommentThread[];
  selected: number | null;
  anchors: ResolvedThread[];
  decorations: DecorationSet;
};

type CommentMeta = { threads?: CommentThread[]; selected?: number | null; tops?: (number | null)[] };

export const commentKey = new PluginKey<CommentState>("nebulaComments");

export const HIGHLIGHT_CLASS = "nebula-comment-highlight";
export const SELECTED_CLASS = "nebula-comment-selected";
export const BLOCK_CLASS = "nebula-comment-block";

type Located = { node: PMNode; pos: number; text: string; posAt: number[] };

// Every node carrying a block id, with its plain text and the document position of each of its characters.
function blocksById(doc: PMNode): Map<string, Located> {
  const out = new Map<string, Located>();
  doc.descendants((node, pos) => {
    const id: unknown = node.attrs.id;
    if (typeof id === "string" && id !== "" && !out.has(id)) {
      const posAt: number[] = [];
      let text = "";
      node.descendants((child, offset) => {
        if (!child.isText) return true;
        const t = child.text ?? "";
        const start = pos + 1 + offset;
        for (let i = 0; i < t.length; i++) posAt.push(start + i);
        text += t;
        return false;
      });
      out.set(id, { node, pos, text, posAt });
    }
    return true;
  });
  return out;
}

function resolveAll(doc: PMNode, threads: CommentThread[], prev: ResolvedThread[]): ResolvedThread[] {
  const blocks = blocksById(doc);
  const tops = new Map<number, number | null>();
  for (const a of prev) tops.set(a.threadId, a.top);
  const out: ResolvedThread[] = [];
  const open = threads.filter((t) => t.open).sort((a, b) => a.id - b.id);
  for (const t of open) {
    const block = blocks.get(t.anchor.blockId) ?? null;
    const r = resolveAnchor(t.anchor, block === null ? null : { id: t.anchor.blockId, text: block.text });
    let from = 0;
    let to = 0;
    if (block !== null && (r.state === "exact" || r.state === "moved")) {
      const first = block.posAt[r.start];
      const last = block.posAt[r.end - 1];
      if (r.end > r.start && first !== undefined && last !== undefined) {
        from = first;
        to = last + 1;
      } else {
        from = block.posAt[r.start] ?? block.pos + 1;
        to = from;
      }
    } else if (block !== null && r.state === "block") {
      from = block.pos;
      to = block.pos + block.node.nodeSize;
    }
    out.push({ threadId: t.id, state: r.state, start: r.start, end: r.end, from, to, top: r.state === "detached" ? null : (tops.get(t.id) ?? null) });
  }
  return out;
}

function decorate(doc: PMNode, anchors: ResolvedThread[], selected: number | null): DecorationSet {
  const decos: Decoration[] = [];
  for (const a of anchors) {
    const mark = a.threadId === selected ? ` ${SELECTED_CLASS}` : "";
    const attrs = { "data-thread-id": String(a.threadId) };
    if ((a.state === "exact" || a.state === "moved") && a.to > a.from) {
      decos.push(Decoration.inline(a.from, a.to, { ...attrs, class: HIGHLIGHT_CLASS + mark }));
    } else if (a.state === "block") {
      decos.push(Decoration.node(a.from, a.to, { ...attrs, class: BLOCK_CLASS + mark }));
    }
  }
  return DecorationSet.create(doc, decos);
}

function build(doc: PMNode, threads: CommentThread[], selected: number | null, prev: ResolvedThread[]): CommentState {
  const anchors = resolveAll(doc, threads, prev);
  return { threads, selected, anchors, decorations: decorate(doc, anchors, selected) };
}

// The zoom scale of the page stack: rendered width over layout width.
function scaleOf(view: EditorView): number {
  const el = view.dom as HTMLElement;
  if (el.offsetWidth <= 0) return 1;
  const s = el.getBoundingClientRect().width / el.offsetWidth;
  return s > 0 ? s : 1;
}

// Each anchor's top in page coordinates: unscaled px from the top of the sheet (the editor's parent).
function measureTops(view: EditorView, anchors: ResolvedThread[]): (number | null)[] {
  if (!view.dom.isConnected) return anchors.map((a) => a.top);
  const frame = (view.dom as HTMLElement).parentElement ?? (view.dom as HTMLElement);
  const origin = frame.getBoundingClientRect().top;
  const scale = scaleOf(view);
  return anchors.map((a) => {
    if (a.state === "detached") return null;
    try {
      if (a.state === "block") {
        const dom = view.nodeDOM(a.from);
        if (dom instanceof HTMLElement) return Math.round((dom.getBoundingClientRect().top - origin) / scale);
      }
      return Math.round((view.coordsAtPos(a.from, 1).top - origin) / scale);
    } catch {
      return null;
    }
  });
}

type Listener = (anchors: ResolvedThread[]) => void;
const listeners = new WeakMap<EditorView, Set<Listener>>();

function snapshot(anchors: ResolvedThread[]): string {
  return JSON.stringify(anchors);
}

export function commentPlugin(): Plugin<CommentState> {
  return new Plugin<CommentState>({
    key: commentKey,
    state: {
      init: (_config, state) => build(state.doc, [], null, []),
      apply: (tr: Transaction, prev: CommentState, _old: EditorState, next: EditorState) => {
        const meta = tr.getMeta(commentKey) as CommentMeta | undefined;
        if (meta?.tops !== undefined && meta.threads === undefined && meta.selected === undefined && !tr.docChanged) {
          const tops = meta.tops;
          if (tops.length !== prev.anchors.length) return prev;
          return { ...prev, anchors: prev.anchors.map((a, i) => ({ ...a, top: tops[i] ?? null })) };
        }
        if (!meta && !tr.docChanged) return prev;
        if (!meta && prev.threads.length === 0) return prev;
        return build(next.doc, meta?.threads ?? prev.threads, meta?.selected !== undefined ? meta.selected : prev.selected, prev.anchors);
      },
    },
    props: {
      decorations: (state) => commentKey.getState(state)?.decorations ?? DecorationSet.empty,
    },
    view: (view) => {
      let last = "";
      let pending = false;
      // Tops are measured after the view has drawn (every update, so every repagination too) and stored in the
      // plugin state by a transaction kept out of the history; only a change dispatches, so this settles.
      const measure = () => {
        pending = false;
        if (view.isDestroyed) return;
        const st = commentKey.getState(view.state);
        if (!st) return;
        const tops = measureTops(view, st.anchors);
        if (tops.some((t, i) => t !== st.anchors[i]?.top)) {
          const tr = view.state.tr.setMeta(commentKey, { tops });
          tr.setMeta("addToHistory", false);
          view.dispatch(tr);
          return;
        }
        const now = snapshot(st.anchors);
        if (now === last) return;
        last = now;
        const set = listeners.get(view);
        if (set) for (const l of set) l(st.anchors);
      };
      const schedule = () => {
        if (pending) return;
        pending = true;
        queueMicrotask(measure);
      };
      schedule();
      return { update: schedule };
    },
  });
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    commentHighlights: {
      setCommentThreads: (threads: CommentThread[]) => ReturnType;
      selectCommentThread: (threadId: number | null) => ReturnType;
    };
  }
}

export const CommentHighlights = Extension.create({
  name: "commentHighlights",
  addCommands() {
    return {
      setCommentThreads:
        (threads: CommentThread[]) =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            const copy = threads.map((t) => ({ id: t.id, open: t.open, anchor: { ...t.anchor } }));
            tr.setMeta(commentKey, { threads: copy });
            tr.setMeta("addToHistory", false);
          }
          return true;
        },
      selectCommentThread:
        (threadId: number | null) =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(commentKey, { selected: threadId });
            tr.setMeta("addToHistory", false);
          }
          return true;
        },
    };
  },
  addProseMirrorPlugins() {
    return [commentPlugin()];
  },
});

// The resolved anchors of the open threads, in ascending thread id.
export function commentAnchors(editor: Editor): ResolvedThread[] {
  return commentKey.getState(editor.state)?.anchors ?? [];
}

// Calls `listener` with the resolved anchors whenever a state, an offset or a top changes. Returns an unsubscribe.
export function onCommentAnchors(editor: Editor, listener: Listener): () => void {
  const view = editor.view;
  let set = listeners.get(view);
  if (!set) {
    set = new Set();
    listeners.set(view, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}
