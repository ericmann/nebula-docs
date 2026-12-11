// Turns docs/fixtures/demo-org.json and docs/fixtures/demo-docs/*.md into sp/data/demoContent.ts (docs/SPEC.md 6.7),
// and writes the same bodies and threads to docs/fixtures/demo-docs/bodies.json for tests/editor/demo-bodies.spec.ts.
// Deterministic: same input, same files. Usage: node tools/gen-demo.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import yaml from "js-yaml";
import MarkdownIt from "markdown-it";
import markdownItFootnote from "markdown-it-footnote";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = JSON.parse(readFileSync(join(root, "docs", "fixtures", "demo-org.json"), "utf8"));

// Every non-ASCII character becomes a \uXXXX escape, so the module is ASCII (rule 20 applies to bodies; this keeps it uniform).
function lit(value) {
  return JSON.stringify(value).replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

// ---- Demo bodies (docs/fixtures/demo-docs/*.md) ----
// Each file: YAML front matter (key, title, headerText, threads, versions) and Markdown. The body is schema version 1:
// a title, then the blocks, then the footnotes container. Block ids are derived from the document key and the
// block's index in document order, so a second run writes the same ids.

const SCHEMA_VERSION = 1;
const ID_TYPES = new Set([
  "title", "heading", "paragraph", "blockquote", "codeBlock", "horizontalRule", "pageBreak", "bulletList", "orderedList",
  "taskList", "listItem", "taskItem", "table", "tableRow", "tableHeader", "tableCell", "image", "footnotes", "footnote",
]);
const ID_PATTERN = /^[a-z0-9]{8,32}$/;

// FNV-1a of the key, as eight base-36 characters: the id prefix of one document.
function keyPrefix(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(8, "0").slice(-8);
}

function readDoc(file) {
  const text = readFileSync(file, "utf8");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`gen-demo: ${file} has no front matter`);
  return { meta: yaml.load(m[1]), markdown: m[2] };
}

function toBody(meta, markdown) {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false }).use(markdownItFootnote);
  const env = {};
  const tokens = md.parse(markdown, env);
  const noteIds = new Map();
  const noteId = (id) => {
    if (!noteIds.has(id)) noteIds.set(id, `${keyPrefix(meta.key)}n${noteIds.size + 1}`);
    return noteIds.get(id);
  };

  // Inline tokens to text nodes with marks.
  function inline(children) {
    const out = [];
    const marks = [];
    for (const t of children ?? []) {
      if (t.type === "text" || t.type === "code_inline") {
        if (t.content === "") continue;
        const m = marks.slice();
        if (t.type === "code_inline") m.push({ type: "code" });
        out.push(m.length > 0 ? { type: "text", text: t.content, marks: m } : { type: "text", text: t.content });
      } else if (t.type === "softbreak") {
        out.push(marks.length > 0 ? { type: "text", text: " ", marks: marks.slice() } : { type: "text", text: " " });
      } else if (t.type === "hardbreak") {
        out.push({ type: "hardBreak" });
      } else if (t.type === "strong_open") marks.push({ type: "bold" });
      else if (t.type === "em_open") marks.push({ type: "italic" });
      else if (t.type === "link_open") marks.push({ type: "link", attrs: { href: t.attrGet("href") } });
      else if (t.type === "strong_close" || t.type === "em_close" || t.type === "link_close") marks.pop();
      else if (t.type === "footnote_ref") out.push({ type: "footnoteRef", attrs: { noteId: noteId(t.meta.id) } });
      else if (t.type === "footnote_anchor") continue;
      else throw new Error(`gen-demo: ${meta.key}: inline token ${t.type}`);
    }
    // Merge neighbouring texts with the same marks (the editor would).
    const merged = [];
    for (const n of out) {
      const last = merged[merged.length - 1];
      if (last && last.type === "text" && n.type === "text" && JSON.stringify(last.marks ?? []) === JSON.stringify(n.marks ?? [])) last.text += n.text;
      else merged.push(n);
    }
    return merged;
  }

  // Block tokens [i, end) to nodes; returns [nodes, next index].
  function blocks(i, stop) {
    const out = [];
    while (i < tokens.length && tokens[i].type !== stop) {
      const t = tokens[i];
      if (t.type === "heading_open") {
        const level = Math.min(4, Math.max(1, Number(t.tag.slice(1)) - 1));
        const content = inline(tokens[i + 1].children);
        out.push({ type: "heading", attrs: { level }, content });
        i += 3;
      } else if (t.type === "paragraph_open") {
        const content = inline(tokens[i + 1].children);
        if (content.length === 1 && content[0].type === "text" && content[0].text.trim() === "\\pagebreak") out.push({ type: "pageBreak" });
        else out.push(content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" });
        // A footnote's paragraph carries the back-link anchor between its text and its close.
        i += 2;
        while (tokens[i].type !== "paragraph_close") i += 1;
        i += 1;
      } else if (t.type === "bullet_list_open" || t.type === "ordered_list_open") {
        const ordered = t.type === "ordered_list_open";
        const close = ordered ? "ordered_list_close" : "bullet_list_close";
        i += 1;
        const items = [];
        while (tokens[i].type !== close) {
          const [content, next] = blocks(i + 1, "list_item_close");
          items.push({ type: "listItem", content });
          i = next + 1;
        }
        const start = Number(t.attrGet("start") ?? 1);
        out.push(ordered ? { type: "orderedList", attrs: { start }, content: items } : { type: "bulletList", content: items });
        i += 1;
      } else if (t.type === "table_open") {
        const rows = [];
        i += 1;
        while (tokens[i].type !== "table_close") {
          const tt = tokens[i];
          if (tt.type === "tr_open") {
            const cells = [];
            i += 1;
            while (tokens[i].type !== "tr_close") {
              const c = tokens[i];
              const header = c.type === "th_open";
              const content = inline(tokens[i + 1].children);
              cells.push({ type: header ? "tableHeader" : "tableCell", content: [content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" }] });
              i += 3;
            }
            rows.push({ type: "tableRow", content: cells });
          }
          i += 1;
        }
        out.push({ type: "table", content: rows });
        i += 1;
      } else if (t.type === "footnote_block_open") {
        const notes = [];
        i += 1;
        while (tokens[i].type !== "footnote_block_close") {
          const f = tokens[i];
          const [content, next] = blocks(i + 1, "footnote_close");
          notes.push({ type: "footnote", attrs: { noteId: noteId(f.meta.id) }, content });
          i = next + 1;
        }
        out.push({ type: "footnotes", content: notes });
        i += 1;
      } else if (t.type === "hr") {
        out.push({ type: "horizontalRule" });
        i += 1;
      } else if (t.type === "blockquote_open") {
        const [content, next] = blocks(i + 1, "blockquote_close");
        out.push({ type: "blockquote", content });
        i = next + 1;
      } else {
        throw new Error(`gen-demo: ${meta.key}: block token ${t.type}`);
      }
    }
    return [out, i];
  }

  const [content] = blocks(0, "__end__");
  const doc = { type: "doc", content: [{ type: "title", content: [{ type: "text", text: meta.title }] }, ...content] };
  // Deterministic ids, in document order.
  const prefix = keyPrefix(meta.key);
  let n = 0;
  const assign = (node) => {
    if (ID_TYPES.has(node.type)) {
      n += 1;
      const id = prefix + n.toString(36).padStart(4, "0");
      if (!ID_PATTERN.test(id)) throw new Error(`gen-demo: bad id ${id}`);
      node.attrs = { id, ...(node.attrs ?? {}) };
    }
    for (const c of node.content ?? []) assign(c);
  };
  for (const c of doc.content) assign(c);
  return doc;
}

// The plain text of a text block (what anchors count in), and every text block of the document in order.
function plain(node) {
  let t = "";
  for (const c of node.content ?? []) if (c.type === "text") t += c.text;
  return t;
}
function textBlocks(node, out = []) {
  for (const c of node.content ?? []) {
    if (c.type === "paragraph" || c.type === "heading" || c.type === "title") out.push(c);
    else textBlocks(c, out);
  }
  return out;
}

// A thread's anchor against the generated blocks: exact when the quote occurs in the block that starts with `block`;
// the paragraph alone when it does not (the quote changed after the comment); detached when no block starts so.
function anchorOf(doc, key, thread) {
  const block = textBlocks(doc).find((b) => plain(b).startsWith(thread.block));
  if (!block) return { anchor: { blockId: keyPrefix(key) + "zzzz", start: 0, end: thread.quote.length, quote: thread.quote }, expect: "detached" };
  const text = plain(block);
  const at = text.indexOf(thread.quote);
  if (at < 0) return { anchor: { blockId: block.attrs.id, start: 0, end: Math.min(thread.quote.length, text.length), quote: thread.quote }, expect: "block" };
  return { anchor: { blockId: block.attrs.id, start: at, end: at + thread.quote.length, quote: thread.quote }, expect: "exact" };
}

const docsDir = join(root, "docs", "fixtures", "demo-docs");
const demoDocs = [];
for (const file of readdirSync(docsDir).filter((f) => f.endsWith(".md")).sort()) {
  const { meta, markdown } = readDoc(join(docsDir, file));
  const body = toBody(meta, markdown);
  const top = body.content;
  const footnotes = top.length > 0 && top[top.length - 1].type === "footnotes" ? top[top.length - 1] : null;
  const blocks = footnotes ? top.slice(0, -1) : top;
  const threads = (meta.threads ?? []).map((t) => {
    const { anchor, expect } = anchorOf(body, meta.key, t);
    return {
      authorKey: t.author,
      open: t.open === true,
      anchor,
      expect,
      daysAgo: t.daysAgo,
      time: t.time,
      body: t.body,
      replies: (t.replies ?? []).map((r) => ({ authorKey: r.author, daysAgo: r.daysAgo, time: r.time, body: r.body })),
    };
  });
  const versions = (meta.versions ?? []).map((v) => ({ rev: v.rev, kind: v.kind, label: v.label ?? "", authorKey: v.author, daysAgo: v.daysAgo, time: v.time, blocks: v.blocks }));
  demoDocs.push({ key: meta.key, headerText: meta.headerText ?? "", body, blocks, footnotes, threads, versions });
}
for (const d of fixture.documents) {
  if (!demoDocs.some((x) => x.key === d.key)) throw new Error(`gen-demo: no Markdown for ${d.key}`);
}

// Words in a node, as the editor counts them (client/lib/words.ts: whitespace-separated runs of the text, blocks
// separated by a space).
function wordsIn(node) {
  const texts = [];
  const walk = (n) => {
    if (n.type === "text") texts.push(n.text);
    else {
      for (const c of n.content ?? []) walk(c);
      texts.push(" ");
    }
  };
  walk(node);
  const words = texts.join("").trim();
  return words === "" ? 0 : words.split(/\s+/).length;
}

// A top-level block as stored: JSON with every non-ASCII character escaped (rule 20).
function asciiJson(value) {
  return JSON.stringify(value).replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

const lines = [];
lines.push("// generated by tools/gen-demo.mjs from docs/fixtures/demo-org.json. Do not edit by hand.");
lines.push('import type { Access, GrantRole, MemberStatus, OrgRole } from "../lib/types";');
lines.push("");
lines.push("export type DemoPerson = { key: string; displayName: string; orgRole: OrgRole; status: MemberStatus };");
lines.push("export type DemoFolder = { key: string; name: string; parentKey: string | null; ownerKey: string };");
lines.push("export type DemoFolderGrant = { folderKey: string; memberKey: string; role: GrantRole };");
lines.push("export type DemoGrant = { memberKey: string; role: GrantRole };");
lines.push(
  "export type DemoDocument = { key: string; title: string; folderKey: string | null; ownerKey: string; generalAccess: Access; grants: DemoGrant[]; homeRole: GrantRole | null; openThreads: number; resolvedThreads: number; editedDaysAgo: number; trashedDaysAgo: number | null; isTemplate: boolean };",
);
lines.push(
  "export type DemoAnchor = { blockId: string; start: number; end: number; quote: string };",
);
lines.push("export type DemoReply = { authorKey: string; daysAgo: number; time: string; body: string };");
lines.push(
  "export type DemoThread = { authorKey: string; open: boolean; anchor: DemoAnchor; daysAgo: number; time: string; body: string; replies: DemoReply[] };",
);
lines.push("export type DemoVersion = { rev: number; kind: string; label: string; authorKey: string; daysAgo: number; time: string; blocks: number };");
lines.push(
  "// A body is its top-level blocks as stored JSON strings, the footnotes container apart: a version of N blocks is\n// the envelope around the first N blocks and the container, joined without parsing (demoBody).",
);
lines.push(
  "export type DemoContent = { key: string; headerText: string; blocks: string[]; footnotes: string | null; blockWords: number[]; footnoteWords: number; threads: DemoThread[]; versions: DemoVersion[] };",
);
lines.push("");
lines.push(`export const DEMO_ORG_NAME: string = ${lit(fixture.org.name)};`);
lines.push(`export const DEMO_JOIN_CODE: string = ${lit(fixture.org.joinCode)};`);
lines.push("");
lines.push("export const DEMO_PEOPLE: DemoPerson[] = [");
for (const p of fixture.people) {
  lines.push(`  { key: ${lit(p.key)}, displayName: ${lit(p.displayName)}, orgRole: ${lit(p.orgRole)}, status: ${lit(p.status)} },`);
}
lines.push("];");
lines.push("");
lines.push("export const DEMO_FOLDERS: DemoFolder[] = [");
for (const f of fixture.folders) {
  lines.push(`  { key: ${lit(f.key)}, name: ${lit(f.name)}, parentKey: ${lit(f.parent)}, ownerKey: ${lit(f.owner)} },`);
}
lines.push("];");
lines.push("");
lines.push("export const DEMO_FOLDER_GRANTS: DemoFolderGrant[] = [");
for (const g of fixture.folderGrants) {
  lines.push(`  { folderKey: ${lit(g.folder)}, memberKey: ${lit(g.member)}, role: ${lit(g.role)} },`);
}
lines.push("];");
lines.push("");
lines.push("export const DEMO_DOCUMENTS: DemoDocument[] = [");
for (const d of fixture.documents) {
  const grants = "[" + d.grants.map((g) => `{ memberKey: ${lit(g.member)}, role: ${lit(g.role)} }`).join(", ") + "]";
  lines.push("  {");
  lines.push(`    key: ${lit(d.key)},`);
  lines.push(`    title: ${lit(d.title)},`);
  lines.push(`    folderKey: ${lit(d.folder)},`);
  lines.push(`    ownerKey: ${lit(d.owner)},`);
  lines.push(`    generalAccess: ${lit(d.generalAccess)},`);
  lines.push(`    grants: ${grants},`);
  lines.push(`    homeRole: ${lit(d.homeRole)},`);
  lines.push(`    openThreads: ${d.openThreads},`);
  lines.push(`    resolvedThreads: ${d.resolvedThreads},`);
  lines.push(`    editedDaysAgo: ${d.editedDaysAgo},`);
  lines.push(`    trashedDaysAgo: ${lit(d.trashedDaysAgo)},`);
  lines.push(`    isTemplate: ${d.isTemplate},`);
  lines.push("  },");
}
lines.push("];");
lines.push("");
lines.push("export const DEMO_CONTENT: DemoContent[] = [");
for (const d of demoDocs) {
  lines.push("  {");
  lines.push(`    key: ${lit(d.key)},`);
  lines.push(`    headerText: ${lit(d.headerText)},`);
  lines.push("    blocks: [");
  for (const b of d.blocks) lines.push(`      ${lit(asciiJson(b))},`);
  lines.push("    ],");
  lines.push(`    footnotes: ${d.footnotes ? lit(asciiJson(d.footnotes)) : "null"},`);
  lines.push(`    blockWords: [${d.blocks.map(wordsIn).join(", ")}],`);
  lines.push(`    footnoteWords: ${d.footnotes ? wordsIn(d.footnotes) : 0},`);
  lines.push("    threads: [");
  for (const t of d.threads) {
    const replies = "[" + t.replies.map((r) => `{ authorKey: ${lit(r.authorKey)}, daysAgo: ${r.daysAgo}, time: ${lit(r.time)}, body: ${lit(r.body)} }`).join(", ") + "]";
    const a = t.anchor;
    lines.push(
      `      { authorKey: ${lit(t.authorKey)}, open: ${t.open}, anchor: { blockId: ${lit(a.blockId)}, start: ${a.start}, end: ${a.end}, quote: ${lit(a.quote)} }, daysAgo: ${t.daysAgo}, time: ${lit(t.time)}, body: ${lit(t.body)}, replies: ${replies} },`,
    );
  }
  lines.push("    ],");
  lines.push("    versions: [");
  for (const v of d.versions) {
    lines.push(`      { rev: ${v.rev}, kind: ${lit(v.kind)}, label: ${lit(v.label)}, authorKey: ${lit(v.authorKey)}, daysAgo: ${v.daysAgo}, time: ${lit(v.time)}, blocks: ${v.blocks} },`);
  }
  lines.push("    ],");
  lines.push("  },");
}
lines.push("];");
lines.push("");
lines.push("// The stored body of a demo document holding its first `count` blocks (all of them when count is 0 or more than");
lines.push("// there are), then the footnotes container: the envelope is written around the stored strings, never parsed.");
lines.push("export function demoBody(content: DemoContent, count: number): string {");
lines.push("  let n = content.blocks.length;");
lines.push("  if (count > 0 && count < n) n = count;");
lines.push("  const parts: string[] = [];");
lines.push("  for (let i = 0; i < n; i++) parts.push(content.blocks[i] ?? \"\");");
lines.push("  if (content.footnotes !== null) parts.push(content.footnotes);");
lines.push(`  return "{\\"schemaVersion\\":${SCHEMA_VERSION},\\"type\\":\\"doc\\",\\"content\\":[" + parts.join(",") + "]}";`);
lines.push("}");
lines.push("");
lines.push("// The word count of demoBody(content, count).");
lines.push("export function demoWordCount(content: DemoContent, count: number): number {");
lines.push("  let n = content.blockWords.length;");
lines.push("  if (count > 0 && count < n) n = count;");
lines.push("  let words = content.footnoteWords;");
lines.push("  for (let i = 0; i < n; i++) words = words + (content.blockWords[i] ?? 0);");
lines.push("  return words;");
lines.push("}");
lines.push("");

const out = lines.join("\n");
for (let i = 0; i < out.length; i++) {
  if (out.charCodeAt(i) > 0x7e && out[i] !== "\n") {
    console.error("gen-demo: non-ASCII output at " + i);
    process.exit(1);
  }
}
writeFileSync(join(root, "sp", "data", "demoContent.ts"), out);
// The same bodies and threads for the editor test, which loads them into the harness.
const fixtureOut = {};
for (const d of demoDocs) {
  fixtureOut[d.key] = {
    body: { schemaVersion: SCHEMA_VERSION, ...d.body },
    threads: d.threads.map((t) => ({ authorKey: t.authorKey, open: t.open, anchor: t.anchor, expect: t.expect })),
  };
}
writeFileSync(join(docsDir, "bodies.json"), JSON.stringify(fixtureOut, null, 1) + "\n");
console.log(`gen-demo: wrote sp/data/demoContent.ts and docs/fixtures/demo-docs/bodies.json (${demoDocs.length} documents)`);
