// A captured screen in a scene (SPEC 6.9 "Motion"), loaded once by video/index.html as window.NDShot. It builds on
// NDPaper, NDCamera, NDPointer and NDCaret, and works inside the camera layer, in image pixels, so the ring, the
// pointer and the caret ride every camera move with the capture under them.
//   box(): a measured target of a shot (CSS pixels in the shot's .json) in image pixels, kept inside the image.
//   glide(): the camera over a whole scene. It starts at `from`, drifts slowly, glides to each cue's box as the
//     narrator names it, and glides to `to` so it lands exactly when the scene ends. When neighbouring scenes end and
//     start on the same state, the camera never jumps between them.
//   reveal(): a change of state on the same page. The next still lies over the last one and its changed region
//     wipes in (NDCamera.reveal).
//   ring(): the 2 px accent outline round a box, with everything else dimmed to 55%. Its width is set for the
//     camera's scale, so it reads as 2 px on screen.
//   point(): the drawn pointer travels on a curve, arrives NDPointer.LEAD before the change, and presses.
//   type(): a typing run of captured stills with the drawn caret (NDCaret.run), at the cadence that fits.
// Nothing here reads a clock. Every time is passed in, from the scene's word timings.
(function () {
  var P = window.NDPaper;

  function img(shotId) {
    return window.NDScene.shot(shotId).image;
  }

  /**
   * The named target of a shot in image pixels, clipped to the image; `pad` CSS pixels of air on each side. Targets
   * are measured in viewport pixels, so a target below the fold lies outside the capture and is refused.
   */
  function box(shotId, name, pad) {
    var sh = window.NDScene.shot(shotId);
    var b = sh.targets[name];
    if (!b) throw new Error("NDShot: shot " + shotId + " has no target " + name);
    var d = sh.dsf;
    var p = pad || 0;
    var x = Math.max(0, (b.x - p) * d);
    var y = Math.max(0, (b.y - p) * d);
    var r = Math.min(sh.image.width, (b.x + b.width + p) * d);
    var btm = Math.min(sh.image.height, (b.y + b.height + p) * d);
    if (r - x < 2 || btm - y < 2) throw new Error("NDShot: target " + name + " of " + shotId + " lies outside the capture");
    return { x: x, y: y, width: r - x, height: btm - y };
  }

  /** The smallest box holding all of `boxes`. */
  function union(boxes) {
    var x = Infinity, y = Infinity, r = -Infinity, b = -Infinity;
    for (var i = 0; i < boxes.length; i++) {
      x = Math.min(x, boxes[i].x);
      y = Math.min(y, boxes[i].y);
      r = Math.max(r, boxes[i].x + boxes[i].width);
      b = Math.max(b, boxes[i].y + boxes[i].height);
    }
    return { x: x, y: y, width: r - x, height: b - y };
  }

  /** The camera state that shows the whole width of the image, from its top (a tall page) or its middle. */
  function wide(image, top) {
    if (top) return P.view(image, { x: 0, y: 0, width: image.width, height: 1 }, 1);
    return P.view(image, null, 1);
  }

  /**
   * The camera over a scene. cues: [{ at, box, zoom } or { at, state }]. Returns the state at `end` (`to` when given).
   * Each glide lasts 0.9 to 1.4 s (camera: power2.inOut); between glides the camera drifts.
   */
  function glide(tl, cam, image, from, cues, to, end) {
    var state = from;
    P.place(tl, cam, 0, from);
    var t = 0;
    var sorted = cues.slice().sort(function (a, b) { return a.at - b.at; });
    for (var i = 0; i < sorted.length; i++) {
      var c = sorted[i];
      var target = c.state || P.view(image, c.box, c.zoom || 1.6);
      var g = Math.min(1.4, Math.max(0.9, (c.at - t) * 0.5));
      var at = Math.max(t, c.at - g);
      if (at - t >= P.MIN_MOVE) state = P.drift(tl, cam, t, at - t, state, image);
      P.glide(tl, cam, at, state, target, g);
      state = target;
      t = at + g;
    }
    if (to) {
      var last = Math.min(1.1, Math.max(P.MIN_MOVE, end - t));
      var lastAt = end - last;
      if (lastAt - t >= P.MIN_MOVE) state = P.drift(tl, cam, t, lastAt - t, state, image);
      P.glide(tl, cam, Math.max(t, lastAt), state, to, last);
      return to;
    }
    while (end - t >= P.MIN_MOVE) {
      var piece = Math.min(end - t, Math.max(P.MIN_MOVE, window.NDFilm.maxFreeze * 2));
      state = P.drift(tl, cam, t, piece, state, image);
      t += piece;
    }
    return state;
  }

  /** The next still's changed region (image px, or the whole image) wipes in over the last one. */
  function reveal(tl, el, at, region, image) {
    window.NDCamera.reveal(tl, el, at, region || { x: 0, y: 0, width: image.width, height: image.height }, image);
  }

  /** A clip-path inset that shows only `r` (image px) of an image. */
  function inset(r, image) {
    var top = (r.y / image.height) * 100;
    var left = (r.x / image.width) * 100;
    var right = 100 - ((r.x + r.width) / image.width) * 100;
    var bottom = 100 - ((r.y + r.height) / image.height) * 100;
    return "inset(" + top + "% " + right + "% " + bottom + "% " + left + "%)";
  }

  /**
   * A still already revealed over `from` grows to show `to` as well (0.5 s, power2.inOut): a second change on the
   * same still, without a second copy of the image.
   */
  function grow(tl, el, at, from, to, image) {
    tl.fromTo(el, { clipPath: inset(from, image) }, { clipPath: inset(to, image), duration: 0.5, ease: "power2.inOut", immediateRender: false }, at);
  }

  /** The ring round `b` (image px) from `at` until `until`, for a camera at `scale`. */
  function ring(tl, el, at, until, b, scale) {
    var w = 2 / scale;
    var pad = 6 / scale;
    tl.set(el, { left: b.x - pad, top: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad, borderWidth: w, borderRadius: 6 / scale }, at);
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out", immediateRender: false }, at);
    if (until !== undefined && until !== null) tl.fromTo(el, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: "power3.in", immediateRender: false }, until);
  }

  /** The middle of a box, in image px. */
  function mid(b) {
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  }

  /**
   * The pointer, sized for a camera at `scale`: it fades in at `from` (image px) just before it moves, then travels
   * on a curve to `to`, arriving before `changeAt`, where it presses. With `again`, it is already on screen and just
   * travels on from `from`. Returns the arrival time.
   */
  function point(tl, el, from, to, changeAt, scale, seconds, again) {
    var d = Math.min(0.9, Math.max(0.5, seconds || 0.7));
    var start = changeAt - window.NDPointer.LEAD - d;
    if (!again) {
      var size = Math.round(28 / scale);
      tl.set(el, { width: size, height: size, transformOrigin: "7% 7%", x: from.x, y: from.y }, 0);
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.out", immediateRender: false }, Math.max(0, start - 0.25));
    }
    var arrived = window.NDPointer.moveTo(tl, el, from, to, changeAt, d);
    window.NDPointer.press(tl, el, changeAt);
    return arrived;
  }

  /**
   * The pointer points without pressing: it fades in at `from` and travels on a curve to `to`, arriving at `at`.
   * For a control the narrator names but nobody uses in the capture.
   */
  function hover(tl, el, from, to, at, scale, seconds) {
    var d = Math.min(0.9, Math.max(0.5, seconds || 0.7));
    var size = Math.round(28 / scale);
    tl.set(el, { width: size, height: size, transformOrigin: "7% 7%", x: from.x, y: from.y }, 0);
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.out", immediateRender: false }, Math.max(0, at - d - 0.25));
    return window.NDPointer.moveTo(tl, el, from, to, at + window.NDPointer.LEAD, d);
  }

  /** The drawn caret at a measured caret box (CSS px) from `at`, 2 px wide on screen for a camera at `scale`. */
  function caretAt(tl, el, caret, dsf, at, scale) {
    tl.set(el, { opacity: 1, width: Math.max(2, 2 / scale), left: caret.x * dsf, top: caret.y * dsf, height: caret.height * dsf }, at);
  }

  /** The pointer leaves (exit: power3.in). */
  function away(tl, el, at) {
    window.NDPointer.hide(tl, el, at);
  }

  /**
   * A typing run: stills [{ el, caret }] (caret in CSS px) appear one by one from `from` to `until`, the caret on
   * each. The caret is drawn 2 px wide on screen for a camera at `scale`. Returns the time the run ends.
   */
  function type(tl, stills, caretEl, from, until, scale, dsf) {
    tl.set(caretEl, { width: Math.max(2, 2 / scale) }, 0);
    var cadence = Math.max(0.12, (until - from) / Math.max(1, stills.length));
    return window.NDCaret.run(tl, stills, caretEl, from, cadence, null, dsf);
  }

  /** The stills of a shot's typing run, matched to their <img data-file> elements, in order. */
  function stillsOf(shotId, root) {
    var sh = window.NDScene.shot(shotId);
    // Mounting inlines image sources, so each <img> names its capture in data-file.
    return sh.frames.map(function (f) {
      var el = root.querySelector('img[data-file="' + f.file + '"]');
      if (!el) throw new Error("NDShot: scene has no <img data-file> for " + f.file);
      return { el: el, caret: f.caret };
    });
  }

  /**
   * A label below the frame: the scene's own words (NDScene.phrase), in with the style given (NDHighlight.label) when
   * the narrator names them, dead still once landed, and out at `until` (exit: power3.in).
   */
  function label(tl, el, sceneId, words, at, until, style) {
    var node = typeof el === "string" ? document.querySelector(el) : el;
    var spans = window.NDScene.spans(node, window.NDScene.phrase(sceneId, words));
    window.NDHighlight.label(tl, spans, at, style);
    if (until !== undefined && until !== null) tl.fromTo(node, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: "power3.in", immediateRender: false }, until);
  }

  window.NDShot = { img: img, box: box, union: union, wide: wide, glide: glide, reveal: reveal, ring: ring, mid: mid, point: point, away: away, type: type, stillsOf: stillsOf, label: label, hover: hover, caretAt: caretAt, grow: grow };
})();
