// Seeds the live Space (docs/SPEC.md 6.8 "Seeding", 6.7 "Loading"): first-run setup when it has not happened, then
// "Load demo data" until it reads loaded (at most 5 presses), then once more to show it is idempotent. Writes the
// counts and the ids the smoke check and the capture need to .flight/seed.json (git-ignored). Never approves anyone
// and never touches the recovery documents. One line per step; exit 4 without a session, 1 on any failure.
import { mkdirSync, writeFileSync } from "node:fs";
import { get, openSession, returnToSelf, submit, viewAs } from "./lib/browser.mjs";
import { completeSetup } from "./lib/setup.mjs";

const PLAN = "Q1 2027 operating plan";
const LETTER = "Warehouse lease renewal letter";
const MAYA = "Maya Lindqvist";
const MAX_PRESSES = 5;

function line(ok, step, detail) {
  console.log(`${ok ? "ok  " : "FAIL"} ${step}${detail ? ` - ${detail}` : ""}`);
}

async function demoStatus(page) {
  return ((await page.locator("#demo-status").textContent()) ?? "").trim();
}

// People and documents as the admin page's Counts section shows them.
async function counts(page) {
  return await page.locator('section[aria-label="Counts"] .count-block').evaluateAll((blocks) => {
    const out = {};
    for (const b of blocks) {
      const label = (b.querySelector(".muted")?.textContent ?? "").trim();
      const value = Number((b.querySelector(".count-value")?.textContent ?? "").replace(/[^0-9]/g, ""));
      if (label === "People") out.people = value;
      if (label === "Documents") out.documents = value;
    }
    return out;
  });
}

async function idOf(page, path, title) {
  await get(page, path);
  const row = page.locator(`tr[data-title="${title}"]`).first();
  if ((await row.count()) === 0) return 0;
  return Number(await row.getAttribute("data-doc-id"));
}

const session = await openSession();
if (!session) {
  console.log("Session: UNAVAILABLE (human)");
  process.exit(4);
}
const { page, browser } = session;
let failed = false;
try {
  const setup = await completeSetup(page);
  line(true, "first-run setup", setup.done ? "completed" : setup.reason);

  await returnToSelf(page);
  await get(page, "/admin/");
  let status = await demoStatus(page);
  let presses = 0;
  while (status !== "Demo data: loaded" && presses < MAX_PRESSES) {
    await submit(page, "form:has(button:text-is('Load demo data'))");
    presses += 1;
    await get(page, "/admin/");
    status = await demoStatus(page);
  }
  if (status !== "Demo data: loaded") throw new Error(`still "${status}" after ${presses} presses`);
  line(true, "load demo data", `${presses} presses, ${status}`);

  const first = await counts(page);
  await submit(page, "form:has(button:text-is('Load demo data'))");
  await get(page, "/admin/");
  const second = await counts(page);
  if (first.people !== second.people || first.documents !== second.documents) throw new Error(`counts changed: ${JSON.stringify(first)} then ${JSON.stringify(second)}`);
  line(true, "idempotent", `${second.people} people, ${second.documents} documents both times`);

  // The plan is shared with the home account as editor, so it is in Shared with me; the letter is Maya's own.
  const planId = await idOf(page, "/shared/", PLAN);
  if (!planId) throw new Error(`"${PLAN}" is not in Shared with me`);
  await viewAs(page, MAYA);
  let letterId = 0;
  try {
    letterId = await idOf(page, "/home/", LETTER);
  } finally {
    await returnToSelf(page);
  }
  if (!letterId) throw new Error(`"${LETTER}" is not on ${MAYA}'s /home/`);
  line(true, "document ids", `plan ${planId}, letter ${letterId}`);

  mkdirSync(".flight", { recursive: true });
  writeFileSync(".flight/seed.json", JSON.stringify({ planId, letterId, people: second.people, documents: second.documents }, null, 2) + "\n");
  line(true, "wrote .flight/seed.json");
} catch (error) {
  failed = true;
  line(false, "seed", error && error.message ? error.message : String(error));
  await returnToSelf(page).catch(() => undefined);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
