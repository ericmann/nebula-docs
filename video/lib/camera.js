// The camera on captured screens (SPEC 6.9 "Motion"), loaded once by video/index.html as window.NDCamera.
//   follow(): the whole shot under motion. The camera glides to each named box when the narrator names it, and
//     drifts slowly between glides, so the picture never holds still past maxFreeze.
//   reveal(): a change of state on the same page. The next still lies exactly over the last one, aligned on the
//     page frame, and only the changed region wipes in. Never a hard cut.
//   needsCloseUp(): true when a zoom would show the capture past its own pixels; the scene then shows the shot's
//     separate device-scale-3 close-up instead.
// All timing is passed in (from timeline.json and film.config.json, written into the scene by the generator).
// Nothing reads a clock.
(function () {
  var P = window.NDPaper;

  function needsCloseUp(img, zoom) {
    return (P.FRAME.w / img.width) * zoom > 1;
  }

  /**
   * cues: [{ at, box, zoom }] in scene seconds, box in image pixels. Returns the camera state at `end`.
   * Between cues the camera drifts; each glide lasts 0.9 to 1.4 s and arrives as the word is said.
   */
  function follow(tl, cam, img, cues, start, end, maxFreeze) {
    var state = P.view(img, null, 1);
    P.place(tl, cam, start, state);
    var t = start;
    var sorted = cues.slice().sort(function (a, b) { return a.at - b.at; });
    for (var i = 0; i < sorted.length; i++) {
      var c = sorted[i];
      var glideFor = Math.min(1.4, Math.max(0.9, (c.at - t) * 0.5));
      var glideAt = Math.max(t, c.at - glideFor);
      if (glideAt - t >= P.MIN_MOVE) state = P.drift(tl, cam, t, glideAt - t, state, img);
      var next = P.view(img, c.box, c.zoom || 1.6);
      P.glide(tl, cam, glideAt, state, next, glideFor);
      state = next;
      t = glideAt + glideFor;
    }
    // The tail drifts too, in pieces no longer than maxFreeze would allow to go unnoticed.
    while (end - t >= P.MIN_MOVE) {
      var piece = Math.min(end - t, Math.max(P.MIN_MOVE, maxFreeze * 2));
      state = P.drift(tl, cam, t, piece, state, img);
      t += piece;
    }
    return state;
  }

  /** The changed region of `next` (a still laid over the last, same size) wipes in over 0.5 s, left to right. */
  function reveal(tl, next, at, region, img) {
    var top = (region.y / img.height) * 100;
    var left = (region.x / img.width) * 100;
    var right = 100 - ((region.x + region.width) / img.width) * 100;
    var bottom = 100 - ((region.y + region.height) / img.height) * 100;
    tl.set(next, { opacity: 1 }, at);
    tl.fromTo(
      next,
      { clipPath: "inset(" + top + "% " + (100 - left) + "% " + bottom + "% " + left + "%)" },
      { clipPath: "inset(" + top + "% " + right + "% " + bottom + "% " + left + "%)", duration: 0.5, ease: "power2.inOut", immediateRender: false },
      at,
    );
  }

  window.NDCamera = { needsCloseUp: needsCloseUp, follow: follow, reveal: reveal };
})();
