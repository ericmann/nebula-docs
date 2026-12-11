// The folder tree's rules (docs/SPEC.md 6.1 "sp/lib/folders.ts"). Pure: the data layer passes the rows in.
export type FolderNode = { id: number; parentId: number | null };

function parentMap(folders: FolderNode[]): Map<number, number | null> {
  const map = new Map<number, number | null>();
  for (const f of folders) map.set(f.id, f.parentId);
  return map;
}

// Ancestor ids of id, nearest first. Stops at a missing parent and at a repeated id, so a stored loop cannot hang.
export function ancestors(folders: FolderNode[], id: number): number[] {
  const parents = parentMap(folders);
  const out: number[] = [];
  const seen = new Set<number>();
  seen.add(id);
  let next = parents.get(id);
  for (let guard = 0; guard <= folders.length; guard++) {
    if (next === undefined) break;
    if (next === null) break;
    const current: number = next;
    if (seen.has(current)) break;
    if (!parents.has(current)) break;
    out.push(current);
    seen.add(current);
    next = parents.get(current);
  }
  return out;
}

// True when parentId is childId itself or one of its descendants.
export function wouldCreateLoop(folders: FolderNode[], childId: number, parentId: number): boolean {
  if (parentId === childId) return true;
  for (const a of ancestors(folders, parentId)) {
    if (a === childId) return true;
  }
  return false;
}

// A root folder is 1.
export function depthOf(folders: FolderNode[], id: number): number {
  return ancestors(folders, id).length + 1;
}

// Levels below id: 0 for a folder with no children.
function heightBelow(folders: FolderNode[], id: number): number {
  let height = 0;
  let level: number[] = [id];
  const seen = new Set<number>();
  seen.add(id);
  while (level.length > 0) {
    const next: number[] = [];
    for (const f of folders) {
      if (f.parentId === null) continue;
      if (!level.includes(f.parentId)) continue;
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      next.push(f.id);
    }
    if (next.length > 0) height = height + 1;
    level = next;
  }
  return height;
}

// Codes in the order missing_parent, loop, too_deep. too_deep counts the moved folder's deepest descendant.
export function validateMove(folders: FolderNode[], childId: number, parentId: number | null, maxDepth: number): string[] {
  const codes: string[] = [];
  const parents = parentMap(folders);
  if (parentId !== null && !parents.has(parentId)) {
    codes.push("missing_parent");
    return codes;
  }
  if (parentId !== null && wouldCreateLoop(folders, childId, parentId)) codes.push("loop");
  let newDepth = 1;
  if (parentId !== null) newDepth = depthOf(folders, parentId) + 1;
  if (newDepth + heightBelow(folders, childId) > maxDepth) codes.push("too_deep");
  return codes;
}
