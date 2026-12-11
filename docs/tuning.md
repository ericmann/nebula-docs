# Tuning record

Every `⚠️ ASSUMPTION` key of SPEC 5, tuned per the CLAUDE.md tuning protocol: the value before, what was measured, the value after, and why. The numbers change only in `sp/lib/config.ts`.

| Key | Before | Measured | After | Why |
|---|---|---|---|---|
| `body.maxBytes` | 2000000 | S2: the single-call save path stored and read back 64 KB, 256 KB, 1 MB, 2 MB, 4 MB, 8 MB and 16 MB of ASCII intact; no limit reached (2 MB save 958 ms, read 420 ms) | 2000000 | The measured ceiling (at least 16 MB) is above the default, so the default stands. 2 MB keeps a save under a second |
| `image.maxBytes` | 5000000 | S3: Image recipe is `storage` (private bucket, browser upload, signed-URL redirect), not `rows` | 5000000 | Only `rows` would lower it to 1000000. The bucket's own `maxBytes` reads the same key |
| `paging.budgetMs` | 150 | P4-22 on the live Space (v19): plain-50 fixture (50 pages), 20 keystrokes mid-document, keydown to the end of the repagination (including `paging.debounceMs` 60): median 95 ms, max 114 ms | 150 | Under budget with room to spare; not changed here (P4-22 changes no tunable) |
