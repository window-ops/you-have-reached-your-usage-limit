/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* UI shell: layout, top bar, navigation, feed, notifications, modals, the player's usage limit, pause menu, end screen. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, P = Y.Player, W = Y.W;
  var UI = (Y.UI = {});
  var esc = U.esc;

  UI.panel = "dashboard";
  UI.feedFilter = { cause: "all", sector: "all" };
  UI.dirty = {};

  UI.NAV = [
    { group: "Business", items: [["dashboard", "Dashboard"], ["plans", "Plans and limits"], ["advisor", "Limit advisor"], ["promotions", "Promotions and resets"], ["market", "Market"], ["company", "Company"]] },
    { group: "Product", items: [["models", "Models"], ["classifiers", "Classifiers"], ["sampling", "Sampling"], ["trust", "Trust and safety"]] },
    { group: "Operations", items: [["infra", "Infrastructure"], ["staff", "Staff"], ["research", "Research"], ["legal", "Legal"]] },
    { group: "Community", items: [["complaints", "Complaints"], ["support", "Support center"], ["log", "Event log"]] },
    { group: "Game", items: [["help", "Help"], ["settings", "Settings"]] }
  ];
  UI.navName = function (id) {
    var n = id;
    UI.NAV.forEach(function (gr) { gr.items.forEach(function (it) { if (it[0] === id) n = it[1]; }); });
    return n;
  };

  function g() { return Y.game; }

  /* ---------- Appearance: style (warm or terminal) and mode (light, dark or system) ---------- */
  UI.STYLE_KEY = "yhrul.theme";
  UI.MODE_KEY = "yhrul.mode";
  UI.applyTheme = function (style, mode) {
    style = style || UI.theme();
    mode = mode || UI.mode();
    document.body.setAttribute("data-theme", style === "terminal" ? "terminal" : "warm");
    var dark = mode === "dark" || (mode === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.body.setAttribute("data-mode", dark ? "dark" : "light");
    document.body.setAttribute("data-mode-pref", mode);
    try { localStorage.setItem(UI.STYLE_KEY, style); localStorage.setItem(UI.MODE_KEY, mode); } catch (e) { /* ignore */ }
    if (g()) UI.redrawCharts();
  };
  UI.theme = function () { return document.body.getAttribute("data-theme") || "warm"; };
  /* More appearance settings: tone of the warm style, text size, contrast, density, toast position, pretty wrapping. */
  UI.PREFS_KEY = "yhrul.prefs";
  UI.PREF_DEFAULTS = { tone: "warm", text: "m", contrast: "normal", density: "comfortable", pretty: "on", palette: "default", motion: "system", sound: "off", resume: "running" };
  UI.prefs = (function () {
    var p = {};
    try { p = JSON.parse(localStorage.getItem(UI.PREFS_KEY) || "{}"); } catch (e) { p = {}; }
    return Object.assign({}, UI.PREF_DEFAULTS, p);
  })();
  UI.setPref = function (k, v) {
    UI.prefs[k] = v;
    try { localStorage.setItem(UI.PREFS_KEY, JSON.stringify(UI.prefs)); } catch (e) { /* ignore */ }
    UI.applyPrefs();
  };
  UI.applyPrefs = function () {
    var b = document.body, p = UI.prefs;
    b.setAttribute("data-tone", p.tone);
    b.setAttribute("data-text", p.text);
    b.setAttribute("data-contrast", p.contrast);
    b.setAttribute("data-density", p.density);
    b.setAttribute("data-pretty", p.pretty);
    b.setAttribute("data-palette", p.palette || "default");
    b.setAttribute("data-motion", p.motion || "system");
    if (W.liftOrphans) W.liftOrphans();
    if (g()) UI.redrawCharts();
  };
  /* How a saved game opens (Continue or an imported file): running, or paused until the player picks a speed. */
  UI.resumeSpeed = function () { return UI.prefs.resume === "paused" ? 0 : undefined; };
  UI.mode = function () { return document.body.getAttribute("data-mode-pref") || "system"; };
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    var onMq = function () { if (UI.mode() === "system") UI.applyTheme(UI.theme(), "system"); };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
  }

  /* ---------- Shell ---------- */
  UI.layout = (function () { try { return JSON.parse(localStorage.getItem("yhrul.layout") || "{}"); } catch (e) { return {}; } })();
  UI.saveLayout = function () { try { localStorage.setItem("yhrul.layout", JSON.stringify(UI.layout)); } catch (e) { /* ignore */ } };
  UI.applyLayout = function () {
    var app = U.$("#app");
    app.classList.toggle("nav-collapsed", !!UI.layout.nav);
    app.classList.toggle("feed-collapsed", !!UI.layout.feed);
    /* On narrower screens the feed starts as a one-line strip with the newest post; Show opens it. */
    app.classList.toggle("feed-peek", !UI.layout.feedOpen);
    document.body.classList.toggle("feed-strip", !UI.layout.feedOpen && !UI.layout.feed);
    var pk = U.$("#feed-peek");
    if (pk) { pk.textContent = UI.layout.feedOpen ? "Hide" : "Show"; pk.setAttribute("aria-expanded", String(!!UI.layout.feedOpen)); }
    if (UI.layout.navW) app.style.setProperty("--nav-w", UI.layout.navW + "px");
    if (UI.layout.feedW) app.style.setProperty("--feed-w", UI.layout.feedW + "px");
    if (UI.layout.feedH) app.style.setProperty("--feed-h", UI.layout.feedH + "px");
    UI.redrawCharts();
  };
  /* Drag the inner edge of the sidebar or the feed to resize it. */
  UI.bindResize = function () {
    U.$$("[data-resize]").forEach(function (h) {
      h.addEventListener("pointerdown", function (ev) {
        ev.preventDefault();
        var which = h.getAttribute("data-resize"), app = U.$("#app"), x0 = ev.clientX, y0 = ev.clientY;
        var w0 = which === "nav" ? U.$("#nav").offsetWidth : which === "feedh" ? U.$(".feedcol").offsetHeight : U.$(".feedcol").offsetWidth;
        h.setPointerCapture(ev.pointerId);
        document.body.classList.add(which === "feedh" ? "resizing-v" : "resizing");
        var move = function (e) {
          if (which === "feedh") {
            var hh = Math.round(U.clamp(w0 - (e.clientY - y0), 140, window.innerHeight * 0.8));
            app.style.setProperty("--feed-h", hh + "px");
            UI.layout.feedH = hh;
            return;
          }
          var w = which === "nav" ? w0 + (e.clientX - x0) : w0 - (e.clientX - x0);
          w = Math.round(U.clamp(w, which === "nav" ? 170 : 240, which === "nav" ? 360 : 560));
          app.style.setProperty(which === "nav" ? "--nav-w" : "--feed-w", w + "px");
          UI.layout[which === "nav" ? "navW" : "feedW"] = w;
        };
        var up = function () {
          h.removeEventListener("pointermove", move);
          h.removeEventListener("pointerup", up);
          document.body.classList.remove("resizing", "resizing-v");
          UI.saveLayout();
          W.balance(U.$("#panel"));
          UI.redrawCharts();
        };
        h.addEventListener("pointermove", move);
        h.addEventListener("pointerup", up);
      });
      h.addEventListener("dblclick", function () {
        var which = h.getAttribute("data-resize");
        delete UI.layout[{ nav: "navW", feed: "feedW", feedh: "feedH" }[which]];
        U.$("#app").style.removeProperty({ nav: "--nav-w", feed: "--feed-w", feedh: "--feed-h" }[which]);
        UI.saveLayout();
        UI.redrawCharts();
      });
    });
  };

  /* The stats strip scrolls sideways when it does not fit; faded edges show there is more. */
  UI.statsFade = function () {
    var el = U.$("#tb-stats");
    if (!el) return;
    var max = el.scrollWidth - el.clientWidth;
    el.classList.toggle("more-l", max > 2 && el.scrollLeft > 2);
    el.classList.toggle("more-r", max > 2 && el.scrollLeft < max - 2);
    el.tabIndex = max > 2 ? 0 : -1;
    el.setAttribute("aria-label", max > 2 ? "Key figures, scroll sideways for more" : "Key figures");
  };
  UI.mount = function () {
    var app = U.$("#app");
    if (Y.Dev && Y.Dev.requested && Y.game && !Y.game.flags.dev) { Y.Dev.requested = false; setTimeout(function () { Y.Dev.ask(Y.Dev.tools); }, 300); }
    app.innerHTML =
      '<header class="topbar" data-tour="top">' +
        '<button type="button" class="icon-btn" id="tb-nav" aria-label="Collapse or expand the menu" title="Menu">' + W.icon("menu") + "</button>" +
        '<div class="brand"><button type="button" class="avatar" id="tb-avatar" aria-label="Show the company name" aria-expanded="false" title="Your company"></button><span class="brand-name" id="tb-company"></span></div>' +
        '<div class="clock"><span id="tb-date" class="mono"></span><div class="speed" data-tour="speed" role="group" aria-label="Game speed">' +
          '<button type="button" data-speed="0" aria-label="Pause" title="Pause (Space pauses or resumes)">' + W.icon("pause") + '</button><button type="button" data-speed="0.5" title="Speed 0.5x (key 0)">½×</button><button type="button" data-speed="1" title="Speed 1x (key 1)">1×</button><button type="button" data-speed="2" title="Speed 2x (key 2)">2×</button><button type="button" data-speed="4" title="Speed 4x (key 3)">4×</button><button type="button" data-speed="8" title="Speed 8x (key 4)">8×</button>' +
        "</div></div>" +
        '<div class="stats" id="tb-stats"></div>' +
        '<div class="tb-right"><div class="meter" id="tb-meter" data-tour="meter"></div>' +
        '<button type="button" class="icon-btn dev-btn" id="tb-dev" aria-label="Developer tools" title="Developer tools"' + (Y.game && Y.game.flags.dev ? "" : " hidden") + ">Dev</button>" +
        '<button type="button" class="icon-btn" id="tb-bell" aria-label="Notifications" title="Notifications">' + W.icon("bell") + '<span class="dot" hidden></span></button>' +
        '<button type="button" class="icon-btn" id="tb-feed" aria-label="Show or hide the live feed" title="Live feed">' + W.icon("feed") + "</button></div>" +
      "</header>" +
      '<div class="banner" id="banner" hidden></div>' +
      '<nav class="sidebar" id="nav" aria-label="Panels"></nav>' +
      '<main class="main" id="panel" tabindex="-1"></main>' +
      '<aside class="feedcol" data-tour="feed"><div class="resizer left" data-resize="feed" title="Drag to resize, double-click to reset"></div><div class="resizer top" data-resize="feedh" title="Drag to resize, double-click to reset"></div><div class="feed-head"><h2>Live feed</h2><span class="feed-latest muted small" id="feed-latest"></span><span class="muted small" id="feed-rate"></span><button type="button" class="btn small feed-peek-btn" id="feed-peek" aria-expanded="false">Show</button></div><ol class="feed" id="feed" role="log" aria-label="Live feed posts" aria-live="off"></ol></aside>';

    U.$("#nav").innerHTML = '<div class="nav-groups">' + UI.NAV.map(function (gr) {
      return '<div class="nav-group"><span class="nav-title">' + esc(gr.group) + "</span>" + gr.items.map(function (it) {
        return '<button type="button" data-nav="' + it[0] + '" data-tour="nav-' + it[0] + '" title="' + esc(it[1]) + '">' + W.icon(it[0]) + '<span class="nav-label">' + esc(it[1]) + '</span><span class="nav-dot" hidden></span></button>';
      }).join("") + "</div>";
    }).join("") + "</div>" +
      '<button type="button" class="app-id" data-about="1" title="About You have reached your usage limit">' + W.logo(26) +
        '<span class="app-text"><span class="app-name">You have reached your usage limit</span><span class="app-meta">GPL-3.0 · miculpionier</span></span></button>' +
      '<div class="resizer right" data-resize="nav" title="Drag to resize, double-click to reset"></div>';
    U.$("#nav").addEventListener("click", function (ev) {
      if (ev.target.closest("[data-about]")) { Y.Start.about(); return; }
      var b = ev.target.closest("[data-nav]");
      if (b) UI.go(b.getAttribute("data-nav"));
    });
    U.$(".speed").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-speed]");
      if (!b) return;
      var v = +b.getAttribute("data-speed");
      Y.Main.setSpeed(v);
    });
    U.$("#tb-nav").addEventListener("click", function () { UI.layout.nav = !UI.layout.nav; UI.saveLayout(); UI.applyLayout(); });
    /* On narrow screens only the avatar shows; clicking it reveals the company name. */
    U.$("#tb-avatar").addEventListener("click", function () {
      var b = U.$(".topbar .brand"), on = !b.classList.contains("show-name");
      b.classList.toggle("show-name", on);
      this.setAttribute("aria-expanded", String(on));
    });
    document.addEventListener("click", function (ev) {
      var b = U.$(".topbar .brand");
      if (b && b.classList.contains("show-name") && !ev.target.closest(".topbar .brand")) { b.classList.remove("show-name"); U.$("#tb-avatar").setAttribute("aria-expanded", "false"); }
    });
    U.$("#tb-feed").addEventListener("click", function () { UI.layout.feed = !UI.layout.feed; UI.saveLayout(); UI.applyLayout(); });
    U.$("#feed-peek").addEventListener("click", function () { UI.layout.feedOpen = !UI.layout.feedOpen; UI.saveLayout(); UI.applyLayout(); });
    U.$("#tb-bell").addEventListener("click", UI.notifications);
    U.$("#tb-dev").addEventListener("click", function () { Y.Dev.tools(); });
    U.$("#tb-meter").addEventListener("click", function (ev) { if (ev.target.closest("[data-a=plan]")) UI.playerPlanModal(); });
    if (!UI._resize) { UI._resize = true; window.addEventListener("resize", function () { UI.redrawCharts(); }); }
    UI.applyLayout();
    UI.applyPrefs();
    UI.bindResize();
    var stEl = U.$("#tb-stats");
    stEl.addEventListener("scroll", UI.statsFade, { passive: true });
    stEl.addEventListener("wheel", function (ev) { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && stEl.scrollWidth > stEl.clientWidth) { stEl.scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false });
    if (!UI._statsResize) { UI._statsResize = true; window.addEventListener("resize", UI.statsFade); }
    UI.show(UI.panel);
    UI.updateTop();
    UI.renderFeed();
    UI.updateBanner();
  };

  /* Leaving a panel with staged edits asks first. */
  UI.markDirty = function (id, on) {
    UI.dirty[id] = !!on;
    var dot = U.$('[data-nav="' + id + '"] .nav-dot');
    if (dot) dot.hidden = !on;
  };
  UI.go = function (id) {
    if (id === UI.panel) return;
    var cur = UI.panel;
    if (UI.dirty[cur]) {
      UI.modal({ title: "Discard unsaved edits?", html: "<p>" + esc(UI.navName(cur)) + " has edits that are not applied yet. Applying them costs an action; leaving discards them.</p>",
        actions: [{ label: "Discard and leave", kind: "danger", onClick: function () { UI.markDirty(cur, false); UI.show(id); } }, { label: "Stay", kind: "primary" }] });
      return;
    }
    UI.show(id);
  };
  UI.show = function (id) {
    UI.remember(U.$("#panel"));
    UI.markDirty(UI.panel, false);
    UI.panel = id;
    U.$$("#nav [data-nav]").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-nav") === id); b.setAttribute("aria-current", b.getAttribute("data-nav") === id ? "page" : "false"); });
    UI.render();
    U.$("#panel").scrollTop = 0;
  };
  UI.formMem = {};
  UI.MEMO_PANELS = { models: 1, infra: 1, promotions: 1, advisor: 1, complaints: 1 };
  UI.remember = function (el) {
    if (!UI.MEMO_PANELS[UI.panel]) return;
    var mem = UI.formMem[UI.panel] = UI.formMem[UI.panel] || {};
    U.$$("input[id], select[id], textarea[id]", el).forEach(function (x) {
      if (x.type === "file") return;
      mem["#" + x.id] = x.type === "checkbox" || x.type === "radio" ? x.checked : x.value;
    });
    U.$$("[data-pick]", el).forEach(function (box) {
      var on = box.querySelector(".pick-item.on");
      if (!on) return;
      var custom = on.classList.contains("pick-custom");
      mem["pick:" + box.getAttribute("data-pick")] = custom ? { custom: on.querySelector("input").value } : { value: on.getAttribute("data-value") };
    });
  };
  UI.restore = function (el) {
    var mem = UI.formMem[UI.panel];
    if (!mem) return;
    Object.keys(mem).forEach(function (k) {
      if (k.indexOf("pick:") === 0) {
        var box = el.querySelector('[data-pick="' + k.slice(5) + '"]'), v = mem[k];
        if (!box) return;
        var item = v.custom !== undefined ? box.querySelector(".pick-custom") : box.querySelector('[data-value="' + v.value + '"]');
        if (!item || item.disabled) return;
        box.querySelectorAll(".pick-item").forEach(function (x) { x.classList.toggle("on", x === item); x.setAttribute("aria-pressed", String(x === item)); });
        if (v.custom !== undefined) item.querySelector("input").value = v.custom;
        return;
      }
      var x = el.querySelector(k);
      if (!x || x.disabled) return;
      if (x.type === "checkbox" || x.type === "radio") x.checked = mem[k]; else x.value = mem[k];
    });
    var first = el.querySelector("input, select");
    if (first) first.dispatchEvent(new Event("input", { bubbles: true }));
    el.querySelectorAll("[data-pick]").forEach(function (box) { box.dispatchEvent(new CustomEvent("pick", { bubbles: true, detail: { name: box.getAttribute("data-pick"), restored: true } })); });
  };
  UI.render = function () {
    var el = U.$("#panel"), top = el.scrollTop;
    var p = Y.Panels[UI.panel];
    UI.remember(el);
    el.innerHTML = "";
    if (p) p.render(el, g());
    UI.enhance(el);
    UI.restore(el);
    W.syncAll(el);
    el.scrollTop = top;
  };
  UI.enhance = function (el) {
    W.enhanceCards(el, UI.panel);
    W.sortable(el);
    W.balance(el);
  };
  UI.refresh = function () {
    UI.render(); UI.updateTop(); UI.updateBanner();
    var d = U.$("#tb-dev");
    if (d && g()) d.hidden = !g().flags.dev;
  };

  /* Live update: top bar, feed, and the active panel's live regions. */
  UI.update = function () {
    if (!g()) return;
    UI.updateTop();
    if (Y.Dev && g().flags.devOverlay) Y.Dev.overlay();
    UI.renderFeed();
    var p = Y.Panels[UI.panel], s = g();
    /* Live regions redraw once per in-game hour. While paused nothing changes, and redrawing would wipe
       half-made choices (a picked contract, a typed amount) inside those regions. */
    if (p && p.update && (s.hour !== UI._panelHour || UI.panel !== UI._panelId)) {
      UI._panelHour = s.hour; UI._panelId = UI.panel;
      p.update(U.$("#panel"), s);
    }
    var pr = U.$("#panel .panel");
    if (pr && pr._guards) pr._guards.forEach(function (f) { f(); });
    W.placeTerm();
  };
  UI.dayStamp = 0;
  UI._seen = {};
  UI.onNewDay = function () { UI.dayStamp++; };
  UI.dayChangedFor = function (key) {
    if (UI._seen[key] === UI.dayStamp) return false;
    UI._seen[key] = UI.dayStamp;
    return true;
  };
  UI.redrawCharts = function () {
    var p = Y.Panels && Y.Panels[UI.panel];
    if (p && p.charts && U.$("#panel")) p.charts(U.$("#panel"), g());
  };

  UI.lastDay = function (s) { return s.history[s.history.length - 1] || null; };

  UI.updateTop = function () {
    var s = g(); if (!s || !U.$("#tb-stats")) return;
    var day = Math.floor(s.hour / 24), h = s.hour % 24, H = UI.lastDay(s), L = s.live || {};
    U.$("#tb-company").textContent = s.company + (s.flags.tosViolated ? " · flagged" : "");
    var initials = s.company.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("") || "?";
    if (U.$("#tb-avatar").textContent !== initials) U.$("#tb-avatar").textContent = initials;
    var dd = U.dayToDate(day);
    U.$("#tb-date").textContent = U.DOW[U.dow(day)] + " " + dd.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][dd.getUTCMonth()] + " " + U.fmtHour(h);
    U.$("#tb-date").title = U.fmtDate(day) + ", day " + (day + 1);
    U.$$(".speed [data-speed]").forEach(function (b) {
      var v = +b.getAttribute("data-speed"), on = v === Y.Main.speed;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    var rn = U.$('[data-nav="research"]');
    if (rn) {
      var ra = s.research.active, pct = ra ? Math.min(100, (s.research.partial[ra] || 0) / D.RES[ra].cost * 100) : 0;
      rn.classList.toggle("busy", !!ra);
      var pb = rn.querySelector(".nav-progress");
      if (!pb) { pb = document.createElement("span"); pb.className = "nav-progress"; pb.innerHTML = "<i></i>"; rn.appendChild(pb); }
      pb.hidden = !ra;
      pb.firstChild.style.width = pct.toFixed(0) + "%";
      rn.title = ra ? "Research: " + D.RES[ra].name + ", " + pct.toFixed(0) + "%" : "Research";
    }
    var util = L.util || 0;
    var money = (s.money < 0 ? "-€" : "€") + U.fmtNum(Math.abs(s.money), 1);
    var stats = [
      ["Cash", money, s.money < 0 ? "bad" : "", "Company cash: " + U.fmtMoney(s.money) + (H ? ". Yesterday's profit: " + U.fmtMoney(H.revenue - H.cost) + "." : ".")],
      ["Users", U.fmtNum(Sim.totalUsers(s), 1), "", "Users and organizations across every sector: " + U.fmtInt(Sim.totalUsers(s)) + "."],
      [W.term("Load", "load"), U.fmtPct(util, 0), util > 1 ? "bad" : util > 0.85 ? "warn" : "", "Serving demand this hour as a share of serving capacity. Above 100% requests fail."],
      [W.term("Rep", "rep"), s.rep.toFixed(0), s.rep < 25 ? "bad" : s.rep < 45 ? "warn" : "", "Reputation " + s.rep.toFixed(1) + " of 100. It drives signups and churn; at 0 you lose."],
      [W.term("Complaints", "complaintRate"), H ? H.perK.toFixed(1) + "/k" : "-", H && H.perK > 1.8 ? "bad" : "", "Complaints yesterday for every 1,000 users" + (H ? ": " + H.perK.toFixed(2) + ", " + U.fmtInt(H.complaintsTotal) + " in total" : "") + ". Reputation falls above about 1.8."],
      [W.term("At limit", "hit"), H ? U.fmtPct(H.hitShare, 0) : "-", H && H.hitShare > 0.1 ? "warn" : "", "Share of users who hit a usage limit yesterday" + (H ? ": " + U.fmtInt(H.hitUsers) + " users" : "") + "."]
    ];
    var key = stats.map(function (x) { return x[1] + x[2]; }).join("|");
    if (UI._statsKey !== key) {
      UI._statsKey = key;
      U.$("#tb-stats").innerHTML = stats.map(function (x) {
        return '<div class="stat ' + x[2] + '"><span class="k">' + x[0] + '</span><span class="v">' + W.term(x[1], null, x[3]) + "</span></div>";
      }).join("");
      UI.statsFade();
    }
    var meter = U.$("#tb-meter");
    if (P.unlimited(s)) {
      var mk = "unl";
      if (UI._meterKey !== mk) { UI._meterKey = mk; meter.innerHTML = '<span class="k">' + W.term("Actions", "actions") + '</span><span class="v">unlimited</span><span class="k">' + (s.flags.devUnlimited ? "dev" : "rules") + "</span>"; }
      meter.classList.remove("empty");
      return;
    }
    var rem = P.remaining(s), cr = P.creditTotal(s), b = s.player.budget, cost = P.actionCost(s);
    var share = b > 0 ? rem / b : 0;
    var mkey = [rem, b, cr, P.hoursToReset(s), s.player.loadMult, cost].join("|");
    if (UI._meterKey !== mkey) {
      UI._meterKey = mkey;
      meter.innerHTML =
        '<span class="k">' + W.term("Actions", "actions") + "</span>" +
        '<span class="v">' + W.term(rem + "/" + b, null, rem + " actions left of the " + b + " in this window. The window resets on " + U.dayToIso(s.player.resetDay) + ", the only point where the budget refills.") + "</span>" +
        '<span class="bar" role="progressbar" aria-label="Actions left" aria-valuemin="0" aria-valuemax="' + b + '" aria-valuenow="' + rem + '"><i style="width:' + Math.round(share * 100) + '%"></i></span>' +
        '<span class="k">' + W.term(P.resetText(s), "reset") + " " + W.term("×" + s.player.loadMult.toFixed(2), "loadmult") + "</span>" +
        (cr ? '<span class="credits"><span class="k">' + W.term("Credits", "credits") + '</span><span class="v">' + cr + "</span></span>" : "") +
        '<button type="button" class="link" data-a="plan">Plan</button>';
    }
    meter.classList.toggle("empty", rem < cost);
    meter.classList.toggle("on-credits", rem < cost && P.creditTotal(s) >= cost);
  };

  UI.updateBanner = function () {
    var s = g(), el = U.$("#banner");
    if (!s || !el) return;
    var msg = "";
    if (s.flags.tosViolated) msg = 'Account flagged: developer mode was used in this game, which violates the fictional ' + W.term("Terms of Service", "tos") + ". Milestones still count, but the end screen will say so.";
    el.hidden = !msg;
    if (msg && el.getAttribute("data-msg") !== msg) { el.innerHTML = msg; el.setAttribute("data-msg", msg); }
  };

  /* ---------- Feed ---------- */
  UI.feedItem = function (f) {
    var sec = D.SECTOR[f.sector];
    var cause = f.cause === "praise" ? "Praise" : f.cause === "rival" ? "Rival" : (D.CAUSES.filter(function (c) { return c.id === f.cause; })[0] || { name: f.cause }).name;
    return '<li class="post cause-' + f.cause + '"><div class="post-meta"><span class="handle">' + esc(f.handle) + '</span><span class="tag">' + esc(cause) + "</span></div>" +
      '<p class="post-text">' + esc(f.text) + '</p><div class="post-foot">' + [sec ? sec.name : "", f.plan, U.fmtHour(f.hour % 24)].filter(Boolean).map(esc).join(" · ") + "</div></li>";
  };
  UI.renderFeed = function () {
    var s = g(); if (!s) return;
    var el = U.$("#feed");
    var top = s.feed.length ? s.feed[0].hour + s.feed[0].text : "";
    if (el.getAttribute("data-top") === top) return;
    el.setAttribute("data-top", top);
    el.innerHTML = s.feed.slice(0, 40).map(UI.feedItem).join("") || '<li class="muted small">Posts appear as soon as users have something to say.</li>';
    U.$("#feed-latest").textContent = s.feed.length ? s.feed[0].text : "";
    var L = s.live;
    if (L) {
      var t = 0; for (var c in L.complaints) t += L.complaints[c];
      U.$("#feed-rate").textContent = U.fmtNum(t) + " complaints/h";
    }
  };

  /* ---------- Toasts and modals ---------- */
  /* Toasts link to the event-log entry they came from: click for the full story. */
  UI.toast = function (text, kind, entry) {
    var box = U.$("#toasts");
    if (!box) return;
    var t = document.createElement("button");
    t.type = "button";
    t.className = "toast " + (kind || "");
    t.textContent = text;
    t.title = "Show details";
    t.addEventListener("click", function () { t.remove(); UI.showEntry(entry || UI.findEntry(text), text); });
    box.appendChild(t);
    /* Longer messages stay longer; hovering keeps a toast on screen. */
    var life = Math.min(12000, 5000 + text.length * 45), timer = null;
    var arm = function (ms) { clearTimeout(timer); timer = setTimeout(function () { t.classList.add("out"); timer = setTimeout(function () { t.remove(); }, 500); }, ms); };
    t.addEventListener("mouseenter", function () { clearTimeout(timer); t.classList.remove("out"); });
    t.addEventListener("mouseleave", function () { arm(2500); });
    arm(life);
    while (box.children.length > 3) box.firstChild.remove();
    if (kind === "good" || kind === "bad" || kind === "warn") { UI.notify(text, kind, entry); if (Y.Sound) Y.Sound.play(kind); }
  };

  UI.modal = function (opts) {
    var root = U.$("#modal-root");
    var wrap = document.createElement("div"), opener = document.activeElement;
    wrap.className = "modal-wrap" + (opts.kind ? " modal-" + opts.kind : "");
    wrap.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(opts.title) + '">' +
      '<h2 class="modal-title">' + esc(opts.title) + "</h2>" +
      '<div class="modal-body">' + (opts.html || "") + "</div>" +
      '<div class="modal-actions"></div></div>';
    var acts = wrap.querySelector(".modal-actions");
    var close = function () {
      wrap.remove();
      if (opts.onClose) opts.onClose();
      /* Focus goes back to where it was, unless another dialog is still open. */
      var top = document.querySelectorAll("#modal-root .modal-wrap");
      if (top.length) { var b = top[top.length - 1].querySelector(".modal-actions .btn"); if (b) b.focus({ preventScroll: true }); }
      else if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
    };
    (opts.actions || [{ label: "Close", kind: "primary" }]).forEach(function (a) {
      var b = document.createElement("button");
      b.className = "btn " + (a.kind || "");
      b.textContent = a.label;
      if (a.disabled) b.disabled = true;
      b.addEventListener("click", function () {
        var keep = a.onClick ? a.onClick(wrap) : false;
        if (keep !== true) close();
      });
      acts.appendChild(b);
    });
    if (opts.dismissable !== false) {
      wrap.addEventListener("click", function (ev) { if (ev.target === wrap) close(); });
    }
    root.appendChild(wrap);
    var first = wrap.querySelector(".modal-actions .btn.primary") || wrap.querySelector(".modal-actions .btn") || wrap.querySelector(".modal-body .btn");
    if (first) first.focus({ preventScroll: true });
    U.$$(".modal, .modal-body", wrap).forEach(function (x) { x.scrollTop = 0; });
    if (opts.onOpen) opts.onOpen(wrap);
    return { el: wrap, close: close };
  };
  UI.anyModal = function () { return !!U.$("#modal-root .modal-wrap"); };
  /* Keyboard focus stays inside the top dialog while one is open. */
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Tab") return;
    var all = document.querySelectorAll("#modal-root .modal-wrap");
    if (!all.length) return;
    var top = all[all.length - 1];
    var f = Array.prototype.filter.call(top.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"), function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!top.contains(document.activeElement)) { ev.preventDefault(); first.focus(); }
    else if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  });

  /* Crises pause the game until acknowledged. */
  UI.crisis = function (title, text) {
    UI.toast(title, "bad", g() ? g().log[0] : null);
    if (!Y.Main.pauseOnCrisis) return;
    var prev = Y.Main.speed;
    Y.Main.setSpeed(0);
    UI.modal({ title: title, kind: "crisis", html: "<p>" + esc(text) + "</p>", actions: [{ label: "Continue", kind: "primary" }],
      onClose: function () { if (!UI.anyModal() && !g().flags.gameOver) Y.Main.setSpeed(prev); } });
  };

  /* Ultra tier: a government asks to evaluate the ultra model. Answering is free. */
  UI.ultraEvalOffer = function () {
    var s = g();
    var prev = Y.Main.speed;
    Y.Main.setSpeed(0);
    UI.modal({
      title: "Government evaluation request", kind: "crisis", dismissable: false,
      html: "<p>A government safety institute asks to evaluate your ultra-tier model before it spreads further. Accepting reserves " + U.fmtInt(D.ULTRA.evalGpus) +
        " GPUs for " + D.ULTRA.evalDays + " days, raises reputation by 3 and boosts education, health and government signups for 20 days. Declining costs " + U.fmtMoney(5e6) + " in compliance work and 2 reputation.</p>",
      actions: [
        { label: "Accept evaluation", kind: "primary", onClick: function () { Y.Actions.answerEval(s, true); } },
        { label: "Decline", onClick: function () { Y.Actions.answerEval(s, false); } }
      ],
      onClose: function () { S.save(s); if (!UI.anyModal() && !s.flags.gameOver) Y.Main.setSpeed(prev); }
    });
  };

  UI.choice = function (title, html, actions) {
    var s = g();
    var prev = Y.Main.speed;
    Y.Main.setSpeed(0);
    UI.modal({ title: title, kind: "crisis", dismissable: false, html: html, actions: actions,
      onClose: function () { S.save(s); if (!UI.anyModal() && !s.flags.gameOver) Y.Main.setSpeed(prev); } });
  };
  /* A new lawsuit: settle now or fight until the trial. Answering is free. */
  UI.lawsuit = function (c) {
    var s = g(), Lg = Y.Legal;
    UI.choice("Lawsuit: " + U.cap(c.title), "<p>" + esc(c.text) + "</p>" +
      '<dl class="kv"><dt>Claimed</dt><dd>' + U.fmtMoney(c.claimed) + "</dd><dt>Settle now</dt><dd>" + U.fmtMoney(Lg.settleAmount(s, c)) + "</dd>" +
      "<dt>Legal fees if you fight</dt><dd>" + U.fmtMoney(Lg.dailyFees(s, c)) + " a day</dd><dt>Trial</dt><dd>" + U.dayToIso(c.trial) + "</dd><dt>Win chance at trial</dt><dd>" + U.fmtPct(Lg.winChance(s, c), 0) + "</dd></dl>" +
      "<p>Losing costs roughly 60% to 130% of the claim" + (c.grave ? ", more for gross negligence," : "") + " plus reputation. You can still settle later in the Legal panel. Answering is free.</p>",
      [{ label: "Fight", kind: "primary" }, { label: "Settle for " + U.fmtMoney(Lg.settleAmount(s, c)), onClick: function () { Lg.settle(s, c.id); UI.refresh(); } }, { label: "Open Legal", onClick: function () { UI.go("legal"); } }]);
  };
  UI.dealOffer = function (deal) {
    var s = g(), sec = D.SECTOR[deal.sector];
    var load = deal.n * sec.tokensPerDay / 24 / D.TOK_PER_GPU_HOUR;
    UI.choice("Deal offer", "<p>" + esc(deal.label.charAt(0).toUpperCase() + deal.label.slice(1)) + " wants to bring " + deal.n + " " + sec.unit + " to " + esc(sec.name) + " at your current " + esc(deal.fee) +
      ". That adds roughly " + U.fmtInt(load) + " GPUs of average serving demand. Answering is free.</p>",
      [{ label: "Accept deal", kind: "primary", onClick: function () { Y.Actions.acceptDeal(s, deal); } }, { label: "Decline" }]);
  };
  UI.pressProbe = function (hit) {
    var s = g();
    UI.choice("A journalist asks about your limits", "<p>A reporter is writing about AI usage limits and notes that " + U.fmtPct(hit) + " of your users hit one yesterday. They ask for a comment. Answering is free.</p>" +
      "<p>An open answer works best when you can point to a published limits page (research Transparent limits page).</p>",
      [{ label: "Explain openly", kind: "primary", onClick: function () { Y.Actions.answerProbe(s, true); } }, { label: "No comment", onClick: function () { Y.Actions.answerProbe(s, false); } }]);
  };


  /* ---------- Actions that cost from the player's budget ---------- */
  UI.act = function (label, fn, key, confirmed) {
    var s = g();
    if (!s || s.flags.gameOver) return false;
    var cost = P.actionCost(s, key);
    if (cost && !P.canAct(s, key)) { UI.limitReached(cost); return false; }
    if (!confirmed && UI.lowWarning(s, cost)) {
      var left = P.remaining(s) - cost;
      UI.modal({ title: "Use some of your last actions?", html: "<p>" + esc(label) + " costs " + P.costLabel(s, key) + " and leaves <strong>" + left + "</strong> action" + (left === 1 ? "" : "s") +
        " until the reset on " + U.dayToIso(s.player.resetDay) + ", in " + P.resetText(s) + ". The budget does not refill before then.</p>" +
        '<p class="muted small">Change this warning in Settings, Rules. Answering is free.</p>',
        actions: [{ label: "Go ahead", kind: "primary", onClick: function () { if (s.rules.warnOnce !== false) s.player.warnedReset = s.player.resetDay; UI.act(label, fn, key, true); } }, { label: "Cancel" }] });
      return false;
    }
    var src = P.spend(s, key);
    if (!src) { UI.limitReached(); return false; }
    var top = s.log[0];
    var res = fn();
    var entry = s.log[0] !== top ? s.log[0] : null;
    if (res === false) { /* refund when the action could not run */
      P.refund(s, cost, src);
      return false;
    }
    UI.markDirty(UI.panel, false);
    /* Goals are checked at once, so the dashboard shows a finished goal without waiting for the next day. */
    Sim.checkGoals(s);
    S.save(s);
    UI.toast(label + (cost ? "\u00a0·\u00a0" + cost + (src === "credits" ? "\u00a0credit" : "\u00a0action") + (cost > 1 ? "s" : "") : ""), "", entry);
    UI.refresh();
    return true;
  };

  /* Whether an action paid from the window budget would leave fewer actions than the chosen warning level. */
  UI.lowWarning = function (s, cost) {
    var w = s.rules.warnLow || "5";
    if (!cost || w === "off" || P.unlimited(s) || P.remaining(s) < cost) return false;
    if (s.rules.warnOnce !== false && s.player.warnedReset === s.player.resetDay) return false;
    var limit = w === "pct20" ? Math.ceil(s.player.budget * 0.2) : +w;
    return P.remaining(s) - cost < limit;
  };
  UI.limitReached = function (need) {
    var s = g();
    if (Y.Sound) Y.Sound.play("limit");
    UI.modal({
      title: "You have reached your usage limit",
      kind: "limit",
      html: '<p class="lead">Your ' + W.term("action budget", "actions") + " for this window is used up.</p>" +
        "<p>It " + W.term("resets", "reset") + " on " + U.dayToIso(s.player.resetDay) + ", in <strong>" + P.resetText(s) + "</strong>. No other action refills it before then. The size of the next window follows your company's average compute load over this window: a busy fleet means fewer actions for you. Current " + W.term("load multiplier", "loadmult") + ": <strong>×" + s.player.loadMult.toFixed(2) + "</strong>." +
        (need > 1 ? " The change you tried needs " + need + " actions." : "") + "</p>" +
        "<p>The game keeps running while you wait. You can also buy " + W.term("temporary credits", "credits") + " or move to a bigger player plan, both paid from company cash.</p>",
      actions: [
        { label: "Wait for reset", kind: "primary", onClick: function () { Y.Main.fastForwardToReset(); } },
        { label: s.rules.credits === false ? "Player plans" : "Credits and plans", onClick: function () { setTimeout(UI.playerPlanModal, 0); } },
        { label: "Tips", onClick: function () { setTimeout(UI.playerTips, 0); } },
        { label: "Close" }
      ]
    });
  };

  /* Support for the player: how to make your own actions last. */
  UI.PLAYER_TIPS = [
    ["Batch your edits", "Classifiers, sampling, staffing and plan edits are staged locally. Change everything you want first, then apply once: one action for the whole batch."],
    ["Check before you spend", "The plan forecast, the limit advisor, the classifier estimates, the model configuration preview and every chart are free. Use them before you press a button that costs an action."],
    ["Keep the fleet cool", "The next window's budget follows this window's average load: below 60% gives ×1.25, above 120% only ×0.45. The budget of the current window never changes once it is set."],
    ["Free things stay free", "Pausing, speed, saving, exporting, renaming models and tiers, switching the player plan, buying credits and answering decision dialogs never cost an action."],
    ["Time your credits", "Credits are used after the window budget runs out and expire after the validity you choose. Buy them right before a busy stretch."],
    ["Let things run", "Plans that follow a tier pick up new releases by themselves, and research keeps running between actions. Not every day needs an action."],
    ["Plan the window", "A window lasts 30 in-game days. Spending most of it in the first week leaves little for surprises later."],
    ["Wait smartly", "When the budget runs out, \"Wait for reset\" fast-forwards to the reset date. Watch the dashboard on the way: the numbers keep moving."]
  ];
  UI.tipsHtml = function () {
    return '<dl class="defs">' + UI.PLAYER_TIPS.map(function (t) { return "<dt>" + esc(t[0]) + "</dt><dd>" + esc(t[1]) + "</dd>"; }).join("") + "</dl>";
  };
  UI.playerTips = function () {
    UI.modal({ title: "How to make your actions last longer", html: UI.tipsHtml(), actions: [{ label: "Close", kind: "primary" }] });
  };

  /* Player plans and credits: preset choices plus a custom amount. */
  UI.playerPlanModal = function () {
    var s = g(), day = Math.floor(s.hour / 24);
    var planOpts = D.PLAYER_PLANS.map(function (p) {
      return { value: p.id, label: p.name, sub: '<span class="block">' + (p.monthly ? U.fmtMoney(P.planMonthly(s, p)) + "/month" : "No cost") + '</span><span class="block">' + Math.round(D.BASE_ACTIONS * p.mult) + " actions per window</span>" };
    });
    var credits = s.player.credits.length ? s.player.credits.map(function (c) {
      return "<li>" + c.n + " credits, expire in " + Math.max(0, c.expiresDay - day) + " d</li>";
    }).join("") : '<li class="muted">No credits.</li>';
    var html =
      "<p>Every change you apply costs " + W.term("actions", "actions") + ": one for routine edits, two or three for bigger decisions such as releasing a model, staffing, training or building. Each button shows its cost. Viewing, speed, saving and decision dialogs are free.</p>" +
      '<p class="muted">Window budget: <strong>' + s.player.budget + "</strong> = base " + D.BASE_ACTIONS + " × " + W.term("load ×" + s.player.loadMult.toFixed(2), "loadmult") + " × plan ×" + P.planDef(s).mult +
      (s.rules.budget === "relaxed" ? " × relaxed rules ×2" : "") + ". Remaining now: <strong>" + P.remaining(s) + "</strong>, until " + U.dayToIso(s.player.resetDay) + ".</p>" +
      (s.player.pendingPlan ? '<p class="small">Scheduled: ' + esc(D.PLAYER_PLANS.filter(function (p) { return p.id === s.player.pendingPlan; })[0].name) + " from " + U.dayToIso(s.player.resetDay) + ". Upgrades apply at once; downgrades wait for the reset.</p>" : "") +
      '<section class="sub"><h3>Player plan</h3>' + W.choices("pplan", planOpts, s.player.plan) +
      '<div class="row"><button type="button" class="btn primary" data-a="switch">Switch plan</button><span class="muted small">Billed hourly from company cash.</span></div></section>' +
      (s.rules.credits === false ? '<section class="sub"><h3>Temporary credits</h3><p class="muted">Buying action credits is switched off in this game\'s rules (Settings, Rules).</p></section>' : '<section class="sub"><h3>Temporary credits</h3>' +
      '<div class="field"><span>Amount</span>' + W.choices("camt", D.CREDIT_AMOUNTS.map(function (n) { return { value: n, label: n + " actions", sub: U.fmtMoney(P.creditPrice(n, 7, s)) }; }), 5, { label: "Custom", min: 1, max: 500, unit: "actions", value: 15 }, "row") + "</div>" +
      '<div class="field"><span>Valid for</span>' + W.choices("cdays", D.CREDIT_DAYS.map(function (d) { return { value: d.days, label: d.days + " days", sub: d.mult === 1 ? "base price" : "+" + Math.round((d.mult - 1) * 100) + "%" }; }), 7, null, "row") + "</div>" +
      '<div class="row"><button type="button" class="btn primary" data-a="buy">Buy</button><span id="cprice" class="mono"></span></div>' +
      '<p class="muted small">Credits are kept separate from the window budget and are spent only once the budget is used up. Larger packs are cheaper per action; they are paid once from company cash.</p>' +
      '<ul class="plain">' + credits + "</ul></section>");
    UI.modal({
      title: "Your usage limit",
      html: html,
      onOpen: function (w) {
        var price = function () {
          if (!w.querySelector("#cprice")) return;
          var n = Math.round(+W.pickValue(w, "camt") || 0), d = +W.pickValue(w, "cdays") || 7;
          w.querySelector("#cprice").textContent = n > 0 ? n + " actions for " + d + " days: " + U.fmtMoney(P.creditPrice(n, d, s)) : "Choose an amount";
        };
        w.addEventListener("pick", price);
        price();
        w.addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-a]");
          if (!b) return;
          if (b.getAttribute("data-a") === "switch") {
            var v = W.pickValue(w, "pplan");
            if (v && (v !== s.player.plan || s.player.pendingPlan)) {
              P.setPlan(s, v); S.save(s); UI.updateTop();
              UI.toast(s.player.pendingPlan ? "Plan change scheduled for " + U.dayToIso(s.player.resetDay) : "Player plan: " + P.planDef(s).name, "good", s.log[0]);
            }
          } else if (b.getAttribute("data-a") === "buy") {
            var n = Math.round(+W.pickValue(w, "camt") || 0), d = +W.pickValue(w, "cdays") || 7;
            if (s.rules.credits === false) return;
            if (!(n >= 1 && n <= 500)) { UI.toast("Choose between 1 and 500 actions", "bad"); return; }
            P.buyCredits(s, n, d); S.save(s); UI.updateTop();
            UI.toast("Bought " + n + " action credits", "good", s.log[0]);
            var list = w.querySelector(".sub:last-child ul.plain");
            if (list) list.innerHTML = s.player.credits.map(function (c) { return "<li>" + c.n + " credits, expire in " + Math.max(0, c.expiresDay - Math.floor(s.hour / 24)) + " d</li>"; }).join("");
          }
        });
        W.balance(w);
      },
      actions: [{ label: "Close", kind: "primary" }]
    });
  };

  /* ---------- Storage notice ---------- */
  UI.leaveNotice = function () {
    var s = g();
    S.setInformed();
    if (S.storagePref() === "local") return;
    UI.modal({
      title: "Your progress is stored in this tab only",
      html: "<p>The game autosaves to <strong>sessionStorage</strong>. That storage belongs to this browser tab and is deleted when the tab or the browser closes.</p>" +
        "<p>Switch to <strong>localStorage</strong> to keep the save on this device across browser sessions, or export a save file. You can change this later in Settings.</p>",
      actions: [
        { label: "Use localStorage", kind: "primary", onClick: function () { S.setStoragePref("local", s); UI.toast("Saving with localStorage", "good"); } },
        { label: "Export save file", onClick: function () { UI.exportSave(); return true; } },
        { label: "Keep in this tab only" }
      ]
    });
  };

  UI.exportSave = function () {
    var s = g();
    var blob = new Blob([JSON.stringify(s)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "usage-limit-save-" + s.company.replace(/[^\w-]+/g, "_") + "-day" + (Math.floor(s.hour / 24) + 1) + ".json";
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  UI.importSave = function (file, done) {
    var r = new FileReader();
    r.onload = function () {
      var st = null;
      try { st = S.validate(JSON.parse(r.result)); } catch (e) { st = null; }
      if (!st) { UI.toast("That file is not a valid save", "bad"); return; }
      Y.Main.start(st, false, UI.resumeSpeed());
      if (done) done();
      UI.toast("Save loaded", "good");
    };
    r.readAsText(file);
  };

  /* ---------- Start screen ---------- */

  /* ---------- Notifications ---------- */
  UI.notes = [];
  UI.notify = function (text, kind, entry) {
    UI.notes.unshift({ text: text, kind: kind || "", hour: g() ? g().hour : 0, read: false, entry: entry || null });
    if (UI.notes.length > 60) UI.notes.length = 60;
    var dot = U.$("#tb-bell .dot");
    if (dot) dot.hidden = false;
  };
  UI.notifications = function () {
    var dot = U.$("#tb-bell .dot");
    if (dot) dot.hidden = true;
    UI.modal({
      title: "Notifications",
      html: UI.notes.length ? '<ul class="notes">' + UI.notes.map(function (n, i) {
        return '<li><button type="button" class="note ' + esc(n.kind) + '" data-note="' + i + '"><span class="when mono">d' + (Math.floor(n.hour / 24) + 1) + " " + U.fmtHour(n.hour % 24) + "</span><span>" + esc(n.text) + "</span></button></li>";
      }).join("") + "</ul>" : '<p class="muted">Nothing yet.</p>',
      onOpen: function (w) {
        w.addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-note]");
          if (!b) return;
          var n = UI.notes[+b.getAttribute("data-note")];
          w.remove();
          UI.showEntry(n.entry || UI.findEntry(n.text), n.text);
        });
      },
      actions: [{ label: "Clear", onClick: function () { UI.notes = []; } }, { label: "Open event log", onClick: function () { UI.go("log"); } }, { label: "Close", kind: "primary" }]
    });
  };

  /* Find the event-log entry behind a short message. */
  UI.findEntry = function (text) {
    var s = g();
    if (!s) return null;
    var t = String(text || "").toLowerCase();
    var best = null;
    s.log.slice(0, 60).some(function (l) {
      var title = l.title.toLowerCase();
      if (t.indexOf(title) >= 0 || title.indexOf(t) >= 0 || (l.text && t.length > 8 && l.text.toLowerCase().indexOf(t.split(":").pop().trim()) >= 0)) { best = l; return true; }
      return false;
    });
    return best;
  };
  UI.showEntry = function (entry, fallback) {
    var s = g();
    if (!entry) {
      UI.modal({ title: fallback || "Event", html: '<p class="muted">No further details were recorded for this message.</p>',
        actions: [{ label: "Open event log", onClick: function () { UI.go("log"); } }, { label: "Close", kind: "primary" }] });
      return;
    }
    var related = s ? s.log.filter(function (l) { return l !== entry && l.title === entry.title; }).slice(0, 5) : [];
    UI.modal({
      title: entry.title,
      kind: entry.kind === "bad" ? "crisis" : "",
      html: '<p class="muted small">' + U.fmtDate(Math.floor(entry.hour / 24)) + " · " + U.fmtHour(entry.hour % 24) + " · day " + (Math.floor(entry.hour / 24) + 1) + "</p>" +
        (entry.text ? "<p>" + esc(entry.text) + "</p>" : "") +
        (related.length ? '<h3>Earlier, same kind</h3><ul class="plain small">' + related.map(function (l) { return "<li>Day " + (Math.floor(l.hour / 24) + 1) + ": " + esc(l.text || l.title) + "</li>"; }).join("") + "</ul>" : ""),
      actions: [{ label: "Open event log", onClick: function () { UI.logFocus = entry; UI.go("log"); } }, { label: "Close", kind: "primary" }]
    });
  };

  /* ---------- Pause menu ---------- */
  UI.pauseMenu = function () {
    if (!g() || U.$(".modal-pause")) return;
    var prev = Y.Main.speed || Y.Main.lastSpeed || 1;
    Y.Main.setSpeed(0);
    var s = g();
    var resume = function () { if (!UI.anyModal() && !s.flags.gameOver) Y.Main.setSpeed(prev); };
    UI.modal({
      title: "Paused", kind: "pause",
      html: '<div class="menu-list">' +
        '<button type="button" class="btn primary" data-m="resume">Resume</button>' +
        '<button type="button" class="btn" data-m="save">Save now</button>' +
        '<button type="button" class="btn" data-m="settings">Settings</button>' +
        '<button type="button" class="btn" data-m="help">Help</button>' +
        '<button type="button" class="btn" data-m="tos">Terms of Service</button>' +
        '<button type="button" class="btn danger" data-m="quit">Quit to title</button></div>',
      actions: [],
      onOpen: function (w) {
        w.addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-m]");
          if (!b) return;
          var m = b.getAttribute("data-m");
          w.remove();
          if (m === "resume") resume();
          else if (m === "save") { S.save(s); UI.toast("Saved", "good"); resume(); }
          else if (m === "settings" || m === "help") { UI.go(m); }
          else if (m === "tos") Y.Start.showTerms(false);
          else if (m === "quit") { S.save(s); Y.Main.stop(); Y.game = null; Y.Start.title(); }
        });
      },
      onClose: resume
    });
  };

  /* ---------- Game over ---------- */
  UI.shortcuts = function () {
    var rows = [["Space", "Pause or resume"], ["0", "Speed ½×"], ["1", "Speed 1×"], ["2", "Speed 2×"], ["3", "Speed 4×"], ["4", "Speed 8×"],
      ["Escape", "Close the open dialog, or open the pause menu"], ["Enter or Space", "On a dotted word: show its explanation"], ["Tab and Shift+Tab", "Move between controls"]];
    UI.modal({ title: "Keyboard shortcuts", html: "<p>Shortcuts work when no text field has focus, and are paused during the guided tour.</p>" +
      '<dl class="kv">' + rows.map(function (r) { return "<dt><kbd>" + esc(r[0]) + "</kbd></dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>",
      actions: [{ label: "Close", kind: "primary" }] });
  };
  UI.score = function (s) {
    var days = Math.floor(s.hour / 24), H = UI.lastDay(s) || { perK: 3 };
    var sc = days * 10 + Math.sqrt(Math.max(0, Sim.totalUsers(s))) * 2 + s.goals.length * 250 + Math.max(0, s.rep) * 10 + Math.max(0, 2 - H.perK) * 300 + Y.Ending.bonus(s);
    return Math.round(sc * (s.flags.tosViolated ? 0.5 : 1));
  };
  UI.gameOver = function () {
    var s = g(), go = s.flags.gameOver, H = UI.lastDay(s), E = Y.Ending, T = Y.PH;
    Y.Main.setSpeed(0);
    /* Decisions still open on the last day no longer matter: the end screen replaces them. */
    document.querySelectorAll("#modal-root .modal-wrap").forEach(function (w) { w.remove(); });
    if (Y.Tour && Y.Tour.running()) Y.Tour.end(true);
    if (Y.Sound) Y.Sound.play(go.kind === "win" ? "win" : go.kind === "review" ? "good" : "bad");
    var hist = s.history, gr = E.grades(s), sg = E.scenarioGoal(s);
    var title = go.kind === "win" ? "You won: " + go.reason : go.kind === "review" ? "Final review" : "Game over: " + go.reason;
    var tl = (s.timeline || []).slice(-40).reverse();
    UI.modal({
      title: title,
      kind: go.kind === "win" || go.kind === "review" ? "" : "crisis",
      dismissable: false,
      html: "<p>" + esc(go.text) + "</p>" +
        '<div class="score"><span class="k">Score</span><span class="v">' + U.fmtInt(UI.score(s)) + "</span>" + (s.flags.tosViolated ? '<span class="muted small">Halved: developer mode violated the Terms of Service.</span>' : "") + "</div>" +
        "<h3>Report card: " + gr.overall + "</h3>" + T.table(["Area", "Grade", "Why"], gr.rows.map(function (r) { return [esc(r.name), '<strong class="grade grade-' + r.grade + '">' + r.grade + "</strong>", esc(r.detail)]; })) +
        (sg ? '<p class="small">Scenario goal: ' + esc(sg.text) + " " + (s.flags.scenarioDone !== undefined ? '<span class="good">Reached on ' + U.dayToIso(s.flags.scenarioDone) + ".</span>" : '<span class="muted">Not reached.</span>') + "</p>" : "") +
        "<h3>Against the rivals</h3>" + T.table(["Lab", "Best model", "Consumer plan", "Users at the limit"], E.rivals(s)) +
        '<canvas class="chart" id="go-chart"></canvas>' +
        '<dl class="kv"><dt>Days played</dt><dd>' + Math.floor(s.hour / 24) + "</dd>" +
        "<dt>Users at the end</dt><dd>" + U.fmtNum(Sim.totalUsers(s)) + "</dd>" +
        "<dt>Founders' share</dt><dd>" + (s.world ? U.fmtPct(s.world.board.founder, 1) : "-") + "</dd>" +
        "<dt>Most users</dt><dd>" + U.fmtNum(Math.max.apply(null, hist.map(function (x) { return x.totalUsers; }).concat([0]))) + "</dd>" +
        "<dt>Models released</dt><dd>" + s.models.filter(function (m) { return m.releasedDay !== null; }).length + "</dd>" +
        "<dt>Research completed</dt><dd>" + s.research.done.length + "</dd>" +
        "<dt>Goals and milestones</dt><dd>" + s.goals.length + " of " + D.GOALS.length + "</dd>" +
        "<dt>Complaint rate at the end</dt><dd>" + (H ? H.perK.toFixed(2) : "-") + "</dd>" +
        "<dt>Action credits bought</dt><dd>" + s.player.creditsBought + "</dd>" +
        (s.flags.branchRun ? "<dt>Strategy comparison run</dt><dd>" + s.flags.branchRun + "</dd>" : "") + "</dl>" +
        "<h3>Timeline of key decisions and events</h3>" + (tl.length ? '<ol class="timeline">' + tl.map(function (x) {
          return '<li class="' + esc(x.kind) + '"><span class="mono small">' + U.dayToIso(x.day) + "</span> " + esc(x.title) + "</li>";
        }).join("") + "</ol>" : '<p class="muted">Nothing recorded.</p>'),
      onOpen: function (w) {
        var h = hist.slice(-200);
        Y.Charts.line(w.querySelector("#go-chart"), [
          { name: "Users (millions)", data: h.map(function (x) { return x.totalUsers / 1e6; }) },
          { name: "Reputation / 10", data: h.map(function (x) { return x.rep / 10; }) }
        ], h.map(function (x) { return "d" + (x.day + 1); }), function (v) { return v.toFixed(1); });
      },
      actions: (go.kind === "win" || go.kind === "review" ? [{ label: "Keep playing", kind: "primary", onClick: function () { E.keepPlaying(s); Y.Main.clearOver(); S.save(s); UI.refresh(); } }] : []).concat([
        { label: "New game", kind: go.kind === "win" || go.kind === "review" ? "" : "primary", onClick: function () { S.clear(); Y.game = null; Y.Start.title(); } },
        { label: "Export final save", onClick: function () { UI.exportSave(); return true; } }
      ]).concat(Y.Branch && Y.Branch.matches(s) ? [{ label: "Record and go back to the branch point", onClick: function () { Y.Branch.record(s, "Run " + (s.flags.branchRun || 1)); Y.Branch.back(); } }] : [])
    });
  };
})();
