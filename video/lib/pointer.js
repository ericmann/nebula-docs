// The drawn pointer (SPEC 6.9 "Motion"), loaded once by video/index.html as window.NDPointer. It travels on a
// curve (x and y on different eases), arrives at least LEAD seconds before the change it causes, and presses
// with a small dip in scale. There are no click rings. Positions are frame pixels.
(function () {
  var P = window.NDPaper;
  var LEAD = 0.2;

  /** Moves the pointer from `from` to `to` so it arrives LEAD seconds before `changeAt`; returns the arrival time. */
  function moveTo(tl, el, from, to, changeAt, seconds) {
    var d = Math.min(0.9, Math.max(0.5, seconds || 0.7));
    var at = changeAt - LEAD - d;
    tl.fromTo(el, { x: from.x }, { x: to.x, duration: P.dur(d), ease: "power2.inOut", immediateRender: false }, at);
    tl.fromTo(el, { y: from.y }, { y: to.y, duration: P.dur(d), ease: "sine.out", immediateRender: false }, at);
    return at + d;
  }

  /** The press: down 6% and back, over 0.3 s, just before the change. */
  function press(tl, el, changeAt) {
    tl.fromTo(el, { scale: 1 }, { scale: 0.94, duration: 0.3, ease: "power2.out", immediateRender: false }, changeAt - 0.3);
    tl.fromTo(el, { scale: 0.94 }, { scale: 1, duration: 0.3, ease: "power2.inOut", immediateRender: false }, changeAt);
  }

  /** Shows the pointer at a point (at once) or hides it. */
  function show(tl, el, at, point) {
    tl.set(el, { x: point.x, y: point.y, opacity: 1 }, at);
  }
  function hide(tl, el, at) {
    tl.fromTo(el, { opacity: 1 }, { opacity: 0, duration: 0.2, ease: "power3.in", immediateRender: false }, at);
  }

  window.NDPointer = { LEAD: LEAD, moveTo: moveTo, press: press, show: show, hide: hide };
})();
