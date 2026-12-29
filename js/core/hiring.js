/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* The job market: headcount targets, offers, notice periods, attrition and poaching. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State;
  var Hi = (Y.Hiring = {});

  Hi.OFFERS = [
    { id: "market", name: "Market pay", pay: 1.0, pull: 1.0, leave: 1.0 },
    { id: "above", name: "Pay +20%", pay: 1.2, pull: 1.8, leave: 0.7 },
    { id: "top", name: "Pay +50%", pay: 1.5, pull: 3.0, leave: 0.45 }
  ];
  Hi.offer = function (id) { return Hi.OFFERS.filter(function (o) { return o.id === id; })[0] || Hi.OFFERS[0]; };

  Hi.init = function (s) {
    if (!s.hiring) {
      var t = {}, pm = {}, tight = {};
      D.STAFF.forEach(function (st) { t[st.id] = s.staff[st.id] || 0; pm[st.id] = 1; tight[st.id] = st.tight || 1; });
      s.hiring = { targets: t, offer: "market", pipeline: [], payMult: pm, tight: tight, moraleDays: 0, left: 0, hired: 0 };
    }
    D.STAFF.forEach(function (st) {
      if (s.staff[st.id] === undefined) s.staff[st.id] = 0;
      if (s.hiring.targets[st.id] === undefined) s.hiring.targets[st.id] = s.staff[st.id];
      if (!s.hiring.payMult[st.id]) s.hiring.payMult[st.id] = 1;
      if (!s.hiring.tight[st.id]) s.hiring.tight[st.id] = st.tight || 1;
    });
    return s.hiring;
  };
  Hi.incoming = function (s, role) {
    var n = 0;
    s.hiring.pipeline.forEach(function (p) { if (p.role === role) n += p.n; });
    return n;
  };
  /* Expected accepted offers per day for a role, at the current offer, reputation and market. */
  Hi.rate = function (s, role, offerId) {
    var st = D.STAFF_BY_ID[role], h = s.hiring;
    var repF = U.clamp(0.4 + s.rep / 80, 0.3, 1.6);
    return st.pool * Hi.offer(offerId || h.offer).pull * repF / h.tight[role];
  };
  Hi.salary = function (s, role) { return D.STAFF_BY_ID[role].salary * s.hiring.payMult[role]; };
  Hi.monthly = function (s) {
    var c = 0;
    D.STAFF.forEach(function (st) { c += (s.staff[st.id] || 0) * Hi.salary(s, st.id); });
    return c;
  };
  Hi.tightLabel = function (t) { return t > 1.4 ? "very tight" : t > 1.1 ? "tight" : t < 0.85 ? "loose" : "normal"; };

  /* Set targets and the offer. Lower targets rescind offers first, then lay people off. */
  Hi.apply = function (s, targets, offerId) {
    var h = Hi.init(s), severance = 0, laid = 0, total = 0, rescinded = 0;
    D.STAFF.forEach(function (st) {
      var want = Math.max(0, Math.round(targets[st.id] || 0));
      total += s.staff[st.id];
      h.targets[st.id] = want;
      var extra = s.staff[st.id] + Hi.incoming(s, st.id) - want;
      for (var i = h.pipeline.length - 1; i >= 0 && extra > 0; i--) {
        var p = h.pipeline[i];
        if (p.role !== st.id) continue;
        var cut = Math.min(p.n, extra);
        p.n -= cut; extra -= cut; rescinded += cut;
      }
      if (extra > 0) {
        var n = Math.min(extra, s.staff[st.id]);
        severance += n * Hi.salary(s, st.id);
        s.staff[st.id] -= n; laid += n;
      }
    });
    h.pipeline = h.pipeline.filter(function (p) { return p.n > 0; });
    h.offer = Hi.offer(offerId).id;
    s.money -= severance;
    if (laid) {
      h.moraleDays = 30;
      if (total && laid / total > 0.1) s.rep = Math.max(0, s.rep - 2);
    }
    S.log(s, laid ? "warn" : "info", "Staffing plan changed",
      "Targets: " + D.STAFF.map(function (st) { return st.name.toLowerCase() + " " + h.targets[st.id]; }).join(", ") + ". Offer: " + Hi.offer(h.offer).name.toLowerCase() + "." +
      (rescinded ? " Offers withdrawn: " + rescinded + "." : "") + (laid ? " Laid off: " + laid + ", severance " + U.fmtMoney(severance) + ". Morale drops for 30 days." : ""));
    return true;
  };

  Hi.daily = function (s) {
    var h = Hi.init(s), day = Math.floor(s.hour / 24), off = Hi.offer(h.offer), joined = [], left = [];
    /* The market drifts, and now and then a talent war breaks out. */
    D.STAFF.forEach(function (st) {
      var t = h.tight[st.id] * Math.exp((Math.random() - 0.5) * 0.08);
      h.tight[st.id] = U.clamp(t + ((st.tight || 1) - t) * 0.03, 0.6, 2.4);
    });
    if (Math.random() < 0.006) {
      h.tight.research = Math.min(2.4, h.tight.research * 1.6);
      h.tight.eng = Math.min(2.4, h.tight.eng * 1.4);
      S.log(s, "warn", "Talent war", "Rival labs raise pay for researchers and engineers. Hiring them gets harder and people leave more often.");
    }
    /* Arrivals after their notice period. */
    h.pipeline = h.pipeline.filter(function (p) {
      if (p.arrive > day) return true;
      s.staff[p.role] += p.n; h.hired += p.n;
      joined.push(p.n + " " + D.STAFF_BY_ID[p.role].name.toLowerCase());
      return false;
    });
    D.STAFF.forEach(function (st) {
      /* Attrition: about 10% a year, more in a tight market, after layoffs or at market pay. */
      var n = s.staff[st.id];
      if (n > 0) {
        var p = 0.0003 * h.tight[st.id] * off.leave * (h.moraleDays > 0 ? 2.5 : 1);
        var gone = 0;
        if (n > 30) gone = Math.round(n * p + (Math.random() - 0.5) * Math.sqrt(n * p) * 2);
        else for (var i = 0; i < n; i++) if (Math.random() < p) gone++;
        gone = U.clamp(gone, 0, n);
        if (gone) { s.staff[st.id] -= gone; h.left += gone; left.push(gone + " " + st.name.toLowerCase()); }
      }
      /* Open positions fill slowly: candidates accept at a rate set by pay, reputation and the market. */
      var open = h.targets[st.id] - s.staff[st.id] - Hi.incoming(s, st.id);
      if (open <= 0) return;
      var lam = Hi.rate(s, st.id), acc = 0;
      if (lam > 20) acc = Math.round(lam + (Math.random() - 0.5) * Math.sqrt(lam) * 2);
      else { var L = Math.exp(-lam), k = 0, q = 1; do { k++; q *= Math.random(); } while (q > L); acc = k - 1; }
      acc = Math.max(0, Math.min(open, acc));
      if (!acc) return;
      var fee = acc * st.salary * off.pay;
      s.money -= fee;
      var cur = s.staff[st.id] + Hi.incoming(s, st.id);
      h.payMult[st.id] = (h.payMult[st.id] * cur + off.pay * acc) / (cur + acc);
      h.pipeline.push({ role: st.id, n: acc, arrive: day + st.notice, offered: day });
    });
    if (h.moraleDays > 0) h.moraleDays--;
    if (joined.length) S.log(s, "good", "New staff joined", U.cap(joined.join(", ")) + ".");
    if (left.length && (left.length > 1 || !/support/.test(left[0]))) S.log(s, "info", "Staff left", U.cap(left.join(", ")) + " resigned.");
  };
})();
