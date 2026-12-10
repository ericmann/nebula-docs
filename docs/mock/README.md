# Nebula Docs mock

Live canvas: https://claude.ai/artifact/112NszCFTab9i7NJx7J7kS (six artboards; the links between them work in Play).

The `.dc.html` files here are the artboards' source. They need the canvas runtime, so read them as reference markup, not as pages to open. Names, numbers and document text are demo content; `[BRACKETED]` cells are placeholders.

## Screens

| File | Route | Must show |
|---|---|---|
| `Main.dc.html` | `/home/` | A narrow white rail: New document, Home, Shared with me, Starred, Trash, folders, Notifications, Admin. A one-line recovered-draft notice. "Recently opened" as page thumbnails that are scaled-down real pages. "All documents" as a dense table (36 px rows): name, location, owner, access, open comments, edited. |
| `Editor.dc.html` | `/d/[id]/` | One 48 px title bar (breadcrumb, title, save state, who is reading, History, Share) and one 40 px toolbar (undo, zoom, style, font, size, B I U S, link, comment, align, lists, Insert, Page setup, Print). A 200 px outline with page numbers. The desk: a ruler with shaded margins, then fixed 816 by 1056 pages stacked with a gap, scrolling. Page 1 has no running header and carries a footnote at its foot; page 2 has the header; both have page numbers. Comments sit in the desk margin beside their anchors at 252 px wide: one open thread with a reply box, one "attached to the paragraph" after its quote changed, one plain; a line above them counts open, detached, and resolved. A status bar: page X of Y, words, paper and margins, zoom. |
| `Print.dc.html` | `/d/[id]/print/` | The same editor zoomed to two pages (the same page markup, scaled), with dashed margin guides, and a 320 px Page setup panel: paper, orientation, four margins, header, footer, first-page rule, then Export (Print or save as PDF, Download .docx) with a sentence on what each preserves. |
| `Share.dc.html` | `/d/[id]/share/` | Organization-wide access level with the guest rule stated. People with access: role, where the access comes from (direct grant or a folder), role select and Remove for direct grants only. Add a person from existing members and guests, with a role. Ownership transfer. A note that changes are audited. |
| `History.dc.html` | `/d/[id]/history/` | Version list with kind (current, automatic, named, before restore, import), time, author, word count; the retention rule. Selected version: name field, Make a copy, Restore, the note that restoring saves the current text first, and a read-only preview. |
| `Print.dc.html` | `/d/[id]/print/` | Page setup: paper, orientation, four margins, header, footer, first-page rule. Export: Print or save as PDF, Download Word file, what the Word file keeps, what comes later. Paginated preview with header and page numbers. |
| `Admin.dc.html` | `/admin/` | Counts: people, documents, storage, saves and conflicts. People: role select, status pill, documents owned, Approve, Deactivate or Reactivate; the member and guest rule. Join code and the default access for new documents. Document recovery: transfer from a deactivated owner, restore from trash, with titles and owners only. |

## Tokens

`Main`, `Editor` and `Print` use the tokens below. `Share`, `History` and `Admin` still carry the first-pass look and are to be redrawn to match once this direction is agreed.

| Token | Value |
|---|---|
| Chrome / desk / hairline | `#FFFFFF` / `#EEF0F2` / `#E4E6EA` |
| Ink / muted | `#16181D` / `#5F646D` |
| Accent / accent tint | `#3D4EE8` / `#EEF0FF` |
| Comment highlight / paragraph tint | `#FFE58A` / `#FFF6D6` |
| Notice | `#FFF8DB` with line `#EAD48A` |
| Page | white, 1 px `#D9DCE1` edge, soft shadow, square corners |
| Type, interface | Geist 13 px; 12 to 12.5 px secondary; 18 px page title |
| Type, document | Source Serif 4, 11 pt on a 22 px line; headings 16 pt and 13 pt; title 26 pt |
| Page geometry | Letter 816 by 1056 px, 96 px margins, 624 px measure; zoom by transform only |
| Controls | 28 px in toolbars, 30 px in forms and panels, 6 px radius |

Controls are sized for a desktop pointer (28 to 30 px), not for touch. Status and access are written as text, never color alone.
