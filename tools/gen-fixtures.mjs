// Generates test fixtures. `node tools/gen-fixtures.mjs fidelity` writes the five page-fidelity documents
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

const which = process.argv[2];
if (which !== "fidelity") {
  console.log("usage: node tools/gen-fixtures.mjs fidelity");
  process.exit(1);
}
const out = join(root, "docs", "fixtures", "fidelity");
mkdirSync(out, { recursive: true });
for (const [name, make] of Object.entries(FIXTURES)) {
  writeFileSync(join(out, name), JSON.stringify(make(), null, 1) + "\n");
}
console.log(`gen-fixtures: wrote ${Object.keys(FIXTURES).length} fidelity fixtures`);
