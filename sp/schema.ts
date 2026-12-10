import { f, table } from "spacepress";

// Every table is deny-all (docs/SPEC.md rule 6). Only sp/data/ reads them, through db.system.
const DENY = { read: false, create: false, update: false, delete: false };

// Spike S1 (docs/spikes/1-browser-server.md). Kept, unused, until the operator drops it (SPEC 6.8).
export const spike1Blobs = table(
  {
    tag: f.text().max(64),
    body: f.text(),
    size: f.integer().default(0),
    createdAt: f.integer().default(0),
  },
  { access: DENY },
);
