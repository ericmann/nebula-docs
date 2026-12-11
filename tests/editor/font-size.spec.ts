import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type J = { type: string; attrs?: Record<string, unknown>; content?: J[] };

// Loads document 1 with the given doc attributes before mount (see tests/editor/editor-core.spec.ts).
async function openDoc(page: Page, attrs: Record<string, unknown> | null) {
  const doc: Record<string, unknown> = { schemaVersion: config.body.schemaVersion, type: "doc" };
  if (attrs) doc.attrs = attrs;
  doc.content = [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Heading" }] },
    { type: "paragraph", content: [{ type: "text", text: "Body words" }] },
  ];
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Font test") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, toAsciiJson(doc));
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

async function docAttrs(page: Page): Promise<Record<string, unknown>> {
  return ((await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J).attrs ?? {};
}

async function rendered(page: Page, selector: string): Promise<{ family: string; sizePx: number }> {
  return await page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(".nebula-editor " + sel)!;
    const cs = getComputedStyle(el);
    return { family: cs.fontFamily, sizePx: parseFloat(cs.fontSize) };
  }, selector);
}

// CSS fixes 1pt at 4/3 px.
const ptToPx = (pt: number) => (pt * 4) / 3;

test("the Font select lists exactly the configured fonts", async ({ page }) => {
  await openDoc(page, null);
  const font = page.getByRole("combobox", { name: "Font", exact: true });
  expect(await font.locator("option").allTextContents()).toEqual(config.fonts.document);
  const size = page.getByRole("combobox", { name: "Size in points" });
  expect(await size.locator("option").allTextContents()).toEqual(config.fonts.sizesPt.map(String));
  await expect(font).toHaveValue(config.docDefaults.bodyFont);
  await expect(size).toHaveValue(String(config.docDefaults.bodySizePt));
});

test("choosing a font changes the doc attribute and the rendered font-family", async ({ page }) => {
  await openDoc(page, null);
  const target = config.fonts.document[1]!;
  await page.getByRole("combobox", { name: "Font", exact: true }).selectOption(target);
  expect((await docAttrs(page)).bodyFont).toBe(target);
  expect((await rendered(page, "p")).family).toContain(target);
});

test("choosing a size changes the doc attribute and the rendered size", async ({ page }) => {
  await openDoc(page, null);
  const sizes = config.fonts.sizesPt;
  const target = sizes[sizes.length - 2]!;
  const headingBefore = (await rendered(page, "[data-level='1']")).sizePx;
  await page.getByRole("combobox", { name: "Size in points" }).selectOption(String(target));
  expect((await docAttrs(page)).bodySizePt).toBe(target);
  expect((await rendered(page, "p")).sizePx).toBeCloseTo(ptToPx(target), 1);
  // Headings keep their own size.
  expect((await rendered(page, "[data-level='1']")).sizePx).toBeCloseTo(headingBefore, 1);
});

test("undo restores the previous font", async ({ page }) => {
  await openDoc(page, null);
  const before = config.docDefaults.bodyFont;
  const target = config.fonts.document.find((f) => f !== before)!;
  const font = page.getByRole("combobox", { name: "Font", exact: true });
  await font.selectOption(target);
  expect((await docAttrs(page)).bodyFont).toBe(target);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.undo());
  expect((await docAttrs(page)).bodyFont).toBe(before);
  await expect(font).toHaveValue(before);
  expect((await rendered(page, "p")).family).toContain(before);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.redo());
  expect((await docAttrs(page)).bodyFont).toBe(target);
});

test("the attributes survive a JSON round trip", async ({ page }) => {
  const font = config.fonts.document[2]!;
  const size = config.fonts.sizesPt[0]!;
  await openDoc(page, { bodyFont: font, bodySizePt: size });
  expect(await docAttrs(page)).toMatchObject({ bodyFont: font, bodySizePt: size });
  await expect(page.getByRole("combobox", { name: "Font", exact: true })).toHaveValue(font);
  await expect(page.getByRole("combobox", { name: "Size in points" })).toHaveValue(String(size));
  expect((await rendered(page, "p")).sizePx).toBeCloseTo(ptToPx(size), 1);
  const back = await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const json = JSON.parse(JSON.stringify(ed.getJSON()));
    ed.commands.setContent(json);
    return ed.getJSON();
  });
  expect((back as J).attrs).toMatchObject({ bodyFont: font, bodySizePt: size });
});
