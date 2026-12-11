import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { blockKinds, topLevelRuns, type Json } from "./lib/blockKinds";

// docs/SPEC.md 8 Phase 7: each fixture is imported, exported, and the export imported again; both imports must have
// the same block kinds in the same order with the same text. The first import is also checked against the
// fixture README's listing of top-level blocks.
const FIXTURES = fileURLToPath(new URL("../../docs/fixtures/docx/", import.meta.url));

function readmeBlocks(name: string): string[] {
  const readme = readFileSync(join(FIXTURES, "README.md"), "utf8");
  const section = readme.split(`## ${name}`)[1] ?? "";
  const line = /Blocks: (.*)\./.exec(section)?.[1];
  if (line === undefined) throw new Error(`README lists no blocks for ${name}`);
  return line.split(", ");
}

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.mounted === true);
}

// Imports bytes as a new document; returns its stored body.
async function importBytes(page: Page, bytes: number[], name: string): Promise<Json> {
  const out = await page.evaluate(
    async ({ bytes, name }) => {
      const h = window.nebulaHarness!;
      const r = await h.importDocx(bytes, name, null);
      if (!r.result.ok || r.result.id === null) return { error: r.messages.join(" ") };
      return { body: (await h.server.readHead(r.result.id)).body };
    },
    { bytes, name },
  );
  if ("error" in out) throw new Error(`import of ${name} failed: ${out.error}`);
  return JSON.parse(out.body) as Json;
}

// Loads a body into the harness editor and exports it as a Word file; returns the file's bytes.
async function exportBody(page: Page, body: Json, title: string): Promise<number[]> {
  await page.evaluate((b) => {
    window.nebulaHarness!.editor!.commands.setContent(b as never, { emitUpdate: false });
  }, body);
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    page.evaluate((t) => window.nebulaHarness!.exportDocx(window.nebulaHarness!.emptyHead(t).setup, t), title),
  ]);
  return Array.from(readFileSync(await download.path()));
}

async function roundTrip(page: Page, name: string): Promise<void> {
  await open(page);
  const bytes = Array.from(readFileSync(join(FIXTURES, name)));
  const first = await importBytes(page, bytes, name);
  expect(topLevelRuns(first)).toEqual(readmeBlocks(name));
  const exported = await exportBody(page, first, name.replace(/\.docx$/, ""));
  const second = await importBytes(page, exported, "export of " + name);
  const a = blockKinds(first);
  const b = blockKinds(second);
  expect(a.length).toBeGreaterThan(0);
  expect(b).toEqual(a);
}

test("headings-lists survives the round trip", async ({ page }) => {
  await roundTrip(page, "headings-lists.docx");
});

test("tables-merged survives the round trip", async ({ page }) => {
  await roundTrip(page, "tables-merged.docx");
});

test("footnotes survives the round trip", async ({ page }) => {
  await roundTrip(page, "footnotes.docx");
});

test("images survives the round trip", async ({ page }) => {
  await roundTrip(page, "images.docx");
});

test("report-30 survives the round trip", async ({ page }) => {
  await roundTrip(page, "report-30.docx");
});
