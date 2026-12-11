# Page-fidelity fixtures

The five documents the page-fidelity test (`tests/editor/fidelity.spec.ts`, docs/SPEC.md 6.5) loads into the harness:

| File | What it exercises | Pages in the harness (Letter or A4 as set) |
|---|---|---|
| `plain-50.json` | headings and paragraphs, Letter, 1 in margins | 50 |
| `tables.json` | three tables of 24 to 39 rows with a header row, crossing pages | 12 |
| `footnotes.json` | footnote references on many pages, notes of 10 to 45 words | 17 |
| `images.json` | solid-color PNGs (240 to 480 px wide) among the paragraphs, some near page ends | 15 |
| `a4-750.json` | headings and paragraphs on A4 with 750 mil margins | 19 |

Each file is `{ setup, body, images }`:

- `setup` is a `DocSetup` (page, header text, footer kind, first-page rule). The footer is off, so a page's text is the document's.
- `body` is the document object under schema version 1 (`{ schemaVersion: 1, type: "doc", attrs, content }`), with valid block ids (`fix<kind>` and a base-36 counter) and ASCII text only.
- `images` lists `{ imageId, mime, width, height, base64 }`; the body refers to them by `imageId` only. The test puts the bytes into the in-memory server first.

Every word is a stem and a running number (for example `harbor417`), so no word repeats within a document and the first and last eight words of every page are unique. The text is fictional filler: no real company, product or person.

## Regenerate

```
node tools/gen-fixtures.mjs fidelity
```

The generator is seeded (its own mulberry32, never `Math.random`), so the files are identical on every run: `node tools/gen-fixtures.mjs fidelity && git diff --exit-code docs/fixtures/fidelity/` passes.
