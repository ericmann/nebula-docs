// Library ordering and the bodies a new document starts with (docs/SPEC.md 6.1 "sp/lib/library.ts").
import type { DocRole } from "./types";

// One row of a document list, as the library pages show it.
export type LibraryDoc = {
  id: number;
  title: string;
  updatedAt: number;
  ownerId: number;
  ownerName: string;
  folderId: number | null;
  location: string;
  role: DocRole;
  openThreads: number;
  starred: boolean;
  trashedAt: number | null;
  sizeBytes: number;
};

function byEdited(a: LibraryDoc, b: LibraryDoc): number {
  if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
  return b.id - a.id;
}

function byTitle(a: LibraryDoc, b: LibraryDoc): number {
  const x = a.title.toLowerCase();
  const y = b.title.toLowerCase();
  if (x < y) return -1;
  if (y < x) return 1;
  return a.id - b.id;
}

// edited: updatedAt descending, then id descending. title: lower-cased title with <, then id ascending.
// A total order either way; the input is not mutated.
export function orderDocs(rows: LibraryDoc[], by: "edited" | "title"): LibraryDoc[] {
  const copy = rows.slice();
  if (by === "title") {
    copy.sort(byTitle);
    return copy;
  }
  copy.sort(byEdited);
  return copy;
}

export function emptyBody(schemaVersion: number): string {
  return `{"schemaVersion":${schemaVersion},"type":"doc","content":[]}`;
}

// A body's key: no randomness, and a retried save reuses it (PLAN.md Decisions).
export function bodyKeyFor(documentId: number, rev: number): string {
  return `d${documentId}r${rev}`;
}
