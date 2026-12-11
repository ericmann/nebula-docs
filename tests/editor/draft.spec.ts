import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string | null) => void;
  server: { save: (...a: unknown[]) => Promise<unknown> };
};

type Opts = { lock: boolean; library?: boolean };

// Loads document 1 (rev 1, title "Draft test", body "Start") before mount. With `lock` the harness user holds the
// editing lock, so saves succeed; without it every save is refused (no_lock) and the draft stays in the buffer.
// With `library` a library mount is added to the page as well. Save start times go to window.saveStarts.
async function openDoc(page: Page, opts: Opts) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }] });
  await page.addInitScript(
    ({ b, o }: { b: string; o: Opts }) => {
      let stored: unknown;
      const w = window as unknown as { saveStarts: number[] };
      w.saveStarts = [];
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Draft test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          if (o.lock) v.setLockHolder(1, "You");
          const real = v.server.save.bind(v.server);
          v.server.save = async (...args: unknown[]) => {
            w.saveStarts.push(Date.now());
            return await real(...args);
          };
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
          if (o.library) {
            const lib = document.createElement("div");
            lib.id = "library";
            lib.dataset.nebulaMount = "library";
            document.body.insertBefore(lib, document.body.firstChild);
          }
        },
      });
    },
    { b: body, o: opts },
  );
  await page.goto("harness/index.html");
  await waitLoaded(page);
}

async function waitLoaded(page: Page) {
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

async function typeAtEnd(page: Page, text: string) {
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
  await page.keyboard.type(text);
}

type Row = { docId: number; body: string; baseRev: number; title: string; wordCount: number; atMs: number };

// Reads the buffered draft of `docId` straight from IndexedDB (the app has created the database by now).
async function draftOf(page: Page, docId: number): Promise<Row | null> {
  return await page.evaluate(
    (id) =>
      new Promise<Row | null>((resolve) => {
        const req = indexedDB.open("nebula-drafts");
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("drafts")) {
            db.close();
            resolve(null);
            return;
          }
          const get = db.transaction("drafts").objectStore("drafts").get(id);
          get.onsuccess = () => {
            db.close();
            resolve((get.result as Row | undefined) ?? null);
          };
        };
        req.onerror = () => resolve(null);
      }),
    docId,
  );
}

const editorText = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.editor!.getText());
const starts = async (page: Page) => await page.evaluate(() => (window as unknown as { saveStarts: number[] }).saveStarts.length);
const slack = config.save.idleMs * 4;

test("an unsaved change is in the buffer before the save fires", async ({ page }) => {
  await openDoc(page, { lock: true });
  await typeAtEnd(page, " extra");
  await expect.poll(async () => (await draftOf(page, 1))?.body ?? "", { timeout: config.save.idleMs / 2 }).toContain("Start extra");
  expect(await starts(page)).toBe(0);
  const row = (await draftOf(page, 1))!;
  expect(row).toMatchObject({ baseRev: 1, title: "Draft test", wordCount: 2 });
  expect(row.body.startsWith(`{"schemaVersion":${config.body.schemaVersion},"type":"doc",`)).toBe(true);
});

test("a successful save clears the buffer", async ({ page }) => {
  await openDoc(page, { lock: true });
  await typeAtEnd(page, " kept");
  await expect.poll(async () => (await draftOf(page, 1)) !== null).toBe(true);
  await expect(page.locator("[data-nebula-save-state]")).toHaveText("Saved · version 2", { timeout: slack });
  await expect.poll(async () => await draftOf(page, 1)).toBeNull();
});

async function leaveDraft(page: Page, text: string) {
  await typeAtEnd(page, text);
  await expect.poll(async () => (await draftOf(page, 1))?.body ?? "").toContain(text.trim());
}

test("reopening with a buffered draft offers Restore and Discard", async ({ page }) => {
  await openDoc(page, { lock: false });
  await leaveDraft(page, " lost words");
  await page.reload();
  await waitLoaded(page);
  const dialog = page.getByRole("dialog", { name: "Unsaved text on this device" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Restore unsaved text" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Discard" })).toBeVisible();
  await expect(dialog).toContainText("3 words");
  expect(await editorText(page)).toBe("Start");
});

test("Restore puts the draft text in the editor", async ({ page }) => {
  await openDoc(page, { lock: false });
  await leaveDraft(page, " lost words");
  await page.reload();
  await waitLoaded(page);
  await page.getByRole("button", { name: "Restore unsaved text" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await editorText(page)).toBe("Start lost words");
  // The restored text is a change: it is buffered again and goes to the server on the next save.
  expect((await draftOf(page, 1))?.baseRev).toBe(1);
});

test("Discard clears the buffer and keeps the head", async ({ page }) => {
  await openDoc(page, { lock: false });
  await leaveDraft(page, " lost words");
  await page.reload();
  await waitLoaded(page);
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await editorText(page)).toBe("Start");
  await expect.poll(async () => await draftOf(page, 1)).toBeNull();
  await page.reload();
  await waitLoaded(page);
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the library notice names the newest draft", async ({ page }) => {
  await openDoc(page, { lock: false, library: true });
  await expect(page.locator("#library [role=status]")).toHaveCount(0);
  // An older draft of another document, written straight into the store.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open("nebula-drafts");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("drafts", "readwrite");
          tx.objectStore("drafts").put({ docId: 7, body: "{}", baseRev: 3, title: "Older plan", wordCount: 9, atMs: 1000 });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  await leaveDraft(page, " lost words");
  await page.reload();
  await waitLoaded(page);
  const notice = page.locator("#library").getByRole("status");
  await expect(notice).toContainText("Unsaved text on this device.");
  await expect(notice).toContainText('"Draft test" has 3 words that never reached the server (');
  await expect(notice.getByRole("link", { name: "Review" })).toHaveAttribute("href", "/d/1/");
  // Discard drops the newest; the notice then names the next one.
  await page.keyboard.press("Escape");
  await notice.getByRole("button", { name: "Discard" }).click();
  await expect(page.locator("#library").getByRole("status")).toContainText('"Older plan" has 9 words');
  expect(await draftOf(page, 1)).toBeNull();
});
