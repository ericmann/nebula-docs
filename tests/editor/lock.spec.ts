import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string | null) => void;
};

type Opts = { holder: string | null; caps?: Record<string, boolean>; clock?: boolean };

// Loads document 1 before mount with the lock held by `holder` (null: free). With `clock`, the page's timers run
// on Playwright's clock so the test can advance time past config.lock.heartbeatMs.
async function openDoc(page: Page, opts: Opts) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }] });
  if (opts.clock) await page.clock.install();
  await page.addInitScript(
    ({ b, o }: { b: string; o: Opts }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Lock test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          v.setLockHolder(1, o.holder);
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify({ ...head.caps, ...(o.caps ?? {}) });
        },
      });
    },
    { b: body, o: opts },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const calls = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.calls());
const editable = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.editor!.isEditable);
const count = (list: string[], name: string) => list.filter((c) => c === name).length;

test("opening an editable document acquires the lock", async ({ page }) => {
  await openDoc(page, { holder: null });
  expect(await calls(page)).toContain("acquireLock");
  expect(await editable(page)).toBe(true);
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  // Without caps.edit nothing asks for the lock.
  const other = await page.context().newPage();
  await openDoc(other, { holder: null, caps: { edit: false } });
  expect(await calls(other)).not.toContain("acquireLock");
});

test("a heartbeat is sent on the configured interval", async ({ page }) => {
  await openDoc(page, { holder: null, clock: true });
  expect(count(await calls(page), "heartbeat")).toBe(0);
  await page.clock.runFor(config.lock.heartbeatMs - 1000);
  expect(count(await calls(page), "heartbeat")).toBe(0);
  await page.clock.runFor(1000);
  await expect.poll(async () => count(await calls(page), "heartbeat")).toBe(1);
  await page.clock.runFor(config.lock.heartbeatMs);
  await expect.poll(async () => count(await calls(page), "heartbeat")).toBe(2);
});

test("closing releases the lock", async ({ page }) => {
  await openDoc(page, { holder: null });
  expect(await calls(page)).not.toContain("releaseLock");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
  await expect.poll(async () => await calls(page)).toContain("releaseLock");
});

test("a held lock makes the editor read-only with the holder's name", async ({ page }) => {
  await openDoc(page, { holder: "Maya Chen" });
  expect(await editable(page)).toBe(false);
  await expect(page.getByText("Maya Chen is editing. You can read and comment.")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toHaveCount(0);
  await page.locator(".nebula-editor p").click();
  await page.keyboard.type("x");
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).toBe("Start");
});

test("Take over is shown only with caps.breakLock and makes the editor editable", async ({ page }) => {
  await openDoc(page, { holder: "Maya Chen", caps: { breakLock: false } });
  await expect(page.getByText("Maya Chen is editing.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Take over" })).toHaveCount(0);

  const owner = await page.context().newPage();
  await openDoc(owner, { holder: "Maya Chen", caps: { breakLock: true } });
  const take = owner.getByRole("button", { name: "Take over" });
  await expect(take).toBeVisible();
  await take.click();
  await expect.poll(async () => await editable(owner)).toBe(true);
  expect(await calls(owner)).toContain("breakLock");
  await expect(owner.getByText("Maya Chen is editing.", { exact: false })).toBeHidden();
  await expect(owner.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
});

test("a no_lock answer re-acquires once and the retry saves", async ({ page }) => {
  await openDoc(page, { holder: null });
  await page.evaluate(() => window.nebulaHarness!.failNext("save", "no_lock"));
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
  await page.keyboard.type(" again");
  await page.keyboard.press("Control+s");
  await expect(page.locator("[data-nebula-save-state]")).toHaveText("Saved · version 2");
  const log = await calls(page);
  const tail = log.slice(log.indexOf("save"));
  expect(tail).toEqual(["save", "acquireLock", "save"]);
  expect(await editable(page)).toBe(true);
});

test("the editor becomes editable when the other person releases", async ({ page }) => {
  await openDoc(page, { holder: "Maya Chen", clock: true });
  expect(await editable(page)).toBe(false);
  await page.clock.runFor(config.lock.heartbeatMs);
  await expect.poll(async () => count(await calls(page), "acquireLock")).toBe(2);
  expect(await editable(page)).toBe(false);
  await page.evaluate(() => window.nebulaHarness!.setLockHolder(1, null));
  await page.clock.runFor(config.lock.heartbeatMs);
  await expect.poll(async () => await editable(page)).toBe(true);
  await expect(page.getByText("Maya Chen is editing.", { exact: false })).toBeHidden();
});
