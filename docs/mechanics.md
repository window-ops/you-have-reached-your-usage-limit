# Simulation mechanics

The simulation runs in hourly ticks (`js/core/sim.js`). Each tick computes demand, limits, service, costs and complaints for every plan in every sector. Once per in-game day it updates users, reputation, the market and events.

## Demand and usage limits

Each sector has an average usage per user per day, an hourly activity curve, a weekend factor and a spread of usage between users. Usage per user follows a mixture of two log-normal distributions with overall mean 1: most users are light, and a heavy share (larger in coding and the API) uses several times the average. Daily demand also varies by a few percent.

Paying users use more than free users. A plan's intensity grows with its price relative to the sector's reference price:

```
intensity = (1 + 3 × price / reference price) ^ 0.95
```

so a plan ten times more expensive is used several times more, and its users still reach their limits. API plans, free plans and organizations have intensity 1.

For each limit window the game compares the limit with the average user's usage in that window and computes

```
k = limit × multipliers / (average usage in the window × model limit weight)
```

The tightest window gives the smallest `k`. The share of users above the limit and the share of demand still served follow from the log-normal distribution:

```
share blocked  = P(X > k)
share served   = E[min(X, k)]
```

Multipliers come from peak hours, promotions, cache-aware counting and resets. A usage reset clears every window at the hour it happens. Plans on a flat fee ignore every window except an optional monthly fair-use cap, and their users use 15% more.

When users hit a limit, the plan either blocks them, sells extra usage or, after research, downgrades them to a smaller model.

## Extra usage

Extra usage is priced per million tokens, either at the price of the cheapest API plan (the default) or at a separate credit price set per plan. Without automatic billing, users stop at the limit and only some choose to buy more; with automatic billing, as in enterprise contracts, usage continues and is invoiced. A promotion can multiply that price for chosen plans while it runs (for example ×0.5). The share of blocked users who buy falls as the price rises above the API price. A company-wide switch turns extra usage off; plans set to sell it then block at the limit.

## Marketing claims and customer protection

Every subscription plan has an allowance: the tightest limit window spread over its length, in weighted tokens per hour. Each day the game compares what a plan promises with its allowance:

- a multiplier in the name, such as "Max 5x", which is the plan's marketing claim and must name the plan it is compared with;
- the word unlimited on a plan with limits;
- name keywords ranked Free, Plus, Pro, Max, Ultra: a higher-ranked name with a smaller allowance than a lower-ranked plan in the same sector.

When a promise is clearly larger than the allowance, marketing complaints grow over about 14 days as users notice, in proportion to the gap.

Saving a plan, or switching billing for all subscriptions, is refused when the result would break customer protection: a more expensive plan with less usage than a cheaper one in the same sector, a free plan serving a stronger model than a paid one, two identical offers, two plans with the same name, or more than five subscription plans in one sector.

## Compute and load

Served tokens need GPU-hours: tokens × model cost factor × efficiency, divided by 1 million tokens per GPU-hour. Serving capacity is online GPUs minus training, hosting reserves and evaluations, plus a small bonus from engineers.

```
load = GPUs needed / serving capacity
```

Above 100% load, a share `1 - 1/load` of requests fails and outage complaints follow.

## Complaints and reputation

Complaints have ten causes: usage limits, refusals, quality, outages and latency, model retirement, pricing and limit changes, ultra model access, open-weight models, marketing and privacy. Each is computed from the hour's numbers (blocked users, false refusals, the gap to the market frontier, sampling distance, failed requests) and from short complaint waves after decisions such as price rises or tighter limits.

The complaint rate is complaints per day for every 1,000 users. Reputation changes every day by about

```
1.0 - min(3.5, 0.45 × complaint rate) - backlog pressure + research bonuses
```

so it falls when the complaint rate is above about 2.2, and one very bad day costs at most 2.5 through complaints. Incidents, viral threads, press articles, reviews and open-model quirks cost reputation directly; the hits from incidents, viral threads, press and reviews are multiplied by the company's exposure (see Balance). Viral threads and press articles about refusals come at most once every 14 days, and the chance of a good review from an influencer rises smoothly with reputation, from 10% to 85%.

## Users

Each day, every sector gains signups proportional to its market size, attractiveness, awareness and remaining room. Awareness is `clamp(0.4 + 0.6 × sqrt(users / 1.2M), 0.4, 1.3)`: a small lab is known to fewer people and grows slower. Attractiveness combines capability against the frontier, reputation, hype, the entry plan's limits and price, promotions, open-weight adoption and Ultra access. Users churn more when they hit limits, get refused, see outages or face a large frontier gap. Users who hit limits often upgrade to the next plan.

## Classifiers

For a sensitivity `s` from 0 to 100:

```
false refusal rate = 0.001 + 0.3 × (s/100)^3
miss rate          = 0.5 × (1 - s/100)^2 + 0.01
```

Research, sector overrides, model system prompts, professional-context exceptions and trust and safety staff modify both. Missed harmful requests add to an hourly incident hazard; regulated sectors count double.

## Models

Training needs GPU-days set by architecture and tier. Capability is the architecture base plus the tier offset, a bonus per earlier model of the same architecture and a research-staff bonus, with a random spread of about ±3. Each model has its own reasoning level and system prompt settings, which change tokens per task, capability, refusals and misses.

## Dynamics

Usage per user grows by about 0.25% per day with noise. Random events add temporary trends (agent frameworks, exam season, holidays, meme prompts, enterprise batches) and disruptions (cloud outages, grid failures, construction delays, poached researchers, spot reclaims). Decision events (deals, journalists, government evaluations, rival price cuts, data breaches, evaluation findings, dangerous-behavior reports, reseller rings) pause the game and ask for a free answer.

The world uses a seeded random number generator, so the same seed and the same decisions replay the same game.

## Staff and the job market

Each role has a candidate pool: offers accepted per day at market pay in a normal market for a company with average reputation (researchers 0.5, engineers 0.7, support 3, trust and safety 0.4, legal counsel 0.15). The daily rate is

```
pool × offer pull × (0.4 + reputation / 80) / market tightness
```

where the offer pull is 1 at market pay, 1.8 at +20% and 3 at +50%. Accepted offers cost one month of salary and start after the role's notice period. Market tightness drifts daily and jumps during talent wars. Attrition is about 0.03% of staff per day, scaled by tightness, pay level and post-layoff morale.

## Legal

Sensitivity 0 switches a classifier off. While any served sector has one off, a regulator may issue an ultimatum each day (6% per category, more when regulated sectors are served). Missed deadlines escalate: fine, then fine and a 14-day signup suspension, then a court-ordered shutdown (a heavy fine and 30-day suspension when every lose condition is off).

Incidents can lead to lawsuits; with the classifier off the case is gross negligence: the claim is ten times larger and the base win chance drops from 50% to 8%. Plans with a marketing gap above 0.3 for 30 days can attract a class action. Fighting costs daily fees of €30k plus 0.04% of the claim; the win chance rises 0.8 points per legal counsel (up to 40). Settling costs 40% of the claim (55% for grave cases), less with more counsel. Losing costs 60% to 130% of the claim.

## Hardware and supply

A new GPU generation ships every 120 to 180 days: ×1.6 performance per GPU at ×1.35 price per GPU. Serving capacity and training speed are multiplied by the average performance of the GPUs online. On-demand and spot rentals move to the new generation at once, reserved contracts at renewal; data centers keep their generation, and depreciation follows its price.

The supply index drifts around 1 (range 0.75 to 1.8). Shortages add 0.25 to 0.4, oversupply removes 0.15. New data centers cost `base cost × generation price × index` and take `base days × (0.8 + 0.4 × index)`, longer still once the region's grid passes 70% (the connection queue). On-demand and spot prices are multiplied by the index. Export rules (about once every 250 days) block deliveries to one region for 60 to 120 days and delay its construction sites by 30 days.

## Investors and the board

```
valuation = max(€50M, annual revenue × 10 × board multiple × (1 + 30-day user growth)) × clamp(reputation / 60, 0.4, 1.4)
dilution  = amount / (valuation + amount)
```

The founders' share is multiplied by `1 - dilution` at each round. A round below the last post-money valuation is a down round: reputation -2 and 30 days of higher attrition. After each round the board sets a target: users +25% within 90 days, or, from the second round on while the last 30 days lost money, a positive 30-day profit within 120 days. A met target adds 0.1 to the board multiple (up to 1.5); a miss removes 0.2 (down to 0.4). Two misses in a row with the founders below 50% end the game ("Removed by the board") when any lose condition is on.

## Rivals

Northwind Labs, Parallax AI and Kestrel Systems each have a capability offset to the frontier, a price multiplier and a generosity value. For consumer chat, coding, mixed use and the Enterprise API the game compares

```
score = exp((capability - frontier) / 12) × (price reference / price)^0.6 × (1 - 0.8 × share at the limit)
```

for your cheapest paid plan with the average of the best and the mean rival score. The competition factor is `(yours / rivals)^0.35`, clamped to 0.85 to 1.2; signups are multiplied by it and churn divided by it. About every 45 days a rival cuts prices by 20% to 35%, fading back by 1% per day; you can match on your cheapest paid plan or hold.

## Service-level contracts

| Promise | Partner and API signups | Credit per point missed |
| --- | --- | --- |
| None | ×1 | none |
| 99% | ×1.05 | 10% |
| 99.5% | ×1.12 | 15% |
| 99.9% | ×1.25 | 25% |

Uptime is one minus the average share of demand that could not be served, measured over 30 days. Below the promise, the company refunds `credit × points missed` (at most 50%) of that month's API and partner revenue, and their churn is ×1.5 for 30 days. A met promise gives churn ×0.85 for 30 days.

## Data and privacy

Retention of 30 days, 90 days or 1 year scales breach risk by 0.5, 1 or 2 and abuse detection by 0.85, 1 or 1.1. Training on conversations adds capability to models finished afterwards: +0.5 with opt-in, +1.5 with opt-out. Opt-out causes privacy complaints and a 4% daily chance of a Data Protection Act ultimatum, which closes once training is opt-in or off. Without data residency, regulated signups are ×0.6 and churn ×1.3; residency costs €5,000 per day plus €0.002 per regulated seat.

Breaches happen with a daily chance of `0.12% × retention risk / (1 + engineers / 80)`. Notifying costs €0.40 per affected user and 3 reputation. Keeping quiet is found out 60% of the time within 5 to 30 days: a fine of at least €10M or 4% of annual revenue, 8 reputation and a grave class action.

## Abuse and fraud

The abuse level moves 10% per day toward `0.02 + 0.06 × (1 - share of free users at the limit)` (0.03 without free plans). Demand on free plans is multiplied by `1 + 3 × level × (1 - caught)`, on paid plans by `1 + level × (1 - caught)`. Detection catches 0%, 40% or 75% and flags 0%, 0.2% or 1% of honest active users, who add refusal complaints and `0.3 × flagged share` to daily churn. Reseller rings appear with a daily chance of `3% × level`; banning removes 2% of the plan's subscribers.

## Energy and carbon

| Region | Base €/MWh | t CO2/MWh | Carbon tax €/t |
| --- | --- | --- | --- |
| Northern fjords | 45 | 0.03 | 60 |
| Central plains | 95 | 0.45 | 80 |
| Southern coast | 70 | 0.20 | 60 |
| Eastern hub | 82 | 0.35 | 40 |

Power contracts: grid (×1, follows price spikes), fixed price (×1.05, no spikes, 180 days) and renewable PPA (×1.15, no spikes, zero emissions, 180 days). Rented GPUs are reported at 0.25 t per MWh with the tax included in the rental price. Every 30 days a carbon report computes `pressure = t per 1,000 users / 3 + total t / 100,000`; above 1, reputation falls by up to 3; with more than 60% renewable power and low pressure, it rises by 1.

## Safety reviews

| Commitment | Partner and regulated signups | Reputation per day | Release rule |
| --- | --- | --- | --- |
| None | ×0.85 | -0.03 | none |
| Basic | ×1 | 0 | large and ultra releases without a passed evaluation cost 3 reputation |
| Strong | ×1.15 | +0.02 | no release without a passed evaluation |

Weakening the commitment costs 4 reputation. An external evaluation costs €0.5M to €3M by tier and takes 10 days; it finds issues with a chance of 20% to 50% by tier, divided by `1 + trust and safety staff / 60`. Fixing takes 14 days. Dangerous-behavior reports arrive with a daily chance of `0.3% × tier factor × risk / (1 + trust and safety staff / 50)` per served model, where the risk is 0.5 after a pass and 2 when findings were left. A dismissed report goes public 35% of the time: reputation -5, or -10 under a strong commitment, and a 30% chance of a negligence lawsuit.

## Consistency rules

The game avoids states that contradict each other and answers that act on stale information:

- A help article can be published only when its subject exists: open weights for the open-model guide, two served models for the model guide, a deprecated or retired model for the retirement FAQ, a plan that sells extra usage for the billing guide, a promotion or reset for the promotions guide, and a plan with usage limits for the limit guides.
- Decision dialogs check their subject again when answered. If the plan or model changed or disappeared in the meantime, the answer is logged as no longer applying and nothing happens.
- The capability bonus from training on conversations is the lowest setting in force during the run.
- Service credits are owed for the strongest uptime promise in force at any time during the month.
- The player's budget is set at each reset and stays fixed until the next one; action costs are fixed. Player plan downgrades wait for the reset.

## Fairness aids

- **Calendar**: the dashboard's Upcoming card lists dated events, soonest first, with links to their panels. Estimated dates (training, research, rival moves, the next GPU generation) are marked "about".
- **Rival schedules**: each rival's next release is drawn 40 to 80 days ahead and its next price cut 90 to 180 days ahead (divided by the event frequency), and both are announced as windows that contain the real date. The first releases come after day 15.
- **Reported share at the limit**: each rival's share drifts around `0.25 / generosity` (10% higher after a price cut) and is shown as a range of plus or minus 4 points.
- **Size scaling**: `size factor = clamp(sqrt(annual revenue / €200M), 0.2, 1.5)` multiplies incident fines, incident and safety lawsuit claims, and the minimum regulator, breach and class-action amounts. Player plan and credit prices use `clamp(size factor / 0.5, 0.5, 3)`.
- **Forgiving start**: while on and before day 30, random events, viral threads and press articles are half as likely, and incidents cost half the fine and reputation.
- **Last warnings**: bankruptcy on the 11th day of negative cash, compute collapse after the second overloaded day, reputation at zero (5 days to get back to 5), a second board miss 7 days before the due date, and a court shutdown 3 days before the final deadline.
- **Low-budget warning**: a confirmation before an action paid from the window budget would leave fewer than 5 or 10 actions or 20% of the budget; by default it is shown once per window.
- **Strategy comparison**: a branch point stores the whole company with its random state. Going back restores it, so the same decisions give the same results and differences come from the decisions.

## Endings

- **Campaign length**: 1 year, 2 years (the default) or endless. At the end of the campaign the final review shows the report card; the player may keep playing in an endless game.
- **Wins** (choose one or any): a public listing (annual revenue of at least €400M, a profit over the last 90 days, reputation of at least 60), an acquisition (a valuation of at least €3B with reputation of at least 50 brings an offer every 60 days; accepting wins), or frontier and safety (the best released model at or above the frontier for 30 days in a row, with a strong safety commitment and no open ultimatum).
- **Scenario goals**: Seed startup, 1 million users; Scale-up, 5 million users with reputation of at least 60; Incumbent, a complaint rate under 1.5 and a backlog under 5,000 for 30 days; Blank slate, a model of your own released and 100,000 users.
- **Report card**: users (growth since the start), finances (margin over the last 90 days), fair limits (average share of users at a limit), safety (incidents a month, gross negligence), complaints (average rate) and reputation, each from A to E. Companies with almost no users are not graded on limits and complaints. A game over gives an overall E.
- **Score**: days × 10, plus users, goals, reputation and a low complaint rate, plus 1,500 for the scenario goal, 3,000 for a win and 1,000 for reaching the final review. Developer mode halves it.

## Balance

The numbers were tuned with `tests/balance.js`, in which a careful automated player pays for every decision from the real action budget. Survival over a 2-year campaign, 10 seeds per row:

| Rules | Seed startup | Scale-up | Incumbent |
| --- | --- | --- | --- |
| Relaxed | 90% | 90% | 100% |
| Normal | 10% | 100% | 100% |
| Hard | 0% | 40% | 60% |

What the tuning changed and why:

- **Rival pace**: the frontier rose about 80 points a year, faster than any player could train. It now rises by `0.02 to 0.04` a day plus `1 to 2.2` at each rival release (about 37 a year on Normal); Slow ×0.5, Fast ×1.3.
- **Event frequency**: Calm ×0.5, Normal ×1, Chaotic ×1.8.
- **Reputation**: break-even at a complaint rate of 2.2, capped daily losses, cooldowns for viral threads and press, gradual influencer odds, and exposure so a small lab is hit less by the same bad news.
- **Seed startup**: €60M and 20 researchers. It remains the hardest scenario.
- **Lessons for players**, as the tester learned them: build data centers early (owned GPUs cost about a tenth of on-demand ones), tighten free limits when costs exceed revenue, train the tier your GPUs can finish in about two months, and move paid plans to your newest model.

## Rival content

Rivals post in the live feed from their official accounts when they release or cut prices, and react to your releases, outages, viral threads and price matches. About once a year each, a rival has an event in character: Northwind Labs signs a cloud partnership (API and partner signups ×0.85 for 30 days), Parallax AI doubles its free limits for 30 days, and Kestrel Systems has a safety incident (regulated and partner signups ×1.05 for 20 days, ×1.2 with a strong safety commitment).

The press reacts to your numbers at most once a month each: praise for a complaint rate under 1 over a week (+1.5), comparison articles when your share of users at a limit is far above (-1.5) or below (+1) what rivals report, and a benchmark story the day your model first leads the market (hype +0.1).
