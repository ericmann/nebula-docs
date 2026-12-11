// Phase 7 live walk: Word import and export (docs/SPEC.md 6.6 "Import", "Export", "Converter loading"; 6.8). Works
// only inside "Flight sandbox": imports land in the sandbox folder and are trashed at the end; never opens a demo
// document. Also records the converter's first-load time and transfer size on the live Space.
import { readFileSync } from "node:fs";
import { get, returnToSelf, submit } from "../lib/browser.mjs";
import { ensureSandbox } from "../lib/sandbox.mjs";

const PREPARING = "Preparing the converter (one time)";
const UNREADABLE = "This file could not be read as a Word document.";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const state = { sandbox: 0, docs: [], lists: 0, footnotes: 0, converter: null };

// Every walk step guards on what it needs; the tidy step runs even after a failure.
export const stopOnFailure = false;

async function folderDocIds(page) {
  await get(page, `/folder/${state.sandbox}/`);
  return await page.locator("tr[data-doc-id]").evaluateAll((rows) => rows.map((r) => Number(r.getAttribute("data-doc-id"))));
}

// Counts how many times the progress line becomes visible from now on (window.__preparingShown).
async function watchPreparing(page) {
  await page.evaluate((text) => {
    window.__preparingShown = 0;
    let visible = false;
    const check = () => {
      const now = Array.from(document.querySelectorAll("[role=status]")).some((el) => !el.hidden && (el.textContent ?? "").trim() === text);
      if (now && !visible) window.__preparingShown += 1;
      visible = now;
    };
    new MutationObserver(check).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    check();
  }, PREPARING);
}

// On the sandbox folder page: "Import .docx", choose the file, and wait for the new document to open.
async function importFixture(page, name, buffer) {
  await get(page, `/folder/${state.sandbox}/`);
  const button = page.getByRole("button", { name: "Import .docx" });
  await button.waitFor({ timeout: 20000 });
  await page.waitForFunction(() => document.querySelector("button[data-import-docx]")?.disabled === false, null, { timeout: 20000 });
  await watchPreparing(page);
  let wasm = null;
  const onResponse = (response) => {
    if (new URL(response.url()).pathname.endsWith("/pandoc.wasm")) wasm = response;
  };
  page.on("response", onResponse);
  const started = Date.now();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await chooser.setFiles({ name, mimeType: DOCX_MIME, buffer });
  // The line is gone once the converter is ready.
  // (If the import finished and the page moved on first, the line is gone too.)
  const readyAt = await page
    .waitForFunction((text) => !Array.from(document.querySelectorAll("[role=status]")).some((el) => !el.hidden && (el.textContent ?? "").trim() === text), PREPARING, {
      timeout: 120000,
      polling: 100,
    })
    .then(
      () => Date.now(),
      () => Date.now(),
    );
  const shown = await page.evaluate(() => window.__preparingShown).catch(() => -1);
  await page.waitForURL(/\/d\/\d+\/$/, { timeout: 120000 });
  page.off("response", onResponse);
  const id = Number(/\/d\/(\d+)\//.exec(page.url())[1]);
  state.docs.push(id);
  let size = 0;
  if (wasm) {
    const sizes = await wasm.request().sizes().catch(() => null);
    size = sizes ? sizes.responseBodySize : Number(wasm.headers()["content-length"] ?? 0);
  }
  return { id, shown, loadMs: readyAt - started, wasmBytes: size };
}

async function waitLoaded(page) {
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 60000 });
  if ((await page.locator("#nebula-root").getAttribute("data-nebula-loaded")) !== "1") throw new Error("the editor could not load the document");
}

export const steps = [
  {
    name: "import headings-lists.docx on the sandbox folder page; the converter line shows once",
    run: async ({ page }) => {
      state.sandbox = await ensureSandbox(page);
      const result = await importFixture(page, "headings-lists.docx", readFileSync("docs/fixtures/docx/headings-lists.docx"));
      state.converter = result;
      if (result.shown !== 1) throw new Error(`"${PREPARING}" shown ${result.shown} times`);
      return `document ${result.id}; converter ready in ${result.loadMs} ms, pandoc.wasm ${result.wasmBytes} bytes`;
    },
  },
  {
    name: "the new document has its headings and lists and an Import version",
    run: async ({ page }) => {
      const id = state.docs[0];
      if (!id) throw new Error("nothing was imported");
      await get(page, `/d/${id}/`);
      await waitLoaded(page);
      const headings = await page.locator("#nebula-root .ProseMirror [data-level]").count();
      const nested = await page.locator("#nebula-root .ProseMirror ul ul, #nebula-root .ProseMirror ol ol").count();
      const ordered = await page.locator("#nebula-root .ProseMirror ol").count();
      if (headings < 4 || nested < 1 || ordered < 1) throw new Error(`headings ${headings}, nested lists ${nested}, numbered lists ${ordered}`);
      await get(page, `/d/${id}/history/`);
      const kinds = await page.locator("a.version-row .version-head .small").allTextContents();
      if (!kinds.some((k) => k.trim() === "Import")) throw new Error(`version kinds: ${JSON.stringify(kinds)}`);
      return `${headings} headings, ${nested} nested lists, an Import version`;
    },
  },
  {
    name: "import footnotes.docx and find a footnote at a page foot",
    run: async ({ page }) => {
      if (!state.sandbox) throw new Error("no sandbox");
      const result = await importFixture(page, "footnotes.docx", readFileSync("docs/fixtures/docx/footnotes.docx"));
      await waitLoaded(page);
      await page.locator(".nebula-page-notes li, .nebula-page-notes-list > *").first().waitFor({ timeout: 20000 });
      const notes = await page.locator(".nebula-page-notes li, .nebula-page-notes-list > *").count();
      if (notes < 1) throw new Error("no footnote at a page foot");
      return `document ${result.id}: ${notes} notes at the page foot`;
    },
  },
  {
    name: "Download Word file (.docx) from the setup panel gives a zip with word/document.xml",
    run: async ({ page }) => {
      const id = state.docs[1] ?? state.docs[0];
      if (!id) throw new Error("nothing was imported");
      await get(page, `/d/${id}/setup/`);
      await waitLoaded(page);
      const panel = page.getByRole("complementary", { name: "Page setup" });
      await panel.waitFor({ timeout: 15000 });
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 120000 }),
        panel.getByRole("button", { name: "Download Word file (.docx)" }).click(),
      ]);
      const bytes = readFileSync(await download.path());
      if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("the download is not a zip archive");
      if (!bytes.includes(Buffer.from("word/document.xml"))) throw new Error("the archive has no word/document.xml");
      return `${download.suggestedFilename()}, ${bytes.length} bytes`;
    },
  },
  {
    name: "a text file named .docx shows the exact sentence and creates nothing",
    run: async ({ page }) => {
      if (!state.sandbox) throw new Error("no sandbox");
      const before = await folderDocIds(page);
      const button = page.getByRole("button", { name: "Import .docx" });
      await page.waitForFunction(() => document.querySelector("button[data-import-docx]")?.disabled === false, null, { timeout: 20000 });
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
      await chooser.setFiles({ name: "walk-notes.docx", mimeType: DOCX_MIME, buffer: Buffer.from("These are plain notes, not a Word document.\n") });
      const alert = page.getByRole("alert").filter({ hasText: UNREADABLE });
      await alert.waitFor({ timeout: 120000 });
      const text = ((await alert.first().textContent()) ?? "").trim();
      if (text !== UNREADABLE) throw new Error(`the sentence reads "${text}"`);
      const after = await folderDocIds(page);
      if (after.length !== before.length) throw new Error(`documents in the sandbox went from ${before.length} to ${after.length}`);
      return "refused, nothing created";
    },
  },
  {
    name: "tidy: trash the imported documents and return to the home account",
    run: async ({ page }) => {
      if (!state.sandbox) return "nothing to tidy";
      let trashed = 0;
      for (const id of state.docs) {
        await get(page, `/folder/${state.sandbox}/`);
        const row = page.locator(`tr[data-doc-id="${id}"]`).first();
        if ((await row.count()) === 0) continue;
        await row.locator("details > summary").first().click();
        await submit(page, `tr[data-doc-id="${id}"] form:has(button:text-is('Move to trash'))`);
        trashed += 1;
      }
      await returnToSelf(page);
      const c = state.converter;
      return `trashed ${trashed}; converter first load ${c ? `${c.loadMs} ms, ${c.wasmBytes} bytes` : "not measured"}`;
    },
  },
];
