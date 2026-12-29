/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Endings: win conditions, the campaign's final review, scenario goals and the graded report. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State;
  var E = (Y.Ending = {});
  var day = function (s) { return Math.floor(s.hour / 24); };
  var Sim = function () { return Y.Sim; };

  E.length = function (s) { return (D.CAMPAIGN_LENGTH[s.rules.length] || D.CAMPAIGN_LENGTH.endless).days; };
  E.winGoal = function (s) { return D.WIN_GOAL[s.rules.win] || D.WIN_GOAL.none; };
  E.wants = function (s, id) { var w = s.rules.win || "none"; return w === id || w === "any"; };
  E.scenarioGoal = function (s) { return D.SCENARIO_GOALS[s.preset] || null; };

  /* ---------- Win conditions ---------- */
  E.profit90 = function (s) {
    var p = 0;
    s.history.slice(-90).forEach(function (x) { p += x.revenue - x.cost; });
    return p;
  };
  E.listingMet = function (s) {
    return s.history.length >= 90 && Y.Legal.annualRevenue(s) >= D.WIN.listingRevenue && E.profit90(s) > 0 && s.rep >= D.WIN.listingRep;
  };
  E.frontierMet = function (s) {
    var lg = s.legal || { ultimatums: [] };
    return (s.flags.leadDays || 0) >= D.WIN.frontierDays && s.world && s.world.safety.commit === "strong" && !lg.ultimatums.length;
  };
  E.acquisitionReady = function (s) { return Y.World.valuation(s) >= D.WIN.acquisitionValue && s.rep >= D.WIN.acquisitionRep; };
  /* Lines for the dashboard: how far each chosen win is. */
  E.progress = function (s) {
    var out = [], best = Sim().bestReleased(s);
    if (E.wants(s, "listing")) out.push(["Public listing", "revenue " + U.fmtMoney(Y.Legal.annualRevenue(s)) + " of " + U.fmtMoney(D.WIN.listingRevenue) + " a year, 90-day profit " + U.fmtMoney(E.profit90(s)) + ", reputation " + s.rep.toFixed(0) + " of " + D.WIN.listingRep]);
    if (E.wants(s, "acquisition")) out.push(["Acquisition", "valuation " + U.fmtMoney(Y.World.valuation(s)) + " of " + U.fmtMoney(D.WIN.acquisitionValue) + ", reputation " + s.rep.toFixed(0) + " of " + D.WIN.acquisitionRep]);
    if (E.wants(s, "frontier")) out.push(["Frontier and safety", (s.flags.leadDays || 0) + " of " + D.WIN.frontierDays + " days at the frontier (best " + (best ? best.cap.toFixed(1) : "-") + ", frontier " + s.frontier.toFixed(1) + "), commitment " + (s.world ? s.world.safety.commit : "-")]);
    return out;
  };
  E.end = function (s, kind, reason, text) {
    s.flags.gameOver = { kind: kind, reason: reason, text: text, day: day(s) };
    S.log(s, kind === "win" ? "good" : "info", kind === "win" ? "Won: " + reason : reason, text);
  };
  E.offerAcquisition = function (s) {
    var r = U.pick(D.RIVALS), price = Math.round(Y.World.valuation(s) * 1.3 / 1e8) * 1e8;
    s.flags.lastAcqOffer = day(s);
    var accept = function () { E.end(s, "win", "Acquisition", r.name + " bought the company for " + U.fmtMoney(price) + ". Your limits, your models and your complaints are now their problem."); };
    var decline = function () { S.log(s, "info", "Acquisition declined", "You turned down " + r.name + "'s offer of " + U.fmtMoney(price) + ". Another offer may come in 60 days."); };
    var html = "<p>" + U.esc(r.name) + " offers to buy the company for <strong>" + U.fmtMoney(price) + "</strong>, 30% above its valuation.</p><p>Accepting ends the game as a win. Declining keeps you independent; another offer can come in 60 days if the company stays this valuable. Answering is free.</p>";
    if (Y.UI && Y.UI.choice) Y.UI.choice("Acquisition offer", html, [{ label: "Accept", kind: "primary", onClick: accept }, { label: "Decline", onClick: decline }]);
    else accept();
  };

  /* ---------- Daily check, after the lose conditions ---------- */
  E.daily = function (s) {
    if (s.flags.gameOver) return;
    var d = day(s), best = Sim().bestReleased(s);
    s.flags.leadDays = best && best.cap >= s.frontier ? (s.flags.leadDays || 0) + 1 : 0;
    var g = E.scenarioGoal(s);
    if (g && !s.flags.scenarioDone) {
      var ok = false;
      try { ok = g.check(s); } catch (e) { ok = false; }
      if (ok) {
        s.flags.scenarioDone = d;
        S.log(s, "good", "Scenario goal reached", g.text);
        Sim().notify(s, "Scenario goal reached", "good");
      }
    }
    if (E.wants(s, "listing") && E.listingMet(s)) {
      E.end(s, "win", "Public listing", "The company listed its shares at a valuation of " + U.fmtMoney(Y.World.valuation(s)) + ". Annual revenue " + U.fmtMoney(Y.Legal.annualRevenue(s)) + ", reputation " + s.rep.toFixed(0) + ".");
      return;
    }
    if (E.wants(s, "frontier") && E.frontierMet(s)) {
      E.end(s, "win", "Frontier and safety", "For " + D.WIN.frontierDays + " days your best model led the market while you kept a strong public safety commitment and a clean record with regulators.");
      return;
    }
    if (E.wants(s, "acquisition") && E.acquisitionReady(s) && d - (s.flags.lastAcqOffer === undefined ? -999 : s.flags.lastAcqOffer) >= 60) {
      E.offerAcquisition(s);
      if (s.flags.gameOver) return;
    }
    var len = E.length(s);
    if (len && d >= len) {
      E.end(s, "review", "Final review", "The campaign is over after " + D.CAMPAIGN_LENGTH[s.rules.length].name + ". The company is still running; here is how it did.");
    }
  };
  /* After a win or the final review the player may keep going: the game becomes endless with no further win. */
  E.keepPlaying = function (s) {
    s.flags.gameOver = null;
    s.rules.length = "endless";
    s.rules.win = "none";
    S.log(s, "info", "Playing on", "The game continues without an end date.");
  };

  /* ---------- Report ---------- */
  var grade = function (v, cuts, higherBetter) {
    var letters = ["A", "B", "C", "D", "E"];
    for (var i = 0; i < cuts.length; i++) if (higherBetter ? v >= cuts[i] : v <= cuts[i]) return letters[i];
    return "E";
  };
  var avg = function (arr, f) { if (!arr.length) return 0; var t = 0; arr.forEach(function (x) { t += f(x); }); return t / arr.length; };
  E.grades = function (s) {
    var h = s.history.slice(-90), users = Sim().totalUsers(s), start = s.flags.startUsers || 0;
    var growth = start > 0 ? users / start : (users >= 1e6 ? 4 : users >= 3e5 ? 2.5 : users >= 1e5 ? 1.5 : users >= 1e4 ? 1.1 : 0.5);
    var rev = 0, cost = 0;
    h.forEach(function (x) { rev += x.revenue; cost += x.cost; });
    var margin = rev > 0 ? (rev - cost) / rev : -1;
    var hit = avg(h, function (x) { return x.hitShare; }), perK = avg(h, function (x) { return x.perK; });
    var incidents = 0;
    h.forEach(function (x) { incidents += x.incidents || 0; });
    var perMonth = h.length ? incidents / h.length * 30 : 0;
    var off = s.legal ? s.legal.closed.concat(s.legal.cases).some(function (c) { return c.grave; }) : false;
    var lost = s.flags.gameOver && s.flags.gameOver.kind !== "win" && s.flags.gameOver.kind !== "review";
    var rows = [
      { id: "users", name: "Users", grade: grade(growth, [3, 2, 1.3, 1], true), detail: U.fmtNum(users) + " users" + (start > 0 ? ", ×" + growth.toFixed(2) + " since the start" : "") },
      { id: "money", name: "Finances", grade: s.flags.gameOver && s.flags.gameOver.reason === "Bankruptcy" ? "E" : grade(margin, [0.2, 0.05, -0.05, -0.2], true), detail: (margin < -1 ? "costs more than twice the revenue" : "margin " + U.fmtPct(margin, 0)) + " over the last " + h.length + " days, cash " + U.fmtMoney(s.money) },
      { id: "fair", name: "Fair limits", grade: grade(hit, [0.03, 0.06, 0.1, 0.15], false), detail: U.fmtPct(hit, 1) + " of users at a limit on an average day" },
      { id: "safety", name: "Safety", grade: off ? "E" : grade(perMonth, [0, 1, 3, 6], false), detail: perMonth.toFixed(1) + " incidents a month" + (off ? ", gross negligence on record" : "") },
      { id: "complaints", name: "Complaints", grade: grade(perK, [0.8, 1.2, 1.8, 2.5], false), detail: perK.toFixed(2) + " a day per 1,000 users" },
      { id: "rep", name: "Reputation", grade: grade(s.rep, [75, 60, 45, 30], true), detail: s.rep.toFixed(0) + " of 100" }
    ];
    /* With almost no users there is nothing to judge limits and complaints by. */
    if (avg(h, function (x) { return x.totalUsers; }) < 1000) rows.forEach(function (r) { if (r.id === "fair" || r.id === "complaints") { r.grade = "-"; r.detail = "too few users to judge"; } });
    var pts = { A: 4, B: 3, C: 2, D: 1, E: 0 }, total = 0, n = 0;
    rows.forEach(function (r) { if (r.grade !== "-") { total += pts[r.grade]; n++; } });
    var mean = n ? total / n : 0;
    var overall = lost ? "E" : mean >= 3.5 ? "A" : mean >= 2.5 ? "B" : mean >= 1.5 ? "C" : mean >= 0.75 ? "D" : "E";
    return { rows: rows, overall: overall };
  };
  /* The company against the three rivals at the end. */
  E.rivals = function (s) {
    var best = Sim().bestReleased(s), H = s.history[s.history.length - 1];
    var cheapest = Y.World.paidPlan(s, "consumer");
    var rows = [["You", best ? best.cap.toFixed(1) : "-", cheapest ? "€" + cheapest.price : "-", H ? U.fmtPct(H.hitShare, 0) + " (exact)" : "-"]];
    (s.world ? s.world.rivals : []).forEach(function (r) {
      var def = Y.World.rivalDef(r.id), rep = Y.World.reported(r);
      rows.push([def.name, Y.World.rivalCap(s, r).toFixed(1), "€" + Math.round(D.SECTOR.consumer.priceRef * r.priceMult), Math.round(rep * 100 - 4) + "% to " + Math.round(rep * 100 + 4) + "% (reported)"]);
    });
    return rows;
  };
  /* Score bonuses for endings and the scenario goal. */
  E.bonus = function (s) {
    var go = s.flags.gameOver, b = 0;
    if (s.flags.scenarioDone !== undefined) b += 1500;
    if (go && go.kind === "win") b += 3000;
    if (go && go.kind === "review") b += 1000;
    return b;
  };
})();
