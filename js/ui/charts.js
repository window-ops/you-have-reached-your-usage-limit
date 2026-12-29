/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Small canvas charts that read colors from the active theme's CSS variables. */
(function () {
  "use strict";
  var Y = window.Y, U = Y.U;
  var C = (Y.Charts = {});

  function css(name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); }
  C.color = function (i) { return css("--c" + ((i % 8) + 1)) || "#888"; };

  /* Each chart remembers how it was drawn and draws itself again when its box changes size
     (window resize, sidebar or feed drag, collapsed menu, a hidden tab shown), so it never stretches. */
  var ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function (entries) {
    entries.forEach(function (en) {
      var c = en.target;
      if (!c.isConnected || !c._redraw) return;
      if (Math.round(c.clientWidth) !== c._w || Math.round(c.clientHeight) !== c._h) c._redraw();
    });
  }) : null;
  function remember(canvas, fn) {
    canvas._redraw = fn;
    if (ro && !canvas._watched) { ro.observe(canvas); canvas._watched = true; }
  }
  /* A short text summary for screen readers: each series' latest value and its range. */
  function describe(canvas, series, labels, fmt) {
    fmt = fmt || U.fmtNum;
    var parts = series.map(function (s) {
      var d = s.data.filter(function (v) { return isFinite(v); });
      if (!d.length) return s.name + ": no data";
      return s.name + ": " + fmt(d[d.length - 1]) + " now, from " + fmt(Math.min.apply(null, d)) + " to " + fmt(Math.max.apply(null, d));
    });
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Chart over " + labels.length + " days. " + parts.join(". ") + ".");
  }
  function setup(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 300, h = canvas.clientHeight || 160;
    canvas._w = Math.round(canvas.clientWidth); canvas._h = Math.round(canvas.clientHeight);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
    return (n <= 1 ? 1 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 5 ? 5 : 10) * p;
  }
  function axes(g, maxV, minV, fmt, labels, band) {
    var ctx = g.ctx, padL = 48, padB = 18, padT = 6, padR = 6;
    var font = css("--font-mono") || "monospace";
    ctx.font = "10px " + font;
    ctx.fillStyle = css("--muted");
    ctx.strokeStyle = css("--grid");
    ctx.lineWidth = 1;
    var ph = g.h - padB - padT, pw = g.w - padL - padR;
    for (var i = 0; i <= 5; i++) {
      var v = minV + (maxV - minV) * i / 5, y = padT + ph - ph * i / 5;
      ctx.beginPath(); ctx.moveTo(padL, Math.round(y) + 0.5); ctx.lineTo(g.w - padR, Math.round(y) + 0.5); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(fmt(v), padL - 6, y);
    }
    if (labels && labels.length) {
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      var step = Math.max(1, Math.ceil(labels.length / 6));
      for (var j = 0; j < labels.length; j += step) {
        var x = band ? padL + pw * (j + 0.5) / labels.length : padL + (labels.length === 1 ? pw / 2 : pw * j / (labels.length - 1));
        ctx.fillText(labels[j], x, g.h - 4);
      }
    }
    return { x: padL, y: padT, w: pw, h: ph };
  }
  function empty(g) {
    g.ctx.fillStyle = css("--muted");
    g.ctx.font = "12px " + (css("--font-ui") || "sans-serif");
    g.ctx.textAlign = "center";
    g.ctx.fillText("Data appears after the first in-game day.", g.w / 2, g.h / 2);
  }

  /* series: [{name, data:[numbers], color?}] */
  C.line = function (canvas, series, labels, fmt, opts) {
    opts = opts || {};
    remember(canvas, function () { C.line(canvas, series, labels, fmt, opts); });
    describe(canvas, series, labels, fmt);
    var g = setup(canvas);
    var n = labels.length;
    if (n < 1) { empty(g); return; }
    var maxV = 0, minV = 0;
    series.forEach(function (s) { s.data.forEach(function (v) { if (isFinite(v)) { maxV = Math.max(maxV, v); minV = Math.min(minV, v); } }); });
    if (opts.max) maxV = Math.max(maxV, opts.max);
    maxV = niceMax(maxV);
    if (minV < 0) minV = -niceMax(-minV);
    var a = axes(g, maxV, minV, fmt || U.fmtNum, labels);
    var ctx = g.ctx;
    series.forEach(function (s, si) {
      ctx.strokeStyle = s.color || C.color(si);
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      s.data.forEach(function (v, i) {
        var x = a.x + (n === 1 ? a.w / 2 : a.w * i / (n - 1));
        var y = a.y + a.h - a.h * (v - minV) / (maxV - minV || 1);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      if (n === 1) {
        ctx.fillStyle = s.color || C.color(si);
        ctx.beginPath(); ctx.arc(a.x + a.w / 2, a.y + a.h - a.h * (s.data[0] - minV) / (maxV - minV || 1), 3, 0, 7); ctx.fill();
      }
    });
    if (opts.refLine !== undefined && opts.refLine <= maxV) {
      var yr = a.y + a.h - a.h * (opts.refLine - minV) / (maxV - minV || 1);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = css("--bad"); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a.x, yr); ctx.lineTo(a.x + a.w, yr); ctx.stroke(); ctx.setLineDash([]);
    }
  };

  C.stacked = function (canvas, series, labels, fmt) {
    remember(canvas, function () { C.stacked(canvas, series, labels, fmt); });
    describe(canvas, series, labels, fmt);
    var g = setup(canvas);
    var n = labels.length;
    if (n < 1) { empty(g); return; }
    var totals = labels.map(function (_, i) { var t = 0; series.forEach(function (s) { t += Math.max(0, s.data[i] || 0); }); return t; });
    var maxV = niceMax(Math.max.apply(null, totals.concat([1])));
    var a = axes(g, maxV, 0, fmt || U.fmtNum, labels, true);
    var ctx = g.ctx, bw = Math.max(2, Math.min(40, a.w / n * 0.7));
    for (var i = 0; i < n; i++) {
      var x = a.x + a.w * (i + 0.5) / n - bw / 2;
      var y0 = a.y + a.h;
      series.forEach(function (s, si) {
        var v = Math.max(0, s.data[i] || 0), hgt = a.h * v / maxV;
        ctx.fillStyle = s.color || C.color(si);
        ctx.fillRect(x, y0 - hgt, bw, hgt);
        y0 -= hgt;
      });
    }
  };

  C.legend = function (series) {
    return '<div class="legend">' + series.map(function (s, i) {
      return '<span><i style="background:' + (s.color || C.color(i)) + '"></i>' + U.esc(s.name) + "</span>";
    }).join("") + "</div>";
  };
})();
