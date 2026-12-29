/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Guided tour: highlights parts of the interface and asks the player to try some of them. The game pauses while it runs. */
(function () {
  "use strict";
  var Y = window.Y, U = Y.U;
  var T = (Y.Tour = {});
  /* Steps with "act" wait for the player to do something on the highlighted element; the others
     continue with Next. The highlighted element always works; clicks elsewhere are held back and
     explained. "panel" opens the panel a step needs, so Back and Skip step never leave it stranded. */
  var STEPS = [
    { sel: '[data-tour="top"] .stats', act: ".stats .term", todo: "Click any dotted word or number in the highlighted bar.", title: "Company at a glance", text: "Cash, users, live compute load, reputation, the complaint rate and the share of users who hit a limit yesterday. Every dotted word or number explains itself." },
    { sel: '[data-tour="meter"]', title: "Your own usage limit", text: "You get a limited number of actions per 30-day window, refilled only at its reset. Bigger decisions cost more actions, and every button shows its cost. When the budget runs out you can wait, buy temporary credits, or upgrade your player plan with Plan." },
    { sel: '[data-tour="speed"]', act: '[data-speed]:not([data-speed="0"])', todo: "Click a speed, for example 1×.", title: "Time", text: "One tick is one in-game hour. Pick a speed to let time run; the tour pauses it again for the next step. Keyboard: Space pauses or resumes, keys 0 to 4 pick a speed.", after: function () { Y.Main.setSpeed(0); } },
    { sel: '[data-tour="nav-plans"]', act: '[data-tour="nav-plans"]', todo: "Click Plans and limits in the sidebar.", title: "Plans and limits", text: "Open Plans and limits. Here you set prices, usage limits per window, peak hours and what happens at the limit." },
    { sel: ".plan-list", panel: "plans", act: ".plan-item", todo: "Click a plan in the highlighted list.", title: "Pick a plan", text: "Click any plan in the list to load it into the editor." },
    { sel: '[data-tab="atlimit"]', panel: "plans", act: '[data-tab="atlimit"]', todo: "Click the At the limit tab.", title: "At the limit", text: "Open the At the limit tab: block users until the reset, sell extra usage, or downgrade them to a smaller model." },
    { sel: '[data-live="forecast"]', panel: "plans", title: "Check before you spend", text: "The forecast compares the plan with your edits and runs the customer-protection and marketing checks. It is free; only saving costs actions." },
    { sel: '[data-tour="nav-advisor"]', act: '[data-tour="nav-advisor"]', todo: "Click Limit advisor in the sidebar.", title: "Limit advisor", text: "Open the advisor. It suggests limits that meet a target share of users at the limit, with a forecast, and never applies anything by itself." },
    { sel: '[data-tour="nav-classifiers"]', title: "Classifiers and sampling", text: "Set safety classifier sensitivity per category and sector. Too sensitive and harmless requests get refused; too loose and incidents follow. Switching one off is possible and illegal." },
    { sel: '[data-tour="nav-staff"]', title: "Staff and legal", text: "Hiring takes weeks: set targets and an offer, and people join after their notice period. The Legal panel tracks regulator ultimatums and lawsuits." },
    { sel: '[data-tour="feed"]', reveal: "feed", title: "Live feed", text: "What users are saying right now. Each post reflects a real cause in the simulation. Drag its edge to resize it." },
    { sel: '[data-tour="nav-help"]', act: '[data-tour="nav-help"]', todo: "Click Help in the sidebar.", title: "Help", text: "Open Help to finish the tour. It holds the full manual, including why this game exists." }
  ];
  var i = 0, prevSpeed = 1, layer = null, raf = 0, last = "", revealed = null;
  /* A step can show a part the player has hidden (the live feed) and put it back afterwards, without saving the change. */
  function unreveal() {
    if (!revealed) return;
    Y.UI.layout.feed = revealed.feed; Y.UI.layout.feedOpen = revealed.feedOpen;
    revealed = null;
    Y.UI.applyLayout();
  }
  function reveal(st) {
    unreveal();
    if (st.reveal !== "feed" || (!Y.UI.layout.feed && Y.UI.layout.feedOpen)) return;
    revealed = { feed: Y.UI.layout.feed, feedOpen: Y.UI.layout.feedOpen };
    Y.UI.layout.feed = false; Y.UI.layout.feedOpen = true;
    Y.UI.applyLayout();
  }
  var BLOCK = ["pointerdown", "mousedown", "touchstart"];

  T.running = function () { return !!layer; };
  T.start = function () {
    T.end(true);
    i = 0;
    prevSpeed = Y.Main.speed || Y.Main.lastSpeed || 1;
    Y.Main.setSpeed(0);
    layer = document.createElement("div");
    layer.className = "tour";
    layer.innerHTML = '<div class="tour-hole"></div><div class="tour-box" role="dialog" aria-live="polite"><p class="eyebrow tour-count"></p><h2 class="tour-title"></h2><p class="tour-text"></p><p class="tour-todo small"></p>' +
      '<div class="row between"><button type="button" class="btn" data-t="skip">End tour</button><div class="row tight"><button type="button" class="btn" data-t="back">Back</button><button type="button" class="btn primary" data-t="next">Next</button></div></div></div>';
    document.body.appendChild(layer);
    layer.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-t]");
      if (!b) return;
      var a = b.getAttribute("data-t");
      if (a === "skip") T.end();
      else if (a === "back") { i = Math.max(0, i - 1); show(); }
      else advance();
    });
    document.addEventListener("click", guard, true);
    BLOCK.forEach(function (n) { document.addEventListener(n, hold, true); });
    show();
    raf = requestAnimationFrame(track);
  };

  function advance() {
    var st = STEPS[i];
    if (st && st.after) st.after();
    i++;
    if (i >= STEPS.length) T.end(); else setTimeout(show, 0);
  }
  /* While the tour runs, the tour box, dialogs, explanations and the highlighted element react to clicks.
     Anything else is held back, and the tour box says why. */
  function allowed(el) {
    var st = STEPS[i];
    if (!el || !el.closest) return true;
    if (el.closest(".tour-box, .term-pop, .modal-wrap")) return true;
    return !!(st && (el.closest(st.sel) || (st.act && el.closest(st.act))));
  }
  function guard(ev) {
    if (!layer || allowed(ev.target)) {
      var st = STEPS[i];
      if (layer && st && st.act && ev.target.closest && ev.target.closest(st.act)) setTimeout(advance, 250);
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    nudge();
  }
  function hold(ev) {
    if (!layer || allowed(ev.target)) return;
    ev.preventDefault();
    ev.stopPropagation();
  }
  function nudge() {
    var box = layer.querySelector(".tour-box"), todo = layer.querySelector(".tour-todo");
    todo.hidden = false;
    todo.textContent = "The tour is waiting on the highlighted part. Use " + (STEPS[i].act ? "Skip step" : "Next") + " to go on, or End tour to use the whole screen.";
    box.classList.remove("nudge");
    void box.offsetWidth;
    box.classList.add("nudge");
  }

  function show() {
    if (!layer) return;
    var st = STEPS[i];
    if (st.panel && Y.UI.panel !== st.panel) Y.UI.go(st.panel);
    reveal(st);
    var target = U.$(st.sel);
    if (target && target.scrollIntoView) target.scrollIntoView({ block: "nearest" });
    layer.querySelector(".tour-count").textContent = "Step " + (i + 1) + " of " + STEPS.length;
    layer.querySelector(".tour-title").textContent = st.title;
    layer.querySelector(".tour-text").textContent = st.text;
    var todo = layer.querySelector(".tour-todo");
    todo.textContent = st.act ? (st.todo || "Use the highlighted part to continue.") + " Or press Skip step." : "";
    todo.hidden = !st.act;
    var next = layer.querySelector('[data-t="next"]');
    next.textContent = i === STEPS.length - 1 ? "Finish" : st.act ? "Skip step" : "Next";
    next.className = "btn" + (st.act ? "" : " primary");
    layer.querySelector('[data-t="back"]').disabled = i === 0;
    last = "";
    place();
  }
  /* Follows the highlighted element every frame: scrolling, resizing and panels that re-render. */
  function track() {
    if (!layer) return;
    place();
    raf = requestAnimationFrame(track);
  }
  function place() {
    var st = STEPS[i], target = U.$(st.sel);
    var hole = layer.querySelector(".tour-hole"), box = layer.querySelector(".tour-box");
    /* A dialog opened from the highlighted element sits on top; the tour waits behind it. */
    var modal = !!document.querySelector("#modal-root .modal-wrap");
    layer.classList.toggle("tour-away", modal);
    var r = target ? target.getBoundingClientRect() : null;
    if (r && !r.width && !r.height) r = null;
    var key = r ? [r.left, r.top, r.width, r.height, window.innerWidth, window.innerHeight, box.offsetHeight].map(Math.round).join() : "none" + window.innerWidth;
    if (key === last) return;
    last = key;
    layer.classList.toggle("tour-dim", !r);
    if (!r) { hole.style.display = "none"; box.style.width = Math.min(360, window.innerWidth - 24) + "px"; box.style.left = "50%"; box.style.top = "30%"; box.style.transform = "translateX(-50%)"; return; }
    var pad = 6;
    hole.style.display = "block";
    hole.classList.toggle("act", !!st.act);
    hole.style.left = (r.left - pad) + "px"; hole.style.top = (r.top - pad) + "px";
    hole.style.width = (r.width + pad * 2) + "px"; hole.style.height = (r.height + pad * 2) + "px";
    box.style.transform = "none";
    var bw = Math.min(360, window.innerWidth - 24), bh = box.offsetHeight || 180;
    var left = Math.min(window.innerWidth - bw - 12, Math.max(12, r.left));
    var top = r.bottom + 14;
    if (top + bh > window.innerHeight - 12) top = Math.max(12, r.top - bh - 14);
    if (r.right + bw + 24 < window.innerWidth && r.height > window.innerHeight * 0.4) { left = r.right + 14; top = Math.max(12, r.top); }
    if (r.left > bw + 24 && r.height > window.innerHeight * 0.4) { left = r.left - bw - 14; top = Math.max(12, r.top + 40); }
    box.style.left = left + "px"; box.style.top = top + "px"; box.style.width = bw + "px";
  }

  T.end = function (silent) {
    if (!layer) return;
    unreveal();
    layer.remove(); layer = null;
    cancelAnimationFrame(raf);
    document.removeEventListener("click", guard, true);
    BLOCK.forEach(function (n) { document.removeEventListener(n, hold, true); });
    if (!silent && Y.game && !Y.game.flags.gameOver) Y.Main.setSpeed(prevSpeed || 1);
  };
})();
