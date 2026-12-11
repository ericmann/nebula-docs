# Publish log

One line per publish: task, version, outcome, note.

- P0-06 v1 activated: spike S1 pages (client component, static bundle, JSON route) and table spike1Blobs.
- P0-06 v2 activated: spike pages removed; spike1Blobs kept.
- P0-07 v3 activated: spike S2 actions and page; tables spike2Texts, spike2Atomic.
- P0-07 v4 activated: spike S2 page and actions removed; tables kept.
- P0-08 v5 activated: spike S3 upload page, byte route; file bucket spike3Images, table spike3Chunks.
- P0-08 v6 activated: spike S3 route gains a redirect to the signed URL.
- P0-08 v7 activated: spike S3 pages, actions and route removed; bucket and table kept.
- P0-09 v8 activated: spike S7 probe files under public/spike7/ and a probe page.
- P0-09 v9 activated: probes removed; client build copied to public/nebula/.
- P0-10 v10 activated: spike S4 worker, pandoc.wasm and sample under public/spike4/.
- P0-10 v11 activated: spike S4 files removed.
- P0-12 v12 activated: spike S6 policy shape, 14 stub data modules and a 200 KB literal; page rendered.
- P0-12 v13 activated: spike S6 removed.
- P1-17 v14 activated: Phase 1 (identity, setup, admin, demo members, View as). Walk phase1: 7 passed, 0 failed.
- P2-13 v15 activated: Phase 2 (library, folders, lists, title filter). Walk phase1: 7 passed; walk phase2: 10 passed, 0 failed.
- P3-32 v16 activated: Phase 3 (editor, real transport, saving, lock, drafts, images). Bundle 499,591 bytes raw, 158,641 gzip. Walk phase1: 7 passed; phase2: 10 passed; phase3: 3 passed, 1 failed (image upload: the files endpoint answers {data: {id}}, the client read a bare id).
- P3-32 v17 activated: image upload reads data.data.id; Title on the only line of a document adds a paragraph below. Bundle 499,877 bytes raw, 158,758 gzip. Walk phase3: 8 passed, 0 failed (after a walk-only fix: discard the draft offer the stale step leaves); phase1 and phase2 re-run below.
- P3-32 v17 walks: phase1 7 passed, 0 failed; phase2 10 passed, 0 failed; phase3 8 passed, 0 failed.
- P4-22 v18 activated: Phase 4 (pages, furniture, footnotes, ruler, zoom, page setup, print, thumbnails). Bundle 540,129 bytes raw, 171,789 gzip. Walks: phase1 7 passed; phase2 10 passed; phase3 3 passed, 1 failed (the walk clicked the footnote container, which Phase 4 takes out of the page flow; the walk now chooses the drawn note); phase4 1 passed, 1 failed (the pasted text did not fill its last page, so 1.5 in did not add a page; the walk now fills the last page first). Re-run after the walk fixes: phase3 8 passed, phase4 7 passed. The repagination measurement found doc.save failing (500 after ~30 s) for bodies over 96,000 characters: validateBody's per-character loop is quadratic on the server.
- P4-22 v19 activated: validateBody reads the body in 4,096-character slices (linear). 126 KB and the 315 KB plain-50 body save at once. Repagination on plain-50: median 95 ms, max 114 ms (20 keystrokes).
- P4-22 v19 walks: phase1 7 passed; phase2 10 passed; phase3 8 passed; phase4 7 passed (0 failed).
- P5-08 v20 activated: Phase 5 (snapshots on save with pruning, version list and preview, name, restore, make a copy). Bundle 541,792 bytes raw, 172,103 gzip. Walks: phase1 7 passed; phase2 10 passed; phase3 8 passed; phase4 7 passed; phase5 8 passed (0 failed).
- P6-24 v21 activated: Phase 6 (sharing and grants, threads and comments, notifications, admin counts and recovery). Bundle 565,979 bytes raw, 179,564 gzip; compiler-mem peak 244 MB. Walks: phase6 13 passed, 1 failed (the walk clicked "N resolved" under the open Detached panel, which lies over the count line; the walk now closes the panel first), re-run 14 passed. phase1 7 passed; phase2 10 passed; phase3 8 passed; phase4 7 passed; phase5 8 passed (0 failed).
- P7-11 v22 activated: Phase 7 (converter worker, Word export with reference.docx, Word import, import and export controls). Bundle 597,028 bytes raw, 192,039 gzip; compiler-mem peak 251 MB. Published converter files (fetched with the session): /nebula/convert-worker.js 28,467 bytes, text/javascript, private, no-store (brotli on the wire); /nebula/pandoc.wasm 58,580,800 bytes, application/octet-stream, max-age=31536000, no content encoding; /nebula/reference.docx 10,545 bytes, application/octet-stream, private, no-store. These match the digest's static recipe. Converter first load on the live Space (phase7 walk): ready 1,878 ms after pressing Import, pandoc.wasm 58,645,611 bytes transferred (body plus headers). Walks: phase7 6 passed; phase1 7 passed; phase2 10 passed; phase3 8 passed; phase4 7 passed; phase5 8 passed; phase6 14 passed (0 failed).
- P8-19 v23 activated: Phase 8 (shortcuts and their dialog, accessibility, empty states, error pages, narrow layout, demo documents and loader, tuning). Bundle 607,666 bytes raw, 195,360 gzip; compiler-mem peak 263 MB with the demo content module. Walk phase8: 6 passed, 2 failed (axe: /trash/'s "Delete forever" disclosure named "Delete <title> forever", which does not contain its visible text; the history page's read-only preview text had no name and its desk carried a label without a role).
- P8-19 v24 activated: the disclosure is named "Delete forever: <title>"; the preview text is a named read-only textbox and its desk a region. Bundle as above. Walks: phase8 8 passed; phase1 7 passed (it loads the demo data, which now creates the demo documents); phase2 10 passed; phase3 8 passed; phase4 7 passed; phase5 8 passed; phase6 13 passed, 1 failed (Priya Raman now also sees the demo operating plan shared with her by name; the walk now allows that one demo document), re-run 14 passed; phase7 6 passed.
- P9-04 v25 activated: the finished build (Phase 9 tools in the checkout; the app as v24). compiler-mem 263 MB. Walks in order: phase1 7 passed; phase2 10 passed; phase3 8 passed; phase4 7 passed; phase5 8 passed; phase6 14 passed; phase7 6 passed; phase8 8 passed (0 failed).
- P9-05 seed on v25: first-run setup done earlier (Phase 1); "Load demo data" already read "loaded" (0 presses needed; the phase walks had pressed it); counts before and after the extra press equal: 10 people, 73 documents (the demo documents plus the trashed walk documents); plan id 45, letter id 48 in .flight/seed.json; the plan reads 9 pages in the live editor. No publish needed.
