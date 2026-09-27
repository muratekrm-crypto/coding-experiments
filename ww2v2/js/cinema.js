/*
 * THE CINEMA — period animation engine of the WW2 Chronicle (v2, clean room).
 * ES5, zero dependencies, 960x540 canvas. Every visual rule is derived from the
 * twenty-work analysis in CINEMA-STYLE.md and tagged inline as [R#].
 * Public API: window.CINEMA = { play, close, seek, scenes, _state }.
 */
(function (W) {
  'use strict';
  var D = W.document;
  var CW = 960, CH = 540;
  var PI = Math.PI, TAU = PI * 2;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs, mn = Math.min, mx = Math.max,
      flo = Math.floor, sqrt = Math.sqrt, pw = Math.pow, atan2 = Math.atan2;
  var LANG = 'en';

  /* ============================================================ helpers == */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function sstep(a, b, x) { var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  function eio(k) { k = clamp(k, 0, 1); return 0.5 - 0.5 * cos(PI * k); }
  function fr(x) { return x - flo(x); }
  function hash(n, s) { return fr(sin(n * 127.1 + (s || 0) * 311.7 + 74.7) * 43758.5453123); }
  function vn(x, s) { var i = flo(x), f = x - i; f = f * f * (3 - 2 * f); return lerp(hash(i, s), hash(i + 1, s), f); }
  function vn2(x, y, s) {
    var ix = flo(x), iy = flo(y), fx = x - ix, fy = y - iy, a, b, c, d;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    a = hash(ix + iy * 57, s); b = hash(ix + 1 + iy * 57, s);
    c = hash(ix + (iy + 1) * 57, s); d = hash(ix + 1 + (iy + 1) * 57, s);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  }
  function fbm(x, y, s) {
    return vn2(x, y, s) * 0.5 + vn2(x * 2.03, y * 2.03, s + 7) * 0.26 +
      vn2(x * 4.1, y * 4.1, s + 13) * 0.15 + vn2(x * 8.3, y * 8.3, s + 29) * 0.09;
  }
  function RNG(seed) {
    var s = (seed >>> 0) || 0x9e3779b9;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function shash(str) {
    var h = 7, i; str = String(str);
    for (i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return (h >>> 0) || 1;
  }
  function num(v, d, lo, hi) {
    var n = (v === true) ? 1 : (v === false ? 0 : ((v == null || v === '') ? NaN : +v));
    if (n !== n || !isFinite(n)) n = d;
    return lo === undefined ? n : clamp(n, lo, hi);
  }
  function int(v, d, lo, hi) { return Math.round(num(v, d, lo, hi)); }
  function bool(v, d) { if (v == null) return !!d; if (v === 'false' || v === '0' || v === 'no') return false; return !!v; }
  function pick(v, list, d) { var i; for (i = 0; i < list.length; i++) if (v === list[i]) return v; return d; }
  function L(v) {
    if (v == null) return '';
    if (typeof v !== 'object') return String(v);
    var s = v[LANG];
    if (s == null || s === '') s = (v.en != null && v.en !== '') ? v.en : v.tr;
    return s == null ? '' : String(s);
  }
  function hx(h) { var n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(c, a) { var q = hx(c); return 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')'; }
  function mixc(a, b, k) {
    var p = hx(a), q = hx(b);
    return 'rgb(' + Math.round(lerp(p[0], q[0], k)) + ',' + Math.round(lerp(p[1], q[1], k)) + ',' + Math.round(lerp(p[2], q[2], k)) + ')';
  }
  function tohex(rgb) {
    var m = /(\d+)\D+(\d+)\D+(\d+)/.exec(rgb); if (!m) return rgb;
    return '#' + ((1 << 24) + (+m[1] << 16) + (+m[2] << 8) + (+m[3])).toString(16).slice(1);
  }
  function mixh(a, b, k) { return tohex(mixc(a, b, k)); }

  /* ================================================ canvas pool [R24] ==== */
  // Shots borrow offscreen canvases from a size-keyed pool and return them when
  // evicted, so steady-state playback never allocates a canvas per frame.
  var POOL = {}, GC = {};
  function mkc(w, h) {
    w = Math.ceil(w); h = Math.ceil(h);
    var k = w + 'x' + h, a = POOL[k], c, x;
    if (a && a.length) {
      c = a.pop(); x = c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
      if (HAS_FILTER) x.filter = 'none';
      x.shadowBlur = 0; x.shadowColor = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h);
      return c;
    }
    c = D.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function freec(c) { var k = c.width + 'x' + c.height; (POOL[k] = POOL[k] || []).push(c); }
  function gsprite(key, w, h, fn) {
    var c = GC[key]; if (c) return c;
    c = D.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
    try { fn(c.getContext('2d'), c.width, c.height); } catch (e) { /* keep blank */ }
    GC[key] = c; return c;
  }
  // per-shot cached sprite
  function sp(S, key, w, h, fn) {
    var C = S.C, c = C[key];
    if (c) return c;
    c = mkc(w, h); C.__list.push(c);
    try { fn(c.getContext('2d'), c.width, c.height, c); } catch (e) { /* blank sprite */ }
    C[key] = c; return c;
  }
  function memo(S, key, fn) { var C = S.C; if (C[key] === undefined) { try { C[key] = fn(); } catch (e) { C[key] = null; } } return C[key]; }

  var HAS_FILTER = (function () {
    try { var x = D.createElement('canvas').getContext('2d'); if (!x || !('filter' in x)) return false; x.filter = 'sepia(1)'; return x.filter === 'sepia(1)'; } catch (e) { return false; }
  })();
  var HAS_BLEND = (function () {
    try { var x = D.createElement('canvas').getContext('2d'); x.globalCompositeOperation = 'overlay'; return x.globalCompositeOperation === 'overlay'; } catch (e) { return false; }
  })();
  var REDUCED = (function () { try { return W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  /* ====================================== film-stock textures [R1][R2] ==== */
  // Silver grain: neutral-128 tiles composited with 'overlay' — texture that
  // darkens/lightens midtones and leaves true black black (never grey fog).
  function grainTiles() {
    if (GC.grainT) return GC.grainT;
    var out = [], k, c, x, id, d, i, px, py, v, s = 0x2545F491, co = [];
    function r() { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }
    for (k = 0; k < 5; k++) {
      c = D.createElement('canvas'); c.width = c.height = 256; x = c.getContext('2d');
      id = x.createImageData(256, 256); d = id.data;
      for (i = 0; i < 128 * 128; i++) co[i] = r() + r() - 1;
      for (i = 0; i < 65536; i++) {
        px = i & 255; py = i >> 8;
        v = 128 + (r() + r() + r() - 1.5) * 62 + co[(py >> 1) * 128 + (px >> 1)] * 40;
        v = v < 0 ? 0 : (v > 255 ? 255 : v);
        d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
      }
      x.putImageData(id, 0, 0); out.push(c);
    }
    GC.grainT = out; return out;
  }
  function mottleTiles() {
    if (GC.mottleT) return GC.mottleT;
    var out = [], k, c, x, id, d, i, px, py, v;
    for (k = 0; k < 4; k++) {
      c = D.createElement('canvas'); c.width = 96; c.height = 54; x = c.getContext('2d');
      id = x.createImageData(96, 54); d = id.data;
      for (i = 0; i < 96 * 54; i++) {
        px = i % 96; py = (i / 96) | 0;
        v = 128 + (fbm(px / 13, py / 13, 40 + k * 9) - 0.5) * 120;
        d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v, 0, 255); d[i * 4 + 3] = 255;
      }
      x.putImageData(id, 0, 0); out.push(c);
    }
    GC.mottleT = out; return out;
  }
  function dustSprites() {
    if (GC.dustT) return GC.dustT;
    var out = [], i, j, c, x, r = RNG(99), n, a;
    for (i = 0; i < 14; i++) {
      c = D.createElement('canvas'); c.width = 48; c.height = 48; x = c.getContext('2d');
      x.fillStyle = x.strokeStyle = (i >= 11) ? 'rgba(255,250,235,0.85)' : 'rgba(8,6,4,0.9)';
      x.translate(24, 24);
      if (i < 5 || i === 11) {           // specks & clumps
        n = 1 + (r() * 3 | 0);
        for (j = 0; j < n; j++) { x.beginPath(); x.arc((r() - 0.5) * 3, (r() - 0.5) * 3, 0.6 + r() * (i < 3 ? 1.1 : 2.2), 0, TAU); x.fill(); }
      } else if (i < 9 || i === 12) {    // hairs
        x.lineWidth = 0.7 + r() * 0.5; x.lineCap = 'round'; x.beginPath();
        a = r() * TAU; x.moveTo(cos(a) * 20, sin(a) * 20);
        x.bezierCurveTo((r() - 0.5) * 40, (r() - 0.5) * 40, (r() - 0.5) * 40, (r() - 0.5) * 40, -cos(a) * 18, -sin(a) * 18);
        x.stroke();
      } else {                           // fibre loops / blotch
        x.lineWidth = 0.8; x.beginPath(); x.ellipse ? x.ellipse(0, 0, 3 + r() * 5, 2 + r() * 3, r() * 3, 0, TAU) : x.arc(0, 0, 4, 0, TAU);
        if (i === 13) x.fill(); else x.stroke();
      }
      out.push(c);
    }
    GC.dustT = out; return out;
  }
  function vignetteSprite() {
    return gsprite('vig', CW, CH, function (x) {
      var g = x.createRadialGradient(CW * 0.5, CH * 0.47, CW * 0.2, CW * 0.5, CH * 0.5, CW * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.72)');
      x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    });
  }
  function gateSprite() {
    return gsprite('gate', CW, CH, function (x) {
      x.fillStyle = '#000'; x.fillRect(0, 0, CW, CH);
      x.globalCompositeOperation = 'destination-out';
      x.shadowColor = '#000'; x.shadowBlur = 16;
      rrect(x, 10, 9, CW - 20, CH - 18, 26); x.fill();
    });
  }
  function glowSprite(col) {
    return gsprite('glow' + col, 128, 128, function (x) {
      var g = x.createRadialGradient(64, 64, 0, 64, 64, 64), c = hx(col);
      g.addColorStop(0, 'rgba(' + c + ',1)'); g.addColorStop(0.25, 'rgba(' + c + ',0.45)');
      g.addColorStop(0.6, 'rgba(' + c + ',0.1)'); g.addColorStop(1, 'rgba(' + c + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    });
  }
  function glow(g, col, x, y, r, a) {
    if (r <= 0 || a <= 0) return;
    var o = g.globalCompositeOperation, ga = g.globalAlpha;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = ga * clamp(a, 0, 1);
    g.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2);
    g.globalCompositeOperation = o; g.globalAlpha = ga;
  }
  // soft billowing smoke puff (dark / fire-lit / pale) [R8]
  function puffSprite(kind) {
    return gsprite('puff' + kind, 128, 128, function (x) {
      var r = RNG(kind === 'lit' ? 11 : (kind === 'pale' ? 23 : 5)), i, cx, cy, rad, g;
      var core = kind === 'lit' ? [150, 70, 30] : (kind === 'pale' ? [196, 188, 172] : [30, 26, 24]);
      var edge = kind === 'lit' ? [52, 26, 16] : (kind === 'pale' ? [150, 144, 132] : [16, 14, 13]);
      for (i = 0; i < 9; i++) {
        cx = 64 + (r() - 0.5) * 44; cy = 66 + (r() - 0.5) * 36; rad = 22 + r() * 18;
        g = x.createRadialGradient(cx - rad * 0.2, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
        g.addColorStop(0, 'rgba(' + core + ',0.75)'); g.addColorStop(0.65, 'rgba(' + edge + ',0.45)'); g.addColorStop(1, 'rgba(' + edge + ',0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill();
      }
      x.globalCompositeOperation = 'destination-out';
      for (i = 0; i < 40; i++) { x.fillStyle = 'rgba(0,0,0,' + (0.08 + r() * 0.12) + ')'; x.beginPath(); x.arc(r() * 128, r() * 128, 2 + r() * 7, 0, TAU); x.fill(); }
    });
  }
  function rrect(x, a, b, w, h, r) {
    x.beginPath(); x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
    x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h); x.lineTo(a + r, b + h);
    x.quadraticCurveTo(a, b + h, a, b + h - r); x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
  }

  /* ======================================================= looks [R2] ==== */
  // f: full-frame ctx.filter; mul: multiply tint; lift: screen lift of blacks
  // (a printed black is never #000); halo: halation tint around highlights.
  var LOOKS = {
    night:  { f: 'saturate(.62) contrast(1.16) brightness(.97)', mul: '#b9c3cf', ma: 0.32, lift: '#120e0a', la: 0.9, halo: '#7f98bd', ha: 0.18, grain: 0.55 },
    fire:   { f: 'saturate(.86) contrast(1.18) sepia(.14)', mul: '#ffd0a0', ma: 0.28, lift: '#1b0d06', la: 0.9, halo: '#ff7b2c', ha: 0.26, grain: 0.55 },
    sepia:  { f: 'sepia(.5) saturate(.8) contrast(1.08)', mul: '#f1dcb2', ma: 0.3, lift: '#1b130a', la: 0.8, halo: '#e7c386', ha: 0.1, grain: 0.5 },
    winter: { f: 'saturate(.42) contrast(1.1) brightness(1.02)', mul: '#d4dce6', ma: 0.3, lift: '#0e1216', la: 0.9, halo: '#c8d7ea', ha: 0.16, grain: 0.55 },
    day:    { f: 'sepia(.3) saturate(.68) contrast(1.12)', mul: '#eee0c2', ma: 0.3, lift: '#16100a', la: 0.85, halo: '#f3d9a8', ha: 0.12, grain: 0.5 },
    mono:   { f: 'grayscale(.9) sepia(.22) contrast(1.14)', mul: '#ebe1cf', ma: 0.25, lift: '#0f0c09', la: 0.9, halo: '#ffd9a0', ha: 0.2, grain: 0.6 },
    dusk:   { f: 'saturate(.8) contrast(1.15) sepia(.1)', mul: '#ffc9a0', ma: 0.26, lift: '#170b0a', la: 0.9, halo: '#ff9448', ha: 0.22, grain: 0.55 },
    amber:  { f: 'saturate(.78) sepia(.3) contrast(1.2)', mul: '#ffcf7a', ma: 0.3, lift: '#140b03', la: 0.9, halo: '#ffb347', ha: 0.28, grain: 0.6 },
    lamp:   { f: 'sepia(.32) saturate(.82) contrast(1.16)', mul: '#f6d4a0', ma: 0.3, lift: '#140c06', la: 0.9, halo: '#ffc070', ha: 0.22, grain: 0.55 },
    title:  { f: 'sepia(.35) saturate(.75) contrast(1.1)', mul: '#f2dfb8', ma: 0.22, lift: '#120d08', la: 0.9, halo: '#f0d49c', ha: 0.14, grain: 0.6 },
    flash:  { f: 'grayscale(1) contrast(1.05)', mul: '#e6e4df', ma: 0.15, lift: '#121212', la: 0.9, halo: '#ffffff', ha: 0.12, grain: 0.7 }
  };

  /* ================================================ skies [R5][R6] ======= */
  var SKY = {
    night:  ['#020308', '#060b16', '#0f1b2c', '#22324a'],
    day:    ['#4d5e70', '#7c8b98', '#b3b6ac', '#d4cab0'],
    dusk:   ['#120d1a', '#3a1b26', '#8a3522', '#d9772f'],
    dawn:   ['#10192a', '#353d56', '#94686a', '#e2ad80'],
    red:    ['#0a0306', '#330a0b', '#7a1c10', '#c84c18'],
    grey:   ['#3a3e44', '#676b6e', '#979791', '#bbb6aa'],
    winter: ['#525c67', '#858e96', '#b5b9b8', '#d6d5cd']
  };
  function skySprite(S, mode, hy) {
    hy = hy | 0;
    return sp(S, 'sky' + mode + hy, CW, CH, function (x) {
      var c = SKY[mode] || SKY.night, g = x.createLinearGradient(0, 0, 0, hy), r = RNG(S.seed + 3), i, px, py, rr, gg, n;
      g.addColorStop(0, c[0]); g.addColorStop(0.45, c[1]); g.addColorStop(0.8, c[2]); g.addColorStop(1, c[3]);
      x.fillStyle = g; x.fillRect(0, 0, CW, hy + 1);
      g = x.createLinearGradient(0, hy, 0, CH); g.addColorStop(0, c[3]); g.addColorStop(1, c[1]);
      x.fillStyle = g; x.fillRect(0, hy, CW, CH - hy);
      for (i = 0; i < 24; i++) {         // airbrushed light-on-dark variation [R5]
        px = r() * CW; py = r() * hy; rr = 60 + r() * 170;
        gg = x.createRadialGradient(px, py, 0, px, py, rr);
        gg.addColorStop(0, rgba(c[r() < 0.5 ? 2 : 3], 0.08 + r() * 0.08)); gg.addColorStop(1, rgba(c[2], 0));
        x.fillStyle = gg; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
      }
      if (mode === 'night' || mode === 'dawn' || mode === 'dusk' || mode === 'red') {
        n = mode === 'night' ? 260 : 70;
        for (i = 0; i < n; i++) {
          px = r() * CW; py = pw(r(), 1.5) * hy * (mode === 'night' ? 0.92 : 0.4);
          x.fillStyle = 'rgba(236,232,214,' + (0.12 + r() * (mode === 'night' ? 0.7 : 0.3)) + ')';
          rr = r() < 0.05 ? 1.7 : 0.5 + r() * 0.8; x.fillRect(px, py, rr, rr);
        }
      }
    });
  }
  function moon(g, x, y, s) {
    var m = gsprite('moon', 200, 200, function (c) {
      var gr = c.createRadialGradient(100, 100, 18, 100, 100, 100), r = RNG(7), i;
      gr.addColorStop(0, 'rgba(222,228,242,0.4)'); gr.addColorStop(0.35, 'rgba(160,176,206,0.13)'); gr.addColorStop(1, 'rgba(120,140,180,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 200, 200);
      gr = c.createRadialGradient(94, 94, 3, 100, 100, 25);
      gr.addColorStop(0, '#fbf7e6'); gr.addColorStop(1, '#d6cfb2');
      c.fillStyle = gr; c.beginPath(); c.arc(100, 100, 24, 0, TAU); c.fill();
      c.fillStyle = 'rgba(118,112,98,0.17)';
      for (i = 0; i < 9; i++) { c.beginPath(); c.arc(90 + r() * 20, 90 + r() * 20, 2 + r() * 5, 0, TAU); c.fill(); }
    });
    g.drawImage(m, x - 100 * s, y - 100 * s, 200 * s, 200 * s);
  }
  function sun(g, x, y, r, col) {
    glow(g, col || '#ffe2a8', x, y, r * 6, 0.5);
    g.fillStyle = 'rgba(255,244,216,0.92)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // painterly cloud sprites: soft masses + lit crown + dry-brush streaks [R5]
  function cloudSprite(S, key, lit, body, shade, wide) {
    return sp(S, 'cl' + key + lit + body + shade + (wide ? 'w' : ''), 360, 150, function (x) {
      var r = RNG(shash(key) + S.seed * 7 + 5), k, n = 16 + (r() * 10 | 0), cx, cy, rad, g, span = wide ? 150 : 105;
      for (k = 0; k < n; k++) {
        cx = 180 + (r() - 0.5) * span * 2;
        cy = 104 - pw(r(), 0.7) * (wide ? 26 : 56) * (1 - abs(cx - 180) / 230);
        rad = (wide ? 13 : 19) + r() * (wide ? 20 : 32);
        g = x.createRadialGradient(cx, cy - rad * 0.2, rad * 0.2, cx, cy, rad);
        g.addColorStop(0, rgba(body, 0.95)); g.addColorStop(0.72, rgba(body, 0.72)); g.addColorStop(1, rgba(body, 0));
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill();
      }
      x.globalCompositeOperation = 'source-atop';
      g = x.createLinearGradient(0, 30, 0, 132); g.addColorStop(0, rgba(lit, 0.85)); g.addColorStop(0.45, rgba(lit, 0.12)); g.addColorStop(1, rgba(shade, 0.85));
      x.fillStyle = g; x.fillRect(0, 0, 360, 150);
      x.lineCap = 'round';
      for (k = 0; k < 28; k++) {
        x.strokeStyle = rgba(r() < 0.6 ? lit : shade, 0.1 + r() * 0.16); x.lineWidth = 1 + r() * 3;
        cx = 60 + r() * 240; cy = 44 + r() * 76; x.beginPath(); x.moveTo(cx, cy);
        x.quadraticCurveTo(cx + 20, cy - 4 + r() * 8, cx + 30 + r() * 50, cy + (r() - 0.5) * 6); x.stroke();
      }
    });
  }
  function clouds(g, S, o) {
    var list = memo(S, 'clf' + o.key, function () {
      var r = RNG(S.seed + shash(o.key)), a = [], i;
      for (i = 0; i < o.n; i++) a.push({ x: r() * (CW + 460), y: lerp(o.y0, o.y1, r()), s: (o.scale || 1) * (0.55 + r() * 0.75), v: 0.5 + r(), k: i % 4 });
      return a;
    });
    var i, c, spr, x, span = CW + 460;
    g.globalAlpha = o.alpha == null ? 0.9 : o.alpha;
    for (i = 0; i < list.length; i++) {
      c = list[i]; spr = cloudSprite(S, o.key + c.k, o.lit, o.body, o.shade, o.wide);
      x = ((c.x + S.t * (o.speed == null ? 5 : o.speed) * c.v + S.par * (o.par || 8)) % span + span) % span - 230;
      g.drawImage(spr, x - 180 * c.s, c.y - 110 * c.s, 360 * c.s, 150 * c.s);
    }
    g.globalAlpha = 1;
  }
  function haze(g, y0, y1, col, a0, a1) {
    var gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, rgba(col, a0 == null ? 0 : a0)); gr.addColorStop(1, rgba(col, a1 == null ? 0.5 : a1));
    g.fillStyle = gr; g.fillRect(-80, y0, CW + 160, y1 - y0);
  }
  function ground(g, y, top, bot) {
    var gr = g.createLinearGradient(0, y, 0, CH);
    gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(-80, y, CW + 160, CH - y + 40);
  }

  /* ========================================================== weather ==== */
  function rain(g, S, n, col, a, len, slant, speed) {
    var i, x, y, t = S.t, Ln = len || 18, sl = slant == null ? 0.22 : slant, v = speed || 720, vv;
    g.strokeStyle = rgba(col, a); g.lineWidth = 1; g.beginPath();
    for (i = 0; i < n; i++) {
      vv = v * (0.7 + hash(i, 3) * 0.6);
      y = ((hash(i, 1) * (CH + 80) + t * vv) % (CH + 80)) - 40;
      x = hash(i, 2) * (CW + 240) - 120 + y * sl;
      g.moveTo(x, y); g.lineTo(x + Ln * sl, y + Ln);
    }
    g.stroke();
  }
  function snow(g, S, n, wind, size, col) {
    var i, j, x, y, t = S.t, d, r, sz = size || 1, wd = wind == null ? 14 : wind;
    g.fillStyle = col || '#eceef0';
    for (j = 0; j < 3; j++) {
      g.globalAlpha = 0.35 + j * 0.25; g.beginPath();
      for (i = j; i < n; i += 3) {
        d = 0.35 + j * 0.35 + hash(i, 5) * 0.3;
        y = ((hash(i, 6) * (CH + 40) + t * 40 * d * sz) % (CH + 40)) - 20;
        x = (((hash(i, 7) * (CW + 120) + t * wd * d + sin(t * 1.3 + i) * 8 * d) % (CW + 120)) + CW + 120) % (CW + 120) - 60;
        r = d * 1.25 * sz; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
      }
      g.fill();
    }
    g.globalAlpha = 1;
  }

  /* =============================================================== sea ==== */
  function seaSprite(S, hy, top, deep) {
    hy = hy | 0;
    return sp(S, 'sea' + hy + top + deep, CW, CH, function (x) {
      var g = x.createLinearGradient(0, hy, 0, CH), r = RNG(S.seed + 41), i, y, w;
      g.addColorStop(0, top); g.addColorStop(0.16, mixh(top, deep, 0.6)); g.addColorStop(1, deep);
      x.fillStyle = g; x.fillRect(0, hy, CW, CH - hy);
      for (i = 0; i < 170; i++) {
        y = hy + pw(r(), 1.5) * (CH - hy); w = 20 + r() * 130 * (0.3 + (y - hy) / (CH - hy));
        x.fillStyle = rgba(r() < 0.5 ? top : '#000000', 0.04 + r() * 0.08);
        x.fillRect(r() * CW - w / 2, y, w, 1 + (y - hy) / 90);
      }
    });
  }
  function waves(g, S, hy, crest, a, glitX, glitCol) {
    var rows = 16, j, x, y, amp, k, t = S.t, step, ph, xx, yy, f, ww;
    g.lineCap = 'round';
    for (j = 0; j < rows; j++) {
      k = j / rows; y = hy + (CH - hy) * pw(k + 0.04, 1.7); amp = 0.6 + k * 7; step = 10 + k * 34;
      g.strokeStyle = rgba(crest, a * (0.22 + k * 0.78)); g.lineWidth = 0.6 + k * 2.2;
      g.beginPath(); ph = t * (0.6 + k * 0.9) + j * 1.7;
      for (x = -60 - (j * 23 % step); x < CW + 60; x += step) {
        xx = x + S.par * k * 30; yy = y + sin(x * 0.02 + ph) * amp * 0.5;
        g.moveTo(xx, yy); g.quadraticCurveTo(xx + step * 0.25, yy - amp, xx + step * 0.5, yy);
      }
      g.stroke();
    }
    if (glitX != null) {                 // moon-glitter path on the swell [R6]
      f = flo(t * 12); g.fillStyle = glitCol || '#f3ead0';
      for (j = 0; j < 48; j++) {
        k = j / 48; y = hy + (CH - hy) * pw(k, 1.5) + 1;
        if (hash(j + f * 7, 9) < 0.33) continue;
        ww = (3 + k * 44) * (0.4 + hash(j, f) * 0.9);
        g.globalAlpha = (1 - k * 0.55) * 0.7;
        g.fillRect(glitX + (hash(j, 4) - 0.5) * (10 + k * 90) - ww / 2, y, ww, 1 + k * 2.2);
      }
      g.globalAlpha = 1;
    }
  }
  function wake(g, x, y, len, dir, s, t) {
    var i, k, sg;
    g.strokeStyle = 'rgba(228,226,214,0.45)'; g.lineWidth = 1.1 * s; g.beginPath();
    for (i = 0; i < 2; i++) {
      sg = i ? 1 : -0.4;
      g.moveTo(x, y); g.quadraticCurveTo(x - dir * len * 0.5, y + sg * 3 * s + 2 * s, x - dir * len, y + sg * 8 * s + 5 * s);
    }
    g.stroke(); g.fillStyle = 'rgba(236,232,220,0.5)';
    for (i = 0; i < 16; i++) {
      k = fr(i * 0.137 + t * 0.35);
      g.fillRect(x - dir * k * len, y + (hash(i, flo(t * 12)) - 0.3) * 6 * s * (0.3 + k) + 2 * s * k, 2.2 * s * (1 - k) + 0.8, 1);
    }
  }

  /* ======================================= fire, smoke, embers [R8] ===== */
  var FLAME = ['#8f1d0b', '#e2621b', '#ffc152'];
  function flames(g, x, y, w, h, S, seed, dim) {
    var n = mx(2, Math.round(w / 9)), i, j, t = S.t, bx, th, tw, sw, o = g.globalCompositeOperation;
    glow(g, '#ff7a26', x, y - h * 0.4, mx(w, h) * 1.7, 0.5 * (dim == null ? 1 : dim));
    for (j = 0; j < 3; j++) {
      g.globalCompositeOperation = j ? 'lighter' : 'source-over';
      g.fillStyle = FLAME[j]; g.beginPath();
      for (i = 0; i < n; i++) {
        bx = x - w / 2 + (i + 0.5) * w / n + (hash(i, seed) - 0.5) * 6;
        th = h * (0.42 + 0.58 * vn(t * 3.1 + i * 1.7, seed + i)) * (1 - j * 0.3) * (0.55 + 0.45 * sin((i + 0.5) / n * PI));
        tw = (w / n) * (1.55 - j * 0.38);
        sw = (vn(t * 2.3 + i * 0.9, seed + 50) - 0.5) * tw * 1.5;
        g.moveTo(bx - tw / 2, y);
        g.quadraticCurveTo(bx - tw * 0.6, y - th * 0.55, bx + sw, y - th);
        g.quadraticCurveTo(bx + tw * 0.55, y - th * 0.5, bx + tw / 2, y);
        if (!j && hash(i + flo(t * 12) * 3, seed) > 0.72) {     // detached licks
          var ly = y - th - 5 - hash(i, flo(t * 12)) * h * 0.25, lr = tw * 0.22;
          g.moveTo(bx + sw + lr, ly); g.quadraticCurveTo(bx + sw, ly - lr * 3, bx + sw - lr, ly); g.quadraticCurveTo(bx + sw, ly + lr, bx + sw + lr, ly);
        }
      }
      g.fill();
    }
    g.globalCompositeOperation = o;
  }
  function embers(g, S, x, y, spread, hgt, n, seed) {
    var i, a, px, py, t = S.t, life, s, o = g.globalCompositeOperation;
    g.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      life = 1.6 + hash(i, seed) * 2.6;
      a = fr(t / life + hash(i, seed + 1));
      px = x + (hash(i, seed + 2) - 0.5) * spread + sin(a * 7 + i) * 9 + a * 40 * (hash(i, seed + 3) - 0.25);
      py = y - a * hgt;
      g.fillStyle = a < 0.45 ? '#ffc760' : '#ff6a1c';
      g.globalAlpha = (1 - a) * 0.95; s = 1 + hash(i, seed + 4) * 1.7;
      g.fillRect(px, py, s, s);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = o;
  }
  function smoke(g, S, x, y, w, h, n, seed, kind, wind) {
    var i, a, px, py, r, t = S.t, life, spl = kind === 'lit' ? puffSprite('lit') : null,
        sd = puffSprite(kind === 'pale' ? 'pale' : 'dark');
    wind = wind == null ? 0.35 : wind;
    for (i = 0; i < n; i++) {
      life = 5 + hash(i, seed) * 4;
      a = fr(t / life + i / n);
      px = x + (hash(i, seed + 1) - 0.5) * w * 0.6 + a * h * wind + sin(a * 4 + i) * w * 0.12;
      py = y - a * h;
      r = w * (0.35 + a * 1.15) * (0.8 + hash(i, seed + 2) * 0.4);
      g.globalAlpha = clamp(sin(a * PI) * 1.4, 0, 1) * 0.85;
      g.drawImage((spl && a < 0.38) ? spl : sd, px - r, py - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }
  function fire(g, S, x, y, w, h, seed, opt) {   // flames + underlit smoke + embers
    opt = opt || {};
    if (opt.smoke !== false) smoke(g, S, x, y - h * 0.5, w * 1.3, opt.sh || h * 5, opt.sn || 9, seed, 'lit', opt.wind);
    flames(g, x, y, w, h, S, seed, opt.dim);
    if (opt.embers !== false) embers(g, S, x, y - h * 0.6, w * 1.2, h * 4, opt.en || 10, seed);
  }

  /* ================================================ light [R6] ========== */
  function beam(g, x, y, ang, len, w0, w1, a, col) {
    var c = col || '#dfe6f2', ex = x + cos(ang) * len, ey = y + sin(ang) * len, nx = -sin(ang), ny = cos(ang), gr, o = g.globalCompositeOperation;
    g.globalCompositeOperation = 'lighter';
    gr = g.createLinearGradient(x, y, ex, ey);
    gr.addColorStop(0, rgba(c, a)); gr.addColorStop(0.55, rgba(c, a * 0.4)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x + nx * w0, y + ny * w0); g.lineTo(ex + nx * w1, ey + ny * w1); g.lineTo(ex - nx * w1, ey - ny * w1); g.lineTo(x - nx * w0, y - ny * w0); g.closePath(); g.fill();
    g.globalAlpha = 0.33;
    g.beginPath(); g.moveTo(x + nx * w0 * 3, y + ny * w0 * 3); g.lineTo(ex + nx * w1 * 2.5, ey + ny * w1 * 2.5); g.lineTo(ex - nx * w1 * 2.5, ey - ny * w1 * 2.5); g.lineTo(x - nx * w0 * 3, y - ny * w0 * 3); g.closePath(); g.fill();
    g.globalAlpha = 1; g.globalCompositeOperation = o;
  }
  function beamSet(S, n, baseY) {
    var i, out = [];
    for (i = 0; i < n; i++) out.push({
      x: CW * (0.16 + 0.68 * (n === 1 ? 0.5 : i / (n - 1))) + (hash(i, S.seed) - 0.5) * 70, y: baseY,
      a: -PI / 2 + sin(S.t * (0.17 + hash(i, S.seed + 1) * 0.12) + i * 2.1) * 0.58
    });
    return out;
  }
  function inBeam(bs, px, py) {
    var i, b, ang, d;
    for (i = 0; i < bs.length; i++) {
      b = bs[i]; ang = atan2(py - b.y, px - b.x); d = abs(ang - b.a);
      if (d < 0.05 + 12 / mx(60, b.y - py)) return true;
    }
    return false;
  }
  // parachute flares — amber light on black (Waltz with Bashir) [R6]
  function flares(g, S, n, seed) {
    var i, a, px, py, t = S.t, life = 7, fl;
    for (i = 0; i < n; i++) {
      a = fr(t / life + hash(i, seed));
      px = CW * (0.1 + 0.8 * hash(i, seed + 1)) + a * 36; py = 36 + a * 240 + hash(i, seed + 2) * 50;
      fl = 0.78 + 0.22 * hash(flo(t * 12) + i, seed);
      glow(g, '#ffae38', px, py, 170 * fl, 0.5 * (1 - a * 0.55));
      glow(g, '#fff2c8', px, py, 15, 0.95);
      g.strokeStyle = 'rgba(210,180,130,0.16)'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py - 14);
      g.bezierCurveTo(px - 10, py - 44, px + 12, py - 74, px - 6 - a * 20, py - 116 - a * 40); g.stroke();
      g.fillStyle = 'rgba(20,14,8,0.75)'; g.beginPath(); g.arc(px, py - 12, 5, PI, 0); g.fill();
    }
  }
  function flash(g, x, y, r, a) { glow(g, '#ffd27a', x, y, r * 3, a * 0.6); glow(g, '#fff6dc', x, y, r, a); }

  /* ============================================================ flags ===== */
  // Allied & Soviet flags may be drawn; Axis/Reich banners are abstract dark
  // cloth with no emblem of any kind [R23].
  function flagArt(code) {
    return gsprite('flag' + code, 90, 60, function (x) {
      var i;
      function band(c, a, b, vert) { x.fillStyle = c; if (vert) x.fillRect(a, 0, b - a, 60); else x.fillRect(0, a, 90, b - a); }
      function star(cx, cy, r) { x.beginPath(); for (i = 0; i < 10; i++) { var rr = i % 2 ? r * 0.42 : r, an = -PI / 2 + i * PI / 5; x.lineTo(cx + cos(an) * rr, cy + sin(an) * rr); } x.closePath(); x.fill(); }
      switch (code) {
        case 'us':
          for (i = 0; i < 13; i++) band(i % 2 ? '#e9e3d3' : '#9b2b27', i * 60 / 13, (i + 1) * 60 / 13 + 0.5);
          x.fillStyle = '#243a69'; x.fillRect(0, 0, 38, 32); x.fillStyle = '#e9e3d3';
          for (i = 0; i < 30; i++) x.fillRect(3 + (i % 6) * 6 + ((i / 6 | 0) % 2) * 2, 3 + (i / 6 | 0) * 6, 1.4, 1.4); break;
        case 'uk':
          x.fillStyle = '#1f3566'; x.fillRect(0, 0, 90, 60);
          x.strokeStyle = '#ece6d6'; x.lineWidth = 12; x.beginPath(); x.moveTo(0, 0); x.lineTo(90, 60); x.moveTo(90, 0); x.lineTo(0, 60); x.stroke();
          x.strokeStyle = '#a8292b'; x.lineWidth = 4; x.stroke();
          x.fillStyle = '#ece6d6'; x.fillRect(37, 0, 16, 60); x.fillRect(0, 22, 90, 16);
          x.fillStyle = '#a8292b'; x.fillRect(40, 0, 10, 60); x.fillRect(0, 25, 90, 10); break;
        case 'su':
          x.fillStyle = '#a61e17'; x.fillRect(0, 0, 90, 60); x.fillStyle = '#d8b449';
          star(15, 8, 3.2); x.strokeStyle = '#d8b449'; x.lineWidth = 2; x.beginPath(); x.arc(15, 18, 5, 0.3, 3.4); x.moveTo(11, 13); x.lineTo(19, 23); x.stroke(); break;
        case 'fr': band('#27407a', 0, 30, 1); band('#ebe5d5', 30, 60, 1); band('#a52a26', 60, 90, 1); break;
        case 'it': band('#2f6a3c', 0, 30, 1); band('#ebe5d5', 30, 60, 1); band('#a52a26', 60, 90, 1); break;
        case 'be': band('#161412', 0, 30, 1); band('#d9b53c', 30, 60, 1); band('#a52a26', 60, 90, 1); break;
        case 'pl': band('#ebe5d5', 0, 30); band('#b0282c', 30, 60); break;
        case 'nl': band('#a52a26', 0, 20); band('#ebe5d5', 20, 40); band('#27407a', 40, 60); break;
        case 'yu': band('#27407a', 0, 20); band('#ebe5d5', 20, 40); band('#a52a26', 40, 60); break;
        case 'cz': band('#ebe5d5', 0, 30); band('#b0282c', 30, 60); x.fillStyle = '#27407a'; x.beginPath(); x.moveTo(0, 0); x.lineTo(45, 30); x.lineTo(0, 60); x.fill(); break;
        case 'no': x.fillStyle = '#b0282c'; x.fillRect(0, 0, 90, 60); x.fillStyle = '#ebe5d5'; x.fillRect(24, 0, 16, 60); x.fillRect(0, 22, 90, 16);
          x.fillStyle = '#233a6a'; x.fillRect(28, 0, 8, 60); x.fillRect(0, 26, 90, 8); break;
        case 'gr': for (i = 0; i < 9; i++) band(i % 2 ? '#ebe5d5' : '#2f5b9a', i * 60 / 9, (i + 1) * 60 / 9 + 0.5);
          x.fillStyle = '#2f5b9a'; x.fillRect(0, 0, 34, 34); x.fillStyle = '#ebe5d5'; x.fillRect(13, 0, 7, 34); x.fillRect(0, 13, 34, 7); break;
        case 'tr': x.fillStyle = '#b3201b'; x.fillRect(0, 0, 90, 60); x.fillStyle = '#efe9da'; x.beginPath(); x.arc(32, 30, 15, 0, TAU); x.fill();
          x.fillStyle = '#b3201b'; x.beginPath(); x.arc(36, 30, 12, 0, TAU); x.fill(); x.fillStyle = '#efe9da'; star(52, 30, 7); break;
        case 'cn': x.fillStyle = '#ad2320'; x.fillRect(0, 0, 90, 60); x.fillStyle = '#1f3a78'; x.fillRect(0, 0, 45, 30);
          x.fillStyle = '#ece6d6'; x.beginPath(); for (i = 0; i < 24; i++) { var rr2 = i % 2 ? 6 : 11, a2 = i * PI / 12; x.lineTo(22.5 + cos(a2) * rr2, 15 + sin(a2) * rr2); } x.fill();
          x.fillStyle = '#1f3a78'; x.beginPath(); x.arc(22.5, 15, 6.5, 0, TAU); x.fill(); x.fillStyle = '#ece6d6'; x.beginPath(); x.arc(22.5, 15, 5.2, 0, TAU); x.fill(); break;
        case 'jp': x.fillStyle = '#ebe5d5'; x.fillRect(0, 0, 90, 60); x.fillStyle = '#b0282c'; x.beginPath(); x.arc(45, 30, 17, 0, TAU); x.fill(); break;
        case 'dark': x.fillStyle = '#1b1414'; x.fillRect(0, 0, 90, 60); x.fillStyle = '#2e1515'; x.fillRect(0, 0, 90, 12); x.fillRect(0, 48, 90, 12); break;
        default: band('#3f4a5a', 0, 30, 1); band('#d9d1bd', 30, 60, 1); band('#8a2f25', 60, 90, 1);
      }
    });
  }
  var FLAGCODE = { us: 'us', usa: 'us', uk: 'uk', gb: 'uk', britain: 'uk', su: 'su', ussr: 'su', soviet: 'su', fr: 'fr', france: 'fr', pl: 'pl', poland: 'pl',
    tr: 'tr', turkey: 'tr', cn: 'cn', china: 'cn', nl: 'nl', be: 'be', no: 'no', gr: 'gr', it: 'it', italy: 'it', jp: 'jp', japan: 'jp', cz: 'cz', yu: 'yu',
    de: 'dark', ger: 'dark', germany: 'dark', reich: 'dark', axis: 'dark', nazi: 'dark', dark: 'dark' };
  function flagCode(v, d) { if (typeof v === 'string') { var k = FLAGCODE[v.toLowerCase()]; if (k) return k; } return d || 'gen'; }
  // waving cloth: strips of the flat art displaced by a travelling ripple
  function flagCloth(g, code, x, y, w, h, S, seed, droop) {
    var art = flagArt(code), n = 14, k, sx, dx, dy, sh, sw = 90 / n, t = S.t, dir = w < 0 ? -1 : 1, aw = abs(w);
    for (k = 0; k < n; k++) {
      var u = k / n, ph = u * 5.2 - t * 7 + seed;
      dy = sin(ph) * h * 0.09 * u + (droop || 0) * u * u * h;
      sx = k * sw; dx = x + dir * u * aw;
      g.save(); g.translate(dx, y + dy);
      if (dir < 0) g.scale(-1, 1);
      g.drawImage(art, sx, 0, sw + 0.6, 60, 0, 0, aw / n + 0.8, h);
      sh = cos(ph);
      g.fillStyle = sh > 0 ? 'rgba(255,240,210,' + (sh * 0.12) + ')' : 'rgba(0,0,0,' + (-sh * 0.35) + ')';
      g.fillRect(0, 0, aw / n + 0.8, h);
      g.restore();
    }
  }

  /* ================================================= flora & props ======== */
  function pine(g, x, y, h) {
    var i, w = h * 0.36; g.beginPath(); g.moveTo(x, y - h);
    for (i = 1; i <= 4; i++) { g.lineTo(x + w * i / 4, y - h + h * i / 4.4); g.lineTo(x + w * i / 9, y - h + h * i / 4.4); }
    g.lineTo(x + w * 0.1, y); g.lineTo(x - w * 0.1, y);
    for (i = 4; i >= 1; i--) { g.lineTo(x - w * i / 9, y - h + h * i / 4.4); g.lineTo(x - w * i / 4, y - h + h * i / 4.4); }
    g.closePath(); g.fill();
  }
  function poplar(g, x, y, h) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h * 0.15);
    g.bezierCurveTo(x - h * 0.13, y - h * 0.35, x - h * 0.07, y - h * 0.9, x, y - h);
    g.bezierCurveTo(x + h * 0.07, y - h * 0.9, x + h * 0.13, y - h * 0.35, x + 1, y - h * 0.15); g.lineTo(x + 1, y); g.fill();
  }
  function palm(g, x, y, h, lean) {
    var i, tx = x + lean * h * 0.35, ty = y - h, a;
    g.lineWidth = mx(2, h * 0.035); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * h * 0.05, y - h * 0.6, tx, ty); g.stroke();
    for (i = 0; i < 7; i++) {
      a = -PI + i * PI / 6 + (i % 2) * 0.12;
      g.beginPath(); g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + cos(a) * h * 0.25, ty + sin(a) * h * 0.18 - h * 0.08, tx + cos(a) * h * 0.4, ty + sin(a) * h * 0.1 + h * 0.12);
      g.lineWidth = mx(1.5, h * 0.03); g.stroke();
    }
  }
  function bareTree(g, x, y, h, seed) {
    function br(bx, by, len, ang, d) {
      var ex = bx + cos(ang) * len, ey = by + sin(ang) * len;
      g.lineWidth = mx(0.6, d * 1.6); g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
      if (d > 0.5) { br(ex, ey, len * 0.7, ang - 0.45 - hash(d * 9, seed) * 0.3, d - 1); br(ex, ey, len * 0.66, ang + 0.4 + hash(d * 7, seed) * 0.3, d - 1); }
    }
    g.lineCap = 'round'; br(x, y, h * 0.4, -PI / 2 + (hash(seed, 1) - 0.5) * 0.2, 4);
  }
  function wireFence(g, x0, x1, y, s, S) {   // barbed wire on pickets
    var x, i;
    g.lineWidth = 1.6 * s;
    for (x = x0; x < x1; x += 70 * s) {
      g.beginPath(); g.moveTo(x - 9 * s, y); g.lineTo(x + 7 * s, y - 34 * s); g.moveTo(x + 9 * s, y); g.lineTo(x - 7 * s, y - 34 * s); g.stroke();
    }
    g.lineWidth = 0.9 * s; g.beginPath();
    for (x = x0; x < x1; x += 7 * s) { i = (x - x0) / (7 * s); g.moveTo(x + 8 * s, y - 16 * s); g.ellipse ? g.ellipse(x, y - 16 * s, 8 * s, 14 * s, 0.3, 0, TAU) : g.arc(x, y - 16 * s, 10 * s, 0, TAU); }
    g.stroke();
  }

  /* ================================= period silhouettes [R9] =========== */
  function poly(g, pts) { var i; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  function line(g, a, b, c, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  function rifle(g, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, l = sqrt(dx * dx + dy * dy), nx = -dy / l, ny = dx / l;
    g.lineWidth = 2.3; line(g, x0, y0, x1, y1);
    g.beginPath(); g.moveTo(x0 + nx * 2.6, y0 + ny * 2.6); g.lineTo(x0 + dx * 0.24 + nx * 1.2, y0 + dy * 0.24 + ny * 1.2);
    g.lineTo(x0 + dx * 0.24 - nx * 1, y0 + dy * 0.24 - ny * 1); g.lineTo(x0 - nx * 1.6, y0 - ny * 1.6); g.fill();
  }
  // Greatcoat figure, unit space: 100 = height, feet at (0,0), facing +x.
  function figure(g, ph, o) {
    var st = o.still ? 0 : (o.stride == null ? 1 : o.stride), s0 = sin(ph * TAU), sw = s0 * st, cw = cos(ph * TAU) * st;
    var bob = (1 - abs(s0)) * 1.6 * st, k = o.kind || 'sol', i, fx, lift, kx, ky, s1, hip = -46, gun = o.gun || 0, ar = o.arm || 'swing';
    var mil = k === 'sol' || k === 'off';
    g.save(); g.rotate(o.lean || 0); g.translate(0, -bob);
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (o.crouch) {                                    // kneeling firer
      g.lineWidth = 7; g.beginPath(); g.moveTo(0, -30); g.lineTo(12, -30); g.lineTo(12, 0); g.stroke();
      g.beginPath(); g.moveTo(-2, -30); g.lineTo(-6, 0); g.lineTo(-20, -1); g.stroke();
      g.translate(0, 16);
    } else {
      g.lineWidth = k === 'woman' ? 4.6 : 7;
      for (i = 0; i < 2; i++) {
        s1 = i ? -1 : 1; fx = sw * 13 * s1; lift = mx(0, cw * s1) * 5;
        kx = fx * 0.5 + 2.5 + lift * 0.7; ky = (hip - lift + bob) * 0.5;
        g.beginPath(); g.moveTo(i ? -1.5 : 1.5, hip); g.lineTo(kx, ky); g.lineTo(fx, -lift + bob); g.stroke();
        g.beginPath(); g.ellipse(fx + 2.4, -lift + bob - 1.8, 4.6, 2.4, 0, 0, TAU); g.fill();
      }
    }
    g.beginPath();                                     // torso & coat
    if (k === 'woman') {
      g.moveTo(-8, -78); g.lineTo(8, -78); g.quadraticCurveTo(10, -62, 7, -50);
      g.lineTo(14 + sw * 1.5, -22); g.lineTo(-14 + sw * 1.5, -22); g.lineTo(-7, -50); g.quadraticCurveTo(-10, -64, -8, -78);
    } else {
      var hem = mil ? -26 : (k === 'child' ? -48 : -40), fl = mil ? 4.5 : 1.5;
      g.moveTo(-10, -79); g.quadraticCurveTo(-3, -82.5, 9, -79); g.quadraticCurveTo(12.5, -68, 10, -52);
      g.lineTo(11 + fl + sw * 2, hem); g.lineTo(-12 - fl + sw * 2, hem + 1); g.lineTo(-11, -52); g.quadraticCurveTo(-13.5, -68, -10, -79);
    }
    g.closePath(); g.fill();
    if (o.pack) { rrect(g, -19.5, -77, 10, 24, 3); g.fill(); g.beginPath(); g.ellipse(-13.5, -79.5, 7, 3.4, 0, 0, TAU); g.fill(); }
    g.fillRect(-2.5, -85, 5.5, 7);                     // neck, head, profile nose
    g.beginPath(); g.ellipse(1.5, -88.5, 6, 7, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(7, -91); g.lineTo(9.8, -87.5); g.lineTo(7, -86); g.fill();
    switch (o.hat) {
      case 'm1': g.beginPath(); g.ellipse(1, -91, 8.8, 6.8, 0, PI, TAU); g.fill(); g.fillRect(-8.6, -91.6, 18.8, 1.9); break;
      case 'brodie': g.beginPath(); g.ellipse(1, -93, 6.2, 4.8, 0, PI, TAU); g.fill(); g.beginPath(); g.ellipse(1, -92.6, 12.6, 1.9, 0, 0, TAU); g.fill(); break;
      case 'stahl': g.beginPath(); g.moveTo(-8.6, -83.5); g.lineTo(-9, -89); g.quadraticCurveTo(-7, -99, 2, -98.5); g.quadraticCurveTo(10.2, -97.5, 9.8, -90);
        g.lineTo(10.9, -88.6); g.lineTo(5, -89.4); g.lineTo(-3, -88); g.lineTo(-5.6, -84.6); g.closePath(); g.fill(); break;
      case 'ssh': g.beginPath(); g.ellipse(1.2, -91, 8.5, 7.8, 0, PI, TAU); g.fill(); g.beginPath(); g.moveTo(-8.2, -91); g.lineTo(-9.6, -87.4); g.lineTo(10.8, -88.4); g.lineTo(9.7, -91); g.fill(); break;
      case 'cap': g.beginPath(); g.moveTo(-6.5, -91); g.lineTo(-7.2, -95.5); g.quadraticCurveTo(1, -100.5, 9.2, -96.5); g.lineTo(8, -91.5); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(6, -91.8); g.lineTo(12.8, -90.2); g.lineTo(6, -89.6); g.fill(); break;
      case 'fed': g.beginPath(); g.ellipse(1.5, -92, 12, 2.2, -0.05, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-6, -92); g.lineTo(-5, -99.5);
        g.quadraticCurveTo(1.5, -97, 8, -99.5); g.lineTo(8.6, -92); g.fill(); break;
      case 'scarf': g.beginPath(); g.ellipse(0.4, -89.5, 7.7, 8.5, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-6, -86); g.lineTo(-11.5, -80); g.lineTo(-5, -82); g.fill(); break;
      case 'ushanka': rrect(g, -8.2, -99.5, 18.4, 10.5, 3); g.fill(); g.fillRect(-8.8, -92, 4.2, 9.5); break;
      case 'beret': g.beginPath(); g.ellipse(2, -94.5, 8.2, 3.2, -0.15, 0, TAU); g.fill(); break;
      case 'sailor': g.beginPath(); g.ellipse(1.5, -94.2, 7.4, 2.6, 0, 0, TAU); g.fill(); g.fillRect(-4.4, -97.6, 11.6, 3.6); break;
      default: g.beginPath(); g.ellipse(0.5, -92, 6.5, 4.9, 0, PI, TAU); g.fill();
    }
    var sy0 = -76;
    function arm(a1, a2) {
      var ex = 1 + sin(a1) * 15, ey = sy0 + cos(a1) * 15, hx2 = ex + sin(a2) * 15, hy2 = ey + cos(a2) * 15;
      g.lineWidth = 6; g.beginPath(); g.moveTo(1, sy0); g.lineTo(ex, ey); g.lineTo(hx2, hy2); g.stroke();
      g.beginPath(); g.arc(hx2, hy2, 2.7, 0, TAU); g.fill();
    }
    if (gun === 1) rifle(g, -12, -44, 5, -113);
    if (gun === 2) { rifle(g, -5, -46, 21, -101); arm(0.5, 1.9); arm(-0.2, 1.2); }
    else if (gun === 3) { rifle(g, 3, -54, -8, -121); arm(-0.1, 0.35); arm(-sw * 0.4, -sw * 0.4 + 0.2); }
    else if (gun === 4) { rifle(g, -3, -78, 40, -82); arm(1.2, 1.55); arm(1.5, 1.62); }
    else if (ar === 'up' || ar === 'wave') { arm(PI * 0.86 + (ar === 'wave' ? sin(ph * TAU * 2) * 0.28 : 0), PI * 0.9 + (ar === 'wave' ? sin(ph * TAU * 2 + 1) * 0.3 : 0)); arm(-sw * 0.4, -sw * 0.3); }
    else if (ar === 'flag') { arm(PI * 0.78, PI * 0.95); g.lineWidth = 2.2; line(g, 5, -66, 9, -152); arm(-0.2, 0.3); }
    else if (ar === 'rivet') { var pk = sin(ph * TAU * 3) * 1.8; arm(1.15, 1.5 + pk * 0.04); arm(0.95, 1.35 - pk * 0.04); g.lineWidth = 4; line(g, 25 + pk, -73, 36 + pk, -74); }
    else if (ar === 'still') { arm(0.12, 0.05); arm(-0.1, 0.05); }
    else { arm(-sw * 0.5, -sw * 0.5 + 0.25); arm(sw * 0.5, sw * 0.5 + 0.25); }
    g.restore();
  }
  // Walk-cycle sheet: 8 drawings per cycle with the shot's rim light baked in,
  // played back on twos [R3][R6][R24].
  function figSheet(S, key, h, o, dark, rim, rdx) {
    return memo(S, 'fsd' + key + h, function () {
      var n = o.frames || 8, fw = Math.ceil(h * 0.95), fh = Math.ceil(h * 1.62), sc = h / 100;
      var c = sp(S, 'fs' + key + h, fw * n, fh, function (x) {
        var i, rx = (rdx == null ? -1.3 : rdx) / sc, ry = -0.9 / sc;
        for (i = 0; i < n; i++) {
          x.save(); x.translate(i * fw + fw * 0.46, fh - 3); x.scale(sc, sc);
          if (rim) { x.save(); x.translate(rx, ry); x.fillStyle = x.strokeStyle = rim; figure(x, i / n, o); x.restore(); }
          x.fillStyle = x.strokeStyle = dark; figure(x, i / n, o); x.restore();
        }
      });
      return { c: c, fw: fw, fh: fh, n: n, ox: 0.46 };
    });
  }
  function drawSheet(g, sh, ph, x, y, dir, s) {
    var i = ((flo(ph * sh.n) % sh.n) + sh.n) % sh.n, fw = sh.fw, fh = sh.fh;
    s = s || 1;
    g.save(); g.translate(x, y); g.scale(dir < 0 ? -s : s, s);
    g.drawImage(sh.c, i * fw, 0, fw, fh, -fw * sh.ox, -fh + 3, fw, fh);
    g.restore();
  }

  // --- riveted tanks with road wheels (unit length 100, ground 0) -----------
  var TANKS = {
    sher: { hull: [[-50, -12], [-50, -24], [-44, -37], [22, -37], [47, -24], [50, -12]], tur: [[-20, -37], [-18, -48], [-8, -53], [10, -52], [16, -45], [16, -37]],
      gun: [14, -45, 57, 3], wh: 6, wr: 5.6, cup: [-6, -53, 7, 4], tr: 13 },
    t34: { hull: [[-50, -11], [-50, -22], [-41, -31], [24, -31], [50, -15], [50, -11]], tur: [[-16, -31], [-13, -43], [14, -43], [19, -31]],
      gun: [16, -38, 67, 2.7], wh: 5, wr: 8, cup: [-6, -43, 7, 3], tr: 15 },
    pz: { hull: [[-50, -11], [-50, -31], [41, -31], [48, -26], [50, -11]], tur: [[-22, -31], [-20, -45], [12, -45], [17, -38], [17, -31]],
      gun: [15, -39, 65, 2.3], wh: 8, wr: 4.3, cup: [-16, -45, 7, 4], tr: 12, sk: 1 },
    tiger: { hull: [[-50, -12], [-50, -35], [44, -35], [50, -27], [50, -12]], tur: [[-24, -35], [-22, -51], [14, -51], [21, -43], [21, -35]],
      gun: [19, -43, 74, 3.5], wh: 8, wr: 7, cup: [-18, -51, 7, 4], tr: 16, br: 1 }
  };
  function tank(g, type, ph, det, wreck) {
    var T = TANKS[type] || TANKS.sher, i, wx, cx, a, sp2 = 92 / T.wh;
    g.save();
    rrect(g, -50, -T.tr, 100, T.tr, T.tr / 2); g.fill();                 // track run
    poly(g, T.hull); g.fill();
    if (T.sk) g.fillRect(-46, -27, 90, 12);
    if (wreck) { g.translate(-4, -2); g.rotate(-0.18); }
    poly(g, T.tur); g.fill();
    g.fillRect(T.gun[0], T.gun[1] - T.gun[3] / 2, T.gun[2] - T.gun[0], T.gun[3]);
    if (T.br) g.fillRect(T.gun[2] - 4, T.gun[1] - T.gun[3], 5, T.gun[3] * 2);
    rrect(g, T.cup[0] - T.cup[2] / 2, T.cup[1] - T.cup[3], T.cup[2], T.cup[3] + 1, 1.5); g.fill();
    g.restore();
    g.lineWidth = 0.7; line(g, -32, T.hull[2][1], -41, T.hull[2][1] - 38);
    if (!det) return;
    g.strokeStyle = det; g.fillStyle = det; g.lineWidth = 1;
    for (i = 0; i < T.wh; i++) {                                           // road wheels
      cx = -46 + sp2 * (i + 0.5); wx = -T.tr * 0.46;
      g.beginPath(); g.arc(cx, wx, T.wr, 0, TAU); g.stroke();
      a = ph * TAU + i;
      g.fillRect(cx + cos(a) * T.wr * 0.5 - 0.7, wx + sin(a) * T.wr * 0.5 - 0.7, 1.4, 1.4);
      g.fillRect(cx - cos(a) * T.wr * 0.5 - 0.7, wx - sin(a) * T.wr * 0.5 - 0.7, 1.4, 1.4);
    }
    g.globalAlpha = 0.6;                                                   // track links
    for (i = 0; i < 22; i++) g.fillRect(-47 + ((i * 4.4 + ph * 4.4) % 96), -T.tr + 0.2, 1, 1.4);
    for (i = 0; i < 14; i++) {                                             // rivets
      a = T.hull[2][0] + 4 + i * (T.hull[3][0] - T.hull[2][0] - 8) / 13;
      g.fillRect(a, T.hull[2][1] + 2, 0.9, 0.9);
    }
    g.globalAlpha = 1;
  }
  function tankSheet(S, type, Lp, dark, det, rim, wreck) {
    var key = type + Lp + dark + rim + (wreck ? 'w' : '');
    return memo(S, 'tkd' + key, function () {
      var n = 4, fw = Math.ceil(Lp * 1.55), fh = Math.ceil(Lp * 1.0), sc = Lp / 100;
      var c = sp(S, 'tks' + key, fw * n, fh, function (x) {
        var i;
        for (i = 0; i < n; i++) {
          x.save(); x.translate(i * fw + fw * 0.38, fh - 2); x.scale(sc, sc);
          if (rim) { x.save(); x.translate(-1.3 / sc, -1.2 / sc); x.fillStyle = x.strokeStyle = rim; tank(x, type, i / n, null, wreck); x.restore(); }
          x.fillStyle = x.strokeStyle = dark; tank(x, type, i / n, det, wreck); x.restore();
        }
      });
      return { c: c, fw: fw, fh: fh, n: n, ox: 0.38 };
    });
  }

  // --- aircraft: side profiles (nose +x) and plan views (nose up) ----------
  function planeSide(g, kind) {
    g.beginPath();
    if (kind === 'bomber') {
      g.moveTo(50, -2); g.quadraticCurveTo(49, -8, 42, -8.5); g.lineTo(30, -9); g.lineTo(27, -13); g.quadraticCurveTo(20, -15.5, 12, -12);
      g.lineTo(-30, -9); g.lineTo(-40, -31); g.quadraticCurveTo(-48, -33, -50, -27); g.lineTo(-50, -6); g.lineTo(-44, 0); g.lineTo(38, 4); g.quadraticCurveTo(48, 4, 50, -2);
      g.fill(); g.beginPath(); g.ellipse(6, -3, 19, 2.9, 0, 0, TAU); g.ellipse(22, 0, 9, 3.2, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(14, 2.2, 9, 3.2, 0, 0, TAU); g.arc(0, 4, 3.2, 0, TAU); g.ellipse(-44, -8, 9, 1.9, 0, 0, TAU); g.fill();
    } else if (kind === 'b29') {
      g.moveTo(50, -1); g.quadraticCurveTo(50, -9.5, 41, -9.5); g.lineTo(-34, -8.2); g.lineTo(-41, -35); g.quadraticCurveTo(-47, -37, -49.5, -31);
      g.lineTo(-50, -5); g.lineTo(-46, 1.5); g.lineTo(40, 2.2); g.quadraticCurveTo(50, 2.2, 50, -1); g.fill();
      g.beginPath(); g.ellipse(4, -2, 21, 2.5, 0, 0, TAU); g.ellipse(15, 1, 12.5, 3.2, 0, 0, TAU); g.ellipse(6, 2.8, 12.5, 3.2, 0, 0, TAU); g.ellipse(-43, -7, 10, 1.9, 0, 0, TAU); g.fill();
    } else if (kind === 'stuka') {
      g.moveTo(50, -1); g.quadraticCurveTo(48, -7, 38, -7.5); g.lineTo(24, -8); g.lineTo(22, -13.5); g.lineTo(-6, -12.5); g.lineTo(-10, -8); g.lineTo(-38, -5);
      g.lineTo(-42, -19); g.lineTo(-49, -19.5); g.lineTo(-50, -4); g.lineTo(-42, 1); g.lineTo(20, 5); g.lineTo(34, 9.5); g.lineTo(44, 6.5); g.quadraticCurveTo(50, 3, 50, -1); g.fill();
      poly(g, [[0, 2], [21, 4], [23, 8.5], [2, 6.5]]); g.fill();
      g.beginPath(); g.moveTo(15, 5); g.lineTo(24, 5); g.lineTo(27.5, 15.5); g.quadraticCurveTo(24.5, 22.5, 19, 19.5); g.lineTo(14.5, 12); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(-43, -6, 8.5, 1.7, 0, 0, TAU); g.fill();
    } else if (kind === 'biplane') {
      g.moveTo(50, -2); g.quadraticCurveTo(48, -8, 40, -8); g.lineTo(10, -8); g.lineTo(-40, -5); g.lineTo(-44, -16.5); g.quadraticCurveTo(-50, -16.5, -50, -10);
      g.lineTo(-49, -2); g.lineTo(-40, 1); g.lineTo(30, 4); g.quadraticCurveTo(46, 4, 50, -2); g.fill();
      g.beginPath(); g.arc(4, -10.5, 3.2, 0, TAU); g.ellipse(14, -20, 17, 1.9, 0, 0, TAU); g.ellipse(12, 4, 16, 1.6, 0, 0, TAU); g.arc(24, 15, 4.2, 0, TAU); g.fill();
      g.lineWidth = 1.1; line(g, 4, -19, 6, 3); line(g, 24, -19, 22, 3); line(g, 20, 4, 24, 14); line(g, 28, 4, 24, 14);
    } else {                                   // single-engine fighter
      g.moveTo(50, -1); g.quadraticCurveTo(46, -6, 36, -6.2); g.lineTo(14, -7); g.quadraticCurveTo(10, -14, 2, -13.2); g.quadraticCurveTo(-4, -12.2, -8, -7);
      g.lineTo(-40, -4); g.lineTo(-44, -18); g.quadraticCurveTo(-50, -18.5, -50, -12); g.lineTo(-49, -2); g.lineTo(-40, 2); g.lineTo(20, 5); g.quadraticCurveTo(40, 5.4, 46, 3); g.quadraticCurveTo(50, 2, 50, -1); g.fill();
      g.beginPath(); g.ellipse(8, 3, 16.5, 2.4, 0, 0, TAU); g.ellipse(-42, -3, 8, 1.5, 0, 0, TAU); g.fill();
    }
  }
  function planePlan(g, kind) {
    var i, eng = kind === 'fighter' || kind === 'stuka' || kind === 'biplane' ? 0 : (kind === 'b29' || kind === 'bomber' ? 4 : 2), span = kind === 'fighter' ? 0.62 : 1;
    g.save(); g.scale(span, span);
    g.beginPath(); g.ellipse(0, -1, kind === 'b29' ? 4.2 : 5, kind === 'b29' ? 40 : 35, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-50, 1); g.lineTo(-9, -9); g.lineTo(9, -9); g.lineTo(50, 1); g.lineTo(50, 5); g.lineTo(9, 4); g.lineTo(-9, 4); g.lineTo(-50, 5); g.closePath(); g.fill();
    poly(g, [[-17, 30], [0, 26], [17, 30], [17, 33.5], [-17, 33.5]]); g.fill();
    if (kind === 'bomber' || kind === 'b29') { g.beginPath(); g.moveTo(-3, 26); g.lineTo(0, 20); g.lineTo(3, 26); g.fill(); }
    for (i = 0; i < eng; i++) { rrect(g, [-31, -16, 16, 31][i] - 3, -14, 6, 16, 2.5); g.fill(); }
    g.restore();
  }
  function planeSprite(S, kind, Lp, dark, rim, view) {
    return sp(S, 'pl' + kind + Lp + dark + rim + (view || ''), Lp * 1.3, Lp * (view === 'plan' ? 1.1 : 0.62), function (x, w, h) {
      var sc = Lp / 100;
      x.translate(w / 2, view === 'plan' ? h * 0.46 : h * 0.6); x.scale(sc, sc);
      if (rim) { x.save(); x.translate(-1 / sc, -1.1 / sc); x.fillStyle = x.strokeStyle = rim; if (view === 'plan') planePlan(x, kind); else planeSide(x, kind); x.restore(); }
      x.fillStyle = x.strokeStyle = dark; if (view === 'plan') planePlan(x, kind); else planeSide(x, kind);
      if (kind === 'b29' && view !== 'plan') { x.strokeStyle = 'rgba(230,232,236,0.55)'; x.lineWidth = 1 / sc; line(x, 40, -9, -32, -7.6); }
    });
  }
  // draw a plane sprite at (x,y) rotated; prop disc flickers on twos
  function drawPlane(g, spr, x, y, ang, dir, s, S, view, exhaust) {
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(dir < 0 ? -s : s, s);
    g.drawImage(spr, -spr.width / 2, -spr.height * (view === 'plan' ? 0.46 : 0.6));
    if (view !== 'plan') {
      var L = spr.width / 1.3, px = L * 0.52;
      g.fillStyle = 'rgba(200,196,184,' + (flo(S.t * 12) % 2 ? 0.16 : 0.26) + ')';
      g.beginPath(); g.ellipse(px, 0, L * 0.018 + 0.5, L * 0.15, 0, 0, TAU); g.fill();
      if (exhaust) glow(g, '#ff9a40', L * 0.36, L * 0.02, L * 0.07, 0.7);
    }
    g.restore();
  }

  // --- ships: unit length 100 facing +x, waterline at 0 ---------------------
  function ship(g, type, det, seed) {
    var i;
    switch (type) {
      case 'carrier':
        g.fillRect(-52, -12.6, 100, 2.3);
        g.beginPath(); g.moveTo(-47, -10.4); g.lineTo(44, -10.4); g.quadraticCurveTo(48.5, -6, 49.5, 2); g.lineTo(-46, 2); g.lineTo(-48.5, -4); g.closePath(); g.fill();
        g.fillRect(16, -21.5, 9, 9); g.fillRect(15, -23.5, 11, 2.2); poly(g, [[19, -23], [24, -23], [26.5, -29.5], [21.5, -29.5]]); g.fill();
        g.lineWidth = 0.7; line(g, 21, -23, 21, -35); line(g, 18, -31.5, 24, -31.5);
        for (i = 0; i < 7; i++) poly(g, [[-45 + i * 7.5, -12.4], [-41 + i * 7.5, -15], [-39.5 + i * 7.5, -12.4]]), g.fill();
        break;
      case 'uboat':
        g.beginPath(); g.moveTo(-50, 0.5); g.quadraticCurveTo(-30, -3, 0, -3.3); g.quadraticCurveTo(35, -3.5, 50, -1); g.lineTo(46, 2); g.lineTo(-46, 2); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-8, -3); g.lineTo(-7, -10.5); g.quadraticCurveTo(-2, -12.5, 5, -12); g.lineTo(8.5, -9.4); g.lineTo(9.5, -3); g.closePath(); g.fill();
        g.lineWidth = 0.8; line(g, 0, -12, 0, -18.5); line(g, 2.2, -12, 2.2, -16); g.fillRect(15, -5.4, 2.2, 2.4); line(g, 16, -5.2, 23, -6);
        g.lineWidth = 0.35; line(g, 8, -10, 48, -2.6); line(g, -7, -10.5, -46, -1.2);
        break;
      case 'liner':
        g.beginPath(); g.moveTo(-50, -9); g.lineTo(40, -9); g.quadraticCurveTo(47, -10, 50, -12.5); g.lineTo(46, 2); g.lineTo(-44, 2); g.quadraticCurveTo(-49.5, 0, -50, -5); g.closePath(); g.fill();
        g.fillRect(-34, -14, 64, 5.2); g.fillRect(-28, -18, 50, 4.2);
        for (i = 0; i < 4; i++) poly(g, [[-21 + i * 10.5, -17.6], [-15.5 + i * 10.5, -17.6], [-14.4 + i * 10.5, -31], [-19.8 + i * 10.5, -31]]), g.fill();
        g.lineWidth = 0.6; line(g, -44, -9, -45.5, -39); line(g, 38, -9, 39.5, -39); g.lineWidth = 0.3; line(g, -45.5, -39, 39.5, -39);
        if (det) { g.fillStyle = det; for (i = 0; i < 70; i++) if (hash(i, seed) > 0.42) g.fillRect(-46 + i * 1.3, i % 2 ? -6.2 : -11.8, 0.8, 0.9); }
        break;
      case 'freighter':
        poly(g, [[-50, -6], [-44, -6], [-44, -8.6], [-36, -8.6], [-36, -5.6], [30, -5.6], [30, -8.2], [46, -8.2], [50, -10.5], [46, 2], [-47, 2]]); g.fill();
        g.fillRect(-8, -12.5, 14, 7); g.fillRect(-6, -15.5, 10, 3.2); g.fillRect(-15, -17, 5, 11.5);
        g.lineWidth = 0.9; line(g, -26, -5.6, -26, -25); line(g, 18, -5.6, 18, -25);
        g.lineWidth = 0.5; line(g, -26, -21, -18, -8); line(g, 18, -21, 10, -8); line(g, -26, -25, 18, -25);
        break;
      case 'small':
        g.beginPath(); g.moveTo(-50, -4); g.lineTo(20, -5.2); g.quadraticCurveTo(40, -7, 50, -12.5); g.lineTo(45, 2); g.lineTo(-46, 2); g.closePath(); g.fill();
        g.fillRect(-4, -14.5, 16, 9.5); g.fillRect(-14.5, -13.5, 6, 8.5); g.lineWidth = 1.1; line(g, 22, -6, 24.5, -35); g.fillRect(33, -10.5, 3, 3.2);
        break;
      default:                                    // tripod-mast warship
        g.beginPath(); g.moveTo(-50, -3.6); g.lineTo(-46, -4.2); g.lineTo(20, -5.2); g.quadraticCurveTo(40, -6.2, 50, -8.8); g.lineTo(47, 2); g.lineTo(-48, 2); g.closePath(); g.fill();
        g.fillRect(4, -10.5, 20, 6); g.fillRect(9, -17.5, 10, 7.5); g.fillRect(11, -20.5, 6, 3.2);
        g.lineWidth = 1.2; line(g, 8.5, -17.5, 13, -34.5); line(g, 18, -17.5, 13, -34.5); line(g, 13, -17.5, 13, -34.5);
        g.fillRect(10.5, -37, 5, 2.4); g.lineWidth = 0.6; line(g, 13, -37, 13, -45);
        poly(g, [[-3, -5], [3, -5], [4.2, -17.5], [-1.4, -17.5]]); g.fill(); poly(g, [[-12.5, -5], [-7, -5], [-6, -15.5], [-10.8, -15.5]]); g.fill();
        g.fillRect(-30, -9.2, 14, 4.8); g.lineWidth = 0.9; line(g, -25, -9, -22, -25); line(g, -19, -9, -22, -25);
        rrect(g, 26, -9.2, 8, 3.6, 1.4); g.fill(); rrect(g, 17, -12.8, 7.5, 3.6, 1.4); g.fill(); rrect(g, -40, -8.4, 8, 3.4, 1.4); g.fill();
        g.lineWidth = 0.8; line(g, 33, -7.4, 44, -8.1); line(g, 33, -8.6, 44, -9.3); line(g, 24, -11.2, 34, -11.9); line(g, 24, -12.2, 34, -12.9);
        line(g, -40, -7, -50, -7.4); line(g, -40, -8, -50, -8.4);
        if (det) { g.fillStyle = det; for (i = 0; i < 9; i++) if (hash(i, seed) > 0.5) g.fillRect(-20 + i * 4, -7.4, 0.7, 0.7); }
    }
  }
  function shipSprite(S, type, Lp, dark, rim, det, seed) {
    return sp(S, 'sh' + type + Lp + dark + rim + (det || ''), Lp * 1.12, Lp * 0.58, function (x, w, h) {
      var sc = Lp / 100; x.translate(w / 2, h * 0.9); x.scale(sc, sc);
      if (rim) { x.save(); x.translate(-0.8 / sc, -1 / sc); x.fillStyle = x.strokeStyle = rim; ship(x, type, null, seed); x.restore(); }
      x.fillStyle = x.strokeStyle = dark; ship(x, type, det, seed);
    });
  }

  // --- landmarks (pixel space: centre x, base b, height h) ------------------
  function mirrorPath(g, x, b, h, pts) {         // pts: [u,v] right half, u in h-units, v up
    var i; g.moveTo(x - pts[0][0] * h, b - pts[0][1] * h);
    for (i = 1; i < pts.length; i++) g.lineTo(x - pts[i][0] * h, b - pts[i][1] * h);
    for (i = pts.length - 1; i >= 0; i--) g.lineTo(x + pts[i][0] * h, b - pts[i][1] * h);
  }
  var LM = {
    eiffel: function (g, x, b, h, det) {
      g.beginPath();
      mirrorPath(g, x, b, h, [[0.21, 0], [0.165, 0.1], [0.13, 0.19], [0.145, 0.19], [0.145, 0.205], [0.112, 0.205], [0.085, 0.3], [0.065, 0.38], [0.076, 0.38],
        [0.076, 0.395], [0.056, 0.395], [0.036, 0.6], [0.02, 0.86], [0.026, 0.86], [0.026, 0.875], [0.012, 0.875], [0.006, 0.95], [0.002, 1.0]]);
      g.lineTo(x + 0.13 * h, b); g.lineTo(x + 0.075 * h, b - 0.1 * h); g.quadraticCurveTo(x, b - 0.2 * h, x - 0.075 * h, b - 0.1 * h); g.lineTo(x - 0.13 * h, b);
      g.closePath(); g.fill();
      if (det) {                                  // lattice cross-bracing
        g.save(); g.clip(); g.strokeStyle = det; g.lineWidth = 0.6; g.globalAlpha = 0.35; g.beginPath();
        for (var k = -h; k < h; k += h * 0.022) { g.moveTo(x - h * 0.3, b + k); g.lineTo(x + h * 0.3, b + k - h * 0.34); g.moveTo(x - h * 0.3, b + k - h * 0.34); g.lineTo(x + h * 0.3, b + k); }
        g.stroke(); g.restore();
      }
    },
    bigben: function (g, x, b, h, det, lit) {
      var i, pl = x - h * 1.25;
      g.fillRect(pl, b - h * 0.3, h * 1.2, h * 0.3);
      for (i = 0; i < 26; i++) poly(g, [[pl + i * h * 0.046, b - h * 0.3], [pl + i * h * 0.046 + h * 0.012, b - h * 0.36], [pl + i * h * 0.046 + h * 0.024, b - h * 0.3]]), g.fill();
      g.fillRect(pl - h * 0.02, b - h * 0.74, h * 0.15, h * 0.74);
      poly(g, [[pl - h * 0.03, b - h * 0.74], [pl + h * 0.055, b - h * 0.86], [pl + h * 0.14, b - h * 0.74]]); g.fill();
      poly(g, [[x - h * 0.66, b - h * 0.3], [x - h * 0.6, b - h * 0.52], [x - h * 0.54, b - h * 0.3]]); g.fill();
      g.fillRect(x - h * 0.05, b - h * 0.63, h * 0.1, h * 0.63); g.fillRect(x - h * 0.066, b - h * 0.75, h * 0.132, h * 0.13);
      g.fillRect(x - h * 0.056, b - h * 0.81, h * 0.112, h * 0.07);
      poly(g, [[x - h * 0.06, b - h * 0.81], [x, b - h], [x + h * 0.06, b - h * 0.81]]); g.fill();
      for (i = -1; i <= 1; i += 2) poly(g, [[x + i * h * 0.066, b - h * 0.75], [x + i * h * 0.07, b - h * 0.84], [x + i * h * 0.05, b - h * 0.75]]), g.fill();
      if (det) {
        g.fillStyle = lit ? '#ffe2a0' : det; g.globalAlpha = lit ? 0.95 : 0.35;
        g.beginPath(); g.arc(x, b - h * 0.685, h * 0.042, 0, TAU); g.fill(); g.globalAlpha = 1;
        if (lit) glow(g, '#ffd27a', x, b - h * 0.685, h * 0.14, 0.6);
      }
    },
    kremlin: function (g, x, b, h, det) {
      var i, wl = x - h * 1.35;
      g.fillRect(wl, b - h * 0.17, h * 2.7, h * 0.17);
      for (i = 0; i < 40; i++) { var mx0 = wl + i * h * 0.0675; poly(g, [[mx0, b - h * 0.17], [mx0, b - h * 0.215], [mx0 + h * 0.018, b - h * 0.2], [mx0 + h * 0.036, b - h * 0.215], [mx0 + h * 0.036, b - h * 0.17]]); g.fill(); }
      g.fillRect(x - h * 0.1, b - h * 0.46, h * 0.2, h * 0.46); g.fillRect(x - h * 0.078, b - h * 0.62, h * 0.156, h * 0.17); g.fillRect(x - h * 0.05, b - h * 0.72, h * 0.1, h * 0.11);
      poly(g, [[x - h * 0.052, b - h * 0.72], [x, b - h * 0.95], [x + h * 0.052, b - h * 0.72]]); g.fill();
      var dm = [[0.62, 0.62, 0.07], [0.75, 0.78, 0.09], [0.88, 0.58, 0.065], [0.7, 0.5, 0.05], [0.82, 0.5, 0.05]];
      for (i = 0; i < dm.length; i++) {
        var cx = x + dm[i][0] * h, top = b - dm[i][1] * h, r = dm[i][2] * h;
        g.fillRect(cx - r * 0.7, top + r * 1.3, r * 1.4, b - top - r * 1.3);
        g.beginPath(); g.moveTo(cx - r * 0.72, top + r * 1.35); g.bezierCurveTo(cx - r * 1.5, top + r * 0.6, cx - r * 0.3, top + r * 0.1, cx, top - r * 0.7);
        g.bezierCurveTo(cx + r * 0.3, top + r * 0.1, cx + r * 1.5, top + r * 0.6, cx + r * 0.72, top + r * 1.35); g.fill();
      }
      if (det) { g.fillStyle = '#c0392b'; g.globalAlpha = 0.8; LMstar(g, x, b - h * 0.975, h * 0.03); g.globalAlpha = 1; glow(g, '#ff5a3a', x, b - h * 0.975, h * 0.07, 0.35); }
    },
    brandenburg: function (g, x, b, h) {
      var i, w = h * 1.6, l = x - w / 2;
      g.fillRect(l, b - h * 0.06, w, h * 0.06);
      for (i = 0; i < 6; i++) g.fillRect(l + h * 0.04 + i * (w - h * 0.16) / 5, b - h * 0.62, h * 0.08, h * 0.58);
      g.fillRect(l - h * 0.03, b - h * 0.74, w + h * 0.06, h * 0.13); g.fillRect(x - w * 0.3, b - h * 0.86, w * 0.6, h * 0.13);
      g.beginPath(); g.moveTo(x - h * 0.2, b - h * 0.86); g.lineTo(x - h * 0.17, b - h * 0.96); g.lineTo(x - h * 0.12, b - h * 0.93); g.lineTo(x - h * 0.07, b - h * 0.99);
      g.lineTo(x - h * 0.02, b - h * 0.95); g.lineTo(x, b - h * 1.06); g.lineTo(x + h * 0.03, b - h * 0.95); g.lineTo(x + h * 0.08, b - h * 0.99); g.lineTo(x + h * 0.13, b - h * 0.93);
      g.lineTo(x + h * 0.18, b - h * 0.96); g.lineTo(x + h * 0.2, b - h * 0.86); g.closePath(); g.fill();
    },
    liberty: function (g, x, b, h, det) {
      poly(g, [[x - h * 0.36, b], [x - h * 0.3, b - h * 0.12], [x + h * 0.3, b - h * 0.12], [x + h * 0.36, b]]); g.fill();
      poly(g, [[x - h * 0.11, b - h * 0.12], [x - h * 0.095, b - h * 0.44], [x - h * 0.11, b - h * 0.46], [x + h * 0.11, b - h * 0.46], [x + h * 0.095, b - h * 0.44], [x + h * 0.11, b - h * 0.12]]); g.fill();
      poly(g, [[x - h * 0.06, b - h * 0.46], [x - h * 0.045, b - h * 0.78], [x + h * 0.045, b - h * 0.78], [x + h * 0.065, b - h * 0.46]]); g.fill();
      g.beginPath(); g.arc(x, b - h * 0.81, h * 0.028, 0, TAU); g.fill();
      g.lineWidth = h * 0.006; for (var i = 0; i < 7; i++) { var a = -PI + 0.35 + i * 0.4; line(g, x + cos(a) * h * 0.028, b - h * 0.81 + sin(a) * h * 0.028, x + cos(a) * h * 0.06, b - h * 0.81 + sin(a) * h * 0.06); }
      g.lineWidth = h * 0.024; g.lineCap = 'round'; line(g, x + h * 0.035, b - h * 0.76, x + h * 0.06, b - h * 0.95);
      g.fillRect(x - h * 0.09, b - h * 0.74, h * 0.04, h * 0.07);
      g.beginPath(); g.moveTo(x + h * 0.045, b - h * 0.955); g.lineTo(x + h * 0.075, b - h * 0.955); g.lineTo(x + h * 0.06, b - h * 1.0); g.fill();
      if (det) glow(g, '#ffcf6a', x + h * 0.06, b - h * 0.975, h * 0.06, 0.8);
    },
    galata: function (g, x, b, h, det) {
      var i;
      g.fillRect(x - h * 0.08, b - h * 0.7, h * 0.16, h * 0.7); g.fillRect(x - h * 0.095, b - h * 0.79, h * 0.19, h * 0.09);
      poly(g, [[x - h * 0.1, b - h * 0.79], [x, b - h], [x + h * 0.1, b - h * 0.79]]); g.fill();
      if (det) { g.fillStyle = det; g.globalAlpha = 0.55; for (i = 0; i < 5; i++) g.fillRect(x - h * 0.08 + i * h * 0.037, b - h * 0.77, h * 0.012, h * 0.04); g.globalAlpha = 1; g.fillStyle = det; }
      var mx0 = x + h * 0.95, r = h * 0.24;
      g.fillStyle = g.strokeStyle;
      g.fillRect(mx0 - r * 1.6, b - h * 0.28, r * 3.2, h * 0.28);
      g.beginPath(); g.arc(mx0, b - h * 0.3, r, PI, 0); g.fill();
      g.beginPath(); g.arc(mx0 - r * 1.05, b - h * 0.27, r * 0.55, PI, 0); g.arc(mx0 + r * 1.05, b - h * 0.27, r * 0.55, PI, 0); g.fill();
      for (i = 0; i < 4; i++) {
        var px = mx0 + [-1.75, -1.25, 1.25, 1.75][i] * r, ph = h * (i % 3 ? 0.78 : 0.9);
        g.fillRect(px - h * 0.012, b - ph, h * 0.024, ph); g.fillRect(px - h * 0.02, b - ph * 0.8, h * 0.04, h * 0.012);
        poly(g, [[px - h * 0.014, b - ph], [px, b - ph - h * 0.07], [px + h * 0.014, b - ph]]); g.fill();
      }
    }
  };
  function LMstar(g, cx, cy, r) { var i, rr, an; g.beginPath(); for (i = 0; i < 10; i++) { rr = i % 2 ? r * 0.42 : r; an = -PI / 2 + i * PI / 5; g.lineTo(cx + cos(an) * rr, cy + sin(an) * rr); } g.closePath(); g.fill(); }

  // --- multiplane skyline plane (sprite CW+160 wide) [R5] ------------------
  function skyline(S, key, o) {
    return sp(S, 'sk' + key, CW + 160, CH, function (x) {
      var r = RNG(S.seed + shash(key)), bx = 0, B = o.base, list = [], w, h, i, j, q, bl, pass;
      while (bx < CW + 160) {
        w = o.wmin + r() * (o.wmax - o.wmin); h = o.hmin + pw(r(), 1.4) * (o.hmax - o.hmin);
        list.push({ x: bx, w: w, h: h, rs: o.ruins ? 2 : r(), s: r() * 1000 }); bx += w - 1 + r() * 3;
      }
      function shape(bl) {
        var l = bl.x, w2 = bl.w, t = B - bl.h, rs = bl.rs, k;
        x.moveTo(l, B + 2); x.lineTo(l, t);
        if (rs === 2) { for (k = 1; k <= 6; k++) x.lineTo(l + w2 * k / 6, t + hash(k, bl.s) * bl.h * 0.35 - (k === 6 ? 0 : 4)); }
        else if (rs < 0.3) { x.lineTo(l + w2, t); }
        else if (rs < 0.46) { x.lineTo(l + w2 / 2, t - w2 * 0.34); x.lineTo(l + w2, t); }
        else if (rs < 0.58) { x.lineTo(l + w2 * 0.14, t - w2 * 0.2); x.lineTo(l + w2 * 0.86, t - w2 * 0.2); x.lineTo(l + w2, t); }
        else if (rs < 0.68) { x.lineTo(l + w2 * 0.16, t); x.lineTo(l + w2 * 0.16, t - bl.h * 0.12); x.lineTo(l + w2 * 0.32, t - bl.h * 0.12); x.lineTo(l + w2 * 0.32, t - bl.h * 0.22);
          x.lineTo(l + w2 * 0.46, t - bl.h * 0.22); x.lineTo(l + w2 * 0.5, t - bl.h * 0.38); x.lineTo(l + w2 * 0.54, t - bl.h * 0.22); x.lineTo(l + w2 * 0.68, t - bl.h * 0.22);
          x.lineTo(l + w2 * 0.68, t - bl.h * 0.12); x.lineTo(l + w2 * 0.84, t - bl.h * 0.12); x.lineTo(l + w2 * 0.84, t); x.lineTo(l + w2, t); }
        else if (rs < 0.74) { x.lineTo(l + w2 * 0.2, t); x.arc(l + w2 / 2, t, w2 * 0.3, PI, 0); x.lineTo(l + w2, t); }
        else if (rs < 0.8) { x.lineTo(l + w2 * 0.36, t); x.lineTo(l + w2 / 2, t - w2 * 1.5); x.lineTo(l + w2 * 0.64, t); x.lineTo(l + w2, t); }
        else { for (k = 0; k < 3; k++) { var cx0 = l + w2 * (0.18 + k * 0.28); x.lineTo(cx0, t); x.lineTo(cx0, t - 7); x.lineTo(cx0 + 5, t - 7); x.lineTo(cx0 + 5, t); } x.lineTo(l + w2, t); }
        x.lineTo(l + w2, B + 2); x.closePath();
      }
      for (pass = 0; pass < 2; pass++) {
        if (!pass && !o.rim) continue;
        x.save(); if (!pass) { x.translate(-1.2, -1.5); x.fillStyle = o.rim; } else x.fillStyle = o.col;
        x.beginPath(); for (i = 0; i < list.length; i++) shape(list[i]); x.fill();
        if (o.lm && LM[o.lm]) { x.fillStyle = x.strokeStyle = pass ? o.col : o.rim; LM[o.lm](x, o.lmx + 80, B + 2, o.lmh, pass ? o.det : null, o.lit); }
        x.restore();
      }
      if (o.win || o.holes) {                     // lit windows / blown-out holes
        var ws = o.ws || 3;
        for (i = 0; i < list.length; i++) {
          bl = list[i]; if (o.lm && abs(bl.x + bl.w / 2 - o.lmx - 80) < o.lmh * 0.3) continue;
          for (j = B - bl.h + ws * 2.2; j < B - ws * 2; j += ws * 3.2) for (q = bl.x + ws * 1.2; q < bl.x + bl.w - ws * 1.6; q += ws * 2.4) {
            var hv = hash(q * 0.37 + j * 1.31, bl.s);
            if (o.holes && hv < 0.3) { x.fillStyle = o.holes; x.fillRect(q, j, ws * 1.1, ws * 1.5); }
            else if (hv < o.win) { x.fillStyle = hv < o.win * 0.3 ? '#ffe3a2' : (hv < o.win * 0.7 ? '#f0b458' : '#a86a2c'); x.globalAlpha = 0.65 + hv; x.fillRect(q, j, ws, ws * 1.4); x.globalAlpha = 1; }
          }
        }
      }
    });
  }
