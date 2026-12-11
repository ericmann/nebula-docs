# Manual checks

What only a person can check, per phase. Every item is `NOT VERIFIED (human)` until a person does it.

## Phase 0

- Read `docs/spikes/README.md` (the spike digest) and `docs/spikes/gate.md` (verdict GO). NOT VERIFIED (human)
- Confirm that the spike kinds listed under "Spike tables" in the digest (`spike1Blobs`, `spike2Texts`, `spike2Atomic`, `spike3Chunks`, and the file bucket `spike3Images`) are the only spike tables on the Space (`node tools/sf.mjs db tables --json`), and drop them after the flight. NOT VERIFIED (human)
