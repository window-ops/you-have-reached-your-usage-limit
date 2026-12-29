/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Balance check: a careful automated player runs every scenario on several seeds and difficulties.
   It pays for each decision from the real action budget, like a person would.
   Usage: node tests/balance.js [days] [seeds]   (defaults: 730 days, 6 seeds)
   Target: on Normal rules a careful player survives the 2-year campaign in about 70% of games. */
"use strict";
const T = require("./load.js");
const Y = T.load();
const { D, U, Sim, Actions: A, Player: P, World: Wd } = Y;
A.fail = () => false;

const DAYS = +process.argv[2] || 730;
const SEEDS = +process.argv[3] || 6;
const RESEARCH = ["co1", "cl1", "sc2", "sc1", "ef1", "m1", "co2", "ef2", "co3", "cl2", "cl3", "ap1", "ap2", "co4", "m2", "m3", "ef4", "cl4", "sc3", "ap3", "m4"];

/* Spend actions the way the game does; refuse when the budget is empty. */
function act(s, key, fn) {
  if (!P.canAct(s, key)) return false;
  const cost = P.actionCost(s, key), src = P.spend(s, key);
  const r = fn();
  if (r === false) { P.refund(s, cost, src); return false; }
  return true;
}

function careful(s, d, memo) {
  const H = s.history[s.history.length - 1];
  if (d === 0) {
    const samp = U.deepCopy(s.sampling);
    D.SECTORS.forEach((sec) => Object.assign(samp[sec.id], { temp: sec.ideal.temp, topP: sec.ideal.topP, topK: sec.ideal.topK }));
    act(s, "sampling", () => A.applySampling(s, samp));
    const cls = U.deepCopy(s.classifiers);
    D.CATEGORIES.forEach((c) => { cls.global[c.id] = 45; });
    act(s, "classifiers", () => A.applyClassifiers(s, cls));
  }
  if (!s.research.active) {
    const n = RESEARCH.find((id) => A.researchState(s, id) === "available");
    if (n) act(s, "research", () => A.startResearch(s, n));
  }
  if (!s.training) {
    const archs = D.ARCHS.filter((a) => (!a.requires || Sim.has(s, a.requires)) && a.id !== "distilled");
    const arch = archs.sort((a, b) => b.cap - a.cap)[0];
    const g = Math.floor(A.trainableGpus(s) * 0.4 / 100) * 100;
    /* The largest tier that finishes within about 60 days on the GPUs available. */
    const tier = ["large", "mid", "small"].find((t) => arch.gpuDays * D.TIER[t].daysMult / Math.max(1, g) <= 60) || "small";
    if (g >= 100) act(s, "train", () => A.startTraining(s, arch.id, tier, A.suggestGen(s, tier), g, ""));
  }
  /* New models: evaluate first, release after a pass. */
  s.models.filter((m) => m.status === "lab").forEach((m) => {
    const best = Sim.bestReleased(s);
    if (best && m.cap <= best.cap) return;
    if (!m.eval && s.money > 20e6) act(s, "eval", () => Wd.orderEval(s, m.id));
    else if (Wd.evalPassed(m) || (m.eval && m.eval.status === "waived")) {
      if (act(s, "release", () => A.release(s, m.id, true))) {
        /* Paid plans that follow an older tier move to the new large model. */
        s.plans.forEach((p) => {
          const pm = Sim.planModel(s, p);
          if (p.price > 0 && pm && pm.cap < m.cap - 5) { const nd = U.deepCopy(p); nd.model = "tier:" + m.tier; act(s, "plan", () => A.savePlan(s, p.id, nd)); }
        });
      }
    }
  });
  if (!H) return;
  let profit7 = 0;
  s.history.slice(-7).forEach((x) => { profit7 += x.revenue - x.cost; });
  /* Capacity: rent ahead of demand, give back what sits idle. */
  /* Peaks above 95% get on-demand GPUs; a steady base gets cheaper 180-day reservations; idle on-demand GPUs go back. */
  if (H.utilMax > 1 || (H.utilMax > 0.95 && profit7 > 0)) act(s, "rent", () => A.rent(s, "ondemand", Math.max(500, Math.round(Sim.onlineGpus(s) * 0.1 / 100) * 100), false));
  else if (H.util > 0.7 && profit7 > 0 && d - (memo.reserved || -99) >= 30) {
    if (act(s, "rent", () => A.rent(s, "r180", Math.max(500, Math.round(Sim.onlineGpus(s) * 0.15 / 100) * 100), true))) memo.reserved = d;
  } else if (H.utilMax < 0.7 && d - (memo.released || -99) >= 3) {
    const od = s.rentals.filter((r) => r.type === "ondemand")[0];
    const amount = od ? Math.min(od.gpus, Math.max(500, Math.round(Sim.onlineGpus(s) * (0.7 - H.utilMax) / 2 / 100) * 100)) : 0;
    if (od && act(s, "releaseRental", () => A.releaseRental(s, od.id, amount))) memo.released = d;
  }
  const rented = Sim.rentedGpus(s);
  /* Owned GPUs cost about a tenth of on-demand ones: build once renting is the bigger part of the fleet. */
  /* The largest data center the cash allows while keeping a reserve. */
  const size = D.DC_SIZES.slice().reverse().find((z) => s.money > Wd.buildCost(s, z) + Math.min(40e6, s.money * 0.3));
  if (size && rented > Math.min(3000, size.gpus) && !s.dcs.some((x) => x.status === "building")) {
    const regions = D.REGIONS.slice().sort((a, b) => a.price - b.price);
    for (const r of regions) if (act(s, "build", () => A.buildDC(s, r.id, size.id))) break;
  }
  if (s.money < 50e6 && A.fundingOffer(s).available) act(s, "fund", () => A.raiseFunding(s));
  /* Staff every 30 days, sized to the company. */
  if (d % 30 === 5) {
    const t = A.applyStaffPreset(s, "balanced");
    if (JSON.stringify(t) !== JSON.stringify(s.hiring.targets)) act(s, "staff", () => A.applyStaff(s, t, "market"));
  }
  /* Limits every week: loosen paid plans whose users hit limits often. */
  if (d % 7 === 3) {
    s.plans.forEach((p) => {
      if (p.price <= 0 || p.type === "api") return;
      let hit = 0;
      D.SECTORS.forEach((sec) => { hit = Math.max(hit, (s.lastHit[sec.id] && s.lastHit[sec.id][p.id]) || 0); });
      if (hit > 0.12 && H.util < 0.8 && profit7 > 0) {
        const nd = U.deepCopy(p);
        Object.keys(nd.limits).forEach((k) => { if (nd.limits[k]) nd.limits[k] = Math.round(nd.limits[k] * 1.15); });
        act(s, "plan", () => A.savePlan(s, p.id, nd));
      }
    });
    /* Losing money or short of compute: tighten the free plan, the classic usage-limit move. */
    if (profit7 < 0 || H.utilMax > 0.95) {
      s.plans.forEach((p) => {
        if (p.price !== 0 || p.type === "api") return;
        let hit = 0;
        D.SECTORS.forEach((sec) => { hit = Math.max(hit, (s.lastHit[sec.id] && s.lastHit[sec.id][p.id]) || 0); });
        if (hit > 0.25) return;
        const nd = U.deepCopy(p);
        Object.keys(nd.limits).forEach((k) => { if (nd.limits[k]) nd.limits[k] = Math.max(1, Math.round(nd.limits[k] * 0.85)); });
        act(s, "plan", () => A.savePlan(s, p.id, nd));
      });
    }
  }
}

function run(preset, rules, seed) {
  const s = T.newGame(Y, preset, rules, seed, { length: "2y", win: "any" });
  const memo = {};
  let spentWindows = [], lastUsed = 0;
  for (let d = 0; d < DAYS && !s.flags.gameOver; d++) {
    careful(s, d, memo);
    const before = s.player.resetDay;
    T.days(Y, s, 1);
    if (s.player.resetDay !== before) { spentWindows.push(lastUsed); }
    lastUsed = s.player.used;
  }
  const go = s.flags.gameOver;
  return {
    kind: go ? go.kind || "loss" : "alive", reason: go ? go.reason : "", day: Math.floor(s.hour / 24),
    grade: Y.Ending.grades(s).overall, users: Sim.totalUsers(s), rep: s.rep,
    actions: spentWindows.length ? Math.round(spentWindows.reduce((a, b) => a + b, 0) / spentWindows.length) : lastUsed
  };
}

module.exports = { Y, T, careful, run, act };

if (require.main === module) {
  const t0 = Date.now();
  console.log("Careful player, " + DAYS + " days, " + SEEDS + " seeds per row");
  console.log("scenario   rules     survived  won  review  losses (reason:count)           grades        actions/window");
  for (const rules of ["relaxed", "normal", "hard"]) {
    for (const preset of ["seed", "scale", "incumbent"]) {
      const res = [];
      for (let k = 0; k < SEEDS; k++) res.push(run(preset, rules, 1000 + k * 7919));
      const lost = res.filter((r) => r.kind === "loss"), won = res.filter((r) => r.kind === "win"), rev = res.filter((r) => r.kind === "review");
      const reasons = {};
      lost.forEach((r) => { reasons[r.reason] = (reasons[r.reason] || 0) + 1; });
      const grades = res.map((r) => r.grade).join("");
      const acts = Math.round(res.reduce((a, r) => a + r.actions, 0) / res.length);
      console.log(preset.padEnd(10) + " " + rules.padEnd(9) + " " + (Math.round((1 - lost.length / res.length) * 100) + "%").padStart(8) + "  " +
        String(won.length).padStart(3) + "  " + String(rev.length).padStart(6) + "  " + JSON.stringify(reasons).padEnd(32) + " " + grades.padEnd(13) + " " + acts);
    }
  }
  console.log("Finished in " + Math.round((Date.now() - t0) / 1000) + " s");
}
