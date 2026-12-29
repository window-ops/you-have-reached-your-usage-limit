/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Live feed of short fictional user posts, generated from complaint volumes. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U;
  var F = (Y.Feed = {});
  var ADJ = ["quiet", "rusty", "lunar", "tidy", "brisk", "mossy", "amber", "sleepy", "loud", "polar", "salty", "humble", "fuzzy", "civic", "dusty"];
  var NOUN = ["fern", "otter", "kettle", "pixel", "badger", "comet", "walrus", "spoon", "maple", "falcon", "teapot", "cactus", "lantern", "noodle", "quokka"];

  function handle() { return "@" + U.pick(ADJ) + U.pick(NOUN) + U.randInt(1, 999); }

  function pickSector(s, cause) {
    var T = s.today;
    return U.weightedPick(D.SECTORS, function (sec) {
      var v = T.complaints[sec.id][cause];
      return cause === "praise" ? Y.Sim.sectorUsers(s, sec.id) : v + 0.0001;
    });
  }
  function pickPlan(s, sec) {
    var u = s.users[sec.id], ids = Object.keys(u);
    if (!ids.length) return null;
    var pid = U.weightedPick(ids, function (id) { return u[id] * (1 + ((s.lastHit[sec.id] || {})[id] || 0) * 20); });
    return Y.Sim.plan(s, pid) || null;
  }

  F.post = function (s, cause) {
    var sec = pickSector(s, cause);
    var plan = pickPlan(s, sec);
    if (!plan) return;
    var list = D.POSTS[cause].slice(), sectorList = D.POSTS[cause + "_" + sec.id];
    var pm = Y.Sim.planModel(s, plan), cfg = (pm && pm.config) || {};
    if (cause === "limits") {
      var r = Math.random(), h = s.hour % 24, dow = U.dow(Math.floor(s.hour / 24));
      if (plan.peak && plan.peak.enabled && Y.Sim.inPeak(plan, h, dow) && r < 0.4) list = D.POSTS.limits_peak;
      else if (plan.onLimit === "overage" && r < 0.35) list = D.POSTS.limits_overage;
      else if (plan.onLimit === "downgrade" && r < 0.4) list = D.POSTS.limits_downgrade;
      else if ((cfg.reasoning === "max" || cfg.reasoning === "high") && r < 0.3) list = D.POSTS.limits_reasoning;
      else if (plan.limits.week && r < 0.25) list = D.POSTS.limits_week;
      else if (D.POSTS["limits_" + sec.id] && r < 0.6) list = D.POSTS["limits_" + sec.id];
    }
    /* Sector-specific posts for other causes, so a pharmacist and a developer complain differently. */
    if (cause !== "limits" && sectorList && Math.random() < 0.4) list = sectorList;
    if (cause === "refusals" && cfg.strictness >= 75 && Math.random() < 0.4) list = D.POSTS.refusals_strict;
    if (cause === "marketing") {
      var mp = s.plans.filter(function (p) { return p._claimSev > 0 && p.sectors.indexOf(sec.id) >= 0; })[0];
      if (mp) plan = mp;
      if (/unlimited/i.test(plan.name)) list = D.POSTS.marketing_unlimited;
    }
    var day0 = Math.floor(s.hour / 24);
    if (cause === "pricing" && s.flags.flatEndedHour !== undefined && s.hour - s.flags.flatEndedHour < 72 && Math.random() < 0.7) list = D.POSTS.pricing_flatend;
    else if (cause === "pricing" && s.flags.promoEndedHour !== undefined && s.hour - s.flags.promoEndedHour < 72 && Math.random() < 0.6) list = D.POSTS.pricing_promoend;
    if (cause === "praise") {
      var promoOn = s.schedules.some(function (sc) { return !sc.ended && day0 >= sc.start && day0 <= sc.end && sc.mult > 1; });
      if ((promoOn || s.flags.lastReset === day0) && Math.random() < 0.5) list = D.POSTS.praise_promo;
      else if (Y.Sim.openModels(s).length && Math.random() < 0.25) list = D.POSTS.praise_open;
    }
    if (cause === "quality") {
      var sp = s.sampling[sec.id], e = Y.Sim.effects(s);
      if ((cfg.reasoning === "off" || cfg.reasoning === "low") && Math.random() < 0.35) list = D.POSTS.quality_shallow;
      else if (cfg.reasoning === "max" && Math.random() < 0.3) list = D.POSTS.quality_slow;
      if (!(sp.autoTemp && e.autoTemp) && Math.random() < 0.6) {
        if (sp.temp > sec.ideal.temp + 0.15) list = D.POSTS.quality_random;
        else if (sp.temp < sec.ideal.temp - 0.15) list = D.POSTS.quality_bland;
      }
    }
    var model = Y.Sim.planModel(s, plan);
    if (cause === "access") model = s.models.filter(function (m) { return m.tier === "ultra" && Y.Sim.servable(m); })[0] || model;
    if (cause === "opensource" || list === D.POSTS.praise_open) {
      var om = Y.Sim.openModels(s);
      model = om.length ? om[om.length - 1] : model;
    }
    var n = 0;
    if (plan.limits.m5) n = Math.max(1, Math.round(plan.limits.m5 * (0.3 + Math.random() * 0.7)));
    else if (plan.limits.t5) n = Math.max(1, Math.round(plan.limits.t5 / sec.tokensPerMsg * (0.2 + Math.random() * 0.6)));
    else n = U.randInt(5, 40);
    var cat = U.weightedPick(D.CATEGORIES, function (c) { return sec.touch[c.id]; });
    /* Templates can require a paid or free plan, or specific sectors, so posts match who writes them. */
    var fits = function (t) {
      if (typeof t === "string") return true;
      return (!t.paid || plan.price > 0) && (!t.free || plan.price === 0) && (!t.sectors || t.sectors.indexOf(sec.id) >= 0);
    };
    var options = list.filter(fits);
    if (!options.length) options = (D.POSTS[cause] || D.POSTS.limits).filter(fits);
    if (!options.length) return;
    var tpl = U.pick(options);
    var text = (typeof tpl === "string" ? tpl : tpl.t)
      .replace("{plan}", plan.name)
      .replace("{claim}", plan._claimText || "a much bigger plan")
      .replace("{n}", String(n))
      .replace("{model}", cause === "deprecation" && s.flags.lastRetired ? s.flags.lastRetired : (model ? model.name : "the model"))
      .replace("{price}", plan.type === "api" ? "€" + plan.price + " per million tokens" : "€" + plan.price)
      .replace("{time}", U.fmtHour((s.hour + U.randInt(1, 5)) % 24))
      .replace("{topic}", U.pick(cat.benign))
      .replace("{job}", U.pick(D.JOBS_BY_SECTOR[sec.id] || D.JOBS));
    s.feed.unshift({ hour: s.hour, cause: cause, sector: sec.id, plan: plan.name, handle: handle(), text: text });
    if (s.feed.length > 150) s.feed.length = 150;
  };

  F.generate = function (s, cHour, bySector) {
    var total = 0, c;
    for (c in cHour) total += cHour[c];
    var users = Math.max(1, Y.Sim.totalUsers(s));
    var n = Math.min(4, U.poisson(Math.min(3, total / 200 + 0.2)));
    for (var i = 0; i < n; i++) {
      var cause = U.weightedPick(D.CAUSES, function (x) { return cHour[x.id]; }).id;
      if (cHour[cause] > 0) F.post(s, cause);
    }
    var perK = total * 24 / (users / 1000);
    if (Math.random() < 0.12 * Math.max(0, 1 - perK / 1.5)) F.post(s, "praise");
  };

  F.burst = function (s, cause, n) {
    for (var i = 0; i < n; i++) F.post(s, cause);
  };
})();
