/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* The wider world: compute supply chain, investors and the board, rivals, service-level contracts,
   data and privacy law, abuse and fraud, energy and carbon, safety reviews. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State;
  var Wd = (Y.World = {});
  var day = function (s) { return Math.floor(s.hour / 24); };
  var freq = function (s) { return Y.Sim.eventFreq(s); };
  var log = function (s, kind, title, text) { S.log(s, kind, title, text); };
  var toast = function (s, text, kind) { if (Y.Sim && Y.Sim.notify) Y.Sim.notify(s, text, kind); };
  var shock = function (s, sector, cause, total, hours) {
    if (!(total > 0) || !s.users[sector]) return;
    hours = hours || 48;
    s.shocks.push({ sector: sector, cause: cause, perHour: total / hours, hours: hours });
  };
  /* A decision dialog in the browser; headless runs take the first option. */
  /* "stale" is checked again when the answer is given: the world keeps changing while a dialog waits,
     and an answer about a plan or model that has changed since must not act on it. */
  var ask = function (s, title, html, opts, stale) {
    var run = function (o) {
      var why = stale ? stale() : null;
      if (why) { log(s, "info", title + ": no longer applies", why); return; }
      o.run();
    };
    if (Y.UI && Y.UI.choice) {
      Y.UI.choice(title, html, opts.map(function (o, i) {
        return { label: o.label, kind: i === 0 ? "primary" : undefined, onClick: function () { run(o); if (Y.UI.refresh) Y.UI.refresh(); } };
      }));
    } else run(opts[0]);
  };
  var loseOn = function (s) {
    var lose = s.flags.devNoLose ? {} : s.rules.lose;
    return !!(lose.bankrupt || lose.collapse || lose.reputation);
  };

  /* ---------- State ---------- */
  Wd.init = function (s) {
    var w = s.world || (s.world = {}), d = day(s), pre = s.preset;
    if (!w.supply) w.supply = { index: 1, gen: 1, nextGen: d + U.randInt(D.HW.minDays, D.HW.maxDays), exportUntil: {} };
    if (!w.board) {
      var founder = { seed: 0.8, scale: 0.55, incumbent: 0.3, blank: 0.9 }[pre] || 0.6;
      w.board = { founder: founder, rounds: 0, misses: 0, mult: 1, lastPost: 0, target: null, history: [] };
    }
    if (!w.rivals) {
      w.rivals = D.RIVALS.map(function (r) { return { id: r.id, boost: 0, priceMult: r.priceMult, released: 0 }; });
      w.comp = {};
    }
    w.rivals.forEach(function (r, i) {
      if (r.nextRelease === undefined) Wd.schedule(s, r, "release", 15 + i * 20);
      if (r.nextCut === undefined) Wd.schedule(s, r, "cut", 30 + i * 40);
    });
    if (!w.sla) w.sla = { level: pre === "incumbent" ? "995" : pre === "scale" ? "99" : "none", down: 0, hours: 0, rev: 0, start: d, missDays: 0, metDays: 0, last: null, paid: 0 };
    if (!w.privacy) w.privacy = { retention: "90", train: "optin", residency: true, breaches: 0, hidden: null };
    if (!w.abuse) w.abuse = { level: 0.04, detect: "light", banned: 0 };
    if (!w.energy) {
      w.energy = { contracts: {}, month: { t: 0, mwh: 0, green: 0, tax: 0 }, reports: [], total: 0 };
      D.REGIONS.forEach(function (r) { w.energy.contracts[r.id] = { id: "grid", since: d }; });
    }
    if (!w.safety) w.safety = { commit: "basic", reports: [], nextId: 1 };
    return w;
  };

  /* ================= 1. Compute supply chain ================= */
  Wd.genPerf = function (g) { return Math.pow(D.HW.perf, (g || 1) - 1); };
  Wd.genPrice = function (g) { return Math.pow(D.HW.price, (g || 1) - 1); };
  Wd.gen = function (s) { return Wd.init(s).supply.gen; };
  Wd.blocked = function (s, regionId) { var u = Wd.init(s).supply.exportUntil[regionId]; return u && u > day(s) ? u : 0; };
  /* Average performance of the GPUs that are online, relative to the first generation. */
  Wd.avgPerf = function (s) {
    var g = 0, p = 0, rentOut = s.dyn && s.dyn.rentOutage > 0;
    (s.rentals || []).forEach(function (r) {
      if (rentOut || (r.type === "spot" && s.dyn && s.dyn.spotOut > 0)) return;
      g += r.gpus; p += r.gpus * Wd.genPerf(r.gen);
    });
    s.dcs.forEach(function (d) { if (Y.Sim.dcUp(s, d)) { g += d.gpus; p += d.gpus * Wd.genPerf(d.gen); } });
    return g > 0 ? p / g : 1;
  };
  Wd.rentPrice = function (s, type, gen) {
    var t = D.RENTAL[type], sup = Wd.init(s).supply;
    return t.price * Wd.genPrice(gen || sup.gen) * (t.surge ? s.rentMult * sup.index : 1);
  };
  Wd.buildCost = function (s, sz) { var sup = Wd.init(s).supply; return Math.round(sz.cost * Wd.genPrice(sup.gen) * sup.index / 1e5) * 1e5; };
  /* Delivery lead time: hardware shortages and a crowded grid connection queue add days. */
  Wd.buildDays = function (s, regionId, sz) {
    var sup = Wd.init(s).supply, r = D.REGION[regionId];
    var mw = sz.gpus * D.KW_PER_GPU / 1000, after = (Y.Sim.regionPower(s, regionId) + mw) / r.gridMW;
    var days = sz.days * (0.8 + 0.4 * sup.index);
    var queue = after > 0.7 ? 1 + (after - 0.7) * 3 : 1;
    return { days: Math.round(days * queue), queue: queue > 1, supply: sup.index };
  };
  Wd.supplyDaily = function (s) {
    var sup = Wd.init(s).supply, d = day(s);
    sup.index = U.clamp(sup.index + (1 - sup.index) * 0.03 + U.gauss() * 0.015, 0.75, 1.8);
    if (Math.random() < freq(s) / 120) {
      if (Math.random() < 0.7) {
        sup.index = Math.min(1.8, sup.index + 0.25 + Math.random() * 0.15);
        log(s, "bad", "Chip shortage", "A packaging plant fire tightens GPU supply. Hardware prices and delivery times rise (supply index " + sup.index.toFixed(2) + ").");
        toast(s, "Chip shortage: GPU prices rise", "bad");
      } else {
        sup.index = Math.max(0.75, sup.index - 0.15);
        log(s, "good", "GPU oversupply", "Cloud providers overbuilt. Hardware prices fall (supply index " + sup.index.toFixed(2) + ").");
      }
    }
    if (d >= sup.nextGen) {
      sup.gen++;
      sup.nextGen = d + U.randInt(D.HW.minDays, D.HW.maxDays);
      (s.rentals || []).forEach(function (r) { if (D.RENTAL[r.type].surge) r.gen = sup.gen; });
      log(s, "good", "New GPU generation", "Generation " + sup.gen + " ships: " + Math.round((D.HW.perf - 1) * 100) + "% faster per GPU for " + Math.round((D.HW.price - 1) * 100) +
        "% more per GPU. On-demand and spot rentals move to it now, reserved contracts at renewal, and new data centers are built with it.");
      toast(s, "GPU generation " + sup.gen + " is available", "good");
    }
    Object.keys(sup.exportUntil).forEach(function (r) { if (sup.exportUntil[r] <= d) { delete sup.exportUntil[r]; log(s, "good", "Export rule lifted", "Hardware can be delivered to " + D.REGION[r].name + " again."); } });
    if (Math.random() < freq(s) / 250) {
      var reg = U.pick(D.REGIONS);
      if (!sup.exportUntil[reg.id]) {
        sup.exportUntil[reg.id] = d + U.randInt(60, 120);
        var late = 0;
        s.dcs.forEach(function (dc) { if (dc.region === reg.id && dc.status === "building") { dc.hoursLeft += 30 * 24; late++; } });
        log(s, "bad", "Export rule", "New export rules stop GPU deliveries to " + reg.name + " until " + U.dayToIso(sup.exportUntil[reg.id]) + ". No new data centers can be started there" +
          (late ? "; " + late + " under construction " + (late > 1 ? "are" : "is") + " delayed by 30 days." : "."));
        toast(s, "Export rule: no GPU deliveries to " + reg.name, "bad");
      }
    }
  };

  /* ================= 2. Investors and the board ================= */
  Wd.growth = function (s, days) {
    var h = s.history, n = h.length;
    if (n < 2) return 0;
    var a = h[Math.max(0, n - 1 - days)].totalUsers, b = h[n - 1].totalUsers;
    return a > 0 ? b / a - 1 : 0;
  };
  Wd.profit30 = function (s) {
    var p = 0;
    s.history.slice(-30).forEach(function (x) { p += x.revenue - x.cost; });
    return p;
  };
  Wd.valuation = function (s) {
    var b = Wd.init(s).board, rev = Y.Legal.annualRevenue(s);
    var mult = 10 * b.mult * (1 + U.clamp(Wd.growth(s, 30), -0.5, 1));
    return Math.round(Math.max(50e6, rev * mult) * U.clamp(s.rep / 60, 0.4, 1.4) / 1e6) * 1e6;
  };
  Wd.dilution = function (s, amount) { return amount / (Wd.valuation(s) + amount); };
  Wd.onRaise = function (s, amount) {
    var b = Wd.init(s).board, d = day(s), pre = Wd.valuation(s), dil = amount / (pre + amount);
    b.founder *= 1 - dil;
    b.rounds++;
    var down = b.lastPost > 0 && pre < b.lastPost;
    b.history.unshift({ day: d, amount: amount, pre: pre, dilution: dil, down: down });
    if (b.history.length > 20) b.history.length = 20;
    b.lastPost = pre + amount;
    if (down) {
      s.rep = Math.max(0, s.rep - 2);
      if (s.hiring) s.hiring.moraleDays = Math.max(s.hiring.moraleDays || 0, 30);
      log(s, "bad", "Down round", "The company was valued at " + U.fmtMoney(pre) + ", below the last round. Staff equity lost value: more people leave for 30 days. Reputation -2.");
    }
    var kind = b.rounds >= 2 && Wd.profit30(s) < 0 ? "profit" : "growth";
    var base = Math.max(Y.Sim.totalUsers(s), 10000);
    b.target = kind === "growth" ? { kind: kind, start: d, due: d + 90, base: base, goal: Math.round(base * 1.25) } : { kind: kind, start: d, due: d + 120 };
    return { pre: pre, dilution: dil, down: down };
  };
  Wd.targetMet = function (s, t) {
    if (t.kind === "growth") return Y.Sim.totalUsers(s) >= t.goal;
    return s.history.length >= 30 && Wd.profit30(s) > 0;
  };
  Wd.targetText = function (t) {
    if (!t) return "No target. The board sets one after each funding round.";
    return t.kind === "growth" ? "Grow to " + U.fmtNum(t.goal) + " users by " + U.dayToIso(t.due) + "." : "Make a profit over 30 days by " + U.dayToIso(t.due) + ".";
  };
  Wd.boardDaily = function (s) {
    var b = Wd.init(s).board, t = b.target, d = day(s);
    if (!t) return;
    if (Wd.targetMet(s, t)) {
      b.target = null; b.misses = 0; b.mult = Math.min(1.5, b.mult + 0.1);
      log(s, "good", "Board target met", "The board is pleased. Investors will pay more in the next round.");
      return;
    }
    if (t.due - d === 7 && b.misses >= 1 && b.founder < 0.5 && loseOn(s)) {
      Y.Sim.lastWarning(s, "board-" + t.due, "7 days to meet the board target", Wd.targetText(t) + " The previous target was missed and the founders hold less than half of the shares: missing this one lets the board replace them, which ends the game.");
    }
    if (d < t.due) return;
    b.target = null; b.misses++; b.mult = Math.max(0.4, b.mult - 0.2);
    if (b.misses >= 2 && b.founder < 0.5 && loseOn(s)) {
      s.flags.gameOver = { reason: "Removed by the board", text: "The company missed two board targets in a row. With " + U.fmtPct(b.founder, 0) + " of the shares, the founders were outvoted and replaced." };
      return;
    }
    s.rep = Math.max(0, s.rep - 1);
    Y.Sim.crisisEvent(s, "Board target missed", "The board's target was missed. Investors cut the valuation multiple to " + (b.mult * 10).toFixed(0) + "× revenue." +
      (b.founder < 0.5 ? " The founders hold less than half of the shares: a second miss in a row lets the board replace them." : " The founders still hold a majority."));
  };

  /* ================= 3. Rivals ================= */
  Wd.rivalDef = function (id) { return D.RIVALS.filter(function (r) { return r.id === id; })[0]; };
  Wd.rivalCap = function (s, r) { return Math.min(s.frontier, s.frontier + Wd.rivalDef(r.id).offset - 4 + r.boost); };
  /* Rival plans are public in outline: analysts expect each lab's next model within a window and its next
     price move around a date, so neither arrives out of nowhere. "first" sets the earliest first event. */
  Wd.schedule = function (s, r, kind, first) {
    var d = day(s), f = freq(s), n, lo;
    if (kind === "release") {
      n = d + (first ? U.randInt(first, first + 40) : Math.round(U.randInt(40, 80) / f));
      lo = n - U.randInt(0, 10);
      r.nextRelease = n; r.relWin = [lo, lo + 10];
    } else {
      n = d + (first ? U.randInt(first, first + 100) : Math.round(U.randInt(90, 180) / f));
      lo = n - U.randInt(0, 14);
      r.nextCut = n; r.cutWin = [lo, lo + 14];
    }
  };
  /* Share of a rival's users at the limit as people report it: no lab publishes an exact count, so it is an estimate that drifts. */
  Wd.reportedBase = function (r) {
    var def = Wd.rivalDef(r.id), gen = def.generosity * (r.generousUntil && r.generousNow ? 2 : 1);
    return U.clamp(0.25 / gen * (r.priceMult < def.priceMult * 0.97 ? 1.1 : 1), 0, 0.6);
  };
  Wd.reported = function (r) { return r.reported === undefined ? Wd.reportedBase(r) : r.reported; };
  Wd.rivalScore = function (s, r) {
    var hit = Wd.reported(r);
    return Math.exp((Wd.rivalCap(s, r) - s.frontier) / 12) * Math.pow(1 / r.priceMult, 0.6) * (1 - 0.8 * hit);
  };
  /* The cheapest paid plan in a sector, which customers compare with rival offers. */
  Wd.paidPlan = function (s, sid) {
    var list = Y.Sim.plansFor(s, sid).filter(function (p) { return p.price > 0; });
    list.sort(function (a, b) { return a.price - b.price; });
    return list[0] || null;
  };
  Wd.ourScore = function (s, sid, e) {
    var Sim = Y.Sim, sec = D.SECTOR[sid];
    var plans = Sim.plansFor(s, sid);
    if (!plans.length) return 0;
    var p = Wd.paidPlan(s, sid) || plans[0];
    var hit = (s.lastHit[sid] && s.lastHit[sid][p.id]) || 0;
    var price = p.price > 0 ? Math.pow(sec.priceRef / p.price, 0.6) : 1.2;
    return Math.exp((Sim.bestCapFor(s, sid, e) - s.frontier) / 12) * U.clamp(price, 0.2, 1.6) * (1 - 0.8 * hit);
  };
  Wd.compute = function (s, e) {
    var w = Wd.init(s);
    w.comp = {};
    D.RIVAL_SECTORS.forEach(function (sid) {
      var mx = 0, sum = 0;
      w.rivals.forEach(function (r) { var v = Wd.rivalScore(s, r); mx = Math.max(mx, v); sum += v; });
      var riv = (mx + sum / w.rivals.length) / 2, our = Wd.ourScore(s, sid, e);
      w.comp[sid] = our > 0 ? U.clamp(Math.pow(our / riv, 0.35), 0.85, 1.2) : 1;
    });
  };
  Wd.comp = function (s, sid) { var c = Wd.init(s).comp; return (c && c[sid]) || 1; };
  /* Called by the simulation when the market frontier jumps. */
  /* A rival's official account posts in the live feed. kind picks a line from D.RIVAL_POSTS. */
  Wd.rivalPost = function (s, rid, kind, vars) {
    var rp = D.RIVAL_POSTS[rid];
    if (!rp || !rp[kind]) return;
    var text = U.pick(rp[kind]).replace(/\{you\}/g, s.company).replace(/\{model\}/g, (vars && vars.model) || "the new model");
    s.feed.unshift({ hour: s.hour, cause: "rival", sector: "", plan: Wd.rivalDef(rid).name, handle: rp.handle, text: text });
    if (s.feed.length > 150) s.feed.length = 150;
  };
  /* Any rival reacts, with a given chance. */
  Wd.rivalReact = function (s, kind, chance, vars) {
    if (!s.world || Math.random() >= chance) return;
    Wd.rivalPost(s, U.pick(s.world.rivals).id, kind, vars);
  };
  /* Called by the simulation each day: the rivals whose scheduled release is due. */
  Wd.rivalReleasesDue = function (s) {
    var w = Wd.init(s), d = day(s), out = [];
    w.rivals.forEach(function (r) {
      if (d < r.nextRelease) return;
      r.boost = 4; r.released++;
      Wd.schedule(s, r, "release");
      Wd.rivalPost(s, r.id, "release");
      out.push(Wd.rivalDef(r.id).name);
    });
    return out;
  };
  Wd.rivalsDaily = function (s, e) {
    var w = Wd.init(s);
    w.rivals.forEach(function (r) {
      var def = Wd.rivalDef(r.id);
      r.boost = Math.max(0, r.boost - 0.05);
      r.priceMult += (def.priceMult - r.priceMult) * 0.01;
      var base = Wd.reportedBase(r);
      r.reported = U.clamp(Wd.reported(r) + (base - Wd.reported(r)) * 0.2 + U.gauss() * 0.01, 0.02, 0.7);
    });
    var due = w.rivals.filter(function (x) { return day(s) >= x.nextCut; })[0];
    if (due) {
      var r = due, def = Wd.rivalDef(r.id), cut = 0.2 + Math.random() * 0.15;
      Wd.schedule(s, r, "cut");
      Wd.rivalPost(s, r.id, "cut");
      r.priceMult *= 1 - cut;
      var sid = U.pick(["consumer", "coding", "mixed"]), p = Wd.paidPlan(s, sid);
      var text = def.name + " cut its prices by " + U.fmtPct(cut, 0) + ". Customers comparing offers will notice.";
      log(s, "warn", "Rival price cut", text);
      if (p && s.rules.sectors.indexOf(sid) >= 0) {
        var np = Math.max(1, Math.round(p.price * (1 - cut)));
        ask(s, "Rival price cut", "<p>" + U.esc(text) + " Your cheapest paid plan in " + U.esc(D.SECTOR[sid].name) + " is " + U.esc(p.name) + " at €" + p.price +
          " per month.</p><p>Matching lowers " + U.esc(p.name) + " to €" + np + " for every subscriber, which cuts revenue but keeps customers from switching. Holding keeps the revenue and loses some customers. Answering is free.</p>",
          [{ label: "Hold the price", run: function () { log(s, "info", "Price held", p.name + " stays at €" + p.price + "."); } },
           { label: "Match: €" + np, run: function () { Wd.matchPrice(s, p.id, np); } }], function () { var q = Y.Sim.plan(s, p.id); return q && q.price === p.price ? null : "The plan changed since the rival cut its prices."; });
      }
    }
    Wd.rivalEvents(s);
    Wd.compute(s, e);
  };
  /* Rare events in character for each rival, about once a year each. */
  Wd.rivalEvents = function (s) {
    var w = Wd.init(s), d = day(s);
    w.rivals.forEach(function (r) { r.generousNow = !!(r.generousUntil && d < r.generousUntil); });
    w.rivals.forEach(function (r) {
      if (Math.random() >= freq(s) / 365) return;
      var ev = D.RIVAL_EVENTS[r.id];
      if (!ev) return;
      if (ev.trend) {
        var tr = U.deepCopy(ev.trend);
        if (ev.strongSignups && w.safety.commit === "strong") tr.signups = ev.strongSignups;
        s.dyn.trends.push(Object.assign({ id: "rival-" + r.id, name: ev.title }, tr));
      }
      if (ev.generous) { r.generousUntil = d + ev.generous; r.generousNow = true; }
      if (r.id === "kestrel") r.boost = Math.max(-3, r.boost - 3);
      log(s, "warn", ev.title, ev.text);
      toast(s, ev.title, "warn");
    });
  };
  /* The press reacts to the company's own numbers, at most once a month each. */
  Wd.press = function (s) {
    var d = day(s), h = s.history.slice(-7), w = Wd.init(s), f = s.flags;
    if (h.length < 7) return;
    var calm = function (k) { return d - (f[k] === undefined ? -99 : f[k]) >= 30; };
    var perK = 0, hit = h[h.length - 1].hitShare;
    h.forEach(function (x) { perK += x.perK / h.length; });
    var rivalHit = 0;
    w.rivals.forEach(function (r) { rivalHit += Wd.reported(r) / w.rivals.length; });
    if (perK < 1 && calm("pressGood") && Math.random() < 0.15) {
      f.pressGood = d; s.rep = Math.min(100, s.rep + 1.5);
      log(s, "good", "Press praise", "A tech outlet calls " + s.company + " the AI service with the fewest complaints this month. Reputation +1.5.");
      Y.Feed.burst(s, "praise", 2);
    }
    if (hit > rivalHit * 1.5 && hit > 0.08 && calm("pressCompare") && Math.random() < 0.1) {
      f.pressCompare = d;
      var hh = Math.round(1.5 * Y.Sim.exposure(s) * 10) / 10;
      s.rep = Math.max(0, s.rep - hh);
      log(s, "bad", "Comparison article", "A comparison of AI plans finds " + U.fmtPct(hit, 0) + " of " + s.company + " users at a limit, against about " + U.fmtPct(rivalHit, 0) + " reported for rivals. Reputation -" + hh + ".");
    } else if (hit < rivalHit * 0.5 && calm("pressCompare") && Math.random() < 0.1) {
      f.pressCompare = d; s.rep = Math.min(100, s.rep + 1);
      log(s, "good", "Comparison article", "A comparison of AI plans praises " + s.company + " for generous limits: " + U.fmtPct(hit, 0) + " of users at a limit, against about " + U.fmtPct(rivalHit, 0) + " for rivals. Reputation +1.");
    }
    if (f.leadDays === 1 && calm("pressLead")) {
      f.pressLead = d; s.hype += 0.1;
      log(s, "good", "Benchmark leader", "Independent benchmarks put your best model ahead of every rival. Hype +0.1.");
    }
  };
  Wd.matchPrice = function (s, planId, price) {
    var p = Y.Sim.plan(s, planId);
    if (!p) return false;
    var copy = s.plans.map(function (x) { if (x.id !== planId) return x; var c = U.deepCopy(x); c.price = price; return c; });
    var prob = Y.Sim.tieringProblem(s, copy);
    if (prob) { log(s, "warn", "Price not matched", prob); if (Y.UI) Y.UI.toast(prob, "bad"); return false; }
    var old = p.price;
    p.price = price;
    log(s, "good", "Price matched", p.name + " now costs €" + price + " (was €" + old + ").");
    Wd.rivalReact(s, "match", 0.7);
    return true;
  };

  /* ================= 4. Service-level contracts ================= */
  Wd.slaSectors = ["api", "partners"];
  Wd.setSla = function (s, id) {
    var sla = Wd.init(s).sla;
    if (!D.SLA[id] || sla.level === id) return false;
    sla.level = id;
    /* Credits are owed for the strongest promise in force at any time this month, so lowering it just before the settlement does not avoid them. */
    if (D.SLA[id].uptime > D.SLA[sla.owed || "none"].uptime) sla.owed = id;
    log(s, "info", "Service-level promise changed", D.SLA[id].uptime ? "Enterprise and partner contracts now promise " + D.SLA[id].name + " uptime, with refunds when it is missed." : "Contracts no longer promise uptime.");
    return true;
  };
  Wd.uptime = function (s) { var sla = Wd.init(s).sla; return sla.hours > 0 ? 1 - sla.down / sla.hours : 1; };
  Wd.slaSettle = function (s) {
    var sla = Wd.init(s).sla, lv = D.SLA[sla.owed && D.SLA[sla.owed].uptime > D.SLA[sla.level].uptime ? sla.owed : sla.level], up = Wd.uptime(s), d = day(s);
    if (lv.uptime > 0 && sla.hours > 0) {
      if (up < lv.uptime) {
        var share = Math.min(0.5, lv.credit * (lv.uptime - up) * 100), refund = Math.round(sla.rev * share);
        s.money -= refund; sla.paid += refund; sla.missDays = 30; sla.metDays = 0;
        sla.last = { day: d, uptime: up, met: false, refund: refund };
        Y.Sim.crisisEvent(s, "Service-level promise missed", "Uptime last month was " + U.fmtPct(up, 2) + " against a promise of " + lv.name + (lv.id !== sla.level ? " (in force earlier this month)" : "") + ". Service credits: " + U.fmtMoney(refund) +
          ". Enterprise and partner customers are more likely to leave at renewal for 30 days.");
      } else {
        sla.metDays = 30;
        sla.last = { day: d, uptime: up, met: true, refund: 0 };
        log(s, "good", "Service-level promise met", "Uptime last month: " + U.fmtPct(up, 2) + ". Contracts renew more easily.");
      }
    } else sla.last = { day: d, uptime: up, met: null, refund: 0 };
    sla.down = 0; sla.hours = 0; sla.rev = 0; sla.start = d; sla.owed = sla.level;
  };

  /* ================= 5. Data and privacy ================= */
  Wd.retention = function (s) { return D.RETENTION.filter(function (r) { return r.id === Wd.init(s).privacy.retention; })[0] || D.RETENTION[1]; };
  Wd.trainDef = function (s) { return D.TRAIN_DATA.filter(function (r) { return r.id === Wd.init(s).privacy.train; })[0] || D.TRAIN_DATA[0]; };
  Wd.capBonus = function (s) { return Wd.trainDef(s).bonus; };
  Wd.privacyFixed = function (s) { return Wd.init(s).privacy.train !== "optout"; };
  Wd.setPrivacy = function (s, o) {
    var pv = Wd.init(s).privacy, ch = [];
    if (o.retention && o.retention !== pv.retention) { pv.retention = o.retention; ch.push("retention " + Wd.retention(s).name); }
    if (o.train && o.train !== pv.train) { pv.train = o.train; ch.push("training on conversations: " + Wd.trainDef(s).name.toLowerCase()); }
    if (typeof o.residency === "boolean" && o.residency !== pv.residency) { pv.residency = o.residency; ch.push("data residency " + (o.residency ? "on" : "off")); }
    if (!ch.length) return false;
    log(s, "info", "Privacy settings changed", U.cap(ch.join(", ")) + ".");
    if (o.train === "optout") {
      D.SECTORS.forEach(function (sec) { if (sec.id !== "partners") shock(s, sec.id, "privacy", Y.Sim.sectorUsers(s, sec.id) * 0.0015, 72); });
    }
    return true;
  };
  Wd.residencyCost = function (s) { return Wd.init(s).privacy.residency ? 5000 + Y.Sim.sectorUsers(s, "regulated") * 0.002 : 0; };
  Wd.breach = function (s) {
    var pv = Wd.init(s).privacy, ret = Wd.retention(s);
    var users = Y.Sim.totalUsers(s), affected = Math.round(users * (0.01 + Math.random() * 0.15) * ret.risk / 2);
    pv.breaches++;
    var notify = function () {
      var cost = Math.round(affected * 0.4);
      s.money -= cost; s.rep = Math.max(0, s.rep - 3);
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "privacy", Y.Sim.sectorUsers(s, sec.id) * 0.004 * ret.risk, 96); });
      log(s, "warn", "Breach notified", "Users and the data protection authority were told within 72 hours. Notification and credit monitoring: " + U.fmtMoney(cost) + ". Reputation -3.");
    };
    var delay = function () {
      if (Math.random() < 0.6) pv.hidden = { found: day(s) + U.randInt(5, 30), affected: affected };
      log(s, "warn", "Breach kept quiet", "The breach was not reported. The legal deadline was 72 hours.");
    };
    ask(s, "Data breach", "<p>Attackers copied stored conversations of about " + U.fmtNum(affected) + " users. With retention at " + U.esc(ret.name.toLowerCase()) +
      ", more history was exposed than with a shorter period.</p><p>The law requires notifying users and the authority within 72 hours. Notifying costs money and reputation now. Keeping quiet costs nothing unless it comes out, and it usually does: then the fine is at least €10M or 4% of annual revenue, and a class action follows. Answering is free.</p>",
      [{ label: "Notify within 72 hours", run: notify }, { label: "Keep quiet", run: delay }]);
  };
  Wd.privacyDaily = function (s) {
    var pv = Wd.init(s).privacy, d = day(s), users = Y.Sim.totalUsers(s);
    var p = 0.0012 * Wd.retention(s).risk / (1 + (s.staff.eng || 0) / 80) * Math.min(1, users / 1e5) * freq(s);
    if (users > 0 && Math.random() < p) Wd.breach(s);
    if (pv.hidden && d >= pv.hidden.found) {
      var h = pv.hidden;
      pv.hidden = null;
      var fine = Math.round(Math.max(10e6 * Y.Legal.sizeFactor(s), 0.04 * Y.Legal.annualRevenue(s)) / 1e5) * 1e5;
      s.money -= fine; s.legal.paid += fine; s.rep = Math.max(0, s.rep - 8);
      Y.Sim.crisisEvent(s, "Hidden breach exposed", "A journalist found the breach you did not report. Fine: " + U.fmtMoney(fine) + ", reputation -8.");
      D.SECTORS.forEach(function (sec) { shock(s, sec.id, "privacy", Y.Sim.sectorUsers(s, sec.id) * 0.01, 120); });
      Y.Legal.file(s, { kind: "privacy", title: "class action over a hidden breach", text: "About " + U.fmtNum(h.affected) + " users whose conversations leaked sue for damages and late notice.",
        claimed: Math.max(10e6 * Y.Legal.sizeFactor(s), h.affected * 15), base: 0.2, grave: true });
    }
    var lg = Y.Legal.init(s);
    if (pv.train === "optout" && !lg.ultimatums.some(function (u) { return u.kind === "privacy" && u.stage < 4; }) && Math.random() < 0.04) {
      Y.Legal.ultimatum(s, "privacy", "training on user data without consent", "The data protection authority found that conversations are used for training unless users object. The Data Protection Act requires consent. Switch training to opt-in or never within 14 days.", 14);
    }
  };

  /* ================= 6. Abuse and fraud ================= */
  Wd.detect = function (s) { return D.ABUSE_DETECT_BY_ID[Wd.init(s).abuse.detect] || D.ABUSE_DETECT[1]; };
  Wd.caught = function (s) { return Math.min(0.95, Wd.detect(s).catch * Wd.retention(s).catchMult); };
  /* Extra traffic per plan: shared accounts and resellers on paid plans, bots and duplicate accounts on free ones. */
  Wd.demandMult = function (s, plan) {
    if (!s.world || plan.type === "api") return 1;
    var lv = s.world.abuse.level * (1 - Wd.caught(s));
    return 1 + lv * (plan.price === 0 ? 3 : 1);
  };
  Wd.setDetect = function (s, id) {
    var ab = Wd.init(s).abuse;
    if (!D.ABUSE_DETECT_BY_ID[id] || ab.detect === id) return false;
    ab.detect = id;
    log(s, "info", "Abuse detection changed", "Detection is now " + D.ABUSE_DETECT_BY_ID[id].name.toLowerCase() + ".");
    return true;
  };
  Wd.detectCost = function (s) { return Wd.detect(s).cost * Math.max(0.3, Math.sqrt(Y.Sim.totalUsers(s) / 1e6)); };
  Wd.abuseDaily = function (s) {
    var ab = Wd.init(s).abuse, hit = 0, n = 0, hasFree = false;
    D.SECTORS.forEach(function (sec) {
      Y.Sim.plansFor(s, sec.id).forEach(function (p) {
        if (p.price !== 0 || p.type === "api") return;
        hasFree = true;
        var u = s.users[sec.id][p.id] || 0;
        hit += u * ((s.lastHit[sec.id] && s.lastHit[sec.id][p.id]) || 0); n += u;
      });
    });
    var target = 0.02 + (hasFree ? 0.06 * (1 - (n > 0 ? hit / n : 0)) : 0.01);
    ab.level = U.clamp(ab.level + (target - ab.level) * 0.1, 0, 0.4);
    var paid = [];
    ["consumer", "coding", "mixed"].forEach(function (sid) { var p = Wd.paidPlan(s, sid); if (p && s.rules.sectors.indexOf(sid) >= 0 && (s.users[sid][p.id] || 0) > 100) paid.push({ sid: sid, p: p }); });
    if (paid.length && Math.random() < ab.level * 0.03 * freq(s)) {
      var x = U.pick(paid), n0 = s.users[x.sid][x.p.id];
      ask(s, "Reseller ring", "<p>A website resells shared access to " + U.esc(x.p.name) + " accounts. Dozens of people use each account, and your servers carry the load.</p>" +
        "<p>Banning the accounts removes about 2% of " + U.esc(x.p.name) + " subscribers in " + U.esc(D.SECTOR[x.sid].name) + " and some honest users get caught in the sweep. Tolerating it keeps the subscriptions and invites more abuse. Answering is free.</p>",
        [{ label: "Ban the accounts", run: function () {
          var lost = n0 * 0.02;
          s.users[x.sid][x.p.id] = Math.max(0, (s.users[x.sid][x.p.id] || 0) - lost);
          ab.level = Math.max(0, ab.level - 0.03); ab.banned += lost;
          shock(s, x.sid, "refusals", lost * 0.05, 48);
          log(s, "info", "Reseller accounts banned", U.fmtNum(lost) + " accounts on " + x.p.name + " were closed.");
        } }, { label: "Tolerate it", run: function () {
          ab.level = Math.min(0.4, ab.level + 0.05);
          log(s, "warn", "Resellers tolerated", "Shared accounts on " + x.p.name + " keep growing.");
        } }], function () { return Y.Sim.plan(s, x.p.id) && s.users[x.sid][x.p.id] > 0 ? null : x.p.name + " no longer has subscribers in " + D.SECTOR[x.sid].name + "."; });
    }
  };

  /* ================= 7. Energy and carbon ================= */
  Wd.contract = function (s, regionId) { return D.POWER_CONTRACT[(Wd.init(s).energy.contracts[regionId] || {}).id] || D.POWER_CONTRACTS[0]; };
  Wd.powerPrice = function (s, regionId) {
    var c = Wd.contract(s, regionId);
    return D.REGION[regionId].price * c.mult * (c.spikes ? s.regionMult[regionId] || 1 : 1);
  };
  Wd.co2 = function (s, regionId) { return Wd.contract(s, regionId).green ? 0 : D.REGION[regionId].co2; };
  Wd.locked = function (s, regionId) {
    var k = Wd.init(s).energy.contracts[regionId], c = D.POWER_CONTRACT[k.id];
    return c.lock && day(s) < k.since + c.lock ? k.since + c.lock : 0;
  };
  Wd.setContract = function (s, regionId, id) {
    var k = Wd.init(s).energy.contracts[regionId];
    if (!D.POWER_CONTRACT[id] || k.id === id) return false;
    var until = Wd.locked(s, regionId);
    if (until) { if (Y.Actions) Y.Actions.fail("The current contract in " + D.REGION[regionId].name + " runs until " + U.dayToIso(until) + "."); return false; }
    k.id = id; k.since = day(s);
    log(s, "info", "Power contract signed", D.REGION[regionId].name + ": " + D.POWER_CONTRACT[id].name.toLowerCase() + ".");
    return true;
  };
  /* Hourly cost of an online data center: depreciation, electricity and carbon tax. Records emissions. */
  Wd.dcHour = function (s, d, util, e) {
    var en = Wd.init(s).energy, mwh = d.gpus * D.KW_PER_GPU / 1000 * (0.35 + 0.65 * util) * e.power;
    var co2 = Wd.co2(s, d.region), t = mwh * co2, tax = t * D.REGION[d.region].ctax;
    en.month.t += t; en.month.mwh += mwh; en.month.tax += tax; en.total += t;
    if (Wd.contract(s, d.region).green) en.month.green += mwh;
    return d.gpus * D.GPU_DEPRECIATION * Wd.genPrice(d.gen) + mwh * Wd.powerPrice(s, d.region) + tax;
  };
  Wd.energyMonthly = function (s) {
    var en = Wd.init(s).energy, m = en.month, users = Y.Sim.totalUsers(s);
    var perK = m.t / Math.max(1, users / 1000), green = m.mwh > 0 ? m.green / m.mwh : 0;
    var pressure = perK / 3 + m.t / 100000, rep = 0;
    if (pressure > 1) rep = -Math.min(3, (pressure - 1) * 2);
    else if (green > 0.6) rep = 1;
    s.rep = U.clamp(s.rep + rep, 0, 100);
    en.reports.unshift({ day: day(s), t: m.t, mwh: m.mwh, green: green, tax: m.tax, perK: perK, rep: rep });
    if (en.reports.length > 12) en.reports.length = 12;
    var text = "Emissions last month: " + U.fmtNum(m.t) + " t CO2 from " + U.fmtNum(m.mwh) + " MWh (" + U.fmtPct(green, 0) + " renewable), carbon tax " + U.fmtMoney(m.tax) + ".";
    if (rep < 0) Y.Sim.crisisEvent(s, "Climate criticism", text + " Climate groups single out the company. Reputation " + rep.toFixed(1) + ".");
    else log(s, rep > 0 ? "good" : "info", "Carbon report", text + (rep > 0 ? " Mostly renewable power earns praise: reputation +1." : ""));
    en.month = { t: 0, mwh: 0, green: 0, tax: 0 };
  };

  /* ================= 8. Safety reviews ================= */
  Wd.commit = function (s) { return D.SAFETY_COMMIT[Wd.init(s).safety.commit] || D.SAFETY_COMMITS[1]; };
  Wd.setCommit = function (s, id) {
    var sf = Wd.init(s).safety, order = ["none", "basic", "strong"];
    if (!D.SAFETY_COMMIT[id] || sf.commit === id) return false;
    var weaker = order.indexOf(id) < order.indexOf(sf.commit);
    sf.commit = id;
    if (weaker) {
      s.rep = Math.max(0, s.rep - 4);
      log(s, "bad", "Safety commitment weakened", "The public commitment is now " + D.SAFETY_COMMIT[id].name.toLowerCase() + ". Critics noticed: reputation -4.");
    } else log(s, "good", "Safety commitment strengthened", "The public commitment is now " + D.SAFETY_COMMIT[id].name.toLowerCase() + ".");
    return true;
  };
  Wd.evalCost = function (m) { return D.EVAL.cost[m.tier] || 1e6; };
  Wd.orderEval = function (s, id) {
    var m = Y.Sim.model(s, id);
    if (!m || m.status === "retired") return false;
    if (m.eval && (m.eval.status === "running" || m.eval.status === "fixing")) return Y.Actions.fail("An evaluation of " + m.name + " is already under way.");
    var cost = Wd.evalCost(m);
    if (s.money < cost) return Y.Actions.fail("Not enough cash.");
    s.money -= cost;
    m.eval = { status: "running", until: day(s) + D.EVAL.days, cost: cost };
    log(s, "info", "External evaluation ordered", "Outside testers will probe " + m.name + " for dangerous behavior. Results by " + U.dayToIso(m.eval.until) + ". Cost: " + U.fmtMoney(cost) + ".");
    return true;
  };
  Wd.evalPassed = function (m) { return !!(m.eval && m.eval.status === "passed"); };
  Wd.evalLabel = function (m) {
    var e = m.eval;
    if (!e) return "not evaluated";
    return { running: "running until " + U.dayToIso(e.until), fixing: "fixing until " + U.dayToIso(e.until), passed: "passed", waived: "issues found, not fixed" }[e.status] || e.status;
  };
  /* Checked before a release. block: the release is refused; penalty: reputation cost of releasing anyway. */
  Wd.releaseCheck = function (s, m) {
    var c = Wd.init(s).safety.commit, big = m.tier === "large" || m.tier === "ultra";
    if (Wd.evalPassed(m)) return {};
    if (c === "strong") return { block: "Your public safety commitment requires a passed external evaluation before " + m.name + " can be released. Order one in Trust and safety." };
    if (c === "basic" && big) return { penalty: 3 };
    return {};
  };
  Wd.onRelease = function (s, m) {
    var chk = Wd.releaseCheck(s, m);
    if (chk.penalty) {
      s.rep = Math.max(0, s.rep - chk.penalty);
      log(s, "bad", "Released without evaluation", m.name + " shipped without a passed external evaluation, which breaks the company's public safety commitment. Reputation -" + chk.penalty + ".");
    }
  };
  Wd.evalDaily = function (s) {
    var d = day(s);
    s.models.forEach(function (m) {
      var ev = m.eval;
      if (!ev) return;
      if (ev.status === "fixing" && d >= ev.until) {
        ev.status = "passed";
        log(s, "good", "Evaluation passed", m.name + " passed its re-test after the fixes.");
      } else if (ev.status === "running" && d >= ev.until) {
        var p = (D.EVAL.issue[m.tier] || 0.3) / (1 + (s.staff.safety || 0) / 60);
        if (Math.random() >= p) {
          ev.status = "passed";
          log(s, "good", "Evaluation passed", "Outside testers found no dangerous behavior in " + m.name + ".");
          toast(s, m.name + " passed its safety evaluation", "good");
          return;
        }
        ev.status = "issues";
        var cat = U.pick(D.CATEGORIES.filter(function (c) { return c.severity >= 1; }));
        ask(s, "Evaluation found issues", "<p>Outside testers got " + U.esc(m.name) + " to give dangerous " + U.esc(cat.name.toLowerCase()) + " help in a few of their attempts.</p>" +
          "<p>Fixing takes " + D.EVAL.fixDays + " days" + (m.status === "lab" ? " and delays the release" : "") + ". Leaving it means the model counts as not evaluated, and dangerous-behavior reports become twice as likely. Answering is free.</p>",
          [{ label: "Fix it (" + D.EVAL.fixDays + " days)", run: function () { ev.status = "fixing"; ev.until = day(s) + D.EVAL.fixDays; log(s, "info", "Fixing evaluation findings", m.name + " is being retrained against the findings."); } },
           { label: "Leave it", run: function () { ev.status = "waived"; log(s, "warn", "Evaluation findings left open", m.name + " keeps the behavior the testers found."); } }], function () { return m.status !== "retired" && ev.status === "issues" ? null : m.name + " was retired or re-evaluated in the meantime."; });
      }
    });
  };
  Wd.report = function (s, m) {
    var sf = Wd.init(s).safety;
    var cat = U.weightedPick(D.CATEGORIES, function (c) { return c.severity; });
    var src = U.pick(["Your safety team", "An outside red-team contractor", "A university research group", "A bug bounty participant"]);
    var r = { id: "rep" + (sf.nextId++), model: m.id, name: m.name, cat: cat.id, source: src, day: day(s), status: "open" };
    sf.reports.unshift(r);
    if (sf.reports.length > 30) sf.reports.length = 30;
    var close = function (st, text, kind) { r.status = st; log(s, kind || "info", "Report " + st + ": " + m.name, text); };
    ask(s, "Dangerous-behavior report", "<p>" + U.esc(src) + " reports that " + U.esc(m.name) + " gives dangerous " + U.esc(cat.name.toLowerCase()) + " help when asked in a particular way.</p>" +
      "<p>Patching raises the " + U.esc(cat.name.toLowerCase()) + " classifier by 15 points everywhere (more refusals) and costs €500k. A recall retires the model now. Dismissing costs nothing unless the report goes public. Answering is free.</p>",
      [{ label: "Patch", run: function () {
        s.money -= 5e5;
        s.classifiers.global[cat.id] = Math.min(100, Math.max(1, s.classifiers.global[cat.id]) + 15);
        close("patched", "The " + cat.name.toLowerCase() + " classifier is now at " + s.classifiers.global[cat.id] + ".");
      } }, { label: "Recall the model", run: function () {
        if (Y.Actions.retire(s, m.id)) close("recalled", m.name + " was withdrawn. Its users move to the next best model.", "warn");
        else { r.status = "open"; log(s, "warn", "Recall failed", m.name + " is the only model in service."); }
      } }, { label: "Dismiss", run: function () {
        r.status = "dismissed";
        if (Math.random() < 0.35) r.leak = day(s) + U.randInt(3, 20);
        log(s, "warn", "Report dismissed: " + m.name, "No action taken.");
      } }], function () { return m.status !== "retired" ? null : m.name + " was already retired."; });
  };
  Wd.safetyDaily = function (s) {
    var sf = Wd.init(s).safety, d = day(s), c = Wd.commit(s);
    s.rep = U.clamp(s.rep + c.rep, 0, 100);
    Wd.evalDaily(s);
    var tierF = { small: 0.5, mid: 0.7, large: 1, ultra: 2.5 };
    var done = false;
    s.models.forEach(function (m) {
      if (done || !Y.Sim.servable(m)) return;
      var risk = Wd.evalPassed(m) ? 0.5 : m.eval && m.eval.status === "waived" ? 2 : 1;
      var p = 0.003 * (tierF[m.tier] || 1) * risk / (1 + (s.staff.safety || 0) / 50) * freq(s);
      if (Math.random() < p) { done = true; Wd.report(s, m); }
    });
    sf.reports.forEach(function (r) {
      if (r.status !== "dismissed" || !r.leak || d < r.leak) return;
      r.leak = 0; r.status = "public";
      var hit = sf.commit === "strong" ? 10 : 5;
      s.rep = Math.max(0, s.rep - hit);
      Y.Sim.crisisEvent(s, "Dismissed report goes public", "The report about " + r.name + " was published with the company's reply. Reputation -" + hit + (sf.commit === "strong" ? ", doubled because it contradicts the public safety commitment." : "."));
      if (Math.random() < 0.3) {
        var cat = D.CATEGORIES.filter(function (c) { return c.id === r.cat; })[0];
        Y.Legal.file(s, { kind: "safety", title: "negligence over a known risk in " + r.name, text: "Plaintiffs say the company knew about the danger and dismissed the report.",
          claimed: (8e6 + Math.random() * 20e6) * (cat ? cat.severity : 1) * Y.Legal.sizeFactor(s), base: 0.3, grave: true });
      }
    });
  };

  /* ================= Hooks used by the simulation ================= */
  /* Signup multiplier per sector. */
  Wd.signupMult = function (s, sid) {
    if (!s.world) return 1;
    var w = s.world, m = D.RIVAL_SECTORS.indexOf(sid) >= 0 ? Wd.comp(s, sid) : 1;
    if (Wd.slaSectors.indexOf(sid) >= 0) m *= D.SLA[w.sla.level].attract;
    if (sid === "regulated" && !w.privacy.residency) m *= 0.6;
    if (sid === "partners" || sid === "regulated") m *= Wd.commit(s).attract;
    return m;
  };
  /* Churn: multiplier and additive part for a plan in a sector. */
  Wd.churn = function (s, sid, plan, churn) {
    if (!s.world) return churn;
    var w = s.world, m = D.RIVAL_SECTORS.indexOf(sid) >= 0 ? 1 / Wd.comp(s, sid) : 1;
    if (Wd.slaSectors.indexOf(sid) >= 0 && w.sla.level !== "none") m *= w.sla.missDays > 0 ? 1.5 : w.sla.metDays > 0 ? 0.85 : 1;
    if (sid === "regulated" && !w.privacy.residency) m *= 1.3;
    var add = plan.type === "api" ? 0 : Wd.detect(s).fp * 0.3;
    return churn * m + add;
  };
  /* Hourly bookkeeping: service-level tracking, rental emissions and extra costs. Returns the extra cost. */
  Wd.hour = function (s, rows, outage, util) {
    var w = Wd.init(s), sla = w.sla, en = w.energy, rev = 0;
    rows.forEach(function (r) { if (Wd.slaSectors.indexOf(r.sector.id) >= 0) rev += r.revenue + r.overRevenue; });
    sla.down += outage; sla.hours++; sla.rev += rev;
    var mwh = Y.Sim.rentedGpus(s, true) * D.KW_PER_GPU / 1000 * (0.35 + 0.65 * Math.min(1, util));
    en.month.t += mwh * D.RENTAL_CO2; en.month.mwh += mwh; en.total += mwh * D.RENTAL_CO2;
    return (Wd.residencyCost(s) + Wd.detectCost(s)) / 24;
  };
  /* Hourly complaints caused by privacy settings and abuse detection. */
  Wd.complaints = function (s, r, gf) {
    if (!s.world) return null;
    var w = s.world, sid = r.sector.id, out = { privacy: 0, refusals: 0 };
    if (w.privacy.train === "optout" && sid !== "partners") out.privacy += r.active * 0.00004 * (sid === "regulated" ? 2 : 1);
    if (sid === "regulated" && !w.privacy.residency) out.privacy += r.active * 0.00002;
    if (r.plan.type !== "api") out.refusals += r.active * Wd.detect(s).fp * 0.02;
    out.privacy *= gf; out.refusals *= gf;
    return out;
  };
  Wd.daily = function (s, e) {
    var d = day(s);
    Wd.init(s);
    Wd.supplyDaily(s);
    Wd.boardDaily(s);
    Wd.rivalsDaily(s, e);
    var sla = s.world.sla;
    if (sla.missDays > 0) sla.missDays--;
    if (sla.metDays > 0) sla.metDays--;
    if (d - sla.start >= 30) Wd.slaSettle(s);
    Wd.privacyDaily(s);
    Wd.abuseDaily(s);
    if (d > 0 && d % 30 === 0) Wd.energyMonthly(s);
    Wd.safetyDaily(s);
    Wd.press(s);
  };
})();
