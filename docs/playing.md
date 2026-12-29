# Playing the game

## Starting

The title screen offers Continue (when a save exists), Quick start, New game, Load save file, How to play, Terms of Service, and About and license. Quick start asks only for a company name and whether to show the tour, then starts the Scale-up scenario with normal rules. The game starts paused, and users hold their complaints for the first three in-game days. The guided tour is interactive: some steps ask you to click the highlighted part (a dotted number, a speed, a panel, a plan, a tab) before it moves on, and other clicks wait until the tour ends or you skip the step. The appearance controls at the bottom choose a style (warm or terminal) and a mode (light, dark or system).

The fictional Terms of Service are available from the title screen and Settings.

A new game is set up in four steps:

1. **Company**: name and appearance.
2. **Scenario**: Seed startup, Scale-up, Incumbent, Blank slate, Sandbox or Custom start.
3. **Rules**: action budget, whether action credits can be bought, world events, rival progress, starting speed, lose conditions, sectors served, start date and random seed.
4. **Review**: a summary of every choice.

| Scenario | Start |
| --- | --- |
| Seed startup | Little cash, one small data center, a few hundred thousand users |
| Scale-up | Over a million users and a decent runway |
| Incumbent | A large user base, high costs and a big support backlog |
| Blank slate | An empty company: one base model, no plans, no users, no staff, no GPUs |
| Sandbox | Plenty of cash, no lose conditions, no action budget |
| Custom start | Your own cash, GPUs, users, reputation and staff |

Rule presets (Relaxed, Normal, Hard, Sandbox) fill in the rules; changing any rule makes them custom. Rules can be changed later in Settings. The scenario, seed and start date cannot.

## The screen

- **Top bar**: menu toggle, company and date, speed controls, key figures (some hide on narrow screens), your usage meter with a link to plans and credits, the developer button (only in developer mode), notifications and the live feed toggle.
- **Sidebar**: panels grouped into Business, Product, Operations, Community and Game. A dot marks a panel with unsaved edits; a thin bar under Research shows the project in progress. Drag the sidebar's right edge or the feed's left edge to resize them; double-click the edge to reset.
- **Main area**: the current panel. Cards can be collapsed with the Hide button; the game remembers which. On the dashboard, drag a card by its handle (or press the arrow keys on the handle) to rearrange it; Reset layout restores the original order. Cards with several groups, such as Goals, show them as tabs.
- **Live feed**: short fictional posts from users, colored by cause. On screens 1250 px wide or narrower it starts as a one-line strip with the newest post; Show opens it and the choice is remembered.

Words and numbers with a dotted underline open a short explanation when clicked. Toasts and notifications open the event behind them; event log entries expand in place when clicked.

## Time

One tick is one in-game hour; at 1x a tick lasts two seconds. Speeds are 0.5x, 1x, 2x, 4x and 8x. Keyboard: Space pauses or resumes, key 0 selects 0.5x, keys 1 to 4 select 1x, 2x, 4x and 8x, and Escape closes the top dialog or opens the pause menu. Settings, Help and legal, Keyboard shortcuts lists them all.

## Your own usage limit

Changes you apply cost actions from a budget that covers 30 in-game days, counted from the start of the game. The reset is the only point where it refills. The budget is set at each reset and stays the same until the next one:

```
base 40 × load multiplier × player plan multiplier × rules multiplier
```

The load multiplier comes from the average compute load over the previous window: ×1.25 below 60%, ×1.0 below 85%, ×0.8 below 100%, ×0.6 below 120%, ×0.45 above. Routine changes cost one action; bigger decisions cost two or three (see the table in [panels.md](panels.md)). Costs are fixed, and buttons stay disabled while a form has nothing new to apply.

When the budget runs out the game shows "You have reached your usage limit". You can wait (the game fast-forwards to the reset date), buy credits, or change your player plan.

| Player plan | Multiplier | Cost per month |
| --- | --- | --- |
| Free | ×1 | none |
| Pro | ×1.6 | €400k |
| Max | ×3 | €1.5M |
| Ultra | ×6 | €4.5M |

The base of 40 actions covers what an active player needs in a window (research, training, releases, rentals, plan, classifier and staffing edits) with little room to spare, so each window asks for priorities. Plan prices above are for a company of Scale-up size; they and credit prices scale with company size, from half for a small lab to three times for a giant, like fines.

Credits (about €60k per action at Scale-up size) are bought once, in packs of 5, 10, 25 or 50 actions or a custom amount, valid for 7, 14 or 30 days. Larger packs cost less per action; longer validity costs more. Credits are used only once the window budget is spent, and the top bar shows them separately. The rule "Allow buying action credits" (new game or Settings) turns them off.

Settings, Rules can warn before an action would leave fewer than 5 or 10 actions, or 20% of the budget, until the reset (once per window by default). A player plan upgrade applies at once. A downgrade is scheduled for the next reset, so the larger budget and its fee both last until then.

Free: viewing panels, speed, saving, exporting, renaming, switching the player plan, buying credits and answering decision dialogs.

## Endings

A game runs for 1 year, 2 years or endlessly, as chosen at the start or in Settings. You can win early by a public listing, an acquisition or leading the market with a strong safety commitment; you lose on bankruptcy, compute collapse or zero reputation if those lose conditions are on, each announced by a last warning. Every ending shows a report card, a comparison with the rivals and a timeline of key decisions. After a win or the final review you can keep playing.

## Accessibility

Settings, Accessibility offers a colorblind-safe palette for charts and good and bad colors, a motion setting (follow the system, reduced or full) and optional sound effects. Every control works with the keyboard, focus stays inside an open dialog, and charts contain a text summary for screen readers.

## Saving

The game autosaves every in-game day and after every action. By default it uses `sessionStorage`, which the browser clears when the tab closes. Settings can switch to `localStorage`. Saves can be exported and imported as JSON files. A saved game opens running by default; "Open saved games paused" on the title screen, or "When a saved game opens" in Settings, opens it paused instead. A new game uses the starting speed chosen at setup (Paused is one of the choices), and Quick start always begins paused. If the browser refuses to store the game (full or blocked storage, as in some private windows), the game says so once and offers to export the save. If an unexpected error ever occurs, the game pauses, saves and explains what happened, with the option to continue or export. If you try to leave without having been told about `localStorage`, the browser asks for confirmation and the game explains the option if you stay.
