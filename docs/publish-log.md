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
