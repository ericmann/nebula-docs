import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const T1 = "The quick brown fox jumps over the lazy dog.";
const T2 = "A second paragraph about nothing.";

const p = (id: string, text: string) => ({ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] });

type Thread = { id: number; open: boolean; anchor: { blockId: string; start: number; end: number; quote: string } };
const quick: Thread = { id: 1, open: true, anchor: { blockId: B1, start: 4, end: 15, quote: "quick brown" } };
const second: Thread = { id: 2, open: true, anchor: { blockId: B2, start: 2, end: 8, quote: "second" } };

// Loads document 1 with two paragraphs before mount, the editing lock held by the harness user (see tests/editor/find.spec.ts).
async function openDoc(page: Page) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [p(B1, T1), p(B2, T2)] });
  await page.addInitScript(
    ({ b }: { b: string }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Comment test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          v.setLockHolder(1, "You");
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
    },
    { b: body },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForFunction(() => window.nebulaHarness!.editor!.isEditable);
}

async function setThreads(page: Page, threads: Thread[]) {
  await page.evaluate((t) => window.nebulaHarness!.editor!.commands.setCommentThreads(t), threads);
}

type Resolved = { threadId: number; state: string; start: number; end: number; top: number | null };

// The plugin state's resolved anchors, read through the plugin's key.
async function anchors(page: Page): Promise<Resolved[]> {
  return await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const plugin = ed.state.plugins.find((pl) => (pl as unknown as { key: string }).key.startsWith("nebulaComments"));
    const st = plugin?.getState(ed.state) as { anchors: Resolved[] } | undefined;
    return (st?.anchors ?? []).map((a) => ({ threadId: a.threadId, state: a.state, start: a.start, end: a.end, top: a.top }));
  });
}

// Puts the cursor at `offset` in the text of block `id`.
async function cursorIn(page: Page, id: string, offset: number) {
  await page.evaluate(
    ({ id, offset }) => {
      const ed = window.nebulaHarness!.editor!;
      let at = -1;
      ed.state.doc.descendants((n, pos) => {
        if (n.attrs.id === id) at = pos + 1 + offset;
        return at < 0;
      });
      ed.commands.setTextSelection(at);
      ed.commands.focus();
    },
    { id, offset },
  );
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

const highlights = (page: Page) => page.locator(".nebula-editor .nebula-comment-highlight");
const tints = (page: Page) => page.locator(".nebula-editor .nebula-comment-block");

test("an exact anchor is highlighted on its range", async ({ page }) => {
  await openDoc(page);
  await setThreads(page, [quick]);
  await expect(highlights(page)).toHaveCount(1);
  await expect(highlights(page)).toHaveText("quick brown");
  await expect(highlights(page)).toHaveCSS("background-color", "rgb(255, 229, 138)");
  await expect(tints(page)).toHaveCount(0);
  await expect.poll(async () => (await anchors(page))[0]?.top ?? null).not.toBeNull();
  expect((await anchors(page)).map((a) => [a.threadId, a.state, a.start, a.end])).toEqual([[1, "exact", 4, 15]]);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.selectCommentThread(1));
  await expect(highlights(page)).toHaveClass(/nebula-comment-selected/);
});

test("typing before the quote keeps the highlight on the quote", async ({ page }) => {
  await openDoc(page);
  await setThreads(page, [quick]);
  await expect(highlights(page)).toHaveText("quick brown");
  await cursorIn(page, B1, 0);
  await page.keyboard.type("Oh! ");
  await expect(highlights(page)).toHaveText("quick brown");
  await expect.poll(async () => (await anchors(page)).map((a) => [a.state, a.start, a.end])).toEqual([["moved", 8, 19]]);
});

test("editing the quoted words tints the whole paragraph", async ({ page }) => {
  await openDoc(page);
  await setThreads(page, [quick]);
  await expect(highlights(page)).toHaveCount(1);
  await cursorIn(page, B1, 10);
  await page.keyboard.type("ish");
  await expect(highlights(page)).toHaveCount(0);
  await expect(tints(page)).toHaveCount(1);
  await expect(tints(page)).toHaveAttribute("data-id", B1);
  await expect(tints(page)).toHaveCSS("background-color", "rgb(255, 246, 214)");
  await expect.poll(async () => (await anchors(page)).map((a) => [a.state, a.start, a.end])).toEqual([["block", 0, 0]]);
});

test("deleting the paragraph removes the highlight and reports the thread detached", async ({ page }) => {
  await openDoc(page);
  await setThreads(page, [quick, second]);
  await expect(highlights(page)).toHaveCount(2);
  await page.evaluate((id) => {
    const ed = window.nebulaHarness!.editor!;
    ed.state.doc.descendants((n, pos) => {
      if (n.attrs.id === id) ed.commands.deleteRange({ from: pos, to: pos + n.nodeSize });
      return true;
    });
  }, B2);
  await expect(page.locator(`.nebula-editor [data-id="${B2}"]`)).toHaveCount(0);
  await expect(highlights(page)).toHaveCount(1);
  await expect(highlights(page)).toHaveText("quick brown");
  await expect(tints(page)).toHaveCount(0);
  const after = await anchors(page);
  expect(after.map((a) => [a.threadId, a.state])).toEqual([
    [1, "exact"],
    [2, "detached"],
  ]);
  expect(after[1]!.top).toBeNull();
});

test("a resolved thread draws nothing", async ({ page }) => {
  await openDoc(page);
  await setThreads(page, [{ ...quick, open: false }, { ...second, open: false }]);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.selectCommentThread(1));
  await expect(page.locator(".nebula-editor")).toContainText("quick brown");
  await expect(highlights(page)).toHaveCount(0);
  await expect(tints(page)).toHaveCount(0);
  expect(await anchors(page)).toEqual([]);
  // Reopening draws it again: the earlier absence was the resolved state, not a missing plugin.
  await setThreads(page, [quick]);
  await expect(highlights(page)).toHaveCount(1);
});

test("highlights are not in the saved document", async ({ page }) => {
  await openDoc(page);
  await setThreads(page, [quick, second]);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.selectCommentThread(1));
  await expect(highlights(page)).toHaveCount(2);
  await cursorIn(page, B2, T2.length);
  await page.keyboard.type(" Saved.");
  await expect
    .poll(async () => await page.evaluate(() => window.nebulaHarness!.server.saved(1)), { timeout: config.save.idleMs * 8 })
    .toContain("Saved.");
  const saved = await page.evaluate(() => window.nebulaHarness!.server.saved(1));
  expect(saved).not.toContain("nebula-comment");
  expect(saved).not.toContain("thread");
  const json = await page.evaluate(() => JSON.stringify(window.nebulaHarness!.editor!.getJSON()));
  expect(json).not.toContain("nebula-comment");
  await expect(highlights(page)).toHaveCount(2);
});
