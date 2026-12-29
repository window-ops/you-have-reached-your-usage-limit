/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Utility functions: maths, formatting, dates, DOM helpers. */
(function () {
  "use strict";
  var Y = (window.Y = window.Y || {});
  var U = (Y.U = {});

  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* Seeded random numbers (mulberry32). The game installs it as Math.random so a seed replays a game. */
  var nativeRandom = Math.random;
  U.rng = { state: 0, on: false };
  U.seedRandom = function (seed) {
    U.rng.state = seed >>> 0;
    U.rng.on = true;
    Math.random = function () {
      var t = (U.rng.state = (U.rng.state + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.unseedRandom = function () { Math.random = nativeRandom; U.rng.on = false; };
  U.newSeed = function () { return Math.floor(nativeRandom() * 1e9); };
  U.rand = function () { return Math.random(); };
  U.cap = function (t) { t = String(t || ""); return t.charAt(0).toUpperCase() + t.slice(1); };
  U.randInt = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.gauss = function () {
    var u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  U.poisson = function (lambda) {
    if (lambda <= 0) return 0;
    if (lambda > 30) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * U.gauss()));
    var L = Math.exp(-lambda), k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L);
    return k - 1;
  };
  U.weightedPick = function (items, weightFn) {
    var total = 0, i;
    for (i = 0; i < items.length; i++) total += Math.max(0, weightFn(items[i]));
    if (total <= 0) return items[0];
    var r = Math.random() * total;
    for (i = 0; i < items.length; i++) {
      r -= Math.max(0, weightFn(items[i]));
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  };

  /* Standard normal CDF (Abramowitz-Stegun 7.1.26 via erf). */
  U.normCdf = function (x) {
    var t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
    return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
  };
  /* Inverse normal CDF (Acklam). */
  U.normInv = function (p) {
    p = U.clamp(p, 1e-9, 1 - 1e-9);
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    var q, r;
    if (p < 0.02425) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p > 1 - 0.02425) {
      q = Math.sqrt(-2 * Math.log(1 - p));
      return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };

  /* Lognormal user intensity with mean 1 and shape sigma.
     share(k): fraction of users whose demand exceeds k times the average (they hit the limit).
     served(k): E[min(X, k)], the share of demand still served under the cap. */
  U.lnShareAbove = function (k, sigma) {
    if (!(k < Infinity)) return 0;
    if (k <= 0) return 1;
    var mu = -sigma * sigma / 2;
    return 1 - U.normCdf((Math.log(k) - mu) / sigma);
  };
  U.lnServed = function (k, sigma) {
    if (!(k < Infinity)) return 1;
    if (k <= 0) return 0;
    var mu = -sigma * sigma / 2;
    var z = (Math.log(k) - mu) / sigma;
    return U.normCdf(z - sigma) + k * (1 - U.normCdf(z));
  };
  /* A mixture: most users follow the base curve, a share w of heavy users uses m times more.
     The mean stays 1, so total demand is unchanged, but some users always run into generous limits. */
  U.mixShareAbove = function (k, sigma, w, m) {
    if (!(k < Infinity)) return 0;
    var b = 1 / (1 - w + w * m);
    return (1 - w) * U.lnShareAbove(k / b, sigma) + w * U.lnShareAbove(k / (b * m), sigma);
  };
  U.mixServed = function (k, sigma, w, m) {
    if (!(k < Infinity)) return 1;
    var b = 1 / (1 - w + w * m);
    return (1 - w) * b * U.lnServed(k / b, sigma) + w * b * m * U.lnServed(k / (b * m), sigma);
  };
  /* k for which a given share of users is above the cap. */
  U.lnKForShare = function (share, sigma) {
    var mu = -sigma * sigma / 2;
    return Math.exp(mu + sigma * U.normInv(1 - share));
  };

  /* Formatting */
  U.fmtNum = function (n, digits) {
    if (n === null || n === undefined || isNaN(n)) return "-";
    var a = Math.abs(n), s = n < 0 ? "-" : "";
    if (a >= 1e12) return s + (a / 1e12).toFixed(digits === undefined ? 2 : digits) + "T";
    if (a >= 1e9) return s + (a / 1e9).toFixed(digits === undefined ? 2 : digits) + "B";
    if (a >= 1e6) return s + (a / 1e6).toFixed(digits === undefined ? 2 : digits) + "M";
    if (a >= 1e4) return s + (a / 1e3).toFixed(digits === undefined ? 1 : digits) + "k";
    if (a >= 100) return s + Math.round(a).toString();
    if (Math.abs(a - Math.round(a)) < 1e-9 && digits === undefined) return s + Math.round(a).toString();
    if (a >= 10) return s + a.toFixed(digits === undefined ? 1 : Math.min(digits, 1));
    return s + a.toFixed(digits === undefined ? 2 : digits);
  };
  U.fmtInt = function (n) {
    if (n === null || n === undefined || isNaN(n)) return "-";
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  };
  U.fmtMoney = function (n) {
    if (n === null || n === undefined || isNaN(n)) return "-";
    return (n < 0 ? "-€" : "€") + U.fmtNum(Math.abs(n));
  };
  U.fmtPct = function (x, digits) {
    if (x === null || x === undefined || isNaN(x)) return "-";
    return (x * 100).toFixed(digits === undefined ? 1 : digits) + "%";
  };
  U.fmtTokens = function (n) {
    if (n === null || n === undefined || n === "" || !isFinite(n)) return "unlimited";
    return U.fmtNum(n) + " tok";
  };

  /* Dates: the game starts on Monday 2027-01-04 at 00:00. */
  U.START_DATE = Date.UTC(2027, 0, 4);
  U.setStartDate = function (iso) {
    var p = String(iso || "2027-01-04").split("-");
    var t = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    U.START_DATE = isNaN(t) ? Date.UTC(2027, 0, 4) : t;
  };
  U.dayToDate = function (day) { return new Date(U.START_DATE + day * 86400000); };
  U.dateToDay = function (iso) {
    var p = String(iso).split("-");
    if (p.length !== 3) return null;
    var t = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    if (isNaN(t)) return null;
    return Math.round((t - U.START_DATE) / 86400000);
  };
  U.dayToIso = function (day) {
    var d = U.dayToDate(day);
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  };
  U.DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  U.dow = function (day) { return (((day + U.startDow()) % 7) + 7) % 7; }; /* 0 = Monday */
  U.startDow = function () { return (new Date(U.START_DATE).getUTCDay() + 6) % 7; };
  U.dayOfMonth = function (day) { return U.dayToDate(day).getUTCDate(); };
  U.fmtDate = function (day) {
    var d = U.dayToDate(day);
    var m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
    return U.DOW[U.dow(day)] + " " + d.getUTCDate() + " " + m + " " + d.getUTCFullYear();
  };
  U.fmtHour = function (h) { return String(h).padStart(2, "0") + ":00"; };
  U.fmtDuration = function (hours) {
    hours = Math.max(0, Math.round(hours));
    var d = Math.floor(hours / 24), h = hours % 24;
    return d > 0 ? d + " d " + h + " h" : h + " h";
  };

  /* DOM helpers */
  U.esc = function (s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.uid = function (prefix) { return (prefix || "id") + "-" + Math.random().toString(36).slice(2, 9); };
  U.deepCopy = function (o) { return JSON.parse(JSON.stringify(o)); };
  U.numOrNull = function (v) {
    if (v === "" || v === null || v === undefined) return null;
    var n = Number(String(v).replace(/\s/g, ""));
    return isFinite(n) && n >= 0 ? n : null;
  };
})();
