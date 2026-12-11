// The live walks' sandbox (docs/SPEC.md 6.8): a root folder "Flight sandbox" owned by the home account. Walks create
// documents only inside it, and never touch demo rows.
import { get, returnToSelf, submit } from "./browser.mjs";

export const SANDBOX = "Flight sandbox";

function idFromHref(href) {
  const m = /\/folder\/(\d+)\//.exec(href || "");
  return m ? Number(m[1]) : null;
}

/** Finds or creates the sandbox folder as the home account; returns its id. */
export async function ensureSandbox(page) {
  await returnToSelf(page);
  await get(page, "/home/");
  const link = page.locator("nav[aria-label=Main] a.rail-link", { hasText: SANDBOX }).first();
  if ((await link.count()) > 0) {
    const id = idFromHref(await link.getAttribute("href"));
    if (id) return id;
  }
  await page.locator("details.new-folder > summary", { hasText: "New folder" }).first().click();
  const form = page.locator("details.new-folder form").first();
  await form.locator("input[name=name]").fill(SANDBOX);
  await submit(page, "details.new-folder form");
  await get(page, "/home/");
  const made = page.locator("nav[aria-label=Main] a.rail-link", { hasText: SANDBOX }).first();
  const id = idFromHref(await made.getAttribute("href"));
  if (!id) throw new Error("could not create the sandbox folder");
  return id;
}

/** Creates a subfolder of a folder through the folder page; returns its id. */
export async function createSubfolder(page, parentId, name) {
  await get(page, `/folder/${parentId}/`);
  await page.locator("details.new-folder > summary", { hasText: "New folder" }).first().click();
  await page.locator("details.new-folder form input[name=name]").first().fill(name);
  await submit(page, "details.new-folder:has(summary:text-is('New folder')) form");
  await get(page, `/folder/${parentId}/`);
  const link = page.locator("ul.folder-list a", { hasText: name }).last();
  if ((await link.count()) === 0) throw new Error(`subfolder ${name} not created`);
  return idFromHref(await link.getAttribute("href"));
}

/** Trashes a folder (and its contents) through its page. */
export async function trashFolder(page, folderId) {
  await get(page, `/folder/${folderId}/`);
  const summary = page.locator("details.new-folder > summary", { hasText: "Folder" }).last();
  if ((await summary.count()) === 0) return;
  await summary.click();
  await submit(page, "details.new-folder:has(summary:text-is('Folder')) form:has(button:text-is('Move to trash'))");
}
