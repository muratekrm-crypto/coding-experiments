/* =====================================================================
   scenes-a.js · THE SECOND WORLD WAR, MONTH BY MONTH · film scenes (A)
   ---------------------------------------------------------------------
   Scenes (SPEC §9.5): city · air · airborne · naval · landing · shelter ·
   ruins · factory · train.  Look: "Technicolor noir" (§9.7) — coloured
   darks, a motivated key light, coloured rim light, three or more depth
   planes separated by haze, subjects animated on twos (env.tq).
   Restraint (§3): no hateful symbols, no caricature, no gore; `train`
   with `grim` is an empty track in near-darkness.

   Pure canvas drawing, ES5, deterministic for a given (t, p, env).
   Static layers are painted once per shot into env.cache sprites at the
   device scale; per frame only moving things are drawn.  Figures,
   vehicles, aircraft, ships, flags and effects come from
   window.CINEMA_LIB when it offers them (one visual world); every such
   call has a local fallback so a scene never fails.

   Extra export: CINEMA_SCENES.city.landmark(g, name, x, baseY, h, look)
   paints one of the eighteen landmarks (see LANDMARKS below).
   ===================================================================== */
(function () {
  'use strict';

  var SC = window.CINEMA_SCENES = window.CINEMA_SCENES || {};

  /* ------------------------------------------------------------------
     1. Numbers, noise, colour
     ------------------------------------------------------------------ */
  var PI = Math.PI, TAU = PI * 2, W = 1280, H = 544;
  var XL = -150, XR = W + 150, YT = -72, YB = H + 72;   // overdraw bounds
  var FW = XR - XL, FH = YB - YT;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }
  function fract(x) { return x - Math.floor(x); }
  function hash(i) {
    var x = Math.imul((i | 0) ^ 0x5bd1e995, 0x2c1b3c6d);
    x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
    x ^= x >>> 15;
    x = Math.imul(x, 0x1b873593);
    x ^= x >>> 13;
    return (x >>> 0) / 4294967296;
  }
  function h2(a, b) { return hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)); }
  function rng(seed) {
    var a = (seed | 0) || 0x2545f491;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function vnoise(x, s) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    var a = h2(i, s), b = h2(i + 1, s);
    return a + (b - a) * u;
  }
  function fbm(x, s, oct) {
    var v = 0, amp = 0.5, n = oct || 3, k, norm = 0;
    for (k = 0; k < n; k++) { v += amp * vnoise(x, s + k * 131); norm += amp; x *= 2.03; amp *= 0.5; }
    return v / norm;
  }

  /* params: graceful readers */
  function num(v, d) { v = +v; return (v === v && isFinite(v)) ? v : d; }
  function inum(v, d, lo, hi) {
    if (v === true) v = d > 0 ? d : 1;
    if (v === false) v = 0;
    return clamp(Math.round(num(v, d)), lo, hi);
  }
  function flag01(v, d) { return (v === undefined || v === null) ? d : !!v; }
  function str(v, d) { return (typeof v === 'string' && v) ? v : d; }
  function arr(v) {
    if (v === undefined || v === null || v === false) return [];
    if (Object.prototype.toString.call(v) === '[object Array]') return v;
    return [v];
  }

  var CC = {}, CCN = 0;
  function col(c) {
    if (typeof c !== 'string') return [0, 0, 0, 1];
    var r = CC[c], s, m, h, n;
    if (r) return r;
    s = c.replace(/\s+/g, '');
    if (s.charAt(0) === '#') {
      h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      n = parseInt(h.slice(0, 6), 16);
      r = n === n ? [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1] : [128, 128, 128, 1];
    } else if ((m = /^rgba?\(([\d.]+),([\d.]+),([\d.]+)(?:,([\d.]+))?\)$/.exec(s))) {
      r = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    } else {
      r = [128, 128, 128, 1];
    }
    if (++CCN > 6000) { CC = {}; CCN = 0; }
    CC[c] = r;
    return r;
  }
  function hx(v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); }
  function mix(a, b, t) {
    var A = col(a), B = col(b);
    return '#' + hx(A[0] + (B[0] - A[0]) * t) + hx(A[1] + (B[1] - A[1]) * t) + hx(A[2] + (B[2] - A[2]) * t);
  }
  function rgba(c, a) {
    var A = col(c);
    return 'rgba(' + (A[0] | 0) + ',' + (A[1] | 0) + ',' + (A[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }
  function dk(c, k) { return mix(c, '#000000', k); }
  function lt(c, k) { return mix(c, '#ffffff', k); }
  function desat(c, k) {
    var A = col(c), y = A[0] * 0.3 + A[1] * 0.59 + A[2] * 0.11;
    return '#' + hx(A[0] + (y - A[0]) * k) + hx(A[1] + (y - A[1]) * k) + hx(A[2] + (y - A[2]) * k);
  }
  function lum(c) { var A = col(c); return (A[0] * 0.3 + A[1] * 0.59 + A[2] * 0.11) / 255; }

  /* ------------------------------------------------------------------
     2. Canvas helpers: sprites (cached per shot at device scale),
        camera-aware parallax, shapes
     ------------------------------------------------------------------ */
  var FALLBACK_CACHE = {}, LAST_ERR = null;
  function store(env) {
    if (env && env.cache && typeof env.cache === 'object') return env.cache;
    return FALLBACK_CACHE;
  }
  function mkc(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function devScale(g) {
    var s = 1, m;
    try { m = g.getTransform(); s = Math.sqrt(m.a * m.a + m.b * m.b); } catch (e) { s = 1; }
    return (s > 0 && s < 20) ? s : 1;
  }
  function cscale(g, env) {
    var C = store(env);
    if (!C.__sA) C.__sA = clamp(devScale(g) * 1.08, 0.3, 1.9);
    return C.__sA;
  }
  /* sprite(g, env, key, w, h, painter[, res]) → {c, w, h}; painter(cg, w, h)
     draws in logical units; res scales the resolution (0.5 = half). */
  function sprite(g, env, key, w, h, fn, res) {
    var C = store(env), sp = C[key], s, c, cg;
    if (sp) return sp;
    s = cscale(g, env) * (res || 1);
    c = mkc(w * s, h * s); cg = c.getContext('2d');
    cg.scale(c.width / w, c.height / h);
    try { fn(cg, w, h, c.width / w); } catch (e) { LAST_ERR = e; /* a failed painter leaves a blank sprite */ }
    sp = { c: c, w: w, h: h };
    C[key] = sp;
    return sp;
  }
  /* scratch canvas in logical units at resolution s */
  function temp(w, h, s) {
    var c = mkc(w * s, h * s), g = c.getContext('2d');
    g.scale(c.width / w, c.height / h);
    return { c: c, g: g, w: w, h: h };
  }
  function put(g, sp, x, y, w, h) {
    if (!sp) return;
    g.drawImage(sp.c, x, y, w === undefined ? sp.w : w, h === undefined ? sp.h : h);
  }
  /* the camera as seen through the context transform: logical point at
     the screen centre and the zoom beyond the device ratio */
  var CUR_CAM = null;   /* the engine's camera for the scene being drawn (env.cam) */
  function camOf(g) {
    var r = { x: W / 2, y: H / 2, z: 1 }, m, inv, cw, ch, d, sc;
    if (CUR_CAM) {
      r.x = clamp(W / 2 + num(CUR_CAM.x, 0), W / 2 - 110, W / 2 + 110);
      r.y = clamp(H / 2 + num(CUR_CAM.y, 0), H / 2 - 70, H / 2 + 70);
      r.z = clamp(num(CUR_CAM.z, 1), 0.7, 1.6);
      return r;
    }
    try {
      m = g.getTransform(); cw = g.canvas && g.canvas.width; ch = g.canvas && g.canvas.height;
      if (!cw || !ch) return r;
      d = cw / W; sc = Math.sqrt(m.a * m.a + m.b * m.b) / d;
      if (!(sc > 0.3 && sc < 4)) return r;
      inv = m.inverse();
      r.x = clamp(inv.a * cw / 2 + inv.c * ch / 2 + inv.e, W / 2 - 110, W / 2 + 110);
      r.y = clamp(inv.b * cw / 2 + inv.d * ch / 2 + inv.f, H / 2 - 70, H / 2 + 70);
      r.z = clamp(sc, 0.7, 1.6);
    } catch (e) { /* identity */ }
    return r;
  }
  /* parallax for a layer: f = 1 moves with the camera plane, 0 = at
     infinity (fixed on screen), > 1 = foreground (moves more) */
  function plx(g, cam, f) {
    var zf = 1 + (cam.z - 1) * f, k = zf / cam.z;
    var cx = W / 2 + (cam.x - W / 2) * f, cy = H / 2 + (cam.y - H / 2) * f;
    g.translate(cam.x, cam.y); g.scale(k, k); g.translate(-cx, -cy);
  }
  function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function poly(g, pts) {
    g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
  }
  function fillPoly(g, pts, c) { g.beginPath(); poly(g, pts); g.fillStyle = c; g.fill(); }
  function circ(g, x, y, r) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  function disc(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); }
  function vgrad(g, y0, y1, stops) {
    var gr = g.createLinearGradient(0, y0, 0, y1), i;
    for (i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]);
    return gr;
  }
  function hgrad(g, x0, x1, stops) {
    var gr = g.createLinearGradient(x0, 0, x1, 0), i;
    for (i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]);
    return gr;
  }
  function rgrad(g, x, y, r0, r1, stops) {
    var gr = g.createRadialGradient(x, y, r0, x, y, r1), i;
    for (i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]);
    return gr;
  }
  /* soft round glow sprite (white core), tinted variants cached */
  function glowSprite(g, env, c, res) {
    return sprite(g, env, 'glow' + c, 128, 128, function (cg) {
      cg.fillStyle = rgrad(cg, 64, 64, 0, 64, [0, rgba(c, 1), 0.18, rgba(c, 0.55), 0.5, rgba(c, 0.16), 1, rgba(c, 0)]);
      cg.fillRect(0, 0, 128, 128);
    }, res || 0.6);
  }
  function glow(g, sp, x, y, r, a) {
    if (a <= 0.003) return;
    g.globalAlpha = clamp(a, 0, 1);
    g.drawImage(sp.c, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = 1;
  }
  /* dev profiler: window.__SA_PROF = {} → per-section raster times */
  var PF_T = 0;
  function pf(g, name) {
    var P = window.__SA_PROF;
    if (!P) return;
    try { g.getImageData(0, 0, 1, 1); } catch (e) { /* ignore */ }
    var n = performance.now();
    if (name && PF_T) P[name] = (P[name] || 0) + (n - PF_T);
    PF_T = n;
  }
  function stepT(env) { var tq = num(env && env.tq, NaN); return tq === tq ? tq : Math.floor(num(env && env.time, 0) * 12) / 12; }
  function timeOf(env) { return num(env && env.time, 0); }
  function durOf(env) { return Math.max(0.5, num(env && env.dur, 8)); }
  function seedOf(env) { var s = Math.floor(Math.abs(num(env && env.seed, 7))) % 4294967296; return (s >>> 0) || 7; }
  /* positive modulo: never a negative index, whatever the seed */
  function pmod(a, n) { a = Math.floor(num(a, 0)); n = n || 1; var r = a % n; return r < 0 ? r + n : r; }
  function lowQ(env) { return num(env && env.quality, 1) < 0.6; }

  /* ------------------------------------------------------------------
     3. Light schemes (anchored on the §9.7 mood palettes)
        top/mid/low/hor sky ramp · glow horizon glow · key light · rim ·
        haze · far/mid2/near plane bodies · lit faces · win windows ·
        cloud/cloudLit · wTop/wBot water · moon · stars
     ------------------------------------------------------------------ */
  var SKIES = {
    night: { top: '#04060d', mid: '#0a1325', low: '#14223b', hor: '#1f3050', glow: '#3a5078',
             key: '#f3c77a', rim: '#8fb8d8', haze: '#22335a', far: '#1c2b48', mid2: '#121c33', near: '#0a0f1c',
             lit: '#2e4262', win: '#f3c77a', cloud: '#0f192c', cloudLit: '#6d8cb0', wTop: '#1a2a44', wBot: '#05080f',
             moon: '#eaf0f2', stars: 1, ground: '#141b28' },
    red:   { top: '#0c0406', mid: '#2a0a0b', low: '#5a1409', hor: '#c2461a', glow: '#ff8a3d',
             key: '#ffb347', rim: '#ff8a3d', haze: '#80301a', far: '#4d1a14', mid2: '#2b0e0d', near: '#150708',
             lit: '#8a3a1c', win: '#ffb347', cloud: '#220a0a', cloudLit: '#e2682e', wTop: '#6a2210', wBot: '#0d0405',
             moon: '#f2c9a0', stars: 0.12, ground: '#1f0b09' },
    dawn:  { top: '#1a1b2e', mid: '#3a2a48', low: '#6b3a4f', hor: '#e0875a', glow: '#ffd9a0',
             key: '#ffd9a0', rim: '#f5b27a', haze: '#8f5a66', far: '#5c3d55', mid2: '#30243b', near: '#181222',
             lit: '#9a6461', win: '#ffd9a0', cloud: '#3c2c44', cloudLit: '#f3ad7c', wTop: '#7a4a55', wBot: '#120d18',
             moon: '#f4e6da', stars: 0.3, ground: '#261c2a' },
    dusk:  { top: '#0b1030', mid: '#262352', low: '#56355f', hor: '#d0714e', glow: '#f29a6a',
             key: '#ffc48a', rim: '#f09a6a', haze: '#5e4470', far: '#3b2f55', mid2: '#231b38', near: '#110c1d',
             lit: '#72506a', win: '#ffc48a', cloud: '#2a2342', cloudLit: '#ea8d66', wTop: '#4c3760', wBot: '#0a0815',
             moon: '#f0e4d8', stars: 0.55, ground: '#1c1628' },
    day:   { top: '#233f5e', mid: '#3a5872', low: '#7890a0', hor: '#b3bab2', glow: '#f3e4c0',
             key: '#f0e2c2', rim: '#dfe4de', haze: '#8d9ca3', far: '#6f7f88', mid2: '#3d4852', near: '#1c2229',
             lit: '#b8ab8e', win: '#e8e0cc', cloud: '#7d8a93', cloudLit: '#f4ecdc', wTop: '#5d7482', wBot: '#16222c',
             moon: '#f0f0ea', stars: 0, ground: '#3b4540' }
  };
  var MOOD_SKY = { night: 'night', fire: 'red', dawn: 'dawn', day: 'day', snow: 'day', sea: 'day', desert: 'day',
                   jungle: 'day', deco: 'night', memorial: 'night', ash: 'day', warroom: 'night' };
  function copyObj(o) { var r = {}, k; for (k in o) if (o.hasOwnProperty(k)) r[k] = o[k]; return r; }
  function mapPal(P, fn) {
    var k; for (k in P) if (P.hasOwnProperty(k) && typeof P[k] === 'string' && P[k].charAt(0) === '#') P[k] = fn(P[k], k);
    return P;
  }
  /* skyMode from the params, else from the shot's mood (a `look`
     override), else the scene default; then tint for the mood */
  function scheme(p, env, dflt) {
    var m = str(p && p.skyMode, ''), mood = str(env && env.mood, '');
    if (!SKIES[m]) m = MOOD_SKY[mood] || dflt || 'night';
    var P = copyObj(SKIES[m]);
    P.mode = m; P.mood = mood;
    if (mood === 'snow') {
      mapPal(P, function (c, k) { return (k === 'key' || k === 'win') ? c : mix(desat(c, 0.35), '#a9c6dd', 0.18); });
      P.ground = '#c9d6e2'; P.snowy = 1;
    } else if (mood === 'sea') {
      mapPal(P, function (c, k) { return (k === 'key' || k === 'win') ? c : mix(c, '#1f3b52', 0.22); });
    } else if (mood === 'ash') {
      mapPal(P, function (c, k) { return mix(desat(c, 0.92), '#b4b4ae', k === 'near' ? 0.1 : 0.3); });
      P.drained = 1; P.stars = 0;
    } else if (mood === 'memorial') {
      mapPal(P, function (c, k) { return (k === 'key' || k === 'win') ? mix(c, '#ffcf7a', 0.5) : dk(desat(c, 0.85), 0.25); });
      P.drained = 1;
    } else if (mood === 'jungle') {
      mapPal(P, function (c, k) { return (k === 'key') ? '#d7e38f' : mix(c, '#2f4a2a', 0.25); });
    } else if (mood === 'desert') {
      mapPal(P, function (c, k) { return (k === 'key') ? '#fff1d0' : mix(c, '#d9b27a', 0.3); });
    } else if (mood === 'fire' && m !== 'red') {
      P.glow = mix(P.glow, '#ff8a3d', 0.6); P.hor = mix(P.hor, '#c2461a', 0.45); P.rim = mix(P.rim, '#ff8a3d', 0.5);
    } else if (mood === 'deco') {
      P.rim = mix(P.rim, '#c9a352', 0.5);
    }
    /* the engine's palette may carry the canonical key and rim */
    var ep = env && env.pal;
    if (ep && typeof ep === 'object' && mood && MOOD_SKY[mood] && str(p && p.skyMode, '') === '') {
      if (typeof ep.key === 'string' && ep.key.charAt(0) === '#') P.key = ep.key;
      if (typeof ep.rim === 'string' && ep.rim.charAt(0) === '#') P.rim = ep.rim;
    }
    P.night = (m === 'night' || m === 'red' || m === 'dusk');
    return P;
  }
  function skyMood(p, dflt) {
    var m = str(p && p.skyMode, dflt || 'night');
    return { night: 'night', day: 'day', dusk: 'dawn', dawn: 'dawn', red: 'fire' }[m] || 'night';
  }

  /* ------------------------------------------------------------------
     4. Skies: gradient ramp, mottled "black paper", horizon glow,
        stars, moon with halo, painterly cloud masses
     ------------------------------------------------------------------ */
  function ellGlow(c, x, y, rx, ry, stops) {
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    c.fillStyle = rgrad(c, 0, 0, 0, rx, stops);
    c.fillRect(-rx, -rx, rx * 2, rx * 2);
    c.restore();
  }
  /* o: { hor, seed, stars (0..1), moon {x,y,r}, glows [{x,y,rx,ry,c,a}], mottle } */
  function paintSky(c, P, o) {
    var hor = o.hor, R = rng(o.seed || 11), i, x, y, a, s, n, gl;
    c.fillStyle = vgrad(c, YT, hor, [0, P.top, 0.42, P.mid, 0.76, P.low, 1, P.hor]);
    c.fillRect(XL, YT, FW, hor - YT + 1);
    c.fillStyle = P.hor; c.fillRect(XL, hor, FW, YB - hor);
    /* painterly mottling: broad soft blotches a shade off the ramp */
    n = o.mottle === 0 ? 0 : 26;
    for (i = 0; i < n; i++) {
      x = lerp(XL, XR, R()); y = lerp(YT, hor, R() * R());
      s = 90 + R() * 260;
      ellGlow(c, x, y, s, s * (0.25 + R() * 0.3), [0, rgba(R() < 0.5 ? P.top : P.low, 0.16 + R() * 0.12), 1, rgba(P.top, 0)]);
    }
    for (i = 0; i < (o.glows || []).length; i++) {
      gl = o.glows[i];
      ellGlow(c, gl.x, gl.y, gl.rx, gl.ry, [0, rgba(gl.c, gl.a), 0.35, rgba(gl.c, gl.a * 0.5), 1, rgba(gl.c, 0)]);
    }
    /* stars */
    n = Math.round(260 * num(o.stars, P.stars));
    for (i = 0; i < n; i++) {
      x = lerp(XL, XR, R()); y = lerp(YT, hor * 0.82, Math.pow(R(), 1.3));
      a = (0.25 + 0.75 * R()) * Math.pow(clamp(1 - y / (hor * 0.9), 0, 1), 0.6);
      s = 0.55 + Math.pow(R(), 4) * 1.6;
      c.fillStyle = rgba(R() < 0.2 ? '#ffe9c2' : '#dbe8f5', a);
      c.fillRect(x, y, s, s);
      if (s > 1.7) {
        c.fillStyle = rgba('#dbe8f5', a * 0.35);
        c.fillRect(x - 3, y + s / 2 - 0.3, 6 + s, 0.6); c.fillRect(x + s / 2 - 0.3, y - 3, 0.6, 6 + s);
      }
    }
    if (o.moon) paintMoon(c, P, o.moon);
  }
  function paintMoon(c, P, m) {
    var r = m.r || 22, x = m.x, y = m.y, i, R = rng(77);
    ellGlow(c, x, y, r * 9, r * 9, [0, rgba(P.moon, 0.2), 0.12, rgba(P.moon, 0.12), 0.4, rgba(P.rim, 0.05), 1, rgba(P.rim, 0)]);
    c.fillStyle = rgrad(c, x - r * 0.35, y - r * 0.35, r * 0.1, r * 1.1, [0, lt(P.moon, 0.3), 0.7, P.moon, 1, mix(P.moon, P.rim, 0.45)]);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    for (i = 0; i < 7; i++) {
      c.fillStyle = rgba(mix(P.moon, P.mid, 0.5), 0.09 + R() * 0.12);
      c.beginPath(); c.ellipse(x + (R() - 0.55) * r * 1.2, y + (R() - 0.4) * r * 1.1, r * (0.18 + R() * 0.3), r * (0.12 + R() * 0.22), R() * 3, 0, TAU); c.fill();
    }
    c.restore();
  }
  function skyLayer(g, env, P, o) {
    return sprite(g, env, 'sky:' + (o.key || ''), FW, o.hor + 30 - YT, function (c) {
      c.translate(-XL, -YT);
      paintSky(c, P, o);
    }, o.res || 0.75);
  }
  function drawSkyLayer(g, sp) { put(g, sp, XL, YT); }

  /* Cloud masses, painted: crisp lobes merged into one body, lit
     coherently along the light direction, volume by shading only (no
     outlines), an INNER rim on the light-facing edge, base dissolving.
     o: { type 'cumulus'|'stratus'|'ceiling', w, h, n, seed, body, lit,
          rim, haze, lx, ly (toward the light), soft, dark } */
  /* lobes along the silhouette + a body polygon filling the interior */
  function cloudLobes(o, R) {
    var w = o.w, h = o.h, lobes = [], body = [], type = o.type || 'cumulus', i, x, r, y, nb, b, k, sd = (o.seed || 1) * 7;
    if (type === 'stratus') {
      var bands = o.bands || 2;
      for (b = 0; b < bands; b++) {
        var by = h * (0.3 + 0.45 * (bands > 1 ? b / (bands - 1) : 0.5)), bx0 = w * (0.02 + R() * 0.2), bx1 = w * (0.78 + R() * 0.2), th = h * (0.12 + R() * 0.1);
        var pts = [];
        for (x = bx0; x <= bx1; x += 14) {
          var tpr = Math.pow(Math.sin(PI * (x - bx0) / (bx1 - bx0)), 0.6);
          var up = th * tpr * (0.6 + 0.8 * fbm(x / 90, sd + b, 3)), dn = th * 0.5 * tpr * (0.6 + 0.6 * fbm(x / 70, sd + b + 9, 2));
          pts.push([x, by - up, by + dn]);
        }
        body.push(pts);
        for (k = 0; k < pts.length; k += 3) {
          r = (pts[k][2] - pts[k][1]) * (0.3 + 0.45 * R() * R());
          if (r > 3) lobes.push({ x: pts[k][0], y: pts[k][1] + r * 0.8, rx: r * (1.4 + R()), ry: r });
        }
      }
      return { lobes: lobes, body: body };
    }
    if (type === 'ceiling') {
      var pts2 = [], dy;
      for (x = -20; x <= w + 20; x += 10) {
        dy = h * (0.28 + 0.34 * fbm(x / 160, sd, 3) + 0.14 * fbm(x / 45, sd + 5, 2));
        pts2.push([x, dy]);
      }
      body.push(pts2);
      for (x = 0; x < w; x += r * (0.9 + R() * 0.6)) {
        r = h * (0.05 + 0.1 * Math.pow(R(), 1.5) + (R() < 0.12 ? 0.12 : 0));
        var ix = clamp(Math.round((x + 20) / 10), 0, pts2.length - 1);
        lobes.push({ x: x, y: pts2[ix][1] - r * (0.35 + R() * 0.4), rx: r * (1 + R() * 0.4), ry: r });
      }
      return { lobes: lobes, body: body };
    }
    nb = o.banks || (1 + Math.floor(R() * 2.4));
    for (b = 0; b < nb; b++) {
      var cx = w * ((b + 0.5) / nb + (R() - 0.5) * 0.1), hw = Math.min(w / nb * (0.4 + R() * 0.1), cx - h * 0.3, w - cx - h * 0.3), hb = h * (0.45 + R() * 0.38), base = h * 0.86;
      var pts3 = [];
      for (x = cx - hw; x <= cx + hw; x += r * (0.55 + R() * 0.75)) {
        var q = (x - cx) / hw, prof = hb * Math.pow(Math.max(0, 1 - q * q), 0.75) * (0.75 + 0.5 * fbm(x / 110, sd + b, 2));
        r = h * (0.05 + 0.2 * (prof / h)) * (0.55 + 0.9 * R() * R()) + h * 0.02;
        y = base - prof + r * 0.35;
        pts3.push([x, y]);
        lobes.push({ x: x, y: y, rx: r * (1.05 + R() * 0.25), ry: r });
      }
      body.push([[cx - hw, base]].concat(pts3).concat([[cx + hw, base]]));
    }
    return { lobes: lobes, body: body };
  }
  /* stratus: long tapered luminous streaks, broken, never sausages */
  function paintStreaks(c, s, o) {
    var w = o.w, h = o.h, R = rng(o.seed || 5), i, k, n = o.n || 7, T = temp(w, h, s), tg = T.g, M = temp(w, h, s), mg = M.g;
    var lx = num(o.lx, 0), ly = num(o.ly, -1);
    mg.fillStyle = '#fff';
    for (i = 0; i < n; i++) {
      var L = w * (0.12 + 0.3 * R()), cx = L + R() * (w - 2 * L), cy = h * (0.25 + 0.5 * R()), th = h * (0.03 + 0.09 * R() * R()), sk = (R() - 0.5) * 0.06;
      mg.beginPath();
      for (k = 0; k <= 24; k++) {
        var u = -1 + k / 12, f = Math.pow(Math.max(0, 1 - u * u), 0.9) * (0.7 + 0.6 * fbm(u * 3 + i * 7, (o.seed || 1) + i, 2));
        var x = cx + u * L, y = cy + u * L * sk - th * f;
        if (k === 0) mg.moveTo(x, y); else mg.lineTo(x, y);
      }
      for (k = 24; k >= 0; k--) {
        var u2 = -1 + k / 12, f2 = Math.pow(Math.max(0, 1 - u2 * u2), 1.2) * (0.5 + 0.5 * fbm(u2 * 4 + i * 3, (o.seed || 1) + i + 40, 2));
        mg.lineTo(cx + u2 * L, cy + u2 * L * sk + th * 0.45 * f2);
      }
      mg.closePath(); mg.fill();
    }
    tg.drawImage(M.c, 0, 0, w, h);
    tg.globalCompositeOperation = 'source-in'; tg.fillStyle = o.body; tg.fillRect(0, 0, w, h);
    tg.globalCompositeOperation = 'source-atop';
    var lg = tg.createLinearGradient(0, ly < 0 ? 0 : h, 0, ly < 0 ? h : 0);
    lg.addColorStop(0, rgba(o.lit, 0.55)); lg.addColorStop(0.6, rgba(o.lit, 0.05)); lg.addColorStop(1, rgba(o.dark || o.body, 0.3));
    tg.fillStyle = lg; tg.fillRect(0, 0, w, h);
    if (o.glowX !== undefined) {
      tg.fillStyle = rgrad(tg, o.glowX, ly < 0 ? 0 : h, 0, w * 0.45, [0, rgba(o.lit, 0.6), 1, rgba(o.lit, 0)]);
      tg.fillRect(0, 0, w, h);
    }
    var Rm = temp(w, h, s), rg = Rm.g, rw = 1.2;
    rg.drawImage(M.c, 0, 0, w, h);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(M.c, -lx * rw, -ly * rw, w, h);
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = o.rim; rg.fillRect(0, 0, w, h);
    tg.globalAlpha = num(o.rimA, 0.7); tg.drawImage(Rm.c, 0, 0, w, h); tg.globalAlpha = 1;
    tg.globalCompositeOperation = 'source-over';
    try { c.filter = 'blur(' + (o.soft === undefined ? 1.4 : o.soft) + 'px)'; } catch (e) { /* none */ }
    c.globalAlpha = num(o.alpha, 0.92); c.drawImage(T.c, 0, 0, w, h); c.globalAlpha = 1;
    try { c.filter = 'none'; } catch (e2) { /* ok */ }
  }
  function paintCloudMass(c, s, o) {
    if (o.type === 'stratus') { paintStreaks(c, s, o); return; }
    var w = o.w, h = o.h, R = rng(o.seed || 5), G = cloudLobes(o, R), lobes = G.lobes, i, k, L, T, tg, M, mg, type = o.type || 'cumulus';
    var lx = num(o.lx, 0), ly = num(o.ly, -1), ln = Math.sqrt(lx * lx + ly * ly) || 1;
    lx /= ln; ly /= ln;
    for (i = 0; i < lobes.length; i++) {
      L = lobes[i];
      L.rx = Math.min(L.rx, L.x - 1, w - L.x - 1); L.ry = Math.min(L.ry, L.y - 1, h - L.y - 1);
      if (L.rx < 2 || L.ry < 2) { lobes.splice(i, 1); i--; }
    }
    M = temp(w, h, s); mg = M.g;                                   /* silhouette mask */
    mg.fillStyle = '#fff';
    mg.beginPath();
    for (i = 0; i < G.body.length; i++) {
      var B = G.body[i];
      if (type === 'stratus') {
        mg.moveTo(B[0][0], B[0][1]);
        for (k = 1; k < B.length; k++) mg.lineTo(B[k][0], B[k][1]);
        for (k = B.length - 1; k >= 0; k--) mg.lineTo(B[k][0], B[k][2]);
        mg.closePath();
      } else if (type === 'ceiling') {
        mg.moveTo(B[0][0], 0);
        for (k = 0; k < B.length; k++) mg.lineTo(B[k][0], B[k][1]);
        mg.lineTo(B[B.length - 1][0], 0); mg.closePath();
      } else {
        mg.moveTo(B[0][0], B[0][1]);
        for (k = 1; k < B.length; k++) mg.lineTo(B[k][0], B[k][1]);
        mg.closePath();
      }
    }
    mg.fill();
    for (i = 0; i < lobes.length; i++) { L = lobes[i]; mg.beginPath(); mg.ellipse(L.x, L.y, L.rx, L.ry, 0, 0, TAU); mg.fill(); }
    if (type === 'cumulus') {                                       /* flat base */
      mg.globalCompositeOperation = 'destination-out';
      mg.fillStyle = vgrad(mg, h * 0.78, h * 0.93, [0, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,1)']);
      mg.fillRect(0, h * 0.78, w, h * 0.22);
      mg.globalCompositeOperation = 'source-over';
    }
    T = temp(w, h, s); tg = T.g;
    tg.drawImage(M.c, 0, 0, w, h);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = o.body; tg.fillRect(0, 0, w, h);
    tg.globalCompositeOperation = 'source-atop';
    /* coherent light across the mass */
    var cx0 = w / 2, cy0 = h / 2, span = type === 'ceiling' ? h * 0.7 : Math.max(h * 0.55, (Math.abs(lx) * w + Math.abs(ly) * h) * 0.45);
    var lg = tg.createLinearGradient(cx0 + lx * span, cy0 + ly * span, cx0 - lx * span * 0.6, cy0 - ly * span * 0.6);
    lg.addColorStop(0, rgba(o.lit, 0.8)); lg.addColorStop(0.45, rgba(o.lit, 0.16)); lg.addColorStop(1, rgba(o.dark || o.body, 0.4));
    tg.fillStyle = lg; tg.fillRect(0, 0, w, h);
    /* billows: soft light on each silhouette lobe, a soft shade beneath it */
    for (i = 0; i < lobes.length; i++) {
      L = lobes[i];
      var rr0 = Math.max(L.rx, L.ry);
      tg.fillStyle = rgrad(tg, L.x - lx * L.rx * 0.5, L.y - ly * L.ry * 0.5, 0, rr0 * 1.2, [0, rgba(o.dark || '#000000', 0.16), 1, rgba(o.dark || '#000000', 0)]);
      tg.fillRect(L.x - rr0 * 2, L.y - rr0 * 2, rr0 * 4, rr0 * 4);
    }
    for (i = 0; i < lobes.length; i++) {
      L = lobes[i];
      var rr1 = Math.max(L.rx, L.ry);
      tg.fillStyle = rgrad(tg, L.x + lx * L.rx * 0.42, L.y + ly * L.ry * 0.42, 0, rr1 * 0.95, [0, rgba(o.lit, 0.34), 0.55, rgba(o.lit, 0.1), 1, rgba(o.lit, 0)]);
      tg.fillRect(L.x - rr1 * 1.5, L.y - rr1 * 1.5, rr1 * 3, rr1 * 3);
    }
    if (o.haze) {
      var hy0 = type === 'ceiling' ? h * 0.15 : h * 0.5, hy1 = type === 'ceiling' ? 0 : h;
      tg.fillStyle = vgrad(tg, hy0, hy1, [0, rgba(o.haze, 0), 1, rgba(o.haze, 0.55)]);
      tg.fillRect(0, 0, w, h);
    }
    /* inner rim: the mask minus itself shifted away from the light */
    var rw = Math.max(1.1, h * 0.008) * num(o.rimW, 1);
    var Rm = temp(w, h, s), rg = Rm.g;
    rg.drawImage(M.c, 0, 0, w, h);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(M.c, -lx * rw, -ly * rw, w, h);
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = o.rim; rg.fillRect(0, 0, w, h);
    tg.globalCompositeOperation = 'source-atop'; tg.globalAlpha = num(o.rimA, type === 'ceiling' ? 0.4 : 0.6); tg.drawImage(Rm.c, 0, 0, w, h);
    tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    try { c.filter = 'blur(' + (o.soft === undefined ? 1.1 : o.soft) + 'px)'; } catch (e) { /* no filter */ }
    c.globalAlpha = num(o.alpha, 1);
    c.drawImage(T.c, 0, 0, w, h);
    c.globalAlpha = 1;
    try { c.filter = 'none'; } catch (e2) { /* ok */ }
  }
  function cloudSprite(g, env, key, o) {
    return sprite(g, env, 'cl:' + key, o.w, o.h, function (c, w, h, s) { paintCloudMass(c, s, o); }, o.res || 0.6);
  }

  /* A deck of painted cloud sprites for a sky.
     o: { fire, mode ('night','day','dawn','dusk','red'), lx, ly, y0, y1 (band), seed, dense (0..1), storm }
     → [{ sp, x, y, f (parallax), v (drift px/s) }] */
  function cloudDeck(g, env, key, P, o) {
    var C = store(env), k = 'deck:' + key, R, list, i, n, w, h, y, x, mode = o.mode || P.mode, dense = num(o.dense, 0.5);
    if (C[k]) return C[k];
    R = rng((o.seed || 1) * 5 + 3); list = [];
    var y0 = num(o.y0, 20), y1 = num(o.y1, 260), lx = num(o.lx, -0.4), ly = num(o.ly, -0.9);
    if (o.fire) {
      list.push({ sp: cloudSprite(g, env, key + 'c0', { type: 'ceiling', w: 1760, h: 320, n: 30, seed: o.seed + 1,
        body: mix(P.cloud, '#170908', 0.45), lit: mix(P.cloudLit, P.key, 0.45), rim: P.key, dark: '#080303', lx: 0, ly: 1, res: 0.45, soft: 1.4 }),
        x: XL - 90, y: YT - 30, f: 0.1, v: 2.5 });
      C[k] = list;
      return list;
    }
    if (mode === 'day' && !o.storm) {
      n = 1 + Math.round(dense * 2);
      for (i = 0; i < n; i++) {
        w = 700 + R() * 500; h = 170 + R() * 90; y = lerp(y0, y1 - h * 0.8, i / Math.max(1, n - 1) * 0.8 + R() * 0.2);
        list.push({ sp: cloudSprite(g, env, key + 'd' + i, { type: 'cumulus', w: w, h: h, n: 30, seed: o.seed + 11 + i, banks: 1 + Math.floor(R() * 2),
          body: mix(P.cloud, P.mid, 0.25), lit: P.cloudLit, rim: lt(P.cloudLit, 0.3), dark: mix(P.cloud, P.top, 0.5), haze: P.haze, lx: lx, ly: ly, res: 0.5 }),
          x: XL + R() * (FW - w * 0.6), y: y, f: 0.1 + i * 0.05, v: 2 + R() * 3 });
      }
    } else {
      /* stratus: moonlit, sunlit from below at dawn / dusk, or storm */
      n = 1 + Math.round(dense * 1.2);
      var warm = mode === 'dawn' || mode === 'dusk' || mode === 'red';
      for (i = 0; i < n; i++) {
        w = 1100 + R() * 500; h = 120 + R() * 80; y = lerp(y0, y1 - h * 0.7, n > 1 ? i / (n - 1) : 0.4) + (R() - 0.5) * 20;
        list.push({ sp: cloudSprite(g, env, key + 's' + i, { type: 'stratus', w: w, h: h, n: 4 + Math.floor(R() * 4), seed: o.seed + 21 + i, glowX: o.glowX !== undefined ? o.glowX - (XL - 100) : undefined,
          body: o.storm ? mix(P.cloud, P.top, 0.3) : mix(P.cloud, P.top, warm ? 0.1 : 0.25), lit: warm ? mix(P.cloudLit, P.glow, 0.3) : P.cloudLit,
          rim: warm ? P.glow : lt(P.rim, 0.25), dark: P.top, haze: null, lx: warm ? lx : lx * 0.4, ly: warm ? 0.8 : -1, res: 0.5, soft: 1.3 }),
          x: XL - 100, y: y, f: 0.08 + i * 0.05, v: (R() < 0.5 ? -1 : 1) * (2 + R() * 4) });
      }
    }
    C[k] = list;
    return list;
  }
  function drawDeck(g, cam, list, tm, from, to) {
    var i, d;
    for (i = from || 0; i < Math.min(list.length, to === undefined ? 99 : to); i++) {
      d = list[i];
      g.save(); plx(g, cam, d.f);
      put(g, d.sp, d.x + d.v * tm, d.y);
      g.restore();
    }
  }

  /* ------------------------------------------------------------------
     5. Architecture: Deco building kinds, city styles, skyline planes.
        A building b = { k: kind, x, w, h, base, seed, ... }.
        sil(c, b) adds its silhouette to the path; bodyB paints faces,
        piers, windows and light.  A plane is painted in two passes:
        a rim pass (silhouette displaced toward the light) and a body
        pass, so rims appear only on the plane's outer silhouette.
     ------------------------------------------------------------------ */
  function rr(c, x, y, w, h) { c.rect(x, y, w, h); }
  function tri(c, x0, y0, x1, y1, x2, y2) { c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath(); }
  function domeP(c, cx, by, rx, ry, pointed) {
    c.moveTo(cx - rx, by);
    if (pointed) {
      c.bezierCurveTo(cx - rx, by - ry * 0.62, cx - rx * 0.38, by - ry * 0.98, cx, by - ry);
      c.bezierCurveTo(cx + rx * 0.38, by - ry * 0.98, cx + rx, by - ry * 0.62, cx + rx, by);
    } else {
      c.ellipse(cx, by, rx, ry, 0, PI, TAU);
    }
    c.closePath();
  }
  function onionP(c, cx, by, r, hgt) {
    c.moveTo(cx - r * 0.55, by);
    c.bezierCurveTo(cx - r * 1.25, by - hgt * 0.3, cx - r * 0.9, by - hgt * 0.68, cx, by - hgt);
    c.bezierCurveTo(cx + r * 0.9, by - hgt * 0.68, cx + r * 1.25, by - hgt * 0.3, cx + r * 0.55, by);
    c.closePath();
  }
  function spireP(c, cx, by, w, hgt) { tri(c, cx - w / 2, by, cx, by - hgt, cx + w / 2, by); }

  /* ---- silhouettes by kind ---- */
  var SIL = {
    block: function (c, b) {
      var top = b.base - b.h, i, R = rng(b.seed), n;
      rr(c, b.x, top, b.w, b.h);
      rr(c, b.x - 1, top - 2, b.w + 2, 3);                        /* cornice */
      if (b.chim) {
        n = b.chim;
        for (i = 0; i < n; i++) {
          var cx = b.x + b.w * (0.12 + 0.76 * (n === 1 ? R() : i / (n - 1))), cw = 5 + R() * 5, ch = 7 + R() * 8;
          rr(c, cx - cw / 2, top - ch, cw, ch);
          var pots = 2 + Math.floor(R() * 3), k;
          for (k = 0; k < pots; k++) rr(c, cx - cw / 2 + 0.6 + k * (cw - 1.2) / pots, top - ch - 3.2, Math.max(1, (cw - 1.2) / pots - 0.8), 3.4);
        }
      }
      if (b.tank) {
        var tx = b.x + b.w * 0.62, tw = Math.min(14, b.w * 0.3);
        rr(c, tx, top - 9, 1.2, 9); rr(c, tx + tw - 1.2, top - 9, 1.2, 9);
        rr(c, tx - 0.5, top - 9 - tw * 0.8, tw + 1, tw * 0.8);
        tri(c, tx - 1.5, top - 9 - tw * 0.8, tx + tw / 2, top - 9 - tw * 1.25, tx + tw + 1.5, top - 9 - tw * 0.8);
      }
      if (b.mast) rr(c, b.x + b.w * 0.3, top - b.mast, 1.2, b.mast);
    },
    deco: function (c, b) {
      var x = b.x, w = b.w, y = b.base, i, t, R = rng(b.seed);
      for (i = 0; i < b.tiers.length; i++) {
        t = b.tiers[i];
        rr(c, x + (w - t.w) / 2, y - t.h, t.w, t.h);
        y -= t.h;
      }
      var cx = x + w / 2, tw = b.tiers[b.tiers.length - 1].w;
      if (b.crown === 'spire') { spireP(c, cx, y + 1, tw * 0.5, b.h * 0.22); rr(c, cx - 0.6, y - b.h * 0.3, 1.2, b.h * 0.1); }
      else if (b.crown === 'needle') {
        domeP(c, cx, y + 1, tw * 0.42, tw * 0.55, true);
        spireP(c, cx, y - tw * 0.4, tw * 0.16, b.h * 0.2);
      }
      else if (b.crown === 'step') {
        var sw = tw * 0.7, sy = y, k;
        for (k = 0; k < 3; k++) { rr(c, cx - sw / 2, sy - 5, sw, 5); sy -= 5; sw *= 0.66; }
        rr(c, cx - 0.7, sy - 10, 1.4, 10);
      } else if (b.crown === 'fins') {
        for (i = 0; i < 3; i++) rr(c, cx - tw * 0.3 + i * tw * 0.3 - 1.5, y - 6 - (i === 1 ? 6 : 0), 3, 6 + (i === 1 ? 6 : 0));
      }
      if (R() < 0.3) rr(c, x + w * 0.2, b.base - b.h - 6, 1, 6);
    },
    pitched: function (c, b) {
      var top = b.base - b.h, rh = b.rh || b.w * 0.28, i, R = rng(b.seed);
      rr(c, b.x, top, b.w, b.h);
      c.moveTo(b.x - 1, top); c.lineTo(b.x + rh * 0.9, top - rh); c.lineTo(b.x + b.w - rh * 0.9, top - rh); c.lineTo(b.x + b.w + 1, top); c.closePath();
      var n = b.chim || 0;
      for (i = 0; i < n; i++) {
        var cx = b.x + rh + (b.w - 2 * rh) * (n === 1 ? 0.5 : i / (n - 1)), cw = 6 + R() * 4, ch = rh + 5 + R() * 5;
        rr(c, cx - cw / 2, top - ch, cw, ch);
        rr(c, cx - cw / 2 + 1, top - ch - 3, 1.6, 3.2); rr(c, cx + cw / 2 - 2.6, top - ch - 3, 1.6, 3.2);
      }
    },
    mansard: function (c, b) {
      var top = b.base - b.h, mh = b.w * 0.2, ins = mh * 0.4, i, n;
      rr(c, b.x, top, b.w, b.h);
      c.moveTo(b.x - 1.5, top); c.lineTo(b.x + ins, top - mh); c.lineTo(b.x + b.w - ins, top - mh); c.lineTo(b.x + b.w + 1.5, top); c.closePath();
      n = Math.max(1, Math.floor(b.w / 16));
      for (i = 0; i < n; i++) {
        var dx = b.x + ins + 3 + (b.w - 2 * ins - 8) * (n === 1 ? 0.5 : i / (n - 1));
        rr(c, dx, top - mh * 0.75, 4, mh * 0.5); tri(c, dx - 0.8, top - mh * 0.75, dx + 2, top - mh * 1.02, dx + 4.8, top - mh * 0.75);
      }
      rr(c, b.x + b.w * 0.18, top - mh - 7, 5, 8); rr(c, b.x + b.w * 0.74, top - mh - 6, 5, 7);
    },
    gable: function (c, b) {
      var top = b.base - b.h, gh = b.w * (b.steep || 0.9), k, st = b.stepped;
      rr(c, b.x, top, b.w, b.h);
      if (st) {
        var n = 4, sw = b.w / (2 * n);
        c.moveTo(b.x, top);
        for (k = 0; k < n; k++) { c.lineTo(b.x + k * sw, top - (k + 1) * gh / n); c.lineTo(b.x + (k + 1) * sw, top - (k + 1) * gh / n); }
        for (k = n - 1; k >= 0; k--) { c.lineTo(b.x + b.w - (k + 1) * sw, top - (k + 1) * gh / n); c.lineTo(b.x + b.w - k * sw, top - (k + 1) * gh / n); }
        c.lineTo(b.x + b.w, top); c.closePath();
      } else tri(c, b.x - 1, top, b.x + b.w / 2, top - gh, b.x + b.w + 1, top);
    },
    church: function (c, b) {
      var top = b.base - b.h, tw = b.tw || Math.max(8, b.w * 0.26), tx = b.x + (b.tpos === undefined ? 0.15 : b.tpos) * b.w;
      rr(c, b.x, top, b.w, b.h);
      c.moveTo(b.x - 1, top); c.lineTo(b.x + b.w * 0.1, top - b.h * 0.3); c.lineTo(b.x + b.w * 0.9, top - b.h * 0.3); c.lineTo(b.x + b.w + 1, top); c.closePath();
      var th = b.th || b.h * 1.5;
      rr(c, tx, b.base - b.h - th, tw, th);
      var ty = b.base - b.h - th;
      if (b.style === 'wren') {
        rr(c, tx + tw * 0.14, ty - tw * 0.7, tw * 0.72, tw * 0.7);
        rr(c, tx + tw * 0.26, ty - tw * 1.3, tw * 0.48, tw * 0.6);
        spireP(c, tx + tw / 2, ty - tw * 1.3, tw * 0.36, tw * 1.6);
      } else if (b.style === 'baroque') {
        onionP(c, tx + tw / 2, ty, tw * 0.55, tw * 0.9);
        rr(c, tx + tw * 0.42, ty - tw * 1.5, tw * 0.16, tw * 0.62);
        onionP(c, tx + tw / 2, ty - tw * 0.95, tw * 0.22, tw * 0.45);
        spireP(c, tx + tw / 2, ty - tw * 1.35, tw * 0.1, tw * 0.7);
      } else {
        spireP(c, tx + tw / 2, ty + 1, tw * 1.02, th * 0.9);
        rr(c, tx - 1, ty - 1, 3, 4); rr(c, tx + tw - 2, ty - 1, 3, 4);
      }
    },
    dome: function (c, b) {
      var top = b.base - b.h, dw = b.w * 0.62, cx = b.x + b.w / 2, dh = b.dh || dw * 0.18;
      rr(c, b.x, top, b.w, b.h);
      rr(c, cx - dw / 2, top - dh, dw, dh + 1);
      domeP(c, cx, top - dh + 1, dw * 0.46, dw * 0.52, b.pointed);
      rr(c, cx - dw * 0.07, top - dh - dw * 0.52 - dw * 0.18, dw * 0.14, dw * 0.2);
      spireP(c, cx, top - dh - dw * 0.52 - dw * 0.17, dw * 0.1, dw * 0.2);
    },
    onion: function (c, b) {
      var top = b.base - b.h, cx = b.x + b.w / 2, tw = b.w * 0.5;
      rr(c, b.x, top, b.w, b.h);
      rr(c, cx - tw / 2, top - b.w * 0.8, tw, b.w * 0.8);
      onionP(c, cx, top - b.w * 0.8 + 1, tw * 0.62, tw * 1.25);
      rr(c, cx - 0.6, top - b.w * 0.8 - tw * 1.25 - 6, 1.2, 7);
      rr(c, cx - 2.5, top - b.w * 0.8 - tw * 1.25 - 3.5, 5, 1);
    },
    mosque: function (c, b) {
      var top = b.base - b.h, cx = b.x + b.w / 2, dw = b.w * 0.5, k, mx;
      rr(c, b.x, top, b.w, b.h);
      domeP(c, cx - b.w * 0.3, top + 1, b.w * 0.13, b.w * 0.1);
      domeP(c, cx + b.w * 0.3, top + 1, b.w * 0.13, b.w * 0.1);
      rr(c, cx - dw * 0.5, top - dw * 0.18, dw, dw * 0.18 + 1);
      domeP(c, cx, top - dw * 0.18 + 1, dw * 0.5, dw * 0.42);
      rr(c, cx - 0.6, top - dw * 0.6 - 8, 1.2, 9);
      for (k = 0; k < (b.minarets || 2); k++) {
        mx = k % 2 === 0 ? b.x - 3 - Math.floor(k / 2) * 6 : b.x + b.w + 1 + Math.floor(k / 2) * 6;
        var mh = b.h + dw * 1.25;
        rr(c, mx, b.base - mh, 2.6, mh);
        rr(c, mx - 1, b.base - mh * 0.72, 4.6, 1.6);
        rr(c, mx - 1, b.base - mh * 0.9, 4.6, 1.4);
        spireP(c, mx + 1.3, b.base - mh + 0.5, 3.4, 11);
      }
    },
    tiled: function (c, b) {
      var top = b.base - b.h, rh = b.rh || b.w * 0.3, ov = b.w * 0.08;
      rr(c, b.x, top, b.w, b.h);
      c.moveTo(b.x - ov, top + 1.5);
      c.quadraticCurveTo(b.x + b.w * 0.12, top - rh * 0.2, b.x + b.w * 0.22, top - rh);
      c.lineTo(b.x + b.w * 0.78, top - rh);
      c.quadraticCurveTo(b.x + b.w * 0.88, top - rh * 0.2, b.x + b.w + ov, top + 1.5);
      c.closePath();
      rr(c, b.x + b.w * 0.2, top - rh - 2, b.w * 0.6, 2.5);
    },
    factory: function (c, b) {
      var top = b.base - b.h, n = Math.max(2, Math.floor(b.w / 14)), sw = b.w / n, k;
      rr(c, b.x, top, b.w, b.h);
      for (k = 0; k < n; k++) { c.moveTo(b.x + k * sw, top + 0.5); c.lineTo(b.x + k * sw, top - sw * 0.55); c.lineTo(b.x + (k + 1) * sw, top + 0.5); c.closePath(); }
      for (k = 0; k < (b.stacks || 0); k++) {
        var sx = b.x + b.w * (0.2 + 0.55 * k / Math.max(1, b.stacks - 1)) + (k ? 0 : 0), sh = b.h * (2.2 + 0.4 * (k % 2)), w0 = 7, w1 = 4.4;
        c.moveTo(sx - w0 / 2, top + 1); c.lineTo(sx - w1 / 2, top - sh); c.lineTo(sx + w1 / 2, top - sh); c.lineTo(sx + w0 / 2, top + 1); c.closePath();
        rr(c, sx - w1 / 2 - 0.8, top - sh, w1 + 1.6, 2);
      }
    },
    silo: function (c, b) {
      var top = b.base - b.h, n = Math.max(3, Math.floor(b.w / 9)), sw = b.w * 0.75 / n, k;
      for (k = 0; k < n; k++) { rr(c, b.x + k * sw, top + sw / 2, sw - 0.6, b.h - sw / 2); c.moveTo(b.x + k * sw + sw, top + sw / 2); c.arc(b.x + k * sw + sw / 2 - 0.3, top + sw / 2, sw / 2 - 0.3, 0, PI, true); }
      rr(c, b.x + b.w * 0.72, top - b.h * 0.45, b.w * 0.28, b.h * 1.45);
      rr(c, b.x + b.w * 0.76, top - b.h * 0.6, b.w * 0.18, b.h * 0.16);
    },
    tree: function (c, b) {
      var x = b.x + b.w / 2, y = b.base, h = b.h, w = b.w;
      if (b.t === 'pine') {
        c.moveTo(x - 1, y); c.lineTo(x - 1.5, y - h * 0.6); c.lineTo(x + 1.5, y - h * 0.6); c.lineTo(x + 1, y); c.closePath();
        c.moveTo(x - w / 2, y - h * 0.62);
        c.bezierCurveTo(x - w / 2, y - h * 1.02, x + w / 2, y - h * 1.02, x + w / 2, y - h * 0.62);
        c.quadraticCurveTo(x, y - h * 0.52, x - w / 2, y - h * 0.62); c.closePath();
      } else if (b.t === 'cypress') {
        c.moveTo(x, y - h); c.bezierCurveTo(x + w * 0.6, y - h * 0.6, x + w * 0.55, y - h * 0.1, x + w * 0.2, y);
        c.lineTo(x - w * 0.2, y); c.bezierCurveTo(x - w * 0.55, y - h * 0.1, x - w * 0.6, y - h * 0.6, x, y - h); c.closePath();
      } else if (b.t === 'poplar') {
        c.ellipse(x, y - h * 0.52, w * 0.5, h * 0.5, 0, 0, TAU);
      } else {
        c.moveTo(x + w * 0.5, y - h * 0.5); c.arc(x, y - h * 0.55, w * 0.5, 0, TAU);
        c.moveTo(x + w * 0.34, y - h * 0.75); c.arc(x + w * 0.1, y - h * 0.78, w * 0.3, 0, TAU);
        rr(c, x - 1.2, y - h * 0.4, 2.4, h * 0.4);
      }
    }
  };

  /* windows: floors every fh px; lit fraction by `lights`; blackout
     panes may glint with fire light (glint) */
  function windowsB(c, b, L, x, y, w, h) {
    if (w < 8 || h < 10) return;
    var fh = b.fh || 10, cw = b.cw || 7.5, R = rng(b.seed * 7 + 3), rows = Math.floor((h - 5) / fh), cols = Math.floor((w - 3) / cw), i, j, wx, wy;
    var pw = Math.min(3.4, cw * 0.46), ph = Math.min(5.2, fh * 0.52), lit = L.lights || 0;
    var bLit = lit === 2 ? R() < 0.85 : (lit === 1 ? R() < 0.3 : false), fLit, pane = L.paneA || 0;
    for (i = 0; i < rows; i++) {
      fLit = bLit && R() < (lit === 2 ? 0.6 : 0.3);
      for (j = 0; j < cols; j++) {
        wx = x + 2.5 + j * cw + (cw - pw) / 2; wy = y + 4 + i * fh;
        if (fLit && R() < (lit === 2 ? 0.8 : 0.55)) {
          c.fillStyle = rgba(mix(L.win, '#ffffff', R() * 0.2), 0.55 + R() * 0.4);
          c.fillRect(wx, wy, pw, ph);
        } else if (L.glint && R() < L.glint * (0.4 + i / Math.max(1, rows))) {
          c.fillStyle = rgba(L.key, 0.12 + R() * 0.28);
          c.fillRect(wx, wy, pw, ph);
        } else if (pane) {
          c.fillStyle = rgba('#000000', pane);
          c.fillRect(wx, wy, pw, ph);
        }
      }
    }
  }
  /* the main rectangles of a building (for faces, windows) */
  function rectsOf(b) {
    var out = [], y = b.base, i, t;
    if (b.k === 'deco') {
      for (i = 0; i < b.tiers.length; i++) { t = b.tiers[i]; out.push([b.x + (b.w - t.w) / 2, y - t.h, t.w, t.h]); y -= t.h; }
    } else if (b.k !== 'tree') out.push([b.x, b.base - b.h, b.w, b.h]);
    return out;
  }
  function bodyB(c, b, L) {
    var sn = L.snow ? 2.4 : 0;
    if (sn) {
      c.beginPath(); SIL[b.k](c, b); c.fillStyle = L.snowC || '#dfe7ee'; c.fill();
      c.save(); c.translate(0, sn);
    }
    bodyB2(c, b, L);
    if (sn) c.restore();
  }
  function bodyB2(c, b, L) {
    var rs = rectsOf(b), i, r, sw;
    c.beginPath(); SIL[b.k](c, b);
    c.fillStyle = b.fill || L.body; c.fill();
    if (b.k === 'tree') return;
    c.save();
    c.beginPath(); SIL[b.k](c, b); c.clip();
    for (i = 0; i < rs.length; i++) {
      r = rs[i];
      sw = Math.min(14, r[2] * 0.16);
      /* lit side face */
      if (L.side) {
        c.fillStyle = rgba(L.lit, L.sideA);
        c.fillRect(L.lx < 0 ? r[0] : r[0] + r[2] - sw, r[1], sw, r[3]);
        c.fillStyle = rgba(L.lit, L.sideA * 0.35);
        c.fillRect(L.lx < 0 ? r[0] + sw : r[0] + r[2] - sw - 1.2, r[1], 1.2, r[3]);
      }
      /* Deco piers on tall fronts */
      if (b.k === 'deco' && r[2] > 18) {
        var np = Math.floor(r[2] / 9), k;
        c.fillStyle = rgba(L.lit, 0.08 + L.sideA * 0.12);
        for (k = 1; k < np; k++) c.fillRect(r[0] + k * r[2] / np - 0.7, r[1] + 3, 1.4, r[3] - 3);
      }
      windowsB(c, b, L, r[0] + (L.lx < 0 ? sw : 0), r[1], r[2] - sw, r[3]);
    }
    /* sky light from above, fire / street light from below */
    var top = b.base - b.h - (b.k === 'deco' ? 0 : b.w * 0.4) - 30;
    if (L.topA > 0) {
      c.fillStyle = vgrad(c, top, b.base, [0, rgba(L.topC, L.topA), 0.35, rgba(L.topC, 0)]);
      c.fillRect(b.x - 10, top - 60, b.w + 20, b.base - top + 60);
    }
    if (L.upA > 0) {
      c.fillStyle = vgrad(c, b.base - Math.max(40, b.h * 0.9), b.base, [0, rgba(L.upC, 0), 1, rgba(L.upC, L.upA)]);
      c.fillRect(b.x - 10, top - 60, b.w + 20, b.base - top + 60);
    }
    c.restore();
  }
  /* paint a whole plane: haze-graded bodies, rim pass, body pass,
     ground haze at the foot. L: { body, lit, rim, rimW, lx, ly, key,
     win, lights, glint, side, sideA, topC, topA, upC, upA, haze, hazeA } */
  function paintPlane(c, blds, L) {
    var i, b;
    if (L.rimW > 0) {
      c.save(); c.translate(L.lx * L.rimW, L.ly * L.rimW);
      c.fillStyle = L.rim;
      for (i = 0; i < blds.length; i++) { c.beginPath(); SIL[blds[i].k](c, blds[i]); c.fill(); }
      c.restore();
    }
    for (i = 0; i < blds.length; i++) {
      b = blds[i];
      bodyB(c, b, L);
    }
  }

  /* ---- city styles: which kinds, heights, roof habits ---- */
  var STYLE = {
    london:    { k: [['pitched', 4], ['block', 4], ['church', 1], ['deco', 1], ['mansard', 0.5]], chim: 1, hMul: 0.8, style: 'wren' },
    paris:     { k: [['mansard', 8], ['block', 1], ['dome', 0.4], ['church', 0.3]], chim: 0, hMul: 0.85 },
    berlin:    { k: [['block', 5], ['mansard', 2], ['church', 0.6], ['dome', 0.4], ['deco', 0.6]], chim: 0.3, hMul: 0.95 },
    moscow:    { k: [['block', 5], ['onion', 1.4], ['church', 0.4], ['deco', 0.6], ['factory', 0.4]], chim: 0, hMul: 0.9, style: 'baroque' },
    newyork:   { k: [['deco', 6], ['block', 3]], chim: 0, tank: 1, hMul: 2.3 },
    washington:{ k: [['block', 5], ['dome', 0.5], ['tree', 3]], chim: 0, hMul: 0.55 },
    istanbul:  { k: [['pitched', 5], ['mosque', 1.2], ['block', 1.5], ['tree', 1.6]], chim: 0, hMul: 0.55, tree: 'cypress' },
    ankara:    { k: [['block', 5], ['deco', 1], ['pitched', 3], ['tree', 2]], chim: 0, hMul: 0.55, tree: 'poplar' },
    rome:      { k: [['block', 4], ['pitched', 3], ['dome', 0.6], ['church', 0.5], ['tree', 1.6]], chim: 0, hMul: 0.65, tree: 'pine', style: 'campanile' },
    warsaw:    { k: [['gable', 5], ['block', 2.5], ['church', 0.8], ['mansard', 1]], chim: 0.4, hMul: 0.85, style: 'baroque' },
    stalingrad:{ k: [['block', 6], ['factory', 1.6], ['pitched', 1]], chim: 0, hMul: 0.8 },
    tokyo:     { k: [['tiled', 8], ['block', 1.2], ['tree', 1]], chim: 0, hMul: 0.4, tree: 'pine' },
    hiroshima: { k: [['tiled', 8], ['block', 1], ['tree', 0.8]], chim: 0, hMul: 0.4, tree: 'pine' },
    generic:   { k: [['block', 5], ['pitched', 3], ['church', 0.6], ['mansard', 1], ['factory', 0.3]], chim: 0.4, hMul: 0.85 }
  };
  var LM_STYLE = { eiffel: 'paris', bigben: 'london', stpauls: 'london', kremlin: 'moscow', brandenburg: 'berlin',
                   reichstag: 'berlin', liberty: 'newyork', capitol: 'washington', galata: 'istanbul', hagia: 'istanbul',
                   ankara: 'ankara', colosseum: 'rome', warsaw: 'warsaw', stalingrad: 'stalingrad', diet: 'tokyo',
                   fuji: 'tokyo', pagoda: 'tokyo', genbaku: 'hiroshima' };
  function pickW(R, list) {
    var tot = 0, i, r;
    for (i = 0; i < list.length; i++) tot += list[i][1];
    r = R() * tot;
    for (i = 0; i < list.length; i++) { r -= list[i][1]; if (r <= 0) return list[i][0]; }
    return list[0][0];
  }
  /* genSkyline(style, x0, x1, base, hLo, hHi, seed, gap[, holes]) — holes:
     [[x0,x1,hCap]] keep buildings low where a landmark stands */
  function genSkyline(style, x0, x1, base, hLo, hHi, seed, gap, holes) {
    var S = STYLE[style] || STYLE.generic, R = rng(seed), out = [], x = x0, k, w, h, b, i, cap, hm = S.hMul;
    while (x < x1) {
      k = pickW(R, S.k);
      w = k === 'tree' ? 8 + R() * 10 : (k === 'church' ? 36 + R() * 30 : (k === 'factory' ? 50 + R() * 50 : (k === 'tiled' ? 22 + R() * 26 : 20 + R() * 46)));
      h = lerp(hLo, hHi, Math.pow(R(), 1.6)) * (k === 'deco' ? 1.25 : (k === 'tiled' ? 0.55 : (k === 'tree' ? 0.5 : 1))) * (k === 'deco' || k === 'block' ? hm : Math.min(1, hm + 0.2));
      cap = 1e9;
      for (i = 0; holes && i < holes.length; i++) {
        if (x + w > holes[i][0] && x < holes[i][1]) cap = Math.min(cap, holes[i][2]);
      }
      if (h > cap) h = cap * (0.7 + 0.3 * R());
      if (h < 6) { x += w * 0.6; continue; }
      b = { k: k, x: x, w: w, h: h, base: base + R() * 2, seed: (seed * 31 + out.length * 977) | 0 };
      if (k === 'deco') {
        var tiers = [], th = h, tw = w, n = 1 + Math.floor(R() * 3), j;
        for (j = 0; j < n; j++) { var hh = j === n - 1 ? th : th * (0.5 + R() * 0.2); tiers.push({ w: tw, h: hh }); th -= hh; tw *= 0.72 + R() * 0.12; if (th < 4) break; }
        b.tiers = tiers; b.crown = ['spire', 'step', 'fins', 'none', 'needle'][Math.floor(R() * (style === 'newyork' ? 5 : 4))];
        b.fh = 7 + R() * 2; b.cw = 5.5 + R() * 1.5;
      }
      if (k === 'block') { b.chim = R() < S.chim ? 1 + Math.floor(R() * 3) : 0; b.tank = S.tank && R() < 0.4; b.mast = R() < 0.08 ? 10 + R() * 14 : 0; }
      if (k === 'pitched') { b.chim = S.chim ? 1 + Math.floor(R() * 3) : 0; b.rh = Math.min(w * 0.3, 12 + R() * 6); }
      if (k === 'church') { b.h = h * 0.45; b.th = h * (0.9 + R() * 0.7); b.style = S.style === 'wren' ? (R() < 0.7 ? 'wren' : 'gothic') : (S.style === 'baroque' ? (R() < 0.6 ? 'baroque' : 'gothic') : 'gothic'); b.tw = 9 + R() * 6; b.tpos = R() < 0.5 ? 0.08 : 0.72; }
      if (k === 'gable') { b.steep = 0.6 + R() * 0.5; b.stepped = R() < 0.35; b.w = Math.min(w, 30); }
      if (k === 'dome') { b.pointed = style !== 'paris' && R() < 0.5; }
      if (k === 'mosque') { b.w = 48 + R() * 30; b.h = h * 0.5; b.minarets = R() < 0.5 ? 2 : 4; }
      if (k === 'onion') { b.w = 16 + R() * 10; }
      if (k === 'factory') { b.h = h * 0.4; b.stacks = 1 + Math.floor(R() * 3); }
      if (k === 'tree') { b.t = S.tree || 'round'; b.h = (S.tree === 'poplar' || S.tree === 'cypress') ? 30 + R() * 20 : 16 + R() * 14; b.w = S.tree === 'pine' ? 20 + R() * 14 : (S.tree === 'cypress' ? 8 + R() * 4 : 10 + R() * 8); }
      out.push(b);
      x += b.w + (gap || 0) * R() - 1;
    }
    return out;
  }

  /* ------------------------------------------------------------------
     6. Landmarks.  Each is drawn in units (u = height / 100) with the
        origin at its base centre, y up = negative.
        { bb:[x0,x1,top], sil(c,u,d), holes?(c,u,d), det(c,u,L,d),
          post?(c,u,L,d) }   d = damage 0..1 (ruins)
        L: { body, lit, rim, rimW, lx, ly, key, win, lights, sideA,
             upC, upA, topC, topA, line }
     ------------------------------------------------------------------ */
  function R_(c, u, x, y, w, h) { c.rect(x * u, y * u, w * u, h * u); }
  function P_(c, u, pts) {
    c.moveTo(pts[0] * u, pts[1] * u);
    for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * u, pts[i + 1] * u);
    c.closePath();
  }
  function D_(c, u, cx, by, rx, ry, pointed) { domeP(c, cx * u, by * u, rx * u, ry * u, pointed); }
  function O_(c, u, cx, by, r, h) { onionP(c, cx * u, by * u, r * u, h * u); }
  function S_(c, u, cx, by, w, h) { spireP(c, cx * u, by * u, w * u, h * u); }
  function C_(c, u, x, y, r) { c.moveTo((x + r) * u, y * u); c.arc(x * u, y * u, r * u, 0, TAU); }
  /* fill helpers inside a clip */
  function fR(c, u, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x * u, y * u, w * u, h * u); }
  function litSide(c, u, L, x, y, w, h, frac, a) {
    var fw = w * (frac || 0.3);
    c.fillStyle = rgba(L.lit, a === undefined ? L.sideA : a);
    c.fillRect((L.lx < 0 ? x : x + w - fw) * u, y * u, fw * u, h * u);
  }
  function cylShade(c, u, L, x, y, w, h, a) {
    var gr = c.createLinearGradient(x * u, 0, (x + w) * u, 0), A = a === undefined ? 1 : a;
    var l = rgba(L.lit, 0.75 * A * (L.sideA + 0.3)), m = rgba(L.lit, 0.12 * A), d = rgba('#000000', 0.28 * A);
    if (L.lx < 0) { gr.addColorStop(0, l); gr.addColorStop(0.45, m); gr.addColorStop(1, d); }
    else { gr.addColorStop(0, d); gr.addColorStop(0.55, m); gr.addColorStop(1, l); }
    c.fillStyle = gr; c.fillRect(x * u, y * u, w * u, h * u);
  }
  function domeShade(c, u, L, cx, by, rx, ry) {
    var gx = (cx + L.lx * rx * 0.55) * u, gy = (by - ry * 0.55) * u;
    c.fillStyle = rgrad(c, gx, gy, 0, rx * 1.5 * u, [0, rgba(L.lit, 0.55 + L.sideA * 0.4), 0.45, rgba(L.lit, 0.12), 1, rgba('#000000', 0.25)]);
    c.fillRect((cx - rx) * u, (by - ry) * u, rx * 2 * u, ry * u);
  }
  function ribs(c, u, L, cx, by, rx, ry, n, a) {
    var i, k;
    c.strokeStyle = rgba(L.line, a || 0.5); c.lineWidth = Math.max(0.6, 0.35 * u);
    for (i = 1; i < n; i++) {
      k = -1 + 2 * i / n;
      c.beginPath();
      c.ellipse(cx * u, by * u, Math.abs(k) * rx * u, ry * u, 0, k < 0 ? PI : PI * 1.5, k < 0 ? PI * 1.5 : TAU);
      c.stroke();
    }
  }
  function winRows(c, u, L, x0, x1, y0, rows, rowH, step, ww, wh, seed, arch) {
    var R = rng(seed), i, x, y, on, lp = L.lights === 2 ? 0.5 : (L.lights === 1 ? 0.12 : 0);
    for (i = 0; i < rows; i++) {
      y = y0 - i * rowH;
      for (x = x0; x + ww <= x1 + 0.01; x += step) {
        on = R();
        if (on < lp) c.fillStyle = rgba(L.win, 0.6 + R() * 0.4);
        else if (L.glint && on < lp + L.glint) c.fillStyle = rgba(L.key, 0.2 + R() * 0.3);
        else c.fillStyle = rgba('#000000', 0.32);
        c.beginPath();
        if (arch) { c.moveTo(x * u, y * u); c.lineTo(x * u, (y - wh + ww / 2) * u); c.arc((x + ww / 2) * u, (y - wh + ww / 2) * u, ww / 2 * u, PI, 0); c.lineTo((x + ww) * u, y * u); c.closePath(); }
        else c.rect(x * u, (y - wh) * u, ww * u, wh * u);
        c.fill();
      }
    }
  }
  function stripes(c, u, col, a, x0, x1, y0, y1, step, w) {
    c.fillStyle = rgba(col, a);
    for (var x = x0; x <= x1; x += step) c.fillRect(x * u, y1 * u, w * u, (y0 - y1) * u);
  }
  function horse(c, u, x, y, s, dir) {
    /* rearing stylised horse, facing dir (±1); x,y = hind hooves */
    var k = s * dir;
    c.moveTo(x * u, y * u);
    c.lineTo((x + 0.6 * k) * u, (y - 3 * s) * u);
    c.quadraticCurveTo((x + 2.6 * k) * u, (y - 4.6 * s) * u, (x + 4.4 * k) * u, (y - 5 * s) * u);
    c.lineTo((x + 5.6 * k) * u, (y - 8.2 * s) * u);
    c.lineTo((x + 6.8 * k) * u, (y - 8.4 * s) * u);
    c.lineTo((x + 7.3 * k) * u, (y - 7.4 * s) * u);
    c.lineTo((x + 6.3 * k) * u, (y - 6.4 * s) * u);
    c.lineTo((x + 6.4 * k) * u, (y - 4.6 * s) * u);
    c.lineTo((x + 7.4 * k) * u, (y - 3.4 * s) * u);
    c.lineTo((x + 6.8 * k) * u, (y - 3 * s) * u);
    c.lineTo((x + 5.2 * k) * u, (y - 3.8 * s) * u);
    c.lineTo((x + 4 * k) * u, (y - 3.2 * s) * u);
    c.lineTo((x + 1.6 * k) * u, (y - 2.9 * s) * u);
    c.lineTo((x + 1.2 * k) * u, y * u);
    c.closePath();
  }
  function star5(c, x, y, r) {
    var i, a;
    for (i = 0; i < 10; i++) {
      a = -PI / 2 + i * PI / 5;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * (i % 2 ? r * 0.42 : r), y + Math.sin(a) * (i % 2 ? r * 0.42 : r));
    }
    c.closePath();
  }

  /* a steel dome frame: rim pass then body pass (strokes only) */
  function skelPass(c, u, L, pass) {
    var off = Math.max(0.8, (L.rimW || 1) * 0.8);
    c.save();
    if (!pass) { c.translate(L.lx * off, L.ly * off); c.strokeStyle = L.rimW > 0 ? L.rim : L.lit; c.lineWidth = Math.max(0.9, 0.9 * u); }
    else { c.strokeStyle = L.body; c.lineWidth = Math.max(0.7, 0.68 * u); }
  }
  function skelDome(c, u, L, cx, by, rx, ry, n, rings) {
    var pass, i, f, r2, fr, yy, ww;
    for (pass = 0; pass < 2; pass++) {
      skelPass(c, u, L, pass);
      c.beginPath();
      c.ellipse(cx * u, by * u, rx * u, ry * u, 0, PI, TAU);
      for (i = 1; i < n; i++) {
        f = -1 + 2 * i / n; r2 = Math.abs(f) * rx;
        if (r2 < 0.01) { c.moveTo(cx * u, by * u); c.lineTo(cx * u, (by - ry) * u); continue; }
        if (f < 0) { c.moveTo((cx - r2) * u, by * u); c.ellipse(cx * u, by * u, r2 * u, ry * u, 0, PI, PI * 1.5); }
        else { c.moveTo((cx + r2) * u, by * u); c.ellipse(cx * u, by * u, r2 * u, ry * u, 0, TAU, PI * 1.5, true); }
      }
      for (i = 1; i <= rings; i++) {
        fr = i / (rings + 1); yy = by - ry * fr; ww = rx * Math.sqrt(1 - fr * fr);
        c.moveTo((cx - ww) * u, yy * u); c.lineTo((cx + ww) * u, yy * u);
      }
      c.stroke();
      c.restore();
    }
  }
  function skelBox(c, u, L, x, y, w, h) {
    for (var pass = 0; pass < 2; pass++) {
      skelPass(c, u, L, pass);
      c.beginPath(); c.rect(x * u, y * u, w * u, h * u); c.moveTo(x * u, y * u); c.lineTo((x + w) * u, (y + h) * u); c.moveTo((x + w) * u, y * u); c.lineTo(x * u, (y + h) * u);
      c.stroke(); c.restore();
    }
  }

  var LMK = {};

  LMK.eiffel = {
    bb: [-22, 22, -102],
    prof: [[-20, 0], [-15.8, -9], [-12.6, -17.5], [-9, -25], [-6.6, -34.5], [-4.6, -44], [-3.2, -56], [-2.3, -68], [-1.7, -80], [-1.25, -87], [-0.8, -92]],
    sil: function (c, u) {
      var P = LMK.eiffel.prof, i;
      c.moveTo(P[0][0] * u, 0);
      for (i = 1; i < P.length; i++) c.lineTo(P[i][0] * u, P[i][1] * u);
      c.lineTo(-0.22 * u, -101.5 * u); c.lineTo(0.22 * u, -101.5 * u);
      for (i = P.length - 1; i >= 0; i--) c.lineTo(-P[i][0] * u, P[i][1] * u);
      c.closePath();
      R_(c, u, -14.2, -19.2, 28.4, 2.6); R_(c, u, -8.8, -36, 17.6, 1.9); R_(c, u, -2.4, -85.5, 4.8, 3.2);
    },
    holes: function (c, u) {
      c.moveTo(-12.6 * u, 0.5 * u);
      c.bezierCurveTo(-11.4 * u, -8.5 * u, -5.4 * u, -13.3 * u, 0, -13.6 * u);
      c.bezierCurveTo(5.4 * u, -13.3 * u, 11.4 * u, -8.5 * u, 12.6 * u, 0.5 * u);
      c.closePath();
      c.moveTo(-6.3 * u, -19.3 * u); c.lineTo(-3.4 * u, -31.2 * u); c.quadraticCurveTo(0, -33.2 * u, 3.4 * u, -31.2 * u); c.lineTo(6.3 * u, -19.3 * u); c.closePath();
      c.moveTo(-2.9 * u, -36.2 * u); c.lineTo(-1.3 * u, -47 * u); c.lineTo(1.3 * u, -47 * u); c.lineTo(2.9 * u, -36.2 * u); c.closePath();
    },
    det: function (c, u, L) {
      var y, s = 2.3, x;
      c.strokeStyle = rgba(L.line, 0.55); c.lineWidth = Math.max(0.5, 0.28 * u);
      c.beginPath();
      for (x = -24; x < 24; x += s) {
        c.moveTo(x * u, 0); c.lineTo((x + 26) * u, -100 * u * 0.26);
        c.moveTo(x * u, 0); c.lineTo((x - 26) * u, -100 * u * 0.26);
      }
      for (y = -26; y > -100; y -= s * 1.6) { c.moveTo(-8 * u, y * u); c.lineTo(8 * u, (y - 4) * u); c.moveTo(8 * u, y * u); c.lineTo(-8 * u, (y - 4) * u); }
      c.stroke();
      c.fillStyle = rgba(L.lit, 0.35 + L.sideA * 0.4);
      c.fillRect(-14.2 * u, -19.2 * u, 28.4 * u, 0.8 * u); c.fillRect(-8.8 * u, -36 * u, 17.6 * u, 0.6 * u);
      litSide(c, u, L, -21, -100, 42, 100, 0.5, L.sideA * 0.45);
      if (L.lights === 2) { c.fillStyle = rgba(L.win, 0.8); c.fillRect(-2 * u, -84.5 * u, 4 * u, 1.2 * u); }
    }
  };

  LMK.bigben = {
    bb: [-100, 9, -102],
    sil: function (c, u) {
      var x;
      R_(c, u, -6, -56, 12, 56); R_(c, u, -6.9, -67.4, 13.8, 11.4); R_(c, u, -7.3, -68.4, 14.6, 1.3);
      R_(c, u, -6.2, -75.5, 12.4, 7.2);
      P_(c, u, [-6.2, -75.4, -2.1, -91, 2.1, -91, 6.2, -75.4]);
      R_(c, u, -1.3, -95, 2.6, 4.2); S_(c, u, 0, -94.8, 2.4, 6.8);
      S_(c, u, -6, -75, 1.6, 5.4); S_(c, u, 6, -75, 1.6, 5.4); S_(c, u, -6.2, -55.8, 1.8, 4.6); S_(c, u, 6.2, -55.8, 1.8, 4.6);
      /* the Palace of Westminster */
      R_(c, u, -84, -23, 78, 23);
      P_(c, u, [-82, -23, -80, -28.5, -8, -28.5, -6, -23]);
      for (x = -83; x < -8; x += 3.6) S_(c, u, x, -22.6, 0.9, 3.6);
      R_(c, u, -55.5, -43, 7, 20); S_(c, u, -52, -42.8, 7.2, 22); R_(c, u, -52.25, -68, 0.5, 4);
      R_(c, u, -97, -70, 12.5, 70); S_(c, u, -97, -69.8, 1.8, 6); S_(c, u, -84.5, -69.8, 1.8, 6);
      R_(c, u, -91.1, -79, 0.6, 9);
      R_(c, u, -100, -14, 16, 14);
    },
    det: function (c, u, L) {
      var clockLit = L.lights >= 2;
      stripes(c, u, L.line, 0.35, -5.2, 5.2, -1, -55.5, 2.08, 0.35);
      litSide(c, u, L, -6, -95, 12, 95, 0.32);
      c.fillStyle = rgba(L.line, 0.5);
      c.fillRect(-6 * u, -30 * u, 12 * u, 0.5 * u); c.fillRect(-6 * u, -45 * u, 12 * u, 0.5 * u);
      /* belfry openings */
      c.fillStyle = rgba('#000000', 0.4);
      c.fillRect(-4.6 * u, -74 * u, 2.2 * u, 5 * u); c.fillRect(-1.1 * u, -74 * u, 2.2 * u, 5 * u); c.fillRect(2.4 * u, -74 * u, 2.2 * u, 5 * u);
      /* clock face */
      c.beginPath(); C_(c, u, 0, -61.6, 4.3);
      c.fillStyle = clockLit ? rgba('#fff3d0', 0.95) : rgba(mix(L.body, L.lit, 0.55), 0.9); c.fill();
      c.strokeStyle = rgba(clockLit ? '#6b5320' : L.body, 0.9); c.lineWidth = 0.45 * u; c.beginPath(); C_(c, u, 0, -61.6, 3.6); c.stroke();
      c.beginPath(); c.moveTo(0, -61.6 * u); c.lineTo(0, -64.6 * u); c.moveTo(0, -61.6 * u); c.lineTo(2 * u, -61 * u); c.stroke();
      /* palace tracery and windows */
      stripes(c, u, L.line, 0.3, -83, -8, -1, -22.5, 3.6, 0.4);
      winRows(c, u, L, -82, -9, -4, 3, 6.2, 3.6, 1.2, 3.8, 41, true);
      litSide(c, u, L, -97, -70, 12.5, 70, 0.3);
      winRows(c, u, L, -95, -86, -8, 8, 7.6, 3, 1.1, 4.2, 43, true);
    }
  };

  LMK.stpauls = {
    bb: [-50, 50, -101],
    sil: function (c, u) {
      R_(c, u, -48, -26, 96, 26); R_(c, u, -48.5, -27.6, 97, 1.8);
      P_(c, u, [-13, -27.4, 0, -33.4, 13, -27.4]);
      R_(c, u, -17.5, -44.2, 35, 17); R_(c, u, -18.6, -45.6, 37.2, 1.7);
      R_(c, u, -14.2, -51, 28.4, 5.6);
      D_(c, u, 0, -50.6, 14.8, 21.8, true);
      R_(c, u, -2.7, -83.6, 5.4, 12); D_(c, u, 0, -83.4, 3, 2.8, true);
      C_(c, u, 0, -87.8, 1.3); R_(c, u, -0.36, -100, 0.72, 11.5); R_(c, u, -1.9, -96.6, 3.8, 0.72);
      R_(c, u, -47.5, -46, 10, 20); R_(c, u, -46.6, -54, 8.2, 8.2);
      c.moveTo(-47 * u, -54 * u); c.bezierCurveTo(-47 * u, -58 * u, -43.2 * u, -58.5 * u, -42.5 * u, -62 * u);
      c.bezierCurveTo(-41.8 * u, -58.5 * u, -38 * u, -58 * u, -38 * u, -54 * u); c.closePath();
      R_(c, u, -42.8, -65.5, 0.6, 4); C_(c, u, -42.5, -62.6, 0.8);
      D_(c, u, 48, -18, 5, 9);
    },
    det: function (c, u, L, d) {
      var i, x;
      /* colonnade of the drum: lit columns on the light side */
      for (i = 0; i < 16; i++) {
        var a = -PI / 2 + (i + 0.5) * PI / 16, cx = Math.sin(a) * 17, w = Math.max(0.35, Math.cos(a) * 1.5);
        var lit = (L.lx < 0 ? -Math.sin(a) : Math.sin(a)) * 0.5 + 0.5;
        c.fillStyle = rgba(L.lit, 0.15 + 0.6 * lit * (L.sideA + 0.25));
        c.fillRect((cx - w / 2) * u, -43.8 * u, w * u, 15.8 * u);
      }
      c.fillStyle = rgba('#000000', 0.35); c.fillRect(-17.5 * u, -30 * u, 35 * u, 1.2 * u);
      domeShade(c, u, L, 0, -50.6, 14.8, 21.8);
      ribs(c, u, L, 0, -50.6, 14.8, 21.8, 9, 0.35);
      cylShade(c, u, L, -14.2, -51, 28.4, 5.6, 0.8);
      cylShade(c, u, L, -2.7, -83.6, 5.4, 12, 0.9);
      winRows(c, u, L, -46, 46, -3, 2, 12, 5.2, 2, 6.4, 11, true);
      c.fillStyle = rgba(L.line, 0.45); c.fillRect(-48 * u, -14 * u, 96 * u, 0.6 * u);
      litSide(c, u, L, -47.5, -65, 10, 65, 0.35);
      for (x = -46; x < -38; x += 2) { c.fillStyle = rgba('#000000', 0.3); c.fillRect(x * u, -53 * u, 0.9 * u, 6 * u); }
      c.fillStyle = rgba(L.key, 0.5 + 0.3 * L.sideA); c.beginPath(); C_(c, u, 0, -87.8, 1.1); c.fill();
    }
  };

  LMK.kremlin = {
    bb: [-104, 104, -94],
    sil: function (c, u) {
      var x;
      R_(c, u, -104, -13, 208, 13);
      for (x = -104; x < 104; x += 3.3) P_(c, u, [x, -12.8, x, -15.6, x + 0.95, -14.7, x + 1.9, -15.6, x + 1.9, -12.8]);
      /* Spasskaya */
      R_(c, u, 16, -40, 12, 27.2); R_(c, u, 16.8, -49.5, 10.4, 9.6); R_(c, u, 18, -57.5, 8, 8.2);
      P_(c, u, [17.6, -57.2, 22, -84, 26.4, -57.2]);
      S_(c, u, 16.2, -40, 1.6, 5); S_(c, u, 27.8, -40, 1.6, 5); S_(c, u, 17, -49.4, 1.2, 4); S_(c, u, 27, -49.4, 1.2, 4);
      /* Ivan the Great */
      R_(c, u, -44, -42, 12, 29.2); R_(c, u, -43, -58, 10, 16.2); R_(c, u, -41.8, -68, 7.6, 10.2);
      R_(c, u, -40.6, -72.2, 5.2, 4.4); O_(c, u, -38, -72, 3.6, 8.4); R_(c, u, -38.3, -86, 0.6, 6.4); R_(c, u, -39.8, -83.6, 3.6, 0.6);
      /* Senate dome and flagstaff */
      R_(c, u, -24, -21, 26, 8.4); D_(c, u, -11, -20.8, 6, 5.2); R_(c, u, -11.25, -40, 0.5, 14.5);
      /* St Basil's */
      R_(c, u, 64, -44, 10, 31.2); P_(c, u, [64.2, -43.8, 69, -70, 73.8, -43.8]); O_(c, u, 69, -69.5, 1.6, 4); R_(c, u, 68.8, -76, 0.4, 3);
      R_(c, u, 55.5, -34, 5, 21.2); O_(c, u, 58, -33.8, 3.8, 9.4); R_(c, u, 57.8, -46, 0.4, 3);
      R_(c, u, 80, -36, 5.4, 23.2); O_(c, u, 82.7, -35.8, 4.2, 10.2); R_(c, u, 82.5, -49, 0.4, 3);
      R_(c, u, 60.5, -40, 4, 27.2); O_(c, u, 62.5, -39.8, 2.8, 7); R_(c, u, 76, -41, 4, 28.2); O_(c, u, 78, -40.8, 3, 7.6);
    },
    upK: 0.45,
    det: function (c, u, L) {
      var x, brick = mix(L.body, '#6e1e1a', 0.6);
      c.fillStyle = rgba(brick, 0.9); c.fillRect(-104 * u, -16 * u, 208 * u, 16 * u);
      c.fillRect(16 * u, -84 * u, 12 * u, 71 * u);
      c.fillStyle = vgrad(c, -16 * u, 0, [0, rgba(L.lit, 0.22), 0.3, rgba(L.lit, 0), 1, rgba('#000000', 0.25)]); c.fillRect(-104 * u, -16 * u, 208 * u, 16 * u);
      litSide(c, u, L, 16, -84, 12, 71, 0.35);
      c.fillStyle = rgba(L.lit, 0.35); for (x = -104; x < 104; x += 26) c.fillRect(x * u, -12 * u, 0.5 * u, 12 * u);
      /* clock */
      c.beginPath(); C_(c, u, 22, -45, 2.4); c.fillStyle = rgba(L.lights >= 1 ? '#e8d49a' : mix(L.body, L.lit, 0.5), 0.75); c.fill();
      /* white bell tower */
      c.fillStyle = rgba(mix(L.lit, '#e8e0cc', 0.4), 0.28 + L.sideA * 0.3); c.fillRect(-44 * u, -72 * u, 12 * u, 60 * u);
      cylShade(c, u, L, -44, -72, 12, 60, 0.8);
      c.fillStyle = rgba('#d4b35e', 0.45); c.fillRect(-42 * u, -80.5 * u, 8 * u, 9 * u);
      c.fillStyle = rgba('#000000', 0.35); c.fillRect(-42 * u, -55 * u, 2 * u, 5 * u); c.fillRect(-36.5 * u, -55 * u, 2 * u, 5 * u); c.fillRect(-41 * u, -65 * u, 1.6 * u, 4 * u); c.fillRect(-36.5 * u, -65 * u, 1.6 * u, 4 * u);
      /* onion stripes */
      c.fillStyle = rgba(mix(L.lit, '#3f7a5a', 0.4), 0.35); c.fillRect(55 * u, -44 * u, 34 * u, 3 * u); c.fillRect(55 * u, -39 * u, 34 * u, 2 * u);
      c.fillStyle = rgba(mix(L.lit, '#b0302a', 0.4), 0.3); c.fillRect(55 * u, -41 * u, 34 * u, 2 * u);
      litSide(c, u, L, 55, -76, 34, 63, 0.4, L.sideA * 0.6);
    },
    post: function (c, u, L) {
      /* ruby star over the Spasskaya */
      c.fillStyle = rgrad(c, 22 * u, -88.5 * u, 0, 9 * u, [0, rgba('#ff5a4a', 0.45), 1, rgba('#ff5a4a', 0)]);
      c.fillRect(13 * u, -97.5 * u, 18 * u, 18 * u);
      c.beginPath(); star5(c, 22 * u, -88.5 * u, 3.8 * u); c.fillStyle = '#c0282c'; c.fill();
      c.beginPath(); star5(c, 22 * u, -88.5 * u, 2.2 * u); c.fillStyle = rgba('#ff8a6a', 0.7); c.fill();
    }
  };

  LMK.brandenburg = {
    bb: [-92, 92, -101],
    cols: [-45, -27.5, -9.5, 9.5, 27.5, 45],
    sil: function (c, u, d) {
      var i, q = LMK.brandenburg.cols;
      R_(c, u, -72, -4, 144, 4);
      for (i = 0; i < 6; i++) R_(c, u, q[i] - 3.3, -52.5, 6.6, 49);
      R_(c, u, -52.5, -62.5, 105, 10.4); R_(c, u, -53.5, -63.6, 107, 1.4);
      R_(c, u, -40, -70.5, 80, 7.2); R_(c, u, -26, -77, 52, 6.8);
      R_(c, u, -91, -38, 22, 34.2); P_(c, u, [-92, -37.8, -80, -44, -68, -37.8]);
      R_(c, u, 69, -38, 22, 34.2); P_(c, u, [68, -37.8, 80, -44, 92, -37.8]);
      R_(c, u, -69.5, -30, 18, 26); R_(c, u, 51.5, -30, 18, 26);
      if (d < 0.6) {
        /* the quadriga */
        R_(c, u, -5.2, -83.5, 10.4, 6.8);
        horse(c, u, -9, -77, 0.95, -1); horse(c, u, -5, -77, 1.05, -1); horse(c, u, 5, -77, 1.05, 1); horse(c, u, 9, -77, 0.95, 1);
        P_(c, u, [-2, -83.5, -1.4, -94.5, 1.4, -94.5, 2, -83.5]);
        C_(c, u, 0, -96.3, 1.5);
        P_(c, u, [-1.2, -92.5, -5.5, -97, -3.6, -91.5]); P_(c, u, [1.2, -92.5, 5.5, -97, 3.6, -91.5]);
        R_(c, u, 2.6, -100.5, 0.55, 12); C_(c, u, 2.9, -100, 1.3);
      } else {
        P_(c, u, [-6, -77, -4, -82, 1, -80.5, 4, -84, 6, -77]);
      }
    },
    det: function (c, u, L, d) {
      var i, q = LMK.brandenburg.cols;
      for (i = 0; i < 6; i++) {
        cylShade(c, u, L, q[i] - 3.3, -52.5, 6.6, 49, 1);
        stripes(c, u, '#000000', 0.18, q[i] - 2.4, q[i] + 2.4, -4, -52.5, 1.2, 0.3);
      }
      c.fillStyle = rgba('#000000', 0.28);
      for (i = -50; i < 52; i += 4.2) c.fillRect(i * u, -61 * u, 1.3 * u, 6.2 * u);
      c.fillStyle = rgba(L.lit, 0.3 + L.sideA * 0.3); c.fillRect(-52.5 * u, -62.4 * u, 105 * u, 1 * u);
      litSide(c, u, L, -40, -77, 80, 14.5, 0.25);
      c.fillStyle = rgba('#000000', 0.3); c.fillRect(-36 * u, -69 * u, 72 * u, 4.4 * u);
      litSide(c, u, L, -91, -44, 22, 40, 0.4); litSide(c, u, L, 69, -44, 22, 40, 0.4);
      winRows(c, u, L, -88, -73, -8, 2, 12, 5, 2.2, 7, 5, true);
      winRows(c, u, L, 72, 88, -8, 2, 12, 5, 2.2, 7, 6, true);
      if (d > 0) { c.fillStyle = rgba('#000000', 0.25 * d); c.fillRect(-92 * u, -101 * u, 184 * u, 101 * u); }
    }
  };

  LMK.reichstag = {
    bb: [-101, 101, -92],
    sil: function (c, u, d) {
      R_(c, u, -80, -42, 160, 42); R_(c, u, -81, -43.6, 162, 1.8);
      R_(c, u, -100, -56, 22, 56); R_(c, u, 78, -56, 22, 56);
      R_(c, u, -99, -60, 4, 5); R_(c, u, -83, -60, 4, 5); R_(c, u, 79, -60, 4, 5); R_(c, u, 95, -60, 4, 5);
      R_(c, u, -23, -46, 46, 46); P_(c, u, [-25, -45.6, 0, -55, 25, -45.6]);
      R_(c, u, -25, -59, 50, 13.6);
    },
    holes: function (c, u, d) {
      var i, x, R = rng(501);
      if (d <= 0) return;
      for (i = 0; i < 14 * d; i++) {
        x = -76 + R() * 150;
        c.rect(x * u, (-42 + R() * 4) * u, (2 + R() * 4) * u, (1 + R() * 3) * u);
      }
      c.moveTo(-100 * u, -56 * u); c.lineTo(-92 * u, -50 * u); c.lineTo(-86 * u, -56 * u); c.closePath();
      c.moveTo(86 * u, -56 * u); c.lineTo(91 * u, -52 * u); c.lineTo(96 * u, -56.5 * u); c.closePath();
    },
    det: function (c, u, L, d) {
      var i;
      litSide(c, u, L, -100, -60, 22, 60, 0.4); litSide(c, u, L, 78, -60, 22, 60, 0.4);
      for (i = 0; i < 6; i++) cylShade(c, u, L, -20 + i * 7.3, -45.5, 3.4, 45, 0.9);
      c.fillStyle = rgba('#000000', 0.25); c.fillRect(-23 * u, -46 * u, 46 * u, 2 * u);
      winRows(c, u, L, -76, -27, -6, 3, 12, 4.6, 2.2, 7.4, 21, true);
      winRows(c, u, L, 27, 76, -6, 3, 12, 4.6, 2.2, 7.4, 22, true);
      winRows(c, u, L, -97, -81, -8, 4, 12, 5, 2.4, 7, 23, true);
      winRows(c, u, L, 81, 97, -8, 4, 12, 5, 2.4, 7, 24, true);
      if (d > 0) {
        c.fillStyle = vgrad(c, -60 * u, 0, [0, rgba('#000000', 0.35 * d), 1, rgba('#000000', 0.05)]);
        c.fillRect(-101 * u, -60 * u, 202 * u, 60 * u);
      }
    },
    post: function (c, u, L, d) {
      /* the dome: a steel skeleton against the sky (after 1933 and 1945) */
      skelDome(c, u, L, 0, -59, 21, 24, 8, 3);
      skelBox(c, u, L, -3, -88, 6, 5);
    }
  };

  LMK.liberty = {
    bb: [-50, 50, -103],
    sil: function (c, u) {
      P_(c, u, [-48, 0, -40, -8, -28, -8, -24, -11.2, 24, -11.2, 28, -8, 40, -8, 48, 0]);
      R_(c, u, -13, -24.2, 26, 13.2);
      P_(c, u, [-11, -24, -9.6, -46, 9.6, -46, 11, -24]);
      R_(c, u, -10.8, -48.6, 21.6, 2.8); R_(c, u, -8.6, -53, 17.2, 4.6);
      P_(c, u, [-5.2, -53, -4.6, -66, -4.2, -78, -3.4, -84, -2.2, -86.6, 2.4, -86.6, 3.6, -84, 4.6, -74, 5, -62, 5.6, -53]);
      P_(c, u, [3.2, -70, 6.4, -71.5, 7.2, -80, 4, -79.2]);
      c.moveTo(1.7 * u, -88.7 * u); c.ellipse(0.2 * u, -88.7 * u, 1.5 * u, 1.9 * u, 0, 0, TAU);
      var k, a;
      for (k = 0; k < 7; k++) {
        a = -PI * (0.9 - k * 0.8 / 6);
        c.moveTo((0.2 + Math.cos(a - 0.12) * 1.6) * u, (-89.4 + Math.sin(a - 0.12) * 1.6) * u);
        c.lineTo((0.2 + Math.cos(a) * 4.4) * u, (-89.4 + Math.sin(a) * 4.4) * u);
        c.lineTo((0.2 + Math.cos(a + 0.12) * 1.6) * u, (-89.4 + Math.sin(a + 0.12) * 1.6) * u);
        c.closePath();
      }
      P_(c, u, [-2.4, -85.4, -4.5, -95.6, -3.1, -96.2, -0.6, -86.2]);
      R_(c, u, -4.7, -97.6, 1.9, 2.4); P_(c, u, [-5.8, -97.4, -2.2, -97.4, -2.9, -99.2, -5.1, -99.2]);
    },
    det: function (c, u, L) {
      var patina = mix(L.body, '#3d6e66', 0.45);
      c.fillStyle = rgba(patina, 0.75); c.fillRect(-8 * u, -100 * u, 16 * u, 47.2 * u);
      litSide(c, u, L, -6, -99, 12, 46, 0.45);
      c.strokeStyle = rgba(L.line, 0.45); c.lineWidth = Math.max(0.5, 0.3 * u);
      c.beginPath(); c.moveTo(-2.5 * u, -54 * u); c.lineTo(-2 * u, -80 * u); c.moveTo(0.4 * u, -54 * u); c.lineTo(0.8 * u, -82 * u); c.moveTo(2.8 * u, -54 * u); c.lineTo(3 * u, -76 * u); c.stroke();
      cylShade(c, u, L, -11, -46, 22, 22, 0.9);
      c.fillStyle = rgba('#000000', 0.3); c.fillRect(-2 * u, -40 * u, 4 * u, 9 * u); c.fillRect(-9 * u, -22 * u, 18 * u, 1 * u);
      litSide(c, u, L, -48, -12, 96, 12, 0.3, L.sideA * 0.5);
    },
    post: function (c, u, L) {
      var x = -3.95 * u, y = -100.6 * u;
      c.fillStyle = rgrad(c, x, y, 0, 12 * u, [0, rgba('#ffd98a', 0.65), 0.3, rgba('#ffb347', 0.2), 1, rgba('#ffb347', 0)]);
      c.fillRect(x - 12 * u, y - 12 * u, 24 * u, 24 * u);
      c.beginPath(); c.moveTo(x - 1.3 * u, y + 1.4 * u); c.quadraticCurveTo(x - 1.2 * u, y - 1.4 * u, x, y - 2.8 * u);
      c.quadraticCurveTo(x + 1.2 * u, y - 1.4 * u, x + 1.3 * u, y + 1.4 * u); c.closePath();
      c.fillStyle = '#ffe2a0'; c.fill();
    }
  };

  LMK.capitol = {
    bb: [-120, 120, -101],
    sil: function (c, u) {
      R_(c, u, -118, -30, 236, 30); R_(c, u, -119, -31.6, 238, 1.8);
      P_(c, u, [-84, -31.4, -74, -36, -64, -31.4]); P_(c, u, [64, -31.4, 74, -36, 84, -31.4]);
      R_(c, u, -30, -38.4, 60, 38.4); P_(c, u, [-17, -38, 0, -45.5, 17, -38]);
      R_(c, u, -21, -56.4, 42, 18.2); R_(c, u, -22, -57.6, 44, 1.6);
      R_(c, u, -17.5, -61.2, 35, 4);
      D_(c, u, 0, -60.8, 16.6, 21.2, true);
      R_(c, u, -3.4, -90.4, 6.8, 9.6); D_(c, u, 0, -90.2, 3.6, 2.6);
      R_(c, u, -0.9, -99, 1.8, 6.6); C_(c, u, 0, -99.6, 0.9);
    },
    det: function (c, u, L) {
      var i;
      for (i = 0; i < 14; i++) {
        var a = -PI / 2 + (i + 0.5) * PI / 14, cx = Math.sin(a) * 20, w = Math.max(0.3, Math.cos(a) * 1.3);
        var lit = (L.lx < 0 ? -Math.sin(a) : Math.sin(a)) * 0.5 + 0.5;
        c.fillStyle = rgba(L.lit, 0.12 + 0.55 * lit * (L.sideA + 0.3));
        c.fillRect((cx - w / 2) * u, -55.5 * u, w * u, 16.5 * u);
      }
      domeShade(c, u, L, 0, -60.8, 16.6, 21.2); ribs(c, u, L, 0, -60.8, 16.6, 21.2, 10, 0.3);
      c.fillStyle = rgba('#000000', 0.3); for (i = 0; i < 8; i++) c.fillRect((-15.5 + i * 4.2) * u, -68 * u, 1.3 * u, 3 * u);
      winRows(c, u, L, -116, -32, -5, 2, 11, 4.2, 1.8, 5.6, 71, false);
      winRows(c, u, L, 32, 116, -5, 2, 11, 4.2, 1.8, 5.6, 72, false);
      for (i = 0; i < 8; i++) cylShade(c, u, L, -15 + i * 4.1, -38, 1.8, 38, 0.8);
      litSide(c, u, L, -118, -32, 236, 32, 0.2, L.sideA * 0.4);
    }
  };

  LMK.galata = {
    bb: [-92, 92, -101],
    sil: function (c, u) {
      var R = rng(88), x, w, h, y;
      c.moveTo(-92 * u, 2 * u); c.quadraticCurveTo(-50 * u, -4 * u, -26 * u, -12 * u); c.lineTo(26 * u, -12 * u); c.quadraticCurveTo(50 * u, -4 * u, 92 * u, 2 * u); c.closePath();
      for (x = -86; x < 86; x += w + 0.6) {
        w = 5 + R() * 7; y = -12 + Math.pow(Math.abs(x + w / 2) / 90, 1.6) * 13 - (Math.abs(x) < 26 ? 0 : 0); h = 4 + R() * 6;
        if (Math.abs(x + w / 2) < 14) continue;
        R_(c, u, x, y - h, w, h + 2); P_(c, u, [x - 0.6, y - h, x + w / 2, y - h - w * 0.32, x + w + 0.6, y - h]);
      }
      P_(c, u, [-11.6, -10, -10.6, -66.5, 10.6, -66.5, 11.6, -10]);
      R_(c, u, -12.9, -70.4, 25.8, 4.2); R_(c, u, -11.3, -79.2, 22.6, 9);
      P_(c, u, [-12.6, -79, 0, -98.2, 12.6, -79]);
      R_(c, u, -0.3, -101.5, 0.6, 3.6);
    },
    det: function (c, u, L) {
      cylShade(c, u, L, -11.6, -79, 23.2, 69, 1.1);
      c.fillStyle = rgba(L.line, 0.35);
      for (var y = -16; y > -66; y -= 7) c.fillRect(-11.5 * u, y * u, 23 * u, 0.4 * u);
      winRows(c, u, L, -3, 3, -28, 3, 14, 5.2, 1.4, 4.2, 91, true);
      winRows(c, u, L, -10, 10, -71.2, 1, 5, 3.4, 1.8, 6.2, 92, true);
      litSide(c, u, L, -92, -30, 184, 30, 0.35, L.sideA * 0.5);
      winRows(c, u, L, -84, -16, -3, 1, 6, 5.5, 1.2, 2, 93, false);
      winRows(c, u, L, 16, 84, -3, 1, 6, 5.5, 1.2, 2, 94, false);
    }
  };

  LMK.hagia = {
    bb: [-66, 66, -101],
    sil: function (c, u) {
      var M = [[-60, 1], [-49, 0.86], [49, 0.86], [60, 1]], i, x, s;
      R_(c, u, -55, -36, 110, 36); R_(c, u, -56, -37.4, 112, 1.6);
      R_(c, u, -44, -44.2, 88, 8.4);
      R_(c, u, -35, -52, 9, 16.2); R_(c, u, 26, -52, 9, 16.2);
      D_(c, u, -22, -43.8, 17, 10.5); D_(c, u, 22, -43.8, 17, 10.5);
      R_(c, u, -22.4, -55.4, 44.8, 11.6);
      D_(c, u, 0, -55, 23.2, 12.6);
      R_(c, u, -0.3, -72.5, 0.6, 5.2); C_(c, u, 0, -73.1, 0.9);
      for (i = 0; i < 4; i++) {
        x = M[i][0]; s = M[i][1];
        R_(c, u, x - 1.7 * s, -88 * s, 3.4 * s, 88 * s);
        R_(c, u, x - 2.7 * s, -64 * s, 5.4 * s, 1.5 * s); R_(c, u, x - 2.5 * s, -76 * s, 5 * s, 1.3 * s);
        P_(c, u, [x - 2 * s, -87.8 * s, x, -100 * s, x + 2 * s, -87.8 * s]);
      }
    },
    det: function (c, u, L) {
      var i;
      domeShade(c, u, L, 0, -55, 23.2, 12.6);
      domeShade(c, u, L, -22, -43.8, 17, 10.5); domeShade(c, u, L, 22, -43.8, 17, 10.5);
      for (i = 0; i < 20; i++) {
        var x = -21 + i * 2.2;
        c.fillStyle = (L.lights >= 1 && i % 3 === 0) ? rgba(L.win, 0.7) : rgba('#000000', 0.35);
        c.fillRect(x * u, -54.6 * u, 1 * u, 3.4 * u);
      }
      c.fillStyle = rgba(mix(L.lit, '#c98a6a', 0.3), 0.25); c.fillRect(-56 * u, -48 * u, 112 * u, 48 * u);
      litSide(c, u, L, -35, -52, 9, 52, 0.5); litSide(c, u, L, 26, -52, 9, 52, 0.5);
      winRows(c, u, L, -52, 52, -6, 2, 12, 5.6, 2.2, 6.4, 61, true);
      for (i = 0; i < 4; i++) { var mx = [-60, -49, 49, 60][i]; cylShade(c, u, L, mx - 1.8, -100, 3.6, 100, 0.9); }
    }
  };

  LMK.ankara = {
    bb: [-112, 112, -101],
    sil: function (c, u) {
      var x, R = rng(7);
      c.moveTo(-112 * u, 2 * u);
      c.lineTo(-86 * u, -12 * u); c.lineTo(-70 * u, -20 * u); c.lineTo(-62 * u, -27 * u); c.lineTo(-48 * u, -36 * u); c.lineTo(-40 * u, -42 * u); c.lineTo(-33 * u, -46.5 * u);
      c.lineTo(33 * u, -46.5 * u); c.lineTo(42 * u, -40 * u); c.lineTo(50 * u, -35 * u); c.lineTo(62 * u, -26 * u); c.lineTo(76 * u, -18 * u); c.lineTo(112 * u, 2 * u); c.closePath();
      R_(c, u, -34, -54, 68, 8);
      for (x = -34; x < 34; x += 3) R_(c, u, x, -56, 1.6, 2.4);
      R_(c, u, -34, -60, 7, 14); R_(c, u, -15, -60, 7, 14); R_(c, u, 7, -60, 7, 14); R_(c, u, 26, -62, 8, 16);
      R_(c, u, -4, -70, 10, 24); R_(c, u, -4.5, -71.5, 11, 2);
      R_(c, u, 0.7, -100, 0.6, 30);
      for (x = -100; x < 100; x += 6 + R() * 5) {
        var y = -Math.max(0, 46 - Math.pow(Math.abs(x) / 100, 1.2) * 48), w = 4 + R() * 4;
        if (Math.abs(x) < 30) continue;
        R_(c, u, x, y - 3.5, w, 4.5); P_(c, u, [x - 0.4, y - 3.5, x + w / 2, y - 5.4, x + w + 0.4, y - 3.5]);
      }
      R_(c, u, 58, -22, 50, 22); R_(c, u, 78, -35, 10, 13.2); R_(c, u, 77, -36.2, 12, 1.4);
    },
    det: function (c, u, L) {
      var i;
      c.fillStyle = rgba(mix(L.lit, '#b08a5a', 0.4), 0.22); c.fillRect(-112 * u, -47 * u, 224 * u, 47 * u);
      c.strokeStyle = rgba(L.line, 0.3); c.lineWidth = 0.4 * u; c.beginPath();
      for (i = 0; i < 16; i++) { var x0 = -80 + i * 10; c.moveTo(x0 * u, (-10 - (i % 3) * 5) * u); c.lineTo((x0 + 6) * u, (-14 - (i % 3) * 5) * u); }
      c.stroke();
      litSide(c, u, L, -34, -70, 68, 24, 0.3);
      winRows(c, u, L, -2, 4, -60, 1, 5, 3, 1.4, 3, 11, true);
      stripes(c, u, L.lit, 0.25 + L.sideA * 0.3, 60, 106, 0, -22, 3.4, 0.9);
      winRows(c, u, L, 60, 106, -3, 2, 8, 3.4, 1.6, 4.2, 12, false);
      litSide(c, u, L, 58, -35, 50, 35, 0.3);
    }
  };

  LMK.colosseum = {
    bb: [-102, 102, -60],
    edge: [[-101, -48], [8, -48], [13, -46], [16, -42.5], [22, -41], [26, -37], [32, -36], [36, -32], [44, -30.5], [102, -27]],
    sil: function (c, u) {
      var E = LMK.colosseum.edge, i;
      c.moveTo(-100 * u, 0); c.lineTo(-101 * u, -48 * u);
      for (i = 1; i < E.length; i++) c.lineTo(E[i][0] * u, E[i][1] * u);
      c.lineTo(100 * u, 0); c.closePath();
    },
    det: function (c, u, L) {
      var s, k, n = 22, th, x, w, lvl;
      for (lvl = 0; lvl < 4; lvl++) {
        var y0 = -lvl * 12, y1 = y0 - 12;
        for (k = 0; k < n; k++) {
          th = -PI / 2 + (k + 0.5) * PI / n;
          x = Math.sin(th) * 99; w = Math.cos(th) * 99 * PI / n;
          if (lvl < 3) {
            var aw = w * 0.62, ax = x - aw / 2, top = y1 + 3;
            c.beginPath(); c.moveTo(ax * u, (y0 - 0.5) * u); c.lineTo(ax * u, (top + aw / 2) * u); c.arc((ax + aw / 2) * u, (top + aw / 2) * u, aw / 2 * u, PI, 0); c.lineTo((ax + aw) * u, (y0 - 0.5) * u); c.closePath();
            var deep = (L.lx < 0 ? th > 0 : th < 0) ? 0.5 : 0.36;
            c.fillStyle = rgba('#000000', deep); c.fill();
            c.fillStyle = rgba(L.lit, 0.25 + L.sideA * 0.35 * (0.5 + 0.5 * (L.lx < 0 ? -Math.sin(th) : Math.sin(th))));
            c.fillRect((x + w / 2 - w * 0.14) * u, y1 * u, w * 0.12 * u, 12 * u);
          } else if (k % 2 === 0) {
            c.fillStyle = rgba('#000000', 0.35); c.fillRect((x - w * 0.12) * u, (y1 + 4) * u, w * 0.24 * u, 3 * u);
          }
        }
        c.fillStyle = rgba(L.lit, 0.3); c.fillRect(-101 * u, (y1 + 0.2) * u, 202 * u, 0.9 * u);
      }
      s = c.createLinearGradient(-100 * u, 0, 100 * u, 0);
      s.addColorStop(0, rgba(L.lx < 0 ? L.lit : '#000000', L.lx < 0 ? 0.3 : 0.25)); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, rgba(L.lx < 0 ? '#000000' : L.lit, L.lx < 0 ? 0.25 : 0.3));
      c.fillStyle = s; c.fillRect(-102 * u, -60 * u, 204 * u, 60 * u);
      c.fillStyle = rgba(mix(L.lit, '#c9a06a', 0.4), 0.18); c.fillRect(-102 * u, -60 * u, 204 * u, 60 * u);
    }
  };

  LMK.warsaw = {
    bb: [-84, 104, -91],
    sil: function (c, u, d) {
      var x, R = rng(33), i, hh;
      if (d < 0.5) {
        R_(c, u, -48, -30, 96, 30); P_(c, u, [-50, -30, -44, -37, 44, -37, 50, -30]);
        R_(c, u, -7, -54, 14, 24.2);
        c.moveTo(-7.6 * u, -54 * u); c.bezierCurveTo(-7.6 * u, -60 * u, -2.5 * u, -60 * u, -2.4 * u, -64 * u); c.lineTo(2.4 * u, -64 * u);
        c.bezierCurveTo(2.5 * u, -60 * u, 7.6 * u, -60 * u, 7.6 * u, -54 * u); c.closePath();
        R_(c, u, -2.2, -70, 4.4, 6.2); D_(c, u, 0, -69.8, 2.6, 3.2, true); S_(c, u, 0, -72.8, 1, 8);
        R_(c, u, -79.4, -70, 2.8, 58.2); R_(c, u, -80.6, -72, 5.2, 2.2);
        P_(c, u, [-79, -72, -79.2, -80, -78, -82.6, -76.8, -80, -77, -72]); C_(c, u, -78, -83.6, 1);
        R_(c, u, -75.6, -91, 0.5, 13); R_(c, u, -77, -88, 3.2, 0.5);
      } else {
        P_(c, u, [-48, 0, -48, -14, -40, -18, -34, -12, -26, -22, -18, -16, -10, -26, -4, -20, 4, -30, 10, -18, 20, -21, 28, -12, 38, -15, 48, -8, 48, 0]);
        R_(c, u, -79.4, -38, 2.8, 26.2); P_(c, u, [-79.4, -38, -78, -41, -76.6, -38.5]);
        P_(c, u, [-74, 0, -72, -3, -64, -2.4, -62, 0]);
      }
      R_(c, u, -82, -12, 8, 12);
      for (i = 0, x = 52; i < 6; i++) {
        hh = 34 + R() * 12;
        if (d >= 0.5) hh *= 0.75;
        R_(c, u, x, -hh, 8.6, hh);
        if (d < 0.5) P_(c, u, [x - 0.3, -hh, x + 4.3, -hh - 9, x + 8.9, -hh]);
        x += 8.8;
      }
      if (d < 0.5) {
        R_(c, u, 84, -46, 16, 46);
        var n = 5, sw = 16 / (2 * n), k;
        c.moveTo(84 * u, -46 * u);
        for (k = 0; k < n; k++) { c.lineTo((84 + k * sw) * u, (-46 - (k + 1) * 3) * u); c.lineTo((84 + (k + 1) * sw) * u, (-46 - (k + 1) * 3) * u); }
        for (k = n - 1; k >= 0; k--) { c.lineTo((100 - (k + 1) * sw) * u, (-46 - (k + 1) * 3) * u); c.lineTo((100 - k * sw) * u, (-46 - (k + 1) * 3) * u); }
        c.lineTo(100 * u, -46 * u); c.closePath();
      } else {
        P_(c, u, [84, 0, 84, -40, 88, -44, 92, -38, 96, -46, 100, -36, 100, 0]);
      }
    },
    holes: function (c, u, d) {
      var x, y, i;
      if (d < 0.5) return;
      for (i = 0, x = 53.5; i < 6; i++, x += 8.8) for (y = -8; y > -30; y -= 8) c.rect(x * u, (y - 4) * u, 2.2 * u, 4 * u), c.rect((x + 4.2) * u, (y - 4) * u, 2.2 * u, 4 * u);
      for (x = -44; x < 44; x += 6) c.rect(x * u, -9 * u, 2.4 * u, 4 * u);
      c.rect(87 * u, -30 * u, 3 * u, 9 * u); c.rect(94 * u, -24 * u, 3 * u, 9 * u);
    },
    det: function (c, u, L, d) {
      c.fillStyle = rgba(mix(L.lit, '#c98a6a', 0.35), 0.28); c.fillRect(-50 * u, -72 * u, 100 * u, 72 * u);
      if (d < 0.5) {
        winRows(c, u, L, -45, 45, -4, 3, 8.4, 4.2, 1.8, 4.6, 81, false);
        cylShade(c, u, L, -7, -64, 14, 34, 0.8);
        c.beginPath(); C_(c, u, 0, -49, 2.4); c.fillStyle = rgba(L.lights ? '#f4e2b0' : mix(L.body, L.lit, 0.5), 0.9); c.fill();
      }
      cylShade(c, u, L, -79.4, -70, 2.8, 58, 1);
      winRows(c, u, L, 53, 104, -4, 4, 8, 4.4, 1.8, 4.2, 82, false);
      c.fillStyle = rgba(mix(L.lit, '#a0503a', 0.4), 0.25); c.fillRect(84 * u, -62 * u, 16 * u, 62 * u);
      litSide(c, u, L, 84, -62, 16, 62, 0.35);
      if (d >= 0.5) { c.fillStyle = vgrad(c, -50 * u, 0, [0, rgba('#000000', 0.3), 1, rgba('#000000', 0)]); c.fillRect(-84 * u, -50 * u, 190 * u, 50 * u); }
    }
  };

  LMK.stalingrad = {
    bb: [-102, 102, -101],
    sil: function (c, u, d) {
      var k;
      if (d < 0.5) {
        R_(c, u, -40, -58, 64, 58); R_(c, u, 10, -88, 26, 30.2); R_(c, u, 16, -95, 14, 7.2);
      } else {
        P_(c, u, [-40, 0, -40, -52, -34, -56, -26, -50, -16, -58, -6, -54, 4, -58, 10, -56, 10, -80, 16, -86, 22, -82, 28, -88, 36, -78, 36, 0]);
      }
      R_(c, u, -100, -31, 42, 31);
      R_(c, u, 54, -24, 46, 24);
      for (k = 0; k < 3; k++) {
        var x = 62 + k * 11, hh = d < 0.5 ? [100, 94, 88][k] : [100, 70, 88][k];
        P_(c, u, [x - 2.4, -23, x - 1.5, -hh, x + 1.5, -hh, x + 2.4, -23]);
      }
    },
    holes: function (c, u, d) {
      var R = rng(71), i, x, y;
      if (d < 0.3) return;
      for (i = 0; i < 26 * d; i++) {
        x = -38 + R() * 70; y = -8 - R() * 70;
        c.rect(x * u, y * u, (2 + R() * 3) * u, (2 + R() * 3) * u);
      }
      for (x = -97; x < -60; x += 5) for (y = -6; y > -30; y -= 7) if (R() < 0.7) c.rect(x * u, (y - 4) * u, 2.4 * u, 4 * u);
    },
    det: function (c, u, L, d) {
      var x;
      for (x = -40; x < 10; x += 6.4) cylShade(c, u, L, x, -58, 6.4, 58, 0.7);
      litSide(c, u, L, 10, -95, 26, 37, 0.35);
      winRows(c, u, L, 13, 33, -62, 3, 8, 4, 1.8, 4, 31, false);
      winRows(c, u, L, -97, -61, -3, 4, 7, 5, 2.4, 4, 32, false);
      c.fillStyle = rgba(mix(L.lit, '#b0a58a', 0.4), 0.2); c.fillRect(-100 * u, -100 * u, 200 * u, 100 * u);
      if (d > 0) { c.fillStyle = vgrad(c, -90 * u, 0, [0, rgba('#000000', 0.35 * d), 1, rgba('#000000', 0.1)]); c.fillRect(-102 * u, -101 * u, 204 * u, 101 * u); }
    }
  };

  LMK.diet = {
    bb: [-112, 112, -101],
    sil: function (c, u) {
      R_(c, u, -110, -34, 220, 34); R_(c, u, -111, -35.4, 222, 1.6);
      R_(c, u, -110, -38, 14, 38); R_(c, u, 96, -38, 14, 38);
      R_(c, u, -30, -42.4, 60, 42.4);
      R_(c, u, -16, -62.2, 32, 20);
      R_(c, u, -13.8, -72.2, 27.6, 10.2); R_(c, u, -14.6, -73.4, 29.2, 1.4);
      R_(c, u, -12.8, -77, 25.6, 4); R_(c, u, -10.4, -81, 20.8, 4.2); R_(c, u, -8, -85, 16, 4.2); R_(c, u, -5.6, -89, 11.2, 4.2); R_(c, u, -3.2, -93, 6.4, 4.2);
      R_(c, u, -1.7, -97.4, 3.4, 4.6); R_(c, u, -0.4, -100.5, 0.8, 3.4);
    },
    det: function (c, u, L) {
      var i;
      c.fillStyle = rgba(mix(L.lit, '#d8d0b8', 0.4), 0.22); c.fillRect(-112 * u, -101 * u, 224 * u, 101 * u);
      for (i = 0; i < 7; i++) cylShade(c, u, L, -12.4 + i * 3.9, -71.8, 1.8, 9.6, 1);
      for (i = 0; i < 5; i++) { c.fillStyle = rgba(L.lit, 0.3 + L.sideA * 0.3); c.fillRect((L.lx < 0 ? -12.8 + i * 2.4 : 12.8 - i * 2.4 - 1) * u, (-77 - i * 4) * u, 1 * u, 4 * u); }
      litSide(c, u, L, -16, -62, 32, 20, 0.3);
      winRows(c, u, L, -106, -32, -5, 3, 9.4, 3.8, 1.6, 5, 51, false);
      winRows(c, u, L, 32, 106, -5, 3, 9.4, 3.8, 1.6, 5, 52, false);
      for (i = 0; i < 8; i++) cylShade(c, u, L, -26 + i * 7, -40, 2.4, 40, 0.8);
      winRows(c, u, L, -13, 13, -45, 2, 7.6, 4, 1.6, 4, 53, false);
    }
  };

  LMK.fuji = {
    bb: [-152, 152, -100],
    sil: function (c, u) {
      c.moveTo(-152 * u, 2 * u);
      c.bezierCurveTo(-88 * u, -10 * u, -46 * u, -56 * u, -22 * u, -95 * u);
      c.lineTo(-13 * u, -97 * u); c.lineTo(-7 * u, -95.4 * u); c.lineTo(0, -97.6 * u); c.lineTo(7 * u, -95.6 * u); c.lineTo(14 * u, -96.8 * u); c.lineTo(22 * u, -95 * u);
      c.bezierCurveTo(46 * u, -56 * u, 88 * u, -10 * u, 152 * u, 2 * u);
      c.closePath();
    },
    det: function (c, u, L) {
      var i, R = rng(29), x, y;
      c.fillStyle = vgrad(c, -100 * u, 0, [0, rgba(L.lit, 0.25), 1, rgba(L.body, 0)]);
      c.fillRect(-152 * u, -100 * u, 304 * u, 100 * u);
      /* snow cap with finger streaks */
      c.beginPath();
      c.moveTo(-40 * u, -66 * u);
      for (i = 0; i <= 26; i++) {
        x = -40 + i * 80 / 26;
        var ridge = (i % 2 === 0) ? 1 : 0;
        y = -66 + (ridge ? 6 + R() * 14 : -2 - R() * 4) * (1 - Math.abs(x) / 60);
        c.lineTo(x * u, y * u);
      }
      c.lineTo(40 * u, -66 * u); c.lineTo(22 * u, -95 * u); c.lineTo(-22 * u, -95 * u); c.closePath();
      var sg = c.createLinearGradient((L.lx < 0 ? -30 : 30) * u, -90 * u, (L.lx < 0 ? 30 : -30) * u, -60 * u);
      sg.addColorStop(0, lt(mix('#e9eef2', L.key, 0.35), 0.1)); sg.addColorStop(1, mix('#9fb1c2', L.body, 0.35));
      c.fillStyle = sg; c.fill();
      litSide(c, u, L, -152, -100, 304, 100, 0.5, L.sideA * 0.4);
    }
  };

  LMK.pagoda = {
    bb: [-26, 26, -101],
    sil: function (c, u) {
      var i, y, bw, rw, sh, ey, rh;
      R_(c, u, -24, -4, 48, 4); R_(c, u, -14, -8, 28, 4.2);
      y = -8;
      for (i = 0; i < 5; i++) {
        bw = 11 - i * 1.2; rw = 22 - i * 2.3; sh = 12.4 - i * 0.6; rh = 4.6 - i * 0.3;
        R_(c, u, -bw, y - sh * 0.62, bw * 2, sh * 0.62 + 0.4);
        ey = y - sh * 0.62;
        c.moveTo(-rw * u, (ey - 3.4) * u);
        c.quadraticCurveTo(-rw * 0.55 * u, (ey + 0.6) * u, -bw * u, (ey + 0.6) * u);
        c.lineTo(bw * u, (ey + 0.6) * u);
        c.quadraticCurveTo(rw * 0.55 * u, (ey + 0.6) * u, rw * u, (ey - 3.4) * u);
        c.quadraticCurveTo(rw * 0.62 * u, (ey - 2.2) * u, bw * 0.8 * u, (ey - rh) * u);
        c.lineTo(-bw * 0.8 * u, (ey - rh) * u);
        c.quadraticCurveTo(-rw * 0.62 * u, (ey - 2.2) * u, -rw * u, (ey - 3.4) * u);
        c.closePath();
        y = ey - rh + 0.4;
      }
      R_(c, u, -0.7, -100, 1.4, 100 + y);
      for (i = 0; i < 9; i++) R_(c, u, -2.1, y - 4 - i * 2.4, 4.2, 0.9);
      P_(c, u, [-1.4, -97, 0, -101.5, 1.4, -97]);
    },
    det: function (c, u, L) {
      var i, y = -8, bw, sh, rw, ey, rh;
      for (i = 0; i < 5; i++) {
        bw = 11 - i * 1.2; rw = 22 - i * 2.3; sh = 12.4 - i * 0.6; rh = 4.6 - i * 0.3; ey = y - sh * 0.62;
        c.fillStyle = rgba(mix(L.lit, '#a0402a', 0.45), 0.35 + L.sideA * 0.2);
        c.fillRect(-bw * u, ey * u, bw * 2 * u, sh * 0.62 * u);
        c.fillStyle = rgba('#000000', 0.35); c.fillRect(-bw * 0.35 * u, (ey + 1.2) * u, bw * 0.7 * u, sh * 0.42 * u);
        c.fillStyle = rgba('#000000', 0.3); c.fillRect(-rw * u, (ey - 0.4) * u, rw * 2 * u, 1.2 * u);
        c.fillStyle = rgba(L.lit, 0.25 + L.sideA * 0.4); c.fillRect(-rw * u, (ey - 3) * u, rw * 2 * u, 0.7 * u);
        y = ey - rh + 0.4;
      }
      litSide(c, u, L, -24, -100, 48, 100, 0.4, L.sideA * 0.5);
    }
  };

  LMK.genbaku = {
    bb: [-78, 78, -101],
    sil: function (c, u, d) {
      if (d < 0.5) {
        R_(c, u, -76, -48, 56, 48); R_(c, u, 20, -44, 56, 44); R_(c, u, -77, -49.4, 58, 1.6); R_(c, u, 19, -45.4, 58, 1.6);
        R_(c, u, -20, -74, 40, 74); R_(c, u, -21, -75.6, 42, 1.8);
        D_(c, u, 0, -75.4, 16.5, 22.5); R_(c, u, -0.4, -101, 0.8, 4);
      } else {
        P_(c, u, [-76, 0, -76, -22, -70, -30, -62, -24, -54, -34, -44, -28, -36, -40, -28, -36, -20, -44, -20, 0]);
        P_(c, u, [20, 0, 20, -30, 30, -22, 40, -28, 52, -18, 64, -24, 76, -14, 76, 0]);
        P_(c, u, [-20, 0, -20, -74, -12, -72, -6, -75, 4, -73, 12, -75.5, 20, -73, 20, 0]);
      }
    },
    holes: function (c, u, d) {
      var x, y;
      if (d < 0.5) return;
      for (x = -16; x < 16; x += 7) for (y = -10; y > -70; y -= 13) c.rect(x * u, (y - 6) * u, 3.6 * u, 6.5 * u);
      for (x = -72; x < -22; x += 7) c.rect(x * u, -16 * u, 3.4 * u, 5.5 * u);
      for (x = 24; x < 70; x += 7) c.rect(x * u, -14 * u, 3.4 * u, 5 * u);
    },
    det: function (c, u, L, d) {
      c.fillStyle = rgba(mix(L.lit, '#b08a70', 0.35), 0.22); c.fillRect(-78 * u, -101 * u, 156 * u, 101 * u);
      if (d < 0.5) {
        winRows(c, u, L, -73, -23, -5, 3, 14, 5.2, 2.4, 8, 61, true);
        winRows(c, u, L, 23, 73, -5, 3, 13, 5.2, 2.4, 7.4, 62, true);
        winRows(c, u, L, -16, 16, -5, 5, 13.5, 6.8, 2.6, 8, 63, true);
        c.save(); c.beginPath(); D_(c, u, 0, -75.4, 16.5, 22.5); c.clip();
        c.fillStyle = rgba(mix(L.lit, '#4f8a74', 0.5), 0.55); c.fillRect(-17 * u, -98 * u, 34 * u, 23 * u);
        domeShade(c, u, L, 0, -75.4, 16.5, 22.5); ribs(c, u, L, 0, -75.4, 16.5, 22.5, 8, 0.4);
        c.restore();
      }
      litSide(c, u, L, -20, -74, 40, 74, 0.3);
    },
    post: function (c, u, L, d) {
      if (d < 0.5) return;
      /* the skeletal dome: the frame that still stands */
      skelDome(c, u, L, 0, -75.4, 16.5, 22.5, 7, 2);
    }
  };

  /* flagstaff tops (units) and the flag that flies there when `flags` is on */
  var LM_FLAG = { eiffel: [0, -101.5, 'fr'], bigben: [-90.8, -79, 'uk'], kremlin: [-11, -40, 'su'], reichstag: [89, -60, 'su'],
                  ankara: [1, -100, 'tr'], capitol: [0, -30.5, 'us'], warsaw: [-75.4, -91, 'pl'], brandenburg: [0, -77, 'su'],
                  galata: [0, -101.5, 'tr'], stpauls: [-42.5, -65.5, 'uk'], diet: [0, -100.5, 'jp'], genbaku: null, fuji: null,
                  pagoda: null, hagia: null, colosseum: null, liberty: null, stalingrad: [28, -95, 'su'] };
  var LANDMARKS = ['eiffel', 'bigben', 'stpauls', 'kremlin', 'brandenburg', 'reichstag', 'liberty', 'capitol', 'galata',
                   'hagia', 'ankara', 'colosseum', 'warsaw', 'stalingrad', 'diet', 'fuji', 'pagoda', 'genbaku'];

  /* paint a landmark with base centre at (0,0); h = pixel height of 100 units */
  function paintLandmark(c, name, h, L, d, t) {
    var D = LMK[name], u = h / 100;
    if (!D) return;
    d = d || 0;
    L.line = L.line || mix(L.body, L.lit, 0.45);
    if (L.rimW > 0) {
      c.save(); c.translate(L.lx * L.rimW, L.ly * L.rimW);
      c.fillStyle = L.rim; c.beginPath(); D.sil(c, u, d); c.fill();
      c.restore();
    }
    c.fillStyle = L.body; c.beginPath(); D.sil(c, u, d); c.fill();
    c.save(); c.beginPath(); D.sil(c, u, d); c.clip();
    try { D.det(c, u, L, d); } catch (e) { LAST_ERR = e; }
    var bx0 = D.bb[0] * u, bx1 = D.bb[1] * u, top = D.bb[2] * u;
    if (L.upA > 0) {
      c.fillStyle = vgrad(c, top * 0.55, 0, [0, rgba(L.upC, 0), 1, rgba(L.upC, L.upA * (D.upK || 1))]);
      c.fillRect(bx0, top, bx1 - bx0, -top + 2);
    }
    if (L.topA > 0) {
      c.fillStyle = vgrad(c, top, top * 0.5, [0, rgba(L.topC, L.topA), 1, rgba(L.topC, 0)]);
      c.fillRect(bx0, top, bx1 - bx0, -top + 2);
    }
    if (L.hazeA > 0) { c.fillStyle = rgba(L.haze, L.hazeA); c.fillRect(bx0, top, bx1 - bx0, -top + 2); }
    c.restore();
    if (D.holes) {
      c.save(); c.globalCompositeOperation = 'destination-out';
      c.beginPath(); D.holes(c, u, d); c.fillStyle = '#000'; c.fill();
      c.restore();
    }
    if (D.post) { try { D.post(c, u, L, d, null, t); } catch (e2) { LAST_ERR = e2; } }
  }
  function landmarkBox(name, h) {
    var D = LMK[name], u = h / 100;
    return D ? { x0: D.bb[0] * u, x1: D.bb[1] * u, top: D.bb[2] * u } : null;
  }
  /* a cached landmark sprite: {sp, ox, oy} with origin offsets */
  function landmarkSprite(g, env, name, h, L, d, key) {
    var bx = landmarkBox(name, h), m = 8, w, hh;
    if (!bx) return null;
    w = bx.x1 - bx.x0 + m * 2; hh = -bx.top + m * 2 + 4;
    var sp = sprite(g, env, 'lm:' + name + ':' + (key || ''), w, hh, function (c) {
      c.translate(-bx.x0 + m, -bx.top + m);
      paintLandmark(c, name, h, L, d, 0);
    });
    return { sp: sp, ox: bx.x0 - m, oy: bx.top - m };
  }

  /* ------------------------------------------------------------------
     7. The shared art library (window.CINEMA_LIB) — thin adapters.
        Every call is guarded; a missing function falls back to a
        compact local drawing so the scene never fails.
     ------------------------------------------------------------------ */
  function LB(fn) { var L = window.CINEMA_LIB; return (L && typeof L[fn] === 'function') ? L : null; }
  function libPal(env, P) {
    var L = window.CINEMA_LIB, ep = env && env.pal;
    if (ep && typeof ep === 'object' && ep.sky && ep.key) return ep;
    if (L && typeof L.pal === 'function') return L.pal(P && P.mode === 'red' ? 'fire' : (P && P.mode === 'dusk' ? 'dusk' : ((env && env.mood) || 'night')));
    return { key: P.key, rim: P.rim, haze: P.haze, amb: P.mid, dark: P.near, sky: [P.top, P.mid, P.hor] };
  }
  /* a library light, cached per shot: o = {x, y, key, rim, back, bk, k, haze, hazeCol, rimW, amb, dark} */
  function libLight(env, id, P, o) {
    var C = store(env), k = 'LL:' + id, L;
    if (C[k]) return C[k];
    var lib = LB('light');
    if (lib) { try { L = lib.light(libPal(env, P), o); } catch (e) { L = null; } }
    if (!L) L = { x: num(o.x, -0.6), y: num(o.y, -0.5), key: o.key || P.key, rim: o.rim || P.key, back: o.back || P.rim, bk: 0.4, k: num(o.k, 0.5), haze: num(o.haze, 0), hazeCol: o.hazeCol || P.haze, rimW: 1, id: id };
    C[k] = L;
    return L;
  }
  function hazedL(env, id, L, h) {
    var C = store(env), k = 'LH:' + id, lib = LB('hazed');
    if (C[k]) return C[k];
    var r = null;
    if (lib) { try { r = lib.hazed(L, h); } catch (e) { r = null; } }
    if (!r) { r = copyObj(L); r.haze = h; }
    C[k] = r;
    return r;
  }
  function Lkey(L) { return L && (L.key || '#f3c77a'); }

  /* -- people -- */
  function fig(g, x, y, h, o) {
    var lib = LB('figure');
    if (lib) { try { lib.figure(g, x, y, h, o); return; } catch (e) { LAST_ERR = e; } }
    figFallback(g, x, y, h, o);
  }
  function figFallback(g, x, y, h, o) {
    var L = o && o.light, dark = (L && L.dark) || '#0a0d14', rim = (L && L.rim) || '#f3c77a', s = h / 100, f = (o && o.face) || 1;
    var sit = o && (o.pose === 'sit' || o.pose === 'kneel');
    g.save(); g.translate(x, y); g.scale(s * f, s);
    g.fillStyle = rim; g.beginPath(); g.ellipse(-1, -(sit ? 62 : 93), 6.5, 7.5, 0, 0, TAU); g.fill();
    g.fillStyle = dark;
    g.beginPath(); g.ellipse(0, -(sit ? 62 : 93), 6, 7, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-12, -(sit ? 52 : 82)); g.lineTo(12, -(sit ? 52 : 82)); g.lineTo(9, -(sit ? 20 : 42)); g.lineTo(sit ? 16 : 7, sit ? -12 : 0); g.lineTo(sit ? -6 : -7, 0); g.lineTo(-9, -(sit ? 20 : 42)); g.closePath(); g.fill();
    g.restore();
  }
  function leaderFig(g, x, y, h, who, o) {
    var lib = LB('leader');
    if (lib) { try { lib.leader(g, x, y, h, who, o); return; } catch (e) { LAST_ERR = e; } }
    figFallback(g, x, y, h, o);
  }
  function leaderFor(text) {
    var lib = LB('leaderFor');
    if (!lib || !text) return null;
    try { return lib.leaderFor(text); } catch (e) { return null; }
  }
  function crowd(g, x0, x1, y, h, o) {
    var lib = LB('crowd');
    if (lib) { try { lib.crowd(g, x0, x1, y, h, o); return; } catch (e) { LAST_ERR = e; } }
    var n = Math.floor((x1 - x0) / (h * 0.3)), i, R = rng(o && o.seed || 3);
    for (i = 0; i < n; i++) figFallback(g, lerp(x0, x1, (i + R() * 0.6) / n), y + R() * 6, h * (0.9 + R() * 0.15), o);
  }
  function cshadow(g, x, y, w, a) {
    var lib = LB('shadow');
    if (lib) { try { lib.shadow(g, x, y, w, a); return; } catch (e) { /* fall through */ } }
    g.fillStyle = rgba('#000000', (a || 0.4) * 0.6); g.beginPath(); g.ellipse(x, y, w / 2, w / 10, 0, 0, TAU); g.fill();
  }

  /* -- machines -- */
  function plane(g, x, y, span, o) {
    var lib = LB('plane');
    if (lib) { try { lib.plane(g, x, y, span, o); return; } catch (e) { LAST_ERR = e; } }
    var L = o && o.light, c = (L && L.dark) || '#0a0d14', f = (o && o.face) || 1, s = span / 100;
    g.save(); g.translate(x, y); g.scale(f * s, s); g.fillStyle = c;
    if (o && o.view === 'plan') {
      g.beginPath(); g.ellipse(0, 0, 6, 34, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-50, -2); g.lineTo(50, -2); g.lineTo(46, 8); g.lineTo(-46, 8); g.closePath(); g.fill();
      g.fillRect(-16, 26, 32, 5);
    } else {
      g.beginPath(); g.ellipse(0, 0, 42, 6, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-40, -2); g.lineTo(-48, -16); g.lineTo(-40, -16); g.lineTo(-30, -2); g.closePath(); g.fill();
      g.fillRect(-8, -2, 22, 4);
    }
    g.restore();
  }
  function ship(g, x, y, len, o) {
    var lib = LB('ship');
    if (lib) { try { lib.ship(g, x, y, len, o); return; } catch (e) { LAST_ERR = e; } }
    var L = o && o.light, c = (L && L.dark) || '#0a0d14', f = (o && o.face) || 1, s = len / 100;
    g.save(); g.translate(x, y); g.scale(f * s, s); g.fillStyle = c;
    g.beginPath(); g.moveTo(-50, -8); g.lineTo(50, -10); g.lineTo(44, 3); g.lineTo(-46, 3); g.closePath(); g.fill();
    g.fillRect(-12, -18, 20, 9); g.fillRect(-4, -28, 4, 12);
    g.restore();
  }
  function vehicle(g, x, y, len, o) {
    var lib = LB('vehicle');
    if (lib) { try { lib.vehicle(g, x, y, len, o); return; } catch (e) { LAST_ERR = e; } }
    var L = o && o.light, c = (L && L.dark) || '#0a0d14', s = len / 100;
    g.save(); g.translate(x, y); g.scale(((o && o.face) || 1) * s, s); g.fillStyle = c;
    g.fillRect(-50, -22, 100, 18); g.fillRect(-20, -34, 36, 12); g.fillRect(14, -30, 44, 4);
    g.restore();
  }
  function flag(g, x, y, w, code, o) {
    var lib = LB('flag');
    if (lib) { try { lib.flag(g, x, y, w, code, o); return; } catch (e) { LAST_ERR = e; } }
    var t = num(o && o.t, 0), f = (o && o.face) || 1, hh = w * 0.62, i, n = 8;
    if (o && o.pole !== 0) { g.fillStyle = '#2a2a2a'; g.fillRect(x - 1, y, 2, num(o && o.pole, w * 2)); }
    g.fillStyle = FLAGCOL[code] || '#8c2b22';
    g.beginPath(); g.moveTo(x, y);
    for (i = 1; i <= n; i++) g.lineTo(x + f * w * i / n, y + Math.sin(t * 5 + i * 0.8) * w * 0.05 * i / n);
    for (i = n; i >= 0; i--) g.lineTo(x + f * w * i / n, y + hh + Math.sin(t * 5 + i * 0.8) * w * 0.05 * i / n);
    g.closePath(); g.fill();
  }
  var FLAGCOL = { us: '#3c3b6e', uk: '#1f3a78', su: '#c0282c', fr: '#2a3f8a', fr_free: '#2a3f8a', pl: '#e8e8e8', tr: '#d0202a', cn: '#c0282c', nl: '#c0282c', jp: '#f2f2f2', red: '#c0282c', white: '#f2f2f2', dark: '#1a1a1c', gen: '#8c2b22' };

  /* -- effects -- */
  function fire(g, x, y, w, h, o) {
    var lib = LB('fire');
    if (lib) { try { lib.fire(g, x, y, w, h, o); return; } catch (e) { LAST_ERR = e; } }
    var t = num(o && o.t, 0), i, n = 5, R = rng((o && o.seed) || 1);
    for (i = 0; i < n; i++) {
      var fx = x + (R() - 0.5) * w, fh = h * (0.5 + 0.5 * Math.abs(Math.sin(t * 7 + i * 1.7)));
      g.fillStyle = rgba(i % 2 ? '#ffb347' : '#ff6a2a', 0.8);
      g.beginPath(); g.moveTo(fx - w * 0.12, y); g.quadraticCurveTo(fx - w * 0.1, y - fh * 0.6, fx, y - fh); g.quadraticCurveTo(fx + w * 0.1, y - fh * 0.6, fx + w * 0.12, y); g.closePath(); g.fill();
    }
  }
  function embers(g, x, y, w, h, o) {
    var lib = LB('embers');
    if (lib) { try { lib.embers(g, x, y, w, h, o); } catch (e) { LAST_ERR = e; } }
  }
  function smokeL(g, x, y, w, h, o) {
    var lib = LB('smoke');
    if (lib) { try { lib.smoke(g, x, y, w, h, o); return true; } catch (e) { LAST_ERR = e; } }
    return false;
  }
  function searchlight(g, x, y, ang, len, o) {
    var lib = LB('searchlight');
    if (lib) { try { lib.searchlight(g, x, y, ang, len, o); return; } catch (e) { LAST_ERR = e; } }
    var a = ang * PI / 180, w = (o && o.w) || len * 0.08, ex = x + Math.sin(a) * len, ey = y - Math.cos(a) * len, nx = Math.cos(a) * w / 2, ny = Math.sin(a) * w / 2;
    g.save(); g.globalCompositeOperation = 'lighter';
    var gr = g.createLinearGradient(x, y, ex, ey); gr.addColorStop(0, rgba((o && o.col) || '#dfe9f2', 0.35 * num(o && o.a, 1))); gr.addColorStop(1, rgba((o && o.col) || '#dfe9f2', 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 1, y); g.lineTo(ex - nx, ey - ny); g.lineTo(ex + nx, ey + ny); g.lineTo(x + 1, y); g.closePath(); g.fill();
    g.restore();
  }
  function flak(g, x, y, r, o) {
    var lib = LB('flak');
    if (lib) { try { lib.flak(g, x, y, r, o); return; } catch (e) { LAST_ERR = e; } }
    var age = num(o && o.age, 0.5);
    if (age < 0.15) disc(g, x, y, r * (0.4 + age * 3), rgba('#fff2c8', 1 - age * 4));
    else disc(g, x, y, r * (0.6 + age * 0.6), rgba('#1a1a1c', 0.7 * (1 - age)));
  }
  function tracers(g, x0, y0, x1, y1, o) {
    var lib = LB('tracers');
    if (lib) { try { lib.tracers(g, x0, y0, x1, y1, o); return; } catch (e) { LAST_ERR = e; } }
    var t = num(o && o.t, 0), n = (o && o.n) || 5, i, f;
    g.strokeStyle = (o && o.col) || '#ffcf6a'; g.lineWidth = (o && o.w) || 1.6;
    g.beginPath();
    for (i = 0; i < n; i++) { f = fract(t * ((o && o.speed) || 1.4) + i / n); g.moveTo(lerp(x0, x1, f), lerp(y0, y1, f)); g.lineTo(lerp(x0, x1, f + 0.04), lerp(y0, y1, f + 0.04)); }
    g.stroke();
  }
  function explosion(g, x, y, r, o) {
    var lib = LB('explosion');
    if (lib) { try { lib.explosion(g, x, y, r, o); return; } catch (e) { LAST_ERR = e; } }
    var age = num(o && o.age, 0.3);
    disc(g, x, y, r * (0.5 + age), rgba(age < 0.3 ? '#ffe2a0' : '#3a2a22', 0.8 * (1 - age)));
  }
  function muzzle(g, x, y, s, o) {
    var lib = LB('muzzle');
    if (lib) { try { lib.muzzle(g, x, y, s, o); return; } catch (e) { LAST_ERR = e; } }
    disc(g, x, y, s * 0.5, rgba('#ffe2a0', 0.9));
  }
  function rain(g, o) {
    var lib = LB('rain');
    if (lib) { try { lib.rain(g, o); return; } catch (e) { LAST_ERR = e; } }
    var t = num(o && o.t, 0), n = (o && o.n) || 180, R = rng(9), i, x, y, len = (o && o.len) || 22;
    g.strokeStyle = rgba((o && o.col) || '#9fb1c2', num(o && o.a, 0.35)); g.lineWidth = 1; g.beginPath();
    for (i = 0; i < n; i++) { x = XL + R() * FW; y = YT + fract(R() + t * 1.6) * FH; g.moveTo(x, y); g.lineTo(x - len * 0.2, y + len); }
    g.stroke();
  }
  function snow(g, o) {
    var lib = LB('snow');
    if (lib) { try { lib.snow(g, o); return; } catch (e) { LAST_ERR = e; } }
    var t = num(o && o.t, 0), n = (o && o.n) || 160, R = rng(19), i, x, y, s;
    g.fillStyle = rgba((o && o.col) || '#eef3f7', num(o && o.a, 0.8));
    for (i = 0; i < n; i++) { s = 1 + R() * 2; x = XL + fract(R() + Math.sin(t * 0.6 + i) * 0.01) * FW; y = YT + fract(R() + t * 0.08 * s) * FH; g.fillRect(x, y, s, s); }
  }
  function fog(g, y, h, o) {
    var lib = LB('fog');
    if (lib) { try { lib.fog(g, y, h, o); return; } catch (e) { LAST_ERR = e; } }
    g.fillStyle = vgrad(g, y - h / 2, y + h / 2, [0, rgba((o && o.col) || '#8a9aa3', 0), 0.5, rgba((o && o.col) || '#8a9aa3', num(o && o.a, 0.3)), 1, rgba((o && o.col) || '#8a9aa3', 0)]);
    g.fillRect(XL, y - h / 2, FW, h);
  }
  function godrays(g, x, y, o) {
    var lib = LB('godrays');
    if (lib) { try { lib.godrays(g, x, y, o); return; } catch (e) { LAST_ERR = e; } }
  }
  function dust(g, x, y, w, h, o) {
    var lib = LB('dust');
    if (lib) { try { lib.dust(g, x, y, w, h, o); return; } catch (e) { LAST_ERR = e; } }
  }
  function lglow(g, x, y, r, col, a) {
    var lib = LB('glow');
    if (lib) { try { lib.glow(g, x, y, r, col, a); return; } catch (e) { LAST_ERR = e; } }
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = rgrad(g, x, y, 0, r, [0, rgba(col, a), 1, rgba(col, 0)]); g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }
  function spark(g, x, y, s, col, a) {
    var lib = LB('spark');
    if (lib) { try { lib.spark(g, x, y, s, col, a); return; } catch (e) { LAST_ERR = e; } }
    g.fillStyle = rgba(col, a); g.fillRect(x - s, y - 0.5, s * 2, 1); g.fillRect(x - 0.5, y - s, 1, s * 2);
  }
  function rubbleL(g, x, y, w, h, o) {
    var lib = LB('rubble');
    if (lib) { try { lib.rubble(g, x, y, w, h, o); return; } catch (e) { LAST_ERR = e; } }
  }
  function treeL(g, x, y, h, o) {
    var lib = LB('tree');
    if (lib) { try { lib.tree(g, x, y, h, o); return; } catch (e) { LAST_ERR = e; } }
  }
  function libShape(g, trace, o) {
    var lib = LB('shape');
    if (lib) { try { lib.shape(g, trace, o); return; } catch (e) { LAST_ERR = e; } }
    g.beginPath(); trace(g); g.fillStyle = (o && o.col) || '#222'; g.fill();
  }
  /* scheduled events: n events over the shot, each lasting `life` s;
     cb(i, age 0..1, rnd) for those alive at time `tm` */
  /* a speaker line voiced by a person on screen (not an inscription, a
     letter, a crowd or a group): only then does a figure gesture */
  var UNVOICED = /INSCRIPTION|YAZIT|DIARY|G\u00dcNL\u00dcK|LETTER|MEKTUP|TELEGRAM|TELGRAF|LEAFLET|B\u0130LD\u0130R\u0130|POSTER|AF\u0130\u015e|NEWSPAPER|GAZETE|HEADLINE|MAN\u015eET|\bSIGN\b|LEVHA|TABELA|CROWD|KALABALIK|PRISONER|TUTSAK|ES\u0130R|GRAFFIT|\bNOTE\b|WRITTEN|YAZILI|PARTY|EK\u0130B\u0130/i;
  function voiced(env) { return !!(env && env.speaking) && !UNVOICED.test(String((env && env.speaker) || '')); }
  function events(n, dur, life, seed, tm, cb) {
    var i, t0, age;
    for (i = 0; i < n; i++) {
      t0 = ((i + hash(seed * 17 + i)) / n) * (dur + life * 0.6) - life * 0.6;
      age = (tm - t0) / life;
      if (age >= 0 && age <= 1) cb(i, age, h2(seed, i));
    }
  }

  /* ------------------------------------------------------------------
     8. Local effects: billowing smoke masses (lumpy, densely overlapped,
        lit from the fire below — never a string of balls), fireworks,
        water with broken reflections, fire glow
     ------------------------------------------------------------------ */
  function puffMasks(g, env) {
    var C = store(env), out, v, R, i, s, T, c, n, a, d, r, x, y, H2, hc, T2, tc;
    if (C.__puffs) return C.__puffs;
    out = []; s = Math.min(1.1, cscale(g, env));
    for (v = 0; v < 5; v++) {
      R = rng(900 + v * 17);
      T = temp(128, 128, s); c = T.g;
      n = 7 + Math.floor(R() * 4);
      for (i = 0; i < n; i++) {
        a = R() * TAU; d = 8 + R() * 22; r = 20 + R() * 18;
        x = 64 + Math.cos(a) * d; y = 66 + Math.sin(a) * d * 0.75;
        c.fillStyle = rgrad(c, x, y, r * 0.5, r, [0, 'rgba(255,255,255,1)', 1, 'rgba(255,255,255,0)']);
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      H2 = temp(128, 128, s); hc = H2.g;                       /* lower crescent (fire-lit) */
      hc.drawImage(T.c, 0, 0, 128, 128);
      hc.globalCompositeOperation = 'destination-out'; hc.drawImage(T.c, -3, -12, 128, 128);
      T2 = temp(128, 128, s); tc = T2.g;                       /* upper crescent (sky-lit) */
      tc.drawImage(T.c, 0, 0, 128, 128);
      tc.globalCompositeOperation = 'destination-out'; tc.drawImage(T.c, 3, 9, 128, 128);
      out.push({ b: T.c, lo: H2.c, hi: T2.c });
    }
    C.__puffs = out;
    return out;
  }
  function tint(mask, col) {
    var c = mkc(mask.width, mask.height), g = c.getContext('2d');
    g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-in';
    g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function puffSet(g, env, dark, lit, top) {
    var C = store(env), k = '__ps' + dark + lit + top, M, out, i;
    if (C[k]) return C[k];
    M = puffMasks(g, env); out = [];
    for (i = 0; i < M.length; i++) out.push({ d: tint(M[i].b, dark), l: tint(M[i].lo, lit), t: tint(M[i].hi, top) });
    C[k] = out;
    return out;
  }
  /* smokeColumn(g, env, x, y, h, o)
     o: { w0, w1 (base / top width), wind (-1..1), time, rate, seed, n,
          dark, lit, top, a, litH (fraction lit by fire), topA } */
  function smokeColumn(g, env, x, y, h, o) {
    var set = puffSet(g, env, o.dark, o.lit, o.top || o.dark), n = o.n || 18, i, k, f, px, py, r, a, la, ta, sp, list = [];
    var tm = num(o.time, 0), rate = o.rate || 0.045, sd = o.seed || 1, wind = num(o.wind, 0.3), A = num(o.a, 1);
    for (i = 0; i < n; i++) list.push([fract(tm * rate + i / n + hash(sd * 13 + i) * 0.35 / n), i]);
    list.sort(function (p1, p2) { return p2[0] - p1[0]; });
    var ga = g.globalAlpha;
    for (k = 0; k < list.length; k++) {
      f = list[k][0]; i = list[k][1];
      var fp = Math.pow(f, 1.45);                                  /* dense near the source */
      r = lerp(o.w0, o.w1, Math.pow(fp, 0.72)) * (0.85 + 0.5 * hash(sd * 7 + i)) / 2;
      py = y - fp * h - r * 0.3;
      px = x + wind * h * 0.8 * Math.pow(fp, 1.7) + Math.sin(tm * 0.45 + i * 1.9) * r * 0.16 + (hash(sd * 3 + i) - 0.5) * lerp(o.w0, o.w1, fp) * 0.4;
      a = A * sstep(0, 0.14, f) * (1 - sstep(0.62, 1, f));
      if (a <= 0.01) continue;
      sp = set[pmod(i + sd, set.length)];
      g.globalAlpha = a * 0.92; g.drawImage(sp.d, px - r * 1.1, py - r, r * 2.2, r * 2);
      la = (1 - sstep(0, num(o.litH, 0.45), f)) * num(o.litA, 1);
      if (la > 0.02) { g.globalAlpha = a * la; g.drawImage(sp.l, px - r * 1.1, py - r, r * 2.2, r * 2); }
      ta = num(o.topA, 0.35) * sstep(0.25, 0.7, f);
      if (ta > 0.04) { g.globalAlpha = a * ta; g.drawImage(sp.t, px - r * 1.1, py - r, r * 2.2, r * 2); }
    }
    g.globalAlpha = ga;
  }

  /* A low-resolution smoke layer: all puffs of one depth plane are drawn
     into a small offscreen canvas each frame and blitted once (smoke is
     soft; this keeps the pixel and draw-call cost low). Coordinates are
     logical; the layer covers the overdrawn frame. */
  function smokeLayerBegin(g, env, key, res) {
    var C = store(env), k = '__sl' + key, L = C[k], s = cscale(g, env) * (res || 0.34);
    if (!L) {
      L = { c: mkc(FW * s, FH * s), s: s };
      L.g = L.c.getContext('2d');
      C[k] = L;
    }
    var q = L.g;
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.clearRect(0, 0, L.c.width, L.c.height);
    q.setTransform(L.c.width / FW, 0, 0, L.c.height / FH, -XL * L.c.width / FW, -YT * L.c.height / FH);
    return L;
  }
  function smokeLayerEnd(g, L, a) {
    var ga = g.globalAlpha;
    if (a !== undefined) g.globalAlpha = a;
    g.drawImage(L.c, XL, YT, FW, FH);
    g.globalAlpha = ga;
  }

  /* fire glow pulses (additive), flicker on twos */
  function fireGlow(g, env, x, y, r, col, a, i) {
    var tq = stepT(env), fl = 0.82 + 0.18 * Math.sin(tq * 9.1 + i * 2.3) * Math.sin(tq * 5.3 + i);
    var sp = glowSprite(g, env, col);
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, sp, x, y, r * (0.95 + 0.05 * fl), a * fl);
    g.restore();
  }

  /* fireworks: bursts of falling stars (VE / liberation nights) */
  var FW_COL = ['#ffd27a', '#ff6a5a', '#a8d4ff', '#f4f0e0', '#c8f08a', '#ffb0d0'];
  function fireworks(g, env, n, x0, x1, y0, y1, out) {
    var tm = timeOf(env), dur = durOf(env), sd = seedOf(env), gs;
    gs = glowSprite(g, env, '#fff0c8');
    g.save(); g.globalCompositeOperation = 'lighter';
    events(n, dur, 2.4, sd + 5, tm, function (i, age) {
      var x = lerp(x0, x1, h2(sd + i, 1)), y = lerp(y0, y1, h2(sd + i, 2)), col = FW_COL[pmod(i + sd, FW_COL.length)];
      var k, m = 30, ang, sp, px, py, e, R0 = 100 + h2(i, 5) * 90, al;
      if (age < 0.16) {
        var ra = age / 0.16;
        g.strokeStyle = rgba('#ffe6b0', 0.8); g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x, y + 180 * (1 - ra) + 20); g.lineTo(x, y + 180 * (1 - ra)); g.stroke();
        return;
      }
      e = (age - 0.16) / 0.84;
      if (e < 0.12) glow(g, gs, x, y, 80 + 120 * e, (0.12 - e) * 6);
      al = (1 - e) * (1 - e);
      if (out) out.push({ x: x, col: col, a: al });
      glow(g, glowSprite(g, env, col), x, y + 20 * e, R0 * 1.3, al * 0.25);
      g.strokeStyle = rgba(col, al); g.lineWidth = 2;
      g.beginPath();
      for (k = 0; k < m; k++) {
        ang = k / m * TAU + h2(i, k) * 0.2;
        sp = R0 * (0.75 + 0.25 * h2(k, i + 3));
        var rr = sp * (1 - Math.pow(1 - e, 3)), dropY = 60 * e * e;
        px = x + Math.cos(ang) * rr; py = y + Math.sin(ang) * rr * 0.9 + dropY;
        var rr2 = sp * (1 - Math.pow(1 - Math.max(0, e - 0.06), 3));
        g.moveTo(x + Math.cos(ang) * rr2, y + Math.sin(ang) * rr2 * 0.9 + 60 * Math.max(0, e - 0.06) * Math.max(0, e - 0.06));
        g.lineTo(px, py);
      }
      g.stroke();
      g.fillStyle = rgba('#ffffff', al * 0.8);
      for (k = 0; k < m; k += 2) {
        ang = k / m * TAU + h2(i, k) * 0.2; sp = R0 * (0.75 + 0.25 * h2(k, i + 3));
        var r3 = sp * (1 - Math.pow(1 - e, 3));
        g.fillRect(x + Math.cos(ang) * r3 - 1, y + Math.sin(ang) * r3 * 0.9 + 60 * e * e - 1, 2, 2);
      }
    });
    g.restore();
  }

  /* water band: gradient, mirrored skyline in rippling strips, broken
     light columns, perspective ripple strokes (non-repeating)
     o: { y0, y1, P, refl: {sp, x, y (sprite top), f}, lights: [{x, col, a, w}], chop, glintX } */
  function waterBand(g, env, o) {
    var P = o.P, y0 = o.y0, y1 = o.y1, tq = stepT(env), tm = timeOf(env), i, y, k, n, x, w, R;
    g.fillStyle = vgrad(g, y0, y1, [0, o.top || P.wTop, 0.45, mix(o.top || P.wTop, o.bot || P.wBot, 0.6), 1, o.bot || P.wBot]);
    g.fillRect(XL, y0, FW, y1 - y0);
    /* mirrored skyline, darkened, broken by horizontal ripple lines */
    if (o.refl && o.refl.sp) {
      var S = o.refl.sp, sy = o.refl.y, base = o.refl.base, sx = o.refl.x, ga = g.globalAlpha, scl = S.c.width / S.w, hh = base - sy;
      g.save();
      g.beginPath(); g.rect(XL, y0, FW, y1 - y0); g.clip();
      g.translate(0, y0); g.scale(1, -0.72);
      g.globalAlpha = o.refl.a || 0.4;
      g.drawImage(S.c, 0, 0, S.c.width, hh * scl, sx, -hh, S.w, hh);
      g.restore();
      g.globalAlpha = ga;
      g.fillStyle = vgrad(g, y0, y1, [0, rgba(o.top || P.wTop, 0.1), 0.5, rgba(o.top || P.wTop, 0.35), 1, rgba(o.bot || P.wBot, 0.85)]);
      g.fillRect(XL, y0, FW, y1 - y0);
      var bc = mix(o.top || P.wTop, o.bot || P.wBot, 0.3);
      for (k = 0, y = y0 + 3; y < y1; k++) {
        var gap = 3 + (y - y0) * 0.05;
        g.fillStyle = rgba(bc, 0.55);
        g.fillRect(XL, y, FW, 1 + (y - y0) * 0.012);
        y += gap + h2(k, 3) * 2;
      }
    }
    /* light columns broken by ripples: scattered glints, widening with nearness */
    var L = o.lights || [];
    g.save(); g.globalCompositeOperation = 'lighter';
    for (i = 0; i < L.length; i++) {
      var li = L[i], span = y1 - y0;
      n = Math.floor(span / 4.5);
      for (k = 0; k < n; k++) {
        var z = k / n;
        y = y0 + 2 + span * Math.pow(z, 1.25);
        var j = h2(i * 97 + k, Math.floor(tq * 6) + k);
        if (j < 0.35) continue;
        var spread = (li.w || 14) * (0.5 + z * 2.2);
        var xo = (h2(k * 13 + i, Math.floor(tq * 4)) - 0.5) * spread * 1.4 + Math.sin(y * 0.21 + tq * 2.4) * 2;
        w = (li.w || 14) * (0.15 + j * 0.7) * (0.6 + z * 1.6);
        g.fillStyle = rgba(li.col, (li.a || 0.5) * (1 - z * 0.75) * (0.3 + 0.7 * j));
        g.fillRect(li.x + xo - w / 2, y, w, 1 + z * 2);
      }
    }
    g.restore();
    /* ripple strokes: sky light on wave backs */
    R = rng(777);
    n = lowQ(env) ? 60 : 130;
    g.fillStyle = rgba(o.rip || P.glow, o.ripA || 0.18);
    for (i = 0; i < n; i++) {
      var z = Math.pow(R(), 1.7);
      y = y0 + 2 + z * (y1 - y0);
      var len = 6 + z * 60 * (0.4 + R());
      x = XL + fract(R() + tm * (0.004 + z * 0.01) * (R() < 0.5 ? 1 : -1)) * FW;
      var th = 0.8 + z * 1.4;
      if (h2(i, Math.floor(tq * 6)) < 0.15) continue;
      g.fillRect(x, y, len, th);
    }
  }

  /* ------------------------------------------------------------------
     8b. The sea: a painted surface in perspective. Wave backs are lens
         strokes scattered by hash (never a repeating scale pattern),
         spacing and size grow toward the viewer, strokes drift with the
         wind and breathe; a glitter path lies under the key light; big
         foreground swells carry lit foam crests.
         o: { hor, y1, P, lx (glitter x), glint 0..1, chop 0..1, wind,
              deep, mid, hi, foam, key, seed, ice }
     ------------------------------------------------------------------ */
  function seaColors(P, o) {
    return {
      far: o.far || mix(P.hor, P.wTop, 0.55),
      top: o.top || P.wTop,
      deep: o.deep || P.wBot,
      hi: o.hi || mix(P.hor, P.cloudLit, 0.35),
      lo: o.lo || dk(P.wBot, 0.35),
      foam: o.foam || mix('#e6eef2', P.cloudLit, 0.3),
      key: o.key || P.key
    };
  }
  function seaBase(g, env, key, o) {
    var P = o.P, hor = o.hor, y1 = o.y1, K = seaColors(P, o);
    return sprite(g, env, 'seab:' + key, FW, y1 - hor + 4, function (c) {
      c.translate(-XL, -hor);
      c.fillStyle = vgrad(c, hor, y1, [0, K.far, 0.12, mix(K.far, K.top, 0.6), 0.45, K.top, 1, K.deep]);
      c.fillRect(XL, hor, FW, y1 - hor + 4);
      /* horizon haze line and a fine far chop */
      c.fillStyle = vgrad(c, hor, hor + 14, [0, rgba(P.haze, 0.6), 1, rgba(P.haze, 0)]);
      c.fillRect(XL, hor, FW, 14);
      var R = rng((o.seed || 1) + 5), i, z, y, x, len;
      for (i = 0; i < 700; i++) {
        z = Math.pow(R(), 2.2) * 0.35;
        y = hor + 2 + z * (y1 - hor);
        x = XL + R() * FW; len = 4 + z * 90 * (0.4 + R());
        c.fillStyle = rgba(R() < 0.5 ? K.hi : K.lo, 0.1 + 0.2 * R());
        c.fillRect(x, y, len, 0.6 + z * 2);
      }
      if (o.ice) {
        /* floes: irregular flat plates in perspective, a lit top and a blue edge */
        for (i = 0; i < 46; i++) {
          z = Math.pow(R(), 1.5);
          y = hor + 3 + z * (y1 - hor) * 0.92; x = XL + R() * FW;
          var fw = 12 + z * 150 * (0.3 + R()), fh = fw * (0.05 + 0.09 * z), k2, pts = [], nn = 7 + Math.floor(R() * 4);
          for (k2 = 0; k2 < nn; k2++) { var an = k2 / nn * TAU, rr2 = 0.65 + R() * 0.45; pts.push([x + Math.cos(an) * fw / 2 * rr2, y + Math.sin(an) * fh * rr2]); }
          c.fillStyle = mix('#6f8ea3', P.haze, 0.3 * (1 - z));
          c.beginPath(); for (k2 = 0; k2 < nn; k2++) c[k2 ? 'lineTo' : 'moveTo'](pts[k2][0], pts[k2][1] + 1.5 + z * 3); c.closePath(); c.fill();
          c.fillStyle = mix('#e4ecf0', P.haze, 0.35 * (1 - z));
          c.beginPath(); for (k2 = 0; k2 < nn; k2++) c[k2 ? 'lineTo' : 'moveTo'](pts[k2][0], pts[k2][1]); c.closePath(); c.fill();
          c.fillStyle = rgba('#ffffff', 0.35); c.beginPath(); c.ellipse(x - fw * 0.1, y - fh * 0.2, fw * 0.25, fh * 0.35, 0, 0, TAU); c.fill();
        }
      }
    }, 0.6);
  }
  function seaPaint(g, env, key, o) {
    var P = o.P, hor = o.hor, y1 = o.y1, K = seaColors(P, o), tm = timeOf(env), tq = stepT(env), i, k, z, y, x, len, th, n;
    var chop = num(o.chop, 0.4), wind = num(o.wind, 0.6), sd = o.seed || 1;
    put(g, seaBase(g, env, key, o), XL, hor);
    /* mid and near wave backs: lit tops (hi) and shadowed troughs (lo), batched */
    var hiP = [], loP = [], glP = [], foamP = [];
    n = lowQ(env) ? 130 : 240;
    var gx = num(o.lx, 640), gw = num(o.glint, 0.5);
    for (i = 0; i < n; i++) {
      z = 0.2 + 0.8 * Math.pow(h2(sd + i, 1), 1.35);
      y = hor + z * (y1 - hor) + Math.sin(tq * (0.9 + h2(i, 7)) + i) * z * 3 * (0.5 + chop);
      len = (18 + z * 150) * (0.5 + h2(i, 2)) * (0.8 + 0.4 * Math.sin(tm * 0.6 + i * 1.7));
      th = (1 + z * 7) * (0.5 + chop) * (0.6 + 0.4 * h2(i, 3));
      x = XL - 100 + fract(h2(i, 4) + tm * wind * (0.004 + z * 0.012)) * (FW + 200);
      var dist = Math.abs(x + len / 2 - gx) / (60 + z * 360);
      var inGlint = gw > 0 && dist < 1 - 0.4 * h2(i, 8) && h2(i, Math.floor(tq * 6) % 5) > 0.2;
      (inGlint ? glP : (h2(i, 5) < 0.55 ? hiP : loP)).push(x, y, len, th);
      if (z > 0.65 && chop > 0.35 && h2(i, 6) < chop * 0.5) foamP.push(x + len * 0.3, y - th * 0.4, len * 0.4, th * 0.5);
    }
    seaStrokes(g, hiP, rgba(K.hi, 0.26));
    seaStrokes(g, loP, rgba(K.lo, 0.45));
    if (glP.length) { g.save(); g.globalCompositeOperation = 'lighter'; seaStrokes(g, glP, rgba(K.key, 0.8 * gw)); seaStrokes(g, glP, rgba(K.key, 0.35 * gw)); g.restore(); }
    seaStrokes(g, foamP, rgba(K.foam, 0.55));
  }
  function seaStrokes(g, A, col) {
    var i;
    if (!A.length) return;
    g.fillStyle = col; g.beginPath();
    for (i = 0; i < A.length; i += 4) {
      var x = A[i], y = A[i + 1], L = A[i + 2], T = A[i + 3];
      g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.5, y - T, x + L, y); g.quadraticCurveTo(x + L * 0.5, y - T * 0.25, x, y);
    }
    g.fill();
  }
  /* a foreground swell: a dark wave mass whose crest catches the light */
  function seaSwell(g, env, o) {
    var P = o.P, K = seaColors(P, o), tq = stepT(env), y0 = o.y, amp = num(o.amp, 26), i, x, n = 34, ph = tq * num(o.speed, 0.8) + (o.phase || 0);
    var pts = [];
    for (i = 0; i <= n; i++) {
      x = XL - 40 + i * (FW + 80) / n;
      pts.push([x, y0 - amp * (0.55 * Math.sin(x * 0.006 + ph) + 0.3 * Math.sin(x * 0.017 - ph * 1.3) + 0.15 * Math.sin(x * 0.041 + ph * 0.7))]);
    }
    g.beginPath(); g.moveTo(pts[0][0], YB + 20);
    for (i = 0; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.lineTo(pts[n][0], YB + 20); g.closePath();
    g.fillStyle = vgrad(g, y0 - amp, YB, [0, mix(K.top, K.hi, 0.25), 0.25, K.top, 1, K.lo]);
    g.fill();
    /* crest: light through the lip of the wave, foam flecks */
    g.strokeStyle = rgba(mix(K.hi, K.key, 0.3), 0.55); g.lineWidth = 2;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    g.fillStyle = rgba(K.foam, 0.6);
    for (i = 1; i < n; i++) {
      if (pts[i][1] < pts[i - 1][1] && pts[i][1] < pts[i + 1][1] && h2(i, Math.floor(tq * 4)) < 0.8) {
        g.beginPath(); g.ellipse(pts[i][0], pts[i][1] + 2, 16 + h2(i, 2) * 20, 3, 0, 0, TAU); g.fill();
      }
    }
  }
  /* a white V of broken water at a bow, and the wake behind */
  function bowWave(g, x, y, len, face, speed, col, tq) {
    var i, a = clamp(speed, 0, 1);
    if (a <= 0) return;
    g.fillStyle = rgba(col, 0.6 * a);
    g.beginPath();
    g.moveTo(x + face * len * 0.5, y); g.quadraticCurveTo(x + face * len * 0.56, y - 5 * a, x + face * len * 0.62, y + 1);
    g.lineTo(x + face * len * 0.3, y + 5); g.closePath(); g.fill();
    for (i = 0; i < 6; i++) {
      var wx = x - face * (len * 0.45 + i * len * 0.18), ww = len * 0.22 * (1 + i * 0.25);
      g.fillStyle = rgba(col, 0.4 * a * (1 - i / 6));
      g.beginPath(); g.ellipse(wx, y + 2 + i * 0.6, ww / 2, 1.6 + i * 0.4 + Math.sin(tq * 3 + i) * 0.4, 0, 0, TAU); g.fill();
    }
  }

  /* ------------------------------------------------------------------
     9. Shared scene pieces: lights for planes, nation by landmark
     ------------------------------------------------------------------ */
  var LM_NATION = { eiffel: 'fr', bigben: 'uk', stpauls: 'uk', kremlin: 'su', brandenburg: 'de', reichstag: 'de', liberty: 'us',
                    capitol: 'us', galata: 'tr', hagia: 'tr', ankara: 'tr', colosseum: 'it', warsaw: 'pl', stalingrad: 'su',
                    diet: 'jp', fuji: 'jp', pagoda: 'jp', genbaku: 'jp' };
  var WATERFRONT = { bigben: 1, liberty: 1, galata: 1, hagia: 1, genbaku: 1, kremlin: 1, eiffel: 1, stalingrad: 1 };
  /* landmark pixel height (of 100 units), hide = px of base hidden by the mid plane */
  var LM_SIZE = { eiffel: [340, 20], bigben: [310, 0], stpauls: [300, 34], kremlin: [270, 0], brandenburg: [250, 30], reichstag: [230, 26],
                  liberty: [330, 0], capitol: [230, 20], galata: [270, 0], hagia: [250, 0], ankara: [240, 10], colosseum: [300, 24],
                  warsaw: [270, 18], stalingrad: [280, 0], diet: [240, 24], fuji: [300, 0], pagoda: [310, 30], genbaku: [230, 0] };
  function flagList(v, dflt) {
    var a = arr(v), out = [], i;
    if (v === true || v === 1) return dflt ? [dflt] : ['gen'];
    for (i = 0; i < a.length; i++) if (typeof a[i] === 'string' && a[i]) out.push(a[i]);
    return out;
  }
  /* the light a plane uses: {lx, ly} toward the key; builds tone set */
  function planeL(P, lx, ly, o) {
    o = o || {};
    return {
      body: o.body || P.mid2, lit: o.lit || P.lit, rim: o.rim || P.rim, rimW: num(o.rimW, 1.4), lx: lx, ly: ly,
      key: P.key, win: P.win, lights: o.lights || 0, glint: o.glint || 0, side: 1, sideA: num(o.sideA, 0.4),
      topC: o.topC || P.rim, topA: num(o.topA, 0.1), upC: o.upC || P.key, upA: num(o.upA, 0), snow: o.snow, snowC: o.snowC
    };
  }

  /* ------------------------------------------------------------------
     10. CITY — skylines: Blitz, liberation, home front
     p: skyMode, landmark, burn 0–3, searchlights 0–3, planes, bombs,
        rain, snow, crowd 0–2, lights 0–2, fireworks, moon, flags, rubble
     ------------------------------------------------------------------ */
  function cityPlan(g, p, env) {
    var C = store(env);
    if (C.cityPlan) return C.cityPlan;
    var lm = LMK[p.landmark] ? p.landmark : '', sd = seedOf(env), R = rng(sd * 3 + 1);
    var burn = inum(p.burn, 0, 0, 3), sl = inum(p.searchlights, 0, 0, 3), crowdN = inum(p.crowd, 0, 0, 2);
    var lights = inum(p.lights, 0, 0, 2), P = scheme(p, env, burn ? 'red' : 'night');
    var fg = crowdN ? 'street' : (flag01(p.rubble, false) ? 'rubble' : (lm && WATERFRONT[lm] ? 'water' : 'roofs'));
    if (!lm && !crowdN && !p.rubble) fg = R() < 0.5 ? 'roofs' : 'water';
    var style = LM_STYLE[lm] || 'generic';
    var night = P.night || P.mode === 'red';
    var pl = {
      lm: lm, style: style, burn: burn, sl: sl, crowd: crowdN, lights: lights, P: P, fg: fg, night: night,
      sd: sd, snowy: flag01(p.snow, false), rainy: flag01(p.rain, false), moon: flag01(p.moon, false),
      fireworks: flag01(p.fireworks, false), bombs: inum(p.bombs, 0, 0, 8), rubble: flag01(p.rubble, false),
      baseFar: 406, baseLm: fg === 'water' ? 448 : 440, baseMid: 452, shore: 452
    };
    if (p.bombs === true) pl.bombs = 4;
    /* planes: number, true, or a kind */
    var pk = typeof p.planes === 'string' ? p.planes : '';
    pl.nPlanes = pk ? 3 : inum(p.planes, 0, 0, 9);
    if (p.planes === true) pl.nPlanes = 3;
    var nat = LM_NATION[lm] || 'uk';
    pl.planeKind = pk || ({ de: 'lancaster', jp: 'b29', it: 'b17' }[nat] || 'he111');
    /* hero landmark placement */
    var sz = LM_SIZE[lm] || [0, 0];
    pl.lmH = sz[0]; pl.lmHide = sz[1];
    var bx = lm ? landmarkBox(lm, sz[0]) : null;
    pl.lmX = lm ? (bx.x1 - bx.x0 > 520 ? 700 : (R() < 0.5 ? 820 : 470)) : 0;
    if (lm === 'fuji') { pl.lmX = 760; pl.baseLm = 412; }
    if (lm === 'liberty') { pl.lmX = 860; pl.lmH = 360; pl.baseLm = 470; pl.shore = pl.baseFar + 6; }
    pl.lmBox = lm ? landmarkBox(lm, pl.lmH) : null;
    /* light direction: fire from below and behind; moon; low sun */
    if (burn) { pl.lx = R() < 0.5 ? -0.35 : 0.35; pl.ly = -0.94; }
    else if (P.mode === 'dawn' || P.mode === 'dusk') { pl.lx = 0.8; pl.ly = -0.6; }
    else if (P.mode === 'day') { pl.lx = -0.5; pl.ly = -0.86; }
    else { pl.lx = -0.55; pl.ly = -0.83; }
    pl.moonX = pl.lmX > 640 ? 330 : 930;
    if (!lm) pl.moonX = 300 + R() * 680;
    pl.sunX = pl.lx > 0 ? 1050 : 230;
    /* fire points (burn) */
    pl.fires = [];
    var nf = [0, 3, 6, 9][burn], i, fx, tries = 0;
    for (i = 0; i < nf && tries < 60; tries++) {
      fx = lerp(-60, 1340, R());
      if (lm && Math.abs(fx - pl.lmX) < 40) continue;
      pl.fires.push({ x: fx, w: 50 + R() * 70 * (0.6 + burn * 0.2), h: 26 + R() * 34 + burn * 10, y: pl.baseMid - 2 - R() * 26, s: (sd + i * 13) | 0 });
      i++;
    }
    pl.fires.sort(function (a, b) { return a.y - b.y; });
    /* smoke columns: one behind the landmark (a bright backdrop), others flanking */
    pl.smokes = [];
    if (burn) {
      if (lm && lm !== 'fuji') pl.smokes.push({ x: pl.lmX + (R() - 0.5) * 60, y: pl.baseLm - 10, back: 1, w0: 120, w1: 480, h: 520, n: 16, s: sd + 101 });
      for (i = 0; i < Math.min(pl.fires.length, [0, 2, 4, 5][burn]); i++) {
        var fi = pl.fires[i], bk = i % 2 === 0 || i > 3 ? 1 : 0;
        pl.smokes.push({ x: fi.x, y: fi.y - 26 - fi.h * 1.4, back: bk, w0: 44 + fi.w * 0.35, w1: (bk ? 220 : 150) + R() * 120, h: 360 + R() * 160, n: 11 + burn, s: sd + 211 + i * 7 });
      }
    }
    pl.wind = burn ? (R() < 0.5 ? 0.35 : -0.35) : 0.1;
    C.cityPlan = pl;
    return pl;
  }

  function nyIcons(x, base, sc) {
    return [
      { k: 'deco', x: x, w: 58 * sc, h: 210 * sc, base: base, seed: 501, crown: 'spire', fh: 7, cw: 5.5,
        tiers: [{ w: 58 * sc, h: 26 * sc }, { w: 46 * sc, h: 30 * sc }, { w: 36 * sc, h: 118 * sc }, { w: 26 * sc, h: 16 * sc }, { w: 16 * sc, h: 20 * sc }] },
      { k: 'deco', x: x + 150 * sc, w: 40 * sc, h: 180 * sc, base: base, seed: 502, crown: 'needle', fh: 7, cw: 5.5,
        tiers: [{ w: 40 * sc, h: 40 * sc }, { w: 32 * sc, h: 104 * sc }, { w: 24 * sc, h: 36 * sc }] }
    ];
  }
  function cityLayers(g, env, pl) {
    var C = store(env);
    if (C.cityLay) return C.cityLay;
    var P = pl.P, lay = {}, lm = pl.lm, burn = pl.burn, holes = [], cap;
    /* the sky */
    var glows = [];
    if (burn) glows.push({ x: 640, y: pl.baseFar + 10, rx: 1150, ry: 210 + burn * 45, c: P.glow, a: 0.34 + burn * 0.14 });
    if (P.mode === 'dawn' || P.mode === 'dusk') { glows.push({ x: pl.sunX, y: pl.baseFar, rx: 650, ry: 190, c: P.glow, a: 0.6 }); glows.push({ x: 640, y: pl.baseFar, rx: 1200, ry: 120, c: P.glow, a: 0.35 }); }
    if (pl.lights === 2 && !burn) glows.push({ x: 640, y: pl.baseFar + 20, rx: 900, ry: 130, c: P.win, a: 0.2 });
    if (pl.night && !burn) glows.push({ x: pl.moonX, y: 110, rx: 460, ry: 300, c: P.rim, a: pl.moon ? 0.16 : 0.07 });
    if (P.mode === 'day') glows.push({ x: pl.sunX, y: 60, rx: 700, ry: 300, c: P.glow, a: 0.25 });
    lay.sky = skyLayer(g, env, P, { hor: pl.baseFar + 24, seed: pl.sd, stars: pl.night ? (burn ? 0.12 : 1) * (pl.moon ? 0.6 : 1) : 0,
      moon: pl.moon && pl.night ? { x: pl.moonX, y: 104, r: 21 } : null, glows: glows, key: 'city' });
    lay.deck = cloudDeck(g, env, 'city', P, { fire: burn > 0, mode: P.mode, lx: pl.lx, ly: pl.ly, y0: 30, y1: 300, seed: pl.sd, glowX: pl.night ? pl.moonX : pl.sunX, dense: burn ? burn / 3 : (pl.moon ? 0.5 : 0.7) });
    /* far skyline (hazy), ground band under it */
    var ny = pl.style === 'newyork';
    var fh = ny ? [40, 120] : (pl.style === 'tokyo' || pl.style === 'hiroshima' ? [10, 36] : [22, 72]);
    lay.farTop = pl.baseFar - (ny ? 300 : fh[1] * 1.8 + 40);
    lay.far = sprite(g, env, 'cfar', FW + 120, pl.baseFar + 60 - lay.farTop, function (c) {
      c.translate(-XL + 60, -lay.farTop);
      var bl = genSkyline(pl.style, XL - 60, XR + 60, pl.baseFar, fh[0], fh[1], pl.sd + 7, ny ? 26 : 3);
      if (ny) bl = bl.concat(nyIcons(lm === 'liberty' ? 250 : 520, pl.baseFar, 1.15));
      var hz = lm === 'liberty' ? 0.12 : 0.42;
      var L = planeL(P, pl.lx, pl.ly, { body: ny ? mix(P.mid2, P.far, 0.5) : mix(P.far, P.haze, hz), lit: mix(mix(P.far, P.lit, 0.5), P.haze, hz * 0.6), rim: mix(P.rim, P.haze, 0.3),
        rimW: 1, sideA: 0.3, lights: pl.lights === 2 || ny ? pl.lights : 0, glint: 0, upC: P.glow, upA: burn ? 0.35 : 0.12, topA: 0.1, snow: pl.snowy });
      paintPlane(c, bl, L);
      if (burn) {
        for (var fi2 = 0; fi2 < pl.fires.length; fi2++) {
          var F2 = pl.fires[fi2];
          ellGlow(c, F2.x, pl.baseFar, F2.w * 2.4, Math.min(120, pl.baseFar - lay.farTop - 10), [0, rgba(P.glow, 0.34 + burn * 0.06), 0.5, rgba(P.glow, 0.12), 1, rgba(P.glow, 0)]);
        }
      }
      c.fillStyle = vgrad(c, pl.baseFar - 60, pl.baseFar + 4, [0, rgba(P.haze, 0), 1, rgba(P.haze, 0.8)]);
      c.fillRect(XL - 60, pl.baseFar - 60, FW + 120, 64);
      c.fillStyle = mix(P.haze, P.far, 0.3); c.fillRect(XL - 60, pl.baseFar + 3, FW + 120, 60);
    });
    /* landmark */
    if (lm) {
      var LL = planeL(P, pl.lx, pl.ly, { body: lm === 'fuji' ? mix(P.far, P.haze, 0.3) : mix(P.mid2, P.far, 0.35), lit: lm === 'fuji' ? mix(P.far, P.lit, 0.6) : lt(P.lit, 0.08),
        rim: burn ? lt(P.rim, 0.25) : lt(P.rim, 0.1), rimW: lm === 'fuji' ? 1.2 : 2.2, sideA: burn ? 0.35 : 0.6, lights: pl.lights, glint: burn ? 0.08 : 0,
        upC: pl.lights === 2 ? P.win : P.key, upA: burn ? 0.5 : (pl.lights === 2 ? 0.34 : (pl.lights ? 0.14 : 0.05)), topA: 0.16 });
      LL.haze = P.haze; LL.hazeA = lm === 'fuji' ? 0.25 : 0.04;
      lay.lmS = landmarkSprite(g, env, lm, pl.lmH, LL, 0, 'city');
      cap = WATERFRONT[lm] ? 0 : pl.lmHide + 6;
      holes.push([pl.lmX + pl.lmBox.x0 - 6, pl.lmX + pl.lmBox.x1 + 6, cap]);
      if (lm === 'fuji') holes = [];
    }
    /* mid skyline with a ground band to the bottom (no seams) */
    var mh = ny ? [60, 150] : (pl.style === 'tokyo' || pl.style === 'hiroshima' ? [16, 46] : [40, 140]);
    if (lm === 'liberty') mh = [0, 0];
    lay.midTop = pl.baseMid - mh[1] * 2.2 - 70;
    if (mh[1] > 0) lay.mid = sprite(g, env, 'cmid', FW + 160, YB + 20 - lay.midTop, function (c) {
      c.translate(-XL + 80, -lay.midTop);
      var bl = genSkyline(pl.style, XL - 80, XR + 80, pl.baseMid, mh[0], mh[1], pl.sd + 17, 8, holes);
      var L = planeL(P, pl.lx, pl.ly, { rimW: 1.6, sideA: burn ? 0.32 : 0.5, lights: pl.lights, glint: burn ? 0.1 : 0,
        upC: P.key, upA: burn ? 0.55 : (pl.lights ? 0.2 : 0.06), topA: 0.14, snow: pl.snowy });
      L.body = P.mid2; L.paneA = 0.22;
      paintPlane(c, bl, L);
      c.fillStyle = vgrad(c, pl.baseMid - 46, pl.baseMid + 6, [0, rgba(burn ? P.glow : P.haze, 0), 1, rgba(burn ? mix(P.haze, P.glow, 0.35) : P.haze, burn ? 0.6 : 0.5)]);
      c.fillRect(XL - 80, pl.baseMid - 46, FW + 160, 52);
      c.fillStyle = vgrad(c, pl.baseMid + 2, YB + 20, [0, mix(P.mid2, P.haze, 0.35), 1, P.near]);
      c.fillRect(XL - 80, pl.baseMid + 2, FW + 160, YB + 18 - pl.baseMid);
    });
    C.cityLay = lay;
    return lay;
  }

  function cityRoofs(g, env, pl) {
    var P = pl.P, burn = pl.burn;
    return sprite(g, env, 'croofs', FW + 240, 300, function (c) {
      var top0 = YB - 300;
      c.translate(-XL + 120, -top0);
      var R = rng(pl.sd + 41), x = XL - 120, parts = [], k, w, ry, j;
      /* ridged slate roofs, chimney stacks with pots, a parapet */
      c.beginPath();
      while (x < XR + 120) {
        w = 110 + R() * 170; ry = 446 + R() * 34;
        c.moveTo(x, YB); c.lineTo(x, ry + 26); c.lineTo(x + 24, ry); c.lineTo(x + w - 24, ry); c.lineTo(x + w, ry + 26); c.lineTo(x + w, YB); c.closePath();
        if (R() < 0.8) {
          var sx = x + w * (0.2 + R() * 0.6), sw = 22 + R() * 18, sh = 44 + R() * 44, n = 3 + Math.floor(R() * 3);
          parts.push([sx, ry, sw, sh, n]);
        }
        x += w - 2;
      }
      var body = P.near, rim = burn ? P.key : P.rim;
      /* rim pass */
      c.save(); c.translate(pl.lx * 2.2, pl.ly * 2.2); c.fillStyle = rim; c.fill();
      for (k = 0; k < parts.length; k++) stackPath(c, parts[k], true);
      c.restore();
      c.fillStyle = body; c.fill();
      for (k = 0; k < parts.length; k++) {
        stackPath(c, parts[k], false);
        var p0 = parts[k];
        c.fillStyle = rgba(burn ? P.key : P.lit, 0.16); c.fillRect(pl.lx < 0 ? p0[0] - p0[2] / 2 : p0[0] + p0[2] / 2 - 5, p0[1] - p0[3], 5, p0[3]);
        c.fillStyle = rgba('#000000', 0.25); for (j = 1; j < 4; j++) c.fillRect(p0[0] - p0[2] / 2, p0[1] - p0[3] + j * p0[3] / 4, p0[2], 1);
      }
      /* slate courses and a light wash from the fires */
      c.globalCompositeOperation = 'source-atop';
      c.strokeStyle = rgba(P.lit, 0.07); c.lineWidth = 1; c.beginPath();
      for (k = 476; k < YB; k += 6) { c.moveTo(XL - 120, k); c.lineTo(XR + 120, k); }
      c.stroke();
      c.fillStyle = vgrad(c, 440, YB, [0, rgba(burn ? P.key : P.rim, 0.1), 0.4, rgba(P.near, 0), 1, rgba(dk(P.near, 0.4), 0.7)]);
      c.fillRect(XL - 120, 380, FW + 240, YB - 380);
      c.globalCompositeOperation = 'source-over';
      function stackPath(cc, q, rimOnly) {
        var sx2 = q[0], by = q[1], sw2 = q[2], sh2 = q[3], nn = q[4], i2, pw = (sw2 - 4) / nn;
        cc.fillStyle = rimOnly ? rim : body;
        cc.fillRect(sx2 - sw2 / 2, by - sh2, sw2, sh2 + 4);
        cc.fillRect(sx2 - sw2 / 2 - 2, by - sh2, sw2 + 4, 4);
        for (i2 = 0; i2 < nn; i2++) {
          var px2 = sx2 - sw2 / 2 + 2 + i2 * pw + pw * 0.2;
          cc.fillRect(px2, by - sh2 - 7, pw * 0.6, 7.5);
          cc.fillRect(px2 - 0.8, by - sh2 - 8, pw * 0.6 + 1.6, 1.8);
        }
      }
    });
  }

  SC.city = function (g, t, p, env) {
    p = p || {};
    var pl = cityPlan(g, p, env), P = pl.P, lay = cityLayers(g, env, pl), cam = camOf(g);
    var tm = timeOf(env), tq = stepT(env), dur = durOf(env), i, burn = pl.burn, lm = pl.lm;
    var LLib = libLight(env, 'city', P, { x: pl.lx, y: burn ? 0.6 : pl.ly, key: burn ? P.key : (pl.night ? P.rim : P.key), back: burn ? P.glow : P.rim, k: burn ? 0.55 : 0.45 });

    /* 1 sky */
    pf(g, null);
    g.save(); plx(g, cam, 0.03); drawSkyLayer(g, lay.sky); g.restore();
    pf(g, 'sky');
    /* 2 fireworks, far in the sky */
    pl.bursts = [];
    if (pl.fireworks) { g.save(); plx(g, cam, 0.1); fireworks(g, env, lowQ(env) ? 7 : 13, 120, 1160, 60, 240, pl.bursts); g.restore(); }
    /* 3 cloud deck / smoke ceiling */
    drawDeck(g, cam, lay.deck, tm);
    pf(g, 'deck');
    /* 4 searchlights, planes, flak */
    g.save(); plx(g, cam, 0.2);
    citySkyAction(g, env, pl, LLib, tm, tq, dur);
    g.restore();
    pf(g, 'skyAction');
    /* 5 far skyline */
    g.save(); plx(g, cam, 0.3);
    put(g, lay.far, XL - 60, lay.farTop);
    for (i = 0; i < pl.fires.length; i++) if (i % 3 === 1) fireGlow(g, env, pl.fires[i].x * 0.9 + 60, pl.baseFar - 6, 120, P.glow, 0.25, i);
    g.restore();
    pf(g, 'far');
    /* 6 smoke behind the landmark */
    if (burn) { g.save(); plx(g, cam, 0.42); citySmoke(g, env, pl, 1); g.restore(); }
    pf(g, 'smokeBack');
    /* 7 the landmark */
    if (lm && lay.lmS && lm !== 'liberty') {
      g.save(); plx(g, cam, lm === 'fuji' ? 0.28 : 0.46);
      if (burn) fireGlow(g, env, pl.lmX, pl.baseLm - pl.lmH * 0.2, pl.lmH * 0.9, P.glow, 0.28, 3);
      if (pl.lights === 2 && !burn) fireGlow(g, env, pl.lmX, pl.baseLm - pl.lmH * 0.3, pl.lmH * 0.8, P.win, 0.18, 4);
      put(g, lay.lmS.sp, pl.lmX + lay.lmS.ox, pl.baseLm + lay.lmS.oy);
      cityFlags(g, env, pl, p, LLib, tm);
      g.restore();
    }
    pf(g, 'landmark');
    /* 8 mid skyline, fires behind and before it, bombs */
    g.save(); plx(g, cam, 0.56);
    cityFiresBack(g, env, pl, tq);
    if (lay.mid) put(g, lay.mid, XL - 80, lay.midTop);
    cityFires(g, env, pl, LLib, tq, tm, dur);
    g.restore();
    pf(g, 'midFires');
    /* 9 smoke in front */
    if (burn) { g.save(); plx(g, cam, 0.62); citySmoke(g, env, pl, 0); g.restore(); }
    pf(g, 'smokeFront');
    /* 10 foreground */
    cityForeground(g, env, pl, p, lay, cam, LLib, tm, tq);
    pf(g, 'fg');
    /* 11 weather and embers */
    g.save(); plx(g, cam, 1.3);
    if (burn >= 2) embers(g, 640, pl.baseMid + 40, 1400, 420, { t: tq, n: burn * 20, seed: pl.sd });
    if (pl.rainy) rain(g, { t: tm, n: lowQ(env) ? 140 : 260, ang: 12, len: 26, col: pl.night ? '#9fb8cc' : '#c9d3d8', a: 0.32, seed: pl.sd });
    if (pl.snowy) snow(g, { t: tm, n: lowQ(env) ? 120 : 220, size: 2.2, wind: 0.3, col: '#eef3f7', a: 0.85, seed: pl.sd });
    g.restore();
    pf(g, 'weather');
  };
  SC.city.mood = function (p) {
    p = p || {};
    if (inum(p.burn, 0, 0, 3) > 0) return 'fire';
    if (p.snow && str(p.skyMode, 'night') === 'day') return 'snow';
    return skyMood(p, 'night');
  };
  SC.city.landmark = function (g, name, x, baseY, h, look) {
    look = look || {};
    var L = { body: look.body || '#141c2c', lit: look.lit || '#2e4262', rim: look.rim || '#8fb8d8', rimW: num(look.rimW, 1.6),
              lx: num(look.lx, -0.5), ly: num(look.ly, -0.85), key: look.key || '#f3c77a', win: look.win || '#f3c77a', lights: look.lights || 0,
              glint: 0, sideA: num(look.sideA, 0.45), upC: look.upC || '#f3c77a', upA: num(look.upA, 0.1), topC: look.rim || '#8fb8d8', topA: 0.1 };
    g.save(); g.translate(x, baseY); paintLandmark(g, name, h, L, num(look.damage, 0), 0); g.restore();
  };
  SC.city.landmarks = LANDMARKS.slice();

  function citySkyAction(g, env, pl, LLib, tm, tq, dur) {
    var P = pl.P, i, n = pl.sl, beams = [], lead = null, sd = pl.sd;
    /* the lead bomber's path, high across the frame */
    if (pl.nPlanes) {
      var dir = hash(sd + 3) < 0.5 ? 1 : -1;
      lead = { x: 640 + dir * (-420 + (tm / dur) * 840 * 0.9), y: 150 + Math.sin(tm * 0.3) * 8, dir: dir };
    }
    if (n && pl.night) {
      var bx = [210, 700, 1080, 450, 900];
      for (i = 0; i < n + (n > 1 ? 1 : 0); i++) {
        var b = { x: bx[i], y: pl.baseFar + 4, ang: 0 };
        if (pl.lights === 2 && !pl.burn) b.ang = [-24, 22, -8, 10][i % 4] + Math.sin(tm * 0.2 + i) * 2;
        else if (lead && i < 2) b.ang = Math.atan2(lead.x - b.x, b.y - lead.y) * 180 / PI + Math.sin(tm * 0.9 + i * 2) * 2.2;
        else b.ang = [-28, 34, -14, 18, 30][i] + Math.sin(tm * (0.23 + i * 0.07) + i * 1.7) * 16;
        beams.push(b);
      }
      g.save();
      for (i = 0; i < beams.length; i++) searchlight(g, beams[i].x, beams[i].y, beams[i].ang, 820, { w: 46, col: pl.burn ? '#fff0dc' : '#dfe9f4', a: pl.burn ? 0.26 : 0.34 });
      g.restore();
    }
    /* planes */
    if (pl.nPlanes && lead) {
      var span = 64, k;
      for (k = 0; k < pl.nPlanes; k++) {
        var ox = k === 0 ? 0 : ((k % 2) ? -1 : 1) * Math.ceil(k / 2) * 70 * -lead.dir + (-lead.dir) * 40 * Math.ceil(k / 2);
        var oy = k === 0 ? 0 : Math.ceil(k / 2) * 26 * ((k % 2) ? 1 : 0.6);
        var s = k === 0 ? 1 : 0.8 - Math.min(0.3, k * 0.05);
        plane(g, lead.x + ox, lead.y + oy, span * s, { kind: pl.planeKind, view: 'plan', face: lead.dir, t: tq, light: LLib,
          lit: (k === 0 && beams.length) ? 1 : 0, exhaust: pl.night ? 0.6 : 0, marks: true });
      }
      if (beams.length) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, glowSprite(g, env, '#dfe9f4'), lead.x, lead.y, 80, 0.35);
        g.restore();
      }
    }
    /* flak bursts: around the lead plane or across the sky */
    if (pl.night && (n || pl.nPlanes) && !(pl.lights === 2 && !pl.burn)) {
      var fn = lowQ(env) ? 8 : 16;
      events(fn, dur, 1.3, sd + 9, tm, function (j, age, r) {
        var fx = lead ? lead.x + (h2(j, 1) - 0.5) * 420 : 100 + h2(j, 1) * 1080, fy = lead ? lead.y + (h2(j, 2) - 0.5) * 170 : 60 + h2(j, 2) * 220;
        flak(g, fx, fy, 14 + h2(j, 3) * 10, { age: age, seed: j + sd });
      });
    }
  }

  function citySmoke(g, env, pl, back) {
    var P = pl.P, i, s, tm = timeOf(env), any = false;
    for (i = 0; i < pl.smokes.length; i++) if ((pl.smokes[i].back ? 1 : 0) === back) any = true;
    if (!any) return;
    var dark = mix(P.near, '#1a1010', 0.4), lit = mix(P.key, P.glow, 0.5), top = mix(P.cloud, P.haze, 0.4);
    var SL = smokeLayerBegin(g, env, 'city' + back, lowQ(env) ? 0.22 : 0.28), q = SL.g;
    for (i = 0; i < pl.smokes.length; i++) {
      s = pl.smokes[i];
      if ((s.back ? 1 : 0) !== back) continue;
      smokeColumn(q, env, s.x, s.y, s.h, { w0: s.w0, w1: s.w1, wind: pl.wind * (s.back ? 0.7 : 1), time: tm, rate: 0.035, seed: s.s,
        n: lowQ(env) ? Math.ceil(s.n * 0.6) : s.n, dark: dark, lit: lit, top: top, a: back ? 0.92 : 0.62, litH: 0.5, litA: pl.burn >= 2 ? 1 : 0.8, topA: 0.3 });
    }
    smokeLayerEnd(g, SL);
  }

  /* flames rise from behind the mid rooftops: the buildings stand in
     silhouette against the fire (drawn before the mid plane) */
  function cityFiresBack(g, env, pl, tq) {
    var P = pl.P, i, f;
    if (!pl.burn) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    var gsp = glowSprite(g, env, P.glow);
    for (i = 0; i < pl.fires.length; i++) {
      f = pl.fires[i];
      glow(g, gsp, f.x, f.y - f.h * 0.9, f.w * 1.1, (0.22 + pl.burn * 0.05) * (0.8 + 0.2 * Math.sin(tq * 8 + i * 2.1)));
    }
    g.restore();
    for (i = 0; i < pl.fires.length; i++) {
      f = pl.fires[i];
      fire(g, f.x, f.y - 26, f.w * 0.9, f.h * 1.5, { t: tq, seed: f.s, i: 0.55 + pl.burn * 0.12, glow: false });
    }
  }
  function cityFires(g, env, pl, LLib, tq, tm, dur) {
    var P = pl.P, i, f;
    if (pl.burn) {
      g.save(); g.globalCompositeOperation = 'lighter';
      var gsp = glowSprite(g, env, P.key);
      for (i = 0; i < pl.fires.length; i += 3) {
        f = pl.fires[i];
        glow(g, gsp, f.x + 30, pl.baseMid - 4, f.w * 0.6, 0.3 * (0.8 + 0.2 * Math.sin(tq * 9 + i)));
      }
      g.restore();
      for (i = 0; i < pl.fires.length; i += 3) {
        f = pl.fires[i];
        fire(g, f.x + 30, pl.baseMid + 2, f.w * 0.4, f.h * 0.55, { t: tq, seed: f.s + 5, i: 0.5 + pl.burn * 0.1, glow: false });
      }
    }
    /* bombs: flashes among the buildings */
    if (pl.bombs) {
      events(pl.bombs, dur, 1.7, pl.sd + 23, tm, function (j, age) {
        var x = 80 + h2(j, 4) * 1120, y = pl.baseMid - 8 - h2(j, 6) * 24;
        if (pl.lm && Math.abs(x - pl.lmX) < 60) x += 120;
        if (age < 0.25) {
          g.save(); g.globalCompositeOperation = 'lighter';
          glow(g, glowSprite(g, env, '#ffe2a8'), x, y - 40, 260, (0.25 - age) * 3.2);
          g.restore();
        }
        explosion(g, x, y, 46 + h2(j, 8) * 20, { age: age, seed: j + pl.sd });
      });
    }
  }

  function cityFlags(g, env, pl, p, LLib, tm) {
    var nat = LM_NATION[pl.lm] || 'gen', a = LM_FLAG[pl.lm], list = flagList(p.flags, a ? a[2] : nat);
    if (!list.length || !a) return;
    var u = pl.lmH / 100;
    flag(g, pl.lmX + a[0] * u, pl.baseLm + a[1] * u, Math.max(26, pl.lmH * 0.09), list[0], { t: tm, wind: 0.7, face: pl.wind < 0 ? -1 : 1, pole: pl.lm === 'eiffel' || pl.lm === 'galata' || pl.lm === 'diet' ? 10 : 0, light: LLib, haze: 0.25 });
  }

  function cityForeground(g, env, pl, p, lay, cam, LLib, tm, tq) {
    var P = pl.P, i, burn = pl.burn;
    if (pl.fg === 'water') {
      g.save(); plx(g, cam, 0.9);
      var lights = [], k;
      for (k = 0; k < pl.fires.length; k++) lights.push({ x: pl.fires[k].x, col: P.key, a: 0.55, w: pl.fires[k].w * 0.5 });
      if (pl.lm === 'liberty') lights.push({ x: pl.lmX - 1.3 * pl.lmH / 100 * 3, col: '#ffd98a', a: 0.6, w: 10 });
      if (pl.moon && pl.night) lights.push({ x: pl.moonX, col: P.moon, a: 0.4, w: 26 });
      if (!pl.night) lights.push({ x: pl.sunX, col: P.glow, a: 0.35, w: 60 });
      for (k = 0; k < (pl.bursts || []).length; k++) lights.push({ x: pl.bursts[k].x, col: pl.bursts[k].col, a: 0.5 * pl.bursts[k].a, w: 40 });
      if (pl.lights) for (k = 0; k < 5 * pl.lights; k++) lights.push({ x: 60 + h2(pl.sd, k) * 1160, col: P.win, a: 0.35, w: 6 });
      waterBand(g, env, { y0: pl.shore - 3, y1: YB + 40, P: P, lights: lights,
        refl: lay.mid ? { sp: lay.mid, x: XL - 80, y: lay.midTop, base: pl.baseMid, a: 0.3 } : null,
        top: burn ? mix(P.wTop, P.glow, 0.25) : P.wTop, rip: burn ? P.key : (pl.night ? P.rim : P.glow), ripA: burn ? 0.22 : 0.16 });
      if (pl.lm === 'liberty' && lay.lmS) {
        g.save(); plx(g, cam, 0.5 / 0.9);
        put(g, lay.lmS.sp, pl.lmX + lay.lmS.ox, pl.baseLm + lay.lmS.oy);
        g.restore();
      }
      if (pl.lm === 'liberty' || pl.lm === 'galata' || pl.lm === 'hagia') {
        ship(g, 260, pl.shore + 40, 150, { kind: pl.lm === 'liberty' ? 'liberty' : 'small', face: 1, light: LLib, t: tq, wake: 0.2, lights: pl.lights ? 0.6 : 0 });
      }
      g.restore();
      /* embankment parapet with a lamp standard: a foreground occluder */
      g.save(); plx(g, cam, 1.35);
      var wy = YB - 40;
      libShape(g, function (c) { c.rect(XL - 40, wy, FW + 80, 120); }, { col: mix(P.near, P.mid2, 0.3), light: LLib, depth: 6, rim: 1.5 });
      g.fillStyle = rgba('#000000', 0.25); for (i = XL; i < XR; i += 46) g.fillRect(i, wy + 4, 1.5, 60);
      var lx = 150;
      libShape(g, function (c) { c.rect(lx - 3, wy - 150, 6, 150); c.rect(lx - 9, wy - 12, 18, 12); c.moveTo(lx - 12, wy - 150); c.lineTo(lx + 12, wy - 150); c.lineTo(lx + 6, wy - 172); c.lineTo(lx - 6, wy - 172); c.closePath(); c.rect(lx - 1, wy - 182, 2, 10); },
        { col: mix(P.near, P.mid2, 0.2), light: LLib, depth: 3, rim: 1.4 });
      if (pl.lights) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, glowSprite(g, env, P.win), lx, wy - 162, 70, 0.55); g.restore(); disc(g, lx, wy - 161, 5, rgba(lt(P.win, 0.4), 0.9)); }
      g.restore();
    } else if (pl.fg === 'roofs') {
      var rf = cityRoofs(g, env, pl);
      g.save(); plx(g, cam, 1.25);
      put(g, rf, XL - 120, YB - 300);
      /* a fire-watcher on the roof: the St Paul's Watch */
      var nat = LM_NATION[pl.lm] || 'uk', wx = pl.lmX > 640 ? 250 : 1010;
      fig(g, wx, 492, 104, { nation: burn || pl.sl ? 'civ' : 'civ', dress: 'coat', hat: nat === 'uk' ? 'brodie' : 'none', pose: voiced(env) ? 'speak' : 'stand',
        face: pl.lmX > wx ? 1 : -1, t: tq, talk: voiced(env), light: LLib, seed: pl.sd });
      g.restore();
    } else if (pl.fg === 'street') {
      cityStreet(g, env, pl, p, cam, LLib, tm, tq);
    } else {
      g.save(); plx(g, cam, 1.3);
      cityRubbleFg(g, env, pl, LLib);
      g.restore();
    }
  }

  function cityStreet(g, env, pl, p, cam, LLib, tm, tq) {
    var P = pl.P, nat = LM_NATION[pl.lm] || 'uk', flags = flagList(p.flags, nat === 'de' ? 'su' : nat), i;
    /* the square: paving in perspective, light pools */
    g.save(); plx(g, cam, 0.95);
    g.fillStyle = vgrad(g, pl.baseMid, YB + 60, [0, mix(P.mid2, P.haze, 0.3), 0.3, mix(P.near, P.mid2, 0.5), 1, P.near]);
    g.fillRect(XL, pl.baseMid, FW, YB + 60 - pl.baseMid);
    g.strokeStyle = rgba(P.lit, 0.08); g.lineWidth = 1; g.beginPath();
    for (i = 0; i < 9; i++) { var yy = pl.baseMid + Math.pow(i / 9, 1.8) * 170; g.moveTo(XL, yy); g.lineTo(XR, yy); }
    g.stroke();
    if (pl.lights || pl.fireworks) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, glowSprite(g, env, P.win), 640, pl.baseMid + 30, 520, 0.16); g.restore(); }
    /* the orator's platform, right third */
    var ox = pl.lmX > 640 ? 330 : 960, oy = pl.baseMid - 6;
    libShape(g, function (c) { c.rect(ox - 84, oy - 70, 168, 90); c.rect(ox - 92, oy - 78, 184, 9); }, { col: mix(P.mid2, '#3a2a22', 0.3), light: LLib, depth: 6, rim: 1.6 });
    if (flags.length && LB('banner')) { for (i = 0; i < 3; i++) { try { window.CINEMA_LIB.banner(g, ox - 76 + i * 52, oy - 68, 44, 58, flags[i % flags.length], { t: tm, light: LLib }); } catch (e) { LAST_ERR = e; } } }
    var who = voiced(env) ? leaderFor(env.speaker || '') : null;
    var oh = 150;
    if (who) leaderFig(g, ox, oy - 78, oh, who, { pose: 'speak', talk: voiced(env), t: tq, face: ox > 640 ? -1 : 1, light: LLib });
    else fig(g, ox, oy - 78, oh, { nation: 'civ', dress: 'suit', hat: 'homburg', pose: voiced(env) ? 'speak' : 'stand', talk: voiced(env), t: tq, face: ox > 640 ? -1 : 1, light: LLib, seed: pl.sd + 1 });
    g.restore();
    /* the crowd: rows receding, cheering, hand flags */
    g.save(); plx(g, cam, 1.22);
    var celebrate = pl.fireworks || pl.lights === 2 || flags.length;
    /* explicit poses: both arms up, or standing; flag-holders wave their flags
       (a bare one-arm wave is avoided: side-on it can read as a salute) */
    var base = [{ nation: 'civ', dress: 'coat' }, { nation: 'civ', dress: 'woman' }, { nation: 'civ', dress: 'suit' }, { nation: 'civ', dress: 'worker' }];
    if (nat === 'fr') base.push({ nation: 'us', dress: 'field' }, { nation: 'fr', dress: 'field' });
    else if (nat === 'uk') base.push({ nation: 'uk', dress: 'field' }, { nation: 'uk', dress: 'sailor' });
    else if (nat === 'su') base.push({ nation: 'su', dress: 'field' });
    else if (nat === 'us') base.push({ nation: 'us', dress: 'sailor' }, { nation: 'us', dress: 'field' });
    else base.push({ nation: nat === 'de' ? 'civ' : nat, dress: nat === 'de' ? 'coat' : 'field' });
    /* no raised arms at all (side-on they can read as a salute): the
       celebration is carried by hand flags held up on their sticks */
    var fl2 = flags.length ? flags : [nat === 'de' ? 'su' : (nat || 'gen')];
    var mixes = [], mi, poses = celebrate ? ['stand', 'flag', 'stand', 'flag'] : ['stand', 'stand', 'stand', 'stand'];
    for (mi = 0; mi < base.length * 4; mi++) {
      var q = copyObj(base[mi % base.length]), ps = poses[Math.floor(mi / base.length)];
      if (ps === 'flag') { q.pose = 'hold'; q.flag = fl2[mi % fl2.length]; } else q.pose = ps;
      mixes.push(q);
    }
    crowd(g, XL + 20, XR - 20, YB - 6, pl.crowd === 2 ? 190 : 170, { rows: pl.crowd === 2 ? 5 : 3, depth: 0.42, mix: mixes, pose: 'stand',
      t: tq, face: 0, light: LLib, seed: pl.sd, flags: [], hats: true, n: pl.crowd === 2 ? 64 : 34 });
    g.restore();
  }

  function cityRubbleFg(g, env, pl, LLib) {
    var P = pl.P, R = rng(pl.sd + 61), k, x;
    for (k = 0; k < 3; k++) {
      x = XL + 60 + k * 560 + R() * 120;
      libShape(g, function (c) {
        c.moveTo(x - 20, YB); c.lineTo(x - 16, YB - 150 - R() * 60); c.lineTo(x + 10, YB - 170 - R() * 40); c.lineTo(x + 30, YB - 120); c.lineTo(x + 70, YB - 130); c.lineTo(x + 90, YB);
        c.closePath();
      }, { col: mix(P.near, P.mid2, 0.3), light: LLib, depth: 6, rim: 2 });
    }
    rubbleL(g, 640, YB + 10, FW + 200, 110, { seed: pl.sd, light: LLib });
  }

  /* ------------------------------------------------------------------
     10. AERO — a small 3-D aircraft painter for hero shots (local
         addition: the library's side views are too flat at hero size).
         Model space: x forward (nose), y up, z starboard; span = 1.
         Parts are projected at any yaw / pitch / roll, flat-shaded in
         two tones from the key light, sorted far → near, and finished
         with an inner rim on the silhouette. German types carry no
         insignia (§3).
     ------------------------------------------------------------------ */
  var AERO = {
    b17: { fus: [[0.36, 0.012, 0.012, 0], [0.32, 0.028, 0.026, 0], [0.25, 0.036, 0.034, 0.002], [0.12, 0.04, 0.036, 0.003], [-0.04, 0.04, 0.036, 0.003], [-0.16, 0.035, 0.03, 0.005], [-0.26, 0.024, 0.02, 0.009], [-0.34, 0.012, 0.011, 0.012], [-0.37, 0.005, 0.005, 0.014]],
      wing: { x: 0.13, c0: 0.25, c1: 0.1, xt: 0.06, b: 0.5, dih: 4.5, y: -0.012 }, ht: { x: -0.25, c0: 0.12, c1: 0.06, b: 0.21, y: 0.012, xt: -0.3 },
      vt: [{ x: -0.13, c0: 0.24, c1: 0.08, h: 0.2, xt: -0.3, z: 0 }], eng: [[0.14, 0.2, 0.15, 0.018, 0.055], [0.27, 0.17, 0.14, 0.016, 0.052]],
      can: [0.24, 0.07, 0.016], nose: 'glass', col: '#5c5d40', und: '#7d7f70', marks: 'us', turret: [[0.1, 1], [-0.02, -1]] },
    b29: { fus: [[0.35, 0.008, 0.008, 0], [0.335, 0.024, 0.024, 0], [0.29, 0.034, 0.034, 0], [-0.18, 0.034, 0.034, 0], [-0.29, 0.024, 0.022, 0.006], [-0.36, 0.009, 0.009, 0.01]],
      wing: { x: 0.08, c0: 0.18, c1: 0.07, xt: 0.02, b: 0.5, dih: 4.5, y: -0.008 }, ht: { x: -0.26, c0: 0.1, c1: 0.05, b: 0.16, y: 0.008, xt: -0.3 },
      vt: [{ x: -0.16, c0: 0.2, c1: 0.07, h: 0.19, xt: -0.3, z: 0 }], eng: [[0.14, 0.16, 0.15, 0.016, 0.046], [0.27, 0.13, 0.14, 0.015, 0.044]],
      can: null, nose: 'glass', col: '#a9aeb0', und: '#9aa0a2', marks: 'us' },
    lancaster: { fus: [[0.34, 0.012, 0.012, -0.002], [0.3, 0.026, 0.022, 0], [0.22, 0.036, 0.026, 0], [0.08, 0.04, 0.028, 0], [-0.08, 0.036, 0.026, 0.002], [-0.22, 0.026, 0.02, 0.006], [-0.32, 0.016, 0.014, 0.01], [-0.35, 0.009, 0.009, 0.011]],
      wing: { x: 0.12, c0: 0.24, c1: 0.09, xt: 0.07, b: 0.5, dih: 3, y: 0 }, ht: { x: -0.25, c0: 0.1, c1: 0.08, b: 0.17, y: 0.02, xt: -0.26 },
      vt: [{ x: -0.26, c0: 0.085, c1: 0.07, h: 0.085, xt: -0.28, z: 0.17, dn: 0.03, oval: 1 }, { x: -0.26, c0: 0.085, c1: 0.07, h: 0.085, xt: -0.28, z: -0.17, dn: 0.03, oval: 1 }],
      eng: [[0.12, 0.2, 0.17, 0.018, 0.05], [0.25, 0.18, 0.16, 0.017, 0.05]], can: [0.22, 0.07, 0.02], nose: 'glass', col: '#36382c', und: '#16181a', marks: 'uk', turret: [[0.06, 1]] },
    he111: { fus: [[0.37, 0.018, 0.018, 0], [0.33, 0.034, 0.03, 0], [0.25, 0.042, 0.035, 0], [0.1, 0.044, 0.036, 0], [-0.08, 0.036, 0.03, 0.004], [-0.24, 0.024, 0.02, 0.01], [-0.34, 0.012, 0.01, 0.014], [-0.37, 0.006, 0.006, 0.015]],
      wing: { x: 0.12, c0: 0.22, c1: 0.08, xt: 0.04, b: 0.5, dih: 5, y: -0.015, round: 1 }, ht: { x: -0.28, c0: 0.1, c1: 0.05, b: 0.16, y: 0.008, xt: -0.32 },
      vt: [{ x: -0.25, c0: 0.13, c1: 0.06, h: 0.12, xt: -0.32, z: 0 }], eng: [[0.17, 0.24, 0.2, 0.024, 0.07]], can: null, nose: 'glass', col: '#4a5040', und: '#7d95a3', marks: 'none' },
    c47: { fus: [[0.34, 0.012, 0.012, 0.004], [0.31, 0.03, 0.026, 0.004], [0.24, 0.042, 0.032, 0.004], [0.05, 0.044, 0.034, 0.004], [-0.12, 0.04, 0.03, 0.006], [-0.26, 0.026, 0.02, 0.012], [-0.33, 0.012, 0.01, 0.018], [-0.35, 0.006, 0.006, 0.02]],
      wing: { x: 0.1, c0: 0.2, c1: 0.07, xt: 0.02, b: 0.5, dih: 5, y: -0.03 }, ht: { x: -0.27, c0: 0.1, c1: 0.05, b: 0.17, y: 0.012, xt: -0.31 },
      vt: [{ x: -0.19, c0: 0.16, c1: 0.06, h: 0.13, xt: -0.3, z: 0 }], eng: [[0.14, 0.2, 0.16, 0.026, 0.058]], can: [0.3, 0.04, 0.012], col: '#5c5d40', und: '#7a7c6c', marks: 'us', windows: 1 },
    ju52: { fus: [[0.33, 0.03, 0.03, 0], [0.3, 0.034, 0.032, 0.002], [0.22, 0.045, 0.034, 0.004], [0.0, 0.045, 0.034, 0.006], [-0.15, 0.035, 0.028, 0.01], [-0.28, 0.02, 0.016, 0.016], [-0.33, 0.008, 0.008, 0.018]],
      wing: { x: 0.12, c0: 0.22, c1: 0.08, xt: 0.06, b: 0.5, dih: 4, y: -0.035 }, ht: { x: -0.25, c0: 0.1, c1: 0.06, b: 0.14, y: 0.016, xt: -0.28 },
      vt: [{ x: -0.21, c0: 0.12, c1: 0.07, h: 0.11, xt: -0.28, z: 0 }], eng: [[0.14, 0.2, 0.1, 0.026, 0.055], [0, 0.33, 0.02, 0.03, 0.06]], can: [0.27, 0.05, 0.012], col: '#4f4e3e', und: '#6e7a82', marks: 'none', corr: 1, gear: 1, windows: 1 },
    spitfire: { fus: [[0.44, 0.008, 0.008, 0], [0.42, 0.022, 0.022, 0], [0.36, 0.036, 0.03, 0], [0.2, 0.042, 0.032, 0.004], [0.05, 0.044, 0.032, 0.004], [-0.1, 0.036, 0.026, 0.004], [-0.25, 0.024, 0.016, 0.006], [-0.36, 0.012, 0.008, 0.01], [-0.38, 0.006, 0.004, 0.012]],
      wing: { x: 0.2, c0: 0.23, c1: 0.0, xt: 0.14, b: 0.5, dih: 6, y: -0.02, ell: 1 }, ht: { x: -0.29, c0: 0.1, c1: 0.03, b: 0.17, y: 0.008, xt: -0.33, ell: 1 },
      vt: [{ x: -0.27, c0: 0.12, c1: 0.05, h: 0.12, xt: -0.33, z: 0, oval: 1 }], eng: [], prop: [0.44, 0.15], can: [0.1, 0.1, 0.022], col: '#4b5a3a', und: '#b9baa4', marks: 'uk', fighter: 1 },
    hurricane: { fus: [[0.43, 0.01, 0.01, 0], [0.41, 0.024, 0.024, 0], [0.33, 0.04, 0.034, 0], [0.15, 0.05, 0.034, 0.008], [0.0, 0.05, 0.032, 0.01], [-0.15, 0.04, 0.026, 0.01], [-0.3, 0.024, 0.014, 0.012], [-0.38, 0.01, 0.006, 0.014]],
      wing: { x: 0.22, c0: 0.22, c1: 0.12, xt: 0.17, b: 0.5, dih: 3.5, y: -0.03, round: 1 }, ht: { x: -0.3, c0: 0.1, c1: 0.05, b: 0.17, y: 0.01, xt: -0.33 },
      vt: [{ x: -0.28, c0: 0.13, c1: 0.07, h: 0.13, xt: -0.35, z: 0 }], eng: [], prop: [0.43, 0.15], can: [0.08, 0.1, 0.024], col: '#4b5a3a', und: '#b9baa4', marks: 'uk', fighter: 1 },
    bf109: { fus: [[0.47, 0.008, 0.008, 0], [0.45, 0.024, 0.024, 0], [0.38, 0.042, 0.03, 0], [0.2, 0.048, 0.028, 0.002], [0.05, 0.046, 0.026, 0.004], [-0.15, 0.036, 0.02, 0.006], [-0.32, 0.022, 0.012, 0.008], [-0.44, 0.01, 0.006, 0.01]],
      wing: { x: 0.18, c0: 0.2, c1: 0.11, xt: 0.14, b: 0.5, dih: 6, y: -0.035 }, ht: { x: -0.36, c0: 0.09, c1: 0.06, b: 0.16, y: 0.02, xt: -0.38 },
      vt: [{ x: -0.34, c0: 0.1, c1: 0.06, h: 0.13, xt: -0.4, z: 0 }], eng: [], prop: [0.47, 0.15], can: [0.12, 0.12, 0.028], col: '#59624f', und: '#8ea6b4', marks: 'none', fighter: 1 },
    ju87: { fus: [[0.42, 0.012, 0.012, 0], [0.4, 0.03, 0.03, 0], [0.3, 0.046, 0.034, 0], [0.12, 0.05, 0.034, 0.006], [-0.05, 0.046, 0.03, 0.01], [-0.2, 0.034, 0.022, 0.012], [-0.34, 0.018, 0.012, 0.014], [-0.4, 0.008, 0.006, 0.016]],
      wing: { x: 0.16, c0: 0.2, c1: 0.1, xt: 0.12, b: 0.5, dih: 8, y: -0.03, gull: [0.16, -14] }, ht: { x: -0.33, c0: 0.1, c1: 0.06, b: 0.16, y: 0.016, xt: -0.36 },
      vt: [{ x: -0.3, c0: 0.12, c1: 0.07, h: 0.12, xt: -0.37, z: 0 }], eng: [], prop: [0.42, 0.16], can: [0.14, 0.2, 0.03], col: '#4f5a44', und: '#8ea6b4', marks: 'none', spats: 1 },
    zero: { fus: [[0.39, 0.036, 0.036, 0], [0.35, 0.044, 0.044, 0], [0.25, 0.046, 0.04, 0.002], [0.1, 0.044, 0.034, 0.006], [-0.1, 0.036, 0.026, 0.008], [-0.28, 0.02, 0.014, 0.01], [-0.36, 0.008, 0.006, 0.012]],
      wing: { x: 0.2, c0: 0.22, c1: 0.1, xt: 0.14, b: 0.5, dih: 6, y: -0.03, round: 1 }, ht: { x: -0.27, c0: 0.09, c1: 0.05, b: 0.15, y: 0.01, xt: -0.3 },
      vt: [{ x: -0.25, c0: 0.1, c1: 0.06, h: 0.11, xt: -0.32, z: 0, oval: 1 }], eng: [], prop: [0.4, 0.14], can: [0.12, 0.16, 0.026], col: '#b3b39c', und: '#a9a996', marks: 'jp', fighter: 1 },
    p51: { fus: [[0.46, 0.01, 0.01, 0], [0.44, 0.024, 0.024, 0], [0.35, 0.04, 0.03, 0], [0.15, 0.046, 0.032, 0.002], [0.0, 0.05, 0.03, -0.004], [-0.15, 0.04, 0.024, 0], [-0.32, 0.02, 0.012, 0.008], [-0.41, 0.008, 0.006, 0.01]],
      wing: { x: 0.2, c0: 0.22, c1: 0.1, xt: 0.15, b: 0.5, dih: 5, y: -0.03 }, ht: { x: -0.33, c0: 0.09, c1: 0.05, b: 0.16, y: 0.01, xt: -0.36 },
      vt: [{ x: -0.3, c0: 0.12, c1: 0.06, h: 0.12, xt: -0.37, z: 0 }], eng: [], prop: [0.46, 0.15], can: [0.1, 0.1, 0.026], col: '#a9aeb0', und: '#9aa0a2', marks: 'us', fighter: 1 },
    swordfish: { fus: [[0.38, 0.04, 0.04, 0], [0.33, 0.046, 0.04, 0], [0.2, 0.046, 0.036, 0.004], [0.0, 0.044, 0.032, 0.006], [-0.2, 0.032, 0.022, 0.01], [-0.35, 0.014, 0.01, 0.014], [-0.4, 0.006, 0.004, 0.016]],
      wing: { x: 0.2, c0: 0.13, c1: 0.13, xt: 0.2, b: 0.5, dih: 2, y: 0.1, bi: -0.045 }, ht: { x: -0.33, c0: 0.08, c1: 0.06, b: 0.14, y: 0.01, xt: -0.35 },
      vt: [{ x: -0.3, c0: 0.1, c1: 0.06, h: 0.12, xt: -0.36, z: 0 }], eng: [], prop: [0.39, 0.15], can: null, col: '#6d735f', und: '#9aa29a', marks: 'uk', gear: 1, torpedo: 1 },
    glider: { fus: [[0.36, 0.02, 0.02, -0.005], [0.32, 0.045, 0.04, 0], [0.2, 0.052, 0.042, 0], [-0.1, 0.05, 0.04, 0], [-0.28, 0.03, 0.022, 0.01], [-0.38, 0.012, 0.01, 0.02]],
      wing: { x: 0.12, c0: 0.16, c1: 0.07, xt: 0.06, b: 0.5, dih: 3, y: 0.045 }, ht: { x: -0.33, c0: 0.09, c1: 0.05, b: 0.14, y: 0.03, xt: -0.36 },
      vt: [{ x: -0.3, c0: 0.1, c1: 0.06, h: 0.11, xt: -0.37, z: 0 }], eng: [], can: [0.31, 0.05, 0.014], nose: 'glass', col: '#4e5038', und: '#1c1e1e', marks: 'uk', stripes: 1 }
  };
  AERO.bomber = AERO.he111; AERO.stuka = AERO.ju87; AERO.fighter = AERO.spitfire; AERO.biplane = AERO.swordfish; AERO.horsa = AERO.glider; AERO.waco = AERO.glider;

  function aeroM(yaw, pitch, roll) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    return [cy * cp, -cy * sp * cr + sy * sr, cy * sp * sr + sy * cr,
            sp, cp * cr, -cp * sr,
            -sy * cp, sy * sp * cr + cy * sr, -sy * sp * sr + cy * cr];
  }
  function mv(M, x, y, z) { return [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z]; }
  /* wing outline points (one side, sign s = ±1) in model space */
  function wingPts(W, s, n) {
    var pts = [], i, z, c, xl, k = n || 8, y, g1, zb, dy;
    for (i = 0; i <= k; i++) {
      var u = i / k;
      z = u * W.b;
      if (W.ell) { c = W.c0 * Math.sqrt(Math.max(0.02, 1 - u * u)); xl = W.x - (W.c0 - c) * 0.3; }
      else { c = lerp(W.c0, W.c1, u); xl = lerp(W.x, W.xt, u); if ((W.round) && u > 0.85) { var q = (u - 0.85) / 0.15; c *= Math.sqrt(1 - q * q * 0.7); xl -= (1 - Math.sqrt(1 - q * q * 0.7)) * 0.02; } }
      if (W.gull) { zb = W.gull[0]; g1 = Math.tan(W.gull[1] * PI / 180); dy = z < zb ? z * g1 : zb * g1 + (z - zb) * Math.tan(W.dih * PI / 180); }
      else dy = z * Math.tan(W.dih * PI / 180);
      y = W.y + dy;
      pts.push([xl, y, s * z, c]);
    }
    return pts;
  }
  /* build the part list of an aircraft in model space */
  function aeroParts(A) {
    var parts = [], i, s, e, k;
    parts.push({ t: 'tube', st: A.fus, zc: 0, yc: 0, col: A.col, und: A.und, main: 1 });
    var wings = [A.wing];
    if (A.wing.bi !== undefined) { var w2 = copyObj(A.wing); w2.y = A.wing.bi; w2.b = A.wing.b * 0.94; w2.dih = 0; wings.push(w2); }
    for (k = 0; k < wings.length; k++) for (s = -1; s <= 1; s += 2) parts.push({ t: 'wing', pts: wingPts(wings[k], s, 8), col: A.col, und: A.und, s: s });
    for (s = -1; s <= 1; s += 2) parts.push({ t: 'wing', pts: wingPts({ x: A.ht.x, c0: A.ht.c0, c1: A.ht.c1, xt: A.ht.xt, b: A.ht.b, dih: 0, y: A.ht.y, ell: A.ht.ell }, s, 4), col: A.col, und: A.und, s: s });
    for (i = 0; i < A.vt.length; i++) parts.push({ t: 'fin', v: A.vt[i], col: A.col });
    for (i = 0; i < A.eng.length; i++) {
      e = A.eng[i];
      for (s = -1; s <= 1; s += 2) {
        if (e[0] === 0 && s > 0) continue;
        var zz = s * e[0], W = A.wing, u = e[0] / W.b, xl = W.ell ? W.x : lerp(W.x, W.xt, u), dy = e[0] * Math.tan(W.dih * PI / 180);
        var yy = e[0] === 0 ? 0 : W.y + dy - e[3] * 0.25, xf = e[0] === 0 ? e[1] : xl + e[1] - W.x + 0.04;
        parts.push({ t: 'tube', st: [[xf, e[3] * 0.7, e[3] * 0.7, 0], [xf - 0.02, e[3], e[3], 0], [xf - e[2] * 0.6, e[3], e[3], 0], [xf - e[2], e[3] * 0.5, e[3] * 0.6, 0.004]], zc: zz, yc: yy, col: A.col, und: A.und, prop: [xf + 0.005, e[4]] });
      }
    }
    if (A.can) parts.push({ t: 'tube', st: [[A.can[0] + A.can[1] / 2, 0.004, 0.006, 0], [A.can[0] + A.can[1] * 0.2, A.can[2], A.can[2] * 0.8, 0], [A.can[0] - A.can[1] / 2, A.can[2] * 0.6, A.can[2] * 0.6, 0], [A.can[0] - A.can[1] * 0.8, 0.002, 0.004, 0]], zc: 0, yc: aeroTopAt(A, A.can[0]), col: '#2a3440', glass: 1 });
    if (A.spats) for (s = -1; s <= 1; s += 2) parts.push({ t: 'tube', st: [[0.2, 0.006, 0.006, 0], [0.17, 0.02, 0.012, 0], [0.12, 0.018, 0.012, 0], [0.08, 0.004, 0.004, 0]], zc: s * 0.15, yc: A.wing.y + 0.15 * Math.tan(A.wing.gull[1] * PI / 180) - 0.07, col: A.col, und: A.und, leg: 1 });
    if (A.torpedo) parts.push({ t: 'tube', st: [[0.22, 0.004, 0.004, 0], [0.2, 0.01, 0.01, 0], [-0.12, 0.01, 0.01, 0], [-0.16, 0.004, 0.004, 0]], zc: 0, yc: -0.07, col: '#3a3c38', und: '#2a2c28' });
    if (A.prop) parts.push({ t: 'prop', x: A.prop[0], r: A.prop[1], yc: 0, zc: 0 });
    return parts;
  }
  function aeroTopAt(A, x) {
    var st = A.fus, i;
    for (i = 0; i < st.length - 1; i++) if (x <= st[i][0] && x >= st[i + 1][0]) { var f = (st[i][0] - x) / (st[i][0] - st[i + 1][0]); return lerp(st[i][3] + st[i][1], st[i + 1][3] + st[i + 1][1], f) - 0.004; }
    return 0.04;
  }
  /* paint one aircraft centred at (0,0) into g; span px; pose; light */
  function aeroPaint(g, A, span, yaw, pitch, roll, L, t, o) {
    var M = aeroM(yaw, pitch, roll), parts = aeroParts(A), i, P, lw, li;
    var lx = num(L.lx, -0.5), ly = num(L.ly, -0.8), ll = Math.sqrt(lx * lx + ly * ly + 0.3);
    lw = [lx / ll, -ly / ll, 0.55 / ll];
    var persp = num(o && o.persp, 0.35);
    function prj(v) { var k = 1 / (1 - v[2] * persp); return [v[0] * span * k, -v[1] * span * k, v[2]]; }
    function tone(n, base, und) {
      var d = n[0] * lw[0] + n[1] * lw[1] + n[2] * lw[2];
      var c0 = (und && n[1] < -0.15) ? und : base;
      var sh = mix(mix(L.dark || '#0a0d14', c0, 0.56), L.amb || '#1b2a44', 0.2), lt2 = mix(c0, L.key || '#f3c77a', 0.3);
      return mix(sh, lt2, sstep(-0.05, 0.4, d));
    }
    /* depth of each part */
    for (i = 0; i < parts.length; i++) {
      P = parts[i];
      var cx = 0, cy2 = P.yc || 0, cz = P.zc || 0;
      if (P.t === 'tube') cx = (P.st[0][0] + P.st[P.st.length - 1][0]) / 2;
      else if (P.t === 'wing') { cx = P.pts[4][0]; cy2 = P.pts[4][1]; cz = P.pts[P.pts.length > 5 ? 5 : P.pts.length - 1][2] * 0.7; }
      else if (P.t === 'fin') { cx = P.v.x - 0.05; cy2 = 0.06; cz = P.v.z; }
      else if (P.t === 'prop') { cx = P.x; }
      P.d = mv(M, cx, cy2, cz)[2] + (P.main ? 0.0001 : 0);
    }
    parts.sort(function (a, b) { return a.d - b.d; });
    for (i = 0; i < parts.length; i++) {
      P = parts[i];
      if (P.t === 'tube') aeroTube(g, P, M, prj, tone, L, A);
      else if (P.t === 'wing') aeroWing(g, P, M, prj, tone, L, A, span);
      else if (P.t === 'fin') aeroFin(g, P.v, M, prj, tone, A, span);
      else if (P.t === 'prop') aeroProp(g, P.x, P.r, 0, 0, M, prj, t, L);
    }
    if (A.gear) {
      g.strokeStyle = mix(L.dark || '#0a0d14', A.col, 0.3); g.lineWidth = Math.max(1, span * 0.006);
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        var a1 = prj(mv(M, 0.2, A.wing.bi !== undefined ? A.wing.bi : A.wing.y, s2 * 0.1)), a2 = prj(mv(M, 0.2, -0.09, s2 * 0.12));
        g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]); g.stroke();
        disc(g, a2[0], a2[1], span * 0.014, mix(L.dark || '#0a0d14', '#222', 0.3));
      }
    }
    if (A.spats) {
      /* the fixed undercarriage legs: spat to wing */
      var wy = A.wing.y + 0.15 * Math.tan(A.wing.gull[1] * PI / 180);
      g.strokeStyle = mix(L.dark || '#0a0d14', A.und || A.col, 0.45); g.lineWidth = Math.max(1, span * 0.011); g.lineCap = 'round';
      for (var s3 = -1; s3 <= 1; s3 += 2) {
        var l1 = prj(mv(M, 0.155, wy - 0.052, s3 * 0.15)), l2 = prj(mv(M, 0.175, wy - 0.004, s3 * 0.15));
        g.beginPath(); g.moveTo(l1[0], l1[1]); g.lineTo(l2[0], l2[1]); g.stroke();
      }
      g.lineCap = 'butt';
    }
    if (A.wing.bi !== undefined) {
      g.strokeStyle = mix(L.dark || '#0a0d14', A.col, 0.4); g.lineWidth = Math.max(0.8, span * 0.004);
      g.beginPath();
      for (var zs = -1; zs <= 1; zs += 2) for (var q = 0.2; q < 0.5; q += 0.18) {
        var b1 = prj(mv(M, 0.14, A.wing.bi, zs * q)), b2 = prj(mv(M, 0.14, A.wing.y + q * Math.tan(A.wing.dih * PI / 180), zs * q));
        g.moveTo(b1[0], b1[1]); g.lineTo(b2[0], b2[1]);
      }
      g.stroke();
    }
    if (o && o.noProps) return;
    for (i = 0; i < parts.length; i++) if (parts[i].prop) aeroProp(g, parts[i].prop[0], parts[i].prop[1], parts[i].yc, parts[i].zc, M, prj, t + i * 0.13, L);
  }
  /* just the propeller discs (drawn live over a cached airframe) */
  function aeroProps(g, A, span, yaw, pitch, roll, L, t, o) {
    var M = aeroM(yaw, pitch, roll), persp = num(o && o.persp, 0.35), i, e, s;
    function prj(v) { var k = 1 / (1 - v[2] * persp); return [v[0] * span * k, -v[1] * span * k, v[2]]; }
    if (A.prop) aeroProp(g, A.prop[0], A.prop[1], 0, 0, M, prj, t, L);
    for (i = 0; i < A.eng.length; i++) {
      e = A.eng[i];
      for (s = -1; s <= 1; s += 2) {
        if (e[0] === 0 && s > 0) continue;
        var W = A.wing, u = e[0] / W.b, xl = W.ell ? W.x : lerp(W.x, W.xt, u), dy = e[0] * Math.tan(W.dih * PI / 180);
        var yy = e[0] === 0 ? 0 : W.y + dy - e[3] * 0.25, xf = e[0] === 0 ? e[1] : xl + e[1] - W.x + 0.04;
        aeroProp(g, xf + 0.005, e[4], yy, s * e[0], M, prj, t + i * 0.13 + s * 0.07, L);
      }
    }
  }
  /* the silhouette only (for a cheap outer rim on dynamic poses) */
  function aeroSil(g, A, span, yaw, pitch, roll, col, o) {
    var M = aeroM(yaw, pitch, roll), parts = aeroParts(A), i, k, q, P, persp = num(o && o.persp, 0.35);
    function prj(v) { var kk = 1 / (1 - v[2] * persp); return [v[0] * span * kk, -v[1] * span * kk, v[2]]; }
    g.fillStyle = col; g.beginPath();
    for (i = 0; i < parts.length; i++) {
      P = parts[i];
      if (P.t === 'tube') {
        var st = P.st, N = 8, rings = [];
        for (q = 0; q < st.length; q++) { var ring = []; for (k = 0; k < N; k++) { var a = k / N * TAU; ring.push(prj(mv(M, st[q][0], (P.yc || 0) + st[q][3] + st[q][1] * Math.cos(a), (P.zc || 0) + st[q][2] * Math.sin(a)))); } rings.push(ring); }
        for (q = 0; q < rings.length - 1; q++) for (k = 0; k < N; k++) { var p0 = rings[q][k], p1 = rings[q][(k + 1) % N], p2 = rings[q + 1][(k + 1) % N], p3 = rings[q + 1][k]; g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.lineTo(p3[0], p3[1]); g.closePath(); }
      } else if (P.t === 'wing') {
        var pts = P.pts, top = [], bot = [];
        for (k = 0; k < pts.length; k++) { top.push(prj(mv(M, pts[k][0], pts[k][1], pts[k][2]))); bot.push(prj(mv(M, pts[k][0] - pts[k][3], pts[k][1], pts[k][2]))); }
        g.moveTo(top[0][0], top[0][1]); for (k = 1; k < top.length; k++) g.lineTo(top[k][0], top[k][1]); for (k = bot.length - 1; k >= 0; k--) g.lineTo(bot[k][0], bot[k][1]); g.closePath();
      }
    }
    g.fill('nonzero');
  }
  function aeroTube(g, P, M, prj, tone, L, A) {
    var st = P.st, N = P.main ? 12 : 8, i, k, rings = [], nrm = [], a, v, q;
    for (i = 0; i < st.length; i++) {
      var ring = [], nr = [];
      for (k = 0; k < N; k++) {
        a = k / N * TAU;
        v = mv(M, st[i][0], (P.yc || 0) + st[i][3] + st[i][1] * Math.cos(a), (P.zc || 0) + st[i][2] * Math.sin(a));
        ring.push(prj(v));
        nr.push(mv(M, 0, Math.cos(a) / Math.max(0.001, st[i][1]), Math.sin(a) / Math.max(0.001, st[i][2])));
      }
      rings.push(ring); nrm.push(nr);
    }
    var buckets = {}, order = [], base = P.glass ? '#26303c' : P.col;
    for (i = 0; i < rings.length - 1; i++) {
      for (k = 0; k < N; k++) {
        var k2 = (k + 1) % N, n0 = nrm[i][k], n1 = nrm[i][k2];
        var n = [n0[0] + n1[0], n0[1] + n1[1], n0[2] + n1[2]], nl = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
        n = [n[0] / nl, n[1] / nl, n[2] / nl];
        if (n[2] < -0.05) continue;
        var c = P.glass ? mix('#1c2430', '#9fb8cc', sstep(0.4, 0.9, n[0] * 0.3 + n[1] * 0.5 + n[2] * 0.4)) : tone(n, base, P.und);
        if (!buckets[c]) { buckets[c] = []; order.push(c); }
        buckets[c].push(rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]);
      }
    }
    /* silhouette fill first (no seams), then tone buckets */
    g.beginPath();
    for (i = 0; i < rings.length - 1; i++) for (k = 0; k < N; k++) {
      var p0 = rings[i][k], p1 = rings[i][(k + 1) % N], p2 = rings[i + 1][(k + 1) % N], p3 = rings[i + 1][k];
      g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.lineTo(p3[0], p3[1]); g.closePath();
    }
    g.fillStyle = P.glass ? '#1c2430' : tone([0, 0, 1], base, null); g.fill();
    for (q = 0; q < order.length; q++) {
      var B = buckets[order[q]];
      g.beginPath();
      for (i = 0; i < B.length; i += 4) { g.moveTo(B[i][0], B[i][1]); g.lineTo(B[i + 1][0], B[i + 1][1]); g.lineTo(B[i + 2][0], B[i + 2][1]); g.lineTo(B[i + 3][0], B[i + 3][1]); g.closePath(); }
      g.fillStyle = order[q]; g.fill();
    }
    if (P.main && A) aeroFusDetail(g, P, M, prj, A, L);
  }
  function aeroFusDetail(g, P, M, prj, A, L) {
    var st = A.fus, i, v;
    if (A.nose === 'glass') {
      var tip = st[0], n1 = st[1];
      g.fillStyle = rgba('#9fb8cc', 0.35);
      g.beginPath();
      for (i = 0; i < 10; i++) {
        var a = i / 10 * TAU;
        v = prj(mv(M, n1[0] + 0.004, n1[3] + n1[1] * 0.9 * Math.cos(a), n1[2] * 0.9 * Math.sin(a)));
        if (i) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]);
      }
      g.closePath(); g.fill();
    }
    if (A.marks === 'us' || A.marks === 'uk' || A.marks === 'jp') {
      var fx = st[Math.floor(st.length * 0.55)][0], side = mv(M, 0, 0, 1)[2] >= 0 ? 1 : -1, r = st[Math.floor(st.length * 0.55)][1] * 0.7;
      aeroMark(g, A.marks, M, prj, fx, st[Math.floor(st.length * 0.55)][3], side * (st[Math.floor(st.length * 0.55)][2] + 0.001), r, 'side');
    }
    if (A.windows) {
      var sd = mv(M, 0, 0, 1)[2] >= 0 ? 1 : -1;
      g.fillStyle = rgba('#10141a', 0.7);
      for (i = 0; i < 6; i++) {
        var wx = 0.16 - i * 0.045, s0 = aeroStationAt(st, wx);
        var c1 = prj(mv(M, wx, s0[3] + s0[1] * 0.3, sd * s0[2] * 0.98)), c2 = prj(mv(M, wx - 0.018, s0[3] + s0[1] * 0.3, sd * s0[2] * 0.98)), c3 = prj(mv(M, wx - 0.018, s0[3] + s0[1] * 0.05, sd * s0[2] * 0.98)), c4 = prj(mv(M, wx, s0[3] + s0[1] * 0.05, sd * s0[2] * 0.98));
        g.beginPath(); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.lineTo(c3[0], c3[1]); g.lineTo(c4[0], c4[1]); g.closePath(); g.fill();
      }
    }
    if (A.stripes || (P.stripes)) { /* invasion stripes on the rear fuselage */
      var sd2 = mv(M, 0, 0, 1)[2] >= 0 ? 1 : -1, j;
      for (j = 0; j < 5; j++) {
        var x0 = -0.12 - j * 0.022, s1 = aeroStationAt(st, x0);
        var d1 = prj(mv(M, x0, s1[3] + s1[1], sd2 * s1[2] * 0.2)), d2 = prj(mv(M, x0 - 0.02, s1[3] + s1[1], sd2 * s1[2] * 0.2)), d3 = prj(mv(M, x0 - 0.02, s1[3] - s1[1], sd2 * s1[2])), d4 = prj(mv(M, x0, s1[3] - s1[1], sd2 * s1[2]));
        g.fillStyle = rgba(j % 2 ? '#141414' : '#d8d8d0', 0.75);
        g.beginPath(); g.moveTo(d1[0], d1[1]); g.lineTo(d2[0], d2[1]); g.lineTo(d3[0], d3[1]); g.lineTo(d4[0], d4[1]); g.closePath(); g.fill();
      }
    }
  }
  function aeroStationAt(st, x) {
    var i;
    for (i = 0; i < st.length - 1; i++) if (x <= st[i][0] && x >= st[i + 1][0]) { var f = (st[i][0] - x) / (st[i][0] - st[i + 1][0]); return [x, lerp(st[i][1], st[i + 1][1], f), lerp(st[i][2], st[i + 1][2], f), lerp(st[i][3], st[i + 1][3], f)]; }
    return st[st.length - 1];
  }
  /* national marking on a surface: 'side' (fuselage flank, plane z = const) or 'wing' (plane y = const) */
  function aeroMark(g, kind, M, prj, cx, cy, cz, r, where) {
    var rings = kind === 'uk' ? [[1, '#2a3a6e'], [0.66, '#d8d4c4'], [0.36, '#a8302a']] : (kind === 'jp' ? [[0.8, '#b02828']] : [[1, '#2a3a6e']]);
    var i, k, v, a;
    for (i = 0; i < rings.length; i++) {
      g.beginPath();
      for (k = 0; k < 16; k++) {
        a = k / 16 * TAU;
        v = where === 'side' ? prj(mv(M, cx + Math.cos(a) * r * rings[i][0], cy + Math.sin(a) * r * rings[i][0], cz)) : prj(mv(M, cx + Math.cos(a) * r * rings[i][0], cy, cz + Math.sin(a) * r * rings[i][0]));
        if (k) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]);
      }
      g.closePath(); g.fillStyle = rgba(rings[i][1], 0.9); g.fill();
    }
    if (kind === 'us') {
      g.beginPath();
      for (k = 0; k < 10; k++) {
        a = -PI / 2 + k * PI / 5; var rr = (k % 2 ? 0.38 : 0.95) * r;
        v = where === 'side' ? prj(mv(M, cx + Math.cos(a) * rr, cy - Math.sin(a) * rr, cz)) : prj(mv(M, cx - Math.sin(a) * rr, cy, cz + Math.cos(a) * rr));
        if (k) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]);
      }
      g.closePath(); g.fillStyle = rgba('#e8e4d8', 0.95); g.fill();
    }
  }
  function aeroWing(g, P, M, prj, tone, L, A, span) {
    var pts = P.pts, top = [], bot = [], i, n, v;
    for (i = 0; i < pts.length; i++) {
      top.push(prj(mv(M, pts[i][0], pts[i][1], pts[i][2])));
      bot.push(prj(mv(M, pts[i][0] - pts[i][3], pts[i][1], pts[i][2])));
    }
    var e1 = mv(M, 0, 0, P.s), e2 = mv(M, -1, 0, 0);
    n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (P.s < 0) n = [-n[0], -n[1], -n[2]];
    var up = mv(M, 0, 1, 0), seeTop = up[2] >= 0, nn = seeTop ? up : [-up[0], -up[1], -up[2]];
    var col = tone(nn, seeTop ? P.col : (P.und || P.col), null);
    g.beginPath();
    g.moveTo(top[0][0], top[0][1]);
    for (i = 1; i < top.length; i++) g.lineTo(top[i][0], top[i][1]);
    for (i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]);
    g.closePath();
    g.fillStyle = col; g.fill();
    /* leading edge catches light */
    var le = tone([mv(M, 1, 0, 0)[0], mv(M, 1, 0, 0)[1], mv(M, 1, 0, 0)[2]], P.col, null);
    g.strokeStyle = le; g.lineWidth = Math.max(0.8, span * 0.006); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(top[0][0], top[0][1]); for (i = 1; i < top.length; i++) g.lineTo(top[i][0], top[i][1]); g.stroke();
    /* roundels on the wing */
    if (pts.length > 6 && (A.marks === 'us' || A.marks === 'uk' || A.marks === 'jp')) {
      var pm = pts[Math.round(pts.length * 0.72)], ch = pm[3];
      if (A.marks !== 'us' || (seeTop ? P.s < 0 : P.s > 0)) aeroMark(g, A.marks, M, prj, pm[0] - ch * 0.5, pm[1], pm[2], ch * 0.36, 'wing');
    }
    if (A.stripes && pts.length > 6) {
      var j;
      for (j = 0; j < 5; j++) {
        var z0 = 0.16 + j * 0.03, z1 = z0 + 0.03, u0 = Math.round(z0 / A.wing.b * 8), u1 = Math.round(z1 / A.wing.b * 8);
        if (u1 >= pts.length) break;
        var q0 = pts[u0], q1 = pts[u1];
        var s1 = prj(mv(M, q0[0], q0[1], q0[2])), s2 = prj(mv(M, q1[0], q1[1], q1[2])), s3 = prj(mv(M, q1[0] - q1[3], q1[1], q1[2])), s4 = prj(mv(M, q0[0] - q0[3], q0[1], q0[2]));
        g.fillStyle = rgba(j % 2 ? '#141414' : '#d8d8d0', 0.7);
        g.beginPath(); g.moveTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]); g.lineTo(s3[0], s3[1]); g.lineTo(s4[0], s4[1]); g.closePath(); g.fill();
      }
    }
  }
  function aeroFin(g, V, M, prj, tone, A, span) {
    var pts = [], k, v;
    if (V.oval) {
      for (k = 0; k <= 12; k++) {
        var a = PI + k / 12 * PI, cxf = V.x - V.c0 * 0.5, hh = V.h, dn = V.dn || 0;
        pts.push([cxf + Math.cos(a) * V.c0 * 0.55, (Math.sin(a) < 0 ? -Math.sin(a) * hh : 0) + 0.01, V.z]);
      }
      if (V.dn) for (k = 0; k <= 6; k++) { var a2 = k / 6 * PI; pts.push([V.x - V.c0 * 0.5 + Math.cos(a2) * V.c0 * 0.5, -Math.sin(a2) * V.dn + 0.01, V.z]); }
    } else {
      var yb = 0.01 + (V.z ? 0.02 : 0);
      pts = [[V.x, yb, V.z], [V.xt + (V.c0 - V.c1) * 0.1, yb + V.h, V.z], [V.xt - V.c1, yb + V.h * 0.96, V.z], [V.x - V.c0 - 0.03, yb, V.z]];
    }
    var side = mv(M, 0, 0, 1), n = side[2] >= 0 ? side : [-side[0], -side[1], -side[2]];
    g.beginPath();
    for (k = 0; k < pts.length; k++) { v = prj(mv(M, pts[k][0], pts[k][1], pts[k][2])); if (k) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); }
    g.closePath(); g.fillStyle = tone(n, A.col, null); g.fill();
    g.strokeStyle = tone(mv(M, 0, 1, 0), A.col, null); g.lineWidth = Math.max(0.8, span * 0.005); g.stroke();
  }
  function aeroProp(g, x, r, yc, zc, M, prj, t, L) {
    var k, v, a, pts = [];
    for (k = 0; k < 16; k++) { a = k / 16 * TAU; v = prj(mv(M, x, yc + Math.cos(a) * r, zc + Math.sin(a) * r)); pts.push(v); }
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (k = 1; k < 16; k++) g.lineTo(pts[k][0], pts[k][1]); g.closePath();
    g.fillStyle = rgba(mix(L.key || '#f3c77a', '#c8c8c0', 0.5), 0.07); g.fill();
    var b = Math.floor(num(t, 0) * 12) % 4, bl = (b * 0.8) % TAU;
    g.strokeStyle = rgba('#141414', 0.2); g.lineWidth = 1.6;
    g.beginPath();
    for (k = 0; k < 3; k++) { a = bl + k * TAU / 3; var e = prj(mv(M, x, yc + Math.cos(a) * r * 0.95, zc + Math.sin(a) * r * 0.95)), c0 = prj(mv(M, x, yc, zc)); g.moveTo(c0[0], c0[1]); g.lineTo(e[0], e[1]); }
    g.stroke();
    var hub = prj(mv(M, x + 0.004, yc, zc));
    disc(g, hub[0], hub[1], Math.max(1, r * 0.1 * Math.abs(prj(mv(M, 0, 1, 0))[1])), '#2a2a2a');
  }
  /* aero(g, env, x, y, span, o): o = { kind, yaw, pitch, roll (radians),
     light {lx, ly, key, dark, amb, rim, id}, t, persp, dynamic }.
     Static poses are cached as sprites (airframe with an inner rim);
     dynamic poses are painted directly with an offset-silhouette rim.
     Propellers are always drawn live. */
  function aero(g, env, x, y, span, o) {
    var A = AERO[o.kind] || AERO.he111, L = o.light || {}, C = store(env);
    var yaw = num(o.yaw, 0), pitch = num(o.pitch, 0), roll = num(o.roll, 0), t = num(o.t, 0);
    var lx = num(L.lx, -0.5), ly = num(L.ly, -0.8), ln = Math.sqrt(lx * lx + ly * ly) || 1, rimW = Math.max(1, span * 0.006);
    if (o.dynamic || (span < 70 && !o.cache)) {
      g.save(); g.translate(x, y);
      if (span >= 40) { g.save(); g.translate(lx / ln * rimW, ly / ln * rimW); aeroSil(g, A, span, yaw, pitch, roll, L.rim || '#f3c77a', o); g.restore(); }
      aeroPaint(g, A, span, yaw, pitch, roll, L, t, o);
      g.restore();
      return;
    }
    var pad = span * 0.12, w = span * 1.4 + pad * 2, hgt = span * 1.1 + pad * 2;
    var qy = Math.round(yaw * 40), qp = Math.round(pitch * 40), qr = Math.round(roll * 40);
    var key = 'aero:' + (o.kind || 'x') + ':' + Math.round(span) + ':' + qy + ':' + qp + ':' + qr + ':' + (L.id || '');
    var lru = C.__aeroLRU || (C.__aeroLRU = []), sp = C[key];
    if (!sp) {
      sp = sprite(g, env, key, w, hgt, function (c, ww, hh, s) {
        var T = temp(ww, hh, s), tg = T.g;
        tg.translate(ww / 2, hh / 2);
        aeroPaint(tg, A, span, qy / 40, qp / 40, qr / 40, L, 0, { persp: o.persp, noProps: 1 });
        var Rm = temp(ww, hh, s), rg = Rm.g;
        rg.drawImage(T.c, 0, 0, ww, hh);
        rg.globalCompositeOperation = 'destination-out'; rg.drawImage(T.c, -lx / ln * rimW, -ly / ln * rimW, ww, hh);
        rg.globalCompositeOperation = 'source-in'; rg.fillStyle = L.rim || '#f3c77a'; rg.fillRect(0, 0, ww, hh);
        c.drawImage(T.c, 0, 0, ww, hh);
        c.globalAlpha = 0.9; c.drawImage(Rm.c, 0, 0, ww, hh); c.globalAlpha = 1;
      }, span > 300 ? 1 : 0.9);
      lru.push(key);
      if (lru.length > 40) { var old = lru.shift(); if (old !== key) delete C[old]; }
    }
    put(g, sp, x - w / 2, y - hgt / 2);
    g.save(); g.translate(x, y); aeroProps(g, A, span, qy / 40, qp / 40, qr / 40, L, t, o); g.restore();
  }

  /* ------------------------------------------------------------------
     11. AIR — the air war
     p: skyMode, bombers, fighters, kind (bomber·lancaster·b17·b29·
        stuka·fighter·zero·biplane), tracers, flak, contrails,
        cityBelow, fall
     ------------------------------------------------------------------ */
  var AIR_KIND = { bomber: 'he111', lancaster: 'lancaster', b17: 'b17', b29: 'b29', stuka: 'ju87', fighter: 'spitfire', zero: 'zero', biplane: 'swordfish' };
  var AIR_FRIEND = { b29: 'p51', b17: 'p51', lancaster: 'spitfire', he111: 'bf109', ju87: 'bf109', c47: 'p51', ju52: 'bf109', g4m: 'zero' };
  var AIR_FOE = { he111: 'hurricane', lancaster: 'bf109', b17: 'bf109', b29: 'zero', ju87: 'hurricane', spitfire: 'bf109', hurricane: 'bf109', zero: 'p51', swordfish: 'bf109', bf109: 'spitfire', p51: 'bf109', g4m: 'p51' };
  function airPlan(p, env) {
    var C = store(env);
    if (C.airPlan) return C.airPlan;
    var kindP = str(p.kind, 'bomber'), kind = AIR_KIND[kindP] || (AERO[kindP] ? kindP : 'he111');
    var city = flag01(p.cityBelow, false);
    var night0 = kind === 'lancaster' || kind === 'he111' || (kind === 'b29' && city);
    var P = scheme(p, env, night0 ? (kind === 'b29' ? 'red' : 'night') : 'day'), sd = seedOf(env), R = rng(sd * 7 + 11);
    var bomberKinds = { he111: 1, lancaster: 1, b17: 1, b29: 1, c47: 1, ju52: 1, g4m: 1 };
    var mode = kind === 'ju87' ? 'dive' : (kind === 'swordfish' ? 'torpedo' : (bomberKinds[kind] ? 'formation' : 'dogfight'));
    var night = P.night || P.mode === 'red';
    var pl = {
      kind: kind, mode: mode, P: P, sd: sd, night: night, city: city,
      nB: inum(p.bombers, mode === 'formation' ? 6 : (mode === 'dive' ? 4 : (mode === 'torpedo' ? 3 : 0)), 0, 14),
      nF: inum(p.fighters, mode === 'dogfight' ? 2 : 0, 0, 10),
      tracers: flag01(p.tracers, mode === 'dogfight' || mode === 'torpedo'), flak: inum(p.flak, 0, 0, 3),
      contrails: flag01(p.contrails, mode === 'formation' && !night && !city), fall: flag01(p.fall, false), dir: R() < 0.5 ? 1 : -1,
      bail: !(p.chutes === false || p.chutes === 0)
    };
    if (p.flak === true) pl.flak = 2;
    if (p.bombers === true) pl.nB = 6;
    if (p.fighters === true) pl.nF = 3;
    /* bombers with fighters but no fire of any kind: an escort, not a fight (a flypast) */
    pl.escort = mode === 'formation' && pl.nF > 0 && !pl.tracers && !pl.fall && !pl.flak && p.tracers === undefined;
    pl.sea = !city && (kind === 'zero' || kind === 'swordfish');
    pl.below = city || pl.sea || mode === 'dive';
    pl.hor = !pl.below ? 520 : (mode === 'torpedo' ? 330 : 230);
    pl.foe = AIR_FOE[kind] || 'bf109';
    pl.lx = P.mode === 'dawn' || P.mode === 'dusk' ? 0.85 * -pl.dir : (night ? -0.3 : -0.5);
    pl.ly = city && night ? 0.75 : (P.mode === 'dawn' || P.mode === 'dusk' ? -0.3 : -0.85);
    pl.sunX = pl.lx > 0 ? 1080 : 200;
    pl.aL = { lx: pl.lx, ly: pl.ly, key: city && night ? P.key : (night ? mix(P.rim, P.moon, 0.4) : P.key), dark: P.near, amb: P.mid,
      rim: city && night ? lt(P.key, 0.1) : (night ? lt(P.rim, 0.3) : lt(P.cloudLit, 0.2)), id: 'a' + P.mode };
    C.airPlan = pl;
    return pl;
  }

  /* the world far below: a painted city (fires by night), fields, sea */
  function airGround(g, env, pl) {
    var P = pl.P, hor = pl.hor;
    return sprite(g, env, 'airgr', FW, YB - hor + 8, function (c) {
      c.translate(-XL, -hor);
      var R = rng(pl.sd + 91), i, j, v, u, x, y;
      if (pl.sea) {
        c.fillStyle = vgrad(c, hor, YB, [0, mix(P.wTop, P.haze, 0.5), 0.3, P.wTop, 1, P.wBot]); c.fillRect(XL, hor, FW, YB - hor);
        c.fillStyle = rgba(pl.night ? P.rim : P.glow, 0.1);
        for (i = 0; i < 300; i++) { v = Math.pow(R(), 1.8); y = hor + 2 + v * (YB - hor); c.fillRect(XL + R() * FW, y, 6 + v * 60 * R(), 0.8 + v * 1.4); }
        return;
      }
      var far = pl.night ? mix(P.ground, P.haze, 0.45) : mix(P.haze, '#7d8a6a', 0.3), near = pl.night ? dk(P.ground, 0.25) : mix('#56654a', P.mid2, 0.3);
      c.fillStyle = vgrad(c, hor, YB, [0, far, 1, near]);
      c.fillRect(XL, hor, FW, YB - hor);
      var cx = 640 + (R() - 0.5) * 200, fz = 300, H0 = 160;
      function prj(uu, vv) { return [cx + uu * fz / vv, hor + H0 / vv]; }
      /* patchwork fields, rotated */
      for (j = 0; j < 90; j++) {
        v = 0.7 + Math.pow(R(), 1.3) * 11; u = (R() - 0.5) * 3 * v;
        var a = prj(u, v), sz = (0.4 + R() * 0.9);
        var b = prj(u + sz, v), d = prj(u, v * (1 + 0.08 * sz)), e = prj(u + sz, v * (1 + 0.08 * sz));
        c.fillStyle = rgba(pl.night ? mix(P.ground, '#1e2a20', 0.4) : ['#5d6b4a', '#6d7554', '#566247', '#7a7d5c', '#4f5c44'][Math.floor(R() * 5)], 0.5 * (1 - clamp(v / 12, 0, 0.8)));
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(e[0], e[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fill();
      }
      /* the city: irregular blocks around a centre, denser inward */
      if (pl.city) {
        for (j = 0; j < 900; j++) {
          var rr = Math.pow(R(), 0.7) * 4.2, ang = R() * TAU;
          u = Math.cos(ang) * rr * 1.3; v = 3 + Math.sin(ang) * rr * 0.6;
          if (v < 0.8) continue;
          var bw = 0.1 + R() * 0.22, bd = 0.02 + R() * 0.04;
          var p1 = prj(u, v), p2 = prj(u + bw, v), p3 = prj(u + bw, v + bd * v), p4 = prj(u, v + bd * v);
          var lum0 = R();
          c.fillStyle = pl.night ? mix(dk(P.mid2, 0.35), P.ground, lum0 * 0.6) : mix('#6c6c64', '#8c8a80', lum0);
          c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.lineTo(p3[0], p3[1]); c.lineTo(p4[0], p4[1]); c.closePath(); c.fill();
          if (!pl.night) { c.fillStyle = rgba('#2a2a28', 0.35); c.fillRect(p1[0], p1[1] - 1, p2[0] - p1[0], 1); }
        }
      }
      /* a river: a filled band with a glint */
      c.beginPath();
      for (j = 0; j <= 40; j++) { v = 0.7 + j * 0.3; u = Math.sin(v * 0.7 + 1) * 1.8 - 0.8; var q1 = prj(u - 0.12, v); if (j) c.lineTo(q1[0], q1[1]); else c.moveTo(q1[0], q1[1]); }
      for (j = 40; j >= 0; j--) { v = 0.7 + j * 0.3; u = Math.sin(v * 0.7 + 1) * 1.8 - 0.8; var q2 = prj(u + 0.12, v); c.lineTo(q2[0], q2[1]); }
      c.closePath(); c.fillStyle = pl.night ? mix(P.wTop, P.haze, 0.3) : mix('#8fa6b0', P.haze, 0.3); c.fill();
      c.fillStyle = vgrad(c, hor, hor + 80, [0, rgba(P.haze, 0.95), 1, rgba(P.haze, 0)]);
      c.fillRect(XL, hor, FW, 80);
    }, 0.7);
  }
  /* a soft contrail band from (x0,y0) to (x1,y1), widening */
  function trail(g, x0, y0, x1, y1, w0, w1, a, col) {
    var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l, k;
    var gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.06, rgba(col, a)); gr.addColorStop(0.5, rgba(col, a * 0.55)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    for (k = 0; k < 2; k++) {
      var m = k ? 0.45 : 1;
      g.beginPath();
      g.moveTo(x0 + nx * w0 * m, y0 + ny * w0 * m);
      g.quadraticCurveTo(x0 + dx * 0.5 + nx * (w0 + w1) * 0.5 * m, y0 + dy * 0.5 + ny * (w0 + w1) * 0.5 * m, x1 + nx * w1 * m, y1 + ny * w1 * m);
      g.lineTo(x1 - nx * w1 * m, y1 - ny * w1 * m);
      g.quadraticCurveTo(x0 + dx * 0.5 - nx * (w0 + w1) * 0.5 * m, y0 + dy * 0.5 - ny * (w0 + w1) * 0.5 * m, x0 - nx * w0 * m, y0 - ny * w0 * m);
      g.closePath(); g.fill();
    }
  }

  SC.air = function (g, t, p, env) {
    p = p || {};
    var pl = airPlan(p, env), P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), C = store(env);
    var LLib = libLight(env, 'air', P, { x: pl.lx, y: pl.ly, k: pl.night ? 0.4 : 0.55, key: pl.aL.key, back: pl.night ? P.rim : P.cloudLit, bk: 0.5 });
    if (!C.airSky) {
      var gl = [];
      if (!pl.night) gl.push({ x: pl.sunX, y: 30, rx: 760, ry: 380, c: P.glow, a: 0.45 });
      if (P.mode === 'dawn' || P.mode === 'dusk') gl.push({ x: pl.sunX, y: pl.hor, rx: 820, ry: 240, c: P.glow, a: 0.65 });
      if (pl.city && pl.night) gl.push({ x: 640, y: pl.hor, rx: 1100, ry: 220, c: P.mode === 'red' ? P.glow : '#c2461a', a: 0.4 });
      C.airSky = skyLayer(g, env, P, { hor: Math.min(YB, pl.hor + 20), seed: pl.sd, stars: pl.night ? 0.9 : 0, glows: gl, key: 'air',
        moon: pl.night && !pl.city ? { x: pl.dir > 0 ? 1030 : 250, y: 90, r: 18 } : null });
      C.airDeck = cloudDeck(g, env, 'air', P, { mode: P.mode, fire: pl.city && P.mode === 'red', lx: pl.lx, ly: pl.ly, y0: 10, y1: Math.min(420, pl.hor - 40), seed: pl.sd, dense: pl.below ? 0.4 : 0.8, glowX: pl.night ? (pl.dir > 0 ? 1030 : 250) : pl.sunX });
    }
    pf(g, null);
    g.save(); plx(g, cam, 0.02); drawSkyLayer(g, C.airSky); g.restore();
    pf(g, 'sky');
    drawDeck(g, cam, C.airDeck, tm);
    pf(g, 'deck');
    if (pl.below) {
      g.save(); plx(g, cam, 0.25); put(g, airGround(g, env, pl), XL, pl.hor); g.restore();
      if (pl.city) airCityLife(g, env, pl, cam, tm, tq, dur);
      if (pl.sea) airSeaLife(g, env, pl, cam, LLib, tm, tq, dur);
    }
    pf(g, 'below');
    if (pl.mode === 'formation') { if (pl.below) airOverTarget(g, env, pl, cam, LLib, tm, tq, dur); else airOverhead(g, env, pl, cam, LLib, tm, tq, dur); }
    else if (pl.mode === 'dive') airDive(g, env, pl, cam, LLib, tm, tq, dur);
    else if (pl.mode === 'torpedo') airTorpedo(g, env, pl, cam, LLib, tm, tq, dur);
    else airDogfight(g, env, pl, cam, LLib, tm, tq, dur);
    pf(g, 'planes');
  };
  SC.air.mood = function (p) {
    p = p || {};
    var k = str(p.kind, 'bomber');
    if (p.skyMode) return skyMood(p, 'day');
    if (k === 'lancaster' || k === 'bomber') return 'night';
    if (k === 'b29' && p.cityBelow) return 'fire';
    return 'day';
  };

  function airCityLife(g, env, pl, cam, tm, tq, dur) {
    var P = pl.P, i, R = rng(pl.sd + 71), C = store(env);
    g.save(); plx(g, cam, 0.3);
    if (pl.night) {
      if (!C.airFires) { C.airFires = []; for (i = 0; i < 14; i++) C.airFires.push({ x: 640 + (R() - 0.5) * 820, y: pl.hor + 70 + Math.pow(R(), 0.7) * 170, s: 0.6 + R() * 0.8 }); }
      var F = C.airFires;
      g.save(); g.globalCompositeOperation = 'lighter';
      var gs = glowSprite(g, env, P.mode === 'red' ? P.glow : '#ff8a3d');
      for (i = 0; i < F.length; i++) glow(g, gs, F[i].x, F[i].y, 70 * F[i].s, 0.45 * (0.85 + 0.15 * Math.sin(tq * 7 + i)));
      g.restore();
      for (i = 0; i < F.length; i++) fire(g, F[i].x, F[i].y + 3, 22 * F[i].s, 14 * F[i].s, { t: tq, seed: i + 7, i: 0.8, glow: false });
      for (i = 0; i < F.length; i += 3) smokeColumn(g, env, F[i].x, F[i].y - 6, 190 * F[i].s, { w0: 18 * F[i].s, w1: 110 * F[i].s, wind: 0.8, time: tm, rate: 0.05, seed: pl.sd + i, n: 11,
        dark: mix(P.near, '#241a16', 0.4), lit: P.key, top: mix(P.cloud, P.haze, 0.4), a: 0.7, litH: 0.4, topA: 0.2 });
      for (i = 0; i < 4; i++) searchlight(g, 180 + i * 310 + R() * 60, pl.hor + 90 + R() * 70, (i - 1.5) * 14 + Math.sin(tm * 0.3 + i) * 12, 560, { w: 36, a: 0.24, col: '#dfe9f4' });
      for (i = 0; i < 5; i++) {
        var fx = 330 + i * 160 + Math.sin(i * 3) * 50, fy = pl.hor + 10 + fract(tm * 0.025 + i * 0.21) * 80;
        lglow(g, fx, fy, 24, '#ffe8b0', 0.55); disc(g, fx, fy, 2, '#fff6dc');
      }
    } else {
      events(12, dur, 3, pl.sd + 3, tm, function (j, age) {
        var x = 640 + (h2(j, 1) - 0.5) * 640, y = pl.hor + 70 + h2(j, 2) * 150, r = 6 + age * 24;
        if (age < 0.1) disc(g, x, y, r * 0.6, rgba('#fff2c8', (0.1 - age) * 8));
        disc(g, x, y - age * 12, r, rgba('#dcdcd4', 0.6 * (1 - age)));
      });
    }
    g.restore();
  }
  function airSeaLife(g, env, pl, cam, L, tm, tq, dur) {
    var P = pl.P, i;
    if (pl.mode === 'torpedo') return;
    g.save(); plx(g, cam, 0.3);
    var xs = [420, 700, 930];
    for (i = 0; i < 3; i++) {
      var x = xs[i] + (pl.dir < 0 ? 0 : 0), y = pl.hor + 60 + i * 34;
      ship(g, x, y, 170 + i * 40, { kind: i === 1 ? 'battleship' : (i ? 'cruiser' : 'destroyer'), face: i % 2 ? 1 : -1, light: hazedL(env, 'airS' + i, L, 0.5 - i * 0.1), t: tq, burn: i === 1 ? 0.8 : 0.3 });
      smokeColumn(g, env, x + 10, y - 20, 240, { w0: 26, w1: 150, wind: 0.6, time: tm, rate: 0.04, seed: pl.sd + 40 + i, n: 13,
        dark: mix(P.near, '#262020', 0.4), lit: '#ff9a4a', top: mix(P.cloud, P.haze, 0.3), a: 0.8, litH: 0.3, topA: 0.3 });
    }
    g.restore();
  }
  function airFlak(g, env, pl, cx, cy, sx, sy, n, tm, dur, sizeK, seedK) {
    events(n, dur, 1.6, pl.sd + 13 + (seedK || 0), tm, function (j, age) {
      var x = cx + (h2(j, 1) - 0.5) * sx, y = cy + (h2(j, 2) - 0.5) * sy;
      flak(g, x, y, (12 + h2(j, 3) * 14) * (sizeK || 1), { age: age, seed: j + pl.sd });
    });
  }

  /* bombers overhead, flying away: contrails converge on them */
  function airOverhead(g, env, pl, cam, L, tm, tq, dur) {
    var P = pl.P, n = Math.max(1, pl.nB), i, dir = pl.dir, list = [];
    var VP = [640 - dir * 420, 430], P0 = [640 + dir * 250, 120];
    var ux = P0[0] - VP[0], uy = P0[1] - VP[1], ul = Math.sqrt(ux * ux + uy * uy); ux /= ul; uy /= ul;
    for (i = 0; i < n; i++) {
      var d = 1 + i * 0.75 + Math.floor(i / 2) * 0.2, lat = i === 0 ? 0 : (i % 2 ? 1 : -1) * (120 + 30 * (i % 3));
      var bx = P0[0] - uy * lat, by = P0[1] + ux * lat * 0.6;
      list.push({ x: VP[0] + (bx - VP[0]) / d, y: VP[1] + (by - VP[1]) / d, d: d, i: i });
    }
    list.sort(function (a, b) { return b.d - a.d; });
    pf(g, null);
    g.save(); plx(g, cam, 0.4);
    if (pl.flak) airFlak(g, env, pl, VP[0] + ux * 300, VP[1] + uy * 300 - 60, 900, 360, [0, 8, 14, 22][pl.flak], tm, dur, 0.9);
    g.restore();
    pf(g, 'flakBack');
    var yaw = dir > 0 ? PI - 1.05 : 1.05;
    if (pl.contrails) {
      var cs = sprite(g, env, 'ctrails', FW, FH, function (c) {
        c.translate(-XL, -YT);
        for (var q = 0; q < list.length; q++) {
          var it2 = list[q], s2 = 1 / it2.d, span2 = 600 * s2, e, offs = [-0.27, -0.14, 0.14, 0.27];
          for (e = 0; e < 4; e++) {
            var ex = it2.x - uy * offs[e] * span2 * 0.5 * dir, ey = it2.y + ux * offs[e] * span2 * 0.22;
            trail(c, ex + ux * span2 * 0.1, ey + uy * span2 * 0.1, ex + ux * 1400 * s2, ey + uy * 1400 * s2, 1 + 2 * s2, 12 + 60 * s2, 0.5, '#ffffff');
          }
        }
      }, 0.45);
      g.save(); plx(g, cam, 0.7); put(g, cs, XL, YT); g.restore();
    }
    for (var k = 0; k < list.length; k++) {
      var it = list[k], s = 1 / it.d, span = 600 * s, f = 0.4 + s * 0.7;
      var bob = Math.sin(tq * 1.1 + it.i * 1.9) * 3 * s, px = it.x + Math.sin(tm * 0.17 + it.i) * 5 * s, py = it.y + bob;
      g.save(); plx(g, cam, f);

      var falling = pl.fall && it.i === Math.min(2, n - 1);
      if (falling) airStricken(g, env, pl, px, py, span, yaw, tm, tq, dur, it.i);
      else aero(g, env, px, py, span, { kind: pl.kind, yaw: yaw + (it.i % 3 - 1) * 0.04, pitch: 0.22, roll: -0.42, light: pl.aL, t: tq });
      g.restore();
      pf(g, 'aero');
    }
    g.save(); plx(g, cam, 1.15);
    if (pl.flak) airFlak(g, env, pl, 640, 200, 1400, 300, [0, 3, 5, 8][pl.flak], tm + 2.7, dur, 1.7, 5);
    if (pl.nF) airFighterPasses(g, env, pl, tm, tq, dur);
    g.restore();
  }
  /* bombers at their altitude over the target, the city far below */
  function airOverTarget(g, env, pl, cam, L, tm, tq, dur) {
    var n = Math.max(1, pl.nB), i, dir = pl.dir, list = [];
    for (i = 0; i < n; i++) {
      var d = 1 + i * 0.6;
      list.push({ x: 640 + dir * 170 - dir * i * 170 / Math.sqrt(d) + (i % 2 ? 60 : -40) / d, y: 190 + i * 22 - (i % 2 ? 40 : 0) / d, d: d, i: i });
    }
    list.sort(function (a, b) { return b.d - a.d; });
    g.save(); plx(g, cam, 0.45);
    if (pl.flak) airFlak(g, env, pl, 640, 230, 1200, 240, [0, 8, 14, 22][pl.flak], tm, dur, 0.9);
    g.restore();
    var yaw = dir > 0 ? 0.3 : PI - 0.3;
    for (var k = 0; k < list.length; k++) {
      var it = list[k], s = 1 / it.d, span = 520 * s;
      g.save(); plx(g, cam, 0.5 + s * 0.6);
      var px = it.x + Math.sin(tm * 0.2 + it.i) * 4 * s, py = it.y + Math.sin(tq * 1.2 + it.i) * 3 * s;
      if (pl.fall && it.i === Math.min(2, n - 1)) airStricken(g, env, pl, px, py, span, yaw, tm, tq, dur, it.i);
      else aero(g, env, px, py, span, { kind: pl.kind, yaw: yaw, pitch: -0.06, roll: 0.28, light: pl.aL, t: tq });
      if (pl.night) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, glowSprite(g, env, '#ff9a4a'), px, py, span * 0.25, 0.08); g.restore(); }
      g.restore();
    }
    g.save(); plx(g, cam, 1.15);
    if (pl.flak) airFlak(g, env, pl, 640, 160, 1400, 260, [0, 3, 5, 8][pl.flak], tm + 2.7, dur, 1.6, 5);
    if (pl.nF) airFighterPasses(g, env, pl, tm, tq, dur);
    g.restore();
  }
  /* a stricken aircraft falls away trailing smoke; two parachutes open — no gore */
  function airStricken(g, env, pl, x0, y0, span, yaw, tm, tq, dur, idx) {
    var P = pl.P, f = clamp(tq / dur, 0, 1), dir = pl.dir;
    var x = x0 - dir * f * 120, y = y0 + f * f * 240;
    smokeColumn(g, env, x, y + 6, 240 + f * 140, { w0: span * 0.08, w1: span * 0.5 + 60, wind: -dir * 0.9, time: tm, rate: 0.09, seed: pl.sd + 700 + idx, n: 18,
      dark: mix(P.near, '#221a18', 0.4), lit: '#ff9a4a', top: mix(P.cloud, P.haze, 0.4), a: 0.8, litH: 0.25, topA: 0.25 });
    aero(g, env, x, y, span, { kind: pl.kind, yaw: yaw, pitch: -0.2 - f * 0.5, roll: 0.3 + f * 0.9, light: pl.aL, t: tq, dynamic: 1 });
    fire(g, x - dir * span * 0.1, y, span * 0.1, span * 0.09, { t: tq, seed: 3, i: 0.9, glow: true });
    var k;
    for (k = 0; k < (pl.bail ? 2 : 0); k++) {
      var pf = clamp((f - 0.3 - k * 0.15) / 0.55, 0, 1);
      if (pf <= 0) continue;
      chute(g, x0 - dir * (30 + k * 60), y0 + 40 + pf * 150 + k * 18, 11 + span * 0.02, P, tq, k);
    }
  }
  function chute(g, x, y, r, P, tq, k) {
    var sw = Math.sin(tq * 2 + k) * 0.08;
    g.save(); g.translate(x, y); g.rotate(sw);
    g.fillStyle = mix(P.cloudLit, '#d8d0bc', 0.5);
    g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(-r, -r * 1.1, 0, -r * 1.15); g.quadraticCurveTo(r, -r * 1.1, r, 0);
    g.quadraticCurveTo(r * 0.5, -r * 0.18, 0, -r * 0.1); g.quadraticCurveTo(-r * 0.5, -r * 0.18, -r, 0); g.closePath(); g.fill();
    g.fillStyle = rgba('#000000', 0.28);
    g.beginPath(); g.moveTo(0, -r * 1.15); g.quadraticCurveTo(r, -r * 1.1, r, 0); g.quadraticCurveTo(r * 0.5, -r * 0.18, 0, -r * 0.1); g.closePath(); g.fill();
    g.strokeStyle = rgba(P.near, 0.7); g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(-r, 0); g.lineTo(0, r * 1.5); g.lineTo(r, 0); g.moveTo(0, -r * 0.1); g.lineTo(0, r * 1.5); g.stroke();
    g.fillStyle = P.near; g.fillRect(-r * 0.12, r * 1.45, r * 0.24, r * 0.6);
    g.restore();
  }
  /* fighters slash past the formation with tracers */
  function airFighterPasses(g, env, pl, tm, tq, dur) {
    var i, n = pl.nF;
    for (i = 0; i < n; i++) {
      var per = pl.escort ? 10 + h2(i, 9) * 5 : 3.2 + h2(i, 9) * 1.4, ph = fract(tm / per + i / n);
      var dir = pl.escort ? (pl.below ? pl.dir : -pl.dir) : (i % 2 ? -1 : 1) * pl.dir;
      if (pl.escort) {
        var ex = 640 - dir * 820 + dir * ph * 1640, ey = 90 + h2(i, 3) * 200 + Math.sin(tm * 0.7 + i) * 6, es = 80 + h2(i, 5) * 60;
        aero(g, env, ex, ey, es, { kind: AIR_FRIEND[pl.kind] || 'p51', yaw: dir > 0 ? 0.3 : PI - 0.3, pitch: 0.02, roll: dir * (h2(i, 6) - 0.5) * 0.3, light: pl.aL, t: tq });
        continue;
      }
      var x = 640 - dir * 820 + dir * ph * 1640, y = 120 + h2(i, 3) * 280 + ph * (h2(i, 4) - 0.5) * 160;
      var span = 110 + h2(i, 5) * 70;
      aero(g, env, x, y, span, { kind: pl.foe === 'p51' ? 'p51' : (i % 3 === 2 ? AIR_FOE[pl.foe] || 'spitfire' : pl.foe), yaw: dir > 0 ? 0.35 : PI - 0.35, pitch: (h2(i, 4) - 0.5) * 0.5, roll: dir * 0.6, light: pl.aL, t: tq });
      if (pl.tracers && ph > 0.15 && ph < 0.75) tracers(g, x + dir * span * 0.45, y, x + dir * 640, y + (h2(i, 4) - 0.5) * 140, { t: tm, n: 5, col: '#ffc860', speed: 1.8, w: 1.5 });
    }
  }

  function airDogfight(g, env, pl, cam, L, tm, tq, dur) {
    var P = pl.P, i, dir = pl.dir, f = tq / dur, n = Math.max(2, pl.nF);
    /* broad soft contrail curves, high up */
    g.save(); plx(g, cam, 0.25);
    if (pl.contrails || (!pl.night && !pl.below)) {
      for (i = 0; i < 3; i++) {
        var k, a0 = h2(pl.sd, i) * TAU, cx = 250 + i * 380, cy = 120 + (i % 2) * 60, r = 90 + i * 40, px0 = 0, py0 = 0, pts = [], q;
        for (k = 0; k <= 30; k++) {
          var a = a0 + k / 30 * (3 + i * 0.4), rr = r * (1 + k / 50);
          var x = cx + Math.cos(a) * rr + k * 6, y = cy + Math.sin(a) * rr * 0.5;
          pts.push([x, y]);
          px0 = x; py0 = y;
        }
        /* one smooth ribbon, widening and fading with age: three passes */
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (q = 0; q < 3; q++) {
          var a0q = Math.floor(q * 10), seg = pts.slice(a0q);
          if (seg.length < 2) continue;
          g.strokeStyle = rgba('#ffffff', 0.1 + 0.07 * q); g.lineWidth = 9 - q * 2.5;
          g.beginPath(); g.moveTo(seg[0][0], seg[0][1]);
          for (k = 1; k < seg.length; k++) g.lineTo(seg[k][0], seg[k][1]);
          g.stroke();
        }
      }
    }
    if (pl.flak) airFlak(g, env, pl, 640, 180, 1100, 220, 8 * pl.flak, tm, dur, 0.7);
    for (i = 0; i < pl.nB; i++) plane(g, 200 + i * 170 + tm * 5 * dir, 250 + (i % 2) * 26, 58, { kind: pl.foe === 'p51' ? 'b17' : 'he111', view: 'side', face: dir, t: tq, light: hazedL(env, 'airDB', L, 0.5) });
    g.restore();
    if (!pl.below) airCloudSea(g, env, pl, cam, tm);
    /* the chase: pursued ahead, pursuer behind, banking through a turn */
    for (i = n - 1; i >= 0; i--) {
      var lead = i % 2 === 1, pair = Math.floor(i / 2), sc = pair ? 0.55 : 1;
      var ph = f * 0.9 + pair * 0.3, base = 640 - dir * 520 + dir * ph * 900;
      var x0 = base + (lead ? dir * 230 * sc : 0), y0 = 250 + pair * -90 + Math.sin(ph * 3 + (lead ? 0.6 : 0)) * 60 * sc;
      var bank = (lead ? -0.95 : -0.75) * dir + Math.sin(ph * 4) * 0.2;
      var kind = lead ? pl.foe : pl.kind, span = (lead ? 250 : 300) * sc;
      g.save(); plx(g, cam, 0.8 + sc * 0.4);
      if (lead && pl.fall && f > 0.45 && pair === 0) {
        var ff = (f - 0.45) / 0.55, fx = x0 + dir * ff * 80, fy = y0 + ff * ff * 220;
        smokeColumn(g, env, fx, fy + 4, 260, { w0: 16, w1: 130, wind: -dir * 1.1, time: tm, rate: 0.12, seed: pl.sd + 801, n: 16,
          dark: mix(P.near, '#241c1a', 0.4), lit: '#ff9a4a', top: mix(P.cloud, P.haze, 0.4), a: 0.8, litH: 0.22, topA: 0.25 });
        aero(g, env, fx, fy, span, { kind: kind, yaw: dir > 0 ? 0.5 : PI - 0.5, pitch: -0.5 - ff * 0.5, roll: dir * (1 + ff * 1.4), light: pl.aL, t: tq, dynamic: 1 });
        fire(g, fx - dir * span * 0.1, fy, 20, 16, { t: tq, seed: 5, i: 0.9 });
      } else {
        aero(g, env, x0, y0, span, { kind: kind, yaw: dir > 0 ? 0.28 : PI - 0.28, pitch: 0.08, roll: bank, light: pl.aL, t: tq, dynamic: 1 });
        if (!lead && pl.tracers && (f * 10) % 2 < 1.3) {
          tracers(g, x0 + dir * span * 0.25, y0 + 6, x0 + dir * 260 * sc, y0 - 10, { t: tm, n: 4, col: '#ffc860', speed: 2.2, w: 1.4 });
          tracers(g, x0 + dir * span * 0.2, y0 - 8, x0 + dir * 250 * sc, y0 - 22, { t: tm + 0.3, n: 4, col: '#ffc860', speed: 2.2, w: 1.4 });
        }
      }
      g.restore();
    }
  }
  function airCloudSea(g, env, pl, cam, tm) {
    var P = pl.P, C = store(env), i;
    if (!C.airSea) {
      C.airSea = [];
      for (i = 0; i < 2; i++) C.airSea.push({ sp: cloudSprite(g, env, 'airsea' + i, { type: 'cumulus', w: 1500, h: 120 + i * 50, n: 30, seed: pl.sd + 40 + i, banks: 3,
        body: mix(pl.night ? P.cloud : '#a8b2b8', P.haze, 0.4 - i * 0.15), lit: pl.night ? P.cloudLit : '#f6f0e2', rim: pl.night ? P.rim : '#ffffff',
        dark: mix(P.mid, P.haze, 0.4), haze: P.haze, lx: pl.lx, ly: -0.9, res: 0.45 }), y: 400 + i * 60, f: 0.4 + i * 0.4, v: -(10 + i * 22) * pl.dir });
    }
    for (i = 0; i < C.airSea.length; i++) {
      var r = C.airSea[i], x = fract((r.v * tm) / 1500 + i * 0.37) * 1500;
      g.save(); plx(g, cam, r.f); put(g, r.sp, XL - 1500 + x, r.y); put(g, r.sp, XL + x, r.y); g.restore();
    }
  }

  function airDive(g, env, pl, cam, L, tm, tq, dur) {
    var P = pl.P, n = Math.max(1, pl.nB), i, dir = pl.dir, f = tq / dur;
    g.save(); plx(g, cam, 0.35);
    events(5, dur, 2.2, pl.sd + 17, tm, function (j, age) {
      var x = 640 + dir * (60 + h2(j, 1) * 380), y = pl.hor + 90 + h2(j, 2) * 120;
      explosion(g, x, y, 50, { age: age, seed: j });
    });
    if (pl.flak) airFlak(g, env, pl, 640, 200, 1100, 240, 7 * pl.flak, tm, dur, 0.8);
    g.restore();
    /* the queue peeling off, then the lead in its dive */
    for (i = n - 1; i >= 1; i--) {
      var pf = clamp(f * 1.2 - (i - 1) * 0.22, 0, 1), s = 0.42 - i * 0.05;
      g.save(); plx(g, cam, 0.6);
      aero(g, env, 640 - dir * (330 - i * 110) + dir * pf * 160, 70 + i * 26 + pf * 120, 330 * s, { kind: 'ju87', yaw: dir > 0 ? 0.6 + 0.2 * pf : PI - 0.6 - 0.2 * pf, pitch: -0.15 - pf * 0.65, roll: -dir * pf * 0.25, light: pl.aL, t: tq, dynamic: 1 });
      g.restore();
    }
    g.save(); plx(g, cam, 1.1);
    var lx = 640 - dir * 330 + dir * f * 640, ly = 60 + f * 300;
    aero(g, env, lx, ly, 420, { kind: 'ju87', yaw: dir > 0 ? 0.72 : PI - 0.72, pitch: -0.88, roll: -dir * 0.3, light: pl.aL, t: tq });
    if (pl.tracers) tracers(g, 640 + dir * 260, YB, lx, ly + 40, { t: tm, n: 6, col: '#ffc860', speed: 1.4, w: 1.6 });
    g.restore();
  }

  function airTorpedo(g, env, pl, cam, L, tm, tq, dur) {
    var P = pl.P, n = Math.max(1, pl.nB), i, dir = pl.dir, f = tm / dur;
    g.save(); plx(g, cam, 0.35);
    var sx = 640 + dir * 250, sy = pl.hor + 18;
    ship(g, sx, sy, 330, { kind: 'battleship', face: -dir, light: hazedL(env, 'airT', L, 0.35), t: tq, wake: 0.3, fire: 0.6, smoke: 0 });
    var k;
    if (pl.tracers) for (k = 0; k < 5; k++) tracers(g, sx - dir * (60 - k * 30), sy - 20, 640 - dir * (60 + k * 150), 90 + k * 50, { t: tm + k * 0.4, n: 5, col: '#ffc860', speed: 1.1, w: 1.3 });
    if (pl.flak) airFlak(g, env, pl, 640 - dir * 100, 170, 900, 200, 7 * pl.flak, tm, dur, 0.8);
    g.restore();
    for (i = n - 1; i >= 0; i--) {
      var s = i === 0 ? 1 : 0.62 - i * 0.12;
      g.save(); plx(g, cam, 0.6 + s * 0.6);
      var x = 640 - dir * (420 - f * 240) - dir * i * 190, y = pl.hor + 90 - i * 44 + Math.sin(tq * 2 + i) * 3;
      aero(g, env, x, y, 330 * s, { kind: 'swordfish', yaw: dir > 0 ? 0.55 : PI - 0.55, pitch: -0.03, roll: dir * 0.08, light: pl.aL, t: tq });
      g.restore();
    }
    /* spray from the sea as the torpedo drops */
    if (f > 0.55) {
      g.save(); plx(g, cam, 1.1);
      var sp = (f - 0.55) / 0.45, tx = 640 - dir * (420 - 0.55 * 240) + dir * 60;
      disc(g, tx, pl.hor + 150 - sp * 6, 16 * (1 - sp) + 4, rgba('#e6eef2', 0.5 * (1 - sp)));
      g.restore();
    }
  }

  /* ------------------------------------------------------------------
     12a. AIRBORNE — parachute and glider drops, seen from a rise above
          the drop zone: the sky is the stage.
     p: skyMode, planes (n), chutes (n), gliders (n), flak, ground
        fields·bocage·river·mountain, side allied·axis·none
        (axis = unmarked grey-green trimotors, slim gliders, rimless
        helmets, troopers hanging forward in the harness; none = generic
        unmarked twin-engine transports). Extras: snow (winter ground,
        default from the film's month), supply (coloured supply canopies
        under bundles, default for a winter Allied drop).
     World model: camera AB_CAM m above the zone, focal AB_F px; an
     object at depth scale s = AB_F / Z draws at y = hor − s·(alt − cam),
     sizes ∝ s — planes, sticks, gliders and the land share one space.
     ------------------------------------------------------------------ */
  var AB_F = 700;
  (function () {
    function cp(k, o) { var a = copyObj(AERO[k]), q; for (q in o) if (o.hasOwnProperty(q)) a[q] = o[q]; return a; }
    AERO.c47s = cp('c47', { stripes: 1 });
    AERO.c47n = cp('c47', { marks: 'none', col: '#62675a', und: '#8a8f86' });
    AERO.ju52g = cp('ju52', { col: '#5b624f', und: '#7f8b8c' });
    AERO.horsa = cp('glider', { stripes: 0 });
    AERO.horsaS = cp('glider', { stripes: 1 });
    AERO.horsaN = cp('glider', { stripes: 0, marks: 'none', col: '#5e6352', und: '#8b9088' });
    /* a Japanese twin-engine naval bomber (the 'Betty' of Yamamoto's last flight), from the He 111 frame */
    AERO.g4m = cp('he111', { marks: 'jp', col: '#4f5a3d', und: '#a5a694' });
    AERO.waco = { fus: [[0.25, 0.03, 0.026, 0], [0.22, 0.05, 0.04, 0.004], [0.12, 0.056, 0.043, 0.006], [0.0, 0.05, 0.04, 0.008], [-0.1, 0.028, 0.02, 0.014], [-0.25, 0.014, 0.01, 0.018], [-0.33, 0.006, 0.005, 0.02]],
      wing: { x: 0.12, c0: 0.12, c1: 0.07, xt: 0.08, b: 0.5, dih: 1.5, y: 0.062 }, ht: { x: -0.25, c0: 0.07, c1: 0.05, b: 0.12, y: 0.02, xt: -0.27 },
      vt: [{ x: -0.22, c0: 0.1, c1: 0.06, h: 0.1, xt: -0.3, z: 0 }], eng: [], can: [0.2, 0.06, 0.016], col: '#5c5d40', und: '#7a7c6c', marks: 'us' };
    AERO.dfs230 = { fus: [[0.27, 0.012, 0.012, -0.004], [0.24, 0.03, 0.026, 0], [0.16, 0.036, 0.028, 0.002], [0.0, 0.032, 0.025, 0.004], [-0.12, 0.022, 0.016, 0.008], [-0.22, 0.012, 0.009, 0.012], [-0.25, 0.006, 0.005, 0.014]],
      wing: { x: 0.1, c0: 0.1, c1: 0.05, xt: 0.06, b: 0.5, dih: 2, y: 0.042 }, ht: { x: -0.18, c0: 0.06, c1: 0.04, b: 0.1, y: 0.02, xt: -0.2 },
      vt: [{ x: -0.16, c0: 0.09, c1: 0.05, h: 0.09, xt: -0.24, z: 0 }], eng: [], can: [0.21, 0.05, 0.014], col: '#646a57', und: '#8e9a98', marks: 'none' };
  })();
  var AB_SPAN = { c47: 29, c47s: 29, c47n: 29, ju52g: 29, horsa: 27, horsaS: 27, horsaN: 27, waco: 25, dfs230: 22 };

  function abSide(p) {
    var s = str(p && p.side, '').toLowerCase();
    if (s === 'axis' || s === 'german' || s === 'de') return 'axis';
    if (s === 'none' || s === 'generic') return 'none';
    if (p && p.planes === 'ju52') return 'axis';
    return 'allied';
  }
  function keyYM(env) {
    var m = /^(\d{4})-(\d{1,2})/.exec(str(env && env.key, ''));
    return m ? { y: +m[1], m: +m[2] } : null;
  }
  function abPlan(p, env) {
    var C = store(env);
    if (C.abPlan) return C.abPlan;
    var sd = seedOf(env), R = rng(sd * 37 + 5), ground = str(p.ground, 'fields'), ym = keyYM(env), i, k;
    if (ground !== 'bocage' && ground !== 'river' && ground !== 'mountain') ground = 'fields';
    var side = abSide(p);
    var snow = p.snow !== undefined ? !!p.snow : !!(ym && (ym.m === 12 || ym.m <= 2) && ground !== 'mountain');
    var supply = p.supply !== undefined ? !!p.supply : (snow && side === 'allied');
    var P = scheme(p, env, 'night');
    if (snow) {
      mapPal(P, function (c, kk) { return (kk === 'key' || kk === 'win') ? c : mix(desat(c, 0.3), '#a9c6dd', 0.16); });
      P.ground = '#c9d6e2';
    }
    var nG = p.gliders === true ? 3 : inum(p.gliders, 0, 0, 10);
    var nC = (p.chutes === undefined || p.chutes === null) ? (nG > 0 ? 0 : 20) : (p.chutes === true ? 20 : inum(p.chutes, 20, 0, 60));
    var pl = { P: P, sd: sd, ground: ground, side: side, snow: snow, supply: supply, ym: ym,
      night: P.mode === 'night' || P.mode === 'red', dawn: P.mode === 'dawn' || P.mode === 'dusk', day: P.mode === 'day',
      dir: R() < 0.5 ? 1 : -1, nP: typeof p.planes === 'string' || p.planes === true ? 6 : inum(p.planes, 6, 0, 14),
      nG: nG, nC: nC, flak: p.flak === true ? 2 : inum(p.flak, 0, 0, 3),
      hor: ground === 'mountain' ? 356 : 400, camA: ground === 'mountain' ? 60 : 40 };
    pl.stripes = side === 'allied' && !!(ym && ym.y === 1944 && ym.m >= 6) || (p.stripes === true && side === 'allied');
    pl.haze = side !== 'axis' && ground === 'river' && !pl.night && (pl.flak > 0) && !!(ym && ym.y >= 1945) || p.haze === true;
    pl.fort = side === 'axis' && ground === 'river';
    pl.crete = ground === 'mountain' && !(ym && (ym.y !== 1941));
    pl.tKind = side === 'axis' ? 'ju52g' : (side === 'none' ? 'c47n' : (pl.stripes ? 'c47s' : 'c47'));
    pl.gKinds = side === 'axis' ? ['dfs230'] : (side === 'none' ? ['horsaN'] : (pl.stripes ? ['horsaS', 'waco'] : ['horsa', 'waco']));
    /* light: the moon behind one shoulder, a low sun at dawn, a high sun by day */
    var ls = R() < 0.5 ? -1 : 1;
    if (pl.night) { pl.lx = ls * 0.45; pl.ly = -0.85; }
    else if (pl.dawn) { pl.lx = ls * 0.95; pl.ly = -0.18; }
    else { pl.lx = ls * 0.55; pl.ly = -0.8; }
    pl.sunX = 640 + ls * 470;
    pl.key = pl.night ? mix(P.moon, P.rim, 0.35) : (pl.dawn ? mix(P.key, P.glow, 0.3) : mix(P.key, '#fff6e2', 0.3));
    pl.rimC = pl.night ? lt(P.rim, 0.3) : (pl.dawn ? P.glow : lt(P.cloudLit, 0.25));
    pl.aL = { lx: pl.lx, ly: pl.ly, key: pl.key, dark: P.near, amb: pl.night ? P.mid : mix(P.mid, P.haze, 0.4), rim: pl.rimC, id: 'ab' + P.mode };
    pl.fireX = 640 - pl.dir * 230; pl.fire = pl.night && (ground === 'bocage' || pl.flak > 0);
    pl.wind = (R() < 0.5 ? -1 : 1) * (1.5 + R() * 2);
    /* the stream: a hero pass low overhead, then vics in three lanes */
    var dur = durOf(env), lanes = [], gl = nC === 0 && nG > 0;
    if (pl.nP > 0) {
      var per = pl.nP >= 10 ? 2 : 1, few = pl.nP <= 3;
      if (pl.nP >= 2 && !gl) lanes.push({ Z: 168, A: 112, n: 1, gap: 99, t0: dur * 0.42, vic: 0, nJ: Math.min(8, Math.max(3, Math.round(nC / 4))) });
      lanes.push({ Z: 330, A: 150, vic: 1, nJ: Math.max(2, Math.round(nC / 6)), hide: gl || few });
      lanes.push({ Z: 560, A: 168, vic: 1, nJ: Math.max(2, Math.round(nC / 8)), hide: gl && pl.nP < 4 });
      lanes.push({ Z: 1000, A: 178, vic: 1, nJ: Math.max(2, Math.round(nC / 9)), hide: few && !gl });
      for (k = 0; k < lanes.length; k++) if (lanes[k].vic) { var sv = AB_F / lanes[k].Z; lanes[k].gap = (FW + 420) / (sv * 55) / per; lanes[k].t0 = -lanes[k].gap * R(); }
    }
    pl.planes = [];
    for (k = 0; k < lanes.length; k++) {
      var L = lanes[k];
      if (L.hide) continue;
      var i0 = L.vic ? -Math.ceil(45 / L.gap) : 0, i1 = L.vic ? Math.ceil((dur + 25) / L.gap) : 0;
      for (i = i0; i <= i1; i++) {
        var tc = L.vic ? L.t0 + i * L.gap : L.t0, slots = L.vic ? 3 : 1, q;
        for (q = 0; q < slots; q++) {
          var Z = L.Z + (q === 1 ? -26 : (q === 2 ? 26 : 0)) * (L.Z / 330), s = AB_F / Z;
          pl.planes.push({ s: s, A: L.A + (q ? -5 : 0) + (R() - 0.5) * 6, tc: tc + (q ? 0.55 + R() * 0.2 : 0), back: q ? 30 : 0,
            lane: k, nJ: nC > 0 ? L.nJ : 0, ph: R() * 6, id: pl.planes.length, hero: !L.vic });
        }
      }
    }
    /* far tugs turning away when the gliders are already cast off */
    pl.V = 55;
    /* gliders: on tow, gliding in, landed */
    pl.gliders = [];
    for (i = 0; i < nG; i++) {
      var kind = pl.gKinds[i % pl.gKinds.length], st;
      if (gl) st = i === 0 ? 'near' : (i < 3 ? 'glide' : 'landed');
      else st = ['glide', 'landed', 'tow', 'glide', 'landed', 'tow'][i % 6];
      if (st === 'tow') {
        var tug = null;
        for (k = 0; k < pl.planes.length; k++) { var pp = pl.planes[k]; if (!pp.hero && !pp.tug && pp.lane <= 2 && pp.back === 0 && h2(sd + i, k) < 0.7) { tug = pp; break; } }
        if (!tug) st = 'glide';
        else { tug.tug = 1; tug.nJ = 0; pl.gliders.push({ st: 'tow', kind: kind, tug: tug, id: i }); continue; }
      }
      if (st === 'landed') {
        var Zl = 200 + R() * 260;
        pl.gliders.push({ st: 'landed', kind: kind, s: AB_F / Zl, x: 640 + (R() - 0.5) * 900, yaw: (R() - 0.5) * 1.6, id: i });
        continue;
      }
      var near = st === 'near', Zg = near ? 95 : 190 + R() * 160, sg = AB_F / Zg, gdir = pl.dir, gv = side === 'axis' ? 26 : 30, sink = near ? 3 : (side === 'axis' ? 5.5 : 4.2);
      if (near) { var tcn = dur * 0.5, acn = 58; pl.gliders.push({ st: 'glide', kind: kind, s: sg, dir: gdir, tl: tcn + acn / sink, xl: 640 + gdir * sg * gv * acn / sink, sink: sink, v: gv, id: i, near: 1 }); }
      else pl.gliders.push({ st: 'glide', kind: kind, s: sg, dir: gdir, tl: dur * (0.45 + 0.45 * R()), xl: 640 + gdir * (R() - 0.2) * 420, sink: sink, v: gv, id: i, near: 0 });
    }
    /* canopy looks */
    var cols;
    if (supply) cols = ['#b5402f', '#d4a838', '#3f5f96', '#5b7a3a', '#d8d4c4', '#c46a2a'];
    else if (side === 'axis') cols = ['#d6d2c0', '#8f9580', '#c9c4ae'];
    else if (side === 'none') cols = ['#c8c4b0', '#8a8c76'];
    else cols = pl.ym && pl.ym.y >= 1944 ? ['#6e6a48', '#7b7656', '#cfc9b2'] : ['#cfc9b2', '#6e6a48'];
    pl.cols = cols;
    pl.cargo = side === 'axis' ? ['#b5402f', '#d4a838', '#5b7a3a'] : ['#b5402f', '#d4a838', '#3f5f96'];
    /* the hero jumpers: one close, a few nearer than the stream */
    pl.near = [];
    if (nC > 0) {
      pl.near.push({ s: 13 + R() * 2, x: 640 - pl.dir * (250 + R() * 120), tm: dur * 0.55, col: 0, hero: 1 });
      for (i = 0; i < Math.min(3, 1 + Math.floor(nC / 12)); i++) pl.near.push({ s: 6 + R() * 3, x: 640 + (R() - 0.5) * 1000, tm: dur * (0.15 + R() * 0.8), col: i + 1 });
    }
    C.abPlan = pl;
    return pl;
  }
  function abGY(pl, s) { return pl.hor + pl.camA * s; }
  function abY(pl, A, s) { return pl.hor - s * (A - pl.camA); }
  function abHz(pl, Z) { return Math.pow(clamp((Z - 160) / 5200, 0, 1), 0.62) * (pl.night ? 0.92 : 0.86); }

  /* ---------------- the land: rows of fields in true perspective ---------------- */
  function abFieldCols(pl) {
    var P = pl.P;
    if (pl.snow) return { f: ['#dfe7ee', '#d2dce6', '#e8eef2', '#c9d4de'], hedge: '#26302c', hedgeLit: '#5a6a68', ditch: '#9fb4c6', road: '#b8c2cc' };
    if (pl.ground === 'mountain') return { f: ['#9a8a5a', '#8a8450', '#a8956a', '#7f8a52', '#b09a6a'], hedge: '#4a5636', hedgeLit: '#93a06a', ditch: '#c9b88a', road: '#d6c49a' };
    if (pl.night) return { f: ['#26362a', '#2c3d2c', '#223226', '#30402c', '#28382f'], hedge: '#070b09', hedgeLit: mix(P.rim, '#2a3a2a', 0.55), ditch: mix(P.wTop, P.moon, 0.3), road: '#4a5248' };
    if (pl.dawn) return { f: ['#4a4a3a', '#53503c', '#463f38', '#5a5440', '#4e4a44'], hedge: '#1e1a1e', hedgeLit: mix(P.glow, '#6a5a4a', 0.4), ditch: mix(mix(P.hor, P.glow, 0.3), '#4a4a3a', 0.45), road: '#7a6a5a' };
    return { f: ['#5f7a3e', '#6d8646', '#7f8d4c', '#a39656', '#6b5c42', '#58743c'], hedge: '#26331f', hedgeLit: '#8a9a5a', ditch: mix(P.low, '#ffffff', 0.25), road: '#b6aa86' };
  }
  function abHedgeRow(c, pl, xs, y, s, hgt, cols, R, lit) {
    /* a hedgerow: overlapping crowns; a band with a lit crest when tiny */
    var r = 2.5 * s * hgt, hh = 5.6 * s * hgt, i, x, la = pl.night ? 0.3 : (pl.dawn ? 0.4 : 0.5);
    if (r < 1.4) {
      c.fillStyle = cols.hedge;
      c.beginPath(); c.moveTo(xs[0], y + 0.5);
      for (x = xs[0]; x <= xs[1]; x += Math.max(1.5, r * 2.2)) c.lineTo(x, y - hh * (0.75 + 0.5 * R()));
      c.lineTo(xs[1], y + 0.5); c.closePath(); c.fill();
      if (hh > 1.2) { c.fillStyle = rgba(lit, la); c.fillRect(xs[0], y - hh * 0.9, xs[1] - xs[0], Math.max(0.5, hh * 0.16)); }
      return;
    }
    var lx = pl.lx;
    for (x = xs[0]; x <= xs[1]; x += r * (1.0 + R() * 0.9)) {
      if (R() < 0.08) { x += r * 2; continue; }
      var big = R() < 0.08 ? 1.8 : 1, rr = r * (0.8 + R() * 0.5) * big, cy = y - hh * 0.5 * big - R() * r * 0.3;
      var ey = rr * (0.75 + R() * 0.2);
      c.fillStyle = rgba(lit, Math.min(1, la * 1.6));
      c.beginPath(); c.ellipse(x + lx * rr * 0.12, cy - ey * 0.14, rr * 0.96, ey, 0, PI * 1.05, PI * 1.95); c.fill();
      c.fillStyle = cols.hedge;
      c.beginPath(); c.ellipse(x, cy, rr, ey, 0, 0, TAU); c.fill();
      if (big > 1 && rr > 4) c.fillRect(x - rr * 0.07, cy, rr * 0.14, y - cy);
    }
    i = 0;
  }
  /* a farm building (gable to camera) at ground point */
  function abHouse(c, pl, x, y, s, R, cols, roof, wall) {
    var w = (7 + R() * 6) * s, h = (4 + R() * 1.5) * s, rh = (3.5 + R() * 2) * s, lxs = pl.lx > 0 ? 1 : -1;
    c.fillStyle = wall; c.fillRect(x - w / 2, y - h, w, h);
    c.fillStyle = mix(wall, '#000000', 0.35); c.fillRect(lxs > 0 ? x - w / 2 : x + w * 0.1, y - h, w * 0.4, h);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - w / 2 - s * 0.6, y - h); c.lineTo(x - w * 0.3, y - h - rh); c.lineTo(x + w * 0.3, y - h - rh); c.lineTo(x + w / 2 + s * 0.6, y - h); c.closePath(); c.fill();
    c.fillStyle = rgba(cols.hedgeLit, 0.5); c.fillRect(x - w * 0.3, y - h - rh, w * 0.6, Math.max(0.6, s * 0.4));
    if (pl.night && R() < 0.25 && s > 1.2) { c.fillStyle = rgba(pl.P.win, 0.55); c.fillRect(x - w * 0.15, y - h * 0.6, Math.max(1, s * 1.1), Math.max(1, s * 1.2)); }
  }
  function abChurch(c, pl, x, y, s, col, lit, fireSide) {
    var tw = 7 * s, th = 22 * s, sp = 16 * s, nw = 22 * s, nh = 11 * s, d = pl.lx > 0 ? 1 : -1;
    var nx0 = d > 0 ? x + tw / 2 - 1 : x - tw / 2 - nw + 1;
    c.fillStyle = col;
    c.fillRect(nx0, y - nh, nw, nh);
    c.beginPath(); c.moveTo(nx0, y - nh); c.lineTo(nx0 + s * 2, y - nh - 5 * s); c.lineTo(nx0 + nw - s * 2, y - nh - 5 * s); c.lineTo(nx0 + nw, y - nh); c.closePath(); c.fill();
    c.fillRect(x - tw / 2, y - th, tw, th);
    c.beginPath(); c.moveTo(x - tw / 2 - s * 0.6, y - th); c.lineTo(x, y - th - sp); c.lineTo(x + tw / 2 + s * 0.6, y - th); c.closePath(); c.fill();
    c.fillStyle = lit;
    c.fillRect(d > 0 ? x + tw / 2 - tw * 0.22 : x - tw / 2, y - th, tw * 0.22, th);
    c.beginPath(); c.moveTo(x, y - th - sp); c.lineTo(x + d * (tw / 2 + s * 0.6), y - th); c.lineTo(x + d * tw * 0.2, y - th); c.closePath(); c.fill();
    if (fireSide) {
      c.fillStyle = rgba('#ff8a3d', 0.55);
      c.fillRect(fireSide > 0 ? x + tw / 2 - tw * 0.3 : x - tw / 2, y - th * 0.7, tw * 0.3, th * 0.7);
    }
    c.fillStyle = rgba('#000000', 0.5); c.fillRect(x - tw * 0.12, y - th * 0.82, tw * 0.24, th * 0.12);
  }
  function abWindmill(c, x, y, s, col, lit, ang) {
    var h = 18 * s, w0 = 7 * s, w1 = 4 * s, i;
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x - w0 / 2, y); c.lineTo(x - w1 / 2, y - h); c.lineTo(x + w1 / 2, y - h); c.lineTo(x + w0 / 2, y); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(x, y - h, w1 * 0.62, w1 * 0.45, 0, PI, TAU); c.fill();
    c.fillStyle = lit; c.fillRect(x - w0 * 0.08, y - h * 0.9, w0 * 0.16, h * 0.9);
    c.strokeStyle = col; c.lineWidth = Math.max(0.8, s * 0.7);
    for (i = 0; i < 4; i++) {
      var a = ang + i * PI / 2, ex = x + Math.cos(a) * 12 * s, ey = y - h + Math.sin(a) * 12 * s;
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(ex, ey); c.stroke();
      c.fillStyle = rgba(col, 0.65);
      c.save(); c.translate(x, y - h); c.rotate(a); c.fillRect(3 * s, 0, 9 * s, 2.2 * s); c.restore();
    }
  }
  /* an olive tree / pine / poplar */
  function abTree(c, x, y, h, kind, dark, lit, lx, R) {
    var i;
    if (kind === 'poplar') {
      c.fillStyle = dark; c.beginPath(); c.ellipse(x, y - h * 0.52, h * 0.085, h * 0.48, 0, 0, TAU); c.fill();
      c.fillStyle = lit; c.beginPath(); c.ellipse(x + lx * h * 0.03, y - h * 0.6, h * 0.035, h * 0.32, 0, 0, TAU); c.fill();
      return;
    }
    if (kind === 'pine') {
      c.fillStyle = dark; c.beginPath(); c.moveTo(x, y - h);
      for (i = 0; i <= 5; i++) { var yy = y - h + h * 0.9 * i / 5, ww = h * (0.06 + 0.22 * i / 5); c.lineTo(x + ww, yy + h * 0.06); c.lineTo(x + ww * 0.5, yy + h * 0.04); }
      for (i = 5; i >= 0; i--) { var y2 = y - h + h * 0.9 * i / 5, w2 = h * (0.06 + 0.22 * i / 5); c.lineTo(x - w2 * 0.5, y2 + h * 0.04); c.lineTo(x - w2, y2 + h * 0.06); }
      c.closePath(); c.fill();
      c.fillStyle = lit; c.fillRect(x + (lx > 0 ? 0 : -h * 0.05), y - h * 0.85, h * 0.05, h * 0.6);
      return;
    }
    /* round crown (olive, oak): trunk, crown lumps, lit lumps */
    c.fillStyle = dark; c.fillRect(x - h * 0.04, y - h * 0.45, h * 0.08, h * 0.45);
    for (i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + (R() - 0.5) * h * 0.55, y - h * (0.6 + R() * 0.25), h * (0.2 + R() * 0.12), h * (0.15 + R() * 0.08), 0, 0, TAU); c.fill(); }
    c.fillStyle = lit;
    for (i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x + lx * h * 0.15 + (R() - 0.5) * h * 0.3, y - h * (0.75 + R() * 0.12), h * (0.1 + R() * 0.06), h * 0.07, 0, 0, TAU); c.fill(); }
  }
  /* paint the land between depths z0 (near) and z1 (far) */
  function abLand(c, pl, env, z0, z1, part) {
    var P = pl.P, R = rng(pl.sd * 11 + (part === 'far' ? 3 : (part === 'mid' ? 5 : 7))), cols = abFieldCols(pl), i, j;
    var rows = [], z = z0, boc = pl.ground === 'bocage';
    while (z < z1) { var zn = Math.min(z1, z * (boc ? 1.32 + R() * 0.4 : 1.15 + R() * 0.25) + (boc ? 40 : 10)); rows.push([z, zn]); z = zn; }
    var lit = cols.hedgeLit, mtn = pl.ground === 'mountain';
    for (j = rows.length - 1; j >= 0; j--) {
      var za = rows[j][0], zb = rows[j][1], sa = AB_F / za, sb = AB_F / zb, ya = abGY(pl, sa), yb = abGY(pl, sb);
      var hz = abHz(pl, (za + zb) / 2), half = 1.16 * zb + 60, X = -half - R() * 80;
      var fw = pl.ground === 'bocage' ? 55 : (mtn ? 70 : 110);
      var bounds = [];
      while (X < half) { var w = fw * (0.6 + R() * 1.4); bounds.push(X); X += w; }
      bounds.push(X);
      for (i = 0; i < bounds.length - 1; i++) {
        var xa0 = 640 + bounds[i] * sa, xa1 = 640 + bounds[i + 1] * sa, xb0 = 640 + bounds[i] * sb, xb1 = 640 + bounds[i + 1] * sb;
        if (Math.max(xa1, xb1) < XL - 10 || Math.min(xa0, xb0) > XR + 10) continue;
        var fc = cols.f[Math.floor(R() * cols.f.length)];
        if (pl.ground === 'bocage' && pl.night && za > 700 && za < 1900 && R() < 0.45) fc = mix(P.wTop, P.moon, 0.18 + R() * 0.1);
        c.fillStyle = mix(fc, P.haze, hz);
        c.beginPath(); c.moveTo(xa0, ya); c.lineTo(xa1, ya); c.lineTo(xb1, yb); c.lineTo(xb0, yb); c.closePath(); c.fill();
        /* furrows / orchard dots on near fields */
        if (sa > 1.3 && R() < 0.4) {
          c.strokeStyle = rgba(R() < 0.5 ? '#000000' : lit, 0.12); c.lineWidth = Math.max(0.5, sa * 0.3);
          c.beginPath();
          for (var f = 0.15; f < 1; f += 0.18) { var yy = lerp(ya, yb, f), xx0 = lerp(xa0, xb0, f), xx1 = lerp(xa1, xb1, f); c.moveTo(xx0 + 2, yy); c.lineTo(xx1 - 2, yy); }
          c.stroke();
        }
        if ((pl.ground === 'bocage' || mtn) && sa > 0.9 && R() < 0.3) {
          var nt = mtn ? 10 : 6, q;
          for (q = 0; q < nt; q++) { var u = R(), v = R(), tx = lerp(lerp(xa0, xa1, u), lerp(xb0, xb1, u), v), ty = lerp(ya, yb, v), ts = lerp(sa, sb, v);
            abTree(c, tx, ty, 6 * ts, 'round', mix(cols.hedge, P.haze, hz), mix(lit, P.haze, hz), pl.lx, R); }
        }
        /* receding hedges or ditches along the field sides */
        if (i > 0 && (pl.ground === 'bocage' ? R() < 0.75 : R() < 0.4)) {
          if ((pl.ground === 'bocage' || mtn) && part !== 'near') {
            var nst = Math.max(2, Math.ceil((ya - yb) / Math.max(1.5, 3 * sa))), q2;
            for (q2 = nst; q2 >= 0; q2--) {
              var fz = za + (zb - za) * q2 / nst, sz = AB_F / fz, px = 640 + bounds[i] * sz, py = abGY(pl, sz);
              abHedgeRow(c, pl, [px - 2.5 * sz, px + 2.5 * sz], py, sz, mtn ? 0.6 : 1, { hedge: mix(cols.hedge, P.haze, hz) }, R, mix(lit, P.haze, hz));
            }
          } else if (part !== 'near') {
            c.strokeStyle = rgba(mix(cols.ditch, P.haze, hz * 0.6), 0.75); c.lineWidth = Math.max(0.6, Math.min(3, 1.4 * sa));
            c.beginPath(); c.moveTo(xa0, ya); c.lineTo(xb0, yb); c.stroke();
          }
        }
      }
      /* the near boundary of the row: hedgerow, tree row, ditch or terrace wall */
      var hr = R(), xs = [XL - 20, XR + 20];
      if (part === 'near' && j < rows.length - 1) { /* our own field: no hedge across it */ }
      else if (pl.ground === 'bocage' || (pl.ground === 'fields' && hr < 0.32) || (mtn && hr < 0.45) || (pl.ground === 'river' && hr < 0.4)) {
        abHedgeRow(c, pl, xs, ya, sa, pl.ground === 'bocage' ? 1.15 : (mtn ? 0.5 : 0.9), { hedge: mix(cols.hedge, P.haze, hz) }, R, mix(lit, P.haze, hz));
      } else if (!mtn) {
        c.strokeStyle = rgba(mix(cols.ditch, P.haze, hz * 0.5), 0.8); c.lineWidth = Math.max(0.6, Math.min(3, 1.2 * sa));
        c.beginPath(); c.moveTo(XL, ya); c.lineTo(XR, ya); c.stroke();
        if (pl.ground === 'fields' && !pl.snow && R() < 0.3 && sa > 0.4 && sa < 1.5) {
          var px0 = 640 + (R() - 0.5) * 1400, plen = (200 + R() * 500) * sa;
          for (var xp = px0; xp < px0 + plen; xp += 11 * sa * (1 + R() * 0.8)) abTree(c, xp, ya, 19 * sa, 'poplar', mix(cols.hedge, P.haze, hz), mix(lit, P.haze, hz), pl.lx, R);
        }
      } else {
        c.strokeStyle = rgba(mix('#d8c8a0', P.haze, hz), 0.6); c.lineWidth = Math.max(0.6, 1.0 * sa);
        c.beginPath(); c.moveTo(XL, ya); c.lineTo(XR, ya); c.stroke();
      }
      /* farms, a village now and then */
      if (sa > 0.5 && sa < 3 && R() < (pl.ground === 'bocage' ? 0.35 : 0.25)) {
        var hx0 = 640 + (R() - 0.5) * 1300, nh = 1 + Math.floor(R() * 3), q3;
        var roof = pl.snow ? '#e6eef4' : (pl.ground === 'fields' ? '#7a3a2a' : (mtn ? '#e2dccb' : '#3a3c42')), wall = mtn ? '#d8d0bc' : (pl.night ? '#2a2e30' : '#8a7a62');
        for (q3 = 0; q3 < nh; q3++) abHouse(c, pl, hx0 + q3 * 14 * sa, ya - 1, sa, R, cols, mix(roof, P.haze, hz), mix(wall, P.haze, hz));
      }
      /* forest blocks in winter, olive groves on the plain */
      if (pl.snow && R() < 0.45) {
        var fx0 = 640 + (R() - 0.5) * 1600, fwid = (60 + R() * 160) * sa, q4;
        for (q4 = 0; q4 < fwid / Math.max(1.5, 2.5 * sa); q4++) abTree(c, fx0 + q4 * 2.5 * sa * (0.8 + R() * 0.4), ya - R() * 2, (11 + R() * 6) * sa, 'pine', mix('#1c2824', P.haze, hz), mix('#5a6a66', P.haze, hz), pl.lx, R);
      }
    }
    i = j = 0;
  }
  /* the river band (crossing the view) and the far bank */
  function abRiver(c, pl, za, zb, R) {
    var P = pl.P, k, n = 60, top = [], bot = [];
    for (k = 0; k <= n; k++) {
      var u = k / n, z1 = za + 50 * Math.sin(u * 5 + pl.sd) , z2 = zb + 40 * Math.sin(u * 4 + 1 + pl.sd);
      var s1 = AB_F / z1, s2 = AB_F / z2, X1 = (XL - 40 + u * (FW + 80) - 640) / s1, X2 = (XL - 40 + u * (FW + 80) - 640) / s2;
      bot.push([640 + X1 * s1, abGY(pl, s1)]); top.push([640 + X2 * s2, abGY(pl, s2)]);
    }
    var y0 = top[30][1], y1 = bot[30][1];
    c.fillStyle = vgrad(c, y0 - 4, y1 + 4, [0, mix(P.hor, P.haze, 0.3), 1, mix(P.low, P.mid, 0.4)]);
    c.beginPath(); c.moveTo(bot[0][0], bot[0][1]);
    for (k = 1; k <= n; k++) c.lineTo(bot[k][0], bot[k][1]);
    for (k = n; k >= 0; k--) c.lineTo(top[k][0], top[k][1]);
    c.closePath(); c.fill();
    /* glitter under the key light, broken in strokes */
    c.strokeStyle = rgba(pl.night ? P.moon : (pl.dawn ? P.glow : '#fffaf0'), pl.night ? 0.45 : 0.55); c.lineWidth = 1;
    c.beginPath();
    for (k = 0; k < 140; k++) {
      var gx = lerp(XL, XR, R()), gy = lerp(y0 + 2, y1 - 1, R()), d = Math.abs(gx - pl.sunX) / 500;
      if (R() > 1 - d * 0.8) continue;
      var gl = (4 + R() * 16) * (1 - d * 0.5);
      c.moveTo(gx, gy); c.lineTo(gx + gl, gy);
    }
    c.stroke();
    /* banks: a dark lip and the far bank's reflection */
    c.strokeStyle = rgba(P.near, 0.6); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(top[0][0], top[0][1]); for (k = 1; k <= n; k++) c.lineTo(top[k][0], top[k][1]); c.stroke();
    c.strokeStyle = rgba(mix(P.rim, '#ffffff', 0.3), 0.35); c.lineWidth = 1;
    c.beginPath(); c.moveTo(bot[0][0], bot[0][1] - 0.5); for (k = 1; k <= n; k++) c.lineTo(bot[k][0], bot[k][1] - 0.5); c.stroke();
    return { y0: y0, y1: y1 };
  }
  /* the fort on the plateau: concrete cupolas and casemates (Eben-Emael) */
  function abFort(c, pl, R) {
    var P = pl.P, k, conc = pl.dawn ? '#6a6062' : '#7a7a74', dk2 = mix(conc, P.near, 0.6), lt2 = mix(conc, P.key, 0.45);
    for (k = 0; k < 7; k++) {
      var Z = 180 + R() * 330, s = AB_F / Z, x = 640 + (R() - 0.5) * 1200, y = abGY(pl, s), w = (6 + R() * 6) * s, h = (2 + R() * 1.5) * s;
      if (R() < 0.5) {
        c.fillStyle = dk2; c.beginPath(); c.ellipse(x, y, w * 0.6, h, 0, PI, TAU); c.fill();
        c.fillStyle = lt2; c.beginPath(); c.ellipse(x + pl.lx * w * 0.2, y - h * 0.35, w * 0.35, h * 0.55, 0, PI, TAU); c.fill();
        c.fillStyle = rgba('#000000', 0.6); c.fillRect(x - w * 0.25, y - h * 0.45, w * 0.5, Math.max(0.6, h * 0.12));
      } else {
        c.fillStyle = dk2; c.fillRect(x - w, y - h * 1.2, w * 2, h * 1.2);
        c.fillStyle = lt2; c.fillRect(x - w, y - h * 1.2, w * 2, Math.max(0.7, h * 0.22));
        c.fillStyle = rgba('#000000', 0.7); c.fillRect(x - w * 0.6, y - h * 0.8, w * 0.35, h * 0.3); c.fillRect(x + w * 0.2, y - h * 0.8, w * 0.35, h * 0.3);
      }
    }
  }
  /* a ridged mountain profile: peaks and saddles, tapering at the ends */
  function abRidge(x, x0, x1, amp, j, sd) {
    var e = Math.min(1, (x - x0) / 260, (x1 - x) / 260), u = x / (230 - j * 45), f = (x - x0) / Math.max(1, x1 - x0);
    e *= 0.45 + 0.55 * Math.pow(Math.sin(PI * clamp(f * 0.9 + 0.05 + (hash(sd + j) - 0.5) * 0.3, 0, 1)), 0.8);
    var r = 1 - Math.abs(2 * fbm(u, sd + j * 9, 4) - 1), r2 = 1 - Math.abs(2 * fbm(u * 2.3, sd + j * 13, 3) - 1);
    return amp * Math.sqrt(Math.max(0, e)) * (0.25 + 0.6 * r * r + 0.2 * r2);
  }
  /* mountains and sea behind the horizon (Crete, the Aegean) */
  function abMountains(c, pl, R) {
    var P = pl.P, j, x, hor = pl.hor, side = pl.dir, snowCap = pl.crete;
    var seaTop = mix(P.hor, P.haze, 0.2), seaBot = mix(P.mid, '#1f4a66', pl.day ? 0.35 : 0.1);
    c.fillStyle = vgrad(c, hor, hor + 120, [0, pl.day ? mix(seaTop, '#6a9ab0', 0.4) : seaTop, 1, seaBot]); c.fillRect(XL, hor, FW, 140);
    c.strokeStyle = rgba(pl.night ? P.moon : '#fff6e0', 0.35); c.lineWidth = 1; c.beginPath();
    for (j = 0; j < 90; j++) { var gx = lerp(XL, XR, R()), gy = hor + 2 + Math.pow(R(), 1.6) * 60; c.moveTo(gx, gy); c.lineTo(gx + 3 + R() * 14, gy); }
    c.stroke();
    for (j = 0; j < 3; j++) {
      var base = hor + 6 + j * 10, amp = [150, 95, 55][j], col = mix(mix(P.far, '#5a6a8a', 0.2), P.haze, 0.62 - j * 0.2), x0 = side > 0 ? XL - 40 : XL + 380, x1 = side > 0 ? XR - 380 : XR + 40;
      c.fillStyle = col;
      c.beginPath(); c.moveTo(x0, base + 30);
      for (x = x0; x <= x1; x += 8) {
        c.lineTo(x, base - abRidge(x, x0, x1, amp, j, pl.sd));
      }
      c.lineTo(x1, base + 30); c.closePath(); c.fill();
      if (j === 0 && snowCap) {
        c.save();
        c.beginPath(); c.moveTo(x0, base + 30);
        for (x = x0; x <= x1; x += 8) c.lineTo(x, base - abRidge(x, x0, x1, amp, j, pl.sd));
        c.lineTo(x1, base + 30); c.closePath(); c.clip();
        c.fillStyle = rgba(mix('#f4f2ec', P.haze, 0.3), 0.9);
        c.beginPath(); c.moveTo(x0, base - amp * 2);
        for (x = x0; x <= x1; x += 6) c.lineTo(x, base - amp * (0.74 + 0.1 * fbm(x / 22, pl.sd + 4, 3)));
        c.lineTo(x1, base - amp * 2); c.closePath(); c.fill();
        c.restore();
      }
      /* sunlit faces */
      c.fillStyle = rgba(pl.key, 0.12 + j * 0.04);
      c.beginPath(); c.moveTo(x0, base + 30);
      for (x = x0; x <= x1; x += 8) { var h3 = abRidge(x, x0, x1, amp, j, pl.sd); c.lineTo(x + pl.lx * 7, base - h3 + 5); }
      c.lineTo(x1, base + 30); c.closePath(); c.fill();
    }
  }
  /* the far sprite: sky + clouds-free backdrop + distant land (one layer) */
  function abBackdrop(g, env, pl) {
    var P = pl.P, gl = [];
    if (pl.night) gl.push({ x: pl.sunX, y: 110, rx: 560, ry: 330, c: P.rim, a: 0.16 });
    if (pl.dawn) { gl.push({ x: pl.sunX, y: pl.hor, rx: 900, ry: 260, c: P.glow, a: 0.75 }); gl.push({ x: pl.sunX, y: pl.hor - 10, rx: 260, ry: 90, c: '#fff0d0', a: 0.5 }); }
    if (pl.day) gl.push({ x: pl.sunX, y: 20, rx: 760, ry: 360, c: P.glow, a: 0.35 });
    if (pl.haze) gl.push({ x: 640, y: pl.hor, rx: 1100, ry: 160, c: '#9a7a5a', a: 0.55 });
    if (pl.fire) gl.push({ x: pl.fireX, y: pl.hor, rx: 420, ry: 140, c: '#ff7a32', a: 0.4 });
    return sprite(g, env, 'abBack', FW, YB - YT, function (c) {
      c.translate(-XL, -YT);
      paintSky(c, P, { hor: pl.hor, seed: pl.sd, stars: pl.night ? 0.8 : 0, glows: gl, moon: pl.night ? { x: pl.sunX, y: 92, r: 21 } : null });
      var R = rng(pl.sd * 3 + 1);
      if (pl.ground === 'mountain') abMountains(c, pl, R);
      else {
        /* the far horizon: hazy woods, spires, a windmill in Holland */
        var hz = abHz(pl, 5000), x, yb = pl.hor;
        c.fillStyle = mix(abFieldCols(pl).hedge, P.haze, Math.min(0.9, hz + 0.05));
        c.beginPath(); c.moveTo(XL, yb + 3);
        for (x = XL; x <= XR; x += 5) c.lineTo(x, yb - 1.5 - 3.5 * fbm(x / 40, pl.sd + 2, 3) - 4 * sstep(0.45, 0.75, fbm(x / 260, pl.sd, 2)) * fbm(x / 18, pl.sd + 5, 2));
        c.lineTo(XR, yb + 3); c.closePath(); c.fill();
        for (var k = 0; k < 4; k++) {
          var sx = XL + 200 + R() * (FW - 400), sc = 0.5 + R() * 0.3;
          if (pl.ground === 'fields' && !pl.snow && k === 1) abWindmill(c, sx, yb, sc * 1.4, mix('#2a2a2a', P.haze, hz), mix('#6a6a6a', P.haze, hz), R() * 3);
          else abChurch(c, pl, sx, yb + 1, sc, mix('#2a2c30', P.haze, hz), mix(pl.key, P.haze, hz + 0.1), 0);
        }
      }
      if (pl.ground !== 'mountain') {
        c.fillStyle = mix(abFieldCols(pl).f[0], P.haze, 0.85); c.fillRect(XL, pl.hor + 2, FW, YB - pl.hor);
        abLand(c, pl, env, 1500, 12000, 'far');
      } else { c.fillStyle = mix(abFieldCols(pl).f[0], P.haze, 0.5); c.fillRect(XL, pl.hor + 140, FW, YB - pl.hor); }
      /* horizon haze */
      c.fillStyle = vgrad(c, pl.hor - 40, pl.hor + 30, [0, rgba(P.haze, 0), 0.6, rgba(pl.haze ? '#8a7a66' : P.haze, pl.haze ? 0.6 : 0.42), 1, rgba(P.haze, 0)]);
      c.fillRect(XL, pl.hor - 40, FW, 70);
    }, 0.75);
  }
  function abMid(g, env, pl) {
    return sprite(g, env, 'abMid', FW, YB - pl.hor + 60, function (c) {
      c.translate(-XL, -(pl.hor - 60));
      var R = rng(pl.sd * 7 + 2), P = pl.P;
      if (pl.ground === 'mountain') {
        /* the coastal plain begins at the shore line */
        var sh = abGY(pl, AB_F / 1400), x;
        c.fillStyle = mix(abFieldCols(pl).f[0], P.haze, 0.5);
        c.beginPath(); c.moveTo(XL, YB);
        for (x = XL; x <= XR; x += 10) c.lineTo(x, sh - 3 - 10 * fbm(x / 140, pl.sd + 5, 3) + (pl.dir > 0 ? (XR - x) : (x - XL)) * -0.03);
        c.lineTo(XR, YB); c.closePath(); c.fill();
        c.strokeStyle = rgba('#f4efe0', 0.5); c.lineWidth = 1.2; c.beginPath();
        for (x = XL; x <= XR; x += 10) { var yy = sh - 3 - 10 * fbm(x / 140, pl.sd + 5, 3) + (pl.dir > 0 ? (XR - x) : (x - XL)) * -0.03; if (x === XL) c.moveTo(x, yy); else c.lineTo(x, yy); }
        c.stroke();
      }
      abLand(c, pl, env, 240, pl.ground === 'mountain' ? 1400 : 1500, 'mid');
      if (pl.ground === 'river') pl.river = abRiver(c, pl, 520, 760, R);
      if (pl.fort) abFort(c, pl, R);
      if (pl.ground === 'bocage') {
        var cs = AB_F / 400;
        abChurch(c, pl, pl.fireX - pl.dir * 40, abGY(pl, cs), cs, mix('#121618', P.haze, 0.2), mix(pl.key, P.haze, 0.25), pl.fire ? pl.dir : 0);
      }
      if (pl.ground === 'mountain' && !pl.crete) {
        for (var k = 0; k < 3; k++) { var ws = AB_F / (700 + k * 120); abWindmill(c, 640 - pl.dir * (300 - k * 60), abGY(pl, ws) - 2, ws, mix('#efe8d8', P.haze, 0.3), '#fffaf0', 0.4 + k); }
      }
      /* parachutes on the ground from earlier waves */
      if (pl.nC > 0) {
        for (var q = 0; q < 10 + pl.nC; q++) {
          var Z = 260 + R() * 1000, s = AB_F / Z, px = 640 + (R() - 0.5) * 1500, py = abGY(pl, s), cl = pl.cols[Math.floor(R() * pl.cols.length)];
          c.fillStyle = mix(mix(cl, pl.key, pl.night ? 0.2 : 0.35), P.haze, abHz(pl, Z));
          c.beginPath(); c.ellipse(px, py - s * 0.6, 4.2 * s, 1.4 * s, (R() - 0.5) * 0.3, 0, TAU); c.fill();
        }
      }
    }, 0.8);
  }
  function abNear(g, env, pl) {
    return sprite(g, env, 'abNear', FW, YB - pl.hor + 200, function (c) {
      c.translate(-XL, -(pl.hor - 200));
      var R = rng(pl.sd * 5 + 9), P = pl.P, cols = abFieldCols(pl), k;
      abLand(c, pl, env, 92, 240, 'near');
      /* the crest we stand on: dark turf, grass tufts catching the light */
      var dark = pl.snow ? '#9fb0c0' : mix(cols.hedge, '#000000', pl.night ? 0.35 : 0.1), lit = mix(cols.hedgeLit, pl.key, 0.3), x;
      c.fillStyle = dark;
      c.beginPath(); c.moveTo(XL, YB);
      for (x = XL; x <= XR; x += 12) c.lineTo(x, YB - 46 - 22 * fbm(x / 320, pl.sd + 31, 3) - (pl.dir > 0 ? (x - XL) : (XR - x)) * 0.025);
      c.lineTo(XR, YB); c.closePath(); c.fill();
      c.strokeStyle = rgba(lit, pl.night ? 0.3 : 0.45); c.lineWidth = 1; c.beginPath();
      for (k = 0; k < 160; k++) {
        var gx = XL + R() * FW, gy = YB - 46 - 22 * fbm(gx / 320, pl.sd + 31, 3) - (pl.dir > 0 ? (gx - XL) : (XR - gx)) * 0.025 + 2 + R() * 4, gh = 3 + R() * 6;
        c.moveTo(gx, gy); c.quadraticCurveTo(gx + pl.lx * 2, gy - gh * 0.6, gx + pl.lx * 3 + (R() - 0.5) * 4, gy - gh);
      }
      c.stroke();

    }, 0.7);
  }

  /* ---------------- parachutes ---------------- */
  /* the canopy look for a colour index; view 1 = seen from below */
  function abLook(pl, ci, cargo) {
    var P = pl.P, base = cargo ? pl.cargo[ci % pl.cargo.length] : pl.cols[ci % pl.cols.length];
    if (pl.supply) base = pl.cols[ci % pl.cols.length];
    var key = pl.key, lit, shd, inn, rim = pl.rimC;
    if (pl.night) { lit = mix(mix(base, P.moon, 0.38), '#000000', 0.12); shd = mix(base, P.near, 0.68); inn = mix(base, P.near, 0.55); if (pl.fire) inn = mix(inn, '#ff7a32', 0.1); }
    else if (pl.dawn) { lit = mix(base, key, 0.5); shd = mix(base, P.mid, 0.55); inn = mix(base, key, 0.2); }
    else { lit = mix(base, '#fffbec', 0.32); shd = mix(base, mix(P.mid, P.low, 0.5), 0.42); inn = mix(base, P.low, 0.22); }
    return { lit: lit, shd: shd, inn: inn, rim: rim, line: pl.night ? mix(P.near, P.rim, 0.25) : mix(P.near, base, 0.3), man: mix(P.near, '#22261c', 0.3), manLit: mix(rim, key, 0.3) };
  }
  /* paint one parachute with its load into c at (0,0) = hem centre, canopy radius R */
  function abPaintChute(c, pl, lk, R, view, load) {
    var dh = R * 0.66, ry = view ? R * 0.26 : R * 0.1, lx = pl.lx, i, n = 9;
    var conf = R * 1.55, manY = conf + R * 0.12;
    /* suspension lines */
    c.strokeStyle = rgba(lk.line, 0.85); c.lineWidth = Math.max(0.35, R * 0.012);
    c.beginPath();
    for (i = 0; i <= n; i++) { var a = PI * i / n, hx2 = -Math.cos(a) * R * 0.97; c.moveTo(hx2, Math.sin(a) * ry * 0.9); c.lineTo(load === 'axis' ? R * 0.05 : 0, conf); }
    c.stroke();
    /* dome: outer surface (two tones split by the light), scalloped hem */
    function dome() {
      c.beginPath(); c.moveTo(-R, 0);
      c.bezierCurveTo(-R * 1.02, -dh * 0.75, -R * 0.62, -dh * 1.04, 0, -dh * 1.04);
      c.bezierCurveTo(R * 0.62, -dh * 1.04, R * 1.02, -dh * 0.75, R, 0);
      for (i = n; i > 0; i--) { var a0 = PI * i / n, a1 = PI * (i - 1) / n, x0 = -Math.cos(a0) * R, x1 = -Math.cos(a1) * R, y0 = Math.sin(a0) * ry, y1 = Math.sin(a1) * ry, mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + R * 0.05; c.quadraticCurveTo(mx, my, x1, y1); }
      c.closePath();
    }
    dome(); c.fillStyle = lk.shd; c.fill();
    c.save(); dome(); c.clip();
    c.fillStyle = lk.lit;
    c.beginPath(); c.moveTo(lx * R * 1.2, -dh * 1.2); c.lineTo(lx * R * 1.2, R * 0.4); c.lineTo(lx * R * 0.18, R * 0.4);
    c.bezierCurveTo(lx * R * 0.05, -dh * 0.3, lx * -R * 0.25, -dh * 0.8, lx * -R * 0.1, -dh * 1.2); c.closePath(); c.fill();
    if (pl.ly < -0.5) { c.fillStyle = rgba(lk.lit, 0.55); c.beginPath(); c.ellipse(lx * R * 0.2, -dh * 0.95, R * 0.75, dh * 0.3, 0, 0, TAU); c.fill(); }
    /* gores */
    c.strokeStyle = rgba('#000000', 0.18); c.lineWidth = Math.max(0.3, R * 0.012);
    c.beginPath();
    for (i = 1; i < n; i++) { var gx = -Math.cos(PI * i / n) * R; c.moveTo(gx * 0.12, -dh * 1.02); c.quadraticCurveTo(gx * 0.85, -dh * 0.75, gx, Math.sin(PI * i / n) * ry); }
    c.stroke();
    /* the inside seen through the mouth: translucent, glowing on the lit side */
    if (view) {
      c.fillStyle = lk.inn;
      c.beginPath(); c.ellipse(0, 0, R * 0.98, ry, 0, 0, TAU); c.fill();
      c.fillStyle = rgba(lk.lit, pl.night ? 0.25 : 0.4);
      c.beginPath(); c.ellipse(lx * R * 0.45, ry * 0.15, R * 0.45, ry * 0.75, 0, 0, TAU); c.fill();
      c.strokeStyle = rgba('#000000', 0.2); c.beginPath();
      for (i = 1; i < n; i++) { var gx2 = -Math.cos(PI * i / n) * R * 0.95; c.moveTo(gx2, Math.sin(PI * i / n) * ry * 0.95); c.lineTo(gx2 * 0.3, -ry * 0.9); }
      c.stroke();
    }
    c.restore();
    /* rim light on the side toward the light */
    c.strokeStyle = rgba(lk.rim, pl.night ? 0.85 : 0.7); c.lineWidth = Math.max(0.5, R * 0.035);
    c.beginPath();
    if (lx > 0) { c.moveTo(R * 0.05, -dh * 1.04); c.bezierCurveTo(R * 0.62, -dh * 1.04, R * 1.02, -dh * 0.75, R, 0); }
    else { c.moveTo(-R * 0.05, -dh * 1.04); c.bezierCurveTo(-R * 0.62, -dh * 1.04, -R * 1.02, -dh * 0.75, -R, 0); }
    c.stroke();
    /* the load */
    c.save(); c.translate(0, manY);
    var u = R * 0.6;
    if (load === 'cargo') {
      c.strokeStyle = rgba(lk.line, 0.9); c.lineWidth = Math.max(0.4, R * 0.015);
      c.beginPath(); c.moveTo(0, -R * 0.12); c.lineTo(-u * 0.14, u * 0.05); c.moveTo(0, -R * 0.12); c.lineTo(u * 0.14, u * 0.05); c.stroke();
      c.fillStyle = lk.man; c.fillRect(-u * 0.16, u * 0.05, u * 0.32, u * 0.42);
      c.fillStyle = rgba(lk.manLit, 0.8); c.fillRect(lx > 0 ? u * 0.1 : -u * 0.16, u * 0.05, u * 0.06, u * 0.42);
      c.fillStyle = rgba('#000000', 0.4); c.fillRect(-u * 0.16, u * 0.2, u * 0.32, u * 0.04);
    } else if (load === 'axis') {
      /* hanging forward in the harness, rimless helmet, knees drawn up */
      c.rotate(-0.55 * (pl.dir));
      c.fillStyle = lk.man;
      c.beginPath(); c.ellipse(0, u * 0.08, u * 0.1, u * 0.085, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-u * 0.1, u * 0.16); c.lineTo(u * 0.1, u * 0.16); c.lineTo(u * 0.09, u * 0.5); c.lineTo(-u * 0.09, u * 0.5); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-u * 0.08, u * 0.48); c.lineTo(u * 0.08, u * 0.48); c.lineTo(u * 0.2, u * 0.68); c.lineTo(u * 0.05, u * 0.86); c.lineTo(-u * 0.04, u * 0.84); c.lineTo(u * 0.06, u * 0.68); c.closePath(); c.fill();
      c.fillRect(-u * 0.2, u * 0.2, u * 0.1, u * 0.24);
      c.fillStyle = rgba(lk.manLit, 0.85); c.fillRect(lx > 0 ? u * 0.06 : -u * 0.1, u * 0.16, u * 0.04, u * 0.32);
    } else {
      /* hanging upright: helmet, arms up on the risers, legs together, a leg bag below */
      c.strokeStyle = rgba(lk.line, 0.9); c.lineWidth = Math.max(0.45, R * 0.02);
      c.beginPath(); c.moveTo(0, -R * 0.12); c.lineTo(-u * 0.13, u * 0.17); c.moveTo(0, -R * 0.12); c.lineTo(u * 0.13, u * 0.17); c.stroke();
      c.fillStyle = lk.man;
      c.beginPath(); c.ellipse(0, u * 0.07, u * 0.095, u * 0.08, 0, PI, TAU); c.fill();
      c.fillRect(-u * 0.12, u * 0.06, u * 0.24, u * 0.025);
      c.beginPath(); c.ellipse(0, u * 0.12, u * 0.06, u * 0.06, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-u * 0.12, u * 0.18); c.lineTo(u * 0.12, u * 0.18); c.lineTo(u * 0.1, u * 0.5); c.lineTo(-u * 0.1, u * 0.5); c.closePath(); c.fill();
      c.lineWidth = Math.max(0.6, u * 0.05); c.strokeStyle = lk.man;
      c.beginPath(); c.moveTo(-u * 0.11, u * 0.2); c.lineTo(-u * 0.14, u * 0.02); c.moveTo(u * 0.11, u * 0.2); c.lineTo(u * 0.14, u * 0.02); c.stroke();
      c.beginPath(); c.moveTo(-u * 0.09, u * 0.49); c.lineTo(u * 0.09, u * 0.49); c.lineTo(u * 0.08, u * 0.86); c.lineTo(-u * 0.08, u * 0.86); c.closePath(); c.fill();
      c.fillStyle = rgba(lk.manLit, 0.85); c.fillRect(lx > 0 ? u * 0.07 : -u * 0.11, u * 0.18, u * 0.04, u * 0.66);
      c.fillStyle = rgba('#c8bea0', 0.35); c.fillRect(-u * 0.07, u * 0.22, u * 0.14, u * 0.09);
      c.strokeStyle = rgba(lk.line, 0.8); c.lineWidth = Math.max(0.3, R * 0.01);
      c.beginPath(); c.moveTo(0, u * 0.86); c.lineTo(0, u * 1.08); c.stroke();
      c.fillStyle = lk.man; c.fillRect(-u * 0.07, u * 1.08, u * 0.14, u * 0.2);
    }
    c.restore();
  }
  function abChuteSprite(g, env, pl, ci, view, load, big) {
    var R = big ? 96 : 34, key = 'abC' + ci + view + load + (big ? 'B' : '');
    return sprite(g, env, key, R * 2.5, R * 3.4, function (c) {
      c.translate(R * 1.25, R * 0.9);
      abPaintChute(c, pl, abLook(pl, ci, load === 'cargo'), R, view, load);
    }, big ? 1 : 0.95);
  }
  /* draw a chute: x, y = hem centre; r = canopy radius px; open 0..1, crumple 0..1 */
  function abChute(g, env, pl, x, y, r, ci, view, load, sway, open, crumple, alpha) {
    var big = r > 44, sp = abChuteSprite(g, env, pl, ci, view, load, big), R = big ? 96 : 34, k = r / R;
    g.save(); g.translate(x, y);
    if (alpha < 1) g.globalAlpha = alpha;
    var sx = 1, sy = 1;
    if (open < 1) { var o = sstep(0, 1, open); sx = lerp(0.18, 1, o) + Math.sin(o * PI) * 0.18; sy = lerp(1.9, 1, o) - Math.sin(o * PI) * 0.12; }
    if (crumple > 0) { sx = 1 + crumple * 0.5; sy = 1 - crumple * 0.82; g.translate(0, crumple * r * 1.4); }
    g.rotate(sway);
    g.scale(k * sx, k * sy);
    g.drawImage(sp.c, -R * 1.25, -R * 0.9, sp.w, sp.h);
    g.restore();
  }

  /* ---------------- the stream, the sticks, the gliders ---------------- */
  function abPlaneAt(pl, P0, tm) {
    var x = 640 + pl.dir * P0.s * (pl.V * (tm - P0.tc) - P0.back);
    return { x: x, y: abY(pl, P0.A, P0.s) + Math.sin(tm * 0.9 + P0.ph) * 0.25 * P0.s, span: P0.s * (AB_SPAN[pl.tKind] || 29) * 1.2 };
  }
  /* every jumper of every stick, at time tm */
  function abJumpers(pl, env, tm) {
    var out = [], i, j, sd = pl.sd;
    for (i = 0; i < pl.planes.length; i++) {
      var P0 = pl.planes[i];
      if (!P0.nJ) continue;
      /* time this plane's door reaches the drop zone (screen x) */
      var dzA = 640 - pl.dir * (420 - 560 * h2(sd + 3, i));
      var tdz = P0.tc + ((dzA - 640) * pl.dir / P0.s + P0.back) / pl.V, gap = pl.supply ? 0.35 : 0.6;
      for (j = 0; j < P0.nJ; j++) {
        var te = tdz + j * gap, dt = tm - te;
        if (dt < 0) continue;
        var fallM = dt < 1.25 ? 4.9 * dt * dt : 7.66 + 5.3 * (dt - 1.25), alt = P0.A - 6 - fallM;
        var landT = alt < 0 ? (P0.A - 6 - 7.66) / 5.3 + 1.25 : -1;
        var s = P0.s, xe = 640 + pl.dir * s * (pl.V * (te - P0.tc) - P0.back - 0.25 * (AB_SPAN[pl.tKind] || 29));
        var dd = Math.min(dt, landT > 0 ? landT : dt);
        var x = xe + pl.dir * s * pl.V * 0.85 * (1 - Math.exp(-dd / 0.85)) + pl.wind * s * dd + Math.sin(i * 3.1 + j) * s * 6;
        var y = abY(pl, Math.max(0, alt), s);
        var crumple = landT > 0 ? clamp((dt - landT) / 1.4, 0, 1) : 0;
        if (crumple >= 1 && dt - landT > 30) continue;
        var cargo = pl.supply || (pl.side === 'axis' && (j % 4 === 3));
        out.push({ x: x, y: y, s: s, dt: dt, open: clamp((dt - 0.7) / 0.55, 0, 1), crumple: crumple, ci: (i + j) % 3, cargo: cargo, k: i * 31 + j });
      }
    }
    return out;
  }
  function abSway(tq, k, s) { return Math.sin(tq * (1.3 + 0.2 * h2(k, 1)) + k) * 0.07 + Math.sin(tq * 0.6 + k * 2) * 0.03; }

  SC.airborne = function (g, t, p, env) {
    p = p || {};
    var pl = abPlan(p, env), P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), C = store(env), i, k;
    if (!C.abDeck) {
      C.abDeck = cloudDeck(g, env, 'ab', P, { mode: pl.night ? 'night' : P.mode, lx: pl.lx, ly: pl.ly, y0: 0, y1: pl.hor - 150, seed: pl.sd, dense: pl.snow ? 0.15 : (pl.day ? 0.45 : 0.6), glowX: pl.sunX });
    }
    /* backdrop: sky, distant land; the clouds; nearer land */
    g.save(); plx(g, cam, 0.12); put(g, abBackdrop(g, env, pl), XL, YT); g.restore();
    drawDeck(g, cam, C.abDeck, tm);
    pf(g, null);
    /* searchlights by night, from beyond the hedges */
    if (pl.night && pl.flak) {
      g.save(); plx(g, cam, 0.3);
      for (i = 0; i < 2; i++) searchlight(g, 640 + (i ? 1 : -1) * (220 + 160 * h2(pl.sd, i)), pl.hor + 6, (i ? 1 : -1) * (14 + Math.sin(tm * 0.25 + i * 2) * 9), 620, { w: 34, a: 0.17, col: '#dfe9f4' });
      g.restore();
    }
    /* the far lane of the stream, small, with its tiny sticks */
    var jl = abJumpers(pl, env, tm), far = [], mid = [], nearL = [];
    for (i = 0; i < jl.length; i++) { var J = jl[i]; if (J.s < 0.9) far.push(J); else if (J.s < 3.2) mid.push(J); else nearL.push(J); }
    var flakTone = pl.night ? '#ffcf8a' : '#2a2a2c';
    g.save(); plx(g, cam, 0.3);
    abDrawPlanes(g, env, pl, tm, tq, 0, 0.9);
    abDrawTiny(g, pl, far, tq);
    g.restore();
    g.save(); plx(g, cam, 0.5); put(g, abMid(g, env, pl), XL, pl.hor - 60); g.restore();
    pf(g, 'land');
    /* fire beside the church; flak and tracers */
    g.save(); plx(g, cam, 0.5);
    if (pl.fire) {
      var fs = AB_F / 400, fx = pl.fireX, fy = abGY(pl, fs);
      fireGlow(g, env, fx, fy - 10, 160, '#ff7a32', 0.5, 1);
      g.fillStyle = '#0c0a0a'; g.fillRect(fx - 7 * fs, fy - 6 * fs, 14 * fs, 6 * fs);
      g.beginPath(); g.moveTo(fx - 8 * fs, fy - 6 * fs); g.lineTo(fx - 3 * fs, fy - 10 * fs); g.lineTo(fx + 1 * fs, fy - 7 * fs); g.lineTo(fx + 8 * fs, fy - 6 * fs); g.closePath(); g.fill();
      fire(g, fx, fy - 5 * fs, 13 * fs, 13 * fs, { t: tq, seed: 3 });
      var SL = smokeLayerBegin(g, env, 'ab', 0.34);
      smokeColumn(SL.g, env, fx, fy - 8 * fs, 280, { w0: 30, w1: 190, wind: pl.wind > 0 ? 0.7 : -0.7, time: tm, rate: 0.03, seed: pl.sd + 3, n: 16, dark: mix(P.cloud, '#120c0a', 0.5), lit: '#ff8a3d', top: mix(P.cloudLit, P.cloud, 0.5), litH: 0.5, topA: 0.3 });
      smokeLayerEnd(g, SL, 0.7);
    }
    if (pl.haze) {
      var SH = smokeLayerBegin(g, env, 'abh', 0.3);
      for (i = 0; i < 3; i++) smokeColumn(SH.g, env, 200 + i * 420 + h2(pl.sd, i) * 80, pl.hor + 8, 150, { w0: 60, w1: 260, wind: 1.2 * pl.dir, time: tm + i * 4, rate: 0.025, seed: pl.sd + 9 + i, n: 9, dark: '#5a4e44', lit: '#9a7a5a', top: '#b0a08a', litH: 0.2, topA: 0.4 });
      smokeLayerEnd(g, SH, 0.5);
    }
    if (pl.snow && pl.flak) {
      var SS = smokeLayerBegin(g, env, 'abs', 0.3);
      smokeColumn(SS.g, env, 640 - pl.dir * 420, pl.hor + 4, 170, { w0: 30, w1: 140, wind: 0.6, time: tm, rate: 0.03, seed: pl.sd + 4, n: 10, dark: '#3a3c40', lit: '#6a6a6a', top: '#c8ccd0', litH: 0.1, topA: 0.4 });
      smokeLayerEnd(g, SS, 0.8);
    }
    g.restore();
    if (pl.flak) abFlak(g, env, pl, tm, tq, cam);
    /* the middle lanes, their sticks, gliders */
    g.save(); plx(g, cam, 0.62);
    abDrawPlanes(g, env, pl, tm, tq, 0.9, 3.2);
    mid.sort(function (a, b) { return a.s - b.s; });
    for (i = 0; i < mid.length; i++) abJumper(g, env, pl, mid[i], tq);
    abGliders(g, env, pl, tm, tq, 0, 6);
    g.restore();
    pf(g, 'stream');
    g.save(); plx(g, cam, 0.8); put(g, abNear(g, env, pl), XL, pl.hor - 200); g.restore();
    /* the low pass and its stick; near jumpers; the near glider */
    g.save(); plx(g, cam, 0.9);
    abDrawPlanes(g, env, pl, tm, tq, 3.2, 99);
    nearL.sort(function (a, b) { return a.s - b.s; });
    for (i = 0; i < nearL.length; i++) abJumper(g, env, pl, nearL[i], tq);
    abGliders(g, env, pl, tm, tq, 6, 99);
    g.restore();
    g.save(); plx(g, cam, 1.15);
    for (k = 0; k < pl.near.length; k++) {
      var N = pl.near[k], vy = 5.3 * N.s, ny = 300 + vy * (tm - N.tm), nr = 4.25 * 1.15 * N.s;
      if (ny < -nr * 4 || ny > YB + nr) continue;
      abChute(g, env, pl, N.x + pl.wind * 0.35 * N.s * (tm - N.tm), ny, nr, N.col, 1, pl.supply ? 'cargo' : (pl.side === 'axis' ? 'axis' : 'man'), abSway(tq, k + 40, N.s), 1, 0, 1);
    }
    g.restore();
    pf(g, 'near');
  };
  SC.airborne.mood = function (p) { return skyMood(p || {}, 'night'); };

  function abDrawPlanes(g, env, pl, tm, tq, s0, s1) {
    var i, list = [];
    for (i = 0; i < pl.planes.length; i++) { var P0 = pl.planes[i]; if (P0.s >= s0 && P0.s < s1) list.push(P0); }
    list.sort(function (a, b) { return a.s - b.s; });
    for (i = 0; i < list.length; i++) {
      var P0 = list[i], q = abPlaneAt(pl, P0, tm);
      if (q.x < XL - q.span || q.x > XR + q.span) continue;
      var hz = clamp(0.5 - P0.s * 0.18, 0, 0.45), L = pl.aL;
      if (hz > 0.05) { L = copyObj(pl.aL); L.dark = mix(L.dark, pl.P.haze, hz); L.amb = mix(L.amb, pl.P.haze, hz); L.key = mix(L.key, pl.P.haze, hz * 0.6); L.id = pl.aL.id + 'h' + Math.round(hz * 10); }
      var el = clamp(Math.atan2(pl.hor - q.y, 700), 0, 0.4);
      aero(g, env, q.x, q.y, q.span, { kind: pl.tKind, yaw: pl.dir > 0 ? 0.32 : PI - 0.32, pitch: 0.02, roll: -pl.dir * Math.round((0.05 + el * 0.3) * 40) / 40, light: L, t: tq + P0.ph, cache: 1 });
      if (pl.night && q.span > 30) {
        /* exhaust glow under the nacelles */
        g.save(); g.globalCompositeOperation = 'lighter';
        disc(g, q.x - pl.dir * q.span * 0.05, q.y + q.span * 0.02, Math.max(1, q.span * 0.012), rgba('#ff9a4a', 0.5));
        g.restore();
      }
      if (P0.tug) {
        var gs = P0.s, gx = q.x - pl.dir * gs * 95, gy = q.y + gs * 7;
        g.strokeStyle = rgba(pl.P.near, 0.65); g.lineWidth = Math.max(0.6, gs * 0.25);
        g.beginPath(); g.moveTo(q.x - pl.dir * q.span * 0.33, q.y); g.quadraticCurveTo((q.x + gx) / 2, Math.max(q.y, gy) + gs * 5, gx + pl.dir * gs * 12, gy); g.stroke();
        var gk = 'horsa';
        for (var k = 0; k < pl.gliders.length; k++) if (pl.gliders[k].tug === P0) gk = pl.gliders[k].kind;
        aero(g, env, gx, gy, gs * (AB_SPAN[gk] || 27) * 1.2, { kind: gk, yaw: pl.dir > 0 ? 0.32 : PI - 0.32, pitch: 0.02, roll: -pl.dir * Math.round((0.05 + el * 0.3) * 40) / 40, light: L, t: 0, cache: 1 });
      }
    }
  }
  /* tiny far chutes, batched */
  function abDrawTiny(g, pl, list, tq) {
    if (!list.length) return;
    var i, lk = abLook(pl, 0, false), lk2 = abLook(pl, 1, false);
    g.fillStyle = lk.shd; g.beginPath();
    for (i = 0; i < list.length; i++) { var J = list[i], r = 4.9 * J.s * (J.open < 1 ? 0.5 + J.open * 0.5 : 1) * (1 - J.crumple * 0.5); if (J.dt < 0.7) continue; g.moveTo(J.x + r, J.y); g.ellipse(J.x, J.y, r, r * (0.66 - J.crumple * 0.5), 0, PI, TAU); }
    g.fill();
    g.fillStyle = lk.lit; g.beginPath();
    for (i = 0; i < list.length; i++) { var J2 = list[i], r2 = 4.9 * J2.s; if (J2.dt < 0.9 || J2.crumple > 0.5) continue; g.moveTo(J2.x + pl.lx * r2 * 0.4 + r2 * 0.55, J2.y - r2 * 0.25); g.ellipse(J2.x + pl.lx * r2 * 0.4, J2.y - r2 * 0.25, r2 * 0.55, r2 * 0.4, 0, PI, TAU); }
    g.fill();
    g.fillStyle = lk.man; g.beginPath();
    for (i = 0; i < list.length; i++) { var J3 = list[i]; if (J3.crumple > 0.3) continue; g.rect(J3.x - 0.5, J3.y + 4.9 * J3.s * (J3.dt < 0.7 ? 0 : 1.5), 1, Math.max(1, J3.s * 1.6)); }
    g.fill();
    i = lk2;
  }
  function abJumper(g, env, pl, J, tq) {
    var r = 4.25 * 1.15 * J.s, load = J.cargo ? 'cargo' : (pl.side === 'axis' ? 'axis' : 'man');
    if (J.dt < 0.7) {
      /* leaving the door: a falling figure trailing its static line and bag */
      g.fillStyle = abLook(pl, 0, false).man;
      g.fillRect(J.x - J.s * 0.5, J.y + r * 0.3, J.s * 1, J.s * 2.2);
      g.strokeStyle = rgba(abLook(pl, J.ci, J.cargo).lit, 0.7); g.lineWidth = Math.max(0.6, J.s * 0.5);
      g.beginPath(); g.moveTo(J.x, J.y + r * 0.3); g.lineTo(J.x - pl.dir * J.s * 2, J.y - r * 0.5 * J.dt * 2); g.stroke();
      return;
    }
    if (r < 2.2) { abDrawTiny(g, pl, [J], tq); return; }
    abChute(g, env, pl, J.x, J.y, r, J.ci, J.y < pl.hor - 20 ? 1 : 0, load, abSway(tq, J.k, J.s) * (1 - J.crumple), J.open, J.crumple, 1);
  }
  function abGliders(g, env, pl, tm, tq, s0, s1) {
    var i;
    for (i = 0; i < pl.gliders.length; i++) {
      var G = pl.gliders[i];
      if (G.st === 'tow' || !(G.s >= s0 && G.s < s1)) continue;
      var span = G.s * (AB_SPAN[G.kind] || 25) * 1.2, x, y, pitch = 0, yaw;
      if (G.st === 'landed') {
        x = G.x; y = abGY(pl, G.s) - span * 0.06;
        g.fillStyle = rgba('#000000', 0.3); g.beginPath(); g.ellipse(x, y + span * 0.05, span * 0.45, span * 0.05, 0, 0, TAU); g.fill();
        aero(g, env, x, y, span, { kind: G.kind, yaw: G.yaw, pitch: 0, roll: 0.12, light: pl.aL, t: 0, cache: 1 });
        continue;
      }
      var dtl = G.tl - tm, alt;
      if (dtl > 0) { alt = dtl * G.sink; x = G.xl - G.dir * G.s * G.v * dtl; pitch = alt < 10 ? -0.02 : -0.13; }
      else { var u = Math.min(1, -dtl / 2.6); alt = 0; x = G.xl + G.dir * G.s * G.v * 1.3 * (1 - (1 - u) * (1 - u)); pitch = 0.03; }
      y = abY(pl, alt + 1.5, G.s);
      if (x < XL - span || x > XR + span || y < YT - span) continue;
      yaw = G.dir > 0 ? (G.near ? 0.45 : 0.3) : PI - (G.near ? 0.45 : 0.3);
      var el = clamp(Math.atan2(pl.hor - y, 700), -0.3, 0.4);
      aero(g, env, x, y, span, { kind: G.kind, yaw: yaw, pitch: pitch, roll: -G.dir * Math.round((0.04 + el * 0.3) * 20) / 20, light: pl.aL, t: 0, cache: 1 });
      if (dtl < 0 && dtl > -2.6) {
        var dsp = puffSet(g, env, pl.snow ? '#c8d0d8' : mix(pl.P.ground, '#8a7a5a', 0.4), pl.key, pl.key), a = 1 + dtl / 2.6;
        g.globalAlpha = 0.5 * a; g.drawImage(dsp[i % dsp.length].d, x - G.dir * span * 0.3 - span * 0.25, y - span * 0.08, span * 0.5, span * 0.18); g.globalAlpha = 1;
      }
    }
  }
  /* flak: bursts among the stream, tracers hosing up from behind the hedges */
  function abFlak(g, env, pl, tm, tq, cam) {
    var P = pl.P, dur = durOf(env), night = pl.night, i;
    g.save(); plx(g, cam, 0.45);
    var set = puffSet(g, env, night ? '#1c1a1e' : '#1a1a1c', night ? '#ff8a3d' : '#5a5a5c', night ? mix(P.cloudLit, '#1c1a1e', 0.5) : '#6a6a6a');
    var gsp = glowSprite(g, env, '#ffb060');
    events(5 + pl.flak * 4, dur, night ? 2.6 : 4.5, pl.sd + 77, tm, function (j, age) {
      var x = 120 + h2(pl.sd + j, 1) * 1040, y = 60 + h2(pl.sd + j, 2) * (pl.hor - 160), r = 12 + h2(j, 3) * 10, sp = set[pmod(j, set.length)];
      var rr = r * (0.6 + Math.sqrt(age) * 0.9), a = (1 - age) * (night ? 0.75 : 0.85);
      if (age < 0.06) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, gsp, x, y, r * 2.4, 1 - age / 0.06); g.restore(); }
      g.globalAlpha = a; g.drawImage(sp.d, x - rr, y - rr * 0.9, rr * 2, rr * 1.8);
      if (night && age < 0.3) { g.globalAlpha = a * (1 - age / 0.3); g.drawImage(sp.l, x - rr, y - rr * 0.9, rr * 2, rr * 1.8); }
      g.globalAlpha = 1;
    });
    g.restore();
    /* tracer streams: bursts of glowing rounds, arcing as the gun traverses */
    if (pl.day) return;
    g.save(); plx(g, cam, 0.55);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    var guns = 2 + pl.flak * 2, cols = night ? ['#ffb050', '#ff6a3a'] : ['#fff0c8', '#ffd8a0'];
    for (var c2 = 0; c2 < 2; c2++) {
      var core = new Path2D(), any = false;
      for (i = c2; i < guns; i += 2) {
        var gx = 640 + (h2(pl.sd + i, 9) - 0.5) * 1300, gs = AB_F / (300 + h2(pl.sd + i, 4) * 900), gy = abGY(pl, gs) - 5 * gs;
        var per = 3.2 + h2(i, 5) * 2, ph = h2(i, 6), base = (h2(i, 7) - 0.5) * 0.9, k;
        for (k = 0; k < 15; k++) {
          var age = (k + fract(tm * 14)) / 14, tf = tm - age;
          if (fract(tf / per + ph) > 0.5) continue;
          var fa = base + 0.25 * Math.sin(tf * 0.7 + i);
          var d = age * 760, px = gx + Math.sin(fa) * d, py = gy - Math.cos(fa) * d + age * age * 70, ln = 34 + gs * 4;
          if (py < -40) continue;
          core.moveTo(px, py); core.lineTo(px - Math.sin(fa) * ln, py + Math.cos(fa) * ln);
          any = true;
        }
      }
      if (!any) continue;
      g.strokeStyle = rgba(cols[c2], night ? 0.22 : 0.12); g.lineWidth = night ? 6 : 4; g.stroke(core);
      g.strokeStyle = rgba(cols[c2], night ? 0.95 : 0.55); g.lineWidth = night ? 1.8 : 1.4; g.stroke(core);
    }
    g.restore();
  }

  /* ------------------------------------------------------------------
     12. NAVAL — war at sea
     p: ships, types [warship·carrier·uboat·liner·cargo·small], skyMode,
        moon, flash, sink, sinkIdx, burnIdx, ice, little, convoy, planes
     ------------------------------------------------------------------ */
  AERO.sbd = { fus: [[0.44, 0.03, 0.03, 0], [0.4, 0.04, 0.036, 0], [0.3, 0.046, 0.034, 0.004], [0.1, 0.048, 0.032, 0.008], [-0.1, 0.04, 0.026, 0.008], [-0.28, 0.022, 0.014, 0.01], [-0.38, 0.008, 0.006, 0.012]],
    wing: { x: 0.18, c0: 0.22, c1: 0.1, xt: 0.13, b: 0.5, dih: 6, y: -0.03, round: 1 }, ht: { x: -0.3, c0: 0.09, c1: 0.05, b: 0.15, y: 0.01, xt: -0.33 },
    vt: [{ x: -0.27, c0: 0.12, c1: 0.06, h: 0.12, xt: -0.34, z: 0 }], eng: [], prop: [0.45, 0.14], can: [0.08, 0.26, 0.03], col: '#5f6d74', und: '#b8bec0', marks: 'us' };
  AERO.val = { fus: [[0.4, 0.034, 0.034, 0], [0.36, 0.044, 0.042, 0], [0.26, 0.046, 0.036, 0.004], [0.08, 0.046, 0.032, 0.008], [-0.1, 0.038, 0.026, 0.01], [-0.28, 0.02, 0.014, 0.012], [-0.36, 0.008, 0.006, 0.014]],
    wing: { x: 0.18, c0: 0.22, c1: 0.0, xt: 0.12, b: 0.5, dih: 6, y: -0.03, ell: 1 }, ht: { x: -0.29, c0: 0.09, c1: 0.03, b: 0.15, y: 0.01, xt: -0.32, ell: 1 },
    vt: [{ x: -0.26, c0: 0.12, c1: 0.06, h: 0.12, xt: -0.33, z: 0 }], eng: [], prop: [0.41, 0.14], can: [0.08, 0.24, 0.028], col: '#8c8c78', und: '#b0b09c', marks: 'jp', spats: 1 };
  AERO.val.wing.gull = [0.16, 6];

  var NAV_KIND = { warship: 'battleship', battleship: 'battleship', cruiser: 'cruiser', destroyer: 'destroyer', carrier: 'carrier', uboat: 'uboat',
                   submarine: 'uboat', liner: 'liner', cargo: 'liberty', liberty: 'liberty', merchant: 'liberty', tanker: 'tanker', small: 'small', lcvp: 'lcvp', mtb: 'mtb' };
  function navalPlan(p, env) {
    var C = store(env);
    if (C.navPlan) return C.navPlan;
    var sd = seedOf(env), R = rng(sd * 13 + 5), convoy = flag01(p.convoy, false), little = flag01(p.little, false), ice = flag01(p.ice, false);
    var types = [], a = arr(p.types), i;
    for (i = 0; i < a.length; i++) if (typeof a[i] === 'string') types.push(a[i]);
    if (!types.length) types = convoy ? ['cargo', 'cargo', 'warship', 'cargo'] : (little ? ['small'] : ['warship', 'warship', 'cargo']);
    var n = inum(p.ships, convoy ? 12 : (little ? 11 : Math.max(types.length, 3)), 1, 24);
    var P = scheme(p, env, ice ? 'day' : 'day');
    var night = P.night || P.mode === 'red';
    var pl = { P: P, sd: sd, convoy: convoy, little: little, shore: p.shore !== false, ice: ice, night: night, moon: flag01(p.moon, night && P.mode === 'night'),
      flash: flag01(p.flash, false), hor: 292, dir: R() < 0.5 ? 1 : -1, ships: [], types: types };
    var sink = p.sink;
    pl.sinkIdx = inum(p.sinkIdx, 0, 0, n - 1);
    pl.sink = sink === true ? 1 : num(sink, 0) > 0 ? 1 : 0;
    var bi = arr(p.burnIdx), burn = {};
    for (i = 0; i < bi.length; i++) if (typeof bi[i] === 'number') burn[bi[i]] = 1;
    if (p.burnIdx === true) burn[0] = 1;
    /* places at depth d: waterline y and length */
    var hor = pl.hor, Yn = 530, Ln = 760;
    function place(d, xo) { return { y: hor + (Yn - hor) / d, len: Ln / d, x: 640 + xo / d, d: d }; }
    var wIdx = 0;
    for (i = 0; i < n; i++) {
      var ty = types[i % types.length], kind = NAV_KIND[ty] || 'destroyer', q;
      if (ty === 'warship') { kind = ['battleship', 'cruiser', 'destroyer', 'destroyer'][wIdx % 4]; wIdx++; }
      if (convoy) {
        var row = Math.floor(i / 3), colI = i % 3;
        q = place(2.2 + row * 1.6 + R() * 0.3, (colI - 1) * 880 + (R() - 0.5) * 120 - pl.dir * 200);
        if (i % 5 === 4) kind = 'destroyer';
        else if (ty === 'warship' && kind !== 'destroyer') kind = 'liberty';
      } else if (little) {
        q = place(1.25 + i * 0.55 + R() * 0.4, (R() - 0.5) * 1500);
        kind = i % 4 === 3 ? 'destroyer' : 'small';
      } else {
        q = i === 0 ? place(1.7 + R() * 0.3, pl.dir * -260) : place(2.6 + (i - 1) * 1.4 + R() * 0.8, (R() - 0.5) * 1400);
      }
      if (kind === 'uboat' && i === 0) q = place(1.35, pl.dir * -240);
      if (kind === 'small' || kind === 'mtb' || kind === 'lcvp') q.len *= kind === 'small' ? 0.32 : 0.25;
      else if (kind === 'destroyer') q.len *= 0.62;
      else if (kind === 'cruiser') q.len *= 0.8;
      else if (kind === 'uboat') q.len *= 0.55;
      q.kind = kind; q.i = i; q.face = little ? -pl.dir : pl.dir; q.burn = !!burn[i]; q.speed = kind === 'uboat' ? 0.3 : 0.5;
      pl.ships.push(q);
    }
    pl.ships.sort(function (s1, s2) { return s2.d - s1.d; });
    var pk = typeof p.planes === 'string' ? p.planes : '';
    pl.nPlanes = pk ? 3 : inum(p.planes, 0, 0, 8);
    if (p.planes === true) pl.nPlanes = 3;
    pl.planeKind = AERO[pk] ? pk : (types.indexOf('carrier') >= 0 ? 'sbd' : (types.indexOf('uboat') >= 0 ? 'swordfish' : 'ju87'));
    pl.lx = pl.moon ? 0.2 : (P.mode === 'dawn' || P.mode === 'dusk' ? 0.8 * pl.dir : -0.5);
    pl.ly = pl.moon ? -0.9 : (P.mode === 'dawn' || P.mode === 'dusk' ? -0.35 : -0.85);
    pl.lightX = pl.moon ? 640 + pl.dir * 260 : (P.mode === 'dawn' || P.mode === 'dusk' ? (pl.lx > 0 ? 1050 : 230) : 420);
    pl.aL = { lx: pl.lx, ly: pl.ly, key: P.key, dark: P.near, amb: P.mid, rim: lt(P.rim, 0.2), id: 'n' + P.mode };
    C.navPlan = pl;
    return pl;
  }

  SC.naval = function (g, t, p, env) {
    p = p || {};
    var pl = navalPlan(p, env), P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), C = store(env), i, s;
    var LLib = libLight(env, 'naval', P, { x: pl.lx, y: pl.ly, k: pl.night ? 0.22 : 0.45, key: pl.moon ? mix(P.moon, P.rim, 0.4) : P.key, back: P.rim, bk: 0.55, dark: pl.night ? '#04060b' : undefined });
    if (!C.navSky) {
      var gl = [];
      if (pl.moon) gl.push({ x: pl.lightX, y: 110, rx: 520, ry: 300, c: P.rim, a: 0.16 });
      if (P.mode === 'dawn' || P.mode === 'dusk') gl.push({ x: pl.lightX, y: pl.hor, rx: 760, ry: 200, c: P.glow, a: 0.6 });
      if (pl.ice) gl.push({ x: pl.lightX + 300, y: pl.hor + 4, rx: 900, ry: 120, c: '#f0b08a', a: 0.35 });
      if (!pl.night && P.mode === 'day') gl.push({ x: pl.lightX, y: 80, rx: 700, ry: 300, c: P.glow, a: 0.3 });
      C.navSky = skyLayer(g, env, P, { hor: pl.hor + 10, seed: pl.sd, stars: pl.night ? 0.9 : 0, glows: gl, key: 'nav',
        moon: pl.moon ? { x: pl.lightX, y: 104, r: 20 } : null });
      C.navDeck = cloudDeck(g, env, 'nav', P, { mode: P.mode, lx: pl.lx, ly: pl.ly, y0: 20, y1: 250, seed: pl.sd, dense: pl.ice ? 0.8 : 0.55, storm: pl.ice, glowX: pl.lightX });
    }
    pf(g, null);
    g.save(); plx(g, cam, 0.03); drawSkyLayer(g, C.navSky); g.restore();
    drawDeck(g, cam, C.navDeck, tm);
    /* Dunkirk: the burning shore on the horizon under its pall of smoke */
    if (pl.little && pl.shore) navalShore(g, env, pl, cam, tm, tq);
    /* star shells hang over a night action */
    if (pl.flash && pl.night) {
      g.save(); plx(g, cam, 0.15);
      for (i = 0; i < 3; i++) {
        var sx = 300 + i * 330 + Math.sin(i * 2) * 60, sy = 90 + fract(tm * 0.02 + i * 0.3) * 60;
        lglow(g, sx, sy, 90, '#fff1c8', 0.35); disc(g, sx, sy, 2.4, '#fffbe8');
      }
      g.restore();
    }
    pf(g, 'sky');
    /* the sea */
    g.save(); plx(g, cam, 0.5);
    seaPaint(g, env, 'nav', { hor: pl.hor, y1: YB + 30, P: P, lx: pl.lightX, glint: pl.moon ? 0.8 : (P.mode === 'dawn' || P.mode === 'dusk' ? 0.9 : 0.35),
      chop: pl.ice ? 0.75 : 0.45, wind: pl.dir * 0.7, seed: pl.sd, ice: pl.ice, key: pl.moon ? P.moon : P.key });
    g.restore();
    if (pl.ice || P.mode === 'day') { g.save(); plx(g, cam, 0.3); fog(g, pl.hor + 6, 40, { t: tm, col: P.haze, a: pl.ice ? 0.5 : 0.3, seed: pl.sd }); g.restore(); }
    pf(g, 'sea');
    /* ships, far to near */
    for (i = 0; i < pl.ships.length; i++) navalShip(g, env, pl, pl.ships[i], cam, LLib, tm, tq, dur);
    pf(g, 'ships');
    /* aircraft attacking */
    if (pl.nPlanes) navalPlanes(g, env, pl, cam, tm, tq, dur);
    /* the foreground swell */
    g.save(); plx(g, cam, 1.35);
    seaSwell(g, env, { P: P, y: YB - 4, amp: pl.ice ? 30 : 22, speed: 0.7, key: pl.moon ? P.moon : P.key });
    if (pl.ice) snow(g, { t: tm, n: lowQ(env) ? 100 : 200, size: 2, wind: 0.6, col: '#eef3f7', a: 0.8, seed: pl.sd });
    g.restore();
    pf(g, 'fg');
  };
  SC.naval.mood = function (p) {
    p = p || {};
    if (p.skyMode) { var m = skyMood(p, 'day'); return m === 'day' ? (p.ice ? 'snow' : 'sea') : m; }
    if (p.ice) return 'snow';
    return 'sea';
  };

  function navalShore(g, env, pl, cam, tm, tq) {
    var P = pl.P, C = store(env);
    g.save(); plx(g, cam, 0.12);
    if (!C.navShore) C.navShore = sprite(g, env, 'navShore', FW, 60, function (c) {
      c.translate(-XL, -(pl.hor - 40));
      var R = rng(pl.sd + 3), x;
      c.fillStyle = mix(P.far, P.haze, 0.3);
      c.beginPath(); c.moveTo(XL, pl.hor + 2);
      for (x = XL; x <= XR; x += 20) c.lineTo(x, pl.hor - 4 - R() * 6 - (Math.abs(x - 800) < 300 ? 8 + R() * 10 : 0));
      c.lineTo(XR, pl.hor + 2); c.closePath(); c.fill();
    }, 0.6);
    put(g, C.navShore, XL, pl.hor - 40);
    fireGlow(g, env, 800, pl.hor - 6, 180, '#ff8a3d', 0.35, 1);
    var SL = smokeLayerBegin(g, env, 'navpall', 0.26);
    smokeColumn(SL.g, env, 760, pl.hor - 8, 330, { w0: 70, w1: 520, wind: -0.9, time: tm, rate: 0.03, seed: pl.sd + 9, n: 16,
      dark: '#171414', lit: '#ff8a3d', top: mix(P.cloud, P.haze, 0.3), a: 0.95, litH: 0.18, topA: 0.25 });
    smokeColumn(SL.g, env, 900, pl.hor - 8, 280, { w0: 50, w1: 380, wind: -1, time: tm + 7, rate: 0.03, seed: pl.sd + 19, n: 12,
      dark: '#1b1716', lit: '#ff8a3d', top: mix(P.cloud, P.haze, 0.3), a: 0.9, litH: 0.18, topA: 0.25 });
    smokeLayerEnd(g, SL);
    g.restore();
  }

  function navalShip(g, env, pl, s, cam, LLib, tm, tq, dur) {
    var P = pl.P, f = 0.3 + 0.9 / s.d, haze = clamp((s.d - 1.5) / 9, 0, 0.75), L = s.d > 2.2 ? hazedL(env, 'nh' + Math.round(haze * 10), LLib, haze) : LLib;
    var sinkF = (pl.sink && s.i === pl.sinkIdx) ? clamp((tq / dur - 0.08) / 0.85, 0, 1) : 0;
    var bob = Math.sin(tq * 1.1 + s.i) * 1.2 / s.d;
    g.save(); plx(g, cam, f);
    var x = s.x + s.face * tm * (s.kind === 'small' ? 7 : 3) / s.d, y = s.y + bob;
    /* reflection of fire / lights in the water under the ship */
    if (s.burn) {
      g.save(); g.globalCompositeOperation = 'lighter';
      var gs = glowSprite(g, env, '#ff8a3d');
      glow(g, gs, x, y - s.len * 0.05, s.len * 0.55, 0.35 * (0.85 + 0.15 * Math.sin(tq * 7 + s.i)));
      g.restore();
      var k;
      for (k = 0; k < 8; k++) {
        var ry = y + 4 + k * 5, rw = s.len * (0.18 + h2(k, Math.floor(tq * 6)) * 0.2);
        g.fillStyle = rgba('#ffb060', 0.28 * (1 - k / 8)); g.fillRect(x - rw / 2 + Math.sin(k + tq * 3) * 4, ry, rw, 1.6);
      }
    }
    ship(g, x, y, s.len, { kind: s.kind, face: s.face, light: L, t: tq, wake: sinkF > 0 ? 0 : s.speed, sink: sinkF, burn: 0,
      smoke: 0, fire: pl.flash && (s.kind === 'battleship' || s.kind === 'cruiser') ? navalGunFire(tm, s.i) : 0, lights: 0, reflect: !pl.ice && P.mode !== 'day' });
    if (s.burn) {
      var fk, deck = s.kind === 'carrier' ? 0.075 : (s.kind === 'uboat' ? 0.03 : 0.055);
      for (fk = 0; fk < 3; fk++) fire(g, x + (fk - 1) * s.len * 0.22 + s.face * s.len * 0.05, y - s.len * deck + sinkF * 8, s.len * (0.14 - fk * 0.02), s.len * (0.1 + (fk % 2) * 0.05), { t: tq, seed: s.i * 7 + fk, i: 0.85, glow: false });
    }
    if (s.kind !== 'small' && s.kind !== 'uboat' && sinkF === 0 && s.d < 3.5) bowWave(g, x, y, s.len, s.face, s.speed, mix('#e6eef2', P.cloudLit, 0.3), tq);
    /* smoke from a burning ship: a heavy leaning column lit from below */
    if (s.burn || sinkF > 0.1) {
      var SL = smokeLayerBegin(g, env, 'nav' + s.i, 0.3);
      smokeColumn(SL.g, env, x + s.face * s.len * 0.05, y - s.len * 0.08, s.len * 1.1 + 120, { w0: s.len * 0.12, w1: s.len * 0.7 + 60, wind: -pl.dir * 0.7, time: tm, rate: 0.045,
        seed: pl.sd + s.i * 3, n: 15, dark: mix(P.near, '#221c1a', 0.4), lit: '#ff9a4a', top: mix(P.cloud, P.haze, 0.35), a: 0.88, litH: 0.3, topA: 0.3 });
      smokeLayerEnd(g, SL);
    }
    /* broadside: flashes light the scene, gun smoke drifts */
    if (pl.flash && (s.kind === 'battleship' || s.kind === 'cruiser')) {
      var ff = navalGunFire(tm, s.i);
      if (ff > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, glowSprite(g, env, '#ffe2a8'), x + s.face * s.len * 0.15, y - s.len * 0.06, s.len * 0.9, ff * 0.45);
        g.restore();
      }
    }
    if (sinkF > 0) {
      g.fillStyle = rgba('#e6eef2', 0.35 * (1 - sinkF * 0.5));
      g.beginPath(); g.ellipse(x, y + 2, s.len * 0.45, 3 + sinkF * 4, 0, 0, TAU); g.fill();
      var lb;
      for (lb = 0; lb < 2; lb++) ship(g, x + (lb ? 1 : -1) * s.len * (0.6 + sinkF * 0.2), y + 10 + lb * 6, s.len * 0.12, { kind: 'small', face: lb ? 1 : -1, light: L, t: tq, wake: 0.1 });
    }
    g.restore();
  }
  function navalGunFire(tm, i) {
    var c = fract(tm / 2.3 + i * 0.37);
    return c < 0.08 ? 1 - c / 0.08 : 0;
  }

  function navalPlanes(g, env, pl, cam, tm, tq, dur) {
    var n = pl.nPlanes, i, dir = pl.dir, f = tq / dur;
    for (i = 0; i < n; i++) {
      var ph = fract(f * 0.8 + i / n), s = 0.5 + 0.5 * h2(i, 3);
      var x = 640 + dir * (-560 + ph * 1120) + (h2(i, 1) - 0.5) * 200, y = 60 + ph * 200 + h2(i, 2) * 60;
      g.save(); plx(g, cam, 0.7 + s * 0.4);
      var yw = pl.planeKind === 'swordfish' ? 0.35 : 0.55 + 0.45 * h2(i, 6);
      aero(g, env, x, y, 150 * s + 60, { kind: pl.planeKind, yaw: dir > 0 ? yw : PI - yw, pitch: pl.planeKind === 'swordfish' ? -0.05 : -0.4 - ph * 0.25, roll: pl.planeKind === 'swordfish' ? dir * 0.2 : dir * (h2(i, 5) - 0.6) * 0.6, light: pl.aL, t: tq, dynamic: 1 });
      g.restore();
    }
    /* anti-aircraft fire rising from the ships */
    g.save(); plx(g, cam, 0.5);
    var k, hs = pl.ships[pl.ships.length - 1];
    for (k = 0; k < 4; k++) tracers(g, hs.x + (k - 2) * 40, hs.y - 20, 640 + dir * (-300 + k * 200), 80 + k * 30, { t: tm + k * 0.3, n: 5, col: '#ffc860', speed: 1.3, w: 1.3 });
    events(8, dur, 1.5, pl.sd + 31, tm, function (j, age) { flak(g, 300 + h2(j, 1) * 700, 60 + h2(j, 2) * 180, 14 + h2(j, 3) * 10, { age: age, seed: j }); });
    g.restore();
  }

  /* ------------------------------------------------------------------
     13. LANDING — amphibious assault
     p: night, craft, cliff, jungle, tracers, smoke, beach sand·shingle·
        volcanic, obstacles
     A local LCVP painter (3-D, seen from astern and above): the bow ramp
     stands taller than the sides, the troop well holds rows of helmets
     rim-lit by the key light, the coxswain stands at his shield aft.
     ------------------------------------------------------------------ */
  function lcvp(g, env, x, y, len, o) {
    var yaw = num(o.yaw, 1.3), pitch = num(o.pitch, 0.3), M = aeroM(yaw, pitch, num(o.roll, 0)), persp = num(o.persp, 0.5);
    var L = o.light, P = o.P, tq = num(o.t, 0), i, j;
    var bob = Math.sin(tq * 2.2 + (o.phase || 0)) * 0.01, pitchBob = Math.sin(tq * 1.7 + (o.phase || 0)) * 0.012;
    function prj(a, b, c) { var v = mv(M, a, b + a * pitchBob + bob, c), k = 1 / (1 - v[2] * persp); return [x + v[0] * len * k, y - v[1] * len * k, v[2], k]; }
    function quad(pts, col) { g.beginPath(); for (var q = 0; q < pts.length; q++) g[q ? 'lineTo' : 'moveTo'](pts[q][0], pts[q][1]); g.closePath(); g.fillStyle = col; g.fill(); }
    var hull = o.col || '#5a616a', dark = L.dark || '#101418', key = L.key || '#ffd9a0', rim = L.rim || '#f5b27a', foam = mix('#e8eef0', key, 0.12);
    var shade = mix(mix(dark, hull, 0.5), L.amb || '#2a2438', 0.18), litc = mix(hull, key, 0.35), inner = mix(dark, hull, 0.32);
    var B = 0.155, X0 = -0.5, X1 = 0.4, XR = 0.47;
    function hs(xx) { return 0.1 + (xx - X0) * 0.03; }                 /* gunwale rises toward the bow */
    var side = mv(M, 0, 0, 1)[2] >= 0 ? 1 : -1;
    /* wake: two foam lines spreading astern, a churned centre */
    var k;
    g.lineCap = 'round';
    for (k = -1; k <= 1; k += 2) {
      var sg;
      for (sg = 0; sg < 4; sg++) {
        var wA = prj(X0 - sg * 0.1, 0, k * B * (1 + sg * 0.35)), wB = prj(X0 - (sg + 1) * 0.1, 0, k * B * (1 + (sg + 1) * 0.35));
        g.strokeStyle = rgba(foam, 0.5 * (1 - sg / 4)); g.lineWidth = Math.max(1, len * 0.014 * (1 - sg * 0.15) * wA[3]);
        g.beginPath(); g.moveTo(wA[0], wA[1]); g.lineTo(wB[0], wB[1]); g.stroke();
      }
    }
    for (k = 0; k < 5; k++) {
      var cw = prj(X0 - 0.06 - k * 0.09, 0, (h2(k, Math.floor(tq * 6)) - 0.5) * 0.1);
      g.fillStyle = rgba(foam, 0.3 * (1 - k / 5)); g.beginPath(); g.ellipse(cw[0], cw[1], len * (0.03 + k * 0.01) * cw[3], len * (0.007 + k * 0.003) * cw[3], 0, 0, TAU); g.fill();
    }
    /* far wall inner face, ramp inner face */
    quad([prj(X0, 0.02, -side * B), prj(X1, 0.02, -side * B), prj(X1, hs(X1), -side * B), prj(X0, hs(X0), -side * B)], inner);
    var rampDown = clamp(num(o.ramp, 0), 0, 1), rh = 0.19, rtx = X1 + 0.05 + rampDown * 0.15, rty = rh * (1 - rampDown * 0.9);
    var rA = prj(X1, 0.02, -B * 0.96), rB = prj(X1, 0.02, B * 0.96), rC = prj(rtx, rty, B * 0.92), rD = prj(rtx, rty, -B * 0.92);
    quad([rA, rB, rC, rD], mix(inner, hull, 0.3));
    g.strokeStyle = rgba('#000000', 0.22); g.lineWidth = Math.max(0.6, len * 0.003); g.beginPath();
    for (i = 1; i < 5; i++) { var h1 = prj(X1 + (rtx - X1) * i / 5, rty * i / 5 + 0.02 * (1 - i / 5), -B * 0.93), h2p = prj(X1 + (rtx - X1) * i / 5, rty * i / 5 + 0.02 * (1 - i / 5), B * 0.93); g.moveTo(h1[0], h1[1]); g.lineTo(h2p[0], h2p[1]); }
    g.stroke();
    /* the troop well */
    quad([prj(X0 + 0.1, 0.06, -B), prj(X1, 0.06, -B), prj(X1, 0.06, B), prj(X0 + 0.1, 0.06, B)], mix(dark, inner, 0.35));
    if (o.men !== false) {
      var rows = 8, cols = 3;
      for (i = rows - 1; i >= 0; i--) {
        for (j = 0; j < cols; j++) {
          var hx = X0 + 0.16 + i * 0.09 + (h2(i, j) - 0.5) * 0.02, hz = (j - 1) * 0.088 + (h2(j, i) - 0.5) * 0.018, hy = hs(hx) + 0.014 + h2(i * 3, j) * 0.012;
          var sway = Math.sin(tq * 2.2 + i * 0.7 + j) * 0.003;
          var c0 = prj(hx, hy + sway, hz), cS = prj(hx - 0.01, hy - 0.035, hz);
          var hr = len * 0.021 * c0[3];
          g.fillStyle = mix(dark, '#3d4032', 0.35);
          g.beginPath(); g.ellipse(cS[0], cS[1], hr * 1.5, hr * 1.1, 0, 0, TAU); g.fill();
          g.fillStyle = rim;
          g.beginPath(); g.ellipse(c0[0] + num(L.lx, -0.5) * hr * 0.16, c0[1] + num(L.ly, -0.6) * hr * 0.16, hr * 1.04, hr * 0.8, 0, PI, TAU); g.fill();
          g.fillStyle = mix(shade, '#4a4e38', 0.45);
          g.beginPath(); g.ellipse(c0[0], c0[1], hr, hr * 0.76, 0, PI, TAU); g.fill();
          g.fillStyle = mix(litc, '#6a6c4c', 0.35);
          g.beginPath(); g.ellipse(c0[0] + num(L.lx, -0.5) * hr * 0.32, c0[1] - hr * 0.28, hr * 0.5, hr * 0.32, 0, 0, TAU); g.fill();
          g.fillStyle = mix(dark, '#2a2c22', 0.3); g.fillRect(c0[0] - hr * 1.12, c0[1] - hr * 0.05, hr * 2.24, Math.max(0.8, hr * 0.14));
          if ((i * 3 + j) % 5 === 2) { var rm = prj(hx + 0.012, hy + 0.08, hz + 0.018); g.strokeStyle = mix(dark, '#3a3428', 0.4); g.lineWidth = Math.max(0.7, hr * 0.14); g.beginPath(); g.moveTo(c0[0] + hr * 0.5, c0[1]); g.lineTo(rm[0], rm[1]); g.stroke(); }
        }
      }
    }
    /* aft: the coxswain at his shield, two gunners at the rear mounts */
    var ch = prj(X0 + 0.06, hs(X0) + 0.075, 0), chr = len * 0.022 * ch[3], cb = prj(X0 + 0.06, hs(X0) + 0.02, 0);
    g.fillStyle = mix(dark, '#3d4032', 0.4); g.beginPath(); g.ellipse(cb[0], cb[1], chr * 1.4, chr * 1.7, 0, 0, TAU); g.fill();
    g.fillStyle = shade; g.beginPath(); g.ellipse(ch[0], ch[1], chr, chr * 0.78, 0, PI, TAU); g.fill();
    g.fillStyle = rim; g.fillRect(ch[0] - chr, ch[1] - chr * 0.9, chr * 2, Math.max(1, chr * 0.2));
    quad([prj(X0 + 0.1, hs(X0), -0.055), prj(X0 + 0.1, hs(X0), 0.055), prj(X0 + 0.1, hs(X0) + 0.06, 0.055), prj(X0 + 0.1, hs(X0) + 0.06, -0.055)], mix(hull, dark, 0.3));
    for (k = -1; k <= 1; k += 2) {
      var gb = prj(X0 + 0.04, hs(X0) + 0.03, k * B * 0.8), gt = prj(X0 + 0.14, hs(X0) + 0.075, k * B * 0.85);
      g.strokeStyle = mix(dark, '#2a2a28', 0.2); g.lineWidth = Math.max(1, len * 0.006); g.beginPath(); g.moveTo(gb[0], gb[1]); g.lineTo(gt[0], gt[1]); g.stroke();
    }
    /* near wall, transom, gunwales, the ramp's top edge in the key light */
    var nb = side * B, litSide = num(L.lx, 0) * side > 0;
    quad([prj(X0, -0.02, nb), prj(X1, -0.02, nb), prj(XR, 0.06, nb * 0.97), prj(X1 + 0.02, hs(X1), nb), prj(X0, hs(X0), nb)], mix(shade, litc, litSide ? 0.55 : 0.18));
    quad([prj(X0, -0.02, -B), prj(X0, -0.02, B), prj(X0, hs(X0), B), prj(X0, hs(X0), -B)], mix(shade, litc, 0.28));
    g.strokeStyle = rim; g.lineWidth = Math.max(1, len * 0.005);
    var ga = prj(X0, hs(X0), -nb), gb2 = prj(X0, hs(X0), nb), gc = prj(X1, hs(X1), nb);
    g.beginPath(); g.moveTo(ga[0], ga[1]); g.lineTo(gb2[0], gb2[1]); g.lineTo(gc[0], gc[1]); g.stroke();
    g.beginPath(); g.moveTo(rD[0], rD[1]); g.lineTo(rC[0], rC[1]); g.stroke();
    /* the bow throws spray, on twos */
    var sp = prj(XR, 0.03, side * B * 0.9), f2 = Math.floor(tq * 12) % 3, sc = len * 0.1 * (0.8 + 0.2 * f2) * sp[3];
    g.fillStyle = rgba(foam, 0.6);
    g.beginPath(); g.moveTo(sp[0], sp[1]);
    g.quadraticCurveTo(sp[0] + side * sc * 0.5, sp[1] - sc * 1.2, sp[0] + side * sc * 1.3, sp[1] - sc * 0.6);
    g.quadraticCurveTo(sp[0] + side * sc * 0.7, sp[1] - sc * 0.25, sp[0] + side * sc * 1.1, sp[1] + sc * 0.15);
    g.closePath(); g.fill();
    for (i = 0; i < 7; i++) disc(g, sp[0] + side * sc * (0.3 + h2(i, f2) * 1.3), sp[1] - sc * (0.2 + h2(f2, i) * 1.1), Math.max(0.8, sc * 0.03 + h2(i, 9) * sc * 0.04), rgba(foam, 0.7));
    var wl1 = prj(X0, 0, nb), wl2 = prj(XR, 0.02, nb);
    g.strokeStyle = rgba(foam, 0.5); g.lineWidth = Math.max(1, len * 0.007);
    g.beginPath(); g.moveTo(wl1[0], wl1[1]); g.lineTo(wl2[0], wl2[1]); g.stroke();
  }

  function landingPlan(p, env) {
    var C = store(env);
    if (C.landPlan) return C.landPlan;
    var night = flag01(p.night, false), sd = seedOf(env), R = rng(sd * 17 + 3);
    var P = scheme(p, env, night ? 'night' : 'dawn');
    if (!night && P.mode === 'dawn' && !p.skyMode) mapPal(P, function (c, k) { return (k === 'key' || k === 'glow') ? c : mix(desat(c, 0.35), '#6d7f86', 0.22); });
    var beach = str(p.beach, 'sand');
    if (beach !== 'shingle' && beach !== 'volcanic') beach = 'sand';
    var pl = { P: P, sd: sd, night: night || P.night, beach: beach, cliff: flag01(p.cliff, false), jungle: flag01(p.jungle, false),
      tracers: flag01(p.tracers, true), smoke: flag01(p.smoke, true), obstacles: flag01(p.obstacles, beach === 'sand' && !flag01(p.jungle, false)),
      nCraft: inum(p.craft, 5, 1, 12), dir: R() < 0.5 ? 1 : -1, hor: 250, beachY: 318 };
    if (p.craft === true) pl.nCraft = 5;
    pl.lx = pl.night ? -0.3 : 0.75 * -pl.dir; pl.ly = pl.night ? -0.8 : -0.4;
    pl.sunX = pl.lx > 0 ? 1100 : 180;
    pl.craftList = [];
    var i;
    for (i = 0; i < pl.nCraft; i++) {
      var d = 3 + i * 1.1 + R() * 0.6;
      pl.craftList.push({ d: d, xo: (i % 2 ? 1 : -1) * (260 + R() * 600) - pl.dir * 180, ph: R() * 6 });
    }
    pl.craftList.sort(function (a, b) { return b.d - a.d; });
    C.landPlan = pl;
    return pl;
  }

  function landingShore(g, env, pl) {
    var P = pl.P;
    return sprite(g, env, 'landShore', FW, pl.beachY + 40 - 60, function (c) {
      c.translate(-XL, -60);
      var R = rng(pl.sd + 7), x, k, by = pl.beachY, hor = pl.hor;
      var land = pl.beach === 'volcanic' ? '#2a2624' : (pl.jungle ? '#24321f' : (pl.beach === 'shingle' ? '#6f7270' : '#4d5040'));
      land = mix(land, P.haze, 0.35);
      var sand = pl.beach === 'volcanic' ? '#1f1c1b' : (pl.beach === 'shingle' ? '#8a8c88' : '#b49a70');
      sand = mix(sand, P.haze, pl.night ? 0.5 : 0.25);
      /* the land mass: bluffs, cliffs, jungle hills or a volcano */
      c.beginPath(); c.moveTo(XL, by);
      if (pl.cliff || pl.beach === 'shingle') {
        for (x = XL; x <= XR; x += 16) c.lineTo(x, by - 70 - fbm(x / 140, pl.sd, 3) * 40 - (pl.beach === 'shingle' && Math.abs(x - 640) < 260 ? -40 : 0));
      } else if (pl.beach === 'volcanic') {
        for (x = XL; x <= XR; x += 16) {
          var vx = x - (pl.dir > 0 ? 180 : 1100), cone = Math.max(0, 1 - Math.abs(vx) / 260);
          c.lineTo(x, by - 22 - fbm(x / 90, pl.sd, 2) * 10 - Math.pow(cone, 1.2) * 150);
        }
      } else {
        for (x = XL; x <= XR; x += 16) c.lineTo(x, by - 34 - fbm(x / 160, pl.sd, 3) * 38 - (pl.jungle ? 30 : 0));
      }
      c.lineTo(XR, by); c.closePath();
      var lg = c.createLinearGradient(0, by - 200, 0, by);
      lg.addColorStop(0, mix(land, P.lit, 0.25)); lg.addColorStop(1, dk(land, 0.15));
      c.fillStyle = lg; c.fill();
      /* the lit face of the bluffs toward the key light, chalk for Dieppe */
      c.save(); c.clip();
      if (pl.cliff || pl.beach === 'shingle') {
        var chalk = pl.beach === 'shingle' ? '#d8d4c6' : '#a2977f';
        c.fillStyle = rgba(chalk, 0.5); c.fillRect(XL, by - 160, FW, 160);
        for (k = 0; k < 90; k++) {
          x = XL + R() * FW; var cy2 = by - 20 - R() * 110, cw2 = 10 + R() * 60, chh = 20 + R() * 70;
          c.fillStyle = rgba(R() < 0.5 ? dk(chalk, 0.45) : lt(chalk, 0.2), 0.18 + R() * 0.2);
          c.beginPath(); c.moveTo(x, cy2); c.lineTo(x + cw2 * 0.3, cy2 - chh); c.lineTo(x + cw2, cy2 - chh * 0.8); c.lineTo(x + cw2 * 0.8, cy2 + 4); c.closePath(); c.fill();
        }
        c.strokeStyle = rgba('#000000', 0.18); c.lineWidth = 1;
        for (k = 0; k < 7; k++) { c.beginPath(); c.moveTo(XL, by - 24 - k * 16); for (x = XL; x <= XR; x += 30) c.lineTo(x, by - 24 - k * 16 + Math.sin(x * 0.013 + k) * 4); c.stroke(); }
      }
      c.fillStyle = vgrad(c, by - 180, by, [0, rgba(P.haze, 0.35), 1, rgba(P.haze, 0)]); c.fillRect(XL, by - 200, FW, 200);
      if (pl.beach !== 'volcanic') {
        c.strokeStyle = rgba(mix('#4a5a36', P.haze, 0.3), 0.5); c.lineWidth = 1;
        for (k = 0; k < 400; k++) { x = XL + R() * FW; var gy = by - 20 - R() * 150; c.beginPath(); c.moveTo(x, gy); c.lineTo(x + (R() - 0.5) * 4, gy - 3 - R() * 5); c.stroke(); }
      }
      c.restore();
      /* pillboxes and houses on the bluffs */
      for (k = 0; k < 6; k++) {
        x = XL + 120 + k * 250 + R() * 80;
        var bh = by - 44 - R() * 20;
        c.fillStyle = mix('#8c8a80', P.haze, 0.35); c.fillRect(x, bh - 8, 22, 9);
        c.fillStyle = rgba('#000000', 0.55); c.fillRect(x + 4, bh - 5, 12, 2);
      }
      if (pl.jungle) {
        for (k = 0; k < 40; k++) {
          x = XL + R() * FW; var ty = by - 4 - R() * 10, th = 30 + R() * 40;
          c.strokeStyle = mix('#3a3024', P.haze, 0.3); c.lineWidth = 2; c.beginPath(); c.moveTo(x, ty); c.quadraticCurveTo(x + 6, ty - th * 0.5, x + 3 + R() * 8, ty - th); c.stroke();
          c.fillStyle = mix('#2a3a22', P.haze, 0.3);
          for (var f = 0; f < 6; f++) { var a = -PI / 2 + (f - 2.5) * 0.55; c.beginPath(); c.ellipse(x + 5 + Math.cos(a) * 12, ty - th + Math.sin(a) * 6 + 4, 14, 3, a, 0, TAU); c.fill(); }
        }
      }
      /* the beach strip */
      c.fillStyle = vgrad(c, by - 6, by + 30, [0, sand, 1, mix(sand, P.wTop, 0.5)]);
      c.beginPath(); c.moveTo(XL, by + 2); for (x = XL; x <= XR; x += 30) c.lineTo(x, by - 4 - R() * 3); c.lineTo(XR, by + 30); c.lineTo(XL, by + 30); c.closePath(); c.fill();
      if (pl.beach === 'volcanic') { c.strokeStyle = rgba('#000000', 0.3); c.lineWidth = 2; for (k = 0; k < 3; k++) { c.beginPath(); c.moveTo(XL, by - 10 - k * 7); for (x = XL; x <= XR; x += 40) c.lineTo(x, by - 10 - k * 7 + Math.sin(x * 0.01 + k) * 2); c.stroke(); } }
      /* obstacles: hedgehogs and stakes along the tide line */
      if (pl.obstacles) {
        c.strokeStyle = mix(P.near, '#2a2622', 0.3); c.lineCap = 'round';
        for (k = 0; k < 34; k++) {
          x = XL + 30 + k * FW / 34 + R() * 20; var oy = by + 6 + R() * 16, s = 5 + (oy - by) * 0.35;
          c.lineWidth = 1.2 + s * 0.12;
          if (k % 3) { c.beginPath(); c.moveTo(x - s, oy); c.lineTo(x + s, oy - s * 1.1); c.moveTo(x + s, oy); c.lineTo(x - s, oy - s * 1.1); c.moveTo(x, oy); c.lineTo(x, oy - s * 1.2); c.stroke(); }
          else { c.beginPath(); c.moveTo(x, oy); c.lineTo(x + s * 0.8, oy - s * 1.8); c.stroke(); disc(c, x + s * 0.8, oy - s * 1.8, s * 0.22, mix(P.near, '#3a342c', 0.3)); }
        }
      }
    }, 0.7);
  }

  SC.landing = function (g, t, p, env) {
    p = p || {};
    var pl = landingPlan(p, env), P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), C = store(env), i;
    var LLib = libLight(env, 'land', P, { x: pl.lx, y: pl.ly, k: pl.night ? 0.3 : 0.5, key: P.key, back: P.rim, bk: 0.5 });
    var boatL = { lx: pl.lx, ly: pl.ly, key: P.key, dark: P.near, amb: P.mid, rim: pl.night ? lt(P.rim, 0.2) : lt(P.rim, 0.15) };
    if (!C.landSky) {
      var gl = [];
      if (!pl.night) gl.push({ x: pl.sunX, y: pl.hor, rx: 800, ry: 220, c: P.glow, a: 0.55 });
      C.landSky = skyLayer(g, env, P, { hor: pl.hor + 40, seed: pl.sd, stars: pl.night ? 0.8 : 0.1, glows: gl, key: 'land' });
      C.landDeck = cloudDeck(g, env, 'land', P, { mode: P.mode, lx: pl.lx, ly: pl.ly, y0: 10, y1: 200, seed: pl.sd, dense: 0.9, glowX: pl.sunX });
    }
    pf(g, null);
    g.save(); plx(g, cam, 0.03); drawSkyLayer(g, C.landSky); g.restore();
    drawDeck(g, cam, C.landDeck, tm);
    /* star shells over a night landing */
    if (pl.night) {
      g.save(); plx(g, cam, 0.12);
      for (i = 0; i < 3; i++) { var fx = 260 + i * 380, fy = 70 + fract(tm * 0.025 + i * 0.33) * 90; lglow(g, fx, fy, 110, '#fff1c8', 0.35); disc(g, fx, fy, 2.4, '#fffbe8'); }
      g.restore();
    }
    /* the shore */
    g.save(); plx(g, cam, 0.3);
    put(g, landingShore(g, env, pl), XL, 60);
    landingShoreFire(g, env, pl, tm, tq, dur);
    g.restore();
    pf(g, 'shore');
    /* the sea */
    g.save(); plx(g, cam, 0.55);
    seaPaint(g, env, 'land', { hor: pl.beachY + 14, y1: YB + 30, P: P, lx: pl.sunX, glint: pl.night ? 0.2 : 0.6, chop: 0.62, wind: pl.dir * 0.8, seed: pl.sd,
      top: mix(P.wTop, '#3f5a52', 0.5), deep: mix(P.wBot, '#14221e', 0.45), far: mix(P.hor, '#7d8c86', 0.4), key: P.key });
    g.restore();
    pf(g, 'sea');
    /* shell splashes and the wave of craft */
    for (i = 0; i < pl.craftList.length; i++) {
      var cr = pl.craftList[i], f = 0.5 + 0.8 / cr.d;
      g.save(); plx(g, cam, f);
      var hor2 = pl.beachY + 14, Yn = 600, dz = cr.d - tq / dur * 0.35;
      var cy = hor2 + (Yn - hor2) / dz, cx = 640 + cr.xo / dz, clen = 820 / dz;
      landingSplash(g, env, pl, cx, cy, clen, tm, i);
      lcvp(g, env, cx, cy, clen, { yaw: pl.dir > 0 ? 1.38 : PI - 1.38, pitch: 0.16, light: boatL, P: P, t: tq, phase: cr.ph, persp: 0.4 });
      g.restore();
    }
    pf(g, 'craft');
    /* the hero craft, near, lower third */
    g.save(); plx(g, cam, 1.3);
    lcvp(g, env, 640 + pl.dir * 230, 520, 600, { yaw: pl.dir > 0 ? 1.36 : PI - 1.36, pitch: 0.3, light: boatL, P: P, t: tq, phase: 1, persp: 0.55 });
    seaSwell(g, env, { P: P, y: YB + 18, amp: 20, speed: 0.9, top: mix(P.wTop, '#3f5a52', 0.35), key: P.key });
    g.restore();
    pf(g, 'hero');
  };
  SC.landing.mood = function (p) { p = p || {}; return p.night ? 'night' : 'dawn'; };

  function landingShoreFire(g, env, pl, tm, tq, dur) {
    var P = pl.P, by = pl.beachY, i;
    /* naval shells burst on the bluffs */
    events(3, dur, 1.8, pl.sd + 41, tm, function (j, age) {
      var x = 160 + h2(j, 1) * 960, y = by - 40 - h2(j, 2) * 30;
      explosion(g, x, y, 26 + h2(j, 3) * 14, { age: age, seed: j + pl.sd });
    });
    /* drifting bombardment smoke along the beach */
    if (pl.smoke) {
      var SL = smokeLayerBegin(g, env, 'landsmoke', 0.26);
      for (i = 0; i < 4; i++) smokeColumn(SL.g, env, 180 + i * 300 + (i % 2) * 60, by - 18, 150, { w0: 60, w1: 260, wind: 1.1 * pl.dir, time: tm + i * 3, rate: 0.03, seed: pl.sd + i * 5, n: 10,
        dark: mix('#5a5650', P.haze, 0.3), lit: mix(P.key, '#b0a090', 0.5), top: mix('#8a8680', P.haze, 0.3), a: 0.6, litH: 0.3, topA: 0.4 });
      smokeLayerEnd(g, SL);
    }
    /* machine-gun fire from the bunkers */
    if (pl.tracers) {
      for (i = 0; i < 4; i++) {
        var bx = 200 + i * 290 + h2(i, 5) * 60, bY = by - 44 - h2(i, 6) * 18;
        var on = fract(tm * 0.7 + i * 0.29) < 0.55;
        if (!on) continue;
        muzzle(g, bx, bY, 7, { ang: 100 + i * 5, col: '#ffe0a0' });
        tracers(g, bx, bY, 640 + (h2(i, 7) - 0.5) * 900, 480 + h2(i, 8) * 60, { t: tm, n: 6, col: '#ff9a50', speed: 1.3, w: 1.4 });
      }
    }
  }
  function landingSplash(g, env, pl, x, y, len, tm, i) {
    var c = fract(tm / 2.9 + i * 0.41);
    if (c > 0.35) return;
    var a = c / 0.35, sx = x + (h2(i, 3) - 0.5) * len * 2.2, hgt = len * 0.9 * Math.sin(a * PI) + 4;
    g.fillStyle = rgba('#e8eef0', 0.65 * (1 - a));
    g.beginPath(); g.moveTo(sx - len * 0.08, y + 2);
    g.quadraticCurveTo(sx - len * 0.1, y - hgt * 0.7, sx - len * 0.02, y - hgt); g.quadraticCurveTo(sx + len * 0.02, y - hgt * 1.05, sx + len * 0.05, y - hgt * 0.8);
    g.quadraticCurveTo(sx + len * 0.12, y - hgt * 0.5, sx + len * 0.09, y + 2); g.closePath(); g.fill();
  }

  /* ------------------------------------------------------------------
     14. SHELTER — air-raid shelters
     p: kind tube·cellar, n, family, dust
     ------------------------------------------------------------------ */
  var BLANKETS = ['#7a2e28', '#3e5a3c', '#5a4a6a', '#6d5a3a', '#34465e', '#7d6a4a', '#5e2a36', '#4a5a5a'];
  /* a sleeper under a blanket, lying along the view (lengthwise) */
  function sleeper(g, x, y, s, col, P, L, flip, seed) {
    var w = 120 * s, h = 26 * s, f = flip ? -1 : 1;
    g.save(); g.translate(x, y); g.scale(f, 1);
    g.fillStyle = rgba('#000000', 0.3); g.beginPath(); g.ellipse(0, 2 * s, w * 0.55, 6 * s, 0, 0, TAU); g.fill();
    g.fillStyle = mix(col, P.near, 0.35);
    g.beginPath(); g.moveTo(-w * 0.5, 0); g.bezierCurveTo(-w * 0.52, -h * 0.9, -w * 0.1, -h * 1.1, w * 0.18, -h * 0.9);
    g.bezierCurveTo(w * 0.36, -h * 0.75, w * 0.42, -h * 0.5, w * 0.38, 0); g.closePath(); g.fill();
    g.fillStyle = mix(col, L.key, 0.28);
    g.beginPath(); g.moveTo(-w * 0.46, -h * 0.5); g.bezierCurveTo(-w * 0.4, -h * 1.02, -w * 0.05, -h * 1.12, w * 0.2, -h * 0.9);
    g.bezierCurveTo(w * 0.05, -h * 0.72, -w * 0.25, -h * 0.66, -w * 0.46, -h * 0.5); g.closePath(); g.fill();
    g.fillStyle = mix('#c8bfa8', P.near, 0.3); g.beginPath(); g.ellipse(w * 0.48, -h * 0.3, 13 * s, 8 * s, 0, 0, TAU); g.fill();
    g.fillStyle = mix(['#2a1c14', '#4a3624', '#7a6a58', '#1c1a18'][pmod(seed, 4)], P.near, 0.2);
    g.beginPath(); g.ellipse(w * 0.43, -h * 0.5, 7 * s, 6 * s, 0, 0, TAU); g.fill();
    g.fillStyle = rgba(L.rim, 0.8); g.fillRect(-w * 0.3, -h * 1.07, w * 0.4, Math.max(0.8, 1.2 * s));
    g.restore();
  }

  function tubeLayer(g, env, pl) {
    var P = pl.P;
    return sprite(g, env, 'tube', FW, FH, function (c) {
      c.translate(-XL, -YT);
      var VP = pl.VP, i, z, R0 = 560, cx0 = 700, cy0 = 330, floor0 = 470, zN = 16;
      var tile = mix('#d8cdb0', P.near, 0.55), tileDark = mix('#9a8f74', P.near, 0.7), band = mix(pl.band, P.near, 0.25);
      c.fillStyle = mix(P.near, '#000000', 0.3); c.fillRect(XL, YT, FW, FH);
      function ring(zz) { return { x: VP[0] + (cx0 - VP[0]) / zz, y: VP[1] + (cy0 - VP[1]) / zz, r: R0 / zz, fy: VP[1] + (floor0 - VP[1]) / zz }; }
      /* vault segments, far to near */
      for (z = zN; z >= 1; z -= 0.5) {
        var A = ring(z), B2 = ring(Math.max(0.55, z - 0.5)), fog = clamp((z - 1) / 12, 0, 1);
        var col = mix(mix(tile, tileDark, 0.4), mix(P.near, '#000000', 0.2), Math.pow(fog, 0.7));
        c.fillStyle = col;
        c.beginPath(); c.arc(B2.x, B2.y, B2.r, PI * 0.93, PI * 2.07); c.lineTo(A.x + A.r * Math.cos(PI * 2.07), A.y + A.r * Math.sin(PI * 2.07)); c.arc(A.x, A.y, A.r, PI * 2.07, PI * 0.93, true); c.closePath(); c.fill();
        c.strokeStyle = rgba('#000000', 0.18 * (1 - fog)); c.lineWidth = 1.2 / Math.sqrt(z);
        c.beginPath(); c.arc(A.x, A.y, A.r, PI * 0.93, PI * 2.07); c.stroke();
      }
      /* longitudinal tile courses and the coloured station band */
      var angs = [1.02, 1.1, 1.18, 1.26, 1.5, 1.74, 1.82, 1.9, 1.98], k;
      for (k = 0; k < angs.length; k++) {
        var a = angs[k] * PI, n1 = ring(1), n2 = ring(zN);
        c.strokeStyle = rgba('#000000', 0.12); c.lineWidth = 1;
        c.beginPath(); c.moveTo(n1.x + n1.r * Math.cos(a), n1.y + n1.r * Math.sin(a)); c.lineTo(n2.x + n2.r * Math.cos(a), n2.y + n2.r * Math.sin(a)); c.stroke();
      }
      for (z = zN; z >= 1; z -= 0.25) {
        var Aq = ring(z), Bq = ring(Math.max(0.55, z - 0.25)), fq = clamp((z - 1) / 12, 0, 1);
        c.fillStyle = mix(band, mix(P.near, '#000000', 0.2), Math.pow(fq, 0.7));
        var a0 = 0.975 * PI, a1 = 1.015 * PI;
        c.beginPath(); c.arc(Bq.x, Bq.y, Bq.r, a0, a1); c.arc(Aq.x, Aq.y, Aq.r, a1, a0, true); c.closePath(); c.fill();
      }
      /* posters and roundels on the platform wall */
      for (z = 1.5; z < 10; z += 1.4) {
        var Pr = ring(z), pa = 1.03 * PI, px = Pr.x + Pr.r * Math.cos(pa), py = Pr.y + Pr.r * Math.sin(pa), fs = 1 / z, fp = clamp((z - 1) / 9, 0, 0.8);
        c.fillStyle = mix(['#8a3a2a', '#2e4a6a', '#6a6a3a', '#7a5a2a'][Math.round(z * 3) % 4], P.near, 0.3 + fp * 0.5);
        c.fillRect(px + 12 * fs, py - 150 * fs, 70 * fs, 100 * fs);
        c.fillStyle = mix('#e8dcc0', P.near, 0.4 + fp * 0.5); c.fillRect(px + 16 * fs, py - 145 * fs, 62 * fs, 26 * fs);
        if (Math.round(z * 10) % 3 === 0) {
          var rx = px + 110 * fs, ry = py - 110 * fs, rr = 26 * fs;
          c.strokeStyle = mix('#a8282a', P.near, 0.3 + fp * 0.5); c.lineWidth = 8 * fs; c.beginPath(); c.arc(rx, ry, rr, 0, TAU); c.stroke();
          c.fillStyle = mix('#243c7a', P.near, 0.3 + fp * 0.5); c.fillRect(rx - rr * 1.5, ry - 5 * fs, rr * 3, 10 * fs);
        }
      }
      /* the platform floor, its edge, and the track trench */
      var fn = ring(1), ff = ring(zN), edgeN = 860, edgeF = VP[0] + (edgeN - VP[0]) / zN;
      c.fillStyle = vgrad(c, ff.fy, fn.fy + 120, [0, mix(P.near, '#000000', 0.2), 1, mix('#6a5e4a', P.near, 0.5)]);
      c.beginPath(); c.moveTo(XL, fn.fy + 110); c.lineTo(XL, fn.fy); c.lineTo(ff.x - ff.r, ff.fy); c.lineTo(edgeF, ff.fy); c.lineTo(edgeN, YB); c.lineTo(XL, YB); c.closePath(); c.fill();
      c.strokeStyle = mix('#e8e0c8', P.near, 0.45); c.lineWidth = 3; c.beginPath(); c.moveTo(edgeN, YB); c.lineTo(edgeF, ff.fy); c.stroke();
      c.fillStyle = mix(P.near, '#000000', 0.45);
      c.beginPath(); c.moveTo(edgeN + 2, YB); c.lineTo(edgeF + 1, ff.fy); c.lineTo(ff.x + ff.r * 0.8, ff.fy); c.lineTo(XR, YB); c.closePath(); c.fill();
      c.strokeStyle = rgba(P.key, 0.4); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(1040, YB); c.lineTo(edgeF + 8, ff.fy + 2); c.moveTo(1220, YB); c.lineTo(edgeF + 16, ff.fy + 2); c.stroke();
      /* pools of lamplight on the vault and the platform; darkness between */
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < pl.lamps.length; i++) {
        var lz = pl.lamps[i], Lr = ring(lz), lx2 = Lr.x - Lr.r * 0.28, ly2 = Lr.fy - 2;
        ellGlow(c, lx2, Lr.y - Lr.r * 0.55, 420 / lz, 330 / lz, [0, rgba(P.key, 0.28), 0.5, rgba(P.key, 0.1), 1, rgba(P.key, 0)]);
        ellGlow(c, lx2, ly2, 260 / lz, 60 / lz, [0, rgba(P.key, 0.34), 1, rgba(P.key, 0)]);
      }
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = rgrad(c, VP[0], VP[1], 0, 180, [0, rgba('#000000', 0.85), 1, rgba('#000000', 0)]);
      c.fillRect(VP[0] - 180, VP[1] - 180, 360, 360);
    }, 0.7);
  }

  function shelterPlan(p, env) {
    var C = store(env);
    if (C.shPlan) return C.shPlan;
    var sd = seedOf(env), R = rng(sd * 19 + 7), kind = str(p.kind, 'tube') === 'cellar' ? 'cellar' : 'tube';
    var P = scheme(p, env, 'night');
    var pl = { P: P, sd: sd, kind: kind, n: inum(p.n, kind === 'tube' ? 16 : 7, 0, 40), family: flag01(p.family, kind === 'cellar'), dust: flag01(p.dust, false),
      VP: [760, 236], band: ['#3e6a4a', '#7a3a2a', '#2e4a7a', '#6a5a2a'][Math.floor(R() * 4)], R: R };
    pl.lamps = [1.4, 2.6, 4.2, 6.3, 9.2];
    pl.people = [];
    var i;
    for (i = 0; i < pl.n; i++) {
      var z = 1.5 + Math.pow(i / Math.max(1, pl.n), 1.15) * 8 + R() * 0.25;
      pl.people.push({ z: z, kind: R() < 0.55 ? 'lie' : (R() < 0.7 ? 'sit' : 'sitG'), col: BLANKETS[Math.floor(R() * BLANKETS.length)], off: R(), seed: (sd + i * 7) | 0, flip: R() < 0.5 });
    }
    pl.people.sort(function (a, b) { return b.z - a.z; });
    C.shPlan = pl;
    return pl;
  }

  SC.shelter = function (g, t, p, env) {
    p = p || {};
    var pl = shelterPlan(p, env);
    if (pl.kind === 'cellar') return cellarScene(g, t, p, env, pl);
    var P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), i;
    var LLib = libLight(env, 'tube', P, { x: 0.25, y: -0.9, k: 0.55, key: P.key, back: P.rim, bk: 0.35 });
    var shake = pl.dust ? shelterShake(tm, dur, pl.sd) : 0;
    pf(g, null);
    g.save(); plx(g, cam, 0.35); put(g, tubeLayer(g, env, pl), XL, YT); g.restore();
    pf(g, 'tube');
    /* lamps: bulbs under the crown, swinging after a hit */
    var VP = pl.VP, R0 = 560, cx0 = 700, cy0 = 330, floor0 = 470;
    function ring(zz) { return { x: VP[0] + (cx0 - VP[0]) / zz, y: VP[1] + (cy0 - VP[1]) / zz, r: R0 / zz, fy: VP[1] + (floor0 - VP[1]) / zz }; }
    g.save(); plx(g, cam, 0.5);
    var gs = glowSprite(g, env, P.key);
    for (i = 0; i < pl.lamps.length; i++) {
      var lz = pl.lamps[i], Lr = ring(lz), sw = Math.sin(tq * 3.2 + i) * shake * 0.35;
      var top = Lr.y - Lr.r * 0.93, bx = Lr.x - Lr.r * 0.28 + Math.sin(sw) * 60 / lz, by = top + 90 / lz;
      g.strokeStyle = rgba('#000000', 0.5); g.lineWidth = 1.2 / Math.sqrt(lz); g.beginPath(); g.moveTo(Lr.x - Lr.r * 0.28, top); g.lineTo(bx, by); g.stroke();
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, gs, bx, by, 150 / lz + 20, 0.5 * (0.9 + 0.1 * Math.sin(tq * 11 + i * 3)) * (1 - shake * 0.25 * h2(i, Math.floor(tq * 12))));
      g.restore();
      disc(g, bx, by, 5 / Math.sqrt(lz), lt(P.key, 0.5));
      g.fillStyle = mix(P.near, '#222', 0.3); g.fillRect(bx - 9 / lz, by - 7 / lz, 18 / lz, 4 / lz);
    }
    g.restore();
    /* the sheltering people along the platform wall */
    g.save(); plx(g, cam, 0.7);
    for (i = 0; i < pl.people.length; i++) {
      var q = pl.people[i], Pr = ring(q.z), s = 1 / q.z, px = Pr.x - Pr.r * 0.78 + q.off * 60 * s, py = Pr.fy + 6 * s;
      if (q.kind === 'lie') sleeper(g, px + 90 * s, py - 2 * s, s * 1.45, q.col, P, { key: P.key, rim: lt(P.key, 0.2) }, q.flip, q.seed);
      else {
        g.fillStyle = mix(['#5a3a2a', '#3a3a3a', '#6a5a3a'][pmod(q.seed, 3)], P.near, 0.35);
        g.fillRect(px - 20 * s, py - 38 * s, 44 * s, 38 * s);
        fig(g, px, py, 150 * s, { nation: 'civ', dress: ['coat', 'woman', 'suit', 'worker', 'woman'][pmod(q.seed, 5)], pose: q.kind === 'sitG' ? 'grieve' : 'sit', face: 1, t: tq, light: LLib, seed: q.seed, chair: false });
      }
    }
    g.restore();
    pf(g, 'people');
    /* dust sifting from the vault in the lamplight after each hit */
    if (pl.dust) shelterDust(g, env, pl, cam, tm, tq, dur, shake);
    /* foreground: a warden (speaks) and a mother with her child, near and large */
    g.save(); plx(g, cam, 1.25);
    fig(g, 1040, 590, 330, { nation: 'uk', dress: 'coat', hat: 'brodie', pose: voiced(env) ? 'speak' : 'stand', talk: voiced(env), face: -1, t: tq, light: LLib, seed: pl.sd + 3 });
    if (pl.family) {
      g.fillStyle = mix('#4a3424', P.near, 0.35); g.fillRect(110, 520, 220, 18); g.fillRect(122, 538, 10, 70); g.fillRect(308, 538, 10, 70);
      fig(g, 170, 600, 300, { nation: 'civ', dress: 'woman', pose: 'sit', face: 1, t: tq, light: LLib, seed: pl.sd + 5 });
      fig(g, 262, 600, 170, { nation: 'civ', dress: 'child', pose: 'sit', face: -1, t: tq, light: LLib, seed: pl.sd + 6 });
      sleeper(g, 330, 590, 1.9, BLANKETS[pmod(pl.sd, 8)], P, { key: P.key, rim: lt(P.key, 0.2) }, false, pl.sd);
    }
    g.restore();
    pf(g, 'fg');
  };
  SC.shelter.mood = function () { return 'night'; };

  /* a bomb strikes above: 0..1 shake envelope */
  function shelterShake(tm, dur, sd) {
    var hits = [0.22, 0.58], i, v = 0;
    for (i = 0; i < hits.length; i++) { var d = tm - (hits[i] + h2(sd, i) * 0.1) * dur; if (d >= 0 && d < 2.2) v = Math.max(v, Math.exp(-d * 1.6) * (1 - Math.exp(-d * 30))); }
    return v;
  }
  function shelterDust(g, env, pl, cam, tm, tq, dur, shake) {
    var P = pl.P, i, k, VP = pl.VP;
    g.save(); plx(g, cam, 0.6);
    for (i = 0; i < 5; i++) {
      var z = 1.6 + i * 1.5, x = VP[0] + (700 - VP[0]) / z - 150 / z + h2(pl.sd, i) * 300 / z, top = VP[1] + (330 - VP[1]) / z - 520 / z;
      var a = 0.1 + shake * 0.45;
      var gr = g.createLinearGradient(0, top, 0, top + 420 / z);
      gr.addColorStop(0, rgba(mix(P.key, '#d8ccb0', 0.5), a)); gr.addColorStop(1, rgba(mix(P.key, '#d8ccb0', 0.5), 0));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - 4 / z, top); g.lineTo(x + 4 / z, top); g.lineTo(x + 30 / z, top + 420 / z); g.lineTo(x - 30 / z, top + 420 / z); g.closePath(); g.fill();
      for (k = 0; k < 12; k++) {
        var fy = top + fract(tm * 0.25 + k / 12 + i * 0.3) * 400 / z;
        g.fillStyle = rgba('#e8dcc0', a * 1.4); g.fillRect(x + (h2(k, i) - 0.5) * 40 / z, fy, 1.4, 1.4);
      }
    }
    dust(g, 640, 300, 1100, 400, { t: tm, n: 40 + Math.round(shake * 60), col: mix(P.key, '#e8dcc0', 0.5), a: 0.25 + shake * 0.4 });
    g.restore();
  }

  /* the cellar: a brick barrel vault seen along its axis — the end wall
     under its arch, the vault receding overhead, benches along the sides */
  function cellarLayer(g, env, pl) {
    var P = pl.P;
    return sprite(g, env, 'cellar', FW, FH, function (c) {
      c.translate(-XL, -YT);
      var R = rng(pl.sd + 3), i, j, x, y, z;
      var brick = mix('#7a4634', P.near, 0.5), mortar = mix('#2a1c16', P.near, 0.4), cx = 640, floor0 = 470;
      c.fillStyle = mix(P.near, '#0a0605', 0.35); c.fillRect(XL, YT, FW, FH);
      function arch(zz) { return { x: cx, y: floor0 - 190 / zz * 0 - 40 / zz, r: 760 / zz, fy: 250 + (floor0 - 250) / zz }; }
      /* vault rings from near to the end wall, brick courses */
      var A0 = arch(1);
      c.fillStyle = rgrad(c, cx, arch(2.6).fy, 60, A0.r * 1.1, [0, mix(brick, '#c08a5a', 0.25), 0.5, brick, 1, mix(brick, P.near, 0.5)]);
      c.beginPath(); c.arc(A0.x, A0.fy, A0.r, PI, TAU); c.lineTo(A0.x + A0.r, YB); c.lineTo(A0.x - A0.r, YB); c.closePath(); c.fill();
      for (z = 1; z <= 2.6; z += 0.08) {
        var A = arch(z);
        c.strokeStyle = rgba('#000000', 0.22); c.lineWidth = 1.2 / z;
        c.beginPath(); c.arc(A.x, A.fy, A.r, PI, TAU); c.stroke();
        for (i = 0; i < 18; i++) { var an = PI + (i + (Math.round(z * 12.5) % 2) * 0.5) / 18 * PI; c.beginPath(); c.moveTo(A.x + Math.cos(an) * A.r, A.fy + Math.sin(an) * A.r); c.lineTo(A.x + Math.cos(an) * A.r * 0.97, A.fy + Math.sin(an) * A.r * 0.97); c.stroke(); }
      }
      var E = arch(2.6);
      /* the end wall under the last arch */
      c.save(); c.beginPath(); c.arc(E.x, E.fy, E.r, PI, TAU); c.lineTo(E.x + E.r, E.fy); c.lineTo(E.x - E.r, E.fy); c.closePath(); c.clip();
      c.fillStyle = mix(brick, P.near, 0.15); c.fillRect(E.x - E.r, E.fy - E.r, E.r * 2, E.r);
      for (j = 0; j < 26; j++) { y = E.fy - j * 9; c.fillStyle = mortar; c.fillRect(E.x - E.r, y, E.r * 2, 1.3); for (i = 0; i < 30; i++) { x = E.x - E.r + i * 20 + (j % 2) * 10; c.fillRect(x, y - 9, 1.3, 9); c.fillStyle = rgba(R() < 0.5 ? '#000000' : '#ffffff', 0.04 + R() * 0.05); c.fillRect(x + 2, y - 7, 16, 6); c.fillStyle = mortar; } }
      /* a high window, sandbagged, light at its edges */
      c.fillStyle = mix('#1a1c24', P.near, 0.2); c.fillRect(E.x + 60, E.fy - 200, 90, 50);
      c.fillStyle = rgba(P.rim, 0.6); c.fillRect(E.x + 60, E.fy - 202, 90, 2.5);
      for (i = 0; i < 6; i++) { c.fillStyle = mix('#7a6a4c', P.near, 0.4 + (i % 2) * 0.12); c.beginPath(); c.ellipse(E.x + 72 + (i % 3) * 32, E.fy - 160 - Math.floor(i / 3) * 14, 18, 8, 0, 0, TAU); c.fill(); }
      c.restore();
      /* floor */
      c.fillStyle = vgrad(c, E.fy, YB, [0, mix('#3e3026', P.near, 0.45), 1, mix(P.near, '#000', 0.3)]);
      c.beginPath(); c.moveTo(E.x - E.r, E.fy); c.lineTo(E.x + E.r, E.fy); c.lineTo(XR, YB); c.lineTo(XL, YB); c.closePath(); c.fill();
      /* shelves with jars on the left wall, a stair and a door edged with light on the right */
      c.fillStyle = mix('#4a3424', P.near, 0.4);
      for (i = 0; i < 3; i++) {
        var sy = 200 + i * 56, sx0 = 150 + i * 14;
        c.fillRect(sx0, sy, 190 - i * 20, 7);
        for (j = 0; j < 6; j++) { c.fillStyle = mix(['#6a7a4a', '#8a5a2a', '#7a6a5a', '#5a6a7a'][(i + j) % 4], P.near, 0.45); c.fillRect(sx0 + 8 + j * 28, sy - 20 - (j % 3) * 4, 16, 20 + (j % 3) * 4); c.fillStyle = mix('#4a3424', P.near, 0.4); }
      }
      c.fillStyle = mix('#3a2a20', P.near, 0.35);
      for (i = 0; i < 8; i++) c.fillRect(930 + i * 26, 470 - i * 30, 190 - i * 12, 30);
      c.fillStyle = mix('#241e1a', P.near, 0.2); c.fillRect(1110, 180, 80, 70);
      c.fillStyle = rgba(P.rim, 0.55); c.fillRect(1108, 178, 3, 74); c.fillRect(1108, 178, 84, 3);
      /* benches along the sides (seat height of a sitter 180 high at y 446) */
      c.fillStyle = mix('#3a2a20', P.near, 0.35); c.fillRect(250, 395, 300, 10); c.fillRect(640, 395, 270, 10);
      c.fillRect(262, 405, 8, 41); c.fillRect(530, 405, 8, 41); c.fillRect(652, 405, 8, 41); c.fillRect(890, 405, 8, 41);
    }, 0.7);
  }
  function cellarScene(g, t, p, env, pl) {
    var P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), i;
    var shake = pl.dust ? shelterShake(tm, dur, pl.sd) : 0;
    var sw = Math.sin(tq * 2.6) * (0.05 + shake * 0.35);
    var lampX = 640 + Math.sin(sw) * 70, lampY = 175;
    var LLib = libLight(env, 'cellar', P, { x: 0, y: -1, k: 0.6, key: P.key, back: P.rim, bk: 0.5 });
    pf(g, null);
    g.save(); plx(g, cam, 0.5); put(g, cellarLayer(g, env, pl), XL, YT);
    g.strokeStyle = rgba('#000000', 0.6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(640, 20); g.lineTo(lampX, lampY - 14); g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, glowSprite(g, env, P.key), lampX, lampY, 420, 0.5 * (0.92 + 0.08 * Math.sin(tq * 13)) * (1 - shake * 0.3 * h2(1, Math.floor(tq * 12))));
    g.restore();
    g.fillStyle = mix('#2a2622', P.near, 0.2); g.beginPath(); g.moveTo(lampX - 16, lampY - 4); g.lineTo(lampX + 16, lampY - 4); g.lineTo(lampX + 8, lampY - 16); g.lineTo(lampX - 8, lampY - 16); g.closePath(); g.fill();
    disc(g, lampX, lampY + 2, 7, lt(P.key, 0.5));
    g.restore();
    /* the sheltering people on benches along the back wall */
    g.save(); plx(g, cam, 0.8);
    var n = Math.max(0, pl.n - (pl.family ? 4 : 0));
    for (i = 0; i < n; i++) fig(g, 280 + i * 600 / Math.max(1, n), 446, 180, { nation: 'civ', dress: ['coat', 'woman', 'suit', 'worker'][i % 4], pose: i % 3 === 1 ? 'grieve' : 'sit', face: i % 2 ? -1 : 1, t: tq, light: LLib, seed: pl.sd + i });
    g.restore();
    if (pl.dust) {
      g.save(); plx(g, cam, 0.7);
      for (i = 0; i < 6; i++) {
        var dx = 300 + i * 130 + h2(pl.sd, i) * 40, a = 0.08 + shake * 0.5;
        var gr = g.createLinearGradient(0, 70, 0, 400); gr.addColorStop(0, rgba('#e0d0b0', a)); gr.addColorStop(1, rgba('#e0d0b0', 0));
        g.fillStyle = gr; g.beginPath(); g.moveTo(dx - 3, 70); g.lineTo(dx + 3, 70); g.lineTo(dx + 26, 400); g.lineTo(dx - 26, 400); g.closePath(); g.fill();
      }
      dust(g, lampX, 260, 600, 360, { t: tm, n: 50 + Math.round(shake * 80), col: mix(P.key, '#e8dcc0', 0.5), a: 0.3 + shake * 0.4 });
      g.restore();
    }
    /* the family in the foreground: mother holding a child, father, grandmother */
    g.save(); plx(g, cam, 1.25);
    if (pl.family) {
      g.fillStyle = mix('#2a1e16', P.near, 0.3); g.fillRect(240, 500, 700, 16); g.fillRect(260, 516, 12, 90); g.fillRect(910, 516, 12, 90);
      fig(g, 330, 590, 330, { nation: 'civ', dress: 'coat', pose: voiced(env) ? 'speak' : 'sit', talk: voiced(env), face: 1, t: tq, light: LLib, seed: pl.sd + 11 });
      fig(g, 520, 590, 310, { nation: 'civ', dress: 'woman', pose: 'hold', face: 1, t: tq, light: LLib, seed: pl.sd + 12 });
      fig(g, 600, 590, 170, { nation: 'civ', dress: 'child', pose: 'sit', face: -1, t: tq, light: LLib, seed: pl.sd + 13 });
      fig(g, 800, 590, 300, { nation: 'civ', dress: 'woman', pose: 'grieve', face: -1, t: tq, light: LLib, seed: pl.sd + 14, props: ['grey'] });
    } else {
      fig(g, 900, 600, 340, { nation: 'civ', dress: 'coat', pose: voiced(env) ? 'speak' : 'sit', talk: voiced(env), face: -1, t: tq, light: LLib, seed: pl.sd + 15 });
    }
    g.restore();
    pf(g, 'people');
  }

  /* ------------------------------------------------------------------
     15. RUINS — the morning after
     p: skyMode, smoke, n, snow, rain, landmark
     ------------------------------------------------------------------ */
  /* a gutted façade: jagged top, empty windows cut through to the sky */
  function ruinShell(c, x, base, w, h, R, L, holesOut) {
    var i, k, top = base - h, prof = [], n = Math.max(3, Math.floor(w / 14));
    for (i = 0; i <= n; i++) prof.push([x + i * w / n, top + (R() < 0.35 ? R() * h * 0.45 : R() * h * 0.08)]);
    function path(cc, dx, dy) {
      cc.beginPath(); cc.moveTo(x + dx, base + dy);
      for (var q = 0; q <= n; q++) cc.lineTo(prof[q][0] + dx, prof[q][1] + dy);
      cc.lineTo(x + w + dx, base + dy); cc.closePath();
    }
    c.fillStyle = L.rim; path(c, L.lx * 1.8, L.ly * 1.8); c.fill();
    c.fillStyle = L.body; path(c, 0, 0); c.fill();
    c.save(); path(c, 0, 0); c.clip();
    c.fillStyle = rgba(L.lit, L.sideA); c.fillRect(L.lx < 0 ? x : x + w * 0.82, top, w * 0.18, h);
    c.fillStyle = vgrad(c, top, base, [0, rgba(L.lit, 0.12), 1, rgba('#000000', 0.2)]); c.fillRect(x, top, w, h);
    /* scorch above windows */
    var fh = 22 + R() * 6, cw = 16 + R() * 5, rows = Math.floor((h - 10) / fh), cols = Math.floor((w - 6) / cw);
    for (i = 0; i < rows; i++) for (k = 0; k < cols; k++) {
      var wx = x + 5 + k * cw + cw * 0.2, wy = base - 10 - (i + 1) * fh + fh * 0.2;
      c.fillStyle = rgba('#000000', 0.25); c.fillRect(wx - 2, wy - 6, cw * 0.6 + 4, 6);
      holesOut.push([wx, wy, cw * 0.6, fh * 0.62]);
      c.fillStyle = rgba(L.lit, 0.25); c.fillRect(L.lx < 0 ? wx - 1.5 : wx + cw * 0.6, wy, 1.5, fh * 0.62);
    }
    c.restore();
  }
  function ruinsPlan(p, env) {
    var C = store(env);
    if (C.ruPlan) return C.ruPlan;
    var sd = seedOf(env), R = rng(sd * 23 + 1), lm = LMK[p.landmark] ? p.landmark : '';
    var genbaku = lm === 'genbaku';
    var P = scheme(p, env, 'dawn');
    var pl = { P: P, sd: sd, lm: lm, genbaku: genbaku, smoke: flag01(p.smoke, !genbaku), n: inum(p.n, genbaku ? 2 : 5, 0, 16),
      snowy: flag01(p.snow, false), rainy: flag01(p.rain, genbaku), dir: R() < 0.5 ? 1 : -1, R: R };
    pl.lx = P.mode === 'dawn' || P.mode === 'dusk' ? 0.8 * pl.dir : -0.5;
    pl.ly = P.mode === 'dawn' || P.mode === 'dusk' ? -0.4 : -0.85;
    pl.sunX = pl.lx > 0 ? 1060 : 220;
    pl.style = LM_STYLE[lm] || 'generic';
    pl.lmX = pl.dir > 0 ? 450 : 830;
    var sz = LM_SIZE[lm] || [260, 0];
    pl.lmH = lm === 'stpauls' ? 300 : sz[0] * 0.95;
    pl.dmg = { stpauls: 0, bigben: 0.1, eiffel: 0, liberty: 0, capitol: 0, kremlin: 0.1, galata: 0.1, hagia: 0, ankara: 0, fuji: 0, pagoda: 0.2, diet: 0.15, colosseum: 0 }[lm];
    if (pl.dmg === undefined) pl.dmg = 0.85;
    C.ruPlan = pl;
    return pl;
  }
  SC.ruins = function (g, t, p, env) {
    p = p || {};
    var pl = ruinsPlan(p, env), P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), C = store(env), i;
    var LLib = libLight(env, 'ruins', P, { x: pl.lx, y: pl.ly, k: pl.genbaku ? 0.3 : 0.5, key: P.key, back: P.rim, bk: 0.45 });
    if (!C.ruSky) {
      var gl = [{ x: pl.sunX, y: 300, rx: 700, ry: 260, c: P.glow, a: pl.genbaku ? 0.15 : 0.5 }];
      C.ruSky = skyLayer(g, env, P, { hor: 430, seed: pl.sd, stars: 0, glows: gl, key: 'ru' });
      C.ruDeck = cloudDeck(g, env, 'ru', P, { mode: P.mode, lx: pl.lx, ly: pl.ly, y0: 0, y1: 220, seed: pl.sd, dense: 0.7, storm: pl.genbaku || pl.rainy, glowX: pl.sunX });
    }
    pf(g, null);
    g.save(); plx(g, cam, 0.03); drawSkyLayer(g, C.ruSky); g.restore();
    drawDeck(g, cam, C.ruDeck, tm);
    /* god rays from the low sun through the smoke */
    if (!pl.genbaku && !pl.rainy) { g.save(); plx(g, cam, 0.1); godrays(g, pl.sunX, 250, { ang: pl.lx > 0 ? 200 : -20, spread: 44, n: 6, len: 1300, col: P.glow, a: 0.06, t: tm, w: 70 }); g.restore(); }
    /* far: a hazy broken skyline and the landmark */
    if (!C.ruFar) {
      C.ruFar = sprite(g, env, 'rufar', FW + 120, 300, function (c) {
        c.translate(-XL + 60, -140);
        var bl = genSkyline(pl.style, XL - 60, XR + 60, 400, 20, 80, pl.sd + 5, 12);
        var L = planeL(P, pl.lx, pl.ly, { body: mix(P.far, P.haze, 0.5), lit: mix(P.far, P.lit, 0.4), rim: mix(P.rim, P.haze, 0.4), rimW: 1, sideA: 0.25, lights: 0, snow: pl.snowy });
        paintPlane(c, bl, L);
        c.globalCompositeOperation = 'destination-out';
        var R2 = rng(pl.sd + 77);
        for (var q = 0; q < 50; q++) { var bx = XL + R2() * FW; c.beginPath(); c.moveTo(bx, 300); c.lineTo(bx + 10 + R2() * 30, 330 - R2() * 60); c.lineTo(bx + 40 + R2() * 30, 300); c.closePath(); c.fill(); }
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = vgrad(c, 330, 406, [0, rgba(P.haze, 0), 1, rgba(P.haze, 0.85)]); c.fillRect(XL - 60, 330, FW + 120, 110);
      }, 0.6);
      if (pl.lm) {
        var LL = planeL(P, pl.lx, pl.ly, { body: mix(P.mid2, P.far, 0.45), lit: P.lit, rim: lt(P.rim, 0.1), rimW: 1.8, sideA: 0.45, lights: 0, upA: 0, topA: 0.1 });
        LL.haze = P.haze; LL.hazeA = 0.18;
        C.ruLm = landmarkSprite(g, env, pl.lm, pl.lmH, LL, pl.dmg, 'ruins');
      }
      C.ruMid = sprite(g, env, 'rumid', FW + 200, 420, function (c) {
        c.translate(-XL + 100, -(470 - 420));
        var R3 = rng(pl.sd + 31), x = XL - 100, holes = [];
        var L = { body: mix(P.mid2, P.near, 0.2), lit: P.lit, rim: lt(P.rim, 0.15), lx: pl.lx, ly: pl.ly, sideA: 0.35 };
        while (x < XR + 100) {
          var w = 70 + R3() * 120, hh = 90 + R3() * 180;
          if (pl.lm && Math.abs(x + w / 2 - pl.lmX) < 170) { x += w * 0.6; continue; }
          if (R3() < 0.75) ruinShell(c, x, 470, w, hh, R3, L, holes);
          x += w + 20 + R3() * 90;
        }
        c.globalCompositeOperation = 'destination-out';
        for (var q = 0; q < holes.length; q++) if (R3() < 0.85) c.fillRect(holes[q][0], holes[q][1], holes[q][2], holes[q][3]);
        c.globalCompositeOperation = 'source-over';
        /* a lone chimney stack and a leaning girder */
        c.fillStyle = mix(P.mid2, P.near, 0.3); c.fillRect(pl.lmX + pl.dir * 330, 470 - 250, 18, 250);
        c.fillStyle = vgrad(c, 400, 470, [0, rgba(P.haze, 0), 1, rgba(P.haze, 0.55)]); c.fillRect(XL - 100, 400, FW + 200, 70);
      }, 0.7);
    }
    g.save(); plx(g, cam, 0.25); put(g, C.ruFar, XL - 60, 140); g.restore();
    if (pl.lm && C.ruLm) { g.save(); plx(g, cam, 0.35); put(g, C.ruLm.sp, pl.lmX + C.ruLm.ox, 452 + C.ruLm.oy); g.restore(); }
    pf(g, 'far');
    /* lingering smoke from smouldering ruins */
    if (pl.smoke) {
      g.save(); plx(g, cam, 0.45);
      var SL = smokeLayerBegin(g, env, 'rusmoke', 0.26);
      for (i = 0; i < 3; i++) smokeColumn(SL.g, env, 200 + i * 420 + h2(pl.sd, i) * 80, 440, 380, { w0: 40, w1: 300, wind: 0.5 * pl.dir, time: tm + i * 4, rate: 0.025, seed: pl.sd + i, n: 12,
        dark: mix('#4a4644', P.haze, 0.35), lit: mix(P.key, '#a09080', 0.5), top: mix(P.cloud, P.haze, 0.4), a: 0.55, litH: 0.25, topA: 0.4 });
      smokeLayerEnd(g, SL);
      g.restore();
    }
    g.save(); plx(g, cam, 0.6); put(g, C.ruMid, XL - 100, 50); g.restore();
    /* the street: broken paving, scattered brick, puddles catching the sky */
    if (!C.ruGround) C.ruGround = sprite(g, env, 'rugr', FW + 240, YB - 440, function (c) {
      c.translate(-XL + 120, -440);
      var R5 = rng(pl.sd + 91), q;
      c.fillStyle = vgrad(c, 450, YB, [0, mix(P.mid2, P.haze, 0.4), 0.35, mix(P.mid2, P.near, 0.3), 1, P.near]);
      c.fillRect(XL - 120, 440, FW + 240, YB - 440);
      for (q = 0; q < 260; q++) {
        var z = Math.pow(R5(), 1.3), y = 456 + z * (YB - 456), x = XL - 100 + R5() * (FW + 200), s = 2 + z * 12;
        c.fillStyle = rgba(R5() < 0.6 ? '#6a4636' : (R5() < 0.5 ? '#000000' : P.lit), 0.12 + R5() * 0.22);
        c.fillRect(x, y, s * (1 + R5()), s * 0.45);
      }
      for (q = 0; q < 6; q++) {
        var py = 470 + R5() * 90, px = XL + R5() * FW, pw = 40 + (py - 460) * 1.2;
        c.fillStyle = rgba(pl.genbaku ? '#8a8a86' : P.glow, 0.22); c.beginPath(); c.ellipse(px, py, pw, pw * 0.08, 0, 0, TAU); c.fill();
      }
    }, 0.6);
    g.save(); plx(g, cam, 0.75); put(g, C.ruGround, XL - 120, 440); g.restore();
    pf(g, 'mid');
    /* survivors in the street */
    g.save(); plx(g, cam, 0.85);
    var n = pl.n, poses = pl.genbaku ? ['grieve', 'stand'] : ['walk', 'stand', 'grieve', 'hold', 'walk', 'stand'], k;
    for (k = 0; k < n; k++) {
      var fx = 240 + k * 820 / Math.max(1, n) + h2(pl.sd, k) * 40, fy = 500 + (k % 3) * 14, fh = 120 + (k % 3) * 14;
      var pose = poses[k % poses.length], walk = pose === 'walk';
      if (walk) fx += Math.sin(k) * 0 + (tq / dur) * 60 * (k % 2 ? -1 : 1);
      fig(g, fx, fy, fh, { nation: pl.style === 'stalingrad' && !pl.genbaku ? (k % 2 ? 'su' : 'civ') : 'civ', dress: ['coat', 'woman', 'worker', 'coat', 'woman'][k % 5],
        pose: (voiced(env) && k === 0) ? 'speak' : pose, talk: voiced(env) && k === 0, face: k % 2 ? -1 : 1, t: tq, phase: h2(k, 3), light: LLib, seed: pl.sd + k });
    }
    g.restore();
    /* foreground rubble heaps, broken beams */
    if (!C.ruFg) C.ruFg = sprite(g, env, 'rufg', FW + 280, 240, function (c) {
      c.translate(-XL + 140, -(YB - 240));
      var R4 = rng(pl.sd + 55), q, bx, heapCol = mix(P.near, '#3a2e28', 0.25);
      for (q = 0; q < 5; q++) {
        bx = XL - 60 + q * 380 + R4() * 120; var hw = 280 + R4() * 220, hh2 = 90 + R4() * 110;
        c.fillStyle = lt(P.rim, 0.1);
        c.beginPath(); c.moveTo(bx - hw / 2, YB); c.lineTo(bx - hw * 0.3, YB - hh2 * 0.6 - 2); c.lineTo(bx - hw * 0.05 + pl.lx * 2, YB - hh2 - 2 + pl.ly * 2); c.lineTo(bx + hw * 0.25, YB - hh2 * 0.7 - 2); c.lineTo(bx + hw / 2, YB); c.closePath(); c.fill();
        c.fillStyle = heapCol;
        c.beginPath(); c.moveTo(bx - hw / 2, YB); c.lineTo(bx - hw * 0.3, YB - hh2 * 0.6); c.lineTo(bx - hw * 0.05, YB - hh2); c.lineTo(bx + hw * 0.25, YB - hh2 * 0.7); c.lineTo(bx + hw / 2, YB); c.closePath(); c.fill();
        for (var b = 0; b < 30; b++) { c.fillStyle = rgba(R4() < 0.5 ? '#7a4a38' : '#000000', 0.18 + R4() * 0.2); c.fillRect(bx + (R4() - 0.5) * hw * 0.8, YB - R4() * hh2 * 0.8, 6 + R4() * 8, 3 + R4() * 3); }
        c.save(); c.translate(bx + (R4() - 0.5) * hw * 0.4, YB - hh2 * 0.6); c.rotate(-0.4 - R4() * 0.6);
        c.fillStyle = mix(P.near, '#2a1e18', 0.3); c.fillRect(0, -5, 90 + R4() * 60, 10); c.fillStyle = rgba(P.rim, 0.6); c.fillRect(0, -5, 90, 1.5); c.restore();
      }
    }, 0.8);
    g.save(); plx(g, cam, 1.3); put(g, C.ruFg, XL - 140, YB - 240); g.restore();
    pf(g, 'fg');
    g.save(); plx(g, cam, 1.3);
    if (pl.rainy) rain(g, { t: tm, n: lowQ(env) ? 150 : 260, ang: 8, len: 24, col: pl.genbaku ? '#111111' : '#b8c4cc', a: pl.genbaku ? 0.5 : 0.35, seed: pl.sd });
    if (pl.snowy) snow(g, { t: tm, n: lowQ(env) ? 120 : 220, size: 2.2, wind: 0.3, col: '#eef3f7', a: 0.85, seed: pl.sd });
    if (!pl.genbaku && !pl.rainy && !pl.snowy) dust(g, pl.sunX, 300, 900, 400, { t: tm, n: 40, col: P.glow, a: 0.3 });
    g.restore();
  };
  SC.ruins.mood = function (p) {
    p = p || {};
    if (p.landmark === 'genbaku') return 'ash';
    if (p.snow) return 'snow';
    return skyMood(p, 'dawn');
  };

  /* ------------------------------------------------------------------
     16. FACTORY — war production
     p: kind planes·tanks·ships·shells, women, sparks, line
     ------------------------------------------------------------------ */
  function factoryPlan(p, env) {
    var C = store(env);
    if (C.faPlan) return C.faPlan;
    var sd = seedOf(env), R = rng(sd * 29 + 3), kind = str(p.kind, 'planes');
    if (kind !== 'tanks' && kind !== 'ships' && kind !== 'shells') kind = 'planes';
    var P = scheme(p, env, 'night');
    var pl = { P: P, sd: sd, kind: kind, women: flag01(p.women, kind === 'shells'), sparks: flag01(p.sparks, true), line: flag01(p.line, true),
      VP: [700, 250], dir: R() < 0.5 ? 1 : -1, R: R };
    C.faPlan = pl;
    return pl;
  }
  /* perspective helpers: depth z (1 = near) → screen */
  function fz(pl, x0, y0, z) { return [pl.VP[0] + (x0 - pl.VP[0]) / z, pl.VP[1] + (y0 - pl.VP[1]) / z]; }

  function factoryHall(g, env, pl) {
    var P = pl.P;
    return sprite(g, env, 'fahall', FW, FH, function (c) {
      c.translate(-XL, -YT);
      var z, i, VP = pl.VP, steel = mix('#2a3038', P.near, 0.3), glass = mix(P.rim, '#dfe8ee', 0.2);
      c.fillStyle = vgrad(c, YT, YB, [0, mix(P.near, '#000', 0.2), 0.45, mix(P.mid2, P.near, 0.4), 1, mix(P.near, '#000', 0.25)]);
      c.fillRect(XL, YT, FW, FH);
      /* the far end wall, glowing with the furnace or doors */
      var fa = fz(pl, -300, -200, 14), fb = fz(pl, 1700, 470, 14);
      c.fillStyle = mix(P.key, P.mid2, 0.55); c.fillRect(fa[0], fa[1], fb[0] - fa[0], fb[1] - fa[1]);
      ellGlow(c, VP[0], VP[1] + 20, 220, 90, [0, rgba(P.key, 0.45), 1, rgba(P.key, 0)]);
      /* floor */
      var fl1 = fz(pl, -600, 470, 1), fl2 = fz(pl, -600, 470, 14), fr1 = fz(pl, 2000, 470, 1), fr2 = fz(pl, 2000, 470, 14);
      c.fillStyle = vgrad(c, fl2[1], YB, [0, mix('#4a4a44', P.near, 0.55), 1, mix('#2a2a26', P.near, 0.5)]);
      c.beginPath(); c.moveTo(fl1[0], YB + 80); c.lineTo(fl2[0], fl2[1]); c.lineTo(fr2[0], fr2[1]); c.lineTo(fr1[0], YB + 80); c.closePath(); c.fill();
      c.strokeStyle = rgba('#d8c060', 0.25); c.lineWidth = 2;
      var s1 = fz(pl, 250, 470, 1), s2 = fz(pl, 250, 470, 14), s3 = fz(pl, 1150, 470, 1), s4 = fz(pl, 1150, 470, 14);
      c.beginPath(); c.moveTo(s1[0], s1[1]); c.lineTo(s2[0], s2[1]); c.moveTo(s3[0], s3[1]); c.lineTo(s4[0], s4[1]); c.stroke();
      /* side walls with windows */
      for (z = 1; z < 14; z *= 1.22) {
        var wl = fz(pl, -600, 380, z), wr = fz(pl, 2000, 380, z), wt = fz(pl, -600, 120, z), wtr = fz(pl, 2000, 120, z), ww = 60 / z;
        c.fillStyle = rgba(glass, 0.16 * (1 - z / 16)); c.fillRect(wt[0] + 4 / z, wt[1], ww, wl[1] - wt[1]); c.fillRect(wtr[0] - ww - 4 / z, wtr[1], ww, wr[1] - wtr[1]);
      }
      /* sawtooth roof: glazed north lights between steel trusses */
      for (z = 1; z < 14; z *= 1.16) {
        var z2 = z * 1.16, a1 = fz(pl, -600, -40, z), a2 = fz(pl, 2000, -40, z), b1 = fz(pl, -600, -140, z2), b2 = fz(pl, 2000, -140, z2), c1 = fz(pl, -600, -40, z2), c2 = fz(pl, 2000, -40, z2);
        var fog = clamp(z / 14, 0, 1);
        c.fillStyle = mix(glass, P.near, 0.35 + fog * 0.5);
        c.beginPath(); c.moveTo(a1[0], a1[1]); c.lineTo(a2[0], a2[1]); c.lineTo(b2[0], b2[1]); c.lineTo(b1[0], b1[1]); c.closePath(); c.fill();
        c.fillStyle = mix(steel, P.near, fog * 0.4);
        c.beginPath(); c.moveTo(b1[0], b1[1]); c.lineTo(b2[0], b2[1]); c.lineTo(c2[0], c2[1]); c.lineTo(c1[0], c1[1]); c.closePath(); c.fill();
        /* truss web */
        c.strokeStyle = mix(steel, '#000', 0.3); c.lineWidth = Math.max(0.6, 3 / z);
        var t1 = fz(pl, -600, -40, z), t2 = fz(pl, 2000, -40, z);
        c.beginPath(); c.moveTo(t1[0], t1[1]); c.lineTo(t2[0], t2[1]); c.stroke();
        c.lineWidth = Math.max(0.4, 1.6 / z); c.beginPath();
        for (i = 0; i < 12; i++) { var q1 = fz(pl, -600 + i * 217, -40, z), q2 = fz(pl, -600 + (i + 0.5) * 217, -100, z), q3 = fz(pl, -600 + (i + 1) * 217, -40, z); c.moveTo(q1[0], q1[1]); c.lineTo(q2[0], q2[1]); c.lineTo(q3[0], q3[1]); }
        c.stroke();
      }
      /* columns */
      for (z = 1.3; z < 14; z *= 1.45) {
        for (i = -1; i <= 1; i += 2) {
          var cb = fz(pl, 640 + i * 760, 470, z), ct = fz(pl, 640 + i * 760, -40, z);
          c.fillStyle = mix(steel, P.near, clamp(z / 16, 0, 0.8)); c.fillRect(cb[0] - 9 / z, ct[1], 18 / z, cb[1] - ct[1]);
          c.fillStyle = rgba(P.key, 0.2 * (1 - z / 16)); c.fillRect(cb[0] - 9 / z, ct[1], 3 / z, cb[1] - ct[1]);
        }
      }
    }, 0.7);
  }

  SC.factory = function (g, t, p, env) {
    p = p || {};
    var pl = factoryPlan(p, env), P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), i, z;
    var LLib = libLight(env, 'fac', P, { x: 0.3, y: -0.9, k: 0.55, key: P.key, back: P.rim, bk: 0.5 });
    var aL = { lx: 0.3, ly: -0.9, key: mix(P.key, P.mid2, 0.35), dark: P.near, amb: P.mid, rim: lt(P.rim, 0.1), id: 'fac' };
    pf(g, null);
    if (pl.kind === 'ships') return shipyard(g, t, p, env, pl, cam, LLib, aL, tm, tq, dur);
    g.save(); plx(g, cam, 0.4); put(g, factoryHall(g, env, pl), XL, YT); g.restore();
    /* shafts of cool light down through the north lights, dust in them */
    g.save(); plx(g, cam, 0.45);
    for (i = 0; i < 4; i++) {
      z = 1.4 + i * 1.3;
      var top = fz(pl, 200 + i * 260, -90, z), bot = fz(pl, 380 + i * 260, 470, z * 0.8), w0 = 80 / z, w1 = 240 / z;
      var gr = g.createLinearGradient(top[0], top[1], bot[0], bot[1]);
      gr.addColorStop(0, rgba(P.rim, 0.2)); gr.addColorStop(1, rgba(P.rim, 0));
      g.fillStyle = gr; g.save(); g.globalCompositeOperation = 'lighter';
      g.beginPath(); g.moveTo(top[0] - w0, top[1]); g.lineTo(top[0] + w0, top[1]); g.lineTo(bot[0] + w1, bot[1]); g.lineTo(bot[0] - w1, bot[1]); g.closePath(); g.fill();
      g.restore();
    }
    dust(g, 640, 250, 1000, 400, { t: tm, n: 50, col: P.rim, a: 0.3 });
    /* hanging lamps with their pools */
    var gs = glowSprite(g, env, P.key);
    for (z = 1.2; z < 10; z *= 1.5) {
      for (i = -1; i <= 1; i += 2) {
        var lp = fz(pl, 640 + i * 380, 60, z), fp = fz(pl, 640 + i * 380, 470, z);
        g.strokeStyle = rgba('#000000', 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(lp[0], fz(pl, 0, -40, z)[1]); g.lineTo(lp[0], lp[1]); g.stroke();
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, gs, lp[0], lp[1], 110 / z + 10, 0.45); glow(g, gs, fp[0], fp[1], 180 / z, 0.18); g.restore();
        g.fillStyle = mix('#2a2e34', P.near, 0.2); g.beginPath(); g.moveTo(lp[0] - 14 / z, lp[1]); g.lineTo(lp[0] + 14 / z, lp[1]); g.lineTo(lp[0] + 5 / z, lp[1] - 8 / z); g.lineTo(lp[0] - 5 / z, lp[1] - 8 / z); g.closePath(); g.fill();
      }
    }
    /* the travelling gantry crane */
    var gz = 2.2 + Math.sin(tm * 0.25) * 0.3, g1 = fz(pl, -600, -20, gz), g2 = fz(pl, 2000, -20, gz);
    g.fillStyle = mix('#3a3a30', P.near, 0.2); g.fillRect(g1[0], g1[1] - 10 / gz, g2[0] - g1[0], 22 / gz);
    g.fillStyle = rgba('#d8b040', 0.35); g.fillRect(g1[0], g1[1] - 10 / gz, g2[0] - g1[0], 3 / gz);
    var hx = fz(pl, 640 + Math.sin(tm * 0.3) * 300, -20, gz), hb = fz(pl, 640 + Math.sin(tm * 0.3) * 300, 200, gz);
    g.strokeStyle = rgba('#000000', 0.6); g.lineWidth = 1.5; g.beginPath(); g.moveTo(hx[0], hx[1]); g.lineTo(hb[0], hb[1]); g.stroke();
    g.fillStyle = mix('#3a3a30', P.near, 0.2); g.fillRect(hb[0] - 6, hb[1], 12, 10);
    g.restore();
    pf(g, 'hall');
    /* the product line, far to near */
    g.save(); plx(g, cam, 0.7);
    var sparks = [];
    if (pl.line) {
      var zs = pl.kind === 'planes' ? [9, 6.8, 5, 3.7, 2.7, 1.95, 1.42] : (pl.kind === 'tanks' ? [8, 6, 4.5, 3.3, 2.4, 1.75, 1.3] : [7, 5, 3.6, 2.6, 1.9, 1.4]), k;
      for (k = 0; k < zs.length; k++) {
        z = zs[k];
        var side = (zs.length - k) % 2 ? 1 : -1, base = fz(pl, 700 + side * (pl.kind === 'planes' ? 700 : (pl.kind === 'tanks' ? 560 : 420)), 470, z), sc = 1 / z;
        if (pl.kind === 'planes') {
          aero(g, env, base[0], base[1] - 140 * sc, 1000 * sc, { kind: pmod(pl.sd, 2) ? 'b17' : 'b29', yaw: side > 0 ? -1.05 : PI + 1.05, pitch: 0.03, roll: 0, light: aL, t: 0 });
          fig(g, base[0] - side * 230 * sc, base[1], 180 * sc, { nation: 'civ', dress: pl.women ? 'woman' : 'worker', hat: pl.women ? 'scarf' : 'cap', pose: 'stand', face: -side, t: tq, light: LLib, seed: pl.sd + k });
          sparks.push([base[0] - side * 120 * sc, base[1] - 150 * sc, sc]);
        } else if (pl.kind === 'tanks') {
          vehicle(g, base[0], base[1], 560 * sc, { kind: pmod(pl.sd, 2) ? 't34' : 'sherman', face: side > 0 ? -1 : 1, light: LLib, t: 0, move: false });
          fig(g, base[0] - side * 330 * sc, base[1], 180 * sc, { nation: 'civ', dress: pl.women ? 'woman' : 'worker', hat: pl.women ? 'scarf' : 'cap', pose: k % 3 ? 'stand' : 'lean', face: -side, t: tq, light: LLib, seed: pl.sd + k });
          sparks.push([base[0] + side * 40 * sc, base[1] - 120 * sc, sc]);
        } else {
          /* shells: a long bench of shells, inspectors in headscarves */
          var b1 = fz(pl, 640 + side * 330 - 160, 400, z), b2 = fz(pl, 640 + side * 330 + 160, 400, z);
          g.fillStyle = mix('#4a3a2a', P.near, 0.3); g.fillRect(b1[0], b1[1], b2[0] - b1[0], 14 * sc);
          for (i = 0; i < 12; i++) {
            var sx = b1[0] + (i + 0.5) * (b2[0] - b1[0]) / 12, sw = 11 * sc, sh = 46 * sc;
            g.fillStyle = mix('#b08a4a', P.key, 0.2); g.fillRect(sx - sw / 2, b1[1] - sh, sw, sh);
            g.beginPath(); g.moveTo(sx - sw / 2, b1[1] - sh); g.quadraticCurveTo(sx, b1[1] - sh - 26 * sc, sx + sw / 2, b1[1] - sh); g.fill();
            g.fillStyle = rgba('#fff0c0', 0.5); g.fillRect(sx - sw / 2 + 1, b1[1] - sh, sw * 0.25, sh);
          }
          fig(g, (b1[0] + b2[0]) / 2, base[1], 175 * sc, { nation: 'civ', dress: 'woman', hat: 'scarf', pose: 'lean', face: -side, t: tq, light: LLib, seed: pl.sd + k });
        }
      }
    }
    g.restore();
    pf(g, 'line');
    /* welding arcs and their sparks, on twos */
    if (pl.sparks && sparks.length) factorySparks(g, env, pl, cam, sparks, tq);
    /* the foreman (speaks) and workers near the camera */
    g.save(); plx(g, cam, 1.25);
    fig(g, pl.dir > 0 ? 1080 : 200, 600, 340, { nation: 'civ', dress: 'suit', hat: 'fedora', pose: voiced(env) ? 'speak' : 'stand', talk: voiced(env), face: pl.dir > 0 ? -1 : 1, t: tq, light: LLib, seed: pl.sd + 40 });
    fig(g, pl.dir > 0 ? 250 : 1030, 610, 320, { nation: 'civ', dress: pl.women ? 'woman' : 'worker', hat: pl.women ? 'scarf' : 'cap', pose: 'stand', face: pl.dir > 0 ? 1 : -1, t: tq, light: LLib, seed: pl.sd + 41 });
    g.restore();
    pf(g, 'fg');
  };
  SC.factory.mood = function () { return 'night'; };

  function factorySparks(g, env, pl, cam, pts, tq) {
    var i, k, gs = glowSprite(g, env, '#cfe8ff'), fr = Math.floor(tq * 12);
    g.save(); plx(g, cam, 0.72); g.globalCompositeOperation = 'lighter';
    for (i = 0; i < pts.length; i++) {
      var on = h2(i, Math.floor(fr / 3)) < 0.7;
      if (!on) continue;
      var x = pts[i][0], y = pts[i][1], s = pts[i][2] * 3;
      glow(g, gs, x, y, 60 * s + 20, 0.6 + 0.4 * h2(i, fr));
      spark(g, x, y, 8 * s + 4, '#ffffff', 0.9);
      for (k = 0; k < 10; k++) {
        var a = -PI / 2 + (h2(k, fr + i) - 0.5) * 2.4, sp = 20 + h2(k * 3, fr) * 60, age = h2(k + 7, fr);
        var ex = x + Math.cos(a) * sp * s * age, ey = y + Math.sin(a) * sp * s * age + 40 * s * age * age;
        g.strokeStyle = rgba('#ffb347', 0.8 * (1 - age)); g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a) * 5 * s, ey - Math.sin(a) * 5 * s - 3 * s); g.stroke();
      }
    }
    g.restore();
  }

  /* the shipyard at night: a hull on the slipway under cranes, arc light */
  function shipyard(g, t, p, env, pl, cam, LLib, aL, tm, tq, dur) {
    var P = pl.P, C = store(env), i;
    if (!C.faSky) {
      var PD = copyObj(SKIES.dusk);
      C.faSky = skyLayer(g, env, PD, { hor: 480, seed: pl.sd, stars: 0.5, glows: [{ x: pl.dir > 0 ? 1050 : 230, y: 470, rx: 900, ry: 220, c: PD.glow, a: 0.55 }, { x: 640, y: 420, rx: 700, ry: 160, c: '#9fc4e8', a: 0.18 }], key: 'fa' });
    }
    g.save(); plx(g, cam, 0.03); drawSkyLayer(g, C.faSky); g.restore();
    /* cranes: steel lattice silhouettes, rim-lit by the arc light */
    g.save(); plx(g, cam, 0.3);
    for (i = 0; i < 5; i++) {
      var cx = 60 + i * 300, ch = 330 + (i % 2) * 50, arm = (i % 2 ? -1 : 1) * (200 + i * 10), by = 470;
      g.strokeStyle = mix(P.near, '#1a1c22', 0.3); g.lineWidth = 9;
      g.beginPath(); g.moveTo(cx - 8, by); g.lineTo(cx - 3, by - ch); g.moveTo(cx + 8, by); g.lineTo(cx + 3, by - ch); g.stroke();
      g.lineWidth = 2; g.beginPath(); for (var q = 0; q < 12; q++) { g.moveTo(cx - 7, by - q * ch / 12); g.lineTo(cx + 7, by - (q + 1) * ch / 12); } g.stroke();
      g.lineWidth = 6; g.beginPath(); g.moveTo(cx, by - ch); g.lineTo(cx + arm, by - ch + 16); g.moveTo(cx, by - ch - 40); g.lineTo(cx + arm, by - ch + 16); g.moveTo(cx, by - ch - 40); g.lineTo(cx - arm * 0.3, by - ch + 8); g.stroke();
      g.strokeStyle = rgba('#cfe8ff', 0.5); g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - 8, by); g.lineTo(cx - 3, by - ch); g.lineTo(cx + arm, by - ch + 16); g.stroke();
      g.strokeStyle = rgba('#000000', 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + arm * 0.8, by - ch + 16); g.lineTo(cx + arm * 0.8, by - ch + 140 + Math.sin(tm * 0.4 + i) * 20); g.stroke();
    }
    g.restore();
    /* the hull on its slipway, running out of frame, with scaffolding */
    g.save(); plx(g, cam, 0.6);
    g.fillStyle = mix('#2a2622', P.near, 0.3); g.fillRect(XL, 470, FW, YB - 470);
    g.fillStyle = mix('#4a3a2a', P.near, 0.35); for (i = 0; i < 30; i++) g.fillRect(XL + i * 56, 486, 40, 10);
    ship(g, 640, 482, 1500, { kind: 'liberty', face: -pl.dir, light: LLib, t: tq, wake: 0, lights: 0.3 });
    g.strokeStyle = rgba(mix('#8a7a5a', P.near, 0.2), 0.85); g.lineWidth = 2.4;
    g.beginPath();
    for (i = 0; i < 26; i++) { var sx = XL + 40 + i * 60; g.moveTo(sx, 490); g.lineTo(sx, 330); }
    for (i = 0; i < 5; i++) { g.moveTo(XL, 480 - i * 36); g.lineTo(XR, 480 - i * 36); }
    g.stroke();
    g.restore();
    var sparks = [];
    for (i = 0; i < 7; i++) sparks.push([140 + i * 170, 430 - (i % 3) * 36, 0.55]);
    if (pl.sparks) factorySparks(g, env, pl, cam, sparks, tq);
    g.save(); plx(g, cam, 1.25);
    fig(g, pl.dir > 0 ? 1080 : 200, 600, 340, { nation: 'civ', dress: 'suit', hat: 'fedora', pose: voiced(env) ? 'speak' : 'stand', talk: voiced(env), face: pl.dir > 0 ? -1 : 1, t: tq, light: LLib, seed: pl.sd + 40 });
    fig(g, pl.dir > 0 ? 260 : 1020, 610, 320, { nation: 'civ', dress: pl.women ? 'woman' : 'worker', hat: pl.women ? 'scarf' : 'cap', pose: 'stand', face: pl.dir > 0 ? 1 : -1, t: tq, light: LLib, seed: pl.sd + 41 });
    g.restore();
  }

  /* ------------------------------------------------------------------
     17. TRAIN — trains
     p: grim (deportation: silent, near-dark, an empty track —
        restrained), snow, night, dir, kind freight·passenger·armoured
     A tracking shot: a small 3-D train holds its place in frame while
     sleepers and telegraph poles race past; wheels and rods turn on
     twos; the steam plume streams back along the train.
     ------------------------------------------------------------------ */
  function trainPlan(p, env) {
    var C = store(env);
    if (C.trPlan) return C.trPlan;
    var sd = seedOf(env), R = rng(sd * 31 + 9), grim = flag01(p.grim, false), night = flag01(p.night, false), snowy = flag01(p.snow, false);
    var kind = str(p.kind, 'freight');
    if (kind !== 'passenger' && kind !== 'armoured' && kind !== 'armored') kind = 'freight';
    if (kind === 'armored') kind = 'armoured';
    var P = scheme(p, env, grim ? 'night' : (night ? 'night' : (snowy ? 'day' : 'dusk')));
    var dir = num(p.dir, 0) < 0 ? -1 : (num(p.dir, 0) > 0 ? 1 : (R() < 0.5 ? 1 : -1));
    var pl = { P: P, sd: sd, grim: grim, night: night || P.night, snowy: snowy, kind: kind, dir: dir, hor: 318 };
    pl.cars = [];
    var i, n = kind === 'armoured' ? 3 : 6;
    for (i = 0; i < n; i++) pl.cars.push(kind === 'freight' ? ['box', 'box', 'flat', 'tank', 'box', 'flat'][pmod(i + sd, 6)] : (kind === 'passenger' ? 'coach' : (i === 1 ? 'aa' : 'turret')));
    C.trPlan = pl;
    return pl;
  }

  /* projector for the train: model metres, x along the track (front +),
     y up, z toward the near side */
  function trainProj(pl, S) {
    var yaw = pl.dir > 0 ? -0.62 : PI + 0.62, M = aeroM(yaw, -0.1, 0), X0 = pl.dir > 0 ? 1010 : 270, Y0 = 470, persp = 0.02;
    return function (x, y, z) {
      var v = mv(M, x, y, z), k = 1 / (1 - v[2] * persp);
      return [X0 + v[0] * S * k, Y0 - v[1] * S * k, v[2], k];
    };
  }
  function tQuad(g, pts, col) { g.beginPath(); for (var q = 0; q < pts.length; q++) g[q ? 'lineTo' : 'moveTo'](pts[q][0], pts[q][1]); g.closePath(); g.fillStyle = col; g.fill(); }
  /* a box with the faces the camera sees: near side (z = z1), front or rear end, top */
  function tBox(g, pr, x0, x1, y0, y1, z0, z1, T, endFront) {
    tQuad(g, [pr(x0, y1, z0), pr(x1, y1, z0), pr(x1, y1, z1), pr(x0, y1, z1)], T.top);
    if (endFront) tQuad(g, [pr(x1, y0, z0), pr(x1, y0, z1), pr(x1, y1, z1), pr(x1, y1, z0)], T.end);
    tQuad(g, [pr(x0, y0, z1), pr(x1, y0, z1), pr(x1, y1, z1), pr(x0, y1, z1)], T.side);
    /* two-tone: the lower band in shadow, a rim of light along the top edge */
    var yb = y0 + (y1 - y0) * 0.3, r0 = pr(x0, y1, z1), r1 = pr(x1, y1, z1);
    tQuad(g, [pr(x0, y0, z1), pr(x1, y0, z1), pr(x1, yb, z1), pr(x0, yb, z1)], 'rgba(0,0,0,0.2)');
    g.strokeStyle = rgba(T.rimC, 0.7); g.lineWidth = Math.max(1, r0[3] * 1.6); g.beginPath(); g.moveTo(r0[0], r0[1]); g.lineTo(r1[0], r1[1]); g.stroke();
  }
  function tWheel(g, pr, x, r, z, ang, T) {
    var k, c = pr(x, r, z), e = [];
    for (k = 0; k < 16; k++) { var a = k / 16 * TAU; e.push(pr(x + Math.cos(a) * r, r + Math.sin(a) * r, z)); }
    tQuad(g, e, T.wheel);
    g.strokeStyle = T.rimC; g.lineWidth = Math.max(1, c[3] * 1.4);
    g.beginPath(); for (k = 0; k < 16; k++) g[k ? 'lineTo' : 'moveTo'](e[k][0], e[k][1]); g.closePath(); g.stroke();
    g.strokeStyle = T.spoke; g.lineWidth = Math.max(0.6, c[3] * 0.8); g.beginPath();
    for (k = 0; k < 6; k++) { var b = ang + k * PI / 3, sp = pr(x + Math.cos(b) * r * 0.85, r + Math.sin(b) * r * 0.85, z); g.moveTo(c[0], c[1]); g.lineTo(sp[0], sp[1]); }
    g.stroke();
  }
  function trainTones(P, pl, base) {
    var key = pl.night ? mix(P.key, P.rim, 0.3) : P.key;
    return { side: mix(mix(P.near, base, 0.55), key, pl.dir > 0 ? 0.12 : 0.05), end: mix(mix(P.near, base, 0.4), key, 0.28), top: mix(mix(P.near, base, 0.5), P.rim, 0.3),
      wheel: mix(P.near, '#1a1a1a', 0.3), rimC: mix(P.rim, key, 0.4), spoke: mix(P.near, '#2a2a2a', 0.2), key: key };
  }

  function trainDraw(g, env, pl, pr, tq, tm) {
    var S0 = 33, P = pl.P, i, T = trainTones(P, pl, pl.kind === 'armoured' ? '#4a5244' : '#3a3c3e'), ang = -tq * 7;
    var carT = trainTones(P, pl, pl.kind === 'passenger' ? '#4a3a32' : (pl.kind === 'armoured' ? '#4a5244' : '#5a3e30'));
    /* the train's shadow on the ground */
    var xm = -23 - (pl.cars.length - 1) * 15 - 14;
    tQuad(g, [pr(xm, 0.03, -1.2), pr(0.6, 0.03, -1.2), pr(0.6, 0.03, 2.3), pr(xm, 0.03, 2.3)], pl.snowy ? 'rgba(40,60,90,0.28)' : 'rgba(0,0,0,0.3)');
    /* cars, last first */
    for (i = pl.cars.length - 1; i >= 0; i--) {
      var x1 = -23 - i * 15, x0 = x1 - 14, c = pl.cars[i];
      [x0 + 2, x0 + 3.6, x1 - 3.6, x1 - 2].forEach(function (wx, q) { tWheel(g, pr, wx, 0.45, 1.25, ang * 1.6 + q, carT); });
      if (c === 'flat') {
        tBox(g, pr, x0, x1, 0.9, 1.3, -1.4, 1.4, carT, false);
        var lump = [pr(x0 + 2, 1.3, 1.2), pr(x0 + 3, 3.1, 1.0), pr(x1 - 3, 3.2, 1.0), pr(x1 - 1.5, 1.3, 1.2)];
        tQuad(g, lump, mix(carT.side, '#4a4a30', 0.35));
      } else if (c === 'tank') {
        tBox(g, pr, x0, x1, 0.9, 1.3, -1.4, 1.4, carT, false);
        var k;
        tQuad(g, [pr(x0 + 1, 1.35, 1.1), pr(x1 - 1, 1.35, 1.1), pr(x1 - 1, 3.45, 0.1), pr(x0 + 1, 3.45, 0.1)], mix(carT.side, '#2a2a2a', 0.3));
        tQuad(g, [pr(x0 + 1, 3.45, -1.0), pr(x1 - 1, 3.45, -1.0), pr(x1 - 1, 3.45, 0.2), pr(x0 + 1, 3.45, 0.2)], carT.top);
      } else if (c === 'turret' || c === 'aa') {
        tBox(g, pr, x0, x1, 0.9, 3.2, -1.5, 1.5, carT, false);
        tQuad(g, [pr(x0, 3.2, 1.5), pr(x1, 3.2, 1.5), pr(x1 - 0.6, 3.7, 1.0), pr(x0 + 0.6, 3.7, 1.0)], carT.end);
        var tx = (x0 + x1) / 2, tc = pr(tx, 4.2, 0), tr = 1.1 * tc[3] * 20;
        g.fillStyle = carT.side; g.beginPath(); g.ellipse(tc[0], tc[1], tr * 1.3, tr * 0.7, 0, 0, TAU); g.fill();
        g.fillStyle = carT.top; g.beginPath(); g.ellipse(tc[0], tc[1] - tr * 0.3, tr * 1.2, tr * 0.5, 0, 0, TAU); g.fill();
        var gb = pr(tx + 1, 4.3, 0.2), ge = pr(tx + (c === 'aa' ? 3 : 5), c === 'aa' ? 6.5 : 4.5, 0.4);
        g.strokeStyle = mix(P.near, '#222', 0.3); g.lineWidth = Math.max(1.5, gb[3] * 5); g.beginPath(); g.moveTo(gb[0], gb[1]); g.lineTo(ge[0], ge[1]); g.stroke();
        g.fillStyle = rgba('#000000', 0.5); for (k = 0; k < 4; k++) { var sl = pr(x0 + 2 + k * 3, 2.4, 1.51), sl2 = pr(x0 + 3.2 + k * 3, 2.1, 1.51); g.fillRect(sl[0], sl[1], sl2[0] - sl[0], Math.max(1, sl2[1] - sl[1])); }
        if (pl.flag) flag(g, pr(x1 - 1, 3.8, 0)[0], pr(x1 - 1, 5.6, 0)[1], 26, 'su', { t: tm, wind: 0.9, face: -pl.dir, pole: 24, light: null });
      } else {
        tBox(g, pr, x0, x1, 0.9, 4.0, -1.45, 1.45, carT, false);
        tQuad(g, [pr(x0, 4.0, 1.45), pr(x1, 4.0, 1.45), pr(x1, 4.35, 0.8), pr(x0, 4.35, 0.8)], carT.top);
        if (c === 'coach') {
          for (k = 0; k < 8; k++) {
            var w0 = pr(x0 + 1 + k * 1.55, 3.3, 1.46), w1 = pr(x0 + 2.1 + k * 1.55, 2.4, 1.46);
            g.fillStyle = pl.night ? rgba(P.win, 0.75 + 0.2 * h2(k, i)) : rgba(mix(P.hor, '#9fb4bd', 0.5), 0.55);
            tQuad(g, [w0, pr(x0 + 2.1 + k * 1.55, 3.3, 1.46), w1, pr(x0 + 1 + k * 1.55, 2.4, 1.46)], g.fillStyle);
            if (h2(k + i * 8, 3) < 0.45) { var hc = pr(x0 + 1.55 + k * 1.55, 2.85, 1.46), hs2 = pr(x0 + 1.55 + k * 1.55, 2.45, 1.46), hr2 = 0.22 * hc[3] * S0; disc(g, hc[0], hc[1], hr2, mix(P.near, '#000', 0.2)); g.fillStyle = mix(P.near, '#000', 0.2); g.beginPath(); g.ellipse(hs2[0], hs2[1], hr2 * 1.6, hr2 * 0.9, 0, PI, TAU); g.fill(); }
          }
        } else {
          g.strokeStyle = rgba('#000000', 0.25); g.lineWidth = 1; g.beginPath();
          for (k = 1; k < 12; k++) { var pa = pr(x0 + k * 14 / 12, 0.95, 1.46), pb = pr(x0 + k * 14 / 12, 3.95, 1.46); g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); }
          g.stroke();
          tQuad(g, [pr(x0 + 5.5, 1.0, 1.47), pr(x0 + 8.5, 1.0, 1.47), pr(x0 + 8.5, 3.8, 1.47), pr(x0 + 5.5, 3.8, 1.47)], mix(carT.side, '#000', 0.25));
        }
      }
      var r0 = pr(x0, 4.0, 1.45), r1 = pr(x1, 4.0, 1.45);
      g.strokeStyle = rgba(T.rimC, 0.8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(r0[0], r0[1]); g.lineTo(r1[0], r1[1]); g.stroke();
    }
    /* the tender */
    [-15, -17, -19.5, -21].forEach(function (wx, q) { tWheel(g, pr, wx, 0.5, 1.25, ang * 1.5 + q, T); });
    tBox(g, pr, -22, -13.5, 1.0, 3.6, -1.45, 1.45, T, false);
    tQuad(g, [pr(-22, 3.6, 1.45), pr(-13.5, 3.6, 1.45), pr(-13.5, 3.9, 0.6), pr(-22, 3.9, 0.6)], mix(T.top, '#1a1a1a', 0.4));
    /* the locomotive */
    tBox(g, pr, -13, -0.4, 0.9, 1.25, -1.4, 1.4, T, true);
    var arm = pl.kind === 'armoured', wi;
    var dw = [-3.4, -5.3, -7.2, -9.1];
    tWheel(g, pr, -1.5, 0.45, 1.3, ang * 1.6, T);
    for (wi = 0; wi < 4; wi++) tWheel(g, pr, dw[wi], 0.75, 1.32, ang, T);
    /* coupling and connecting rods, on twos */
    var cp = [], cpi;
    for (wi = 0; wi < 4; wi++) cp.push(pr(dw[wi] + Math.cos(ang) * 0.38, 0.75 + Math.sin(ang) * 0.38, 1.4));
    g.strokeStyle = mix(T.rimC, '#8a8a88', 0.4); g.lineWidth = Math.max(1.5, cp[0][3] * 5);
    g.beginPath(); g.moveTo(cp[0][0], cp[0][1]); for (cpi = 1; cpi < 4; cpi++) g.lineTo(cp[cpi][0], cp[cpi][1]); g.stroke();
    var xh = pr(-2.1 + Math.cos(ang) * 0.38, 0.95, 1.45);
    g.beginPath(); g.moveTo(xh[0], xh[1]); g.lineTo(cp[1][0], cp[1][1]); g.stroke();
    tBox(g, pr, -2.9, -1.3, 0.6, 1.35, 1.2, 1.6, T, true);
    if (arm) {
      /* armoured locomotive: plated, sloped */
      tBox(g, pr, -12.5, -0.6, 1.25, 3.6, -1.5, 1.5, T, true);
      tQuad(g, [pr(-12.5, 3.6, 1.5), pr(-0.6, 3.6, 1.5), pr(-1.2, 4.1, 0.9), pr(-12, 4.1, 0.9)], T.end);
    } else {
      /* boiler: a cylinder shaded across its girth */
      var k2, bx0 = -9.6, bx1 = -0.8, by = 2.4, br = 0.9, sideP = [], topP = [];
      for (k2 = 0; k2 <= 8; k2++) {
        var a2 = -PI / 2 + k2 / 8 * PI, yy = by + Math.sin(a2) * br, zz = Math.cos(a2) * br;
        sideP.push([a2, yy, zz]);
      }
      for (k2 = 0; k2 < 8; k2++) {
        var s0 = sideP[k2], s1 = sideP[k2 + 1], lum2 = 0.3 + 0.6 * Math.max(0, Math.sin((s0[0] + s1[0]) / 2 + 0.6));
        tQuad(g, [pr(bx0, s0[1], s0[2]), pr(bx1, s0[1], s0[2]), pr(bx1, s1[1], s1[2]), pr(bx0, s1[1], s1[2])], mix(T.side, T.key, lum2 * 0.35));
      }
      /* bands */
      g.strokeStyle = rgba('#000000', 0.3); g.lineWidth = 1;
      for (k2 = 1; k2 < 5; k2++) { var bxk = bx0 + k2 * (bx1 - bx0) / 5, q1 = pr(bxk, by - br, 0.05), q2 = pr(bxk, by, br), q3 = pr(bxk, by + br, 0); g.beginPath(); g.moveTo(q1[0], q1[1]); g.quadraticCurveTo(q2[0], q2[1], q3[0], q3[1]); g.stroke(); }
      /* smokebox front and door */
      var fr = [];
      for (k2 = 0; k2 < 18; k2++) { var a3 = k2 / 18 * TAU; fr.push(pr(bx1 + 0.05, by + Math.sin(a3) * br * 1.02, Math.cos(a3) * br * 1.02)); }
      tQuad(g, fr, mix(P.near, '#1a1a1a', 0.2));
      var dr = [];
      for (k2 = 0; k2 < 18; k2++) { var a4 = k2 / 18 * TAU; dr.push(pr(bx1 + 0.1, by + Math.sin(a4) * br * 0.7, Math.cos(a4) * br * 0.7)); }
      tQuad(g, dr, mix(P.near, '#2a2a2a', 0.3));
      g.strokeStyle = T.rimC; g.lineWidth = 1.2; g.beginPath(); for (k2 = 0; k2 < 18; k2++) g[k2 ? 'lineTo' : 'moveTo'](dr[k2][0], dr[k2][1]); g.closePath(); g.stroke();
      /* chimney and dome */
      var chb = pr(-1.9, 3.2, 0), cht = pr(-1.9, 4.1, 0), cw = 0.36 * chb[3] * 20;
      g.fillStyle = T.side; g.fillRect(chb[0] - cw, cht[1], cw * 2, chb[1] - cht[1]);
      g.fillStyle = T.end; g.fillRect(chb[0] - cw * 1.3, cht[1] - 3, cw * 2.6, 5);
      var dm = pr(-5, 3.35, 0), dmw = 0.5 * dm[3] * 20;
      g.fillStyle = mix(T.side, T.key, 0.2); g.beginPath(); g.ellipse(dm[0], dm[1], dmw, dmw * 0.9, 0, PI, TAU); g.fill();
    }
    /* cab with its windows; firebox glow at night */
    tBox(g, pr, -13, -9.6, 1.25, 4.2, -1.5, 1.5, T, true);
    tQuad(g, [pr(-13.3, 4.2, -1.6), pr(-9.3, 4.2, -1.6), pr(-9.3, 4.2, 1.6), pr(-13.3, 4.2, 1.6)], mix(T.top, '#111', 0.3));
    var cw0 = pr(-12.2, 3.8, 1.51), cw1 = pr(-10.4, 2.8, 1.51);
    tQuad(g, [cw0, pr(-10.4, 3.8, 1.51), cw1, pr(-12.2, 2.8, 1.51)], pl.night ? rgba('#ffb060', 0.85) : mix(T.side, '#1a1a1a', 0.5));
    if (pl.night) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, glowSprite(g, env, '#ff9a4a'), (cw0[0] + cw1[0]) / 2, (cw0[1] + cw1[1]) / 2, 90, 0.35 * (0.85 + 0.15 * Math.sin(tq * 9))); g.restore(); }
    /* buffer beam, buffers, the headlamp */
    tBox(g, pr, -0.4, 0, 0.55, 1.25, -1.45, 1.45, { top: T.top, end: mix(T.end, '#6a1a18', 0.45), side: T.side }, true);
    var hl = pr(-0.6, 3.45, 0);
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, glowSprite(g, env, '#fff0c8'), hl[0], hl[1], pl.night ? 70 : 34, pl.night ? 0.8 : 0.4);
    g.restore();
    disc(g, hl[0], hl[1], 4 * hl[3] * 3, '#fff6dc');
    /* rim of the key light along the top edges */
    var e0 = pr(-22, 3.6, 1.45), e1 = pr(-13.5, 3.6, 1.45), e2 = pr(-13, 4.2, 1.5), e3 = pr(-9.6, 4.2, 1.5);
    g.strokeStyle = T.rimC; g.lineWidth = 1.6; g.beginPath(); g.moveTo(e0[0], e0[1]); g.lineTo(e1[0], e1[1]); g.moveTo(e2[0], e2[1]); g.lineTo(e3[0], e3[1]); g.stroke();
  }

  SC.train = function (g, t, p, env) {
    p = p || {};
    var pl = trainPlan(p, env);
    if (pl.grim) return trainGrim(g, t, p, env, pl);
    var P = pl.P, cam = camOf(g), tm = timeOf(env), tq = stepT(env), dur = durOf(env), C = store(env), i;
    if (!C.trSky) {
      var gl = [];
      if (!pl.night) gl.push({ x: pl.dir > 0 ? 220 : 1060, y: pl.hor, rx: 800, ry: 220, c: P.glow, a: 0.6 });
      C.trSky = skyLayer(g, env, P, { hor: pl.hor + 30, seed: pl.sd, stars: pl.night ? 0.8 : 0.1, glows: gl, key: 'tr', moon: pl.night ? { x: pl.dir > 0 ? 300 : 980, y: 90, r: 18 } : null });
      C.trDeck = cloudDeck(g, env, 'tr', P, { mode: P.mode, lx: pl.dir > 0 ? -0.8 : 0.8, ly: -0.3, y0: 20, y1: 220, seed: pl.sd, dense: 0.6, glowX: pl.dir > 0 ? 220 : 1060 });
      C.trLand = sprite(g, env, 'trland', FW, YB - pl.hor + 60, function (c) {
        c.translate(-XL, -(pl.hor - 50));
        var R = rng(pl.sd + 5), x, k;
        var land = pl.snowy ? '#c9d6e2' : (pl.night ? mix(P.ground, P.haze, 0.3) : mix('#5a5a44', P.haze, 0.35));
        c.fillStyle = vgrad(c, pl.hor, YB, [0, mix(land, P.haze, 0.5), 1, pl.snowy ? mix(land, P.near, 0.25) : dk(land, 0.4)]);
        c.fillRect(XL, pl.hor, FW, YB - pl.hor);
        for (k = 0; k < 160; k++) { var gy = pl.hor + 20 + Math.pow(R(), 1.5) * 220, gx = XL + R() * FW; c.fillStyle = rgba(pl.snowy ? '#ffffff' : '#1a1a14', 0.12 + R() * 0.12); c.fillRect(gx, gy, 6 + (gy - pl.hor) * 0.2, 1 + (gy - pl.hor) * 0.012); }
        /* a far treeline */
        c.fillStyle = mix(mix(P.mid2, P.far, 0.5), P.haze, 0.25);
        c.beginPath(); c.moveTo(XL, pl.hor + 4);
        for (x = XL; x <= XR; x += 8) c.lineTo(x, pl.hor - 6 - fbm(x / 60, pl.sd, 3) * 22 - (fbm(x / 400, pl.sd + 3, 2) > 0.55 ? 14 : 0));
        c.lineTo(XR, pl.hor + 4); c.closePath(); c.fill();
        if (pl.snowy) { c.fillStyle = rgba('#ffffff', 0.25); for (k = 0; k < 200; k++) c.fillRect(XL + R() * FW, pl.hor + 10 + R() * 200, 20 + R() * 60, 1); }
      }, 0.6);
    }
    pf(g, null);
    g.save(); plx(g, cam, 0.03); drawSkyLayer(g, C.trSky); g.restore();
    drawDeck(g, cam, C.trDeck, tm);
    g.save(); plx(g, cam, 0.2); put(g, C.trLand, XL, pl.hor - 50); g.restore();
    pf(g, 'sky');
    var S = 33, pr = trainProj(pl, S), speed = 16;
    /* the track: ballast, sleepers racing back, rails */
    g.save(); plx(g, cam, 0.8);
    var b0 = pr(-110, 0, -2.4), b1 = pr(40, 0, -2.4), b2 = pr(40, 0, 2.4), b3 = pr(-110, 0, 2.4);
    tQuad(g, [b0, b1, b2, b3], pl.snowy ? mix('#b8c6d4', P.near, 0.2) : mix('#4a4640', P.near, 0.4));
    var off = (tq * speed) % 0.9, sx;
    g.fillStyle = mix('#2a2420', P.near, 0.3);
    for (sx = 40; sx > -110; sx -= 0.9) {
      var xx = sx - off;
      tQuad(g, [pr(xx, 0.04, -1.35), pr(xx + 0.32, 0.04, -1.35), pr(xx + 0.32, 0.04, 1.35), pr(xx, 0.04, 1.35)], g.fillStyle);
    }
    var sh0 = pr(-110, 0, 2.4), sh1 = pr(40, 0, 2.4), sh2 = pr(40, -0.6, 3.6), sh3 = pr(-110, -0.6, 3.6);
    tQuad(g, [sh0, sh1, sh2, sh3], pl.snowy ? mix('#9fb0c0', P.near, 0.3) : mix('#3a3632', P.near, 0.5));
    for (i = -1; i <= 1; i += 2) {
      var ra = pr(-110, 0.15, i * 0.75), rb = pr(40, 0.15, i * 0.75);
      g.strokeStyle = rgba(mix(P.key, '#c8c8c0', 0.4), 0.8); g.lineWidth = 2; g.beginPath(); g.moveTo(ra[0], ra[1]); g.lineTo(rb[0], rb[1]); g.stroke();
    }
    /* telegraph poles flick past */
    var poff = (tq * speed) % 30;
    for (sx = 40; sx > -110; sx -= 30) {
      var px = sx - poff, pb = pr(px, 0, 4.2), pt = pr(px, 7.5, 4.2);
      g.strokeStyle = mix(P.near, '#1a1410', 0.3); g.lineWidth = Math.max(1.5, pb[3] * 6); g.beginPath(); g.moveTo(pb[0], pb[1]); g.lineTo(pt[0], pt[1]); g.stroke();
      var ca = pr(px, 7.0, 3.6), cb = pr(px, 7.0, 4.8); g.lineWidth = Math.max(1, pb[3] * 3); g.beginPath(); g.moveTo(ca[0], ca[1]); g.lineTo(cb[0], cb[1]); g.stroke();
    }
    g.restore();
    pf(g, 'track');
    /* steam: a white plume streaming back over the train, lit by the key */
    g.save(); plx(g, cam, 0.8);
    var SL = smokeLayerBegin(g, env, 'trsteam', 0.3), ch = pr(-1.9, 4.2, 0), back = pr(-60, 9, -2);
    var sdx = back[0] - ch[0], sdy = back[1] - ch[1];
    var k3, q = SL.g, set = puffSet(g, env, mix(P.cloud, '#9a9a98', pl.night ? 0.2 : 0.5), pl.night ? '#ff9a4a' : mix(P.key, '#ffffff', 0.4), mix('#e8eef2', P.haze, 0.3));
    for (k3 = 34; k3 >= 0; k3--) {
      var f = fract(tm * 0.7 + k3 / 35), fp = Math.pow(f, 1.25), r = (16 + fp * 150) * (0.85 + 0.35 * h2(k3, 5));
      var qx = ch[0] + sdx * fp + Math.sin(tm * 1.7 + k3) * 5 * (1 + fp * 3), qy = ch[1] + sdy * fp - Math.sin(fp * PI) * 50 - r * 0.25;
      var sp2 = set[pmod(k3, set.length)], aa = (1 - fp * fp) * sstep(0, 0.04, f);
      q.globalAlpha = aa * 0.85; q.drawImage(sp2.d, qx - r * 1.1, qy - r, r * 2.2, r * 2);
      q.globalAlpha = aa * 0.55; q.drawImage(sp2.t, qx - r * 1.1, qy - r, r * 2.2, r * 2);
      if (fp < 0.4) { q.globalAlpha = aa * (pl.night ? 0.6 : 0.3); q.drawImage(sp2.l, qx - r * 1.1, qy - r, r * 2.2, r * 2); }
    }
    q.globalAlpha = 1;
    smokeLayerEnd(g, SL);
    pl.flag = pl.kind === 'armoured';
    trainDraw(g, env, pl, pr, tq, tm);
    if (pl.night) {
      /* sparks from the chimney */
      g.save(); g.globalCompositeOperation = 'lighter';
      for (k3 = 0; k3 < 14; k3++) {
        var fs = fract(tm * 1.3 + k3 / 14), sx2 = ch[0] + sdx * fs * 0.4 + (h2(k3, 3) - 0.5) * 30, sy2 = ch[1] - 10 - fs * 60 + sdy * fs * 0.3;
        g.fillStyle = rgba('#ffb347', 0.9 * (1 - fs)); g.fillRect(sx2, sy2, 2, 2);
      }
      g.restore();
    }
    g.restore();
    pf(g, 'train');
    g.save(); plx(g, cam, 1.3);
    if (pl.snowy) snow(g, { t: tm, n: lowQ(env) ? 150 : 260, size: 2.2, wind: -pl.dir * 1.2, col: '#eef3f7', a: 0.85, seed: pl.sd });
    g.restore();
  };
  SC.train.mood = function (p) {
    p = p || {};
    if (p.grim) return 'memorial';
    if (p.night) return 'night';
    if (p.snow) return 'snow';
    return skyMood(p, 'dusk');
  };

  /* grim: silence. An empty track runs into fog and darkness; snow falls
     slowly; colour drained. No train, no people. */
  function trainGrim(g, t, p, env, pl) {
    var P = pl.P, cam = camOf(g), tm = timeOf(env), C = store(env), i;
    var sky = '#101112', mist = '#3a3a3a', ground = pl.snowy ? '#5e5f60' : '#262626';
    if (!C.trGrim) C.trGrim = sprite(g, env, 'trgrim', FW, FH, function (c) {
      c.translate(-XL, -YT);
      var VPx = 640 + pl.dir * 90, VPy = 268, k, z, R = rng(pl.sd + 1);
      c.fillStyle = vgrad(c, YT, YB, [0, sky, 0.42, '#1a1a1b', 0.5, mist, 0.56, '#1e1e1e', 1, '#0c0c0c']);
      c.fillRect(XL, YT, FW, FH);
      ellGlow(c, VPx, VPy, 520, 60, [0, rgba('#8a8a88', 0.28), 1, rgba('#8a8a88', 0)]);
      /* the ground under snow or bare, fading into mist */
      c.fillStyle = vgrad(c, VPy, YB, [0, rgba(ground, 0.2), 0.3, ground, 1, mix(ground, '#000', 0.45)]);
      c.fillRect(XL, VPy, FW, YB - VPy);
      /* sleepers and the two rails converging */
      c.fillStyle = vgrad(c, VPy, YB, [0, rgba('#1c1c1c', 0.3), 1, '#161616']);
      c.beginPath(); c.moveTo(VPx - 3, VPy + 2); c.lineTo(VPx + 3, VPy + 2); c.lineTo(VPx + 620, YB + 60); c.lineTo(VPx - 620, YB + 60); c.closePath(); c.fill();
      for (z = 0.8; z < 80; z *= 1.05) {
        var y = VPy + 300 / z, y2 = VPy + 300 / (z * 1.05), hw = 560 / z, th = (y - y2) * 0.42;
        c.fillStyle = rgba(pl.snowy ? '#2a2a2a' : '#0e0e0e', clamp(1.1 - z / 50, 0, 0.9));
        c.beginPath(); c.moveTo(VPx - hw * 0.72, y); c.lineTo(VPx + hw * 0.72, y); c.lineTo(VPx + hw * 0.72 * (1 - th / Math.max(1, y - VPy)), y - th); c.lineTo(VPx - hw * 0.72 * (1 - th / Math.max(1, y - VPy)), y - th); c.closePath(); c.fill();
      }
      c.strokeStyle = rgba('#9a9a96', 0.6); c.lineWidth = 3;
      for (k = -1; k <= 1; k += 2) {
        var g0 = c.createLinearGradient(0, YB, 0, VPy);
        g0.addColorStop(0, rgba('#a6a6a2', 0.75)); g0.addColorStop(1, rgba('#a6a6a2', 0));
        c.strokeStyle = g0; c.lineWidth = 3;
        c.beginPath(); c.moveTo(VPx + k * 330, YB + 60); c.lineTo(VPx + k * 2, VPy + 4); c.stroke();
      }
      /* a bare tree at the left, far off */
      c.strokeStyle = rgba('#1a1a1a', 0.7); c.lineWidth = 2;
      c.beginPath(); var tx = VPx - 380 * pl.dir, ty = VPy + 30;
      c.moveTo(tx, ty); c.lineTo(tx + 2, ty - 70);
      for (k = 0; k < 6; k++) { var by = ty - 30 - k * 8; c.moveTo(tx + 1, by); c.lineTo(tx + (k % 2 ? 1 : -1) * (14 + R() * 16), by - 16 - R() * 10); }
      c.stroke();
    }, 0.7);
    g.save(); plx(g, cam, 0.5); put(g, C.trGrim, XL, YT); g.restore();
    /* mist drifting across, very slowly */
    g.save(); plx(g, cam, 0.7);
    fog(g, 300, 90, { t: tm * 0.3, col: '#5a5a58', a: 0.35, seed: pl.sd });
    if (p.snow !== false) snow(g, { t: tm * 0.6, n: lowQ(env) ? 60 : 110, size: 1.8, wind: 0.1, col: '#d8d8d4', a: 0.55, seed: pl.sd });
    g.restore();
  }

  /* ------------------------------------------------------------------
     Every scene reads the engine's camera (env.cam: the logical point
     at the screen centre and the zoom) for its parallax; without it
     (a bare harness) the camera is read back from the transform.
     ------------------------------------------------------------------ */
  (function () {
    var names = ['city', 'air', 'airborne', 'naval', 'landing', 'shelter', 'ruins', 'factory', 'train'], i;
    function wrap(n) {
      var f = SC[n], k;
      if (typeof f !== 'function') return;
      var w = function (g, t, p, env) {
        CUR_CAM = (env && env.cam && typeof env.cam.z === 'number' && isFinite(env.cam.z)) ? env.cam : null;
        try { return f(g, t, p, env); } finally { CUR_CAM = null; }
      };
      for (k in f) if (f.hasOwnProperty(k)) w[k] = f[k];
      SC[n] = w;
    }
    for (i = 0; i < names.length; i++) wrap(names[i]);
  })();

})();
