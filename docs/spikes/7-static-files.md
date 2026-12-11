# Spike S7: static files and fonts

## Question

How does a Space serve the bundle, the converter worker, a large binary and font files next to a SpacePress app? What are their URLs, content types and cache headers?

## What was tried

Two publishes: v8 with probe files and a probe page, v9 with them removed and the real client build copied in. The probe files went under `public/spike7/`: a script (a copy of the client bundle), a worker script (`worker.js` and `worker.mjs`), a 30 MB file of zeros, a `.woff2` font copied from an installed package, and a 7-byte `pandoc.wasm` stand-in. One more file sat in `public/spike7ign/`, a directory listed in `.gitignore`, to see whether `sf publish` drops ignored files under `public/`. Each file was read with the session from a page of the Space (`fetch`), the worker was started with `new Worker(...)`, and the font was loaded with `new FontFace(...)`.

## Result

| URL | Status | Content type | Cache-Control | ETag | Notes |
|---|---|---|---|---|---|
| `/spike7/probe.js` | 200 | `text/javascript; charset=utf-8` | `private, no-store` | yes | 455 bytes, 125 ms |
| `/spike7/worker.js` | 200 | `text/javascript; charset=utf-8` | `private, no-store` | yes | `new Worker("/spike7/worker.js")` answered `pong:ping` |
| `/spike7/worker.mjs` | 200 | `text/javascript; charset=utf-8` | `private, no-store` | yes | |
| `/spike7/zeros.bin` (30 MB) | 200 | `application/octet-stream` | `private, no-store` | yes | 31,457,280 bytes in 687 ms, no content encoding |
| `/spike7/font.woff2` | 200 | `font/woff2` | `private, no-store` | yes | `FontFace` loaded |
| `/spike7/pandoc.wasm` | 200 | `application/octet-stream` | `max-age=31536000` | yes | **not `application/wasm`** |
| `/spike7ign/ignored.txt` (git-ignored) | 200 | `text/plain; charset=utf-8` | `private, no-store` | yes | ignored files under `public/` **are** published |
| `/spike7/missing.js` | 404 | `application/problem+json` | `private, no-store` | no | |

After v9: `/nebula/nebula-editor.js` 200 `text/javascript`, `/nebula/nebula-editor.css` 200 `text/css`, and the probe paths 404.

Findings:
- The platform serves every file under `public/` from `/` with the right content type, apart from `.wasm`. No route fallback is needed.
- A 30 MB binary is served whole, which is enough for the converter binary.
- Everything is `private, no-store` except `.wasm` (one year). The browser revalidates by ETag on each load, and since the Space is private, files are never cached publicly.
- `.wasm` comes back as `application/octet-stream`, so `WebAssembly.instantiateStreaming` would refuse it. The worker must `fetch` the binary, read `arrayBuffer()`, and call `WebAssembly.instantiate(bytes, ...)`.
- A worker script served from the Space starts with `new Worker(url)` (same origin, classic script).
- `sf publish` ships git-ignored files under `public/` (the ignored probe was served). A generated directory under `public/` can therefore be git-ignored and still be published by `npm run space:publish`.

## Decision

### Static recipe

- **Directory:** `public/nebula/`. `tools/build-client.mjs` builds into `dist/client/` and then copies everything there (except source maps) to `public/nebula/`, clearing the directory first. `public/nebula/` is generated and git-ignored.
- **URL prefix:** `/nebula/`. The bundle is `/nebula/nebula-editor.js`, the styles are `/nebula/nebula-editor.css`, and later the worker, the converter binary and the fonts go in the same place (for example `/nebula/convert-worker.js`, `/nebula/pandoc.wasm`, `/nebula/fonts/<file>.woff2`). Anything written to `dist/client/` is published with them.
- **Loading:** per S1's mount recipe, `metadata.scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }]` and `metadata.links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }]`.
- **Fonts:** `@font-face { src: url("/nebula/fonts/<file>.woff2") format("woff2"); font-display: block; }` in the bundle's CSS. Same origin, no CDN (rule 19).
- **Binary:** fetch it, then `WebAssembly.instantiate(await res.arrayBuffer())`, never `instantiateStreaming`.
- **Publish order:** `npm run build:client` before every `npm run space:publish` (CLAUDE.md publish protocol), so `public/nebula/` is never stale.

## Fallback taken

None. Static files work, so the "route returns each file's bytes" fallback is not used. S3 showed it could not have worked anyway: a route cannot return raw binary.
