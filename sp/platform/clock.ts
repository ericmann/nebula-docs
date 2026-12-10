// The server's one clock (docs/SPEC.md rule 3). Everything else receives time as nowMs.
export function nowMs(): number {
  return Date.now();
}

export function nowSec(): number {
  return Math.floor(nowMs() / 1000);
}
