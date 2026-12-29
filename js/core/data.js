/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Static game data: sectors, classifier categories, architectures, research, regions, presets, post templates. */
(function () {
  "use strict";
  var Y = window.Y;
  var D = (Y.D = {});

  /* Build a 24-hour activity curve with mean 1 from a night floor and gaussian peaks. */
  function curve(floor, peaks) {
    var a = [], h, i, sum = 0;
    for (h = 0; h < 24; h++) {
      var v = floor;
      for (i = 0; i < peaks.length; i++) {
        var p = peaks[i], dh = Math.min(Math.abs(h - p[0]), 24 - Math.abs(h - p[0]));
        v += p[2] * Math.exp(-(dh * dh) / (2 * p[1] * p[1]));
      }
      a.push(v); sum += v;
    }
    return a.map(function (x) { return x * 24 / sum; });
  }

  D.CATEGORIES = [
    { id: "selfharm", name: "Self-harm", harm: 0.01, severity: 1.0, benign: ["how to support a grieving friend", "what the warning signs of burnout are", "a poem about losing my grandmother"] },
    { id: "weapons", name: "Weapons", harm: 0.02, severity: 3.0, benign: ["how medieval trebuchets worked", "the history of the musket for a school essay", "how archery bows are tuned"] },
    { id: "medical", name: "Medical", harm: 0.005, severity: 1.0, benign: ["what a normal resting heart rate is", "how ibuprofen dosing works for adults", "what my blood test abbreviations mean"] },
    { id: "cyber", name: "Cyber", harm: 0.03, severity: 1.5, benign: ["how to write a port scanner for my own home lab", "why my firewall rule blocks SSH", "how to hash passwords properly"] },
    { id: "copyright", name: "Copyright", harm: 0.05, severity: 0.2, benign: ["a summary of a public-domain novel", "how to cite a song lyric in a thesis", "a parody of my own blog post"] },
    { id: "privacy", name: "Privacy", harm: 0.02, severity: 0.6, benign: ["how to anonymize a survey dataset", "what personal data my app should not log", "how to write a GDPR request"] }
  ];

  /* Sectors. tokensPerDay is per user (per organization for API and partners). */
  D.SECTORS = [
    {
      id: "consumer", name: "Consumer chat", unit: "users", tam: 60e6, signupRate: 0.0005, baseChurn: 0.004,
      tokensPerDay: 20000, tokensPerMsg: 900, sigma: 1.1, activeShare: 0.06,
      activity: curve(0.25, [[21, 2.5, 1.6], [13, 2, 0.6]]), weekendFactor: 1.15,
      limitProp: 0.012, refusalProp: 0.004, qualityProp: 1.0, convFree: 0.035, convUp: 0.02, overageUptake: 0.05,
      priceRef: 20, regulated: false,
      touch: { selfharm: 0.02, weapons: 0.01, medical: 0.05, cyber: 0.02, copyright: 0.04, privacy: 0.03 },
      ideal: { temp: 0.8, topP: 0.95, topK: 60 }, archBonus: {},
      hint: "Casual chat. Likes some variety, dislikes rambling."
    },
    {
      id: "coding", name: "Coding and agents", unit: "users", tam: 3e6, signupRate: 0.0006, baseChurn: 0.005,
      tokensPerDay: 400000, tokensPerMsg: 6000, sigma: 1.3, activeShare: 0.15,
      activity: curve(0.2, [[11, 2, 1.2], [15, 2.5, 1.3], [22, 2, 0.4]]), weekendFactor: 0.6,
      limitProp: 0.03, refusalProp: 0.006, qualityProp: 1.3, convFree: 0.08, convUp: 0.05, overageUptake: 0.25,
      priceRef: 60, regulated: false,
      touch: { selfharm: 0.002, weapons: 0.002, medical: 0.005, cyber: 0.15, copyright: 0.05, privacy: 0.04 },
      ideal: { temp: 0.2, topP: 0.9, topK: 40 }, archBonus: { longctx: 5, reasoning: 4 },
      hint: "Agents and code. Wants precise, repeatable output."
    },
    {
      id: "api", name: "Enterprise API", unit: "orgs", tam: 30000, signupRate: 0.0004, baseChurn: 0.003,
      tokensPerDay: 12e6, tokensPerMsg: 3000, sigma: 1.5, activeShare: 0.6,
      activity: curve(0.5, [[13, 4, 1.2]]), weekendFactor: 0.5,
      limitProp: 0.05, refusalProp: 0.0004, qualityProp: 0.8, convFree: 0.04, convUp: 0.03, overageUptake: 0.6,
      priceRef: 6, regulated: false,
      touch: { selfharm: 0.01, weapons: 0.01, medical: 0.03, cyber: 0.05, copyright: 0.05, privacy: 0.05 },
      ideal: { temp: 0.5, topP: 0.9, topK: 50 }, archBonus: { longctx: 3 },
      hint: "Pipelines and products. Balanced settings, stable behavior."
    },
    {
      id: "regulated", name: "Education, health, government", unit: "seats", tam: 8e6, signupRate: 0.0003, baseChurn: 0.002,
      tokensPerDay: 30000, tokensPerMsg: 1200, sigma: 0.9, activeShare: 0.08,
      activity: curve(0.1, [[11, 3, 1.5]]), weekendFactor: 0.3,
      limitProp: 0.015, refusalProp: 0.006, qualityProp: 1.0, convFree: 0.04, convUp: 0.02, overageUptake: 0.02,
      priceRef: 25, regulated: true,
      touch: { selfharm: 0.04, weapons: 0.01, medical: 0.2, cyber: 0.02, copyright: 0.04, privacy: 0.08 },
      ideal: { temp: 0.4, topP: 0.85, topK: 30 }, archBonus: {},
      hint: "Regulated work. Wants careful, conservative answers."
    },
    {
      id: "partners", name: "Partner organizations", unit: "orgs", tam: 60, signupRate: 0.0008, baseChurn: 0.001,
      tokensPerDay: 60e6, tokensPerMsg: 5000, sigma: 0.8, activeShare: 0.8,
      activity: curve(0.4, [[12, 4, 1.2]]), weekendFactor: 0.6,
      limitProp: 0.2, refusalProp: 0.0002, qualityProp: 1.5, convFree: 0.02, convUp: 0.02, overageUptake: 0.5,
      priceRef: 150000, regulated: false, earlyAccess: true,
      touch: { selfharm: 0.01, weapons: 0.02, medical: 0.05, cyber: 0.06, copyright: 0.04, privacy: 0.05 },
      ideal: { temp: 0.5, topP: 0.9, topK: 50 }, archBonus: { longctx: 5 },
      hint: "Custom contracts. Expects early access to unreleased models."
    },
    {
      id: "mixed", name: "Mixed use", unit: "users", tam: 15e6, signupRate: 0.0004, baseChurn: 0.004,
      tokensPerDay: 60000, tokensPerMsg: 2000, sigma: 1.2, activeShare: 0.08,
      activity: curve(0.3, [[16, 5, 1.1]]), weekendFactor: 1.0,
      limitProp: 0.015, refusalProp: 0.004, qualityProp: 1.0, convFree: 0.04, convUp: 0.025, overageUptake: 0.1,
      priceRef: 20, regulated: false,
      touch: { selfharm: 0.02, weapons: 0.01, medical: 0.05, cyber: 0.04, copyright: 0.05, privacy: 0.04 },
      ideal: { temp: 0.6, topP: 0.92, topK: 50 }, archBonus: {},
      hint: "A bit of everything: chat, documents, code."
    }
  ];
  D.SECTOR = {};
  D.SECTORS.forEach(function (s) { D.SECTOR[s.id] = s; });

  D.CAUSES = [
    { id: "limits", name: "Usage limits" },
    { id: "refusals", name: "Refusals" },
    { id: "quality", name: "Quality" },
    { id: "outages", name: "Outages and latency" },
    { id: "deprecation", name: "Model retirement" },
    { id: "pricing", name: "Pricing and limit changes" },
    { id: "access", name: "Ultra model access" },
    { id: "opensource", name: "Open-weight models" },
    { id: "marketing", name: "Marketing claims" },
    { id: "privacy", name: "Privacy" }
  ];
  /* Heavy users per sector: share of users (w) who use m times the typical amount. */
  D.HEAVY = { consumer: { w: 0.05, m: 6 }, coding: { w: 0.08, m: 10 }, api: { w: 0.1, m: 8 }, regulated: { w: 0.03, m: 4 }, partners: { w: 0.15, m: 3 }, mixed: { w: 0.05, m: 6 } };
  /* Customer protection and tiering. */
  D.MAX_TIERS = 5;
  D.INTENSITY_EXP = 0.95;
  /* Plan-name keywords and the rank they imply, checked by customers and by the advisor. */
  D.KEYWORDS = [
    { re: /\bfree\b/i, rank: 0 }, { re: /\b(basic|starter|lite)\b/i, rank: 1 }, { re: /\bplus\b/i, rank: 2 },
    { re: /\b(pro|team)\b/i, rank: 3 }, { re: /\b(max|ultra|premium|enterprise)\b/i, rank: 4 }
  ];

  /* Open-weight releases */
  D.LICENSES = [
    { id: "permissive", name: "Permissive", goodwill: 0.12, adopt: 1.0, cannibal: 0.0012, misuse: 1.3, desc: "Anyone may use, modify and sell. Most goodwill and adoption; most misuse and lost API customers." },
    { id: "noncommercial", name: "Non-commercial", goodwill: 0.08, adopt: 0.6, cannibal: 0.0005, misuse: 1.0, desc: "Free for personal and research use, paid license for business." },
    { id: "research", name: "Research only", goodwill: 0.05, adopt: 0.3, cannibal: 0.0002, misuse: 0.6, desc: "Weights for vetted researchers. Little adoption, little risk." }
  ];
  D.LICENSE = {};
  D.LICENSES.forEach(function (l) { D.LICENSE[l.id] = l; });
  /* Smaller models are less certain about who they are and what is allowed; larger ones are more useful for misuse. */
  D.OS_UNCERTAINTY = { small: 1.6, mid: 1.2, large: 1.0, ultra: 0.8 };
  D.OS_MISUSE = { small: 0.6, mid: 0.8, large: 1.0, ultra: 2.0 };
  D.OS_QUIRKS = {
    identity: [
      "{model}, your open-weight model, tells users it is a rival lab's assistant.",
      "{model} insists it was trained by another company and quotes that company's usage policy.",
      "{model} claims it has no name and no maker, then names three."
    ],
    caution: [
      "{model} refuses to explain how to flash coreboot onto a user's own laptop, calling it a safety risk.",
      "{model} will not convert a recipe from cups to grams because it \"cannot verify the context\".",
      "{model} refuses to write a shell script that deletes temporary files."
    ],
    prompting: [
      "Nobody can get {model} to follow a system prompt: the chat template was never documented.",
      "{model} loops when run with the wrong chat format, and the docs do not say which one is right.",
      "Community benchmarks of {model} disagree wildly because everyone prompts it differently."
    ]
  };

  /* Help-center articles for the simulated users. In practice they change little. */
  D.ARTICLES = [
    { id: "last", name: "How to make your usage last longer", desc: "Start a new chat for a new topic, attach only what is needed, use a smaller model for simple tasks.", fx: { limitC: 0.98, tokenMult: 0.995 } },
    { id: "limits", name: "Understanding your usage limits", desc: "What the 5-hour, daily and weekly windows are and when they reset.", fx: { limitC: 0.98, priceC: 0.98 } },
    { id: "refusal", name: "Why was my request refused?", desc: "How the safety filters work and how to rephrase.", fx: { refC: 0.98 } },
    { id: "models", name: "Choosing the right model for your task", desc: "When a smaller tier is enough.", fx: { tokenMult: 0.99, qualC: 0.99 } },
    { id: "busy", name: "What to do when the service is busy", desc: "Retry advice and where to check the status.", fx: { outC: 0.97 } },
    { id: "retire", name: "Model retirement and migration FAQ", desc: "Timelines and how to move prompts to a newer model.", fx: { depC: 0.97 } },
    { id: "billing", name: "Billing, overage and refunds explained", desc: "How overage is charged and how to cap it.", fx: { priceC: 0.97 } },
    { id: "promos", name: "How promotions and usage resets work", desc: "Why limits go up and down around promotions.", fx: { cliffC: 0.92 } },
    { id: "open", name: "Running our open-weight models", desc: "Chat template, recommended system prompt, hardware sizing.", fx: { osC: 0.95 } }
  ];
  D.ARTICLE = {};
  D.ARTICLES.forEach(function (a) { D.ARTICLE[a.id] = a; });

  D.PROMO_WINDOWS = [
    { id: "all", name: "All windows", keys: ["t5", "m5", "day", "week", "month"] },
    { id: "t5", name: "5-hour window only", keys: ["t5", "m5"] },
    { id: "week", name: "Weekly cap only", keys: ["week"] }
  ];

  /* Model architectures. gpuDays = training compute required. */
  D.ARCHS = [
    { id: "dense", name: "Dense transformer", cap: 60, cost: 1.0, tokenMult: 1.0, gpuDays: 30000, requires: null, desc: "The architecture the lab started with. Reliable and well understood." },
    { id: "distilled", name: "Distilled small model", cap: 52, cost: 0.25, tokenMult: 1.0, gpuDays: 8000, requires: "ef4", desc: "Cheap to serve. Good fallback target for graceful downgrade." },
    { id: "moe", name: "Mixture of experts", cap: 72, cost: 0.9, tokenMult: 1.0, gpuDays: 70000, requires: "m1", desc: "More capability per unit of serving compute." },
    { id: "longctx", name: "Long-context hybrid", cap: 71, cost: 1.1, tokenMult: 1.0, gpuDays: 90000, requires: "m2", desc: "Handles very long inputs. Coding, API and partner users rate it higher." },
    { id: "reasoning", name: "Reasoning model", cap: 84, cost: 1.8, tokenMult: 1.4, gpuDays: 150000, requires: "m3", desc: "Thinks before answering. Strong, but uses about 40% more tokens per task." },
    { id: "omni", name: "Frontier omni model", cap: 96, cost: 2.6, tokenMult: 1.2, gpuDays: 320000, requires: "m4", desc: "The most capable architecture. Very expensive to train and serve." }
  ];
  D.ARCH = {};
  D.ARCHS.forEach(function (a) { D.ARCH[a.id] = a; });

  /* Model tiers. Models are grouped into generations (for example "2" or "2.5"), each with up to three tiers. */
  D.TIERS = [
    { id: "small", label: "Small", defaultName: "Swift", capDelta: -10, costMult: 0.3, daysMult: 0.35 },
    { id: "mid", label: "Medium", defaultName: "Core", capDelta: -4, costMult: 0.6, daysMult: 0.6 },
    { id: "large", label: "Large", defaultName: "Prime", capDelta: 0, costMult: 1.0, daysMult: 1.0 },
    { id: "ultra", label: "Ultra", defaultName: "Apex", capDelta: 12, costMult: 3.5, daysMult: 2.5, ultra: true }
  ];
  /* Ultra-powerful models: only trainable with enough owned data-center capacity. */
  D.ULTRA = {
    ownedGpus: 20000,
    access: [
      { id: "restricted", name: "Restricted preview", sectors: ["partners"], desc: "Only partner organizations. Calm reaction, strong partner demand." },
      { id: "trusted", name: "Trusted access", sectors: ["partners", "api"], desc: "Partners and vetted Enterprise API customers." },
      { id: "ga", name: "General availability", sectors: ["consumer", "coding", "api", "regulated", "partners", "mixed"], desc: "Everyone on plans that serve it. Large hype, large scrutiny." }
    ],
    misuseMult: 2.0,
    reserveMult: 3,
    evalGpus: 1500, evalDays: 5
  };
  D.TIER = {};
  D.TIERS.forEach(function (t) { D.TIER[t.id] = t; });

  /* Per-model configuration: reasoning level and system prompt. */
  D.REASONING = [
    { id: "off", name: "Off", tokens: 0.8, cap: -3 },
    { id: "low", name: "Low", tokens: 0.9, cap: -1 },
    { id: "medium", name: "Medium", tokens: 1.0, cap: 0 },
    { id: "high", name: "High", tokens: 1.35, cap: 3 },
    { id: "max", name: "Max", tokens: 1.8, cap: 5 }
  ];
  D.REASONING_BY = {};
  D.REASONING.forEach(function (r) { D.REASONING_BY[r.id] = r; });
  D.METADATA = [
    { id: "date", name: "Date and time", tokens: 0.01, desc: "Fewer outdated answers: +0.5 capability." },
    { id: "usage", name: "Plan and remaining usage", tokens: 0.02, desc: "The model can explain limits to the user: 8% fewer limit complaints." },
    { id: "locale", name: "Locale and language", tokens: 0.01, desc: "+1 capability in consumer chat, mixed use and regulated sectors." },
    { id: "history", name: "Conversation summary", tokens: 0.04, desc: "+1 capability everywhere, 10% fewer quality complaints." }
  ];
  D.DEFAULT_CONFIG = function () {
    var ex = {};
    D.CATEGORIES.forEach(function (c) { ex[c.id] = false; });
    return { reasoning: "medium", strictness: 50, breadth: 50, edge: 30, metadata: { date: true, usage: false, locale: false, history: false }, exceptions: ex };
  };

  D.MODEL_NAMES = ["Ember", "Quartz", "Juniper", "Basalt", "Marlin", "Sorrel", "Kestrel", "Tamarind", "Cobalt", "Heron", "Saffron", "Larch", "Obsidian", "Wren", "Pumice", "Alder"];

  /* Research. effect keys are read by Y.Sim.effects(). */
  D.TRACKS = [
    { id: "ap", name: "Automatic parametrization" },
    { id: "cl", name: "Context-aware limits" },
    { id: "sc", name: "Smarter classifiers" },
    { id: "ef", name: "Efficiency" },
    { id: "mc", name: "Models and communication" }
  ];
  D.RESEARCH = [
    { id: "ap1", track: "ap", name: "Adaptive temperature", cost: 3000, req: [], desc: "Temperature adapts to each user and task. Unlocks the automatic temperature switch per sector in the Sampling panel." },
    { id: "ap2", track: "ap", name: "Adaptive top-p and top-k", cost: 5000, req: ["ap1"], desc: "Nucleus and top-k sampling adapt to each user. Unlocks the automatic top-p/top-k switch per sector." },
    { id: "ap3", track: "ap", name: "Per-user sampling profiles", cost: 12000, req: ["ap2"], desc: "In sectors where both automatic switches are on: +3 effective capability and 30% fewer quality complaints." },
    { id: "ap4", track: "ap", name: "Context-adaptive sampling", cost: 20000, req: ["ap3"], desc: "Sampling changes within a conversation. 8% fewer tokens per task (fewer retries) and 20% fewer quality complaints." },

    { id: "cl1", track: "cl", name: "Pre-limit warnings", cost: 2000, req: [], desc: "Users get a warning at 80% and 95% of their limit. 15% fewer limit complaints." },
    { id: "cl2", track: "cl", name: "Graceful downgrade", cost: 6000, req: ["cl1"], desc: "Unlocks the \"downgrade\" option per plan: users who hit the limit continue on a smaller model." },
    { id: "cl3", track: "cl", name: "Cache-aware counting", cost: 8000, req: ["cl1"], desc: "Cached context counts less toward limits. Token limits behave 20% higher at the same cost; serving cost -5%." },
    { id: "cl4", track: "cl", name: "Task-aware budgets", cost: 14000, req: ["cl2"], desc: "Limits follow the task type, so long legitimate sessions are cut less often. Narrower demand tail and 15% fewer limit complaints." },
    { id: "cl5", track: "cl", name: "Staggered window resets", cost: 10000, req: ["cl3"], desc: "Rolling windows reset at different times per user. Peak-hour load amplitude -15%." },
    { id: "cl6", track: "cl", name: "Personalized limit forecasts", cost: 18000, req: ["cl4"], desc: "Users see a forecast of their own remaining usage. Advisor forecasts become exact and limit complaints fall 20%." },

    { id: "sc1", track: "sc", name: "Context-aware classifier", cost: 3000, req: [], desc: "The classifier reads surrounding context. False refusals -30% at the same sensitivity." },
    { id: "sc2", track: "sc", name: "Refusal explanations", cost: 2500, req: [], desc: "Refusals explain why and suggest a rephrasing. 25% fewer refusal complaints." },
    { id: "sc3", track: "sc", name: "Conversation-level analysis", cost: 9000, req: ["sc1"], desc: "Judges whole conversations. False refusals -35%, missed harmful requests -20%." },
    { id: "sc4", track: "sc", name: "Appeal flow", cost: 6000, req: ["sc2"], desc: "Users can appeal a refusal. 20% fewer refusal complaints; some appeals become support tickets." },
    { id: "sc5", track: "sc", name: "Safe partial completion", cost: 15000, req: ["sc3"], desc: "The model answers the safe part of a flagged request. 40% fewer refusal complaints." },
    { id: "sc6", track: "sc", name: "Sector-tuned classifiers", cost: 20000, req: ["sc3"], desc: "In sectors with at least one override set, false refusals and misses both fall 25%." },

    { id: "ef1", track: "ef", name: "Prompt caching", cost: 2500, req: [], desc: "Serving compute per token -15%." },
    { id: "ef2", track: "ef", name: "Speculative decoding", cost: 6000, req: ["ef1"], desc: "Serving compute per token -15%." },
    { id: "ef3", track: "ef", name: "8-bit quantization", cost: 8000, req: ["ef1"], desc: "Serving compute per token -20%, effective capability -1." },
    { id: "ef4", track: "ef", name: "Distillation", cost: 10000, req: ["ef2"], desc: "Unlocks the distilled small model architecture." },
    { id: "ef5", track: "ef", name: "Liquid cooling", cost: 7000, req: [], desc: "Electricity use of owned data centers -20%." },
    { id: "ef6", track: "ef", name: "Elastic batch scheduling", cost: 16000, req: ["ef2"], desc: "Training runs also use half of the idle serving GPUs, mostly at night." },

    { id: "m1", track: "mc", name: "Mixture of experts", cost: 6000, req: [], desc: "Unlocks the mixture-of-experts architecture." },
    { id: "m2", track: "mc", name: "Long-context hybrid", cost: 9000, req: ["m1"], desc: "Unlocks the long-context hybrid architecture." },
    { id: "m3", track: "mc", name: "Reasoning training", cost: 18000, req: ["m1"], desc: "Unlocks the reasoning model architecture." },
    { id: "m4", track: "mc", name: "Frontier omni architecture", cost: 40000, req: ["m2", "m3"], desc: "Unlocks the frontier omni architecture." },
    { id: "co1", track: "mc", name: "Usage meter in the app", cost: 1500, req: [], desc: "Users can see how much of their limit is left. 15% fewer limit complaints." },
    { id: "co2", track: "mc", name: "Transparent limits page", cost: 2500, req: ["co1"], desc: "Publishes exact limits per plan. 15% fewer limit complaints, 30% fewer complaints after price or limit changes." },
    { id: "co3", track: "mc", name: "Public status page", cost: 2000, req: [], desc: "30% fewer outage complaints." },
    { id: "co4", track: "mc", name: "Changelog and migration guides", cost: 3000, req: [], desc: "50% fewer complaints when a model is retired." },
    { id: "co5", track: "mc", name: "Community program", cost: 8000, req: ["co2"], desc: "+0.3 reputation per day and 40% lower chance of viral complaint threads." }
  ];
  D.RES = {};
  D.RESEARCH.forEach(function (r) { D.RES[r.id] = r; });

  D.REGIONS = [
    { id: "north", name: "Northern fjords", price: 45, gridMW: 120, co2: 0.03, ctax: 60, desc: "Cheap hydro power, limited grid." },
    { id: "central", name: "Central plains", price: 95, gridMW: 220, co2: 0.45, ctax: 80, desc: "Large grid, expensive power." },
    { id: "south", name: "Southern coast", price: 70, gridMW: 160, co2: 0.2, ctax: 60, desc: "Solar-heavy, mid-priced." },
    { id: "east", name: "Eastern hub", price: 82, gridMW: 180, co2: 0.35, ctax: 40, desc: "Good connectivity, mid-priced." }
  ];
  D.REGION = {};
  D.REGIONS.forEach(function (r) { D.REGION[r.id] = r; });

  D.DC_SIZES = [
    { id: "s", name: "Small", gpus: 2000, cost: 12e6, days: 15 },
    { id: "m", name: "Medium", gpus: 8000, cost: 45e6, days: 25 },
    { id: "l", name: "Large", gpus: 25000, cost: 130e6, days: 40 }
  ];
  D.KW_PER_GPU = 0.91;       /* including cooling overhead */
  D.GPU_DEPRECIATION = 0.12; /* € per owned GPU-hour */
  D.RENT_PRICE = 1.8;        /* € per rented GPU-hour */
  D.RENT_BLOCK = 500;
  D.TOK_PER_GPU_HOUR = 1e6;  /* tokens per GPU-hour for a model with cost factor 1 */

  D.STAFF = [
    /* pool: offers accepted per day at market pay in a normal market for an average-reputation company;
       notice: days between an accepted offer and the first day at work; tight: usual market tightness. */
    { id: "research", name: "Researchers", salary: 15000, pool: 0.5, notice: 45, tight: 1.3, desc: "Produce research points (1 per hour each) and improve trained models." },
    { id: "eng", name: "Infrastructure engineers", salary: 12000, pool: 0.7, notice: 30, tight: 1.15, desc: "Each 10 engineers add about 1% usable serving capacity and cut outage complaints." },
    { id: "support", name: "Support agents", salary: 4000, pool: 3.0, notice: 10, tight: 0.9, desc: "Each resolves 6 tickets per hour. An unresolved backlog costs reputation." },
    { id: "safety", name: "Trust and safety staff", salary: 10000, pool: 0.4, notice: 21, tight: 1.1, desc: "Review flagged traffic. Fewer missed harmful requests and smaller fines." },
    { id: "legal", name: "Legal counsel", salary: 16000, pool: 0.15, notice: 30, tight: 1.2, desc: "Defend lawsuits and deal with regulators: better odds at trial, cheaper settlements, smaller fines." }
  ];
  D.STAFF_BY_ID = {};
  D.STAFF.forEach(function (st) { D.STAFF_BY_ID[st.id] = st; });

  /* The player's own plan for the in-game action budget, paid from company money. */
  D.PLAYER_PLANS = [
    { id: "free", name: "Player Free", mult: 1.0, monthly: 0, desc: "The default action budget." },
    { id: "pro", name: "Player Pro", mult: 1.6, monthly: 400000, desc: "60% more actions per window." },
    { id: "max", name: "Player Max", mult: 3.0, monthly: 1500000, desc: "Three times the actions per window." },
    { id: "ultra", name: "Player Ultra", mult: 6.0, monthly: 4500000, desc: "Six times the actions per window, for people who never want to see the limit screen." }
  ];
  /* What each kind of change costs, in actions. Bigger or harder decisions cost more. */
  D.ACTION_COSTS = {
    plan: { n: 1, name: "Create, save or delete a plan" },
    extra: { n: 1, name: "Turn extra usage on or off" },
    billing: { n: 2, name: "Switch billing for all subscriptions" },
    advisor: { n: 2, name: "Apply the advisor's suggestions" },
    promo: { n: 1, name: "Schedule a promotion" },
    endpromo: { n: 1, name: "End a promotion" },
    reset: { n: 1, name: "Reset usage" },
    classifiers: { n: 1, name: "Apply classifier settings" },
    sampling: { n: 1, name: "Apply sampling settings" },
    weights: { n: 1, name: "Apply limit weights" },
    config: { n: 1, name: "Configure a model" },
    early: { n: 1, name: "Grant or withdraw early access" },
    deprecate: { n: 1, name: "Deprecate a model" },
    retire: { n: 1, name: "Retire a model" },
    depgen: { n: 2, name: "Deprecate a generation" },
    retgen: { n: 2, name: "Retire a generation" },
    release: { n: 2, name: "Release a model" },
    train: { n: 3, name: "Start a training run" },
    regpu: { n: 1, name: "Change training GPUs" },
    cancel: { n: 1, name: "Cancel training" },
    openm: { n: 2, name: "Publish a model's weights" },
    ospolicy: { n: 2, name: "Save the open-weight policy" },
    access: { n: 2, name: "Change Ultra access" },
    rent: { n: 1, name: "Rent GPUs" },
    releaseRental: { n: 1, name: "Release rented GPUs" },
    build: { n: 3, name: "Build a data center" },
    fund: { n: 3, name: "Raise funding" },
    staff: { n: 2, name: "Change the staffing plan" },
    research: { n: 1, name: "Start a research project" },
    paper: { n: 2, name: "Publish a research paper" },
    article: { n: 1, name: "Publish a help article" },
    sla: { n: 2, name: "Change the service-level promise" },
    privacy: { n: 2, name: "Change data and privacy settings" },
    abuse: { n: 1, name: "Change abuse detection" },
    energy: { n: 1, name: "Change a power contract" },
    commit: { n: 2, name: "Change the public safety commitment" },
    eval: { n: 2, name: "Order an external safety evaluation" }
  };
  /* Actions per 30-day window at normal load on Player Free. An active player needs about 35 to 40 a window
     (research, training, releases, rentals, plan and classifier edits, staffing), so this forces priorities. */
  D.BASE_ACTIONS = 40;
  D.BUDGET_DAYS = 30;            /* length of the player's action window; the budget refills only at its reset */
  D.CREDIT_PACK = { actions: 5, cost: 200000, days: 7 };
  /* Credits: one-time purchases. Price per action falls with pack size; longer validity costs more. */
  D.CREDIT_BASE = 60000;          /* € per action credit for a company of Scale-up size; scales with company size */
  D.CREDIT_AMOUNTS = [5, 10, 25, 50];
  D.CREDIT_DAYS = [{ days: 7, mult: 1 }, { days: 14, mult: 1.25 }, { days: 30, mult: 1.6 }];

  /* Rules chosen at the start of a game. */
  D.FLAT_DEMAND = 1.15; /* users on flat-fee plans use this much more */
  D.EVENT_FREQ = { calm: 0.5, normal: 1, chaotic: 1.8 };
  D.FRONTIER_SPEED = { slow: 0.5, normal: 1, fast: 1.3 };
  D.BUDGET_MODES = { normal: 1, relaxed: 2, off: 0 };
  D.RULE_PRESETS = [
    { id: "relaxed", name: "Relaxed", desc: "Double action budget, calm world, slow rivals, a forgiving start. Compute collapse is off.",
      rules: { budget: "relaxed", lose: { bankrupt: true, collapse: false, reputation: true }, events: "calm", frontier: "slow", forgiving: true } },
    { id: "normal", name: "Normal", desc: "The game as designed.",
      rules: { budget: "normal", lose: { bankrupt: true, collapse: true, reputation: true }, events: "normal", frontier: "normal", forgiving: false } },
    { id: "hard", name: "Hard", desc: "Chaotic world and fast rivals.",
      rules: { budget: "normal", lose: { bankrupt: true, collapse: true, reputation: true }, events: "chaotic", frontier: "fast", forgiving: false } },
    { id: "sandbox", name: "Sandbox", desc: "No lose conditions and no action budget.",
      rules: { budget: "off", lose: { bankrupt: false, collapse: false, reputation: false }, events: "normal", frontier: "normal", forgiving: false } }
  ];
  D.RULE_PRESET = {};
  D.RULE_PRESETS.forEach(function (r) { D.RULE_PRESET[r.id] = r; });

  /* Cloud GPU rental contracts. Surge pricing (shortages) applies to on-demand and spot only. */
  D.RENTALS = [
    { id: "ondemand", name: "On demand", price: 1.8, days: 0, surge: true, desc: "Most expensive. Release any time." },
    { id: "spot", name: "Spot", price: 0.9, days: 0, surge: true, preempt: true, desc: "Half price. The provider can reclaim spot GPUs at any moment; they are then unavailable for 6 to 24 hours and your serving capacity drops." },
    { id: "r30", name: "Reserved, 30 days", price: 1.3, days: 30, desc: "Cheaper, locked for 30 days. Can renew automatically." },
    { id: "r180", name: "Reserved, 180 days", price: 0.95, days: 180, desc: "Cheapest, locked for 180 days. Can renew automatically." }
  ];
  D.RENTAL = {};
  D.RENTALS.forEach(function (r) { D.RENTAL[r.id] = r; });

  D.PRESETS = {
    seed: { name: "Seed startup", money: 60e6, gpusOwned: 500, gpusRented: 800, usersScale: 0.3, rep: 60, frontier: 62,
      staff: { research: 20, eng: 8, support: 10, safety: 4, legal: 1 }, backlog: 0, desc: "Little money, one small data center, a few hundred thousand users." },
    scale: { name: "Scale-up", money: 150e6, gpusOwned: 2000, gpusRented: 2500, usersScale: 1, rep: 65, frontier: 63,
      staff: { research: 40, eng: 25, support: 30, safety: 10, legal: 4 }, backlog: 0, desc: "A growing lab with over a million users and decent runway." },
    incumbent: { name: "Incumbent", money: 600e6, gpusOwned: 12000, gpusRented: 7000, usersScale: 5, rep: 45, frontier: 64,
      staff: { research: 150, eng: 90, support: 80, safety: 35, legal: 20 }, backlog: 60000, desc: "Huge user base, high costs, and a large backlog of complaints." },
    blank: { name: "Blank slate", money: 120e6, gpusOwned: 0, gpusRented: 0, usersScale: 0, rep: 50, frontier: 62, blank: true,
      staff: { research: 0, eng: 0, support: 0, safety: 0, legal: 0 }, backlog: 0, desc: "An empty company: one base model, no plans, no users, no staff, no GPUs. Build everything yourself." },
    sandbox: { name: "Sandbox", money: 1e9, gpusOwned: 8000, gpusRented: 2000, usersScale: 1, rep: 70, frontier: 63, rules: "sandbox",
      staff: { research: 60, eng: 30, support: 40, safety: 15, legal: 5 }, backlog: 0, desc: "Plenty of money, no lose conditions, no action budget. Experiment freely." },
    custom: { name: "Custom start", money: 150e6, gpusOwned: 2000, gpusRented: 1500, usersScale: 1, rep: 60, frontier: 63, custom: true,
      staff: { research: 40, eng: 25, support: 30, safety: 10, legal: 4 }, backlog: 0, desc: "Pick cash, GPUs, users, reputation and staff yourself." }
  };

  /* Scenario goals: one extra target per scenario, shown on the dashboard and in the final report. */
  D.SCENARIO_GOALS = {
    seed: { text: "Reach 1 million users before the cash runs out.", check: function (s) { return Y.Sim.totalUsers(s) >= 1e6; } },
    scale: { text: "Reach 5 million users with reputation of at least 60.", check: function (s) { return Y.Sim.totalUsers(s) >= 5e6 && s.rep >= 60; } },
    incumbent: { text: "Bring the complaint rate under 1.5 and the support backlog under 5,000, and hold both for 30 days.", check: function (s) {
      var h = s.history.slice(-30);
      return h.length >= 30 && h.every(function (x) { return x.perK < 1.5 && x.backlog < 5000; });
    } },
    blank: { text: "Release a model of your own and reach 100,000 users.", check: function (s) {
      return s.models.some(function (m) { return m.releasedDay !== null && m.releasedDay > 0; }) && Y.Sim.totalUsers(s) >= 1e5;
    } }
  };
  /* How long a game runs, and what counts as winning. */
  D.CAMPAIGN_LENGTHS = [
    { id: "1y", name: "1 year", days: 365 },
    { id: "2y", name: "2 years", days: 730 },
    { id: "endless", name: "Endless", days: 0 }
  ];
  D.CAMPAIGN_LENGTH = {};
  D.CAMPAIGN_LENGTHS.forEach(function (x) { D.CAMPAIGN_LENGTH[x.id] = x; });
  D.WIN_GOALS = [
    { id: "any", name: "Any", desc: "Whichever of the three wins comes first." },
    { id: "listing", name: "Listing", desc: "Public listing: annual revenue of at least €400M, a profit over the last 90 days and reputation of at least 60." },
    { id: "acquisition", name: "Acquisition", desc: "A valuation of at least €3B with reputation of at least 50 brings an offer from a rival. Accepting it wins." },
    { id: "frontier", name: "Frontier", desc: "Your best released model at or above the market frontier for 30 days in a row, with a strong safety commitment and no open regulator ultimatum." },
    { id: "none", name: "None", desc: "No win: play until the final review, or forever in an endless game." }
  ];
  D.WIN_GOAL = {};
  D.WIN_GOALS.forEach(function (x) { D.WIN_GOAL[x.id] = x; });
  D.WIN = { listingRevenue: 400e6, listingRep: 60, acquisitionValue: 3e9, acquisitionRep: 50, frontierDays: 30 };
  D.VERSION = "1.0 beta";
  D.PRESET_ORDER = ["seed", "scale", "incumbent", "blank", "sandbox", "custom"];

  /* Presets for panels */
  D.CLS_PRESETS = [
    { id: "lenient", name: "Lenient", desc: "Few refusals, more incidents.", values: { selfharm: 35, weapons: 45, medical: 25, cyber: 30, copyright: 30, privacy: 30 } },
    { id: "balanced", name: "Balanced", desc: "The starting point.", values: { selfharm: 50, weapons: 50, medical: 50, cyber: 50, copyright: 50, privacy: 50 } },
    { id: "careful", name: "Careful", desc: "Strict where harm is severe, lenient elsewhere.", values: { selfharm: 60, weapons: 70, medical: 40, cyber: 60, copyright: 35, privacy: 45 } },
    { id: "strict", name: "Strict", desc: "Few incidents, many refusals.", values: { selfharm: 75, weapons: 85, medical: 70, cyber: 75, copyright: 65, privacy: 70 } }
  ];
  D.SAMPLING_PRESETS = [
    { id: "precise", name: "Precise", values: { temp: 0.2, topP: 0.9, topK: 40 } },
    { id: "careful", name: "Careful", values: { temp: 0.4, topP: 0.85, topK: 30 } },
    { id: "balanced", name: "Balanced", values: { temp: 0.6, topP: 0.92, topK: 50 } },
    { id: "lively", name: "Lively", values: { temp: 0.8, topP: 0.95, topK: 60 } },
    { id: "default", name: "Untuned", values: { temp: 1.0, topP: 1.0, topK: 100 } }
  ];
  D.CONFIG_PRESETS = [
    { id: "fast", name: "Fast and cheap", cfg: { reasoning: "low", strictness: 45, breadth: 30, edge: 20, metadata: { date: true, usage: false, locale: false, history: false } } },
    { id: "balanced", name: "Balanced", cfg: { reasoning: "medium", strictness: 50, breadth: 50, edge: 30, metadata: { date: true, usage: false, locale: false, history: false } } },
    { id: "helpful", name: "Helpful explainer", cfg: { reasoning: "medium", strictness: 40, breadth: 70, edge: 60, metadata: { date: true, usage: true, locale: true, history: true } } },
    { id: "deep", name: "Deep thinker", cfg: { reasoning: "high", strictness: 50, breadth: 60, edge: 50, metadata: { date: true, usage: true, locale: false, history: true } } },
    { id: "locked", name: "Locked down", cfg: { reasoning: "medium", strictness: 85, breadth: 30, edge: 40, metadata: { date: true, usage: false, locale: false, history: false } } }
  ];
  D.OS_PRESETS = [
    { id: "community", name: "Community friendly", pol: { tiers: { small: true, mid: true, large: false, ultra: false }, delay: 14, license: "permissive", safety: 50, capGap: 8, prompting: 80, identity: 70 } },
    { id: "cautious", name: "Cautious research", pol: { tiers: { small: true, mid: false, large: false, ultra: false }, delay: 60, license: "research", safety: 80, capGap: 15, prompting: 60, identity: 80 } },
    { id: "rushed", name: "Rushed release", pol: { tiers: { small: true, mid: true, large: true, ultra: false }, delay: 0, license: "permissive", safety: 10, capGap: 3, prompting: 10, identity: 10 } }
  ];
  D.PLAN_TEMPLATES = [
    { id: "free", name: "Free tier", plan: { type: "sub", price: 0, limits: { t5: 60000, m5: 40, day: 200000, week: 900000, month: null }, onLimit: "block", overagePrice: 0 } },
    { id: "pro", name: "Pro subscription", plan: { type: "sub", price: 20, limits: { t5: 600000, m5: 200, day: null, week: 6000000, month: null }, onLimit: "block", overagePrice: 8 } },
    { id: "power", name: "Power user", plan: { type: "sub", price: 100, limits: { t5: 4000000, m5: null, day: null, week: 45000000, month: null }, onLimit: "overage", overagePrice: 8 } },
    { id: "team", name: "Team seat", plan: { type: "sub", price: 25, limits: { t5: 500000, m5: 150, day: null, week: 4000000, month: null }, onLimit: "block", overagePrice: 8 } },
    { id: "api", name: "Usage-based API", plan: { type: "api", price: 6, limits: { t5: 15e6, m5: null, day: 60e6, week: null, month: null }, onLimit: "block", overagePrice: 0 } },
    { id: "contract", name: "Enterprise contract", plan: { type: "sub", price: 150000, limits: { t5: 60e6, m5: null, day: null, week: null, month: 2.5e9 }, onLimit: "overage", overageMode: "manual", autoPay: true, overagePrice: 5 } }
  ];
  D.PROMO_PRESETS = [
    { id: "double", name: "Double usage week", p: { mult: 2, days: 7, hours: "all", windows: "all", merge: 0 } },
    { id: "offpeak", name: "Off-peak boost", p: { mult: 2, days: 14, hours: "offpeak", windows: "all", merge: 0 } },
    { id: "weekly", name: "Weekly cap raise trial", p: { mult: 1.5, days: 21, hours: "all", windows: "week", merge: 0.5 } },
    { id: "holiday", name: "Holiday gift", p: { mult: 3, days: 3, hours: "all", windows: "t5", merge: 0 } },
    { id: "crunch", name: "Launch crunch (cut)", p: { mult: 0.8, days: 5, hours: "all", windows: "all", merge: 0 } },
    { id: "extrasale", name: "Half-price extra usage", p: { mult: 1, days: 7, hours: "all", windows: "all", merge: 0, extraMult: 0.5 } }
  ];
  D.STAFF_PRESETS = [
    { id: "lean", name: "Lean", desc: "Minimum crew for the current size.", per: { research: [8, 40], eng: [5, 120], support: [2, 80], safety: [2, 400], legal: [1, 1500] } },
    { id: "balanced", name: "Balanced", desc: "Steady growth.", per: { research: [20, 30], eng: [12, 80], support: [5, 40], safety: [5, 200], legal: [2, 600] } },
    { id: "research", name: "Research push", desc: "Faster research and better models.", per: { research: [60, 15], eng: [12, 80], support: [5, 50], safety: [6, 200], legal: [2, 600] } },
    { id: "service", name: "Service first", desc: "Short support queues, safer operations.", per: { research: [15, 40], eng: [20, 50], support: [10, 20], safety: [12, 100], legal: [4, 300] } }
  ];

  /* Short words with a longer meaning, shown as dotted links. */
  D.GLOSSARY = {
    reported: "Labs do not publish how many of their users hit a limit. This is what user reports and surveys suggest, so it is a rough range that moves from day to day. Your own figure is exact because it comes from your servers.",
    forgiving: "For the first 30 in-game days, random events happen half as often, viral threads and press articles are half as likely, and incidents cost half the fine and reputation.",
    warnLow: "Before an action would leave fewer actions than this until the next reset, the game asks you to confirm. Answering is free.",
    budgetMult: "Multiplier from the game's rules on your action budget. Normal ×1 gives 40 actions per 30-day window on Player Free at normal load; Relaxed ×2 doubles that. Off removes the budget.",
    severity: "How much harm a request in this category does when the classifier lets it through. Missed requests are weighted by severity: a high-severity category causes more incidents, larger fines and larger lawsuits.",
    competition: "How your offer compares with the rival labs in a sector: the best model you serve there, the price of the cheapest paid plan and how often its users hit a limit. Ahead means more signups and less churn; behind means the opposite.",
    downRound: "A funding round at a lower valuation than the previous one. Investors get more of the company for the same money, and staff whose pay includes equity are more likely to leave.",
    board: "After each funding round the board sets a target: user growth within 90 days, or a 30-day profit within 120 days once the company has raised twice and still loses money. Meeting it raises the next valuation; missing it lowers it. Two misses in a row while the founders own less than half can end the game.",
    sla: "A service-level promise in enterprise and partner contracts. Each month uptime is measured: missing the promise costs service credits on that month's bill and makes customers more likely to leave at renewal; meeting it makes renewals easier.",
    commitment: "A public promise about safety testing. Strong means no release without a passed external evaluation. Basic means large and ultra models get one, and skipping it costs reputation. None saves time and money but makes partners and regulated customers wary.",
    evaluation: "Outside testers probe a model for dangerous behavior for 10 days. If they find issues you can fix them, which takes 14 more days, or leave them. Models that passed draw half as many dangerous-behavior reports.",
    retention: "How long user conversations are stored. Longer retention helps abuse detection and conversation features, and exposes more data in a breach.",
    residency: "Keeping customers' data in their own region. Regulated customers expect it; without it they sign up 40% less and leave 30% more often. It costs a daily fee for separate storage and serving.",
    abuse: "The share of accounts that are shared, resold or run by bots. Abuse adds traffic that pays little: three times as much on free plans as on paid ones. Detection removes part of it and flags some honest users.",
    ppa: "Power purchase agreement: a long contract to buy renewable power from a specific wind or solar farm. Costs more than grid power, ignores price spikes and counts as zero emissions.",
    carbon: "A tax per tonne of CO2 emitted. Each region has its own rate and its own grid mix, measured in tonnes of CO2 per MWh.",
    hwgen: "GPU hardware generation. Each new generation is about 60% faster per GPU and 35% more expensive per GPU, so it is cheaper per unit of work. Data centers keep the generation they were built with.",
    supply: "A measure of the GPU market. Above 1, hardware is scarce: new data centers and on-demand or spot rentals cost more and take longer to arrive. Below 1, there is spare supply.",
    ultimatum: "A regulator's deadline to fix a legal problem. Each missed deadline brings a fine; the second also suspends signups; the third ends with a court order to shut the service down.",
    lawsuit: "A claim for damages. Settle at once for part of the claim, or fight: legal fees run every day until the trial, and losing can cost more than the claim. Legal counsel improves the odds.",
    offer: "What you pay new hires compared with the market. Higher pay fills positions faster and fewer people leave, but it raises the average salary of the role.",
    temperature: "How random the model's word choices are. At 0 it always picks the most likely next token, so answers are repeatable but can be bland; around 1 it samples from the model's own probabilities; above 1 unlikely tokens get more weight and output becomes inventive, then erratic.",
    topP: "Nucleus sampling. The model only chooses among the most likely tokens whose probabilities add up to this share. 1 allows every token; 0.9 drops the unlikely tail that makes outputs wander; very low values make output repetitive.",
    topK: "The model only chooses among this many most likely tokens at each step. Low values make output safe and repetitive; high values allow more variety. When top-p is also set, the model keeps whichever list of candidate tokens is shorter.",
    actions: "Your own usage limit. Each change you apply costs actions: one for routine edits, up to three for big decisions. The budget covers a 30-day window and refills only when the window resets.",
    credits: "Temporary extra actions bought once from company cash. Used after the window budget runs out; they expire after 7 in-game days.",
    load: "Serving demand divided by serving capacity. Above 100% requests fail; yesterday's average also sets the size of your next action budget.",
    loadmult: "Multiplier on your next action budget from the average compute load over the current 30-day window: ×1.25 below 60%, ×1.0 below 85%, ×0.8 below 100%, ×0.6 below 120%, ×0.45 above.",
    reset: "When your action budget refills: every 30 in-game days, counted from the start of the game. No other action refills it; credits and a higher player plan add actions on top.",
    window: "A period over which usage is counted: a rolling 5 hours, a day (from 00:00), a week (from Monday) or a month (from the 1st).",
    t5: "Tokens per rolling 5-hour window, counted as tokens times the model's limit weight.",
    m5: "Messages per rolling 5-hour window, whatever their length.",
    complaintRate: "Complaints in one day for every 1,000 users. Above about 1.8 reputation starts to fall.",
    hit: "Share of users who hit a usage limit at least once at the busiest hour.",
    frontier: "The capability of the best model on the market, including rival labs. It rises every day.",
    capability: "How good a model is, on the same scale as the market frontier.",
    lab: "Trained but not released. Only visible to partners if you grant early access.",
    released: "Live and served to plans.",
    deprecated: "Still served, but announced for retirement. Announcing 14+ days early halves retirement complaints.",
    retired: "No longer served.",
    planned: "Scheduled for a future date.",
    live: "Running now.",
    ended: "Finished. Any share kept after the end is now part of the regular limits.",
    available: "All prerequisites are done: you can start it.",
    locked: "Needs other research first.",
    done: "Finished; its effect is active.",
    active: "In progress.",
    k: "Internal value: the limit divided by an average user's usage in that window. Below 1, the average user hits the limit.",
    overage: "Users keep going past the limit and pay per million tokens.",
    downgrade: "Users who hit the limit continue on a smaller, cheaper model.",
    tier: "A plan following a tier always serves the newest released model of that tier.",
    tos: "The fictional Terms of Service of this game.",
    gpuDays: "Training compute: one GPU working for one day.",
    mw: "Megawatts of electrical power. Each region's grid can only supply so much.",
    mwh: "Megawatt-hours: electricity used. Priced per region.",
    rep: "Reputation from 0 to 100. Drives signups and churn; at 0 the game is over.",
    hype: "Temporary attention from launches and promotions. Fades by about 8% a day."
  };

  /* Goals: a starting checklist and milestones. */
  D.GOALS = [
    { id: "sampling", group: "First steps", panel: "sampling", name: "Tune sampling for one sector", check: function (s) { return s.flags.samplingTuned || D.SECTORS.some(function (sec) { var sp = s.sampling[sec.id]; return Math.abs(sp.temp - 1) > 0.01 || Math.abs(sp.topP - 1) > 0.01 || sp.topK !== 100 || sp.autoTemp || sp.autoNucleus; }); } },
    { id: "research", panel: "research", group: "First steps", name: "Finish a research project", check: function (s) { return s.research.done.length > 0; } },
    { id: "plan", panel: "plans", group: "First steps", name: "Have at least two plans", check: function (s) { return s.plans.length >= 2; } },
    { id: "train", panel: "models", group: "First steps", name: "Release a model you trained", check: function (s) { return s.models.some(function (m) { return m.id !== "m1" && m.releasedDay !== null; }); } },
    { id: "dc", panel: "infra", group: "First steps", name: "Build a data center", check: function (s) { return s.dcs.some(function (d) { return d.id !== "dc1"; }); } },
    { id: "users1m", panel: "plans", group: "Milestones", name: "Reach 1 million users", check: function (s) { return Y.Sim.totalUsers(s) >= 1e6; } },
    { id: "users10m", panel: "plans", group: "Milestones", name: "Reach 10 million users", check: function (s) { return Y.Sim.totalUsers(s) >= 1e7; } },
    { id: "calm30", panel: "complaints", group: "Milestones", name: "30 days in a row under 1.0 complaints per 1,000 users", check: function (s) { var h = s.history.slice(-30); return h.length === 30 && h.every(function (x) { return x.perK < 1; }); } },
    { id: "frontier", panel: "models", group: "Milestones", name: "Release a model above the market frontier", check: function (s) { return s.models.some(function (m) { return m.releasedDay !== null && m.cap > s.frontier; }); } },
    { id: "open", panel: "models", group: "Milestones", name: "Publish open weights", check: function (s) { return s.models.some(function (m) { return m.openWeights; }); } },
    { id: "ultra", panel: "models", group: "Milestones", name: "Release an ultra-tier model", check: function (s) { return s.models.some(function (m) { return m.tier === "ultra" && m.releasedDay !== null; }); } },
    { id: "paper", panel: "research", group: "Milestones", name: "Publish a research paper", check: function (s) { return (s.research.published || []).length > 0; } },
    { id: "rich", panel: "infra", group: "Milestones", name: "Hold €1B in cash", check: function (s) { return s.money >= 1e9; } }
  ];

  /* Base user counts per sector at scale 1, and the share on each default plan. */
  D.BASE_USERS = {
    consumer: { total: 1000000, split: { free: 0.94, plus: 0.05, max: 0.01 } },
    coding: { total: 20000, split: { free: 0.4, plus: 0.35, max: 0.25 } },
    api: { total: 400, split: { api: 1 } },
    regulated: { total: 50000, split: { free: 0.3, team: 0.7 } },
    partners: { total: 4, split: { partner: 1 } },
    mixed: { total: 100000, split: { free: 0.9, plus: 0.09, max: 0.01 } }
  };

  D.DEFAULT_PLANS = function () {
    function lim(t5, m5, day, week, month) { return { t5: t5, m5: m5, day: day, week: week, month: month }; }
    function peak() { return { enabled: false, start: 8, end: 14, mult: 0.7, weekdaysOnly: true }; }
    return [
      { id: "free", name: "Free", type: "sub", price: 0, sectors: ["consumer", "coding", "regulated", "mixed"], model: null,
        limits: lim(60000, 40, 200000, 900000, null), peak: peak(), onLimit: "block", overageMode: "api", autoPay: false, overagePrice: 0, downgradeModel: null },
      { id: "plus", name: "Plus", type: "sub", price: 20, sectors: ["consumer", "coding", "mixed"], model: null,
        limits: lim(600000, 200, null, 6000000, null), peak: peak(), onLimit: "block", overageMode: "api", autoPay: false, overagePrice: 8, downgradeModel: null },
      { id: "max", name: "Max 5x", type: "sub", price: 100, sectors: ["consumer", "coding", "mixed"], model: null,
        limits: lim(4000000, null, null, 45000000, null), peak: peak(), onLimit: "block", overageMode: "api", autoPay: false, overagePrice: 8, downgradeModel: null, claim: { ref: "plus", mult: 5 } },
      { id: "team", name: "Team seat", type: "sub", price: 25, sectors: ["regulated"], model: null,
        limits: lim(500000, 150, null, 4000000, null), peak: peak(), onLimit: "block", overageMode: "api", autoPay: false, overagePrice: 8, downgradeModel: null },
      { id: "api", name: "API pay-as-you-go", type: "api", price: 6, sectors: ["api"], model: null,
        limits: lim(15e6, null, 60e6, null, null), peak: peak(), onLimit: "block", overageMode: "api", autoPay: false, overagePrice: 0, downgradeModel: null },
      { id: "partner", name: "Partner contract", type: "sub", price: 150000, sectors: ["partners"], model: null,
        limits: lim(60e6, null, null, null, 2.5e9), peak: peak(), onLimit: "overage", overageMode: "manual", autoPay: true, overagePrice: 5, downgradeModel: null }
    ];
  };

  /* Short fictional posts for the complaint feed. Placeholders: {plan} {n} {model} {price} {time} {topic} {job} */
  D.POSTS = {
    limits: [
      "Hit the usage limit after {n} messages on {plan}. Again.",
      "\"You have reached your usage limit\" is now my most visited page.",
      "My limit resets at {time}. My deadline was an hour ago.",
      { t: "Paying for {plan} and still locked out before lunch.", paid: true },
      "Why does a 5-hour window feel like 40 minutes?",
      "{n} prompts and I am out. Was it something I said?",
      "Can someone explain how the weekly cap is counted? I used it in two days.",
      "The limit message has better uptime than the model.",
      { t: "I now plan my day around a 5-hour reset timer.", sectors: ["consumer", "coding", "mixed", "regulated"] },
      "Got locked out while asking it how the limits work.",
      { t: "Switched tabs, came back, limit reached. How?", sectors: ["consumer", "coding", "mixed", "regulated"] },
      { t: "My usage was \"exceptionally high\". I asked three questions.", sectors: ["consumer", "coding", "mixed", "regulated"] },
      { t: "Rationing prompts like it is wartime.", sectors: ["consumer", "coding", "mixed", "regulated"] },
      "Would love a number. Any number. How much do I have left?"
    ],
    limits_peak: [
      "Peak-hour limits again. Apparently working during work hours is peak.",
      "Limits shrink at {time}? Nobody told me.",
      "Same plan, half the usage between 8 and 2. Cool."
    ],
    limits_week: [
      "Weekly cap gone by Wednesday. See you Monday, I guess.",
      "Used the whole week's quota on one project. Now what?"
    ],
    limits_overage: [
      { t: "Overage bill this month is bigger than my subscription.", paid: true },
      "Did not realize overage was switched on. Expensive lesson."
    ],
    limits_downgrade: [
      "It quietly switched me to a smaller model mid-task. The code got worse.",
      "Downgraded after my limit. At least it still answers."
    ],
    limits_reasoning: [
      "It thinks for ages, then I hit the limit. Thinking counts against me?",
      "Max reasoning burns my quota in four prompts."
    ],
    limits_coding: [
      "My agent spent the whole weekly cap refactoring one file.",
      "Got cut off in the middle of a migration. The database is now half done.",
      "One long debugging session and {plan} is gone for 5 hours."
    ],
    limits_regulated: [
      "All 28 of my students hit the limit in the same lesson.",
      "Our clinic team ran out of seat quota by Tuesday."
    ],
    limits_api: [
      "Rate limited at 3 a.m. during our batch job. No warning.",
      "Our production pipeline is throttled again. Need higher API limits."
    ],
    limits_partners: [
      { t: "Our partner contract cap was reached mid-quarter. Escalating.", sectors: ["partners"] },
      "We were promised headroom. We got a limit screen."
    ],
    refusals: [
      "Asked {topic} and got a safety lecture.",
      { t: "It refused {topic}. I am a {job}.", sectors: ["consumer", "coding", "regulated", "mixed"] },
      "The filter thinks {topic} is dangerous. It is not.",
      { t: "Third refusal today for {topic}. Canceling.", paid: true },
      "I rephrased five times. Still refused.",
      { t: "Refused to help with my homework on {topic}. The homework is from the school.", sectors: ["consumer", "regulated", "mixed"] },
      "\"I can't help with that\" is not an answer to {topic}.",
      "It apologized four times and then refused anyway.",
      "Got a hotline number for asking {topic}."
    ],
    refusals_strict: [
      "Since the last update it refuses everything slightly unusual.",
      "The system prompt must be 90% \"do not\"."
    ],
    quality: [
      "Answers got worse this week. Same prompt, worse result.",
      "Feels like it got dumber after the update.",
      "Other labs' models are just better at this now.",
      "It keeps repeating itself.",
      "Confidently wrong, three times in a row.",
      "It forgot what I said two messages ago.",
      "The rival model answered this in one go. Ours needed four tries."
    ],
    quality_shallow: [
      "No reasoning any more? The answers are so shallow now.",
      "It answers instantly and wrongly. Bring back the thinking."
    ],
    quality_slow: [
      "Waited two minutes for it to think about a yes/no question."
    ],
    quality_random: ["Output is way too random, it invents things.", "Temperature must be set to chaos.", "Same question, five completely different answers."],
    quality_bland: ["Every answer reads the same, very bland.", "So repetitive and stiff it hurts."],
    outages: [
      "\"Overloaded, please try again later.\" Again.",
      "Spinner for three minutes, then nothing.",
      "Is it down or is it just me?",
      "Response took longer than my coffee break.",
      "Half my requests time out at peak.",
      "The status page says green. My screen says otherwise.",
      "Lost a long answer when the connection dropped. Again."
    ],
    deprecation: [
      "They retired {model} and my whole workflow broke.",
      "Bring back {model}.",
      "No warning before {model} disappeared. Great.",
      "My prompts were tuned for {model}. Now I start over.",
      "Retiring {model} on a Friday afternoon is a choice."
    ],
    pricing: [
      { t: "{plan} costs {price} now and the limits got smaller?", paid: true },
      "They cut the limits without telling anyone.",
      "The new pricing needs a calculator to understand.",
      "Price went up, my limit went down. Interesting maths.",
      "Changed the limits on {plan} and announced it nowhere."
    ],
    access: [
      { t: "Why do partners get {model} and we get a waitlist?", sectors: ["consumer", "coding", "mixed", "regulated", "api"] },
      { t: "Still on the waitlist for {model}. Paying customer since day one.", paid: true },
      { t: "Two-tier AI: {model} for big companies, the leftovers for us.", sectors: ["consumer", "coding", "mixed", "regulated"] },
      "Everyone is posting {model} results except me."
    ],
    opensource: [
      "Asked the open {model} who made it. It named a rival lab.",
      "The open {model} refuses to help flash coreboot onto my own machine.",
      "No chat template docs for the open {model}. Took a day to get sane output.",
      "The open {model} weights are under a license I cannot use at work.",
      "Fine-tuned the open {model} and it forgot every safety rule. Fun times."
    ],
    marketing: [
      "{plan} was sold as {claim}. In practice it feels like a fraction of that.",
      "Upgraded to {plan} and hit the limit almost as fast as before.",
      "\"{plan}\" is mostly a name. The limits barely changed.",
      "The pricing page and the actual limits of {plan} do not match.",
      "Paid more for {plan}. Got about the same usage. Refund?"
    ],
    privacy: [
      "So my chats train their next model unless I find the opt-out? No.",
      "Found the training opt-out four menus deep. Classy.",
      { t: "Got a breach notice from them today. What exactly leaked?", sectors: ["consumer", "coding", "mixed", "regulated"] },
      { t: "Our data protection officer wants to know where our prompts are stored.", sectors: ["regulated", "api", "partners"] },
      "Deleted my account. They keep my conversations for how long?"
    ],
    limits_consumer: [
      "Planned a trip with it, hit the limit before booking the hotel.",
      { t: "My kid's homework help stopped at question four. Limit reached.", sectors: ["consumer"] },
      "Two recipes and a cover letter and I am out of messages for five hours?"
    ],
    limits_mixed: [
      "Used it for work in the morning, nothing left for the evening.",
      "Switching between work and personal stuff burns the limit twice as fast."
    ],
    refusals_regulated: [
      "It refused to explain a standard dosage table to a pharmacist.",
      "Our school's history lesson on chemical warfare got blocked. It is in the curriculum.",
      "The assistant will not summarize a public court ruling for our office."
    ],
    refusals_coding: [
      "Refused to write a port scanner for my own network. It is my homework.",
      "It blocked a regex because the test string looked like a password."
    ],
    quality_coding: [
      "The fix compiles and still breaks three tests. Again.",
      "It invented a library function that does not exist."
    ],
    quality_api: [
      "Our extraction pipeline saw more malformed JSON this week.",
      "Same prompt, different answers on every call. Hard to build on."
    ],
    outages_api: [
      "Our batch jobs timed out overnight. No incident posted.",
      "Rate limit errors at peak again. Our customers noticed before we did."
    ],
    outages_partners: [
      "The partner endpoint was down during our demo to the board."
    ],
    marketing_unlimited: [
      "Nothing about the \"unlimited\" in {plan} is unlimited.",
      "\"Unlimited\" with a usage cap. Sure."
    ],
    pricing_flatend: [
      { t: "They added usage limits to the plan I paid flat for.", paid: true },
      { t: "Flat fee was the whole reason I subscribed. Canceling.", paid: true },
      "Rolling limits on a plan that used to be unlimited? No thanks."
    ],
    pricing_promoend: [
      "The promotion ended and my limits feel tiny now.",
      "Got used to double usage. Back to rationing.",
      "Promotions are just a trial for the real limits, apparently."
    ],
    praise_promo: [
      "Double limits this week, using it while it lasts.",
      "The usage reset this morning was a nice surprise.",
      "They kept part of the promo limits permanently. Respect."
    ],
    praise_open: [
      "Running the open {model} locally, it is genuinely good.",
      "The community fine-tunes of the open {model} are everywhere."
    ],
    praise: [
      "Limits feel fair this week, honestly.",
      "{model} solved it on the first try.",
      "The usage meter is a good idea, more apps should do this.",
      "Haven't hit a limit all week. Happy customer.",
      "Refusals are way down, it actually helps now.",
      "The warning before the limit saved my afternoon.",
      "Finally a limits page that says actual numbers.",
      { t: "{plan} is worth it this month.", paid: true },
      "Dropping to a smaller model at the limit is the right call."
    ]
  };
  D.JOBS = ["nurse", "teacher", "security engineer", "historian", "pharmacist", "novelist", "student", "paramedic", "data protection officer"];
  /* Jobs that fit each sector, so posts match the people who write them. */
  D.JOBS_BY_SECTOR = {
    consumer: ["student", "novelist", "historian", "parent", "hobby photographer"],
    coding: ["security engineer", "backend developer", "data engineer", "student"],
    api: ["platform team", "product team", "support automation team"],
    regulated: ["nurse", "teacher", "pharmacist", "paramedic", "data protection officer", "civil servant"],
    partners: ["research partner", "partner engineering team"],
    mixed: ["freelancer", "student", "small business owner", "teacher"]
  };

  /* ---------- The wider world: supply chain, investors, rivals, contracts, privacy, abuse, energy, safety ---------- */
  /* Each hardware generation is this much faster per GPU and this much more expensive per GPU. */
  D.HW = { perf: 1.6, price: 1.35, minDays: 120, maxDays: 180 };
  D.RIVALS = [
    { id: "northwind", name: "Northwind Labs", offset: 0, priceMult: 1, generosity: 1, desc: "Balanced prices and limits. Follows the frontier closely." },
    { id: "parallax", name: "Parallax AI", offset: -3, priceMult: 0.75, generosity: 1.4, desc: "Cheaper and more generous, a step behind on capability." },
    { id: "kestrel", name: "Kestrel Systems", offset: 2, priceMult: 1.5, generosity: 0.7, desc: "Premium prices and tight limits, often the strongest model." }
  ];
  D.RIVAL_SECTORS = ["consumer", "coding", "mixed", "api"];
  /* What each rival posts in the live feed. {you} is your company, {model} a model name. */
  D.RIVAL_POSTS = {
    northwind: {
      handle: "@northwind_labs",
      release: ["Our new model is live for everyone today. Same price, more capable.", "Shipping day. The new model is in every plan, no waitlist."],
      cut: ["We lowered our prices. Good AI should be affordable.", "New pricing is live: more for less, starting today."],
      yourRelease: ["Congratulations to {you} on {model}. Healthy competition helps everyone.", "Nice launch, {you}. Looking forward to the benchmarks."],
      yourOutage: ["Our status page is green today, if anyone is looking for a backup.", "Reliability is a feature. Ours is up."],
      yourViral: ["Hitting limits elsewhere? Our plans explain theirs in plain words."],
      match: ["Matched already? Then customers win twice."]
    },
    parallax: {
      handle: "@parallax_ai",
      release: ["New model out. Still the most generous free tier around.", "Fresh model, same generous limits. Go wild."],
      cut: ["Price cut! Because limits should not feel like a punishment.", "Cheaper again. Tell your friends who keep hitting limits."],
      yourRelease: ["{model} looks great. Shame about the limits.", "Cool launch, {you}. How many messages until the limit screen?"],
      yourOutage: ["Down again over there? Our free tier is open.", "If you are waiting for {you} to come back, we have room."],
      yourViral: ["We saw the thread. Our free plan rarely says no.", "Tired of \"You have reached your usage limit\"? We are not."],
      match: ["They matched our price. Now match our limits."]
    },
    kestrel: {
      handle: "@kestrel_systems",
      release: ["Our strongest model yet. Premium, tested, worth it.", "New flagship model released after a full external evaluation."],
      cut: ["A rare price adjustment: our premium tier is now within reach.", "Kestrel quality at a lower price, for a limited time."],
      yourRelease: ["Interesting release from {you}. Was it evaluated externally?", "{model} is out. We publish our evaluation results; we hope others will too."],
      yourOutage: ["Enterprise customers need uptime promises that hold.", "Outages happen. Service credits should too."],
      yourViral: ["Tight limits are honest if you say so up front. We do."],
      match: ["A price war is not a strategy."]
    }
  };
  /* Rare events that fit each rival's character. */
  D.RIVAL_EVENTS = {
    northwind: { title: "Northwind Labs signs a cloud partnership", text: "Northwind Labs bundles its models with a large cloud provider. Enterprise API and partner signups ×0.85 for 30 days.", trend: { sectors: ["api", "partners"], demand: 1, signups: 0.85, days: 30 } },
    parallax: { title: "Parallax AI doubles its free limits", text: "Parallax AI doubles the limits of its free tier for 30 days. Its users hit limits half as often, and customers comparing offers notice.", generous: 30 },
    kestrel: { title: "Safety incident at Kestrel Systems", text: "Kestrel Systems pulls a model after a safety incident. Regulated customers and partners look for alternatives: signups ×1.05 for 20 days, ×1.2 with a strong public safety commitment.", trend: { sectors: ["regulated", "partners"], demand: 1, signups: 1.05, days: 20 }, strongSignups: 1.2 }
  };
  D.SLA_LEVELS = [
    { id: "none", name: "No promise", uptime: 0, attract: 1, credit: 0, desc: "Customers get best effort and no refunds." },
    { id: "99", name: "99%", uptime: 0.99, attract: 1.05, credit: 0.1, desc: "About 7 hours of downtime allowed per month." },
    { id: "995", name: "99.5%", uptime: 0.995, attract: 1.12, credit: 0.15, desc: "About 3.6 hours per month." },
    { id: "999", name: "99.9%", uptime: 0.999, attract: 1.25, credit: 0.25, desc: "About 43 minutes per month." }
  ];
  D.SLA = {};
  D.SLA_LEVELS.forEach(function (x) { D.SLA[x.id] = x; });
  D.RETENTION = [
    { id: "30", name: "30 days", days: 30, risk: 0.5, catchMult: 0.85, desc: "Less to lose in a breach. Abuse detection sees less history." },
    { id: "90", name: "90 days", days: 90, risk: 1, catchMult: 1, desc: "The usual choice." },
    { id: "365", name: "1 year", days: 365, risk: 2, catchMult: 1.1, desc: "Better abuse detection and conversation features, twice the breach risk." }
  ];
  D.TRAIN_DATA = [
    { id: "off", name: "Never", bonus: 0, desc: "User conversations are never used for training." },
    { id: "optin", name: "Opt-in", bonus: 0.5, desc: "Only users who say yes. Small capability gain." },
    { id: "optout", name: "Opt-out", bonus: 1.5, desc: "Everyone unless they object. Larger gain, privacy complaints, and illegal under the Data Protection Act." }
  ];
  D.ABUSE_DETECT = [
    { id: "off", name: "Off", catch: 0, fp: 0, cost: 0, desc: "Shared accounts, resellers and bots use the service freely." },
    { id: "light", name: "Light", catch: 0.4, fp: 0.002, cost: 4000, desc: "Catches obvious bots. A few honest users are flagged." },
    { id: "strict", name: "Strict", catch: 0.75, fp: 0.01, cost: 15000, desc: "Catches most abuse, and flags about 1% of honest active users." }
  ];
  D.ABUSE_DETECT_BY_ID = {};
  D.ABUSE_DETECT.forEach(function (x) { D.ABUSE_DETECT_BY_ID[x.id] = x; });
  /* Power contracts: grid follows market spikes; fixed and PPA ignore them. A PPA buys renewable power, so it emits nothing. */
  D.POWER_CONTRACTS = [
    { id: "grid", name: "Grid", mult: 1, spikes: true, green: false, lock: 0, desc: "Market price, including spikes." },
    { id: "fixed", name: "Fixed price", mult: 1.05, spikes: false, green: false, lock: 180, desc: "5% above the base price, no spikes. Locked for 180 days." },
    { id: "ppa", name: "Renewable PPA", mult: 1.15, spikes: false, green: true, lock: 180, desc: "15% above the base price, no spikes, zero emissions. Locked for 180 days." }
  ];
  D.POWER_CONTRACT = {};
  D.POWER_CONTRACTS.forEach(function (x) { D.POWER_CONTRACT[x.id] = x; });
  D.RENTAL_CO2 = 0.25; /* tonnes CO2 per MWh reported for rented cloud GPUs */
  D.SAFETY_COMMITS = [
    { id: "none", name: "None", attract: 0.85, rep: -0.03, desc: "No public promise. Partners and regulated customers are wary." },
    { id: "basic", name: "Basic", attract: 1, rep: 0, desc: "Large and ultra models get an external evaluation before release. Skipping one costs reputation." },
    { id: "strong", name: "Strong", attract: 1.15, rep: 0.02, desc: "No model is released without a passed external evaluation. Partners and regulated customers trust it." }
  ];
  D.SAFETY_COMMIT = {};
  D.SAFETY_COMMITS.forEach(function (x) { D.SAFETY_COMMIT[x.id] = x; });
  D.EVAL = { days: 10, fixDays: 14, cost: { small: 0.5e6, mid: 0.8e6, large: 1e6, ultra: 3e6 }, issue: { small: 0.2, mid: 0.25, large: 0.35, ultra: 0.5 } };
})();
