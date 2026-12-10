# Spike S2: large text

## Question

How much text can an `f.text()` column store and return intact? What is the largest payload the save path (S1's abilities endpoint) accepts? Do `.length` and `.slice` on the server count characters as the browser does? Are several writes in one call atomic?

## What was tried

Two publishes: v3 with throwaway actions and a page, v4 with them removed. Two spike tables, `spike2Texts` and `spike2Atomic` (deny-all, kept in `sp/schema.ts`). With the session, Playwright opened the spike page. From inside the page it called a mutation through S1's transport (`POST /wp-json/wp-abilities/v1/abilities/nebula-docs/<name>/run` with `X-WP-Nonce` from the page's bound form), then a query (`GET .../run?input[id]=N`) to read the value back.

- The body was a repeated ASCII pattern containing JSON-significant characters (`{}[]":,\` and a newline), ending in `TAIL`. The mutation returned `body.length` and three `body.slice(...)` windows (head, offset 1000, tail), which were compared with the browser's own.
- Non-ASCII check: `"café 😀"` (7 UTF-16 code units in the browser).
- Atomicity: one mutation creates two rows tagged with a random tag and then throws `HttpError(500)`. A query then counts the rows with that tag.

## Result

| Size (ASCII characters) | Save | Save time | Server `.length` and `.slice` | Read back | Read time |
|---|---|---|---|---|---|
| 65,536 (64 KB) | 200 | 471 ms | equal | identical | 339 ms |
| 262,144 (256 KB) | 200 | 525 ms | equal | identical | 371 ms |
| 1,048,576 (1 MB) | 200 | 933 ms | equal | identical | 372 ms |
| 2,097,152 (2 MB) | 200 | 958 ms | equal | identical | 420 ms |
| 4,194,304 (4 MB) | 200 | 1,429 ms | equal | identical | 403 ms |
| 8,388,608 (8 MB) | 200 | 2,343 ms | equal | identical | 507 ms |
| 16,777,216 (16 MB) | 200 | 3,966 ms | equal | identical | 538 ms |

- **Largest `f.text()` value stored and returned intact:** at least 16 MB, the largest tried. The column is unbounded text, not 64 KB.
- **Largest payload the save path accepts:** at least 16 MB of body (about 16 MB of JSON request), the largest tried. No limit was reached.
- **Character counting:** for ASCII, server `.length` and `.slice` agree exactly with the browser at every size. For non-ASCII, the server also reported 7 for `"café 😀"` and returned the same text, so the runtime emulates UTF-16 code units. Rule 20 still applies, because the stored body is ASCII by contract.
- **Atomicity:** the mutation that wrote two rows and then threw answered 500 (`sp_boom`), and the count afterwards was **0**. A mutation's writes are one transaction and roll back on a throw (as the platform guide states).

## Decision

### Save protocol

`single`: one `mutation` call carries the whole body, up to `body.maxBytes` (2,000,000 today; 16 MB measured fine). No `bodies.appendPart` or part size is needed. The body is still stored in `bodyChunks` rows of `body.chunkChars` characters, as SPEC 5 requires; the column could hold more, but chunking keeps every row small.

### Atomicity

The writes inside one mutation are atomic: a throw rolls back every write made earlier in the call. So the flip-last order (write new chunks, then the snapshot, then update `documents` last) is not *required* for safety. It is kept anyway (SPEC 6.2): it costs nothing, and it stays correct if a write path ever runs outside a mutation (for example a page render, where atomicity was not tested).

Save timing: a 2 MB save took under 1 s and a read about 0.4 s, which fits `save.minIntervalMs`.

## Fallback taken

None. 2 MB (and 16 MB) bodies store and read back intact through the single-call path.
