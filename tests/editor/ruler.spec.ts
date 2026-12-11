import { expect, test, type Page } from "@playwright/test";
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";

const d = config.docDefaults;
const letter: PageSetup = {
  paper: "letter",
  orientation: "portrait",
  marginTopMil: d.marginMil,
  marginBottomMil: d.marginMil,
  marginLeftMil: d.marginMil,
  marginRightMil: d.marginMil,
};

// Loads document 1 with the given page setup in its head.
async function openWith(page: Page, setup: PageSetup) {
  await page.addInitScript((s: PageSetup) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Ruler test") as { caps: Record<string, boolean>; setup: Record<string, unknown> };
        v.setHead(1, { ...head, setup: { ...head.setup, page: s } });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, setup);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const bar = (page: Page) => page.locator(".nebula-ruler > .nebula-ruler-bar");

async function margins(page: Page): Promise<number[]> {
  return await bar(page)
    .locator(".nebula-ruler-margin")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
}

test("the ruler is as wide as the page", async ({ page }) => {
  await openWith(page, letter);
  const box = pageBox(letter, config.page.dpi);
  const geo = await page.evaluate(() => {
    const r = document.querySelector(".nebula-ruler-bar")!.getBoundingClientRect();
    const s = document.querySelector(".nebula-sheet")!.getBoundingClientRect();
    return { width: r.width, left: r.left, sheetLeft: s.left, height: r.height };
  });
  expect(geo.width).toBe(box.widthPx);
  expect(geo.left).toBe(geo.sheetLeft);
  expect(geo.height).toBe(20);
});

test("the shaded ends equal the side margins", async ({ page }) => {
  const setup = { ...letter, marginLeftMil: 1250, marginRightMil: 750 };
  await openWith(page, setup);
  const box = pageBox(setup, config.page.dpi);
  expect(await margins(page)).toEqual([box.left, box.right]);
});

test("Letter shows inches and A4 shows centimeters", async ({ page }) => {
  await openWith(page, letter);
  const letterBox = pageBox(letter, config.page.dpi);
  const inches = await bar(page).locator(".nebula-ruler-tick").allTextContents();
  expect(inches).toEqual(Array.from({ length: Math.floor(letterBox.textWidthPx / config.page.dpi) }, (_, i) => String(i + 1)));
  expect(await bar(page).getAttribute("data-unit")).toBe("in");
  const tickWidth = await bar(page).locator(".nebula-ruler-tick").first().evaluate((e) => e.getBoundingClientRect().width);
  expect(tickWidth).toBe(config.page.dpi);

  const a4 = { ...letter, paper: "a4" as const };
  const page2 = await page.context().newPage();
  await openWith(page2, a4);
  const a4Box = pageBox(a4, config.page.dpi);
  const cm = await bar(page2).locator(".nebula-ruler-tick").allTextContents();
  expect(cm.length).toBe(Math.floor(a4Box.textWidthPx / (config.page.dpi / 2.54)));
  expect(cm[0]).toBe("1");
  expect(await bar(page2).getAttribute("data-unit")).toBe("cm");
  const cmWidth = await bar(page2).locator(".nebula-ruler-tick").first().evaluate((e) => e.getBoundingClientRect().width);
  expect(cmWidth).toBeCloseTo(config.page.dpi / 2.54, 1);
  expect((await bar(page2).boundingBox())!.width).toBe(a4Box.widthPx);
});

test("changing the left margin moves the shading", async ({ page }) => {
  await openWith(page, letter);
  const before = await margins(page);
  const wider = { ...letter, marginLeftMil: 1500 };
  const page2 = await page.context().newPage();
  await openWith(page2, wider);
  const after = await margins(page2);
  expect(before[0]).toBe(pageBox(letter, config.page.dpi).left);
  expect(after[0]).toBe(pageBox(wider, config.page.dpi).left);
  expect(after[0]).toBeGreaterThan(before[0]!);
  const textStart = await page2.evaluate(() => {
    const t = document.querySelector(".nebula-ruler-text")!.getBoundingClientRect().left;
    const s = document.querySelector(".nebula-sheet")!.getBoundingClientRect().left;
    return t - s;
  });
  expect(textStart).toBe(pageBox(wider, config.page.dpi).left);
});

test("the ruler is hidden from assistive technology", async ({ page }) => {
  await openWith(page, letter);
  await expect(page.locator(".nebula-ruler")).toHaveAttribute("aria-hidden", "true");
  expect(await page.locator(".nebula-ruler").evaluate((e) => getComputedStyle(e).position)).toBe("sticky");
});
