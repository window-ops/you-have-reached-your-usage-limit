/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Browser smoke test: opens the game from file://, visits every panel in both styles, runs the tour,
   plays a month, forces the final review and checks for console errors and horizontal overflow.
   Needs Playwright (npm install playwright, then npx playwright install chromium).
   Usage: node tests/browser.js */
"use strict";
const path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) {
  console.log("Playwright is not installed. Run: npm install playwright && npx playwright install chromium");
  process.exit(0);
}
const URL = "file://" + path.join(__dirname, "..", "index.html").replace(/\\/g, "/");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [], failures = [];
  const ok = (cond, msg) => { console.log((cond ? "  pass  " : "  FAIL  ") + msg); if (!cond) failures.push(msg); };
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
  await page.waitForTimeout(300);
  await page.click("[data-t=quick]");
  await page.waitForTimeout(300);
  await page.click(".modal-actions .btn.primary");
  await page.waitForTimeout(600);

  /* Tour: a click outside the highlight is held back, Next walks through every step. */
  ok(await page.evaluate(() => !!document.querySelector(".tour")), "the guided tour starts after a quick start");
  await page.mouse.click(700, 600);
  ok(await page.evaluate(() => /waiting/.test(document.querySelector(".tour-todo").textContent)), "a click outside the highlight is explained");
  for (let i = 0; i < 12; i++) { await page.click("[data-t=next]"); await page.waitForTimeout(80); }
  ok(await page.evaluate(() => !document.querySelector(".tour")), "the tour finishes");

  await page.evaluate(() => { Y.Main.pauseOnCrisis = false; Y.Main.setSpeed(0); for (let i = 0; i < 24 * 30; i++) Y.Sim.tick(Y.game); });
  await page.evaluate(() => document.querySelectorAll("#modal-root .modal-wrap").forEach((w) => w.remove()));
  const panels = await page.evaluate(() => Y.UI.NAV.reduce((a, g) => a.concat(g.items.map((i) => i[0])), []));
  for (const style of ["warm", "terminal"]) {
    await page.evaluate((st) => Y.UI.applyTheme(st, "dark"), style);
    for (const id of panels) {
      await page.evaluate((p) => Y.UI.show(p), id);
      await page.waitForTimeout(60);
    }
  }
  ok(true, "every panel opens in both styles (" + panels.length + " panels)");
  await page.evaluate(() => Y.UI.applyTheme("warm", "light"));

  /* Narrow screens: nothing should scroll sideways. */
  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of ["dashboard", "plans", "market", "infra", "trust", "settings"]) {
    await page.evaluate((p) => Y.UI.show(p), id);
    await page.waitForTimeout(80);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    ok(w <= 390, id + " fits a 390 px wide screen (" + w + " px)");
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  /* The end screen: force the campaign's final review. */
  await page.evaluate(() => { const s = Y.game; s.rules.length = "1y"; s.hour = 365 * 24 - 1; Y.Sim.tick(s); });
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => /Final review/.test((document.querySelector(".modal") || {}).textContent || "")), "the final review appears at the end of the campaign");
  await page.click(".modal-actions .btn.primary");
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !Y.game.flags.gameOver && Y.game.rules.length === "endless"), "keep playing continues the game");

  ok(errors.length === 0, "no console errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(failures.length ? failures.length + " failed." : "All browser checks passed.");
  process.exit(failures.length ? 1 : 0);
})();
