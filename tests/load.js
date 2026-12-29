/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Loads the game logic (js/core, in the order index.html uses) into Node, without a browser. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

function load() {
  global.window = global;
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const files = Array.from(html.matchAll(/<script src="(js\/core\/[^"]+)"/g)).map((m) => m[1]);
  files.forEach((f) => require(path.join(ROOT, f)));
  return global.Y;
}

/* A new game with a fixed seed, so results repeat. */
function newGame(Y, preset, rulesPreset, seed, extra) {
  const r = Y.State.defaultRules(rulesPreset || "normal");
  r.seed = seed === undefined ? 12345 : seed;
  Object.assign(r, extra || {});
  return Y.State.newGame({ preset: preset || "scale", company: "Test Lab", rules: r });
}

function days(Y, s, n) {
  for (let i = 0; i < n * 24 && !s.flags.gameOver; i++) Y.Sim.tick(s);
}

module.exports = { ROOT, load, newGame, days };
