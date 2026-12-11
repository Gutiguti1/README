/*
 * Hover text scramble for elements marked data-scramble (plain text only).
 *
 * The real text never leaves the page. While the effect runs it is painted
 * transparent and an aria-hidden overlay draws one cell per character, each
 * pinned to that character's measured resting position. The element's box is
 * therefore untouched: nothing can change width, move a neighbour, or wrap,
 * and assistive tech, find-in-page and copy keep seeing the real text.
 */
(function () {
  "use strict";

  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz[]{}|\\/^_#%&*+=?<>";
  var REDRAW_MS = 33;
  var HOLD_MS = 280;
  var STEP_MS = 33;
  var JITTER_MS = 140;
  var MAX_MS = 1000;
  var POOL_SIZE = 14;

  if (!window.matchMedia || !window.requestAnimationFrame || !document.createRange) return;
  if (!window.CSS || !CSS.supports || !CSS.supports("-webkit-text-fill-color", "transparent")) return;

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var forcedColors = window.matchMedia("(forced-colors: active)");
  var widthCache = {};
  var canvas = null;

  /* Hover in only: a pointer already resting on a word when the page opens
     has not entered it, so entering counts only after the pointer has been
     seen moving on this page. That also covers the enter events browsers
     synthesise after a load, which arrive without any movement. */
  var pointerSeen = false;
  document.addEventListener("pointermove", function () { pointerSeen = true; }, { capture: true, passive: true });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) pointerSeen = false;
  });

  function glyphWidths(style) {
    var font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(" ");
    if (widthCache[font]) return widthCache[font];
    var widths = [];
    try {
      canvas = canvas || document.createElement("canvas").getContext("2d");
      canvas.font = font;
      for (var i = 0; i < GLYPHS.length; i++) widths.push(canvas.measureText(GLYPHS[i]).width);
    } catch (err) {
      widths = [];
    }
    if (!document.fonts || document.fonts.status === "loaded") widthCache[font] = widths;
    return widths;
  }

  /* The fonts are proportional, so each cell draws from the glyphs closest to
     its own letter's width, counting wider ones as three times further away. */
  function poolFor(width, widths) {
    if (!widths.length) return GLYPHS.split("");
    var ranked = [];
    for (var i = 0; i < GLYPHS.length; i++) {
      var extra = widths[i] - width;
      ranked.push({ glyph: GLYPHS[i], distance: extra > 0 ? extra * 3 : -extra });
    }
    ranked.sort(function (a, b) { return a.distance - b.distance; });
    return ranked.slice(0, POOL_SIZE).map(function (item) { return item.glyph; });
  }

  function keyboardFocused(node) {
    try {
      return node.matches(":focus-visible");
    } catch (err) {
      return true;
    }
  }

  function attach(el) {
    var overlay = null;
    var cells = [];
    var frameId = 0;
    var startedAt = 0;
    var lastDraw = 0;
    var inlinePosition = "";

    function build() {
      var node = el.firstChild;
      if (!node || node.nodeType !== 3 || el.childNodes.length !== 1) return false;

      var style = getComputedStyle(el);
      var widths = glyphWidths(style);
      var range = document.createRange();
      var text = node.data;
      var measured = [];
      var offset = 0;
      Array.from(text).forEach(function (ch) {
        var start = offset;
        offset += ch.length;
        if (/\s/.test(ch)) return;
        range.setStart(node, start);
        range.setEnd(node, offset);
        var rect = range.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) measured.push({ ch: ch, rect: rect });
      });
      if (!measured.length) return false;

      inlinePosition = el.style.position;
      if (style.position === "static") el.style.position = "relative";

      overlay = document.createElement("span");
      overlay.setAttribute("aria-hidden", "true");
      overlay.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;contain:layout;" +
        "pointer-events:none;-webkit-user-select:none;user-select:none;white-space:pre;" +
        "letter-spacing:0;text-indent:0;-webkit-text-fill-color:currentcolor";
      el.appendChild(overlay);
      var origin = overlay.getBoundingClientRect();

      cells = measured.map(function (item) {
        var cell = document.createElement("span");
        cell.style.cssText = "position:absolute;display:block;overflow:visible;" +
          "left:" + (item.rect.left - origin.left) + "px;top:" + (item.rect.top - origin.top) + "px;" +
          "width:" + item.rect.width + "px;height:" + item.rect.height + "px;" +
          "line-height:" + item.rect.height + "px";
        overlay.appendChild(cell);
        return { node: cell, ch: item.ch, pool: poolFor(item.rect.width, widths), shown: "", lockAt: 0, locked: false };
      });

      el.style.setProperty("-webkit-text-fill-color", "transparent");
      return true;
    }

    function stop() {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      if (!overlay) return;
      overlay.remove();
      overlay = null;
      cells = [];
      el.style.removeProperty("-webkit-text-fill-color");
      el.style.position = inlinePosition;
      if (!el.getAttribute("style")) el.removeAttribute("style");
    }

    function draw(now) {
      var elapsed = now - startedAt;
      var pending = 0;
      cells.forEach(function (cell) {
        if (cell.locked) return;
        if (elapsed >= cell.lockAt) {
          cell.locked = true;
          cell.node.style.textAlign = "left";
          cell.node.textContent = cell.ch;
          return;
        }
        var glyph;
        do {
          glyph = cell.pool[Math.floor(Math.random() * cell.pool.length)];
        } while (glyph === cell.shown && cell.pool.length > 1);
        cell.shown = glyph;
        cell.node.textContent = glyph;
        pending++;
      });
      return pending;
    }

    function frame(now) {
      if (now - lastDraw >= REDRAW_MS - 4) {
        lastDraw = now;
        if (!draw(now)) {
          stop();
          return;
        }
      }
      frameId = requestAnimationFrame(frame);
    }

    function play() {
      if (reducedMotion.matches || forcedColors.matches) return;
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      if (!overlay && !build()) return;

      var step = Math.min(STEP_MS, (MAX_MS - HOLD_MS - JITTER_MS) / cells.length);
      cells.forEach(function (cell, index) {
        cell.locked = false;
        cell.node.style.textAlign = "center";
        cell.lockAt = HOLD_MS + index * step + Math.random() * JITTER_MS;
      });
      startedAt = lastDraw = performance.now();
      draw(startedAt);
      frameId = requestAnimationFrame(frame);
    }

    var trigger = el.closest("a, button") || el;
    trigger.addEventListener("pointerenter", function (event) {
      if (pointerSeen && event.pointerType !== "touch") play();
    });
    trigger.addEventListener("focus", function () {
      if (keyboardFocused(trigger)) play();
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-scramble]"), attach);
})();
