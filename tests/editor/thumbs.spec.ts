import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

const d = config.docDefaults;
const box = pageBox(
  { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil },
  config.page.dpi,
);

// A library mount with two "Recently opened" sheets as the server renders them (sp/components/thumbs.tsx):
// document 1 (in the in-memory server) and document 999 (unknown, so its head fails).
async function openLibrary(page: Page) {
  const body = toAsciiJson({
    schemaVersion: config.body.schemaVersion,
    type: "doc",
    content: [
      { type: "title", content: [{ type: "text", text: "Thumbnail title" }] },
      { type: "paragraph", content: [{ type: "text", text: "First page text of the thumbnail document." }] },
    ],
  });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        v.setHead(1, { ...v.emptyHead("Thumbnail document"), body: b });
      },
    });
    document.addEventListener("DOMContentLoaded", () => {
      const lib = document.createElement("div");
      lib.setAttribute("data-nebula-mount", "library");
      for (const id of ["1", "999"]) {
        const a = document.createElement("a");
        a.className = "thumb";
        a.href = `/d/${id}/`;
        a.dataset.docId = id;
        const sheet = document.createElement("div");
        sheet.className = "thumb-sheet";
        sheet.setAttribute("aria-hidden", "true");
        Object.assign(sheet.style, { width: "155px", height: "201px", overflow: "hidden" });
        const placeholder = document.createElement("div");
        placeholder.className = "thumb-page";
        placeholder.textContent = `Placeholder ${id}`;
        sheet.appendChild(placeholder);
        a.appendChild(sheet);
        lib.appendChild(a);
      }
      document.body.insertBefore(lib, document.body.firstChild);
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".thumb[data-doc-id='1'] .thumb-sheet")?.dataset.thumb === "1", null, {
    timeout: 20_000,
  });
}

const frame = (page: Page, id: string) => page.locator(`.thumb[data-doc-id='${id}'] .thumb-sheet`);

test("a thumbnail shows the first page of the document at the frame's scale", async ({ page }) => {
  await openLibrary(page);
  const copy = frame(page, "1").locator(".nebula-thumb-sheet");
  await expect(copy).toHaveCount(1);
  await expect(copy).toContainText("Thumbnail title");
  await expect(copy).toContainText("First page text of the thumbnail document.");
  const geo = await copy.evaluate((e) => ({ transform: e.style.transform, width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height }));
  const scale = 155 / box.widthPx;
  const applied = Number(/^scale\(([\d.]+)\)$/.exec(geo.transform)?.[1]);
  expect(applied).toBeCloseTo(scale, 5);
  expect(geo.width).toBeCloseTo(box.widthPx * scale, 0);
  expect(geo.height).toBeGreaterThanOrEqual(box.heightPx * scale - 1);
  // The page box and its furniture came along.
  await expect(copy.locator(".nebula-page")).toHaveCount(1);
  await expect(frame(page, "1")).toHaveAttribute("aria-hidden", "true");
  // The layout work area is gone.
  await expect(page.locator(".nebula-thumb-work")).toHaveCount(0);
});

test("the thumbnail is not focusable or editable", async ({ page }) => {
  await openLibrary(page);
  const copy = frame(page, "1").locator(".nebula-thumb-sheet");
  expect(await copy.getAttribute("inert")).toBe("");
  const state = await copy.evaluate((e) => ({
    editable: Array.from(e.querySelectorAll("[contenteditable='true']")).length,
    focusable: Array.from(e.querySelectorAll<HTMLElement>("*")).filter((el) => el.tabIndex >= 0 && !el.closest("[inert]")).length,
    pointer: getComputedStyle(e).pointerEvents,
  }));
  expect(state).toEqual({ editable: 0, focusable: 0, pointer: "none" });
  await copy.locator(".ProseMirror").first().focus().catch(() => undefined);
  expect(await page.evaluate(() => document.activeElement?.closest(".nebula-thumb-sheet") ?? null)).toBeNull();
});

test("a failed head leaves the placeholder", async ({ page }) => {
  await openLibrary(page);
  await expect(frame(page, "999").locator(".thumb-page")).toHaveText("Placeholder 999");
  await expect(frame(page, "999").locator(".nebula-thumb-sheet")).toHaveCount(0);
  expect(await frame(page, "999").getAttribute("data-thumb")).toBeNull();
});
