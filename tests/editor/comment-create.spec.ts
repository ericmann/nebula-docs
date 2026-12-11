import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
  setViewer: (v: { name: string; caps: Record<string, boolean> }) => void;
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const T1 = "The quick brown fox jumps over the lazy dog.";
const T2 = "A second paragraph about nothing.";

const p = (id: string, text: string) => ({ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] });

// Loads document 1 with two paragraphs before mount. `caps` overrides the head's caps for the page and the
// in-memory server's viewer; with edit the harness user holds the lock.
async function openDoc(page: Page, caps: Record<string, boolean> = {}) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [p(B1, T1), p(B2, T2)] });
  await page.addInitScript(
    ({ b, c }: { b: string; c: Record<string, boolean> }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Comment test") as { caps: Record<string, boolean> };
          const all = { ...head.caps, ...c };
          v.setHead(1, { ...head, caps: all, body: b });
          v.setViewer({ name: "You", caps: all });
          if (all.edit === true) v.setLockHolder(1, "You");
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(all);
        },
      });
    },
    { b: body, c: caps },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

// Selects [fromOffset, toOffset) where each end is (block id, offset in its text).
async function select(page: Page, from: [string, number], to: [string, number]) {
  await page.evaluate(
    ({ from, to }) => {
      const ed = window.nebulaHarness!.editor!;
      const at = (id: string, offset: number) => {
        let pos = -1;
        ed.state.doc.descendants((n, p) => {
          if (n.attrs.id === id) pos = p + 1 + offset;
          return pos < 0;
        });
        return pos;
      };
      ed.commands.setTextSelection({ from: at(from[0], from[1]), to: at(to[0], to[1]) });
    },
    { from, to },
  );
}

const floatButton = (page: Page) => page.locator(".nebula-comment-float");
const toolbarComment = (page: Page) => page.getByRole("button", { name: "Comment on selection" });
const composer = (page: Page) => page.getByRole("form", { name: "New comment" });
const threads = async (page: Page) =>
  await page.evaluate(async () => (await window.nebulaHarness!.server.listThreads(1)).map((t) => ({ anchor: t.anchor, body: t.comments[0]?.body })));
const createCalls = async (page: Page) => (await page.evaluate(() => window.nebulaHarness!.calls())).filter((c) => c === "createThread").length;

async function writeAndSend(page: Page, text: string) {
  await composer(page).getByRole("textbox", { name: "Comment" }).fill(text);
  await composer(page).getByRole("button", { name: "Comment" }).click();
}

test("a selection with caps.comment shows Comment", async ({ page }) => {
  await openDoc(page);
  await expect(floatButton(page)).toBeHidden();
  await expect(toolbarComment(page)).toHaveAttribute("aria-disabled", "true");
  await select(page, [B1, 4], [B1, 15]);
  await expect(floatButton(page)).toBeVisible();
  await expect(floatButton(page)).toHaveText("Comment");
  await expect(toolbarComment(page)).not.toHaveAttribute("aria-disabled", "true");
  await select(page, [B1, 4], [B1, 4]);
  await expect(floatButton(page)).toBeHidden();
  await expect(toolbarComment(page)).toHaveAttribute("aria-disabled", "true");
});

test("submitting creates a thread anchored to the selected words", async ({ page }) => {
  await openDoc(page);
  await select(page, [B1, 4], [B1, 15]);
  await floatButton(page).click();
  await expect(composer(page)).toBeVisible();
  await expect(composer(page).getByRole("textbox", { name: "Comment" })).toBeFocused();
  await writeAndSend(page, "Is this the right fox?");
  await expect(composer(page)).toBeHidden();
  expect(await threads(page)).toEqual([{ anchor: { blockId: B1, start: 4, end: 15, quote: "quick brown" }, body: "Is this the right fox?" }]);
  await expect(page.locator(".nebula-editor .nebula-comment-highlight")).toHaveText("quick brown");
  // Mod+Alt+M opens the composer too.
  await select(page, [B2, 2], [B2, 8]);
  await page.keyboard.press("Control+Alt+m");
  await expect(composer(page)).toBeVisible();
  await writeAndSend(page, "Second one");
  await expect(composer(page)).toBeHidden();
  expect((await threads(page)).map((t) => t.anchor.quote)).toEqual(["quick brown", "second"]);
});

test("a selection across two blocks anchors to the first", async ({ page }) => {
  await openDoc(page);
  await select(page, [B1, T1.indexOf("lazy")], [B2, 8]);
  await toolbarComment(page).click();
  await writeAndSend(page, "Across");
  await expect(composer(page)).toBeHidden();
  expect(await threads(page)).toEqual([{ anchor: { blockId: B1, start: T1.indexOf("lazy"), end: T1.length, quote: "lazy dog." }, body: "Across" }]);
});

test("an empty comment is refused", async ({ page }) => {
  await openDoc(page);
  await select(page, [B1, 4], [B1, 15]);
  await floatButton(page).click();
  await writeAndSend(page, "   ");
  await expect(composer(page).getByRole("alert")).toHaveText("Write a comment before sending it.");
  await writeAndSend(page, "x".repeat(config.limits.commentMax + 1));
  await expect(composer(page).getByRole("alert")).toHaveText(`A comment can be at most ${config.limits.commentMax} characters.`);
  expect(await createCalls(page)).toBe(0);
  expect(await threads(page)).toEqual([]);
  await composer(page).getByRole("button", { name: "Cancel" }).click();
  await expect(composer(page)).toBeHidden();
});

test("a viewer sees no comment control", async ({ page }) => {
  await openDoc(page, { edit: false, comment: false });
  await select(page, [B1, 4], [B1, 15]);
  await page.keyboard.press("Control+Alt+m");
  await expect(floatButton(page)).toHaveCount(0);
  await expect(composer(page)).toHaveCount(0);
  await expect(toolbarComment(page)).toBeHidden();
  expect(await createCalls(page)).toBe(0);
});

test("a commenter can comment while the editor is read-only", async ({ page }) => {
  await openDoc(page, { edit: false, comment: true });
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.isEditable)).toBe(false);
  await select(page, [B2, 2], [B2, 8]);
  await expect(floatButton(page)).toBeVisible();
  await floatButton(page).click();
  await writeAndSend(page, "Commenting without editing");
  await expect(composer(page)).toBeHidden();
  expect(await threads(page)).toEqual([{ anchor: { blockId: B2, start: 2, end: 8, quote: "second" }, body: "Commenting without editing" }]);
  await expect(page.locator(".nebula-editor .nebula-comment-highlight")).toHaveText("second");
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).toContain(T2);
});

test("creating a thread does not change the save state or the revision", async ({ page }) => {
  await openDoc(page);
  const label = page.locator("[data-nebula-save-state]");
  await expect(label).toHaveText("Saved · version 1");
  await select(page, [B1, 4], [B1, 15]);
  await floatButton(page).click();
  await writeAndSend(page, "No save please");
  await expect(composer(page)).toBeHidden();
  await expect(page.locator(".nebula-editor .nebula-comment-highlight")).toHaveCount(1);
  await page.waitForTimeout(config.save.idleMs * 2);
  await expect(label).toHaveText("Saved · version 1");
  const calls = await page.evaluate(() => window.nebulaHarness!.calls());
  expect(calls).not.toContain("save");
  expect(await page.evaluate(async () => (await window.nebulaHarness!.server.readHead(1)).rev)).toBe(1);
});
