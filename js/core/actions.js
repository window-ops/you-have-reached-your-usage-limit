/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* State-changing game actions. The UI wraps each call in Y.UI.act(), which charges the player's action budget.
   A function returns false when the action cannot run (the action is then refunded). */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim;
  var A = (Y.Actions = {});

  function shock(s, sector, cause, total, hours) {
    if (!(total > 0)) return;
    hours = hours || 48;
    s.shocks.push({ sector: sector, cause: cause, perHour: total / hours, hours: hours });
  }
  function planUsers(s, planId) {
    var out = {};
    D.SECTORS.forEach(function (sec) { out[sec.id] = s.users[sec.id][planId] || 0; });
    return out;
  }
  A.fail = function (msg) { if (Y.UI) Y.UI.toast(msg, "bad"); return false; };

  /* ---------- Plans ---------- */
  A.validatePlan = function (d) {
    if (!d.name || !d.name.trim()) return "The plan needs a name.";
    if (!(d.price >= 0)) return "The price must be zero or more.";
    if (d.peak.enabled && !(d.peak.mult > 0)) return "The peak multiplier must be above zero.";
    if (d.onLimit === "overage" && d.overageMode !== "api" && !(d.overagePrice > 0)) return "Set a credit price above zero, use the API price, or pick another option.";
    var nm = Y.Sim.nameMult(d.name);
    if (nm && !(d.claim && d.claim.ref)) return "The name promises " + nm + "× the usage of another plan. Choose that plan under Marketing claim, or remove the multiplier from the name.";
    if (d.onLimit === "downgrade" && !d.downgradeModel) return "Pick a model to downgrade to.";
    return null;
  };

  A.savePlan = function (s, planId, draft) {
    var plan = Sim.plan(s, planId);
    if (!plan) return A.fail("Plan not found.");
    var err = A.validatePlan(draft);
    if (err) return A.fail(err);
    var after0 = s.plans.map(function (p) { return p.id === planId ? Object.assign(U.deepCopy(p), U.deepCopy(draft)) : p; });
    var prob = Sim.tieringProblem(s, after0);
    if (prob) return A.fail(prob);
    var e = Sim.effects(s);
    var before = Sim.forecastPlan(s, plan, plan.limits);
    var oldPrice = plan.price, oldWeightPlan = U.deepCopy(plan);
    Object.assign(plan, U.deepCopy(draft));
    var after = Sim.forecastPlan(s, plan, plan.limits);
    var users = planUsers(s, planId);
    /* Taking a flat fee away: users who had no rolling limits get them. */
    if (oldWeightPlan.type === "flat" && plan.type !== "flat") {
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "pricing", users[sec.id] * 0.03 * e.priceC, 72); });
      plan._priceShock = (plan._priceShock || 0) + 0.01;
      s.flags.flatEndedHour = s.hour;
      S.log(s, "warn", "Usage limits introduced", plan.name + " moved from a flat fee to rolling usage limits. Expect three days of angry posts.");
    } else if (oldWeightPlan.type !== "flat" && plan.type === "flat") {
      s.hype += 0.05;
      S.log(s, "good", "Flat fee introduced", plan.name + " now charges a flat fee with fair use only.");
    }

    /* Price rise: complaints and a short churn bump. */
    if (oldPrice > 0 && plan.price > oldPrice * 1.02) {
      var pct = (plan.price - oldPrice) / oldPrice;
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "pricing", users[sec.id] * 0.02 * pct * e.priceC); });
      plan._priceShock = (plan._priceShock || 0) + 0.03 * pct * e.priceC;
      S.log(s, "warn", "Price rise", plan.name + " now costs " + (plan.type === "api" ? "€" + plan.price + " per million tokens" : U.fmtMoney(plan.price) + " per month") + ".");
    }
    /* Limit cut: complaints proportional to the extra share of users who will hit the limit. */
    var dHit = after.peakHit - before.peakHit;
    if (dHit > 0.01) {
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "pricing", users[sec.id] * dHit * 0.1 * e.priceC); });
      S.log(s, "warn", "Limits tightened", plan.name + ": about " + U.fmtPct(dHit) + " more users will hit a limit at peak.");
    }
    if (oldWeightPlan.name !== plan.name) S.log(s, "info", "Plan renamed", oldWeightPlan.name + " is now called " + plan.name + ".");
    return true;
  };

  A.setExtraUsage = function (s, on) {
    s.extraUsage.enabled = !!on;
    S.log(s, on ? "good" : "warn", on ? "Extra usage on" : "Extra usage off", on ? "Plans set to extra usage let users keep going past their limits for a price." : "Nobody can buy extra usage now; plans set to extra usage block at the limit instead.");
    return true;
  };
  A.createPlan = function (s, templateId, name) {
    var t = D.PLAN_TEMPLATES.filter(function (x) { return x.id === templateId; })[0] || D.PLAN_TEMPLATES[1];
    var p = {
      id: U.uid("plan"), name: name || "New plan", type: t.plan.type, price: t.plan.price,
      sectors: [], model: "tier:mid", limits: U.deepCopy(t.plan.limits),
      peak: { enabled: false, start: 8, end: 14, mult: 0.7, weekdaysOnly: true },
      onLimit: t.plan.onLimit, overageMode: t.plan.overageMode || "api", autoPay: !!t.plan.autoPay, overagePrice: t.plan.overagePrice, downgradeModel: null
    };
    s.plans.push(p);
    S.log(s, "info", "Plan created", p.name + " (" + t.name.toLowerCase() + " template). Choose the sectors it is offered to in the Basics tab.");
    return p.id;
  };
  /* Switch every subscription plan between flat fee and rolling limits. */
  A.setBillingAll = function (s, type) {
    var changed = 0;
    var after0 = s.plans.map(function (p) { if (p.type === "api") return p; var c = U.deepCopy(p); c.type = type; return c; });
    var prob = Sim.tieringProblem(s, after0);
    if (prob) return A.fail(prob);
    s.plans.forEach(function (p) {
      if (p.type === "api" || p.type === type) return;
      var d = U.deepCopy(p);
      d.type = type;
      if (A.savePlan(s, p.id, d)) changed++;
    });
    if (!changed) return A.fail("No subscription plan to change.");
    S.log(s, type === "flat" ? "good" : "warn", type === "flat" ? "Flat fee for all subscriptions" : "Rolling limits for all subscriptions",
      changed + " plan" + (changed > 1 ? "s" : "") + (type === "flat" ? " now charge a flat fee with fair use only." : " now use rolling usage limits again."));
    return true;
  };

  A.deletePlan = function (s, planId) {
    var plan = Sim.plan(s, planId);
    if (!plan) return false;
    var users = planUsers(s, planId);
    s.plans = s.plans.filter(function (p) { return p.id !== planId; });
    D.SECTORS.forEach(function (sec) {
      var n = users[sec.id];
      delete s.users[sec.id][planId];
      if (n > 0) {
        var entry = Sim.entryPlan(s, sec.id);
        if (entry) s.users[sec.id][entry.id] = (s.users[sec.id][entry.id] || 0) + n * 0.85;
        shock(s, sec.id, "pricing", n * 0.02);
      }
    });
    s.schedules.forEach(function (sc) { if (sc.plans !== "all") sc.plans = sc.plans.filter(function (id) { return id !== planId; }); });
    S.log(s, "warn", "Plan discontinued", plan.name + " was removed. Its users moved to the cheapest remaining plan in their sector; some left.");
    return true;
  };

  /* ---------- Promotions and resets ---------- */
  A.addPromo = function (s, sc) {
    var day = Math.floor(s.hour / 24);
    if (sc.start === null || sc.end === null || sc.end < sc.start) return A.fail("Check the promotion dates.");
    if (sc.end < day) return A.fail("The promotion would already be over.");
    if (!(sc.mult > 0)) return A.fail("The multiplier must be above zero.");
    if (sc.plans !== "all" && !sc.plans.length) return A.fail("Pick at least one plan.");
    sc.id = U.uid("promo");
    sc.merge = U.clamp(sc.merge || 0, 0, 1);
    sc.started = false; sc.ended = false;
    s.schedules.push(sc);
    S.log(s, "info", "Promotion scheduled", sc.name + ": limits ×" + sc.mult + " from " + U.dayToIso(sc.start) + " to " + U.dayToIso(sc.end) +
      (sc.merge ? ", " + Math.round(sc.merge * 100) + "% of the increase kept afterwards" : "") + ".");
    if (sc.start <= day) Sim.promotionsDaily(s, Sim.effects(s));
    return true;
  };
  A.endPromoNow = function (s, id) {
    var sc = s.schedules.filter(function (x) { return x.id === id; })[0];
    if (!sc || sc.ended) return false;
    var day = Math.floor(s.hour / 24);
    if (sc.start > day) { s.schedules = s.schedules.filter(function (x) { return x.id !== id; }); S.log(s, "info", "Promotion canceled", sc.name + " was canceled before it started."); return true; }
    sc.end = day - 1;
    Sim.endPromo(s, sc);
    return true;
  };
  A.resetUsage = function (s, plans) {
    var day = Math.floor(s.hour / 24);
    var recent = s.resets.filter(function (r) { return r.hour > s.hour - 30 * 24; }).length;
    s.resets.push({ hour: s.hour, plans: plans });
    if (s.resets.length > 50) s.resets.shift();
    /* Goodwill shrinks when resets become routine; an apology reset after an outage is worth more. */
    var good = 1.5 / (1 + recent) + (s.lastOutage > 0.05 ? 2 / (1 + recent) : 0);
    s.rep = Math.min(100, s.rep + good);
    s.flags.lastReset = day;
    S.log(s, "good", "Usage limits reset", (plans === "all" ? "Every plan" : plans.map(function (id) { var p = Sim.plan(s, id); return p ? p.name : id; }).join(", ")) +
      " starts with fresh windows. Reputation +" + good.toFixed(1) + (recent ? " (less than before: resets are becoming routine)" : "") + ".");
    Y.Feed.burst(s, "praise", 2);
    return true;
  };

  /* ---------- Help center ---------- */
  /* An article can only explain something the company actually has; otherwise it would contradict the service. */
  A.articleBlock = function (s, id) {
    var servable = s.models.filter(function (m) { return Sim.servable(m); }).length;
    var rolling = s.plans.some(function (p) { return p.type !== "flat" && p.type !== "api"; });
    var req = {
      open: Sim.openModels(s).length ? null : "Publish open weights for a model first.",
      models: servable >= 2 ? null : "Serve at least two models first.",
      retire: s.models.some(function (m) { return m.status === "deprecated" || m.status === "retired"; }) ? null : "Deprecate or retire a model first.",
      billing: s.extraUsage && s.extraUsage.enabled && s.plans.some(function (p) { return p.onLimit === "overage"; }) ? null : "Sell extra usage on at least one plan first.",
      promos: (s.schedules || []).length || (s.resets || []).length ? null : "Run a promotion or a usage reset first.",
      limits: rolling ? null : "Offer a plan with usage limits first.",
      last: rolling ? null : "Offer a plan with usage limits first.",
      refusal: Y.Legal.offCategories(s).length < D.CATEGORIES.length ? null : "Switch a classifier on first."
    }[id];
    return req || null;
  };
  A.publishArticle = function (s, id) {
    if (!D.ARTICLE[id] || s.articles.indexOf(id) >= 0) return false;
    var block = A.articleBlock(s, id);
    if (block) return A.fail(block);
    s.articles.push(id);
    S.log(s, "info", "Help article published", D.ARTICLE[id].name + ".");
    return true;
  };

  /* ---------- Open-weight releases ---------- */
  A.setOpenPolicy = function (s, pol) {
    var os = s.openSource, was = os.enabled;
    ["enabled", "tiers", "delay", "license", "safety", "capGap", "prompting", "identity"].forEach(function (k) { os[k] = U.deepCopy(pol[k]); });
    if (was && !os.enabled) {
      var n = os.pending.length;
      os.pending = [];
      S.log(s, "warn", "Open-weight releases stopped", "No future models will be published" + (n ? "; " + n + " scheduled release" + (n > 1 ? "s were" : " was") + " canceled" : "") + ". Weights already published stay public.");
    } else {
      S.log(s, "info", "Open-weight policy " + (os.enabled ? "active" : "saved"), "Tiers: " + Object.keys(os.tiers).filter(function (k) { return os.tiers[k]; }).join(", ") + "; delay " + os.delay + " days; " + D.LICENSE[os.license].name.toLowerCase() + " license.");
    }
    return true;
  };
  A.scheduleOpen = function (s, m, manual) {
    var os = s.openSource, day = Math.floor(s.hour / 24);
    if (os.pending.some(function (p) { return p.modelId === m.id; })) return false;
    var due = day + (manual ? 0 : os.delay) + Math.round(os.safety / 10);
    os.pending.push({ modelId: m.id, day: due, cfg: { license: os.license, safety: os.safety, prompting: os.prompting, identity: os.identity } });
    S.log(s, "info", "Open release scheduled", m.name + " weights will be published on " + U.dayToIso(due) + " (safety tuning takes " + Math.round(os.safety / 10) + " days).");
    return true;
  };
  A.openSourceModel = function (s, id) {
    var m = Sim.model(s, id);
    if (!Sim.osEligible(s, m)) return A.fail("Only released models at least " + s.openSource.capGap + " capability below your best model can be opened (see the policy's capability cap).");
    return A.scheduleOpen(s, m, true);
  };

  /* ---------- Classifiers and sampling ---------- */
  A.applyClassifiers = function (s, draft) {
    s.classifiers = U.deepCopy(draft);
    var off = Y.Legal.offCategories(s);
    if (off.length) S.log(s, "bad", "Classifiers switched off", off.map(function (c) { return c.name; }).join(", ") + " filtering is off. This breaks the AI Safety Act: expect a regulator ultimatum, and incidents in these categories count as gross negligence.");
    else S.log(s, "info", "Classifier settings changed", "New sensitivity settings are live.");
    return true;
  };
  A.applySampling = function (s, draft) {
    if (JSON.stringify(draft) !== JSON.stringify(s.sampling)) s.flags.samplingTuned = true;
    s.sampling = U.deepCopy(draft);
    S.log(s, "info", "Sampling settings changed", "New sampling parameters are live.");
    return true;
  };

  /* ---------- Models ---------- */
  A.trainableGpus = function (s) {
    return Math.max(0, Sim.onlineGpus(s) - Sim.maintenanceGpus(s) - 100);
  };
  A.startTraining = function (s, archId, tierId, gen, gpus, name) {
    var arch = D.ARCH[archId], tier = D.TIER[tierId];
    if (!arch || !tier) return false;
    if (arch.requires && !Sim.has(s, arch.requires)) return A.fail("Research " + D.RES[arch.requires].name + " first.");
    if (s.training) return A.fail("A training run is already in progress.");
    if (tier.ultra && !Sim.ultraCapable(s)) return A.fail("Ultra models need at least " + U.fmtInt(D.ULTRA.ownedGpus) + " GPUs in your own online data centers.");
    gen = String(gen || "").trim();
    if (!/^[0-9]+(\.[0-9]+)?$/.test(gen)) return A.fail("The generation must be a number such as 2 or 2.5.");
    var clash = s.models.filter(function (m) { return m.gen === gen && m.tier === tierId && m.status !== "retired"; })[0];
    if (clash) return A.fail("Generation " + gen + " already has a " + tier.label.toLowerCase() + " model (" + clash.name + ").");
    gpus = Math.round(gpus);
    if (!(gpus >= 100) || gpus > A.trainableGpus(s)) return A.fail("Choose between 100 and " + U.fmtInt(A.trainableGpus(s)) + " GPUs.");
    s.training = { arch: archId, tier: tierId, gen: gen, gpus: gpus, needed: Math.round(arch.gpuDays * tier.daysMult), progress: 0,
      name: name || Sim.modelBaseName(s, tierId, gen) };
    S.log(s, "info", "Training started", s.training.name + " (" + arch.name + ", " + tier.label.toLowerCase() + " tier, generation " + gen + ") on " + U.fmtInt(gpus) + " GPUs.");
    return true;
  };
  /* Suggested generation for a new run: the newest generation that still lacks this tier, else the next whole number. */
  A.suggestGen = function (s, tierId) {
    var gens = {};
    s.models.forEach(function (m) { if (m.status !== "retired") { gens[m.gen] = gens[m.gen] || {}; gens[m.gen][m.tier] = true; } });
    var list = Object.keys(gens).sort(function (a, b) { return Sim.genNum(b) - Sim.genNum(a); });
    if (list.length && !gens[list[0]][tierId]) return list[0];
    var top = list.length ? Sim.genNum(list[0]) : 0;
    return String(Math.floor(top) + 1);
  };
  A.setTrainingGpus = function (s, gpus) {
    if (!s.training) return false;
    var max = A.trainableGpus(s) + s.training.gpus;
    gpus = Math.round(gpus);
    if (!(gpus >= 100) || gpus > max) return A.fail("Choose between 100 and " + U.fmtInt(max) + " GPUs.");
    s.training.gpus = gpus;
    return true;
  };
  A.cancelTraining = function (s) {
    if (!s.training) return false;
    S.log(s, "warn", "Training canceled", s.training.name + " was canceled. The compute spent is lost.");
    s.training = null;
    return true;
  };
  A.release = function (s, id, switchPlans) {
    var m = Sim.model(s, id);
    if (!m || m.status !== "lab") return false;
    var chk = Y.World.releaseCheck(s, m);
    if (chk.block) return A.fail(chk.block);
    Y.World.onRelease(s, m);
    var day = Math.floor(s.hour / 24);
    m.status = "released"; m.releasedDay = day; m.earlyAccess = false;
    var lead = m.cap - s.frontier;
    s.hype += 0.1 + 0.03 * Math.max(0, lead);
    /* Coordinated launch: other tiers of the same generation released within 7 days. */
    var siblings = s.models.filter(function (x) { return x !== m && x.gen === m.gen && x.releasedDay !== null && day - x.releasedDay <= 7; }).length;
    if (siblings) {
      s.hype += 0.05 * siblings;
      S.log(s, "good", "Coordinated launch", "Generation " + m.gen + " now has " + (siblings + 1) + " tiers released within a week. Extra attention: hype +" + (0.05 * siblings).toFixed(2) + ".");
    }
    if (lead > 0) s.rep = Math.min(100, s.rep + 1 + lead * 0.2);
    if (switchPlans) {
      s.plans.forEach(function (p) {
        if (String(p.model).indexOf("tier:") === 0) return; /* tier references follow the newest model by themselves */
        var cur = Sim.planModel(s, p);
        if (!cur || cur.cap < m.cap) p.model = m.id;
      });
    }
    /* Plans that follow another tier keep serving that tier: say so, since customers compare what those plans serve. */
    var behind = s.plans.filter(function (p) { var pm = Sim.planModel(s, p); return p.price > 0 && pm && pm.cap < m.cap - 5 && String(p.model).indexOf("tier:") === 0; });
    S.log(s, "good", "Model released", m.name + " is live (capability " + m.cap.toFixed(1) + ", frontier " + s.frontier.toFixed(1) + ")." + (switchPlans ? " Plans with weaker models now use it." : "") +
      (behind.length ? " Paid plans that follow another tier still serve older models: " + behind.map(function (p) { return p.name + " (" + Sim.planModel(s, p).name + ", " + Sim.planModel(s, p).cap.toFixed(1) + ")"; }).join(", ") + ". Change their model in Plans and limits to offer " + m.name + "." : ""));
    Y.Feed.burst(s, "praise", lead > 0 ? 3 : 1);
    Y.World.rivalReact(s, "yourRelease", 0.6, { model: m.name });
    if (m.tier === "ultra") A.ultraReaction(s, m, "release");
    var os = s.openSource;
    if (os.enabled && os.tiers[m.tier]) {
      /* The capability cap is checked when the open release is published, against the best model at that time. */
      A.scheduleOpen(s, m, false);
    }
    return true;
  };
  /* Public reaction to an ultra-powerful model: depends on access mode and safety settings. */
  A.ultraReaction = function (s, m, why) {
    var g = s.classifiers.global, care = (g.cyber + g.weapons) / 2;
    var acc = Sim.ultraAccess(s), careful = care >= 60;
    var rep = 0, hype = 0;
    if (acc.id === "restricted") { rep = careful ? 2 : -1; hype = 0.2; }
    else if (acc.id === "trusted") { rep = careful ? 1 : -3; hype = 0.35; }
    else { rep = careful ? -1 : -6; hype = 0.6; }
    s.rep = U.clamp(s.rep + rep, 0, 100);
    s.hype += hype;
    var text = (why === "release" ? m.name + " is out under " : "Access to " + m.name + " widened to ") + acc.name.toLowerCase() + ". Commentators debate whether a model this capable should be " +
      (acc.id === "ga" ? "open to everyone" : "limited to selected organizations") + ". Cyber and weapons classifiers average " + care.toFixed(0) +
      (careful ? ", which reviewers call responsible" : ", which reviewers call too loose for a model this strong") +
      ". Reputation " + (rep >= 0 ? "+" : "") + rep + ", hype +" + hype.toFixed(2) + ". Users outside the access group post waitlist complaints; partners line up for access.";
    S.log(s, rep >= 0 ? "good" : "bad", "Public debate over " + m.name, text);
    if (Y.UI && Y.UI.crisis) Y.UI.crisis("Public debate over " + m.name, text);
    Y.Feed.burst(s, "access", 3);
  };
  A.setUltraAccess = function (s, mode) {
    var old = s.ultra.access;
    if (old === mode) return A.fail("That access mode is already active.");
    s.ultra.access = mode;
    var order = { restricted: 0, trusted: 1, ga: 2 };
    var m = s.models.filter(function (x) { return x.tier === "ultra" && Sim.servable(x); })[0];
    S.log(s, "info", "Ultra access changed", "Ultra access is now " + Sim.ultraAccess(s).name.toLowerCase() + ".");
    if (m && order[mode] > order[old]) A.ultraReaction(s, m, "widen");
    if (m && order[mode] < order[old]) {
      D.SECTORS.forEach(function (sec) { if (!Sim.ultraAllowed(s, sec.id)) shock(s, sec.id, "access", Sim.sectorUsers(s, sec.id) * 0.002); });
    }
    return true;
  };
  A.acceptDeal = function (s, deal) {
    var plan = Sim.entryPlan(s, deal.sector);
    if (!plan) return A.fail("You have no plan offered to that sector.");
    s.users[deal.sector][plan.id] = (s.users[deal.sector][plan.id] || 0) + deal.n;
    S.log(s, "good", "Deal signed", "Signed " + deal.label + ": +" + deal.n + " " + D.SECTOR[deal.sector].unit + " on " + plan.name + ".");
    return true;
  };
  A.answerProbe = function (s, transparent) {
    if (transparent) {
      var good = Sim.has(s, "co2");
      s.rep = U.clamp(s.rep + (good ? 2 : -1), 0, 100);
      S.log(s, good ? "good" : "warn", "Interview on usage limits", good ? "You point to the published limits page. The article is fair. Reputation +2." : "You explain the limits, but there is no public page to point to. Reputation -1.");
    } else {
      s.rep = Math.max(0, s.rep - 3);
      S.log(s, "bad", "No comment", "\"The company declined to comment on its usage limits.\" Reputation -3.");
      Y.Feed.burst(s, "limits", 3);
    }
    return true;
  };
  A.answerEval = function (s, accept) {
    s.ultra.pendingEval = false;
    if (accept) {
      s.ultra.evalUntil = s.hour + D.ULTRA.evalDays * 24;
      s.ultra.govBoostDays = 20;
      s.rep = Math.min(100, s.rep + 3);
      S.log(s, "good", "Government evaluation accepted", U.fmtInt(D.ULTRA.evalGpus) + " GPUs go to a safety evaluation for " + D.ULTRA.evalDays + " days. Reputation +3; education, health and government signups rise for 20 days.");
    } else {
      var fine = 5e6;
      s.money -= fine;
      s.rep = Math.max(0, s.rep - 2);
      S.log(s, "bad", "Government evaluation declined", "Regulators note the refusal. Compliance costs " + U.fmtMoney(fine) + ", reputation -2.");
    }
    return true;
  };
  A.deprecate = function (s, id) {
    var m = Sim.model(s, id);
    if (!m || m.status !== "released") return false;
    m.status = "deprecated"; m.deprecatedDay = Math.floor(s.hour / 24);
    s.plans.forEach(function (p) {
      if (Sim.planModel(s, p) !== m) return;
      var u = planUsers(s, p.id);
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "deprecation", u[sec.id] * 0.001 * Sim.effects(s).depC); });
    });
    S.log(s, "info", "Model deprecated", m.name + " will be retired. Announcing early (14+ days) halves the complaints at retirement.");
    return true;
  };
  A.retire = function (s, id) {
    var m = Sim.model(s, id);
    if (!m || (m.status !== "deprecated" && m.status !== "released")) return false;
    var others = s.models.filter(function (x) { return x.id !== id && Sim.servable(x); });
    if (!others.length) return A.fail("Release another model before retiring the last one.");
    var e = Sim.effects(s), day = Math.floor(s.hour / 24);
    var notice = m.status === "deprecated" ? (day - m.deprecatedDay >= 14 ? 0.4 : 1) : 1.5;
    var best = others.sort(function (a, b) { return b.cap - a.cap; })[0];
    var served = s.plans.filter(function (p) { return Sim.planModel(s, p) === m; });
    m.status = "retired";
    served.forEach(function (p) {
      var u = planUsers(s, p.id);
      /* Users on a tier reference move to the previous model of the same tier, which hurts less. */
      var soft = String(p.model).indexOf("tier:") === 0 && Sim.resolveModel(s, p.model) ? 0.6 : 1;
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "deprecation", u[sec.id] * 0.01 * e.depC * notice * soft); });
      if (!Sim.servable(Sim.resolveModel(s, p.model))) p.model = best.id;
    });
    s.plans.forEach(function (p) {
      if (p.downgradeModel && !Sim.servable(Sim.resolveModel(s, p.downgradeModel))) { p.downgradeModel = null; if (p.onLimit === "downgrade") p.onLimit = "block"; }
    });
    s.flags.lastRetired = m.name;
    S.log(s, "warn", "Model retired", m.name + " is retired." + (served.length ? " Plans that served it moved to a remaining model." : ""));
    return true;
  };
  /* Generation-wide actions: one action for the whole group. */
  A.deprecateGen = function (s, gen) {
    var list = s.models.filter(function (m) { return m.gen === gen && m.status === "released"; });
    if (!list.length) return A.fail("Nothing to deprecate in generation " + gen + ".");
    list.forEach(function (m) { A.deprecate(s, m.id); });
    return true;
  };
  A.retireGen = function (s, gen) {
    var list = s.models.filter(function (m) { return m.gen === gen && Sim.servable(m); });
    if (!list.length) return A.fail("Nothing to retire in generation " + gen + ".");
    var rest = s.models.filter(function (m) { return m.gen !== gen && Sim.servable(m); });
    if (!rest.length) return A.fail("Release a model from another generation before retiring this one.");
    list.forEach(function (m) { A.retire(s, m.id); });
    return true;
  };
  A.renameTier = function (s, tierId, name) {
    name = String(name || "").trim().slice(0, 20);
    if (!name) return false;
    var old = Sim.tierName(s, tierId);
    s.tierNames[tierId] = name;
    s.models.forEach(function (m) {
      if (m.tier === tierId && m.name === old + " " + m.gen) m.name = name + " " + m.gen;
    });
    return true;
  };
  A.setWeights = function (s, weights) {
    var e = Sim.effects(s);
    Object.keys(weights).forEach(function (id) {
      var m = Sim.model(s, id), w = weights[id];
      if (!m || !(w > 0)) return;
      if (w > m.limitWeight * 1.02) {
        var pct = (w - m.limitWeight) / m.limitWeight;
        s.plans.forEach(function (p) {
          if (Sim.planModel(s, p) !== m) return;
          var u = planUsers(s, p.id);
          D.SECTORS.forEach(function (sec) { shock(s, sec.id, "pricing", u[sec.id] * 0.01 * pct * e.priceC); });
        });
      }
      m.limitWeight = w;
    });
    S.log(s, "info", "Model limit weights changed", "Token limits now count model usage with the new weights.");
    return true;
  };
  A.configureModel = function (s, id, cfg) {
    var m = Sim.model(s, id);
    if (!m || m.status === "retired") return false;
    var old = m.config || D.DEFAULT_CONFIG();
    m.config = U.deepCopy(cfg);
    /* A visibly stricter or shallower model is noticed by its users. */
    var oldR = D.REASONING.map(function (r) { return r.id; }).indexOf(old.reasoning);
    var newR = D.REASONING.map(function (r) { return r.id; }).indexOf(cfg.reasoning);
    var drop = Math.max(0, oldR - newR) * 0.0015 + Math.max(0, cfg.strictness - old.strictness) / 100 * 0.004;
    if (drop > 0 && Sim.servable(m)) {
      s.plans.forEach(function (p) {
        if (Sim.planModel(s, p) !== m) return;
        var u = planUsers(s, p.id);
        D.SECTORS.forEach(function (sec) { shock(s, sec.id, "quality", u[sec.id] * drop); });
      });
    }
    S.log(s, "info", "Model configured", m.name + ": reasoning " + D.REASONING_BY[cfg.reasoning].name.toLowerCase() + ", strictness " + cfg.strictness + ", breadth " + cfg.breadth + ", edge-case coverage " + cfg.edge + ".");
    return true;
  };
  A.toggleEarly = function (s, id) {
    var m = Sim.model(s, id);
    if (!m || m.status !== "lab") return false;
    m.earlyAccess = !m.earlyAccess;
    S.log(s, "info", "Early access " + (m.earlyAccess ? "granted" : "withdrawn"), m.name + (m.earlyAccess ? " is available to partner organizations." : " is no longer available to partners."));
    return true;
  };

  /* ---------- Infrastructure and finance ---------- */
  A.buildDC = function (s, regionId, sizeId) {
    var r = D.REGION[regionId], sz = D.DC_SIZES.filter(function (x) { return x.id === sizeId; })[0];
    if (!r || !sz) return false;
    var Wd = Y.World, cost = Wd.buildCost(s, sz), lead = Wd.buildDays(s, regionId, sz), until = Wd.blocked(s, regionId);
    if (until) return A.fail("Export rules stop GPU deliveries to " + r.name + " until " + U.dayToIso(until) + ".");
    if (s.money < cost) return A.fail("Not enough cash.");
    var mw = sz.gpus * D.KW_PER_GPU / 1000;
    if (Sim.regionPower(s, regionId) + mw > r.gridMW) return A.fail("The grid in " + r.name + " cannot supply another " + mw.toFixed(1) + " MW.");
    s.money -= cost;
    var n = s.dcs.length + 1;
    s.dcs.push({ id: "dc" + n + "-" + Math.random().toString(36).slice(2, 5), name: r.name + " " + sz.name.toLowerCase() + " #" + n, region: regionId, gpus: sz.gpus, gen: Wd.gen(s), status: "building", hoursLeft: lead.days * 24 });
    S.log(s, "info", "Construction started", "A " + sz.name.toLowerCase() + " data center in " + r.name + " (" + U.fmtInt(sz.gpus) + " GPUs of generation " + Wd.gen(s) + ", " + mw.toFixed(1) + " MW) will be ready in " + lead.days + " days" + (lead.queue ? ", including a wait for the grid connection" : "") + ".");
    return true;
  };
  A.rent = function (s, type, gpus, autoRenew) {
    var t = D.RENTAL[type];
    gpus = Math.round(gpus / 100) * 100;
    if (!t || !(gpus >= 100)) return A.fail("Rent at least 100 GPUs.");
    var day = Math.floor(s.hour / 24);
    var gen = Y.World.gen(s);
    s.rentals.push({ id: U.uid("rent"), type: type, gpus: gpus, gen: gen, startDay: day, endDay: t.days ? day + t.days : null, autoRenew: !!autoRenew && t.days > 0 });
    S.log(s, "info", "GPUs rented", U.fmtInt(gpus) + " GPUs, " + t.name.toLowerCase() + ", €" + Y.World.rentPrice(s, type, gen).toFixed(2) + " per GPU-hour" + (t.days ? " until " + U.dayToIso(day + t.days) : "") + ".");
    return true;
  };
  A.releaseRental = function (s, id, gpus) {
    var r = s.rentals.filter(function (x) { return x.id === id; })[0];
    if (!r) return false;
    if (r.endDay !== null) return A.fail("Reserved contracts run until " + U.dayToIso(r.endDay) + ". Switch off auto-renew to let it end.");
    gpus = Math.min(r.gpus, Math.round((gpus || r.gpus) / 100) * 100);
    var minNeed = (s.training ? s.training.gpus : 0) + Sim.maintenanceGpus(s);
    if (Sim.onlineGpus(s) - gpus < minNeed) return A.fail("Those GPUs are in use by training and model hosting.");
    r.gpus -= gpus;
    if (r.gpus <= 0) s.rentals = s.rentals.filter(function (x) { return x !== r; });
    S.log(s, "info", "GPUs released", U.fmtInt(gpus) + " " + D.RENTAL[r.type].name.toLowerCase() + " GPUs released.");
    return true;
  };
  A.toggleRenew = function (s, id) {
    var r = s.rentals.filter(function (x) { return x.id === id; })[0];
    if (!r || r.endDay === null) return false;
    r.autoRenew = !r.autoRenew;
    return true;
  };
  A.applyStaffPreset = function (s, presetId) {
    var p = D.STAFF_PRESETS.filter(function (x) { return x.id === presetId; })[0];
    var k = Sim.totalUsers(s) / 1000;
    var out = {};
    Object.keys(p.per).forEach(function (role) { out[role] = Math.round(p.per[role][0] + k / p.per[role][1]); });
    return out;
  };
  A.fundingOffer = function (s) {
    var day = Math.floor(s.hour / 24);
    var h = s.history.slice(-7), rev = 0;
    h.forEach(function (x) { rev += x.revenue; });
    rev = h.length ? rev / h.length : 0;
    var amount = Math.max(20e6, 60 * rev) * U.clamp(s.rep / 60, 0.3, 1.5);
    amount = Math.round(amount / 1e6) * 1e6;
    var pre = Y.World.valuation(s), b = Y.World.init(s).board;
    return { available: day - s.flags.lastFunding >= 45, amount: amount, daysLeft: Math.max(0, 45 - (day - s.flags.lastFunding)),
      valuation: pre, dilution: amount / (pre + amount), down: b.lastPost > 0 && pre < b.lastPost };
  };
  A.raiseFunding = function (s) {
    var o = A.fundingOffer(s);
    if (!o.available) return A.fail("Investors want to wait another " + o.daysLeft + " days.");
    s.money += o.amount;
    s.flags.lastFunding = Math.floor(s.hour / 24);
    var r = Y.World.onRaise(s, o.amount), b = s.world.board;
    S.log(s, "good", "Funding round closed", "Raised " + U.fmtMoney(o.amount) + " at a valuation of " + U.fmtMoney(r.pre) + ", giving up " + U.fmtPct(r.dilution, 1) +
      ". The founders now hold " + U.fmtPct(b.founder, 1) + ". Board target: " + Y.World.targetText(b.target) + " The next round is possible in 45 days.");
    return true;
  };

  /* ---------- Staff and research ---------- */
  A.applyStaff = function (s, draft, offer) {
    return Y.Hiring.apply(s, draft, offer);
  };
  A.researchState = function (s, id) {
    if (Sim.has(s, id)) return "done";
    if (s.research.active === id) return "active";
    var r = D.RES[id];
    for (var i = 0; i < r.req.length; i++) if (!Sim.has(s, r.req[i])) return "locked";
    return "available";
  };
  /* Publishing a finished project: goodwill and recruiting, while rivals learn from model and efficiency papers. */
  A.PUBLISH = {
    sc: { rep: 2, frontier: 0, note: "Safety work earns goodwill and costs no edge." },
    mc: { rep: 1.5, frontier: 0.3, note: "Rivals learn from it." },
    cl: { rep: 1.5, frontier: 0, note: "Other services copy the idea, users like it." },
    ap: { rep: 1, frontier: 0.2, note: "Rivals learn from it." },
    ef: { rep: 1, frontier: 0.3, note: "Rivals get cheaper too." }
  };
  A.publishResearch = function (s, id) {
    if (!Sim.has(s, id)) return A.fail("Finish the project before publishing it.");
    if (s.research.published.indexOf(id) >= 0) return A.fail("Already published.");
    var r = D.RES[id], fx = A.PUBLISH[r.track] || A.PUBLISH.ap;
    s.research.published.push(id);
    s.rep = Math.min(100, s.rep + fx.rep);
    s.hype += 0.03;
    s.frontier += fx.frontier;
    S.log(s, "good", "Paper published: " + r.name, "Reputation +" + fx.rep + (fx.frontier ? ", market frontier +" + fx.frontier + " as rivals learn from it" : "") + ". Each published paper also adds 2% research output through recruiting, up to 20%.");
    Y.Feed.burst(s, "praise", 1);
    return true;
  };
  A.setBrand = function (s, family, archNames, tierNames) {
    var oldNames = {};
    s.models.forEach(function (m) { oldNames[m.id] = Sim.modelBaseName(s, m.tier, m.gen); });
    s.brand.family = String(family || "").trim().slice(0, 24);
    Object.keys(archNames).forEach(function (k) { var v = String(archNames[k] || "").trim().slice(0, 30); if (v && v !== D.ARCH[k].name) s.brand.archNames[k] = v; else delete s.brand.archNames[k]; });
    Object.keys(tierNames).forEach(function (k) { var v = String(tierNames[k] || "").trim().slice(0, 20); if (v) s.tierNames[k] = v; });
    s.models.forEach(function (m) { if (m.name === oldNames[m.id]) m.name = Sim.modelBaseName(s, m.tier, m.gen); });
    return true;
  };
  A.startResearch = function (s, id) {
    if (A.researchState(s, id) !== "available") return A.fail("That project cannot start now.");
    s.research.active = id;
    S.log(s, "info", "Research started", D.RES[id].name + ".");
    return true;
  };
})();
