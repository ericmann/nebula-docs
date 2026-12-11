import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string | null) => void;
  server: { save: (...a: unknown[]) => Promise<unknown> };
};

type Opts = { failSaves?: boolean; clock?: boolean };

const envelope = (content: unknown[]) => toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

// Loads document 1 ("Plan", body "Mine") before mount. Every save call is reported to the test through
// window.recordSave (docId, body); with failSaves every save fails as a network error.
async function openDoc(page: Page, opts: Opts, saves: { docId: number; body: string }[]) {
  await page.exposeFunction("recordSave", (docId: number, body: string) => {
    saves.push({ docId, body });
  });
  if (opts.clock) await page.clock.install();
  const body = envelope([
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Quarter plan" }] },
    { type: "paragraph", content: [{ type: "text", text: "Mine" }, { type: "footnoteRef", attrs: { noteId: "n1" } }] },
    { type: "footnotes", content: [{ type: "footnote", attrs: { noteId: "n1" }, content: [p("Source note")] }] },
  ]);
  await page.addInitScript(
    ({ b, o }: { b: string; o: Opts }) => {
      let stored: unknown;
      const w = window as unknown as { recordSave: (d: number, b: string) => Promise<void> };
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Plan") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          const real = v.server.save.bind(v.server);
          v.server.save = async (...args: unknown[]) => {
            void w.recordSave(args[0] as number, args[1] as string);
            if (o.failSaves) throw new Error("offline");
            return await real(...args);
          };
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
    },
    { b: body, o: opts },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

// Someone else ("Maya Chen") saves rev 2 with the body "Theirs" while this editor still has rev 1.
async function newerVersionBy(page: Page) {
  const theirs = envelope([p("Theirs")]);
  await page.evaluate(async (b) => {
    const h = window.nebulaHarness!;
    const head = await h.server.readHead(1);
    h.setLockHolder(1, "Maya Chen");
    h.setHead(1, { ...head, body: b, rev: 2 });
    h.setLockHolder(1, "You");
  }, theirs);
}

async function typeAndSave(page: Page, text: string) {
  await page.evaluate((t) => window.nebulaHarness!.editor!.commands.insertContentAt(1, t), text);
  await page.keyboard.press("Control+s");
}

const editorText = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.editor!.getText());
const editable = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.editor!.isEditable);
const label = (page: Page) => page.locator("[data-nebula-save-state]");

test("a stale save shows the newer-version notice with the editor's name and makes the editor read-only", async ({ page }) => {
  const saves: { docId: number; body: string }[] = [];
  await openDoc(page, {}, saves);
  await newerVersionBy(page);
  await typeAndSave(page, "Edit ");
  await expect(page.getByRole("alert")).toContainText("A newer version was saved by Maya Chen");
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save as a copy" })).toBeVisible();
  expect(await editable(page)).toBe(false);
  await expect(label(page)).toHaveText("Not saved");
});

test("Reload replaces the text with the head", async ({ page }) => {
  const saves: { docId: number; body: string }[] = [];
  await openDoc(page, {}, saves);
  await newerVersionBy(page);
  await typeAndSave(page, "Edit ");
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(await editorText(page)).toBe("Theirs");
  await expect.poll(async () => await editable(page)).toBe(true);
  await expect(label(page)).toHaveText("Saved · version 2");
  // The next save builds on the head it reloaded.
  await typeAndSave(page, "Next ");
  await expect(label(page)).toHaveText("Saved · version 3");
});

test("Save as a copy creates a new document holding the local text", async ({ page }) => {
  const saves: { docId: number; body: string }[] = [];
  await page.route("**/d/2/", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>copy</title>" }));
  await openDoc(page, {}, saves);
  await newerVersionBy(page);
  await typeAndSave(page, "Edit ");
  await expect(page.getByRole("button", { name: "Save as a copy" })).toBeVisible();
  await page.getByRole("button", { name: "Save as a copy" }).click();
  await page.waitForURL(/\/d\/2\/$/);
  expect(saves.map((s) => s.docId)).toEqual([1, 2]);
  expect(saves[1]!.body).toContain("Edit Quarter plan");
  expect(saves[1]!.body.startsWith(`{"schemaVersion":${config.body.schemaVersion},"type":"doc",`)).toBe(true);
});

test("a stale save is not retried", async ({ page }) => {
  const saves: { docId: number; body: string }[] = [];
  await openDoc(page, { clock: true }, saves);
  await newerVersionBy(page);
  await typeAndSave(page, "Edit ");
  await expect(page.getByRole("alert")).toContainText("A newer version was saved by");
  const all = config.save.retryMs.reduce((a, b) => a + b, 0);
  await page.clock.runFor(all + config.save.minIntervalMs + config.save.idleMs);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.insertContentAt(1, "More "));
  await page.clock.runFor(config.save.minIntervalMs + config.save.idleMs);
  expect(saves.length).toBe(1);
});

test("after the last retry the Not saved notice appears and stays", async ({ page }) => {
  const saves: { docId: number; body: string }[] = [];
  await openDoc(page, { failSaves: true, clock: true }, saves);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.insertContentAt(1, "Lost "));
  await page.clock.runFor(config.save.idleMs);
  await expect.poll(() => saves.length).toBe(1);
  await expect(label(page)).toHaveText("Not saved");
  await expect(page.locator(".nebula-failure-notice")).toHaveCount(0);
  for (let i = 0; i < config.save.retryMs.length; i++) {
    await page.clock.runFor(config.save.retryMs[i]!);
    await expect.poll(() => saves.length).toBe(i + 2);
  }
  const notice = page.locator(".nebula-failure-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Not saved");
  await expect(notice.getByRole("button", { name: "Download a copy" })).toBeVisible();
  await page.clock.runFor(config.save.retryMs[config.save.retryMs.length - 1]! * 4);
  await expect(notice).toBeVisible();
  expect(saves.length).toBe(config.save.retryMs.length + 1);
  expect(await editorText(page)).toContain("Lost Quarter plan");
});

async function downloadAfterGivingUp(page: Page): Promise<string> {
  const saves: { docId: number; body: string }[] = [];
  await openDoc(page, { failSaves: true, clock: true }, saves);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.insertContentAt(1, "Draft "));
  await page.clock.runFor(config.save.idleMs);
  for (const wait of config.save.retryMs) await page.clock.runFor(wait);
  const notice = page.locator(".nebula-failure-notice");
  await expect(notice).toBeVisible();
  const before = saves.length;
  const [download] = await Promise.all([page.waitForEvent("download"), notice.getByRole("button", { name: "Download a copy" }).click()]);
  expect(download.suggestedFilename()).toBe("Plan.html");
  const html = readFileSync((await download.path())!, "utf8");
  expect(saves.length).toBe(before);
  return html;
}

test("Download a copy produces an html file containing the document's headings and text", async ({ page }) => {
  const html = await downloadAfterGivingUp(page);
  expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
  expect(html).toContain("<title>Plan</title>");
  expect(html).toMatch(/charset="utf-8"/);
  expect(html).toMatch(/<h2[^>]*>Draft Quarter plan<\/h2>/);
  expect(html).toContain("Mine");
  expect(html).toMatch(/<sup[^>]*>1<\/sup>/);
  expect(html).toMatch(/<ol[^>]*data-type="footnotes"[^>]*>.*Source note/s);
});

test("the downloaded html contains no script element", async ({ page }) => {
  const html = await downloadAfterGivingUp(page);
  expect(html.toLowerCase()).not.toContain("<script");
});
