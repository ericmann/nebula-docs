// Gives the flight's headless tools a signed-in browser session on the linked Space.
// It asks the Spacefast CLI for a one-use handoff link for the account the CLI is logged in as,
// exchanges it in headless Chromium, and saves the result to .flight/state.json (a Playwright storageState).
// The link is a secret: it is used here and never printed or written anywhere.
// Usage: node tools/session.mjs            mint a fresh session, save it, report
//        node tools/session.mjs --check    report on the saved session without minting
// Prints one JSON line. Exit 0 when signed in, 4 when not. The line also carries "member" ("none" | "pending" | "active")
// and "actingAs" (a demo persona's display name, or null), read from the layout's outermost element on `/`.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";

const STATE = ".flight/state.json";
const checkOnly = process.argv.includes("--check");
if (!existsSync(".spacefast/space.json")) {
  console.log(JSON.stringify({ signedIn: false, reason: "checkout is not linked to a Space" }));
  process.exit(4);
}
const link = JSON.parse(readFileSync(".spacefast/space.json", "utf8"));

function mint() {
  const run = spawnSync("sf", ["open", "--no-open", "--show-secret", "--path", "/", "--json"], { encoding: "utf8" });
  try {
    const data = JSON.parse(run.stdout).data;
    return { url: data.open.url, base: data.space.liveUrl.replace(/\/$/, "") };
  } catch {
    return null;
  }
}

async function readMember(page) {
  const el = page.locator("[data-member-status]").first();
  if ((await el.count()) === 0) return { member: "none", actingAs: null };
  const status = await el.getAttribute("data-member-status");
  const acting = await el.getAttribute("data-acting-as");
  const member = status === "pending" || status === "active" ? status : "none";
  return { member, actingAs: acting && acting.length > 0 ? acting : null };
}

const browser = await chromium.launch();
let report = { signedIn: false, reason: "no saved session", member: "none", actingAs: null };
try {
  if (checkOnly) {
    if (existsSync(STATE)) {
      const context = await browser.newContext({ storageState: STATE });
      const page = await context.newPage();
      const base = `https://${link.space}.space.fast`;
      const response = await page.goto(`${base}/`);
      report = { signedIn: response.status() !== 403, status: response.status(), base, ...(await readMember(page)) };
    }
  } else {
    const minted = mint();
    if (!minted) {
      report = { signedIn: false, reason: "the CLI could not mint a handoff link (is `sf` logged in?)", member: "none", actingAs: null };
    } else {
      const context = await browser.newContext();
      const page = await context.newPage();
      const response = await page.goto(minted.url);
      const signedIn = response.status() !== 403 && new URL(page.url()).origin === minted.base;
      let member = { member: "none", actingAs: null };
      if (signedIn) {
        mkdirSync(".flight", { recursive: true });
        await context.storageState({ path: STATE });
        await page.goto(`${minted.base}/`);
        member = await readMember(page);
      }
      report = { signedIn, status: response.status(), base: minted.base, ...member };
    }
  }
  // Phase 1 (P1-15): who the account is inside the application, read from the layout's data-visitor and
  // data-viewing-as (sp/app/layout.tsx puts them on its outermost element). Never prints a cookie or the state file.
  if (report.signedIn && existsSync(STATE)) {
    const context = await browser.newContext({ storageState: STATE });
    const page = await context.newPage();
    await page.goto(`${report.base ?? `https://${link.space}.space.fast`}/home/`);
    const el = page.locator("[data-visitor]").first();
    if ((await el.count()) > 0) {
      report.visitor = (await el.getAttribute("data-visitor")) || "unknown";
      report.viewingAs = (await el.getAttribute("data-viewing-as")) || "none";
    } else {
      report.visitor = "unknown";
      report.viewingAs = "none";
    }
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(report));
if (report.signedIn) {
  console.log(`member: ${report.visitor ?? "unknown"}`);
  console.log(`viewing-as: ${report.viewingAs ?? "none"}`);
}
process.exit(report.signedIn ? 0 : 4);
