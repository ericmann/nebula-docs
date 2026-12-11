import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string | null) => void;
};

// Loads document 1 (rev 1) before mount with the editing lock held by the harness user, and records the start
// time of every save call in window.saveStarts. With `hold` true each save waits for window.releaseSave().
async function openDoc(page: Page, hold = false) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }] });
  await page.addInitScript(
    ({ b, h }: { b: string; h: boolean }) => {
      let stored: unknown;
      const w = window as unknown as { saveStarts: number[]; releaseSave: () => void };
      w.saveStarts = [];
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness & { server: { save: (...a: unknown[]) => Promise<unknown> } }) => {
          stored = v;
          const head = v.emptyHead("Saving test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          v.setLockHolder(1, "You");
          const real = v.server.save.bind(v.server);
          v.server.save = async (...args: unknown[]) => {
            w.saveStarts.push(Date.now());
            if (h) await new Promise<void>((resolve) => (w.releaseSave = resolve));
            return await real(...args);
          };
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
    },
    { b: body, h: hold },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

const label = (page: Page) => page.locator("[data-nebula-save-state]");
const starts = async (page: Page) => await page.evaluate(() => (window as unknown as { saveStarts: number[] }).saveStarts.slice());
const savedBody = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.server.saved(1));
const idle = config.save.idleMs;
const gap = config.save.minIntervalMs;
const slack = idle * 4;

test("typing saves after the idle time and shows Saved · version N+1", async ({ page }) => {
  await openDoc(page);
  await expect(label(page)).toHaveText("Saved · version 1");
  await page.keyboard.type(" more");
  const typedAt = await page.evaluate(() => Date.now());
  await expect(label(page)).toHaveText("Saving");
  await expect(label(page)).toHaveText("Saved · version 2", { timeout: slack });
  const s = await starts(page);
  expect(s.length).toBe(1);
  expect(s[0]! - typedAt).toBeGreaterThanOrEqual(idle - 50);
  expect(await savedBody(page)).toContain("Start more");
});

test("the label is Saving while a save is in flight", async ({ page }) => {
  await openDoc(page, true);
  await page.keyboard.type("!");
  await expect.poll(async () => (await starts(page)).length, { timeout: slack }).toBe(1);
  await expect(label(page)).toHaveText("Saving");
  await page.waitForTimeout(200);
  await expect(label(page)).toHaveText("Saving");
  await page.evaluate(() => (window as unknown as { releaseSave: () => void }).releaseSave());
  await expect(label(page)).toHaveText("Saved · version 2");
});

test("two bursts of typing never produce two saves inside the minimum interval", async ({ page }) => {
  await openDoc(page);
  await page.keyboard.type(" one");
  await expect(label(page)).toHaveText("Saved · version 2", { timeout: slack });
  await page.keyboard.type(" two");
  await expect(label(page)).toHaveText("Saved · version 3", { timeout: gap + slack });
  const s = await starts(page);
  expect(s.length).toBe(2);
  expect(s[1]! - s[0]!).toBeGreaterThanOrEqual(gap - 50);
  expect(await savedBody(page)).toContain("Start one two");
});

test("the saved body is ASCII and starts with the envelope", async ({ page }) => {
  await openDoc(page);
  await page.keyboard.type(" café \u{1F600}");
  await page.keyboard.press("Control+s");
  await expect(label(page)).toHaveText("Saved · version 2");
  const body = await savedBody(page);
  expect(body.startsWith(`{"schemaVersion":${config.body.schemaVersion},"type":"doc",`)).toBe(true);
  for (let i = 0; i < body.length; i++) expect(body.charCodeAt(i)).toBeLessThanOrEqual(0x7e);
  expect(body).toContain("caf\\u00e9 \\ud83d\\ude00");
});

test("a failed save is retried and then succeeds", async ({ page }) => {
  await openDoc(page);
  await page.evaluate(() => window.nebulaHarness!.failNext("save", "network"));
  await page.keyboard.type(" retry");
  await expect(label(page)).toHaveText("Not saved", { timeout: slack });
  await expect(label(page)).toHaveText("Saved · version 2", { timeout: config.save.retryMs[0]! + slack });
  const s = await starts(page);
  expect(s.length).toBe(2);
  expect(s[1]! - s[0]!).toBeGreaterThanOrEqual(config.save.retryMs[0]! - 50);
  expect(await savedBody(page)).toContain("Start retry");
});

test("Mod+S saves immediately", async ({ page }) => {
  await openDoc(page);
  await page.keyboard.type(" now");
  const pressedAt = await page.evaluate(() => Date.now());
  await page.keyboard.press("Control+s");
  await expect(label(page)).toHaveText("Saved · version 2", { timeout: idle / 2 });
  const s = await starts(page);
  expect(s.length).toBe(1);
  expect(s[0]! - pressedAt).toBeLessThan(idle / 2);
  // Nothing more is saved once the idle time passes.
  await page.waitForTimeout(idle + 300);
  expect((await starts(page)).length).toBe(1);
});
