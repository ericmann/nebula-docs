import { expect, test, type Page } from "@playwright/test";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type J = Record<string, unknown>;

// A .docx made by the docx package.
async function sampleDocx(): Promise<Buffer> {
  const doc = new Document({
    sections: [{ children: [new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Imported")] }), new Paragraph("Body text.")] }],
  });
  return await Packer.toBuffer(doc);
}

// A library page: the editor harness plus a library mount root and the server-rendered Import button.
async function openLibrary(page: Page, folderId: number | null): Promise<{ calls: { method: string; args: unknown[] }[] }> {
  const record = { calls: [] as { method: string; args: unknown[] }[] };
  await page.exposeFunction("recordCall", (method: string, args: unknown[]) => {
    record.calls.push({ method, args });
  });
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.mounted === true);
  await page.evaluate((folder) => {
    const h = window.nebulaHarness!;
    const server = h.server as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    for (const method of ["createDocument", "importBody"]) {
      const original = server[method]!.bind(server);
      server[method] = async (...args: unknown[]) => {
        await (window as unknown as { recordCall: (m: string, a: unknown[]) => Promise<void> }).recordCall(method, args.map((a) => (typeof a === "string" && a.length > 200 ? "<body>" : a)));
        return await original(...args);
      };
    }
    const actions = document.createElement("div");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.importDocx = "";
    button.dataset.folderId = folder === null ? "" : String(folder);
    button.disabled = true;
    button.textContent = "Import .docx";
    actions.appendChild(button);
    document.body.prepend(actions);
    const root = document.createElement("div");
    root.dataset.nebulaMount = "library";
    document.body.appendChild(root);
    h.mount(root);
  }, folderId);
  return record;
}

async function chooseAndImport(page: Page) {
  const button = page.getByRole("button", { name: "Import .docx" });
  await expect(button).toBeEnabled();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles({ name: "Field notes.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: await sampleDocx() });
  // The import ends by going to the new document.
  await page.waitForURL(/\/d\/\d+\/$/, { timeout: 30_000 });
}

async function openDoc(page: Page, caps: Record<string, boolean> = {}) {
  const content: J[] = [];
  for (let i = 1; i <= 40; i++) content.push({ type: "paragraph", content: [{ type: "text", text: `Paragraph ${i} with enough words to fill a line of the page.` }] });
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    (o: { b: string; caps: Record<string, boolean> }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
          stored = v;
          const head = v.emptyHead("Controls test") as { caps: Record<string, boolean> };
          const all = { ...head.caps, ...o.caps };
          v.setHead(1, { ...head, caps: all, body: o.b });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(all);
          root.dataset.openPanel = "setup";
        },
      });
    },
    { b: body, caps },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const panel = (page: Page) => page.getByRole("complementary", { name: "Page setup" });

test("Import .docx opens a chooser and imports the chosen file", async ({ page }) => {
  const record = await openLibrary(page, null);
  await chooseAndImport(page);
  const created = record.calls.find((c) => c.method === "createDocument");
  expect(created?.args).toEqual(["Field notes", null]);
  const imported = record.calls.find((c) => c.method === "importBody");
  expect(imported?.args[3]).toBe("Field notes.docx");
  expect(page.url()).toMatch(new RegExp(`/d/\\d+/$`));
});

test("the folder's import puts the document in that folder", async ({ page }) => {
  const record = await openLibrary(page, 7);
  await chooseAndImport(page);
  expect(record.calls.find((c) => c.method === "createDocument")?.args).toEqual(["Field notes", 7]);
});

test("Download Word file downloads a docx", async ({ page }) => {
  await openDoc(page);
  const button = panel(page).getByRole("button", { name: "Download Word file (.docx)" });
  await expect(button).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), button.click()]);
  expect(download.suggestedFilename()).toBe("Controls test.docx");
  const bytes = await download.createReadStream().then(
    (stream) =>
      new Promise<Buffer>((resolve) => {
        const parts: Buffer[] = [];
        stream.on("data", (c: Buffer) => parts.push(c));
        stream.on("end", () => resolve(Buffer.concat(parts)));
      }),
  );
  expect(Array.from(bytes.subarray(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
});

test("the export sentence names the current page count", async ({ page }) => {
  await openDoc(page);
  await page.waitForFunction(() => Number(document.getElementById("nebula-root")!.dataset.pageCount ?? "0") > 1);
  const count = Number(await page.locator("#nebula-root").getAttribute("data-page-count"));
  await expect(panel(page).getByText(/^Printing sends/)).toHaveText(
    `Printing sends these ${count} pages as they appear here: same line breaks, same page breaks. The Word file keeps structure, and Word lays it out again with its own fonts.`,
  );
  // The sentence follows the page count.
  await page.locator("#nebula-root .ProseMirror").click();
  await page.keyboard.press("Control+End");
  for (let i = 0; i < 40; i++) await page.keyboard.press("Enter");
  await page.waitForFunction((n) => Number(document.getElementById("nebula-root")!.dataset.pageCount) > n, count);
  const after = Number(await page.locator("#nebula-root").getAttribute("data-page-count"));
  await expect(panel(page).getByText(/^Printing sends/)).toContainText(`these ${after} pages`);
});

test("without caps.exportDoc the download control is absent", async ({ page }) => {
  await openDoc(page, { exportDoc: false });
  await expect(panel(page).getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Download Word file (.docx)" })).toHaveCount(0);
});
