# Word round-trip fixtures

Written by `node tools/gen-fixtures.mjs docx` with the `docx` package (never by the converter under test), deterministically: a second run changes nothing. All text is fictional filler. `tests/editor/roundtrip.spec.ts` imports each file, exports it, imports the export, and requires the same block kinds in the same order with the same text; the lists below are its cross-check.

Block kinds are the editor's top-level blocks in document order (`headingN` is a heading of level N; a table is followed in the file by an empty paragraph, which is not read back as a block, so it is not listed). A run of the same kind is written `kind x N`.

## headings-lists.docx

Four heading levels, bulleted and numbered lists nested three deep.

Blocks: heading1, paragraph, heading2, bulletList, heading3, orderedList, heading4, paragraph.

## tables-merged.docx

Two tables with a header row, a cell spanning two columns and a cell spanning two rows.

Blocks: heading1, paragraph, table, paragraph, table, paragraph.

## footnotes.docx

Paragraphs carrying three footnotes, one of them in a heading's section further down.

Blocks: heading1, paragraph x 2, heading2, paragraph, footnotes.

Footnotes: 3.

## images.docx

Three PNG images between paragraphs.

Blocks: heading1, paragraph, image, paragraph, image x 2, paragraph.

## report-30.docx

A report of about 30 pages: 12 sections of headings and paragraphs, with lists, tables and 12 footnotes.

Blocks: heading1 x 2, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, bulletList, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, table, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, bulletList, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, heading1, heading2, paragraph x 3, heading2, paragraph x 3, heading2, paragraph x 3, bulletList, table, footnotes.

Footnotes: 12.
