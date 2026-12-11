// Phase 4 live walk: pages, page setup, zoom, print and thumbnails (docs/SPEC.md 6.5, 6.8). Works only inside
// "Flight sandbox"; never opens a demo document. Also exports measureRepagination(page) for the Phase 4 publish task.
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { get, returnToSelf, submit } from "../lib/browser.mjs";
import { ensureSandbox } from "../lib/sandbox.mjs";

const stamp = String(Date.now()).slice(-6);
const state = { sandbox: 0, doc: 0, count: 0, extra: [] };

const ROOT = "#nebula-root";
const ABILITIES = "/wp-json/wp-abilities/v1/abilities/nebula-docs";

async function waitLoaded(page) {
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 60000 });
  const loaded = await page.locator(ROOT).getAttribute("data-nebula-loaded");
  if (loaded !== "1") throw new Error("the editor could not load the document");
}

// Waits until the page count and the breaks have held still for a few checks.
async function settle(page) {
  let last = "";
  let same = 0;
  for (let i = 0; i < 120 && same < 4; i++) {
    await page.waitForTimeout(150);
    const now = await page.evaluate(() => `${document.getElementById("nebula-root")?.dataset.pageCount}|${JSON.stringify(window.nebulaDocs?.pageBreaks() ?? [])}`);
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

async function pageCount(page) {
  return Number(await page.locator(ROOT).getAttribute("data-page-count"));
}

async function newSandboxDoc(page, title) {
  await get(page, `/d/new/${state.sandbox}/`);
  const m = /\/d\/(\d+)\//.exec(page.url());
  if (!m) throw new Error(`not redirected to a document: ${new URL(page.url()).pathname}`);
  const id = Number(m[1]);
  await get(page, `/folder/${state.sandbox}/`);
  const row = page.locator(`tr[data-doc-id="${id}"]`).first();
  await row.locator("details > summary").first().click();
  await row.locator("input[name=title]").fill(title);
  await submit(page, `tr[data-doc-id="${id}"] form:has(input[name=title])`);
  return id;
}

// Saves a body (a document object) into a document through doc.save, from the open document's page.
async function saveBody(page, id, body) {
  const result = await page.evaluate(
    async ({ base, id, text }) => {
      const nonce = document.querySelector("form[data-nebula-nonce] input[name=_wpnonce]");
      const headers = { accept: "application/json", "x-wp-nonce": nonce ? nonce.value : "" };
      const headRes = await fetch(`${base}/doc-head/run?input%5Bid%5D=${id}`, { credentials: "same-origin", headers });
      if (!headRes.ok) return { error: `doc-head ${headRes.status}` };
      const head = await headRes.json();
      const res = await fetch(`${base}/doc-save/run`, {
        method: "POST",
        credentials: "same-origin",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ input: { id, body: text, baseRev: head.rev, wordCount: text.split(/\s+/).length, anchors: [] } }),
      });
      if (!res.ok) return { error: `doc-save ${res.status}` };
      return await res.json();
    },
    { base: ABILITIES, id, text: JSON.stringify(body) },
  );
  if (result.error) throw new Error(result.error);
  return result;
}

async function pdfPageCount(buffer) {
  const doc = await getDocument({ data: new Uint8Array(buffer) }).promise;
  const n = doc.numPages;
  await doc.cleanup();
  return n;
}

/**
 * Loads the plain-50 fixture body into a new sandbox document and returns the median time (ms) from a keystroke in
 * the middle of the document to the end of the repagination it causes, over 20 keystrokes, on the live Space.
 */
export async function measureRepagination(page) {
  if (!state.sandbox) state.sandbox = await ensureSandbox(page);
  const fixture = JSON.parse(readFileSync("docs/fixtures/fidelity/plain-50.json", "utf8"));
  const id = await newSandboxDoc(page, `Walk timing ${stamp}`);
  state.extra.push(id);
  await get(page, `/d/${id}/`);
  await waitLoaded(page);
  await saveBody(page, id, fixture.body);
  await get(page, `/d/${id}/`);
  await waitLoaded(page);
  await settle(page);
  // Put the cursor in the middle of the document.
  await page.evaluate(() => {
    const paras = document.querySelectorAll(".ProseMirror p");
    const mid = paras[Math.floor(paras.length / 2)];
    const range = document.createRange();
    range.selectNodeContents(mid);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.querySelector(".ProseMirror").focus();
  });
  const times = [];
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => {
      const root = document.getElementById("nebula-root");
      window.__repagination = new Promise((resolve) => {
        let t0 = 0;
        const onKey = () => {
          t0 = performance.now();
          document.removeEventListener("keydown", onKey, true);
        };
        document.addEventListener("keydown", onKey, true);
        // Every finished repagination writes data-page-count (even when the count is unchanged).
        const mo = new MutationObserver(() => {
          if (t0 === 0) return;
          mo.disconnect();
          resolve(performance.now() - t0);
        });
        mo.observe(root, { attributes: true, attributeFilter: ["data-page-count"] });
      });
    });
    await page.keyboard.type("x");
    times.push(await page.evaluate(() => window.__repagination));
    await page.waitForTimeout(250);
  }
  times.sort((a, b) => a - b);
  return { medianMs: Math.round(((times[9] ?? 0) + (times[10] ?? 0)) / 2), maxMs: Math.round(times[times.length - 1] ?? 0), pages: await pageCount(page) };
}

export const steps = [
  {
    name: "a sandbox document with three pages of pasted text",
    run: async ({ page }) => {
      state.sandbox = await ensureSandbox(page);
      state.doc = await newSandboxDoc(page, `Walk pages ${stamp}`);
      await get(page, `/d/${state.doc}/`);
      await waitLoaded(page);
      await page.waitForSelector("#nebula-root .ProseMirror[contenteditable=true]", { timeout: 20000 });
      const words = [];
      for (let i = 1; i <= 1500; i++) words.push(`walk${i}`);
      const text = [];
      for (let i = 0; i < words.length; i += 60) text.push(words.slice(i, i + 60).join(" "));
      await page.locator("#nebula-root .ProseMirror").click();
      await page.evaluate((t) => {
        const dt = new DataTransfer();
        dt.setData("text/plain", t);
        document.querySelector(".ProseMirror").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      }, text.join("\n\n"));
      await settle(page);
      // Fill the last page: add paragraphs until a page is added, then undo the last one, so a narrower text
      // column (the next step) must add a page.
      const start = await pageCount(page);
      let added = 0;
      for (; added < 40 && (await pageCount(page)) === start; added++) {
        await page.keyboard.press("Control+End");
        await page.evaluate((n) => {
          const dt = new DataTransfer();
          const words = [];
          for (let i = 0; i < 60; i++) words.push(`fill${n}w${i}`);
          dt.setData("text/plain", "\n\n" + words.join(" "));
          document.querySelector(".ProseMirror").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
        }, added);
        await settle(page);
      }
      await page.keyboard.press("Control+z");
      await settle(page);
      state.count = await pageCount(page);
      if (state.count < 3) throw new Error(`only ${state.count} pages`);
      await page.keyboard.press("Control+s");
      await page.waitForFunction(() => /^Saved/.test(document.querySelector("[data-nebula-save-state]")?.textContent ?? ""), null, { timeout: 30000 });
      return `${state.count} pages`;
    },
  },
  {
    name: "/d/<id>/setup/ opens the panel; a 1.5 in left margin changes the page count",
    run: async ({ page }) => {
      await get(page, `/d/${state.doc}/setup/`);
      await waitLoaded(page);
      const panel = page.getByRole("complementary", { name: "Page setup" });
      await panel.waitFor({ timeout: 15000 });
      await settle(page);
      const before = await pageCount(page);
      const left = panel.getByLabel("Left", { exact: true });
      await left.fill("1.5 in");
      await left.press("Enter");
      await settle(page);
      const wider = await pageCount(page);
      if (wider === before) throw new Error(`page count stayed ${before}`);
      await left.fill("1 in");
      await left.press("Enter");
      await settle(page);
      const back = await pageCount(page);
      if (back !== before) throw new Error(`page count ${back} after restoring, was ${before}`);
      return `${before} -> ${wider} -> ${back} pages`;
    },
  },
  {
    name: "the footer Page X of Y, right reads on page 2",
    run: async ({ page }) => {
      const panel = page.getByRole("complementary", { name: "Page setup" });
      await panel.getByLabel("Footer").selectOption("x_of_y_right");
      await settle(page);
      const count = await pageCount(page);
      const footer = page.locator(".nebula-pages > .nebula-page").nth(1).locator(".nebula-page-footer");
      const text = ((await footer.textContent()) || "").trim();
      if (text !== `Page 2 of ${count}`) throw new Error(`footer reads "${text}"`);
      // Wait for the setup to be saved before leaving.
      await page.waitForTimeout(3000);
      return text;
    },
  },
  {
    name: "the page report is unchanged at zoom 50 and 200",
    run: async ({ page }) => {
      await get(page, `/d/${state.doc}/`);
      await waitLoaded(page);
      await settle(page);
      const at100 = JSON.stringify(await page.evaluate(() => window.nebulaDocs.pageReport()));
      for (const step of ["50", "200"]) {
        await page.getByRole("combobox", { name: "Zoom" }).selectOption(step);
        await settle(page);
        const at = JSON.stringify(await page.evaluate(() => window.nebulaDocs.pageReport()));
        if (at !== at100) throw new Error(`page report differs at ${step}%`);
      }
      await page.getByRole("combobox", { name: "Zoom" }).selectOption("100");
      return "identical";
    },
  },
  {
    name: "the PDF has as many pages as the editor",
    run: async ({ page }) => {
      await settle(page);
      const count = await pageCount(page);
      await page.evaluate(() => {
        window.print = () => {
          window.__printed = true;
        };
      });
      await page.getByRole("button", { name: "Print", exact: true }).click();
      await page.waitForFunction(() => window.__printed === true, null, { timeout: 20000 });
      await page.emulateMedia({ media: "print" });
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      await page.emulateMedia({ media: "screen" });
      await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
      const pages = await pdfPageCount(pdf);
      if (pages !== count) throw new Error(`PDF ${pages} pages, editor ${count}`);
      return `${pages} pages`;
    },
  },
  {
    name: "/home/ shows a rendered thumbnail",
    run: async ({ page }) => {
      await get(page, "/home/");
      await page.waitForSelector(".thumb-sheet[data-thumb='1']", { timeout: 30000 });
      const n = await page.locator(".thumb-sheet[data-thumb='1']").count();
      return `${n} thumbnails`;
    },
  },
  {
    name: "tidy the sandbox",
    run: async ({ page }) => {
      for (const id of [state.doc, ...state.extra]) {
        if (!id) continue;
        await get(page, `/folder/${state.sandbox}/`);
        const row = page.locator(`tr[data-doc-id="${id}"]`).first();
        if ((await row.count()) === 0) continue;
        await row.locator("details > summary").first().click();
        await submit(page, `tr[data-doc-id="${id}"] form:has(button:text-is('Move to trash'))`);
      }
      await returnToSelf(page);
      return "trashed the walk's documents";
    },
  },
];
