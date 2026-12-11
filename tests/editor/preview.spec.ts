import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type J = Record<string, unknown>;
const p = (t: string): J => ({ type: "paragraph", content: [{ type: "text", text: t }] });
const body = (content: J[]) => toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });

function paragraphs(count: number, word: string): J[] {
  const out: J[] = [];
  for (let i = 1; i <= count; i++) {
    const ws: string[] = [];
    for (let w = 1; w <= 40; w++) ws.push(`${word}${i}x${w}`);
    out.push(p(ws.join(" ")));
  }
  return out;
}

// Document 1 has revision 2 (the old text, long enough for two pages) and revision 3 (the head); a preview mount
// for revision 2 is added to the harness page.
async function openPreview(page: Page) {
  const old = body([p("Old version text"), ...paragraphs(18, "old")]);
  const head = body([p("Current head text")]);
  await page.addInitScript(
    (b: { old: string; head: string }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
          stored = v;
          const base = v.emptyHead("Preview test");
          v.setHead(1, { ...base, rev: 2, body: b.old });
          v.setHead(1, { ...base, rev: 3, body: b.head });
        },
      });
      document.addEventListener("DOMContentLoaded", () => {
        const mount = document.createElement("div");
        mount.id = "preview-root";
        mount.setAttribute("data-nebula-mount", "preview");
        mount.dataset.docId = "1";
        mount.dataset.rev = "2";
        document.body.insertBefore(mount, document.body.firstChild);
        document.getElementById("nebula-root")?.remove();
      });
    },
    { old, head },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("preview-root")?.dataset.nebulaLoaded === "1");
  await page.waitForFunction(() => Number(document.getElementById("preview-root")?.dataset.pageCount ?? "0") > 1, null, { timeout: 10_000 });
}

const preview = (page: Page) => page.locator("#preview-root");

test("the preview shows the body of the requested revision", async ({ page }) => {
  await openPreview(page);
  await expect(preview(page).locator(".ProseMirror")).toContainText("Old version text");
  await expect(preview(page).locator(".ProseMirror")).not.toContainText("Current head text");
  await expect(preview(page).locator(".nebula-preview-line")).toHaveText("Read-only preview");
});

test("the preview is not editable", async ({ page }) => {
  await openPreview(page);
  await expect(preview(page).locator(".ProseMirror")).toHaveAttribute("contenteditable", "false");
  await expect(preview(page).locator(".nebula-toolbar, .nebula-outline")).toHaveCount(0);
  await preview(page).locator(".ProseMirror p").first().click();
  await page.keyboard.type("typed");
  await expect(preview(page).locator(".ProseMirror")).not.toContainText("typed");
});

test("the preview acquires no lock and saves nothing", async ({ page }) => {
  await openPreview(page);
  await preview(page).locator(".ProseMirror p").first().click();
  await page.keyboard.press("Control+s");
  await page.waitForTimeout(config.save.idleMs + 300);
  const calls = await page.evaluate(() => window.nebulaHarness!.calls());
  expect(calls).toContain("readSnapshot");
  for (const forbidden of ["acquireLock", "heartbeat", "save", "readHead"]) expect(calls).not.toContain(forbidden);
});

test("the preview is paginated like the editor", async ({ page }) => {
  await openPreview(page);
  const count = Number(await preview(page).getAttribute("data-page-count"));
  expect(count).toBeGreaterThan(1);
  await expect(preview(page).locator(".nebula-pages > .nebula-page")).toHaveCount(count);
  await expect(preview(page).locator(".nebula-paging")).toHaveCount(1);
});
