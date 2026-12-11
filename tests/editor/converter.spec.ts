import { expect, test, type Page, type Request } from "@playwright/test";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";

type Converted = { output: string | number[]; files: { name: string; size: number }[] };

declare global {
  interface Window {
    nebulaConverter?: {
      convert: (r: unknown) => Promise<{ output: Uint8Array | string; files: { name: string; bytes: Uint8Array }[] }>;
      events: boolean[];
    };
  }
}

const isConverterFile = (url: string) => /\/(convert-worker\.js|pandoc\.wasm)$/.test(new URL(url).pathname);

async function openPage(page: Page, requests: string[] = []) {
  page.on("request", (r: Request) => requests.push(r.url()));
  await page.goto("harness/converter.html");
  await page.waitForFunction(() => window.nebulaConverter !== undefined);
}

// A .docx made by the docx package, not by the converter under test.
async function sampleDocx(): Promise<number[]> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Quarterly report")] }),
          new Paragraph({ children: [new TextRun("Sales rose in every region.")] }),
        ],
      },
    ],
  });
  return Array.from(new Uint8Array(await Packer.toBuffer(doc)));
}

// Runs convert in the page; Uint8Array output comes back as a number array, files as names and sizes.
async function run(page: Page, request: { from: string; to: string; input: string | number[] }): Promise<Converted> {
  return await page.evaluate(async (req) => {
    const input = typeof req.input === "string" ? req.input : new Uint8Array(req.input);
    const out = await window.nebulaConverter!.convert({ from: req.from, to: req.to, input, files: [], referenceDoc: null });
    return {
      output: typeof out.output === "string" ? out.output : Array.from(out.output),
      files: out.files.map((f) => ({ name: f.name, size: f.bytes.length })),
    };
  }, request);
}

test("the worker and binary are not requested until the first conversion", async ({ page }) => {
  const requests: string[] = [];
  await openPage(page, requests);
  await page.waitForTimeout(500);
  expect(requests.filter(isConverterFile)).toEqual([]);
  await run(page, { from: "html", to: "html", input: "<p>Hello</p>" });
  const names = requests.filter(isConverterFile).map((u) => new URL(u).pathname.split("/").pop());
  expect(names).toContain("convert-worker.js");
  expect(names).toContain("pandoc.wasm");
});

test("the progress line shows during the first load and not the second", async ({ page }) => {
  await openPage(page);
  const line = page.getByRole("status");
  await expect(line).toBeHidden();
  await page.evaluate(() => {
    void window.nebulaConverter!.convert({ from: "html", to: "html", input: "<p>One</p>", files: [], referenceDoc: null });
  });
  await expect(line).toBeVisible();
  await expect(line).toHaveText("Preparing the converter (one time)");
  await expect(line).toBeHidden({ timeout: 30_000 });
  await run(page, { from: "html", to: "html", input: "<p>Two</p>" });
  await expect(line).toBeHidden();
  expect(await page.evaluate(() => window.nebulaConverter!.events)).toEqual([true, false]);
});

test("html converts to a docx archive", async ({ page }) => {
  await openPage(page);
  const out = await run(page, { from: "html", to: "docx", input: "<h1>Title</h1><p>Body text.</p>" });
  expect(Array.isArray(out.output)).toBe(true);
  const bytes = out.output as number[];
  // A zip archive: "PK\x03\x04", holding word/document.xml.
  expect(bytes.slice(0, 4)).toEqual([0x50, 0x4b, 0x03, 0x04]);
  expect(Buffer.from(bytes).includes(Buffer.from("word/document.xml"))).toBe(true);
});

test("a docx converts to html", async ({ page }) => {
  await openPage(page);
  const out = await run(page, { from: "docx", to: "html", input: await sampleDocx() });
  expect(typeof out.output).toBe("string");
  const html = out.output as string;
  expect(html).toMatch(/<h1[^>]*>Quarterly report<\/h1>/);
  expect(html).toContain("<p>Sales rose in every region.</p>");
});

test("garbage bytes reject with unreadable", async ({ page }) => {
  await openPage(page);
  const codes = await page.evaluate(async () => {
    const out: string[] = [];
    const inputs = [new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]), new Uint8Array([0x50, 0x4b, 0x03, 0x04, 9, 9, 9, 9, 9, 9, 9, 9])];
    for (const input of inputs) {
      try {
        await window.nebulaConverter!.convert({ from: "docx", to: "html", input, files: [], referenceDoc: null });
        out.push("converted");
      } catch (e) {
        out.push((e as { code: string }).code);
      }
    }
    // The converter still works afterwards.
    const ok = await window.nebulaConverter!.convert({ from: "html", to: "html", input: "<p>After</p>", files: [], referenceDoc: null });
    out.push(typeof ok.output === "string" && ok.output.includes("After") ? "ok" : "broken");
    return out;
  });
  expect(codes).toEqual(["unreadable", "unreadable", "ok"]);
});

test("no request leaves the harness origin during a conversion", async ({ page }) => {
  const requests: string[] = [];
  await openPage(page, requests);
  const origin = new URL(page.url()).origin;
  const before = requests.length;
  await run(page, { from: "docx", to: "html", input: await sampleDocx() });
  await run(page, { from: "html", to: "docx", input: "<p>Out</p>" });
  const during = requests.slice(before);
  expect(during.length).toBeGreaterThan(0);
  for (const url of during) expect(new URL(url).origin).toBe(origin);
  // Only the worker and its binary are fetched.
  expect(during.filter((u) => !isConverterFile(u))).toEqual([]);
});
