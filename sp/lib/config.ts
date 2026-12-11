// Every tunable lives here (docs/SPEC.md section 5, rule 9). No tunable's number is written anywhere else.
// This file imports nothing: client/ and video/ import it too.
export const config = {
  labels: {
    product: "Nebula Docs",
  },
  body: {
    maxBytes: 2000000, // ⚠️ ASSUMPTION, tuned in P0-16: kept (S2 stored 16 MB intact); docs/tuning.md
    chunkChars: 48000,
    schemaVersion: 1,
  },
  save: {
    idleMs: 2000,
    minIntervalMs: 5000,
    retryMs: [2000, 5000, 15000],
  },
  lock: {
    heartbeatMs: 30000, // tuned P8-14: kept (docs/tuning.md)
    ttlMs: 120000, // tuned P8-14: kept (docs/tuning.md)
  },
  snapshot: {
    minIntervalMs: 600000, // tuned P8-15: kept (docs/tuning.md)
    keepAuto: 200, // tuned P8-15: kept (docs/tuning.md)
  },
  trash: {
    keepDays: 30,
  },
  image: {
    maxBytes: 5000000, // ⚠️ ASSUMPTION, tuned in P0-16: kept (S3 chose storage, not rows); docs/tuning.md
    types: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  },
  limits: {
    titleMax: 191,
    commentMax: 4000, // tuned P8-16: kept (docs/tuning.md)
    quoteMax: 500, // tuned P8-16: kept (docs/tuning.md)
    headerMax: 120,
    openThreadsMax: 200,
    pageSize: 50,
  },
  folder: {
    maxDepth: 8,
  },
  page: {
    dpi: 96,
    marginMinMil: 250,
    textMinMil: 2000,
    gapPx: 16,
  },
  paging: {
    debounceMs: 60, // ⚠️ ASSUMPTION, kept on P4-22's measurement; docs/tuning.md
    budgetMs: 150, // ⚠️ ASSUMPTION, kept on P4-22's measurement; docs/tuning.md
  },
  zoom: {
    steps: [50, 75, 90, 100, 125, 150, 200],
  },
  fonts: {
    document: ["Source Serif 4", "Geist", "Geist Mono"],
    sizesPt: [9, 10, 11, 12, 14, 18, 26],
  },
  join: {
    codeMinLength: 16,
  },
  rate: {
    write: "30/min",
    save: "30/min",
  },
  notify: {
    email: {
      enabled: false,
    },
  },
  admin: {
    countDays: 7,
  },
  orgDefaults: {
    generalAccess: "none" as const,
  },
  docDefaults: {
    paper: "letter" as const,
    orientation: "portrait" as const,
    marginMil: 1000,
    footerKind: "number_center" as const,
    firstPageDifferent: true,
    bodyFont: "Source Serif 4",
    bodySizePt: 11,
    lineHeight: 1.5,
  },
};
