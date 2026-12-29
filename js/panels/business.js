/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Business panels: dashboard, plans and limits, limit advisor, promotions and resets. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, A = Y.Actions, UI = Y.UI, C = Y.Charts, P = Y.Player, W = Y.W, H = Y.PH;
  var esc = U.esc;
  var Panels = (Y.Panels = Y.Panels || {});

  /* ================= Dashboard ================= */
  Panels.dashboard = {
    /* Every scheduled or expected event, soonest first: one calendar so nothing arrives unannounced. */
    upcoming: function (s) {
      var day = Math.floor(s.hour / 24), out = [], w = s.world, Wd = Y.World;
      var add = function (d, text, go, exact) { if (d >= day) out.push({ day: Math.floor(d), text: text, go: go, approx: exact === false }); };
      var clen = Y.Ending.length(s);
      if (clen) add(clen, "Final review of the campaign", null);
      add(s.player.resetDay, "Your action budget refills" + (s.player.pendingPlan ? " and your player plan changes" : ""), null);
      var g = s.flags.graceHours;
      if (g && s.hour < g + 24) add(Math.floor((g + 24) / 24), "Complaint grace period ends", null);
      if (s.rules.forgiving && day < 30) add(30, "Forgiving start ends", "settings");
      s.rentals.forEach(function (r) { if (r.endDay !== null) add(r.endDay, U.fmtInt(r.gpus) + " reserved GPUs " + (r.autoRenew ? "renew" : "go back to the provider"), "infra"); });
      s.dcs.forEach(function (d) { if (d.status === "building") add(day + Math.ceil(d.hoursLeft / 24), d.name + " comes online", "infra"); });
      if (s.training) {
        var tr = s.training, rate = tr.gpus / 24 * Wd.avgPerf(s);
        if (rate > 0) add(Math.floor((s.hour + (tr.needed - tr.progress) / rate) / 24), "Training of " + tr.name + " finishes", "models", false);
      }
      var ra = s.research.active, rr = Sim.researchRate(s);
      if (ra && rr > 0) add(Math.floor((s.hour + (D.RES[ra].cost - (s.research.partial[ra] || 0)) / rr) / 24), "Research finishes: " + D.RES[ra].name, "research", false);
      (s.schedules || []).forEach(function (sc) {
        if (!sc.started && !sc.ended) add(sc.start, "Promotion starts: " + sc.name, "promotions");
        if (!sc.ended) add(sc.end + 1, "Promotion ends: " + sc.name, "promotions");
      });
      var lf = s.flags.lastFunding + 45;
      if (lf > day) add(lf, "Next funding round possible", "company");
      if (w) {
        if (w.board.target) add(w.board.target.due, "Board target due: " + Wd.targetText(w.board.target).replace(/ by \d{4}-\d{2}-\d{2}\.$/, ""), "company");
        add(w.sla.start + 30, "Uptime measured for service credits", "company");
        add(Math.ceil((day + 1) / 30) * 30, "Carbon report", "infra");
        add(w.supply.nextGen, "Next GPU generation (expected)", "infra", false);
        Object.keys(w.supply.exportUntil).forEach(function (r) { add(w.supply.exportUntil[r], "Export rule ends: " + D.REGION[r].name, "infra"); });
        s.models.forEach(function (m) { if (m.eval && (m.eval.status === "running" || m.eval.status === "fixing")) add(m.eval.until, "Evaluation result: " + m.name, "trust"); });
        w.rivals.forEach(function (r) {
          var nm = Wd.rivalDef(r.id).name;
          if (r.relWin) add(r.relWin[0], nm + " model expected by " + U.dayToIso(r.relWin[1]), "market", false);
          if (r.cutWin) add(r.cutWin[0], nm + " price cut possible until " + U.dayToIso(r.cutWin[1]), "market", false);
        });
      }
      (s.openSource.pending || []).forEach(function (p) { var m = Sim.model(s, p.modelId); add(p.day, "Open weights published: " + (m ? m.name : "a model"), "models"); });
      var lg = s.legal;
      if (lg) {
        lg.cases.forEach(function (c) { add(c.trial, "Trial: " + c.title, "legal"); });
        lg.ultimatums.forEach(function (u) { add(u.deadline, "Regulator deadline: " + u.title, "legal"); });
        if (lg.suspendUntil > day) add(lg.suspendUntil, "Signup suspension ends", "legal");
      }
      out.sort(function (a, b) { return a.day - b.day; });
      return out;
    },
    render: function (el, s) {
      var root = H.root(el, "Dashboard", "Yesterday's figures unless marked live. Drag a card by its handle to rearrange the dashboard.", H.rangeTools() + '<button type="button" class="btn small" data-a="dashreset" title="Put the cards back in their original order">Reset layout</button>');
      var sectorLegend = C.legend(D.SECTORS.map(function (x, i) { return { name: x.name, color: C.color(i) }; }));
      var causeLegend = C.legend(D.CAUSES.map(function (x, i) { return { name: x.name, color: C.color(i) }; }));
      /* Dashboard cards can be dragged into any order; the order is saved on this device. */
      var cards = {
        demand: H.card("Demand and capacity", '<div data-live="demand"></div>'),
        goals: H.card("Goals", '<div data-live="goals"></div>'),
        upcoming: H.card("Upcoming", '<p class="muted small">Everything with a date: deadlines, renewals, results and what analysts expect from rivals. Dates for rivals are windows, since their plans are only known in outline.</p><div data-live="upcoming"></div>'),
        "ch-users": H.chartCard("ch-users", "Users by sector", sectorLegend),
        "ch-hit": H.chartCard("ch-hit", "Share of users hitting a limit", sectorLegend),
        "ch-causes": H.chartCard("ch-causes", "Complaints by cause", causeLegend),
        "ch-cash": H.chartCard("ch-cash", "Cash and daily profit", C.legend([{ name: "Cash", color: C.color(0) }, { name: "Daily profit ×30", color: C.color(1) }])),
        "ch-load": H.chartCard("ch-load", "Compute load", C.legend([{ name: "Average", color: C.color(0) }, { name: "Peak hour", color: C.color(1) }]), "Dashed line: 100% of serving capacity."),
        "ch-cap": H.chartCard("ch-cap", "Capability against the market", C.legend([{ name: "Best released model", color: C.color(0) }, { name: "Market frontier", color: C.color(1) }, { name: "Reputation", color: C.color(2) }])),
        sectors: H.card("Sectors", '<div data-live="sectors"></div>'),
        events: H.card("Recent events", '<div data-live="events"></div><div class="row"><button type="button" class="btn" data-a="log">Open the event log</button></div>')
      };
      var wide = { upcoming: 1, sectors: 1 };
      var ids = W.sortOrder("dash", Object.keys(cards));
      root.insertAdjacentHTML("beforeend",
        '<div class="kpis bal" data-min="150" data-live="kpis"></div>' +
        '<div class="dash-grid" data-sortable="dash" data-masonry>' + ids.map(function (id) {
          return cards[id].replace('<section class="card', '<section data-sort-id="' + id + '" class="card' + (wide[id] ? " dash-wide" : ""));
        }).join("") + "</div>");
      root.addEventListener("click", function (ev) {
        var g = ev.target.closest("[data-go]");
        if (g) { UI.go(g.getAttribute("data-go")); return; }
        if (ev.target.closest("[data-a=log]")) UI.go("log");
        if (ev.target.closest("[data-a=dashreset]")) { W.resetSort("dash"); UI.refresh(); }
      });
      this.update(root, s, true);
      var self = this;
      setTimeout(function () { self.charts(root, s); }, 0);
    },
    update: function (el, s, force) {
      var L = s.live || {}, last = UI.lastDay(s);
      var paid = 0, total = Sim.totalUsers(s);
      D.SECTORS.forEach(function (sec) {
        Object.keys(s.users[sec.id]).forEach(function (pid) { var p = Sim.plan(s, pid); if (p && p.price > 0) paid += s.users[sec.id][pid]; });
      });
      var k = U.$("[data-live=kpis]", el);
      if (!k) return;
      var kp = [
        ["Cash", U.fmtMoney(s.money), s.money < 0 ? "bad" : "", "Money in the bank. Fourteen days below zero means bankruptcy."],
        ["Profit yesterday", last ? U.fmtMoney(last.revenue - last.cost) : "-", last && last.revenue < last.cost ? "bad" : "good", last ? "Revenue " + U.fmtMoney(last.revenue) + " minus costs " + U.fmtMoney(last.cost) + " yesterday." : ""],
        ["Revenue (live)", U.fmtMoney((L.revenue || 0) * 24) + "/day", "", "This hour's revenue, scaled to a full day."],
        ["Users", U.fmtNum(total), "", "Users and organizations across every sector: " + U.fmtInt(total) + "."],
        ["Paying", U.fmtPct(total ? paid / total : 0), "", U.fmtInt(paid) + " users are on a plan with a price above zero."],
        [W.term("Load", "load") + " (live)", U.fmtPct(L.util || 0, 0), L.util > 1 ? "bad" : L.util > 0.85 ? "warn" : "", "Serving demand this hour as a share of serving capacity."],
        [W.term("Reputation", "rep"), s.rep.toFixed(1), s.rep < 30 ? "bad" : "", "From 0 to 100. Drives signups and churn; at 0 you lose."],
        [W.term("Complaint rate", "complaintRate"), last ? last.perK.toFixed(2) : "-", last && last.perK > 1.8 ? "bad" : "", last ? U.fmtInt(last.complaintsTotal) + " complaints yesterday, per 1,000 users. Reputation falls above about 1.8." : ""],
        [W.term("Hit a limit", "hit"), last ? U.fmtNum(last.hitUsers) + " (" + U.fmtPct(last.hitShare) + ")" : "-", "", "Users who reached a usage limit at least once yesterday, and their share of all users."],
        ["Support backlog", U.fmtNum(Math.round(s.backlog)), s.backlog > total / 200 ? "warn" : "", "Support tickets waiting for an answer. A large backlog costs reputation."]
      ];
      var key = kp.map(function (x) { return x[1]; }).join("|");
      if (force || this._k !== key) {
        this._k = key;
        k.innerHTML = kp.map(function (x) { return '<div class="kpi ' + x[2] + '"><span class="k">' + x[0] + '</span><span class="v">' + W.term(x[1], null, x[3]) + "</span></div>"; }).join("");
      }
      if (!force && !UI.dayChangedFor("dashboard")) return;
      var rows = H.served(s).map(function (sec) {
        var n = Sim.sectorUsers(s, sec.id), pd = 0;
        Object.keys(s.users[sec.id]).forEach(function (pid) { var p = Sim.plan(s, pid); if (p && p.price > 0) pd += s.users[sec.id][pid]; });
        var entry = Sim.entryPlan(s, sec.id);
        return [esc(sec.name), H.users(sec, n), U.fmtPct(n ? pd / n : 0), last ? U.fmtPct(last.hit[sec.id]) : "-", U.fmtNum(last ? last.complaintsBySector[sec.id] : 0), H.topCause(s, sec.id), entry ? esc(entry.name) : '<span class="bad">no plan</span>'];
      });
      U.$("[data-live=sectors]", el).innerHTML = H.table(["Sector", "Users", "Paying", W.term("Hit a limit", "hit"), "Complaints", "Top cause", "Entry plan"], rows);
      U.$("[data-live=events]", el).innerHTML = H.logList(s.log.slice(0, 6), true);
      U.$("[data-live=demand]", el).innerHTML = this.demand(s);
      U.$("[data-live=goals]", el).innerHTML = this.goals(s);
      var day = Math.floor(s.hour / 24), up = this.upcoming(s).slice(0, 12);
      U.$("[data-live=upcoming]", el).innerHTML = up.length ? H.table(["Date", "In", "Event", ""], up.map(function (x) {
        return ['<span class="nowrap">' + (x.approx ? "about " : "") + U.dayToIso(x.day) + "</span>", x.day === day ? "today" : (x.day - day) + " d", esc(x.text),
          x.go ? '<button type="button" class="btn small" data-go="' + x.go + '">Open</button>' : ""];
      })) : '<p class="muted">Nothing scheduled.</p>';
      if (!force) this.charts(el, s);
    },
    /* 7-day peak-load forecast including construction, training runs and expiring rentals. */
    forecast: function (s) {
      var hist = s.history, last = hist[hist.length - 1];
      if (!last) return [];
      var capNow = Sim.servingCapacity(s);
      var needPeak = last.utilMax * capNow;
      var bi = Math.max(0, hist.length - 8), back = hist[bi];
      var span = Math.max(1, hist.length - 1 - bi);
      var g = back && back.totalUsers > 0 ? Math.pow(Math.max(0.5, last.totalUsers / back.totalUsers), 1 / span) : 1;
      g *= 1.0025;
      var eng = Sim.engBonus(s), out = [], today = Math.floor(s.hour / 24);
      for (var d = 1; d <= 7; d++) {
        var cap = capNow;
        s.dcs.forEach(function (dc) { if (dc.status === "building" && dc.hoursLeft <= d * 24) cap += dc.gpus * eng; });
        if (s.training) { var left = (s.training.needed - s.training.progress) / (s.training.gpus / 24); if (left <= d * 24) cap += s.training.gpus * eng; }
        s.rentals.forEach(function (r) { if (r.endDay !== null && !r.autoRenew && r.endDay <= today + d) cap -= r.gpus * eng; });
        var trend = 1;
        s.dyn.trends.forEach(function (t) { if (t.days < d && t.demand) trend /= Math.pow(t.demand, 0.5); });
        var need = needPeak * Math.pow(g, d) * trend;
        out.push({ day: today + d, load: cap > 0 ? need / cap : 9 });
      }
      return out;
    },
    demand: function (s) {
      var rows = H.served(s).map(function (sec) {
        var tr = s.dyn.trends.filter(function (t) { return t.sectors.indexOf(sec.id) >= 0; });
        return [esc(sec.name), "×" + (s.dyn.creep[sec.id] || 1).toFixed(2), "×" + Sim.demandMult(s, sec.id).toFixed(2),
          tr.length ? tr.map(function (t) { return '<span class="tag">' + esc(t.name) + ", " + t.days + " d</span>"; }).join(" ") : '<span class="muted">none</span>'];
      });
      var fc = this.forecast(s);
      var warn = fc.filter(function (f) { return f.load > 0.9; })[0];
      /* Two subgroups as tabs, so the card stays short: the 7-day forecast first, usage by sector second. */
      if (!W.tabState["demand-tabs"]) W.tabState["demand-tabs"] = "forecast";
      var worst = fc.reduce(function (m, f) { return Math.max(m, f.load); }, 0);
      return W.localTabs("demand-tabs", [{ id: "forecast", label: "Peak forecast", badge: fc.length ? U.fmtPct(worst, 0) : "" }, { id: "sectors", label: "Usage by sector" }]) +
        '<div class="tab-stack">' + W.pane("demand-tabs", "sectors", '<p class="small">Usage per user grows slowly over time; trends add temporary swings.</p>' +
        H.table(["Sector", "Usage vs day 1", "With trends", "Trends"], rows)) +
        W.pane("demand-tabs", "forecast", (fc.length ? "<h3>Peak load, next 7 days</h3>" + '<div class="forecast-strip">' + fc.map(function (f) {
          var cls = f.load > 1 ? "bad" : f.load > 0.9 ? "warn" : "good";
          return '<div class="fc ' + cls + '"><span class="k">' + U.DOW[U.dow(f.day)] + '</span><span class="bar"><i style="height:' + Math.min(100, f.load * 70).toFixed(0) + '%"></i></span><span class="v">' + U.fmtPct(f.load, 0) + "</span></div>";
        }).join("") + "</div>" +
        (warn ? '<p class="' + (warn.load > 1 ? "bad" : "warn") + ' small">Peak load reaches ' + U.fmtPct(warn.load, 0) + " on " + U.fmtDate(warn.day) + ". Rent GPUs, build, pause training or tighten peak limits before then.</p>" : '<p class="muted small">Enough headroom for the next week, if the forecast holds.</p>') : '<p class="muted small">The forecast appears after the first day.</p>')) + "</div>";
    },
    goals: function (s) {
      var E = Y.Ending, day = Math.floor(s.hour / 24), len = E.length(s), sg = E.scenarioGoal(s), wg = E.winGoal(s);
      var rows = [["Length", len ? "day " + (day + 1) + " of " + len + ', final review on <span class="nowrap">' + U.dayToIso(len) + "</span>" : "endless"], ["Win by", esc(wg.desc)]]
        .concat(E.progress(s).map(function (x) { return [esc(x[0]), esc(x[1])]; }));
      if (sg) rows.push(["Scenario goal", esc(sg.text) + (s.flags.scenarioDone !== undefined ? ' <span class="good">Reached.</span>' : "")]);
      var camp = H.table(["", ""], rows.map(function (r) { return ['<strong class="nowrap">' + r[0] + "</strong>", r[1]]; }));
      /* Subgroups as tabs, so the card stays short: the campaign, then each goal group with its progress. */
      var groups = {}, order = [];
      D.GOALS.forEach(function (g) { if (!groups[g.group]) { groups[g.group] = []; order.push(g.group); } groups[g.group].push(g); });
      var tabs = [{ id: "campaign", label: "Campaign" }].concat(order.map(function (gr) {
        var done = groups[gr].filter(function (g) { return s.goals.indexOf(g.id) >= 0; }).length;
        return { id: "g-" + gr.toLowerCase().replace(/\W+/g, "-"), label: gr, badge: done + "/" + groups[gr].length };
      }));
      if (!W.tabState["goal-tabs"]) W.tabState["goal-tabs"] = "campaign";
      return W.localTabs("goal-tabs", tabs) + '<div class="tab-stack">' + W.pane("goal-tabs", "campaign", camp) + order.map(function (gr, i) {
        return W.pane("goal-tabs", tabs[i + 1].id, '<ul class="checklist">' + groups[gr].map(function (g) {
          var done = s.goals.indexOf(g.id) >= 0;
          return '<li class="' + (done ? "done" : "") + '"><span class="tick" aria-hidden="true">' + (done ? "✓" : "") + "</span>" +
            (g.panel && !done ? '<button type="button" class="link goal" data-go="' + g.panel + '" title="Open ' + esc(UI.navName(g.panel)) + '">' + esc(g.name) + "</button>" : "<span>" + esc(g.name) + "</span>") +
            (done ? '<span class="sr-only"> (done)</span>' : "") + "</li>";
        }).join("") + "</ul>");
      }).join("") + "</div>";
    },
    charts: function (el, s) {
      var hist = H.hist(s), lb = H.labels(hist);
      var c = function (id) { return U.$("#" + id, el); };
      if (!c("ch-users")) return;
      C.line(c("ch-users"), H.sectorSeries(hist, function (x, id) { return x.users[id]; }), lb);
      C.line(c("ch-hit"), H.sectorSeries(hist, function (x, id) { return x.hit[id]; }), lb, function (v) { return U.fmtPct(v, 0); });
      C.stacked(c("ch-causes"), H.causeSeries(hist), lb);
      C.line(c("ch-cash"), [{ name: "Cash", data: hist.map(function (x) { return x.money; }) }, { name: "Profit ×30", data: hist.map(function (x) { return (x.revenue - x.cost) * 30; }) }], lb, U.fmtMoney);
      C.line(c("ch-load"), [{ name: "Average", data: hist.map(function (x) { return x.util; }) }, { name: "Peak", data: hist.map(function (x) { return x.utilMax; }) }], lb, function (v) { return U.fmtPct(v, 0); }, { refLine: 1, max: 1.1 });
      C.line(c("ch-cap"), [{ name: "Best released", data: hist.map(function (x) { return x.bestCap; }) }, { name: "Frontier", data: hist.map(function (x) { return x.frontier; }) }, { name: "Reputation", data: hist.map(function (x) { return x.rep; }) }], lb, function (v) { return v.toFixed(0); });
    }
  };

  /* ================= Plans and limits ================= */
  UI.planSel = null;
  Panels.plans = {
    render: function (el, s) {
      var self = this;
      if (s.plans.length && (!UI.planSel || !Sim.plan(s, UI.planSel))) UI.planSel = s.plans[0].id;
      var plan = s.plans.length ? Sim.plan(s, UI.planSel) : null;
      var root = H.root(el, "Plans and limits",
        "Each plan has a price, the sectors it is offered to, the model it serves and its " + W.term("usage limits", "window") + ". Billing can be a subscription with rolling limits, usage-based, or a flat fee with only a monthly fair-use cap. Amounts accept k, M and B (for example 600k or 4M).");
      var subs = s.plans.filter(function (p) { return p.type !== "api"; });
      var flatCount = subs.filter(function (p) { return p.type === "flat"; }).length;
      root.insertAdjacentHTML("beforeend", H.card("Billing model",
        "<p>Flat fee is how chat subscriptions worked before rolling limits: users pay a fixed price and use what they like, up to an optional monthly fair-use cap. They use about 15% more, nobody hits a 5-hour window, and your costs rise. Moving users from a flat fee back to rolling limits makes them angry.</p>" +
        '<div class="row wrap"><span class="small">' + flatCount + " of " + subs.length + " subscription plans use a flat fee.</span>" +
        H.actBtn("All subscriptions to flat fee", 'data-a="allflat"' + (subs.length && flatCount < subs.length ? "" : " disabled"), "", "billing") +
        H.actBtn("All subscriptions to rolling limits", 'data-a="allroll"' + (flatCount ? "" : " disabled"), "", "billing") + "</div>" +
        "<p>Extra usage lets subscribers keep going past a limit for a price, either at your API price or at a separate credit price per plan. " + (s.extraUsage.enabled ? "It is <strong>on</strong>." : "It is <strong>off</strong>: plans set to extra usage block at the limit.") + "</p>" +
        '<div class="row">' + H.actBtn(s.extraUsage.enabled ? "Turn extra usage off" : "Turn extra usage on", 'data-a="extra"', "", "extra") + "</div>"));

      if (!plan) {
        root.insertAdjacentHTML("beforeend", '<section class="card no-collapse">' + H.empty("No plans yet", "Users can only sign up to plans. Start from a template; you can change every value afterwards.", H.actBtn("Create a plan", 'data-a="new"', undefined, "plan")) + "</section>");
        root.addEventListener("click", function (ev) { if (ev.target.closest("[data-a=new]")) self.newPlanModal(s); });
        return;
      }
      var e = Sim.effects(s);
      var models = s.models.filter(Sim.servable);
      var modelOpts = function (sel, allowNone) {
        var tiers = '<optgroup label="Follow a tier (updates on each release)">' + D.TIERS.map(function (t) {
          var ref = "tier:" + t.id;
          return '<option value="' + ref + '"' + (ref === sel ? " selected" : "") + ">" + esc(Sim.refName(s, ref)) + "</option>";
        }).join("") + "</optgroup>";
        var fixed = '<optgroup label="Pin a specific model">' + models.map(function (m) {
          return '<option value="' + m.id + '"' + (m.id === sel ? " selected" : "") + ">" + esc(m.name) + " (capability " + m.cap.toFixed(0) + ", cost ×" + m.cost + ")</option>";
        }).join("") + "</optgroup>";
        return (allowNone ? '<option value="">None</option>' : "") + tiers + fixed;
      };
      var hours = function (sel) { var o = ""; for (var i = 0; i < 24; i++) o += '<option value="' + i + '"' + (i === sel ? " selected" : "") + ">" + U.fmtHour(i) + "</option>"; return o; };
      var l = plan.limits, pk = plan.peak;
      var lim = function (k, label, termKey) {
        return '<label class="field"><span>' + (termKey ? W.term(label, termKey) : esc(label)) + '</span><input data-f="' + k + '" inputmode="decimal" value="' + H.fmtAmount(l[k]) + '" placeholder="unlimited"><span class="hint" data-hint="' + k + '"></span></label>';
      };
      var tabs = [{ id: "basics", label: "Basics" }, { id: "limits", label: "Limits" }, { id: "peak", label: "Peak hours" }, { id: "atlimit", label: "At the limit" }];
      root.insertAdjacentHTML("beforeend",
        '<div class="split">' +
          '<section class="card plan-list no-collapse"><div class="row between"><h2>Plans</h2>' + H.actBtn("New plan", 'data-a="new"', "", "plan") + '</div><div data-live="planlist"></div></section>' +
          '<section class="card no-collapse"><div class="row between wrap"><h2>Edit: ' + esc(plan.name) + "</h2>" + W.presetBar("tpl", D.PLAN_TEMPLATES, "Load template") + "</div>" +
          '<form class="stack" id="plan-form">' + W.localTabs("plan-tabs", tabs) +
            W.pane("plan-tabs", "basics",
              '<div class="form-grid">' +
                '<label class="field"><span>Name</span><input data-f="name" maxlength="30" value="' + esc(plan.name) + '"></label>' +
                '<label class="field"><span>Billing</span><select data-f="type">' +
                  '<option value="sub"' + (plan.type === "sub" ? " selected" : "") + ">Subscription with rolling limits (€ per month)</option>" +
                  '<option value="flat"' + (plan.type === "flat" ? " selected" : "") + ">Flat fee, fair use only (€ per month)</option>" +
                  '<option value="api"' + (plan.type === "api" ? " selected" : "") + ">Usage-based (€ per 1M tokens)</option></select></label>" +
                '<label class="field"><span>Price (€)</span><input data-f="price" type="number" min="0" step="any" value="' + plan.price + '"></label>' +
                '<label class="field"><span>Model served (' + W.term("tier", "tier") + ' or pinned)</span><select data-f="model">' + modelOpts(plan.model) + "</select></label>" +
                '<div class="field wide"><span>' + W.term("Marketing claim", null, "What the pricing page promises. It comes from a multiplier in the plan name, such as Max 5x, and must say which plan it is compared with. Customers compare it with what they get; the advisor checks it too.") + '</span><div class="row"><output class="claim-mult" data-claim-mult></output><span class="small" data-claim-of>the usage of</span>' +
                  '<select data-f="claim.ref" class="grow" aria-label="Compared with"><option value="">choose a plan</option>' + s.plans.filter(function (p) { return p.id !== plan.id && p.type !== "api"; }).map(function (p) { return '<option value="' + p.id + '"' + (plan.claim && plan.claim.ref === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></div></div>" +
              "</div>" +
              '<fieldset><legend>Offered to</legend><div class="row wrap">' + W.allBox("[data-sector]") + D.SECTORS.map(function (sec) {
                var off = s.rules.sectors.indexOf(sec.id) < 0;
                return '<label class="check' + (off ? " disabled" : "") + '"><input type="checkbox" data-sector="' + sec.id + '"' + (plan.sectors.indexOf(sec.id) >= 0 ? " checked" : "") + (off ? " disabled" : "") + "> " + esc(sec.name) + (off ? " (not served)" : "") + "</label>";
              }).join("") + "</div></fieldset>") +
            W.pane("plan-tabs", "limits",
              '<p class="small" data-flatnote' + (plan.type === "flat" ? "" : " hidden") + ">Flat fee: only the monthly cap applies, as a fair-use limit. The other windows are ignored.</p>" +
              '<div class="form-grid">' + lim("t5", "Tokens per 5 h (rolling)", "t5") + lim("m5", "Messages per 5 h", "m5") + lim("day", "Tokens per day") + lim("week", "Tokens per week") + lim("month", "Tokens per month (fair-use cap on flat fee)") + "</div>" +
              '<p class="muted small">Daily caps reset at 00:00, weekly caps on Monday, monthly caps on the 1st. Leave a field empty for no limit.</p>') +
            W.pane("plan-tabs", "peak",
              '<div class="row wrap">' +
                '<label class="check"><input type="checkbox" data-f="peak.enabled"' + (pk.enabled ? " checked" : "") + "> Tighter limits at peak</label>" +
                '<label class="field inline"><span>From</span><select data-f="peak.start">' + hours(pk.start) + "</select></label>" +
                '<label class="field inline"><span>To</span><select data-f="peak.end">' + hours(pk.end) + "</select></label>" +
                '<label class="field inline"><span>Limits ×</span><input data-f="peak.mult" type="number" min="0.05" max="5" step="0.05" value="' + pk.mult + '"></label>' +
                '<label class="check"><input type="checkbox" data-f="peak.weekdaysOnly"' + (pk.weekdaysOnly ? " checked" : "") + "> Weekdays only</label>" +
              "</div>") +
            W.pane("plan-tabs", "atlimit",
              '<div class="row wrap">' +
                '<label class="check"><input type="radio" name="onlimit" value="block"' + (plan.onLimit === "block" ? " checked" : "") + "> Block until reset</label>" +
                '<label class="check"><input type="radio" name="onlimit" value="overage"' + (plan.onLimit === "overage" ? " checked" : "") + "> Sell " + W.term("extra usage", "overage") + (s.extraUsage.enabled ? "" : " (switched off company-wide)") + "</label>" +
                '<label class="check' + (e.downgrade ? "" : " disabled") + '"><input type="radio" name="onlimit" value="downgrade"' + (plan.onLimit === "downgrade" ? " checked" : "") + (e.downgrade ? "" : " disabled") + "> " + W.term("Downgrade", "downgrade") + " to a smaller model" + (e.downgrade ? "" : " (research Graceful downgrade)") + "</label>" +
              '</div><fieldset><legend>Extra usage price</legend><div class="row wrap">' +
                '<label class="check"><input type="radio" name="xmode" value="api"' + (plan.overageMode !== "manual" ? " checked" : "") + "> Same as the API (€" + Sim.apiPrice(s) + " per 1M tokens)</label>" +
                '<label class="check"><input type="radio" name="xmode" value="manual"' + (plan.overageMode === "manual" ? " checked" : "") + "> Separate credit price</label></div>" +
                '<label class="check"><input type="checkbox" data-f="autoPay"' + (plan.autoPay ? " checked" : "") + "> Bill extra usage automatically</label>" +
                '<p class="hint">Without automatic billing, users stop at the limit and some choose to buy more. Automatic billing suits organizations with a billing agreement, such as enterprise contracts.</p></fieldset>' +
              '<div class="form-grid">' +
                '<label class="field"><span>Credit price (€ per 1M tokens)</span><input data-f="overagePrice" type="number" min="0" step="any" value="' + plan.overagePrice + '"></label>' +
                '<label class="field"><span>Downgrade model</span><select data-f="downgradeModel"' + (e.downgrade ? "" : " disabled data-locked") + ">" + modelOpts(plan.downgradeModel, true) + "</select></label>" +
              "</div>") +
            '<div class="forecast" data-live="forecast"></div>' +
            '<div class="row wrap">' + H.actBtn("Save plan", 'data-a="save"', undefined, "plan") +
              '<button class="btn" type="button" data-a="reset">Discard edits</button>' +
              H.actBtn("Delete plan", 'data-a="delete"', "danger", "plan") + "</div>" +
          "</form></section>" +
        "</div>" +
        '<p class="muted small">Promotions, holiday schedules and usage resets are in the Promotions and resets panel.</p>');

      var form = U.$("#plan-form", root);
      var read = function () { return self.readDraft(form, plan); };
      var changed = function () {
        UI.markDirty("plans", true);
        self.forecast(root, s, plan, read());
        self.hints(form);
      };
      form.addEventListener("input", changed);
      form.addEventListener("change", changed);
      form.addEventListener("submit", function (ev) { ev.preventDefault(); });
      H.guard(root, '[data-a="save"], [data-a="reset"]', form);
      root.addEventListener("click", function (ev) {
        var pr = ev.target.closest("[data-preset]");
        if (pr && pr.closest("[data-presets=tpl]")) { self.applyTemplate(form, pr.getAttribute("data-preset")); changed(); return; }
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "save") {
          var d = read();
          if (d.bad) { A.fail(d.bad); return; }
          UI.act("Saved " + d.name, function () { return A.savePlan(s, plan.id, d); }, "plan");
        } else if (a === "reset") { UI.markDirty("plans", false); UI.refresh(); }
        else if (a === "delete") {
          UI.modal({ title: "Delete " + plan.name + "?", html: "<p>Users on this plan move to the cheapest remaining plan in their sector. Some will leave and complain.</p>",
            actions: [{ label: "Delete (" + P.costLabel(s, "plan") + ")", kind: "danger", onClick: function () { UI.act("Deleted " + plan.name, function () { return A.deletePlan(s, plan.id); }, "plan"); } }, { label: "Cancel" }] });
        } else if (a === "new") self.newPlanModal(s);
        else if (a === "pick") {
          var id = b.getAttribute("data-id");
          var go = function () { UI.markDirty("plans", false); UI.planSel = id; UI.refresh(); };
          if (UI.dirty.plans) UI.modal({ title: "Discard unsaved edits?", html: "<p>The current plan has edits that are not saved.</p>", actions: [{ label: "Discard", kind: "danger", onClick: go }, { label: "Stay", kind: "primary" }] });
          else go();
        }
        else if (a === "allflat") UI.act("Subscriptions moved to flat fee", function () { return A.setBillingAll(s, "flat"); }, "billing");
        else if (a === "allroll") UI.act("Subscriptions moved to rolling limits", function () { return A.setBillingAll(s, "sub"); }, "billing");
        else if (a === "extra") UI.act(s.extraUsage.enabled ? "Extra usage off" : "Extra usage on", function () { return A.setExtraUsage(s, !s.extraUsage.enabled); }, "extra");
      });
      this.update(root, s, true);
      self.forecast(root, s, plan, read());
      self.hints(form);
    },
    hints: function (form) {
      var flat = form.querySelector('[data-f="type"]').value === "flat";
      ["t5", "m5", "day", "week", "month"].forEach(function (k) {
        var inp = form.querySelector('[data-f="' + k + '"]'), hint = form.querySelector('[data-hint="' + k + '"]');
        var v = H.parseAmount(inp.value);
        inp.disabled = flat && k !== "month";
        hint.textContent = inp.disabled ? "ignored on flat fee" : isNaN(v) ? "not a number" : v === null ? "no limit" : "= " + U.fmtInt(v) + (k === "m5" ? " messages" : " tokens");
        hint.className = "hint" + (isNaN(v) ? " bad" : "");
      });
      var note = form.querySelector("[data-flatnote]");
      if (note) note.hidden = !flat;
      /* Fields that do not apply to the chosen option are disabled. */
      var ol = form.querySelector("input[name=onlimit]:checked"), mode = ol ? ol.value : "block";
      var xm = form.querySelector("input[name=xmode]:checked");
      form.querySelector('[data-f="overagePrice"]').disabled = mode !== "overage" || (xm && xm.value === "api");
      U.$$("input[name=xmode]", form).forEach(function (r) { r.disabled = mode !== "overage"; });
      form.querySelector('[data-f="autoPay"]').disabled = mode !== "overage";
      var cm = Sim.nameMult(form.querySelector('[data-f="name"]').value), out = form.querySelector("[data-claim-mult]");
      out.textContent = cm ? cm + "×" : "No multiplier in the name";
      form.querySelector("[data-claim-of]").hidden = !cm;
      var ref = form.querySelector('[data-f="claim.ref"]');
      ref.disabled = !cm;
      ref.required = !!cm;
      ref.hidden = !cm;
      var dm = form.querySelector('[data-f="downgradeModel"]');
      if (dm && !dm.hasAttribute("data-locked")) dm.disabled = mode !== "downgrade";
      var pkOn = form.querySelector('[data-f="peak.enabled"]').checked;
      ["peak.start", "peak.end", "peak.mult", "peak.weekdaysOnly"].forEach(function (k) { form.querySelector('[data-f="' + k + '"]').disabled = !pkOn; });
    },
    applyTemplate: function (form, id) {
      var t = D.PLAN_TEMPLATES.filter(function (x) { return x.id === id; })[0];
      if (!t) return;
      var p = t.plan, f = function (k) { return form.querySelector('[data-f="' + k + '"]'); };
      f("type").value = p.type; f("price").value = p.price;
      ["t5", "m5", "day", "week", "month"].forEach(function (k) { f(k).value = H.fmtAmount(p.limits[k]); });
      f("overagePrice").value = p.overagePrice;
      var r = form.querySelector('input[name=onlimit][value="' + p.onLimit + '"]');
      if (r && !r.disabled) r.checked = true;
      var xm = form.querySelector('input[name=xmode][value="' + (p.overageMode || "api") + '"]');
      if (xm) xm.checked = true;
      f("autoPay").checked = !!p.autoPay;
      UI.toast("Template values loaded. Save the plan to apply them.", "");
    },
    newPlanModal: function (s) {
      UI.modal({
        title: "New plan",
        html: "<p>Start from a template. Every value can be changed afterwards.</p>" + W.choices("newtpl", D.PLAN_TEMPLATES.map(function (t) {
          return { value: t.id, label: t.name, sub: '<span class="block">' + esc(H.priceText(t.plan)) + '</span><span class="block">' + esc(H.limitsText(t.plan.limits, t.plan.type)) + "</span>" };
        }), "pro") +
          '<label class="field"><span>Name</span><input id="np-name" maxlength="30" value="New plan"></label>',
        onOpen: function (w) { W.balance(w); },
        actions: [
          { label: "Create plan (" + P.costLabel(s, "plan") + ")", kind: "primary", onClick: function (w) {
            var t = W.pickValue(w, "newtpl"), name = w.querySelector("#np-name").value.trim() || "New plan";
            UI.act("Created " + name, function () { var id = A.createPlan(s, t, name); if (id) UI.planSel = id; return !!id; }, "plan");
          } },
          { label: "Cancel" }
        ]
      });
    },
    readDraft: function (form, plan) {
      var d = U.deepCopy(plan);
      var f = function (k) { return form.querySelector('[data-f="' + k + '"]'); };
      d.name = f("name").value.trim();
      d.type = f("type").value;
      d.price = Math.max(0, +f("price").value || 0);
      d.model = f("model").value;
      d.sectors = U.$$("[data-sector]", form).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-sector"); });
      ["t5", "m5", "day", "week", "month"].forEach(function (k) {
        var v = H.parseAmount(f(k).value);
        if (isNaN(v)) d.bad = "Could not read the value \"" + f(k).value + "\". Use numbers such as 600000, 600k or 4M.";
        d.limits[k] = isNaN(v) ? null : v;
      });
      d.peak = { enabled: f("peak.enabled").checked, start: +f("peak.start").value, end: +f("peak.end").value, mult: +f("peak.mult").value, weekdaysOnly: f("peak.weekdaysOnly").checked };
      var ol = form.querySelector("input[name=onlimit]:checked");
      d.onLimit = ol ? ol.value : "block";
      d.overagePrice = Math.max(0, +f("overagePrice").value || 0);
      var xm = form.querySelector("input[name=xmode]:checked");
      d.overageMode = xm ? xm.value : "api";
      d.autoPay = f("autoPay").checked;
      var cm = Sim.nameMult(d.name), cr = f("claim.ref").value;
      d.claim = cm ? { ref: cr || null, mult: cm } : null;
      d.downgradeModel = f("downgradeModel").value || null;
      delete d._priceShock;
      return d;
    },
    forecast: function (root, s, plan, d) {
      var self = this;
      var box = U.$("[data-live=forecast]", root);
      if (!box) return;
      if (d.bad) { box.innerHTML = '<p class="bad">' + esc(d.bad) + "</p>"; return; }
      var tmp = U.deepCopy(plan);
      var cur = Sim.forecastPlan(s, tmp, tmp.limits);
      var draft = Object.assign(U.deepCopy(plan), d);
      var nw = Sim.forecastPlan(s, draft, draft.limits);
      var row = function (label, a, b, fmt, lowerIsBetter) {
        var diff = b - a, cls = Math.abs(diff) < 1e-9 ? "" : ((diff < 0) === lowerIsBetter ? "good" : "bad");
        return "<tr><td>" + label + '</td><td class="n">' + fmt(a) + '</td><td class="n ' + cls + '">' + fmt(b) + "</td></tr>";
      };
      box.innerHTML = '<h3>Forecast for a typical weekday</h3><div class="table-wrap"><table><thead><tr><th>Measure</th><th class="n">Current</th><th class="n">With edits</th></tr></thead><tbody>' +
        row("Peak share of users at the limit", cur.peakHit, nw.peakHit, function (v) { return U.fmtPct(v); }, true) +
        row("Limit complaints per day", cur.complaints, nw.complaints, U.fmtNum, true) +
        row("GPU-hours per day", cur.gpuHours, nw.gpuHours, U.fmtNum, true) +
        row("Serving cost per day (owned GPUs)", cur.cost, nw.cost, U.fmtMoney, true) +
        row("Revenue per day", cur.revenue, nw.revenue, U.fmtMoney, false) +
        "</tbody></table></div>" +
        (cur.users ? "" : '<p class="muted small">No users on this plan yet: the forecast assumes 2% of each offered sector.</p>') + self.checks(s, plan, draft);
    },
    /* Live checks: customer protection (blocks saving) and misleading names or claims (cause complaints). */
    checks: function (s, plan, draft) {
      var after = s.plans.map(function (p) { return p.id === plan.id ? draft : p; });
      var prob = Sim.tieringProblem(s, after);
      var issues = Sim.claimIssues(s, draft, after);
      if (!prob && !issues.length) return '<p class="good small">Passes the customer-protection and marketing checks.</p>';
      return (prob ? '<p class="bad small"><strong>Cannot be saved.</strong> ' + esc(prob) + "</p>" : "") +
        issues.map(function (x) { return '<p class="warn small"><strong>Misleading:</strong> ' + esc(x.text) + " Customers will notice and complain.</p>"; }).join("");
    },
    update: function (el, s, force) {
      var list = U.$("[data-live=planlist]", el);
      if (!list) return;
      if (!force && !UI.dayChangedFor("plans")) return;
      list.innerHTML = s.plans.map(function (p) {
        var n = H.planCount(s, p.id), hit = 0;
        D.SECTORS.forEach(function (sec) { hit = Math.max(hit, (s.lastHit[sec.id] || {})[p.id] || 0); });
        var m = Sim.planModel(s, p);
        return '<button type="button" class="plan-item' + (p.id === UI.planSel ? " active" : "") + '" data-a="pick" data-id="' + p.id + '">' +
          '<span class="row between"><strong>' + esc(p.name) + '</strong><span class="tag">' + (p.type === "flat" ? "flat fee" : p.type === "api" ? "usage" : "rolling") + "</span></span>" +
          "<span>" + H.priceText(p) + " · " + U.fmtNum(n) + " users</span>" +
          '<span class="muted">' + esc(H.limitsText(p.limits, p.type)) + "</span>" +
          '<span class="muted">' + (m ? esc(m.name) : "no model") + " · peak hit " + U.fmtPct(hit, 0) + (p.sectors.length ? "" : ' · <span class="warn">not offered</span>') + "</span></button>";
      }).join("");
    }
  };

  /* ================= Limit advisor ================= */
  UI.advisor = { plan: null, target: 0.1, windows: { t5: true, m5: true, day: true, week: true, month: true }, sel: {} };
  Panels.advisor = {
    render: function (el, s) {
      var self = this, st = UI.advisor;
      var e = Sim.effects(s);
      var root = H.root(el, "Limit advisor",
        "Pick a target share of users who may hit a limit at the busiest hour. The advisor scales each plan's limits to meet it and forecasts cost and complaints. It only suggests: applying costs " + D.ACTION_COSTS.advisor.n + " actions, for one plan or several." +
        (e.advisorExact ? " Personalized limit forecasts make its numbers exact." : " Until you research Personalized limit forecasts, its numbers carry an error of about 18%."));
      var plans = s.plans.filter(function (p) { return p.type !== "flat"; });
      if (!plans.length) { root.insertAdjacentHTML("beforeend", '<section class="card no-collapse">' + H.empty("Nothing to advise", "The advisor works on plans with rolling or usage-based limits. Create one in Plans and limits.", "") + "</section>"); return; }
      if (!st.plan || !Sim.plan(s, st.plan) || Sim.plan(s, st.plan).type === "flat") st.plan = plans[0].id;
      var winNames = { t5: "5-hour tokens", m5: "5-hour messages", day: "Daily", week: "Weekly", month: "Monthly" };
      var pct = Math.round(st.target * 1000) / 10;
      var presetVals = [0.03, 0.1, 0.25];
      root.insertAdjacentHTML("beforeend",
        H.card("Target",
          '<div class="form-grid">' +
            '<div class="field"><span>Share of users at the limit at the busiest hour</span>' +
              W.choices("adv-t", [{ value: 0.03, label: "3%", sub: "few complaints" }, { value: 0.1, label: "10%", sub: "balanced" }, { value: 0.25, label: "25%", sub: "cost first" }],
                presetVals.indexOf(st.target) >= 0 ? st.target : pct, { label: "Custom", min: 0.5, max: 80, step: 0.5, unit: "%", value: pct }) + "</div>" +
            '<fieldset><legend>Windows the advisor may change</legend><div class="row wrap">' + Object.keys(winNames).map(function (k) {
              return '<label class="check"><input type="checkbox" data-win="' + k + '"' + (st.windows[k] ? " checked" : "") + "> " + winNames[k] + "</label>";
            }).join("") + "</div></fieldset>" +
          "</div>") +
        H.card("All plans", '<div data-live="adv-all"></div><div class="row wrap">' + H.actBtn("Apply suggestions to selected plans", 'data-a="applysel"', undefined, "advisor") + '<span class="muted small">Tightening limits causes a short wave of complaints from users who notice.</span></div>') +
        '<div class="bal" data-min="420">' +
          H.card("Trade-off curve", '<label class="field inline"><span>Plan</span><select id="adv-plan">' + plans.map(function (p) { return '<option value="' + p.id + '"' + (p.id === st.plan ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></label>" +
            '<canvas class="chart" id="adv-curve"></canvas>' + C.legend([{ name: "Peak share at the limit", color: C.color(0) }, { name: "Serving cost (share of the highest)", color: C.color(1) }]) +
            '<p class="muted small">Horizontal axis: the chosen limits multiplied by the factor shown. Dashed line: your target.</p>') +
          H.card("Suggestion for the selected plan", '<div data-live="adv-sec"></div>') +
        "</div>" +
        H.card("Names and claims", '<p class="small">Customers read plan names and pricing pages: words like Free, Plus, Pro and Max, multipliers such as 5×, and the word unlimited. The advisor checks them against the real limits.</p><div data-live="adv-claims"></div>'));
      var recalc = function () { self.readControls(root); self.fill(root, s); };
      root.addEventListener("pick", recalc);
      root.addEventListener("change", function (ev) {
        if (ev.target.id === "adv-plan") { st.plan = ev.target.value; self.fill(root, s); return; }
        if (ev.target.hasAttribute("data-sel")) { st.sel[ev.target.getAttribute("data-sel")] = ev.target.checked; return; }
        if (ev.target.hasAttribute("data-all")) { U.$$("[data-sel]", root).forEach(function (c) { if (!c.disabled) st.sel[c.getAttribute("data-sel")] = c.checked; }); return; }
        if (ev.target.hasAttribute("data-win")) recalc();
      });
      /* Applying only spends actions when a selected plan would actually get new limits. */
      H.guard(root, "[data-a=applysel]", function () {
        return Object.keys(st.sel).some(function (id) {
          var p = st.sel[id] && Sim.plan(s, id);
          return p && JSON.stringify(self.advise(s, p, st.target, st.windows).limits) !== JSON.stringify(p.limits);
        });
      }, true);
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a=applysel]");
        if (!b) return;
        var ids = Object.keys(st.sel).filter(function (id) { return st.sel[id] && Sim.plan(s, id); });
        if (!ids.length) { UI.toast("Select at least one plan in the table", "bad"); return; }
        UI.act("Applied advisor limits to " + ids.length + " plan" + (ids.length > 1 ? "s" : ""), function () {
          var ok = false;
          ids.forEach(function (id) {
            var p = Sim.plan(s, id), r = self.advise(s, p, st.target, st.windows);
            var d = U.deepCopy(p); d.limits = r.limits;
            if (A.savePlan(s, id, d)) ok = true;
          });
          st.sel = {};
          return ok;
        }, "advisor");
      });
      this.fill(root, s);
    },
    readControls: function (root) {
      var st = UI.advisor, box = root.querySelector('[data-pick="adv-t"] .pick-item.on');
      if (box && box.classList.contains("pick-custom")) st.target = U.clamp((+box.querySelector("input").value || 10) / 100, 0.005, 0.8);
      else if (box) st.target = +box.getAttribute("data-value");
      U.$$("[data-win]", root).forEach(function (c) { st.windows[c.getAttribute("data-win")] = c.checked; });
    },
    scaled: function (base, m, windows) {
      var l = {};
      ["t5", "m5", "day", "week", "month"].forEach(function (k) {
        l[k] = base[k] > 0 ? (windows[k] ? Math.max(1, Math.round(base[k] * m)) : base[k]) : null;
      });
      return l;
    },
    advise: function (s, plan, target, windows) {
      var self = this, base = U.deepCopy(plan.limits);
      var keys = ["t5", "m5", "day", "week", "month"];
      if (!keys.some(function (k) { return base[k] > 0 && windows[k]; })) { base.t5 = base.t5 || 1e6; windows = Object.assign({}, windows, { t5: true }); }
      var lo = 0.01, hi = 200, i, mid, f;
      for (i = 0; i < 30; i++) {
        mid = Math.sqrt(lo * hi);
        f = Sim.forecastPlan(s, plan, self.scaled(base, mid, windows));
        if (f.peakHit > target) lo = mid; else hi = mid;
      }
      var limits = self.scaled(base, hi, windows);
      keys.forEach(function (k) {
        if (limits[k] > 0 && windows[k]) { var p = Math.pow(10, Math.floor(Math.log10(limits[k])) - 1); limits[k] = Math.max(1, Math.round(limits[k] / p) * p); }
      });
      return { limits: limits, mult: hi, cur: Sim.forecastPlan(s, plan, plan.limits), nw: Sim.forecastPlan(s, plan, limits) };
    },
    fill: function (root, s) {
      var self = this, st = UI.advisor, e = Sim.effects(s), day = Math.floor(s.hour / 24);
      var jit = function (v, key) { return e.advisorExact ? v : v * (1 + 0.18 * H.noise(key + ":" + day)); };
      var pm = e.advisorExact ? "" : '<span class="muted"> ±18%</span>';
      var rows = s.plans.filter(function (p) { return p.type !== "flat"; }).map(function (p) {
        var r = self.advise(s, p, st.target, st.windows);
        var applied = ["t5", "m5", "day", "week", "month"].every(function (k) { return (p.limits[k] || null) === (r.limits[k] || null); });
        var off = r.cur.peakHit > st.target * 1.25 ? "bad" : r.cur.peakHit < st.target * 0.5 ? "warn" : "good";
        var label = applied ? "applied" : off === "bad" ? "too tight" : off === "warn" ? "too loose" : "on target";
        if (applied) { delete st.sel[p.id]; off = "muted"; }
        return ['<input type="checkbox" data-sel="' + p.id + '" aria-label="Select ' + esc(p.name) + '"' + (st.sel[p.id] ? " checked" : "") + (applied ? ' disabled title="Already applied"' : "") + ">", '<strong class="nowrap' + (applied ? " muted" : "") + '">' + esc(p.name) + "</strong>", U.fmtNum(H.planCount(s, p.id)),
          U.fmtPct(r.cur.peakHit), '<span class="nowrap ' + off + '">' + label + "</span>", "×" + r.mult.toFixed(2),
          U.fmtPct(jit(r.nw.peakHit, p.id + "h")) + pm, U.fmtMoney(jit(r.nw.cost, p.id + "c") - r.cur.cost) + pm, U.fmtNum(jit(r.nw.complaints, p.id + "q") - r.cur.complaints) + pm];
      });
      var claimRows = s.plans.filter(function (p) { return p.type !== "api"; }).map(function (p) {
        var iss = Sim.claimIssues(s, p);
        var sc = Sim.usageScore(s, p);
        return ["<strong>" + esc(p.name) + "</strong>", H.priceText(p), sc === Infinity ? "no limit" : U.fmtNum(sc) + " tok/h",
          iss.length ? iss.map(function (x) { return '<span class="warn">' + esc(x.text) + "</span>"; }).join(" ") : '<span class="good">matches</span>'];
      });
      U.$("[data-live=adv-claims]", root).innerHTML = H.table(["Plan", "Price", W.term("Allowance", null, "Usage allowed by the tightest window, spread over its length, in weighted tokens per hour."), "Check"], claimRows);
      U.$("[data-live=adv-all]", root).innerHTML = H.table([W.allBox("[data-sel]", ""), "Plan", "Users", "Peak hit now", "Status", "Suggested scale", "Peak hit after", "Cost change per day", "Complaint change per day"], rows);
      var plan = Sim.plan(s, st.plan);
      var r = self.advise(s, plan, st.target, st.windows);
      var secRows = [];
      D.SECTORS.forEach(function (sec) {
        var a = r.cur.bySector[sec.id], b = r.nw.bySector[sec.id];
        if (!a) return;
        secRows.push([esc(sec.name), U.fmtPct(a.peakHit), U.fmtPct(jit(b.peakHit, plan.id + sec.id)) + pm, U.fmtNum(a.complaints), U.fmtNum(jit(b.complaints, plan.id + sec.id + "q")) + pm]);
      });
      var limRows = ["t5", "m5", "day", "week", "month"].map(function (k) {
        return [({ t5: W.term("Tokens per 5 h", "t5"), m5: W.term("Messages per 5 h", "m5"), day: "Tokens per day", week: "Tokens per week", month: "Tokens per month" })[k], plan.limits[k] ? U.fmtNum(plan.limits[k]) : "unlimited", r.limits[k] ? U.fmtNum(r.limits[k]) : "unlimited"];
      });
      U.$("[data-live=adv-sec]", root).innerHTML = "<h3>" + esc(plan.name) + "</h3>" + H.table(["Limit", "Current", "Suggested"], limRows) + "<h3>By sector</h3>" + H.table(["Sector", "Peak hit now", "After", "Complaints per day now", "After"], secRows);
      var mults = [0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 2.8, 4];
      var pts = mults.map(function (m) { return Sim.forecastPlan(s, plan, self.scaled(plan.limits, m, st.windows)); });
      var maxCost = Math.max.apply(null, pts.map(function (p) { return p.cost; }).concat([1]));
      C.line(U.$("#adv-curve", root), [
        { name: "Peak share at the limit", data: pts.map(function (p) { return p.peakHit; }) },
        { name: "Cost (share of the highest)", data: pts.map(function (p) { return p.cost / maxCost; }) }
      ], mults.map(function (m) { return "×" + m; }), function (v) { return U.fmtPct(v, 0); }, { refLine: st.target, max: 1 });
    },
    charts: function (el, s) { if (U.$("#adv-curve", el)) this.fill(el, s); }
  };

  /* ================= Promotions and resets ================= */
  UI.promoPlans = "all";
  Panels.promotions = {
    render: function (el, s) {
      var root = H.root(el, "Promotions and resets",
        "Raise limits for a while to celebrate a launch, fill quiet hours or apologize. When a promotion ends, users notice the drop; keeping part of the increase permanently softens that, at a permanent cost in compute. Usage resets clear everyone's windows at once.");
      var day = Math.floor(s.hour / 24);
      var planChecks = s.plans.map(function (p) { return '<label class="check"><input type="checkbox" data-pp="' + p.id + '"> ' + esc(p.name) + "</label>"; }).join("");
      root.insertAdjacentHTML("beforeend",
        H.card("Promotions and schedules", '<div data-live="promos"></div>') +
        H.card("New promotion", W.presetBar("promop", D.PROMO_PRESETS, "Presets") +
          '<form class="stack" id="promo-form">' +
            '<div class="grid5">' +
              '<label class="field"><span>Name</span><input id="pr-name" maxlength="40" value="Double usage week"></label>' +
              '<label class="field"><span>From</span><input type="date" id="pr-start" value="' + U.dayToIso(day + 1) + '"></label>' +
              '<label class="field"><span>To</span><input type="date" id="pr-end" value="' + U.dayToIso(day + 7) + '"></label>' +
              '<label class="field"><span>Limits ×</span><input type="number" id="pr-mult" min="0.1" max="10" step="0.05" value="2"></label>' +
              '<label class="field"><span>Hours</span><select id="pr-hours"><option value="all">All day</option><option value="offpeak">Off-peak only (outside 08:00-14:00 on weekdays)</option></select></label>' +
            "</div>" +
            '<div class="grid3">' +
              '<label class="field"><span>Windows</span><select id="pr-win">' + D.PROMO_WINDOWS.map(function (w) { return '<option value="' + w.id + '">' + esc(w.name) + "</option>"; }).join("") + "</select></label>" +
              '<label class="field"><span>Keep after it ends: <output id="pr-merge-o">0%</output></span><input type="range" id="pr-merge" min="0" max="100" step="5" value="0"></label>' +
              '<label class="field"><span>Extra usage price ×</span><input type="number" id="pr-extra" min="0" max="2" step="0.05" value="1" aria-describedby="pr-extra-h"><span class="hint" id="pr-extra-h">1 means unchanged; 0.5 is half price for the promotion</span></label>' +
            "</div>" +
            '<p class="muted small" id="pr-info"></p>' +
            '<fieldset><legend>Plans</legend><div class="row wrap"><label class="check"><input type="checkbox" id="pr-all" checked> All plans</label>' + planChecks + "</div></fieldset>" +
            '<div class="row">' + H.actBtn("Schedule promotion", 'type="submit"', undefined, "promo") + "</div>" +
          "</form>") +
        H.card("Usage reset",
          "<p>Clears the 5-hour, daily, weekly and monthly windows of the chosen plans right now. Users love it, servers less so. The goodwill shrinks if you reset often (more than once in 30 days), and grows when it follows an outage.</p>" +
          '<div class="row wrap"><label class="field inline"><span>Plans</span><select id="rs-plan"><option value="all">All plans</option>' + s.plans.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + "</option>"; }).join("") + "</select></label>" +
          H.actBtn("Reset usage now", 'data-a="reset"', undefined, "reset") + "</div>" + '<div data-live="resets"></div>'));
      var info = function () {
        var m = +U.$("#pr-mult", root).value || 1, mg = +U.$("#pr-merge", root).value / 100, off = U.$("#pr-hours", root).value === "offpeak";
        U.$("#pr-merge-o", root).textContent = Math.round(mg * 100) + "%";
        var after = 1 + mg * (m - 1) * (off ? 0.5 : 1);
        U.$("#pr-info", root).textContent = m > 1 ? "During the promotion the chosen windows are ×" + m + (off ? " off-peak" : "") + ". Afterwards they stay at ×" + after.toFixed(2) + " for good" +
          (mg > 0 ? "." : ", so the full increase disappears at once and users complain.") + " Peak-hour cuts still apply on top." : "A multiplier below 1 works as a temporary cut, for example during a launch crunch.";
      };
      ["#pr-mult", "#pr-merge", "#pr-hours"].forEach(function (id) { U.$(id, root).addEventListener("input", info); U.$(id, root).addEventListener("change", info); });
      info();
      root.addEventListener("click", function (ev) {
        var pr = ev.target.closest("[data-presets=promop] [data-preset]");
        if (!pr) return;
        var p = D.PROMO_PRESETS.filter(function (x) { return x.id === pr.getAttribute("data-preset"); })[0];
        U.$("#pr-name", root).value = p.name;
        U.$("#pr-mult", root).value = p.p.mult;
        U.$("#pr-end", root).value = U.dayToIso(U.dateToDay(U.$("#pr-start", root).value) + p.p.days - 1);
        U.$("#pr-hours", root).value = p.p.hours;
        U.$("#pr-win", root).value = p.p.windows;
        U.$("#pr-merge", root).value = Math.round(p.p.merge * 100);
        U.$("#pr-extra", root).value = p.p.extraMult || 1;
        info();
      });
      U.$("#pr-all", root).addEventListener("change", function () { if (this.checked) U.$$("[data-pp]", root).forEach(function (c) { c.checked = false; }); });
      U.$$("[data-pp]", root).forEach(function (c) { c.addEventListener("change", function () { if (c.checked) U.$("#pr-all", root).checked = false; }); });
      U.$("#promo-form", root).addEventListener("submit", function (ev) {
        ev.preventDefault();
        var plans = U.$("#pr-all", root).checked ? "all" : U.$$("[data-pp]", root).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-pp"); });
        var sc = { name: U.$("#pr-name", root).value.trim() || "Promotion", start: U.dateToDay(U.$("#pr-start", root).value), end: U.dateToDay(U.$("#pr-end", root).value),
          mult: +U.$("#pr-mult", root).value, hours: U.$("#pr-hours", root).value, windows: U.$("#pr-win", root).value, merge: +U.$("#pr-merge", root).value / 100, plans: plans,
          extraMult: U.clamp(+U.$("#pr-extra", root).value || 1, 0, 2) };
        UI.act("Promotion scheduled: " + sc.name, function () { return A.addPromo(s, sc); }, "promo");
      });
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "reset") { var v = U.$("#rs-plan", root).value; UI.act("Usage reset", function () { return A.resetUsage(s, v === "all" ? "all" : [v]); }, "reset"); }
        else if (a === "endpromo") { var id = b.getAttribute("data-id"); UI.act("Promotion ended", function () { return A.endPromoNow(s, id); }, "endpromo"); }
      });
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var box = U.$("[data-live=promos]", el);
      if (!box || (!force && !UI.dayChangedFor("promotions"))) return;
      var day = Math.floor(s.hour / 24);
      var rows = s.schedules.slice().reverse().map(function (x) {
        var st = x.ended ? "ended" + (x.merge ? ", " + Math.round(x.merge * 100) + "% kept" : "") : day < x.start ? "planned" : "live";
        var win = (D.PROMO_WINDOWS.filter(function (w) { return w.id === (x.windows || "all"); })[0] || D.PROMO_WINDOWS[0]).name;
        return [esc(x.name), U.dayToIso(x.start) + " to " + U.dayToIso(x.end), "×" + x.mult + (x.extraMult && x.extraMult !== 1 ? ", extra usage ×" + x.extraMult : ""), x.hours === "offpeak" ? "off-peak" : "all day", esc(win), Math.round((x.merge || 0) * 100) + "%",
          x.plans === "all" ? "All" : x.plans.map(function (id) { var p = Sim.plan(s, id); return p ? esc(p.name) : "-"; }).join(", "),
          '<span class="' + (st === "live" ? "good" : "") + '">' + st + "</span>",
          x.ended ? "" : H.actBtn(day < x.start ? "Cancel" : "End now", 'data-a="endpromo" data-id="' + x.id + '"', "small danger", "endpromo")];
      });
      box.innerHTML = rows.length ? H.table(["Name", "Dates", "Limits", "Hours", "Windows", "Kept after", "Plans", "Status", "Actions"], rows) : '<p class="muted">No promotions yet.</p>';
      var rs = U.$("[data-live=resets]", el);
      var recent = s.resets.slice(-5).reverse();
      rs.innerHTML = recent.length ? '<p class="muted small">Recent resets: ' + recent.map(function (r) { return "day " + (Math.floor(r.hour / 24) + 1) + " " + U.fmtHour(r.hour % 24) + (r.plans === "all" ? " (all)" : ""); }).join(", ") + ".</p>" : "";
    }
  };
})();
