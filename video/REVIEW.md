# Review before render

Written after `npm run video:build` (210 of 213 tasks, 960 tests) and `npm run video:check` passed (0 errors, 0 warnings), as `~/.claude/skills/hyperframes/references/review.md` describes. Snapshots: the midpoint of every scene and both sides of every chapter change (0.45 s before, 0.1 s after), plus 0 s and 417.5 s, 73 frames in all, each read. `node video/tools/hf.mjs check --json`: ok, with no lint, runtime, motion, contrast, craft or audio finding left. The only remaining layout findings are info-level overflows of the camera layers, which are intentional.

## Notes, ranked

- **P0** · c9-facts (387 to 395 s) · the voice says the counts the facts held when it was narrated (181 of 207 tasks, 942 tests), while the screen and captions show the facts of the last build (210 of 213, 960) → before render, run `npm run video:build` with the final facts, then `npm run video:narrate` (only c9-facts is re-synthesized, about 80 characters; it needs ELEVENLABS_API_KEY), then `npm run video:build`, `node video/tools/mix.mjs` and `npm run video:captions` again · the scene reads the counts from the timeline, so nothing else changes.
- **P1** · chapter 2 from 40 s, c4-saved, chapter 10 · the Film draft's heading reads "Where we areWhere we are": the live capture typed it twice (P10-06). It is a real capture and is not retouched → re-capture chapter 2 with `capture.mjs --fresh-film` (operator: it writes to the Space) · every scene reads its measurements from the data, so a re-capture needs only `node video/tools/build.mjs`.
- **P1** · c7-roundtrip (308 to 316 s) · no capture of Word exists, so the outline stands in while the narrator lists what the file carries → capture the downloaded .docx opened in a word processor, if the operator wants this shot to show it · the shot stays honest as it is.
- **P2** · c6-detached · the card's note sits at the top edge of its capture and is partly cut → a capture scrolled 40 px higher.
- **P2** · c6-resolve · the resolved counter was measured off-screen, so the resolve has no ring after the change → re-measure.

## Per scene

| Scene | Start (s) | Capture (scale on screen) | On screen at the midpoint | Named thing highlighted | Text overflow | Mount defect | Motion judged from stills |
|---|---|---|---|---|---|---|---|
| c1-question | 0 | drawn (no capture) | The sheet rises onto the desk; the question in display serif; page, people and house drawn in on their words. | n/a | none | none | slow push 1.00 to 1.01; per-word blur-in |
| c1-today | 8.709 | drawn (no capture) | The grey question; three copies of the sheet slid out with drawn arrows (file sent around). | n/a | none | none | copies arrive expo.out and return power3.in |
| c1-name | 16.211 | drawn (no capture) | "Nebula Docs" at 120 px on the sheet, corner margins, a browser outline; the page turns at the end. | n/a | none | none | page turn 0.8 s power2.inOut into chapter 2 |
| c2-new | 24.549 | ch2-new-doc, live, fit 0.45 to 0.52 (under 1:1) | The new Film document as Maya; the frame slid on over chapter 1's sheet; the page ringed on "real page". | page ringed | none | none | glide to page, back to wide |
| c2-ruler | 33.583 | ch2-ruler, live, at most 0.90 (under 1:1) | Ruler ringed close, then the page edge ringed on the desk. | ruler, page | none | none | two glides; rings 2 px with 55% dim |
| c2-type | 40.295 | ch2-type-* stills, live, 0.50 | Title, heading and paragraph typed still by still with the drawn caret; pointer on the style menu before each style change. | caret on each still | none | none | 19 stills at the cadence of the phrase |
| c2-styles | 48.215 | ch2-style-menu, live, at most 0.99 | The style menu ringed close (Heading 1), then the heading ringed. | style menu, heading | none | none | pointer click into the heading wipes the menu change in |
| c2-list-table | 55.392 | ch2-list/ch2-table stills, live, 0.50 | List and table typed in; list ringed on "goals", table on "budget". | list, table | none | none | pointer to list button and to the table before each run |
| c2-more | 63.451 | ch2-insert-menu, live, 0.90 | Insert menu opened by the pointer (wipe), then ringed close. | menu | none | none | camera under drift; seam on the wide view |
| c2-zoom | 71.278 | ch2-zoom-two/back, live, 0.45 | Two pages side by side, then back at 100%; page ringed and held still for "not a single line moves"; frame turns over onto chapter 3. | page | none | none | two page-frame wipes; page turn |
| c3-plan | 80.126 | ch3-plan/outline, live, up to 0.68 | The nine-page plan; page, outline and its page-number column ringed in turn; label "The outline". | page, outline, numbers | none | none | turned back of chapter 2 slides away |
| c3-jump | 88.371 | ch3-outline to ch3-page4, live, 0.63 | Pointer clicks "4. Risks" in the outline; page 4 wipes in; the row and the section top ringed. | row, section top | none | none | camera under drift; seam on the wide view |
| c3-footnote | 94.619 | ch3-footnote/header, live, up to 0.81 | Footnote at the foot of its page ringed, then the running header, then the status line with its page numbers. | note, header, status | none | none | two scroll wipes |
| c3-count-find | 102.539 | ch3-header to ch3-find, live, 0.81 | Status line (page and word count) ringed; find bar wipes in; match count "2 of 20" ringed. | status line, count | none | none | camera under drift; seam on the wide view |
| c3-replace | 110.691 | ch3-replace, live, up to 0.72 | Replace all pressed; the replaced text and the outline ("5. Schedule") follow; outline ringed; a sheet with chapter 4 slides on. | outline | none | none | sheet slides on (expo.out) |
| c4-saved | 118.053 | ch4-saved-a/b, live, up to 0.99 | Words typed with the caret; status "Saved - version 9" ringed and ticks to 10. | status line | none | none | grow() widens the wipe, no second image |
| c4-editing | 126.716 | ch4-editing-line, live, 0.72 | "Ines Halloran is editing. You can read and comment." ringed; label "One person edits at a time". | editing line | none | none | camera under drift; seam on the wide view |
| c4-recovered | 134.728 | ch4-recovered, live, 0.50 | Home with the unsaved-text notice ringed; label "the draft stays in your browser". | notice | none | none | camera under drift; seam on the wide view |
| c4-history | 142.648 | ch4-history, live, 0.56 | Version list ringed, then "Sent to leadership". | versions, named version | none | none | camera under drift; seam on the wide view |
| c4-preview | 150.475 | ch4-preview, live, 0.63 | Pointer opens "Sent to leadership" (read-only view wipes in), then goes to Make a copy. | version row, Make a copy | none | none | camera under drift; seam on the wide view |
| c4-restore | 157.744 | ch4-restore, live, 0.81 | Pointer hovers Restore this version; the sentence that the current text is saved first ringed; frame slides off onto chapter 5. | restore, sentence | none | none | slide off (power3.in) |
| c5-share | 165.246 | ch5-share, live (full page), 0.54 | Share page; people-with-access table ringed; label "with which role". | people | none | none | camera under drift; seam on the wide view |
| c5-org | 172.98 | ch5-org, live, 0.72 | Everyone at Tidewater Supply Co. can view, ringed. | general access | none | none | camera under drift; seam on the wide view |
| c5-aiko | 179.785 | ch5-org to aiko-added, live, 0.58 | Pointer chooses Aiko and presses Add (a real write); her row wipes in and is ringed. | Aiko's row | none | none | camera under drift; seam on the wide view |
| c5-priya | 186.218 | ch5-aiko-added to ch5-priya, live, 0.54 | Priya's guest row ringed, the "guests never" line ringed, then Priya's own one-document list ringed. | Priya row, general, list | none | none | camera under drift; seam on the wide view |
| c5-renee | 195.809 | ch5-renee, live, 0.72 | Renee's row with Folder "Planning / 2027" ringed; frame turns over onto chapter 6. | Renee's row | none | none | page turn |
| c6-dev | 202.521 | ch6-dev-select/comment, live, up to 0.68 | As Dev: selected phrase ringed, pointer presses Comment, the card wipes in and is ringed. | phrase, card | none | none | turned back slides away |
| c6-role | 210.301 | ch6-dev-comment, live, 0.59 | Dev's card ringed, then the highlighted text he cannot edit. | card, highlight | none | none | camera under drift; seam on the wide view |
| c6-card | 218.221 | ch6-maya-card, live, 0.59 | Back as Maya: her card ringed, then the highlighted phrase. | card, highlight | none | none | the Viewing-as bar is scrolled out; narration and label carry the persona |
| c6-reply | 225.815 | ch6-reply/rewrite stills, live, up to 0.72 | Reply wipes into the card and is ringed; the paragraph scrolls in and the rewrite types with the caret; the highlight that follows is ringed. | reply, highlight | none | none | camera under drift; seam on the wide view |
| c6-detached | 233.688 | ch6-detached, live, up to 0.81 | The card's note "Attached to the paragraph..." ringed, then the paragraph. | note, paragraph | none | none | card note is partly cut at the capture's top |
| c6-resolve | 243.094 | ch6-resolve, live, 0.72 | Pointer presses on the card; the page without it wipes in. | card note (before) | none | none | no ring after resolve: the counter was measured off-screen |
| c6-notify | 251.106 | ch6-notifications, live, 0.68 | Notifications list; Dev's new comment ringed, then the list; label "Nothing is sent by email". | row, list | none | none | camera under drift; seam on the wide view |
| c6-no-tracking | 259.165 | ch6-notifications, live, up to 0.68 | Notifications under a drift with two labels; a sheet with chapter 7 slides on. | none (labels only) | none | none | sheet slides on |
| c7-import | 267.038 | ch7-import to ch7-imported, live, 0.81 | Pointer presses Import .docx; the imported document wipes in; label "right here in your browser". | Import button | none | none | camera under drift; seam on the wide view |
| c7-imported | 275.747 | ch7-imported, live, up to 0.72 | Imported heading ringed, then the outline of imported headings; label "arrive intact". | heading, outline | none | none | table and footnotes were measured below the fold, so the outline carries the structure |
| c7-setup | 283.295 | ch7-setup/repaginated, live, up to 0.63 | Pointer opens Page setup; Left margin ringed; pointer widens it; repaginated outline ringed. | left margin, outline | none | none | camera under drift; seam on the wide view |
| c7-print | 291.029 | ch7-pdf + ch7-pdf.pdfpage, live, 0.42 both | Editor page and the PDF page side by side at one scale, tops level; PDF page, editor page and the heading across both ringed. | pages, heading line | none | none | camera holds still while paired (alignment) |
| c7-download | 299.506 | ch7-download, live, up to 0.72 | Download Word file (.docx) hovered and ringed, then the margin field. | button, margin | none | none | camera under drift; seam on the wide view |
| c7-roundtrip | 308.354 | ch7-download, live, 0.63 | Outline ringed while the narrator lists what the Word file carries; frame turns over onto chapter 8. | outline | none | none | weakest shot: no capture of Word exists |
| c8-people | 315.763 | ch8-people (full page), live, 0.45 | Admin page as the home account; camera travels to the people table and rings it. | people table | none | none | turned back slides away |
| c8-wren | 323.868 | ch8-wren-pending/approved, live, 0.63 | Wren's pending row ringed; pointer presses Approve (a real write); her active row wipes in. | Wren's row | none | none | camera under drift; seam on the wide view |
| c8-transfer | 330.441 | ch8-transfer, live, 0.59 | Pointer chooses a member and presses Transfer ownership (a real write); "Ownership was transferred" wipes in; the "never the text" note ringed. | admin note | none | none | camera under drift; seam on the wide view |
| c8-audit | 337.618 | ch8-audit, live, 0.59 | The audit line ringed; label "who did it, to what, and when"; an ink sheet covers the desk. | audit note | none | none | ink sheet slides up |
| c9-space | 344.98 | drawn (no capture) | Ink ground: one Space with sign-in, a database and a daily job drawn in. | n/a | none | none | push continues across the chapter |
| c9-door | 353.457 | drawn (no capture) | Wall of tables, the one door in accent, reads and writes through it, the role check. | the door (accent) | none | none | camera under drift; seam on the wide view |
| c9-browser | 362.166 | drawn (no capture) | Browser outside the Space, a Word sheet slides into it, the conversion service crossed out. | n/a | none | none | camera under drift; seam on the wide view |
| c9-nothing-else | 370.039 | drawn (no capture) | No other server, no email service, no public interface, each crossed out. | n/a | none | none | camera under drift; seam on the wide view |
| c9-built | 378.284 | drawn (no capture) | Diagram dims; a written specification and the flight's task list ticking. | n/a | none | none | camera under drift; seam on the wide view |
| c9-facts | 387.039 | drawn (no capture) | Counts from facts.json through the timeline: tasks done of planned, tests passing; the ink lifts to chapter 10. | n/a | none | none | audio still says the older counts (see P0) |
| c10-last | 395.562 | ch2-last-line stills over ch2-zoom-back, live, 0.68 | The plan's last line typed with the caret. | caret | none | none | doubled heading visible (P1) |
| c10-recap | 402.692 | ch2-last-line, live, up to 0.50 | Three labels in turn (words, ink, line); the frame slides off onto the sheet. | page | none | none | slide off |
| c10-close | 410.751 | drawn (no capture) | "Nebula Docs" in accent over "your documents, and everything around them, in a place that you own"; no address; last 2.5 s still. | n/a | none | none | final hold |

## Motion rules checked

- **No frozen picture over motion.maxFreezeSeconds (2.5 s).** Every capture scene runs under NDShot.glide: a slow drift fills every gap between glides, so the camera always moves. The exception is c7-print, which holds still while the pages are paired; rings change at most 1.3 s apart there. Every drawn scene runs a continuous push. The one deliberate stillness is the close's last 2.5 s. hyperframes check reports no `dead_stretch` (its threshold is 3 s).
- **No hard cut within a chapter.** Every capture scene starts and ends on its image's wide view. A different image on the same page always arrives as a wipe of the changed region, or of the page frame. Seam frames 0.45 s before and 0.1 s after each chapter change show the paper motif. The seams are a sheet sliding on (1 to 2, 3 to 4, 6 to 7), a page turn (2 to 3, 5 to 6, 7 to 8), a frame sliding off (4 to 5), the ink sheet rising (8 to 9) and the ink lifting (9 to 10), so the same transition is not used on every seam.
- **No capture above 1:1.** NDPaper.view caps the scale at 1, and the closest shot in the film is 0.99 (the style menu). The close-up files exist but are not needed.
- **Eases and durations.** These are linted. Rings are 2 px on screen, with the rest dimmed to 55%. Labels below the frame are timed from word timings, and their entrance styles vary.

## Not checked

- **The sound was measured, not heard.** `mix.mjs --measure` gives -16.1 LUFS and -2.3 dBTP, but nobody listened to the clicks and key ticks against the voice.
- **Phone-width legibility of labels** was not checked with `snapshot --review`. Labels are 28 px Geist on the desk, and the c9 labels are 32 px.
- **Story choices.** STORYLINES.md's storyline A is built; B and C were not.

