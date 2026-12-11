// Reduces a stored document (the body's JSON) to its blocks in order, for comparing two documents by structure and
// text with ids ignored (tests/editor/roundtrip.spec.ts). Each entry is { kind, text }:
// - headings carry their level ("heading2"); text blocks inside lists carry the list types and depth
//   ("bulletList>orderedList>paragraph"); a check item carries its state ("taskList[x]>paragraph");
// - a table is one entry whose kind is its shape: rows of cells as colspan x rowspan, header cells marked "h"
//   ("table[h2x1|1x2,1x1|1x1]"), and whose text is the cell texts joined by " | ";
// - an image is one entry "image"; a footnote reference appears as "[^]" in its paragraph's text; each note is a
//   "footnote" entry, in order.
// Text is whitespace-collapsed and trimmed.

export type Json = { type: string; attrs?: Record<string, unknown>; content?: Json[]; text?: string };
export type BlockKind = { kind: string; text: string };

const LISTS = new Set(["bulletList", "orderedList", "taskList"]);

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** The inline text of a block, with "[^]" for each footnote reference. */
export function inlineText(node: Json): string {
  let out = "";
  const walk = (n: Json) => {
    if (n.type === "text") out += n.text ?? "";
    else if (n.type === "footnoteRef") out += "[^]";
    else if (n.type === "hardBreak") out += " ";
    for (const c of n.content ?? []) walk(c);
  };
  walk(node);
  return clean(out);
}

function tableShape(table: Json): BlockKind {
  const rows: string[] = [];
  const texts: string[] = [];
  for (const row of table.content ?? []) {
    const cells: string[] = [];
    for (const cell of row.content ?? []) {
      const span = `${String(cell.attrs?.colspan ?? 1)}x${String(cell.attrs?.rowspan ?? 1)}`;
      cells.push(cell.type === "tableHeader" ? "h" + span : span);
      texts.push(inlineText(cell));
    }
    rows.push(cells.join(","));
  }
  return { kind: `table[${rows.join("|")}]`, text: texts.join(" | ") };
}

function blocks(node: Json, path: string[], out: BlockKind[]): void {
  for (const child of node.content ?? []) {
    const t = child.type;
    if (t === "heading") out.push({ kind: `${path.join("")}heading${String(child.attrs?.level ?? 1)}`, text: inlineText(child) });
    else if (t === "paragraph" || t === "title" || t === "codeBlock") out.push({ kind: `${path.join("")}${t}`, text: inlineText(child) });
    else if (t === "table") out.push(tableShape(child));
    else if (t === "image") out.push({ kind: `${path.join("")}image`, text: "" });
    else if (t === "horizontalRule" || t === "pageBreak") out.push({ kind: `${path.join("")}${t}`, text: "" });
    else if (t === "footnotes") {
      for (const note of child.content ?? []) out.push({ kind: "footnote", text: inlineText(note) });
    } else if (LISTS.has(t)) blocks(child, [...path, `${t}>`], out);
    else if (t === "listItem") blocks(child, path, out);
    else if (t === "taskItem") blocks(child, [...path.slice(0, -1), `taskList[${child.attrs?.checked === true ? "x" : " "}]>`], out);
    else if (t === "blockquote") blocks(child, [...path, "blockquote>"], out);
    else blocks(child, [...path, `${t}>`], out);
  }
}

/** The document's blocks in order. */
export function blockKinds(doc: Json): BlockKind[] {
  const out: BlockKind[] = [];
  blocks(doc, [], out);
  return out;
}

/** The top-level kinds in order, a run of one kind written "kind x N" (the fixtures' README vocabulary). */
export function topLevelRuns(doc: Json): string[] {
  const kinds: string[] = [];
  for (const child of doc.content ?? []) {
    if (child.type === "heading") kinds.push(`heading${String(child.attrs?.level ?? 1)}`);
    else kinds.push(child.type);
  }
  const runs: { kind: string; n: number }[] = [];
  for (const k of kinds) {
    const last = runs[runs.length - 1];
    if (last !== undefined && last.kind === k) last.n += 1;
    else runs.push({ kind: k, n: 1 });
  }
  return runs.map((r) => (r.n > 1 ? `${r.kind} x ${String(r.n)}` : r.kind));
}
