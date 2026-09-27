/*
 * THE CINEMA - the film engine of "The Second World War, Month by Month".
 *
 * Plays a silent, subtitled period film for each war month on a 960x540 canvas,
 * treated as a 1940s release print (gate, weave, silver grain, mottle, flicker,
 * dust, splices, irises) and staged in the black-paper manner: light painted
 * onto darkness, silhouettes separated by value, haze and rim light.
 *
 * ES5, one IIFE, no dependencies, no network. Contract: SPEC.md section 9.
 * The analysis of twenty works behind the look, and the numbered rules cited
 * in the comments below (R1 ... R24), are in CINEMA-STYLE.md.
 */
(function () {
  'use strict';
  var WIN = window, DOC = WIN.document;
  if (!DOC || (WIN.CINEMA && WIN.CINEMA.version)) { return; }

  var VERSION = '3.0.0';
  var CW = 960, CH = 540, PI = Math.PI, TAU = PI * 2;
  var SERIF = 'Georgia, "Times New Roman", Times, serif';
  var MONO = '"Courier New", Courier, monospace';

  /* =====================================================================
   * 1. Small maths, hashing, noise
   * ===================================================================== */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function sstep(a, b, x) { var k = clamp((x - a) / ((b - a) || 1e-9), 0, 1); return k * k * (3 - 2 * k); }
  function fract(x) { return x - Math.floor(x); }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  var imul = Math.imul || function (a, b) {
    var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
    return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
  };
  /* integer hash -> [0,1) ; stable, so a frame drawn twice is drawn the same */
  function H(i) {
    var h = imul((i | 0) ^ 0x2c1b3c6d, 0x297a2d39);
    h = imul(h ^ (h >>> 15), 0x85ebca6b); h = imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function H2(i, j) { return H(imul(i | 0, 0x1f1f1f1f) ^ imul((j | 0) + 0x632be5ab, 0x5bd1e995)); }
  function RR(i, a, b) { return a + (b - a) * H(i); }
  function N1(x, s) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return lerp(H2(i, s), H2(i + 1, s), f); }
  function N2(x, y, s) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = H2(i + imul(j, 7919), s), b = H2(i + 1 + imul(j, 7919), s);
    var c = H2(i + imul(j + 1, 7919), s), d = H2(i + 1 + imul(j + 1, 7919), s);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  }
  function fbm1(x, s) { return N1(x, s) * 0.55 + N1(x * 2.13, s + 7) * 0.3 + N1(x * 4.37, s + 13) * 0.15; }
  function fbm2(x, y, s) { return N2(x, y, s) * 0.52 + N2(x * 2.1, y * 2.1, s + 5) * 0.3 + N2(x * 4.3, y * 4.3, s + 9) * 0.18; }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = imul(a ^ (a >>> 15), 1 | a);
      t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function strSeed(s) {
    var h = 2166136261, i; s = String(s);
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = imul(h, 16777619); }
    return h >>> 0;
  }

  /* colours are [r,g,b] arrays; strings are built only where drawn */
  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : Math.round(clamp(a, 0, 1) * 1000) / 1000) + ')';
  }
  function mixc(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  /* ---- tolerant parameter readers: every param optional, unknown ignored ---- */
  function isArr(v) { return Object.prototype.toString.call(v) === '[object Array]'; }
  function arr(v) { return v == null || v === false ? [] : (isArr(v) ? v : [v]); }
  function on(v) { return v === true || (typeof v === 'number' && v > 0) || (typeof v === 'string' && v !== '' && v !== 'false' && v !== '0' && v !== 'no'); }
  function cnt(v, dflt, whenTrue, mx) {
    var r;
    if (v === true) { r = whenTrue; } else if (v === false || v === null) { r = 0; }
    else if (typeof v === 'number' && isFinite(v)) { r = v; }
    else if (typeof v === 'string' && isFinite(parseFloat(v))) { r = parseFloat(v); }
    else if (isArr(v)) { r = v.length; } else { r = dflt; }
    return clamp(Math.round(r), 0, mx);
  }
  function lvl(v, dflt, mx) {
    var r = v === true ? Math.min(mx, Math.max(1, dflt || 1)) : (typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && isFinite(parseFloat(v)) ? parseFloat(v) : (v === false ? 0 : dflt)));
    return clamp(r, 0, mx);
  }
  function pick(v, list, d) { return (typeof v === 'string' && list.indexOf(v) >= 0) ? v : d; }
  function dirOf(v, d) { return (v === -1 || v === 'left' || v === '-1') ? -1 : ((v === 1 || v === 'right' || v === '1') ? 1 : d); }
  function T(v, lang) {
    if (v == null) { return ''; }
    if (typeof v === 'string' || typeof v === 'number') { return String(v); }
    if (typeof v === 'object') {
      var s = v[lang];
      if (typeof s !== 'string' || !s) { s = v.en || v.tr || ''; }
      return typeof s === 'string' ? s : '';
    }
    return '';
  }

  /* =====================================================================
   * 2. Canvases: one pool of named slots (no canvas is ever allocated per
   *    frame - R24), procedural film textures made once.
   * ===================================================================== */
  function mk(w, h) { var c = DOC.createElement('canvas'); c.width = w; c.height = h; return c; }
  var SLOTS = {};
  function slot(name, w, h) {
    var c = SLOTS[name], x;
    if (!c) { c = SLOTS[name] = mk(w, h); return c; }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; return c; }
    x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, w, h);
    return c;
  }

  var TEX = null;
  function greyTile(w, h, seed, fn) {
    var cv = mk(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, x, y, o, v;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        v = clamp(fn(x, y), 0, 255); o = (y * w + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    return cv;
  }
  function textures() {
    if (TEX) { return TEX; }
    TEX = { grain: [], mottle: [] };
    var k;
    /* R1: silver grain - clumped, neutral grey centre, for overlay compositing:
       mid-grey leaves the image untouched, so grain is texture and never fog */
    for (k = 0; k < 4; k++) {
      (function (k) {
        var r = rng(7001 + k * 131), cl = [], i;
        for (i = 0; i < 96 * 96; i++) { cl.push(r() + r() - 1); }
        TEX.grain.push(greyTile(192, 192, k, function (x, y) {
          var v = (r() + r() + r() - 1.5) * 0.8 + cl[(y >> 1) * 96 + (x >> 1)] * 0.62;
          return 128 + v * 74;
        }));
      })(k);
    }
    /* mottle: slow density fluctuation of an ageing print */
    for (k = 0; k < 3; k++) {
      (function (k) {
        TEX.mottle.push(greyTile(128, 72, k, function (x, y) {
          return 128 + (fbm2(x / 13, y / 13, 900 + k) - 0.5) * 70 + (N2(x / 3.1, y / 3.1, 950 + k) - 0.5) * 16;
        }));
      })(k);
    }
    /* paper: fibres and cockling, used for maps and title cards (overlay) */
    TEX.paper = greyTile(384, 384, 3, function (x, y) {
      var v = (fbm2(x / 46, y / 46, 31) - 0.5) * 34 + (N2(x / 5, y / 5, 37) - 0.5) * 14;
      var f = N2(x / 1.3, y / 19, 41); if (f > 0.83) { v -= (f - 0.83) * 160; }
      var g = N2(x / 23, y / 1.4, 43); if (g > 0.86) { v += (g - 0.86) * 120; }
      return 128 + v;
    });
    /* hatch tile for Axis-aligned territory on maps */
    TEX.hatch = mk(10, 10);
    (function () {
      var g = TEX.hatch.getContext('2d');
      g.strokeStyle = 'rgba(40,32,26,0.85)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(-2, 12); g.lineTo(12, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(8, 12); g.lineTo(12, 8); g.stroke();
    })();
    /* the projector gate: rounded aperture with soft focus, and a vignette */
    TEX.gate = mk(CW, CH);
    (function () {
      var g = TEX.gate.getContext('2d'), i;
      var vg = g.createRadialGradient(CW / 2, CH / 2, CH * 0.3, CW / 2, CH / 2, CW * 0.6);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.65, 'rgba(0,0,0,0.16)'); vg.addColorStop(1, 'rgba(0,0,0,0.58)');
      g.fillStyle = vg; g.fillRect(0, 0, CW, CH);
      g.fillStyle = '#000'; g.beginPath(); g.rect(-20, -20, CW + 40, CH + 40); rrect(g, 4, 3, CW - 8, CH - 6, 26); g.fill('evenodd');
      for (i = 0; i < 7; i++) {
        g.strokeStyle = 'rgba(0,0,0,' + (0.26 - i * 0.034) + ')'; g.lineWidth = 2 + i * 2.4;
        g.beginPath(); rrect(g, 4, 3, CW - 8, CH - 6, 26); g.stroke();
      }
    })();
    return TEX;
  }
  function rrect(g, x, y, w, h, r) {
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  /* =====================================================================
   * 3. Period type (R17): engraved serif capitals, letter-spaced, with a
   *    letterpress shadow; Courier for typewritten captions.
   * ===================================================================== */
  function fnt(px, style, fam) { return (style ? style + ' ' : '') + Math.round(px) + 'px ' + (fam || SERIF); }
  function spacedW(c, s, sp) {
    var w = 0, i; for (i = 0; i < s.length; i++) { w += c.measureText(s.charAt(i)).width; }
    return w + Math.max(0, s.length - 1) * sp;
  }
  function spaced(c, s, x, y, sp, align, stroke) {
    s = String(s); var w = spacedW(c, s, sp), i, cx, ch;
    cx = align === 'center' ? x - w / 2 : (align === 'right' ? x - w : x);
    var old = c.textAlign; c.textAlign = 'left';
    for (i = 0; i < s.length; i++) {
      ch = s.charAt(i);
      if (stroke) { c.strokeText(ch, cx, y); } else { c.fillText(ch, cx, y); }
      cx += c.measureText(ch).width + sp;
    }
    c.textAlign = old;
    return w;
  }
  /* letterpress: dark impression shadow, faint highlight, then the ink */
  function press(c, s, x, y, sp, align, ink, shadow, hi, depth) {
    depth = depth || 1.6;
    c.fillStyle = shadow; spaced(c, s, x + depth * 0.6, y + depth, sp, align);
    if (hi) { c.fillStyle = hi; spaced(c, s, x - 0.7, y - 0.8, sp, align); }
    c.fillStyle = ink; spaced(c, s, x, y, sp, align);
  }
  function fitFont(c, s, px, style, fam, sp, maxW) {
    var f = px;
    c.font = fnt(f, style, fam);
    while (f > 9 && spacedW(c, s, sp * f / px) > maxW) { f -= 1; c.font = fnt(f, style, fam); }
    return f;
  }
  function upper(s, lang) {
    s = String(s);
    if (lang === 'tr') { s = s.replace(/i/g, 'İ').replace(/ı/g, 'I'); }
    return s.toUpperCase();
  }
  function wrapLines(c, s, maxW) {
    var words = String(s).split(/\s+/), lines = [], cur = '', i, t;
    for (i = 0; i < words.length; i++) {
      t = cur ? cur + ' ' + words[i] : words[i];
      if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else { cur = t; }
    }
    if (cur) { lines.push(cur); }
    return lines;
  }

  /* =====================================================================
   * 4. Grades (R2): one stock per film, one mood per shot. A full-frame
   *    filter pass where the browser supports it (feature-detected), and
   *    multiply / screen tints that work everywhere.
   * ===================================================================== */
  var MOODS = {
    noir:   { f: 'sepia(0.24) saturate(0.45) contrast(1.2) brightness(0.93)', mul: [212, 204, 194], scr: [21, 17, 16], sat: 0.55, tone: [150, 128, 104], toneA: 0.18 },
    fire:   { f: 'sepia(0.3) saturate(0.85) contrast(1.16) brightness(0.97)', mul: [255, 220, 184], scr: [34, 14, 8], sat: 0.25, tone: [196, 110, 60], toneA: 0.14 },
    sepia:  { f: 'sepia(0.62) saturate(0.74) contrast(1.1) brightness(0.97)', mul: [242, 225, 196], scr: [27, 19, 12], sat: 0.45, tone: [170, 132, 88], toneA: 0.3 },
    winter: { f: 'sepia(0.12) saturate(0.38) contrast(1.1) brightness(1.01)', mul: [210, 220, 230], scr: [16, 19, 24], sat: 0.6, tone: [120, 136, 150], toneA: 0.15 },
    day:    { f: 'sepia(0.26) saturate(0.64) contrast(1.08) brightness(0.99)', mul: [244, 236, 220], scr: [19, 16, 12], sat: 0.35, tone: [160, 140, 110], toneA: 0.12 },
    mono:   { f: 'grayscale(1) contrast(1.2) brightness(0.95)', mul: [226, 222, 214], scr: [14, 14, 13], sat: 1, tone: [128, 124, 118], toneA: 0.05 },
    dawn:   { f: 'sepia(0.3) saturate(0.68) contrast(1.08) brightness(0.99)', mul: [250, 228, 210], scr: [23, 15, 18], sat: 0.35, tone: [180, 130, 110], toneA: 0.14 }
  };
  var STOCKS = [
    { name: 'nitrate', grain: 0.36, mottle: 0.15, flick: 0.034, lift: 1.0 },
    { name: 'safety', grain: 0.31, mottle: 0.12, flick: 0.027, lift: 0.8 },
    { name: 'worn', grain: 0.41, mottle: 0.18, flick: 0.04, lift: 1.15 }
  ];
  var FILTER_OK = null;
  function filterOK(c) {
    if (FILTER_OK !== null) { return FILTER_OK; }
    FILTER_OK = false;
    try {
      if ('filter' in c) {
        c.filter = 'sepia(1)';
        FILTER_OK = c.filter === 'sepia(1)';
        c.filter = 'none';
      }
    } catch (e) { FILTER_OK = false; }
    return FILTER_OK;
  }

  /* =====================================================================
   * 5. Staging: planes of depth (R5) under a smooth rostrum camera (R4).
   *    d = 0 is the sky at infinity, 1 the subject plane, >1 foreground.
   * ===================================================================== */
  function plane(c, S, d) {
    var z = 1 + (S.cam.z - 1) * d;
    c.setTransform(z, 0, 0, z, (CW / 2) * (1 - z) - S.cam.x * d, (CH / 2) * (1 - z) - S.cam.y * d);
  }
  function flat(c) { c.setTransform(1, 0, 0, 1, 0, 0); }
  /* atmospheric haze between planes: transparent at y0, alpha a from y1 down */
  function haze(c, col, a, y0, y1) {
    flat(c);
    var g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, a));
    c.fillStyle = g; c.fillRect(0, y0, CW, CH - y0 + 2);
  }
  function wash(c, col, a) { flat(c); c.fillStyle = rgba(col, a); c.fillRect(0, 0, CW, CH); }
  /* draw a silhouette twice: rim colour nudged toward the light, then the body (R6) */
  function rimmed(c, draw, body, rimc, dx, dy) {
    if (rimc) { c.save(); c.translate(dx, dy); draw(rimc); c.restore(); }
    draw(body);
  }

  /* =====================================================================
   * 6. Skies, weather and light (R6: light is the subject)
   * ===================================================================== */
  var SKIES = {
    night: [[7, 9, 17], [19, 23, 37], [50, 52, 68]],
    day:   [[104, 116, 126], [156, 160, 160], [204, 200, 186]],
    dusk:  [[22, 17, 29], [84, 45, 45], [198, 110, 58]],
    dawn:  [[34, 42, 64], [118, 106, 114], [224, 182, 136]],
    red:   [[24, 5, 7], [100, 19, 13], [210, 74, 28]]
  };
  function skyMode(v, d) { return pick(v, ['night', 'day', 'dusk', 'dawn', 'red'], d); }
  function skyCol(mode, i) { return (SKIES[mode] || SKIES.night)[i]; }
  function sky(c, mode, hy) {
    var k = SKIES[mode] || SKIES.night; flat(c);
    var g = c.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, rgba(k[0])); g.addColorStop(0.62, rgba(k[1])); g.addColorStop(1, rgba(k[2]));
    c.fillStyle = g; c.fillRect(0, 0, CW, hy + 1);
    c.fillStyle = rgba(k[2]); c.fillRect(0, hy, CW, CH - hy);
  }
  function stars(c, S, n, hy, seed) {
    flat(c);
    var i, x, y, a;
    for (i = 0; i < n; i++) {
      x = H(seed + i * 3) * CW; y = Math.pow(H(seed + i * 3 + 1), 1.5) * hy * 0.85;
      a = (0.2 + 0.55 * H(seed + i * 3 + 2)) * (0.75 + 0.25 * H2(i, S.f >> 1));
      c.fillStyle = 'rgba(232,230,216,' + a.toFixed(2) + ')';
      c.fillRect(x, y, H(i + seed) > 0.9 ? 1.8 : 1.1, H(i + seed) > 0.9 ? 1.8 : 1.1);
    }
  }
  function glow(c, x, y, r, col, a) {
    if (r <= 0 || a <= 0) { return; }
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.5)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function addGlow(c, x, y, r, col, a) {
    var o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, col, a); c.globalCompositeOperation = o;
  }
  function moon(c, x, y, r, a) {
    a = a == null ? 1 : a;
    addGlow(c, x, y, r * 7, [200, 205, 215], 0.22 * a);
    c.fillStyle = rgba([232, 228, 208], a); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = rgba([176, 168, 150], 0.45 * a); c.beginPath();
    c.arc(x - r * 0.3, y - r * 0.2, r * 0.32, 0, TAU); c.arc(x + r * 0.28, y + r * 0.1, r * 0.22, 0, TAU); c.arc(x - r * 0.05, y + r * 0.42, r * 0.18, 0, TAU);
    c.fill();
  }
  /* cloud banks are painted once per shot into a slot (R24) */
  function cloudBank(name, mode, seed, lightBelow, blurPx) {
    var w = 1500, h = 260, cv = slot(name, w, h), g = cv.getContext('2d'), r = rng(seed), i, j, P, cx, cy, cw, n, base, t, rr;
    var top = mode === 'day' ? [232, 230, 222] : (mode === 'dawn' ? [236, 192, 150] : (mode === 'dusk' ? [214, 128, 84] : (mode === 'red' ? [190, 70, 36] : [96, 102, 124])));
    var body = mode === 'day' ? [170, 170, 166] : (mode === 'dawn' ? [112, 100, 112] : (mode === 'dusk' ? [66, 42, 50] : (mode === 'red' ? [62, 16, 12] : [28, 30, 42])));
    var under = lightBelow ? [210, 100, 44] : shade(body, 0.72);
    function path(P, k, dy) {
      g.beginPath();
      for (var q = 0; q < P.length; q += 3) { g.moveTo(P[q] + P[q + 2] * k, P[q + 1] + dy); g.arc(P[q], P[q + 1] + dy, P[q + 2] * k, 0, TAU); }
    }
    for (i = 0; i < 12; i++) {
      cx = r() * w; cy = 60 + r() * 150; cw = 110 + r() * 280; n = 7 + Math.floor(r() * 8); base = cy + 14 + r() * 10; P = [];
      for (j = 0; j < n; j++) {
        t = (j + 0.5) / n; rr = (20 + r() * 24) * (0.45 + 0.55 * Math.sin(t * PI)) * (0.8 + 0.4 * r()) + 6;
        P.push(cx - cw / 2 + t * cw + (r() - 0.5) * 10, base - rr * (0.55 + 0.25 * r()), rr);
      }
      g.save(); g.beginPath(); g.rect(0, 0, w, base); g.clip();
      g.fillStyle = rgba(body, 0.14); path(P, 1.22, 0); g.fill();
      g.restore();
      g.save(); g.beginPath(); g.rect(0, 0, w, base); g.clip();
      g.fillStyle = rgba(body, 0.88); path(P, 1, 0); g.fill();
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = rgba(top, 0.8); path(P, 1, -5); g.fill();
      g.fillStyle = rgba(body, 0.9); g.beginPath();
      for (j = 0; j < P.length; j += 3) { g.moveTo(P[j] + P[j + 2] * 0.97 + 1.5, P[j + 1] + 2); g.arc(P[j] + 1.5, P[j + 1] + 2, P[j + 2] * 0.97, 0, TAU); }
      g.fill();
      g.fillStyle = rgba(top, 0.22); path(P, 0.7, -P[0] * 0 - 8); g.fill();
      var ug = g.createLinearGradient(0, base - 22, 0, base);
      ug.addColorStop(0, rgba(under, 0)); ug.addColorStop(1, rgba(under, lightBelow ? 0.85 : 0.7));
      g.fillStyle = ug; g.fillRect(cx - cw, base - 22, cw * 2, 22);
      g.restore();
    }
    if (blurPx && filterOK(g)) {
      var cv2 = slot(name + 'b', w, h), g2 = cv2.getContext('2d');
      g2.filter = 'blur(' + blurPx + 'px)'; g2.drawImage(cv, 0, 0); g2.filter = 'none';
      return cv2;
    }
    return cv;
  }
  function drawClouds(c, S, cv, y, speed, a, sc) {
    if (!cv) { return; }
    sc = sc || 1;
    var w = cv.width * sc, x = -((S.t * speed) % w + w) % w;
    c.globalAlpha = a;
    c.drawImage(cv, x, y, w, cv.height * sc);
    c.drawImage(cv, x + w, y, w, cv.height * sc);
    c.globalAlpha = 1;
  }
  function rain(c, S, n, slant, a, len, seed) {
    flat(c);
    var i, x, y, sp;
    c.strokeStyle = 'rgba(196,202,212,' + a + ')'; c.lineWidth = 1; c.beginPath();
    for (i = 0; i < n; i++) {
      sp = 0.9 + H(seed + i * 5) * 0.6;
      y = fract(H(seed + i * 5 + 1) + S.t * sp * 1.6) * (CH + len * 2) - len;
      x = fract(H(seed + i * 5 + 2) + S.t * sp * slant * 0.9) * (CW + 120) - 60;
      c.moveTo(x, y); c.lineTo(x + slant * len, y + len);
    }
    c.stroke();
  }
  function snowfall(c, S, n, wind, a, size, seed) {
    flat(c);
    var i, x, y, d, s, sp;
    c.fillStyle = 'rgba(236,238,240,' + a + ')'; c.beginPath();
    for (i = 0; i < n; i++) {
      d = H(seed + i * 7); sp = 0.1 + d * 0.22;
      y = fract(H(seed + i * 7 + 1) + S.t * sp) * (CH + 20) - 10;
      x = fract(H(seed + i * 7 + 2) + S.t * sp * wind * 0.8) * (CW + 40) - 20 + Math.sin(S.t * 1.7 + i) * 5;
      s = size * (0.45 + d * 0.9);
      c.moveTo(x + s, y); c.arc(x, y, s, 0, TAU);
    }
    c.fill();
  }
  function blizzard(c, S, n, wind, a, seed) {
    flat(c);
    var i, x, y, l, sp;
    c.strokeStyle = 'rgba(232,236,240,' + a + ')'; c.lineWidth = 1.3; c.beginPath();
    for (i = 0; i < n; i++) {
      sp = 0.8 + H(seed + i) * 0.9; l = 6 + H(seed + i * 3) * 14;
      x = fract(H(seed + i * 3 + 1) + S.t * sp * wind * 0.9) * (CW + 80) - 40;
      y = fract(H(seed + i * 3 + 2) + S.t * sp * 0.35) * (CH + 40) - 20;
      c.moveTo(x, y); c.lineTo(x + wind * l, y + l * 0.3);
    }
    c.stroke();
  }
  /* searchlight: a gradient shaft, brighter core, glow at the lamp */
  function beam(c, x, y, ang, len, w0, w1, a, col) {
    col = col || [222, 230, 246];
    var dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, x1 = x + dx * len, y1 = y + dy * len;
    var g = c.createLinearGradient(x, y, x1, y1);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.6, rgba(col, a * 0.4)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.beginPath();
    c.moveTo(x + nx * w0, y + ny * w0); c.lineTo(x1 + nx * w1, y1 + ny * w1); c.lineTo(x1 - nx * w1, y1 - ny * w1); c.lineTo(x - nx * w0, y - ny * w0);
    c.closePath(); c.fill();
    c.beginPath();
    c.moveTo(x + nx * w0 * 0.3, y + ny * w0 * 0.3); c.lineTo(x1 + nx * w1 * 0.25, y1 + ny * w1 * 0.25); c.lineTo(x1 - nx * w1 * 0.25, y1 - ny * w1 * 0.25); c.lineTo(x - nx * w0 * 0.3, y - ny * w0 * 0.3);
    c.closePath(); c.fill();
  }

  /* =====================================================================
   * 7. Drawn fire and smoke (R8): flame tongues on twos with licks that
   *    break away, embers, and smoke as billowing masses - one union path
   *    per tone, never a string of separate balls.
   * ===================================================================== */
  var FLAME = [[150, 36, 12], [232, 110, 30], [255, 214, 128]];
  function tongue(c, x, y, w, h, sw) {
    c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w * 0.6, y - h * 0.42, x + sw - w * 0.12, y - h * 0.72, x + sw, y - h);
    c.bezierCurveTo(x + sw + w * 0.04, y - h * 0.62, x + w * 0.62, y - h * 0.38, x + w / 2, y);
    c.closePath();
  }
  function flames(c, S, x, y, w, h, seed, a) {
    a = a == null ? 1 : a;
    if (w < 1 || h < 1 || a <= 0) { return; }
    var n = Math.max(2, Math.round(w / 10)), i, L, bx, ph, th, tw, sw, ly, ls;
    var go = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    glow(c, x, y - h * 0.3, Math.max(w, h) * 1.6, [255, 110, 36], 0.28 * a);
    c.globalCompositeOperation = go;
    for (L = 0; L < 3; L++) {
      c.fillStyle = rgba(FLAME[L], (L === 0 ? 0.88 : 0.92) * a);
      c.beginPath();
      for (i = 0; i < n; i++) {
        ph = fract(S.t * (0.9 + H(seed + i) * 0.8) + H(seed + i * 7));
        bx = x - w / 2 + (i + 0.5) * w / n + (H2(seed + i, S.f) - 0.5) * (w / n) * 0.35;
        th = h * (0.42 + 0.58 * Math.sin(ph * PI)) * (0.65 + 0.35 * H(seed + i * 3)) * (1 - L * 0.32);
        tw = (w / n) * (1.55 - L * 0.4);
        sw = Math.sin(S.t * 4.3 + i * 1.9 + seed) * tw * 0.4;
        tongue(c, bx, y, tw, th, sw);
        if (L < 2 && ph > 0.5) {
          ly = y - th - (ph - 0.5) * h * 0.8; ls = tw * (1.05 - ph) * 0.8;
          if (ls > 0.6) { tongue(c, bx + sw * 1.4, ly + ls * 1.3, ls, ls * 2.4, sw * 0.3); }
        }
      }
      c.fill();
    }
  }
  function embers(c, S, x, y, w, h, n, seed) {
    var i, k, ex, ey, go = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,170,70,0.85)';
    for (i = 0; i < n; i++) {
      k = fract(S.t * (0.25 + H(seed + i) * 0.3) + H(seed + i * 3));
      ex = x + (H(seed + i * 5) - 0.5) * w + Math.sin(S.t * 2 + i) * 10 * k + k * 30 * (H(seed + i * 9) - 0.3);
      ey = y - k * h;
      if (H2(i, S.f) > 0.25) { c.fillRect(ex, ey, 1.6 * (1 - k) + 0.6, 1.6 * (1 - k) + 0.6); }
    }
    c.globalCompositeOperation = go;
  }
  /* one billowing mass: overlapping lobes as a single union path + lit lobes */
  function mass(c, x, y, r, n, seed, body, a, lit, lx, ly, litA) {
    var i, px, py, pr, ang;
    c.fillStyle = rgba(body, a); c.beginPath();
    for (i = 0; i < n; i++) {
      ang = H(seed + i) * TAU; pr = r * (0.42 + 0.4 * H(seed + i * 3));
      px = x + Math.cos(ang) * r * 0.55 * H(seed + i * 5); py = y + Math.sin(ang) * r * 0.4 * H(seed + i * 5);
      c.moveTo(px + pr, py); c.arc(px, py, pr, 0, TAU);
    }
    c.fill();
    if (lit) {
      c.fillStyle = rgba(lit, litA == null ? a * 0.55 : litA); c.beginPath();
      for (i = 0; i < n; i++) {
        ang = H(seed + i) * TAU; pr = r * (0.42 + 0.4 * H(seed + i * 3)) * 0.62;
        px = x + Math.cos(ang) * r * 0.55 * H(seed + i * 5) + lx * pr * 0.55;
        py = y + Math.sin(ang) * r * 0.4 * H(seed + i * 5) + ly * pr * 0.55;
        c.moveTo(px + pr, py); c.arc(px, py, pr, 0, TAU);
      }
      c.fill();
    }
  }
  /* a rising column of smoke; o: seed, col (top), lit (base), lean, a, rate, n, lx, ly */
  var FXB = null;
  function smoke(c, S, x, y, w, h, o) {
    o = o || {};
    var seed = o.seed || 7, n = o.n || 14, lean = o.lean || 0, a = o.a == null ? 0.85 : o.a;
    var col = o.col || [40, 36, 34], lit = o.lit || shade(col, 1.6), base = o.base || col, i, j, k, pr, px, py, P = [];
    var lx = o.lx == null ? 0 : o.lx, ly = o.ly == null ? -1 : o.ly, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (i = 0; i < n; i++) {
      k = fract(i / n + S.t * (o.rate || 0.045) + H(seed) * 0.3);
      pr = w * (0.36 + k * 1.2) * (0.8 + 0.4 * H(seed + i * 13));
      px = x + lean * k * k + (N1(i * 0.9 + seed * 0.1 + S.t * 0.05, seed) - 0.5) * w * (0.5 + k * 1.6);
      py = y - k * h;
      for (j = 0; j < 3; j++) {
        var an = H(seed + i * 7 + j) * TAU, d = pr * 0.5 * H(seed + i * 5 + j), rr = pr * (0.52 + 0.35 * H(seed + i * 3 + j));
        var qx = px + Math.cos(an) * d * (1 + k), qy = py + Math.sin(an) * d * 0.7;
        P.push(qx, qy, rr);
        if (qx - rr * 1.2 < x0) { x0 = qx - rr * 1.2; } if (qx + rr * 1.2 > x1) { x1 = qx + rr * 1.2; }
        if (qy - rr * 1.2 < y0) { y0 = qy - rr * 1.2; } if (qy + rr * 1.2 > y1) { y1 = qy + rr * 1.2; }
      }
    }
    var bw = Math.min(CW, Math.ceil(x1 - x0) + 4), bh = Math.min(CH, Math.ceil(y1 - y0) + 4);
    if (bw < 2 || bh < 2) { return; }
    if (!FXB) { FXB = mk(CW, CH); }
    var g = FXB.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, bw, bh);
    g.translate(2 - x0, 2 - y0);
    function pass(style, kr, ox, oy) {
      g.fillStyle = style; g.beginPath();
      for (var q = 0; q < P.length; q += 3) { var r2 = P[q + 2] * kr; g.moveTo(P[q] + ox * r2 + r2, P[q + 1] + oy * r2); g.arc(P[q] + ox * r2, P[q + 1] + oy * r2, r2, 0, TAU); }
      g.fill();
    }
    pass(rgba(col, 0.4), 1.16, 0, 0);
    var gb = g.createLinearGradient(0, y, 0, y - h);
    gb.addColorStop(0, rgba(base)); gb.addColorStop(0.45, rgba(col)); gb.addColorStop(1, rgba(col));
    pass(gb, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    var gl = g.createLinearGradient(0, y, 0, y - h);
    gl.addColorStop(0, rgba(lit, o.litA || 0.75)); gl.addColorStop(0.6, rgba(lit, (o.litA || 0.75) * 0.6)); gl.addColorStop(1, rgba(lit, 0.2));
    pass(gl, 1, lx * 0.2 + (lx || ly ? 0 : 0.12), ly * 0.2);
    pass(gb, 0.96, -lx * 0.07, -ly * 0.07);
    var gs = g.createLinearGradient(x - w * 2 - lx * w, 0, x + w * 2 + lean, 0);
    gs.addColorStop(0, rgba(shade(col, 0.5), lx > 0 ? 0.35 : 0)); gs.addColorStop(1, rgba(shade(col, 0.5), lx > 0 ? 0 : 0.35));
    g.fillStyle = gs; g.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
    g.globalCompositeOperation = 'destination-in';
    var gf = g.createLinearGradient(0, y + w * 0.4, 0, y - h - w);
    gf.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gf.addColorStop(0.5, 'rgba(0,0,0,' + (a * 0.8) + ')'); gf.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gf; g.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
    g.globalCompositeOperation = 'source-over';
    c.drawImage(FXB, 0, 0, bw, bh, x0 - 2, y0 - 2, bw, bh);
  }

  /* a burst on the ground: flash, thrown earth, then a dark rising mass */
  function blast(c, S, x, y, s, age, seed, lit) {
    if (age < 0 || age > 3.2) { return; }
    var k, i, a;
    if (age < 0.9) {
      k = age / 0.9; c.strokeStyle = 'rgba(30,24,20,' + (0.8 * (1 - k)) + ')'; c.lineWidth = Math.max(1, s * 0.05); c.beginPath();
      for (i = 0; i < 9; i++) {
        a = -PI / 2 + (H(seed + i) - 0.5) * 1.8; var L = s * (0.6 + H(seed + i * 3) * 1.3) * Math.min(1, age * 4);
        c.moveTo(x + Math.cos(a) * L * 0.3, y + Math.sin(a) * L * 0.3); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L + k * k * s * 0.6);
      }
      c.stroke();
    }
    k = sstep(0, 3.2, age);
    mass(c, x, y - s * (0.4 + k * 1.2), s * (0.5 + k * 0.9), 9, seed, [34, 30, 28], 0.85 * (1 - k), lit || [120, 70, 40], 0, 1, 0.4 * (1 - k));
    if (age < 0.3) {
      a = 1 - age / 0.3;
      addGlow(c, x, y - s * 0.3, s * 3.2, [255, 200, 120], 0.55 * a);
      c.fillStyle = 'rgba(255,236,180,' + a + ')'; c.beginPath(); c.arc(x, y - s * 0.3, s * 0.45 * a + 1, 0, TAU); c.fill();
    }
  }
  /* flak: a dark burst with a brief flash - never coloured dots */
  function flakBurst(c, x, y, s, age, seed) {
    if (age < 0 || age > 3) { return; }
    var k = sstep(0, 3, age), i, a, rr = s * (0.45 + 0.8 * Math.sqrt(k));
    c.fillStyle = rgba([34, 32, 32], 0.25 * (1 - k)); c.beginPath();
    for (i = 0; i < 9; i++) { a = H(seed + i) * TAU; var d = rr * 0.7 * H(seed + i * 3), r2 = rr * (0.35 + 0.35 * H(seed + i * 5)) * 1.35; c.moveTo(x + Math.cos(a) * d + r2, y + Math.sin(a) * d * 0.8); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r2, 0, TAU); }
    c.fill();
    mass(c, x, y, rr, 11, seed, [22, 20, 20], 0.9 * (1 - k * 0.95), [96, 90, 86], -0.5, -1, 0.34 * (1 - k));
    if (age < 0.14) {
      a = 1 - age / 0.14;
      addGlow(c, x, y, s * 2.6, [255, 190, 110], 0.6 * a);
      c.fillStyle = 'rgba(255,238,190,' + a.toFixed(3) + ')'; c.beginPath();
      for (i = 0; i < 10; i++) { var an = i * TAU / 10 + seed, L = s * (i % 2 ? 0.3 : 0.8) * (0.7 + 0.5 * H(seed + i)); c.lineTo(x + Math.cos(an) * L, y + Math.sin(an) * L); }
      c.closePath(); c.fill();
    }
  }
  function muzzle(c, x, y, ang, s, a) {
    if (a <= 0) { return; }
    addGlow(c, x, y, s * 4, [255, 196, 120], 0.5 * a);
    c.fillStyle = 'rgba(255,236,190,' + a + ')'; c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(ang - 0.35) * s, y + Math.sin(ang - 0.35) * s);
    c.lineTo(x + Math.cos(ang) * s * 2.2, y + Math.sin(ang) * s * 2.2);
    c.lineTo(x + Math.cos(ang + 0.35) * s, y + Math.sin(ang + 0.35) * s);
    c.closePath(); c.fill();
  }
  /* tracer streaks along a path, in bursts */
  function tracers(c, S, x0, y0, x1, y1, n, seed, col, arc) {
    var i, k, x, y, dx = x1 - x0, dy = y1 - y0, L = hyp(dx, dy) || 1, ux = dx / L, uy = dy / L, go = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = rgba(col || [255, 196, 110], 0.9); c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath();
    for (i = 0; i < n; i++) {
      k = fract(S.t * 1.4 + i / n + H(seed) * 0.5);
      if (fract(S.t * 0.35 + H(seed + 1)) > 0.6) { continue; }
      x = x0 + dx * k; y = y0 + dy * k - (arc || 0) * Math.sin(k * PI);
      c.moveTo(x, y); c.lineTo(x - ux * 14, y - uy * 14 + (arc ? (arc * 0.05) : 0));
    }
    c.stroke(); c.lineCap = 'butt';
    c.globalCompositeOperation = go;
  }

  /* =====================================================================
   * 8. Period silhouettes (R9) - people. Units: height 1, feet at 0,
   *    facing right; dir = -1 mirrors. One union path per colour.
   * ===================================================================== */
  function headgear(c, kind, hx, hy, r) {
    switch (kind) {
      case 'de': /* Stahlhelm: short visor, high dome, flared skirt over ears and nape */
        c.moveTo(hx + r * 1.32, hy - r * 0.02);
        c.quadraticCurveTo(hx + r * 1.28, hy - r * 1.32, hx - r * 0.05, hy - r * 1.34);
        c.quadraticCurveTo(hx - r * 1.22, hy - r * 1.28, hx - r * 1.3, hy + r * 0.12);
        c.lineTo(hx - r * 1.66, hy + r * 0.74); c.lineTo(hx - r * 0.95, hy + r * 0.62); c.lineTo(hx + r * 0.25, hy + r * 0.22);
        c.closePath(); break;
      case 'uk': /* Brodie: a shallow dish on a wide flat brim */
        c.moveTo(hx - r * 2.0, hy - r * 0.36); c.lineTo(hx + r * 2.0, hy - r * 0.6); c.lineTo(hx + r * 1.95, hy - r * 0.4); c.lineTo(hx - r * 1.95, hy - r * 0.18); c.closePath(); c.fill(); c.beginPath();
        c.moveTo(hx - r * 1.05, hy - r * 0.3); c.quadraticCurveTo(hx - r * 0.1, hy - r * 1.62, hx + r * 1.1, hy - r * 0.5); c.closePath(); break;
      case 'us': /* M1: rounded dome down over the ears, short brim */
        c.moveTo(hx + r * 1.34, hy - r * 0.14);
        c.quadraticCurveTo(hx + r * 1.24, hy - r * 1.42, hx - r * 0.05, hy - r * 1.4);
        c.quadraticCurveTo(hx - r * 1.34, hy - r * 1.28, hx - r * 1.34, hy + r * 0.32);
        c.lineTo(hx - r * 1.14, hy + r * 0.44); c.lineTo(hx + r * 0.9, hy + r * 0.02); c.closePath(); break;
      case 'su': /* SSh-40: taller dome, a slight flare at the back */
        c.moveTo(hx + r * 1.28, hy - r * 0.08);
        c.quadraticCurveTo(hx + r * 1.2, hy - r * 1.55, hx - r * 0.1, hy - r * 1.5);
        c.quadraticCurveTo(hx - r * 1.3, hy - r * 1.35, hx - r * 1.32, hy + r * 0.3);
        c.lineTo(hx - r * 1.5, hy + r * 0.52); c.lineTo(hx - r * 0.9, hy + r * 0.45); c.lineTo(hx + r * 0.9, hy + r * 0.05); c.closePath(); break;
      case 'jp': /* field cap with the cloth neck flaps */
        c.moveTo(hx + r * 1.6, hy - r * 0.35); c.lineTo(hx + r * 0.9, hy - r * 0.62);
        c.quadraticCurveTo(hx + r * 0.6, hy - r * 1.45, hx - r * 0.3, hy - r * 1.3);
        c.quadraticCurveTo(hx - r * 1.2, hy - r * 1.1, hx - r * 1.15, hy - r * 0.3);
        c.lineTo(hx - r * 1.45, hy + r * 1.25); c.lineTo(hx - r * 0.55, hy + r * 1.05); c.lineTo(hx + r * 0.2, hy - r * 0.35); c.closePath(); break;
      case 'ushanka': /* fur cap with ear flaps */
        c.moveTo(hx + r * 1.25, hy - r * 0.35);
        c.quadraticCurveTo(hx + r * 1.4, hy - r * 1.5, hx - r * 0.1, hy - r * 1.55);
        c.quadraticCurveTo(hx - r * 1.45, hy - r * 1.45, hx - r * 1.35, hy - r * 0.2);
        c.lineTo(hx - r * 1.3, hy + r * 0.85); c.lineTo(hx - r * 0.55, hy + r * 0.8); c.lineTo(hx - r * 0.4, hy - r * 0.25); c.lineTo(hx + r * 0.9, hy - r * 0.25); c.closePath(); break;
      case 'side': /* pilotka side cap */
        c.moveTo(hx + r * 0.95, hy - r * 0.62); c.lineTo(hx + r * 0.55, hy - r * 1.32); c.lineTo(hx - r * 0.9, hy - r * 1.18); c.lineTo(hx - r * 1.05, hy - r * 0.55); c.closePath(); break;
      case 'cap': /* peaked service cap with raised front */
        c.moveTo(hx + r * 1.6, hy - r * 0.42); c.lineTo(hx + r * 0.7, hy - r * 0.62); c.lineTo(hx + r * 1.05, hy - r * 1.55);
        c.lineTo(hx - r * 1.35, hy - r * 1.3); c.lineTo(hx - r * 0.95, hy - r * 0.62); c.closePath(); break;
      case 'fedora':
        c.moveTo(hx - r * 1.75, hy - r * 0.55); c.quadraticCurveTo(hx, hy - r * 0.85, hx + r * 1.8, hy - r * 0.62); c.lineTo(hx + r * 1.7, hy - r * 0.45); c.quadraticCurveTo(hx, hy - r * 0.62, hx - r * 1.7, hy - r * 0.35); c.closePath(); c.fill(); c.beginPath();
        c.moveTo(hx - r * 0.95, hy - r * 0.6); c.lineTo(hx - r * 0.85, hy - r * 1.45); c.quadraticCurveTo(hx, hy - r * 1.25, hx + r * 0.9, hy - r * 1.45); c.lineTo(hx + r * 1.0, hy - r * 0.62); c.closePath(); break;
      case 'flat': /* flat cap */
        c.moveTo(hx + r * 1.65, hy - r * 0.45); c.quadraticCurveTo(hx + r * 1.2, hy - r * 1.25, hx - r * 0.3, hy - r * 1.3); c.quadraticCurveTo(hx - r * 1.3, hy - r * 1.1, hx - r * 1.1, hy - r * 0.4); c.closePath(); break;
      case 'beret':
        c.moveTo(hx + r * 1.2, hy - r * 0.6); c.quadraticCurveTo(hx + r * 0.9, hy - r * 1.6, hx - r * 0.4, hy - r * 1.35); c.quadraticCurveTo(hx - r * 1.6, hy - r * 1.05, hx - r * 1.1, hy - r * 0.55); c.closePath(); break;
      case 'scarf': /* headscarf knotted under the chin */
        c.moveTo(hx + r * 1.05, hy + r * 0.1); c.quadraticCurveTo(hx + r * 1.35, hy - r * 1.35, hx - r * 0.1, hy - r * 1.4);
        c.quadraticCurveTo(hx - r * 1.5, hy - r * 1.2, hx - r * 1.3, hy + r * 0.5); c.lineTo(hx - r * 0.2, hy + r * 1.25); c.lineTo(hx + r * 0.2, hy + r * 1.1); c.closePath(); break;
      case 'hat': /* a woman's small brimmed hat */
        c.moveTo(hx - r * 1.4, hy - r * 0.6); c.lineTo(hx + r * 1.5, hy - r * 0.75); c.lineTo(hx + r * 1.2, hy - r * 0.55); c.lineTo(hx - r * 1.2, hy - r * 0.42); c.closePath(); c.fill(); c.beginPath();
        c.moveTo(hx - r * 0.8, hy - r * 0.6); c.quadraticCurveTo(hx, hy - r * 1.55, hx + r * 0.85, hy - r * 0.7); c.closePath(); break;
      case 'tophat':
        c.moveTo(hx - r * 1.4, hy - r * 0.62); c.lineTo(hx + r * 1.45, hy - r * 0.72); c.lineTo(hx + r * 1.4, hy - r * 0.55); c.lineTo(hx - r * 1.35, hy - r * 0.45); c.closePath(); c.fill(); c.beginPath();
        c.moveTo(hx - r * 0.85, hy - r * 0.6); c.lineTo(hx - r * 0.95, hy - r * 2.2); c.lineTo(hx + r * 0.95, hy - r * 2.25); c.lineTo(hx + r * 0.9, hy - r * 0.68); c.closePath(); break;
      default: break;
    }
  }
  function rifleShape(c, bx, by, mx, my, bay) {
    var dx = mx - bx, dy = my - by, L = hyp(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, i;
    var sh = [[0, 0.03], [0.2, 0.016], [0.28, 0.02], [0.72, 0.013], [0.75, 0.0065], [1, 0.006], [1, -0.006], [0.75, -0.0065], [0.3, -0.012], [0.22, -0.011], [0, -0.026]];
    c.moveTo(bx + nx * sh[0][1], by + ny * sh[0][1]);
    for (i = 1; i < sh.length; i++) { c.lineTo(bx + ux * L * sh[i][0] + nx * sh[i][1], by + uy * L * sh[i][0] + ny * sh[i][1]); }
    c.closePath();
    if (bay) { c.moveTo(mx + nx * 0.005, my + ny * 0.005); c.lineTo(mx + ux * 0.17, my + uy * 0.17); c.lineTo(mx - nx * 0.006, my - ny * 0.006); c.closePath(); }
  }
  function limb(c, x0, y0, x1, y1, x2, y2, w) {
    /* a tapered two-segment limb as a filled outline (joins fuse into the union) */
    var a1 = Math.atan2(y1 - y0, x1 - x0), a2 = Math.atan2(y2 - y1, x2 - x1);
    var n1x = -Math.sin(a1) * w, n1y = Math.cos(a1) * w, n2x = -Math.sin(a2) * w * 0.82, n2y = Math.cos(a2) * w * 0.82;
    c.moveTo(x0 + n1x, y0 + n1y); c.lineTo(x1 + n1x, y1 + n1y); c.lineTo(x1 + n2x, y1 + n2y); c.lineTo(x2 + n2x, y2 + n2y);
    c.lineTo(x2 - n2x, y2 - n2y); c.lineTo(x1 - n2x, y1 - n2y); c.lineTo(x1 - n1x, y1 - n1y); c.lineTo(x0 - n1x, y0 - n1y); c.closePath();
    c.moveTo(x1 + w, y1); c.arc(x1, y1, w, 0, TAU);
  }
  /*
   * person(c, x, y, h, dir, sp, col)
   * sp: kind soldier|man|woman|child, hg headgear, coat, rifle slung|port|aim|trail|none,
   *     walk phase (or null), amp, stoop 0..1, pack, arm raise|wave|carry|down|reach, bag case|bundle, bay
   */
  function person(c, x, y, h, dir, sp, col) {
    sp = sp || {};
    var ph = sp.walk == null ? -1 : fract(sp.walk), sw = ph >= 0 ? Math.sin(ph * TAU) : 0, cw = ph >= 0 ? Math.cos(ph * TAU) : 0;
    var st = sp.stoop || 0, kind = sp.kind || 'soldier', child = kind === 'child', woman = kind === 'woman', soldier = kind === 'soldier';
    var bob = ph >= 0 ? -Math.abs(cw) * 0.014 : 0, amp = ph >= 0 ? (sp.amp == null ? 0.34 : sp.amp) : 0;
    var hipY = -0.48 + bob, i, s, a, bend, kx, ky, fx, fy, coat = sp.coat !== false;
    function ln(yy) { return st * 0.42 * (hipY - yy); }
    function F() { c.fill(); c.beginPath(); }
    c.save(); c.translate(x, y); c.scale(dir * h, h);
    c.fillStyle = rgba(col); c.beginPath();
    if (h < 13) {
      c.rect(-0.1 + ln(-0.8), -0.84, 0.2, 0.6); F(); c.arc(ln(-0.9), -0.9, 0.09, 0, TAU); F();
      c.rect(-0.08 + sw * 0.06, -0.3, 0.07, 0.3); F(); c.rect(0.01 - sw * 0.06, -0.3, 0.07, 0.3); F();
      c.restore(); return;
    }
    /* legs (the far leg first) and boots */
    var th = child ? 0.05 : (woman ? 0.034 : 0.05), cf = child ? 0.04 : (woman ? 0.026 : 0.039);
    for (i = 0; i < 2; i++) {
      s = i ? 1 : -1; a = sw * amp * s; bend = ph >= 0 ? Math.max(0, cw * s) * 0.7 : 0;
      kx = Math.sin(a) * 0.245; ky = hipY + Math.cos(a) * 0.245;
      fx = kx + Math.sin(a - bend) * 0.235; fy = ky + Math.cos(a - bend) * 0.235;
      limb2(c, 0, hipY, kx, ky, fx, fy, th, cf * 1.05, cf); F();
      c.moveTo(fx - 0.04, fy - (soldier ? 0.1 : 0.04)); c.lineTo(fx + 0.03, fy - (soldier ? 0.1 : 0.05));
      c.quadraticCurveTo(fx + 0.085, fy - 0.03, fx + 0.085, fy + 0.004); c.lineTo(fx - 0.045, fy + 0.004); c.closePath(); F();
    }
    /* body: back, coat skirt, belly, chest - in profile */
    var hem = coat ? (woman ? -0.3 : (child ? -0.34 : -0.22)) : -0.45, fl = coat ? (woman ? 0.14 : (child ? 0.12 : 0.15)) : 0.095, sx = sw * 0.03;
    c.moveTo(ln(-0.835) - 0.015, -0.835);
    c.quadraticCurveTo(ln(-0.8) - 0.105, -0.81, ln(-0.72) - 0.098, -0.71);
    c.quadraticCurveTo(ln(-0.6) - 0.07, -0.6, ln(-0.5) - 0.092, -0.49);
    c.lineTo(-fl + sx, hem + 0.012);
    if (coat && !woman && !child) { c.lineTo(-fl + 0.04 + sx, hem - 0.01); c.lineTo(-fl + 0.07 + sx, hem + 0.008); }
    c.lineTo(fl - 0.025 + sx, hem);
    c.lineTo(ln(-0.52) + 0.088, -0.52);
    c.quadraticCurveTo(ln(-0.66) + 0.118, -0.68, ln(-0.78) + 0.078, -0.805);
    c.lineTo(ln(-0.845) + 0.03, -0.848); c.closePath(); F();
    if (sp.pack) {
      c.rect(-0.175 + ln(-0.7), -0.8, 0.095, 0.21); F();
      c.ellipse(-0.125 + ln(-0.83), -0.83, 0.062, 0.03, 0, 0, TAU); F();
    }
    /* neck, head in profile (nose and chin), headgear */
    var hr = child ? 0.075 : 0.058, hx = 0.024 + ln(-0.9) + st * 0.03, hy = (child ? -0.875 : -0.892) + bob + st * 0.06;
    c.rect(hx - 0.034, hy + hr * 0.3, 0.056, 0.1); F();
    c.arc(hx, hy, hr, 0, TAU); F();
    c.moveTo(hx + hr * 0.7, hy - hr * 0.3); c.lineTo(hx + hr * 1.3, hy + hr * 0.28); c.lineTo(hx + hr * 0.95, hy + hr * 0.42);
    c.lineTo(hx + hr * 0.92, hy + hr * 0.8); c.quadraticCurveTo(hx + hr * 0.6, hy + hr * 1.12, hx, hy + hr * 0.95); c.closePath(); F();
    var hg = sp.hg == null ? (soldier ? 'de' : (woman ? 'scarf' : (child ? '' : 'fedora'))) : sp.hg;
    if (hg) { headgear(c, hg, hx, hy, hr); F(); }
    /* arms and what they hold */
    var shx = ln(-0.78) + 0.005, shy = -0.772 + bob, aw = coat ? 0.046 : 0.04, rf = soldier ? (sp.rifle || 'none') : 'none', arm = sp.arm || '';
    if (rf === 'aim') {
      rifleShape(c, shx + 0.03, shy - 0.02, shx + 0.66, shy - 0.05, sp.bay); F();
      limb2(c, shx, shy, shx + 0.06, shy + 0.11, shx + 0.12, shy + 0.0, aw, aw * 0.85, aw * 0.75); F();
      limb2(c, shx - 0.01, shy + 0.01, shx + 0.16, shy + 0.09, shx + 0.31, shy - 0.02, aw, aw * 0.85, aw * 0.75); F();
    } else if (rf === 'port') {
      rifleShape(c, shx - 0.06, shy + 0.36, shx + 0.27, shy - 0.24, sp.bay); F();
      limb2(c, shx, shy, shx + 0.01, shy + 0.17, shx + 0.08, shy + 0.21, aw, aw * 0.85, aw * 0.75); F();
      limb2(c, shx, shy, shx + 0.1, shy + 0.13, shx + 0.19, shy + 0.02, aw, aw * 0.85, aw * 0.75); F();
    } else if (rf === 'trail') {
      a = -sw * 0.25;
      rifleShape(c, shx - 0.22, shy + 0.36, shx + 0.42, shy + 0.27, sp.bay); F();
      limb2(c, shx, shy, shx + Math.sin(a) * 0.16, shy + 0.16, shx + Math.sin(a) * 0.19 + 0.03, shy + 0.3, aw, aw * 0.85, aw * 0.75); F();
    } else if (rf === 'slung') {
      rifleShape(c, shx - 0.14, shy + 0.38, shx + 0.075, shy - 0.3, sp.bay); F();
      a = -sw * 0.42;
      limb2(c, shx, shy, shx + Math.sin(a) * 0.17, shy + Math.cos(a) * 0.16, shx + Math.sin(a) * 0.17 + Math.sin(a + 0.4) * 0.16, shy + Math.cos(a) * 0.16 + Math.cos(a + 0.4) * 0.15, aw, aw * 0.85, aw * 0.75); F();
    } else if (arm === 'raise' || arm === 'wave') {
      var up = arm === 'wave' ? Math.sin((ph >= 0 ? ph : 0) * TAU * 2) * 0.07 : 0;
      limb2(c, shx, shy, shx + 0.07, shy - 0.15, shx + 0.09 + up, shy - 0.31, aw, aw * 0.85, aw * 0.75); F();
      a = -sw * 0.3;
      limb2(c, shx, shy, shx - 0.02 + Math.sin(a) * 0.1, shy + 0.16, shx + Math.sin(a) * 0.12, shy + 0.3, aw, aw * 0.85, aw * 0.75); F();
    } else if (arm === 'reach') {
      limb2(c, shx, shy, shx + 0.14, shy + 0.05, shx + 0.29, shy + 0.02, aw, aw * 0.85, aw * 0.75); F();
    } else if (arm === 'pocket') {
      limb2(c, shx, shy, shx + 0.02, shy + 0.16, shx + 0.07, shy + 0.24, aw, aw * 0.9, aw * 0.8); F();
    } else {
      a = (arm === 'down' || arm === 'carry' || sp.bag) ? 0.03 : -sw * 0.4;
      var ex = shx + Math.sin(a) * 0.16, ey = shy + Math.cos(a) * 0.155, wx = ex + Math.sin(a + 0.3) * 0.15, wy = ey + Math.cos(a + 0.3) * 0.145;
      limb2(c, shx, shy, ex, ey, wx, wy, aw, aw * 0.85, aw * 0.72); F();
      c.arc(wx, wy + 0.012, aw * 0.8, 0, TAU); F();
      if (sp.bag === 'case' || arm === 'carry') { c.rect(wx - 0.11, wy + 0.02, 0.22, 0.14); F(); c.rect(wx - 0.03, wy - 0.004, 0.06, 0.03); F(); }
      else if (sp.bag === 'bundle') { c.ellipse(wx, wy + 0.07, 0.1, 0.075, 0, 0, TAU); F(); }
    }
    c.restore();
  }
  function limb2(c, x0, y0, x1, y1, x2, y2, w0, w1, w2) {
    var a1 = Math.atan2(y1 - y0, x1 - x0), a2 = Math.atan2(y2 - y1, x2 - x1);
    var s1 = Math.sin(a1), c1 = Math.cos(a1), s2 = Math.sin(a2), c2 = Math.cos(a2);
    c.moveTo(x0 - s1 * w0, y0 + c1 * w0); c.lineTo(x1 - s1 * w1, y1 + c1 * w1); c.lineTo(x1 - s2 * w1, y1 + c2 * w1); c.lineTo(x2 - s2 * w2, y2 + c2 * w2);
    c.lineTo(x2 + s2 * w2, y2 - c2 * w2); c.lineTo(x1 + s2 * w1, y1 - c2 * w1); c.lineTo(x1 + s1 * w1, y1 - c1 * w1); c.lineTo(x0 + s1 * w0, y0 - c1 * w0); c.closePath();
    c.fill(); c.beginPath(); c.arc(x1, y1, w1, 0, TAU); c.fill(); c.beginPath(); c.arc(x0, y0, w0, 0, TAU);
  }
  /* a column rank: figures along a line, walking in step on twos */
  function column(c, S, x0, x1, y, h, dir, n, sp, col, rimc, seed, speed) {
    var i, x, span = x1 - x0, k, spc = span / Math.max(1, n);
    for (i = 0; i < n; i++) {
      k = fract((i / n) + (S.t * (speed || 0) * dir) / span);
      x = x0 + k * span + (H(seed + i) - 0.5) * spc * 0.3;
      var hh = h * (0.93 + 0.1 * H(seed + i * 3)), ph = fract(S.t * (sp.cad || 0.9) + H(seed + i * 7) * 0.12);
      var q = { kind: sp.kind, hg: sp.hg, coat: sp.coat, rifle: sp.rifle, walk: sp.still ? null : ph, amp: sp.amp, stoop: sp.stoop, pack: sp.pack && H(seed + i * 11) > 0.3, arm: sp.arm, bag: sp.bag, bay: sp.bay };
      if (sp.mix) { sp.mix(q, i); }
      (function (xx, hh2, qq) {
        rimmed(c, function (cc) { person(c, xx, y + (H(seed + i * 5) - 0.5) * h * 0.05, hh2, dir, qq, cc); }, col, rimc, rimc ? -dir * 1.2 : 0, rimc ? -0.8 : 0);
      })(x, hh, q);
    }
  }
  /* heads and shoulders of a crowd seen from behind; mood 0 still, 1 cheering */
  function crowd(c, S, y, x0, x1, h, n, seed, col, mood, hats) {
    var i, x, hh, yy, hr, up, sd;
    c.fillStyle = rgba(col);
    for (i = 0; i < n; i++) {
      x = x0 + (x1 - x0) * ((i + H(seed + i) * 0.9) / n); hh = h * (0.82 + 0.34 * H(seed + i * 3));
      yy = y + (H(seed + i * 5) - 0.5) * h * 0.12; hr = hh * 0.13;
      c.beginPath();
      c.moveTo(x - hh * 0.31, yy + hh * 0.3);
      c.quadraticCurveTo(x - hh * 0.31, yy - hh * 0.5, x - hh * 0.09, yy - hh * 0.56);
      c.lineTo(x + hh * 0.09, yy - hh * 0.56); c.quadraticCurveTo(x + hh * 0.31, yy - hh * 0.5, x + hh * 0.31, yy + hh * 0.3); c.closePath(); c.fill();
      c.beginPath(); c.rect(x - hr * 0.5, yy - hh * 0.66, hr, hh * 0.14); c.fill();
      c.beginPath(); c.arc(x, yy - hh * 0.72, hr, 0, TAU); c.fill();
      var hk = H(seed + i * 17), hat = hats === false ? '' : (hk < 0.3 ? 'fedora' : (hk < 0.45 ? 'flat' : (hk < 0.62 ? 'scarf' : (hk < 0.7 ? 'cap' : ''))));
      if (hat === 'scarf') { hat = 'hat'; }
      if (hat) { c.beginPath(); headgear(c, hat, x, yy - hh * 0.72, hr); c.fill(); }
      if (mood && H(seed + i * 23) > 0.42) {
        up = (H2(i, S.f >> 1) - 0.5) * hh * 0.1; sd = H(seed + i * 29) > 0.5 ? 1 : -1;
        c.beginPath();
        c.moveTo(x + sd * hh * 0.16, yy - hh * 0.44); c.lineTo(x + sd * hh * 0.33, yy - hh * 1.08 + up); c.lineTo(x + sd * hh * 0.42, yy - hh * 1.05 + up); c.lineTo(x + sd * hh * 0.29, yy - hh * 0.4); c.closePath(); c.fill();
        c.beginPath(); c.arc(x + sd * hh * 0.375, yy - hh * 1.1 + up, hh * 0.045, 0, TAU); c.fill();
        if (H(seed + i * 31) > 0.62) { c.beginPath(); headgear(c, 'fedora', x + sd * hh * 0.375, yy - hh * 1.16 + up, hr * 0.9); c.fill(); }
      }
    }
  }
  /* a seated or standing figure at a table, seen frontally (conference) */
  function sitter(c, x, y, h, sp, col, rimc, lx) {
    function draw(cc) {
      c.fillStyle = rgba(cc);
      var sw = h * (sp.cape ? 0.64 : 0.48), hr = h * 0.12, hy = y - h * 0.78;
      c.beginPath(); c.moveTo(x - sw / 2, y + 2); c.quadraticCurveTo(x - sw / 2 - h * 0.02, y - h * 0.46, x - h * 0.13, y - h * 0.56);
      c.lineTo(x + h * 0.13, y - h * 0.56); c.quadraticCurveTo(x + sw / 2 + h * 0.02, y - h * 0.46, x + sw / 2, y + 2); c.closePath(); c.fill();
      c.beginPath(); c.rect(x - h * 0.05, hy + hr * 0.6, h * 0.1, h * 0.16); c.fill();
      c.beginPath(); c.ellipse(x, hy, hr * 0.9, hr, 0, 0, TAU); c.fill();
      if (sp.hg) { c.beginPath(); headgear(c, sp.hg, x, hy, hr * 0.95); c.fill(); }
    }
    if (rimc) { c.save(); c.translate(lx || 1.4, -0.6); draw(rimc); c.restore(); }
    draw(sp.col || col);
    if (sp.bald && rimc) { c.fillStyle = rgba(rimc, 0.5); c.beginPath(); c.ellipse(x + (lx || 1) * h * 0.03, y - h * 0.84, h * 0.05, h * 0.035, 0, 0, TAU); c.fill(); }
  }

  /* =====================================================================
   * 9. Period silhouettes (R9) - armour, trucks, guns, trains.
   *    Profiles with road wheels; unit length 1, ground at 0, facing +x.
   * ===================================================================== */
  function polyF(c, pts) {
    var i; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (i = 2; i < pts.length; i += 2) { c.lineTo(pts[i], pts[i + 1]); }
    c.closePath(); c.fill();
  }
  function discF(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  var TANKS = {
    panzer: { wheels: [[-0.355, -0.043, 0.042], [-0.27, -0.043, 0.042], [-0.155, -0.043, 0.042], [-0.07, -0.043, 0.042], [0.045, -0.043, 0.042], [0.13, -0.043, 0.042], [0.245, -0.043, 0.042], [0.33, -0.043, 0.042]],
      spr: [0.43, -0.105, 0.052], idl: [-0.448, -0.09, 0.045], rr: [[-0.31, -0.145, 0.016], [-0.11, -0.145, 0.016], [0.09, -0.145, 0.016], [0.29, -0.145, 0.016]], top: -0.165,
      hull: [-0.5, -0.16, -0.5, -0.272, 0.33, -0.272, 0.345, -0.302, 0.415, -0.302, 0.42, -0.222, 0.485, -0.195, 0.485, -0.14, 0.44, -0.16],
      tur: [-0.205, -0.285, -0.225, -0.34, -0.185, -0.425, 0.085, -0.425, 0.13, -0.36, 0.13, -0.3, 0.105, -0.285],
      mant: [0.12, -0.385, 0.045, 0.07], cup: [-0.175, -0.458, 0.085, 0.036], gun: [0.15, -0.352, 0.74, 0.0115, 1] },
    tiger: { wheels: [[-0.37, -0.066, 0.066], [-0.27, -0.07, 0.068], [-0.17, -0.066, 0.066], [-0.07, -0.07, 0.068], [0.03, -0.066, 0.066], [0.13, -0.07, 0.068], [0.23, -0.066, 0.066], [0.33, -0.07, 0.068]],
      spr: [0.43, -0.118, 0.056], idl: [-0.45, -0.11, 0.05], rr: [], top: -0.17, over: 1,
      hull: [-0.5, -0.152, -0.5, -0.312, 0.385, -0.312, 0.4, -0.3, 0.4, -0.212, 0.47, -0.2, 0.49, -0.15],
      tur: [-0.225, -0.312, -0.245, -0.36, -0.24, -0.44, -0.15, -0.478, 0.14, -0.478, 0.2, -0.46, 0.215, -0.4, 0.215, -0.33, 0.18, -0.312],
      mant: [0.2, -0.45, 0.055, 0.1], cup: [-0.14, -0.508, 0.095, 0.032], gun: [0.24, -0.4, 0.87, 0.0135, 2] },
    t34: { wheels: [[-0.33, -0.072, 0.072], [-0.165, -0.072, 0.072], [0.0, -0.072, 0.072], [0.165, -0.072, 0.072], [0.33, -0.072, 0.072]],
      spr: [-0.44, -0.085, 0.058], idl: [0.44, -0.085, 0.052], rr: [], top: -0.152,
      hull: [0.5, -0.125, 0.3, -0.262, -0.34, -0.262, -0.5, -0.19, -0.5, -0.152, 0.47, -0.152],
      tur: [-0.1, -0.262, -0.125, -0.305, -0.08, -0.402, 0.165, -0.402, 0.255, -0.332, 0.245, -0.272, 0.205, -0.262],
      mant: [0.24, -0.35, 0.035, 0.05], cup: [-0.02, -0.426, 0.065, 0.026], cup2: [0.08, -0.426, 0.065, 0.026], gun: [0.26, -0.328, 0.685, 0.011, 0],
      drums: [[-0.44, -0.235, 0.11, 0.045], [-0.3, -0.24, 0.1, 0.045]] },
    sherman: { wheels: [[-0.328, -0.046, 0.046], [-0.212, -0.046, 0.046], [-0.058, -0.046, 0.046], [0.058, -0.046, 0.046], [0.212, -0.046, 0.046], [0.328, -0.046, 0.046]],
      bogies: [-0.27, 0.0, 0.27], spr: [0.44, -0.118, 0.058], idl: [-0.455, -0.075, 0.042], rr: [[-0.29, -0.136, 0.02], [-0.02, -0.136, 0.02], [0.25, -0.136, 0.02]], top: -0.162,
      hull: [-0.49, -0.16, -0.49, -0.332, 0.22, -0.332, 0.43, -0.215, 0.495, -0.17, 0.49, -0.12, 0.44, -0.16],
      tur: [-0.2, -0.332, -0.225, -0.365, -0.21, -0.44, -0.1, -0.472, 0.08, -0.472, 0.18, -0.455, 0.215, -0.38, 0.19, -0.332],
      mant: [0.195, -0.425, 0.05, 0.062], cup: [-0.09, -0.492, 0.07, 0.022], gun: [0.23, -0.395, 0.61, 0.011, 0], mg: 1 }
  };
  /* tank(c, S, x, y, L, kind, dir, o) - o: col, rim [r,g,b], lx (rim side), snow, wreck, tread (phase) */
  function tank(c, S, x, y, L, kind, dir, o) {
    o = o || {};
    var K = TANKS[kind] || TANKS.panzer, col = o.col || [22, 20, 19], i, w;
    function draw(cc, pass) {
      c.fillStyle = rgba(cc);
      var s = K.spr, d = K.idl, ws = K.wheels, first = ws[0], last = ws[ws.length - 1];
      var fx = Math.max(s[0], d[0]), rx = Math.min(s[0], d[0]), fr = s[0] > d[0] ? s : d, rr = s[0] > d[0] ? d : s;
      polyF(c, [rr[0] - rr[2] * 1.05, rr[1], rr[0] - rr[2] * 0.5, K.top, fr[0] + fr[2] * 0.4, K.top, fr[0] + fr[2] * 1.05, fr[1], last[0] + last[2] * 0.8, 0.004, first[0] - first[2] * 0.8, 0.004]);
      polyF(c, K.hull);
      if (K.over) { polyF(c, [-0.5, -0.17, 0.44, -0.17, 0.44, -0.155, -0.5, -0.155]); }
      polyF(c, K.tur);
      c.fillRect(K.mant[0], K.mant[1], K.mant[2], K.mant[3]);
      c.fillRect(K.cup[0], K.cup[1], K.cup[2], K.cup[3] + 0.01);
      if (K.cup2) { c.fillRect(K.cup2[0], K.cup2[1], K.cup2[2], K.cup2[3] + 0.01); }
      var gn = K.gun, gy = gn[1] + (o.wreck ? 0.06 : 0), ge = o.wreck ? gn[2] * 0.9 : gn[2];
      polyF(c, [gn[0], gn[1] - gn[3], ge, gy - gn[3] * 0.85, ge, gy + gn[3] * 0.85, gn[0], gn[1] + gn[3]]);
      if (gn[4]) { c.fillRect(ge - 0.035, gy - gn[3] * 2.1, 0.04, gn[3] * 4.2); if (gn[4] > 1) { c.fillRect(ge - 0.075, gy - gn[3] * 1.7, 0.025, gn[3] * 3.4); } }
      if (K.mg) { polyF(c, [-0.12, -0.49, 0.06, -0.535, 0.062, -0.528, -0.118, -0.482]); }
      if (K.drums) { for (i = 0; i < K.drums.length; i++) { var dr = K.drums[i]; c.beginPath(); c.ellipse(dr[0] + dr[2] / 2, dr[1], dr[2] / 2, dr[3] / 2, 0, 0, TAU); c.fill(); } }
      if (K.bogies) { for (i = 0; i < K.bogies.length; i++) { var bx = K.bogies[i]; polyF(c, [bx - 0.085, -0.06, bx + 0.085, -0.06, bx + 0.045, -0.118, bx - 0.045, -0.118]); } }
    }
    c.save(); c.translate(x, y); c.scale(dir * L, L);
    if (o.wreck) { c.rotate(-0.04); }
    if (o.rim) { c.save(); c.translate((o.lx || -1) * 1.6 / L * dir, -1.4 / L); draw(o.rim, 1); c.restore(); }
    draw(col, 0);
    /* running gear in a lifted tone so the wheels read (R6) */
    var wc = o.wheel || mixc(col, o.rim || [120, 110, 96], 0.28), hub = shade(col, 0.8), ph = (o.tread || 0);
    c.fillStyle = rgba(wc);
    for (i = 0; i < K.wheels.length; i++) { w = K.wheels[i]; discF(c, w[0], w[1], w[2] * 0.9); }
    discF(c, K.spr[0], K.spr[1], K.spr[2] * 0.85); discF(c, K.idl[0], K.idl[1], K.idl[2] * 0.85);
    for (i = 0; i < K.rr.length; i++) { w = K.rr[i]; discF(c, w[0], w[1], w[2]); }
    c.fillStyle = rgba(hub);
    for (i = 0; i < K.wheels.length; i++) { w = K.wheels[i]; discF(c, w[0], w[1], w[2] * 0.38); }
    discF(c, K.spr[0], K.spr[1], K.spr[2] * 0.4); discF(c, K.idl[0], K.idl[1], K.idl[2] * 0.4);
    /* sprocket teeth turn; track links march along the lower run */
    c.fillStyle = rgba(wc);
    for (i = 0; i < 8; i++) { var an = ph * 6 + i * TAU / 8; discF(c, K.spr[0] + Math.cos(an) * K.spr[2] * 0.95, K.spr[1] + Math.sin(an) * K.spr[2] * 0.95, K.spr[2] * 0.14); }
    c.fillStyle = rgba(shade(wc, 0.75));
    var fw = K.wheels[0][0] - 0.02, lw = K.wheels[K.wheels.length - 1][0] + 0.02;
    for (i = 0; i < 30; i++) { var tx = fw + fract(i / 30 - ph * 0.9) * (lw - fw); c.fillRect(tx, -0.012, 0.008, 0.012); }
    if (o.snow) {
      c.fillStyle = 'rgba(232,236,240,0.9)';
      c.fillRect(K.hull[0], K.hull[3] - 0.012, 0.8, 0.014);
      c.fillRect(K.tur[4] || -0.18, K.tur[5] - 0.014, 0.25, 0.016);
    }
    c.restore();
  }
  /* truck: canvas tilt, cab, bonnet, rounded wings */
  function truck(c, x, y, L, dir, col, rim, ph) {
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, [-0.5, -0.1, -0.5, -0.36, -0.47, -0.43, -0.4, -0.46, 0.0, -0.46, 0.04, -0.4, 0.04, -0.1]);
      polyF(c, [0.06, -0.12, 0.06, -0.46, 0.2, -0.46, 0.25, -0.33, 0.47, -0.3, 0.5, -0.24, 0.5, -0.12]);
      polyF(c, [0.24, -0.1, 0.27, -0.2, 0.4, -0.2, 0.45, -0.1]);
      polyF(c, [-0.48, -0.08, 0.5, -0.08, 0.5, -0.13, -0.48, -0.13]);
      discF(c, 0.33, -0.075, 0.075); discF(c, -0.3, -0.075, 0.075); discF(c, -0.16, -0.075, 0.075);
    }
    c.save(); c.translate(x, y); c.scale(dir * L, L);
    if (rim) { c.save(); c.translate(-1.5 / L, -1.2 / L); draw(rim); c.restore(); }
    draw(col);
    c.fillStyle = rgba(mixc(col, rim || [120, 110, 90], 0.3));
    discF(c, 0.33, -0.075, 0.035); discF(c, -0.3, -0.075, 0.035); discF(c, -0.16, -0.075, 0.035);
    c.fillStyle = 'rgba(150,160,170,0.35)'; polyF(c, [0.09, -0.42, 0.18, -0.42, 0.21, -0.33, 0.09, -0.33]);
    c.restore();
  }
  /* field gun with shield, spoked wheel and split trail; fire 0..1 = recoil and flash */
  function fieldGun(c, S, x, y, L, dir, col, rim, fire) {
    var el = 0.32;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, [0.02, -0.16, -0.62, -0.01, -0.6, 0.01, 0.02, -0.12]);
      var bx = -0.05 - (fire > 0.7 ? (fire - 0.7) * 0.2 : 0);
      c.save(); c.translate(bx, -0.2); c.rotate(-el); c.fillRect(-0.1, -0.03, 0.78, 0.045); c.fillRect(-0.18, -0.06, 0.26, 0.1); c.fillRect(0.64, -0.037, 0.05, 0.06); c.restore();
      polyF(c, [0.06, -0.06, 0.12, -0.44, 0.2, -0.46, 0.17, -0.06]);
      c.beginPath(); c.arc(0.02, -0.13, 0.13, 0, TAU); c.fill();
    }
    c.save(); c.translate(x, y); c.scale(dir * L, L);
    if (rim) { c.save(); c.translate(-1.4 / L, -1.1 / L); draw(rim); c.restore(); }
    draw(col);
    c.strokeStyle = rgba(mixc(col, rim || [140, 120, 90], 0.45)); c.lineWidth = 0.012;
    c.beginPath(); for (var i = 0; i < 8; i++) { var a = i * PI / 4; c.moveTo(0.02, -0.13); c.lineTo(0.02 + Math.cos(a) * 0.12, -0.13 + Math.sin(a) * 0.12); } c.stroke();
    c.beginPath(); c.arc(0.02, -0.13, 0.115, 0, TAU); c.stroke();
    c.restore();
    if (fire > 0.9) {
      var ang = dir > 0 ? -el : PI + el, mx = x + dir * Math.cos(el) * 0.66 * L, my = y - 0.2 * L - Math.sin(el) * 0.66 * L;
      muzzle(c, mx, my, ang, L * 0.12, (fire - 0.9) * 10);
    }
  }
  /* steam locomotive and tender; ph turns the wheels and rods */
  function loco(c, x, y, L, dir, col, rim, ph, glowA) {
    var i, a;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, [-0.5, -0.05, -0.5, -0.23, -0.47, -0.25, -0.18, -0.25, -0.16, -0.23, -0.16, -0.05]);
      polyF(c, [-0.15, -0.07, -0.15, -0.3, -0.17, -0.3, -0.17, -0.325, 0.02, -0.325, 0.02, -0.3, 0.0, -0.3, 0.0, -0.07]);
      c.beginPath(); c.moveTo(-0.01, -0.12); c.lineTo(0.42, -0.12); c.lineTo(0.42, -0.215); c.quadraticCurveTo(0.2, -0.235, -0.01, -0.215); c.closePath(); c.fill();
      polyF(c, [0.42, -0.1, 0.47, -0.1, 0.47, -0.225, 0.42, -0.225]);
      polyF(c, [0.375, -0.2, 0.405, -0.2, 0.41, -0.29, 0.37, -0.29]);
      c.beginPath(); c.ellipse(0.22, -0.225, 0.035, 0.03, 0, PI, TAU); c.fill();
      c.beginPath(); c.ellipse(0.1, -0.222, 0.025, 0.022, 0, PI, TAU); c.fill();
      polyF(c, [-0.16, -0.095, 0.47, -0.095, 0.47, -0.11, -0.16, -0.11]);
      polyF(c, [0.33, -0.05, 0.42, -0.05, 0.42, -0.1, 0.33, -0.1]);
      polyF(c, [0.47, -0.04, 0.5, -0.04, 0.5, -0.07, 0.47, -0.07]);
      var wx = [0.03, 0.12, 0.21, 0.3];
      for (i = 0; i < wx.length; i++) { discF(c, wx[i], -0.045, 0.043); }
      discF(c, 0.4, -0.025, 0.024);
      var tx = [-0.46, -0.39, -0.27, -0.2];
      for (i = 0; i < tx.length; i++) { discF(c, tx[i], -0.028, 0.027); }
    }
    c.save(); c.translate(x, y); c.scale(dir * L, L);
    if (rim) { c.save(); c.translate(-1.4 / L, -1.2 / L); draw(rim); c.restore(); }
    draw(col);
    c.strokeStyle = rgba(mixc(col, rim || [150, 130, 100], 0.5)); c.lineWidth = 0.008;
    a = ph * TAU;
    c.beginPath(); c.moveTo(0.03 + Math.cos(a) * 0.024, -0.045 + Math.sin(a) * 0.024); c.lineTo(0.3 + Math.cos(a) * 0.024, -0.045 + Math.sin(a) * 0.024); c.lineTo(0.37, -0.075); c.stroke();
    if (glowA) {
      c.fillStyle = 'rgba(255,170,80,' + glowA + ')'; c.fillRect(-0.13, -0.28, 0.1, 0.07);
      addGlow(c, -0.08, -0.2, 0.18, [255, 140, 60], 0.3 * glowA);
    }
    c.restore();
  }
  /* wagons: freight (closed van, small barred vent), passenger, armoured */
  function wagon(c, x, y, L, kind, col, rim, lit) {
    var i;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      if (kind === 'armoured') {
        polyF(c, [-0.24, -0.04, -0.26, -0.13, -0.2, -0.2, 0.2, -0.2, 0.26, -0.13, 0.24, -0.04]);
        c.beginPath(); c.ellipse(0.0, -0.2, 0.07, 0.05, 0, PI, TAU); c.fill();
        polyF(c, [0.05, -0.225, 0.2, -0.238, 0.2, -0.228, 0.05, -0.215]);
      } else if (kind === 'passenger') {
        polyF(c, [-0.29, -0.04, -0.29, -0.19, 0.29, -0.19, 0.29, -0.04]);
        c.beginPath(); c.moveTo(-0.3, -0.19); c.quadraticCurveTo(0, -0.225, 0.3, -0.19); c.closePath(); c.fill();
      } else {
        polyF(c, [-0.24, -0.04, -0.24, -0.2, 0.24, -0.2, 0.24, -0.04]);
        c.beginPath(); c.moveTo(-0.25, -0.2); c.quadraticCurveTo(0, -0.222, 0.25, -0.2); c.closePath(); c.fill();
      }
      polyF(c, [-0.27, -0.03, 0.27, -0.03, 0.27, -0.045, -0.27, -0.045]);
      var wx = kind === 'passenger' ? [-0.22, -0.16, 0.16, 0.22] : [-0.17, -0.11, 0.11, 0.17];
      for (i = 0; i < wx.length; i++) { discF(c, wx[i], -0.022, 0.022); }
    }
    c.save(); c.translate(x, y); c.scale(L, L);
    if (rim) { c.save(); c.translate(-1.2 / L, -1.2 / L); draw(rim); c.restore(); }
    draw(col);
    var lc = mixc(col, rim || [130, 120, 100], 0.35);
    if (kind === 'freight' || !kind) {
      c.strokeStyle = rgba(lc); c.lineWidth = 0.004;
      c.beginPath(); c.moveTo(-0.06, -0.05); c.lineTo(-0.06, -0.19); c.moveTo(0.06, -0.05); c.lineTo(0.06, -0.19); c.moveTo(-0.24, -0.12); c.lineTo(0.24, -0.12); c.stroke();
      c.fillStyle = 'rgba(0,0,0,0.9)'; c.fillRect(0.14, -0.18, 0.06, 0.025);
      c.strokeStyle = rgba(lc); c.beginPath(); for (i = 1; i < 4; i++) { c.moveTo(0.14 + i * 0.015, -0.18); c.lineTo(0.14 + i * 0.015, -0.155); } c.stroke();
    } else if (kind === 'passenger') {
      c.fillStyle = lit ? 'rgba(255,208,130,' + lit + ')' : rgba(lc);
      for (i = 0; i < 8; i++) { c.fillRect(-0.25 + i * 0.065, -0.165, 0.045, 0.05); }
    }
    c.restore();
  }
  /* =====================================================================
   * 10. Period silhouettes (R9) - aircraft. Side profiles (unit fuselage
   *     length, nose +x), the diving Ju 87 head-on (inverted gull "W",
   *     spatted wheels), and planforms for formations seen from below.
   * ===================================================================== */
  function smoothF(c, p) {
    var n = p.length / 2, i, a, b;
    c.beginPath(); c.moveTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2);
    for (i = 1; i <= n; i++) { a = (i % n) * 2; b = ((i + 1) % n) * 2; c.quadraticCurveTo(p[a], p[a + 1], (p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2); }
    c.closePath(); c.fill();
  }
  var PROF = {
    spitfire: { f: [0.5, 0, 0.5, 0, 0.47, -0.035, 0.3, -0.056, 0.2, -0.06, 0.15, -0.108, 0.07, -0.122, 0.0, -0.112, -0.06, -0.075, -0.25, -0.052, -0.36, -0.046, -0.4, -0.13, -0.44, -0.205, -0.48, -0.218, -0.505, -0.19, -0.518, -0.1, -0.518, 0, -0.518, 0, -0.49, 0.022, -0.3, 0.042, -0.05, 0.06, 0.2, 0.06, 0.4, 0.04, 0.48, 0.022],
      wing: [-0.12, 0.05, 0.02, 0.034, 0.26, 0.03, 0.3, 0.045, 0.2, 0.07, 0.0, 0.074], tail: [-0.36, -0.01, -0.52, -0.004], glass: [0.14, -0.1, 0.02, -0.114, -0.04, -0.08], prop: 0.2 },
    bf109: { f: [0.5, 0.005, 0.5, 0.005, 0.47, -0.03, 0.4, -0.05, 0.22, -0.056, 0.17, -0.1, 0.17, -0.1, 0.1, -0.112, 0.02, -0.106, 0.02, -0.106, -0.02, -0.078, -0.3, -0.05, -0.37, -0.05, -0.4, -0.15, -0.45, -0.19, -0.5, -0.185, -0.52, -0.1, -0.52, 0, -0.52, 0, -0.48, 0.022, -0.2, 0.046, 0.1, 0.058, 0.3, 0.05, 0.45, 0.034],
      wing: [-0.08, 0.052, 0.05, 0.04, 0.24, 0.042, 0.26, 0.055, 0.1, 0.07], tail: [-0.38, -0.03, -0.52, -0.026], glass: [0.16, -0.098, 0.02, -0.102, -0.01, -0.08], prop: 0.19, strut: 1 },
    stuka: { f: [0.5, 0.012, 0.5, 0.012, 0.47, -0.04, 0.38, -0.062, 0.25, -0.07, 0.18, -0.08, 0.14, -0.13, 0.1, -0.142, -0.16, -0.132, -0.2, -0.09, -0.35, -0.062, -0.38, -0.08, -0.41, -0.23, -0.41, -0.23, -0.48, -0.25, -0.5, -0.2, -0.52, -0.03, -0.52, -0.03, -0.45, 0.02, -0.2, 0.05, 0.0, 0.07, 0.2, 0.075, 0.3, 0.1, 0.38, 0.09, 0.45, 0.05],
      wing: [-0.06, 0.075, 0.05, 0.06, 0.24, 0.058, 0.27, 0.075, 0.12, 0.09], tail: [-0.36, -0.045, -0.52, -0.04], glass: [0.13, -0.125, -0.15, -0.125, -0.18, -0.092], prop: 0.2, spats: 1, strut: 1 },
    he111: { f: [0.5, 0, 0.49, -0.05, 0.45, -0.085, 0.38, -0.1, 0.2, -0.105, 0.0, -0.1, -0.05, -0.12, -0.1, -0.1, -0.3, -0.07, -0.36, -0.07, -0.4, -0.12, -0.44, -0.2, -0.48, -0.22, -0.51, -0.18, -0.52, -0.05, -0.5, 0.0, -0.3, 0.03, -0.05, 0.05, -0.02, 0.085, 0.12, 0.085, 0.15, 0.05, 0.35, 0.05, 0.45, 0.04, 0.49, 0.03],
      wing: [-0.12, 0.022, 0.1, 0.012, 0.3, 0.012, 0.32, 0.03, 0.1, 0.04], tail: [-0.38, -0.03, -0.52, -0.03], nose: 1, eng: [[0.06, 0.36, 0.035, 0.1]], prop: 0.13 },
    lancaster: { f: [0.5, 0.01, 0.49, -0.04, 0.44, -0.07, 0.34, -0.08, 0.3, -0.13, 0.18, -0.13, 0.14, -0.085, -0.08, -0.08, -0.1, -0.118, -0.16, -0.118, -0.18, -0.08, -0.4, -0.06, -0.47, -0.05, -0.52, -0.03, -0.54, 0.0, -0.45, 0.03, -0.1, 0.062, 0.3, 0.06, 0.45, 0.04],
      wing: [-0.12, 0.0, 0.1, -0.01, 0.3, -0.008, 0.32, 0.008, 0.1, 0.018], tail: [-0.36, -0.03, -0.52, -0.03], nose: 1, fins: [[-0.45, -0.1, 0.05, 0.12]], eng: [[0.1, 0.3, 0.02, 0.085], [0.06, 0.26, -0.01, 0.07]], prop: 0.12 },
    b17: { f: [0.5, 0.0, 0.48, -0.04, 0.42, -0.06, 0.3, -0.065, 0.26, -0.105, 0.14, -0.112, 0.1, -0.13, 0.04, -0.112, -0.2, -0.1, -0.35, -0.14, -0.42, -0.25, -0.46, -0.3, -0.5, -0.29, -0.52, -0.22, -0.53, -0.04, -0.545, -0.01, -0.45, 0.03, -0.06, 0.06, -0.03, 0.095, 0.03, 0.095, 0.06, 0.06, 0.3, 0.05, 0.45, 0.03],
      wing: [-0.12, 0.012, 0.1, 0.0, 0.3, 0.0, 0.32, 0.018, 0.1, 0.03], tail: [-0.38, -0.02, -0.53, -0.02], nose: 1, eng: [[0.1, 0.32, 0.03, 0.08], [0.05, 0.27, 0.0, 0.065]], prop: 0.12 },
    b29: { f: [0.5, 0.0, 0.49, -0.045, 0.46, -0.07, 0.4, -0.075, 0.1, -0.075, 0.07, -0.09, 0.03, -0.075, -0.3, -0.075, -0.33, -0.08, -0.42, -0.3, -0.48, -0.31, -0.5, -0.25, -0.52, -0.04, -0.545, -0.02, -0.4, 0.06, 0.4, 0.07, 0.48, 0.04],
      wing: [-0.1, 0.02, 0.1, 0.01, 0.28, 0.012, 0.3, 0.026, 0.1, 0.034], tail: [-0.37, -0.02, -0.52, -0.02], nose: 1, eng: [[0.1, 0.32, 0.04, 0.075], [0.05, 0.27, 0.012, 0.06]], prop: 0.12 },
    zero: { f: [0.5, 0.05, 0.5, -0.05, 0.5, -0.05, 0.47, -0.072, 0.3, -0.062, 0.16, -0.066, 0.12, -0.122, 0.0, -0.132, -0.15, -0.106, -0.2, -0.072, -0.35, -0.046, -0.38, -0.08, -0.43, -0.18, -0.48, -0.19, -0.51, -0.12, -0.51, 0.0, -0.3, 0.035, 0.0, 0.06, 0.3, 0.06, 0.45, 0.06, 0.5, 0.05],
      wing: [-0.1, 0.055, 0.05, 0.045, 0.28, 0.045, 0.3, 0.06, 0.1, 0.075], tail: [-0.36, -0.01, -0.51, -0.008], glass: [0.11, -0.115, -0.14, -0.1, -0.19, -0.07], prop: 0.2 },
    c47: { f: [0.5, 0.0, 0.49, -0.05, 0.44, -0.08, 0.4, -0.085, 0.36, -0.11, 0.3, -0.115, 0.0, -0.11, -0.3, -0.08, -0.33, -0.08, -0.38, -0.2, -0.43, -0.27, -0.48, -0.27, -0.51, -0.2, -0.52, -0.02, -0.4, 0.02, -0.2, 0.06, 0.3, 0.07, 0.45, 0.05],
      wing: [-0.1, 0.045, 0.1, 0.035, 0.3, 0.035, 0.32, 0.05, 0.1, 0.06], tail: [-0.37, -0.02, -0.52, -0.02], win: 1, eng: [[0.12, 0.38, 0.06, 0.09]], prop: 0.15 },
    biplane: { f: [0.5, 0.06, 0.5, -0.06, 0.5, -0.06, 0.46, -0.07, 0.3, -0.06, 0.12, -0.07, 0.06, -0.09, 0.02, -0.07, -0.1, -0.065, -0.4, -0.04, -0.43, -0.15, -0.5, -0.16, -0.52, -0.02, -0.4, 0.02, 0.0, 0.05, 0.3, 0.06, 0.5, 0.06],
      wing: [-0.02, 0.07, 0.3, 0.065, 0.33, 0.08, 0.0, 0.085], upper: [-0.06, -0.22, 0.34, -0.225, 0.36, -0.205, -0.04, -0.2], tail: [-0.38, -0.02, -0.52, -0.02], prop: 0.22, bi: 1 },
    ju52: { f: [0.5, 0.06, 0.5, -0.06, 0.5, -0.06, 0.45, -0.075, 0.33, -0.085, 0.29, -0.125, 0.2, -0.13, -0.3, -0.1, -0.38, -0.1, -0.43, -0.24, -0.5, -0.24, -0.52, -0.03, -0.3, 0.03, 0.0, 0.065, 0.35, 0.065, 0.5, 0.06],
      wing: [-0.06, 0.06, 0.3, 0.05, 0.32, 0.068, 0.0, 0.078], tail: [-0.38, -0.03, -0.52, -0.03], eng: [[0.1, 0.34, 0.1, 0.07]], prop: 0.16, corr: 1, gear: 1 }
  };
  var PKIND = { bomber: 'he111', fighter: 'spitfire', lancaster: 'lancaster', b17: 'b17', b29: 'b29', stuka: 'stuka', zero: 'zero', biplane: 'biplane', spitfire: 'spitfire', bf109: 'bf109', he111: 'he111', c47: 'c47', ju52: 'ju52' };
  /* side profile: x,y centre, L fuselage length px, dir, bank (radians), o: col, rim, glass, t */
  function planeSide(c, S, x, y, L, kind, dir, ang, o) {
    o = o || {};
    var P = PROF[PKIND[kind] || kind] || PROF.spitfire, col = o.col || [18, 18, 20], i, e;
    var W2 = PLAN[PKIND[kind] || kind] || PLAN.spitfire, wr = W2.root, wy0 = P.wing[1] + 0.005;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      if (W2.ell) { c.beginPath(); c.ellipse(W2.wx + 0.02, wy0 + 0.035, wr * 0.62, 0.05, -0.04, 0, TAU); c.fill(); }
      else { smoothF(c, [W2.wx + wr * 0.62, wy0 - 0.004, W2.wx + wr * 0.4, wy0 + 0.075, W2.wx - wr * 0.45, wy0 + 0.078, W2.wx - wr * 0.7, wy0 + 0.02, W2.wx - wr * 0.5, wy0 - 0.004]); }
      smoothF(c, P.f);
      polyF(c, P.wing);
      polyF(c, [P.tail[0], P.tail[1] - 0.008, P.tail[2], P.tail[3] - 0.006, P.tail[2], P.tail[3] + 0.006, P.tail[0], P.tail[1] + 0.01]);
      if (P.upper) {
        polyF(c, P.upper);
        c.fillRect(0.05, -0.21, 0.012, 0.28); c.fillRect(0.28, -0.21, 0.012, 0.28); c.fillRect(0.12, -0.21, 0.01, 0.15);
        polyF(c, [0.18, 0.06, 0.2, 0.06, 0.24, 0.2, 0.22, 0.2]); discF(c, 0.23, 0.2, 0.045);
      }
      if (P.eng) { for (i = 0; i < P.eng.length; i++) { e = P.eng[i]; smoothF(c, [e[0], e[2] + e[3] / 2, e[0], e[2] - e[3] / 2, e[1], e[2] - e[3] / 2, e[1] + 0.02, e[2], e[1], e[2] + e[3] / 2]); } }
      if (P.fins) { for (i = 0; i < P.fins.length; i++) { e = P.fins[i]; c.beginPath(); c.ellipse(e[0], e[1], e[2], e[3], 0, 0, TAU); c.fill(); } }
      if (P.spats) {
        polyF(c, [0.13, 0.07, 0.17, 0.07, 0.2, 0.19, 0.16, 0.19]);
        smoothF(c, [0.08, 0.235, 0.12, 0.18, 0.2, 0.17, 0.26, 0.2, 0.24, 0.26, 0.2, 0.28, 0.1, 0.28]);
      }
      if (P.gear) { polyF(c, [0.18, 0.065, 0.2, 0.065, 0.23, 0.17, 0.21, 0.17]); smoothF(c, [0.17, 0.2, 0.2, 0.15, 0.27, 0.16, 0.28, 0.21, 0.24, 0.24, 0.18, 0.24]); }
      if (P.strut) { polyF(c, [-0.44, -0.03, -0.43, -0.03, -0.41, 0.02, -0.42, 0.02]); }
    }
    c.save(); c.translate(x, y); c.rotate(ang || 0); c.scale(dir * L, L);
    if (o.rim) { c.save(); c.translate(0, -1.3 / L); draw(o.rim); c.restore(); }
    draw(col);
    var lc = o.rim || [150, 150, 160];
    if (P.glass) { c.fillStyle = rgba(lc, 0.55); polyF(c, [P.glass[0], P.glass[1], P.glass[2], P.glass[3], P.glass[4], P.glass[5], P.glass[4] + 0.01, P.glass[5] + 0.015, P.glass[0] - 0.02, P.glass[1] + 0.02]); }
    if (P.nose) { c.strokeStyle = rgba(lc, 0.5); c.lineWidth = 0.006; c.beginPath(); c.arc(0.42, -0.02, 0.07, -1.3, 1.1); c.arc(0.44, -0.02, 0.045, -1.2, 1.0); c.stroke(); }
    if (P.win) { c.fillStyle = rgba(lc, 0.45); for (i = 0; i < 7; i++) { c.fillRect(-0.24 + i * 0.07, -0.07, 0.025, 0.028); } }
    if (P.corr) { c.strokeStyle = rgba(lc, 0.25); c.lineWidth = 0.004; c.beginPath(); for (i = 0; i < 16; i++) { c.moveTo(-0.3 + i * 0.04, -0.09); c.lineTo(-0.3 + i * 0.04, 0.05); } c.stroke(); }
    /* spinning propellers: a pale disc and a blurred blade */
    var ps = [[P.f[0] + 0.012, 0]];
    if (P.eng) { for (i = 0; i < P.eng.length; i++) { ps.push([P.eng[i][1] + 0.025, P.eng[i][2]]); } if (P.eng.length && !P.corr) { ps.shift(); } }
    for (i = 0; i < ps.length; i++) {
      c.fillStyle = rgba(lc, 0.26); c.beginPath(); c.ellipse(ps[i][0], ps[i][1], 0.016, P.prop, 0, 0, TAU); c.fill();
      c.strokeStyle = rgba(lc, 0.35); c.lineWidth = 0.006; c.beginPath(); c.ellipse(ps[i][0], ps[i][1], 0.016, P.prop, 0, -1.2, 1.2); c.stroke();
      c.fillStyle = rgba(col, 0.55); var bl = Math.sin((S ? S.f : 0) * 2.3 + i) * P.prop; c.fillRect(ps[i][0] - 0.005, ps[i][1] - Math.abs(bl), 0.01, Math.abs(bl) * 2);
      c.fillStyle = rgba(col); c.beginPath(); c.ellipse(ps[i][0] - 0.004, ps[i][1], 0.022, 0.028, 0, 0, TAU); c.fill();
    }
    c.restore();
  }
  /* the Ju 87 diving at the camera: inverted-gull wings, spatted legs, prop disc */
  function stukaFront(c, S, x, y, s, roll, col, rim) {
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, [-0.07, -0.02, -0.3, 0.1, -0.32, 0.12, -0.62, -0.02, -0.64, 0.0, -0.33, 0.16, -0.28, 0.15, -0.06, 0.05]);
      polyF(c, [0.07, -0.02, 0.3, 0.1, 0.32, 0.12, 0.62, -0.02, 0.64, 0.0, 0.33, 0.16, 0.28, 0.15, 0.06, 0.05]);
      smoothF(c, [-0.33, 0.14, -0.29, 0.14, -0.27, 0.3, -0.3, 0.36, -0.35, 0.3]);
      smoothF(c, [0.33, 0.14, 0.29, 0.14, 0.27, 0.3, 0.3, 0.36, 0.35, 0.3]);
      discF(c, 0, 0.0, 0.1);
      polyF(c, [-0.02, -0.06, 0.02, -0.06, 0.012, -0.3, -0.012, -0.3]);
      polyF(c, [-0.24, -0.11, 0.24, -0.11, 0.24, -0.095, -0.24, -0.095]);
      smoothF(c, [-0.05, -0.08, 0.05, -0.08, 0.04, -0.15, -0.04, -0.15]);
    }
    c.save(); c.translate(x, y); c.rotate(roll || 0); c.scale(s, s);
    if (rim) { c.save(); c.translate(0, -1.4 / s); draw(rim); c.restore(); }
    draw(col);
    c.fillStyle = rgba(rim || [160, 160, 170], 0.14); c.beginPath(); c.arc(0, 0, 0.2, 0, TAU); c.fill();
    c.restore();
  }
  /* planforms, from below: formations and bombers over a city */
  var PLAN = {
    lancaster: { span: 1.46, root: 0.2, tip: 0.08, wx: 0.1, eng: [0.2, 0.42], tailS: 0.52, fins: 1, fw: 0.07 },
    b17: { span: 1.4, root: 0.25, tip: 0.08, wx: 0.1, eng: [0.18, 0.38], tailS: 0.6, fw: 0.08 },
    b29: { span: 1.43, root: 0.17, tip: 0.05, wx: 0.08, eng: [0.18, 0.37], tailS: 0.48, fw: 0.08 },
    he111: { span: 1.37, root: 0.24, tip: 0.07, wx: 0.1, eng: [0.2], tailS: 0.44, fw: 0.08, ell: 1 },
    c47: { span: 1.5, root: 0.21, tip: 0.07, wx: 0.12, eng: [0.18], tailS: 0.5, fw: 0.08 },
    ju52: { span: 1.5, root: 0.24, tip: 0.1, wx: 0.1, eng: [0.2, 0.0], tailS: 0.45, fw: 0.08 },
    spitfire: { span: 1.22, root: 0.25, tip: 0.03, wx: 0.1, eng: [], tailS: 0.34, fw: 0.07, ell: 1 },
    bf109: { span: 1.12, root: 0.2, tip: 0.1, wx: 0.1, eng: [], tailS: 0.32, fw: 0.065 },
    zero: { span: 1.3, root: 0.22, tip: 0.1, wx: 0.12, eng: [], tailS: 0.34, fw: 0.08 },
    stuka: { span: 1.26, root: 0.22, tip: 0.09, wx: 0.1, eng: [], tailS: 0.36, fw: 0.075, gull: 1 },
    biplane: { span: 1.2, root: 0.2, tip: 0.2, wx: 0.1, eng: [], tailS: 0.3, fw: 0.07 }
  };
  function planeTop(c, S, x, y, L, kind, ang, col, rim) {
    var P = PLAN[PKIND[kind] || kind] || PLAN.lancaster, i, h = P.span / 2;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      smoothF(c, [0.5, 0, 0.46, -P.fw * 0.6, 0.2, -P.fw * 0.5, -0.3, -P.fw * 0.3, -0.5, -0.012, -0.5, 0.012, -0.3, P.fw * 0.3, 0.2, P.fw * 0.5, 0.46, P.fw * 0.6]);
      var le = P.wx + P.root / 2, te = P.wx - P.root / 2, tle = P.wx + P.tip / 2 - 0.02, tte = P.wx - P.tip / 2 - 0.02, sd;
      for (sd = -1; sd <= 1; sd += 2) {
        if (P.ell) { smoothF(c, [le, 0, le - 0.01, sd * h * 0.6, tle - 0.03, sd * h * 0.95, (tle + tte) / 2 - 0.03, sd * h * 1.02, tte, sd * h * 0.8, te, sd * h * 0.3, te, 0]); }
        else if (P.gull) { polyF(c, [le, 0, le - 0.005, sd * h * 0.32, tle, sd * h, tte, sd * h, te + 0.01, sd * h * 0.32, te, 0]); }
        else { polyF(c, [le, 0, tle, sd * h * 0.97, tle - 0.02, sd * h, tte + 0.01, sd * h, tte, sd * h * 0.97, te, 0]); }
        polyF(c, [-0.36, 0, -0.39, sd * P.tailS / 2, -0.47, sd * P.tailS / 2, -0.5, 0]);
        if (P.fins) { c.beginPath(); c.ellipse(-0.44, sd * P.tailS / 2, 0.065, 0.014, 0, 0, TAU); c.fill(); }
        for (i = 0; i < P.eng.length; i++) {
          if (!P.eng[i]) { continue; }
          var ey = sd * h * P.eng[i] * 2;
          smoothF(c, [le + 0.1, ey - 0.03, le + 0.1, ey + 0.03, te + 0.02, ey + 0.022, te + 0.02, ey - 0.022]);
        }
      }
    }
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(L, L);
    if (rim) { c.save(); c.translate(-1 / L, -1.2 / L); draw(rim); c.restore(); }
    draw(col);
    c.fillStyle = rgba(rim || [150, 150, 160], 0.24);
    for (i = 0; i < P.eng.length; i++) {
      if (!P.eng[i]) { continue; }
      var le2 = P.wx + P.root / 2 + 0.105;
      c.beginPath(); c.ellipse(le2, -h * P.eng[i] * 2, 0.012, 0.09, 0, 0, TAU); c.ellipse(le2, h * P.eng[i] * 2, 0.012, 0.09, 0, 0, TAU); c.fill();
    }
    if (!P.eng.length || P.eng[1] === 0) { c.beginPath(); c.ellipse(0.51, 0, 0.012, 0.13, 0, 0, TAU); c.fill(); }
    c.restore();
  }
  /* a fighter banking: its planform foreshortened, the fin standing off it */
  function planeBank(c, S, x, y, L, kind, heading, sq, col, rim) {
    c.save(); c.translate(x, y); c.rotate(heading);
    c.fillStyle = rgba(col);
    polyF(c, [-0.34 * L, 0, -0.5 * L, 0, -0.51 * L, -0.17 * L * (1 - sq * 0.7), -0.45 * L, -0.18 * L * (1 - sq * 0.7)]);
    c.scale(1, sq);
    planeTop(c, S, 0, 0, L, kind, 0, col, rim);
    c.restore();
  }
  /* =====================================================================
   * 13. Scenery: skylines painted once per shot into slots (R24), with
   *     lit windows and rim-lit roofs (R6); hills, trees, rubble, wire.
   * ===================================================================== */
  function skyline(name, seed, o) {
    var W2 = o.w || CW + 360, H2 = o.h || 320, cv = slot(name, W2, H2), g = cv.getContext('2d'), r = rng(seed), x = -10, i, b, list = [];
    var style = o.style || 'euro';
    while (x < W2) {
      var bw = (style === 'asian' ? 34 : 24) + r() * (style === 'asian' ? 70 : 58), bh = o.hMin + r() * (o.hMax - o.hMin);
      if (o.gap && x + bw > o.gap[0] && x < o.gap[1]) { bh *= 0.42; }
      list.push([x, bw, bh, r(), r(), r()]);
      x += bw + (r() < 0.18 ? r() * 10 : 0);
    }
    function shapes(fill, off) {
      g.fillStyle = fill;
      for (i = 0; i < list.length; i++) {
        b = list[i];
        var bx = b[0] + off[0], w = b[1], hg = b[2], k = b[3], ty = H2 - hg + off[1], m;
        if (style === 'ruin') {
          g.beginPath(); g.moveTo(bx, H2); g.lineTo(bx, ty + hg * 0.2 * b[4]);
          for (m = 1; m <= 5; m++) { g.lineTo(bx + w * m / 5, ty + (H(seed + i * 7 + m) * 0.55) * hg * (m % 2 ? 1 : 0.35)); }
          g.lineTo(bx + w, H2); g.closePath(); g.fill();
          if (b[5] > 0.7) { g.fillRect(bx + w * 0.4, ty - hg * 0.25, 5, hg * 0.3); }
          continue;
        }
        g.fillRect(bx, ty, w, hg);
        if (style === 'asian') {
          g.beginPath(); g.moveTo(bx - 8, ty + 2); g.quadraticCurveTo(bx + w * 0.2, ty - 2, bx + w * 0.3, ty - 12); g.lineTo(bx + w * 0.7, ty - 12);
          g.quadraticCurveTo(bx + w * 0.8, ty - 2, bx + w + 8, ty + 2); g.closePath(); g.fill();
          if (k > 0.8) { for (m = 0; m < 3; m++) { var pw = w * (0.8 - m * 0.18); g.fillRect(bx + (w - pw) / 2, ty - 14 - m * 16, pw, 10); g.fillRect(bx + (w - pw) / 2 - 5, ty - 16 - m * 16, pw + 10, 3); } }
          continue;
        }
        if (k < 0.24) { g.beginPath(); g.moveTo(bx - 2, ty); g.lineTo(bx + w / 2, ty - w * 0.45); g.lineTo(bx + w + 2, ty); g.closePath(); g.fill(); }
        else if (k < 0.38) { g.beginPath(); g.moveTo(bx - 2, ty); g.lineTo(bx + 6, ty - 14); g.lineTo(bx + w - 6, ty - 14); g.lineTo(bx + w + 2, ty); g.closePath(); g.fill(); g.fillRect(bx + w * 0.3, ty - 22, 6, 10); }
        else if (k < 0.46 && w > 40) { g.beginPath(); g.arc(bx + w / 2, ty, w * 0.28, PI, TAU); g.fill(); g.fillRect(bx + w / 2 - 1.5, ty - w * 0.28 - 12, 3, 12); }
        else if (k < 0.53) { g.fillRect(bx + w * 0.35, ty - 30, w * 0.3, 30); g.beginPath(); g.moveTo(bx + w * 0.33, ty - 30); g.lineTo(bx + w / 2, ty - 30 - w * 1.1); g.lineTo(bx + w * 0.67, ty - 30); g.closePath(); g.fill(); }
        else if (k < 0.72) { for (m = 0; m < 3; m++) { if (H(seed + i * 3 + m) > 0.45) { g.fillRect(bx + 4 + m * (w - 10) / 3, ty - 8 - H(i + m) * 8, 5, 16); } } }
        else { g.fillRect(bx - 1, ty - 3, w + 2, 3); if (b[4] > 0.7) { g.fillRect(bx + w * 0.6, ty - 16, 12, 13); g.fillRect(bx + w * 0.6 + 2, ty - 20, 8, 4); } }
        if (style === 'industrial' && b[5] > 0.72) { g.fillRect(bx + w * 0.5, ty - hg * 0.9, 7, hg * 0.9); g.fillRect(bx + w * 0.5 - 1, ty - hg * 0.9, 9, 3); }
      }
    }
    if (o.rim) { shapes(rgba(o.rim), [o.rx || -1.5, -1.6]); }
    shapes(rgba(o.col), [0, 0]);
    if (style === 'ruin') {
      g.globalCompositeOperation = 'destination-out';
      for (i = 0; i < list.length; i++) {
        b = list[i];
        for (var wy = 0; wy < 5; wy++) { for (var wx2 = 0; wx2 < 3; wx2++) {
          if (H(seed + i * 31 + wy * 5 + wx2) > 0.45) { g.fillRect(b[0] + 5 + wx2 * (b[1] - 10) / 3, H2 - b[2] * 0.9 + wy * 22, 7, 11); }
        } }
      }
      g.globalCompositeOperation = 'source-over';
    }
    if (o.win) {
      var lit = o.win, wc = o.wcol || [255, 206, 128];
      for (i = 0; i < list.length; i++) {
        b = list[i];
        var cols = Math.max(1, Math.floor((b[1] - 8) / 11)), rows = Math.max(1, Math.floor((b[2] - 14) / 16)), rr, cc2;
        for (rr = 0; rr < rows; rr++) { for (cc2 = 0; cc2 < cols; cc2++) {
          var hk = H(seed + i * 97 + rr * 13 + cc2);
          if (hk < (lit >= 2 ? 0.55 : 0.16)) {
            var px = b[0] + 5 + cc2 * 11, py = H2 - b[2] + 10 + rr * 16;
            g.fillStyle = rgba(wc, 0.55 + hk * 0.8); g.fillRect(px, py, 5, 7);
            if (hk < 0.05) { g.globalCompositeOperation = 'lighter'; glow(g, px + 2.5, py + 3.5, 14, wc, 0.25); g.globalCompositeOperation = 'source-over'; }
          }
        } }
      }
    }
    if (o.snow) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(230,234,238,0.8)'; for (i = 0; i < list.length; i++) { g.fillRect(list[i][0], H2 - list[i][2] - 2, list[i][1], 3); } g.globalCompositeOperation = 'source-over'; }
    return cv;
  }
  function drawSprite(c, cv, x, y) { if (cv) { c.drawImage(cv, x, y); } }
  function hills(c, x0, x1, y, amp, freq, seed, col, bottom) {
    var x, st = 12;
    c.fillStyle = rgba(col); c.beginPath(); c.moveTo(x0, bottom || CH + 60);
    for (x = x0; x <= x1 + st; x += st) { c.lineTo(x, y - fbm1(x * freq, seed) * amp); }
    c.lineTo(x1 + st, bottom || CH + 60); c.closePath(); c.fill();
  }
  function hillY(x, y, amp, freq, seed) { return y - fbm1(x * freq, seed) * amp; }
  function pine(c, x, y, h, col) {
    var i, n = 5, w;
    c.fillStyle = rgba(col); c.fillRect(x - h * 0.02, y - h * 0.2, h * 0.04, h * 0.2);
    c.beginPath();
    for (i = 0; i < n; i++) {
      var t0 = y - h * 0.12 - i * h * 0.17; w = h * (0.34 - i * 0.055);
      c.moveTo(x - w, t0); c.lineTo(x, t0 - h * 0.3); c.lineTo(x + w, t0); c.closePath();
    }
    c.fill();
  }
  function birch(c, S, x, y, h, col, bark, seed) {
    c.fillStyle = rgba(bark); c.fillRect(x - h * 0.012, y - h, h * 0.024, h);
    c.fillStyle = rgba(col, 0.9);
    for (var i = 0; i < 6; i++) { c.fillRect(x - h * 0.012, y - h * (0.2 + i * 0.13) - H(seed + i) * 6, h * 0.024, 2); }
    c.strokeStyle = rgba(bark, 0.8); c.lineWidth = 1;
    c.beginPath();
    for (i = 0; i < 5; i++) { var by = y - h * (0.5 + i * 0.1); c.moveTo(x, by); c.lineTo(x + (H(seed + i * 3) - 0.5) * h * 0.4, by - h * 0.12); }
    c.stroke();
  }
  function palm(c, S, x, y, h, col, seed, sway) {
    var bend = h * 0.18 * (H(seed) - 0.3), tx = x + bend, ty = y - h, i, a, L;
    sway = sway || 0;
    c.strokeStyle = rgba(col); c.lineWidth = h * 0.035; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + bend * 0.2, y - h * 0.5, tx, ty); c.stroke();
    c.fillStyle = rgba(col);
    for (i = 0; i < 7; i++) {
      a = -PI / 2 + (i - 3) * 0.48 + Math.sin(S.t * 1.2 + i + seed) * 0.05 * sway; L = h * (0.42 + H(seed + i) * 0.15);
      var ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 + L * 0.35;
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.7 - L * 0.1, ex, ey);
      c.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.7 + L * 0.02, tx, ty + 2); c.fill();
    }
    c.lineCap = 'butt';
  }
  function broadleaf(c, x, y, h, col, seed) {
    c.fillStyle = rgba(col); c.fillRect(x - h * 0.03, y - h * 0.45, h * 0.06, h * 0.45);
    c.beginPath();
    for (var i = 0; i < 7; i++) { var a = i / 7 * TAU, r = h * (0.2 + H(seed + i) * 0.1); c.moveTo(x + Math.cos(a) * h * 0.18 + r, y - h * 0.62 + Math.sin(a) * h * 0.14); c.arc(x + Math.cos(a) * h * 0.18, y - h * 0.62 + Math.sin(a) * h * 0.14, r, 0, TAU); }
    c.fill();
  }
  function bareTree(c, x, y, h, col, seed) {
    c.strokeStyle = rgba(col); c.lineCap = 'round';
    function br(x0, y0, a, L, w, d) {
      if (d > 4 || L < 3) { return; }
      var x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
      c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      br(x1, y1, a - 0.35 - H(seed + d * 7) * 0.3, L * 0.7, w * 0.65, d + 1);
      br(x1, y1, a + 0.3 + H(seed + d * 11 + 1) * 0.3, L * 0.66, w * 0.62, d + 1);
    }
    br(x, y, -PI / 2 + (H(seed) - 0.5) * 0.2, h * 0.42, h * 0.05, 0);
    c.lineCap = 'butt';
  }
  function rubble(c, x0, x1, y, h, seed, col, rim) {
    var x, i, n = Math.max(4, Math.round((x1 - x0) / 18));
    if (rim) { c.fillStyle = rgba(rim); c.beginPath(); c.moveTo(x0, y + 5); for (i = 0; i <= n; i++) { x = x0 + (x1 - x0) * i / n; c.lineTo(x - 1, y - 1.5 - h * (0.25 + 0.75 * Math.sin(i / n * PI)) * (0.55 + 0.45 * H(seed + i))); } c.lineTo(x1, y + 5); c.closePath(); c.fill(); }
    c.fillStyle = rgba(col); c.beginPath(); c.moveTo(x0, y + 5);
    for (i = 0; i <= n; i++) { x = x0 + (x1 - x0) * i / n; c.lineTo(x, y - h * (0.25 + 0.75 * Math.sin(i / n * PI)) * (0.55 + 0.45 * H(seed + i))); }
    c.lineTo(x1, y + 5); c.closePath(); c.fill();
    c.strokeStyle = rgba(col); c.lineWidth = Math.max(1.5, h * 0.06);
    c.beginPath();
    for (i = 0; i < 3; i++) { var bx = x0 + (x1 - x0) * (0.2 + H(seed + i * 5) * 0.6), by = y - h * 0.5; c.moveTo(bx, by); c.lineTo(bx + (H(seed + i * 7) - 0.5) * h * 1.6, by - h * (0.4 + H(seed + i * 9) * 0.6)); }
    c.stroke();
  }
  function wire(c, x0, x1, y, h, seed, col) {
    var x, i, n = Math.round((x1 - x0) / 70);
    c.strokeStyle = rgba(col); c.lineWidth = 2.2;
    c.beginPath();
    for (i = 0; i <= n; i++) { x = x0 + (x1 - x0) * i / n; c.moveTo(x, y); c.lineTo(x + (H(seed + i) - 0.5) * 8, y - h); }
    c.stroke();
    c.lineWidth = 1.1; c.beginPath();
    for (x = x0; x < x1; x += h * 0.22) { c.moveTo(x + h * 0.22, y - h * 0.5); c.ellipse(x + h * 0.11, y - h * 0.5, h * 0.12, h * 0.45, 0.35, 0, TAU); }
    c.stroke();
    c.beginPath(); c.moveTo(x0, y - h * 0.95); c.lineTo(x1, y - h * 0.9); c.moveTo(x0, y - h * 0.55); c.lineTo(x1, y - h * 0.6); c.stroke();
  }
  /* a gutted wall: the light behind shows through its empty windows */
  function gutted(c, x, y, w, h, seed, col, rim) {
    var i, j;
    if (rim) { c.fillStyle = rgba(rim); c.fillRect(x - 1.5, y - h - 1.5, w + 1, h); }
    c.save();
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h);
    for (i = 1; i <= 6; i++) { c.lineTo(x + w * i / 6, y - h * (0.55 + 0.45 * H(seed + i))); }
    c.lineTo(x + w, y); c.closePath();
    var cols = Math.max(1, Math.floor(w / 30)), rows = Math.max(1, Math.floor(h / 42));
    for (i = 0; i < cols; i++) { for (j = 0; j < rows; j++) {
      var wx = x + 9 + i * (w - 12) / cols, wy = y - h + 18 + j * 42;
      c.moveTo(wx, wy); c.lineTo(wx, wy + 24); c.lineTo(wx + 13, wy + 24); c.lineTo(wx + 13, wy); c.lineTo(wx + 6.5, wy - 5); c.closePath();
    } }
    c.fillStyle = rgba(col); c.fill('evenodd');
    c.restore();
  }
  /* =====================================================================
   * 11. The sea and ships (R9, R11): waves are drawn strokes that differ
   *     row by row and travel (never a repeating scale pattern).
   * ===================================================================== */
  function sea(c, S, hy, o) {
    o = o || {};
    var top = o.top || [70, 74, 82], bot = o.bot || [14, 16, 20], hi = o.hi || [200, 204, 210], lx = o.lx == null ? -1 : o.lx, r, z, y, x, k, amp, seg, rs, n;
    var g = c.createLinearGradient(0, hy, 0, CH);
    g.addColorStop(0, rgba(top)); g.addColorStop(0.35, rgba(mixc(top, bot, 0.6))); g.addColorStop(1, rgba(bot));
    c.fillStyle = g; c.fillRect(-80, hy, CW + 160, CH - hy + 60);
    if (lx >= 0) {
      c.save(); c.globalCompositeOperation = 'lighter';
      var gg = c.createLinearGradient(lx - 90, 0, lx + 90, 0);
      gg.addColorStop(0, rgba(hi, 0)); gg.addColorStop(0.5, rgba(hi, 0.1)); gg.addColorStop(1, rgba(hi, 0));
      c.fillStyle = gg; c.fillRect(lx - 90, hy, 180, CH - hy); c.restore();
    }
    var R = o.rows || 30, rough = o.rough == null ? 0.5 : o.rough, sp = S.t * (o.speed || 14);
    for (r = 0; r < R; r++) {
      z = (r + 1) / R; y = hy + (CH - hy + 30) * Math.pow(z, 1.7);
      amp = 0.6 + z * z * 7 * (0.5 + rough); seg = 10 + z * 70; rs = S.seed + r * 131;
      var hiA = 0.1 + z * 0.3, shA = 0.15 + z * 0.35, off = sp * (0.4 + z) * (r % 2 ? 1 : -0.6) + H(rs) * 200;
      c.lineWidth = 0.6 + z * 1.8;
      c.strokeStyle = rgba(hi, hiA); c.beginPath();
      n = Math.ceil((CW + 200) / seg);
      for (k = -1; k < n; k++) {
        var gi = Math.floor((k * seg - off) / seg), gx = gi * seg + off - 100;
        if (N1(gi * 0.37, rs) < 0.42 - rough * 0.1) { continue; }
        var wl = seg * (0.35 + 0.5 * H(rs + gi * 7)), wy = y + (H(rs + gi * 3) - 0.5) * (CH - hy) / R * 0.8;
        var near = lx >= 0 ? Math.max(0, 1 - Math.abs(gx - lx) / (110 + z * 160)) : 0;
        c.moveTo(gx, wy); c.quadraticCurveTo(gx + wl / 2, wy - amp * (0.6 + 0.4 * H(rs + gi)), gx + wl, wy);
        if (near > 0.3 && H(rs + gi * 11) < near) { c.moveTo(gx + wl * 0.3, wy - amp * 0.9); c.lineTo(gx + wl * 0.7, wy - amp * 0.9); }
      }
      c.stroke();
      c.strokeStyle = rgba(bot, shA); c.beginPath();
      for (k = -1; k < n; k++) {
        var gj = Math.floor((k * seg - off * 1.05) / seg), gx2 = gj * seg + off * 1.05 - 100 + seg * 0.4;
        if (N1(gj * 0.41, rs + 5) < 0.45) { continue; }
        var wl2 = seg * (0.4 + 0.5 * H(rs + gj * 5)), wy2 = y + amp * 0.8 + (H(rs + gj * 9) - 0.5) * 4;
        c.moveTo(gx2, wy2); c.quadraticCurveTo(gx2 + wl2 / 2, wy2 + amp * 0.5, gx2 + wl2, wy2);
      }
      c.stroke();
    }
  }
  var SHIPS = {
    warship: { hull: [0.5, -0.058, 0.462, 0.0, -0.46, 0.0, -0.5, -0.03, -0.5, -0.042, 0.1, -0.042, 0.1, -0.052],
      parts: [[0.12, -0.052, 0.22, -0.052, 0.21, -0.105, 0.14, -0.105], [0.14, -0.105, 0.19, -0.105, 0.185, -0.125, 0.145, -0.125],
        [0.025, -0.05, 0.075, -0.05, 0.068, -0.135, 0.028, -0.135], [-0.055, -0.045, -0.005, -0.045, -0.012, -0.125, -0.052, -0.125],
        [-0.19, -0.042, -0.08, -0.042, -0.09, -0.078, -0.18, -0.078], [0.155, -0.2, 0.2, -0.2, 0.2, -0.226, 0.155, -0.226],
        [0.28, -0.058, 0.36, -0.058, 0.355, -0.08, 0.29, -0.08], [0.2, -0.058, 0.28, -0.058, 0.275, -0.094, 0.21, -0.094],
        [-0.3, -0.042, -0.22, -0.042, -0.225, -0.08, -0.29, -0.08], [-0.38, -0.042, -0.3, -0.042, -0.305, -0.064, -0.37, -0.064]],
      lines: [[0.14, -0.105, 0.178, -0.2], [0.2, -0.105, 0.178, -0.2], [0.17, -0.105, 0.178, -0.2], [0.178, -0.226, 0.178, -0.27], [-0.135, -0.078, -0.14, -0.17]],
      guns: [[0.36, -0.07, 0.45, -0.073], [0.28, -0.085, 0.37, -0.088], [-0.29, -0.068, -0.38, -0.071], [-0.37, -0.056, -0.46, -0.058]], ports: 0 },
    carrier: { hull: [0.5, -0.062, 0.46, 0.0, -0.45, 0.0, -0.5, -0.05],
      parts: [[-0.52, -0.075, 0.5, -0.075, 0.48, -0.088, -0.52, -0.088], [0.08, -0.088, 0.17, -0.088, 0.165, -0.135, 0.085, -0.135], [0.1, -0.135, 0.155, -0.135, 0.15, -0.18, 0.105, -0.18]],
      lines: [[0.125, -0.18, 0.125, -0.24], [0.105, -0.215, 0.145, -0.215]], deck: 1 },
    uboat: { hull: [0.5, -0.024, 0.44, 0.006, -0.44, 0.006, -0.5, -0.012, -0.5, -0.022],
      parts: [[-0.46, -0.02, 0.46, -0.02, 0.46, -0.031, -0.46, -0.031], [-0.06, -0.03, 0.1, -0.03, 0.12, -0.07, 0.1, -0.086, -0.02, -0.086, -0.04, -0.07, -0.08, -0.064, -0.13, -0.064, -0.13, -0.036],
        [0.16, -0.03, 0.2, -0.03, 0.2, -0.046, 0.16, -0.046]],
      lines: [[0.04, -0.086, 0.04, -0.135], [0.07, -0.086, 0.07, -0.115], [0.5, -0.026, 0.09, -0.1], [-0.04, -0.09, -0.5, -0.022], [0.19, -0.04, 0.28, -0.046]] },
    liner: { hull: [0.5, -0.1, 0.46, 0.0, -0.46, 0.0, -0.5, -0.08, -0.5, -0.1],
      parts: [[-0.32, -0.1, 0.33, -0.1, 0.31, -0.126, -0.3, -0.126], [-0.24, -0.126, 0.25, -0.126, 0.23, -0.142, -0.22, -0.142],
        [0.18, -0.142, 0.225, -0.142, 0.215, -0.24, 0.17, -0.24], [0.06, -0.142, 0.105, -0.142, 0.095, -0.24, 0.05, -0.24],
        [-0.06, -0.142, -0.015, -0.142, -0.025, -0.24, -0.07, -0.24], [-0.18, -0.142, -0.135, -0.142, -0.145, -0.24, -0.19, -0.24]],
      lines: [[0.41, -0.1, 0.4, -0.27], [-0.39, -0.1, -0.4, -0.26], [0.4, -0.25, -0.4, -0.24]], ports: 1 },
    cargo: { hull: [0.5, -0.08, 0.46, 0.0, -0.46, 0.0, -0.5, -0.066, 0.2, -0.06, -0.2, -0.058],
      parts: [[-0.09, -0.058, 0.09, -0.058, 0.09, -0.102, -0.09, -0.102], [-0.03, -0.102, 0.07, -0.102, 0.07, -0.124, -0.03, -0.124], [-0.075, -0.102, -0.035, -0.102, -0.04, -0.158, -0.07, -0.158],
        [0.2, -0.066, 0.28, -0.066, 0.28, -0.085, 0.2, -0.085], [-0.3, -0.06, -0.2, -0.06, -0.2, -0.078, -0.3, -0.078]],
      lines: [[0.32, -0.07, 0.32, -0.21], [0.29, -0.18, 0.35, -0.18], [0.32, -0.08, 0.43, -0.16], [0.18, -0.066, 0.18, -0.15], [-0.28, -0.064, -0.28, -0.2], [-0.28, -0.075, -0.4, -0.15], [0.32, -0.21, -0.28, -0.2]] },
    small: { hull: [0.5, -0.11, 0.45, 0.0, -0.46, 0.0, -0.5, -0.07, 0.1, -0.075, 0.12, -0.105],
      parts: [[0.02, -0.105, 0.2, -0.105, 0.19, -0.2, 0.04, -0.2], [-0.1, -0.075, -0.02, -0.075, -0.025, -0.2, -0.09, -0.2], [0.3, -0.105, 0.36, -0.105, 0.36, -0.13, 0.3, -0.13]],
      lines: [[0.12, -0.2, 0.12, -0.36], [0.35, -0.12, 0.43, -0.13]] }
  };
  /* ship(c, S, x, y, L, type, dir, o) o: col, rim, lights, sink 0..1, burn, wake */
  function ship(c, S, x, y, L, type, dir, o) {
    o = o || {};
    var K = SHIPS[type] || SHIPS.cargo, col = o.col || [18, 18, 20], i, sk = o.sink || 0;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, K.hull);
      for (i = 0; i < K.parts.length; i++) { polyF(c, K.parts[i]); }
      c.strokeStyle = rgba(cc); c.lineWidth = 0.006; c.beginPath();
      for (i = 0; i < K.lines.length; i++) { var l = K.lines[i]; c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); }
      c.stroke();
      if (K.guns) { c.lineWidth = 0.008; c.beginPath(); for (i = 0; i < K.guns.length; i++) { var gn = K.guns[i]; c.moveTo(gn[0], gn[1]); c.lineTo(gn[2], gn[3]); } c.stroke(); }
      if (K.deck) { for (i = 0; i < 6; i++) { polyF(c, [-0.44 + i * 0.07, -0.088, -0.4 + i * 0.07, -0.088, -0.41 + i * 0.07, -0.1, -0.43 + i * 0.07, -0.1]); } }
    }
    c.save();
    if (sk > 0) { c.beginPath(); c.rect(x - L * 1.5, y - L, L * 3, L); c.clip(); }
    c.translate(x, y + sk * L * 0.16); c.rotate(-dir * sk * 0.5); c.scale(dir * L, L);
    if (o.rim) { c.save(); c.translate(-dir * 1.2 / L, -1.3 / L); draw(o.rim); c.restore(); }
    draw(col);
    if (o.lights) {
      c.fillStyle = 'rgba(255,214,140,' + o.lights + ')';
      var rows = K.ports ? [-0.045, -0.113, -0.134] : [-0.03];
      for (var rI = 0; rI < rows.length; rI++) { for (i = 0; i < 26; i++) { if (H(S.seed + i * 3 + rI * 91) < 0.55) { c.fillRect(-0.4 + i * 0.03, rows[rI], 0.009, 0.008); } } }
    }
    c.restore();
    if (!sk && o.wake !== false) {
      c.strokeStyle = 'rgba(220,224,230,0.5)'; c.lineWidth = 1.2; c.beginPath();
      var bx = x + dir * L * 0.47;
      for (i = 0; i < 3; i++) { var wv = H2(i, S.f) * 3; c.moveTo(bx, y - 1); c.quadraticCurveTo(bx - dir * L * 0.05, y + 2 + i * 2, bx - dir * (L * 0.18 + i * 12 + wv), y + 3 + i * 3); }
      c.moveTo(x - dir * L * 0.46, y + 1); c.lineTo(x - dir * L * 0.9, y + 5);
      c.moveTo(x - dir * L * 0.46, y + 3); c.lineTo(x - dir * L * 0.8, y + 10);
      c.stroke();
    }
    if (sk > 0 && sk < 1) {
      c.fillStyle = 'rgba(220,226,232,0.45)';
      for (i = 0; i < 8; i++) { var fx = x + (H(S.seed + i) - 0.5) * L * 0.8, fr = 2 + H2(i, S.f) * 4; c.beginPath(); c.ellipse(fx, y + 2, fr * 3, fr, 0, 0, TAU); c.fill(); }
    }
  }
  /* the little ships: smacks under sail, launches, paddle steamers */
  function boat(c, S, x, y, L, kind, dir, col, rim, seed) {
    var bob = Math.sin(S.t * 2 + seed) * L * 0.02, rk = Math.sin(S.t * 1.6 + seed) * 0.04;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, [0.5, -0.16, 0.42, 0.0, -0.42, 0.0, -0.5, -0.12, 0.0, -0.1]);
      if (kind === 0) { polyF(c, [0.02, -0.12, 0.04, -0.75, 0.3, -0.18]); polyF(c, [-0.02, -0.12, -0.02, -0.62, -0.36, -0.16]); c.fillRect(-0.01, -0.8, 0.02, 0.7); }
      else if (kind === 1) { polyF(c, [-0.2, -0.1, 0.1, -0.1, 0.08, -0.3, -0.18, -0.3]); c.fillRect(-0.05, -0.5, 0.015, 0.2); }
      else { polyF(c, [-0.25, -0.12, 0.25, -0.12, 0.2, -0.24, -0.2, -0.24]); c.beginPath(); c.arc(0, -0.08, 0.14, PI, TAU); c.fill(); polyF(c, [-0.06, -0.24, 0.04, -0.24, 0.03, -0.5, -0.05, -0.5]); }
    }
    c.save(); c.translate(x, y + bob); c.rotate(rk); c.scale(dir * L, L);
    if (rim) { c.save(); c.translate(-1 / L, -1.2 / L); draw(rim); c.restore(); }
    draw(col);
    c.restore();
  }
  /* LCVP: the bow ramp, the coxswain aft, a row of helmets (never a crate) */
  function lcvp(c, S, x, y, L, dir, col, rim, seed, ramp) {
    var bob = Math.sin(S.t * 2.2 + seed) * L * 0.015, pitch = Math.sin(S.t * 1.7 + seed) * 0.03, i;
    function draw(cc) {
      c.fillStyle = rgba(cc);
      polyF(c, [-0.5, -0.19, 0.4, -0.2, 0.44, -0.07, 0.4, 0.02, -0.46, 0.02, -0.5, -0.05]);
      if (ramp) { polyF(c, [0.42, 0.0, 0.46, 0.02, 0.8, 0.06, 0.8, 0.03]); }
      else { polyF(c, [0.4, -0.2, 0.46, -0.205, 0.5, -0.03, 0.44, 0.0]); }
      polyF(c, [-0.46, -0.19, -0.3, -0.19, -0.3, -0.25, -0.44, -0.25]);
      c.beginPath(); c.arc(-0.39, -0.3, 0.035, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(-0.39, -0.325, 0.05, 0.028, 0, PI, TAU); c.fill();
      c.fillRect(-0.42, -0.29, 0.06, 0.05);
      for (i = 0; i < 9; i++) { var hx = -0.24 + i * 0.07; c.beginPath(); c.ellipse(hx, -0.2, 0.034, 0.03 + H(seed + i) * 0.006, 0, PI, TAU); c.fill(); c.fillRect(hx - 0.036, -0.204, 0.072, 0.006); }
      polyF(c, [-0.34, -0.25, -0.33, -0.25, -0.29, -0.32, -0.3, -0.32]);
    }
    c.save(); c.translate(x, y + bob); c.rotate(pitch); c.scale(dir * L, L);
    if (rim) { c.save(); c.translate(-1.2 / L, -1.3 / L); draw(rim); c.restore(); }
    draw(col);
    c.strokeStyle = rgba(mixc(col, rim || [150, 150, 150], 0.4)); c.lineWidth = 0.008; c.beginPath(); c.moveTo(-0.46, -0.12); c.lineTo(0.38, -0.13); c.stroke();
    c.restore();
    c.strokeStyle = 'rgba(226,230,234,0.6)'; c.lineWidth = 1.4; c.beginPath();
    var bx = x + dir * L * 0.46;
    c.moveTo(bx, y - L * 0.04); c.quadraticCurveTo(bx + dir * 6, y - L * 0.12 - H2(seed, S.f) * 4, bx + dir * 10, y - L * 0.02);
    c.moveTo(x - dir * L * 0.5, y + 2); c.lineTo(x - dir * L * 0.9, y + 5); c.stroke();
  }
  /* =====================================================================
   * 12. Landmarks (unit height 1, base centre at 0) and flags. No hateful
   *     symbol is ever drawn: the Reich is an abstract dark cloth (R23).
   * ===================================================================== */
  function mirrorPoly(c, half) {
    var i, pts = half.slice();
    for (i = half.length - 2; i >= 0; i -= 2) { pts.push(-half[i], half[i + 1]); }
    polyF(c, pts);
  }
  function crenel(c, x0, x1, y, h, n) { var i, w = (x1 - x0) / n; for (i = 0; i < n; i += 2) { c.fillRect(x0 + i * w, y - h, w, h); } }
  var LM = {
    eiffel: function (c, o) {
      c.beginPath();
      var half = [0, -1.0, 0.004, -1.0, 0.008, -0.9, 0.02, -0.88, 0.018, -0.85, 0.032, -0.6, 0.05, -0.392, 0.086, -0.392, 0.086, -0.38, 0.072, -0.38, 0.078, -0.3, 0.1, -0.205, 0.146, -0.205, 0.146, -0.19, 0.13, -0.19, 0.16, -0.08, 0.215, 0.0];
      var pts = [], i;
      for (i = 0; i < half.length; i += 2) { pts.push(-half[i], half[i + 1]); }
      for (i = half.length - 2; i >= 0; i -= 2) { pts.push(half[i], half[i + 1]); }
      c.moveTo(pts[0], pts[1]); for (i = 2; i < pts.length; i += 2) { c.lineTo(pts[i], pts[i + 1]); } c.closePath();
      c.moveTo(-0.15, 0.01); c.quadraticCurveTo(-0.12, -0.13, 0, -0.145); c.quadraticCurveTo(0.12, -0.13, 0.15, 0.01); c.closePath();
      c.moveTo(-0.055, -0.21); c.lineTo(0, -0.34); c.lineTo(0.055, -0.21); c.closePath();
      c.fill('evenodd');
    },
    bigben: function (c, o) {
      polyF(c, [-0.07, 0, 0.07, 0, 0.07, -0.6, -0.07, -0.6]);
      polyF(c, [-0.085, -0.58, 0.085, -0.58, 0.085, -0.71, -0.085, -0.71]);
      polyF(c, [-0.075, -0.71, 0.075, -0.71, 0.075, -0.8, -0.075, -0.8]);
      polyF(c, [-0.085, -0.8, 0.085, -0.8, 0.0, -1.0]);
      polyF(c, [-0.09, -0.8, -0.07, -0.8, -0.08, -0.86]); polyF(c, [0.07, -0.8, 0.09, -0.8, 0.08, -0.86]);
      polyF(c, [0.07, 0, 0.95, 0, 0.95, -0.24, 0.07, -0.24]);
      for (var i = 0; i < 9; i++) { polyF(c, [0.12 + i * 0.1, -0.24, 0.14 + i * 0.1, -0.24, 0.13 + i * 0.1, -0.31]); }
      polyF(c, [0.5, -0.24, 0.62, -0.24, 0.62, -0.42, 0.56, -0.5, 0.5, -0.42]);
    },
    stpauls: function (c, o) {
      polyF(c, [-0.62, 0, 0.62, 0, 0.62, -0.3, -0.62, -0.3]);
      polyF(c, [-0.2, -0.3, 0.2, -0.3, 0.19, -0.52, -0.19, -0.52]);
      c.beginPath(); c.moveTo(-0.19, -0.52); c.bezierCurveTo(-0.19, -0.74, -0.07, -0.82, 0, -0.83); c.bezierCurveTo(0.07, -0.82, 0.19, -0.74, 0.19, -0.52); c.closePath(); c.fill();
      polyF(c, [-0.03, -0.82, 0.03, -0.82, 0.025, -0.93, -0.025, -0.93]);
      c.beginPath(); c.arc(0, -0.95, 0.018, 0, TAU); c.fill(); c.fillRect(-0.004, -1.0, 0.008, 0.05); c.fillRect(-0.02, -0.985, 0.04, 0.008);
      polyF(c, [-0.6, -0.3, -0.5, -0.3, -0.5, -0.6, -0.55, -0.66, -0.6, -0.6]); polyF(c, [0.5, -0.3, 0.6, -0.3, 0.6, -0.6, 0.55, -0.66, 0.5, -0.6]);
    },
    kremlin: function (c, o) {
      polyF(c, [-0.07, 0, 0.07, 0, 0.07, -0.45, -0.07, -0.45]);
      polyF(c, [-0.055, -0.45, 0.055, -0.45, 0.05, -0.6, -0.05, -0.6]);
      polyF(c, [-0.04, -0.6, 0.04, -0.6, 0.035, -0.7, -0.035, -0.7]);
      polyF(c, [-0.04, -0.7, 0.04, -0.7, 0.0, -0.94]);
      var st = [], i; for (i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, r = i % 2 ? 0.014 : 0.035; st.push(Math.cos(a) * r, -0.965 + Math.sin(a) * r); } polyF(c, st);
      c.fillRect(-0.75, -0.2, 1.5, 0.2); crenel(c, -0.75, 0.75, -0.2, 0.035, 50);
      polyF(c, [0.5, 0, 0.6, 0, 0.6, -0.35, 0.55, -0.5, 0.5, -0.35]);
      var dm = [[-0.5, -0.46, 0.06], [-0.4, -0.55, 0.07], [-0.3, -0.44, 0.05], [-0.62, -0.4, 0.045]];
      for (i = 0; i < dm.length; i++) {
        var d = dm[i]; c.fillRect(d[0] - d[2] * 0.6, d[1], d[2] * 1.2, -d[1]);
        c.beginPath(); c.moveTo(d[0] - d[2], d[1]); c.bezierCurveTo(d[0] - d[2] * 1.3, d[1] - d[2] * 1.2, d[0] - d[2] * 0.2, d[1] - d[2] * 1.4, d[0], d[1] - d[2] * 2.2);
        c.bezierCurveTo(d[0] + d[2] * 0.2, d[1] - d[2] * 1.4, d[0] + d[2] * 1.3, d[1] - d[2] * 1.2, d[0] + d[2], d[1]); c.closePath(); c.fill();
      }
    },
    brandenburg: function (c, o) {
      var cx = [-0.46, -0.29, -0.11, 0.11, 0.29, 0.46], i;
      for (i = 0; i < cx.length; i++) { c.fillRect(cx[i] - 0.03, -0.55, 0.06, 0.55); }
      c.fillRect(-0.55, -0.64, 1.1, 0.09); c.fillRect(-0.5, -0.72, 1.0, 0.08); c.fillRect(-0.58, -0.02, 0.16, 0.02); c.fillRect(0.42, -0.02, 0.16, 0.02);
      polyF(c, [-0.16, -0.72, 0.16, -0.72, 0.14, -0.8, 0.08, -0.84, 0.06, -0.8, 0.0, -0.86, -0.06, -0.8, -0.08, -0.84, -0.14, -0.8]);
      c.fillRect(-0.006, -0.98, 0.012, 0.16); c.beginPath(); c.arc(0, -0.97, 0.025, 0, TAU); c.fill();
    },
    reichstag: function (c, o) {
      c.fillRect(-0.62, -0.4, 1.24, 0.4);
      polyF(c, [-0.66, 0, -0.5, 0, -0.5, -0.52, -0.66, -0.52]); polyF(c, [0.5, 0, 0.66, 0, 0.66, -0.52, 0.5, -0.52]);
      polyF(c, [-0.2, -0.4, 0.2, -0.4, 0, -0.5]);
      c.fillRect(-0.22, -0.52, 0.44, 0.1);
      if (o.ruin) {
        c.lineWidth = 0.014; c.strokeStyle = c.fillStyle; c.beginPath();
        for (var i = 0; i < 7; i++) { var x = -0.2 + i * 0.066; c.moveTo(x, -0.52); c.quadraticCurveTo(x * 0.6, -0.78, 0, -0.8); }
        c.moveTo(-0.2, -0.62); c.lineTo(0.2, -0.62); c.stroke();
      } else { c.beginPath(); c.moveTo(-0.2, -0.52); c.quadraticCurveTo(-0.18, -0.78, 0, -0.8); c.quadraticCurveTo(0.18, -0.78, 0.2, -0.52); c.closePath(); c.fill(); c.fillRect(-0.02, -0.86, 0.04, 0.07); }
    },
    liberty: function (c, o) {
      polyF(c, [-0.4, 0, 0.4, 0, 0.32, -0.07, -0.32, -0.07]);
      polyF(c, [-0.13, -0.07, 0.13, -0.07, 0.1, -0.4, 0.12, -0.42, -0.12, -0.42, -0.1, -0.4]);
      polyF(c, [-0.06, -0.42, 0.06, -0.42, 0.045, -0.76, 0.02, -0.8, -0.03, -0.79, -0.05, -0.74]);
      c.beginPath(); c.arc(0.0, -0.81, 0.025, 0, TAU); c.fill();
      for (var i = 0; i < 5; i++) { var a = -PI * 0.85 + i * PI * 0.17; polyF(c, [Math.cos(a) * 0.02, -0.82 + Math.sin(a) * 0.02, Math.cos(a) * 0.055, -0.82 + Math.sin(a) * 0.055, Math.cos(a + 0.12) * 0.02, -0.82 + Math.sin(a + 0.12) * 0.02]); }
      polyF(c, [0.02, -0.76, 0.04, -0.77, 0.05, -0.95, 0.03, -0.95]);
      polyF(c, [0.03, -0.95, 0.06, -0.95, 0.055, -0.98, 0.035, -0.98]);
      c.beginPath(); c.moveTo(0.035, -0.98); c.quadraticCurveTo(0.045, -1.02, 0.047, -1.03); c.quadraticCurveTo(0.06, -1.0, 0.055, -0.98); c.fill();
      polyF(c, [-0.05, -0.62, -0.09, -0.6, -0.1, -0.52, -0.06, -0.53]);
    },
    capitol: function (c, o) {
      polyF(c, [-0.95, 0, 0.95, 0, 0.95, -0.24, -0.95, -0.24]);
      polyF(c, [-0.2, -0.24, 0.2, -0.24, 0, -0.33]);
      polyF(c, [-0.2, -0.28, 0.2, -0.28, 0.19, -0.5, -0.19, -0.5]);
      c.beginPath(); c.moveTo(-0.17, -0.5); c.bezierCurveTo(-0.17, -0.72, -0.06, -0.79, 0, -0.8); c.bezierCurveTo(0.06, -0.79, 0.17, -0.72, 0.17, -0.5); c.closePath(); c.fill();
      polyF(c, [-0.035, -0.79, 0.035, -0.79, 0.03, -0.9, -0.03, -0.9]); c.fillRect(-0.012, -0.97, 0.024, 0.08);
    },
    galata: function (c, o) {
      polyF(c, [-0.07, 0, 0.07, 0, 0.068, -0.72, -0.068, -0.72]);
      polyF(c, [-0.085, -0.72, 0.085, -0.72, 0.085, -0.78, -0.085, -0.78]);
      polyF(c, [-0.085, -0.78, 0.085, -0.78, 0, -1.0]);
      c.fillRect(-0.9, -0.12, 0.8, 0.12); c.fillRect(0.1, -0.1, 0.9, 0.1);
      c.beginPath(); c.arc(0.55, -0.22, 0.2, PI, TAU); c.fill(); c.fillRect(0.35, -0.22, 0.4, 0.14);
      polyF(c, [0.3, -0.08, 0.33, -0.08, 0.325, -0.66, 0.315, -0.72, 0.305, -0.66]); polyF(c, [0.77, -0.08, 0.8, -0.08, 0.795, -0.66, 0.785, -0.72, 0.775, -0.66]);
      c.beginPath(); c.arc(-0.5, -0.12, 0.13, PI, TAU); c.fill(); polyF(c, [-0.68, -0.1, -0.66, -0.1, -0.665, -0.5, -0.67, -0.54, -0.675, -0.5]);
    },
    hagia: function (c, o) {
      polyF(c, [-0.55, 0, 0.55, 0, 0.55, -0.34, 0.4, -0.4, -0.4, -0.4, -0.55, -0.34]);
      c.fillRect(-0.3, -0.5, 0.6, 0.12);
      c.beginPath(); c.moveTo(-0.3, -0.5); c.bezierCurveTo(-0.26, -0.7, 0.26, -0.7, 0.3, -0.5); c.closePath(); c.fill();
      c.beginPath(); c.arc(-0.34, -0.4, 0.14, PI, TAU); c.fill(); c.beginPath(); c.arc(0.34, -0.4, 0.14, PI, TAU); c.fill();
      c.fillRect(-0.012, -0.76, 0.024, 0.08);
      var mx = [-0.7, -0.5, 0.5, 0.7], i;
      for (i = 0; i < 4; i++) { polyF(c, [mx[i] - 0.018, 0, mx[i] + 0.018, 0, mx[i] + 0.016, -0.86, mx[i], -0.99, mx[i] - 0.016, -0.86]); c.fillRect(mx[i] - 0.028, -0.62, 0.056, 0.02); }
    },
    ankara: function (c, o) {
      c.beginPath(); c.moveTo(-0.95, 0); c.bezierCurveTo(-0.6, -0.2, -0.4, -0.5, -0.1, -0.52); c.bezierCurveTo(0.2, -0.54, 0.5, -0.3, 0.95, 0); c.closePath(); c.fill();
      c.fillRect(-0.42, -0.62, 0.66, 0.14); crenel(c, -0.42, 0.24, -0.62, 0.03, 22);
      var tw = [[-0.44, 0.08, 0.2], [-0.2, 0.07, 0.24], [0.02, 0.09, 0.33], [0.2, 0.07, 0.22]], i;
      for (i = 0; i < tw.length; i++) { c.fillRect(tw[i][0], -0.5 - tw[i][2], tw[i][1], tw[i][2]); crenel(c, tw[i][0], tw[i][0] + tw[i][1], -0.5 - tw[i][2], 0.025, 5); }
      c.fillRect(0.058, -1.0, 0.008, 0.2);
    },
    colosseum: function (c, o) {
      c.beginPath(); c.moveTo(-0.85, 0); c.lineTo(-0.85, -0.5); c.quadraticCurveTo(0, -0.56, 0.4, -0.5); c.lineTo(0.45, -0.38); c.lineTo(0.6, -0.36); c.lineTo(0.65, -0.26); c.lineTo(0.85, -0.24); c.lineTo(0.85, 0); c.closePath();
      var t, i;
      for (t = 0; t < 3; t++) { for (i = 0; i < 12; i++) { var ax = -0.8 + i * 0.12, ay = -0.05 - t * 0.14; if (t === 2 && ax > 0.35) { continue; } if (t === 1 && ax > 0.55) { continue; } c.moveTo(ax, ay); c.lineTo(ax, ay - 0.07); c.arc(ax + 0.035, ay - 0.07, 0.035, PI, TAU); c.lineTo(ax + 0.07, ay); c.closePath(); } }
      c.fill('evenodd');
    },
    warsaw: function (c, o) {
      c.fillRect(-0.55, -0.34, 0.95, 0.34);
      polyF(c, [-0.55, -0.34, 0.4, -0.34, 0.36, -0.42, -0.5, -0.42]);
      polyF(c, [-0.06, -0.42, 0.08, -0.42, 0.08, -0.72, -0.06, -0.72]);
      c.beginPath(); c.moveTo(-0.07, -0.72); c.quadraticCurveTo(0.01, -0.8, 0.09, -0.72); c.closePath(); c.fill();
      polyF(c, [-0.02, -0.76, 0.04, -0.76, 0.01, -1.0]);
      c.fillRect(-0.8, -0.72, 0.03, 0.72); c.fillRect(-0.82, -0.72, 0.07, 0.02); polyF(c, [-0.8, -0.74, -0.77, -0.74, -0.775, -0.85, -0.795, -0.85]); c.fillRect(-0.84, -0.06, 0.11, 0.06);
      for (var i = 0; i < 4; i++) { var bx = 0.45 + i * 0.12; c.fillRect(bx, -0.5 + (i % 2) * 0.06, 0.1, 0.5); polyF(c, [bx, -0.5 + (i % 2) * 0.06, bx + 0.1, -0.5 + (i % 2) * 0.06, bx + 0.05, -0.6 + (i % 2) * 0.06]); }
    },
    stalingrad: function (c, o) {
      polyF(c, [-0.28, 0, 0.26, 0, 0.26, -0.68, 0.2, -0.7, 0.12, -0.66, -0.28, -0.7]);
      polyF(c, [0.04, -0.66, 0.24, -0.66, 0.24, -0.95, 0.04, -0.92]);
      c.fillRect(-0.7, -0.3, 0.2, 0.3); polyF(c, [-0.7, -0.3, -0.5, -0.3, -0.52, -0.42, -0.6, -0.36, -0.66, -0.46]);
      c.fillRect(0.45, -0.22, 0.3, 0.22); polyF(c, [0.45, -0.22, 0.75, -0.22, 0.7, -0.34, 0.6, -0.28, 0.52, -0.38]);
    },
    diet: function (c, o) {
      polyF(c, [-0.95, 0, 0.95, 0, 0.95, -0.26, -0.95, -0.26]);
      c.fillRect(-0.95, -0.3, 0.3, 0.04); c.fillRect(0.65, -0.3, 0.3, 0.04);
      polyF(c, [-0.19, -0.26, 0.19, -0.26, 0.19, -0.56, -0.19, -0.56]);
      polyF(c, [-0.14, -0.56, 0.14, -0.56, 0.14, -0.66, -0.14, -0.66]);
      polyF(c, [-0.16, -0.66, 0.16, -0.66, 0.12, -0.74, 0.1, -0.74, 0.08, -0.82, 0.055, -0.82, 0.035, -0.9, 0.02, -0.9, 0.0, -1.0, -0.02, -0.9, -0.035, -0.9, -0.055, -0.82, -0.08, -0.82, -0.1, -0.74, -0.12, -0.74]);
    },
    fuji: function (c, o) {
      c.beginPath(); c.moveTo(-1.6, 0); c.bezierCurveTo(-0.8, -0.2, -0.3, -0.7, -0.14, -1.0); c.lineTo(0.14, -1.0); c.bezierCurveTo(0.3, -0.7, 0.8, -0.2, 1.6, 0); c.closePath(); c.fill();
    },
    pagoda: function (c, o) {
      var i, y = 0, w;
      for (i = 0; i < 5; i++) {
        w = 0.34 - i * 0.045; c.fillRect(-w * 0.62, y - 0.16, w * 1.24, 0.16);
        c.beginPath(); c.moveTo(-w - 0.05, y - 0.13); c.quadraticCurveTo(-w * 0.6, y - 0.14, -w * 0.5, y - 0.2); c.lineTo(w * 0.5, y - 0.2); c.quadraticCurveTo(w * 0.6, y - 0.14, w + 0.05, y - 0.13); c.closePath(); c.fill();
        y -= 0.16;
      }
      c.fillRect(-0.008, -1.0, 0.016, 0.22);
      for (i = 0; i < 5; i++) { c.fillRect(-0.025, -0.95 + i * 0.03, 0.05, 0.01); }
    },
    genbaku: function (c, o) {
      if (o.ruin) {
        var i, gp = [-0.5, 0, 0.5, 0, 0.5, -0.3, 0.42, -0.36, 0.32, -0.3, 0.2, -0.42, 0.14, -0.45, -0.14, -0.45, -0.22, -0.34, -0.36, -0.4, -0.5, -0.3];
        c.beginPath(); c.moveTo(gp[0], gp[1]); for (i = 2; i < gp.length; i += 2) { c.lineTo(gp[i], gp[i + 1]); } c.closePath();
        for (i = 0; i < 8; i++) { c.rect(-0.44 + i * 0.11, -0.28, 0.05, 0.09); c.rect(-0.44 + i * 0.11, -0.15, 0.05, 0.08); }
        c.fill('evenodd');
        c.lineWidth = 0.014; c.strokeStyle = c.fillStyle; c.beginPath();
        for (i = 0; i < 7; i++) { var x = -0.14 + i * 0.047; c.moveTo(x, -0.52); c.quadraticCurveTo(x * 0.5, -0.74, 0, -0.76); }
        c.moveTo(-0.15, -0.52); c.lineTo(0.15, -0.52); c.moveTo(-0.11, -0.64); c.lineTo(0.11, -0.64); c.stroke();
        c.fillRect(-0.15, -0.52, 0.3, 0.08);
      } else {
        c.fillRect(-0.5, -0.36, 1.0, 0.36);
        polyF(c, [-0.5, -0.36, 0.5, -0.36, 0.46, -0.4, -0.46, -0.4]);
        c.fillRect(-0.15, -0.54, 0.3, 0.16);
        c.beginPath(); c.moveTo(-0.15, -0.54); c.bezierCurveTo(-0.15, -0.74, -0.04, -0.78, 0, -0.78); c.bezierCurveTo(0.04, -0.78, 0.15, -0.74, 0.15, -0.54); c.closePath(); c.fill();
        c.fillRect(-0.02, -0.83, 0.04, 0.06);
      }
    }
  };
  function landmark(c, name, x, y, h, col, rim, o) {
    var f = LM[name];
    if (!f) { return false; }
    o = o || {};
    c.save(); c.translate(x, y); c.scale(h, h);
    if (rim) { c.save(); c.translate((o.lx || -1) * 1.8 / h, -1.6 / h); c.fillStyle = rgba(rim); f(c, o); c.restore(); }
    c.fillStyle = rgba(col); f(c, o);
    if (name === 'bigben') {
      c.fillStyle = o.lit ? 'rgba(255,222,160,0.95)' : rgba(mixc(col, rim || [120, 120, 120], 0.55));
      c.beginPath(); c.arc(0, -0.645, 0.052, 0, TAU); c.fill();
      if (o.lit) { c.globalCompositeOperation = 'lighter'; glow(c, 0, -0.645, 0.2, [255, 210, 140], 0.4); c.globalCompositeOperation = 'source-over'; }
    }
    if (name === 'eiffel' && rim) {
      c.strokeStyle = rgba(rim, 0.35); c.lineWidth = 1 / h;
      c.beginPath(); for (var i = 0; i < 9; i++) { var yy = -0.4 - i * 0.05, w = 0.05 - i * 0.003; c.moveTo(-w, yy); c.lineTo(w, yy - 0.05); c.moveTo(w, yy); c.lineTo(-w, yy - 0.05); } c.stroke();
    }
    c.restore();
    return true;
  }
  var LMW = { eiffel: 0.45, bigben: 1.0, stpauls: 1.25, kremlin: 1.5, brandenburg: 1.2, reichstag: 1.35, liberty: 0.8, capitol: 1.9, galata: 1.9, hagia: 1.5, ankara: 1.9, colosseum: 1.7, warsaw: 1.7, stalingrad: 1.5, diet: 1.9, fuji: 3.2, pagoda: 0.8, genbaku: 1.0 };

  /* ---- flags: painted once per code, then waved in strips ---- */
  var FLAGC = {};
  function star5(g, x, y, r, rot) {
    g.beginPath();
    for (var i = 0; i < 10; i++) { var a = (rot || -PI / 2) + i * PI / 5, rr = i % 2 ? r * 0.4 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  function unionJack(g, w, h) {
    g.fillStyle = '#1f3566'; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.strokeStyle = '#f2f0ea'; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
    g.strokeStyle = '#b8262a'; g.lineWidth = h * 0.066; g.beginPath(); g.moveTo(0, -h * 0.03); g.lineTo(w, h - h * 0.03); g.moveTo(w, h * 0.03); g.lineTo(0, h + h * 0.03); g.stroke();
    g.fillStyle = '#f2f0ea'; g.fillRect(w / 2 - h * 0.167, 0, h * 0.333, h); g.fillRect(0, h / 2 - h * 0.167, w, h * 0.333);
    g.fillStyle = '#b8262a'; g.fillRect(w / 2 - h * 0.1, 0, h * 0.2, h); g.fillRect(0, h / 2 - h * 0.1, w, h * 0.2);
    g.restore();
  }
  function nordic(g, w, h, bg, cr, border) {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.fillStyle = border; g.fillRect(w * 0.3, 0, h * 0.26, h); g.fillRect(0, h * 0.37, w, h * 0.26); }
    g.fillStyle = cr; g.fillRect(w * 0.3 + (border ? h * 0.06 : 0), 0, h * (border ? 0.14 : 0.2), h); g.fillRect(0, h * (border ? 0.43 : 0.4), w, h * (border ? 0.14 : 0.2));
  }
  function bands(g, w, h, cols, vertical) {
    for (var i = 0; i < cols.length; i++) { g.fillStyle = cols[i]; if (vertical) { g.fillRect(i * w / cols.length, 0, w / cols.length + 1, h); } else { g.fillRect(0, i * h / cols.length, w, h / cols.length + 1); } }
  }
  function flagCanvas(code) {
    if (FLAGC[code]) { return FLAGC[code]; }
    var w = 120, h = 80, cv = mk(w, h), g = cv.getContext('2d'), i, j;
    switch (code) {
      case 'us':
        for (i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f2efe6' : '#b3262c'; g.fillRect(0, i * h / 13, w, h / 13 + 1); }
        g.fillStyle = '#1f2f5e'; g.fillRect(0, 0, w * 0.4, h * 7 / 13);
        g.fillStyle = '#f2efe6'; for (i = 0; i < 6; i++) { for (j = 0; j < 8; j++) { g.fillRect(3 + j * 5.6, 3 + i * 6.4, 1.8, 1.8); } } break;
      case 'uk': unionJack(g, w, h); break;
      case 'su':
        g.fillStyle = '#b3201c'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#e8c35a'; g.fillStyle = '#e8c35a'; g.lineWidth = 2.2;
        g.beginPath(); g.arc(20, 22, 7, -2.2, 1.4); g.stroke(); g.beginPath(); g.moveTo(13, 30); g.lineTo(25, 17); g.stroke(); g.fillRect(22, 14, 6, 3);
        g.lineWidth = 1; g.beginPath(); for (i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i % 2 ? 1.6 : 4; g.lineTo(20 + Math.cos(a) * rr, 8 + Math.sin(a) * rr); } g.closePath(); g.stroke(); break;
      case 'fr': bands(g, w, h, ['#243a78', '#f2efe6', '#c0262d'], true); break;
      case 'fr_free': bands(g, w, h, ['#243a78', '#f2efe6', '#c0262d'], true); g.fillStyle = '#c0262d'; g.fillRect(58, 18, 4, 46); g.fillRect(51, 27, 18, 3); g.fillRect(48, 36, 24, 3); break;
      case 'pl': bands(g, w, h, ['#f2efe6', '#c0262d'], false); break;
      case 'tr':
        g.fillStyle = '#c3202a'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#f5f2ea'; g.beginPath(); g.arc(40, 40, 20, 0, TAU); g.fill();
        g.fillStyle = '#c3202a'; g.beginPath(); g.arc(45, 40, 16, 0, TAU); g.fill();
        g.fillStyle = '#f5f2ea'; star5(g, 69, 40, 10, PI); break;
      case 'cn':
        g.fillStyle = '#c0232a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f3576'; g.fillRect(0, 0, w / 2, h / 2);
        g.fillStyle = '#f2efe6'; g.beginPath(); for (i = 0; i < 24; i++) { var a2 = i * PI / 12, r2 = i % 2 ? 7 : 13; g.lineTo(30 + Math.cos(a2) * r2, 20 + Math.sin(a2) * r2); } g.closePath(); g.fill();
        g.fillStyle = '#1f3576'; g.beginPath(); g.arc(30, 20, 6.5, 0, TAU); g.fill(); g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(30, 20, 5.5, 0, TAU); g.fill(); break;
      case 'nl': bands(g, w, h, ['#b3262c', '#f2efe6', '#23408a'], false); break;
      case 'be': bands(g, w, h, ['#141414', '#e8c43a', '#c3262c'], true); break;
      case 'no': nordic(g, w, h, '#b8262c', '#1f2f6e', '#f2efe6'); break;
      case 'gr':
        for (i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#f2efe6' : '#2a5ba6'; g.fillRect(0, i * h / 9, w, h / 9 + 1); }
        g.fillStyle = '#2a5ba6'; g.fillRect(0, 0, h * 5 / 9, h * 5 / 9); g.fillStyle = '#f2efe6'; g.fillRect(h * 5 / 18 - 4.5, 0, 9, h * 5 / 9); g.fillRect(0, h * 5 / 18 - 4.5, h * 5 / 9, 9); break;
      case 'it':
        bands(g, w, h, ['#2e7a3e', '#f2efe6', '#c3262c'], true);
        g.fillStyle = '#2a4a8a'; g.fillRect(52, 26, 16, 22); g.fillStyle = '#c3262c'; g.fillRect(54, 28, 12, 18); g.fillStyle = '#f2efe6'; g.fillRect(58.5, 29, 3, 16); g.fillRect(55, 35.5, 10, 3); break;
      case 'jp': g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#bd1f2d'; g.beginPath(); g.arc(60, 40, 24, 0, TAU); g.fill(); break;
      case 'yu': bands(g, w, h, ['#23408a', '#f2efe6', '#c3262c'], false); break;
      case 'cz': bands(g, w, h, ['#f2efe6', '#c3262c'], false); g.fillStyle = '#23408a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 40); g.lineTo(0, 80); g.closePath(); g.fill(); break;
      case 'dk': nordic(g, w, h, '#c3202c', '#f2efe6'); break;
      case 'fi': nordic(g, w, h, '#f2efe6', '#1f3f8a'); break;
      case 'ca':
        g.fillStyle = '#b3202a'; g.fillRect(0, 0, w, h); g.save(); g.scale(0.5, 0.5); unionJack(g, w, h); g.restore();
        g.fillStyle = '#e9dcc0'; g.beginPath(); g.moveTo(80, 30); g.lineTo(98, 30); g.lineTo(98, 44); g.quadraticCurveTo(89, 56, 80, 44); g.closePath(); g.fill(); break;
      case 'au':
        g.fillStyle = '#1f2f6e'; g.fillRect(0, 0, w, h); g.save(); g.scale(0.5, 0.5); unionJack(g, w, h); g.restore();
        g.fillStyle = '#f2efe6'; star5(g, 30, 62, 8); star5(g, 90, 18, 4); star5(g, 90, 66, 4); star5(g, 78, 38, 4); star5(g, 104, 34, 4); star5(g, 97, 46, 2.5); break;
      case 'eg':
        g.fillStyle = '#2d7a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(52, 40, 18, 0, TAU); g.fill();
        g.fillStyle = '#2d7a3a'; g.beginPath(); g.arc(58, 40, 15, 0, TAU); g.fill(); g.fillStyle = '#f2efe6'; star5(g, 66, 30, 4.5); star5(g, 71, 40, 4.5); star5(g, 66, 50, 4.5); break;
      case 'hu': bands(g, w, h, ['#c3262c', '#f2efe6', '#2e7a3e'], false); break;
      case 'ro': bands(g, w, h, ['#23408a', '#e8c43a', '#c3262c'], true); break;
      case 'bg': bands(g, w, h, ['#f2efe6', '#2e7a3e', '#c3262c'], false); break;
      case 'red': g.fillStyle = '#ad1f1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2bb58'; star5(g, 16, 16, 7); break;
      case 'white': g.fillStyle = '#ece8dc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,150,130,0.25)'; g.fillRect(0, 50, w, 3); break;
      case 'dark': g.fillStyle = '#231c1b'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(80,24,22,0.35)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 34, w, 12); break;
      default: g.fillStyle = '#5d5f55'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(30,30,26,0.5)'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); break;
    }
    FLAGC[code] = cv;
    return cv;
  }
  var FLAGCODES = ['us', 'uk', 'su', 'fr', 'fr_free', 'pl', 'tr', 'cn', 'nl', 'be', 'no', 'gr', 'it', 'jp', 'yu', 'cz', 'dk', 'fi', 'ca', 'au', 'eg', 'hu', 'ro', 'bg', 'red', 'white', 'gen', 'dark'];
  /* a flag on its pole: x,y the top of the pole; waves in strips on twos */
  function flag(c, S, code, x, y, w, pole, o) {
    o = o || {};
    code = FLAGCODES.indexOf(code) >= 0 ? code : 'gen';
    var cv = flagCanvas(code), h = w * 0.66, N = 14, i, wind = o.wind == null ? 1 : o.wind, dir = o.dir || 1;
    if (pole) { c.fillStyle = rgba(o.poleCol || [24, 22, 20]); c.fillRect(x - 1.2, y - 3, 2.4, pole + 3); c.beginPath(); c.arc(x, y - 4, 2.6, 0, TAU); c.fill(); }
    for (i = 0; i < N; i++) {
      var k = i / N, k2 = (i + 1) / N, ph = S.t * 5.2 * wind + (o.seed || 0);
      var dy = Math.sin(k * 4.2 - ph) * h * 0.09 * k * wind, dy2 = Math.sin(k2 * 4.2 - ph) * h * 0.09 * k2 * wind;
      var sx = dir > 0 ? x + k * w : x - k2 * w, sw = w / N + 0.7;
      c.drawImage(cv, (dir > 0 ? k : 1 - k2) * 120, 0, 120 / N + 0.5, 80, sx, y + (dy + dy2) / 2 + (o.droop || 0) * k * h, sw, h * (1 - k * 0.06 * wind));
      var sh = Math.cos(k * 4.2 - ph) * 0.22 * k * wind;
      if (sh > 0) { c.fillStyle = 'rgba(0,0,0,' + sh.toFixed(3) + ')'; } else { c.fillStyle = 'rgba(255,248,230,' + (-sh * 0.6).toFixed(3) + ')'; }
      c.fillRect(sx, y + (dy + dy2) / 2 + (o.droop || 0) * k * h, sw, h * (1 - k * 0.06 * wind));
    }
  }
  /* @@LIB-INSERT@@ */

  /* =====================================================================
   * 14. Scenes. Each is draw(c, S): S.t time on twos (R3), S.tc continuous,
   *     S.u fraction, S.f frame index at 12 fps, S.p params, S.lang,
   *     S.seed, S.cam, S.C per-shot cache. Unknown params are ignored.
   * ===================================================================== */
  var SCENES = {};
  function reg(name, fn) { SCENES[name] = fn; }

  /* ---- title: the letterpress card (R17); end:true is the FIN card ---- */
  var KICK = { en: 'THE SECOND WORLD WAR', tr: 'İKİNCİ DÜNYA SAVAŞI' };
  var KICK2 = { en: 'MONTH BY MONTH', tr: 'AY AY' };
  var REELW = { en: 'REEL', tr: 'MAKARA' };
  var FINW = { en: '— FIN —', tr: '— SON —' };
  var ENDW = { en: 'END OF REEL', tr: 'MAKARANIN SONU' };
  function reelNo(key) {
    var m = /^(\d{4})-(\d{1,2})$/.exec(String(key || ''));
    if (!m) { return 0; }
    var n = (+m[1] - 1939) * 12 + (+m[2]) - 8;
    return n >= 1 && n <= 99 ? n : 0;
  }
  function roman(n) {
    var v = [50, 40, 10, 9, 5, 4, 1], s = ['L', 'XL', 'X', 'IX', 'V', 'IV', 'I'], o = '', i;
    for (i = 0; i < v.length; i++) { while (n >= v[i]) { o += s[i]; n -= v[i]; } }
    return o;
  }
  function frameRules(g, x, y, w, h, col, notch) {
    g.strokeStyle = col; g.lineWidth = 2.2; g.strokeRect(x, y, w, h);
    g.lineWidth = 0.9; g.beginPath();
    var i = 8, r = notch || 12, x0 = x + i, y0 = y + i, x1 = x + w - i, y1 = y + h - i;
    g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0); g.arc(x1, y0, r, PI, PI / 2, true);
    g.lineTo(x1, y1 - r); g.arc(x1, y1, r, -PI / 2, PI, true);
    g.lineTo(x0 + r, y1); g.arc(x0, y1, r, 0, -PI / 2, true);
    g.lineTo(x0, y0 + r); g.arc(x0, y0, r, PI / 2, 0, true);
    g.stroke();
    g.fillStyle = col;
    var cs = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
    for (i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cs[i][0], cs[i][1] - 4); g.lineTo(cs[i][0] + 4, cs[i][1]); g.lineTo(cs[i][0], cs[i][1] + 4); g.lineTo(cs[i][0] - 4, cs[i][1]); g.fill(); }
  }
  function ornament(g, cx, y, half, col) {
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - half, y); g.lineTo(cx - 14, y); g.moveTo(cx + 14, y); g.lineTo(cx + half, y); g.stroke();
    g.beginPath(); g.moveTo(cx, y - 5); g.lineTo(cx + 7, y); g.lineTo(cx, y + 5); g.lineTo(cx - 7, y); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx - half - 5, y, 1.6, 0, TAU); g.arc(cx + half + 5, y, 1.6, 0, TAU); g.fill();
  }
  function paintCard(cv, S, fin) {
    var g = cv.getContext('2d'), p = S.p, L = S.lang, ink = 'rgba(234,224,198,1)', brass = 'rgba(204,176,112,0.95)';
    var bg = g.createRadialGradient(CW / 2, CH * 0.46, 40, CW / 2, CH / 2, CW * 0.62);
    bg.addColorStop(0, '#2c251d'); bg.addColorStop(0.6, '#1a1612'); bg.addColorStop(1, '#0d0b09');
    g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.5;
    g.fillStyle = g.createPattern(textures().paper, 'repeat'); g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    frameRules(g, 40, 34, CW - 80, CH - 68, brass, 14);
    var shadow = 'rgba(0,0,0,0.85)', hi = 'rgba(255,246,220,0.22)', t, f, reel = reelNo(S.key);
    g.textBaseline = 'alphabetic';
    if (!fin) {
      g.font = fnt(13, '', SERIF);
      var kick = T(KICK, L), kw = spacedW(g, kick, 5);
      press(g, kick, CW / 2, 104, 5, 'center', brass, shadow, null, 1);
      g.strokeStyle = brass; g.lineWidth = 0.8; g.beginPath();
      g.moveTo(CW / 2 - kw / 2 - 70, 99.5); g.lineTo(CW / 2 - kw / 2 - 16, 99.5); g.moveTo(CW / 2 + kw / 2 + 16, 99.5); g.lineTo(CW / 2 + kw / 2 + 70, 99.5); g.stroke();
      t = upper(T(p.t, L) || T(KICK2, L), L);
      f = fitFont(g, t, 76, '', SERIF, 13, 760);
      var tg = g.createLinearGradient(0, 196, 0, 270);
      tg.addColorStop(0, '#f6eed8'); tg.addColorStop(1, '#cfc09a');
      g.fillStyle = 'rgba(0,0,0,0.9)'; spaced(g, t, CW / 2 + 1.5, 262 + 2.6, f * 0.17, 'center');
      g.fillStyle = 'rgba(120,96,56,0.6)'; spaced(g, t, CW / 2 + 0.6, 262 + 1, f * 0.17, 'center');
      g.fillStyle = tg; spaced(g, t, CW / 2, 262, f * 0.17, 'center');
      g.fillStyle = 'rgba(255,250,232,0.25)'; spaced(g, t, CW / 2 - 0.6, 261.2, f * 0.17, 'center');
      ornament(g, CW / 2, 300, 120, brass);
      var sub = T(p.subT, L);
      if (sub) {
        f = fitFont(g, sub, 34, 'italic', SERIF, 0, 700);
        g.font = fnt(f, 'italic', SERIF); g.textAlign = 'center';
        g.fillStyle = shadow; g.fillText(sub, CW / 2 + 1, 352 + 1.6);
        g.fillStyle = 'rgba(230,212,170,1)'; g.fillText(sub, CW / 2, 352);
      }
      var sm = T(p.small, L);
      if (sm) {
        sm = upper(sm, L); f = fitFont(g, sm, 13, '', SERIF, 3.5, 640);
        press(g, sm, CW / 2, 398, 3.5, 'center', 'rgba(214,202,172,0.9)', shadow, null, 1);
      }
    } else {
      t = T(p.t, L) || T(FINW, L);
      f = fitFont(g, t, 64, 'italic', SERIF, 6, 700);
      g.font = fnt(f, 'italic', SERIF);
      g.fillStyle = 'rgba(0,0,0,0.9)'; spaced(g, t, CW / 2 + 1.5, 290 + 2.6, 6, 'center');
      g.fillStyle = ink; spaced(g, t, CW / 2, 290, 6, 'center');
      ornament(g, CW / 2, 330, 90, brass);
    }
    g.font = fnt(12, 'bold', MONO);
    var rl = fin ? (reel ? T(ENDW, L) + ' ' + reel : T(ENDW, L)) : (reel ? T(REELW, L) + ' ' + reel + ' · ' + roman(reel) : T(KICK2, L));
    var rw = spacedW(g, rl, 3);
    g.strokeStyle = brass; g.lineWidth = 0.9; g.strokeRect(CW / 2 - rw / 2 - 14, 446, rw + 28, 26);
    press(g, rl, CW / 2, 464, 3, 'center', brass, shadow, null, 1);
    if (fin) {
      g.font = fnt(12, '', SERIF);
      press(g, upper(T(KICK, L), L) + ' · ' + upper(T(KICK2, L), L), CW / 2, 404, 4, 'center', 'rgba(214,202,172,0.8)', shadow, null, 1);
    }
  }
  reg('title', function (c, S) {
    var fin = !!S.p.end || !!S.fin;
    var cv = S.C.card;
    if (!cv) { cv = S.C.card = slot('card', CW, CH); paintCard(cv, S, fin); }
    plane(c, S, 1);
    c.drawImage(cv, 0, 0);
    flat(c);
    /* a raking light passes once over the engraved title */
    if (!fin) {
      var k = sstep(0.12, 0.7, S.uc);
      if (k > 0 && k < 1) {
        var x = lerp(120, CW - 120, k);
        c.save(); c.translate(x, 232); c.scale(1, 0.34); c.globalCompositeOperation = 'lighter';
        glow(c, 0, 0, 170, [255, 226, 170], 0.13 * Math.sin(k * PI)); c.restore();
      }
    }
    var up = clamp(S.tc / 0.5, 0, 1);
    if (up < 1) { c.fillStyle = 'rgba(8,6,5,' + (1 - up) + ')'; c.fillRect(0, 0, CW, CH); }
  });

  /* ---- noir: offices, documents, lamplight (the fallback scene) ---- */
  function curl(c, S, x, y, h, seed, a, col) {
    var i, n = 28, k, px, py, s, g = c.createLinearGradient(x, y, x, y - h);
    col = col || [214, 208, 196];
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.6, rgba(col, a * 0.5)); g.addColorStop(1, rgba(col, 0));
    c.strokeStyle = g; c.lineCap = 'round';
    for (s = 0; s < 3; s++) {
      c.lineWidth = 0.9 + s * 1.5; c.globalAlpha = 0.55 - s * 0.15; c.beginPath();
      for (i = 0; i <= n; i++) {
        k = i / n;
        px = x + Math.sin(k * 7.5 - S.t * 1.5 + seed + s * 0.8) * (1.5 + k * 22) + Math.sin(k * 2.7 + S.t * 0.5 + seed) * k * 20;
        py = y - k * h;
        if (i) { c.lineTo(px, py); } else { c.moveTo(px, py); }
      }
      c.stroke();
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }
  function papers(c, x, y, n, seed, lit) {
    var i, a, w, h;
    for (i = 0; i < n; i++) {
      a = (H(seed + i) - 0.5) * 0.5; w = 70 + H(seed + i * 3) * 40; h = w * 0.34;
      c.save(); c.translate(x + (H(seed + i * 5) - 0.5) * 120, y + (H(seed + i * 7) - 0.5) * 22); c.rotate(a); c.transform(1, 0, -0.55, 1, 0, 0);
      c.fillStyle = rgba(mixc([150, 140, 120], [236, 226, 200], lit), 1); c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = 'rgba(60,50,40,0.35)';
      for (var j = 0; j < 5; j++) { c.fillRect(-w / 2 + 6, -h / 2 + 4 + j * (h - 8) / 5, (w - 12) * (0.5 + 0.5 * H(seed + i * 11 + j)), 1); }
      c.restore();
    }
  }
  function phone(c, x, y, s, col, rimc) {
    c.fillStyle = rgba(col); c.beginPath();
    c.moveTo(x - s * 0.55, y); c.lineTo(x - s * 0.42, y - s * 0.5); c.quadraticCurveTo(x, y - s * 0.62, x + s * 0.42, y - s * 0.5); c.lineTo(x + s * 0.55, y); c.closePath();
    c.moveTo(x - s * 0.7, y - s * 0.66); c.quadraticCurveTo(x, y - s * 0.95, x + s * 0.7, y - s * 0.66); c.lineTo(x + s * 0.78, y - s * 0.5); c.lineTo(x + s * 0.52, y - s * 0.52);
    c.quadraticCurveTo(x, y - s * 0.72, x - s * 0.52, y - s * 0.52); c.lineTo(x - s * 0.78, y - s * 0.5); c.closePath();
    c.fill();
    if (rimc) {
      c.strokeStyle = rgba(rimc, 0.8); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - s * 0.7, y - s * 0.68); c.quadraticCurveTo(x, y - s * 0.96, x + s * 0.7, y - s * 0.68); c.stroke();
      c.beginPath(); c.ellipse(x, y - s * 0.26, s * 0.2, s * 0.12, 0, 0, TAU); c.stroke();
    }
  }
  function typewriter(c, x, y, s, col, lit) {
    c.fillStyle = rgba([226, 218, 196], lit); c.beginPath(); c.moveTo(x - s * 0.36, y - s * 0.62); c.lineTo(x - s * 0.32, y - s * 1.12); c.lineTo(x + s * 0.3, y - s * 1.1); c.lineTo(x + s * 0.34, y - s * 0.6); c.fill();
    c.fillStyle = rgba(col); c.beginPath();
    c.moveTo(x - s * 0.6, y); c.lineTo(x - s * 0.48, y - s * 0.42); c.lineTo(x + s * 0.48, y - s * 0.42); c.lineTo(x + s * 0.6, y); c.closePath();
    c.rect(x - s * 0.62, y - s * 0.66, s * 1.24, s * 0.16);
    c.moveTo(x - s * 0.72, y - s * 0.58); c.arc(x - s * 0.72, y - s * 0.58, s * 0.06, 0, TAU);
    c.moveTo(x + s * 0.78, y - s * 0.58); c.arc(x + s * 0.72, y - s * 0.58, s * 0.06, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(200,190,160,0.35)';
    for (var r = 0; r < 3; r++) { for (var k = 0; k < 9; k++) { c.beginPath(); c.arc(x - s * 0.36 + k * s * 0.09 + r * s * 0.03, y - s * 0.12 - r * s * 0.09, s * 0.025, 0, TAU); c.fill(); } }
  }
  function bankerLamp(c, S, x, y, s, a) {
    c.save(); c.globalCompositeOperation = 'lighter';
    var cg = c.createLinearGradient(0, y - s * 0.56, 0, y + 10);
    cg.addColorStop(0, 'rgba(255,214,150,' + (0.2 * a).toFixed(3) + ')'); cg.addColorStop(1, 'rgba(255,200,130,0)');
    c.fillStyle = cg; c.beginPath(); c.moveTo(x - s * 0.58, y - s * 0.56); c.lineTo(x + s * 0.58, y - s * 0.56); c.lineTo(x + s * 1.3, y + 12); c.lineTo(x - s * 1.3, y + 12); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = '#3a2c1a'; c.beginPath(); c.ellipse(x, y, s * 0.4, s * 0.09, 0, 0, TAU); c.fill();
    c.fillStyle = '#6a5230'; c.fillRect(x - s * 0.035, y - s * 0.6, s * 0.07, s * 0.6);
    c.fillStyle = 'rgba(255,220,160,' + (0.5 * a).toFixed(3) + ')'; c.fillRect(x - s * 0.035, y - s * 0.6, s * 0.018, s * 0.6);
    var sg = c.createLinearGradient(0, y - s * 0.9, 0, y - s * 0.55);
    sg.addColorStop(0, '#1f4a36'); sg.addColorStop(0.6, '#15392a'); sg.addColorStop(1, '#0c2419');
    c.fillStyle = sg; c.beginPath();
    c.moveTo(x - s * 0.64, y - s * 0.55); c.quadraticCurveTo(x - s * 0.52, y - s * 0.88, x, y - s * 0.9); c.quadraticCurveTo(x + s * 0.52, y - s * 0.88, x + s * 0.64, y - s * 0.55); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(150,210,170,' + (0.45 * a).toFixed(3) + ')'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - s * 0.44, y - s * 0.83); c.quadraticCurveTo(x - s * 0.1, y - s * 0.9, x + s * 0.2, y - s * 0.88); c.stroke();
    c.strokeStyle = 'rgba(255,230,170,' + (0.95 * a).toFixed(3) + ')'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - s * 0.62, y - s * 0.555); c.lineTo(x + s * 0.62, y - s * 0.555); c.stroke();
    addGlow(c, x, y - s * 0.5, s * 1.4, [255, 196, 120], 0.16 * a);
  }
  function wallMap(c, S, mx, my, mw, mh) {
    var cv = S.C.wmap;
    if (!cv) {
      cv = S.C.wmap = slot('wallmap', mw, mh);
      var g = cv.getContext('2d'), G = WIN.WW2GEO, R = G && G.regions && G.regions.europe, i, j, ring, drew = false;
      g.fillStyle = '#8c8062'; g.fillRect(0, 0, mw, mh);
      g.fillStyle = '#a89b78';
      if (R && isArr(R.land)) {
        try {
          g.beginPath();
          for (i = 0; i < R.land.length; i++) {
            ring = R.land[i]; if (!isArr(ring) || ring.length < 6) { continue; }
            g.moveTo(ring[0] / 10000 * mw, ring[1] / 10000 * mh);
            for (j = 2; j < ring.length; j += 2) { g.lineTo(ring[j] / 10000 * mw, ring[j + 1] / 10000 * mh); }
            g.closePath();
          }
          g.fill('evenodd'); g.strokeStyle = 'rgba(50,38,26,0.75)'; g.lineWidth = 0.7; g.stroke(); drew = true;
        } catch (e) { drew = false; }
      }
      if (!drew) {
        for (i = 0; i < 4; i++) {
          g.beginPath();
          var cx = 50 + i * 70, cy = 60 + H(S.seed + i) * 80, r0 = 30 + H(i + 5) * 26;
          for (j = 0; j <= 40; j++) { var an = j / 40 * TAU, rr = r0 * (0.7 + 0.6 * fbm1(an * 2 + i * 9, 77)); g.lineTo(cx + Math.cos(an) * rr * 1.3, cy + Math.sin(an) * rr * 0.8); }
          g.closePath(); g.fill(); g.strokeStyle = 'rgba(50,38,26,0.7)'; g.lineWidth = 0.8; g.stroke();
        }
      }
      g.strokeStyle = 'rgba(60,46,30,0.25)'; g.lineWidth = 0.6;
      for (i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * mw / 6, 0); g.lineTo(i * mw / 6, mh); g.stroke(); }
      for (i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * mh / 4); g.lineTo(mw, i * mh / 4); g.stroke(); }
      var pins = [];
      for (i = 0; i < 6; i++) { pins.push([30 + H(S.seed + i * 17) * (mw - 60), 26 + H(S.seed + i * 19) * (mh - 50)]); }
      g.strokeStyle = 'rgba(150,32,26,0.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(pins[0][0], pins[0][1]);
      for (i = 1; i < pins.length; i++) { g.lineTo(pins[i][0], pins[i][1]); }
      g.stroke();
      for (i = 0; i < pins.length; i++) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(pins[i][0] + 1, pins[i][1] + 2, 3, 3); g.fillStyle = '#b3291f'; g.beginPath(); g.arc(pins[i][0], pins[i][1], 3.2, 0, TAU); g.fill(); }
    }
    c.fillStyle = '#0c0a08'; c.fillRect(mx - 9, my - 9, mw + 18, mh + 18);
    c.drawImage(cv, mx, my);
    c.fillStyle = 'rgba(10,8,8,0.42)'; c.fillRect(mx, my, mw, mh);
  }
  reg('noir', function (c, S) {
    var p = S.p, K = ['desk', 'lamp', 'blinds', 'papers', 'figure', 'phone', 'typewriter', 'wallmap', 'smoke'], any = false, i, k;
    for (i = 0; i < K.length; i++) { if (Object.prototype.hasOwnProperty.call(p, K[i])) { any = true; } }
    function has(n) { return any ? on(p[n]) : true; }
    var lamp = has('lamp'), desk = has('desk') || lamp || has('papers') || has('phone') || has('typewriter'), blinds = has('blinds'), fig = has('figure');
    var la = lamp ? 0.93 + (H2(3, S.f >> 2) - 0.5) * 0.05 : 0;
    /* back wall, lit cold from the window and warm from the lamp */
    plane(c, S, 0.5);
    var g = c.createLinearGradient(0, 0, CW, 0);
    g.addColorStop(0, '#2b2a31'); g.addColorStop(0.4, '#1d1a19'); g.addColorStop(0.75, lamp ? '#241c15' : '#171413'); g.addColorStop(1, '#120f0d');
    c.fillStyle = g; c.fillRect(-60, -40, CW + 120, CH + 80);
    /* the window: the night outside seen through blind slits (R6) */
    var wx = 56, wy = 34, ww = 236, wh = 330;
    c.save(); c.beginPath(); c.rect(wx, wy, ww, wh); c.clip();
    var og = c.createLinearGradient(0, wy, 0, wy + wh);
    og.addColorStop(0, '#5d6680'); og.addColorStop(1, '#a4acbf');
    c.fillStyle = og; c.fillRect(wx, wy, ww, wh);
    c.globalCompositeOperation = 'lighter';
    beam(c, wx + 170, wy + wh + 40, -1.3 + Math.sin(S.t * 0.35 + S.seed) * 0.28, 460, 4, 34, 0.35);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#1a1c26';
    for (i = 0; i < 10; i++) { c.fillRect(wx + i * 25 - 8, wy + wh - 70 - H(S.seed + i) * 120, 23, 240); }
    c.fillStyle = 'rgba(255,214,140,0.8)';
    for (i = 0; i < 18; i++) { if (H(S.seed + i * 5) > 0.6) { c.fillRect(wx + H(S.seed + i * 3) * ww, wy + wh - 50 - H(S.seed + i * 7) * 100, 2, 3); } }
    if (blinds) { c.fillStyle = 'rgba(14,12,11,0.94)'; for (k = 0; k < wh; k += 11) { c.fillRect(wx, wy + k, ww, 7); } }
    c.restore();
    c.strokeStyle = '#0b0908'; c.lineWidth = 10; c.strokeRect(wx, wy, ww, wh); c.lineWidth = 6; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
    /* the wall map: real coastlines when the atlas is loaded */
    if (has('wallmap')) { wallMap(c, S, 560, 64, 300, 196); }
    /* the figure, silhouetted against the slits, rim-lit by them */
    if (fig) {
      plane(c, S, 0.8);
      var fx = 262, fy = 590, fh = 430;
      rimmed(c, function (cc) { person(c, fx, fy, fh, -1, { kind: 'man', hg: 'fedora', coat: true, arm: 'pocket' }, cc); }, [11, 10, 10], [150, 158, 184], -2.2, -1.2);
      c.save(); c.globalCompositeOperation = 'lighter';
      glow(c, fx - fh * 0.085, fy - fh * 0.86, 14, [255, 150, 70], 0.75 * (0.7 + 0.3 * H2(5, S.f >> 1)));
      c.restore();
      if (has('smoke')) { curl(c, S, fx - fh * 0.09, fy - fh * 0.865, 200, S.seed % 7, 0.26, [200, 206, 220]); }
    }
    /* blind stripes fall across wall and figure; a car's lights pass by */
    flat(c);
    c.save(); c.globalCompositeOperation = 'lighter';
    if (blinds) {
      for (k = 0; k < 13; k++) {
        var y0 = 90 + k * 25;
        c.fillStyle = 'rgba(150,160,192,' + (0.085 - k * 0.004).toFixed(3) + ')';
        c.beginPath(); c.moveTo(292, y0 - 16); c.lineTo(990, y0 + 150); c.lineTo(990, y0 + 163); c.lineTo(292, y0 - 7); c.fill();
      }
    } else { c.fillStyle = 'rgba(150,160,190,0.07)'; c.beginPath(); c.moveTo(292, 60); c.lineTo(640, 150); c.lineTo(640, 470); c.lineTo(292, 380); c.fill(); }
    var sweep = fract(S.t / 9 + H(S.seed) * 0.5), sx = lerp(-300, 1000, sweep);
    var sg = c.createLinearGradient(sx - 90, 0, sx + 90, 0);
    sg.addColorStop(0, 'rgba(255,232,196,0)'); sg.addColorStop(0.5, 'rgba(255,232,196,0.06)'); sg.addColorStop(1, 'rgba(255,232,196,0)');
    c.fillStyle = sg; c.fillRect(sx - 90, 0, 180, CH);
    c.restore();
    /* the desk: lamp, papers, telephone, typewriter, ashtray */
    if (desk) {
      plane(c, S, 1.15);
      c.fillStyle = '#1a130e'; c.beginPath(); c.moveTo(440, 398); c.lineTo(1080, 398); c.lineTo(1120, 600); c.lineTo(370, 600); c.closePath(); c.fill();
      c.fillStyle = '#0d0a08'; c.fillRect(380, 450, 740, 160);
      c.fillStyle = 'rgba(120,90,60,0.35)'; c.fillRect(440, 398, 640, 2);
      if (lamp) {
        c.save(); c.globalCompositeOperation = 'lighter';
        var pg = c.createRadialGradient(700, 418, 10, 700, 425, 280);
        pg.addColorStop(0, 'rgba(255,204,128,' + (0.42 * la).toFixed(3) + ')'); pg.addColorStop(0.5, 'rgba(255,170,90,' + (0.15 * la).toFixed(3) + ')'); pg.addColorStop(1, 'rgba(255,160,80,0)');
        c.fillStyle = pg; c.beginPath(); c.moveTo(440, 398); c.lineTo(1080, 398); c.lineTo(1100, 452); c.lineTo(410, 452); c.closePath(); c.fill();
        c.restore();
      }
      if (has('papers')) { papers(c, 660, 424, 4, S.seed, lamp ? 0.9 : 0.35); }
      if (has('typewriter')) { typewriter(c, 505, 446, 96, [10, 8, 7], lamp ? 0.75 : 0.3); }
      if (has('phone')) { phone(c, 900, 446, 72, [9, 8, 7], lamp ? [200, 160, 110] : [110, 118, 140]); }
      if (has('smoke')) {
        c.fillStyle = '#2a1f17'; c.beginPath(); c.ellipse(800, 434, 24, 6.5, 0, 0, TAU); c.fill();
        c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 810, 430, 6, [255, 140, 60], 0.9); c.restore();
        curl(c, S, 810, 429, 250, 3, 0.34);
      }
      if (lamp) { bankerLamp(c, S, 712, 404, 130, la); }
    }
    haze(c, [30, 28, 36], 0.14, 0, CH);
  });
  /* ---- tanks: armour on the move ---- */
  function hgFor(kind) { return kind === 't34' ? 'su' : (kind === 'sherman' ? 'us' : 'de'); }
  reg('tanks', function (c, S) {
    var p = S.p, kind = pick(p.kind, ['panzer', 'tiger', 't34', 'sherman', 'mixed'], 'panzer'), n = cnt(p.n, 3, 3, 8), dir = dirOf(p.dir, 1);
    var snow = on(p.snow), mud = on(p.mud), dust = on(p.dust), night = on(p.night), wrecks = cnt(p.wrecks, 0, 2, 5), inf = cnt(p.infantry, 0, 6, 16), i;
    var mode = night ? 'night' : (dust ? 'dawn' : 'day'), hy = 300;
    sky(c, mode, hy);
    if (night) { stars(c, S, 60, hy, S.seed); }
    plane(c, S, 0.15);
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, false); }
    drawClouds(c, S, S.C.cl, 10, 6, night ? 0.5 : 0.75);
    var skyH = skyCol(mode, 2), far = mixc(skyH, [40, 38, 36], 0.35), mid = mixc(skyH, [30, 28, 26], 0.62), near = snow ? [214, 218, 222] : (mud ? [92, 84, 72] : (dust ? [128, 104, 72] : [86, 78, 62]));
    if (night) {
      for (i = 0; i < 3; i++) { var fa = fract(S.t * 0.4 + i * 0.37); if (fa < 0.12) { addGlow(c, 150 + i * 300, hy - 5, 120, [255, 190, 120], 0.5 * (1 - fa / 0.12)); } }
    }
    plane(c, S, 0.35); hills(c, -80, CW + 80, hy + 6, 26, 0.004, S.seed, far);
    for (i = 0; i < 40; i++) { var tx = -60 + i * 28 + H(S.seed + i) * 26; if (N1(i * 0.35, S.seed) < 0.38) { continue; } pine(c, tx, hillY(tx, hy + 14, 26, 0.004, S.seed) + 8, 18 + H(i + 3) * 22, mixc(far, [20, 20, 20], 0.25)); }
    haze(c, skyH, 0.35, hy - 60, hy + 40);
    plane(c, S, 0.6); hills(c, -100, CW + 100, hy + 60, 18, 0.006, S.seed + 3, snow ? [196, 202, 208] : mid);
    haze(c, skyH, 0.18, hy, hy + 120);
    plane(c, S, 1);
    c.fillStyle = rgba(near); c.fillRect(-100, hy + 70, CW + 200, CH);
    var gg = c.createLinearGradient(0, hy + 70, 0, CH);
    gg.addColorStop(0, rgba(snow ? [180, 188, 198] : shade(near, 1.2), 0.9)); gg.addColorStop(1, rgba(shade(near, snow ? 0.85 : 0.6), 1));
    c.fillStyle = gg; c.fillRect(-100, hy + 70, CW + 200, CH);
    if (mud) { c.fillStyle = rgba(mixc(skyH, [255, 255, 255], 0.2), 0.45); for (i = 0; i < 11; i++) { c.beginPath(); c.ellipse(H(S.seed + i) * CW, hy + 100 + H(S.seed + i * 3) * 160, 40 + H(i) * 70, 4 + H(i * 5) * 4, 0, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(40,34,28,0.5)'; c.lineWidth = 3; c.beginPath(); for (i = 0; i < 4; i++) { c.moveTo(-100, hy + 150 + i * 36); c.bezierCurveTo(300, hy + 140 + i * 40, 600, hy + 170 + i * 30, CW + 100, hy + 150 + i * 38); } c.stroke(); }
    if (snow) { c.fillStyle = 'rgba(150,160,176,0.35)'; for (i = 0; i < 8; i++) { c.beginPath(); c.ellipse(H(S.seed + i * 3) * CW, hy + 96 + H(S.seed + i * 5) * 170, 90 + H(i) * 90, 6, 0, 0, TAU); c.fill(); } }
    if (night) { var fl = fract(S.t / 7 + H(S.seed) * 0.5), flx = 300 + H(S.seed + 3) * 360, fly = 60 + fl * 150; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, flx, fly, 380, [255, 220, 170], 0.22); glow(c, flx, fly, 18, [255, 246, 220], 0.9); c.restore(); }
    var rim = night ? [200, 180, 150] : (snow ? [240, 242, 245] : mixc(skyH, [255, 250, 240], 0.3)), col = night ? [12, 11, 12] : (snow ? [44, 46, 48] : [26, 24, 22]);
    for (i = 0; i < wrecks; i++) {
      var wx = 120 + (i * 331 + S.seed % 200) % 740, wy = hy + 96 + (i % 2) * 20;
      tank(c, S, wx, wy, 120, i % 2 ? 't34' : 'panzer', i % 2 ? 1 : -1, { col: [18, 16, 15], rim: [90, 70, 50], wreck: 1 });
      smoke(c, S, wx, wy - 40, 30, 200, { seed: S.seed + i * 9, col: [34, 32, 32], lit: [80, 64, 50], lean: 50, a: 0.7, rate: 0.03 });
      flames(c, S, wx + 6, wy - 38, 20, 18, S.seed + i, 0.8);
    }
    function rank(y0, L, cnt0, off, rk) {
      for (var j = 0; j < cnt0; j++) {
        var k = kind === 'mixed' ? (rk ? 't34' : (j % 2 ? 'tiger' : 'panzer')) : kind, dd = kind === 'mixed' && rk ? -dir : dir;
        var sp = L * 0.05, span = CW + L * 2.2, x0 = ((j + off) / cnt0) * span - L;
        var x = x0 + dd * S.t * sp; x = ((x + L) % span + span) % span - L;
        var bounce = (H2(j + rk * 31, S.f) - 0.5) * 1.4;
        if (dust) { smoke(c, S, x - dd * L * 0.55, y0 - 6, L * 0.2, L * 0.8, { seed: S.seed + j * 5 + rk, col: [150, 124, 90], lit: [196, 170, 130], lean: -dd * L * 0.9, a: 0.55, rate: 0.08, n: 11, lx: 0, ly: -1 }); }
        else if (!night) { mass(c, x - dd * L * 0.56, y0 - L * 0.2 - fract(S.t * 0.6 + j * 0.3) * 20, L * 0.08 + fract(S.t * 0.6 + j * 0.3) * L * 0.1, 5, S.seed + j, [60, 58, 56], 0.4 * (1 - fract(S.t * 0.6 + j * 0.3)), null, 0, 0); }
        tank(c, S, x, y0 + bounce, L, k, dd, { col: col, rim: rim, lx: -dd, snow: snow, tread: S.t * 0.5 * dd });
        if (mud) { c.fillStyle = 'rgba(20,16,12,0.8)'; for (var m = 0; m < 3; m++) { var mk = fract(S.t * 1.3 + m / 3 + j * 0.2); c.fillRect(x - dd * L * (0.45 + mk * 0.2), y0 - mk * 22, 4, 4); } }
      }
    }
    var nA = Math.max(1, Math.ceil(n / 2)), nB = Math.max(0, n - nA);
    rank(hy + 118, 150, nA, 0.3, 1);
    haze(c, skyH, 0.08, hy, CH);
    plane(c, S, 1.25);
    rank(hy + 205, 250, Math.max(1, nB), 0.05, 0);
    if (inf) {
      var hg = hgFor(kind === 'mixed' ? 'panzer' : kind);
      column(c, S, -40, CW + 40, hy + 212, 92, dir, Math.min(inf, 8), { hg: hg, rifle: 'slung', pack: true, cad: 0.95 }, col, rim, S.seed + 77, 20);
    }
    if (snow) { snowfall(c, S, 140, dir, 0.7, 1.6, S.seed); }
    if (dust) { haze(c, [170, 140, 100], 0.2, 0, CH); }
  });

  /* ---- air: the air war ---- */
  var BOMBERS = { bomber: 1, lancaster: 1, b17: 1, b29: 1, he111: 1 };
  reg('air', function (c, S) {
    var p = S.p, kind = pick(p.kind, ['bomber', 'lancaster', 'b17', 'b29', 'stuka', 'fighter', 'zero', 'biplane'], 'bomber');
    var mode = skyMode(p.skyMode, 'day'), isB = !!BOMBERS[kind], nb = cnt(p.bombers, isB ? 6 : 0, 6, 14), nf = cnt(p.fighters, isB ? 0 : 3, 3, 8);
    var flak = cnt(p.flak, 0, 6, 16), trc = on(p.tracers), cons = on(p.contrails), below = on(p.cityBelow), fall = on(p.fall), i, k;
    var night = mode === 'night', hy = below ? 262 : 468, skyH = skyCol(mode, 2);
    var col = night ? [9, 8, 10] : [26, 25, 28], rim = night ? [120, 118, 134] : mixc(skyH, [255, 252, 240], 0.5);
    var bk = kind === 'bomber' ? 'he111' : kind;
    sky(c, mode, hy);
    if (night) { stars(c, S, 90, hy, S.seed); if (!below) { moon(c, 770, 92, 18, 0.9); } }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, below && night); S.C.cl2 = cloudBank('cl2', mode, S.seed + 5, below && night, 5); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, below ? -40 : 30, 9, night ? 0.6 : 0.8);
    if (below) {
      /* the target far below: a carpet of fires under its own smoke */
      plane(c, S, 0.3);
      c.fillStyle = night ? '#120e0c' : '#5e5a52'; c.fillRect(-60, hy, CW + 120, CH);
      if (!S.C.fires) { S.C.fires = []; for (i = 0; i < 70; i++) { var rr = Math.sqrt(H(S.seed + i * 3)), an = H(S.seed + i * 5) * TAU; S.C.fires.push([CW * 0.5 + Math.cos(an) * rr * 330, hy + 95 + Math.sin(an) * rr * 70, 0.5 + H(S.seed + i * 7)]); } }
      c.save(); c.globalCompositeOperation = 'lighter';
      glow(c, CW * 0.5, hy + 100, 420, [255, 110, 40], night ? 0.28 : 0.12);
      for (i = 0; i < S.C.fires.length; i++) {
        var f = S.C.fires[i], fs = (4 + (f[1] - hy) * 0.05) * f[2], fl = 0.75 + 0.25 * H2(i, S.f >> 1);
        glow(c, f[0], f[1], fs * 5, [255, 120, 40], 0.2 * fl);
        c.save(); c.translate(f[0], f[1]); c.scale(1, 0.4);
        mass(c, 0, 0, fs, 5, S.seed + i * 11, [255, 176, 96], 0.55 * fl, [255, 236, 190], 0, -1, 0.7 * fl);
        c.restore();
      }
      c.strokeStyle = 'rgba(255,150,70,0.16)'; c.lineWidth = 1.4; c.beginPath();
      for (i = -4; i <= 4; i++) { c.moveTo(CW / 2 + i * 34, hy + 50); c.lineTo(CW / 2 + i * 90, hy + 160); }
      for (i = 0; i < 4; i++) { var sy = hy + 60 + i * i * 8; c.moveTo(CW / 2 - 170 - i * 40, sy); c.lineTo(CW / 2 + 170 + i * 40, sy); }
      c.stroke();
      c.restore();
      for (i = 0; i < 5; i++) { smoke(c, S, 200 + i * 140, hy + 80 + (i % 2) * 20, 46, 330, { seed: S.seed + i, col: [34, 26, 26], lit: [200, 90, 40], base: [120, 50, 24], lean: 120, a: 0.62, rate: 0.025, lx: 0, ly: 1, litA: 0.7 }); }
      c.save(); c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 4; i++) { beam(c, 80 + i * 270, CH + 10, -PI / 2 + Math.sin(S.t * 0.28 + i * 2.1) * 0.4, 560, 3, 24, 0.13); }
      for (i = 0; i < 3; i++) {
        var fk = fract(S.t * 0.12 + i * 0.33), fxx = 300 + i * 170, fyy = 60 + fk * 200;
        for (k = 0; k < 7; k++) { glow(c, fxx + (k - 3) * 6, fyy + Math.abs(k - 3) * 7, 10, [255, 236, 190], 0.5 * (1 - fk)); }
      }
      c.restore();
      haze(c, [60, 34, 24], 0.3, hy - 30, hy + 30);
    } else {
      plane(c, S, 0.3); hills(c, -60, CW + 60, hy + 8, 24, 0.005, S.seed, mixc(skyH, [30, 28, 26], 0.5));
      if (night) { c.save(); c.globalCompositeOperation = 'lighter'; for (i = 0; i < 3; i++) { beam(c, 180 + i * 300, CH, -PI / 2 + Math.sin(S.t * 0.3 + i * 2) * 0.45, 600, 3, 26, 0.16); } c.restore(); }
    }
    function trail(x, y, ang, L) {
      var g = c.createLinearGradient(x, y, x - Math.cos(ang) * L, y - Math.sin(ang) * L);
      g.addColorStop(0, 'rgba(238,236,232,0.75)'); g.addColorStop(1, 'rgba(238,236,232,0)');
      c.strokeStyle = g; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * L, y - Math.sin(ang) * L); c.stroke();
    }
    /* bombers: a combat box overhead, or abreast at the same height over the target */
    plane(c, S, 0.55);
    var FORM = [[0, 0], [-100, -46], [-100, 46], [-200, -92], [-200, 0], [-200, 92], [-300, -46], [-300, 46], [-300, -138], [-400, 0], [-400, -92], [-400, 92], [-500, -46], [-500, 46]];
    if (nb && isB) {
      var ang = below ? 0.0 : -0.1, lead = lerp(420, 700, S.u), ly = below ? 120 : 150;
      for (i = 0; i < nb; i++) {
        var fx = lead + FORM[i][0] * (below ? 1.5 : 1) + (H(S.seed + i) - 0.5) * 20, fy = ly + FORM[i][1] * (below ? 0.9 : 1) + FORM[i][0] * Math.sin(ang);
        if (below) {
          var rowB = i % 2, d = rowB ? 0.62 : 1, L = 170 * d * (0.9 + 0.2 * H(S.seed + i * 7));
          var bxp = ((i * 0.37 + H(S.seed + i) * 0.2) % 1) * (CW + 300) - 150 + S.t * 14 * d, byp = rowB ? 70 + H(S.seed + i * 3) * 50 : 150 + H(S.seed + i * 5) * 70;
          bxp = ((bxp + 200) % (CW + 400)) - 200;
          planeSide(c, S, bxp, byp, L, bk, 1, 0.015 + Math.sin(S.t * 0.7 + i) * 0.01, { col: rowB ? mixc(col, [70, 40, 30], 0.3) : col, rim: night ? [226, 120, 60] : rim });
          fx = bxp; fy = byp;
        } else {
          if (cons || kind === 'b17' || kind === 'b29') { if (cons) { trail(fx - 38, fy + 2, ang, 300); } }
          planeTop(c, S, fx, fy, 84, bk, ang, col, rim);
        }
        if (flak) { for (k = 0; k < 2; k++) { var age = fract(S.t * 0.4 + H(S.seed + i * 7 + k)) * 3, cyc = Math.floor(S.t * 0.4 + H(S.seed + i * 7 + k)); flakBurst(c, fx + (H(i * 3 + k + cyc * 17) - 0.5) * 200, fy + (H(i * 5 + k + cyc * 13) - 0.5) * 110, 13, age, S.seed + i * 13 + k + cyc); } }
      }
    }
    for (i = 0; i < flak; i++) { var a2 = fract(S.t * 0.3 + H(S.seed + 300 + i)) * 3.2, cy2 = Math.floor(S.t * 0.3 + H(S.seed + 300 + i)); flakBurst(c, H(S.seed + i * 11 + cy2 * 7) * CW, 50 + H(S.seed + i * 17 + cy2) * (hy - 110), 15, a2, S.seed + i * 3 + cy2); }
    /* fighters and stukas */
    plane(c, S, 1);
    if (kind === 'stuka') {
      var sk = fract(S.u * 0.9 + 0.1), sz = lerp(40, 330, sk * sk);
      for (i = 0; i < 3; i++) { var dk = fract(S.t * 0.16 + i / 3); planeSide(c, S, lerp(-80, CW + 60, dk), lerp(40, 360, dk) - i * 34, 120, 'stuka', 1, 0.9, { col: col, rim: rim }); }
      stukaFront(c, S, CW * 0.52 + Math.sin(S.t * 0.8) * 20, CH * 0.42 + sk * 40, sz, Math.sin(S.t * 0.5) * 0.12, col, rim);
    } else if (nf) {
      var fk2 = kind === 'bomber' || kind === 'fighter' || kind === 'lancaster' ? null : (kind === 'zero' ? 'zero' : (kind === 'biplane' ? 'biplane' : (kind === 'b29' ? 'zero' : 'bf109')));
      for (i = 0; i < nf; i++) {
        var fkind = fk2 || (i % 2 ? 'bf109' : 'spitfire'), ph = fract(S.t * 0.085 + H(S.seed + i * 5)), fdir = i % 2 ? -1 : 1;
        var fxp = fdir > 0 ? lerp(-160, CW + 160, ph) : lerp(CW + 160, -160, ph), fyp = 110 + H(S.seed + i * 9) * 230 + Math.sin(ph * 5 + i) * 40;
        var bank = Math.cos(ph * 5 + i) * 0.22, head = (fdir > 0 ? 0 : PI) + bank * fdir;
        if (i % 3 === 1 && fkind !== 'biplane') { planeBank(c, S, fxp, fyp, 130, fkind, head, 0.42, col, rim); }
        else { planeSide(c, S, fxp, fyp, 130 + (i % 3) * 26, fkind, fdir, bank * fdir, { col: col, rim: rim }); }
        if (trc && i % 2 === 0) { tracers(c, S, fxp + fdir * 72, fyp - 2, fxp + fdir * 520, fyp + bank * 300, 5, S.seed + i); }
      }
    }
    if (fall) {
      var fk3 = kind === 'stuka' ? 'stuka' : (isB ? bk : (kind === 'zero' ? 'zero' : (kind === 'biplane' ? 'biplane' : 'bf109'))), fp = S.u;
      var px = lerp(620, 820, fp), py = lerp(110, 470, fp * fp), rot = 0.7 + fp * 1.1;
      smoke(c, S, px - 12, py - 12, 22, 250, { seed: S.seed + 911, col: [28, 26, 26], lit: [150, 74, 32], lean: -150, a: 0.8, rate: 0.12, n: 14 });
      planeBank(c, S, px, py, isB ? 150 : 120, fk3, rot, 0.55, col, [230, 130, 60]);
      flames(c, S, px - 4, py + 6, 26, 30, S.seed + 5, 0.95);
    }
    plane(c, S, 1.4);
    drawClouds(c, S, S.C.cl2, below ? 360 : 330, 22, below ? 0.45 : 0.35, 1.3);
  });
  /* @@SCENE-INSERT@@ */

  /* =====================================================================
   * 20. The projector: assembly, clock, post pipeline (R1, R2), captions,
   *     subtitles with speaker labels (R18), overlay DOM, API (SPEC 9.1-9.2)
   * ===================================================================== */
  var HINT = { en: 'click to pause · Esc to close', tr: 'duraklat: tıkla · kapat: Esc' };
  var WORDS = { close: { en: 'Close', tr: 'Kapat' }, replay: { en: '↻ Replay', tr: '↻ Yeniden oynat' }, film: { en: 'Film', tr: 'Film' } };
  var st = null, UI = null, MX = null, SX = null, SC = null, PATS = null;
  var Q = { lvl: 2, ema: 0, n: 0, filter: true };

  /* ---- speaker split (SPEC 9.4) ---- */
  var QUOTES = /[“”„«»‘"]/;
  var UPSET = /^[A-ZÇĞİÖŞÜÂÎÛ0-9’'.\-]$/;
  function upperChar(ch) { return UPSET.test(ch) || (ch.toLowerCase() !== ch && ch.toUpperCase() === ch); }
  function lowerChar(ch) { return ch.toUpperCase() !== ch && ch.toLowerCase() === ch; }
  function split(text) {
    var s = typeof text === 'string' ? text : (text == null ? '' : String(text)), i = s.indexOf(': '), head, first, k, ok;
    if (i < 0) { return { who: null, line: s }; }
    head = s.slice(0, i).replace(/^\s+|\s+$/g, '');
    if (head.length < 2 || head.length > 48 || QUOTES.test(head)) { return { who: null, line: s }; }
    first = head.split(/[\s,;:()]+/)[0] || '';
    if (/^Mac[A-ZÇĞİÖŞÜ]/.test(first)) { first = first.slice(3); }
    else if (/^Mc[A-ZÇĞİÖŞÜ]/.test(first)) { first = first.slice(2); }
    ok = first.length > 0;
    for (k = 0; ok && k < first.length; k++) { if (!upperChar(first.charAt(k))) { ok = false; } }
    if (!ok) {
      ok = true;
      for (k = 0; k < head.length; k++) { if (lowerChar(head.charAt(k))) { ok = false; break; } }
    }
    if (!ok) { return { who: null, line: s }; }
    return { who: head, line: s.slice(i + 2).replace(/^\s+/, '') };
  }

  /* ---- film assembly ---- */
  function normSubs(v) {
    var out = [], i, e;
    if (!isArr(v)) { return out; }
    for (i = 0; i < v.length; i++) {
      e = v[i];
      if (isArr(e) && e.length >= 2 && typeof e[0] === 'number' && isFinite(e[0]) && e[1] != null) {
        out.push({ s: clamp(e[0], 0, 1), txt: e[1], e: (typeof e[2] === 'number' && isFinite(e[2])) ? clamp(e[2], 0, 1) : null });
      }
    }
    out.sort(function (a, b) { return a.s - b.s; });
    return out;
  }
  function autoMood(name, p) {
    var sm = p.skyMode;
    switch (name) {
      case 'title': case 'map': return 'sepia';
      case 'city': return (lvl(p.burn, 0, 3) >= 1 || sm === 'red') ? 'fire' : (on(p.snow) ? 'winter' : (sm === 'day' ? 'day' : (sm === 'dawn' ? 'dawn' : (sm === 'dusk' ? 'dawn' : 'noir'))));
      case 'conf': return p.mood === 'tense' ? 'noir' : 'sepia';
      case 'naval': return on(p.ice) ? 'winter' : (sm === 'day' ? 'day' : (sm === 'dawn' ? 'dawn' : ((sm === 'red' || sm === 'dusk' || p.burnIdx != null) ? 'fire' : 'noir')));
      case 'desert': return on(p.night) ? 'noir' : 'sepia';
      case 'winter': return 'winter';
      case 'air': return sm === 'night' ? 'noir' : (sm === 'dawn' ? 'dawn' : ((sm === 'red' || sm === 'dusk' || on(p.cityBelow) && sm === 'night') ? 'fire' : 'day'));
      case 'airborne': return sm === 'dawn' ? 'dawn' : (sm === 'day' ? 'day' : 'noir');
      case 'radio': return on(p.square) ? 'sepia' : 'noir';
      case 'march': return (p.mood === 'prisoners' || p.mood === 'grim') ? (on(p.snow) ? 'winter' : 'mono') : (on(p.snow) ? 'winter' : (p.mood === 'victory' ? 'day' : 'sepia'));
      case 'memorial': case 'flash': return 'mono';
      case 'landing': return on(p.night) ? 'noir' : (on(p.jungle) ? 'day' : 'dawn');
      case 'deck': return 'day';
      case 'train': return on(p.grim) ? 'mono' : (on(p.snow) ? 'winter' : (on(p.night) ? 'noir' : 'sepia'));
      case 'flagraise': return on(p.ruins) ? 'sepia' : 'day';
      case 'tanks': return on(p.snow) ? 'winter' : (on(p.night) ? 'noir' : (on(p.mud) ? 'mono' : 'sepia'));
      case 'barricade': return lvl(p.fires, 1, 3) > 0 ? 'fire' : 'noir';
      case 'factory': return on(p.sparks) || p.sparks == null ? 'fire' : 'sepia';
      case 'bridge': return on(p.night) ? 'noir' : (on(p.rain) ? 'mono' : 'sepia');
      case 'jungle': return on(p.night) ? 'noir' : 'day';
      case 'mountain': return on(p.snow) ? 'winter' : (on(p.night) ? 'noir' : 'sepia');
      case 'shelter': return 'noir';
      case 'ruins': return on(p.snow) ? 'winter' : (sm === 'dawn' ? 'dawn' : (sm === 'red' ? 'fire' : 'mono'));
      default: return 'noir';
    }
  }
  function build(key, film) {
    var raw = film.shots, shots = [], at = 0, i, s, name, d, p, look;
    for (i = 0; i < raw.length; i++) {
      s = raw[i];
      if (!s || typeof s !== 'object') { continue; }
      name = typeof s.s === 'string' ? s.s : '';
      p = (s.p && typeof s.p === 'object' && !isArr(s.p)) ? s.p : {};
      d = (typeof s.d === 'number' && isFinite(s.d) && s.d > 0) ? clamp(s.d, 0.6, 40) : 5;
      var real = SCENES.hasOwnProperty(name) ? name : 'noir';
      look = (typeof s.look === 'string' && MOODS[s.look]) ? s.look : null;
      shots.push({ name: real, src: name, at: at, d: d, p: real === name ? p : {}, sub: normSubs(s.sub), cap: s.cap || null,
        mood: look || autoMood(real, real === name ? p : {}), seed: strSeed(key + '#' + i + '#' + name) });
      at += d;
    }
    if (!shots.length) { return null; }
    var last = shots[shots.length - 1];
    if (!(last.name === 'title' && on(last.p.end))) {
      shots.push({ name: 'title', src: 'title', at: at, d: 3.6, p: { end: true }, sub: [], cap: null, mood: shots[0].mood, seed: strSeed(key + '#fin'), fin: true });
      at += 3.6;
    } else { last.fin = true; }
    return { shots: shots, dur: at };
  }
  function shotAt(t) {
    var sh = st.shots, i;
    for (i = sh.length - 1; i > 0; i--) { if (t >= sh[i].at) { return i; } }
    return 0;
  }

  /* ---- the rostrum camera (R4): seeded push-in, pull-out, pan or crane ---- */
  function mkCam(sh) {
    var r = rng(sh.seed ^ 0x51f15e), k = r(), gentle = sh.name === 'title' || sh.name === 'map' || sh.name === 'memorial';
    var c = { z0: 1.03, z1: 1.1, x0: 0, x1: 0, y0: 0, y1: 0, fx: 0.5 + (r() - 0.5) * 0.3, fy: 0.45 + (r() - 0.5) * 0.2 };
    if (gentle) { c.z0 = 1.004; c.z1 = 1.03 + r() * 0.012; }
    else if (sh.name === 'flash') { c.z0 = 1.02; c.z1 = 1.06; }
    else if (k < 0.42) { c.z0 = 1.02 + r() * 0.02; c.z1 = 1.1 + r() * 0.04; }
    else if (k < 0.56) { c.z0 = 1.12 + r() * 0.03; c.z1 = 1.04; }
    else if (k < 0.86) { c.z0 = c.z1 = 1.075; c.x0 = (r() > 0.5 ? 1 : -1) * 22; c.x1 = -c.x0; c.fx = 0.5; c.fy = 0.5; }
    else { c.z0 = c.z1 = 1.075; c.y0 = 11; c.y1 = -11; c.fx = 0.5; c.fy = 0.5; }
    return c;
  }
  function camAt(S, u) {
    var c = S.camSpec, k = u * u * (3 - 2 * u), z = lerp(c.z0, c.z1, k), fx = S.C.focus ? S.C.focus[0] : c.fx, fy = S.C.focus ? S.C.focus[1] : c.fy;
    var mx = (CW / 2) * (z - 1) * 0.9, my = (CH / 2) * (z - 1) * 0.9;
    S.cam.z = z;
    S.cam.x = clamp((fx * CW - CW / 2) * (z - 1) + lerp(c.x0, c.x1, k), -mx, mx);
    S.cam.y = clamp((fy * CH - CH / 2) * (z - 1) + lerp(c.y0, c.y1, k), -my, my);
  }

  /* ---- typewritten caption (SPEC 9.3 cap) on a pasted paper label ---- */
  function drawCap(sh, lt) {
    var s = T(sh.cap, st.lang);
    if (!s) { return; }
    var t0 = 0.35, n = Math.floor((lt - t0) * 21), hold = Math.max(2.9, Math.min(sh.d * 0.6, 5.5)), fade = clamp((lt - hold) / 0.6, 0, 1), i, x = 0, ch;
    if (lt < t0 || fade >= 1) { return; }
    var c = SX;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.font = fnt(15, 'bold', MONO);
    var w = c.measureText(s).width;
    c.save(); c.globalAlpha = 1 - fade; c.translate(52, 50); c.rotate(-0.007);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-10, -18, w + 26, 31);
    c.fillStyle = 'rgba(224,214,188,0.95)'; c.fillRect(-13, -21, w + 26, 31);
    c.strokeStyle = 'rgba(120,100,70,0.5)'; c.lineWidth = 0.6; c.strokeRect(-13, -21, w + 26, 31);
    n = clamp(n, 0, s.length);
    for (i = 0; i < n; i++) {
      ch = s.charAt(i);
      c.fillStyle = 'rgba(26,20,16,' + (0.72 + H(i * 7 + 3) * 0.26).toFixed(2) + ')';
      c.fillText(ch, x, (H(i * 13 + 1) - 0.5) * 1.1);
      x += c.measureText(ch).width;
    }
    if (n < s.length || (Math.floor(lt * 2.5) % 2 === 0)) { c.fillStyle = 'rgba(26,20,16,0.8)'; c.fillRect(x + 1, -11, 8, 14); }
    c.restore();
  }

  /* ---- post pipeline: the release print ---- */
  function patterns() {
    if (PATS) { return PATS; }
    var t = textures(), i; PATS = [];
    for (i = 0; i < t.grain.length; i++) { PATS.push(MX.createPattern(t.grain[i], 'repeat')); }
    return PATS;
  }
  function post(sh, lt, idx, now) {
    var m = MOODS[sh.mood] || MOODS.noir, sk = st.stock, fr = Math.floor(now / 41.6667), c = MX, tex = textures();
    var wx = (N1(fr * 0.13, 11) - 0.5) * 1.6 + (H(fr) - 0.5) * 0.45, wy = (N1(fr * 0.11, 12) - 0.5) * 2.1 + (H(fr + 7) - 0.5) * 0.45;
    if (idx > 0 && lt < 0.09 && !st.paused) { wy += lt < 0.045 ? -10 : 4; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#060504'; c.fillRect(0, 0, CW, CH);
    var useF = Q.lvl >= 2 && filterOK(c);
    if (useF) { c.filter = m.f; }
    c.drawImage(SC, wx, wy);
    if (useF) { c.filter = 'none'; }
    else {
      c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,' + m.sat + ')'; c.fillRect(0, 0, CW, CH);
      c.globalCompositeOperation = 'color'; c.fillStyle = rgba(m.tone, m.toneA); c.fillRect(0, 0, CW, CH);
    }
    c.globalCompositeOperation = 'multiply'; c.fillStyle = rgba(m.mul); c.fillRect(0, 0, CW, CH);
    c.globalCompositeOperation = 'screen'; c.fillStyle = rgba(shade(m.scr, sk.lift)); c.fillRect(0, 0, CW, CH);
    /* flicker */
    var fl = (N1(fr * 0.85, 21) - 0.5) * sk.flick * 2 + (H(fr * 3 + 1) - 0.5) * sk.flick;
    if (fl > 0) { c.fillStyle = 'rgba(255,248,230,' + fl.toFixed(3) + ')'; } else { c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,' + (-fl).toFixed(3) + ')'; }
    c.fillRect(0, 0, CW, CH);
    /* mottle and grain, overlay-composited around neutral grey */
    c.globalCompositeOperation = 'overlay';
    if (Q.lvl >= 1) {
      var mt = tex.mottle[(fr >> 3) % tex.mottle.length], mo = fr >> 2;
      c.globalAlpha = sk.mottle; c.drawImage(mt, -((H(mo) * 60) | 0), -((H(mo + 1) * 34) | 0), CW + 90, CH + 50);
    }
    var pat = patterns()[fr % 4];
    if (pat) {
      var ox = (H(fr * 5) * 192) | 0, oy = (H(fr * 5 + 1) * 192) | 0;
      c.globalAlpha = Q.lvl >= 1 ? sk.grain : sk.grain * 0.7; c.fillStyle = pat;
      c.translate(ox, oy); c.fillRect(-ox, -oy, CW, CH); c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    /* dust, hairs and a wandering hairline scratch */
    var nd = H(fr * 11) < 0.3 ? 1 : (H(fr * 11) < 0.38 ? 2 : 0), i, dx, dy, dk;
    for (i = 0; i < nd; i++) {
      dx = H(fr * 17 + i) * CW; dy = H(fr * 19 + i) * CH; dk = H(fr * 23 + i);
      c.fillStyle = dk < 0.72 ? 'rgba(10,8,6,0.75)' : 'rgba(236,230,214,0.6)';
      c.strokeStyle = c.fillStyle;
      if (H(fr * 29 + i) < 0.35) {
        c.lineWidth = 0.8; c.beginPath(); c.moveTo(dx, dy);
        c.bezierCurveTo(dx + 6, dy - 5, dx + 10, dy + 6, dx + 4 + H(fr + i) * 14, dy + 9); c.stroke();
      } else { c.beginPath(); c.ellipse(dx, dy, 0.8 + dk * 1.8, 0.6 + dk * 1.3, dk * 3, 0, TAU); c.fill(); }
    }
    var win = Math.floor(now / 1900);
    if (H(win * 3 + 5) < 0.38) {
      var hx = 60 + H(win * 7) * (CW - 120) + Math.sin(now / 700) * 3;
      c.strokeStyle = 'rgba(232,228,214,0.16)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(hx, 0); c.lineTo(hx + 2, CH * 0.5); c.lineTo(hx - 1, CH); c.stroke();
    }
    /* splice flash on the cut */
    if (idx > 0 && lt < 0.06) {
      c.fillStyle = 'rgba(255,250,236,' + (0.4 * (1 - lt / 0.06)).toFixed(3) + ')'; c.fillRect(0, 0, CW, CH);
      c.fillStyle = 'rgba(240,236,220,0.5)'; c.fillRect(0, CH * 0.5 + (H(idx) - 0.5) * 200, CW, 1.2);
    }
    /* changeover cue dots near the end of the reel */
    var tl = st.dur - st.t;
    if ((tl < 7.6 && tl > 7.43) || (tl < 1.35 && tl > 1.18)) {
      c.strokeStyle = 'rgba(236,232,220,0.55)'; c.lineWidth = 2; c.beginPath(); c.arc(CW - 74, 58, 9, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(236,232,220,0.2)'; c.fill();
    }
    c.drawImage(tex.gate, 0, 0);
    /* iris in at the head of the reel, iris out on the end card */
    var r = -1;
    if (st.t < 1.2) { r = lerp(0, 600, sstep(0, 1.2, st.t)); }
    else if (sh.fin) { r = lerp(600, 150, sstep(sh.d - 1.7, sh.d - 0.15, lt)); }
    if (r >= 0 && r < 590) {
      c.fillStyle = '#050403'; c.beginPath(); c.rect(0, 0, CW, CH); c.arc(CW / 2, CH / 2 + 8, Math.max(0.1, r), 0, TAU, true); c.fill('evenodd');
      var ig = c.createRadialGradient(CW / 2, CH / 2 + 8, Math.max(0, r - 28), CW / 2, CH / 2 + 8, r + 1);
      ig.addColorStop(0, 'rgba(5,4,3,0)'); ig.addColorStop(1, 'rgba(5,4,3,0.9)');
      c.fillStyle = ig; c.beginPath(); c.arc(CW / 2, CH / 2 + 8, r + 1, 0, TAU); c.fill();
    }
    if (st.paused) {
      c.fillStyle = 'rgba(236,228,206,0.8)'; c.fillRect(CW - 70, 34, 8, 24); c.fillRect(CW - 56, 34, 8, 24);
    }
  }

  /* ---- one frame ---- */
  function unwind(c) {
    var k;
    for (k = 0; k < 32; k++) { c.restore(); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.shadowBlur = 0; c.shadowColor = 'rgba(0,0,0,0)'; c.lineWidth = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    if (FILTER_OK) { c.filter = 'none'; }
  }
  function enter(i) {
    var sh = st.shots[i];
    st.cur = i;
    st.S = { W: CW, H: CH, p: sh.p, lang: st.lang, seed: sh.seed, d: sh.d, name: sh.name, key: st.key, fin: !!sh.fin,
      cam: { z: 1, x: 0, y: 0 }, camSpec: mkCam(sh), C: {}, q: Q, t: 0, tc: 0, u: 0, uc: 0, f: 0, idx: i };
  }
  function warn(e) {
    try { if (WIN.console && console.warn) { console.warn('CINEMA:', e && e.message ? e.message : e); } } catch (x) { /* ignore */ }
  }
  function frame(now) {
    var i = shotAt(st.t), sh = st.shots[i], lt = clamp(st.t - sh.at, 0, sh.d), S;
    if (st.cur !== i || !st.S) { enter(i); }
    S = st.S;
    S.tc = lt; S.f = Math.floor(lt * 12); S.t = S.f / 12; S.u = clamp(S.t / sh.d, 0, 1); S.uc = clamp(lt / sh.d, 0, 1);
    camAt(S, S.uc);
    unwind(SX);
    SX.fillStyle = '#0b0908'; SX.fillRect(0, 0, CW, CH);
    try { SCENES[sh.bad ? 'noir' : sh.name](SX, S); }
    catch (e) {
      warn(e); unwind(SX);
      if (!sh.bad) { sh.bad = 1; try { S.C = {}; SCENES.noir(SX, S); } catch (e2) { unwind(SX); SX.fillStyle = '#0b0908'; SX.fillRect(0, 0, CW, CH); } }
      else { SX.fillStyle = '#0b0908'; SX.fillRect(0, 0, CW, CH); }
    }
    unwind(SX);
    try { drawCap(sh, lt); } catch (e3) { unwind(SX); }
    try { post(sh, lt, i, now); } catch (e4) { warn(e4); unwind(MX); MX.drawImage(SC, 0, 0); }
    subs(sh, lt / sh.d);
    UI.pi.style.width = (st.dur > 0 ? clamp(st.t / st.dur, 0, 1) * 100 : 0).toFixed(2) + '%';
  }
  function subs(sh, u) {
    var L = sh.sub, i, cur = null, end;
    for (i = L.length - 1; i >= 0; i--) {
      if (u >= L[i].s) {
        end = i + 1 < L.length ? L[i + 1].s : 1.0001;
        if (L[i].e != null && L[i].e > L[i].s) { end = Math.min(end, L[i].e); }
        if (u < end) { cur = L[i]; }
        break;
      }
    }
    var txt = cur ? T(cur.txt, st.lang) : '';
    if (txt === st.subTxt) { return; }
    st.subTxt = txt;
    var box = UI.subs;
    while (box.firstChild) { box.removeChild(box.firstChild); }
    if (!txt) { return; }
    var sp = split(txt), a, b;
    if (sp.who) { a = DOC.createElement('span'); a.className = 'cinema-who'; a.textContent = sp.who; box.appendChild(a); }
    b = DOC.createElement('span'); b.className = 'cinema-line'; b.textContent = sp.who ? sp.line : txt; box.appendChild(b);
  }
  function now() { return (WIN.performance && performance.now) ? performance.now() : Date.now(); }
  function govern(ms) {
    Q.n++; Q.ema = Q.n < 5 ? ms : Q.ema * 0.94 + ms * 0.06;
    if (Q.n > 90 && Q.ema > 26 && Q.lvl > 0) { Q.lvl--; Q.n = 0; }
  }
  function loop(ts) {
    if (!st) { return; }
    st.raf = WIN.requestAnimationFrame(loop);
    try {
      var tnow = typeof ts === 'number' ? ts : now(), dt = st.last ? (tnow - st.last) / 1000 : 0;
      st.last = tnow; dt = clamp(dt, 0, 0.1);
      if (!st.paused && !st.done) {
        st.t += dt * st.rate;
        if (st.t >= st.dur) { st.t = st.dur; finish(); }
      }
      var t0 = now(); frame(tnow); govern(now() - t0);
    } catch (e) { warn(e); }
  }
  function finish() {
    st.done = true;
    if (UI) { UI.rp.removeAttribute('hidden'); }
  }
  function render() { if (st) { try { frame(now()); } catch (e) { warn(e); } } }

  /* ---- overlay DOM (SPEC 9.2); fallback styles have zero specificity ---- */
  function injectCSS() {
    if (DOC.getElementById('cinema-engine-css')) { return; }
    var s = DOC.createElement('style'); s.id = 'cinema-engine-css';
    s.appendChild(DOC.createTextNode([
      '.cinema-overlay[hidden],.cinema-replay[hidden]{display:none!important}',
      ':where(.cinema-overlay){position:fixed;left:0;top:0;right:0;bottom:0;z-index:9999;background:rgba(6,5,4,.95);display:flex;align-items:center;justify-content:center}',
      ':where(.cinema-frame){width:96vw;max-width:calc(86vh * 16 / 9)}',
      ':where(.cinema-bar){display:flex;align-items:center;gap:1em;color:#d8cfb6;font:13px/1.4 Georgia,serif;padding:.35em 0}',
      ':where(.cinema-title){flex:1;letter-spacing:.14em;text-transform:uppercase}',
      ':where(.cinema-hint){opacity:.7;font:12px "Courier New",monospace}',
      ':where(.cinema-close){background:none;border:1px solid #6b604c;color:#e8dfc8;cursor:pointer;font-size:14px;padding:.1em .55em}',
      ':where(.cinema-stage){position:relative;background:#000;line-height:0}',
      ':where(.cinema-stage canvas){display:block;width:100%;height:auto;cursor:pointer}',
      ':where(.cinema-subs){position:absolute;left:7%;right:7%;bottom:7%;text-align:center;pointer-events:none;line-height:1.35;color:#f2ebd8;text-shadow:0 1px 2px #000,0 0 10px #000}',
      ':where(.cinema-who){display:block;font:600 14px Georgia,serif;letter-spacing:.12em;font-variant:small-caps;color:#c8a55c}',
      ':where(.cinema-line){display:block;font:italic 20px Georgia,serif}',
      ':where(.cinema-replay){position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:16px Georgia,serif;background:rgba(20,16,12,.85);color:#eadfc2;border:1px solid #8a6d2f;padding:.5em 1.1em;cursor:pointer;line-height:1.2}',
      ':where(.cinema-progress){height:3px;background:#2a241c}',
      ':where(.cinema-progress > i){display:block;height:100%;width:100%;background:#8a6d2f}'
    ].join('\n')));
    var head = DOC.head || DOC.getElementsByTagName('head')[0] || DOC.documentElement;
    if (head.firstChild) { head.insertBefore(s, head.firstChild); } else { head.appendChild(s); }
  }
  function el(tag, cls) { var e = DOC.createElement(tag); if (cls) { e.className = cls; } return e; }
  function ui() {
    if (UI && UI.ov.parentNode) { return UI; }
    injectCSS();
    var ov = el('div', 'cinema-overlay'), fr = el('div', 'cinema-frame'), bar = el('div', 'cinema-bar');
    var ti = el('span', 'cinema-title'), hi = el('span', 'cinema-hint'), cl = el('button', 'cinema-close');
    var stage = el('div', 'cinema-stage'), cv = el('canvas'), sb = el('div', 'cinema-subs'), rp = el('button', 'cinema-replay');
    var pr = el('div', 'cinema-progress'), pi = el('i');
    ov.setAttribute('hidden', ''); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    cl.type = 'button'; cl.textContent = '✕'; rp.type = 'button'; rp.setAttribute('hidden', '');
    cv.width = CW; cv.height = CH; cv.setAttribute('tabindex', '0');
    sb.setAttribute('aria-live', 'polite');
    bar.appendChild(ti); bar.appendChild(hi); bar.appendChild(cl);
    stage.appendChild(cv); stage.appendChild(sb); stage.appendChild(rp);
    pr.appendChild(pi);
    fr.appendChild(bar); fr.appendChild(stage); fr.appendChild(pr);
    ov.appendChild(fr);
    (DOC.body || DOC.documentElement).appendChild(ov);
    cl.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    rp.addEventListener('click', function (e) { e.stopPropagation(); replay(); });
    stage.addEventListener('click', function (e) { if (e.target === rp) { return; } toggle(); });
    MX = cv.getContext('2d');
    SC = mk(CW, CH); SX = SC.getContext('2d');
    PATS = null;
    UI = { ov: ov, ti: ti, hi: hi, cl: cl, cv: cv, subs: sb, rp: rp, pi: pi, stage: stage };
    return UI;
  }
  function onKey(e) {
    if (!st) { return; }
    var k = e.key || '', code = e.keyCode || 0, tg = e.target && e.target.tagName;
    if (k === 'Escape' || k === 'Esc' || code === 27) { e.preventDefault(); close(); }
    else if (k === ' ' || k === 'Spacebar' || code === 32) {
      if (tg === 'BUTTON' || tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') { return; }
      e.preventDefault(); toggle();
    }
    else if (k === 'ArrowRight' || code === 39) { e.preventDefault(); seek(st.t + 5); }
    else if (k === 'ArrowLeft' || code === 37) { e.preventDefault(); seek(st.t - 5); }
  }
  function toggle() {
    if (!st) { return; }
    if (st.done) { replay(); return; }
    st.paused = !st.paused; render();
  }
  function replay() {
    if (!st) { return; }
    st.t = 0; st.done = false; st.paused = false; st.cur = -1; st.subTxt = null;
    UI.rp.setAttribute('hidden', ''); render();
    try { UI.cv.focus(); } catch (e) { /* ignore */ }
  }
  function stop() {
    if (st && st.raf) { WIN.cancelAnimationFrame(st.raf); }
    st = null;
  }
  function play(key, opts) {
    try {
      opts = opts || {};
      var films = WIN.WW2FILMS, film = films && Object.prototype.hasOwnProperty.call(films, key) ? films[key] : null;
      if (!film || typeof film !== 'object' || !isArr(film.shots) || !film.shots.length) { return false; }
      var b = build(String(key), film);
      if (!b) { return false; }
      ui(); textures();
      stop();
      var lang = opts.lang === 'tr' ? 'tr' : 'en', rate = (typeof opts.rate === 'number' && opts.rate > 0) ? clamp(opts.rate, 0.05, 64) : 1;
      st = { key: String(key), lang: lang, rate: rate, t: 0, dur: b.dur, done: false, paused: false, shots: b.shots, cur: -1, S: null,
        last: 0, raf: 0, subTxt: null, stock: STOCKS[strSeed(String(key)) % STOCKS.length] };
      UI.ti.textContent = (typeof opts.title === 'string' && opts.title) ? opts.title : (T(WORDS.film, lang) + ' ' + key);
      UI.hi.textContent = T(HINT, lang);
      UI.cl.setAttribute('aria-label', T(WORDS.close, lang)); UI.cl.setAttribute('title', T(WORDS.close, lang));
      UI.rp.textContent = T(WORDS.replay, lang); UI.rp.setAttribute('hidden', '');
      UI.ov.setAttribute('aria-label', UI.ti.textContent);
      while (UI.subs.firstChild) { UI.subs.removeChild(UI.subs.firstChild); }
      UI.pi.style.width = '0%';
      UI.ov.removeAttribute('hidden');
      DOC.documentElement.className = (' ' + DOC.documentElement.className + ' ').replace(/ cinema-lock /g, ' ').replace(/^\s+|\s+$/g, '') + ' cinema-lock';
      DOC.removeEventListener('keydown', onKey, true);
      DOC.addEventListener('keydown', onKey, true);
      try { UI.cv.focus(); } catch (e) { /* ignore */ }
      render();
      st.raf = WIN.requestAnimationFrame(loop);
      return true;
    } catch (err) { warn(err); return false; }
  }
  function close() {
    stop();
    DOC.removeEventListener('keydown', onKey, true);
    if (UI) {
      UI.ov.setAttribute('hidden', ''); UI.rp.setAttribute('hidden', '');
      while (UI.subs.firstChild) { UI.subs.removeChild(UI.subs.firstChild); }
    }
    var cn = (' ' + DOC.documentElement.className + ' ').replace(/ cinema-lock /g, ' ').replace(/^\s+|\s+$/g, '');
    if (cn !== DOC.documentElement.className) { DOC.documentElement.className = cn; }
  }
  function seek(sec) {
    if (!st) { return; }
    var t = typeof sec === 'number' && isFinite(sec) ? sec : 0;
    st.t = clamp(t, 0, st.dur);
    if (st.t >= st.dur) { finish(); } else { st.done = false; if (UI) { UI.rp.setAttribute('hidden', ''); } }
    render();
  }

  WIN.CINEMA = {
    version: VERSION,
    scenes: SCENES,
    play: play,
    close: close,
    seek: seek,
    pause: function () { if (st && !st.done) { st.paused = true; render(); } },
    resume: function () { if (st && !st.done) { st.paused = false; } },
    _state: function () {
      if (!st) { return null; }
      var out = [], i, s;
      for (i = 0; i < st.shots.length; i++) { s = st.shots[i]; out.push({ name: s.name, src: s.src, at: s.at, d: s.d, mood: s.mood, fin: !!s.fin }); }
      return { t: st.t, dur: st.dur, done: st.done, paused: st.paused, key: st.key, lang: st.lang, shot: st.cur, quality: Q.lvl, shots: out };
    },
    _split: split
  };
})();
