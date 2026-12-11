import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

type Furniture = { headerText: string; footerKind: string; firstPageDifferent: boolean };

const d = config.docDefaults;
const box = pageBox(
  { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil },
  config.page.dpi,
);

// Two pages: a page break between two paragraphs.
const twoPages = [
  { type: "paragraph", content: [{ type: "text", text: "first page" }] },
  { type: "pageBreak" },
  { type: "paragraph", content: [{ type: "text", text: "second page" }] },
];

async function openDoc(page: Page, furniture: Furniture) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: twoPages });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Furniture test") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  // The furniture travels on the sheet (data-doc-setup) and the plugin repaints on the setup event.
  await page.evaluate((f) => {
    const sheet = document.querySelector<HTMLElement>(".nebula-sheet")!;
    sheet.dataset.docSetup = JSON.stringify(f);
    sheet.dispatchEvent(new CustomEvent("nebula-page-setup"));
  }, furniture);
  await page.waitForFunction(() => document.querySelectorAll(".nebula-pages > .nebula-page").length === 2);
  await page.waitForTimeout(config.paging.debounceMs * 4);
}

const pageEl = (page: Page, n: number) => page.locator(".nebula-pages > .nebula-page").nth(n - 1);

test("page 2 carries the header text", async ({ page }) => {
  await openDoc(page, { headerText: "Tidewater Supply Co. Draft", footerKind: "number_center", firstPageDifferent: true });
  const header = pageEl(page, 2).locator(".nebula-page-header");
  await expect(header).toHaveText("Tidewater Supply Co. Draft");
  const pos = await header.evaluate((h) => {
    const p = h.parentElement!.getBoundingClientRect();
    const r = h.getBoundingClientRect();
    return { top: r.top - p.top, left: r.left - p.left, family: getComputedStyle(h).fontFamily, size: getComputedStyle(h).fontSize };
  });
  expect(pos.top).toBe(Math.round(box.top / 2 - 4));
  expect(pos.left).toBe(box.left);
  expect(pos.family.replace(/["']/g, "")).toBe("Geist");
  expect(pos.size).toBe("11px");
});

test("page 1 has no header when firstPageDifferent is true", async ({ page }) => {
  await openDoc(page, { headerText: "Running head", footerKind: "x_of_y_right", firstPageDifferent: true });
  await expect(pageEl(page, 1).locator(".nebula-page-header")).toHaveCount(0);
  await expect(pageEl(page, 2).locator(".nebula-page-header")).toHaveText("Running head");
});

test("page 1 still shows its page number", async ({ page }) => {
  await openDoc(page, { headerText: "Running head", footerKind: "x_of_y_right", firstPageDifferent: true });
  await expect(pageEl(page, 1).locator(".nebula-page-footer")).toHaveText("1");
  await expect(pageEl(page, 2).locator(".nebula-page-footer")).toHaveText("Page 2 of 2");
});

test("number_center centers the number", async ({ page }) => {
  await openDoc(page, { headerText: "", footerKind: "number_center", firstPageDifferent: false });
  const footer = pageEl(page, 2).locator(".nebula-page-footer");
  await expect(footer).toHaveText("2");
  const geo = await footer.evaluate((f) => {
    const p = f.parentElement!.getBoundingClientRect();
    const r = f.getBoundingClientRect();
    return { align: getComputedStyle(f).textAlign, left: r.left - p.left, right: p.right - r.right, bottom: p.bottom - r.bottom };
  });
  expect(geo.align).toBe("center");
  expect(geo.left).toBe(box.left);
  expect(geo.right).toBe(box.right);
  expect(geo.bottom).toBe(Math.round(box.bottom / 2 - 4));
});

test("x_of_y_right reads Page X of Y", async ({ page }) => {
  await openDoc(page, { headerText: "", footerKind: "x_of_y_right", firstPageDifferent: false });
  await expect(pageEl(page, 1).locator(".nebula-page-footer")).toHaveText("Page 1 of 2");
  const footer = pageEl(page, 2).locator(".nebula-page-footer");
  await expect(footer).toHaveText("Page 2 of 2");
  expect(await footer.evaluate((f) => getComputedStyle(f).textAlign)).toBe("right");
});

test("footer none draws no footer", async ({ page }) => {
  await openDoc(page, { headerText: "Head", footerKind: "none", firstPageDifferent: true });
  await expect(page.locator(".nebula-page-footer")).toHaveCount(0);
  await expect(pageEl(page, 2).locator(".nebula-page-header")).toHaveText("Head");
});

test("furniture is not part of the saved document", async ({ page }) => {
  await openDoc(page, { headerText: "Never saved header", footerKind: "x_of_y_right", firstPageDifferent: false });
  await expect(pageEl(page, 2).locator(".nebula-page-header")).toHaveText("Never saved header");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.keyboard.type(" edited");
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => window.nebulaHarness!.server.saved(1).includes("edited"));
  const body = await page.evaluate(() => window.nebulaHarness!.server.saved(1));
  expect(body).not.toContain("Never saved header");
  expect(body).not.toContain("Page 1 of");
  // The furniture lives outside the editable document.
  expect(await page.locator(".ProseMirror .nebula-page-header, .ProseMirror .nebula-page-footer").count()).toBe(0);
});
