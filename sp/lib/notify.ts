// Notifications (docs/SPEC.md 6.1 "sp/lib/notify.ts" and 6.6 "Notifications"):
// who is told, and the key that keeps one row per recipient per event.

export type NotifyFacts = {
  actorId: number;
  ownerId: number;
  editorIds: number[];
  participantIds: number[];
  threadAuthorId: number;
  granteeId: number;
  newOwnerId: number;
};

// `<kind>:<documentId>:<threadId or 0>:<actorId>`.
export function dedupeKey(
  kind: string,
  documentId: number,
  threadId: number | null,
  actorId: number,
): string {
  const thread = threadId === null ? 0 : threadId;
  return kind + ":" + String(documentId) + ":" + String(thread) + ":" + String(actorId);
}

function candidates(kind: string, facts: NotifyFacts): number[] {
  const out: number[] = [];
  if (kind === "shared") {
    out.push(facts.granteeId);
    return out;
  }
  if (kind === "comment") {
    out.push(facts.ownerId);
    for (const id of facts.editorIds) out.push(id);
    return out;
  }
  if (kind === "reply") {
    for (const id of facts.participantIds) out.push(id);
    return out;
  }
  if (kind === "resolved") {
    out.push(facts.threadAuthorId);
    return out;
  }
  if (kind === "ownership") {
    out.push(facts.newOwnerId);
    return out;
  }
  return out;
}

// Ascending member id, no duplicates, never the actor; an unknown kind gives none.
export function recipients(kind: string, facts: NotifyFacts): number[] {
  const sorted = candidates(kind, facts).sort((a, b) => a - b);
  const out: number[] = [];
  for (const id of sorted) {
    if (id === facts.actorId) continue;
    if (out.length > 0 && out[out.length - 1] === id) continue;
    out.push(id);
  }
  return out;
}
