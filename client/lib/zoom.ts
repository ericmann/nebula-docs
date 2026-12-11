// Zoom scales (docs/SPEC.md 6.5 "Zoom"; rule 22): pure, from the desk's measured width, never the window's. A scale
// is a fraction (1 is 100%) and is clamped to the smallest and largest configured steps (percentages).
import { config } from "../../sp/lib/config";

function clamp(scale: number, steps: number[]): number {
  if (steps.length === 0) return scale;
  let lo = steps[0] ?? 100;
  let hi = lo;
  for (const s of steps) {
    if (s < lo) lo = s;
    if (s > hi) hi = s;
  }
  if (scale < lo / 100) return lo / 100;
  if (scale > hi / 100) return hi / 100;
  return scale;
}

// One page across the desk, less its padding on both sides.
export function fitWidthScale(deskWidthPx: number, pageWidthPx: number, paddingPx: number, steps: number[] = config.zoom.steps): number {
  if (pageWidthPx <= 0) return 1;
  return clamp((deskWidthPx - 2 * paddingPx) / pageWidthPx, steps);
}

// Two pages and the gap between them across the desk, less its padding on both sides.
export function twoPagesScale(
  deskWidthPx: number,
  pageWidthPx: number,
  gapPx: number,
  paddingPx: number,
  steps: number[] = config.zoom.steps,
): number {
  const width = 2 * pageWidthPx + gapPx;
  if (width <= 0) return 1;
  return clamp((deskWidthPx - 2 * paddingPx) / width, steps);
}
