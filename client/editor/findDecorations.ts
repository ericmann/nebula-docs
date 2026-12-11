// Find and replace in the editor (docs/SPEC.md 2 "find and replace"; 6.1 findAll). Matches come from findAll
// over the text blocks and are drawn as decorations, the current one in the accent tint; they never enter the
// document. A replace is one transaction, so one undo restores it.
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { findAll } from "../lib/find";

export type Match = { from: number; to: number };

export type FindState = {
  needle: string;
  matchCase: boolean;
  matches: Match[];
  current: number;
  decorations: DecorationSet;
};

type FindMeta = { needle?: string; matchCase?: boolean; current?: number };

export const findKey = new PluginKey<FindState>("nebulaFind");

// Inline nodes without text (hard breaks, footnote references) stand in as this character, so a match never
// runs across them and offsets stay one per document position.
const OBJECT = "￼";

type TextBlock = { id: string; text: string; posAt: number[] };

function textBlocks(doc: PMNode): TextBlock[] {
  const blocks: TextBlock[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = "";
    const posAt: number[] = [];
    node.forEach((child, offset) => {
      const start = pos + 1 + offset;
      if (child.isText) {
        const t = child.text ?? "";
        for (let i = 0; i < t.length; i++) posAt.push(start + i);
        text += t;
      } else {
        posAt.push(start);
        text += OBJECT;
      }
    });
    blocks.push({ id: "p" + String(pos), text, posAt });
    return false;
  });
  return blocks;
}

// Every match in document order.
export function matchesIn(doc: PMNode, needle: string, matchCase: boolean): Match[] {
  if (needle === "") return [];
  const blocks = textBlocks(doc);
  const byId = new Map<string, TextBlock>();
  for (const b of blocks) byId.set(b.id, b);
  const out: Match[] = [];
  for (const m of findAll(
    blocks.map((b) => ({ id: b.id, text: b.text })),
    needle,
    matchCase,
  )) {
    const block = byId.get(m.blockId);
    if (!block) continue;
    const from = block.posAt[m.start];
    const last = block.posAt[m.end - 1];
    if (from === undefined || last === undefined) continue;
    out.push({ from, to: last + 1 });
  }
  return out;
}

const MATCH_STYLE = "background-color: #FFE58A;";
const CURRENT_STYLE = "background-color: #EEF0FF; box-shadow: 0 0 0 1px #3D4EE8;";

function decorate(doc: PMNode, matches: Match[], current: number): DecorationSet {
  return DecorationSet.create(
    doc,
    matches.map((m, i) =>
      Decoration.inline(m.from, m.to, {
        class: i === current ? "nebula-find-match nebula-find-current" : "nebula-find-match",
        style: i === current ? CURRENT_STYLE : MATCH_STYLE,
      }),
    ),
  );
}

function build(doc: PMNode, needle: string, matchCase: boolean, current: number): FindState {
  const matches = matchesIn(doc, needle, matchCase);
  const at = matches.length === 0 ? -1 : Math.min(Math.max(current, 0), matches.length - 1);
  return { needle, matchCase, matches, current: at, decorations: decorate(doc, matches, at) };
}

export function findPlugin(): Plugin<FindState> {
  return new Plugin<FindState>({
    key: findKey,
    state: {
      init: (_config, state) => build(state.doc, "", false, 0),
      apply: (tr: Transaction, prev: FindState, _old: EditorState, next: EditorState) => {
        const meta = tr.getMeta(findKey) as FindMeta | undefined;
        if (!meta && !tr.docChanged) return prev;
        if (!meta && prev.needle === "") return prev;
        return build(next.doc, meta?.needle ?? prev.needle, meta?.matchCase ?? prev.matchCase, meta?.current ?? prev.current);
      },
    },
    props: {
      decorations: (state) => findKey.getState(state)?.decorations ?? DecorationSet.empty,
    },
  });
}

export function findState(editor: Editor): FindState | null {
  return findKey.getState(editor.state) ?? null;
}

// Selects the current match and scrolls it into view, without taking focus.
function reveal(editor: Editor): void {
  const s = findState(editor);
  const m = s && s.current >= 0 ? s.matches[s.current] : undefined;
  if (!m) return;
  const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, m.from, m.to));
  editor.view.dispatch(tr.scrollIntoView());
}

export function setNeedle(editor: Editor, needle: string, matchCase: boolean): void {
  editor.view.dispatch(editor.state.tr.setMeta(findKey, { needle, matchCase, current: 0 }));
  reveal(editor);
}

// Moves the current match by `delta`, wrapping at both ends.
export function moveMatch(editor: Editor, delta: number): void {
  const s = findState(editor);
  if (!s || s.matches.length === 0) return;
  const n = s.matches.length;
  const next = (((s.current + delta) % n) + n) % n;
  editor.view.dispatch(editor.state.tr.setMeta(findKey, { current: next }));
  reveal(editor);
}

// Replaces the current match in one transaction; the current index then names the match after it.
export function replaceCurrent(editor: Editor, replacement: string): boolean {
  const s = findState(editor);
  if (!editor.isEditable || !s || s.current < 0) return false;
  const m = s.matches[s.current];
  if (!m) return false;
  editor.view.dispatch(editor.state.tr.insertText(replacement, m.from, m.to));
  reveal(editor);
  return true;
}

// Replaces every match in one transaction (one undo restores them all). Returns how many were replaced.
export function replaceAll(editor: Editor, replacement: string): number {
  const s = findState(editor);
  if (!editor.isEditable || !s || s.matches.length === 0) return 0;
  const tr = editor.state.tr;
  for (let i = s.matches.length - 1; i >= 0; i--) {
    const m = s.matches[i]!;
    tr.insertText(replacement, m.from, m.to);
  }
  editor.view.dispatch(tr);
  return s.matches.length;
}
