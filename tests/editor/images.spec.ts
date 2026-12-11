import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { pageBox } from "../../sp/lib/pagesetup";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
};

type J = { type: string; attrs?: Record<string, unknown>; content?: J[] };

// Loads document 1 ("Start") before mount (see tests/editor/editor-core.spec.ts).
async function openDoc(page: Page) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }] });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: Harness) => {
        stored = v;
        const head = v.emptyHead("Images test") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

// A real PNG of the given size, drawn by the page's canvas.
async function png(page: Page, width: number, height: number): Promise<Buffer> {
  const b64 = await page.evaluate(
    ({ w, h }) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#3D4EE8";
      ctx.fillRect(0, 0, w, h);
      return c.toDataURL("image/png").split(",")[1]!;
    },
    { w: width, h: height },
  );
  return Buffer.from(b64, "base64");
}

async function insertFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("menu", { name: "Insert" }).getByText("Image", { exact: true }).click()]);
  expect(await chooser.element().getAttribute("accept")).toBe(config.image.types.join(","));
  await chooser.setFiles(file);
}

async function images(page: Page): Promise<J[]> {
  const doc = (await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J;
  const out: J[] = [];
  const walk = (n: J) => {
    if (n.type === "image") out.push(n);
    for (const c of n.content ?? []) walk(c);
  };
  walk(doc);
  return out;
}

const calls = async (page: Page) => await page.evaluate(() => window.nebulaHarness!.calls());
const textWidth = () => {
  const m = config.docDefaults.marginMil;
  return pageBox({ paper: config.docDefaults.paper, orientation: config.docDefaults.orientation, marginTopMil: m, marginBottomMil: m, marginLeftMil: m, marginRightMil: m }, config.page.dpi).textWidthPx;
};

async function selectImage(page: Page) {
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    let pos = -1;
    ed.state.doc.descendants((n, at) => {
      if (pos < 0 && n.type.name === "image") pos = at;
    });
    ed.chain().focus().setNodeSelection(pos).run();
  });
  await expect(page.getByRole("slider", { name: "Image width" })).toBeVisible();
}

test("inserting a PNG uploads it and adds an image node with its id", async ({ page }) => {
  await openDoc(page);
  await insertFile(page, { name: "chart.png", mimeType: "image/png", buffer: await png(page, 120, 60) });
  await expect.poll(async () => (await images(page)).length).toBe(1);
  const node = (await images(page))[0]!;
  expect(node.attrs).toMatchObject({ imageId: 1, alt: "", widthPx: 120 });
  expect(await calls(page)).toContain("putImage");
  const img = page.locator(".nebula-editor img.doc-image");
  await expect(img).toHaveAttribute("src", /^blob:/);
  expect(await img.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBe(120);
});

test("a file over the size limit is refused without an upload", async ({ page }) => {
  await openDoc(page);
  await insertFile(page, { name: "huge.png", mimeType: "image/png", buffer: Buffer.alloc(config.image.maxBytes + 1) });
  await expect(page.getByRole("dialog", { name: "Image not added" })).toContainText("That image is too large.");
  expect(await calls(page)).not.toContain("putImage");
  expect((await images(page)).length).toBe(0);
});

test("a file of another type is refused", async ({ page }) => {
  await openDoc(page);
  await insertFile(page, { name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") });
  await expect(page.getByRole("dialog", { name: "Image not added" })).toContainText("That file cannot be added as an image. Use a PNG, JPEG, WebP or GIF file.");
  expect(await calls(page)).not.toContain("putImage");
  expect((await images(page)).length).toBe(0);
});

test("the image is no wider than the text", async ({ page }) => {
  await openDoc(page);
  const wide = textWidth() * 3;
  await insertFile(page, { name: "wide.png", mimeType: "image/png", buffer: await png(page, wide, 20) });
  await expect.poll(async () => (await images(page)).length).toBe(1);
  expect((await images(page))[0]!.attrs!.widthPx).toBe(textWidth());
  const shown = await page.locator(".nebula-editor img.doc-image").evaluate((e) => e.getBoundingClientRect().width);
  expect(shown).toBeLessThanOrEqual(textWidth());
});

test("the width handle changes widthPx", async ({ page }) => {
  await openDoc(page);
  await insertFile(page, { name: "chart.png", mimeType: "image/png", buffer: await png(page, 300, 100) });
  await expect.poll(async () => (await images(page)).length).toBe(1);
  await selectImage(page);
  const handle = page.getByRole("slider", { name: "Image width" });
  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await images(page))[0]!.attrs!.widthPx).toBe(280);
  await page.keyboard.press("End");
  await expect.poll(async () => (await images(page))[0]!.attrs!.widthPx).toBe(textWidth());
  // Dragging the handle to the left narrows the image.
  await selectImage(page);
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 100, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await images(page))[0]!.attrs!.widthPx).toBe(textWidth() - 100);
});

test("alt text is saved on the node", async ({ page }) => {
  await openDoc(page);
  await insertFile(page, { name: "chart.png", mimeType: "image/png", buffer: await png(page, 120, 60) });
  await expect.poll(async () => (await images(page)).length).toBe(1);
  await selectImage(page);
  await page.getByRole("textbox", { name: "Alt text" }).fill("Sales by month");
  await expect.poll(async () => (await images(page))[0]!.attrs!.alt).toBe("Sales by month");
  await expect(page.locator(".nebula-editor img.doc-image")).toHaveAttribute("alt", "Sales by month");
});

test("the saved body contains no data URL", async ({ page }) => {
  await openDoc(page);
  await insertFile(page, { name: "chart.png", mimeType: "image/png", buffer: await png(page, 120, 60) });
  await expect.poll(async () => (await images(page)).length).toBe(1);
  await page.keyboard.press("Control+s");
  await expect(page.locator("[data-nebula-save-state]")).toHaveText("Saved · version 2");
  const saved = await page.evaluate(() => window.nebulaHarness!.server.saved(1));
  expect(saved).toContain('"type":"image"');
  expect(saved).toContain('"imageId":1');
  expect(saved).not.toContain("data:");
  expect(saved).not.toContain("blob:");
});
