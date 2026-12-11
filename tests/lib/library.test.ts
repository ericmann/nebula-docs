import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { bodyKeyFor, emptyBody, orderDocs, type LibraryDoc } from "../../sp/lib/library";
import { validateBody } from "../../sp/lib/validate";

function doc(id: number, title: string, updatedAt: number): LibraryDoc {
  return { id, title, updatedAt, ownerId: 1, ownerName: "A", folderId: null, location: "", role: "owner", openThreads: 0, starred: false, trashedAt: null, sizeBytes: 0 };
}

describe("orderDocs", () => {
  it("edited order is newest first with id as the tie-break", () => {
    const rows = [doc(1, "a", 10), doc(2, "b", 30), doc(3, "c", 30), doc(4, "d", 20)];
    expect(orderDocs(rows, "edited").map((r) => r.id)).toEqual([3, 2, 4, 1]);
  });
  it("title order ignores case and breaks ties by id", () => {
    const rows = [doc(5, "beta", 1), doc(2, "Alpha", 1), doc(3, "alpha", 1), doc(1, "Gamma", 1)];
    expect(orderDocs(rows, "title").map((r) => r.id)).toEqual([2, 3, 5, 1]);
  });
  it("orderDocs does not mutate its input", () => {
    const rows = [doc(1, "b", 1), doc(2, "a", 2)];
    const before = rows.map((r) => r.id);
    orderDocs(rows, "title");
    orderDocs(rows, "edited");
    expect(rows.map((r) => r.id)).toEqual(before);
  });
});

describe("bodies", () => {
  it("emptyBody passes validateBody", () => {
    const body = emptyBody(config.body.schemaVersion);
    expect(validateBody(body, config.body.maxBytes, config.body.schemaVersion)).toEqual([]);
    expect(JSON.parse(body)).toEqual({ schemaVersion: config.body.schemaVersion, type: "doc", content: [] });
  });
  it("bodyKeyFor is stable for a document and revision", () => {
    expect(bodyKeyFor(12, 3)).toBe("d12r3");
    expect(bodyKeyFor(12, 3)).toBe(bodyKeyFor(12, 3));
    expect(bodyKeyFor(12, 4)).not.toBe(bodyKeyFor(12, 3));
    expect(bodyKeyFor(1, 23)).not.toBe(bodyKeyFor(12, 3));
  });
});
