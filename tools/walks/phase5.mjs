// Phase 5 live walk: version history (docs/SPEC.md 6.2 "History", 6.3, 6.8). Works only inside "Flight sandbox";
// never opens, restores or names a demo document.
import { get, returnToSelf, submit, viewAs } from "../lib/browser.mjs";
import { ensureSandbox } from "../lib/sandbox.mjs";

const stamp = String(Date.now()).slice(-6);
const TEXT_A = `Walk history text A ${stamp}`;
const TEXT_B = `Walk history text B ${stamp}`;
const TITLE = `Walk history ${stamp}`;
const state = { sandbox: 0, doc: 0, rev: 0, beforeRev: 0 };

const SHEET = "#nebula-root .ProseMirror";

async function openDoc(page) {
  await get(page, `/d/${state.doc}/`);
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1", null, { timeout: 60000 });
  await page.waitForSelector(`${SHEET}[contenteditable=true]`, { timeout: 20000 });
}

async function savedVersion(page, after) {
  const handle = await page.waitForFunction(
    (min) => {
      const m = /^Saved · version (\d+)$/.exec((document.querySelector("[data-nebula-save-state]")?.textContent ?? "").trim());
      return m && Number(m[1]) > min ? Number(m[1]) : 0;
    },
    after,
    { timeout: 45000 },
  );
  return Number(await handle.jsonValue());
}

// Replaces the document's text with one paragraph and saves it.
async function writeText(page, text) {
  await openDoc(page);
  const before = Number(/version (\d+)/.exec((await page.locator("[data-nebula-save-state]").textContent()) ?? "")?.[1] ?? "0");
  await page.locator(SHEET).click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type(text);
  await page.keyboard.press("Control+s");
  return await savedVersion(page, before);
}

// The version rows of the history list, top to bottom: { rev, label, kind }.
async function versionRows(page) {
  return await page.locator("a.version-row").evaluateAll((rows) =>
    rows.map((r) => ({
      rev: Number(r.getAttribute("data-rev")),
      label: (r.querySelector("strong")?.textContent ?? "").trim(),
      kind: (r.querySelector(".version-head .small")?.textContent ?? "").trim(),
    })),
  );
}

async function is404(page, path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 404 || heading === "Page not found";
}

export const steps = [
  {
    name: "a sandbox document saved with text A",
    run: async ({ page }) => {
      state.sandbox = await ensureSandbox(page);
      await get(page, `/d/new/${state.sandbox}/`);
      const m = /\/d\/(\d+)\//.exec(page.url());
      if (!m) throw new Error("not redirected to a new document");
      state.doc = Number(m[1]);
      await get(page, `/folder/${state.sandbox}/`);
      const row = page.locator(`tr[data-doc-id="${state.doc}"]`).first();
      await row.locator("details > summary").first().click();
      await row.locator("input[name=title]").fill(TITLE);
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(input[name=title])`);
      state.rev = await writeText(page, TEXT_A);
      return `document ${state.doc} at version ${state.rev}`;
    },
  },
  {
    name: "restoring the current version keeps a Before restore version holding A",
    run: async ({ page }) => {
      await get(page, `/d/${state.doc}/history/${state.rev}/`);
      if ((await page.locator("h1").textContent())?.trim() !== "Version history") throw new Error("not the history page");
      await submit(page, "form:has(button:text-is('Restore this version'))");
      await get(page, `/d/${state.doc}/history/`);
      const rows = await versionRows(page);
      const before = rows.find((r) => r.label === "Before restore");
      if (!before) throw new Error(`no Before restore version: ${JSON.stringify(rows)}`);
      state.beforeRev = before.rev;
      return `Before restore at version ${before.rev}`;
    },
  },
  {
    name: "text B saved over it",
    run: async ({ page }) => {
      state.rev = await writeText(page, TEXT_B);
      return `version ${state.rev}`;
    },
  },
  {
    name: "name the Before restore version Walk checkpoint and preview A",
    run: async ({ page }) => {
      await get(page, `/d/${state.doc}/history/`);
      await page.locator(`a.version-row[data-rev="${state.beforeRev}"]`).first().click();
      await page.waitForLoadState("load");
      await page.locator("form.history-name input[name=label]").fill("Walk checkpoint");
      await submit(page, "form.history-name");
      await get(page, `/d/${state.doc}/history/${state.beforeRev}/`);
      const heading = ((await page.locator(".history-detail h2").first().textContent()) ?? "").trim();
      if (!heading.includes("Walk checkpoint")) throw new Error(`heading reads "${heading}"`);
      await page.waitForFunction(() => document.querySelector("[data-nebula-mount=preview]")?.getAttribute("data-nebula-loaded") === "1", null, {
        timeout: 30000,
      });
      const text = (await page.locator("[data-nebula-mount=preview] .ProseMirror").textContent()) ?? "";
      if (!text.includes(TEXT_A)) throw new Error("the preview does not hold text A");
      if ((await page.locator("[data-nebula-mount=preview] .ProseMirror").getAttribute("contenteditable")) !== "false") {
        throw new Error("the preview is editable");
      }
      return heading;
    },
  },
  {
    name: "Make a copy and find it on /home/",
    run: async ({ page }) => {
      await get(page, `/d/${state.doc}/history/${state.beforeRev}/`);
      await submit(page, "form:has(button:text-is('Make a copy'))");
      const link = page.getByRole("link", { name: "Open the copy" });
      const href = (await link.count()) > 0 ? await link.getAttribute("href") : null;
      await get(page, "/home/");
      const row = page.locator(`tr[data-title="${TITLE} (copy)"]`);
      if ((await row.count()) === 0) throw new Error("the copy is not on /home/");
      state.copy = Number(await row.first().getAttribute("data-doc-id"));
      return `copy ${state.copy}${href ? ` (${href})` : ""}`;
    },
  },
  {
    name: "restore Walk checkpoint: a second Before restore above it and the editor holds A",
    run: async ({ page }) => {
      await get(page, `/d/${state.doc}/history/${state.beforeRev}/`);
      await submit(page, "form:has(button:text-is('Restore this version'))");
      await get(page, `/d/${state.doc}/history/`);
      const rows = await versionRows(page);
      const checkpoint = rows.findIndex((r) => r.label === "Walk checkpoint");
      const before = rows.findIndex((r) => r.label === "Before restore" && r.rev !== state.beforeRev);
      if (checkpoint < 0 || before < 0 || before > checkpoint) throw new Error(`list order: ${JSON.stringify(rows.map((r) => r.label))}`);
      await openDoc(page);
      const text = (await page.locator(SHEET).textContent()) ?? "";
      if (!text.includes(TEXT_A)) throw new Error("the editor does not hold text A");
      const now = Number(/version (\d+)/.exec((await page.locator("[data-nebula-save-state]").textContent()) ?? "")?.[1] ?? "0");
      if (!(now > state.rev)) throw new Error(`version ${now} is not above ${state.rev}`);
      return `version ${now} holds A`;
    },
  },
  {
    name: "View as Dev Okafor: the history page is the 404 page",
    run: async ({ page }) => {
      await viewAs(page, "Dev Okafor");
      try {
        if (!(await is404(page, `/d/${state.doc}/history/`))) throw new Error("Dev Okafor sees the history");
      } finally {
        await returnToSelf(page);
      }
      return "404";
    },
  },
  {
    name: "tidy the sandbox and return to the home account",
    run: async ({ page }) => {
      for (const id of [state.doc, state.copy]) {
        if (!id) continue;
        for (const path of [`/folder/${state.sandbox}/`, "/home/"]) {
          await get(page, path);
          const row = page.locator(`tr[data-doc-id="${id}"]`).first();
          if ((await row.count()) === 0) continue;
          await row.locator("details > summary").first().click();
          await submit(page, `tr[data-doc-id="${id}"] form:has(button:text-is('Move to trash'))`);
          break;
        }
      }
      await returnToSelf(page);
      return "trashed the walk's documents";
    },
  },
];
