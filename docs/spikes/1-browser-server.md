# Spike S1: browser code and the server

## Question

How is the `nebula-editor.js` bundle served to a page of the Space, and how does it call the server, end to end with a 500,000-character ASCII string and a signed-in session? What does the 31st call in a minute return?

## What was tried

Two publishes (v1 with throwaway pages, v2 with them removed). One spike table, `spike1Blobs` (deny-all, kept in `sp/schema.ts`). With the session from `tools/session.mjs`, Playwright opened each spike page and ran the calls from the page itself.

- **(a) SpacePress client component.** `sp/components/Spike1A.tsx` (`"use client"`) with `useMutation(api.spike1Save)` from `spacepress/react`. Importing `client/main.ts` from it is refused by `sf check`: F1210 "imports ../../client/main (client/main.ts), which is outside sp/". An ESM copy of the bundle placed under `sp/components/` is refused too: F2001 "`document` isn't defined" (an imported `.js` is compiled as server-capable code). Without the bundle import, the component's own calls worked: it saved 500,000 characters and read them back identical.
- **(b) The bundle as a static file, calling the platform's action endpoint.** The page loads `/spike1/spike.js` and `/spike1/nebula-editor.js` (files under `public/`) through `export const metadata = { scripts: [{ src, strategy: "defer" }] }`. A component cannot render `<script>` (F4001 tells you to use `metadata.scripts`). The bound form's `/wp-json/spacepress/v1/actions/<name>` endpoint only answers a form post with a 303 redirect (`opaqueredirect` from `fetch`), so it cannot return JSON. The endpoint the platform's own client API uses works from plain `fetch`: `POST /wp-json/wp-abilities/v1/abilities/<app>/<kebab-name>/run` with `{"input":{...}}` and the header `X-WP-Nonce` set to the bound form's `_wpnonce`. It saved 500,000 characters (200 `{"id":3,"length":500000}`). The query `GET .../spike1-read/run?input[id]=3` returned the body identical.
- **(c) JSON routes.** `sp/app/spike/api/doc/route.ts` with `access = "authenticated"`, `GET` and `POST`. Without `X-WP-Nonce` every call answered 401 `unauthenticated` ("Sign in to do call route"). With the nonce: the POST stored 500,000 characters, the GET returned them identical, `ctx.user` was present (id 2), the `Origin` check (`origin === "https://" + host`) passed, and a `text/plain` POST got the route's own 415.
- **(d)** was not needed.

## Result

(a) fails as SPEC 9 item 1 words it: a client component cannot import the bundle. (b) works end to end through the abilities endpoint. (c) also works, but needs the same nonce.

- Abilities endpoint, mutation: `POST /wp-json/wp-abilities/v1/abilities/nebula-docs/<kebab-case export name>/run`, `content-type: application/json`, body `{"input":{...}}`. The response is the handler's return value as JSON, with no envelope.
- Abilities endpoint, query: `GET .../<name>/run?input[field]=value`. The values arrive as strings, so the handler converts them with `Number(...)`. A POST to a query answers 405 `rest_ability_invalid_method`.
- Errors: `throw new HttpError(409, "stale", "A newer version was saved.")` reaches the browser as status 409 with `{"code":"sp_stale","message":"A newer version was saved.","data":{"status":409,"title":"Conflict"}}`. The platform prefixes the code with `sp_`.
- Nonce: the bound form renders hidden `_wpnonce`, `_sp_return` and `_sp_form`. Pages with a client component or a bound form also carry `<script type="application/json" id="wp-script-module-data-@spacepress/client">` with `{"root":"/wp-json/","api":"/spacepress/v1","nonce":"..."}`. A page with neither carries no nonce. An abilities mutation without the nonce still succeeded (200) on the signed-in session. Routes refuse without it.
- Rate limit: `rateLimit: config.rate.write` ("30/min") on the mutation. The 31st call within the minute (3 earlier calls plus 27 in a loop, then the 28th of the loop) answered **429 with an HTML "429 Too Many Requests" page and no `Retry-After` header**. The client must treat any 429 as "retry later" without parsing the body.
- Static files: files under `public/` are served from `/` (`/spike1/spike.js`). `metadata.scripts` with `strategy: "defer"` loads a classic script, and the bundle mounted (`data-nebula-ready="1"`). `metadata.links: [{ rel: "stylesheet", href }]` loaded the CSS (the probe rule applied). `metadata` takes only title, description, canonical, robots, openGraph, twitter, viewport, themeColor, links, jsonLd and scripts.
- Publishing: `sf publish` leaves out files that match `.gitignore`, so `dist/` is never published. The bundle has to be copied under `public/` (S7 decides where).

## Decision

**(b): the bundle is a static file under `public/`, and the page loads it through `metadata.scripts`.** It calls `query` and `mutation` exports in `sp/actions/` through the abilities endpoint, with `X-WP-Nonce` read from a bound form the page renders. No JSON routes under `/api/doc/` are needed, and no file `sp/app/editor-mount.tsx` exists.

## Fallback taken

None needed (S1 has no fallback). If the abilities endpoint ever disappears, (c) is proven: JSON routes with the same nonce.

## Transport recipe

The server side is an ordinary action in `sp/actions/<aggregate>.ts`:

```ts
// sp/actions/doc.ts
import { mutation, query } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import { saveBody } from "../data/bodies";
import { toHttpError } from "./guard";

export const docSave = mutation({ access: "authenticated", rateLimit: config.rate.save }, async (ctx, input: { id: number; body: string; baseRev: number }) => {
  try {
    const actor = await requireActor(ctx);
    return await saveBody(actor, Number(input.id), input.body, Number(input.baseRev), nowMs());
  } catch (e) {
    return toHttpError(e); // throws HttpError(status, code, message)
  }
});

export const docHead = query({ access: "authenticated" }, async (ctx, input: { id: string }) => { /* Number(input.id) */ });
```

The client side lives only in `client/platform/server.ts`:

```ts
const APP = "nebula-docs";
function abilityUrl(name: string): string {
  // docSave -> doc-save
  return `/wp-json/wp-abilities/v1/abilities/${APP}/${name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}/run`;
}
function nonce(): string {
  const f = document.querySelector<HTMLInputElement>("form[data-nebula-nonce] input[name=_wpnonce]");
  return f ? f.value : "";
}
export async function callMutation(name: string, input: object): Promise<unknown> {
  const res = await fetch(abilityUrl(name), {
    method: "POST", credentials: "same-origin",
    headers: { "content-type": "application/json", accept: "application/json", "x-wp-nonce": nonce() },
    body: JSON.stringify({ input }),
  });
  return settle(res);
}
export async function callQuery(name: string, input: Record<string, string | number>): Promise<unknown> {
  const qs = new URLSearchParams();
  for (const k in input) qs.set(`input[${k}]`, String(input[k]));
  const res = await fetch(`${abilityUrl(name)}?${qs}`, { credentials: "same-origin", headers: { accept: "application/json", "x-wp-nonce": nonce() } });
  return settle(res);
}
async function settle(res: Response): Promise<unknown> {
  if (res.status === 429) throw { status: 429, code: "rate_limited" };   // the body is HTML
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw { status: res.status, code: String(data?.code ?? "").replace(/^sp_/, ""), message: data?.message ?? "" };
  return data;
}
```

Error status and code: the HttpError's status is the response status. The code is `data.code` with the `sp_` prefix removed. A `Conflict` detail (head rev, editor name) does not survive `HttpError`, so put it in the message, or have the client make a follow-up `query` for the head.

## Mount recipe

The page renders the mount element and a nonce form, and loads the files in its `metadata`:

```tsx
// sp/app/d/[id]/page.tsx
export const metadata = {
  title: "Document",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};
// in the JSX: a bound form, hidden, as the nonce carrier (any harmless mutation), and the mount point
<form action={noop} data-nebula-nonce="1" hidden><button>noop</button></form>
<div id="nebula-root" data-nebula-mount="editor" data-doc-id={String(id)} data-caps={JSON.stringify(caps)}></div>
```

Rules:
- Never render `<script>` in a component. Use `metadata.scripts`, with `strategy: "defer"` for the classic IIFE bundle.
- Every literal input `name` inside a bound form must be a field of its mutation's input type.
- The `/nebula/` path is provisional; S7 fixes it. `dist/` is git-ignored and so not published, so the build has to copy the bundle under `public/`.
- `metadata` is static per page module. Data for the client goes in `data-*` attributes on the mount element, which hold server-sent booleans only (rule 7).

## Session in tests

`tools/lib/browser.mjs` `openSession()` mints the session (`tools/session.mjs`, `.flight/state.json`) and returns `{ page, base }`. A walk opens `base + "/d/<id>/"`, waits for `[data-nebula-ready="1"]`, and can call the transport from inside the page with `page.evaluate(...)`, reading `_wpnonce` from the page's form. The session is the operator's own WordPress user (id 2 on this Space). Probes run from scratch files, not committed tools, and never print the session or a query string.
