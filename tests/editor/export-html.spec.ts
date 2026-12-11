import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
};

type Json = Record<string, unknown>;
const text = (t: string, marks?: Json[]): Json => (marks ? { type: "text", text: t, marks } : { type: "text", text: t });
const para = (id: string, content: Json[], attrs: Json = {}): Json => ({ type: "paragraph", attrs: { id, ...attrs }, content });
const cell = (type: string, id: string, t: string, attrs: Json = {}): Json => ({ type, attrs: { id, ...attrs }, content: [para(id + "p", [text(t)])] });

// Mounts document 1 with the given content (and threads), holding the lock.
async function openDoc(page: Page, content: Json[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    ({ b }: { b: string }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Export test") as Json;
          v.setHead(1, { ...head, body: b });
          v.setLockHolder(1, "You");
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
    },
    { b: body },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

// Exports and parses the HTML in the page; returns a summary computed by fn over the parsed document.
async function exported<T>(page: Page, fn: string): Promise<{ html: string; files: { name: string; size: number }[]; result: T }> {
  return await page.evaluate(async (src) => {
    const out = await window.nebulaHarness!.exportHtml();
    const parsed = new DOMParser().parseFromString(out.html, "text/html");
    const f = new Function("doc", src) as (d: Document) => unknown;
    return { html: out.html, files: out.files.map((x) => ({ name: x.name, size: x.bytes.length })), result: f(parsed) as T };
  }, fn);
}

test("headings, lists and tables are exported with their structure", async ({ page }) => {
  await openDoc(page, [
    { type: "title", attrs: { id: "t1" }, content: [text("Annual plan")] },
    { type: "heading", attrs: { id: "h1", level: 1 }, content: [text("Goals")] },
    { type: "heading", attrs: { id: "h2", level: 3 }, content: [text("Detail")] },
    para("p1", [text("Centered", [{ type: "bold" }])], { align: "center" }),
    {
      type: "bulletList",
      attrs: { id: "l1" },
      content: [
        {
          type: "listItem",
          attrs: { id: "li1" },
          content: [para("li1p", [text("Outer")]), { type: "orderedList", attrs: { id: "l2", start: 1 }, content: [{ type: "listItem", attrs: { id: "li2" }, content: [para("li2p", [text("Inner")])] }] }],
        },
      ],
    },
    {
      type: "taskList",
      attrs: { id: "tl" },
      content: [
        { type: "taskItem", attrs: { id: "ti1", checked: true }, content: [para("ti1p", [text("Done")])] },
        { type: "taskItem", attrs: { id: "ti2", checked: false }, content: [para("ti2p", [text("Open")])] },
      ],
    },
    {
      type: "table",
      attrs: { id: "tb" },
      content: [
        { type: "tableRow", attrs: { id: "r1" }, content: [cell("tableHeader", "c1", "Name"), cell("tableHeader", "c2", "Count")] },
        { type: "tableRow", attrs: { id: "r2" }, content: [cell("tableCell", "c3", "Apples"), cell("tableCell", "c4", "3")] },
      ],
    },
    { type: "pageBreak", attrs: { id: "pb" } },
    para("p2", [text("After the break")]),
  ]);
  const { result } = await exported<Json>(
    page,
    `const b = doc.body;
     return {
       title: b.querySelector("p.title")?.textContent,
       h1: b.querySelector("h1")?.textContent, h3: b.querySelector("h3")?.textContent,
       centered: b.querySelector("p[style*=center] strong")?.textContent,
       nested: b.querySelector("ul > li > ol > li > p")?.textContent,
       tasks: Array.from(b.querySelectorAll("ul.task-list > li")).map((li) => [li.querySelector("input[type=checkbox]")?.hasAttribute("checked"), li.textContent.trim()]),
       head: Array.from(b.querySelectorAll("table > thead > tr > th")).map((c) => c.textContent),
       body: Array.from(b.querySelectorAll("table > tbody > tr > td")).map((c) => c.textContent),
       pageBreak: b.querySelectorAll("div.page-break[data-custom-style]").length,
       order: Array.from(b.children).map((c) => c.tagName.toLowerCase()),
     };`,
  );
  expect(result).toEqual({
    title: "Annual plan",
    h1: "Goals",
    h3: "Detail",
    centered: "Centered",
    nested: "Inner",
    tasks: [
      [true, "Done"],
      [false, "Open"],
    ],
    head: ["Name", "Count"],
    body: ["Apples", "3"],
    pageBreak: 1,
    order: ["div", "h1", "h3", "p", "ul", "ul", "table", "div", "p"],
  });
});

test("merged cells keep their spans", async ({ page }) => {
  await openDoc(page, [
    {
      type: "table",
      attrs: { id: "tb" },
      content: [
        { type: "tableRow", attrs: { id: "r1" }, content: [cell("tableHeader", "c1", "Wide", { colspan: 2 })] },
        { type: "tableRow", attrs: { id: "r2" }, content: [cell("tableCell", "c2", "Tall", { rowspan: 2 }), cell("tableCell", "c3", "b")] },
        { type: "tableRow", attrs: { id: "r3" }, content: [cell("tableCell", "c4", "c")] },
      ],
    },
  ]);
  const { result } = await exported<Json>(
    page,
    `return {
       th: [doc.querySelector("thead th")?.getAttribute("colspan"), doc.querySelector("thead th")?.textContent],
       td: [doc.querySelector("tbody td")?.getAttribute("rowspan"), doc.querySelector("tbody td")?.textContent],
       rows: doc.querySelectorAll("tbody tr").length,
       plain: doc.querySelectorAll("td[colspan], td[rowspan='1']").length,
     };`,
  );
  expect(result).toEqual({ th: ["2", "Wide"], td: ["2", "Tall"], rows: 2, plain: 0 });
});

test("footnotes are exported in reference order", async ({ page }) => {
  const ref = (noteId: string): Json => ({ type: "footnoteRef", attrs: { noteId } });
  const note = (noteId: string, t: string): Json => ({ type: "footnote", attrs: { id: "f" + noteId, noteId }, content: [para("fp" + noteId, [text(t)])] });
  await openDoc(page, [
    para("p1", [text("First"), ref("nb"), text(" then"), ref("na"), text(" again"), ref("nb")]),
    { type: "footnotes", attrs: { id: "fs" }, content: [note("nb", "Note B"), note("na", "Note A")] },
  ]);
  const { result } = await exported<Json>(
    page,
    `return {
       refs: Array.from(doc.querySelectorAll("p a.footnote-ref[role=doc-noteref]")).map((a) => [a.getAttribute("href"), a.textContent]),
       ids: Array.from(doc.querySelectorAll("a.footnote-ref")).map((a) => a.id),
       notes: Array.from(doc.querySelectorAll("section.footnotes[role=doc-endnotes] > ol > li")).map((li) => [li.id, li.textContent]),
     };`,
  );
  expect(result).toEqual({
    refs: [
      ["#fn1", "1"],
      ["#fn2", "2"],
      ["#fn1", "1"],
    ],
    ids: ["fnref1", "fnref2", "fnref1-2"],
    notes: [
      ["fn1", "Note B"],
      ["fn2", "Note A"],
    ],
  });
});

test("comment highlights and page furniture are absent", async ({ page }) => {
  await openDoc(page, [para("blockaaa0001", [text("A sentence with a comment on it.")]), para("blockaaa0002", [text("Second.")])]);
  await page.evaluate(() =>
    window.nebulaHarness!.editor!.commands.setCommentThreads([
      {
        id: 1,
        anchor: { blockId: "blockaaa0001", start: 2, end: 10, quote: "sentence" },
        open: true,
        authorName: "Dev Okafor",
        createdAt: 1,
        canResolve: true,
        comments: [{ id: 1, authorName: "Dev Okafor", body: "Hi", createdAt: 1, edited: false, deleted: false, mine: false, canDelete: false }],
      },
    ]),
  );
  await expect(page.locator(".nebula-editor .nebula-comment-highlight")).toHaveCount(1);
  const { html, result } = await exported<Json>(
    page,
    `return {
       highlights: doc.querySelectorAll("[data-thread-id], .nebula-comment-highlight, mark").length,
       ids: doc.querySelectorAll("[data-id]").length,
       furniture: doc.querySelectorAll("[class*=nebula], header, footer").length,
       editable: doc.querySelectorAll("[contenteditable]").length,
       text: Array.from(doc.body.children).map((c) => c.textContent),
     };`,
  );
  expect(result).toEqual({ highlights: 0, ids: 0, furniture: 0, editable: 0, text: ["A sentence with a comment on it.", "Second."] });
  expect(html).not.toContain("Dev Okafor");
  expect(html).not.toMatch(/Page \d/);
});

test("images are exported as files", async ({ page }) => {
  await page.goto("harness/index.html?fixture=images");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  const expected = await page.evaluate(() => {
    const ids = new Set<number>();
    window.nebulaHarness!.editor!.state.doc.descendants((n) => {
      if (n.type.name === "image") ids.add(Number(n.attrs.imageId));
      return true;
    });
    return Array.from(ids).sort((a, b) => a - b);
  });
  expect(expected.length).toBeGreaterThan(0);
  const { files, result } = await exported<string[]>(page, `return Array.from(doc.querySelectorAll("img")).map((i) => i.getAttribute("src"));`);
  expect(files.map((f) => f.name)).toEqual(expected.map((id) => `image-${id}.png`));
  for (const f of files) expect(f.size).toBeGreaterThan(0);
  // Every img points at one of the files, never at a URL.
  for (const src of result) expect(files.map((f) => f.name)).toContain(src);
});
