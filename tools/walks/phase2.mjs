// Phase 2 live walk: the library (docs/SPEC.md 6.8). Works only inside "Flight sandbox"; tidies up after itself.
import { readFileSync } from "node:fs";
import { get, returnToSelf, submit } from "../lib/browser.mjs";
import { createSubfolder, ensureSandbox, trashFolder } from "../lib/sandbox.mjs";

const maxDepth = Number(/maxDepth:\s*(\d+)/.exec(readFileSync("sp/lib/config.ts", "utf8"))[1]);
const stamp = String(Date.now()).slice(-6);
const state = { sandbox: 0, doc: 0, title: `Walk document ${stamp}`, sub: 0, chainRoot: 0, stray: 0 };

async function openMore(page, docId) {
  const row = page.locator(`tr[data-doc-id="${docId}"]`).first();
  if ((await row.count()) === 0) throw new Error(`row ${docId} not listed`);
  await row.locator("details > summary").first().click();
  return row;
}

async function is404(page, path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 404 || heading === "Page not found";
}

export const steps = [
  {
    name: "every list route returns 200 with one h1",
    run: async ({ page }) => {
      await returnToSelf(page);
      for (const path of ["/home/", "/shared/", "/starred/", "/trash/"]) {
        const r = await get(page, path);
        if (r.status !== 200) throw new Error(`${path} status ${r.status}`);
        if (r.h1Count !== 1) throw new Error(`${path} has ${r.h1Count} h1`);
      }
      return "4 routes";
    },
  },
  {
    name: "create a document in the sandbox",
    run: async ({ page }) => {
      state.sandbox = await ensureSandbox(page);
      await get(page, `/d/new/${state.sandbox}/`);
      const m = /\/d\/(\d+)\//.exec(page.url());
      if (!m) throw new Error(`not redirected to a document: ${new URL(page.url()).pathname}`);
      state.doc = Number(m[1]);
      return `document ${state.doc} in sandbox ${state.sandbox}`;
    },
  },
  {
    name: "rename it",
    run: async ({ page }) => {
      await get(page, `/folder/${state.sandbox}/`);
      const row = await openMore(page, state.doc);
      await row.locator("input[name=title]").fill(state.title);
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(input[name=title])`);
      await get(page, `/folder/${state.sandbox}/`);
      const title = await page.locator(`tr[data-doc-id="${state.doc}"]`).getAttribute("data-title");
      if (title !== state.title) throw new Error(`title is ${title}`);
      return state.title;
    },
  },
  {
    name: "star it and find it on /starred/",
    run: async ({ page }) => {
      await get(page, `/folder/${state.sandbox}/`);
      await openMore(page, state.doc);
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(button:text-is('Star'))`);
      await get(page, "/starred/");
      if ((await page.locator(`tr[data-doc-id="${state.doc}"]`).count()) === 0) throw new Error("not on /starred/");
      return "starred";
    },
  },
  {
    name: "create a subfolder and move the document into it",
    run: async ({ page }) => {
      state.sub = await createSubfolder(page, state.sandbox, `Walk folder ${stamp}`);
      await get(page, `/folder/${state.sandbox}/`);
      const row = await openMore(page, state.doc);
      await row.locator("select[name=folderId]").selectOption(String(state.sub));
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(select[name=folderId])`);
      await get(page, `/folder/${state.sub}/`);
      if ((await page.locator(`tr[data-doc-id="${state.doc}"]`).count()) === 0) throw new Error("document not in the subfolder");
      return `moved into ${state.sub}`;
    },
  },
  {
    name: "a folder chain at the depth limit refuses one more level with a sentence",
    run: async ({ page }) => {
      // The sandbox is depth 1; build sandbox > c2 > ... > c<maxDepth>, then move a depth-2 folder into the deepest.
      let parent = state.sandbox;
      for (let depth = 2; depth <= maxDepth; depth++) {
        const id = await createSubfolder(page, parent, `Walk depth ${depth} ${stamp}`);
        if (depth === 2) state.chainRoot = id;
        parent = id;
      }
      state.stray = await createSubfolder(page, state.sandbox, `Walk stray ${stamp}`);
      await get(page, `/folder/${state.stray}/`);
      await page.locator("details.new-folder > summary", { hasText: "Folder" }).last().click();
      await page.locator("select[name=parentId]").selectOption(String(parent));
      await submit(page, "form:has(select[name=parentId])");
      const alert = ((await page.locator("[role=alert]").first().textContent().catch(() => "")) || "").trim();
      if (!/nested only so deep/.test(alert)) throw new Error(`no sentence; saw "${alert}"`);
      const h1 = await page.locator("h1").count();
      if (h1 !== 1) throw new Error("not the folder page");
      return alert;
    },
  },
  {
    name: "trash the document, find it with days left, restore it",
    run: async ({ page }) => {
      await get(page, `/folder/${state.sub}/`);
      await openMore(page, state.doc);
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(button:text-is('Move to trash'))`);
      await get(page, "/trash/");
      const row = page.locator(`tr[data-doc-id="${state.doc}"]`).first();
      if ((await row.count()) === 0) throw new Error("not in the trash");
      const text = await row.textContent();
      if (!/days? left/.test(text)) throw new Error("no days left");
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(button:text-is('Restore'))`);
      await get(page, "/trash/");
      if ((await page.locator(`tr[data-doc-id="${state.doc}"]`).count()) > 0) throw new Error("still in the trash");
      return "restored";
    },
  },
  {
    name: "filter /home/ by part of the title",
    run: async ({ page }) => {
      await get(page, "/home/");
      await page.waitForSelector("[data-nebula-mount=library][data-nebula-ready='1']", { timeout: 15000 });
      await page.fill("#title-filter", stamp);
      const rows = page.locator("tr[data-title]");
      const n = await rows.count();
      let visible = 0;
      for (let i = 0; i < n; i++) {
        const row = rows.nth(i);
        const shown = await row.isVisible();
        const title = (await row.getAttribute("data-title")) || "";
        if (shown && !title.includes(stamp)) throw new Error(`"${title}" still shown`);
        if (shown) visible++;
      }
      if (visible === 0) throw new Error("the walk document is hidden");
      return `${visible} of ${n} shown`;
    },
  },
  {
    name: "an unknown document id renders the 404 page",
    run: async ({ page }) => {
      if (!(await is404(page, "/d/987654321/"))) throw new Error("not the 404 page");
      return "404";
    },
  },
  {
    name: "tidy the sandbox",
    run: async ({ page }) => {
      await get(page, `/folder/${state.sub}/`);
      if ((await page.locator(`tr[data-doc-id="${state.doc}"]`).count()) > 0) {
        await openMore(page, state.doc);
        await submit(page, `tr[data-doc-id="${state.doc}"] form:has(button:text-is('Move to trash'))`);
      }
      for (const id of [state.sub, state.chainRoot, state.stray]) {
        if (id) await trashFolder(page, id);
      }
      await returnToSelf(page);
      return "trashed the walk's folders and document";
    },
  },
];
