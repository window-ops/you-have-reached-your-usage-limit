/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Panels for the wider world: market and rivals, company ownership and contracts, trust and safety. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, UI = Y.UI, W = Y.W, H = Y.PH, Wd = Y.World;
  var esc = U.esc;
  var Panels = (Y.Panels = Y.Panels || {});
  var x = function (v) { return "×" + v.toFixed(2); };
  var genText = function (g) { return { 1: "generous", 2: "usual", 3: "tight" }[g > 1.2 ? 1 : g < 0.85 ? 3 : 2]; };

  /* ================= Market ================= */
  Panels.market = {
    render: function (el, s) {
      var root = H.root(el, "Market", "Three rival labs sell to the same customers. People compare capability, price and limits, then sign up or switch to the better offer. Your position changes signups and churn in consumer chat, coding, mixed use and the Enterprise API.");
      root.insertAdjacentHTML("beforeend",
        H.card("Your position", '<div data-live="pos"></div>') +
        H.card("Rival labs", '<div data-live="rivals"></div>'));
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var box = U.$("[data-live=pos]", el);
      if (!box || (!force && s.hour % 6)) return;
      var w = Wd.init(s), e = Sim.effects(s);
      box.innerHTML = H.table(["Sector", "Compared plan", "Best model", "At its limit", W.term("Position", "competition"), "Signups", "Churn"], D.RIVAL_SECTORS.filter(function (sid) {
        return s.rules.sectors.indexOf(sid) >= 0;
      }).map(function (sid) {
        var sec = D.SECTOR[sid], p = Wd.paidPlan(s, sid) || Sim.plansFor(s, sid)[0], c = Wd.comp(s, sid);
        var cls = c >= 1.02 ? "good" : c <= 0.95 ? "bad" : "";
        var hit = p && s.lastHit[sid] ? s.lastHit[sid][p.id] || 0 : 0;
        return [esc(sec.name), p ? esc(p.name) + " · " + esc(H.priceText(p)) : '<span class="muted">no plan</span>', Sim.bestCapFor(s, sid, e).toFixed(1), U.fmtPct(hit, 0),
          '<span class="' + cls + '">' + (c >= 1.02 ? "ahead" : c <= 0.95 ? "behind" : "even") + "</span>", x(c), x(1 / c)];
      })) + '<p class="small muted">Signups and churn shown here multiply the usual figures. They are recalculated every day from yesterday\'s limits, prices and models.</p>';
      var win = function (a) { return a ? '<span class="nowrap">' + U.dayToIso(a[0]) + '</span><span class="muted small block nowrap">to ' + U.dayToIso(a[1]) + "</span>" : "-"; };
      U.$("[data-live=rivals]", el).innerHTML = H.table(["Lab", "Best model", "Consumer", "API, 1M tok", W.term("At the limit", "reported"), "Next model", "Price cut"], w.rivals.map(function (r) {
        var def = Wd.rivalDef(r.id), cut = r.priceMult < def.priceMult * 0.97, rep = Wd.reported(r);
        var lo = Math.max(0, Math.round((rep - 0.04) * 100)), hi = Math.round((rep + 0.04) * 100);
        return ['<strong class="nowrap">' + esc(def.name) + "</strong>", Wd.rivalCap(s, r).toFixed(1),
          "€" + Math.round(D.SECTOR.consumer.priceRef * r.priceMult) + (cut ? ' <span class="tag">price cut</span>' : ""),
          "€" + (D.SECTOR.api.priceRef * r.priceMult).toFixed(2), lo + "% to " + hi + "%" + '<span class="muted small block">' + genText(def.generosity) + " limits, reported</span>",
          win(r.relWin), win(r.cutWin)];
      })) + '<ul class="small">' + w.rivals.map(function (r) { var def = Wd.rivalDef(r.id); return "<li><strong>" + esc(def.name) + "</strong>: " + esc(def.desc) + "</li>"; }).join("") + "</ul>" +
        '<p class="small muted">The market frontier is ' + s.frontier.toFixed(1) + ". Expected dates come from analysts and announcements: each event happens inside its window. Price cuts fade back over a few months.</p>";
    }
  };

  /* ================= Company ================= */
  Panels.company = {
    render: function (el, s) {
      var w = Wd.init(s), fo = Y.Actions.fundingOffer(s), sla = w.sla.level;
      var root = H.root(el, "Company", "Who owns the company, what the board expects, and what enterprise and partner contracts promise.");
      var slaOpts = D.SLA_LEVELS.map(function (l) { return { value: l.id, label: l.name, sub: l.uptime ? Math.round(l.credit * 100) + "% credit" : "no credits" }; });
      root.insertAdjacentHTML("beforeend",
        '<div class="bal" data-min="380">' +
          H.card("Ownership", '<div data-live="own"></div>') +
          H.card("Board", '<div data-live="board"></div>') +
        "</div>" +
        H.card("Funding",
          "<p>" + (fo.available ? "Investors offer <strong>" + U.fmtMoney(fo.amount) + "</strong> at a valuation of " + U.fmtMoney(fo.valuation) + ". The founders would give up " + U.fmtPct(fo.dilution, 1) +
            " of the company" + (fo.down ? ', and this is a <span class="bad">' + W.term("down round", "downRound") + "</span>" : "") + "." : "The next funding round is possible in " + fo.daysLeft + " days.") +
          " Each round brings a new " + W.term("board target", "board") + ".</p>" +
          '<div class="row">' + H.actBtn("Raise funding", 'data-a="fund"' + (fo.available ? "" : " disabled"), "", "fund") + "</div>" +
          '<div data-live="rounds"></div>') +
        H.card("Service-level contracts",
          "<p>A " + W.term("service-level promise", "sla") + " makes Enterprise API customers and partner organizations more willing to sign and renew. Each month uptime is measured; below the promise, customers get service credits on that month's bill.</p>" +
          '<div class="field"><span>Uptime promise</span>' + W.choices("sla", slaOpts, sla, null, "seg") + "</div>" +
          '<p class="small" id="sla-desc"></p>' +
          '<div class="row">' + H.actBtn("Apply promise", 'data-a="sla"', undefined, "sla") + "</div>" +
          '<div data-live="sla"></div>'));
      var desc = function () {
        var l = D.SLA[W.pickValue(root, "sla")];
        U.$("#sla-desc", root).textContent = l.desc + (l.uptime ? " Credits: " + Math.round(l.credit * 100) + "% of that month's API and partner revenue per percentage point below the promise, up to 50%. Signups ×" + l.attract.toFixed(2) + " for API and partners." : "");
      };
      root.addEventListener("pick", function (ev) { if (ev.detail.name === "sla") { UI.markDirty("company", W.pickValue(root, "sla") !== w.sla.level); desc(); } });
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "fund") UI.act("Funding raised", function () { return Y.Actions.raiseFunding(s); }, "fund");
        else if (a === "sla") { var v = W.pickValue(root, "sla"); UI.act("Service-level promise changed", function () { return Wd.setSla(s, v); }, "sla"); }
      });
      desc();
      H.guard(root, '[data-a="sla"]', function () { return W.pickValue(root, "sla") !== w.sla.level; });
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var own = U.$("[data-live=own]", el);
      if (!own || (!force && s.hour % 6)) return;
      var w = Wd.init(s), b = w.board, val = Wd.valuation(s), t = b.target, day = Math.floor(s.hour / 24);
      own.innerHTML = H.table(["Measure", "Value"], [
        ["Founders", '<span class="' + (b.founder < 0.5 ? "bad" : "") + '">' + U.fmtPct(b.founder, 1) + "</span>"], ["Investors", U.fmtPct(1 - b.founder, 1)],
        ["Valuation today", U.fmtMoney(val)], ["Last post-money valuation", b.lastPost ? U.fmtMoney(b.lastPost) : "-"], ["Rounds raised", String(b.rounds)]
      ]) + (b.founder < 0.5 ? '<p class="small bad">The founders no longer hold a majority. Two missed board targets in a row let the board replace them.</p>' : "");
      var prog = "";
      if (t && t.kind === "growth") prog = U.fmtNum(Sim.totalUsers(s)) + " of " + U.fmtNum(t.goal) + " users";
      else if (t) prog = "30-day profit: " + U.fmtMoney(Wd.profit30(s));
      U.$("[data-live=board]", el).innerHTML = "<p>" + esc(Wd.targetText(t)) + "</p>" + H.table(["Measure", "Value"], [
        ["Progress", prog || "-"], ["Days left", t ? String(Math.max(0, t.due - day)) : "-"], ["Missed in a row", String(b.misses)],
        ["Valuation multiple", Math.round(10 * b.mult) + "× revenue"]
      ]);
      U.$("[data-live=rounds]", el).innerHTML = b.history.length ? H.table(["Date", "Raised", "Valuation", "Dilution", ""], b.history.map(function (r) {
        return [U.dayToIso(r.day), U.fmtMoney(r.amount), U.fmtMoney(r.pre), U.fmtPct(r.dilution, 1), r.down ? '<span class="tag bad">down round</span>' : ""];
      })) : "";
      var sla = w.sla, lv = D.SLA[sla.level];
      U.$("[data-live=sla]", el).innerHTML = H.table(["Measure", "Value"], [
        ["Current promise", esc(lv.name)], ["Uptime this month so far", U.fmtPct(Wd.uptime(s), 2)], ["Month ends", U.dayToIso(sla.start + 30)],
        ["Last month", sla.last ? U.fmtPct(sla.last.uptime, 2) + (sla.last.met === false ? ' <span class="bad">missed, credits ' + U.fmtMoney(sla.last.refund) + "</span>" : sla.last.met ? ' <span class="good">met</span>' : "") : "-"],
        ["Service credits paid", U.fmtMoney(sla.paid)],
        ["Renewals", sla.missDays > 0 ? '<span class="bad">churn ×1.5 for ' + sla.missDays + " more days</span>" : sla.metDays > 0 && sla.level !== "none" ? '<span class="good">churn ×0.85</span>' : "normal"]
      ]);
    }
  };

  /* ================= Trust and safety ================= */
  Panels.trust = {
    render: function (el, s) {
      var w = Wd.init(s), pv = w.privacy, ab = w.abuse;
      var root = H.root(el, "Trust and safety", "A public safety commitment, outside evaluations of models, dangerous-behavior reports, data and privacy settings, and abuse detection.");
      var tabs = [{ id: "safety", label: "Safety reviews" }, { id: "privacy", label: "Data and privacy" }, { id: "abuse", label: "Abuse and fraud" }];
      var opt = function (list, sub) { return list.map(function (o) { return { value: o.id, label: o.name, sub: sub ? sub(o) : "" }; }); };
      root.insertAdjacentHTML("beforeend",
        W.localTabs("trust-tabs", tabs) +
        W.pane("trust-tabs", "safety",
          H.card("Public safety commitment",
            '<div class="field"><span>' + W.term("Commitment", "commitment") + "</span>" + W.choices("commit", opt(D.SAFETY_COMMITS), w.safety.commit, null, "seg") + "</div>" +
            '<p class="small" id="commit-desc"></p>' +
            '<div class="row">' + H.actBtn("Apply commitment", 'data-a="commit"', undefined, "commit") + "</div>") +
          H.card("External evaluations", '<p class="muted small">An ' + W.term("external evaluation", "evaluation") + " takes " + D.EVAL.days + " days. Trust and safety staff make findings less likely.</p>" + '<div data-live="evals"></div>') +
          H.card("Dangerous-behavior reports", '<div data-live="reports"></div>')) +
        W.pane("trust-tabs", "privacy",
          H.card("Data and privacy settings",
            '<div class="field"><span>' + W.term("Retention", "retention") + "</span>" + W.choices("ret", opt(D.RETENTION), pv.retention, null, "seg") + "</div>" +
            '<div class="field"><span>Train on user conversations</span>' + W.choices("train", opt(D.TRAIN_DATA, function (o) { return o.bonus ? "+" + o.bonus + " cap." : ""; }), pv.train, null, "seg") + "</div>" +
            '<label class="check"><input type="checkbox" id="pv-res"' + (pv.residency ? " checked" : "") + "> Keep regulated customers' data in their own region (" + W.term("data residency", "residency") + ")</label>" +
            '<p class="small" id="pv-desc"></p>' +
            '<div class="row">' + H.actBtn("Apply privacy settings", 'data-a="privacy"', undefined, "privacy") + "</div>") +
          H.card("Privacy status", '<div data-live="privacy"></div>')) +
        W.pane("trust-tabs", "abuse",
          H.card("Abuse detection",
            "<p>Shared accounts, resellers and bots add traffic that pays little or nothing. Detection removes part of it and wrongly flags some honest users, who complain and leave.</p>" +
            '<div class="field"><span>Detection</span>' + W.choices("detect", opt(D.ABUSE_DETECT, function (o) { return o.catch ? "catches " + Math.round(o.catch * 100) + "%" : ""; }), ab.detect, null, "seg") + "</div>" +
            '<p class="small" id="ab-desc"></p>' +
            '<div class="row">' + H.actBtn("Apply detection", 'data-a="abuse"', undefined, "abuse") + "</div>") +
          H.card("Abuse status", '<div data-live="abuse"></div>')));
      var descs = function () {
        U.$("#commit-desc", root).textContent = D.SAFETY_COMMIT[W.pickValue(root, "commit")].desc;
        var r = D.RETENTION.filter(function (o) { return o.id === W.pickValue(root, "ret"); })[0], tr = D.TRAIN_DATA.filter(function (o) { return o.id === W.pickValue(root, "train"); })[0];
        U.$("#pv-desc", root).textContent = "Retention: " + r.desc + " Training: " + tr.desc + (U.$("#pv-res", root).checked ? " Residency costs about " + U.fmtMoney(5000 + Sim.sectorUsers(s, "regulated") * 0.002) + " per day." : " Without residency, regulated customers sign up 40% less and leave 30% more often.");
        U.$("#ab-desc", root).textContent = D.ABUSE_DETECT_BY_ID[W.pickValue(root, "detect")].desc;
        UI.markDirty("trust", W.pickValue(root, "commit") !== w.safety.commit || W.pickValue(root, "ret") !== pv.retention || W.pickValue(root, "train") !== pv.train ||
          U.$("#pv-res", root).checked !== pv.residency || W.pickValue(root, "detect") !== ab.detect);
      };
      root.addEventListener("pick", descs);
      root.addEventListener("change", function (ev) { if (ev.target.id === "pv-res") descs(); });
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a"), id = b.getAttribute("data-id");
        if (a === "commit") { var c = W.pickValue(root, "commit"); UI.act("Safety commitment changed", function () { return Wd.setCommit(s, c); }, "commit"); }
        else if (a === "eval") UI.act("External evaluation ordered", function () { return Wd.orderEval(s, id); }, "eval");
        else if (a === "privacy") {
          var o = { retention: W.pickValue(root, "ret"), train: W.pickValue(root, "train"), residency: U.$("#pv-res", root).checked };
          UI.act("Privacy settings changed", function () { return Wd.setPrivacy(s, o); }, "privacy");
        } else if (a === "abuse") { var d = W.pickValue(root, "detect"); UI.act("Abuse detection changed", function () { return Wd.setDetect(s, d); }, "abuse"); }
      });
      descs();
      H.guard(root, '[data-a="commit"]', function () { return W.pickValue(root, "commit") !== w.safety.commit; });
      H.guard(root, '[data-a="privacy"]', function () { return W.pickValue(root, "ret") !== pv.retention || W.pickValue(root, "train") !== pv.train || U.$("#pv-res", root).checked !== pv.residency; });
      H.guard(root, '[data-a="abuse"]', function () { return W.pickValue(root, "detect") !== ab.detect; });
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var ev = U.$("[data-live=evals]", el);
      if (!ev || (!force && s.hour % 3)) return;
      var w = Wd.init(s), day = Math.floor(s.hour / 24), pv = w.privacy, ab = w.abuse;
      var models = s.models.filter(function (m) { return m.status !== "retired"; });
      ev.innerHTML = models.length ? H.table(["Model", "Tier", "Status", "Evaluation", "Action"], models.map(function (m) {
        var busy = m.eval && (m.eval.status === "running" || m.eval.status === "fixing");
        var cls = Wd.evalPassed(m) ? "good" : m.eval && m.eval.status === "waived" ? "bad" : "";
        return ["<strong>" + esc(m.name) + "</strong>", esc(D.TIER[m.tier].label), esc(m.status), '<span class="' + cls + '">' + esc(Wd.evalLabel(m)) + "</span>",
          busy || Wd.evalPassed(m) ? "-" : H.actBtn("Evaluate (" + U.fmtMoney(Wd.evalCost(m)) + ")", 'data-a="eval" data-id="' + m.id + '"', "small", "eval")];
      })) : '<p class="muted">No models yet.</p>';
      U.$("[data-live=reports]", el).innerHTML = w.safety.reports.length ? H.table(["Date", "Model", "Category", "Source", "Outcome"], w.safety.reports.slice(0, 15).map(function (r) {
        var cat = D.CATEGORIES.filter(function (c) { return c.id === r.cat; })[0];
        return [U.dayToIso(r.day), esc(r.name), esc(cat ? cat.name : r.cat), esc(r.source), '<span class="' + (r.status === "public" ? "bad" : "") + '">' + esc(r.status) + "</span>"];
      })) : '<p class="muted">No reports yet. Unevaluated and larger models draw more of them.</p>';
      var lg = Y.Legal.init(s), ult = lg.ultimatums.filter(function (u) { return u.kind === "privacy"; })[0];
      U.$("[data-live=privacy]", el).innerHTML = (pv.train === "optout" ? '<p class="bad"><strong>Illegal:</strong> training on conversations without consent breaks the Data Protection Act.' + (ult ? " Regulator deadline: " + U.dayToIso(ult.deadline) + "." : "") + "</p>" : "") +
        H.table(["Measure", "Value"], [["Retention", esc(Wd.retention(s).name)], ["Training on conversations", esc(Wd.trainDef(s).name)], ["Data residency", pv.residency ? "on, " + U.fmtMoney(Wd.residencyCost(s)) + " per day" : "off"],
          ["Breaches so far", String(pv.breaches)]]);
      var lv = ab.level, caught = Wd.caught(s), det = Wd.detect(s);
      U.$("[data-live=abuse]", el).innerHTML = H.table(["Measure", "Value"], [
        [W.term("Abuse level", "abuse"), U.fmtPct(lv, 1) + " of accounts"], ["Caught by detection", U.fmtPct(caught, 0)],
        ["Extra traffic on free plans", "+" + U.fmtPct(lv * (1 - caught) * 3, 1)], ["Extra traffic on paid plans", "+" + U.fmtPct(lv * (1 - caught), 1)],
        ["Honest users flagged", U.fmtPct(det.fp, 1) + " of active users"], ["Detection cost", U.fmtMoney(Wd.detectCost(s)) + " per day"], ["Reseller accounts banned", U.fmtNum(ab.banned)]
      ]);
    }
  };
})();
