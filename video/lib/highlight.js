// Highlights and labels (SPEC 6.9 "Motion"), loaded once by video/index.html as window.NDHighlight.
//   ring(): a 2 px accent ring around a measured box, with everything else dimmed to 55% (NDPaper.highlight).
//   cue(): the time a word is said, from a scene's word timings in timeline.json.
//   label(): the line appears when the narrator names it and then holds dead still. The entrance varies by
//     style: "words" blurs in word by word, "ink" goes from grey to ink word by word, "line" blurs in whole.
(function () {
  var P = window.NDPaper;

  function ring(tl, el, at, until, box, state) {
    P.highlight(tl, el, at, until, box, state);
  }

  function norm(w) {
    return String(w).toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  /** Scene seconds at which `phrase` starts in `scene.words` (voice-relative) plus scene.voiceStart; null if absent. */
  function cue(scene, phrase) {
    var want = String(phrase).split(/\s+/).map(norm).filter(Boolean);
    var words = scene.words || [];
    for (var i = 0; i + want.length <= words.length; i++) {
      var ok = true;
      for (var j = 0; j < want.length; j++) if (norm(words[i + j].word) !== want[j]) { ok = false; break; }
      if (ok) return Math.round((scene.voiceStart + words[i].start) * 1000) / 1000;
    }
    return null;
  }

  /** wordEls: the label's word spans, in order. */
  function label(tl, wordEls, at, style) {
    for (var i = 0; i < wordEls.length; i++) {
      var w = wordEls[i];
      if (style === "ink") {
        tl.fromTo(w, { opacity: 1, color: "#9AA0A8" }, { color: "#16181D", duration: 0.13, ease: "power2.out", immediateRender: false }, at + i * 0.08);
      } else if (style === "line") {
        tl.fromTo(w, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.18, ease: "power4.out", immediateRender: false }, at);
      } else {
        tl.fromTo(w, { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.13, ease: "power4.out", immediateRender: false }, at + i * 0.067);
      }
    }
  }

  window.NDHighlight = { ring: ring, cue: cue, label: label };
})();
