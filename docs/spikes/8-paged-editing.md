# Spike S8: paged editing

## Question

Which layer draws page gaps, headers, footers and page numbers on the editor and feeds measurements to our `paginate`: `tiptap-pagination-plus` (Tiptap 3 tag), `tiptap-community-pages`, or our own decoration plugin? For each candidate: can a paragraph split across pages, does repagination after a keystroke stay under `paging.budgetMs`, and do the first three checks of the fidelity test hold (page count, plus the first and last eight words of every page, equal to the PDF's)?

## What was tried

No publish. Everything sat in a throwaway `tools/harness/spike8/`, bundled with esbuild from a scratch `node_modules` outside the repository. The page was served by `tools/harness/serve.mjs` and driven by headless Chromium (Playwright 1.65.2). Versions: `@tiptap/core`, `@tiptap/pm` and `@tiptap/starter-kit` 3.35.2 (MIT).

- **Document:** generated deterministically, 270 blocks of H2 headings and 40 to 120-word paragraphs (17,691 words), set at 16 px / 24 px on a Letter sheet (816 x 1056 px, 96 px margins, 864 px text height, 16 px gap). It comes to 50 to 63 pages depending on the engine's spacing.
- **Editor page of each word:** a `TreeWalker` over the editor's text nodes (decorations excluded). One `Range` per word, `getClientRects()[0].top`, and page = floor(y / (1056 + 16)). First and last eight words per page.
- **PDF:** `page.emulateMedia({ media: "print" })`, `page.pdf({ preferCSSPageSize: true, printBackground: true })` with `@page { size: letter portrait; margin: 0 }`, and the gap hidden in print. Per-page text through `pdfjs-dist` 6.5.438 (S5's recipe): items joined, with a space at each `hasEOL`.
- **Keystroke:** 20 single-character inserts at the middle of the document. The time is from the insert to the engine's repagination, median of 20.

Candidates:

1. **`tiptap-pagination-plus` 3.1.0** (tag `tiptap-v3`, MIT, no `@tiptap-pro` dependency). It places one widget at position 0 holding, for each page, a zero-width float with `margin-top` = page height and a full-width float for the footer, gap and header. The page breaks sit at fixed heights, and the browser pushes any line that meets a float below it. It sets header and footer content with `innerHTML` (rule 11 forbids that in our code). It takes no external break positions, so it cannot apply `paginate`'s rules (keep-with-next, widows and orphans, table header repeat, footnote reservation).
2. **`tiptap-community-pages` 0.1.2** (MIT): **not tried**. Its peer dependencies are `@tiptap/react`, `react` and `react-dom` 19, and SPEC 4 requires a framework-free bundle that uses `@tiptap/core` without React.
3. **Our own plugin (`own-line`)**, written in the spike. It measures line boxes in raw layout: the decoration widget is hidden with a class, and every text node's `Range.getClientRects()` is read and merged per line. It breaks before the first line whose bottom passes the text height; this is where `paginate(...)` plugs in. It then draws the result as one widget at position 0 holding, for each break, a **zero-width float spacer** (`float: left; clear: both; width: 0; margin-top: <used height of the page>`) followed by a **full-width float breaker** (`float: left; clear: both; width: 100%`). The breaker's height is (text height − used) + bottom margin + gap + top margin, and it carries the footer, gap and header.

## Result

| Candidate | Paragraph splits across pages | Repagination after a keystroke (median of 20) | Fidelity checks 1 to 3 | License, rule 23 |
|---|---|---|---|---|
| `tiptap-pagination-plus` 3.1.0 | yes (36 paragraphs split) | about 33 ms to the second animation frame (max 36) | **fail**: editor 51 pages, PDF 50; first words matched on 1 page, last words on 0 | MIT, no `@tiptap-pro` |
| `tiptap-community-pages` 0.1.2 | not tried (requires React) | | | MIT |
| own plugin, float spacers (`own-line`) | yes (50 paragraphs split) | **6.2 ms** measure + paginate (max 14.3); about 33 ms to the second animation frame | **pass**: 63 pages in both, first and last eight words equal on all 63 | ours |

`paging.budgetMs` is 150, and both candidates that ran are far under it.

Two things made the own plugin pass:
- A float's margin box excludes line boxes. With a full-width float carrying the `margin-top`, all text was pushed below every breaker. The vertical offset must sit on a **zero-width** float, and the full-width breaker follows it with no margin.
- Chromium's print fragmentation applies `orphans: 2; widows: 2` by default. That moved a paragraph's lone first line to the next PDF page, and checks 2 and 3 failed on that line until print CSS set `* { orphans: 1; widows: 1; }`. Widow and orphan control is `paginate`'s job, not the browser's.

`tiptap-pagination-plus`'s mismatch was not chased further. It cannot take `paginate`'s breaks anyway, and it renders header and footer HTML through `innerHTML`.

## Decision

### Pagination engine

`own-line`: our own decoration plugin, which splits paragraphs between lines. No package is installed.

How the gap inside a paragraph is made (P4-08 builds on this):
- One `Decoration.widget(0, ..., { side: -1 })` holds every page break. The widget's element is `contentEditable=false` and marked (for example `data-paging`) so that measuring, the word count and the comment code can skip it. It adds nothing to the document (rule 21).
- For page k, the plugin appends a spacer `div` (`float: left; clear: both; width: 0; height: 0; margin-top: <used_k px>`) and then a breaker `div` (`float: left; clear: both; width: 100%; height: <textHeight − used_k + bottom margin + gap + top margin>`). Inside the breaker are the footer of page k, the gap (desk color, negative side margins to span the sheet), and the header of page k+1. `used_k` is the distance in raw layout from the first line of page k to the first line of page k+1, as `paginate` decides: whole lines, a heading moved with its next block, a table split between rows, footnote space reserved.
- The line boxes that would overlap a breaker are pushed below it by the browser, so a paragraph continues on the next page with no document change. Block boxes are not moved, only their lines.
- Measure in raw layout: add a class that sets the widget to `display: none`, read `Range.getClientRects()` for each text node in the changed range (merging rects on the same line), then remove the class. All of this happens in one task after `paging.debounceMs`.
- Print: hide the gaps (`display: none`), so every page is exactly the paper height. Use `@page { size: <paper> <orientation>; margin: 0 }`, `* { orphans: 1; widows: 1 }`, and no browser pagination of its own. Chromium then cuts the PDF exactly at the editor's page boundaries. P4-15 can use this period slicing rather than cloning pages into blocks. If it clones instead, it keeps `orphans/widows: 1` and S5's `break-after` rules.

## Fallback taken

None. `own-block` (breaking only between blocks) is not needed: lines split, and the fidelity checks pass.
