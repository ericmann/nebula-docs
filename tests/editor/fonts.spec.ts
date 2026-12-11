import { expect, test } from "@playwright/test";
import { config } from "../../sp/lib/config";

// Records, on the first animation frame the sheet is visible, which configured families have a loaded face.
test("the three families are loaded before the sheet is shown", async ({ page }) => {
  await page.addInitScript((families: string[]) => {
    const w = window as unknown as { sheetShown?: Record<string, boolean> };
    const loaded = (family: string) =>
      Array.from(document.fonts).some((f) => f.family.replace(/["']/g, "") === family && f.status === "loaded");
    const tick = () => {
      const sheet = document.querySelector<HTMLElement>(".nebula-sheet");
      if (sheet && getComputedStyle(sheet).opacity === "1" && getComputedStyle(sheet).visibility === "visible") {
        const seen: Record<string, boolean> = {};
        for (const family of families) seen[family] = loaded(family);
        w.sheetShown = seen;
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, config.fonts.document);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => (window as unknown as { sheetShown?: unknown }).sheetShown !== undefined, null, { timeout: 15000 });
  const shown = await page.evaluate(() => (window as unknown as { sheetShown: Record<string, boolean> }).sheetShown);
  const expected: Record<string, boolean> = {};
  for (const family of config.fonts.document) expected[family] = true;
  expect(shown).toEqual(expected);
});

test("every font file is fetched from the harness origin", async ({ page, baseURL }) => {
  const fonts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font") fonts.push(r.url());
  });
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.mounted === true);
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#nebula-root")?.dataset.nebulaFonts === "1");
  const origin = new URL(baseURL ?? page.url()).origin;
  expect(fonts.length).toBeGreaterThanOrEqual(config.fonts.document.length);
  for (const url of fonts) {
    expect(new URL(url).origin).toBe(origin);
    expect(url.endsWith(".woff2")).toBe(true);
  }
  const names = fonts.map((u) => u.split("/").pop() ?? "");
  expect(names.some((n) => n.startsWith("source-serif-4-"))).toBe(true);
  expect(names.some((n) => n.startsWith("geist-latin-"))).toBe(true);
  expect(names.some((n) => n.startsWith("geist-mono-"))).toBe(true);
});

test("document text computes to a configured family and not a fallback", async ({ page }) => {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#nebula-root")?.dataset.nebulaFonts === "1");
  await page.evaluate(() => {
    window.nebulaHarness!.editor!.commands.setContent({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Body" }] },
        { type: "codeBlock", content: [{ type: "text", text: "code" }] },
      ],
    });
  });
  const families = await page.evaluate(() => {
    const root = document.querySelector(".nebula-sheet .ProseMirror")!;
    const p = root.querySelector("p")!;
    const pre = root.querySelector("pre")!;
    return { body: getComputedStyle(p).fontFamily, code: getComputedStyle(pre).fontFamily };
  });
  const stack = (s: string) => s.split(",").map((f) => f.trim().replace(/["']/g, ""));
  expect(stack(families.body)).toEqual(["Source Serif 4"]);
  expect(stack(families.code)).toEqual(["Geist Mono"]);
  for (const f of [...stack(families.body), ...stack(families.code)]) expect(config.fonts.document).toContain(f);
});
