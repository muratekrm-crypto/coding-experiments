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
    L.hor = L.sky[L.sky.length - 1];
    L.zen = L.sky[0];
    L.snowy = name === 'snow';
    return L;
  }

  /* material colour under the key light (lit) and in shadow (dark) */
  function litC(L, mat, k) {
    k = (k == null) ? 1 : k;
    var m = C(mat);
    var lk = mul(m, L.key, L.kl * k * 1.08), la = mul(m, L.amb, L.ka * 0.55);
    return add(lk, la);
  }
  function darkC(L, mat, k) {
    k = (k == null) ? 1 : k;
    var m = C(mat);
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
      var zg = x.createLinearGradient(0, Y0, 0, hor);
      zg.addColorStop(0, css(o.zenith, o.zenithA || 0.85));
      zg.addColorStop(o.zenithTo || 0.6, css(o.zenith, 0));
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
})();
