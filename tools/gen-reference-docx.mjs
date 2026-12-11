// Writes client/convert/reference.docx (docs/SPEC.md 6.6 "Export"): pandoc's own default reference document with the
// document type of the mock (docs/mock/README.md: Source Serif 4 11 pt; title 26 pt; headings 16 and 13 pt; Geist
// Mono for code). Deterministic: the same pandoc build gives the same bytes (fixed zip times and file order, fixed
// document properties). Run: node tools/gen-reference-docx.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { convert } from "../node_modules/pandoc-wasm/src/index.node.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "client", "convert", "reference.docx");

const SERIF = "Source Serif 4";
const MONO = "Geist Mono";

function fonts(name) {
  return `<w:rFonts w:ascii="${name}" w:hAnsi="${name}" w:cs="${name}" w:eastAsia="${name}" />`;
}

// Run properties for a style: font, size in points, bold.
function rPr(font, pt, bold = false) {
  const size = String(Math.round(pt * 2));
  return `<w:rPr>${fonts(font)}${bold ? "<w:b /><w:bCs />" : ""}<w:sz w:val="${size}" /><w:szCs w:val="${size}" /></w:rPr>`;
}

// Replaces a style's run properties (keeping everything else). A style without rPr gets one at its end.
function setRunProps(styles, styleId, props) {
  const re = new RegExp(`(<w:style\\b[^>]*w:styleId="${styleId}"[^>]*>)([\\s\\S]*?)(</w:style>)`);
  const m = re.exec(styles);
  if (!m) throw new Error(`gen-reference-docx: no style ${styleId}`);
  const inner = m[2].replace(/<w:rPr>[\s\S]*?<\/w:rPr>/, "").replace(/<w:rPr\s*\/>/, "");
  return styles.replace(re, `${m[1]}${inner}${props}${m[3]}`);
}

// The paragraph style the export gives a page break (client/convert/exportHtml.ts PAGE_BREAK_STYLE): it starts a page.
const PAGE_BREAK = [
  '<w:style w:customStyle="1" w:styleId="PageBreak" w:type="paragraph">',
  '<w:name w:val="Page Break" />',
  '<w:basedOn w:val="Normal" />',
  "<w:qFormat />",
  '<w:pPr><w:pageBreakBefore /><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact" /></w:pPr>',
  "</w:style>",
].join("");

const CORE = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
  "<dc:title>Nebula Docs reference</dc:title>",
  "</cp:coreProperties>",
].join("");

const result = await convert({ from: "markdown", to: "docx", "output-file": "default.docx" }, "", {});
const blob = result.files["default.docx"];
if (!blob) throw new Error(`gen-reference-docx: pandoc wrote nothing: ${result.stderr}`);
const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));

let styles = strFromU8(files["word/styles.xml"]);
// Document defaults: Source Serif 4, 11 pt.
styles = styles.replace(/<w:rPrDefault>[\s\S]*?<\/w:rPrDefault>/, `<w:rPrDefault>${rPr(SERIF, 11)}</w:rPrDefault>`);
styles = setRunProps(styles, "Normal", rPr(SERIF, 11));
styles = setRunProps(styles, "Title", rPr(SERIF, 26, true));
styles = setRunProps(styles, "Heading1", rPr(SERIF, 16, true));
styles = setRunProps(styles, "Heading2", rPr(SERIF, 13, true));
styles = setRunProps(styles, "Heading3", rPr(SERIF, 11, true));
styles = setRunProps(styles, "Heading4", rPr(SERIF, 11, true));
styles = setRunProps(styles, "BlockText", rPr(SERIF, 11));
styles = setRunProps(styles, "FootnoteText", rPr(SERIF, 9));
styles = setRunProps(styles, "SourceCode", rPr(MONO, 10));
styles = setRunProps(styles, "VerbatimChar", rPr(MONO, 10));
styles = styles.replace("</w:styles>", `${PAGE_BREAK}</w:styles>`);
files["word/styles.xml"] = strToU8(styles);
files["docProps/core.xml"] = strToU8(CORE);

// Fixed order and time, so the bytes depend on the content only.
const mtime = new Date("2026-01-01T00:00:00Z");
const entries = {};
for (const name of Object.keys(files).sort()) entries[name] = [files[name], { mtime, level: 9 }];
writeFileSync(out, zipSync(entries));
console.log(`gen-reference-docx: wrote ${out}`);
