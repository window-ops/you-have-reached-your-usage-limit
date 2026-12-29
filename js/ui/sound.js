/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Optional sound effects, off by default. Short tones are synthesized in the browser (Web Audio),
   so there are no sound files and nothing is downloaded. */
(function () {
  "use strict";
  var Y = window.Y;
  var So = (Y.Sound = {});
  var ctx = null, last = 0;
  /* Each tone: [frequency in Hz, length in seconds]. */
  var TONES = {
    good: [[660, 0.08], [880, 0.12]],
    bad: [[330, 0.12], [247, 0.2]],
    warn: [[520, 0.12]],
    limit: [[440, 0.1], [349, 0.1], [294, 0.22]],
    win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.3]]
  };
  So.on = function () { return !!(Y.UI && Y.UI.prefs && Y.UI.prefs.sound === "on"); };
  So.play = function (name) {
    if (!So.on()) return;
    var now = Date.now();
    if (now - last < 350) return; /* a burst of notifications plays once */
    last = now;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      var t = ctx.currentTime;
      (TONES[name] || TONES.good).forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.07, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[1]);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t);
        o.stop(t + n[1] + 0.02);
        t += n[1];
      });
    } catch (e) { /* audio unavailable */ }
  };
})();
