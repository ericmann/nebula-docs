import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";
import { join } from "node:path";
import type { Measurement } from "../../client/editor/measure";

// measureBlocks is not part of the harness API, so the spec bundles client/editor/measure.ts on its own and loads it
// into the harness page next to the editor it measures.
let bundle = "";
test.beforeAll(async () => {
  const out = await build({
    entryPoints: [join(process.cwd(), "client", "editor", "measure.ts")],
    bundle: true,
    format: "iife",
    globalName: "nebulaMeasure",
    platform: "browser",
    write: false,
    logLevel: "silent",
  });
  bundle = out.outputFiles[0]!.text;
});

type J = Record<string, unknown>;
const text = (t: string): J => ({ type: "text", text: t });
const br = (): J => ({ type: "hardBreak" });
const p = (id: string, ...content: J[]): J => ({ type: "paragraph", attrs: { id }, content });

async function load(page: Page, content: J[]) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#nebula-root")?.dataset.nebulaFonts === "1");
  await page.evaluate((c) => window.nebulaHarness!.editor!.commands.setContent({ type: "doc", content: c }), content);
  await page.addScriptTag({ content: bundle });
}

async function measure(page: Page): Promise<Measurement> {
  return await page.evaluate(() => {
    const m = (window as unknown as { nebulaMeasure: { measureBlocks: (v: unknown) => Measurement } }).nebulaMeasure;
    return m.measureBlocks(window.nebulaHarness!.editor!.view);
  });
}

const byId = (m: Measurement, id: string) => m.blocks.find((b) => b.blockId === id)!;

// The block-id plugin gives every block its own id, so the spec reads them back: each block of the given type, in
// document order, keyed by the text it starts with (or by its type for blocks without text).
async function ids(page: Page): Promise<Record<string, string>> {
  return await page.evaluate(() => {
    const out: Record<string, string> = {};
    window.nebulaHarness!.editor!.state.doc.descendants((node) => {
      if (node.type.name === "footnotes") return false;
      const id = String(node.attrs.id ?? "");
      if (node.isTextblock) {
        out[node.textContent.split(/\s/)[0] || node.type.name] = id;
        return false;
      }
      if (["table", "image", "horizontalRule", "pageBreak"].includes(node.type.name)) {
        out[node.type.name] = id;
        return false;
      }
      return true;
    });
    return out;
  });
}

test("a three-line paragraph reports three line heights", async ({ page }) => {
  await load(page, [p("p1", text("one "), br(), text("two "), br(), text("three")), p("p2", text("after"))]);
  const m = await measure(page);
  const block = byId(m, (await ids(page)).one!);
  expect(block.kind).toBe("text");
  expect(block.lineHeights.length).toBe(3);
  for (const h of block.lineHeights) expect(h).toBeGreaterThan(0);
  // The paragraph's bottom margin is folded into its last line.
  expect(block.lineHeights[2]!).toBeGreaterThan(block.lineHeights[0]!);
  const top = await page.evaluate(() => {
    const [a, b] = Array.from(document.querySelectorAll(".ProseMirror p"));
    return b!.getBoundingClientRect().top - a!.getBoundingClientRect().top;
  });
  expect(Math.abs(block.lineHeights.reduce((s, h) => s + h, 0) - top)).toBeLessThan(0.05);
});

test("a heading is keepWithNext", async ({ page }) => {
  await load(page, [{ type: "heading", attrs: { id: "h1", level: 1 }, content: [text("Heading")] }, p("p1", text("Body"))]);
  const m = await measure(page);
  const id = await ids(page);
  expect(byId(m, id.Heading!).keepWithNext).toBe(true);
  expect(byId(m, id.Body!).keepWithNext).toBe(false);
  expect(byId(m, id.Heading!).lineHeights.length).toBe(1);
});

test("a table reports its rows and header rows", async ({ page }) => {
  const cell = (type: string, t: string) => ({ type, content: [{ type: "paragraph", content: [text(t)] }] });
  const row = (type: string, a: string, b: string) => ({ type: "tableRow", content: [cell(type, a), cell(type, b)] });
  await load(page, [
    p("p0", text("before")),
    { type: "table", attrs: { id: "t1" }, content: [row("tableHeader", "A", "B"), row("tableCell", "1", "2"), row("tableCell", "3", "4")] },
    p("p1", text("after")),
  ]);
  const m = await measure(page);
  const id = await ids(page);
  const t = byId(m, id.table!);
  expect(t.kind).toBe("table");
  expect(t.headerRows).toBe(1);
  expect(t.rowHeights.length).toBe(3);
  for (const h of t.rowHeights) expect(h).toBeGreaterThan(10);
  // The paragraphs inside the cells are not separate blocks.
  expect(m.order).toEqual([id.before, id.table, id.after]);
});

test("an image is one block of its rendered height", async ({ page }) => {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#nebula-root")?.dataset.nebulaFonts === "1");
  const imageId = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 100;
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/png"));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return (await window.nebulaHarness!.server.putImage(1, "image/png", bytes)).imageId;
  });
  await page.evaluate(
    (id) =>
      window.nebulaHarness!.editor!.commands.setContent({
        type: "doc",
        content: [
          { type: "paragraph", attrs: { id: "p0" }, content: [{ type: "text", text: "before" }] },
          { type: "image", attrs: { id: "i1", imageId: id, alt: "", widthPx: 100 } },
          { type: "paragraph", attrs: { id: "p1" }, content: [{ type: "text", text: "after" }] },
        ],
      }),
    imageId,
  );
  await page.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>(".ProseMirror img.doc-image");
    return img !== null && img.complete && img.naturalWidth > 0;
  });
  await page.addScriptTag({ content: bundle });
  const m = await measure(page);
  const img = byId(m, (await ids(page)).image!);
  expect(img.kind).toBe("image");
  expect(img.lineHeights.length).toBe(1);
  const rendered = await page.evaluate(() => document.querySelector(".ProseMirror img.doc-image")!.getBoundingClientRect().height);
  expect(img.lineHeights[0]!).toBeGreaterThanOrEqual(rendered - 0.05);
  expect(img.lineHeights[0]!).toBeLessThan(rendered + 60);
});

test("a footnote's height is keyed to its reference line", async ({ page }) => {
  await load(page, [
    p("p1", text("first line"), br(), text("second line"), { type: "footnoteRef", attrs: { noteId: "n1" } }, br(), text("third")),
    { type: "footnotes", content: [{ type: "footnote", attrs: { noteId: "n1" }, content: [{ type: "paragraph", content: [text("The note.")] }] }] },
  ]);
  const m = await measure(page);
  const id = (await ids(page)).first!;
  expect(Object.keys(m.footnoteHeights).sort()).toEqual([`${id}:1`, "rule"]);
  expect(m.footnoteHeights[`${id}:1`]!).toBeGreaterThan(5);
  expect(m.footnoteHeights.rule!).toBeGreaterThan(0);
  // The footnotes are not in the flow.
  expect(m.order).toEqual([id]);
});

test("measurements are identical at zoom 50, 100 and 200", async ({ page }) => {
  const long = "word ".repeat(120);
  await load(page, [
    { type: "heading", attrs: { id: "h1", level: 1 }, content: [text("A heading")] },
    p("p1", text(long)),
    { type: "bulletList", attrs: { id: "l1" }, content: [{ type: "listItem", attrs: { id: "li1" }, content: [p("p2", text("item"))] }] },
    p("p3", text("end")),
  ]);
  const results: string[] = [];
  for (const scale of [0.5, 1, 2]) {
    await page.evaluate((s) => {
      const sheet = document.querySelector<HTMLElement>(".nebula-sheet")!;
      sheet.style.transformOrigin = "0 0";
      sheet.style.transform = `scale(${s})`;
    }, scale);
    results.push(JSON.stringify(await measure(page)));
  }
  expect(results[0]).toBe(results[1]);
  expect(results[2]).toBe(results[1]);
  const long1 = (await ids(page)).word!;
  expect((JSON.parse(results[1]!) as Measurement).blocks.find((b) => b.blockId === long1)!.lineHeights.length).toBeGreaterThan(3);
});

test("order lists every leaf block once", async ({ page }) => {
  const cell = (t: string) => ({ type: "tableCell", content: [{ type: "paragraph", attrs: { id: `c-${t}` }, content: [text(t)] }] });
  await load(page, [
    { type: "title", attrs: { id: "ti" }, content: [text("Title")] },
    { type: "heading", attrs: { id: "h1", level: 1 }, content: [text("Heading")] },
    p("p1", text("Body")),
    {
      type: "bulletList",
      attrs: { id: "l1" },
      content: [
        { type: "listItem", attrs: { id: "li1" }, content: [p("p2", text("one"))] },
        { type: "listItem", attrs: { id: "li2" }, content: [p("p3", text("two"))] },
      ],
    },
    { type: "blockquote", attrs: { id: "q1" }, content: [p("p4", text("quoted"))] },
    { type: "codeBlock", attrs: { id: "cb" }, content: [text("code")] },
    { type: "table", attrs: { id: "t1" }, content: [{ type: "tableRow", content: [cell("x"), cell("y")] }] },
    { type: "horizontalRule", attrs: { id: "hr" } },
    { type: "pageBreak", attrs: { id: "pb" } },
    p("p5", text("last")),
  ]);
  const m = await measure(page);
  const id = await ids(page);
  const keys = ["Title", "Heading", "Body", "one", "two", "quoted", "code", "table", "horizontalRule", "pageBreak", "last"];
  expect(m.order).toEqual(keys.map((k) => id[k]));
  expect(m.blocks.map((b) => b.blockId)).toEqual(m.order);
  expect(new Set(m.order).size).toBe(m.order.length);
  expect(byId(m, id.pageBreak!).kind).toBe("break");
  expect(byId(m, id.Title!).keepWithNext).toBe(true);
});
