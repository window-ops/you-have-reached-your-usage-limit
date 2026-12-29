/* You have reached your usage limit
   Copyright (C) 2026 miculpionier
   This program is free software: you can redistribute it and/or modify it under the terms of the
   GNU General Public License as published by the Free Software Foundation, either version 3 of the
   License, or (at your option) any later version. See LICENSE. */

/* Shared interface widgets: glossary terms, choice cards with a custom value, tabs, presets,
   balanced grids, collapsible cards and icons. */
(function () {
  "use strict";
  var Y = window.Y, D = Y.D, U = Y.U;
  var W = (Y.W = {});
  var esc = U.esc;

  /* ---------- Glossary terms: dotted links that open the full meaning ---------- */
  W.term = function (label, key, text) {
    var t = text || D.GLOSSARY[key] || "";
    if (!t) return esc(label);
    return '<span class="term" role="button" tabindex="0" data-term-text="' + esc(t) + '">' + esc(label) + "</span>";
  };
  var pop = null;
  W.closeTerm = function () { if (pop) { pop.remove(); pop = null; } };
  W.openTerm = function (btn) {
    W.closeTerm();
    pop = document.createElement("div");
    pop.className = "term-pop";
    pop.setAttribute("role", "tooltip");
    pop.innerHTML = "<strong>" + esc(btn.textContent) + "</strong><p>" + esc(btn.getAttribute("data-term-text")) + "</p>";
    document.body.appendChild(pop);
    pop._for = btn;
    if (W.prettyEngine) W.prettyEngine(pop);
    W.placeTerm();
  };
  /* Keeps the explanation next to its word when the page scrolls or resizes; it closes once the word is gone or out of view. */
  W.placeTerm = function () {
    if (!pop) return;
    var btn = pop._for;
    /* Live updates draw words again: follow the redrawn word with the same explanation nearest to the old place. */
    if (btn && !btn.isConnected) {
      var txt = btn.getAttribute("data-term-text"), old = pop._rect, best = null, bd = Infinity;
      document.querySelectorAll(".term").forEach(function (el) {
        if (el.getAttribute("data-term-text") !== txt) return;
        var q = el.getBoundingClientRect(), d = old ? Math.abs(q.left - old.left) + Math.abs(q.top - old.top) : 0;
        if (d < bd) { bd = d; best = el; }
      });
      btn = pop._for = best;
    }
    if (!btn) { W.closeTerm(); return; }
    var r = btn.getBoundingClientRect();
    pop._rect = r;
    if (!r.width || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) { W.closeTerm(); return; }
    pop.style.maxWidth = Math.min(320, window.innerWidth - 16) + "px";
    var w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
    var top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  };
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".term");
    if (b) {
      ev.preventDefault();
      ev.stopPropagation();
      if (pop && pop._for === b) W.closeTerm(); else W.openTerm(b);
      return;
    }
    if (pop && !ev.target.closest(".term-pop")) W.closeTerm();
  }, true);
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && pop) { W.closeTerm(); ev.termClosed = true; return; }
    var t = ev.target && ev.target.classList && ev.target.classList.contains("term") ? ev.target : null;
    if (t && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      if (pop && pop._for === t) W.closeTerm(); else W.openTerm(t);
    }
  });
  window.addEventListener("scroll", function () { W.placeTerm(); }, true);
  window.addEventListener("resize", function () { W.placeTerm(); });

  /* ---------- Choice cards with an optional custom value ----------
     opts: [{ value, label, sub }]; custom: { label, min, max, step, unit, value } */
  W.choices = function (name, opts, selected, custom, layout) {
    var isCustom = custom && !opts.some(function (o) { return String(o.value) === String(selected); });
    /* layout: "row" puts the detail on the right of each card; "seg" keeps short option sets on one row. */
    var min = layout === "row" ? 200 : layout === "seg" ? 84 : 150;
    var html = '<div class="pick bal' + (layout === "row" ? " inline" : layout === "seg" ? " seg-pick" : "") + '" data-pick="' + esc(name) + '" data-min="' + min + '">' + opts.map(function (o) {
      var on = !isCustom && String(o.value) === String(selected);
      var short = o.sub && String(o.sub).replace(/<[^>]*>/g, "").length <= 12;
      return '<button type="button" class="pick-item' + (on ? " on" : "") + (o.sub ? (short ? " short" : "") : " bare") + (o.disabled ? '" disabled title="' + esc(o.disabled) : "") + '" data-value="' + esc(o.value) + '" aria-pressed="' + on + '">' +
        '<span class="pick-label">' + esc(o.label) + "</span>" + (o.sub ? '<span class="pick-sub">' + o.sub + "</span>" : "") + "</button>";
    }).join("");
    if (custom) {
      html += '<label class="pick-item pick-custom' + (isCustom ? " on" : "") + '"><span class="pick-label">' + esc(custom.label || "Custom") + "</span>" +
        '<span class="pick-sub"><input type="number" class="num" data-custom="' + esc(name) + '" min="' + custom.min + '" max="' + custom.max + '" step="' + (custom.step || 1) + '" value="' + (isCustom ? selected : (custom.value !== undefined ? custom.value : "")) + '"> ' + esc(custom.unit || "") + "</span></label>";
    }
    return html + "</div>";
  };
  W.pickValue = function (root, name) {
    var box = root.querySelector('[data-pick="' + name + '"]');
    if (!box) return null;
    var on = box.querySelector(".pick-item.on");
    if (on && on.classList.contains("pick-custom")) { var v = +on.querySelector("input").value; return isFinite(v) ? v : null; }
    return on ? on.getAttribute("data-value") : null;
  };
  document.addEventListener("click", function (ev) {
    var it = ev.target.closest && ev.target.closest(".pick-item");
    if (!it) return;
    var box = it.closest("[data-pick]");
    box.querySelectorAll(".pick-item").forEach(function (x) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
    it.classList.add("on");
    it.setAttribute("aria-pressed", "true");
    box.dispatchEvent(new CustomEvent("pick", { bubbles: true, detail: { name: box.getAttribute("data-pick") } }));
  });
  document.addEventListener("focusin", function (ev) {
    if (ev.target.matches && ev.target.matches("[data-custom]")) {
      var item = ev.target.closest(".pick-item");
      if (!item.classList.contains("on")) item.click();
    }
  });
  document.addEventListener("input", function (ev) {
    if (ev.target.matches && ev.target.matches("[data-custom]")) {
      var box = ev.target.closest("[data-pick]");
      box.dispatchEvent(new CustomEvent("pick", { bubbles: true, detail: { name: box.getAttribute("data-pick") } }));
    }
  });

  /* ---------- Preset bar: one-click starting points for a form ---------- */
  W.presetBar = function (name, presets, label) {
    return '<div class="presets" data-presets="' + esc(name) + '"><span class="presets-label">' + esc(label || "Presets") + "</span>" +
      presets.map(function (p) { return '<button type="button" class="chip" data-preset="' + esc(p.id) + '"' + (p.desc ? ' title="' + esc(p.desc) + '"' : "") + ">" + esc(p.name) + "</button>"; }).join("") + "</div>";
  };

  /* ---------- Tabs ---------- */
  W.tabState = {};
  W.tabs = function (id, tabs, fallback) {
    var active = W.tabState[id] && tabs.some(function (t) { return t.id === W.tabState[id]; }) ? W.tabState[id] : (fallback || tabs[0].id);
    W.tabState[id] = active;
    return '<div class="tabs" role="tablist" data-tabs="' + esc(id) + '">' + tabs.map(function (t) {
      return '<button type="button" role="tab" class="tab' + (t.id === active ? " on" : "") + '" aria-selected="' + (t.id === active) + '" data-tab="' + esc(t.id) + '">' +
        (t.busy ? '<span class="busy-dot" title="In progress" aria-label="In progress"></span>' : "") + esc(t.label) +
        (t.badge ? ' <span class="badge">' + esc(t.badge) + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  };
  W.activeTab = function (id) { return W.tabState[id]; };
  /* Local tabs switch panes in place so unsaved form edits survive. */
  W.localTabs = function (id, tabs) {
    return W.tabs(id, tabs).replace('data-tabs="', 'data-local="1" data-tabs="');
  };
  W.pane = function (tabsId, id, html) {
    return '<div class="tab-pane" data-pane-of="' + esc(tabsId) + '" data-pane="' + esc(id) + '"' + (W.tabState[tabsId] === id ? "" : " hidden") + ">" + html + "</div>";
  };
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("[data-tab]");
    if (!t) return;
    var box = t.closest("[data-tabs]"), id = box.getAttribute("data-tabs"), tab = t.getAttribute("data-tab");
    W.tabState[id] = tab;
    if (box.hasAttribute("data-local")) {
      box.querySelectorAll("[data-tab]").forEach(function (b) { var on = b === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
      document.querySelectorAll('[data-pane-of="' + id + '"]').forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== tab; });
      var host = document.querySelector('[data-pane-of="' + id + '"][data-pane="' + tab + '"]');
      if (host) W.balance(host);
      if (Y.UI && Y.UI.redrawCharts) Y.UI.redrawCharts();
      return;
    }
    if (Y.UI && Y.UI.refresh) Y.UI.refresh();
  });

  /* ---------- Balanced grids: 4 items as 2x2, 6 as 3x2, 9 as 3x3 ---------- */
  W.colsFor = function (n, maxFit) {
    maxFit = Math.max(1, Math.min(n, maxFit || 1));
    for (var c = maxFit; c >= 2; c--) if (n % c === 0) return c;
    if (maxFit === 1 || n === 1) return 1;
    /* Prime counts: fill rows as evenly as possible. */
    return Math.ceil(n / Math.ceil(n / maxFit));
  };
  W.balanceOne = function (el) {
    var n = el.querySelectorAll(":scope > :not(.wide)").length;
    if (!n) return;
    var min = +(el.getAttribute("data-min") || 220), gap = 12;
    var width = el.clientWidth || 0;
    var fit = Math.max(1, Math.floor((width + gap) / (min + gap)));
    var maxCols = +(el.getAttribute("data-max") || 99);
    var cols = W.colsFor(n, Math.min(fit, maxCols));
    if (String(cols) !== el.style.getPropertyValue("--cols")) el.style.setProperty("--cols", cols);
    if (W.isCardGrid(el)) W.pack(el);
  };
  /* Flexible card grids: with two or more columns, each card spans as many small rows as its height needs,
     so cards fill the space below shorter neighbors (like a masonry layout) and keep their reading order. */
  W.isCardGrid = function (el) {
    if (el.hasAttribute("data-masonry")) return true;
    var kids = el.children;
    if (kids.length < 2) return false;
    for (var i = 0; i < kids.length; i++) if (!kids[i].classList.contains("card")) return false;
    return true;
  };
  var PACK_UNIT = 2;
  W.pack = function (el) {
    var cs = getComputedStyle(el), kids = Array.prototype.slice.call(el.children);
    var cols = cs.gridTemplateColumns.split(" ").filter(Boolean).length;
    if (cols < 2) {
      el.classList.remove("packed");
      kids.forEach(function (k) { k.style.gridRowEnd = ""; });
      return;
    }
    if (!el.classList.contains("packed")) el.classList.add("packed");
    var gap = parseFloat(cs.columnGap) || 14;
    kids.forEach(function (k) {
      if (k.classList.contains("dragging")) return;
      var span = "span " + Math.max(1, Math.ceil((k.getBoundingClientRect().height + gap) / PACK_UNIT));
      if (k.style.gridRowEnd !== span) k.style.gridRowEnd = span;
      if (packRo && !k._packed) { packRo.observe(k); k._packed = true; }
    });
    if (typeof MutationObserver !== "undefined" && !el._packMo) {
      el._packMo = new MutationObserver(function () { schedule(el); });
      el._packMo.observe(el, { childList: true });
    }
  };
  var pending = [];
  var schedule = function (el) {
    if (pending.indexOf(el) >= 0) return;
    pending.push(el);
    if (pending.length === 1) window.requestAnimationFrame(function () { var list = pending; pending = []; list.forEach(function (g) { if (g.isConnected) W.pack(g); }); });
  };
  var packRo = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function (entries) {
    entries.forEach(function (en) { var g = en.target.parentElement; if (g && g.classList.contains("packed")) schedule(g); });
  }) : null;
  var ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function (entries) {
    window.requestAnimationFrame(function () { entries.forEach(function (en) { W.balanceOne(en.target); }); });
  }) : null;
  W.balance = function (root) {
    (root || document).querySelectorAll(".bal, .form-grid, [data-masonry]").forEach(function (el) {
      W.balanceOne(el);
      if (ro && !el._observed) { ro.observe(el); el._observed = true; }
    });
  };

  /* ---------- Sortable cards (drag by the handle, or use the arrow keys on it) ---------- */
  W.SORT_KEY = "yhrul.sort";
  W.sorts = (function () { try { return JSON.parse(localStorage.getItem(W.SORT_KEY) || "{}"); } catch (e) { return {}; } })();
  var saveSorts = function () { try { localStorage.setItem(W.SORT_KEY, JSON.stringify(W.sorts)); } catch (e) { /* ignore */ } };
  /* The saved order for a list of ids: unknown ids are dropped and new ones keep their default place. */
  W.sortOrder = function (key, defaults) {
    var saved = (W.sorts[key] || []).filter(function (id) { return defaults.indexOf(id) >= 0; });
    defaults.forEach(function (id, i) { if (saved.indexOf(id) < 0) saved.splice(Math.min(i, saved.length), 0, id); });
    return saved;
  };
  W.resetSort = function (key) { delete W.sorts[key]; saveSorts(); };
  W.sortable = function (root) {
    (root || document).querySelectorAll("[data-sortable]").forEach(function (box) {
      var key = box.getAttribute("data-sortable");
      var save = function () {
        W.sorts[key] = Array.prototype.map.call(box.querySelectorAll(":scope > [data-sort-id]"), function (x) { return x.getAttribute("data-sort-id"); });
        saveSorts();
      };
      box.querySelectorAll(":scope > [data-sort-id]").forEach(function (item) {
        var head = item.querySelector(":scope > .card-head") || item;
        if (head.querySelector(":scope > .drag-handle")) return;
        var title = (item.querySelector("h2") || {}).textContent || "card";
        var h = document.createElement("button");
        h.type = "button";
        h.className = "drag-handle";
        h.title = "Drag to move. With the keyboard: arrow keys.";
        h.setAttribute("aria-label", "Move " + title);
        h.innerHTML = W.icon("grip");
        head.insertBefore(h, head.firstChild);
        h.addEventListener("keydown", function (ev) {
          var back = ev.key === "ArrowUp" || ev.key === "ArrowLeft", fwd = ev.key === "ArrowDown" || ev.key === "ArrowRight";
          if (!back && !fwd) return;
          ev.preventDefault();
          if (back && item.previousElementSibling) box.insertBefore(item, item.previousElementSibling);
          else if (fwd && item.nextElementSibling) box.insertBefore(item, item.nextElementSibling.nextElementSibling);
          save();
          h.focus();
        });
        h.addEventListener("pointerdown", function (ev) {
          if (ev.button !== 0) return;
          ev.preventDefault();
          var r = item.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
          var scroller = box.closest(".main") || document.scrollingElement;
          var ph = document.createElement("div");
          ph.className = "sort-placeholder" + (item.classList.contains("dash-wide") ? " dash-wide" : "");
          ph.style.height = r.height + "px";
          /* The placeholder takes the card's packed span at once, so the grid never shows it collapsed for a frame. */
          ph.style.gridRowEnd = item.style.gridRowEnd;
          box.insertBefore(ph, item);
          var lastX = null, lastY = null;
          item.classList.add("dragging");
          item.style.width = r.width + "px";
          item.style.left = r.left + "px";
          item.style.top = r.top + "px";
          h.setPointerCapture(ev.pointerId);
          var move = function (e) {
            item.style.left = (e.clientX - dx) + "px";
            item.style.top = (e.clientY - dy) + "px";
            var sr = scroller.getBoundingClientRect ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
            if (e.clientY < sr.top + 48) scroller.scrollTop -= 14;
            else if (e.clientY > sr.bottom - 48) scroller.scrollTop += 14;
            var under = document.elementFromPoint(e.clientX, e.clientY);
            var target = under && under.closest ? under.closest("[data-sort-id]") : null;
            if (!target || target === item || target.parentNode !== box) return;
            var tr = target.getBoundingClientRect();
            var sameRow = e.clientY > tr.top && e.clientY < tr.bottom && !target.classList.contains("dash-wide");
            var before = sameRow ? e.clientX < tr.left + tr.width / 2 : e.clientY < tr.top + tr.height / 2;
            var ref = before ? target : target.nextSibling;
            if (ref === ph || ph.nextSibling === ref) return;
            /* Moving the placeholder shifts the cards under the pointer; wait for a real move before the next change,
               so it does not bounce between two places. */
            if (lastX !== null && Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 32) return;
            box.insertBefore(ph, ref);
            lastX = e.clientX; lastY = e.clientY;
          };
          var end = function () {
            h.removeEventListener("pointermove", move);
            h.removeEventListener("pointerup", end);
            h.removeEventListener("pointercancel", end);
            box.insertBefore(item, ph);
            ph.remove();
            item.classList.remove("dragging");
            item.style.width = item.style.left = item.style.top = "";
            save();
          };
          h.addEventListener("pointermove", move);
          h.addEventListener("pointerup", end);
          h.addEventListener("pointercancel", end);
        });
      });
    });
  };

  /* ---------- Collapsible cards ---------- */
  W.COLLAPSE_KEY = "yhrul.collapsed";
  W.collapsed = (function () { try { return JSON.parse(localStorage.getItem(W.COLLAPSE_KEY) || "{}"); } catch (e) { return {}; } })();
  W.enhanceCards = function (root, scope) {
    root.querySelectorAll(".card").forEach(function (card) {
      if (card.classList.contains("no-collapse") || card.querySelector(":scope > .card-head")) return;
      var head = card.firstElementChild;
      if (!head) return;
      var h2 = head.matches("h2") ? head : head.querySelector(":scope > h2");
      if (!h2) return;
      var key = scope + ":" + h2.textContent.trim();
      var wrap = document.createElement("div");
      wrap.className = "card-head";
      card.insertBefore(wrap, head);
      wrap.appendChild(head);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "collapse-btn";
      wrap.appendChild(btn);
      var set = function (c) {
        card.classList.toggle("collapsed", c);
        btn.setAttribute("aria-expanded", String(!c));
        btn.textContent = c ? "Show" : "Hide";
      };
      set(!!W.collapsed[key]);
      btn.addEventListener("click", function () {
        var c = !card.classList.contains("collapsed");
        if (c) W.collapsed[key] = true; else delete W.collapsed[key];
        try { localStorage.setItem(W.COLLAPSE_KEY, JSON.stringify(W.collapsed)); } catch (e) { /* ignore */ }
        set(c);
        W.balance(card);
        if (!c && Y.UI && Y.UI.redrawCharts) Y.UI.redrawCharts();
      });
    });
  };

  /* ---------- Icons: SVG files in the icons folder, recolored by CSS for each theme ---------- */
  W.icon = function (name) {
    return '<img class="icon" src="icons/' + esc(name) + '.svg" width="16" height="16" alt="" aria-hidden="true">';
  };
  /* Program logo: a usage ring that is nearly full. */
  W.logo = function (size) {
    size = size || 24;
    return '<span class="logo-mark" style="width:' + size + "px;height:" + size + 'px" aria-hidden="true"><img src="icons/logo.svg" alt="" width="' + size + '" height="' + size + '"></span>';
  };

  /* ---------- "All" checkboxes: data-all holds a selector for the boxes it controls ---------- */
  W.allBox = function (selector, label) {
    var l = label === undefined ? "All" : label;
    return '<label class="check all"' + (l ? "" : ' title="Select all"') + '><input type="checkbox" data-all="' + esc(selector) + '"' + (l ? "" : ' aria-label="Select all"') + ">" + (l ? " " + esc(l) : "") + "</label>";
  };
  W.syncAll = function (root) {
    (root || document).querySelectorAll("[data-all]").forEach(function (all) {
      var scope = all.closest("fieldset, .all-scope, table") || document;
      var boxes = Array.prototype.filter.call(scope.querySelectorAll(all.getAttribute("data-all")), function (b) { return !b.disabled; });
      var on = boxes.filter(function (b) { return b.checked; }).length;
      all.checked = boxes.length > 0 && on === boxes.length;
      all.indeterminate = on > 0 && on < boxes.length;
      all.disabled = boxes.length === 0;
    });
  };
  document.addEventListener("change", function (ev) {
    var t = ev.target;
    if (!t.matches) return;
    if (t.matches("[data-all]")) {
      var scope = t.closest("fieldset, .all-scope, table") || document;
      scope.querySelectorAll(t.getAttribute("data-all")).forEach(function (b) {
        if (b.disabled || b.checked === t.checked) return;
        b.checked = t.checked;
        b.dispatchEvent(new Event("change", { bubbles: true }));
        b.dispatchEvent(new Event("input", { bubbles: true }));
      });
      W.syncAll(scope === document ? document : scope);
    } else if (t.type === "checkbox") {
      W.syncAll(t.closest("fieldset, .all-scope, table") || document);
    }
  });

  /* ---------- Pretty text wrapping ----------
     Browsers with text-wrap: pretty do it in CSS. Elsewhere (Firefox) a small engine keeps the last
     two words of a paragraph together, so no line ends with a single short word. */
  W.prettyNative = typeof CSS !== "undefined" && CSS.supports && CSS.supports("text-wrap-style", "pretty");
  W.prettyOn = function () { return document.body.getAttribute("data-pretty") !== "off"; };
  var PRETTY_SEL = "p, li, dt, td, th, label, legend, h1, h2, h3, h4, .lede, .tagline, .post-text, .pick-sub, .pick-label, .hint, .note, .toast, .log-row, .tour-text, .term-pop strong";
  W.prettyEngine = function (root) {
    if (W.prettyNative || !W.prettyOn()) return;
    (root || document.body).querySelectorAll(PRETTY_SEL).forEach(function (el) {
      if (el.closest("input, textarea, select")) return;
      var text = el.textContent;
      if (text.length < 40 || el.getAttribute("data-pw") === text) return;
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), node, last = null;
      while ((node = walker.nextNode())) if (/\S/.test(node.nodeValue)) last = node;
      if (!last) return;
      var v = last.nodeValue.replace(/\s+$/, ""), i = v.lastIndexOf(" ");
      if (i > 0 && v.length - i <= 14) last.nodeValue = v.slice(0, i) + "\u00a0" + v.slice(i + 1) + last.nodeValue.slice(v.length);
      el.setAttribute("data-pw", el.textContent);
    });
  };
  /* Definitions (dd): a single word left alone on the last line is lifted to the line above by tightening
     the spacing a little, never enough to be seen. When it still does not fit, the word before it moves down
     with it, so no word is left alone on a line. */
  var STEPS = [[-0.02, -0.004], [-0.035, -0.008], [-0.05, -0.012]];
  var textNodes = function (el) {
    var out = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = walker.nextNode())) if (/\S/.test(n.nodeValue)) out.push(n);
    return out;
  };
  /* True when the last word sits on a line of its own. */
  var orphaned = function (el) {
    var nodes = textNodes(el);
    if (!nodes.length) return false;
    var last = nodes[nodes.length - 1], v = last.nodeValue.replace(/\s+$/, ""), start = v.search(/\S+$/);
    if (start < 0) return false;
    var r1 = document.createRange();
    r1.setStart(last, start); r1.setEnd(last, v.length);
    var prevNode = last, prevIdx = start - 1;
    while (prevNode) {
      var pv = prevNode === last ? v.slice(0, Math.max(0, prevIdx + 1)) : prevNode.nodeValue;
      var m = pv.search(/\S\s*$/);
      if (m >= 0) { prevIdx = m; break; }
      var i = nodes.indexOf(prevNode);
      prevNode = i > 0 ? nodes[i - 1] : null;
    }
    if (!prevNode) return false;
    var r2 = document.createRange();
    r2.setStart(prevNode, prevIdx); r2.setEnd(prevNode, prevIdx + 1);
    var a = r1.getClientRects()[0], b = r2.getClientRects()[0];
    return !!(a && b && a.top > b.top + 2);
  };
  W.liftOrphans = function (root) {
    var all = (root || document.body).querySelectorAll("dd");
    if (!W.prettyOn()) {
      all.forEach(function (el) {
        if (!el._lift) return;
        el.style.wordSpacing = ""; el.style.letterSpacing = ""; el._lift = null;
        if (el._nbsp) { var ns = textNodes(el), ln = ns[ns.length - 1]; if (ln) ln.nodeValue = ln.nodeValue.replace(/\u00a0(\S+\s*)$/, " $1"); el._nbsp = false; }
      });
      return;
    }
    all.forEach(function (el) {
      if (!el.offsetParent) return;
      var key = el.textContent + "|" + el.clientWidth;
      if (el._lift === key) return;
      el.style.wordSpacing = ""; el.style.letterSpacing = "";
      el._lift = key;
      if (!orphaned(el)) return;
      for (var i = 0; i < STEPS.length; i++) {
        el.style.wordSpacing = STEPS[i][0] + "em";
        el.style.letterSpacing = STEPS[i][1] + "em";
        if (!orphaned(el)) return;
      }
      el.style.wordSpacing = ""; el.style.letterSpacing = "";
      /* Fallback: bind the last two words with a no-break space. */
      var nodes = textNodes(el), last = nodes[nodes.length - 1], v = last.nodeValue, end = v.replace(/\s+$/, "").length;
      var sp = v.slice(0, end).search(/\s\S+$/);
      if (sp > 0) { last.nodeValue = v.slice(0, sp) + "\u00a0" + v.slice(sp + 1); el._nbsp = true; el._lift = el.textContent + "|" + el.clientWidth; }
    });
  };
  var prettyQueued = false;
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(function () {
      if (prettyQueued || !W.prettyOn()) return;
      prettyQueued = true;
      window.requestAnimationFrame(function () {
        prettyQueued = false;
        if (!W.prettyNative) W.prettyEngine();
        W.liftOrphans();
      });
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: false });
    window.addEventListener("resize", function () { window.requestAnimationFrame(function () { W.liftOrphans(); }); });
  }
})();
