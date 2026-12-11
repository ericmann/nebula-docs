import { describe, expect, it } from "vitest";
import { dedupeKey, recipients, type NotifyFacts } from "../../sp/lib/notify";

function facts(over: Partial<NotifyFacts>): NotifyFacts {
  return {
    actorId: 1,
    ownerId: 2,
    editorIds: [],
    participantIds: [],
    threadAuthorId: 0,
    granteeId: 0,
    newOwnerId: 0,
    ...over,
  };
}

describe("notify", () => {
  it("the key is stable for the same inputs and differs by kind, document, thread and actor", () => {
    expect(dedupeKey("reply", 10, 20, 3)).toBe("reply:10:20:3");
    expect(dedupeKey("reply", 10, 20, 3)).toBe(dedupeKey("reply", 10, 20, 3));
    expect(dedupeKey("shared", 10, null, 3)).toBe("shared:10:0:3");
    const base = dedupeKey("comment", 10, 20, 3);
    expect(dedupeKey("reply", 10, 20, 3)).not.toBe(base);
    expect(dedupeKey("comment", 11, 20, 3)).not.toBe(base);
    expect(dedupeKey("comment", 10, 21, 3)).not.toBe(base);
    expect(dedupeKey("comment", 10, 20, 4)).not.toBe(base);
  });

  it("shared goes to the grantee", () => {
    expect(recipients("shared", facts({ granteeId: 5, editorIds: [6], ownerId: 2 }))).toEqual([5]);
  });

  it("comment goes to the owner and named editors", () => {
    expect(
      recipients("comment", facts({ ownerId: 2, editorIds: [9, 4], participantIds: [7], granteeId: 8 })),
    ).toEqual([2, 4, 9]);
  });

  it("reply goes to earlier participants", () => {
    expect(
      recipients("reply", facts({ ownerId: 2, participantIds: [6, 3], editorIds: [9] })),
    ).toEqual([3, 6]);
  });

  it("resolved goes to the thread's author", () => {
    expect(recipients("resolved", facts({ threadAuthorId: 6, participantIds: [3, 6] }))).toEqual([6]);
  });

  it("ownership goes to the new owner", () => {
    expect(recipients("ownership", facts({ newOwnerId: 8, ownerId: 2 }))).toEqual([8]);
  });

  it("the actor is never a recipient", () => {
    expect(recipients("shared", facts({ actorId: 5, granteeId: 5 }))).toEqual([]);
    expect(recipients("comment", facts({ actorId: 2, ownerId: 2, editorIds: [4] }))).toEqual([4]);
    expect(recipients("comment", facts({ actorId: 4, ownerId: 2, editorIds: [4] }))).toEqual([2]);
    expect(recipients("reply", facts({ actorId: 3, participantIds: [3, 6] }))).toEqual([6]);
    expect(recipients("resolved", facts({ actorId: 6, threadAuthorId: 6 }))).toEqual([]);
    expect(recipients("ownership", facts({ actorId: 8, newOwnerId: 8 }))).toEqual([]);
  });

  it("recipients are ascending and unique", () => {
    expect(
      recipients("comment", facts({ ownerId: 5, editorIds: [9, 5, 3, 9, 12] })),
    ).toEqual([3, 5, 9, 12]);
    expect(recipients("reply", facts({ participantIds: [10, 2, 10, 2, 7] }))).toEqual([2, 7, 10]);
  });

  it("an unknown kind has no recipients", () => {
    expect(
      recipients("mention", facts({ ownerId: 2, editorIds: [3], participantIds: [4], granteeId: 5 })),
    ).toEqual([]);
    expect(recipients("", facts({ granteeId: 5 }))).toEqual([]);
  });
});
