import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
  server: { save: (...a: unknown[]) => Promise<unknown> };
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const T1 = "The quick brown fox jumps over the lazy dog.";
const T2 = "A second paragraph about nothing in particular.";

const p = (id: string, text: string) => ({ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] });

type Anchor = { blockId: string; start: number; end: number; quote: string };
type Update = { threadId: number; start: number; end: number };
function thread(id: number, anchor: Anchor) {
  return {
    id,
    anchor,
    open: true,
    authorName: "Dev Okafor",
    createdAt: 1_700_000_000,
    canResolve: false,
    comments: [{ id, authorName: "Dev Okafor", body: "Note", createdAt: 1_700_000_000, edited: false, deleted: false, mine: false, canDelete: false }],
  };
}
const at = (blockId: string, text: string, quote: string): Anchor => ({ blockId, start: text.indexOf(quote), end: text.indexOf(quote) + quote.length, quote });

// Loads document 1 with the given threads, the editing lock held by the harness user, and records the anchors
// argument of every save in window.sentAnchors.
async function openDoc(page: Page, threads: unknown[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [p(B1, T1), p(B2, T2)] });
  await page.addInitScript(
    ({ b, t }: { b: string; t: unknown[] }) => {
      let stored: unknown;
      const w = window as unknown as { sentAnchors: unknown[][] };
      w.sentAnchors = [];
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Anchors test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b, threads: t });
          v.setLockHolder(1, "You");
          const real = v.server.save.bind(v.server);
          v.server.save = async (...args: unknown[]) => {
            w.sentAnchors.push(JSON.parse(JSON.stringify(args[4])) as unknown[]);
            return await real(...args);
          };
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
    },
    { b: body, t: threads },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForFunction(() => window.nebulaHarness!.editor!.isEditable);
}

// Types `text` at `offset` in block `id` (selection set, then focus, then wait: Tiptap's focus is deferred).
async function typeAt(page: Page, id: string, offset: number, text: string) {
  await page.evaluate(
    ({ id, offset }) => {
      const ed = window.nebulaHarness!.editor!;
      let pos = -1;
      ed.state.doc.descendants((n, p) => {
        if (n.attrs.id === id) pos = p + 1 + offset;
        return pos < 0;
      });
      ed.commands.setTextSelection(pos);
      ed.commands.focus();
    },
    { id, offset },
  );
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
  await page.keyboard.type(text);
}

const sent = async (page: Page) => await page.evaluate(() => (window as unknown as { sentAnchors: Update[][] }).sentAnchors);
async function waitForSaves(page: Page, n: number) {
  await expect.poll(async () => (await sent(page)).length, { timeout: config.save.idleMs * 10 }).toBe(n);
  await expect(page.locator("[data-nebula-save-state]")).toHaveText(`Saved · version ${n + 1}`, { timeout: config.save.idleMs * 10 });
}
const serverAnchor = async (page: Page, id: number) =>
  await page.evaluate(async (tid) => (await window.nebulaHarness!.server.listThreads(1)).find((t) => t.id === tid)?.anchor, id);
const resolvedState = async (page: Page) =>
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const plugin = ed.state.plugins.find((pl) => (pl as unknown as { key: string }).key.startsWith("nebulaComments"));
    const st = plugin?.getState(ed.state) as { anchors: { threadId: number; state: string; start: number; end: number }[] } | undefined;
    return (st?.anchors ?? []).map((a) => [a.threadId, a.state, a.start, a.end]);
  });

test("typing before a quote sends its new offsets with the next save", async ({ page }) => {
  await openDoc(page, [thread(1, at(B1, T1, "quick brown"))]);
  await typeAt(page, B1, 0, "Oh! ");
  await waitForSaves(page, 1);
  expect(await sent(page)).toEqual([[{ threadId: 1, start: 8, end: 19 }]]);
  expect(await serverAnchor(page, 1)).toEqual({ blockId: B1, start: 8, end: 19, quote: "quick brown" });
});

test("an unmoved thread sends nothing", async ({ page }) => {
  await openDoc(page, [thread(1, at(B1, T1, "quick brown")), thread(2, at(B2, T2, "second"))]);
  // Typing after both quotes moves neither.
  await typeAt(page, B2, T2.length, " More.");
  await waitForSaves(page, 1);
  expect(await sent(page)).toEqual([[]]);
  // Moving one sends only that one.
  await typeAt(page, B2, 0, "So: ");
  await waitForSaves(page, 2);
  expect((await sent(page))[1]).toEqual([{ threadId: 2, start: 6, end: 12 }]);
});

test("after the save the thread is exact and is not sent again", async ({ page }) => {
  await openDoc(page, [thread(1, at(B1, T1, "quick brown"))]);
  await typeAt(page, B1, 0, "Oh! ");
  await waitForSaves(page, 1);
  expect(await resolvedState(page)).toEqual([[1, "exact", 8, 19]]);
  await typeAt(page, B2, T2.length, " Later.");
  await waitForSaves(page, 2);
  expect(await sent(page)).toEqual([[{ threadId: 1, start: 8, end: 19 }], []]);
  await expect(page.locator('.nebula-editor .nebula-comment-highlight[data-thread-id="1"]')).toHaveText("quick brown");
});

test("a block-state or detached thread is never sent", async ({ page }) => {
  await openDoc(page, [
    thread(1, { blockId: B1, start: 4, end: 15, quote: "quick braun" }),
    thread(2, { blockId: "blockzzz9999", start: 0, end: 4, quote: "gone" }),
  ]);
  expect(await resolvedState(page)).toEqual([
    [1, "block", 0, 0],
    [2, "detached", 0, 0],
  ]);
  await typeAt(page, B1, 0, "Oh! ");
  await waitForSaves(page, 1);
  expect(await sent(page)).toEqual([[]]);
  expect(await serverAnchor(page, 1)).toEqual({ blockId: B1, start: 4, end: 15, quote: "quick braun" });
});
