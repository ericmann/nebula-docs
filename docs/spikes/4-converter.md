# Spike S4: the converter

## Question

Can the official pandoc WebAssembly build convert `.docx` in a Web Worker served from the Space? What does it cost in bytes on the wire, time to the first conversion, and memory? Does a `.docx` to HTML to `.docx` round trip keep a heading, a list, a table and a footnote?

## What was tried

- Package: `pandoc-wasm` 1.1.0 from npm (repository `github.com/pandoc/pandoc-wasm`, the official build; `pandoc-version.txt` says **pandoc 3.10**, the current official release, one minor version past the 3.9 SPEC 9 names). License GPL-2.0-or-later. Its one dependency is `@bjorn3/browser_wasi_shim` 0.4.2 (MIT OR Apache-2.0). Installed only in a scratch directory outside the repository. `package.json` and the lockfile are unchanged.
- API: `createPandocInstance(wasmBytes)` from `src/core.js` returns `{ convert(options, stdin, files), query(options) }`. `options` uses pandoc's defaults-file keys (`from`, `to`, `input-files`, `output-file`), and `files` maps names to `Blob`s. Output files come back in `result.files[name]` as `Blob`s.
- Fixture: a `.docx` made by pandoc itself from Markdown, with an H1, a bulleted list with a nested item, a 3x3 table with a header row, and one footnote (11,023 bytes).
- Harness: a module Worker (`new Worker(url, { type: "module" })`, the worker bundled with esbuild) fetches `pandoc.wasm`, instantiates it from an `ArrayBuffer`, and runs docx to HTML, HTML to docx, then docx to HTML again. The page compares the two HTML outputs by structure. Run in headless Chromium on the local harness (`tools/harness/serve.mjs`), then once from the live Space (v10, the files under `public/spike4/`, with the session). Probe files removed in v11.

## Result

| Measure | Local harness | Live Space (first visit) | Live Space (second visit) |
|---|---|---|---|
| Binary size, uncompressed | 58,580,800 bytes | same | same |
| Binary size, gzip (if the edge compressed) | 16,218,515 bytes | not compressed: `content-encoding` absent, `content-length` 58,580,800 | |
| Fetch of the binary | 217 ms | 1,397 ms | 619 ms (`cache-control: max-age=31536000` on `.wasm`) |
| `WebAssembly.instantiate` + runtime init | 281 ms | 325 ms | 285 ms |
| Time to first conversion (worker start to first HTML) | 742 ms | 2,273 ms | 1,389 ms |
| docx to HTML | 232 ms | 251 ms | |
| HTML to docx | 208 ms | 211 ms | |
| Peak memory | about 390 MB for the busiest Chromium renderer or utility process (sampled with `ps`); main page JS heap 2 MB | not measured separately | |

Round trip: both HTML outputs (original `.docx` and round-tripped `.docx`) carry 1 `h1`, 2 `ul` (the nested list kept), 4 `li`, 1 `table` with 3 header cells, 1 footnote reference and the footnotes section. All four structures survived. The two HTML strings differ only in attribute detail, not in structure.

Notes for P7:
- `.wasm` is served as `application/octet-stream` (S7), so the worker uses `fetch` + `arrayBuffer()` + `WebAssembly.instantiate`, which is what `core.js` already does. Do not import `src/index.browser.js`: it uses `await import("./pandoc.wasm")`, which needs a bundler loader. Import `src/core.js` and pass the bytes.
- The edge does not compress the binary: about 59 MB on the first use, then cached for a year. The "Preparing the converter (one time)" line is needed. A progress percentage can come from `content-length`.
- The pandoc runtime is started with `+RTS -H64m`. One instance does several conversions in a row. Keep one worker alive for the session.

## Decision

### Converter choice

`pandoc`.

- Install: `pandoc-wasm@1.1.0` (pandoc 3.10, GPL-2.0-or-later) as a production dependency. Its dependency `@bjorn3/browser_wasi_shim@^0.4.2` (MIT OR Apache-2.0) comes with it. `tools/licenses.mjs` must accept an SPDX `OR` expression when one alternative is on the rule 24 list.
- Ship: `client/convert/worker.ts` imports `pandoc-wasm/src/core.js` and is bundled by `tools/build-client.mjs` into `dist/client/` as a module worker. `node_modules/pandoc-wasm/src/pandoc.wasm` is copied there too, so both are published under `/nebula/` (S7's static recipe).

## Fallback taken

None. `mammoth` (1.13.1, BSD-2-Clause) and `docx` (9.16.2, MIT) stay the documented fallback and are not installed.
