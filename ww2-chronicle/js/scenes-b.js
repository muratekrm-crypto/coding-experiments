/* THE SECOND WORLD WAR, MONTH BY MONTH — cinema scenes, part B.
 *
 *   desert · winter · march · tanks · barricade · bridge · jungle · mountain · flagraise
 *
 * "Technicolor noir", widescreen 1280 x 544. Every scene paints the full
 * frame plus an overdraw margin (the camera pushes and drifts), builds its
 * static planes once per shot into env.cache, animates its subjects on twos
 * (env.tq) and leans on window.CINEMA_LIB for people, vehicles, flags and
 * effects so that every film shares one visual world. Local helpers fill the
 * few gaps the library leaves (terrain, architecture, bridges, mules).
 *
 * Restraint (SPEC §3): no hateful symbols, no caricature, no gore; the German
 * side is shown without insignia; prisoners and grim columns are sober.
 */
(function () {
  'use strict';

  var root = (typeof window !== 'undefined') ? window : this;
  var SC = root.CINEMA_SCENES = root.CINEMA_SCENES || {};

  var W = 1280, H = 544;
  var MX = 150, MY = 72;                         // overdraw margins
  var QUAL = 1;                                  // env.quality of the frame being drawn
  var X0 = -MX, Y0 = -MY, FW = W + MX * 2, FH = H + MY * 2;

  /* ------------------------------------------------------------------ *
   *  small maths                                                        *
   * ------------------------------------------------------------------ */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function sstep(a, b, v) { var k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  function fract(v) { return v - Math.floor(v); }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); }
  function vnoise(x) {
    var i = Math.floor(x), f = x - i;
    f = f * f * (3 - 2 * f);
    return lerp(hash(i), hash(i + 1), f);
  }
  function fbm(x, oct) {
    var a = 0.5, s = 0, n = oct || 4, k;
    for (k = 0; k < n; k++) { s += a * vnoise(x); x = x * 2.03 + 17.13; a *= 0.5; }
    return s / (1 - Math.pow(0.5, n));
  }
  function rng(seed) {
    var s = ((seed | 0) ^ 0x5bd1e995) | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var q = Math.imul(s ^ (s >>> 15), 1 | s);
      q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
      return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
    };
  }
  function num(v, d) { v = +v; return (v === v && isFinite(v)) ? v : d; }
  function nOf(v, d, lo, hi) { return Math.round(clamp(num(v, d), lo, hi)); }
  function bool(v) { return !!v && v !== 'false' && v !== '0'; }
  function dirOf(v, d) { v = num(v, d); return v < 0 ? -1 : 1; }
  function str(v) { return typeof v === 'string' ? v.toLowerCase() : ''; }
  function tri(v) { v = fract(v); return v < 0.5 ? v * 2 : 2 - v * 2; }
  /* positive modulo: never a negative index, whatever the sign of a */
  function pmod(a, m) { var r = a % m; return r < 0 ? r + m : r; }
  /* a per-shot variation seed from the engine's unsigned seed (>>> 0, never |0) */
  function vsOf(env) { return pmod((num(env && env.seed, 0) >>> 0), 997); }

  /* ------------------------------------------------------------------ *
   *  colour                                                             *
   * ------------------------------------------------------------------ */
  var HEXC = {};
  function C(h) {
    if (typeof h !== 'string') {
      return (h && h.length >= 3) ? h : [128, 128, 128];
    }
    var c = HEXC[h], s, n, m;
    if (c) { return c; }
    if (h.charAt(0) === '#') {
      s = h.slice(1);
      if (s.length === 3 || s.length === 4) { s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2); }
      n = parseInt(s.slice(0, 6), 16);
      c = isNaN(n) ? [128, 128, 128] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    } else {
      m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(h);
      c = m ? [+m[1], +m[2], +m[3]] : [128, 128, 128];
    }
    HEXC[h] = c;
    return c;
  }
  function isCol(v) {
    return (typeof v === 'string' && (v.charAt(0) === '#' || /^rgb/.test(v))) ||
      (v && typeof v === 'object' && v.length >= 3 && typeof v[0] === 'number');
  }
  function mix(a, b, k) {
    a = C(a); b = C(b);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  function mul(a, b, k) {
    a = C(a); b = C(b); k = (k == null) ? 1 : k;
    return [a[0] * b[0] / 255 * k, a[1] * b[1] / 255 * k, a[2] * b[2] / 255 * k];
  }
  function sc(a, k) { a = C(a); return [a[0] * k, a[1] * k, a[2] * k]; }
  function add(a, b, k) { a = C(a); b = C(b); k = (k == null) ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function lum(c) { c = C(c); return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function satur(c, k) {
    c = C(c); var l = lum(c) * 255;
    return [l + (c[0] - l) * k, l + (c[1] - l) * k, l + (c[2] - l) * k];
  }
  function css(c, al) {
    c = C(c);
    var r = clamp(Math.round(c[0]), 0, 255), g = clamp(Math.round(c[1]), 0, 255), b = clamp(Math.round(c[2]), 0, 255);
    if (al == null || al >= 1) { return 'rgb(' + r + ',' + g + ',' + b + ')'; }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + (al <= 0 ? 0 : Math.round(al * 1000) / 1000) + ')';
  }

  /* ------------------------------------------------------------------ *
   *  light: the mood palettes of SPEC §9.7, extended per scene          *
   *  sky = zenith → horizon.  kl/ka = key / ambient strength.           *
   * ------------------------------------------------------------------ */
  var MOODS = {
    night:    { sky: ['#04060c', '#0b1323', '#1b2a44'], key: '#f3c77a', rim: '#8fb8d8', moon: '#8fb8d8', amb: '#33496d', ka: 0.36, kl: 0.30, shade: '#070b15', haze: '#1b2a44', night: 1 },
    fire:     { sky: ['#120605', '#5a1409', '#c2461a'], key: '#ffb347', rim: '#ff8a3d', moon: '#ff8a3d', amb: '#5c2218', ka: 0.42, kl: 0.62, shade: '#170706', haze: '#8a3014', night: 1, fire: 1 },
    dawn:     { sky: ['#1a1b2e', '#6b3a4f', '#e0875a'], key: '#ffd9a0', rim: '#f5b27a', amb: '#5e4d7c', ka: 0.52, kl: 0.86, shade: '#1b1326', haze: '#b9766a' },
    day:      { sky: ['#3b4a57', '#63747f', '#8a9aa3'], key: '#e8e0cc', rim: '#cfd8dc', amb: '#7e90a4', ka: 0.64, kl: 0.92, shade: '#1a232d', haze: '#8a9aa3' },
    snow:     { sky: ['#2b3848', '#5f7186', '#9fb1c2'], ground: '#d7e1ea', key: '#f2f5f7', rim: '#a9c6dd', amb: '#8aa3c0', ka: 0.66, kl: 0.84, shade: '#18222f', haze: '#9fb1c2' },
    desert:   { sky: ['#d9b27a', '#e6c48f', '#f1d7a6'], ground: '#b8864b', key: '#fff1d0', rim: '#e0a05a', amb: '#9a8cc0', ka: 0.66, kl: 1.0, shade: '#3b2233', haze: '#f1d7a6' },
    jungle:   { sky: ['#0f1f14', '#1d3521', '#2f4a2a'], key: '#d7e38f', rim: '#9cc47a', amb: '#3a5a48', ka: 0.44, kl: 0.66, shade: '#06110b', haze: '#3a5638' },
    sea:      { sky: ['#0b1622', '#152a3c', '#1f3b52'], key: '#cfe3ef', rim: '#e6eef2', amb: '#2c5070', ka: 0.44, kl: 0.6, shade: '#050b12', haze: '#1f3b52' },
    deco:     { sky: ['#0f0d0a', '#1c1712', '#2a2118'], key: '#efe6d2', rim: '#c9a352', amb: '#3f3222', ka: 0.4, kl: 0.6, shade: '#0a0806', haze: '#2a2118' },
    memorial: { sky: ['#0b0b0c', '#1a1918', '#2a2724'], key: '#ffcf7a', rim: '#6b6660', amb: '#3c3936', ka: 0.4, kl: 0.5, shade: '#08080a', haze: '#2a2724', drained: 1 },
    ash:      { sky: ['#9a9a96', '#b8b8b3', '#d8d8d2'], key: '#e6e6e0', rim: '#f0f0ea', amb: '#8a8a86', ka: 0.7, kl: 0.55, shade: '#2a2a28', haze: '#c8c8c2', drained: 1 },
    warroom:  { sky: ['#0f2a33', '#133440', '#173e48'], ground: '#6b5a3a', key: '#ffe2a8', rim: '#d4b35e', amb: '#2a4a50', ka: 0.45, kl: 0.7, shade: '#081418', haze: '#173e48' }
  };
  MOODS.dusk = { sky: ['#141427', '#4f2d45', '#b8604a'], key: '#ffc48a', rim: '#e98a5a', amb: '#4d3f6a', ka: 0.46, kl: 0.72, shade: '#150f1f', haze: '#8a5058' };
  MOODS.red = { sky: ['#140405', '#4a0c0c', '#a8321c'], key: '#ff9a5a', rim: '#ff6a3a', amb: '#4a1a1a', ka: 0.4, kl: 0.6, shade: '#150505', haze: '#7a2012', night: 1, fire: 1 };

  function pick(pal, names) {
    var i, v;
    for (i = 0; i < names.length; i++) {
      v = pal[names[i]];
      if (isCol(v)) { return C(v); }
      if (v && typeof v === 'object' && v.length && isCol(v[0])) { return C(v[v.length - 1]); }
    }
    return null;
  }

  /* Resolve the shot's light: the scene default mood, the engine's mood
     (a shot's `look` may override it) and the engine palette, if any.   */
  function lightOf(env, def) {
    var name = (env && typeof env.mood === 'string' && env.mood) || def;
    var base = MOODS[name] || MOODS[def] || MOODS.day, pal = env && env.pal;
    var L = {
      mood: name, sky: [], key: C(base.key), rim: C(base.rim), moon: C(base.moon || base.rim),
      amb: C(base.amb), shade: C(base.shade), haze: C(base.haze), ground: base.ground ? C(base.ground) : null,
      ka: base.ka, kl: base.kl, night: !!base.night, fire: !!base.fire, drained: !!base.drained
    }, i, s, v;
    for (i = 0; i < base.sky.length; i++) { L.sky.push(C(base.sky[i])); }
    if (pal && typeof pal === 'object') {
      s = pal.sky || pal.bg || pal.gradient;
      if (s && typeof s === 'object' && s.length >= 2 && isCol(s[0])) {
        L.sky = [];
        for (i = 0; i < s.length; i++) { if (isCol(s[i])) { L.sky.push(C(s[i])); } }
      } else if (s && typeof s === 'object' && !s.length) {
        v = [pick(s, ['top', 'zenith', 'a', '0']), pick(s, ['mid', 'b']), pick(s, ['bottom', 'horizon', 'bot', 'c', '1'])];
        if (v[0] && v[2]) { L.sky = v[1] ? v : [v[0], mix(v[0], v[2], 0.5), v[2]]; }
      }
      v = pick(pal, ['key', 'light', 'keyLight']); if (v) { L.key = v; }
      v = pick(pal, ['rim', 'accent', 'rimLight']); if (v) { L.rim = v; }
      v = pick(pal, ['ground', 'land']); if (v) { L.ground = v; }
      v = pick(pal, ['shade', 'shadow', 'dark', 'ink']); if (v) { L.shade = v; }
      v = pick(pal, ['haze', 'fog', 'mist']); if (v) { L.haze = v; }
    }
    if (L.sky.length === 1) { L.sky.push(L.sky[0]); }
    if (!MOODS[name] && L.sky.length) { L.haze = mix(L.sky[L.sky.length - 1], L.sky[0], 0.25); }
    L.nat = L.night ? (L.fire ? L.key : L.moon) : L.key;
    L.natK = L.night ? (L.fire ? 0.62 : 0.52) : L.kl;
    L.hor = L.sky[L.sky.length - 1];
    L.zen = L.sky[0];
    L.snowy = name === 'snow';
    return L;
  }

  /* material colour under the key light (lit) and in shadow (dark) */
  function matOf(L, mat) {
    var m = C(mat);
    return (L.night && !L.fire) ? mix(satur(m, 0.25), '#7090bc', 0.32) : (L.drained ? satur(m, 0.15) : m);
  }
  function litC(L, mat, k) {
    k = (k == null) ? 1 : k;
    var m = matOf(L, mat);
    var lk = mul(m, L.nat, L.natK * k * 1.08), la = mul(m, L.amb, L.ka * 0.55);
    return add(lk, la);
  }
  function darkC(L, mat, k) {
    k = (k == null) ? 1 : k;
    var m = matOf(L, mat);
    return add(mul(m, L.amb, L.ka * 0.9 * k), L.shade, 0.55);
  }
  function hazeC(L, c, k) { return mix(c, L.haze, clamp(k, 0, 1)); }

  /* ------------------------------------------------------------------ *
   *  caches: static planes are built once per shot                      *
   * ------------------------------------------------------------------ */
  var HAS_DOC = typeof document !== 'undefined' && !!document.createElement;
  function newCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function cacheOf(env) {
    if (!env.cache || typeof env.cache !== 'object') { env.cache = {}; }
    return env.cache;
  }
  function resOf(g, env) {
    var ca = cacheOf(env), s, tr;
    if (ca.__res) { return ca.__res; }
    s = 1;
    try {
      if (g.getTransform) { tr = g.getTransform(); s = Math.sqrt(tr.a * tr.a + tr.b * tr.b); }
    } catch (e) { s = 1; }
    s = clamp(Math.round((s || 1) * 4) / 4, 1, 2);
    ca.__res = s;
    return s;
  }
  /* A plane: logical X0..X0+FW across, y0..y1 down (default: the whole
     overdrawn frame). Crop transparent planes to their content — every
     blitted pixel costs on machines that rasterise in software.         */
  function plane(g, env, key, draw, y0, y1) {
    var ca = cacheOf(env), p = ca[key], s, cv, x;
    if (p) { return p; }
    y0 = (y0 == null) ? Y0 : Math.max(Y0, y0);
    y1 = (y1 == null) ? Y0 + FH : Math.min(Y0 + FH, y1);
    s = resOf(g, env);
    cv = newCanvas(FW * s, (y1 - y0) * s);
    x = cv.getContext('2d');
    x.setTransform(s, 0, 0, s, MX * s, -y0 * s);
    draw(x);
    p = ca[key] = { cv: cv, s: s, y0: y0, h: y1 - y0 };
    return p;
  }
  function blit(g, p, dx, dy) {
    if (p) { g.drawImage(p.cv, X0 + (dx || 0), p.y0 + (dy || 0), FW, p.h); }
  }
  /* A sprite with its own box: draw(x) in local coords where (ox, oy) is the anchor. */
  function sprite(g, env, key, w, h, ox, oy, draw) {
    var ca = cacheOf(env), p = ca[key], s, cv, x;
    if (p) { return p; }
    s = resOf(g, env);
    cv = newCanvas(w * s, h * s);
    x = cv.getContext('2d');
    x.setTransform(s, 0, 0, s, ox * s, oy * s);
    draw(x);
    p = ca[key] = { cv: cv, s: s, w: w, h: h, ox: ox, oy: oy };
    return p;
  }
  function stamp(g, p, x, y, k, flip) {
    if (!p) { return; }
    k = k || 1;
    if (flip) {
      g.save(); g.translate(x, y); g.scale(-k, k);
      g.drawImage(p.cv, -p.ox, -p.oy, p.w, p.h);
      g.restore();
    } else {
      g.drawImage(p.cv, x - p.ox * k, y - p.oy * k, p.w * k, p.h * k);
    }
  }

  /* ------------------------------------------------------------------ *
   *  sky                                                                *
   * ------------------------------------------------------------------ */
  function skyGrad(x, L, yTop, yHor) {
    var gr = x.createLinearGradient(0, yTop, 0, yHor), i, n = L.sky.length;
    for (i = 0; i < n; i++) { gr.addColorStop(i / (n - 1), css(L.sky[i])); }
    return gr;
  }
  function paintSky(x, L, hor, o) {
    o = o || {};
    x.fillStyle = skyGrad(x, L, Y0, hor + (o.below || 30));
    x.fillRect(X0, Y0, FW, FH);
    if (o.zenith) {                               // extra colour at the zenith
      var zg = x.createLinearGradient(0, Y0, 0, hor), za = o.zenithA || 0.85, zt = o.zenithTo || 0.6;
      zg.addColorStop(0, css(o.zenith, za));
      zg.addColorStop(zt * 0.45, css(o.zenith, za * 0.82));
      zg.addColorStop(zt, css(o.zenith, 0));
      x.fillStyle = zg; x.fillRect(X0, Y0, FW, hor - Y0);
    }
    if (o.stars) { stars(x, o.stars, hor, o.seed || 7); }
    if (o.glow) { glow(x, o.glow.x, o.glow.y, o.glow.r, o.glow.c, o.glow.a); }
  }
  function glow(x, cx, cy, r, c, a) {
    var gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, css(c, a));
    gr.addColorStop(0.35, css(c, a * 0.42));
    gr.addColorStop(1, css(c, 0));
    x.fillStyle = gr;
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  function stars(x, n, hor, seed) {
    var r = rng(seed * 31 + 5), i, sx, sy, b;
    for (i = 0; i < n; i++) {
      sx = X0 + r() * FW; sy = Y0 + Math.pow(r(), 1.6) * (hor - Y0) * 0.9;
      b = r();
      x.fillStyle = css(mix('#9fb6d6', '#fff4dc', r()), 0.25 + b * 0.6);
      x.fillRect(sx, sy, b > 0.93 ? 2 : 1.2, b > 0.93 ? 2 : 1.2);
    }
  }
  function moonDisc(x, cx, cy, r, L, o) {
    o = o || {};
    var c = o.col || mix(L.moon, '#f4f1e6', 0.6);
    glow(x, cx, cy, r * 7, L.moon, 0.2);
    glow(x, cx, cy, r * 2.4, mix(L.moon, '#ffffff', 0.4), 0.35);
    x.fillStyle = css(c);
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    x.save();
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
    x.fillStyle = css(mix(c, L.amb, 0.35), 0.5);
    x.beginPath(); x.arc(cx - r * 0.3, cy - r * 0.2, r * 0.32, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(cx + r * 0.25, cy + r * 0.3, r * 0.22, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(cx + r * 0.35, cy - r * 0.35, r * 0.14, 0, Math.PI * 2); x.fill();
    if (o.phase) {
      x.fillStyle = css(L.zen, 0.9);
      x.beginPath(); x.arc(cx + r * o.phase, cy - r * 0.1, r * 1.02, 0, Math.PI * 2); x.fill();
    }
    x.restore();
  }
  function sunDisc(x, cx, cy, r, L, o) {
    o = o || {};
    var c = o.col || mix(L.key, '#ffffff', 0.45);
    glow(x, cx, cy, r * (o.halo || 9), L.key, o.haloA || 0.45);
    glow(x, cx, cy, r * 2.6, mix(L.key, '#ffffff', 0.5), 0.55);
    x.fillStyle = css(c);
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  }
  /* A bank of bold cumulus shapes: flat base, rim of the key light on the sunward edge. */
  function cloudPath(x, r, cx, base, w, h) {
    var n = 4 + Math.floor(r() * 4), i, px, pr, py;
    x.moveTo(cx - w * 0.5, base);
    for (i = 0; i < n; i++) {
      px = cx - w * 0.5 + w * (i + 0.5) / n;
      pr = (w / n) * (0.55 + r() * 0.5);
      py = base - h * (0.35 + 0.65 * Math.sin(Math.PI * (i + 0.5) / n)) * (0.7 + r() * 0.4);
      x.ellipse(px, py + pr * 0.35, pr, Math.max(4, base - py + pr * 0.1) * 0.62, 0, Math.PI, 0);
    }
    x.lineTo(cx + w * 0.5, base);
    x.closePath();
  }
  function cloudBank(x, seed, o) {
    /* o: y, x0, x1, n, h, w, body, rim, lit, sunX, sunY, alpha, under */
    var r = rng(seed), i, cx, w, h, base, dx, dy, a;
    for (i = 0; i < o.n; i++) {
      cx = lerp(o.x0, o.x1, (i + r() * 0.8) / o.n);
      w = o.w * (0.6 + r() * 0.8);
      h = o.h * (0.6 + r() * 0.7);
      base = o.y + (r() - 0.5) * o.h * 0.6;
      a = (o.alpha == null ? 1 : o.alpha) * (0.75 + r() * 0.25);
      dx = clamp((cx - o.sunX) * 0.02, -6, 6);
      dy = clamp((base - o.sunY) * 0.03, -5, 5) + (o.under ? -3 : 3);
      x.save();
      x.globalAlpha = a;
      x.beginPath(); cloudPath(x, rng(seed * 7 + i), cx, base, w, h); x.clip();
      x.fillStyle = css(o.rim);
      x.fillRect(cx - w, base - h * 2.2, w * 2, h * 2.6);
      x.translate(dx, dy);
      x.fillStyle = css(o.body);
      x.beginPath(); cloudPath(x, rng(seed * 7 + i), cx, base, w, h); x.fill();
      if (o.lit) {
        var lg = x.createLinearGradient(0, base - h, 0, base);
        lg.addColorStop(0, css(o.lit, o.under ? 0 : 0.55));
        lg.addColorStop(1, css(o.lit, o.under ? 0.55 : 0));
        x.fillStyle = lg;
        x.fillRect(cx - w, base - h * 1.6, w * 2, h * 1.8);
      }
      x.restore();
    }
  }
  /* Long thin stratus streaks (dawn and dusk). */
  function streaks(x, seed, y0, y1, n, c, a, sunX) {
    var r = rng(seed), i, y, w, cx, hh;
    for (i = 0; i < n; i++) {
      y = lerp(y0, y1, r()); w = 180 + r() * 420; cx = X0 + r() * FW; hh = 2 + r() * 5;
      x.fillStyle = css(c, a * (0.4 + r() * 0.6) * (1 - Math.min(1, Math.abs(cx - sunX) / 1400) * 0.5));
      x.beginPath(); x.ellipse(cx, y, w * 0.5, hh, 0, 0, Math.PI * 2); x.fill();
    }
  }
  function hazeBand(x, y0, y1, c, a0, a1) {
    var gr = x.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, css(c, a0));
    gr.addColorStop(1, css(c, a1));
    x.fillStyle = gr;
    x.fillRect(X0, Math.min(y0, y1), FW, Math.abs(y1 - y0));
  }
  function godRays(x, sx, sy, n, len, spread, c, a, seed, dirA) {
    var r = rng(seed), i, ang, w, gr;
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      ang = (dirA == null ? Math.PI / 2 : dirA) + (r() - 0.5) * spread;
      w = 0.012 + r() * 0.035;
      gr = x.createRadialGradient(sx, sy, 0, sx, sy, len);
      gr.addColorStop(0, css(c, a * (0.5 + r() * 0.5)));
      gr.addColorStop(1, css(c, 0));
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx + Math.cos(ang - w) * len, sy + Math.sin(ang - w) * len);
      x.lineTo(sx + Math.cos(ang + w) * len, sy + Math.sin(ang + w) * len);
      x.closePath(); x.fill();
    }
    x.restore();
  }

  /* ------------------------------------------------------------------ *
   *  terrain                                                            *
   * ------------------------------------------------------------------ */
  function ridgeY(seed, xx, base, amp, freq, oct, sharp) {
    var n = fbm(xx * freq + seed * 13.7, oct), r;
    if (sharp) {
      r = 1 - Math.abs(fbm(xx * freq * 0.7 + seed * 5.1, oct) * 2 - 1);
      n = lerp(n, r, sharp);
    }
    return base - amp * n;
  }
  function ridge(seed, base, amp, freq, oct, sharp, step, xa, xb) {
    var pts = [], xx;
    step = step || 6;
    xa = (xa == null) ? X0 - step : xa;
    xb = (xb == null) ? X0 + FW + step : xb;
    for (xx = xa; xx <= xb + step; xx += step) { pts.push(xx, ridgeY(seed, xx, base, amp, freq, oct, sharp)); }
    return pts;
  }
  function polyTo(x, pts, i0, i1) {
    var i;
    if (i1 >= i0) { for (i = i0; i <= i1; i++) { x.lineTo(pts[2 * i], pts[2 * i + 1]); } }
    else { for (i = i0; i >= i1; i--) { x.lineTo(pts[2 * i], pts[2 * i + 1]); } }
  }
  function silhouette(x, pts, bottom) {
    var n = pts.length / 2;
    x.beginPath();
    x.moveTo(pts[0], bottom);
    polyTo(x, pts, 0, n - 1);
    x.lineTo(pts[2 * n - 2], bottom);
    x.closePath();
  }
  /* A mountain range: dark silhouette, sun-facing faces lit with crisp
     split lines from each peak, rim light on the lit ridges, optional snow
     cap and a mist of haze in the valleys.                              */
  function massif(x, L, o) {
    var pts = o.pts || ridge(o.seed, o.base, o.amp, o.freq, o.oct || 5, o.sharp || 0, o.step || 5);
    var n = pts.length / 2, bottom = o.bottom || (H + MY), sunLeft = o.sunX < W * 0.5;
    var peaks = [], i, j, k, y, ok, win = o.win || 6, r = rng(o.seed * 3 + 1);
    for (i = win; i < n - win; i++) {
      y = pts[2 * i + 1]; ok = true;
      for (j = i - win; j <= i + win; j++) { if (pts[2 * j + 1] < y) { ok = false; break; } }
      if (ok) { peaks.push(i); i += win; }
    }
    function faces(colDark, colLit, rimCol, clipTop) {
      x.save();
      silhouette(x, pts, bottom);
      x.clip();
      if (clipTop) { clipTop(); }
      x.fillStyle = css(colDark);
      x.fillRect(X0, Y0, FW, FH);
      if (!o.backlit) {
        x.fillStyle = css(colLit);
        for (k = 0; k < peaks.length; k++) {
          var p = peaks[k], v = p, lim = sunLeft ? (k > 0 ? peaks[k - 1] : 0) : (k < peaks.length - 1 ? peaks[k + 1] : n - 1);
          var best = -1e9, q;
          if (sunLeft) { for (q = p; q >= lim; q--) { if (pts[2 * q + 1] > best) { best = pts[2 * q + 1]; v = q; } } }
          else { for (q = p; q <= lim; q++) { if (pts[2 * q + 1] > best) { best = pts[2 * q + 1]; v = q; } } }
          var px = pts[2 * p], py = pts[2 * p + 1], yy = py, xx = px, drift = sunLeft ? 1 : -1;
          x.beginPath();
          x.moveTo(pts[2 * v], bottom);
          polyTo(x, pts, v, p);
          while (yy < bottom) {
            yy += 8 + r() * 14;
            xx += drift * (4 + r() * 10) + (r() - 0.5) * 5;
            x.lineTo(xx, yy);
          }
          x.lineTo(xx, bottom);
          x.closePath();
          x.fill();
        }
      }
      /* gullies: darker diagonal strokes for rock structure */
      if (o.gullies) {
        x.strokeStyle = css(mix(colDark, colLit, 0.25), 0.55);
        x.lineWidth = 1.2;
        for (k = 0; k < o.gullies; k++) {
          var gi = Math.floor(r() * n), gx = pts[2 * gi], gy = pts[2 * gi + 1] + 6 + r() * 20, gl = 20 + r() * 70;
          x.beginPath(); x.moveTo(gx, gy);
          x.lineTo(gx + (sunLeft ? 1 : -1) * gl * 0.35 + (r() - 0.5) * 10, gy + gl);
          x.stroke();
        }
      }
      x.restore();
      if (rimCol) {
        x.strokeStyle = css(rimCol);
        x.lineWidth = o.rimW || 1.6;
        x.lineJoin = 'round';
        x.beginPath();
        var on = false, lit;
        for (i = 1; i < n; i++) {
          lit = o.backlit ? true : (sunLeft ? pts[2 * i + 1] <= pts[2 * i - 1] + 0.3 : pts[2 * i + 1] >= pts[2 * i - 1] - 0.3);
          if (lit) {
            if (!on) { x.moveTo(pts[2 * i - 2], pts[2 * i - 1]); on = true; }
            x.lineTo(pts[2 * i], pts[2 * i + 1]);
          } else { on = false; }
        }
        x.stroke();
      }
    }
    faces(o.dark, o.lit, o.rim, null);
    if (o.snowY != null) {
      faces(o.snowDark || mix(o.dark, '#dfe8f0', 0.55), o.snowLit || '#eef3f7', o.snowRim || o.rim, function () {
        x.beginPath();
        x.moveTo(X0, Y0);
        var sx;
        for (sx = X0; sx <= X0 + FW + 12; sx += 12) {
          x.lineTo(sx, o.snowY + (fbm(sx * 0.02 + o.seed, 3) - 0.5) * (o.snowJag || 60) + (hash(sx * 0.37 + o.seed) - 0.5) * 14);
        }
        x.lineTo(X0 + FW, Y0);
        x.closePath();
        x.clip();
      });
    }
    if (o.mist) {
      x.save();
      silhouette(x, pts, bottom);
      x.clip();
      hazeBand(x, o.base - o.amp * 0.4, o.base + (o.mistDepth || 60), o.mistCol || L.haze, 0, o.mist);
      x.restore();
    }
    return pts;
  }

  /* A row of dunes: one continuous profile of asymmetric crests (gentle
     windward slope, steep slip face). The row is opaque down to `bottom`
     (the next row in front covers it); lit faces toward the key light,
     slip faces in shadow, a rim on every crest and fine ripples.        */
  function duneRow(x, L, o) {
    var r = rng(o.seed), xx = X0 - 300, list = [], d, i, k, flip = o.sunX > W * 0.5;
    var bottom = o.bottom || (H + MY), step = 4, pts = [], X, y, best, u, v;
    while (xx < X0 + FW + 300) {
      d = { x0: xx, w: o.wMin + r() * (o.wMax - o.wMin), h: o.amp * (0.35 + r() * 0.75), c: 0.62 + r() * 0.2 };
      list.push(d);
      xx += d.w * (0.6 + r() * 0.35);
    }
    function prof(X) {
      var b = 0, j, e, q;
      for (j = 0; j < list.length; j++) {
        e = list[j]; q = (X - e.x0) / e.w;
        if (q <= 0 || q >= 1) { continue; }
        v = q < e.c ? e.h * Math.pow(Math.sin(q / e.c * Math.PI / 2), 1.7) : e.h * Math.pow(1 - (q - e.c) / (1 - e.c), 1.25);
        if (v > b) { b = v; }
      }
      return b;
    }
    x.save();
    if (flip) { x.translate(W, 0); x.scale(-1, 1); }
    for (X = X0 - 20; X <= X0 + FW + 20; X += step) { pts.push(X, o.y - prof(X) + Math.sin(X * 0.013 + o.seed) * 2); }
    var gr = x.createLinearGradient(0, o.y - o.amp, 0, o.y + (o.fade || 60));
    gr.addColorStop(0, css(o.lit));
    gr.addColorStop(1, css(o.base || o.lit));
    x.fillStyle = gr;
    silhouette(x, pts, bottom);
    x.fill();
    /* slip faces */
    x.save();
    silhouette(x, pts, bottom);
    x.clip();
    for (i = 0; i < list.length; i++) {
      d = list[i];
      var cx = d.x0 + d.w * d.c, ex = d.x0 + d.w, cy = o.y - prof(cx) + Math.sin(cx * 0.013 + o.seed) * 2;
      if (prof(cx) < d.h * 0.9) { continue; }
      var sg = x.createLinearGradient(0, cy, 0, o.y + (o.fade || 60));
      sg.addColorStop(0, css(o.dark));
      sg.addColorStop(1, css(o.base || o.dark, 0.0));
      x.fillStyle = sg;
      x.beginPath();
      x.moveTo(cx, cy);
      for (X = cx; X <= ex + step; X += step) { x.lineTo(X, o.y - prof(X) + Math.sin(X * 0.013 + o.seed) * 2 + 0.5); }
      x.lineTo(ex + d.w * 0.2, o.y + (o.fade || 60));
      x.lineTo(cx + (ex - cx) * 0.2, o.y + (o.fade || 60));
      x.quadraticCurveTo(cx - (ex - cx) * 0.05, cy + d.h * 0.45, cx, cy);
      x.closePath();
      x.fill();
      if (o.ripple) {
        x.strokeStyle = css(o.ripple, 0.28);
        x.lineWidth = 0.8;
        for (k = 1; k < 7; k++) {
          var ry = cy + d.h * 0.18 * k, rx0 = d.x0 + d.w * 0.12 * k * 0.5;
          x.beginPath();
          x.moveTo(rx0, ry + d.h * 0.1);
          x.quadraticCurveTo((rx0 + cx) * 0.5, ry - d.h * 0.12, cx - 2, ry + d.h * 0.25);
          x.stroke();
        }
      }
    }
    x.restore();
    /* crest rims */
    x.strokeStyle = css(o.rim);
    x.lineWidth = o.rimW || 1.5;
    x.beginPath();
    for (i = 0; i < list.length; i++) {
      d = list[i];
      var c2 = d.x0 + d.w * d.c;
      if (prof(c2) < d.h * 0.9) { continue; }
      var started = false;
      for (X = d.x0 + d.w * d.c * 0.45; X <= c2; X += step) {
        y = o.y - prof(X) + Math.sin(X * 0.013 + o.seed) * 2;
        if (!started) { x.moveTo(X, y); started = true; } else { x.lineTo(X, y); }
      }
    }
    x.stroke();
    x.restore();
    return pts;
  }

  /* A long escarpment (the Libyan plateau edge): flat top with notches,
     irregular buttresses with lit and shaded faces, ledges, a talus apron. */
  function escarpment(x, L, o) {
    var r = rng(o.seed), xx, top, sunLeft = o.sunX < W * 0.5, w, i = 0, tops = [], h;
    function topAt(X) { return o.top + (fbm(X * 0.004 + o.seed, 3) - 0.5) * o.jag + (vnoise(X * 0.09 + o.seed) - 0.5) * 3; }
    x.fillStyle = css(o.dark);
    x.beginPath();
    x.moveTo(X0 - 40, o.foot + 30);
    for (xx = X0 - 40; xx < X0 + FW + 60; xx += 6) { top = topAt(xx); x.lineTo(xx, top); tops.push(xx, top); }
    x.lineTo(X0 + FW + 60, o.foot + 30);
    x.closePath();
    x.fill();
    xx = X0 - 40;
    while (xx < X0 + FW + 60) {
      w = 14 + Math.pow(r(), 1.6) * 120;
      top = topAt(xx + w * 0.5);
      h = o.foot - top;
      var lit = r() < 0.72, x1 = xx + w, lean = (sunLeft ? 1 : -1);
      var bottomY = o.foot - h * (0.18 + r() * 0.22);
      x.fillStyle = css(lit ? o.lit : mix(o.dark, o.lit, 0.25), lit ? 0.95 : 0.9);
      x.beginPath();
      x.moveTo(xx, topAt(xx) + 1.5);
      x.lineTo(x1, topAt(x1) + 1.5);
      x.lineTo(x1 + lean * (2 + r() * 8), bottomY + r() * 6);
      x.lineTo(xx + lean * (r() * 6), bottomY + r() * 8);
      x.closePath();
      x.fill();
      /* the shadowed flank of the buttress */
      x.fillStyle = css(o.dark, 0.85);
      x.beginPath();
      var fx = sunLeft ? x1 : xx;
      x.moveTo(fx, topAt(fx) + 1);
      x.lineTo(fx + lean * (3 + r() * 5), topAt(fx) + 2);
      x.lineTo(fx + lean * (6 + r() * 8), bottomY + 4);
      x.lineTo(fx, bottomY + 2);
      x.closePath();
      x.fill();
      if (r() < 0.55) {
        var ly = top + h * (0.2 + r() * 0.35);
        x.strokeStyle = css(o.dark, 0.3);
        x.lineWidth = 0.8;
        x.beginPath(); x.moveTo(xx + 2, ly); x.lineTo(x1 - 2, ly + (r() - 0.5) * 2); x.stroke();
      }
      xx = x1 + (r() < 0.25 ? 4 + r() * 10 : 0);
      i++;
    }
    /* talus apron */
    var ag = x.createLinearGradient(0, o.foot - (o.foot - o.top) * 0.45, 0, o.foot + 4);
    ag.addColorStop(0, css(mix(o.dark, o.lit, 0.35)));
    ag.addColorStop(1, css(mix(o.dark, o.lit, 0.55)));
    x.fillStyle = ag;
    x.beginPath();
    x.moveTo(X0 - 40, o.foot + 6);
    for (xx = X0 - 40; xx < X0 + FW + 60; xx += 10) {
      x.lineTo(xx, o.foot - (o.foot - o.top) * (0.18 + 0.2 * fbm(xx * 0.012 + o.seed * 3, 3)));
    }
    x.lineTo(X0 + FW + 60, o.foot + 6);
    x.closePath();
    x.fill();
    x.strokeStyle = css(o.rim);
    x.lineWidth = 1.2;
    x.beginPath();
    for (i = 0; i < tops.length; i += 2) { if (i === 0) { x.moveTo(tops[0], tops[1]); } else { x.lineTo(tops[i], tops[i + 1]); } }
    x.stroke();
  }

  /* A fir: tiers with shadowed undersides and a lit flank, snow shelves. */
  function fir(x, cx, by, h, w, dark, lit, rim, snow, sunLeft, seed) {
    var r = rng(seed), tiers = 5 + Math.floor(r() * 3), i, ty, tw, th, s = sunLeft ? -1 : 1;
    x.fillStyle = css(mix(dark, '#000000', 0.2));
    x.fillRect(cx - w * 0.04, by - h * 0.18, w * 0.08, h * 0.2);
    for (i = 0; i < tiers; i++) {
      var k = i / tiers;
      ty = by - h * 0.12 - (h * 0.88) * k;
      tw = w * (1 - k * 0.85) * (0.85 + r() * 0.3);
      th = h * 0.88 / tiers * 1.7;
      x.fillStyle = css(dark);
      x.beginPath();
      x.moveTo(cx, ty - th);
      x.lineTo(cx + tw * 0.5, ty + (r() - 0.3) * 3);
      x.lineTo(cx + tw * 0.2, ty - th * 0.12);
      x.lineTo(cx - tw * 0.2, ty - th * 0.1);
      x.lineTo(cx - tw * 0.5, ty + (r() - 0.3) * 3);
      x.closePath();
      x.fill();
      x.fillStyle = css(lit);
      x.beginPath();
      x.moveTo(cx, ty - th);
      x.lineTo(cx + s * tw * 0.5, ty);
      x.lineTo(cx + s * tw * 0.12, ty - th * 0.2);
      x.closePath();
      x.fill();
      if (snow) {
        x.fillStyle = css(snow);
        x.beginPath();
        x.moveTo(cx, ty - th * 0.98);
        x.lineTo(cx + s * tw * 0.46, ty - 1);
        x.lineTo(cx + s * tw * 0.3, ty - 2.5);
        x.lineTo(cx - s * tw * 0.1, ty - th * 0.45);
        x.lineTo(cx - s * tw * 0.36, ty - 1);
        x.lineTo(cx - s * tw * 0.12, ty - th * 0.62);
        x.closePath();
        x.fill();
      }
    }
    if (rim) {
      x.strokeStyle = css(rim, 0.8);
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(cx, by - h);
      x.lineTo(cx + s * w * 0.42, by - h * 0.2);
      x.stroke();
    }
  }
  /* A band of forest on a horizon: many firs, hazed with distance. */
  function forestBand(x, L, o) {
    var r = rng(o.seed), i, cx, h, n = o.n || 60;
    x.fillStyle = css(o.dark);
    x.beginPath();
    x.moveTo(X0, o.y + 40);
    for (cx = X0; cx <= X0 + FW; cx += 10) { x.lineTo(cx, o.y - o.h * 0.35 * fbm(cx * 0.01 + o.seed, 3)); }
    x.lineTo(X0 + FW, o.y + 40);
    x.closePath();
    x.fill();
    for (i = 0; i < n; i++) {
      cx = X0 + (i + r() * 0.9) * FW / n;
      h = o.h * (0.55 + r() * 0.6) * (0.8 + fbm(cx * 0.006 + o.seed, 2) * 0.5);
      fir(x, cx, o.y + r() * 6, h, h * (0.32 + r() * 0.1), o.dark, o.lit, o.rim, o.snow, o.sunX < cx, o.seed * 100 + i);
    }
  }
  /* desert scrub (camel thorn): a low, spiky dark tuft with a rimmed top */
  function scrub(x, cx, by, s, dark, rim, seed) {
    var r = rng(seed), i, a, l;
    x.strokeStyle = css(dark);
    x.lineWidth = 1.1 * s;
    x.beginPath();
    for (i = 0; i < 14; i++) {
      a = -Math.PI * (0.1 + r() * 0.8); l = (6 + r() * 12) * s;
      x.moveTo(cx + (r() - 0.5) * 6 * s, by);
      x.lineTo(cx + Math.cos(a) * l, by + Math.sin(a) * l);
    }
    x.stroke();
    x.fillStyle = css(dark);
    x.beginPath(); x.ellipse(cx, by, 9 * s, 3.5 * s, 0, Math.PI, 0); x.fill();
    if (rim) {
      x.strokeStyle = css(rim, 0.7);
      x.lineWidth = 0.8 * s;
      x.beginPath();
      for (i = 0; i < 5; i++) {
        a = -Math.PI * (0.55 + r() * 0.35); l = (6 + r() * 10) * s;
        x.moveTo(cx, by - 2 * s);
        x.lineTo(cx + Math.cos(a) * l, by + Math.sin(a) * l);
      }
      x.stroke();
    }
  }
  /* barbed-wire fence: pickets and sagging strands with barbs */
  function wireFence(x, pts, h, dark, rim, s) {
    var i, ax, ay, bx, by, k, mx, my, sag;
    s = s || 1;
    for (i = 0; i < pts.length; i += 2) {
      ax = pts[i]; ay = pts[i + 1];
      x.fillStyle = css(dark);
      x.fillRect(ax - 1.4 * s, ay - h, 2.8 * s, h);
      if (rim) { x.fillStyle = css(rim, 0.8); x.fillRect(ax - 1.4 * s, ay - h, 0.9 * s, h); }
    }
    x.strokeStyle = css(dark);
    x.lineWidth = 0.9 * s;
    for (k = 0; k < 3; k++) {
      x.beginPath();
      for (i = 0; i < pts.length - 2; i += 2) {
        ax = pts[i]; ay = pts[i + 1] - h * (0.3 + k * 0.3); bx = pts[i + 2]; by = pts[i + 3] - h * (0.3 + k * 0.3);
        sag = 4 * s + k;
        mx = (ax + bx) / 2; my = (ay + by) / 2 + sag;
        x.moveTo(ax, ay); x.quadraticCurveTo(mx, my, bx, by);
      }
      x.stroke();
      x.beginPath();
      for (i = 0; i < pts.length - 2; i += 2) {
        ax = pts[i]; ay = pts[i + 1] - h * (0.3 + k * 0.3); bx = pts[i + 2]; by = pts[i + 3] - h * (0.3 + k * 0.3);
        var q;
        for (q = 1; q < 6; q++) {
          var tt = q / 6, px = lerp(ax, bx, tt), py = lerp(ay, by, tt) + Math.sin(tt * Math.PI) * (4 * s + k);
          x.moveTo(px - 2 * s, py - 2 * s); x.lineTo(px + 2 * s, py + 2 * s);
          x.moveTo(px + 2 * s, py - 2 * s); x.lineTo(px - 2 * s, py + 2 * s);
        }
      }
      x.stroke();
    }
  }
  /* Concertina coil along a line. */
  function concertina(x, x0, x1, y, r0, dark, rim, s) {
    var xx, a;
    x.lineWidth = 0.9 * (s || 1);
    x.strokeStyle = css(dark);
    x.beginPath();
    for (xx = x0; xx < x1; xx += r0 * 0.55) {
      x.moveTo(xx + r0, y - r0);
      x.ellipse(xx, y - r0, r0 * 0.5, r0, 0, 0, Math.PI * 2);
    }
    x.stroke();
    if (rim) {
      x.strokeStyle = css(rim, 0.55);
      x.beginPath();
      for (xx = x0; xx < x1; xx += r0 * 0.55) {
        a = -Math.PI * 0.75;
        x.moveTo(xx + Math.cos(a) * r0 * 0.5, y - r0 + Math.sin(a) * r0);
        x.ellipse(xx, y - r0, r0 * 0.5, r0, 0, a, a + 0.9);
      }
      x.stroke();
    }
  }
  /* A rocky foreground lump with two-tone faces. */
  function rock(x, cx, by, w, h, dark, lit, rim, sunLeft, seed) {
    var r = rng(seed), n = 7, i, pts = [], a, rx, ry;
    for (i = 0; i <= n; i++) {
      a = Math.PI + Math.PI * i / n;
      rx = cx + Math.cos(a) * w * 0.5 * (0.8 + r() * 0.3);
      ry = by + Math.sin(a) * h * (0.7 + r() * 0.4);
      pts.push(rx, Math.min(by, ry));
    }
    x.fillStyle = css(dark);
    x.beginPath(); x.moveTo(cx - w * 0.55, by + 2);
    for (i = 0; i < pts.length; i += 2) { x.lineTo(pts[i], pts[i + 1]); }
    x.lineTo(cx + w * 0.55, by + 2); x.closePath(); x.fill();
    x.fillStyle = css(lit);
    x.beginPath();
    var mid = Math.floor(pts.length / 4) * 2;
    if (sunLeft) { x.moveTo(pts[0], pts[1]); for (i = 0; i <= mid + 2; i += 2) { x.lineTo(pts[i], pts[i + 1]); } x.lineTo(cx - w * 0.05, by - h * 0.15); }
    else { x.moveTo(pts[pts.length - 2], pts[pts.length - 1]); for (i = pts.length - 2; i >= mid; i -= 2) { x.lineTo(pts[i], pts[i + 1]); } x.lineTo(cx + w * 0.05, by - h * 0.15); }
    x.closePath(); x.fill();
    if (rim) {
      x.strokeStyle = css(rim);
      x.lineWidth = 1.2;
      x.beginPath();
      if (sunLeft) { x.moveTo(pts[0], pts[1]); for (i = 2; i <= mid + 2; i += 2) { x.lineTo(pts[i], pts[i + 1]); } }
      else { x.moveTo(pts[pts.length - 2], pts[pts.length - 1]); for (i = pts.length - 4; i >= mid; i -= 2) { x.lineTo(pts[i], pts[i + 1]); } }
      x.stroke();
    }
  }

  /* ------------------------------------------------------------------ *
   *  runtime atmosphere (drawn every frame, cheap)                      *
   * ------------------------------------------------------------------ */
  /* Draw a plane with a heat shimmer in the band y0..y1. */
  function shimmer(g, pl, dx, dy, y0, y1, time, amp) {
    blit(g, pl, dx, dy);
    if (!pl) { return; }
    var s = pl.s, sh = 3, y, off, k;
    for (y = y0; y < y1; y += sh) {
      k = (y - y0) / (y1 - y0);
      off = Math.sin(y * 0.41 + time * 6.3) * amp * k + Math.sin(y * 1.7 - time * 9.1) * amp * 0.35 * k;
      g.drawImage(pl.cv, 0, (y - dy - pl.y0) * s, pl.cv.width, sh * s, X0 + dx + off, y, FW, sh + 0.5);
    }
  }
  /* soft puff sprite: body with a lit crescent toward the light */
  function puffSprite(g, env, key, body, lit, sunLeft) {
    return sprite(g, env, key, 64, 64, 32, 32, function (x) {
      var gr = x.createRadialGradient(0, 0, 2, 0, 0, 30);
      gr.addColorStop(0, css(body, 0.9));
      gr.addColorStop(0.55, css(body, 0.55));
      gr.addColorStop(1, css(body, 0));
      x.fillStyle = gr;
      x.beginPath(); x.arc(0, 0, 31, 0, Math.PI * 2); x.fill();
      var lx = sunLeft ? -9 : 9;
      gr = x.createRadialGradient(lx, -8, 1, lx, -8, 22);
      gr.addColorStop(0, css(lit, 0.75));
      gr.addColorStop(1, css(lit, 0));
      x.fillStyle = gr;
      x.beginPath(); x.arc(lx, -8, 23, 0, Math.PI * 2); x.fill();
    });
  }
  /* A trail of dust or smoke puffs behind a moving source (on twos). */
  function trail(g, spr, sx, sy, s, dirx, tq, n, spread, rise, alpha, seed) {
    var i, a, px, py, ps, age;
    n = Math.max(4, Math.round(n * (0.5 + 0.5 * QUAL)));
    for (i = n - 1; i >= 0; i--) {
      age = (i + fract(tq * 2.2 + hash(seed) * 3)) / n;
      px = sx - dirx * age * spread * s + (hash(seed + i * 3.1) - 0.5) * 18 * s;
      py = sy - rise * age * s - (hash(seed + i * 7.7) * 10) * s * age;
      ps = s * (0.5 + age * 2.4);
      a = alpha * (1 - age) * (0.6 + 0.4 * hash(seed + i));
      if (a <= 0.01) { continue; }
      g.globalAlpha = a;
      g.drawImage(spr.cv, px - 32 * ps, py - 32 * ps, 64 * ps, 64 * ps);
    }
    g.globalAlpha = 1;
  }
  /* wind-driven particles: sand, snow, ash; one path per layer */
  function drift(g, env, o) {
    var n = Math.round(o.n * (0.35 + 0.65 * QUAL)), i, x, y, sp, s, tq = env.tq;
    var wx = o.wx || 0, wy = o.wy || 0;
    g.fillStyle = o.col;
    g.beginPath();
    for (i = 0; i < n; i++) {
      sp = 0.6 + hash(i * 1.37 + o.seed) * 0.8;
      x = X0 + fract(hash(i * 3.1 + o.seed) + (wx * sp * tq) / FW) * FW;
      y = (o.y0 == null ? Y0 : o.y0) + fract(hash(i * 5.3 + o.seed) + (wy * sp * tq) / (o.h || FH)) * (o.h || FH);
      x += Math.sin(tq * 1.7 + i) * (o.sway || 0);
      s = o.size * (0.5 + hash(i * 9.1 + o.seed));
      g.rect(x, y, s, s);
    }
    g.fill();
  }
  /* streaks: rain or blizzard lines along (dx, dy) */
  function streakFx(g, env, o) {
    var n = Math.round(o.n * (0.35 + 0.65 * QUAL)), i, x, y, sp, tq = env.tq, len;
    g.strokeStyle = o.col;
    g.lineWidth = o.w || 1;
    g.beginPath();
    for (i = 0; i < n; i++) {
      sp = 0.7 + hash(i * 2.11 + o.seed) * 0.6;
      x = X0 + fract(hash(i * 3.7 + o.seed) + (o.vx * sp * tq) / FW) * FW;
      y = (o.y0 == null ? Y0 : o.y0) + fract(hash(i * 6.1 + o.seed) + (o.vy * sp * tq) / (o.h || FH)) * (o.h || FH);
      len = o.len * sp;
      g.moveTo(x, y);
      g.lineTo(x + o.dx * len, y + o.dy * len);
    }
    g.stroke();
  }
  /* A ground-plane camera: world X (right), Z (depth) → screen. */
  function cam(hor, f, hc, cx) {
    return {
      hor: hor, f: f, hc: hc, cx: (cx == null ? W / 2 : cx),
      x: function (X, Z) { return this.cx + this.f * X / Z; },
      y: function (Z) { return this.hor + this.f * this.hc / Z; },
      s: function (Z) { return this.f / Z; },
      zAt: function (sy) { return this.f * this.hc / Math.max(0.5, sy - this.hor); }
    };
  }

  /* A receding ground plain: haze at the horizon, glare under the key
     light, soft undulations with lit crests, scattered tufts.           */
  function plain(x, L, o) {
    var gr = x.createLinearGradient(0, o.hor, 0, H + MY), r = rng(o.seed), i, y, k, w, hh, cx;
    gr.addColorStop(0, css(o.far));
    gr.addColorStop(0.18, css(o.mid));
    gr.addColorStop(1, css(o.near));
    x.fillStyle = gr;
    x.fillRect(X0, o.hor, FW, H + MY - o.hor);
    if (o.glare) {
      x.save();
      x.translate(o.glareX, o.hor + 2);
      x.scale(1, 0.09);
      glow(x, 0, 0, o.glareR || 900, o.glare, o.glareA || 0.6);
      x.restore();
    }
    for (i = 0; i < (o.bumps || 40); i++) {
      k = Math.pow(r(), 1.4);
      y = o.hor + 4 + k * (H + MY - o.hor);
      w = 90 + k * 1100 * (0.4 + r());
      hh = 1.5 + k * 16;
      cx = X0 + r() * FW;
      /* a swale: shaded lens with a lit lip on its far edge */
      x.fillStyle = css(o.hollow, 0.1 + k * 0.16);
      x.beginPath();
      x.moveTo(cx - w * 0.5, y);
      x.quadraticCurveTo(cx, y - hh * 1.3, cx + w * 0.5, y);
      x.quadraticCurveTo(cx, y + hh * 0.9, cx - w * 0.5, y);
      x.fill();
      if (o.rim) {
        x.strokeStyle = css(o.crest, 0.16 + k * 0.28);
        x.lineWidth = 0.6 + k * 1.6;
        x.beginPath();
        x.moveTo(cx - w * 0.42, y - hh * 0.25);
        x.quadraticCurveTo(cx, y - hh * 1.3, cx + w * 0.42, y - hh * 0.25);
        x.stroke();
      }
    }
  }
  /* the plateau edge ending in a promontory at xa (ramp px wide) */
  function escarpmentPart(x, L, o) {
    x.save();
    x.beginPath();
    x.moveTo(o.xa - o.ramp, o.foot + 20);
    x.lineTo(o.xa, Y0);
    x.lineTo(X0 + FW + 20, Y0);
    x.lineTo(X0 + FW + 20, o.foot + 20);
    x.closePath();
    x.clip();
    escarpment(x, L, o);
    x.restore();
    /* the promontory's descending shoulder */
    x.fillStyle = css(o.dark);
    x.beginPath();
    x.moveTo(o.xa - o.ramp * 1.6, o.foot + 2);
    x.quadraticCurveTo(o.xa - o.ramp * 0.6, o.foot - (o.foot - o.top) * 0.35, o.xa - 2, o.top + 3);
    x.lineTo(o.xa + 6, o.foot + 4);
    x.closePath();
    x.fill();
    x.strokeStyle = css(o.rim, 0.8);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(o.xa - o.ramp * 1.6, o.foot + 2);
    x.quadraticCurveTo(o.xa - o.ramp * 0.6, o.foot - (o.foot - o.top) * 0.35, o.xa - 2, o.top + 3);
    x.stroke();
  }

  /* ================================================================== *
   *  DESERT — North Africa: El Alamein, Tobruk, Kasserine               *
   *  params: night, tanks, trucks, dust, wire, guns (+ kind)            *
   * ================================================================== */
  function desertPlanes(g, env, L, o) {
    var night = L.night, sand = L.ground || C('#b8864b'), hor = o.hor, sunX = o.sunX, sunY = o.sunY, V = vsOf(env);
    var rockM = mix(sand, '#b86f52', 0.45);
    var hazeWarm = night ? L.haze : mix(L.haze, '#f6dcb0', 0.3);
    var lav = night ? mix(L.amb, L.shade, 0.3) : mix(L.haze, '#9d8cc4', 0.55);
    var rimC = night ? mix(L.moon, '#ffffff', 0.25) : mix(L.key, '#ffffff', 0.45);
    var plainFar = night ? mix(mix(L.haze, litC(L, sand), 0.5), L.moon, 0.18) : hazeC(L, litC(L, sand, 1.02), 0.3);
    var far = plane(g, env, 'd.far', function (x) {
      paintSky(x, L, hor, {
        zenith: night ? null : '#33568f', zenithA: 0.9, zenithTo: 0.6,
        stars: night ? 260 : 0, seed: 11
      });
      if (night) {
        moonDisc(x, sunX, sunY, 17, L);
        streaks(x, 5, 150, 250, 10, mix(L.moon, L.zen, 0.5), 0.18, sunX);
      } else {
        glow(x, sunX, hor - 20, 820, mix(L.key, '#ffb070', 0.35), 0.42);
        sunDisc(x, sunX, sunY, 19, L, { halo: 18, haloA: 0.6 });
        streaks(x, 5 + V, 70, 220, 18, mix(L.key, '#ffffff', 0.35), 0.32, sunX);
        streaks(x, 9 + V, 120, 250, 8, mix(L.key, '#d98a5a', 0.4), 0.28, sunX);
      }
      escarpmentPart(x, L, {
        seed: 3 + V, xa: 520 + (V % 9) * 22, ramp: 110, top: hor - 44 + (V % 4) * 3, foot: hor + 2, jag: 9, sunX: sunX,
        dark: mix(darkC(L, rockM), lav, night ? 0.35 : 0.62),
        lit: hazeC(L, litC(L, rockM, night ? 0.8 : 1), night ? 0.25 : 0.4),
        rim: rimC
      });
      hazeBand(x, hor - 60, hor + 4, hazeWarm, 0, night ? 0.25 : 0.5);
      duneRow(x, L, {
        seed: 21 + V, y: hor + 8, amp: 11, wMin: 90, wMax: 220, sunX: sunX, bottom: hor + 60, fade: 24,
        dark: mix(darkC(L, sand), lav, night ? 0.3 : 0.62), lit: hazeC(L, litC(L, sand), night ? 0.2 : 0.42),
        base: plainFar, rim: rimC, rimW: 1
      });
    });
    var mid = plane(g, env, 'd.mid', function (x) {
      var nearC = night ? darkC(L, sand, 1.2) : mix(mix(darkC(L, sand), litC(L, sand, 0.5), 0.3), lav, 0.3);
      var midC = night ? mix(darkC(L, sand), litC(L, sand), 0.55) : litC(L, sand, 0.8);
      plain(x, L, {
        seed: 31, hor: hor + 12,
        far: plainFar, mid: midC, near: nearC,
        glare: night ? L.moon : L.key, glareX: sunX, glareR: night ? 500 : 1000, glareA: night ? 0.16 : 0.5,
        crest: night ? mix(midC, L.moon, 0.4) : mix(litC(L, sand, 1.1), '#ffffff', 0.25), hollow: night ? L.shade : mix(darkC(L, sand), lav, 0.4),
        rim: true, bumps: 54
      });
      duneRow(x, L, {
        seed: 41 + V, y: hor + 30, amp: 24, wMin: 170, wMax: 380, sunX: sunX, fade: 44,
        dark: mix(darkC(L, sand), lav, night ? 0.2 : 0.42), lit: hazeC(L, litC(L, sand), night ? 0.08 : 0.16),
        base: midC, ripple: darkC(L, sand), rim: rimC, rimW: 1.2
      });
      var r = rng(51 + V), i, sx, sy, ss, shc = night ? L.shade : mix(darkC(L, sand), lav, 0.5);
      for (i = 0; i < 64; i++) {
        sy = hor + 60 + Math.pow(r(), 1.2) * 200; ss = (sy - hor) / 180;
        sx = X0 + r() * FW;
        if (!night) {
          /* long shadow cast toward the camera by the low sun */
          x.fillStyle = css(shc, 0.45);
          x.beginPath();
          x.moveTo(sx - 5 * ss, sy);
          x.lineTo(sx + (sx - sunX) * 0.05 * ss - 1, sy + 26 * ss);
          x.lineTo(sx + (sx - sunX) * 0.05 * ss + 3 * ss, sy + 26 * ss);
          x.lineTo(sx + 5 * ss, sy);
          x.closePath(); x.fill();
        }
        scrub(x, sx, sy, ss * 0.9, night ? L.shade : darkC(L, mix(sand, '#4a3a20', 0.6)), night ? L.moon : L.rim, 500 + i);
      }
      x.strokeStyle = css(night ? L.shade : mix(darkC(L, sand), lav, 0.3), 0.35);
      x.lineWidth = 2.2;
      x.beginPath();
      x.moveTo(X0, 512); x.bezierCurveTo(300, 462, 700, 378, W + MX, 336);
      x.moveTo(X0, 530); x.bezierCurveTo(310, 478, 710, 388, W + MX, 342);
      x.stroke();
    }, hor - 40, null);
    var fore = plane(g, env, 'd.fore', function (x) {
      var fc = night ? L.shade : mix(darkC(L, sand, 0.7), mix(L.shade, '#4a2a4a', 0.4), 0.45), rim = rimC;
      var fl = night ? mix(L.shade, L.moon, 0.12) : mix(fc, litC(L, sand, 0.7), 0.25);
      var gr = x.createLinearGradient(0, 440, 0, H + MY);
      gr.addColorStop(0, css(fl)); gr.addColorStop(0.5, css(fc)); gr.addColorStop(1, css(mix(fc, L.shade, 0.5)));
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(X0, 468);
      x.bezierCurveTo(60, 440, 190, 438, 300, 470);
      x.bezierCurveTo(420, 505, 600, 540, 760, H + MY);
      x.lineTo(X0, H + MY);
      x.closePath();
      x.fill();
      x.strokeStyle = css(rim, 0.9);
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(X0, 468);
      x.bezierCurveTo(60, 440, 190, 438, 300, 470);
      x.stroke();
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(1010, H + MY);
      x.bezierCurveTo(1110, 520, 1200, 500, W + MX, 492);
      x.lineTo(W + MX, H + MY);
      x.closePath();
      x.fill();
      x.strokeStyle = css(rim, 0.7);
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(1060, 540); x.bezierCurveTo(1130, 515, 1200, 500, W + MX, 492);
      x.stroke();
      scrub(x, 120, 446, 1.6, fc, rim, 71);
      scrub(x, 238, 452, 1.1, fc, rim, 72);
      scrub(x, 1180, 503, 1.3, fc, rim, 73);
      if (o.wire) {
        wireFence(x, [-60, 492, 70, 472, 200, 470, 330, 486, 460, 512], 36, fc, rim, 1.2);
        concertina(x, 520, 900, 548, 13, fc, rim, 1.1);
        x.fillStyle = css(fc);
        x.beginPath(); x.moveTo(318, 448); x.lineTo(342, 448); x.lineTo(330, 466); x.closePath(); x.fill();
        x.strokeStyle = css(rim, 0.8); x.lineWidth = 1;
        x.beginPath(); x.moveTo(318, 448); x.lineTo(342, 448); x.stroke();
      }
    }, 420, null);
    return { far: far, mid: mid, fore: fore };
  }

  function countOf(v, dflt, max) {
    if (v === true) { return dflt; }
    if (!v) { return 0; }
    return Math.round(clamp(num(v, dflt), 0, max));
  }
  /* A gun firing on a cycle: returns flash strength 0…1 (on twos). */
  function salvo(tq, period, offset) {
    var ph = fract(tq / period + offset);
    return ph < 0.09 ? 1 - ph / 0.09 * 0.6 : 0;
  }

  SC.desert = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.desert.mood(p)), night = L.night, tq = env.tq, time = env.time;
    var dust = p.dust === true ? 1 : num(p.dust, 0), storm = dust >= 2;
    var hor = 302, sunX = night ? 1010 : 318, sunY = night ? 92 : 208;
    var wire = bool(p.wire), nT = countOf(p.tanks, 3, 6), nK = countOf(p.trucks, 4, 8), nG = countOf(p.guns, 3, 5);
    var dc = desertCtx(env, night), crew = str(p.nation) || dc.crew;
    var kind = str(p.kind) || dc.tank;
    if (kind === 'panzer' || kind === 'mixed') { kind = 'panzer4'; }
    var pl = desertPlanes(g, env, L, { hor: hor, sunX: sunX, sunY: sunY, wire: wire });
    var pan = (t - 0.5) * 34, pm = lay(env, pan, 0.4), i, x, y, s, len, fl;
    var lav = night ? mix(L.amb, L.shade, 0.3) : mix(L.haze, '#9d8cc4', 0.55);
    /* the library light: backlit by the low sun, or moonlit from the right */
    var LL = libLight(env, L, 'd', {
      x: night ? 0.8 : -0.92, y: night ? -0.6 : -0.3, key: night ? L.moon : L.key,
      rim: night ? mix(L.moon, '#ffffff', 0.3) : mix(L.key, '#ffffff', 0.5),
      back: night ? mix(L.amb, L.moon, 0.4) : lav, bk: 0.35, k: night ? 0.3 : 0.26,
      amb: night ? L.amb : lav, dark: night ? L.shade : mix(L.shade, '#2c1a2a', 0.3)
    });
    var LM = hazedL(env, LL, 'd', 0.3), LF = hazedL(env, LL, 'd', 0.55);
    var LW = night ? libLight(env, L, 'dw', { x: 1, y: -0.2, key: '#ffcf8a', rim: '#ffe2b0', back: L.moon, bk: 0.4, k: 0.7,
      amb: L.amb, dark: L.shade }) : null;
    /* far plane (heat shimmer by day) */
    if (!night && env.quality >= 0.5) { shimmer(g, pl.far, lay(env, pan, 0.12), 0, hor - 34, hor + 14, time, 1.6); }
    else { blit(g, pl.far, lay(env, pan, 0.12), 0); }
    /* the barrage on the horizon: flashes under a lid of smoke */
    if (night && (nG || nT)) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < 16; i++) {
        fl = salvo(tq, 0.9 + hash(i * 3.3) * 0.9, hash(i * 7.1));
        if (fl <= 0) { continue; }
        x = X0 + 100 + hash(i * 1.7) * (FW - 200) + lay(env, pan, 0.12);
        glow(g, x, hor - 2, 60 + 90 * hash(i), '#ffb25a', 0.55 * fl);
        glow(g, x, hor - 30, 260, '#ff7a3a', 0.14 * fl);
      }
      g.restore();
      for (i = 0; i < 2; i++) {
        fx('searchlight', [g, 380 + i * 560 + lay(env, pan, 0.12), hor, (i ? 6 : -4) + Math.sin(time * 0.2 + i) * 2, 420,
          { w: 60, col: '#cfe3ef', a: 0.16 }], null);
      }
    }
    blit(g, pl.mid, pm, 0);
    g.save();
    g.translate(pm, 0);
    /* trucks: a convoy far off, moving the other way */
    var puffD = puffSprite(g, env, 'd.puff', night ? mix(L.amb, L.moon, 0.2) : mix(litC(L, L.ground || '#b8864b', 0.9), lav, 0.25),
      night ? L.moon : mix(L.key, '#ffffff', 0.4), !night);
    for (i = 0; i < nK; i++) {
      s = 0.34 + i * 0.012;
      x = 1180 - i * 96 - tq * 16 + hash(i * 5.5) * 20;
      y = hor + 36 + i * 1.5;
      trail(g, puffD, x + 20, y - 4, s * 0.8, -1, tq + i * 0.37, 7, 70, 16, night ? 0.35 : 0.55, 40 + i);
      veh(g, x, y, qh(62 * s * 2.2), { kind: 'truck', face: -1, light: LF, t: tq, move: true, col: '#8a7a5a', men: dc.truck });
    }
    /* tanks in echelon, moving right, dust trails glowing in the back-light */
    var tanks = [];
    for (i = 0; i < nT; i++) {
      var dz = nT > 1 ? i / (nT - 1) : 0;
      s = lerp(1, 0.42, dz);
      tanks.push({ i: i, s: s, x: lerp(300, 800, dz) + tq * 26 * s, y: lerp(470, hor + 72, Math.pow(dz, 0.8)) });
    }
    for (i = tanks.length - 1; i >= 0; i--) {
      var tk = tanks[i];
      len = qh(250 * tk.s);
      trail(g, puffD, tk.x - len * 0.45, tk.y - len * 0.06, tk.s * 1.25, 1, tq + i * 0.53, 11, 230, 36, storm ? 0.75 : (night ? 0.4 : 0.62), 10 + i);
      if (kind === 'matilda') {
        matilda(g, env, tk.x, tk.y, len * 0.92, { face: 1, light: tk.i === 0 ? LL : LM, t: tq, move: true, col: night ? '#6a6a58' : '#b4a47a' });
      } else {
        veh(g, tk.x, tk.y, len, { kind: kind, face: 1, light: tk.i === 0 ? LL : LM, t: tq, move: true, col: dc.col || (night ? '#5e6048' : '#b39561') });
      }
      if (LB('shadow')) { fx('shadow', [g, tk.x, tk.y + 2, len * 1.05, 0.45]); }
    }
    /* the gun battery */
    var crewLight = LL;
    for (i = nG - 1; i >= 0; i--) {
      s = lerp(0.82, 0.55, nG > 1 ? i / (nG - 1) : 0);
      x = 900 + i * 120;
      y = 486 - i * 30;
      fl = salvo(tq, 2.2, 0.17 + i * 0.29);
      len = qh(170 * s);
      veh(g, x, y, len, { kind: 'fieldgun', face: 1, light: (fl > 0 && LW) ? LW : LL, t: tq, fire: fl, gun: 22 });
      if (fl > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, x + len * 0.6, y - len * 0.3, 240 * s, '#ffb25a', 0.5 * fl);
        g.restore();
      }
      fxSmoke(g, x + len * 0.62, y - len * 0.28, 22 * s, 60 * s, { t: time + i * 3, seed: 30 + i, col: night ? '#2a3040' : '#b8a488',
        lit: night ? hx(L.moon) : '#fff1d0', a: 0.35, wind: 0.6, n: 6 });
      var cl = (fl > 0 && LW) ? LW : crewLight;
      fig(g, x - len * 0.42, y + 2, 118 * s, { nation: crew, pose: 'kneel', face: 1, light: cl, t: tq, seed: 60 + i, gun: 'none' });
      fig(g, x - len * 0.7, y + 4, 124 * s, { nation: crew, pose: 'carry', face: 1, light: cl, t: tq, seed: 70 + i, gun: 'none', phase: i * 0.3 });
    }
    g.restore();
    /* the battery officer on the dune lip: binoculars, or speaking */
    blit(g, pl.fore, lay(env, pan, 1.15), 0);
    if (nG || nT) {
      g.save();
      g.translate(lay(env, pan, 1.15), 0);
      speaker(g, env, 'desert', 206, 446, 158, { nation: crew, dress: 'officer', pose: env.speaking ? 'speak' : 'binoc', idle: 'stand', talk: !!env.speaking,
        face: 1, light: LL, t: tq, seed: 3, gun: 'none' });
      g.restore();
    }
    if (dust) {
      g.fillStyle = css(mix(L.haze, '#c99a62', night ? 0.3 : 0.6), storm ? 0.46 : 0.14);
      g.fillRect(X0, Y0, FW, FH);
      drift(g, env, { n: storm ? 900 : 260, wx: storm ? 900 : 260, wy: 20, seed: 3, size: storm ? 2.2 : 1.5,
        col: css(night ? mix(L.moon, '#d8b88a', 0.5) : mix(L.key, '#e8c898', 0.5), storm ? 0.55 : 0.4), sway: 3 });
    }
  };
  SC.desert.mood = function (p) { return (p && bool(p.night)) ? 'night' : 'desert'; };

  /* A birch: pale trunk with dark marks, thin twigs; lit flank. */
  function birch(x, cx, by, h, dark, lit, rim, sunLeft, seed) {
    var r = rng(seed), w = h * 0.028, i, y, a, l, bx, lean = (r() - 0.5) * h * 0.06;
    x.fillStyle = css(mix(lit, dark, 0.35));
    x.beginPath();
    x.moveTo(cx - w, by); x.lineTo(cx - w * 0.35 + lean, by - h); x.lineTo(cx + w * 0.35 + lean, by - h); x.lineTo(cx + w, by);
    x.closePath(); x.fill();
    x.fillStyle = css(lit);
    x.beginPath();
    if (sunLeft) { x.moveTo(cx - w, by); x.lineTo(cx - w * 0.35 + lean, by - h); x.lineTo(cx + lean * 0.9, by - h); x.lineTo(cx - w * 0.1, by); }
    else { x.moveTo(cx + w, by); x.lineTo(cx + w * 0.35 + lean, by - h); x.lineTo(cx + lean * 0.9, by - h); x.lineTo(cx + w * 0.1, by); }
    x.closePath(); x.fill();
    x.fillStyle = css(dark);
    for (i = 0; i < 9; i++) {
      y = by - r() * h * 0.95;
      x.fillRect(cx - w * 0.9 + lean * (by - y) / h, y, w * (0.6 + r()), 1 + r() * 2);
    }
    /* the leafless crown: a haze of fine twigs around a few limbs */
    var crownY = by - h * 0.78, crownR = h * 0.26;
    softFill(x, function (c) { c.ellipse(cx + lean, crownY, crownR * 0.6, crownR, 0, 0, Math.PI * 2); }, css(mix(mix(dark, lit, 0.3), '#5a3a4a', 0.35), 0.3), crownR * 0.45);
    x.strokeStyle = css(dark, 0.9);
    x.lineCap = 'round';
    for (i = 0; i < 9; i++) {
      y = by - h * (0.42 + r() * 0.5);
      bx = cx + lean * (by - y) / h;
      a = -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.3 + r() * 0.7);
      l = h * (0.08 + r() * 0.14);
      x.lineWidth = Math.max(0.5, w * 0.3);
      x.beginPath();
      x.moveTo(bx, y);
      x.quadraticCurveTo(bx + Math.cos(a) * l * 0.4, y + Math.sin(a) * l * 0.6, bx + Math.cos(a) * l, y + Math.sin(a) * l);
      x.stroke();
    }
    x.lineWidth = 0.5;
    x.strokeStyle = css(dark, 0.55);
    x.beginPath();
    for (i = 0; i < 40; i++) {
      a = r() * Math.PI * 2; l = crownR * (0.3 + r() * 0.7);
      var tx = cx + lean + Math.cos(a) * l * 0.75, ty2 = crownY + Math.sin(a) * l;
      x.moveTo(tx, ty2); x.lineTo(tx + Math.cos(a + 0.8) * 5, ty2 + Math.sin(a + 0.8) * 5 + 3);
    }
    x.stroke();
    if (rim) {
      x.strokeStyle = css(rim, 0.7);
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(cx + (sunLeft ? -w : w), by); x.lineTo(cx + (sunLeft ? -w * 0.35 : w * 0.35) + lean, by - h);
      x.stroke();
    }
  }

  /* ================================================================== *
   *  WINTER — the snowbound front: Moscow, the Winter War, the Bulge    *
   *  params: n, rifles, blizzard, dir, tanks, fires, ski, forest        *
   * ================================================================== */
  function winterPlanes(g, env, L, o) {
    var hor = o.hor, sunX = o.sunX, sunY = o.sunY, sunLeft = sunX < W / 2, night = L.night, bl = o.blizzard, V = vsOf(env);
    var snowM = L.ground || C('#d7e1ea');
    var snowLit = night ? mix(litC(L, snowM), L.moon, 0.3) : mix(litC(L, snowM, 1.0), '#ffffff', 0.15);
    var snowSh = night ? darkC(L, snowM, 1.5) : mix(darkC(L, snowM, 1.3), '#5f78a8', 0.4);
    var treeD = night ? mix(L.shade, '#0c1622', 0.5) : mix(L.shade, '#16262f', 0.6);
    var treeL = night ? mix(treeD, L.moon, 0.18) : mix(treeD, '#3f5a5e', 0.55);
    var warm = night ? L.moon : mix(L.key, '#f3b48a', 0.6);
    var rimC = night ? L.moon : mix(L.key, '#ffe9cf', 0.6);
    var far = plane(g, env, 'w.far', function (x) {
      paintSky(x, L, hor, { stars: night ? 140 : 0, seed: 17 });
      if (!night) {
        glow(x, sunX, hor - 6, 1000, warm, 0.5);
        hazeBand(x, hor - 110, hor, mix(warm, L.hor, 0.4), 0, 0.5);
        if (!bl) { sunDisc(x, sunX, sunY, 13, L, { halo: 12, haloA: 0.5, col: '#fff7ea' }); }
      } else {
        moonDisc(x, sunX, sunY, 13, L);
      }
      if (!bl) {
        wisps(x, L, { seed: 3 + V, n: 12, y0: 40, y1: 200, w: 560, h: 7, sunX: sunX,
          body: mix(L.zen, L.sky[1] || L.zen, 0.6), lit: night ? L.moon : '#f5c9a8', a: 0.7 });
      } else if (false) cloudDeck(x, L, {
        seed: 4, y: 190, wave: 50, lobeMin: 70, lobeMax: 190, sunX: sunX, reach: 1000,
        top: mix(L.zen, L.shade, 0.35), bottom: mix(L.sky[1] || L.zen, L.zen, 0.25),
        lit: night ? mix(L.moon, L.zen, 0.35) : mix(warm, '#ffd2b0', 0.3), glow: night ? L.moon : warm, glowA: night ? 0.2 : 0.55,
        rim: night ? L.moon : '#ffe6c8', rimW: 1.6
      });
      wisps(x, L, { seed: 6 + V, n: 8, y0: hor - 100, y1: hor - 26, w: 360, h: 5, sunX: sunX,
        body: mix(L.sky[1] || L.zen, L.hor, 0.4), lit: night ? L.moon : '#ffd9b8', a: 0.8 });
      if (bl) { hazeBand(x, Y0, hor, mix(L.hor, '#dfe6ec', 0.3), 0.55, 0.2); }
      /* far land */
      var rp = ridge(71, hor + 2, 14, 0.004, 3, 0, 8);
      x.fillStyle = css(hazeC(L, mix(snowLit, snowSh, 0.3), 0.5));
      silhouette(x, rp, hor + 80); x.fill();
      if (o.forest) {
        treeLine(x, L, { seed: 5 + V, y: hor + 8, h: 44, sunLeft: sunLeft, dark: hazeC(L, treeD, 0.6), top: hazeC(L, treeL, 0.62),
          snow: hazeC(L, snowLit, 0.45), snowA: 0.5, rim: hazeC(L, rimC, 0.3), rimA: 0.6 });
      } else {
        treeLine(x, L, { seed: 5, y: hor + 5, h: 14, sunLeft: sunLeft, dark: hazeC(L, treeD, 0.7), top: hazeC(L, treeL, 0.7),
          snow: null, rim: null });
        village(x, 190 + (V % 5) * 40, hor + 3, 1, hazeC(L, treeD, 0.55), night ? L.key : mix(L.key, '#ffb060', 0.5), hazeC(L, snowLit, 0.3), 12, true);
      }
      hazeBand(x, hor - 40, hor + 14, L.haze, 0, bl ? 0.7 : 0.4);
    });
    var mid = plane(g, env, 'w.mid', function (x) {
      var gr = x.createLinearGradient(0, hor, 0, H + MY);
      gr.addColorStop(0, css(hazeC(L, snowLit, 0.25)));
      gr.addColorStop(0.35, css(snowLit));
      gr.addColorStop(1, css(mix(snowLit, snowSh, 0.45)));
      x.fillStyle = gr;
      x.fillRect(X0, hor + 12, FW, H + MY - hor);
      if (!night) {
        x.save(); x.translate(sunX, hor + 22); x.scale(1, 0.1);
        glow(x, 0, 0, 1000, warm, 0.45);
        x.restore();
      }
      snowMounds(x, L, { seed: 12 + V, n: 26, y0: hor + 20, y1: H + 20, sunX: sunX, lit: '#ffffff', shade: snowSh, rim: rimC });
      /* the trodden track */
      trackRibbon(x, [X0, o.trackY0, 300, o.trackY0 - 30, 760, hor + 64, W + MX, hor + 36], 44, 4, snowSh, 0.3, 6);
      trackRibbon(x, [X0, o.trackY0 + 2, 300, o.trackY0 - 28, 760, hor + 65, W + MX, hor + 37], 14, 1.5, snowSh, 0.3, 2);
      var r = rng(91), i, bx2, by2, hh;
      if (o.forest) {
        /* stands of fir framing the clearing, with long shadows toward us */
        var stands = [[X0 + 60, 380], [60, 395], [140, 372], [230, 390], [W - 170, 372], [W - 90, 400], [W, 380], [W + 70, 392]];
        for (i = 0; i < stands.length; i++) {
          bx2 = stands[i][0] + (r() - 0.5) * 30; by2 = stands[i][1] + r() * 12; hh = (by2 - hor) * 2.9;
          castShadow(x, bx2, by2, hh * 0.18, 140, sunX, snowSh, 0.5);
        }
        for (i = 0; i < stands.length; i++) {
          bx2 = stands[i][0] + (hash(i * 3.3) - 0.5) * 30; by2 = stands[i][1] + hash(i * 5.1) * 12; hh = (by2 - hor) * 2.9;
          firTree(x, bx2, by2, hh, { seed: 40 + i, sunLeft: sunLeft, dark: treeD, lit: treeL, trunk: L.shade,
            snow: snowLit, snowSh: mix(snowSh, snowLit, 0.3), rim: rimC, wf: 0.27 });
        }
      } else {
        /* telegraph poles along the track */
        for (i = 0; i < 6; i++) {
          var z = 1 + i * 0.9, px = lerp(1180, 700, 1 - 1 / z) + 40, py = hor + 34 + 150 / (z * z), ph = 190 / (z * 1.3);
          castShadow(x, px, py, 3 / z + 1, 70 / z, sunX, snowSh, 0.45);
          x.fillStyle = css(treeD);
          x.fillRect(px - 2 / z - 1, py - ph, 4 / z + 2, ph);
          x.fillRect(px - 14 / z - 2, py - ph + 10 / z, 28 / z + 4, 2.5 / z + 1);
          x.fillStyle = css(rimC, 0.7);
          x.fillRect(px + (sunLeft ? -2 / z - 1 : 2 / z), py - ph, 1, ph);
        }
        x.strokeStyle = css(treeD, 0.7); x.lineWidth = 0.8;
        x.beginPath();
        for (i = 0; i < 5; i++) {
          var z1 = 1 + i * 0.9, z2 = z1 + 0.9;
          var ax = lerp(1180, 700, 1 - 1 / z1) + 40, ay = hor + 34 + 150 / (z1 * z1) - 190 / (z1 * 1.3) + 10 / z1;
          var bx3 = lerp(1180, 700, 1 - 1 / z2) + 40, by3 = hor + 34 + 150 / (z2 * z2) - 190 / (z2 * 1.3) + 10 / z2;
          x.moveTo(ax, ay); x.quadraticCurveTo((ax + bx3) / 2, (ay + by3) / 2 + 8 / z1, bx3, by3);
        }
        x.stroke();
        for (i = 0; i < 4; i++) {
          bx2 = X0 + 80 + i * 150 + r() * 60; by2 = hor + 50 + r() * 50;
          birch(x, bx2, by2, 90 + (by2 - hor) * 1.3, treeD, night ? mix(snowSh, L.moon, 0.3) : mix(snowLit, '#b9c4cc', 0.35), rimC, sunLeft, 300 + i);
        }
      }
    }, hor - 200, null);
    var fore = plane(g, env, 'w.fore', function (x) {
      var fc = night ? mix(L.shade, snowSh, 0.3) : mix(snowSh, L.shade, 0.25);
      var gr = x.createLinearGradient(0, 470, 0, H + MY);
      gr.addColorStop(0, css(mix(fc, snowLit, 0.3))); gr.addColorStop(1, css(mix(fc, L.shade, 0.35)));
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(X0, 488);
      x.bezierCurveTo(200, 466, 420, 482, 560, 522);
      x.quadraticCurveTo(620, 542, 700, H + MY);
      x.lineTo(X0, H + MY); x.closePath(); x.fill();
      x.strokeStyle = css(rimC, 0.95); x.lineWidth = 2.2;
      x.beginPath(); x.moveTo(X0, 488); x.bezierCurveTo(200, 466, 420, 482, 560, 522); x.stroke();
      stalks(x, 90, 482, 1.2, 14, L.shade, rimC, 5, -0.2);
      stalks(x, 330, 488, 1, 10, L.shade, rimC, 6, -0.25);
      if (o.forest) {
        firTree(x, W + 40, H + 60, 700, { seed: 77, sunLeft: sunLeft, dark: mix(L.shade, '#0a1418', 0.4), lit: mix(treeD, treeL, 0.4),
          trunk: L.shade, snow: mix(snowLit, snowSh, 0.15), snowSh: snowSh, rim: rimC, wf: 0.36 });
      } else {
        var r = rng(93), i, sx, sy, h2;
        for (i = 0; i < 4; i++) {
          sx = 60 + i * 130 + r() * 30; sy = 482 + i * 10 + r() * 6; h2 = 46 + r() * 30;
          x.save(); x.translate(sx, sy); x.rotate((r() - 0.5) * 0.3);
          x.fillStyle = css(L.shade);
          x.fillRect(-3.5, -h2, 7, h2 + 8);
          x.fillStyle = css(rimC, 0.85); x.fillRect(sunLeft ? -3.5 : 2, -h2, 1.6, h2);
          x.fillStyle = css(snowLit); x.beginPath(); x.ellipse(0, -h2, 5, 2.4, 0, 0, Math.PI * 2); x.fill();
          x.restore();
        }
        x.strokeStyle = css(L.shade, 0.9); x.lineWidth = 1;
        x.beginPath(); x.moveTo(60, 452); x.quadraticCurveTo(130, 470, 195, 458); x.quadraticCurveTo(260, 474, 330, 462); x.stroke();
      }
    }, o.forest ? null : 430, null);
    return { far: far, mid: mid, fore: fore, snowLit: snowLit, snowSh: snowSh, rim: rimC, warm: warm, treeD: treeD };
  }

  SC.winter = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.winter.mood(p)), dir = dirOf(p.dir, -1);
    var hor = 312, sunX = 860, sunY = 262, blizzard = bool(p.blizzard), forest = bool(p.forest);
    var pl = winterPlanes(g, env, L, { hor: hor, sunX: sunX, sunY: sunY, forest: forest, trackY0: 500, blizzard: blizzard });
    var pan = (t - 0.5) * 30 * dir;
    blit(g, pl.far, lay(env, pan, 0.1), 0);
    blit(g, pl.mid, lay(env, pan, 0.4), 0);
    var tq = env.tq, time = env.time, wx = blizzard ? -520 : -60, wy = blizzard ? 170 : 55, i, k;
    var n = nOf(p.n, 8, 0, 24), ski = bool(p.ski), rifles = p.rifles === undefined ? true : bool(p.rifles);
    var wc = winterCtx(env), nT = countOf(p.tanks, 2, 4), nF = countOf(p.fires, 2, 4), nation = str(p.nation) || wc.nation;
    var night = L.night, keyC = night ? L.moon : L.key, rimC = pl.rim;
    var LL = libLight(env, L, 'w', { x: sunX > W / 2 ? 0.85 : -0.85, y: -0.3, key: keyC, rim: rimC, back: L.rim, bk: 0.4,
      k: night ? 0.22 : 0.3, amb: L.amb, dark: L.shade });
    var LF = libLight(env, L, 'wf', { x: 0, y: 1, key: '#ffb060', rim: '#ffcf8a', back: L.rim, bk: 0.35, k: 0.55, amb: L.amb, dark: L.shade });
    /* the track as a curve: u → point; figures scale with their depth */
    function tp(u) {
      var a = [X0, 500], b = [300, 470], c = [760, hor + 64], d = [W + MX, hor + 36], v = 1 - u;
      return [v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0], v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1]];
    }
    function depthK(y) { return clamp((y - hor) / (500 - hor), 0.05, 1.2); }
    g.save();
    g.translate(lay(env, pan, 0.4), 0);
    /* everything on the snowfield goes into one list, drawn far to near */
    var items = [];
    for (i = 0; i < nF; i++) {
      var fu = 0.24 + i * 0.22, fp = tp(fu), fk = depthK(fp[1] + 40 * depthK(fp[1]));
      items.push({ y: fp[1] + 44 * fk, kind: 'fire', x: fp[0] + (i % 2 ? 160 : -60) * fk, k: fk, i: i });
    }
    for (i = 0; i < nT; i++) {
      var tu = clamp(0.4 + i * 0.17 + (dir < 0 ? -1 : 1) * tq * 0.006, 0.05, 0.98), tpp = tp(tu), tk = depthK(tpp[1]);
      items.push({ y: tpp[1], kind: 'tank', x: tpp[0], k: tk, i: i });
    }
    for (i = 0; i < n; i++) {
      var u0 = fract(0.1 + i * (0.8 / Math.max(1, n)) + hash(i * 3.3) * 0.02 + dir * tq * (ski ? 0.012 : 0.005));
      if (nT) { u0 = 0.1 + u0 * 0.26 + (i % 3 === 2 ? 0.55 : 0); }
      var pp = tp(u0), kk = depthK(pp[1]);
      items.push({ y: pp[1] + (hash(i * 5.3) - 0.5) * 10 * kk, kind: 'man', x: pp[0] + (hash(i * 7.1) - 0.5) * 30 * kk, k: kk, i: i });
    }
    items.sort(function (a, b) { return a.y - b.y; });
    var spray = puffSprite(g, env, 'w.spray', mix(pl.snowLit, '#ffffff', 0.4), '#ffffff', sunX < W / 2);
    for (k = 0; k < items.length; k++) {
      var m = items[k];
      if (m.kind === 'fire') {
        /* a campfire: a warm pool on the snow, men warming their hands */
        var fk2 = m.k, fxp = m.x, fyp = m.y;
        /* a warm stain on the snow (tint, not brightening), a thread of smoke */
        g.save(); g.translate(fxp, fyp); g.scale(1, 0.3);
        glow(g, 0, 0, 200 * fk2, '#e0782a', 0.4);
        g.restore();
        g.strokeStyle = css(mix(L.shade, L.hor, 0.5), 0.28); g.lineWidth = 5 * fk2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(fxp, fyp - 40 * fk2);
        g.bezierCurveTo(fxp + 10 * fk2, fyp - 110 * fk2, fxp - 16 * fk2 + Math.sin(tq * 1.3) * 6 * fk2, fyp - 180 * fk2, fxp + 30 * fk2, fyp - 260 * fk2);
        g.stroke();
        fig(g, fxp + 58 * fk2, fyp - 4 * fk2, 184 * fk2, { nation: nation, dress: 'coat', pose: 'hold', props: [], face: -1, light: LF, t: tq, seed: 130 + m.i, gun: 'none' });
        fig(g, fxp - 62 * fk2, fyp - 2 * fk2, 178 * fk2, { nation: nation, dress: 'coat', pose: 'hold', props: [], face: 1, light: LF, t: tq, seed: 120 + m.i, gun: 'none' });
        g.fillStyle = css(L.shade, 0.9);
        g.beginPath(); g.ellipse(fxp, fyp + 3 * fk2, 30 * fk2, 7 * fk2, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = css('#2a1a12'); g.lineWidth = 5 * fk2;
        g.beginPath(); g.moveTo(fxp - 26 * fk2, fyp + 2 * fk2); g.lineTo(fxp + 20 * fk2, fyp - 6 * fk2); g.moveTo(fxp + 24 * fk2, fyp + 3 * fk2); g.lineTo(fxp - 18 * fk2, fyp - 7 * fk2); g.stroke();
        fxFire(g, fxp, fyp, 50 * fk2, 84 * fk2, { t: tq, i: 1, seed: 5 + m.i, glow: false });
        fx('embers', [g, fxp, fyp - 30 * fk2, 50 * fk2, 160 * fk2, { t: time, n: 12, seed: 9 + m.i }]);
      } else if (m.kind === 'tank') {
        trail(g, spray, m.x - dir * 150 * m.k, m.y - 10 * m.k, m.k * 1.2, dir, tq + m.i * 0.3, 8, 160, 20, 0.6, 50 + m.i);
        veh(g, m.x, m.y, 330 * m.k, { kind: wc.tank, face: dir, light: LL, t: tq, move: true, snow: true, col: wc.tank === 't34' ? '#b4bab2' : undefined });
      } else {
        var h = 190 * m.k * (0.94 + hash(m.i) * 0.12);
        if (h < 4) { continue; }
        var o = { nation: nation, dress: ski ? 'winter' : (hash(m.i * 2.2) < 0.25 ? 'winter' : 'coat'), pose: 'walk', face: dir, light: LL, t: tq,
          phase: hash(m.i * 1.3), seed: 60 + m.i, carry: 'slung' };
        if (!rifles) { o.gun = 'none'; }
        if (ski) {
          /* skis and poles under a gliding skier */
          g.strokeStyle = css(L.shade); g.lineWidth = Math.max(1, 3 * m.k); g.lineCap = 'round';
          var sw2 = Math.sin((tq * 0.9 + hash(m.i * 1.3)) * Math.PI * 2) * 22 * m.k;
          g.beginPath();
          g.moveTo(m.x - 60 * m.k + sw2, m.y); g.lineTo(m.x + 70 * m.k + sw2, m.y - 2 * m.k);
          g.moveTo(m.x - 64 * m.k - sw2, m.y + 3 * m.k); g.lineTo(m.x + 66 * m.k - sw2, m.y + 1 * m.k);
          g.stroke();
          g.lineWidth = Math.max(0.8, 1.6 * m.k);
          g.beginPath();
          g.moveTo(m.x + dir * 18 * m.k, m.y - h * 0.55); g.lineTo(m.x - dir * 30 * m.k + sw2, m.y);
          g.moveTo(m.x - dir * 6 * m.k, m.y - h * 0.5); g.lineTo(m.x - dir * 50 * m.k - sw2, m.y + 2 * m.k);
          g.stroke();
        }
        fig(g, m.x, m.y, h, o);
      }
    }
    g.restore();
    blit(g, pl.fore, lay(env, pan, 1.2), 0);
    /* an officer on the bank, urging the column on */
    if (n || nT) {
      g.save(); g.translate(lay(env, pan, 1.2), 0);
      speaker(g, env, 'winter', dir < 0 ? 990 : 250, dir < 0 ? 528 : 484, 236, { nation: nation, dress: 'officer', pose: env.speaking ? 'speak' : 'point', idle: 'point',
        talk: !!env.speaking, face: dir, light: LL, t: tq, seed: 7 });
      g.restore();
    }
    drift(g, env, { n: blizzard ? 700 : 260, wx: wx, wy: wy, seed: 5, size: blizzard ? 2.6 : 2.2, sway: blizzard ? 2 : 6,
      col: css(mix(pl.snowLit, '#ffffff', 0.4), 0.85) });
    if (blizzard) {
      g.fillStyle = css(mix(L.haze, pl.snowLit, 0.5), 0.34);
      g.fillRect(X0, Y0, FW, FH);
      streakFx(g, env, { n: 420, vx: -900, vy: 300, dx: -1, dy: 0.32, len: 22, seed: 9, w: 1.1,
        col: css('#ffffff', 0.42) });
    }
  };
  SC.winter.mood = function (p) { return 'snow'; };

  /* ------------------------------------------------------------------ *
   *  painterly primitives v2                                            *
   * ------------------------------------------------------------------ */
  /* A blurred fill (shadow trick: works everywhere, cache-time only). */
  function softFill(x, path, col, blur) {
    var tr = x.getTransform ? x.getTransform() : { a: 1 }, s = tr.a || 1;
    x.save();
    x.shadowColor = col;
    x.shadowBlur = blur * s;
    x.shadowOffsetX = 20000 * s;
    x.translate(-20000, 0);
    x.fillStyle = '#000';
    x.beginPath();
    path(x);
    x.fill();
    x.restore();
  }
  /* A heavy cloud ceiling with a scalloped underside, lit from below by a
     low sun; lobes glow warmer toward sunX.                             */
  function cloudDeck(x, L, o) {
    var r = rng(o.seed), xx = X0 - 60, lobes = [], w, d, i;
    while (xx < X0 + FW + 60) {
      w = o.lobeMin + r() * (o.lobeMax - o.lobeMin);
      d = o.y + (fbm(xx * 0.003 + o.seed, 3) - 0.5) * o.wave;
      lobes.push({ x: xx, w: w, y: d, h: w * (0.18 + r() * 0.16) });
      xx += w * (0.62 + r() * 0.3);
    }
    function under(xp) {
      var j, e, q, b = -1e9;
      for (j = 0; j < lobes.length; j++) {
        e = lobes[j]; q = (xp - e.x) / e.w;
        if (q > -0.5 && q < 0.5) { b = Math.max(b, e.y + e.h * Math.sqrt(Math.max(0, 1 - 4 * q * q))); }
      }
      return b < -1e8 ? o.y : b;
    }
    function deckPath(c) {
      c.moveTo(X0 - 80, Y0 - 80);
      c.lineTo(X0 + FW + 80, Y0 - 80);
      for (var xp = X0 + FW + 80; xp >= X0 - 80; xp -= 4) { c.lineTo(xp, under(xp)); }
      c.closePath();
    }
    /* glow of the lit underside, softened */
    softFill(x, function (c) {
      for (var j = 0; j < lobes.length; j++) {
        var e = lobes[j];
        c.moveTo(e.x + e.w * 0.5, e.y + e.h * 0.4);
        c.ellipse(e.x, e.y + e.h * 0.4, e.w * 0.5, e.h * 0.9, 0, 0, Math.PI * 2);
      }
    }, css(o.glow, o.glowA || 0.5), o.soft || 18);
    var gr = x.createLinearGradient(0, Y0, 0, o.y + o.wave);
    gr.addColorStop(0, css(o.top));
    gr.addColorStop(1, css(o.bottom));
    x.fillStyle = gr;
    x.beginPath(); deckPath(x); x.fill();
    /* lobes: lit bellies near the sun, darker away from it */
    x.save();
    x.beginPath(); deckPath(x); x.clip();
    for (i = 0; i < lobes.length; i++) {
      var e = lobes[i], near = clamp(1 - Math.abs(e.x - o.sunX) / (o.reach || 900), 0, 1);
      var lg = x.createLinearGradient(0, e.y - e.h, 0, e.y + e.h);
      lg.addColorStop(0, css(o.lit, 0));
      lg.addColorStop(1, css(o.lit, 0.15 + 0.75 * near * near));
      x.fillStyle = lg;
      x.beginPath(); x.ellipse(e.x, e.y, e.w * 0.52, e.h, 0, 0, Math.PI * 2); x.fill();
    }
    /* a second, higher row of darker lobes gives the ceiling depth */
    for (i = 0; i < lobes.length; i++) {
      var f = lobes[i], fx = f.x + f.w * 0.45, fy = f.y - f.h * 1.6 - 10;
      var dg = x.createLinearGradient(0, fy - f.h, 0, fy + f.h * 0.9);
      dg.addColorStop(0, css(o.top, 0));
      dg.addColorStop(1, css(mix(o.bottom, o.lit, 0.25), 0.55));
      x.fillStyle = dg;
      x.beginPath(); x.ellipse(fx, fy, f.w * 0.42, f.h * 0.9, 0, 0, Math.PI); x.fill();
    }
    x.restore();
    /* rim along the underside */
    x.lineWidth = o.rimW || 2;
    var rg = x.createLinearGradient(o.sunX - (o.reach || 900), 0, o.sunX + (o.reach || 900), 0);
    rg.addColorStop(0, css(o.rim, 0.05)); rg.addColorStop(0.5, css(o.rim, 0.6)); rg.addColorStop(1, css(o.rim, 0.05));
    x.strokeStyle = rg;
    x.beginPath();
    for (xx = X0 - 80; xx <= X0 + FW + 80; xx += 4) { if (xx === X0 - 80) { x.moveTo(xx, under(xx)); } else { x.lineTo(xx, under(xx)); } }
    x.stroke();
  }
  /* soft wisps of stratus: long, thin, irregular; lit on the underside */
  function wisps(x, L, o) {
    var r = rng(o.seed), i, j, cx, cy, w, h, near, parts;
    for (i = 0; i < o.n; i++) {
      cx = X0 + r() * FW; cy = o.y0 + r() * (o.y1 - o.y0); w = o.w * (0.5 + r());
      h = (o.h || 5) * (0.6 + r() * 0.8);
      near = clamp(1 - Math.abs(cx - o.sunX) / 850, 0, 1);
      parts = [];
      for (j = 0; j < 4; j++) { parts.push([cx + (r() - 0.5) * w * 0.7, cy + (r() - 0.5) * h * 1.4, w * (0.25 + r() * 0.3), h * (0.5 + r() * 0.6)]); }
      (function (ps, hh, nr) {
        softFill(x, function (c) {
          for (var q = 0; q < ps.length; q++) { c.moveTo(ps[q][0] + ps[q][2], ps[q][1]); c.ellipse(ps[q][0], ps[q][1], ps[q][2], ps[q][3], 0, 0, Math.PI * 2); }
        }, css(o.body, o.a), hh * 1.2);
        softFill(x, function (c) {
          for (var q = 0; q < ps.length; q++) { c.moveTo(ps[q][0] + ps[q][2] * 0.8, ps[q][1] + ps[q][3] * 0.45); c.ellipse(ps[q][0], ps[q][1] + ps[q][3] * 0.45, ps[q][2] * 0.8, ps[q][3] * 0.45, 0, 0, Math.PI * 2); }
        }, css(o.lit, o.a * (0.35 + nr * 0.65)), hh * 0.6);
      })(parts, h, near);
    }
  }
  /* A receding soft trough (a track in snow or sand) with perspective width. */
  function trackRibbon(x, pts4, wNear, wFar, col, a, blur) {
    var n = 40, i, tt, px, py, dx, dy, l, w, left = [], right = [];
    function bz(q, k) { var u = 1 - k; return u * u * u * pts4[q] + 3 * u * u * k * pts4[q + 2] + 3 * u * k * k * pts4[q + 4] + k * k * k * pts4[q + 6]; }
    for (i = 0; i <= n; i++) {
      tt = i / n;
      px = bz(0, tt); py = bz(1, tt);
      dx = bz(0, Math.min(1, tt + 0.01)) - bz(0, Math.max(0, tt - 0.01));
      dy = bz(1, Math.min(1, tt + 0.01)) - bz(1, Math.max(0, tt - 0.01));
      l = Math.sqrt(dx * dx + dy * dy) || 1;
      w = lerp(wNear, wFar, Math.pow(tt, 0.7)) * 0.5;
      left.push(px - dy / l * w, py + dx / l * w);
      right.push(px + dy / l * w, py - dx / l * w);
    }
    softFill(x, function (c) {
      c.moveTo(left[0], left[1]);
      for (i = 2; i < left.length; i += 2) { c.lineTo(left[i], left[i + 1]); }
      for (i = right.length - 2; i >= 0; i -= 2) { c.lineTo(right[i], right[i + 1]); }
      c.closePath();
    }, css(col, a), blur);
  }
  /* A stylised fir: drooping tiers, snow on the upper surfaces, lit flank. */
  function firTree(x, cx, by, h, o) {
    var r = rng(o.seed), tiers = 8 + Math.floor(r() * 4), w = h * (o.wf || 0.3) * (0.85 + r() * 0.3), i, k, s = o.sunLeft ? -1 : 1;
    x.fillStyle = css(o.trunk || o.dark);
    x.fillRect(cx - h * 0.018, by - h * 0.2, h * 0.036, h * 0.2 + 1);
    for (i = 0; i < tiers; i++) {
      k = i / tiers;
      var ty = by - h * 0.1 - h * 0.86 * k, tw = w * Math.pow(1 - k, 0.95) * (0.8 + r() * 0.35) + 2, th = h * 0.86 / tiers * 1.9;
      var drop = th * (0.35 + r() * 0.2), side;
      for (side = -1; side <= 1; side += 2) {
        var ext = tw * (0.85 + r() * 0.3), tipX = cx + side * ext, tipY = ty + drop;
        var lit = side === s;
        x.fillStyle = css(lit ? o.lit : o.dark);
        x.beginPath();
        x.moveTo(cx, ty - th);
        x.quadraticCurveTo(cx + side * ext * 0.55, ty - th * 0.35, tipX, tipY);
        x.quadraticCurveTo(cx + side * ext * 0.5, ty + drop * 0.1, cx, ty + th * 0.08);
        x.closePath();
        x.fill();
        if (o.snow) {
          x.fillStyle = css(lit ? o.snow : (o.snowSh || o.snow));
          x.beginPath();
          x.moveTo(cx, ty - th * 0.98);
          x.quadraticCurveTo(cx + side * ext * 0.55, ty - th * 0.33, tipX - side * 1.5, tipY - 1);
          x.quadraticCurveTo(cx + side * ext * 0.5, ty - th * 0.28 - drop * 0.1, cx, ty - th * 0.62);
          x.closePath();
          x.fill();
        }
      }
    }
    x.fillStyle = css(o.dark);
    x.beginPath(); x.moveTo(cx, by - h * 1.02); x.lineTo(cx + h * 0.012, by - h * 0.9); x.lineTo(cx - h * 0.012, by - h * 0.9); x.closePath(); x.fill();
    if (o.rim) {
      x.strokeStyle = css(o.rim, 0.75);
      x.lineWidth = Math.max(0.8, h * 0.006);
      x.beginPath();
      x.moveTo(cx, by - h * 1.0);
      x.quadraticCurveTo(cx + s * w * 0.3, by - h * 0.55, cx + s * w * 0.95, by - h * 0.08);
      x.stroke();
    }
  }
  /* A massed treeline: one silhouette of fir tips, snow-dusted, rimmed. */
  function treeLine(x, L, o) {
    var r = rng(o.seed), xx = X0 - 20, tips = [], th, tw;
    while (xx < X0 + FW + 20) {
      th = o.h * (0.35 + 0.65 * Math.pow(r(), 0.7)) * (0.75 + 0.5 * fbm(xx * 0.004 + o.seed, 2));
      tw = th * (0.16 + r() * 0.1);
      tips.push(xx, th, tw);
      xx += tw * (0.45 + r() * 0.5);
    }
    var i, gr = x.createLinearGradient(0, o.y - o.h, 0, o.y + 10);
    gr.addColorStop(0, css(o.top || o.dark)); gr.addColorStop(1, css(o.dark));
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(X0 - 30, o.y + (o.depth || 40));
    for (i = 0; i < tips.length; i += 3) {
      x.lineTo(tips[i] - tips[i + 2], o.y - tips[i + 1] * 0.22);
      x.lineTo(tips[i] - tips[i + 2] * 0.35, o.y - tips[i + 1] * 0.62);
      x.lineTo(tips[i], o.y - tips[i + 1]);
      x.lineTo(tips[i] + tips[i + 2] * 0.35, o.y - tips[i + 1] * 0.62);
      x.lineTo(tips[i] + tips[i + 2], o.y - tips[i + 1] * 0.22);
    }
    x.lineTo(X0 + FW + 30, o.y + (o.depth || 40));
    x.closePath();
    x.fill();
    if (o.snow) {
      x.fillStyle = css(o.snow, o.snowA || 0.5);
      for (i = 0; i < tips.length; i += 3) {
        if (r() < 0.6) {
          var k2 = 0.35 + r() * 0.4;
          x.beginPath();
          x.moveTo(tips[i], o.y - tips[i + 1] * (k2 + 0.18));
          x.lineTo(tips[i] + (o.sunLeft ? -1 : 1) * tips[i + 2] * 0.55, o.y - tips[i + 1] * k2);
          x.lineTo(tips[i], o.y - tips[i + 1] * (k2 + 0.06));
          x.closePath(); x.fill();
        }
      }
    }
    if (o.rim) {
      x.strokeStyle = css(o.rim, o.rimA || 0.7);
      x.lineWidth = 1;
      x.beginPath();
      var s2 = o.sunLeft ? -1 : 1;
      for (i = 0; i < tips.length; i += 3) {
        if (tips[i + 1] > o.h * 0.6) {
          x.moveTo(tips[i], o.y - tips[i + 1]);
          x.lineTo(tips[i] + s2 * tips[i + 2] * 0.35, o.y - tips[i + 1] * 0.62);
        }
      }
      x.stroke();
    }
  }
  /* soft snow undulations: blurred blue hollows and faint lit crests */
  function snowMounds(x, L, o) {
    var r = rng(o.seed), i, list = [], y, w, h, cx;
    for (i = 0; i < o.n; i++) { list.push(o.y0 + Math.pow(r(), 0.8) * (o.y1 - o.y0)); }
    list.sort(function (a, b) { return a - b; });
    for (i = 0; i < list.length; i++) {
      y = list[i];
      var k = (y - o.y0) / (o.y1 - o.y0);
      w = (160 + r() * 420) * (0.4 + k * 1.5); h = (3 + r() * 7) * (0.4 + k * 1.7);
      cx = X0 + r() * FW;
      (function (cx2, y2, w2, h2, k2) {
        softFill(x, function (c) {
          c.moveTo(cx2 - w2 * 0.5, y2);
          c.quadraticCurveTo(cx2, y2 + h2 * 1.6, cx2 + w2 * 0.5, y2);
          c.quadraticCurveTo(cx2, y2 + h2 * 0.3, cx2 - w2 * 0.5, y2);
        }, css(o.shade, 0.16 + k2 * 0.2), 4 + k2 * 8);
      })(cx, y, w, h, k);
      x.strokeStyle = css(o.rim, 0.12 + k * 0.3);
      x.lineWidth = 0.6 + k * 1.2;
      x.beginPath();
      x.moveTo(cx - w * 0.36, y + h * 0.2);
      x.quadraticCurveTo(cx, y - h * 0.5, cx + w * 0.3, y + h * 0.1);
      x.stroke();
    }
  }
  /* long shadow cast toward the camera by a vertical object */
  function castShadow(x, bx, by, w, len, sunX, col, a) {
    var dx = (bx - sunX) * len / 700;
    softFill(x, function (c) {
      c.moveTo(bx - w * 0.5, by);
      c.lineTo(bx + dx - w * 0.2, by + len);
      c.lineTo(bx + dx + w * 0.2, by + len);
      c.lineTo(bx + w * 0.5, by);
      c.closePath();
    }, css(col, a), Math.max(2, w * 0.25));
  }
  /* A distant village: log houses with snowy roofs and a church with an onion dome. */
  function village(x, cx, by, s, dark, lit, snow, seed, church) {
    var r = rng(seed), i, hx, hw, hh;
    for (i = 0; i < 7; i++) {
      hx = cx + (i - 3) * 26 * s + r() * 8 * s; hw = (14 + r() * 8) * s; hh = (7 + r() * 4) * s;
      x.fillStyle = css(dark);
      x.fillRect(hx - hw / 2, by - hh, hw, hh + 2);
      x.beginPath(); x.moveTo(hx - hw * 0.62, by - hh); x.lineTo(hx, by - hh - hw * 0.45); x.lineTo(hx + hw * 0.62, by - hh); x.closePath(); x.fill();
      x.fillStyle = css(snow);
      x.beginPath(); x.moveTo(hx - hw * 0.62, by - hh); x.lineTo(hx, by - hh - hw * 0.45); x.lineTo(hx + hw * 0.1, by - hh - hw * 0.38); x.lineTo(hx - hw * 0.45, by - hh + 1); x.closePath(); x.fill();
      if (r() < 0.5) { x.fillStyle = css(lit, 0.8); x.fillRect(hx - 2 * s, by - hh * 0.6, 2.4 * s, 2 * s); }
    }
    if (church) {
      var chx = cx + 70 * s;
      x.fillStyle = css(dark);
      x.fillRect(chx - 12 * s, by - 26 * s, 24 * s, 28 * s);
      x.fillRect(chx - 5 * s, by - 44 * s, 10 * s, 20 * s);
      x.beginPath();
      x.moveTo(chx - 7 * s, by - 44 * s);
      x.bezierCurveTo(chx - 9 * s, by - 52 * s, chx - 1 * s, by - 54 * s, chx, by - 60 * s);
      x.bezierCurveTo(chx + 1 * s, by - 54 * s, chx + 9 * s, by - 52 * s, chx + 7 * s, by - 44 * s);
      x.closePath(); x.fill();
      x.fillRect(chx - 0.5 * s, by - 66 * s, 1 * s, 7 * s);
      x.fillRect(chx - 2.5 * s, by - 64 * s, 5 * s, 1 * s);
      x.fillStyle = css(snow);
      x.beginPath();
      x.moveTo(chx - 7 * s, by - 44 * s);
      x.bezierCurveTo(chx - 9 * s, by - 52 * s, chx - 1 * s, by - 54 * s, chx, by - 60 * s);
      x.lineTo(chx - 2 * s, by - 50 * s);
      x.closePath(); x.fill();
    }
  }
  /* dry grass stalks poking through snow or sand, rim-lit */
  function stalks(x, cx, by, s, n, dark, rim, seed, lean) {
    var r = rng(seed), i, a, l, bx;
    x.lineCap = 'round';
    for (i = 0; i < n; i++) {
      bx = cx + (r() - 0.5) * 60 * s;
      a = -Math.PI / 2 + (r() - 0.5) * 0.9 + (lean || 0);
      l = (14 + r() * 30) * s;
      x.strokeStyle = css(dark);
      x.lineWidth = (0.8 + r() * 0.8) * s;
      x.beginPath(); x.moveTo(bx, by);
      x.quadraticCurveTo(bx + Math.cos(a) * l * 0.4, by + Math.sin(a) * l * 0.55, bx + Math.cos(a) * l + (r() - 0.3) * 6 * s, by + Math.sin(a) * l);
      x.stroke();
      if (rim && r() < 0.7) {
        x.strokeStyle = css(rim, 0.8);
        x.lineWidth = 0.6 * s;
        x.stroke();
      }
    }
  }

  /* ------------------------------------------------------------------ *
   *  the shared art library, with graceful local fallbacks              *
   * ------------------------------------------------------------------ */
  function LB(fn) { var l = root.CINEMA_LIB; return (l && typeof l[fn] === 'function') ? l : null; }
  function h2x(v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); }
  function hx(c) { c = C(c); return '#' + h2x(c[0]) + h2x(c[1]) + h2x(c[2]); }
  /* heights snap to ~3 % steps so the library's sprite cache is reused */
  function qh(h) { return h < 26 ? Math.max(2, Math.round(h)) : Math.exp(Math.round(Math.log(h) / 0.03) * 0.03); }
  /* coarse size buckets (~9 %) for subjects that move in depth: the library
     renders the bucket once, the residual is a canvas scale (±4.5 %)      */
  function qb(h) { return h < 14 ? Math.max(2, Math.round(h)) : Math.exp(Math.round(Math.log(h) / 0.09) * 0.09); }

  /* A library light for this shot (cached). lx/ly: direction TOWARD the key. */
  function libLight(env, L, key, o) {
    var ca = cacheOf(env), k = 'LL:' + key, l = LB('light'), pal, v = null;
    if (ca[k] !== undefined) { return ca[k]; }
    if (l) {
      try {
        pal = (env.pal && typeof env.pal === 'object' && env.pal.key) ? env.pal : (l.pal ? l.pal(L.mood) : null);
        v = l.light(pal, {
          x: o.x, y: o.y, key: hx(o.key || L.key), rim: o.rim ? hx(o.rim) : undefined,
          back: hx(o.back || L.rim), bk: o.bk, k: o.k, amb: hx(o.amb || L.amb), dark: hx(o.dark || L.shade),
          haze: o.haze || 0, hazeCol: hx(o.hazeCol || L.haze), rimW: o.rimW
        });
      } catch (e) { v = null; }
    }
    ca[k] = v;
    return v;
  }
  function hazedL(env, base, key, h) {
    h = Math.round(h * 10) / 10;
    var ca = cacheOf(env), k = 'LH:' + key + ':' + h, l = LB('hazed');
    if (ca[k] !== undefined) { return ca[k]; }
    ca[k] = (l && base) ? l.hazed(base, h) : base;
    return ca[k];
  }

  /* -- fallback painter: a two-tone silhouette with a rim toward the light */
  function fbPaint(g, path, body, rim, lx) {
    g.fillStyle = rim;
    path();
    g.fill();
    g.save();
    path();
    g.clip();
    g.translate(-(lx || -0.6) * 1.6, 1);
    g.fillStyle = body;
    path();
    g.fill();
    g.restore();
  }
  function fbFigure(g, x, y, h, o) {
    var face = o.face === -1 ? -1 : 1, u = h / 7.5, ph = ((num(o.t, 0) * 0.95 + num(o.phase, 0)) % 1) * Math.PI * 2;
    var walking = o.pose === 'walk' || o.pose === 'march' || o.pose === 'run';
    var sw = walking ? Math.sin(ph) * 0.45 : 0, kneel = o.pose === 'kneel' || o.pose === 'kneelaim';
    var body = o.fbBody || '#141820', rim = o.fbRim || '#8fb8d8';
    g.save();
    g.translate(x, y);
    g.scale(face, 1);
    fbPaint(g, function () {
      g.beginPath();
      var hipY = kneel ? -2.4 * u : -3.6 * u;
      g.moveTo(-0.35 * u, hipY);
      g.lineTo(-0.35 * u + Math.sin(sw) * 3.6 * u, 0);
      g.lineTo(0.15 * u + Math.sin(sw) * 3.6 * u, 0);
      g.lineTo(0.2 * u, hipY);
      g.moveTo(-0.2 * u, hipY);
      g.lineTo(-0.2 * u - Math.sin(sw) * 3.6 * u, kneel ? -0.1 * u : 0);
      g.lineTo(0.3 * u - Math.sin(sw) * 3.6 * u, kneel ? -0.1 * u : 0);
      g.lineTo(0.35 * u, hipY);
      g.moveTo(-0.75 * u, hipY + 0.2 * u);
      g.lineTo(-0.9 * u, hipY - 2.6 * u);
      g.quadraticCurveTo(0, hipY - 3.2 * u, 0.9 * u, hipY - 2.6 * u);
      g.lineTo(0.7 * u, hipY + 0.2 * u);
      g.closePath();
      g.moveTo(0.42 * u, hipY - 3.25 * u);
      g.arc(0, hipY - 3.35 * u, 0.45 * u, 0, Math.PI * 2);
      g.moveTo(0.62 * u, hipY - 3.45 * u);
      g.ellipse(0, hipY - 3.55 * u, 0.62 * u, 0.36 * u, 0, Math.PI, 0);
    }, body, rim, -0.6 * face);
    if (o.gun !== 'none' && o.nation !== 'civ') {
      g.strokeStyle = body; g.lineWidth = Math.max(1, 0.18 * u);
      g.beginPath(); g.moveTo(-0.6 * u, -3.4 * u); g.lineTo(0.9 * u, -6.9 * u); g.stroke();
    }
    g.restore();
  }
  var CYCLE = { cheer: [2 * Math.PI / 8.4, 5.3], wave: [2 * Math.PI / 9, 5.7], dig: [2 * Math.PI / 5, 3.2] };
  function fig(g, x, y, h, o) {
    var l = LB('figure'), hb, k;
    if (l) {
      try {
        /* six costume variants are plenty; they keep the sprite cache warm */
        if (typeof o.seed === 'number' && !o.keepSeed) { o.seed = pmod(Math.floor(o.seed), 6); }
        /* cheering, waving and digging cycle four drawings (animation on
           fours, as background crowds were drawn): the sprites stay cached */
        var cyc = CYCLE[o.pose];
        if (cyc && !o.talk) {
          o.t = pmod(Math.floor(num(o.t, 0) * cyc[1] + num(o.phase, 0) * 4), 4) * cyc[0] / 4;
          o.phase = 0;
        }
        hb = qb(h); k = h / hb;
        if (Math.abs(k - 1) < 0.004) { l.figure(g, x, y, hb, o); }
        else { g.save(); g.translate(x, y); g.scale(k, k); l.figure(g, 0, 0, hb, o); g.restore(); }
        return;
      } catch (e) { /* fall through */ }
    }
    fbFigure(g, x, y, h, o);
  }
  function fbVehicle(g, x, y, len, o) {
    var face = o.face === -1 ? -1 : 1, u = len / 10, body = o.fbBody || '#1a1f22', rim = o.fbRim || '#cfd8dc', i;
    var truck = o.kind === 'truck' || o.kind === 'jeep' || o.kind === 'staffcar';
    g.save(); g.translate(x, y); g.scale(face, 1);
    fbPaint(g, function () {
      g.beginPath();
      if (truck) {
        g.rect(-5 * u, -3.4 * u, 6.4 * u, 2.6 * u);
        g.moveTo(1.6 * u, -0.8 * u); g.lineTo(1.6 * u, -2.8 * u); g.lineTo(3.4 * u, -2.8 * u); g.lineTo(4.6 * u, -1.6 * u); g.lineTo(5 * u, -0.8 * u); g.closePath();
      } else {
        g.moveTo(-5 * u, -0.9 * u); g.lineTo(-5 * u, -2.3 * u); g.lineTo(4.2 * u, -2.3 * u); g.lineTo(5 * u, -1.2 * u); g.lineTo(4.4 * u, -0.5 * u); g.closePath();
        g.moveTo(-2.4 * u, -2.3 * u); g.lineTo(-2 * u, -3.5 * u); g.lineTo(1.6 * u, -3.5 * u); g.lineTo(2.2 * u, -2.3 * u); g.closePath();
        g.rect(1.8 * u, -3.1 * u, 5.2 * u, 0.28 * u);
      }
    }, body, rim, -0.6 * face);
    g.fillStyle = body;
    for (i = 0; i < (truck ? 2 : 6); i++) {
      g.beginPath();
      g.arc(truck ? (i ? 3.3 * u : -3.2 * u) : -4 * u + i * 1.6 * u, -0.55 * u, truck ? 0.8 * u : 0.6 * u, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  function veh(g, x, y, len, o) {
    var l = LB('vehicle'), lb, k;
    if (l) {
      try {
        lb = qb(len); k = len / lb;
        if (Math.abs(k - 1) < 0.004) { l.vehicle(g, x, y, lb, o); }
        else { g.save(); g.translate(x, y); g.scale(k, k); l.vehicle(g, 0, 0, lb, o); g.restore(); }
        return;
      } catch (e) { /* fall through */ }
    }
    fbVehicle(g, x, y, len, o);
  }
  var FB_FLAGS = {
    us: ['#b22234', '#ffffff', '#3c3b6e'], uk: ['#012169', '#ffffff', '#c8102e'], su: ['#cc0000', '#cc0000', '#ffd700'],
    fr: ['#0055a4', '#ffffff', '#ef4135'], fr_free: ['#0055a4', '#ffffff', '#ef4135'], pl: ['#ffffff', '#dc143c', '#dc143c'],
    tr: ['#e30a17', '#e30a17', '#ffffff'], cz: ['#ffffff', '#d7141a', '#11457e'], nl: ['#ae1c28', '#ffffff', '#21468b'],
    yu: ['#0c4076', '#ffffff', '#c6363c'], gr: ['#0d5eaf', '#ffffff', '#0d5eaf'], red: ['#b01010', '#b01010', '#b01010'],
    white: ['#eeeeee', '#eeeeee', '#eeeeee'], dark: ['#1a1a1c', '#222226', '#1a1a1c'], gen: ['#8a2a22', '#d9c9a0', '#8a2a22']
  };
  function fbFlag(g, x, y, w, code, o) {
    var c = FB_FLAGS[code] || FB_FLAGS.gen, h = w * 0.62, face = o.face === -1 ? -1 : 1, t = num(o.t, 0), i, k;
    g.save(); g.translate(x, y); g.scale(face, 1);
    if (o.pole) { g.fillStyle = '#2a2622'; g.fillRect(-1.5, 0, 3, o.pole); }
    for (i = 0; i < 12; i++) {
      k = i / 12;
      var wy = Math.sin(t * 5 - k * 6) * w * 0.05 * k, sh = 0.8 + 0.2 * Math.sin(t * 5 - k * 6 + 1);
      var band;
      for (band = 0; band < 3; band++) {
        g.fillStyle = css(sc(c[band], sh));
        g.fillRect(w * k, wy + h * band / 3, w / 12 + 0.6, h / 3 + 0.6);
      }
    }
    g.restore();
  }
  function flag(g, x, y, w, code, o) {
    var l = LB('flag');
    if (l) { try { l.flag(g, x, y, w, code || 'gen', o); return; } catch (e) { /* fall through */ } }
    fbFlag(g, x, y, w, code, o || {});
  }
  function fx(fn, args, fb) {
    var l = LB(fn);
    if (l) { try { l[fn].apply(l, args); return; } catch (e) { /* fall through */ } }
    if (fb) { fb(); }
  }
  function fxGlow(g, x, y, r, col, a) {
    fx('glow', [g, x, y, r, hx(col), a], function () {
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, r, col, a); g.restore();
    });
  }
  function fxFire(g, x, y, w, h, o) {
    fx('fire', [g, x, y, w, h, o], function () {
      var t = Math.floor(num(o.t, 0) * 12), i, k;
      fxGlow(g, x, y - h * 0.4, Math.max(w, h) * 1.8, '#ff8a3d', 0.35 * num(o.i, 1));
      for (i = 0; i < 5; i++) {
        k = hash(t * 7 + i * 13 + num(o.seed, 0));
        g.fillStyle = i < 2 ? '#ff7a2a' : (i < 4 ? '#ffb347' : '#fff0c0');
        g.beginPath();
        g.moveTo(x - w * (0.5 - i * 0.08), y);
        g.quadraticCurveTo(x + (k - 0.5) * w * 0.4, y - h * (1 - i * 0.15) * (0.7 + k * 0.4), x + w * (0.5 - i * 0.08), y);
        g.fill();
      }
    });
  }
  function fxSmoke(g, x, y, w, h, o) {
    fx('smoke', [g, x, y, w, h, o], function () {
      var t = num(o.t, 0), i, k, n = o.n || 9;
      for (i = 0; i < n; i++) {
        k = fract(i / n + t * 0.05);
        g.fillStyle = css(o.col || '#2a2a2e', num(o.a, 0.6) * (1 - k));
        g.beginPath(); g.arc(x + (o.wind || 0) * h * k * k + Math.sin(i * 2.1) * w * 0.2, y - h * k, w * (0.3 + k * 0.7), 0, Math.PI * 2); g.fill();
      }
    });
  }

  /* Parallax: my own slow lateral drift (pan) scaled per plane, plus the
     engine camera's pan (env.cam.x) so far planes lag and near ones lead. */
  function lay(env, pan, f) {
    var cx = (env && env.cam && typeof env.cam.x === 'number') ? env.cam.x : 0;
    return pan * f + cx * (1 - f);
  }
  /* A named commander for the speaking figure, only where his presence in
     such a scene is historically plausible; sticky for the whole shot.  */
  var FIELD_LEADERS = {
    desert: ['montgomery', 'churchill'], march: ['degaulle', 'eisenhower', 'zhukov'],
    bridge: ['churchill', 'eisenhower', 'montgomery'], mountain: ['anders', 'tito'], winter: ['mannerheim', 'zhukov']
  };
  function fieldLeader(env, scene) {
    var ca = cacheOf(env), k = 'lead:' + scene, l = LB('leaderFor'), list = FIELD_LEADERS[scene], i, who;
    if (ca[k] !== undefined) { return ca[k]; }
    ca[k] = null;
    if (l && list && env.speakers && env.speakers.length) {
      for (i = 0; i < env.speakers.length; i++) {
        try { who = l.leaderFor(String(env.speakers[i])); } catch (e) { who = null; }
        if (who && list.indexOf(who) >= 0) { ca[k] = who; break; }
      }
    }
    return ca[k];
  }
  /* the speaking figure: a named commander when one fits, else the given figure */
  function speaker(g, env, scene, x, y, h, o) {
    var who = fieldLeader(env, scene), l = LB('leader'), q = {}, key, spk = null;
    for (key in o) { if (o.hasOwnProperty(key)) { q[key] = o[key]; } }
    if (env.reading) {
      /* an order read aloud to the men: papers held up, a slow sway */
      q.pose = 'hold'; q.props = ['papers']; q.talk = true;
      g.save();
      g.translate(x, y);
      g.rotate(Math.sin(Math.floor(num(env.tq, 0) * 6) * 1.3) * 0.018);
      fig(g, 0, 0, h, q);
      g.restore();
      return;
    }
    if (who && l) {
      try { spk = LB('leaderFor').leaderFor(String(env.speaker || '')); } catch (e) { spk = null; }
      q.talk = !!env.speaking && spk === who;
      q.pose = q.talk ? 'speak' : (o.idle || 'stand');
      try { l.leader(g, x, y, qb(h), who, q); return; } catch (e2) { /* fall through */ }
    }
    fig(g, x, y, h, q);
  }

  /* ------------------------------------------------------------------ *
   *  a road or street running diagonally into depth (ground camera)     *
   *  P(s) = P0 + s·d on the ground; the far kerb/wall is offset along n. *
   * ------------------------------------------------------------------ */
  function road(cm, x0, z0, theta) {
    var d = [Math.sin(theta), Math.cos(theta)], n = [-Math.cos(theta), Math.sin(theta)];
    return {
      cm: cm, d: d, n: n, x0: x0, z0: z0,
      X: function (s, off) { return this.x0 + s * this.d[0] + (off || 0) * this.n[0]; },
      Z: function (s, off) { return this.z0 + s * this.d[1] + (off || 0) * this.n[1]; },
      sx: function (s, off) { return this.cm.x(this.X(s, off), this.Z(s, off)); },
      sy: function (s, off, v) { return this.cm.hor + this.cm.f * (this.cm.hc - (v || 0)) / this.Z(s, off); },
      k: function (s, off) { return this.cm.f / this.Z(s, off); }
    };
  }
  function quadP(x, rd, s0, s1, off, v0, v1) {
    x.moveTo(rd.sx(s0, off), rd.sy(s0, off, v0));
    x.lineTo(rd.sx(s1, off), rd.sy(s1, off, v0));
    x.lineTo(rd.sx(s1, off), rd.sy(s1, off, v1));
    x.lineTo(rd.sx(s0, off), rd.sy(s0, off, v1));
    x.closePath();
  }
  /* The facade wall along the far side of a street.
     o: s0, s1, off, seed, wall (lit), wallSh, trim, win, winLit (0…1 lit share),
        winCol, glass, ruin, rim, roof                                        */
  function facades(x, rd, o) {
    var r = rng(o.seed), s = o.s0, bw, bh, floors, i, j, cols, fw, winW = 1.25, winH = 2.0, list = [], sg = o.off < 0 ? -1 : 1;
    while (s < o.s1) {
      bw = 9 + r() * 10; floors = o.floors ? o.floors[0] + Math.floor(r() * (o.floors[1] - o.floors[0] + 1)) : 4 + Math.floor(r() * 3); bh = floors * 3.4 + 1.2;
      list.push({ s0: s, s1: s + bw, h: bh, floors: floors, tone: r(), ruin: o.ruin ? r() : 0, seed: Math.floor(r() * 1000) });
      s += bw;
    }
    if (list.length && o.sideWall !== false) {
      /* the end wall of the first building, receding from the street */
      var b0 = list[0];
      x.fillStyle = css(mix(o.wallSh, o.wall, 0.15));
      x.beginPath();
      x.moveTo(rd.sx(b0.s0, o.off), rd.sy(b0.s0, o.off, 0));
      x.lineTo(rd.sx(b0.s0, o.off), rd.sy(b0.s0, o.off, b0.h));
      x.lineTo(rd.sx(b0.s0, o.off + 14), rd.sy(b0.s0, o.off + 14, b0.h));
      x.lineTo(rd.sx(b0.s0, o.off + 14), rd.sy(b0.s0, o.off + 14, 0));
      x.closePath();
      x.fill();
      x.strokeStyle = css(o.rim, 0.5); x.lineWidth = 1;
      x.beginPath(); x.moveTo(rd.sx(b0.s0, o.off), rd.sy(b0.s0, o.off, b0.h)); x.lineTo(rd.sx(b0.s0, o.off + 14), rd.sy(b0.s0, o.off + 14, b0.h)); x.stroke();
      /* its windows, in the same perspective */
      var fl2, wo;
      x.fillStyle = css(mix(o.glass, o.wallSh, 0.3));
      for (fl2 = 1; fl2 < b0.floors; fl2++) {
        var wv = 1.2 + fl2 * 3.4 + 0.7;
        for (wo = o.off + 1.6; wo < o.off + 13; wo += 2.8) {
          x.beginPath();
          x.moveTo(rd.sx(b0.s0, wo), rd.sy(b0.s0, wo, wv)); x.lineTo(rd.sx(b0.s0, wo + 1.2), rd.sy(b0.s0, wo + 1.2, wv));
          x.lineTo(rd.sx(b0.s0, wo + 1.2), rd.sy(b0.s0, wo + 1.2, wv + 2)); x.lineTo(rd.sx(b0.s0, wo), rd.sy(b0.s0, wo, wv + 2));
          x.closePath(); x.fill();
        }
      }
    }
    for (i = list.length - 1; i >= 0; i--) {
      var b = list[i], wallC = mix(o.wall, o.wallSh, b.tone * 0.35), top = b.h, rs = rng(b.seed);
      /* body with a ruined, jagged top when ruined: lit above, street shadow below */
      var ya = rd.sy(b.s0, o.off, top), yb = rd.sy(b.s0, o.off, 0);
      var wg = x.createLinearGradient(0, ya, 0, yb);
      wg.addColorStop(0, css(mix(wallC, o.rim, 0.18)));
      wg.addColorStop(0.55, css(wallC));
      wg.addColorStop(1, css(mix(wallC, o.wallSh, 0.75)));
      x.fillStyle = wg;
      x.beginPath();
      x.moveTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, 0));
      var jag = null, steps = 9;
      if (b.ruin > 0.35) {
        var k2;
        jag = [];
        for (k2 = 0; k2 <= steps; k2++) { jag.push(top * (0.45 + 0.55 * rs())); }
        for (k2 = 0; k2 <= steps; k2++) {
          var ss = lerp(b.s0, b.s1, k2 / steps);
          x.lineTo(rd.sx(ss, o.off), rd.sy(ss, o.off, jag[k2]));
        }
      } else {
        x.lineTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, top));
        x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, top));
      }
      x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, 0));
      x.closePath();
      x.fill();
      /* mansard roof and chimneys on intact buildings */
      if (b.ruin <= 0.35 && o.roof) {
        x.fillStyle = css(o.roof);
        x.beginPath();
        x.moveTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, top));
        x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, top));
        x.lineTo(rd.sx(b.s1 - 0.3, o.off + 2.2 * sg), rd.sy(b.s1 - 0.3, o.off + 2.2 * sg, top + 3));
        x.lineTo(rd.sx(b.s0 + 0.3, o.off + 2.2 * sg), rd.sy(b.s0 + 0.3, o.off + 2.2 * sg, top + 3));
        x.closePath();
        x.fill();
        for (j = 0; j < 2; j++) {
          var cs = lerp(b.s0, b.s1, 0.25 + j * 0.5);
          x.fillRect(rd.sx(cs, o.off + 3 * sg), rd.sy(cs, o.off + 3 * sg, top + 4.6), 0.9 * rd.k(cs, o.off + 3 * sg), 1.8 * rd.k(cs, o.off + 3 * sg));
        }
        /* dormers */
        x.fillStyle = css(o.glass);
        cols = Math.max(1, Math.floor((b.s1 - b.s0) / 3.2));
        for (j = 0; j < cols; j++) {
          var ds = lerp(b.s0, b.s1, (j + 0.5) / cols);
          x.beginPath(); quadP(x, rd, ds - 0.45, ds + 0.45, o.off + 1.1 * sg, top + 0.6, top + 1.8); x.fill();
        }
      }
      /* cornice and string courses: a lit top edge */
      x.strokeStyle = css(o.trim);
      x.lineWidth = 1;
      x.beginPath();
      for (j = 1; j <= b.floors; j++) {
        var vy = 1.2 + j * 3.4 - (j === b.floors ? 0.2 : 0);
        if (b.ruin > 0.35 && vy > top * 0.5) { break; }
        x.moveTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, vy));
        x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, vy));
      }
      x.stroke();
      /* the raking shadow of the buildings opposite: lower floors in shade */
      if (o.shadowV) {
        x.save();
        x.beginPath();
        x.moveTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, -1));
        x.lineTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, o.shadowV + (b.s0 - o.s0) * o.shadowK));
        x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, o.shadowV + (b.s1 - o.s0) * o.shadowK));
        x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, -1));
        x.closePath();
        x.fillStyle = css(o.wallSh, 0.62);
        x.fill();
        x.restore();
      }
      /* windows */
      cols = Math.max(1, Math.floor((b.s1 - b.s0) / 3));
      fw = (b.s1 - b.s0) / cols;
      for (j = 0; j < b.floors; j++) {
        var v0 = 1.2 + j * 3.4 + 0.7;
        for (var c = 0; c < cols; c++) {
          var s0 = b.s0 + fw * c + (fw - winW) / 2;
          if (jag) {
            /* no windows above the broken wall: take the lower of the two jag points around it */
            var ja = Math.floor((s0 - b.s0) / (b.s1 - b.s0) * steps), jb = Math.min(steps, ja + 1);
            if (v0 + winH + (o.arched ? winW * 0.5 : 0) > Math.min(jag[clamp(ja, 0, steps)], jag[jb]) - 0.4) { continue; }
          }
          var hole = b.ruin > 0.35 && (v0 > top * 0.3 || rs() < 0.3);
          var litW = !hole && rs() < (o.winLit || 0);
          if (j === 0) {
            x.fillStyle = css(o.door || o.glass);
            x.beginPath(); quadP(x, rd, s0 - 0.2, s0 + winW + 0.2, o.off, 0, 2.6); x.fill();
            continue;
          }
          x.fillStyle = css(hole ? o.hole : (litW ? o.winCol : o.glass));
          x.beginPath(); quadP(x, rd, s0, s0 + winW, o.off, v0, v0 + winH); x.fill();
          if (o.arched) {
            /* a round arch over the opening, and the brick voussoirs */
            var acx = rd.sx(s0 + winW / 2, o.off), acy = rd.sy(s0 + winW / 2, o.off, v0 + winH), ark = rd.k(s0 + winW / 2, o.off);
            x.beginPath(); x.ellipse(acx, acy + 0.5, winW * 0.5 * ark * 0.93, winW * 0.42 * ark, 0, Math.PI, 0); x.fill();
            x.strokeStyle = css(o.trim, 0.7); x.lineWidth = Math.max(1, ark * 0.14);
            x.beginPath(); x.ellipse(acx, acy + 0.5, winW * 0.5 * ark * 0.93 + ark * 0.1, winW * 0.42 * ark + ark * 0.1, 0, Math.PI, 0); x.stroke();
          }
          if (!hole) {
            /* reveal: the jamb catching light, the head in shadow, a sill */
            x.fillStyle = css(o.trim, 0.55);
            x.beginPath(); quadP(x, rd, s0, s0 + 0.16, o.off, v0, v0 + winH); x.fill();
            x.fillStyle = css(o.wallSh, 0.5);
            x.beginPath(); quadP(x, rd, s0, s0 + winW, o.off, v0 + winH - 0.22, v0 + winH); x.fill();
            x.fillStyle = css(o.trim, 0.85);
            x.beginPath(); quadP(x, rd, s0 - 0.15, s0 + winW + 0.15, o.off, v0 - 0.2, v0); x.fill();
            if (j === 1 && o.balcony && c % 2 === 0) {
              x.strokeStyle = css(o.wallSh, 0.9); x.lineWidth = 1;
              x.beginPath();
              x.moveTo(rd.sx(s0 - 0.3, o.off - 0.6), rd.sy(s0 - 0.3, o.off - 0.6, v0 + 1));
              x.lineTo(rd.sx(s0 + winW + 0.3, o.off - 0.6), rd.sy(s0 + winW + 0.3, o.off - 0.6, v0 + 1));
              x.stroke();
              x.fillStyle = css(o.wallSh, 0.8);
              x.beginPath(); quadP(x, rd, s0 - 0.3, s0 + winW + 0.3, o.off - 0.3, v0 - 0.25, v0 - 0.05); x.fill();
            }
          }
          if (litW && o.windows) { o.windows.push([rd.sx(s0 + winW / 2, o.off), rd.sy(s0, o.off, v0 + winH / 2), rd.k(s0, o.off)]); }
          if (hole && o.holes) { o.holes.push([rd.sx(s0 + winW / 2, o.off), rd.sy(s0, o.off, v0 + winH / 2), rd.k(s0, o.off)]); }
        }
      }
      /* rim of the key light along the roofline */
      x.strokeStyle = css(o.rim, 0.7);
      x.lineWidth = 1.2;
      x.beginPath();
      if (b.ruin <= 0.35) {
        x.moveTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, top));
        x.lineTo(rd.sx(b.s1, o.off), rd.sy(b.s1, o.off, top));
      }
      x.stroke();
    }
    return list;
  }
  /* a Lombardy poplar: a tall flame of foliage clumps, lit on one flank */
  function poplar(x, cx, by, h, dark, lit, rim, sunLeft, seed) {
    var r = rng(seed), w = h * (0.1 + r() * 0.03), i, s = sunLeft ? -1 : 1, n = Math.min(60, 10 + Math.floor(h / 6));
    x.fillStyle = css(dark);
    x.fillRect(cx - h * 0.01, by - h * 0.16, h * 0.02, h * 0.16);
    x.beginPath();
    x.moveTo(cx, by - h);
    x.bezierCurveTo(cx + w * 0.9, by - h * 0.72, cx + w * 1.1, by - h * 0.32, cx + w * 0.35, by - h * 0.12);
    x.lineTo(cx - w * 0.35, by - h * 0.12);
    x.bezierCurveTo(cx - w * 1.1, by - h * 0.32, cx - w * 0.9, by - h * 0.72, cx, by - h);
    x.fill();
    for (i = 0; i < n; i++) {
      var k = r(), yy = by - h * (0.16 + k * 0.8), ww = w * Math.sin(Math.PI * (0.08 + k * 0.84)) * 0.95;
      var cxx = cx + (r() - 0.5) * ww * 1.2, rr = w * (0.18 + r() * 0.2);
      var litSide = (cxx - cx) * s > -ww * 0.1;
      x.fillStyle = css(litSide ? lit : mix(dark, lit, 0.3), litSide ? 0.9 : 0.8);
      x.beginPath(); x.ellipse(cxx, yy, rr, rr * 1.6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = css(dark, 0.7);
      x.beginPath(); x.ellipse(cxx - s * rr * 0.35, yy + rr * 0.5, rr * 0.7, rr * 1.1, 0, 0, Math.PI * 2); x.fill();
    }
    x.strokeStyle = css(rim, 0.65);
    x.lineWidth = Math.max(0.8, h * 0.004);
    x.beginPath();
    x.moveTo(cx, by - h);
    x.bezierCurveTo(cx + s * w * 0.9, by - h * 0.72, cx + s * w * 1.1, by - h * 0.32, cx + s * w * 0.35, by - h * 0.12);
    x.stroke();
  }
  /* a palm (library) at depth, with haze; fallback: a simple fan of fronds */
  function palmTree(x, env, L, px, py, h, hz, seed, rim) {
    var LP = libLight(env, L, 'palm', { x: 0.8, y: -0.4, key: L.key, rim: rim, back: L.rim, bk: 0.3, k: 0.3, amb: L.amb, dark: L.shade });
    var lp = hazedL(env, LP, 'palm', clamp(hz, 0, 0.8)), l = LB('tree');
    if (l && lp) { try { l.tree(x, px, py, h, { kind: 'palm', light: lp, seed: seed }); return; } catch (e) { /* fall through */ } }
    var i, c = hazeC(L, L.shade, hz);
    x.strokeStyle = css(c); x.lineWidth = Math.max(1, h * 0.03); x.lineCap = 'round';
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + h * 0.12, py - h * 0.5, px + h * 0.05, py - h); x.stroke();
    for (i = 0; i < 7; i++) {
      var a = Math.PI * (1.05 + i * 0.15);
      x.beginPath(); x.moveTo(px + h * 0.05, py - h);
      x.quadraticCurveTo(px + h * 0.05 + Math.cos(a) * h * 0.3, py - h + Math.sin(a) * h * 0.3, px + h * 0.05 + Math.cos(a) * h * 0.45, py - h + Math.sin(a) * h * 0.1 + h * 0.15);
      x.stroke();
    }
  }
  /* a tiny walking silhouette for the far tail of a column (two-tone, on twos) */
  function tinyMan(g, x, y, h, ph, col, rim, face) {
    var u = h / 7.5, st = Math.sin(Math.floor(fract(ph) * 4) / 4 * Math.PI * 2) * 0.9 * u;
    g.fillStyle = css(col);
    g.beginPath();
    g.moveTo(x - 0.35 * u - st, y); g.lineTo(x - 0.05 * u, y - 3.6 * u); g.lineTo(x + 0.3 * u, y - 3.6 * u); g.lineTo(x + 0.25 * u + st, y); g.closePath();
    g.rect(x - 0.62 * u, y - 6.3 * u, 1.24 * u, 2.9 * u);
    g.moveTo(x + 0.45 * u, y - 6.9 * u); g.arc(x, y - 6.9 * u, 0.45 * u, 0, Math.PI * 2);
    g.fill();
    if (h > 5) {
      g.fillStyle = css(rim, 0.7);
      g.fillRect(face > 0 ? x + 0.42 * u : x - 0.62 * u, y - 6.3 * u, Math.max(0.6, 0.2 * u), 2.6 * u);
    }
  }
  /* the Kremlin wall along Red Square: swallow-tail merlons, tented towers */
  function kremlinWall(x, rd, s0, s1, off, o) {
    var s, wallH = 11, k, tw;
    x.fillStyle = css(o.wall);
    x.beginPath();
    x.moveTo(rd.sx(s0, off), rd.sy(s0, off, 0));
    for (s = s0; s <= s1; s += 0.6) {
      var m = pmod(s, 1.6) < 0.9;
      x.lineTo(rd.sx(s, off), rd.sy(s, off, wallH + (m ? 1.5 : 0)));
    }
    x.lineTo(rd.sx(s1, off), rd.sy(s1, off, 0));
    x.closePath();
    x.fill();
    x.strokeStyle = css(o.rim, 0.6); x.lineWidth = 1;
    x.beginPath(); x.moveTo(rd.sx(s0, off), rd.sy(s0, off, wallH)); x.lineTo(rd.sx(s1, off), rd.sy(s1, off, wallH)); x.stroke();
    /* towers, far to near */
    for (k = 3; k >= 0; k--) {
      tw = s0 + 8 + k * 34;
      if (tw > s1) { continue; }
      var a = rd.sx(tw - 3.5, off), b = rd.sx(tw + 3.5, off), yb = rd.sy(tw, off, 0), yt = rd.sy(tw, off, 20), ytop = rd.sy(tw, off, 31);
      x.fillStyle = css(o.wall);
      x.fillRect(Math.min(a, b), yt, Math.abs(b - a), yb - yt);
      x.fillStyle = css(o.lit, 0.85);
      x.fillRect(Math.min(a, b), yt, Math.abs(b - a) * 0.4, yb - yt);
      x.fillStyle = css(o.roof);
      x.beginPath(); x.moveTo(a - (b - a) * 0.08, yt); x.lineTo((a + b) / 2, ytop); x.lineTo(b + (b - a) * 0.08, yt); x.closePath(); x.fill();
      x.strokeStyle = css(o.rim, 0.8); x.lineWidth = 1;
      x.beginPath(); x.moveTo(a - (b - a) * 0.08, yt); x.lineTo((a + b) / 2, ytop); x.stroke();
      x.fillRect((a + b) / 2 - 0.6, ytop - (yt - ytop) * 0.25, 1.2, (yt - ytop) * 0.25);
    }
  }

  /* A curved road: heading theta0 until s1, easing to theta1 by s2. */
  function curvedRoad(cm, x0, z0, th0, th1, s1, s2, sMin, sMax) {
    var st = 0.5, N = Math.ceil((sMax - sMin) / st) + 1, X = [], Z = [], NX = [], NZ = [], i, th, x = x0, z = z0, s;
    /* integrate backward to sMin first (straight at th0) */
    x = x0 + sMin * Math.sin(th0); z = z0 + sMin * Math.cos(th0);
    for (i = 0; i < N; i++) {
      s = sMin + i * st;
      th = s < s1 ? th0 : (s > s2 ? th1 : lerp(th0, th1, sstep(s1, s2, s)));
      X.push(x); Z.push(z); NX.push(-Math.cos(th)); NZ.push(Math.sin(th));
      x += Math.sin(th) * st; z += Math.cos(th) * st;
    }
    function at(arr, s2b) {
      var f = (s2b - sMin) / st, j = Math.floor(f);
      if (j < 0) { return arr[0] + (arr[1] - arr[0]) * f; }
      if (j >= N - 1) { return arr[N - 1] + (arr[N - 1] - arr[N - 2]) * (f - N + 1); }
      return arr[j] + (arr[j + 1] - arr[j]) * (f - j);
    }
    return {
      cm: cm,
      X: function (s2b, off) { return at(X, s2b) + (off || 0) * at(NX, s2b); },
      Z: function (s2b, off) { return Math.max(0.6, at(Z, s2b) + (off || 0) * at(NZ, s2b)); },
      sx: function (s2b, off) { return this.cm.x(this.X(s2b, off), this.Z(s2b, off)); },
      sy: function (s2b, off, v) { return this.cm.hor + this.cm.f * (this.cm.hc - (v || 0)) / this.Z(s2b, off); },
      k: function (s2b, off) { return this.cm.f / this.Z(s2b, off); }
    };
  }
  function ribbonRoad(x, rd, s0, s1, offA, offB, step) {
    var s;
    x.beginPath();
    x.moveTo(rd.sx(s0, offA), rd.sy(s0, offA, 0));
    for (s = s0; s <= s1; s += step) { x.lineTo(rd.sx(s, offA), rd.sy(s, offA, 0)); }
    for (s = s1; s >= s0; s -= step) { x.lineTo(rd.sx(s, offB), rd.sy(s, offB, 0)); }
    x.closePath();
  }
  var NATFLAG = { us: 'us', uk: 'uk', su: 'su', fr: 'fr', pl: 'pl', tr: 'tr', it: 'it', jp: 'jp', gr: 'gr', yu: 'yu', au: 'au', cn: 'cn', de: 'dark', in: 'uk' };
  function flagList(v, nation) {
    if (!v) { return []; }
    if (typeof v === 'string') { return [v]; }
    if (v.length && typeof v[0] === 'string') { return v.slice(0, 6); }
    return [NATFLAG[nation] || 'gen'];
  }

  /* ================================================================== *
   *  MARCH — columns: to the front, retreat, parades, prisoners         *
   *  params: n, mood grim·victory·weary·prisoners, snow, rain, flags,   *
   *          dir, city (+ nation, guards)                               *
   * ================================================================== */
  function marchSetup(p, env) {
    var mood = str(p.mood);
    if (mood !== 'victory' && mood !== 'weary' && mood !== 'prisoners') { mood = 'grim'; }
    var snow = bool(p.snow), city = bool(p.city), fl = p.flags;
    var c = marchCtx(env, mood, snow, city);
    var nation = str(p.nation) || c.nation, guards = str(p.guards) || c.guards;
    var civ = nation === 'civ' || (!str(p.nation) && c.civ), refugees = bool(p.refugees) || c.refugees, mixed = !!c.mixed;
    if (!nation && fl && typeof fl !== 'boolean') {
      var c0 = typeof fl === 'string' ? fl : (fl.length ? fl[0] : '');
      if ({ us: 1, uk: 1, su: 1, fr: 1, pl: 1, tr: 1, gr: 1, yu: 1, au: 1, it: 1, jp: 1 }[c0]) { nation = c0; }
      if (c0 === 'fr_free') { nation = 'fr'; }
      if (c0 === 'red') { nation = 'su'; }
      if (c0 === 'dark') { nation = 'de'; }
      if (c0 === 'ca') { nation = 'uk'; }
    }
    if (mood === 'prisoners') {
      if (!nation) { nation = (snow || city) ? 'de' : 'us'; }
      if (!guards) { guards = nation === 'de' ? 'su' : (nation === 'us' ? 'jp' : 'uk'); }
    }
    if (!nation || nation === 'civ') { nation = civ ? (mixed ? 'uk' : 'civ') : (snow ? 'su' : 'uk'); }
    return { mood: mood, snow: snow, city: city, nation: nation, guards: guards, civ: civ, refugees: refugees, mixed: mixed, sledges: !!c.sledges,
      tropical: !!c.tropical && !snow, ruins: ymOf(env) ? !!c.ruins : true, redSquare: !!c.redSquare || /red ?square|kizil ?meydan/i.test(String(p.place || '')) };
  }
  SC.march = function (g, t, p, env) {
    p = p || {};
    var M = marchSetup(p, env), mood = M.mood, L = lightOf(env, SC.march.mood(p));
    var rain = bool(p.rain) || L.mood === 'rain', snow = M.snow, city = M.city, dir = dirOf(p.dir, 1), tq = env.tq, time = env.time;
    var night = L.night, n = nOf(p.n, 36, 4, 90), i;
    var hor = 250, cm = cam(hor, 900, 3.2), sunX = 930, sunY = night ? 70 : hor - 30;
    var rd = curvedRoad(cm, -7.2, 8.6, 58 * Math.PI / 180, 17 * Math.PI / 180, 20, 46, -14, 160);
    var road0 = M.snow ? C('#c9d4de') : C(city ? '#3c3a3a' : '#6a5c48');
    var wallM = C(city ? (mood === 'victory' ? '#b79c7c' : '#8d8074') : '#6d7a4a');
    var keyC = night ? L.moon : L.key, rimC = mix(keyC, '#ffffff', 0.35);
    var sLit = litC(L, wallM, 0.8), sSh = darkC(L, wallM, 1.2);
    var planes = plane(g, env, 'm.bg', function (x) {
      paintSky(x, L, hor + 60, { stars: night ? 120 : 0, seed: 23 });
      if (!night) {
        glow(x, sunX, hor, 700, L.key, 0.5);
        if (L.mood !== 'snow') { sunDisc(x, sunX, sunY, 18, L, { halo: 12, haloA: 0.5 }); }
        wisps(x, L, { seed: 13, n: 10, y0: 40, y1: hor - 30, w: 480, h: 6, sunX: sunX, body: mix(L.zen, L.hor, 0.35), lit: mix(L.key, '#ffffff', 0.2), a: 0.6 });
      } else {
        moonDisc(x, 1040, 80, 14, L);
      }
      /* distant land / city beyond the road's end */
      var rp = ridge(31, hor + 4, 16, 0.003, 3, 0, 8);
      x.fillStyle = css(hazeC(L, darkC(L, city ? '#4a4450' : '#4d5a3a', 1.1), 0.6));
      silhouette(x, rp, hor + 90); x.fill();
      if (city) {
        var r2 = rng(33), bx;
        var skyC = hazeC(L, darkC(L, '#5a5060', 1.2), 0.6);
        x.fillStyle = css(skyC);
        for (bx = X0; bx < X0 + FW; bx += 14 + r2() * 26) {
          var bh2 = 10 + r2() * 30, bw2 = 14 + r2() * 26, kind2 = r2();
          x.fillRect(bx, hor + 6 - bh2, bw2, bh2 + 10);
          if (kind2 < 0.1) { x.beginPath(); x.arc(bx + bw2 / 2, hor + 6 - bh2, bw2 * 0.4, Math.PI, 0); x.fill(); x.fillRect(bx + bw2 / 2 - 1, hor + 6 - bh2 - bw2 * 0.4 - 8, 2, 8); }
          else if (kind2 < 0.18) { x.beginPath(); x.moveTo(bx + bw2 * 0.35, hor + 6 - bh2); x.lineTo(bx + bw2 / 2, hor + 6 - bh2 - 34); x.lineTo(bx + bw2 * 0.65, hor + 6 - bh2); x.fill(); }
          else if (kind2 < 0.3) { x.fillRect(bx + bw2 * 0.2, hor + 6 - bh2 - 8, 3, 8); x.fillRect(bx + bw2 * 0.6, hor + 6 - bh2 - 6, 3, 6); }
        }
        hazeBand(x, hor - 40, hor + 8, L.haze, 0, 0.5);
        var lm = SC.city && typeof SC.city.landmark === 'function' ? SC.city.landmark : null, ymm = ymOf(env);
        if (lm && !M.redSquare && mood === 'victory' && M.nation === 'su') {
          /* Red Square: the Kremlin at the end of the street */
          try {
            lm(x, 'kremlin', rd.sx(118, 0), rd.sy(118, 0, 0) + 2, 170, { body: hazeC(L, darkC(L, '#6a2a24', 1.2), 0.35), lit: hazeC(L, litC(L, '#a0503a', 0.7), 0.3),
              rim: mix(L.key, '#ffffff', 0.3), key: L.key, win: L.key, lx: 0.7, ly: -0.6 });
          } catch (e) { /* the landmark is optional */ }
        }
      } else {
        village(x, 1010, hor + 6, 0.8, hazeC(L, darkC(L, '#4a4040'), 0.55), L.key, hazeC(L, litC(L, '#b0a090'), 0.4), 44, true);
      }
      hazeBand(x, hor - 50, hor + 12, L.haze, 0, 0.6);
      /* fields or pavements */
      var gg = x.createLinearGradient(0, hor, 0, H + MY);
      var fieldM = snow ? C('#d7e1ea') : C(city ? '#4a4648' : '#5f6a3c');
      gg.addColorStop(0, css(hazeC(L, litC(L, fieldM, 0.9), 0.4)));
      gg.addColorStop(1, css(darkC(L, fieldM, 1.3)));
      x.fillStyle = gg;
      x.fillRect(X0, hor + 4, FW, H + MY - hor);
      /* the road itself, with a glossy sheen toward the light */
      /* the road at a grazing angle catches the sky: bright far, darker near */
      var rg = x.createLinearGradient(0, hor, 0, H + MY);
      rg.addColorStop(0, css(mix(L.hor, keyC, night ? 0.1 : 0.3)));
      rg.addColorStop(0.28, css(mix(mix(darkC(L, road0, 1.3), litC(L, road0, 0.8), 0.5), L.hor, night ? 0.3 : 0.55)));
      rg.addColorStop(1, css(night ? darkC(L, road0, 1.4) : mix(darkC(L, road0, 1.3), litC(L, road0, 0.7), 0.5)));
      x.fillStyle = rg;
      ribbonRoad(x, rd, -14, 150, -4.2, 4.2, 0.5);
      x.fill();
      x.save();
      ribbonRoad(x, rd, -14, 150, -4.2, 4.2, 0.5);
      x.clip();
      x.save(); x.translate(sunX, hor + 8); x.scale(1, rain ? 0.5 : 0.18);
      glow(x, 0, 0, 900, keyC, rain ? 0.55 : 0.3);
      x.restore();
      if (rain) {
        var r3 = rng(9), q;
        for (q = 0; q < 50; q++) {
          var ps = r3() * 60 - 4, po = (r3() - 0.5) * 7;
          x.fillStyle = css(mix(keyC, L.hor, 0.4), 0.25 + r3() * 0.3);
          x.beginPath(); x.ellipse(rd.sx(ps, po), rd.sy(ps, po, 0), 10 * rd.k(ps, po) / 40, 1.4 * rd.k(ps, po) / 40, 0, 0, Math.PI * 2); x.fill();
        }
      }
      /* ruts / cobble courses */
      x.strokeStyle = css(snow ? '#8fa2b8' : mix(L.shade, road0, 0.4), snow ? 0.5 : 0.35);
      x.lineWidth = 1;
      var off2;
      for (off2 = -3; off2 <= 3; off2 += snow ? 1.5 : 1) {
        x.beginPath();
        for (i = -14; i < 150; i += 1) { if (i === -14) { x.moveTo(rd.sx(i, off2), rd.sy(i, off2, 0)); } else { x.lineTo(rd.sx(i, off2), rd.sy(i, off2, 0)); } }
        x.stroke();
      }
      x.restore();
      /* kerb lines */
      x.strokeStyle = css(rimC, 0.5);
      x.lineWidth = 1.2;
      x.beginPath();
      for (i = -14; i < 150; i += 1) { if (i === -14) { x.moveTo(rd.sx(i, 4.2), rd.sy(i, 4.2, 0)); } else { x.lineTo(rd.sx(i, 4.2), rd.sy(i, 4.2, 0)); } }
      x.stroke();
      /* the far side: facades or a row of poplars; the near side far off */
      if (city) {
        var hole = mix(L.hor, L.key, 0.3);
        facades(x, rd, { s0: -2, s1: 150, off: 7.5, seed: 5, wall: sLit, wallSh: sSh, trim: mix(sLit, '#ffffff', 0.25),
          glass: mix(L.shade, L.zen, 0.35), door: L.shade, winCol: mix(L.key, '#ffb060', 0.3), winLit: night ? 0.35 : 0,
          hole: hole, ruin: mood === 'grim' && !snow && M.ruins, rim: rimC, roof: darkC(L, '#4a4a58', 1.1),
          shadowV: night ? null : 6, shadowK: 0.12, balcony: true });
        if (M.redSquare) { kremlinWall(x, rd, 30, 150, -8.5, { wall: mix(darkC(L, '#8a3a2a', 1.1), litC(L, '#b4523a', 0.8), 0.45), lit: litC(L, '#c45a40', 0.9), roof: darkC(L, '#3a5a48', 1.1), rim: rimC }); }
        else facades(x, rd, { s0: 34, s1: 150, off: -8.5, seed: 8, wall: mix(sSh, L.shade, 0.3), wallSh: L.shade, trim: mix(sSh, sLit, 0.4),
          glass: mix(L.shade, L.zen, 0.2), door: L.shade, winCol: mix(L.key, '#ffb060', 0.3), winLit: night ? 0.3 : 0,
          hole: hole, ruin: false, rim: rimC, roof: darkC(L, '#3a3a48', 1.1) });
      } else {
        var trD = darkC(L, '#2c3a26', 1.1), trL = litC(L, '#5c6e3a', 0.75);
        /* a low hedge along the far verge, then the poplars from mid-distance */
        /* furrowed fields in perspective beyond the verge */
        x.save();
        x.beginPath(); x.rect(X0, hor + 2, FW, H + MY - hor); x.clip();
        var fz;
        for (fz = 18; fz < 160; fz *= 1.35) {
          if (M.tropical) {
            /* flooded paddies mirror the sky between dark bunds */
            x.fillStyle = css(mix(L.hor, L.key, 0.2), 0.55);
            x.fillRect(X0, cm.y(fz * 1.35), FW, (cm.y(fz) - cm.y(fz * 1.35)) * 0.8);
            x.fillStyle = css(darkC(L, '#3a4a2a', 1.2), 0.8);
            x.fillRect(X0, cm.y(fz) - (cm.y(fz) - cm.y(fz * 1.35)) * 0.2, FW, Math.max(1, (cm.y(fz) - cm.y(fz * 1.35)) * 0.2));
            continue;
          }
          x.fillStyle = css(hash(fz) < 0.5 ? litC(L, '#6f6a3a', 0.6) : darkC(L, '#4a5a2a', 1.1), 0.25);
          x.fillRect(X0, cm.y(fz * 1.35), FW, cm.y(fz) - cm.y(fz * 1.35));
        }
        x.restore();
        /* a low hedge along the far verge, then the poplars from mid-distance */
        var vg = snow ? mix(litC(L, '#d7e1ea', 0.9), darkC(L, '#d7e1ea', 1.4), 0.3) : mix(darkC(L, '#4a5a30', 1.1), litC(L, '#6a7440', 0.6), 0.4);
        x.fillStyle = css(vg);
        x.beginPath();
        for (i = -14; i <= 150; i += 0.5) { if (i === -14) { x.moveTo(rd.sx(i, 4.4), rd.sy(i, 4.4, 0)); } else { x.lineTo(rd.sx(i, 4.4), rd.sy(i, 4.4, 0.25 + 0.05 * Math.sin(i * 2.3))); } }
        for (i = 150; i >= -14; i -= 2) { x.lineTo(rd.sx(i, 6.5), rd.sy(i, 6.5, 0)); }
        x.closePath(); x.fill();
        var gi;
        for (gi = -12; gi < 60; gi += 0.9) {
          stalks(x, rd.sx(gi, 5), rd.sy(gi, 5, 0), rd.k(gi, 5) / 70, 2, snow ? darkC(L, '#4a4030', 1.3) : mix(darkC(L, '#3a4a24', 1.2), vg, 0.4), rimC, 300 + Math.floor(gi * 10), -0.1);
        }
        for (i = 140; i >= 32; i -= 8) {
          var k3 = rd.k(i, 9), hz = clamp((i - 10) / 110, 0.1, 0.72);
          if (snow) {
            birch(x, rd.sx(i, 9), rd.sy(i, 9, 0), 13 * k3, hazeC(L, L.shade, hz), hazeC(L, litC(L, '#d8dde0', 0.9), hz), rimC, sunX < rd.sx(i, 9), 70 + i);
          } else if (M.tropical) {
            palmTree(x, env, L, rd.sx(i, 9), rd.sy(i, 9, 0), 13 * k3 * (0.85 + hash(i) * 0.3), hz, 70 + i, rimC);
          } else {
            poplar(x, rd.sx(i, 9), rd.sy(i, 9, 0), 14 * k3, hazeC(L, trD, hz), hazeC(L, trL, hz), rimC, sunX < rd.sx(i, 9), 70 + i);
          }
        }
        for (i = 140; i >= 40; i -= 9) {
          var k4 = rd.k(i, -6.5), hz4 = clamp((i - 20) / 110, 0.1, 0.75);
          if (snow) {
            birch(x, rd.sx(i, -6.5), rd.sy(i, -6.5, 0), 12 * k4, hazeC(L, L.shade, hz4), hazeC(L, litC(L, '#d8dde0', 0.9), hz4), rimC, sunX < rd.sx(i, -6.5), 170 + i);
          } else if (M.tropical) {
            palmTree(x, env, L, rd.sx(i, -6.5), rd.sy(i, -6.5, 0), 12 * k4 * (0.85 + hash(i * 3) * 0.3), hz4, 170 + i, rimC);
          } else {
            poplar(x, rd.sx(i, -6.5), rd.sy(i, -6.5, 0), 22 * k4, hazeC(L, trD, hz4), hazeC(L, trL, hz4), rimC, sunX < rd.sx(i, -6.5), 170 + i);
          }
        }
      }
      hazeBand(x, hor - 30, hor + 4, L.haze, 0, 0.3);
      hazeBand(x, hor + 4, hor + 60, L.haze, 0.3, 0);
    });
    var pan = (t - 0.5) * 26 * dir;
    blit(g, planes, lay(env, pan, 0.3), 0);
    g.save();
    g.translate(lay(env, pan, 0.3), 0);
    /* the column */
    var files = mood === 'victory' ? 4 : (mood === 'weary' ? 2 : (mood === 'prisoners' ? 4 : 3));
    var ranks = Math.ceil(n / files), sA = -3, sB = 70;
    var spacing = clamp((sB - sA) / ranks, 1.35, M.refugees ? 3.2 : 7), v = mood === 'victory' ? 1.3 : (mood === 'grim' ? 1.2 : (mood === 'weary' ? 0.75 : 0.9));
    var pose = (mood === 'victory' || mood === 'grim') ? 'march' : 'walk';
    var LL = libLight(env, L, 'm', { x: 0.92, y: -0.25, key: keyC, rim: rimC, back: night ? L.moon : mix(L.amb, L.rim, 0.5),
      bk: 0.35, k: night ? 0.22 : (L.mood === 'snow' || L.mood === 'day' ? 0.45 : 0.2), amb: L.amb, dark: L.shade });
    var list = [], f, rk, s, off, k, h;
    for (rk = 0; rk < ranks; rk++) {
      for (f = 0; f < files; f++) {
        i = rk * files + f;
        if (i >= n) { break; }
        var jit = mood === 'victory' ? 0.05 : (mood === 'weary' ? 1.6 : 0.45);
        s = sA + rk * spacing + (hash(i * 3.7) - 0.5) * jit + dir * v * tq;
        s = sA + ((s - sA) % (sB - sA + spacing) + (sB - sA + spacing)) % (sB - sA + spacing);
        off = (f - (files - 1) / 2) * (mood === 'weary' ? 2.2 : 1.5) + (hash(i * 5.1) - 0.5) * (mood === 'victory' ? 0.05 : 0.5);
        list.push({ i: i, s: s, off: off, z: rd.Z(s, off) });
      }
    }
    /* guards walk beside prisoners, on the near side */
    if (mood === 'prisoners') {
      for (rk = 0; rk < Math.ceil(ranks / 4); rk++) {
        s = sA + rk * spacing * 4 + 1.5 + dir * v * tq;
        s = sA + ((s - sA) % (sB - sA + spacing) + (sB - sA + spacing)) % (sB - sA + spacing);
        list.push({ i: 500 + rk, s: s, off: -3.9, z: rd.Z(s, -3.9), guard: 1 });
      }
    }
    var flags = flagList(p.flags, M.nation);
    /* the column goes on beyond counting: a receding tail of tiny figures */
    var tailN = mood === 'weary' ? 18 : 42, tailCol = mix(L.shade, L.haze, 0.35), tailRim = mix(rimC, L.haze, 0.3), tk2;
    for (tk2 = tailN - 1; tk2 >= 0; tk2--) {
      var ts = sB + 3 + pmod(tk2 * 1.45 + dir * v * tq, 64), toff = ((tk2 % files) - (files - 1) / 2) * 1.5;
      var tx2 = rd.sx(ts, toff), ty2 = rd.sy(ts, toff, 0), th = 1.75 * rd.k(ts, toff);
      if (th < 2 || tx2 < X0 || tx2 > X0 + FW) { continue; }
      tinyMan(g, tx2, ty2, th, tq * 1.9 + hash(tk2 * 1.7), hazeC(L, tailCol, clamp((rd.Z(ts, toff) - 30) / 140, 0, 0.6)), tailRim, dir);
    }
    if (city && (mood === 'victory' || mood === 'prisoners')) {
      for (i = 0; i < 46; i++) {
        s = 17.5 + i * 1.25 + hash(i * 2.3) * 0.8;
        off = 5.4 + hash(i * 4.1) * 1.2;
        list.push({ i: 900 + i, s: s, off: off, z: rd.Z(s, off), crowd: 1 });
      }
    }
    list.sort(function (a, b) { return b.z - a.z; });
    for (k = 0; k < list.length; k++) {
      var m = list[k], x = rd.sx(m.s, m.off), y = rd.sy(m.s, m.off, 0), sc2 = rd.k(m.s, m.off);
      if (x < X0 - 60 || x > X0 + FW + 60) { continue; }
      h = 1.78 * sc2 * (0.95 + hash(m.i * 9.3) * 0.1);
      var Lm = m.z > 26 ? hazedL(env, LL, 'm', clamp((m.z - 26) / 60, 0, 0.7)) : LL;
      var o = { face: dir, light: Lm, t: tq, phase: mood === 'victory' ? 0 : hash(m.i * 1.3), seed: m.i };
      if (m.crowd) {
        var cr = hash(m.i * 3.1);
        o.nation = 'civ'; o.dress = cr < 0.35 ? 'woman' : (cr < 0.6 ? 'coat' : (cr < 0.8 ? 'suit' : (cr < 0.9 ? 'worker' : 'child')));
        o.pose = mood === 'victory' ? (hash(m.i * 5.3) < 0.55 ? 'cheer' : 'wave') : 'stand';
        o.face = hash(m.i * 7.7) < 0.5 ? -1 : 1; o.phase = hash(m.i * 1.9);
        if (mood === 'victory' && flags.length && hash(m.i * 8.1) < 0.3) { o.flag = flags[m.i % flags.length]; o.pose = 'wave'; }
        if (o.dress === 'child') { h *= 0.62; }
      } else if (m.guard) {
        o.nation = M.guards; o.pose = 'walk'; o.carry = 'slung'; o.dress = snow ? 'coat' : 'field';
      } else if (M.civ && (!M.mixed || hash(m.i * 6.6) < 0.6)) {
        /* civilians: students, strikers or refugees with what they can carry */
        var cr2 = hash(m.i * 3.3);
        o.nation = 'civ'; o.pose = 'walk';
        if (M.refugees) {
          o.dress = cr2 < 0.3 ? 'woman' : (cr2 < 0.5 ? 'coat' : (cr2 < 0.66 ? 'worker' : (cr2 < 0.8 ? 'child' : 'coat')));
          if (hash(m.i * 4.7) < 0.45 && o.dress !== 'child') { o.pose = 'carry'; o.props = ['bag']; }
          if (snow && o.dress !== 'woman') { o.hat = hash(m.i * 5.9) < 0.5 ? 'flatcap' : 'scarf'; }
        } else if (mood === 'prisoners') {
          o.dress = cr2 < 0.5 ? 'coat' : 'suit'; o.hat = 'none';
        } else {
          o.dress = cr2 < 0.6 ? 'worker' : (cr2 < 0.8 ? 'coat' : 'woman');
        }
        if (o.dress === 'child') { h *= 0.62; }
        o.phase = hash(m.i * 1.3);
      } else if (mood === 'prisoners') {
        o.nation = M.nation; o.pose = 'walk'; o.gun = 'none';
        o.dress = (snow || M.nation === 'de') ? (hash(m.i * 2.2) < 0.7 ? 'coat' : 'field') : 'field';
        o.hat = hash(m.i * 4.4) < 0.5 ? 'none' : (M.nation === 'us' || M.nation === 'uk' ? 'none' : 'side');
        o.pack = false;
      } else {
        o.nation = M.nation; o.pose = pose;
        o.dress = snow ? 'coat' : (hash(m.i * 2.9) < 0.25 ? 'coat' : 'field');
        o.carry = mood === 'victory' ? 'shoulder' : (hash(m.i * 6.1) < 0.72 ? 'slung' : 'shoulder');
        if (mood === 'weary' && hash(m.i * 7.7) < 0.3) { o.gun = 'none'; o.hat = 'none'; }
        if (mood === 'weary' && hash(m.i * 8.8) < 0.2) { o.pose = 'walk'; o.phase += 0.37; }
      }
      if (h < 3) { continue; }
      if (M.refugees && !m.crowd && !m.guard && m.i % (M.sledges ? 4 : 7) === 3) {
        if (M.sledges) {
          sledge(g, env, x - dir * h * 0.55, y, h / 190, dir, Lm, m.i);
          o.pose = 'walk'; o.props = null; o.dress = hash(m.i) < 0.6 ? 'woman' : 'coat';
        } else {
          handcart(g, env, x + dir * h * 0.5, y, h / 190, dir, Lm, m.i);
          o.pose = 'lean'; o.props = null;
        }
      }
      fig(g, x, y, h, o);
      /* the colour party carries the flags at the head of a parade */
      if (flags.length && mood !== 'prisoners' && !m.guard && !m.crowd && m.i < files && m.i < flags.length + 1 && m.i % 2 === 0) {
        flag(g, x + dir * h * 0.08, y - h * 1.42, h * 0.62, flags[(m.i / 2) % flags.length], { t: time, wind: 0.75, face: dir, pole: h * 0.9, light: Lm });
      }
    }
    g.restore();
    /* the roadside figure: an officer who salutes a parade or speaks */
    var ox = 250 + lay(env, pan, 0.9), oy = 540;
    var LO = libLight(env, L, 'mo', { x: 0.92, y: -0.25, key: keyC, rim: rimC, back: L.rim, bk: 0.5, k: (L.mood === 'snow' || L.mood === 'day') ? 0.4 : 0.16, amb: L.amb, dark: L.shade });
    if ((mood !== 'prisoners' && !M.civ) || env.speaking) {
      g.save();
      speaker(g, env, (mood === 'prisoners' || M.civ) ? 'none' : 'march', ox, oy, 262, { nation: M.civ && mood !== 'prisoners' ? 'civ' : (mood === 'prisoners' ? M.guards : M.nation),
        dress: M.civ && mood !== 'prisoners' ? 'coat' : 'officer', face: 1,
        pose: env.speaking ? 'speak' : (mood === 'victory' ? 'salute' : 'stand'), idle: mood === 'victory' ? 'salute' : 'stand',
        talk: !!env.speaking, light: LO, t: tq, seed: 9, gun: 'none' });
      g.restore();
    }
    if (rain) {
      fx('rain', [g, { t: tq, n: env.quality < 0.6 ? 160 : 320, ang: 12, len: 26, col: hx(mix(keyC, '#ffffff', 0.3)), a: 0.35, seed: 4 }], function () {
        streakFx(g, env, { n: 320, vx: 200, vy: 1400, dx: 0.2, dy: 1, len: 24, seed: 4, w: 1, col: css(mix(keyC, '#ffffff', 0.3), 0.3) });
      });
    }
    if (snow) {
      drift(g, env, { n: 240, wx: -40 * dir, wy: 50, seed: 7, size: 2.2, sway: 5, col: css('#ffffff', 0.8) });
    }
  };
  SC.march.mood = function (p) {
    var m = str(p && p.mood);
    if (p && bool(p.snow)) { return 'snow'; }
    if (m === 'victory') { return 'dawn'; }
    if (m === 'prisoners') { return 'day'; }
    if (p && bool(p.rain)) { return 'night'; }
    return 'dusk';
  };

  /* ------------------------------------------------------------------ *
   *  bold clouds and billowing smoke                                    *
   * ------------------------------------------------------------------ */
  /* A cumulus: a cluster of lobes; shadow body, a lit crescent toward the
     light (lx, ly), a thin rim; flat, darker base.                      */
  function cumulus(x, cx, cy, w, h, o) {
    var r = rng(o.seed), n = 7 + Math.floor(r() * 6), lobes = [], i, a, rr, px, py;
    for (i = 0; i < n; i++) {
      a = (i + 0.5) / n;
      rr = h * (0.28 + r() * 0.3) * Math.sin(Math.PI * (0.15 + a * 0.7));
      px = cx - w * 0.5 + w * a + (r() - 0.5) * w * 0.08;
      py = cy - rr * (0.4 + r() * 0.5) - h * 0.25 * Math.sin(Math.PI * a);
      lobes.push([px, py, rr]);
    }
    for (i = 0; i < 4; i++) { lobes.push([cx + (r() - 0.5) * w * 0.4, cy - h * (0.55 + r() * 0.2), h * (0.25 + r() * 0.15)]); }
    function path(c, dx, dy) {
      c.beginPath();
      for (var j = 0; j < lobes.length; j++) {
        c.moveTo(lobes[j][0] + lobes[j][2] + dx, lobes[j][1] + dy);
        c.arc(lobes[j][0] + dx, lobes[j][1] + dy, lobes[j][2], 0, Math.PI * 2);
      }
      c.rect(cx - w * 0.5 + dx, cy - h * 0.3 + dy, w, h * 0.3);
    }
    x.save();
    x.globalAlpha = o.a == null ? 1 : o.a;
    path(x, 0, 0);
    x.clip();
    var bg = x.createLinearGradient(0, cy - h * 1.2, 0, cy);
    bg.addColorStop(0, css(o.body));
    bg.addColorStop(1, css(o.base || o.body));
    x.fillStyle = css(o.rim);
    x.fillRect(cx - w, cy - h * 2, w * 2, h * 2.4);
    var lx = o.lx || -0.7, ly = o.ly || -0.5, k = h * 0.05;
    x.fillStyle = css(o.lit);
    path(x, -lx * k, -ly * k);
    x.fill();
    x.fillStyle = bg;
    path(x, -lx * h * 0.28, -ly * h * 0.22);
    x.fill();
    x.restore();
  }
  function cumulusBank(x, o) {
    var r = rng(o.seed), i, cx, w, h;
    for (i = 0; i < o.n; i++) {
      cx = lerp(o.x0, o.x1, (i + 0.2 + r() * 0.6) / o.n);
      w = o.w * (0.6 + r() * 0.8); h = o.h * (0.6 + r() * 0.8);
      cumulus(x, cx, o.y + (r() - 0.5) * o.h * 0.5, w, h, { seed: o.seed * 17 + i, body: o.body, base: o.base, lit: o.lit, rim: o.rim,
        lx: o.lx, ly: o.ly, a: o.a });
    }
  }
  /* a billow sprite for smoke: dark body, lit crescent toward the light */
  function billowSprite(g, env, key, body, lit, lx, ly, a) {
    return sprite(g, env, key, 72, 72, 36, 36, function (x) {
      var gr = x.createRadialGradient(0, 0, 3, 0, 0, 35);
      gr.addColorStop(0, css(body, a));
      gr.addColorStop(0.5, css(body, a * 0.9));
      gr.addColorStop(0.8, css(body, a * 0.45));
      gr.addColorStop(1, css(body, 0));
      x.fillStyle = gr;
      x.beginPath(); x.arc(0, 0, 34, 0, Math.PI * 2); x.fill();
      x.save();
      x.beginPath(); x.arc(0, 0, 27, 0, Math.PI * 2); x.clip();
      var lg = x.createRadialGradient(lx * 24, ly * 24, 2, lx * 24, ly * 24, 30);
      lg.addColorStop(0, css(lit, 0.85 * a));
      lg.addColorStop(0.5, css(lit, 0.35 * a));
      lg.addColorStop(1, css(lit, 0));
      x.fillStyle = lg;
      x.fillRect(-36, -36, 72, 72);
      x.restore();
    });
  }
  /* A rising column of smoke (on twos): billows grow and drift with the wind;
     the base is lit by the fire beneath when o.fireSpr is given.        */
  function smokeColumn(g, spr, bx, by, h, w, tq, o) {
    /* clumps of billows rise, swell and drift downwind; the column widens and thins */
    var nc = Math.max(5, Math.round((o.n || 12) * (0.55 + 0.45 * QUAL))), nb = QUAL >= 0.8 ? 4 : 3;
    var c, j, k, cx, cy, R, a, wind = o.wind || 0.3, seed = o.seed || 0, rise = o.rise || 0.08, rr;
    for (c = 0; c < nc; c++) {
      k = fract(c / nc + tq * rise + hash(seed) * 0.5);
      cy = by - k * h;
      cx = bx + wind * h * k * k + (hash(seed + c * 9.1) - 0.5) * w * (0.3 + k * 0.9);
      R = w * (0.45 + k * 1.9);
      a = (o.a || 1) * (k < 0.06 ? k / 0.06 : 1) * (1 - Math.pow(k, 1.8));
      if (a <= 0.02) { continue; }
      g.globalAlpha = a;
      for (j = 0; j < nb; j++) {
        rr = R * (0.46 + hash(seed + c * 7 + j * 3.3) * 0.42);
        g.drawImage(spr.cv, cx + (hash(seed + c * 5 + j * 1.7) - 0.5) * R * 1.3 - rr, cy + (hash(seed + c * 3 + j * 2.9) - 0.5) * R * 0.7 - rr, rr * 2, rr * 2);
      }
    }
    g.globalAlpha = 1;
  }
  /* a parachute flare: hard white-green star, a halo, a wisp of smoke above */
  function flare(g, x, y, s, tq) {
    var fl = 0.85 + 0.15 * Math.sin(Math.floor(tq * 12) * 2.1);
    g.save();
    g.globalCompositeOperation = 'lighter';
    glow(g, x, y, 260 * s, '#dff5d0', 0.22 * fl);
    glow(g, x, y, 60 * s, '#f4fff0', 0.7 * fl);
    g.restore();
    g.strokeStyle = 'rgba(200,210,200,0.25)';
    g.lineWidth = 2 * s;
    g.beginPath(); g.moveTo(x, y - 4 * s);
    g.quadraticCurveTo(x + 10 * s, y - 60 * s, x - 6 * s, y - 120 * s);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x, y, 3.2 * s, 0, Math.PI * 2); g.fill();
  }

  /* the upper body of a commander standing in a turret hatch */
  var HATCH = { panzer4: [-0.13, -0.47], tiger: [-0.1, -0.5], t34: [0.0, -0.405], sherman: [-0.05, -0.53], halftrack: [0.1, -0.4] };
  function commander(g, x, y, len, kind, face, light, o) {
    var hp = HATCH[kind] || HATCH.panzer4, hx2 = x + hp[0] * len * face, hy = y + hp[1] * len, h = len * 0.3;
    g.save();
    g.beginPath();
    g.rect(hx2 - h, hy - h * 1.6, h * 2, h * 1.6 + 1);
    g.clip();
    fig(g, hx2, hy + h * 0.5, h, { nation: o.nation, dress: 'tanker', pose: o.pose || 'stand', talk: !!o.talk, face: face,
      light: light, t: o.t, seed: 5, gun: 'none' });
    g.restore();
  }

  /* ================================================================== *
   *  TANKS — armour: Blitzkrieg, Kursk, the Ardennes, the rasputitsa    *
   *  params: n, kind panzer·tiger·t34·sherman·mixed, snow, mud, dust,   *
   *          night, dir, wrecks, infantry                               *
   * ================================================================== */
  var KIND = { panzer: 'panzer4', panzer4: 'panzer4', tiger: 'tiger', t34: 't34', sherman: 'sherman' };
  var KIND_NAT = { panzer4: 'de', tiger: 'de', t34: 'su', sherman: 'us' };
  SC.tanks = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.tanks.mood(p)), night = L.night, tq = env.tq, time = env.time;
    var n = nOf(p.n, 3, 1, 7), dir = dirOf(p.dir, 1), mixed = str(p.kind) === 'mixed';
    var kind = KIND[str(p.kind)] || 'panzer4';
    var snow = bool(p.snow) || L.mood === 'snow', mud = bool(p.mud) && !snow, dust = bool(p.dust) && !snow && !mud;
    var nW = countOf(p.wrecks, 2, 5), nI = countOf(p.infantry, 6, 14);
    function tankNation(kd) {
      if (str(p.nation)) { return str(p.nation); }
      if (kd === 'sherman' && northAfrica(env)) { return desertCtx(env, false).crew === 'us' ? 'us' : (ymOf(env) === YM(1942, 11) ? 'us' : 'uk'); }
      return KIND_NAT[kd] || 'de';
    }
    var hor = 392, f = 900, hc = 1.3, cm = cam(hor, f, hc), i, x, y, len, k;
    var sunX = dir > 0 ? 250 : 1030, sunY = night ? 90 : hor - 64;
    var keyC = night ? (nW ? L.key : L.moon) : L.key, rimC = mix(keyC, '#ffffff', 0.35);
    var sandy = dust && northAfrica(env);
    var groundM = snow ? C('#d7e1ea') : (mud ? C('#4a3a2c') : C(sandy ? '#c8995a' : (dust ? '#a88c5c' : '#8a7a44')));
    var bg = plane(g, env, 'k.bg', function (x) {
      paintSky(x, L, hor, { stars: night ? 150 : 0, seed: 29 });
      if (night) {
        moonDisc(x, dir > 0 ? 1060 : 220, 76, 12, L, { phase: 0.35 });
        if (nW) { glow(x, W / 2, hor, 900, '#ff6a2a', 0.35); hazeBand(x, hor - 120, hor, '#c2461a', 0, 0.35); }
      } else if (!snow && L.mood !== 'day') {
        glow(x, sunX, hor - 20, 900, L.key, 0.5);
        sunDisc(x, sunX, sunY, 22, L, { halo: 14, haloA: 0.55 });
      } else {
        glow(x, sunX, hor - 90, 700, L.key, 0.3);
      }
      var cBody = night ? mix(L.zen, L.shade, 0.2) : mix(L.sky[1] || L.zen, L.zen, 0.35);
      var clx = sunX < W / 2 ? -0.75 : 0.75;
      wisps(x, L, { seed: 12, n: 8, y0: 20, y1: hor - 230, w: 520, h: 9, sunX: sunX, body: mix(L.zen, L.hor, 0.3), lit: night ? L.moon : L.key, a: 0.45 });
      cloudsSoft(x, { seed: 7 + vsOf(env), n: 3, x0: X0, x1: X0 + FW, y: hor - 215, w: 620, h: 130, lx: clx, ly: 0.35, spread: 0.8,
        body: cBody, shadow: mix(L.zen, L.shade, 0.4), lit: night ? mix(L.moon, cBody, 0.45) : mix(L.key, L.hor, 0.3), a: 0.95 });
      cloudsSoft(x, { seed: 8 + vsOf(env), n: 5, x0: X0, x1: X0 + FW, y: hor - 120, w: 340, h: 70, lx: clx, ly: 0.3,
        body: mix(cBody, L.hor, 0.3), shadow: mix(cBody, L.shade, 0.3), lit: night ? mix(L.moon, L.hor, 0.4) : mix(L.key, L.hor, 0.2), a: 0.92 });
      cloudsSoft(x, { seed: 9, n: 9, x0: X0, x1: X0 + FW, y: hor - 48, w: 170, h: 30, lx: clx, ly: 0.2,
        body: mix(cBody, L.hor, 0.55), shadow: mix(cBody, L.hor, 0.3), lit: night ? mix(L.moon, L.hor, 0.5) : mix(L.key, L.hor, 0.1), a: 0.85 });
      hazeBand(x, hor - 70, hor + 2, L.haze, 0, 0.55);
      /* the far steppe, a tree line and a village */
      var rp = ridge(41, hor + 2, 10, 0.0035, 3, 0, 8);
      x.fillStyle = css(hazeC(L, darkC(L, groundM, 1.2), 0.55));
      silhouette(x, rp, hor + 60); x.fill();
      if (sandy) {
        escarpmentPart(x, L, { seed: 13, xa: 560, ramp: 100, top: hor - 30, foot: hor + 2, jag: 6, sunX: sunX,
          dark: hazeC(L, darkC(L, '#b8704a', 1.1), 0.5), lit: hazeC(L, litC(L, '#c88a5a', 0.9), 0.45), rim: hazeC(L, rimC, 0.3) });
      } else {
        treeLine(x, L, { seed: 44, y: hor + 3, h: snow ? 18 : 14, sunLeft: sunX < W / 2, dark: hazeC(L, darkC(L, '#2c3a2a', 1.2), 0.62),
          top: hazeC(L, darkC(L, '#3a4a30', 1.3), 0.62), snow: snow ? hazeC(L, '#e8eef2', 0.3) : null, rim: null });
      }
      var gg = x.createLinearGradient(0, hor, 0, H + MY);
      gg.addColorStop(0, css(hazeC(L, litC(L, groundM, 0.9), 0.35)));
      gg.addColorStop(0.35, css(mix(litC(L, groundM, 0.75), darkC(L, groundM, 1.2), 0.35)));
      gg.addColorStop(1, css(darkC(L, groundM, 1.25)));
      x.fillStyle = gg;
      x.fillRect(X0, hor + 5, FW, H + MY - hor);
      x.save(); x.translate(sunX, hor + 6); x.scale(1, 0.12);
      glow(x, 0, 0, 900, night ? L.moon : L.key, mud ? 0.6 : 0.35);
      x.restore();
      /* tracks crossing the field */
      x.strokeStyle = css(snow ? '#8ea3b9' : darkC(L, groundM, 1.4), 0.4);
      x.lineWidth = 2;
      for (i = 0; i < 4; i++) {
        var za = 12 + i * 5;
        x.beginPath(); x.moveTo(X0, cm.y(za)); x.bezierCurveTo(400, cm.y(za + 4), 800, cm.y(za + 10), X0 + FW, cm.y(za + 18)); x.stroke();
      }
      if (mud) {
        /* water standing in the ruts mirrors the sky */
        var r5 = rng(51);
        for (i = 0; i < 26; i++) {
          var zz = 10 + Math.pow(r5(), 1.4) * 70, wx = X0 + r5() * FW, ww = (60 + r5() * 220) * 20 / zz;
          x.fillStyle = css(mix(mix(L.hor, L.zen, r5() * 0.5), L.key, 0.15), 0.4 + r5() * 0.3);
          x.beginPath(); x.ellipse(wx, cm.y(zz), ww, Math.max(1, 5 * 12 / zz), 0, 0, Math.PI * 2); x.fill();
          x.fillStyle = css(darkC(L, groundM, 1.5), 0.6);
          x.beginPath(); x.ellipse(wx, cm.y(zz) - 1.5 * 12 / zz, ww * 1.05, Math.max(0.8, 1.6 * 12 / zz), 0, Math.PI, 0); x.fill();
        }
      }
      if (snow) { snowMounds(x, L, { seed: 52, n: 20, y0: hor + 10, y1: H + 30, sunX: sunX, lit: '#ffffff', shade: darkC(L, groundM, 1.4), rim: rimC }); }
    });
    var fg = plane(g, env, 'k.fg', function (x) {
      /* the foreground: wheat, snow bank or a lip of churned mud */
      var r6 = rng(61), fc = darkC(L, groundM, 1.1), q;
      if (snow) {
        x.fillStyle = css(mix(litC(L, groundM, 0.8), darkC(L, groundM, 1.4), 0.45));
        x.beginPath(); x.moveTo(X0, 520); x.bezierCurveTo(300, 498, 700, 530, X0 + FW, 506); x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
        x.strokeStyle = css(rimC, 0.8); x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(X0, 520); x.bezierCurveTo(300, 498, 700, 530, X0 + FW, 506); x.stroke();
      } else if (mud) {
        /* churned ruts in the foreground, brimming with sky */
        var mg = x.createLinearGradient(0, 488, 0, H + MY);
        mg.addColorStop(0, css(mix(fc, L.shade, 0.2), 0)); mg.addColorStop(0.3, css(mix(fc, L.shade, 0.3))); mg.addColorStop(1, css(mix(fc, L.shade, 0.6)));
        x.fillStyle = mg;
        x.fillRect(X0, 488, FW, H + MY - 488);
        for (q = 0; q < 3; q++) {
          var ry = 516 + q * 20, rw = 4 + q * 3;
          x.fillStyle = css(mix(L.hor, L.key, 0.2), 0.65);
          x.beginPath(); x.moveTo(X0, ry); x.bezierCurveTo(300, ry - 8 - q * 4, 800, ry + 6, X0 + FW, ry - 10);
          x.lineTo(X0 + FW, ry - 10 + rw); x.bezierCurveTo(800, ry + 6 + rw, 300, ry - 8 - q * 4 + rw, X0, ry + rw); x.closePath(); x.fill();
          x.strokeStyle = css(L.shade, 0.7); x.lineWidth = 1.5;
          x.beginPath(); x.moveTo(X0, ry); x.bezierCurveTo(300, ry - 8 - q * 4, 800, ry + 6, X0 + FW, ry - 10); x.stroke();
        }
      } else if (sandy) {
        /* a lip of sand with camel thorn in the foreground */
        var sfc = mix(darkC(L, groundM, 1.2), L.shade, 0.3);
        x.fillStyle = css(sfc);
        x.beginPath(); x.moveTo(X0, 512); x.bezierCurveTo(300, 492, 640, 520, X0 + FW, 500); x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
        x.strokeStyle = css(rimC, 0.85); x.lineWidth = 1.8;
        x.beginPath(); x.moveTo(X0, 512); x.bezierCurveTo(300, 492, 640, 520, X0 + FW, 500); x.stroke();
        for (q = 0; q < 7; q++) { scrub(x, 80 + q * 190 + r6() * 60, 506 + r6() * 10, 1.3 + r6() * 0.6, sfc, rimC, 900 + q); }
      } else {
        /* standing grain, heavy ears, rim-lit against the light */
        var stalkD = night ? L.shade : darkC(L, dust ? '#8a6a3a' : '#7a6a2a', 1.3), stalkL = night ? L.moon : rimC;
        var wg = x.createLinearGradient(0, 470, 0, H + MY);
        wg.addColorStop(0, css(stalkD, 0)); wg.addColorStop(0.35, css(stalkD, 0.85)); wg.addColorStop(1, css(mix(stalkD, L.shade, 0.5)));
        x.fillStyle = wg;
        x.fillRect(X0, 470, FW, H + MY - 470);
        var lean0 = sunX < W / 2 ? -1 : 1;
        for (q = 0; q < 900; q++) {
          var sx = X0 + r6() * FW, sy = 505 + r6() * 80, sh2 = 26 + r6() * 58, lean = (r6() - 0.5) * 0.35 + 0.08 * lean0;
          var tx = sx + lean * sh2, ty = sy - sh2;
          x.strokeStyle = css(mix(stalkD, L.shade, r6() * 0.4)); x.lineWidth = 0.8 + r6() * 0.6;
          x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + lean * sh2 * 0.3, sy - sh2 * 0.6, tx, ty); x.stroke();
          if (r6() < 0.55) {
            x.fillStyle = css(stalkD);
            x.beginPath(); x.ellipse(tx + lean * 3, ty - 4, 1.6, 5.5, lean * 0.8, 0, Math.PI * 2); x.fill();
            x.strokeStyle = css(stalkL, 0.8); x.lineWidth = 0.7;
            x.beginPath(); x.ellipse(tx + lean * 3, ty - 4, 1.6, 5.5, lean * 0.8, lean0 < 0 ? Math.PI * 0.55 : -Math.PI * 0.45, lean0 < 0 ? Math.PI * 1.45 : Math.PI * 0.45); x.stroke();
          } else if (r6() < 0.5) {
            x.strokeStyle = css(stalkL, 0.45); x.lineWidth = 0.6;
            x.beginPath(); x.moveTo(sx + lean * sh2 * 0.5, sy - sh2 * 0.5); x.lineTo(tx, ty); x.stroke();
          }
        }
      }
    }, 460, null);
    var pan = (t - 0.5) * 34 * dir;
    blit(g, bg, lay(env, pan, 0.25), 0);
    var LL = libLight(env, L, 'k', { x: sunX < W / 2 ? -0.9 : 0.9, y: -0.3, key: keyC, rim: rimC, back: night ? L.moon : mix(L.amb, L.rim, 0.5),
      bk: 0.35, k: (snow || L.mood === 'day') ? 0.45 : 0.16, amb: L.amb, dark: L.shade });
    var smokeSpr = billowSprite(g, env, 'k.smk', night ? mix(L.shade, '#1a1418', 0.5) : mix(L.shade, '#2a2228', 0.5),
      night ? mix('#ff8a3d', L.shade, 0.55) : mix(L.key, '#ffb070', 0.3), sunX < W / 2 ? -0.7 : 0.7, 0.5, 0.9);
    var dustSpr = puffSprite(g, env, 'k.dust', snow ? mix(L.hor, '#ffffff', 0.4) : mix(litC(L, groundM, 0.9), L.haze, 0.4),
      snow ? '#ffffff' : rimC, sunX < W / 2);
    g.save();
    g.translate(lay(env, pan, 0.5), 0);
    /* burning wrecks far off, their smoke leaning downwind */
    for (i = 0; i < nW; i++) {
      var zw = 55 + i * 23 + hash(i * 3.1) * 12, xw = cm.x(-30 + i * 22 + hash(i) * 10, zw) , yw = cm.y(zw), lw = 6.2 * f / zw;
      smokeColumn(g, smokeSpr, xw, yw - lw * 0.3, 300 + hash(i * 5) * 120, 26 + lw * 0.12, tq, { n: 16, wind: 0.35 * dir, seed: 20 + i, a: 0.85, rise: 0.06 });
      veh(g, xw, yw, lw, { kind: mixed ? (i % 2 ? 'tiger' : 't34') : kind, face: i % 2 ? 1 : -1, light: hazedL(env, LL, 'k', 0.45), t: 0, wreck: true, snow: snow });
      fxFire(g, xw + lw * 0.05, yw - lw * 0.3, lw * 0.5, lw * 0.5, { t: tq, i: 0.9, seed: 7 + i });
    }
    /* the armour */
    var list = [];
    if (mixed) {
      for (i = 0; i < n; i++) {
        var side = i % 2 === 0 ? 1 : -1, rank = Math.floor(i / 2);
        var z = (side > 0 ? 17 : 30) + rank * 13;
        list.push({ z: z, X: side > 0 ? 4.5 + rank * 7 : -11 - rank * 9, face: side > 0 ? -1 : 1, kind: side > 0 ? 't34' : (rank % 2 ? 'panzer4' : 'tiger'), i: i });
      }
    } else {
      for (i = 0; i < n; i++) {
        list.push({ z: 17 + i * 9 + hash(i * 7.1) * 3, X: dir * (2.5 - i * 5.5) + (hash(i * 4.3) - 0.5) * 1.5, face: dir, kind: kind, i: i });
      }
    }
    list.sort(function (a, b) { return b.z - a.z; });
    for (k = 0; k < list.length; k++) {
      var tk = list[k], mv = mixed ? 0.22 : 1.4;
      len = 6.2 * f / tk.z;
      x = cm.x(tk.X, tk.z) + tk.face * tq * mv * f / tk.z * 0.9;
      y = cm.y(tk.z);
      var Lt = tk.z > 30 ? hazedL(env, LL, 'k', clamp((tk.z - 30) / 60, 0, 0.5)) : LL;
      var fire = mixed ? salvo(tq, 2.6, 0.13 + tk.i * 0.37) : (night ? salvo(tq, 3.1, 0.2 + tk.i * 0.41) : 0);
      trail(g, dustSpr, x - tk.face * len * 0.46, y - len * 0.05, len / 170, tk.face, tq + tk.i * 0.29, 9, 170, 30,
        snow ? 0.5 : (dust ? 0.75 : (mud ? 0.35 : 0.5)), 30 + tk.i);
      veh(g, x, y, len, { kind: tk.kind, face: tk.face, light: Lt, t: tq, move: true, snow: snow, fire: fire, gun: mixed ? 2 : 0,
        col: snow && tk.kind !== 'tiger' ? '#aeb4ac' : undefined });
      if (tk.kind === 't34' && nI && !mixed && tk.i > 0) {
        /* tank riders (desant) sitting on the engine deck */
        for (var rj = 0; rj < 3; rj++) {
          fig(g, x + tk.face * len * (-0.38 + rj * 0.12), y - len * 0.25, len * 0.3, { nation: 'su', pose: 'sit', face: tk.face, light: Lt,
            t: tq, gun: rj === 1 ? 'smg' : 'none', seed: 80 + rj + tk.i * 3, dress: snow ? 'winter' : 'field' });
        }
      }
      fx('shadow', [g, x, y + 2, len * 1.05, 0.4]);
      if (fire > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, x + tk.face * len * 0.9, y - len * 0.42, len * 0.9, '#ffb25a', 0.5 * fire);
        g.restore();
      }
      if (tk.i === 0) {
        commander(g, x, y, len, tk.kind, tk.face, Lt, { nation: tankNation(tk.kind), t: tq,
          pose: env.speaking ? 'point' : 'binoc', talk: !!env.speaking });
      }
    }
    /* armour-piercing tracer and shell bursts in a clash */
    if (mixed) {
      for (i = 0; i < 3; i++) {
        var ph2 = fract(tq * 0.7 + i * 0.37);
        if (ph2 < 0.25) {
          var ax = 420 + i * 60, bx2 = 860 - i * 40, ay = hor - 20 - i * 6;
          fx('tracers', [g, ax, ay, bx2, ay + 4, { t: tq, n: 2, col: '#ffe08a', speed: 1.5, w: 2 }]);
        }
        var ex = fract(tq * 0.45 + i * 0.29), ei = Math.floor(tq * 0.45 + i * 0.29);
        if (ex < 0.55) { burst(g, smokeSpr, 330 + i * 250 + hash(ei * 3 + i) * 160, hor + 22 + i * 9, 0.8 + i * 0.25, ex / 0.55, ei * 7 + i); }
      }
    }
    /* infantry: running with the tanks, rifles at the port */
    var nat = mixed ? 'su' : tankNation(kind);
    for (i = 0; i < (mixed ? Math.min(nI, 5) : nI); i++) {
      var zi = 11 + (i % 4) * 2.2 + hash(i * 2.7) * 2, xi = dir * (-3.5 - i * 2.4) + (hash(i * 5.9) - 0.5) * 2;
      var fx0 = cm.x(xi, zi) + dir * tq * 3.2 * f / zi * 0.9;
      fig(g, fx0, cm.y(zi), 1.8 * f / zi, { nation: nat, pose: 'run', carry: 'port', face: mixed ? -1 : dir, light: LL, t: tq,
        phase: hash(i * 1.9), seed: 40 + i, dress: snow ? 'winter' : 'field' });
    }
    g.restore();
    blit(g, fg, lay(env, pan, 1.2), 0);
    if (snow) { drift(g, env, { n: 260, wx: -60 * dir, wy: 60, seed: 11, size: 2.2, sway: 5, col: css('#ffffff', 0.85) }); }
    if (dust) {
      g.fillStyle = css(mix(L.haze, L.key, 0.2), 0.12);
      g.fillRect(X0, Y0, FW, FH);
      drift(g, env, { n: 180, wx: 160 * dir, wy: -8, seed: 13, size: 1.6, sway: 3, col: css(mix(L.key, '#e8c898', 0.5), 0.35) });
    }
    if (mud) { fx('rain', [g, { t: tq, n: env.quality < 0.6 ? 110 : 220, ang: 10, len: 20, col: '#cfd8dc', a: 0.25, seed: 4 }]); }
    if (night) {
      /* a parachute flare drifting down over the field */
      flare(g, 700 + lay(env, pan, 0.3) + Math.sin(time * 0.3) * 20, 120 + t * 90, 1, tq);
    }
  };
  SC.tanks.mood = function (p) {
    p = p || {};
    if (bool(p.night)) { return 'night'; }
    if (bool(p.snow)) { return 'snow'; }
    if (bool(p.mud)) { return 'day'; }
    if (bool(p.dust)) { return 'dusk'; }
    return 'dawn';
  };

  /* Soft, airbrushed cumulus banks (Fleischer-style): each cloud is a heap
     of soft puffs; light and base shading are laid on with source-atop so
     they stay inside the cloud; the base is feathered flat.             */
  function softPuff(x, cx, cy, r, col, a) {
    var gr = x.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    gr.addColorStop(0, css(col, a));
    gr.addColorStop(0.62, css(col, a * 0.9));
    gr.addColorStop(1, css(col, 0));
    x.fillStyle = gr;
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  function cloudsSoft(x, o) {
    /* o: seed, n, x0, x1, y (base line), w, h, body, shadow, lit, lx, ly, a, spread (y jitter) */
    var r = rng(o.seed), i, j, s = x.getTransform ? x.getTransform().a : 1;
    for (i = 0; i < o.n; i++) {
      var cx = lerp(o.x0, o.x1, (i + 0.1 + r() * 0.8) / o.n), sz = 0.5 + r() * 0.9, w = o.w * sz, h = o.h * (0.7 + r() * 0.5) * sz;
      var base = o.y + (r() - 0.5) * o.h * (o.spread || 0.5), lobes = [], m = 10 + Math.floor(r() * 8);
      for (j = 0; j < m; j++) {
        var a = r(), env2 = Math.sin(Math.PI * (0.06 + a * 0.88)), rr = h * (0.22 + r() * 0.3) * (0.45 + 0.55 * env2);
        lobes.push([cx - w * 0.5 + w * a, base - rr * 0.6 - h * 0.62 * env2 * (0.55 + r() * 0.45), rr]);
      }
      /* its own canvas (no seams between clouds) */
      var bx0 = cx - w * 0.5 - h, by0 = base - h * 2.2, bw = w + h * 2, bh = h * 2.6;
      var cv = newCanvas(bw * s, bh * s), c = cv.getContext('2d');
      c.setTransform(s, 0, 0, s, -bx0 * s, -by0 * s);
      for (j = 0; j < lobes.length; j++) { softPuff(c, lobes[j][0], lobes[j][1], lobes[j][2] * 1.3, o.lit, 1); }
      c.globalCompositeOperation = 'source-atop';
      for (j = 0; j < lobes.length; j++) { softPuff(c, lobes[j][0] - o.lx * lobes[j][2] * 0.55, lobes[j][1] - o.ly * lobes[j][2] * 0.55, lobes[j][2] * 1.35, o.body, 1); }
      var sg = c.createLinearGradient(0, base - h * 1.2, 0, base + h * 0.15);
      sg.addColorStop(0, css(o.shadow, 0));
      sg.addColorStop(0.6, css(o.shadow, 0.3));
      sg.addColorStop(1, css(o.shadow, 0.85));
      c.fillStyle = sg;
      c.fillRect(bx0, by0, bw, bh);
      c.globalCompositeOperation = 'destination-out';
      var fg2 = c.createLinearGradient(0, base - h * 0.1, 0, base + h * 0.25);
      fg2.addColorStop(0, 'rgba(0,0,0,0)');
      fg2.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = fg2;
      c.fillRect(bx0, base - h * 0.1, bw, bh);
      x.save();
      x.globalAlpha = o.a == null ? 1 : o.a;
      x.drawImage(cv, bx0, by0, bw, bh);
      x.restore();
    }
  }
  /* a shell burst: flash, then a spray of earth rising and falling */
  function burst(g, spr, x, y, s, age, seed) {
    if (age < 0 || age > 1) { return; }
    if (age < 0.18) {
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, x, y - 10 * s, 90 * s, '#ffd08a', (1 - age / 0.18) * 0.9);
      g.restore();
    }
    var i, k, a;
    for (i = 0; i < 9; i++) {
      k = hash(seed * 13 + i * 7.1);
      var ang = -Math.PI / 2 + (k - 0.5) * 1.3, sp = (40 + hash(seed + i * 3.3) * 60) * s;
      var px = x + Math.cos(ang) * sp * age, py = y + Math.sin(ang) * sp * age * 1.6 + 60 * s * age * age;
      var rr = (8 + hash(seed + i) * 10) * s * (0.6 + age * 1.4);
      a = (1 - age) * 0.9;
      g.globalAlpha = a;
      g.drawImage(spr.cv, px - rr, py - rr, rr * 2, rr * 2);
    }
    g.globalAlpha = 1;
  }

  /* ================================================================== *
   *  BARRICADE — uprising and street fighting: Warsaw, Paris, Prague    *
   *  params: fires 0–3, n, flags, ruins (+ nation)                      *
   * ================================================================== */
  var FLAG_NAT = { pl: 'pl', fr: 'fr', fr_free: 'fr', su: 'su', red: 'su', yu: 'yu', gr: 'gr', it: 'it', us: 'us', uk: 'uk', cz: 'civ', nl: 'civ', be: 'civ', no: 'civ', dk: 'civ', white: 'civ' };
  /* the barricade itself, drawn once: setts, an overturned tram, furniture */
  function barricadeShape(x, rd, s0, off0, off1, L, o) {
    var r = rng(o.seed), i, k, N = 60, top = [], of, hh;
    function P(ofs, h, ds) { return [rd.sx(s0 + (ds || 0), ofs), rd.sy(s0 + (ds || 0), ofs, h)]; }
    /* one bold mass: a lumpy crest of setts, sacks and debris */
    for (k = 0; k <= N; k++) {
      of = lerp(off0, off1, k / N);
      var u = k / N, env2 = Math.pow(Math.sin(Math.PI * clamp(u * 1.08 - 0.04, 0, 1)), 0.35);
      hh = (1.35 + 0.22 * Math.sin(k * 0.7) + 0.18 * Math.sin(k * 2.9 + 1) + (r() - 0.5) * 0.12) * env2;
      top.push(of, hh);
    }
    var mg = x.createLinearGradient(0, P(off0, 1.6)[1], 0, P(off0, 0)[1]);
    mg.addColorStop(0, css(mix(o.dark, o.lit, 0.35)));
    mg.addColorStop(1, css(o.dark));
    x.fillStyle = mg;
    x.beginPath();
    var p0 = P(off0, 0, 0.9); x.moveTo(p0[0], p0[1]);
    for (k = 0; k < top.length; k += 2) { var pt = P(top[k], top[k + 1]); x.lineTo(pt[0], pt[1]); }
    var p1 = P(off1, 0, 0.9); x.lineTo(p1[0], p1[1]);
    x.closePath();
    x.fill();
    /* the sacks along the crest: rounded, lit on top */
    for (k = 30; k < top.length - 6; k += 6) {
      var sp = P(top[k], top[k + 1] - 0.1, -0.1), kk = rd.k(s0, top[k]);
      x.fillStyle = css(mix(o.sand, o.dark, 0.55));
      x.beginPath(); x.ellipse(sp[0], sp[1], kk * 0.36, kk * 0.12, (r() - 0.5) * 0.2, 0, Math.PI * 2); x.fill();
      x.strokeStyle = css(o.rim, 0.6); x.lineWidth = 1;
      x.beginPath(); x.ellipse(sp[0], sp[1], kk * 0.36, kk * 0.12, 0, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    }
    /* the rim of firelight along the crest */
    x.strokeStyle = css(o.rim, 0.9); x.lineWidth = 1.6;
    x.beginPath();
    for (k = 0; k < top.length; k += 2) { var pr = P(top[k], top[k + 1]); if (k === 0) { x.moveTo(pr[0], pr[1]); } else { x.lineTo(pr[0], pr[1]); } }
    x.stroke();
    /* setts: a few lit tops on the near face */
    for (i = 0; i < 70; i++) {
      of = lerp(off0, off1, 0.05 + r() * 0.9);
      var hv = r() * 1.0, q = P(of, hv, -0.55), sc2 = rd.k(s0, of) * 0.16;
      x.fillStyle = css(mix(o.dark, o.lit, 0.3 + r() * 0.25), 0.9);
      x.fillRect(q[0] - sc2 * 0.5, q[1] - sc2 * 0.4, sc2, sc2 * 0.7);
      x.fillStyle = css(o.rim, 0.35 + r() * 0.3);
      x.fillRect(q[0] - sc2 * 0.5, q[1] - sc2 * 0.4, sc2, Math.max(0.8, sc2 * 0.15));
    }
    /* the overturned tram on its side, left of centre, in front of the heap */
    var tA = lerp(off0, off1, 0.08), tB = lerp(off0, off1, 0.46), th = 2.1;
    if (o.noTram) {
      /* a fortress: broken masonry blocks and a line of sandbags instead */
      for (i = 0; i < 16; i++) {
        of = lerp(off0, off1, 0.05 + r() * 0.9);
        var bq = P(of, r() * 0.7, -0.7), bs = rd.k(s0, of) * (0.25 + r() * 0.35);
        x.fillStyle = css(mix(o.brick || o.dark, o.dark, r() * 0.5));
        x.beginPath(); x.moveTo(bq[0] - bs, bq[1]); x.lineTo(bq[0] - bs * 0.7, bq[1] - bs * 0.8); x.lineTo(bq[0] + bs * 0.8, bq[1] - bs * 0.6); x.lineTo(bq[0] + bs, bq[1]); x.closePath(); x.fill();
        x.strokeStyle = css(o.rim, 0.75); x.lineWidth = 1;
        x.beginPath(); x.moveTo(bq[0] - bs * 0.7, bq[1] - bs * 0.8); x.lineTo(bq[0] + bs * 0.8, bq[1] - bs * 0.6); x.stroke();
      }
      return;
    }
    var a0 = P(tA, 0, -0.9), a1 = P(tB, 0, -0.9), b0 = P(tA, th, -0.9), b1 = P(tB, th * 0.96, -0.9);
    x.fillStyle = css(o.tram);
    x.beginPath(); x.moveTo(a0[0], a0[1]); x.lineTo(a1[0], a1[1]); x.lineTo(b1[0], b1[1]);
    x.quadraticCurveTo((b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2 - 6, b0[0], b0[1]); x.closePath(); x.fill();
    /* its roof (now facing us) is a darker band; the windows a dark row */
    x.fillStyle = css(mix(o.tram, o.dark, 0.5));
    x.beginPath(); var c0 = P(tA, th * 0.72, -0.9), c1 = P(tB, th * 0.7, -0.9);
    x.moveTo(b0[0], b0[1]); x.lineTo(b1[0], b1[1]); x.lineTo(c1[0], c1[1]); x.lineTo(c0[0], c0[1]); x.closePath(); x.fill();
    x.fillStyle = css(mix(o.tram, '#000000', 0.6));
    for (k = 0; k < 7; k++) {
      var wa = lerp(tA, tB, 0.06 + k * 0.132), wb = lerp(tA, tB, 0.15 + k * 0.132);
      var w0 = P(wa, 0.55, -0.92), w1 = P(wb, 0.55, -0.92), w2 = P(wb, 1.3, -0.92), w3 = P(wa, 1.3, -0.92);
      x.beginPath(); x.moveTo(w0[0], w0[1]); x.lineTo(w1[0], w1[1]); x.lineTo(w2[0], w2[1]); x.lineTo(w3[0], w3[1]); x.closePath(); x.fill();
    }
    x.strokeStyle = css(o.rim, 0.9); x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(b0[0], b0[1]); x.quadraticCurveTo((b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2 - 6, b1[0], b1[1]); x.lineTo(a1[0], a1[1]); x.stroke();
    /* wheels of the tram bogie, now sideways in the air */
    for (k = 0; k < 2; k++) {
      var wb2 = P(lerp(tA, tB, 0.25 + k * 0.5), th * 0.98, -0.9), wk = rd.k(s0, tA) * 0.32;
      x.fillStyle = css(o.dark); x.beginPath(); x.ellipse(wb2[0], wb2[1] - wk * 0.3, wk, wk * 0.45, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = css(o.rim, 0.7); x.lineWidth = 1; x.beginPath(); x.ellipse(wb2[0], wb2[1] - wk * 0.3, wk, wk * 0.45, 0, Math.PI, Math.PI * 1.9); x.stroke();
    }
    /* beams and a bedstead jutting from the right half */
    x.lineCap = 'butt';
    for (i = 0; i < 7; i++) {
      of = lerp(off0, off1, 0.55 + r() * 0.4);
      var base = P(of, 0.6 + r() * 0.5, -0.3), kk2 = rd.k(s0, of), len2 = (1.2 + r() * 1.4) * kk2, ang = -0.9 + r() * 1.8;
      x.strokeStyle = css(o.wood); x.lineWidth = kk2 * (0.1 + r() * 0.08);
      x.beginPath(); x.moveTo(base[0], base[1]); x.lineTo(base[0] + Math.sin(ang) * len2, base[1] - Math.cos(ang) * len2); x.stroke();
      x.strokeStyle = css(o.rim, 0.75); x.lineWidth = Math.max(1, kk2 * 0.025);
      x.beginPath(); x.moveTo(base[0] + kk2 * 0.04, base[1]); x.lineTo(base[0] + Math.sin(ang) * len2 + kk2 * 0.04, base[1] - Math.cos(ang) * len2); x.stroke();
    }
    var bo = lerp(off0, off1, 0.7), bp = P(bo, 1.2, -0.2), bk = rd.k(s0, bo);
    x.strokeStyle = css(o.dark); x.lineWidth = Math.max(1.2, bk * 0.04);
    x.beginPath();
    x.moveTo(bp[0] - bk * 0.8, bp[1]); x.lineTo(bp[0] - bk * 0.8, bp[1] - bk * 0.9); x.lineTo(bp[0] + bk * 0.8, bp[1] - bk * 1.1); x.lineTo(bp[0] + bk * 0.8, bp[1] - bk * 0.1);
    for (k = 1; k < 6; k++) { x.moveTo(bp[0] - bk * 0.8 + k * bk * 0.27, bp[1] - bk * (0.02 + k * 0.02)); x.lineTo(bp[0] - bk * 0.8 + k * bk * 0.27, bp[1] - bk * (0.92 + k * 0.035)); }
    x.stroke();
    /* a cart wheel leaning at the right end */
    var co = lerp(off0, off1, 0.9), cp = P(co, 0.75, -0.6), ck = rd.k(s0, co);
    x.strokeStyle = css(o.wood); x.lineWidth = ck * 0.08;
    x.beginPath(); x.ellipse(cp[0], cp[1], ck * 0.62, ck * 0.7, 0.2, 0, Math.PI * 2); x.stroke();
    for (k = 0; k < 6; k++) { x.beginPath(); x.moveTo(cp[0], cp[1]); x.lineTo(cp[0] + Math.cos(k * 1.05) * ck * 0.6, cp[1] + Math.sin(k * 1.05) * ck * 0.66); x.stroke(); }
    x.strokeStyle = css(o.rim, 0.8); x.lineWidth = 1.2;
    x.beginPath(); x.ellipse(cp[0], cp[1], ck * 0.62, ck * 0.7, 0.2, Math.PI * 1.1, Math.PI * 1.8); x.stroke();
  }

  SC.barricade = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.barricade.mood(p)), tq = env.tq, time = env.time, i, k;
    var fires = p.fires === true ? 2 : nOf(p.fires, 2, 0, 3), n = nOf(p.n, 6, 1, 14), ruins = bool(p.ruins);
    var bc = barricadeCtx(env) || {}, flags = flagList(p.flags, bc.nation || 'pl'), code = flags[0] || (p.flags ? 'pl' : null);
    var nation = str(p.nation) || FLAG_NAT[code] || bc.nation || 'pl';
    var partisan = bc.partisan !== undefined ? bc.partisan : (nation !== 'su' && nation !== 'us' && nation !== 'uk');
    var fortress = bool(p.fortress) || !!bc.fortress, moscow = !!bc.moscow;
    if (moscow) {
      if (p.fires === undefined) { fires = 0; }
      if (env.mood === SC.barricade.mood(p)) { L = lightOf({ mood: 'snow', pal: null }, 'snow'); }
    }
    var hor = 300, cm = cam(hor, 900, 1.6);
    var rd = curvedRoad(cm, -1.6, 3, 0.36, 0.36, 0, 1, -6, 160);
    var fireCol = moscow ? mix(L.key, L.hor, 0.4) : (L.night || L.fire ? '#ff8a3d' : mix(L.key, '#ff9a4a', 0.4));
    var keyC = (L.fire || fires) && !moscow ? C(fireCol) : L.key, rimC = mix(keyC, moscow ? '#ffffff' : '#ffe0b0', 0.35);
    var wallM = C('#7a6a5e');
    var bgKey = 'b.bg';
    var holes = [], wins = [];
    var bg = plane(g, env, bgKey, function (x) {
      paintSky(x, L, hor, { stars: L.night && !fires ? 90 : 0, seed: 37 });
      /* the city burning at the far end of the street */
      glow(x, rd.sx(80, 0), hor - 10, 700, fireCol, 0.3 + fires * 0.12);
      var sk = rng(38), bx;
      x.fillStyle = css(mix(L.shade, L.haze, 0.35));
      for (bx = X0; bx < X0 + FW; bx += 16 + sk() * 30) {
        var bh = 20 + sk() * 70;
        x.fillRect(bx, hor + 4 - bh, 14 + sk() * 30, bh + 8);
        if (sk() < 0.25) { x.beginPath(); x.moveTo(bx + 6, hor + 4 - bh); x.lineTo(bx + 14, hor - bh - 24); x.lineTo(bx + 22, hor + 4 - bh); x.fill(); }
      }
      hazeBand(x, hor - 120, hor + 6, fireCol, 0, 0.25 + fires * 0.08);
      /* street surface: setts and tram rails running to the fire */
      var sg = x.createLinearGradient(0, hor, 0, H + MY);
      sg.addColorStop(0, css(mix(fireCol, L.shade, 0.35)));
      sg.addColorStop(0.2, css(mix(darkC(L, '#4a4440', 1.2), fireCol, 0.2)));
      sg.addColorStop(1, css(darkC(L, '#3a3634', 1.3)));
      x.fillStyle = sg;
      x.fillRect(X0, hor, FW, H + MY - hor);
      x.strokeStyle = css(rimC, 0.5); x.lineWidth = 1.3;
      var rr2;
      for (rr2 = -0.7; rr2 <= (fortress ? -1 : 0.8); rr2 += 1.5) {
        x.beginPath();
        for (k = -6; k < 150; k += 0.5) { if (k === -6) { x.moveTo(rd.sx(k, rr2), rd.sy(k, rr2, 0)); } else { x.lineTo(rd.sx(k, rr2), rd.sy(k, rr2, 0)); } }
        x.stroke();
      }
      x.strokeStyle = css(L.shade, 0.18); x.lineWidth = 0.8;
      for (k = 0; k < 150; k *= 1.06) {
        x.beginPath(); x.moveTo(rd.sx(k, 7), rd.sy(k, 7, 0)); x.lineTo(rd.sx(k, -7), rd.sy(k, -7, 0)); x.stroke();
        k += 0.3;
      }
      /* both walls of the street */
      if (fortress) { wallM = C('#9a4a36'); }
      var wall = litC(L, wallM, 0.5), wallSh = darkC(L, wallM, 1.2);
      facades(x, rd, { s0: -6, s1: 150, off: 7, seed: 3, wall: mix(wall, wallSh, 0.5), wallSh: wallSh, trim: mix(wall, rimC, 0.3),
        glass: L.shade, door: L.shade, winCol: fireCol, winLit: fires ? 0.12 + fires * 0.05 : 0, hole: mix(fireCol, L.hor, 0.5),
        ruin: ruins, rim: rimC, roof: fortress ? null : L.shade, windows: wins, holes: holes, balcony: !fortress,
        floors: fortress ? [2, 2] : null, arched: fortress });
      facades(x, rd, { s0: -6, s1: 150, off: -7.5, seed: 4, wall: mix(wall, wallSh, 0.3), wallSh: wallSh, trim: mix(wall, rimC, 0.35),
        glass: L.shade, door: L.shade, winCol: fireCol, winLit: fires ? 0.1 + fires * 0.05 : 0, hole: mix(fireCol, L.hor, 0.5),
        ruin: ruins, rim: rimC, roof: fortress ? null : L.shade, windows: wins, holes: holes, balcony: !fortress, sideWall: false,
        floors: fortress ? [2, 3] : null, arched: fortress });
      hazeBand(x, hor - 70, hor, mix(fireCol, L.haze, 0.5), 0, 0.3);
      hazeBand(x, hor, hor + 50, mix(fireCol, L.haze, 0.5), 0.3, 0);
      /* the barricade */
      barricadeShape(x, rd, 10, 6.8, -7.2, L, { seed: 9, lit: litC(L, '#8a8078', 0.5), dark: darkC(L, '#4a4440', 1.3),
        wood: darkC(L, '#5a4030', 1.2), tram: darkC(L, '#6a3a30', 1.1), sand: darkC(L, '#8a7a5a', 1.1), rim: rimC,
        noTram: fortress || moscow, brick: darkC(L, '#9a4a36', 1.0) });
      if (moscow) {
        /* anti-tank hedgehogs across the street beyond the sandbags */
        var hq;
        for (hq = 0; hq < 7; hq++) {
          var ho = lerp(6, -6.5, hq / 6), hs = 18 + hash(hq) * 3;
          hedgehog(x, rd.sx(hs, ho), rd.sy(hs, ho, 0), 2.4 * rd.k(hs, ho), darkC(L, '#3a3a3e', 1.2), rimC);
        }
      }
    });
    if (!cacheOf(env)['b.wins']) {
      wins.sort(function (a, b) { return b[2] - a[2]; });
      cacheOf(env)['b.wins'] = wins.slice(0, 4 + fires * 3);
    }
    wins = cacheOf(env)['b.wins'];
    var pan = (t - 0.5) * 22;
    blit(g, bg, lay(env, pan, 0.35), 0);
    g.save();
    g.translate(lay(env, pan, 0.35), 0);
    /* windows alight */
    for (i = 0; i < wins.length; i++) {
      var w0 = wins[i];
      fxFire(g, w0[0], w0[1] + w0[2] * 1.0, w0[2] * 1.2, w0[2] * 1.8, { t: tq, i: 0.9, seed: i * 3 + 1, glow: true });
    }
    /* smoke rising from the far end, lit from beneath */
    var smk = billowSprite(g, env, 'b.smk', mix(L.shade, '#1c1216', 0.4), fireCol, 0, 0.8, 0.9);
    for (i = 0; i < (moscow ? 0 : 1 + fires); i++) {
      smokeColumn(g, smk, rd.sx(40 + i * 25, (i % 2 ? 4 : -4)), rd.sy(40 + i * 25, 0, 6), 360, 34, tq, { n: 12, wind: 0.25, seed: 50 + i, a: 0.8, rise: 0.05 });
    }
    /* the defenders, backlit by the fires beyond */
    var LL = libLight(env, L, 'b', { x: 0.75, y: -0.25, key: keyC, rim: rimC, back: mix(L.amb, fireCol, 0.3), bk: 0.3, k: 0.14, amb: L.amb, dark: L.shade });
    var cf = code || 'pl';
    var leadX = rd.sx(10.1, 3.4), leadY = rd.sy(10.1, 3.4, 1.4), leadH = 1.82 * rd.k(10.1, 3.4);
    if (code) {
      var fpx = leadX - leadH * 0.38, fpy = leadY - leadH * 1.85;
      flagPole(g, fpx, fpy, leadH * 1.85, L.shade, rimC, Math.max(2, leadH * 0.03));
      clothFlag(g, env, fpx, fpy + 2, leadH * 1.05, cf, { t: time, wind: 0.85, face: 1, dark: L.shade, lit: rimC, lx: -0.8 });
    }
    fig(g, leadX, leadY, leadH, { nation: nation, dress: partisan ? 'partisan' : 'field', pose: env.speaking ? 'speak' : 'point',
      talk: !!env.speaking, face: 1, light: LL, t: tq, seed: 11, gun: env.speaking ? 'none' : 'rifle' });
    var poses = moscow ? ['dig', 'carry', 'dig', 'dig', 'carry', 'dig', 'stand', 'dig'] : ['aim', 'kneel', 'aim', 'throw', 'kneelaim', 'aim', 'kneel', 'aim'];
    for (i = 0; i < n; i++) {
      var so = lerp(5.4, -6, (i + 0.5) / n) + (hash(i * 2.1) - 0.5) * 0.6, ss = 8.7 - hash(i * 3.9) * 0.9;
      var fx2 = rd.sx(ss, so), fy2 = rd.sy(ss, so, 0), fh = 1.78 * rd.k(ss, so) * (0.95 + hash(i) * 0.1);
      var ps = poses[i % poses.length];
      if (moscow) {
        fig(g, fx2, fy2, fh * (ps === 'stand' ? 1 : 0.94), { nation: ps === 'stand' ? 'su' : 'civ', dress: ps === 'stand' ? 'coat' : (hash(i * 3.1) < 0.75 ? 'woman' : 'worker'),
          pose: ps, face: i % 3 === 2 ? -1 : 1, light: LL, t: tq, seed: 20 + i, phase: hash(i * 1.1), hat: ps === 'stand' ? 'ushanka' : undefined });
        continue;
      }
      fig(g, fx2, fy2, fh, { nation: nation, dress: partisan ? 'partisan' : 'field', pose: ps, face: 1, light: LL, t: tq, seed: 20 + i,
        hat: partisan && nation === 'pl' && !bc.ghetto && hash(i * 5.5) < 0.35 ? 'stahl' : (!partisan && nation === 'su' ? (hash(i * 5.5) < 0.6 ? 'ssh40' : 'pilotka') : undefined),
        phase: hash(i * 1.1) });
      if (ps === 'aim' && salvo(tq, 1.9, hash(i * 7.3)) > 0) {
        fx('muzzle', [g, fx2 + fh * 0.62, fy2 - fh * 0.8, fh * 0.12, { ang: 0, t: tq }]);
      }
    }
    g.restore();
    /* embers and ash in the hot wind */
    if (moscow) {
      drift(g, env, { n: 200, wx: -40, wy: 50, seed: 41, size: 2.2, sway: 6, col: css('#ffffff', 0.8) });
    } else {
      fx('embers', [g, W * 0.7 + lay(env, pan, 0.35), hor + 40, 700, 380, { t: time, n: env.quality < 0.6 ? 30 : 60, seed: 5 }]);
      drift(g, env, { n: 90, wx: -30, wy: -26, seed: 41, size: 1.6, sway: 6, col: css(mix(fireCol, '#ffe0a0', 0.4), 0.55) });
    }
    /* foreground: a fallen lamp-post and rubble in silhouette */
    var fgp = plane(g, env, 'b.fg', function (x) {
      var fc = mix(L.shade, '#0a0606', 0.3);
      x.fillStyle = css(fc);
      x.beginPath(); x.moveTo(X0, 500); x.quadraticCurveTo(150, 470, 300, 505); x.quadraticCurveTo(420, 530, 520, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
      x.strokeStyle = css(rimC, 0.8); x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(X0, 500); x.quadraticCurveTo(150, 470, 300, 505); x.stroke();
      var rb = rng(71), q;
      for (q = 0; q < 16; q++) {
        var bx4 = X0 + 60 + rb() * 420, by4 = 490 + rb() * 40, bs = 8 + rb() * 22;
        x.fillStyle = css(fc);
        x.beginPath(); x.moveTo(bx4 - bs, by4); x.lineTo(bx4 - bs * 0.4, by4 - bs * 0.8); x.lineTo(bx4 + bs * 0.6, by4 - bs * 0.6); x.lineTo(bx4 + bs, by4); x.closePath(); x.fill();
        x.strokeStyle = css(rimC, 0.7); x.lineWidth = 1;
        x.beginPath(); x.moveTo(bx4 - bs * 0.4, by4 - bs * 0.8); x.lineTo(bx4 + bs * 0.6, by4 - bs * 0.6); x.stroke();
      }
      x.strokeStyle = css(fc); x.lineWidth = 9;
      x.beginPath(); x.moveTo(1010, H + MY); x.lineTo(1250, 330); x.stroke();
      x.strokeStyle = css(rimC, 0.7); x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(1015, H + MY); x.lineTo(1255, 330); x.stroke();
      x.fillStyle = css(fc);
      x.beginPath(); x.moveTo(1225, 336); x.lineTo(1290, 318); x.lineTo(1300, 340); x.lineTo(1250, 352); x.closePath(); x.fill();
    }, 300, null);
    blit(g, fgp, lay(env, pan, 1.2), 0);
  };
  SC.barricade.mood = function (p) { return (p && p.fires === 0) ? 'night' : 'fire'; };

  /* ------------------------------------------------------------------ *
   *  a smooth cloth flag for hero sizes: the library's flag design      *
   *  (LIB.flagFlat) laid on a finely sliced, softly shaded wave         *
   * ------------------------------------------------------------------ */
  var FRATIO = { us: 0.526, uk: 0.5, su: 0.5, red: 0.5, pl: 0.625, fr: 0.667, fr_free: 0.667, tr: 0.667, jp: 0.667, cn: 0.667, it: 0.667,
    yu: 0.5, gr: 0.667, cz: 0.667, nl: 0.667, be: 0.867, no: 0.727, dk: 0.757, fi: 0.611, ca: 0.5, au: 0.5, eg: 0.667, hu: 0.5, ro: 0.667, bg: 0.6, white: 0.667, gen: 0.62, dark: 0.62 };
  function clothFlag(g, env, x, y, w, code, o) {
    var h = w * (FRATIO[code] || 0.62), s = resOf(g, env), key = 'cf:' + code + ':' + Math.round(w), ca = cacheOf(env), fc = ca[key];
    var l = LB('flagFlat');
    if (!fc) {
      fc = newCanvas(w * s, h * s);
      var c = fc.getContext('2d');
      if (l) { try { l.flagFlat(c, code, 0, 0, w * s, h * s); } catch (e) { l = null; } }
      if (!l) {
        var cols = FB_FLAGS[code] || FB_FLAGS.gen;
        c.fillStyle = cols[0]; c.fillRect(0, 0, w * s, h * s / 3);
        c.fillStyle = cols[1]; c.fillRect(0, h * s / 3, w * s, h * s / 3);
        c.fillStyle = cols[2]; c.fillRect(0, h * s * 2 / 3, w * s, h * s / 3);
      }
      ca[key] = fc;
    }
    /* the waving cloth is composed offscreen: fine slices for the wave, one
       gradient laid over them (source-atop) for the folds' light and shade */
    var ck = 'cfw:' + Math.round(w), cw = ca[ck], amp0 = h * 0.5, bw = Math.ceil(w + 4), bh = Math.ceil(h + amp0 * 2 + 4);
    if (!cw) { cw = ca[ck] = newCanvas(bw * s, bh * s); }
    var cx = cw.getContext('2d');
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = 'source-over';
    cx.clearRect(0, 0, cw.width, cw.height);
    cx.setTransform(s, 0, 0, s, 0, 0);
    var t = num(o.t, 0), wind = clamp(num(o.wind, 0.8), 0, 1), face = o.face === -1 ? -1 : 1, n = Math.max(12, Math.ceil(w / 2.5)), i;
    var dark = o.dark || '#0a0808', lit = o.lit || '#fff0d0', lx = num(o.lx, -0.6) * face, shorten = 0.8 + 0.2 * wind;
    var gr = cx.createLinearGradient(0, 0, w * shorten, 0);
    for (i = 0; i < n; i++) {
      var f = i / n, f2 = (i + 1) / n;
      var ph = t * (2 + wind * 2.6) - f * 6.5;
      var amp = h * 0.09 * (0.3 + wind) * Math.pow(f, 0.8);
      var droop = (1 - wind) * h * 0.8 * Math.pow(f, 1.4);
      var yy = amp0 + 2 + Math.sin(ph) * amp + droop;
      var xa = w * f * shorten, dw = w * (f2 - f) * shorten + 0.6;
      cx.drawImage(fc, fc.width * f, 0, fc.width / n, fc.height, xa, yy, dw, h);
      var slope = Math.cos(ph) * (0.3 + f), v = slope * lx;
      gr.addColorStop(f, v < 0 ? css(lit, clamp(-v * 0.3, 0, 0.32)) : css(dark, clamp(0.14 + v * 0.3, 0, 0.55)));
    }
    cx.globalCompositeOperation = 'source-atop';
    cx.fillStyle = css(dark, 0.18);
    cx.fillRect(0, 0, bw, bh);
    cx.fillStyle = gr;
    cx.fillRect(0, 0, bw, bh);
    if (o.haze) { cx.fillStyle = css(o.hazeCol || '#808080', o.haze); cx.fillRect(0, 0, bw, bh); }
    if (face < 0) {
      g.save(); g.translate(x, 0); g.scale(-1, 1);
      g.drawImage(cw, 0, y - amp0 - 2, bw, bh);
      g.restore();
    } else {
      g.drawImage(cw, x, y - amp0 - 2, bw, bh);
    }
  }
  function flagPole(g, x, y, len, col, rim, w) {
    g.fillStyle = css(col);
    g.fillRect(x - w * 0.5, y, w, len);
    g.fillStyle = css(rim, 0.8);
    g.fillRect(x - w * 0.5, y, Math.max(0.8, w * 0.3), len);
    g.beginPath(); g.arc(x, y - w * 0.4, w * 0.9, 0, Math.PI * 2); g.fillStyle = css(col); g.fill();
  }

  /* ================================================================== *
   *  BRIDGE — Remagen, Arnhem, Nijmegen, the Dnieper crossings          *
   *  params: kind steel·stone·pontoon, tanks, blown, night, rain, n     *
   * ================================================================== */
  function bridgeGeom(kind) {
    var A = kind === 'pontoon' ? [-9, 22] : (kind === 'stone' ? [-58, 72] : [-62, 80]);
    var B = kind === 'pontoon' ? [44, 170] : (kind === 'stone' ? [96, 132] : [112, 162]);
    var dx = B[0] - A[0], dz = B[1] - A[1], l = Math.sqrt(dx * dx + dz * dz);
    return { A: A, B: B, d: [dx / l, dz / l], n: [-dz / l, dx / l], len: l,
      deck: kind === 'pontoon' ? 0.9 : (kind === 'stone' ? 9 : 11), half: kind === 'pontoon' ? 2.2 : 4 };
  }
  /* world point on the bridge: u along, side across (−near … +far), h up (mirror → −h) */
  function bpt(cm, G, u, side, h, mirror) {
    var X = G.A[0] + (G.B[0] - G.A[0]) * u + G.n[0] * side, Z = G.A[1] + (G.B[1] - G.A[1]) * u + G.n[1] * side;
    return [cm.x(X, Z), cm.hor + cm.f * (cm.hc - (mirror ? -h : h)) / Z];
  }
  function bpoly(x, cm, G, pts, mirror) {
    var i, p;
    x.beginPath();
    for (i = 0; i < pts.length; i += 3) {
      p = bpt(cm, G, pts[i], pts[i + 1], pts[i + 2], mirror);
      if (i === 0) { x.moveTo(p[0], p[1]); } else { x.lineTo(p[0], p[1]); }
    }
    x.closePath();
  }
  function bline(x, cm, G, u0, s0, h0, u1, s1, h1, mirror) {
    var a = bpt(cm, G, u0, s0, h0, mirror), b = bpt(cm, G, u1, s1, h1, mirror);
    x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]);
  }
  /* The bridge, back half (far rib, piers, deck) or front half (near rib, rails). */
  function drawBridge(x, cm, G, kind, part, blown, C2, mirror) {
    var i, u, u2, dH = G.deck, S = G.half, gap0 = 0.43, gap1 = 0.6, k;
    function inGap(a) { return blown && a > gap0 && a < gap1; }
    x.lineJoin = 'round';
    if (kind === 'stone') {
      var nA = 7;
      if (part === 'back') {
        for (i = 0; i < nA; i++) {
          u = i / nA; u2 = (i + 1) / nA;
          if (blown && u >= 0.42 && u2 <= 0.72) { continue; }
          /* spandrel wall with the arch cut out */
          x.fillStyle = css(C2.stone);
          x.beginPath();
          var p = bpt(cm, G, u, -S, dH, mirror); x.moveTo(p[0], p[1]);
          p = bpt(cm, G, u2, -S, dH, mirror); x.lineTo(p[0], p[1]);
          p = bpt(cm, G, u2, -S, 0, mirror); x.lineTo(p[0], p[1]);
          for (k = 0; k <= 16; k++) {
            var a = Math.PI * k / 16, uu = lerp(u2 - 0.012, u + 0.012, (1 - Math.cos(a)) / 2), hh = 2.2 + Math.sin(a) * (dH - 3.4);
            p = bpt(cm, G, uu, -S, hh, mirror); x.lineTo(p[0], p[1]);
          }
          p = bpt(cm, G, u, -S, 0, mirror); x.lineTo(p[0], p[1]);
          x.closePath();
          x.fill();
          /* the soffit (underside of the arch) in deep shadow */
          if (mirror) { continue; }
          x.fillStyle = css(C2.dark);
          x.beginPath();
          for (k = 0; k <= 16; k++) {
            var a2 = Math.PI * k / 16, uu2 = lerp(u2 - 0.012, u + 0.012, (1 - Math.cos(a2)) / 2), hh2 = 2.2 + Math.sin(a2) * (dH - 3.4);
            p = bpt(cm, G, uu2, -S, hh2, mirror);
            if (k === 0) { x.moveTo(p[0], p[1]); } else { x.lineTo(p[0], p[1]); }
          }
          for (k = 16; k >= 0; k--) {
            var a3 = Math.PI * k / 16, uu3 = lerp(u2 - 0.012, u + 0.012, (1 - Math.cos(a3)) / 2), hh3 = 2.2 + Math.sin(a3) * (dH - 3.4);
            p = bpt(cm, G, uu3, S, hh3, mirror); x.lineTo(p[0], p[1]);
          }
          x.closePath();
          x.fill();
          /* voussoirs: the lit arch ring */
          x.strokeStyle = css(C2.rim, 0.75); x.lineWidth = 1.4;
          x.beginPath();
          for (k = 0; k <= 16; k++) {
            var a4 = Math.PI * k / 16, uu4 = lerp(u2 - 0.012, u + 0.012, (1 - Math.cos(a4)) / 2), hh4 = 2.2 + Math.sin(a4) * (dH - 3.4);
            p = bpt(cm, G, uu4, -S, hh4, mirror);
            if (k === 0) { x.moveTo(p[0], p[1]); } else { x.lineTo(p[0], p[1]); }
          }
          x.stroke();
        }
        /* cutwaters at the piers */
        for (i = 0; i <= nA; i++) {
          u = i / nA;
          if (blown && u > 0.43 && u < 0.71) { continue; }
          x.fillStyle = css(C2.stoneLit);
          bpoly(x, cm, G, [u - 0.012, -S, 0, u + 0.012, -S, 0, u + 0.012, -S, 3.2, u, -S - 2.2, 2.4, u - 0.012, -S, 3.2], mirror);
          x.fill();
        }
        /* parapet */
        x.fillStyle = css(C2.stoneLit);
        if (blown) {
          bpoly(x, cm, G, [0, -S, dH, 0.42, -S, dH, 0.44, -S, dH + 1.1, 0, -S, dH + 1.1], mirror); x.fill();
          bpoly(x, cm, G, [0.72, -S, dH, 1, -S, dH, 1, -S, dH + 1.1, 0.7, -S, dH + 1.1], mirror); x.fill();
        } else {
          bpoly(x, cm, G, [0, -S, dH, 1, -S, dH, 1, -S, dH + 1.1, 0, -S, dH + 1.1], mirror); x.fill();
        }
        x.strokeStyle = css(C2.rim, 0.9); x.lineWidth = 1.5;
        x.beginPath();
        if (blown) { bline(x, cm, G, 0, -S, dH + 1.1, 0.44, -S, dH + 1.1, mirror); bline(x, cm, G, 0.7, -S, dH + 1.1, 1, -S, dH + 1.1, mirror); }
        else { bline(x, cm, G, 0, -S, dH + 1.1, 1, -S, dH + 1.1, mirror); }
        x.stroke();
      }
      return;
    }
    if (kind === 'pontoon') {
      var np = 26;
      if (part === 'back') {
        for (i = 0; i < np; i++) {
          u = (i + 0.5) / np;
          var tilt = inGap(u) ? 0.6 : 0, du = inGap(u) ? 0.02 : 0;
          x.fillStyle = css(C2.hull);
          bpoly(x, cm, G, [u - 0.014 + du, -S - 0.4, 0.25 + tilt, u + 0.014 + du, -S - 0.4, 0.25, u + 0.012 + du, -S, -0.3, u - 0.012 + du, -S, -0.3], mirror);
          x.fill();
          x.strokeStyle = css(C2.rim, 0.75); x.lineWidth = 1.2;
          x.beginPath(); bline(x, cm, G, u - 0.014 + du, -S - 0.4, 0.25 + tilt, u + 0.014 + du, -S - 0.4, 0.25, mirror); x.stroke();
          if (!mirror) {
            /* the bow wave of the current against each boat */
            x.strokeStyle = css(C2.rim, 0.4); x.lineWidth = 1;
            x.beginPath(); bline(x, cm, G, u - 0.02, -S - 1.4, 0, u + 0.012, -S - 1.4, 0, false); bline(x, cm, G, u - 0.01, -S - 2.6, 0, u + 0.006, -S - 2.6, 0, false); x.stroke();
          }
        }
        /* the deck (treadway), broken where blown */
        x.fillStyle = css(C2.deck);
        if (blown) {
          bpoly(x, cm, G, [0, -S, G.deck, gap0, -S, G.deck, gap0, S, G.deck, 0, S, G.deck], mirror); x.fill();
          bpoly(x, cm, G, [gap1, -S, G.deck, 1, -S, G.deck, 1, S, G.deck, gap1, S, G.deck], mirror); x.fill();
        } else {
          bpoly(x, cm, G, [0, -S, G.deck, 1, -S, G.deck, 1, S, G.deck, 0, S, G.deck], mirror); x.fill();
        }
        x.strokeStyle = css(C2.rim, 0.8); x.lineWidth = 1.2;
        x.beginPath(); bline(x, cm, G, 0, -S, G.deck, blown ? gap0 : 1, -S, G.deck, mirror); if (blown) { bline(x, cm, G, gap1, -S, G.deck, 1, -S, G.deck, mirror); } x.stroke();
      } else {
        /* rope rails on posts */
        x.strokeStyle = css(C2.dark, 0.9); x.lineWidth = 1;
        x.beginPath();
        for (i = 0; i <= 40; i++) {
          u = i / 40;
          if (inGap(u)) { continue; }
          bline(x, cm, G, u, -S, G.deck, u, -S, G.deck + 1.1, mirror);
        }
        bline(x, cm, G, 0, -S, G.deck + 1, blown ? gap0 : 1, -S, G.deck + 1, mirror);
        if (blown) { bline(x, cm, G, gap1, -S, G.deck + 1, 1, -S, G.deck + 1, mirror); }
        x.stroke();
      }
      return;
    }
    /* steel: stone towers, truss side-spans, a through-arch centre span */
    var sp0 = 0.3, sp1 = 0.7, archH = 19;
    function tower(u0, sgn) {
      x.fillStyle = css(sgn < 0 ? C2.stone : C2.stoneLit);
      bpoly(x, cm, G, [u0 - 0.03, sgn * S * 1.6, 0, u0 + 0.03, sgn * S * 1.6, 0, u0 + 0.03, sgn * S * 1.6, dH + 12, u0, sgn * S * 1.6, dH + 17, u0 - 0.03, sgn * S * 1.6, dH + 12], mirror);
      x.fill();
      x.fillStyle = css(C2.dark);
      bpoly(x, cm, G, [u0 - 0.012, sgn * S * 1.6, dH, u0 + 0.012, sgn * S * 1.6, dH, u0 + 0.012, sgn * S * 1.6, dH + 5, u0, sgn * S * 1.6, dH + 6.5, u0 - 0.012, sgn * S * 1.6, dH + 5], mirror);
      x.fill();
      x.strokeStyle = css(C2.rim, 0.8); x.lineWidth = 1.2;
      x.beginPath(); bline(x, cm, G, u0 - 0.03, sgn * S * 1.6, dH + 12, u0, sgn * S * 1.6, dH + 17, mirror); x.stroke();
    }
    function truss(a, b, sgn, hTop) {
      var m = 10, q;
      x.beginPath();
      bline(x, cm, G, a, sgn * S, dH + hTop, b, sgn * S, dH + hTop, mirror);
      for (q = 0; q <= m; q++) {
        var uq = lerp(a, b, q / m);
        if (inGap(uq)) { continue; }
        bline(x, cm, G, uq, sgn * S, dH, uq, sgn * S, dH + hTop, mirror);
        if (q < m && !inGap(lerp(a, b, (q + 1) / m))) { bline(x, cm, G, uq, sgn * S, q % 2 ? dH : dH + hTop, lerp(a, b, (q + 1) / m), sgn * S, q % 2 ? dH + hTop : dH, mirror); }
      }
      x.stroke();
    }
    function arch(sgn) {
      var q, m = 30, prevOk = false;
      x.beginPath();
      for (q = 0; q <= m; q++) {
        var uq = lerp(sp0, sp1, q / m), hq = dH + Math.sin(Math.PI * q / m) * archH;
        if (inGap(uq)) { prevOk = false; continue; }
        var pp = bpt(cm, G, uq, sgn * S, hq, mirror);
        if (!prevOk) { x.moveTo(pp[0], pp[1]); } else { x.lineTo(pp[0], pp[1]); }
        prevOk = true;
      }
      x.stroke();
      x.beginPath();
      for (q = 1; q < 14; q++) {
        var uh = lerp(sp0, sp1, q / 14), hh5 = dH + Math.sin(Math.PI * q / 14) * archH;
        if (inGap(uh)) { continue; }
        bline(x, cm, G, uh, sgn * S, dH, uh, sgn * S, hh5, mirror);
      }
      x.stroke();
    }
    if (part === 'back') {
      tower(0.02, 1); tower(0.98, 1);
      /* stone piers under the arch springings */
      for (i = 0; i < 2; i++) {
        var up = i ? sp1 : sp0;
        x.fillStyle = css(C2.stone);
        bpoly(x, cm, G, [up - 0.018, -S, 0, up + 0.018, -S, 0, up + 0.014, -S, dH, up - 0.014, -S, dH], mirror); x.fill();
        x.fillStyle = css(C2.stoneLit);
        bpoly(x, cm, G, [up - 0.018, -S, 0, up - 0.004, -S, 0, up - 0.004, -S, dH, up - 0.014, -S, dH], mirror); x.fill();
      }
      x.strokeStyle = css(C2.steelFar); x.lineWidth = 2.2;
      arch(1);
      truss(0.02, sp0, 1, 5.5); truss(sp1, 0.98, 1, 5.5);
      /* deck girder */
      x.fillStyle = css(C2.deck);
      if (blown) {
        bpoly(x, cm, G, [0, -S, dH, gap0, -S, dH, gap0, -S, dH - 1.8, 0, -S, dH - 1.8], mirror); x.fill();
        bpoly(x, cm, G, [gap1, -S, dH, 1, -S, dH, 1, -S, dH - 1.8, gap1, -S, dH - 1.8], mirror); x.fill();
        /* the fallen centre: the span slumped into the river */
        x.fillStyle = css(C2.dark);
        bpoly(x, cm, G, [gap0, -S, dH - 1.8, gap0 + 0.03, -S, dH - 2.5, 0.51, -S, 1.2, 0.54, -S, 0.4, 0.5, -S, -0.6, gap0 - 0.004, -S, dH - 3], mirror); x.fill();
        bpoly(x, cm, G, [gap1, -S, dH - 1.8, gap1 - 0.02, -S, dH - 3, 0.55, -S, 0.8, 0.53, -S, -0.4, gap1 + 0.004, -S, dH - 2.6], mirror); x.fill();
        x.strokeStyle = css(C2.steel); x.lineWidth = 2;
        x.beginPath();
        bline(x, cm, G, gap0, -S, dH, 0.5, -S, 2, mirror); bline(x, cm, G, gap0 + 0.02, -S, dH + 4, 0.47, -S, 6, mirror);
        bline(x, cm, G, gap1, -S, dH, 0.56, -S, 1.5, mirror); bline(x, cm, G, gap1 - 0.02, -S, dH + 5, 0.58, -S, 7, mirror);
        x.stroke();
      } else {
        bpoly(x, cm, G, [0, -S, dH, 1, -S, dH, 1, -S, dH - 1.8, 0, -S, dH - 1.8], mirror); x.fill();
      }
      x.strokeStyle = css(C2.rim, 0.9); x.lineWidth = 1.3;
      x.beginPath(); bline(x, cm, G, 0, -S, dH, blown ? gap0 : 1, -S, dH, mirror); if (blown) { bline(x, cm, G, gap1, -S, dH, 1, -S, dH, mirror); } x.stroke();
    } else {
      x.strokeStyle = css(C2.steel); x.lineWidth = 3;
      arch(-1);
      truss(0.02, sp0, -1, 5.5); truss(sp1, 0.98, -1, 5.5);
      x.strokeStyle = css(C2.rim, 0.7); x.lineWidth = 1;
      arch(-1);
      tower(0.02, -1); tower(0.98, -1);
    }
  }

  SC.bridge = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.bridge.mood(p)), tq = env.tq, time = env.time, i, k;
    var kind = str(p.kind); if (kind !== 'stone' && kind !== 'pontoon') { kind = 'steel'; }
    var blown = bool(p.blown), rain = bool(p.rain), night = L.night, nT = countOf(p.tanks, 2, 4), n = nOf(p.n, 0, 0, 16);
    var hor = 262, cm = cam(hor, 900, 7), G = bridgeGeom(kind);
    var sunX = night ? 980 : 330, sunY = night ? 80 : hor - 50;
    var keyC = night ? L.moon : L.key, rimC = mix(keyC, '#ffffff', 0.35);
    var waterM = C('#2f4a52');
    var C2 = {
      stone: darkC(L, '#6a6258', 1.2), stoneLit: mix(darkC(L, '#6a6258', 1.2), litC(L, '#8a8070', 0.8), 0.45), dark: L.shade,
      steel: mix(L.shade, darkC(L, '#3a3c3e', 1.2), 0.5), steelFar: hazeC(L, darkC(L, '#3a3c3e', 1.2), 0.25),
      deck: darkC(L, '#3a3632', 1.2), hull: darkC(L, '#3c4034', 1.1), rim: rimC
    };
    var bg = plane(g, env, 'r.bg', function (x) {
      paintSky(x, L, hor, { stars: night ? 140 : 0, seed: 43 });
      if (night) { moonDisc(x, sunX, sunY, 14, L); }
      else {
        glow(x, sunX, hor - 10, 800, L.key, 0.45);
        sunDisc(x, sunX, sunY, 17, L, { halo: 12, haloA: 0.45 });
      }
      cloudsSoft(x, { seed: 5, n: 4, x0: X0, x1: X0 + FW, y: 150, w: 420, h: 60, lx: sunX < W / 2 ? -0.7 : 0.7, ly: 0.4, spread: 1,
        body: mix(L.sky[1] || L.zen, L.zen, 0.3), shadow: mix(L.zen, L.shade, 0.3), lit: night ? mix(L.moon, L.zen, 0.4) : mix(L.key, L.hor, 0.3), a: 0.8 });
      /* the far bank: hills and a town with a church */
      var rp = ridge(19, hor - 6, 30, 0.003, 4, 0.2, 6);
      x.fillStyle = css(hazeC(L, darkC(L, '#3a4a3a', 1.1), 0.65));
      silhouette(x, rp, hor + 30); x.fill();
      var tw = rng(47), bx;
      for (bx = 520; bx < 1500; bx += 12 + tw() * 16) {
        var bh = 8 + tw() * 16;
        x.fillStyle = css(hazeC(L, darkC(L, '#4a4040', 1.1), 0.5 + tw() * 0.1));
        x.fillRect(bx, hor + 2 - bh, 10 + tw() * 12, bh + 6);
        x.beginPath(); x.moveTo(bx - 2, hor + 2 - bh); x.lineTo(bx + 7, hor - bh - 7); x.lineTo(bx + 16, hor + 2 - bh); x.fill();
      }
      x.fillStyle = css(hazeC(L, darkC(L, '#4a4040', 1.1), 0.48));
      x.fillRect(880, hor - 44, 12, 48); x.beginPath(); x.moveTo(878, hor - 44); x.lineTo(886, hor - 78); x.lineTo(894, hor - 44); x.fill();
      hazeBand(x, hor - 40, hor + 8, L.haze, 0, 0.55);
      /* water mirroring the sky */
      var wg = x.createLinearGradient(0, hor, 0, H + MY);
      wg.addColorStop(0, css(mix(L.hor, keyC, 0.1)));
      wg.addColorStop(0.3, css(mix(mix(L.hor, L.zen, 0.5), darkC(L, waterM, 1.3), 0.35)));
      wg.addColorStop(1, css(mix(darkC(L, waterM, 1.3), L.shade, 0.3)));
      x.fillStyle = wg;
      x.fillRect(X0, hor + 2, FW, H + MY - hor);
      x.save(); x.translate(sunX, hor + 4); x.scale(0.35, 1);
      glow(x, 0, 60, 300, keyC, 0.3);
      x.restore();
      /* far bank's reflection */
      x.save(); x.globalAlpha = 0.35; x.translate(0, 2 * (hor + 2)); x.scale(1, -1);
      x.fillStyle = css(hazeC(L, darkC(L, '#3a4a3a', 1.1), 0.6)); silhouette(x, rp, hor + 30); x.fill();
      x.restore();
      /* the reflection of the bridge (true perspective mirror), dimmed */
      x.save();
      x.globalAlpha = 0.42;
      drawBridge(x, cm, G, kind, 'back', blown, C2, true);
      drawBridge(x, cm, G, kind, 'front', blown, C2, true);
      x.restore();
      /* ripples */
      var rr = rng(49);
      for (k = 0; k < 140; k++) {
        var z2 = 30 + Math.pow(rr(), 1.3) * 200, yy = cm.y(z2) - cm.f * cm.hc / z2 + cm.f * cm.hc / z2, wx = X0 + rr() * FW;
        yy = cm.hor + cm.f * cm.hc / z2;
        x.fillStyle = css(rr() < 0.5 ? mix(L.hor, keyC, 0.3) : L.shade, 0.18 + rr() * 0.2);
        x.fillRect(wx, yy, (20 + rr() * 90) * 40 / z2, Math.max(0.8, 1.6 * 40 / z2));
      }
      drawBridge(x, cm, G, kind, 'back', blown, C2, false);
    });
    /* the near side: cached for steel and stone; the pontoon's thin rope rails are cheaper as vectors */
    var front = kind === 'pontoon' ? null : plane(g, env, 'r.front', function (x) { drawBridge(x, cm, G, kind, 'front', blown, C2, false); }, Y0, hor + 90);
    var fg = plane(g, env, 'r.fg', function (x) {
      /* the near bank: a lip of earth, reeds and sandbags */
      var fc = mix(L.shade, darkC(L, '#3a3a2a', 1.2), 0.5);
      x.fillStyle = css(fc);
      x.beginPath(); x.moveTo(X0, 462); x.bezierCurveTo(260, 440, 520, 486, 760, 500); x.bezierCurveTo(960, 512, 1180, 492, X0 + FW, 486);
      x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
      x.strokeStyle = css(rimC, 0.85); x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(X0, 462); x.bezierCurveTo(260, 440, 520, 486, 760, 500); x.bezierCurveTo(960, 512, 1180, 492, X0 + FW, 486); x.stroke();
      stalks(x, 60, 460, 1.4, 22, fc, rimC, 3, 0.1);
      stalks(x, 900, 505, 1.2, 18, fc, rimC, 4, 0.12);
      stalks(x, 1180, 492, 1.3, 20, fc, rimC, 5, 0.1);
      for (k = 0; k < 7; k++) {
        var sx = 280 + k * 44, sy = 470 + k * 3;
        x.fillStyle = css(mix(fc, litC(L, '#8a7a5a', 0.4), 0.35));
        x.beginPath(); x.ellipse(sx, sy, 24, 10, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = css(rimC, 0.6); x.lineWidth = 1;
        x.beginPath(); x.ellipse(sx, sy, 24, 10, 0, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
      }
    }, 430, null);
    var pan = (t - 0.5) * 24;
    blit(g, bg, lay(env, pan, 0.4), 0);
    g.save();
    g.translate(lay(env, pan, 0.4), 0);
    /* river fog */
    var fogS = sprite(g, env, 'r.fog', 400, 70, 200, 35, function (x) {
      softFill(x, function (c) { c.ellipse(0, 0, 185, 18, 0, 0, Math.PI * 2); }, css(mix(L.haze, '#ffffff', night ? 0.1 : 0.35), 0.55), 16);
    });
    for (i = 0; i < 6; i++) {
      var fz = 40 + i * 9, fxp = X0 + fract(hash(i * 3.3) + time * 0.012 * (1 + i * 0.2)) * (FW + 400) - 200;
      g.globalAlpha = night ? 0.4 : 0.7;
      g.drawImage(fogS.cv, fxp - 300, cm.hor + cm.f * cm.hc / fz - 30, 600 * 40 / fz * 1.2, 70 * 40 / fz);
    }
    g.globalAlpha = 1;
    /* shell splashes in the river */
    for (i = 0; i < 3; i++) {
      var sa = fract(tq * 0.33 + i * 0.37), si = Math.floor(tq * 0.33 + i * 0.37);
      if (sa < 0.6) {
        var sz = 45 + hash(si * 5 + i) * 60, spx = cm.x(-30 + hash(si * 7 + i) * 110, sz), spy = cm.hor + cm.f * cm.hc / sz, ssc = 40 / sz, age = sa / 0.6;
        var colH = 150 * ssc * Math.sin(Math.min(1, age * 1.4) * Math.PI * 0.5) * (1 - age * 0.35), spread = (10 + 30 * age) * ssc;
        var foam = mix(L.hor, '#ffffff', 0.6);
        g.fillStyle = css(foam, (1 - age) * 0.75);
        g.beginPath();
        g.moveTo(spx - spread, spy);
        g.bezierCurveTo(spx - spread * 0.4, spy - colH * 0.4, spx - spread * 1.2, spy - colH * 0.9, spx - spread * 0.3, spy - colH);
        g.bezierCurveTo(spx, spy - colH * 1.12, spx + spread * 0.5, spy - colH * 1.05, spx + spread * 0.4, spy - colH * 0.95);
        g.bezierCurveTo(spx + spread * 1.2, spy - colH * 0.8, spx + spread * 0.4, spy - colH * 0.4, spx + spread, spy);
        g.closePath(); g.fill();
        g.fillStyle = css(foam, (1 - age) * 0.5);
        for (k = 0; k < 8; k++) {
          var da = hash(si * 11 + k) * Math.PI - Math.PI, dr = (0.6 + hash(si * 3 + k)) * colH * 0.5;
          g.beginPath(); g.arc(spx + Math.cos(da) * dr * 0.5, spy - colH * 0.7 + Math.sin(da) * dr * 0.3 + age * 30 * ssc, 2.2 * ssc, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = css(foam, (1 - age) * 0.6);
        g.beginPath(); g.ellipse(spx, spy, spread * 1.8, 3 * ssc, 0, 0, Math.PI * 2); g.fill();
      }
    }
    /* traffic on the deck: tanks, then men on foot */
    var LL = libLight(env, L, 'r', { x: sunX < W / 2 ? -0.85 : 0.85, y: -0.35, key: keyC, rim: rimC, back: L.rim, bk: 0.35, k: night ? 0.2 : 0.3, amb: L.amb, dark: L.shade });
    var bn = str(p.nation) || bridgeCtx(env, kind), tkKind = { su: 't34', de: 'panzer4', uk: 'sherman', us: 'sherman' }[bn] || 'sherman';
    for (i = 0; i < nT; i++) {
      var u = 0.12 + i * 0.2 + tq * 0.012, onDeck = !(blown && u > 0.4 && u < 0.62);
      if (u > 0.97 || !onDeck) { continue; }
      if (blown && u > 0.35) { continue; }
      var tp = bpt(cm, G, u, 0, G.deck, false), tz = G.A[1] + (G.B[1] - G.A[1]) * u;
      veh(g, tp[0], tp[1], 6.2 * cm.f / tz, { kind: tkKind, face: 1, light: hazedL(env, LL, 'r', 0.15), t: tq, move: true });
    }
    for (i = 0; i < n; i++) {
      var uf = 0.05 + i * 0.045 + tq * 0.02 + hash(i) * 0.02;
      if (uf > 0.97 || (blown && uf > 0.4 && uf < 0.62)) { continue; }
      var fp = bpt(cm, G, uf, -1 + hash(i * 3) * 2, G.deck, false), fz2 = G.A[1] + (G.B[1] - G.A[1]) * uf;
      fig(g, fp[0], fp[1], 1.78 * cm.f / fz2, { nation: bn, pose: 'run', carry: 'port', face: 1, light: LL, t: tq, phase: hash(i * 1.7), seed: 30 + i });
    }
    g.restore();
    if (front) { blit(g, front, lay(env, pan, 0.4), 0); }
    else { g.save(); g.translate(lay(env, pan, 0.4), 0); drawBridge(g, cm, G, kind, 'front', blown, C2, false); g.restore(); }
    /* smoke from the demolition */
    if (blown) {
      var smk = billowSprite(g, env, 'r.smk', mix(L.shade, '#2a2a2e', 0.4), rimC, sunX < W / 2 ? -0.7 : 0.7, 0.3, 0.85);
      var sp2 = bpt(cm, G, 0.52, 0, 2, false);
      smokeColumn(g, smk, sp2[0] + lay(env, pan, 0.4), sp2[1], 300, 30, tq, { n: 10, wind: 0.3, seed: 61, a: 0.7, rise: 0.05 });
    }
    /* the near bank and the officer who waves the men on */
    blit(g, fg, lay(env, pan, 1.1), 0);
    var LO = libLight(env, L, 'ro', { x: sunX < W / 2 ? -0.85 : 0.85, y: -0.35, key: keyC, rim: rimC, back: L.rim, bk: 0.4, k: 0.2, amb: L.amb, dark: L.shade });
    g.save(); g.translate(lay(env, pan, 1.1), 0);
    speaker(g, env, 'bridge', 170, 468, 190, { nation: bn, dress: 'officer', pose: env.speaking ? 'speak' : 'point', idle: 'point', talk: !!env.speaking, face: 1, light: LO, t: tq, seed: 7 });
    fig(g, 330, 474, 170, { nation: bn, pose: 'kneel', face: 1, light: LO, t: tq, seed: 8 });
    g.restore();
    if (rain) {
      fx('rain', [g, { t: tq, n: env.quality < 0.6 ? 160 : 300, ang: 8, len: 22, col: hx(mix(keyC, '#ffffff', 0.3)), a: 0.32, seed: 6 }]);
    }
  };
  SC.bridge.mood = function (p) {
    p = p || {};
    if (bool(p.night)) { return 'night'; }
    if (bool(p.rain)) { return 'day'; }
    return 'dawn';
  };

  /* ================================================================== *
   *  JUNGLE — Burma, New Guinea, Guadalcanal                            *
   *  params: rain, n, mud, river, night, tracers (+ nation)             *
   * ================================================================== */
  /* a rainforest giant: tall pale trunk, buttress roots, a layered crown */
  function jungleTree(x, cx, by, h, o) {
    var r = rng(o.seed), tw = h * 0.035, i, k;
    x.fillStyle = css(o.trunk);
    x.beginPath();
    x.moveTo(cx - tw * 2.6, by);
    x.quadraticCurveTo(cx - tw * 0.8, by - h * 0.08, cx - tw * 0.6, by - h * 0.25);
    x.lineTo(cx - tw * 0.45, by - h * 0.82);
    x.lineTo(cx + tw * 0.45, by - h * 0.82);
    x.lineTo(cx + tw * 0.6, by - h * 0.25);
    x.quadraticCurveTo(cx + tw * 0.8, by - h * 0.08, cx + tw * 2.8, by);
    x.closePath();
    x.fill();
    x.fillStyle = css(o.trunkLit, 0.8);
    x.fillRect(cx + (o.sunLeft ? -tw * 0.55 : tw * 0.2), by - h * 0.8, tw * 0.35, h * 0.62);
    /* crown: flat, layered umbrella masses */
    for (k = 0; k < 3; k++) {
      var cy = by - h * (0.8 + k * 0.07), cw = h * (0.34 - k * 0.07) * (0.8 + r() * 0.4);
      for (i = 0; i < 7; i++) {
        var px = cx + (r() - 0.5) * cw * 1.4, py = cy + (r() - 0.5) * h * 0.04, pr = cw * (0.2 + r() * 0.2);
        x.fillStyle = css(o.leaf);
        x.beginPath(); x.ellipse(px, py, pr, pr * 0.5, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = css(o.leafLit, 0.8);
        x.beginPath(); x.ellipse(px + (o.sunLeft ? -pr * 0.25 : pr * 0.25), py - pr * 0.18, pr * 0.7, pr * 0.25, 0, Math.PI, 0); x.fill();
      }
    }
    /* hanging lianas */
    x.strokeStyle = css(o.trunk, 0.8); x.lineWidth = Math.max(0.6, tw * 0.15);
    for (i = 0; i < 4; i++) {
      var lx0 = cx + (r() - 0.5) * h * 0.4, ly0 = by - h * 0.8;
      x.beginPath(); x.moveTo(lx0, ly0); x.quadraticCurveTo(lx0 + (r() - 0.5) * 30, ly0 + h * 0.3, lx0 + (r() - 0.5) * 20, ly0 + h * (0.4 + r() * 0.35)); x.stroke();
    }
  }
  /* a big foreground leaf (banana / elephant ear) with a lit midrib */
  function bigLeaf(x, bx, by, len, ang, wdt, dark, lit, rim, seed) {
    var r = rng(seed), i, tx = bx + Math.cos(ang) * len, ty = by + Math.sin(ang) * len;
    var nx = -Math.sin(ang), ny = Math.cos(ang);
    x.fillStyle = css(dark);
    x.beginPath();
    x.moveTo(bx, by);
    x.bezierCurveTo(bx + Math.cos(ang) * len * 0.3 + nx * wdt, by + Math.sin(ang) * len * 0.3 + ny * wdt,
      bx + Math.cos(ang) * len * 0.8 + nx * wdt * 0.7, by + Math.sin(ang) * len * 0.8 + ny * wdt * 0.7, tx, ty);
    x.bezierCurveTo(bx + Math.cos(ang) * len * 0.8 - nx * wdt * 0.7, by + Math.sin(ang) * len * 0.8 - ny * wdt * 0.7,
      bx + Math.cos(ang) * len * 0.3 - nx * wdt, by + Math.sin(ang) * len * 0.3 - ny * wdt, bx, by);
    x.fill();
    /* one lit half */
    x.fillStyle = css(lit, 0.55);
    x.beginPath();
    x.moveTo(bx, by);
    x.bezierCurveTo(bx + Math.cos(ang) * len * 0.3 + nx * wdt, by + Math.sin(ang) * len * 0.3 + ny * wdt,
      bx + Math.cos(ang) * len * 0.8 + nx * wdt * 0.7, by + Math.sin(ang) * len * 0.8 + ny * wdt * 0.7, tx, ty);
    x.lineTo(bx, by);
    x.fill();
    /* torn edges: a few slits */
    x.strokeStyle = css(dark);
    x.lineWidth = 2;
    for (i = 0; i < 5; i++) {
      var f = 0.25 + r() * 0.6, mx = bx + Math.cos(ang) * len * f, my = by + Math.sin(ang) * len * f, side = r() < 0.5 ? 1 : -1;
      x.beginPath(); x.moveTo(mx + nx * side * wdt * 0.25, my + ny * side * wdt * 0.25); x.lineTo(mx + nx * side * wdt * 0.95 + Math.cos(ang) * 8, my + ny * side * wdt * 0.95 + Math.sin(ang) * 8); x.stroke();
    }
    x.strokeStyle = css(rim, 0.8); x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(bx, by); x.lineTo(tx, ty); x.stroke();
  }
  function fern(x, cx, by, s, dark, lit, seed) {
    var r = rng(seed), i, j;
    for (i = 0; i < 7; i++) {
      var a = -Math.PI / 2 + (i - 3) * 0.32 + (r() - 0.5) * 0.2, l = s * (0.6 + r() * 0.5);
      x.strokeStyle = css(i % 2 ? dark : mix(dark, lit, 0.4)); x.lineWidth = 1.2;
      x.beginPath(); x.moveTo(cx, by);
      var ex = cx + Math.cos(a) * l, ey = by + Math.sin(a) * l + l * 0.3;
      x.quadraticCurveTo(cx + Math.cos(a) * l * 0.6, by + Math.sin(a) * l * 0.9, ex, ey); x.stroke();
      for (j = 1; j < 9; j++) {
        var f = j / 9, px = lerp(cx, ex, f), py = lerp(by, ey, f) - Math.sin(f * Math.PI) * l * 0.2;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a - 1.2) * l * 0.12 * (1 - f * 0.6), py + Math.sin(a - 1.2) * l * 0.12); x.stroke();
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a + 1.2) * l * 0.12 * (1 - f * 0.6), py + Math.sin(a + 1.2) * l * 0.12); x.stroke();
      }
    }
  }

  SC.jungle = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.jungle.mood(p)), tq = env.tq, time = env.time, i, k;
    var rain = bool(p.rain), mud = bool(p.mud), river = bool(p.river), night = L.night, tracers = bool(p.tracers);
    var n = nOf(p.n, 6, 0, 14), nation = str(p.nation) || jungleCtx(env);
    var hor = 330, sunX = 760, keyC = night ? L.moon : L.key, rimC = mix(keyC, '#ffffff', 0.25);
    var leafD = night ? mix(L.shade, '#0a1a14', 0.5) : darkC(L, '#1f3a22', 1.15), leafL = night ? mix(leafD, L.moon, 0.3) : litC(L, '#5a8a3a', 0.7);
    var bg = plane(g, env, 'j.bg', function (x) {
      paintSky(x, L, hor, { stars: 0, seed: 53 });
      /* a luminous gap in the canopy where the light pours in */
      glow(x, sunX, 40, 520, keyC, night ? 0.25 : 0.55);
      /* far misty ridge (the Owen Stanleys, the Arakan) */
      var rp = ridge(61, hor - 60, 90, 0.004, 4, 0.3, 6);
      x.fillStyle = css(hazeC(L, leafD, 0.72));
      silhouette(x, rp, hor + 60); x.fill();
      hazeBand(x, hor - 120, hor + 20, mix(L.haze, keyC, 0.2), 0, 0.5);
      /* ranks of rainforest giants, each rank hazier */
      var ranks = [[0.62, 0.55, 14], [0.4, 0.75, 10], [0.18, 1.0, 7]];
      for (k = 0; k < ranks.length; k++) {
        var hz = ranks[k][0], sc2 = ranks[k][1], cnt = ranks[k][2];
        for (i = 0; i < cnt; i++) {
          var tx = X0 + (i + 0.3 + hash(k * 17 + i) * 0.5) * FW / cnt;
          if (Math.abs(tx - sunX) < 90 * sc2 && k === 2) { tx += 180; }
          jungleTree(x, tx, hor + 30 + (1 - hz) * 60, (420 + hash(i * 3 + k) * 180) * sc2, { seed: 100 + k * 20 + i, sunLeft: tx > sunX,
            trunk: hazeC(L, night ? L.shade : darkC(L, '#5a5a48', 1.2), hz), trunkLit: hazeC(L, rimC, hz + 0.1),
            leaf: hazeC(L, leafD, hz), leafLit: hazeC(L, leafL, hz) });
        }
        hazeBand(x, Y0, hor + 100, mix(L.haze, keyC, 0.12), 0.08, 0.3 - k * 0.08);
      }
      if (!night) { godRays(x, sunX, -60, 9, 620, 0.55, keyC, 0.1, 7, Math.PI * 0.56); }
      /* the ground: the track or a river */
      var gy = hor + 80;
      if (river) {
        var wg = x.createLinearGradient(0, gy, 0, H + MY);
        wg.addColorStop(0, css(mix(L.hor, keyC, 0.2)));
        wg.addColorStop(1, css(mix(darkC(L, '#3a4a30', 1.2), L.shade, 0.4)));
        x.fillStyle = wg;
        x.fillRect(X0, gy, FW, H + MY - gy);
        x.fillStyle = css(leafD);
        x.beginPath(); x.moveTo(X0, gy + 6); for (k = X0; k <= X0 + FW; k += 30) { x.lineTo(k, gy - 4 - 10 * hash(k)); } x.lineTo(X0 + FW, gy + 10); x.closePath(); x.fill();
        x.save(); x.translate(sunX, gy + 30); x.scale(0.3, 1);
        glow(x, 0, 60, 320, keyC, night ? 0.2 : 0.45);
        x.restore();
        for (k = 0; k < 14; k++) {
          var rx2 = X0 + (k + 0.3 + hash(k * 9.1) * 0.5) * FW / 14, rw2 = 6 + hash(k * 4.4) * 10;
          var rg2 = x.createLinearGradient(0, gy, 0, gy + 150);
          rg2.addColorStop(0, css(k % 2 ? L.shade : mix(L.hor, rimC, 0.3), 0.45)); rg2.addColorStop(1, css(L.shade, 0));
          x.fillStyle = rg2; x.fillRect(rx2, gy, rw2, 150);
        }
        for (k = 0; k < 80; k++) {
          var wy = gy + 10 + Math.pow(hash(k * 1.3), 1.4) * 250, ww = 20 + hash(k * 2.7) * 120 * (wy - gy) / 100;
          x.fillStyle = css(k % 3 ? mix(L.hor, keyC, 0.3) : L.shade, 0.25);
          x.fillRect(X0 + hash(k * 4.1) * FW, wy, ww, 1.2 + (wy - gy) / 120);
        }
      } else {
        var gg = x.createLinearGradient(0, gy - 20, 0, H + MY);
        gg.addColorStop(0, css(hazeC(L, darkC(L, '#3a4428', 1.1), 0.4)));
        gg.addColorStop(1, css(darkC(L, mud ? '#3a2c1c' : '#2a3420', 1.2)));
        x.fillStyle = gg;
        x.fillRect(X0, gy - 20, FW, H + MY - gy + 20);
        /* the track: a muddy ribbon winding back into the green */
        trackRibbon(x, [X0 - 60, 560, 300, 470, 700, gy + 30, 980, gy - 6], 260, 30, mud ? darkC(L, '#5a4028', 1.1) : darkC(L, '#4a4430', 1.1), 0.9, 10);
        if (mud) {
          for (k = 0; k < 22; k++) {
            var py = gy + 20 + hash(k * 3.3) * 220, px = lerp(900, 0, (py - gy) / 240) + (hash(k * 5.1) - 0.5) * 160;
            x.fillStyle = css(mix(L.hor, keyC, 0.3), 0.35 + hash(k) * 0.3);
            x.beginPath(); x.ellipse(px, py, 16 + (py - gy) * 0.25, 2 + (py - gy) * 0.02, 0, 0, Math.PI * 2); x.fill();
          }
        }
        for (k = 0; k < 26; k++) { fern(x, X0 + hash(k * 7.7) * FW, gy + 10 + hash(k * 2.2) * 120, 26 + hash(k) * 30, leafD, leafL, 400 + k); }
      }
    });
    function jungleFg(x) {
      var fd = night ? L.shade : mix(leafD, L.shade, 0.45), fl = night ? mix(L.shade, L.moon, 0.2) : mix(leafL, leafD, 0.35);
      bigLeaf(x, X0 + 20, H + 50, 330, -1.2, 80, fd, fl, rimC, 1);
      bigLeaf(x, X0 + 60, H + 90, 300, -0.75, 70, fd, fl, rimC, 2);
      bigLeaf(x, X0 - 40, 120, 360, 0.2, 70, fd, fl, rimC, 3);
      bigLeaf(x, W + 140, H + 60, 360, -2.1, 85, fd, fl, rimC, 4);
      bigLeaf(x, W + 150, 90, 380, 2.95, 80, fd, fl, rimC, 5);
      bigLeaf(x, W + 80, H + 90, 260, -1.75, 55, fd, fl, rimC, 6);
      /* lianas hanging into frame */
      x.strokeStyle = css(fd); x.lineWidth = 3;
      x.beginPath(); x.moveTo(300, Y0); x.quadraticCurveTo(330, 60, 290, 170); x.stroke();
      x.beginPath(); x.moveTo(1050, Y0); x.quadraticCurveTo(1010, 90, 1060, 210); x.stroke();
    }
    var pan = (t - 0.5) * 26;
    blit(g, bg, lay(env, pan, 0.3), 0);
    /* light shafts through the canopy, dust hanging in them */
    if (!night) {
      fx('dust', [g, sunX - 80 + lay(env, pan, 0.3), 80, 240, 300, { t: time, n: 40, col: hx(keyC), a: 0.5 }]);
    }
    /* the patrol, single file along the track (or wading the river) */
    var LL = libLight(env, L, 'j', { x: 0.4, y: -0.9, key: keyC, rim: rimC, back: L.rim, bk: 0.4, k: night ? 0.2 : 0.3, amb: L.amb, dark: L.shade });
    var cm = cam(hor + 60, 700, 0.95), gyW = hor + 80;
    var riverG = null;
    if (river) {
      riverG = g.createLinearGradient(0, gyW, 0, H + MY);
      riverG.addColorStop(0, css(mix(L.hor, keyC, 0.2)));
      riverG.addColorStop(1, css(mix(darkC(L, '#3a4a30', 1.2), L.shade, 0.4)));
    }
    g.save();
    g.translate(lay(env, pan, 0.5), 0);
    for (i = n - 1; i >= 0; i--) {
      var z = 6.6 + i * 1.7 + hash(i * 2.9) * 0.5, gx = lerp(470, 1010, clamp((z - 6.6) / 18, 0, 1));
      var fx0 = gx - tq * 6 * (8 / z) + (river ? 0 : Math.sin(z) * 16), fy0 = cm.y(z) + (river ? 10 : 0), fh = 1.75 * cm.f / z;
      if (river) { fy0 += fh * 0.42; }
      fig(g, fx0, fy0, fh, { nation: nation, pose: 'walk', carry: river ? 'port' : (hash(i) < 0.5 ? 'slung' : 'port'), face: -1, light: LL, t: tq,
        phase: hash(i * 1.3), seed: 60 + i, hat: nation === 'au' || nation === 'uk' ? 'slouch' : undefined });
      if (river) {
        /* the water closes over their legs */
        var wy2 = fy0 - fh * 0.42;
        g.fillStyle = riverG;
        g.fillRect(fx0 - fh * 0.5, wy2, fh, fh * 0.47);
        g.strokeStyle = css(rimC, 0.7); g.lineWidth = 1;
        g.beginPath(); g.ellipse(fx0, wy2, fh * 0.3, fh * 0.03, 0, 0, Math.PI * 2); g.stroke();
        g.fillStyle = css(mix(L.hor, '#ffffff', 0.3), 0.25);
        g.beginPath(); g.ellipse(fx0 + fh * 0.18, wy2 + 1, fh * 0.2, fh * 0.018, 0, 0, Math.PI * 2); g.fill();
      }
    }
    /* the patrol leader turns and signals (speaks) at the front */
    if (n) {
      var lz = 5.2, lh = 1.75 * cm.f / lz, ly = cm.y(lz) + (river ? 10 + lh * 0.42 : 0), lxx = 330 - tq * 2;
      fig(g, lxx, ly, lh, { nation: nation, pose: env.speaking ? 'speak' : 'point', talk: !!env.speaking, face: 1,
        light: LL, t: tq, seed: 59, hat: nation === 'au' || nation === 'uk' ? 'slouch' : undefined });
      if (river) {
        g.fillStyle = riverG;
        g.fillRect(lxx - lh * 0.5, ly - lh * 0.42, lh, lh * 0.47);
        g.strokeStyle = css(rimC, 0.8); g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(lxx, ly - lh * 0.42, lh * 0.3, lh * 0.035, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    g.restore();
    if (tracers) {
      for (i = 0; i < 3; i++) {
        var tp = fract(tq * 0.8 + i * 0.33);
        if (tp < 0.4) { fx('tracers', [g, 1300, 200 + i * 60, 200, 330 + i * 30, { t: tq, n: 3, col: night ? '#ff6a4a' : '#ffcf6a', speed: 1.4, w: 2 }]); }
      }
      for (i = 0; i < 2; i++) {
        if (salvo(tq, 1.1, i * 0.5) > 0) { fxGlow(g, 1140 - i * 90, 330 + i * 20, 60, '#ffb060', 0.5); }
      }
    }
    /* the foreground leaves are drawn as vectors: only their own pixels cost */
    g.save(); g.translate(lay(env, pan, 1.3), 0); jungleFg(g); g.restore();
    if (rain) {
      fx('rain', [g, { t: tq, n: Math.round(440 * (0.35 + 0.65 * QUAL)), ang: 6, len: 30, col: hx(mix(keyC, '#ffffff', 0.4)), a: 0.4, seed: 8 }], function () {
        streakFx(g, env, { n: 440, vx: 120, vy: 1500, dx: 0.1, dy: 1, len: 30, seed: 8, w: 1, col: css(mix(keyC, '#ffffff', 0.4), 0.35) });
      });
      fx('fog', [g, hor + 40, 120, { t: time, col: hx(mix(L.haze, '#ffffff', 0.2)), a: 0.35, seed: 3 }]);
    }
    if (night) { flare(g, 520 + Math.sin(time * 0.25) * 30, 70 + t * 70, 0.9, tq); }
  };
  SC.jungle.mood = function (p) { return (p && bool(p.night)) ? 'night' : 'jungle'; };

  /* ================================================================== *
   *  MOUNTAIN — Monte Cassino, the Caucasus, the Winter Line            *
   *  params: snow, monastery (true | "ruins"), n, guns, mules, night    *
   * ================================================================== */
  /* A pack mule (the library has none): side view, drawn in the library's
     two-tone look via LIB.shape, cached per walk frame and size.        */
  function mulePath(p, h, fr) {
    var u = h, L2 = h * 1.0, ph = fr / 8 * Math.PI * 2, bob = Math.sin(ph * 2) * 0.01 * u;
    function leg(bx, a, lift) {
      /* a tapered leg pivoting at the body, with a hoof */
      var tx = bx + Math.sin(a) * 0.42 * u, ty = -lift, top = -0.44 * u;
      var nx = Math.cos(a), ny = -Math.sin(a) * 0.1;
      p.moveTo(bx - 0.05 * u, top);
      p.lineTo(bx + 0.05 * u, top);
      p.lineTo((bx + tx) / 2 + 0.028 * u, (top + ty) / 2);
      p.lineTo(tx + 0.02 * u, ty - 0.05 * u);
      p.lineTo(tx + 0.034 * u, ty);
      p.lineTo(tx - 0.03 * u, ty);
      p.lineTo(tx - 0.02 * u, ty - 0.05 * u);
      p.lineTo((bx + tx) / 2 - 0.03 * u, (top + ty) / 2);
      p.closePath();
      return nx + ny;
    }
    leg(-0.34 * L2, Math.sin(ph + Math.PI) * 0.32, Math.max(0, Math.sin(ph + Math.PI + 1.2)) * 0.05 * u);
    leg(0.3 * L2, Math.sin(ph) * 0.32, Math.max(0, Math.sin(ph + 1.2)) * 0.05 * u);
    leg(-0.28 * L2, Math.sin(ph) * 0.3, Math.max(0, Math.sin(ph + 1.2)) * 0.05 * u);
    leg(0.36 * L2, Math.sin(ph + Math.PI) * 0.3, Math.max(0, Math.sin(ph + Math.PI + 1.2)) * 0.05 * u);
    /* body, neck and head as one outline */
    p.moveTo(-0.52 * L2, -0.47 * u);
    p.bezierCurveTo(-0.55 * L2, -0.58 * u, -0.48 * L2, -0.64 * u, -0.38 * L2, -0.63 * u);
    p.bezierCurveTo(-0.1 * L2, -0.6 * u, 0.12 * L2, -0.62 * u, 0.28 * L2, -0.66 * u + bob);
    p.bezierCurveTo(0.38 * L2, -0.74 * u + bob, 0.46 * L2, -0.86 * u + bob, 0.52 * L2, -0.92 * u + bob);
    p.lineTo(0.57 * L2, -0.9 * u + bob);
    p.bezierCurveTo(0.62 * L2, -0.84 * u + bob, 0.68 * L2, -0.74 * u + bob, 0.71 * L2, -0.68 * u + bob);
    p.quadraticCurveTo(0.7 * L2, -0.63 * u + bob, 0.64 * L2, -0.65 * u + bob);
    p.bezierCurveTo(0.58 * L2, -0.68 * u + bob, 0.54 * L2, -0.7 * u + bob, 0.5 * L2, -0.72 * u + bob);
    p.bezierCurveTo(0.46 * L2, -0.64 * u, 0.44 * L2, -0.52 * u, 0.4 * L2, -0.44 * u);
    p.bezierCurveTo(0.3 * L2, -0.34 * u, -0.2 * L2, -0.34 * u, -0.34 * L2, -0.38 * u);
    p.bezierCurveTo(-0.44 * L2, -0.36 * u, -0.5 * L2, -0.4 * u, -0.52 * L2, -0.47 * u);
    p.closePath();
    /* the long ears */
    p.moveTo(0.52 * L2, -0.9 * u + bob); p.quadraticCurveTo(0.44 * L2, -1.04 * u + bob, 0.43 * L2, -1.12 * u + bob); p.quadraticCurveTo(0.5 * L2, -1.02 * u + bob, 0.55 * L2, -0.91 * u + bob); p.closePath();
    p.moveTo(0.55 * L2, -0.91 * u + bob); p.quadraticCurveTo(0.53 * L2, -1.04 * u + bob, 0.55 * L2, -1.1 * u + bob); p.quadraticCurveTo(0.58 * L2, -1.0 * u + bob, 0.58 * L2, -0.9 * u + bob); p.closePath();
    /* tail */
    p.moveTo(-0.5 * L2, -0.6 * u); p.quadraticCurveTo(-0.6 * L2, -0.5 * u, -0.57 * L2, -0.3 * u); p.lineTo(-0.54 * L2, -0.26 * u); p.lineTo(-0.53 * L2, -0.31 * u); p.quadraticCurveTo(-0.55 * L2, -0.5 * u, -0.47 * L2, -0.58 * u); p.closePath();
  }
  function packPath(p, h) {
    var u = h, L2 = h;
    p.rect(-0.24 * L2, -0.72 * u, 0.4 * L2, 0.06 * u);
    p.rect(-0.2 * L2, -0.66 * u, 0.16 * L2, 0.26 * u);
    p.rect(-0.01 * L2, -0.66 * u, 0.15 * L2, 0.24 * u);
    p.moveTo(0.1 * L2, -0.76 * u); p.ellipse(-0.04 * L2, -0.76 * u, 0.14 * L2, 0.045 * u, 0, 0, Math.PI * 2);
  }
  function mule(g, env, x, y, h, face, tq, light, phase) {
    var fr = Math.floor(fract(tq * 0.9 + (phase || 0)) * 8), hq = Math.round(qb(h)), key = 'mule:' + fr + ':' + hq + ':' + face;
    var l = LB('shape');
    var spr = sprite(g, env, key, hq * 1.8, hq * 1.3, hq * 0.9, hq * 1.2, function (x) {
      if (face < 0) { x.scale(-1, 1); }
      if (l && typeof Path2D !== 'undefined') {
        l.shape(x, function (pp) { mulePath(pp, hq, fr); }, { col: '#5a4232', light: light, depth: hq * 0.06, rim: Math.max(1, hq * 0.012) });
        l.shape(x, function (pp) { packPath(pp, hq); }, { col: '#6e6446', light: light, depth: hq * 0.04, rim: Math.max(1, hq * 0.012) });
      } else {
        x.fillStyle = '#2a2018';
        x.beginPath(); mulePath(x, hq, fr); x.fill();
        x.fillStyle = '#3a3428';
        x.beginPath(); packPath(x, hq); x.fill();
      }
    });
    stamp(g, spr, x, y, h / hq);
  }
  /* The abbey on its summit: a long fortress-like block of many windows, a
     cloister roofline, the basilica dome and a campanile; or its ruin.  */
  function abbey(x, cx, by, s, o) {
    var ruin = o.ruin, r = rng(o.seed), i, j;
    var W2 = 200 * s * 0.5, H2 = 26 * s, side = 60 * s;
    /* the receding side wall */
    x.fillStyle = css(o.dark);
    x.beginPath();
    x.moveTo(cx + W2, by); x.lineTo(cx + W2 + side * 0.5, by - side * 0.12); x.lineTo(cx + W2 + side * 0.5, by - side * 0.12 - H2 * 0.9); x.lineTo(cx + W2, by - H2);
    x.closePath(); x.fill();
    /* the front: intact skyline or broken walls */
    x.fillStyle = css(o.wall);
    x.beginPath();
    x.moveTo(cx - W2, by);
    if (ruin) {
      for (i = 0; i <= 26; i++) {
        var fx = cx - W2 + (2 * W2) * i / 26, hh = H2 * (0.25 + r() * 0.75) * (i % 5 === 0 ? 1.1 : 1);
        x.lineTo(fx, by - hh); x.lineTo(fx + W2 / 40, by - hh * (0.6 + r() * 0.4));
      }
    } else {
      x.lineTo(cx - W2, by - H2); x.lineTo(cx + W2, by - H2);
    }
    x.lineTo(cx + W2, by);
    x.closePath();
    x.fill();
    if (!ruin) {
      /* roofs, the dome and the campanile behind the front range */
      x.fillStyle = css(o.roof);
      x.beginPath(); x.moveTo(cx - W2, by - H2); x.lineTo(cx - W2 + 6 * s, by - H2 - 5 * s); x.lineTo(cx + W2 - 6 * s, by - H2 - 5 * s); x.lineTo(cx + W2, by - H2); x.closePath(); x.fill();
      x.fillStyle = css(o.wall);
      x.fillRect(cx - 14 * s, by - H2 - 14 * s, 28 * s, 10 * s);
      x.beginPath(); x.ellipse(cx, by - H2 - 14 * s, 11 * s, 11 * s, 0, Math.PI, 0); x.fill();
      x.fillRect(cx - 1 * s, by - H2 - 30 * s, 2 * s, 6 * s);
      x.fillRect(cx + W2 * 0.55, by - H2 - 22 * s, 8 * s, 22 * s);
      x.beginPath(); x.moveTo(cx + W2 * 0.55 - 1 * s, by - H2 - 22 * s); x.lineTo(cx + W2 * 0.55 + 4 * s, by - H2 - 29 * s); x.lineTo(cx + W2 * 0.55 + 9 * s, by - H2 - 22 * s); x.fill();
      x.strokeStyle = css(o.rim, 0.85); x.lineWidth = 1.2;
      x.beginPath(); x.ellipse(cx, by - H2 - 14 * s, 11 * s, 11 * s, 0, Math.PI * (o.sunLeft ? 1 : 1.5), Math.PI * (o.sunLeft ? 1.5 : 2)); x.stroke();
    }
    /* windows: five tiers, blown out in the ruin */
    for (j = 0; j < 5; j++) {
      for (i = 0; i < 34; i++) {
        var wx = cx - W2 + (i + 0.5) * (2 * W2 / 34), wy = by - H2 + (j + 0.6) * H2 / 5.6;
        if (ruin && r() < 0.35) { continue; }
        x.fillStyle = css(ruin ? o.hole : o.win);
        x.fillRect(wx - 0.9 * s, wy, 1.8 * s, 2.4 * s);
      }
    }
    /* the rim of the key light on the front's top edge and the lit corner */
    x.strokeStyle = css(o.rim, 0.9); x.lineWidth = 1.4;
    x.beginPath();
    if (!ruin) { x.moveTo(cx - W2, by - H2); x.lineTo(cx + W2, by - H2); }
    x.moveTo(o.sunLeft ? cx - W2 : cx + W2, by); x.lineTo(o.sunLeft ? cx - W2 : cx + W2, by - H2 * (ruin ? 0.6 : 1));
    x.stroke();
    if (ruin) {
      /* rubble slopes spilling from the walls */
      x.fillStyle = css(mix(o.wall, o.dark, 0.4));
      x.beginPath(); x.moveTo(cx - W2 - 20 * s, by + 8 * s);
      for (i = 0; i <= 12; i++) { x.lineTo(cx - W2 - 20 * s + (2 * W2 + 40 * s) * i / 12, by - (2 + r() * 5) * s); }
      x.lineTo(cx + W2 + 20 * s, by + 8 * s); x.closePath(); x.fill();
    }
  }
  function olive(x, cx, by, h, dark, lit, seed) {
    var r = rng(seed), i;
    x.strokeStyle = css(dark); x.lineCap = 'round';
    x.lineWidth = h * 0.06;
    x.beginPath(); x.moveTo(cx, by); x.bezierCurveTo(cx - h * 0.1, by - h * 0.3, cx + h * 0.12, by - h * 0.45, cx + h * 0.02, by - h * 0.6); x.stroke();
    x.lineWidth = h * 0.03;
    for (i = 0; i < 4; i++) {
      var a = -Math.PI / 2 + (i - 1.5) * 0.5;
      x.beginPath(); x.moveTo(cx + h * 0.02, by - h * 0.55); x.lineTo(cx + Math.cos(a) * h * 0.35, by - h * 0.55 + Math.sin(a) * h * 0.3); x.stroke();
    }
    for (i = 0; i < 9; i++) {
      var px = cx + (r() - 0.5) * h * 0.8, py = by - h * (0.65 + r() * 0.3);
      x.fillStyle = css(r() < 0.5 ? dark : lit, 0.9);
      x.beginPath(); x.ellipse(px, py, h * (0.1 + r() * 0.1), h * (0.06 + r() * 0.05), 0, 0, Math.PI * 2); x.fill();
    }
  }

  SC.mountain = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.mountain.mood(p)), tq = env.tq, time = env.time, i, k;
    var snow = bool(p.snow) || L.mood === 'snow', night = L.night, mon = p.monastery;
    var monastery = !!mon && mon !== 'false', ruin = (typeof mon === 'string' && /ruin|bomb|destroy|rubble/.test(mon.toLowerCase())) ||
      (monastery && mon !== 'intact' && abbeyRuined(env));
    var n = nOf(p.n, 5, 0, 14), nG = countOf(p.guns, 2, 4), nM = countOf(p.mules, 3, 6), nation = str(p.nation) || mountainCtx(env) || 'uk';
    var hor = 330, sunX = night ? 1060 : 250, sunY = night ? 70 : 200, sunLeft = sunX < W / 2;
    var keyC = night ? L.moon : L.key, rimC = mix(keyC, '#ffffff', 0.4);
    var rockM = C(snow ? '#7a7a80' : '#8a7058'), grassM = C(snow ? '#d7e1ea' : '#6a6a3a');
    var bg = plane(g, env, 'n.bg', function (x) {
      paintSky(x, L, hor, { stars: night ? 160 : 0, seed: 59 });
      if (night) { moonDisc(x, sunX, sunY, 15, L); }
      else { glow(x, sunX, sunY + 60, 700, L.key, 0.5); if (!snow) { sunDisc(x, sunX, sunY, 18, L, { halo: 12, haloA: 0.5 }); } }
      wisps(x, L, { seed: 11, n: 12, y0: 40, y1: 230, w: 620, h: 8, sunX: sunX, body: mix(L.sky[1] || L.zen, L.zen, 0.4),
        lit: night ? L.moon : mix(L.key, '#ffffff', 0.2), a: 0.7 });
      /* the high range behind (Monte Cairo), snow-capped in winter */
      massif(x, L, { seed: 7 + vsOf(env) % 50, base: hor - 40, amp: 170, freq: 0.0026, oct: 5, sharp: 0.55, sunX: sunX, step: 4,
        dark: hazeC(L, darkC(L, rockM, 1.1), 0.55), lit: hazeC(L, litC(L, rockM, 0.95), 0.5), rim: hazeC(L, rimC, 0.3),
        snowY: snow ? hor - 110 : hor - 185, snowDark: hazeC(L, mix(darkC(L, '#d7e1ea', 1.3), L.amb, 0.3), 0.45), snowLit: hazeC(L, litC(L, '#eef3f7'), 0.35),
        mist: 0.55, mistDepth: 30, gullies: 40 });
      hazeBand(x, hor - 120, hor + 10, L.haze, 0, 0.5);
      /* the monastery hill (or a nearer mountain) at the right third */
      var hp = [], xx;
      for (xx = X0 - 10; xx <= X0 + FW + 10; xx += 5) {
        var u = (xx - 860) / 520, bump = Math.exp(-u * u * 2.2) * 190 + Math.exp(-Math.pow((xx - 300) / 380, 2)) * 70;
        var yy = hor + 70 - bump + (fbm(xx * 0.01 + 3, 4) - 0.5) * 18;
        if (monastery && Math.abs(xx - 860) < 150) { yy = Math.min(yy, hor + 70 - 185 + Math.pow((xx - 860) / 150, 2) * 20); }
        hp.push(xx, yy);
      }
      massif(x, L, { pts: hp, seed: 9, base: hor + 70, amp: 200, sunX: sunX, win: 60,
        dark: hazeC(L, darkC(L, rockM, 1.2), 0.3), lit: hazeC(L, litC(L, rockM, 0.9), 0.25), rim: rimC,
        snowY: snow ? hor - 60 : null, snowDark: hazeC(L, mix(darkC(L, '#d7e1ea', 1.3), L.amb, 0.3), 0.25), snowLit: hazeC(L, litC(L, '#eef3f7'), 0.2),
        mist: 0.45, mistDepth: 50, gullies: 60 });
      /* the switchback road climbing to the summit */
      x.strokeStyle = css(hazeC(L, litC(L, '#b8a488', 0.7), 0.3), 0.7); x.lineWidth = 1.6;
      x.beginPath();
      var zx = 700, zy = hor + 60;
      x.moveTo(zx, zy);
      for (k = 0; k < 7; k++) { zx += (k % 2 ? -1 : 1) * (120 - k * 12); zy -= 22; x.lineTo(zx, zy); }
      x.stroke();
      if (monastery) {
        abbey(x, 860, hor - 113, 1.25, { ruin: ruin, seed: 3, sunLeft: sunLeft,
          wall: hazeC(L, ruin ? darkC(L, '#8a8074', 1.0) : mix(litC(L, '#cfc3ae', 0.85), darkC(L, '#cfc3ae', 1.1), 0.25), 0.22),
          dark: hazeC(L, darkC(L, '#a09482', 1.2), 0.25), roof: hazeC(L, darkC(L, '#6a4a3a', 1.1), 0.25),
          win: hazeC(L, night ? mix(L.key, '#402010', 0.5) : darkC(L, '#3a3430', 1.3), 0.2), hole: hazeC(L, mix(L.hor, L.shade, 0.3), 0.2), rim: rimC });
      }
      hazeBand(x, hor - 20, hor + 90, L.haze, 0, 0.3);
      /* the valley floor: the Liri / Rapido plain */
      var vg = x.createLinearGradient(0, hor + 60, 0, H + MY);
      vg.addColorStop(0, css(hazeC(L, litC(L, grassM, 0.8), 0.35)));
      vg.addColorStop(1, css(darkC(L, grassM, 1.2)));
      x.fillStyle = vg;
      x.beginPath(); x.moveTo(X0, hor + 72); for (xx = X0; xx <= X0 + FW; xx += 20) { x.lineTo(xx, hor + 66 + Math.sin(xx * 0.01) * 4); } x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
    });
    var fg = plane(g, env, 'n.fg', function (x) {
      /* the near slope: a rocky ridge with the mule path, and olive trees */
      var fc = night ? L.shade : mix(darkC(L, rockM, 1.2), L.shade, 0.35), fl = night ? mix(L.shade, L.moon, 0.2) : mix(fc, litC(L, rockM, 0.7), 0.4);
      x.fillStyle = css(fc);
      x.beginPath();
      x.moveTo(X0, 330);
      x.bezierCurveTo(140, 330, 320, 380, 520, 430);
      x.bezierCurveTo(760, 490, 1000, 470, X0 + FW, 440);
      x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
      x.fillStyle = css(fl);
      x.beginPath();
      x.moveTo(X0, 330);
      x.bezierCurveTo(140, 330, 320, 380, 520, 430);
      x.bezierCurveTo(760, 490, 1000, 470, X0 + FW, 440);
      x.lineTo(X0 + FW, 470); x.bezierCurveTo(1000, 500, 760, 520, 520, 462); x.bezierCurveTo(320, 410, 140, 360, X0, 360);
      x.closePath(); x.fill();
      x.strokeStyle = css(rimC, 0.9); x.lineWidth = 2;
      x.beginPath(); x.moveTo(X0, 330); x.bezierCurveTo(140, 330, 320, 380, 520, 430); x.bezierCurveTo(760, 490, 1000, 470, X0 + FW, 440); x.stroke();
      var r = rng(81);
      for (k = 0; k < 10; k++) {
        var rx = X0 + 60 + r() * (FW - 120);
        var ry = rx < 520 ? lerp(335, 430, (rx - X0) / (520 - X0)) : lerp(430, 445, (rx - 520) / 760);
        rock(x, rx, ry + 40 + r() * 60, 40 + r() * 70, 24 + r() * 30, fc, fl, rimC, sunLeft, 90 + k);
      }
      if (!snow) {
        olive(x, 120, 345, 150, mix(fc, L.shade, 0.3), fl, 5);
        olive(x, 1180, 452, 170, mix(fc, L.shade, 0.3), fl, 6);
      } else {
        for (k = 0; k < 5; k++) { rock(x, 200 + k * 230, 470 + (k % 2) * 30, 90, 20, mix(fc, '#ffffff', 0.55), '#f2f6f8', rimC, sunLeft, 120 + k); }
      }
    }, 320, null);
    var pan = (t - 0.5) * 24;
    blit(g, bg, lay(env, pan, 0.2), 0);
    g.save(); g.translate(lay(env, pan, 0.2), 0);
    /* shells bursting on the hillside and about the abbey */
    var smk = billowSprite(g, env, 'n.smk', mix(L.shade, '#3a3430', 0.4), rimC, sunLeft ? -0.7 : 0.7, 0.3, 0.85);
    for (i = 0; i < 3; i++) {
      var ba = fract(tq * 0.4 + i * 0.33), bi = Math.floor(tq * 0.4 + i * 0.33);
      if (ba < 0.7) { burst(g, smk, 760 + hash(bi * 5 + i) * 220, hor - 60 + hash(bi * 3 + i) * 90, 0.6, ba / 0.7, bi * 9 + i); }
    }
    if (monastery && ruin) { smokeColumn(g, smk, 880, hor - 120, 260, 34, tq, { n: 12, wind: 0.45, seed: 71, a: 0.7, rise: 0.05 }); }
    if (night) { flare(g, 820 + Math.sin(time * 0.3) * 20, 60 + t * 60, 0.9, tq); }
    g.restore();
    blit(g, fg, lay(env, pan, 0.9), 0);
    /* on the path: soldiers and mules climbing toward the left */
    var LL = libLight(env, L, 'n', { x: sunLeft ? -0.8 : 0.8, y: -0.5, key: keyC, rim: rimC, back: L.rim, bk: 0.4, k: night ? 0.2 : 0.32, amb: L.amb, dark: L.shade });
    g.save(); g.translate(lay(env, pan, 0.9), 0);
    function pathY(px) { return px < 520 ? lerp(345, 440, (px + 150) / 670) + 8 : lerp(440, 452, (px - 520) / 760) + 8; }
    var walkers = [], w0;
    for (i = 0; i < n; i++) { walkers.push({ kind: 'man', i: i }); if (i < nM) { walkers.push({ kind: 'mule', i: i }); } }
    for (i = n; i < nM; i++) { walkers.push({ kind: 'mule', i: i }); }
    for (k = 0; k < walkers.length; k++) {
      w0 = walkers[k];
      var px2 = 260 + k * 118 - tq * 9 + hash(k * 3.3) * 20, py2 = pathY(px2), sc3 = lerp(0.8, 1.05, clamp((px2 - 200) / 900, 0, 1));
      if (px2 < X0 - 80 || px2 > X0 + FW + 80) { continue; }
      if (w0.kind === 'mule') {
        mule(g, env, px2, py2, 128 * sc3, -1, tq, LL, hash(k));
      } else {
        fig(g, px2, py2, 150 * sc3, { nation: nation, pose: 'walk', carry: 'slung', face: -1, light: LL, t: tq, phase: hash(k * 1.7), seed: 40 + k,
          dress: snow ? 'coat' : 'field' });
      }
    }
    /* the field battery on the ledge, firing at the hill */
    for (i = 0; i < nG; i++) {
      var gx = 930 + i * 150, gy = 492 + i * 12, fl2 = salvo(tq, 2.4, 0.2 + i * 0.4);
      veh(g, gx, gy, 170, { kind: 'fieldgun', face: -1, light: LL, t: tq, fire: fl2, gun: 24 });
      if (fl2 > 0) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, gx - 110, gy - 60, 200, '#ffb25a', 0.45 * fl2); g.restore(); }
      fig(g, gx + 60, gy + 4, 120, { nation: nation, pose: 'kneel', face: -1, light: LL, t: tq, seed: 50 + i, gun: 'none' });
    }
    /* an officer at the path's head, speaking or scanning the heights */
    if (n || nG) {
      speaker(g, env, 'mountain', 190, pathY(190) + 2, 170, { nation: nation, dress: 'officer', pose: env.speaking ? 'speak' : 'binoc', idle: 'stand', talk: !!env.speaking, face: 1, light: LL, t: tq, seed: 3 });
    }
    g.restore();
    if (snow) { drift(g, env, { n: 220, wx: -50, wy: 60, seed: 13, size: 2.2, sway: 5, col: css('#ffffff', 0.8) }); }
  };
  SC.mountain.mood = function (p) {
    p = p || {};
    if (bool(p.night)) { return 'night'; }
    if (bool(p.snow)) { return 'snow'; }
    return 'dawn';
  };

  /* ================================================================== *
   *  FLAGRAISE — Iwo Jima, the Reichstag, Monte Cassino                 *
   *  params: hill, ruins, n, flag (code)                                *
   *  A composition of dignity: low angle, the pole rising slowly against *
   *  a luminous sky, the figures as rimmed silhouettes.                 *
   * ================================================================== */
  function flagSetup(p) {
    var code = typeof p.flag === 'string' ? p.flag : '';
    var ruins = p.ruins, hill = bool(p.hill), rk = typeof ruins === 'string' ? ruins.toLowerCase() : (bool(ruins) ? 'yes' : '');
    var place;
    if (/reich|berlin/.test(rk)) { place = 'reichstag'; }
    else if (/abbey|cassino|monast/.test(rk)) { place = 'abbey'; }
    else if (rk) { place = code === 'pl' || hill ? 'abbey' : (code === 'su' || code === 'red' || !code ? 'reichstag' : 'abbey'); }
    else if (hill || code === 'us' || code === 'jp' || !code) { place = 'hill'; }
    else { place = 'tower'; }
    if (!code) { code = place === 'reichstag' ? 'su' : (place === 'abbey' ? 'pl' : 'us'); }
    var nation = { su: 'su', red: 'su', pl: 'pl', us: 'us', uk: 'uk', fr: 'fr', fr_free: 'fr', au: 'au', ca: 'uk', cn: 'cn', gr: 'gr', yu: 'yu' }[code] || 'uk';
    return { place: place, code: code, nation: nation };
  }
  SC.flagraise = function (g, t, p, env) {
    p = p || {};
    var F = flagSetup(p), place = F.place, L = lightOf(env, SC.flagraise.mood(p)), tq = env.tq, time = env.time, i, k;
    var night = L.night, n = nOf(p.n, place === 'hill' ? 6 : (place === 'reichstag' ? 2 : 4), 1, 8);
    var sunX = place === 'reichstag' ? 1000 : 1040, sunY = 250, keyC = night ? L.moon : L.key, rimC = mix(keyC, '#ffffff', 0.4);
    var groundY = 440;
    var bg = plane(g, env, 'f.bg', function (x) {
      paintSky(x, L, 470, { stars: night ? 120 : 0, seed: 67 });
      glow(x, sunX, sunY, 820, keyC, night ? 0.25 : 0.5);
      if (!night) { sunDisc(x, sunX, sunY, 20, L, { halo: 14, haloA: 0.5 }); } else { moonDisc(x, sunX, 90, 15, L); }
      cloudsSoft(x, { seed: 21, n: 3, x0: X0, x1: X0 + FW, y: 170, w: 560, h: 90, lx: 0.8, ly: 0.3, spread: 1.2,
        body: mix(L.sky[1] || L.zen, L.zen, 0.35), shadow: mix(L.zen, L.shade, 0.3), lit: night ? mix(L.moon, L.zen, 0.4) : mix(L.key, L.hor, 0.25), a: 0.85 });
      if (place === 'hill') {
        /* the sea far below, a fleet lying off the island */
        var sy = 452;
        var sg = x.createLinearGradient(0, sy, 0, H + MY);
        sg.addColorStop(0, css(mix(L.hor, keyC, 0.2))); sg.addColorStop(1, css(mix(L.zen, L.shade, 0.4)));
        x.fillStyle = sg; x.fillRect(X0, sy, FW, H + MY - sy);
        x.save(); x.translate(sunX, sy + 2); x.scale(0.25, 1); glow(x, 0, 30, 200, keyC, 0.5); x.restore();
        var lf = LB('ship'), q;
        for (q = 0; q < 7; q++) {
          var shx = X0 + 120 + q * 170 + hash(q) * 60, shl = 30 + hash(q * 3) * 40;
          if (lf) { fx('ship', [x, shx, sy + 5 + hash(q * 5) * 8, shl, { kind: q % 3 === 0 ? 'battleship' : (q % 3 === 1 ? 'cruiser' : 'liberty'), face: q % 2 ? 1 : -1, light: null }]); }
          else { x.fillStyle = css(L.shade, 0.7); x.fillRect(shx - shl / 2, sy + 2, shl, 4); }
        }
        hazeBand(x, sy - 30, sy + 30, L.haze, 0, 0.5);
      } else if (place === 'reichstag') {
        /* the burning city below the roofline */
        var cy2 = 470, bx;
        glow(x, 300, cy2, 700, '#ff7a3a', 0.28);
        var cr = rng(68);
        for (bx = X0; bx < X0 + FW; bx += 14 + cr() * 34) {
          var bh = 20 + cr() * 70;
          x.fillStyle = css(hazeC(L, darkC(L, '#4a4040', 1.2), 0.35 + cr() * 0.2));
          x.fillRect(bx, cy2 - bh, 12 + cr() * 30, bh + 90);
          if (cr() < 0.3) { x.fillStyle = css(mix(L.hor, '#ff8a3d', 0.4), 0.8); x.fillRect(bx + 4, cy2 - bh + 8, 3, 4); }
        }
        hazeBand(x, cy2 - 90, cy2 + 20, mix(L.haze, '#c2461a', 0.2), 0, 0.5);
      } else if (place === 'tower') {
        /* the view down from the platform: the Rhine plain to a far horizon,
           hills beyond, and the old town's steep roofs crowding below     */
        var hz = 318, tr = rng(69), row, tx;
        var rp = ridge(71, hz - 6, 26, 0.004, 4, 0.2, 6);
        x.fillStyle = css(hazeC(L, darkC(L, '#4a5a4a', 1.1), 0.7)); silhouette(x, rp, hz + 20); x.fill();
        var pg = x.createLinearGradient(0, hz, 0, 470);
        pg.addColorStop(0, css(hazeC(L, litC(L, '#7a8a6a', 0.8), 0.6))); pg.addColorStop(1, css(hazeC(L, darkC(L, '#5a5a48', 1.1), 0.3)));
        x.fillStyle = pg; x.fillRect(X0, hz, FW, 200);
        for (row = 0; row < 7; row++) {
          var ry = hz + 16 + row * row * 3.2 + row * 8, rs2 = 0.3 + row * 0.16;
          for (tx = X0 + tr() * 30; tx < X0 + FW; tx += (20 + tr() * 22) * rs2 * 1.6) {
            var tw2 = (22 + tr() * 20) * rs2, th2 = (12 + tr() * 10) * rs2, rh = tw2 * (0.7 + tr() * 0.4), tc = hazeC(L, darkC(L, '#7a4a3c', 1.1), 0.55 - row * 0.06);
            x.fillStyle = css(mix(tc, L.shade, 0.25));
            x.fillRect(tx, ry - th2, tw2, th2 + 6);
            x.fillStyle = css(tc);
            x.beginPath(); x.moveTo(tx - 2 * rs2, ry - th2); x.lineTo(tx + tw2 * 0.5, ry - th2 - rh); x.lineTo(tx + tw2 + 2 * rs2, ry - th2); x.closePath(); x.fill();
            x.fillStyle = css(hazeC(L, litC(L, '#b87a60', 0.8), 0.5 - row * 0.05));
            x.beginPath(); x.moveTo(tx - 2 * rs2, ry - th2); x.lineTo(tx + tw2 * 0.5, ry - th2 - rh); x.lineTo(tx + tw2 * 0.5, ry - th2); x.closePath(); x.fill();
            if (tr() < 0.25) { x.fillStyle = css(mix(tc, L.shade, 0.4)); x.fillRect(tx + tw2 * 0.3, ry - th2 - rh * 0.55, 2.5 * rs2 + 1, 3 * rs2 + 1); }
          }
        }
        hazeBand(x, hz - 40, hz + 40, L.haze, 0, 0.5);
        /* the cathedral's single spire rising behind the platform */
        var sx = 1010, sb = 440, sc = darkC(L, '#9a5a4a', 1.15), scl = mix(sc, litC(L, '#c47a60', 0.8), 0.5);
        x.fillStyle = css(sc);
        x.beginPath();
        x.moveTo(sx - 70, sb); x.lineTo(sx - 70, sb - 170); x.lineTo(sx - 52, sb - 190); x.lineTo(sx - 40, sb - 250);
        x.lineTo(sx - 26, sb - 262); x.lineTo(sx, Y0 - 30); x.lineTo(sx + 26, sb - 262); x.lineTo(sx + 40, sb - 250);
        x.lineTo(sx + 52, sb - 190); x.lineTo(sx + 70, sb - 170); x.lineTo(sx + 70, sb); x.closePath(); x.fill();
        x.fillStyle = css(scl);
        x.beginPath(); x.moveTo(sx - 70, sb); x.lineTo(sx - 70, sb - 170); x.lineTo(sx - 52, sb - 190); x.lineTo(sx - 40, sb - 250); x.lineTo(sx - 26, sb - 262); x.lineTo(sx, Y0 - 30); x.lineTo(sx - 8, sb); x.closePath(); x.fill();
        /* openwork: tall lancets and the stepped turrets of the spire */
        x.fillStyle = css(mix(L.hor, L.zen, 0.3));
        for (k = 0; k < 4; k++) { x.beginPath(); x.moveTo(sx - 54 + k * 32, sb - 20); x.lineTo(sx - 54 + k * 32, sb - 140); x.lineTo(sx - 46 + k * 32, sb - 156); x.lineTo(sx - 38 + k * 32, sb - 140); x.lineTo(sx - 38 + k * 32, sb - 20); x.closePath(); x.fill(); }
        for (k = 0; k < 7; k++) {
          var yy2 = sb - 270 - k * 38, ww2 = 22 - k * 2.6;
          x.fillRect(sx - ww2 * 0.5, yy2, ww2 * 0.3, 16);
          x.fillRect(sx + ww2 * 0.2, yy2, ww2 * 0.3, 16);
        }
        x.strokeStyle = css(mix(L.key, '#ffffff', 0.3), 0.8); x.lineWidth = 1.3;
        x.beginPath(); x.moveTo(sx - 70, sb - 170); x.lineTo(sx - 52, sb - 190); x.lineTo(sx - 40, sb - 250); x.lineTo(sx - 26, sb - 262); x.lineTo(sx, Y0 - 30); x.stroke();
      } else {
        /* mountains all round: the view from the abbey's hill */
        massif(x, L, { seed: 31, base: 470, amp: 120, freq: 0.003, oct: 5, sharp: 0.5, sunX: sunX, step: 5,
          dark: hazeC(L, darkC(L, '#7a6a5a', 1.1), 0.55), lit: hazeC(L, litC(L, '#9a8a72', 0.9), 0.5), rim: hazeC(L, rimC, 0.3),
          snowY: 380, snowDark: hazeC(L, darkC(L, '#d7e1ea', 1.3), 0.45), snowLit: hazeC(L, litC(L, '#eef3f7'), 0.4), mist: 0.6, mistDepth: 40 });
      }
    });
    var fg = plane(g, env, 'f.fg', function (x) {
      var fc = mix(L.shade, darkC(L, place === 'hill' ? '#3a3230' : '#6a6258', 1.2), 0.5), fl = mix(fc, litC(L, place === 'hill' ? '#6a5a50' : '#9a9080', 0.7), 0.4);
      if (place === 'hill') {
        /* the summit: volcanic rock, ash and a scatter of debris */
        x.fillStyle = css(fc);
        x.beginPath(); x.moveTo(X0, 480);
        x.bezierCurveTo(200, 470, 380, 446, 560, groundY + 6);
        x.bezierCurveTo(800, groundY - 4, 1000, groundY + 10, X0 + FW, 462);
        x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
        x.strokeStyle = css(rimC, 0.9); x.lineWidth = 2;
        x.beginPath(); x.moveTo(X0, 480); x.bezierCurveTo(200, 470, 380, 446, 560, groundY + 6); x.bezierCurveTo(800, groundY - 4, 1000, groundY + 10, X0 + FW, 462); x.stroke();
        var rr = rng(83);
        for (k = 0; k < 12; k++) { rock(x, 200 + rr() * 1000, groundY + 30 + rr() * 60, 50 + rr() * 90, 20 + rr() * 30, fc, fl, rimC, false, 200 + k); }
        stalks(x, 980, groundY + 8, 1.3, 12, fc, rimC, 9, 0.2);
      } else {
        /* a parapet of stone: a balustrade (Reichstag) or broken abbey walls */
        if (place === 'tower') {
          /* the cathedral's platform: a Gothic balustrade and pinnacles of red sandstone */
          var sand2 = darkC(L, '#9a5a4a', 1.1), sandL = mix(sand2, litC(L, '#c47a60', 0.8), 0.5);
          x.fillStyle = css(sand2);
          x.fillRect(X0, groundY, FW, H + MY - groundY);
          x.fillStyle = css(sandL); x.fillRect(X0, groundY - 8, FW, 12);
          for (k = X0; k < X0 + FW; k += 34) {
            x.fillStyle = css(sand2);
            x.beginPath(); x.moveTo(k + 4, groundY + 60); x.lineTo(k + 4, groundY + 26); x.quadraticCurveTo(k + 17, groundY + 4, k + 30, groundY + 26); x.lineTo(k + 30, groundY + 60); x.closePath(); x.fill();
            x.fillStyle = css(mix(sand2, L.shade, 0.6));
            x.beginPath(); x.moveTo(k + 9, groundY + 56); x.lineTo(k + 9, groundY + 28); x.quadraticCurveTo(k + 17, groundY + 14, k + 25, groundY + 28); x.lineTo(k + 25, groundY + 56); x.closePath(); x.fill();
          }
          x.strokeStyle = css(rimC, 0.9); x.lineWidth = 2;
          x.beginPath(); x.moveTo(X0, groundY - 8); x.lineTo(X0 + FW, groundY - 8); x.stroke();
          var pk;
          for (pk = 0; pk < 3; pk++) {
            var px4 = 40 + pk * 230, ph4 = 170 - pk * 30;
            x.fillStyle = css(sand2);
            x.fillRect(px4 - 20, groundY - ph4 * 0.45, 40, ph4 * 0.45 + 4);
            x.beginPath(); x.moveTo(px4 - 16, groundY); x.lineTo(px4 - 12, groundY - ph4 * 0.6); x.lineTo(px4, groundY - ph4); x.lineTo(px4 + 12, groundY - ph4 * 0.6); x.lineTo(px4 + 16, groundY); x.closePath(); x.fill();
            x.fillStyle = css(mix(sand2, L.shade, 0.6));
            x.beginPath(); x.moveTo(px4 - 9, groundY - 6); x.lineTo(px4 - 9, groundY - ph4 * 0.35); x.lineTo(px4 - 4, groundY - ph4 * 0.42); x.lineTo(px4 + 1, groundY - ph4 * 0.35); x.lineTo(px4 + 1, groundY - 6); x.closePath(); x.fill();
            x.strokeStyle = css(rimC, 0.85); x.lineWidth = 1.4;
            x.beginPath(); x.moveTo(px4 + 12, groundY - ph4 * 0.6); x.lineTo(px4, groundY - ph4); x.stroke();
            for (k = 1; k < 5; k++) { x.beginPath(); x.moveTo(px4 + 4 + k * 1.5, groundY - ph4 * (0.6 + k * 0.08)); x.lineTo(px4 + 10 + k, groundY - ph4 * (0.58 + k * 0.08)); x.stroke(); }
          }
        } else if (place === 'reichstag') {
          x.fillStyle = css(fc);
          x.fillRect(X0, groundY, FW, H + MY - groundY);
          x.fillStyle = css(fl);
          x.fillRect(X0, groundY - 6, FW, 10);
          for (k = X0; k < X0 + FW; k += 26) {
            x.fillStyle = css(fc);
            x.beginPath(); x.ellipse(k + 13, groundY + 30, 7, 20, 0, 0, Math.PI * 2); x.fill();
            x.fillStyle = css(rimC, 0.6); x.fillRect(k + 17, groundY + 14, 2, 30);
          }
          x.fillStyle = css(fc); x.fillRect(X0, groundY + 52, FW, H + MY - groundY - 52);
          x.strokeStyle = css(rimC, 0.9); x.lineWidth = 2;
          x.beginPath(); x.moveTo(X0, groundY - 6); x.lineTo(X0 + FW, groundY - 6); x.stroke();
          /* the corner pedestal and the dome's skeleton behind */
          x.fillStyle = css(fc); x.fillRect(590, groundY - 60, 150, 70);
          x.strokeStyle = css(rimC, 0.9); x.beginPath(); x.moveTo(590, groundY - 60); x.lineTo(740, groundY - 60); x.stroke();
          x.strokeStyle = css(hazeC(L, L.shade, 0.25)); x.lineWidth = 4;
          for (k = 0; k < 9; k++) {
            x.beginPath(); x.moveTo(60 + k * 36, groundY - 10);
            x.quadraticCurveTo(80 + k * 30, groundY - 230 + Math.abs(k - 4) * 20, 200, groundY - 250); x.stroke();
          }
          x.lineWidth = 3;
          for (k = 1; k < 4; k++) { x.beginPath(); x.ellipse(200, groundY - 10, 150 - k * 30, 230 - k * 55, 0, Math.PI, Math.PI * 2); x.stroke(); }
        } else {
          x.fillStyle = css(fc);
          x.beginPath(); x.moveTo(X0, groundY + 20);
          for (k = X0; k <= X0 + FW; k += 30) { x.lineTo(k, groundY + 10 - hash(k * 0.3) * 30); }
          x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
          /* the shattered arcade of a cloister: piers and broken arches */
          var ar = rng(86);
          for (k = 0; k < 4; k++) {
            var ax = 20 + k * 118, aw = 118, ah = 250 - k * 34 - ar() * 30, jag = [], q2;
            for (q2 = 0; q2 <= 8; q2++) { jag.push(ax + aw * q2 / 8, groundY - ah + (ar() - 0.3) * 60 + (q2 === 4 && k === 2 ? 90 : 0)); }
            x.fillStyle = css(fc);
            x.beginPath(); x.moveTo(ax, groundY + 10);
            for (q2 = 0; q2 < jag.length; q2 += 2) { x.lineTo(jag[q2], jag[q2 + 1]); }
            x.lineTo(ax + aw, groundY + 10); x.lineTo(ax + aw * 0.85, groundY + 10); x.lineTo(ax + aw * 0.85, groundY - ah * 0.42);
            x.arc(ax + aw * 0.5, groundY - ah * 0.42, aw * 0.35, 0, Math.PI, true); x.lineTo(ax + aw * 0.15, groundY + 10); x.closePath(); x.fill();
            x.strokeStyle = css(rimC, 0.8); x.lineWidth = 1.5;
            x.beginPath(); x.moveTo(jag[0], jag[1]); for (q2 = 2; q2 < jag.length; q2 += 2) { x.lineTo(jag[q2], jag[q2 + 1]); } x.stroke();
            x.strokeStyle = css(fl, 0.5); x.lineWidth = 1;
            for (q2 = 1; q2 < 5; q2++) { x.beginPath(); x.moveTo(ax + 2, groundY - ah * q2 / 5.5); x.lineTo(ax + aw * 0.14, groundY - ah * q2 / 5.5); x.stroke(); }
          }
          var r3 = rng(85);
          for (k = 0; k < 10; k++) { rock(x, 520 + r3() * 700, groundY + 20 + r3() * 50, 40 + r3() * 80, 20 + r3() * 26, fc, fl, rimC, false, 300 + k); }
        }
      }
    }, place === 'hill' ? 420 : groundY - 300, null);
    var pan = (t - 0.5) * 18;
    blit(g, bg, lay(env, pan, 0.25), 0);
    /* drifting smoke of the battle */
    var smk = billowSprite(g, env, 'f.smk', mix(L.shade, L.haze, 0.45), rimC, 0.8, 0.2, 0.6);
    smokeColumn(g, smk, place === 'reichstag' ? 260 : 120, 500, 420, 40, tq, { n: 12, wind: 0.9, seed: 91, a: 0.55, rise: 0.035 });
    if (place === 'reichstag') { smokeColumn(g, smk, 980, 520, 380, 34, tq, { n: 10, wind: 0.7, seed: 92, a: 0.5, rise: 0.04 }); }
    blit(g, fg, lay(env, pan, 0.9), 0);
    /* the pole rises slowly; the raisers lean into it */
    var ease = sstep(0, 1, clamp(t * 1.05, 0, 1));
    var LL = libLight(env, L, 'f', { x: 0.85, y: -0.3, key: keyC, rim: rimC, back: L.rim, bk: 0.45, k: night ? 0.18 : 0.22, amb: L.amb, dark: L.shade });
    g.save(); g.translate(lay(env, pan, 0.9), 0);
    var bx0, by0, plen, phi;
    if (place === 'reichstag') { bx0 = 700; by0 = groundY - 58; plen = 250; phi = lerp(38, 12, ease); }
    else if (place === 'tower') { bx0 = 700; by0 = groundY - 6; plen = 330; phi = lerp(40, 12, ease); }
    else if (place === 'hill') { bx0 = 700; by0 = groundY + 6; plen = 400; phi = lerp(44, 20, ease); }
    else { bx0 = 700; by0 = groundY + 8; plen = 350; phi = lerp(42, 16, ease); }
    var pr = phi * Math.PI / 180, topX = bx0 - Math.sin(pr) * plen, topY = by0 - Math.cos(pr) * plen;
    /* the stance shuffles in small steps while the pole climbs, so hands stay on it */
    var stepT = Math.floor(ease * 4 + 0.5) / 4, prS = lerp(place === 'reichstag' ? 38 : (place === 'hill' ? 44 : 42), place === 'reichstag' ? 12 : (place === 'hill' ? 20 : 16), stepT) * Math.PI / 180;
    var raisers = [];
    for (i = 0; i < n; i++) {
      var fh, fxp, fyp, ps, grip;
      if (place === 'reichstag' || place === 'tower') {
        fh = 185;
        fxp = i === 0 ? 700 : (i === 1 ? 760 : 640 - i * 30); fyp = i === 0 ? by0 : groundY - (i === 1 ? 2 : 0) - (place === 'tower' ? 6 : 0);
        ps = i === 0 ? (ease < 0.45 ? 'lean' : 'cheer') : (i === 1 ? 'lean' : 'stand');
      } else {
        fh = 186 + ((i * 7) % 3) * 6 - (i % 2) * 10;
        ps = (i === n - 1 && n > 2) ? (ease < 0.55 ? 'lean' : 'cheer') : (i % 3 === 1 ? 'dig' : 'lean');
        grip = (ps === 'dig' ? 0.5 : 0.66) * fh;
        fyp = by0 + (i % 2 ? -8 : 8) - Math.floor(i / 2) * 3;
        fxp = bx0 - Math.tan(prS) * (grip - (fyp - by0)) + (ps === 'dig' ? 0.6 : 0.56) * fh + Math.floor(i / 2) * 34 + (i % 2) * 14;
        if (ps === 'cheer') { fxp = bx0 - Math.tan(prS) * 1.1 * fh + 0.08 * fh + 40; }
      }
      raisers.push({ x: fxp, y: fyp, h: fh, pose: ps, back: i % 2 === 1, i: i });
    }
    function drawR(r0) {
      fig(g, r0.x, r0.y, r0.h, { nation: F.nation, pose: r0.pose, face: -1, light: r0.back ? hazedL(env, LL, 'f', 0.15) : LL, t: tq,
        seed: 70 + r0.i, dress: F.nation === 'su' && r0.i === 0 ? 'field' : 'field', phase: r0.i * 0.2 });
    }
    for (i = 0; i < raisers.length; i++) { if (raisers[i].back) { drawR(raisers[i]); } }
    /* the pole (a length of pipe) and the flag */
    g.strokeStyle = css(L.shade); g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx0 + Math.sin(pr) * 12, by0 + Math.cos(pr) * 12); g.lineTo(topX, topY); g.stroke();
    g.strokeStyle = css(rimC, 0.85); g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx0 + 2, by0); g.lineTo(topX + 2, topY); g.stroke();
    var fw = place === 'reichstag' ? 150 : 190;
    clothFlag(g, env, topX, topY, fw, F.code, { t: time, wind: 0.55 + 0.35 * ease, face: -1, dark: L.shade, lit: rimC, lx: 0.8 });
    for (i = 0; i < raisers.length; i++) { if (!raisers[i].back) { drawR(raisers[i]); } }
    /* an onlooker apart from the group: salutes as the flag goes up, or speaks */
    fig(g, 250, place === 'hill' ? 474 : (place === 'tower' ? groundY - 4 : groundY + 16), 210, { nation: F.nation, pose: env.speaking ? 'speak' : (ease > 0.55 ? 'salute' : 'stand'),
      talk: !!env.speaking, face: 1, light: LL, t: tq, seed: 99 });
    g.restore();
  };
  SC.flagraise.mood = function (p) {
    var F = flagSetup(p || {});
    return F.place === 'reichstag' ? 'dusk' : (F.place === 'tower' ? 'day' : 'dawn');
  };

  /* ------------------------------------------------------------------ *
   *  historical context: the film's month (env.key "YYYY-MM") chooses    *
   *  who is in the picture when the shot's params do not say            *
   * ------------------------------------------------------------------ */
  function ymOf(env) {
    var m = /^(\d{4})-(\d{2})/.exec(String((env && env.key) || ''));
    return m ? (+m[1]) * 12 + (+m[2]) - 1 : 0;
  }
  function YM(y, m) { return y * 12 + m - 1; }
  function inR(v, a, b) { return v >= a && v <= b; }
  /* marching columns */
  function marchCtx(env, mood, snow, city) {
    var v = ymOf(env), c = { nation: '', guards: '', civ: false, refugees: false };
    if (!v) { return c; }
    if (mood === 'prisoners') {
      if (inR(v, YM(1939, 9), YM(1939, 10))) { c.nation = 'pl'; c.guards = 'de'; }
      else if (v === YM(1939, 11) && city) { c.civ = true; c.guards = 'de'; }
      else if (inR(v, YM(1940, 5), YM(1940, 7))) { c.nation = 'fr'; c.guards = 'de'; }
      else if (inR(v, YM(1940, 12), YM(1941, 2))) { c.nation = 'it'; c.guards = 'au'; }
      else if (inR(v, YM(1941, 6), YM(1942, 1))) { c.nation = 'su'; c.guards = 'de'; }
      else if (inR(v, YM(1942, 2), YM(1942, 3))) { c.nation = 'uk'; c.guards = 'jp'; }
      else if (inR(v, YM(1942, 4), YM(1942, 5))) { c.nation = 'us'; c.guards = 'jp'; }
      else if (inR(v, YM(1942, 6), YM(1942, 12))) { c.nation = 'su'; c.guards = 'de'; }
      else if (inR(v, YM(1943, 1), YM(1943, 3))) { c.nation = 'de'; c.guards = 'su'; }
      else if (inR(v, YM(1943, 4), YM(1943, 6))) { c.nation = 'it'; c.guards = 'uk'; }
      else if (inR(v, YM(1945, 8), YM(1945, 9))) { c.nation = 'jp'; c.guards = 'su'; }
      else if (v >= YM(1943, 7)) { c.nation = 'de'; c.guards = (v === YM(1944, 7) || snow) ? 'su' : 'us'; }
    } else if (mood === 'weary') {
      if (v === YM(1939, 9) || v === YM(1940, 3) || inR(v, YM(1940, 5), YM(1940, 6)) || inR(v, YM(1944, 10), YM(1945, 3))) { c.civ = true; c.refugees = true; }
      if (inR(v, YM(1940, 5), YM(1940, 6))) { c.nation = 'uk'; c.mixed = true; }
      if (inR(v, YM(1941, 6), YM(1941, 8))) { c.nation = 'su'; }
      if (inR(v, YM(1941, 9), YM(1942, 3)) && snow) { c.civ = true; c.refugees = true; c.sledges = true; }
      if (inR(v, YM(1942, 3), YM(1942, 5))) { c.nation = 'uk'; }
    } else if (mood === 'grim') {
      if (v === YM(1941, 2) && city) { c.civ = true; }
      else if (inR(v, YM(1939, 9), YM(1940, 6)) || inR(v, YM(1941, 4), YM(1941, 7)) || v === YM(1944, 3)) { c.nation = 'de'; }
    } else if (mood === 'victory') {
      if (inR(v, YM(1944, 8), YM(1944, 9))) { c.nation = 'fr'; }
      else if (inR(v, YM(1945, 5), YM(1945, 6))) { c.nation = snow ? 'su' : ''; }
      if (v === YM(1945, 6) && city) { c.redSquare = true; c.nation = 'su'; }
    }
    c.tropical = c.guards === 'jp';
    /* bombed-out streets only where and when cities lay in ruins */
    c.ruins = v >= YM(1944, 6) || (inR(v, YM(1942, 8), YM(1943, 2)) && snow);
    return c;
  }
  /* desert: which armour, which gun crews */
  function desertCtx(env, night) {
    var v = ymOf(env), c = { tank: night ? 'sherman' : 'panzer4', crew: 'uk', truck: 'uk' };
    if (!v) { return c; }
    if (inR(v, YM(1940, 6), YM(1940, 11))) { c = { tank: 'panzer4', crew: 'it', truck: 'it', col: '#7c7a5a' }; }
    else if (inR(v, YM(1940, 12), YM(1941, 1))) { c = { tank: 'matilda', crew: v === YM(1941, 1) ? 'au' : 'uk', truck: 'uk' }; }
    else if (inR(v, YM(1941, 11), YM(1941, 12))) { c = { tank: 'matilda', crew: 'uk', truck: 'uk' }; }
    else if (inR(v, YM(1941, 2), YM(1942, 9))) { c = { tank: 'panzer4', crew: v === YM(1941, 4) ? 'au' : 'uk', truck: 'de' }; }
    else if (inR(v, YM(1942, 10), YM(1943, 1))) { c = { tank: 'sherman', crew: 'uk', truck: 'uk' }; }
    else if (v === YM(1943, 2)) { c = { tank: 'tiger', crew: 'us', truck: 'us' }; }
    else if (inR(v, YM(1943, 3), YM(1943, 5))) { c = { tank: 'sherman', crew: 'uk', truck: 'us' }; }
    return c;
  }
  function northAfrica(env) { var v = ymOf(env); return inR(v, YM(1940, 6), YM(1943, 5)); }
  /* snowbound fronts */
  function winterCtx(env) {
    var v = ymOf(env), c = { nation: 'su', tank: 't34' };
    if (inR(v, YM(1939, 11), YM(1940, 3))) { c.nation = 'fi'; }
    else if (inR(v, YM(1944, 12), YM(1945, 1))) { c = { nation: 'us', tank: 'sherman' }; }
    return c;
  }
  function mountainCtx(env) {
    var v = ymOf(env);
    if (inR(v, YM(1940, 4), YM(1940, 6))) { return 'uk'; }
    if (inR(v, YM(1940, 10), YM(1941, 4))) { return 'gr'; }
    if (inR(v, YM(1942, 7), YM(1942, 12))) { return 'de'; }
    if (v === YM(1944, 5)) { return 'pl'; }
    if (inR(v, YM(1943, 9), YM(1944, 6))) { return 'uk'; }
    return '';
  }
  function abbeyRuined(env) { var v = ymOf(env); return v >= YM(1944, 3); }
  function jungleCtx(env) {
    var v = ymOf(env);
    if (inR(v, YM(1942, 8), YM(1942, 10)) || v === YM(1943, 2) || v >= YM(1944, 6)) { return 'us'; }
    if (inR(v, YM(1942, 1), YM(1942, 5)) || inR(v, YM(1943, 3), YM(1944, 5))) { return 'uk'; }
    return 'au';
  }
  function barricadeCtx(env) {
    var v = ymOf(env);
    if (v === YM(1941, 6)) { return { nation: 'su', fortress: true, partisan: false }; }
    if (inR(v, YM(1941, 10), YM(1941, 11))) { return { nation: 'su', moscow: true, partisan: false }; }
    if (inR(v, YM(1942, 9), YM(1943, 1))) { return { nation: 'su', partisan: false }; }
    if (v === YM(1943, 4) || v === YM(1943, 5)) { return { nation: 'pl', partisan: true, ghetto: true }; }
    if (inR(v, YM(1944, 8), YM(1944, 10))) { return { nation: v === YM(1944, 8) ? '' : 'pl', partisan: true }; }
    if (v === YM(1945, 5)) { return { nation: 'civ', partisan: true }; }
    return null;
  }
  function bridgeCtx(env, kind) {
    var v = ymOf(env);
    if (inR(v, YM(1940, 5), YM(1941, 7))) { return 'de'; }
    if (inR(v, YM(1943, 8), YM(1944, 8)) && kind === 'pontoon') { return 'su'; }
    if (inR(v, YM(1944, 9), YM(1944, 10))) { return 'uk'; }
    if (inR(v, YM(1945, 1), YM(1945, 5))) { return kind === 'pontoon' ? (v >= YM(1945, 4) ? 'su' : 'us') : 'us'; }
    return kind === 'pontoon' ? 'su' : 'us';
  }

  /* ------------------------------------------------------------------ *
   *  local vehicles the library does not carry: the Matilda II ("Queen  *
   *  of the Desert", 1940–41) and a refugee's handcart; both painted in  *
   *  the library's two-tone look through LIB.shape                       *
   * ------------------------------------------------------------------ */
  function matildaPath(p, u) {
    /* side view, unit = hull length, anchor at ground centre, facing right */
    p.moveTo(-0.5 * u, -0.06 * u);
    p.lineTo(-0.52 * u, -0.3 * u);
    p.lineTo(-0.44 * u, -0.36 * u);
    p.lineTo(0.3 * u, -0.36 * u);
    p.lineTo(0.5 * u, -0.28 * u);
    p.lineTo(0.52 * u, -0.1 * u);
    p.lineTo(0.44 * u, -0.02 * u);
    p.lineTo(-0.44 * u, -0.02 * u);
    p.closePath();
    /* the small cast turret, set well forward, and the short 2-pounder */
    p.moveTo(-0.16 * u, -0.36 * u);
    p.lineTo(-0.12 * u, -0.5 * u);
    p.lineTo(0.14 * u, -0.5 * u);
    p.lineTo(0.2 * u, -0.36 * u);
    p.closePath();
    p.rect(0.18 * u, -0.455 * u, 0.26 * u, 0.018 * u);
    p.moveTo(-0.08 * u, -0.5 * u); p.ellipse(-0.04 * u, -0.5 * u, 0.05 * u, 0.02 * u, 0, Math.PI, 0);
  }
  function matildaDetail(p, u, ph) {
    /* the armoured skirt with its five mud chutes, and the track below */
    var i;
    for (i = 0; i < 5; i++) {
      var cx = -0.32 * u + i * 0.15 * u;
      p.rect(cx - 0.03 * u, -0.2 * u, 0.06 * u, 0.1 * u);
    }
    for (i = 0; i < 12; i++) {
      var lx = -0.44 * u + ((i + ph / 4) % 12) * 0.075 * u;
      p.rect(lx, -0.035 * u, 0.03 * u, 0.018 * u);
    }
  }
  function matilda(g, env, x, y, len, o) {
    var face = o.face === -1 ? -1 : 1, ph = o.move ? Math.floor(num(o.t, 0) * 12) % 4 : 0, lq = Math.round(qb(len));
    var key = 'mat:' + lq + ':' + face + ':' + ph + ':' + (o.col || '');
    var l = LB('shape');
    var spr = sprite(g, env, key, lq * 1.3, lq * 0.7, lq * 0.65, lq * 0.6, function (cx) {
      if (face < 0) { cx.scale(-1, 1); }
      if (l && typeof Path2D !== 'undefined') {
        l.shape(cx, function (pp) { matildaPath(pp, lq); }, { col: o.col || '#8a8466', light: o.light, depth: lq * 0.05, rim: Math.max(1, lq * 0.006) });
        l.shape(cx, function (pp) { matildaDetail(pp, lq, ph); }, { col: '#3a3830', light: o.light, depth: lq * 0.01, rim: 0.6 });
      } else {
        cx.fillStyle = '#2a2a24'; cx.beginPath(); matildaPath(cx, lq); cx.fill();
      }
    });
    stamp(g, spr, x, y, len / lq);
  }
  function sledge(g, env, x, y, s, face, light, seed) {
    var sq = Math.round(qb(s * 100)), key = 'sled:' + sq + ':' + face + ':' + seed % 2, l = LB('shape');
    var spr = sprite(g, env, key, sq * 2.6, sq * 1.0, sq * 1.3, sq * 0.8, function (cx) {
      var u = sq / 100;
      if (face < 0) { cx.scale(-1, 1); }
      function runners(pp) {
        pp.moveTo(-55 * u, -4 * u); pp.lineTo(40 * u, -4 * u); pp.quadraticCurveTo(58 * u, -4 * u, 56 * u, -16 * u); pp.lineTo(52 * u, -15 * u);
        pp.quadraticCurveTo(52 * u, -8 * u, 40 * u, -8 * u); pp.lineTo(-55 * u, -8 * u); pp.closePath();
        pp.rect(-50 * u, -20 * u, 88 * u, 5 * u);
        pp.rect(-44 * u, -16 * u, 4 * u, 9 * u); pp.rect(24 * u, -16 * u, 4 * u, 9 * u);
        /* the tow rope, up to the puller's hand */
        pp.moveTo(56 * u, -15 * u); pp.lineTo(118 * u, -62 * u); pp.lineTo(119 * u, -60 * u); pp.lineTo(57 * u, -13 * u); pp.closePath();
      }
      function load(pp) {
        pp.moveTo(-46 * u, -20 * u); pp.quadraticCurveTo(-40 * u, -46 * u, -6 * u, -44 * u); pp.quadraticCurveTo(26 * u, -48 * u, 32 * u, -20 * u); pp.closePath();
      }
      if (l && typeof Path2D !== 'undefined') {
        l.shape(cx, load, { col: seed % 2 ? '#5a4a40' : '#4a4a58', light: light, depth: 5 * u });
        l.shape(cx, runners, { col: '#4a3a2a', light: light, depth: 2 * u });
      } else {
        cx.fillStyle = '#2a2018'; cx.beginPath(); load(cx); runners(cx); cx.fill();
      }
    });
    stamp(g, spr, x, y, s * 100 / sq);
  }
  function hedgehog(x, cx, by, s, dark, rim) {
    /* a Czech hedgehog: three steel girders crossed at right angles */
    var bars = [[-0.62, 1], [0.62, 1], [1.45, 0.62]], i;
    for (i = 0; i < bars.length; i++) {
      var a = bars[i][0], L2 = s * bars[i][1], cy = by - s * 0.42;
      var dx = Math.sin(a) * L2 * 0.5, dy = Math.cos(a) * L2 * 0.5, w = s * 0.07, nx = Math.cos(a) * w, ny = -Math.sin(a) * w;
      x.fillStyle = css(dark);
      x.beginPath();
      x.moveTo(cx - dx - nx, cy + dy - ny); x.lineTo(cx + dx - nx, cy - dy - ny); x.lineTo(cx + dx + nx, cy - dy + ny); x.lineTo(cx - dx + nx, cy + dy + ny);
      x.closePath(); x.fill();
      x.strokeStyle = css(rim, 0.85); x.lineWidth = Math.max(1, s * 0.012);
      x.beginPath(); x.moveTo(cx - dx - nx, cy + dy - ny); x.lineTo(cx + dx - nx, cy - dy - ny); x.stroke();
    }
  }
  function handcart(g, env, x, y, s, face, light, seed) {
    var sq = Math.round(qb(s * 100)), key = 'cart:' + sq + ':' + face + ':' + seed % 3, l = LB('shape'), r = rng(seed);
    var spr = sprite(g, env, key, sq * 2.2, sq * 1.6, sq * 1.1, sq * 1.3, function (cx) {
      var u = sq / 100;
      if (face < 0) { cx.scale(-1, 1); }
      function body(pp) {
        pp.rect(-60 * u, -52 * u, 100 * u, 26 * u);
        pp.moveTo(40 * u, -40 * u); pp.lineTo(95 * u, -58 * u); pp.lineTo(97 * u, -54 * u); pp.lineTo(42 * u, -35 * u); pp.closePath();
      }
      function load(pp) {
        pp.moveTo(-58 * u, -52 * u);
        pp.quadraticCurveTo(-50 * u, -90 * u, -20 * u, -88 * u);
        pp.quadraticCurveTo(10 * u, -100 * u, 30 * u, -78 * u);
        pp.quadraticCurveTo(44 * u, -64 * u, 38 * u, -52 * u);
        pp.closePath();
        pp.rect(-40 * u, -106 * u, 28 * u, 20 * u);
      }
      function wheel(pp) {
        pp.moveTo(-6 * u, -26 * u); pp.arc(-20 * u, -26 * u, 24 * u, 0, Math.PI * 2);
        pp.moveTo(-14 * u, -26 * u); pp.arc(-20 * u, -26 * u, 6 * u, 0, Math.PI * 2, true);
      }
      if (l && typeof Path2D !== 'undefined') {
        l.shape(cx, load, { col: r() < 0.5 ? '#6a5a44' : '#5a4a5a', light: light, depth: 6 * u });
        l.shape(cx, body, { col: '#5a4432', light: light, depth: 4 * u });
        l.shape(cx, wheel, { col: '#3a2c22', light: light, depth: 3 * u });
      } else {
        cx.fillStyle = '#2a2018'; cx.beginPath(); load(cx); body(cx); wheel(cx); cx.fill();
      }
    });
    stamp(g, spr, x, y, s * 100 / sq);
  }

  /* ------------------------------------------------------------------ *
   *  who is "speaking"? A speaker head may name live speech (animate the *
   *  speaking figure), an order read aloud to the men (a reading figure),*
   *  or a citation — a letter, a memorial, a leaflet, a later memoir —   *
   *  which no one in the picture is saying (no gesture). EN and TR.      *
   * ------------------------------------------------------------------ */
  var TRMAP = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C', 'Â': 'A', 'â': 'A', 'Î': 'I', 'î': 'I', 'Û': 'U', 'û': 'U' };
  var CITE = /\b(LETTERS?|DIARY|MEMORIALS?|INSCRIPTIONS?|WRITING|WROTE|WRITTEN|LEAFLETS?|TELEGRAMS?|CABLE|SIGNAL|REPORTS?|CHARTER|DECLARATION|COMMUNIQU\w*|WALL|MEMOIRS?|RECALL\w*|BOOK|NOTEBOOK|MEKTUB\w*|GUNLUG\w*|GUNLUK\w*|ANIT\w*|YAZIT\w*|ILAN\w*|TELGRAF\w*|RAPOR\w*|BILDIRGE\w*|DUVAR\w*|HATIRA\w*|ANILAR\w*|YAZD\w*|KITAB\w*|NOTLAR\w*)\b/;
  var MONTHS = /\b(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|OCAK|SUBAT|MART|NISAN|MAYIS|HAZIRAN|TEMMUZ|AGUSTOS|EYLUL|EKIM|KASIM|ARALIK)\b/;
  var READ = /\b(ORDERS?|PROCLAMATION|APPEAL|EMRI|EMIR|EMRINDEN|BUYRUK\w*)\b/;
  function speechKind(head) {
    var h = String(head || ''), i, a = '';
    if (!h) { return ''; }
    for (i = 0; i < h.length; i++) { a += TRMAP[h.charAt(i)] || h.charAt(i); }
    a = a.toUpperCase();
    if (READ.test(a)) { return 'read'; }
    if (CITE.test(a) || MONTHS.test(a) || /\b(1[89]|20)\d\d\b/.test(a)) { return 'none'; }
    return 'speech';
  }
  SC.__speechKind = speechKind;

  /* ------------------------------------------------------------------ *
   *  registration guard: every scene gets a defensively completed env    *
   *  and never leaks canvas state                                        *
   * ------------------------------------------------------------------ */
  function guard(name) {
    var f = SC[name], m = f && f.mood;
    if (typeof f !== 'function' || f.__guarded) { return; }
    var w = function (g, t, p, env) {
      env = env || {};
      if (typeof env.time !== 'number') { env.time = num(t, 0) * num(env.dur, 8); }
      if (typeof env.tq !== 'number') { env.tq = Math.floor(env.time * 12) / 12; }
      if (!env.cache || typeof env.cache !== 'object') { env.cache = {}; }
      if (typeof env.rand !== 'function') { env.rand = function (i) { return hash(i * 7.31 + num(env.seed, 1)); }; }
      QUAL = clamp(num(env.quality, 1), 0.3, 1);
      var e2 = env, kind = env.speaking ? speechKind(env.speaker) : '';
      if (kind === 'none' || kind === 'read') {
        e2 = Object.create(env);
        e2.speaking = kind === 'read';
        e2.reading = kind === 'read';
        e2.citing = kind === 'none';
      }
      g.save();
      try { f(g, clamp(num(t, 0), 0, 1), (p && typeof p === 'object') ? p : {}, e2); }
      finally { g.restore(); QUAL = 1; }
    };
    w.mood = function (p) { try { return m ? m(p || {}) : 'night'; } catch (e) { return 'night'; } };
    w.__guarded = true;
    SC[name] = w;
  }
  guard('desert'); guard('winter'); guard('march'); guard('tanks'); guard('barricade');
  guard('bridge'); guard('jungle'); guard('mountain'); guard('flagraise');
})();
