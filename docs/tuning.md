# Tuning record

Every `⚠️ ASSUMPTION` key of SPEC 5, tuned per the CLAUDE.md tuning protocol: the value before, what was measured, the value after, and why. The numbers change only in `sp/lib/config.ts`.

| Key | Before | Measured | After | Why |
|---|---|---|---|---|
| `body.maxBytes` | 2000000 | S2: the single-call save path stored and read back 64 KB, 256 KB, 1 MB, 2 MB, 4 MB, 8 MB and 16 MB of ASCII intact; no limit reached (2 MB save 958 ms, read 420 ms) | 2000000 | The measured ceiling (at least 16 MB) is above the default, so the default stands. 2 MB keeps a save under a second |
| `image.maxBytes` | 5000000 | S3: Image recipe is `storage` (private bucket, browser upload, signed-URL redirect), not `rows` | 5000000 | Only `rows` would lower it to 1000000. The bucket's own `maxBytes` reads the same key |
