import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

// The two comment limits on the harness (docs/tuning.md "limits.commentMax", "limits.quoteMax"); every limit is
// read from config.
type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
};

const B1 = "blockaaa0001";
const LONG = "Long paragraph ".repeat(Math.ceil((config.limits.quoteMax + 200) / 15)).trim();

async function openDoc(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const body = toAsciiJson({
    schemaVersion: config.body.schemaVersion,
    type: "doc",
    content: [{ type: "paragraph", attrs: { id: B1 }, content: [{ type: "text", text: LONG }] }],
  });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: Harness) => {
        stored = v;
        const head = v.emptyHead("Limits test") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        v.setLockHolder(1, "You");
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

async function selectAll(page: Page) {
  await page.evaluate((id) => {
    const ed = window.nebulaHarness!.editor!;
    let at = -1;
    let size = 0;
    ed.state.doc.descendants((n, pos) => {
      if (n.attrs.id === id) {
        at = pos + 1;
        size = n.content.size;
      }
      return at < 0;
    });
    ed.view.focus();
    ed.commands.setTextSelection({ from: at, to: at + size });
  }, B1);
}

const composer = (page: Page) => page.getByRole("form", { name: "New comment" });

async function send(page: Page, text: string) {
  await selectAll(page);
  await page.keyboard.press("Control+Alt+m");
  await composer(page).getByRole("textbox", { name: "Comment" }).fill(text);
  await composer(page).getByRole("button", { name: "Comment" }).click();
}

const threads = (page: Page) => page.evaluate(async () => (await window.nebulaHarness!.server.listThreads(1)).map((t) => ({ body: t.comments[0]?.body ?? "", quote: t.anchor.quote })));

test("a comment at the maximum length is accepted and one character more is refused", async ({ page }) => {
  await openDoc(page);
  await send(page, "y".repeat(config.limits.commentMax + 1));
  await expect(composer(page).getByRole("alert")).toBeVisible();
  expect(await threads(page)).toEqual([]);
  await composer(page).getByRole("textbox", { name: "Comment" }).fill("x".repeat(config.limits.commentMax));
  await composer(page).getByRole("button", { name: "Comment" }).click();
  await expect(composer(page)).toBeHidden();
  const list = await threads(page);
  expect(list.length).toBe(1);
  expect(list[0]!.body.length).toBe(config.limits.commentMax);
});

test("a card with a maximum-length comment scrolls inside itself", async ({ page }) => {
  await openDoc(page);
  await send(page, "word ".repeat(config.limits.commentMax / 5).trim());
  await expect(composer(page)).toBeHidden();
  const card = page.locator(".nebula-comment-cards .nebula-comment-card").first();
  await card.click();
  await expect(page.getByRole("textbox", { name: "Reply to You" })).toBeVisible();
  const box = await card.locator(".nebula-card-body").first().evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight, overflow: getComputedStyle(el).overflowY }));
  expect(box.overflow).toBe("auto");
  expect(box.scroll).toBeGreaterThan(box.client);
  // The card stays a usable size: its reply field and Resolve are on screen with it.
  const height = await card.evaluate((el) => el.getBoundingClientRect().height);
  test.info().annotations.push({ type: "measured", description: `card height ${Math.round(height)} px, comment ${box.scroll} px tall` });
  console.log(`card height ${Math.round(height)} px; the comment's own height ${box.scroll} px`);
  expect(height).toBeLessThan(500);
  await expect(card.getByRole("button", { name: "Resolve thread" })).toBeInViewport();
});

test("a quote longer than the maximum is cut to it", async ({ page }) => {
  await openDoc(page);
  expect(LONG.length).toBeGreaterThan(config.limits.quoteMax);
  await send(page, "On the whole paragraph");
  await expect(composer(page)).toBeHidden();
  const list = await threads(page);
  expect(list[0]!.quote).toBe(LONG.slice(0, config.limits.quoteMax));
});
