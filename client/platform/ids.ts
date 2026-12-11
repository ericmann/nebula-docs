// Id source for block ids (docs/SPEC.md 6.4): a counter seeded once from the client clock. No randomness.
import { formatBlockId } from "../lib/blockId";
import { nowMs } from "./clock";

export type IdSource = { next: () => string };

export function createIdSource(): IdSource {
  const seed = nowMs();
  let n = 0;
  return {
    next: () => {
      n = n + 1;
      return formatBlockId(seed, n);
    },
  };
}
