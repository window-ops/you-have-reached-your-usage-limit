/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Operations panels: infrastructure and finance, staff, research. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, A = Y.Actions, UI = Y.UI, C = Y.Charts, P = Y.Player, W = Y.W, H = Y.PH;
  var esc = U.esc;
  var Panels = (Y.Panels = Y.Panels || {});

  /* ================= Infrastructure ================= */
  Panels.infra = {
    render: function (el, s) {
      var root = H.root(el, "Infrastructure and finance",
        "Rented GPUs are available at once; reserved contracts are cheaper but locked in. Owned data centers take weeks to build and cost money upfront, then run much cheaper, limited by each region's power grid. Funding is in the Company panel.");
      var Wd = Y.World, sup = Wd.init(s).supply;
      var tabs = [{ id: "rent", label: "Cloud rentals" }, { id: "dc", label: "Data centers" }, { id: "hw", label: "Hardware and supply" }, { id: "energy", label: "Energy and carbon" }, { id: "costs", label: "Running costs" }];
      var typeOpts = D.RENTALS.map(function (t) {
        var price = Wd.rentPrice(s, t.id);
        return { value: t.id, label: t.name, sub: '<span class="block">€' + price.toFixed(2) + " per GPU-hour" + (t.surge && s.rentMult * sup.index > 1.05 ? " (shortage)" : "") + '</span><span class="block">' + esc(t.desc) + "</span>" };
      });
      var regionOpts = D.REGIONS.map(function (r) {
        var used = Sim.regionPower(s, r.id), blk = Wd.blocked(s, r.id);
        return { value: r.id, label: r.name, sub: '<span class="block">€' + Math.round(Wd.powerPrice(s, r.id)) + "/" + W.term("MWh", "mwh") + " · " + used.toFixed(1) + " of " + r.gridMW + " " + W.term("MW", "mw") + ' used</span><span class="block">' +
          (blk ? '<span class="bad">Export rule until ' + U.dayToIso(blk) + ".</span> " : "") + esc(r.desc) + "</span>" };
      });
      var sizeOpts = D.DC_SIZES.map(function (z) {
        return { value: z.id, label: z.name, sub: '<span class="block">' + U.fmtInt(z.gpus) + " GPUs · " + (z.gpus * D.KW_PER_GPU / 1000).toFixed(1) + ' MW</span><span class="block">' + U.fmtMoney(Wd.buildCost(s, z)) + " · about " + Wd.buildDays(s, "north", z).days + " days</span>" };
      });
      root.insertAdjacentHTML("beforeend",
        '<div class="kpis bal" data-min="160" data-live="fleet"></div>' +
        W.localTabs("infra-tabs", tabs) +
        W.pane("infra-tabs", "rent",
          H.card("Rent GPUs",
            '<div class="field"><span>Contract</span>' + W.choices("rt-type", typeOpts, "ondemand") + "</div>" +
            '<div class="field"><span>Amount</span>' + W.choices("rt-amt", [500, 1000, 2000, 5000].map(function (n) { return { value: n, label: U.fmtInt(n) + " GPUs" }; }), 1000, { label: "Custom", min: 100, max: 200000, step: 100, value: 3000, unit: "GPUs" }, "row") + "</div>" +
            '<label class="check"><input type="checkbox" id="rt-renew"> Renew reserved contracts automatically</label>' +
            '<p class="small" id="rt-preview"></p>' +
            '<div class="row">' + H.actBtn("Rent", 'data-a="rent"', undefined, "rent") + "</div>") +
          H.card("Contracts", '<div data-live="rentals"></div>')) +
        W.pane("infra-tabs", "dc",
          H.card("Build a data center",
            '<div class="field"><span>Region</span>' + W.choices("dc-region", regionOpts, "north") + "</div>" +
            '<div class="field"><span>Size</span>' + W.choices("dc-size", sizeOpts, "s") + "</div>" +
            '<p class="small" id="dc-preview"></p>' +
            '<div class="row">' + H.actBtn("Build", 'data-a="build"', undefined, "build") + "</div>") +
          H.card("Data centers", '<div data-live="dcs"></div>')) +
        W.pane("infra-tabs", "hw",
          '<div class="bal" data-min="380">' +
            H.card("Supply", '<div data-live="supply"></div>') +
            H.card("Fleet by generation", '<div data-live="gens"></div>') +
          "</div>") +
        W.pane("infra-tabs", "energy",
          H.card("Power contracts", "<p>Grid power prices follow the market, spikes included. A fixed-price contract or a renewable " + W.term("PPA", "ppa") + " ignores spikes and runs for at least 180 days. " +
            W.term("Carbon tax", "carbon") + " is charged on emissions from grid and fixed-price power.</p>" + '<div data-live="contracts"></div>') +
          H.card("Emissions", '<div data-live="emissions"></div>')) +
        W.pane("infra-tabs", "costs", H.card("Running costs (live, per day)", '<div data-live="costs"></div>')));
      var preview = function () {
        var t = D.RENTAL[W.pickValue(root, "rt-type")], n = Math.round((+W.pickValue(root, "rt-amt") || 0) / 100) * 100;
        var ph = n * Wd.rentPrice(s, t.id);
        U.$("#rt-preview", root).innerHTML = n >= 100 ? U.fmtInt(n) + " GPUs: " + U.fmtMoney(ph * 24) + " per day" + (t.days ? ", locked for " + t.days + " days (" + U.fmtMoney(ph * 24 * t.days) + " in total)" : ", release any time") + "." : "Choose at least 100 GPUs.";
        U.$("#rt-renew", root).disabled = !t.days;
        var r = D.REGION[W.pickValue(root, "dc-region")], z = D.DC_SIZES.filter(function (x) { return x.id === W.pickValue(root, "dc-size"); })[0];
        var mw = z.gpus * D.KW_PER_GPU / 1000, left = r.gridMW - Sim.regionPower(s, r.id);
        var cost = Wd.buildCost(s, z), lead = Wd.buildDays(s, r.id, z), blk = Wd.blocked(s, r.id);
        U.$("#dc-preview", root).innerHTML = U.fmtMoney(cost) + " now for generation " + sup.gen + " GPUs, online in " + lead.days + " days" + (lead.queue ? " (the grid connection queue adds time once a region passes 70% of its capacity)" : "") +
          ". Electricity and carbon tax at full load: about " + U.fmtMoney(mw * 24 * (Wd.powerPrice(s, r.id) + Wd.co2(s, r.id) * r.ctax)) + " per day. " +
          (blk ? '<span class="bad">Export rules stop deliveries to ' + esc(r.name) + " until " + U.dayToIso(blk) + ".</span> " : "") +
          (mw > left ? '<span class="bad">The grid in ' + esc(r.name) + " has only " + left.toFixed(1) + " MW left.</span>" : '<span class="good">The grid can supply it (' + left.toFixed(1) + " MW free).</span>") +
          (s.money < cost ? ' <span class="bad">Not enough cash.</span>' : "");
      };
      root.addEventListener("pick", preview);
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a"), id = b.getAttribute("data-id");
        if (a === "rent") {
          var type = W.pickValue(root, "rt-type"), n = +W.pickValue(root, "rt-amt"), renew = U.$("#rt-renew", root).checked;
          UI.act("Rented GPUs", function () { return A.rent(s, type, n, renew); }, "rent");
        } else if (a === "release") {
          var inp = U.$('[data-rel="' + id + '"]', root);
          var amt = Math.round((+inp.value || 0) / 100) * 100;
          UI.act("Released GPUs", function () { return A.releaseRental(s, id, amt); }, "releaseRental");
        } else if (a === "renew") { A.toggleRenew(s, id); Y.State.save(s); UI.refresh(); }
        else if (a === "build") { var r = W.pickValue(root, "dc-region"), z = W.pickValue(root, "dc-size"); UI.act("Construction started", function () { return A.buildDC(s, r, z); }, "build"); }
        else if (a === "contract") {
          var ct = U.$('[data-ct="' + id + '"]', root).value;
          UI.act("Power contract signed", function () { return Wd.setContract(s, id, ct); }, "energy");
        }
      });
      preview();
      this.update(root, s, true);
      H.guard(root, '[data-a="contract"]', function (b) {
        var id = b.getAttribute("data-id"), sel = root.querySelector('[data-ct="' + id + '"]');
        return sel && sel.value !== s.world.energy.contracts[id].id;
      });
    },
    update: function (el, s, force) {
      var L = s.live || {};
      var f = U.$("[data-live=fleet]", el);
      if (!f) return;
      var tr = s.training ? s.training.gpus : 0;
      var kp = [
        ["GPUs online", U.fmtInt(Sim.onlineGpus(s))], ["Owned", U.fmtInt(Sim.ownedGpus(s))], ["Rented", U.fmtInt(Sim.rentedGpus(s))],
        ["Training", U.fmtInt(tr)], ["Hosting reserve", U.fmtInt(Sim.maintenanceGpus(s))], ["Serving capacity", U.fmtInt(L.cap || Sim.servingCapacity(s))],
        ["Serving demand (live)", U.fmtInt(L.gpuNeed || 0)], [W.term("Load", "load") + " (live)", U.fmtPct(L.util || 0, 0)]
      ];
      var key = kp.map(function (x) { return x[1]; }).join("|");
      if (force || this._k !== key) { this._k = key; f.innerHTML = kp.map(function (x) { return '<div class="kpi"><span class="k">' + x[0] + '</span><span class="v">' + x[1] + "</span></div>"; }).join(""); }
      if (!force && s.hour % 3 !== 0) return;
      var day = Math.floor(s.hour / 24);
      var Wd = Y.World;
      U.$("[data-live=rentals]", el).innerHTML = s.rentals.length ? H.table(["Contract", "GPUs", W.term("Gen", "hwgen"), "€ per GPU-hour", "Per day", "Ends", "Auto-renew", "Release"], s.rentals.map(function (r) {
        var t = D.RENTAL[r.type], price = Wd.rentPrice(s, r.type, r.gen || 1);
        return [esc(t.name) + (r.type === "spot" && s.dyn.spotOut > 0 ? ' <span class="tag">reclaimed</span>' : ""), U.fmtInt(r.gpus), String(r.gen || 1), price.toFixed(2), U.fmtMoney(r.gpus * price * 24),
          r.endDay === null ? "any time" : U.dayToIso(r.endDay) + " (" + (r.endDay - day) + " d)",
          r.endDay === null ? "-" : '<button type="button" class="btn small" data-a="renew" data-id="' + r.id + '">' + (r.autoRenew ? "On" : "Off") + "</button>",
          r.endDay === null ? '<div class="row tight"><input class="num" type="number" min="100" step="100" max="' + r.gpus + '" value="' + Math.min(r.gpus, 500) + '" data-rel="' + r.id + '" aria-label="GPUs to release">' + H.actBtn("Release", 'data-a="release" data-id="' + r.id + '"', "small", "releaseRental") + "</div>" : '<span class="muted">locked</span>'];
      })) : '<p class="muted">No rented GPUs.</p>';
      U.$("[data-live=dcs]", el).innerHTML = s.dcs.length ? H.table(["Name", "Region", "GPUs", W.term("Gen", "hwgen"), "Power", "Status"], s.dcs.map(function (d) {
        var st = d.status === "online" ? (s.dyn.dcOutage[d.id] > 0 ? '<span class="bad">power cut</span>' : '<span class="good">online</span>') : "building, " + U.fmtDuration(d.hoursLeft) + " left";
        return [esc(d.name), esc(D.REGION[d.region].name), U.fmtInt(d.gpus), String(d.gen || 1), (d.gpus * D.KW_PER_GPU / 1000).toFixed(1) + " MW", st];
      })) : '<p class="muted">No owned data centers.</p>';
      var rent = 0, own = 0, power = 0, mwh = 0, tax = 0, e = Sim.effects(s), u = Math.min(1, L.util || 0);
      s.rentals.forEach(function (r) { rent += Sim.rentalHourly(s, r) * 24; });
      s.dcs.forEach(function (d) {
        if (d.status !== "online") return;
        own += d.gpus * D.GPU_DEPRECIATION * Wd.genPrice(d.gen) * 24;
        var m = d.gpus * D.KW_PER_GPU / 1000 * (0.35 + 0.65 * u) * e.power * 24;
        mwh += m; power += m * Wd.powerPrice(s, d.region); tax += m * Wd.co2(s, d.region) * D.REGION[d.region].ctax;
      });
      var res = Wd.residencyCost(s), det = Wd.detectCost(s);
      var staff = 0;
      staff = Y.Hiring.monthly(s) / 30;
      var pp = P.planMonthly(s) / 30;
      var rev = (L.revenue || 0) * 24;
      U.$("[data-live=costs]", el).innerHTML = H.table(["Item", "Per day"], [
        ["Cloud GPU rentals", U.fmtMoney(rent)], ["Owned GPU depreciation", U.fmtMoney(own)], ["Electricity (" + mwh.toFixed(0) + " " + W.term("MWh", "mwh") + ")", U.fmtMoney(power)],
        [W.term("Carbon tax", "carbon"), U.fmtMoney(tax)], [W.term("Data residency", "residency"), U.fmtMoney(res)], ["Abuse detection", U.fmtMoney(det)],
        ["Salaries", U.fmtMoney(staff)], ["Your player plan", U.fmtMoney(pp)], ["<strong>Total costs</strong>", "<strong>" + U.fmtMoney(rent + own + power + tax + res + det + staff + pp) + "</strong>"],
        ["Revenue at the current hour's rate", U.fmtMoney(rev)]
      ]);
      var sup = Wd.init(s).supply, en = s.world.energy;
      var ex = Object.keys(sup.exportUntil).filter(function (r) { return sup.exportUntil[r] > day; });
      U.$("[data-live=supply]", el).innerHTML = H.table(["Measure", "Value"], [
        [W.term("GPU generation", "hwgen"), String(sup.gen)],
        ["Next generation", '<span class="nowrap">around ' + U.dayToIso(sup.nextGen) + "</span>"],
        [W.term("Supply index", "supply"), '<span class="' + (sup.index > 1.15 ? "bad" : sup.index < 0.95 ? "good" : "") + '">' + sup.index.toFixed(2) + "</span>"],
        ["Export rules", ex.length ? ex.map(function (r) { return esc(D.REGION[r].name) + ' until <span class="nowrap">' + U.dayToIso(sup.exportUntil[r]) + "</span>"; }).join(", ") : "none"],
        ["Average GPU speed", U.fmtPct(Wd.avgPerf(s), 0)]
      ]) + '<p class="small muted">The supply index multiplies the price of new data centers and of on-demand and spot rentals, and stretches build times.</p>';
      var byGen = {};
      s.dcs.forEach(function (d) { var g = d.gen || 1; byGen[g] = byGen[g] || { own: 0, rent: 0 }; byGen[g].own += d.gpus; });
      s.rentals.forEach(function (r) { var g = r.gen || 1; byGen[g] = byGen[g] || { own: 0, rent: 0 }; byGen[g].rent += r.gpus; });
      U.$("[data-live=gens]", el).innerHTML = H.table(["Gen", "Owned", "Rented", "Speed", "Price"], Object.keys(byGen).sort().map(function (g) {
        return [String(g), U.fmtInt(byGen[g].own), U.fmtInt(byGen[g].rent), U.fmtPct(Wd.genPerf(+g), 0), U.fmtPct(Wd.genPrice(+g), 0)];
      }));
      var ctOpts = function (rid) {
        var cur = s.world.energy.contracts[rid].id;
        return '<select data-ct="' + rid + '" aria-label="Contract for ' + esc(D.REGION[rid].name) + '">' + D.POWER_CONTRACTS.map(function (c) {
          return '<option value="' + c.id + '"' + (c.id === cur ? " selected" : "") + ">" + esc(c.name) + "</option>";
        }).join("") + "</select>";
      };
      var box = U.$("[data-live=contracts]", el);
      if (force || !box.contains(document.activeElement)) {
        box.innerHTML = H.table(["Region", "Contract", "€ per MWh", "Grid CO2 and tax", "Your load"], D.REGIONS.map(function (r) {
          var lock = Wd.locked(s, r.id);
          return ["<strong>" + esc(r.name) + "</strong>",
            lock ? esc(Wd.contract(s, r.id).name) + '<span class="muted small block">until <span class="nowrap">' + U.dayToIso(lock) + "</span></span>" :
              '<div class="row tight nowrap">' + ctOpts(r.id) + H.actBtn("Sign", 'data-a="contract" data-id="' + r.id + '"', "small", "energy") + "</div>",
            Math.round(Wd.powerPrice(s, r.id)) + '<span class="muted small block">base ' + r.price + "</span>",
            r.co2.toFixed(2) + " t/MWh" + '<span class="muted small block">€' + r.ctax + " per t</span>",
            Sim.regionPower(s, r.id).toFixed(1) + '<span class="muted small block">of ' + r.gridMW + " MW</span>"];
        }));
      }
      var m = en.month;
      U.$("[data-live=emissions]", el).innerHTML = H.table(["Measure", "Value"], [
        ["This month so far", U.fmtNum(m.t) + " t CO2 from " + U.fmtNum(m.mwh) + " MWh"], ["Renewable share", U.fmtPct(m.mwh > 0 ? m.green / m.mwh : 0, 0)],
        ["Carbon tax this month", U.fmtMoney(m.tax)], ["Since the start", U.fmtNum(en.total) + " t CO2"]
      ]) + (en.reports.length ? H.table(["Report", "Emissions", "Per 1,000 users", "Renewable", "Reputation"], en.reports.map(function (r) {
        return [U.dayToIso(r.day), U.fmtNum(r.t) + " t", r.perK.toFixed(2) + " t", U.fmtPct(r.green, 0), (r.rep > 0 ? "+" : "") + r.rep.toFixed(1)];
      })) : "") + '<p class="small muted">Monthly reports count owned data centers and rented GPUs (cloud providers report ' + D.RENTAL_CO2 + " t per MWh). Above about 3 t per 1,000 users a month, or 100,000 t in total, climate groups push back and reputation falls.</p>";
    }
  };

  /* ================= Staff ================= */
  Panels.staff = {
    render: function (el, s) {
      var Hi = Y.Hiring, h = Hi.init(s);
      var draft = U.deepCopy(h.targets), offer = h.offer;
      var root = H.root(el, "Staff", "Set a target headcount per role. Open positions fill over weeks, at a pace set by pay, reputation and the job market; new hires start after their notice period. Lowering a target withdraws open offers first, then lays people off with one month of severance.");
      var row = function (st) {
        return ["<strong>" + W.term(st.name, null, st.desc) + "</strong>",
          '<span class="n" data-cur="' + st.id + '"></span>',
          '<div class="row tight nowrap"><button type="button" class="btn small" data-d="' + st.id + ':-5">-5</button><button type="button" class="btn small" data-d="' + st.id + ':-1">-1</button>' +
          '<input class="num" type="number" min="0" step="1" data-s="' + st.id + '" value="' + draft[st.id] + '" aria-label="Target for ' + esc(st.name) + '">' +
          '<button type="button" class="btn small" data-d="' + st.id + ':1">+1</button><button type="button" class="btn small" data-d="' + st.id + ':5">+5</button><button type="button" class="btn small" data-d="' + st.id + ':20">+20</button></div>',
          '<span data-eta="' + st.id + '"></span>',
          '<span data-tot="' + st.id + '"></span>'];
      };
      root.insertAdjacentHTML("beforeend",
        H.card("Staffing plan", W.presetBar("staffp", D.STAFF_PRESETS, "Presets for your size") +
          '<div class="field"><span>' + W.term("Offer to new hires", "offer") + "</span>" + W.choices("st-offer", Hi.OFFERS.map(function (o) { return { value: o.id, label: o.name, sub: "×" + o.pull + " pace" }; }), offer, null, "seg") + "</div>" +
          H.table(["Role", "Staff now", "Target", "Filling the gap", "Monthly cost at target"], D.STAFF.map(row)) +
          '<p data-live="staffsum"></p><div class="row wrap sticky-actions">' + H.actBtn("Apply staffing plan", 'data-a="apply"', undefined, "staff") + '<button type="button" class="btn" data-a="reset">Discard edits</button></div>') +
        '<div class="bal" data-min="380">' +
          H.card("Job market", '<div data-live="market"></div>') +
          H.card("Accepted offers", '<div data-live="pipeline"></div>') +
        "</div>" +
        H.card("Workload", '<div data-live="workload"></div>'));
      var sync = function () {
        var tot = 0, sev = 0;
        D.STAFF.forEach(function (st) {
          var sal = st.salary * Hi.offer(offer).pay, c = draft[st.id] * sal;
          tot += c;
          var keep = s.staff[st.id] + Hi.incoming(s, st.id);
          if (draft[st.id] < s.staff[st.id]) sev += (s.staff[st.id] - draft[st.id]) * Hi.salary(s, st.id);
          U.$('[data-tot="' + st.id + '"]', root).textContent = U.fmtMoney(c);
          U.$('[data-s="' + st.id + '"]', root).value = draft[st.id];
          U.$('[data-cur="' + st.id + '"]', root).textContent = s.staff[st.id] + (Hi.incoming(s, st.id) ? " (+" + Hi.incoming(s, st.id) + " coming)" : "");
          var gap = draft[st.id] - keep, rate = Hi.rate(s, st.id, offer);
          U.$('[data-eta="' + st.id + '"]', root).textContent = gap > 0 ? "about " + Math.ceil(gap / Math.max(0.01, rate) + st.notice) + " days" : gap < 0 ? (draft[st.id] < s.staff[st.id] ? "layoffs: " + (s.staff[st.id] - draft[st.id]) : "offers withdrawn: " + (-gap)) : "filled";
        });
        U.$("[data-live=staffsum]", root).textContent = "Salaries at target: " + U.fmtMoney(tot) + " per month. Each accepted offer costs one month of salary in recruiting fees" + (sev ? ". Severance on apply: " + U.fmtMoney(sev) + "." : ".");
      };
      root.addEventListener("pick", function (ev) {
        if (ev.detail.name !== "st-offer") return;
        offer = W.pickValue(root, "st-offer"); UI.markDirty("staff", true); sync();
      });
      root.addEventListener("click", function (ev) {
        var sp = ev.target.closest("[data-presets=staffp] [data-preset]");
        if (sp) { var out = A.applyStaffPreset(s, sp.getAttribute("data-preset")); Object.keys(out).forEach(function (k) { draft[k] = out[k]; }); UI.markDirty("staff", true); sync(); return; }
        var b = ev.target.closest("[data-d],[data-a]");
        if (!b) return;
        if (b.hasAttribute("data-d")) {
          UI.markDirty("staff", true);
          var p = b.getAttribute("data-d").split(":");
          draft[p[0]] = Math.max(0, draft[p[0]] + +p[1]); sync();
        } else if (b.getAttribute("data-a") === "apply") UI.act("Staffing plan applied", function () { return A.applyStaff(s, draft, offer); }, "staff");
        else { UI.markDirty("staff", false); UI.refresh(); }
      });
      root.addEventListener("input", function (ev) {
        var t = ev.target;
        if (t.hasAttribute("data-s")) { draft[t.getAttribute("data-s")] = Math.max(0, Math.round(+t.value || 0)); UI.markDirty("staff", true); sync(); }
      });
      sync();
      H.guard(root, '[data-a="apply"], [data-a="reset"]', "section.card");
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var w = U.$("[data-live=workload]", el);
      if (!w || (!force && s.hour % 2)) return;
      var Hi = Y.Hiring, h = Hi.init(s), day = Math.floor(s.hour / 24);
      var L = s.live || {}, t = 0;
      if (L.complaints) for (var c in L.complaints) t += L.complaints[c];
      var ra = s.research.active ? D.RES[s.research.active] : null;
      w.innerHTML = H.table(["Measure", "Value"], [
        ["Research output", U.fmtInt(s.staff.research) + " points per hour" + (ra ? " on " + esc(ra.name) : " (no active project)")],
        ["Support tickets coming in (live)", U.fmtNum(t * 0.25) + " per hour"],
        ["Support capacity", U.fmtInt(s.staff.support * 6) + " tickets per hour"],
        ["Support backlog", U.fmtNum(Math.round(s.backlog))],
        ["Usable capacity bonus from engineers", "+" + ((Sim.engBonus(s) - 1) * 100).toFixed(1) + "%"],
        ["Missed harmful requests, relative to no safety staff", U.fmtPct(1 / (1 + s.staff.safety / 40), 0)],
        ["Legal counsel effect", "trial odds +" + (Y.Legal.counsel(s) * 0.8).toFixed(0) + " points, fines -" + Math.min(30, Y.Legal.counsel(s)).toFixed(0) + "%"]
      ]);
      U.$("[data-live=market]", el).innerHTML = H.table(["Role", "Market", "Accepted offers per week", "Notice", "Pay level"], D.STAFF.map(function (st) {
        return [esc(st.name), Hi.tightLabel(h.tight[st.id]), (Hi.rate(s, st.id) * 7).toFixed(1), st.notice + " days", "×" + h.payMult[st.id].toFixed(2)];
      })) + '<p class="muted small">Reputation, pay and the market set the pace. Talent wars make researchers and engineers scarce for a while. ' +
        (h.moraleDays > 0 ? "Morale is low after layoffs: more people leave for " + h.moraleDays + " more days." : "Hired so far: " + h.hired + "; left: " + h.left + ".") + "</p>";
      U.$("[data-live=pipeline]", el).innerHTML = h.pipeline.length ? H.table(["Role", "People", "Starts"], h.pipeline.map(function (p) {
        return [esc(D.STAFF_BY_ID[p.role].name), String(p.n), U.dayToIso(p.arrive) + " (in " + (p.arrive - day) + " d)"];
      })) : '<p class="muted">No one is serving notice right now.</p>';
    }
  };

  /* ================= Legal ================= */
  Panels.legal = {
    render: function (el, s) {
      var root = H.root(el, "Legal", "Regulators, lawsuits and settlements. Answering a case is free; legal counsel from the Staff panel improves your odds.");
      root.insertAdjacentHTML("beforeend",
        '<div class="bal" data-min="380">' +
          H.card("Compliance", '<div data-live="compliance"></div>') +
          H.card("Ultimatums", '<p class="muted small">An ' + W.term("ultimatum", "ultimatum") + " closes as soon as the problem is fixed.</p>" + '<div data-live="ults"></div>') +
        "</div>" +
        H.card("Open cases", '<p class="muted small">Each ' + W.term("lawsuit", "lawsuit") + " costs legal fees every day until its trial. Settle to stop them.</p>" + '<div data-live="cases"></div>') +
        H.card("Closed cases", '<div data-live="closed"></div>'));
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-settle]");
        if (!b) return;
        var id = b.getAttribute("data-settle"), c = s.legal.cases.filter(function (x) { return x.id === id; })[0];
        if (!c) return;
        UI.modal({ title: "Settle " + c.title + "?", html: "<p>Pay " + U.fmtMoney(Y.Legal.settleAmount(s, c)) + " now to end the case. Settling is free in actions.</p>",
          actions: [{ label: "Settle", kind: "primary", onClick: function () { Y.Legal.settle(s, id); S.save(s); UI.refresh(); } }, { label: "Keep fighting" }] });
      });
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var box = U.$("[data-live=cases]", el);
      if (!box || (!force && s.hour % 3)) return;
      var Lg = Y.Legal, lg = Lg.init(s), day = Math.floor(s.hour / 24), off = Lg.offCategories(s);
      U.$("[data-live=compliance]", el).innerHTML =
        (off.length ? '<p class="bad"><strong>Illegal:</strong> ' + esc(off.map(function (c) { return c.name; }).join(", ")) + " classifier" + (off.length > 1 ? "s are" : " is") + " switched off. Regulators can issue an ultimatum at any time, and incidents in these categories count as gross negligence in court.</p>" : '<p class="good">All classifiers are on.</p>') +
        (Lg.suspended(s) ? '<p class="bad">New signups are suspended until ' + U.dayToIso(lg.suspendUntil) + ".</p>" : "") +
        H.table(["Measure", "Value"], [["Legal counsel", String(s.staff.legal || 0)], ["Paid in fines, damages, settlements and fees", U.fmtMoney(lg.paid)]]);
      U.$("[data-live=ults]", el).innerHTML = lg.ultimatums.length ? lg.ultimatums.map(function (u) {
        return '<div class="note bad"><span class="when mono">' + (u.deadline - day) + " d left</span><span><strong>" + esc(U.cap(u.title)) + "</strong> · stage " + u.stage + " of 3. " + esc(u.text) + "</span></div>";
      }).join("") : '<p class="muted">No open ultimatums.</p>';
      box.innerHTML = lg.cases.length ? H.table(["Case", "Claimed", "Trial", "Win chance", "Fees so far", "Settle for", "Action"], lg.cases.map(function (c) {
        return ["<strong>" + esc(U.cap(c.title)) + "</strong>" + (c.grave ? ' <span class="tag bad">grave</span>' : "") + '<span class="muted small block">' + esc(c.text) + "</span>",
          U.fmtMoney(c.claimed), U.dayToIso(c.trial) + " (" + (c.trial - day) + " d)", U.fmtPct(Lg.winChance(s, c), 0), U.fmtMoney(c.fees), U.fmtMoney(Lg.settleAmount(s, c)),
          '<button type="button" class="btn small" data-settle="' + c.id + '">Settle</button>'];
      })) : '<p class="muted">No open cases.</p>';
      U.$("[data-live=closed]", el).innerHTML = lg.closed.length ? H.table(["Case", "Result", "Paid"], lg.closed.slice(0, 15).map(function (c) {
        return [esc(U.cap(c.title)), c.status, U.fmtMoney((c.result || 0) + c.fees)];
      })) : '<p class="muted">None yet.</p>';
    }
  };

  /* ================= Research ================= */
  Panels.research = {
    render: function (el, s) {
      var root = H.root(el, "Research",
        "One project runs at a time, fed by your researchers (1 point per researcher per hour). Switching projects keeps the progress already made.");
      var cur = s.research.active ? D.RES[s.research.active] : null;
      var tabs = D.TRACKS.map(function (t) {
        var all = D.RESEARCH.filter(function (r) { return r.track === t.id; });
        var done = all.filter(function (r) { return Sim.has(s, r.id); }).length;
        return { id: t.id, label: t.name, badge: done + "/" + all.length, busy: !!(cur && cur.track === t.id) };
      });
      var tabsHtml = W.tabs("res-tabs", tabs, cur ? cur.track : D.TRACKS[0].id);
      var curTrack = cur ? D.TRACKS.filter(function (t) { return t.id === cur.track; })[0] : null;
      var here = cur && W.activeTab("res-tabs") === cur.track;
      root.insertAdjacentHTML("beforeend",
        '<section class="card no-collapse"><p class="small">' + (cur ? "Now researching <strong>" + esc(cur.name) + "</strong> in " +
          (here ? esc(curTrack.name) : '<button type="button" class="link" data-tabgo="' + cur.track + '">' + esc(curTrack.name) + "</button>") + "." : "No project is running. Pick one below.") +
        " Research output: " + U.fmtNum(Sim.researchRate(s)) + " points per hour" + ((s.research.published || []).length ? ", including +" + Math.min(20, 2 * s.research.published.length) + "% from published papers" : "") + ".</p></section>" +
        tabsHtml + '<div class="chain" data-live="tracks"></div>');
      root.addEventListener("click", function (ev) {
        var tg = ev.target.closest("[data-tabgo]");
        if (tg) { W.tabState["res-tabs"] = tg.getAttribute("data-tabgo"); UI.refresh(); return; }
        var p = ev.target.closest("[data-a=publish]");
        if (p) { var pid = p.getAttribute("data-id"); UI.act("Published: " + D.RES[pid].name, function () { return A.publishResearch(s, pid); }, "paper"); return; }
        var b = ev.target.closest("[data-a=start]");
        if (!b) return;
        var id = b.getAttribute("data-id");
        UI.act("Research: " + D.RES[id].name, function () { return A.startResearch(s, id); }, "research");
      });
      this.update(root, s, true);
    },
    update: function (el, s, force) {
      var box = U.$("[data-live=tracks]", el);
      if (!box) return;
      var key = s.research.done.length + ":" + s.research.active + ":" + W.activeTab("res-tabs") + ":" + (s.research.published || []).length;
      if (!force && this._key === key) {
        if (s.research.active) {
          var bar = U.$('[data-prog="' + s.research.active + '"]', el), r = D.RES[s.research.active];
          if (bar) bar.style.width = Math.min(100, (s.research.partial[s.research.active] || 0) / r.cost * 100).toFixed(1) + "%";
        }
        return;
      }
      this._key = key;
      var rate = Math.max(1, Sim.researchRate(s)), track = W.activeTab("res-tabs");
      box.innerHTML = D.RESEARCH.filter(function (r) { return r.track === track; }).map(function (r) {
        var st = A.researchState(s, r.id), part = s.research.partial[r.id] || 0;
        var req = r.req.map(function (x) { return D.RES[x].name; }).join(", ");
        return '<article class="tech ' + st + '"><div class="row between"><strong>' + esc(r.name) + "</strong>" + W.term(st, st) + "</div>" +
          '<p class="small">' + esc(r.desc) + "</p>" +
          '<p class="muted small">' + U.fmtInt(r.cost) + " points · about " + U.fmtDuration((r.cost - part) / rate) + (req ? " · needs " + esc(req) : "") + "</p>" +
          (st === "active" || part > 0 ? '<div class="progress"><i data-prog="' + r.id + '" style="width:' + Math.min(100, part / r.cost * 100).toFixed(1) + '%"></i></div>' : "") +
          (st === "available" ? H.actBtn(part > 0 ? "Resume" : "Start", 'data-a="start" data-id="' + r.id + '"', "small primary", "research") : "") +
          (st === "done" ? (s.research.published.indexOf(r.id) >= 0 ? '<span class="tag">' + W.term("published", null, "This project is published as a paper. Reputation went up and published papers add research output through recruiting.") + "</span>" :
            '<div class="row wrap">' + H.actBtn("Publish paper", 'data-a="publish" data-id="' + r.id + '"', "small", "paper") + '<span class="muted small">' + esc((A.PUBLISH[r.track] || A.PUBLISH.ap).note) + "</span></div>") : "") + "</article>";
      }).join("");
    }
  };
})();
