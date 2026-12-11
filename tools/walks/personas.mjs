// The persona walk (docs/SPEC.md 6.8 "Persona walk"): through "View as", what each demo persona can reach and which
// controls they get on the operating plan, compared with the capability table of docs/TDD.md section 8 and the access
// of SPEC 6.7. It only looks: it never edits, shares, restores or comments on a demo document, and it returns to the
// home account after each persona. Writes docs/persona-walk.md (contradictions first) and fails when there is one.
// Opening the plan as an editor takes the editing lock for that moment, as any visit does; leaving releases it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { get, returnToSelf, viewAs } from "../lib/browser.mjs";

export const viewport = { width: 1800, height: 1000 };

const PLAN = "Q1 2027 operating plan";

// The checks, in the order of the report.
const CHECKS = [
  ["home", "/home/ answers"],
  ["shared", "/shared/ answers"],
  ["admin", "/admin/ answers"],
  ["editor", "the plan's editor answers"],
  ["setup", "the plan's setup page answers"],
  ["share", "the plan's share page answers"],
  ["history", "the plan's history page answers"],
  ["toolbar", "formatting toolbar"],
  ["comment", "Comment"],
  ["reply", "a reply box on a thread"],
  ["resolve", "Resolve on another person's thread"],
  ["historyLink", "History link"],
  ["shareLink", "Share link"],
  ["setupFields", "Page setup fields enabled"],
  ["word", "Download Word file"],
  ["print", "Print"],
  ["takeOver", "Take over"],
  ["trash", "Move to trash on the library row"],
];

// Expected, from the capability table (owner, editor, commenter, viewer) and SPEC 6.7's access on the plan:
// Maya owns it; Ines has editor; Dev commenter by name; Renee commenter through the 2027 folder; Priya, a guest,
// viewer by name; Tomas viewer through the company-wide level. Only Maya is an admin. "Take over" appears only while
// someone else holds the lock, and nobody does during the walk, so it is expected nowhere.
const Y = true;
const N = false;
const EXPECTED = {
  "Maya Lindqvist": { home: Y, shared: Y, admin: Y, editor: Y, setup: Y, share: Y, history: Y, toolbar: Y, comment: Y, reply: Y, resolve: Y, historyLink: Y, shareLink: Y, setupFields: Y, word: Y, print: Y, takeOver: N, trash: Y },
  "Ines Halloran": { home: Y, shared: Y, admin: N, editor: Y, setup: Y, share: N, history: Y, toolbar: Y, comment: Y, reply: Y, resolve: Y, historyLink: Y, shareLink: N, setupFields: Y, word: Y, print: Y, takeOver: N, trash: N },
  "Dev Okafor": { home: Y, shared: Y, admin: N, editor: Y, setup: Y, share: N, history: N, toolbar: N, comment: Y, reply: Y, resolve: N, historyLink: N, shareLink: N, setupFields: N, word: Y, print: Y, takeOver: N, trash: N },
  "Renee Marsh": { home: Y, shared: Y, admin: N, editor: Y, setup: Y, share: N, history: N, toolbar: N, comment: Y, reply: Y, resolve: N, historyLink: N, shareLink: N, setupFields: N, word: Y, print: Y, takeOver: N, trash: N },
  "Priya Raman": { home: Y, shared: Y, admin: N, editor: Y, setup: Y, share: N, history: N, toolbar: N, comment: N, reply: N, resolve: N, historyLink: N, shareLink: N, setupFields: N, word: Y, print: Y, takeOver: N, trash: N },
  "Tomas Varga": { home: Y, shared: Y, admin: N, editor: Y, setup: Y, share: N, history: N, toolbar: N, comment: N, reply: N, resolve: N, historyLink: N, shareLink: N, setupFields: N, word: Y, print: Y, takeOver: N, trash: N },
};

function planId() {
  if (!existsSync(".flight/seed.json")) throw new Error("no .flight/seed.json: run npm run space:seed first");
  return JSON.parse(readFileSync(".flight/seed.json", "utf8")).planId;
}

async function answers(page, path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 200 && heading !== "Page not found";
}

async function waitEditor(page) {
  await page.waitForFunction(() => {
    const root = document.getElementById("nebula-root");
    return root !== null && (root.dataset.nebulaLoaded === "1" || root.dataset.nebulaLoaded === "error");
  }, null, { timeout: 60000 });
}

// The thread a persona did not write: Dev Okafor's, or Renee Marsh's for Dev himself.
function otherThread(persona) {
  return persona === "Dev Okafor" ? "Comment from Renee Marsh" : "Comment from Dev Okafor";
}

async function observe(page, persona, id) {
  const seen = {};
  const plan = `/d/${id}/`;
  seen.home = await answers(page, "/home/");
  seen.shared = await answers(page, "/shared/");
  seen.admin = await answers(page, "/admin/");
  seen.setup = await answers(page, plan + "setup/");
  if (seen.setup) {
    await waitEditor(page);
    const panel = page.getByRole("complementary", { name: "Page setup" });
    seen.setupFields = (await panel.getByLabel("Left", { exact: true }).isEnabled().catch(() => false)) === true;
    seen.word = (await panel.getByRole("button", { name: "Download Word file (.docx)" }).count()) > 0;
    seen.print = (await panel.getByRole("button", { name: "Print or save as PDF" }).count()) > 0;
  }
  seen.share = await answers(page, plan + "share/");
  seen.history = await answers(page, plan + "history/");
  seen.editor = await answers(page, plan);
  if (seen.editor) {
    await waitEditor(page);
    await page.waitForTimeout(1000);
    seen.toolbar = await page.getByRole("button", { name: "Bold" }).isVisible().catch(() => false);
    seen.comment = (await page.locator(".nebula-comment-float").count()) > 0;
    seen.historyLink = (await page.getByRole("link", { name: "History", exact: true }).count()) > 0;
    seen.shareLink = (await page.getByRole("link", { name: "Share", exact: true }).count()) > 0;
    seen.takeOver = (await page.getByRole("button", { name: "Take over" }).count()) > 0;
    const target = page.locator(`.nebula-comment-cards .nebula-comment-card[aria-label="${otherThread(persona)}"]`).first();
    if ((await target.count()) > 0) {
      await target.click();
      await page.waitForTimeout(300);
      const selected = page.locator(".nebula-comment-card.nebula-comment-card-selected").first();
      seen.reply = (await selected.locator(".nebula-card-reply-input").count()) > 0;
      seen.resolve = (await selected.getByRole("button", { name: "Resolve thread" }).count()) > 0;
    } else {
      seen.reply = false;
      seen.resolve = false;
    }
  }
  // The plan's row in the library: Move to trash appears only for who may trash it.
  seen.trash = false;
  for (const path of ["/home/", "/shared/"]) {
    await get(page, path);
    const row = page.locator(`tr[data-title="${PLAN}"]`).first();
    if ((await row.count()) === 0) continue;
    seen.trash = (await row.locator("button", { hasText: "Move to trash" }).count()) > 0;
    break;
  }
  return seen;
}

function yn(v) {
  if (v === undefined) return "not seen";
  return v ? "yes" : "no";
}

const results = {};

function report() {
  const contradictions = [];
  for (const [persona, expected] of Object.entries(EXPECTED)) {
    const seen = results[persona];
    for (const [key, label] of CHECKS) {
      if (seen === undefined || seen.error) continue;
      if (seen[key] !== expected[key]) contradictions.push(`- ${persona}: ${label}: expected ${yn(expected[key])}, observed ${yn(seen[key])}`);
    }
  }
  const lines = ["# Persona walk", "", "Generated by `node tools/walk.mjs personas` on the live Space: what each demo persona can reach and which controls they get on \"Q1 2027 operating plan\", against the capability table of docs/TDD.md section 8 and the access of SPEC 6.7. Cells read expected / observed.", "", "## Contradictions", ""];
  const failed = Object.entries(results).filter(([, s]) => s.error);
  if (contradictions.length === 0 && failed.length === 0) lines.push("None.");
  for (const c of contradictions) lines.push(c);
  for (const [persona, s] of failed) lines.push(`- ${persona}: the walk could not finish: ${s.error}`);
  lines.push("", "## Table", "");
  const personas = Object.keys(EXPECTED);
  lines.push(`| Capability | ${personas.join(" | ")} |`);
  lines.push(`|---|${personas.map(() => "---").join("|")}|`);
  for (const [key, label] of CHECKS) {
    const cells = personas.map((p) => {
      const e = yn(EXPECTED[p][key]);
      const s = results[p] && !results[p].error ? yn(results[p][key]) : "not seen";
      return e === s ? e : `**${e} / ${s}**`;
    });
    lines.push(`| ${label} | ${cells.join(" | ")} |`);
  }
  lines.push("", "\"Take over\" shows only while another person holds the editing lock; nobody held it during the walk, so it is expected nowhere. Opening the plan as an editor took the lock for that visit and leaving released it.", "");
  writeFileSync("docs/persona-walk.md", lines.join("\n"));
  return contradictions.length + failed.length;
}

export const steps = [
  ...Object.keys(EXPECTED).map((persona) => ({
    name: `View as ${persona}`,
    run: async ({ page }) => {
      const id = planId();
      await viewAs(page, persona);
      try {
        results[persona] = await observe(page, persona, id);
      } catch (error) {
        results[persona] = { error: error && error.message ? error.message : String(error) };
        throw error;
      } finally {
        await returnToSelf(page);
      }
      const wrong = CHECKS.filter(([key]) => results[persona][key] !== EXPECTED[persona][key]).map(([, label]) => label);
      if (wrong.length > 0) throw new Error(`differs from the table: ${wrong.join("; ")}`);
      return "matches the table";
    },
  })),
  {
    name: "write docs/persona-walk.md",
    run: async ({ page }) => {
      await returnToSelf(page);
      const n = report();
      if (n > 0) throw new Error(`${n} contradiction(s), listed in docs/persona-walk.md`);
      return "no contradiction";
    },
  },
];

// Every persona is walked even when one differs, so the report is whole.
export const stopOnFailure = false;
