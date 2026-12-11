Verdict: GO

Transport: (b) the static bundle under `public/nebula/`, loaded by `metadata.scripts`, calls `sp/actions/` queries and mutations through `/wp-json/wp-abilities/v1/abilities/nebula-docs/<name>/run` with `X-WP-Nonce` from a bound form (spike S1, proven live with 500,000 characters).
Save protocol: single, one mutation carries the whole body; 2 MB (and up to 16 MB) stored and read back intact (spike S2).
