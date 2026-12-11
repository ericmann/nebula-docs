// "Download Word file" (docs/SPEC.md 6.6 "Export"): the document's HTML (exportHtml), converted by pandoc in the
// worker with client/convert/reference.docx for styles, whose section properties are first set to the document's page
// size, orientation and margins. The file is downloaded through a Blob URL. Comments are left out (exportHtml never
// writes them) and nothing is sent to the server: the only requests are the same-origin converter files and images.
import type { Editor } from "@tiptap/core";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { pageBox } from "../../sp/lib/pagesetup";
import type { DocSetup } from "../../sp/lib/types";
import { milToTwips } from "../lib/exportModel";
import { convert, converterAssetUrl } from "./converter";
import { exportHtml } from "./exportHtml";

export const REFERENCE_FILE = "reference.docx";

// Word's distance from the page edge to the header and footer, in twips (half an inch, Word's default).
const HEADER_FOOTER_TWIPS = 720;

/** The <w:pgSz> and <w:pgMar> of a page setup, in twips. */
export function sectionGeometry(setup: DocSetup): string {
  // pageBox at 1000 "dots" per inch gives the sheet in mil, orientation applied.
  const sheet = pageBox(setup.page, 1000);
  const w = milToTwips(sheet.widthPx);
  const h = milToTwips(sheet.heightPx);
  const orient = setup.page.orientation === "landscape" ? ' w:orient="landscape"' : "";
  const p = setup.page;
  return (
    `<w:pgSz w:w="${String(w)}" w:h="${String(h)}"${orient} />` +
    `<w:pgMar w:top="${String(milToTwips(p.marginTopMil))}" w:right="${String(milToTwips(p.marginRightMil))}" ` +
    `w:bottom="${String(milToTwips(p.marginBottomMil))}" w:left="${String(milToTwips(p.marginLeftMil))}" ` +
    `w:header="${String(HEADER_FOOTER_TWIPS)}" w:footer="${String(HEADER_FOOTER_TWIPS)}" w:gutter="0" />`
  );
}

/** A copy of the reference document whose final section properties carry the setup's page size and margins. */
export function patchReference(reference: Uint8Array, setup: DocSetup): Uint8Array {
  const files = unzipSync(reference);
  const docXml = files["word/document.xml"];
  if (docXml === undefined) throw new Error("The reference document has no body.");
  const xml = strFromU8(docXml);
  const at = xml.lastIndexOf("</w:sectPr>");
  if (at < 0) throw new Error("The reference document has no section properties.");
  const start = xml.lastIndexOf("<w:sectPr", at);
  const section = xml
    .slice(start, at)
    .replace(/<w:pgSz\b[^>]*\/>/g, "")
    .replace(/<w:pgMar\b[^>]*\/>/g, "");
  files["word/document.xml"] = strToU8(xml.slice(0, start) + section + sectionGeometry(setup) + xml.slice(at));
  return zipSync(files);
}

/** The download's file name: the title without characters file systems refuse, then ".docx". */
export function docxFileName(title: string): string {
  const base = title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  return (base === "" ? "Untitled document" : base) + ".docx";
}

let referenceBytes: Promise<Uint8Array> | null = null;

function loadReference(): Promise<Uint8Array> {
  if (referenceBytes === null) {
    referenceBytes = fetch(converterAssetUrl(REFERENCE_FILE), { credentials: "same-origin" }).then(async (res) => {
      if (!res.ok) throw new Error("The Word template could not be loaded.");
      return new Uint8Array(await res.arrayBuffer());
    });
    referenceBytes.catch(() => {
      referenceBytes = null;
    });
  }
  return referenceBytes;
}

/** Builds the .docx for the document. */
export async function buildDocx(editor: Editor, setup: DocSetup): Promise<Uint8Array> {
  const { html, files } = await exportHtml(editor);
  const reference = patchReference(await loadReference(), setup);
  const result = await convert({ from: "html", to: "docx", input: html, files, referenceDoc: reference });
  if (typeof result.output === "string") throw new Error("The converter did not produce a Word file.");
  return result.output;
}

/** Builds the .docx and downloads it as "<title>.docx". */
export async function exportDocx(editor: Editor, setup: DocSetup, title: string): Promise<void> {
  const bytes = await buildDocx(editor, setup);
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = docxFileName(title);
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Let the download start before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
