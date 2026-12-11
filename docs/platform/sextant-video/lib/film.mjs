// The look every scene shares (SPEC 6.8 "Look", "Motion"; video/SPEC.md): tokens, the sextant motif, the screen frame
// and the camera. Scene files under video/compositions/ are written from these pieces by the chapter generators, with
// every number already computed (camera from the shot's measured boxes, cues from the narration's word timings), so a
// composition is plain markup plus one paused GSAP timeline and nothing in it reads a clock.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const W = 1920;
export const H = 1080;

/** The application's tokens (docs/mock/README.md) and the film's two grounds. */
export const TOKENS = {
  ground: "#F4F5F7",
  surface: "#FFFFFF",
  line: "#DDE1E6",
  ink: "#16202A",
  muted: "#5A6572",
  accent: "#1F4FD8",
  navy: "#16202A",
  navyInk: "#FFFFFF",
  navyMuted: "#B8C2CC",
};

/** Where a captured screen sits: inside the 90% action-safe box, the page shown 0.9x at rest. */
export const FRAME = { x: 240, y: 90, w: 1440, h: 900, radius: 16 };

/** Eases by role (video/SPEC.md "Motion"). */
export const EASE = { arrive: "expo.out", move: "power2.inOut", exit: "power3.in", drift: "none", driftShort: "sine.inOut" };

/** The camera's glide to a named target, in seconds (0.9 to 1.4 s, video/SPEC.md). */
export const GLIDE = 1.1;

export function round(n, places = 3) {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

export function esc(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ---------------------------------------------------------------------------
// Fonts and tokens, inlined in every scene file (a scene file must declare the faces it uses)

const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

export function fontFaces() {
  const out = [];
  for (const [family, slug, weights] of [
    ["Inter", "inter", [400, 500, 600]],
    ["Space Grotesk", "space-grotesk", [600]],
  ]) {
    for (const w of weights) {
      for (const [sub, range] of [
        ["latin", LATIN],
        ["latin-ext", LATIN_EXT],
      ]) {
        out.push(`@font-face { font-family: "${family}"; font-style: normal; font-weight: ${w}; src: url("assets/fonts/${slug}-${sub}-${w}-normal.woff2") format("woff2"); unicode-range: ${range}; }`);
      }
    }
  }
  return out.join("\n");
}

// ---------------------------------------------------------------------------
// The motif: the sextant arc and its horizon line

/** The arc spans 60 degrees below its pivot; chapter n's tick is (n - 1) / 9 of the way across. */
const ARC = { r: 420, from: 60, to: 120 };

export function needleAngle(chapter) {
  return ARC.from + ((chapter - 1) * (ARC.to - ARC.from)) / 9;
}

function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return [round(cx + r * Math.cos(a), 2), round(cy + r * Math.sin(a), 2)];
}

/**
 * The motif's SVG, its pivot at (cx, cy): the arc with a tick every 5 degrees (a longer one every 15, numbered), the
 * needle (id `${prefix}-needle`, rotated by the timeline about the pivot) and the horizon line across the frame.
 * tone "navy" draws in white at 70%, "light" in ink at 40%; the needle is the accent.
 */
export function motifSvg(prefix, { cx, cy, horizonY, tone }) {
  const stroke = tone === "navy" ? "rgba(255,255,255,0.7)" : "rgba(22,32,42,0.4)";
  const label = tone === "navy" ? TOKENS.navyMuted : TOKENS.muted;
  const [ax, ay] = polar(cx, cy, ARC.r, ARC.from);
  const [bx, by] = polar(cx, cy, ARC.r, ARC.to);
  const ticks = [];
  for (let d = ARC.from; d <= ARC.to; d += 5) {
    const long = (d - ARC.from) % 15 === 0;
    const [x1, y1] = polar(cx, cy, ARC.r, d);
    const [x2, y2] = polar(cx, cy, ARC.r + (long ? 26 : 14), d);
    ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="2" />`);
    if (long) {
      const [lx, ly] = polar(cx, cy, ARC.r + 52, d);
      ticks.push(`<text x="${lx}" y="${ly}" fill="${label}" font-family="Inter" font-size="22" text-anchor="middle" dominant-baseline="middle">${d - ARC.from}</text>`);
    }
  }
  const [nx, ny] = polar(cx, cy, ARC.r - 8, 90);
  return `<svg id="${prefix}-motif" class="motif" data-layout-ignore width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
  <line id="${prefix}-horizon" x1="0" y1="${horizonY}" x2="${W}" y2="${horizonY}" stroke="${stroke}" stroke-width="2" />
  <g id="${prefix}-arc">
    <path d="M ${ax} ${ay} A ${ARC.r} ${ARC.r} 0 0 1 ${bx} ${by}" fill="none" stroke="${stroke}" stroke-width="3" />
    <line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="${stroke}" stroke-width="2" />
    <line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" stroke="${stroke}" stroke-width="2" />
    ${ticks.join("\n    ")}
    <circle cx="${cx}" cy="${cy}" r="10" fill="none" stroke="${stroke}" stroke-width="3" />
  </g>
  <g id="${prefix}-needle"><line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="${TOKENS.accent}" stroke-width="4" stroke-linecap="round" /></g>
</svg>`;
}

/** The needle's rotation about the pivot (SVG rotation is about the pivot via svgOrigin), as a timeline line. */
export function needleTween(prefix, { cx, cy, fromChapter, toChapter, at, duration }) {
  const from = round(needleAngle(fromChapter) - 90, 2);
  const to = round(needleAngle(toChapter) - 90, 2);
  return `tl.fromTo("#${prefix}-needle", { rotation: ${from}, svgOrigin: "${cx} ${cy}" }, { rotation: ${to}, svgOrigin: "${cx} ${cy}", duration: ${duration}, ease: "${EASE.move}" }, ${at});`;
}

/**
 * The chapter change the motif carries: the previous chapter's ground stays as a full-bleed panel above the new scene
 * while the horizon line sweeps down and the panel is cut away along it, and the needle swings from the previous
 * chapter's tick to this one's (0.8 s and 1.2 s, power2.inOut). Returns { markup, css, script } for the first second
 * of a chapter's first scene.
 */
export function chapterChange(prefix, { fromGround, fromChapter, toChapter }) {
  const color = fromGround === "navy" ? TOKENS.navy : TOKENS.ground;
  const tone = fromGround === "navy" ? "navy" : "light";
  const cx = W / 2;
  const cy = 120;
  const markup = `<div id="${prefix}-wipe" class="wipe"><div id="${prefix}-wipe-panel" class="wipe-panel"></div>${motifSvg(`${prefix}-cm`, { cx, cy, horizonY: 0, tone })}</div>`;
  const css = `#${prefix}-wipe { position: absolute; inset: 0; z-index: 50; pointer-events: none; }
#${prefix}-wipe-panel { position: absolute; inset: 0; background: ${color}; }
#${prefix}-wipe .motif { position: absolute; left: 0; top: 0; }`;
  const script = [
    `tl.fromTo("#${prefix}-wipe-panel", { clipPath: "inset(0% 0% 0% 0%)" }, { clipPath: "inset(100% 0% 0% 0%)", duration: 0.8, ease: "${EASE.move}" }, 0.2);`,
    `tl.fromTo("#${prefix}-cm-horizon", { y: 0 }, { y: ${H}, duration: 0.8, ease: "${EASE.move}" }, 0.2);`,
    needleTween(`${prefix}-cm`, { cx, cy, fromChapter, toChapter, at: 0, duration: 1.2 }),
    `tl.fromTo("#${prefix}-cm-arc, #${prefix}-cm-needle", { opacity: 1 }, { opacity: 0, duration: 0.4, ease: "${EASE.exit}" }, 0.9);`,
  ].join("\n");
  return { markup, css, script };
}

// ---------------------------------------------------------------------------
// The screen frame and the camera

/** A shot's capture record (assets/captures/<shot>.json) and whether its still exists on this machine. */
export function shot(id) {
  const path = join(videoDir, "assets", "captures", `${id}.json`);
  if (!existsSync(path)) throw new Error(`no capture for shot ${id} (run video/tools/capture.mjs)`);
  return JSON.parse(readFileSync(path, "utf8"));
}

export function captureSource() {
  const path = join(videoDir, "assets", "captures", "manifest.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { source: "missing" };
}

/** The frame shows the page at REST_SCALE when the camera is at rest. */
export const REST_SCALE = FRAME.w / 1600;

/**
 * The camera's state that frames a target box (page CSS px) with `pad` px of page around it: { x, y, scale } where the
 * page wrapper is translated by (x, y) and scaled by `scale` (origin top left) inside the frame. The scale never shows
 * the still larger than its own pixels (deviceScaleFactor), allowing for the drift on top (maxDrift).
 */
export function frameOn(record, box, { pad = 48, maxDrift = 1.03 } = {}) {
  const maxScale = record.deviceScaleFactor / maxDrift;
  const fit = Math.min(FRAME.w / (box.width + 2 * pad), FRAME.h / (box.height + 2 * pad));
  const scale = Math.max(REST_SCALE, Math.min(maxScale, fit));
  const pageW = record.page.width * scale;
  const pageH = record.page.height * scale;
  const cx = (box.x + box.width / 2) * scale;
  const cy = (box.y + box.height / 2) * scale;
  const x = -Math.max(0, Math.min(pageW - FRAME.w, cx - FRAME.w / 2));
  const y = -Math.max(0, Math.min(Math.max(0, pageH - FRAME.h), cy - FRAME.h / 2));
  return { x: round(x, 1), y: round(y, 1), scale: round(scale, 4) };
}

/** The camera at rest on the top of the page. */
export function restState() {
  return { x: 0, y: 0, scale: round(REST_SCALE, 4) };
}

/** Where a page-space box lands on the canvas under a camera state (for highlights, pointers and labels). */
export function onCanvas(box, cam) {
  return {
    x: round(FRAME.x + cam.x + box.x * cam.scale, 1),
    y: round(FRAME.y + cam.y + box.y * cam.scale, 1),
    width: round(box.width * cam.scale, 1),
    height: round(box.height * cam.scale, 1),
  };
}

/**
 * The frame's markup for one or two stills of the same page (the second, `after`, is revealed over a changed region).
 * Ids: `${prefix}-frame`, `${prefix}-drift`, `${prefix}-cam`, `${prefix}-still`, `${prefix}-after`.
 */
export function frameMarkup(prefix, record, { after } = {}) {
  const img = (id, rec) => `<img id="${id}" class="still" src="assets/captures/${rec.id}.png" width="${rec.page.width}" height="${rec.page.height}" alt="" />`;
  return `<div id="${prefix}-frame" class="screen-frame"><div id="${prefix}-drift" class="screen-drift"><div id="${prefix}-cam" class="screen-cam">${img(`${prefix}-still`, record)}${after ? img(`${prefix}-after`, after) : ""}</div></div></div>`;
}

export function frameCss(prefix) {
  return `#${prefix}-frame { position: absolute; left: ${FRAME.x}px; top: ${FRAME.y}px; width: ${FRAME.w}px; height: ${FRAME.h}px; border-radius: ${FRAME.radius}px; overflow: hidden; background: ${TOKENS.surface}; border: 1px solid ${TOKENS.line}; box-shadow: 0 24px 48px rgba(22, 32, 42, 0.12); }
#${prefix}-drift { position: absolute; left: 0; top: 0; width: ${FRAME.w}px; height: ${FRAME.h}px; }
#${prefix}-cam { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
#${prefix}-frame .still { position: absolute; left: 0; top: 0; display: block; }`;
}

/**
 * The camera's timeline: a set to the first state, a glide (GLIDE s, power2.inOut) to each later state at its cue, and
 * a slow drift of the whole frame (1.00 to 1.03) across the scene, linear only when it lasts 4 s or more, so the
 * screen is never still.
 */
export function cameraScript(prefix, states, duration) {
  const lines = [];
  const first = states[0].state;
  lines.push(`tl.set("#${prefix}-cam", { x: ${first.x}, y: ${first.y}, scale: ${first.scale} }, 0);`);
  for (let i = 1; i < states.length; i++) {
    const a = states[i - 1].state;
    const b = states[i].state;
    const at = round(Math.max(0, Math.min(states[i].at, duration - GLIDE)), 3);
    lines.push(`tl.fromTo("#${prefix}-cam", { x: ${a.x}, y: ${a.y}, scale: ${a.scale} }, { x: ${b.x}, y: ${b.y}, scale: ${b.scale}, duration: ${GLIDE}, ease: "${EASE.move}" }, ${at});`);
  }
  const ease = duration >= 4 ? EASE.drift : EASE.driftShort;
  lines.push(`tl.fromTo("#${prefix}-drift", { scale: 1, transformOrigin: "50% 50%" }, { scale: 1.03, transformOrigin: "50% 50%", duration: ${round(Math.max(duration, 0.3))}, ease: "${ease}" }, 0);`);
  return lines.join("\n");
}

/** The second still revealed over a changed region (page px), by a 0.6 s power2.inOut wipe inside that region. */
export function revealScript(prefix, record, region, at) {
  const t = round((region.y / record.page.height) * 100, 3);
  const r = round(100 - ((region.x + region.width) / record.page.width) * 100, 3);
  const b = round(100 - ((region.y + region.height) / record.page.height) * 100, 3);
  const l = round((region.x / record.page.width) * 100, 3);
  return [
    `tl.set("#${prefix}-after", { clipPath: "inset(${t}% ${round(100 - l, 3)}% ${b}% ${l}%)" }, 0);`,
    `tl.fromTo("#${prefix}-after", { clipPath: "inset(${t}% ${round(100 - l, 3)}% ${b}% ${l}%)" }, { clipPath: "inset(${t}% ${r}% ${b}% ${l}%)", duration: 0.6, ease: "${EASE.move}" }, ${at});`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// A scene file

/**
 * One sub-composition (format.md): everything inside <template>, the root styled as #root, one paused timeline
 * registered under the scene's id. ground: "light" or "navy".
 */
/**
 * A later fromTo on an element an earlier tween or set already drives must not render immediately: GSAP would show its
 * "from" values as the element's state before any tween starts (a highlight's exit would show the dim from frame 0).
 * The first tween on an element keeps immediateRender, so its start state holds until it plays.
 */
export function settleTweens(script) {
  const seen = new Set();
  return script
    .split("\n")
    .map((line) => {
      const m = line.match(/^(\s*tl\.(fromTo|set|to)\(")([^"]+)(".*)$/);
      if (!m) return line;
      const targets = m[3].split(",").map((t) => t.trim());
      const again = targets.some((t) => seen.has(t));
      for (const t of targets) seen.add(t);
      if (m[2] !== "fromTo" || !again || line.includes("immediateRender")) return line;
      // Insert into the third argument (the "to" vars): after the second "}, { ".
      let depth = 0;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === "{") {
          depth++;
          if (depth === 1) {
            count++;
            if (count === 2) return line.slice(0, i + 1) + " immediateRender: false," + line.slice(i + 1);
          }
        } else if (line[i] === "}") depth--;
      }
      return line;
    })
    .join("\n");
}

export function sceneFile({ id, ground, markup, css, script, grid = false }) {
  if (grid) {
    const p = id.replace(/[^a-z0-9]/g, "");
    markup = gridMarkup(p, ground === "navy" ? "navy" : "light") + markup;
    css = gridCss(p) + "\n" + css;
    script = gridScript(p, id, round(voiceEnd(id) - VOICE_LEAD + 1)) + "\n" + script;
  }
  script = settleTweens(script);
  const bg = ground === "navy" ? TOKENS.navy : TOKENS.ground;
  return `<template>
  <style>
${fontFaces()}
    #root { position: absolute; inset: 0; overflow: hidden; background: ${bg}; font-family: "Inter", sans-serif; color: ${ground === "navy" ? TOKENS.navyInk : TOKENS.ink}; }
${css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
${markup}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${script
  .split("\n")
  .map((l) => "    " + l)
  .join("\n")}
    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

// ---------------------------------------------------------------------------
// Narration cues (the voice starts VOICE_LEAD s into its scene; video/tools/build.mjs places it there)

export const VOICE_LEAD = 0.25;

/** A scene's word timings (assets/narration/<scene>.json). */
export function words(sceneId) {
  const path = join(videoDir, "assets", "narration", `${sceneId}.json`);
  if (!existsSync(path)) throw new Error(`no narration for ${sceneId} (run video/tools/narrate.mjs)`);
  return JSON.parse(readFileSync(path, "utf8")).words;
}

function norm(w) {
  return w.toLowerCase().replace(/[^a-z0-9%]/g, "");
}

/**
 * The scene-local time at which the narrator starts saying `phrase` (its first word, the nth occurrence), so text
 * lands on the word that says it. Throws when the phrase is not in the scene's narration.
 */
export function cueAt(sceneId, phrase, { nth = 1, end = false } = {}) {
  const ws = words(sceneId);
  const want = phrase.split(/\s+/).map(norm).filter(Boolean);
  let seen = 0;
  for (let i = 0; i + want.length <= ws.length; i++) {
    let ok = true;
    for (let j = 0; j < want.length; j++) if (norm(ws[i + j].word) !== want[j]) ok = false;
    if (ok && ++seen === nth) return round(VOICE_LEAD + (end ? ws[i + want.length - 1].end : ws[i].start), 3);
  }
  throw new Error(`"${phrase}" is not said in ${sceneId}`);
}

/** The voice's end in scene-local time. */
export function voiceEnd(sceneId) {
  const ws = words(sceneId);
  return round(VOICE_LEAD + ws[ws.length - 1].end, 3);
}

// ---------------------------------------------------------------------------
// Overlays inside the frame (frame-relative coordinates, so the drift carries them with the screen)

/** Where a page-space box lands inside the frame under a camera state. */
export function onFrame(box, cam) {
  return { x: round(cam.x + box.x * cam.scale, 1), y: round(cam.y + box.y * cam.scale, 1), width: round(box.width * cam.scale, 1), height: round(box.height * cam.scale, 1) };
}

/** The highlight's markup: the dim (an even-odd path with a hole over the box) and the 2 px accent outline. */
export function highlightMarkup(prefix, rect, { pad = 8 } = {}) {
  const x = round(rect.x - pad, 1);
  const y = round(rect.y - pad, 1);
  const w = round(rect.width + 2 * pad, 1);
  const h = round(rect.height + 2 * pad, 1);
  const r = 10;
  const perimeter = round(2 * (w + h), 1);
  return `<svg id="${prefix}" class="highlight" width="${FRAME.w}" height="${FRAME.h}" viewBox="0 0 ${FRAME.w} ${FRAME.h}" aria-hidden="true">
  <path id="${prefix}-dim" fill="rgba(22,32,42,0.4)" fill-rule="evenodd" d="M0 0 H${FRAME.w} V${FRAME.h} H0 Z M${x} ${y} h${w} v${h} h${-w} Z" />
  <rect id="${prefix}-outline" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${TOKENS.accent}" stroke-width="2" stroke-dasharray="${perimeter}" stroke-dashoffset="${perimeter}" pathLength="${perimeter}" />
</svg>`;
}

export function highlightCss() {
  return `.highlight { position: absolute; left: 0; top: 0; pointer-events: none; }`;
}

/**
 * The highlight's timeline: the dim fades to 40% ink (the screen stays at 60%, never under 55%) over 0.4 s while the
 * outline draws on over 0.5 s; both leave together at `until` (0.25 s).
 */
export function highlightScript(prefix, rect, { at, until, pad = 8 }) {
  const perimeter = round(2 * (rect.width + 2 * pad + rect.height + 2 * pad), 1);
  const lines = [
    `tl.fromTo("#${prefix}-dim", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "${EASE.move}" }, ${at});`,
    `tl.fromTo("#${prefix}-outline", { strokeDashoffset: ${perimeter} }, { strokeDashoffset: 0, duration: 0.5, ease: "${EASE.move}" }, ${at});`,
  ];
  if (until !== undefined) lines.push(`tl.fromTo("#${prefix}-dim, #${prefix}-outline", { opacity: 1 }, { opacity: 0, duration: 0.25, ease: "${EASE.exit}" }, ${until});`);
  return lines.join("\n");
}

/** The drawn pointer: a 28 px ink arrow with a white edge, and the accent ring a click draws once. */
export function pointerMarkup(prefix) {
  return `<div id="${prefix}" class="pointer"><svg width="28" height="34" viewBox="0 0 28 34" aria-hidden="true"><path d="M2 2 L2 28 L9 21 L14 32 L19 30 L14 19 L24 19 Z" fill="${TOKENS.ink}" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round" /></svg></div><div id="${prefix}-ring" class="pointer-ring"></div>`;
}

export function pointerCss(prefix) {
  return `#${prefix} { position: absolute; left: 0; top: 0; width: 28px; height: 34px; pointer-events: none; z-index: 20; }
#${prefix}-ring { position: absolute; left: 0; top: 0; width: 36px; height: 36px; margin: -18px 0 0 -18px; border: 3px solid ${TOKENS.accent}; border-radius: 50%; opacity: 0; pointer-events: none; z-index: 19; }`;
}

/**
 * The pointer's timeline. `moves` is a list of { at, x, y, click } in frame coordinates (the arrow's tip): the pointer
 * appears at the first point, then travels to each next one over 0.8 s on a curve (x and y on different eases), and
 * arrives 0.3 s before a click at `at`; a click draws the ring once (0.45 s) and does not repeat.
 */
export function pointerScript(prefix, moves, { until } = {}) {
  const lines = [];
  const first = moves[0];
  lines.push(`tl.set("#${prefix}", { x: ${first.x}, y: ${first.y} }, 0);`);
  lines.push(`tl.fromTo("#${prefix}", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "${EASE.move}" }, ${round(Math.max(0, first.at - 0.3))});`);
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1];
    const b = moves[i];
    const start = round(Math.max(a.at, b.at - 0.3 - 0.8));
    lines.push(`tl.fromTo("#${prefix}", { x: ${a.x} }, { x: ${b.x}, duration: 0.8, ease: "power2.inOut" }, ${start});`);
    lines.push(`tl.fromTo("#${prefix}", { y: ${a.y} }, { y: ${b.y}, duration: 0.8, ease: "power3.inOut" }, ${start});`);
  }
  for (const m of moves) {
    if (!m.click) continue;
    lines.push(`tl.set("#${prefix}-ring", { x: ${m.x}, y: ${m.y} }, ${round(Math.max(0, m.at - 0.01))});`);
    lines.push(`tl.fromTo("#${prefix}-ring", { opacity: 0.9, scale: 0.5 }, { opacity: 0, scale: 1, duration: 0.45, ease: "${EASE.arrive}" }, ${m.at});`);
  }
  if (until !== undefined) lines.push(`tl.fromTo("#${prefix}", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "${EASE.exit}" }, ${until});`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Labels that land on the narrator's words (copy from script.json or the captures, never retyped)

/** A label: one span per word, so each word can blur in on its own. */
export function labelMarkup(prefix, text, { x, y, size = 40, tone = "light", weight = 600, display = true, maxWidth = 1200 }) {
  const color = tone === "navy" ? TOKENS.navyInk : TOKENS.ink;
  const family = display ? `'Space Grotesk', 'Inter', sans-serif` : `'Inter', sans-serif`;
  const spans = text
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => `<span id="${prefix}-w${i}" class="label-word">${esc(w)}</span>`)
    .join(" ");
  return `<div id="${prefix}" class="label" style="left: ${x}px; top: ${y}px; font-size: ${size}px; font-weight: ${weight}; font-family: ${family}; color: ${color}; max-width: ${maxWidth}px;">${spans}</div>`;
}

export function labelCss() {
  return `.label { position: absolute; line-height: 1.2; letter-spacing: -0.01em; }
.label-word { display: inline-block; }`;
}

/** Each word blurs in (6 px to 0, 0.13 s, power2.out), 0.067 s apart from `at`; optionally all leave at `until`. */
export function labelScript(prefix, text, { at, until }) {
  const n = text.split(/\s+/).filter(Boolean).length;
  const lines = [];
  for (let i = 0; i < n; i++) {
    lines.push(`tl.fromTo("#${prefix}-w${i}", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.13, ease: "power2.out" }, ${round(at + i * 0.067)});`);
  }
  if (until !== undefined) lines.push(`tl.fromTo("#${prefix}", { opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(6px)", duration: 0.2, ease: "${EASE.exit}" }, ${until});`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// The chart grid: a faint nautical grid behind the drawn chapters that pans at a constant speed across them, so a
// sparse drawn frame (thin lines on a flat ground) still changes from frame to frame (SPEC 6.8: no stretch unchanged
// for longer than motion.maxFreezeSeconds; ffmpeg's freezedetect sees thin lines alone as still).

const GRID_CELL = 64;
const GRID_SPEED = 24; // px per second, along both axes
const GRID_PAD = 640;

/** The film-time start of a scene: the sum of the scenes before it (narration plus 1 s of air, as build.mjs times them). */
export function sceneStart(sceneId) {
  const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
  let t = 0;
  for (const s of script.scenes) {
    if (s.id === sceneId) return round(t);
    t += voiceEnd(s.id) - VOICE_LEAD + 1;
  }
  throw new Error(`no scene ${sceneId}`);
}

export function gridMarkup(prefix, tone) {
  const stroke = tone === "navy" ? "rgba(255,255,255,0.10)" : "rgba(22,32,42,0.07)";
  return `<svg id="${prefix}-grid" class="chart-grid" width="${W + GRID_PAD}" height="${H + GRID_PAD}" aria-hidden="true" data-layout-ignore><defs><pattern id="${prefix}-cell" width="${GRID_CELL}" height="${GRID_CELL}" patternUnits="userSpaceOnUse"><path d="M ${GRID_CELL} 0 L 0 0 0 ${GRID_CELL}" fill="none" stroke="${stroke}" stroke-width="1.5" /></pattern></defs><rect width="100%" height="100%" fill="url(#${prefix}-cell)" /></svg>`;
}

export function gridCss(prefix) {
  return `#${prefix}-grid { position: absolute; left: 0; top: 0; pointer-events: none; }`;
}

/** The grid's pan for a scene: continuous across seams because the offset is a function of film time. */
export function gridScript(prefix, sceneId, duration) {
  const t0 = sceneStart(sceneId);
  const from = round((t0 * GRID_SPEED) % GRID_CELL, 3);
  // A linear tween must last 4 s or more (video/tools/lint.mjs); a shorter scene simply ends part way along it.
  const span = Math.max(duration, 4);
  const to = round(from + span * GRID_SPEED, 3);
  return `tl.fromTo("#${prefix}-grid", { x: ${-from}, y: ${-from} }, { x: ${-to}, y: ${-to}, duration: ${round(span)}, ease: "none" }, 0);`;
}
