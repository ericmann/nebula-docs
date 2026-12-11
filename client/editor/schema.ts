// The document schema, schemaVersion 1 (docs/SPEC.md 6.4). There is no raw HTML node and no page node (rule 21):
// pageBreak, a hard break the author inserts, is the only pagination-related node.
import { Extension, Node, mergeAttributes, type AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { config } from "../../sp/lib/config";
import { safeHref } from "../lib/links";
import { getServer } from "../platform/server";
import { Footnote, FootnoteRef, Footnotes, FootnoteSync, Image } from "./footnotes";

// Block types that carry an id (P3-18 fills it), and the text blocks that carry align.
export const BLOCK_TYPES: string[] = [
  "title",
  "heading",
  "paragraph",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "pageBreak",
  "bulletList",
  "orderedList",
  "taskList",
  "listItem",
  "taskItem",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "image",
  "footnotes",
  "footnote",
];
export const TEXT_BLOCK_TYPES: string[] = ["title", "heading", "paragraph"];
const ALIGNS = ["left", "center", "right", "justify"];

export const NebulaDocument = Node.create({
  name: "doc",
  topNode: true,
  content: "title? block+ footnotes?",
  addAttributes() {
    return {
      bodyFont: { default: config.docDefaults.bodyFont },
      bodySizePt: { default: config.docDefaults.bodySizePt },
    };
  },
});

export const Title = Node.create({
  name: "title",
  content: "inline*",
  defining: true,
  parseHTML() {
    return [{ tag: 'div[data-type="title"]', priority: 60 }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "title", class: "doc-title" }), 0];
  },
});

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "page-break", class: "page-break", contenteditable: "false" })];
  },
});

// Headings render one level below their own (h2 for level 1) so the page keeps a single h1; data-level carries
// the level back. Plain h1 to h6 from imported HTML map to levels 1 to 4.
export const NebulaHeading = Heading.extend({
  parseHTML() {
    const rules: { tag: string; attrs: { level: number }; priority?: number }[] = [];
    for (let level = 1; level <= 4; level++) rules.push({ tag: `[data-level="${level}"]`, attrs: { level }, priority: 60 });
    for (let n = 1; n <= 6; n++) rules.push({ tag: `h${n}`, attrs: { level: Math.min(n, 4) } });
    return rules;
  },
  renderHTML({ node, HTMLAttributes }) {
    const level = Number(node.attrs.level) || 1;
    return [`h${level + 1}`, mergeAttributes(HTMLAttributes, { "data-level": String(level) }), 0];
  },
}).configure({ levels: [1, 2, 3, 4] });

// An image stores imageId, alt and widthPx; its src is derived from imageId and never stored.
export const DocImage = Image.extend({
  renderHTML({ node, HTMLAttributes }) {
    const id = node.attrs.imageId;
    const attrs: Record<string, string> = { "data-image-id": id === null ? "" : String(id), alt: String(node.attrs.alt ?? ""), class: "doc-image" };
    if (id !== null) attrs.src = getServer().imageUrl(Number(id));
    if (node.attrs.widthPx) attrs.width = String(node.attrs.widthPx);
    return ["img", mergeAttributes(HTMLAttributes, attrs)];
  },
});

export const BlockAttributes = Extension.create({
  name: "blockAttributes",
  addGlobalAttributes() {
    return [
      {
        types: BLOCK_TYPES,
        attributes: {
          id: {
            default: null,
            keepOnSplit: false,
            parseHTML: (el: HTMLElement) => el.getAttribute("data-id"),
            renderHTML: (attrs: Record<string, unknown>) => (attrs.id ? { "data-id": String(attrs.id) } : {}),
          },
        },
      },
      {
        types: TEXT_BLOCK_TYPES,
        attributes: {
          align: {
            default: "left",
            parseHTML: (el: HTMLElement) => {
              const a = el.style.textAlign || el.getAttribute("data-align") || "left";
              return ALIGNS.includes(a) ? a : "left";
            },
            renderHTML: (attrs: Record<string, unknown>) => {
              const a = String(attrs.align ?? "left");
              if (a === "left") return {};
              return { "data-align": a, style: `text-align: ${a}` };
            },
          },
        },
      },
    ];
  },
});

export function documentExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      document: false,
      trailingNode: false,
      heading: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        protocols: ["http", "https", "mailto"],
        isAllowedUri: (url: string) => safeHref(url) !== null,
        shouldAutoLink: (url: string) => safeHref(url) !== null,
      },
    }),
    NebulaHeading,
    NebulaDocument,
    Title,
    PageBreak,
    Subscript,
    Superscript,
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    DocImage,
    FootnoteRef,
    Footnotes,
    Footnote,
    FootnoteSync,
    BlockAttributes,
  ];
}
