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
    var segs = String(s).split(' \u00b7 '), lines = [], cur = '', i, t;
    if (segs.length > 1) {
      for (i = 0; i < segs.length; i++) { t = cur ? cur + ' \u00b7 ' + segs[i] : segs[i]; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = segs[i]; } else { cur = t; } }
      if (cur) { lines.push(cur); }
      var okAll = true; for (i = 0; i < lines.length; i++) { if (c.measureText(lines[i]).width > maxW) { okAll = false; } }
      if (okAll) { return lines; }
      lines = []; cur = '';
    }
    var words = String(s).split(/\s+/);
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
    var x0 = Math.max(x - r, -80), y0 = Math.max(y - r, -80), x1 = Math.min(x + r, CW + 80), y1 = Math.min(y + r, CH + 80);
    if (x1 > x0 && y1 > y0) { c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0); }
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
      g.restore();
      g.save(); path(P, 1, 0); g.clip(); g.beginPath(); g.rect(0, 0, w, base); g.clip();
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
    var n = Math.max(2, Math.round(w / (Q.lvl >= 2 ? 10 : 15))), i, L, bx, ph, th, tw, sw, ly, ls;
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
    var seed = o.seed || 7, lean = o.lean || 0, a = o.a == null ? 0.85 : o.a, n = clamp(Math.max(o.n || 14, Math.ceil((h + Math.abs(lean) * 0.5) / Math.max(4, w * 0.55))), 6, Q.lvl >= 2 ? 32 : 22), lobes = Q.lvl >= 2 ? 3 : 2;
    var col = o.col || [40, 36, 34], lit = o.lit || shade(col, 1.6), base = o.base || col, i, j, k, pr, px, py, P = [];
    var lx = o.lx == null ? 0 : o.lx, ly = o.ly == null ? -1 : o.ly, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (i = 0; i < n; i++) {
      k = fract(i / n + S.t * (o.rate || 0.045) + H(seed) * 0.3);
      pr = w * (0.36 + k * 1.2) * (0.8 + 0.4 * H(seed + i * 13));
      px = x + lean * k * k + (N1(i * 0.9 + seed * 0.1 + S.t * 0.05, seed) - 0.5) * w * (0.5 + k * 1.6);
      py = y - k * h;
      for (j = 0; j < lobes; j++) {
        var an = H(seed + i * 7 + j) * TAU, d = pr * 0.5 * H(seed + i * 5 + j), rr = pr * (0.52 + 0.35 * H(seed + i * 3 + j)) * (lobes < 3 ? 1.12 : 1);
        var qx = px + Math.cos(an) * d * (1 + k), qy = py + Math.sin(an) * d * 0.7;
        P.push(qx, qy, rr);
        if (qx - rr * 1.2 < x0) { x0 = qx - rr * 1.2; } if (qx + rr * 1.2 > x1) { x1 = qx + rr * 1.2; }
        if (qy - rr * 1.2 < y0) { y0 = qy - rr * 1.2; } if (qy + rr * 1.2 > y1) { y1 = qy + rr * 1.2; }
      }
    }
    var bw = Math.min(CW * 2, Math.ceil(x1 - x0) + 4), bh = Math.min(CH * 2, Math.ceil(y1 - y0) + 4);
    if (bw < 2 || bh < 2) { return; }
    if (!FXB) { FXB = mk(CW, CH); }
    var g = FXB.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, bw / 2 + 2, bh / 2 + 2);
    g.setTransform(0.5, 0, 0, 0.5, (2 - x0) * 0.5, (2 - y0) * 0.5);
    function pass(style, kr, ox, oy) {
      g.fillStyle = style; g.beginPath();
      for (var q = 0; q < P.length; q += 3) { var r2 = P[q + 2] * kr; g.moveTo(P[q] + ox * r2 + r2, P[q + 1] + oy * r2); g.arc(P[q] + ox * r2, P[q + 1] + oy * r2, r2, 0, TAU); }
      g.fill();
    }
    if (Q.lvl >= 2) { pass(rgba(col, 0.4), 1.16, 0, 0); }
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
    c.drawImage(FXB, 0, 0, bw / 2, bh / 2, x0 - 2, y0 - 2, bw, bh);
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
    c.save(); c.translate(x, y - s * (0.3 + k * 0.9)); c.scale(1.35, 0.8);
    mass(c, 0, 0, s * (0.55 + k * 1.0), 16, seed, [34, 30, 28], 0.85 * (1 - k), lit || [120, 70, 40], 0, 1, 0.4 * (1 - k));
    c.restore();
    c.fillStyle = rgba([60, 54, 48], 0.5 * (1 - k)); c.beginPath(); c.ellipse(x, y - 2, s * (0.8 + k * 1.6), s * 0.18, 0, 0, TAU); c.fill();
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
    var th = child ? 0.05 : (woman ? 0.034 : 0.05), cf = child ? 0.04 : (woman ? 0.026 : 0.039), sit = !!sp.sit;
    if (sit) {
      for (i = 0; i < 2; i++) {
        var ko = i ? 0.02 : -0.02;
        limb2(c, 0, -0.29, 0.25 + ko, -0.3, 0.25 + ko + (i ? 0.03 : -0.02), 0, th, cf * 1.05, cf); F();
        c.moveTo(0.22 + ko, -0.08); c.lineTo(0.32 + ko, -0.03); c.lineTo(0.33 + ko, 0.004); c.lineTo(0.2 + ko, 0.004); c.closePath(); F();
      }
      c.translate(0, 0.19); amp = 0; sw = 0;
    }
    for (i = 0; !sit && i < 2; i++) {
      s = i ? 1 : -1; a = sw * amp * s; bend = ph >= 0 ? Math.max(0, cw * s) * 0.7 : 0;
      kx = Math.sin(a) * 0.245; ky = hipY + Math.cos(a) * 0.245;
      fx = kx + Math.sin(a - bend) * 0.235; fy = ky + Math.cos(a - bend) * 0.235;
      limb2(c, 0, hipY, kx, ky, fx, fy, th, cf * 1.05, cf); F();
      c.moveTo(fx - 0.04, fy - (soldier ? 0.1 : 0.04)); c.lineTo(fx + 0.03, fy - (soldier ? 0.1 : 0.05));
      c.quadraticCurveTo(fx + 0.085, fy - 0.03, fx + 0.085, fy + 0.004); c.lineTo(fx - 0.045, fy + 0.004); c.closePath(); F();
    }
    /* body: back, coat skirt, belly, chest - in profile */
    var hem = sit ? -0.48 : (coat ? (woman ? -0.3 : (child ? -0.34 : -0.22)) : -0.45), fl = sit ? 0.1 : (coat ? (woman ? 0.14 : (child ? 0.12 : 0.15)) : 0.095), sx = sw * 0.03;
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
    c.moveTo(hx + hr * 0.9, hy - hr * 0.02); c.lineTo(hx + hr * 1.2, hy + hr * 0.34); c.lineTo(hx + hr * 0.95, hy + hr * 0.44);
    c.lineTo(hx + hr * 0.88, hy + hr * 0.8); c.quadraticCurveTo(hx + hr * 0.55, hy + hr * 1.08, hx - hr * 0.1, hy + hr * 0.92); c.lineTo(hx + hr * 0.3, hy); c.closePath(); F();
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
    } else if (arm === 'rivet') {
      limb2(c, shx, shy, shx + 0.1, shy + 0.12, shx + 0.26, shy + 0.08, aw, aw * 0.85, aw * 0.75); F();
      limb2(c, shx - 0.02, shy + 0.02, shx + 0.12, shy + 0.16, shx + 0.27, shy + 0.12, aw, aw * 0.85, aw * 0.75); F();
      c.rect(shx + 0.24, shy + 0.06, 0.14, 0.07); F(); c.rect(shx + 0.37, shy + 0.08, 0.05, 0.03); F();
    } else if (arm === 'hold') {
      limb2(c, shx, shy, shx + 0.05, shy + 0.17, shx + 0.2, shy + 0.07, aw, aw * 0.85, aw * 0.72); F();
      c.save(); c.translate(shx + 0.2, shy + 0.07); c.rotate(-0.5); c.fillStyle = 'rgba(214,204,178,0.95)'; c.fillRect(-0.02, -0.12, 0.1, 0.14); c.restore(); c.beginPath();
      c.arc(shx + 0.2, shy + 0.07, aw * 0.75, 0, TAU); F();
    } else if (arm === 'up') {
      limb2(c, shx, shy, shx + 0.08, shy - 0.14, shx + 0.12, shy - 0.29, aw, aw * 0.85, aw * 0.75); F();
      limb2(c, shx - 0.02, shy, shx + 0.04, shy - 0.14, shx + 0.1, shy - 0.28, aw, aw * 0.85, aw * 0.75); F();
      c.rect(shx + 0.08, shy - 0.42, 0.055, 0.15); F();
    } else if (arm === 'down2') {
      limb2(c, shx, shy, shx + 0.12, shy + 0.12, shx + 0.2, shy + 0.26, aw, aw * 0.85, aw * 0.75); F();
      limb2(c, shx - 0.02, shy + 0.02, shx + 0.08, shy + 0.16, shx + 0.17, shy + 0.27, aw, aw * 0.85, aw * 0.75); F();
      c.rect(shx + 0.16, shy + 0.25, 0.055, 0.13); F();
    } else if (arm === 'lap') {
      limb2(c, shx, shy, shx + 0.03, shy + 0.19, shx + 0.2, shy + 0.24, aw, aw * 0.85, aw * 0.75); F();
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
        var ex = x + sd * hh * 0.34, ey = yy - hh * 0.72 + up * 0.5, hx2 = x + sd * hh * (0.38 + H(seed + i * 37) * 0.12), hy2 = yy - hh * 1.06 + up;
        c.moveTo(x + sd * hh * 0.2, yy - hh * 0.46); c.lineTo(ex + sd * hh * 0.035, ey); c.lineTo(hx2 + sd * hh * 0.03, hy2); c.lineTo(hx2 - sd * hh * 0.03, hy2); c.lineTo(ex - sd * hh * 0.035, ey); c.lineTo(x + sd * hh * 0.12, yy - hh * 0.5); c.closePath(); c.fill();
        c.beginPath(); c.arc(hx2, hy2 - hh * 0.02, hh * 0.04, 0, TAU); c.fill();
        if (H(seed + i * 31) > 0.62) { c.beginPath(); headgear(c, 'fedora', hx2, hy2 - hh * 0.07, hr * 0.85); c.fill(); }
      }
    }
  }
  /* a seated or standing figure at a table, seen frontally (conference) */
  function sitter(c, x, y, h, sp, col, rimc, lx) {
    var hr = h * 0.125, hy = y - h * 0.8, sw = h * (sp.cape ? 0.72 : 0.54), uni = sp.hg === 'cap';
    function draw(cc) {
      c.fillStyle = rgba(cc);
      c.beginPath(); c.moveTo(x - sw / 2, y + 6); c.lineTo(x - sw / 2 + h * 0.02, y - h * 0.38);
      c.quadraticCurveTo(x - sw / 2 + h * 0.03, y - h * 0.54, x - h * 0.13, y - h * 0.575); c.lineTo(x + h * 0.13, y - h * 0.575);
      c.quadraticCurveTo(x + sw / 2 - h * 0.03, y - h * 0.54, x + sw / 2 - h * 0.02, y - h * 0.38); c.lineTo(x + sw / 2, y + 6); c.closePath(); c.fill();
      c.beginPath(); c.rect(x - h * 0.052, hy + hr * 0.6, h * 0.104, h * 0.17); c.fill();
      c.beginPath(); c.ellipse(x, hy, hr * 0.86, hr, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(x - hr * 0.86, hy + hr * 0.1, hr * 0.16, hr * 0.26, 0, 0, TAU); c.ellipse(x + hr * 0.86, hy + hr * 0.1, hr * 0.16, hr * 0.26, 0, 0, TAU); c.fill();
      if (sp.hg) { c.beginPath(); headgear(c, sp.hg, x, hy, hr * 0.95); c.fill(); }
      if (uni) { c.beginPath(); c.rect(x - sw / 2 + h * 0.01, y - h * 0.46, h * 0.09, h * 0.025); c.rect(x + sw / 2 - h * 0.1, y - h * 0.46, h * 0.09, h * 0.025); c.fill(); }
      c.beginPath();
      c.moveTo(x - sw * 0.46, y - h * 0.16); c.quadraticCurveTo(x - sw * 0.3, y - h * 0.02, x - h * 0.04, y - h * 0.035); c.lineTo(x - h * 0.03, y + 2); c.lineTo(x - sw * 0.5, y + 2); c.closePath();
      c.moveTo(x + sw * 0.46, y - h * 0.16); c.quadraticCurveTo(x + sw * 0.3, y - h * 0.02, x + h * 0.04, y - h * 0.035); c.lineTo(x + h * 0.03, y + 2); c.lineTo(x + sw * 0.5, y + 2); c.closePath();
      c.fill();
    }
    if (rimc) { c.save(); c.translate(lx || 1.4, -0.8); draw(rimc); c.restore(); }
    draw(sp.col || col);
    var light = rimc || [150, 140, 120];
    if (!uni && !sp.cape && !sp.back) {
      c.fillStyle = rgba(mixc(light, [230, 225, 210], 0.5), 0.75); c.beginPath(); c.moveTo(x - h * 0.07, y - h * 0.575); c.lineTo(x + h * 0.07, y - h * 0.575); c.lineTo(x, y - h * 0.3); c.closePath(); c.fill();
      c.fillStyle = rgba(col); c.beginPath(); c.moveTo(x - h * 0.018, y - h * 0.565); c.lineTo(x + h * 0.018, y - h * 0.565); c.lineTo(x + h * 0.012, y - h * 0.34); c.lineTo(x, y - h * 0.31); c.lineTo(x - h * 0.012, y - h * 0.34); c.closePath(); c.fill();
    }
    if (!sp.back) { c.fillStyle = rgba(mixc(light, [230, 220, 200], 0.4), 0.8); }
    c.beginPath(); if (!sp.back) c.ellipse(x - h * 0.045, y - h * 0.035, h * 0.035, h * 0.022, 0, 0, TAU); if (!sp.back) { c.ellipse(x + h * 0.045, y - h * 0.035, h * 0.035, h * 0.022, 0, 0, TAU); c.fill(); }
    if (sp.bald && rimc) { c.fillStyle = rgba(rimc, 0.5); c.beginPath(); c.ellipse(x + (lx || 1) * h * 0.03, hy - hr * 0.55, h * 0.045, h * 0.028, 0, 0, TAU); c.fill(); }
    if (sp.specs) { c.fillStyle = 'rgba(255,240,210,0.7)'; c.fillRect(x - hr * 0.5, hy - hr * 0.05, hr * 0.28, hr * 0.12); c.fillRect(x + hr * 0.22, hy - hr * 0.05, hr * 0.28, hr * 0.12); }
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
    glider: { f: [0.5, 0.0, 0.48, -0.06, 0.4, -0.085, 0.3, -0.09, -0.3, -0.07, -0.36, -0.07, -0.4, -0.2, -0.47, -0.21, -0.5, -0.05, -0.4, 0.03, 0.3, 0.07, 0.46, 0.04],
      wing: [-0.08, -0.1, 0.24, -0.11, 0.26, -0.095, -0.06, -0.085], tail: [-0.36, -0.04, -0.52, -0.04], prop: 0, win: 1 },
    ju52: { f: [0.5, 0.06, 0.5, -0.06, 0.5, -0.06, 0.45, -0.075, 0.33, -0.085, 0.29, -0.125, 0.2, -0.13, -0.3, -0.1, -0.38, -0.1, -0.43, -0.24, -0.5, -0.24, -0.52, -0.03, -0.3, 0.03, 0.0, 0.065, 0.35, 0.065, 0.5, 0.06],
      wing: [-0.06, 0.06, 0.3, 0.05, 0.32, 0.068, 0.0, 0.078], tail: [-0.38, -0.03, -0.52, -0.03], eng: [[0.1, 0.34, 0.1, 0.07]], prop: 0.16, corr: 1, gear: 1 }
  };
  var PKIND = { glider: 'glider', bomber: 'he111', fighter: 'spitfire', lancaster: 'lancaster', b17: 'b17', b29: 'b29', stuka: 'stuka', zero: 'zero', biplane: 'biplane', spitfire: 'spitfire', bf109: 'bf109', he111: 'he111', c47: 'c47', ju52: 'ju52' };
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
    for (i = 0; P.prop && i < ps.length; i++) {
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
    glider: { span: 1.33, root: 0.18, tip: 0.08, wx: 0.12, eng: [], tailS: 0.4, fw: 0.09 },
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
    c.fillStyle = rgba(col); c.fillRect(x - h * 0.012, y - h, h * 0.024, h);
    c.fillStyle = rgba(bark, 0.9);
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
    c.moveTo(bx - dir * 4, y - L * 0.02); c.quadraticCurveTo(bx - dir * 14, y - L * 0.16 - H2(seed + 1, S.f) * 5, bx - dir * 30, y - L * 0.05);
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
  function smokeTrail(c, S, pts, w0, w1, col, lit, a, seed) {
    var n = pts.length / 2, i, j, P = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (i = 0; i < n - 1; i++) {
      for (j = 0; j < 3; j++) {
        var k = (i + j / 3) / (n - 1), px = lerp(pts[i * 2], pts[i * 2 + 2], j / 3), py = lerp(pts[i * 2 + 1], pts[i * 2 + 3], j / 3);
        var r = lerp(w0, w1, k) * (0.75 + 0.5 * H(seed + i * 3 + j)), an = H(seed + i * 7 + j) * TAU;
        px += Math.cos(an) * r * 0.3; py += Math.sin(an) * r * 0.3;
        P.push(px, py, r);
        x0 = Math.min(x0, px - r); y0 = Math.min(y0, py - r); x1 = Math.max(x1, px + r); y1 = Math.max(y1, py + r);
      }
    }
    var bw = Math.min(CW, Math.ceil(x1 - x0) + 4), bh = Math.min(CH, Math.ceil(y1 - y0) + 4);
    if (bw < 2 || bh < 2) { return; }
    if (!FXB) { FXB = mk(CW, CH); }
    var g = FXB.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, bw, bh);
    g.translate(2 - x0, 2 - y0);
    g.fillStyle = rgba(col); g.beginPath();
    for (i = 0; i < P.length; i += 3) { g.moveTo(P[i] + P[i + 2], P[i + 1]); g.arc(P[i], P[i + 1], P[i + 2], 0, TAU); }
    g.fill();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(lit, 0.5); g.beginPath();
    for (i = 0; i < Math.min(P.length, 18); i += 3) { g.moveTo(P[i] + P[i + 2] * 0.7, P[i + 1] + P[i + 2] * 0.2); g.arc(P[i], P[i + 1] + P[i + 2] * 0.2, P[i + 2] * 0.7, 0, TAU); }
    g.fill();
    g.globalCompositeOperation = 'destination-in';
    var gf = g.createLinearGradient(pts[0], pts[1], pts[pts.length - 2], pts[pts.length - 1]);
    gf.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gf.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gf; g.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
    g.globalCompositeOperation = 'source-over';
    c.drawImage(FXB, 0, 0, bw, bh, x0 - 2, y0 - 2, bw, bh);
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
      var tp = [], q;
      for (q = 0; q <= 16; q++) { var fq = Math.max(0, fp - q * 0.035); tp.push(lerp(620, 820, fq) + Math.sin(q * 0.9 + S.t) * q * 0.8, lerp(110, 470, fq * fq) - q * 3); }
      smokeTrail(c, S, tp, 8, 34, [30, 28, 28], [160, 80, 36], 0.85, S.seed + 911);
      planeSide(c, S, px, py, isB ? 150 : 120, fk3, 1, rot, { col: col, rim: [230, 130, 60] });
      flames(c, S, px - 4, py + 6, 26, 30, S.seed + 5, 0.95);
    }
    plane(c, S, 1.4);
    drawClouds(c, S, S.C.cl2, below ? 360 : 330, 22, below ? 0.45 : 0.35, 1.3);
  });
  /* ---- shared light table: rim light and key colour per sky (R6) ---- */
  function lightOf(mode) {
    return mode === 'day' ? [236, 234, 226] : (mode === 'dawn' ? [238, 196, 150] : (mode === 'dusk' ? [230, 148, 92] : (mode === 'red' ? [240, 120, 60] : [150, 160, 192])));
  }

  /* ---- naval: the war at sea ---- */
  reg('naval', function (c, S) {
    var p = S.p, n = cnt(p.ships, 3, 3, 9), types = arr(p.types), mode = skyMode(p.skyMode, on(p.ice) ? 'day' : 'night'), i;
    var little = on(p.little), ice = on(p.ice), conv = on(p.convoy), flash = on(p.flash), nplanes = cnt(p.planes, 0, 3, 8);
    var sinkIdx = cnt(p.sinkIdx, 0, 0, 20), sinking = on(p.sink) || p.sinkIdx != null && p.sink !== false && p.sink != null;
    var burnIdx = p.burnIdx == null ? -1 : cnt(p.burnIdx, -1, 0, 20), hy = 238, lit = lightOf(mode), skyH = skyCol(mode, 2);
    var moonOn = on(p.moon) || (mode === 'night' && p.moon !== false), mx = 700 + (H(S.seed) - 0.5) * 200;
    sky(c, mode, hy);
    if (mode === 'night') { stars(c, S, 70, hy, S.seed); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, burnIdx >= 0 && mode === 'night'); }
    plane(c, S, 0.08);
    if (moonOn) { moon(c, mx, 86, 17, 1); }
    drawClouds(c, S, S.C.cl, 10, 7, mode === 'night' ? 0.55 : 0.75);
    /* flashes on the horizon light the whole sky for a frame (R6) */
    var fl = 0;
    if (flash) { var fq = fract(S.t * 0.55 + H(S.seed + 1)); fl = fq < 0.08 ? 1 - fq / 0.08 : 0; if (fl) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 200 + H(Math.floor(S.t * 0.55)) * 560, hy, 380, [255, 200, 140], 0.35 * fl); c.restore(); } }
    plane(c, S, 0.25);
    if (little) {
      c.fillStyle = rgba(mixc(skyH, [20, 18, 18], 0.6)); c.beginPath(); c.moveTo(-60, hy + 2);
      for (i = 0; i <= 20; i++) { c.lineTo(-60 + i * 55, hy - 4 - H(S.seed + i) * 7); } c.lineTo(CW + 60, hy + 4); c.closePath(); c.fill();
      smoke(c, S, 260, hy - 6, 60, 250, { seed: S.seed + 3, col: [22, 20, 20], lit: [190, 90, 40], base: [70, 40, 30], lean: 380, a: 0.92, rate: 0.02, n: 16, lx: 0, ly: 1 });
      flames(c, S, 262, hy - 2, 46, 14, S.seed + 9, 0.9);
    }
    if (conv) { for (i = 0; i < 9; i++) { ship(c, S, 80 + i * 100 + (i % 2) * 40 + S.t * 3, hy + 4 + (i % 3) * 4, 46 + (i % 2) * 8, 'cargo', 1, { col: mixc(skyH, [20, 20, 22], 0.55), wake: false }); } }
    haze(c, skyH, 0.4, hy - 30, hy + 8);
    sea(c, S, hy, { top: mixc(skyH, [40, 44, 52], 0.5), bot: mode === 'day' ? [40, 46, 52] : [8, 10, 14], hi: mixc(lit, [255, 255, 255], 0.2), lx: moonOn ? mx : (mode === 'dawn' || mode === 'dusk' ? 480 : -1), rough: ice ? 0.25 : 0.55 });
    if (ice) {
      c.fillStyle = 'rgba(220,226,232,0.85)';
      for (i = 0; i < 18; i++) { var iy = hy + 12 + Math.pow(H(S.seed + i * 3), 1.5) * (CH - hy), is = 6 + (iy - hy) * 0.22, ix = ((H(S.seed + i * 5) * (CW + 200) - S.t * 4) % (CW + 200) + CW + 200) % (CW + 200) - 100;
        c.beginPath(); c.moveTo(ix - is, iy); c.lineTo(ix - is * 0.5, iy - is * 0.18); c.lineTo(ix + is * 0.7, iy - is * 0.16); c.lineTo(ix + is, iy); c.lineTo(ix + is * 0.3, iy + is * 0.08); c.closePath(); c.fill(); }
    }
    /* the ships, far to near */
    var list = [];
    for (i = 0; i < n; i++) {
      var dp = n === 1 ? 0.62 : (i === 0 ? 0.72 : 0.08 + 0.55 * fract(i * 0.618 + H(S.seed + i) * 0.2));
      var ty = pick(types[i], ['warship', 'carrier', 'uboat', 'liner', 'cargo', 'small'], little ? 'small' : (conv ? 'cargo' : (i === 0 ? 'warship' : (i % 2 ? 'cargo' : 'warship'))));
      list.push({ i: i, d: dp, t: ty, x: n === 1 ? 470 : 110 + ((i * 0.37 + 0.2 + H(S.seed + i * 7) * 0.2) % 1) * 740 });
    }
    list.sort(function (a, b) { return a.d - b.d; });
    for (var q = 0; q < list.length; q++) {
      var sh = list[q], d = sh.d, y = hy + 14 + d * d * 230, L = (sh.t === 'small' ? 110 : (sh.t === 'uboat' ? 320 : 250)) * (0.3 + d * 1.1) * (little ? 0.9 : 1) * (sh.i === 0 && !little ? 1.35 : 1);
      var x = sh.x + S.t * (4 + d * 10) * (sh.i % 3 === 2 ? -1 : 1), dir = sh.i % 3 === 2 ? -1 : 1;
      var sk = sinking && sh.i === sinkIdx ? sstep(0.05, 0.98, S.uc) : 0;
      var col = mixc(skyH, [14, 14, 16], 0.55 + d * 0.45), rim = mixc(lit, skyH, 0.2);
      if (little && sh.t === 'small') { boat(c, S, x, y, L * 0.55, sh.i % 3, dir, col, rim, S.seed + sh.i); }
      else { ship(c, S, x, y, L, sh.t, dir, { col: col, rim: d > 0.3 ? rim : null, sink: sk, lights: mode === 'night' && sh.t === 'liner' ? 0.8 : 0 }); }
      if (flash && sh.t === 'warship') {
        var fk = fract(S.t * 0.5 + H(S.seed + sh.i * 3));
        if (fk < 0.07) { muzzle(c, x + dir * L * 0.42, y - L * 0.075, dir > 0 ? -0.15 : PI + 0.15, L * 0.06, 1 - fk / 0.07); smoke(c, S, x + dir * L * 0.45, y - L * 0.07, L * 0.04, L * 0.2, { seed: S.seed + sh.i, col: [60, 56, 54], a: 0.5, rate: 0.2, n: 6 }); }
        var sp = fract(S.t * 0.5 + H(S.seed + sh.i * 3) + 0.4);
        if (sp < 0.25) { var spx = x + (H(Math.floor(S.t * 0.5) + sh.i) - 0.5) * L; c.fillStyle = 'rgba(226,230,234,' + (0.7 * (1 - sp * 4)) + ')'; c.beginPath(); c.moveTo(spx - 8, y + 2); c.quadraticCurveTo(spx - 4, y - L * 0.25 * Math.sin(sp * 4 * PI / 2 + 0.3), spx, y - L * 0.3 * Math.sin(sp * 4 * PI / 2 + 0.3)); c.quadraticCurveTo(spx + 4, y - L * 0.2, spx + 8, y + 2); c.fill(); }
      }
      if (sh.i === burnIdx || sk > 0) {
        var bx = x + dir * L * (sk > 0 ? 0.05 : -0.05), by = y - L * 0.06 + sk * L * 0.1;
        c.save(); c.globalCompositeOperation = 'lighter'; glow(c, bx, y + 10, L * 0.7, [255, 120, 40], 0.3); c.restore();
        smoke(c, S, bx, by, L * 0.08, L * 1.2, { seed: S.seed + sh.i * 7, col: [26, 24, 24], lit: [200, 96, 40], base: [80, 40, 24], lean: L * 0.6, a: 0.9, rate: 0.04, lx: 0, ly: 1 });
        flames(c, S, bx, by + 4, L * 0.16, L * 0.1, S.seed + sh.i, 0.95);
        embers(c, S, bx, by, L * 0.2, L * 0.4, 10, S.seed + sh.i);
      }
    }
    /* aircraft overhead */
    if (nplanes) {
      var pk = types.indexOf('carrier') >= 0 ? 'zero' : (little ? 'stuka' : 'he111');
      for (i = 0; i < nplanes; i++) {
        var pp = fract(S.t * 0.07 + H(S.seed + i * 3)), px = lerp(-100, CW + 100, pp), py = 50 + H(S.seed + i * 5) * 120 + (pk === 'stuka' ? pp * 60 : 0);
        planeSide(c, S, px, py, 60 + H(i) * 30, pk, 1, pk === 'stuka' ? 0.35 : 0, { col: mixc(skyH, [10, 10, 12], 0.7), rim: lit });
      }
    }
    if (ice) { snowfall(c, S, 120, 0.6, 0.7, 1.5, S.seed); }
    if (fl) { wash(c, [255, 230, 190], 0.12 * fl); }
  });

  /* ---- conf: conferences and signings ---- */
  reg('conf', function (c, S) {
    var p = S.p, n = cnt(p.n, 4, 4, 8), room = pick(p.room, ['palace', 'tent', 'train', 'office'], 'palace'), tense = p.mood === 'tense';
    var fl = arr(p.flags), bn = arr(p.banners), sign = on(p.sign), standing = on(p.standing), i;
    var key = tense ? [255, 206, 140] : [255, 220, 170], wallA = room === 'tent' ? [92, 80, 62] : (room === 'train' ? [58, 40, 28] : (room === 'office' ? [46, 40, 36] : [70, 60, 50]));
    if (tense) { wallA = shade(wallA, 0.7); }
    /* the room */
    plane(c, S, 0.4);
    var g = c.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, rgba(shade(wallA, 0.55))); g.addColorStop(0.55, rgba(wallA)); g.addColorStop(1, rgba(shade(wallA, 0.4)));
    c.fillStyle = g; c.fillRect(-80, -60, CW + 160, CH + 120);
    if (room === 'palace') {
      for (i = 0; i < 4; i++) {
        var wx = 70 + i * 240;
        c.fillStyle = 'rgba(200,190,170,0.18)'; c.fillRect(wx, 40, 110, 250);
        c.fillStyle = 'rgba(230,220,200,0.12)'; c.beginPath(); c.arc(wx + 55, 40, 55, PI, TAU); c.fill();
        c.fillStyle = rgba(shade(wallA, 0.45)); c.fillRect(wx - 16, 10, 22, 300); c.fillRect(wx + 104, 10, 22, 300);
        c.fillStyle = rgba(shade(wallA, 0.75)); c.fillRect(wx + 50, 40, 10, 250); c.fillRect(wx, 150, 110, 8);
      }
      c.fillStyle = rgba(shade(wallA, 0.5)); for (i = 0; i < 5; i++) { c.fillRect(-10 + i * 240, 0, 34, 340); }
    } else if (room === 'train') {
      c.fillStyle = rgba(shade(wallA, 0.6)); c.fillRect(-80, 0, CW + 160, 40);
      for (i = 0; i < 5; i++) {
        var tx = 40 + i * 200; c.fillStyle = 'rgba(160,170,180,0.22)'; c.fillRect(tx, 70, 120, 150);
        c.fillStyle = rgba(shade(wallA, 0.5)); c.fillRect(tx - 8, 64, 136, 8); c.fillRect(tx - 8, 218, 136, 8);
        c.fillStyle = 'rgba(120,40,30,0.55)'; c.fillRect(tx - 6, 70, 20, 150); c.fillRect(tx + 106, 70, 20, 150);
        c.save(); c.globalCompositeOperation = 'lighter'; glow(c, tx + 160, 90, 26, key, 0.35); c.restore();
      }
      c.strokeStyle = rgba(shade(wallA, 1.4), 0.3); c.lineWidth = 1; for (i = 0; i < 30; i++) { c.beginPath(); c.moveTo(-60 + i * 36, 240); c.lineTo(-60 + i * 36, 540); c.stroke(); }
    } else if (room === 'tent') {
      c.fillStyle = rgba(shade(wallA, 1.2)); c.beginPath(); c.moveTo(-80, 360); c.lineTo(480, -40); c.lineTo(1040, 360); c.closePath(); c.fill();
      c.strokeStyle = rgba(shade(wallA, 0.6)); c.lineWidth = 2; for (i = 0; i < 9; i++) { c.beginPath(); c.moveTo(480, -40); c.lineTo(-80 + i * 140, 360); c.stroke(); }
      c.fillStyle = rgba(shade(wallA, 0.4)); c.fillRect(474, -40, 12, 420);
    } else {
      c.fillStyle = rgba(shade(wallA, 0.6)); for (i = 0; i < 3; i++) { c.fillRect(640 + i * 90, 60, 80, 250); }
      c.fillStyle = 'rgba(160,170,190,0.2)'; c.fillRect(90, 60, 220, 220);
      c.fillStyle = 'rgba(12,10,9,0.7)'; for (i = 0; i < 20; i++) { c.fillRect(90, 60 + i * 11, 220, 6); }
      wallMap(c, S, 360, 70, 230, 150);
    }
    /* standing flags and hanging banners behind the table */
    var codes = bn.length ? bn : fl;
    for (i = 0; i < Math.min(codes.length, 5); i++) {
      if (typeof codes[i] !== 'string') { continue; }
      var fxp = 480 + (i - (Math.min(codes.length, 5) - 1) / 2) * 150;
      if (bn.length) { c.save(); c.translate(fxp, 30); c.rotate(PI / 2); flag(c, S, codes[i], 0, -40, 150, 0, { wind: 0.12, seed: i }); c.restore(); }
      else { flag(c, S, codes[i], fxp - 30, 110, 80, 200, { wind: 0.25, seed: i * 2 }); }
    }
    /* the light: chandelier, lamp or bare bulb (R6) */
    var lx = 480, ly = room === 'tent' ? 150 : 60;
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, lx, ly + 40, tense ? 300 : 460, key, tense ? 0.24 : 0.3);
    c.restore();
    if (room === 'palace') { c.fillStyle = '#2c2418'; c.fillRect(478, -10, 4, 50); c.beginPath(); c.ellipse(480, 60, 46, 14, 0, 0, TAU); c.fill(); for (i = 0; i < 7; i++) { addGlow(c, 440 + i * 13.3, 52, 9, [255, 230, 180], 0.9); } }
    else { c.fillStyle = '#1a1612'; c.fillRect(479, -10, 2, ly - 4); c.beginPath(); c.moveTo(456, ly + 8); c.lineTo(504, ly + 8); c.lineTo(490, ly - 6); c.lineTo(470, ly - 6); c.closePath(); c.fill(); addGlow(c, 480, ly + 10, 16, [255, 236, 190], 0.95); }
    /* aides standing, then the seated far side */
    plane(c, S, 0.8);
    var rimc = mixc(key, [255, 255, 255], 0.1), body = tense ? [12, 10, 10] : [20, 17, 15];
    if (standing) { for (i = 0; i < Math.min(8, n + 1); i++) { var sx = 170 + i * (620 / Math.max(1, Math.min(8, n + 1) - 1)); rimmed(c, (function (xx, k) { return function (cc) { person(c, xx, 400, 250, k % 2 ? -1 : 1, { kind: 'man', hg: k % 3 === 0 ? 'cap' : '', coat: true, arm: 'down' }, cc); }; })(sx, i), shade(body, 1.3), rimc, 0, -1.5); } }
    var tableY = 356, far = Math.max(1, Math.ceil(n / 2)), near = n - far;
    for (i = 0; i < far; i++) {
      var fx = 480 + (i - (far - 1) / 2) * (560 / Math.max(far, 2));
      sitter(c, fx, tableY, 150, { hg: H(S.seed + i) > 0.72 ? 'cap' : '', cape: i === 0 && H(S.seed) > 0.6, bald: H(S.seed + i * 3) > 0.55, specs: H(S.seed + i * 5) > 0.7 }, body, rimc, (fx < lx ? 1 : -1) * 1.6);
    }
    /* the table: cloth, lit top edge, papers, table flags */
    plane(c, S, 1);
    c.fillStyle = tense ? '#20170f' : '#2e3526'; c.beginPath(); c.moveTo(110, tableY); c.lineTo(850, tableY); c.lineTo(930, 452); c.lineTo(30, 452); c.closePath(); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; var tg = c.createRadialGradient(480, tableY + 30, 10, 480, tableY + 30, 360);
    tg.addColorStop(0, rgba(key, 0.32)); tg.addColorStop(1, rgba(key, 0)); c.fillStyle = tg; c.fillRect(30, tableY, 900, 96); c.restore();
    c.fillStyle = 'rgba(255,230,190,0.35)'; c.fillRect(110, tableY - 1, 740, 2);
    c.fillStyle = '#0e0b09'; c.fillRect(20, 452, 920, 100);
    papers(c, 480, tableY + 40, Math.min(6, n + 1), S.seed, tense ? 0.6 : 0.85);
    for (i = 0; i < Math.min(fl.length, 4); i++) { if (typeof fl[i] === 'string') { var tfx = 360 + i * 80; c.fillStyle = '#b8a070'; c.fillRect(tfx, tableY + 2, 2, -46); flag(c, S, fl[i], tfx + 2, tableY - 44, 30, 0, { wind: 0.05 }); } }
    /* the near side, backs to us, darkest */
    plane(c, S, 1.3);
    for (i = 0; i < near; i++) { var nx = 300 + (i - (near - 1) / 2) * (600 / Math.max(near, 2)); sitter(c, nx, 590, 250, { hg: '', back: true }, [8, 7, 7], mixc(rimc, [0, 0, 0], 0.3), (nx < lx ? 1 : -1) * 2); }
    /* the signature: a hand with a fountain pen crosses the document */
    if (sign) {
      plane(c, S, 1.25);
      var dx = 600, dy = 470, k = sstep(0.2, 0.75, S.u);
      c.save(); c.translate(dx, dy); c.rotate(-0.06);
      c.fillStyle = '#e3d9c0'; c.fillRect(-140, -60, 280, 120);
      c.fillStyle = 'rgba(60,50,40,0.35)'; for (i = 0; i < 6; i++) { c.fillRect(-120, -48 + i * 11, 230 - (i % 3) * 30, 2); }
      c.strokeStyle = 'rgba(20,20,40,0.9)'; c.lineWidth = 1.6; c.beginPath();
      var sxp = -90, px2 = sxp, py2 = 30;
      c.moveTo(sxp, 30);
      for (i = 0; i <= Math.floor(k * 40); i++) { px2 = sxp + i * 4.5; py2 = 30 + Math.sin(i * 1.3) * 6 - (i % 7 === 0 ? 8 : 0); c.lineTo(px2, py2); }
      c.stroke();
      c.fillStyle = '#16120f'; c.beginPath(); c.moveTo(px2 + 14, py2 - 10); c.lineTo(px2 + 70, py2 - 44); c.lineTo(px2 + 76, py2 - 38); c.lineTo(px2 + 20, py2 - 4); c.closePath(); c.fill();
      c.fillStyle = '#c9b48f'; c.beginPath(); c.moveTo(px2 + 70, py2 - 44); c.lineTo(px2 + 76, py2 - 38); c.lineTo(px2 + 80, py2 - 42); c.closePath(); c.fill();
      c.fillStyle = '#b89c7a'; c.beginPath(); c.ellipse(px2 + 22, py2 - 2, 20, 12, -0.5, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(px2 + 8, py2 + 2, 9, 5, -0.3, 0, TAU); c.fill();
      c.fillStyle = '#ece6d8'; c.beginPath(); c.moveTo(px2 + 30, py2 - 16); c.lineTo(px2 + 52, py2 + 8); c.lineTo(px2 + 44, py2 + 18); c.lineTo(px2 + 22, py2 - 6); c.closePath(); c.fill();
      c.fillStyle = '#141110'; c.beginPath(); c.moveTo(px2 + 48, py2 + 2); c.lineTo(px2 + 150, py2 + 60); c.lineTo(px2 + 140, py2 + 90); c.lineTo(px2 + 38, py2 + 24); c.closePath(); c.fill();
      c.restore();
    }
    if (tense) { haze(c, [60, 54, 50], 0.22, 0, CH); curl(c, S, 300, 330, 200, 5, 0.25); }
  });

  /* ---- memorial: quiet remembrance (R23) ---- */
  reg('memorial', function (c, S) {
    var p = S.p, nc = cnt(p.candles, 5, 5, 16), names = arr(p.names), star = on(p.star), fence = on(p.fence), wreath = on(p.wreath);
    var stone = on(p.stone) || names.length > 0 || !!p.inscription || star || (!fence && !nc), ins = T(p.inscription, S.lang), i;
    plane(c, S, 0.3);
    var g = c.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#0b0b0e'); g.addColorStop(0.6, '#15141a'); g.addColorStop(1, '#0a0909');
    c.fillStyle = g; c.fillRect(-60, -40, CW + 120, CH + 80);
    if (fence) {
      for (i = 0; i < 9; i++) {
        var fx = -40 + i * 130, fh = 300;
        c.fillStyle = 'rgba(60,62,70,0.6)'; c.fillRect(fx, 330 - fh, 7, fh); c.save(); c.translate(fx + 3, 330 - fh); c.rotate(-0.5); c.fillRect(0, 0, 5, 40); c.restore();
      }
      c.strokeStyle = 'rgba(70,72,80,0.55)'; c.lineWidth = 1.2;
      for (i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-60, 60 + i * 30); for (var k = 0; k <= 20; k++) { c.lineTo(-60 + k * 55, 60 + i * 30 + (k % 2) * 2); } c.stroke(); }
      haze(c, [40, 42, 50], 0.5, 0, 340);
    }
    haze(c, [20, 20, 26], 0.3, 200, 420);
    plane(c, S, 0.9);
    var gy = 420;
    c.fillStyle = '#121112'; c.fillRect(-60, gy, CW + 120, CH);
    /* the stone, lit from below by the candles */
    if (stone) {
      var sw = 430, sh = 300, sx = 480 - sw / 2, sy = gy - sh;
      c.fillStyle = '#3a3836'; c.beginPath(); c.moveTo(sx, gy); c.lineTo(sx + 6, sy + 18); c.quadraticCurveTo(480, sy - 18, sx + sw - 6, sy + 18); c.lineTo(sx + sw, gy); c.closePath(); c.fill();
      c.save(); c.clip();
      c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.6; c.fillStyle = c.createPattern(textures().paper, 'repeat'); c.fillRect(sx, sy - 20, sw, sh + 20); c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      var lg = c.createLinearGradient(0, gy, 0, sy);
      lg.addColorStop(0, 'rgba(255,170,90,0.26)'); lg.addColorStop(0.6, 'rgba(255,170,90,0.06)'); lg.addColorStop(1, 'rgba(0,0,0,0.3)');
      c.fillStyle = lg; c.fillRect(sx, sy - 20, sw, sh + 20);
      c.restore();
      var ty = sy + 40;
      if (star) {
        var cy = sy + 62, r = 30;
        for (var pass = 0; pass < 2; pass++) {
          c.strokeStyle = pass ? 'rgba(18,16,15,0.95)' : 'rgba(200,170,120,0.55)'; c.lineWidth = pass ? 3.2 : 1.4;
          c.beginPath();
          for (var tri = 0; tri < 2; tri++) { for (i = 0; i <= 3; i++) { var an = -PI / 2 + tri * PI + i * TAU / 3; var X = 480 + Math.cos(an) * r, Y = cy + Math.sin(an) * r + (pass ? 0 : 1.6); if (i) { c.lineTo(X, Y); } else { c.moveTo(X, Y); } } }
          c.stroke();
        }
        ty = cy + r + 34;
      }
      function carve(txt, y, px, sp, style) {
        c.font = fnt(px, style, SERIF);
        c.fillStyle = 'rgba(214,180,128,0.5)'; spaced(c, txt, 480, y + 1.4, sp, 'center');
        c.fillStyle = 'rgba(14,12,11,0.95)'; spaced(c, txt, 480, y, sp, 'center');
      }
      if (ins) {
        var big = !names.length, f0 = big ? 25 : 20;
        c.font = fnt(f0, '', SERIF);
        var lines = wrapLines(c, ins, sw - 70), f = lines.length > 2 ? f0 - 4 : f0;
        if (big) { ty = Math.max(ty, sy + sh * 0.42 - (Math.min(3, lines.length) - 1) * (f + 8) / 2); }
        c.font = fnt(f, '', SERIF); lines = wrapLines(c, ins, sw - 70);
        for (i = 0; i < Math.min(3, lines.length); i++) { carve(lines[i], ty + i * (f + 8), f, 1.5, ''); }
        ty += Math.min(3, lines.length) * (f + 8) + 10;
      }
      if (names.length) {
        var nf = names.length > 4 ? 14 : 17, cols2 = names.length > 5 ? 2 : 1;
        for (i = 0; i < Math.min(names.length, 10); i++) {
          var nm = upper(T(names[i], S.lang), S.lang), colx = cols2 > 1 ? (i % 2 ? 90 : -90) : 0, rowy = ty + (cols2 > 1 ? Math.floor(i / 2) : i) * (nf + 9);
          c.font = fnt(nf, '', SERIF);
          var fs2 = fitFont(c, nm, nf, '', SERIF, 3, cols2 > 1 ? 170 : sw - 80);
          c.save(); c.translate(colx, 0); carve(nm, rowy, fs2, 3, ''); c.restore();
        }
      }
    }
    if (wreath) {
      var wx = 480 + (stone ? 150 : 0), wy = gy - 40;
      c.strokeStyle = '#1d261a'; c.lineWidth = 16; c.beginPath(); c.arc(wx, wy, 42, 0, TAU); c.stroke();
      c.fillStyle = '#2c3a24';
      for (i = 0; i < 26; i++) { var a = i / 26 * TAU; c.save(); c.translate(wx + Math.cos(a) * 42, wy + Math.sin(a) * 42); c.rotate(a + 0.6); c.beginPath(); c.ellipse(0, 0, 9, 4, 0, 0, TAU); c.fill(); c.restore(); }
      c.fillStyle = '#6e1a18'; c.beginPath(); c.moveTo(wx - 8, wy + 36); c.lineTo(wx - 20, wy + 80); c.lineTo(wx - 8, wy + 74); c.lineTo(wx, wy + 40); c.lineTo(wx + 8, wy + 74); c.lineTo(wx + 20, wy + 80); c.lineTo(wx + 8, wy + 36); c.closePath(); c.fill();
    }
    /* candles on the ground in a gentle arc; their flames breathe */
    plane(c, S, 1.1);
    for (i = 0; i < nc; i++) {
      var cxp = 480 + (i - (nc - 1) / 2) * Math.min(56, 700 / Math.max(1, nc)), cyp = gy + 34 + Math.abs(i - (nc - 1) / 2) * 3 + (i % 2) * 8, chh = 22 + H(S.seed + i) * 18;
      c.fillStyle = '#d8cfb8'; c.fillRect(cxp - 5, cyp - chh, 10, chh);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(cxp + 1, cyp - chh, 4, chh);
      var fk = 0.85 + 0.15 * H2(i, S.f), sway = Math.sin(S.t * 2.1 + i) * 1.4;
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, cxp, cyp - chh - 10, 110, [255, 170, 80], 0.3 * fk); glow(c, cxp, cyp - chh - 9, 22, [255, 220, 150], 0.6 * fk); c.restore();
      c.fillStyle = 'rgba(255,214,140,' + (0.98 * fk).toFixed(2) + ')'; c.beginPath(); c.moveTo(cxp - 4.5, cyp - chh - 2); c.quadraticCurveTo(cxp - 5, cyp - chh - 12, cxp + sway, cyp - chh - 22 * fk); c.quadraticCurveTo(cxp + 5, cyp - chh - 12, cxp + 4.5, cyp - chh - 2); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,252,236,0.95)'; c.beginPath(); c.ellipse(cxp, cyp - chh - 7, 1.8, 4.5, 0, 0, TAU); c.fill();
    }
    haze(c, [26, 24, 30], 0.2, 0, CH);
  });
  /* ---- city: skylines, the Blitz, liberation, the home front ---- */
  var LMH = { eiffel: 330, bigben: 300, stpauls: 250, kremlin: 260, brandenburg: 170, reichstag: 180, liberty: 290, capitol: 200, galata: 240, hagia: 230, ankara: 220, colosseum: 170, warsaw: 250, stalingrad: 230, diet: 220, fuji: 250, pagoda: 220, genbaku: 190 };
  var ASIAN = { diet: 1, fuji: 1, pagoda: 1, genbaku: 1 };
  function lmName(v) { return (typeof v === 'string' && LM[v]) ? v : ''; }
  function fireworks(c, S, n, seed) {
    var i, k, j, go = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      var cyc = S.t * 0.45 + H(seed + i) * 3, age = fract(cyc), id = Math.floor(cyc) * 17 + i;
      var x = 120 + H(seed + id) * 720, y = 60 + H(seed + id * 3) * 170, r = 40 + H(id) * 50;
      if (age < 0.15) { c.fillStyle = 'rgba(255,236,190,0.8)'; c.fillRect(x - 1, y + (0.15 - age) * 900, 2, 14); continue; }
      k = (age - 0.15) / 0.85; var rr = r * Math.sqrt(k), a = 1 - k;
      glow(c, x, y, rr * 1.6, [255, 220, 160], 0.2 * a);
      c.fillStyle = 'rgba(255,230,170,' + a.toFixed(2) + ')';
      for (j = 0; j < 22; j++) { var an = j / 22 * TAU + id, px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr + k * k * 30; c.fillRect(px - 1.2, py - 1.2, 2.4, 2.4); c.fillRect(px - Math.cos(an) * 6, py - Math.sin(an) * 6, 1.4, 1.4); }
    }
    c.globalCompositeOperation = go;
  }
  reg('city', function (c, S) {
    var p = S.p, burn = lvl(p.burn, 0, 3), mode = skyMode(p.skyMode, burn >= 2 ? 'red' : 'night'), lm = lmName(p.landmark), i, k;
    var sl = cnt(p.searchlights, 0, 2, 3), np = cnt(p.planes, 0, 3, 10), bombs = on(p.bombs), rainOn = on(p.rain), snowOn = on(p.snow);
    var crowdN = cnt(p.crowd, 0, 1, 2), lights = cnt(p.lights, 0, 1, 2), fw = on(p.fireworks), moonOn = on(p.moon), fl = arr(p.flags), rub = on(p.rubble);
    var night = mode === 'night' || mode === 'red', hy = 372, skyH = skyCol(mode, 2), lit = burn ? [255, 140, 70] : lightOf(mode);
    sky(c, mode, hy + 40);
    if (mode === 'night') { stars(c, S, 70, hy, S.seed); }
    if (!S.C.cl) {
      S.C.cl = cloudBank('cl', mode, S.seed, burn > 0);
      var sty = rub ? 'ruin' : (ASIAN[lm] ? 'asian' : (lm === 'stalingrad' ? 'industrial' : 'euro')), lw = lm ? (LMW[lm] || 1) * (LMH[lm] || 220) : 0, gap = lm ? [180 + 480 - lw * 0.55, 180 + 480 + lw * 0.55] : null;
      S.C.far = skyline('skyF', S.seed + 1, { hMin: 40, hMax: 120, col: mixc(skyH, [20, 18, 20], 0.45), style: sty === 'ruin' ? 'euro' : sty, win: lights >= 2 ? 1 : 0, snow: snowOn });
      S.C.mid = skyline('skyM', S.seed + 2, { hMin: 60, hMax: 190, col: night ? [16, 14, 15] : mixc(skyH, [24, 22, 22], 0.72), rim: mixc(lit, skyH, 0.25), style: sty, win: night ? lights + (burn ? 0 : 0) : 0, gap: gap, snow: snowOn });
    }
    plane(c, S, 0.08);
    if (moonOn || (mode === 'night' && !burn)) { moon(c, 250, 80, 16, moonOn ? 1 : 0.7); }
    drawClouds(c, S, S.C.cl, 0, 6, night ? 0.6 : 0.8);
    if (burn) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 480, hy, 520, [255, 110, 40], 0.14 + burn * 0.08); c.restore(); }
    /* searchlights sweep behind the roofs */
    if (sl) { c.save(); c.globalCompositeOperation = 'lighter'; for (i = 0; i < sl * 2; i++) { var bxs = 120 + (i * 0.618 % 1) * 720; beam(c, bxs, hy + 30, -PI / 2 + Math.sin(S.t * (0.22 + i * 0.05) + i * 2.3) * 0.55, 620, 3, 30, 0.16); } c.restore(); }
    if (fw) { fireworks(c, S, 5, S.seed); }
    /* raiders overhead */
    plane(c, S, 0.25);
    if (np) {
      var pk = lm === 'warsaw' ? 'stuka' : 'he111';
      for (i = 0; i < np; i++) {
        var pp = fract(S.t * 0.045 + H(S.seed + i * 3)), px = lerp(-80, CW + 80, pp), py = 50 + H(S.seed + i * 5) * 110;
        var inBeam = sl && H2(i, Math.floor(S.t * 0.5)) > 0.6;
        planeSide(c, S, px, py, 46 + H(i) * 18, pk, 1, pk === 'stuka' ? 0.3 : 0, { col: [12, 12, 14], rim: inBeam ? [255, 255, 240] : mixc(lit, skyH, 0.3) });
        if (inBeam) { addGlow(c, px, py, 40, [230, 236, 255], 0.3); }
        if (bombs && i % 2 === 0) { c.strokeStyle = 'rgba(20,18,18,0.7)'; c.lineWidth = 1.4; c.beginPath(); for (k = 0; k < 3; k++) { var bk = fract(S.t * 0.8 + k / 3 + i * 0.2); c.moveTo(px - 10 - bk * 20, py + 8 + bk * 200); c.lineTo(px - 12 - bk * 20, py + 16 + bk * 200); } c.stroke(); }
      }
    }
    /* far roofs, hazed */
    plane(c, S, 0.35); drawSprite(c, S.C.far, -180, hy + 12 - 320);
    haze(c, skyH, 0.35, hy - 140, hy + 10);
    /* the landmark, rim-lit by the key light */
    if (lm) {
      plane(c, S, 0.5);
      var lh = LMH[lm] || 220, lcol = night ? [14, 13, 14] : mixc(skyH, [22, 20, 20], 0.72);
      if (lm === 'fuji') { landmark(c, lm, 560, hy + 10, lh, mixc(skyH, [40, 40, 50], 0.4), null); c.fillStyle = 'rgba(236,236,240,0.85)'; c.save(); c.translate(560, hy + 10); c.scale(lh, lh); c.beginPath(); c.moveTo(-0.14, -1); c.lineTo(0.14, -1); c.lineTo(0.3, -0.72); c.lineTo(0.18, -0.76); c.lineTo(0.08, -0.68); c.lineTo(-0.04, -0.75); c.lineTo(-0.16, -0.7); c.lineTo(-0.3, -0.72); c.closePath(); c.fill(); c.restore(); }
      else { landmark(c, lm, 480, hy + 16, lh, lcol, mixc(lit, [255, 255, 255], 0.1), { lx: -1, lit: lights >= 2 }); }
    }
    /* bursts along the horizon light the roofs from behind */
    if (bombs) {
      for (i = 0; i < 3; i++) {
        var cyc = S.t * 0.5 + H(S.seed + i * 7), age = fract(cyc) * 2, bx = 100 + H(Math.floor(cyc) * 13 + i) * 760;
        if (age < 0.35) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, bx, hy, 220, [255, 190, 110], 0.5 * (1 - age / 0.35)); c.restore(); }
        blast(c, S, bx, hy + 4, 34, age, S.seed + i);
      }
    }
    /* near roofs; fires and their smoke */
    plane(c, S, 0.62); drawSprite(c, S.C.mid, -180, hy + 40 - 320);
    c.fillStyle = rgba(night ? [16, 14, 15] : mixc(skyH, [24, 22, 22], 0.72)); c.fillRect(-180, hy + 39, CW + 360, CH);
    var nf = Math.round(burn * (Q.lvl >= 2 ? 2 : (Q.lvl ? 1.5 : 1)));
    if (burn) {
      for (i = 0; i < nf; i++) {
        var fx = 80 + fract(i * 0.382 + H(S.seed + i) * 0.3) * 800, fy = hy + 40 - 60 - H(S.seed + i * 5) * 90, fs = 26 + burn * 10 + H(i) * 20;
        smoke(c, S, fx, fy - fs * 0.5, fs * 0.7, 340, { seed: S.seed + i * 11, col: [30, 24, 24], lit: [230, 110, 50], base: [120, 50, 26], lean: 160, a: 0.9, rate: 0.03, lx: 0, ly: 1, litA: 0.8 });
      }
      for (i = 0; i < nf; i++) {
        var fx2 = 80 + fract(i * 0.382 + H(S.seed + i) * 0.3) * 800, fy2 = hy + 40 - 60 - H(S.seed + i * 5) * 90, fs2 = 26 + burn * 10 + H(i) * 20;
        flames(c, S, fx2, fy2, fs2, fs2 * 0.9, S.seed + i * 3, 1);
        embers(c, S, fx2, fy2 - fs2, fs2 * 2, 160, 10, S.seed + i);
      }
    }
    haze(c, night ? [30, 22, 22] : skyH, 0.12, hy - 60, CH);
    /* street level: near roofs, rubble, crowds, flags */
    plane(c, S, 1);
    var street = night ? [8, 7, 7] : mixc(skyH, [22, 20, 19], 0.85);
    if (crowdN || rub) { c.fillStyle = rgba(street); c.fillRect(-60, hy + 40, CW + 120, CH); }
    if (!crowdN) {
      var rimN = mixc(lit, [0, 0, 0], 0.15), rx, rw, rh;
      for (rx = -60, i = 0; rx < CW + 60; i++) {
        rw = 70 + H(S.seed + i * 13) * 110; rh = 20 + H(S.seed + i * 7) * 70;
        c.fillStyle = rgba(rimN); c.fillRect(rx - 1.5, hy + 110 - rh - 1.5, rw, rh + 200);
        c.fillStyle = rgba(street); c.fillRect(rx, hy + 110 - rh, rw, rh + 200);
        if (H(S.seed + i * 5) > 0.35) { for (k = 0; k < 3; k++) { var chx = rx + 12 + k * 14; c.fillStyle = rgba(rimN); c.fillRect(chx - 1.5, hy + 110 - rh - 24 - 1.5, 9, 24); c.fillStyle = rgba(street); c.fillRect(chx, hy + 110 - rh - 24, 9, 24); c.fillRect(chx + 1, hy + 110 - rh - 30, 6, 7); } }
        if (H(S.seed + i * 3) > 0.7) { c.fillStyle = rgba(street); c.beginPath(); c.moveTo(rx, hy + 110 - rh); c.lineTo(rx + rw / 2, hy + 110 - rh - rw * 0.3); c.lineTo(rx + rw, hy + 110 - rh); c.closePath(); c.fill(); }
        rx += rw;
      }
      if (burn && !rub) { rimmed(c, function (cc) { person(c, 700, hy + 110 - 30, 70, -1, { kind: 'man', hg: 'uk', coat: true, arm: 'down' }, cc); }, [8, 7, 7], rimN, 1.4, -1); }
    }
    if (lights >= 2) { for (i = 0; i < 5; i++) { var lpx = 60 + i * 210; c.fillStyle = rgba(street); c.fillRect(lpx, hy - 60, 4, 110); addGlow(c, lpx + 2, hy - 60, 40, [255, 214, 140], 0.5); } }
    if (rub) { for (i = 0; i < 4; i++) { rubble(c, -40 + i * 260, 200 + i * 260, CH + 4, 60 + H(S.seed + i) * 50, S.seed + i, [16, 14, 14], mixc(lit, [0, 0, 0], 0.3)); } }
    if (crowdN) {
      plane(c, S, 1.2);
      var cc = night ? [8, 7, 7] : mixc(skyH, [14, 13, 12], 0.85);
      if (crowdN >= 2) { crowd(c, S, CH - 70, -60, CW + 60, 110, 20, S.seed + 5, mixc(cc, skyH, 0.18), 1); }
      crowd(c, S, CH - 8, -60, CW + 60, 150, crowdN >= 2 ? 16 : 8, S.seed + 9, cc, crowdN >= 2 ? 1 : 0);
      for (i = 0; i < Math.min(fl.length, 4); i++) { if (typeof fl[i] === 'string') { var hx = 150 + i * 220 + H(S.seed + i) * 40; c.fillStyle = rgba(cc); c.fillRect(hx, CH - 230, 3, 200); flag(c, S, fl[i], hx + 3, CH - 230, 90, 0, { seed: i }); } }
    } else if (fl.length) {
      plane(c, S, 0.62);
      for (i = 0; i < Math.min(fl.length, 3); i++) { if (typeof fl[i] === 'string') { var bx2 = 240 + i * 250; c.save(); c.translate(bx2, hy - 150); c.rotate(PI / 2); flag(c, S, fl[i], 0, -30, 120, 0, { wind: 0.15, seed: i }); c.restore(); } }
    }
    if (rainOn) { rain(c, S, 160, -0.18, 0.35, 18, S.seed); }
    if (snowOn) { snowfall(c, S, 160, 0.4, 0.75, 1.6, S.seed); }
  });
  /* ---- radio: the broadcast and those who listen ---- */
  var STATIONS = ['LONDON', 'PARIS', 'BERLIN', 'ROMA', 'MOSKVA', 'ANKARA', 'WARSZAWA', 'HILVERSUM', 'BEROMÜNSTER', 'BUDAPEST'];
  function cathedralRadio(c, x, y, s, glowA) {
    c.fillStyle = '#1c130c'; c.beginPath(); c.moveTo(x - s * 0.5, y); c.lineTo(x - s * 0.5, y - s * 0.7); c.bezierCurveTo(x - s * 0.5, y - s * 1.25, x + s * 0.5, y - s * 1.25, x + s * 0.5, y - s * 0.7); c.lineTo(x + s * 0.5, y); c.closePath(); c.fill();
    c.fillStyle = '#2e2014'; c.beginPath(); c.moveTo(x - s * 0.36, y - s * 0.34); c.lineTo(x - s * 0.36, y - s * 0.72); c.bezierCurveTo(x - s * 0.36, y - s * 1.06, x + s * 0.36, y - s * 1.06, x + s * 0.36, y - s * 0.72); c.lineTo(x + s * 0.36, y - s * 0.34); c.closePath(); c.fill();
    c.strokeStyle = '#140d08'; c.lineWidth = s * 0.03;
    for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * s * 0.12, y - s * 0.36); c.quadraticCurveTo(x + i * s * 0.16, y - s * 0.75, x + i * s * 0.05, y - s * 0.98); c.stroke(); }
    c.fillStyle = 'rgba(255,190,100,' + glowA + ')'; c.beginPath(); c.ellipse(x, y - s * 0.2, s * 0.17, s * 0.07, 0, PI, TAU); c.fill();
    addGlow(c, x, y - s * 0.22, s * 0.9, [255, 170, 80], 0.35 * glowA);
    c.fillStyle = '#0e0906'; c.beginPath(); c.arc(x - s * 0.3, y - s * 0.12, s * 0.05, 0, TAU); c.arc(x + s * 0.3, y - s * 0.12, s * 0.05, 0, TAU); c.fill();
  }
  reg('radio', function (c, S) {
    var p = S.p, mic = on(p.mic), fam = on(p.family), dial = on(p.dial), sq = on(p.square), i;
    if (!mic && !fam && !dial && !sq) { fam = true; dial = true; }
    var ga = 0.85 + 0.15 * H2(7, S.f >> 1);
    if (sq) {
      sky(c, 'dusk', 400); if (!S.C.cl) { S.C.cl = cloudBank('cl', 'dusk', S.seed, false); S.C.sk = skyline('skyM', S.seed, { hMin: 120, hMax: 220, col: [30, 24, 24], rim: [200, 130, 90], win: 1 }); }
      plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 20, 5, 0.7);
      plane(c, S, 0.5); drawSprite(c, S.C.sk, -180, 420 - 320); c.fillStyle = '#1e1818'; c.fillRect(-180, 419, CW + 360, 200);
      haze(c, [150, 90, 70], 0.2, 200, 460);
      plane(c, S, 0.8);
      var px = 500; c.fillStyle = '#141111'; c.fillRect(px - 4, 120, 8, 360);
      c.fillRect(px - 40, 128, 80, 6);
      for (i = 0; i < 3; i++) {
        var ha = i === 1 ? 0 : (i === 0 ? PI - 0.35 : 0.35), hx = px + (i - 1) * 38;
        c.save(); c.translate(hx, 140); c.rotate(i === 1 ? PI / 2 : ha); c.fillStyle = '#141111';
        c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(34, -5, 52, -20); c.lineTo(52, 20); c.quadraticCurveTo(34, 5, 0, 4); c.closePath(); c.fill();
        c.fillStyle = 'rgba(200,150,110,0.5)'; c.beginPath(); c.ellipse(52, 0, 4, 20, 0, 0, TAU); c.fill();
        c.restore();
      }
      plane(c, S, 1.05);
      crowd(c, S, CH - 60, -60, CW + 60, 120, 22, S.seed + 3, [22, 18, 18], 0, true);
      crowd(c, S, CH + 10, -60, CW + 60, 170, 12, S.seed + 7, [12, 10, 10], 0, true);
      return;
    }
    if (dial && !fam && !mic) {
      plane(c, S, 1);
      c.fillStyle = '#20150d'; c.fillRect(-60, -40, CW + 120, CH + 80);
      c.fillStyle = '#2d1f13'; for (i = 0; i < 18; i++) { c.fillRect(-60 + i * 60, -40, 3, CH + 80); }
      var dx = 480, dy = 330, R = 300;
      c.fillStyle = '#120c07'; c.beginPath(); c.arc(dx, dy, R + 18, PI, TAU); c.closePath(); c.fill();
      var dg = c.createRadialGradient(dx, dy, 20, dx, dy, R);
      dg.addColorStop(0, 'rgba(255,214,140,' + (0.95 * ga) + ')'); dg.addColorStop(1, 'rgba(210,140,60,' + (0.85 * ga) + ')');
      c.fillStyle = dg; c.beginPath(); c.arc(dx, dy, R, PI, TAU); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(60,34,14,0.9)'; c.lineWidth = 1.5;
      for (i = 0; i <= 40; i++) { var an = PI + i / 40 * PI, l1 = i % 5 ? R - 18 : R - 32; c.beginPath(); c.moveTo(dx + Math.cos(an) * R * 0.97, dy + Math.sin(an) * R * 0.97); c.lineTo(dx + Math.cos(an) * l1, dy + Math.sin(an) * l1); c.stroke(); }
      c.fillStyle = 'rgba(60,34,14,0.95)'; c.font = fnt(13, 'bold', SERIF);
      for (i = 0; i < 7; i++) { var a2 = PI + (i + 0.5) / 7 * PI; c.save(); c.translate(dx + Math.cos(a2) * (R - 62), dy + Math.sin(a2) * (R - 62)); c.rotate(a2 + PI / 2); spaced(c, STATIONS[(i + (S.seed % 3)) % STATIONS.length], 0, 0, 1.5, 'center'); c.restore(); }
      var na = PI + (0.15 + 0.7 * sstep(0, 1, S.u) + Math.sin(S.t * 2.3) * 0.004) * PI;
      c.strokeStyle = '#8f1d14'; c.lineWidth = 3; c.beginPath(); c.moveTo(dx, dy); c.lineTo(dx + Math.cos(na) * (R - 8), dy + Math.sin(na) * (R - 8)); c.stroke();
      c.fillStyle = '#120c07'; c.fillRect(-60, dy, CW + 120, CH);
      c.fillStyle = '#2a1c10'; c.beginPath(); c.arc(dx - 260, dy + 110, 48, 0, TAU); c.arc(dx + 260, dy + 110, 48, 0, TAU); c.fill();
      addGlow(c, dx, dy - 60, 420, [255, 170, 80], 0.2 * ga);
      return;
    }
    /* the room at night: blackout curtain, lamp, the family around the set */
    plane(c, S, 0.45);
    var g = c.createLinearGradient(0, 0, CW, 0); g.addColorStop(0, '#1d1714'); g.addColorStop(1, '#2a211a');
    c.fillStyle = g; c.fillRect(-60, -40, CW + 120, CH + 80);
    c.fillStyle = 'rgba(60,46,34,0.35)'; for (i = 0; i < 22; i++) { for (var j = 0; j < 12; j++) { if ((i + j) % 2) { c.fillRect(-40 + i * 46, j * 46, 3, 3); } } }
    c.fillStyle = '#100c0a'; c.fillRect(60, 60, 200, 260); c.fillStyle = '#1a1310'; for (i = 0; i < 6; i++) { c.fillRect(60 + i * 34, 60, 14, 260); }
    if (mic) {
      /* the studio: baffles, a lamp, the voice at the microphone */
      c.fillStyle = '#231b16'; for (i = 0; i < 14; i++) { c.fillRect(-40 + i * 72, -40, 36, CH + 80); }
      addGlow(c, 700, 120, 60, [255, 70, 50], 0.5 * ga);
      c.fillStyle = '#5a1a14'; c.beginPath(); c.arc(700, 120, 10, 0, TAU); c.fill();
      plane(c, S, 1);
      addGlow(c, 470, 200, 380, [255, 200, 130], 0.22);
      rimmed(c, function (cc) { person(c, 250, 700, 560, 1, { kind: 'man', hg: '', coat: false, sit: true, stoop: 0.15, arm: 'hold' }, cc); }, [12, 10, 9], [236, 196, 146], 2.6, -1.2);
      c.fillStyle = '#16100c'; c.fillRect(-60, 470, CW + 120, 100); c.fillStyle = 'rgba(255,210,150,0.3)'; c.fillRect(-60, 470, CW + 120, 2);
      c.fillStyle = '#0e0c0b'; c.fillRect(506, 250, 6, 300);
      c.strokeStyle = '#0e0c0b'; c.lineWidth = 5; c.beginPath(); c.arc(509, 222, 46, 0, TAU); c.stroke();
      c.fillStyle = '#17130f'; c.beginPath(); c.ellipse(509, 222, 30, 38, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(230,200,150,0.5)'; c.lineWidth = 1.2; for (i = 0; i < 7; i++) { c.beginPath(); c.moveTo(484, 200 + i * 7); c.lineTo(534, 200 + i * 7); c.stroke(); }
      c.strokeStyle = 'rgba(20,18,16,0.9)'; c.lineWidth = 1; for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(509 + Math.cos(i * PI / 2 + 0.7) * 30, 222 + Math.sin(i * PI / 2 + 0.7) * 38); c.lineTo(509 + Math.cos(i * PI / 2 + 0.7) * 46, 222 + Math.sin(i * PI / 2 + 0.7) * 46); c.stroke(); }
      papers(c, 640, 470, 3, S.seed, 0.8);
      return;
    }
    plane(c, S, 0.8);
    c.fillStyle = '#120d0a'; c.fillRect(-60, 420, CW + 120, 200);
    c.fillStyle = '#2a1e14'; c.fillRect(660, 330, 220, 12); c.fillRect(675, 342, 10, 110); c.fillRect(855, 342, 10, 110);
    cathedralRadio(c, 770, 330, 190, ga);
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 700, 330, 360, [255, 170, 80], 0.2 * ga); c.restore();
    c.fillStyle = '#1c1510'; c.fillRect(150, 150, 5, 280); c.beginPath(); c.moveTo(110, 150); c.lineTo(195, 150); c.lineTo(178, 100); c.lineTo(127, 100); c.closePath(); c.fill();
    addGlow(c, 152, 160, 260, [255, 200, 130], 0.28);
    var rimR = [255, 178, 100];
    plane(c, S, 1);
    rimmed(c, function (cc) {
      c.fillStyle = rgba(cc);
      c.beginPath(); c.moveTo(160, CH + 10); c.lineTo(166, 300); c.quadraticCurveTo(170, 262, 214, 258); c.lineTo(236, 262); c.quadraticCurveTo(250, 290, 246, 330); c.lineTo(250, CH + 10); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(214, 420); c.lineTo(214, 386); c.quadraticCurveTo(220, 370, 250, 372); c.lineTo(420, 372); c.quadraticCurveTo(440, 374, 440, 396); c.lineTo(440, 430); c.lineTo(214, 430); c.closePath(); c.fill();
      c.fillRect(210, 420, 240, 80);
    }, [16, 12, 10], rimR, 2, -1);
    rimmed(c, function (cc) { person(c, 262, 506, 300, 1, { kind: 'man', hg: '', coat: false, sit: true, stoop: 0.25, arm: 'lap' }, cc); }, [13, 10, 9], rimR, 2.4, -1);
    rimmed(c, function (cc) { c.fillStyle = rgba(cc); c.fillRect(470, 430, 70, 10); c.fillRect(474, 440, 8, 66); c.fillRect(528, 440, 8, 66); c.fillRect(470, 330, 8, 106); }, [18, 13, 10], rimR, 2, -1);
    rimmed(c, function (cc) { person(c, 486, 506, 250, 1, { kind: 'woman', hg: '', coat: false, sit: true, arm: 'lap' }, cc); }, [15, 11, 10], rimR, 2.2, -1);
    rimmed(c, function (cc) { person(c, 600, 540, 150, 1, { kind: 'child', hg: '', coat: false, sit: true, arm: 'lap' }, cc); }, [14, 11, 10], rimR, 2, -1);
    haze(c, [40, 30, 24], 0.15, 0, CH);
  });

  /* ---- march: columns on the road ---- */
  reg('march', function (c, S) {
    var p = S.p, n = cnt(p.n, 12, 12, 24), mood = pick(p.mood, ['grim', 'victory', 'weary', 'prisoners'], 'grim'), dir = dirOf(p.dir, 1), i;
    var snowOn = on(p.snow), rainOn = on(p.rain) || (mood === 'grim' && !snowOn && p.rain !== false), fl = arr(p.flags), city = on(p.city);
    var mode = mood === 'victory' ? 'day' : (snowOn ? 'day' : (mood === 'weary' ? 'dusk' : 'dawn')), hy = 330, skyH = skyCol(mode, 2), lit = lightOf(mode);
    if (mood === 'grim' || mood === 'prisoners') { skyH = mixc(skyH, [110, 110, 112], 0.6); }
    sky(c, mode, hy + 30);
    if (mood === 'grim' || mood === 'prisoners') { wash(c, [90, 92, 96], 0.45); }
    if (!S.C.cl) {
      S.C.cl = cloudBank('cl', mood === 'victory' ? 'day' : 'dawn', S.seed, false);
      if (city) { S.C.sk = skyline('skyM', S.seed + 1, { hMin: 90, hMax: 210, col: mixc(skyH, [30, 28, 28], 0.6), rim: mixc(lit, skyH, 0.3), style: (mood === 'victory' ? 'euro' : 'ruin'), win: 0, snow: snowOn }); }
    }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 10, 5, 0.7);
    plane(c, S, 0.4);
    if (city) { drawSprite(c, S.C.sk, -180, hy + 30 - 320); c.fillStyle = rgba(mixc(skyH, [30, 28, 28], 0.6)); c.fillRect(-180, hy + 29, CW + 360, 60); }
    else { hills(c, -80, CW + 80, hy + 10, 40, 0.004, S.seed, mixc(skyH, [40, 40, 38], 0.4)); for (i = 0; i < 16; i++) { var tx = -40 + i * 66 + H(S.seed + i) * 30; if (H(S.seed + i * 3) > 0.5) { (snowOn ? bareTree : broadleaf)(c, tx, hillY(tx, hy + 14, 40, 0.004, S.seed) + 6, 60 + H(i) * 30, mixc(skyH, [30, 30, 30], 0.5), S.seed + i); } } }
    haze(c, skyH, 0.35, hy - 80, hy + 40);
    plane(c, S, 0.7);
    var road = snowOn ? [200, 204, 210] : mixc(skyH, [60, 56, 50], 0.6);
    c.fillStyle = rgba(road); c.fillRect(-80, hy + 50, CW + 160, CH);
    c.fillStyle = rgba(shade(road, 0.82)); c.fillRect(-80, hy + 50, CW + 160, 8);
    var col = snowOn ? [30, 30, 34] : [20, 19, 18], rim = mixc(lit, [255, 255, 255], 0.2);
    var sp = { rifle: 'slung', pack: true, hg: 'uk', cad: 0.95, amp: 0.34, stoop: 0 };
    if (mood === 'victory') { sp = { rifle: 'port', hg: 'us', cad: 1.05, amp: 0.4, stoop: 0 }; }
    else if (mood === 'weary') { sp = { rifle: 'slung', hg: 'su', cad: 0.7, amp: 0.26, stoop: 0.45, pack: true }; }
    else if (mood === 'prisoners') { sp = { rifle: 'none', hg: '', cad: 0.6, amp: 0.22, stoop: 0.5, arm: 'down', mix: function (q, k) { var r = H(S.seed + k * 7); q.hg = r < 0.35 ? 'side' : (r < 0.55 ? (snowOn ? 'scarf' : 'flat') : ''); } }; }
    else { sp.stoop = 0.3; sp.cad = 0.75; sp.hg = 'de'; }
    var speed = mood === 'victory' ? 26 : (mood === 'grim' ? 16 : 11), far = Math.ceil(n * 0.55), near = n - far;
    column(c, S, -60, CW + 60, hy + 118, 108, dir, far, sp, mixc(col, skyH, 0.25), mixc(rim, skyH, 0.3), S.seed + 1, speed);
    if (mood === 'prisoners') { column(c, S, -60, CW + 60, hy + 112, 118, dir, 2, { rifle: 'slung', hg: snowOn ? 'ushanka' : 'us', cad: 0.6, amp: 0.24 }, mixc(col, skyH, 0.2), rim, S.seed + 91, speed); }
    haze(c, skyH, 0.12, hy, CH);
    plane(c, S, 1.1);
    column(c, S, -80, CW + 80, CH - 12, 170, dir, Math.max(1, near), sp, col, rim, S.seed + 2, speed * 1.2);
    if (fl.length) { for (i = 0; i < Math.min(2, fl.length); i++) { if (typeof fl[i] === 'string') { var fx = ((0.3 + i * 0.35 + dir * S.t * speed * 1.2 / (CW + 160)) % 1 + 1) % 1 * (CW + 160) - 80; c.fillStyle = rgba(col); c.fillRect(fx, CH - 300, 4, 290); flag(c, S, fl[i], fx + 4, CH - 300, 110, 0, { dir: -dir, seed: i }); } } }
    if (mood === 'victory') { plane(c, S, 1.3); crowd(c, S, CH + 30, -60, CW + 60, 130, 14, S.seed + 9, [14, 12, 11], 1); }
    if (rainOn) { rain(c, S, 170, -0.15, 0.3, 18, S.seed); }
    if (snowOn) { snowfall(c, S, 170, 0.5 * dir, 0.8, 1.7, S.seed); }
  });

  /* ---- winter: the snowbound front ---- */
  reg('winter', function (c, S) {
    var p = S.p, n = cnt(p.n, 6, 6, 16), dir = dirOf(p.dir, 1), bliz = on(p.blizzard), ski = on(p.ski), forest = on(p.forest) || p.forest == null, fires = cnt(p.fires, 0, 1, 4), ntank = cnt(p.tanks, 0, 2, 4), rifles = p.rifles !== false, i;
    var hy = 300, skyH = [196, 200, 206];
    sky(c, 'day', hy); wash(c, [170, 176, 186], 0.35);
    if (!S.C.cl) { S.C.cl = cloudBank('cl', 'day', S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 0, 4, 0.5);
    plane(c, S, 0.3); hills(c, -80, CW + 80, hy + 10, 30, 0.005, S.seed, [168, 172, 180]);
    if (forest) { for (i = 0; i < 44; i++) { var tx = -60 + i * 25 + H(S.seed + i) * 14; if (N1(i * 0.3, S.seed) < 0.3) { continue; } pine(c, tx, hillY(tx, hy + 16, 30, 0.005, S.seed) + 8, 40 + H(i) * 40, [120, 128, 138]); } }
    haze(c, skyH, 0.4, hy - 60, hy + 40);
    plane(c, S, 0.6);
    c.fillStyle = '#d9dde2'; c.fillRect(-100, hy + 40, CW + 200, CH);
    c.fillStyle = 'rgba(140,152,170,0.35)'; for (i = 0; i < 9; i++) { c.beginPath(); c.ellipse(H(S.seed + i * 3) * CW, hy + 70 + H(S.seed + i * 5) * 190, 110 + H(i) * 80, 7, 0, 0, TAU); c.fill(); }
    if (forest) { for (i = 0; i < 9; i++) { var bx = 40 + i * 118 + H(S.seed + i * 9) * 40; if (H(S.seed + i * 4) > 0.55) { birch(c, S, bx, hy + 90, 180 + H(i) * 60, [220, 222, 226], [40, 42, 46], S.seed + i); } else { pine(c, bx, hy + 92, 150 + H(i) * 60, [44, 50, 56]); } } }
    for (i = 0; i < ntank; i++) { var tkx = ((200 + i * 330 + dir * S.t * 10) % (CW + 300) + CW + 300) % (CW + 300) - 150; tank(c, S, tkx, hy + 118, 170, i % 2 ? 'panzer' : 't34', dir, { col: [40, 42, 46], rim: [236, 238, 242], snow: true, tread: S.t * 0.5 * dir }); }
    for (i = 0; i < fires; i++) {
      var fx = 160 + i * 250 + H(S.seed + i) * 60, fy = hy + 150 + (i % 2) * 30;
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, fx, fy - 10, 140, [255, 150, 70], 0.3); c.restore();
      flames(c, S, fx, fy, 30, 34, S.seed + i, 1);
      smoke(c, S, fx, fy - 30, 14, 160, { seed: S.seed + i, col: [120, 124, 130], a: 0.45, lean: 60 * dir, rate: 0.05, n: 9 });
      for (var k = 0; k < 3; k++) { var hx = fx + (k - 1) * 44 + (k === 1 ? 0 : 0); rimmed(c, (function (xx, kk) { return function (cc) { person(c, xx, fy + 10 + (kk === 1 ? 14 : 0), 76, kk ? -1 : 1, { kind: 'soldier', hg: kk === 2 ? 'ushanka' : 'scarf', coat: true, stoop: 0.6, arm: 'reach' }, cc); }; })(hx, k), [26, 24, 26], [255, 170, 100], k ? -1.4 : 1.4, -0.6); }
    }
    haze(c, skyH, 0.15, hy, CH);
    if (ski) { plane(c, S, 0.85); for (i = 0; i < 40; i++) { var dtx = -80 + i * 28; pine(c, dtx, CH - 70, 170 + H(S.seed + i * 3) * 90, [36, 42, 48]); } c.fillStyle = '#2a3036'; c.fillRect(-80, CH - 110, CW + 160, 50); c.fillStyle = '#d9dde2'; c.fillRect(-80, CH - 72, CW + 160, 80); }
    plane(c, S, 1.05);
    var sp = ski ? { hg: 'scarf', coat: true, rifle: rifles ? 'slung' : 'none', cad: 0.7, amp: 0.3, stoop: 0.35 } : { rifle: rifles ? 'slung' : 'none', cad: bliz ? 0.55 : 0.68, amp: 0.26, stoop: bliz ? 0.6 : 0.4, pack: true, mix: function (q, k) { var r = H(S.seed + k * 5); q.hg = r < 0.4 ? 'ushanka' : (r < 0.75 ? 'scarf' : 'su'); } };
    var colS = ski ? [226, 228, 232] : [30, 32, 36], rimS = ski ? [120, 128, 140] : [236, 238, 242];
    column(c, S, -60, CW + 60, CH - 40, ski ? 120 : 150, dir, n, sp, colS, rimS, S.seed + 3, bliz ? 9 : 14);
    if (ski) {
      c.strokeStyle = 'rgba(60,64,70,0.8)'; c.lineWidth = 2;
      for (i = 0; i < n; i++) { var kx = ((i / n) + (S.t * 14 * dir) / (CW + 120)) % 1; kx = (kx + 1) % 1 * (CW + 120) - 60; c.beginPath(); c.moveTo(kx - 60, CH - 38); c.lineTo(kx + 70, CH - 38); c.stroke(); c.beginPath(); c.moveTo(kx + 20 * dir, CH - 100); c.lineTo(kx + 40 * dir, CH - 40); c.stroke(); }
    }
    if (bliz) { blizzard(c, S, 260, dir, 0.55, S.seed); wash(c, [220, 226, 232], 0.18); }
    snowfall(c, S, bliz ? 220 : 110, dir * (bliz ? 2 : 0.5), 0.8, 1.8, S.seed + 5);
  });

  /* ---- desert: North Africa ---- */
  reg('desert', function (c, S) {
    var p = S.p, night = on(p.night), nt = cnt(p.tanks, 3, 3, 8), ntr = cnt(p.trucks, 0, 2, 6), dust = on(p.dust), wireOn = on(p.wire), guns = cnt(p.guns, 0, 3, 8), i;
    var mode = night ? 'night' : 'day', hy = 300, skyH = night ? [34, 32, 40] : [226, 208, 176], lit = night ? [255, 196, 130] : [255, 240, 210];
    sky(c, mode, hy);
    if (night) { stars(c, S, 120, hy, S.seed); moon(c, 200, 80, 14, 0.9); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 480, hy + 10, 560, [255, 190, 120], guns ? 0.16 + 0.05 * H2(3, S.f) : 0.06); c.restore(); } else { wash(c, [230, 200, 150], 0.35); addGlow(c, 680, 90, 220, [255, 240, 210], 0.5); c.fillStyle = 'rgba(255,248,230,0.9)'; c.beginPath(); c.arc(680, 90, 22, 0, TAU); c.fill(); }
    var bar = 0;
    if (night && guns) {
      for (i = 0; i < 6; i++) { var fq = fract(S.t * 0.9 + H(S.seed + i * 3)); if (fq < 0.1) { bar = Math.max(bar, 1 - fq / 0.1); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 80 + i * 160, hy, 200, [255, 210, 150], 0.45 * (1 - fq / 0.1)); c.restore(); } }
    }
    plane(c, S, 0.3);
    var esc = night ? [22, 20, 26] : [176, 150, 116];
    c.fillStyle = rgba(esc); c.beginPath(); c.moveTo(-80, hy + 10); c.lineTo(-80, hy - 22); c.lineTo(260, hy - 26); c.lineTo(300, hy - 8); c.lineTo(620, hy - 12); c.lineTo(660, hy - 34); c.lineTo(1040, hy - 36); c.lineTo(1040, hy + 10); c.closePath(); c.fill();
    haze(c, skyH, 0.4, hy - 50, hy + 20);
    plane(c, S, 0.55);
    var sand = night ? [62, 54, 52] : [198, 170, 126];
    hills(c, -100, CW + 100, hy + 40, 24, 0.006, S.seed, sand);
    for (i = 0; i < ntr; i++) {
      var trx = ((i * 260 + S.t * 22) % (CW + 300) + CW + 300) % (CW + 300) - 150, try_ = hy + 64;
      if (!night) { smoke(c, S, trx - 70, try_ - 4, 26, 90, { seed: S.seed + i, col: [196, 170, 128], lit: [236, 214, 176], lean: -140, a: 0.6, rate: 0.1, n: 10 }); }
      truck(c, trx, try_, 110, 1, night ? [12, 12, 14] : [60, 50, 40], lit, 0);
    }
    haze(c, skyH, 0.15, hy, CH);
    plane(c, S, 0.85);
    hills(c, -120, CW + 120, hy + 110, 18, 0.004, S.seed + 5, shade(sand, 0.92));
    for (i = 0; i < nt; i++) {
      var k = i % 2 ? 'sherman' : 'panzer', dd = i % 2 ? -1 : 1, L = 170 + (i % 3) * 30, tx = ((i * 0.618 % 1) * (CW + 400) + dd * S.t * L * 0.05) % (CW + 400);
      tx = (tx + CW + 400) % (CW + 400) - 200;
      var ty = hy + 150 + (i % 3) * 36;
      if (dust || !night) { smoke(c, S, tx - dd * L * 0.55, ty - 8, L * 0.18, L * 0.7, { seed: S.seed + i * 3, col: night ? [60, 54, 50] : [200, 176, 134], lit: night ? [120, 100, 80] : [240, 222, 190], lean: -dd * L * 0.9, a: dust ? 0.65 : 0.35, rate: 0.09, n: 11 }); }
      tank(c, S, tx, ty, L, k, dd, { col: night ? [12, 11, 12] : [50, 42, 34], rim: lit, lx: -dd, tread: S.t * 0.5 * dd });
    }
    plane(c, S, 1.2);
    for (i = 0; i < guns; i++) {
      var gx = 120 + i * (760 / Math.max(1, guns - 1 || 1)), fire = fract(S.t * 0.8 + i / Math.max(1, guns) + H(S.seed + i * 3) * 0.2);
      fieldGun(c, S, gx, CH - 30, 150, 1, night ? [12, 11, 12] : [44, 38, 32], night ? (fire < 0.15 ? [255, 214, 160] : [150, 124, 96]) : lit, 1 - fire);
      if (fire < 0.12 && night) { addGlow(c, gx + 80, CH - 110, 200, [255, 210, 150], 0.4 * (1 - fire / 0.12)); }
    }
    if (wireOn) { wire(c, -40, CW + 40, CH - 6, 70, S.seed, night ? [16, 14, 16] : [60, 50, 40]); }
    if (dust) { wash(c, [210, 180, 140], night ? 0.06 : 0.14); }
    if (bar) { wash(c, [255, 220, 170], 0.1 * bar); }
  });

  /* ---- ruins: the morning after ---- */
  reg('ruins', function (c, S) {
    var p = S.p, mode = skyMode(p.skyMode, 'dawn'), sm = p.smoke == null ? true : on(p.smoke), n = cnt(p.n, 2, 2, 8), snowOn = on(p.snow), rainOn = on(p.rain), lm = lmName(p.landmark), i;
    var hy = 360, skyH = skyCol(mode, 2), lit = lightOf(mode);
    sky(c, mode, hy + 40);
    if (mode === 'night') { stars(c, S, 50, hy, S.seed); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, false); S.C.far = skyline('skyF', S.seed + 1, { hMin: 50, hMax: 140, col: mixc(skyH, [30, 28, 30], 0.45), style: 'ruin' }); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 0, 3, 0.6);
    plane(c, S, 0.3); drawSprite(c, S.C.far, -180, hy + 20 - 320);
    if (lm) { landmark(c, lm, 520, hy + 22, (LMH[lm] || 220) * 0.9, mixc(skyH, [26, 24, 26], 0.55), null, { ruin: true }); }
    haze(c, skyH, 0.4, hy - 120, hy + 20);
    if (sm) { for (i = 0; i < 3; i++) { smoke(c, S, 150 + i * 330 + H(S.seed + i) * 60, hy, 40, 330, { seed: S.seed + i * 5, col: mixc(skyH, [40, 38, 38], 0.6), lit: mixc(lit, [80, 70, 60], 0.3), lean: 120, a: 0.7, rate: 0.02, lx: -0.6, ly: -0.6 }); } }
    plane(c, S, 0.65);
    var wallC = mixc(skyH, [24, 22, 22], 0.75), rimW = mixc(lit, skyH, 0.3);
    for (i = 0; i < 5; i++) { var wx = -60 + i * 220 + H(S.seed + i * 3) * 60, wh = 140 + H(S.seed + i * 7) * 130; gutted(c, wx, hy + 70, 120 + H(i) * 70, wh, S.seed + i, wallC, rimW); if (H(S.seed + i * 11) > 0.5) { c.fillStyle = rgba(wallC); c.fillRect(wx + 150, hy + 70 - wh * 1.1, 12, wh * 1.1); } }
    c.fillStyle = rgba(wallC); c.fillRect(-80, hy + 68, CW + 160, CH);
    haze(c, skyH, 0.12, hy, CH);
    plane(c, S, 1);
    var fg = [14, 12, 12];
    for (i = 0; i < 4; i++) { rubble(c, -60 + i * 270, 230 + i * 270, CH - 20, 70 + H(S.seed + i * 5) * 50, S.seed + i * 3, fg, mixc(lit, [0, 0, 0], 0.35)); }
    c.fillStyle = rgba(fg); c.fillRect(-60, CH - 22, CW + 120, 40);
    for (i = 0; i < n; i++) {
      var sx = 170 + ((i * 0.618 + H(S.seed + i) * 0.2) % 1) * 640, kind = i % 3 === 0 ? 'woman' : (i % 3 === 1 ? 'man' : 'child');
      (function (xx, kk, idx) {
        rimmed(c, function (cc) { person(c, xx, CH - 60 - (idx % 2) * 18, kk === 'child' ? 80 : 128, idx % 2 ? -1 : 1, { kind: kk, coat: true, stoop: kk === 'man' ? 0.55 : 0.25, walk: idx % 2 ? fract(S.t * 0.35 + idx * 0.3) : null, amp: 0.2, arm: kk === 'woman' ? 'carry' : 'down', bag: kk === 'woman' ? 'case' : (kk === 'man' ? 'bundle' : '') }, cc); }, [12, 10, 10], mixc(lit, [255, 255, 255], 0.1), -1.3, -1);
      })(sx, kind, i);
    }
    if (rainOn) { rain(c, S, 150, -0.1, 0.3, 16, S.seed); }
    if (snowOn) { snowfall(c, S, 150, 0.3, 0.75, 1.6, S.seed); }
  });

  /* ---- train: steam on the line; grim is the deportation protocol (R23) ---- */
  reg('train', function (c, S) {
    var p = S.p, grim = on(p.grim), snowOn = on(p.snow), night = on(p.night), dir = dirOf(p.dir, 1), kind = pick(p.kind, ['freight', 'passenger', 'armoured'], 'freight'), i;
    if (grim) {
      /* near-darkness, silence, an empty track going away into fog */
      var gy = 300;
      c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, CW, CH);
      var fgG = c.createLinearGradient(0, 120, 0, 330); fgG.addColorStop(0, 'rgba(60,62,68,0)'); fgG.addColorStop(1, 'rgba(60,62,68,0.55)');
      plane(c, S, 0.4); c.fillStyle = fgG; c.fillRect(-60, 100, CW + 120, 240);
      c.fillStyle = 'rgba(34,34,38,0.9)'; for (i = 0; i < 8; i++) { var px = 60 + i * 120; c.fillRect(px, gy - 90 - H(S.seed + i) * 30, 4, 100); }
      c.fillStyle = 'rgba(28,28,32,0.8)'; c.fillRect(640, gy - 36, 120, 34);
      plane(c, S, 1);
      c.fillStyle = '#141416'; c.beginPath(); c.moveTo(-80, CH); c.lineTo(470, gy); c.lineTo(490, gy); c.lineTo(1040, CH); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(30,28,26,0.95)'; c.lineWidth = 1;
      for (i = 0; i < 26; i++) { var k = Math.pow(i / 26, 2.2), yy = gy + (CH - gy) * k, hw = 20 + 560 * k; c.lineWidth = 1 + k * 6; c.beginPath(); c.moveTo(480 - hw, yy); c.lineTo(480 + hw, yy); c.stroke(); }
      c.strokeStyle = 'rgba(120,122,130,0.55)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(476, gy); c.lineTo(140, CH + 10); c.moveTo(484, gy); c.lineTo(820, CH + 10); c.stroke();
      haze(c, [50, 52, 58], 0.3, gy - 60, gy + 30);
      if (snowOn || p.snow == null) { snowfall(c, S, 90, 0.2, 0.55, 1.4, S.seed); }
      wash(c, [0, 0, 0], 0.2);
      return;
    }
    var mode = night ? 'night' : (snowOn ? 'day' : 'dusk'), hy = 330, skyH = skyCol(mode, 2), lit = lightOf(mode);
    sky(c, mode, hy);
    if (night) { stars(c, S, 70, hy, S.seed); moon(c, 760, 80, 16, 0.9); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 10, 4, 0.7);
    plane(c, S, 0.35); hills(c, -80, CW + 80, hy, 40, 0.004, S.seed, mixc(skyH, snowOn ? [200, 204, 210] : [40, 38, 36], 0.55));
    haze(c, skyH, 0.3, hy - 60, hy + 20);
    plane(c, S, 0.8);
    var ground = snowOn ? [214, 218, 224] : (night ? [40, 42, 50] : mixc(skyH, [40, 36, 30], 0.7)), ty = 404;
    if (night) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 760, 80, 420, [150, 160, 190], 0.14); c.restore(); }
    c.fillStyle = rgba(ground); c.fillRect(-100, hy + 20, CW + 200, CH);
    c.fillStyle = rgba(shade(ground, 0.8)); c.beginPath(); c.moveTo(-100, ty + 6); c.lineTo(CW + 100, ty + 6); c.lineTo(CW + 100, ty + 40); c.lineTo(-100, ty + 60); c.closePath(); c.fill();
    c.strokeStyle = rgba(night ? [60, 60, 66] : [30, 28, 26]); c.lineWidth = 2; c.beginPath(); c.moveTo(-100, ty + 2); c.lineTo(CW + 100, ty + 2); c.stroke();
    for (i = 0; i < 8; i++) { var tpx = i * 150 + 20; c.fillStyle = rgba(night ? [8, 8, 10] : [30, 28, 26]); c.fillRect(tpx, ty - 150, 4, 152); c.fillRect(tpx - 14, ty - 146, 32, 3); }
    c.strokeStyle = rgba(night ? [8, 8, 10] : [30, 28, 26], 0.7); c.lineWidth = 1; c.beginPath(); for (i = 0; i < 7; i++) { c.moveTo(i * 150 + 22, ty - 144); c.quadraticCurveTo(i * 150 + 97, ty - 130, i * 150 + 172, ty - 144); } c.stroke();
    var L = 300, speed = 46, nW = 5;
    var headX = dir > 0 ? 360 + S.t * speed : 600 - S.t * speed;
    var col = night ? [10, 10, 12] : [22, 20, 20], rimT = mixc(lit, [255, 255, 255], 0.1);
    var pl = [], q;
    for (q = 0; q < 14; q++) { pl.push(headX + dir * L * 0.39 - dir * q * 34 - dir * S.t * 0, ty - L * 0.29 - q * 9 - Math.sin(q * 0.8 + S.t * 3) * 4 - q * q * 0.6); }
    smokeTrail(c, S, pl, 9, 46, night ? [70, 72, 80] : [112, 108, 106], rimT, 0.85, S.seed);
    loco(c, headX, ty, L, dir, col, rimT, S.t * 1.6, night ? 0.9 : 0);
    for (i = 0; i < nW; i++) { wagon(c, headX - dir * (L * 0.5 + L * 0.52 * (i + 0.5)), ty, L, kind, col, rimT, night && kind === 'passenger' ? 0.85 : 0); }
    if (snowOn) { snowfall(c, S, 140, -0.4 * dir, 0.75, 1.6, S.seed); }
  });
  /* ---- landing: the assault from the sea ---- */
  function hedgehog(c, x, y, s, col) {
    c.strokeStyle = rgba(col); c.lineWidth = Math.max(1.5, s * 0.1); c.lineCap = 'square'; c.beginPath();
    c.moveTo(x - s * 0.5, y); c.lineTo(x + s * 0.4, y - s * 0.9); c.moveTo(x + s * 0.5, y); c.lineTo(x - s * 0.4, y - s * 0.9); c.moveTo(x - s * 0.1, y - s); c.lineTo(x + s * 0.05, y + s * 0.05); c.stroke(); c.lineCap = 'butt';
  }
  reg('landing', function (c, S) {
    var p = S.p, night = on(p.night), n = cnt(p.craft, 4, 4, 9), cliff = on(p.cliff), jung = on(p.jungle), trc = on(p.tracers), smk = p.smoke == null ? true : on(p.smoke), obst = p.obstacles == null ? !jung : on(p.obstacles), i;
    var beach = pick(p.beach, ['sand', 'shingle', 'volcanic'], jung ? 'sand' : 'sand'), mode = night ? 'night' : 'dawn', hy = 240, skyH = skyCol(mode, 2), lit = lightOf(mode);
    if (!night) { skyH = mixc(skyH, [150, 150, 150], 0.4); }
    sky(c, mode, hy); if (!night) { wash(c, [140, 140, 140], 0.25); } else { stars(c, S, 40, hy, S.seed); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', night ? 'night' : 'dawn', S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, -10, 4, 0.6);
    if (night) { for (i = 0; i < 2; i++) { var fk = fract(S.t / 6 + i * 0.5), fx = 300 + i * 320, fy = 60 + fk * 140; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, fx, fy, 300, [255, 226, 170], 0.2 * (1 - fk * 0.5)); glow(c, fx, fy, 14, [255, 246, 220], 0.9); c.restore(); } }
    /* the far shore: bluffs, cliff, jungle or a volcanic cone */
    plane(c, S, 0.35);
    var land = night ? [22, 22, 26] : mixc(skyH, [50, 52, 44], 0.55), sx0 = 200;
    c.fillStyle = rgba(land); c.beginPath(); c.moveTo(sx0, hy + 70);
    if (cliff) { c.lineTo(sx0 + 20, hy - 30); for (i = 0; i <= 14; i++) { c.lineTo(sx0 + 30 + i * 60, hy - 40 - H(S.seed + i) * 14); } c.lineTo(CW + 80, hy - 40); }
    else if (beach === 'volcanic') { c.lineTo(sx0 + 20, hy); c.lineTo(sx0 + 140, hy - 130); c.lineTo(sx0 + 200, hy - 136); c.lineTo(sx0 + 330, hy - 10); for (i = 0; i <= 10; i++) { c.lineTo(sx0 + 340 + i * 60, hy - 6 - H(S.seed + i) * 10); } c.lineTo(CW + 80, hy - 8); }
    else { for (i = 0; i <= 16; i++) { c.lineTo(sx0 + i * 55, hy - 18 - fbm1(i * 0.5, S.seed) * 40); } c.lineTo(CW + 80, hy - 30); }
    c.lineTo(CW + 80, hy + 70); c.closePath(); c.fill();
    if (cliff) { c.fillStyle = rgba(mixc(land, [200, 196, 180], night ? 0.1 : 0.3)); for (i = 0; i < 14; i++) { c.fillRect(sx0 + 40 + i * 58, hy - 36, 6 + H(i) * 10, 60 + H(i * 3) * 30); } }
    if (jung) { for (i = 0; i < 14; i++) { palm(c, S, sx0 + 30 + i * 55 + H(S.seed + i) * 20, hy - 10, 70 + H(S.seed + i * 3) * 50, shade(land, 0.7), S.seed + i, 1); } }
    var sand = beach === 'volcanic' ? [40, 38, 38] : (beach === 'shingle' ? [120, 118, 112] : [176, 162, 128]);
    if (night) { sand = shade(sand, 0.35); }
    c.fillStyle = rgba(sand); c.beginPath(); c.moveTo(sx0 - 30, hy + 70); c.lineTo(sx0 + 10, hy + 26); c.lineTo(CW + 80, hy + 18); c.lineTo(CW + 80, hy + 70); c.closePath(); c.fill();
    if (obst) { for (i = 0; i < 16; i++) { var ox = sx0 + 40 + i * 50 + H(S.seed + i * 7) * 20, oy = hy + 44 + H(S.seed + i * 3) * 16; if (i % 3) { hedgehog(c, ox, oy, 14, shade(land, 0.5)); } else { c.fillStyle = rgba(shade(land, 0.5)); c.save(); c.translate(ox, oy); c.rotate(-0.4); c.fillRect(-1.5, -20, 3, 20); c.restore(); } } }
    if (smk) {
      for (i = 0; i < 3; i++) { smoke(c, S, sx0 + 150 + i * 220, hy + 10, 30, 190, { seed: S.seed + i * 3, col: mixc(skyH, [50, 48, 46], 0.6), lit: mixc(lit, skyH, 0.4), lean: -140, a: 0.7, rate: 0.03, lx: -0.5, ly: -0.8 }); }
      for (i = 0; i < 2; i++) { var cyc = S.t * 0.4 + H(S.seed + i * 5), age = fract(cyc) * 2.5; blast(c, S, sx0 + 100 + H(Math.floor(cyc) * 7 + i) * 600, hy + 20, 26, age, S.seed + i); }
    }
    if (trc) { for (i = 0; i < 3; i++) { tracers(c, S, sx0 + 200 + i * 200, hy - 4, 100 + i * 250, CH - 40, 6, S.seed + i, [255, 180, 120], 30); } }
    /* open sea to the left: the bombarding fleet */
    plane(c, S, 0.3);
    for (i = 0; i < 2; i++) { var wx = 30 + i * 110; ship(c, S, wx, hy + 2, 110, 'warship', 1, { col: mixc(skyH, [20, 20, 22], 0.6), wake: false }); var fq = fract(S.t * 0.4 + i * 0.5); if (fq < 0.06) { muzzle(c, wx + 50, hy - 8, -0.1, 10, 1 - fq / 0.06); addGlow(c, wx + 50, hy - 8, 80, [255, 200, 140], 0.4 * (1 - fq / 0.06)); } }
    haze(c, skyH, 0.3, hy - 60, hy + 40);
    plane(c, S, 0.8);
    sea(c, S, hy + 64, { top: mixc(skyH, [60, 64, 70], 0.5), bot: night ? [8, 10, 14] : [30, 36, 42], hi: mixc(lit, [255, 255, 255], 0.3), lx: -1, rough: 0.8, speed: 20 });
    c.strokeStyle = 'rgba(230,232,236,0.5)'; c.lineWidth = 2; c.beginPath(); for (i = 0; i < 12; i++) { var sfx = sx0 + i * 70 + Math.sin(S.t * 2 + i) * 6; c.moveTo(sfx, hy + 66); c.lineTo(sfx + 46, hy + 64); } c.stroke();
    /* the craft, far to near, ramps up until the last yards */
    var col = night ? [10, 10, 12] : [30, 32, 34], rim = mixc(lit, [255, 255, 255], 0.2);
    for (i = 0; i < n; i++) {
      var d = n === 1 ? 0.8 : 0.1 + 0.9 * (i / (n - 1)), prog = fract(S.u * 0.35 + H(S.seed + i) * 0.3);
      var L = 70 + d * 250, y = hy + 84 + d * d * 200 - prog * 20 * (1 - d), x = 80 + ((i * 0.53 + H(S.seed + i * 9) * 0.25) % 1) * 660 + prog * 140;
      lcvp(c, S, x, y, L, 1, col, rim, S.seed + i, d < 0.2 && prog > 0.8);
    }
  });

  /* ---- deck: a carrier's flight deck or a battleship's quarterdeck ---- */
  reg('deck', function (c, S) {
    var p = S.p, kind = pick(p.kind, ['carrier', 'battleship'], p.table ? 'battleship' : 'carrier'), table = on(p.table), crowdOn = on(p.crowd), np = cnt(p.planes, kind === 'carrier' ? 5 : 0, 5, 14), guns = on(p.guns) || (kind === 'battleship' && p.guns == null), i;
    var mode = 'day', hy = 200, skyH = [190, 188, 180], lit = [240, 236, 226];
    sky(c, mode, hy);
    if (!S.C.cl) { S.C.cl = cloudBank('cl', 'day', S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 0, 5, 0.7);
    plane(c, S, 0.3);
    sea(c, S, hy, { top: [120, 126, 130], bot: [60, 66, 72], hi: [240, 240, 236], lx: -1, rough: 0.3, rows: 18 });
    if (kind === 'carrier') {
      plane(c, S, 0.8);
      var dk = [92, 86, 76];
      c.fillStyle = rgba(dk); c.beginPath(); c.moveTo(420, hy + 20); c.lineTo(560, hy + 20); c.lineTo(1100, CH + 40); c.lineTo(-140, CH + 40); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(230,226,210,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(490, hy + 20); c.lineTo(480, CH + 40); c.stroke();
      c.strokeStyle = 'rgba(40,36,30,0.5)'; c.lineWidth = 1; for (i = 0; i < 16; i++) { var k = Math.pow(i / 16, 1.8), yy = hy + 20 + k * (CH + 20 - hy), hw = 70 + k * 560; c.beginPath(); c.moveTo(490 - hw, yy); c.lineTo(490 + hw, yy); c.stroke(); }
      c.fillStyle = '#2a2a2c'; c.fillRect(640, hy - 110, 90, 150); c.fillRect(650, hy - 160, 50, 55); c.fillRect(666, hy - 210, 6, 60); c.fillRect(640, hy - 185, 70, 4);
      c.fillStyle = 'rgba(240,236,226,0.4)'; c.fillRect(640, hy - 110, 3, 150);
      for (i = 0; i < np; i++) {
        var pk = 1 - i / Math.max(1, np), px = 490 + (i % 2 ? 1 : -1) * (40 + pk * 200) * 0.9, py = hy + 40 + pk * pk * 270, ps = 40 + pk * 170;
        c.save(); c.translate(px, py); c.scale(1, 0.55); planeTop(c, S, 0, 0, ps, 'zero', -PI / 2, [30, 30, 32], lit); c.restore();
      }
      var tk = fract(S.u * 1.2);
      c.save(); c.translate(490, lerp(hy + 60, hy - 60, tk)); c.scale(1, 0.5); planeTop(c, S, 0, 0, lerp(70, 40, tk), 'zero', -PI / 2, [26, 26, 28], lit); c.restore();
      for (i = 0; i < 5; i++) { person(c, 300 + i * 90, CH - 20 - (i % 2) * 30, 90 + (i % 2) * 10, i % 2 ? 1 : -1, { kind: 'man', hg: 'flat', coat: false, arm: i === 2 ? 'raise' : 'down', walk: i % 2 ? fract(S.t * 0.8 + i * 0.3) : null }, [26, 24, 24]); }
    } else {
      plane(c, S, 0.6);
      c.fillStyle = '#3a3634'; c.fillRect(600, hy - 150, 200, 200); c.fillRect(640, hy - 220, 100, 80); c.fillRect(686, hy - 300, 8, 90);
      c.fillStyle = 'rgba(240,236,226,0.35)'; c.fillRect(600, hy - 150, 3, 200);
      if (crowdOn) { crowd(c, S, hy - 100, 600, 800, 30, 10, S.seed + 3, [30, 28, 28], 0, false); crowd(c, S, hy - 20, 590, 820, 32, 11, S.seed + 5, [28, 26, 26], 0, false); flag(c, S, 'us', 690, hy - 300, 60, 0, { seed: 3 }); }
      plane(c, S, 0.85);
      var tdk = [124, 108, 82];
      c.fillStyle = rgba(tdk); c.beginPath(); c.moveTo(-100, hy + 60); c.lineTo(CW + 100, hy + 40); c.lineTo(CW + 100, CH + 40); c.lineTo(-100, CH + 40); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(60,48,34,0.35)'; c.lineWidth = 1; for (i = 0; i < 40; i++) { c.beginPath(); c.moveTo(-100 + i * 30, hy + 60 - i * 0.5); c.lineTo(-400 + i * 45, CH + 40); c.stroke(); }
      if (guns) {
        c.fillStyle = '#2b2927'; c.beginPath(); c.moveTo(-60, hy + 150); c.lineTo(250, hy + 130); c.lineTo(280, hy + 60); c.lineTo(-60, hy + 40); c.closePath(); c.fill();
        c.fillStyle = 'rgba(240,236,226,0.3)'; c.fillRect(-60, hy + 40, 330, 3);
        for (i = 0; i < 3; i++) { c.fillStyle = '#242220'; c.save(); c.translate(260, hy + 80 + i * 18); c.rotate(-0.08); c.fillRect(0, -6, 420, 12); c.fillRect(380, -8, 40, 16); c.restore(); }
      }
      if (crowdOn) { crowd(c, S, hy + 140, 300, 900, 60, 16, S.seed + 7, [40, 36, 34], 0, false); }
      if (table) {
        plane(c, S, 1);
        c.fillStyle = '#23321f'; c.fillRect(380, 360, 230, 16); c.fillStyle = '#1a2417'; c.fillRect(385, 376, 220, 60); c.fillStyle = '#141a12'; c.fillRect(392, 436, 8, 60); c.fillRect(590, 436, 8, 60);
        c.fillStyle = '#e4dcc6'; c.fillRect(430, 356, 60, 8); c.fillRect(510, 355, 60, 8);
        for (i = 0; i < 4; i++) { rimmed(c, (function (xx, k) { return function (cc) { person(c, xx, 520, 200, 1, { kind: 'man', hg: k < 2 ? 'tophat' : 'cap', coat: true, arm: 'down' }, cc); }; })(250 + i * 36, i), [20, 18, 18], lit, -1.4, -1); }
        for (i = 0; i < 4; i++) { rimmed(c, (function (xx) { return function (cc) { person(c, xx, 520, 205, -1, { kind: 'man', hg: 'cap', coat: false, arm: 'down' }, cc); }; })(660 + i * 40), [24, 22, 20], lit, 1.4, -1); }
      }
      for (i = 0; i < np; i++) { var fp = fract(S.t * 0.06 + i * 0.07), fx = lerp(-120, CW + 120, fp) - (i % 3) * 60, fy = 40 + (i % 3) * 26 + Math.floor(i / 3) * 12; planeSide(c, S, fx, fy, 50, i % 2 ? 'b29' : 'zero', 1, 0, { col: [40, 40, 44], rim: lit }); }
    }
  });

  /* ---- barricade: uprisings and street fighting ---- */
  reg('barricade', function (c, S) {
    var p = S.p, fires = lvl(p.fires, 1, 3), n = cnt(p.n, 5, 5, 10), fl = arr(p.flags), ruinsOn = on(p.ruins), i;
    var mode = fires >= 2 ? 'red' : 'dusk', skyH = skyCol(mode, 2), lit = [255, 150, 80], vx = 480, vy = 250;
    sky(c, mode, 330);
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, true); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, -40, 4, 0.7);
    plane(c, S, 0.5);
    var bcol = [22, 18, 18], wallL = [28, 22, 20], wallR = [34, 26, 22];
    c.fillStyle = rgba(wallL); c.beginPath(); c.moveTo(-60, -40); c.lineTo(vx - 90, vy - 150); c.lineTo(vx - 90, vy + 60); c.lineTo(-60, CH + 40); c.closePath(); c.fill();
    c.fillStyle = rgba(wallR); c.beginPath(); c.moveTo(CW + 60, -40); c.lineTo(vx + 90, vy - 150); c.lineTo(vx + 90, vy + 60); c.lineTo(CW + 60, CH + 40); c.closePath(); c.fill();
    if (ruinsOn) { c.fillStyle = rgba(skyH); c.beginPath(); c.moveTo(-60, -40); c.lineTo(180, 60); c.lineTo(120, 20); c.lineTo(60, 80); c.lineTo(-60, 40); c.closePath(); c.fill(); c.beginPath(); c.moveTo(CW + 60, -40); c.lineTo(760, 70); c.lineTo(830, 30); c.lineTo(870, 90); c.lineTo(CW + 60, 60); c.closePath(); c.fill(); }
    c.fillStyle = rgba(bcol); c.fillRect(vx - 90, vy - 40, 180, 100);
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, vx, vy + 40, 360, [255, 130, 60], 0.35 + 0.05 * H2(1, S.f)); c.restore();
    flames(c, S, vx, vy + 60, 150, 70, S.seed + 77, 0.9);
    for (i = 0; i < 6; i++) {
      var k = i / 6, xl = lerp(-40, vx - 100, k), xr = lerp(CW + 40, vx + 100, k), yt = lerp(40, vy - 120, k), wh = lerp(110, 26, k), ww = lerp(60, 12, k);
      var burning = fires > 0 && H(S.seed + i) < fires * 0.25;
      c.fillStyle = burning ? 'rgba(255,170,90,0.85)' : 'rgba(10,8,8,0.9)'; c.fillRect(xl, yt, ww, wh); c.fillRect(xr - ww, yt + 10, ww, wh);
      if (burning) { flames(c, S, xl + ww / 2, yt + wh, ww * 1.1, wh * 0.9, S.seed + i, 1); addGlow(c, xl + ww / 2, yt + wh * 0.6, wh * 2, [255, 120, 50], 0.35); }
    }
    for (i = 0; i < Math.ceil(fires); i++) { smoke(c, S, 120 + i * 330, 60 + (i % 2) * 40, 40, 260, { seed: S.seed + i * 5, col: [30, 24, 24], lit: [220, 110, 50], base: [90, 44, 26], lean: 90, a: 0.8, rate: 0.03, lx: 0, ly: 1 }); }
    haze(c, skyH, 0.18, 0, CH);
    plane(c, S, 1);
    var bx = 480, by = 452, colB = [66, 50, 40];
    c.fillStyle = rgba(colB); c.beginPath(); c.moveTo(-60, CH + 40); c.lineTo(-60, by - 10);
    for (i = 0; i <= 24; i++) { c.lineTo(-60 + i * 45, by - 60 - H(S.seed + i * 3) * 50 - Math.sin(i / 24 * PI) * 30); }
    c.lineTo(CW + 60, CH + 40); c.closePath(); c.fill();
    c.fillStyle = rgba(colB); c.save(); c.translate(250, by - 90); c.rotate(-0.25); c.fillRect(-90, -40, 200, 70); c.fillRect(-80, -52, 180, 14); c.restore();
    c.strokeStyle = rgba(colB); c.lineWidth = 7; c.beginPath(); c.moveTo(640, by - 40); c.lineTo(760, by - 170); c.moveTo(700, by - 30); c.lineTo(690, by - 160); c.stroke();
    c.strokeStyle = rgba(lit, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-60, by - 10); for (i = 0; i <= 24; i++) { c.lineTo(-60 + i * 45, by - 62 - H(S.seed + i * 3) * 50 - Math.sin(i / 24 * PI) * 30); } c.stroke();
    c.strokeStyle = 'rgba(20,14,12,0.55)'; c.lineWidth = 1.2;
    for (i = 0; i < 60; i++) { var sx2 = -40 + (i % 15) * 70 + (Math.floor(i / 15) % 2) * 35, sy2 = by - 30 + Math.floor(i / 15) * 22; c.beginPath(); c.ellipse(sx2, sy2, 26, 9, 0, 0, TAU); c.stroke(); }
    for (i = 0; i < n; i++) {
      var fx = 90 + i * (780 / Math.max(1, n - 1)) + H(S.seed + i) * 30, hgs = ['flat', 'de', 'beret', 'uk', 'flat'];
      (function (xx, k) { rimmed(c, function (cc) { person(c, xx, by - 40 + (k % 2) * 12, 170, k % 2 ? 1 : -1, { kind: 'soldier', hg: hgs[k % hgs.length], coat: k % 3 === 0, rifle: k % 3 === 1 ? 'aim' : 'port' }, cc); }, [10, 8, 8], lit, k % 2 ? -1.4 : 1.4, -1); })(fx, i);
    }
    for (i = 0; i < Math.min(fl.length, 2); i++) { if (typeof fl[i] === 'string') { var fpx = 380 + i * 260; c.fillStyle = rgba(colB); c.fillRect(fpx, by - 250, 4, 180); flag(c, S, fl[i], fpx + 4, by - 250, 100, 0, { seed: i }); } }
    embers(c, S, 480, CH, 900, 300, 16, S.seed);
  });

  /* ---- airborne: parachutes and gliders ---- */
  function chute(c, S, x, y, s, col, rim, seed) {
    var sw = Math.sin(S.t * 1.3 + seed) * 0.12;
    c.save(); c.translate(x, y); c.rotate(sw);
    c.fillStyle = rgba(rim || col); c.beginPath(); c.ellipse(0, 0, s, s * 0.6, 0, PI, TAU); c.fill();
    c.fillStyle = rgba(col); c.beginPath(); c.ellipse(0, 1, s * 0.94, s * 0.52, 0, PI, TAU); c.fill();
    c.beginPath(); for (var i = 0; i <= 6; i++) { var gx = -s + i * s / 3; c.moveTo(gx, 0); c.quadraticCurveTo(gx + s / 6, s * 0.12, gx + s / 3, 0); } c.fill();
    c.strokeStyle = rgba(col, 0.8); c.lineWidth = 0.8; c.beginPath();
    for (i = 0; i <= 4; i++) { c.moveTo(-s + i * s / 2, 2); c.lineTo(0, s * 1.3); }
    c.stroke();
    c.restore();
    person(c, x + Math.sin(sw) * s * 1.4, y + s * 1.95, s * 0.75, 1, { kind: 'soldier', hg: 'us', coat: false, arm: 'raise', rifle: 'none' }, col);
  }
  reg('airborne', function (c, S) {
    var p = S.p, mode = skyMode(p.skyMode, 'night'), np = cnt(p.planes, 3, 3, 9), nch = cnt(p.chutes, 12, 12, 30), ng = cnt(p.gliders, 0, 3, 8), flak = on(p.flak), ground = pick(p.ground, ['fields', 'bocage', 'river', 'mountain'], 'fields'), i;
    var hy = 380, skyH = skyCol(mode, 2), lit = lightOf(mode), night = mode === 'night';
    sky(c, mode, hy);
    if (night) { stars(c, S, 60, hy, S.seed); moon(c, 760, 70, 16, 1); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 0, 5, 0.6);
    /* the ground far below */
    plane(c, S, 0.3);
    var gc = night ? [26, 28, 26] : mixc(skyH, [70, 76, 56], 0.6);
    if (ground === 'mountain') { hills(c, -80, CW + 80, hy - 20, 110, 0.006, S.seed, mixc(gc, skyH, 0.3)); hills(c, -80, CW + 80, hy + 40, 70, 0.008, S.seed + 3, gc); }
    else {
      c.fillStyle = rgba(gc); c.fillRect(-80, hy, CW + 160, CH);
      c.strokeStyle = rgba(shade(gc, ground === 'bocage' ? 0.45 : 0.7)); c.lineWidth = ground === 'bocage' ? 4 : 1.5;
      for (i = 0; i < 14; i++) { var yy = hy + Math.pow(i / 14, 1.6) * (CH - hy + 20); c.beginPath(); c.moveTo(-80, yy); for (var k = 0; k < 12; k++) { c.lineTo(-80 + k * 100, yy + (H(S.seed + i * 13 + k) - 0.5) * 10); } c.stroke(); }
      for (i = 0; i < 16; i++) { c.beginPath(); c.moveTo(480 + (i - 8) * 40, hy); c.lineTo(480 + (i - 8) * 170, CH + 20); c.stroke(); }
      c.fillStyle = rgba(shade(gc, 1.15), 0.5); for (i = 0; i < 10; i++) { c.fillRect(H(S.seed + i) * CW, hy + 20 + H(S.seed + i * 3) * 120, 60 + H(i) * 60, 14); }
      if (ground === 'river') { c.strokeStyle = night ? 'rgba(170,180,200,0.6)' : 'rgba(210,214,220,0.8)'; c.lineWidth = 10; c.beginPath(); c.moveTo(-80, hy + 70); c.bezierCurveTo(300, hy + 20, 500, hy + 160, CW + 80, hy + 90); c.stroke(); c.fillStyle = rgba(shade(gc, 0.5)); c.fillRect(420, hy + 60, 60, 8); }
    }
    haze(c, skyH, 0.35, hy - 40, hy + 30);
    if (flak) {
      tracers(c, S, 200, CH, 300, 60, 6, S.seed, [255, 190, 110], 0); tracers(c, S, 700, CH, 620, 80, 6, S.seed + 3, [255, 190, 110], 0);
      for (i = 0; i < 6; i++) { var fa = fract(S.t * 0.35 + H(S.seed + i)) * 3, fc = Math.floor(S.t * 0.35 + H(S.seed + i)); flakBurst(c, H(S.seed + i * 7 + fc) * CW, 60 + H(S.seed + i * 3 + fc) * 220, 14, fa, S.seed + i + fc); }
    }
    /* the transports and gliders */
    plane(c, S, 0.55);
    var pk = ground === 'mountain' ? 'ju52' : 'c47', col = night ? [10, 10, 12] : [30, 30, 34], rim = mixc(lit, [255, 255, 255], 0.1);
    for (i = 0; i < np; i++) {
      var pp = fract(S.t * 0.05 + i / np * 0.7 + H(S.seed + i) * 0.1), px = lerp(-150, CW + 150, pp), py = 70 + (i % 3) * 36 + Math.floor(i / 3) * 10;
      planeSide(c, S, px, py, 150 - (i % 3) * 20, pk, 1, 0, { col: col, rim: rim });
      for (var j = 0; j < 3; j++) { var dk = fract(S.t * 1.2 + j / 3 + i * 0.2); person(c, px - 30 - dk * 30, py + 10 + dk * 60, 12 + dk * 4, 1, { kind: 'soldier', hg: 'us' }, col); }
    }
    for (i = 0; i < ng; i++) {
      var gp = fract(S.t * 0.04 + i / Math.max(1, ng) + 0.2), gx = lerp(-150, CW + 150, gp), gy = 140 + i * 30 + gp * 120;
      planeSide(c, S, gx, gy, 130, 'glider', 1, 0.12, { col: col, rim: rim });
    }
    /* parachutes drifting down, nearer ones larger */
    plane(c, S, 0.9);
    for (i = 0; i < nch; i++) {
      var d = H(S.seed + i * 3), cy2 = fract(S.t * (0.03 + d * 0.03) + H(S.seed + i * 5)), cx2 = H(S.seed + i * 7) * CW + Math.sin(S.t * 0.5 + i) * 10;
      var s2 = 8 + d * 22;
      chute(c, S, cx2, lerp(80, hy + 60, cy2), s2, night ? mixc([200, 204, 214], [10, 10, 12], 0.7 - d * 0.3) : [220, 216, 204], null, i);
    }
  });

  /* ---- jungle: Burma, New Guinea, Guadalcanal ---- */
  reg('jungle', function (c, S) {
    var p = S.p, rainOn = p.rain == null ? true : on(p.rain), n = cnt(p.n, 5, 5, 10), mud = on(p.mud), river = on(p.river), night = on(p.night), trc = on(p.tracers), i;
    var skyH = night ? [24, 30, 30] : [150, 164, 150], dark = night ? [6, 9, 8] : [20, 32, 24];
    sky(c, night ? 'night' : 'day', 380); wash(c, skyH, night ? 0.4 : 0.5);
    plane(c, S, 0.25);
    for (i = 0; i < 18; i++) { var tx = -40 + i * 60; c.fillStyle = rgba(mixc(skyH, dark, 0.35)); c.fillRect(tx, 40, 8 + H(i) * 8, 400); broadleaf(c, tx + 5, 150 + H(S.seed + i) * 40, 200, mixc(skyH, dark, 0.35), S.seed + i); }
    haze(c, skyH, 0.55, 0, CH);
    plane(c, S, 0.55);
    for (i = 0; i < 12; i++) { palm(c, S, -30 + i * 90 + H(S.seed + i * 3) * 40, 470, 200 + H(i) * 120, mixc(skyH, dark, 0.65), S.seed + i, 1); }
    c.strokeStyle = rgba(mixc(skyH, dark, 0.7)); c.lineWidth = 2; c.beginPath(); for (i = 0; i < 16; i++) { var vx = H(S.seed + i * 11) * CW; c.moveTo(vx, -10); c.quadraticCurveTo(vx + 20, 120, vx + Math.sin(S.t + i) * 6, 180 + H(i) * 140); } c.stroke();
    haze(c, skyH, 0.3, 100, CH);
    plane(c, S, 0.8);
    var gnd = mud ? [34, 30, 22] : mixc(skyH, dark, 0.8);
    c.fillStyle = rgba(gnd); c.fillRect(-80, 420, CW + 160, CH);
    if (river) { c.fillStyle = night ? 'rgba(60,70,80,0.9)' : 'rgba(120,130,120,0.95)'; c.fillRect(-80, 430, CW + 160, CH); sea(c, S, 430, { top: night ? [40, 50, 56] : [110, 120, 110], bot: night ? [10, 14, 16] : [50, 60, 54], hi: [200, 210, 200], rows: 12, rough: 0.2, speed: 8 }); }
    var col = night ? [6, 8, 8] : [14, 20, 16], rim = night ? [120, 150, 130] : [200, 220, 190];
    var sp = { rifle: river ? 'port' : 'port', hg: 'us', cad: 0.6, amp: 0.26, stoop: 0.3, pack: true, mix: function (q, k) { if (H(S.seed + k * 3) > 0.6) { q.hg = 'fedora'; } } };
    if (river) { c.save(); c.beginPath(); c.rect(-100, -100, CW + 200, 470 + 100); c.clip(); column(c, S, -60, CW + 60, 500, 190, 1, n, sp, col, rim, S.seed + 1, 10); c.restore(); }
    else { column(c, S, -60, CW + 60, 480, 170, 1, n, sp, col, rim, S.seed + 1, 12); }
    if (mud) { c.fillStyle = 'rgba(20,16,10,0.7)'; for (i = 0; i < 20; i++) { c.beginPath(); c.ellipse(H(S.seed + i) * CW, 470 + H(S.seed + i * 3) * 70, 30, 4, 0, 0, TAU); c.fill(); } }
    if (trc) { tracers(c, S, 900, 200, 100, 320, 7, S.seed, [255, 200, 140], 20); tracers(c, S, 60, 260, 880, 180, 5, S.seed + 5, [255, 200, 140], 10); }
    plane(c, S, 1.3);
    for (i = 0; i < 6; i++) { var lx = i < 3 ? -40 + i * 40 : CW - 60 + (i - 3) * 40, ly = CH + 20; c.fillStyle = rgba(dark); c.save(); c.translate(lx, ly); c.rotate((i < 3 ? 0.4 : -0.4) + Math.sin(S.t + i) * 0.03); c.beginPath(); c.ellipse(0, -130, 34, 140, 0, 0, TAU); c.fill(); c.restore(); }
    if (night) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 24; i++) { var fa = 0.5 + 0.5 * Math.sin(S.t * 2 + i * 1.7); if (fa > 0.4) { var ffx = H(S.seed + i * 5) * CW + Math.sin(S.t * 0.4 + i) * 20, ffy = 200 + H(S.seed + i * 7) * 260 + Math.cos(S.t * 0.3 + i) * 12; glow(c, ffx, ffy, 10, [200, 255, 170], 0.5 * fa); } }
      c.restore();
    }
    if (rainOn) { rain(c, S, 220, -0.08, night ? 0.25 : 0.35, 22, S.seed); }
  });

  /* ---- factory: war production ---- */
  function sparksShower(c, S, x, y, n, seed, dir) {
    var i, go = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    glow(c, x, y, 60, [180, 210, 255], 0.5 + 0.2 * H2(seed, S.f));
    c.fillStyle = 'rgba(255,244,210,0.95)'; c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,200,120,0.9)'; c.lineWidth = 1.2; c.beginPath();
    for (i = 0; i < n; i++) {
      var k = fract(S.t * 1.8 + H(seed + i)), a = (dir || 1) * (0.2 + H(seed + i * 3) * 1.2), v = 60 + H(seed + i * 5) * 90;
      var px = x + Math.cos(a) * v * k * (dir || 1), py = y - Math.sin(a) * v * k * 0.4 + k * k * 110;
      c.moveTo(px, py); c.lineTo(px - Math.cos(a) * 5 * (dir || 1), py - 4);
    }
    c.stroke();
    c.globalCompositeOperation = go;
  }
  reg('factory', function (c, S) {
    var p = S.p, kind = pick(p.kind, ['planes', 'tanks', 'ships', 'shells'], 'planes'), women = p.women == null ? true : on(p.women), sparks = p.sparks == null ? true : on(p.sparks), line = p.line == null ? true : on(p.line), i;
    var wall = [44, 38, 32], lit = [255, 220, 170];
    plane(c, S, 0.4);
    c.fillStyle = rgba(wall); c.fillRect(-80, -60, CW + 160, CH + 120);
    for (i = 0; i < 8; i++) { c.fillStyle = 'rgba(200,200,190,0.18)'; c.fillRect(20 + i * 130, 30, 90, 110); c.fillStyle = rgba(shade(wall, 0.6)); c.fillRect(20 + i * 130 + 42, 30, 6, 110); c.fillRect(20 + i * 130, 82, 90, 5); }
    c.strokeStyle = rgba(shade(wall, 0.45)); c.lineWidth = 5;
    for (i = 0; i < 6; i++) { var tx = -40 + i * 200; c.beginPath(); c.moveTo(tx, 170); c.lineTo(tx + 100, 10); c.lineTo(tx + 200, 170); c.moveTo(tx, 170); c.lineTo(tx + 200, 170); c.moveTo(tx + 50, 90); c.lineTo(tx + 100, 170); c.lineTo(tx + 150, 90); c.stroke(); }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (i = 0; i < 4; i++) { var sx = 70 + i * 260; c.fillStyle = 'rgba(255,236,200,0.07)'; c.beginPath(); c.moveTo(sx, 30); c.lineTo(sx + 90, 30); c.lineTo(sx + 250, CH); c.lineTo(sx + 60, CH); c.closePath(); c.fill(); }
    c.restore();
    /* the overhead crane carries its load across */
    var cx = lerp(160, 760, sstep(0, 1, S.u));
    c.fillStyle = '#1c1916'; c.fillRect(-80, 176, CW + 160, 14); c.fillRect(cx - 30, 186, 60, 16); c.fillRect(cx - 1.5, 200, 3, 70);
    if (kind === 'planes') { c.fillStyle = '#26221e'; c.beginPath(); c.moveTo(cx - 170, 280); c.lineTo(cx + 170, 270); c.lineTo(cx + 150, 290); c.lineTo(cx - 150, 296); c.closePath(); c.fill(); c.strokeStyle = '#1c1916'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, 270); c.lineTo(cx - 120, 282); c.moveTo(cx, 270); c.lineTo(cx + 120, 276); c.stroke(); }
    else { c.fillStyle = '#26221e'; c.fillRect(cx - 50, 270, 100, 40); }
    haze(c, [70, 60, 50], 0.2, 0, CH);
    plane(c, S, 0.8);
    c.fillStyle = '#1a1714'; c.fillRect(-80, 420, CW + 160, CH);
    var off = line ? (S.t * 18) % 260 : 0, col = [18, 16, 14], rim = lit;
    for (i = -1; i < 5; i++) {
      var ux = 60 + i * 260 + off, uy = 420;
      if (kind === 'planes') {
        c.fillStyle = rgba(col); c.beginPath(); c.moveTo(ux + 10, uy - 40); c.lineTo(ux + 10, uy - 150); c.quadraticCurveTo(ux + 10, uy - 172, ux + 40, uy - 174); c.lineTo(ux + 200, uy - 174); c.quadraticCurveTo(ux + 236, uy - 170, ux + 240, uy - 130); c.lineTo(ux + 240, uy - 60); c.quadraticCurveTo(ux + 236, uy - 40, ux + 210, uy - 40); c.closePath(); c.fill();
        c.fillStyle = 'rgba(150,140,120,0.35)'; for (var r3 = 0; r3 < 5; r3++) { c.fillRect(ux + 14 + r3 * 22, uy - 170, 20, 128); }
        c.strokeStyle = rgba(lit, 0.4); c.lineWidth = 1.2; for (var r2 = 0; r2 < 10; r2++) { c.beginPath(); c.moveTo(ux + 124 + r2 * 11, uy - 172); c.lineTo(ux + 124 + r2 * 11, uy - 42); c.stroke(); }
        for (r2 = 0; r2 < 5; r2++) { c.beginPath(); c.moveTo(ux + 124, uy - 150 + r2 * 24); c.lineTo(ux + 236, uy - 150 + r2 * 24); c.stroke(); }
        c.fillStyle = 'rgba(40,34,28,0.7)'; for (r2 = 0; r2 < 30; r2++) { c.fillRect(ux + 16 + (r2 % 5) * 22, uy - 164 + Math.floor(r2 / 5) * 21, 1.6, 1.6); }
        c.fillStyle = '#231e19'; c.fillRect(ux + 30, uy - 40, 10, 40); c.fillRect(ux + 200, uy - 40, 10, 40); c.fillRect(ux + 20, uy - 6, 200, 6);
      } else if (kind === 'tanks') { tank(c, S, ux + 100, uy, 200, i % 2 ? 'sherman' : 't34', 1, { col: col, rim: lit }); }
      else if (kind === 'shells') { for (var q = 0; q < 8; q++) { c.fillStyle = '#6a5a3c'; c.fillRect(ux + q * 26, uy - 60, 16, 50); c.beginPath(); c.moveTo(ux + q * 26, uy - 60); c.quadraticCurveTo(ux + q * 26 + 8, uy - 84, ux + q * 26 + 16, uy - 60); c.fill(); c.fillStyle = 'rgba(255,230,180,0.4)'; c.fillRect(ux + q * 26 + 2, uy - 58, 3, 46); } c.fillStyle = '#2b2520'; c.fillRect(ux - 10, uy - 10, 250, 10); }
      else { c.fillStyle = rgba(col); c.beginPath(); c.moveTo(ux, uy - 20); c.lineTo(ux + 230, uy - 20); c.lineTo(ux + 210, uy - 120); c.lineTo(ux + 20, uy - 120); c.closePath(); c.fill(); c.strokeStyle = rgba(lit, 0.3); c.lineWidth = 1; for (q = 0; q < 6; q++) { c.beginPath(); c.moveTo(ux + 20 + q * 38, uy - 120); c.lineTo(ux + 12 + q * 40, uy - 20); c.stroke(); } }
    }
    c.fillStyle = '#2a241e'; c.fillRect(-80, 420, CW + 160, 8);
    plane(c, S, 1.05);
    for (i = 0; i < 4; i++) {
      var wx = 120 + i * 230, wk = women && i % 2 === 0;
      if (kind === 'planes') {
        var fu = 60 + (i - 1) * 260 + off;
        if (i > 2) { continue; }
        rimmed(c, (function (xx, w) { return function (cc) { person(c, xx, CH - 8, 150, 1, { kind: w ? 'woman' : 'man', hg: w ? 'scarf' : 'flat', coat: false, arm: 'up' }, cc); }; })(fu + 60, wk), [16, 14, 12], lit, -1.4, -1);
        if (sparks && H2(i, S.f) > 0.35) { addGlow(c, fu + 80, 380, 18, [255, 230, 180], 0.75); }
        rimmed(c, (function (xx, w) { return function (cc) { person(c, xx, 420 - 176, 120, 1, { kind: w ? 'man' : 'woman', hg: w ? 'flat' : 'scarf', coat: false, stoop: 0.7, arm: 'down2' }, cc); }; })(fu + 150, wk), [16, 14, 12], lit, -1.4, -1);
        if (sparks && H2(i + 7, S.f) > 0.4) { addGlow(c, fu + 175, 246, 16, [255, 230, 180], 0.75); }
      } else if (kind === 'shells') {
        rimmed(c, (function (xx, w) { return function (cc) { person(c, xx, CH - 20, 160, 1, { kind: 'woman', hg: w ? 'scarf' : 'hat', coat: false, stoop: 0.25, arm: 'reach' }, cc); }; })(wx, wk), [16, 14, 12], lit, -1.4, -1);
      } else {
        rimmed(c, (function (xx, w) { return function (cc) { person(c, xx, CH - 20, 150, 1, { kind: w ? 'woman' : 'man', hg: w ? 'scarf' : 'flat', coat: false, stoop: 0.55, arm: 'reach' }, cc); }; })(wx, wk), [16, 14, 12], lit, -1.4, -1);
        c.fillStyle = '#16130f'; c.fillRect(wx + 8, CH - 150, 22, 20);
        if (sparks) { sparksShower(c, S, wx + 48, CH - 118, 26, S.seed + i * 7, 1); }
      }
    }
  });
  /* ---- flagraise: a flag over a summit or over ruins ---- */
  reg('flagraise', function (c, S) {
    var p = S.p, ruinsOn = on(p.ruins), hill = !ruinsOn || on(p.hill), code = typeof p.flag === 'string' ? p.flag : (ruinsOn ? 'red' : 'us'), n = cnt(p.n, ruinsOn ? 2 : 6, 6, 8), i;
    var mode = ruinsOn ? 'dusk' : 'day', hy = 420, skyH = skyCol(mode, 2), lit = lightOf(mode);
    sky(c, mode, hy); wash(c, ruinsOn ? [120, 80, 60] : [170, 170, 166], 0.3);
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, ruinsOn); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 20, 6, 0.8);
    var col = [18, 17, 16], rim = mixc(lit, [255, 255, 255], 0.2), k = sstep(0.05, 0.75, S.u);
    if (hill) {
      plane(c, S, 0.4); c.fillStyle = rgba(mixc(skyH, [60, 60, 60], 0.5)); c.beginPath(); c.moveTo(-60, 470); c.lineTo(200, 440); c.lineTo(420, 452); c.lineTo(CW + 60, 470); c.lineTo(CW + 60, CH); c.lineTo(-60, CH); c.closePath(); c.fill();
      haze(c, skyH, 0.3, 380, 480);
      plane(c, S, 1);
      c.fillStyle = rgba([34, 32, 30]); c.beginPath(); c.moveTo(-80, CH + 40); c.lineTo(-80, 470); c.quadraticCurveTo(300, 400, 520, 392); c.quadraticCurveTo(760, 386, CW + 80, 440); c.lineTo(CW + 80, CH + 40); c.closePath(); c.fill();
      c.strokeStyle = rgba(rim, 0.5); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-80, 470); c.quadraticCurveTo(300, 400, 520, 392); c.quadraticCurveTo(760, 386, CW + 80, 440); c.stroke();
      rubble(c, 120, 360, 430, 40, S.seed, [30, 28, 26], rim); rubble(c, 620, 900, 420, 36, S.seed + 3, [30, 28, 26], rim);
      var bx = 560, by = 392, ang = lerp(-0.55, -1.35, k), L = 330, tx = bx + Math.cos(ang) * L, ty = by + Math.sin(ang) * L;
      c.strokeStyle = rgba(col); c.lineWidth = 6; c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
      c.strokeStyle = rgba(rim, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 2, by - 2); c.lineTo(tx - 2, ty - 2); c.stroke();
      c.save(); c.translate(tx, ty); c.rotate(ang + PI / 2); flag(c, S, code, 0, 0, 110, 0, { dir: -1, seed: 5, wind: 1.3 }); c.restore();
      for (i = 0; i < n; i++) {
        var d = 0.12 + i * 0.1, px = bx + Math.cos(ang) * L * d * 0.9 + (i % 2 ? 22 : -18), py = by + 16 + (i % 2) * 6;
        (function (xx, yy, kk) { rimmed(c, function (cc) { person(c, xx, yy, 150 - kk * 4, 1, { kind: 'soldier', hg: 'us', coat: false, stoop: 0.35 + (kk % 3) * 0.1, arm: 'raise', walk: 0.25 }, cc); }, col, rim, -1.5, -1); })(px, py, i);
      }
    } else {
      plane(c, S, 0.4);
      if (!S.C.sk) { S.C.sk = skyline('skyM', S.seed, { hMin: 60, hMax: 160, col: mixc(skyH, [40, 34, 32], 0.6), style: 'ruin' }); }
      drawSprite(c, S.C.sk, -180, 470 - 320);
      for (i = 0; i < 3; i++) { smoke(c, S, 160 + i * 300, 460, 40, 300, { seed: S.seed + i, col: [50, 42, 40], lit: [200, 120, 70], lean: 120, a: 0.75, rate: 0.03, lx: -0.4, ly: -0.8 }); }
      haze(c, skyH, 0.25, 300, 500);
      plane(c, S, 1);
      c.fillStyle = rgba([30, 26, 24]); c.fillRect(-80, 390, CW + 160, 200);
      for (i = 0; i < 12; i++) { c.fillRect(-60 + i * 90, 372, 50, 20); }
      c.strokeStyle = rgba(rim, 0.55); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-80, 390); c.lineTo(CW + 80, 390); c.stroke();
      rimmed(c, function (cc) { c.fillStyle = rgba(cc); c.fillRect(120, 300, 150, 74); c.fillRect(110, 290, 170, 12); c.fillRect(150, 232, 22, 60); c.fillRect(220, 250, 22, 42); c.beginPath(); c.moveTo(144, 232); c.lineTo(178, 232); c.lineTo(170, 214); c.lineTo(158, 222); c.closePath(); c.fill(); }, [20, 18, 17], rim, -1.5, -1);
      landmark(c, 'reichstag', 760, 372, 150, mixc(skyH, [30, 26, 24], 0.6), null, { ruin: true });
      var sx = 560, pole = 170, pa = lerp(0.2, -0.05, k);
      rimmed(c, function (cc) { person(c, sx, 372, 170, 1, { kind: 'soldier', hg: 'side', coat: false, arm: 'raise' }, cc); }, col, rim, -1.4, -1);
      if (n > 1) { rimmed(c, function (cc) { person(c, sx - 70, 400, 160, 1, { kind: 'soldier', hg: 'side', coat: false, arm: 'reach', stoop: 0.3 }, cc); }, col, rim, -1.4, -1); }
      c.save(); c.translate(sx + 20, 372 - 170 * 1.05); c.rotate(pa);
      c.fillStyle = rgba(col); c.fillRect(-2, -pole + 60, 4, pole);
      flag(c, S, code, 2, -pole + 60, 120, 0, { seed: 3, wind: 1.2 });
      c.restore();
    }
  });

  /* ---- bridge: bridges and rivers ---- */
  reg('bridge', function (c, S) {
    var p = S.p, kind = pick(p.kind, ['steel', 'stone', 'pontoon'], 'steel'), nt = cnt(p.tanks, 0, 2, 5), blown = on(p.blown), night = on(p.night), rainOn = on(p.rain), n = cnt(p.n, 0, 6, 14), i;
    var mode = night ? 'night' : (rainOn ? 'day' : 'dusk'), hy = 330, skyH = skyCol(mode, 2), lit = lightOf(mode);
    if (rainOn) { skyH = mixc(skyH, [120, 120, 124], 0.5); }
    sky(c, mode, hy); if (rainOn) { wash(c, [110, 112, 116], 0.4); }
    if (night) { stars(c, S, 40, hy, S.seed); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 10, 4, 0.7);
    plane(c, S, 0.35); hills(c, -80, CW + 80, hy, 30, 0.004, S.seed, mixc(skyH, [40, 40, 40], 0.5));
    for (i = 0; i < 18; i++) { var tx = -40 + i * 60; broadleaf(c, tx, hillY(tx, hy + 6, 30, 0.004, S.seed) + 10, 40 + H(S.seed + i) * 20, mixc(skyH, [30, 30, 30], 0.6), S.seed + i); }
    haze(c, skyH, 0.3, hy - 40, hy + 30);
    plane(c, S, 0.8);
    var bank = night ? [16, 16, 18] : mixc(skyH, [40, 38, 34], 0.7), deck = 318, col = night ? [10, 10, 12] : [26, 24, 24], rim = mixc(lit, [255, 255, 255], 0.2);
    sea(c, S, 380, { top: mixc(skyH, [60, 64, 70], 0.5), bot: night ? [8, 10, 12] : [30, 34, 38], hi: mixc(lit, [255, 255, 255], 0.2), rows: 18, rough: 0.2, speed: 10, lx: night ? -1 : 480 });
    c.fillStyle = rgba(bank); c.beginPath(); c.moveTo(-80, 360); c.lineTo(110, 360); c.lineTo(170, CH + 40); c.lineTo(-80, CH + 40); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(CW + 80, 360); c.lineTo(850, 360); c.lineTo(790, CH + 40); c.lineTo(CW + 80, CH + 40); c.closePath(); c.fill();
    var gap0 = blown ? 400 : 9999, gap1 = blown ? 560 : 9999;
    function span(x0, x1) {
      c.fillStyle = rgba(col); c.strokeStyle = rgba(col);
      if (kind === 'pontoon') {
        for (var q = x0; q < x1; q += 52) { c.beginPath(); c.ellipse(q + 26, 386, 24, 7, 0, 0, TAU); c.fill(); }
        c.fillRect(x0, 372, x1 - x0, 8);
      } else if (kind === 'stone') {
        c.fillRect(x0, deck - 14, x1 - x0, 6);
        c.beginPath(); c.moveTo(x0, deck - 8);
        for (var a = x0; a < x1 - 20; a += 148) { c.lineTo(a, 402); c.lineTo(a + 20, 402); c.bezierCurveTo(a + 26, deck + 10, a + 122, deck + 10, a + 128, 402); c.lineTo(a + 148, 402); }
        c.lineTo(x1, deck - 8); c.closePath(); c.fill();
        c.fillStyle = rgba(rim, 0.25); c.fillRect(x0, deck - 14, x1 - x0, 1.5);
      } else {
        c.fillRect(x0, deck, x1 - x0, 10);
        for (var b = 0; b < 2; b++) {
          var ax0 = 130 + b * 355, ax1 = ax0 + 355;
          if (ax1 < x0 || ax0 > x1) { continue; }
          c.save(); c.beginPath(); c.rect(x0, 0, x1 - x0, CH); c.clip();
          c.fillRect(ax0 - 10, deck, 20, 400 - deck); c.fillRect(ax1 - 10, deck, 20, 400 - deck);
          c.lineWidth = 5; c.beginPath(); c.moveTo(ax0, deck); c.quadraticCurveTo((ax0 + ax1) / 2, deck - 190, ax1, deck); c.stroke();
          c.lineWidth = 1.5;
          for (var m = 1; m < 12; m++) { var t = m / 12, qx = ax0 + (ax1 - ax0) * t, qy = (1 - t) * (1 - t) * deck + 2 * (1 - t) * t * (deck - 190) + t * t * deck; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx, deck); c.moveTo(qx, qy); c.lineTo(qx + (ax1 - ax0) / 12, deck); c.stroke(); }
          c.restore();
        }
      }
    }
    span(110, Math.min(gap0, 850)); if (blown) { span(gap1, 850); }
    if (kind === 'steel') { for (i = 0; i < 2; i++) { var tw = i ? 830 : 90; c.fillStyle = rgba(col); c.fillRect(tw, deck - 110, 40, 150); c.beginPath(); c.moveTo(tw - 4, deck - 110); c.lineTo(tw + 20, deck - 150); c.lineTo(tw + 44, deck - 110); c.closePath(); c.fill(); c.fillStyle = rgba(rim, 0.4); c.fillRect(tw, deck - 110, 2, 150); } }
    if (blown) {
      c.fillStyle = rgba(col); c.beginPath(); c.moveTo(gap0, deck); c.lineTo(gap0 + 40, deck + 70); c.lineTo(gap0 + 20, deck + 74); c.lineTo(gap0 - 10, deck + 12); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(gap1, deck); c.lineTo(gap1 - 50, deck + 80); c.lineTo(gap1 - 30, deck + 84); c.lineTo(gap1 + 10, deck + 12); c.closePath(); c.fill();
      c.fillStyle = 'rgba(220,226,232,0.5)'; for (i = 0; i < 6; i++) { c.beginPath(); c.ellipse(gap0 + 30 + i * 22, 392, 10, 3, 0, 0, TAU); c.fill(); }
    }
    var dy = kind === 'pontoon' ? 372 : deck;
    for (i = 0; i < nt; i++) { var tkx = ((150 + i * 230 + S.t * 18) % 700) + 130; if (blown && tkx > gap0 - 60 && tkx < gap1 + 60) { continue; } tank(c, S, tkx, dy, 110, 'sherman', 1, { col: col, rim: rim, tread: S.t * 0.5 }); }
    if (n) { column(c, S, 120, 840, dy, 44, -1, n, { rifle: 'slung', hg: 'us', cad: 1, pack: true }, col, rim, S.seed + 4, 14); }
    if (rainOn) { rain(c, S, 180, -0.12, 0.35, 18, S.seed); }
  });

  /* ---- mountain: Cassino, the Caucasus, the Kokoda Track ---- */
  reg('mountain', function (c, S) {
    var p = S.p, snowOn = on(p.snow), mon = on(p.monastery), n = cnt(p.n, 6, 6, 12), guns = cnt(p.guns, 0, 2, 5), mules = cnt(p.mules, 0, 3, 6), night = on(p.night), i;
    var mode = night ? 'night' : 'day', hy = 420, skyH = snowOn ? [206, 210, 216] : skyCol(mode, 2), lit = lightOf(mode);
    sky(c, mode, hy); if (!night) { wash(c, skyH, 0.3); } else { stars(c, S, 60, hy, S.seed); }
    if (!S.C.cl) { S.C.cl = cloudBank('cl', mode, S.seed, false); }
    plane(c, S, 0.1); drawClouds(c, S, S.C.cl, 30, 3, 0.6);
    plane(c, S, 0.25); hills(c, -80, CW + 80, 300, 150, 0.004, S.seed + 9, mixc(skyH, [80, 84, 92], 0.35));
    if (snowOn) { c.fillStyle = 'rgba(240,242,246,0.5)'; for (i = 0; i < 8; i++) { var px = i * 130 + 30; c.beginPath(); c.moveTo(px - 50, hillY(px - 50, 300, 150, 0.004, S.seed + 9) + 30); c.lineTo(px, hillY(px, 300, 150, 0.004, S.seed + 9)); c.lineTo(px + 50, hillY(px + 50, 300, 150, 0.004, S.seed + 9) + 30); c.fill(); } }
    haze(c, skyH, 0.35, 150, 340);
    plane(c, S, 0.55);
    var mc = snowOn ? [196, 200, 208] : (night ? [22, 22, 26] : mixc(skyH, [50, 50, 44], 0.6));
    c.fillStyle = rgba(mc); c.beginPath(); c.moveTo(-80, CH); c.lineTo(-80, 360); c.bezierCurveTo(200, 300, 380, 150, 520, 140); c.bezierCurveTo(660, 150, 820, 280, CW + 80, 330); c.lineTo(CW + 80, CH); c.closePath(); c.fill();
    if (mon) {
      var mcol = night ? [14, 14, 16] : mixc(skyH, [30, 28, 26], 0.7);
      c.fillStyle = rgba(mcol); c.fillRect(420, 104, 200, 44); c.fillRect(400, 118, 240, 32);
      c.beginPath(); c.moveTo(420, 104); c.lineTo(440, 92); c.lineTo(470, 100); c.lineTo(500, 88); c.lineTo(540, 96); c.lineTo(575, 86); c.lineTo(600, 98); c.lineTo(620, 104); c.closePath(); c.fill();
      c.fillStyle = rgba(night ? [60, 50, 40] : [180, 170, 150], 0.5); for (i = 0; i < 12; i++) { c.fillRect(428 + i * 16, 112, 5, 7); c.fillRect(412 + i * 18, 130, 5, 7); }
      if (guns) { smoke(c, S, 520, 100, 36, 200, { seed: S.seed + 3, col: mixc(skyH, [60, 58, 56], 0.5), lean: 80, a: 0.6, rate: 0.03, lx: -0.5, ly: -0.8 }); }
    }
    for (i = 0; i < guns * 2; i++) { var cyc = S.t * 0.5 + H(S.seed + i * 5), age = fract(cyc) * 2.5, bx = 300 + H(Math.floor(cyc) * 7 + i) * 420; blast(c, S, bx, 190 + Math.abs(bx - 520) * 0.5, 22, age, S.seed + i); if (night && age < 0.3) { addGlow(c, bx, 200, 160, [255, 190, 120], 0.3); } }
    haze(c, skyH, 0.18, 200, CH);
    plane(c, S, 0.95);
    var pc = snowOn ? [220, 224, 230] : (night ? [16, 16, 18] : mixc(skyH, [40, 40, 34], 0.8));
    c.fillStyle = rgba(pc); c.beginPath(); c.moveTo(-80, CH + 40); c.lineTo(-80, 420); c.bezierCurveTo(250, 380, 500, 330, CW + 80, 300); c.lineTo(CW + 80, CH + 40); c.closePath(); c.fill();
    c.strokeStyle = rgba(shade(pc, 0.8)); c.lineWidth = 16; c.beginPath(); c.moveTo(-80, 470); c.bezierCurveTo(250, 440, 520, 400, CW + 80, 360); c.stroke();
    var col = snowOn ? [36, 38, 42] : [16, 15, 14], rim = mixc(lit, [255, 255, 255], 0.2);
    for (i = 0; i < n; i++) {
      var kx = fract(i / n + S.t * 0.012), x = lerp(-40, CW + 40, kx), y = 470 - (x + 80) / (CW + 160) * 110 + 14;
      (function (xx, yy, kk) { rimmed(c, function (cc) { person(c, xx, yy, 104, 1, { kind: 'soldier', hg: snowOn ? 'scarf' : (kk % 3 ? 'uk' : 'us'), stoop: 0.5, rifle: 'slung', pack: true, walk: fract(S.t * 0.6 + kk * 0.37), amp: 0.3 }, cc); }, col, rim, -1.3, -1); })(x, y, i);
    }
    for (i = 0; i < mules; i++) {
      var mk = fract(i / Math.max(1, mules) + 0.13 + S.t * 0.012), mxp = lerp(-40, CW + 40, mk), myp = 470 - (mxp + 80) / (CW + 160) * 110 + 14, lg = Math.sin(S.t * 5 + i) * 6;
      rimmed(c, (function (xx, yy, l) { return function (cc) {
        c.fillStyle = rgba(cc); c.beginPath(); c.ellipse(xx, yy - 46, 34, 14, 0, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(xx + 24, yy - 54); c.lineTo(xx + 40, yy - 76); c.lineTo(xx + 50, yy - 76); c.lineTo(xx + 36, yy - 44); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(xx + 40, yy - 80); c.lineTo(xx + 64, yy - 66); c.lineTo(xx + 62, yy - 58); c.lineTo(xx + 42, yy - 68); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(xx + 40, yy - 78); c.lineTo(xx + 34, yy - 98); c.lineTo(xx + 44, yy - 80); c.fill(); c.beginPath(); c.moveTo(xx + 45, yy - 78); c.lineTo(xx + 45, yy - 97); c.lineTo(xx + 50, yy - 78); c.fill();
        c.beginPath(); c.moveTo(xx - 33, yy - 48); c.quadraticCurveTo(xx - 44, yy - 36, xx - 40, yy - 20); c.lineTo(xx - 37, yy - 20); c.quadraticCurveTo(xx - 40, yy - 36, xx - 31, yy - 44); c.fill();
        c.fillRect(xx - 26 + l * 0.6, yy - 36, 4, 36); c.fillRect(xx - 16 - l * 0.6, yy - 36, 4, 36); c.fillRect(xx + 18 + l * 0.6, yy - 36, 4, 36); c.fillRect(xx + 26 - l * 0.6, yy - 36, 4, 36);
        c.fillRect(xx - 14, yy - 66, 26, 8); c.fillRect(xx - 24, yy - 62, 14, 24); c.fillRect(xx + 6, yy - 62, 14, 24);
      }; })(mxp, myp, lg), col, rim, -1.3, -1);
    }
    if (snowOn) { snowfall(c, S, 120, 0.5, 0.8, 1.6, S.seed); }
  });

  /* ---- shelter: the Underground, the cellar ---- */
  reg('shelter', function (c, S) {
    var p = S.p, kind = pick(p.kind, ['tube', 'cellar'], 'tube'), n = cnt(p.n, 8, 8, 16), fam = p.family == null ? true : on(p.family), dust = on(p.dust), i;
    var thud = dust ? fract(S.t / 3.2 + 0.4) : 1, shake = dust && thud < 0.08 ? (H2(3, S.f) - 0.5) * 6 : 0;
    c.translate(0, shake);
    if (kind === 'tube') {
      plane(c, S, 0.6);
      c.fillStyle = '#16140f'; c.fillRect(-80, -60, CW + 160, CH + 120);
      var vx = 540, vy = 250;
      c.fillStyle = '#4a4436'; c.beginPath(); c.arc(vx, vy + 40, 700, PI, TAU); c.fill();
      for (i = 0; i < 10; i++) { var r = 700 - i * 64; c.strokeStyle = 'rgba(30,28,22,' + (0.4 + i * 0.04) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(vx, vy + 40, r, PI, TAU); c.stroke(); }
      c.fillStyle = '#0c0b09'; c.beginPath(); c.arc(vx, vy + 40, 90, PI, TAU); c.fill();
      c.strokeStyle = 'rgba(160,150,120,0.25)'; c.lineWidth = 1; for (i = 0; i < 22; i++) { var a = PI + i / 22 * PI; c.beginPath(); c.moveTo(vx + Math.cos(a) * 92, vy + 40 + Math.sin(a) * 92); c.lineTo(vx + Math.cos(a) * 700, vy + 40 + Math.sin(a) * 700); c.stroke(); }
      for (i = 0; i < 6; i++) { var lx = vx - 560 + i * 50 * (1 + i * 0.3), ly = 80 + i * 20; addGlow(c, lx + 400 - i * 60, ly, 60 - i * 6, [255, 220, 160], 0.35); c.fillStyle = 'rgba(255,236,190,0.9)'; c.beginPath(); c.arc(lx + 400 - i * 60, ly, 3, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(150,40,34,0.8)'; c.beginPath(); c.arc(240, 200, 34, 0, TAU); c.fill(); c.fillStyle = '#4a4436'; c.beginPath(); c.arc(240, 200, 22, 0, TAU); c.fill(); c.fillStyle = 'rgba(30,50,110,0.85)'; c.fillRect(196, 193, 88, 14);
      plane(c, S, 0.9);
      c.fillStyle = '#211d17'; c.beginPath(); c.moveTo(-80, 380); c.lineTo(vx - 60, vy + 40); c.lineTo(vx + 40, vy + 40); c.lineTo(700, CH + 40); c.lineTo(-80, CH + 40); c.closePath(); c.fill();
      c.fillStyle = '#0b0a08'; c.beginPath(); c.moveTo(700, CH + 40); c.lineTo(vx + 40, vy + 40); c.lineTo(vx + 80, vy + 40); c.lineTo(CW + 80, CH + 40); c.closePath(); c.fill();
      var col = [14, 12, 10], rim = [230, 196, 140];
      for (i = n - 1; i >= 0; i--) {
        var k = i / Math.max(1, n - 1), px = lerp(560, 30, k), py = lerp(vy + 60, CH - 30, k), sc = lerp(0.25, 1.1, k);
        rimmed(c, (function (xx, yy, ss, kk) { return function (cc) {
          c.fillStyle = rgba(cc); c.beginPath(); c.ellipse(xx, yy, 70 * ss, 16 * ss, -0.1, 0, TAU); c.fill();
          if (kk % 2) { c.beginPath(); c.arc(xx - 64 * ss, yy - 14 * ss, 13 * ss, 0, TAU); c.fill(); }
          else { person(c, xx + 30 * ss, yy + 10 * ss, 120 * ss, -1, { kind: kk % 3 ? 'woman' : 'man', hg: kk % 3 ? 'scarf' : 'flat', coat: true, sit: true, arm: 'lap', stoop: 0.3 }, cc); }
        }; })(px, py, sc, i), col, rim, 1.2, -1);
      }
    } else {
      plane(c, S, 0.6);
      c.fillStyle = '#2a211b'; c.fillRect(-80, -60, CW + 160, CH + 120);
      c.strokeStyle = 'rgba(12,9,7,0.5)'; c.lineWidth = 1;
      for (i = 0; i < 30; i++) { c.beginPath(); c.moveTo(-80, i * 20); c.lineTo(CW + 80, i * 20); c.stroke(); for (var j = 0; j < 30; j++) { c.beginPath(); c.moveTo(-80 + j * 40 + (i % 2) * 20, i * 20); c.lineTo(-80 + j * 40 + (i % 2) * 20, i * 20 + 20); c.stroke(); } }
      c.fillStyle = '#120d0a'; for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-80 + i * 400, 0); c.quadraticCurveTo(120 + i * 400, 120, 320 + i * 400, 0); c.lineTo(320 + i * 400, -60); c.lineTo(-80 + i * 400, -60); c.closePath(); c.fill(); }
      var sway = dust ? Math.sin(S.t * 3) * 0.2 * Math.exp(-thud * 3) : Math.sin(S.t * 0.8) * 0.03, bx = 480 + Math.sin(sway) * 150, by = 40 + Math.cos(sway) * 150;
      c.strokeStyle = '#0b0807'; c.lineWidth = 2; c.beginPath(); c.moveTo(480, 0); c.lineTo(bx, by); c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, bx, by + 20, 520, [255, 200, 130], 0.35); c.restore();
      c.fillStyle = '#1a140f'; c.beginPath(); c.moveTo(bx - 22, by + 12); c.lineTo(bx + 22, by + 12); c.lineTo(bx + 8, by); c.lineTo(bx - 8, by); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,240,200,0.95)'; c.beginPath(); c.arc(bx, by + 16, 6, 0, TAU); c.fill();
      plane(c, S, 1);
      c.fillStyle = '#1a130e'; c.fillRect(-80, 420, CW + 160, 200);
      c.fillStyle = '#2c2016'; c.fillRect(40, 400, 880, 12);
      var colC = [14, 11, 9], rimC = [255, 190, 120];
      for (i = 0; i < Math.min(n, 7); i++) { (function (xx, kk) { rimmed(c, function (cc) { person(c, xx, 520, 230, kk % 2 ? 1 : -1, { kind: kk % 3 === 0 ? 'man' : 'woman', hg: kk % 3 === 0 ? 'flat' : 'scarf', coat: true, sit: true, arm: 'lap', stoop: 0.2 }, cc); }, colC, rimC, xx < bx ? 1.6 : -1.6, -1.2); })(80 + i * 128, i); }
      if (fam) { rimmed(c, function (cc) { person(c, 520, CH + 10, 150, -1, { kind: 'child', hg: '', coat: true, sit: true, arm: 'lap' }, cc); }, colC, rimC, -1.4, -1); }
    }
    if (dust && thud < 0.6) {
      var da = 1 - thud / 0.6; c.fillStyle = 'rgba(200,180,150,' + (0.5 * da).toFixed(2) + ')';
      for (i = 0; i < 90; i++) { var dx2 = H(S.seed + i * 3) * CW, dy2 = (H(S.seed + i * 5) * 0.3 + (1 - da) * 0.9) * CH; c.fillRect(dx2, dy2 + (i % 7) * 8, 1.5, 3); }
      wash(c, [180, 160, 130], 0.08 * da);
    }
  });

  /* ---- flash: the atomic protocol only (R23) - silence, white-out, the
   *      negative beat, drained grey and black rain; never a cloud ---- */
  function flashBase(c, S, after, desert) {
    var i, hy = 330;
    if (desert) {
      var g = c.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, '#3a3f4a'); g.addColorStop(1, after ? '#8a8680' : '#9a8f86');
      c.fillStyle = g; c.fillRect(-60, -40, CW + 120, hy + 40);
      plane(c, S, 0.3); c.fillStyle = after ? '#5e5a56' : '#4a4642'; c.beginPath(); c.moveTo(-60, hy); for (i = 0; i <= 12; i++) { c.lineTo(-60 + i * 90, hy - 30 - H(S.seed + i) * 60); } c.lineTo(CW + 60, hy); c.closePath(); c.fill();
      if (after) { c.fillStyle = 'rgba(150,140,128,0.5)'; c.beginPath(); c.ellipse(500, hy - 8, 380, 34, 0, 0, TAU); c.fill(); }
      plane(c, S, 0.7); c.fillStyle = after ? '#6c6862' : '#7a7066'; c.fillRect(-60, hy, CW + 120, CH);
      if (!after) { c.fillStyle = '#2c2a28'; c.fillRect(496, hy - 70, 3, 70); c.fillRect(490, hy - 74, 15, 5); }
      for (i = 0; i < 12; i++) { var sx = H(S.seed + i * 3) * CW, sy = hy + 20 + H(S.seed + i * 5) * 180; c.fillStyle = '#3a3634'; c.beginPath(); c.ellipse(sx, sy, 10 + H(i) * 10, 4, 0, 0, TAU); c.fill(); }
      plane(c, S, 1.1); c.fillStyle = '#242220'; c.fillRect(100, 430, 140, 50); c.fillRect(90, 420, 160, 12);
      person(c, 200, 432, 90, 1, { kind: 'man', hg: 'fedora', coat: true, arm: 'down' }, [30, 28, 26]);
      return;
    }
    var g2 = c.createLinearGradient(0, 0, 0, hy); g2.addColorStop(0, after ? '#6f6c68' : '#8d98a4'); g2.addColorStop(1, after ? '#8a8682' : '#c8c6bc');
    c.fillStyle = g2; c.fillRect(-60, -40, CW + 120, hy + 60);
    if (!after) { c.strokeStyle = 'rgba(240,240,240,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(260 + S.u * 200, 60); c.lineTo(80 + S.u * 200, 72); c.stroke(); planeSide(c, S, 262 + S.u * 200, 60, 12, 'b29', 1, 0, { col: [60, 60, 64] }); }
    plane(c, S, 0.4);
    if (!after) { if (!S.C.fsk) { S.C.fsk = skyline('skyF', S.seed, { hMin: 20, hMax: 60, col: [90, 92, 96], style: 'asian' }); } drawSprite(c, S.C.fsk, -180, hy - 320 + 4); }
    else { c.fillStyle = '#5a5654'; for (i = 0; i < 14; i++) { var rx = -40 + i * 75 + H(S.seed + i) * 30; c.fillRect(rx, hy - 10 - H(S.seed + i * 3) * 40, 5 + H(i) * 10, 60); } }
    landmark(c, 'genbaku', 480, hy + 6, 160, after ? [40, 38, 38] : [70, 72, 76], null, { ruin: after });
    plane(c, S, 0.8);
    c.fillStyle = after ? '#76726e' : '#a8a49a'; c.fillRect(-60, hy, CW + 120, 60);
    sea(c, S, hy + 50, { top: after ? [90, 88, 86] : [150, 156, 160], bot: after ? [50, 48, 48] : [90, 96, 100], hi: [220, 220, 220], rows: 14, rough: 0.1, speed: 4, lx: -1 });
    c.fillStyle = after ? '#3a3836' : '#56585c'; c.fillRect(-60, hy + 100, CW + 120, 10); c.fillRect(470, hy + 60, 10, 50);
    if (after) {
      for (i = 0; i < 6; i++) { bareTree(c, 80 + i * 170, CH - 20, 120 + H(i) * 60, [36, 34, 32], S.seed + i); }
      c.fillStyle = '#2e2c2a'; c.fillRect(-60, CH - 40, CW + 120, 60);
      person(c, 610, CH - 36, 110, -1, { kind: 'child', hg: '', coat: true, arm: 'down', stoop: 0.3 }, [24, 22, 22]);
    } else {
      c.fillStyle = '#6e6e70'; c.fillRect(-60, CH - 40, CW + 120, 60);
      c.fillStyle = 'rgba(40,40,44,0.8)'; for (i = 0; i < 5; i++) { var bx = fract(S.t * 0.08 + i * 0.2) * CW, by = 110 + Math.sin(S.t * 3 + i) * 8 + i * 12; c.beginPath(); c.moveTo(bx - 6, by - 3); c.lineTo(bx, by); c.lineTo(bx + 6, by - 3); c.lineTo(bx, by - 1); c.closePath(); c.fill(); }
    }
  }
  reg('flash', function (c, S) {
    var p = S.p, desert = on(p.desert), u = S.uc, i;
    if (u < 0.28) { flashBase(c, S, false, desert); flat(c); wash(c, [150, 150, 150], 0.18); return; }
    if (u < 0.45) {
      flashBase(c, S, false, desert); flat(c);
      var w = sstep(0.28, 0.29, u) * (1 - sstep(0.43, 0.45, u) * 0.1);
      c.fillStyle = 'rgba(246,246,242,' + Math.min(1, w * 0.97 + 0.02).toFixed(3) + ')'; c.fillRect(0, 0, CW, CH); return;
    }
    if (u < 0.6) {
      flashBase(c, S, true, desert); flat(c);
      c.globalCompositeOperation = 'difference'; c.fillStyle = '#f0f0ee'; c.fillRect(0, 0, CW, CH); c.globalCompositeOperation = 'source-over';
      wash(c, [128, 128, 128], 0.15); return;
    }
    flashBase(c, S, true, desert); flat(c);
    wash(c, [120, 118, 116], 0.35);
    if (desert) {
      c.fillStyle = 'rgba(60,58,56,0.7)';
      for (i = 0; i < 160; i++) { var ax = fract(H(S.seed + i * 3) + S.t * 0.01) * CW, ay = fract(H(S.seed + i * 5) + S.t * (0.03 + H(i) * 0.03)) * CH; c.fillRect(ax, ay, 1.6, 1.6); }
    } else {
      c.strokeStyle = 'rgba(14,14,14,0.75)'; c.lineWidth = 2.2; c.beginPath();
      for (i = 0; i < 140; i++) { var sp = 0.5 + H(S.seed + i * 5) * 0.4, ry = fract(H(S.seed + i * 5 + 1) + S.t * sp * 0.6) * (CH + 60) - 30, rx = H(S.seed + i * 5 + 2) * (CW + 40) - 20 - ry * 0.06; c.moveTo(rx, ry); c.lineTo(rx - 2, ry + 24); }
      c.stroke();
    }
  });
  /* =====================================================================
   * 15. The map (SPEC 8, 9.6; R7): a briefing document on parchment.
   * ===================================================================== */
  var MS = 1.25;
  var REGFB = { europe: [18, 47, 36], west: [4, 49.5, 12], normandy: [-0.6, 49.35, 1.1], east: [34, 52, 21], med: [14, 36, 20], turkey: [32, 39.5, 12], atlantic: [-30, 52, 36], north: [20, 64, 16], pacific: [155, 15, 60], japan: [135, 33, 18], asia: [106, 29, 34] };
  var INKC = { axis: [24, 20, 17], aligned: [74, 60, 46], soviet: [112, 30, 24], japan: [46, 30, 22] };
  var INKA = { axis: 0.6, aligned: 0.26, soviet: 0.4, japan: 0.56 };
  var ARROWC = { axis: [22, 19, 16], allied: [142, 27, 27], soviet: [98, 20, 18] };
  var LEG = { axis: { en: 'Axis and occupied', tr: 'Mihver ve işgal altı' }, aligned: { en: 'Axis allies and Vichy', tr: 'Mihver müttefikleri, Vichy' },
    soviet: { en: 'Soviet annexations', tr: 'Sovyet ilhakları' }, japan: { en: 'Japanese empire and occupied', tr: 'Japon İmparatorluğu ve işgal altı' } };
  var PAPER = [226, 214, 182], SEA = [190, 190, 172], COAST = [56, 42, 28], RIVC = [66, 86, 104], LABEL = [34, 26, 18];
  var LANDP = {};
  function geo() { var g = WIN.WW2GEO; return (g && typeof g === 'object') ? g : null; }
  function regionName(v) {
    var g = geo(), r = typeof v === 'string' && REGFB[v] ? v : 'europe';
    if (g && g.regions && typeof v === 'string' && g.regions[v]) { r = v; }
    return r;
  }
  function mproj(reg, lon, lat) {
    var g = geo(), p = null;
    try { if (g && typeof g.project === 'function') { p = g.project(reg, lon, lat); } } catch (e) { p = null; }
    if (!p || !isFinite(p[0]) || !isFinite(p[1])) {
      var R = REGFB[reg] || REGFB.europe, L = lon;
      if ((reg === 'pacific' || reg === 'japan' || reg === 'asia') && L < 0) { L += 360; }
      p = [0.5 + (L - R[0]) * Math.cos(R[1] * PI / 180) / (R[2] * 16 / 9), 0.5 - (lat - R[1]) / R[2]];
    }
    return [p[0] * CW, p[1] * CH];
  }
  function place(k) { var g = geo(); return (typeof k === 'string' && g && g.places && g.places[k] && isArr(g.places[k].ll)) ? g.places[k] : null; }
  function locate(reg, v) {
    if (isArr(v) && v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number') { return mproj(reg, v[0], v[1]); }
    if (v && typeof v === 'object' && !isArr(v) && v.at != null) { return locate(reg, v.at); }
    var pl = place(v);
    return pl ? mproj(reg, pl.ll[0], pl.ll[1]) : null;
  }
  /* coast and lake paths with a slight hand wobble, built once per region */
  function regionPaths(reg) {
    var g = geo();
    if (LANDP[reg] && LANDP[reg].g === g) { return LANDP[reg]; }
    var R = g && g.regions && g.regions[reg], out = { land: null, lakes: null, rivers: [], ok: false, g: g }, i, j, ring, k = 0;
    if (!R || typeof WIN.Path2D !== 'function') { LANDP[reg] = out; return out; }
    function build(list, seed) {
      var P = new WIN.Path2D(), n = 0;
      for (i = 0; i < list.length; i++) {
        ring = list[i]; if (!isArr(ring) || ring.length < 6) { continue; }
        for (j = 0; j + 1 < ring.length; j += 2) {
          var x = ring[j] / 10000 * CW + (N1(k * 0.37, seed) - 0.5) * 1.1, y = ring[j + 1] / 10000 * CH + (N1(k * 0.37, seed + 5) - 0.5) * 1.1; k++;
          if (j) { P.lineTo(x, y); } else { P.moveTo(x, y); }
        }
        P.closePath(); n++;
      }
      return n ? P : null;
    }
    try {
      out.land = build(isArr(R.land) ? R.land : [], 11);
      out.lakes = build(isArr(R.lakes) ? R.lakes : [], 13);
      if (isArr(R.rivers)) {
        for (i = 0; i < R.rivers.length; i++) {
          var rv = R.rivers[i]; if (!rv || !isArr(rv.pts) || rv.pts.length < 4) { continue; }
          var pts = []; for (j = 0; j + 1 < rv.pts.length; j += 2) { pts.push(rv.pts[j] / 10000 * CW, rv.pts[j + 1] / 10000 * CH); }
          out.rivers.push({ k: rv.k, pts: pts });
        }
      }
      out.ok = !!out.land;
    } catch (e) { out.ok = false; }
    LANDP[reg] = out;
    return out;
  }
  function gratStep(span) { return span <= 1.5 ? 0.25 : (span <= 13 ? 2 : (span <= 22 ? 5 : 10)); }
  function degLabel(v, lat, lang) {
    var a = Math.abs(v), s = (a % 1) ? a.toFixed(2).replace(/0+$/, '') : String(a);
    if (lang === 'tr') { s = s.replace('.', ','); return s + '°' + (lat ? (v >= 0 ? 'K' : 'G') : (v >= 0 ? 'D' : 'B')); }
    return s + '°' + (lat ? (v >= 0 ? 'N' : 'S') : (v >= 0 ? 'E' : 'W'));
  }
  function paintMapBase(S, reg) {
    var cv = slot('mapBase', Math.round(CW * MS), Math.round(CH * MS)), g = cv.getContext('2d'), RP = regionPaths(reg), i, j;
    g.setTransform(MS, 0, 0, MS, 0, 0);
    g.fillStyle = rgba(SEA); g.fillRect(0, 0, CW, CH);
    if (RP.ok) {
      g.lineJoin = 'round';
      g.strokeStyle = rgba(shade(SEA, 0.78), 0.35); g.lineWidth = 16; g.stroke(RP.land);
      g.strokeStyle = rgba(SEA); g.lineWidth = 13; g.stroke(RP.land);
      g.strokeStyle = rgba(shade(SEA, 0.8), 0.45); g.lineWidth = 8; g.stroke(RP.land);
      g.strokeStyle = rgba(SEA); g.lineWidth = 6; g.stroke(RP.land);
      g.fillStyle = rgba(PAPER); g.fill(RP.land, 'evenodd');
      if (RP.lakes) { g.fillStyle = rgba(SEA); g.fill(RP.lakes, 'evenodd'); }
      g.strokeStyle = rgba(COAST, 0.9); g.lineWidth = 1.15; g.stroke(RP.land);
      g.save(); g.translate(0.45, 0.35); g.strokeStyle = rgba(COAST, 0.35); g.lineWidth = 0.6; g.stroke(RP.land); g.restore();
      if (RP.lakes) { g.lineWidth = 0.8; g.strokeStyle = rgba(COAST, 0.8); g.stroke(RP.lakes); }
      g.strokeStyle = rgba(RIVC, 0.85); g.lineCap = 'round';
      for (i = 0; i < RP.rivers.length; i++) {
        var pts = RP.rivers[i].pts; g.lineWidth = 0.95; g.beginPath(); g.moveTo(pts[0], pts[1]);
        for (j = 2; j < pts.length; j += 2) { g.lineTo(pts[j], pts[j + 1]); }
        g.stroke();
      }
      g.lineCap = 'butt';
    } else {
      g.fillStyle = rgba(mixc(PAPER, SEA, 0.5)); g.fillRect(0, 0, CW, CH);
    }
    /* graticule */
    var R = REGFB[reg] || REGFB.europe, span = R[2], st = gratStep(span), lat0 = R[1] - span * 0.7, lat1 = R[1] + span * 0.7;
    var lonSpan = span * 16 / 9 / Math.cos(R[1] * PI / 180), lon0 = R[0] - lonSpan * 0.7, lon1 = R[0] + lonSpan * 0.7, v, p0, p1;
    g.strokeStyle = rgba(COAST, 0.22); g.lineWidth = 0.7; g.setLineDash([3, 4]);
    g.font = fnt(9, 'italic', SERIF); g.fillStyle = rgba(COAST, 0.6);
    for (v = Math.ceil(lat0 / st) * st; v <= lat1; v += st) {
      p0 = mproj(reg, lon0, v); p1 = mproj(reg, lon1, v);
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
      var ly = (p0[1] + p1[1]) / 2; if (ly > 40 && ly < CH - 40) { g.fillText(degLabel(Math.round(v * 100) / 100, true, S.lang), 32, ly - 3); }
    }
    for (v = Math.ceil(lon0 / st) * st; v <= lon1; v += st) {
      p0 = mproj(reg, v, lat0); p1 = mproj(reg, v, lat1);
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
      var lx = (p0[0] + p1[0]) / 2, vv = v > 180 ? v - 360 : v; if (lx > 50 && lx < CW - 50) { g.fillText(degLabel(Math.round(vv * 100) / 100, false, S.lang), lx + 3, CH - 32); }
    }
    g.setLineDash([]);
    /* neatline */
    g.strokeStyle = rgba(COAST, 0.85); g.lineWidth = 1.6; g.strokeRect(22, 20, CW - 44, CH - 40);
    g.lineWidth = 0.6; g.strokeRect(27, 25, CW - 54, CH - 50);
    return cv;
  }
  function landMaskFor(S, reg) {
    var cv = slot('landMask', CW, CH), g = cv.getContext('2d'), RP = regionPaths(reg);
    if (RP.ok) { g.fillStyle = '#fff'; g.fill(RP.land, 'evenodd'); if (RP.lakes) { g.globalCompositeOperation = 'destination-out'; g.fill(RP.lakes, 'evenodd'); g.globalCompositeOperation = 'source-over'; } }
    else { g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH); }
    return cv;
  }
  var INKNOISE = null;
  function inkNoise() {
    if (INKNOISE) { return INKNOISE; }
    var w = 240, h = 135, cv = mk(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, x, y, o;
    for (y = 0; y < h; y++) { for (x = 0; x < w; x++) { o = (y * w + x) * 4; d[o] = d[o + 1] = d[o + 2] = 0; d[o + 3] = clamp(Math.round((fbm2(x / 9, y / 9, 61) - 0.35) * 420 + (N2(x / 2.2, y / 2.2, 67) - 0.5) * 60), 0, 255); } }
    g.putImageData(im, 0, 0); INKNOISE = cv;
    return cv;
  }
  function paintInk(name, S, reg, key, mask) {
    var g0 = geo(), P = g0 && g0.control && g0.control[key];
    if (!P || !isArr(P.layers)) { return null; }
    var cv = slot(name, CW, CH), g = cv.getContext('2d'), i, j, L, st, drew = false;
    g.lineJoin = 'round';
    for (i = 0; i < P.layers.length; i++) {
      L = P.layers[i]; if (!L || !isArr(L.rings)) { continue; }
      st = INKC[L.style] ? L.style : 'axis';
      g.beginPath();
      for (j = 0; j < L.rings.length; j++) {
        var r = L.rings[j]; if (!isArr(r) || r.length < 6) { continue; }
        for (var q = 0; q + 1 < r.length; q += 2) { var pp = mproj(reg, r[q], r[q + 1]); if (q) { g.lineTo(pp[0], pp[1]); } else { g.moveTo(pp[0], pp[1]); } }
        g.closePath(); drew = true;
      }
      g.fillStyle = rgba(INKC[st], INKA[st]); g.fill('evenodd');
      if (st === 'aligned') { g.save(); g.clip('evenodd'); g.fillStyle = g.createPattern(textures().hatch, 'repeat'); g.globalAlpha = 0.75; g.fillRect(0, 0, CW, CH); g.restore(); }
      g.strokeStyle = rgba(shade(INKC[st], 0.6), 0.45); g.lineWidth = 3.2; g.stroke();
      g.strokeStyle = rgba(shade(INKC[st], 0.5), 0.7); g.lineWidth = 1; g.stroke();
    }
    if (!drew) { return null; }
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.4; g.drawImage(inkNoise(), 0, 0, CW, CH); g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
    return cv;
  }
  /* the dissolve: each cell of a coarse grid turns at its own moment -
     gained ground spreads outward from what was held, lost ground recedes */
  function inkPlan(S, A, B) {
    var mw = 160, mh = 90, lo = slot('inkLo', mw, mh), g = lo.getContext('2d'), n = mw * mh, a = new Uint8Array(n), b = new Uint8Array(n), i, d;
    function read(cv, into) { g.clearRect(0, 0, mw, mh); if (!cv) { return; } g.drawImage(cv, 0, 0, mw, mh); d = g.getImageData(0, 0, mw, mh).data; for (i = 0; i < n; i++) { into[i] = d[i * 4 + 3] > 24 ? 1 : 0; } }
    read(A, a); read(B, b);
    function dist(src, inv) {
      var D = new Float32Array(n), x, y, k;
      for (i = 0; i < n; i++) { D[i] = (inv ? !src[i] : src[i]) ? 0 : 1e6; }
      for (y = 0; y < mh; y++) { for (x = 0; x < mw; x++) { k = y * mw + x; if (x) { D[k] = Math.min(D[k], D[k - 1] + 1); } if (y) { D[k] = Math.min(D[k], D[k - mw] + 1); if (x) { D[k] = Math.min(D[k], D[k - mw - 1] + 1.41); } if (x < mw - 1) { D[k] = Math.min(D[k], D[k - mw + 1] + 1.41); } } } }
      for (y = mh - 1; y >= 0; y--) { for (x = mw - 1; x >= 0; x--) { k = y * mw + x; if (x < mw - 1) { D[k] = Math.min(D[k], D[k + 1] + 1); } if (y < mh - 1) { D[k] = Math.min(D[k], D[k + mw] + 1); if (x < mw - 1) { D[k] = Math.min(D[k], D[k + mw + 1] + 1.41); } if (x) { D[k] = Math.min(D[k], D[k + mw - 1] + 1.41); } } } }
      return D;
    }
    var T = new Float32Array(n), x2, y2, mx = 1;
    if (!A) {
      var dOut = dist(b, true);
      for (i = 0; i < n; i++) { if (b[i] && dOut[i] < 1e5 && dOut[i] > mx) { mx = dOut[i]; } }
      for (i = 0; i < n; i++) { x2 = i % mw; y2 = (i / mw) | 0; T[i] = b[i] ? clamp((1 - dOut[i] / mx) * 0.75 + fbm2(x2 / 7, y2 / 7, 71) * 0.25, 0, 1) : 1; }
    } else {
      var dA = dist(a, false), dB = dist(b, false), mA = 1, mB = 1;
      for (i = 0; i < n; i++) { if (b[i] && !a[i] && dA[i] < 1e5) { mA = Math.max(mA, dA[i]); } if (a[i] && !b[i] && dB[i] < 1e5) { mB = Math.max(mB, dB[i]); } }
      for (i = 0; i < n; i++) {
        x2 = i % mw; y2 = (i / mw) | 0; var nz = fbm2(x2 / 6, y2 / 6, 73);
        if (b[i] && !a[i]) { T[i] = clamp((dA[i] / mA) * 0.82 + nz * 0.18, 0, 1); }
        else if (a[i] && !b[i]) { T[i] = clamp((1 - dB[i] / mB) * 0.82 + nz * 0.18, 0, 1); }
        else { T[i] = 0.3 + nz * 0.4; }
      }
    }
    var mc = slot('inkMask', mw, mh);
    return { T: T, mw: mw, mh: mh, cv: mc, im: mc.getContext('2d').createImageData(mw, mh) };
  }
  function inkMaskAt(plan, k) {
    var T = plan.T, d = plan.im.data, n = plan.mw * plan.mh, i, m;
    for (i = 0; i < n; i++) { m = clamp((k - T[i]) / 0.07 + 0.5, 0, 1); d[i * 4 + 3] = (m * 255) | 0; }
    plan.cv.getContext('2d').putImageData(plan.im, 0, 0);
    return plan.cv;
  }
  function drawInk(c, S, u) {
    var C = S.C, A = C.inkA, B = C.inkB, k;
    if (!A && !B) { return; }
    if (A && B) { k = sstep(0.22, 0.8, u); } else { k = sstep(0.0, 0.3, u); }
    var from = B ? A : null, to = B || A;
    if (k >= 1 || !C.plan) { c.drawImage(k >= 1 || !from ? to : from, 0, 0); return; }
    if (k <= 0) { if (from) { c.drawImage(from, 0, 0); } return; }
    var m = inkMaskAt(C.plan, k), w1 = slot('inkW1', CW, CH), g1 = w1.getContext('2d');
    g1.imageSmoothingEnabled = true; g1.drawImage(m, 0, 0, CW, CH); g1.globalCompositeOperation = 'source-in'; g1.drawImage(to, 0, 0); g1.globalCompositeOperation = 'source-over';
    if (from) {
      var w2 = slot('inkW2', CW, CH), g2 = w2.getContext('2d');
      g2.drawImage(from, 0, 0); g2.globalCompositeOperation = 'destination-out'; g2.drawImage(m, 0, 0, CW, CH); g2.globalCompositeOperation = 'source-over';
      c.drawImage(w2, 0, 0);
    }
    c.drawImage(w1, 0, 0);
  }
  /* curves through points (Catmull-Rom), sampled */
  function spline(pts, per) {
    var out = [], i, t, n = pts.length;
    if (n < 2) { return pts.slice(); }
    for (i = 0; i < n - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
      for (t = 0; t < per; t++) {
        var s = t / per, s2 = s * s, s3 = s2 * s;
        out.push([0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * s + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * s2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * s3),
                  0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * s + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * s2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * s3)]);
      }
    }
    out.push(pts[n - 1].slice());
    return out;
  }
  function resample(pts, n) {
    var L = [0], i, tot = 0, out = [], j = 0;
    for (i = 1; i < pts.length; i++) { tot += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(tot); }
    for (i = 0; i < n; i++) {
      var d = tot * i / (n - 1);
      while (j < L.length - 2 && L[j + 1] < d) { j++; }
      var seg = (L[j + 1] - L[j]) || 1, k = clamp((d - L[j]) / seg, 0, 1);
      out.push([lerp(pts[j][0], pts[j + 1] ? pts[j + 1][0] : pts[j][0], k), lerp(pts[j][1], pts[j + 1] ? pts[j + 1][1] : pts[j][1], k)]);
    }
    return out;
  }
  /* a tapered brush arrow drawn up to fraction k of its length */
  function brushArrow(c, pts, k, col, w0, seed) {
    var P = spline(pts, 14), L = [0], i, tot = 0;
    for (i = 1; i < P.length; i++) { tot += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(tot); }
    if (tot < 12) { return; }
    var end = Math.max(0, tot * k - 8), headL = Math.min(26, 10 + tot * 0.08), sh = Math.max(0, end - headL * 0.6), left = [], right = [], last = 0;
    w0 = w0 * clamp(tot / 220, 0.6, 1);
    for (i = 0; i < P.length && L[i] <= sh; i++) {
      var a = i ? Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) : Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]);
      var f = L[i] / Math.max(1, sh), w = w0 * (1 - f * 0.45) * (i === 0 ? 0.7 : 1) * (1 + (N1(L[i] * 0.05, seed) - 0.5) * 0.28);
      left.push([P[i][0] - Math.sin(a) * w / 2, P[i][1] + Math.cos(a) * w / 2]); right.push([P[i][0] + Math.sin(a) * w / 2, P[i][1] - Math.cos(a) * w / 2]); last = i;
    }
    if (!left.length) { return; }
    var ei = 0; while (ei < P.length - 1 && L[ei] < end) { ei++; }
    var tip = P[ei], back = P[Math.max(0, ei - 1)], ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
    if (ei > 0 && L[ei] > end) { var kk = (end - L[ei - 1]) / ((L[ei] - L[ei - 1]) || 1); tip = [lerp(P[ei - 1][0], P[ei][0], kk), lerp(P[ei - 1][1], P[ei][1], kk)]; }
    var hw = w0 * 1.25, bx = tip[0] - Math.cos(ang) * headL, by = tip[1] - Math.sin(ang) * headL;
    c.fillStyle = rgba(col, 0.9); c.beginPath(); c.moveTo(left[0][0], left[0][1]);
    for (i = 1; i < left.length; i++) { c.lineTo(left[i][0], left[i][1]); }
    c.lineTo(bx - Math.sin(ang) * w0 * 0.3, by + Math.cos(ang) * w0 * 0.3);
    c.lineTo(bx - Math.sin(ang) * hw - Math.cos(ang) * 4, by + Math.cos(ang) * hw - Math.sin(ang) * 4);
    c.lineTo(tip[0], tip[1]);
    c.lineTo(bx + Math.sin(ang) * hw - Math.cos(ang) * 4, by - Math.cos(ang) * hw - Math.sin(ang) * 4);
    c.lineTo(bx + Math.sin(ang) * w0 * 0.3, by - Math.cos(ang) * w0 * 0.3);
    for (i = right.length - 1; i >= 0; i--) { c.lineTo(right[i][0], right[i][1]); }
    c.closePath(); c.fill();
    c.strokeStyle = rgba(shade(col, 0.6), 0.55); c.lineWidth = 0.9; c.stroke();
    c.strokeStyle = rgba(PAPER, 0.28); c.lineWidth = 0.8; c.beginPath();
    for (i = 2; i < left.length - 2; i++) { if (N1(i * 0.6, seed + 3) > 0.45) { var mx2 = lerp(left[i][0], right[i][0], 0.35), my2 = lerp(left[i][1], right[i][1], 0.35); c.moveTo(mx2, my2); c.lineTo(lerp(left[i + 1][0], right[i + 1][0], 0.35), lerp(left[i + 1][1], right[i + 1][1], 0.35)); } }
    c.stroke();
  }
  function frontLine(c, pts, seed) {
    if (pts.length < 2) { return; }
    var P = spline(pts, 6), i;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = rgba([74, 16, 12], 0.25); c.lineWidth = 7; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (i = 1; i < P.length; i++) { c.lineTo(P[i][0], P[i][1]); } c.stroke();
    c.strokeStyle = rgba([70, 14, 10], 0.92); c.lineWidth = 2.8; c.stroke();
    c.fillStyle = rgba([70, 14, 10], 0.92);
    var acc = 0;
    for (i = 1; i < P.length; i++) {
      var dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], d = hyp(dx, dy); acc += d;
      if (acc > 15 && d > 0) { acc = 0; var nx = -dy / d, ny = dx / d, mx = P[i][0], my = P[i][1];
        c.beginPath(); c.moveTo(mx - dx / d * 4, my - dy / d * 4); c.lineTo(mx + nx * 6, my + ny * 6); c.lineTo(mx + dx / d * 4, my + dy / d * 4); c.closePath(); c.fill(); }
    }
    c.lineCap = 'butt';
  }
  function stainAt(c, x, y, R, k, seed) {
    if (k <= 0 || R <= 0) { return; }
    var n = 56, i, rr = R * (0.25 + 0.75 * k);
    c.beginPath();
    for (i = 0; i <= n; i++) {
      var a = i / n * TAU, f = 0.86 + 0.28 * fbm1(a * 1.6 + seed, seed) + (H(seed + (i % n)) > 0.9 ? 0.18 * k : 0);
      var px = x + Math.cos(a) * rr * f, py = y + Math.sin(a) * rr * f * 0.92;
      if (i) { c.lineTo(px, py); } else { c.moveTo(px, py); }
    }
    c.closePath();
    c.fillStyle = rgba([86, 22, 16], 0.34 * Math.min(1, k * 1.5)); c.fill();
    c.strokeStyle = rgba([70, 16, 12], 0.12); c.lineWidth = 7; c.stroke();
    c.strokeStyle = rgba([66, 14, 10], 0.7); c.lineWidth = 2.2; c.stroke();
    if (k > 0.55) {
      var rr2 = rr * 1.32, ta = sstep(0.55, 1, k);
      c.strokeStyle = rgba([142, 27, 27], 0.85 * ta); c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, rr2, 0, TAU); c.stroke();
      c.fillStyle = rgba([142, 27, 27], 0.85 * ta);
      for (i = 0; i < 16; i++) { var an = i / 16 * TAU; c.beginPath(); c.moveTo(x + Math.cos(an - 0.06) * rr2, y + Math.sin(an - 0.06) * rr2); c.lineTo(x + Math.cos(an) * (rr2 - 6), y + Math.sin(an) * (rr2 - 6)); c.lineTo(x + Math.cos(an + 0.06) * rr2, y + Math.sin(an + 0.06) * rr2); c.fill(); }
    }
  }
  /* labels, cartouche, legend, compass and scale: the printed top layer */
  function niceKm(v) { var s = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000], i; for (i = s.length - 1; i >= 0; i--) { if (s[i] <= v) { return s[i]; } } return 1; }
  function boxHit(B, x, y, w, h) { for (var i = 0; i < B.length; i++) { var b = B[i]; if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) { return true; } } return false; }
  function boxOverlap(B, x, y, w, h) { var a = 0; for (var i = 0; i < B.length; i++) { var b = B[i], ox = Math.min(x + w, b[0] + b[2]) - Math.max(x, b[0]), oy = Math.min(y + h, b[1] + b[3]) - Math.max(y, b[1]); if (ox > 0 && oy > 0) { a += ox * oy; } } return a; }
  function mlabel(g, B, txt, x, y, kind, force) {
    var st = { capital: [13, 'bold', 0.8, 1], city: [12, '', 0.3, 0], port: [12, '', 0.3, 0], town: [11, '', 0.2, 0], site: [12, 'italic', 0.3, 0], island: [12, 'italic', 0.5, 0],
      sea: [12, 'italic', 3, 2], strait: [11, 'italic', 1, 2], lake: [11, 'italic', 1, 2], region: [11, 'italic', 3, 3], country: [15, '', 5, 4], river: [11, 'italic', 1, 2] }[kind] || [12, '', 0.3, 0];
    var caps = kind === 'capital' || kind === 'sea' || kind === 'region' || kind === 'country';
    var t = caps ? upper(txt, g.lang || 'en') : txt, col = st[3] === 2 ? [50, 70, 92] : (st[3] === 3 ? [104, 74, 46] : (st[3] === 4 ? [110, 84, 60] : LABEL));
    g.font = fnt(st[0], st[1], SERIF);
    var w = spacedW(g, t, st[2]), h = st[0] + 2, marker = !(kind === 'sea' || kind === 'strait' || kind === 'lake' || kind === 'region' || kind === 'country' || kind === 'island' || kind === 'river');
    var cand = marker ? [[x + 6, y - h / 2 + 4], [x - 6 - w, y - h / 2 + 4], [x - w / 2, y - h - 5], [x - w / 2, y + 8],
      [x + 5, y - h - 2], [x + 5, y + 5], [x - 5 - w, y - h - 2], [x - 5 - w, y + 5], [x + 6, y - h - 14], [x + 6, y + 16], [x - 6 - w, y - h - 14], [x - 6 - w, y + 16]]
      : [[x - w / 2, y - h / 2], [x - w / 2, y - h / 2 - h - 4], [x - w / 2, y + h / 2 + 4]];
    var pick2 = null, i, bestA = 1e12;
    for (i = 0; i < cand.length; i++) {
      var cx = clamp(cand[i][0], 34, CW - 34 - w), cy = clamp(cand[i][1], 30, CH - 30 - h), moved = cx !== cand[i][0] || cy !== cand[i][1];
      if (!moved && !boxHit(B, cx - 2, cy - 1, w + 4, h + 2)) { pick2 = [cx, cy]; break; }
      if (force) { var oa = boxOverlap(B, cx - 2, cy - 1, w + 4, h + 2) + (moved ? 400 : 0) + i; if (oa < bestA) { bestA = oa; pick2 = [cx, cy]; } }
    }
    if (!pick2) { return false; }
    if (marker) {
      g.fillStyle = rgba(LABEL);
      if (kind === 'capital') { g.beginPath(); g.arc(x, y, 4, 0, TAU); g.lineWidth = 1.3; g.strokeStyle = rgba(LABEL); g.stroke(); g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); }
      else if (kind === 'site') { g.strokeStyle = rgba([120, 24, 20]); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
      else { g.beginPath(); g.arc(x, y, kind === 'town' ? 2 : 2.7, 0, TAU); g.fill(); }
    }
    g.textBaseline = 'top';
    g.strokeStyle = rgba(PAPER, 0.85); g.lineWidth = 3; g.lineJoin = 'round'; spaced(g, t, pick2[0], pick2[1], st[2], 'left', true);
    g.fillStyle = rgba(col, 0.35); spaced(g, t, pick2[0] + 0.5, pick2[1] + 0.7, st[2], 'left');
    g.fillStyle = rgba(col, kind === 'country' ? 0.78 : 0.96); spaced(g, t, pick2[0], pick2[1], st[2], 'left');
    g.textBaseline = 'alphabetic';
    B.push([pick2[0] - 2, pick2[1] - 1, w + 4, h + 2]);
    return true;
  }
  function compassRose(g, x, y, r, lang) {
    var i, a;
    g.strokeStyle = rgba(COAST, 0.8); g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r * 0.78, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.7, 0, TAU); g.stroke();
    for (i = 0; i < 32; i++) { a = i / 32 * TAU; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.lineTo(x + Math.cos(a) * r * (i % 4 ? 0.74 : 0.78), y + Math.sin(a) * r * (i % 4 ? 0.74 : 0.78)); g.stroke(); }
    for (i = 0; i < 8; i++) {
      a = -PI / 2 + i * PI / 4; var L = i % 2 ? r * 0.55 : r, w = i % 2 ? r * 0.1 : r * 0.16;
      g.fillStyle = rgba(i === 0 ? [120, 24, 20] : COAST); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x + Math.cos(a + PI / 2) * w, y + Math.sin(a + PI / 2) * w); g.closePath(); g.fill();
      g.fillStyle = rgba(PAPER); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x + Math.cos(a - PI / 2) * w, y + Math.sin(a - PI / 2) * w); g.closePath(); g.fill();
      g.strokeStyle = rgba(COAST); g.lineWidth = 0.6; g.stroke();
    }
    g.font = fnt(12, 'bold', SERIF); g.textAlign = 'center'; g.fillStyle = rgba(COAST); g.fillText(lang === 'tr' ? 'K' : 'N', x, y - r - 4); g.textAlign = 'left';
  }
  function paintMapTop(S, reg, p) {
    var cv = slot('mapTop', Math.round(CW * MS), Math.round(CH * MS)), g = cv.getContext('2d'), L = S.lang, B = [], i, xy, pl, g0 = geo(), act = [];
    g.setTransform(MS, 0, 0, MS, 0, 0); g.lang = L;
    function addAct(v) { var q = locate(reg, v); if (q) { act.push(q); } }
    var arrows = arr(p.arrows), front = arr(p.front), stains = arr(p.stains);
    for (i = 0; i < arrows.length; i++) { var A = arrows[i]; if (isArr(A)) { addAct(A[0]); addAct(A[1]); } else if (A && typeof A === 'object') { addAct(A.from); addAct(A.to); } }
    for (i = 0; i < front.length; i++) { addAct(front[i]); }
    for (i = 0; i < stains.length; i++) { if (stains[i]) { addAct(stains[i].at); } }
    var labs = arr(p.labels);
    for (i = 0; i < labs.length; i++) { addAct(labs[i]); }
    var fx = 0.5, fy = 0.5;
    if (act.length) { fx = 0; fy = 0; for (i = 0; i < act.length; i++) { fx += clamp(act[i][0], 0, CW); fy += clamp(act[i][1], 0, CH); } fx = fx / act.length / CW; fy = fy / act.length / CH; }
    S.C.focus = [clamp(0.5 + (fx - 0.5) * 0.8, 0.25, 0.75), clamp(0.5 + (fy - 0.5) * 0.8, 0.25, 0.75)];
    /* corners: the cartouche goes opposite the action */
    var cl = fx > 0.5 ? 0 : 1, ct = fy > 0.5 ? 0 : 1, title = T(p.title, L), bestN = 1e9, cc2, cn;
    for (cc2 = 0; cc2 < 4; cc2++) {
      var ql = cc2 % 2, qt = cc2 < 2 ? 1 : 0, x0 = ql ? 30 : CW - 470, y0 = qt ? 30 : CH - 150; cn = 0;
      for (i = 0; i < act.length; i++) { if (act[i][0] > x0 && act[i][0] < x0 + 440 && act[i][1] > y0 && act[i][1] < y0 + 120) { cn++; } }
      cn += (ql === cl ? 0 : 0.5) + (qt === ct ? 0 : 0.5);
      if (cn < bestN) { bestN = cn; cl = ql; ct = qt; }
    }
    var tbox = null;
    if (title) {
      var tt = upper(title, L), f = fitFont(g, tt, 16, '', SERIF, 2.2, 400), tw = spacedW(g, tt, 2.2 * f / 16);
      var bw = tw + 44, bh = 44, bx = cl ? 40 : CW - 40 - bw, by = ct ? 38 : CH - 38 - bh - 30;
      tbox = [bx, by, bw, bh];
      g.fillStyle = rgba(mixc(PAPER, [255, 255, 255], 0.25), 0.94); g.fillRect(bx, by, bw, bh);
      g.strokeStyle = rgba(COAST); g.lineWidth = 1.6; g.strokeRect(bx, by, bw, bh); g.lineWidth = 0.6; g.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      g.font = fnt(f, '', SERIF); g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,0.25)'; spaced(g, tt, bx + bw / 2 + 0.6, by + bh / 2 + 1.2, 2.2 * f / 16, 'center');
      g.fillStyle = rgba(LABEL); spaced(g, tt, bx + bw / 2, by + bh / 2, 2.2 * f / 16, 'center'); g.textBaseline = 'alphabetic';
      B.push([bx - 4, by - 4, bw + 8, bh + 8]);
    }
    /* legend for the occupation inks */
    var styles = {}, dates = [];
    [p.ink, p.inkTo].forEach(function (k) { var P = g0 && g0.control && typeof k === 'string' && g0.control[k]; if (P && isArr(P.layers)) { if (P.d) { dates.push(T(P.d, L)); } P.layers.forEach(function (ly) { if (ly && INKC[ly.style]) { styles[ly.style] = 1; } }); } });
    var sk = Object.keys(styles);
    if (sk.length) {
      var lx = tbox ? tbox[0] : (cl ? 40 : CW - 240), ly = tbox ? (ct ? tbox[1] + tbox[3] + 8 : tbox[1] - 18 - sk.length * 17) : (ct ? 40 : CH - 70 - sk.length * 17);
      g.font = fnt(11, 'italic', SERIF);
      var lw = 0; for (i = 0; i < sk.length; i++) { lw = Math.max(lw, g.measureText(T(LEG[sk[i]], L)).width); }
      var dl = dates.join(' → '); g.font = fnt(10, '', SERIF); lw = Math.max(lw + 26, spacedW(g, upper(dl, L), 1.5)) + 16;
      g.fillStyle = rgba(mixc(PAPER, [255, 255, 255], 0.2), 0.9); g.fillRect(lx, ly, lw, sk.length * 17 + (dl ? 20 : 8));
      g.strokeStyle = rgba(COAST, 0.8); g.lineWidth = 0.7; g.strokeRect(lx, ly, lw, sk.length * 17 + (dl ? 20 : 8));
      for (i = 0; i < sk.length; i++) {
        var yy = ly + 8 + i * 17; g.fillStyle = rgba(INKC[sk[i]], Math.max(0.35, INKA[sk[i]])); g.fillRect(lx + 8, yy, 18, 10);
        if (sk[i] === 'aligned') { g.fillStyle = g.createPattern(textures().hatch, 'repeat'); g.fillRect(lx + 8, yy, 18, 10); }
        g.fillStyle = rgba(LABEL); g.font = fnt(11, 'italic', SERIF); g.fillText(T(LEG[sk[i]], L), lx + 32, yy + 9);
      }
      if (dl) { g.font = fnt(10, '', SERIF); g.fillStyle = rgba(LABEL, 0.85); spaced(g, upper(dl, L), lx + 8, ly + sk.length * 17 + 16, 1.5, 'left'); }
      B.push([lx - 4, ly - 4, lw + 8, sk.length * 17 + 28]);
    }
    /* compass rose and scale bar in the other corners */
    var rx = cl ? CW - 80 : 80, ry = ct ? CH - 92 : 84;
    compassRose(g, rx, ry, 30, L); B.push([rx - 40, ry - 50, 80, 90]);
    var R = REGFB[reg] || REGFB.europe, pxkm = CH / R[2] / 111.2, km = niceKm(130 / pxkm), bl = km * pxkm, sx = cl ? CW - 60 - bl : 60, sy = ct ? CH - 44 : 50;
    if (!cl) { sx = CW - 60 - bl; }
    if (cl && ct) { sx = 60; }
    g.fillStyle = rgba(COAST); g.strokeStyle = rgba(COAST); g.lineWidth = 0.8;
    for (i = 0; i < 4; i++) { if (i % 2 === 0) { g.fillRect(sx + i * bl / 4, sy, bl / 4, 4); } g.strokeRect(sx + i * bl / 4, sy, bl / 4, 4); }
    g.font = fnt(9, '', SERIF); g.textAlign = 'center';
    var fmt = function (v) { return L === 'tr' ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
    g.fillText('0', sx, sy - 3); g.fillText(fmt(km / 2), sx + bl / 2, sy - 3); g.fillText(fmt(km) + ' km', sx + bl, sy - 3); g.textAlign = 'left';
    B.push([sx - 6, sy - 14, bl + 30, 22]);
    /* requested labels first (forced), then countries, rivers, seas;
       every requested marker is an obstacle before any text is set, and capitals are placed first */
    for (i = 0; i < arrows.length; i++) {
      var A2 = arrows[i], f2 = null, t2 = null;
      if (isArr(A2)) { f2 = locate(reg, A2[0]); t2 = locate(reg, A2[1]); }
      else if (A2 && typeof A2 === 'object') { var vv = arr(A2.via); f2 = locate(reg, vv.length ? vv[vv.length - 1] : A2.from); t2 = locate(reg, A2.to); }
      if (f2 && t2) {
        var adx = t2[0] - f2[0], ady = t2[1] - f2[1], adl = Math.sqrt(adx * adx + ady * ady) || 1, asx = t2[0] - adx / adl * 34, asy = t2[1] - ady / adl * 34;
        B.push([Math.min(asx, t2[0]) - 6, Math.min(asy, t2[1]) - 6, Math.abs(t2[0] - asx) + 12, Math.abs(t2[1] - asy) + 12]);
      }
    }
    var PRI = { capital: 0, city: 1, port: 1, site: 2, town: 3, island: 4 };
    var lord = [];
    for (i = 0; i < labs.length; i++) {
      var lb0 = labs[i], at0 = typeof lb0 === 'string' ? lb0 : (lb0 && lb0.at), pk0 = place(typeof at0 === 'string' ? at0 : null), q0 = locate(reg, at0);
      var kd0 = (lb0 && typeof lb0 === 'object' && lb0.kind) || (pk0 ? pk0.kind : 'city');
      if (q0 && PRI[kd0] !== undefined) { B.push([q0[0] - 3, q0[1] - 3, 6, 6]); }
      lord.push([PRI[kd0] !== undefined ? PRI[kd0] : 5, i]);
    }
    lord.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    for (var li = 0; li < lord.length; li++) {
      i = lord[li][1];
      var lb = labs[i];
      if (typeof lb === 'string') { pl = place(lb); if (!pl) { continue; } xy = mproj(reg, pl.ll[0], pl.ll[1]); if (xy[0] < 20 || xy[0] > CW - 20 || xy[1] < 20 || xy[1] > CH - 20) { continue; } mlabel(g, B, T(pl, L) || lb, xy[0], xy[1], pl.kind || 'city', true); }
      else if (lb && typeof lb === 'object') { xy = locate(reg, lb.at); if (!xy) { continue; } var pk = place(typeof lb.at === 'string' ? lb.at : null); mlabel(g, B, T(lb.t, L) || (pk ? T(pk, L) : ''), xy[0], xy[1], lb.kind || (pk ? pk.kind : 'city'), true); }
    }
    var cs = arr(p.countries);
    for (i = 0; i < cs.length; i++) { pl = place(cs[i]); if (!pl) { continue; } xy = mproj(reg, pl.ll[0], pl.ll[1]); if (xy[0] < 40 || xy[0] > CW - 40 || xy[1] < 40 || xy[1] > CH - 40) { continue; } mlabel(g, B, T(pl, L), xy[0], xy[1], 'country', false); }
    var rs = arr(p.rivers), RP = regionPaths(reg);
    for (i = 0; i < rs.length; i++) {
      var best = null, bl2 = 0;
      for (var j = 0; j < RP.rivers.length; j++) {
        if (RP.rivers[j].k !== rs[i]) { continue; }
        var pts = RP.rivers[j].pts, q, len = 0;
        for (q = 2; q < pts.length; q += 2) { if (pts[q] > 60 && pts[q] < CW - 60 && pts[q + 1] > 50 && pts[q + 1] < CH - 50) { len += hyp(pts[q] - pts[q - 2], pts[q + 1] - pts[q - 1]); } }
        if (len > bl2) { bl2 = len; best = pts; }
      }
      if (!best || bl2 < 30) { continue; }
      var inside = []; for (q = 0; q < best.length; q += 2) { if (best[q] > 60 && best[q] < CW - 60 && best[q + 1] > 50 && best[q + 1] < CH - 50) { inside.push(q); } }
      var rn = g0 && g0.rivers && g0.rivers[rs[i]] ? T(g0.rivers[rs[i]], L) : rs[i].charAt(0).toUpperCase() + rs[i].slice(1).replace(/_/g, ' ');
      g.font = fnt(11, 'italic', SERIF);
      var rtw = g.measureText(rn).width, fr = [0.5, 0.38, 0.62, 0.26, 0.74, 0.15, 0.85], placed = false;
      for (var fi = 0; fi < fr.length && !placed; fi++) {
        var mid = inside[Math.min(inside.length - 1, Math.floor(inside.length * fr[fi]))], nx2 = Math.min(best.length - 2, mid + 2), a = Math.atan2(best[nx2 + 1] - best[mid + 1], best[nx2] - best[mid]);
        if (a > PI / 2) { a -= PI; } if (a < -PI / 2) { a += PI; }
        var ca = Math.cos(a), sa = Math.sin(a), ox = best[mid], oy = best[mid + 1], xs = [], ys = [];
        [[4, -16], [8 + rtw, -16], [4, 0], [8 + rtw, 0]].forEach(function (c) { xs.push(ox + c[0] * ca - c[1] * sa); ys.push(oy + c[0] * sa + c[1] * ca); });
        var bx0 = Math.min.apply(null, xs), by0 = Math.min.apply(null, ys), bw0 = Math.max.apply(null, xs) - bx0, bh0 = Math.max.apply(null, ys) - by0;
        if (bx0 < 30 || by0 < 28 || bx0 + bw0 > CW - 30 || by0 + bh0 > CH - 28 || boxHit(B, bx0, by0, bw0, bh0)) { continue; }
        g.save(); g.translate(ox, oy); g.rotate(a);
        g.strokeStyle = rgba(PAPER, 0.8); g.lineWidth = 3; g.strokeText(rn, 4, -4); g.fillStyle = rgba(RIVC); g.fillText(rn, 4, -4); g.restore();
        B.push([bx0, by0, bw0, bh0]); placed = true;
      }
    }
    if (on(p.seas) && g0 && g0.places) {
      for (var key in g0.places) {
        if (!Object.prototype.hasOwnProperty.call(g0.places, key)) { continue; }
        pl = g0.places[key]; if (!pl || pl.kind !== 'sea' || !isArr(pl.ll)) { continue; }
        xy = mproj(reg, pl.ll[0], pl.ll[1]); if (xy[0] < CW * 0.06 || xy[0] > CW * 0.94 || xy[1] < CH * 0.08 || xy[1] > CH * 0.92) { continue; }
        mlabel(g, B, T(pl, L), xy[0], xy[1], 'sea', false);
      }
    }
    return cv;
  }
  /* the paper itself: fibre, age, folds - one sheet for every map */
  function paperFX() {
    var cv = SLOTS.paperFX;
    if (cv && cv.width === CW) { return cv; }
    cv = slot('paperFX', CW, CH);
    var g = cv.getContext('2d'), i;
    g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, CW, CH);
    g.globalAlpha = 0.7; g.fillStyle = g.createPattern(textures().paper, 'repeat'); g.fillRect(0, 0, CW, CH); g.globalAlpha = 1;
    for (i = 0; i < 7; i++) { var sx = H(401 + i) * CW, sy = H(409 + i) * CH, sr = 40 + H(417 + i) * 120; var sg = g.createRadialGradient(sx, sy, 0, sx, sy, sr); sg.addColorStop(0, 'rgba(90,70,40,0.22)'); sg.addColorStop(1, 'rgba(90,70,40,0)'); g.fillStyle = sg; g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); }
    g.strokeStyle = 'rgba(90,64,34,0.25)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(CW * 0.78, CH * 0.24, 46, 42, 0.3, 0.3, 5.6); g.stroke();
    var fx = CW * 0.5 + 6, fy = CH * 0.5 - 4;
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(fx - 1, 0, 1.5, CH); g.fillRect(0, fy - 1, CW, 1.5);
    g.fillStyle = 'rgba(40,30,20,0.35)'; g.fillRect(fx + 0.5, 0, 2.2, CH); g.fillRect(0, fy + 0.5, CW, 2.2);
    g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(fx, 0, CW - fx, CH);
    var eg = g.createRadialGradient(CW / 2, CH / 2, CH * 0.45, CW / 2, CH / 2, CW * 0.62); eg.addColorStop(0, 'rgba(60,40,20,0)'); eg.addColorStop(1, 'rgba(60,40,20,0.45)'); g.fillStyle = eg; g.fillRect(0, 0, CW, CH);
    return cv;
  }
  reg('map', function (c, S) {
    var p = S.p, C = S.C, reg = regionName(p.region), u = S.uc, i;
    if (!C.base) {
      C.reg = reg; C.base = paintMapBase(S, reg); C.top = paintMapTop(S, reg, p); C.fx = paperFX();
      var mask = landMaskFor(S, reg), ik = typeof p.ink === 'string' ? p.ink : (typeof p.inkTo === 'string' ? p.inkTo : null), it = typeof p.ink === 'string' && typeof p.inkTo === 'string' ? p.inkTo : null;
      C.inkA = ik ? paintInk('inkA', S, reg, ik, mask) : null; C.inkB = it ? paintInk('inkB', S, reg, it, mask) : null;
      if (!C.inkA && C.inkB) { C.inkA = C.inkB; C.inkB = null; }
      try { C.plan = (C.inkA || C.inkB) ? (C.inkB ? inkPlan(S, C.inkA, C.inkB) : inkPlan(S, null, C.inkA)) : null; } catch (e) { C.plan = null; }
      if (C.plan && !C.inkB) { C.inkB = C.inkA; C.inkA = null; C.single = true; }
      C.arrows = [];
      var arrows = arr(p.arrows);
      for (i = 0; i < arrows.length; i++) {
        var A = arrows[i], pts = [], side = 'axis', via = [];
        if (isArr(A)) { pts = [A[0], A[1]]; side = typeof A[2] === 'string' ? A[2] : 'axis'; }
        else if (A && typeof A === 'object') { pts = [A.from, A.to]; via = arr(A.via); side = typeof A.side === 'string' ? A.side : 'axis'; }
        var P2 = [locate(reg, pts[0])], j;
        for (j = 0; j < via.length; j++) { P2.push(locate(reg, via[j])); }
        P2.push(locate(reg, pts[1]));
        var ok = true; for (j = 0; j < P2.length; j++) { if (!P2[j]) { ok = false; } }
        if (ok && P2.length >= 2) { C.arrows.push({ pts: P2, col: ARROWC[side] || ARROWC.axis }); }
      }
      function line(v) { var out = [], q, a2 = arr(v); for (q = 0; q < a2.length; q++) { var pp = locate(reg, a2[q]); if (pp) { out.push(pp); } } return out; }
      var f0 = line(p.front), f1 = line(p.frontTo);
      C.f0 = f0.length >= 2 ? resample(f0, 40) : null; C.f1 = f1.length >= 2 ? resample(f1, 40) : null;
      C.stains = [];
      var st = arr(p.stains), R = REGFB[reg] || REGFB.europe;
      for (i = 0; i < st.length; i++) { var sp = st[i] && locate(reg, st[i].at); if (sp) { var km = typeof st[i].km === 'number' && st[i].km > 0 ? st[i].km : 50; C.stains.push([sp[0], sp[1], clamp(km / 111.2 / R[2] * CH, 7, 110)]); } }
    }
    plane(c, S, 1);
    c.drawImage(C.base, 0, 0, CW, CH);
    try { drawInk(c, S, u); } catch (e) { if (C.inkB) { c.drawImage(C.inkB, 0, 0); } }
    for (i = 0; i < C.stains.length; i++) { stainAt(c, C.stains[i][0], C.stains[i][1], C.stains[i][2], sstep(0.28 + i * 0.08, 0.85, u), S.seed + i); }
    if (C.f0 || C.f1) {
      var k = C.f0 && C.f1 ? sstep(0.18, 0.82, u) : 0, fp = [], a0 = C.f0 || C.f1, b0 = C.f1 || C.f0;
      for (i = 0; i < 40; i++) { fp.push([lerp(a0[i][0], b0[i][0], k), lerp(a0[i][1], b0[i][1], k)]); }
      frontLine(c, fp, S.seed);
    }
    for (i = 0; i < C.arrows.length; i++) { var t0 = 0.1 + i * 0.1, kk = sstep(t0, Math.min(0.95, t0 + 0.42), u); if (kk > 0) { brushArrow(c, C.arrows[i].pts, kk, C.arrows[i].col, 13, S.seed + i * 7); } }
    c.drawImage(C.top, 0, 0, CW, CH);
    c.globalCompositeOperation = 'overlay'; c.drawImage(C.fx, 0, 0); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.18; c.drawImage(C.fx, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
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
    if (Q.n > 60 && Q.ema > 24 && Q.lvl > 0) { Q.lvl--; Q.n = 0; }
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
      Q.lvl = 2; Q.n = 0; Q.ema = 0;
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
      return { t: st.t, dur: st.dur, done: st.done, paused: st.paused, key: st.key, lang: st.lang, shot: st.cur, quality: Q.lvl, ms: Math.round(Q.ema * 10) / 10, shots: out };
    },
    _split: split
  };
})();
