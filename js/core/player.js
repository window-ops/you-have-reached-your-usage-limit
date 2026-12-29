/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* The player's own usage limit: an action budget per 30-day window. The budget is set once, at the reset,
   from the previous window's average compute load, and stays the same until the next reset; the reset is the
   only point where it refills. The player can move to a higher player plan (monthly cost) or buy temporary
   action credits (one-time cost). */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State;
  var P = (Y.Player = {});

  P.planDef = function (s) {
    for (var i = 0; i < D.PLAYER_PLANS.length; i++) if (D.PLAYER_PLANS[i].id === s.player.plan) return D.PLAYER_PLANS[i];
    return D.PLAYER_PLANS[0];
  };
  /* Company load mirror: a busy fleet leaves the player fewer actions. */
  P.loadMultFor = function (util) {
    if (util < 0.6) return 1.25;
    if (util < 0.85) return 1.0;
    if (util < 1.0) return 0.8;
    if (util < 1.2) return 0.6;
    return 0.45;
  };
  P.unlimited = function (s) { return (s.rules && s.rules.budget === "off") || (s.flags && s.flags.devUnlimited); };
  P.computeBudget = function (s) {
    if (P.unlimited(s)) return 9999;
    var mode = s.rules ? D.BUDGET_MODES[s.rules.budget] || 1 : 1;
    return Math.max(2, Math.round(D.BASE_ACTIONS * s.player.loadMult * P.planDef(s).mult * mode));
  };
  P.windowStart = function (s) { return s.player.resetDay - D.BUDGET_DAYS; };
  /* Called once per in-game day: records the load, expires credits, and refills the budget only on the reset day. */
  P.daily = function (s, utilAvg) {
    var day = Math.floor(s.hour / 24), pl = s.player;
    pl.loadSum = (pl.loadSum || 0) + utilAvg; pl.loadDays = (pl.loadDays || 0) + 1;
    if (day >= pl.resetDay) {
      pl.loadMult = P.loadMultFor(pl.loadSum / pl.loadDays);
      pl.loadSum = 0; pl.loadDays = 0;
      pl.resetDay = day + D.BUDGET_DAYS;
      if (pl.pendingPlan) { pl.plan = pl.pendingPlan; pl.pendingPlan = null; }
      pl.budget = P.computeBudget(s);
      pl.used = 0;
      S.log(s, "info", "Action budget refilled", pl.budget + " actions until " + U.dayToIso(pl.resetDay) + ". Load multiplier ×" + pl.loadMult.toFixed(2) + " from the last window's average load.");
    }
    var before = P.creditTotal(s);
    s.player.credits = s.player.credits.filter(function (c) { return c.expiresDay > day && c.n > 0; });
    if (P.creditTotal(s) < before) S.log(s, "info", "Action credits expired", (before - P.creditTotal(s)) + " unused action credits expired.");
  };
  P.creditTotal = function (s) {
    var t = 0;
    s.player.credits.forEach(function (c) { t += c.n; });
    return t;
  };
  P.remaining = function (s) { return Math.max(0, s.player.budget - s.player.used); };
  P.available = function (s) { return P.remaining(s) + P.creditTotal(s); };
  /* Cost of an action by its key in D.ACTION_COSTS. Costs are fixed: demand never changes them. */
  P.actionCost = function (s, key) {
    if (P.unlimited(s)) return 0;
    return (D.ACTION_COSTS[key] || { n: 1 }).n;
  };
  P.costLabel = function (s, key) {
    var c = P.actionCost(s, key);
    return c ? c + " action" + (c > 1 ? "s" : "") : "free";
  };
  P.hoursToReset = function (s) { return Math.max(1, s.player.resetDay * 24 - s.hour); };
  P.resetText = function (s) { var h = P.hoursToReset(s); return h >= 48 ? Math.ceil(h / 24) + "d" : h + "h"; };

  /* Can the next action be paid, from the window budget or, once that is used up, from credits? */
  P.canAct = function (s, key) {
    var cost = P.actionCost(s, key);
    return cost === 0 || P.remaining(s) >= cost || P.creditTotal(s) >= cost;
  };
  /* Returns false, or where the action was paid from ("budget", "credits" or "free"). */
  P.spend = function (s, key) {
    var cost = P.actionCost(s, key);
    if (cost === 0) return "free";
    if (P.remaining(s) >= cost) { s.player.used += cost; return "budget"; }
    if (P.creditTotal(s) < cost) return false;
    var left = cost;
    s.player.credits.sort(function (a, b) { return a.expiresDay - b.expiresDay; });
    for (var i = 0; i < s.player.credits.length && left > 0; i++) {
      var take = Math.min(left, s.player.credits[i].n);
      s.player.credits[i].n -= take;
      left -= take;
    }
    s.player.credits = s.player.credits.filter(function (c) { return c.n > 0; });
    s.player.creditsUsed = (s.player.creditsUsed || 0) + cost;
    return "credits";
  };
  P.refund = function (s, cost, src) {
    if (src === "budget") s.player.used = Math.max(0, s.player.used - cost);
    else if (src === "credits") s.player.credits.push({ n: cost, expiresDay: Math.floor(s.hour / 24) + 1 });
  };

  /* Player plans and credits cost more for bigger companies, like fines do, so buying past the limit is never trivial:
     1 for a Scale-up sized company, from 0.5 for a small lab to 3 for a giant. */
  P.priceScale = function (s) { return s && Y.Legal ? U.clamp(Y.Legal.sizeFactor(s) / 0.5, 0.5, 3) : 1; };
  P.planMonthly = function (s, p) { return Math.round((p || P.planDef(s)).monthly * P.priceScale(s) / 1000) * 1000; };
  P.creditPrice = function (n, days, s) {
    var per = D.CREDIT_BASE * P.priceScale(s) * (n >= 50 ? 0.75 : n >= 25 ? 0.85 : n >= 10 ? 0.95 : 1);
    var d = D.CREDIT_DAYS.filter(function (x) { return x.days === days; })[0] || { mult: 1 + (days - 7) / 40 };
    return Math.round(n * per * d.mult / 1000) * 1000;
  };
  P.buyCredits = function (s, n, days) {
    n = Math.max(1, Math.round(n || D.CREDIT_PACK.actions));
    days = days || D.CREDIT_PACK.days;
    var cost = P.creditPrice(n, days, s);
    s.money -= cost;
    s.player.credits.push({ n: n, expiresDay: Math.floor(s.hour / 24) + days });
    s.player.creditsBought += n;
    S.log(s, "info", "Action credits purchased", n + " temporary action credits for " + U.fmtMoney(cost) + ", valid for " + days + " in-game days.");
  };
  /* Upgrades apply at once. Downgrades apply at the next reset, like a real subscription: the bigger budget
     stays until then, and so does its fee, so a short upgrade cannot buy a window's worth of actions cheaply. */
  P.setPlan = function (s, id) {
    var old = P.planDef(s), nwDef = D.PLAYER_PLANS.filter(function (p) { return p.id === id; })[0];
    if (!nwDef || id === old.id) { s.player.pendingPlan = null; return; }
    if (nwDef.mult < old.mult) {
      s.player.pendingPlan = id;
      S.log(s, "info", "Player plan change scheduled", old.name + " stays active until " + U.dayToIso(s.player.resetDay) + ", then " + nwDef.name + " starts with the new window.");
      return;
    }
    s.player.pendingPlan = null;
    s.player.plan = id;
    s.player.budget = P.computeBudget(s);
    var nw = P.planDef(s);
    S.log(s, "info", "Player plan changed", old.name + " to " + nw.name + " (" + U.fmtMoney(P.planMonthly(s, nw)) + " per month at the company's current size, paid hourly from company cash).");
  };
})();
