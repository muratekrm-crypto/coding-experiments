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
  /* A full-frame plane (logical X0..X0+FW × Y0..Y0+FH). */
  function plane(g, env, key, draw) {
    var ca = cacheOf(env), p = ca[key], s, cv, x;
    if (p) { return p; }
    s = resOf(g, env);
    cv = newCanvas(FW * s, FH * s);
    x = cv.getContext('2d');
    x.setTransform(s, 0, 0, s, MX * s, MY * s);
    draw(x);
    p = ca[key] = { cv: cv, s: s };
    return p;
  }
  function blit(g, p, dx, dy) {
    if (p) { g.drawImage(p.cv, X0 + (dx || 0), Y0 + (dy || 0), FW, FH); }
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
            yy += 10 + r() * 16;
            xx += drift * (r() * 9 - 1.5) + (r() - 0.5) * 6;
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
      g.drawImage(pl.cv, 0, (y - dy - Y0) * s, pl.cv.width, sh * s, X0 + dx + off, y, FW, sh + 0.5);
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
    var n = Math.round(o.n * (env.quality < 0.6 ? 0.5 : 1)), i, x, y, sp, s, tq = env.tq;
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
    var n = Math.round(o.n * (env.quality < 0.6 ? 0.5 : 1)), i, x, y, sp, tq = env.tq, len;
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
    var night = L.night, sand = L.ground || C('#b8864b'), hor = o.hor, sunX = o.sunX, sunY = o.sunY;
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
        streaks(x, 5, 70, 220, 18, mix(L.key, '#ffffff', 0.35), 0.32, sunX);
        streaks(x, 9, 120, 250, 8, mix(L.key, '#d98a5a', 0.4), 0.28, sunX);
      }
      escarpmentPart(x, L, {
        seed: 3, xa: 600, ramp: 110, top: hor - 44, foot: hor + 2, jag: 9, sunX: sunX,
        dark: mix(darkC(L, rockM), lav, night ? 0.35 : 0.62),
        lit: hazeC(L, litC(L, rockM, night ? 0.8 : 1), night ? 0.25 : 0.4),
        rim: rimC
      });
      hazeBand(x, hor - 60, hor + 4, hazeWarm, 0, night ? 0.25 : 0.5);
      duneRow(x, L, {
        seed: 21, y: hor + 8, amp: 11, wMin: 90, wMax: 220, sunX: sunX, bottom: hor + 60, fade: 24,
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
        seed: 41, y: hor + 30, amp: 24, wMin: 170, wMax: 380, sunX: sunX, fade: 44,
        dark: mix(darkC(L, sand), lav, night ? 0.2 : 0.42), lit: hazeC(L, litC(L, sand), night ? 0.08 : 0.16),
        base: midC, ripple: darkC(L, sand), rim: rimC, rimW: 1.2
      });
      var r = rng(51), i, sx, sy, ss, shc = night ? L.shade : mix(darkC(L, sand), lav, 0.5);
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
    });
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
    });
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
    var kind = str(p.kind) || (night ? 'sherman' : 'panzer4');
    if (kind === 'panzer' || kind === 'mixed') { kind = 'panzer4'; }
    var pl = desertPlanes(g, env, L, { hor: hor, sunX: sunX, sunY: sunY, wire: wire });
    var pan = (t - 0.5) * 34, pm = pan * 0.4, i, x, y, s, len, fl;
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
    if (!night && env.quality >= 0.5) { shimmer(g, pl.far, pan * 0.12, 0, hor - 34, hor + 14, time, 1.6); }
    else { blit(g, pl.far, pan * 0.12, 0); }
    /* the barrage on the horizon: flashes under a lid of smoke */
    if (night && (nG || nT)) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < 16; i++) {
        fl = salvo(tq, 0.9 + hash(i * 3.3) * 0.9, hash(i * 7.1));
        if (fl <= 0) { continue; }
        x = X0 + 100 + hash(i * 1.7) * (FW - 200) + pan * 0.12;
        glow(g, x, hor - 2, 60 + 90 * hash(i), '#ffb25a', 0.55 * fl);
        glow(g, x, hor - 30, 260, '#ff7a3a', 0.14 * fl);
      }
      g.restore();
      for (i = 0; i < 2; i++) {
        fx('searchlight', [g, 380 + i * 560 + pan * 0.12, hor, (i ? 6 : -4) + Math.sin(time * 0.2 + i) * 2, 420,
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
      veh(g, x, y, qh(62 * s * 2.2), { kind: 'truck', face: -1, light: LF, t: tq, move: true, col: '#8a7a5a', men: 'uk' });
    }
    /* tanks in echelon, moving right, dust trails glowing in the back-light */
    var tanks = [];
    for (i = 0; i < nT; i++) {
      var dz = nT > 1 ? i / (nT - 1) : 0;
      s = lerp(1, 0.42, dz);
      tanks.push({ i: i, s: s, x: lerp(560, 930, dz) - (nT === 1 ? 0 : 0) + tq * 34 * s - 60, y: lerp(470, hor + 72, Math.pow(dz, 0.8)) });
    }
    for (i = tanks.length - 1; i >= 0; i--) {
      var tk = tanks[i];
      len = qh(250 * tk.s);
      trail(g, puffD, tk.x - len * 0.45, tk.y - len * 0.06, tk.s * 1.25, 1, tq + i * 0.53, 11, 230, 36, storm ? 0.75 : (night ? 0.4 : 0.62), 10 + i);
      veh(g, tk.x, tk.y, len, { kind: kind, face: 1, light: tk.i === 0 ? LL : LM, t: tq, move: true, col: night ? '#5e6048' : '#b39561',
        skirts: kind === 'panzer4' && !night ? false : undefined });
      if (LB('shadow')) { fx('shadow', [g, tk.x, tk.y + 2, len * 1.05, 0.45]); }
    }
    /* the gun battery */
    var crewLight = LL;
    for (i = 0; i < nG; i++) {
      s = lerp(0.8, 0.5, nG > 1 ? i / (nG - 1) : 0);
      x = 700 + i * 150 * s + (nG === 1 ? 0 : 0);
      y = 456 - i * 26;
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
      fig(g, x - len * 0.42, y + 2, 118 * s, { nation: 'uk', pose: fl > 0 ? 'kneel' : 'kneel', face: 1, light: cl, t: tq, seed: 60 + i, gun: 'none' });
      fig(g, x - len * 0.7, y + 4, 124 * s, { nation: 'uk', pose: 'carry', face: 1, light: cl, t: tq, seed: 70 + i, gun: 'none', phase: i * 0.3 });
    }
    g.restore();
    /* the battery officer on the dune lip: binoculars, or speaking */
    blit(g, pl.fore, pan * 1.15, 0);
    if (nG || nT) {
      g.save();
      g.translate(pan * 1.15, 0);
      fig(g, 206, 446, 158, { nation: 'uk', dress: 'officer', pose: env.speaking ? 'speak' : 'binoc', talk: !!env.speaking,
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
    var hor = o.hor, sunX = o.sunX, sunY = o.sunY, sunLeft = sunX < W / 2, night = L.night, bl = o.blizzard;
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
        wisps(x, L, { seed: 3, n: 12, y0: 40, y1: 200, w: 560, h: 7, sunX: sunX,
          body: mix(L.zen, L.sky[1] || L.zen, 0.6), lit: night ? L.moon : '#f5c9a8', a: 0.7 });
      } else if (false) cloudDeck(x, L, {
        seed: 4, y: 190, wave: 50, lobeMin: 70, lobeMax: 190, sunX: sunX, reach: 1000,
        top: mix(L.zen, L.shade, 0.35), bottom: mix(L.sky[1] || L.zen, L.zen, 0.25),
        lit: night ? mix(L.moon, L.zen, 0.35) : mix(warm, '#ffd2b0', 0.3), glow: night ? L.moon : warm, glowA: night ? 0.2 : 0.55,
        rim: night ? L.moon : '#ffe6c8', rimW: 1.6
      });
      wisps(x, L, { seed: 6, n: 8, y0: hor - 100, y1: hor - 26, w: 360, h: 5, sunX: sunX,
        body: mix(L.sky[1] || L.zen, L.hor, 0.4), lit: night ? L.moon : '#ffd9b8', a: 0.8 });
      if (bl) { hazeBand(x, Y0, hor, mix(L.hor, '#dfe6ec', 0.3), 0.55, 0.2); }
      /* far land */
      var rp = ridge(71, hor + 2, 14, 0.004, 3, 0, 8);
      x.fillStyle = css(hazeC(L, mix(snowLit, snowSh, 0.3), 0.5));
      silhouette(x, rp, hor + 80); x.fill();
      if (o.forest) {
        treeLine(x, L, { seed: 5, y: hor + 8, h: 44, sunLeft: sunLeft, dark: hazeC(L, treeD, 0.6), top: hazeC(L, treeL, 0.62),
          snow: hazeC(L, snowLit, 0.45), snowA: 0.5, rim: hazeC(L, rimC, 0.3), rimA: 0.6 });
      } else {
        treeLine(x, L, { seed: 5, y: hor + 5, h: 14, sunLeft: sunLeft, dark: hazeC(L, treeD, 0.7), top: hazeC(L, treeL, 0.7),
          snow: null, rim: null });
        village(x, 250, hor + 3, 1, hazeC(L, treeD, 0.55), night ? L.key : mix(L.key, '#ffb060', 0.5), hazeC(L, snowLit, 0.3), 12, true);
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
      snowMounds(x, L, { seed: 12, n: 26, y0: hor + 20, y1: H + 20, sunX: sunX, lit: '#ffffff', shade: snowSh, rim: rimC });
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
    });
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
    });
    return { far: far, mid: mid, fore: fore, snowLit: snowLit, snowSh: snowSh, rim: rimC, warm: warm, treeD: treeD };
  }

  SC.winter = function (g, t, p, env) {
    p = p || {};
    var L = lightOf(env, SC.winter.mood(p)), dir = dirOf(p.dir, -1);
    var hor = 312, sunX = 860, sunY = 262, blizzard = bool(p.blizzard), forest = bool(p.forest);
    var pl = winterPlanes(g, env, L, { hor: hor, sunX: sunX, sunY: sunY, forest: forest, trackY0: 500, blizzard: blizzard });
    var pan = (t - 0.5) * 30 * dir;
    blit(g, pl.far, pan * 0.1, 0);
    blit(g, pl.mid, pan * 0.4, 0);
    blit(g, pl.fore, pan * 1.2, 0);
    var tq = env.tq, wx = blizzard ? -520 : -60, wy = blizzard ? 170 : 55;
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
    var ca = cacheOf(env), k = 'LH:' + key + ':' + Math.round(h * 20), l = LB('hazed');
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
  function fig(g, x, y, h, o) {
    var l = LB('figure');
    if (l) { try { l.figure(g, x, y, qh(h), o); return; } catch (e) { /* fall through */ } }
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
    var l = LB('vehicle');
    if (l) { try { l.vehicle(g, x, y, qh(len), o); return; } catch (e) { /* fall through */ } }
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
    var r = rng(o.seed), s = o.s0, bw, bh, floors, i, j, cols, fw, winW = 1.25, winH = 2.0, list = [];
    while (s < o.s1) {
      bw = 9 + r() * 10; floors = 4 + Math.floor(r() * 3); bh = floors * 3.4 + 1.2;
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
      if (b.ruin > 0.35) {
        var k2, steps = 9;
        for (k2 = 0; k2 <= steps; k2++) {
          var ss = lerp(b.s0, b.s1, k2 / steps), hh = top * (0.45 + 0.55 * rs()) * (k2 === 0 || k2 === steps ? 1 : 1);
          x.lineTo(rd.sx(ss, o.off), rd.sy(ss, o.off, hh));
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
        x.lineTo(rd.sx(b.s1 - 0.3, o.off + 2.2), rd.sy(b.s1 - 0.3, o.off + 2.2, top + 3));
        x.lineTo(rd.sx(b.s0 + 0.3, o.off + 2.2), rd.sy(b.s0 + 0.3, o.off + 2.2, top + 3));
        x.closePath();
        x.fill();
        for (j = 0; j < 2; j++) {
          var cs = lerp(b.s0, b.s1, 0.25 + j * 0.5);
          x.fillRect(rd.sx(cs, o.off + 3), rd.sy(cs, o.off + 3, top + 4.6), 0.9 * rd.k(cs, o.off + 3), 1.8 * rd.k(cs, o.off + 3));
        }
        /* dormers */
        x.fillStyle = css(o.glass);
        cols = Math.max(1, Math.floor((b.s1 - b.s0) / 3.2));
        for (j = 0; j < cols; j++) {
          var ds = lerp(b.s0, b.s1, (j + 0.5) / cols);
          x.beginPath(); quadP(x, rd, ds - 0.45, ds + 0.45, o.off + 1.1, top + 0.6, top + 1.8); x.fill();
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
          var hole = b.ruin > 0.35 && (v0 > top * 0.4 || rs() < 0.3);
          var litW = !hole && rs() < (o.winLit || 0);
          if (j === 0) {
            x.fillStyle = css(o.door || o.glass);
            x.beginPath(); quadP(x, rd, s0 - 0.2, s0 + winW + 0.2, o.off, 0, 2.6); x.fill();
            continue;
          }
          x.fillStyle = css(hole ? o.hole : (litW ? o.winCol : o.glass));
          x.beginPath(); quadP(x, rd, s0, s0 + winW, o.off, v0, v0 + winH); x.fill();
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
      /* rim of the key light down one edge of each building */
      x.strokeStyle = css(o.rim, 0.75);
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, 0));
      x.lineTo(rd.sx(b.s0, o.off), rd.sy(b.s0, o.off, b.ruin > 0.35 ? top * 0.45 : top));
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
  function marchSetup(p) {
    var mood = str(p.mood);
    if (mood !== 'victory' && mood !== 'weary' && mood !== 'prisoners') { mood = 'grim'; }
    var snow = bool(p.snow), city = bool(p.city), fl = p.flags;
    var nation = str(p.nation), guards = str(p.guards);
    if (!nation && fl && typeof fl !== 'boolean') {
      var c0 = typeof fl === 'string' ? fl : (fl.length ? fl[0] : '');
      if ({ us: 1, uk: 1, su: 1, fr: 1, pl: 1, tr: 1, gr: 1, yu: 1, au: 1, it: 1, jp: 1 }[c0]) { nation = c0; }
      if (c0 === 'fr_free') { nation = 'fr'; }
    }
    if (mood === 'prisoners') {
      if (!nation) { nation = (snow || city) ? 'de' : 'us'; }
      if (!guards) { guards = nation === 'de' ? 'su' : (nation === 'us' ? 'jp' : 'uk'); }
    }
    if (!nation) { nation = snow ? 'su' : 'uk'; }
    return { mood: mood, snow: snow, city: city, nation: nation, guards: guards };
  }
  SC.march = function (g, t, p, env) {
    p = p || {};
    var M = marchSetup(p), mood = M.mood, L = lightOf(env, SC.march.mood(p));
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
        facades(x, rd, { s0: 17, s1: 150, off: 7.5, seed: 5, wall: sLit, wallSh: sSh, trim: mix(sLit, '#ffffff', 0.25),
          glass: mix(L.shade, L.zen, 0.35), door: L.shade, winCol: mix(L.key, '#ffb060', 0.3), winLit: night ? 0.35 : 0,
          hole: hole, ruin: mood === 'grim' && !snow, rim: rimC, roof: darkC(L, '#4a4a58', 1.1),
          shadowV: night ? null : 6, shadowK: 0.12, balcony: true });
        facades(x, rd, { s0: 34, s1: 150, off: -8.5, seed: 8, wall: mix(sSh, L.shade, 0.3), wallSh: L.shade, trim: mix(sSh, sLit, 0.4),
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
          } else {
            poplar(x, rd.sx(i, 9), rd.sy(i, 9, 0), 14 * k3, hazeC(L, trD, hz), hazeC(L, trL, hz), rimC, sunX < rd.sx(i, 9), 70 + i);
          }
        }
        for (i = 140; i >= 40; i -= 9) {
          var k4 = rd.k(i, -6.5);
          poplar(x, rd.sx(i, -6.5), rd.sy(i, -6.5, 0), 22 * k4, hazeC(L, trD, clamp((i - 20) / 110, 0.1, 0.75)),
            hazeC(L, trL, clamp((i - 20) / 110, 0.1, 0.75)), rimC, sunX < rd.sx(i, -6.5), 170 + i);
        }
      }
      hazeBand(x, hor - 10, hor + 60, L.haze, 0.35, 0);
    });
    var pan = (t - 0.5) * 26 * dir;
    blit(g, planes, pan * 0.3, 0);
    g.save();
    g.translate(pan * 0.3, 0);
    /* the column */
    var files = mood === 'victory' ? 4 : (mood === 'weary' ? 2 : (mood === 'prisoners' ? 4 : 3));
    var ranks = Math.ceil(n / files), sA = -3, sB = 70;
    var spacing = clamp((sB - sA) / ranks, 1.35, 7), v = mood === 'victory' ? 1.3 : (mood === 'grim' ? 1.2 : (mood === 'weary' ? 0.75 : 0.9));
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
      } else if (mood === 'prisoners') {
        o.nation = M.nation; o.pose = 'walk'; o.gun = 'none'; o.dress = hash(m.i * 2.2) < 0.7 ? 'coat' : 'field';
        o.hat = hash(m.i * 4.4) < 0.5 ? 'none' : 'side';
        o.pack = false;
      } else {
        o.nation = M.nation; o.pose = pose;
        o.dress = snow ? 'coat' : (hash(m.i * 2.9) < 0.25 ? 'coat' : 'field');
        o.carry = mood === 'victory' ? 'shoulder' : (hash(m.i * 6.1) < 0.72 ? 'slung' : 'shoulder');
        if (mood === 'weary' && hash(m.i * 7.7) < 0.3) { o.gun = 'none'; o.hat = 'none'; }
        if (mood === 'weary' && hash(m.i * 8.8) < 0.2) { o.pose = 'walk'; o.phase += 0.37; }
      }
      if (h < 3) { continue; }
      fig(g, x, y, h, o);
      /* the colour party carries the flags at the head of a parade */
      if (flags.length && mood !== 'prisoners' && !m.guard && !m.crowd && m.i < files && m.i < flags.length + 1 && m.i % 2 === 0) {
        flag(g, x + dir * h * 0.08, y - h * 1.42, h * 0.62, flags[(m.i / 2) % flags.length], { t: time, wind: 0.75, face: dir, pole: h * 0.9, light: Lm });
      }
    }
    g.restore();
    /* the roadside figure: an officer who salutes a parade or speaks */
    var ox = 250 + pan * 0.9, oy = 540;
    var LO = libLight(env, L, 'mo', { x: 0.92, y: -0.25, key: keyC, rim: rimC, back: L.rim, bk: 0.5, k: (L.mood === 'snow' || L.mood === 'day') ? 0.4 : 0.16, amb: L.amb, dark: L.shade });
    if (mood !== 'prisoners' || env.speaking) {
      g.save();
      fig(g, ox, oy, 262, { nation: mood === 'prisoners' ? M.guards : M.nation, dress: 'officer', face: 1,
        pose: env.speaking ? 'speak' : (mood === 'victory' ? 'salute' : 'stand'), talk: !!env.speaking, light: LO, t: tq, seed: 9, gun: 'none' });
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
      var gr = x.createRadialGradient(0, 0, 4, 0, 0, 34);
      gr.addColorStop(0, css(body, a));
      gr.addColorStop(0.72, css(body, a * 0.92));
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
    var n = o.n || 16, i, k, y, px, rr, a, wind = o.wind || 0.3, seed = o.seed || 0, rise = o.rise || 0.08;
    for (i = 0; i < n; i++) {
      k = fract(i / n + tq * rise + hash(seed) * 0.5);
      y = by - k * h;
      rr = w * (0.35 + k * 1.1) * (0.8 + hash(seed + i * 3.7) * 0.4);
      px = bx + wind * h * k * k + Math.sin(i * 2.3 + seed) * w * 0.25 * k;
      a = (o.a || 1) * (k < 0.08 ? k / 0.08 : 1) * (1 - Math.pow(k, 3));
      if (a <= 0.02) { continue; }
      g.globalAlpha = a;
      g.drawImage(spr.cv, px - rr * 1.05, y - rr * 1.05, rr * 2.1, rr * 2.1);
    }
    g.globalAlpha = 1;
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
    var hor = 392, f = 900, hc = 1.3, cm = cam(hor, f, hc), i, x, y, len, k;
    var sunX = dir > 0 ? 250 : 1030, sunY = night ? 90 : hor - 64;
    var keyC = night ? (nW ? L.key : L.moon) : L.key, rimC = mix(keyC, '#ffffff', 0.35);
    var groundM = snow ? C('#d7e1ea') : (mud ? C('#4a3a2c') : C(dust ? '#a88c5c' : '#8a7a44'));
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
      var cBody = night ? mix(L.zen, L.shade, 0.3) : mix(L.sky[1] || L.zen, L.zen, 0.45);
      cumulusBank(x, { seed: 7, n: 5, x0: X0, x1: X0 + FW, y: hor - 190, w: 420, h: 110, lx: dir > 0 ? -0.8 : 0.8, ly: 0.3,
        body: cBody, base: mix(cBody, L.hor, 0.35), lit: night ? mix(L.moon, cBody, 0.5) : mix(L.key, L.hor, 0.3), rim: night ? L.moon : mix(L.key, '#ffffff', 0.4), a: 0.92 });
      cumulusBank(x, { seed: 9, n: 7, x0: X0, x1: X0 + FW, y: hor - 70, w: 260, h: 56, lx: dir > 0 ? -0.8 : 0.8, ly: 0.25,
        body: mix(cBody, L.hor, 0.45), base: mix(cBody, L.hor, 0.65), lit: night ? mix(L.moon, L.hor, 0.5) : mix(L.key, L.hor, 0.2), rim: rimC, a: 0.85 });
      wisps(x, L, { seed: 12, n: 8, y0: 20, y1: hor - 220, w: 500, h: 5, sunX: sunX, body: mix(L.zen, L.hor, 0.3), lit: night ? L.moon : L.key, a: 0.5 });
      hazeBand(x, hor - 70, hor + 2, L.haze, 0, 0.55);
      /* the far steppe, a tree line and a village */
      var rp = ridge(41, hor + 2, 10, 0.0035, 3, 0, 8);
      x.fillStyle = css(hazeC(L, darkC(L, groundM, 1.2), 0.55));
      silhouette(x, rp, hor + 60); x.fill();
      treeLine(x, L, { seed: 44, y: hor + 3, h: snow ? 18 : 14, sunLeft: sunX < W / 2, dark: hazeC(L, darkC(L, '#2c3a2a', 1.2), 0.62),
        top: hazeC(L, darkC(L, '#3a4a30', 1.3), 0.62), snow: snow ? hazeC(L, '#e8eef2', 0.3) : null, rim: null });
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
          x.fillStyle = css(mix(L.hor, L.key, 0.25), 0.55 + r5() * 0.3);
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
        x.fillStyle = css(mix(fc, L.shade, 0.4));
        x.beginPath(); x.moveTo(X0, 512); for (q = X0; q <= X0 + FW; q += 18) { x.lineTo(q, 506 + Math.sin(q * 0.05) * 8 + r6() * 6); } x.lineTo(X0 + FW, H + MY); x.lineTo(X0, H + MY); x.closePath(); x.fill();
      } else {
        /* standing grain, heavy ears, rim-lit against the light */
        var stalkD = night ? L.shade : darkC(L, dust ? '#8a6a3a' : '#7a6a2a', 1.3), stalkL = night ? L.moon : rimC;
        for (q = 0; q < 190; q++) {
          var sx = X0 + r6() * FW, sy = 500 + r6() * 70, sh2 = 40 + r6() * 70, lean = (r6() - 0.5) * 0.3;
          x.strokeStyle = css(stalkD); x.lineWidth = 1.3;
          x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + lean * sh2 * 0.5, sy - sh2 * 0.6, sx + lean * sh2, sy - sh2); x.stroke();
          x.fillStyle = css(stalkD);
          x.beginPath(); x.ellipse(sx + lean * sh2 + lean * 6, sy - sh2 - 7, 2.6, 8, lean, 0, Math.PI * 2); x.fill();
          if (r6() < 0.7) {
            x.strokeStyle = css(stalkL, 0.75); x.lineWidth = 0.9;
            x.beginPath(); x.ellipse(sx + lean * sh2 + lean * 6, sy - sh2 - 7, 2.6, 8, lean, dir > 0 ? Math.PI * 0.6 : -Math.PI * 0.4, dir > 0 ? Math.PI * 1.4 : Math.PI * 0.4); x.stroke();
          }
        }
        x.fillStyle = css(mix(stalkD, L.shade, 0.3));
        x.fillRect(X0, 540, FW, 80);
      }
    });
    var pan = (t - 0.5) * 34 * dir;
    blit(g, bg, pan * 0.25, 0);
    var LL = libLight(env, L, 'k', { x: sunX < W / 2 ? -0.9 : 0.9, y: -0.3, key: keyC, rim: rimC, back: night ? L.moon : mix(L.amb, L.rim, 0.5),
      bk: 0.35, k: (snow || L.mood === 'day') ? 0.45 : 0.16, amb: L.amb, dark: L.shade });
    var smokeSpr = billowSprite(g, env, 'k.smk', night ? mix(L.shade, '#1a1418', 0.5) : mix(L.shade, '#2a2228', 0.5),
      night ? '#ff8a3d' : mix(L.key, '#ffb070', 0.3), sunX < W / 2 ? -0.7 : 0.7, 0.5, 0.9);
    var dustSpr = puffSprite(g, env, 'k.dust', snow ? mix(L.hor, '#ffffff', 0.4) : mix(litC(L, groundM, 0.9), L.haze, 0.4),
      snow ? '#ffffff' : rimC, sunX < W / 2);
    g.save();
    g.translate(pan * 0.5, 0);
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
        var z = 17 + rank * 11 + (side < 0 ? 4 : 0);
        list.push({ z: z, X: side > 0 ? 3.2 + rank * 3 : -4 - rank * 3, face: side > 0 ? -1 : 1, kind: side > 0 ? 't34' : (rank % 2 ? 'panzer4' : 'tiger'), i: i });
      }
    } else {
      for (i = 0; i < n; i++) {
        list.push({ z: 17 + i * 9 + hash(i * 7.1) * 3, X: dir * (2.5 - i * 5.5) + (hash(i * 4.3) - 0.5) * 1.5, face: dir, kind: kind, i: i });
      }
    }
    list.sort(function (a, b) { return b.z - a.z; });
    for (k = 0; k < list.length; k++) {
      var tk = list[k], mv = mixed ? 0.6 : 1.4;
      len = 6.2 * f / tk.z;
      x = cm.x(tk.X, tk.z) + tk.face * tq * mv * f / tk.z * 0.9;
      y = cm.y(tk.z);
      var Lt = tk.z > 30 ? hazedL(env, LL, 'k', clamp((tk.z - 30) / 60, 0, 0.5)) : LL;
      var fire = mixed ? salvo(tq, 2.6, 0.13 + tk.i * 0.37) : (night ? salvo(tq, 3.1, 0.2 + tk.i * 0.41) : 0);
      trail(g, dustSpr, x - tk.face * len * 0.46, y - len * 0.05, len / 170, tk.face, tq + tk.i * 0.29, 9, 170, 30,
        snow ? 0.5 : (dust ? 0.75 : (mud ? 0.35 : 0.5)), 30 + tk.i);
      veh(g, x, y, len, { kind: tk.kind, face: tk.face, light: Lt, t: tq, move: true, snow: snow, fire: fire, gun: mixed ? 2 : 0,
        riders: tk.kind === 't34' && nI && !mixed && tk.i > 0 ? 'su' : undefined, col: snow && tk.kind !== 'tiger' ? '#aeb4ac' : undefined });
      fx('shadow', [g, x, y + 2, len * 1.05, 0.4]);
      if (fire > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, x + tk.face * len * 0.9, y - len * 0.42, len * 0.9, '#ffb25a', 0.5 * fire);
        g.restore();
      }
      if (tk.i === 0) {
        commander(g, x, y, len, tk.kind, tk.face, Lt, { nation: KIND_NAT[tk.kind] || 'de', t: tq,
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
        var ex = fract(tq * 0.45 + i * 0.29);
        if (ex < 0.5) { fx('explosion', [g, 300 + i * 330 + hash(i) * 80, hor + 18 + i * 10, 26 + i * 6, { age: ex * 2, seed: i + Math.floor(tq * 0.45 + i * 0.29) }]); }
      }
    }
    /* infantry: running with the tanks, rifles at the port */
    var nat = mixed ? 'su' : (KIND_NAT[kind] || 'de');
    for (i = 0; i < (mixed ? Math.min(nI, 5) : nI); i++) {
      var zi = 11 + (i % 4) * 2.2 + hash(i * 2.7) * 2, xi = dir * (-3.5 - i * 2.4) + (hash(i * 5.9) - 0.5) * 2;
      var fx0 = cm.x(xi, zi) + dir * tq * 3.2 * f / zi * 0.9;
      fig(g, fx0, cm.y(zi), 1.8 * f / zi, { nation: nat, pose: 'run', carry: 'port', face: mixed ? -1 : dir, light: LL, t: tq,
        phase: hash(i * 1.9), seed: 40 + i, dress: snow ? 'winter' : 'field' });
    }
    g.restore();
    blit(g, fg, pan * 1.2, 0);
    if (snow) { drift(g, env, { n: 260, wx: -60 * dir, wy: 60, seed: 11, size: 2.2, sway: 5, col: css('#ffffff', 0.85) }); }
    if (dust) {
      g.fillStyle = css(mix(L.haze, L.key, 0.2), 0.12);
      g.fillRect(X0, Y0, FW, FH);
      drift(g, env, { n: 180, wx: 160 * dir, wy: -8, seed: 13, size: 1.6, sway: 3, col: css(mix(L.key, '#e8c898', 0.5), 0.35) });
    }
    if (mud) { fx('rain', [g, { t: tq, n: env.quality < 0.6 ? 110 : 220, ang: 10, len: 20, col: '#cfd8dc', a: 0.25, seed: 4 }]); }
  };
  SC.tanks.mood = function (p) {
    p = p || {};
    if (bool(p.night)) { return 'night'; }
    if (bool(p.snow)) { return 'snow'; }
    if (bool(p.mud)) { return 'day'; }
    if (bool(p.dust)) { return 'dusk'; }
    return 'dawn';
  };
})();
