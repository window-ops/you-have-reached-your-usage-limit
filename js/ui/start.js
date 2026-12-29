/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Title screen, new-game setup in four steps, fictional Terms of Service, About. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, W = Y.W;
  var St = (Y.Start = {});
  var esc = U.esc;

  St.TOS_KEY = "yhrul.tos.v1";
  St.accepted = function () { try { return localStorage.getItem(St.TOS_KEY) === "1" || sessionStorage.getItem(St.TOS_KEY) === "1"; } catch (e) { return false; } };
  St.accept = function () { try { localStorage.setItem(St.TOS_KEY, "1"); } catch (e) { try { sessionStorage.setItem(St.TOS_KEY, "1"); } catch (e2) { /* ignore */ } } };

  /* ---------- Fictional Terms of Service, written in the style of a real consumer AI service ---------- */
  St.TERMS_DATE = "Effective date: 4 January 2027 (in-game)";
  St.TERMS = [
    ["Notice", [
      "These Terms of Service are part of the game \"You have reached your usage limit\". They describe the rules of a fictional service inside the game. They are not a contract, they create no obligations outside the game, and they do not limit any right you have under the GNU General Public License, version 3 (see section 16)."
    ]],
    ["1. About these Terms", [
      "1.1 These Terms govern your use of the game's simulated service (the \"Service\"), including the company you manage, the action budget, credits, player plans, saves and developer tools.",
      "1.2 By starting or continuing a game you agree to these Terms. If you do not agree, do not use the Service. You may still read, copy, modify and share the program itself under its license.",
      "1.3 Headings are for convenience only. Examples introduced by \"for example\" or \"such as\" are not exhaustive."
    ]],
    ["2. Eligibility", [
      "2.1 The Service is a game. It is suitable for anyone able to read these Terms and is not intended to provide financial, legal, medical or business advice.",
      "2.2 Figures in the game, including prices, user numbers, power use and capabilities, are simplified and fictional."
    ]],
    ["3. Saves and local storage", [
      "3.1 The Service stores your progress in your browser. By default it uses session storage, which your browser deletes when the tab closes. You can switch to local storage or export a save file in Settings.",
      "3.2 You are responsible for keeping copies of saves you want to keep. The Service has no servers and cannot recover lost saves.",
      "3.3 Saves contain only game data. The Service does not collect personal data and does not send data over the network."
    ]],
    ["4. The Service", [
      "4.1 The Service lets you operate a simulated AI company: setting plans and usage limits, training and releasing models, configuring classifiers and sampling, building infrastructure and responding to events.",
      "4.2 The simulation uses random numbers. With the same seed and the same decisions, the same events occur. Results may differ between versions of the program.",
      "4.3 Features may be added, changed or removed in new versions of the program."
    ]],
    ["5. Usage limits", [
      "5.1 Changes you apply to your company consume actions from an action budget that covers 30 in-game days. The budget refills only when that period resets.",
      "5.2 Each kind of change has a fixed cost in actions, listed in the in-game Help; larger decisions cost more. The size of the budget depends on your plan, the rules you chose at the start, and the average compute load of your company over the previous period. It is set at the reset and does not change until the next reset.",
      "5.3 Viewing information, changing the game speed, saving, exporting and answering decision dialogs do not consume actions.",
      "5.4 When the budget is exhausted the Service shows the message \"You have reached your usage limit\". The game continues to run; you can wait for the reset, buy credits or change your plan.",
      "5.5 How limits are calculated may change in future versions. The current calculation is described in the in-game Help."
    ]],
    ["6. Player plans, credits and payment", [
      "6.1 Player plans (Free, Pro, Max and Ultra) increase the action budget in exchange for a monthly fee charged in in-game currency from your company's cash, billed hourly.",
      "6.2 Credits are one-time purchases of additional actions, paid from your company's cash. Credits are used only after the window budget is exhausted and expire after the validity period you chose at purchase. Expired credits are not refunded.",
      "6.3 All prices are in fictional in-game currency. The Service charges no real money."
    ]],
    ["7. Acceptable use", [
      "7.1 Within the Service you agree not to: (a) edit save files to change game outcomes; (b) automate play with scripts or other tools; (c) enable developer mode; (d) exceed the action budget by any means other than the budget, credits or plans described in these Terms.",
      "7.2 Breaking section 7.1 does not affect your rights under the program's license. It only affects the in-game status of your company as described in section 8."
    ]],
    ["8. Developer mode", [
      "8.1 Developer mode provides testing tools, such as unlimited actions, changes to cash and reputation, instant research and training, triggered events, time jumps, an overlay of internal values and a state editor.",
      "8.2 Enabling developer mode is a breach of section 7.1(c). When you enable it, the current company is marked as flagged. The flag is permanent for that company, a notice is shown during play, and the final score is halved.",
      "8.3 The flag has no effect outside the game and no effect on other companies you start."
    ]],
    ["9. Content in the game", [
      "9.1 Companies, products, people, posts, organizations and events in the game are fictional. Any resemblance to real entities is a feature of satire, not a statement of fact.",
      "9.2 Text you type into the game, such as company, plan and model names, stays in your browser and in your save files."
    ]],
    ["10. Feedback", [
      "10.1 If you send feedback about the program, the maintainer may use it without obligation to you, consistent with the program's license."
    ]],
    ["11. Third-party materials", [
      "11.1 The fonts included with the program are licensed under the SIL Open Font License, version 1.1. Their license texts are in the fonts/licenses folder."
    ]],
    ["12. Changes to these Terms", [
      "12.1 These Terms may be updated in new versions of the program. The effective date at the top shows which version applies. Continuing to play after an update means you accept the updated Terms."
    ]],
    ["13. Suspension and termination", [
      "13.1 You can stop using the Service at any time by closing the game and deleting its saves.",
      "13.2 Within the game, a company ends when it meets a lose condition enabled in its rules: bankruptcy, compute collapse or zero reputation."
    ]],
    ["14. Disclaimers", [
      "14.1 The Service is provided \"as is\" and \"as available\", without warranties of any kind, to the extent permitted by applicable law. This repeats the disclaimer of warranty in section 15 of the GNU General Public License, version 3."
    ]],
    ["15. Limitation of liability", [
      "15.1 To the extent permitted by applicable law, the maintainer is not liable for any loss arising from the use of the Service, including lost saves, lost in-game companies or lost time, as also stated in section 16 of the GNU General Public License, version 3."
    ]],
    ["16. Relationship to the program's license", [
      "16.1 The program is free software, released under the GNU General Public License, version 3 or (at your option) any later version. Copyright (C) 2026 miculpionier.",
      "16.2 Nothing in these Terms restricts the rights the license grants you, including the rights to run, study, modify and redistribute the program, with or without developer mode. Where these Terms and the license differ, the license applies."
    ]],
    ["17. Contact", [
      "17.1 Questions about the program can be directed to its maintainer, miculpionier, through the channel where you obtained the program."
    ]]
  ];
  St.termsHtml = function () {
    return '<div class="terms prose"><p class="muted small">' + esc(St.TERMS_DATE) + "</p>" + St.TERMS.map(function (t) {
      return "<section><h3>" + esc(t[0]) + "</h3>" + t[1].map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") + "</section>";
    }).join("") + "</div>";
  };
  St.showTerms = function (needAccept, then) {
    Y.UI.modal({
      title: "Terms of Service (fictional)",
      html: St.termsHtml(),
      dismissable: !needAccept,
      actions: needAccept ? [
        { label: "Accept", kind: "primary", onClick: function () { St.accept(); if (then) then(); } },
        { label: "Decline", onClick: function () { Y.UI.toast("The game needs the Terms to be accepted before you play.", ""); } }
      ] : [{ label: "Close", kind: "primary" }]
    });
  };
  /* The Terms are part of the fiction: readable from the menus, never required before play. */
  St.withTerms = function (fn) { fn(); };

  St.about = function () {
    Y.UI.modal({
      title: "About",
      html: "<p><strong>You have reached your usage limit</strong>, a game about running a resource-intensive AI company, its usage limits, classifiers and complaints.</p>" +
        "<p>Version " + esc(D.VERSION) + ". This is the first release: a beta.</p>" +
        "<p>Copyright (C) 2026 miculpionier.</p>" +
        "<p>This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but without any warranty; without even the implied warranty of merchantability or fitness for a particular purpose. See the LICENSE file for details.</p>" +
        "<h3>Credits</h3>" + '<dl class="kv">' +
          "<dt>Game, code and text</dt><dd>miculpionier</dd>" +
          "<dt>Source Serif 4</dt><dd>Copyright 2014 The Source Serif 4 Project Authors (Adobe). SIL Open Font License 1.1, fonts/licenses/sourceserif4-OFL.txt</dd>" +
          "<dt>Inter</dt><dd>Copyright 2020 The Inter Project Authors. SIL Open Font License 1.1, fonts/licenses/inter-OFL.txt</dd>" +
          "<dt>JetBrains Mono</dt><dd>Copyright 2020 The JetBrains Mono Project Authors. SIL Open Font License 1.1, fonts/licenses/jetbrainsmono-OFL.txt</dd>" +
          "<dt>Sound</dt><dd>Synthesized in the browser; no recordings are used.</dd></dl>" +
        "<p>All companies, products, users and posts in the game are fictional.</p>",
      actions: [{ label: "Close", kind: "primary" }]
    });
  };

  St.howTo = function () {
    Y.UI.modal({
      title: "How to play",
      html: '<dl class="defs">' +
        "<dt>Goal</dt><dd>Keep a resource-intensive AI company alive and growing until the final review, or win early: a public listing, an acquisition, or leading the market with a strong safety commitment. You lose on bankruptcy, compute collapse or zero reputation, unless your rules switch these off.</dd>" +
        "<dt>Your limit</dt><dd>Every change you apply costs actions from a budget that refills every 30 in-game days. When it runs out, you have reached your usage limit.</dd>" +
        "<dt>The loop</dt><dd>Set plans and usage limits, keep compute ahead of demand, tune classifiers and sampling, train and release models, read the complaints, repeat.</dd>" +
        "<dt>Help</dt><dd>The in-game Help panel explains every mechanic, and dotted words like " + W.term("this", null, "Dotted words open a short explanation.") + " explain themselves.</dd></dl>",
      actions: [{ label: "Close", kind: "primary" }]
    });
  };

  St.themeControls = function () {
    return '<div class="theme-ctl">' +
      '<div class="field"><span>Style</span>' + W.choices("tstyle", [{ value: "warm", label: "Warm" }, { value: "terminal", label: "Terminal" }], Y.UI.theme()) + "</div>" +
      '<div class="field"><span>Mode</span>' + W.choices("tmode", [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }], Y.UI.mode()) + "</div></div>";
  };
  St.bindTheme = function (root) {
    if (root._themePick) return;
    root._themePick = function (ev) {
      if (ev.detail.name === "tstyle") Y.UI.applyTheme(W.pickValue(root, "tstyle"), Y.UI.mode());
      if (ev.detail.name === "tmode") Y.UI.applyTheme(Y.UI.theme(), W.pickValue(root, "tmode"));
    };
    root.addEventListener("pick", root._themePick);
  };

  /* ---------- Title screen ---------- */
  St.title = function () {
    var saved = S.load();
    var app = U.$("#app");
    app.className = "app start";
    if (app._wizPick) { app.removeEventListener("pick", app._wizPick); app._wizPick = null; }
    app.innerHTML =
      '<div class="title-wrap">' +
        '<section class="title-card">' +
          '<div class="row">' + W.logo(40) + '<p class="eyebrow">A game about running a resource-intensive AI company</p></div>' +
          '<h1 class="start-title">You have reached your usage limit</h1>' +
          '<p class="tagline">Design plans and usage limits, keep the GPUs ahead of demand, train and release models, and read every complaint. Your own decisions are rate-limited too.</p>' +
          '<div class="menu-list">' +
            (saved ? '<button type="button" class="btn primary big" data-t="continue">Continue <span class="muted-in">' + esc(saved.company) + ", day " + (Math.floor(saved.hour / 24) + 1) + "</span></button>" : "") +
            '<button type="button" class="btn ' + (saved ? "" : "primary ") + 'big" data-t="quick">Quick start <span class="muted-in">a ready company and the guided tour</span></button>' +
            '<button type="button" class="btn big" data-t="new">New game <span class="muted-in">choose scenario and rules</span></button>' +
            '<label class="btn big file">Load save file<input type="file" id="st-import" accept="application/json,.json" hidden></label>' +
            '<button type="button" class="btn" data-t="how">How to play</button>' +
            '<button type="button" class="btn" data-t="tos">Terms of Service</button>' +
            '<button type="button" class="btn" data-t="about">About and license</button>' +
          "</div>" +
          '<label class="check"><input type="checkbox" id="st-paused"' + (Y.UI.prefs.resume === "paused" ? " checked" : "") + "> Open saved games paused (Continue and Load save file)</label>" +
          '<div class="title-foot"><span class="muted small">Appearance</span>' + St.themeControls() + "</div>" +
        "</section>" +
      "</div>";
    St.bindTheme(app);
    W.balance(app);
    U.$("#st-paused").addEventListener("change", function () { Y.UI.setPref("resume", this.checked ? "paused" : "running"); });
    app.onclick = function (ev) {
      var b = ev.target.closest("[data-t]");
      if (!b) return;
      var t = b.getAttribute("data-t");
      if (t === "continue") St.withTerms(function () { Y.Main.start(saved, false, Y.UI.resumeSpeed()); });
      else if (t === "new") St.withTerms(St.wizard);
      else if (t === "quick") St.quickStart();
      else if (t === "how") St.howTo();
      else if (t === "tos") St.showTerms(false);
      else if (t === "about") St.about();
    };
    U.$("#st-import").addEventListener("change", function () { var f = this.files[0]; if (f) St.withTerms(function () { Y.UI.importSave(f); }); });
  };

  /* ---------- Quick start: one name, then straight into a Scale-up company ---------- */
  St.quickStart = function () {
    Y.UI.modal({
      title: "Quick start",
      html: "<p>You take over a growing AI lab with about a million users, normal rules and the full feature set. The game starts paused, users hold their complaints for the first three in-game days, and a forgiving start keeps events softer for the first 30 days while you learn the setup. Every setting can be changed later in Settings.</p>" +
        '<label class="field"><span>Company name</span><input id="qs-name" maxlength="40" value="Untitled Lab"></label>' +
        '<label class="check"><input type="checkbox" id="qs-tour" checked> Show the guided tour first</label>',
      onOpen: function (w) { var n = w.querySelector("#qs-name"); n.focus(); n.select(); },
      actions: [
        { label: "Found the company", kind: "primary", onClick: function (w) {
          var name = w.querySelector("#qs-name").value.trim() || "Untitled Lab", tour = w.querySelector("#qs-tour").checked;
          var r = S.defaultRules("normal");
          r.tour = tour; r.pauseOnCrisis = true; r.forgiving = true;
          Y.Main.pauseOnCrisis = true;
          var st = S.newGame({ preset: "scale", company: name, rules: r });
          st.flags.graceHours = 72;
          setTimeout(function () {
            Y.Main.start(st, tour, 0);
            if (!tour) Y.UI.toast("Paused. Look around, then pick a speed. Users hold their complaints for the first three days.", "");
          }, 0);
        } },
        { label: "Cancel" }
      ]
    });
  };

  /* ---------- New game: four steps ---------- */
  var cfg = null;
  St.freshCfg = function () {
    var r = S.defaultRules("normal");
    r.tour = true;
    r.pauseOnCrisis = true;
    return { company: "Untitled Lab", preset: "scale", money: 150e6, gpus: 3500, users: 1, rep: 60, staffPreset: "balanced", rules: r, step: 0 };
  };
  St.STEPS = ["Company", "Scenario", "Rules", "Review"];

  St.wizard = function () {
    cfg = St.freshCfg();
    St.renderWizard();
  };
  St.renderWizard = function () {
    var app = U.$("#app");
    app.className = "app start";
    var step = cfg.step;
    var body = [St.stepCompany, St.stepScenario, St.stepRules, St.stepReview][step]();
    app.innerHTML =
      '<div class="title-wrap wide"><section class="title-card wizard">' +
        '<ol class="steps">' + St.STEPS.map(function (n, i) {
          return '<li class="' + (i === step ? "on" : i < step ? "done" : "") + '"><button type="button" data-step="' + i + '"' + (i > step ? " disabled" : "") + '><span class="num">' + (i + 1) + "</span>" + esc(n) + "</button></li>";
        }).join("") + "</ol>" +
        '<div class="wizard-body">' + body + "</div>" +
        '<div class="row between wizard-nav">' +
          '<button type="button" class="btn" data-w="back">' + (step === 0 ? "Title screen" : "Back") + "</button>" +
          '<button type="button" class="btn primary" data-w="next">' + (step === 3 ? "Start the company" : "Next") + "</button>" +
        "</div></section></div>";
    W.balance(app);
    W.syncAll(app);
    St.bindTheme(app);
    app.onclick = function (ev) {
      var b = ev.target.closest("[data-w],[data-step],[data-preset],[data-a]");
      if (!b) return;
      if (b.hasAttribute("data-step")) { St.read(); cfg.step = +b.getAttribute("data-step"); St.renderWizard(); return; }
      if (b.hasAttribute("data-preset")) {
        var rp = D.RULE_PRESET[b.getAttribute("data-preset")];
        if (rp) { St.read(); cfg.rules = Object.assign({}, cfg.rules, U.deepCopy(rp.rules), { preset: rp.id }); St.renderWizard(); }
        return;
      }
      if (b.getAttribute("data-a") === "seed") { var inp = U.$("#w-seed"); if (inp) inp.value = U.newSeed(); return; }
      var w = b.getAttribute("data-w");
      if (w === "back") { if (cfg.step === 0) St.title(); else { St.read(); cfg.step--; St.renderWizard(); } }
      if (w === "next") {
        St.read();
        var err = St.validate();
        if (err) { Y.UI.toast(err, "bad"); return; }
        if (cfg.step === 3) St.launch(); else { cfg.step++; St.renderWizard(); }
      }
    };
    if (app._wizPick) app.removeEventListener("pick", app._wizPick);
    app._wizPick = function (ev) {
      if (ev.detail.name === "r-win") { var wd = U.$("#r-win-desc"); if (wd) wd.textContent = D.WIN_GOAL[W.pickValue(app, "r-win")].desc; return; }
      if (ev.detail.name !== "scenario") return;
      St.read();
      var p = D.PRESETS[cfg.preset];
      if (p.rules && cfg.rules.preset !== p.rules) cfg.rules = Object.assign({}, cfg.rules, U.deepCopy(D.RULE_PRESET[p.rules].rules), { preset: p.rules });
      else if (!p.rules && cfg.rules.preset === "sandbox") cfg.rules = Object.assign({}, cfg.rules, U.deepCopy(D.RULE_PRESET.normal.rules), { preset: "normal" });
      St.renderWizard();
    };
    app.addEventListener("pick", app._wizPick);
    if (cfg.step === 0) { var first = U.$("#w-name"); if (first) first.focus(); }
  };

  St.stepCompany = function () {
    return "<h2>Name your company</h2>" +
      '<label class="field"><span>Company name</span><input id="w-name" maxlength="40" value="' + esc(cfg.company) + '"></label>' +
      '<h2>Appearance</h2><p class="muted">Two styles, each with a light and a dark mode. You can change this any time in Settings.</p>' + St.themeControls();
  };

  St.stepScenario = function () {
    var opts = D.PRESET_ORDER.map(function (k) {
      var p = D.PRESETS[k];
      var stats = p.custom ? "Your own numbers" : p.blank ? U.fmtMoney(p.money) + " and nothing else" : U.fmtMoney(p.money) + " · " + U.fmtInt(p.gpusOwned + p.gpusRented) + " GPUs · users ×" + p.usersScale;
      return { value: k, label: p.name, sub: esc(p.desc) + '<span class="pick-meta">' + esc(stats) + "</span>" };
    });
    var html = "<h2>Choose a scenario</h2>" + W.choices("scenario", opts, cfg.preset).replace('data-min="150"', 'data-min="230"');
    if (cfg.preset === "custom") {
      var mList = [25e6, 50e6, 150e6, 500e6];
      html += '<section class="sub"><h2>Custom start</h2>' +
        '<div class="field"><span>Starting cash</span>' + W.choices("c-money", mList.map(function (v) { return { value: v, label: U.fmtMoney(v) }; }), mList.indexOf(cfg.money) >= 0 ? cfg.money : cfg.money / 1e6, { label: "Custom", min: 1, max: 100000, value: Math.round(cfg.money / 1e6), unit: "€M" }, "row") + "</div>" +
        '<div class="field"><span>GPUs (one owned data center plus on-demand rentals)</span>' + W.choices("c-gpus", [0, 1000, 3500, 10000, 25000].map(function (v) { return { value: v, label: v ? U.fmtInt(v) : "None" }; }), cfg.gpus, { label: "Custom", min: 0, max: 200000, step: 500, value: cfg.gpus, unit: "GPUs" }, "row") + "</div>" +
        '<div class="field"><span>Users (×1 is about 1.17 million)</span>' + W.choices("c-users", [0, 0.3, 1, 5].map(function (v) { return { value: v, label: v ? "×" + v : "None", sub: v ? U.fmtNum(1.17e6 * v, 1) : "" }; }), cfg.users, { label: "Custom", min: 0, max: 50, step: 0.1, value: cfg.users, unit: "×" }, "row") + "</div>" +
        '<div class="field"><span>Reputation</span>' + W.choices("c-rep", [40, 60, 80].map(function (v) { return { value: v, label: String(v), sub: v < 50 ? "shaky" : v < 70 ? "decent" : "strong" }; }), cfg.rep, { label: "Custom", min: 1, max: 100, value: cfg.rep }, "row") + "</div>" +
        '<div class="field"><span>Staff</span>' + W.choices("c-staff", D.STAFF_PRESETS.map(function (p) { return { value: p.id, label: p.name, sub: esc(p.desc) }; }).concat([{ value: "none", label: "Nobody", sub: "Hire everyone yourself." }]), cfg.staffPreset, null, "row") + "</div>" +
        "</section>";
    }
    return html;
  };
  /* The custom cash field is in millions. */
  St.readMoney = function (root) {
    var box = root.querySelector('[data-pick="c-money"]');
    if (!box) return cfg.money;
    var on = box.querySelector(".pick-item.on");
    if (on && on.classList.contains("pick-custom")) return Math.max(1, +on.querySelector("input").value || 1) * 1e6;
    return +W.pickValue(root, "c-money");
  };

  St.stepRules = function () {
    var r = cfg.rules;
    var chk = function (id, label, on) { return '<label class="check"><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + "> " + esc(label) + "</label>"; };
    return "<h2>Rules</h2>" +
      W.presetBar("rules", D.RULE_PRESETS, "Rule presets") +
      '<p class="muted small">Current preset: <strong>' + esc((D.RULE_PRESET[r.preset] || { name: "Custom" }).name) + "</strong>. Changing any rule below makes it custom.</p>" +
      '<div class="form-grid">' +
        '<div class="field"><span>Your action budget</span>' + W.choices("r-budget", [{ value: "normal", label: "Normal", sub: W.term("×1", "budgetMult") }, { value: "relaxed", label: "Relaxed", sub: W.term("×2", "budgetMult") }, { value: "off", label: "Off", sub: "unlimited" }], r.budget, null, "seg") + "</div>" +
        '<div class="field"><span>World events</span>' + W.choices("r-events", [{ value: "calm", label: "Calm", sub: "×0.5" }, { value: "normal", label: "Normal", sub: "×1" }, { value: "chaotic", label: "Chaotic", sub: "×1.8" }], r.events, null, "seg") + "</div>" +
        '<div class="field"><span>Campaign length</span>' + W.choices("r-length", D.CAMPAIGN_LENGTHS.map(function (x) { return { value: x.id, label: x.name }; }), r.length || "2y", null, "seg") + "</div>" +
        '<div class="field"><span>Win by</span>' + W.choices("r-win", D.WIN_GOALS.map(function (x) { return { value: x.id, label: x.name, title: x.desc }; }), r.win || "any", null, "seg") + '<span class="hint" id="r-win-desc">' + esc(D.WIN_GOAL[r.win || "any"].desc) + "</span></div>" +
        '<div class="field"><span>Rival progress</span>' + W.choices("r-frontier", [{ value: "slow", label: "Slow", sub: "×0.5" }, { value: "normal", label: "Normal", sub: "×1" }, { value: "fast", label: "Fast", sub: "×1.3" }], r.frontier, null, "seg") + "</div>" +
        '<div class="field"><span>Starting speed</span>' + W.choices("r-speed", [{ value: 0, label: "Paused" }, { value: 0.5, label: "0.5×" }, { value: 1, label: "1×" }, { value: 2, label: "2×" }, { value: 4, label: "4×" }, { value: 8, label: "8×" }], r.speed, null, "seg") + "</div>" +
      "</div>" +
      '<fieldset><legend>You lose on</legend><div class="row wrap">' + chk("r-l-bank", "Bankruptcy (14 days below zero)", r.lose.bankrupt) + chk("r-l-col", "Compute collapse (3 days of severe overload)", r.lose.collapse) + chk("r-l-rep", "Reputation reaching zero", r.lose.reputation) + "</div></fieldset>" +
      '<fieldset><legend>Sectors served</legend><div class="row wrap">' + W.allBox("[data-sec]") + D.SECTORS.map(function (sec) { return '<label class="check"><input type="checkbox" data-sec="' + sec.id + '"' + (r.sectors.indexOf(sec.id) >= 0 ? " checked" : "") + "> " + esc(sec.name) + "</label>"; }).join("") + "</div></fieldset>" +
      '<div class="form-grid">' +
        '<label class="field"><span>Start date</span><input type="date" id="w-date" value="' + esc(r.startDate) + '"></label>' +
        '<div class="field"><span>Random seed (the same seed replays the same world)</span><div class="row"><input type="number" id="w-seed" class="grow" value="' + r.seed + '"><button type="button" class="btn" data-a="seed">New</button></div></div>' +
      "</div>" +
      '<div class="row wrap">' + chk("w-credits", "Allow buying action credits", r.credits !== false) + chk("w-tour", "Show the guided tour", r.tour) + chk("w-crisis", "Pause and show a dialog on crises", r.pauseOnCrisis) + "</div>" +
      '<label class="check"><input type="checkbox" id="w-forgiving"' + (r.forgiving ? " checked" : "") + "> " + W.term("Forgiving start", "forgiving") + ": softer events for the first 30 days</label>";
  };

  St.stepReview = function () {
    var p = D.PRESETS[cfg.preset], r = cfg.rules;
    var lose = [r.lose.bankrupt && "bankruptcy", r.lose.collapse && "compute collapse", r.lose.reputation && "zero reputation"].filter(Boolean);
    var rows = [
      ["Company", esc(cfg.company)],
      ["Scenario", esc(p.name)],
      ["Cash", p.custom ? U.fmtMoney(cfg.money) : U.fmtMoney(p.money)],
      ["GPUs", p.custom ? U.fmtInt(cfg.gpus) : U.fmtInt(p.gpusOwned + p.gpusRented)],
      ["Users", p.blank ? "none" : "×" + (p.custom ? cfg.users : p.usersScale)],
      ["Rules", esc((D.RULE_PRESET[r.preset] || { name: "Custom" }).name)],
      ["Action budget", r.budget],
      ["You lose on", lose.length ? lose.join(", ") : "nothing"],
      ["Events and rivals", r.events + ", " + r.frontier],
      ["Sectors", r.sectors.length === D.SECTORS.length ? "all six" : r.sectors.map(function (id) { return D.SECTOR[id].name; }).join(", ")],
      ["Start date and seed", esc(r.startDate) + " · " + r.seed],
      ["Appearance", Y.UI.theme() + ", " + Y.UI.mode()]
    ];
    return '<h2>Review</h2><p class="muted">Everything can be changed later except the scenario, the seed and the start date.</p>' +
      '<dl class="kv review">' + rows.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + x[1] + "</dd>"; }).join("") + "</dl>";
  };

  St.read = function () {
    var root = U.$("#app"), r = cfg.rules, v;
    var name = U.$("#w-name");
    if (name) cfg.company = name.value.trim() || "Untitled Lab";
    v = W.pickValue(root, "scenario"); if (v) cfg.preset = v;
    if (root.querySelector('[data-pick="c-money"]')) {
      cfg.money = St.readMoney(root);
      cfg.gpus = Math.max(0, Math.round((+W.pickValue(root, "c-gpus") || 0) / 500) * 500);
      cfg.users = Math.max(0, +W.pickValue(root, "c-users") || 0);
      cfg.rep = U.clamp(+W.pickValue(root, "c-rep") || 60, 1, 100);
      cfg.staffPreset = W.pickValue(root, "c-staff") || "balanced";
    }
    if (U.$("#w-seed")) {
      var before = JSON.stringify([r.budget, r.events, r.frontier, r.lose, !!r.forgiving]);
      r.budget = W.pickValue(root, "r-budget") || r.budget;
      r.events = W.pickValue(root, "r-events") || r.events;
      r.frontier = W.pickValue(root, "r-frontier") || r.frontier;
      r.length = W.pickValue(root, "r-length") || r.length;
      r.win = W.pickValue(root, "r-win") || r.win;
      r.speed = +W.pickValue(root, "r-speed");
      r.lose = { bankrupt: U.$("#r-l-bank").checked, collapse: U.$("#r-l-col").checked, reputation: U.$("#r-l-rep").checked };
      r.forgiving = U.$("#w-forgiving").checked;
      if (JSON.stringify([r.budget, r.events, r.frontier, r.lose, r.forgiving]) !== before) r.preset = "custom";
      r.sectors = U.$$("[data-sec]", root).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-sec"); });
      r.startDate = U.$("#w-date").value || "2027-01-04";
      r.seed = Math.abs(Math.round(+U.$("#w-seed").value || 1));
      r.tour = U.$("#w-tour").checked;
      r.credits = U.$("#w-credits").checked;
      r.pauseOnCrisis = U.$("#w-crisis").checked;
    }
  };
  St.validate = function () {
    if (!cfg.rules.sectors.length) return "Serve at least one sector.";
    if (cfg.preset === "custom" && !(cfg.money > 0)) return "Choose a starting cash amount.";
    return null;
  };
  St.launch = function () {
    var p = D.PRESETS[cfg.preset], r = U.deepCopy(cfg.rules);
    var c = { preset: cfg.preset, company: cfg.company, rules: r };
    if (p.custom) {
      c.money = cfg.money; c.gpus = cfg.gpus; c.usersScale = cfg.users; c.rep = cfg.rep;
      if (cfg.staffPreset === "none") c.staff = { research: 0, eng: 0, support: 0, safety: 0, legal: 0 };
      else {
        var sp = D.STAFF_PRESETS.filter(function (x) { return x.id === cfg.staffPreset; })[0], k = 1170 * cfg.users;
        c.staff = {};
        Object.keys(sp.per).forEach(function (role) { c.staff[role] = Math.round(sp.per[role][0] + k / sp.per[role][1]); });
      }
    }
    Y.Main.pauseOnCrisis = r.pauseOnCrisis;
    var st = S.newGame(c);
    Y.Main.start(st, r.tour, r.speed);
  };
})();
