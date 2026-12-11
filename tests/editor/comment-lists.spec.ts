import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setViewer: (v: { name: string; caps: Record<string, boolean> }) => void;
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const T1 = "The quick brown fox jumps over the lazy dog.";
const T2 = "A second paragraph about nothing in particular.";
// The outline column is 200 px: a 1600 px viewport leaves a 1400 px desk, a 1280 px one a 1080 px desk.
const WIDE = { width: 1600, height: 1000 };
const NARROW = { width: 1280, height: 1000 };

const p = (id: string, text: string) => ({ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] });
const filler = (n: number) => Array.from({ length: n }, (_, i) => ({ type: "paragraph", content: [{ type: "text", text: `Filler line ${i + 1}.` }] }));

type Comment = { id: number; authorName: string; body: string; createdAt: number; edited: boolean; deleted: boolean; mine: boolean; canDelete: boolean };
type Thread = {
  id: number;
  anchor: { blockId: string; start: number; end: number; quote: string };
  open: boolean;
  authorName: string;
  createdAt: number;
  canResolve: boolean;
  comments: Comment[];
};

let nextComment = 1;
function thread(id: number, author: string, body: string, anchor: Thread["anchor"], open = true): Thread {
  const c: Comment = { id: nextComment++, authorName: author, body, createdAt: 1_700_000_000, edited: false, deleted: false, mine: false, canDelete: false };
  return { id, anchor, open, authorName: author, createdAt: 1_700_000_000, canResolve: false, comments: [c] };
}
const at = (blockId: string, text: string, quote: string) => ({ blockId, start: text.indexOf(quote), end: text.indexOf(quote) + quote.length, quote });

const THREADS = (): Thread[] => [
  thread(1, "Dev Okafor", "On the fox", at(B1, T1, "quick brown")),
  thread(2, "Ines Halloran", "Its paragraph was deleted", { blockId: "blockzzz9999", start: 0, end: 13, quote: "missing words" }),
  thread(3, "Renee Marsh", "Settled already", at(B2, T2, "second"), false),
];

// Loads document 1 with THREADS; the page's caps and the in-memory server's viewer share `caps`.
async function openDoc(page: Page, viewport: { width: number; height: number }, caps: Record<string, boolean> = {}) {
  const content = [...filler(3), p(B1, T1), p(B2, T2), ...filler(6)];
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    ({ b, t, c }: { b: string; t: Thread[]; c: Record<string, boolean> }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Lists test") as { caps: Record<string, boolean> };
          const all = { ...head.caps, edit: false, ...c };
          v.setViewer({ name: "You", caps: all });
          v.setHead(1, { ...head, caps: all, body: b, threads: t });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(all);
        },
      });
    },
    { b: body, t: THREADS(), c: caps },
  );
  await page.setViewportSize(viewport);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const marginCards = (page: Page) => page.locator(".nebula-comment-cards .nebula-comment-card");
const counts = (page: Page) => page.locator(".nebula-comment-counts");
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("a detached thread is listed with its original quote", async ({ page }) => {
  await openDoc(page, WIDE);
  await expect(marginCards(page)).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Comment from Ines Halloran" })).toHaveCount(0);
  await counts(page).getByRole("button", { name: "1 detached" }).click();
  const panel = region(page, "Detached comments");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".nebula-comments-panel-quote")).toHaveText('"missing words"');
  await expect(panel.getByRole("region", { name: "Comment from Ines Halloran" })).toContainText("Its paragraph was deleted");
  await expect(panel.getByRole("region", { name: "Comment from Dev Okafor" })).toHaveCount(0);
});

test("resolved threads appear only after N resolved is chosen", async ({ page }) => {
  await openDoc(page, WIDE);
  await expect(marginCards(page)).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Comment from Renee Marsh" })).toHaveCount(0);
  await counts(page).getByRole("button", { name: "1 resolved" }).click();
  const panel = region(page, "Resolved comments");
  await expect(panel.getByRole("region", { name: "Comment from Renee Marsh" })).toContainText("Settled already");
  await expect(panel.locator(".nebula-comments-panel-quote")).toHaveText('"second"');
  // A viewer who may not resolve sees no Reopen.
  await expect(panel.getByRole("button", { name: "Reopen thread" })).toHaveCount(0);
  await expect(marginCards(page)).toHaveCount(1);
});

test("Reopen returns a thread to the margin", async ({ page }) => {
  await openDoc(page, WIDE, { edit: true });
  await counts(page).getByRole("button", { name: "1 resolved" }).click();
  const panel = region(page, "Resolved comments");
  await panel.getByRole("button", { name: "Reopen thread" }).click();
  await expect(panel).toContainText("No resolved comments.");
  await expect(counts(page).getByRole("button", { name: "0 resolved" })).toBeVisible();
  await expect(page.locator(".nebula-comment-cards").getByRole("region", { name: "Comment from Renee Marsh" })).toBeVisible();
  await expect(marginCards(page)).toHaveCount(2);
  await expect(page.locator('.nebula-editor .nebula-comment-highlight[data-thread-id="3"]')).toHaveText("second");
  expect(await page.evaluate(async () => (await window.nebulaHarness!.server.listThreads(1)).find((t) => t.id === 3)?.open)).toBe(true);
});

test("under 1180 px of desk the margin becomes a count button", async ({ page }) => {
  await openDoc(page, NARROW);
  expect(await page.locator(".nebula-desk").evaluate((e) => e.clientWidth)).toBeLessThan(1180);
  const count = page.getByRole("button", { name: "2 comments" });
  await expect(count).toBeVisible();
  await expect(counts(page)).toBeHidden();
  await expect(marginCards(page)).toHaveCount(1);
  await expect(marginCards(page)).toBeHidden();
  // The highlights stay.
  await expect(page.locator('.nebula-editor .nebula-comment-highlight[data-thread-id="1"]')).toHaveText("quick brown");
  // Widening the desk brings the margin back.
  await page.setViewportSize(WIDE);
  await expect(count).toBeHidden();
  await expect(counts(page)).toBeVisible();
  await expect(marginCards(page)).toBeVisible();
});

test("the panel opens from the count and closes with Escape", async ({ page }) => {
  await openDoc(page, NARROW);
  const count = page.getByRole("button", { name: "2 comments" });
  await count.click();
  const panel = region(page, "Comments");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("region", { name: "Comment from Dev Okafor" })).toBeVisible();
  await expect(panel.getByRole("region", { name: "Comment from Ines Halloran" })).toBeVisible();
  await expect(panel.getByRole("region", { name: "Comment from Renee Marsh" })).toHaveCount(0);
  await expect(panel.locator(".nebula-comments-panel-quote")).toHaveText(['"quick brown"', '"missing words"']);
  // The panel lies over the right edge of the desk.
  const geo = await page.evaluate(() => {
    const d = document.querySelector(".nebula-desk")!.getBoundingClientRect();
    const r = document.querySelector(".nebula-comments-panel")!.getBoundingClientRect();
    return { deskRight: d.right, panelRight: r.right, panelLeft: r.left, deskLeft: d.left };
  });
  expect(Math.abs(geo.panelRight - geo.deskRight)).toBeLessThan(2);
  expect(geo.panelLeft).toBeGreaterThan(geo.deskLeft);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(count).toBeFocused();
});
