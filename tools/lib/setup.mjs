// First-run setup through the real form (docs/SPEC.md 6.8 "Seeding"). The page can be seen only once, so the stills
// of it are taken here: video/assets/captures/setup-before.png and setup-after.png (git-ignored).
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { get, submit } from "./browser.mjs";

const STILLS = join("video", "assets", "captures");

function fixture() {
  return JSON.parse(readFileSync(join("docs", "fixtures", "demo-org.json"), "utf8"));
}

/** Completes /setup/ when `/` leads there; does nothing when an organization already exists. */
export async function completeSetup(page) {
  const landing = await get(page, "/");
  if (!new URL(page.url()).pathname.startsWith("/setup")) return { done: false, reason: "already set up", status: landing.status };
  if ((await page.locator("#orgName").count()) === 0) return { done: false, reason: "no setup form" };
  const demo = fixture();
  mkdirSync(STILLS, { recursive: true });
  await page.screenshot({ path: join(STILLS, "setup-before.png"), fullPage: true });
  await page.fill("#orgName", demo.org.name);
  const name = (await page.inputValue("#displayName")).trim();
  if (name.length === 0) await page.fill("#displayName", "Home Account");
  await page.fill("#joinCode", demo.org.joinCode);
  await submit(page, "form:has(#orgName)");
  await page.screenshot({ path: join(STILLS, "setup-after.png"), fullPage: true });
  const ready = await page.locator("h1").first().textContent();
  return { done: true, heading: ready };
}
