# Manual checks

What only a person can check, per phase. Every item is `NOT VERIFIED (human)` until a person does it.

## Phase 0

- Read `docs/spikes/README.md` (the spike digest) and `docs/spikes/gate.md` (verdict GO). NOT VERIFIED (human)
- Confirm that the spike kinds listed under "Spike tables" in the digest (`spike1Blobs`, `spike2Texts`, `spike2Atomic`, `spike3Chunks`, and the file bucket `spike3Images`) are the only spike tables on the Space (`node tools/sf.mjs db tables --json`), and drop them after the flight. NOT VERIFIED (human)

## Phase 1

- Sign in as the first admin (the operator's account) and land on `/home/`. NOT VERIFIED (human)
- A second real account opens `/`, joins at `/join/` with the join code, waits, is approved on `/admin/` as a guest, and then sees an empty library at `/home/`. This needs a second person. NOT VERIFIED (human)
- The library shell matches `docs/mock/Main.dc.html` in structure (208 px rail with New document, Home, Shared with me, Starred, Trash, Folders, Notifications, Admin), and the document shell's 48 px title bar matches `docs/mock/Editor.dc.html`. NOT VERIFIED (human)
- "View as" a demo member from `/admin/` shows the bar "Viewing as <name> (demo)", and "Return to your account" removes it. NOT VERIFIED (human)

## Phase 2

- `/home/` matches `docs/mock/Main.dc.html` in structure: the rail with folders and counts, "Recently opened" sheets, and the dense "All documents" table (Name, Location, Owner, Your access, Comments, Edited). NOT VERIFIED (human)
- Moving a folder so that a document would sit nine levels deep is refused with the sentence "Folders can be nested only so deep." NOT VERIFIED (human)
- `/trash/` shows "N days left" on each row, and Restore brings the document back. NOT VERIFIED (human)

## Phase 3

- In a document in "Flight sandbox", type about 3,000 words with a table, an image and two footnotes; wait for "Saved · version N"; reload, and nothing is lost (text, table, image, both footnotes). NOT VERIFIED (human)
- With that document open as yourself, open it as a second editor through "View as" (a demo member with edit access, in another browser profile or after sharing it with them) and see the read-only line "<name> is editing. You can read and comment." NOT VERIFIED (human)
