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
