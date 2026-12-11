// The text of each page of a PDF, with the reader the digest's "Print recipe" names (pdfjs-dist 6.5.438, legacy
// build, in Node): getTextContent() items joined by spaces, whitespace collapsed, split into words.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export type PdfPage = { words: string[]; widthPt: number; heightPt: number };

export async function pdfPages(pdf: Uint8Array | Buffer): Promise<PdfPage[]> {
  const doc = await getDocument({ data: new Uint8Array(pdf) }).promise;
  const out: PdfPage[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    const vp = page.getViewport({ scale: 1 });
    out.push({ words: text === "" ? [] : text.split(" "), widthPt: vp.width, heightPt: vp.height });
  }
  await doc.cleanup();
  return out;
}
