// Phase 1 live walk: setup, the empty library, admin, demo members and "View as" (docs/SPEC.md 6.8).
// Sandbox: never approves Wren Tolliver; always returns to the home account.
import { readFileSync } from "node:fs";
import { get, returnToSelf, submit, viewAs } from "../lib/browser.mjs";
import { completeSetup } from "../lib/setup.mjs";

const demo = JSON.parse(readFileSync("docs/fixtures/demo-org.json", "utf8"));

async function peopleCount(page) {
  await get(page, "/admin/");
  return await page.locator("tr[data-member-id]").count();
}

async function is404(page, path) {
  const r = await get(page, path);
  const heading = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return r.status === 404 || heading === "Page not found";
}

export const steps = [
  {
    name: "complete setup",
    run: async ({ page }) => {
      const r = await completeSetup(page);
      return r.done ? `set up: ${r.heading}` : r.reason;
    },
  },
  {
    name: "/home/ shows one h1",
    run: async ({ page }) => {
      await returnToSelf(page);
      const r = await get(page, "/home/");
      if (r.status !== 200) throw new Error(`status ${r.status}`);
      if (r.h1Count !== 1) throw new Error(`${r.h1Count} h1`);
      if (r.memberStatus !== "active") throw new Error(`member status ${r.memberStatus}`);
      return "Home";
    },
  },
  {
    name: "/admin/ lists the home account as Admin, Active",
    run: async ({ page }) => {
      const r = await get(page, "/admin/");
      if (r.status !== 200) throw new Error(`status ${r.status}`);
      const row = page.locator("tr[data-member-id]", { hasText: "(you)" }).first();
      if ((await row.count()) === 0) throw new Error("no (you) row");
      const role = await row.locator("select[name=orgRole]").first().inputValue();
      const status = (await row.locator(".pill").first().textContent()).trim();
      if (role !== "admin") throw new Error(`role ${role}`);
      if (status !== "Active") throw new Error(`status ${status}`);
      return "Admin, Active";
    },
  },
  {
    name: "save the join code unchanged",
    run: async ({ page }) => {
      await get(page, "/admin/");
      const before = await page.inputValue("#joinCode");
      await submit(page, "form:has(#joinCode)");
      await get(page, "/admin/");
      const after = await page.inputValue("#joinCode");
      if (before !== after) throw new Error("join code changed");
      if ((await page.locator("[role=alert]").count()) > 0) throw new Error(await page.locator("[role=alert]").first().textContent());
      return "saved";
    },
  },
  {
    name: "Load demo data twice, people count unchanged by the second",
    run: async ({ page }) => {
      await get(page, "/admin/");
      await submit(page, "form:has(button:text-is('Load demo data'))");
      const first = await peopleCount(page);
      await submit(page, "form:has(button:text-is('Load demo data'))");
      const second = await peopleCount(page);
      if (first !== second) throw new Error(`${first} then ${second}`);
      const status = (await page.locator("#demo-status").textContent()).trim();
      if (status !== "Demo data: loaded") throw new Error(status);
      for (const p of demo.people) {
        if ((await page.locator("tr[data-member-id]", { hasText: p.displayName }).count()) === 0) throw new Error(`missing ${p.displayName}`);
      }
      return `${second} people`;
    },
  },
  {
    name: "View as Dev Okafor shows the bar and /admin/ is the 404 page",
    run: async ({ page }) => {
      await viewAs(page, "Dev Okafor");
      const bar = (await page.locator(".acting-bar").first().textContent()) || "";
      if (!bar.includes("Viewing as Dev Okafor (demo)")) throw new Error("no acting bar");
      if (!(await is404(page, "/admin/"))) throw new Error("/admin/ is not the 404 page");
      return "bar shown, admin hidden";
    },
  },
  {
    name: "Return to your account removes the bar",
    run: async ({ page }) => {
      await returnToSelf(page);
      const r = await get(page, "/home/");
      if (r.actingAs) throw new Error(`still acting as ${r.actingAs}`);
      if ((await page.locator(".acting-bar").count()) > 0) throw new Error("bar still shown");
      return "home account";
    },
  },
];
