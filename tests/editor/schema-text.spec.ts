import { expect, test, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.editor != null);
}

// Sets content as JSON and reads it back.
async function roundTrip(page: Page, doc: unknown): Promise<unknown> {
  return await page.evaluate((d) => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.setContent(d as never);
    return ed.getJSON();
  }, doc);
}

const t = (text: string, marks?: unknown[]) => (marks ? { type: "text", text, marks } : { type: "text", text });

test("every text block type round-trips through JSON", async ({ page }) => {
  await open(page);
  const doc = {
    type: "doc",
    attrs: { bodyFont: "Source Serif 4", bodySizePt: 11 },
    content: [
      { type: "title", attrs: { id: "textblock0001", align: "center" }, content: [t("Plan")] },
      { type: "heading", attrs: { id: "textblock0002", align: "left", level: 1 }, content: [t("One")] },
      { type: "heading", attrs: { id: "textblock0003", align: "left", level: 4 }, content: [t("Four")] },
      { type: "paragraph", attrs: { id: "textblock0004", align: "justify" }, content: [t("Body"), { type: "hardBreak" }, t("line")] },
      { type: "blockquote", attrs: { id: "textblock0005" }, content: [{ type: "paragraph", attrs: { id: "textblock0006", align: "left" }, content: [t("Quoted")] }] },
      { type: "codeBlock", attrs: { id: "textblock0007", language: null }, content: [t("let x = 1;")] },
      { type: "horizontalRule", attrs: { id: "textblock0008" } },
      { type: "pageBreak", attrs: { id: "textblock0009" } },
      { type: "paragraph", attrs: { id: "textblock0010", align: "right" }, content: [t("End")] },
    ],
  };
  expect(await roundTrip(page, doc)).toEqual(doc);
});

test("every mark round-trips", async ({ page }) => {
  await open(page);
  const marks = [
    { type: "bold" },
    { type: "italic" },
    { type: "underline" },
    { type: "strike" },
    { type: "subscript" },
    { type: "superscript" },
    { type: "code" },
  ];
  const content = marks.map((m) => t(m.type, [m]));
  const doc = { type: "doc", attrs: { bodyFont: "Source Serif 4", bodySizePt: 11 }, content: [{ type: "paragraph", attrs: { id: null, align: "left" }, content }] };
  const back = (await roundTrip(page, doc)) as { content: { content: { marks: { type: string }[] }[] }[] };
  const types = back.content[0]!.content.map((n) => n.marks.map((m) => m.type).join("+"));
  expect(types).toEqual(marks.map((m) => m.type));
  const link = await roundTrip(page, {
    type: "doc",
    content: [{ type: "paragraph", content: [t("site", [{ type: "link", attrs: { href: "https://example.com/" } }])] }],
  });
  expect(JSON.stringify(link)).toContain('"href":"https://example.com/"');
});

test("a pasted link with a javascript href loses the link", async ({ page }) => {
  await open(page);
  const json = await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.setContent({ type: "doc", content: [{ type: "paragraph" }] });
    ed.commands.focus("end");
    const view = ed.view as unknown as { pasteHTML?: (html: string) => boolean };
    const html = '<p><a href="javascript:alert(1)">bad</a> and <a href="https://example.com/">good</a></p>';
    if (view.pasteHTML) view.pasteHTML(html);
    else ed.commands.insertContent(html);
    return JSON.stringify(ed.getJSON());
  });
  expect(json).toContain("bad");
  expect(json).not.toContain("javascript");
  expect(json).toContain("https://example.com/");
});

test("the schema has no page node", async ({ page }) => {
  await open(page);
  const names = await page.evaluate(() => Object.keys(window.nebulaHarness!.editor!.schema.nodes));
  for (const n of names) expect(n === "pageBreak" || !/page/i.test(n)).toBe(true);
  expect(names).toContain("pageBreak");
});

test("pageBreak is an atom", async ({ page }) => {
  await open(page);
  const atom = await page.evaluate(() => window.nebulaHarness!.editor!.schema.nodes.pageBreak!.isAtom);
  expect(atom).toBe(true);
});
