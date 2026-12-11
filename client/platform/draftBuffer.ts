// The draft buffer (docs/SPEC.md 6.4 "Draft buffer", rule 18): the only browser storage the app uses, one
// IndexedDB store keyed by document id. A database that cannot be opened degrades to no buffer: every call
// then resolves quietly (null, an empty list, or nothing) and the author never sees an error.
export type Draft = { body: string; baseRev: number; title: string; wordCount: number; atMs: number };
export type StoredDraft = Draft & { docId: number };

const DB_NAME = "nebula-drafts";
const STORE = "drafts";

let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (opening) return opening;
  opening = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "docId" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest | null, fallback: T): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve) => {
        if (db === null) {
          resolve(fallback);
          return;
        }
        try {
          const tx = db.transaction(STORE, mode);
          const req = act(tx.objectStore(STORE));
          let value = fallback;
          if (req) req.onsuccess = () => (value = (req.result as T | undefined) ?? fallback);
          tx.oncomplete = () => resolve(value);
          tx.onerror = () => resolve(fallback);
          tx.onabort = () => resolve(fallback);
        } catch {
          resolve(fallback);
        }
      }),
  );
}

export function putDraft(docId: number, draft: Draft): Promise<void> {
  const row: StoredDraft = { docId, ...draft };
  return run<unknown>("readwrite", (s) => s.put(row), null).then(() => undefined);
}

export function getDraft(docId: number): Promise<Draft | null> {
  return run<StoredDraft | null>("readonly", (s) => s.get(docId), null).then((row) => {
    if (!row) return null;
    return { body: row.body, baseRev: row.baseRev, title: row.title, wordCount: row.wordCount, atMs: row.atMs };
  });
}

export function clearDraft(docId: number): Promise<void> {
  return run<undefined>("readwrite", (s) => s.delete(docId), undefined);
}

// Every buffered draft, newest first (atMs descending, then docId ascending).
export function listDrafts(): Promise<StoredDraft[]> {
  return run<StoredDraft[]>("readonly", (s) => s.getAll(), []).then((rows) =>
    rows.slice().sort((a, b) => (b.atMs !== a.atMs ? b.atMs - a.atMs : a.docId - b.docId)),
  );
}
