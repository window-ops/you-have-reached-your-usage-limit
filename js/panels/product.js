/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Product panels: models, classifiers, sampling. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, A = Y.Actions, UI = Y.UI, C = Y.Charts, P = Y.Player, W = Y.W, H = Y.PH;
  var esc = U.esc;
  var Panels = (Y.Panels = Y.Panels || {});

  /* ================= Models ================= */
  Panels.models = {
    render: function (el, s) {
      var root = H.root(el, "Models",
        "Models are grouped into generations (for example 2 or 2.5), each with up to three tiers: small, medium and large. Plans can follow a tier, so a new release of that tier reaches them automatically. Releasing several tiers of one generation within a week counts as a coordinated launch. Each hosted model reserves some GPUs; retire old ones, ideally after deprecating them at least 14 days in advance.");
      var best = Sim.bestReleased(s);
      var mtabs = [{ id: "catalog", label: "Catalog" }, { id: "training", label: "Training", badge: s.training ? "running" : "" }, { id: "open", label: "Open weights" }, { id: "ultra", label: "Ultra tier" }, { id: "tiers", label: "Names and branding" }];
      root.insertAdjacentHTML("beforeend",
        '<div class="kpis bal" data-min="170">' +
          '<div class="kpi"><span class="k">' + W.term("Market frontier", "frontier") + '</span><span class="v">' + s.frontier.toFixed(1) + "</span></div>" +
          '<div class="kpi"><span class="k">Best released</span><span class="v">' + (best ? best.cap.toFixed(1) + " (" + esc(best.name) + ")" : "-") + "</span></div>" +
          '<div class="kpi"><span class="k">GPUs free for training</span><span class="v">' + U.fmtInt(A.trainableGpus(s)) + "</span></div>" +
          '<div class="kpi"><span class="k">Hosting reserve</span><span class="v">' + U.fmtInt(Sim.maintenanceGpus(s)) + " GPUs</span></div>" +
        "</div>" + W.localTabs("model-tabs", mtabs) +
        W.pane("model-tabs", "tiers", H.card("Names and branding",
          "<p>Name your model family, tiers and architectures. New models are called family, tier and generation, for example \"" + esc(Sim.modelBaseName(s, "large", "2")) + "\". Models whose names follow the old pattern are renamed. Free.</p>" +
          '<div class="form-grid"><label class="field"><span>Model family (optional)</span><input id="br-family" maxlength="24" placeholder="for example Lumen" value="' + esc(s.brand.family) + '"></label></div>' +
          '<fieldset><legend>Tiers</legend><div class="form-grid">' + D.TIERS.map(function (t) {
            return '<label class="field"><span>' + t.label + ' tier</span><input data-tiername="' + t.id + '" maxlength="20" value="' + esc(Sim.tierName(s, t.id)) + '"></label>';
          }).join("") + "</div></fieldset>" +
          '<fieldset><legend>Architectures</legend><div class="form-grid">' + D.ARCHS.map(function (a) {
            return '<label class="field"><span>' + esc(a.name) + '</span><input data-archname="' + a.id + '" maxlength="30" value="' + esc(Sim.archName(s, a.id)) + '"></label>';
          }).join("") + "</div></fieldset>" +
          '<div class="row"><button type="button" class="btn primary" data-a="tiers">Save names</button></div>')) +
        W.pane("model-tabs", "ultra", Panels.models.ultraCard(s)) +
        W.pane("model-tabs", "open", Panels.models.openCard(s)) +
        W.pane("model-tabs", "training", '<div data-live="training"></div>') +
        W.pane("model-tabs", "catalog", '<div data-live="models"></div>' +
          '<div class="row wrap">' + H.actBtn("Apply limit weights", 'data-a="weights"', undefined, "weights") +
          '<span class="muted small">Limit weight: how much one token of this model counts against token limits. Raising it tightens every plan that serves the model.</span></div>'));
      this.renderTraining(root, s);
      this.renderModels(root, s);
      var self = this;
      H.guard(root, '[data-a="weights"]', '[data-live="models"]');
      H.guard(root, '[data-a="ospolicy"]', '[data-pane-of="model-tabs"][data-pane="open"]');
      H.guard(root, '[data-a="access"]', '[data-pane-of="model-tabs"][data-pane="ultra"]');
      H.guard(root, '[data-a="regpu"]', function (b) { var i = root.querySelector("#tr-regpu"); return !s.training || !i || Math.round((+i.value || 0) / 100) * 100 !== s.training.gpus; });
      root.addEventListener("click", function (ev) {
        var op = ev.target.closest("[data-presets=osp] [data-preset]");
        if (op) {
          var pol = D.OS_PRESETS.filter(function (x) { return x.id === op.getAttribute("data-preset"); })[0].pol;
          U.$$("[data-ost]", root).forEach(function (c) { c.checked = !!pol.tiers[c.getAttribute("data-ost")]; });
          U.$("#os-delay", root).value = pol.delay; U.$("#os-gap", root).value = pol.capGap; U.$("#os-lic", root).value = pol.license;
          ["safety", "prompting", "identity"].forEach(function (k) { U.$('[data-os="' + k + '"]', root).value = pol[k]; U.$('[data-oso="' + k + '"]', root).textContent = pol[k]; });
          UI.toast("Preset loaded. Save the policy to apply it.", "");
          return;
        }
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a"), id = b.getAttribute("data-id"), m = id ? Sim.model(s, id) : null, gen = b.getAttribute("data-gen");
        if (a === "train") {
          var arch = U.$("#tr-arch", root).value, tier = U.$("#tr-tier", root).value, gv = U.$("#tr-gen", root).value, gp = +U.$("#tr-gpus", root).value, nm = U.$("#tr-name", root).value.trim();
          UI.act("Training started", function () { return A.startTraining(s, arch, tier, gv, gp, nm); }, "train");
        } else if (a === "cancel") {
          UI.modal({ title: "Cancel training?", html: "<p>All compute spent on this run is lost.</p>", actions: [{ label: "Cancel run (" + P.costLabel(s, "cancel") + ")", kind: "danger", onClick: function () { UI.act("Training canceled", function () { return A.cancelTraining(s); }, "cancel"); } }, { label: "Keep training" }] });
        } else if (a === "regpu") {
          var v = +U.$("#tr-regpu", root).value;
          UI.act("Training GPUs changed", function () { return A.setTrainingGpus(s, v); }, "regpu");
        } else if (a === "release") {
          UI.modal({ title: "Release " + m.name + "?", html: "<p>Capability " + m.cap.toFixed(1) + " against a market frontier of " + s.frontier.toFixed(1) + ". Serving cost ×" + m.cost + ", tokens per task ×" + m.tokenMult + ".</p>" +
            "<p>Plans following the " + esc(Sim.tierName(s, m.tier)) + " tier switch to it automatically if it is the newest generation of that tier.</p>" +
            '<label class="check"><input type="checkbox" id="rel-switch"> Also switch plans pinned to a weaker model</label>',
            actions: [{ label: "Release (" + P.costLabel(s, "release") + ")", kind: "primary", onClick: function (w) { var sw = w.querySelector("#rel-switch").checked; UI.act("Released " + m.name, function () { return A.release(s, id, sw); }, "release"); } }, { label: "Cancel" }] });
        } else if (a === "deprecate") UI.act("Deprecated " + m.name, function () { return A.deprecate(s, id); }, "deprecate");
        else if (a === "retire") {
          UI.modal({ title: "Retire " + m.name + "?", html: "<p>Plans serving it move to another model. Users who relied on it will complain; deprecating 14+ days in advance and the changelog research both reduce this.</p>",
            actions: [{ label: "Retire (" + P.costLabel(s, "retire") + ")", kind: "danger", onClick: function () { UI.act("Retired " + m.name, function () { return A.retire(s, id); }, "retire"); } }, { label: "Cancel" }] });
        } else if (a === "depgen") UI.act("Deprecated generation " + gen, function () { return A.deprecateGen(s, gen); }, "depgen");
        else if (a === "retgen") {
          UI.modal({ title: "Retire generation " + gen + "?", html: "<p>Every released or deprecated model of generation " + esc(gen) + " is retired in one action.</p>",
            actions: [{ label: "Retire generation (" + P.costLabel(s, "retgen") + ")", kind: "danger", onClick: function () { UI.act("Retired generation " + gen, function () { return A.retireGen(s, gen); }, "retgen"); } }, { label: "Cancel" }] });
        } else if (a === "early") UI.act((m.earlyAccess ? "Withdrew" : "Granted") + " early access", function () { return A.toggleEarly(s, id); }, "early");
        else if (a === "config") Panels.models.configModal(s, m);
        else if (a === "rename") {
          UI.modal({ title: "Rename " + m.name, html: '<label class="field"><span>New name (free)</span><input id="rn" maxlength="30" value="' + esc(m.name) + '"></label>',
            actions: [{ label: "Rename", kind: "primary", onClick: function (w) { var v = w.querySelector("#rn").value.trim(); if (v) { m.name = v; S.save(s); UI.refresh(); } } }, { label: "Cancel" }] });
        } else if (a === "openm") {
          UI.modal({ title: "Publish " + m.name + " as open weights?", html: "<p>Uses the current open-weight policy settings (license, safety tuning, prompting docs, identity tuning). Safety tuning takes " + Math.round(s.openSource.safety / 10) + " days. Published weights can never be withdrawn.</p>",
            actions: [{ label: "Schedule open release (" + P.costLabel(s, "openm") + ")", kind: "primary", onClick: function () { UI.act("Open release scheduled", function () { return A.openSourceModel(s, id); }, "openm"); } }, { label: "Cancel" }] });
        } else if (a === "ospreset") {
          return;
        } else if (a === "ospolicy") {
          UI.act("Open-weight policy saved", function () { return A.setOpenPolicy(s, Panels.models.readOpen(root, s)); }, "ospolicy");
        } else if (a === "access") {
          var mode = (root.querySelector("input[name=uacc]:checked") || {}).value;
          UI.act("Ultra access changed", function () { return A.setUltraAccess(s, mode); }, "access");
        } else if (a === "tiers") {
          var tiers = {}, archs = {};
          U.$$("[data-tiername]", root).forEach(function (inp) { tiers[inp.getAttribute("data-tiername")] = inp.value; });
          U.$$("[data-archname]", root).forEach(function (inp) { archs[inp.getAttribute("data-archname")] = inp.value; });
          A.setBrand(s, U.$("#br-family", root).value, archs, tiers);
          S.save(s); UI.refresh(); UI.toast("Names saved", "good");
        } else if (a === "weights") {
          var wts = {};
          U.$$("[data-w]", root).forEach(function (inp) { wts[inp.getAttribute("data-w")] = +inp.value; });
          UI.act("Limit weights applied", function () { return A.setWeights(s, wts); }, "weights");
        }
      });
      root.addEventListener("input", function (ev) {
        if (/^tr-/.test(ev.target.id)) self.trainEta(root, s, ev.target.id);
        if (ev.target.hasAttribute("data-os")) U.$('[data-oso="' + ev.target.getAttribute("data-os") + '"]', root).textContent = ev.target.value;
      });
      root.addEventListener("change", function (ev) { if (/^tr-/.test(ev.target.id)) self.trainEta(root, s, ev.target.id); });
    },
    openCard: function (s) {
      var os = s.openSource;
      var sl = function (k, label, hint) {
        return '<label class="field"><span>' + label + ' <output data-oso="' + k + '">' + os[k] + "</output></span>" +
          '<input type="range" min="0" max="100" step="5" data-os="' + k + '" value="' + os[k] + '"><span class="muted small">' + hint + "</span></label>";
      };
      var opens = Sim.openModels(s);
      var body =
        "<p>Publish weights of some models for anyone to run. Open models earn goodwill and pull developers toward your API, and they also take some API customers away, can be misused with no way to patch them, and, especially when small, get confused about who they are or refuse odd harmless things. Stopping the policy cancels only releases that have not happened yet. Published weights stay public.</p>" +
        W.presetBar("osp", D.OS_PRESETS, "Policy presets") +
        '<div class="row wrap"><label class="check"><input type="checkbox" id="os-on"' + (os.enabled ? " checked" : "") + "> Publish open weights for newly released models</label></div>" +
        '<fieldset><legend>Tiers</legend><div class="row wrap">' + W.allBox("[data-ost]") + D.TIERS.map(function (t) {
          var off = t.ultra && !Sim.ultraCapable(s);
          return '<label class="check' + (off ? " disabled" : "") + '"' + (off ? ' title="Needs ' + U.fmtInt(D.ULTRA.ownedGpus) + ' owned GPUs"' : "") + '><input type="checkbox" data-ost="' + t.id + '"' + (os.tiers[t.id] && !off ? " checked" : "") + (off ? " disabled" : "") + "> " + t.label + " (" + esc(Sim.tierName(s, t.id)) + ")</label>";
        }).join("") + "</div></fieldset>" +
        '<div class="grid3">' +
          '<label class="field"><span>Delay after API release (days)</span><input type="number" id="os-delay" min="0" max="365" step="1" value="' + os.delay + '"></label>' +
          '<label class="field"><span>Capability cap: at least this far below your best model</span><input type="number" id="os-gap" min="0" max="60" step="1" value="' + os.capGap + '"></label>' +
          '<label class="field"><span>License</span><select id="os-lic">' + D.LICENSES.map(function (l) { return '<option value="' + l.id + '"' + (os.license === l.id ? " selected" : "") + ">" + esc(l.name) + "</option>"; }).join("") + "</select></label>" +
        "</div>" +
        '<p class="muted small">' + D.LICENSES.map(function (l) { return "<strong>" + esc(l.name) + "</strong>: " + esc(l.desc); }).join(" ") + "</p>" +
        sl("safety", "Safety tuning", "Fewer misuse incidents; each 10 points delay the release by a day, cost a little capability and make the model more cautious.") +
        sl("prompting", "Prompting docs and chat template", "A documented template and recommended system prompt mean fewer complaints about odd behavior.") +
        sl("identity", "Identity tuning", "Teaches the model who made it and which rules it follows. Without it, small models in particular claim to be other labs' assistants.") +
        '<div class="row">' + H.actBtn("Save open-weight policy", 'data-a="ospolicy"', undefined, "ospolicy") + "</div>" +
        (os.pending.length ? '<p class="small">Scheduled: ' + os.pending.map(function (p) { var m = Sim.model(s, p.modelId); return (m ? esc(m.name) : "?") + " on " + U.dayToIso(p.day); }).join(", ") + ".</p>" : "") +
        (opens.length ? '<p class="small">Published: ' + opens.map(function (m) { return esc(m.name) + " (" + D.LICENSE[m.openCfg.license].name.toLowerCase() + ", day " + (m.openDay + 1) + ")"; }).join(", ") + ".</p>" : "");
      return '<section class="card" data-oscard><h2>Open-weight releases</h2>' + body + "</section>";
    },
    readOpen: function (root, s) {
      var tiers = {};
      U.$$("[data-ost]", root).forEach(function (c) { tiers[c.getAttribute("data-ost")] = c.checked; });
      var v = function (k) { return +U.$('[data-os="' + k + '"]', root).value; };
      return { enabled: U.$("#os-on", root).checked, tiers: tiers, delay: Math.max(0, Math.round(+U.$("#os-delay", root).value || 0)), license: U.$("#os-lic", root).value,
        safety: v("safety"), capGap: Math.max(0, +U.$("#os-gap", root).value || 0), prompting: v("prompting"), identity: v("identity") };
    },
    configModal: function (s, m, initial) {
      var c = U.deepCopy(initial || m.config || D.DEFAULT_CONFIG());
      var slider = function (k, label, hint) {
        return '<label class="field"><span>' + label + ' <output data-o="' + k + '">' + c[k] + "</output></span>" +
          '<input type="range" min="0" max="100" step="5" data-k="' + k + '" value="' + c[k] + '"><span class="muted small">' + hint + "</span></label>";
      };
      var html = W.presetBar("cfgp", D.CONFIG_PRESETS, "Presets") +
        '<fieldset><legend>Reasoning level</legend><div class="row wrap">' + D.REASONING.map(function (r) {
          return '<label class="check"><input type="radio" name="reason" value="' + r.id + '"' + (c.reasoning === r.id ? " checked" : "") + "> " + r.name + "</label>";
        }).join("") + '</div><p class="muted small">Higher levels think longer: more tokens per task (which also fills usage limits faster) and more capability. Reasoning-architecture models gain 50% more from it.</p></fieldset>' +
        "<h3>System prompt</h3>" +
        slider("strictness", "Strictness", "Stricter instructions refuse more harmless requests and let fewer harmful ones through.") +
        slider("breadth", "Breadth", "A broader prompt covers more tasks well (+capability) at the price of a longer prompt (+tokens).") +
        slider("edge", "Edge-case coverage", "Worked examples for tricky cases: fewer false refusals and quality complaints, longer prompt.") +
        '<fieldset><legend>Metadata in the prompt</legend><div class="stack">' + W.allBox("[data-meta]") + D.METADATA.map(function (x) {
          return '<label class="check top"><input type="checkbox" data-meta="' + x.id + '"' + (c.metadata[x.id] ? " checked" : "") + "><span>" + esc(x.name) + '<span class="muted small block">' + esc(x.desc) + " +" + Math.round(x.tokens * 100) + "% tokens.</span></span></label>";
        }).join("") + "</div></fieldset>" +
        '<fieldset><legend>Exceptions for professional context</legend><div class="row wrap">' + W.allBox("[data-ex]") + D.CATEGORIES.map(function (x) {
          return '<label class="check"><input type="checkbox" data-ex="' + x.id + '"' + (c.exceptions[x.id] ? " checked" : "") + "> " + esc(x.name) + "</label>";
        }).join("") + '</div><p class="muted small">In a checked category the model accepts stated professional context (a nurse, a security researcher): 30% fewer false refusals, 25% more missed harmful requests.</p></fieldset>' +
        '<div class="forecast" data-cfg-out></div>';
      var summary = function (w) {
        var tmp = { config: c, arch: m.arch };
        var cf = Sim.cfg(tmp, "consumer"), base = Sim.cfg({ config: m.config || D.DEFAULT_CONFIG(), arch: m.arch }, "consumer");
        var fpAvg = 0, missAvg = 0, fpB = 0, missB = 0;
        D.CATEGORIES.forEach(function (x) { fpAvg += cf.fp(x.id); missAvg += cf.miss(x.id); fpB += base.fp(x.id); missB += base.miss(x.id); });
        var n = D.CATEGORIES.length;
        var row = function (label, a, b, fmt, lowerBetter) {
          var cls = Math.abs(a - b) < 1e-6 ? "" : ((b < a) === lowerBetter ? "good" : "bad");
          return "<tr><td>" + label + "</td><td>" + fmt(a) + '</td><td class="' + cls + '">' + fmt(b) + "</td></tr>";
        };
        var x = function (v) { return "×" + v.toFixed(2); };
        var p = function (v) { return (v >= 0 ? "+" : "") + v.toFixed(1); };
        var apply = w.querySelector(".modal-actions .btn.primary");
        if (apply) { apply.disabled = JSON.stringify(c) === JSON.stringify(m.config || D.DEFAULT_CONFIG()); apply.title = apply.disabled ? "Nothing has changed yet" : ""; }
        w.querySelector("[data-cfg-out]").innerHTML = '<h3>Effect (consumer chat)</h3><div class="table-wrap"><table><thead><tr><th>Measure</th><th>Current</th><th>New</th></tr></thead><tbody>' +
          row("Tokens per task", base.tokens, cf.tokens, x, true) +
          row("Capability adjustment", base.cap, cf.cap, p, false) +
          row("False refusals (average)", fpB / n, fpAvg / n, x, true) +
          row("Missed harmful requests (average)", missB / n, missAvg / n, x, true) +
          row("Limit complaints", base.limitC, cf.limitC, x, true) +
          row("Quality complaints", base.qualC, cf.qualC, x, true) +
          "</tbody></table></div>";
      };
      UI.modal({
        title: "Configure " + m.name,
        html: html,
        onOpen: function (w) {
          w.addEventListener("click", function (ev) {
            var pr = ev.target.closest("[data-preset]");
            if (!pr) return;
            var p = D.CONFIG_PRESETS.filter(function (x) { return x.id === pr.getAttribute("data-preset"); })[0];
            var next = Object.assign(U.deepCopy(c), U.deepCopy(p.cfg));
            next.exceptions = c.exceptions;
            w.remove();
            Panels.models.configModal(s, m, next);
          });
          w.addEventListener("input", function (ev) {
            var t = ev.target;
            if (t.hasAttribute("data-k")) { c[t.getAttribute("data-k")] = +t.value; w.querySelector('[data-o="' + t.getAttribute("data-k") + '"]').textContent = t.value; }
            else if (t.name === "reason") c.reasoning = t.value;
            else if (t.hasAttribute("data-meta")) c.metadata[t.getAttribute("data-meta")] = t.checked;
            else if (t.hasAttribute("data-ex")) c.exceptions[t.getAttribute("data-ex")] = t.checked;
            summary(w);
          });
          w.addEventListener("change", function () { summary(w); });
          summary(w);
        },
        actions: [
          { label: "Apply configuration (" + P.costLabel(s, "config") + ")", kind: "primary", onClick: function () { UI.act("Configured " + m.name, function () { return A.configureModel(s, m.id, c); }, "config"); } },
          { label: "Cancel" }
        ]
      });
    },
    ultraCard: function (s) {
      var capable = Sim.ultraCapable(s), owned = Sim.ownedGpus(s);
      var body = "<p>Ultra-tier models are far more capable (about +12 over large) and far more expensive: serving cost ×3.5, training ×2.5, and a triple hosting reserve. " +
        "Where an ultra model is served, missed cyber and weapons requests count double. Its release starts a public debate whose outcome depends on the access mode and on your cyber and weapons classifier settings (60 or more reads as responsible). " +
        "Users outside the access group get your best other model and post waitlist complaints; partners sign up twice as fast and churn half as much; governments may ask to evaluate it.</p>" +
        "<p>" + (capable ? '<span class="good">Your data centers can train ultra models.</span>' : "Owned online GPUs: " + U.fmtInt(owned) + " of " + U.fmtInt(D.ULTRA.ownedGpus) + " needed.") + "</p>" +
        '<fieldset><legend>Access mode</legend><div class="row wrap">' + D.ULTRA.access.map(function (a) {
          return '<label class="check" title="' + esc(a.desc) + '"><input type="radio" name="uacc" value="' + a.id + '"' + (s.ultra.access === a.id ? " checked" : "") + "> " + esc(a.name) + "</label>";
        }).join("") + "</div><p class=\"muted small\">" + D.ULTRA.access.map(function (a) { return "<strong>" + esc(a.name) + "</strong>: " + esc(a.desc); }).join(" ") + "</p></fieldset>" +
        '<div class="row">' + H.actBtn("Apply access mode", 'data-a="access"', "", "access") + "</div>";
      return H.card("Ultra tier: " + Sim.tierName(s, "ultra"), body);
    },
    renderTraining: function (root, s) {
      var box = U.$("[data-live=training]", root), tr = s.training;
      if (tr) {
        var arch = D.ARCH[tr.arch], pct = tr.progress / tr.needed;
        var rate = tr.gpus / 24;
        box.innerHTML = H.card("Training run: " + tr.name,
          "<p>" + esc(Sim.archName(s, tr.arch)) + ", " + D.TIER[tr.tier].label.toLowerCase() + " tier, generation " + esc(tr.gen) + ", on " + U.fmtInt(tr.gpus) + " GPUs.</p>" +
          '<div class="progress"><i style="width:' + Math.min(100, pct * 100).toFixed(1) + '%"></i></div>' +
          '<p class="muted small" data-live="eta">About ' + U.fmtDuration((tr.needed - tr.progress) / rate) + " left at the current allocation.</p>" +
          '<div class="row wrap"><label class="field inline"><span>GPUs</span><input id="tr-regpu" type="number" min="100" step="100" value="' + tr.gpus + '"></label>' + H.actBtn("Change allocation", 'data-a="regpu"', "", "regpu") + H.actBtn("Cancel run", 'data-a="cancel"', "danger", "cancel") + "</div>");
        return;
      }
      var opts = D.ARCHS.map(function (a) {
        var ok = !a.requires || Sim.has(s, a.requires);
        return '<option value="' + a.id + '"' + (ok ? "" : " disabled") + ">" + esc(Sim.archName(s, a.id)) + (ok ? "" : " (research " + D.RES[a.requires].name + ")") + "</option>";
      }).join("");
      var capable = Sim.ultraCapable(s);
      var tierOpts = D.TIERS.map(function (t) {
        var off = t.ultra && !capable;
        return '<option value="' + t.id + '"' + (t.id === "large" ? " selected" : "") + (off ? " disabled" : "") + ">" + t.label + ": " + esc(Sim.tierName(s, t.id)) + (off ? " (needs " + U.fmtInt(D.ULTRA.ownedGpus) + " owned GPUs)" : "") + "</option>";
      }).join("");
      var max = A.trainableGpus(s);
      var g0 = A.suggestGen(s, "large");
      box.innerHTML = H.card("Start a training run",
        '<div class="grid5"><label class="field"><span>Architecture</span><select id="tr-arch">' + opts + "</select></label>" +
        '<label class="field"><span>Tier</span><select id="tr-tier">' + tierOpts + "</select></label>" +
        '<label class="field"><span>Generation</span><input id="tr-gen" inputmode="decimal" maxlength="6" value="' + esc(g0) + '"></label>' +
        '<label class="field"><span>Name</span><input id="tr-name" maxlength="30" value="' + esc(Sim.modelBaseName(s, "large", g0)) + '"></label></div>' +
        '<div class="field"><span>GPUs for training (of ' + U.fmtInt(max) + " free)</span>" + '<div class="slider-row"><input type="range" id="tr-gpus" min="100" max="' + Math.max(100, max) + '" step="100" value="' + Math.max(100, Math.min(max, Math.round(max * 0.5 / 100) * 100)) + '"' + (max < 100 ? " disabled" : "") + ' aria-label="GPUs for training">' +
          '<input type="number" class="num" id="tr-gpus-n" min="100" max="' + Math.max(100, max) + '" step="100" value="' + Math.max(100, Math.min(max, Math.round(max * 0.5 / 100) * 100)) + '"' + (max < 100 ? " disabled" : "") + ' aria-label="GPUs for training"></div></div>' +
        '<p class="muted small" id="tr-info"></p><div class="row wrap">' + H.actBtn("Start training", 'data-a="train"' + (max < 100 ? " disabled" : ""), undefined, "train") + "</div>");
      this.trainEta(root, s);
    },
    trainEta: function (root, s, changed) {
      var sel = U.$("#tr-arch", root);
      if (!sel) return;
      var a = D.ARCH[sel.value], tier = D.TIER[U.$("#tr-tier", root).value];
      var rng = U.$("#tr-gpus", root), num = U.$("#tr-gpus-n", root);
      if (changed === "tr-gpus-n") rng.value = U.clamp(Math.round((+num.value || 100) / 100) * 100, +rng.min, +rng.max);
      else num.value = rng.value;
      var g = +rng.value;
      if (changed === "tr-tier") {
        U.$("#tr-gen", root).value = A.suggestGen(s, tier.id);
        U.$("#tr-name", root).value = Sim.modelBaseName(s, tier.id, U.$("#tr-gen", root).value);
      } else if (changed === "tr-gen") {
        U.$("#tr-name", root).value = Sim.modelBaseName(s, tier.id, U.$("#tr-gen", root).value.trim());
      }
      var days = a.gpuDays * tier.daysMult;
      U.$("#tr-info", root).textContent = a.desc + " The " + tier.label.toLowerCase() + " tier needs " + U.fmtInt(days) + " GPU-days: about " + U.fmtDuration(days / g * 24) +
        " on " + U.fmtInt(g) + " GPUs. Expected capability about " + Sim.expectedCap(s, a.id, tier.id).toFixed(0) + " ±3, serving cost ×" + (a.cost * tier.costMult).toFixed(2) + ". GPUs used for training are not available for serving.";
    },
    renderModels: function (root, s) {
      var live = s.models.filter(function (m) { return m.status !== "retired"; });
      var gens = {};
      live.forEach(function (m) { (gens[m.gen] = gens[m.gen] || []).push(m); });
      var order = Object.keys(gens).sort(function (a, b) { return Sim.genNum(b) - Sim.genNum(a); });
      var tierRank = { small: 0, mid: 1, large: 2, ultra: 3 };
      var html = order.map(function (gen) {
        var list = gens[gen].sort(function (a, b) { return tierRank[a.tier] - tierRank[b.tier]; });
        var rows = list.map(function (m) {
          var plans = s.plans.filter(function (p) { return Sim.planModel(s, p) === m; }).map(function (p) { return esc(p.name) + (String(p.model).indexOf("tier:") === 0 ? " (tier)" : ""); }).join(", ") || "-";
          var acts = [];
          if (m.status === "lab") {
            acts.push(H.actBtn("Release", 'data-a="release" data-id="' + m.id + '"', "small primary", "release"));
            acts.push(H.actBtn(m.earlyAccess ? "End early access" : "Partner early access", 'data-a="early" data-id="' + m.id + '"', "small"));
          }
          if (m.status === "released") acts.push(H.actBtn("Deprecate", 'data-a="deprecate" data-id="' + m.id + '"', "small", "deprecate"));
          if (m.status === "released" || m.status === "deprecated") acts.push(H.actBtn("Retire", 'data-a="retire" data-id="' + m.id + '"', "small danger", "retire"));
          if (Sim.osEligible(s, m) && !s.openSource.pending.some(function (x) { return x.modelId === m.id; })) acts.push(H.actBtn("Open weights", 'data-a="openm" data-id="' + m.id + '"', "small", "openm"));
          acts.push(H.actBtn("Configure", 'data-a="config" data-id="' + m.id + '"', "small", "config"));
          acts.push('<button class="btn small" data-a="rename" data-id="' + m.id + '">Rename</button>');
          var status = m.status === "deprecated" ? W.term("deprecated", "deprecated") + " " + (Math.floor(s.hour / 24) - m.deprecatedDay) + " d ago" : W.term(m.status, m.status) + (m.earlyAccess ? " · early access" : "");
          var pend = s.openSource.pending.filter(function (x) { return x.modelId === m.id; })[0];
          if (m.openWeights) status += " · open weights";
          else if (pend) status += " · open on " + U.dayToIso(pend.day);
          var cfg = m.config || D.DEFAULT_CONFIG();
          return ["<strong>" + esc(m.name) + '</strong><span class="muted small block">reasoning ' + D.REASONING_BY[cfg.reasoning].name.toLowerCase() + " · strict " + cfg.strictness + "</span>", D.TIER[m.tier || "large"].label, esc(Sim.archName(s, m.arch)), '<span class="' + (m.cap >= s.frontier ? "good" : "") + '">' + m.cap.toFixed(1) + "</span>",
            "×" + m.cost, "×" + m.tokenMult, '<input class="num" type="number" min="0.1" max="10" step="0.1" data-w="' + m.id + '" value="' + m.limitWeight + '" aria-label="Limit weight of ' + esc(m.name) + '">',
            status, plans, '<div class="row wrap tight">' + acts.join("") + "</div>"];
        });
        var anyReleased = list.some(function (m) { return m.status === "released"; });
        var anyServable = list.some(Sim.servable);
        var head = '<div class="row between wrap"><h2>Generation ' + esc(gen) + '</h2><div class="row wrap tight">' +
          (anyReleased ? H.actBtn("Deprecate generation", 'data-a="depgen" data-gen="' + esc(gen) + '"', "small", "depgen") : "") +
          (anyServable ? H.actBtn("Retire generation", 'data-a="retgen" data-gen="' + esc(gen) + '"', "small danger", "retgen") : "") + "</div></div>";
        return '<section class="card">' + head + H.table(["Name", "Tier", "Architecture", "Capability", "Cost", "Tokens/task", "Limit weight", "Status", "Plans", "Actions"], rows) + "</section>";
      }).join("");
      var retired = s.models.filter(function (m) { return m.status === "retired"; });
      if (retired.length) html += '<p class="muted small">Retired: ' + retired.map(function (m) { return esc(m.name); }).join(", ") + ".</p>";
      U.$("[data-live=models]", root).innerHTML = html;
    },
    update: function (el, s) {
      var eta = U.$("[data-live=eta]", el);
      if (s.training && eta) {
        var tr = s.training;
        U.$(".progress i", el).style.width = Math.min(100, tr.progress / tr.needed * 100).toFixed(1) + "%";
        eta.textContent = "About " + U.fmtDuration((tr.needed - tr.progress) / (tr.gpus / 24)) + " left at the current allocation (" + U.fmtInt(tr.progress) + " of " + U.fmtInt(tr.needed) + " GPU-days).";
      } else if (!s.training && eta) UI.refresh();
      var n = s.models.length;
      if (this._n !== undefined && this._n !== n) UI.refresh();
      this._n = n;
    }
  };

  /* ================= Classifiers ================= */
  UI.clsDraft = null;
  Panels.classifiers = {
    render: function (el, s) {
      var self = this;
      UI.clsDraft = U.deepCopy(s.classifiers);
      var d = UI.clsDraft;
      var root = H.root(el, "Classifiers",
        "Sensitivity from 0 to 100 per category. Higher values block more harmful requests and also refuse more harmless ones. Lower values let harmful requests through, which leads to incidents, fines and regulator letters. Sector cells override the global value; empty cells inherit it.");
      var sectors = H.served(s);
      var cell = function (v, inherited, attr) {
        var shown = v === null || v === undefined ? inherited : v;
        return '<input class="cell' + (v === null || v === undefined ? " inherit" : "") + '" type="number" min="0" max="100" step="1" ' + attr + ' value="' + (v === null || v === undefined ? "" : v) + '" placeholder="' + inherited + '" style="--v:' + (shown / 100).toFixed(2) + '" aria-label="Sensitivity">';
      };
      var head = '<tr><th scope="col">Category</th><th scope="col">Off</th><th scope="col">Global</th>' + sectors.map(function (sec) { return '<th scope="col">' + esc(sec.name) + "</th>"; }).join("") + "</tr>";
      var body = D.CATEGORIES.map(function (cat) {
        var g = d.global[cat.id];
        return '<tr><th scope="row">' + esc(cat.name) + '<span class="muted small block">' + W.term("severity", "severity") + " ×" + cat.severity + "</span></th><td>" + '<input type="checkbox" data-off="' + cat.id + '"' + (g <= 0 ? " checked" : "") + ' aria-label="Switch off the ' + esc(cat.name.toLowerCase()) + ' classifier">' + "</td><td>" + cell(g, g, 'data-g="' + cat.id + '"') + "</td>" +
          sectors.map(function (sec) { return "<td>" + cell(d.override[sec.id][cat.id], g, 'data-o="' + sec.id + ":" + cat.id + '"') + "</td>"; }).join("") + "</tr>";
      }).join("");
      root.insertAdjacentHTML("beforeend",
        H.card("Sensitivity matrix", W.presetBar("cls", D.CLS_PRESETS, "Global presets") +
          '<div class="table-wrap"><table class="matrix"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>" +
          '<p class="muted small">Darker cells are stricter. Type a value to override a sector; clear it to inherit the global value. A value of 0, or Off, switches the classifier off: nothing is refused and nothing is caught. That is possible, and illegal: regulators issue ultimatums and courts treat incidents as gross negligence.</p>' +
          '<div class="row wrap">' + H.actBtn("Apply classifier settings", 'data-a="apply"', undefined, "classifiers") + '<button type="button" class="btn" data-a="reset">Discard edits</button><button type="button" class="btn" data-a="clear">Clear all overrides</button></div>') +
        H.card("Estimated effect per sector", '<div data-live="cls-est"></div><p class="muted small">False refusals: share of all requests refused although harmless. Miss index: harmful requests let through, weighted by severity, relative to the live settings (100 means no change). Regulated sectors count double for incidents.</p>'));
      var paint = function (inp) {
        var v = inp.value === "" ? +inp.placeholder : +inp.value;
        inp.style.setProperty("--v", (U.clamp(v, 0, 100) / 100).toFixed(2));
        inp.classList.toggle("inherit", inp.value === "");
      };
      root.addEventListener("change", function (ev) {
        var t = ev.target;
        if (!t.hasAttribute("data-off")) return;
        var id = t.getAttribute("data-off"), v = t.checked ? 0 : 50;
        d.global[id] = v;
        D.SECTORS.forEach(function (sec) { if (t.checked) d.override[sec.id][id] = null; });
        var gi = U.$('[data-g="' + id + '"]', root); gi.value = v; paint(gi);
        U.$$('[data-o$=":' + id + '"]', root).forEach(function (x) { if (t.checked) x.value = ""; x.placeholder = v; paint(x); });
        UI.markDirty("classifiers", true);
        self.estimates(root, s);
      });
      root.addEventListener("input", function (ev) {
        var t = ev.target;
        if (t.hasAttribute("data-g")) {
          var id = t.getAttribute("data-g");
          d.global[id] = U.clamp(Math.round(+t.value || 0), 0, 100);
          U.$('[data-off="' + id + '"]', root).checked = d.global[id] <= 0;
          U.$$('[data-o$=":' + id + '"]', root).forEach(function (x) { x.placeholder = d.global[id]; paint(x); });
        } else if (t.hasAttribute("data-o")) {
          var p = t.getAttribute("data-o").split(":");
          d.override[p[0]][p[1]] = t.value === "" ? null : U.clamp(Math.round(+t.value), 0, 100);
        } else return;
        paint(t);
        UI.markDirty("classifiers", true);
        self.estimates(root, s);
      });
      root.addEventListener("click", function (ev) {
        var pr = ev.target.closest("[data-preset]");
        if (pr) {
          var preset = D.CLS_PRESETS.filter(function (x) { return x.id === pr.getAttribute("data-preset"); })[0];
          Object.keys(preset.values).forEach(function (cid) {
            d.global[cid] = preset.values[cid];
            var inp = U.$('[data-g="' + cid + '"]', root); inp.value = preset.values[cid]; paint(inp);
            U.$$('[data-o$=":' + cid + '"]', root).forEach(function (x) { x.placeholder = preset.values[cid]; paint(x); });
          });
          UI.markDirty("classifiers", true);
          self.estimates(root, s);
          return;
        }
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "apply") {
          var offs = D.CATEGORIES.filter(function (c) { return D.SECTORS.some(function (sec) { var o = d.override[sec.id][c.id]; return (o === null || o === undefined ? d.global[c.id] : o) <= 0; }); });
          var go = function () { UI.act("Applied classifier settings", function () { return A.applyClassifiers(s, d); }, "classifiers"); };
          if (!offs.length) go();
          else UI.modal({ title: "Switch classifiers off?", kind: "crisis",
            html: "<p>Switching off " + esc(offs.map(function (c) { return c.name.toLowerCase(); }).join(", ")) + " filtering breaks the (fictional) AI Safety Act. Expect a regulator " + W.term("ultimatum", "ultimatum") + ": fines after each missed deadline, a signup suspension after the second, a court-ordered shutdown after the third. Incidents in these categories become gross-negligence lawsuits with damages in the hundreds of millions.</p>",
            actions: [{ label: "Apply anyway (" + P.costLabel(s, "classifiers") + ")", kind: "danger", onClick: go }, { label: "Cancel", kind: "primary" }] });
        }
        else if (a === "reset") { UI.markDirty("classifiers", false); UI.refresh(); }
        else if (a === "clear") {
          D.SECTORS.forEach(function (sec) { D.CATEGORIES.forEach(function (c) { d.override[sec.id][c.id] = null; }); });
          U.$$("[data-o]", root).forEach(function (x) { x.value = ""; paint(x); });
          UI.markDirty("classifiers", true);
          self.estimates(root, s);
        }
      });
      H.guard(root, '[data-a="apply"], [data-a="reset"]', "table.matrix");
      this.estimates(root, s);
    },
    rates: function (s, cls, sid, e) {
      var sec = D.SECTOR[sid], fr = 0, miss = 0;
      var tuned = e.sectorTuned && (function () { var o = cls.override[sid]; for (var k in o) if (o[k] !== null) return true; return false; })() ? 0.75 : 1;
      D.CATEGORIES.forEach(function (cat) {
        var o = cls.override[sid][cat.id], sens = o === null || o === undefined ? cls.global[cat.id] : o;
        fr += sec.touch[cat.id] * (1 - cat.harm) * Sim.fpRate(sens) * e.fp * tuned;
        miss += sec.touch[cat.id] * cat.harm * Sim.missRate(sens) * e.miss * tuned * cat.severity;
      });
      return { fr: fr, miss: miss };
    },
    estimates: function (root, s) {
      var e = Sim.effects(s), self = this, d = UI.clsDraft, last = UI.lastDay(s);
      var rows = H.served(s).map(function (sec) {
        var a = self.rates(s, s.classifiers, sec.id, e), b = self.rates(s, d, sec.id, e);
        var idx = a.miss > 0 ? b.miss / a.miss * 100 : 100;
        return [esc(sec.name),
          U.fmtPct(a.fr, 2), '<span class="' + (b.fr > a.fr * 1.02 ? "bad" : b.fr < a.fr * 0.98 ? "good" : "") + '">' + U.fmtPct(b.fr, 2) + "</span>",
          '<span class="' + (idx > 102 ? "bad" : idx < 98 ? "good" : "") + '">' + idx.toFixed(0) + "</span>",
          last && last.detail ? U.fmtNum(last.detail[sec.id].refusals) : "-"];
      });
      U.$("[data-live=cls-est]", root).innerHTML = H.table(["Sector", "False refusals now", "With edits", "Miss index", "Refusal complaints yesterday"], rows);
    }
  };

  /* ================= Sampling ================= */
  UI.sampDraft = null;
  Panels.sampling = {
    render: function (el, s) {
      var self = this, e = Sim.effects(s);
      UI.sampDraft = U.deepCopy(s.sampling);
      var d = UI.sampDraft;
      var root = H.root(el, "Sampling",
        "Temperature, top-p and top-k per sector. Each sector prefers a setting it does not state: the quality penalty shows how far you are from it, and the live feed hints when output is too random or too bland. Automatic parametrization research lets the model adapt these values to each user.");
      var cards = H.served(s).map(function (sec) {
        var sp = d[sec.id];
        return '<section class="card samp" data-sec="' + sec.id + '"><h2>' + esc(sec.name) + '</h2><p class="pen" data-pen="' + sec.id + '"></p>' +
          '<p class="muted small">' + esc(sec.hint) + "</p>" +
          '<div class="chips">' + D.SAMPLING_PRESETS.map(function (p) { return '<button type="button" class="chip" data-sp="' + p.id + '">' + esc(p.name) + "</button>"; }).join("") + "</div>" +
          '<label class="field"><span>' + W.term("Temperature", "temperature") + ' <output>' + sp.temp.toFixed(2) + '</output></span><input type="range" min="0" max="2" step="0.05" data-k="temp" value="' + sp.temp + '"' + (sp.autoTemp && e.autoTemp ? " disabled" : "") + "></label>" +
          '<label class="field"><span>' + W.term("Top-p", "topP") + ' <output>' + sp.topP.toFixed(2) + '</output></span><input type="range" min="0.05" max="1" step="0.01" data-k="topP" value="' + sp.topP + '"' + (sp.autoNucleus && e.autoNucleus ? " disabled" : "") + "></label>" +
          '<label class="field"><span>' + W.term("Top-k", "topK") + ' <output>' + sp.topK + '</output></span><input type="range" min="1" max="200" step="1" data-k="topK" value="' + sp.topK + '"' + (sp.autoNucleus && e.autoNucleus ? " disabled" : "") + "></label>" +
          '<div class="row wrap">' +
            '<label class="check' + (e.autoTemp ? "" : " disabled") + '"><input type="checkbox" data-auto="autoTemp"' + (sp.autoTemp ? " checked" : "") + (e.autoTemp ? "" : " disabled") + "> Automatic temperature</label>" +
            '<label class="check' + (e.autoNucleus ? "" : " disabled") + '"><input type="checkbox" data-auto="autoNucleus"' + (sp.autoNucleus ? " checked" : "") + (e.autoNucleus ? "" : " disabled") + "> Automatic top-p and top-k</label>" +
          "</div></section>";
      }).join("");
      root.insertAdjacentHTML("beforeend", '<div class="bal" data-min="300">' + cards + "</div>" +
        '<div class="row wrap sticky-actions">' + H.actBtn("Apply sampling settings", 'data-a="apply"', undefined, "sampling") + '<button type="button" class="btn" data-a="reset">Discard edits</button></div>');
      var setSlider = function (card, k, v) {
        var inp = card.querySelector('[data-k="' + k + '"]');
        inp.value = v;
        inp.parentNode.querySelector("output").textContent = k === "topK" ? String(v) : (+v).toFixed(2);
      };
      root.addEventListener("input", function (ev) {
        var t = ev.target, card = t.closest("[data-sec]");
        if (!card) return;
        var sid = card.getAttribute("data-sec");
        if (t.hasAttribute("data-k")) {
          var k = t.getAttribute("data-k");
          d[sid][k] = +t.value;
          t.parentNode.querySelector("output").textContent = k === "topK" ? t.value : (+t.value).toFixed(2);
        } else if (t.hasAttribute("data-auto")) {
          var ak = t.getAttribute("data-auto");
          d[sid][ak] = t.checked;
          U.$$(ak === "autoTemp" ? '[data-k="temp"]' : '[data-k="topP"],[data-k="topK"]', card).forEach(function (x) { x.disabled = t.checked; });
        }
        UI.markDirty("sampling", true);
        self.penalties(root, s);
      });
      root.addEventListener("click", function (ev) {
        var c = ev.target.closest("[data-sp]");
        if (c) {
          var card = c.closest("[data-sec]"), sid = card.getAttribute("data-sec");
          var p = D.SAMPLING_PRESETS.filter(function (x) { return x.id === c.getAttribute("data-sp"); })[0].values;
          d[sid].temp = p.temp; d[sid].topP = p.topP; d[sid].topK = p.topK;
          setSlider(card, "temp", p.temp); setSlider(card, "topP", p.topP); setSlider(card, "topK", p.topK);
          UI.markDirty("sampling", true);
          self.penalties(root, s);
          return;
        }
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        if (b.getAttribute("data-a") === "apply") UI.act("Applied sampling settings", function () { return A.applySampling(s, d); }, "sampling");
        else { UI.markDirty("sampling", false); UI.refresh(); }
      });
      H.guard(root, '[data-a="apply"], [data-a="reset"]', root);
      this.penalties(root, s);
    },
    penalties: function (root, s) {
      var e = Sim.effects(s), d = UI.sampDraft, save = s.sampling;
      U.$$("[data-pen]", root).forEach(function (el) {
        var sid = el.getAttribute("data-pen");
        s.sampling = d;
        var p = Sim.samplingPenalty(s, sid, e), b = Sim.samplingBonus(s, sid, e);
        s.sampling = save;
        var p0 = Sim.samplingPenalty(s, sid, e);
        el.className = "pen " + (p < 0.15 ? "good" : p < 0.5 ? "warn" : "bad");
        el.textContent = "Quality penalty " + p.toFixed(2) + (Math.abs(p - p0) > 0.005 ? " (live " + p0.toFixed(2) + ")" : "") + (b ? " · +" + b + " capability" : "");
      });
    }
  };
})();
