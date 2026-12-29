You have reached your usage limit
=================================

Version 1.0 beta, the first release.

A browser game about running a resource-intensive AI company. You design
subscription plans and their usage limits (rolling windows or a flat fee),
run promotions and usage resets, tune classifiers, sampling and per-model
system prompts, train and release models in tiered generations, publish
open weights, rent and build compute, write help articles, and read what
users say about all of it. Your own decisions are rate-limited as well.

The game is a satire of restrictive usage limits. All companies, products,
users and posts in it are fictional.

A game runs for a 1-year or 2-year campaign, or endlessly. You win by a
public listing, an acquisition, or leading the market with a strong
safety commitment, and lose on bankruptcy, compute collapse or zero
reputation. Every ending shows a report card.

How to play offline
-------------------
1. Unzip the archive anywhere on your computer.
2. Open index.html in a current browser (Firefox, Chrome, Edge or Safari),
   for example by double-clicking it.
3. Choose Quick start for a ready company and the guided tour.

Everything runs locally from the files in this folder, fonts included.
No server, installation, build step or network connection is needed.
Your game is saved in the browser tab; Settings can keep it on this
device or export it to a file.

The docs folder explains the game, the simulation, every panel, the
project layout and developer mode. The in-game Help panel covers the same
ground, and a guided tour runs on the first start.

Keyboard: Space pauses or resumes, key 0 selects 0.5x, keys 1 to 4 select
1x, 2x, 4x and 8x, and Escape closes the top dialog or opens the pause
menu. Settings, Help and legal, Keyboard shortcuts lists them all.

Files
-----
index.html     Page skeleton
css/           Fonts, themes (warm and terminal, light and dark), layout
js/core/       Simulation and game logic, no DOM access
js/ui/         Interface shell, widgets, charts, start screen, tour, dev tools
js/panels/     One file per sidebar group
js/main.js     Game loop and startup
docs/          Documentation in Markdown
tests/         Checks for the game logic, balance and browser (Node.js);
               see tests/README.md. Not needed to play.
fonts/         Source Serif 4, Inter and JetBrains Mono (WOFF2) and their
               SIL Open Font License 1.1 texts
LICENSE        GNU General Public License, version 3

License
-------
Copyright (C) 2026 miculpionier

This program is free software: you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the Free
Software Foundation, either version 3 of the License, or (at your option)
any later version.

This program is distributed in the hope that it will be useful, but WITHOUT
ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for
more details.

You should have received a copy of the GNU General Public License along
with this program. If not, see <https://www.gnu.org/licenses/>.
