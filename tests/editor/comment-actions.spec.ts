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
// mine, canDelete and canResolve are recomputed by the in-memory server for its viewer when the head is read.
function comment(authorName: string, body: string): Comment {
  return { id: nextComment++, authorName, body, createdAt: 1_700_000_000, edited: false, deleted: false, mine: false, canDelete: false };
}
function thread(id: number, blockId: string, text: string, quote: string, comments: Comment[]): Thread {
  const start = text.indexOf(quote);
  return { id, anchor: { blockId, start, end: start + quote.length, quote }, open: true, authorName: comments[0]!.authorName, createdAt: 1_700_000_000, canResolve: false, comments };
}

// Loads document 1 with the given threads; the page's caps and the in-memory server's viewer ("You") share `caps`.
async function openDoc(page: Page, threads: Thread[], caps: Record<string, boolean> = {}) {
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
          const head = v.emptyHead("Actions test") as { caps: Record<string, boolean> };
          const all = { ...head.caps, edit: false, ...c };
          v.setViewer({ name: "You", caps: all });
          v.setHead(1, { ...head, caps: all, body: b, threads: t });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(all);
        },
      });
    },
    { b: body, t: threads, c: caps },
  );
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const card = (page: Page, author: string) => page.getByRole("region", { name: `Comment from ${author}` });
const cards = (page: Page) => page.locator(".nebula-comment-card");
const serverThreads = async (page: Page) =>
  await page.evaluate(async () =>
    (await window.nebulaHarness!.server.listThreads(1)).map((t) => ({ id: t.id, open: t.open, comments: t.comments.map((c) => ({ author: c.authorName, body: c.body, edited: c.edited, deleted: c.deleted })) })),
  );

async function selectCard(page: Page, author: string) {
  await card(page, author).click();
  await expect(card(page, author)).toHaveAttribute("aria-current", "true");
}

test("a reply is added to the thread", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("Dev Okafor", "Lowest since March")])]);
  await selectCard(page, "Dev Okafor");
  const field = card(page, "Dev Okafor").getByRole("textbox", { name: "Reply to Dev Okafor" });
  await field.click();
  await page.keyboard.type("Agreed.");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("Adding the date.");
  await expect(field).toHaveValue("Agreed.\nAdding the date.");
  await page.keyboard.press("Enter");
  await expect(card(page, "Dev Okafor")).toContainText("Adding the date.");
  expect((await serverThreads(page))[0]!.comments.map((c) => c.body)).toEqual(["Lowest since March", "Agreed.\nAdding the date."]);
  // Escape leaves the field without sending.
  const again = card(page, "Dev Okafor").getByRole("textbox", { name: "Reply to Dev Okafor" });
  await again.click();
  await page.keyboard.type("Not sent");
  await page.keyboard.press("Escape");
  await expect(again).not.toBeFocused();
  expect((await serverThreads(page))[0]!.comments).toHaveLength(2);
});

test("the author can edit their comment and it shows edited", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("You", "My first take"), comment("Dev Okafor", "Not yours")])]);
  await selectCard(page, "You");
  const c = card(page, "You");
  await expect(c.getByRole("button", { name: "Edit comment" })).toHaveCount(1);
  await expect(c).not.toContainText("edited");
  await c.getByRole("button", { name: "Edit comment" }).click();
  const field = c.getByRole("textbox", { name: "Edit comment" });
  await expect(field).toHaveValue("My first take");
  await field.fill("My second take");
  await c.getByRole("button", { name: "Save" }).click();
  await expect(c).toContainText("My second take");
  await expect(c.locator(".nebula-card-edited")).toHaveText("edited");
  expect((await serverThreads(page))[0]!.comments[0]).toEqual({ author: "You", body: "My second take", edited: true, deleted: false });
});

test("Delete is offered only with canDelete and leaves Comment deleted", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("Dev Okafor", "Their comment"), comment("You", "My reply")])], { breakLock: false });
  await selectCard(page, "Dev Okafor");
  const c = card(page, "Dev Okafor");
  // Only the viewer's own reply carries Delete (the server sent canDelete for it alone).
  await expect(c.getByRole("button", { name: "Delete comment" })).toHaveCount(1);
  await expect(c.locator(".nebula-card-first").getByRole("button", { name: "Delete comment" })).toHaveCount(0);
  await c.locator(".nebula-card-reply").getByRole("button", { name: "Delete comment" }).click();
  // A confirming step inside the card; nothing is deleted yet.
  await expect(c).toContainText("Delete this comment?");
  expect((await serverThreads(page))[0]!.comments[1]!.deleted).toBe(false);
  await c.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(c).toContainText("Comment deleted");
  await expect(c).not.toContainText("My reply");
  await expect(cards(page)).toHaveCount(1);
  expect((await serverThreads(page))[0]!.comments[1]!.deleted).toBe(true);
});

test("deleting a thread's only comment removes the card", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("You", "Only one")]), thread(2, B2, T2, "second", [comment("Dev Okafor", "Stays")])]);
  await expect(cards(page)).toHaveCount(2);
  await selectCard(page, "You");
  await card(page, "You").getByRole("button", { name: "Delete comment" }).click();
  await card(page, "You").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(card(page, "You")).toHaveCount(0);
  await expect(cards(page)).toHaveCount(1);
  await expect(page.locator('.nebula-editor .nebula-comment-highlight[data-thread-id="1"]')).toHaveCount(0);
  expect((await serverThreads(page)).map((t) => t.id)).toEqual([2]);
});

test("Resolve hides the card and raises the resolved count", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("Dev Okafor", "Resolve me")]), thread(2, B2, T2, "second", [comment("Ines Halloran", "Keep me")])], { edit: true });
  const counts = page.locator(".nebula-comment-counts");
  await expect(counts).toContainText("2 open");
  await expect(counts.getByRole("button", { name: "0 resolved" })).toBeVisible();
  await selectCard(page, "Dev Okafor");
  await card(page, "Dev Okafor").getByRole("button", { name: "Resolve thread" }).click();
  await expect(card(page, "Dev Okafor")).toHaveCount(0);
  await expect(counts).toContainText("1 open");
  await expect(counts.getByRole("button", { name: "1 resolved" })).toBeVisible();
  await expect(page.locator('.nebula-editor .nebula-comment-highlight[data-thread-id="1"]')).toHaveCount(0);
  expect((await serverThreads(page)).map((t) => [t.id, t.open])).toEqual([
    [1, false],
    [2, true],
  ]);
});

test("a viewer sees threads with no reply box and no buttons", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("Dev Okafor", "Read only"), comment("Ines Halloran", "A reply")])], { edit: false, comment: false, breakLock: false });
  await selectCard(page, "Dev Okafor");
  const c = card(page, "Dev Okafor");
  await expect(c).toContainText("A reply");
  await expect(c.getByRole("textbox")).toHaveCount(0);
  await expect(c.getByRole("button")).toHaveCount(0);
});

test("a refused action shows a sentence and keeps the thread", async ({ page }) => {
  await openDoc(page, [thread(1, B1, T1, "quick brown", [comment("Dev Okafor", "Try to resolve")])], { edit: true });
  await selectCard(page, "Dev Okafor");
  await page.evaluate(() => window.nebulaHarness!.failNext("resolveThread", "forbidden"));
  await card(page, "Dev Okafor").getByRole("button", { name: "Resolve thread" }).click();
  await expect(card(page, "Dev Okafor").getByRole("alert")).toHaveText("You do not have permission to do that.");
  await expect(cards(page)).toHaveCount(1);
  await expect(page.locator(".nebula-comment-counts").getByRole("button", { name: "0 resolved" })).toBeVisible();
  expect((await serverThreads(page))[0]!.open).toBe(true);
  // The control works again after a refusal.
  await card(page, "Dev Okafor").getByRole("button", { name: "Resolve thread" }).click();
  await expect(cards(page)).toHaveCount(0);
});
