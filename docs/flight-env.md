# Flight environment

Recorded by P0-01. Presence only, never a value (rule 26).

## Starter files

All present: `package.json` (scripts typecheck, lint, test, check, space:publish, space:status, space:logs, space:session), `tsconfig.json`, `eslint.config.js`, `spacefast.config.ts`, `spacepress.config.ts`, `tools/sf.mjs`, `tools/session.mjs`, `tools/compiler-mem.mjs`, `tools/lib/browser.mjs`, `tools/walk.mjs`, `docs/platform/sextant-digest.md`, `docs/platform/sextant-compiler-memory.md`, `.spacefast/space.json`.

Note: `package.json` has no `space:session` dependency beyond the starter; `space:seed`, `space:smoke`, `build:client` are added by later tasks.

## Versions

- node: v24.11.1
- npm: 11.21.3
- Spacefast CLI (`sf --version`): 0.15.1
- Playwright: 1.65.2
- Chromium cached: yes (`chromium-1255`, `chromium_headless_shell-1255` in the Playwright cache)

## Dependencies

`npm ci` from the starter's `package-lock.json` (already tracked); exit 0.

## SPEC 7 commands on the untouched starter

typecheck 0, lint 0, test 0 (1 file, 1 test), check 0.

## Optional inputs

- `.flight/env`: ABSENT. `CRON_KEY: ABSENT (human)`; only the Phase 9 cron run needs it.
- `docs/platform/marginalia-*.md`: absent.
- `docs/platform/sextant-video/`: present.
- `ELEVENLABS_API_KEY` set: no.
- `npx hyperframes --version`: not installed (npx --no-install failed).

## Session

`npm run space:session`: exit 0, `signedIn: true`, base `https://nebula-docs.space.fast`, status 404 (nothing published yet), member none.

## Ignores

`.gitignore` already covers every line P0-01 lists; `git check-ignore .flight/env .spacefast/space.json` lists both.
