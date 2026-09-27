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

  /* ================================================ canvas pool [R12] ==== */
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
  function freec(c) { var k = c.width + 'x' + c.height, a = POOL[k] = POOL[k] || []; if (a.length < 4) a.push(c); }   // bounded pool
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
  // [R24] amber (flares) and sepia (elegy) are two of the looks.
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
      for (i = 0; i < 24; i++) {         // airbrushed light painted onto dark (BTAS black paper) [R13]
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
  // painterly cloud sprites: soft masses + lit crown + dry-brush streaks [R5][R21]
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

  /* ================================================ weather [R20] ======== */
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
  // painted chop: swell bands + scattered crest strokes that breathe on twos
  function waves(g, S, hy, crest, a, glitX, glitCol) {
    var rows = 22, j, i, n, x, y, k, t = S.t, len, yy, br, f, ww, span = CW + 240, bandH;
    g.lineCap = 'round';
    for (j = 0; j < rows; j += 2) {
      k = (j + 0.5) / rows; y = hy + (CH - hy) * pw(k, 1.8); bandH = (CH - hy) * (pw((j + 1.5) / rows, 1.8) - pw(k, 1.8));
      g.fillStyle = 'rgba(0,0,0,' + (0.05 + k * 0.08) + ')'; g.fillRect(-80, y + sin(t * 0.6 + j) * 1.5, CW + 160, bandH);
    }
    for (j = 0; j < rows; j++) {
      k = (j + 0.5) / rows; y = hy + (CH - hy) * pw(k, 1.8); n = 5 + (j % 3) * 2 + Math.round(k * 5);
      g.strokeStyle = rgba(crest, a * (0.16 + k * 0.72)); g.lineWidth = 0.5 + k * 2.1; g.beginPath();
      for (i = 0; i < n; i++) {
        len = (12 + hash(i * 13 + j * 7, 3) * 64) * (0.3 + k * 1.5);
        x = ((hash(i, j + 50) * span + t * (4 + k * 10) * (hash(i, j) > 0.5 ? 1 : -1) + S.par * k * 34) % span + span) % span - 120;
        yy = y + (hash(i, j + 90) - 0.5) * (CH - hy) / rows * 0.9;
        br = 0.55 + 0.45 * sin(t * 1.7 + i * 2.1 + j);
        g.moveTo(x - len / 2 * br, yy); g.quadraticCurveTo(x, yy - (1 + k * 3.2) * br, x + len / 2 * br, yy);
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
    var i, k, sg, gr = g.createLinearGradient(x, y, x - dir * len, y);
    gr.addColorStop(0, 'rgba(232,230,218,0.42)'); gr.addColorStop(1, 'rgba(232,230,218,0)');
    g.strokeStyle = gr; g.lineWidth = 1.2 * s; g.beginPath();
    for (i = 0; i < 2; i++) {
      sg = i ? 1 : -0.35;
      g.moveTo(x, y); g.quadraticCurveTo(x - dir * len * 0.45, y + sg * 2 * s + 1.5 * s, x - dir * len, y + sg * 6 * s + 4 * s);
    }
    g.stroke(); g.fillStyle = 'rgba(236,232,220,0.4)';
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
  // billowing blob smoke: one lifetime per column, evenly phased puffs drawn
  // oldest-first so the column stays continuous; fire-lit puffs at the base [R8]
  function smoke(g, S, x, y, w, h, n, seed, kind, wind) {
    var i, j, a, px, py, r, t = S.t, L = 7 + hash(seed, 1) * 3, N = Math.round(n * 1.8), top, u,
        spl = kind === 'lit' ? puffSprite('lit') : null, sd = puffSprite(kind === 'pale' ? 'pale' : 'dark');
    wind = wind == null ? 0.35 : wind;
    u = fr(t / L); top = Math.ceil((1 - u) * N) - 1;
    for (j = 0; j < N; j++) {
      i = ((top - j) % N + N) % N; a = fr(u + i / N);
      px = x + (hash(i, seed + 1) - 0.5) * w * 0.5 + pw(a, 1.3) * h * wind + sin(a * 5 + i * 1.3) * w * 0.1;
      py = y - a * h;
      r = w * (0.62 + a * 1.25) * (0.85 + hash(i, seed + 2) * 0.3);
      g.globalAlpha = sstep(0, 0.14, a) * (1 - sstep(0.5, 1, a)) * 0.8;
      g.drawImage(sd, px - r, py - r, r * 2, r * 2);
      if (spl && a < 0.3) { g.globalAlpha *= (1 - a / 0.3) * 0.8; g.drawImage(spl, px - r * 1.1, py - r * 1.1, r * 2.2, r * 2.2); }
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
  // parachute flares — amber light on black (Waltz with Bashir) [R6][R24]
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
  // shell/bomb splash: layered spray plumes that rise and collapse
  function splash(g, x, y, h, age, col) {
    if (age <= 0 || age >= 1) return;
    var k, s = sin(age * PI), hh = h * (age < 0.5 ? eio(age * 2) : 1 - (age - 0.5) * 0.8), w = h * 0.14, a = (1 - sstep(0.55, 1, age)) * 0.75, c = col || '#e9ebe6';
    for (k = 0; k < 4; k++) {
      var ox = (k - 1.5) * w * 0.7, ph = hh * (0.6 + 0.4 * hash(k, 3)), gr = g.createLinearGradient(0, y - ph, 0, y);
      gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.25, rgba(c, a * 0.8)); gr.addColorStop(1, rgba(c, a));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + ox - w * 0.6, y); g.quadraticCurveTo(x + ox - w * 0.3, y - ph * 0.7, x + ox + (k - 1.5) * 3, y - ph);
      g.quadraticCurveTo(x + ox + w * 0.3, y - ph * 0.7, x + ox + w * 0.6, y); g.fill();
    }
    g.fillStyle = rgba(c, a * 0.8);
    for (k = 0; k < 10; k++) g.fillRect(x + (hash(k, 7) - 0.5) * w * 4 * s, y - hh * (0.5 + hash(k, 8) * 0.6), 1.6, 1.6);
    g.fillStyle = rgba(c, a * 0.5); g.beginPath(); g.ellipse(x, y, w * 2.2 * (0.6 + age), 2 + w * 0.15, 0, 0, TAU); g.fill();
  }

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
    var art = flagArt(code), n = 26, k, sx, dx, dy, sh, sw = 90 / n, t = S.t, dir = w < 0 ? -1 : 1, aw = abs(w);
    for (k = 0; k < n; k++) {
      var u = k / n, ph = u * 5.2 - t * 7 + seed;
      dy = sin(ph) * h * 0.09 * u + (droop || 0) * u * u * h;
      sx = k * sw; dx = x + dir * u * aw;
      g.save(); g.translate(dx, y + dy);
      if (dir < 0) g.scale(-1, 1);
      g.drawImage(art, sx, 0, sw + 0.6, 60, 0, 0, aw / n + 0.8, h);
      sh = cos(ph);
      g.fillStyle = sh > 0 ? 'rgba(255,240,210,' + (sh * 0.1).toFixed(3) + ')' : 'rgba(0,0,0,' + (-sh * 0.26).toFixed(3) + ')';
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
      g.lineWidth = 8.4; line(g, 0, -30, 12, -30); g.lineWidth = 6.4; line(g, 12, -30, 12, -3);
      g.lineWidth = 8.4; line(g, -2, -30, -6, -2); g.lineWidth = 6; line(g, -6, -2, -20, -1);
      g.beginPath(); g.ellipse(14.5, -2, 5.2, 2.6, 0, 0, TAU); g.fill();
      g.translate(0, 16);
    } else {
      for (i = 0; i < 2; i++) {                        // tapered thigh + shin, boots & puttees
        s1 = i ? -1 : 1; fx = sw * 13 * s1; lift = mx(0, cw * s1) * 5;
        kx = fx * 0.5 + 2.5 + lift * 0.8; ky = (hip - lift + bob) * 0.5 - 1;
        var fy = -lift + bob;
        g.lineWidth = k === 'woman' ? 4.8 : 8.6; line(g, i ? -1.8 : 1.8, hip, kx, ky);
        g.lineWidth = k === 'woman' ? 4 : 6.4; line(g, kx, ky, fx, fy - 3);
        if (mil) g.fillRect(fx - 3.3, fy - 10, 6.6, 8);
        g.beginPath(); g.ellipse(fx + 2.6, fy - 2, 5.2, 2.6, 0, 0, TAU); g.fill();
      }
    }
    g.beginPath();                                     // torso & coat
    if (k === 'woman') {
      g.moveTo(-8, -78); g.lineTo(8, -78); g.quadraticCurveTo(10, -62, 7, -50);
      g.lineTo(14 + sw * 1.5, -22); g.lineTo(-14 + sw * 1.5, -22); g.lineTo(-7, -50); g.quadraticCurveTo(-10, -64, -8, -78);
    } else {                                           // belted greatcoat with back vent
      var hem = mil ? -26 : (k === 'child' ? -48 : -40), fl = mil ? 4.5 : 1.5, vent = 3.5 * st * abs(s0);
      g.moveTo(-9.5, -80); g.quadraticCurveTo(-2, -84.5, 8.6, -80.5); g.quadraticCurveTo(12.8, -70, 10.6, -58); g.lineTo(9.2, -54);
      g.lineTo(11.5 + fl + sw * 2.2, hem); g.lineTo(2 + sw * 2, hem + 1.2); g.lineTo(-1 + sw * 1.4, hem - vent); g.lineTo(-4 + sw * 2, hem + 1.2);
      g.lineTo(-12.5 - fl + sw * 2.2, hem + 0.5); g.lineTo(-10.6, -54); g.quadraticCurveTo(-14, -68, -9.5, -80);
    }
    g.closePath(); g.fill();
    if (o.pack) {
      rrect(g, -20.5, -77.5, 11, 23.5, 3.5); g.fill(); g.beginPath(); g.ellipse(-14, -80.8, 7.8, 3.7, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(-17.5, -57, 3.6, 2.8, 0, 0, TAU); g.fill(); g.lineWidth = 1.6; line(g, -19, -55, -24.5, -45);
    }
    g.fillRect(-2.6, -86, 5.8, 8);                     // neck, head, jaw, profile nose
    g.beginPath(); g.ellipse(1.8, -88.8, 6.2, 7.3, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(7.2, -91.5); g.lineTo(10, -87.6); g.lineTo(7.4, -86.4); g.lineTo(7.6, -84); g.lineTo(3, -82); g.fill();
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
      g.lineWidth = 7; line(g, 1, sy0, ex, ey); g.lineWidth = 5.8; line(g, ex, ey, hx2, hy2);
      g.beginPath(); g.arc(hx2, hy2, 2.9, 0, TAU); g.fill();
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
  // played back on twos [R3][R6][R12].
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
  function drawSheet(g, sh, ph, x, y, dir, s) {     // anonymous silhouettes only — never caricature [R23]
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
    g.strokeStyle = det; g.fillStyle = det; g.lineWidth = 0.9;
    for (i = 0; i < T.wh; i++) {                                           // road wheels: top-lit rims, turning hubs
      cx = -46 + sp2 * (i + 0.5); wx = -T.tr * 0.46;
      g.globalAlpha = 0.5; g.beginPath(); g.arc(cx, wx, T.wr, PI * 1.05, PI * 1.95); g.stroke();
      g.globalAlpha = 0.16; g.beginPath(); g.arc(cx, wx, T.wr, 0, TAU); g.stroke();
      a = ph * TAU + i; g.globalAlpha = 0.45;
      g.fillRect(cx + cos(a) * T.wr * 0.5 - 0.6, wx + sin(a) * T.wr * 0.5 - 0.6, 1.2, 1.2);
      g.fillRect(cx - cos(a) * T.wr * 0.5 - 0.6, wx - sin(a) * T.wr * 0.5 - 0.6, 1.2, 1.2);
    }
    g.globalAlpha = 0.35;                                                  // track links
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
      g.fillStyle = 'rgba(200,196,184,' + (flo(S.t * 12) % 2 ? 0.1 : 0.18) + ')';
      g.beginPath(); g.ellipse(px, 0, L * 0.014 + 0.5, L * 0.11, 0, 0, TAU); g.fill();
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
        g.save(); g.clip(); g.strokeStyle = det; g.lineWidth = 0.55; g.globalAlpha = 0.2; g.beginPath();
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
        if (o.lm && abs(bx + w / 2 - o.lmx - 80) < o.lmh * 0.34) h = mn(h, o.lmh * 0.1 + r() * 10);   // clear the landmark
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

  /* ============================================ scene infrastructure ==== */
  // Five-tone palette per light (rim/dark/haze/far/mid): poster economy [R18]
  var LIGHT = {
    night:  { rim: '#7d93b8', dark: '#07080b', haze: '#22324a', det: '#8da0bf', far: '#141c2a', mid: '#0b0f16' },
    fire:   { rim: '#ff8c42', dark: '#0b0605', haze: '#6a2412', det: '#ffb070', far: '#3a1510', mid: '#170907' },
    red:    { rim: '#ff8c42', dark: '#0b0605', haze: '#7a2a14', det: '#ffb070', far: '#3d1510', mid: '#1a0a07' },
    dusk:   { rim: '#ffab66', dark: '#0d0808', haze: '#8a3a26', det: '#ffc690', far: '#4a2226', mid: '#1c0f10' },
    dawn:   { rim: '#f3c49a', dark: '#0e0d10', haze: '#94686a', det: '#f5d5b0', far: '#4d4050', mid: '#221c24' },
    day:    { rim: '#efe2c0', dark: '#23201c', haze: '#b3b6ac', det: '#d9ceb2', far: '#8d8e88', mid: '#4a4843' },
    grey:   { rim: '#d9d6cc', dark: '#1f1d1b', haze: '#979791', det: '#c9c5b9', far: '#7d7d78', mid: '#3e3d3a' },
    winter: { rim: '#e8eef4', dark: '#23252a', haze: '#b5b9b8', det: '#dfe5ea', far: '#8e949a', mid: '#44484e' }
  };
  var SKYMODES = ['night', 'day', 'dusk', 'dawn', 'red'];
  function lookFor(mode) { return { night: 'night', day: 'day', dusk: 'dusk', dawn: 'dusk', red: 'fire', grey: 'winter', winter: 'winter' }[mode] || 'night'; }
  function px(v) { v = +v || 0; return v > 1.5 ? v : v * CW; }
  function py(v) { v = +v || 0; return v > 1.5 ? v : v * CH; }
  function arr(v) { return Object.prototype.toString.call(v) === '[object Array]' ? v : []; }
  function MONTHS(i) {
    return (LANG === 'tr' ? ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
      : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])[i] || '';
  }
  function roman(n) {
    var v = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1], s = ['M', 'CM', 'D', 'CD', 'C', 'XC', 'L', 'XL', 'X', 'IX', 'V', 'IV', 'I'], o = '', i;
    for (i = 0; i < v.length; i++) while (n >= v[i]) { o += s[i]; n -= v[i]; }
    return o;
  }
  function up(s) { return LANG === 'tr' ? s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase() : s.toUpperCase(); }

  /* --------------------------------------------- period typography [R10] */
  function spacedW(x, s, spc) { var w = 0, i; for (i = 0; i < s.length; i++) w += x.measureText(s.charAt(i)).width + spc; return w - spc; }
  function spacedText(x, s, cx, y, spc, sx) {
    var w = spacedW(x, s, spc), i, p0 = -w / 2, ch;
    sx = sx || 1; x.save(); x.translate(cx, y); x.scale(sx, 1); x.textAlign = 'left';
    for (i = 0; i < s.length; i++) { ch = s.charAt(i); x.fillText(ch, p0, 0); p0 += x.measureText(ch).width + spc; }
    x.restore(); return w * sx;
  }
  // letterpress: debossed shadow, faint impression highlight, ivory ink with
  // voids and uneven density — condensed engraved-serif caps [R10]
  function pressSprite(S, key, str, font, size, spc, sx, col, maxW, shadow) {
    var hgt = Math.ceil(size * 1.7);
    return sp(S, 'pt' + key, CW, hgt, function (x, w, h) {
      var fs = size, r = RNG(shash(str + key) + 3), i, gx, rr, gg;
      x.font = font.replace('#', fs); x.textBaseline = 'alphabetic';
      while (spacedW(x, str, spc) * sx > maxW && fs > 10) { fs -= 2; x.font = font.replace('#', fs); }
      var by = h * 0.7;
      if (shadow) { x.fillStyle = shadow; spacedText(x, str, w / 2 + 2, by + 2.5, spc, sx); x.fillStyle = 'rgba(255,238,205,0.14)'; spacedText(x, str, w / 2 - 1, by - 1, spc, sx); }
      x.fillStyle = col; spacedText(x, str, w / 2, by, spc, sx);
      x.globalCompositeOperation = 'destination-out';
      for (i = 0; i < w * h / 180; i++) { x.fillStyle = 'rgba(0,0,0,' + (0.2 + r() * 0.55) + ')'; x.fillRect(r() * w, r() * h, 0.6 + r() * 1.5, 0.6 + r() * 1.2); }
      x.globalCompositeOperation = 'source-atop';
      for (i = 0; i < 14; i++) {
        gx = r() * w; rr = 30 + r() * 90; gg = x.createRadialGradient(gx, h / 2, 0, gx, h / 2, rr);
        gg.addColorStop(0, 'rgba(0,0,0,' + (0.08 + r() * 0.2) + ')'); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(gx - rr, 0, rr * 2, h);
      }
    });
  }
  function paintStock(x, w, h, seed, base, edge, fib) {
    var gr = x.createRadialGradient(w * 0.5, h * 0.4, 30, w * 0.5, h * 0.5, w * 0.72), r = RNG(seed), i, a, b, rr, gg;
    gr.addColorStop(0, base); gr.addColorStop(1, edge); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    for (i = 0; i < 70; i++) {
      a = r() * w; b = r() * h; rr = 20 + r() * 120; gg = x.createRadialGradient(a, b, 0, a, b, rr);
      gg.addColorStop(0, r() < 0.5 ? 'rgba(0,0,0,' + (0.03 + r() * 0.07) + ')' : 'rgba(255,240,210,' + (0.02 + r() * 0.04) + ')'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gg; x.fillRect(a - rr, b - rr, rr * 2, rr * 2);
    }
    x.lineWidth = 0.6;
    for (i = 0; i < 700; i++) {
      a = r() * w; b = r() * h; x.strokeStyle = r() < 0.6 ? 'rgba(' + fib + ',' + (0.04 + r() * 0.07) + ')' : 'rgba(0,0,0,' + (0.04 + r() * 0.06) + ')';
      x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + (r() - 0.5) * 10, b + (r() - 0.5) * 10, a + (r() - 0.5) * 18, b + (r() - 0.5) * 18); x.stroke();
    }
  }
  function ornamentRule(g, cx, y, half, col, k) {
    var w = half * k; if (w < 1) return;
    g.fillStyle = col; g.fillRect(cx - w, y - 0.8, w - 9, 1.6); g.fillRect(cx + 9, y - 0.8, w - 9, 1.6);
    g.beginPath(); g.moveTo(cx, y - 5); g.lineTo(cx + 5, y); g.lineTo(cx, y + 5); g.lineTo(cx - 5, y); g.closePath(); g.fill();
    g.fillRect(cx - w - 3, y - 2, 2, 4); g.fillRect(cx + w + 1, y - 2, 2, 4);
  }

  /* ================================================ SCENE: title ======== */
  function scTitle(g, S) {
    var p = S.p, fin = S.fin || !!p.end, ivory = '#ebdfc2', brass = '#c3a15c', crimson = '#a3322a';
    var endTxt = (p.end && typeof p.end === 'object') || typeof p.end === 'string' ? L(p.end) : (LANG === 'tr' ? '— SON —' : '— FIN —');
    var main = fin ? endTxt : L(p.t), subT = fin ? (S.filmTitle || L(p.subT)) : L(p.subT);
    var smallTxt = (p.small && (typeof p.small === 'object' || typeof p.small === 'string')) ? L(p.small) : '';
    var shrink = (p.small && !smallTxt) ? 0.72 : 1;
    if (!main) main = S.filmTitle || '';
    S.look = 'title';
    var card = sp(S, 'card', CW, CH, function (x) {
      paintStock(x, CW, CH, S.seed + 1, '#2c241a', '#0c0906', '255,236,200');
      var gg = x.createRadialGradient(CW / 2, CH * 0.36, 10, CW / 2, CH * 0.4, CW * 0.5);
      gg.addColorStop(0, 'rgba(255,226,170,0.10)'); gg.addColorStop(1, 'rgba(255,226,170,0)'); x.fillStyle = gg; x.fillRect(0, 0, CW, CH);
      x.strokeStyle = 'rgba(203,178,122,0.75)'; x.lineWidth = 1.6; x.strokeRect(46, 44, CW - 92, CH - 88);
      x.lineWidth = 0.8; x.strokeRect(54, 52, CW - 108, CH - 104);
      x.fillStyle = 'rgba(203,178,122,0.8)';
      var c = [[54, 52], [CW - 54, 52], [54, CH - 52], [CW - 54, CH - 52]], i;
      for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(c[i][0], c[i][1] - 7); x.lineTo(c[i][0] + 7, c[i][1]); x.lineTo(c[i][0], c[i][1] + 7); x.lineTo(c[i][0] - 7, c[i][1]); x.fill(); }
    });
    g.drawImage(card, 0, 0);
    var tc = S.tc, a1 = sstep(0.05, 0.6, tc), a2 = sstep(0.55, 1.3, tc), rk = eio((tc - 0.2) / 0.9);
    var kick = smallTxt;
    if (!kick && !fin && S.idx === 0) kick = LANG === 'tr' ? S.reel + '. MAKARA · İKİNCİ DÜNYA SAVAŞI, AY AY' : 'REEL ' + S.reel + ' · THE SECOND WORLD WAR, MONTH BY MONTH';
    if (fin) kick = LANG === 'tr' ? S.reel + '. MAKARANIN SONU' : 'END OF REEL ' + S.reel;
    if (kick) {
      g.globalAlpha = a1 * 0.9;
      g.drawImage(pressSprite(S, 'k', up(kick), "bold #px 'Courier New', monospace", 13, 4, 1, brass, 740, 'rgba(0,0,0,0.7)'), 0, 126);
      g.globalAlpha = 1;
    }
    ornamentRule(g, CW / 2, 182, 150, crimson, rk);
    var big = pressSprite(S, 'm', up(main), "bold #px Georgia, 'Times New Roman', serif", Math.round((fin ? 84 : 92) * shrink), fin ? 16 : 7, 0.84, ivory, 780, 'rgba(0,0,0,0.85)');
    g.globalAlpha = a1; g.drawImage(big, 0, fin ? 196 : 188); g.globalAlpha = 1;
    if (subT) {
      g.globalAlpha = a2;
      g.drawImage(pressSprite(S, 's', subT, "italic #px Georgia, 'Times New Roman', serif", 31, 1, 1, '#dccb9f', 760, 'rgba(0,0,0,0.75)'), 0, 318);
      g.globalAlpha = 1;
    }
    ornamentRule(g, CW / 2, 398, 110, crimson, rk);
    var yr = /^(19\d\d)/.exec(S.key || '');
    if (yr) { g.globalAlpha = a2 * 0.85; g.drawImage(pressSprite(S, 'y', '— ' + roman(+yr[1]) + ' —', "#px Georgia, serif", 15, 6, 1, brass, 400, 'rgba(0,0,0,0.7)'), 0, 404); g.globalAlpha = 1; }
  }
  scTitle.gentle = 1;

  /* ================================================= SCENE: city ======== */
  var LMH = { eiffel: 300, bigben: 250, kremlin: 235, brandenburg: 150, liberty: 270, galata: 230 };
  var LMFLAG = { eiffel: 'fr', bigben: 'uk', kremlin: 'su', liberty: 'us', galata: 'tr', brandenburg: 'su' };
  function fireworks(g, S, n, hy) {
    var k, i, t = S.t, per = 2.2, id, age, cx, cy, a, rr, col, cols = ['#ffe7b0', '#ffc860', '#f4a09a', '#d6ecc8', '#fff6e8'];
    var o = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
    for (k = 0; k < n; k++) {
      id = flo(t / per + k / n); age = fr(t / per + k / n);
      cx = CW * (0.15 + 0.7 * hash(id * 7 + k, S.seed)); cy = hy * (0.18 + 0.35 * hash(id * 3 + k, S.seed + 1));
      col = cols[(id + k) % cols.length];
      if (age < 0.18) { g.fillStyle = col; g.globalAlpha = 0.8; g.fillRect(cx - 1, cy + (1 - age / 0.18) * (hy - cy), 2, 10); continue; }
      a = (age - 0.18) / 0.82; rr = 20 + a * 70;
      glow(g, col, cx, cy, 60 + a * 30, (1 - a) * 0.5);
      g.fillStyle = col;
      for (i = 0; i < 30; i++) {
        var an = i / 30 * TAU + id, sp4 = 0.8 + 0.3 * hash(i, id), m2;
        for (m2 = 0; m2 < 4; m2++) {
          var rr2 = rr * sp4 * (1 - m2 * 0.09), ex = cx + cos(an) * rr2, ey = cy + sin(an) * rr2 + a * a * (46 - m2 * 6);
          g.globalAlpha = (1 - a) * (0.95 - m2 * 0.22) * (hash(i + m2, flo(t * 12)) > 0.15 ? 1 : 0.3);
          g.fillRect(ex - 1, ey - 1, m2 ? 1.6 : 2.4, m2 ? 1.6 : 2.4);
        }
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = o;
  }
  function backFig(g, x, y, s, hat, armUp, ph) {   // crowd seen from behind
    var waveHat = hat >= 10; hat = hat % 10;
    g.beginPath(); g.moveTo(x - 22 * s, y); g.quadraticCurveTo(x - 23 * s, y - 40 * s, x - 12 * s, y - 46 * s); g.lineTo(x + 12 * s, y - 46 * s);
    g.quadraticCurveTo(x + 23 * s, y - 40 * s, x + 22 * s, y); g.fill();
    g.beginPath(); g.ellipse(x, y - 55 * s, 8.5 * s, 10 * s, 0, 0, TAU); g.fill();
    if (hat === 1) { g.beginPath(); g.ellipse(x, y - 61 * s, 14 * s, 3 * s, 0, 0, TAU); g.fill(); g.fillRect(x - 8 * s, y - 70 * s, 16 * s, 9 * s); }
    else if (hat === 2) { g.beginPath(); g.ellipse(x, y - 56 * s, 10.5 * s, 12 * s, 0, 0, TAU); g.fill(); }
    else if (hat === 3) { g.beginPath(); g.ellipse(x, y - 60 * s, 10 * s, 7 * s, 0, PI, TAU); g.fill(); g.fillRect(x - 10.5 * s, y - 61 * s, 21 * s, 2.5 * s); }
    if (armUp) {                                   // a raised arm; every other one waves a hat
      var sw = sin(ph * TAU) * 0.3, hx = x + (19 + sw * 18) * s, hy = y - 80 * s;
      g.lineWidth = 4.2 * s; g.lineCap = 'round';
      line(g, x + 13 * s, y - 42 * s, x + (17 + sw * 8) * s, y - 62 * s); line(g, x + (17 + sw * 8) * s, y - 62 * s, hx, hy);
      g.beginPath(); g.arc(hx, hy, 3 * s, 0, TAU); g.fill();
      if (waveHat && hat !== 1) { g.save(); g.translate(hx, hy - 4 * s); g.rotate(sw); g.beginPath(); g.ellipse(0, 0, 8 * s, 2 * s, 0, 0, TAU); g.fill(); g.fillRect(-4.5 * s, -6 * s, 9 * s, 6 * s); g.restore(); }
    }
  }
  function crowdRow(g, S, y, n, s, dark, rim, festive, seed) {
    var i, x, h, up2, ph;
    for (i = 0; i < n; i++) {
      x = (i + 0.5) * (CW + 120) / n - 60 + (hash(i, seed) - 0.5) * 30 + S.par * 40;
      h = s * (0.85 + hash(i, seed + 1) * 0.3); up2 = festive && hash(i, seed + 2) < 0.45; ph = S.t * (0.9 + hash(i, seed + 3)) + i;
      var yy = y + (festive ? abs(sin(ph * 2.2)) * -3 : 0);
      var hc = ((hash(i, seed + 4) * 4) | 0) + (hash(i, seed + 5) < 0.45 ? 10 : 0);
      g.fillStyle = g.strokeStyle = rim; g.save(); g.translate(-1.4, -1.2); backFig(g, x, yy, h, hc, up2, ph); g.restore();
      g.fillStyle = g.strokeStyle = dark; backFig(g, x, yy, h, hc, up2, ph);
    }
  }
  function bunting(g, S, y0, n, seed) {
    var k, i, x0, x1, sag, t = S.t, cols = ['#8e2a22', '#e3dccb', '#2a3a62'];
    for (k = 0; k < n; k++) {
      x0 = -40 + k * (CW + 80) / n; x1 = x0 + (CW + 80) / n; sag = 26 + hash(k, seed) * 20;
      g.strokeStyle = 'rgba(20,16,12,0.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0); g.stroke();
      for (i = 1; i < 12; i++) {
        var u = i / 12, bx = lerp(x0, x1, u), by = y0 + 4 * sag * u * (1 - u) + 0.5, sw = sin(t * 5 + i + k) * 2;
        g.fillStyle = cols[(i + k) % 3]; g.beginPath(); g.moveTo(bx - 5, by); g.lineTo(bx + 5, by); g.lineTo(bx + sw, by + 13); g.fill();
      }
    }
  }
  function scCity(g, S) {
    var p = S.p, mode = pick(p.skyMode, SKYMODES, 'night'), burn = bool(p.burn), snowOn = bool(p.snow), rainOn = bool(p.rain);
    var lm = pick(p.landmark, ['eiffel', 'bigben', 'kremlin', 'brandenburg', 'liberty', 'galata'], null);
    var nSL = int(p.searchlights, 0, 0, 3), nPl = int(p.planes, 0, 0, 24), lights = int(p.lights, (mode === 'day' || burn) ? 0 : 1, 0, 2);
    var crowd = bool(p.crowd), fw = bool(p.fireworks), bombs = bool(p.bombs), moonOn = bool(p.moon, mode === 'night' && !burn && !rainOn);
    var Lg = LIGHT[burn && mode !== 'day' ? 'fire' : mode] || LIGHT.night, hy = CH * 0.7, i, x, y;
    var festive = fw || !!p.flags || (lights >= 2);
    S.look = burn ? 'fire' : lookFor(mode);
    if (snowOn && !burn && mode === 'day') S.look = 'winter';
    g.drawImage(skySprite(S, mode, hy), 0, 0);
    if (burn) { glow(g, '#ff6a24', CW * 0.5, hy + 40, CW * 0.52, 0.34); glow(g, '#ff9a40', CW * 0.3, hy + 24, CW * 0.24, 0.3); glow(g, '#ff9a40', CW * 0.75, hy + 24, CW * 0.2, 0.28); }
    if (moonOn) moon(g, CW * (0.2 + 0.6 * hash(1, S.seed)) + S.par * 4, CH * 0.17, 1);
    if (mode === 'day') sun(g, CW * 0.78, CH * 0.14, 16, '#fff0c8');
    clouds(g, S, { key: 'c' + mode, n: mode === 'day' ? 7 : 5, y0: 40, y1: hy * 0.55, lit: burn ? '#ffa45c' : Lg.rim, body: mixh(SKY[mode][1], SKY[mode][2], 0.5), shade: SKY[mode][0], alpha: mode === 'day' ? 0.9 : 0.75, par: 6, wide: mode !== 'day' });
    if (fw) fireworks(g, S, 4, hy);
    g.drawImage(skyline(S, 'far', { base: hy + 12, hmin: 26, hmax: 78, wmin: 14, wmax: 40, col: Lg.far, win: lights ? 0.05 * lights : 0, ws: 1.3 }), -80 + S.par * 6, 0);
    haze(g, hy - 110, hy + 16, Lg.haze, 0, burn ? 0.5 : 0.38);
    var bs = nSL ? beamSet(S, nSL, hy + 18) : [];
    for (i = 0; i < bs.length; i++) beam(g, bs[i].x, bs[i].y, bs[i].a, 780, 4, 36, 0.2, '#dfe6f2');
    for (i = 0; i < nPl; i++) {
      x = ((i * 173 + S.t * (26 + (i % 3) * 5)) % (CW + 260)) - 130; y = 70 + (i % 4) * 34 + hash(i, S.seed) * 30 + sin(S.t + i) * 2;
      var lit = bs.length && inBeam(bs, x, y);
      drawPlane(g, planeSprite(S, mode === 'day' ? 'fighter' : 'bomber', mode === 'day' ? 46 : 70, Lg.dark, lit ? '#f6f8ff' : Lg.rim, 'side'), x, y, 0, 1, 1, S, 'side', mode !== 'day');
      if (lit) glow(g, '#e8eeff', x, y, 40, 0.5);
    }
    if (burn) for (i = 0; i < 4; i++) smoke(g, S, CW * (0.12 + i * 0.25) + hash(i, S.seed) * 60, hy + 30, 60, 330, 12, S.seed + i * 13, 'lit', 0.3);
    if (bombs) {
      for (i = 0; i < 5; i++) {
        var bage = fr(S.t / 1.6 + i / 5), bx = CW * (0.15 + 0.7 * hash(flo(S.t / 1.6 + i / 5) * 5 + i, S.seed));
        if (bage < 0.55) { g.fillStyle = Lg.dark; g.beginPath(); g.ellipse(bx - 30 + bage * 60, 120 + bage / 0.55 * (hy - 90), 2, 5, -0.3, 0, TAU); g.fill(); }
        else { var ba = (bage - 0.55) / 0.45; flash(g, bx, hy + 32, 50 * (1 - ba) + 10, (1 - ba)); }
      }
    }
    var lmh = lm ? LMH[lm] : 0, lmx = CW * (0.36 + 0.28 * hash(3, S.seed));
    g.drawImage(skyline(S, 'mid' + lm, { base: hy + 44, hmin: 44, hmax: 140, wmin: 26, wmax: 72, col: Lg.mid, rim: Lg.rim, win: [0, 0.12, 0.4][lights], ws: 2.3,
      lm: lm, lmx: lmx, lmh: lmh, det: Lg.det, lit: lights >= 2 }), -80 + S.par * 16, 0);
    if (burn) for (i = 0; i < 5; i++) fire(g, S, CW * (0.08 + i * 0.21) + hash(i + 9, S.seed) * 50 + S.par * 16, hy + 44, 50 + hash(i, S.seed + 5) * 40, 34, S.seed + i * 7, { smoke: false, en: 8 });
    haze(g, hy - 20, CH, Lg.haze, 0, 0.3);
    var near = skyline(S, 'near', { base: CH + 6, hmin: 40, hmax: 120, wmin: 70, wmax: 140, col: Lg.dark, rim: Lg.rim, win: lights ? 0.06 : 0, ws: 4 });
    g.drawImage(near, -80 + S.par * 34, 0);
    if (burn) { fire(g, S, CW * 0.8 + S.par * 34, CH - 60, 90, 60, S.seed + 77, { sh: 260, sn: 10, en: 16 }); embers(g, S, CW / 2, CH, CW, 380, 40, S.seed + 3); }
    if (p.flags) {
      bunting(g, S, 12, 3, S.seed);
      var codes = arr(p.flags).length ? arr(p.flags) : [lm ? LMFLAG[lm] : 'gen', 'gen'];
      for (i = 0; i < 3; i++) {
        var fx0 = CW * (0.2 + i * 0.3) + S.par * 16, fy0 = hy - 30 - i % 2 * 30;
        g.strokeStyle = Lg.dark; g.lineWidth = 2; line(g, fx0, fy0 + 60, fx0, fy0);
        flagCloth(g, flagCode(codes[i % codes.length], 'gen'), fx0, fy0, 46, 30, S, i * 2);
      }
    }
    if (crowd) crowdRow(g, S, CH + 40, 15, 2.2, Lg.dark, Lg.rim, festive, S.seed);
    if (rainOn) rain(g, S, 170, '#b8c4d0', 0.35, 18, 0.22);
    if (snowOn) snow(g, S, 170, 14, 1.2);
  }

  /* ================================================== SCENE: map ======== */
  var SEA_RE = /\b(sea|ocean|channel|gulf|bay|strait|straits|lake|atlantic|pacific|mediterranean|baltic|adriatic|aegean|coral|java|biscay|north sea)\b|deniz|okyanus|kanal|körfez|körfezi|boğaz|göl|manş|atlantik|pasifik|akdeniz|baltık|ege/i;
  function mapInfo(S) {
    return memo(S, 'minfo', function () {
      var p = S.p, land = [], sea = [], i, l, t, lab = arr(p.labels);
      for (i = 0; i < lab.length; i++) {
        l = lab[i]; if (!l) continue;
        t = (l.t && typeof l.t === 'object') ? ((l.t.en || '') + ' ' + (l.t.tr || '')) : String(l.t || '');
        (SEA_RE.test(t) ? sea : land).push([px(l.x), py(l.y)]);
      }
      arr(p.dots).forEach(function (d) { if (d) land.push([px(d[0]), py(d[1])]); });
      arr(p.front).forEach(function (d) { if (d) land.push([px(d[0]), py(d[1])]); });
      arr(p.arrows).forEach(function (a) { if (a) { land.push([px(a[0]), py(a[1])]); land.push([px(a[2]), py(a[3])]); } });
      if (p.stain && typeof p.stain === 'object') land.push([px(p.stain.x), py(p.stain.y)]);
      var cols = 64, rows = 36, F = [], j, x, y, v, k, dx, dy;
      for (j = 0; j <= rows; j++) for (i = 0; i <= cols; i++) {
        x = i / cols * CW; y = j / rows * CH;
        v = (fbm(i / cols * 3.4, j / rows * 1.9, S.seed % 991) - 0.47) * 1.9 + 0.12;
        for (k = 0; k < land.length; k++) { dx = x - land[k][0]; dy = y - land[k][1]; v += 0.85 * Math.exp(-(dx * dx + dy * dy) / 2600); }
        for (k = 0; k < sea.length; k++) { dx = x - sea[k][0]; dy = y - sea[k][1]; v -= 1.6 * Math.exp(-(dx * dx + dy * dy) / 26000); }
        F.push(v);
      }
      return { F: F, cols: cols, rows: rows, land: land, sea: sea };
    });
  }
  function isoSegs(M, Lv) {
    var segs = [], i, j, c = M.cols, r = M.rows, F = M.F, a, b, cc, d, idx, sx = CW / c, sy = CH / r, x0, y0, x1, y1, T, R, B, Lf;
    function ip(xa, ya, va, xb, yb, vb) { var k = (Lv - va) / ((vb - va) || 1e-6); return [xa + (xb - xa) * k, ya + (yb - ya) * k]; }
    for (j = 0; j < r; j++) for (i = 0; i < c; i++) {
      a = F[j * (c + 1) + i]; b = F[j * (c + 1) + i + 1]; cc = F[(j + 1) * (c + 1) + i + 1]; d = F[(j + 1) * (c + 1) + i];
      idx = (a > Lv ? 8 : 0) | (b > Lv ? 4 : 0) | (cc > Lv ? 2 : 0) | (d > Lv ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      x0 = i * sx; y0 = j * sy; x1 = x0 + sx; y1 = y0 + sy;
      T = ip(x0, y0, a, x1, y0, b); R = ip(x1, y0, b, x1, y1, cc); B = ip(x0, y1, d, x1, y1, cc); Lf = ip(x0, y0, a, x0, y1, d);
      switch (idx) {
        case 1: case 14: segs.push(Lf, B); break;   case 2: case 13: segs.push(B, R); break;
        case 3: case 12: segs.push(Lf, R); break;   case 4: case 11: segs.push(T, R); break;
        case 5: segs.push(Lf, T, B, R); break;       case 6: case 9: segs.push(T, B); break;
        case 7: case 8: segs.push(Lf, T); break;     case 10: segs.push(Lf, B, T, R); break;
      }
    }
    return segs;
  }
  function maskSprite(S, M, key, fn) {
    return sp(S, key, M.cols + 1, M.rows + 1, function (x, w, h) {
      var id = x.createImageData(w, h), dd = id.data, i, v;
      for (i = 0; i < w * h; i++) { v = M.F[i]; fn(dd, i * 4, v); }
      x.putImageData(id, 0, 0);
    });
  }
  function compassRose(x, cx, cy, R, ink, paper) {
    var i, a, l;
    x.strokeStyle = ink; x.lineWidth = 1.2; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();
    x.lineWidth = 0.6; x.beginPath(); x.arc(cx, cy, R - 4, 0, TAU); x.stroke();
    for (i = 0; i < 32; i++) { a = i / 32 * TAU; l = i % 4 ? 3 : 6; line(x, cx + cos(a) * (R - 4), cy + sin(a) * (R - 4), cx + cos(a) * (R - 4 - l), cy + sin(a) * (R - 4 - l)); }
    for (i = 0; i < 8; i++) {
      a = -PI / 2 + i * PI / 4; l = i % 2 ? R * 0.62 : R * 1.22;
      var w = i % 2 ? 4.5 : 7, ex = cx + cos(a) * l, ey = cy + sin(a) * l, nx = -sin(a) * w, ny = cos(a) * w;
      x.fillStyle = ink; x.beginPath(); x.moveTo(cx, cy); x.lineTo(ex, ey); x.lineTo(cx + nx, cy + ny); x.fill();
      x.fillStyle = paper; x.beginPath(); x.moveTo(cx, cy); x.lineTo(ex, ey); x.lineTo(cx - nx, cy - ny); x.fill();
      x.strokeStyle = ink; x.lineWidth = 0.6; x.beginPath(); x.moveTo(cx + nx, cy + ny); x.lineTo(ex, ey); x.lineTo(cx - nx, cy - ny); x.stroke();
    }
    x.fillStyle = ink; x.font = "bold 15px Georgia, serif"; x.textAlign = 'center'; x.fillText('N', cx, cy - R * 1.22 - 6);
  }
  function brushArrow(g, x0, y0, x1, y1, u, w0, seed, bend) {
    var dx = x1 - x0, dy = y1 - y0, Ln = sqrt(dx * dx + dy * dy) || 1, nx = -dy / Ln, ny = dx / Ln;
    var cx = (x0 + x1) / 2 + nx * Ln * bend, cy = (y0 + y1) / 2 + ny * Ln * bend, n = 26, i, t, qx, qy, tx, ty, tl, w, lft = [], rgt = [];
    var hl = mn(26, Ln * 0.3) * mn(1, u * 3), stop = mx(0.001, u - hl / Ln * 0.8);
    for (i = 0; i <= n; i++) {
      t = stop * i / n;
      qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1; qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      tx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx); ty = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy); tl = sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl;
      w = w0 * (1 - 0.5 * t) * (0.82 + 0.36 * vn(i * 0.6, seed)) * (i === 0 ? 0.7 : 1);
      lft.push([qx - ty * w, qy + tx * w]); rgt.push([qx + ty * w, qy - tx * w]);
    }
    g.beginPath(); g.moveTo(lft[0][0], lft[0][1]);
    for (i = 1; i <= n; i++) g.lineTo(lft[i][0], lft[i][1]);
    for (i = n; i >= 0; i--) g.lineTo(rgt[i][0], rgt[i][1]);
    g.closePath(); g.fill();
    // arrowhead at the growing tip
    t = u; qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1; qy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    tx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx); ty = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy); tl = sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl;
    var hw = w0 * 1.9 * mn(1, u * 3), bx = qx - tx * hl, by = qy - ty * hl;
    g.beginPath(); g.moveTo(qx, qy); g.lineTo(bx - ty * hw, by + tx * hw); g.quadraticCurveTo(bx + tx * hl * 0.25, by + ty * hl * 0.25, bx + ty * hw, by - tx * hw); g.closePath(); g.fill();
  }
  function scMap(g, S) {
    var p = S.p, M = mapInfo(S), i, fq = S.fq, t = S.t, boil = flo(t * 12) % 3, ink = '#2b2117';
    S.look = 'sepia';
    var base = sp(S, 'parch', CW, CH, function (x) {
      paintStock(x, CW, CH, S.seed + 9, '#e4d3ac', '#b0925e', '120,90,50');
      var sea = maskSprite(S, M, 'seam', function (dd, o, v) { dd[o] = 92; dd[o + 1] = 110; dd[o + 2] = 108; dd[o + 3] = 255 * sstep(0.06, -0.14, v) * 0.42; });
      x.imageSmoothingEnabled = true; x.drawImage(sea, 0, 0, M.cols + 1, M.rows + 1, -CW / M.cols / 2, -CH / M.rows / 2, CW + CW / M.cols, CH + CH / M.rows);
      var lv = [-0.07, -0.15, -0.25], k, sg;                            // water-lining
      for (k = 0; k < lv.length; k++) {
        sg = isoSegs(M, lv[k]); x.strokeStyle = 'rgba(50,72,82,' + (0.6 - k * 0.14) + ')'; x.lineWidth = 0.85; x.beginPath();
        for (i = 0; i < sg.length; i += 2) { x.moveTo(sg[i][0], sg[i][1]); x.lineTo(sg[i + 1][0], sg[i + 1][1]); }
        x.stroke();
      }
      x.strokeStyle = 'rgba(70,50,28,0.32)'; x.lineWidth = 0.7;          // relief hachures (sparse ridges)
      for (i = 0; i < M.F.length; i++) {
        var gx = (i % (M.cols + 1)) / M.cols * CW, gy = ((i / (M.cols + 1)) | 0) / M.rows * CH, hh;
        if (M.F[i] > 1.2 && hash(i, S.seed) < 0.3) for (hh = -1; hh <= 1; hh++) { x.beginPath(); x.moveTo(gx + hh * 5 - 4, gy + 3 - abs(hh)); x.lineTo(gx + hh * 5, gy - 3 - abs(hh)); x.lineTo(gx + hh * 5 + 4, gy + 3 - abs(hh)); x.stroke(); }
      }
      x.strokeStyle = 'rgba(60,40,20,0.13)'; x.lineWidth = 0.7; x.setLineDash && x.setLineDash([4, 5]);    // graticule
      for (i = 1; i < 10; i++) line(x, i * CW / 10, 26, i * CW / 10, CH - 26);
      for (i = 1; i < 6; i++) line(x, 26, i * CH / 6, CW - 26, i * CH / 6);
      x.setLineDash && x.setLineDash([]);
      var fold = [[CW / 2, 0, CW / 2, CH], [0, CH / 2, CW, CH / 2]], f;       // fold creases
      for (f = 0; f < 2; f++) {
        var gv = f ? x.createLinearGradient(0, CH / 2 - 60, 0, CH / 2) : x.createLinearGradient(CW / 2 - 90, 0, CW / 2, 0);
        gv.addColorStop(0, 'rgba(60,40,20,0)'); gv.addColorStop(1, 'rgba(60,40,20,0.09)'); x.fillStyle = gv;
        if (f) x.fillRect(0, CH / 2 - 60, CW, 60); else x.fillRect(CW / 2 - 90, 0, 90, CH);
        x.strokeStyle = 'rgba(70,48,24,0.32)'; x.lineWidth = 1; line(x, fold[f][0], fold[f][1], fold[f][2], fold[f][3]);
        x.strokeStyle = 'rgba(255,248,226,0.4)'; line(x, fold[f][0] + (f ? 0 : 1.2), fold[f][1] + (f ? 1.2 : 0), fold[f][2] + (f ? 0 : 1.2), fold[f][3] + (f ? 1.2 : 0));
      }
      var r = RNG(S.seed + 55), sx0 = CW * (0.15 + r() * 0.7), sy0 = CH * (0.2 + r() * 0.6);   // tea ring
      x.strokeStyle = 'rgba(120,78,36,0.13)'; x.lineWidth = 3; x.beginPath(); x.arc(sx0, sy0, 34, 0.3, 5.9); x.stroke();
      x.strokeStyle = ink; x.lineWidth = 1.8; x.strokeRect(18, 18, CW - 36, CH - 36); x.lineWidth = 0.7; x.strokeRect(25, 25, CW - 50, CH - 50);
      x.fillStyle = ink; for (i = 0; i * 24 < CW - 50; i += 2) { x.fillRect(25 + i * 24, 20, 24, 3.5); x.fillRect(25 + i * 24, CH - 23.5, 24, 3.5); }
      for (i = 0; i * 24 < CH - 50; i += 2) { x.fillRect(20, 25 + i * 24, 3.5, 24); x.fillRect(CW - 23.5, 25 + i * 24, 3.5, 24); }
      if (bool(p.compass, true)) {
        var cand = [[0.9, 0.8], [0.1, 0.8], [0.9, 0.2], [0.1, 0.22]], best = 0, bd = -1, c, dmin, k2;
        var force = { br: 0, bl: 1, tr: 2, tl: 3 }[p.compass];
        for (c = 0; c < 4; c++) {
          dmin = 1e9; for (k2 = 0; k2 < M.land.concat(M.sea).length; k2++) { var q = M.land.concat(M.sea)[k2]; dmin = mn(dmin, abs(q[0] - cand[c][0] * CW) + abs(q[1] - cand[c][1] * CH)); }
          if (dmin > bd) { bd = dmin; best = c; }
        }
        if (force !== undefined) best = force;
        compassRose(x, cand[best][0] * CW, cand[best][1] * CH, 30, ink, '#efe3c4');
      }
      x.save(); x.translate(CW - 170, 70); x.rotate(-0.08); x.strokeStyle = x.fillStyle = 'rgba(142,27,27,0.5)';
      x.lineWidth = 2; x.strokeRect(-92, -20, 184, 36); x.lineWidth = 0.8; x.strokeRect(-88, -16, 176, 28);
      x.font = "bold 13px 'Courier New', monospace"; spacedText(x, LANG === 'tr' ? 'HAREKÂT HARİTASI · ' + S.reel : 'OPERATIONS MAP · ' + S.reel, 0, 3, 2.2, 1);
      x.restore();
    });
    g.drawImage(base, 0, 0);
    var st = p.stain;                                                  // conquest: spreading ink [R7]
    if (st && typeof st === 'object') {
      var R0 = num(st.r, 0.18, 0, 3); R0 = R0 > 1.5 ? R0 : R0 * CW;
      var grow = eio((fq - 0.06) / 0.78), R = R0 * grow, cx = px(st.x), cy = py(st.y);
      if (R > 2) {
        var inkc = sp(S, 'stain', CW, CH, function () {}), sx = inkc.getContext('2d');
        sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, CW, CH);
        var sd = S.seed % 997, an, rr, tx, ty;
        function edge(a2) { return R * (0.78 + 0.3 * vn2(cos(a2) * 1.3 + 9, sin(a2) * 1.3 + 9, sd) + 0.1 * vn2(cos(a2) * 4.2 + 3, sin(a2) * 4.2 + 3, sd + 1) + 0.05 * vn2(cos(a2) * 11 + 5, sin(a2) * 11 + 5, sd + 2)); }
        sx.lineCap = 'round';
        for (i = 0; i < 7; i++) {                        // ink bleeding along paper fibres
          an = hash(i, sd + 7) * TAU; rr = edge(an); var tl = R * (0.05 + hash(i, sd + 8) * 0.09) * grow;
          tx = cx + cos(an) * rr; ty = cy + sin(an) * rr;
          sx.strokeStyle = 'rgba(24,17,12,0.55)'; sx.lineWidth = 0.8 + hash(i, sd + 9) * 1.4;
          sx.beginPath(); sx.moveTo(cx + cos(an) * rr * 0.9, cy + sin(an) * rr * 0.9);
          sx.quadraticCurveTo(tx + cos(an + 0.4) * tl * 0.5, ty + sin(an + 0.4) * tl * 0.5, tx + cos(an + 0.15) * tl, ty + sin(an + 0.15) * tl); sx.stroke();
        }
        sx.beginPath();
        for (i = 0; i <= 90; i++) { an = i / 90 * TAU; rr = edge(an); if (i) sx.lineTo(cx + cos(an) * rr, cy + sin(an) * rr); else sx.moveTo(cx + cos(an) * rr, cy + sin(an) * rr); }
        sx.closePath(); sx.lineWidth = 14; sx.strokeStyle = 'rgba(70,46,26,0.08)'; sx.stroke();
        sx.lineWidth = 6; sx.strokeStyle = 'rgba(60,40,24,0.2)'; sx.stroke();
        sx.fillStyle = 'rgba(26,18,12,0.86)'; sx.fill(); sx.lineWidth = 3; sx.strokeStyle = 'rgba(8,5,3,0.6)'; sx.stroke();
        sx.globalCompositeOperation = 'source-atop';
        for (i = 0; i < 9; i++) { var mx1 = cx + (hash(i, sd + 20) - 0.5) * R * 1.2, my1 = cy + (hash(i, sd + 21) - 0.5) * R * 1.2, mr = R * (0.15 + hash(i, sd + 22) * 0.3), mg = sx.createRadialGradient(mx1, my1, 0, mx1, my1, mr);
          mg.addColorStop(0, 'rgba(90,64,40,0.22)'); mg.addColorStop(1, 'rgba(90,64,40,0)'); sx.fillStyle = mg; sx.fillRect(mx1 - mr, my1 - mr, mr * 2, mr * 2); }
        sx.globalCompositeOperation = 'destination-in';
        var landm = maskSprite(S, M, 'landm', function (dd, o, v) { dd[o] = dd[o + 1] = dd[o + 2] = 0; dd[o + 3] = 255 * sstep(-0.04, 0.05, v); });
        sx.imageSmoothingEnabled = true; sx.drawImage(landm, 0, 0, M.cols + 1, M.rows + 1, -CW / M.cols / 2, -CH / M.rows / 2, CW + CW / M.cols, CH + CH / M.rows);
        sx.globalCompositeOperation = 'source-over';
        g.drawImage(inkc, 0, 0);
      }
    }
    var cs = memo(S, 'coast', function () { return isoSegs(M, 0); });            // wobbling ink coast
    g.strokeStyle = ink; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath();
    for (i = 0; i < cs.length; i += 2) {
      var a0 = cs[i], a1 = cs[i + 1], w0 = (hash(flo(a0[0] * 0.3) + flo(a0[1] * 0.3) * 131, boil) - 0.5) * 1.3, w1 = (hash(flo(a1[0] * 0.3) + flo(a1[1] * 0.3) * 131, boil) - 0.5) * 1.3;
      g.moveTo(a0[0] + w0, a0[1] - w0); g.lineTo(a1[0] + w1, a1[1] - w1);
    }
    g.stroke();
    var fr0 = arr(p.front);                                                     // front line with teeth
    if (fr0.length > 1) {
      var sh = num(p.frontShift, 0, -2000, 2000); sh = abs(sh) < 1.5 ? sh * CW : sh; sh *= eio((fq - 0.1) / 0.75);
      var pts = []; for (i = 0; i < fr0.length; i++) if (fr0[i]) pts.push([px(fr0[i][0]) + sh, py(fr0[i][1])]);
      if (pts.length > 1) {
        g.strokeStyle = 'rgba(142,27,27,0.22)'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
        for (i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
        g.strokeStyle = '#3a1210'; g.lineWidth = 2.6; g.stroke();
        g.fillStyle = '#3a1210';
        for (i = 1; i < pts.length; i++) {
          var ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1], sl = sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) || 1, ux = (bx - ax) / sl, uy = (by - ay) / sl, d;
          for (d = 8; d < sl - 4; d += 16) { var qx = ax + ux * d, qy = ay + uy * d; g.beginPath(); g.moveTo(qx - ux * 4, qy - uy * 4); g.lineTo(qx + uy * 7, qy - ux * 7); g.lineTo(qx + ux * 4, qy + uy * 4); g.fill(); }
        }
      }
    }
    var ar = arr(p.arrows), na = ar.length;                                      // brush arrows, staggered flow [R17]
    for (i = 0; i < na; i++) {
      var A = ar[i]; if (!A || A.length < 4) continue;
      var s0 = 0.06 + (na > 1 ? i * 0.46 / (na - 1) : 0), u = eio((fq - s0) / 0.36);
      if (u <= 0.01) continue;
      g.fillStyle = 'rgba(126,23,18,0.9)';
      brushArrow(g, px(A[0]), py(A[1]), px(A[2]), py(A[3]), u, 6.5, S.seed + i * 17, (i % 2 ? -0.1 : 0.1));
    }
    var dots = arr(p.dots), ph = fr(t / 1.6);                                     // briefing markers
    for (i = 0; i < dots.length; i++) {
      if (!dots[i]) continue; var ddx = px(dots[i][0]), ddy = py(dots[i][1]);
      g.fillStyle = ink; g.beginPath(); g.arc(ddx, ddy, 4.2, 0, TAU); g.fill();
      g.strokeStyle = ink; g.lineWidth = 1.2; g.beginPath(); g.arc(ddx, ddy, 8, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(142,27,27,' + (0.7 * (1 - ph)) + ')'; g.lineWidth = 1.6; g.beginPath(); g.arc(ddx, ddy, 8 + ph * 18, 0, TAU); g.stroke();
    }
    var lab = arr(p.labels);                                                     // letterpress place names
    for (i = 0; i < lab.length; i++) {
      var lb = lab[i]; if (!lb) continue;
      var txt = L(lb.t); if (!txt) continue;
      var sc = typeof lb.s === 'number' ? clamp(lb.s, 0.5, 3) : ({ big: 1.5, small: 0.78, title: 1.9 }[lb.s] || 1);
      var seaL = SEA_RE.test((lb.t && lb.t.en) || txt) || lb.s === 'sea', caps = txt === up(txt);
      var la = sstep(0.03 + i * 0.05, 0.1 + i * 0.05, fq);
      if (la <= 0) continue;
      g.globalAlpha = la;
      g.font = (seaL ? 'italic ' : 'bold ') + Math.round(15 * sc) + "px Georgia, 'Times New Roman', serif"; g.textBaseline = 'middle';
      var spc = caps ? 2.6 * sc : 0.8 * sc, lx = clamp(px(lb.x), 60, CW - 60), ly = clamp(py(lb.y), 36, CH - 30);
      g.fillStyle = 'rgba(255,248,228,0.55)'; spacedText(g, txt, lx + 0.8, ly + 1, spc, 0.94);
      g.fillStyle = seaL ? '#33505a' : ink; spacedText(g, txt, lx, ly, spc, 0.94);
      g.globalAlpha = 1;
    }
    g.textBaseline = 'alphabetic';
  }
  scMap.gentle = 1;
  scMap.focus = function (p) {
    var sx = 0, sy = 0, n = 0, i, a = arr(p.arrows), l = arr(p.labels);
    for (i = 0; i < a.length; i++) if (a[i] && a[i].length > 3) { sx += px(a[i][2]); sy += py(a[i][3]); n++; }
    for (i = 0; i < l.length; i++) if (l[i]) { sx += px(l[i].x) * 0.5; sy += py(l[i].y) * 0.5; n += 0.5; }
    return n ? [sx / n / CW, sy / n / CH] : null;
  };

  /* ================================================== SCENE: conf ======= */
  function wisp(g, S, x, y, h, seed, col) {        // cigarette smoke curl
    var i, t = S.t, k; g.strokeStyle = col || 'rgba(210,200,185,0.16)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y);
    for (i = 1; i <= 14; i++) { k = i / 14; g.lineTo(x + sin(k * 6 + t * 1.4 + seed) * 7 * k + k * 10, y - k * h); }
    g.stroke();
  }
  function scConf(g, S) {
    var p = S.p, n = int(p.n, 6, 1, 14), sign = bool(p.sign), tense = p.mood === 'tense', i, x, t = S.t;
    var Lg = tense ? { rim: '#e0b070', dark: '#0a0806' } : { rim: '#f2d9a6', dark: '#100c09' };
    S.look = tense ? 'night' : 'lamp';
    var room = sp(S, 'room' + (tense ? 't' : 'f') + (p.banners ? 'b' : ''), CW, CH, function (x2) {
      x2.fillStyle = tense ? '#15100c' : '#2b2117'; x2.fillRect(0, 0, CW, CH);
      var k, l;
      for (k = 0; k < 10; k++) {
        l = k * 104 - 30; x2.fillStyle = 'rgba(255,220,170,0.035)'; x2.fillRect(l + 8, 40, 88, 260);
        x2.strokeStyle = 'rgba(0,0,0,0.4)'; x2.lineWidth = 2; x2.strokeRect(l + 8, 40, 88, 260);
        x2.strokeStyle = 'rgba(255,220,170,0.07)'; x2.lineWidth = 1; line(x2, l + 9, 41, l + 95, 41);
      }
      for (k = 0; k < 3; k++) {                           // tall windows
        l = 150 + k * 290; var wg = x2.createLinearGradient(0, 50, 0, 300);
        wg.addColorStop(0, tense ? '#1d2940' : '#d9d2bc'); wg.addColorStop(1, tense ? '#0b1220' : '#a9a390');
        x2.fillStyle = wg; x2.fillRect(l, 50, 90, 240); x2.beginPath(); x2.arc(l + 45, 50, 45, PI, 0); x2.fill();
        x2.fillStyle = '#0d0a08'; x2.fillRect(l + 43, 10, 4, 280); x2.fillRect(l, 150, 90, 4); x2.fillRect(l, 220, 90, 4);
        x2.fillStyle = tense ? '#3a1414' : '#4a2a1c'; x2.fillRect(l - 26, 0, 30, 310); x2.fillRect(l + 86, 0, 30, 310);
      }
      if (p.banners) for (k = 0; k < 2; k++) {             // abstract dark hanging banners — no emblem [R23]
        l = 318 + k * 290; var bg = x2.createLinearGradient(l, 0, l + 50, 0);
        bg.addColorStop(0, '#1a0b0b'); bg.addColorStop(0.5, '#3a1512'); bg.addColorStop(1, '#140808');
        x2.fillStyle = bg; x2.fillRect(l, 14, 50, 290); poly(x2, [[l, 304], [l + 25, 318], [l + 50, 304]]); x2.fill();
      }
      var fg = x2.createLinearGradient(0, 300, 0, CH); fg.addColorStop(0, '#1c140d'); fg.addColorStop(1, '#070504');
      x2.fillStyle = fg; x2.fillRect(0, 300, CW, CH - 300);
      x2.strokeStyle = 'rgba(255,220,170,0.05)'; for (k = -12; k < 13; k++) line(x2, CW / 2 + k * 30, 300, CW / 2 + k * 120, CH);
    });
    g.drawImage(room, 0, 0);
    if (!tense) { for (i = 0; i < 3; i++) beam(g, 195 + i * 290, 120, 1.12, 420, 30, 80, 0.07, '#ffe6b8'); }
    if (tense) { glow(g, '#ffc36a', CW / 2, 70, 60, 0.9); beam(g, CW / 2, 80, PI / 2, 300, 20, 200, 0.12, '#ffd08a');
      g.fillStyle = '#10140e'; g.beginPath(); g.moveTo(CW / 2 - 40, 84); g.lineTo(CW / 2 + 40, 84); g.lineTo(CW / 2 + 16, 64); g.lineTo(CW / 2 - 16, 64); g.fill(); line(g, CW / 2, 64, CW / 2, 0); }
    else { glow(g, '#ffe0a0', CW / 2, 40, 110, 0.55); for (i = 0; i < 9; i++) glow(g, '#fff0c8', CW / 2 - 60 + i * 15, 44 + (i % 2) * 10, 6, 0.9); }
    if (p.flags) {
      var codes = arr(p.flags), nf = mx(2, codes.length);
      for (i = 0; i < nf; i++) {
        x = i < nf / 2 ? 70 + i * 50 : CW - 70 - (nf - 1 - i) * 50;
        g.strokeStyle = '#0b0806'; g.lineWidth = 3; line(g, x, 360, x, 190);
        flagCloth(g, flagCode(codes[i], 'gen'), x + 1, 196, x < CW / 2 ? 44 : -44, 34, S, i * 1.7, 0.5);
      }
    }
    for (i = 0; i < n; i++) {                                 // delegates behind the table
      x = CW / 2 + (i - (n - 1) / 2) * mn(118, 640 / mx(1, n - 1 || 1)) ;
      var yy = 366 + sin(t * 1.2 + i * 1.7) * 0.8, lean = (sign && i === ((n - 1) / 2 | 0)) ? 14 : 0, ds = 1.3 + hash(i, S.seed) * 0.3, hx0 = (hash(i, S.seed + 1) - 0.5) * 3;
      g.fillStyle = g.strokeStyle = Lg.rim; backFig(g, x - 1.5, yy - 1.5 + lean, ds, 0, false, 0);
      g.fillStyle = g.strokeStyle = Lg.dark; backFig(g, x, yy + lean, ds, 0, false, 0);
      g.fillStyle = tense ? 'rgba(210,196,170,0.45)' : 'rgba(236,226,204,0.6)';
      poly(g, [[x - 5 * ds, yy + lean - 46 * ds], [x + 5 * ds, yy + lean - 46 * ds], [x + hx0, yy + lean - 37 * ds]]); g.fill();
      g.strokeStyle = Lg.dark; g.lineWidth = 2.4 * ds; line(g, x + hx0 * 0.3, yy + lean - 44 * ds, x + hx0 * 0.5, yy + lean - 30 * ds);
      if (hash(i, S.seed + 2) > 0.6) { g.strokeStyle = 'rgba(255,236,200,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.arc(x - 3.2 * ds, yy + lean - 56 * ds, 2.4 * ds, 0, TAU); g.arc(x + 3.2 * ds, yy + lean - 56 * ds, 2.4 * ds, 0, TAU); g.stroke(); }
      if (i % 3 === 0) wisp(g, S, x + 22, yy - 70, 90, i);
    }
    var tg = g.createLinearGradient(0, 350, 0, 420);                 // green-baize table
    tg.addColorStop(0, tense ? '#1c2418' : '#2a3a24'); tg.addColorStop(1, '#0a0d08');
    g.fillStyle = tg; poly(g, [[120, 352], [840, 352], [890, 394], [70, 394]]); g.fill();
    g.fillStyle = '#0c0a07'; g.fillRect(70, 394, 820, 34);
    for (i = 0; i < n; i++) {
      x = CW / 2 + (i - (n - 1) / 2) * mn(118, 640 / mx(1, n - 1 || 1));
      if (!(sign && i === ((n - 1) / 2 | 0))) { g.fillStyle = 'rgba(236,226,200,0.75)'; poly(g, [[x - 20, 368], [x + 18, 368], [x + 22, 382], [x - 24, 382]]); g.fill(); }
      glow(g, '#fff4d8', x + 30, 360, 5, 0.6);
    }
    for (i = 0; i < 4; i++) {                                         // foreground backs (multiplane)
      x = 110 + i * 250 + S.par * 30;
      g.fillStyle = '#050403'; rrect(g, x - 60, 440, 120, 140, 30); g.fill();
      g.fillStyle = g.strokeStyle = Lg.rim; backFig(g, x + 30 - 2, CH + 60 - 2, 2.6, i % 2 ? 1 : 0, false, 0);
      g.fillStyle = g.strokeStyle = '#040302'; backFig(g, x + 30, CH + 60, 2.6, i % 2 ? 1 : 0, false, 0);
    }
    if (sign) {                                                        // the signature, written as we watch
      g.save(); g.translate(CW / 2 + ((((n - 1) / 2 | 0) - (n - 1) / 2) * mn(118, 640 / mx(1, n - 1 || 1))), 372); g.scale(0.48, 0.38);
      g.fillStyle = '#e9dfc6'; poly(g, [[-120, -44], [120, -44], [150, 60], [-150, 60]]); g.fill();
      g.fillStyle = 'rgba(40,30,20,0.35)'; for (i = 0; i < 6; i++) g.fillRect(-104 + i * 3, -34 + i * 9, 190 - i * 4, 2);
      var u = eio((S.fq - 0.15) / 0.6), m = 40, k2;
      g.strokeStyle = '#1a2a5a'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath();
      for (k2 = 0; k2 <= m * u; k2++) { var q = k2 / m, sx2 = -70 + q * 150, sy2 = 34 + sin(q * 26 + S.seed) * 7 * (1 - q * 0.4) - q * 8; if (k2) g.lineTo(sx2, sy2); else g.moveTo(sx2, sy2); }
      g.stroke();
      var tipx = -70 + u * 150, tipy = 34 + sin(u * 26 + S.seed) * 7 * (1 - u * 0.4) - u * 8;
      g.fillStyle = '#0a0806'; g.save(); g.translate(tipx, tipy); g.rotate(-0.9); g.fillRect(0, -3, 70, 6); g.beginPath(); g.moveTo(0, -3); g.lineTo(-10, 0); g.lineTo(0, 3); g.fill(); g.restore();
      g.restore();
    }
    haze(g, 0, CH, tense ? '#3a2a1a' : '#6a5238', 0.12, 0.05);
  }

  /* ================================================= SCENE: naval ======= */
  var SEAC = { night: ['#3a4c66', '#03060a'], day: ['#8a979a', '#243238'], dusk: ['#b0603a', '#120a0b'], dawn: ['#ad8676', '#131720'],
    red: ['#8a3418', '#0b0505'], winter: ['#a7afb2', '#283036'], grey: ['#9aa2a4', '#252c31'] };
  function scNaval(g, S) {
    var p = S.p, mode = pick(p.skyMode, SKYMODES, 'night'), ice = bool(p.ice), little = bool(p.little), convoy = bool(p.convoy);
    var sky = ice ? (mode === 'night' ? 'night' : 'winter') : mode, Lg = LIGHT[sky] || LIGHT.night, hy = CH * 0.52, i, t = S.t;
    var nS = int(p.ships, little ? 10 : (convoy ? 7 : 3), 0, 16), types = arr(p.types), nPl = int(p.planes, 0, 0, 16), dir = num(p.dir, 1) < 0 ? -1 : 1;
    var flashOn = bool(p.flash), sink = bool(p.sink), sinkIdx = int(p.sinkIdx, 0, 0, 15), burnIdx = p.burnIdx == null ? -1 : int(p.burnIdx, -1, -1, 15);
    var moonOn = bool(p.moon, sky === 'night'), mx0 = CW * (0.25 + 0.5 * hash(4, S.seed));
    S.look = ice ? 'winter' : lookFor(mode);
    g.drawImage(skySprite(S, sky, hy), 0, 0);
    if (moonOn) moon(g, mx0, CH * 0.16, 1.1);
    if (little) { smoke(g, S, CW * 0.18, hy, 70, 300, 14, S.seed + 5, 'dark', 0.45); }
    clouds(g, S, { key: 'n' + sky, n: 5, y0: 30, y1: hy * 0.6, lit: Lg.rim, body: mixh(SKY[sky][1], SKY[sky][2], 0.5), shade: SKY[sky][0], alpha: 0.7, wide: true, par: 5 });
    var sc = SEAC[sky] || SEAC.night;
    g.drawImage(seaSprite(S, hy, sc[0], sc[1]), 0, 0);
    var hz = sky === 'night' ? '#7088ae' : (sky === 'day' || sky === 'winter' ? '#dcdad0' : SKY[sky][3]);   // luminous horizon band [R13]
    haze(g, hy - 56, hy, hz, 0, 0.42); haze(g, hy, hy + 48, hz, 0.42, 0);
    if (flashOn && sky !== 'day') for (i = 0; i < 3; i++) { var hf = hash(flo(t * 12) + i * 31, S.seed); if (hf > 0.8) flash(g, CW * hash(i + flo(t * 3), S.seed + 2), hy - 2, 30, (hf - 0.8) * 4); }
    var list = memo(S, 'ships', function () {
      var a = [], k, z, ty;
      for (k = 0; k < nS; k++) {
        if (convoy) z = [0.18, 0.42, 0.68][k % 3] + hash(k, S.seed) * 0.08; else if (little) z = 0.25 + hash(k, S.seed) * 0.75; else z = nS === 1 ? 0.62 : 0.15 + 0.75 * k / mx(1, nS - 1);
        ty = types.length ? String(types[k % types.length]) : (little ? 'small' : (convoy ? (k % 3 ? 'freighter' : 'warship') : (k % 2 ? 'warship' : 'freighter')));
        if (convoy && ty === 'small') ty = 'freighter';
        ty = pick(ty, ['warship', 'carrier', 'uboat', 'liner', 'small', 'freighter'], 'warship');
        var Lp = Math.round(lerp(little ? 46 : 80, little ? 150 : 330, z * z) * (ty === 'small' ? 0.55 : (ty === 'uboat' ? 0.8 : 1)) / 4) * 4;
        a.push({ k: k, z: z, ty: ty, L: Lp, x0: convoy ? ((k / 3 | 0) * 260 + (k % 3) * 90) % (CW + 300) - 150 : CW * (0.12 + 0.76 * (nS === 1 ? 0.5 : hash(k, S.seed + 1))),
          v: (ty === 'small' ? 9 : 5) * (0.5 + z), y: hy + lerp(3, 150, z) });
      }
      a.sort(function (m, n2) { return m.z - n2.z; });
      return a;
    });
    for (i = 0; i < list.length; i++) {
      var s = list[i], span = CW + s.L * 1.4, sx = ((s.x0 + dir * t * s.v) % span + span) % span - s.L * 0.7;
      var sinking = sink && s.k === sinkIdx, sf = sinking ? eio(S.fq * 1.1) : 0, burning = s.k === burnIdx || sinking;   // list, settle, clip at the waterline [R19]
      var spr = shipSprite(S, s.ty, s.L, Lg.dark, Lg.rim, (sky === 'night' && (s.ty === 'liner' || s.ty === 'warship')) ? '#ffd08a' : null, S.seed + s.k);
      var wy = s.y + sin(t * 1.1 + s.k) * 1.2 * s.z;
      wake(g, sx + dir * s.L * 0.45, wy, s.L * (s.ty === 'small' ? 1.2 : 0.8), dir, s.L / 140, t + s.k);
      g.save(); g.beginPath(); g.rect(-100, -100, CW + 200, wy + 100); g.clip();
      g.translate(sx, wy + sf * s.L * 0.24); g.rotate((sin(t * 0.8 + s.k) * 0.012 - sf * 0.32) * dir); g.scale(dir, 1);
      g.drawImage(spr, -spr.width / 2, -spr.height * 0.9);
      g.restore();
      if (burning) {
        fire(g, S, sx - dir * s.L * 0.1, wy - s.L * 0.08 + sf * s.L * 0.2, s.L * 0.22, s.L * 0.12, S.seed + s.k * 5, { sh: 220 + s.L, sn: 10, en: 12 });
        g.globalAlpha = 0.35; g.fillStyle = '#ff8a3a'; for (var rk = 0; rk < 6; rk++) g.fillRect(sx - s.L * 0.12 + hash(rk + flo(t * 12), 3) * s.L * 0.24, wy + 4 + rk * 5, 6 + hash(rk, 5) * 12, 1.6); g.globalAlpha = 1;
      }
      if (sinking) { g.fillStyle = 'rgba(230,228,215,0.4)'; g.beginPath(); g.ellipse(sx, wy + 2, s.L * 0.35 * (0.5 + sf), 3 + sf * 4, 0, 0, TAU); g.fill(); }
      if (flashOn && (s.ty === 'warship' || s.ty === 'carrier')) {
        var ga = fr(t / 2.6 + hash(s.k, S.seed)), fx0 = sx + dir * s.L * 0.28, fy0 = wy - s.L * 0.1;
        if (ga < 0.1) { flash(g, fx0 + dir * s.L * 0.12, fy0, s.L * 0.09, 1 - ga * 10); if (sky !== 'day') { g.fillStyle = 'rgba(255,190,110,' + (0.08 * (1 - ga * 10)) + ')'; g.fillRect(-80, -80, CW + 160, CH + 160); } }
        if (ga < 0.55) { g.globalAlpha = 0.55 * (1 - ga / 0.55); g.drawImage(puffSprite(sky === 'day' || sky === 'winter' ? 'pale' : 'dark'), fx0 + dir * s.L * (0.14 + ga * 0.2) - s.L * 0.1, fy0 - s.L * 0.1 - ga * 20, s.L * 0.2, s.L * 0.2); g.globalAlpha = 1; }
      }
    }
    for (i = 0; i < nPl; i++) {                                     // attacking aircraft & bomb splashes
      var pa = fr(t / 6 + i / mx(1, nPl)), pxx = lerp(-80, CW + 80, pa), pyy = 60 + (i % 4) * 26 + pa * 90 * (i % 2);
      drawPlane(g, planeSprite(S, i % 3 ? 'fighter' : 'bomber', i % 3 ? 40 : 56, Lg.dark, Lg.rim, 'side'), dir > 0 ? pxx : CW - pxx, pyy, (i % 2) * 0.25 * dir, dir, 1, S, 'side', sky === 'night');
      var sa = fr(t / 2.3 + i * 0.37), tgt = list.length ? list[(i * 7) % list.length] : null;
      if (tgt && sa < 0.5) {
        var spx = ((tgt.x0 + dir * t * tgt.v) % (CW + tgt.L * 1.4) + CW + tgt.L * 1.4) % (CW + tgt.L * 1.4) - tgt.L * 0.7 + (hash(i, flo(t / 2.3)) - 0.5) * tgt.L;
        splash(g, spx, tgt.y + 2, tgt.L * 0.42, sa / 0.5, sky === 'night' ? '#b9c6d8' : '#e9ebe6');
      }
    }
    waves(g, S, hy, sky === 'day' || ice ? '#e8ecec' : '#b8c6d6', sky === 'day' ? 0.35 : 0.3, moonOn ? mx0 : null);
    if (ice) {
      var fl = memo(S, 'floes', function () { var a = [], k; for (k = 0; k < 14; k++) a.push([hash(k, S.seed + 8) * (CW + 200) - 100, hy + pw(hash(k, S.seed + 9), 1.3) * (CH - hy), 10 + hash(k, 3) * 50]); return a; });
      for (i = 0; i < fl.length; i++) {
        var z2 = (fl[i][1] - hy) / (CH - hy), fxx = fl[i][0] + S.par * 30 * z2 - t * 3 * dir;
        var fcx = ((fxx % (CW + 200)) + CW + 200) % (CW + 200) - 100, frx = fl[i][2] * (0.5 + z2), fry = frx * 0.16, fk;   // irregular floe slab
        g.fillStyle = 'rgba(60,70,80,0.55)'; g.beginPath(); for (fk = 0; fk < 9; fk++) { var fa = fk / 9 * TAU, fr3 = 0.75 + 0.35 * hash(fk + i * 9, 5); g.lineTo(fcx + cos(fa) * frx * fr3, fl[i][1] + 2 + sin(fa) * fry * fr3); } g.fill();
        g.fillStyle = 'rgba(214,224,232,0.9)'; g.beginPath(); for (fk = 0; fk < 9; fk++) { var fb = fk / 9 * TAU, fr4 = 0.75 + 0.35 * hash(fk + i * 9, 5); g.lineTo(fcx + cos(fb) * frx * fr4, fl[i][1] + sin(fb) * fry * fr4); } g.fill();
      }
      snow(g, S, 120, 30, 1);
    }
  }

  /* ================================================ SCENE: desert ======= */
  function duneSprite(S, key, base, amp, col, lit, seed) {
    return sp(S, 'dn' + key, CW + 160, CH, function (x) {
      var k, y, gr = x.createLinearGradient(0, base - amp, 0, CH);
      gr.addColorStop(0, lit); gr.addColorStop(0.25, col); gr.addColorStop(1, mixh(col, '#000000', 0.45));
      x.fillStyle = gr; x.beginPath(); x.moveTo(0, CH);
      for (k = 0; k <= CW + 160; k += 8) { y = base - (sin(k * 0.006 + seed) * 0.5 + sin(k * 0.017 + seed * 2) * 0.3 + sin(k * 0.041 + seed) * 0.12 + 0.5) * amp; x.lineTo(k, y); }
      x.lineTo(CW + 160, CH); x.closePath(); x.fill();
      x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(0,0,0,0.08)'; x.lineWidth = 1;
      for (k = 0; k < 60; k++) { y = base + hash(k, seed) * (CH - base); x.beginPath(); x.moveTo(hash(k, seed + 1) * CW, y); x.quadraticCurveTo(hash(k, 2) * CW, y + 6, hash(k, seed + 3) * (CW + 160), y + 2); x.stroke(); }
    });
  }
  function fieldGun(g, x, y, s, dir, recoil) {
    g.save(); g.translate(x, y); g.scale(dir * s, s);
    g.beginPath(); g.arc(0, -9, 9, 0, TAU); g.fill();
    poly(g, [[-6, -22], [10, -22], [8, -6], [-4, -6]]); g.fill();
    g.save(); g.translate(2 - recoil * 5, -16); g.rotate(-0.42); g.fillRect(0, -2, 34, 4); g.restore();
    g.lineWidth = 3; line(g, -2, -8, -30, 0);
    g.restore();
  }
  function scDesert(g, S) {
    var p = S.p, night = bool(p.night), nT = int(p.tanks, 3, 0, 12), dust = bool(p.dust, !night), wireOn = bool(p.wire), guns = bool(p.guns), t = S.t, i;
    var hy = CH * 0.58, dir = num(p.dir, 1) < 0 ? -1 : 1, Lg = night ? { rim: '#ffb455', dark: '#080605', det: '#e0a050' } : { rim: '#fff0d0', dark: '#2a1d12', det: '#e8d2a4' };
    S.look = night ? 'amber' : 'day';
    g.drawImage(skySprite(S, night ? 'night' : 'day', hy), 0, 0);
    if (!night) { sun(g, CW * 0.72, CH * 0.16, 22, '#fff2cc'); g.fillStyle = 'rgba(240,214,160,0.25)'; g.fillRect(0, 0, CW, hy); }
    if (night) { flares(g, S, bool(p.flares, true) ? 3 : 0, S.seed); if (guns) for (i = 0; i < 6; i++) { var bf = hash(flo(t * 12) + i * 17, S.seed); if (bf > 0.7) flash(g, CW * hash(i, S.seed + flo(t * 2)), hy - 4, 40, (bf - 0.7) * 3); } }
    g.drawImage(duneSprite(S, 'f' + night, hy + 8, 40, night ? '#3a2c26' : '#c9a877', night ? '#7a5838' : '#e7cfa0', 3), -80 + S.par * 8, 0);
    haze(g, hy - 40, hy + 40, night ? '#3a2a1e' : '#e2caa0', 0, 0.45);
    g.drawImage(duneSprite(S, 'm' + night, hy + 60, 50, night ? '#4a3424' : '#a9814f', night ? '#a07040' : '#d8b27a', 7), -80 + S.par * 18, 0);
    if (guns) for (i = 0; i < 3; i++) {
      var gx = CW * (0.2 + i * 0.28) + S.par * 18, ga = fr(t / 1.9 + i * 0.33), rec = ga < 0.12 ? 1 - ga / 0.12 : 0;
      g.fillStyle = g.strokeStyle = Lg.dark; fieldGun(g, gx, hy + 70, 1.2, dir, rec);
      if (ga < 0.1) flash(g, gx + dir * 40, hy + 42, 26, 1 - ga * 10);
      if (ga < 0.6) { g.globalAlpha = 0.5 * (1 - ga / 0.6); g.drawImage(puffSprite(night ? 'dark' : 'pale'), gx + dir * (40 + ga * 30) - 24, hy + 18 - ga * 30, 48, 48); g.globalAlpha = 1; }
    }
    for (i = 0; i < nT; i++) {
      var z = nT === 1 ? 0.7 : 0.35 + 0.65 * (i / (nT - 1)), Lp = Math.round(lerp(70, 190, z * z) / 4) * 4, ty = i % 2 ? 'pz' : 'sher';
      var tx = ((CW * hash(i, S.seed) + dir * t * 16 * (0.6 + z)) % (CW + 300) + CW + 300) % (CW + 300) - 150, tyy = hy + lerp(78, 170, z);
      if (dust && !night) smoke(g, S, tx - dir * Lp * 0.45, tyy - 6, Lp * 0.5, Lp * 0.9, 7, S.seed + i * 9, 'pale', -0.7 * dir);
      if (dust && night) { g.fillStyle = 'rgba(160,110,60,0.18)'; g.beginPath(); g.ellipse(tx - dir * Lp * 0.6, tyy - 8, Lp * 0.5, Lp * 0.12, 0, 0, TAU); g.fill(); }
      drawSheet(g, tankSheet(S, ty, Lp, Lg.dark, Lg.det, Lg.rim), t * 3 * dir, tx, tyy, dir, 1);
    }
    g.drawImage(duneSprite(S, 'n' + night, CH - 30, 34, night ? '#1a120c' : '#6d4f2e', night ? '#6a4420' : '#9a7446', 11), -80 + S.par * 34, 0);
    if (dust) {
      g.fillStyle = night ? 'rgba(120,90,60,0.08)' : 'rgba(236,214,170,0.14)';
      for (i = 0; i < 9; i++) { var dy = hy + 20 + i * 30, dx = ((t * 60 * (1 + i * 0.2) + i * 200) % (CW + 600)) - 300; g.beginPath(); g.ellipse(dx, dy, 260, 8 + i, 0, 0, TAU); g.fill(); }
    }
    if (wireOn) { g.strokeStyle = night ? '#070504' : '#2a1d12'; wireFence(g, -40 + S.par * 40, CW + 40, CH - 10, 1.6, S); }
  }

  /* ================================================ SCENE: winter ======= */
  function pineRow(S, key, base, hmin, hmax, col, gap) {
    return sp(S, 'pr' + key, CW + 160, CH, function (x) {
      var k, r = RNG(S.seed + shash(key)); x.fillStyle = col;
      for (k = -10; k < CW + 170; k += gap * (0.5 + r())) pine(x, k, base + r() * 6, hmin + r() * (hmax - hmin));
      x.fillRect(0, base - 2, CW + 160, 9);
    });
  }
  function scWinter(g, S) {
    var p = S.p, n = int(p.n, 10, 1, 40), rifles = bool(p.rifles, true), bliz = bool(p.blizzard), dir = num(p.dir, 1) < 0 ? -1 : 1;
    var nT = int(p.tanks, 0, 0, 6), fires = bool(p.fires), t = S.t, hy = CH * 0.5, i, Lg = LIGHT.winter;
    S.look = 'winter';
    g.drawImage(skySprite(S, 'winter', hy), 0, 0);
    clouds(g, S, { key: 'w', n: 6, y0: 20, y1: hy * 0.7, lit: '#e6e9ea', body: '#a4aaae', shade: '#6e757c', alpha: 0.75, wide: true, speed: bliz ? 14 : 4 });
    g.drawImage(pineRow(S, 'far', hy + 6, 18, 40, '#5d646b', 9), -80 + S.par * 6, 0);
    if (fires) for (i = 0; i < 3; i++) {
      var vx = CW * (0.15 + i * 0.3) + S.par * 6;
      g.fillStyle = '#2a2624'; poly(g, [[vx - 18, hy + 8], [vx - 18, hy - 6], [vx, hy - 18], [vx + 18, hy - 6], [vx + 18, hy + 8]]); g.fill();
      fire(g, S, vx, hy + 2, 30, 26, S.seed + i * 11, { sh: 200, sn: 8, en: 8 });
    }
    haze(g, hy - 60, hy + 30, '#cfd3d4', 0, 0.55);
    ground(g, hy + 14, '#d9dcdc', '#aeb3b6');
    g.drawImage(pineRow(S, 'mid', hy + 30, 40, 80, '#2c3136', 38), -80 + S.par * 16, 0);
    g.fillStyle = '#dcdfdf'; g.beginPath(); g.moveTo(-60, CH); g.lineTo(-60, hy + 30);                 // snow bank over the tree bases
    for (i = 0; i <= 24; i++) g.lineTo(i * 45 - 60 + S.par * 16, hy + 27 + sin(i * 1.7 + S.seed) * 4 + hash(i, S.seed) * 4);
    g.lineTo(CW + 60, CH); g.fill(); haze(g, hy + 26, hy + 60, '#aab0b4', 0.25, 0);
    g.strokeStyle = 'rgba(80,86,92,0.35)'; g.lineWidth = 1.2;
    line(g, -60, hy + 108, CW + 60, hy + 100); line(g, -60, CH - 34, CW + 60, CH - 44);
    var far = figSheet(S, 'wf', 58, { kind: 'sol', hat: 'ushanka', gun: rifles ? 1 : 0, pack: 1, lean: 0.12, stride: 0.8 }, '#1f2226', '#eef2f6');
    var near = figSheet(S, 'wn', 150, { kind: 'sol', hat: 'ssh', gun: rifles ? 1 : 0, pack: 1, lean: 0.14, stride: 0.78 }, '#15171a', '#f4f7fa');
    var nf = Math.ceil(n * 0.6), nn = n - nf;
    for (i = 0; i < nf; i++) { var fx = ((i * 64 + dir * t * 11) % (CW + 120) + CW + 120) % (CW + 120) - 60; drawSheet(g, far, t * 0.85 + i * 0.37, fx, hy + 106 + (i % 2) * 3, dir, 1); }
    for (i = 0; i < nT; i++) { var tkx = ((i * 330 + 120 + dir * t * 14) % (CW + 300) + CW + 300) % (CW + 300) - 150; drawSheet(g, tankSheet(S, 't34', 150, '#3a3e42', '#dfe4e8', '#f4f6f8'), t * 3 * dir, tkx, hy + 140, dir, 1); }
    for (i = 0; i < nn; i++) { var nx0 = ((i * 190 + 40 + dir * t * 17) % (CW + 240) + CW + 240) % (CW + 240) - 120; drawSheet(g, near, t * 0.8 + i * 0.29, nx0, CH - 38, dir, 1); }
    if (bliz) { haze(g, 0, CH, '#e8ecee', 0.25, 0.4); rain(g, S, 90, '#f4f6f8', 0.35, 26, -2.2 * dir, 520); }
    snow(g, S, bliz ? 320 : 140, (bliz ? 170 : 16) * dir, bliz ? 1.4 : 1.1);
  }

  /* =================================================== SCENE: air ======= */
  function scAir(g, S) {
    var p = S.p, mode = pick(p.skyMode, SKYMODES, 'day'), kind = pick(p.kind, ['bomber', 'stuka', 'b29', 'fighter', 'biplane'], 'bomber');
    var nB = int(p.bombers, kind === 'fighter' ? 0 : 6, 0, 30), nF = int(p.fighters, kind === 'fighter' ? 6 : 2, 0, 20), trac = bool(p.tracers), flak = bool(p.flak);
    var con = bool(p.contrails), city = bool(p.cityBelow), t = S.t, i, Lg = LIGHT[mode] || LIGHT.day, dir = num(p.dir, 1) < 0 ? -1 : 1, night = mode === 'night';
    S.look = lookFor(mode);
    var hy = city ? CH * 0.8 : CH * 0.92;
    g.drawImage(skySprite(S, mode, hy), 0, 0);
    if (mode === 'day') sun(g, CW * 0.82, CH * 0.12, 18, '#fff4d0');
    if (night) { moon(g, CW * 0.8, CH * 0.14, 1); glow(g, '#6f88b4', CW * 0.5, CH * 0.42, CW * 0.6, 0.35); }   // moonlit deck behind the stream [R13]
    clouds(g, S, { key: 'af' + mode, n: 6, y0: 60, y1: hy - 30, lit: night ? '#b4c4dc' : Lg.rim, body: night ? '#44546e' : mixh(SKY[mode][2], SKY[mode][3], 0.4), shade: night ? '#1c2434' : mixh(SKY[mode][1], '#000000', 0.2), alpha: night ? 0.9 : 0.75, scale: night ? 1.1 : 0.7, speed: 8, par: 10 });
    if (city) {
      var gy = hy;                                       // the ground from altitude: fields, river, city
      var gnd = sp(S, 'agnd' + mode, CW + 160, CH, function (x) {
        var cg = x.createLinearGradient(0, gy, 0, CH), r = RNG(S.seed + 61), k, v, yy, sc2;
        cg.addColorStop(0, night ? '#0f1217' : '#8c8878'); cg.addColorStop(1, night ? '#06070a' : '#58543f');
        x.fillStyle = cg; x.fillRect(0, gy, CW + 160, CH - gy);
        for (k = 0; k < 170; k++) {
          v = r(); yy = gy + pw(r(), 1.5) * (CH - gy); sc2 = 0.25 + (yy - gy) / (CH - gy);
          x.fillStyle = night ? 'rgba(0,0,0,' + (0.12 + r() * 0.2) + ')' : (v < 0.33 ? 'rgba(92,102,66,0.38)' : (v < 0.66 ? 'rgba(156,134,92,0.32)' : 'rgba(68,72,58,0.32)'));
          x.fillRect(r() * (CW + 160), yy, (18 + r() * 64) * sc2 * 2, (3 + r() * 9) * sc2);
        }
        x.strokeStyle = night ? 'rgba(110,130,160,0.3)' : 'rgba(176,184,180,0.6)'; x.lineWidth = 3; x.beginPath();
        for (k = 0; k <= 14; k++) { if (k) x.lineTo(k * (CW + 160) / 14, gy + 16 + sin(k * 1.1 + S.seed) * 10 + k * 5); else x.moveTo(0, gy + 16); }
        x.stroke();
        for (k = 0; k < 190; k++) {
          var bx0 = (CW + 160) * (0.3 + 0.4 * (r() + r()) / 2), by0 = gy + 20 + r() * 50 * (0.5 + r());
          x.fillStyle = night ? (r() < 0.07 ? 'rgba(255,186,100,0.7)' : 'rgba(0,0,0,0.4)') : 'rgba(214,208,192,' + (0.22 + r() * 0.3) + ')';
          x.fillRect(bx0, by0, 2 + r() * 6, 1.5 + r() * 3);
        }
      });
      g.drawImage(gnd, -80 + S.par * 20, 0);
      for (i = 0; i < 5; i++) { var cx0 = CW * (0.3 + i * 0.1) + hash(i, S.seed) * 40 + S.par * 20; if (night) { glow(g, '#ff8a30', cx0, gy + 34 + i * 6, 40, 0.5); flames(g, cx0, gy + 36 + i * 6, 12, 7, S, S.seed + i, 0.4); } smoke(g, S, cx0, gy + 30 + i * 6, 20, 170, 8, S.seed + i, night ? 'lit' : 'dark', 0.25); }
      if (night) { var bs = beamSet(S, 3, gy + 6); for (i = 0; i < 3; i++) beam(g, bs[i].x, bs[i].y, bs[i].a, 700, 3, 30, 0.16); }
    }
    haze(g, hy - 120, hy, SKY[mode][3], 0, 0.35);
    function fpos(j, tt) {
      var w = 0.32 + hash(j, S.seed) * 0.12, ph = hash(j, S.seed + 1) * TAU;
      return [CW * 0.5 + cos(tt * w + ph) * CW * 0.36, CH * 0.4 + sin(2 * (tt * w + ph)) * CH * 0.16];
    }
    if (con) {                                                           // contrails
      for (i = 0; i < nF; i++) {
        g.lineWidth = 2.6; g.lineCap = 'round';
        for (var k = 0; k < 16; k++) { var q = fpos(i, t - k * 0.08), q2 = fpos(i, t - (k + 1) * 0.08); g.strokeStyle = 'rgba(245,246,248,' + (0.3 * (1 - k / 16)) + ')'; line(g, q[0], q[1], q2[0], q2[1]); }
      }
      g.strokeStyle = 'rgba(245,246,248,0.22)'; g.lineWidth = 2;
      for (i = 0; i < 3; i++) line(g, -50, 40 + i * 22, CW + 50, 30 + i * 18 + sin(i) * 20);
    }
    var bl = kind === 'fighter' ? 'bomber' : kind, form = nB;
    for (i = 0; i < form; i++) {                                         // formation
      var far = i >= 6, r2 = far ? (((i - 6) / 2) | 0) + 1 : ((i + 1) / 2 | 0), sd = i % 2 ? 1 : -1, s2 = far ? 0.55 : 1;
      var bx = CW * 0.5 + (S.tc * 0 + t - S.d / 2) * 18 * dir - r2 * 98 * dir * s2 + (far ? -160 * dir : 0), by = (far ? CH * 0.2 : CH * 0.36) + r2 * 30 * sd * s2 - r2 * 4 + sin(t * 0.9 + i) * 2;
      var Lp = Math.round((bl === 'b29' ? 108 : (bl === 'biplane' ? 70 : 86)) * s2), ang = 0;
      if (bl === 'stuka') {                                              // peel off and dive
        var st0 = 1 + i * 1.3, da = clamp((t - st0) / 0.9, 0, 1);
        ang = da * 1.15 * dir; if (t > st0) { var dt2 = t - st0; bx += dir * dt2 * 90 * da; by += dt2 * dt2 * 60 * da + dt2 * 40 * da; }
      }
      if (flak && hash(i, S.seed + 3) > 0.7 && fr(t / 3 + i * 0.3) < 0.06) flash(g, bx, by, 20, 0.8);
      drawPlane(g, planeSprite(S, bl, Lp, Lg.dark, Lg.rim, 'side'), bx, by, ang, dir, 1, S, 'side', night);
    }
    for (i = 0; i < nF; i++) {                                           // dogfighters
      var q0 = fpos(i, t), q1 = fpos(i, t + 0.05), an = atan2(q1[1] - q0[1], q1[0] - q0[0]), fd = q1[0] >= q0[0] ? 1 : -1;
      drawPlane(g, planeSprite(S, kind === 'biplane' ? 'biplane' : 'fighter', 52, Lg.dark, Lg.rim, 'side'), q0[0], q0[1], fd > 0 ? an : an - PI, fd, 1, S, 'side', night);
      if (trac && fr(t * 0.7 + i * 0.41) < 0.45) {
        var ca = cos(an), sa = sin(an), o = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
        g.strokeStyle = '#ffd98a'; g.lineWidth = 1.6; g.beginPath();
        for (var m = 0; m < 5; m++) { var d0 = 40 + ((t * 600 + m * 60) % 300); g.moveTo(q0[0] + ca * d0, q0[1] + sa * d0); g.lineTo(q0[0] + ca * (d0 + 18), q0[1] + sa * (d0 + 18)); }
        g.stroke(); g.globalCompositeOperation = o;
      }
    }
    if (flak) {                                                           // flak: dark puffs + coloured paint daubs [R21]
      var daub = ['#2a2420', '#2a2420', '#2a2420', '#7a5a2a', '#5a3a2a', '#3a4450'];
      for (i = 0; i < 12; i++) {
        var id = flo(t / 2.8 + i / 12), fa = fr(t / 2.8 + i / 12), fx = CW * (0.08 + 0.84 * hash(id * 13 + i, S.seed)), fy = CH * (0.1 + 0.5 * hash(id * 7 + i, S.seed + 1));
        if (fa < 0.05) flash(g, fx, fy, 16, 1 - fa * 20);
        g.globalAlpha = 0.75 * (1 - fa); g.fillStyle = daub[(id + i) % daub.length];
        var fr2 = 5 + fa * 22; g.beginPath(); g.arc(fx, fy, fr2, 0, TAU); g.arc(fx + fr2 * 0.6, fy - fr2 * 0.3, fr2 * 0.7, 0, TAU); g.arc(fx - fr2 * 0.5, fy + fr2 * 0.2, fr2 * 0.6, 0, TAU); g.fill();
        g.globalAlpha = 1;
      }
    }
    clouds(g, S, { key: 'an' + mode, n: 2, y0: CH * 0.3, y1: CH * 0.9, lit: Lg.rim, body: mixh(SKY[mode][2], SKY[mode][3], 0.5), shade: SKY[mode][1], alpha: 0.55, scale: 1.8, speed: 34, par: 50 });
  }

  /* ================================================= SCENE: radio ======= */
  function cathedralRadio(g, x, y, s, S) {
    var i, t = S.t;
    g.save(); g.translate(x, y); g.scale(s, s);
    glow(g, '#ffb45a', 0, -30, 120, 0.35);
    g.fillStyle = '#2c1b10'; g.beginPath(); g.moveTo(-42, 0); g.lineTo(-42, -70); g.bezierCurveTo(-42, -122, 42, -122, 42, -70); g.lineTo(42, 0); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,196,120,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-42, -2); g.lineTo(-42, -70); g.bezierCurveTo(-42, -122, 42, -122, 42, -70); g.stroke();
    g.fillStyle = '#140b06'; g.beginPath(); g.moveTo(-28, -40); g.lineTo(-28, -76); g.bezierCurveTo(-28, -108, 28, -108, 28, -76); g.lineTo(28, -40); g.closePath(); g.fill();
    g.fillStyle = '#4a2c16';
    for (i = -3; i <= 3; i++) { g.fillRect(i * 8 - 1.5, -92 + abs(i) * 4, 3, 50 - abs(i) * 4); g.beginPath(); g.moveTo(i * 8 - 3, -92 + abs(i) * 4); g.lineTo(i * 8, -99 + abs(i) * 4); g.lineTo(i * 8 + 3, -92 + abs(i) * 4); g.fill(); }
    g.fillStyle = '#ffcf7a'; g.beginPath(); g.arc(0, -18, 12, PI, 0); g.fill();
    glow(g, '#ffc060', 0, -22, 34, 0.8 + 0.1 * sin(t * 3));
    g.strokeStyle = '#3a1a08'; g.lineWidth = 1.2; line(g, 0, -18, -8 + sin(t * 0.3) * 3, -28);
    g.fillStyle = '#120a05'; for (i = -1; i <= 1; i++) { g.beginPath(); g.arc(i * 18, -6, 4, 0, TAU); g.fill(); }
    g.restore();
  }
  function sitter(g, x, y, s, dir, hat, lean) {      // figure in an armchair, profile
    g.save(); g.translate(x, y); g.scale(dir * s, s);
    rrect(g, -34, -60, 16, 60, 5); g.fill(); rrect(g, -30, -30, 56, 18, 5); g.fill(); g.fillRect(-30, -12, 8, 12); g.fillRect(18, -12, 8, 12);
    g.save(); g.rotate(lean || 0.1);
    g.beginPath(); g.moveTo(-18, -30); g.lineTo(-16, -74); g.quadraticCurveTo(-6, -80, 4, -72); g.lineTo(8, -34); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(-4, -86, 7, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(2, -88); g.lineTo(5.5, -84); g.lineTo(2, -83); g.fill();
    if (hat) { g.beginPath(); g.ellipse(-4, -92, 7.5, 5, 0, PI, TAU); g.fill(); }
    g.lineWidth = 7; g.lineCap = 'round'; line(g, -2, -30, 22, -30); line(g, 22, -30, 24, 0); line(g, -4, -70, 10, -50); line(g, 10, -50, 20, -52);
    g.restore(); g.restore();
  }
  function radioPanel(g, S, kind, cx, full) {
    var t = S.t, i;
    if (kind === 'room') {
      var wall = sp(S, 'rwall', CW, CH, function (x) {
        x.fillStyle = '#1e140d'; x.fillRect(0, 0, CW, CH);
        x.fillStyle = 'rgba(255,210,150,0.03)'; for (var k = 0; k < CW; k += 18) x.fillRect(k, 0, 7, 380);
        x.fillStyle = '#0d0907'; x.fillRect(0, 378, CW, CH - 378); x.fillStyle = 'rgba(255,200,140,0.05)'; x.fillRect(0, 378, CW, 3);
        x.fillStyle = '#090705'; x.fillRect(90, 70, 150, 230); x.fillStyle = '#1a2436'; x.fillRect(158, 70, 10, 230);
        x.strokeStyle = 'rgba(255,200,140,0.2)'; x.lineWidth = 3; x.strokeRect(640, 110, 90, 70); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(640, 110, 90, 70);
      });
      g.drawImage(wall, 0, 0);
      var rx = cx + (full ? 110 : 60), fs = full ? 1 : 0.8;
      g.fillStyle = '#120b07'; g.fillRect(rx - 60 * fs, 330, 120 * fs, 12); g.fillRect(rx - 52 * fs, 342, 8, 40); g.fillRect(rx + 44 * fs, 342, 8, 40);
      cathedralRadio(g, rx, 330, 1.1 * fs, S);
      for (i = 0; i < 4; i++) {                        // broadcast rings
        var ra = fr(t / 3 + i / 4); g.strokeStyle = 'rgba(255,196,120,' + (0.22 * (1 - ra)) + ')'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(rx, 280, 30 + ra * 180, PI * 1.05, PI * 1.95); g.stroke();
      }
      g.fillStyle = '#ffae5a'; sitter(g, rx - 180 * fs - 1.5, 382, 1.35 * fs, 1, 0, 0.12); g.fillStyle = '#080504'; sitter(g, rx - 180 * fs, 383, 1.35 * fs, 1, 0, 0.12);
      wisp(g, S, rx - 150 * fs, 262, 80, 2, 'rgba(230,210,180,0.18)');
      var st = figSheet(S, 'rw', 150 * fs, { kind: 'woman', hat: 'scarf', arm: 'still', still: 1, lean: 0.06 }, '#080504', '#ffae5a', 1.6);
      drawSheet(g, st, 0, rx - 95 * fs, 384, 1, 1);
      if (full) { var ch = figSheet(S, 'rc', 84, { kind: 'child', hat: 'bare', arm: 'still', still: 1 }, '#080504', '#ffae5a', 1.4); drawSheet(g, ch, 0, rx - 60, 392, 1, 1);
        g.fillStyle = '#ffae5a'; sitter(g, rx + 170 - 1.5, 382, 1.3, -1, 0, 0.2); g.fillStyle = '#080504'; sitter(g, rx + 170, 383, 1.3, -1, 0, 0.2); }
      haze(g, 250, CH, '#000000', 0, 0.45);
    } else if (kind === 'studio') {
      var cur = sp(S, 'curt', CW, CH, function (x) {
        var k, cg = x.createLinearGradient(0, 0, 60, 0);
        cg.addColorStop(0, '#1a0f0c'); cg.addColorStop(0.5, '#3a1f18'); cg.addColorStop(1, '#1a0f0c');
        x.fillStyle = cg; for (k = 0; k < CW; k += 60) { x.save(); x.translate(k, 0); x.fillRect(0, 0, 60, CH); x.restore(); }
      });
      g.drawImage(cur, 0, 0);
      g.fillStyle = '#1a0606'; rrect(g, cx - 70, 40, 140, 38, 4); g.fill();
      glow(g, '#ff3a2a', cx, 59, 90, 0.35 + 0.05 * sin(t * 2));
      g.fillStyle = '#ff6a52'; g.font = "bold 20px 'Courier New', monospace"; g.textAlign = 'center'; g.textBaseline = 'middle';
      spacedText(g, LANG === 'tr' ? 'YAYINDA' : 'ON AIR', cx, 60, 5, 1); g.textBaseline = 'alphabetic';
      glow(g, '#ffd08a', cx + 150, 300, 160, 0.3);
      var sp2 = figSheet(S, 'bc', 330, { kind: 'man', hat: 'bare', arm: 'still', still: 1, lean: 0.08 }, '#0a0605', '#ffc27a', -2);
      drawSheet(g, sp2, 0, cx + 120, CH + 150, -1, 1);
      g.fillStyle = '#e8dcc0'; g.save(); g.translate(cx + 40, 400 + sin(t * 1.5) * 1.5); g.rotate(-0.25); g.fillRect(-30, -40, 60, 80); g.fillStyle = 'rgba(40,30,20,0.4)'; for (i = 0; i < 8; i++) g.fillRect(-24, -32 + i * 9, 44, 1.5); g.restore();
      g.fillStyle = '#0c0a09'; g.fillRect(cx - 94, 250, 8, 300);
      g.strokeStyle = '#2a2622'; g.lineWidth = 6; g.beginPath(); g.arc(cx - 90, 220, 58, 0, TAU); g.stroke();
      g.strokeStyle = '#6a625a'; g.lineWidth = 1; for (i = 0; i < 8; i++) { var an = i / 8 * TAU; line(g, cx - 90 + cos(an) * 55, 220 + sin(an) * 55, cx - 90 + cos(an) * 30, 220 + sin(an) * 22); }
      var mg = g.createLinearGradient(cx - 120, 0, cx - 60, 0); mg.addColorStop(0, '#1c1a18'); mg.addColorStop(0.6, '#5a544c'); mg.addColorStop(1, '#141210');
      g.fillStyle = mg; rrect(g, cx - 116, 178, 52, 84, 20); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; for (i = 0; i < 9; i++) line(g, cx - 110, 190 + i * 8, cx - 70, 190 + i * 8);
    } else {                                             // tuning-dial close-up
      var dg = g.createRadialGradient(cx, 330, 20, cx, 330, 380); dg.addColorStop(0, '#3a2414'); dg.addColorStop(1, '#0c0705');
      g.fillStyle = dg; g.fillRect(cx - 480, 0, 960, CH);
      glow(g, '#ffb050', cx, 300, 300, 0.45);
      g.fillStyle = '#f2d59a'; g.beginPath(); g.arc(cx, 330, 190, PI, 0); g.closePath(); g.fill();
      g.strokeStyle = '#6a4424'; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, 330, 170, PI, 0); g.stroke(); g.beginPath(); g.arc(cx, 330, 120, PI, 0); g.stroke();
      var names = ['LONDON', 'PARIS', 'ANKARA', 'MOSKVA', 'ROMA', 'BERLIN', 'HILVERSUM', 'PRAHA', 'BUDAPEST'];
      g.fillStyle = '#4a2a14'; g.font = "bold 11px 'Courier New', monospace"; g.textAlign = 'center';
      for (i = 0; i < names.length; i++) { var a2 = PI + (i + 0.5) / names.length * PI; g.save(); g.translate(cx + cos(a2) * 146, 330 + sin(a2) * 146); g.rotate(a2 + PI / 2); g.fillText(names[i], 0, 4); g.restore(); }
      for (i = 0; i <= 40; i++) { var a3 = PI + i / 40 * PI; line(g, cx + cos(a3) * 170, 330 + sin(a3) * 170, cx + cos(a3) * (i % 5 ? 162 : 156), 330 + sin(a3) * (i % 5 ? 162 : 156)); }
      var na = PI + (0.2 + 0.6 * eio(S.fq * 1.4) + sin(t * 2.2) * 0.01) * PI;
      g.strokeStyle = '#8e1b1b'; g.lineWidth = 2.5; line(g, cx, 330, cx + cos(na) * 182, 330 + sin(na) * 182);
      g.fillStyle = '#1a0f08'; g.beginPath(); g.arc(cx, 330, 16, 0, TAU); g.fill();
      g.fillStyle = '#120a06'; g.fillRect(cx - 480, 330, 960, CH - 330);
      g.fillStyle = '#23150c'; g.beginPath(); g.arc(cx + 150, 440, 46, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,190,110,0.25)'; g.lineWidth = 2; g.stroke();
    }
  }
  function scRadio(g, S) {
    var p = S.p, mic = bool(p.mic), fam = p.family == null ? !mic && !bool(p.dial) : bool(p.family), dial = bool(p.dial), panels = [];
    if (mic) panels.push('studio');
    if (fam) panels.push('room'); else if (dial) panels.push('dial');
    if (!panels.length) panels.push('room');
    S.look = 'lamp';
    if (panels.length === 1) { radioPanel(g, S, panels[0], CW / 2, true); return; }
    for (var i = 0; i < 2; i++) {
      g.save(); g.beginPath(); g.rect(i * CW / 2, 0, CW / 2, CH); g.clip();
      radioPanel(g, S, panels[i], CW / 4 + i * CW / 2, false); g.restore();
    }
    g.fillStyle = '#0a0806'; g.fillRect(CW / 2 - 5, 0, 10, CH); g.fillStyle = 'rgba(203,178,122,0.6)'; g.fillRect(CW / 2 - 4, 0, 1.2, CH); g.fillRect(CW / 2 + 3, 0, 1.2, CH);
  }

  /* ================================================= SCENE: march ======= */
  function scMarch(g, S) {
    var p = S.p, n = int(p.n, 14, 1, 40), mood = pick(p.mood, ['grim', 'victory', 'weary'], 'grim'), snowOn = bool(p.snow), city = bool(p.city);
    var dir = num(p.dir, 1) < 0 ? -1 : 1, t = S.t, i, vic = mood === 'victory', weary = mood === 'weary';
    var sky = snowOn ? 'winter' : (vic ? 'day' : (weary ? 'grey' : 'dusk')), Lg = LIGHT[sky], hy = CH * 0.56;
    S.look = snowOn ? 'winter' : (vic ? 'day' : (weary ? 'sepia' : 'dusk'));
    g.drawImage(skySprite(S, sky, hy), 0, 0);
    if (sky === 'dusk') sun(g, CW * 0.5 - dir * 220, hy - 30, 26, '#ffb070');
    clouds(g, S, { key: 'm' + sky, n: 5, y0: 30, y1: hy * 0.6, lit: Lg.rim, body: mixh(SKY[sky][1], SKY[sky][2], 0.5), shade: SKY[sky][0], alpha: 0.75, wide: true });
    if (city) {
      g.drawImage(skyline(S, 'mf', { base: hy + 10, hmin: 40, hmax: 110, wmin: 30, wmax: 70, col: Lg.far }), -80 + S.par * 8, 0);
      haze(g, hy - 60, hy + 20, Lg.haze, 0, 0.4);
      g.drawImage(skyline(S, 'mm', { base: hy + 70, hmin: 90, hmax: 210, wmin: 60, wmax: 120, col: Lg.mid, rim: Lg.rim, win: vic ? 0.1 : 0, ws: 3.5 }), -80 + S.par * 16, 0);
      if (vic) crowdRow(g, S, hy + 118, 20, 1.1, Lg.dark, Lg.rim, true, S.seed + 1);
    } else {
      ground(g, hy + 8, mixh(Lg.far, '#000000', 0.2), Lg.dark);
      g.fillStyle = Lg.far; for (i = 0; i < 16; i++) poplar(g, ((i * 90 + S.par * 10) % (CW + 100)) - 50, hy + 10, 50 + hash(i, S.seed) * 30);
      haze(g, hy - 40, hy + 30, Lg.haze, 0, 0.4);
      g.fillStyle = mixh(Lg.mid, Lg.rim, 0.12); poly(g, [[-60, hy + 60], [CW + 60, hy + 50], [CW + 60, hy + 150], [-60, hy + 160]]); g.fill();
    }
    ground(g, hy + 150, Lg.mid, Lg.dark);
    var hat = snowOn ? 'ushanka' : (vic ? 'm1' : (weary ? 'brodie' : 'stahl'));
    var o1 = { kind: 'sol', hat: hat, gun: vic ? 3 : (weary ? 1 : 1), pack: 1, lean: weary ? 0.2 : (vic ? -0.02 : 0.03), stride: weary ? 0.7 : 1 };
    var far = figSheet(S, 'mf' + mood, 70, o1, Lg.mid, Lg.rim), near = figSheet(S, 'mn' + mood, 150, o1, Lg.dark, Lg.rim);
    var shd = mood === 'grim' ? figSheet(S, 'ms' + mood, 150, o1, '#000000', null) : null;   // lockstep column, raking shadows [R16]
    var nf = Math.ceil(n * 0.55), nn = n - nf, sp1 = weary ? 9 : 16, ph0;
    for (i = 0; i < nf; i++) {
      ph0 = weary ? hash(i, S.seed) : 0;
      drawSheet(g, far, t * (weary ? 0.8 : 1.1) + ph0, ((i * 56 + dir * t * sp1 * 0.6) % (CW + 120) + CW + 120) % (CW + 120) - 60, hy + 120, dir, 1);
    }
    for (i = 0; i < nn; i++) {
      var nx = ((i * 150 + 30 + dir * t * sp1) % (CW + 240) + CW + 240) % (CW + 240) - 120; ph0 = weary ? hash(i, S.seed + 4) : 0;
      if (shd) { g.save(); g.globalAlpha = 0.34; g.translate(nx, CH - 40); g.transform(1, 0, -1.1 * dir, -0.32, 0, 0); drawSheet(g, shd, t * 1.1, 0, 0, dir, 1); g.restore(); }
      drawSheet(g, near, t * (weary ? 0.8 : 1.1) + ph0, nx, CH - 40, dir, 1);
      if (i === 0 && p.flags) {
        var codes = arr(p.flags), code = vic ? flagCode(codes[0], 'gen') : 'dark';
        var fb = figSheet(S, 'mb' + mood, 150, { kind: 'sol', hat: hat, arm: 'flag', pack: 0, stride: 1 }, Lg.dark, Lg.rim);
        var bx = nx + dir * 70; drawSheet(g, fb, t * 1.1, bx, CH - 40, dir, 1);
        flagCloth(g, code, bx + dir * 13, CH - 40 - 226, dir * 62, 40, S, 1);
      }
    }
    if (snowOn) snow(g, S, 160, 18, 1.1);
  }

  /* ============================================== SCENE: memorial ======= */
  function candle(g, x, y, s, S, i) {
    var t = S.t, fl = 0.82 + 0.18 * vn(t * 5 + i * 3, i), sw = (vn(t * 3.5 + i, i + 9) - 0.5) * 2.4;
    var rg = g.createLinearGradient(0, y, 0, y + 34 * s); rg.addColorStop(0, 'rgba(255,196,110,0.26)'); rg.addColorStop(1, 'rgba(255,196,110,0)');
    g.fillStyle = rg; g.beginPath(); g.ellipse(x + sw * 0.3 * s, y + 14 * s, 5 * s, 18 * s * fl, 0, 0, TAU); g.fill();
    glow(g, '#ffb24a', x, y - 36 * s, 90 * s * fl, 0.42);
    var cg = g.createLinearGradient(x - 6 * s, 0, x + 6 * s, 0); cg.addColorStop(0, '#b9a98a'); cg.addColorStop(0.45, '#efe4cb'); cg.addColorStop(1, '#8a7a60');
    g.fillStyle = cg; g.fillRect(x - 6 * s, y - 30 * s, 12 * s, 30 * s);
    g.fillStyle = '#f6ecd4'; g.beginPath(); g.ellipse(x, y - 30 * s, 6 * s, 1.8 * s, 0, 0, TAU); g.fill();
    g.strokeStyle = '#1a120a'; g.lineWidth = mx(0.6, s * 0.8); line(g, x, y - 30 * s, x + sw * 0.2 * s, y - 33 * s);
    var fx = x + sw * s, fy = y - 33 * s, fh2 = 14 * s * fl, fg = g.createRadialGradient(fx, fy - fh2 * 0.35, 0.5, fx, fy - fh2 * 0.35, fh2 * 0.7);
    fg.addColorStop(0, '#fffbe8'); fg.addColorStop(0.4, '#ffd27a'); fg.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = fg; g.beginPath(); g.moveTo(x, fy + 1); g.quadraticCurveTo(fx - 4.5 * s, fy - fh2 * 0.4, fx, fy - fh2); g.quadraticCurveTo(fx + 4.5 * s, fy - fh2 * 0.4, x, fy + 1); g.fill();
    glow(g, '#fff0c0', fx, fy - fh2 * 0.4, 12 * s, 0.7);
  }
  function davidStar(g, cx, cy, r) { var k, a; for (k = 0; k < 2; k++) { g.beginPath(); for (var j = 0; j < 3; j++) { a = -PI / 2 + k * PI + j * TAU / 3; if (j) g.lineTo(cx + cos(a) * r, cy + sin(a) * r); else g.moveTo(cx + cos(a) * r, cy + sin(a) * r); } g.closePath(); g.stroke(); } }
  function scMemorial(g, S) {                        // quiet candles only [R11]
    var p = S.p, nC = int(p.candles, 7, 1, 30), names = bool(p.names), fence = bool(p.fence), star = p.star, i;
    S.look = 'mono';
    if (fence) {
      g.drawImage(skySprite(S, 'night', CH * 0.55), 0, 0);
      ground(g, CH * 0.55, '#3a3d42', '#15171a');
      var hy = CH * 0.55;
      for (i = 0; i < 14; i++) {                              // camp-fence posts, bent tops, wire strands
        var k = i / 13, x = lerp(80, CW + 200, pw(k, 1.25)) + S.par * 20 * k, s = lerp(0.5, 2.6, k * k), by = hy + lerp(4, 150, k);
        g.fillStyle = '#0c0d0f'; g.fillRect(x - 3 * s, by - 90 * s, 6 * s, 90 * s);
        g.beginPath(); g.moveTo(x - 3 * s, by - 90 * s); g.quadraticCurveTo(x - 3 * s, by - 104 * s, x - 18 * s, by - 106 * s); g.lineTo(x - 18 * s, by - 100 * s); g.quadraticCurveTo(x + 3 * s, by - 99 * s, x + 3 * s, by - 88 * s); g.fill();
      }
      g.strokeStyle = 'rgba(20,20,24,0.9)'; g.lineWidth = 1;
      for (i = 0; i < 6; i++) { g.beginPath(); g.moveTo(80, hy + 4 - (15 + i * 12) * 0.5); g.quadraticCurveTo(CW * 0.6, hy + 40 - (15 + i * 12) * 1.2, CW + 200, hy + 150 - (15 + i * 12) * 2.6); g.stroke(); }
      haze(g, hy - 80, hy + 40, '#6a7078', 0, 0.35);
    } else {
      var wall = sp(S, 'mwall' + names, CW, CH, function (x2) {
        x2.fillStyle = '#16130f'; x2.fillRect(0, 0, CW, CH);
        var r = RNG(S.seed + 2), row, col;
        for (row = 0; row < 12; row++) for (col = 0; col < 9; col++) { x2.strokeStyle = 'rgba(0,0,0,0.5)'; x2.lineWidth = 2; x2.strokeRect(col * 110 - (row % 2) * 55, row * 34, 110, 34); }
        if (names) for (row = 0; row < 26; row++) for (col = 0; col < 6; col++) {
          var w = 30 + r() * 60, x0 = 70 + col * 140, y0 = 40 + row * 12;
          x2.fillStyle = 'rgba(0,0,0,0.55)'; x2.fillRect(x0, y0, w, 2.2); x2.fillStyle = 'rgba(255,230,190,0.07)'; x2.fillRect(x0, y0 + 2.2, w, 0.8);
        }
        x2.fillStyle = '#0b0907'; x2.fillRect(0, 360, CW, CH - 360);
      });
      g.drawImage(wall, 0, 0);
      glow(g, '#ffb050', CW / 2, 360, 420, 0.28);
    }
    if (star) {
      var sy = fence ? CH * 0.24 : 120;
      if (star === 'sky') { glow(g, '#e8eef8', CW * 0.7, 70, 30, 0.8); }
      else if (star === 'red' || star === 'soviet') { g.fillStyle = 'rgba(120,30,24,0.8)'; LMstar(g, CW / 2, sy, 36); }
      else { g.strokeStyle = fence ? 'rgba(220,214,200,0.55)' : 'rgba(255,214,150,0.45)'; g.lineWidth = 3; davidStar(g, CW / 2, sy, 38); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; davidStar(g, CW / 2 + 1.5, sy + 1.5, 38); }
    }
    var baseY = fence ? CH - 40 : 420;
    for (i = 0; i < nC; i++) {
      var u = nC === 1 ? 0.5 : i / (nC - 1), z = 0.55 + 0.45 * hash(i, S.seed), cx = lerp(160, CW - 160, u) + (hash(i, S.seed + 1) - 0.5) * 40;
      candle(g, cx + S.par * 30 * z, baseY + (z - 0.75) * 60, 1.2 * z + 0.3, S, i);
    }
    if (fence || bool(p.snow)) snow(g, S, 90, 6, 0.9, '#e8e8e4');
  }
  scMemorial.gentle = 1;

  /* ================================================ SCENE: landing ====== */
  function craftBack(g, x, y, s, hull, rim, S, i) {  // LCVP from astern, ramp raised at the far end
    var t = S.t, bob = sin(t * 2 + i) * 1.5 * s, rl = sin(t * 1.3 + i * 2) * 0.025, k, gr;
    g.save(); g.translate(x, y + bob); g.rotate(rl); g.scale(s, s);
    gr = g.createLinearGradient(0, 4, 0, 44); gr.addColorStop(0, 'rgba(230,232,226,0.3)'); gr.addColorStop(1, 'rgba(230,232,226,0)');   // trailing wake
    g.fillStyle = gr; poly(g, [[-22, 4], [22, 4], [40, 44], [-40, 44]]); g.fill();
    g.strokeStyle = 'rgba(236,236,228,0.22)'; g.lineWidth = 1.2;
    for (k = 0; k < 5; k++) { var wy0 = 8 + ((k * 9 + t * 30) % 36); line(g, -24 - wy0 * 0.4 + hash(k, i) * 8, wy0, 24 + wy0 * 0.4 - hash(k, i + 3) * 8, wy0); }
    g.fillStyle = rim; poly(g, [[-27, -47], [27, -47], [31, -31], [-31, -31]]); g.fill();
    g.fillStyle = mixh(hull, '#000000', 0.25); poly(g, [[-26, -46], [26, -46], [30, -31], [-30, -31]]); g.fill();
    g.strokeStyle = 'rgba(232,234,228,0.42)'; g.lineWidth = 1.6;         // bow spray at the ramp corners
    for (k = -1; k <= 1; k += 2) { var sp3 = 4 + 4 * abs(sin(t * 3 + i + k)); g.beginPath(); g.moveTo(k * 29, -32); g.quadraticCurveTo(k * (34 + sp3), -37 - sp3, k * (40 + sp3), -30); g.stroke(); }
    for (k = 0; k < 2; k++) for (var j = 0; j < 7; j++) {             // helmets over the gunwale
      var hx = -27 + j * 9 + k * 4.5, hy2 = -31 + k * 3;
      g.fillStyle = rim; g.beginPath(); g.ellipse(hx - 0.6, hy2 - 0.8, 4.3, 3.7, 0, PI, TAU); g.fill();
      g.fillStyle = '#15191a'; g.beginPath(); g.ellipse(hx, hy2, 4.2, 3.5, 0, PI, TAU); g.fill();
    }
    g.fillStyle = rim; poly(g, [[-41, -31], [41, -31], [34, 2], [-34, 2]]); g.fill();
    var hg = g.createLinearGradient(-40, 0, 40, 0); hg.addColorStop(0, mixh(hull, '#000000', 0.35)); hg.addColorStop(0.55, hull); hg.addColorStop(1, mixh(hull, '#000000', 0.5));
    g.fillStyle = hg; g.beginPath(); g.moveTo(-40, -29.5); g.lineTo(40, -29.5); g.lineTo(35, 1); g.quadraticCurveTo(0, 9, -35, 1); g.closePath(); g.fill();
    g.fillStyle = 'rgba(236,236,228,0.24)'; g.beginPath(); g.ellipse(0, 4, 34, 2.6, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-37, -12, 74, 2); g.fillRect(-4, -26, 8, 30);
    g.fillStyle = '#15191a'; g.fillRect(22, -45, 9, 16); g.beginPath(); g.ellipse(26.5, -46, 5, 4, 0, PI, TAU); g.fill();
    g.fillStyle = rim; g.fillRect(22, -45, 1.2, 16);
    g.restore();
  }
  function hedgehog(g, x, y, s, rim) {                // Czech hedgehog: three steel beams
    g.lineCap = 'butt';
    for (var k = 0; k < 2; k++) {
      g.strokeStyle = k ? g.fillStyle : rim; g.lineWidth = 2.6 * s; var o = k ? 0 : -0.8;
      line(g, x - 10 * s + o, y, x + 8 * s + o, y - 17 * s); line(g, x + 10 * s + o, y, x - 8 * s + o, y - 17 * s); line(g, x - 2 * s + o, y - 19 * s, x + 2 * s + o, y + 1 * s);
    }
  }
  function scLanding(g, S) {
    var p = S.p, night = bool(p.night), nC = int(p.craft, 5, 0, 16), cliff = bool(p.cliff), jungle = bool(p.jungle), trac = bool(p.tracers), smk = bool(p.smoke), t = S.t, i;
    var sky = night ? 'night' : (jungle ? 'day' : 'grey'), Lg = LIGHT[sky], hy = CH * 0.4, beachY = CH * 0.53;
    var land = night ? '#1e1a16' : (jungle ? '#4a4a36' : '#5a5a54'), hull = night ? '#161b1a' : '#262e2c';
    S.look = night ? 'amber' : (jungle ? 'day' : 'winter');
    g.drawImage(skySprite(S, sky, hy), 0, 0);
    if (night) flares(g, S, 3, S.seed);
    clouds(g, S, { key: 'l' + sky, n: 5, y0: 20, y1: hy * 0.8, lit: Lg.rim, body: mixh(SKY[sky][1], SKY[sky][2], 0.5), shade: SKY[sky][0], alpha: 0.7, wide: true });
    for (i = 0; i < 3; i++) { var sx0 = CW * (0.2 + i * 0.3), sa0 = fr(t / 3.1 + i * 0.4); g.drawImage(shipSprite(S, 'warship', 60, mixh(Lg.far, '#000000', 0.3), null, null, i), sx0 - 34, hy - 30); if (sa0 < 0.08) flash(g, sx0 + 18, hy - 12, 12, 1 - sa0 / 0.08); }
    if (jungle) { g.fillStyle = mixh(Lg.far, '#000000', 0.15); poly(g, [[CW * 0.52, hy + 30], [CW * 0.7, hy - 96], [CW * 0.77, hy - 102], [CW * 0.96, hy + 30]]); g.fill(); }
    if (cliff) {                                                           // headland with strata
      var top = [], k;
      for (k = 0; k <= 10; k++) top.push([k * 46 - 60, hy - 66 + hash(k, S.seed) * 22 + (k > 8 ? (k - 8) * 16 : 0)]);
      var cg = g.createLinearGradient(-60, 0, 470, 0); cg.addColorStop(0, mixh(land, '#000000', 0.45)); cg.addColorStop(1, mixh(land, '#ffffff', 0.08));
      g.fillStyle = cg; g.beginPath(); g.moveTo(-60, beachY - 16); for (k = 0; k < top.length; k++) g.lineTo(top[k][0], top[k][1]);
      g.lineTo(480, beachY - 16); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.4;
      for (k = 0; k < 7; k++) { var yk = hy - 40 + k * 14; g.beginPath(); g.moveTo(-60, yk); g.quadraticCurveTo(200, yk + sin(k) * 8, 440 + k * 5, yk + 6); g.stroke(); }
      g.strokeStyle = night ? '#2a2a1a' : '#3a4a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(top[0][0], top[0][1]); for (k = 1; k < top.length; k++) g.lineTo(top[k][0], top[k][1]); g.stroke();
      g.strokeStyle = Lg.rim; g.globalAlpha = 0.4; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    } else {
      g.fillStyle = land; g.beginPath(); g.moveTo(-60, beachY - 14);
      for (i = 0; i <= 20; i++) g.lineTo(i * 55 - 60, hy + 14 + sin(i * 0.9 + S.seed) * 10);
      g.lineTo(CW + 60, beachY - 14); g.fill();
    }
    if (jungle) { g.strokeStyle = g.fillStyle = Lg.dark; for (i = 0; i < 9; i++) palm(g, i * 118 + 20 + S.par * 12, beachY - 16, 60 + hash(i, S.seed) * 40, (hash(i, 7) - 0.5) * 0.8); }
    g.fillStyle = night ? '#3a3226' : '#a39478'; g.fillRect(-60, beachY - 18, CW + 120, 26);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(-60, beachY - 2, CW + 120, 10);
    g.fillStyle = Lg.dark; for (i = 0; i < 16; i++) hedgehog(g, i * 64 + 16 + S.par * 14, beachY - 2 + (i % 2) * 5, 0.85, Lg.rim);
    if (smk) for (i = 0; i < 5; i++) { g.globalAlpha = 0.7; smoke(g, S, i * 210 + 60, beachY - 6, 60, 90, 7, S.seed + i * 5, night ? 'dark' : 'pale', 1.4); g.globalAlpha = 1; }
    var sc = SEAC[sky] || SEAC.grey;
    var sea = sp(S, 'lsea' + sky, CW, CH, function (x) { var gr = x.createLinearGradient(0, beachY, 0, CH); gr.addColorStop(0, sc[0]); gr.addColorStop(1, sc[1]); x.fillStyle = gr; x.fillRect(0, beachY + 6, CW, CH); });
    g.drawImage(sea, 0, 0);
    g.fillStyle = 'rgba(236,236,226,0.35)'; for (i = 0; i < 3; i++) g.fillRect(-60, beachY + 6 + i * 6 + sin(t + i) * 2, CW + 120, 1.3);
    waves(g, S, beachY + 8, '#e4e8e6', 0.32, null);
    for (i = 0; i < 4; i++) { var sa = fr(t / 1.9 + i * 0.27), key2 = flo(t / 1.9 + i * 0.27);
      splash(g, CW * hash(key2 + i * 9, S.seed), beachY + 40 + hash(i, key2) * 150, 60 + hash(key2, i) * 50, sa / 0.7, night ? '#c8c0b0' : '#e9ebe6'); }
    if (trac) {
      var o = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#ffb060'; g.lineWidth = 1.6; g.beginPath();
      for (i = 0; i < 10; i++) { var ta = fr(t * 1.3 + i * 0.13), tx0 = CW * (0.1 + 0.8 * hash(i, S.seed)), ty0 = hy + 20, tx1 = tx0 + (hash(i, 3) - 0.5) * 300, ty1 = CH;
        var ax = lerp(tx0, tx1, ta), ay = lerp(ty0, ty1, ta); g.moveTo(ax, ay); g.lineTo(ax + (tx1 - tx0) * 0.05, ay + (ty1 - ty0) * 0.05); }
      g.stroke(); g.globalCompositeOperation = o;
    }
    var order = memo(S, 'lorder', function () { var a = [], k2; for (k2 = 0; k2 < nC; k2++) a.push({ u: nC === 1 ? 0.5 : k2 / (nC - 1), z: 0.3 + 0.7 * hash(k2, S.seed + 3) }); a.sort(function (m, n) { return m.z - n.z; }); return a; });
    for (i = 0; i < order.length; i++) {
      var c = order[i], cy = lerp(beachY + 50, CH + 10, c.z) - t * 4 * (0.5 + c.z), cxp = lerp(100, CW - 100, c.u) + (hash(i, 5) - 0.5) * 60 + S.par * 30 * c.z;
      craftBack(g, cxp, cy, 0.7 + c.z * 1.5, hull, Lg.rim, S, i);
    }
  }

  /* ================================================== SCENE: flash ====== */
  // Barefoot Gen protocol [R22]: 0–.28 drained scene · .28–.45 silent white-out
  // · .45–.60 photographic negative · .60–1 drained grey + black rain. No cloud.
  function flashBase(g, S, desert, ruined) {
    var hy = CH * 0.64, i;
    if (desert) {
      g.drawImage(skySprite(S, ruined ? 'grey' : 'dawn', hy), 0, 0);
      g.fillStyle = ruined ? '#5a5a58' : '#2a2a30'; g.beginPath(); g.moveTo(-60, hy);
      for (i = 0; i <= 12; i++) g.lineTo(i * 90 - 60, hy - 30 - sin(i * 1.3 + 2) * 18 - hash(i, 3) * 20);
      g.lineTo(CW + 60, hy); g.fill();
      ground(g, hy, ruined ? '#6e6c68' : '#3a3834', ruined ? '#3e3d3b' : '#1a1918');
      if (!ruined) { g.strokeStyle = '#141416'; g.lineWidth = 1; line(g, CW * 0.52, hy - 2, CW * 0.52, hy - 44); line(g, CW * 0.515, hy - 2, CW * 0.52, hy - 44); line(g, CW * 0.525, hy - 2, CW * 0.52, hy - 44); g.fillStyle = '#141416'; g.fillRect(CW * 0.515, hy - 48, 10, 5); }
    } else {
      g.drawImage(skySprite(S, ruined ? 'grey' : 'day', hy), 0, 0);
      if (!ruined) {
        g.drawImage(skyline(S, 'ff', { base: hy + 8, hmin: 16, hmax: 44, wmin: 18, wmax: 44, col: '#77787a' }), -80, 0);
        g.drawImage(skyline(S, 'fm', { base: hy + 40, hmin: 26, hmax: 70, wmin: 30, wmax: 70, col: '#3c3d3f', rim: '#d6d4cc' }), -80 + S.par * 10, 0);
        g.strokeStyle = 'rgba(240,240,236,0.5)'; g.lineWidth = 1.2; line(g, CW * 0.3, 60, CW * 0.3 + S.tc * 6, 58);
      } else {
        g.drawImage(skyline(S, 'fr', { base: hy + 40, hmin: 6, hmax: 40, wmin: 20, wmax: 60, col: '#2e2e2e', ruins: 1 }), -80 + S.par * 10, 0);
        g.strokeStyle = '#1e1e1e'; for (i = 0; i < 7; i++) bareTree(g, CW * (0.08 + i * 0.14) + hash(i, 5) * 40, hy + 50, 60 + hash(i, 6) * 40, i + 2);
        g.lineWidth = 2; for (i = 0; i < 9; i++) line(g, CW * hash(i, 9), hy + 50, CW * hash(i, 9) + (hash(i, 8) - 0.5) * 10, hy - 20 - hash(i, 7) * 40);
      }
      ground(g, hy + 38, ruined ? '#555552' : '#4a4a46', ruined ? '#2c2c2a' : '#1e1e1c');
    }
  }
  function scFlash(g, S) {
    var desert = bool(S.p.desert), f = S.f, w;
    S.look = 'flash';
    if (f < 0.28) { flashBase(g, S, desert, false); return; }
    if (f < 0.45) {
      flashBase(g, S, desert, false);
      w = sstep(0.28, 0.305, f); g.fillStyle = 'rgba(255,255,255,' + w + ')'; g.fillRect(-80, -80, CW + 160, CH + 160);
      if (f > 0.4) { g.fillStyle = 'rgba(236,236,232,' + (sstep(0.4, 0.45, f) * 0.3) + ')'; g.fillRect(-80, -80, CW + 160, CH + 160); }
      return;
    }
    if (f < 0.6) {
      flashBase(g, S, desert, false);
      var o = g.globalCompositeOperation; g.globalCompositeOperation = 'difference';
      g.fillStyle = '#ffffff'; g.fillRect(-80, -80, CW + 160, CH + 160); g.globalCompositeOperation = o;
      g.fillStyle = 'rgba(255,255,255,' + (1 - sstep(0.45, 0.48, f)) * 0.8 + ')'; g.fillRect(-80, -80, CW + 160, CH + 160);
      return;
    }
    flashBase(g, S, desert, true);
    g.fillStyle = 'rgba(120,120,118,' + (0.35 * (1 - sstep(0.6, 0.75, f))) + ')'; g.fillRect(-80, -80, CW + 160, CH + 160);
    var ra = sstep(0.63, 0.75, f);
    if (desert) snow(g, S, Math.round(220 * ra), 8, 1.5, '#161616');
    else { rain(g, S, Math.round(200 * ra), '#141414', 0.6, 22, 0.06, 380); g.fillStyle = 'rgba(20,20,20,' + (0.12 * ra) + ')'; for (var i = 0; i < 40; i++) g.fillRect(hash(i, 3) * CW, CH * 0.72 + hash(i, 4) * 150, 2, 4 + hash(i, 5) * 10); }
  }
  scFlash.gentle = 1;

  /* =================================================== SCENE: deck ====== */
  function scDeck(g, S) {
    var p = S.p, table = bool(p.table), crowd = bool(p.crowd), nPl = int(p.planes, 0, 0, 40), guns = bool(p.guns), t = S.t, i, hy = CH * 0.42, Lg = LIGHT.grey;
    S.look = 'day';
    g.drawImage(skySprite(S, 'grey', hy), 0, 0);
    clouds(g, S, { key: 'd', n: 6, y0: 20, y1: hy * 0.8, lit: '#dcdad2', body: '#8e8f8c', shade: '#5a5c5c', alpha: 0.8, wide: true });
    for (i = 0; i < nPl; i++) {                                    // mass fly-over in plan view
      var row = i % 5, col = (i / 5) | 0, fx = ((col * 70 + row * 18 + t * 40) % (CW + 300)) - 150, fy = 40 + row * 26 + col % 2 * 8;
      drawPlane(g, planeSprite(S, 'bomber', 30, '#2a2a2a', null, 'plan'), fx, fy, PI / 2, 1, 1, S, 'plan');
    }
    g.drawImage(seaSprite(S, hy, '#8a9294', '#2e383c'), 0, 0);
    haze(g, hy - 16, hy + 4, '#b4b6ae', 0, 0.6);
    for (i = 0; i < 4; i++) { var ss = shipSprite(S, i % 2 ? 'warship' : 'carrier', 70, '#4a4e50', null, null, i); g.drawImage(ss, 60 + i * 230 + S.par * 6 - 39, hy - ss.height * 0.9 + 2); }
    waves(g, S, hy, '#e8ecec', 0.25, null);
    var dg = g.createLinearGradient(0, hy + 40, 0, CH); dg.addColorStop(0, '#8a8274'); dg.addColorStop(1, '#4a443a');
    g.fillStyle = dg; poly(g, [[-40, CH + 10], [CW + 40, CH + 10], [CW * 0.74, hy + 44], [CW * 0.28, hy + 44]]); g.fill();
    g.strokeStyle = 'rgba(40,34,26,0.35)'; g.lineWidth = 1; for (i = -20; i <= 20; i++) line(g, CW * 0.51 + i * 11, hy + 44, CW * 0.5 + i * 58, CH + 10);
    g.strokeStyle = '#1e1e1e'; g.lineWidth = 1.5;
    for (i = 0; i < 8; i++) { var k = i / 7; line(g, lerp(CW * 0.28, -40, k), lerp(hy + 44, CH, k), lerp(CW * 0.28, -40, k), lerp(hy + 30, CH - 60, k)); line(g, lerp(CW * 0.74, CW + 40, k), lerp(hy + 44, CH, k), lerp(CW * 0.74, CW + 40, k), lerp(hy + 30, CH - 60, k)); }
    line(g, CW * 0.28, hy + 30, -40, CH - 60); line(g, CW * 0.74, hy + 30, CW + 40, CH - 60);
    var tx = CW * 0.84 + S.par * 20, bl2 = [[-72, hy - 16, 144, 120], [-52, 150, 104, hy - 150], [-66, 146, 132, 12], [-58, 96, 116, 50], [-66, 92, 132, 10], [-36, 44, 72, 48], [-54, 56, 108, 7], [-5, -34, 10, 80]];
    for (i = 0; i < bl2.length; i++) { g.fillStyle = '#dcdad2'; g.fillRect(tx + bl2[i][0] - 1.6, bl2[i][1] - 1.2, bl2[i][2], bl2[i][3]); }   // rim light
    g.fillStyle = '#2a2c2e'; for (i = 0; i < bl2.length; i++) g.fillRect(tx + bl2[i][0], bl2[i][1], bl2[i][2], bl2[i][3]);
    g.fillStyle = '#16181a'; for (i = 0; i < 9; i++) g.fillRect(tx - 50 + i * 11.5, 104, 7, 5);
    g.fillRect(tx - 34, 2, 68, 3); g.fillRect(tx - 22, -14, 44, 3); g.fillRect(tx - 70, hy + 30, 140, 4);
    g.strokeStyle = '#1e2022'; g.lineWidth = 0.8; line(g, tx, -34, tx - 120, hy + 40); line(g, tx, -34, tx + 110, hy + 40);
    if (crowd) {
      var sail = figSheet(S, 'ds', 34, { kind: 'man', hat: 'sailor', arm: 'still', still: 1 }, '#1e1f22', '#e8e6de');
      for (i = 0; i < 18; i++) drawSheet(g, sail, 0, tx - 64 + (i % 9) * 15, i < 9 ? hy - 16 : 146, i % 2 ? -1 : 1, 1);
      var sail2 = figSheet(S, 'ds2', 70, { kind: 'man', hat: 'sailor', arm: 'still', still: 1 }, '#1a1b1e', '#e8e6de');
      for (i = 0; i < 12; i++) drawSheet(g, sail2, 0, lerp(CW * 0.26, 30, i / 11), lerp(hy + 60, CH - 70, i / 11), 1, 1 + i * 0.05);
    }
    if (table) {
      var cx = CW * 0.5, cy = hy + 118;
      var off = figSheet(S, 'do', 88, { kind: 'off', hat: 'cap', arm: 'still', still: 1 }, '#141516', '#ecebe4');
      var civ = figSheet(S, 'dc', 88, { kind: 'man', hat: 'fed', arm: 'still', still: 1 }, '#141516', '#ecebe4');
      for (i = 0; i < 5; i++) drawSheet(g, i === 2 ? civ : off, 0, cx - 150 + i * 60, cy - 8, i < 2 ? 1 : -1, 1);
      g.fillStyle = '#1f3020'; g.fillRect(cx - 80, cy - 34, 160, 34); g.fillStyle = '#16221a'; g.fillRect(cx - 80, cy, 160, 16);
      g.fillStyle = '#ece4cc'; g.fillRect(cx - 50, cy - 32, 34, 5); g.fillRect(cx + 12, cy - 32, 34, 5);
      g.fillStyle = '#0e0f10'; g.fillRect(cx - 118, cy - 26, 12, 40); g.fillRect(cx + 106, cy - 26, 12, 40);
    }
    if (guns) {                                                                     // foreground turret
      g.save(); g.translate(170 + S.par * 40, CH - 20);
      var tg2 = g.createLinearGradient(0, -90, 0, 24); tg2.addColorStop(0, '#50545a'); tg2.addColorStop(1, '#1c1e20');
      g.fillStyle = '#dedcd4'; poly(g, [[-173, 22], [-141, -89], [119, -89], [161, 22]]); g.fill();
      g.fillStyle = tg2; poly(g, [[-170, 24], [-138, -86], [118, -86], [162, 24]]); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(-138, -86, 256, 5); g.fillStyle = 'rgba(0,0,0,0.3)'; for (i = 0; i < 5; i++) g.fillRect(-120 + i * 55, -60, 2, 80);
      for (i = 0; i < 3; i++) {
        g.save(); g.translate(-72 + i * 66, -62); g.rotate(-0.3);
        g.fillStyle = '#141618'; rrect(g, -8, -12, 34, 24, 7); g.fill();
        var bg2 = g.createLinearGradient(0, -7, 0, 7); bg2.addColorStop(0, '#8a8e92'); bg2.addColorStop(0.3, '#44484c'); bg2.addColorStop(1, '#141618');
        g.fillStyle = bg2; poly(g, [[22, -7.5], [336, -5.5], [336, 5.5], [22, 7.5]]); g.fill(); g.fillStyle = '#0e1012'; g.fillRect(332, -6.5, 9, 13);
        g.restore();
      }
      g.restore();
    }
  }

  /* =================================================== SCENE: noir ====== */
  function scNoir(g, S) {
    var p = S.p, keys = ['desk', 'lamp', 'blinds', 'papers', 'figure'], any = false, i, t = S.t;
    for (i = 0; i < keys.length; i++) if (p[keys[i]] != null) any = true;
    var desk = any ? bool(p.desk) : true, lamp = any ? bool(p.lamp) : true, blinds = any ? bool(p.blinds) : true, papers = any ? bool(p.papers) : true, fig = bool(p.figure);
    S.look = 'night';
    var room = sp(S, 'noir', CW, CH, function (x) {
      x.fillStyle = '#120f0c'; x.fillRect(0, 0, CW, CH);
      var k; x.fillStyle = 'rgba(255,220,180,0.018)'; for (k = 0; k < CW; k += 22) x.fillRect(k, 0, 9, CH);
      var wg = x.createLinearGradient(0, 40, 0, 300); wg.addColorStop(0, '#26395a'); wg.addColorStop(1, '#5a6f92');
      x.fillStyle = wg; x.fillRect(560, 40, 300, 260);
      var r = RNG(S.seed + 4);
      for (k = 0; k < 14; k++) { var bw = 18 + r() * 30, bh = 24 + r() * 60, bx = 560 + r() * 280; x.fillStyle = '#0b0f18'; x.fillRect(bx, 300 - bh, bw, bh);
        x.fillStyle = 'rgba(255,200,120,0.6)'; for (var q = 0; q < 6; q++) if (r() < 0.4) x.fillRect(bx + 3 + r() * (bw - 6), 300 - bh + 6 + r() * (bh - 12), 2, 3); }
      x.fillStyle = '#090705'; x.fillRect(552, 32, 316, 10); x.fillRect(552, 296, 316, 12); x.fillRect(552, 32, 10, 276); x.fillRect(858, 32, 10, 276); x.fillRect(706, 32, 8, 276);
      x.strokeStyle = 'rgba(255,220,170,0.12)'; x.lineWidth = 2; x.strokeRect(120, 90, 220, 150);
      x.fillStyle = 'rgba(200,180,140,0.07)'; x.fillRect(122, 92, 216, 146);
      x.strokeStyle = 'rgba(60,40,20,0.5)'; x.lineWidth = 1; for (k = 0; k < 6; k++) { x.beginPath(); x.moveTo(130, 110 + k * 22); x.bezierCurveTo(180, 100 + k * 25, 250, 130 + k * 18, 330, 112 + k * 21); x.stroke(); }
    });
    g.drawImage(room, 0, 0);
    if (blinds) {                                                   // venetian shafts across the wall [R6]
      g.fillStyle = '#0a0806'; for (i = 0; i < 13; i++) g.fillRect(560, 44 + i * 20, 300, 9);
      var sweep = fr(t / 7), o = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
      for (i = 0; i < 12; i++) {
        var yy = 60 + i * 34 + sin(t * 0.3) * 4;
        g.fillStyle = 'rgba(170,190,225,0.075)'; poly(g, [[0, yy + 120], [560, yy - 20], [560, yy - 8], [0, yy + 142]]); g.fill();
      }
      if (sweep < 0.35) { var sx0 = lerp(-200, CW, sweep / 0.35); g.fillStyle = 'rgba(255,214,150,0.08)'; for (i = 0; i < 8; i++) g.fillRect(sx0 + i * 26, 0, 12, CH); }
      g.globalCompositeOperation = o;
    }
    if (fig) {
      var fs = figSheet(S, 'nf', 250, { kind: 'man', hat: 'fed', arm: 'still', still: 1, lean: 0.03 }, '#050403', '#8ea4c8', 1.8);
      drawSheet(g, fs, 0, 640, 440, -1, 1); wisp(g, S, 616, 226, 100, 3, 'rgba(200,200,210,0.2)');
    }
    if (desk) {
      var dg = g.createLinearGradient(0, 380, 0, CH); dg.addColorStop(0, '#2a1a10'); dg.addColorStop(1, '#0a0604');
      g.fillStyle = dg; poly(g, [[60, 380], [900, 380], [990, CH + 10], [-30, CH + 10]]); g.fill();
      g.fillStyle = 'rgba(255,200,140,0.18)'; g.fillRect(60, 380, 840, 2);
    }
    if (lamp) {
      var lx = 250, ly = 380;
      g.save(); g.globalCompositeOperation = 'lighter';
      var pg = g.createRadialGradient(lx + 40, ly + 50, 10, lx + 60, ly + 60, 250); pg.addColorStop(0, 'rgba(255,196,110,0.5)'); pg.addColorStop(1, 'rgba(255,196,110,0)');
      g.fillStyle = pg; g.fillRect(lx - 300, ly - 60, 720, 300); g.restore();
      beam(g, lx + 10, ly - 88, PI / 2 + 0.25, 200, 26, 140, 0.1, '#ffd08a');
      g.fillStyle = '#6a5a2a'; g.fillRect(lx - 3, ly - 80, 6, 76); g.fillRect(lx - 26, ly - 8, 52, 8);
      g.fillStyle = '#1d4a30'; g.beginPath(); g.moveTo(lx - 56, ly - 76); g.quadraticCurveTo(lx, ly - 118, lx + 56, ly - 76); g.closePath(); g.fill();
      g.fillStyle = 'rgba(120,220,160,0.3)'; g.fillRect(lx - 50, ly - 80, 100, 3);
      glow(g, '#ffe2a8', lx, ly - 70, 40, 0.7);
    }
    if (papers) {
      var ppx = 470, ppy = 440;
      g.save(); g.translate(ppx, ppy); g.rotate(-0.06);
      g.fillStyle = '#cfc2a2'; g.fillRect(-110, -44, 200, 110); g.fillStyle = '#e8dcc0'; g.fillRect(-100, -54, 200, 110);
      g.fillStyle = 'rgba(30,24,16,0.45)'; for (i = 0; i < 9; i++) g.fillRect(-86, -40 + i * 10, 130 + (i * 37 % 40), 2);
      g.save(); g.translate(40, 20); g.rotate(-0.2); g.strokeStyle = 'rgba(160,30,30,0.8)'; g.lineWidth = 2; g.strokeRect(-46, -14, 92, 26);
      g.fillStyle = 'rgba(160,30,30,0.85)'; g.font = "bold 15px 'Courier New', monospace"; g.textBaseline = 'middle'; spacedText(g, LANG === 'tr' ? 'GİZLİ' : 'SECRET', 0, -1, 3, 1); g.textBaseline = 'alphabetic'; g.restore();
      g.fillStyle = '#f2ead8'; g.fillRect(-190, -10, 70, 54); g.fillStyle = '#2a2622'; g.fillRect(-184, -4, 58, 42);
      g.restore();
      g.fillStyle = '#0c0a08'; g.beginPath(); g.ellipse(700, 470, 34, 10, 0, 0, TAU); g.fill();
      g.fillStyle = '#e8dcc0'; g.fillRect(690, 462, 26, 3); glow(g, '#ff8a3a', 716, 463, 6, 0.8);
      wisp(g, S, 716, 460, 140, 7, 'rgba(210,205,200,0.22)');
      g.fillStyle = '#090706'; g.fillRect(790, 430, 60, 34); g.beginPath(); g.ellipse(820, 426, 40, 9, 0, 0, TAU); g.fill(); g.fillRect(806, 400, 28, 20);
    }
    haze(g, 0, CH, '#1a2230', 0.1, 0.02);
  }

  /* ================================================== SCENE: train ====== */
  function loco(g, dark, det, t, night) {        // unit: length 100 facing +x, rail at 0
    var i;
    g.fillStyle = dark; rrect(g, -8, -34, 50, 20, 8); g.fill(); g.fillRect(36, -36, 10, 24);
    g.fillRect(34, -48, 7, 14); g.fillRect(40, -50, 11, 4); g.beginPath(); g.ellipse(18, -36, 6, 5, 0, PI, TAU); g.fill();
    g.fillRect(-26, -46, 22, 36); g.fillRect(-28, -48, 26, 4); g.fillRect(-10, -14, 58, 6); g.fillRect(-50, -32, 22, 22);
    poly(g, [[46, -8], [54, 0], [44, 0]]); g.fill();
    if (night) { g.fillStyle = '#ffb45a'; g.fillRect(-22, -40, 7, 9); glow(g, '#ff9a40', -18, -20, 22, 0.6); }
    g.fillStyle = dark; g.strokeStyle = det; g.lineWidth = 1;
    for (i = 0; i < 3; i++) { g.beginPath(); g.arc(4 + i * 15, -7, 7, 0, TAU); g.fill(); g.stroke(); var a = t * 6 + i; line(g, 4 + i * 15, -7, 4 + i * 15 + cos(a) * 6, -7 + sin(a) * 6); }
    g.lineWidth = 1.6; var ca = t * 6; line(g, 4 + cos(ca) * 4, -7 + sin(ca) * 4, 34 + cos(ca) * 4, -7 + sin(ca) * 4);
    for (i = 0; i < 2; i++) { g.beginPath(); g.arc(-44 + i * 12, -5, 5, 0, TAU); g.fill(); g.stroke(); }
  }
  function carSil(g, grim, dark, det, t, night, k) {
    g.fillStyle = dark; g.fillRect(-48, -34, 96, 26); g.beginPath(); g.moveTo(-48, -34); g.quadraticCurveTo(0, -40, 48, -34); g.fill();
    g.strokeStyle = det; g.lineWidth = 0.8;
    if (grim) { g.strokeRect(-12, -31, 24, 21); g.fillStyle = '#060504'; g.fillRect(28, -30, 10, 6); line(g, 31, -30, 31, -24); line(g, 35, -30, 35, -24); }
    else for (var i = 0; i < 8; i++) { g.fillStyle = night && hash(i, k) > 0.3 ? '#ffc870' : 'rgba(0,0,0,0.4)'; g.fillRect(-42 + i * 11, -30, 7, 8); }
    g.fillStyle = dark; for (var j = 0; j < 4; j++) { g.beginPath(); g.arc([-36, -26, 26, 36][j], -5, 4.6, 0, TAU); g.fill(); g.stroke(); }
    g.fillRect(-48, -9, 96, 3);
  }
  function scTrain(g, S) {
    var p = S.p, grim = bool(p.grim), snowOn = bool(p.snow), dir = num(p.dir, 1) < 0 ? -1 : 1, t = S.t, i;
    var sky = grim ? 'grey' : (snowOn ? 'winter' : 'dusk'), Lg = LIGHT[sky], hy = CH * 0.56, night = false, det = mixh(Lg.dark, Lg.rim, grim ? 0.28 : 0.45);
    S.look = grim ? 'mono' : (snowOn ? 'winter' : 'dusk');   // grim: no people, drained, dim [R11]
    g.drawImage(skySprite(S, sky, hy), 0, 0);
    if (grim) { g.fillStyle = 'rgba(16,17,20,0.5)'; g.fillRect(0, 0, CW, CH); }
    clouds(g, S, { key: 't' + sky, n: 5, y0: 30, y1: hy * 0.7, lit: Lg.rim, body: mixh(SKY[sky][1], SKY[sky][2], 0.5), shade: SKY[sky][0], alpha: grim ? 0.32 : 0.7, wide: true, speed: -6 * dir });
    var far = sp(S, 'thill' + sky, CW + 160, CH, function (x) {
      x.fillStyle = Lg.far; x.beginPath(); x.moveTo(0, CH);
      for (var k = 0; k <= CW + 160; k += 10) x.lineTo(k, hy - 20 - sin(k * 0.008 + S.seed) * 18 - sin(k * 0.021) * 8); x.lineTo(CW + 160, CH); x.fill();
    });
    var off = -(t * 8 * dir) % 160; g.drawImage(far, -80 + ((off % 160) + 160) % 160 - 80, 0);
    haze(g, hy - 50, hy + 20, Lg.haze, 0, 0.45);
    ground(g, hy + 10, snowOn ? (grim ? '#8c9094' : '#d8dbdc') : mixh(Lg.mid, Lg.far, 0.5), snowOn ? (grim ? '#4a4e52' : '#a9aeb2') : Lg.dark);
    if (grim) haze(g, hy - 30, hy + 30, '#a4a6a8', 0, 0.3);
    g.fillStyle = snowOn ? '#3a3f44' : Lg.mid;
    for (i = 0; i < 18; i++) { var tx = ((i * 70 - t * 30 * dir) % (CW + 140) + CW + 140) % (CW + 140) - 70; if (grim) pine(g, tx, hy + 40, 40 + hash(i, S.seed) * 24); else poplar(g, tx, hy + 40, 50 + hash(i, S.seed) * 30); }
    var ry = CH * 0.74;
    g.fillStyle = snowOn ? (grim ? '#5a5e62' : '#9da3a8') : '#1a1512'; poly(g, [[-60, ry + 4], [CW + 60, ry + 4], [CW + 60, ry + 40], [-60, ry + 40]]); g.fill();
    g.strokeStyle = snowOn ? '#5a5f64' : '#3a3028'; g.lineWidth = 2; line(g, -60, ry + 1, CW + 60, ry + 1);
    var trainX = CW * 0.5 + (S.tc - S.d / 2) * 10 * dir, s = 1.5, n = 6;
    for (i = n - 1; i >= 0; i--) {
      var cx = trainX - dir * (i === 0 ? 0 : (60 + (i - 0.5) * 100)) * s;
      g.save(); g.translate(cx, ry); g.scale(dir * s, s);
      if (i === 0) loco(g, Lg.dark, det, t, night); else carSil(g, grim, Lg.dark, det, t, night, i);
      g.restore();
    }
    smoke(g, S, trainX + dir * 52 * s, ry - 76, 34, 220, 12, S.seed, grim ? 'dark' : 'pale', -1.3 * dir);
    g.strokeStyle = snowOn ? '#2c3035' : Lg.dark; g.lineWidth = 3;                    // near telegraph poles
    for (i = 0; i < 3; i++) { var qx = ((i * 420 - t * 140 * dir) % (CW + 400) + CW + 400) % (CW + 400) - 200; line(g, qx, CH + 10, qx, 150); line(g, qx - 24, 170, qx + 24, 170); }
    g.lineWidth = 0.8; line(g, -60, 172, CW + 60, 176);
    if (snowOn) snow(g, S, grim ? 90 : 150, -40 * dir, 1);
  }

  /* ============================================== SCENE: flagraise ====== */
  function scFlagraise(g, S) {
    var p = S.p, hill = bool(p.hill), ruins = bool(p.ruins), n = int(p.n, hill ? 5 : 2, 1, 10), t = S.t, i;
    var code = flagCode(p.flag, hill && ruins ? 'pl' : (hill ? 'us' : (ruins ? 'su' : 'gen')));
    var sky = ruins && !hill ? 'dusk' : 'grey', Lg = LIGHT[sky], hy = CH * 0.72;
    S.look = ruins && !hill ? 'dusk' : 'day';
    g.drawImage(skySprite(S, sky, hy), 0, 0);
    clouds(g, S, { key: 'fr' + sky, n: 6, y0: 20, y1: hy * 0.7, lit: Lg.rim, body: mixh(SKY[sky][1], SKY[sky][2], 0.5), shade: SKY[sky][0], alpha: 0.8, wide: true });
    var bx = CW * 0.46, by;
    if (ruins && !hill) {
      g.drawImage(skyline(S, 'rr', { base: hy + 20, hmin: 20, hmax: 90, wmin: 30, wmax: 80, col: Lg.far, ruins: 1 }), -80 + S.par * 8, 0);
      for (i = 0; i < 3; i++) smoke(g, S, CW * (0.15 + i * 0.3), hy + 10, 50, 300, 10, S.seed + i, 'lit', 0.3);
      var ry = CH * 0.62, dx0 = CW * 0.66, dr = 104, k3;             // burnt-out parliament: skeletal dome, towers, portico
      g.fillStyle = Lg.dark; g.fillRect(dx0 - dr - 6, ry - 62, dr * 2 + 12, 62);
      g.strokeStyle = Lg.dark; g.lineWidth = 3.2;
      for (k3 = -3; k3 <= 3; k3++) { g.beginPath(); g.ellipse(dx0, ry - 62, abs(k3) / 3 * dr + 0.5, dr * 0.8, 0, PI, TAU); g.stroke(); }
      for (k3 = 1; k3 <= 3; k3++) { var yy3 = ry - 62 - dr * 0.8 * k3 / 3.6, rx3 = dr * sqrt(1 - pw(k3 / 3.6, 2)); line(g, dx0 - rx3, yy3, dx0 + rx3, yy3); }
      g.strokeStyle = Lg.rim; g.lineWidth = 1; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(dx0, ry - 62, dr, dr * 0.8, 0, PI * 1.05, PI * 1.5); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = Lg.dark; g.fillRect(-40, ry, CW + 80, CH - ry); g.fillRect(20, ry - 80, 110, 80); g.fillRect(CW - 150, ry - 80, 110, 80);
      g.fillStyle = mixh(Lg.dark, '#ff7a30', 0.2);
      for (i = 0; i < 7; i++) g.fillRect(CW * 0.34 + i * 44, ry + 40, 18, 90);
      for (i = 0; i < 12; i++) if (hash(i, S.seed) > 0.4) g.fillRect(150 + i * 62, ry + 150, 20, 26);
      g.fillStyle = Lg.rim; g.fillRect(-40, ry, CW + 80, 1.5); g.fillRect(20, ry - 80, 110, 1.5); g.fillRect(CW - 150, ry - 80, 110, 1.5);
      poly(g, [[CW * 0.32, ry + 30], [CW * 0.5, ry - 4], [CW * 0.68, ry + 30]]); g.fillStyle = Lg.dark; poly(g, [[CW * 0.32, ry + 32], [CW * 0.5, ry - 2], [CW * 0.68, ry + 32]]); g.fill();
      by = ry; bx = CW * 0.3;
    } else {
      by = CH * 0.62;
      g.fillStyle = Lg.dark; g.beginPath(); g.moveTo(-60, CH + 10); g.lineTo(-60, by + 120);
      g.quadraticCurveTo(bx - 200, by + 20, bx - 60, by + 4); g.lineTo(bx + 90, by + 2); g.quadraticCurveTo(bx + 240, by + 30, CW + 60, by + 150); g.lineTo(CW + 60, CH + 10); g.fill();
      g.strokeStyle = Lg.rim; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-60, by + 120); g.quadraticCurveTo(bx - 200, by + 20, bx - 60, by + 4); g.lineTo(bx + 90, by + 2); g.stroke();
      if (ruins) { g.fillStyle = Lg.dark; for (i = 0; i < 5; i++) { g.fillRect(bx - 250 + i * 34, by - 30 - hash(i, 4) * 40, 20, 70); } poly(g, [[bx - 260, by + 30], [bx - 250, by - 60], [bx - 60, by - 20], [bx - 50, by + 10]]); g.fill(); }
      for (i = 0; i < 12; i++) { var rx0 = bx - 140 + hash(i, 1) * 300, rs0 = 5 + hash(i, 2) * 12; g.fillStyle = Lg.rim; poly(g, [[rx0 - rs0 - 1, by + 4], [rx0 - rs0 * 0.6 - 1, by - rs0 * 0.7 - 1], [rx0 + rs0 * 0.3, by - rs0 - 1], [rx0 + rs0, by + 4]]); g.fill();
        g.fillStyle = Lg.dark; poly(g, [[rx0 - rs0, by + 5], [rx0 - rs0 * 0.6, by - rs0 * 0.7], [rx0 + rs0 * 0.3, by - rs0], [rx0 + rs0 + 1, by + 5]]); g.fill(); }
    }
    var raise = hill ? eio((S.fq - 0.05) / 0.55) : 1, ang = lerp(-0.62, -1.42, raise), pl = hill ? 230 : 180, ptx = bx + cos(ang) * pl, pty = by + sin(ang) * pl;
    g.strokeStyle = Lg.dark; g.lineWidth = 5; line(g, bx, by, ptx, pty); g.strokeStyle = Lg.rim; g.lineWidth = 1; line(g, bx - 2, by, ptx - 2, pty);
    flagCloth(g, code, ptx, pty, 96, 60, S, 0, (1 - raise) * 0.6);
    var hat = code === 'su' ? 'ssh' : (code === 'pl' ? 'brodie' : 'm1');
    var fA = figSheet(S, 'frA', 120, { kind: 'sol', hat: hat, arm: 'up', still: 1, lean: 0.5, pack: 1 }, Lg.dark, Lg.rim);
    var fB = figSheet(S, 'frB', 120, { kind: 'sol', hat: hat, arm: 'up', still: 1, lean: 0.32, pack: 1 }, Lg.dark, Lg.rim);
    for (i = n - 1; i >= 0; i--) {
      var fx = bx - 16 - i * (hill ? 27 : 34), fy = by + 3 + (i % 2) * 2;
      drawSheet(g, i % 2 ? fB : fA, 0, fx, fy, 1, 0.94 + (i % 3) * 0.05);
    }
    if (ruins && !hill) embers(g, S, CW / 2, CH, CW, 400, 26, S.seed);
  }

  /* ================================================== SCENE: tanks ====== */
  function scTanks(g, S) {
    var p = S.p, n = int(p.n, 4, 1, 14), snowOn = bool(p.snow), mud = bool(p.mud), wrecks = bool(p.wrecks), dir = num(p.dir, 1) < 0 ? -1 : 1, t = S.t, i;
    var sky = snowOn ? 'winter' : (mud ? 'grey' : 'dusk'), Lg = LIGHT[sky], hy = CH * 0.5;
    var type = pick(p.type, ['sher', 't34', 'pz', 'tiger'], ['t34', 'sher', 'pz', 'tiger'][(S.seed >> 3) % 4]);
    S.look = snowOn ? 'winter' : (mud ? 'day' : 'dusk');
    g.drawImage(skySprite(S, sky, hy), 0, 0);
    if (sky === 'dusk') sun(g, CW * 0.5 + dir * 260, hy - 40, 24, '#ffb070');
    clouds(g, S, { key: 'tk' + sky, n: 6, y0: 30, y1: hy * 0.7, lit: Lg.rim, body: mixh(SKY[sky][1], SKY[sky][2], 0.5), shade: SKY[sky][0], alpha: 0.75, wide: true });
    g.drawImage(pineRow(S, 'tf' + sky, hy + 4, 10, 26, Lg.far, 12), -80 + S.par * 6, 0);
    for (i = 0; i < 3; i++) { var ea = fr(t / 2.4 + i * 0.37); if (ea < 0.15) flash(g, CW * hash(flo(t / 2.4 + i * 0.37) + i, S.seed), hy - 4, 30, 1 - ea / 0.15); }
    haze(g, hy - 40, hy + 30, Lg.haze, 0, 0.45);
    var gt = snowOn ? '#dfe2e3' : (mud ? '#4a4034' : '#6a4a2c'), gb = snowOn ? '#aab0b4' : (mud ? '#1e1812' : '#241810');
    ground(g, hy + 8, gt, gb);
    g.strokeStyle = mud ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.15)'; g.lineWidth = 2;
    for (i = 0; i < 10; i++) { var yy = hy + 20 + pw(i / 10, 1.6) * (CH - hy); g.beginPath(); g.moveTo(-60, yy); g.quadraticCurveTo(CW / 2, yy + 6 * sin(i), CW + 60, yy - 4); g.stroke(); }
    if (mud) { g.fillStyle = 'rgba(160,168,170,0.25)'; for (i = 0; i < 8; i++) { g.beginPath(); g.ellipse(hash(i, S.seed) * CW, hy + 60 + hash(i, 3) * 200, 40 + hash(i, 4) * 60, 5, 0, 0, TAU); g.fill(); } }
    if (wrecks) for (i = 0; i < 2; i++) {
      var wx = CW * (0.25 + i * 0.45) + S.par * 16, wy = hy + 70 + i * 20;
      drawSheet(g, tankSheet(S, type === 't34' ? 'pz' : 't34', 110, Lg.dark, null, Lg.rim, 1), 0, wx, wy, i ? -1 : 1, 1);
      fire(g, S, wx, wy - 30, 34, 26, S.seed + i * 9, { sh: 260, sn: 10, en: 10 });
    }
    for (i = 0; i < n; i++) {
      var z = n === 1 ? 0.8 : 0.3 + 0.7 * (i / (n - 1)), Lp = Math.round(lerp(70, 230, z * z) / 4) * 4, spd = 10 + z * 14;
      var tx = ((CW * hash(i, S.seed + 2) + dir * t * spd) % (CW + 400) + CW + 400) % (CW + 400) - 200, ty = hy + lerp(36, 200, z);
      smoke(g, S, tx - dir * Lp * 0.48, ty - Lp * 0.2, Lp * 0.18, Lp * 0.6, 6, S.seed + i, snowOn ? 'pale' : 'dark', -0.8 * dir);
      drawSheet(g, tankSheet(S, type, Lp, Lg.dark, Lg.det, Lg.rim), t * 3 * dir, tx, ty, dir, 1);
      if (mud || !snowOn) { g.fillStyle = mud ? 'rgba(30,24,18,0.7)' : 'rgba(180,150,110,0.4)'; for (var k = 0; k < 4; k++) { var ma = fr(t * 2 + k * 0.25 + i); g.fillRect(tx - dir * (Lp * 0.4 + ma * 30), ty - ma * 16 + ma * ma * 20, 3, 3); } }
      var ga = fr(t / 3.1 + i * 0.29); if (ga < 0.07) flash(g, tx + dir * Lp * 0.66, ty - Lp * 0.41, Lp * 0.1, 1 - ga / 0.07);
    }
    if (snowOn) snow(g, S, 130, 20, 1.1);
    if (mud) rain(g, S, 120, '#b8c0c4', 0.22, 16, 0.12);
  }

  /* ============================================== SCENE: barricade ====== */
  function scBarricade(g, S) {
    var p = S.p, fires = bool(p.fires), n = int(p.n, 6, 1, 16), ruins = bool(p.ruins), t = S.t, i, vpx = CW * 0.5, vpy = CH * 0.44;
    var Lg = fires ? LIGHT.fire : LIGHT.night;
    S.look = fires ? 'fire' : 'night';
    g.drawImage(skySprite(S, fires ? 'red' : 'night', vpy + 40), 0, 0);
    if (fires) glow(g, '#ff6a24', vpx, vpy, 360, 0.5);
    var fac = sp(S, 'fac' + ruins + fires, CW, CH, function (x) {
      var side, k, r = RNG(S.seed + 12);
      for (side = -1; side <= 1; side += 2) {
        var ex = side < 0 ? 0 : CW, top0 = ruins ? 60 : 10;
        x.fillStyle = fires ? '#140907' : '#0a0b0e';
        x.beginPath(); x.moveTo(ex, CH); x.lineTo(ex, top0);
        for (k = 1; k <= 8; k++) { var u = k / 8, xx = lerp(ex, vpx + side * 70, u), yy = lerp(top0, vpy - 40, u) + (ruins ? (r() - 0.3) * 60 * (1 - u) : 0); x.lineTo(xx, yy); }
        x.lineTo(vpx + side * 70, vpy + 60); x.lineTo(ex, CH); x.closePath(); x.fill();
        for (k = 0; k < 7; k++) for (var row = 0; row < 7; row++) {
          var u2 = (k + 0.3) / 8, wx = lerp(ex, vpx + side * 70, u2), wy = lerp(top0 + 40, vpy - 30, u2) + row * lerp(58, 12, u2), ww = lerp(34, 6, u2) * 0.6, wh = lerp(46, 9, u2) * 0.6;
          if (wy > lerp(CH - 60, vpy + 50, u2)) continue;
          var hv = r(); x.fillStyle = ruins && hv < 0.35 ? (fires ? '#ff7a32' : '#3a4a66') : (hv < 0.15 ? '#c88a4a' : '#050404');
          x.globalAlpha = ruins && hv < 0.35 ? 0.85 : 1; x.fillRect(wx - (side < 0 ? 0 : ww), wy, ww, wh); x.globalAlpha = 1;
        }
      }
      var sg = x.createLinearGradient(0, vpy, 0, CH); sg.addColorStop(0, fires ? '#2a1410' : '#11131a'); sg.addColorStop(1, '#050404');
      x.fillStyle = sg; poly(x, [[vpx - 70, vpy + 60], [vpx + 70, vpy + 60], [CW + 200, CH], [-200, CH]]); x.fill();
      x.strokeStyle = 'rgba(255,200,140,0.06)'; for (k = 0; k < 16; k++) { var yy2 = vpy + 60 + pw(k / 16, 2) * (CH - vpy - 60); line(x, 0, yy2, CW, yy2); }
    });
    g.drawImage(fac, 0, 0);
    if (fires) {
      fire(g, S, vpx - 170, vpy + 90, 60, 50, S.seed + 1, { sh: 300, sn: 10, en: 14 });
      fire(g, S, vpx + 200, vpy + 120, 80, 60, S.seed + 2, { sh: 320, sn: 10, en: 14 });
      smoke(g, S, vpx, vpy + 40, 80, 300, 10, S.seed + 3, 'lit', 0.2);
    }
    var by = CH * 0.78;                                                // the barricade heap
    var heap = sp(S, 'heap' + fires, CW + 120, 220, function (x, w, h) {   // cobbles, sandbags, beams, a cart wheel
      var r = RNG(S.seed + 30), k, top = [];
      for (k = 0; k <= 30; k++) top.push([k * w / 30, 84 + sin(k * 0.55) * 14 + r() * 16 - (k > 10 && k < 20 ? 22 : 0)]);
      x.lineWidth = 6; x.strokeStyle = Lg.dark; line(x, w * 0.2, 40, w * 0.34, 130); line(x, w * 0.66, 34, w * 0.58, 140); line(x, w * 0.45, 50, w * 0.52, 120);
      x.lineWidth = 4; x.beginPath(); x.arc(w * 0.8, 84, 34, 0, TAU); x.stroke(); x.lineWidth = 2.5; for (k = 0; k < 10; k++) line(x, w * 0.8, 84, w * 0.8 + cos(k * 0.63) * 34, 84 + sin(k * 0.63) * 34);
      x.fillStyle = Lg.dark; x.beginPath(); x.moveTo(0, h); for (k = 0; k < top.length; k++) x.lineTo(top[k][0], top[k][1]); x.lineTo(w, h); x.closePath(); x.fill();
      x.strokeStyle = Lg.rim; x.globalAlpha = 0.85; x.lineWidth = 1.6; x.beginPath(); x.moveTo(top[0][0], top[0][1]); for (k = 1; k < top.length; k++) x.lineTo(top[k][0], top[k][1]); x.stroke();
      x.strokeStyle = Lg.rim; x.globalAlpha = 0.6; x.lineWidth = 1.2; line(x, w * 0.2 - 2, 40, w * 0.34 - 2, 130); line(x, w * 0.66 - 2, 34, w * 0.58 - 2, 140); x.beginPath(); x.arc(w * 0.8, 84, 35.5, PI * 1.1, PI * 1.7); x.stroke();
      for (k = 0; k < 26; k++) {                                        // sandbags & cobbles along the crest, top-lit
        var bx0 = r() * w, i0 = Math.min(29, (bx0 / w * 30) | 0), by0 = top[i0][1] + 4 + r() * 22, bw0 = 10 + r() * 14;
        x.globalAlpha = 1; x.fillStyle = Lg.dark; rrect(x, bx0, by0, bw0, 7, 3); x.fill();
        x.globalAlpha = 0.45; x.fillStyle = Lg.rim; x.fillRect(bx0 + 2, by0, bw0 - 4, 1.2);
      }
      x.globalAlpha = 1;
    });
    glow(g, '#ff7a30', vpx, by - 70, 460, fires ? 0.42 : 0.2);                // backlight so the heap reads [R13]
    var fsA = figSheet(S, 'ba', 110, { kind: 'sol', hat: 'ssh', gun: 4, crouch: 1, still: 1 }, Lg.dark, Lg.rim);
    var fsB = figSheet(S, 'bb', 120, { kind: 'man', hat: 'cap', gun: 2, still: 1, lean: -0.05 }, Lg.dark, Lg.rim);
    for (i = 0; i < n; i++) {
      var fx = CW * (0.12 + 0.76 * (n === 1 ? 0.5 : i / (n - 1))) + S.par * 26, dirf = i % 3 === 2 ? -1 : 1;
      drawSheet(g, i % 2 ? fsB : fsA, 0, fx, by - 20 + (i % 2) * 6 + sin(t * 1.4 + i) * 0.6, dirf, 1);
      if (fires && hash(i + flo(t * 3), S.seed) > 0.8) flash(g, fx + dirf * 42, by - 90, 12, 0.9);
    }
    g.drawImage(heap, -60 + S.par * 30, by - 128);
    if (p.flags) {
      var fcode = arr(p.flags).length ? flagCode(arr(p.flags)[0], 'pl') : 'pl', fpx = CW * 0.54 + S.par * 30;
      g.strokeStyle = Lg.dark; g.lineWidth = 4; line(g, fpx, by - 20, fpx - 12, by - 250); flagCloth(g, fcode, fpx - 12, by - 250, 90, 56, S, 2);
    }
    embers(g, S, CW / 2, CH, CW, 420, fires ? 36 : 10, S.seed + 5);
    haze(g, by - 60, CH, '#000000', 0, 0.35);
  }

  /* ================================================ SCENE: factory ====== */
  function sparks(g, S, x, y, n, seed) {
    var i, t = S.t, o = g.globalCompositeOperation, fl = hash(flo(t * 12), seed);
    glow(g, '#cfe4ff', x, y, 50 + fl * 30, 0.5 + fl * 0.4); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = '#ffd27a'; g.lineWidth = 1.2; g.beginPath();
    for (i = 0; i < n; i++) {
      var a = fr(t * 1.8 + i / n), vx = (hash(i, seed) - 0.5) * 140, vy = -60 - hash(i, seed + 1) * 90;
      var sx = x + vx * a, sy = y + vy * a + 260 * a * a;
      g.moveTo(sx, sy); g.lineTo(sx - vx * 0.03, sy - (vy + 520 * a) * 0.03);
    }
    g.stroke(); g.globalCompositeOperation = o;
  }
  function scFactory(g, S) {        // default line = shells (assembly staging only; tone of Der Fuehrer's Face rejected) [R23]
    var p = S.p, planes = bool(p.planes), tanks = bool(p.tanks), women = bool(p.women), spk = bool(p.sparks, true), t = S.t, i, vpx = CW * 0.5, vpy = CH * 0.42;
    S.look = 'lamp';
    var hall = sp(S, 'hall', CW, CH, function (x) {
      x.fillStyle = '#17120d'; x.fillRect(0, 0, CW, CH);
      var k, j, wg = x.createLinearGradient(0, 70, 0, 250); wg.addColorStop(0, '#8d8c80'); wg.addColorStop(1, '#4a4a42');
      for (k = 0; k < 6; k++) { x.fillStyle = wg; x.fillRect(70 + k * 145, 70, 110, 180); x.fillStyle = '#0d0a08'; for (j = 1; j < 4; j++) { x.fillRect(70 + k * 145 + j * 27.5, 70, 3, 180); x.fillRect(70 + k * 145, 70 + j * 45, 110, 3); } }
      x.strokeStyle = '#0a0806'; x.lineWidth = 4;
      for (k = 0; k < 9; k++) { x.beginPath(); x.moveTo(k * 120 - 20, 60); x.lineTo(k * 120 + 40, 0); x.lineTo(k * 120 + 100, 60); x.stroke(); x.lineWidth = 1.5; for (j = 0; j < 4; j++) line(x, k * 120 - 20 + j * 15, 60 - j * 15, k * 120 + 10 + j * 15, 60); x.lineWidth = 4; }
      x.fillStyle = '#0a0806'; x.fillRect(0, 56, CW, 8);
      var fg = x.createLinearGradient(0, 270, 0, CH); fg.addColorStop(0, '#2a2218'); fg.addColorStop(1, '#0c0906'); x.fillStyle = fg; x.fillRect(0, 270, CW, CH - 270);
      x.strokeStyle = 'rgba(255,220,160,0.05)'; for (k = -14; k < 15; k++) line(x, vpx + k * 20, 270, vpx + k * 110, CH);
    });
    g.drawImage(hall, 0, 0);
    for (i = 0; i < 4; i++) beam(g, 140 + i * 220, 60, 1.25 + i * 0.03, 480, 26, 90, 0.07, '#f4e8c8');
    var cr = 200 + sin(t * 0.25) * 260;                                      // gantry crane
    g.fillStyle = '#0c0a08'; g.fillRect(-40, 92, CW + 80, 12); g.fillRect(cr - 30, 100, 60, 18); g.fillRect(cr - 1, 118, 2, 90); g.fillRect(cr - 10, 206, 20, 6);
    for (i = 0; i < 5; i++) { var lx = 100 + i * 190; g.strokeStyle = '#0c0a08'; g.lineWidth = 1; line(g, lx, 64, lx, 150); g.fillStyle = '#1e1a14'; g.beginPath(); g.moveTo(lx - 22, 162); g.lineTo(lx, 148); g.lineTo(lx + 22, 162); g.fill(); glow(g, '#ffd08a', lx, 168, 70, 0.4); }
    if (!planes && !tanks) {                                                  // endless shell line
      for (i = 0; i < 16; i++) {
        var u = fr(i / 16 + t * 0.03), sx = lerp(80, CW - 60, u), sy = lerp(470, 330, u), ss = lerp(1.4, 0.6, u);
        g.fillStyle = '#b08a4a'; g.beginPath(); g.moveTo(sx - 6 * ss, sy); g.lineTo(sx - 6 * ss, sy - 26 * ss); g.quadraticCurveTo(sx, sy - 44 * ss, sx + 6 * ss, sy - 26 * ss); g.lineTo(sx + 6 * ss, sy); g.fill();
        g.fillStyle = 'rgba(255,230,180,0.35)'; g.fillRect(sx - 4 * ss, sy - 30 * ss, 2 * ss, 26 * ss);
      }
      g.fillStyle = '#0c0a08'; poly(g, [[60, 474], [CW - 40, 334], [CW - 40, 340], [60, 486]]); g.fill();
    }
    if (planes) for (i = 0; i < 4; i++) {
      var pz = i / 4, pxx = lerp(CW * 0.66, CW * 0.2, pz) + S.par * 20 * (1 - pz), pyy = lerp(300, 450, 1 - pz), ps = lerp(0.55, 1.2, 1 - pz);
      drawPlane(g, planeSprite(S, 'bomber', 220, '#302c26', '#f0dcae', 'side'), pxx, pyy, 0, -1, ps, S, 'side');
      g.strokeStyle = '#0c0a08'; g.lineWidth = 2; line(g, pxx - 40 * ps, pyy + 20 * ps, pxx - 40 * ps, pyy + 60 * ps); line(g, pxx + 40 * ps, pyy + 20 * ps, pxx + 40 * ps, pyy + 60 * ps);
    }
    if (tanks) for (i = 0; i < 4; i++) {
      var tz = i / 4, txx = lerp(CW * 0.4, CW * 0.86, 1 - tz) + t * 3 - 20, tyy = lerp(330, 500, 1 - tz), tl = Math.round(lerp(80, 220, (1 - tz) * (1 - tz)) / 4) * 4;
      drawSheet(g, tankSheet(S, 't34', tl, '#2a2620', '#a8927a', '#f0d49c'), 0, txx, tyy, 1, 1);
    }
    var wk = figSheet(S, 'wk' + women, 120, { kind: women ? 'man' : 'man', hat: women ? 'scarf' : 'cap', arm: 'rivet', still: 1 }, '#0e0b08', '#ffcf8a');
    for (i = 0; i < 5; i++) { var wx = 120 + i * 180 + S.par * 30, wy = 470 + (i % 2) * 30; drawSheet(g, wk, t * 1.5 + i * 0.3, wx, wy, i % 2 ? -1 : 1, 1 + (i % 2) * 0.15); }
    if (spk) { sparks(g, S, 260, 400, 26, S.seed); sparks(g, S, 640, 360, 20, S.seed + 7); if (planes || tanks) sparks(g, S, 470, 330, 16, S.seed + 3); }
    haze(g, 60, CH, '#6a5a44', 0.08, 0.2);
  }

  /* ======================================================= registry ===== */
  var SCENES = {
    title: scTitle, city: scCity, map: scMap, conf: scConf, naval: scNaval, desert: scDesert, winter: scWinter,
    air: scAir, radio: scRadio, march: scMarch, memorial: scMemorial, landing: scLanding, flash: scFlash,
    deck: scDeck, noir: scNoir, train: scTrain, flagraise: scFlagraise, tanks: scTanks, barricade: scBarricade, factory: scFactory
  };
  (function () {                                   // saturation of each look (for the no-filter fallback)
    var k, m;
    for (k in LOOKS) if (LOOKS.hasOwnProperty(k)) {
      m = /grayscale\(([\d.]+)\)/.exec(LOOKS[k].f); LOOKS[k].sat = m ? 1 - (+m[1]) : 1;
      m = /saturate\(([\d.]+)\)/.exec(LOOKS[k].f); if (m) LOOKS[k].sat *= +m[1];
    }
  })();

  /* ============================================ speaker convention ===== */
  // "CHURCHILL: “…”" → who + line. First word ALL-CAPS (Turkish letters, Mc/Mac
  // prefix tolerated) of ≥2 letters, or a fully upper-case head. Clock times
  // (17:00) and lower-case narration never split.
  function lettersOf(s) { return s.replace(/[^A-Za-zÀ-ɏ]/g, ''); }
  function isUpper(s) { var l = lettersOf(s); return l.length > 0 && l === l.toUpperCase() && l !== l.toLowerCase(); }
  function splitSpeaker(s) {
    s = String(s == null ? '' : s);
    var re = /:/g, m, head, rest, h, first, fl;
    while ((m = re.exec(s))) {
      head = s.slice(0, m.index); rest = s.slice(m.index + 1);
      if (/\d\s*$/.test(head) && /^\s*\d/.test(rest)) continue;
      if (head.length > 72 || /[“"«„‘]/.test(head)) return null;
      h = head.replace(/^\s+|\s+$/g, '');
      if (!h || !/^[A-Za-zÀ-ɏ]/.test(h)) return null;
      first = h.split(/[\s,]+/)[0].replace(/^(Mc|Mac)(?=[A-ZÀ-ÞİŞĞ])/, '');
      fl = lettersOf(first);
      if (isUpper(first) && (fl.length >= 2 || isUpper(h))) {
        rest = rest.replace(/^\s+/, '');
        return rest ? { who: h, line: rest } : null;
      }
      return null;
    }
    return null;
  }

  /* ================================================= player state ===== */
  var ST = null, UI = null, RAF = 0, G = null, BUF = null, BX = null, SM = null, SMX = null, GRAINP = null;
  // adaptive quality for slow devices during real playback (never under automation): 1 = no halation, 2 = no filter pass [R12]
  var QUAL = 0, QN = 0, QACC = 0, AUTOQ = !(W.navigator && W.navigator.webdriver);
  function clockMs() { return (W.performance && W.performance.now) ? W.performance.now() : +new Date(); }
  function govern(ms) { if (!AUTOQ || QUAL >= 2) return; QN++; QACC += ms; if (QN >= 45) { if (QACC / QN > 22) QUAL++; QN = 0; QACC = 0; } }
  function prepShots(film) {
    var src = arr(film.shots), out = [], at = 0, i, s, d, subs, j, q, sa, name;
    for (i = 0; i < src.length; i++) {
      s = src[i]; if (!s || typeof s !== 'object') continue;
      d = num(s.d, 5, 1, 30); subs = []; sa = arr(s.sub);
      for (j = 0; j < sa.length; j++) { q = sa[j]; if (q && q.length >= 2 && q[1] != null) subs.push([num(q[0], 0, 0, 0.999), q[1]]); }
      subs.sort(function (a, b) { return a[0] - b[0]; });
      name = typeof s.s === 'string' ? s.s : 'noir';
      out.push({ name: name, p: (s.p && typeof s.p === 'object') ? s.p : {}, d: d, at: at, sub: subs });
      at += d;
    }
    out.push({ name: 'title', p: { end: true }, d: 3.6, at: at, sub: [], fin: true });
    return { shots: out, dur: at + 3.6 };
  }
  function sceneFn(name) { var f = SCENES.hasOwnProperty(name) ? SCENES[name] : null; return typeof f === 'function' ? f : SCENES.noir; }
  function shotAt(t) { var i, sh = ST.shots; for (i = sh.length - 1; i > 0; i--) if (t >= sh[i].at) return i; return 0; }
  // per-shot state: seeded Ken Burns camera [R4], sprite cache [R12]
  function shotState(i) {
    var S = ST.states[i]; if (S) return S;
    var sh = ST.shots[i], seed = shash(ST.key + ':' + i + ':' + sh.name), r = RNG(seed), fn = sceneFn(sh.name), gentle = !!(fn.gentle || sh.fin);
    var z0 = gentle ? 1.0 + r() * 0.012 : 1.04 + r() * 0.03, z1 = z0 + (gentle ? 0.022 + r() * 0.016 : 0.05 + r() * 0.06), tmp;
    if (!gentle && r() < 0.25) { tmp = z0; z0 = z1; z1 = tmp; }
    var zm = mn(z0, z1), lx = (CW - CW / zm) / 2, ly = (CH - CH / zm) / 2;
    var cam = { z0: z0, z1: z1, x0: (r() - 0.5) * 1.6 * lx, y0: (r() - 0.5) * 1.2 * ly, x1: (r() - 0.5) * 1.6 * lx, y1: (r() - 0.5) * 1.2 * ly };
    var focus = null; try { focus = fn.focus ? fn.focus(sh.p) : null; } catch (e) { focus = null; }
    if (focus) { cam.x1 = (0.5 - focus[0]) * CW; cam.y1 = (0.5 - focus[1]) * CH; }
    S = { p: sh.p, seed: seed, C: { __list: [] }, idx: i, key: ST.key, fin: !!sh.fin, d: sh.d, reel: ST.reel, filmTitle: ST.title, cam: cam,
      t: 0, tc: 0, f: 0, fq: 0, par: 0, look: 'night', hair: hash(i, seed % 997) < 0.3 };
    ST.states[i] = S; return S;
  }
  function freeState(S) { var l = S.C.__list, k; for (k = 0; k < l.length; k++) freec(l[k]); S.C = { __list: [] }; }
  function evict(i) { var k; for (k in ST.states) if (ST.states.hasOwnProperty(k) && abs(k - i) > 1) { freeState(ST.states[k]); delete ST.states[k]; } }
  function freeAll() { var k; if (!ST) return; for (k in ST.states) if (ST.states.hasOwnProperty(k)) freeState(ST.states[k]); ST.states = {}; }
  function unwind(g) {
    var k; for (k = 0; k < 40; k++) g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (HAS_FILTER) g.filter = 'none'; g.shadowBlur = 0; g.shadowColor = 'rgba(0,0,0,0)';
    if (g.setLineDash) g.setLineDash([]);
  }

  /* ======================================== film-print pipeline [R1] ==== */
  function draw() {
    var g = G, T = ST.t, i = shotAt(T), sh = ST.shots[i], lt = clamp(T - sh.at, 0, sh.d), S = shotState(i), fn = sceneFn(sh.name);
    LANG = ST.lang;
    if (ST.cur !== i) { evict(i); ST.cur = i; }
    S.tc = lt; S.t = flo(lt * 12) / 12; S.f = clamp(lt / S.d, 0, 1); S.fq = clamp(S.t / S.d, 0, 1);   // two clocks [R3]
    var e = eio(S.f), cam = S.cam, z = lerp(cam.z0, cam.z1, e);
    S.par = (e - 0.5) * (cam.x1 >= cam.x0 ? 1 : -1);
    var lx = mx(0, (CW - CW / z) / 2 - 1.5), ly = mx(0, (CH - CH / z) / 2 - 1.5);
    var cx = clamp(lerp(cam.x0, cam.x1, e), -lx, lx), cy = clamp(lerp(cam.y0, cam.y1, e), -ly, ly);
    var w12 = flo(T * 12), wx = REDUCED ? 0 : (hash(w12, 71) - 0.5) * 1.8 + sin(T * 1.7) * 0.3, wy = REDUCED ? 0 : (hash(w12, 72) - 0.5) * 1.8;
    var cut = (i > 0 && lt < 2 / 24) ? (lt < 1 / 24 ? 2 : 1) : 0;
    unwind(g); g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
    g.save(); g.translate(CW / 2 + wx, CH / 2 + wy + (cut === 2 ? 8 : 0)); g.scale(z, z); g.translate(-CW / 2 + cx, -CH / 2 + cy);
    try { fn(g, S); g.restore(); }
    catch (err) {
      ST.errors++; ST.lastError = sh.name + ': ' + (err && err.message);
      unwind(g); g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
      try { g.save(); g.translate(CW / 2, CH / 2); g.scale(z, z); g.translate(-CW / 2, -CH / 2); SCENES.noir(g, S); } catch (e2) { /* black frame */ }
      unwind(g);
    }
    try { post(g, S, lt, cut); } catch (e3) { unwind(g); }
  }
  function post(g, S, lt, cut) {
    var look = LOOKS[S.look] || LOOKS.night, T = ST.t, fi = flo(T * 24), k;
    unwind(g);
    if (HAS_FILTER && QUAL < 2) {                       // [R2] full-frame grade
      BX.globalCompositeOperation = 'copy'; BX.drawImage(G.canvas, 0, 0);
      g.filter = look.f; g.drawImage(BUF, 0, 0); g.filter = 'none';
    } else if (HAS_BLEND && look.sat < 1) {
      g.globalCompositeOperation = 'saturation'; g.globalAlpha = 1 - look.sat; g.fillStyle = '#808080'; g.fillRect(0, 0, CW, CH);
    }
    g.globalCompositeOperation = HAS_BLEND ? 'multiply' : 'source-over'; g.globalAlpha = HAS_BLEND ? look.ma : look.ma * 0.25; g.fillStyle = look.mul; g.fillRect(0, 0, CW, CH);
    if (HAS_BLEND) { g.globalCompositeOperation = 'screen'; g.globalAlpha = look.la; g.fillStyle = look.lift; g.fillRect(0, 0, CW, CH); }
    if (HAS_FILTER && HAS_BLEND && QUAL < 1) {          // halation around highlights
      SMX.globalCompositeOperation = 'copy'; SMX.filter = 'contrast(2.4) brightness(0.95) blur(2.2px)'; SMX.drawImage(G.canvas, 0, 0, 240, 135); SMX.filter = 'none';
      SMX.globalCompositeOperation = 'multiply'; SMX.fillStyle = look.halo; SMX.fillRect(0, 0, 240, 135);
      g.globalCompositeOperation = 'screen'; g.globalAlpha = look.ha; g.drawImage(SM, 0, 0, CW, CH);
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(vignetteSprite(), 0, 0);
    if (HAS_BLEND) {
      var mt = mottleTiles(), m3 = flo(T * 3);            // low-frequency mottle
      g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.3;
      g.drawImage(mt[m3 % mt.length], -24 + hash(m3, 5) * 24, -14 + hash(m3, 6) * 14, CW + 48, CH + 28);
      var gi = fi % GRAINP.length, ox = flo(hash(fi, 11) * 256), oy = flo(hash(fi, 12) * 256);   // silver grain @24fps
      g.globalAlpha = look.grain; g.fillStyle = GRAINP[gi]; g.save(); g.translate(-ox, -oy); g.fillRect(ox, oy, CW, CH); g.restore();
    }
    var fl = (hash(fi, 21) - 0.5) * 0.08 + sin(T * 2.3) * 0.015 + (hash(flo(T * 4), 22) > 0.94 ? 0.06 : 0);   // projector flicker
    if (REDUCED) fl *= 0.4;
    g.globalAlpha = 1;
    if (fl > 0) { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,' + fl.toFixed(3) + ')'; }
    else { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,244,222,' + (-fl * 0.5).toFixed(3) + ')'; }
    g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = 'source-over';
    var ds = dustSprites(), nd = 2 + flo(hash(fi, 31) * 4) + (cut ? 7 : 0), q;          // restored, not ruined: sparse dust [R14]
    for (k = 0; k < nd; k++) {
      q = fi * 7 + k; var di = flo(hash(q, 32) * ds.length), dz = 0.45 + hash(q, 35) * 1.1;
      g.globalAlpha = 0.45 + hash(q, 36) * 0.5; g.save(); g.translate(hash(q, 33) * CW, hash(q, 34) * CH); g.rotate(hash(q, 37) * TAU);
      g.drawImage(ds[di], -24 * dz, -24 * dz, 48 * dz, 48 * dz); g.restore();
    }
    var seg = flo(T / 0.7), sx;                                                        // hairline scratch
    if (hash(seg, 41) < 0.33) { sx = hash(seg, 42) * CW + (T - seg * 0.7) * 24 * (hash(seg, 43) - 0.5); g.globalAlpha = 0.3; g.fillStyle = hash(seg, 44) < 0.7 ? '#0b0906' : '#f4ecd8'; g.fillRect(sx, 0, 1, CH); }
    var seg2 = flo(T / 1.9);                                                           // emulsion scratch
    if (hash(seg2, 51) < 0.16) {
      var ex = hash(seg2, 52) * CW, y0 = hash(seg2, 53) * CH * 0.5, y1 = y0 + CH * (0.3 + hash(seg2, 54) * 0.5);
      g.globalAlpha = 0.5; g.strokeStyle = '#eef6e4'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ex, y0);
      for (k = 1; k <= 10; k++) g.lineTo(ex + sin(k * 1.3 + seg2) * 1.6 + (hash(fi, 55) - 0.5), lerp(y0, y1, k / 10)); g.stroke();
    }
    if (S.hair) {                                                                     // a hair caught in the gate
      g.globalAlpha = 0.8; g.save(); g.translate(40 + (hash(fi, 61) - 0.5) * 1.2, CH - 40 + (hash(fi, 62) - 0.5) * 1.2); g.rotate(0.6); g.drawImage(ds[6], -40, -40, 80, 80); g.restore();
    }
    g.globalAlpha = 1;
    if (cut === 2) { g.globalCompositeOperation = 'lighter';   // splice flash + frame-line jump [R15]
      g.fillStyle = 'rgba(255,246,226,0.42)'; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, CW, 9); }
    else if (cut === 1) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,246,226,0.16)'; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = 'source-over'; }
    var D0 = ST.dur, cue = (T > D0 - 8 && T < D0 - 8 + 4 / 24) || (T > D0 - 1.15 && T < D0 - 1.15 + 4 / 24);   // changeover cue dot
    if (cue) { g.fillStyle = 'rgba(250,244,230,0.75)'; g.beginPath(); g.arc(CW - 74, 62, 11, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.stroke(); }
    var R = null;                                                                      // iris-in / iris-out
    if (T < 1.25) R = eio(T / 1.25) * 565;
    if (T > D0 - 1.45) R = (1 - eio((T - (D0 - 1.45)) / 1.3)) * 565;
    if (R !== null && R < 565) {
      g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, CW, CH); g.arc(CW / 2, CH / 2, mx(0.1, R), 0, TAU, true); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 8; g.beginPath(); g.arc(CW / 2, CH / 2, mx(0.1, R), 0, TAU); g.stroke();
    }
    g.drawImage(gateSprite(), 0, 0);                                                    // rounded film gate
  }

  /* ========================================================= player ===== */
  var TXT = {
    hint: { en: 'click to pause · Esc to close', tr: 'duraklat: tıkla · kapat: Esc' },
    replay: { en: '↻ Replay', tr: '↻ Yeniden oynat' },
    close: { en: 'Close', tr: 'Kapat' }
  };
  function injectCSS() {
    if (D.getElementById('cinema-engine-css')) return;
    var st = D.createElement('style'); st.id = 'cinema-engine-css';
    st.textContent = '@keyframes cinema-sub-fade{from{opacity:0}to{opacity:1}}' +
      '.cinema-subs.cinema-sub-in .cinema-who,.cinema-subs.cinema-sub-in .cinema-line{animation:cinema-sub-fade .32s ease-out both}' +
      '.cinema-stage.cinema-paused::after{content:"\\275A\\275A";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'font:28px/1 Georgia,serif;color:rgba(239,230,207,.78);text-shadow:0 0 12px #000;pointer-events:none;letter-spacing:.1em}';
    (D.head || D.documentElement).appendChild(st);
  }
  function el(tag, cls, parent) { var e = D.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function build() {
    if (UI && UI.ov.parentNode) return true;
    if (!D.body) return false;
    injectCSS();
    var ov = el('div', 'cinema-overlay'); ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    var frm = el('div', 'cinema-frame', ov), bar = el('div', 'cinema-bar', frm);
    var title = el('div', 'cinema-title', bar), hint = el('div', 'cinema-hint', bar), cl = el('button', 'cinema-close', bar);
    cl.type = 'button'; cl.textContent = '✕';
    var stage = el('div', 'cinema-stage', frm), cv = el('canvas', null, stage); cv.width = CW; cv.height = CH;
    var subs = el('div', 'cinema-subs', stage), who = el('div', 'cinema-who', subs), ln = el('span', 'cinema-line', subs);
    subs.setAttribute('aria-live', 'polite');
    var rep = el('button', 'cinema-replay', stage); rep.type = 'button'; rep.hidden = true;
    var prog = el('div', 'cinema-progress', frm), bi = el('i', null, prog);
    D.body.appendChild(ov);
    G = cv.getContext('2d', { alpha: false }) || cv.getContext('2d');
    BUF = D.createElement('canvas'); BUF.width = CW; BUF.height = CH; BX = BUF.getContext('2d');
    SM = D.createElement('canvas'); SM.width = 240; SM.height = 135; SMX = SM.getContext('2d');
    GRAINP = []; var gt = grainTiles(), k; for (k = 0; k < gt.length; k++) GRAINP.push(G.createPattern(gt[k], 'repeat'));
    UI = { ov: ov, title: title, hint: hint, close: cl, stage: stage, cv: cv, subs: subs, who: who, line: ln, rep: rep, prog: prog, bar: bi };
    cl.addEventListener('click', function (ev) { ev.preventDefault(); close(); });
    cv.addEventListener('click', function () { if (!ST) return; if (ST.done) replay(); else { ST.paused = !ST.paused; ST.dirty = true; } });
    rep.addEventListener('click', function (ev) { ev.preventDefault(); replay(); });
    prog.addEventListener('click', function (ev) { if (!ST) return; var r = prog.getBoundingClientRect(); if (r.width > 0) seek((ev.clientX - r.left) / r.width * ST.dur); });
    if (!build.keys) {
      build.keys = 1;
      D.addEventListener('keydown', function (ev) {
        if (!ST || !UI || UI.ov.hidden) return;
        var k2 = ev.key || '';
        if (k2 === 'Escape' || k2 === 'Esc' || ev.keyCode === 27) { ev.preventDefault(); close(); }
        else if (k2 === ' ' || k2 === 'Spacebar' || k2 === 'k') { if (ev.target && ev.target.tagName === 'BUTTON' && k2 !== 'k') return; ev.preventDefault(); if (ST.done) replay(); else { ST.paused = !ST.paused; ST.dirty = true; } }
        else if (k2 === 'ArrowRight') { ev.preventDefault(); seek(ST.t + 5); }
        else if (k2 === 'ArrowLeft') { ev.preventDefault(); seek(ST.t - 5); }
      });
    }
    return true;
  }
  function syncUI() {
    if (!ST || !UI) return;
    UI.bar.style.width = (ST.t / ST.dur * 100).toFixed(3) + '%';
    UI.rep.hidden = !ST.done;
    var pz = ST.paused && !ST.done;
    if (pz !== ST.pz) { ST.pz = pz; if (pz) UI.stage.className = 'cinema-stage cinema-paused'; else UI.stage.className = 'cinema-stage'; }
    var t = ST.t, i = shotAt(t), sh = ST.shots[i], f = (t - sh.at) / sh.d, j, cur = -1;
    for (j = 0; j < sh.sub.length; j++) if (sh.sub[j][0] <= f) cur = j;
    var key = (ST.done || cur < 0) ? '-' : i + ':' + cur;
    if (key === ST.subKey) return;
    ST.subKey = key; LANG = ST.lang;
    var txt = key === '-' ? '' : L(sh.sub[cur][1]), sp2 = txt ? splitSpeaker(txt) : null;
    UI.who.textContent = sp2 ? sp2.who : '';
    UI.line.textContent = sp2 ? sp2.line : txt;
    UI.subs.className = 'cinema-subs'; void UI.subs.offsetWidth;
    if (txt) UI.subs.className = 'cinema-subs cinema-sub-in';
  }
  function frame(now) {
    if (!ST || !ST.open) { RAF = 0; return; }
    RAF = W.requestAnimationFrame(frame);                 // re-arm FIRST: a scene bug can never freeze playback [R12]
    try {
      var dt = ST.last ? mn(0.1, mx(0, (now - ST.last) / 1000)) : 0; ST.last = now;
      if (!ST.paused && !ST.done) { ST.t += dt * ST.rate; if (ST.t >= ST.dur) { ST.t = ST.dur; ST.done = true; } ST.dirty = true; }
    } catch (e0) { /* keep looping */ }
    if (ST.dirty) {
      ST.dirty = false; var t0 = clockMs();
      try { draw(); } catch (e1) { ST.errors++; ST.lastError = String(e1 && e1.message); }
      try { if (!ST.paused) govern(clockMs() - t0); } catch (e3) { /* never block the loop */ }
    }
    try { syncUI(); } catch (e2) { /* keep looping */ }
  }
  function replay() { if (!ST) return; ST.t = 0; ST.done = false; ST.paused = false; ST.dirty = true; ST.subKey = ''; syncUI(); }
  function play(key, opts) {
    try {
      opts = opts || {};
      var films = W.WW2FILMS, film = films && films[key];
      if (!film || !arr(film.shots).length) return false;
      if (!build()) return false;
      if (ST) freeAll();
      LANG = opts.lang === 'tr' ? 'tr' : (opts.lang === 'en' ? 'en' : (/^tr/i.test(D.documentElement.lang || '') ? 'tr' : 'en'));
      var prep = prepShots(film), m = /^(\d{4})-(\d{1,2})/.exec(String(key)), reel = m ? (+m[1] - 1939) * 12 + (+m[2]) - 8 : 1;
      var title = opts.title ? L(opts.title) : (m ? MONTHS(+m[2] - 1) + ' ' + m[1] : String(key));
      ST = { key: String(key), shots: prep.shots, dur: prep.dur, t: 0, paused: false, done: false, rate: num(opts.rate, 1, 0.05, 64), last: 0, open: true,
        states: {}, cur: -1, subKey: '', lang: LANG, title: title, reel: reel > 0 ? reel : 1, dirty: true, errors: 0, lastError: '', pz: null };
      UI.title.textContent = title; UI.ov.setAttribute('aria-label', title);
      UI.hint.textContent = L(TXT.hint); UI.rep.textContent = L(TXT.replay); UI.close.setAttribute('aria-label', L(TXT.close)); UI.close.title = L(TXT.close);
      UI.who.textContent = ''; UI.line.textContent = ''; UI.rep.hidden = true; UI.bar.style.width = '0%';
      UI.ov.hidden = false; D.documentElement.classList.add('cinema-lock');
      try { draw(); } catch (e) { /* the loop retries */ }
      syncUI();
      if (!RAF) RAF = W.requestAnimationFrame(frame);
      try { UI.close.focus({ preventScroll: true }); } catch (e4) { /* no focus */ }
      return true;
    } catch (err) { return false; }
  }
  function close() {
    if (ST) { ST.open = false; freeAll(); }
    ST = null;
    if (RAF) { try { W.cancelAnimationFrame(RAF); } catch (e) { /* ignore */ } RAF = 0; }
    if (UI) { UI.ov.hidden = true; UI.who.textContent = ''; UI.line.textContent = ''; }
    D.documentElement.classList.remove('cinema-lock');
  }
  function seek(sec) {
    if (!ST) return;
    ST.t = clamp(num(sec, 0), 0, ST.dur); ST.done = ST.t >= ST.dur; ST.dirty = true; ST.subKey = '';
    try { draw(); ST.dirty = false; } catch (e) { /* loop retries */ }
    try { syncUI(); } catch (e2) { /* ignore */ }
  }
  function state() {
    if (!ST) return null;
    var out = [], i;
    for (i = 0; i < ST.shots.length; i++) out.push({ name: ST.shots[i].name, at: ST.shots[i].at, d: ST.shots[i].d });
    return { t: ST.t, dur: ST.dur, done: ST.done, paused: ST.paused, shots: out, errors: ST.errors, lastError: ST.lastError };
  }

  W.CINEMA = { play: play, close: close, seek: seek, scenes: SCENES, _state: state, _split: splitSpeaker };
})(window);
