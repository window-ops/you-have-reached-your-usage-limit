/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Developer mode: tools for testing that breach the game's fictional Terms of Service.
   Turning it on flags the current company for good; nothing outside the game is affected. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, W = Y.W;
  var Dev = (Y.Dev = {});
  var esc = U.esc;

  Dev.requested = false;
  Dev.boot = function () {
    try { Dev.requested = /[?&]debug=1\b/.test(window.location.search); } catch (e) { Dev.requested = false; }
  };
  Dev.on = function () { return !!(Y.game && Y.game.flags.dev); };

  /* Asking first: the warning names the clause it breaches. */
  Dev.ask = function (then) {
    var s = Y.game;
    if (!s) return;
    if (s.flags.dev) { if (then) then(); return; }
    Y.UI.modal({
      title: "Enable developer mode?",
      kind: "crisis",
      html: "<p>Developer mode gives you tools to test the game: unlimited actions, cash, instant research and training, any event on demand, time jumps, an overlay of internal values and a state editor.</p>" +
        "<p>Using it breaches section 7.1(c) of the fictional " + W.term("Terms of Service", "tos") + ". This company will be flagged for good: a banner stays visible and the final score is halved. Nothing outside the game is affected.</p>",
      actions: [
        { label: "Enable and accept the flag", kind: "danger", onClick: function () { Dev.enable(s); if (then) setTimeout(then, 0); } },
        { label: "Cancel", kind: "primary" }
      ]
    });
  };
  Dev.enable = function (s) {
    s.flags.dev = true;
    s.flags.tosViolated = true;
    S.log(s, "bad", "Terms of Service breached", "Developer mode was enabled. The company is flagged and the final score will be halved.");
    S.save(s);
    Y.UI.refresh();
    Y.UI.toast("Developer mode on. The company is flagged.", "bad", s.log[0]);
  };

  Dev.jump = function (s, days) {
    var crisis = Y.Main.pauseOnCrisis;
    Y.Main.pauseOnCrisis = false;
    var ui = Y.UI;
    var keep = { deal: ui.dealOffer, probe: ui.pressProbe, evalOffer: ui.ultraEvalOffer };
    /* Decisions during a jump are answered with the cautious default. */
    ui.dealOffer = function () { };
    ui.pressProbe = function () { Y.Actions.answerProbe(s, true); };
    ui.ultraEvalOffer = function () { Y.Actions.answerEval(s, true); };
    for (var i = 0; i < days * 24 && !s.flags.gameOver; i++) Y.Sim.tick(s);
    ui.dealOffer = keep.deal; ui.pressProbe = keep.probe; ui.ultraEvalOffer = keep.evalOffer;
    Y.Main.pauseOnCrisis = crisis;
    S.save(s);
    ui.refresh();
  };

  Dev.EVENTS = function () {
    var list = D.EVENTS.map(function (e) { return { id: "ev:" + e.id, name: e.title }; });
    return list.concat([
      { id: "x:incident", name: "Safety incident" },
      { id: "x:viral", name: "Viral thread about limits" },
      { id: "x:press", name: "Press article on refusals" },
      { id: "x:rival", name: "Rival lab release" },
      { id: "x:deal", name: "Deal offer" },
      { id: "x:probe", name: "Journalist question" },
      { id: "x:eval", name: "Government evaluation request" },
      { id: "x:shortage", name: "GPU shortage" },
      { id: "x:spot", name: "Spot GPUs reclaimed" }
    ]);
  };
  Dev.trigger = function (s, id) {
    var Sim = Y.Sim;
    if (id.indexOf("ev:") === 0) {
      var ev = D.EVENTS.filter(function (e) { return e.id === id.slice(3); })[0];
      var ps = D.EVENTS.map(function (e) { return e.p; });
      D.EVENTS.forEach(function (e) { e.p = e === ev ? 99 : 0; });
      Sim.dynamics(s);
      D.EVENTS.forEach(function (e, i) { e.p = ps[i]; });
    } else if (id === "x:incident") {
      var miss = {};
      D.CATEGORIES.forEach(function (c) { miss[c.id] = 1; });
      Sim.incident(s, miss, 1);
    } else if (id === "x:viral") {
      s.rep = Math.max(0, s.rep - 4); Sim.crisisEvent(s, "Viral thread about usage limits", "Triggered from developer tools. Reputation -4."); Y.Feed.burst(s, "limits", 6);
    } else if (id === "x:press") {
      s.rep = Math.max(0, s.rep - 3); Sim.crisisEvent(s, "Press article on refusals", "Triggered from developer tools. Reputation -3."); Y.Feed.burst(s, "refusals", 5);
    } else if (id === "x:rival") {
      s.frontier += 3; S.log(s, "warn", "Rival lab release", "Triggered from developer tools. Frontier +3."); Sim.notify(s, "A rival lab released a new model", "warn");
    } else if (id === "x:deal") {
      Y.UI.dealOffer({ sector: "api", n: 25, label: "a cloud marketplace", fee: "API pricing" });
    } else if (id === "x:probe") {
      Y.UI.pressProbe(0.12);
    } else if (id === "x:eval") {
      s.ultra.pendingEval = true; Y.UI.ultraEvalOffer();
    } else if (id === "x:shortage") {
      s.rentMult = 1.3; s.rentMultDays = 20; Sim.crisisEvent(s, "GPU shortage", "Triggered from developer tools.");
    } else if (id === "x:spot") {
      s.dyn.spotOut = 12; S.log(s, "bad", "Spot GPUs reclaimed", "Triggered from developer tools, for 12 hours.");
    }
    S.save(s);
  };

  /* ---------- Tools dialog ---------- */
  Dev.tools = function () {
    var s = Y.game;
    if (!s) return;
    if (!s.flags.dev) { Dev.ask(Dev.tools); return; }
    var chk = function (id, label, on) { return '<label class="check"><input type="checkbox" data-dv="' + id + '"' + (on ? " checked" : "") + "> " + esc(label) + "</label>"; };
    var html =
      '<section class="sub"><h3>Switches</h3><div class="row wrap">' +
        chk("devUnlimited", "Unlimited actions", s.flags.devUnlimited) + chk("devNoLose", "No lose conditions", s.flags.devNoLose) + chk("devOverlay", "Overlay with internal values", s.flags.devOverlay) +
      '</div><div class="row wrap"><span class="muted small">Speed</span>' + [16, 32, 64].map(function (v) { return '<button type="button" class="btn small" data-speed-dev="' + v + '">' + v + "x</button>"; }).join("") + "</div></section>" +
      '<section class="sub"><h3>Company</h3>' +
        '<div class="field"><span>Add cash</span>' + W.choices("dv-cash", [{ value: 1e8, label: "+€100M" }, { value: 1e9, label: "+€1B" }, { value: -1e8, label: "-€100M" }], 1e8, { label: "Custom (€M)", min: -100000, max: 100000, value: 500, unit: "M" }) + '<div class="row"><button type="button" class="btn" data-dv-a="cash">Apply</button></div></div>' +
        '<div class="field"><span>Reputation</span><div class="row"><input type="number" id="dv-rep" class="num" min="0" max="100" value="' + Math.round(s.rep) + '"><button type="button" class="btn" data-dv-a="rep">Set</button></div></div>' +
        '<div class="field"><span>Add an owned data center (instant, ignores grids)</span>' + W.choices("dv-gpus", [{ value: 2000, label: "2 000 GPUs" }, { value: 8000, label: "8 000 GPUs" }, { value: 25000, label: "25 000 GPUs" }], 8000, { label: "Custom", min: 100, max: 500000, step: 100, value: 50000, unit: "GPUs" }) + '<div class="row"><button type="button" class="btn" data-dv-a="dc">Add</button></div></div>' +
      "</section>" +
      '<section class="sub"><h3>Progress</h3><div class="row wrap">' +
        '<button type="button" class="btn" data-dv-a="research">Finish current research</button>' +
        '<button type="button" class="btn" data-dv-a="allresearch">Unlock all research</button>' +
        '<button type="button" class="btn" data-dv-a="training">Finish training now</button>' +
        '<button type="button" class="btn" data-dv-a="refill">Refill action budget</button>' +
      "</div></section>" +
      '<section class="sub"><h3>Events and time</h3>' +
        '<div class="row wrap"><select id="dv-ev">' + Dev.EVENTS().map(function (e) { return '<option value="' + e.id + '">' + esc(e.name) + "</option>"; }).join("") + '</select><button type="button" class="btn" data-dv-a="event">Trigger</button></div>' +
        '<div class="field"><span>Jump ahead</span>' + W.choices("dv-jump", [{ value: 1, label: "1 day" }, { value: 7, label: "7 days" }, { value: 30, label: "30 days" }], 7, { label: "Custom", min: 1, max: 365, value: 90, unit: "days" }) + '<div class="row"><button type="button" class="btn" data-dv-a="jump">Jump</button></div></div>' +
      "</section>" +
      '<section class="sub"><h3>State editor</h3><p class="muted small">The whole game state as JSON. Edit with care; invalid JSON is rejected.</p>' +
        '<textarea id="dv-json" class="code" rows="10" spellcheck="false"></textarea><div class="row wrap"><button type="button" class="btn" data-dv-a="load">Load current state</button><button type="button" class="btn danger" data-dv-a="apply">Apply JSON</button></div></section>';
    Y.UI.modal({
      title: "Developer tools",
      html: html,
      onOpen: function (w) {
        W.balance(w);
        w.addEventListener("change", function (ev) {
          var k = ev.target.getAttribute && ev.target.getAttribute("data-dv");
          if (!k) return;
          s.flags[k] = ev.target.checked;
          if (k === "devUnlimited") s.player.budget = Y.Player.computeBudget(s);
          S.save(s); Y.UI.updateTop(); Dev.overlay();
        });
        w.addEventListener("click", function (ev) {
          var sp = ev.target.closest("[data-speed-dev]");
          if (sp) { Y.Main.setSpeed(+sp.getAttribute("data-speed-dev")); return; }
          var b = ev.target.closest("[data-dv-a]");
          if (!b) return;
          var a = b.getAttribute("data-dv-a");
          if (a === "cash") {
            var box = w.querySelector('[data-pick="dv-cash"] .pick-item.on');
            var amt = box && box.classList.contains("pick-custom") ? (+box.querySelector("input").value || 0) * 1e6 : +W.pickValue(w, "dv-cash");
            s.money += amt; Y.UI.toast("Cash " + (amt >= 0 ? "+" : "") + U.fmtMoney(amt), "");
          } else if (a === "rep") s.rep = U.clamp(+w.querySelector("#dv-rep").value || 0, 0, 100);
          else if (a === "dc") {
            var n = Math.round(+W.pickValue(w, "dv-gpus") || 0);
            s.dcs.push({ id: U.uid("dc"), name: "Developer data center", region: "central", gpus: n, status: "online", hoursLeft: 0 });
            Y.UI.toast("+" + U.fmtInt(n) + " owned GPUs", "");
          } else if (a === "research") {
            if (s.research.active) s.research.partial[s.research.active] = D.RES[s.research.active].cost;
          } else if (a === "allresearch") {
            D.RESEARCH.forEach(function (r) { if (s.research.done.indexOf(r.id) < 0) s.research.done.push(r.id); });
            s.research.active = null;
          } else if (a === "training") {
            if (s.training) { s.training.progress = s.training.needed; Y.Sim.finishTraining(s); }
          } else if (a === "refill") { s.player.used = 0; }
          else if (a === "event") { Dev.trigger(s, w.querySelector("#dv-ev").value); }
          else if (a === "jump") { var days = Math.round(+W.pickValue(w, "dv-jump") || 1); w.remove(); Dev.jump(s, days); return; }
          else if (a === "load") { w.querySelector("#dv-json").value = JSON.stringify(s, null, 1); return; }
          else if (a === "apply") {
            var st = null;
            try { st = S.validate(JSON.parse(w.querySelector("#dv-json").value)); } catch (e) { st = null; }
            if (!st) { Y.UI.toast("Invalid state JSON", "bad"); return; }
            st.flags.dev = true; st.flags.tosViolated = true;
            w.remove();
            Y.Main.start(st);
            return;
          }
          S.save(s); Y.UI.refresh();
        });
      },
      actions: [{ label: "Close", kind: "primary" }]
    });
  };

  /* ---------- Overlay with internal values ---------- */
  Dev.overlay = function () {
    var s = Y.game, el = document.getElementById("dev-overlay");
    if (!s || !s.flags.devOverlay) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "dev-overlay"; el.className = "dev-overlay"; document.body.appendChild(el); }
    var L = s.live || {};
    var rows = (L.top || []).map(function (r) { return "<tr><td>" + esc(r.plan) + "</td><td>" + esc(r.sector) + '</td><td class="n">' + (isFinite(r.k) ? r.k.toFixed(2) : "none") + '</td><td class="n">' + U.fmtPct(r.hit) + "</td></tr>"; }).join("");
    el.innerHTML = '<strong>Internals</strong><div class="mono small">load ' + U.fmtPct(L.util || 0) + " · need " + U.fmtInt(L.gpuNeed || 0) + " of " + U.fmtInt(L.cap || 0) + " GPUs</div>" + '<div class="mono small">incident hazard ' + ((L.hazard || 0) * 100).toFixed(3) + "% per hour · hype " + s.hype.toFixed(2) + " · frontier " + s.frontier.toFixed(1) + "</div>" +
      '<table class="mini"><thead><tr><th>Plan</th><th>Sector</th><th class="n">k</th><th class="n">Hit</th></tr></thead><tbody>' + rows + "</tbody></table>";
  };
})();
