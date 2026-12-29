/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Game loop, speed control, keyboard shortcuts, autosave and the leave notice. */
(function () {
  "use strict";
  var Y = window.Y, U = Y.U, S = Y.State, UI = Y.UI, P = Y.Player;
  var M = (Y.Main = {});

  M.MS_PER_HOUR = 2000; /* at 1x */
  M.speed = 0;
  M.lastSpeed = 1;
  M.pauseOnCrisis = true;
  var acc = 0, last = 0, raf = null, lastUi = 0, ffUntil = null, ffPrev = 1, overShown = false;

  M.setSpeed = function (n) {
    if (n > 0) M.lastSpeed = n;
    M.speed = n;
    if (n === 0) acc = 0;
    if (Y.game) UI.updateTop();
  };
  M.togglePause = function () { M.setSpeed(M.speed === 0 ? (M.lastSpeed || 1) : 0); };

  M.fastForwardToReset = function () {
    var s = Y.game;
    if (!s) return;
    ffPrev = M.speed || M.lastSpeed || 1;
    ffUntil = s.hour + P.hoursToReset(s);
    M.setSpeed(8);
  };

  /* An unexpected error pauses the game, saves it and explains what happened, so a bug never leaves
     a frozen screen. The same error is reported once. */
  var lastCrash = "";
  M.crash = function (err) {
    var msg = (err && (err.message || String(err))) || "Unknown error";
    try { console.error(err); } catch (e) { /* ignore */ }
    if (msg === lastCrash) return;
    lastCrash = msg;
    M.setSpeed(0);
    if (Y.game) S.save(Y.game);
    if (UI && UI.modal) UI.modal({ title: "Something went wrong", kind: "crisis",
      html: "<p>The game ran into an unexpected error and paused. Your company was saved just before.</p>" +
        '<p class="small muted">Technical detail: ' + U.esc(msg) + "</p><p>You can continue, or export the save to keep a copy.</p>",
      actions: [{ label: "Continue", kind: "primary" }, { label: "Export save", onClick: function () { UI.exportSave(); return true; } }] });
  };
  window.addEventListener("error", function (ev) { if (Y.game) M.crash(ev.error || ev.message); });
  function frame(t) {
    raf = requestAnimationFrame(frame);
    try { step(t); } catch (err) { M.crash(err); }
  }
  function step(t) {
    var s = Y.game;
    if (!s) return;
    var dt = Math.min(1000, t - (last || t));
    last = t;
    if (M.speed > 0 && !s.flags.gameOver) {
      acc += dt * M.speed;
      var n = 0;
      while (acc >= M.MS_PER_HOUR && n < 8) {
        acc -= M.MS_PER_HOUR;
        Y.Sim.tick(s);
        n++;
        if (s.hour % 24 === 0) S.save(s);
        if (ffUntil !== null && s.hour >= ffUntil) { ffUntil = null; M.setSpeed(ffPrev); }
        if (s.flags.gameOver) break;
      }
      if (n >= 8) acc = 0;
    }
    if (s.flags.gameOver && !overShown) {
      overShown = true;
      S.save(s);
      UI.update();
      UI.gameOver();
    }
    if (t - lastUi > 200) { lastUi = t; UI.update(); }
  }

  M.start = function (state, tour, speed) {
    U$clearModals();
    Y.game = state;
    overShown = false;
    ffUntil = null;
    U.setStartDate(state.rules.startDate);
    U.seedRandom(state.rngState !== undefined ? state.rngState : state.rules.seed);
    if (state.rules.pauseOnCrisis !== undefined) M.pauseOnCrisis = state.rules.pauseOnCrisis;
    var app = document.getElementById("app");
    app.className = "app game";
    app.onclick = null;
    UI.mount();
    S.save(state);
    M.setSpeed(state.flags.gameOver ? 0 : (speed !== undefined ? speed : 1));
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    if (tour) Y.Tour.start();
  };
  M.stop = function () { M.setSpeed(0); ffUntil = null; };
  /* After "Keep playing" the end screen can show again for a later ending. */
  M.clearOver = function () { overShown = false; };

  function U$clearModals() {
    var r = document.getElementById("modal-root");
    if (r) r.innerHTML = "";
  }

  /* Keyboard shortcuts */
  document.addEventListener("keydown", function (ev) {
    if (!Y.game || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = (ev.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea" || ev.target.isContentEditable) return;
    if (ev.key === "Escape") {
      if (ev.termClosed || document.querySelector(".term-pop")) return;
      var w = document.querySelectorAll("#modal-root .modal-wrap");
      if (w.length) {
        var top = w[w.length - 1];
        if (top.classList.contains("modal-crisis")) return;
        if (top.classList.contains("modal-pause")) { var r = top.querySelector('[data-m="resume"]'); if (r) r.click(); return; }
        var b = top.querySelector(".modal-actions .btn:last-child");
        if (b) b.click(); else top.remove();
        return;
      }
      if (!document.querySelector(".tour")) UI.pauseMenu();
      return;
    }
    if (document.querySelector(".tour")) return;
    if (ev.key === " ") { ev.preventDefault(); M.togglePause(); }
    else if (ev.key === "0") M.setSpeed(0.5);
    else if (ev.key === "1") M.setSpeed(1);
    else if (ev.key === "2") M.setSpeed(2);
    else if (ev.key === "3") M.setSpeed(4);
    else if (ev.key === "4") M.setSpeed(8);
  });

  /* Leaving the page: if the player was never told about the localStorage option,
     the browser shows its own "Leave site?" dialog, and if they stay, the game explains the option. */
  window.addEventListener("beforeunload", function (ev) {
    if (!Y.game) return;
    S.save(Y.game);
    if (S.storagePref() === "session" && !S.isInformed()) {
      ev.preventDefault();
      ev.returnValue = "";
      setTimeout(function () { if (!S.isInformed()) UI.leaveNotice(); }, 300);
      return "";
    }
  });
  window.addEventListener("pagehide", function () { if (Y.game) S.save(Y.game); });

  /* Boot */
  document.addEventListener("DOMContentLoaded", function () {
    var style = "warm", mode = "system";
    try { style = localStorage.getItem(UI.STYLE_KEY) || "warm"; mode = localStorage.getItem(UI.MODE_KEY) || "system"; } catch (e) { /* ignore */ }
    UI.applyTheme(style, mode);
    UI.applyPrefs();
    if (Y.Dev) Y.Dev.boot();
    Y.Start.title();
  });
})();
