// Shared headless-browser helpers for the flight's tools (walks, seed, smoke, capture).
// The session is minted by tools/session.mjs; its handoff link never passes through here.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STATE = ".flight/state.json";

/** Form posts made through submit(), with timestamps (for the rate-limit tuning task). */
export const posts = [];

function baseUrl() {
  const link = JSON.parse(readFileSync(".spacefast/space.json", "utf8"));
  return `https://${link.space}.space.fast`;
}

function mintSession() {
  const run = spawnSync("node", ["tools/session.mjs"], { encoding: "utf8" });
  return run.status;
}

/** A Chromium context on the saved session, or null when no session can be had (exit 4 twice). */
export async function openSession({ viewport } = {}) {
  if (!existsSync(".spacefast/space.json")) return null;
  let status = mintSession();
  if (status === 4) status = mintSession();
  if (status !== 0 || !existsSync(STATE)) return null;
  const browser = await chromium.launch();
  const options = { storageState: STATE };
  if (viewport) {
    options.viewport = { width: viewport.width, height: viewport.height };
    if (viewport.deviceScaleFactor) options.deviceScaleFactor = viewport.deviceScaleFactor;
  }
  const context = await browser.newContext(options);
  const page = await context.newPage();
  return { browser, context, page, base: baseUrl() };
}

/** Open a path and report what the page is. */
export async function get(page, path) {
  const base = baseUrl();
  const response = await page.goto(base + path);
  const status = response ? response.status() : 0;
  const h1Count = await page.locator("h1").count();
  const title = await page.title();
  const shell = page.locator("[data-member-status]").first();
  let memberStatus = "none";
  let actingAs = null;
  if ((await shell.count()) > 0) {
    memberStatus = (await shell.getAttribute("data-member-status")) || "none";
    actingAs = (await shell.getAttribute("data-acting-as")) || null;
  }
  return { status, h1Count, title, memberStatus, actingAs };
}

/**
 * Click a form's submit button and wait until its post has landed. A hydrated form posts with fetch while the
 * page stays "load"ed; without hydration the post answers 303 to the same page with ?_flash=. Wait for both.
 */
export async function clickAndSettle(page, button) {
  const answered = page
    .waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/spacepress/v1/actions/"), { timeout: 20000 })
    .catch(() => null);
  await button.click();
  const response = await answered;
  if (response && response.status() >= 300 && response.status() < 400) {
    await page.waitForURL(/[?&]_flash=/, { timeout: 20000 }).catch(() => null);
  }
  await page.waitForLoadState("load");
}

/** Submit a form and wait for the page to come back; counts the post. */
export async function submit(page, formSelector) {
  const form = page.locator(formSelector).first();
  const button = form.locator('button[type="submit"], button:not([type])').first();
  posts.push({ at: Date.now(), form: formSelector });
  await clickAndSettle(page, button);
}

/** Leave "View as" if it is on. */
export async function returnToSelf(page) {
  await get(page, "/");
  const button = page.getByRole("button", { name: "Return to your account" });
  if ((await button.count()) > 0) {
    posts.push({ at: Date.now(), form: "returnToSelf" });
    await clickAndSettle(page, button.first());
  }
}

/** View as a demo persona through its button on /admin, starting from the home account. */
export async function viewAs(page, displayName) {
  await returnToSelf(page);
  await get(page, "/admin/");
  const button = page.getByRole("button", { name: `View as ${displayName}` });
  if ((await button.count()) === 0) throw new Error(`no "View as" button for ${displayName}`);
  posts.push({ at: Date.now(), form: "viewAs" });
  await clickAndSettle(page, button.first());
  const after = await get(page, "/");
  if (after.actingAs !== displayName) throw new Error(`still not viewing as ${displayName}`);
}

/** First-run setup, once. Saves stills of /setup before and after for the film. Does nothing when an organization exists. */
export async function completeSetup(page, { orgName, displayName, stillsDir }) {
  const before = await get(page, "/setup/");
  // The 404 page may answer 200 on the live runtime: no setup form means already set up.
  if (before.status === 404 || (await page.locator("#orgName").count()) === 0) return { done: false, reason: "already set up" };
  if (stillsDir) {
    mkdirSync(stillsDir, { recursive: true });
    await page.screenshot({ path: join(stillsDir, "setup-before.png"), fullPage: true });
  }
  await page.fill("#orgName", orgName);
  await page.fill("#displayName", displayName);
  await submit(page, 'form:has(#orgName)');
  if (stillsDir) await page.screenshot({ path: join(stillsDir, "setup-after.png"), fullPage: true });
  return { done: true };
}
