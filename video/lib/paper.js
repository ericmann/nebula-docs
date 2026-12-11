// The film's shared motion (SPEC 6.9 "Motion"; video/SPEC.md MOTION), loaded once by video/index.html as
// window.NDPaper. Every function adds tweens to the timeline it is given. None of them reads a clock or plays
// anything, so every frame is a function of timeline time.
//   - The paper motif: a sheet slides onto the desk, or a page turns. Between chapters this is the only transition.
//   - The camera on a framed capture: a fit that never shows the image beyond its own pixels, a glide to a measured
//     box, and a slow drift.
//   - The highlight ring around a box.
// Eases are fixed by role: arrive expo.out, camera and page power2.inOut, exit power3.in.
// Tweens that start after time 0 carry immediateRender: false, so their start state never leaks back to the
// first frame (a fromTo renders its start at once by default).
// No tween on position or scale is shorter than MIN_MOVE seconds; dur() enforces it. Nothing overshoots.
(function () {
  var MIN_MOVE = 0.3;
  var FRAME = { x: 240, y: 90, w: 1440, h: 900 };

  function dur(seconds) {
    return Math.max(MIN_MOVE, seconds);
  }

  /** A sheet slides up onto the desk and settles (0.9 s by default). */
  function slideOn(tl, sheet, at, seconds) {
    tl.fromTo(sheet, { y: 1180, rotation: -2 }, { y: 0, rotation: 0, duration: dur(seconds || 0.9), ease: "expo.out" }, at);
  }

  /** A sheet leaves the desk upward; exits are about half as long as entrances. */
  function slideOff(tl, sheet, at, seconds) {
    tl.fromTo(sheet, { y: 0 }, { y: -1180, duration: dur(seconds || 0.5), ease: "power3.in", immediateRender: false }, at);
  }

  /** A page turns over its left edge, showing its greyer back (0.8 s by default). */
  function turn(tl, page, at, seconds) {
    tl.set(page, { transformOrigin: "0% 50%", transformPerspective: 2400 }, at);
    tl.fromTo(page, { rotationY: 0 }, { rotationY: -180, duration: dur(seconds || 0.8), ease: "power2.inOut" }, at);
  }

  /**
   * The camera state that shows `box` (in image pixels) centred in the frame at `zoom` times the fit, never past
   * the image's own pixels and never past its edges. The fit shows the image's full width in the frame.
   */
  function view(img, box, zoom) {
    var fit = FRAME.w / img.width;
    var scale = Math.min(fit * (zoom || 1), 1);
    var cx = box ? box.x + box.width / 2 : img.width / 2;
    var cy = box ? box.y + box.height / 2 : img.height / 2;
    var x = FRAME.w / 2 - cx * scale;
    var y = FRAME.h / 2 - cy * scale;
    x = Math.min(0, Math.max(FRAME.w - img.width * scale, x));
    y = Math.min(0, Math.max(FRAME.h - img.height * scale, y));
    return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, scale: Math.round(scale * 10000) / 10000 };
  }

  /** Puts the camera at a state at once (the first frame of a shot). */
  function place(tl, cam, at, state) {
    tl.set(cam, { x: state.x, y: state.y, scale: state.scale }, at);
  }

  /** The camera glides from one state to another (1.1 s by default). */
  function glide(tl, cam, at, from, to, seconds) {
    tl.fromTo(cam, { x: from.x, y: from.y, scale: from.scale }, { x: to.x, y: to.y, scale: to.scale, duration: dur(seconds || 1.1), ease: "power2.inOut", immediateRender: false }, at);
  }

  /** A slow push of 4% about the frame's centre, so a captured screen is never static. */
  function drift(tl, cam, at, seconds, from, img) {
    var s = Math.min(from.scale * 1.04, 1);
    var cx = (FRAME.w / 2 - from.x) / from.scale;
    var cy = (FRAME.h / 2 - from.y) / from.scale;
    var to = { x: FRAME.w / 2 - cx * s, y: FRAME.h / 2 - cy * s, scale: s };
    to.x = Math.min(0, Math.max(FRAME.w - img.width * s, to.x));
    to.y = Math.min(0, Math.max(FRAME.h - img.height * s, to.y));
    tl.fromTo(cam, { x: from.x, y: from.y, scale: from.scale }, { x: to.x, y: to.y, scale: to.scale, duration: dur(seconds), ease: "power2.inOut", immediateRender: false }, at);
    return to;
  }

  /** The ring around `box` (image pixels) for a camera state, in frame pixels; 6 px of air round the box. */
  function ringBox(box, state) {
    return {
      left: Math.round(state.x + (box.x - 6) * state.scale),
      top: Math.round(state.y + (box.y - 6) * state.scale),
      width: Math.round((box.width + 12) * state.scale),
      height: Math.round((box.height + 12) * state.scale),
    };
  }

  /** Draws the ring in at `at` (0.4 s) and takes it away at `until` (0.25 s). */
  function highlight(tl, ring, at, until, box, state) {
    var b = ringBox(box, state);
    tl.set(ring, { left: b.left, top: b.top, width: b.width, height: b.height }, at);
    tl.fromTo(ring, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out", immediateRender: false }, at);
    if (until !== undefined) tl.fromTo(ring, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: "power3.in", immediateRender: false }, until);
  }

  window.NDPaper = { MIN_MOVE: MIN_MOVE, FRAME: FRAME, dur: dur, slideOn: slideOn, slideOff: slideOff, turn: turn, view: view, place: place, glide: glide, drift: drift, ringBox: ringBox, highlight: highlight };
})();
