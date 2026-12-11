// Phase 3 live walk: editing and saving (docs/SPEC.md 6.4, 6.8). Works only inside "Flight sandbox"; never opens a
// demo document. The editor is driven through the page (keyboard, toolbar, menus), like a person would.
import { get, returnToSelf, submit, viewAs } from "../lib/browser.mjs";
import { ensureSandbox } from "../lib/sandbox.mjs";

const stamp = String(Date.now()).slice(-6);
const text = {
  name: `Walk editor ${stamp}`,
  title: `Walk title ${stamp}`,
  heading: `Walk heading ${stamp}`,
  paragraph: `Walk paragraph ${stamp} with some words.`,
  item: `Walk item ${stamp}`,
  cell: `Walk cell ${stamp}`,
  note: `Walk note ${stamp}`,
  late: ` stale ${stamp}`,
  unsaved: ` unsaved ${stamp}`,
};
const state = { sandbox: 0, doc: 0, rev: 0, imageId: 0 };

const SHEET = "#nebula-root .ProseMirror";
const SAVE_STATE = "[data-nebula-save-state]";

async function openDoc(page) {
  await get(page, `/d/${state.doc}/`);
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 30000 });
  const loaded = await page.locator("#nebula-root").getAttribute("data-nebula-loaded");
  if (loaded !== "1") throw new Error("the editor could not load the document");
}

async function waitEditable(page) {
  await page.waitForSelector(`${SHEET}[contenteditable=true]`, { timeout: 20000 });
}

async function sheetText(page) {
  return (await page.locator(SHEET).first().textContent()) || "";
}

/** Waits for "Saved · version N" with N above `after`; returns N. */
async function waitSaved(page, after) {
  const handle = await page.waitForFunction(
    ({ sel, min }) => {
      const el = document.querySelector(sel);
      if (!el) return 0;
      const m = /^Saved · version (\d+)$/.exec((el.textContent || "").trim());
      if (!m) return 0;
      const n = Number(m[1]);
      return n > min ? n : 0;
    },
    { sel: SAVE_STATE, min: after },
    { timeout: 45000, polling: 250 },
  );
  return Number(await handle.jsonValue());
}

async function pickFrom(page, menuName, item) {
  await page.getByRole("button", { name: menuName, exact: true }).first().click();
  await page.getByRole("menu", { name: menuName }).getByText(item, { exact: true }).click();
}

async function setStyle(page, label) {
  await page.getByRole("combobox", { name: "Paragraph style" }).first().selectOption({ label });
}

/** Puts the cursor at the end of the paragraph holding `needle`. */
async function cursorAfter(page, needle) {
  await page.locator(`${SHEET} p`, { hasText: needle }).first().click();
  await page.keyboard.press("End");
}

/** The stale step leaves its text in the draft buffer (only a successful save clears it), so opening the document
 * again offers it back: discard that offer. */
async function discardDraftOffer(page) {
  const dialog = page.getByRole("dialog", { name: "Unsaved text on this device" });
  try {
    await dialog.waitFor({ timeout: 5000 });
  } catch {
    return false;
  }
  await dialog.getByRole("button", { name: "Discard" }).click();
  await dialog.waitFor({ state: "hidden", timeout: 5000 });
  return true;
}

async function is404(page, path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 404 || heading === "Page not found";
}

export const steps = [
  {
    name: "create a document in the sandbox and name it",
    run: async ({ page }) => {
      state.sandbox = await ensureSandbox(page);
      await get(page, `/d/new/${state.sandbox}/`);
      const m = /\/d\/(\d+)\//.exec(page.url());
      if (!m) throw new Error(`not redirected to a document: ${new URL(page.url()).pathname}`);
      state.doc = Number(m[1]);
      await get(page, `/folder/${state.sandbox}/`);
      const row = page.locator(`tr[data-doc-id="${state.doc}"]`).first();
      if ((await row.count()) === 0) throw new Error(`row ${state.doc} not listed in the sandbox`);
      await row.locator("details > summary").first().click();
      await row.locator("input[name=title]").fill(text.name);
      await submit(page, `tr[data-doc-id="${state.doc}"] form:has(input[name=title])`);
      return `document ${state.doc} "${text.name}"`;
    },
  },
  {
    name: "type a title, a heading, a paragraph, a list and a table, and see it saved",
    run: async ({ page }) => {
      await openDoc(page);
      await waitEditable(page);
      await page.locator(SHEET).first().click();
      // Each style is set with the cursor in its typed line, then Enter starts the next block.
      await page.keyboard.type(text.title);
      await setStyle(page, "Title");
      // A Title on the only line adds an empty paragraph below it: move into that one.
      await page.locator(SHEET).first().focus();
      await page.keyboard.press("End");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.type(text.heading);
      await setStyle(page, "Heading 1");
      await page.locator(SHEET).first().focus();
      await page.keyboard.press("End");
      await page.keyboard.press("Enter");
      await setStyle(page, "Body text");
      await page.locator(SHEET).first().focus();
      await page.keyboard.type(text.paragraph);
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Bulleted list", exact: true }).first().click();
      await page.keyboard.type(text.item);
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await pickFrom(page, "Insert", "Table");
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Rows").fill("2");
      await dialog.getByLabel("Columns").fill("2");
      await dialog.getByRole("button", { name: "Insert" }).click();
      await page.locator(`${SHEET} table`).first().waitFor({ timeout: 10000 });
      await page.locator(`${SHEET} table td, ${SHEET} table th`).first().click();
      await page.keyboard.type(text.cell);
      await page.keyboard.press("Control+s");
      state.rev = await waitSaved(page, 0);
      const counts = await page.evaluate((sel) => {
        const root = document.querySelector(sel);
        return { ul: root.querySelectorAll("ul").length, table: root.querySelectorAll("table").length, h: root.querySelectorAll("[data-level]").length };
      }, SHEET);
      if (counts.ul < 1 || counts.table < 1 || counts.h < 1) throw new Error(`structure missing: ${JSON.stringify(counts)}`);
      const titled = ((await page.locator(`${SHEET} [data-type=title]`).first().textContent().catch(() => "")) || "").trim();
      if (titled !== text.title) throw new Error(`the title line is not a Title block ("${titled}")`);
      return `Saved · version ${state.rev}`;
    },
  },
  {
    name: "reload and find the same text",
    run: async ({ page }) => {
      await openDoc(page);
      const body = await sheetText(page);
      for (const [key, value] of Object.entries(text)) {
        if (["name", "note", "late", "unsaved"].includes(key)) continue;
        if (!body.includes(value.trim())) throw new Error(`${key} missing after reload`);
      }
      if ((await page.locator(`${SHEET} table`).count()) === 0) throw new Error("table missing after reload");
      if ((await page.locator(`${SHEET} ul`).count()) === 0) throw new Error("list missing after reload");
      return "title, heading, paragraph, list item and cell all present";
    },
  },
  {
    name: "insert a footnote and an image, reload, both are there and the image route answers",
    run: async ({ page, context }) => {
      await waitEditable(page);
      await cursorAfter(page, text.paragraph);
      await pickFrom(page, "Insert", "Footnote");
      await page.locator(`${SHEET} sup.footnote-ref`).first().waitFor({ timeout: 10000 });
      // The note container is out of the page flow (Phase 4); choosing the drawn note at the page foot selects it.
      await page.locator(".nebula-page-notes-block li").first().waitFor({ timeout: 10000 });
      await page.locator(".nebula-page-notes-block li").first().dispatchEvent("mousedown");
      await page.keyboard.type(text.note);
      await cursorAfter(page, text.paragraph);
      const png = await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 40;
        c.height = 24;
        const g = c.getContext("2d");
        g.fillStyle = "#3D4EE8";
        g.fillRect(0, 0, 40, 24);
        return c.toDataURL("image/png").split(",")[1];
      });
      await page.getByRole("button", { name: "Insert", exact: true }).first().click();
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("menu", { name: "Insert" }).getByText("Image", { exact: true }).click(),
      ]);
      await chooser.setFiles({ name: `walk-${stamp}.png`, mimeType: "image/png", buffer: Buffer.from(png, "base64") });
      await page.waitForSelector(`${SHEET} img[data-image-id]:not([data-image-id=""])`, { timeout: 30000 });
      await page.keyboard.press("Control+s");
      state.rev = await waitSaved(page, state.rev);

      await openDoc(page);
      const refs = await page.locator(`${SHEET} sup.footnote-ref`).count();
      if (refs < 1) throw new Error("footnote reference missing after reload");
      const noteText = (await page.locator(`${SHEET} li[data-type=footnote]`).first().textContent()) || "";
      if (!noteText.includes(text.note)) throw new Error("footnote text missing after reload");
      const img = page.locator(`${SHEET} img[data-image-id]`).first();
      if ((await img.count()) === 0) throw new Error("image missing after reload");
      state.imageId = Number(await img.getAttribute("data-image-id"));
      if (!(state.imageId > 0)) throw new Error("image has no id");
      const res = await context.request.get(`${new URL(page.url()).origin}/api/img/${state.imageId}/`);
      const type = res.headers()["content-type"] || "";
      if (res.status() !== 200 || !type.startsWith("image/")) throw new Error(`/api/img/${state.imageId}/ answered ${res.status()} ${type}`);
      const bytes = (await res.body()).length;
      return `footnote and image ${state.imageId} (${bytes} bytes) at version ${state.rev}`;
    },
  },
  {
    name: "a save from a second page makes the first page's save stale",
    run: async ({ page, context }) => {
      await openDoc(page);
      await waitEditable(page);
      const second = await context.newPage();
      try {
        await openDoc(second);
        const saved = await second.evaluate(async (id) => {
          const nonce = document.querySelector("form[data-nebula-nonce] input[name=_wpnonce]");
          const headers = { accept: "application/json", "x-wp-nonce": nonce ? nonce.value : "" };
          const base = "/wp-json/wp-abilities/v1/abilities/nebula-docs";
          const headRes = await fetch(`${base}/doc-head/run?input%5Bid%5D=${id}`, { credentials: "same-origin", headers });
          if (!headRes.ok) return { error: `doc-head ${headRes.status}` };
          const head = await headRes.json();
          const res = await fetch(`${base}/doc-save/run`, {
            method: "POST",
            credentials: "same-origin",
            headers: { ...headers, "content-type": "application/json" },
            body: JSON.stringify({ input: { id, body: head.body, baseRev: head.rev, wordCount: 1, anchors: [] } }),
          });
          if (!res.ok) return { error: `doc-save ${res.status}` };
          return await res.json();
        }, state.doc);
        if (saved.error) throw new Error(saved.error);
        await cursorAfter(page, text.paragraph);
        await page.keyboard.type(text.late);
        await page.keyboard.press("Control+s");
        const notice = page.locator(".nebula-conflict-notice").first();
        await notice.waitFor({ timeout: 30000 });
        const said = ((await notice.textContent()) || "").trim();
        if (!said.includes("A newer version was saved by")) throw new Error(`notice says "${said}"`);
        const editable = await page.locator(SHEET).first().getAttribute("contenteditable");
        if (editable === "true") throw new Error("the editor stayed editable");
        state.rev = Number(saved.rev);
        await notice.getByRole("button", { name: "Reload" }).click();
        await page.waitForFunction(() => document.querySelector(".nebula-conflict-notice") === null, null, { timeout: 15000 });
        return `second page saved version ${saved.rev}; first page shows the notice`;
      } finally {
        await second.close();
      }
    },
  },
  {
    name: "a page closed with unsaved text leaves the notice on /home/",
    run: async ({ page, context }) => {
      const writer = await context.newPage();
      await openDoc(writer);
      await waitEditable(writer);
      await discardDraftOffer(writer);
      await cursorAfter(writer, text.paragraph);
      await writer.keyboard.type(text.unsaved);
      // Let the draft buffer write (one animation frame), but close before the idle save fires.
      await writer.waitForTimeout(400);
      await writer.close({ runBeforeUnload: false });
      await get(page, "/home/");
      const notice = page.locator(".nebula-draft-notice").first();
      await notice.waitFor({ timeout: 15000 });
      const said = ((await notice.textContent()) || "").trim();
      if (!said.includes("Unsaved text on this device.")) throw new Error(`notice says "${said}"`);
      if (!said.includes(text.name)) throw new Error("the notice does not name the walk document");
      const discard = notice.getByRole("button", { name: "Discard" });
      if ((await discard.count()) > 0) await discard.click();
      return "Unsaved text on this device.";
    },
  },
  {
    name: "View as Dev Okafor: the sandbox document is the 404 page",
    run: async ({ page }) => {
      await viewAs(page, "Dev Okafor");
      try {
        if (!(await is404(page, `/d/${state.doc}/`))) throw new Error("Dev Okafor can open the sandbox document");
      } finally {
        await returnToSelf(page);
      }
      return "404 for Dev Okafor";
    },
  },
  {
    name: "back on the home account",
    run: async ({ page }) => {
      await returnToSelf(page);
      const r = await get(page, "/");
      if (r.actingAs) throw new Error(`still viewing as ${r.actingAs}`);
      return "home account";
    },
  },
];
