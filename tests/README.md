# Tests

The game itself needs nothing but a browser. These tests need [Node.js](https://nodejs.org/) 18 or newer.

| Command | What it checks | Time |
| --- | --- | --- |
| `node tests/headless.js` | Game logic without a browser: the action budget, the world systems, rivals, fairness aids, consistency rules, endings, saves and simulation speed. Exits with code 1 if a check fails. | about 10 s |
| `node tests/balance.js [days] [seeds]` | A careful automated player runs each scenario on Relaxed, Normal and Hard for 730 days on 6 seeds (or the numbers given) and pays for every decision from the real action budget. Prints how often it survives, wins and which grades it earns. | about 20 s |
| `node tests/browser.js` | Opens the game from `file://` in Chromium, runs the tour, visits every panel in both styles, checks narrow screens and the final review, and fails on console errors. Needs Playwright: `npm install playwright`, then `npx playwright install chromium`. | about 30 s |

`load.js` loads the files in `js/core` in the order `index.html` lists them, so the tests always run the current game logic.

## Balance targets

With 10 seeds per row the careful player reached these survival rates over a 2-year campaign:

| Rules | Seed startup | Scale-up | Incumbent |
| --- | --- | --- | --- |
| Relaxed | 90% | 100% | 100% |
| Normal | 20% | 80% | 90% |
| Hard | 0% | 40% | 50% |

The targets are: Relaxed forgives most mistakes, Normal lets a careful player survive about 70% to 90% of games in the middle scenarios, Hard about 40%, and the Seed startup stays the hardest scenario. Rerun `tests/balance.js` after changing numbers in `js/core/data.js` or `js/core/sim.js`.
