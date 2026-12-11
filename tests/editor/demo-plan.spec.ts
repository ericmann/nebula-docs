import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "../../sp/lib/config";

// The generated operating plan (docs/fixtures/demo-docs/bodies.json) on the harness with the default page setup and
// the plan's header text: nine pages, headings where docs/mock/Editor.dc.html's outline puts them.
const at = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const DEMO = JSON.parse(readFileSync(at("../../docs/fixtures/demo-docs/bodies.json"), "utf8")) as Record<string, { body: unknown }>;
const SOURCE = readFileSync(at("../../docs/fixtures/demo-docs/q1-2027-operating-plan.md"), "utf8");
const HEADER = /^headerText: "(.*)"$/m.exec(SOURCE)?.[1] ?? "";

const OUTLINE: [string, number][] = [
  ["1. Where we are", 1],
  ["Peak season results", 1],
  ["2. Priorities for the quarter", 1],
  ["Checkout reliability", 2],
  ["Supplier onboarding", 2],
  ["3. Budget", 2],
  ["Owners", 2],
  ["4. Risks", 4],
  ["5. Calendar", 6],
  ["Appendix: October changes", 7],
];

type Harness = { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void };

async function openPlan(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.addInitScript(
    ({ body, header }: { body: string; header: string }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Q1 2027 operating plan") as { caps: Record<string, boolean>; setup: Record<string, unknown> };
          v.setHead(1, { ...head, body, setup: { ...head.setup, headerText: header } });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify({ ...head.caps, edit: false });
        },
      });
    },
    { body: JSON.stringify(DEMO.plan!.body), header: HEADER },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  // Let the pagination settle: the page count and the breaks hold still.
  let last = "";
  let same = 0;
  for (let i = 0; i < 120 && same < 4; i++) {
    await page.waitForTimeout(config.paging.debounceMs);
    const now = await page.evaluate(() => `${document.getElementById("nebula-root")!.dataset.pageCount}|${JSON.stringify(window.nebulaDocs?.pageBreaks() ?? [])}`);
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

const pageEl = (page: Page, n: number) => page.locator(".nebula-pages > .nebula-page").nth(n - 1);

test("the operating plan is nine pages", async ({ page }) => {
  await openPlan(page);
  expect(Number(await page.locator("#nebula-root").getAttribute("data-page-count"))).toBe(9);
  await expect(page.locator(".nebula-pages > .nebula-page")).toHaveCount(9);
});

test("its headings fall on the pages the mock's outline shows", async ({ page }) => {
  await openPlan(page);
  const rows = await page
    .getByRole("navigation", { name: "Outline" })
    .locator(".nebula-outline-row")
    .evaluateAll((els) => els.map((e) => [e.querySelector(".nebula-outline-text")?.textContent ?? "", Number(e.querySelector(".nebula-outline-page")?.textContent ?? "0")]));
  const wanted = new Map(OUTLINE);
  const shown = rows.filter(([text]) => wanted.has(String(text)));
  expect(shown).toEqual(OUTLINE);
});

test("page 1 carries footnote 1 at its foot", async ({ page }) => {
  await openPlan(page);
  // The drawn note blocks and the page each one sits on (from its top and the page pitch).
  const drawn = await page.evaluate(() => {
    const pages = Array.from(document.querySelectorAll<HTMLElement>(".nebula-pages > .nebula-page"));
    const pitch = (pages[1]?.offsetTop ?? 0) - (pages[0]?.offsetTop ?? 0);
    return Array.from(document.querySelectorAll<HTMLElement>(".nebula-page-overlay > .nebula-page-notes")).map((slot) => ({
      page: Math.round(parseFloat(slot.style.top) / pitch) + 1,
      text: (slot.textContent ?? "").replace(/\s+/g, " ").trim(),
    }));
  });
  const first = drawn.find((d) => d.page === 1);
  expect(first?.text).toContain("Failed payment attempts per thousand checkouts");
});

test("page 2 carries the header and page 1 does not", async ({ page }) => {
  await openPlan(page);
  expect(HEADER).toBe("Tidewater Supply Co. · Draft");
  await expect(pageEl(page, 1).locator(".nebula-page-header")).toHaveCount(0);
  await expect(pageEl(page, 2).locator(".nebula-page-header")).toHaveText(HEADER);
});
