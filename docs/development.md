# Development

## Layout

```
index.html            Page skeleton and script order
css/fonts.css         Local font faces
css/themes.css        Warm and terminal styles, each in light and dark mode
css/base.css          Layout and components
js/core/              Game logic without any DOM access
  util.js             Maths, formatting, dates, seeded random numbers
  data.js             Sectors, categories, tiers, research, events, presets, glossary, goals
  state.js            New game, rules, save and load
  sim.js              Hourly simulation, daily processing, events
  legal.js            Regulator ultimatums, lawsuits, settlements and trials
  hiring.js           Job market: staffing targets, offers, notice periods and attrition
  world.js            Supply chain, investors and board, rivals, service levels, privacy, abuse, energy, safety reviews
  ending.js           Wins, the campaign's final review, scenario goals, the report card
  player.js           The player's action budget, plans and credits
  feed.js             Fictional posts for the live feed
  actions.js          State changes behind every button that costs an action
js/ui/                Interface shell
  widgets.js          Glossary terms, choice cards, presets, tabs, balanced grids, collapsible cards, icons
  charts.js           Canvas charts
  ui.js               Layout, top bar, navigation, notifications, modals, toasts, pause menu, end screen
  start.js            Title screen, new-game setup, Terms of Service, About
  tutorial.js         Guided tour
  devtools.js         Developer mode
  branch.js           Strategy comparison: branch point, recorded runs, going back
  sound.js            Optional sound effects, synthesized with Web Audio
js/panels/            One file per sidebar group
  helpers.js          Shared panel helpers
  business.js         Dashboard, plans, advisor, promotions
  product.js          Models, classifiers, sampling
  operations.js       Infrastructure, staff, research, legal
  world.js            Market, company, trust and safety
  community.js        Complaints, support center, event log
  game.js             Help, settings
js/main.js            Game loop, keyboard, storage notice, boot
tests/                Headless, balance and browser checks (Node.js)
docs/                 This documentation
fonts/                WOFF2 fonts and their licenses
LICENSE               GNU General Public License, version 3
```

All scripts are classic scripts that attach to one global object, `Y`. Modules are avoided so the game runs from `file://` without a server.

## Conventions

- `js/core` never touches the DOM, so the simulation can run headless in Node.js with `global.window = global`.
- Every state change the player triggers goes through `Y.UI.act(label, fn)`, which charges the action budget, refunds it when `fn` returns `false`, saves and refreshes.
- Panels render into a fresh root on each refresh and update live regions marked `data-live`. Forms keep their edits in a draft and mark the panel as dirty.
- Interface code must not call `Math.random`, which would change the seeded world. Use `Y.PH.noise(key)` for stable visual variation.
- Glossary terms come from `D.GLOSSARY` and are rendered with `Y.W.term(label, key)`.

## Formatting

- HTML: two-space indentation, no blank lines, exactly one newline at the end.
- CSS: one declaration per line, two-space indentation, nested `@media` rules indented once more, one blank line between rules, exactly one newline at the end.
- JavaScript: two-space indentation, double quotes, semicolons, ES5 syntax.
- Every source file starts with the copyright and license header.

## Testing

The `tests` folder holds three scripts for Node.js (see [tests/README.md](../tests/README.md)):

```
node tests/headless.js
node tests/balance.js
node tests/browser.js
```

`headless.js` checks the game logic and exits with code 1 on a failure. `balance.js` runs a careful automated player through every scenario and difficulty. `browser.js` opens the game in Chromium through Playwright. Developer mode (see [developer-mode.md](developer-mode.md)) helps with manual testing.

## License

Copyright (C) 2026 miculpionier. GPL-3.0-or-later. Contributions are accepted under the same license.
