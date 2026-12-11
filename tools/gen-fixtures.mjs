// Generates test fixtures. `node tools/gen-fixtures.mjs docx` writes the five Word round-trip files (docs/SPEC.md 8
// Phase 7) to docs/fixtures/docx/ with the docx package, plus their README; see docxFixtures() below.
// `node tools/gen-fixtures.mjs fidelity` writes the five page-fidelity documents
// (docs/SPEC.md 6.5 "Page-fidelity test") to docs/fixtures/fidelity/. Deterministic: a seeded generator of its own,
// so every run writes the same bytes. Each file is { setup, body, images }: setup is a DocSetup, body the document
// (schema version 1) with valid block ids, images the small PNGs the body refers to by imageId, as base64. Every
// word of text is distinct and numbered, so the first and last eight words of every page are unique. The text is
// fictional filler.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMA_VERSION = 1;

// mulberry32: a small seeded generator, so the output never depends on Math.random.
function generator(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEMS = [
  "amber", "basin", "cedar", "delta", "ember", "fjord", "grove", "harbor", "inlet", "juniper", "kestrel", "lagoon",
  "meadow", "nimbus", "orchard", "prairie", "quarry", "ridge", "summit", "tundra", "upland", "valley", "willow",
  "yarrow", "zephyr", "beacon", "canyon", "dune", "estuary", "fern", "glacier", "heath", "island", "lantern",
  "marsh", "north", "oasis", "pebble", "quill", "river", "spruce", "thicket", "umber", "vista", "wharf",
];

// One document's words: a stem and a running number, so no word repeats anywhere in the document.
function words(rand) {
  let n = 0;
  const word = () => {
    n += 1;
    const stem = STEMS[Math.floor(rand() * STEMS.length)];
    return `${stem}${n}`;
  };
  const sentence = (min, max) => {
    const count = min + Math.floor(rand() * (max - min + 1));
    const out = [];
    for (let i = 0; i < count; i++) out.push(word());
    const s = out.join(" ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  };
  const paragraph = (min, max) => {
    const target = min + Math.floor(rand() * (max - min + 1));
    const parts = [];
    let total = 0;
    while (total < target) {
      const s = sentence(6, 18);
      total += s.split(" ").length;
      parts.push(s);
    }
    return parts.join(" ");
  };
  return { word, sentence, paragraph };
}

// Block ids: a fixed eight-character stem per document and a counter, both base 36 (the pattern of SPEC 6.4).
function ids(stem) {
  let n = 0;
  return () => {
    n += 1;
    return stem + n.toString(36).padStart(4, "0");
  };
}

const text = (t) => [{ type: "text", text: t }];

function setupOf(paper, marginMil) {
  return {
    page: {
      paper,
      orientation: "portrait",
      marginTopMil: marginMil,
      marginBottomMil: marginMil,
      marginLeftMil: marginMil,
      marginRightMil: marginMil,
    },
    headerText: "",
    footerKind: "none",
    firstPageDifferent: true,
  };
}

function doc(content) {
  return { schemaVersion: SCHEMA_VERSION, type: "doc", attrs: { bodyFont: "Source Serif 4", bodySizePt: 11 }, content };
}

// A solid-color PNG of the given size (8-bit RGB), built with zlib alone.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(width, height, rgb) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = rgb[0];
    row[2 + x * 3] = rgb[1];
    row[3 + x * 3] = rgb[2];
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Headings and paragraphs, a heading before every few paragraphs.
function plainContent(w, id, rand, paragraphs) {
  const content = [{ type: "title", attrs: { id: id() }, content: text(w.sentence(3, 5).replace(/\.$/, "")) }];
  for (let i = 0; i < paragraphs; i++) {
    if (i % 6 === 0) {
      const level = i % 18 === 0 ? 1 : 2;
      content.push({ type: "heading", attrs: { id: id(), level }, content: text(w.sentence(2, 5).replace(/\.$/, "")) });
    }
    content.push({ type: "paragraph", attrs: { id: id() }, content: text(w.paragraph(60, 130)) });
  }
  return content;
}

function plain50() {
  const rand = generator(5001);
  const w = words(rand);
  const id = ids("fixplain");
  return { setup: setupOf("letter", 1000), body: doc(plainContent(w, id, rand, 125)), images: [] };
}

function tables() {
  const rand = generator(5002);
  const w = words(rand);
  const id = ids("fixtable");
  const content = [{ type: "title", attrs: { id: id() }, content: text(w.sentence(3, 5).replace(/\.$/, "")) }];
  for (let t = 0; t < 3; t++) {
    for (let i = 0; i < 4; i++) content.push({ type: "paragraph", attrs: { id: id() }, content: text(w.paragraph(50, 110)) });
    const cols = 3;
    const rows = 24 + Math.floor(rand() * 16);
    const cell = (type, value) => ({ type, content: [{ type: "paragraph", attrs: { id: id() }, content: text(value) }] });
    const tableRows = [{ type: "tableRow", content: Array.from({ length: cols }, () => cell("tableHeader", w.sentence(1, 2).replace(/\.$/, ""))) }];
    for (let r = 0; r < rows; r++) {
      tableRows.push({ type: "tableRow", content: Array.from({ length: cols }, () => cell("tableCell", w.sentence(1, 4).replace(/\.$/, ""))) });
    }
    content.push({ type: "table", attrs: { id: id() }, content: tableRows });
  }
  content.push({ type: "paragraph", attrs: { id: id() }, content: text(w.paragraph(50, 110)) });
  return { setup: setupOf("letter", 1000), body: doc(content), images: [] };
}

function footnotes() {
  const rand = generator(5003);
  const w = words(rand);
  const id = ids("fixnotes");
  const content = [{ type: "title", attrs: { id: id() }, content: text(w.sentence(3, 5).replace(/\.$/, "")) }];
  const notes = [];
  for (let i = 0; i < 40; i++) {
    if (i % 7 === 0) content.push({ type: "heading", attrs: { id: id(), level: 2 }, content: text(w.sentence(2, 4).replace(/\.$/, "")) });
    if (i % 3 === 1) {
      const noteId = `n${String(notes.length + 1).padStart(3, "0")}`;
      content.push({
        type: "paragraph",
        attrs: { id: id() },
        content: [...text(w.paragraph(40, 90)), { type: "footnoteRef", attrs: { noteId } }, ...text(" " + w.sentence(5, 12))],
      });
      notes.push({ type: "footnote", attrs: { noteId }, content: [{ type: "paragraph", attrs: { id: id() }, content: text(w.paragraph(10, 45)) }] });
    } else {
      content.push({ type: "paragraph", attrs: { id: id() }, content: text(w.paragraph(50, 120)) });
    }
  }
  content.push({ type: "footnotes", attrs: { id: id() }, content: notes });
  return { setup: setupOf("letter", 1000), body: doc(content), images: [] };
}

function images() {
  const rand = generator(5004);
  const w = words(rand);
  const id = ids("fiximage");
  const content = [{ type: "title", attrs: { id: id() }, content: text(w.sentence(3, 5).replace(/\.$/, "")) }];
  const imgs = [];
  const colors = [
    [61, 78, 232],
    [234, 212, 138],
    [95, 100, 109],
    [42, 57, 184],
  ];
  for (let i = 0; i < 40; i++) {
    content.push({ type: "paragraph", attrs: { id: id() }, content: text(w.paragraph(40, 120)) });
    if (i % 4 === 3) {
      const imageId = imgs.length + 1;
      const width = 240 + Math.floor(rand() * 240);
      const height = 120 + Math.floor(rand() * 220);
      const bytes = png(width, height, colors[imgs.length % colors.length]);
      imgs.push({ imageId, mime: "image/png", width, height, base64: bytes.toString("base64") });
      content.push({ type: "image", attrs: { id: id(), imageId, alt: w.sentence(2, 4).replace(/\.$/, ""), widthPx: width } });
    }
  }
  return { setup: setupOf("letter", 1000), body: doc(content), images: imgs };
}

function a4() {
  const rand = generator(5005);
  const w = words(rand);
  const id = ids("fixafour");
  return { setup: setupOf("a4", 750), body: doc(plainContent(w, id, rand, 60)), images: [] };
}

const FIXTURES = {
  "plain-50.json": plain50,
  "tables.json": tables,
  "footnotes.json": footnotes,
  "images.json": images,
  "a4-750.json": a4,
};

// ---- Word round-trip fixtures (docs/fixtures/docx/) ----
// Each fixture is built from a list of blocks; the same list writes the .docx (through the docx package) and the
// README line of block kinds in order. The archive is normalized afterwards so a second run writes the same bytes:
// fixed document dates, media renamed in order of reference, fixed zip times and file order.

const FIXED_DATE = "2026-01-01T00:00:00Z";

// Block kinds as the editor names them (the README's vocabulary).
function kindOf(block) {
  if (block.k === "h") return `heading${block.level}`;
  if (block.k === "p") return "paragraph";
  if (block.k === "ul") return "bulletList";
  if (block.k === "ol") return "orderedList";
  if (block.k === "table") return "table";
  if (block.k === "img") return "image";
  return block.k;
}

async function docxFixtures() {
  const docx = await import("docx");
  const { strFromU8, strToU8, unzipSync, zipSync } = await import("fflate");
  const { AlignmentType, Document, FootnoteReferenceRun, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = docx;
  const HEADINGS = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3, 4: HeadingLevel.HEADING_4 };

  const numbering = {
    config: [
      {
        reference: "numbered",
        levels: [0, 1, 2].map((level) => ({
          level,
          format: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][level],
          text: `%${level + 1}.`,
          alignment: AlignmentType.START,
          style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
        })),
      },
    ],
  };

  // Text runs of a paragraph; "[n]" in the text places footnote n there.
  function runs(text) {
    const out = [];
    for (const part of text.split(/(\[\d+\])/)) {
      const m = /^\[(\d+)\]$/.exec(part);
      if (m) out.push(new FootnoteReferenceRun(Number(m[1])));
      else if (part !== "") out.push(new TextRun(part));
    }
    return out;
  }

  // A list's items: { text, children? } flattened into paragraphs with levels.
  function listParagraphs(items, ordered, level = 0) {
    const out = [];
    for (const item of items) {
      const opts = ordered ? { numbering: { reference: "numbered", level } } : { bullet: { level } };
      out.push(new Paragraph({ ...opts, children: runs(item.text) }));
      if (item.children) out.push(...listParagraphs(item.children, ordered, level + 1));
    }
    return out;
  }

  function tableOf(block) {
    const rows = block.rows.map(
      (row, r) =>
        new TableRow({
          tableHeader: r === 0 && block.header === true,
          children: row.map(
            (cell) =>
              new TableCell({
                columnSpan: cell.colspan ?? 1,
                rowSpan: cell.rowspan ?? 1,
                width: { size: 2400 * (cell.colspan ?? 1), type: WidthType.DXA },
                children: [new Paragraph({ children: [new TextRun({ text: cell.text, bold: r === 0 && block.header === true })] })],
              }),
          ),
        }),
    );
    return new Table({ rows, width: { size: 9600, type: WidthType.DXA } });
  }

  function children(blocks) {
    const out = [];
    for (const b of blocks) {
      if (b.k === "h") out.push(new Paragraph({ heading: HEADINGS[b.level], children: runs(b.text) }));
      else if (b.k === "p") out.push(new Paragraph({ children: runs(b.text) }));
      else if (b.k === "ul" || b.k === "ol") out.push(...listParagraphs(b.items, b.k === "ol"));
      else if (b.k === "table") {
        out.push(tableOf(b));
        // Word needs a paragraph between two tables; an empty one is not read back as a block.
        out.push(new Paragraph({ children: [] }));
      } else if (b.k === "img") {
        out.push(new Paragraph({ children: [new ImageRun({ type: "png", data: b.data, transformation: { width: b.width, height: b.height }, altText: { name: b.alt, description: b.alt, title: b.alt } })] }));
      }
    }
    return out;
  }

  // Fixed dates, media renamed in reference order, fixed zip entry times and order.
  function normalize(buffer) {
    const files = unzipSync(new Uint8Array(buffer));
    const core = files["docProps/core.xml"];
    if (core) {
      const text = strFromU8(core)
        .replace(/(<dcterms:created[^>]*>)[^<]*(<\/dcterms:created>)/, `$1${FIXED_DATE}$2`)
        .replace(/(<dcterms:modified[^>]*>)[^<]*(<\/dcterms:modified>)/, `$1${FIXED_DATE}$2`);
      files["docProps/core.xml"] = strToU8(text);
    }
    const rels = files["word/_rels/document.xml.rels"] ? strFromU8(files["word/_rels/document.xml.rels"]) : "";
    const media = Object.keys(files).filter((n) => n.startsWith("word/media/"));
    media.sort((a, b) => rels.indexOf(a.slice("word/".length)) - rels.indexOf(b.slice("word/".length)));
    const renames = media.map((name, i) => [name.slice("word/media/".length), `image${i + 1}${name.slice(name.lastIndexOf("."))}`]);
    const out = {};
    for (const name of Object.keys(files).sort()) {
      let target = name;
      let data = files[name];
      for (const [from, to] of renames) if (target === `word/media/${from}`) target = `word/media/${to}`;
      if (/\.(xml|rels)$/.test(name)) {
        let text = strFromU8(data);
        for (const [from, to] of renames) text = text.split(from).join(to);
        data = strToU8(text);
      }
      out[target] = [data, { mtime: new Date(FIXED_DATE), level: 9 }];
    }
    const ordered = {};
    for (const name of Object.keys(out).sort()) ordered[name] = out[name];
    return zipSync(ordered);
  }

  const w = words(generator(7));
  const para = (min, max) => ({ k: "p", text: w.paragraph(min, max) });
  const short = () => w.sentence(3, 6).replace(/\.$/, "");

  const fixtures = [];

  // 1. Headings and nested lists.
  fixtures.push({
    name: "headings-lists.docx",
    about: "Four heading levels, bulleted and numbered lists nested three deep.",
    blocks: [
      { k: "h", level: 1, text: "Field guide " + short() },
      para(30, 50),
      { k: "h", level: 2, text: short() },
      { k: "ul", items: [{ text: short(), children: [{ text: short(), children: [{ text: short() }, { text: short() }] }, { text: short() }] }, { text: short() }] },
      { k: "h", level: 3, text: short() },
      { k: "ol", items: [{ text: short() }, { text: short(), children: [{ text: short() }, { text: short(), children: [{ text: short() }] }] }, { text: short() }] },
      { k: "h", level: 4, text: short() },
      para(20, 40),
    ],
    footnotes: {},
  });

  // 2. Tables with merged cells.
  const cell = (opts = {}) => ({ text: short(), ...opts });
  fixtures.push({
    name: "tables-merged.docx",
    about: "Two tables with a header row, a cell spanning two columns and a cell spanning two rows.",
    blocks: [
      { k: "h", level: 1, text: "Inventory " + short() },
      para(20, 30),
      {
        k: "table",
        header: true,
        rows: [
          [cell(), cell(), cell()],
          [cell({ colspan: 2 }), cell()],
          [cell({ rowspan: 2 }), cell(), cell()],
          [cell(), cell()],
        ],
      },
      para(10, 20),
      {
        k: "table",
        header: true,
        rows: [
          [cell(), cell()],
          [cell(), cell()],
          [cell({ colspan: 2 })],
        ],
      },
      para(10, 20),
    ],
    footnotes: {},
  });

  // 3. Footnotes.
  fixtures.push({
    name: "footnotes.docx",
    about: "Paragraphs carrying three footnotes, one of them in a heading's section further down.",
    blocks: [
      { k: "h", level: 1, text: "Sources " + short() },
      { k: "p", text: w.paragraph(20, 30) + "[1] " + w.sentence(6, 10) },
      { k: "p", text: w.paragraph(20, 30) + "[2]" },
      { k: "h", level: 2, text: short() },
      { k: "p", text: w.sentence(8, 12) + "[3] " + w.paragraph(10, 20) },
    ],
    footnotes: { 1: w.sentence(5, 9), 2: w.sentence(5, 9), 3: w.sentence(5, 9) },
  });

  // 4. Images.
  fixtures.push({
    name: "images.docx",
    about: "Three PNG images between paragraphs.",
    blocks: [
      { k: "h", level: 1, text: "Plates " + short() },
      para(20, 30),
      { k: "img", data: png(120, 80, [61, 78, 232]), width: 240, height: 160, alt: "Blue plate" },
      para(15, 25),
      { k: "img", data: png(80, 80, [228, 230, 234]), width: 160, height: 160, alt: "Gray plate" },
      { k: "img", data: png(160, 60, [22, 24, 29]), width: 320, height: 120, alt: "Dark plate" },
      para(15, 25),
    ],
    footnotes: {},
  });

  // 5. A 30-page report: sections of headings and paragraphs, with a list, a table and footnotes along the way.
  const report = [{ k: "h", level: 1, text: "Annual report " + short() }];
  const reportNotes = {};
  let note = 0;
  for (let section = 1; section <= 12; section++) {
    report.push({ k: "h", level: 1, text: `${section}. ${short()}` });
    for (let sub = 1; sub <= 3; sub++) {
      report.push({ k: "h", level: 2, text: `${section}.${sub} ${short()}` });
      for (let i = 0; i < 3; i++) {
        const p = para(110, 150);
        if (i === 1 && sub === 2) {
          note += 1;
          reportNotes[note] = w.sentence(6, 10);
          p.text += `[${note}]`;
        }
        report.push(p);
      }
    }
    if (section % 4 === 0) report.push({ k: "ul", items: [{ text: short() }, { text: short(), children: [{ text: short() }] }, { text: short() }] });
    if (section % 6 === 0) report.push({ k: "table", header: true, rows: [[cell(), cell(), cell()], [cell(), cell(), cell()], [cell(), cell(), cell()]] });
  }
  fixtures.push({ name: "report-30.docx", about: "A report of about 30 pages: 12 sections of headings and paragraphs, with lists, tables and 12 footnotes.", blocks: report, footnotes: reportNotes });

  const outDir = join(root, "docs", "fixtures", "docx");
  mkdirSync(outDir, { recursive: true });
  const readme = [
    "# Word round-trip fixtures",
    "",
    "Written by `node tools/gen-fixtures.mjs docx` with the `docx` package (never by the converter under test), deterministically: a second run changes nothing. All text is fictional filler. `tests/editor/roundtrip.spec.ts` imports each file, exports it, imports the export, and requires the same block kinds in the same order with the same text; the lists below are its cross-check.",
    "",
    "Block kinds are the editor's top-level blocks in document order (`headingN` is a heading of level N; a table is followed in the file by an empty paragraph, which is not read back as a block, so it is not listed). A run of the same kind is written `kind x N`.",
    "",
  ];
  for (const f of fixtures) {
    const footnotes = {};
    for (const [n, text] of Object.entries(f.footnotes)) footnotes[n] = { children: [new Paragraph({ children: [new TextRun(text)] })] };
    const doc = new Document({
      creator: "Nebula Docs fixtures",
      title: f.name.replace(/\.docx$/, ""),
      description: f.about,
      numbering,
      footnotes,
      sections: [{ children: children(f.blocks) }],
    });
    writeFileSync(join(outDir, f.name), normalize(await Packer.toBuffer(doc)));
    const kinds = f.blocks.map(kindOf);
    const runsOf = [];
    for (const k of kinds) {
      const last = runsOf[runsOf.length - 1];
      if (last && last.kind === k) last.n += 1;
      else runsOf.push({ kind: k, n: 1 });
    }
    if (Object.keys(f.footnotes).length > 0) runsOf.push({ kind: "footnotes", n: 1 });
    readme.push(`## ${f.name}`, "", f.about, "", "Blocks: " + runsOf.map((r) => (r.n > 1 ? `${r.kind} x ${r.n}` : r.kind)).join(", ") + ".", "");
    if (Object.keys(f.footnotes).length > 0) readme.push(`Footnotes: ${Object.keys(f.footnotes).length}.`, "");
  }
  writeFileSync(join(outDir, "README.md"), readme.join("\n"));
  console.log(`gen-fixtures: wrote ${fixtures.length} docx fixtures`);
}

const which = process.argv[2];
if (which === "docx") {
  await docxFixtures();
  process.exit(0);
}
if (which !== "fidelity") {
  console.log("usage: node tools/gen-fixtures.mjs fidelity | docx");
  process.exit(1);
}
const out = join(root, "docs", "fixtures", "fidelity");
mkdirSync(out, { recursive: true });
for (const [name, make] of Object.entries(FIXTURES)) {
  writeFileSync(join(out, name), JSON.stringify(make(), null, 1) + "\n");
}
console.log(`gen-fixtures: wrote ${Object.keys(FIXTURES).length} fidelity fixtures`);
