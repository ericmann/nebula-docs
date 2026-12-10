# Spike S3: image bytes

## Question

Can server code in the running app write and then read a private Storage object? How do image bytes arrive from the browser on S1's transport? How does a route return bytes with a content type, for `/api/img/[id]/`?

## What was tried

Three publishes: v5 and v6 with throwaway pages, v7 with them removed. Two spike kinds are kept in `sp/schema.ts`: a private file bucket `spike3Images` (`files({ accept: image types, maxBytes, access: { create: "authenticated", read: "owner", delete: "owner" } })`) and a deny-all table `spike3Chunks` (the `rows` alternative). A 90,223-byte PNG was used throughout. Everything ran with the session through Playwright.

- **Server-side API.** `sf check` lists the methods of a file bucket in server code: `get(id)`, `readText(id)` and `readBase64(id)` only. **Server code cannot write a Storage object.** Writes come only from the browser.
- **Browser upload with the platform's client API.** A client component called `uploadFile(api.spike3Images, file)`. On the wire this is `POST /wp-json/spacepress/v1/files/spike3Images`, multipart, with `X-WP-Nonce`. The answer is 201 `{"data":{"id","bucket","filename","mime","size","sha256","ownerId","createdAt","url"}}`.
- **Browser upload from plain `fetch`** (what the static bundle would do): `FormData` with the field **`file`** (any other name gets 422 "Send the file as multipart/form-data field \"file\"") was 201. A `text/plain` file got 422 naming the accepted types. Without `X-WP-Nonce` the upload still succeeded on the session.
- **Server read.** `get(id)` returned the metadata and a signed `url` (`.../files/spike3Images/<id>/download?exp=...&sig=...`, valid about 5 minutes). `readBase64(id)` returned the base64 of the bytes (120,300 characters).
- **Signed download.** From the page with cookies: 200, `image/png`, 90,223 bytes, identical. With cookies omitted: 403, because the private Space's edge requires sign-in.
- **A route returning bytes.** A `route.ts` handler returns `Response | { status, headers, body?: string }`. `new Response(...)` accepts only a string body (F4001), and `atob` is unavailable (F4001). A string of characters 0 to 255, returned either way, arrived UTF-8 encoded (135,228 bytes, first byte 194): **a route cannot return raw binary.**
- **A route redirecting to the signed URL.** `{ status: 302, headers: { location: meta.url } }` worked. `fetch` followed it to 200 `image/png`, 90,223 identical bytes, and an `<img src>` pointed at the route loaded at 200x150. A `GET` route needs no `X-WP-Nonce` (a `POST` route does, per S1).
- **Rows.** The base64 went into `spike3Chunks` through a mutation, but it can only come back through a route as text, so serving it as an image would need a `data:` URL built in the browser.

## Result

Storage works, with one twist: the **browser** writes the object straight to the bucket endpoint, and server code only reads it. A route serves the image by checking access and redirecting to the object's short-lived signed URL. Raw bytes cannot leave a route.

## Decision

### Image recipe

`storage`.

- Schema: one private bucket, `export const imageFiles = files({ accept: [the four image types], maxBytes: config.image.maxBytes, access: { create: "authenticated", read: "owner", delete: "owner" } })`. `files()` requires a positive integer `maxBytes`, and rule 9 forbids writing the number outside `config.ts`, so `sp/schema.ts` imports `./lib/config` (a file that imports nothing). `sf check` accepts `config.image.maxBytes` there, and the `images` table row from the TDD. `images.storageRef` holds **the bucket file id as text** (for example `"17"`), and the row also keeps `mime` and `sizeBytes`. Name the bucket so it does not clash with a table export name (F1221), for example `imageFiles`.
- Upload (in `client/platform/server.ts`): `POST /wp-json/spacepress/v1/files/imageFiles`, `FormData` field `file`, header `X-WP-Nonce`. Read `data.id`. Then call the mutation `imagePut({ documentId, fileId })`. Server: `images.put(actor, documentId, fileId)` calls `can(doc.edit)`, reads `ctx.files.imageFiles.get(fileId)` (it must exist and its `ownerId` must be the signed-in user's id, read only through the actor door), checks `mime` against `config.image.types` and `size` against `config.image.maxBytes`, and inserts the `images` row. An uploaded file that is never attached stays orphaned in the bucket, which is harmless.
- Serving `/api/img/[id]/`: `route.ts` with `access = "authenticated"` and `GET` only. It runs `optionalActor(ctx)` (404 when null), then `images.get(actor, id)`, which calls `can(image.read)` (through `doc.read`) and returns `{ storageRef }`. Then `ctx.files.imageFiles.get(Number(storageRef))`, then `return { status: 302, headers: { location: meta.url, "cache-control": "private, no-store" }, body: "" }`. Return 404 on any refusal (never 403). The signed URL lasts about 5 minutes, so the editor re-requests the route rather than caching the signed URL.
- `image.maxBytes` stays 5000000 (not the 1000000 rows value). The bucket's own `maxBytes` enforces it as well.

## Fallback taken

None. `rows` was not needed: Storage writes from the browser and reads from the server both work. Note that `ctx.files` exists only in handler contexts (actions and routes); the `db` door rules do not cover it. Under rule 4, file-bucket calls therefore belong in `sp/data/images.ts`, called with the `ctx.files` handle passed in.
