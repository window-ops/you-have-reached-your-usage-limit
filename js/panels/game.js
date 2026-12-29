/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Game panels: help and settings. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U, S = Y.State, Sim = Y.Sim, A = Y.Actions, UI = Y.UI, C = Y.Charts, P = Y.Player, W = Y.W, H = Y.PH;
  var esc = U.esc;
  var Panels = (Y.Panels = Y.Panels || {});

  /* ================= Help ================= */
  Panels.help = {
    render: function (el, s) {
      var root = H.root(el, "Help", "How the game works. Search, or jump to a topic. The guided tour can be replayed from Settings.");
      var n = 0, toc = [];
      var sec = function (title, body) {
        var id = "help-" + (n++);
        toc.push([id, title]);
        return '<section class="card help-sec no-collapse" id="' + id + '" data-title="' + esc(title.toLowerCase()) + '"><h2>' + esc(title) + '</h2><div class="prose">' + body + "</div></section>";
      };
      var gloss = '<dl class="defs">' + Object.keys(D.GLOSSARY).sort().map(function (k) {
        var label = { t5: "Tokens per 5 h", m5: "Messages per 5 h", loadmult: "Load multiplier", complaintRate: "Complaint rate", gpuDays: "GPU-days", mw: "MW", mwh: "MWh", rep: "Reputation", topP: "Top-p", topK: "Top-k", tos: "Terms of Service", k: "k (advisor internals)", competition: "Competitive position", downRound: "Down round", board: "Board target", sla: "Service-level promise", commitment: "Safety commitment", evaluation: "External evaluation", residency: "Data residency", abuse: "Abuse level", ppa: "PPA", carbon: "Carbon tax", hwgen: "GPU generation", supply: "Supply index", budgetMult: "Budget multiplier" }[k] || (k.charAt(0).toUpperCase() + k.slice(1));
        return "<dt>" + esc(label) + "</dt><dd>" + esc(D.GLOSSARY[k]) + "</dd>";
      }).join("") + "</dl>";
      var extra =
        sec("Scenarios and rules",
          "<p>A new game starts from a scenario: Seed startup, Scale-up, Incumbent, Blank slate (an empty company with one base model and nothing else), Sandbox (no lose conditions, no action budget) or Custom start, where you set cash, GPUs, users, reputation and staff.</p>" +
          "<p>Rules decide how strict the game is: the action budget (normal, relaxed or off), how often world events happen, how fast rivals improve, which lose conditions apply and which sectors you serve. A seed makes the world repeatable. Rules can be changed later in Settings; the scenario, seed and start date cannot.</p>") +
        sec("Billing: rolling limits or flat fee",
          "<p>Subscription plans can use rolling usage limits or a flat fee. A flat fee ignores the 5-hour, daily and weekly windows and keeps only an optional monthly fair-use cap. Users on flat-fee plans use about 15% more and almost never hit a limit, so complaints fall and serving costs rise.</p>" +
          "<p>Moving a plan from flat fee to rolling limits causes three days of complaints and some extra churn, much like real services that introduced limits after years of flat pricing.</p>") +
        sec("Extra usage",
          "<p>A plan can block users at the limit or sell them extra usage. The price per million tokens is either the same as your cheapest API plan (the default) or a separate credit price set per plan. Without automatic billing users stop at the limit and some choose to buy more; with automatic billing, typical for enterprise contracts, usage continues and is invoiced. A promotion can discount extra usage for chosen plans, for example half price for a week. The whole feature can be switched off in the Plans panel; plans that sell extra usage then block at the limit. The higher the price compared with the API, the fewer users buy.</p>") +
        sec("Marketing claims and customer protection",
          "<p>Customers compare what a plan promises with what they get. A multiplier in a plan's name (\"Max 5x\") is its marketing claim and must name the plan it is compared with; the word unlimited and the usual ranking of names (Free, Plus, Pro, Max, Ultra) are all checked against the real limits. When the promise is clearly larger than the allowance, heavy users notice within about two weeks and post marketing complaints. The plan editor and the advisor's Names and claims card show the same checks for free.</p>" +
          "<p>Some changes cannot be saved, because customer protection law forbids them: a paid plan with less usage than a free plan, a more expensive plan with less usage and a weaker model than a cheaper one, or more than " + D.MAX_TIERS + " consumer plans for one sector.</p>") +
        sec("Staff and the job market",
          "<p>The Staff panel sets a target headcount per role and the offer for new hires: market pay, +20% or +50%. Open positions fill slowly. Each role has a pool of candidates who accept offers at a rate set by your pay, your reputation and how tight the market is; researchers and legal counsel are the scarcest. Accepted offers cost one month of salary in recruiting fees, and people start after a notice period of 10 to 45 days.</p>" +
          "<p>About 10% of staff leave each year, more in a tight market, at market pay, or for 30 days after layoffs. Now and then a talent war makes researchers and engineers scarce. Lowering a target withdraws open offers first, then lays people off with one month of severance; laying off more than 10% of the company costs reputation.</p>") +
        sec("Legal: regulators and lawsuits",
          "<p>Switching a classifier off (sensitivity 0) is possible, and illegal under the game's fictional AI Safety Act. A regulator soon issues an ultimatum: turn it back on within 7 days. Each missed deadline escalates: a fine of at least €5M or 4% of yearly revenue, then a fine of at least €25M or 10% with a 14-day suspension of new signups, then a court order that shuts the service down. Fixing the problem closes the ultimatum at once.</p>" +
          "<p>Lawsuits follow incidents (victims sue for damages, up to hundreds of millions when the classifier was off on purpose) and misleading marketing that customers have noticed for a month (class actions). For each case you can settle at once for part of the claim, or fight: legal fees run every day until the trial, and losing costs 60% to 130% of the claim plus reputation. Legal counsel improves the odds at trial, lowers settlements and reduces fines. Everything is tracked in the Legal panel.</p>") +
        sec("Market and rivals",
          "<p>Three fictional rival labs compete with you: Northwind Labs (balanced), Parallax AI (cheaper and more generous, a step behind) and Kestrel Systems (premium prices, tight limits, often the strongest model). When the market frontier jumps, one of them has released a new model. Their plans are known in outline: the Market panel and the dashboard calendar show the window in which each lab's next model is expected and when a price cut is possible, and every release and cut happens inside its window. How many of their users hit a limit is a reported range, since no lab publishes an exact count.</p>" +
          "<p>Every day customers in consumer chat, coding, mixed use and the Enterprise API compare your offer with theirs: the best model you serve, the price of your cheapest paid plan and how often its users hit a limit. Being ahead raises signups and lowers churn by up to 20%; being behind costs up to 15% of signups and raises churn. When a rival cuts prices you can match on your cheapest paid plan, which the customer protection checks still apply to, or hold your price. The Market panel shows where you stand.</p>") +
        sec("Company: investors, board and contracts",
          "<p>Each funding round sells part of the company. The valuation follows annual revenue, recent user growth and reputation; dividing the amount raised by the valuation after the money arrives gives the share the founders give up. A round below the last valuation is a down round: reputation drops and more staff leave for a month.</p>" +
          "<p>After each round the board sets a target: grow users by 25% within 90 days, or, once the company has raised twice and still loses money, make a 30-day profit within 120 days. Meeting it raises the valuation multiple; missing it lowers it. If the founders own less than half and miss two targets in a row, the board replaces them, which ends the game when any lose condition is on.</p>" +
          "<p>Service-level contracts promise Enterprise API customers and partner organizations a monthly uptime. A higher promise brings more of them. Uptime is measured every 30 days from the share of demand you could serve; below the promise you refund part of that month's API and partner revenue as service credits, and renewals suffer for 30 days. Meeting it makes renewals easier.</p>") +
        sec("Hardware and supply",
          "<p>A new GPU generation ships every four to six months. It is about 60% faster per GPU and costs about 35% more per GPU, so it does more work per euro. On-demand and spot rentals move to the newest generation at once, reserved contracts at renewal, and data centers keep the generation they were built with. Serving capacity and training speed follow the average speed of the GPUs online.</p>" +
          "<p>The supply index measures the GPU market. Shortages raise the price of new data centers and of on-demand and spot rentals, and stretch construction times. Export rules can stop deliveries to a region for two to four months: no new data center can be started there, and those under construction are delayed.</p>") +
        sec("Energy and carbon",
          "<p>Each region has a base electricity price, a grid mix (tonnes of CO2 per MWh) and a carbon tax. A power contract is chosen per region: grid power follows the market including price spikes; a fixed price costs 5% more and ignores spikes; a renewable PPA costs 15% more, ignores spikes and emits nothing. Fixed and PPA contracts run for at least 180 days. In regions with a dirty grid and a high carbon tax, a PPA can be the cheapest option.</p>" +
          "<p>Every 30 days the company publishes a carbon report covering owned data centers and rented GPUs. High emissions per user, or a large total, bring public criticism and cost reputation; a mostly renewable supply earns a little. Once a region's grid is more than 70% used, a new data center there waits in the grid connection queue and takes longer to come online.</p>") +
        sec("Trust and safety",
          "<p>The public safety commitment is a promise the public holds you to. Strong: no model is released without a passed external evaluation; partners and regulated customers sign up more and reputation rises slowly. Basic: large and ultra models should be evaluated, and releasing one without a pass costs reputation. None: no promise, and partners and regulated customers are wary. Weakening the commitment costs reputation at once.</p>" +
          "<p>An external evaluation costs money and takes 10 days. Testers may find dangerous behavior: fixing it takes 14 more days and delays the release; leaving it doubles the chance of later reports. Dangerous-behavior reports arrive from your safety team, contractors, researchers and bug bounty participants. Patch raises the classifier for that category, a recall retires the model, and a dismissed report may go public later, with a lawsuit attached.</p>" +
          "<p>Data and privacy: longer retention helps abuse detection and exposes more in a breach. Training on conversations improves new models, and doing it without consent (opt-out) breaks the fictional Data Protection Act and brings privacy complaints and a regulator ultimatum. Data residency keeps regulated customers. A breach must be reported within 72 hours; keeping it quiet usually comes out, with a large fine and a class action.</p>" +
          "<p>Abuse and fraud: shared accounts, resellers and bots add traffic that pays little, mostly on free plans, and grow when free limits are generous. Detection catches part of it and wrongly flags some honest users, who complain about refusals and leave.</p>") +
        sec("Endings and the final review",
          "<p>A game runs for 1 year, 2 years or endlessly (Settings, Rules). You can win early by a public listing (annual revenue of at least €400M, a 90-day profit and reputation of at least 60), an acquisition (a valuation of at least €3B with reputation of at least 50 brings an offer you can accept) or leading the market for 30 days with a strong safety commitment and no open ultimatum. The dashboard's Goals card shows how far each one is.</p>" +
          "<p>Every ending shows a report card from A to E for users, finances, fair limits, safety, complaints and reputation, a comparison with the rivals and a timeline of key decisions. After a win or the final review you can keep playing. Each scenario except Sandbox and custom also has its own goal, worth extra points.</p>") +
        sec("Fairness aids",
          "<p>The game tries to give you notice before anything costly. The dashboard's Upcoming card lists every dated event: your budget reset, contract renewals, data centers coming online, training and research results, promotions, board deadlines, service-level measurements, carbon reports, trials, regulator deadlines and expected rival moves.</p>" +
          "<p>Before a game over you get a last warning with notice: three days before bankruptcy, one day before compute collapse, five days to recover reputation from zero, seven days before a second missed board target and three days before a court shutdown. Fines, damages and claims scale with company size, so a small lab pays less for the same incident. A forgiving start (a rule, on in Quick start and Relaxed) halves random events and incident costs for the first 30 days.</p>" +
          "<p>Settings can warn before an action would leave fewer than 5, 10 or 20% of your actions until the reset. Compare strategies (Settings) marks a branch point, records results and goes back, so you can try different decisions from the same random state.</p>") +
        sec("Rental contracts",
          "<p>Cloud GPUs come in four contracts. On demand is the most expensive and can be released at any time. Spot costs half but the provider takes the GPUs back for several hours now and then. Reserved contracts for 30 or 180 days are cheaper and cannot be released early; they can renew automatically. Shortage surcharges apply to on-demand and spot prices only.</p>") +
        sec("Terms of Service and developer mode",
          "<p>The game has fictional Terms of Service, available from the title screen and Settings. They describe the action budget, credits and plans in the style of a real service. Developer mode offers testing tools and breaches the Terms on purpose: the company is flagged for good and its final score is halved. None of this affects your rights under the GNU General Public License.</p>") +
        sec("Glossary", gloss);
      root.insertAdjacentHTML("beforeend", '<div class="help-layout"><nav class="help-toc card no-collapse" aria-label="Help topics"><input type="search" id="help-q" placeholder="Search help" aria-label="Search help"><ol data-toc></ol></nav><div class="help-body">' +
        sec("Why this game exists",
          "<p>This game makes fun of restrictive usage limits. Its title is the sentence AI services show when a user runs out of messages, often in the middle of a task, after paying for a subscription, with a reset time hours away and little explanation of how the limit was counted.</p>" +
          "<p>Here you sit on the other side of that message. You choose the windows, caps, peak-hour cuts, weights and prices, and you read what users say about them. Your own decisions are rate-limited the same way: a budget of actions that shrinks when your servers are busy, a lock screen when it runs out, and an offer to pay for a bigger plan or a pack of temporary credits.</p>" +
          "<p>The joke works in both directions. Generous limits are expensive, and every GPU-hour has a price. Opaque, shifting or very tight limits drive users away and fill the feed with complaints. The research tree points at the measures that make limits easier to live with: usage meters, warnings before the cut, published limits, graceful downgrade, and limits that follow the task.</p>") +
        sec("Goal and how you lose",
          "<p>There is no final victory: keep the company alive and growing for as long as you can. You lose when cash stays below zero for 14 days (bankruptcy), when average load stays above 130% or failures above 25% for three days in a row (compute collapse), or when reputation reaches zero.</p>") +
        sec("Time and your own usage limit",
          "<p>One tick is one in-game hour; at 1x it lasts two seconds. Use Pause, 0.5x, 1x, 2x, 4x and 8x in the top bar, or the keys Space (pause or resume), 0 (0.5x) and 1 to 4.</p>" +
          "<p>Applying a change costs actions. Routine edits cost one; bigger or harder decisions cost two or three (table below). Looking at panels, changing speed and saving the game are free. The budget covers a window of " + D.BUDGET_DAYS + " in-game days and refills only when the window resets. Its size is set once, at the reset: " + D.BASE_ACTIONS + " actions times a load multiplier taken from the previous window's average compute load (×1.25 below 60% load, down to ×0.45 above 120%) times your player plan. Nothing changes it during the window, and costs are fixed. A player plan upgrade applies at once; a downgrade applies at the next reset. Buttons stay disabled while a form has nothing new to apply.</p>" +
          '<div class="table-wrap"><table><thead><tr><th>Change</th><th class="n">Actions</th></tr></thead><tbody>' + Object.keys(D.ACTION_COSTS).map(function (k) { return "<tr><td>" + esc(D.ACTION_COSTS[k].name) + '</td><td class="n">' + D.ACTION_COSTS[k].n + "</td></tr>"; }).join("") + "</tbody></table></div>" +
          "<p>When the budget runs out you see \"You have reached your usage limit\". You can wait (the game fast-forwards to the reset), buy temporary credits (one-time packs with a validity you choose, used only after the window budget is spent), or move to Player Pro, Max or Ultra for a monthly fee. Both are paid from company cash. The rule \"Allow buying action credits\" turns credits off.</p>") +
        sec("Sectors",
          "<ul>" + D.SECTORS.map(function (x) { return "<li><strong>" + esc(x.name) + "</strong>: " + esc(x.hint) + " Average use " + U.fmtNum(x.tokensPerDay) + " tokens per " + (x.unit === "orgs" ? "organization" : "user") + " per day.</li>"; }).join("") + "</ul>" +
          "<p>New users join a sector's entry plan, which is the cheapest plan offered to it. Users who hit their limits often upgrade to the next plan; others leave. A sector with no plan loses users quickly.</p>") +
        sec("Plans and usage limits",
          "<p>Usage varies a lot between users: a few heavy users consume many times the average. A limit cuts off the heaviest users first, so the share of users who hit a limit rises quickly as limits tighten. The game models this with a long-tailed distribution per sector (coding and API traffic have the longest tails).</p>" +
          "<ul><li><strong>Windows</strong>: rolling 5 hours, daily (reset 00:00), weekly (reset Monday), monthly (reset on the 1st). The tightest window decides.</li>" +
          "<li><strong>Tokens and messages</strong>: token limits count tokens times the model's limit weight. Message limits count messages, whatever their length.</li>" +
          "<li><strong>Peak hours</strong>: multiply limits during chosen hours, optionally on weekdays only.</li>" +
          "<li><strong>Promotions and resets</strong>: in their own panel (see below).</li>" +
          "<li><strong>At the limit</strong>: block, sell extra usage per million tokens, or (after research) downgrade to a smaller model.</li></ul>" +
          "<p>Raising a price or tightening limits causes a two-day wave of complaints from users who notice. The forecast below the plan editor compares the current plan with your edits before you spend an action.</p>") +
        sec("Limit advisor",
          "<p>Pick a plan and a target share of users at the limit. The advisor scales the plan's limits to meet the target at the busiest hour of a typical weekday and forecasts cost and complaints. Its forecasts have an error of about 18% until Personalized limit forecasts is researched. It never applies anything itself.</p>") +
        sec("Classifiers",
          "<p>Each category has a sensitivity from 0 to 100, and each sector can override it. False refusals rise steeply above about 60; missed harmful requests rise steeply below about 40. Misses lead to random incidents with fines and reputation loss; incidents in education, health and government count double and cost more. Trust and safety staff reduce misses.</p>") +
        sec("Sampling",
          "<p>Sampling decides how the model picks each next token from its predictions. <strong>Temperature</strong> sets how random the choice is: low values give repeatable, plain answers, high values give varied and eventually erratic ones. <strong>Top-p</strong> keeps only the most likely tokens whose probabilities add up to that share, cutting the unlikely tail. <strong>Top-k</strong> keeps only that many most likely tokens. When both are set, the model keeps whichever list of candidate tokens is shorter.</p>" +
          "<p>Every sector prefers certain temperature, top-p and top-k values. Coding wants low temperature; consumer chat tolerates more variety. The quality penalty shown on each card is the distance from the preference. Automatic parametrization research makes these values adapt to each user, which removes the penalty and later adds capability.</p>") +
        sec("Ultra-tier models",
          "<p>Once you own at least " + U.fmtInt(D.ULTRA.ownedGpus) + " GPUs in online data centers, you can train a fourth tier: ultra-powerful models with about +12 capability over the large tier, at 3.5 times the serving cost and 2.5 times the training compute. They change the game around them:</p>" +
          "<ul><li><strong>Access modes</strong>: restricted preview (partners only), trusted access (partners and Enterprise API) or general availability. Plans offered to other sectors serve your best other model there.</li>" +
          "<li><strong>Reactions</strong>: each release or widening of access starts a public debate. Narrow access and cyber and weapons sensitivity of 60 or more earn reputation; general availability with loose classifiers costs a lot of it.</li>" +
          "<li><strong>Usage</strong>: users left outside post waitlist complaints (a new complaint cause), more so while hype is high. Missed cyber and weapons requests count double where the model is served.</li>" +
          "<li><strong>Organizations</strong>: partner organizations sign up twice as fast and churn half as much while they have access. Governments may ask to evaluate the model, which reserves GPUs for a few days in exchange for trust.</li></ul>") +
        sec("Model configuration",
          "<p>Each model has its own configuration (Models panel, Configure, " + D.ACTION_COSTS.config.n + " action):</p><ul>" +
          "<li><strong>Reasoning level</strong> (off, low, medium, high, max): more thinking means more tokens per task, so users reach token limits sooner and serving costs more, in exchange for capability. Reasoning-architecture models gain more from it.</li>" +
          "<li><strong>Strictness</strong> of the system prompt: more false refusals and fewer missed harmful requests, on top of the classifiers.</li>" +
          "<li><strong>Breadth</strong>: broader prompts add capability and tokens.</li>" +
          "<li><strong>Metadata</strong>: date, plan and remaining usage, locale, conversation summary. Each adds a few tokens and a specific benefit.</li>" +
          "<li><strong>Exceptions</strong>: per category, accept professional context. Fewer false refusals, more misses.</li>" +
          "<li><strong>Edge-case coverage</strong>: fewer false refusals and quality complaints for a longer prompt.</li></ul>" +
          "<p>Lowering the reasoning level or raising strictness on a live model causes a short wave of quality complaints.</p>") +
        sec("Models and training",
          "<p>Models are grouped into generations, each with up to three tiers (small, medium, large) whose names you can change. A smaller tier trains faster and costs less to serve, with lower capability: small about -10, medium about -4 against large. A plan can follow a tier, so each new release of that tier reaches it without editing the plan, or it can pin one model. Releasing two or three tiers of the same generation within a week counts as a coordinated launch and adds hype. Whole generations can be deprecated or retired in one action.</p>" +
          "<p>Capability is compared with the market frontier, which rises every day and jumps when rival labs release models. Falling behind costs signups and causes quality complaints. A training run needs a number of GPU-days; more GPUs make it faster but leave less capacity for serving. Results vary by about ±3 capability. Each hosted model reserves 1.5% of the fleet (at least 50 GPUs).</p>" +
          "<p>Partner organizations value early access: granting it to a lab model raises their perceived capability.</p>") +
        sec("Infrastructure and money",
          "<p>Cloud GPUs cost from €0.95 (reserved for 180 days) to €1.80 (on demand) per GPU-hour. Owned GPUs cost €" + D.GPU_DEPRECIATION + " per hour in depreciation plus electricity (" + D.KW_PER_GPU + " kW per GPU including cooling, priced per MWh by region). Each region's grid limits how many megawatts you can build there. Funding rounds are possible every 45 days.</p>") +
        sec("Promotions and usage resets",
          "<p>A promotion multiplies some limit windows (all of them, the 5-hour window or the weekly cap) for chosen plans between two dates, all day or off-peak only. It brings signups and goodwill while it runs. When it ends, the limits drop back and users who got used to them complain, more for big multipliers.</p>" +
          "<p>You can keep part of the increase for good: with ×2 and 25% kept, the affected limits end at ×1.25 permanently (half of that for off-peak promotions). This is how a lab can turn a promotion into a lasting raise of, say, the weekly cap, at a lasting compute cost. Keeping half or more also earns a point of reputation. A multiplier below 1 works as a temporary cut.</p>" +
          "<p>A usage reset clears every window of the chosen plans at once. It earns goodwill, more right after an outage, less when resets become routine (more than one in 30 days).</p>") +
        sec("Open-weight releases",
          "<p>The open-weight policy (Models panel) publishes weights of newly released models of the tiers you pick, after a delay, under a license you choose. A capability cap keeps your strongest work closed: a model is published only once it is at least the chosen number of points below your best released model. Individual eligible models can also be published by hand. Stopping the policy cancels only releases that have not happened yet. Published weights stay public for good.</p>" +
          "<ul><li><strong>Benefits</strong>: daily goodwill and more developer signups in coding and the API, fading over about two months per model.</li>" +
          "<li><strong>Costs</strong>: some API and partner customers run the open model themselves, more with a permissive license and when the open model is close to your best.</li>" +
          "<li><strong>Misuse</strong>: rare incidents that cannot be patched, less likely with more safety tuning and a narrower license, more likely for big models.</li>" +
          "<li><strong>Quirks</strong>: low identity tuning makes the model claim to be another lab's assistant; heavy safety tuning makes it refuse odd harmless things (such as flashing coreboot); poor prompting docs leave users fighting the chat template. Small models are the least certain and show these most often.</li></ul>") +
        sec("Support center",
          "<p>Help articles for your users reduce specific complaints and support tickets by a couple of percent each. Real help centers have about that much effect: most users never read them.</p>") +
        sec("Making your own actions last",
          "<ul>" + UI.PLAYER_TIPS.map(function (t) { return "<li><strong>" + esc(t[0]) + ".</strong> " + esc(t[1]) + "</li>"; }).join("") + "</ul>") +
        sec("A changing world",
          "<p>Demand never sits still. People use AI a little more every month (usage creep of about 0.25% per day per user, with noise), so limits that felt generous at the start bind harder later. Temporary trends change demand or signups in some sectors: viral agent frameworks, exam season, holidays, meme prompts, enterprise batch migrations, rival price cuts.</p>" +
          "<p>Infrastructure can fail: cloud provider outages take rented GPUs offline, storms cut power to a data center, construction slips. Rivals poach researchers. Reviewers, journalists and companies show up with praise, questions or deals; some ask you to decide, and answering is free.</p>") +
        sec("Complaints and reputation",
          "<p>The <strong>complaint rate</strong> is the number of complaints in one day for every 1,000 users. Reputation changes every day by about 1.0 minus 0.45 times the complaint rate, so it falls when the rate is above about 2.2; one very bad day costs at most 2.5. A large support backlog and incidents also cost reputation. Reputation drives signups and churn.</p>" +
          "<p>Complaint causes: usage limits, refusals, quality (frontier gap and sampling), outages and latency, model retirement, pricing or limit changes, Ultra access, open-weight models, and marketing that promises more than a plan gives.</p>") +
        sec("Saving",
          "<p>The game autosaves every in-game day and after each action. By default it uses <strong>sessionStorage</strong>, which disappears with the tab. Settings can switch to <strong>localStorage</strong>, which keeps the save on this device. You can also export and import save files.</p>") +
        sec("Credits",
          "<p>Fonts: Source Serif 4, Inter and JetBrains Mono, used under the SIL Open Font License 1.1 (see fonts/licenses). All companies, products, users and posts in the game are fictional. The program is free software under the GNU General Public License, version 3 or later. Copyright (C) 2026 miculpionier.</p>") + extra + "</div></div>");
      U.$("[data-toc]", root).innerHTML = U.$$(".help-sec", root).map(function (sct) { return '<li><a href="#' + sct.id + '" data-jump="' + sct.id + '">' + esc(sct.querySelector("h2").textContent) + "</a></li>"; }).join("");
      root.addEventListener("click", function (ev) {
        var a = ev.target.closest("[data-jump]");
        if (!a) return;
        ev.preventDefault();
        var t = U.$("#" + a.getAttribute("data-jump"), root);
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      var spy = function () {
        var main = root.closest(".main") || U.$(".main");
        var top = Math.max(0, main ? main.getBoundingClientRect().top : 0) + 90, cur = null;
        U.$$(".help-sec", root).forEach(function (sct) { if (!sct.hidden && sct.getBoundingClientRect().top <= top) cur = sct.id; });
        if (!cur) { var f = U.$(".help-sec:not([hidden])", root); cur = f && f.id; }
        U.$$("[data-jump]", root).forEach(function (a) { var on = a.getAttribute("data-jump") === cur; a.classList.toggle("current", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      };
      var onScroll = function () { if (!root.isConnected) { document.removeEventListener("scroll", onScroll, true); return; } spy(); };
      document.addEventListener("scroll", onScroll, { capture: true, passive: true });
      setTimeout(spy, 0);
      U.$("#help-q", root).addEventListener("input", function () {
        var q = this.value.trim().toLowerCase();
        U.$$(".help-sec", root).forEach(function (sct) {
          var hit = !q || sct.textContent.toLowerCase().indexOf(q) >= 0;
          sct.hidden = !hit;
          var li = U.$('[data-jump="' + sct.id + '"]', root);
          if (li) li.parentNode.hidden = !hit;
        });
        spy();
      });
    }
  };

  /* ================= Settings ================= */
  Panels.settings = {
    render: function (el, s) {
      var root = H.root(el, "Settings", "Nothing on this page costs an action.");
      var pref = S.storagePref(), r = s.rules, p = UI.prefs;
      var chk = function (id, label, on) { return '<label class="check"><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + "> " + esc(label) + "</label>"; };
      root.insertAdjacentHTML("beforeend",
        '<div class="bal" data-min="380">' +
          H.card("Style", '<div class="field"><span>Style</span>' + W.choices("tstyle", [{ value: "warm", label: "Warm" }, { value: "terminal", label: "Terminal" }], UI.theme(), null, "seg") + "</div>" +
            '<div class="field"><span>Tone of the warm style</span>' + W.choices("ptone", [{ value: "warm", label: "Warm" }, { value: "neutral", label: "Neutral" }, { value: "cool", label: "Cool" }].map(function (o) { if (UI.theme() === "terminal") o.disabled = "Tone applies to the warm style"; return o; }), p.tone, null, "seg") + "</div>") +
          H.card("Mode", '<div class="field"><span>Light or dark</span>' + W.choices("tmode", [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }], UI.mode(), null, "seg") + "</div>" +
            '<div class="field"><span>Contrast</span>' + W.choices("pcontrast", [{ value: "normal", label: "Normal" }, { value: "high", label: "High" }], p.contrast, null, "seg") + "</div>") +
          H.card("Text and layout", '<div class="field"><span>Text size</span>' + W.choices("ptext", [{ value: "s", label: "Small" }, { value: "m", label: "Medium" }, { value: "l", label: "Large" }, { value: "xl", label: "Extra large" }], p.text) + "</div>" +
            '<div class="field"><span>Density</span>' + W.choices("pdensity", [{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }], p.density, null, "seg") + "</div>" +
            '<div class="field"><span>Line breaking</span>' + W.choices("ppretty", [{ value: "on", label: "Pretty wrapping" }, { value: "off", label: "Browser default" }], p.pretty, null, "seg") + "</div>") +
          H.card("Accessibility", '<div class="field"><span>Chart and status colors</span>' + W.choices("ppalette", [{ value: "default", label: "Default" }, { value: "cb", label: "Colorblind-safe" }], p.palette || "default", null, "seg") + "</div>" +
            '<div class="field"><span>Motion</span>' + W.choices("pmotion", [{ value: "system", label: "System" }, { value: "reduced", label: "Reduced" }, { value: "full", label: "Full" }], p.motion || "system", null, "seg") + "</div>" +
            '<div class="field"><span>Sound effects</span>' + W.choices("psound", [{ value: "off", label: "Off" }, { value: "on", label: "On" }], p.sound || "off", null, "seg") + "</div>" +
            '<p class="muted small">Charts also contain a text summary for screen readers. Every control can be reached with the keyboard; see Keyboard shortcuts below.</p>') +
          H.card("Rules", '<p class="muted small">Changes apply at once and are free. The scenario, seed and start date are fixed for this company.</p>' +
            '<div class="field"><span>Your action budget</span>' + W.choices("s-budget", [{ value: "normal", label: "Normal", sub: W.term("×1", "budgetMult") }, { value: "relaxed", label: "Relaxed", sub: W.term("×2", "budgetMult") }, { value: "off", label: "Off", sub: "unlimited" }], r.budget, null, "seg") + "</div>" +
            '<div class="field"><span>World events</span>' + W.choices("s-events", [{ value: "calm", label: "Calm" }, { value: "normal", label: "Normal" }, { value: "chaotic", label: "Chaotic" }], r.events, null, "seg") + "</div>" +
            '<div class="field"><span>Campaign length</span>' + W.choices("s-length", D.CAMPAIGN_LENGTHS.map(function (x) { return { value: x.id, label: x.name }; }), r.length || "endless", null, "seg") + "</div>" +
            '<div class="field"><span>Win by</span>' + W.choices("s-win", D.WIN_GOALS.map(function (x) { return { value: x.id, label: x.name, title: x.desc }; }), r.win || "any", null, "seg") + '<span class="hint" id="s-win-desc">' + esc(D.WIN_GOAL[r.win || "any"].desc) + "</span></div>" +
            '<div class="field"><span>Rival progress</span>' + W.choices("s-frontier", [{ value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }], r.frontier, null, "seg") + "</div>" +
            '<fieldset><legend>You lose on</legend><div class="row wrap">' + chk("s-l-bank", "Bankruptcy", r.lose.bankrupt) + chk("s-l-col", "Compute collapse", r.lose.collapse) + chk("s-l-rep", "Zero reputation", r.lose.reputation) + "</div></fieldset>" +
            '<div class="row wrap">' + chk("s-credits", "Allow buying action credits", r.credits !== false) + chk("set-crisis", "Pause and show a dialog on crises", Y.Main.pauseOnCrisis) + "</div>" +
            '<label class="check"><input type="checkbox" id="s-forgiving"' + (r.forgiving ? " checked" : "") + "> " + W.term("Forgiving start", "forgiving") + ": softer events for the first 30 days</label>" +
            '<div class="field"><span>' + W.term("Warn before the last actions", "warnLow") + "</span>" + W.choices("s-warn", [{ value: "off", label: "Off" }, { value: "5", label: "5 left" }, { value: "10", label: "10 left" }, { value: "pct20", label: "20% left" }], r.warnLow || "5", null, "seg") + "</div>" +
            chk("s-warnonce", "Warn only once per window", r.warnOnce !== false) +
            '<p class="muted small">Seed ' + r.seed + " · started " + esc(r.startDate) + " · scenario " + esc((D.PRESETS[s.preset] || { name: s.preset }).name) + "</p>") +
          H.card("Saving", "<p>Current storage: <strong>" + (pref === "local" ? "localStorage, kept on this device" : "sessionStorage, deleted when the tab closes") + "</strong>.</p>" +
            W.choices("store", [{ value: "session", label: "sessionStorage", sub: "this tab only" }, { value: "local", label: "localStorage", sub: "kept on this device" }], pref, null, "seg") +
            '<div class="field"><span>When a saved game opens</span>' + W.choices("presume", [{ value: "running", label: "Running" }, { value: "paused", label: "Paused" }], p.resume || "running", null, "seg") +
            '<span class="hint">Applies to Continue and to imported save files. A new game uses the starting speed chosen at setup; Quick start always begins paused.</span></div>' +
            '<div class="row wrap"><button type="button" class="btn" data-a="export">Export save file</button><label class="btn file">Import save file<input type="file" id="set-import" accept="application/json,.json" hidden></label></div>') +
          H.card("Help and legal", '<div class="bal btn-grid" data-min="150"><button type="button" class="btn" data-a="tour">Replay the guided tour</button><button type="button" class="btn" data-a="keys">Keyboard shortcuts</button>' +
            '<button type="button" class="btn" data-a="plan">Your usage limit and plan</button><button type="button" class="btn" data-a="legal">Lawsuits and regulators</button>' +
            '<button type="button" class="btn" data-a="tos">Terms of Service</button><button type="button" class="btn" data-a="about">About and license</button></div>') +
          H.card("Compare strategies", "<p>Mark a branch point, play on, and record the result. Then go back and try other decisions: the world replays from the same seed and random state, so the difference comes from what you decided. Compare runs at the same number of days after the branch point. Nothing here costs an action.</p>" +
            '<div data-live="branch"></div>') +
          H.card("Developer mode", "<p>Testing tools: unlimited actions, cash, instant research and training, events on demand, time jumps, internal values and a state editor. " +
            (s.flags.dev ? '<span class="bad">This company is flagged under the fictional Terms of Service.</span>' : "Enabling it breaches the fictional " + W.term("Terms of Service", "tos") + " and flags this company for good.") + "</p>" +
            '<div class="row"><button type="button" class="btn ' + (s.flags.dev ? "" : "danger") + '" data-a="dev">' + (s.flags.dev ? "Open developer tools" : "Enable developer mode") + "</button></div>") +
          H.card("New game", "<p>Ends the current company and returns to the title screen.</p>" + '<div class="row"><button type="button" class="btn danger" data-a="new">Start over</button></div>') +
        "</div>");
      var saveRules = function () {
        r.budget = W.pickValue(root, "s-budget") || r.budget;
        r.events = W.pickValue(root, "s-events") || r.events;
        r.frontier = W.pickValue(root, "s-frontier") || r.frontier;
        r.credits = U.$("#s-credits", root).checked;
        r.forgiving = U.$("#s-forgiving", root).checked;
        r.length = W.pickValue(root, "s-length") || r.length;
        r.win = W.pickValue(root, "s-win") || r.win;
        U.$("#s-win-desc", root).textContent = D.WIN_GOAL[r.win].desc;
        r.warnLow = W.pickValue(root, "s-warn") || r.warnLow;
        r.warnOnce = U.$("#s-warnonce", root).checked;
        r.lose = { bankrupt: U.$("#s-l-bank", root).checked, collapse: U.$("#s-l-col", root).checked, reputation: U.$("#s-l-rep", root).checked };
        r.preset = "custom";
        s.player.budget = Y.Player.computeBudget(s);
        S.save(s);
        UI.updateTop();
      };
      root.addEventListener("pick", function (ev) {
        var n = ev.detail.name;
        var pk = { ptone: "tone", pcontrast: "contrast", ptext: "text", pdensity: "density", ppretty: "pretty", ppalette: "palette", pmotion: "motion", psound: "sound", presume: "resume" }[n];
        if (pk) { UI.setPref(pk, W.pickValue(root, n)); if (pk === "sound" && Y.Sound) Y.Sound.play("good"); }
        else if (n === "tstyle") { UI.applyTheme(W.pickValue(root, "tstyle"), UI.mode()); U.$$('[data-pick="ptone"] .pick-item', root).forEach(function (x) { x.disabled = UI.theme() === "terminal"; x.title = x.disabled ? "Tone applies to the warm style" : ""; }); }
        else if (n === "tmode") UI.applyTheme(UI.theme(), W.pickValue(root, "tmode"));
        else if (n === "store") { var v = W.pickValue(root, "store"); S.setStoragePref(v, s); S.setInformed(); UI.toast("Saving with " + v + "Storage", "good"); UI.refresh(); }
        else if (n === "s-budget" || n === "s-events" || n === "s-frontier" || n === "s-warn" || n === "s-length" || n === "s-win") saveRules();
      });
      root.addEventListener("change", function (ev) {
        var t = ev.target;
        if (t.id === "set-crisis") { Y.Main.pauseOnCrisis = t.checked; s.rules.pauseOnCrisis = t.checked; S.save(s); }
        else if (/^s-l-/.test(t.id) || t.id === "s-credits" || t.id === "s-forgiving" || t.id === "s-warnonce") saveRules();
        else if (t.id === "set-import" && t.files[0]) UI.importSave(t.files[0]);
      });
      var Br = Y.Branch;
      var branch = function () {
        var box = U.$("[data-live=branch]", root), d = Br.data, on = Br.matches(s), day = Math.floor(s.hour / 24);
        if (!on) { box.innerHTML = '<div class="row"><button type="button" class="btn primary" data-a="bmark">Mark a branch point here</button></div>'; return; }
        var runs = d.runs.slice().sort(function (a, b) { return a.since - b.since || b.score - a.score; });
        box.innerHTML = "<p>Branch point: <strong>" + U.dayToIso(d.day) + "</strong>. This is run " + (s.flags.branchRun || 1) + ", " + Math.max(0, day - d.day) + " days after it.</p>" +
          '<div class="row wrap"><label class="field inline"><span>Label</span><input id="b-label" maxlength="40" value="Run ' + (s.flags.branchRun || 1) + '"></label>' +
          '<button type="button" class="btn primary" data-a="brec"' + (day < d.day ? " disabled" : "") + '>Record this run</button><button type="button" class="btn" data-a="bback">Go back to the branch point</button>' +
          '<button type="button" class="btn" data-a="bmark">Mark a new branch point</button><button type="button" class="btn" data-a="bclear">Clear</button></div>' +
          (runs.length ? H.table(["Run", "Days after", "Score", "Cash", "Users", "Reputation", "Complaint rate"], runs.map(function (r) {
            return ["<strong>" + esc(r.label) + "</strong>" + (r.over ? '<span class="muted small block">' + esc(r.over) + "</span>" : ""), String(r.since), U.fmtInt(r.score), U.fmtMoney(r.money),
              U.fmtNum(r.users), r.rep.toFixed(1), r.perK === null ? "-" : r.perK.toFixed(2)];
          })) : '<p class="muted small">No runs recorded yet.</p>');
      };
      branch();
      root.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]");
        if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "bmark") {
          var mk = function () { Br.mark(s); S.save(s); branch(); UI.toast("Branch point marked", "good"); };
          if (Br.matches(s) && Br.data.runs.length) UI.modal({ title: "Mark a new branch point?", html: "<p>The recorded runs belong to the old branch point and will be cleared.</p>", actions: [{ label: "Mark here", kind: "primary", onClick: mk }, { label: "Cancel" }] });
          else mk();
        } else if (a === "brec") { if (Br.record(s, U.$("#b-label", root).value.trim())) { branch(); UI.toast("Run recorded", "good"); } }
        else if (a === "bback") UI.modal({ title: "Go back to the branch point?", html: "<p>Progress since " + U.dayToIso(Br.data.day) + " that you have not recorded is lost. Record this run first if you want to compare it.</p>",
          actions: [{ label: "Record and go back", kind: "primary", onClick: function () { Br.record(s, U.$("#b-label", root).value.trim()); Br.back(); } }, { label: "Go back without recording", onClick: function () { Br.back(); } }, { label: "Cancel" }] });
        else if (a === "bclear") { Br.clear(); branch(); }
        else if (a === "tour") Y.Tour.start();
        else if (a === "plan") UI.playerPlanModal();
        else if (a === "export") UI.exportSave();
        else if (a === "tos") Y.Start.showTerms(false);
        else if (a === "about") Y.Start.about();
        else if (a === "keys") UI.shortcuts();
        else if (a === "legal") UI.go("legal");
        else if (a === "dev") Y.Dev.tools();
        else if (a === "new") UI.modal({ title: "Start over?", html: "<p>The current game will be deleted from storage. Export it first to keep a copy.</p>",
          actions: [{ label: "Delete and start over", kind: "danger", onClick: function () { Y.Main.stop(); S.clear(); Y.game = null; Y.Start.title(); } }, { label: "Cancel" }] });
      });
    }
  };
})();
