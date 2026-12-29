/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Game state: creation, save and load (sessionStorage by default, localStorage on request). */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U;
  var S = (Y.State = {});

  S.SAVE_KEY = "yhrul.save.v1";
  S.PREF_KEY = "yhrul.storage";      /* "local" when the player chose localStorage */
  S.INFORMED_KEY = "yhrul.informed"; /* player was told about the localStorage option */
  S.THEME_KEY = "yhrul.theme";

  function emptyCauses() {
    var o = {};
    D.CAUSES.forEach(function (c) { o[c.id] = 0; });
    return o;
  }
  S.emptyCauses = emptyCauses;

  S.newToday = function () {
    var t = {
      revenue: 0, cost: 0, tokens: 0, gpuHours: 0, utilSum: 0, utilMax: 0, outageSum: 0, hours: 0,
      complaints: {}, hit: {}, requests: {}, falseRef: {}, incidents: 0, overageRevenue: 0
    };
    D.SECTORS.forEach(function (s) {
      t.complaints[s.id] = emptyCauses();
      t.hit[s.id] = {};
      t.requests[s.id] = 0;
      t.falseRef[s.id] = 0;
    });
    return t;
  };

  S.defaultRules = function (presetId) {
    var r = U.deepCopy((D.RULE_PRESET[presetId] || D.RULE_PRESET.normal).rules);
    r.preset = presetId || "normal";
    r.sectors = D.SECTORS.map(function (x) { return x.id; });
    r.seed = U.newSeed();
    r.startDate = "2027-01-04";
    r.speed = 1;
    r.credits = true;
    r.forgiving = !!r.forgiving;
    r.warnLow = "5";
    r.warnOnce = true;
    r.length = "2y";
    r.win = "any";
    return r;
  };

  S.newGame = function (cfg) {
    var P = D.PRESETS[cfg.preset] || D.PRESETS.scale;
    var rules = cfg.rules || S.defaultRules(P.rules || "normal");
    U.setStartDate(rules.startDate);
    U.seedRandom(rules.seed);
    var money = cfg.money !== undefined ? cfg.money : P.money;
    var gpus = cfg.gpus !== undefined ? cfg.gpus : P.gpusOwned + P.gpusRented;
    var scale = cfg.usersScale !== undefined ? cfg.usersScale : P.usersScale;
    var ownedShare = P.gpusOwned + P.gpusRented > 0 ? P.gpusOwned / (P.gpusOwned + P.gpusRented) : 0.5;
    var owned = Math.round(gpus * ownedShare / 500) * 500;
    var rented = Math.max(0, Math.round((gpus - owned) / D.RENT_BLOCK) * D.RENT_BLOCK);
    var staff = U.deepCopy(cfg.staff || P.staff);

    var s = {
      version: 1,
      company: cfg.company || "Untitled Lab",
      preset: cfg.preset,
      rules: rules,
      goals: [],
      rentals: [],
      hour: 0,
      money: money,
      rep: cfg.rep !== undefined ? cfg.rep : P.rep,
      hype: 1,
      frontier: P.frontier,
      rentMult: 1, rentMultDays: 0,
      regionMult: {}, regionMultDays: {},
      plans: D.DEFAULT_PLANS(),
      schedules: [],
      models: [],
      training: null,
      classifiers: { global: {}, override: {} },
      sampling: {},
      dcs: [],
      rented: 0,
      staff: staff,
      research: { done: [], active: null, partial: {}, published: [] },
      brand: { family: "", archNames: {} },
      extraUsage: { enabled: true },
      backlog: P.backlog,
      shocks: [],
      users: {},
      lastHit: {},
      lastFr: {},
      lastOutage: 0,
      lastUtil: 0.5,
      player: { plan: "free", used: 0, budget: D.BASE_ACTIONS, loadMult: 1, credits: [], creditsBought: 0, resetDay: D.BUDGET_DAYS, loadSum: 0, loadDays: 0 },
      today: S.newToday(),
      history: [],
      feed: [],
      log: [],
      tierNames: { small: D.TIER.small.defaultName, mid: D.TIER.mid.defaultName, large: D.TIER.large.defaultName, ultra: D.TIER.ultra.defaultName },
      openSource: { enabled: false, tiers: { small: true, mid: false, large: false, ultra: false }, delay: 30, license: "permissive", safety: 50, capGap: 10, prompting: 50, identity: 50, pending: [], adopt: 1, apiChurn: 0 },
      articles: [],
      resets: [],
      dyn: { creep: {}, trends: [], rentOutage: 0, dcOutage: {}, lastDeal: 0, lastProbe: 0 },
      ultra: { access: "restricted", evalUntil: 0, lastEvalOffer: 0, govBoostDays: 0, pendingEval: false },
      flags: { insolventDays: 0, collapseDays: 0, gameOver: null, lastFunding: -60, signupShock: 1, signupShockDays: 0 },
      live: null
    };

    /* Starting model: generation 1, medium tier. Plans follow the latest medium-tier model. */
    var m = {
      id: "m1", name: s.tierNames.mid + " 1", arch: "dense", tier: "mid", gen: "1", cap: 60, cost: 1.0, tokenMult: 1.0, limitWeight: 1.0,
      status: "released", earlyAccess: false, releasedDay: 0, deprecatedDay: null, config: D.DEFAULT_CONFIG()
    };
    s.models.push(m);
    if (P.blank) s.plans = [];
    s.plans.forEach(function (p) {
      p.model = "tier:mid";
      p.sectors = p.sectors.filter(function (id) { return rules.sectors.indexOf(id) >= 0; });
    });

    D.CATEGORIES.forEach(function (c) { s.classifiers.global[c.id] = 50; });
    D.SECTORS.forEach(function (sec) {
      s.classifiers.override[sec.id] = {};
      D.CATEGORIES.forEach(function (c) { s.classifiers.override[sec.id][c.id] = null; });
      s.sampling[sec.id] = { temp: 1.0, topP: 1.0, topK: 100, autoTemp: false, autoNucleus: false };
      s.users[sec.id] = {};
      s.lastHit[sec.id] = {};
      s.lastFr[sec.id] = 0;
      var base = D.BASE_USERS[sec.id];
      if (P.blank || scale <= 0 || rules.sectors.indexOf(sec.id) < 0) return;
      Object.keys(base.split).forEach(function (pid) {
        var n = base.total * scale * base.split[pid];
        if (sec.unit === "orgs") n = Math.max(1, Math.round(n));
        s.users[sec.id][pid] = n;
        s.lastHit[sec.id][pid] = 0;
      });
    });

    if (owned > 0) {
      s.dcs.push({ id: "dc1", name: "First data center", region: "north", gpus: owned, status: "online", hoursLeft: 0 });
    }
    if (rented > 0) s.rentals.push({ id: "rent1", type: "ondemand", gpus: rented, startDay: 0, endDay: null, autoRenew: false });
    s.player.budget = Y.Player.computeBudget(s);
    S.log(s, "info", "Company founded", s.company + " starts with " + U.fmtInt(gpus) + " GPUs and " + U.fmtMoney(money) + ".");
    Y.Legal.init(s);
    Y.Hiring.init(s);
    Y.World.init(s);
    s.timeline = s.timeline || [];
    s.flags.startUsers = Y.Sim.totalUsers(s);
    return s;
  };

  /* Key decisions and events kept for the final report's timeline; the log itself keeps only the last 200 entries. */
  S.KEY_TITLES = /^(Model released|Funding round closed|Down round|Construction started|Data center online|Price matched|Lawsuit:|Case won|Case lost|Settled:|Ultimatum:|Fine:|Signups suspended|Goal done|Milestone|Board target|Service-level promise missed|Hidden breach exposed|Breach notified|Safety commitment|Scenario goal|New GPU generation|Export rule$|Player plan changed|Plan created|Plan deleted|Model retired|Open weights published|Promotion scheduled|Usage reset|Rival lab release|Last warning)/;
  S.log = function (s, kind, title, text) {
    s.log.unshift({ hour: s.hour, kind: kind, title: title, text: text });
    if (s.log.length > 200) s.log.length = 200;
    if (S.KEY_TITLES.test(title)) {
      (s.timeline = s.timeline || []).push({ day: Math.floor(s.hour / 24), kind: kind, title: title });
      if (s.timeline.length > 300) s.timeline.shift();
    }
  };

  /* Storage */
  S.storagePref = function () {
    try { return localStorage.getItem(S.PREF_KEY) === "local" ? "local" : "session"; } catch (e) { return "session"; }
  };
  S.isInformed = function () {
    try {
      return sessionStorage.getItem(S.INFORMED_KEY) === "1" || localStorage.getItem(S.INFORMED_KEY) === "1";
    } catch (e) { return false; }
  };
  S.setInformed = function () {
    try {
      sessionStorage.setItem(S.INFORMED_KEY, "1");
      if (S.storagePref() === "local") localStorage.setItem(S.INFORMED_KEY, "1");
    } catch (e) { /* storage unavailable */ }
  };
  S.setStoragePref = function (pref, state) {
    try {
      if (pref === "local") {
        localStorage.setItem(S.PREF_KEY, "local");
        localStorage.setItem(S.INFORMED_KEY, "1");
      } else {
        localStorage.removeItem(S.PREF_KEY);
        localStorage.removeItem(S.SAVE_KEY);
        localStorage.removeItem(S.INFORMED_KEY);
      }
    } catch (e) { /* storage unavailable */ }
    if (state) S.save(state);
  };
  /* Saving can fail when the browser's storage is full or blocked: the player is told once per session. */
  S.saveWarned = false;
  S.save = function (state) {
    var data;
    state.rngState = U.rng.state;
    try { data = JSON.stringify(state); } catch (e) { return false; }
    try {
      if (S.storagePref() === "local") localStorage.setItem(S.SAVE_KEY, data);
      else sessionStorage.setItem(S.SAVE_KEY, data);
      return true;
    } catch (e) {
      if (!S.saveWarned && Y.UI && Y.UI.modal) {
        S.saveWarned = true;
        Y.UI.modal({ title: "Saving failed", html: "<p>The browser refused to store the game: its storage may be full, or blocked in a private window. The game keeps running, but closing the tab would lose it.</p><p>Export the save to keep a copy as a file, or switch storage in Settings, Saving.</p>",
          actions: [{ label: "Export save", kind: "primary", onClick: function () { Y.UI.exportSave(); return true; } }, { label: "Close" }] });
      }
      return false;
    }
  };
  S.load = function () {
    var raw = null;
    try {
      raw = S.storagePref() === "local" ? localStorage.getItem(S.SAVE_KEY) : sessionStorage.getItem(S.SAVE_KEY);
    } catch (e) { raw = null; }
    if (!raw) return null;
    try { return S.validate(JSON.parse(raw)); } catch (e) { return null; }
  };
  S.clear = function () {
    try { sessionStorage.removeItem(S.SAVE_KEY); localStorage.removeItem(S.SAVE_KEY); } catch (e) { /* ignore */ }
  };
  S.validate = function (o) {
    if (!o || o.version !== 1 || !Array.isArray(o.plans) || !o.users || !o.player) return null;
    o.live = null;
    if (!o.rules) o.rules = S.defaultRules("normal");
    if (!o.rentals) { o.rentals = o.rented ? [{ id: "rent1", type: "ondemand", gpus: o.rented, startDay: 0, endDay: null, autoRenew: false }] : []; o.rented = 0; }
    if (!o.goals) o.goals = [];
    if (!o.research.published) o.research.published = [];
    if (!o.brand) o.brand = { family: "", archNames: {} };
    if (!o.extraUsage) o.extraUsage = { enabled: true };
    if (o.rules.credits === undefined) o.rules.credits = true;
    if (o.rules.forgiving === undefined) o.rules.forgiving = false;
    if (o.rules.warnLow === undefined) { o.rules.warnLow = "5"; o.rules.warnOnce = true; }
    if (o.rules.length === undefined) { o.rules.length = "2y"; o.rules.win = "any"; }
    if (!o.timeline) o.timeline = [];
    if (o.flags.startUsers === undefined) o.flags.startUsers = o.history.length ? o.history[0].totalUsers : Y.Sim.totalUsers(o);
    if (o.player.resetDay === undefined) {
      o.player.resetDay = Math.floor(o.hour / 24) + D.BUDGET_DAYS; o.player.loadSum = 0; o.player.loadDays = 0; o.player.used = 0;
      o.player.budget = Y.Player.computeBudget(o);
    }
    Y.Legal.init(o);
    Y.Hiring.init(o);
    Y.World.init(o);
    o.plans.forEach(function (p) {
      if (!p.overageMode) p.overageMode = "manual";
      if (p.autoPay === undefined) p.autoPay = p.sectors.indexOf("partners") >= 0;
      var nm = Y.Sim.nameMult(p.name);
      p.claim = nm ? { ref: p.claim && p.claim.ref || null, mult: nm } : null;
    });
    if (!o.today) o.today = S.newToday();
    return o;
  };
})();
