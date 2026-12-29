/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Checks of the game logic without a browser. Usage: node tests/headless.js
   Exits with code 1 when a check fails. */
"use strict";
const T = require("./load.js");
const Y = T.load();
const { D, U, Sim, Actions: A, Player: P, World: Wd, Legal: L, Ending: E } = Y;
const failures = [];
A.fail = (msg) => { failures.lastFail = msg; return false; };

let group = "";
function section(name) { group = name; console.log("\n" + name); }
function ok(cond, msg) {
  console.log((cond ? "  pass  " : "  FAIL  ") + msg);
  if (!cond) failures.push(group + ": " + msg);
}
function game(preset, rules, extra) {
  const s = T.newGame(Y, preset || "scale", rules || "normal", 12345, Object.assign({ length: "endless", win: "none" }, extra || {}));
  s.rules.lose = { bankrupt: false, collapse: false, reputation: false };
  return s;
}
const day = (s, n) => T.days(Y, s, n || 1);
const finite = (s) => isFinite(s.money) && isFinite(s.rep) && isFinite(Sim.totalUsers(s)) && Object.values(s.history[s.history.length - 1].complaints).every(isFinite);

section("Action budget");
{
  const s = game();
  const b0 = s.player.budget;
  P.spend(s, "train");
  const used = s.player.used, seen = new Set();
  for (let i = 0; i < 29; i++) { day(s); seen.add(s.player.budget + "/" + s.player.used); }
  ok(seen.size === 1 && [...seen][0] === b0 + "/" + used, "the budget stays fixed until the reset");
  day(s);
  ok(s.player.used === 0 && s.player.resetDay === 60, "it refills on day 30 only");
  P.setPlan(s, "max");
  const bMax = s.player.budget;
  ok(bMax > b0, "a player plan upgrade applies at once");
  P.setPlan(s, "free");
  ok(s.player.plan === "max" && s.player.pendingPlan === "free" && s.player.budget === bMax, "a downgrade waits for the reset");
  day(s, 30);
  ok(s.player.plan === "free", "the downgrade applies at the reset");
  ok(P.actionCost(s, "train") === D.ACTION_COSTS.train.n, "action costs are fixed");
  ok(D.BASE_ACTIONS === 40, "the base budget is 40 actions per window");
}

section("World systems");
{
  const s = game();
  day(s);
  const cap0 = Sim.servingCapacity(s);
  s.world.supply.nextGen = Math.floor(s.hour / 24); s.world.supply.index = 1;
  day(s);
  ok(s.world.supply.gen === 2, "a new GPU generation arrives on schedule");
  ok(Sim.servingCapacity(s) > cap0 * 1.1, "rented GPUs move to it and capacity rises");
  s.world.supply.exportUntil.south = Math.floor(s.hour / 24) + 50; s.money = 1e9;
  ok(!A.buildDC(s, "south", "s"), "export rules block data centers in their region");
  const f0 = s.world.board.founder; s.flags.lastFunding = -100; s.money = 1e6;
  ok(A.raiseFunding(s) && s.world.board.founder < f0 && s.world.board.target, "funding dilutes the founders and sets a board target");
  Wd.setSla(s, "999"); Wd.setSla(s, "none");
  s.world.sla.down = s.world.sla.hours * 0.05 + 3; s.world.sla.rev = 1e6; s.world.sla.start = -40;
  const paid = s.world.sla.paid;
  day(s);
  ok(s.world.sla.paid > paid, "service credits are owed for the strongest promise of the month");
  const free = { price: 0, type: "sub" }, dm = Wd.demandMult(s, free);
  Wd.setDetect(s, "strict");
  ok(Wd.demandMult(s, free) < dm, "strict abuse detection lowers free-plan traffic");
  s.money = 1e9; A.buildDC(s, "central", "s");
  const dc = s.dcs[s.dcs.length - 1]; dc.status = "online";
  ok(Wd.setContract(s, "central", "ppa"), "a renewable power contract can be signed");
  const t0 = s.world.energy.month.t; Wd.dcHour(s, dc, 1, Sim.effects(s));
  ok(s.world.energy.month.t === t0, "renewable power emits nothing");
  ok(!Wd.setContract(s, "central", "grid"), "power contracts are locked for 180 days");
  Wd.setCommit(s, "strong");
  const lab = { id: "mx", name: "Test", tier: "large", status: "lab", cap: 80, gen: 9, arch: "dense", cost: 1, tokenMult: 1, limitWeight: 1, config: D.DEFAULT_CONFIG() };
  s.models.push(lab);
  ok(!A.release(s, "mx"), "a strong safety commitment blocks release without an evaluation");
  ok(Wd.orderEval(s, "mx"), "an external evaluation can be ordered");
  day(s, 30);
  ok(lab.eval.status === "passed" && A.release(s, "mx"), "the model releases after a passed evaluation");
  day(s, 30);
  ok(finite(s), "all values stay finite");
}

section("Rivals and the market");
{
  const s = game();
  ok(s.world.rivals.every((r) => r.nextRelease >= r.relWin[0] && r.nextRelease <= r.relWin[1] && r.nextCut >= r.cutWin[0] && r.nextCut <= r.cutWin[1]), "every scheduled rival move lies inside its announced window");
  const inside = [];
  for (let i = 0; i < 200; i++) {
    const before = s.world.rivals.map((r) => ({ next: r.nextRelease, win: r.relWin.slice() }));
    day(s);
    s.world.rivals.forEach((r, j) => { if (r.nextRelease !== before[j].next) { const d = Math.floor(s.hour / 24); inside.push(d >= before[j].win[0] && d <= before[j].win[1]); } });
  }
  ok(inside.length >= 5 && inside.every(Boolean), "rival releases happen inside their windows (" + inside.length + " in 200 days)");
  ok(s.world.rivals.every((r) => r.reported > 0 && r.reported < 0.7), "reported shares at the limit stay plausible");
  const p = Wd.paidPlan(s, "consumer"), pr = p.price;
  ok(Wd.matchPrice(s, p.id, Math.round(pr * 0.8)) && p.price < pr, "a rival price cut can be matched");
}

section("Fairness aids");
{
  const seed = game("seed"), inc = game("incumbent");
  day(seed, 5); day(inc, 5);
  ok(L.sizeFactor(seed) < L.sizeFactor(inc), "fines scale with company size");
  ok(P.priceScale(seed) < P.priceScale(inc), "player plan and credit prices scale with company size");
  const f = game("scale", "relaxed");
  ok(f.rules.forgiving && Sim.soft(f) === 0.5, "Relaxed rules start forgiving");
  f.hour = 31 * 24;
  ok(Sim.soft(f) === 1, "the forgiving start ends after 30 days");
  let s = game();
  s.rules.lose.bankrupt = true;
  day(s); s.money = -1e9;
  for (let i = 0; i < 12; i++) { day(s); s.money = -1e9; }
  ok(s.log.some((l) => /Last warning: bankruptcy/.test(l.title)) && !s.flags.gameOver, "a last warning comes three days before bankruptcy");
  for (let i = 0; i < 3; i++) { day(s); s.money = -1e9; }
  ok(s.flags.gameOver && s.flags.gameOver.reason === "Bankruptcy", "bankruptcy follows after 14 days");
  s = game(); s.rules.lose.reputation = true; day(s);
  for (let i = 0; i < 5; i++) { s.rep = 0; day(s); s.rep = 0; }
  ok(!s.flags.gameOver && s.log.some((l) => /Last warning: reputation/.test(l.title)), "reputation at zero leaves five days to recover");
  s.rep = 0; day(s); s.rep = 0; day(s);
  ok(s.flags.gameOver && s.flags.gameOver.reason === "Reputation collapse", "the collapse follows if it does not recover");
}

section("Consistency");
{
  const s = game();
  ok(A.articleBlock(s, "open") !== null && !A.publishArticle(s, "open"), "the open-weight guide needs published weights");
  ok(A.articleBlock(s, "busy") === null, "the busy-service guide can always be published");
  s.world.privacy.train = "off";
  const arch = D.ARCHS[0];
  A.startTraining(s, arch.id, "small", A.suggestGen(s, "small"), Math.floor(A.trainableGpus(s) / 200) * 100, "T");
  day(s, 2);
  s.world.privacy.train = "optout";
  let k = 0;
  while (s.training && k++ < 400) day(s);
  const m = s.models[s.models.length - 1];
  ok(!s.training && m.cap < Sim.expectedCap(s, arch.id, "small") + 12, "switching to opt-out just before a run ends adds no bonus");
}

section("Endings");
{
  let s = game("scale", "normal", { length: "1y", win: "none" });
  day(s, 400);
  ok(s.flags.gameOver && s.flags.gameOver.kind === "review" && s.flags.gameOver.day === 365, "a 1-year campaign ends with the final review on day 365");
  const g = E.grades(s);
  ok(g.rows.length === 6 && /^[A-E]$/.test(g.overall), "the report card grades six areas");
  ok((s.timeline || []).length > 0, "the timeline records key events");
  E.keepPlaying(s); day(s, 3);
  ok(!s.flags.gameOver && s.rules.length === "endless", "keep playing continues without an end date");
  s = game("incumbent", "normal", { win: "acquisition" }); s.rep = 80;
  const vb = Wd.valuation; Wd.valuation = () => 5e9;
  day(s, 2);
  Wd.valuation = vb;
  ok(s.flags.gameOver && s.flags.gameOver.kind === "win" && s.flags.gameOver.reason === "Acquisition", "accepting an acquisition offer wins");
  s = game("scale", "normal", { win: "listing" });
  const lm = E.listingMet; E.listingMet = () => true;
  day(s);
  E.listingMet = lm;
  ok(s.flags.gameOver && s.flags.gameOver.reason === "Public listing", "a public listing wins");
  s = game("seed");
  s.users.consumer.free = 2e6;
  day(s);
  ok(s.flags.scenarioDone !== undefined, "the Seed scenario goal triggers at 1 million users");
  ok(E.bonus(s) >= 1500, "the scenario goal adds to the score");
}

section("Saves");
{
  const s = game();
  day(s, 20);
  const copy = Y.State.validate(JSON.parse(JSON.stringify(s)));
  ok(copy && copy.hour === s.hour && copy.money === s.money, "a saved game loads back unchanged");
  const bare = JSON.parse(JSON.stringify(s));
  delete bare.world; delete bare.legal; delete bare.hiring; delete bare.timeline;
  const fixed = Y.State.validate(bare);
  T.days(Y, fixed, 10);
  ok(fixed && fixed.world && fixed.legal && fixed.hiring && finite(fixed), "missing sections are filled in and the game runs on");
}

section("Performance");
{
  const s = game("incumbent");
  day(s, 365);
  const t0 = Date.now();
  day(s, 10);
  const ms = (Date.now() - t0) / 240;
  ok(ms < 1, "one in-game hour takes " + ms.toFixed(3) + " ms after a year (Incumbent); 8× speed needs 4 per second");
  const kb = JSON.stringify(s).length / 1024;
  ok(kb < 2000, "the save is " + Math.round(kb) + " KB after a year");
}

console.log("\n" + (failures.length ? failures.length + " failed:\n  " + failures.join("\n  ") : "All checks passed."));
process.exit(failures.length ? 1 : 0);
