import { expect, test, type Page } from "@playwright/test";
import {
  Document,
  ExternalHyperlink,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from "docx";

// Fixtures are made by the docx package, never by the converter under test.
type Json = { type: string; attrs?: Record<string, unknown>; content?: Json[]; text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] };

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function bytesOf(doc: Document): Promise<number[]> {
  return Array.from(new Uint8Array(await Packer.toBuffer(doc)));
}

function section(children: (Paragraph | Table)[], extra: Record<string, unknown> = {}): Document {
  return new Document({ ...extra, sections: [{ children }] });
}

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.mounted === true);
}

type Imported = { result: { ok: boolean; id: number | null; message?: string }; messages: string[]; went: string[]; doc: Json | null; calls: string[] };

// Imports bytes as name; returns the outcome and the stored document.
async function importFile(page: Page, bytes: number[], name = "Report.docx"): Promise<Imported> {
  return await page.evaluate(
    async ({ bytes, name }) => {
      const h = window.nebulaHarness!;
      const before = h.calls().length;
      const out = await h.importDocx(bytes, name, null);
      let doc: unknown = null;
      if (out.result.ok && out.result.id !== null) doc = JSON.parse((await h.server.readHead(out.result.id)).body);
      return { ...out, doc: doc as never, calls: h.calls().slice(before) };
    },
    { bytes, name },
  );
}

function walk(node: Json, visit: (n: Json) => void): void {
  visit(node);
  for (const c of node.content ?? []) walk(c, visit);
}

function textOf(node: Json): string {
  let out = "";
  walk(node, (n) => {
    if (n.type === "text") out += n.text ?? "";
  });
  return out;
}

// The block structure without ids: type, level, text of leaf blocks.
function shape(node: Json): unknown {
  if (node.type === "paragraph" || node.type === "heading") return node.type === "heading" ? `h${String(node.attrs?.level)}:${textOf(node)}` : textOf(node);
  return { [node.type]: (node.content ?? []).map(shape) };
}

test("a docx with headings and nested lists becomes the same structure", async ({ page }) => {
  await open(page);
  const docx = section([
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Plan")] }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("Steps")] }),
    new Paragraph({ bullet: { level: 0 }, children: [new TextRun("Outer one")] }),
    new Paragraph({ bullet: { level: 1 }, children: [new TextRun("Inner")] }),
    new Paragraph({ bullet: { level: 0 }, children: [new TextRun("Outer two")] }),
    new Paragraph({ children: [new TextRun("Closing words.")] }),
  ]);
  const out = await importFile(page, await bytesOf(docx), "Plan.docx");
  expect(out.result.ok).toBe(true);
  expect(out.went).toEqual([`/d/${out.result.id}/`]);
  expect((out.doc!.content ?? []).map(shape)).toEqual([
    "h1:Plan",
    "h2:Steps",
    { bulletList: [{ listItem: ["Outer one", { bulletList: [{ listItem: ["Inner"] }] }] }, { listItem: ["Outer two"] }] },
    "Closing words.",
  ]);
  // Titled from the file name, without the extension.
  expect(await page.evaluate(async (id) => (await window.nebulaHarness!.server.readHead(id)).title, out.result.id!)).toBe("Plan");
});

test("a table with merged cells keeps its shape", async ({ page }) => {
  await open(page);
  const cell = (t: string, opts: Record<string, unknown> = {}) => new TableCell({ ...opts, children: [new Paragraph(t)] });
  const docx = section([
    new Table({
      rows: [
        new TableRow({ tableHeader: true, children: [cell("Wide", { columnSpan: 2 })] }),
        new TableRow({ children: [cell("Tall", { rowSpan: 2 }), cell("b")] }),
        new TableRow({ children: [cell("c")] }),
      ],
    }),
  ]);
  const out = await importFile(page, await bytesOf(docx));
  expect(out.result.ok).toBe(true);
  const table = out.doc!.content!.find((n) => n.type === "table")!;
  const rows = table.content!.map((r) => r.content!.map((c) => [textOf(c), c.attrs?.colspan ?? 1, c.attrs?.rowspan ?? 1]));
  expect(rows).toEqual([[["Wide", 2, 1]], [["Tall", 1, 2], ["b", 1, 1]], [["c", 1, 1]]]);
});

test("footnotes arrive as footnotes", async ({ page }) => {
  await open(page);
  const docx = section([new Paragraph({ children: [new TextRun("Claim"), new FootnoteReferenceRun(1), new TextRun(" and another"), new FootnoteReferenceRun(2)] })], {
    footnotes: { 1: { children: [new Paragraph("First source.")] }, 2: { children: [new Paragraph("Second source.")] } },
  });
  const out = await importFile(page, await bytesOf(docx));
  expect(out.result.ok).toBe(true);
  const refs: string[] = [];
  walk(out.doc!, (n) => {
    if (n.type === "footnoteRef") refs.push(String(n.attrs?.noteId));
  });
  const box = out.doc!.content![out.doc!.content!.length - 1]!;
  expect(box.type).toBe("footnotes");
  const notes = box.content!.map((n) => [String(n.attrs?.noteId), textOf(n).trim()]);
  expect(refs.length).toBe(2);
  expect(notes).toEqual([
    [refs[0], "First source."],
    [refs[1], "Second source."],
  ]);
});

test("images are uploaded and referenced by id", async ({ page }) => {
  await open(page);
  const docx = section([
    new Paragraph("Before the picture."),
    new Paragraph({ children: [new ImageRun({ type: "png", data: PNG, transformation: { width: 40, height: 40 } })] }),
  ]);
  const out = await importFile(page, await bytesOf(docx));
  expect(out.result.ok).toBe(true);
  const ids: number[] = [];
  walk(out.doc!, (n) => {
    if (n.type === "image") ids.push(Number(n.attrs?.imageId));
  });
  expect(ids.length).toBe(1);
  expect(ids[0]).toBeGreaterThan(0);
  expect(out.calls.filter((c) => c === "putImage").length).toBe(1);
  const stored = await page.evaluate((id) => window.nebulaHarness!.server.images.get(id)?.bytes.length ?? 0, ids[0]!);
  expect(stored).toBe(PNG.length);
});

test("an unreadable file shows the exact sentence and creates no document", async ({ page }) => {
  await open(page);
  const garbage = Array.from(Buffer.from("this is not a word document at all"));
  const out = await importFile(page, garbage, "notes.docx");
  expect(out.result.ok).toBe(false);
  expect(out.messages).toEqual(["This file could not be read as a Word document."]);
  expect(out.calls).not.toContain("createDocument");
  expect(out.calls).not.toContain("importBody");
  expect(out.went).toEqual([]);
});

test("a javascript link in the file loses its link", async ({ page }) => {
  await open(page);
  const docx = section([
    new Paragraph({
      children: [
        new ExternalHyperlink({ link: "javascript:alert(1)", children: [new TextRun("bad link")] }),
        new TextRun(" and "),
        new ExternalHyperlink({ link: "https://example.com/", children: [new TextRun("good link")] }),
      ],
    }),
  ]);
  const out = await importFile(page, await bytesOf(docx));
  expect(out.result.ok).toBe(true);
  const links: [string, string][] = [];
  walk(out.doc!, (n) => {
    if (n.type !== "text") return;
    const link = (n.marks ?? []).find((m) => m.type === "link");
    links.push([n.text ?? "", link ? String(link.attrs?.href) : ""]);
  });
  expect(links.find(([t]) => t.includes("bad link"))?.[1]).toBe("");
  expect(links.find(([t]) => t.includes("good link"))?.[1]).toBe("https://example.com/");
  expect(JSON.stringify(out.doc)).not.toContain("javascript");
});

test("every imported block has a unique id", async ({ page }) => {
  await open(page);
  const docx = section([
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("One")] }),
    new Paragraph("Two"),
    new Paragraph({ bullet: { level: 0 }, children: [new TextRun("Three")] }),
    new Paragraph({ children: [new TextRun("Four"), new FootnoteReferenceRun(1)] }),
  ], { footnotes: { 1: { children: [new Paragraph("Five")] } } });
  const out = await importFile(page, await bytesOf(docx));
  expect(out.result.ok).toBe(true);
  const ids: string[] = [];
  let blocks = 0;
  walk(out.doc!, (n) => {
    if (n.type === "doc" || n.type === "text" || n.type === "footnoteRef") return;
    blocks++;
    if (typeof n.attrs?.id === "string") ids.push(n.attrs.id);
  });
  expect(blocks).toBeGreaterThan(5);
  expect(ids.length).toBe(blocks);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9]{12}$/);
});

test("the new document has an import version", async ({ page }) => {
  await open(page);
  const out = await importFile(page, await bytesOf(section([new Paragraph("Hello")])), "Minutes 2026.docx");
  expect(out.result.ok).toBe(true);
  const versions = await page.evaluate((id) => window.nebulaHarness!.server.versions(id), out.result.id!);
  expect(versions[versions.length - 1]).toMatchObject({ kind: "import", label: "Imported from Minutes 2026.docx" });
  expect(out.calls).toEqual(expect.arrayContaining(["createDocument", "importBody"]));
});
