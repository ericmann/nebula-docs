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

## Phase 4

- The editor matches `docs/mock/Editor.dc.html`: pages on the desk with the edge and shadow, the ruler, the outline with page numbers, the status bar ("Page X of Y", words, paper line, zoom). NOT VERIFIED (human)
- In a "Flight sandbox" document of a few pages, open Page setup, change the left margin to 1.5 in and watch the page count change; set it back. NOT VERIFIED (human)
- Print to PDF from Chromium (Print, or Mod+P) and compare three pages with the screen by eye: same first and last lines, header, footer, footnotes at the foot. NOT VERIFIED (human)
- Known open item: a table that crosses two page breaks prints one blank page in Chromium (P4-18 is blocked on it); check a long table's printout. NOT VERIFIED (human)

## Phase 5

- In a "Flight sandbox" document with a few saved versions, open History, restore an earlier version, and find a "Before restore" version above it in the list (and the restored text in the editor). NOT VERIFIED (human)
- Name a version and find the name in the list (kind "Named"); its read-only preview shows that version's text on pages. NOT VERIFIED (human)

## Phase 6

- As Dev Okafor (through "View as", on a "Flight sandbox" document shared with him as Can comment), select a phrase and comment on it; the editor stays read-only for him. NOT VERIFIED (human)
- As the owner, type before and around the commented phrase and see the highlight follow it; rewrite the phrase and see the paragraph tint with the attached-to-paragraph line; delete the paragraph and find the thread under "detached". NOT VERIFIED (human)
- A guest (Priya Raman through "View as") never sees a document whose general access is "Can view" for everyone unless it is shared with her by name. NOT VERIFIED (human)
- With a second real account (not "View as"), a comment or share by one person delivers a notification to the other, and opening it marks it read and goes to the document. NOT VERIFIED (human)

## Phase 7

- Import a real Word file (not one of the generated fixtures) from "Import .docx" in the "Flight sandbox" folder; the new document opens with its headings, lists, tables and footnotes, and History shows an "Import" version. NOT VERIFIED (human)
- From that document's Page setup panel, "Download Word file (.docx)", open the export in LibreOffice and compare headings, lists, tables (merged cells included) and footnotes with the editor. NOT VERIFIED (human)
- Known limit to look at: paragraph alignment and page breaks do not survive the trip through pandoc into Word (pandoc has no paragraph alignment; a page break is written as a "Page Break" paragraph style with page-break-before). NOT VERIFIED (human)

## Phase 8

- Every route (`/home/`, a folder, Shared with me, Starred, Trash, Notifications, Admin, and a document's editor, setup, share and history pages) can be used with the keyboard only: the skip link first, a visible focus ring, focus in the visual order, Alt+F10 and F6 in the editor, and the "Keyboard shortcuts" dialog on Mod+/. NOT VERIFIED (human)
- Every route at 390 px wide: the rail becomes a "Menu" disclosure, tables scroll sideways, forms stack, and a document reads and takes comments with the line "Editing needs a wider window. You can read and comment here." while its pages keep their size and pan. NOT VERIFIED (human)
- A screen reader (VoiceOver or NVDA) names the editor's regions as it moves through them: Formatting, Outline, Document pages, the comment margin, Document status, and the "Document" text area. NOT VERIFIED (human)
- `docs/tuning.md` has a kept value and a reason for every assumption of SPEC 5 apart from the film's; check that each reason holds, and decide whether the platform's total storage quota (undocumented in the digest) is enough for `snapshot.keepAuto` at the body cap. NOT VERIFIED (human)

## Phase 9

- Open the Space and see Tidewater Supply Co. with its ten demo documents (Holiday shipping cutoffs in the trash, the two recovery documents on /admin/). NOT VERIFIED (human)
- Open "Q1 2027 operating plan" and count nine pages, with 4 open comments (1 detached), 11 resolved and the eight versions of the history mock. NOT VERIFIED (human)
- "View as" each persona once (Maya Lindqvist, Ines Halloran, Dev Okafor, Renee Marsh, Priya Raman, Tomas Varga) and compare with docs/persona-walk.md. NOT VERIFIED (human)
- Put CRON_KEY in .flight/env and run `node tools/cron-once.mjs` (expects 204, then 404); the daily path may first need declaring as a cron in spacefast.config.ts. NOT VERIFIED (human)
- Drop the spike tables listed in docs/spikes/README.md and the README (spike1Blobs, spike2Texts, spike2Atomic, spike3Chunks, the bucket spike3Images) once nothing needs them. NOT VERIFIED (human)
- Decide whether to open the Space; it stayed private for the whole flight. NOT VERIFIED (human)

## Phase 10

**The film was not rendered.** No file exists at `video/out/nebula-docs-walkthrough.mp4` and nothing was uploaded (`Upload: NOT DONE (human)`). Two steps blocked:

- **P10-06, the live capture.** The host's permission classifier refused `npm run video:capture`, because the capture writes to the live Space.
- **P10-08, the narration.** `ELEVENLABS_API_KEY` was absent from the run's environment. The owner decision allows no other voice and no silence.

P10-11 to P10-22 and P10-24 to P10-26 were skipped behind those two. They cover the chapter scenes, sound, captions, review, render, verification and the narration budget.

What is built and checked:
- `video/` scaffold;
- script and shot list;
- facts and build tools;
- capture and narration tools, both dry-run and smoke tested;
- the shared paper, frame, camera, pointer, caret and highlight pieces, all snapshotted;
- `video/README.md`.

Checks for the operator:
- Allow or run `npm run video:capture` on the freshly seeded Space. It takes about 30 minutes and writes to the Space; continue with `-- --resume` if it is interrupted. Then commit `video/capture.lock.json`. NOT VERIFIED (human)
- Export `ELEVENLABS_API_KEY` and run `npm run video:narrate`, then `npm run video:build`. The total must fall within 360 to 480 s. The dry run needs 5326 of 24000 characters. NOT VERIFIED (human)
- Re-run the flight to build the skipped chapter, sound, caption, review, render and verify tasks. NOT VERIFIED (human)
- Once rendered: watch the film end to end, check its claims against what the build does, and listen to the narration and the mix. NOT VERIFIED (human)
- Decide whether to drop the spike tables and whether to open the Space; it stayed private. NOT VERIFIED (human)
