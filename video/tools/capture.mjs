#!/usr/bin/env node
// Captures every shot of video/shots.json from the live Space (SPEC 6.9 "Capture"). It plays the story for real,
// in the order the shots are listed:
//   - Maya writes a draft in a folder "Film";
//   - she replaces a heading in the plan;
//   - she adds Aiko Tanabe as a commenter;
//   - Dev comments and Maya replies, rewrites and resolves;
//   - a .docx is imported;
//   - the home account approves Wren Tolliver and transfers one recovery document.
//
// For each shot it writes:
//   - assets/captures/<shot>.png: the viewport, or the full page with "fullPage", at capture.viewport's scale;
//   - <shot>.json: the page size, the scroll, and the box of every named target (CSS pixels of the image);
//   - <shot>-NN.png: one still per typed word and per non-typing action ("stills"), each with its caret box;
//   - <shot>.closeup.png: the "closeUp" element alone, at device scale factor 3.
// assets/captures/manifest.json carries the source; video/capture.lock.json (tracked) holds ids, pixel sizes,
// SHA-256 and the source.
//
// A shot that writes is never taken twice. --resume starts at the first shot without its .png and .json and keeps
// the ids the capture found or made, in assets/captures/state.json. Each write step also checks whether its
// result already exists. The capture always returns to the home account.
//
// --static takes the same shot ids from the local harness (dist/harness) loaded with a fixture, writes the same
// files, and sets "source": "harness". It is the fallback when no live session can be had (SPEC 6.9).
// Usage: node video/tools/capture.mjs [--resume] [--static] [--only <id>] [--fresh-film]
//   exit 0 done, 1 a shot failed, 4 no session
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const videoDir = resolve(here, "..");
const repo = resolve(videoDir, "..");
process.chdir(repo); // tools/lib/browser.mjs reads .spacefast/ and .flight/ relative to the repository
const outDir = join(videoDir, "assets", "captures");
const statePath = join(outDir, "state.json");
const lockPath = join(videoDir, "capture.lock.json");

const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const { shots } = JSON.parse(readFileSync(join(videoDir, "shots.json"), "utf8"));
const viewport = film.capture.viewport;
const CLOSE_UP_SCALE = 3;
const SHEET = "#nebula-root .ProseMirror";
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.indexOf(name) >= 0 ? args[args.indexOf(name) + 1] : null);

// ---------------------------------------------------------------------------
// Files

function pngSize(path) {
  const b = readFileSync(path);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function done(id) {
  return existsSync(join(outDir, `${id}.png`)) && existsSync(join(outDir, `${id}.json`));
}

function loadState() {
  return existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
}

function saveState(state) {
  writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
}

/** The manifest and the tracked lock, from what is on disk for the shots taken so far. */
function writeLock(source) {
  const entries = [];
  for (const shot of shots) {
    if (!done(shot.id)) continue;
    const record = JSON.parse(readFileSync(join(outDir, `${shot.id}.json`), "utf8"));
    const files = [`${shot.id}.png`, ...(record.frames ?? []).map((f) => f.file)];
    if (record.closeUp) files.push(record.closeUp.file);
    if (record.pdfPage) files.push(record.pdfPage.file);
    entries.push({
      id: shot.id,
      files: files.map((file) => ({ file, ...pngSize(join(outDir, file)), sha256: sha256(join(outDir, file)) })),
    });
  }
  writeFileSync(join(outDir, "manifest.json"), JSON.stringify({ source, viewport, shots: entries.map((e) => e.id) }, null, 2) + "\n");
  writeFileSync(lockPath, JSON.stringify({ source, viewport, shots: entries }, null, 2) + "\n");
  return entries.length;
}

// ---------------------------------------------------------------------------
// Measuring

/** Boxes of the named targets in the coordinates of the saved image (CSS pixels; x scale for the PNG). */
async function measure(page, targets, fullPage) {
  const out = {};
  for (const [name, selector] of Object.entries(targets ?? {})) {
    const el = page.locator(selector).first();
    if ((await el.count()) === 0) return { missing: name, selector };
    const box = await el.evaluate(
      (node, full) => {
        const r = node.getBoundingClientRect();
        const dx = full ? window.scrollX : 0;
        const dy = full ? window.scrollY : 0;
        return { x: r.left + dx, y: r.top + dy, width: r.width, height: r.height };
      },
      fullPage,
    );
    out[name] = { selector, x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
  }
  return { boxes: out };
}

async function caretBox(page) {
  return await page.evaluate(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(false);
    let r = range.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      const node = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
      if (!node) return null;
      r = node.getBoundingClientRect();
    }
    return { x: Math.round(r.right), y: Math.round(r.top), width: 2, height: Math.round(r.height) };
  });
}

// ---------------------------------------------------------------------------
// The live capture

async function live() {
  const { openSession, get, clickAndSettle, viewAs, returnToSelf } = await import("../../tools/lib/browser.mjs");
  const session = await openSession({ viewport });
  if (!session) {
    console.log("Session: UNAVAILABLE (human)");
    return 4;
  }
  const { browser, context, page } = session;
  const state = loadState();
  if (!existsSync(".flight/seed.json")) throw new Error("no .flight/seed.json: the Space has not been seeded (npm run space:seed)");
  state.plan = JSON.parse(readFileSync(".flight/seed.json", "utf8")).planId;
  let acting = undefined; // unknown at first

  const settleIdle = async (p = page) => {
    await p.waitForLoadState("load");
    await p.waitForLoadState("networkidle", { timeout: 2500 }).catch(() => {});
  };

  async function become(persona) {
    if (acting === persona) return;
    if (persona === null) await returnToSelf(page);
    else await viewAs(page, persona);
    acting = persona;
  }

  async function fillPath(path) {
    let out = path;
    for (const key of path.match(/\{[A-Za-z]+\}/g) ?? []) {
      const name = key.slice(1, -1);
      if (name === "sentRev" && state.sentRev === undefined) await findSentRev();
      if (state[name] === undefined) throw new Error(`${key} is not known yet (an earlier shot makes it)`);
      out = out.replace(key, String(state[name]));
    }
    return out;
  }

  async function findSentRev() {
    await get(page, `/d/${state.plan}/history/`);
    const href = await page.locator("section[aria-label=Versions] a", { hasText: "Sent to leadership" }).first().getAttribute("href");
    const m = /\/history\/(\d+)\//.exec(href ?? "");
    if (!m) throw new Error('no "Sent to leadership" version on the plan');
    state.sentRev = Number(m[1]);
    saveState(state);
  }

  async function waitEditor(p, editable) {
    await p.waitForFunction(() => {
      const root = document.getElementById("nebula-root");
      return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
    }, null, { timeout: 60000 });
    if ((await p.locator("#nebula-root").getAttribute("data-nebula-loaded")) !== "1") throw new Error("the editor could not load the document");
    if (editable !== undefined) await p.waitForSelector(`${SHEET}[contenteditable=${editable ? "true" : "false"}]`, { timeout: 30000 });
    // A draft left by an earlier page is offered back: this capture never wants it.
    const offer = p.getByRole("dialog", { name: "Unsaved text on this device" });
    if (await offer.isVisible().catch(() => false)) await offer.getByRole("button", { name: "Discard" }).click();
    await p.waitForTimeout(600); // pagination and the margin settle after load
  }

  async function sheetText() {
    return (await page.locator(SHEET).first().textContent()) ?? "";
  }

  async function saveNow() {
    await page.locator(SHEET).first().focus();
    await page.keyboard.press("Control+s");
    await page.waitForFunction(() => /^Saved/.test((document.querySelector("[data-nebula-save-state]")?.textContent ?? "").trim()), null, { timeout: 45000 });
  }

  async function select(phrase, collapse) {
    const ok = await page.evaluate(
      ({ sheet, phrase, collapse }) => {
        const root = document.querySelector(sheet);
        if (!root) return false;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const at = (node.textContent ?? "").indexOf(phrase);
          if (at < 0) continue;
          if (root.getAttribute("contenteditable") === "true") root.focus();
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, collapse ? at : at + phrase.length);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          return true;
        }
        return false;
      },
      { sheet: SHEET, phrase, collapse },
    );
    if (!ok) throw new Error(`"${phrase}" is not in the document`);
  }

  // One still: the viewport (or full page) now, with the caret's box.
  async function still(shot, frames, label) {
    const n = String(frames.length + 1).padStart(2, "0");
    const file = `${shot.id}-${n}.png`;
    await page.waitForTimeout(120);
    await page.screenshot({ path: join(outDir, file), fullPage: Boolean(shot.fullPage) });
    frames.push({ file, label, caret: await caretBox(page) });
  }

  let lockHolderPage = null;

  async function runStep(shot, step, frames) {
    const s = step;
    if (s.skipIf && (await page.locator(s.skipIf).count()) > 0) return `skipped ${s.do}`;
    switch (s.do) {
      case "goto": {
        const r = await get(page, await fillPath(s.path));
        if (r.status !== 200) throw new Error(`${s.path} answered ${r.status}`);
        await settleIdle();
        return "goto";
      }
      case "become":
        await become(s.persona);
        return `as ${s.persona ?? "home account"}`;
      case "waitEditor":
        await waitEditor(page, s.editable);
        return "editor";
      case "waitFor":
        await page.locator(s.selector).first().waitFor({ timeout: s.timeoutMs ?? 30000 });
        return "seen";
      case "wait":
        await page.waitForTimeout(s.ms);
        return "waited";
      case "click": {
        const el = s.selector ? page.locator(s.selector).first() : page.getByRole(s.role, { name: s.name, exact: true }).first();
        if ((await el.count()) === 0) {
          if (s.optional) return "nothing to click";
          throw new Error(`nothing to click: ${s.selector ?? s.name}`);
        }
        if (s.skipIfNone && (await page.locator(s.skipIfNone).count()) === 0) return "skipped (no match)";
        await el.click();
        return "clicked";
      }
      case "press":
        await page.keyboard.press(s.key);
        return s.key;
      case "focusSheet":
        await page.locator(SHEET).first().focus();
        return "focused";
      case "fill":
        await page.locator(s.selector).first().fill(s.value);
        return "filled";
      case "select": {
        const el = page.locator(s.selector).first();
        if ((await el.count()) === 0 && s.optional) return "nothing to select";
        await el.selectOption(s.value);
        return "selected";
      }
      case "type": {
        if (s.stills) {
          const words = s.text.split(/(?<= )/);
          for (const w of words) {
            await page.keyboard.type(w, { delay: 20 });
            await still(shot, frames, w.trim());
          }
        } else await page.keyboard.type(s.text, { delay: 10 });
        return `typed ${s.text.length} characters`;
      }
      case "still":
        await still(shot, frames, "action");
        return "still";
      case "save":
        await saveNow();
        return "saved";
      case "caretEnd": {
        await page.locator(SHEET).first().focus();
        await page.evaluate((sheet) => {
          const root = document.querySelector(sheet);
          const last = root.lastElementChild;
          const range = document.createRange();
          range.selectNodeContents(last ?? root);
          range.collapse(false);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }, SHEET);
        await page.keyboard.press("End");
        return "caret at the end";
      }
      case "caretIn":
        await select(s.text, true);
        return "caret placed";
      case "caretBefore":
        await select(s.phrase, true);
        return "caret placed";
      case "selectPhrase":
        await select(s.phrase, false);
        return "selected";
      case "style":
        await page.getByRole("combobox", { name: "Paragraph style" }).first().selectOption({ label: s.label });
        await page.locator(SHEET).first().focus();
        return s.label;
      case "openMenu":
        await page.getByRole("button", { name: s.menu, exact: true }).first().click();
        await page.getByRole("menu", { name: s.menu }).waitFor({ timeout: 10000 });
        return "menu open";
      case "menu":
        await page.getByRole("button", { name: s.menu, exact: true }).first().click();
        await page.getByRole("menu", { name: s.menu }).getByText(s.item, { exact: true }).click();
        return s.item;
      case "tableDialog": {
        const dialog = page.getByRole("dialog");
        await dialog.getByLabel("Rows").fill(String(s.rows));
        await dialog.getByLabel("Columns").fill(String(s.cols));
        await dialog.getByRole("button", { name: "Insert" }).click();
        await page.locator(`${SHEET} table`).last().waitFor({ timeout: 10000 });
        return "table";
      }
      case "clickCell":
        await page.locator(`${SHEET} table`).last().locator("td, th").nth(s.index).click();
        return "in the cell";
      case "zoom":
        await page.getByRole("combobox", { name: "Zoom" }).selectOption(s.value);
        await page.waitForTimeout(800);
        return `zoom ${s.value}`;
      case "scrollTo":
        await page.locator(s.selector).first().evaluate((el, block) => el.scrollIntoView({ block, behavior: "instant" }), s.block ?? "center");
        await page.waitForTimeout(400);
        return "scrolled";
      case "outlineToPage": {
        const row = page.locator("nav[aria-label=Outline] .nebula-outline-row", { has: page.locator(`.nebula-outline-page:text-is("${s.page}")`) }).first();
        if ((await row.count()) === 0) throw new Error(`no outline row on page ${s.page}`);
        await row.click();
        return `page ${s.page}`;
      }
      case "filmFolder": {
        // Find or create Maya's folder at the top of her library.
        await get(page, "/home/");
        let link = page.locator("nav[aria-label=Main] a.rail-link", { hasText: s.name }).first();
        if ((await link.count()) === 0) {
          await page.locator("details.new-folder > summary", { hasText: "New folder" }).first().click();
          await page.locator("details.new-folder form input[name=name]").first().fill(s.name);
          await clickAndSettle(page, page.locator("details.new-folder form button[type=submit]").first());
          await get(page, "/home/");
          link = page.locator("nav[aria-label=Main] a.rail-link", { hasText: s.name }).first();
        }
        const m = /\/folder\/(\d+)\//.exec((await link.getAttribute("href")) ?? "");
        if (!m) throw new Error(`no folder ${s.name}`);
        state.filmFolder = Number(m[1]);
        saveState(state);
        return `folder ${state.filmFolder}`;
      }
      case "filmDoc": {
        if (state.filmDoc) return `document ${state.filmDoc} (kept)`;
        await get(page, `/d/new/${state.filmFolder}/`);
        const m = /\/d\/(\d+)\//.exec(page.url());
        if (!m) throw new Error("not redirected to a new document");
        state.filmDoc = Number(m[1]);
        saveState(state);
        await get(page, `/folder/${state.filmFolder}/`);
        const row = page.locator(`tr[data-doc-id="${state.filmDoc}"]`).first();
        await row.locator("details > summary").first().click();
        await row.locator("input[name=title]").fill(s.name);
        await clickAndSettle(page, row.locator("form:has(input[name=title]) button[type=submit]").first());
        return `document ${state.filmDoc}`;
      }
      case "holdLockAs": {
        // Ines opens the plan in a second page, which takes the editing lock; that page then closes with its release
        // and heartbeat blocked, so the lock stays hers until it lapses or she releases it.
        await become(s.persona);
        const other = await context.newPage();
        await other.goto(session.base + (await fillPath(s.path)));
        await waitEditor(other, true);
        // The page stays open: closing it here would release the lock from pagehide (a keepalive request no route
        // can stop). releaseLockAs closes it once the acting persona has changed, when its release is no longer hers.
        await other.route(/doc-lock-release|doc-lock-heartbeat|docLockRelease|docLockHeartbeat/, (route) => route.abort());
        lockHolderPage = other;
        return `lock held by ${s.persona}`;
      }
      case "releaseLockAs": {
        if (lockHolderPage !== null) {
          await lockHolderPage.close({ runBeforeUnload: false });
          lockHolderPage = null;
        }
        await become(s.persona);
        await get(page, await fillPath(s.path));
        await waitEditor(page, true);
        await get(page, "/home/");
        return `lock released by ${s.persona}`;
      }
      case "leaveUnsaved": {
        // Text typed in a page that closes before its save fires stays in the browser's draft buffer only.
        const writer = await context.newPage();
        await writer.goto(session.base + (await fillPath(s.path)));
        await waitEditor(writer, true);
        await writer.route(/doc-save|docSave/, (route) => route.abort());
        await writer.locator(SHEET).first().focus();
        await writer.keyboard.press("Control+End");
        await writer.keyboard.type(s.text);
        await writer.waitForTimeout(400);
        await writer.close({ runBeforeUnload: false });
        return "draft left on this device";
      }
      case "choosePerson": {
        if (s.skipIfRow && (await page.locator("table.access-table tr", { has: page.locator(`strong:text-is("${s.skipIfRow}")`) }).count()) > 0) return "already listed";
        const form = page.locator('section[aria-label="People with access"] .share-add form').first();
        const label = await form
          .locator("select[name=memberId] option")
          .evaluateAll((opts, n) => opts.map((o) => o.textContent ?? "").find((t) => t.startsWith(n + " (")) ?? null, s.name);
        if (!label) throw new Error(`${s.name} is not in the Add a person list`);
        await form.locator("select[name=memberId]").selectOption({ label });
        await form.locator("select[name=role]").selectOption(s.role);
        return `${s.name} chosen`;
      }
      case "addPerson": {
        if ((await page.locator("table.access-table tr", { has: page.locator(`strong:text-is("${s.name}")`) }).count()) > 0) return "already listed";
        await runStep(shot, { do: "choosePerson", name: s.name, role: s.role }, frames);
        await clickAndSettle(page, page.locator('section[aria-label="People with access"] .share-add form button[type=submit]').first());
        await get(page, await fillPath(shot.path));
        return `${s.name} added`;
      }
      case "comment": {
        const card = page.locator(".nebula-comment-card", { hasText: s.text });
        if ((await card.count()) > 0) return "comment exists";
        await page.locator(`${SHEET} p:has-text("${s.phrase}")`).first().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await select(s.phrase, false);
        const float = page.locator(".nebula-comment-float");
        await float.waitFor({ state: "visible", timeout: 10000 });
        await float.click();
        const composer = page.getByRole("form", { name: "New comment" });
        await composer.getByRole("textbox", { name: "Comment" }).fill(s.text);
        await composer.getByRole("button", { name: "Comment" }).click();
        await composer.waitFor({ state: "hidden", timeout: 20000 });
        await card.first().waitFor({ timeout: 20000 });
        return "commented";
      }
      case "openCard": {
        const card = page.locator(".nebula-comment-cards .nebula-comment-card", { hasText: s.text }).first();
        await card.waitFor({ state: "visible", timeout: 20000 });
        await card.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await card.click();
        await page.waitForTimeout(400);
        return "card open";
      }
      case "reply": {
        if ((await page.locator(".nebula-comment-card .nebula-card-reply", { hasText: s.text }).count()) > 0) return "reply exists";
        const box = page.getByRole("textbox", { name: `Reply to ${s.to}` }).first();
        await box.waitFor({ state: "visible", timeout: 10000 });
        await box.fill(s.text);
        await box.press("Enter");
        await page.locator(".nebula-comment-card .nebula-card-reply", { hasText: s.text }).first().waitFor({ timeout: 20000 });
        return "replied";
      }
      case "resolve": {
        const card = page.locator(".nebula-comment-cards .nebula-comment-card", { hasText: s.text }).first();
        if ((await card.count()) === 0) return "already resolved";
        await card.click();
        await card.getByRole("button", { name: "Resolve thread" }).click();
        await page.waitForFunction((t) => !Array.from(document.querySelectorAll(".nebula-comment-cards .nebula-comment-card")).some((c) => (c.textContent ?? "").includes(t)), s.text, { timeout: 20000 });
        return "resolved";
      }
      case "importDocx": {
        if (state.importDoc) {
          await get(page, `/d/${state.importDoc}/`);
          return `document ${state.importDoc} (kept)`;
        }
        const button = page.getByRole("button", { name: "Import .docx" });
        await page.waitForFunction(() => document.querySelector("button[data-import-docx]")?.disabled === false, null, { timeout: 30000 });
        const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
        const name = s.file.split("/").pop();
        await chooser.setFiles({ name, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: readFileSync(s.file) });
        await page.waitForURL(/\/d\/\d+\/$/, { timeout: 180000 });
        state.importDoc = Number(/\/d\/(\d+)\//.exec(page.url())[1]);
        saveState(state);
        return `document ${state.importDoc}`;
      }
      case "setMargin": {
        const panel = page.getByRole("complementary", { name: "Page setup" });
        await panel.waitFor({ timeout: 15000 });
        const field = panel.getByLabel(s.label, { exact: true });
        if ((await field.inputValue()) === s.value) return "margin already set";
        await field.fill(s.value);
        await field.press("Enter");
        await page.waitForTimeout(3000); // repagination, then the setup is saved
        return `${s.label} ${s.value}`;
      }
      case "printPdf": {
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
        const pdfPath = join(outDir, `${shot.id}.pdf`);
        writeFileSync(pdfPath, pdf);
        // Rasterized at the capture scale: 96 CSS pixels an inch times the device scale factor.
        const dpi = 96 * viewport.deviceScaleFactor;
        const r = spawnSync("pdftoppm", ["-png", "-r", String(dpi), "-f", "1", "-l", "1", "-singlefile", pdfPath, join(outDir, `${shot.id}.pdfpage`)]);
        if (r.status !== 0) throw new Error("pdftoppm could not rasterize the PDF (is poppler-utils installed?)");
        shot.pdfPage = { file: `${shot.id}.pdfpage.png`, dpi };
        await waitEditor(page, true);
        return "PDF page 1";
      }
      case "download": {
        const panel = page.getByRole("complementary", { name: "Page setup" });
        const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), panel.getByRole("button", { name: s.button }).click()]);
        await dl.saveAs(join(outDir, `${shot.id}.docx`));
        return `downloaded ${dl.suggestedFilename()}`;
      }
      case "approve": {
        const button = page.getByRole("button", { name: `Approve ${s.name}`, exact: true });
        if ((await button.count()) === 0) return "already approved";
        await page.locator(`select[aria-label="Approve ${s.name} as"]`).selectOption(s.as);
        await clickAndSettle(page, button.first());
        await get(page, "/admin/");
        return `${s.name} approved`;
      }
      case "transfer": {
        const row = page.locator("section[aria-label='Document recovery'] li.recovery-row", { has: page.locator(`strong:text-is("${s.title}")`) }).first();
        if ((await row.count()) === 0) return "already transferred";
        const choice = row.locator("select[name=memberId]");
        const label = await choice.locator("option").evaluateAll((opts, n) => opts.map((o) => o.textContent ?? "").find((t) => t.startsWith(n)) ?? null, s.to);
        if (!label) throw new Error(`${s.to} is not offered as a new owner`);
        await choice.selectOption({ label });
        await clickAndSettle(page, row.getByRole("button", { name: `Transfer ownership of ${s.title}` }));
        return `${s.title} to ${s.to}`;
      }
      default:
        throw new Error(`unknown step ${s.do}`);
    }
  }

  async function closeUp(shot) {
    const el = page.locator(shot.closeUp).first();
    if ((await el.count()) === 0) throw new Error(`close-up ${shot.closeUp} is missing`);
    // The same page, re-rendered at the close-up scale, so its state (selection, typed text) is kept.
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: CLOSE_UP_SCALE, mobile: false });
    await page.waitForTimeout(300);
    const file = `${shot.id}.closeup.png`;
    await el.screenshot({ path: join(outDir, file) });
    const b = await el.boundingBox();
    await cdp.send("Emulation.clearDeviceMetricsOverride");
    await cdp.detach();
    await page.waitForTimeout(300);
    return { file, selector: shot.closeUp, deviceScaleFactor: CLOSE_UP_SCALE, width: Math.round(b?.width ?? 0), height: Math.round(b?.height ?? 0) };
  }

  mkdirSync(outDir, { recursive: true });
  let failed = false;
  const only = option("--only");
  const resume = flag("--resume");
  try {
    for (const shot of shots) {
      if (only && shot.id !== only) continue;
      if (resume && done(shot.id)) continue;
      if (!resume && !only && done(shot.id) && shot.writes) {
        throw new Error(`${shot.id} writes and was already taken: use --resume to continue, never retake it`);
      }
      try {
        await become(shot.persona);
        // Open the shot's page first, unless its steps decide where to go ("navigate": false).
        if (shot.navigate !== false) {
          const path = await fillPath(shot.path);
          const r = await get(page, path);
          if (r.status !== 200) throw new Error(`${path} answered ${r.status}`);
          await settleIdle();
        }
        const frames = [];
        const report = [];
        for (const step of shot.steps) report.push(await runStep(shot, step, frames));
        await page.waitForTimeout(300);
        const measured = await measure(page, shot.targets, Boolean(shot.fullPage));
        if (measured.missing) {
          await page.screenshot({ path: join(outDir, `${shot.id}.fail.png`), fullPage: true });
          throw new Error(`target "${measured.missing}" (${measured.selector}) is missing`);
        }
        await page.screenshot({ path: join(outDir, `${shot.id}.png`), fullPage: Boolean(shot.fullPage) });
        const size = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight, pageWidth: document.documentElement.scrollWidth, pageHeight: document.documentElement.scrollHeight, scrollX: window.scrollX, scrollY: window.scrollY }));
        const record = {
          id: shot.id,
          persona: shot.persona,
          path: page.url().replace(session.base, ""),
          fullPage: Boolean(shot.fullPage),
          deviceScaleFactor: viewport.deviceScaleFactor,
          page: size,
          image: pngSize(join(outDir, `${shot.id}.png`)),
          targets: measured.boxes,
          caret: await caretBox(page),
          frames,
          steps: report,
        };
        if (shot.closeUp) record.closeUp = await closeUp(shot);
        if (shot.pdfPage) record.pdfPage = { ...shot.pdfPage, ...pngSize(join(outDir, shot.pdfPage.file)) };
        writeFileSync(join(outDir, `${shot.id}.json`), JSON.stringify(record, null, 2) + "\n");
        for (const step of shot.after ?? []) await runStep(shot, step, []);
        console.log(`ok   ${shot.id} ${record.path} ${Object.keys(record.targets).length} targets${frames.length ? `, ${frames.length} stills` : ""}${report.length ? " · " + report.join(", ") : ""}`);
      } catch (error) {
        failed = true;
        console.log(`FAIL ${shot.id} - ${String(error?.message ?? error).slice(0, 300)}`);
        break;
      }
    }
  } finally {
    await returnToSelf(page).catch(() => {});
    acting = null;
    await browser.close();
  }
  saveState(state);
  const n = writeLock("live");
  console.log(failed ? `capture: failed after ${n} shots` : `capture: ${n} shots, source live`);
  return failed ? 1 : 0;
}

// ---------------------------------------------------------------------------
// The fallback: the local harness

async function harness() {
  const built = spawnSync("node", ["tools/build-client.mjs"], { stdio: "inherit" });
  if (built.status !== 0) return 1;
  const { startServer } = await import("../../tools/harness/serve.mjs");
  const { chromium } = await import("playwright");
  const { server, url } = await startServer(0);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.deviceScaleFactor });
  const page = await context.newPage();
  mkdirSync(outDir, { recursive: true });
  let failed = false;
  try {
    for (const shot of shots) {
      // The harness has the editor only: every shot is the editor on a fixture with footnotes, headers and pages.
      await page.goto(`${url}harness/?fixture=${shot.static?.fixture ?? "footnotes"}`);
      await page.waitForFunction(() => window.nebulaHarness?.mounted === true, null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const targets = {};
      for (const [name, selector] of Object.entries(shot.targets ?? {})) {
        const el = page.locator(selector).first();
        const found = (await el.count()) > 0 ? el : page.locator(".nebula-page").first();
        const b = await found.boundingBox();
        if (b) targets[name] = { selector, x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height), stand_in: (await el.count()) === 0 };
      }
      await page.screenshot({ path: join(outDir, `${shot.id}.png`) });
      const record = { id: shot.id, persona: shot.persona, path: "harness", fullPage: false, deviceScaleFactor: viewport.deviceScaleFactor, page: { width: viewport.width, height: viewport.height, scrollX: 0, scrollY: 0 }, image: pngSize(join(outDir, `${shot.id}.png`)), targets, caret: null, frames: [], steps: [] };
      writeFileSync(join(outDir, `${shot.id}.json`), JSON.stringify(record, null, 2) + "\n");
      console.log(`ok   ${shot.id} (harness)`);
    }
  } catch (error) {
    failed = true;
    console.log(`FAIL harness - ${String(error?.message ?? error).slice(0, 300)}`);
  } finally {
    await browser.close();
    server.close();
  }
  const n = writeLock("harness");
  console.log(failed ? `capture: failed after ${n} shots` : `capture: ${n} shots, source harness`);
  return failed ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (flag("--fresh-film")) {
    // Start chapter 2 again in a new document: the old draft keeps its text, the new one is typed from the start.
    const state = loadState();
    delete state.filmDoc;
    saveState(state);
    for (const f of existsSync(outDir) ? readdirSync(outDir) : []) if (/^ch2-/.test(f)) rmSync(join(outDir, f));
  }
  const code = flag("--static") ? await harness() : await live();
  process.exit(code);
}
