/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Strategy comparison: mark a branch point, play, record the result, go back and try other decisions.
   The world replays from the same seed and random state, so differences come from the decisions. */
(function () {
  "use strict";
  var Y = window.Y, U = Y.U, S = Y.State;
  var B = (Y.Branch = {});
  var KEY = "yhrul.branch";
  B.data = (function () { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; } })();
  /* Kept for this tab; a very large company may not fit in sessionStorage and then stays in memory only. */
  B.store = function () {
    try { if (B.data) sessionStorage.setItem(KEY, JSON.stringify(B.data)); else sessionStorage.removeItem(KEY); } catch (e) { /* memory only */ }
  };
  var day = function (s) { return Math.floor(s.hour / 24); };
  B.matches = function (s) { return !!(B.data && s && B.data.company === s.company && B.data.seed === s.rules.seed); };
  B.mark = function (s) {
    s.rngState = U.rng.state;
    s.flags.branchRun = 1;
    B.data = { company: s.company, seed: s.rules.seed, day: day(s), point: JSON.stringify(s), runs: [], run: 1 };
    B.store();
    S.log(s, "info", "Branch point marked", "Strategy comparison starts on " + U.dayToIso(day(s)) + ". Record results, then go back to try other decisions.");
  };
  B.record = function (s, label) {
    if (!B.matches(s)) return false;
    var d = B.data, since = day(s) - d.day, last = s.history[s.history.length - 1];
    if (since < 0) return false;
    d.runs.push({ run: s.flags.branchRun || d.run, label: label || "Run " + (s.flags.branchRun || d.run), since: since, score: Y.UI.score(s), money: s.money,
      users: Y.Sim.totalUsers(s), rep: s.rep, perK: last ? last.perK : null, over: s.flags.gameOver ? s.flags.gameOver.reason : "" });
    if (d.runs.length > 12) d.runs = d.runs.slice(-12);
    B.store();
    return true;
  };
  B.back = function () {
    var st = null;
    try { st = S.validate(JSON.parse(B.data.point)); } catch (e) { st = null; }
    if (!st) { Y.UI.toast("The branch point could not be restored", "bad"); return; }
    B.data.run = (B.data.run || 1) + 1;
    st.flags.branchRun = B.data.run;
    st.flags.replayed = true;
    B.store();
    Y.Main.start(st, false, 0);
    Y.UI.toast("Back at the branch point: run " + B.data.run + ". The world replays from the same random state.", "good");
  };
  B.clear = function () { B.data = null; B.store(); };
})();
