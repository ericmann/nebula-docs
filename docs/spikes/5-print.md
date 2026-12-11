# Spike S5: print

## Question

With the print CSS of SPEC 6.5, does Chromium print exactly the pages it is given, with nothing shifted, for Letter and for A4? Does Firefox?

## What was tried

No publish. Two static pages served from the local harness (`tools/harness/serve.mjs`), one per paper size. Each held three blocks sized by hand to the page (`8.5in x 11in`, then `210mm x 297mm`) with 1 in padding and `break-after: page`. Each block holds one paragraph that starts with `Start<n>word` and ends with `End<n>word`.

The CSS was:

```css
@page { size: letter portrait; margin: 0; }   /* A4: size: A4 portrait */
html, body { margin: 0; padding: 0; }
.page { width: 8.5in; height: 11in; box-sizing: border-box; padding: 1in; overflow: hidden; break-after: page; }
.page:last-child { break-after: auto; }
```

Headless Chromium (Playwright 1.65.2, `chromium-1255`): `page.emulateMedia({ media: "print" })`, then `page.pdf({ preferCSSPageSize: true, printBackground: true })`. The PDF text was read page by page with `pdfjs-dist` 6.5.438 (Apache-2.0), installed in a scratch directory only:

```js
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const doc = await getDocument({ data: new Uint8Array(pdfBuffer), useSystemFonts: true }).promise;
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const text = (await page.getTextContent()).items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();
  const size = page.getViewport({ scale: 1 }); // width x height in points
}
```

Firefox: Playwright's Firefox (`firefox-1572`) is installed and launched, but `page.pdf()` answered "PDF generation is only supported for Headless Chromium".

## Result

| Paper | PDF pages | Page size (pt) | Page 1 | Page 2 | Page 3 |
|---|---|---|---|---|---|
| Letter | 3 | 612 x 792 | Start1word ... End1word | Start2word ... End2word | Start3word ... End3word |
| A4 | 3 | 595 x 842 | Start1word ... End1word | Start2word ... End2word | Start3word ... End3word |

Chromium printed exactly three pages for each paper size, each starting and ending on its own words, at the size `@page` asked for. Nothing shifted onto a neighboring page. Firefox: **not measurable here** (headless Firefox cannot write a PDF).

## Decision

Chromium is the print reference. The SPEC 6.5 print CSS works as written.

### Print recipe

- CSS that worked: `@page { size: <letter|A4> <portrait|landscape>; margin: 0 }`; `html, body { margin: 0; padding: 0 }`; each computed page is a block of exactly the paper size (from `pageBox(...)`: 816 x 1056 CSS px is 8.5 x 11 in at 96 dpi), `box-sizing: border-box`, `overflow: hidden`, `break-after: page`; the last block `break-after: auto`, or the PDF gains a blank fourth page. Hide the desk, ruler, comments and chrome under `@media print`.
- Fidelity test (P4): `page.emulateMedia({ media: "print" })`, then `page.pdf({ preferCSSPageSize: true, printBackground: true })`, then the per-page text with **`pdfjs-dist` 6.5.438** (`pdfjs-dist/legacy/build/pdf.mjs` in Node, `getTextContent()` items joined by spaces, whitespace collapsed). Take the first and last eight words of each page from that text. Add `pdfjs-dist@6.5.438` as a dev dependency in the task that writes the fidelity test. `pdftotext` (poppler) is also on this machine, but is not used, so the test depends only on npm.

## Fallback taken

Firefox's half of the fallback, by necessity: Firefox's print could not be measured, so the print action in Firefox shows "For exact pages, print from a Chromium-based browser" and then proceeds (SPEC 6.5 "Browsers"). Chromium needs no fallback.
