// Phase 6 live walk: sharing, comments, notifications and recovery (docs/SPEC.md 6.2, 6.3, 6.6, 6.8). Works only
// inside "Flight sandbox": one document owned by the home account, shared with Dev Okafor (Can comment) and Priya
// Raman (Can view), commented on only there. Never edits, shares, restores or comments on a demo document, never
// approves anyone, presses nothing on /admin/, and always returns to the home account. The grants are removed and
// the document trashed at the end; the tidy step runs even when an earlier step failed.
import { get, returnToSelf, submit, viewAs } from "../lib/browser.mjs";
import { ensureSandbox } from "../lib/sandbox.mjs";

// The comment margin shows cards only when the desk is wide enough (client/ui/commentsMargin.ts NARROW_DESK_PX).
export const viewport = { width: 1800, height: 1000 };
// Every step guards on the state it needs, so the tidy step still runs after a failure.
export const stopOnFailure = false;

const stamp = String(Date.now()).slice(-6);
const TITLE = `Walk sharing ${stamp}`;
const FIRST = `Opening line ${stamp}.`;
const PHRASE = `amber lantern ${stamp}`;
const SECOND = `This paragraph holds the ${PHRASE} for the walk.`;
const THIRD = `Closing line ${stamp}.`;
const COMMENT = `Walk comment ${stamp}`;
const REPLY = `Walk reply ${stamp}`;
const state = { sandbox: 0, doc: 0, shared: false };
// The one demo document shared with Priya Raman by name (docs/fixtures/demo-org.json).
const DEMO_SHARED_WITH_PRIYA = "Q1 2027 operating plan";

const ROOT = "#nebula-root";
const SHEET = "#nebula-root .ProseMirror";
const HIGHLIGHT = `${SHEET} .nebula-comment-highlight`;

function needDoc() {
  if (!state.doc) throw new Error("no sandbox document (an earlier step failed)");
}

async function openDoc(page, editable) {
  await get(page, `/d/${state.doc}/`);
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 60000 });
  if ((await page.locator(ROOT).getAttribute("data-nebula-loaded")) !== "1") throw new Error("the editor could not load the document");
  await page.waitForSelector(`${SHEET}[contenteditable=${editable ? "true" : "false"}]`, { timeout: 20000 });
}

async function saveNow(page) {
  await page.locator(SHEET).focus();
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => /^Saved/.test((document.querySelector("[data-nebula-save-state]")?.textContent ?? "").trim()), null, { timeout: 45000 });
}

async function is404(page, path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 404 || heading === "Page not found";
}

// The paragraph of the sheet whose text contains `text`, as an index among the sheet's paragraphs (-1 if none).
async function paragraphIndex(page, text) {
  return await page.evaluate(
    ({ sheet, text }) => Array.from(document.querySelectorAll(`${sheet} p`)).findIndex((p) => (p.textContent ?? "").includes(text)),
    { sheet: SHEET, text },
  );
}

// Selects `phrase` inside the sheet with a DOM range (ProseMirror reads the DOM selection, read-only or not).
async function selectPhrase(page, phrase) {
  const ok = await page.evaluate(
    ({ sheet, phrase }) => {
      const root = document.querySelector(sheet);
      if (!root) return false;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = (node.textContent ?? "").indexOf(phrase);
        if (at < 0) continue;
        if (root.getAttribute("contenteditable") === "true") root.focus();
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + phrase.length);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        return true;
      }
      return false;
    },
    { sheet: SHEET, phrase },
  );
  if (!ok) throw new Error(`"${phrase}" is not in the document`);
}

// Puts the caret at the start of the paragraph holding `text`.
async function caretAtStartOf(page, text) {
  const ok = await page.evaluate(
    ({ sheet, text }) => {
      const root = document.querySelector(sheet);
      const p = Array.from(root.querySelectorAll("p")).find((el) => (el.textContent ?? "").includes(text));
      if (!p) return false;
      root.focus();
      const range = document.createRange();
      range.setStart(p, 0);
      range.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      return true;
    },
    { sheet: SHEET, text },
  );
  if (!ok) throw new Error(`no paragraph holds "${text}"`);
}

// The text before the first highlight inside its paragraph.
async function textBeforeHighlight(page) {
  return await page.evaluate((sel) => {
    const mark = document.querySelector(sel);
    const p = mark?.closest("p");
    if (!mark || !p) return null;
    const range = document.createRange();
    range.setStart(p, 0);
    range.setEndBefore(mark);
    return range.toString();
  }, HIGHLIGHT);
}

async function shareSection(page, label) {
  return page.locator(`section[aria-label="${label}"]`).first();
}

async function setGeneralAccess(page, value) {
  await get(page, `/d/${state.doc}/share/`);
  const section = await shareSection(page, "General access");
  await section.locator("select[name=access]").selectOption(value);
  await submit(page, 'section[aria-label="General access"] form');
  await get(page, `/d/${state.doc}/share/`);
  const now = await (await shareSection(page, "General access")).locator("select[name=access]").inputValue();
  if (now !== value) throw new Error(`general access reads ${now}, wanted ${value}`);
}

// Adds a person (by the start of their option label) with a role on the share page.
async function addPerson(page, name, role) {
  await get(page, `/d/${state.doc}/share/`);
  const form = page.locator('section[aria-label="People with access"] .share-add form').first();
  const label = await form
    .locator("select[name=memberId] option")
    .evaluateAll((opts, n) => opts.map((o) => o.textContent ?? "").find((t) => t.startsWith(n + " (")) ?? null, name);
  if (!label) throw new Error(`${name} is not in the Add a person list`);
  await form.locator("select[name=memberId]").selectOption({ label });
  await form.locator("select[name=role]").selectOption(role);
  await submit(page, 'section[aria-label="People with access"] .share-add form');
  return label;
}

async function accessRow(page, name) {
  return page.locator("table.access-table tr", { has: page.locator("strong", { hasText: name }) }).first();
}

export const steps = [
  {
    name: "a sandbox document with three paragraphs",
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
      await openDoc(page, true);
      await page.locator(SHEET).click();
      await page.keyboard.press("Control+a");
      await page.keyboard.type(FIRST);
      await page.keyboard.press("Enter");
      await page.keyboard.type(SECOND);
      await page.keyboard.press("Enter");
      await page.keyboard.type(THIRD);
      await saveNow(page);
      if ((await paragraphIndex(page, PHRASE)) < 0) throw new Error("the phrase did not land in a paragraph");
      return `document ${state.doc}`;
    },
  },
  {
    name: "share: Can view for everyone, Dev Okafor Can comment, Priya Raman (guest) Can view",
    run: async ({ page }) => {
      needDoc();
      await returnToSelf(page);
      state.shared = true;
      await setGeneralAccess(page, "viewer");
      const dev = await addPerson(page, "Dev Okafor", "commenter");
      const priya = await addPerson(page, "Priya Raman", "viewer");
      if (!priya.includes("(guest)")) throw new Error(`Priya Raman is listed as "${priya}"`);
      await get(page, `/d/${state.doc}/share/`);
      const devRole = ((await (await accessRow(page, "Dev Okafor")).locator(".role-text").textContent()) ?? "").trim();
      const priyaRole = ((await (await accessRow(page, "Priya Raman")).locator(".role-text").textContent()) ?? "").trim();
      if (devRole !== "Can comment") throw new Error(`Dev Okafor: ${devRole}`);
      if (priyaRole !== "Can view") throw new Error(`Priya Raman: ${priyaRole}`);
      return `${dev}: ${devRole}; ${priya}: ${priyaRole}`;
    },
  },
  {
    name: "View as Dev Okafor: in /shared/, read-only editor, comments on the phrase",
    run: async ({ page }) => {
      needDoc();
      await viewAs(page, "Dev Okafor");
      try {
        await get(page, "/shared/");
        if ((await page.locator(`tr[data-doc-id="${state.doc}"]`).count()) === 0) throw new Error("the document is not in /shared/");
        await openDoc(page, false);
        await selectPhrase(page, PHRASE);
        const float = page.locator(".nebula-comment-float");
        await float.waitFor({ state: "visible", timeout: 10000 });
        await float.click();
        const composer = page.getByRole("form", { name: "New comment" });
        await composer.getByRole("textbox", { name: "Comment" }).fill(COMMENT);
        await composer.getByRole("button", { name: "Comment" }).click();
        await composer.waitFor({ state: "hidden", timeout: 20000 });
        await page.waitForFunction((sel) => document.querySelector(sel) !== null, HIGHLIGHT, { timeout: 20000 });
        const marked = ((await page.locator(HIGHLIGHT).first().textContent()) ?? "").trim();
        if (marked !== PHRASE) throw new Error(`the highlight reads "${marked}"`);
        if ((await page.locator(SHEET).getAttribute("contenteditable")) !== "false") throw new Error("the editor is editable for Dev");
      } finally {
        await returnToSelf(page);
      }
      return "commented; editor read-only";
    },
  },
  {
    name: "home account: a notification, the card, and a reply",
    run: async ({ page }) => {
      needDoc();
      await returnToSelf(page);
      await get(page, "/notifications/");
      const sentence = `Dev Okafor commented on ${TITLE}`;
      const note = page.locator("li.notification", { hasText: sentence }).first();
      if ((await note.count()) === 0) throw new Error(`no notification "${sentence}"`);
      await openDoc(page, true);
      const card = page.locator(".nebula-comment-cards .nebula-comment-card", { hasText: COMMENT }).first();
      await card.waitFor({ state: "visible", timeout: 20000 });
      if ((await card.getAttribute("aria-label")) !== "Comment from Dev Okafor") throw new Error(`card label ${await card.getAttribute("aria-label")}`);
      await card.click();
      const reply = page.getByRole("textbox", { name: "Reply to Dev Okafor" }).first();
      await reply.waitFor({ state: "visible", timeout: 10000 });
      await reply.fill(REPLY);
      await reply.press("Enter");
      await page.locator(".nebula-comment-card .nebula-card-reply", { hasText: REPLY }).first().waitFor({ timeout: 20000 });
      return sentence;
    },
  },
  {
    name: "typing before the phrase: the highlight follows",
    run: async ({ page }) => {
      needDoc();
      const before = await textBeforeHighlight(page);
      if (before === null) throw new Error("no highlight");
      await caretAtStartOf(page, PHRASE);
      await page.keyboard.type("Moved ");
      await page.waitForFunction(
        ({ sel, want, phrase }) => {
          const mark = document.querySelector(sel);
          const p = mark?.closest("p");
          if (!mark || !p) return false;
          const range = document.createRange();
          range.setStart(p, 0);
          range.setEndBefore(mark);
          return range.toString() === want && (mark.textContent ?? "").trim() === phrase;
        },
        { sel: HIGHLIGHT, want: "Moved " + before, phrase: PHRASE },
        { timeout: 10000 },
      );
      const marked = ((await page.locator(HIGHLIGHT).first().textContent()) ?? "").trim();
      if (marked !== PHRASE) throw new Error(`the highlight reads "${marked}"`);
      return `${before.length} -> ${before.length + 6} characters before it`;
    },
  },
  {
    name: "rewriting the phrase tints the paragraph with the attached-to-paragraph line",
    run: async ({ page }) => {
      needDoc();
      await selectPhrase(page, PHRASE);
      await page.keyboard.type(`rewritten words ${stamp}`);
      await page.locator(`${SHEET} p.nebula-comment-block`).first().waitFor({ timeout: 10000 });
      if ((await page.locator(HIGHLIGHT).count()) !== 0) throw new Error("a phrase highlight is still drawn");
      const line = page.locator(".nebula-comment-card .nebula-card-attached").first();
      await line.waitFor({ state: "visible", timeout: 10000 });
      return ((await line.textContent()) ?? "").trim();
    },
  },
  {
    name: "deleting the paragraph moves the thread under 1 detached",
    run: async ({ page }) => {
      needDoc();
      const ok = await page.evaluate(
        ({ sheet, first }) => {
          const root = document.querySelector(sheet);
          const tinted = root.querySelector("p.nebula-comment-block");
          const prev = Array.from(root.querySelectorAll("p")).find((p) => (p.textContent ?? "").includes(first));
          if (!tinted || !prev) return false;
          root.focus();
          const range = document.createRange();
          range.setStart(prev, prev.childNodes.length);
          range.setEnd(tinted, tinted.childNodes.length);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          return true;
        },
        { sheet: SHEET, first: FIRST },
      );
      if (!ok) throw new Error("could not select the tinted paragraph");
      await page.keyboard.press("Backspace");
      if ((await page.locator(`${SHEET} p.nebula-comment-block`).count()) !== 0) throw new Error("the tinted paragraph is still there");
      const detached = page.locator(".nebula-comment-detached-count").first();
      await page.waitForFunction(() => (document.querySelector(".nebula-comment-detached-count")?.textContent ?? "").trim() === "1 detached", null, {
        timeout: 10000,
      });
      await saveNow(page);
      await detached.click();
      const panel = page.getByRole("region", { name: "Detached comments" });
      await panel.waitFor({ timeout: 10000 });
      if ((await panel.locator(".nebula-comment-card", { hasText: COMMENT }).count()) === 0) throw new Error("the thread is not in the Detached panel");
      return "1 detached";
    },
  },
  {
    name: "resolving the thread puts it under resolved",
    run: async ({ page }) => {
      needDoc();
      const detachedPanel = page.getByRole("region", { name: "Detached comments" });
      await detachedPanel.getByRole("button", { name: "Resolve thread" }).first().click();
      await page.waitForFunction(() => (document.querySelector(".nebula-comment-resolved-count")?.textContent ?? "").trim() === "1 resolved", null, {
        timeout: 20000,
      });
      // The panel lies over the right edge of the desk, the count line included: close it first.
      await detachedPanel.getByRole("button", { name: "Close detached comments" }).click();
      await detachedPanel.waitFor({ state: "detached", timeout: 10000 });
      await page.locator(".nebula-comment-counts .nebula-comment-resolved-count").first().click();
      const panel = page.getByRole("region", { name: "Resolved comments" });
      await panel.waitFor({ timeout: 10000 });
      if ((await panel.locator(".nebula-comment-card", { hasText: COMMENT }).count()) === 0) throw new Error("the thread is not in the Resolved panel");
      await saveNow(page);
      return "1 resolved";
    },
  },
  {
    name: "View as Tomas Varga: read-only through the company-wide level, no comment control",
    run: async ({ page }) => {
      needDoc();
      await viewAs(page, "Tomas Varga");
      try {
        await openDoc(page, false);
        if ((await page.locator(".nebula-comment-float").count()) !== 0) throw new Error("Tomas has the Comment button");
        if ((await page.getByRole("form", { name: "New comment" }).count()) !== 0) throw new Error("Tomas has the comment composer");
        if (await page.getByRole("button", { name: "Comment on selection" }).isVisible().catch(() => false)) throw new Error("Tomas has Comment on selection");
      } finally {
        await returnToSelf(page);
      }
      return "read-only, no comment control";
    },
  },
  {
    name: "View as Priya Raman: she sees this document and no other",
    run: async ({ page }) => {
      needDoc();
      await viewAs(page, "Priya Raman");
      let ids = [];
      try {
        await get(page, "/shared/");
        const rows = await page.locator("tr[data-doc-id]").evaluateAll((trs) => trs.map((r) => ({ id: Number(r.getAttribute("data-doc-id")), title: r.getAttribute("data-title") ?? "" })));
        ids = rows.map((r) => r.id);
        // Besides this document she may see only what the demo data shares with her by name (the operating plan),
        // once Load demo data has run (phase1 runs it).
        const others = rows.filter((r) => r.id !== state.doc && r.title !== DEMO_SHARED_WITH_PRIYA);
        if (!ids.includes(state.doc) || others.length > 0) throw new Error(`/shared/ lists ${JSON.stringify(rows)}`);
        await openDoc(page, false);
      } finally {
        await returnToSelf(page);
      }
      return `only ${state.doc}`;
    },
  },
  {
    name: "general access No access: Tomas Varga gets the 404 page",
    run: async ({ page }) => {
      needDoc();
      await returnToSelf(page);
      await setGeneralAccess(page, "none");
      await viewAs(page, "Tomas Varga");
      try {
        if (!(await is404(page, `/d/${state.doc}/`))) throw new Error("Tomas still opens the document");
      } finally {
        await returnToSelf(page);
      }
      return "404";
    },
  },
  {
    name: "/admin/ shows the counts and the recovery list (read only)",
    run: async ({ page }) => {
      await returnToSelf(page);
      await get(page, "/admin/");
      const counts = page.locator('section[aria-label="Counts"]').first();
      if ((await counts.count()) === 0) throw new Error("no Counts section");
      const blocks = await counts.locator(".count-block").count();
      if (blocks < 4) throw new Error(`${blocks} count blocks`);
      const recovery = page.locator('section[aria-label="Document recovery"]').first();
      if ((await recovery.count()) === 0) throw new Error("no Document recovery section");
      const rows = await recovery.locator("li.recovery-row").count();
      return `${blocks} counts, ${rows} recovery rows`;
    },
  },
  {
    name: "View as Dev Okafor: /d/<id>/share/ is the 404 page",
    run: async ({ page }) => {
      needDoc();
      await viewAs(page, "Dev Okafor");
      try {
        if (!(await is404(page, `/d/${state.doc}/share/`))) throw new Error("Dev Okafor sees the share page");
      } finally {
        await returnToSelf(page);
      }
      return "404";
    },
  },
  {
    name: "tidy: remove the grants, trash the document, return to the home account",
    run: async ({ page }) => {
      await returnToSelf(page);
      if (!state.doc) return "nothing to tidy";
      const removed = [];
      if (state.shared) {
        for (const name of ["Dev Okafor", "Priya Raman"]) {
          await get(page, `/d/${state.doc}/share/`);
          const form = page.locator(`form:has(button[aria-label="Remove ${name}"])`).first();
          if ((await form.count()) === 0) continue;
          await submit(page, `form:has(button[aria-label="Remove ${name}"])`);
          removed.push(name);
        }
        await get(page, `/d/${state.doc}/share/`);
        for (const name of ["Dev Okafor", "Priya Raman"]) {
          if ((await page.locator(`button[aria-label="Remove ${name}"]`).count()) !== 0) throw new Error(`${name} still has access`);
        }
      }
      await get(page, `/folder/${state.sandbox}/`);
      const row = page.locator(`tr[data-doc-id="${state.doc}"]`).first();
      if ((await row.count()) > 0) {
        await row.locator("details > summary").first().click();
        await submit(page, `tr[data-doc-id="${state.doc}"] form:has(button:text-is('Move to trash'))`);
      }
      await get(page, `/folder/${state.sandbox}/`);
      if ((await page.locator(`tr[data-doc-id="${state.doc}"]`).count()) !== 0) throw new Error("the document is still in the sandbox");
      await returnToSelf(page);
      return `removed ${removed.join(", ") || "no grants"}; trashed ${state.doc}`;
    },
  },
];
