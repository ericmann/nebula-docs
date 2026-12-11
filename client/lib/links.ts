// Links accept only http:, https: and mailto: (docs/SPEC.md 6.4 "Links"). Anything else is dropped.
const ALLOWED = ["http:", "https:", "mailto:"];

export function safeHref(href: string): string | null {
  const h = href.trim();
  const colon = h.indexOf(":");
  if (colon <= 0) return null;
  const scheme = h.slice(0, colon + 1).toLowerCase();
  if (!ALLOWED.includes(scheme)) return null;
  for (const c of h) {
    if (c.charCodeAt(0) < 0x20) return null;
  }
  return h;
}
