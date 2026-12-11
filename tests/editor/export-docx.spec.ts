import { expect, test, type Download, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import type { DocSetup } from "../../sp/lib/types";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
};

type Json = Record<string, unknown>;
const text = (t: string): Json => ({ type: "text", text: t });
const heading = (level: number, t: string): Json => ({ type: "heading", attrs: { level }, content: [text(t)] });
const para = (t: string): Json => ({ type: "paragraph", content: [text(t)] });

const CONTENT: Json[] = [
  { type: "title", content: [text("Quarterly plan")] },
  heading(1, "Goals"),
  para("Grow every region."),
  heading(2, "North"),
  para("Open two stores."),
  heading(1, "Risks"),
  para("Weather."),
];

const setup = (page: Partial<DocSetup["page"]>): DocSetup => ({
  page: { paper: "letter", orientation: "portrait", marginTopMil: 1000, marginBottomMil: 1000, marginLeftMil: 1000, marginRightMil: 1000, ...page },
  headerText: "",
  footerKind: "number_center",
  firstPageDifferent: true,
});

async function openDoc(page: Page) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: CONTENT });
  await page.addInitScript(
    ({ b }: { b: string }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Quarterly plan") as Json;
          v.setHead(1, { ...head, body: b });
          v.setLockHolder(1, "You");
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
    },
    { b: body },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

// Runs the export and returns the download and the archive's files.
async function exportWith(page: Page, s: DocSetup, title: string): Promise<{ download: Download; files: Record<string, Uint8Array>; bytes: Uint8Array }> {
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.evaluate(({ s, title }) => window.nebulaHarness!.exportDocx(s, title), { s, title }),
  ]);
  const path = await download.path();
  const bytes = new Uint8Array(readFileSync(path));
  return { download, files: unzipSync(bytes), bytes };
}

function documentXml(files: Record<string, Uint8Array>): string {
  const xml = files["word/document.xml"];
  expect(xml).toBeDefined();
  return strFromU8(xml!);
}

function sectPr(xml: string): { pgSz: Record<string, string>; pgMar: Record<string, string> } {
  const sect = xml.slice(xml.lastIndexOf("<w:sectPr"));
  const attrs = (tag: string): Record<string, string> => {
    const m = new RegExp(`<w:${tag}\\b([^>]*)/>`).exec(sect);
    const out: Record<string, string> = {};
    if (m) for (const a of m[1]!.matchAll(/w:(\w+)="([^"]*)"/g)) out[a[1]!] = a[2]!;
    return out;
  };
  return { pgSz: attrs("pgSz"), pgMar: attrs("pgMar") };
}

test("the download is a docx archive named after the title", async ({ page }) => {
  await openDoc(page);
  const { download, files, bytes } = await exportWith(page, setup({}), "Quarterly plan");
  expect(download.suggestedFilename()).toBe("Quarterly plan.docx");
  expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
  expect(Object.keys(files)).toContain("word/document.xml");
  expect(Object.keys(files)).toContain("word/styles.xml");
  // The reference document's styles came along.
  expect(strFromU8(files["word/styles.xml"]!)).toContain("Source Serif 4");
});

test("its section properties carry the setup's page size and margins", async ({ page }) => {
  await openDoc(page);
  const s = setup({ marginTopMil: 1250, marginBottomMil: 500, marginLeftMil: 750, marginRightMil: 1500 });
  const { files } = await exportWith(page, s, "Quarterly plan");
  const { pgSz, pgMar } = sectPr(documentXml(files));
  expect(pgSz).toEqual({ w: "12240", h: "15840" });
  expect({ top: pgMar.top, bottom: pgMar.bottom, left: pgMar.left, right: pgMar.right }).toEqual({ top: "1800", bottom: "720", left: "1080", right: "2160" });
});

test("A4 landscape with 750 mil margins is written as such", async ({ page }) => {
  await openDoc(page);
  const s = setup({ paper: "a4", orientation: "landscape", marginTopMil: 750, marginBottomMil: 750, marginLeftMil: 750, marginRightMil: 750 });
  const { files } = await exportWith(page, s, "Quarterly plan");
  const { pgSz, pgMar } = sectPr(documentXml(files));
  expect(pgSz).toEqual({ w: "16838", h: "11906", orient: "landscape" });
  expect({ top: pgMar.top, bottom: pgMar.bottom, left: pgMar.left, right: pgMar.right }).toEqual({ top: "1080", bottom: "1080", left: "1080", right: "1080" });
});

test("its body holds the document's headings in order", async ({ page }) => {
  await openDoc(page);
  const { files } = await exportWith(page, setup({}), "Quarterly plan");
  const xml = documentXml(files);
  const paras = Array.from(xml.matchAll(/<w:p>([\s\S]*?)<\/w:p>/g)).map((m) => ({
    style: /<w:pStyle w:val="([^"]+)"/.exec(m[1]!)?.[1] ?? "",
    text: Array.from(m[1]!.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g))
      .map((t) => t[1])
      .join(""),
  }));
  const headings = paras.filter((p) => p.style.startsWith("Heading") || p.style === "Title");
  expect(headings).toEqual([
    { style: "Title", text: "Quarterly plan" },
    { style: "Heading1", text: "Goals" },
    { style: "Heading2", text: "North" },
    { style: "Heading1", text: "Risks" },
  ]);
});

test("no request is made to the server during export", async ({ page }) => {
  await openDoc(page);
  const origin = new URL(page.url()).origin;
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  const callsBefore = await page.evaluate(() => window.nebulaHarness!.calls().length);
  await exportWith(page, setup({}), "Quarterly plan");
  const callsAfter = await page.evaluate(() => window.nebulaHarness!.calls().length);
  expect(callsAfter).toBe(callsBefore);
  for (const url of requests) {
    const u = new URL(url);
    if (u.protocol === "blob:") continue;
    expect(u.origin).toBe(origin);
    // Only the converter's own files.
    expect(u.pathname).toMatch(/\/client\/(convert-worker\.js|pandoc\.wasm|reference\.docx)$/);
  }
});
