/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Shared helpers for all panels: cards, tables, charts, number parsing, logs. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, Sim = Y.Sim, UI = Y.UI, C = Y.Charts, W = Y.W;
  var esc = U.esc;
  var H = (Y.PH = {});

  /* ================= Shared helpers ================= */
  H.root = function (el, title, intro, tools) {
    var root = document.createElement("div");
    root.className = "panel";
    root.innerHTML = '<header class="panel-head"><div class="panel-title"><h1>' + esc(title) + "</h1>" + (tools || "") + "</div>" + (intro ? '<p class="lede">' + intro + "</p>" : "") + "</header>";
    el.appendChild(root);
    return root;
  };
  H.card = function (title, body, cls) {
    return '<section class="card ' + (cls || "") + '">' + (title ? "<h2>" + esc(title) + "</h2>" : "") + body + "</section>";
  };
  /* Tables: numeric columns right-aligned, sticky header, tall tables scroll inside. */
  H.isNum = function (c) { return /^[-+€×]?[\d\s.,]+(%|k|M|B|T| [a-z/]+)?$/.test(String(c).replace(/<[^>]+>/g, "").trim()); };
  H.table = function (head, rows, cls) {
    if (!rows.length) return '<p class="muted">Nothing to show.</p>';
    var numCols = head.map(function (_, i) { return rows.every(function (r) { var v = String(r[i]).replace(/<[^>]+>/g, "").trim(); return v === "" || v === "-" || H.isNum(v); }); });
    var noHead = head.every(function (h) { return !String(h).trim(); });
    return '<div class="table-wrap' + (rows.length > 14 ? " tall" : "") + '"><table class="' + (cls || "") + (noHead ? " headless" : "") + '">' +
      (noHead ? "" : "<thead><tr>" + head.map(function (h, i) { return "<th" + (numCols[i] ? ' class="n"' : "") + ">" + h + "</th>"; }).join("") + "</tr></thead>") +
      "<tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return "<td" + (numCols[i] ? ' class="n"' : "") + ">" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  };
  H.actBtn = function (label, attrs, kind, key) {
    attrs = attrs || "";
    var s = Y.game, cost = s ? Y.Player.actionCost(s, key) : 1;
    return '<button class="btn ' + (kind || "primary") + '" ' + (attrs.indexOf("type=") >= 0 ? "" : 'type="button" ') + attrs + ">" + esc(label) +
      (cost ? ' <span class="cost">' + cost + " action" + (cost > 1 ? "s" : "") + "</span>" : "") + "</button>";
  };
  /* Buttons that would spend actions on an unchanged form stay disabled. "test" is either a function
     that says whether something changed for a given button, or the form (an element or a selector inside root) whose
     controls are compared with their state when the panel was drawn. Guards also run on live updates,
     so buttons drawn again keep their state. */
  H.snap = function (scope) {
    if (!scope) return "";
    var out = [];
    scope.querySelectorAll("input, select, textarea, [data-pick]").forEach(function (el) {
      if (el.matches("[data-pick]")) { var on = el.querySelector(".pick-item.on"); out.push(on ? on.getAttribute("data-value") || "custom" : ""); }
      else if (el.type === "checkbox" || el.type === "radio") out.push(el.checked ? "1" : "0");
      else if (el.type !== "file" && el.type !== "button" && el.type !== "submit") out.push(el.value);
    });
    return out.join("|");
  };
  H.guard = function (root, btnSel, test, eventsOnly) {
    var scope = function () { return typeof test === "string" ? root.querySelector(test) : test; };
    var base = typeof test === "function" ? null : H.snap(scope());
    var run = function () {
      var same = typeof test === "function" ? null : H.snap(scope()) === base;
      root.querySelectorAll(btnSel).forEach(function (b) {
        var changed = same === null ? !!test(b) : !same;
        if (b.disabled === !changed) return;
        b.disabled = !changed;
        if (!changed) b.title = "Nothing has changed yet";
        else if (b.title === "Nothing has changed yet") b.removeAttribute("title");
      });
    };
    ["input", "change", "pick", "click"].forEach(function (n) { root.addEventListener(n, function () { setTimeout(run, 0); }); });
    if (!eventsOnly) (root._guards = root._guards || []).push(run);
    run();
    return run;
  };
  H.parseAmount = function (v) {
    v = String(v || "").trim().toLowerCase().replace(/\s|_/g, "");
    if (!v) return null;
    var m = v.match(/^([0-9]*\.?[0-9]+)([kmb]?)$/);
    if (!m) return NaN;
    var n = parseFloat(m[1]) * ({ "": 1, k: 1e3, m: 1e6, b: 1e9 })[m[2]];
    return n > 0 ? Math.round(n) : null;
  };
  H.fmtAmount = function (n) {
    if (n === null || n === undefined) return "";
    if (n >= 1e9 && n % 1e8 === 0) return (n / 1e9) + "B";
    if (n >= 1e6 && n % 1e5 === 0) return (n / 1e6) + "M";
    if (n >= 1e3 && n % 100 === 0) return (n / 1e3) + "k";
    return String(n);
  };
  UI.range = UI.range || "all";
  H.hist = function (s, n) { var r = n || UI.range; return r === "all" ? s.history.slice() : s.history.slice(-r); };
  H.labels = function (hist) { return hist.map(function (x) { return "d" + (x.day + 1); }); };
  H.rangeTools = function () {
    return '<div class="seg" role="group" aria-label="Chart range">' + [[30, "30 d"], [90, "90 d"], ["all", "All"]].map(function (r) {
      return '<button type="button" data-range="' + r[0] + '" class="' + (String(UI.range) === String(r[0]) ? "on" : "") + '">' + r[1] + "</button>";
    }).join("") + "</div>";
  };
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-range]");
    if (!b) return;
    var v = b.getAttribute("data-range");
    UI.range = v === "all" ? "all" : +v;
    UI.refresh();
  });
  H.sectorSeries = function (hist, fn) {
    return D.SECTORS.map(function (sec, i) { return { name: sec.name, color: C.color(i), data: hist.map(function (x) { return fn(x, sec.id); }) }; });
  };
  H.causeSeries = function (hist) {
    return D.CAUSES.map(function (c, i) { return { name: c.name, color: C.color(i), data: hist.map(function (x) { return x.complaints[c.id] || 0; }) }; });
  };
  H.chartCard = function (id, title, legend, note) {
    return '<section class="card chart-card"><h2>' + esc(title) + "</h2>" + (note ? '<p class="muted small">' + note + "</p>" : "") +
      '<canvas class="chart" id="' + id + '"></canvas>' + (legend || "") + "</section>";
  };
  H.users = function (sec, n) { return U.fmtNum(n) + " " + sec.unit; };
  H.planCount = function (s, planId) {
    var t = 0;
    D.SECTORS.forEach(function (sec) { t += s.users[sec.id][planId] || 0; });
    return t;
  };
  H.priceText = function (p) {
    return p.type === "api" ? "€" + p.price + " / 1M tok" : (p.price ? U.fmtMoney(p.price) + "/mo" : "free") + (p.type === "flat" ? " flat" : "");
  };
  H.limitsText = function (l, type) {
    if (type === "flat") return l.month ? "fair use " + U.fmtNum(l.month) + "/month" : "no limits";
    var parts = [];
    if (l.t5) parts.push(U.fmtNum(l.t5) + " tok/5h");
    if (l.m5) parts.push(l.m5 + " msg/5h");
    if (l.day) parts.push(U.fmtNum(l.day) + "/day");
    if (l.week) parts.push(U.fmtNum(l.week) + "/week");
    if (l.month) parts.push(U.fmtNum(l.month) + "/month");
    return parts.join(" · ") || "unlimited";
  };
  /* Stable pseudo-noise that does not consume the game's random sequence. */
  H.noise = function (str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) / 4294967295) * 2 - 1;
  };
  H.topCause = function (s, sid) {
    var last = s.history[s.history.length - 1];
    if (!last || !last.detail) return "-";
    var src = last.detail[sid], best = null;
    D.CAUSES.forEach(function (c) { if (!best || (src[c.id] || 0) > (src[best.id] || 0)) best = c; });
    return best && src[best.id] > 0 ? best.name : "-";
  };
  /* Event lists: each row shows one line of text; clicking a row opens its full text in place. */
  H.logList = function (items) {
    if (!items.length) return '<p class="muted">Nothing yet.</p>';
    return '<ul class="log">' + items.map(function (l, i) {
      return '<li class="log-' + l.kind + '"><button type="button" class="log-row" data-log="' + i + '" aria-expanded="false">' +
        '<span class="when">d' + (Math.floor(l.hour / 24) + 1) + " " + U.fmtHour(l.hour % 24) + "</span><strong>" + esc(l.title) + "</strong>" + (l.text ? '<span class="log-text">' + esc(l.text) + "</span>" : "") +
        "</button></li>";
    }).join("") + "</ul>";
  };
  document.addEventListener("click", function (ev) {
    var row = ev.target.closest && ev.target.closest(".log-row");
    if (!row || ev.target.closest(".term")) return;
    var open = !row.classList.contains("open");
    row.classList.toggle("open", open);
    row.setAttribute("aria-expanded", String(open));
  });
  H.empty = function (title, text, btn) {
    return '<div class="empty"><h2>' + esc(title) + "</h2><p>" + text + "</p>" + (btn || "") + "</div>";
  };
  H.served = function (s) { return D.SECTORS.filter(function (sec) { return s.rules.sectors.indexOf(sec.id) >= 0; }); };
})();
