// Phase 8 live walk: accessibility, the narrow layout, the error pages and empty states (docs/SPEC.md 8 Phase 8,
// 6.8). Works only inside "Flight sandbox": one document and one subfolder, both trashed at the end. Never presses
// "Load demo data" (P9-05 seeds) and never opens a demo document.
import AxeBuilder from "@axe-core/playwright";
import { get, returnToSelf, submit } from "../lib/browser.mjs";
import { createSubfolder, ensureSandbox, trashFolder } from "../lib/sandbox.mjs";

// Every route of docs/SPEC.md 6.3 that takes no id (/setup/ and /join/ answer only before setup or to a visitor).
const ROUTES = ["/", "/home/", "/shared/", "/starred/", "/trash/", "/notifications/", "/admin/"];
const stamp = String(Date.now()).slice(-6);
const TITLE = `Walk access ${stamp}`;
const state = { sandbox: 0, doc: 0, subfolder: 0, checked: [] };

// Each step guards on what it needs, so the tidy step always runs.
export const stopOnFailure = false;

async function axe(page, path) {
  const result = await new AxeBuilder({ page }).analyze();
  const bad = [];
  for (const v of result.violations) {
    if (v.impact !== "serious" && v.impact !== "critical") continue;
    for (const n of v.nodes) bad.push(`${v.id} ${n.target.join(" ")}`);
  }
  if (bad.length > 0) throw new Error(`${path}: ${bad.slice(0, 4).join("; ")}${bad.length > 4 ? ` (+${bad.length - 4})` : ""}`);
  state.checked.push(path);
}

async function waitEditor(page) {
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 60000 });
}

// Presses Tab until the focused element matches, at most `max` times; returns whether it got there.
async function tabTo(page, test, max = 60) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const ok = await page.evaluate(test);
    if (ok) return true;
  }
  return false;
}

async function h1Count(page) {
  return await page.locator("h1").count();
}

export const steps = [
  {
    name: "a sandbox document for the document pages",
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
      return `document ${state.doc}`;
    },
  },
  {
    name: "axe finds no serious or critical violation on the routes without an id",
    run: async ({ page }) => {
      await returnToSelf(page);
      for (const path of ROUTES) {
        await get(page, path);
        await page.waitForLoadState("load");
        await axe(page, path);
      }
      return ROUTES.join(" ");
    },
  },
  {
    name: "axe finds no serious or critical violation on the sandbox document's pages",
    run: async ({ page }) => {
      if (!state.doc) throw new Error("no sandbox document");
      for (const sub of ["", "setup/", "share/", "history/"]) {
        const path = `/d/${state.doc}/${sub}`;
        await get(page, path);
        if (sub === "" || sub === "setup/") await waitEditor(page);
        await axe(page, path);
      }
      return "editor, setup, share, history";
    },
  },
  {
    name: "keyboard only: skip link, rail, New document, a typed line, Keyboard shortcuts",
    run: async ({ page }) => {
      if (!state.sandbox) throw new Error("no sandbox");
      await get(page, "/home/");
      await page.evaluate(() => {
        document.activeElement instanceof HTMLElement && document.activeElement.blur();
        window.scrollTo(0, 0);
      });
      await page.keyboard.press("Tab");
      const first = await page.evaluate(() => (document.activeElement?.textContent ?? "").trim());
      if (first !== "Skip to content") throw new Error(`the first stop is "${first}"`);
      // The rail's link to the sandbox folder, then its New document.
      const reached = await tabTo(page, () => {
        const a = document.activeElement;
        return a instanceof HTMLAnchorElement && a.closest("nav[aria-label=Main]") !== null && (a.textContent ?? "").includes("Flight sandbox") && a.getClientRects().length > 0;
      });
      if (!reached) throw new Error("the rail's Flight sandbox link was not reached with Tab");
      await Promise.all([page.waitForURL(/\/folder\/\d+\/$/), page.keyboard.press("Enter")]);
      // The folder's own New document (/d/new/<folder>/), not the rail's, so the document lands in the sandbox.
      const toNew = await tabTo(page, () => {
        const a = document.activeElement;
        return a instanceof HTMLAnchorElement && /^\/d\/new\/\d+\/$/.test(a.getAttribute("href") ?? "");
      });
      if (!toNew) throw new Error("New document was not reached with Tab");
      await Promise.all([page.waitForURL(/\/d\/\d+\/$/, { timeout: 30000 }), page.keyboard.press("Enter")]);
      const id = Number(/\/d\/(\d+)\//.exec(page.url())[1]);
      state.extra = id;
      await waitEditor(page);
      await page.waitForSelector("#nebula-root .ProseMirror[contenteditable=true]", { timeout: 20000 });
      const inText = await tabTo(page, () => document.activeElement?.classList.contains("ProseMirror") === true, 80);
      if (!inText) await page.locator("#nebula-root .ProseMirror").focus();
      await page.keyboard.type(`Typed from the keyboard ${stamp}`);
      await page.keyboard.press("Control+/");
      const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
      await dialog.waitFor({ timeout: 10000 });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden", timeout: 10000 });
      await page.keyboard.press("Control+s");
      await page.waitForFunction(() => /^Saved/.test((document.querySelector("[data-nebula-save-state]")?.textContent ?? "").trim()), null, { timeout: 45000 });
      return `document ${id}: typed, dialog opened and closed`;
    },
  },
  {
    name: "at 390 px: /home/ has the menu, the document reads with its line and no toolbar, pages keep their size",
    run: async ({ page }) => {
      if (!state.doc) throw new Error("no sandbox document");
      const wide = page.viewportSize();
      await get(page, `/d/${state.doc}/`);
      await waitEditor(page);
      const wideSize = await page.locator(".nebula-pages > .nebula-page").first().evaluate((el) => [el.offsetWidth, el.offsetHeight]);
      try {
        await page.setViewportSize({ width: 390, height: 844 });
        await get(page, "/home/");
        if (!(await page.locator("details.narrow-menu > summary").isVisible())) throw new Error("no Menu on /home/");
        await get(page, `/d/${state.doc}/`);
        await waitEditor(page);
        const line = page.getByRole("status").filter({ hasText: "Editing needs a wider window. You can read and comment here." });
        await line.waitFor({ timeout: 10000 });
        if (await page.getByRole("button", { name: "Bold" }).isVisible()) throw new Error("the formatting toolbar is visible");
        if ((await page.locator("#nebula-root .ProseMirror").getAttribute("contenteditable")) !== "false") throw new Error("the text is editable");
        const narrowSize = await page.locator(".nebula-pages > .nebula-page").first().evaluate((el) => [el.offsetWidth, el.offsetHeight]);
        if (narrowSize[0] !== wideSize[0] || narrowSize[1] !== wideSize[1]) throw new Error(`page ${wideSize} became ${narrowSize}`);
        return `page ${narrowSize[0]} x ${narrowSize[1]} at 390 px`;
      } finally {
        if (wide) await page.setViewportSize(wide);
      }
    },
  },
  {
    name: "an unknown path and an unknown document id give the 404 page with one h1",
    run: async ({ page }) => {
      const out = [];
      for (const path of [`/no-such-page-${stamp}/`, "/d/987654321/"]) {
        const r = await get(page, path);
        const heading = ((await page.locator("h1").first().textContent()) ?? "").trim();
        if (heading !== "Page not found") throw new Error(`${path}: h1 "${heading}"`);
        if ((await h1Count(page)) !== 1) throw new Error(`${path}: ${await h1Count(page)} h1`);
        out.push(`${path} ${r.status}`);
      }
      return out.join(", ");
    },
  },
  {
    name: "empty states: /starred/ and an empty sandbox subfolder",
    run: async ({ page }) => {
      if (!state.sandbox) throw new Error("no sandbox");
      await get(page, "/starred/");
      const starred = await page.locator("tr[data-doc-id]").count();
      let starredText = `${starred} starred`;
      if (starred === 0) {
        if ((await page.getByText("You have not starred any documents.").count()) === 0) throw new Error("no empty sentence on /starred/");
        starredText = "starred empty";
      }
      state.subfolder = await createSubfolder(page, state.sandbox, `Walk empty ${stamp}`);
      await get(page, `/folder/${state.subfolder}/`);
      if ((await page.getByText("This folder is empty.").count()) === 0) throw new Error("no empty sentence in the subfolder");
      return `${starredText}; subfolder empty`;
    },
  },
  {
    name: "tidy: trash the walk's documents and subfolder, return to the home account",
    run: async ({ page }) => {
      await returnToSelf(page);
      let trashed = 0;
      for (const id of [state.doc, state.extra]) {
        if (!id || !state.sandbox) continue;
        await get(page, `/folder/${state.sandbox}/`);
        const row = page.locator(`tr[data-doc-id="${id}"]`).first();
        if ((await row.count()) === 0) continue;
        await row.locator("details > summary").first().click();
        await submit(page, `tr[data-doc-id="${id}"] form:has(button:text-is('Move to trash'))`);
        trashed += 1;
      }
      if (state.subfolder) await trashFolder(page, state.subfolder);
      await returnToSelf(page);
      return `trashed ${trashed} documents${state.subfolder ? " and the subfolder" : ""}; axe checked ${state.checked.length} pages`;
    },
  },
];
