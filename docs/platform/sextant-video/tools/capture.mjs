// Captures every "capture" shot in video/shots.json from the live Space (SPEC 6.8 "Capture"), performing the story for
// real in the order the shots are listed: Maya saves and submits her reflection, Renee reads, reacts and comments, Ines
// approves the pending member and closes one key result at 0.7. It never closes a cycle and records no video.
//
// For each shot: assets/captures/<shot>.png (the full page at capture.viewport's device scale factor) and <shot>.json
// (page size and the box of every named target, in CSS pixels of the page); a shot with "closeUp" also writes
// <shot>.closeup.png of that element alone at device scale factor 3. Then assets/captures/manifest.json with
// "source": "live", and video/capture-report.json (tracked: ids, image sizes, target counts, source).
//
// Re-runnable: a step whose result already exists (a submitted reflection, a closed key result, an approved member,
// a reaction already given) is skipped and the existing state is captured. That after-state is not the story's: run it
// once, on a fresh seed (tools/seed.mjs --fresh), and do not open the Checkout team page as Renee before it does, because
// the team page records her reads and the "New" tags of chapter 7 do not come back. A re-run after a submit shows the
// submitted composer (no "Save draft", no success banner) in every chapter 4 shot.
// A missing target fails the run with the shot's id and one saved still (<shot>.fail.png).
// Usage: node video/tools/capture.mjs                         exit 0 done, 1 failed, 4 no session
//        node video/tools/capture.mjs --static [--out <dir>]  the rebuilt fallback (video/static/): the same files
//                                                             from sp/app/app.css, video/static/pages.mjs and the
//                                                             fixtures, with "source": "rebuilt" in the manifest
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const videoDir = resolve(here, "..");
const repo = resolve(videoDir, "..");
const outDir = join(videoDir, "assets", "captures");
const STATE = join(repo, ".flight", "state.json");

const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const shotsFile = JSON.parse(readFileSync(join(videoDir, "shots.json"), "utf8"));
const shots = shotsFile.shots.filter((s) => s.kind === "capture");
const viewport = film.capture.viewport;
const CLOSE_UP_SCALE = 3;
// The live pages keep an analytics beacon open, so "networkidle" may never come: wait for it only briefly.
const IDLE_MS = 2500;

if (process.argv.includes("--static")) {
  const outAt = process.argv.indexOf("--out");
  const target = outAt >= 0 && process.argv[outAt + 1] ? resolve(process.argv[outAt + 1]) : outDir;
  const { captureStatic } = await import("../static/render.mjs");
  const result = await captureStatic({ shots, viewport, closeUpScale: CLOSE_UP_SCALE, outDir: target, videoDir, repo });
  if (result.ok && target === outDir) {
    writeFileSync(join(videoDir, "capture-report.json"), JSON.stringify({ source: "rebuilt", shots: result.report }, null, 2) + "\n");
  }
  console.log(result.ok ? `capture: ${result.report.length} shots, source rebuilt, into ${target}` : "capture: failed");
  process.exit(result.ok ? 0 : 1);
}

function session() {
  for (let attempt = 0; attempt < 2; attempt++) {
    const run = spawnSync("node", ["tools/session.mjs"], { cwd: repo, encoding: "utf8" });
    if (run.status === 0 && existsSync(STATE)) return true;
  }
  return false;
}

function baseUrl() {
  const link = JSON.parse(readFileSync(join(repo, ".spacefast", "space.json"), "utf8"));
  return `https://${link.space}.space.fast`;
}

if (!session()) {
  console.log("Session: UNAVAILABLE (human)");
  process.exit(4);
}
const BASE = baseUrl();
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  storageState: STATE,
  viewport: { width: viewport.width, height: viewport.height },
  deviceScaleFactor: viewport.deviceScaleFactor,
});
const page = await context.newPage();
const closeContext = await browser.newContext({ storageState: STATE, viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: CLOSE_UP_SCALE });
const closePage = await closeContext.newPage();

/**
 * Click a form's submit button and wait until its post has landed (as tools/lib/browser.mjs clickAndSettle): a hydrated
 * form posts with fetch while the page stays "load"ed, so waiting for "load" alone races the post.
 */
async function settle(p, button) {
  const answered = p
    .waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/spacepress/v1/actions/"), { timeout: 20000 })
    .catch(() => null);
  await button.click();
  const response = await answered;
  if (response && response.status() >= 300 && response.status() < 400) {
    await p.waitForURL(/[?&]_flash=/, { timeout: 20000 }).catch(() => null);
  }
  await p.waitForLoadState("load");
  await p.waitForLoadState("networkidle", { timeout: IDLE_MS }).catch(() => {});
}

async function go(p, path) {
  const response = await p.goto(BASE + path);
  await p.waitForLoadState("load");
  await p.waitForLoadState("networkidle", { timeout: IDLE_MS }).catch(() => {});
  return response ? response.status() : 0;
}

async function actingAs(p) {
  const el = p.locator("[data-member-status]").first();
  if ((await el.count()) === 0) return null;
  return (await el.getAttribute("data-acting-as")) || null;
}

async function returnToSelf(p) {
  await go(p, "/");
  const button = p.getByRole("button", { name: "Return to your account" });
  if ((await button.count()) > 0) {
    await settle(p, button.first());
  }
}

/** Be `persona` (a demo member's display name) through "View as", or the home account when null. */
async function become(p, persona) {
  if (!p.url().startsWith(BASE)) await go(p, "/");
  const now = await actingAs(p);
  if (now === persona) return;
  await returnToSelf(p);
  if (persona === null) return;
  await go(p, "/admin/");
  const button = p.getByRole("button", { name: `View as ${persona}` });
  if ((await button.count()) === 0) throw new Error(`no "View as ${persona}" button on /admin/`);
  await settle(p, button.first());
  await go(p, "/");
  if ((await actingAs(p)) !== persona) throw new Error(`still not viewing as ${persona}`);
}

// ---------------------------------------------------------------------------
// Placeholders in shot paths, resolved once from the live pages

const resolved = {};

async function linkHref(p, path, name) {
  await go(p, path);
  const link = p.getByRole("link", { name, exact: true });
  if ((await link.count()) === 0) return null;
  return await link.first().getAttribute("href");
}

async function placeholder(key) {
  if (resolved[key]) return resolved[key];
  if (key === "{checkoutTeam}") {
    await become(page, null);
    const href = await linkHref(page, "/admin/", "Manage Checkout");
    const m = href && href.match(/\/teams\/(\d+)\//);
    if (!m) throw new Error('no "Manage Checkout" link on /admin/');
    resolved[key] = `/teams/${m[1]}/`;
  } else if (key === "{oneTap}" || key === "{closeKr}") {
    const title = key === "{oneTap}" ? "One-tap reorder live for 100% of accounts" : "Saved carts migrated with zero lost carts";
    const href = await linkHref(page, "/goals/view/table/all/current/", title);
    if (!href) throw new Error(`no link to "${title}" in the goals table`);
    resolved[key] = href;
  } else if (key === "{composer}") {
    const team = await placeholder("{checkoutTeam}");
    const unitId = team.match(/\/teams\/(\d+)\//)[1];
    await become(page, "Maya Okafor");
    await go(page, "/reflection/");
    const path = new URL(page.url()).pathname;
    if (path.startsWith(`/reflection/${unitId}/`)) resolved[key] = path;
    else {
      const link = page.locator(`a[href^="/reflection/${unitId}/"]`);
      if ((await link.count()) === 0) throw new Error("no Checkout reflection on /reflection/ for Maya");
      resolved[key] = await link.first().getAttribute("href");
    }
  } else throw new Error(`unknown placeholder ${key}`);
  return resolved[key];
}

async function pathOf(shot) {
  let path = shot.path;
  const m = path.match(/\{[a-zA-Z]+\}/g) || [];
  for (const key of m) {
    const value = await placeholder(key);
    path = path.replace(key, value);
  }
  return path;
}

// ---------------------------------------------------------------------------
// Steps

async function submitted(p) {
  // The composer of a submitted reflection says so in its header; a draft offers "Save draft".
  return (await p.locator('button[name="intent"][value="draft"]').count()) === 0;
}

async function closed(p) {
  return (await p.locator("section.closed-card").count()) > 0;
}

async function runStep(p, shot, step) {
  if (step.unlessSubmitted && (await submitted(p))) return "skipped (already submitted)";
  if ((step.unlessClosed || shot.unlessClosed) && (await closed(p))) return "skipped (already closed)";
  if (step.do === "comment") {
    const card = p.locator("article.reflection-card", { has: p.locator(`a:text-is("${step.card}")`) }).first();
    if ((await card.locator(".comment-body", { hasText: step.value }).count()) > 0) return "skipped (comment exists)";
    await card.locator('form.comment-form input[name="body"]').fill(step.value);
    await settle(p, card.locator('form.comment-form button[type="submit"]').first());
    return "commented";
  }
  const el = p.locator(step.selector).first();
  if ((await el.count()) === 0) {
    if (step.optional) return "skipped (not present)";
    throw new Error(`step ${step.do}: no element for ${step.selector}`);
  }
  if (step.do === "click") {
    if (step.waitForLoad) await settle(p, el);
    else {
      await el.click();
      await p.waitForLoadState("load");
      await p.waitForLoadState("networkidle", { timeout: IDLE_MS }).catch(() => {});
    }
  } else if (step.do === "check") await el.check();
  else if (step.do === "fill") await el.fill(step.value);
  else if (step.do === "select") await el.selectOption(step.value);
  else throw new Error(`unknown step ${step.do}`);
  return step.do;
}

// ---------------------------------------------------------------------------
// Capture

async function boxes(p, targets) {
  const out = {};
  for (const [name, selector] of Object.entries(targets)) {
    const el = p.locator(selector).first();
    if ((await el.count()) === 0) return { missing: name, selector };
    await el.scrollIntoViewIfNeeded().catch(() => {});
    const box = await el.evaluate((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
    });
    out[name] = { selector, x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
  }
  await p.evaluate(() => window.scrollTo(0, 0));
  return { boxes: out };
}

const report = [];
let failed = false;
let lastPath = null;
let lastPersona = undefined;

for (const shot of shots) {
  try {
    const path = await pathOf(shot);
    const persona = shot.persona === "Space owner" ? null : shot.persona;
    const samePage = lastPath === path && lastPersona === persona;
    await become(page, persona);
    // Consecutive shots of one page keep its unsaved form state (the composer is filled across several shots).
    if (!samePage || new URL(page.url()).pathname !== path) {
      const status = await go(page, path);
      if (status !== 200) throw new Error(`${path} answered ${status}`);
    }
    lastPath = path;
    lastPersona = persona;
    const done = [];
    for (const step of shot.steps || []) done.push(await runStep(page, shot, step));
    // A step that posts reloads the page: capture the state the post produced, on the same path.
    const measured = await boxes(page, shot.targets || {});
    if (measured.missing) {
      await page.screenshot({ path: join(outDir, `${shot.id}.fail.png`), fullPage: true });
      throw new Error(`target "${measured.missing}" (${measured.selector}) is missing`);
    }
    const size = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }));
    await page.screenshot({ path: join(outDir, `${shot.id}.png`), fullPage: true });
    const record = {
      id: shot.id,
      persona: shot.persona,
      path,
      deviceScaleFactor: viewport.deviceScaleFactor,
      page: size,
      image: { width: size.width * viewport.deviceScaleFactor, height: size.height * viewport.deviceScaleFactor },
      targets: measured.boxes,
      steps: done,
    };
    if (shot.closeUp) {
      await become(closePage, shot.persona === "Space owner" ? null : shot.persona);
      await go(closePage, path);
      const el = closePage.locator(shot.closeUp).first();
      if ((await el.count()) === 0) throw new Error(`close-up ${shot.closeUp} is missing`);
      // Show the same choice the main page made, when it was a radio that did not post.
      for (const step of shot.steps || []) if (step.do === "check" && !(await submitted(closePage))) await closePage.locator(step.selector).first().check();
      await el.screenshot({ path: join(outDir, `${shot.id}.closeup.png`) });
      const b = await el.boundingBox();
      record.closeUp = { selector: shot.closeUp, deviceScaleFactor: CLOSE_UP_SCALE, width: Math.round(b.width), height: Math.round(b.height) };
    }
    writeFileSync(join(outDir, `${shot.id}.json`), JSON.stringify(record, null, 2) + "\n");
    report.push({ id: shot.id, image: record.image, targets: Object.keys(record.targets).length, closeUp: Boolean(record.closeUp), source: "live" });
    console.log(`ok   ${shot.id} ${path} ${Object.keys(record.targets).length} targets${done.length ? " · " + done.join(", ") : ""}`);
  } catch (error) {
    failed = true;
    console.log(`FAIL ${shot.id} - ${String(error && error.message ? error.message : error).slice(0, 200)}`);
    break;
  }
}

await returnToSelf(page).catch(() => {});
await browser.close();

if (!failed) {
  writeFileSync(join(outDir, "manifest.json"), JSON.stringify({ source: "live", viewport, shots: report.map((r) => r.id) }, null, 2) + "\n");
  writeFileSync(join(videoDir, "capture-report.json"), JSON.stringify({ source: "live", shots: report }, null, 2) + "\n");
}
console.log(failed ? "capture: failed" : `capture: ${report.length} shots, source live`);
process.exit(failed ? 1 : 0);
