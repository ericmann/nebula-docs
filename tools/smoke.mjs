// The smoke check (docs/SPEC.md 6.8 "Smoke check"): with the session, every path of 6.3 that takes no id, and the
// operating plan's editor, setup, share and history pages, answer 200 with exactly one h1, and the editor reports 9
// pages; /admin/ as Dev Okafor and Maya's private letter as Tomas Varga are the 404 page. The ids come from
// .flight/seed.json (tools/seed.mjs). One line per path; exit 1 on the first failure, 4 without a session. "View as"
// always ends back on the home account.
import { existsSync, readFileSync } from "node:fs";
import { get, openSession, returnToSelf, viewAs } from "./lib/browser.mjs";

const PLAN_PAGES = 9;
// /d/new/ is left out: it creates a document. /setup/ and /join/ answer an active member by sending them on.
const ROUTES = ["/", "/home/", "/shared/", "/starred/", "/trash/", "/notifications/", "/admin/", "/setup/", "/join/"];

if (!existsSync(".flight/seed.json")) {
  console.log("FAIL no .flight/seed.json - run npm run space:seed first");
  process.exit(1);
}
const seed = JSON.parse(readFileSync(".flight/seed.json", "utf8"));

const session = await openSession();
if (!session) {
  console.log("Session: UNAVAILABLE (human)");
  process.exit(4);
}
const { page, browser } = session;

function pass(path, detail) {
  console.log(`ok   ${path}${detail ? ` - ${detail}` : ""}`);
}

class Failure extends Error {}

async function okPage(path) {
  const r = await get(page, path);
  const landed = new URL(page.url()).pathname;
  if (r.status !== 200) throw new Failure(`${path}: status ${r.status}`);
  if (r.h1Count !== 1) throw new Failure(`${path}: ${r.h1Count} h1`);
  return landed === path ? "" : `answered at ${landed}`;
}

async function pageCount() {
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 60000 });
  // Let the pagination settle before reading the count.
  let last = "";
  let same = 0;
  for (let i = 0; i < 80 && same < 4; i++) {
    await page.waitForTimeout(150);
    const now = (await page.locator("#nebula-root").getAttribute("data-page-count")) ?? "";
    same = now === last ? same + 1 : 0;
    last = now;
  }
  return Number(last);
}

async function is404(path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 404 || heading === "Page not found";
}

let code = 0;
try {
  await returnToSelf(page);
  for (const path of ROUTES) pass(path, await okPage(path));

  const plan = `/d/${seed.planId}/`;
  for (const sub of ["", "setup/"]) {
    const path = plan + sub;
    const note = await okPage(path);
    const pages = await pageCount();
    if (pages !== PLAN_PAGES) throw new Failure(`${path}: ${pages} pages, expected ${PLAN_PAGES}`);
    pass(path, [note, `${pages} pages`].filter(Boolean).join(", "));
  }
  pass(plan + "history/", await okPage(plan + "history/"));
  // The home account is an editor on the plan, not its owner, so its share page is the 404 page; the owner's is checked.
  if (!(await is404(plan + "share/"))) throw new Failure(`${plan}share/ is not the 404 page for the home account (an editor)`);
  await viewAs(page, "Maya Lindqvist");
  try {
    pass(plan + "share/", `${await okPage(plan + "share/")} as Maya Lindqvist, the owner; the 404 page for the home account`.trim());
  } finally {
    await returnToSelf(page);
  }

  await viewAs(page, "Dev Okafor");
  try {
    if (!(await is404("/admin/"))) throw new Failure("/admin/ is not the 404 page for Dev Okafor");
    pass("/admin/", "the 404 page as Dev Okafor");
  } finally {
    await returnToSelf(page);
  }
  await viewAs(page, "Tomas Varga");
  try {
    const letter = `/d/${seed.letterId}/`;
    if (!(await is404(letter))) throw new Failure(`${letter} is not the 404 page for Tomas Varga`);
    pass(letter, "the 404 page as Tomas Varga (Maya's private letter)");
  } finally {
    await returnToSelf(page);
  }
} catch (error) {
  code = 1;
  console.log(`FAIL ${error instanceof Failure ? error.message : error && error.message ? error.message : String(error)}`);
  await returnToSelf(page).catch(() => undefined);
} finally {
  await browser.close();
}
process.exit(code);
