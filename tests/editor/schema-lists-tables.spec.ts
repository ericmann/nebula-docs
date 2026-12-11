import { expect, test, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.editor != null);
}

async function roundTrip(page: Page, doc: unknown): Promise<string> {
  return await page.evaluate((d) => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.setContent(d as never);
    return JSON.stringify(ed.getJSON());
  }, doc);
}

const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

test("bulleted, numbered and check lists round-trip with nesting", async ({ page }) => {
  await open(page);
  const doc = {
    type: "doc",
    content: [
      { type: "bulletList", content: [{ type: "listItem", content: [p("a"), { type: "bulletList", content: [{ type: "listItem", content: [p("a.1"), { type: "orderedList", content: [{ type: "listItem", content: [p("a.1.i")] }] }] }] }] }] },
      { type: "orderedList", content: [{ type: "listItem", content: [p("one")] }, { type: "listItem", content: [p("two")] }] },
      { type: "taskList", content: [{ type: "taskItem", attrs: { checked: false }, content: [p("todo"), { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p("sub")] }] }] }] },
    ],
  };
  const json = await roundTrip(page, doc);
  const back = JSON.parse(json);
  const types = (n: { type: string; content?: unknown[] }): string => n.type + (n.content ? "(" + (n.content as { type: string }[]).map(types).join(",") + ")" : "");
  expect(back.content.map(types)).toEqual(doc.content.map(types as never));
  expect(json).toContain("a.1.i");
});

test("Tab nests a list item and Shift+Tab lifts it", async ({ page }) => {
  await open(page);
  await roundTrip(page, { type: "doc", content: [{ type: "bulletList", content: [{ type: "listItem", content: [p("first")] }, { type: "listItem", content: [p("second")] }] }] });
  await page.locator(".nebula-editor li", { hasText: "second" }).click();
  await page.keyboard.press("Tab");
  const nested = await page.evaluate(() => JSON.stringify(window.nebulaHarness!.editor!.getJSON()));
  expect(nested).toMatch(/"first".*"bulletList".*"second"/);
  await page.keyboard.press("Shift+Tab");
  const lifted = await page.evaluate(() => window.nebulaHarness!.editor!.getJSON());
  expect((lifted.content![0]!.content as unknown[]).length).toBe(2);
});

test("a table with a header row round-trips", async ({ page }) => {
  await open(page);
  const doc = {
    type: "doc",
    content: [
      {
        type: "table",
        content: [
          { type: "tableRow", content: [{ type: "tableHeader", content: [p("Region")] }, { type: "tableHeader", content: [p("Q1")] }] },
          { type: "tableRow", content: [{ type: "tableCell", content: [p("North")] }, { type: "tableCell", content: [p("10")] }] },
        ],
      },
    ],
  };
  const back = JSON.parse(await roundTrip(page, doc));
  expect(back.content[0].type).toBe("table");
  expect(back.content[0].content[0].content.map((c: { type: string }) => c.type)).toEqual(["tableHeader", "tableHeader"]);
  expect(back.content[0].content[1].content.map((c: { type: string }) => c.type)).toEqual(["tableCell", "tableCell"]);
});

test("merged cells keep colspan and rowspan", async ({ page }) => {
  await open(page);
  const doc = {
    type: "doc",
    content: [
      {
        type: "table",
        content: [
          { type: "tableRow", content: [{ type: "tableCell", attrs: { colspan: 2, rowspan: 1 }, content: [p("wide")] }, { type: "tableCell", attrs: { colspan: 1, rowspan: 2 }, content: [p("tall")] }] },
          { type: "tableRow", content: [{ type: "tableCell", content: [p("a")] }, { type: "tableCell", content: [p("b")] }] },
        ],
      },
    ],
  };
  const back = JSON.parse(await roundTrip(page, doc));
  const first = back.content[0].content[0].content;
  expect(first[0].attrs.colspan).toBe(2);
  expect(first[1].attrs.rowspan).toBe(2);
});

test("a checked task item stays checked", async ({ page }) => {
  await open(page);
  const back = JSON.parse(await roundTrip(page, { type: "doc", content: [{ type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p("done")] }] }] }));
  expect(back.content[0].content[0].attrs.checked).toBe(true);
});
