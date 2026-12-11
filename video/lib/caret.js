// Typing from captured stills (SPEC 6.9 "Motion"), loaded once by video/index.html as window.NDCaret. The stills
// of a typing run lie one over another in the frame. Each one appears at the cadence it was captured, one per word,
// with a 0.1 s dissolve (opacity only, nothing moves). The drawn caret steps to that still's measured caret box,
// and blinks only while nothing is typed. Caret boxes are in image CSS pixels. Pass a camera state to place the
// caret in frame pixels, or null when the caret sits inside the camera layer (then it follows every camera move).
(function () {
  /** stills: [{ el, caret }]; cadence: seconds per still. Returns the time the run ends. */
  function run(tl, stills, caretEl, at, cadence, state, dsf) {
    var t = at;
    for (var i = 0; i < stills.length; i++) {
      var s = stills[i];
      tl.fromTo(s.el, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: "none", immediateRender: false }, t);
      if (s.caret) {
        // With no camera state the caret lives inside the camera layer, in image pixels, and moves with it.
        var st = state || { x: 0, y: 0, scale: 1 };
        tl.set(caretEl, {
          opacity: 1,
          left: Math.round(st.x + s.caret.x * dsf * st.scale),
          top: Math.round(st.y + s.caret.y * dsf * st.scale),
          height: Math.max(12, Math.round(s.caret.height * dsf * st.scale)),
        }, t + 0.1);
      }
      t += cadence;
    }
    return t;
  }

  /** A blink while idle: explicit on and off steps up to `until`, never an endless repeat. */
  function blink(tl, caretEl, from, until) {
    for (var t = from, on = false; t < until; t += 0.53, on = !on) tl.set(caretEl, { opacity: on ? 1 : 0 }, t);
    tl.set(caretEl, { opacity: 0 }, until);
  }

  window.NDCaret = { run: run, blink: blink };
})();
