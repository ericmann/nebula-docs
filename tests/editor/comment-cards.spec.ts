import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const B3 = "blockaaa0003";
const T1 = "The quick brown fox jumps over the lazy dog.";
const T2 = "A second paragraph about nothing in particular.";
const T3 = "A third paragraph, far below the others.";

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
function comment(authorName: string, body: string, deleted = false): Comment {
  return { id: nextComment++, authorName, body: deleted ? "" : body, createdAt: 1_700_000_000, edited: false, deleted, mine: false, canDelete: false };
}
function thread(id: number, blockId: string, text: string, quote: string, open: boolean, comments: Comment[]): Thread {
  const start = text.indexOf(quote);
  return { id, anchor: { blockId, start, end: start + quote.length, quote }, open, authorName: comments[0]!.authorName, createdAt: 1_700_000_000, canResolve: true, comments };
}

// Loads document 1 (three paragraphs below three filler lines, so no anchor shares the count line's height; the
// third pushed down by more filler) with the given threads in its head.
async function openDoc(page: Page, threads: Thread[]) {
  const content = [...filler(3), p(B1, T1), p(B2, T2), ...filler(12), p(B3, T3)];
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    ({ b, t }: { b: string; t: Thread[] }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Cards test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b, threads: t });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify({ ...head.caps, edit: false });
        },
      });
    },
    { b: body, t: threads },
  );
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const card = (page: Page, author: string) => page.getByRole("region", { name: `Comment from ${author}` });
const cards = (page: Page) => page.locator(".nebula-comment-card");
const highlight = (page: Page, id: number) => page.locator(`.nebula-editor .nebula-comment-highlight[data-thread-id="${id}"]`);

async function box(page: Page, selector: string) {
  return await page.locator(selector).first().evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  });
}

test("each open thread has a card at its anchor's height", async ({ page }) => {
  await openDoc(page, [
    thread(1, B1, T1, "quick brown", true, [comment("Dev Okafor", "First thought")]),
    thread(2, B3, T3, "far below", true, [comment("Ines Halloran", "Down here")]),
    thread(3, B2, T2, "second", false, [comment("Renee Marsh", "Resolved one")]),
  ]);
  await expect(cards(page)).toHaveCount(2);
  await expect(card(page, "Renee Marsh")).toHaveCount(0);
  for (const [id, author] of [
    [1, "Dev Okafor"],
    [2, "Ines Halloran"],
  ] as const) {
    await expect(card(page, author)).toBeVisible();
    await expect
      .poll(async () => {
        const mark = await box(page, `.nebula-editor .nebula-comment-highlight[data-thread-id="${id}"]`);
        const c = await card(page, author).evaluate((e) => e.getBoundingClientRect().top);
        return Math.abs(c - mark.top);
      })
      .toBeLessThan(3);
  }
  await expect(card(page, "Dev Okafor")).toContainText("First thought");
  // The card is 252 px wide and to the right of the page.
  const geo = await card(page, "Dev Okafor").evaluate((e) => {
    const r = e.getBoundingClientRect();
    const s = document.querySelector(".nebula-sheet")!.getBoundingClientRect();
    return { width: r.width, left: r.left, sheetRight: s.right };
  });
  expect(geo.width).toBe(252);
  expect(geo.left).toBeGreaterThan(geo.sheetRight);
});

test("two cards at the same height do not overlap", async ({ page }) => {
  await openDoc(page, [
    thread(1, B1, T1, "quick", true, [comment("Dev Okafor", "One on quick")]),
    thread(2, B1, T1, "lazy dog", true, [comment("Ines Halloran", "One on the dog, on the same line")]),
  ]);
  await expect(cards(page)).toHaveCount(2);
  await expect
    .poll(async () => {
      const a = await card(page, "Dev Okafor").evaluate((e) => e.getBoundingClientRect().bottom);
      const b = await card(page, "Ines Halloran").evaluate((e) => e.getBoundingClientRect().top);
      return b - a;
    })
    .toBeGreaterThan(0);
  // The first card stays at its anchor (positions settle after pagination, so poll).
  await expect
    .poll(async () => {
      const first = await card(page, "Dev Okafor").evaluate((e) => e.getBoundingClientRect().top);
      const mark = await box(page, '.nebula-editor .nebula-comment-highlight[data-thread-id="1"]');
      return Math.abs(first - mark.top);
    })
    .toBeLessThan(3);
});

test("only the selected card shows replies and the reply box", async ({ page }) => {
  await openDoc(page, [
    thread(1, B1, T1, "quick brown", true, [comment("Dev Okafor", "Lowest since March"), comment("You", "Agreed, adding the date"), comment("Ines Halloran", "", true)]),
    thread(2, B3, T3, "far below", true, [comment("Renee Marsh", "Still true?"), comment("You", "Yes")]),
  ]);
  const dev = card(page, "Dev Okafor");
  const renee = card(page, "Renee Marsh");
  await expect(dev).toContainText("2 replies");
  await expect(renee).toContainText("1 reply");
  await expect(dev).not.toContainText("Agreed, adding the date");
  await expect(page.getByRole("textbox", { name: /^Reply to / })).toHaveCount(0);
  await dev.click();
  await expect(dev).toHaveAttribute("aria-current", "true");
  await expect(dev).toContainText("Agreed, adding the date");
  await expect(dev).toContainText("Comment deleted");
  await expect(dev).not.toContainText("2 replies");
  await expect(dev.getByRole("textbox", { name: "Reply to Dev Okafor" })).toBeVisible();
  await expect(renee).toContainText("1 reply");
  await expect(renee.getByRole("textbox")).toHaveCount(0);
  // The card's selection outlines its highlight.
  await expect(highlight(page, 1)).toHaveClass(/nebula-comment-selected/);
  await renee.click();
  await expect(renee.getByRole("textbox", { name: "Reply to Renee Marsh" })).toBeVisible();
  await expect(dev.getByRole("textbox")).toHaveCount(0);
  await expect(dev).toContainText("2 replies");
});

test("a block-state thread shows the attached-to-paragraph line", async ({ page }) => {
  await openDoc(page, [
    { ...thread(1, B2, T2, "second", true, [comment("Ines Halloran", "Name the owner here")]), anchor: { blockId: B2, start: 2, end: 8, quote: "secund" } },
    thread(2, B1, T1, "quick brown", true, [comment("Dev Okafor", "Exact one")]),
  ]);
  await expect(card(page, "Ines Halloran")).toContainText("Attached to the paragraph. The quoted words changed after this comment.");
  await expect(card(page, "Dev Okafor")).not.toContainText("Attached to the paragraph");
  await expect(page.locator(`.nebula-editor .nebula-comment-block[data-id="${B2}"]`)).toHaveCount(1);
});

test("clicking a highlight selects its card", async ({ page }) => {
  await openDoc(page, [
    thread(1, B1, T1, "quick brown", true, [comment("Dev Okafor", "First"), comment("You", "A reply")]),
    thread(2, B3, T3, "far below", true, [comment("Renee Marsh", "Second")]),
  ]);
  await expect(cards(page)).toHaveCount(2);
  await expect(page.locator(".nebula-comment-card-selected")).toHaveCount(0);
  await highlight(page, 1).click();
  await expect(card(page, "Dev Okafor")).toHaveAttribute("aria-current", "true");
  await expect(card(page, "Dev Okafor")).toContainText("A reply");
  await expect(card(page, "Renee Marsh")).not.toHaveAttribute("aria-current", "true");
  await highlight(page, 2).click();
  await expect(card(page, "Renee Marsh")).toHaveAttribute("aria-current", "true");
  await expect(card(page, "Dev Okafor")).not.toHaveAttribute("aria-current", "true");
});

test("the count line reads open, detached and resolved", async ({ page }) => {
  await openDoc(page, [
    thread(1, B1, T1, "quick brown", true, [comment("Dev Okafor", "Exact")]),
    { ...thread(2, B2, T2, "second", true, [comment("Ines Halloran", "Gone")]), anchor: { blockId: "blockzzz9999", start: 0, end: 4, quote: "gone" } },
    thread(3, B2, T2, "second", false, [comment("Renee Marsh", "Done")]),
    thread(4, B3, T3, "far below", false, [comment("You", "Done too")]),
  ]);
  const counts = page.locator(".nebula-comment-counts");
  await expect(counts).toContainText("2 open");
  await expect(counts.getByRole("button", { name: "1 detached" })).toBeVisible();
  await expect(counts.getByRole("button", { name: "2 resolved" })).toBeVisible();
  // The detached thread and the resolved ones have no card.
  await expect(cards(page)).toHaveCount(1);
  await expect(card(page, "Dev Okafor")).toBeVisible();
  // The count line sits above the cards.
  await expect
    .poll(async () => {
      const line = await counts.evaluate((e) => e.getBoundingClientRect().bottom);
      const first = await card(page, "Dev Okafor").evaluate((e) => (e.isConnected ? e.getBoundingClientRect().top : 0));
      return first - line;
    })
    .toBeGreaterThan(0);
});
