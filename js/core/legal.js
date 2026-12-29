/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Legal exposure: regulator ultimatums, lawsuits, settlements and trials. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State;
  var L = (Y.Legal = {});

  L.init = function (s) {
    if (!s.legal) s.legal = { cases: [], ultimatums: [], closed: [], nextId: 1, suspendUntil: -1, paid: 0 };
    return s.legal;
  };
  L.day = function (s) { return Math.floor(s.hour / 24); };
  L.annualRevenue = function (s) {
    var h = s.history.slice(-30), r = 0;
    h.forEach(function (x) { r += x.revenue; });
    if (h.length) return r / h.length * 365;
    if (s.live) return (s.live.revenue || 0) * 24 * 365;
    /* Before the first hour has run: subscription revenue from the users the company starts with. */
    var sub = 0;
    D.SECTORS.forEach(function (sec) {
      Object.keys(s.users[sec.id] || {}).forEach(function (pid) {
        var p = s.plans.filter(function (x) { return x.id === pid; })[0];
        if (p && p.type !== "api") sub += s.users[sec.id][pid] * p.price * 12;
      });
    });
    return sub;
  };
  /* Fines, damages and claims scale with company size: 1 at about €200M of annual revenue, from 0.2 for a small lab to 1.5 for a giant. */
  L.sizeFactor = function (s) { return U.clamp(Math.sqrt(Math.max(1e6, L.annualRevenue(s)) / 200e6), 0.2, 1.5); };
  /* Categories whose classifier is switched off (sensitivity 0) anywhere the company serves. */
  L.offCategories = function (s) {
    var served = D.SECTORS.filter(function (sec) { return s.rules.sectors.indexOf(sec.id) >= 0; });
    return D.CATEGORIES.filter(function (cat) {
      return served.some(function (sec) { return Y.Sim.sensitivity(s, sec.id, cat.id) <= 0; });
    });
  };
  L.counsel = function (s) { return Math.min(40, s.staff.legal || 0); };
  L.winChance = function (s, c) { return U.clamp(c.base + 0.008 * L.counsel(s), 0.03, 0.9); };
  L.settleAmount = function (s, c) {
    var share = (c.grave ? 0.55 : 0.4) - 0.004 * L.counsel(s);
    return Math.round(c.claimed * Math.max(0.15, share) / 1e5) * 1e5;
  };
  L.dailyFees = function (s, c) { return Math.round(30000 + c.claimed * 0.0004); };
  L.suspended = function (s) { return s.legal && L.day(s) < s.legal.suspendUntil; };

  /* ---------- Lawsuits ---------- */
  L.file = function (s, o) {
    var lg = L.init(s), day = L.day(s);
    var c = { id: "case" + (lg.nextId++), kind: o.kind, title: o.title, text: o.text, claimed: Math.round(o.claimed / 1e5) * 1e5,
      filed: day, trial: day + U.randInt(25, 70), base: o.base, grave: !!o.grave, status: "open", plan: o.plan || null, fees: 0 };
    lg.cases.push(c);
    S.log(s, "bad", "Lawsuit: " + c.title, c.text + " Claimed: " + U.fmtMoney(c.claimed) + ". Trial around " + U.dayToIso(c.trial) + ".");
    if (Y.UI && Y.UI.lawsuit) Y.UI.lawsuit(c);
    return c;
  };
  L.settle = function (s, id) {
    var lg = L.init(s), c = lg.cases.filter(function (x) { return x.id === id && x.status === "open"; })[0];
    if (!c) return false;
    var amt = L.settleAmount(s, c);
    s.money -= amt; lg.paid += amt;
    s.rep = Math.max(0, s.rep - (c.grave ? 2 : 0.5));
    c.status = "settled"; c.result = amt;
    lg.closed.unshift(c); lg.cases = lg.cases.filter(function (x) { return x !== c; });
    S.log(s, "warn", "Settled: " + c.title, "Paid " + U.fmtMoney(amt) + " to end the case without admitting fault.");
    return true;
  };
  L.trial = function (s, c) {
    var lg = s.legal, won = Math.random() < L.winChance(s, c);
    if (won) {
      c.status = "won"; c.result = 0;
      s.rep = Math.min(100, s.rep + 0.5);
      S.log(s, "good", "Case won: " + c.title, "The court dismissed the claim. Legal fees paid: " + U.fmtMoney(c.fees) + ".");
    } else {
      var dmg = Math.round(c.claimed * (0.6 + Math.random() * 0.7) * (c.grave ? 1.3 : 1) / 1e5) * 1e5;
      s.money -= dmg; lg.paid += dmg;
      var rh = c.grave ? 6 + Math.random() * 6 : 2 + Math.random() * 2;
      s.rep = Math.max(0, s.rep - rh);
      c.status = "lost"; c.result = dmg;
      Y.Sim.crisisEvent(s, "Case lost: " + c.title, "The court awarded " + U.fmtMoney(dmg) + " in damages" + (c.grave ? ", citing gross negligence" : "") + ". Reputation -" + rh.toFixed(1) + ".");
    }
    lg.closed.unshift(c); lg.cases = lg.cases.filter(function (x) { return x !== c; });
    if (lg.closed.length > 40) lg.closed.length = 40;
  };

  /* Called by Sim.incident: victims may sue, and switched-off classifiers turn a case into gross negligence. */
  L.onIncident = function (s, cat, regulated) {
    var off = L.offCategories(s).some(function (c) { return c.id === cat.id; });
    if (Math.random() > (off ? 0.8 : 0.25) * Math.min(1.5, cat.severity)) return;
    var claimed = (4e6 + Math.random() * 30e6) * cat.severity * (regulated ? 2 : 1) * (off ? 10 : 1) * L.sizeFactor(s);
    L.file(s, { kind: "incident", title: (off ? "gross negligence, " : "") + cat.name.toLowerCase() + " harm",
      text: off ? "Victims say the " + cat.name.toLowerCase() + " classifier was switched off on purpose." : "Victims of a " + cat.name.toLowerCase() + " incident sue for damages.",
      claimed: claimed, base: off ? 0.08 : 0.5, grave: off });
  };

  /* ---------- Regulator ultimatums ---------- */
  L.ultimatum = function (s, kind, title, text, days) {
    var lg = L.init(s), day = L.day(s);
    var u = { id: "ult" + (lg.nextId++), kind: kind, title: title, text: text, stage: 1, deadline: day + days, opened: day };
    lg.ultimatums.push(u);
    Y.Sim.crisisEvent(s, "Ultimatum: " + title, text + " Deadline: " + U.dayToIso(u.deadline) + ".");
    return u;
  };
  L.fixed = function (s, u) {
    if (u.kind === "classifiers") return L.offCategories(s).length === 0;
    if (u.kind === "marketing") return !s.plans.some(function (p) { return p._claimSev > 0.3; });
    if (u.kind === "privacy") return Y.World.privacyFixed(s);
    return true;
  };
  L.escalate = function (s, u) {
    var day = L.day(s), rev = L.annualRevenue(s), cut = 1 - Math.min(0.3, 0.01 * L.counsel(s)), f = L.sizeFactor(s);
    if (u.stage === 1) {
      var f1 = Math.round(Math.max(5e6 * f, 0.04 * rev) * cut / 1e5) * 1e5;
      s.money -= f1; s.legal.paid += f1; s.rep = Math.max(0, s.rep - 3);
      u.stage = 2; u.deadline = day + 7;
      Y.Sim.crisisEvent(s, "Fine: " + u.title, "The deadline passed. Fine: " + U.fmtMoney(f1) + ". A second deadline runs to " + U.dayToIso(u.deadline) + "; after that new signups will be suspended.");
    } else if (u.stage === 2) {
      var f2 = Math.round(Math.max(25e6 * f, 0.1 * rev) * cut / 1e5) * 1e5;
      s.money -= f2; s.legal.paid += f2; s.rep = Math.max(0, s.rep - 6);
      s.legal.suspendUntil = day + 14;
      u.stage = 3; u.deadline = day + 14;
      Y.Sim.crisisEvent(s, "Signups suspended: " + u.title, "Fine: " + U.fmtMoney(f2) + ". New signups are suspended for 14 days. Final deadline: " + U.dayToIso(u.deadline) + ". After that the regulator asks a court to shut the service down.");
    } else {
      var lose = s.flags.devNoLose ? {} : s.rules.lose;
      if (lose.bankrupt || lose.collapse || lose.reputation) {
        s.flags.gameOver = { reason: "Shut down by court order", text: "The company ignored three regulator deadlines about " + u.title.toLowerCase() + ". A court ordered the service shut down." };
      } else {
        var f3 = Math.round(Math.max(100e6 * f, 0.25 * rev) / 1e5) * 1e5;
        s.money -= f3; s.legal.paid += f3; s.legal.suspendUntil = day + 30;
        Y.Sim.crisisEvent(s, "Court order: " + u.title, "Without lose conditions the court fines " + U.fmtMoney(f3) + " and suspends signups for 30 days.");
      }
      u.stage = 4;
    }
  };

  /* ---------- Daily ---------- */
  L.daily = function (s) {
    var lg = L.init(s), day = L.day(s);
    /* Switched-off classifiers break the (fictional) AI Safety Act. */
    var off = L.offCategories(s);
    var hasUlt = function (k) { return lg.ultimatums.some(function (u) { return u.kind === k && u.stage < 4; }); };
    if (off.length && !hasUlt("classifiers") && Math.random() < Math.min(0.6, 0.06 * off.length * (s.rules.sectors.indexOf("regulated") >= 0 ? 1.5 : 1))) {
      L.ultimatum(s, "classifiers", "classifiers switched off", "The AI safety regulator found that " + off.map(function (c) { return c.name.toLowerCase(); }).join(", ") +
        " filtering is switched off, which the AI Safety Act forbids. Turn it back on (any sensitivity above 0) within 7 days.", 7);
    }
    /* Misleading marketing that customers have noticed for a month invites a class action. */
    s.plans.forEach(function (p) {
      if (!(p._claimSev > 0.3) || (p._claimDays || 0) < 30) return;
      if (lg.cases.some(function (c) { return c.kind === "marketing" && c.plan === p.id; })) return;
      if (Math.random() > 0.03) return;
      var users = 0;
      D.SECTORS.forEach(function (sec) { users += s.users[sec.id][p.id] || 0; });
      L.file(s, { kind: "marketing", plan: p.id, title: "class action over " + p.name,
        text: "Subscribers say " + p.name + " was sold with a promise it does not keep (" + (p._claimText || "its name") + ").",
        claimed: Math.max(10e6 * L.sizeFactor(s), users * p.price * 3 * p._claimSev), base: 0.3, grave: p._claimSev > 0.7 });
    });
    /* Ultimatums: close when fixed, escalate when the deadline passes. */
    lg.ultimatums.forEach(function (u) {
      if (u.stage >= 4) return;
      var lose = s.flags.devNoLose ? {} : s.rules.lose;
      if (u.stage === 3 && u.deadline - day === 3 && !L.fixed(s, u) && (lose.bankrupt || lose.collapse || lose.reputation)) {
        Y.Sim.lastWarning(s, "court-" + u.id, "court shutdown in 3 days", "The final deadline about " + u.title.toLowerCase() + " passes on " + U.dayToIso(u.deadline) + ". If it is not fixed by then, a court orders the service shut down and the game ends.");
      }
      if (L.fixed(s, u)) {
        u.stage = 5;
        S.log(s, "good", "Investigation closed: " + u.title, "The regulator confirmed the problem was fixed.");
      } else if (day >= u.deadline) L.escalate(s, u);
    });
    lg.ultimatums = lg.ultimatums.filter(function (u) { return u.stage < 4; });
    /* Cases being fought cost fees every day and go to trial on their date. */
    lg.cases.slice().forEach(function (c) {
      if (c.kind === "marketing" && c.base < 0.5 && !Y.Sim.plan(s, c.plan)) c.base = 0.5;
      var fee = L.dailyFees(s, c);
      s.money -= fee; c.fees += fee; lg.paid += fee;
      if (day >= c.trial) L.trial(s, c);
    });
  };
})();
