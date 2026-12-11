// "Edited" labels for lists, from epoch seconds, without Date (rule 3): Today, Yesterday, or "Dec 4" (with the year
// when it differs). Days are UTC days, the runtime's own zone (docs/spikes/README.md, Clock).
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Civil date from days since 1970-01-01 (H. Hinnant's algorithm).
function civil(days: number): { y: number; m: number; d: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  let m = mp + 3;
  if (m > 12) m = m - 12;
  let y = yoe + era * 400;
  if (m <= 2) y = y + 1;
  return { y: y, m: m, d: d };
}

export function editedLabel(atSec: number, nowMs: number): string {
  if (atSec <= 0) return "";
  const day = Math.floor(atSec / 86400);
  const today = Math.floor(nowMs / 86400000);
  if (day === today) return "Today";
  if (day === today - 1) return "Yesterday";
  const c = civil(day);
  const t = civil(today);
  const label = (MONTHS[c.m - 1] as string) + " " + String(c.d);
  if (c.y === t.y) return label;
  return label + ", " + String(c.y);
}
