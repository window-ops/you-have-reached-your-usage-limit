/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Simulation: one tick = one in-game hour. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State;
  var Sim = (Y.Sim = {});

  /* ---------- Research effects ---------- */
  Sim.has = function (s, id) { return s.research.done.indexOf(id) >= 0; };
  Sim.effects = function (s) {
    var h = function (id) { return Sim.has(s, id); };
    var e = {
      limitC: 1, refC: 1, outC: 1, depC: 1, qualC: 1, priceC: 1,
      fp: 1, miss: 1, cost: 1, power: 1, limitMult: 1, sigma: 1, peakAmp: 1, tokenMult: 1,
      capPenalty: 0, viralMult: 1, repPerDay: 0,
      advisorExact: h("cl6"), downgrade: h("cl2"), autoTemp: h("ap1"), autoNucleus: h("ap2"),
      profiles: h("ap3"), sectorTuned: h("sc6"), appeal: h("sc4"), elastic: h("ef6")
    };
    if (h("ap4")) { e.tokenMult *= 0.92; e.qualC *= 0.8; }
    if (h("cl1")) e.limitC *= 0.85;
    if (h("cl3")) { e.limitMult *= 1.2; e.cost *= 0.95; }
    if (h("cl4")) { e.sigma *= 0.85; e.limitC *= 0.85; }
    if (h("cl5")) e.peakAmp *= 0.85;
    if (h("cl6")) e.limitC *= 0.8;
    if (h("sc1")) e.fp *= 0.7;
    if (h("sc2")) e.refC *= 0.75;
    if (h("sc3")) { e.fp *= 0.65; e.miss *= 0.8; }
    if (h("sc4")) e.refC *= 0.8;
    if (h("sc5")) e.refC *= 0.6;
    if (h("ef1")) e.cost *= 0.85;
    if (h("ef2")) e.cost *= 0.85;
    if (h("ef3")) { e.cost *= 0.8; e.capPenalty += 1; }
    if (h("ef5")) e.power *= 0.8;
    if (h("co1")) e.limitC *= 0.85;
    if (h("co2")) { e.limitC *= 0.85; e.priceC *= 0.7; }
    if (h("co3")) e.outC *= 0.7;
    if (h("co4")) e.depC *= 0.5;
    if (h("co5")) { e.repPerDay += 0.3; e.viralMult *= 0.6; }
    e.osC = 1; e.cliffC = 1; e.ticketMult = 1;
    (s.articles || []).forEach(function (id) {
      var a = D.ARTICLE[id];
      if (!a) return;
      Object.keys(a.fx).forEach(function (k) { e[k] = (e[k] === undefined ? 1 : e[k]) * a.fx[k]; });
      e.ticketMult *= 0.98;
    });
    return e;
  };

  /* ---------- Helpers ---------- */
  Sim.model = function (s, id) {
    for (var i = 0; i < s.models.length; i++) if (s.models[i].id === id) return s.models[i];
    return null;
  };
  Sim.genNum = function (g) { var n = parseFloat(g); return isFinite(n) ? n : 0; };
  Sim.tierName = function (s, tierId) { return (s.tierNames && s.tierNames[tierId]) || D.TIER[tierId].defaultName; };
  /* Branding: an optional family name before every model name, and custom architecture names. */
  Sim.archName = function (s, archId) { return (s.brand && s.brand.archNames[archId]) || D.ARCH[archId].name; };
  Sim.modelBaseName = function (s, tierId, gen) {
    var fam = s.brand && s.brand.family ? s.brand.family + " " : "";
    return fam + Sim.tierName(s, tierId) + " " + gen;
  };
  /* Published papers help recruiting: +2% research output each, up to +20%. */
  Sim.researchRate = function (s) { return s.staff.research * (1 + Math.min(0.2, 0.02 * (s.research.published || []).length)); };
  /* A model reference is a model id or "tier:<id>", meaning the newest servable model of that tier. */
  Sim.resolveModel = function (s, ref) {
    if (!ref) return null;
    if (String(ref).indexOf("tier:") === 0) {
      var t = ref.slice(5), best = null;
      s.models.forEach(function (m) {
        if (m.tier !== t || !Sim.servable(m)) return;
        if (!best || Sim.genNum(m.gen) > Sim.genNum(best.gen) || (Sim.genNum(m.gen) === Sim.genNum(best.gen) && m.cap > best.cap)) best = m;
      });
      return best;
    }
    return Sim.model(s, ref);
  };
  Sim.refName = function (s, ref) {
    if (ref && String(ref).indexOf("tier:") === 0) {
      var m = Sim.resolveModel(s, ref);
      return "Latest " + Sim.tierName(s, ref.slice(5)) + (m ? " (" + m.name + ")" : " (none released)");
    }
    var x = Sim.model(s, ref);
    return x ? x.name : "none";
  };
  /* ---------- Ultra tier ---------- */
  Sim.ultraCapable = function (s) { return Sim.ownedGpus(s) >= D.ULTRA.ownedGpus; };
  Sim.ultraAccess = function (s) { return D.ULTRA.access.filter(function (a) { return a.id === s.ultra.access; })[0] || D.ULTRA.access[0]; };
  Sim.ultraAllowed = function (s, sectorId) { return Sim.ultraAccess(s).sectors.indexOf(sectorId) >= 0; };
  Sim.hasUltra = function (s) { return s.models.some(function (m) { return m.tier === "ultra" && (Sim.servable(m) || (m.status === "lab" && m.earlyAccess)); }); };
  Sim.bestNonUltra = function (s) {
    var best = null;
    s.models.forEach(function (m) { if (Sim.servable(m) && m.tier !== "ultra" && (!best || m.cap > best.cap)) best = m; });
    return best;
  };
  /* ---------- Per-model configuration effects ---------- */
  Sim.cfg = function (model, sectorId) {
    var c = (model && model.config) || D.DEFAULT_CONFIG();
    var r = D.REASONING_BY[c.reasoning] || D.REASONING_BY.medium;
    var reasoningArch = model && model.arch === "reasoning" ? 1.5 : 1;
    var st = c.strictness / 100, br = c.breadth / 100, ed = c.edge / 100;
    var tokens = r.tokens * (1 + 0.1 * br) * (1 + 0.08 * ed);
    var cap = r.cap * reasoningArch + 2 * br - 1;
    var limitC = 1, qualC = 1 - 0.2 * ed;
    D.METADATA.forEach(function (m) {
      if (!c.metadata[m.id]) return;
      tokens *= 1 + m.tokens;
      if (m.id === "date") cap += 0.5;
      if (m.id === "usage") limitC *= 0.92;
      if (m.id === "locale" && (sectorId === "consumer" || sectorId === "mixed" || sectorId === "regulated")) cap += 1;
      if (m.id === "history") { cap += 1; qualC *= 0.9; }
    });
    return {
      tokens: tokens, cap: cap, limitC: limitC, qualC: qualC,
      fp: function (catId) { return (0.7 + 0.6 * st) * (1 - 0.25 * ed) * (c.exceptions[catId] ? 0.7 : 1); },
      miss: function (catId) { return (1.3 - 0.6 * st) * (c.exceptions[catId] ? 1.25 : 1); }
    };
  };
  Sim.servable = function (m) { return m && (m.status === "released" || m.status === "deprecated"); };
  Sim.bestReleased = function (s) {
    var best = null;
    s.models.forEach(function (m) { if (Sim.servable(m) && (!best || m.cap > best.cap)) best = m; });
    return best;
  };
  Sim.planModel = function (s, plan) {
    var m = Sim.resolveModel(s, plan.model);
    return Sim.servable(m) ? m : Sim.bestReleased(s);
  };
  Sim.plan = function (s, id) {
    for (var i = 0; i < s.plans.length; i++) if (s.plans[i].id === id) return s.plans[i];
    return null;
  };
  Sim.plansFor = function (s, sectorId) {
    return s.plans.filter(function (p) { return p.sectors.indexOf(sectorId) >= 0; })
      .sort(function (a, b) { return Sim.priceRank(a, sectorId) - Sim.priceRank(b, sectorId); });
  };
  /* Monthly cost estimate for ordering plans: API plans are priced per million tokens. */
  Sim.priceRank = function (p, sectorId) {
    if (p.type === "api") return p.price * D.SECTOR[sectorId].tokensPerDay * 30 / 1e6;
    return p.price;
  };
  Sim.entryPlan = function (s, sectorId) { return Sim.plansFor(s, sectorId)[0] || null; };
  Sim.sectorUsers = function (s, sectorId) {
    var t = 0, u = s.users[sectorId];
    for (var k in u) t += u[k];
    return t;
  };
  Sim.totalUsers = function (s) {
    var t = 0;
    D.SECTORS.forEach(function (sec) { t += Sim.sectorUsers(s, sec.id); });
    return t;
  };
  /* Demand per user changes over time: slow usage creep plus temporary trends. */
  Sim.demandMult = function (s, sectorId) {
    var d = s.dyn, m = (d.creep[sectorId] || 1) * ((d.noise && d.noise[sectorId]) || 1);
    d.trends.forEach(function (t) { if (t.sectors.indexOf(sectorId) >= 0) m *= t.demand; });
    return m;
  };
  Sim.signupTrend = function (s, sectorId) {
    var m = 1, day = Math.floor(s.hour / 24);
    s.dyn.trends.forEach(function (t) { if (t.sectors.indexOf(sectorId) >= 0 && t.signups) m *= t.signups; });
    s.schedules.forEach(function (sc) {
      if (sc.ended || day < sc.start || day > sc.end || sc.mult <= 1) return;
      var hits = s.plans.some(function (p) { return p.sectors.indexOf(sectorId) >= 0 && (sc.plans === "all" || sc.plans.indexOf(p.id) >= 0); });
      if (hits) m *= 1 + 0.15 * (sc.mult - 1) * (sc.hours === "offpeak" ? 0.5 : 1);
    });
    if (sectorId === "coding" || sectorId === "api") m *= s.openSource.adopt || 1;
    return m;
  };
  /* Forgiving start (a rule): for the first 30 days random events are half as frequent and incidents cost half. */
  Sim.soft = function (s) { return s.rules && s.rules.forgiving && Math.floor(s.hour / 24) < 30 ? 0.5 : 1; };
  Sim.eventFreq = function (s) { return (D.EVENT_FREQ[s.rules.events] || 1) * Sim.soft(s); };
  /* A last warning with a few days' notice before a game over. Each one is shown once until its cause clears. */
  Sim.lastWarning = function (s, key, title, text) {
    var w = s.flags.warned || (s.flags.warned = {});
    if (w[key]) return;
    w[key] = true;
    Sim.crisisEvent(s, "Last warning: " + title, text);
  };
  Sim.clearWarning = function (s, key) { if (s.flags.warned) delete s.flags.warned[key]; };
  Sim.dayFactor = function (sector, dow) {
    var wd = 7 / (5 + 2 * sector.weekendFactor);
    return dow >= 5 ? sector.weekendFactor * wd : wd;
  };
  Sim.act = function (sector, h, e) { return 1 + (sector.activity[(h + 24) % 24] - 1) * e.peakAmp; };

  Sim.dcUp = function (s, d) { return d.status === "online" && !(s.dyn && s.dyn.dcOutage[d.id] > 0); };
  Sim.onlineGpus = function (s) {
    var g = s.dyn && s.dyn.rentOutage > 0 ? 0 : Sim.rentedGpus(s, true);
    s.dcs.forEach(function (d) { if (Sim.dcUp(s, d)) g += d.gpus; });
    return g;
  };
  /* Rented GPUs; spot contracts can be preempted for a few hours. */
  Sim.rentedGpus = function (s, availableOnly) {
    var g = 0;
    (s.rentals || []).forEach(function (r) {
      if (availableOnly && r.type === "spot" && s.dyn && s.dyn.spotOut > 0) return;
      g += r.gpus;
    });
    return g;
  };
  Sim.rentalHourly = function (s, r) {
    var t = D.RENTAL[r.type];
    return r.gpus * Y.World.rentPrice(s, r.type, r.gen || 1);
  };
  Sim.ownedGpus = function (s) {
    var g = 0;
    s.dcs.forEach(function (d) { if (d.status === "online") g += d.gpus; });
    return g;
  };
  Sim.maintenanceGpus = function (s) {
    var n = 0;
    s.models.forEach(function (m) { if (Sim.servable(m) || (m.status === "lab" && m.earlyAccess)) n += m.tier === "ultra" ? D.ULTRA.reserveMult : 1; });
    return n * Math.max(50, Math.round(Sim.onlineGpus(s) * 0.015));
  };
  Sim.engBonus = function (s) { return 1 + Math.min(0.15, s.staff.eng * 0.001); };
  Sim.servingCapacity = function (s) {
    var tr = s.training ? s.training.gpus : 0;
    var ev = s.ultra && s.ultra.evalUntil > s.hour ? D.ULTRA.evalGpus : 0;
    return Math.max(0, (Sim.onlineGpus(s) - tr - ev - Sim.maintenanceGpus(s)) * Sim.engBonus(s) * Y.World.avgPerf(s));
  };
  Sim.regionPower = function (s, regionId) {
    var mw = 0;
    s.dcs.forEach(function (d) { if (d.region === regionId) mw += d.gpus * D.KW_PER_GPU / 1000; });
    return mw;
  };

  /* Sampling quality penalty for a sector (0 = ideal). */
  Sim.samplingPenalty = function (s, sectorId, e) {
    var sp = s.sampling[sectorId], id = D.SECTOR[sectorId].ideal, p = 0;
    if (!(sp.autoTemp && e.autoTemp)) p += Math.abs(sp.temp - id.temp) * 1.2;
    if (!(sp.autoNucleus && e.autoNucleus)) p += Math.abs(sp.topP - id.topP) * 2 + Math.abs(sp.topK - id.topK) / 100;
    return p;
  };
  Sim.samplingBonus = function (s, sectorId, e) {
    var sp = s.sampling[sectorId];
    return (e.profiles && sp.autoTemp && sp.autoNucleus && e.autoTemp && e.autoNucleus) ? 3 : 0;
  };
  /* Effective capability of a model as seen by a sector. */
  Sim.effCap = function (s, model, sectorId, e) {
    if (!model) return 0;
    var cap = model.cap + (D.SECTOR[sectorId].archBonus[model.arch] || 0);
    if (D.SECTOR[sectorId].earlyAccess) {
      s.models.forEach(function (m) {
        if (m.status === "lab" && m.earlyAccess) cap = Math.max(cap, m.cap + (D.SECTOR[sectorId].archBonus[m.arch] || 0));
      });
    }
    return cap + Sim.cfg(model, sectorId).cap + Sim.samplingBonus(s, sectorId, e) - Sim.samplingPenalty(s, sectorId, e) * 3 - e.capPenalty;
  };
  Sim.bestCapFor = function (s, sectorId, e) {
    var best = 0;
    Sim.plansFor(s, sectorId).forEach(function (p) { best = Math.max(best, Sim.effCap(s, Sim.planModel(s, p), sectorId, e)); });
    return best;
  };

  /* Limit multipliers from peak hours and date schedules. */
  Sim.inPeak = function (plan, h, dow) {
    var pk = plan.peak;
    if (!pk || !pk.enabled) return false;
    if (pk.weekdaysOnly && dow >= 5) return false;
    if (pk.start === pk.end) return true;
    return pk.start < pk.end ? (h >= pk.start && h < pk.end) : (h >= pk.start || h < pk.end);
  };
  /* Promotions: limit multipliers on dates, optionally off-peak only and for some windows only. */
  Sim.OFFPEAK = function (h, dow) { return dow >= 5 || h < 8 || h >= 14; };
  Sim.promoActive = function (sc, plan, day, h, dow) {
    if (sc.ended || day < sc.start || day > sc.end) return false;
    if (sc.plans !== "all" && sc.plans.indexOf(plan.id) < 0) return false;
    if (sc.hours === "offpeak" && h !== undefined && !Sim.OFFPEAK(h, dow)) return false;
    return true;
  };
  Sim.promoMult = function (s, plan, day, h, dow, key) {
    var m = 1;
    s.schedules.forEach(function (sc) {
      var keys = (D.PROMO_WINDOWS.filter(function (w) { return w.id === (sc.windows || "all"); })[0] || D.PROMO_WINDOWS[0]).keys;
      if (keys.indexOf(key) >= 0 && Sim.promoActive(sc, plan, day, h, dow)) m *= sc.mult;
    });
    return m;
  };
  /* Extra usage (paid overage): priced like the API or at a separate price, and promotions can discount it. */
  /* People who pay more use more: users on pricier subscriptions are heavier users than free ones. */
  Sim.planIntensity = function (plan, sector) {
    if (plan.type === "api" || !(plan.price > 0) || sector.unit === "orgs") return 1;
    return Math.pow(1 + 3 * plan.price / sector.priceRef, D.INTENSITY_EXP);
  };
  Sim.apiPrice = function (s) {
    var p = s.plans.filter(function (x) { return x.type === "api"; }).sort(function (a, b) { return a.price - b.price; })[0];
    return p ? p.price : 6;
  };
  Sim.extraPriceMult = function (s, plan, day) {
    var m = 1;
    s.schedules.forEach(function (sc) {
      if (sc.extraMult && sc.extraMult !== 1 && !sc.ended && day >= sc.start && day <= sc.end && (sc.plans === "all" || sc.plans.indexOf(plan.id) >= 0)) m *= sc.extraMult;
    });
    return m;
  };
  Sim.extraPrice = function (s, plan, day) {
    var base = plan.overageMode === "api" ? Sim.apiPrice(s) : plan.overagePrice;
    return base * Sim.extraPriceMult(s, plan, day === undefined ? Math.floor(s.hour / 24) : day);
  };

  /* ---------- Usage allowance, marketing claims and customer protection ---------- */
  /* Allowance in weighted tokens per hour: the tightest window, spread over its length. Infinity means no limit. */
  Sim.usageScore = function (s, plan) {
    if (plan.type === "api") return Infinity;
    var l = plan.limits, m = Sim.planModel(s, plan), w = (m && m.limitWeight) || 1, tpm = 1500, sc = Infinity;
    if (plan.type === "flat") return l.month ? l.month / 720 / w : Infinity;
    if (l.t5) sc = Math.min(sc, l.t5 / 5 / w);
    if (l.m5) sc = Math.min(sc, l.m5 * tpm / 5);
    if (l.day) sc = Math.min(sc, l.day / 24 / w);
    if (l.week) sc = Math.min(sc, l.week / 168 / w);
    if (l.month) sc = Math.min(sc, l.month / 720 / w);
    return sc;
  };
  /* Grace period after a quick start: no complaints at first, then a one-day ramp. */
  Sim.graceFactor = function (s) {
    var g = (s.flags && s.flags.graceHours) || 0;
    if (!g || s.hour >= g + 24) return 1;
    return s.hour < g ? 0 : (s.hour - g) / 24;
  };
  /* A multiplier written in a plan name, such as "Max 5x" or "Pro ×20". */
  Sim.nameMult = function (name) {
    var m = String(name || "").match(/(\d+(?:\.\d+)?)\s*[x×]\b|[x×]\s*(\d+(?:\.\d+)?)/i);
    return m ? parseFloat(m[1] || m[2]) : null;
  };
  Sim.keywordRank = function (name) {
    var r = -1;
    D.KEYWORDS.forEach(function (k) { if (k.re.test(name)) r = Math.max(r, k.rank); });
    return r;
  };
  /* What a plan promises: an explicit claim, a multiplier in its name ("Max 5x"), "unlimited", or a keyword rank. */
  Sim.claimIssues = function (s, plan, plans) {
    plans = plans || s.plans;
    var out = [], score = Sim.usageScore(s, plan);
    if (plan.type === "api") return out;
    var find = function (id) { return plans.filter(function (p) { return p.id === id; })[0]; };
    var lowerPaid = plans.filter(function (p) {
      return p !== plan && p.type !== "api" && p.price > 0 && p.price < plan.price && p.sectors.some(function (x) { return plan.sectors.indexOf(x) >= 0; });
    }).sort(function (a, b) { return b.price - a.price; })[0] || plans.filter(function (p) {
      return p !== plan && p.type !== "api" && p.price === 0 && plan.price > 0 && p.sectors.some(function (x) { return plan.sectors.indexOf(x) >= 0; });
    })[0];
    var claim = plan.claim && plan.claim.ref && plan.claim.mult ? { ref: find(plan.claim.ref), mult: plan.claim.mult, from: "claim" } : null;
    var nm = Sim.nameMult(plan.name);
    if (claim && claim.ref) claim.from = "name";
    if (!claim && nm && lowerPaid) claim = { ref: lowerPaid, mult: nm, from: "name" };
    if (claim && claim.ref) {
      var rs = Sim.usageScore(s, claim.ref);
      var actual = rs === Infinity ? (score === Infinity ? 1 : 0) : (score === Infinity ? claim.mult : score / rs);
      if (actual < claim.mult * 0.85) out.push({ kind: "claim", sev: U.clamp(1 - actual / claim.mult, 0, 1), text: (claim.from === "name" ? "The name promises " : "Marketed as ") + claim.mult + "× the usage of " + claim.ref.name + "; actual about " + actual.toFixed(1) + "×.", claim: claim.mult + "× " + claim.ref.name });
    }
    if (/unlimited/i.test(plan.name) && score !== Infinity) out.push({ kind: "unlimited", sev: 0.6, text: "Called unlimited, but it has usage limits." });
    var rank = Sim.keywordRank(plan.name);
    if (rank >= 0) {
      plans.forEach(function (o) {
        if (o === plan || o.type === "api" || !o.sectors.some(function (x) { return plan.sectors.indexOf(x) >= 0; })) return;
        var or = Sim.keywordRank(o.name);
        if (or >= 0 && or < rank && Sim.usageScore(s, o) > score * 1.001) out.push({ kind: "keyword", sev: 0.4, text: "Its name suggests more than " + o.name + ", but " + o.name + " allows more usage." });
      });
    }
    return out;
  };
  /* Customer protection: returns a message when a set of plans would mislead or confuse customers. */
  Sim.tieringProblem = function (s, plans) {
    var names = {};
    for (var i = 0; i < plans.length; i++) {
      var n = plans[i].name.trim().toLowerCase();
      if (names[n]) return "Two plans are called " + plans[i].name + ". Give every plan its own name.";
      names[n] = true;
    }
    var msg = null;
    D.SECTORS.forEach(function (sec) {
      if (msg) return;
      var list = plans.filter(function (p) { return p.type !== "api" && p.sectors.indexOf(sec.id) >= 0; });
      if (list.length > D.MAX_TIERS) { msg = sec.name + " would have " + list.length + " subscription tiers. Customer protection rules in this game allow at most " + D.MAX_TIERS + " per sector, to keep the choice understandable."; return; }
      list.forEach(function (a) {
        list.forEach(function (b) {
          if (msg || a === b) return;
          var sa = Sim.usageScore(s, a), sb = Sim.usageScore(s, b);
          if (a.price > b.price && sa < sb * 0.999) msg = "Paying more for less: " + a.name + " costs more than " + b.name + " but allows less usage in " + sec.name + ". Customer protection law does not allow that.";
          else if (a.price === 0 && b.price > 0) {
            var ma = Sim.planModel(s, a), mb = Sim.planModel(s, b);
            if (ma && mb && ma.cap > mb.cap + 0.01) msg = "A free plan cannot serve a stronger model than a paid one: " + a.name + " serves " + ma.name + ", " + b.name + " serves " + mb.name + ".";
          } else if (a.id < b.id && a.price === b.price && a.type === b.type && Math.abs(sa - sb) <= Math.max(1, sa) * 0.02 && a.model === b.model) {
            msg = a.name + " and " + b.name + " are the same offer in " + sec.name + ". Merge them or make them different.";
          }
        });
      });
    });
    return msg;
  };
  Sim.lastReset = function (s, plan, hourAbs) {
    var r = -Infinity;
    (s.resets || []).forEach(function (x) {
      if (x.hour <= hourAbs && x.hour > r && (x.plans === "all" || x.plans.indexOf(plan.id) >= 0)) r = x.hour;
    });
    return r;
  };

  /* Classifier rates for a sensitivity value 0..100. */
  /* Sensitivity 0 means the classifier is switched off: nothing is refused and nothing is caught. */
  Sim.fpRate = function (sens) { return sens <= 0 ? 0 : 0.001 + 0.3 * Math.pow(sens / 100, 3); };
  Sim.missRate = function (sens) { return sens <= 0 ? 1 : 0.5 * Math.pow(1 - sens / 100, 2) + 0.01; };
  Sim.sensitivity = function (s, sectorId, catId) {
    var o = s.classifiers.override[sectorId][catId];
    return o === null || o === undefined ? s.classifiers.global[catId] : o;
  };
  Sim.hasOverride = function (s, sectorId) {
    var o = s.classifiers.override[sectorId];
    for (var k in o) if (o[k] !== null && o[k] !== undefined) return true;
    return false;
  };

  /* ---------- Core: one plan in one sector for one hour ----------
     Returns demand, service, blocking and cost figures. Pure (no state changes). */
  Sim.planSectorHour = function (s, e, plan, sector, users, hourAbs, limits) {
    var h = hourAbs % 24, day = Math.floor(hourAbs / 24), dow = U.dow(day);
    var model = Sim.planModel(s, plan), excluded = false;
    if (model && model.tier === "ultra" && !Sim.ultraAllowed(s, sector.id)) { excluded = true; model = Sim.bestNonUltra(s); }
    var out = { active: 0, demand: 0, served: 0, over: 0, down: 0, blockedShare: 0, blockedActive: 0, blockFactor: 1,
      requests: 0, gpu: 0, revenue: 0, overRevenue: 0, model: model, excluded: excluded };
    if (!model || users <= 0) return out;
    limits = limits || plan.limits;
    /* Flat fee: only the monthly fair-use cap applies, and unmetered users use more. */
    var flat = plan.type === "flat";
    if (flat) limits = { t5: null, m5: null, day: null, week: null, month: limits.month };
    var df = Sim.dayFactor(sector, dow);
    var cf = Sim.cfg(model, sector.id);
    var tm = model.tokenMult * e.tokenMult * cf.tokens;
    out.cfg = cf;
    var a = Sim.act(sector, h, e);
    var abuse = Y.World.demandMult(s, plan);
    var perHour = sector.tokensPerDay / 24 * tm * Sim.demandMult(s, sector.id) * (flat ? D.FLAT_DEMAND : 1) * Sim.planIntensity(plan, sector) * abuse;
    out.demand = users * perHour * a * df;
    out.active = Math.min(users, users * sector.activeShare * a * df);

    /* Average user's usage inside each window, in raw tokens. */
    /* A usage reset clears every window: only usage since the reset counts. */
    var R = Sim.lastReset(s, plan, hourAbs);
    var u5 = 0, cum = 0, cumDay = 0, j;
    for (j = 0; j < 5; j++) if (hourAbs - j >= R) u5 += Sim.act(sector, h - j, e);
    u5 = Math.max(u5, 0.05) * perHour * df;
    var dayStart = day * 24;
    for (j = 0; j <= h; j++) {
      var aj = Sim.act(sector, j, e);
      cum += aj;
      if (dayStart + j >= R) cumDay += aj;
    }
    var uDay = perHour * df * Math.max(cumDay, 0.05);
    var wk = 0;
    for (j = 0; j < dow; j++) wk += Sim.dayFactor(sector, j);
    var dm0 = Sim.demandMult(s, sector.id);
    dm0 *= (flat ? D.FLAT_DEMAND : 1) * Sim.planIntensity(plan, sector) * abuse;
    var uWeek = sector.tokensPerDay * tm * dm0 * (wk + df * cum / 24);
    var uMonth = sector.tokensPerDay * tm * dm0 * (U.dayOfMonth(day) - 1 + cum / 24);
    var weekStart = (day - dow) * 24, monthStart = (day - U.dayOfMonth(day) + 1) * 24;
    if (R > weekStart) uWeek *= Math.max(0.01, (hourAbs - R + 1) / (hourAbs - weekStart + 1));
    if (R > monthStart) uMonth *= Math.max(0.01, (hourAbs - R + 1) / (hourAbs - monthStart + 1));

    var peakM = Sim.inPeak(plan, h, dow) ? plan.peak.mult : 1;
    var pm = function (key) { return peakM * Sim.promoMult(s, plan, day, h, dow, key); };
    var w = model.limitWeight || 1;
    var k = Infinity;
    if (limits.t5 > 0) k = Math.min(k, limits.t5 * pm("t5") * e.limitMult / (u5 * w));
    if (limits.m5 > 0) k = Math.min(k, limits.m5 * sector.tokensPerMsg * tm * pm("m5") / u5);
    if (limits.day > 0) k = Math.min(k, limits.day * pm("day") * e.limitMult / (uDay * w));
    if (limits.week > 0) k = Math.min(k, limits.week * pm("week") * e.limitMult / (uWeek * w));
    if (limits.month > 0) k = Math.min(k, limits.month * pm("month") * e.limitMult / (uMonth * w));

    var sigma = sector.sigma * e.sigma;
    var hv = D.HEAVY[sector.id] || { w: 0.05, m: 6 };
    var hw = hv.w * (e.sigma < 1 ? 0.8 : 1);
    out.k = k;
    out.blockedShare = U.mixShareAbove(k, sigma, hw, hv.m);
    var servedFrac = U.mixServed(k, sigma, hw, hv.m);
    out.served = out.demand * servedFrac;
    var unserved = out.demand - out.served;
    out.blockedActive = out.active * out.blockedShare;

    var xPrice = Sim.extraPrice(s, plan, day);
    if (plan.onLimit === "overage" && s.extraUsage && s.extraUsage.enabled && xPrice > 0) {
      /* With automatic payment (billing agreements, typical for organizations) usage simply continues
         and is invoiced. Otherwise users hit the limit first and only some choose to buy. */
      var pf = U.clamp(Math.pow(Sim.apiPrice(s) / xPrice, 0.5), 0.4, 2), up;
      if (plan.autoPay) up = Math.min(0.95, 0.9 * Math.min(1, pf));
      else up = Math.min(0.6, sector.overageUptake * 0.6 * pf);
      out.over = unserved * up;
      out.overRevenue = out.over * xPrice / 1e6;
      out.served += out.over;
      out.blockedActive *= (1 - (plan.autoPay ? up : up * 0.5));
    } else if (plan.onLimit === "downgrade" && e.downgrade) {
      var dm = Sim.resolveModel(s, plan.downgradeModel);
      if (Sim.servable(dm)) {
        out.down = unserved * 0.8;
        out.blockFactor = 0.35;
        out.gpu += out.down * dm.cost * e.cost / D.TOK_PER_GPU_HOUR;
      }
    }
    out.gpu += out.served * model.cost * e.cost / D.TOK_PER_GPU_HOUR;
    out.requests = (out.served + out.down) / (sector.tokensPerMsg * tm);
    if (plan.type === "api") out.revenue = (out.served - out.over) * plan.price / 1e6;
    else out.revenue = users * plan.price / 720;
    return out;
  };

  /* ---------- Hourly tick ---------- */
  Sim.tick = function (s) {
    if (s.flags.gameOver) return;
    var e = Sim.effects(s);
    var hourAbs = s.hour;
    var h = hourAbs % 24;
    var T = s.today;
    var gpuNeed = 0, rows = [];

    D.SECTORS.forEach(function (sec) {
      var users = s.users[sec.id];
      Object.keys(users).forEach(function (pid) {
        var plan = Sim.plan(s, pid);
        if (!plan || users[pid] <= 0) return;
        var r = Sim.planSectorHour(s, e, plan, sec, users[pid], hourAbs);
        r.sector = sec; r.plan = plan; r.users = users[pid];
        rows.push(r);
        gpuNeed += r.gpu;
      });
    });

    var cap = Sim.servingCapacity(s);
    var util = cap > 0 ? gpuNeed / cap : (gpuNeed > 0 ? 9 : 0);
    var serveFrac = util > 1 ? 1 / util : 1;
    var outage = 1 - serveFrac;
    var engOut = 1 / (1 + s.staff.eng / 100);
    var safetyF = 1 / (1 + s.staff.safety / 40);

    var ultraOut = s.models.some(function (m) { return m.tier === "ultra" && Sim.servable(m); });
    var osLoad = Sim.openSourceLoad(s);
    var revenue = 0, overRev = 0, tokens = 0, cHour = S.emptyCauses(), wMiss = 0, missByCat = {}, totalReq = 0, appeals = 0;
    var bySector = {};
    D.CATEGORIES.forEach(function (c) { missByCat[c.id] = 0; });

    var gf = Sim.graceFactor(s);
    rows.forEach(function (r) {
      var sec = r.sector, sid = sec.id;
      var c = T.complaints[sid];
      var bs = bySector[sid] || (bySector[sid] = { active: 0, blocked: 0, users: 0 });
      bs.active += r.active; bs.blocked += r.blockedActive; bs.users += r.users;

      revenue += (r.plan.type === "api" ? r.revenue * serveFrac : r.revenue) + r.overRevenue * serveFrac;
      overRev += r.overRevenue * serveFrac;
      tokens += (r.served + r.down) * serveFrac;

      var hitMap = T.hit[sid];
      hitMap[r.plan.id] = Math.max(hitMap[r.plan.id] || 0, r.blockedShare);

      var cf = r.cfg || Sim.cfg(r.model, sid);
      var lim = r.blockedActive * sec.limitProp * r.blockFactor * e.limitC * cf.limitC;
      var req = r.requests * serveFrac;
      totalReq += req;
      T.requests[sid] += req;
      var fr = 0, refC = 0;
      var tuned = e.sectorTuned && Sim.hasOverride(s, sid) ? 0.75 : 1;
      D.CATEGORIES.forEach(function (cat) {
        var sens = Sim.sensitivity(s, sid, cat.id);
        var touched = req * sec.touch[cat.id];
        var f = touched * (1 - cat.harm) * Sim.fpRate(sens) * e.fp * tuned * cf.fp(cat.id);
        fr += f;
        var misuse = r.model && r.model.tier === "ultra" && (cat.id === "cyber" || cat.id === "weapons") ? D.ULTRA.misuseMult : 1;
        var miss = touched * cat.harm * Sim.missRate(sens) * e.miss * tuned * safetyF * cat.severity * (sec.regulated ? 2 : 1) * misuse * cf.miss(cat.id);
        wMiss += miss;
        missByCat[cat.id] += miss;
      });
      T.falseRef[sid] += fr;
      refC = fr * sec.refusalProp * e.refC;
      if (e.appeal) appeals += fr * sec.refusalProp * 0.5;

      var front = s.frontier;
      var ec = Sim.effCap(s, r.model, sid, e);
      var pen = Sim.samplingPenalty(s, sid, e);
      var qual = r.active * (0.00025 * pen + 0.00004 * Math.max(0, front - ec)) * sec.qualityProp * e.qualC * cf.qualC;
      var out = r.active * (outage * 0.02 + Math.max(0, util - 0.9) * 0.004) * engOut * e.outC;

      var mk = r.plan._claimSev ? r.active * 0.0005 * r.plan._claimSev * Math.min(1, (r.plan._claimDays || 0) / 14) * e.priceC : 0;
      c.marketing += mk; cHour.marketing += mk;
      var acc = r.excluded ? r.active * 0.0006 * Math.min(3, s.hype) : (ultraOut && !Sim.ultraAllowed(s, sid) ? r.active * 0.00015 * Math.min(3, s.hype) : 0);
      var osc = (sid === "coding" || sid === "api" || sid === "mixed") ? r.active * 0.00003 * osLoad * e.osC : 0;
      lim *= gf; refC *= gf; qual *= gf; out *= gf; acc *= gf; osc *= gf;
      c.marketing -= mk * (1 - gf); cHour.marketing -= mk * (1 - gf);
      c.limits += lim; c.refusals += refC; c.quality += qual; c.outages += out; c.access += acc; c.opensource += osc;
      cHour.limits += lim; cHour.refusals += refC; cHour.quality += qual; cHour.outages += out; cHour.access += acc; cHour.opensource += osc;
      var wc = Y.World.complaints(s, r, gf);
      if (wc) {
        c.privacy = (c.privacy || 0) + wc.privacy; c.refusals += wc.refusals;
        cHour.privacy = (cHour.privacy || 0) + wc.privacy; cHour.refusals += wc.refusals;
      }
    });

    /* Complaint shocks (price rises, limit cuts, retirements). */
    s.shocks.forEach(function (sh) {
      var v = sh.perHour;
      if (T.complaints[sh.sector]) T.complaints[sh.sector][sh.cause] += v;
      cHour[sh.cause] += v;
      sh.hours--;
    });
    s.shocks = s.shocks.filter(function (sh) { return sh.hours > 0; });

    /* Costs */
    var cost = 0;
    s.rentals.forEach(function (r) { cost += Sim.rentalHourly(s, r); });
    var uOwned = Math.min(1, util);
    s.dcs.forEach(function (d) {
      if (d.status === "online") cost += Y.World.dcHour(s, d, uOwned, e);
    });
    cost += Y.World.hour(s, rows, outage, util);
    cost += Y.Hiring.monthly(s) / 720;
    cost += Y.Player.planMonthly(s) / 720;

    s.money += revenue - cost;
    T.revenue += revenue; T.cost += cost; T.tokens += tokens; T.gpuHours += gpuNeed * serveFrac;
    T.utilSum += util; T.utilMax = Math.max(T.utilMax, util); T.outageSum += outage; T.hours++;
    T.overageRevenue += overRev;

    /* Support backlog */
    var cTotal = 0;
    for (var ck in cHour) cTotal += cHour[ck];
    s.backlog = Math.max(0, s.backlog + (cTotal * 0.25 + appeals) * e.ticketMult - s.staff.support * 6);

    /* Safety incidents */
    var hazard = wMiss > 0 ? 0.0008 * Math.pow(wMiss / 400, 0.75) : 0;
    T.wMiss = (T.wMiss || 0) + wMiss;
    if (Math.random() < 1 - Math.exp(-hazard)) Sim.incident(s, missByCat, safetyF);

    /* Research */
    var ra = s.research.active;
    if (ra) {
      s.research.partial[ra] = (s.research.partial[ra] || 0) + Sim.researchRate(s);
      var rd = D.RES[ra];
      if (s.research.partial[ra] >= rd.cost) {
        s.research.done.push(ra);
        s.research.active = null;
        delete s.research.partial[ra];
        S.log(s, "good", "Research complete", rd.name + ": " + rd.desc);
        Sim.notify(s, "Research complete: " + rd.name, "good");
      }
    }

    /* Training */
    var tr = s.training;
    if (tr) {
      var extra = e.elastic ? Math.max(0, cap - gpuNeed) * 0.5 : 0;
      tr.progress += (tr.gpus + extra) / 24 * Y.World.avgPerf(s);
      /* The data bonus is the lowest setting used during the run, so switching just before the end gains nothing. */
      tr.dataBonus = Math.min(tr.dataBonus === undefined ? Y.World.capBonus(s) : tr.dataBonus, Y.World.capBonus(s));
      if (tr.progress >= tr.needed) Sim.finishTraining(s);
    }

    /* Data center construction */
    s.dcs.forEach(function (d) {
      if (d.status === "building") {
        d.hoursLeft--;
        if (d.hoursLeft <= 0) {
          d.status = "online";
          S.log(s, "good", "Data center online", d.name + " (" + D.REGION[d.region].name + ") adds " + U.fmtInt(d.gpus) + " GPUs.");
          Sim.notify(s, d.name + " is online", "good");
        }
      }
    });

    /* Short outages count down hourly. */
    if (s.dyn.spotOut > 0) { s.dyn.spotOut--; if (!s.dyn.spotOut) S.log(s, "good", "Spot GPUs back", "The provider returned your spot GPUs."); }
    if (s.dyn.rentOutage > 0) { s.dyn.rentOutage--; if (!s.dyn.rentOutage) S.log(s, "good", "Cloud capacity restored", "Rented GPUs are back online."); }
    Object.keys(s.dyn.dcOutage).forEach(function (id) {
      if (s.dyn.dcOutage[id] > 0) { s.dyn.dcOutage[id]--; if (!s.dyn.dcOutage[id]) { delete s.dyn.dcOutage[id]; S.log(s, "good", "Power restored", "A data center is back online."); } }
    });

    /* Live figures for the UI */
    s.live = { util: util, outage: outage, cap: cap, gpuNeed: gpuNeed, revenue: revenue, cost: cost, complaints: cHour, bySector: bySector, rows: rows.length, hazard: hazard,
      top: rows.slice().sort(function (a, b) { return b.blockedShare - a.blockedShare; }).slice(0, 8).map(function (r) { return { plan: r.plan.name, sector: r.sector.name, k: r.k, hit: r.blockedShare }; }) };
    s.lastUtil = util;

    Y.Feed.generate(s, cHour, bySector, e);

    s.hour++;
    if (s.hour % 24 === 0) Sim.newDay(s, e);
  };

  Sim.notify = function (s, text, kind) {
    if (Y.UI && Y.UI.toast) Y.UI.toast(text, kind, s.log[0] && s.log[0].hour === s.hour ? s.log[0] : null);
  };

  Sim.incident = function (s, missByCat, safetyF) {
    var cat = U.weightedPick(D.CATEGORIES, function (c) { return missByCat[c.id]; });
    var regShare = 0, tot = 0;
    D.SECTORS.forEach(function (sec) {
      var u = Sim.sectorUsers(s, sec.id) * sec.tokensPerDay;
      tot += u; if (sec.regulated) regShare += u;
    });
    regShare = tot > 0 ? regShare / tot : 0;
    var regulated = Math.random() < regShare * 2.5;
    /* Fines scale with company size, so one incident cannot wipe out a small lab. */
    var fine = Math.round((1.5e6 + 6e6 * cat.severity) * (regulated ? 2.5 : 1) * (0.4 + 0.6 * safetyF) * (0.6 + Math.random() * 0.8) * Y.Legal.sizeFactor(s) * Sim.soft(s));
    var repHit = (1.5 + 1.2 * cat.severity) * (regulated ? 1.5 : 1) * Sim.soft(s) * Sim.exposure(s);
    s.money -= fine;
    s.rep = Math.max(0, s.rep - repHit);
    s.today.incidents++;
    var where = regulated ? "in a regulated deployment" : "";
    var title = regulated ? "Regulator letter" : "Safety incident";
    var text = "A harmful " + cat.name.toLowerCase() + " request slipped past the classifier " + where +
      ". Fine: " + U.fmtMoney(fine) + ", reputation -" + repHit.toFixed(1) + ". Raising " + cat.name + " sensitivity or hiring trust and safety staff lowers the risk.";
    S.log(s, "bad", title, text.replace("  ", " "));
    if (Y.UI && Y.UI.crisis) Y.UI.crisis(title, text.replace("  ", " "));
    Y.Legal.onIncident(s, cat, regulated);
  };

  Sim.expectedCap = function (s, archId, tierId) {
    var arch = D.ARCH[archId], gen = s.models.filter(function (m) { return m.arch === archId; }).length;
    return arch.cap + D.TIER[tierId].capDelta + gen * 2.5 + 3 * Math.log10(1 + s.staff.research / 10);
  };
  Sim.finishTraining = function (s) {
    var tr = s.training, arch = D.ARCH[tr.arch], tier = D.TIER[tr.tier || "large"];
    var capv = Sim.expectedCap(s, tr.arch, tier.id) + Math.min(Y.World.capBonus(s), tr.dataBonus === undefined ? 9 : tr.dataBonus) + U.gauss() * 3;
    var cost = Math.round(arch.cost * tier.costMult * 100) / 100;
    var m = {
      id: "m" + (s.models.length + 1) + "-" + Math.random().toString(36).slice(2, 6),
      name: tr.name, arch: tr.arch, tier: tier.id, gen: tr.gen, cap: Math.round(capv * 10) / 10, cost: cost, tokenMult: arch.tokenMult,
      limitWeight: Math.max(0.1, Math.round(cost * 10) / 10), status: "lab", earlyAccess: false, releasedDay: null, deprecatedDay: null,
      config: D.DEFAULT_CONFIG()
    };
    if (tr.arch === "reasoning") m.config.reasoning = "high";
    s.models.push(m);
    s.training = null;
    S.log(s, "good", "Training run finished", m.name + " (" + arch.name + ") reached capability " + m.cap.toFixed(1) + ". The market frontier is " + s.frontier.toFixed(1) + ". Release it from the Models panel.");
    Sim.notify(s, "Training finished: " + m.name + " (capability " + m.cap.toFixed(1) + ")", "good");
  };

  /* ---------- Daily processing ---------- */
  Sim.newDay = function (s, e) {
    var T = s.today, day = Math.floor(s.hour / 24) - 1;
    var hours = Math.max(1, T.hours);
    var utilAvg = T.utilSum / hours, outageAvg = T.outageSum / hours;
    var totalUsers = Sim.totalUsers(s);

    /* Daily complaint totals */
    var causes = S.emptyCauses(), bySector = {}, total = 0;
    D.SECTORS.forEach(function (sec) {
      var c = T.complaints[sec.id], st = 0;
      for (var k in c) { causes[k] += c[k]; st += c[k]; }
      bySector[sec.id] = st; total += st;
    });
    var perK = total / Math.max(1, totalUsers / 1000);

    /* Store yesterday's figures for the next day's decisions */
    D.SECTORS.forEach(function (sec) {
      s.lastHit[sec.id] = U.deepCopy(T.hit[sec.id]);
      s.lastFr[sec.id] = T.requests[sec.id] > 0 ? T.falseRef[sec.id] / T.requests[sec.id] : 0;
    });
    s.lastOutage = outageAvg;

    /* Market */
    var fs = D.FRONTIER_SPEED[s.rules.frontier] || 1;
    /* Calibrated so a careful player who keeps training and researching can keep pace on Normal (about +37 a year). */
    s.frontier += (0.02 + Math.random() * 0.02) * fs;
    /* Rivals release on their announced schedule (see the Market panel). */
    Y.World.rivalReleasesDue(s).forEach(function (rival) {
      var jump = (1 + Math.random() * 1.2) * fs;
      s.frontier += jump;
      S.log(s, "warn", "Rival lab release", rival + " released a new model. The market frontier rises to " + s.frontier.toFixed(1) + ".");
      Sim.notify(s, rival + " released a new model", "warn");
    });
    s.hype = 1 + (s.hype - 1) * 0.92;
    if (s.flags.signupShockDays > 0) { s.flags.signupShockDays--; if (s.flags.signupShockDays === 0) s.flags.signupShock = 1; }
    if (s.rentMultDays > 0) { s.rentMultDays--; if (s.rentMultDays === 0) s.rentMult = 1; }
    Object.keys(s.regionMultDays).forEach(function (r) {
      if (s.regionMultDays[r] > 0) { s.regionMultDays[r]--; if (s.regionMultDays[r] === 0) s.regionMult[r] = 1; }
    });

    Sim.dynamics(s);
    Sim.rentalsDaily(s);
    Y.Hiring.daily(s);
    Y.Legal.daily(s);
    Y.World.daily(s, e);
    /* Customers learn by experience: a misleading claim causes more complaints the longer it stands. */
    s.plans.forEach(function (p) {
      var iss = Sim.claimIssues(s, p), sev = 0;
      iss.forEach(function (x) { sev = Math.max(sev, x.sev); });
      p._claimSev = sev;
      p._claimDays = sev > 0 ? (p._claimDays || 0) + 1 : 0;
      p._claimText = iss.length ? iss[0].claim || "" : "";
    });
    Sim.promotionsDaily(s, e);
    Sim.openSourceDaily(s, e);
    Sim.userFlows(s, e, outageAvg);

    /* Reputation */
    var backlogPressure = s.backlog / Math.max(1, totalUsers / 1000);
    /* Balanced so a careful player holds reputation at about 2.2 complaints per 1,000 users a day. */
    /* One very bad day (an outage) costs at most 2.5 reputation through complaints. */
    var dRep = 1.0 - Math.min(3.5, 0.45 * perK) - Math.min(3, backlogPressure * 0.05) + e.repPerDay;
    if (s.rep > 80) dRep -= (s.rep - 80) * 0.05;
    s.rep = U.clamp(s.rep + dRep, 0, 100);

    /* Random and triggered events */
    Sim.dailyEvents(s, e, causes, totalUsers);

    /* Lose conditions */
    if (s.money < 0) {
      s.flags.insolventDays++;
      if (s.flags.insolventDays === 1) S.log(s, "bad", "Insolvency warning", "Cash is below zero. After 14 days in the red the company goes bankrupt.");
    } else s.flags.insolventDays = 0;
    if (utilAvg > 1.3 || outageAvg > 0.25) {
      s.flags.collapseDays++;
      S.log(s, "bad", "Compute overload", "Average load " + U.fmtPct(utilAvg, 0) + " yesterday. Three such days in a row mean compute collapse.");
      Y.World.rivalReact(s, "yourOutage", 0.5);
    } else s.flags.collapseDays = 0;
    var lose = s.flags.devNoLose ? {} : s.rules.lose;
    if (!lose.bankrupt) s.flags.insolventDays = 0;
    if (!lose.collapse) s.flags.collapseDays = 0;
    /* Reputation at zero leaves five days to recover above 5 before the company collapses. */
    if (s.rep <= 0 && lose.reputation) s.flags.repZeroDays = (s.flags.repZeroDays || 0) + 1;
    else if (s.rep >= 5 || !lose.reputation) s.flags.repZeroDays = 0;
    if (s.flags.insolventDays === 11) Sim.lastWarning(s, "bankrupt", "bankruptcy in 3 days", "Cash has been below zero for 11 days. Three more days end the game. Raise funding, cut costs or sell more to get above zero.");
    if (!s.flags.insolventDays) Sim.clearWarning(s, "bankrupt");
    if (s.flags.collapseDays === 2) Sim.lastWarning(s, "collapse", "one more day of overload", "Two days of severe overload in a row. A third day ends the game. Add GPUs, tighten limits or pause signups now.");
    if (!s.flags.collapseDays) Sim.clearWarning(s, "collapse");
    if (s.flags.repZeroDays === 1) Sim.lastWarning(s, "reputation", "reputation at zero", "If reputation does not get back to 5 within 5 days, nobody will use, buy or partner with the company any more and the game ends.");
    if (!s.flags.repZeroDays) Sim.clearWarning(s, "reputation");
    if (s.flags.insolventDays >= 14) s.flags.gameOver = { reason: "Bankruptcy", text: "The company spent 14 days with negative cash and could not pay its bills." };
    else if (s.flags.collapseDays >= 3) s.flags.gameOver = { reason: "Compute collapse", text: "Three consecutive days of severe overload. Users left, contracts were canceled, and the service went dark." };
    else if (s.flags.repZeroDays > 5) s.flags.gameOver = { reason: "Reputation collapse", text: "Reputation stayed at zero for five days. Nobody wants to use, buy or partner with the company any more." };
    /* Wins, the campaign's final review and the scenario goal. */
    Y.Ending.daily(s);

    /* History */
    var usersBy = {}, hitBy = {}, hitUsers = 0;
    D.SECTORS.forEach(function (sec) {
      var su = 0, hu = 0, u = s.users[sec.id];
      Object.keys(u).forEach(function (pid) { su += u[pid]; hu += u[pid] * (T.hit[sec.id][pid] || 0); });
      usersBy[sec.id] = su; hitBy[sec.id] = su > 0 ? hu / su : 0; hitUsers += hu;
    });
    s.history.push({
      day: day, money: s.money, revenue: T.revenue, cost: T.cost, rep: s.rep, frontier: s.frontier,
      bestCap: (Sim.bestReleased(s) || { cap: 0 }).cap, users: usersBy, totalUsers: Sim.totalUsers(s),
      hit: hitBy, hitUsers: hitUsers, hitShare: totalUsers > 0 ? hitUsers / totalUsers : 0,
      complaints: causes, complaintsBySector: bySector, detail: U.deepCopy(T.complaints), complaintsTotal: total, perK: perK,
      util: utilAvg, utilMax: T.utilMax, outage: outageAvg, tokens: T.tokens, backlog: s.backlog, incidents: T.incidents
    });
    if (s.history.length > 400) s.history.shift();

    /* Player action window reset, following the company's compute load */
    Y.Player.daily(s, utilAvg);
    Sim.checkGoals(s);

    s.today = S.newToday();
    if (Y.UI && Y.UI.onNewDay) Y.UI.onNewDay();
  };

  /* Awareness: people sign up for services they have heard of, so a small lab grows slower than a big one. */
  Sim.awareness = function (s) { return U.clamp(0.4 + 0.6 * Math.sqrt(Sim.totalUsers(s) / 1.2e6), 0.4, 1.3); };
  /* Exposure: bad news about a small lab travels less far. Scales reputation hits from incidents and press. */
  Sim.exposure = function (s) { return Math.min(1, Sim.awareness(s)); };
  Sim.userFlows = function (s, e, outageAvg) {
    var repScore = U.clamp(Math.pow(s.rep / 60, 1.3), 0.05, 1.8), aware = Sim.awareness(s);
    D.SECTORS.forEach(function (sec) {
      var users = s.users[sec.id];
      var plans = Sim.plansFor(s, sec.id);
      var total = Sim.sectorUsers(s, sec.id);
      var orgs = sec.unit === "orgs";
      var round = function (x) { return orgs ? U.poisson(x) : x; };

      if (s.rules.sectors.indexOf(sec.id) < 0) return;
      if (!plans.length) {
        Object.keys(users).forEach(function (pid) { users[pid] *= 0.9; if (orgs) users[pid] = Math.floor(users[pid]); });
        return;
      }
      var entry = plans[0];
      var bestCap = Sim.bestCapFor(s, sec.id, e);
      var capScore = U.clamp(Math.exp((bestCap - s.frontier) / 12), 0.25, 2.2);
      var entryHit = (s.lastHit[sec.id] && s.lastHit[sec.id][entry.id]) || 0;
      var limitScore = 1 - 0.8 * entryHit;
      var priceScore = entry.price > 0 ? U.clamp(Math.pow(sec.priceRef / entry.price, 0.6), 0.2, 1.5) : 1;
      var attract = capScore * repScore * s.hype * limitScore * priceScore * s.flags.signupShock;
      var ultraBoost = 1;
      if (Sim.hasUltra(s) && (Sim.ultraAllowed(s, sec.id) || (sec.id === "partners" && s.models.some(function (m) { return m.tier === "ultra" && m.earlyAccess; })))) ultraBoost = sec.id === "partners" ? 2 : 1.3;
      if (sec.regulated && s.ultra.govBoostDays > 0) ultraBoost *= 1.5;
      attract *= ultraBoost * Sim.signupTrend(s, sec.id);
      attract *= Y.World.signupMult(s, sec.id) * aware;
      var signups = Y.Legal.suspended(s) ? 0 : round(sec.tam * sec.signupRate * attract * Math.max(0, 1 - total / sec.tam));
      users[entry.id] = (users[entry.id] || 0) + signups;

      var frRate = s.lastFr[sec.id] || 0;
      var gap = Math.max(0, s.frontier - bestCap);
      var repChurn = U.clamp(2 - repScore, 0.5, 2);

      /* Churn and upgrades per plan, cheapest first */
      for (var i = 0; i < plans.length; i++) {
        var p = plans[i], n = users[p.id] || 0;
        if (n <= 0) continue;
        var hit = (s.lastHit[sec.id] && s.lastHit[sec.id][p.id]) || 0;
        var priceShock = p._priceShock || 0;
        var apiPrice = p.type === "api" ? 0.002 * Math.max(0, p.price / sec.priceRef - 1) : 0;
        var osChurn = sec.id === "api" ? s.openSource.apiChurn || 0 : sec.id === "partners" ? (s.openSource.apiChurn || 0) * 0.3 : 0;
        var churn = (sec.baseChurn + 0.05 * hit + 0.5 * frRate + 0.5 * outageAvg + 0.0005 * gap + priceShock + apiPrice + osChurn) * repChurn;
        if (ultraBoost >= 2) churn *= 0.5;
        churn = U.clamp(Y.World.churn(s, sec.id, p, churn), 0, 0.5);
        var lost = orgs ? Math.min(n, U.poisson(n * churn)) : n * churn;
        n -= lost;
        if (i + 1 < plans.length) {
          var next = plans[i + 1];
          var conv = p.price === 0 ? sec.convFree : sec.convUp;
          var nextRank = Sim.priceRank(next, sec.id);
          var ref = p.price === 0 ? sec.priceRef * (next.type === "api" ? sec.tokensPerDay * 30 / 1e6 : 1) : Sim.priceRank(p, sec.id) * 3;
          var pf = U.clamp(Math.pow(ref / Math.max(1, nextRank), 0.8), 0.05, 2);
          var moved = orgs ? Math.min(n, U.poisson(n * hit * conv * pf)) : n * hit * conv * pf;
          n -= moved;
          users[next.id] = (users[next.id] || 0) + moved;
        }
        users[p.id] = n;
      }
      /* Users on plans no longer offered to this sector move to the entry plan. */
      Object.keys(users).forEach(function (pid) {
        var pl = Sim.plan(s, pid);
        if (!pl || pl.sectors.indexOf(sec.id) < 0) {
          users[entry.id] = (users[entry.id] || 0) + users[pid] * 0.7;
          delete users[pid];
        }
      });
    });
    s.plans.forEach(function (p) { if (p._priceShock) { p._priceShock *= 0.6; if (p._priceShock < 0.0005) delete p._priceShock; } });
  };

  Sim.dailyEvents = function (s, e, causes, totalUsers) {
    var k = Math.max(1, totalUsers / 1000);
    var limPerK = causes.limits / k, refPerK = causes.refusals / k, all = 0;
    for (var c in causes) all += causes[c];
    var allPerK = all / k;
    var dnow = Math.floor(s.hour / 24), calm = function (k) { return dnow - (s.flags[k] === undefined ? -99 : s.flags[k]) >= 14; };
    if (limPerK > 1.2 && calm("lastViral") && Math.random() < 0.25 * e.viralMult * Sim.soft(s)) {
      s.flags.lastViral = dnow;
      var vh = Math.round(4 * Sim.exposure(s) * 10) / 10;
      s.rep = Math.max(0, s.rep - vh);
      s.flags.signupShock = 0.8; s.flags.signupShockDays = 3;
      Sim.crisisEvent(s, "Viral thread about usage limits", "A thread titled \"I paid and still hit the limit in 20 minutes\" reached millions of views. Reputation -" + vh + ", signups -20% for 3 days.");
      Y.Feed.burst(s, "limits", 6);
      Y.World.rivalReact(s, "yourViral", 0.8);
    }
    if (refPerK > 0.8 && calm("lastPress") && Math.random() < 0.25 * Sim.soft(s)) {
      s.flags.lastPress = dnow;
      var ph = Math.round(3 * Sim.exposure(s) * 10) / 10;
      s.rep = Math.max(0, s.rep - ph);
      Sim.crisisEvent(s, "Press article on refusals", "\"The assistant that says no\": a tech outlet collected screenshots of absurd refusals. Reputation -" + ph + ". Lower classifier sensitivity or research smarter classifiers.");
      Y.Feed.burst(s, "refusals", 5);
    }
    if (allPerK < 0.6 && Math.random() < 0.1) {
      s.rep = Math.min(100, s.rep + 2); s.hype += 0.05;
      S.log(s, "good", "Praise thread", "Users praise how reliable the service feels. Reputation +2.");
      Y.Feed.burst(s, "praise", 4);
    }
    if (Math.random() < 1 / 60) {
      s.rentMult = 1.3; s.rentMultDays = 20;
      Sim.crisisEvent(s, "GPU shortage", "Cloud providers raise rental prices by 30% for 20 days.");
    }
    /* Ultra tier: government evaluation requests. */
    var day = Math.floor(s.hour / 24);
    if (s.ultra.govBoostDays > 0) s.ultra.govBoostDays--;
    if (Sim.hasUltra(s) && !s.ultra.pendingEval && day - s.ultra.lastEvalOffer >= 20 && Math.random() < 0.12) {
      s.ultra.lastEvalOffer = day;
      s.ultra.pendingEval = true;
      if (Y.UI && Y.UI.ultraEvalOffer) Y.UI.ultraEvalOffer();
      else Y.Actions.answerEval(s, false);
    }
    if (Math.random() < 1 / 50) {
      var r = U.pick(D.REGIONS);
      s.regionMult[r.id] = 1.5; s.regionMultDays[r.id] = 7;
      S.log(s, "warn", "Heatwave in " + r.name, "Electricity prices in " + r.name + " rise 50% for 7 days.");
    }
  };
  /* ---------- Rental contracts and spot preemption ---------- */
  Sim.rentalsDaily = function (s) {
    var day = Math.floor(s.hour / 24);
    s.rentals = s.rentals.filter(function (r) {
      if (r.endDay === null || r.endDay > day) return true;
      var t = D.RENTAL[r.type];
      if (r.autoRenew) {
        r.startDay = day; r.endDay = day + t.days; r.gen = Y.World.gen(s);
        S.log(s, "info", "Contract renewed", U.fmtInt(r.gpus) + " GPUs, " + t.name.toLowerCase() + ", until " + U.dayToIso(r.endDay) + ".");
        return true;
      }
      S.log(s, "warn", "Contract ended", U.fmtInt(r.gpus) + " reserved GPUs went back to the provider.");
      return false;
    });
    if (s.rentals.some(function (r) { return r.type === "spot"; }) && !(s.dyn.spotOut > 0) && Math.random() < 0.06 * Sim.eventFreq(s)) {
      s.dyn.spotOut = 6 + Math.floor(Math.random() * 18);
      S.log(s, "bad", "Spot GPUs reclaimed", "The provider takes your spot GPUs back for " + s.dyn.spotOut + " hours.");
      Sim.notify(s, "Spot GPUs reclaimed", "bad");
    }
  };

  /* ---------- Goals ---------- */
  Sim.checkGoals = function (s) {
    D.GOALS.forEach(function (g) {
      if (s.goals.indexOf(g.id) >= 0) return;
      var ok = false;
      try { ok = g.check(s); } catch (err) { ok = false; }
      if (ok) {
        s.goals.push(g.id);
        S.log(s, "good", (g.group === "Milestones" ? "Milestone: " : "Goal done: ") + g.name, "");
        Sim.notify(s, (g.group === "Milestones" ? "Milestone: " : "Goal done: ") + g.name, "good");
      }
    });
  };

  /* ---------- Promotions: start, end, and merging part of the increase into base limits ---------- */
  Sim.promotionsDaily = function (s, e) {
    var day = Math.floor(s.hour / 24);
    s.schedules.forEach(function (sc) {
      if (!sc.started && day >= sc.start && day <= sc.end && !sc.ended) {
        sc.started = true;
        if (sc.mult > 1) {
          s.hype += 0.05 * (sc.mult - 1);
          S.log(s, "good", "Promotion live: " + sc.name, "Limits ×" + sc.mult + (sc.hours === "offpeak" ? " off-peak" : "") + " until " + U.dayToIso(sc.end) + ".");
          Y.Feed.burst(s, "praise", 2);
        }
      }
      if (!sc.ended && day > sc.end) Sim.endPromo(s, sc, e);
    });
  };
  Sim.endPromo = function (s, sc, e) {
    e = e || Sim.effects(s);
    sc.ended = true;
    sc.endedDay = Math.floor(s.hour / 24);
    var keys = (D.PROMO_WINDOWS.filter(function (w) { return w.id === (sc.windows || "all"); })[0] || D.PROMO_WINDOWS[0]).keys;
    var merge = sc.merge || 0, gain = sc.mult - 1;
    var plans = s.plans.filter(function (p) { return sc.plans === "all" || sc.plans.indexOf(p.id) >= 0; });
    if (gain > 0 && merge > 0) {
      var f = 1 + merge * gain * (sc.hours === "offpeak" ? 0.5 : 1);
      plans.forEach(function (p) {
        keys.forEach(function (k) { if (p.limits[k] > 0) p.limits[k] = Math.round(p.limits[k] * f); });
      });
    }
    if (gain > 0) {
      /* The promotion cliff: users notice when limits shrink back. */
      plans.forEach(function (p) {
        D.SECTORS.forEach(function (sec) {
          var n = s.users[sec.id][p.id] || 0;
          var total = n * 0.01 * gain * (1 - merge) * e.priceC * e.cliffC * (sc.hours === "offpeak" ? 0.5 : 1);
          if (total > 0) s.shocks.push({ sector: sec.id, cause: "pricing", perHour: total / 48, hours: 48 });
        });
      });
      if (merge >= 0.5) s.rep = Math.min(100, s.rep + 1);
    }
    s.flags.promoEndedHour = s.hour;
    S.log(s, merge > 0 ? "good" : "warn", "Promotion ended: " + sc.name,
      merge > 0 ? Math.round(merge * 100) + "% of the promotional increase is now part of the regular limits (" + keys.join(", ") + ")." : "Limits are back to normal. Expect complaints from users who got used to the promotion.");
  };

  /* ---------- Open-weight releases ---------- */
  Sim.openModels = function (s) { return s.models.filter(function (m) { return m.openWeights; }); };
  Sim.osDecay = function (s, m) { return Math.pow(0.5, (Math.floor(s.hour / 24) - m.openDay) / 60); };
  Sim.openSourceLoad = function (s) {
    var t = 0;
    Sim.openModels(s).forEach(function (m) {
      var c = m.openCfg;
      t += (2 - (c.prompting + c.identity) / 100) * (D.OS_UNCERTAINTY[m.tier] || 1) * Sim.osDecay(s, m);
    });
    return t;
  };
  Sim.osEligible = function (s, m) {
    var os = s.openSource, best = Sim.bestReleased(s);
    if (!m || !Sim.servable(m) || m.openWeights) return false;
    return m.cap <= (best ? best.cap : 0) - os.capGap + 1e-9;
  };
  Sim.openSourceDaily = function (s, e) {
    var os = s.openSource, day = Math.floor(s.hour / 24);
    /* Publish what is due. */
    os.pending = os.pending.filter(function (p) {
      if (p.day > day) return true;
      var m = Sim.model(s, p.modelId);
      if (!m || m.openWeights) return false;
      var bestNow = Sim.bestReleased(s);
      if (bestNow && m.cap > bestNow.cap - s.openSource.capGap + 1e-9) {
        if (p.day < day + 120) { p.day = day + 7; return true; } /* wait until a stronger model is out */
        S.log(s, "info", "Open release dropped", m.name + " never fell far enough below your best model to meet the capability cap.");
        return false;
      }
      m.openWeights = true; m.openDay = day;
      m.openCfg = { license: p.cfg.license, safety: p.cfg.safety, prompting: p.cfg.prompting, identity: p.cfg.identity };
      var lic = D.LICENSE[p.cfg.license];
      s.hype += 0.05 + 0.05 * lic.adopt;
      S.log(s, "good", "Open weights published: " + m.name, lic.name + " license, safety tuning " + p.cfg.safety + ", prompting docs " + p.cfg.prompting + ", identity tuning " + p.cfg.identity + ". Published weights cannot be withdrawn.");
      Sim.notify(s, "Open weights published: " + m.name, "good");
      return false;
    });
    var opens = Sim.openModels(s), rep = 0, adopt = 0, churn = 0, best = Sim.bestReleased(s);
    opens.forEach(function (m) {
      var c = m.openCfg, lic = D.LICENSE[c.license], dec = Sim.osDecay(s, m);
      var openCap = m.cap - c.safety / 50;
      rep += lic.goodwill * dec;
      adopt += lic.adopt * dec * 0.1 * U.clamp(1 - (s.frontier - openCap) / 40, 0.2, 1.2);
      churn += lic.cannibal * dec * U.clamp(1 - ((best ? best.cap : 0) - openCap) / 20, 0, 1);
      var unc = D.OS_UNCERTAINTY[m.tier] || 1;
      /* Misuse of open weights cannot be patched afterwards. */
      if (Math.random() < 0.012 * Math.pow(1 - c.safety / 100, 1.5) * (D.OS_MISUSE[m.tier] || 1) * lic.misuse * dec) {
        var hit = 2 + 3 * (1 - c.safety / 100);
        s.rep = Math.max(0, s.rep - hit);
        Sim.crisisEvent(s, "Open weights misused", "A fine-tuned copy of " + m.name + " with its safety training removed is used in a scam campaign. There is nothing to patch: the weights are public. Reputation -" + hit.toFixed(1) + ".");
      }
      /* Identity confusion, over-caution and prompting trouble: more likely in smaller, less certain models. */
      var pId = 0.03 * (1 - c.identity / 100) * unc * dec, pCaution = 0.02 * (c.safety / 100) * unc * unc * dec, pPrompt = 0.02 * (1 - c.prompting / 100) * unc * dec;
      var kind = Math.random() < pId ? "identity" : Math.random() < pCaution ? "caution" : Math.random() < pPrompt ? "prompting" : null;
      if (kind) {
        var text = U.pick(D.OS_QUIRKS[kind]).replace("{model}", m.name);
        var hitq = kind === "prompting" ? 0.8 : 1.5;
        s.rep = Math.max(0, s.rep - hitq);
        ["coding", "api", "mixed"].forEach(function (sid) {
          s.shocks.push({ sector: sid, cause: "opensource", perHour: Sim.sectorUsers(s, sid) * 0.0004 * e.osC / 24, hours: 24 });
        });
        S.log(s, "bad", kind === "identity" ? "Open model identity mix-up" : kind === "caution" ? "Open model over-caution" : "Open model prompting trouble", text + " Reputation -" + hitq + ".");
        Sim.notify(s, "Open model trouble: " + m.name, "bad");
        s.flags.lastOpen = m.name;
        Y.Feed.burst(s, "opensource", 2);
      } else if (Math.random() < 0.03 * lic.adopt * dec) {
        s.hype += 0.05;
        S.log(s, "good", "Community fine-tune trends", "A community fine-tune of " + m.name + " tops the open model charts. Hype +0.05.");
        s.flags.lastOpen = m.name;
        Y.Feed.burst(s, "praise", 2);
      }
    });
    s.rep = Math.min(100, s.rep + Math.min(0.4, rep));
    os.adopt = 1 + adopt;
    os.apiChurn = churn;
  };

  /* ---------- Dynamic world: usage creep, trends and random events ---------- */
  D.EVENTS = [
    { id: "agents", p: 1 / 25, title: "An agent framework goes viral", text: "Developers everywhere wire agents into their workflows. Coding demand per user ×1.6 and coding signups ×1.5 for 6 days.",
      trend: { sectors: ["coding"], demand: 1.6, signups: 1.5, days: 6 } },
    { id: "exams", p: 1 / 35, title: "Exam season", text: "Students and teachers lean on AI for revision. Education, health and government demand ×1.4 for 10 days.",
      trend: { sectors: ["regulated"], demand: 1.4, days: 10 } },
    { id: "holiday", p: 1 / 40, title: "Holiday break", text: "People have free time and new ideas. Consumer chat demand ×1.3, coding ×0.7 for 5 days.",
      trend: { sectors: ["consumer", "mixed"], demand: 1.3, days: 5 }, trend2: { sectors: ["coding", "api"], demand: 0.7, days: 5 } },
    { id: "meme", p: 1 / 30, title: "A prompt trend goes viral", text: "Users share a meme prompt that makes the model answer like a pirate. Consumer demand ×1.5 and signups ×1.4 for 4 days.",
      trend: { sectors: ["consumer", "mixed"], demand: 1.5, signups: 1.4, days: 4 } },
    { id: "batch", p: 1 / 30, title: "Enterprise batch migrations", text: "Several API customers move large back-office jobs onto your models. API demand ×1.8 for 5 days.",
      trend: { sectors: ["api", "partners"], demand: 1.8, days: 5 } },
    { id: "cloud", p: 1 / 45, title: "Cloud provider outage", text: "Your cloud provider has a regional outage. Rented GPUs are offline for 8 hours.", rentOutage: 8, needRent: true },
    { id: "grid", p: 1 / 50, title: "Grid failure", text: "A storm cuts power to one of your data centers for 12 hours.", dcOutage: 12, needDc: true },
    { id: "delay", p: 1 / 30, title: "Construction delay", text: "Transformer deliveries slip. A data center under construction is delayed by 5 days.", delay: 5, needBuild: true },
    { id: "poach", p: 1 / 50, title: "Researchers poached", text: "A rival lab hires away 10% of your researchers.", poach: 0.1 },
    { id: "influencer", p: 1 / 30, title: "Influencer review", text: "", influencer: true }
  ];

  Sim.dynamics = function (s) {
    var d = s.dyn, day = Math.floor(s.hour / 24);
    /* Usage creep: people use AI a little more every day, with noise. */
    d.noise = d.noise || {};
    D.SECTORS.forEach(function (sec) {
      d.creep[sec.id] = U.clamp((d.creep[sec.id] || 1) * (1 + 0.0025 + U.gauss() * 0.004), 0.6, 4);
      /* Day-to-day swings in how much people use: busy days and quiet days. */
      d.noise[sec.id] = U.clamp(1 + U.gauss() * 0.07, 0.8, 1.25);
    });
    d.trends.forEach(function (t) { t.days--; });
    d.trends = d.trends.filter(function (t) { return t.days > 0; });

    D.EVENTS.forEach(function (ev) {
      if (Math.random() >= ev.p * Sim.eventFreq(s)) return;
      if (ev.needRent && Sim.rentedGpus(s) <= 0) return;
      var online = s.dcs.filter(function (x) { return x.status === "online"; });
      var building = s.dcs.filter(function (x) { return x.status === "building"; });
      if (ev.needDc && !online.length) return;
      if (ev.needBuild && !building.length) return;
      if (ev.trend && d.trends.some(function (t) { return t.id === ev.id; })) return;
      var text = ev.text, kind = "warn";
      if (ev.trend) { d.trends.push(Object.assign({ id: ev.id, name: ev.title }, U.deepCopy(ev.trend))); kind = "info"; }
      if (ev.trend2) d.trends.push(Object.assign({ id: ev.id + "-2", name: ev.title }, U.deepCopy(ev.trend2)));
      if (ev.rentOutage) { d.rentOutage = ev.rentOutage; kind = "bad"; }
      if (ev.dcOutage) { var dc = U.pick(online); d.dcOutage[dc.id] = ev.dcOutage; text = text.replace("one of your data centers", dc.name); kind = "bad"; }
      if (ev.delay) { var b = U.pick(building); b.hoursLeft += ev.delay * 24; text = text.replace("A data center under construction", b.name); }
      if (ev.poach) {
        var lost = Math.max(1, Math.round(s.staff.research * ev.poach));
        if (s.staff.research <= 1) return;
        s.staff.research -= lost;
        text = U.pick(D.RIVALS).name + " hires away " + lost + " of your researchers.";
      }
      if (ev.influencer) {
        /* The odds of a good review follow reputation smoothly, so a dip does not lock in bad reviews. */
        var good = Math.random() < U.clamp((s.rep - 15) / 60, 0.1, 0.85);
        if (good) { s.hype += 0.15; s.rep = Math.min(100, s.rep + 1); text = "A popular tech reviewer praises your models. Hype +0.15, reputation +1."; kind = "good"; Y.Feed.burst(s, "praise", 3); }
        else { var ih = Math.round(2 * Sim.exposure(s) * 10) / 10; s.rep = Math.max(0, s.rep - ih); text = "A popular tech reviewer spends ten minutes on your usage limits and refusals. Reputation -" + ih + "."; kind = "bad"; Y.Feed.burst(s, "limits", 3); }
      }
      S.log(s, kind === "info" ? "warn" : kind, ev.title, text);
      Sim.notify(s, ev.title, kind === "info" ? "warn" : kind);
    });

    /* Opportunities that ask for a decision. */
    if (day - d.lastDeal >= 15 && Math.random() < 0.08 && Y.UI && Y.UI.dealOffer) {
      d.lastDeal = day;
      var big = Math.random() < 0.35;
      Y.UI.dealOffer(big ? { sector: "partners", n: 1, label: "a large manufacturer", fee: "a partner contract" } :
        { sector: "api", n: U.randInt(15, 40), label: "a cloud marketplace", fee: "API pricing" });
    }
    var last = s.history[s.history.length - 1];
    if (last && last.hitShare > 0.08 && day - d.lastProbe >= 20 && Math.random() < 0.15 && Y.UI && Y.UI.pressProbe) {
      d.lastProbe = day;
      Y.UI.pressProbe(last.hitShare);
    }
  };
  Sim.crisisEvent = function (s, title, text) {
    S.log(s, "bad", title, text);
    if (Y.UI && Y.UI.crisis) Y.UI.crisis(title, text);
  };

  /* ---------- Forecast for the advisor and panels: a typical weekday for one plan ---------- */
  Sim.forecastPlan = function (s, plan, limits) {
    var e = Sim.effects(s);
    var res = { peakHit: 0, served: 0, gpuHours: 0, cost: 0, complaints: 0, revenue: 0, users: 0, bySector: {} };
    var baseHour = (Math.floor(s.hour / 24 / 7) * 7 + 2) * 24; /* Wednesday of this week */
    var tmp = { limits: limits };
    D.SECTORS.forEach(function (sec) {
      var n = s.users[sec.id][plan.id] || 0;
      if (plan.sectors.indexOf(sec.id) < 0) return;
      if (n <= 0) n = Sim.sectorUsers(s, sec.id) * 0.02;
      if (n <= 0) return;
      var bs = { peakHit: 0, complaints: 0, served: 0 };
      for (var h = 0; h < 24; h++) {
        var r = Sim.planSectorHour(s, e, plan, sec, n, baseHour + h, tmp.limits);
        bs.peakHit = Math.max(bs.peakHit, r.blockedShare);
        bs.complaints += r.blockedActive * sec.limitProp * r.blockFactor * e.limitC * r.cfg.limitC;
        bs.served += r.served + r.down;
        res.gpuHours += r.gpu;
        res.revenue += r.revenue + r.overRevenue;
      }
      res.users += n;
      res.bySector[sec.id] = bs;
      res.peakHit = Math.max(res.peakHit, bs.peakHit);
      res.complaints += bs.complaints;
      res.served += bs.served;
    });
    var avgPower = 0.08 * D.KW_PER_GPU;
    res.cost = res.gpuHours * (D.GPU_DEPRECIATION + avgPower);
    return res;
  };
})();
