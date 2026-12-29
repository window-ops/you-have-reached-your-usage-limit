/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Community panels: complaints, support center, event log. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, A = Y.Actions, UI = Y.UI, C = Y.Charts, P = Y.Player, W = Y.W, H = Y.PH;
  var esc = U.esc;
  var Panels = (Y.Panels = Y.Panels || {});

  /* ================= Complaints ================= */
  Panels.complaints = {
    render: function (el, s) {
      var root = H.root(el, "Complaints",
        "Who complains, about what, and how many users run into their limits. The complaint rate is the number of complaints in a day for every 1,000 users; above about 1.8 your reputation falls.");
      var f = UI.feedFilter;
      var causeLegend = C.legend(D.CAUSES.map(function (x, i) { return { name: x.name, color: C.color(i) }; }));
      var secLegend = C.legend(D.SECTORS.map(function (x, i) { return { name: x.name, color: C.color(i) }; }));
      root.insertAdjacentHTML("beforeend",
        '<div class="grid2">' +
          H.chartCard("cc-cause", "Complaints by cause", causeLegend) +
          H.chartCard("cc-sector", "Complaint rate by sector (per 1,000 users per day)", secLegend) +
        "</div>" +
        H.card("Users hitting limits yesterday, by plan", '<div data-live="hits"></div>') +
        H.card("Today so far", '<div data-live="today"></div>') +
        H.card("Feed archive",
          '<div class="row wrap"><label class="field inline"><span>Cause</span><select id="ff-cause"><option value="all">All</option>' + D.CAUSES.concat([{ id: "praise", name: "Praise" }]).map(function (c) { return '<option value="' + c.id + '"' + (f.cause === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></label>" +
          '<label class="field inline"><span>Sector</span><select id="ff-sector"><option value="all">All</option>' + D.SECTORS.map(function (c) { return '<option value="' + c.id + '"' + (f.sector === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></label></div>" +
          '<ol class="feed archive" data-live="archive"></ol>'));
      var self = this;
      root.addEventListener("change", function (ev) {
        if (ev.target.id === "ff-cause") f.cause = ev.target.value;
        if (ev.target.id === "ff-sector") f.sector = ev.target.value;
        self._top = null; self.update(root, s, true);
      });
      this.update(root, s, true);
      this.charts(root, s);
    },
    charts: function (el, s) {
      var hist = H.hist(s), lb = H.labels(hist);
      var a = U.$("#cc-cause", el);
      if (!a) return;
      C.stacked(a, H.causeSeries(hist), lb);
      C.line(U.$("#cc-sector", el), H.sectorSeries(hist, function (x, id) { return x.users[id] > 0 ? x.complaintsBySector[id] / (x.users[id] / 1000) : 0; }), lb, function (v) { return v.toFixed(1); }, { refLine: 1.8 });
    },
    update: function (el, s, force) {
      var arch = U.$("[data-live=archive]", el);
      if (!arch) return;
      var f = UI.feedFilter;
      var top = s.feed.length ? s.feed[0].hour + s.feed[0].text : "";
      if (force || this._top !== top) {
        this._top = top;
        var items = s.feed.filter(function (x) { return (f.cause === "all" || x.cause === f.cause) && (f.sector === "all" || x.sector === f.sector); });
        arch.innerHTML = items.slice(0, 80).map(UI.feedItem).join("") || '<li class="muted">No posts match.</li>';
      }
      if (force || UI.dayChangedFor("complaints")) {
        var rows = [];
        s.plans.forEach(function (p) {
          D.SECTORS.forEach(function (sec) {
            var n = s.users[sec.id][p.id] || 0;
            if (n <= 0) return;
            var h = (s.lastHit[sec.id] || {})[p.id] || 0;
            rows.push([esc(p.name), esc(sec.name), H.users(sec, n), '<span class="' + (h > 0.15 ? "bad" : h > 0.05 ? "warn" : "") + '">' + U.fmtPct(h) + "</span>", U.fmtNum(n * h)]);
          });
        });
        U.$("[data-live=hits]", el).innerHTML = H.table(["Plan", "Sector", "Users", "Peak share at the limit", "Users who hit it"], rows);
        if (!force) this.charts(el, s);
      }
      if (force || s.hour % 2 === 0) {
        var T = s.today;
        U.$("[data-live=today]", el).innerHTML = H.table(["Sector"].concat(D.CAUSES.map(function (c) { return esc(c.name); })), D.SECTORS.map(function (sec) {
          return [esc(sec.name)].concat(D.CAUSES.map(function (c) { return U.fmtNum(T.complaints[sec.id][c.id]); }));
        })) + '<p class="muted small">Support backlog: ' + U.fmtNum(Math.round(s.backlog)) + " tickets. About a quarter of complaints become tickets.</p>";
      }
    }
  };

  /* ================= Support center ================= */
  Panels.support = {
    render: function (el, s) {
      var root = H.root(el, "Support center",
        "Help articles for your users, the kind every AI company publishes: how to make usage last, what the windows mean, why a request was refused. Each takes one action to write. Few users read them, so each moves the numbers by only a couple of percent, and a little self-service also trims the support queue.");
      var rows = D.ARTICLES.map(function (a) {
        var done = s.articles.indexOf(a.id) >= 0;
        var fx = Object.keys(a.fx).map(function (k) {
          var label = { limitC: "limit complaints", tokenMult: "tokens per task", priceC: "pricing complaints", refC: "refusal complaints", qualC: "quality complaints", outC: "outage complaints", depC: "retirement complaints", cliffC: "promotion-end complaints", osC: "open-model complaints" }[k] || k;
          return label + " " + (a.fx[k] < 1 ? "-" : "+") + Math.round(Math.abs(1 - a.fx[k]) * 1000) / 10 + "%";
        }).join(", ") + ", tickets -2%";
        return ["<strong>" + esc(a.name) + '</strong><span class="muted small block">' + esc(a.desc) + "</span>", '<span class="small">' + esc(fx) + "</span>",
          done ? '<span class="good">published</span>' : A.articleBlock(s, a.id) ? '<span class="muted small">' + esc(A.articleBlock(s, a.id)) + "</span>" : H.actBtn("Publish", 'data-a="pub" data-id="' + a.id + '"', "small", "article")];
      });
      root.insertAdjacentHTML("beforeend",
        H.card("Help articles", H.table(["Article", "Expected effect", "Action"], rows)) +
        H.card("Support queue", '<div data-live="queue"></div>') +
        H.card("Your own support", "<p>Running out of actions yourself? The same advice exists for you.</p>" + '<div class="row"><button class="btn" data-a="tips">How to make your actions last longer</button></div>'));
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        if (b.getAttribute("data-a") === "pub") { var id = b.getAttribute("data-id"); UI.act("Published: " + D.ARTICLE[id].name, function () { return A.publishArticle(s, id); }, "article"); }
        else if (b.getAttribute("data-a") === "tips") UI.playerTips();
      });
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var q = U.$("[data-live=queue]", el);
      if (!q || (!force && s.hour % 2)) return;
      var L = s.live || {}, t = 0, e = Sim.effects(s);
      if (L.complaints) for (var c in L.complaints) t += L.complaints[c];
      q.innerHTML = H.table(["", ""], [
        ["Tickets coming in (live)", U.fmtNum(t * 0.25 * e.ticketMult) + " per hour"],
        ["Deflected by help articles", U.fmtPct(1 - e.ticketMult, 0)],
        ["Support capacity", U.fmtInt(s.staff.support * 6) + " per hour (" + s.staff.support + " agents, hire more in Staff)"],
        ["Backlog", U.fmtNum(Math.round(s.backlog))]
      ]);
    }
  };

  /* ================= Event log ================= */
  UI.logFilter = { kind: "all", q: "" };
  Panels.log = {
    render: function (el, s) {
      var f = UI.logFilter;
      var root = H.root(el, "Event log", "Everything that happened, newest first. Select an entry to read all of it.");
      root.insertAdjacentHTML("beforeend",
        '<section class="card no-collapse"><div class="row wrap between">' +
          '<div class="seg" role="group" aria-label="Kind">' + [["all", "All"], ["good", "Good news"], ["warn", "Warnings"], ["bad", "Problems"], ["info", "Info"]].map(function (k) {
            return '<button type="button" data-kind="' + k[0] + '" class="' + (f.kind === k[0] ? "on" : "") + '">' + k[1] + "</button>";
          }).join("") + "</div>" +
          '<input type="search" id="log-q" class="grow" placeholder="Search the log" value="' + esc(f.q) + '" aria-label="Search the log">' +
        '</div><div data-live="log"></div></section>');
      var self = this;
      root.addEventListener("click", function (ev) {
        var k = ev.target.closest("[data-kind]");
        if (k) { f.kind = k.getAttribute("data-kind"); U.$$("[data-kind]", root).forEach(function (b) { b.classList.toggle("on", b === k); }); self.update(root, s, true); return; }
      });
      U.$("#log-q", root).addEventListener("input", function () { f.q = this.value; self.update(root, s, true); });
      this.update(root, s, true);
      if (UI.logFocus) {
        var idx = this._items.indexOf(UI.logFocus);
        var row = idx >= 0 ? U.$('[data-log="' + idx + '"]', root) : null;
        if (row) { row.classList.add("open"); row.setAttribute("aria-expanded", "true"); row.scrollIntoView({ block: "center" }); }
        UI.logFocus = null;
      }
    },
    update: function (el, s, force) {
      var box = U.$("[data-live=log]", el);
      if (!box) return;
      var key = s.log.length + ":" + (s.log[0] && s.log[0].hour) + ":" + (s.log[0] && s.log[0].title);
      if (!force && this._n === key) return;
      this._n = key;
      var f = UI.logFilter, q = f.q.trim().toLowerCase();
      this._items = s.log.filter(function (l) {
        return (f.kind === "all" || l.kind === f.kind) && (!q || (l.title + " " + l.text).toLowerCase().indexOf(q) >= 0);
      });
      box.innerHTML = H.logList(this._items);
    }
  };
})();
