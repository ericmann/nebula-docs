// What a scene reads from the film's data (window.NDFilm, written by video/tools/build.mjs), loaded once by
// video/index.html as window.NDScene. Copy on screen comes from the script through the timeline and is never
// retyped: phrase() returns words only when the scene's own text holds them, so a changed script fails loudly
// instead of showing stale copy. cue() gives scene seconds from the narration's word timings.
(function () {
  function scene(id) {
    var s = window.NDFilm.scenes[id];
    if (!s) throw new Error("NDScene: no scene " + id);
    return s;
  }

  function shot(id) {
    var s = window.NDFilm.shots[id];
    if (!s) throw new Error("NDScene: no capture measurements for " + id);
    return s;
  }

  /** The words of `phrase` as the scene's text spells them (case and punctuation included). */
  function phrase(id, words) {
    var text = scene(id).text;
    var i = text.toLowerCase().indexOf(String(words).toLowerCase());
    if (i < 0) throw new Error("NDScene: scene " + id + " does not say \"" + words + "\"");
    return text.slice(i, i + String(words).length);
  }

  /** The scene's text up to and including its first sentence end. */
  function firstSentence(id) {
    var text = scene(id).text;
    var m = /^[^.?!]*[.?!]/.exec(text);
    return m ? m[0] : text;
  }

  /** Scene seconds when the narrator starts `words`. */
  function cue(id, words) {
    var at = window.NDHighlight.cue(scene(id), words);
    if (at === null) throw new Error("NDScene: no word timing for \"" + words + "\" in " + id);
    return at;
  }

  /** Scene seconds when the narrator finishes speaking. */
  function voiceEnd(id) {
    var s = scene(id);
    return Math.round((s.voiceStart + s.voice) * 1000) / 1000;
  }

  /** Fills `el` with one span per word of `text` (DOM text only) and returns the spans. */
  function spans(el, text) {
    var out = [];
    var words = String(text).split(/\s+/).filter(Boolean);
    for (var i = 0; i < words.length; i++) {
      var s = document.createElement("span");
      s.textContent = words[i];
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
      out.push(s);
    }
    return out;
  }

  window.NDScene = { scene: scene, shot: shot, phrase: phrase, firstSentence: firstSentence, cue: cue, voiceEnd: voiceEnd, spans: spans };
})();
