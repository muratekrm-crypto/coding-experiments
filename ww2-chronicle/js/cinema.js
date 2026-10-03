/* ===========================================================================
 * THE CINEMA — player, post-processing and the core scenes (ww2-chronicle)
 * ---------------------------------------------------------------------------
 * Plays WW2FILMS[key] on a 1280 × 544 (2.35:1) canvas in "Technicolor noir"
 * (SPEC §9). ES5, no dependencies. Needs js/cinema-lib.js (CINEMA_LIB).
 *
 * API (window.CINEMA)
 *   play(key, { lang: 'en'|'tr', title: 'June 1944', rate: 1 }) → true|false
 *   close()  pause()  resume()  seek(seconds)
 *   poster(key, canvas, { lang, shot, at }) → true|false   one fully graded
 *            still (default: the first non-title shot at 55 %) at the canvas's
 *            own size; never throws. Redraws itself once the fonts arrive.
 *   scenes   the merged scene registry (core scenes win their own names)
 *   _state() → { t, dur, done, paused, shots: [{ name, at, d }] } | null
 *   _split(text) → { who, line }  the speaker split (§9.4)
 *   _errors  scene errors caught by the frame loop ([{ scene, msg, n }])
 *   version
 *
 * SCENE ENVIRONMENT (env) — SPEC §9.5 plus a few extras:
 *   W, H, time, tq (12 fps), dur, lang, seed, rand(i), cache, speaking,
 *   speaker, mood, pal, quality, font(role, px)
 *   extras: t (shot progress 0…1), lib (= CINEMA_LIB), cam { x, y, z }
 *   (camera pan in logical px and zoom; for parallax translate far layers by
 *   cam.x * k), speakers (every speaker head in this shot, in order), key
 *   (film key), shot (index), reel (1…73), poster (true when drawing a poster)
 *
 * Shot params understood by the engine for every scene: p.cam = 'push' | 'pull'
 * | 'drift' | 'tilt' | 'crane' | 'still' (overrides the seeded camera move).
 * A scene function may carry .mood(p) → mood name and .cam = default camera.
 * env.seed is a small positive integer (safe under `| 0`); env.cap is the
 * shot's typewritten caption text ('' if none).
 *
 * CORE SCENE EXTRAS (beyond §9.5): map labels may carry side: 'n' 's' 'e' 'w'
 * 'ne' 'nw' 'se' 'sw' ({ at: 'gold', side: 's' }) — explicit labels are never
 * dropped (far placements get a thin leader line); deck p.crew = 'us' (default)
 * | 'rn' (Royal Navy ratings) | 'mixed' (alternating RN and US) | 'jp'; radio
 * shows up to three of mic / dial / family / square in equal parts of the shot;
 * flash draws the Genbaku Dome only with landmark 'genbaku' (else a harbour town
 * with a torii); conf / noir / radio / deck cast leaders from the shot's speakers.
 *
 * ERRORS: every exception caught by the frame loop is recorded once per
 * film / shot / scene / message in CINEMA._errors as { film, shot, scene, msg,
 * stack, n } and logged once with console.error; playback carries on (the shot
 * falls back to `noir`). CINEMA._mapLabels(key, shot, lang) → the label plan of
 * a map shot ({ placed: [text, '*' = leader line], dropped: [auto labels] }).
 * =========================================================================== */
(function () {
  'use strict';
  var W = 1280, H = 544, PI = Math.PI, TAU = PI * 2;
  var LIB = window.CINEMA_LIB;
  window.CINEMA_SCENES = window.CINEMA_SCENES || {};
  var CINEMA = window.CINEMA = window.CINEMA || {};
  CINEMA.version = '1.0';
  CINEMA._errors = [];
  var CORE = {};
  var CORE_NAMES = ['title', 'map', 'conf', 'noir', 'radio', 'memorial', 'flash', 'deck'];

  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return 0.5 - 0.5 * Math.cos(PI * clamp(t, 0, 1)); }
  function smooth01(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hashStr(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(seed, i) { return LIB ? LIB.rnd(seed, i) : ((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1 + 1) % 1; }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function nowS() { return now() / 1000; }

  /* ------------------------------------------------------------ scenes --- */
  function sceneFn(name) {
    var ext = window.CINEMA_SCENES || {};
    if (CORE[name]) { return CORE[name]; }
    if (typeof ext[name] === 'function') { return ext[name]; }
    return CORE.noir;
  }
  function mergeScenes() {
    var ext = window.CINEMA_SCENES || {}, k, reg = CINEMA.scenes || {};
    for (k in reg) { if (reg.hasOwnProperty(k)) { delete reg[k]; } }
    for (k in ext) { if (ext.hasOwnProperty(k) && typeof ext[k] === 'function') { reg[k] = ext[k]; } }
    for (k in CORE) { if (CORE.hasOwnProperty(k)) { reg[k] = CORE[k]; } }
    CINEMA.scenes = reg;
    return reg;
  }
  CINEMA.scenes = {};

  /* ---------------------------------------------------- bilingual text --- */
  var UI = {
    en: { hint: 'click to pause · Esc to close', close: 'Close film', replay: '↻ Replay', paused: 'Paused', end: 'THE END', series: 'THE SECOND WORLD WAR', reel: 'REEL', mbm: 'MONTH BY MONTH', film: 'Film' },
    tr: { hint: 'duraklat: tıkla · kapat: Esc', close: 'Filmi kapat', replay: '↻ Yeniden oynat', paused: 'Duraklatıldı', end: 'SON', series: 'İKİNCİ DÜNYA SAVAŞI', reel: 'MAKARA', mbm: 'AY AY', film: 'Film' }
  };
  function reelLine(lang, reel) { return lang === 'tr' ? UI.tr.series + ' · ' + reel + '. ' + UI.tr.reel : UI.en.series + ' · ' + UI.en.reel + ' ' + reel; }
  CINEMA._reelLine = reelLine;
  function isBi(o) {
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') { return false; }
    if (typeof o.en !== 'string' && typeof o.tr !== 'string') { return false; }
    for (var k in o) { if (o.hasOwnProperty(k) && k !== 'en' && k !== 'tr') { return false; } }
    return true;
  }
  function res(v, lang, depth) {
    depth = depth || 0;
    if (v === null || v === undefined || depth > 8) { return v; }
    if (Object.prototype.toString.call(v) === '[object Array]') { var a = []; for (var i = 0; i < v.length; i++) { a.push(res(v[i], lang, depth + 1)); } return a; }
    if (typeof v === 'object') {
      if (isBi(v)) { var s = lang === 'tr' ? (v.tr || v.en) : (v.en || v.tr); return typeof s === 'string' ? s : ''; }
      var o = {};
      for (var k in v) { if (v.hasOwnProperty(k)) { o[k] = res(v[k], lang, depth + 1); } }
      return o;
    }
    return v;
  }
  CINEMA._resolve = res;

  /* speaker split (§9.4) */
  CINEMA._split = function (text) {
    text = String(text === null || text === undefined ? '' : text);
    var ci = text.indexOf(': ');
    if (ci >= 2 && ci <= 48) {
      var head = text.slice(0, ci);
      if (!/[“”"«»„‟]/.test(head)) {
        var ok;
        if (!/[a-zçğıöşüâîû]/.test(head)) { ok = /[A-ZÇĞİÖŞÜÂÎÛ]/.test(head); }
        else {
          var ws = head.split(/[\s,]+/), fw = ws[0].replace(/^(Mc|Mac)(?=[A-Z])/, ''), UPW = /^[A-Z0-9ÇĞİÖŞÜÂÎÛ’'.\-]{2,}$/;
          ok = UPW.test(fw) || (/^[A-ZÇĞİÖŞÜÂÎÛ]$/.test(fw) && ws.length > 1 && UPW.test(ws[1].replace(/^(Mc|Mac)(?=[A-Z])/, '')));
        }
        if (ok) { return { who: head, line: text.slice(ci + 2) }; }
      }
    }
    return { who: '', line: text };
  };

  /* ------------------------------------------------------ film builder --- */
  var TRANS = { cut: 0, dissolve: 0.9, wipe: 0.72, iris: 1.15 };
  function reelOf(key) {
    var m = /^(\d{4})-(\d{1,2})$/.exec(String(key || ''));
    if (!m) { return 1; }
    return clamp((+m[1] - 1939) * 12 + (+m[2] - 9) + 1, 1, 99);
  }
  CINEMA._reel = reelOf;
  function camFor(sh, fn, seed) {
    var mode = (sh.p && typeof sh.p.cam === 'string') ? sh.p.cam : (fn && typeof fn.cam === 'string' ? fn.cam : null);
    var r = rnd(seed, 101), r2 = rnd(seed, 103), r3 = rnd(seed, 107);
    if (!mode || ['push', 'pull', 'drift', 'tilt', 'crane', 'still'].indexOf(mode) < 0) {
      mode = r < 0.32 ? 'push' : (r < 0.56 ? 'drift' : (r < 0.72 ? 'crane' : (r < 0.86 ? 'tilt' : 'pull')));
    }
    var sx = (r2 < 0.5 ? -1 : 1), c = { mode: mode, z0: 1.02, z1: 1.02, x0: 0, x1: 0, y0: 0, y1: 0 };
    switch (mode) {
      case 'push': c.z0 = 1.0; c.z1 = 1.075; c.x1 = sx * (8 + r3 * 14); c.y1 = (r3 - 0.5) * 12; break;
      case 'pull': c.z0 = 1.08; c.z1 = 1.005; c.x0 = sx * (10 + r3 * 12); c.y0 = (r3 - 0.5) * 10; break;
      case 'drift': c.z0 = c.z1 = 1.045; c.x0 = -sx * 22; c.x1 = sx * 22; c.y0 = (r3 - 0.5) * 8; c.y1 = -c.y0; break;
      case 'tilt': c.z0 = c.z1 = 1.05; c.y0 = (r2 < 0.6 ? 14 : -14); c.y1 = -c.y0; c.x1 = (r3 - 0.5) * 10; break;
      case 'crane': c.z0 = 1.015; c.z1 = 1.065; c.y0 = 16; c.y1 = -8; c.x0 = -sx * 8; c.x1 = sx * 8; break;
      default: c.z0 = 1.02; c.z1 = 1.03; c.x1 = sx * 4;
    }
    return c;
  }
  function camAt(c, t) {
    var e = 0.62 * clamp(t, 0, 1) + 0.38 * ease(t);
    return { z: lerp(c.z0, c.z1, e), x: lerp(c.x0, c.x1, e), y: lerp(c.y0, c.y1, e) };
  }
  function buildFilm(key, lang, title) {
    var F = window.WW2FILMS && window.WW2FILMS[key];
    if (!F || !F.shots || !F.shots.length) { return null; }
    lang = lang === 'tr' ? 'tr' : 'en';
    var shots = [], at = 0, i, j, base = hashStr(key);
    for (i = 0; i < F.shots.length; i++) {
      var raw = F.shots[i];
      if (!raw || typeof raw !== 'object') { continue; }
      var d = clamp(num(raw.d, 6), 0.6, 30);
      var p = (raw.p && typeof raw.p === 'object') ? res(raw.p, lang) : {};
      var sh = {
        i: shots.length, s: typeof raw.s === 'string' ? raw.s : 'noir', d: d, at: at, p: p,
        trans: TRANS.hasOwnProperty(raw.trans) ? raw.trans : 'cut',
        cap: raw.cap ? String(res(raw.cap, lang) || '') : '',
        look: (typeof raw.look === 'string' && LIB && LIB.moods[raw.look]) ? raw.look : null,
        subs: [], speakers: [], seed: 1 + (base % 999983) + shots.length * 7919
      };
      var subs = Object.prototype.toString.call(raw.sub) === '[object Array]' ? raw.sub : [];
      var list = [];
      for (j = 0; j < subs.length; j++) {
        var u = subs[j];
        if (!u || typeof u[0] !== 'number' || !isFinite(u[0])) { continue; }
        var txt = res(u[1], lang);
        if (typeof txt !== 'string' || !txt) { continue; }
        list.push({ s: clamp(u[0], 0, 1), e: (typeof u[2] === 'number' && isFinite(u[2])) ? clamp(u[2], 0, 1) : null, text: txt });
      }
      list.sort(function (a, b) { return a.s - b.s; });
      for (j = 0; j < list.length; j++) {
        var en = list[j].e !== null ? list[j].e : (j + 1 < list.length ? list[j + 1].s : 1);
        if (j + 1 < list.length && list[j].e !== null) { en = Math.min(en, 1); }
        var sp = CINEMA._split(list[j].text);
        var a = at + list[j].s * d, b = at + en * d;
        if (b <= a) { continue; }
        sh.subs.push({ a: a, b: b, who: sp.who, line: sp.line });
        if (sp.who && sh.speakers.indexOf(sp.who) < 0) { sh.speakers.push(sp.who); }
      }
      shots.push(sh);
      at += d;
    }
    if (!shots.length) { return null; }
    shots.push({ i: shots.length, s: 'title', d: 3, at: at, p: { end: true }, trans: 'iris', cap: '', look: null, subs: [], speakers: [], seed: 1 + (base % 999983) + 99991, end: true });
    var film = { key: key, lang: lang, title: title || '', shots: shots, dur: at + 3, reel: reelOf(key), caches: {}, cams: [] };
    for (i = 0; i < shots.length; i++) { film.cams.push(camFor(shots[i], sceneFn(shots[i].s), shots[i].seed)); }
    return film;
  }
  function transDur(film, i) {
    if (i <= 0 || i >= film.shots.length) { return 0; }
    var sh = film.shots[i], td = TRANS[sh.trans] || 0;
    return Math.min(td, film.shots[i - 1].d * 0.45, sh.d * 0.45);
  }
  function shotAt(film, T) {
    var sh = film.shots;
    for (var i = sh.length - 1; i >= 0; i--) { if (T >= sh[i].at) { return i; } }
    return 0;
  }
  function subAt(film, T) {
    var i = shotAt(film, T), sh = film.shots[i];
    for (var j = 0; j < sh.subs.length; j++) { if (T >= sh.subs[j].a && T < sh.subs[j].b) { return sh.subs[j]; } }
    return null;
  }

  /* -------------------------------------------------------------- fonts --- */
  var FONTS_READY = false, fontsP = null, fontWaiters = [];
  function loadFonts() {
    if (fontsP || FONTS_READY) { return; }
    try {
      if (!document.fonts || typeof document.fonts.load !== 'function' || typeof Promise === 'undefined') { FONTS_READY = true; return; }
      var sample = 'AZaz09 ÇĞİÖŞÜçğıöşüÂâÎîÛû’“”·–';
      var list = ['400 20px "WW Display"', '400 20px "WW Caps"', '600 20px "WW Caps"', '700 20px "WW Caps"', '300 20px "WW Caps"',
        '400 20px "WW Serif"', 'italic 400 20px "WW Serif"', '600 20px "WW Serif"', '400 20px "WW Mono"', '700 20px "WW Mono"'];
      var ps = [];
      for (var i = 0; i < list.length; i++) { ps.push(document.fonts.load(list[i], sample).then(null, function () { return null; })); }
      fontsP = Promise.all(ps).then(function () { fontsDone(); }, function () { fontsDone(); });
      setTimeout(function () { if (!FONTS_READY) { fontsDone(true); } }, 4000);
    } catch (e) { FONTS_READY = true; }
  }
  function fontsDone(timeout) {
    if (FONTS_READY) { return; }
    FONTS_READY = true;
    var w = fontWaiters; fontWaiters = [];
    for (var i = 0; i < w.length; i++) { try { w[i](); } catch (e) { /* ignore */ } }
    if (timeout) { /* fallback faces stay in use */ }
  }

  /* --------------------------------------------------------------- DOM --- */
  var D = {};
  var CSS = '.cinema-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(6,5,4,.95);color:#ece3cf}' +
    '.cinema-overlay[hidden],.cinema-replay[hidden],.cinema-paused[hidden]{display:none}' +
    '.cinema-frame{position:relative;box-sizing:border-box;width:min(100%,1280px,calc((100vh - 190px)*2.35));padding:12px;background:#17140f;border:1px solid #c9a352}' +
    '.cinema-bar{display:flex;align-items:center;gap:12px;margin-bottom:8px}' +
    '.cinema-title{flex:1 1 auto;min-width:0;color:#c9a352;font:400 20px "WW Display",Georgia,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cinema-hint{color:#b6aa91;font:600 11px "WW Caps",sans-serif;letter-spacing:.14em;text-transform:uppercase}' +
    '.cinema-close{background:none;border:1px solid #8a7240;color:#c9a352;font-size:18px;width:36px;height:36px;cursor:pointer}' +
    '.cinema-stage{position:relative;aspect-ratio:2.35/1;background:#000;cursor:pointer;overflow:hidden}' +
    '.cinema-canvas{display:block;width:100%;height:100%}' +
    '.cinema-replay{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:12px 22px;background:rgba(6,5,4,.8);color:#e2c57f;border:1px solid #c9a352;font:600 13px "WW Caps",sans-serif;letter-spacing:.16em;text-transform:uppercase;cursor:pointer}' +
    '.cinema-paused{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#e2c57f;font:600 12px "WW Caps",sans-serif;letter-spacing:.2em;text-transform:uppercase;pointer-events:none;background:radial-gradient(ellipse at center,rgba(6,5,4,.55),transparent 70%)}' +
    '.cinema-subs{min-height:4.6em;padding:12px 8px 4px;text-align:center;font-size:clamp(16px,1.6vw,22px)}' +
    '.cinema-who{display:block;color:#c9a352;font:700 12px "WW Caps",sans-serif;letter-spacing:.2em;text-transform:uppercase;margin-bottom:6px}' +
    '.cinema-who:empty{display:none}' +
    '.cinema-line{display:block;font:italic 400 1em/1.38 "WW Serif",Georgia,serif;color:#ece3cf}' +
    '.cinema-progress{position:relative;height:3px;margin-top:8px;background:rgba(201,163,82,.16)}' +
    '.cinema-progress>i{position:absolute;left:0;top:0;bottom:0;width:0;background:#c9a352}' +
    '.cinema-marks{position:absolute;inset:-3px 0;pointer-events:none}' +
    '.cinema-marks>b{position:absolute;top:0;bottom:0;width:1px;background:#b6aa91}' +
    'html.cinema-lock{overflow:hidden}';
  function injectCSS() {
    if (document.getElementById('cinema-fallback-css')) { return; }
    var st = document.createElement('style');
    st.id = 'cinema-fallback-css';
    st.appendChild(document.createTextNode(CSS));
    var head = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
    head.insertBefore(st, head.firstChild);
  }
  function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (parent) { parent.appendChild(e); } return e; }
  function buildDOM() {
    if (D.overlay && D.overlay.parentNode) { return; }
    injectCSS();
    var ov = el('div', 'cinema-overlay');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.hidden = true;
    var fr = el('div', 'cinema-frame', ov); fr.setAttribute('tabindex', '-1');
    var bar = el('header', 'cinema-bar', fr);
    var ti = el('span', 'cinema-title', bar); ti.id = 'cinema-title-' + Math.floor(Math.random() * 1e6);
    ov.setAttribute('aria-labelledby', ti.id);
    var hi = el('span', 'cinema-hint', bar);
    var cl = el('button', 'cinema-close', bar); cl.type = 'button'; cl.textContent = '✕';
    var stg = el('div', 'cinema-stage', fr);
    var cv = el('canvas', 'cinema-canvas', stg); cv.width = 1280; cv.height = 544;
    var rp = el('button', 'cinema-replay', stg); rp.type = 'button'; rp.hidden = true;
    var pz = el('div', 'cinema-paused', stg); pz.hidden = true;
    var sb = el('div', 'cinema-subs', fr); sb.setAttribute('aria-live', 'polite');
    var who = el('span', 'cinema-who', sb), line = el('span', 'cinema-line', sb);
    var pg = el('div', 'cinema-progress', fr), bi = el('i', null, pg), mk = el('span', 'cinema-marks', pg);
    (document.body || document.documentElement).appendChild(ov);
    D = { overlay: ov, frame: fr, title: ti, hint: hi, close: cl, stage: stg, canvas: cv, g: cv.getContext('2d'), replay: rp, paused: pz, who: who, line: line, bar: bi, marks: mk, lastWho: null, lastLine: null };
    cl.addEventListener('click', function (e) { e.stopPropagation(); CINEMA.close(); });
    rp.addEventListener('click', function (e) { e.stopPropagation(); replay(); });
    stg.addEventListener('click', function () { if (!S) { return; } if (S.done) { replay(); } else if (S.paused) { CINEMA.resume(); } else { CINEMA.pause(); } });
    window.addEventListener('resize', function () { if (S) { sizeCanvas(); S.dirty = true; } });
  }

  /* ------------------------------------------------------------- state --- */
  var S = null;
  var Q = { level: 0, ema: 0, n: 0 };
  var LV = [{ s: 1, q: 1, bloom: 1 }, { s: 1, q: 0.9, bloom: 0 }, { s: 0.86, q: 0.8, bloom: 0 }, { s: 0.74, q: 0.66, bloom: 0 }, { s: 0.62, q: 0.52, bloom: 0 }, { s: 0.52, q: 0.42, bloom: 0 }];
  var BUF = {};
  var IRIS_IN = 1.0;
  function canvasOf(name, w, h) {
    var c = BUF[name];
    if (!c) { c = BUF[name] = document.createElement('canvas'); }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }
  function sizeCanvas() {
    if (!D.canvas) { return; }
    var cssW = (D.stage && D.stage.clientWidth) || D.canvas.clientWidth || 0;
    if (!cssW) { cssW = Math.min(1280, window.innerWidth || 1280); }
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.round(clamp(cssW * dpr * LV[Q.level].s, 320, 1920)), h = Math.round(w / 2.35);
    if (D.canvas.width !== w || D.canvas.height !== h) { D.canvas.width = w; D.canvas.height = h; }
  }
  function resetCtx(g) {
    for (var i = 0; i < 12; i++) { g.restore(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if ('filter' in g) { g.filter = 'none'; }
    g.shadowBlur = 0; g.shadowColor = 'rgba(0,0,0,0)'; g.shadowOffsetX = 0; g.shadowOffsetY = 0;
    if (g.setLineDash) { g.setLineDash([]); }
    g.lineWidth = 1; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.imageSmoothingEnabled = true;
    if ('letterSpacing' in g) { g.letterSpacing = '0px'; }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }
  var ERRSEEN = {};
  /* every caught exception is recorded once per film/shot/scene/message in
     CINEMA._errors ({ film, shot, scene, msg, stack, n }) and logged once with
     console.error, so test sweeps see it while playback carries on */
  function report(scene, e, film, shot) {
    var msg = String((e && e.message) || e), k = (film || '') + '|' + (shot === undefined ? '' : shot) + '|' + scene + '|' + msg;
    if (ERRSEEN[k]) { ERRSEEN[k].n++; return; }
    var rec = { film: film || null, shot: shot === undefined ? null : shot, scene: scene, msg: msg, stack: String((e && e.stack) || '').split('\n').slice(0, 5).join(' | '), n: 1 };
    ERRSEEN[k] = rec; CINEMA._errors.push(rec);
    try { if (window.console && console.error) { console.error('[cinema] ' + (film ? film + ' shot ' + shot + ' ' : '') + 'scene "' + scene + '" threw: ' + msg); } } catch (x) { /* ignore */ }
  }
  var DRAIN = { memorial: 0.55, ash: 0.93 };
  function moodFor(sh, fn) {
    if (sh.look) { return sh.look; }
    if (sh.end) { return 'deco'; }
    if (fn && typeof fn.mood === 'function') { try { var m = fn.mood(sh.p || {}); if (typeof m === 'string' && LIB.moods[m]) { return m; } } catch (e) { /* default */ } }
    if (fn && typeof fn.mood === 'string' && LIB.moods[fn.mood]) { return fn.mood; }
    return 'night';
  }

  /* render one shot at absolute time T into g (camera applied) → env */
  function renderShot(film, idx, T, g, rs, ox, oy, o) {
    var sh = film.shots[idx], lt = clamp((T - sh.at) / sh.d, 0, 1);
    var fn = sceneFn(sh.s), cache = film.caches[idx] || (film.caches[idx] = {});
    var mood = moodFor(sh, fn), cam = camAt(film.cams[idx], lt);
    var sp = (o && o.poster) ? null : subAt(film, T);
    if (sp && (T < sh.at || T >= sh.at + sh.d)) { sp = null; }
    var time = lt * sh.d, seed = sh.seed;
    var env = {
      W: W, H: H, time: time, tq: Math.floor(time * 12) / 12, dur: sh.d, lang: film.lang, seed: seed,
      rand: function (i) { return rnd(seed, i); }, cache: cache, speaking: !!(sp && sp.who), speaker: sp ? sp.who : '',
      speakers: sh.speakers, mood: mood, pal: LIB.pal(mood), quality: (o && o.q) || 1, font: LIB.font, lib: LIB,
      cam: { x: cam.x, y: cam.y, z: cam.z }, key: film.key, shot: idx, reel: film.reel, poster: !!(o && o.poster), t: lt,
      end: !!sh.end, title: film.title, cap: sh.cap || ''
    };
    var z = rs * cam.z;
    function arm() { g.setTransform(z, 0, 0, z, ox + rs * (W / 2) - (W / 2 + cam.x) * z, oy + rs * (H / 2) - (H / 2 + cam.y) * z); }
    resetCtx(g);
    arm();
    LIB.setScale(z);
    var p = sh.p || {};
    if (sh.end) { p = { end: true }; }
    try { fn(g, lt, p, env); }
    catch (e) {
      report(sh.s, e, film.key, idx);
      resetCtx(g); arm();
      try { CORE.noir(g, lt, {}, env); } catch (e2) { resetCtx(g); g.fillStyle = '#0b0c10'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); }
    }
    resetCtx(g);
    return env;
  }

  /* ------------------------------------------------------ transitions --- */
  function irisMask(g, cw, ch, f) {
    if (f >= 1) { return; }
    var cx = cw / 2, cy = ch / 2, R = Math.sqrt(cx * cx + cy * cy) * 1.03, r = R * clamp(f, 0, 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.beginPath(); g.rect(0, 0, cw, ch); g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU, true); g.fill('evenodd');
    if (r > 2) {
      var gr = g.createRadialGradient(cx, cy, Math.max(0, r - ch * 0.035), cx, cy, r);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.9)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(201,163,82,0.22)'; g.lineWidth = Math.max(1, ch * 0.002); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
    }
  }
  function wipe(g, buf, cw, ch, f) {
    var sl = cw * 0.22, e = -sl / 2 + clamp(f, 0, 1) * (cw + sl);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath(); g.moveTo(-4, -4); g.lineTo(e - sl / 2, -4); g.lineTo(e + sl / 2, ch + 4); g.lineTo(-4, ch + 4); g.closePath(); g.clip();
    g.drawImage(buf, 0, 0);
    g.restore();
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = Math.max(2, cw * 0.003);
    g.beginPath(); g.moveTo(e - sl / 2, -4); g.lineTo(e + sl / 2, ch + 4); g.stroke();
    g.restore();
  }

  /* ---------------------------------------------------- the period finish --- */
  var VIG = { k: '', c: null }, GRAIN = null;
  function vignette(cw, ch) {
    var k = cw + 'x' + ch;
    if (VIG.k === k && VIG.c) { return VIG.c; }
    var w = cw, h = ch, c = document.createElement('canvas');
    c.width = w; c.height = h;
    var vg = c.getContext('2d');
    vg.save(); vg.translate(w / 2, h / 2); vg.scale(1, (h / w) * 1.55);
    var r = w * 0.64, gr = vg.createRadialGradient(0, 0, r * 0.42, 0, 0, r * 1.02);
    gr.addColorStop(0, 'rgba(0,0,0,0.03)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0.54)');
    vg.fillStyle = gr; vg.fillRect(-w, -w * 2, w * 2, w * 4);
    vg.restore();
    VIG = { k: k, c: c };
    return c;
  }
  function grainTiles() {
    if (GRAIN) { return GRAIN; }
    GRAIN = [];
    var seed = 12345;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var t = 0; t < 4; t++) {
      var c = document.createElement('canvas'); c.width = 160; c.height = 160;
      var gg = c.getContext('2d'), id = gg.createImageData(160, 160), d = id.data;
      for (var i = 0; i < d.length; i += 4) { var v = (r() + r() + r() - 1.5), lt = v > 0; d[i] = lt ? 255 : 0; d[i + 1] = lt ? 246 : 0; d[i + 2] = lt ? 228 : 0; d[i + 3] = Math.min(255, Math.abs(v) * (lt ? 40 : 58)); }
      gg.putImageData(id, 0, 0);
      GRAIN.push(c);
    }
    return GRAIN;
  }
  function bloom(g, cw, ch, amt) {
    var mw = Math.max(64, Math.round(cw / 3)), mh = Math.max(28, Math.round(ch / 3));
    var bw = Math.max(32, Math.round(cw / 8)), bh = Math.max(14, Math.round(ch / 8));
    var m = canvasOf('bm', mw, mh), a = canvasOf('ba', bw, bh), b = canvasOf('bb', bw, bh);
    var mg = m.getContext('2d'), ag = a.getContext('2d'), bg = b.getContext('2d');
    mg.globalCompositeOperation = 'copy'; mg.drawImage(g.canvas, 0, 0, mw, mh);
    ag.globalCompositeOperation = 'copy'; ag.drawImage(m, 0, 0, bw, bh);
    bg.globalCompositeOperation = 'copy'; bg.drawImage(a, 0, 0);
    bg.globalCompositeOperation = 'multiply'; bg.drawImage(a, 0, 0); bg.drawImage(a, 0, 0);
    bg.fillStyle = '#ffd2a0'; bg.fillRect(0, 0, bw, bh);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'screen'; g.globalAlpha = amt; g.imageSmoothingEnabled = true;
    g.drawImage(b, 0, 0, cw, ch);
    g.restore();
  }
  function post(g, cw, ch, mood, q, blm) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (blm && q > 0.6) { try { bloom(g, cw, ch, mood === 'ash' ? 0.2 : (mood === 'memorial' ? 0.5 : 0.4)); } catch (e) { /* skip */ } }
    var drain = DRAIN[mood] || 0;
    if (drain) { g.globalCompositeOperation = 'saturation'; g.globalAlpha = drain; g.fillStyle = '#808080'; g.fillRect(0, 0, cw, ch); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  function finish(g, cw, ch, frame, q, still) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    var fl = still ? 0.5 : LIB.hash(frame * 13 + 7);
    g.globalAlpha = 0.9 + 0.1 * fl;
    g.drawImage(vignette(cw, ch), 0, 0);
    g.globalAlpha = 1;
    var tiles = grainTiles(), tile = tiles[frame % tiles.length];
    var sc = Math.max(1, ch / 544 * 1.05), ox = Math.floor(LIB.hash(frame * 3 + 1) * 160), oy = Math.floor(LIB.hash(frame * 7 + 2) * 160);
    try {
      var pat = g.createPattern(tile, 'repeat');
      g.save();
      g.globalAlpha = q < 0.6 ? 0.45 : 0.62;
      g.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
      g.fillStyle = pat; g.fillRect(ox, oy, cw / sc + 2, ch / sc + 2);
      g.restore();
    } catch (e) { /* no grain */ }
    if (!still) {
      if (LIB.hash(frame * 31 + 5) < 0.035) {
        var dx = LIB.hash(frame * 17) * cw, dy = LIB.hash(frame * 19) * ch, s = (1 + LIB.hash(frame * 23) * 2.2) * ch / 544;
        g.fillStyle = LIB.hash(frame * 29) < 0.7 ? 'rgba(10,8,6,0.55)' : 'rgba(255,245,225,0.35)';
        g.beginPath(); g.arc(dx, dy, s, 0, TAU); g.fill();
        if (LIB.hash(frame * 37) < 0.3) { g.strokeStyle = 'rgba(10,8,6,0.35)'; g.lineWidth = 0.8 * ch / 544; g.beginPath(); g.moveTo(dx, dy); g.quadraticCurveTo(dx + 9 * s, dy - 6 * s, dx + 14 * s, dy + 4 * s); g.stroke(); }
      }
    }
  }
  /* typewritten Deco caption at a shot's start */
  function caption(g, sh, T, rs, ox, oy) {
    if (!sh || !sh.cap) { return; }
    var age = T - sh.at;
    if (age < 0.3) { return; }
    var hold = Math.min(sh.d - 0.4, 4.8);
    if (age > hold + 0.45) { return; }
    var a = age > hold ? 1 - (age - hold) / 0.45 : Math.min(1, (age - 0.3) / 0.25);
    var txt = String(sh.cap), n = Math.min(txt.length, Math.floor((age - 0.35) * 24));
    g.setTransform(rs, 0, 0, rs, ox, oy);
    var f = LIB.font('monoB', 17), tr = 1.5;
    var tw = LIB.measure(g, txt, f, tr), x = 34, y = 28, w = tw + 48, h = 40;
    LIB.plate(g, x, y, w, h, { a: 0.9 * a, step: 7 });
    if (n > 0) { LIB.text(g, txt.slice(0, n), x + 24, y + 26.5, { font: f, col: '#efe3c6', track: tr, a: a }); }
    var cur = n < txt.length || (Math.floor(age * 2.2) % 2 === 0 && age < hold - 0.5);
    if (cur) {
      var cwid = n > 0 ? LIB.measure(g, txt.slice(0, n), f, tr) + tr : 0;
      g.globalAlpha = a; g.fillStyle = '#c9a352'; g.fillRect(x + 24 + cwid, y + 12, 8, 17); g.globalAlpha = 1;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* one complete frame of a film at time T */
  function drawFrame(film, g, T, o) {
    o = o || {};
    var cw = g.canvas.width, ch = g.canvas.height, rs = o.rs || cw / W, ox = o.ox || 0, oy = o.oy || 0;
    resetCtx(g);
    g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch);
    var n = film.shots.length, i = shotAt(film, T), sh = film.shots[i], tr = null, td, env, mood, capShot = sh;
    if (!o.poster) {
      td = transDur(film, i);
      if (td > 0 && T < sh.at + td / 2) { tr = { a: i - 1, b: i, f: (T - (sh.at - td / 2)) / td, type: sh.trans }; }
      if (!tr && i + 1 < n) { td = transDur(film, i + 1); if (td > 0 && T >= film.shots[i + 1].at - td / 2) { tr = { a: i, b: i + 1, f: (T - (film.shots[i + 1].at - td / 2)) / td, type: film.shots[i + 1].trans }; } }
    }
    if (!tr) { env = renderShot(film, i, T, g, rs, ox, oy, o); mood = env.mood; }
    else {
      var f = clamp(tr.f, 0, 1);
      if (tr.type === 'iris') {
        if (f < 0.5) { env = renderShot(film, tr.a, T, g, rs, ox, oy, o); irisMask(g, cw, ch, 1 - ease(f * 2)); capShot = film.shots[tr.a]; }
        else { env = renderShot(film, tr.b, T, g, rs, ox, oy, o); irisMask(g, cw, ch, ease((f - 0.5) * 2)); capShot = film.shots[tr.b]; }
        mood = env.mood;
      } else {
        var envA = renderShot(film, tr.a, T, g, rs, ox, oy, o);
        var buf = canvasOf('B', cw, ch), bg = buf.getContext('2d');
        var envB = renderShot(film, tr.b, T, bg, rs, ox, oy, o);
        resetCtx(g);
        if (tr.type === 'wipe') { wipe(g, buf, cw, ch, f); } else { g.globalAlpha = f; g.drawImage(buf, 0, 0); g.globalAlpha = 1; }
        mood = f < 0.5 ? envA.mood : envB.mood; capShot = f < 0.5 ? film.shots[tr.a] : film.shots[tr.b];
      }
    }
    if (!o.poster && T < IRIS_IN) { irisMask(g, cw, ch, ease(T / IRIS_IN)); }
    resetCtx(g);
    var dbg = CINEMA._debug || {};
    if (dbg.t0 !== undefined) { if (dbg.flush) { g.getImageData(0, 0, 1, 1); } dbg.scene = now() - dbg.t0; }
    if (!dbg.nopost) { post(g, cw, ch, mood, num(o.q, 1), o.bloom !== 0); }
    if (!o.poster) { caption(g, capShot, T, rs, ox, oy); }
    if (!dbg.nopost) { finish(g, cw, ch, num(o.frame, 1), num(o.q, 1), !!o.still); }
    resetCtx(g);
  }
  CINEMA._drawFrame = function (key, canvas, T, opts) {
    opts = opts || {};
    var film = buildFilm(key, opts.lang, '');
    if (!film || !canvas) { return false; }
    mergeScenes();
    drawFrame(film, canvas.getContext('2d'), clamp(num(T, 0), 0, film.dur - 1e-4), { frame: 5, q: 1 });
    return true;
  };

  /* ------------------------------------------------------ the frame loop --- */
  function updateDOM() {
    if (!S || !D.overlay) { return; }
    var sp = subAt(S.film, Math.min(S.t, S.film.dur - 1e-4));
    var who = sp ? sp.who : '', line = sp ? sp.line : '';
    if (who !== D.lastWho) { D.who.textContent = who; D.lastWho = who; }
    if (line !== D.lastLine) { D.line.textContent = line; D.lastLine = line; }
    var pw = (clamp(S.t / S.film.dur, 0, 1) * 100).toFixed(2) + '%';
    if (pw !== D.lastPct) { D.bar.style.width = pw; D.lastPct = pw; }
    if (D.replay.hidden !== !S.done) { D.replay.hidden = !S.done; }
    var pz = !!(S.paused && !S.done);
    if (D.paused.hidden !== !pz) { D.paused.hidden = !pz; }
  }
  function govern(ms) {
    if (!S || S.paused || S.done) { return; }
    Q.ema = Q.ema ? Q.ema * 0.9 + ms * 0.1 : ms; Q.n++;
    if (Q.n > 24 && Q.ema > 24 && Q.level < LV.length - 1) { Q.level++; Q.n = 0; Q.ema *= 0.75; sizeCanvas(); }
    else if (Q.n > 180 && Q.ema < 9 && Q.level > 0) { Q.level--; Q.n = 0; sizeCanvas(); }
  }
  function renderNow() {
    if (!S || !D.g) { return; }
    S.dirty = false;
    var t0 = now();
    try {
      S.frame++;
      drawFrame(S.film, D.g, Math.min(S.t, S.film.dur - 1e-4), { frame: S.frame, q: LV[Q.level].q, bloom: LV[Q.level].bloom, still: S.paused || S.done });
    } catch (e) { report('frame', e); }
    govern(now() - t0);
    try { updateDOM(); } catch (e2) { report('dom', e2); }
  }
  function tick() {
    var t = nowS(), dt = S.last ? t - S.last : 0;
    S.last = t;
    dt = clamp(dt, 0, 0.1);
    if (!S.ready) {
      if (FONTS_READY || t >= S.waitUntil) { S.ready = true; S.dirty = true; }
      else { return; }
    }
    if (!S.paused && !S.done) {
      S.t += dt * S.rate;
      if (S.t >= S.film.dur) { S.t = S.film.dur; S.done = true; }
      S.dirty = true;
    }
    if (S.dirty) { renderNow(); }
  }
  function loop() {
    if (!S) { return; }
    S.raf = requestAnimationFrame(loop);
    try { tick(); } catch (e) { report('player', e); }
  }
  function stopLoop() { if (S && S.raf) { try { cancelAnimationFrame(S.raf); } catch (e) { /* ignore */ } S.raf = 0; } }
  function replay() { if (!S) { return; } S.t = 0; S.done = false; S.paused = false; S.dirty = true; S.last = 0; updateDOM(); try { D.frame.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  function setLock(on) {
    var r = document.documentElement, c = ' ' + r.className + ' ';
    if (on && c.indexOf(' cinema-lock ') < 0) { r.className = (r.className ? r.className + ' ' : '') + 'cinema-lock'; }
    if (!on && c.indexOf(' cinema-lock ') >= 0) { r.className = c.replace(' cinema-lock ', ' ').replace(/^\s+|\s+$/g, ''); }
  }
  function onKey(e) {
    if (!S || !D.overlay) { return; }
    var k = e.key || '', ae = document.activeElement;
    var onBtn = !!(ae && ae.tagName === 'BUTTON' && D.overlay.contains(ae));
    if (k === 'Escape' || k === 'Esc') { e.preventDefault(); e.stopPropagation(); CINEMA.close(); return; }
    if ((k === ' ' || k === 'Spacebar') && !onBtn) { e.preventDefault(); e.stopPropagation(); if (S.done) { replay(); } else if (S.paused) { CINEMA.resume(); } else { CINEMA.pause(); } return; }
    if (k === 'ArrowLeft' || k === 'Left') { e.preventDefault(); e.stopPropagation(); CINEMA.seek(S.t - 5); return; }
    if (k === 'ArrowRight' || k === 'Right') { e.preventDefault(); e.stopPropagation(); CINEMA.seek(S.t + 5); return; }
    if (k === 'Tab') {
      var list = [D.close];
      if (!D.replay.hidden) { list.push(D.replay); }
      var i = list.indexOf(ae);
      e.preventDefault();
      var nx = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i < 0 || i >= list.length - 1 ? 0 : i + 1);
      try { list[nx].focus(); } catch (x) { /* ignore */ }
    }
  }

  /* ------------------------------------------------------------- API --- */
  CINEMA.play = function (key, opts) {
    try {
      opts = opts || {};
      LIB = LIB || window.CINEMA_LIB;
      if (!LIB || !document.body) { return false; }
      mergeScenes();
      var film = buildFilm(key, opts.lang, opts.title);
      if (!film) { return false; }
      buildDOM();
      if (S) { stopLoop(); }
      loadFonts();
      S = { film: film, t: 0, rate: clamp(num(opts.rate, 1), 0.05, 200), paused: false, done: false, frame: 0, last: 0, dirty: true, ready: FONTS_READY, waitUntil: nowS() + 1.5, raf: 0 };
      var L = UI[film.lang];
      D.title.textContent = opts.title || key;
      D.hint.textContent = L.hint;
      D.close.setAttribute('aria-label', L.close); D.close.title = L.close;
      D.replay.textContent = L.replay; D.paused.textContent = L.paused;
      D.overlay.setAttribute('lang', film.lang);
      while (D.marks.firstChild) { D.marks.removeChild(D.marks.firstChild); }
      for (var i = 1; i < film.shots.length; i++) { var b = document.createElement('b'); b.style.left = (film.shots[i].at / film.dur * 100).toFixed(3) + '%'; D.marks.appendChild(b); }
      D.overlay.hidden = false;
      setLock(true);
      Q.n = 0; Q.ema = 0;
      sizeCanvas();
      D.g.setTransform(1, 0, 0, 1, 0, 0); D.g.fillStyle = '#000'; D.g.fillRect(0, 0, D.canvas.width, D.canvas.height);
      D.lastWho = null; D.lastLine = null; D.lastPct = null;
      updateDOM();
      document.removeEventListener('keydown', onKey, true);
      document.addEventListener('keydown', onKey, true);
      try { D.frame.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      S.raf = requestAnimationFrame(loop);
      return true;
    } catch (err) { report('play', err); return false; }
  };
  CINEMA.close = function () {
    try {
      stopLoop();
      S = null;
      if (D.overlay) { D.overlay.hidden = true; D.who.textContent = ''; D.line.textContent = ''; D.lastWho = null; D.lastLine = null; }
      document.removeEventListener('keydown', onKey, true);
      setLock(false);
    } catch (e) { report('close', e); }
  };
  CINEMA.pause = function () { if (S && !S.done && !S.paused) { S.paused = true; S.dirty = true; renderNow(); } };
  CINEMA.resume = function () { if (S && !S.done && S.paused) { S.paused = false; S.last = 0; S.dirty = true; updateDOM(); } };
  CINEMA.seek = function (sec) {
    if (!S) { return; }
    try {
      S.t = clamp(num(sec, 0), 0, S.film.dur);
      S.done = S.t >= S.film.dur;
      S.ready = true; S.last = 0;
      renderNow();
    } catch (e) { report('seek', e); }
  };
  CINEMA._state = function () {
    if (!S) { return null; }
    var sh = [];
    for (var i = 0; i < S.film.shots.length; i++) { sh.push({ name: S.film.shots[i].s, at: S.film.shots[i].at, d: S.film.shots[i].d }); }
    return { t: S.t, dur: S.film.dur, done: S.done, paused: S.paused, shots: sh };
  };
  CINEMA.poster = function (key, canvas, opts) {
    try {
      opts = opts || {};
      LIB = LIB || window.CINEMA_LIB;
      if (!LIB || !canvas || typeof canvas.getContext !== 'function') { return false; }
      mergeScenes(); loadFonts();
      var film = buildFilm(key, opts.lang, '');
      if (!film) { return false; }
      var idx = -1, i;
      if (typeof opts.shot === 'number' && isFinite(opts.shot)) { idx = clamp(Math.floor(opts.shot), 0, film.shots.length - 2); }
      else { for (i = 0; i < film.shots.length - 1; i++) { if (film.shots[i].s !== 'title') { idx = i; break; } } if (idx < 0) { idx = 0; } }
      var sh = film.shots[idx], at = (typeof opts.at === 'number' && isFinite(opts.at)) ? clamp(opts.at, 0, 1) : 0.55;
      var g = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height;
      if (!g || !cw || !ch) { return false; }
      var rs = Math.max(cw / W, ch / H);
      drawFrame(film, g, sh.at + sh.d * at, { poster: true, rs: rs, ox: (cw - W * rs) / 2, oy: (ch - H * rs) / 2, frame: 3, q: 1, bloom: 1, still: true });
      if (!FONTS_READY) {
        fontWaiters.push(function () { try { if (canvas.isConnected !== false) { CINEMA.poster(key, canvas, opts); } } catch (e) { /* ignore */ } });
      }
      return true;
    } catch (err) { report('poster', err); return false; }
  };

  /* =============================================================== SCENES === */
  var GILT = '#c9a352', IVORY = '#ece3cf';
  function cached(env, key, fn) { var c = env.cache; if (!c[key]) { c[key] = fn(); } return c[key]; }
  function bg(g, col) { g.fillStyle = col; g.fillRect(-170, -100, W + 340, H + 200); }
  /* a static part of a scene, cached as a bitmap in logical coordinates (covering
     the overdraw) and redrawn each frame with one drawImage. Posters draw directly. */
  function layer(g, env, key, draw, alpha) {
    if (alpha !== undefined && alpha <= 0.002) { return; }
    if (env.poster || !g.getTransform) { g.save(); if (alpha !== undefined) { g.globalAlpha *= alpha; } draw(g); g.restore(); return; }
    var tr = g.getTransform(), sc = Math.sqrt(tr.a * tr.a + tr.b * tr.b);
    var s = Math.min(2.5, Math.ceil(sc * 1.04 * 8) / 8), c = env.cache['L$' + key];
    if (!c || c._s < s * 0.9) {
      c = document.createElement('canvas');
      c.width = Math.ceil((W + 340) * s); c.height = Math.ceil((H + 200) * s);
      var lg = c.getContext('2d');
      lg.setTransform(s, 0, 0, s, 170 * s, 100 * s);
      LIB.setScale(s);
      try { draw(lg); } catch (e) { report('layer:' + key, e, env.key, env.shot); }
      LIB.setScale(sc);
      c._s = s;
      env.cache['L$' + key] = c;
    }
    if (alpha !== undefined && alpha < 1) { var ga = g.globalAlpha; g.globalAlpha = ga * alpha; g.drawImage(c, -170, -100, W + 340, H + 200); g.globalAlpha = ga; }
    else { g.drawImage(c, -170, -100, W + 340, H + 200); }
  }
  function vgrad(g, y0, y1, stops, x0, x1) {
    var gr = g.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) { gr.addColorStop(i / (stops.length - 1), stops[i]); }
    g.fillStyle = gr; g.fillRect(num(x0, -170), y0, num(x1, W + 170) - num(x0, -170), y1 - y0);
  }
  function rect2(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  function leaderOf(env) {
    var sp = env.speaker ? LIB.leaderFor(env.speaker) : null;
    return sp && sp !== 'hitler' && sp !== 'mussolini' ? sp : null;
  }
  function castFromSpeakers(env) {
    var out = [], list = env.speakers || [];
    for (var i = 0; i < list.length; i++) { var k = LIB.leaderFor(list[i]); if (k && k !== 'hitler' && k !== 'mussolini' && out.indexOf(k) < 0) { out.push(k); } }
    return out;
  }
  function drawPerson(g, x, y, h, spec, o) {
    if (spec && typeof spec === 'string' && LIB.leaders[spec]) { LIB.leader(g, x, y, h, spec, o); return; }
    var q = {}, k;
    if (spec && typeof spec === 'object') { for (k in spec) { if (spec.hasOwnProperty(k)) { q[k] = spec[k]; } } }
    for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
    LIB.figure(g, x, y, h, q);
  }
  function personFor(word, seed) {
    word = String(word || '').toLowerCase();
    if (LIB.leaders[word]) { return word; }
    var nat = /^(uk|us|de|su|jp|fr|pl|tr|it|in|au|cn|gr|yu|fi)$/.test(word) ? word : null;
    if (nat) { return { nation: nat, dress: 'officer' }; }
    if (word === 'woman' || word === 'typist' || word === 'clerk') { return { nation: 'civ', dress: 'woman', hat: 'none' }; }
    if (word === 'officer') { return { nation: 'uk', dress: 'officer' }; }
    if (word === 'soldier') { return { nation: 'uk', dress: 'field', gun: 'none' }; }
    return { nation: 'civ', dress: 'coat', hat: 'fedora', props: rnd(seed, 3) < 0.5 ? ['cigar'] : [] };
  }

  /* ------------------------------------------------------------- title --- */
  function pilasters(g, a) {
    for (var s = 0; s < 2; s++) {
      var x0 = s ? W - 176 : 66;
      for (var i = 0; i < 6; i++) {
        var x = x0 + i * 19, gr = g.createLinearGradient(x, 0, x + 17, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.45, 'rgba(201,163,82,' + (0.07 * a) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
        g.fillStyle = gr; g.fillRect(x, 60, 17, H - 120);
      }
      g.fillStyle = 'rgba(201,163,82,' + (0.25 * a) + ')';
      g.fillRect(x0 - 4, 56, 122, 2); g.fillRect(x0 - 4, H - 58, 122, 2);
    }
  }
  function proscenium(g, a) {
    g.save();
    g.strokeStyle = GILT; g.lineWidth = 1.2;
    for (var k = 0; k < 4; k++) {
      var w = 760 - k * 64, h = 380 - k * 40, x = W / 2 - w / 2, y = H * 0.5 - h / 2 - 6, st = 22 - k * 3;
      g.globalAlpha = a * (0.28 - k * 0.05);
      g.beginPath();
      g.moveTo(x, y + h); g.lineTo(x, y + st * 3); g.lineTo(x + st, y + st * 3); g.lineTo(x + st, y + st * 2); g.lineTo(x + st * 2, y + st * 2); g.lineTo(x + st * 2, y + st);
      g.lineTo(x + st * 3, y + st); g.lineTo(x + st * 3, y); g.lineTo(x + w - st * 3, y); g.lineTo(x + w - st * 3, y + st); g.lineTo(x + w - st * 2, y + st);
      g.lineTo(x + w - st * 2, y + st * 2); g.lineTo(x + w - st, y + st * 2); g.lineTo(x + w - st, y + st * 3); g.lineTo(x + w, y + st * 3); g.lineTo(x + w, y + h);
      g.stroke();
    }
    g.restore();
  }
  function ruleDiamond(g, cx, y, w, a, col) {
    g.save();
    g.globalAlpha *= a; g.fillStyle = col || GILT;
    g.fillRect(cx - w / 2, y - 0.6, w / 2 - 12, 1.2); g.fillRect(cx + 12, y - 0.6, w / 2 - 12, 1.2);
    g.beginPath(); g.moveTo(cx, y - 6); g.lineTo(cx + 6, y); g.lineTo(cx, y + 6); g.lineTo(cx - 6, y); g.closePath(); g.fill();
    g.fillRect(cx - w / 2 - 3, y - 2.5, 5, 5); g.fillRect(cx + w / 2 - 2, y - 2.5, 5, 5);
    g.restore();
  }
  CORE.title = function (g, t, p, env) {
    var time = env.time, end = !!p.end, U = UI[env.lang] || UI.en;
    var rv = smooth01(0, 0.9, time);
    var txt = end ? U.end : String(p.t || env.title || '');
    var size = cached(env, 'tsize', function () {
      var sz = end ? 120 : 104, ctx = document.createElement('canvas').getContext('2d');
      while (sz > 36 && LIB.measure(ctx, txt, LIB.font('display', sz), sz * 0.07) > 960) { sz -= 4; }
      return sz;
    });
    var ty = end ? H * 0.56 : H * 0.51;
    layer(g, env, 'bg', function (g) {
      var gr = g.createRadialGradient(W / 2, H * 0.44, 30, W / 2, H * 0.5, 780);
      gr.addColorStop(0, '#2c2317'); gr.addColorStop(0.42, '#17130e'); gr.addColorStop(1, '#060504');
      g.fillStyle = gr; g.fillRect(-170, -100, W + 340, H + 200);
      LIB.glow(g, W / 2, ty - size * 0.35, size * 3.2, '#c9a352', 0.05);
    });
    layer(g, env, 'orn', function (g) {
      pilasters(g, 1);
      LIB.sunburst(g, W / 2, H * 0.48, 640, { n: 60, col: GILT, a: 0.055, rot: 0, r0: 80, w: 0.2, alt: 0.72 });
      LIB.sunburst(g, W / 2, H * 0.48, 430, { n: 120, col: GILT, a: 0.03, rot: 0.013, r0: 110, w: 0.1 });
      proscenium(g, 1);
      LIB.decoFrame(g, 40, 24, W - 80, H - 48, { col: GILT, step: 16, lw: 1.5, a: 0.85 });
      for (var c = 0; c < 4; c++) {
        var cx = c % 2 ? W - 66 : 66, cy = c < 2 ? 50 : H - 50, ang = [PI * 0.25, PI * 0.75, -PI * 0.25, -PI * 0.75][c];
        LIB.sunburst(g, cx, cy, 34, { n: 9, col: GILT, a: 0.5, from: ang - 0.9 + PI, to: ang + 0.9 + PI, r0: 6, w: 0.3 });
      }
      LIB.fan(g, W / 2, H - 30, 56, { n: 15, col: GILT, a: 0.6, open: 1 });
    }, rv);
    LIB.dust(g, W / 2 - 300, 0, 600, H, { t: time, n: Math.round(26 * env.quality), col: '#ffe2a8', a: 0.18 });
    var kick = end ? '' : String(p.small || U.mbm);
    if (kick) {
      var ka = smooth01(0.1, 0.8, time);
      LIB.text(g, upper(kick, env.lang), W / 2, 104, { font: LIB.font('capsS', 17), col: GILT, align: 'center', track: 7, a: ka });
      ruleDiamond(g, W / 2, 124, 300, ka * 0.8);
    }
    var ta = smooth01(0.15, 1.0, time);
    if (ta > 0) {
      g.save();
      g.globalAlpha *= ta;
      LIB.gilt(g, txt, W / 2, ty + (1 - ta) * 16, size, { t: time * 1.6 + 1.2, track: size * 0.07 });
      g.restore();
    }
    if (!end && p.subT) { LIB.text(g, String(p.subT), W / 2, ty + 64, { font: LIB.font('serifI', 38), col: IVORY, align: 'center', a: smooth01(0.7, 1.5, time), track: 0.4 }); }
    var ra = end ? smooth01(0.3, 1.1, time) : smooth01(1.0, 1.8, time);
    ruleDiamond(g, W / 2, H - 122, 520, ra * 0.85);
    LIB.text(g, reelLine(env.lang, env.reel), W / 2, H - 92, { font: LIB.font('capsS', 15), col: LIB.mix(GILT, IVORY, 0.25), align: 'center', track: 5, a: ra });
  };
  function mix2(a, b, t) { return LIB.mix(a, b, t); }
  CORE.title.mood = function () { return 'deco'; };
  CORE.title.cam = 'push';

  /* -------------------------------------------------------------- noir --- */
  function blindsLight(g, wx0, wy0, wx1, wy1, a, col, t) {
    /* striped light thrown from the window onto the room (lower-left) */
    g.save(); g.globalCompositeOperation = 'lighter';
    var n = 11, sh = -330, dy = 150;
    for (var i = 0; i < n; i++) {
      var y0 = wy0 + (wy1 - wy0) * (i + 0.18) / n, y1 = wy0 + (wy1 - wy0) * (i + 0.72) / n;
      var gr = g.createLinearGradient(wx0, 0, wx0 + sh, 0);
      gr.addColorStop(0, LIB.rgba(col, a)); gr.addColorStop(1, LIB.rgba(col, a * 0.25));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(wx0, y0); g.lineTo(wx1, y0); g.lineTo(wx1 + sh * 0.35, y0 + dy); g.lineTo(wx0 + sh, y0 + dy + 40); g.lineTo(wx0 + sh, y1 + dy + 40); g.lineTo(wx1 + sh * 0.35, y1 + dy); g.lineTo(wx1, y1); g.lineTo(wx0, y1); g.closePath(); g.fill();
    }
    g.restore();
  }
  function miniMap(g, x, y, w, h, L, pal) {
    var G = window.WW2GEO, R = G && G.regions && G.regions.europe;
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = '#1a2c33'; g.fillRect(x, y, w, h);
    if (R && R.land) {
      g.fillStyle = '#5a4c33'; g.beginPath();
      for (var i = 0; i < R.land.length; i++) { var r = R.land[i]; if (!r || r.length < 6) { continue; } g.moveTo(x + r[0] / 10000 * w, y + r[1] / 10000 * h); for (var j = 2; j < r.length; j += 2) { g.lineTo(x + r[j] / 10000 * w, y + r[j + 1] / 10000 * h); } g.closePath(); }
      g.fill();
    } else {
      g.fillStyle = '#5a4c33';
      g.beginPath(); g.ellipse(x + w * 0.55, y + h * 0.4, w * 0.4, h * 0.3, 0.2, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(x + w * 0.2, y + h * 0.25, w * 0.08, h * 0.14, 0, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(201,163,82,0.25)'; g.lineWidth = 0.6;
    for (var k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x + w * k / 6, y); g.lineTo(x + w * k / 6, y + h); g.stroke(); g.beginPath(); g.moveTo(x, y + h * k / 6); g.lineTo(x + w, y + h * k / 6); g.stroke(); }
    var pins = [[0.52, 0.38], [0.66, 0.33], [0.43, 0.5], [0.75, 0.46], [0.58, 0.62]];
    for (var q = 0; q < pins.length; q++) { g.fillStyle = q % 2 ? '#a8321f' : '#1c1c1c'; g.beginPath(); g.arc(x + pins[q][0] * w, y + pins[q][1] * h, 3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(168,50,31,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + pins[0][0] * w, y + pins[0][1] * h); g.lineTo(x + pins[1][0] * w, y + pins[1][1] * h); g.lineTo(x + pins[3][0] * w, y + pins[3][1] * h); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y, w, h);
    g.restore();
    LIB.shape(g, function (pp) { pp.rect(x - 8, y - 8, w + 16, h + 16); pp.rect(x, y + h, w, -h); }, { col: '#3a2a1a', light: L, depth: 4 });
  }
  function paper(g, x, y, w, h, rot, L, stamp, lines) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
    var pc = LIB.mix('#d6ccb4', L.key, 0.25);
    g.fillStyle = pc; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = 'rgba(40,34,26,0.55)';
    var n = lines || 9;
    for (var i = 0; i < n; i++) { var lw = w * (0.62 + LIB.hash(i * 7 + Math.round(x)) * 0.26); g.fillRect(-w / 2 + w * 0.1, -h / 2 + h * 0.16 + i * h * 0.075, lw * 0.8, Math.max(1, h * 0.012)); }
    if (stamp) {
      g.save(); g.translate(w * 0.12, -h * 0.28); g.rotate(-0.22);
      g.strokeStyle = 'rgba(150,30,24,0.8)'; g.lineWidth = 2; g.strokeRect(-w * 0.3, -h * 0.07, w * 0.6, h * 0.14);
      LIB.text(g, stamp, 0, h * 0.035, { font: LIB.font('capsB', Math.max(8, h * 0.085)), col: 'rgba(150,30,24,0.85)', align: 'center', track: 2 });
      g.restore();
    }
    g.fillStyle = LIB.rgba(L.dark, 0.25); g.fillRect(-w / 2, -h / 2, w, h);
    g.restore();
  }
  function bankerLamp(g, x, y, s, L, on, t) {
    LIB.shape(g, function (pp) { pp.rect(x - s * 0.5, y - s * 0.1, s, s * 0.1); pp.rect(x - s * 0.04, y - s * 0.75, s * 0.08, s * 0.66); }, { col: '#8a6a32', light: L, depth: 3 });
    LIB.shape(g, function (pp) { pp.moveTo(x - s * 0.62, y - s * 0.62); pp.quadraticCurveTo(x, y - s * 1.02, x + s * 0.62, y - s * 0.62); pp.lineTo(x + s * 0.55, y - s * 0.56); pp.lineTo(x - s * 0.55, y - s * 0.56); pp.closePath(); }, { col: '#1d5a3c', light: L, depth: s * 0.1 });
    if (on) {
      g.save(); g.globalCompositeOperation = 'lighter';
      var gr = g.createRadialGradient(x, y - s * 0.1, 4, x, y, s * 3.2);
      gr.addColorStop(0, 'rgba(255,214,140,0.34)'); gr.addColorStop(0.5, 'rgba(255,200,120,0.1)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - s * 0.55, y - s * 0.56); g.lineTo(x + s * 0.55, y - s * 0.56); g.lineTo(x + s * 3.4, y + s * 1.4); g.lineTo(x - s * 3.4, y + s * 1.4); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,236,190,0.9)'; g.fillRect(x - s * 0.52, y - s * 0.58, s * 1.04, s * 0.04);
      g.restore();
      LIB.glow(g, x, y - s * 0.55, s * 1.1, '#ffd89a', 0.35);
    }
  }
  CORE.noir = function (g, t, p, env) {
    var pal = env.pal, time = env.time, tq = env.tq;
    var keys = ['desk', 'lamp', 'blinds', 'papers', 'figure', 'phone', 'typewriter', 'wallmap', 'smoke'], any = false, i;
    for (i = 0; i < keys.length; i++) { if (p[keys[i]]) { any = true; } }
    var desk = !any || !!(p.desk || p.lamp || p.papers || p.phone || p.typewriter);
    var lamp = p.lamp !== undefined ? !!p.lamp : desk;
    var blinds = p.blinds !== false;
    var cast = castFromSpeakers(env);
    var fig = p.figure ? p.figure : (p.figure === false ? null : (cast.length ? cast[0] : (!any ? 'agent' : null)));
    if (fig === true) { fig = cast.length ? cast[0] : 'agent'; }
    var wallmap = p.wallmap !== undefined ? !!p.wallmap : !any;
    var Lf = cached(env, 'Lf', function () { return LIB.light(pal, { x: lamp ? -0.95 : 0.9, y: lamp ? 0.05 : -0.3, k: lamp ? 0.5 : 0.22, key: lamp ? '#ffd89a' : pal.rim, back: '#9fb4c4', bk: 0.85 }); });
    var Lw = cached(env, 'Lw', function () { return LIB.light(pal, { x: 0.9, y: -0.4, k: 0.25, key: '#9fb4c4', back: '#ffd89a', bk: 0.35 }); });
    var wx0 = 780, wx1 = 1060, wy0 = 62, wy1 = 318;
    layer(g, env, 'back', function (g) {
      bg(g, pal.dark);
      vgrad(g, -100, 420, [LIB.mix(pal.sky[1], '#000000', 0.2), pal.sky[2], LIB.mix(pal.sky[2], '#3a3026', 0.25)]);
      vgrad(g, 418, H + 100, [LIB.mix(pal.ground[0], '#2a2018', 0.4), pal.ground[1]]);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-170, 414, W + 340, 5);
      for (var k = 0; k < 18; k++) { g.fillStyle = k % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.015)'; g.fillRect(-170 + k * 90, 300, 90, 116); }
      g.fillStyle = 'rgba(201,163,82,0.12)'; g.fillRect(-170, 298, W + 340, 2);
      g.save(); g.beginPath(); g.rect(wx0, wy0, wx1 - wx0, wy1 - wy0); g.clip();
      vgrad(g, wy0, wy1, ['#0a1220', '#1b2a44', '#2a3a55'], wx0, wx1);
      for (var b2 = 0; b2 < 9; b2++) { LIB.building(g, wx0 + 20 + b2 * 34, wy1, 30, 60 + LIB.hash(b2 * 5) * 120, { style: b2 % 3 ? 'block' : 'deco', light: Lw, win: 0.25, seed: b2, col: '#141c2a' }); }
      LIB.searchlight(g, wx0 + 90, wy1, 22, 400, { a: 0.14, w: 30 });
      g.restore();
      LIB.shape(g, function (pp) { pp.rect(wx0 - 14, wy0 - 14, wx1 - wx0 + 28, wy1 - wy0 + 28); pp.rect(wx0, wy1, wx1 - wx0, wy0 - wy1); pp.rect((wx0 + wx1) / 2 - 4, wy0, 8, wy1 - wy0); }, { col: '#2a2420', light: Lw, depth: 5 });
      if (blinds) {
        g.fillStyle = LIB.rgba('#1a1612', 0.94);
        for (var q = 0; q < 11; q++) { g.fillRect(wx0, wy0 + (wy1 - wy0) * q / 11, wx1 - wx0, (wy1 - wy0) / 11 * 0.55); }
        g.fillStyle = 'rgba(159,180,196,0.18)';
        for (var q2 = 0; q2 < 11; q2++) { g.fillRect(wx0, wy0 + (wy1 - wy0) * q2 / 11 + (wy1 - wy0) / 11 * 0.55, wx1 - wx0, 1.2); }
      }
      if (wallmap) { miniMap(g, 120, 70, 360, 190, Lf, pal); }
    });
    var fl = fig ? (typeof fig === 'string' ? personFor(fig, env.seed) : fig) : null;
    var typist = fl && typeof fig === 'string' && (fig === 'typist' || fig === 'woman' || fig === 'clerk') && p.typewriter;
    if (fl && !typist) {
      LIB.shadow(g, 900, 470, 150, 0.5);
      drawPerson(g, 900, 470, 330, fl, { pose: env.speaking ? 'speak' : 'stand', talk: env.speaking, t: tq, face: -1, light: Lf, seed: env.seed });
    }
    var dx0 = 60, dx1 = 690, dy = 392;
    if (desk && typist) { drawPerson(g, 420, 520, 300, fl, { pose: 'write', talk: env.speaking, t: tq, face: 1, light: Lf, seed: env.seed }); }
    layer(g, env, 'front', function (g) {
      if (blinds) { blindsLight(g, wx0, wy0, wx1, wy1, 0.075, '#b8c8d8', 0); }
      if (desk) {
        LIB.shape(g, function (pp) { pp.moveTo(dx0 - 30, dy + 26); pp.lineTo(dx0, dy); pp.lineTo(dx1, dy); pp.lineTo(dx1 + 30, dy + 26); pp.closePath(); }, { col: '#4a3222', light: Lf, depth: 6 });
        LIB.shape(g, function (pp) { pp.rect(dx0 - 30, dy + 26, dx1 - dx0 + 60, 200); }, { col: '#2e2017', light: Lf, depth: 14 });
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(dx0 + 20, dy + 60, 250, 3); g.fillRect(dx0 + 360, dy + 60, 250, 3);
        if (lamp) { bankerLamp(g, 170, dy + 12, 70, Lf, true, 0); }
        var stamp = typeof p.papers === 'string' ? p.papers : (env.lang === 'tr' ? 'GİZLİ' : 'SECRET');
        if (p.papers || !any) { paper(g, 330, dy + 14, 110, 36, -0.06, Lf, stamp, 5); paper(g, 420, dy + 16, 96, 32, 0.08, Lf, null, 5); }
        if (p.phone) {
          LIB.shape(g, function (pp) { pp.moveTo(520, dy + 18); pp.lineTo(600, dy + 18); pp.lineTo(590, dy - 8); pp.lineTo(530, dy - 8); pp.closePath(); pp.moveTo(515, dy - 16); pp.quadraticCurveTo(560, dy - 34, 605, dy - 16); pp.lineTo(600, dy - 8); pp.quadraticCurveTo(560, dy - 22, 520, dy - 8); pp.closePath(); }, { col: '#1c1c1e', light: Lf, depth: 4 });
        }
        if (p.typewriter) {
          var tx = typist ? 470 : 610;
          LIB.shape(g, function (pp) { pp.moveTo(tx - 70, dy + 16); pp.lineTo(tx + 70, dy + 16); pp.lineTo(tx + 58, dy - 22); pp.lineTo(tx - 58, dy - 22); pp.closePath(); pp.rect(tx - 64, dy - 36, 128, 14); }, { col: '#232326', light: Lf, depth: 5 });
          paper(g, tx, dy - 52, 70, 34, 0, Lf, null, 3);
        }
        if (p.smoke || !any) { g.fillStyle = '#3a3a3a'; g.beginPath(); g.ellipse(270, dy + 14, 20, 6, 0, 0, TAU); g.fill(); }
      }
      var fg = g.createLinearGradient(-170, 0, 120, 0); fg.addColorStop(0, 'rgba(0,0,0,0.6)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fg; g.fillRect(-170, -100, 290, H + 200);
    });
    if (desk && (p.smoke || !any)) {
      LIB.glow(g, 282, dy + 10, 5, '#ff8a3d', 0.6);
      LIB.smoke(g, 282, dy + 8, 16, 260, { t: time, col: '#9aa4ae', a: 0.16, wind: 0.5, n: 10, seed: 5, spread: 3.5, lit: '#ffd89a' });
    }
    if (lamp) { LIB.dust(g, 120, 300, 420, 200, { t: time, n: Math.round(22 * env.quality), col: '#ffd89a', a: 0.4 }); }
  };
  CORE.noir.mood = function () { return 'noir'; };

  /* ------------------------------------------------------------- radio --- */
  function studioMic(g, x, y, s, L, talking, time) {
    LIB.shape(g, function (pp) { pp.rect(x - s * 0.05, y, s * 0.1, s * 1.9); pp.rect(x - s * 0.5, y + s * 1.9, s, s * 0.12); }, { col: '#5a5a5e', light: L, depth: 3 });
    LIB.shape(g, function (pp) { pp.moveTo(x - s * 0.38, y - s * 0.05); pp.quadraticCurveTo(x - s * 0.42, y - s * 0.95, x, y - s * 1.0); pp.quadraticCurveTo(x + s * 0.42, y - s * 0.95, x + s * 0.38, y - s * 0.05); pp.quadraticCurveTo(x, y + s * 0.12, x - s * 0.38, y - s * 0.05); pp.closePath(); }, { col: '#8a8a8e', light: L, depth: s * 0.14 });
    g.save(); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = Math.max(1, s * 0.025);
    for (var i = 0; i < 7; i++) { var xx = x - s * 0.28 + i * s * 0.093; g.beginPath(); g.moveTo(xx, y - s * 0.86); g.lineTo(xx, y - s * 0.12); g.stroke(); }
    g.restore();
    if (talking) {
      g.save(); g.strokeStyle = LIB.rgba(L.key, 0.22); g.lineWidth = 1.4;
      for (var k = 0; k < 3; k++) { var ph = ((time * 1.4 + k / 3) % 1), r = s * (0.8 + ph * 2.4); g.globalAlpha = 1 - ph; g.beginPath(); g.arc(x, y - s * 0.5, r, -PI * 0.3, PI * 0.3); g.stroke(); g.beginPath(); g.arc(x, y - s * 0.5, r, PI * 0.7, PI * 1.3); g.stroke(); }
      g.restore();
    }
  }
  function radioSet(g, x, y, s, L, glowOn, time, talking) {
    LIB.shape(g, function (pp) { pp.moveTo(x - s * 0.5, y); pp.lineTo(x - s * 0.5, y - s * 0.8); pp.quadraticCurveTo(x - s * 0.5, y - s * 1.25, x, y - s * 1.28); pp.quadraticCurveTo(x + s * 0.5, y - s * 1.25, x + s * 0.5, y - s * 0.8); pp.lineTo(x + s * 0.5, y); pp.closePath(); }, { col: '#5a3a22', light: L, depth: s * 0.1 });
    g.save();
    g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.55); g.lineTo(x - s * 0.36, y - s * 0.85); g.quadraticCurveTo(x, y - s * 1.15, x + s * 0.36, y - s * 0.85); g.lineTo(x + s * 0.36, y - s * 0.55); g.closePath(); g.clip();
    g.fillStyle = '#3a2a1c'; g.fillRect(x - s * 0.4, y - s * 1.2, s * 0.8, s * 0.7);
    LIB.sunburst(g, x, y - s * 0.55, s * 0.6, { n: 13, col: '#c9a352', a: 0.5, from: PI, to: TAU, r0: s * 0.05, w: 0.18 });
    g.restore();
    var dg = g.createLinearGradient(0, y - s * 0.45, 0, y - s * 0.28);
    dg.addColorStop(0, '#ffcf7a'); dg.addColorStop(1, '#d98a3a');
    g.fillStyle = glowOn ? dg : '#3a2a1a'; g.fillRect(x - s * 0.3, y - s * 0.45, s * 0.6, s * 0.16);
    g.fillStyle = 'rgba(60,30,10,0.8)'; for (var i = 0; i < 9; i++) { g.fillRect(x - s * 0.27 + i * s * 0.066, y - s * 0.42, 1, s * 0.05); }
    g.fillStyle = '#8a1a10'; g.fillRect(x - s * 0.1 + Math.sin(time * 0.2) * s * 0.03, y - s * 0.45, 1.6, s * 0.16);
    if (glowOn) { LIB.glow(g, x, y - s * 0.37, s * 0.9, '#ffb060', 0.3 + (talking ? 0.08 * Math.sin(time * 9) : 0)); }
    for (var k = 0; k < 2; k++) { g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(x + (k ? 0.22 : -0.22) * s, y - s * 0.16, s * 0.06, 0, TAU); g.fill(); }
  }
  var STATIONS = ['LONDON', 'PARIS', 'BERLIN', 'ROMA', 'WARSZAWA', 'MOSKVA', 'ANKARA', 'KAHIRE', 'TOKYO', 'NEW YORK', 'OSLO', 'HILVERSUM'];
  function dialTarget(env) {
    var lead = leaderOf(env) || (castFromSpeakers(env)[0] || '');
    var target = { churchill: 0, chamberlain: 0, degaulle: 0, attlee: 0, montgomery: 0, roosevelt: 9, truman: 9, eisenhower: 9, stalin: 5, molotov: 5, zhukov: 5, inonu: 6, hirohito: 8, tojo: 8 }[lead];
    if (target === undefined) { target = Math.floor(rnd(env.seed, 5) * STATIONS.length); }
    return target;
  }
  function dialFace(g, cx, cy, R, target) {
    var face = g.createRadialGradient(cx, cy, 10, cx, cy, R);
    face.addColorStop(0, '#ffe0a0'); face.addColorStop(0.7, '#e8a85a'); face.addColorStop(1, '#8a4a1e');
    g.fillStyle = '#1c120a'; g.beginPath(); g.arc(cx, cy, R * 1.12, PI, TAU); g.lineTo(cx + R * 1.12, cy + R * 0.12); g.lineTo(cx - R * 1.12, cy + R * 0.12); g.closePath(); g.fill();
    g.fillStyle = face; g.beginPath(); g.arc(cx, cy, R, PI, TAU); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(80,40,10,0.7)'; g.lineWidth = 1.2;
    for (var i = 0; i <= 60; i++) { var a = PI + PI * i / 60, r0 = R * (i % 5 ? 0.9 : 0.84); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97); g.stroke(); }
    /* radial labels: each one is measured; its innermost end must leave room
       (arc spacing ≥ 1.25 × text height) for its neighbours, else it shrinks */
    var step = PI / STATIONS.length, rr = R * 0.8;
    for (var n = 0; n < STATIONS.length; n++) {
      var an = PI + step * (n + 0.5), left = an < PI * 1.5, fpx = R * 0.056, f = LIB.font(n === target ? 'capsB' : 'caps', fpx);
      var tw = LIB.measure(g, STATIONS[n], f, 1.5);
      while (fpx > 6 && ((rr - tw) * step < fpx * 1.25 || tw > rr * 0.62)) { fpx *= 0.9; f = LIB.font(n === target ? 'capsB' : 'caps', fpx); tw = LIB.measure(g, STATIONS[n], f, 1.5); }
      g.save(); g.translate(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); g.rotate(left ? an + PI : an);
      LIB.text(g, STATIONS[n], 0, fpx * 0.36, { font: f, col: n === target ? '#3a1204' : 'rgba(70,34,10,0.8)', align: left ? 'left' : 'right', track: 1.5 });
      g.restore();
    }
    LIB.glow(g, cx, cy - R * 0.4, R * 1.6, '#ffb060', 0.28);
    var ex = cx + R * 1.45, ey = cy - R * 0.55, er = R * 0.2;
    g.fillStyle = '#0a140c'; g.beginPath(); g.arc(ex, ey, er * 1.2, 0, TAU); g.fill();
  }
  function dialLive(g, env, cx, cy, R, target, talking) {
    var time = env.time, sweep = smooth01(0.1, 0.55, env.t), aT = PI + PI * (target + 0.5) / STATIONS.length;
    var an2 = lerp(PI * 1.05, aT, sweep) + (talking ? Math.sin(time * 30) * 0.003 : 0);
    g.strokeStyle = '#6a0e08'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(an2) * R * 0.98, cy + Math.sin(an2) * R * 0.98); g.stroke();
    g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(cx, cy, R * 0.07, 0, TAU); g.fill();
    var ex = cx + R * 1.45, ey = cy - R * 0.55, er = R * 0.2, open = talking ? 0.35 + 0.3 * Math.abs(Math.sin(env.tq * 11)) : 0.7;
    g.fillStyle = '#5fe08a'; g.beginPath(); g.moveTo(ex, ey); g.arc(ex, ey, er, -PI / 2 + open, -PI / 2 + TAU - open); g.closePath(); g.fill();
    LIB.glow(g, ex, ey, er * 3, '#5fe08a', 0.25);
  }
  function waves(g, x, y, r0, span, time, col, a, a0, a1) {
    g.save(); g.strokeStyle = LIB.rgba(col, a); g.lineWidth = 1.6;
    for (var k = 0; k < 3; k++) { var ph = (time * 1.2 + k / 3) % 1; g.globalAlpha = 1 - ph; g.beginPath(); g.arc(x, y, r0 + ph * span, a0, a1); g.stroke(); }
    g.restore();
  }
  CORE.radio = function (g, t, p, env) {
    var pal = env.pal, time = env.time, tq = env.tq;
    var modes = [];
    if (p.mic) { modes.push('mic'); } if (p.dial) { modes.push('dial'); } if (p.family) { modes.push('family'); } if (p.square) { modes.push('square'); }
    if (!modes.length) { modes.push(castFromSpeakers(env).length ? 'mic' : 'family'); }
    var nm = Math.min(3, modes.length), mode = modes[Math.min(nm - 1, Math.floor(t * nm))];
    var talking = env.speaking;
    var lead = leaderOf(env) || castFromSpeakers(env)[0] || null;
    if (mode === 'dial') {
      var target = dialTarget(env), dcx = W * 0.46, dcy = H * 0.72, R = 330;
      layer(g, env, 'dial', function (g) {
        var Ld = LIB.light(pal, { x: 0, y: -1, key: '#ffb060', k: 0.5 });
        bg(g, '#0c0806');
        vgrad(g, -100, H + 100, ['#1a110a', '#2a1a0e', '#0c0806']);
        g.fillStyle = 'rgba(90,50,24,0.25)';
        for (var i = 0; i < 40; i++) { g.fillRect(-170, -60 + i * 18, W + 340, 1); }
        dialFace(g, dcx, dcy, R, target);
        for (var k = 0; k < 2; k++) { LIB.shape(g, function (pp) { pp.arc(k ? 1080 : 160, 470, 70, 0, TAU); }, { col: '#2a1a10', light: Ld, depth: 12 }); }
      });
      dialLive(g, env, dcx, dcy, R, target, talking);
      LIB.dust(g, 200, 50, 700, 300, { t: time, n: Math.round(30 * env.quality), col: '#ffcf8a', a: 0.35 });
      return;
    }
    if (mode === 'square') {
      layer(g, env, 'square', function (g) {
        var Lq = LIB.light(pal, { x: -0.8, y: -0.5, k: 0.45 });
        LIB.sky(g, pal, { hy: 330 });
        LIB.clouds(g, { y: 110, h: 90, t: 0, light: LIB.light(pal, { x: -0.6, y: -0.6 }), col: LIB.mix(pal.sky[1], '#000000', 0.2), lit: pal.key, a: 0.6 });
        for (var b = 0; b < 9; b++) { LIB.building(g, -60 + b * 170, 360, 150, 170 + LIB.hash(b * 3) * 120, { style: b % 3 ? 'deco' : 'block', light: LIB.hazed(Lq, 0.5), win: 0.1, seed: b, col: '#2a2e38' }); }
        LIB.haze(g, 250, 380, pal.haze, 0.5);
        LIB.ground(g, 360, pal, { col: [LIB.mix(pal.ground[0], '#555555', 0.1), pal.ground[1]] });
        LIB.crowd(g, -40, 1320, 520, 150, { rows: 4, pose: 'stand', light: Lq, seed: env.seed, t: 0, face: 0, depth: 0.6 });
        LIB.shape(g, function (pp) { pp.rect(1010, 120, 14, 420); pp.moveTo(1017, 150); pp.lineTo(930, 120); pp.lineTo(930, 190); pp.closePath(); pp.moveTo(1017, 150); pp.lineTo(1100, 118); pp.lineTo(1100, 186); pp.closePath(); }, { col: '#3a3a3c', light: Lq, depth: 6 });
      });
      if (talking) { waves(g, 930, 155, 30, 180, time, pal.key, 0.3, PI * 0.75, PI * 1.25); }
      return;
    }
    if (mode === 'mic') {
      var Ls = cached(env, 'Ls', function () { return LIB.light(pal, { x: -0.5, y: -0.85, k: 0.55, key: '#ffe0b0', back: '#8fb8d8', bk: 0.7 }); });
      layer(g, env, 'studio', function (g) {
        bg(g, '#0a0b0e');
        vgrad(g, -100, 420, ['#101218', '#1c202a', '#262a32']);
        for (var q = 0; q < 16; q++) { var px = -170 + q * 100, gp = g.createLinearGradient(px, 0, px + 100, 0); gp.addColorStop(0, 'rgba(0,0,0,0.3)'); gp.addColorStop(0.5, 'rgba(255,240,220,0.035)'); gp.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = gp; g.fillRect(px, -100, 100, 520); }
        vgrad(g, 418, H + 100, ['#1c1a18', '#0a0908']);
        LIB.plate(g, 960, 60, 190, 50, { col: '#2a0a08', gilt: '#8a2a1a' });
        LIB.godrays(g, 520, -40, { ang: 96, spread: 26, n: 5, len: 560, col: '#ffe2b0', a: 0.08, t: 0 });
      });
      var on = 0.75 + 0.25 * Math.sin(time * 2);
      LIB.text(g, env.lang === 'tr' ? 'YAYINDA' : 'ON AIR', 1055, 94, { font: LIB.font('capsB', 22), col: LIB.mix('#5a1a12', '#ff5a3a', on), align: 'center', track: 5 });
      LIB.glow(g, 1055, 85, 120, '#ff4a2a', 0.18 * on);
      var who = lead || 'agent';
      if (who === 'roosevelt') { drawPerson(g, 560, 520, 330, who, { pose: 'sit', talk: talking, t: tq, face: 1, light: Ls }); }
      else {
        LIB.shadow(g, 520, 500, 160, 0.4);
        drawPerson(g, 520, 500, 350, LIB.leaders[who] ? who : personFor(who, env.seed), { pose: 'mic', talk: talking, t: tq, face: 1, light: Ls, seed: env.seed });
      }
      layer(g, env, 'desk', function (g) {
        LIB.shape(g, function (pp) { pp.moveTo(380, 412); pp.lineTo(980, 412); pp.lineTo(1010, 440); pp.lineTo(350, 440); pp.closePath(); pp.rect(350, 440, 660, 140); }, { col: '#3a2a1e', light: Ls, depth: 8 });
        paper(g, 600, 425, 90, 22, 0.05, Ls, null, 3);
        studioMic(g, 700, 330, 64, Ls, false, 0);
      });
      if (talking) { waves(g, 700, 298, 51, 154, time, Ls.key, 0.22, -PI * 0.3, PI * 0.3); waves(g, 700, 298, 51, 154, time, Ls.key, 0.22, PI * 0.7, PI * 1.3); }
      return;
    }
    /* family around the wireless */
    var Lr = cached(env, 'Lr', function () { return LIB.light(pal, { x: 0.95, y: 0.1, k: 0.5, key: '#ffc070', back: '#7f95a4', bk: 0.55 }); });
    var rx = 1000;
    layer(g, env, 'room', function (g) {
      bg(g, '#0c0a09');
      vgrad(g, -100, 420, ['#15110e', '#221a14', '#2a2018']);
      g.fillStyle = 'rgba(201,163,82,0.06)';
      for (var r2 = 0; r2 < 14; r2++) { for (var c2 = 0; c2 < 7; c2++) { g.beginPath(); g.arc(-100 + r2 * 110, 40 + c2 * 60 + (r2 % 2) * 30, 3, 0, TAU); g.fill(); } }
      vgrad(g, 416, H + 100, ['#241a12', '#0e0a07']);
      LIB.shape(g, function (pp) { pp.rect(140, 70, 150, 250); pp.rect(152, 82, 126, 226); }, { col: '#2a221c', light: Lr, depth: 4 });
      g.fillStyle = 'rgba(143,184,216,0.08)'; g.fillRect(152, 82, 126, 226);
      g.fillStyle = 'rgba(143,184,216,0.35)'; g.fillRect(214, 82, 2, 226);
      LIB.shape(g, function (pp) { pp.rect(430, 110, 90, 70); }, { col: '#3a2a1a', light: Lr, depth: 3 });
      radioSet(g, rx, 430, 190, Lr, true, 0, false);
      var gl = g.createRadialGradient(rx, 360, 10, rx, 380, 700);
      gl.addColorStop(0, 'rgba(255,190,110,0.22)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.fillRect(-170, -100, W + 340, H + 200); g.restore();
      LIB.shape(g, function (pp) { pp.moveTo(500, 470); pp.lineTo(500, 330); pp.quadraticCurveTo(500, 280, 550, 280); pp.lineTo(590, 280); pp.quadraticCurveTo(630, 280, 630, 330); pp.lineTo(630, 470); pp.closePath(); }, { col: '#4a2a22', light: Lr, depth: 10 });
    });
    drawPerson(g, 640, 500, 300, { nation: 'civ', dress: 'suit', hat: 'none' }, { pose: 'sit', t: tq, face: 1, light: Lr, props: ['pipe'], seed: 3 });
    drawPerson(g, 430, 505, 300, { nation: 'civ', dress: 'woman', hat: 'none' }, { pose: env.speaking ? 'grieve' : 'hands', t: tq, face: 1, light: LIB.hazed(Lr, 0.12), seed: 11 });
    drawPerson(g, 800, 520, 170, { nation: 'civ', dress: 'child', hat: 'none' }, { pose: 'sit', t: tq, face: 1, light: Lr, seed: 7 });
    layer(g, env, 'chair', function (g) {
      LIB.shape(g, function (pp) { pp.rect(560, 452, 190, 40); pp.rect(740, 452, 22, 44); pp.rect(560, 452, 22, 44); }, { col: '#4a2a22', light: Lr, depth: 8 });
    });
    if (talking) { LIB.glow(g, rx, 363, 150, '#ffb060', 0.06 + 0.05 * Math.sin(tq * 9)); waves(g, rx, 330, 70, 220, time, '#ffc878', 0.18, PI * 0.72, PI * 1.28); }
    LIB.dust(g, 700, 250, 400, 250, { t: time, n: Math.round(20 * env.quality), col: '#ffcf8a', a: 0.3 });
  };
  CORE.radio.mood = function (p) { return p && p.square && !p.mic && !p.family && !p.dial ? 'dusk' : 'noir'; };

  /* ---------------------------------------------------------- memorial --- */
  CORE.memorial = function (g, t, p, env) {
    var pal = env.pal, time = env.time, tq = env.tq;
    var nC = clamp(Math.round(num(p.candles, 7)), 0, 30), names = Object.prototype.toString.call(p.names) === '[object Array]' ? p.names : [];
    var stone = p.stone !== false, L = cached(env, 'L', function () { return LIB.light(pal, { x: 0, y: 1, k: 0.4, key: '#ffcf7a', back: '#8a8680', bk: 0.4 }); });
    var sx = W / 2, sw = 560, sh = 330, sy = 440;
    layer(g, env, 'back', function (g) {
      LIB.sky(g, pal, { hy: 380 });
      LIB.haze(g, 200, 420, '#2c2926', 0.6);
      if (p.fence) {
        LIB.wire(g, -150, 1450, 330, { h: 110, light: LIB.hazed(L, 0.55) });
        LIB.fog(g, 300, 120, { t: 0, col: '#3a3632', a: 0.35 });
      }
      vgrad(g, 380, H + 100, ['#1c1a18', '#0b0a0a']);
      if (stone) {
        LIB.shape(g, function (pp) { pp.moveTo(sx - sw / 2, sy); pp.lineTo(sx - sw / 2, sy - sh + 30); pp.lineTo(sx - sw / 2 + 30, sy - sh); pp.lineTo(sx + sw / 2 - 30, sy - sh); pp.lineTo(sx + sw / 2, sy - sh + 30); pp.lineTo(sx + sw / 2, sy); pp.closePath(); }, { col: '#3a3834', light: L, depth: 14 });
        LIB.shape(g, function (pp) { pp.rect(sx - sw / 2 - 30, sy, sw + 60, 30); }, { col: '#34322e', light: L, depth: 6 });
        g.fillStyle = 'rgba(0,0,0,0.18)';
        for (var q = 0; q < 70; q++) { var s3 = 1 + rnd(env.seed, q + 7) * 3; g.fillRect(sx - sw / 2 + rnd(env.seed, q) * sw, sy - sh + rnd(env.seed, q + 99) * sh, s3, s3); }
        var cand = g.createRadialGradient(sx, sy + 40, 20, sx, sy, 520);
        cand.addColorStop(0, 'rgba(255,190,110,0.22)'); cand.addColorStop(1, 'rgba(255,190,110,0)');
        g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = cand; g.fillRect(sx - sw / 2, sy - sh, sw, sh); g.restore();
        if (p.star) {
          var syy = sy - sh + 70, R = 34, k, a0;
          g.save(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 5;
          g.beginPath(); for (k = 0; k < 3; k++) { a0 = -PI / 2 + k * TAU / 3; g.lineTo(sx + Math.cos(a0) * R, syy + Math.sin(a0) * R); } g.closePath(); g.stroke();
          g.beginPath(); for (k = 0; k < 3; k++) { a0 = PI / 2 + k * TAU / 3; g.lineTo(sx + Math.cos(a0) * R, syy + Math.sin(a0) * R); } g.closePath(); g.stroke();
          g.strokeStyle = 'rgba(255,214,150,0.35)'; g.lineWidth = 1.2;
          g.beginPath(); for (k = 0; k < 3; k++) { a0 = -PI / 2 + k * TAU / 3; g.lineTo(sx + Math.cos(a0) * R + 1, syy + Math.sin(a0) * R + 1.5); } g.closePath(); g.stroke();
          g.beginPath(); for (k = 0; k < 3; k++) { a0 = PI / 2 + k * TAU / 3; g.lineTo(sx + Math.cos(a0) * R + 1, syy + Math.sin(a0) * R + 1.5); } g.closePath(); g.stroke();
          g.restore();
        }
      }
      if (p.wreath) {
        var wx = sx + sw / 2 - 64, wy = sy + 18;
        for (var lf = 0; lf < 44; lf++) { var aa = lf / 44 * TAU, rr = 42 + (lf % 3) * 3; g.fillStyle = lf % 2 ? '#1f2a1c' : '#2a3a24'; g.beginPath(); g.ellipse(wx + Math.cos(aa) * rr, wy - 40 + Math.sin(aa) * rr * 0.9, 13, 6, aa + 0.6, 0, TAU); g.fill(); }
        g.fillStyle = '#5a1a16'; g.beginPath(); g.moveTo(wx - 10, wy + 14); g.lineTo(wx - 24, wy + 50); g.lineTo(wx - 8, wy + 44); g.lineTo(wx, wy + 18); g.lineTo(wx + 8, wy + 44); g.lineTo(wx + 24, wy + 50); g.lineTo(wx + 10, wy + 14); g.closePath(); g.fill();
      }
    });
    if (stone) {
      var insc = p.inscription ? String(p.inscription) : '', ny = sy - sh + (p.star ? 138 : 70);
      if (insc) {
        var fs = cached(env, 'ifs', function () { var f0 = 26, c0 = document.createElement('canvas').getContext('2d'); while (f0 > 13 && LIB.measure(c0, insc, LIB.font('serifI', f0), 0) > sw - 70) { f0 -= 1; } return f0; });
        LIB.text(g, insc, sx, ny, { font: LIB.font('serifI', fs), col: 'rgba(236,227,207,0.82)', align: 'center', shadow: 'rgba(0,0,0,0.6)', a: smooth01(0.05, 0.3, t) });
        ny += 36;
      }
      var cols = names.length > 8 ? 2 : 1, per = Math.ceil(names.length / cols) || 1, lh = Math.min(30, (sy - 30 - ny) / per);
      for (var n = 0; n < names.length; n++) {
        var col = Math.floor(n / per), row = n % per, nx = cols === 1 ? sx : sx + (col ? 130 : -130), yy = ny + row * lh + 12;
        var ap = smooth01(0.08 + n * 0.05, 0.25 + n * 0.05, t);
        if (ap > 0) { LIB.text(g, upperName(String(names[n]), env.lang), nx, yy, { font: LIB.font('serif', Math.min(21, lh * 0.8)), col: 'rgba(225,212,186,0.9)', align: 'center', track: 3, shadow: 'rgba(0,0,0,0.7)', a: ap }); }
      }
    }
    for (var c = 0; c < nC; c++) {
      var f = nC > 1 ? c / (nC - 1) : 0.5, cx = W / 2 + (f - 0.5) * Math.min(1000, 140 * nC), cy = 488 + ((c * 37) % 3) * 14, chh = 26 + ((c * 53) % 5) * 7;
      LIB.candle(g, cx, cy, chh, { t: tq + c * 0.37, seed: c });
      LIB.glow(g, cx, cy - chh, 90, '#ffcf7a', 0.12);
    }
    if (p.snow !== false) { LIB.snow(g, { t: time, n: Math.round(110 * env.quality), size: 1.8, wind: 0.15, a: 0.55, col: '#dcdcd6', seed: 3 }); }
  };
  CORE.memorial.mood = function () { return 'memorial'; };
  CORE.memorial.cam = 'push';

  /* -------------------------------------------------------------- conf --- */
  var FLAGNAT = { us: 'us', uk: 'uk', su: 'su', fr: 'fr', fr_free: 'fr', pl: 'pl', tr: 'tr', cn: 'cn', jp: 'jp', it: 'it', dark: 'de', gr: 'gr', yu: 'yu', fi: 'fi', au: 'au', ca: 'uk', nl: 'uk', be: 'uk', no: 'uk' };
  function codes(v) {
    var out = [], a = Object.prototype.toString.call(v) === '[object Array]' ? v : (typeof v === 'string' ? [v] : []);
    for (var i = 0; i < a.length; i++) { if (typeof a[i] === 'string' && LIB.flagCodes.indexOf(a[i]) >= 0) { out.push(a[i]); } }
    return out;
  }
  function roomPalace(g, env, L, pal, time) {
    vgrad(g, -100, 430, [LIB.mix(pal.sky[0], '#000000', 0.3), pal.sky[1], pal.sky[2]]);
    var wins = [250, 640, 1030];
    for (var i = 0; i < wins.length; i++) {
      var x = wins[i], w = 170, y0 = 40, y1 = 350;
      g.save();
      g.beginPath(); g.moveTo(x - w / 2, y1); g.lineTo(x - w / 2, y0 + w / 2); g.arc(x, y0 + w / 2, w / 2, PI, TAU); g.lineTo(x + w / 2, y1); g.closePath();
      var wg = g.createLinearGradient(0, y0, 0, y1);
      wg.addColorStop(0, LIB.mix(pal.key, '#8fa4b8', 0.55)); wg.addColorStop(1, LIB.mix(pal.key, '#4a5a6a', 0.6));
      g.fillStyle = wg; g.fill();
      g.clip();
      g.strokeStyle = 'rgba(20,16,12,0.85)'; g.lineWidth = 5;
      for (var m = 1; m < 3; m++) { g.beginPath(); g.moveTo(x - w / 2 + w * m / 3, y0); g.lineTo(x - w / 2 + w * m / 3, y1); g.stroke(); }
      for (var r = 1; r < 5; r++) { g.beginPath(); g.moveTo(x - w / 2, y0 + (y1 - y0) * r / 5 + 30); g.lineTo(x + w / 2, y0 + (y1 - y0) * r / 5 + 30); g.stroke(); }
      g.restore();
      LIB.glow(g, x, 200, 190, pal.key, 0.12);
      LIB.godrays(g, x, 190, { ang: 72, spread: 16, n: 4, len: 520, col: pal.key, a: 0.07, t: time, w: 0.09 });
    }
    for (var k = 0; k < 4; k++) { var px = [60, 445, 835, 1220][k]; LIB.shape(g, function (pp) { pp.rect(px - 28, 10, 56, 420); pp.rect(px - 40, 0, 80, 22); }, { col: '#3a3024', light: L, depth: 10 }); }
    /* chandelier */
    g.save(); g.strokeStyle = 'rgba(30,24,16,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(640, -100); g.lineTo(640, 30); g.stroke(); g.restore();
    LIB.shape(g, function (pp) { pp.moveTo(560, 40); pp.quadraticCurveTo(640, 90, 720, 40); pp.lineTo(700, 36); pp.quadraticCurveTo(640, 70, 580, 36); pp.closePath(); pp.rect(636, 20, 8, 40); }, { col: '#6a5530', light: L, depth: 3 });
    for (var c = 0; c < 7; c++) { var cx = 570 + c * 23.3; LIB.glow(g, cx, 34 + Math.abs(c - 3) * -2, 16, '#ffe0a0', 0.45); }
  }
  function roomTent(g, env, L, pal, time) {
    vgrad(g, -100, 430, ['#1a140e', '#3a2c1c', '#4a3824']);
    g.save(); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3;
    for (var i = 0; i < 12; i++) { g.beginPath(); g.moveTo(640 + (i - 6) * 30, -40); g.lineTo(-100 + i * 130, 430); g.stroke(); }
    g.restore();
    LIB.shape(g, function (pp) { pp.rect(630, -60, 20, 500); }, { col: '#3a2a1a', light: L, depth: 5 });
    g.save(); g.fillStyle = LIB.mix(pal.sky[2], '#e0875a', 0.3); g.beginPath(); g.moveTo(1060, 430); g.lineTo(1140, 150); g.lineTo(1250, 430); g.closePath(); g.fill(); g.restore();
    LIB.shape(g, function (pp) { pp.moveTo(1030, 440); pp.lineTo(1140, 140); pp.lineTo(1120, 440); pp.closePath(); }, { col: '#4a3a24', light: L, depth: 8 });
    var sw2 = Math.sin(time * 1.2) * 4;
    LIB.shape(g, function (pp) { pp.rect(628 + sw2, 60, 24, 34); pp.moveTo(632 + sw2, 60); pp.lineTo(640 + sw2, 44); pp.lineTo(648 + sw2, 60); pp.closePath(); }, { col: '#3a3024', light: L, depth: 3 });
    LIB.glow(g, 640 + sw2, 80, 220, '#ffb060', 0.3); LIB.glow(g, 640 + sw2, 80, 40, '#fff0c8', 0.6);
  }
  function roomTrain(g, env, L, pal, time) {
    vgrad(g, -100, 430, ['#1a120c', '#2c1e14', '#3a2818']);
    for (var i = 0; i < 6; i++) {
      var x = 40 + i * 230, y0 = 90, w = 150, h = 170;
      g.save(); g.beginPath(); g.rect(x, y0, w, h); g.clip();
      vgrad(g, y0, y0 + h, [LIB.mix(pal.sky[0], '#0a1220', 0.4), LIB.mix(pal.sky[2], '#2a3a4a', 0.4)], x, x + w);
      for (var tr = 0; tr < 6; tr++) { LIB.tree(g, x + ((tr * 37 + time * 22) % (w + 60)) - 30, y0 + h + 10, 90 + (tr % 3) * 30, { kind: 'pine', light: LIB.hazed(L, 0.5), seed: tr, col: '#10160f' }); }
      g.restore();
      LIB.shape(g, function (pp) { pp.rect(x - 10, y0 - 10, w + 20, h + 20); pp.rect(x, y0 + h, w, -h); }, { col: '#4a3222', light: L, depth: 5 });
      LIB.glow(g, x + w + 40, 120, 60, '#ffcf7a', 0.35);
      LIB.shape(g, function (pp) { pp.rect(x + w + 30, 110, 20, 22); }, { col: '#8a6a3a', light: L, depth: 2 });
    }
    g.save(); g.strokeStyle = 'rgba(20,14,8,0.9)'; g.lineWidth = 3;
    for (var r = 0; r < 3; r++) { g.beginPath(); g.moveTo(-170, 40 + r * 10); g.lineTo(W + 170, 40 + r * 10); g.stroke(); }
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (var q = 0; q < 30; q++) { g.fillRect(-170 + q * 50, 290, 2, 140); }
  }
  function roomOffice(g, env, L, pal, time) {
    vgrad(g, -100, 430, [pal.sky[0], pal.sky[1], pal.sky[2]]);
    for (var s = 0; s < 2; s++) {
      var x0 = s ? 860 : 40, w = 360;
      LIB.shape(g, function (pp) { pp.rect(x0, 40, w, 380); }, { col: '#2a1c12', light: L, depth: 8 });
      for (var r = 0; r < 5; r++) {
        for (var b = 0; b < 26; b++) {
          var bw = 8 + LIB.hash(b * 7 + r * 31 + s) * 7, bx = x0 + 12 + b * 13, bh = 48 + LIB.hash(b * 13 + r) * 16;
          if (bx + bw > x0 + w - 10) { break; }
          g.fillStyle = LIB.mix(['#5a2a1e', '#2a3a4a', '#4a3a1e', '#2a3a2a'][(b + r) % 4], '#000000', 0.45);
          g.fillRect(bx, 50 + r * 74 + (66 - bh), bw, bh);
        }
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x0, 116 + r * 74, w, 5);
      }
    }
    miniMap(g, 470, 70, 340, 200, L, pal);
  }
  CORE.conf = function (g, t, p, env) {
    var pal = env.pal, time = env.time, tq = env.tq, i;
    var room = ['palace', 'tent', 'train', 'office'].indexOf(p.room) >= 0 ? p.room : 'palace';
    var n = clamp(Math.round(num(p.n, 4)), 2, 8), fl = codes(p.flags), bn = p.banners === true ? fl : codes(p.banners);
    var standing = !!p.standing, sign = !!p.sign;
    var L = cached(env, 'L', function () { return LIB.light(pal, { x: -0.55, y: -0.55, k: p.mood === 'tense' ? 0.32 : 0.5, bk: 0.7 }); });
    var Lb = cached(env, 'Lb', function () { return LIB.hazed(L, 0.25); });
    layer(g, env, 'room', function (g) {
      bg(g, pal.dark);
      if (room === 'tent') { roomTent(g, env, L, pal, 0); } else if (room === 'train') { roomTrain(g, env, L, pal, 0); } else if (room === 'office') { roomOffice(g, env, L, pal, 0); } else { roomPalace(g, env, L, pal, 0); }
      vgrad(g, 428, H + 100, [LIB.mix(pal.ground[0], '#2a1e14', 0.5), pal.dark]);
      for (var b1 = 0; b1 < bn.length && b1 < 6; b1++) {
        var bx = bn.length === 1 ? 640 : 150 + b1 * (980 / Math.max(1, bn.length - 1));
        LIB.banner(g, bx - 38, 30, 76, 220, bn[b1], { light: Lb, t: b1 });
      }
    });
    if (room === 'tent') { var sw2 = Math.sin(time * 1.2) * 4; LIB.glow(g, 640 + sw2, 80, 220, '#ffb060', 0.12); }
    /* cast: speakers first, then delegates by flag */
    var cast = castFromSpeakers(env), people = [], k;
    for (i = 0; i < cast.length && people.length < n; i++) { people.push(cast[i]); }
    for (k = 0; people.length < n; k++) {
      var fc = fl.length ? fl[(people.length) % fl.length] : null, nat = FLAGNAT[fc] || 'civ';
      people.push(nat !== 'civ' && rnd(env.seed, k + 40) < 0.55 ? { nation: nat, dress: 'officer' } : { nation: 'civ', dress: 'suit', hat: 'none', props: rnd(env.seed, k + 50) < 0.3 ? ['glasses'] : [] });
    }
    var talkLeader = leaderOf(env), talkIdx = -1;
    if (env.speaking) { talkIdx = talkLeader ? people.indexOf(talkLeader) : cast.length; if (talkIdx < 0 || talkIdx >= n) { talkIdx = 0; } }
    var signer = sign ? Math.floor((n - 1) / 2) : -1;
    var floor = standing ? 610 : 650, hh = standing ? 370 : 450;
    for (i = 0; i < fl.length && i < 5 && !bn.length; i++) {
      var fx = fl.length === 1 ? 1100 : 170 + i * (940 / Math.max(1, fl.length - 1));
      LIB.flag(g, fx, 150, 92, fl[i], { t: time * 0.6 + i, wind: 0.15, pole: 280, light: Lb, face: fx > 640 ? -1 : 1 });
    }
    for (i = 0; i < n; i++) {
      var f = n > 1 ? i / (n - 1) : 0.5, x = 230 + f * 820, face = x < 640 ? 1 : -1;
      if (n % 2 && i === (n - 1) / 2) { face = sign ? 1 : (i % 2 ? -1 : 1); }
      var pose = i === signer ? 'write' : (standing ? (i === talkIdx ? 'speak' : 'stand') : 'sit');
      drawPerson(g, x + (standing ? 0 : -face * 20), floor, hh, people[i], { pose: pose, talk: i === talkIdx, t: tq, face: face, light: L, seed: env.seed + i });
    }
    var ty = 500;
    layer(g, env, 'table', function (g) {
      LIB.shape(g, function (pp) { pp.moveTo(110, ty); pp.lineTo(170, ty - 56); pp.lineTo(1110, ty - 56); pp.lineTo(1170, ty); pp.closePath(); }, { col: room === 'train' ? '#3a4a3a' : '#2f4a38', light: L, depth: 8 });
      LIB.shape(g, function (pp) { pp.rect(110, ty, 1060, 160); }, { col: room === 'train' ? '#2a3a2c' : '#243a2c', light: L, depth: 18 });
      g.save(); g.globalAlpha = 0.3;
      for (var q = 0; q < 26; q++) { var gx = 120 + q * 40, gg = g.createLinearGradient(gx, 0, gx + 40, 0); gg.addColorStop(0, 'rgba(0,0,0,0.5)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.06)'); gg.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = gg; g.fillRect(gx, ty + 4, 40, 150); }
      g.restore();
      g.fillStyle = 'rgba(201,163,82,0.35)'; g.fillRect(110, ty + 2, 1060, 2);
      for (var j = 0; j < n; j++) {
        var f2 = n > 1 ? j / (n - 1) : 0.5, x2 = 230 + f2 * 820;
        if (j !== signer) { paper(g, x2 + (x2 < 640 ? 44 : -44), ty - 26, 84, 22, (j % 2 ? 0.05 : -0.04), L, null, 3); }
        if (j % 2 === 0) { LIB.shape(g, function (pp) { pp.rect(x2 - 7, ty - 58, 14, 30); }, { col: '#9ab0b8', light: L, depth: 2 }); }
      }
      if (sign) {
        var sx = 230 + (n > 1 ? signer / (n - 1) : 0.5) * 820 + 70;
        paper(g, sx, ty - 28, 130, 30, 0.02, L, null, 5);
        LIB.glow(g, sx, ty - 30, 90, pal.key, 0.14);
      }
      for (var d = 0; d < fl.length && d < 6; d++) { var dfx = fl.length === 1 ? 640 : 200 + d * (880 / Math.max(1, fl.length - 1)); LIB.flag(g, dfx, ty - 100, 40, fl[d], { t: d * 2, wind: 0.1, pole: 60, light: L, face: 1 }); }
      drawPerson(g, -60, 700, 560, { nation: 'civ', dress: 'suit', hat: 'none' }, { pose: 'stand', face: 1, light: LIB.light(pal, { x: 0.8, y: -0.4, k: 0.08, bk: 0.3 }), flat: true, t: 0 });
    });
    LIB.dust(g, 200, 60, 900, 300, { t: time, n: Math.round(30 * env.quality), col: pal.key, a: 0.25 });
  };
  CORE.conf.mood = function (p) { return p && p.mood === 'tense' ? 'noir' : (p && p.room === 'tent' ? 'dusk' : 'deco'); };

  /* -------------------------------------------------------------- deck --- */
  CORE.deck = function (g, t, p, env) {
    var pal = env.pal, time = env.time, tq = env.tq, i;
    var carrier = p.kind === 'carrier';
    var crew = ['us', 'rn', 'mixed', 'jp'].indexOf(p.crew) >= 0 ? p.crew : 'us', CREW = LIB.crew(crew), CREWO = LIB.crew(crew, true);
    var L = cached(env, 'L', function () { return LIB.light(pal, { x: -0.7, y: -0.6, k: 0.5, bk: 0.5 }); });
    var Lf = cached(env, 'Lf', function () { return LIB.hazed(L, 0.55); });
    var hy = 250, dy0 = 330, vx = 640, vy = 150;
    var lead = leaderOf(env) || castFromSpeakers(env)[0] || 'macarthur';
    if (!LIB.leaders[lead]) { lead = 'macarthur'; }
    layer(g, env, 'sky', function (g) {
      LIB.sky(g, pal, { hy: hy });
      LIB.clouds(g, { y: 90, h: 100, n: 8, t: 0, light: L, col: LIB.mix(pal.sky[1], '#ffffff', 0.08), lit: pal.key, a: 0.55, seed: env.seed % 97 });
    });
    if (p.planes && !carrier) {
      for (i = 0; i < 4; i++) {
        var gx = -260 + ((time * 70 + i * 420) % 1800), gy = 60 + (i % 2) * 50;
        for (var k = 0; k < 5; k++) { LIB.plane(g, gx - (k % 3) * 46 - (k > 2 ? 23 : 0), gy + (k % 3) * 16 + (k > 2 ? 30 : 0), i % 2 ? 44 : 30, { kind: i % 2 ? 'b29' : 'p51', view: 'plan', heading: -6, light: Lf, t: tq }); }
      }
    }
    if (p.planes && carrier) { var px = -200 + ((time * 110) % 1700); LIB.plane(g, px, 120 - Math.min(80, time * 8), 120, { kind: 'b25', view: 'side', face: 1, pitch: 6, light: Lf, t: tq }); }
    layer(g, env, 'ship', function (g) {
      LIB.sea(g, hy, { pal: LIB.pal('sea'), light: L, t: 0, swell: 0.35, col: [LIB.mix(pal.sky[0], '#0b1622', 0.5), LIB.mix(pal.sky[2], '#1f3b52', 0.5)] });
      LIB.haze(g, hy - 30, hy + 30, pal.haze, 0.5);
      for (var s1 = 0; s1 < 4; s1++) { LIB.ship(g, 120 + s1 * 300 + (env.seed % 50), hy + 6, 90 + (s1 % 2) * 40, { kind: s1 % 2 ? 'destroyer' : 'cruiser', light: Lf, face: s1 % 2 ? 1 : -1 }); }
      LIB.shape(g, function (pp) { pp.moveTo(-200, dy0); pp.lineTo(W + 200, dy0); pp.lineTo(W + 200, H + 120); pp.lineTo(-200, H + 120); pp.closePath(); }, { col: carrier ? '#4a4d52' : '#8a7858', light: L, depth: 30 });
      g.save(); g.strokeStyle = carrier ? 'rgba(0,0,0,0.25)' : 'rgba(40,30,20,0.35)'; g.lineWidth = 1;
      for (var q = -40; q <= 40; q++) { var xb = vx + q * 70, xt = vx + (xb - vx) * (dy0 - vy) / (H + 120 - vy); g.beginPath(); g.moveTo(xt, dy0); g.lineTo(xb, H + 120); g.stroke(); }
      for (var q2 = 0; q2 < 9; q2++) { var yy = dy0 + Math.pow(q2 / 9, 1.8) * (H + 120 - dy0); g.globalAlpha = 0.5; g.beginPath(); g.moveTo(-200, yy); g.lineTo(W + 200, yy); g.stroke(); }
      g.restore();
      if (carrier) { g.fillStyle = 'rgba(230,226,210,0.5)'; g.beginPath(); g.moveTo(vx - 3, dy0); g.lineTo(vx + 3, dy0); g.lineTo(vx + 26, H + 120); g.lineTo(vx - 26, H + 120); g.closePath(); g.fill(); }
      g.save(); g.strokeStyle = LIB.tones('#3a3a3a', L).s; g.lineWidth = 2; g.beginPath(); g.moveTo(-200, dy0 - 22); g.lineTo(W + 200, dy0 - 22); g.moveTo(-200, dy0 - 11); g.lineTo(W + 200, dy0 - 11); g.stroke();
      for (var r = 0; r < 40; r++) { g.beginPath(); g.moveTo(-200 + r * 42, dy0 - 24); g.lineTo(-200 + r * 42, dy0); g.stroke(); }
      g.restore();
      if (p.crowd) { LIB.crowd(g, -100, 1380, dy0 - 2, 62, { rows: 2, mix: CREWO, pose: 'stand', light: LIB.hazed(L, 0.28), seed: env.seed, t: 0, face: 0, depth: 0.4 }); }
      if (carrier) {
        LIB.shape(g, function (pp) { pp.rect(960, 150, 190, 190); pp.rect(975, 95, 150, 60); pp.rect(995, 50, 100, 48); pp.rect(1038, -40, 10, 92); pp.rect(1005, 0, 76, 6); pp.moveTo(1100, 95); pp.lineTo(1150, 95); pp.lineTo(1140, 40); pp.lineTo(1105, 40); pp.closePath(); }, { col: '#50565c', light: L, depth: 16 });
        g.fillStyle = 'rgba(10,14,18,0.75)'; for (var w1 = 0; w1 < 6; w1++) { g.fillRect(982 + w1 * 23, 110, 15, 10); g.fillRect(1002 + w1 * 15, 62, 10, 8); }
        if (p.planes) {
          for (var pl = 0; pl < 6; pl++) { LIB.plane(g, 170 + pl * 120, 380 + (pl % 2) * 14, 130, { kind: pl < 2 ? 'b25' : 'p51', view: 'side', face: 1, light: L, t: 0 }); }
          for (var cr = 0; cr < 4; cr++) { var cq = CREW[cr % CREW.length]; LIB.figure(g, 220 + cr * 190, 450, 110, { nation: cq.nation, dress: 'sailor', pose: cr % 2 ? 'point' : 'stand', t: 0, face: -1, light: L }); }
        }
      } else {
        LIB.shape(g, function (pp) { pp.moveTo(880, 330); pp.lineTo(900, 170); pp.lineTo(1000, 150); pp.lineTo(1020, 60); pp.lineTo(1110, 60); pp.lineTo(1130, 150); pp.lineTo(1260, 170); pp.lineTo(1300, 330); pp.closePath(); pp.rect(1050, -40, 14, 110); pp.rect(1020, -10, 80, 6); }, { col: '#5f676d', light: L, depth: 20 });
        g.fillStyle = 'rgba(0,0,0,0.45)'; for (var w2 = 0; w2 < 6; w2++) { g.fillRect(930 + w2 * 50, 200, 26, 12); }
        if (p.crowd) { LIB.crowd(g, 900, 1260, 170, 46, { rows: 1, mix: CREW, light: L, seed: env.seed + 3, t: 0, face: 0 }); LIB.crowd(g, 1010, 1130, 60, 40, { rows: 1, mix: CREW, light: L, seed: env.seed + 5, t: 0, face: 0 }); }
      }
      if (p.guns && !carrier) {
        LIB.shape(g, function (pp) { pp.moveTo(20, 470); pp.lineTo(60, 340); pp.lineTo(380, 330); pp.lineTo(440, 470); pp.closePath(); }, { col: '#5f676d', light: L, depth: 22 });
        for (var gu = 0; gu < 3; gu++) { LIB.shape(g, function (pp) { var bx0 = 110 + gu * 70, by0 = 350; pp.moveTo(bx0 - 9, by0); pp.lineTo(bx0 - 150, by0 - 250); pp.lineTo(bx0 - 136, by0 - 256); pp.lineTo(bx0 + 9, by0 - 6); pp.closePath(); }, { col: '#565e64', light: L, depth: 5 }); }
        if (p.crowd) { LIB.crowd(g, 70, 380, 334, 70, { rows: 1, mix: CREW, light: L, seed: env.seed + 9, t: 0, face: 0 }); }
      }
      if (p.table) {
        LIB.figure(g, 470, 468, 190, { nation: 'civ', dress: 'morning', hat: 'top', props: ['cane', 'glasses'], pose: 'stand', face: 1, light: L, t: 0, seed: 2 });
        LIB.figure(g, 420, 470, 186, { nation: 'jp', dress: 'officer', pose: 'stand', face: 1, light: L, t: 0, seed: 4 });
        LIB.figure(g, 380, 466, 190, { nation: 'civ', dress: 'morning', hat: 'top', pose: 'stand', face: 1, light: LIB.hazed(L, 0.15), t: 0, seed: 6 });
        for (var o2 = 0; o2 < 4; o2++) { LIB.figure(g, 900 + o2 * 55, 462, 180, { nation: o2 % 2 ? 'uk' : 'us', dress: 'officer', col: '#8a7d5a', pose: 'stand', face: -1, light: LIB.hazed(L, 0.1 + o2 * 0.05), t: 0, seed: 20 + o2 }); }
      }
    });
    if (!carrier) {
      var ens = crew === 'rn' ? ['uk'] : (crew === 'mixed' ? ['uk', 'us'] : (crew === 'jp' ? ['jp'] : ['us']));
      for (var en = 0; en < ens.length; en++) { LIB.flag(g, 1064, -4 + en * 50, 64, ens[en], { t: time + en, wind: 0.8, pole: 0, light: L }); }
    }
    if (p.table) {
      drawPerson(g, 760, 470, 200, lead, { pose: env.speaking ? 'mic' : 'stand', talk: env.speaking, t: tq, face: -1, light: L });
      layer(g, env, 'front', function (g) {
        var ty = 430;
        LIB.shape(g, function (pp) { pp.rect(706, 360, 4, 80); pp.arc(708, 356, 7, 0, TAU); }, { col: '#3a3a3c', light: L, depth: 2 });
        LIB.shape(g, function (pp) { pp.moveTo(520, ty); pp.lineTo(540, ty - 12); pp.lineTo(760, ty - 12); pp.lineTo(780, ty); pp.closePath(); }, { col: '#2f4a38', light: L, depth: 4 });
        LIB.shape(g, function (pp) { pp.rect(520, ty, 260, 60); }, { col: '#243a2c', light: L, depth: 10 });
        paper(g, 610, ty - 6, 70, 12, 0.03, L, null, 2); paper(g, 690, ty - 6, 70, 12, -0.02, L, null, 2);
      });
    }
    if (p.crowd) {
      layer(g, env, 'fg', function (g) {
        var Ld = LIB.light(pal, { x: -0.7, y: -0.6, k: 0.1, bk: 0.35, flat: true });
        LIB.crowd(g, -160, 250, 720, 280, { n: 3, rows: 1, mix: CREW, pose: 'stand', light: Ld, seed: env.seed + 11, t: 0, face: 1 });
        LIB.crowd(g, 1060, 1450, 720, 280, { n: 3, rows: 1, mix: CREW, pose: 'stand', light: Ld, seed: env.seed + 13, t: 0, face: -1 });
      });
    }
  };
  CORE.deck.mood = function () { return 'day'; };

  /* ------------------------------------------------------------- flash --- */
  function genbaku(g, x, y, s, L, ruin) {
    LIB.shape(g, function (pp) {
      pp.rect(x - s * 1.2, y - s * 0.9, s * 2.4, s * 0.9);
      pp.rect(x - s * 0.45, y - s * 1.35, s * 0.9, s * 0.5);
      if (!ruin) { pp.moveTo(x - s * 0.42, y - s * 1.35); pp.quadraticCurveTo(x - s * 0.42, y - s * 1.95, x, y - s * 1.98); pp.quadraticCurveTo(x + s * 0.42, y - s * 1.95, x + s * 0.42, y - s * 1.35); pp.closePath(); }
    }, { col: '#8a8a82', light: L, depth: s * 0.12 });
    g.save();
    if (ruin) {
      g.strokeStyle = LIB.tones('#2a2a28', L).s; g.lineWidth = Math.max(1.4, s * 0.035);
      for (var i = 0; i <= 6; i++) { var a = PI + PI * i / 6; g.beginPath(); g.moveTo(x + Math.cos(a) * s * 0.42, y - s * 1.35); g.quadraticCurveTo(x + Math.cos(a) * s * 0.3, y - s * 1.9, x, y - s * 1.98); g.stroke(); }
      g.beginPath(); g.ellipse(x, y - s * 1.62, s * 0.36, s * 0.05, 0, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(20,20,20,0.55)';
      for (var w = 0; w < 9; w++) { g.fillRect(x - s * 1.1 + w * s * 0.26, y - s * 0.75, s * 0.12, s * 0.32); }
      g.fillStyle = LIB.tones('#2a2a28', L).s;
      g.beginPath(); g.moveTo(x - s * 1.2, y - s * 0.9); g.lineTo(x - s * 0.9, y - s * 0.72); g.lineTo(x - s * 0.7, y - s * 0.95); g.lineTo(x - s * 0.5, y - s * 0.9); g.lineTo(x - s * 1.2, y - s * 0.9); g.fill();
    } else {
      g.fillStyle = 'rgba(20,20,20,0.4)';
      for (var w2 = 0; w2 < 9; w2++) { g.fillRect(x - s * 1.1 + w2 * s * 0.26, y - s * 0.75, s * 0.12, s * 0.32); }
    }
    g.restore();
  }
  function torii(g, x, y, s, L, ruin) {
    LIB.shape(g, function (pp) {
      pp.moveTo(x - s * 1.25, y - s * 1.9); pp.quadraticCurveTo(x, y - s * 1.75, x + s * 1.25, y - s * 1.9); pp.lineTo(x + s * 1.15, y - s * 1.72); pp.quadraticCurveTo(x, y - s * 1.6, x - s * 1.15, y - s * 1.72); pp.closePath();
      pp.rect(x - s * 0.95, y - s * 1.45, s * 1.9, s * 0.12);
      if (!ruin) { pp.rect(x - s * 0.8, y - s * 1.7, s * 0.14, s * 1.7); }
      pp.rect(x + s * 0.66, y - s * 1.7, s * 0.14, s * 1.7);
    }, { col: '#6a6a64', light: L, depth: s * 0.06 });
  }
  function flashCity(g, env, after, L, pal, t, part) {
    var time = env.time, tq = env.tq, i;
    if (part === 'live') {
      if (!after) {
        LIB.figure(g, 300 + (time * 14) % 60, 540, 150, { nation: 'civ', dress: 'woman', pose: 'walk', t: tq, face: 1, light: L, seed: 4 });
        LIB.figure(g, 360 + (time * 14) % 60, 540, 96, { nation: 'civ', dress: 'child', pose: 'walk', t: tq, face: 1, light: L, seed: 9, phase: 0.3 });
        LIB.figure(g, 980 - (time * 10) % 50, 540, 160, { nation: 'civ', dress: 'worker', pose: 'walk', t: tq, face: -1, light: L, seed: 2, phase: 0.6 });
      }
      return;
    }
    LIB.sky(g, pal, { hy: 320, stops: after ? ['#6e6e6a', '#8a8a86', '#a4a49e'] : ['#7a8288', '#a2a8aa', '#c8cac4'] });
    if (!after) { LIB.clouds(g, { y: 120, h: 60, n: 5, t: time, light: L, col: '#b8bcbc', lit: '#e8e8e2', a: 0.35 }); }
    var lm = env.cache.lmk === 'genbaku';
    if (!lm) { LIB.ridge(g, 300, 120, { light: LIB.hazed(L, 0.5), col: after ? '#646460' : '#7a7e7a', rough: 0.25, seed: 13 }); }
    LIB.ridge(g, 330, 70, { light: LIB.hazed(L, 0.6), col: '#6a6e6e', rough: 0.2, seed: 7 });
    for (i = 0; i < 14; i++) {
      var hx = -120 + i * 110, hw = 90 + LIB.hash(i * 3) * 40, hh2 = 36 + LIB.hash(i * 5) * 30;
      if (after) { LIB.rubble(g, hx, 372, hw, hh2 * 0.35, { light: LIB.hazed(L, 0.3), seed: i, col: '#5a5a56' }); }
      else { LIB.shape(g, function (pp) { pp.rect(hx - hw / 2, 372 - hh2, hw, hh2); pp.moveTo(hx - hw / 2 - 8, 372 - hh2); pp.lineTo(hx, 372 - hh2 - 26); pp.lineTo(hx + hw / 2 + 8, 372 - hh2); pp.closePath(); }, { col: '#6a6a64', light: LIB.hazed(L, 0.35), depth: 6 }); }
    }
    if (lm) { genbaku(g, 760, 380, 92, L, after); }
    else { torii(g, 820, 386, 52, L, after); }
    LIB.shape(g, function (pp) { pp.rect(-200, 380, W + 400, 26); }, { col: '#7a7a74', light: L, depth: 4 });
    vgrad(g, 406, 470, after ? ['#5a5a58', '#4a4a48'] : ['#8a9294', '#6a7274']);
    if (!after) { g.save(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1; for (i = 0; i < 10; i++) { var yy = 414 + i * 6; g.beginPath(); g.moveTo(-200, yy); g.lineTo(W + 200, yy); g.stroke(); } g.restore(); }
    LIB.shape(g, function (pp) { pp.rect(-200, 470, W + 400, 200); }, { col: after ? '#4a4a46' : '#7a7a72', light: L, depth: 8 });
    if (after) {
      LIB.figure(g, 420, 540, 160, { nation: 'civ', dress: 'woman', pose: 'grieve', t: 0, face: 1, light: L, seed: 4 });
      LIB.tree(g, 180, 470, 170, { kind: 'bare', light: L, col: '#2a2a28' });
      LIB.tree(g, 1100, 470, 140, { kind: 'bare', light: L, col: '#2a2a28', seed: 5 });
      var cx = 1010, cy = 505, cr = 26;
      g.save(); g.fillStyle = '#d8d8d0'; g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill();
      g.strokeStyle = '#2a2a28'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.stroke();
      g.lineWidth = 1.2; for (i = 0; i < 12; i++) { var a = i * TAU / 12; g.beginPath(); g.moveTo(cx + Math.cos(a) * cr * 0.82, cy + Math.sin(a) * cr * 0.82); g.lineTo(cx + Math.cos(a) * cr * 0.95, cy + Math.sin(a) * cr * 0.95); g.stroke(); }
      var hh0 = lm ? 8 : 11, mm0 = lm ? 15 : 2, hA = (hh0 + mm0 / 60) / 12 * TAU - PI / 2, mA = mm0 / 60 * TAU - PI / 2;
      g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(hA) * cr * 0.5, cy + Math.sin(hA) * cr * 0.5); g.stroke();
      g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(mA) * cr * 0.78, cy + Math.sin(mA) * cr * 0.78); g.stroke();
      g.restore();
      LIB.rubble(g, 1040, 540, 200, 40, { light: L, seed: 3, col: '#4a4a46' });
    }
  }
  function flashDesert(g, env, after, L, pal, t, part) {
    var time = env.time, i;
    if (part === 'live') { if (after) { LIB.dust(g, -100, 0, 1480, 544, { t: time, n: Math.round(120 * env.quality), col: '#d8d8d0', a: 0.45 }); } return; }
    LIB.sky(g, pal, { hy: 330, stops: after ? ['#5e5e5a', '#8a8a84', '#b4b4ac'] : ['#1a1e26', '#3a4048', '#6a6e70'] });
    if (!after) { LIB.stars(g, { n: 60, a: 0.5, y1: 200, t: time }); }
    else { LIB.glow(g, 900, 330, 500, '#e8e8e0', 0.18); }
    LIB.ridge(g, 330, 90, { light: LIB.hazed(L, 0.4), col: after ? '#5a5a56' : '#1e2228', rough: 0.55, seed: 21 });
    LIB.haze(g, 290, 360, after ? '#b4b4ac' : '#3a4048', 0.4);
    vgrad(g, 330, H + 100, after ? ['#7a7a74', '#4a4a46'] : ['#2a2c30', '#121416']);
    LIB.shape(g, function (pp) { pp.moveTo(80, 470); pp.lineTo(140, 400); pp.lineTo(520, 396); pp.lineTo(600, 470); pp.closePath(); pp.rect(180, 360, 220, 44); }, { col: after ? '#6a6a64' : '#2a2c2e', light: L, depth: 10 });
    for (i = 0; i < 4; i++) {
      if (after) { LIB.figure(g, 680 + i * 90, 500, 150, { nation: 'civ', dress: 'coat', hat: i % 2 ? 'fedora' : 'none', pose: 'stand', t: 0, face: 1, light: L, seed: i }); }
      else { LIB.figure(g, 640 + i * 110, 505, 150, { nation: 'civ', dress: 'coat', hat: 'none', pose: 'prone', gun: 'none', t: 0, face: -1, light: L, seed: i }); }
    }
  }
  CORE.flash = function (g, t, p, env) {
    var desert = !!p.desert, pal = env.pal;
    env.cache.lmk = typeof p.landmark === 'string' ? p.landmark : null;
    var La = cached(env, 'La', function () { return LIB.light(LIB.pal('ash'), { x: -0.4, y: -0.8, k: 0.35, key: '#e8e8e2', back: '#c8c8c0', bk: 0.3 }); });
    var Lb = cached(env, 'Lb', function () { return LIB.light(LIB.pal('ash'), { x: 0.2, y: -1, k: 0.18, key: '#b8b8b0', back: '#8a8a84', bk: 0.2, amb: '#6a6a66', dark: '#1a1a18' }); });
    function scene(after) {
      var Lx = after ? Lb : La, fnx = desert ? flashDesert : flashCity;
      layer(g, env, (desert ? 'd' : 'c') + (after ? 'a' : 'b'), function (g2) { fnx(g2, env, after, Lx, pal, t, 'static'); });
      fnx(g, env, after, Lx, pal, t, 'live');
    }
    if (t < 0.28) {
      scene(false);
      var pre = smooth01(0.24, 0.28, t);
      if (pre > 0) { g.fillStyle = 'rgba(252,252,248,' + pre + ')'; g.fillRect(-170, -100, W + 340, H + 200); }
      return;
    }
    if (t < 0.45) {
      bg(g, '#fbfbf8');
      var w = smooth01(0.41, 0.45, t);
      if (w > 0) { g.fillStyle = 'rgba(0,0,0,' + (w * 0.2) + ')'; g.fillRect(-170, -100, W + 340, H + 200); }
      return;
    }
    if (t < 0.6) {
      scene(false);
      g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(-170, -100, W + 340, H + 200); g.restore();
      g.fillStyle = 'rgba(255,255,255,' + (0.25 * (1 - smooth01(0.45, 0.6, t))) + ')'; g.fillRect(-170, -100, W + 340, H + 200);
      return;
    }
    scene(true);
    var a = smooth01(0.6, 0.66, t);
    if (a < 1) { g.fillStyle = 'rgba(0,0,0,' + (1 - a) * 0.6 + ')'; g.fillRect(-170, -100, W + 340, H + 200); }
    if (!desert) { LIB.rain(g, { t: env.time, n: Math.round(240 * env.quality), ang: 6, len: 34, col: '#141414', a: 0.55 * smooth01(0.64, 0.75, t), w: 1.4, speed: 1.1, seed: 5 }); }
  };
  CORE.flash.mood = function () { return 'ash'; };
  CORE.flash.cam = 'still';

  /* --------------------------------------------------------------- map --- */
  /* The war-room plotting table (SPEC §9.6). Real geography from WW2GEO (§8.2). */
  var REGDEF = { europe: [17, 47, 30], west: [3, 49.5, 10], normandy: [-0.55, 49.3, 0.95], east: [33, 51.5, 17], med: [15, 36, 16], turkey: [32, 39.5, 10],
    atlantic: [-32, 50, 34], north: [22, 64, 14], pacific: [157, 12, 52], japan: [134, 32, 15], asia: [106, 31, 32] };
  function regDef(region) {
    var G = window.WW2GEO, R = G && G.regions ? G.regions[region] : null;
    if (R && R.c && typeof R.span === 'number') { return [R.c[0], R.c[1], R.span]; }
    return REGDEF[region] || REGDEF.europe;
  }
  var MAPC = { base: {}, ink: {}, n: 0 };
  var SEA0 = '#0d252d', SEA1 = '#163d47', LAND0 = '#6b5a3a', LAND1 = '#8a7447', MGILT = '#d4b35e', STEEL = '#8aa3b2';
  function G0() { return window.WW2GEO || null; }
  function projPx(region, lon, lat) {
    var G = G0(), r = null;
    if (G && typeof G.project === 'function') { try { r = G.project(region, lon, lat); } catch (e) { r = null; } }
    if (!r || !isFinite(r[0]) || !isFinite(r[1])) {
      var R = regDef(region);
      if ((region === 'pacific' || region === 'japan' || region === 'asia') && lon < 0) { lon += 360; }
      r = [0.5 + (lon - R[0]) * Math.cos(R[1] * PI / 180) / (R[2] * 2.35), 0.5 - (lat - R[1]) / R[2]];
    }
    return [r[0] * W, r[1] * H];
  }
  function placeOf(key) { var G = G0(); return (G && G.places && typeof key === 'string' && G.places[key]) ? G.places[key] : null; }
  function ptOf(region, v) {
    if (v === null || v === undefined) { return null; }
    if (typeof v === 'string') { var pl = placeOf(v); return pl && pl.ll ? projPx(region, pl.ll[0], pl.ll[1]) : null; }
    if (Object.prototype.toString.call(v) === '[object Array]' && v.length >= 2 && typeof v[0] === 'number') { return projPx(region, v[0], v[1]); }
    if (typeof v === 'object' && v.at !== undefined) { return ptOf(region, v.at); }
    return null;
  }
  /* Turkish casing (i → İ) for Turkish text; names spelled in a foreign alphabet
     (è é ł ó ż …) keep their own capitals: SAINTE-MÈRE-ÉGLISE, BIAŁYSTOK */
  /* Names in their own (non-Turkish) spelling keep plain I in Turkish capitals
     too, as the film's speaker labels do: WASHINGTON, MIDWAY, SAIPAN. */
  var TR_FOREIGN = ['WASHİNGTON', 'MİDWAY', 'DİEPPE', 'SAİNT', 'SAİNTE', 'NAZAİRE', 'VİTH', 'FALAİSE', 'CALAİS', 'VİCHY', 'REİMS',
    'EİNDHOVEN', 'NİJMEGEN', 'KİEL', 'WİLHELMSHAVEN', 'LEİPZİG', 'LİVERPOOL', 'HALİFAX', 'SAİPAN', 'TİNİAN', 'İWO', 'JİMA',
    'BOUGAİNVİLLE', 'KWAJALEİN', 'ENİWETOK', 'DARWİN', 'TAİPEİ', 'CHONGQİNG', 'LASHİO', 'CHİTTAGONG', 'TRONDHEİM', 'LORİENT',
    'ABBEVİLLE', 'REYKJAVİK', 'KRİSTİANSAND', 'BATAVİA', 'CASSİNO', 'ANZİO', 'CORREGİDOR', 'CHİCAGO', 'PELELİU', 'MAKİN',
    'KİSKA', 'MİLNE', 'MEİKTİLA', 'MYİTKYİNA', 'CHİNDWİN', 'İRRAWADDY', 'AUSCHWİTZ', 'BİRKENAU', 'THERESİENSTADT', 'SCHWEİNFURT',
    'DOOLİTTLE', 'GEORGİA', 'MANSİON', 'TEROWİE', 'TRAWNİKİ', 'PONİATOWA', 'CASSİBİLE', 'HİTOKAPPU', 'MALİNTA', 'SURİBACHİ', 'BETİO',
    'CİTADEL', 'BAGRATİON', 'EBEN-EMAEL'];
  var TR_FOREIGN_RE = new RegExp('(^|[^A-ZÇĞİÖŞÜÂÎÛ])(' + TR_FOREIGN.join('|') + ')(?=$|[^A-ZÇĞİÖŞÜÂÎÛ])', 'g');
  function upper(s, lang) {
    s = String(s || '');
    try {
      if (lang === 'tr' && !/[àáäåãèéêëìíïòóõöøùúūüýÿąćęłńśźżčřšžđñœæß]/i.test(s.replace(/[öüÖÜ]/g, ''))) {
        return s.toLocaleUpperCase('tr').replace(TR_FOREIGN_RE, function (m, pre, w) { return pre + w.replace(/İ/g, 'I'); });
      }
      return s.toUpperCase();
    } catch (e) { return s.toUpperCase(); }
  }
  /* personal names on memorials: Turkish capitals only for Turkish-spelled names */
  function upperName(s, lang) {
    s = String(s || '');
    return lang === 'tr' && /[ğışĞŞİ]/.test(s) ? upper(s, lang) : s.toUpperCase();
  }
  function ringPath(g, ring, sx, sy) {
    if (!ring || ring.length < 6) { return; }
    g.moveTo(ring[0] * sx, ring[1] * sy);
    for (var j = 2; j < ring.length; j += 2) { g.lineTo(ring[j] * sx, ring[j + 1] * sy); }
    g.closePath();
  }
  function landPath(g, R) {
    var sx = W / 10000, sy = H / 10000;
    g.beginPath();
    for (var i = 0; i < R.land.length; i++) { ringPath(g, R.land[i], sx, sy); }
  }
  /* static table: sea, grid, land with hatching, lakes, gilt coasts, rivers */
  function mapBase(region, s) {
    var key = region + '@' + s, c = MAPC.base[key];
    if (c) { return c; }
    var G = G0(), R = G && G.regions ? G.regions[region] : null;
    var ox = 150, oy = 70, cw = Math.ceil((W + ox * 2) * s), ch = Math.ceil((H + oy * 2) * s);
    c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    g.setTransform(s, 0, 0, s, ox * s, oy * s);
    var sg = g.createLinearGradient(0, -oy, 0, H + oy);
    sg.addColorStop(0, SEA0); sg.addColorStop(0.5, SEA1); sg.addColorStop(1, SEA0);
    g.fillStyle = sg; g.fillRect(-ox, -oy, W + ox * 2, H + oy * 2);
    /* faint engraved swell lines on the sea */
    g.strokeStyle = 'rgba(160,210,220,0.035)'; g.lineWidth = 1;
    for (var y = -oy; y < H + oy; y += 7) { g.beginPath(); g.moveTo(-ox, y); for (var x = -ox; x <= W + ox; x += 40) { g.lineTo(x, y + Math.sin(x * 0.05 + y) * 1.2); } g.stroke(); }
    /* plotting grid */
    var cell = W / 32;
    for (var gx = -5; gx <= 37; gx++) { g.strokeStyle = gx % 4 ? 'rgba(170,215,225,0.06)' : 'rgba(170,215,225,0.13)'; g.lineWidth = gx % 4 ? 0.7 : 1; g.beginPath(); g.moveTo(gx * cell, -oy); g.lineTo(gx * cell, H + oy); g.stroke(); }
    for (var gy = -3; gy <= 17; gy++) { g.strokeStyle = gy % 4 ? 'rgba(170,215,225,0.06)' : 'rgba(170,215,225,0.13)'; g.lineWidth = gy % 4 ? 0.7 : 1; g.beginPath(); g.moveTo(-ox, gy * cell); g.lineTo(W + ox, gy * cell); g.stroke(); }
    if (R && R.land && R.land.length) {
      /* soft shadow of the land plates on the sea */
      g.save(); g.translate(3, 4); landPath(g, R); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); g.restore();
      landPath(g, R);
      var lg = g.createLinearGradient(0, -oy, W, H + oy);
      lg.addColorStop(0, LAND0); lg.addColorStop(0.5, LAND1); lg.addColorStop(1, LAND0);
      g.fillStyle = lg; g.fill();
      g.save(); landPath(g, R); g.clip();
      /* mottling */
      for (var m = 0; m < 60; m++) { LIB.blob(g, m % 2 ? '#5a4a2e' : '#9a8250', LIB.hash(m * 7 + 1) * W, LIB.hash(m * 13 + 2) * H, 60 + LIB.hash(m * 3) * 140, 40 + LIB.hash(m * 5) * 90, 0.18, 0.1); }
      /* hatching */
      g.strokeStyle = 'rgba(40,30,16,0.16)'; g.lineWidth = 0.8;
      g.beginPath(); for (var h2 = -H - oy * 2; h2 < W + ox * 2; h2 += 6) { g.moveTo(h2 - ox, H + oy); g.lineTo(h2 - ox + H + oy * 2, -oy); } g.stroke();
      /* inner coast shading (emboss) */
      g.strokeStyle = 'rgba(30,22,10,0.35)'; g.lineWidth = 6; landPath(g, R); g.stroke();
      g.restore();
      /* lakes */
      if (R.lakes && R.lakes.length) {
        g.beginPath(); for (var l = 0; l < R.lakes.length; l++) { ringPath(g, R.lakes[l], W / 10000, H / 10000); }
        g.fillStyle = SEA1; g.fill(); g.strokeStyle = 'rgba(212,179,94,0.7)'; g.lineWidth = 0.7; g.stroke();
      }
      /* rivers */
      if (R.rivers && R.rivers.length) {
        g.strokeStyle = 'rgba(138,163,178,0.75)'; g.lineWidth = 0.9; g.lineJoin = 'round'; g.lineCap = 'round';
        g.beginPath();
        for (var rv = 0; rv < R.rivers.length; rv++) { var pts = R.rivers[rv].pts; if (!pts || pts.length < 4) { continue; } g.moveTo(pts[0] * W / 10000, pts[1] * H / 10000); for (var q = 2; q < pts.length; q += 2) { g.lineTo(pts[q] * W / 10000, pts[q + 1] * H / 10000); } }
        g.stroke();
      }
      /* crisp gilt coastline with a faint glow */
      landPath(g, R);
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(212,179,94,0.22)'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = MGILT; g.lineWidth = 1.05; g.stroke();
    }
    MAPC.base[key] = c; MAPC.n++;
    if (MAPC.n > 14) { MAPC.base = {}; MAPC.ink = {}; MAPC.n = 0; MAPC.base[key] = c; }
    return c;
  }
  var INKSTY = { axis: ['#4e0f0b', 0.52, 'rgba(20,3,2,0.42)', 0], aligned: ['#6a3a22', 0.4, 'rgba(40,14,4,0.4)', 1], soviet: ['#8c1a14', 0.36, 'rgba(60,6,4,0.4)', 2], japan: ['#4a0c16', 0.52, 'rgba(20,2,6,0.42)', 0] };
  function inkLayer(region, preset, s) {
    var key = region + '|' + preset + '@' + s, c = MAPC.ink[key];
    if (c) { return c; }
    var G = G0(), P = G && G.control ? G.control[preset] : null, R = G && G.regions ? G.regions[region] : null;
    if (!P || !P.layers) { return null; }
    var ox = 150, oy = 70, cw = Math.ceil((W + ox * 2) * s), ch = Math.ceil((H + oy * 2) * s);
    c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d'), minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0, sx = 0, sy = 0;
    g.setTransform(s, 0, 0, s, ox * s, oy * s);
    for (var li = 0; li < P.layers.length; li++) {
      var Ly = P.layers[li], st = INKSTY[Ly.style] || INKSTY.axis;
      g.save();
      if (R && R.land && R.land.length) { landPath(g, R); g.clip(); }
      g.beginPath();
      for (var ri = 0; ri < (Ly.rings || []).length; ri++) {
        var ring = Ly.rings[ri];
        for (var k = 0; k + 1 < ring.length; k += 2) {
          var pp = projPx(region, ring[k], ring[k + 1]);
          if (k === 0) { g.moveTo(pp[0], pp[1]); } else { g.lineTo(pp[0], pp[1]); }
          if (pp[0] > -150 && pp[0] < W + 150 && pp[1] > -70 && pp[1] < H + 70) { minx = Math.min(minx, pp[0]); maxx = Math.max(maxx, pp[0]); miny = Math.min(miny, pp[1]); maxy = Math.max(maxy, pp[1]); sx += pp[0]; sy += pp[1]; n++; }
        }
        g.closePath();
      }
      g.fillStyle = LIB.rgba(st[0], st[1]); g.fill();
      g.clip();
      g.strokeStyle = st[2]; g.lineWidth = 1.1;
      g.beginPath();
      if (st[3] === 1) { for (var d = -H; d < W + H; d += 9) { for (var e = -70; e < H + 70; e += 9) { g.moveTo(d + e * 0.3, e); g.arc(d + e * 0.3, e, 0.9, 0, TAU); } } }
      else { for (var h = -H - 200; h < W + 200; h += 7) { g.moveTo(h, H + 80); g.lineTo(h + H + 160, -80); if (st[3] === 2) { g.moveTo(h, -80); g.lineTo(h + H + 160, H + 80); } } }
      g.stroke();
      g.restore();
    }
    c.box = n ? [minx, miny, maxx, maxy] : [0, 0, W, H];
    c.cen = n ? [sx / n, sy / n] : [W / 2, H / 2];
    MAPC.ink[key] = c; MAPC.n++;
    return c;
  }
  /* smooth a polyline (Catmull-Rom) and sample it */
  function spline(pts, per) {
    if (pts.length < 2) { return pts.slice(); }
    if (pts.length === 2) { var o = []; for (var s = 0; s <= per; s++) { var f = s / per; o.push([lerp(pts[0][0], pts[1][0], f), lerp(pts[0][1], pts[1][1], f)]); } return o; }
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (var k = 0; k < per; k++) {
        var t = k / per, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }
  function cumLen(pts) { var L = [0]; for (var i = 1; i < pts.length; i++) { L.push(L[i - 1] + Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2))); } return L; }
  var ARROW = { axis: ['#16120f', '#c0392b', '#5a4a40'], allied: ['#d6dcdc', '#3e5566', '#ffffff'], soviet: ['#b3261e', '#3a0a08', '#ff8a6a'] };
  function arrowGeom(pts, grow, wB) {
    var L = cumLen(pts), total = L[L.length - 1];
    if (total < 4 || grow <= 0.01) { return null; }
    var lim = total * clamp(grow, 0, 1), head = Math.min(wB * 2.6, lim * 0.45), body = [], i;
    for (i = 0; i < pts.length && L[i] <= lim - head; i++) { body.push([pts[i][0], pts[i][1], L[i]]); }
    function at(d) { for (var j = 1; j < pts.length; j++) { if (L[j] >= d) { var f = (d - L[j - 1]) / Math.max(1e-6, L[j] - L[j - 1]); return [lerp(pts[j - 1][0], pts[j][0], f), lerp(pts[j - 1][1], pts[j][1], f)]; } } return pts[pts.length - 1]; }
    var hb = at(Math.max(0, lim - head)), tip = at(lim);
    body.push([hb[0], hb[1], lim - head]);
    if (body.length < 2) { body.unshift([pts[0][0], pts[0][1], 0]); }
    var left = [], right = [];
    for (i = 0; i < body.length; i++) {
      var a = body[Math.max(0, i - 1)], b = body[Math.min(body.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / dl, ny = dx / dl, f = body[i][2] / Math.max(1, total), w = wB * (0.38 + 0.62 * Math.min(1, f * 1.6)) * 0.5;
      left.push([body[i][0] + nx * w, body[i][1] + ny * w]); right.push([body[i][0] - nx * w, body[i][1] - ny * w]);
    }
    var hdx = tip[0] - hb[0], hdy = tip[1] - hb[1], hl = Math.sqrt(hdx * hdx + hdy * hdy) || 1, hnx = -hdy / hl, hny = hdx / hl, hw = wB * 1.15;
    return { left: left, right: right, hb: hb, tip: tip, hn: [hnx, hny], hw: hw, total: total };
  }
  function arrowPath(g, A) {
    g.beginPath();
    g.moveTo(A.left[0][0], A.left[0][1]);
    for (var i = 1; i < A.left.length; i++) { g.lineTo(A.left[i][0], A.left[i][1]); }
    g.lineTo(A.hb[0] + A.hn[0] * A.hw, A.hb[1] + A.hn[1] * A.hw);
    g.lineTo(A.tip[0], A.tip[1]);
    g.lineTo(A.hb[0] - A.hn[0] * A.hw, A.hb[1] - A.hn[1] * A.hw);
    for (var j = A.right.length - 1; j >= 0; j--) { g.lineTo(A.right[j][0], A.right[j][1]); }
    g.closePath();
  }
  function drawArrow(g, A, side) {
    var C = ARROW[side] || ARROW.axis;
    g.save(); g.translate(4, 5); arrowPath(g, A); g.fillStyle = 'rgba(0,0,0,0.38)'; g.fill(); g.restore();
    arrowPath(g, A);
    g.fillStyle = C[0]; g.fill();
    g.lineJoin = 'round'; g.strokeStyle = C[1]; g.lineWidth = 1.8; g.stroke();
    g.save(); arrowPath(g, A); g.clip();
    g.strokeStyle = LIB.rgba(C[2], 0.45); g.lineWidth = 2;
    g.beginPath(); g.moveTo(A.left[0][0], A.left[0][1]); for (var i = 1; i < A.left.length; i++) { g.lineTo(A.left[i][0] * 0.8 + A.right[i][0] * 0.2, A.left[i][1] * 0.8 + A.right[i][1] * 0.2); } g.stroke();
    g.restore();
  }
  function resample(pts, n) {
    if (pts.length < 2) { return null; }
    var L = cumLen(pts), T = L[L.length - 1], out = [], j = 1;
    for (var i = 0; i < n; i++) {
      var d = T * i / (n - 1);
      while (j < pts.length - 1 && L[j] < d) { j++; }
      var f = (d - L[j - 1]) / Math.max(1e-6, L[j] - L[j - 1]);
      out.push([lerp(pts[j - 1][0], pts[j][0], f), lerp(pts[j - 1][1], pts[j][1], f)]);
    }
    return out;
  }
  function brassPlate(g, cx, y, text, lang) {
    var f = LIB.font('capsB', 20), tr = 4.5, tw = LIB.measure(g, text, f, tr), w = Math.min(760, tw + 76), h = 44, x = cx - w / 2;
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 4, y + 5, w, h);
    var gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#e8cf8a'); gr.addColorStop(0.45, '#b8913e'); gr.addColorStop(0.55, '#a07a2e'); gr.addColorStop(1, '#6e5220');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,240,200,0.6)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.strokeStyle = 'rgba(60,40,10,0.7)'; g.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
    for (var i = 0; i < 4; i++) { var sx = i % 2 ? x + w - 12 : x + 12, sy = i < 2 ? y + 11 : y + h - 11; g.fillStyle = '#5a4214'; g.beginPath(); g.arc(sx, sy, 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,240,200,0.5)'; g.beginPath(); g.moveTo(sx - 2, sy); g.lineTo(sx + 2, sy); g.stroke(); }
    var fs = 20;
    while (fs > 11 && LIB.measure(g, text, LIB.font('capsB', fs), tr) > w - 60) { fs -= 1; }
    LIB.text(g, text, cx, y + h / 2 + fs * 0.36 + 1, { font: LIB.font('capsB', fs), col: 'rgba(255,240,200,0.55)', align: 'center', track: tr });
    LIB.text(g, text, cx, y + h / 2 + fs * 0.36, { font: LIB.font('capsB', fs), col: '#2e1f08', align: 'center', track: tr });
    g.restore();
    return [x - 6, y - 6, x + w + 6, y + h + 8];
  }
  function compass(g, x, y, r) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(x + 3, y + 4, r * 1.08, 0, TAU); g.fill();
    var gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r * 1.1);
    gr.addColorStop(0, '#f0d890'); gr.addColorStop(0.6, '#b08a3a'); gr.addColorStop(1, '#6a4e1c');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.05, 0, TAU); g.fill();
    g.fillStyle = '#16211f'; g.beginPath(); g.arc(x, y, r * 0.86, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(212,179,94,0.6)'; g.lineWidth = 0.8;
    for (var i = 0; i < 32; i++) { var a = i * TAU / 32, r0 = r * (i % 4 ? 0.78 : 0.7); g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84); g.stroke(); }
    for (var k = 0; k < 8; k++) {
      var an = -PI / 2 + k * PI / 4, len = k % 2 ? r * 0.42 : r * 0.72, wd = k % 2 ? r * 0.08 : r * 0.13;
      for (var sd = 0; sd < 2; sd++) {
        g.fillStyle = sd ? '#e8cf8a' : '#8a6a2a';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an + (sd ? 1 : -1) * PI / 2) * wd, y + Math.sin(an + (sd ? 1 : -1) * PI / 2) * wd); g.lineTo(x + Math.cos(an) * len, y + Math.sin(an) * len); g.closePath(); g.fill();
      }
    }
    g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(x, y - r * 0.72); g.lineTo(x + r * 0.07, y - r * 0.3); g.lineTo(x - r * 0.07, y - r * 0.3); g.closePath(); g.fill();
    LIB.text(g, 'N', x, y - r * 1.12, { font: LIB.font('capsB', r * 0.34), col: '#e8cf8a', align: 'center' });
    g.restore();
    return [x - r * 1.2, y - r * 1.5, x + r * 1.2, y + r * 1.2];
  }
  function scaleBar(g, x, y, region) {
    var R = regDef(region), kmPx = R[2] * 111.2 / H;
    var target = 180 * kmPx, nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000], km = nice[0];
    for (var i = 0; i < nice.length; i++) { if (nice[i] <= target) { km = nice[i]; } }
    var px = km / kmPx, seg = 4;
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 10, y - 28, px + 64, 46);
    for (var s = 0; s < seg; s++) { g.fillStyle = s % 2 ? '#e8dfc8' : '#1a1a18'; g.fillRect(x + px * s / seg, y, px / seg, 7); }
    g.strokeStyle = MGILT; g.lineWidth = 1; g.strokeRect(x, y, px, 7);
    var f = LIB.font('caps', 12);
    LIB.text(g, '0', x, y - 8, { font: f, col: '#e8dfc8', align: 'center' });
    LIB.text(g, String(km / 2), x + px / 2, y - 8, { font: f, col: '#e8dfc8', align: 'center' });
    LIB.text(g, String(km) + ' km', x + px, y - 8, { font: f, col: '#e8dfc8', align: 'left', track: 1 });
    g.restore();
    return [x - 12, y - 30, x + px + 58, y + 18];
  }
  function hit(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }
  function hitAny(r, list) { for (var i = 0; i < list.length; i++) { if (hit(r, list[i])) { return true; } } return false; }
  function labelSprite(txt, font, track, col, s, shadow) {
    var c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = font;
    var w = LIB.measure(g, txt, font, track), m = /(\d+(\.\d+)?)px/.exec(font), px = m ? +m[1] : 14;
    c.width = Math.ceil((w + 10) * s); c.height = Math.ceil(px * 1.7 * s);
    g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0);
    if (shadow) { LIB.text(g, txt, 5 + 1, px * 1.22 + 1.2, { font: font, col: shadow, track: track }); }
    LIB.text(g, txt, 5, px * 1.22, { font: font, col: col, track: track });
    c.lw = w + 10; c.lh = px * 1.7; c.base = px * 1.22; c.px = px;
    return c;
  }
  function planMap(p, env, s) {
    var G = G0(), lang = env.lang, region = REGDEF[p.region] ? p.region : 'europe', i, j;
    var plan = { region: region, arrows: [], markers: [], labels: [], front: null, frontTo: null, stains: [], reserved: [], rivers: [] };
    var SAFE = [70, 50, W - 70, H - 48];
    if (p.title) { plan.title = upper(p.title, lang); }
    /* arrows */
    var arr = Object.prototype.toString.call(p.arrows) === '[object Array]' ? p.arrows : [];
    for (i = 0; i < arr.length; i++) {
      var a = arr[i], from, to, via = [], side = 'axis';
      if (Object.prototype.toString.call(a) === '[object Array]') { from = a[0]; to = a[1]; if (typeof a[2] === 'string') { side = a[2]; } }
      else if (a && typeof a === 'object') { from = a.from; to = a.to; via = a.via || []; if (typeof a.side === 'string') { side = a.side; } }
      var pts = [], p0 = ptOf(region, from), p1 = ptOf(region, to);
      if (!p0 || !p1) { continue; }
      pts.push(p0);
      for (j = 0; j < via.length; j++) { var pv = ptOf(region, via[j]); if (pv) { pts.push(pv); } }
      pts.push(p1);
      if (pts.length === 2) {
        var mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, dx = p1[0] - p0[0], dy = p1[1] - p0[1], bend = (i % 2 ? -1 : 1) * 0.12;
        pts.splice(1, 0, [mx - dy * bend, my + dx * bend]);
      }
      var sp = spline(pts, 12);
      /* stop short of the target marker */
      var L = cumLen(sp), tot = L[L.length - 1];
      var wB = arr.length > 5 ? 11 : 14;
      var trim = Math.min(20, tot * 0.12), Lk = cumLen(sp), keepP = [];
      for (j = 0; j < sp.length; j++) { if (Lk[j] <= tot - trim) { keepP.push(sp[j]); } }
      if (keepP.length >= 2) { sp = keepP; }
      plan.arrows.push({ pts: sp, side: ARROW[side] ? side : 'axis', start: 0.1 + i * (0.4 / Math.max(1, arr.length)), dur: 0.42, wB: wB, len: tot, trim: 0 });
    }
    /* markers + label requests */
    var reqs = [], seen = {};
    function addPlace(v, prio) {
      var isObj = !!v && typeof v === 'object' && Object.prototype.toString.call(v) !== '[object Array]';
      var key = typeof v === 'string' ? v : (isObj && typeof v.at === 'string' ? v.at : null);
      var pl = key ? placeOf(key) : null, pt = ptOf(region, v), txt = null, kind = 'site';
      if (!pt) { return; }
      if (pl) { txt = pl[lang] || pl.en; kind = pl.kind || 'city'; }
      if (isObj && typeof v.t === 'string' && v.t) { txt = v.t; if (!pl) { kind = 'site'; } }
      if (!txt) { return; }
      var id = (key || '') + '|' + Math.round(pt[0]) + ',' + Math.round(pt[1]);
      if (seen[id]) { return; }
      seen[id] = 1;
      reqs.push({ pt: pt, txt: txt, kind: kind, prio: prio, side: isObj && typeof v.side === 'string' ? v.side.toLowerCase() : null });
    }
    var labs = Object.prototype.toString.call(p.labels) === '[object Array]' ? p.labels : [];
    for (i = 0; i < labs.length; i++) { addPlace(labs[i], 10); }
    for (i = 0; i < arr.length; i++) { var aa = arr[i], tgt = Object.prototype.toString.call(aa) === '[object Array]' ? aa[1] : (aa && aa.to); if (typeof tgt === 'string') { addPlace(tgt, 6); } }
    var st = Object.prototype.toString.call(p.stains) === '[object Array]' ? p.stains : [];
    for (i = 0; i < st.length; i++) { var sp2 = ptOf(region, st[i] && st[i].at); if (!sp2) { continue; } var R = regDef(region), km = num(st[i].km, 60); plan.stains.push({ pt: sp2, r: Math.max(12, km / 111.2 / R[2] * H) }); if (typeof st[i].at === 'string') { addPlace(st[i].at, 7); } }
    function frontPts(v) { var o = []; if (Object.prototype.toString.call(v) !== '[object Array]') { return null; } for (var k = 0; k < v.length; k++) { var q = ptOf(region, v[k]); if (q) { o.push(q); } } return o.length >= 2 ? spline(o, 8) : null; }
    plan.front = frontPts(p.front); plan.frontTo = frontPts(p.frontTo);
    if (plan.front && plan.frontTo) { plan.front = resample(plan.front, 40); plan.frontTo = resample(plan.frontTo, 40); }
    /* seas and countries */
    var kinds = [];
    if (p.seas && G && G.places) {
      for (var pk in G.places) { if (G.places.hasOwnProperty(pk) && (G.places[pk].kind === 'sea')) { var sq = ptOf(region, pk); if (sq && sq[0] > 80 && sq[0] < W - 80 && sq[1] > 60 && sq[1] < H - 60) { kinds.push({ pt: sq, txt: G.places[pk][lang] || G.places[pk].en, kind: 'sea', prio: 3 }); } } }
    }
    var cs = Object.prototype.toString.call(p.countries) === '[object Array]' ? p.countries : [];
    for (i = 0; i < cs.length; i++) { var cp = ptOf(region, cs[i]), cpl = placeOf(cs[i]); if (cp && cpl) { kinds.push({ pt: cp, txt: cpl[lang] || cpl.en, kind: 'country', prio: 2 }); } }
    /* reservations: furniture (title plate, compass, scale bar), arrowheads, markers */
    var FURN = [[W / 2 - 400, 0, W / 2 + 400, 90], [W - 190, H - 190, W, H], [0, H - 100, 340, H]], HEADS = [], MARKS = [];
    for (i = 0; i < plan.arrows.length; i++) { var A = plan.arrows[i], tp = A.pts[A.pts.length - 1], tq2 = A.pts[Math.max(0, A.pts.length - 4)], hx = (tp[0] + tq2[0]) / 2, hy = (tp[1] + tq2[1]) / 2, hr = A.wB * 1.35; HEADS.push([Math.min(tp[0], hx) - hr, Math.min(tp[1], hy) - hr, Math.max(tp[0], hx) + hr, Math.max(tp[1], hy) + hr]); }
    for (i = 0; i < reqs.length; i++) { var mp = reqs[i].pt; if (reqs[i].kind !== 'sea' && reqs[i].kind !== 'region' && reqs[i].kind !== 'country') { plan.markers.push(reqs[i]); MARKS.push({ box: [mp[0] - 7, mp[1] - 7, mp[0] + 7, mp[1] + 7], r: reqs[i] }); } }
    plan.reserved = FURN.concat(HEADS); for (i = 0; i < MARKS.length; i++) { plan.reserved.push(MARKS[i].box); }
    plan.dropped = [];
    /* labels: explicit ones (prio 10) are never dropped; auto-labels may be */
    var placed = [], tmp = document.createElement('canvas').getContext('2d');
    reqs.sort(function (x, y) { return y.prio - x.prio; });
    var all = reqs.concat(kinds);
    var DIRS = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] };
    var ORDER = ['e', 'w', 's', 'n', 'ne', 'nw', 'se', 'sw'], RINGS = [8, 18, 30, 50, 70, 95];
    function boxDist(bx, pt) { var ddx = Math.max(bx[0] - pt[0], 0, pt[0] - bx[2]), ddy = Math.max(bx[1] - pt[1], 0, pt[1] - bx[3]); return Math.sqrt(ddx * ddx + ddy * ddy); }
    function styleOf(r, small) {
      var k2 = r.kind, cap = k2 === 'capital';
      if (k2 === 'sea') { return { font: LIB.font('serifI', small ? 14 : 17), track: 1, col: 'rgba(170,215,225,0.8)', shadow: null, txt: r.txt }; }
      if (k2 === 'country') { return { font: LIB.font('capsL', small ? 18 : 26), track: small ? 7 : 12, col: 'rgba(240,226,190,0.3)', shadow: null, txt: upper(r.txt, lang) }; }
      if (k2 === 'region') { return { font: LIB.font('caps', small ? 12 : 15), track: small ? 4 : 6, col: 'rgba(240,226,190,0.55)', shadow: 'rgba(0,0,0,0.75)', txt: upper(r.txt, lang) }; }
      return { font: LIB.font(cap ? 'capsB' : 'capsS', small ? 12 : (cap ? 16 : 14)), track: small ? 1.6 : (cap ? 3 : 2.2), col: cap ? '#f6ecd2' : '#ece0c2', shadow: 'rgba(0,0,0,0.75)', txt: upper(r.txt, lang) };
    }
    function candsFor(r, w, hh, big) {
      var out = [], order = ORDER.slice(), rg, d, o;
      if (big) { out.push([0, 0], [0, -hh], [0, hh], [-w * 0.3, 0], [w * 0.3, 0], [0, -hh * 2], [0, hh * 2]); }
      if (r.side && DIRS[r.side]) { order.splice(order.indexOf(r.side), 1); order.unshift(r.side); for (rg = 0; rg < RINGS.length; rg++) { out.push(candAt(r.side, RINGS[rg], w, hh)); } }
      for (rg = 0; rg < RINGS.length; rg++) { for (d = 0; d < order.length; d++) { o = candAt(order[d], RINGS[rg], w, hh); out.push(o); } }
      return out;
    }
    function candAt(dn, o, w, hh) {
      var D2 = DIRS[dn];
      if (!D2[1]) { return [D2[0] * (o + w / 2), -hh * 0.1]; }
      if (!D2[0]) { return [0, D2[1] * (o + hh * 0.55)]; }
      return [D2[0] * (o * 0.75 + w / 2 - 4), D2[1] * (o * 0.75 + hh * 0.6)];
    }
    function fits(box, r, mode, big) {
      if (box[0] < SAFE[0] || box[2] > SAFE[2] || box[1] < SAFE[1] || box[3] > SAFE[3]) { return false; }
      if (hitAny(box, placed) || hitAny(box, FURN)) { return false; }
      if (big) { return mode >= 1 || !hitAny(box, HEADS); }
      if (mode < 1 && hitAny(box, HEADS)) { return false; }
      if (mode < 2) {
        var own = boxDist(box, r.pt);
        for (var m = 0; m < MARKS.length; m++) {
          if (MARKS[m].r === r) { continue; }
          if (hit(box, MARKS[m].box)) { return false; }
          if (own > 4 && boxDist(box, MARKS[m].r.pt) < own) { return false; }
        }
      }
      return true;
    }
    function tryPlace(r, small, maxMode, big) {
      var st = styleOf(r, small); tmp.font = st.font;
      var w = LIB.measure(tmp, st.txt, st.font, st.track) + 10, hpx = /(\d+(\.\d+)?)px/.exec(st.font), hh = (hpx ? +hpx[1] : 14) * 1.25;
      var cand = candsFor(r, w, hh, big);
      for (var mode = 0; mode <= maxMode; mode++) {
        for (var c = 0; c < cand.length; c++) {
          var cx = r.pt[0] + cand[c][0], cy = r.pt[1] + cand[c][1], box = [cx - w / 2, cy - hh / 2, cx + w / 2, cy + hh / 2];
          if (fits(box, r, mode, big)) { return { box: box, st: st }; }
        }
      }
      return null;
    }
    function overlapArea(a, b) { return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])); }
    function leastOverlap(r, big) {
      var st = styleOf(r, true); tmp.font = st.font;
      var w = LIB.measure(tmp, st.txt, st.font, st.track) + 10, hpx = /(\d+(\.\d+)?)px/.exec(st.font), hh = (hpx ? +hpx[1] : 12) * 1.25;
      var cand = candsFor(r, w, hh, big), best = null, bestS = 1e18;
      for (var c = 0; c < cand.length; c++) {
        var cx = clamp(r.pt[0] + cand[c][0], SAFE[0] + w / 2, SAFE[2] - w / 2), cy = clamp(r.pt[1] + cand[c][1], SAFE[1] + hh / 2, SAFE[3] - hh / 2);
        var box = [cx - w / 2, cy - hh / 2, cx + w / 2, cy + hh / 2], sc = c * 0.01, q;
        for (q = 0; q < placed.length; q++) { sc += overlapArea(box, placed[q]) * 10; }
        for (q = 0; q < FURN.length; q++) { sc += overlapArea(box, FURN[q]) * 100; }
        if (sc < bestS) { bestS = sc; best = { box: box, st: st }; }
      }
      return best;
    }
    for (i = 0; i < all.length; i++) {
      var r = all[i], big = r.kind === 'sea' || r.kind === 'country' || r.kind === 'region', explicit = r.prio >= 10;
      var got = tryPlace(r, false, explicit ? 2 : 0, big);
      if (!got && explicit) { got = tryPlace(r, true, 2, big); }
      if (!got && explicit) { got = leastOverlap(r, big); }
      if (!got) { plan.dropped.push(r.txt); continue; }
      placed.push(got.box);
      var gb = [got.box[0] + 5, got.box[1] + 2, got.box[2] - 5, got.box[3] - 2], lead = !big && boxDist(gb, r.pt) > 16;
      plan.labels.push({ box: got.box, txt: got.st.txt, font: got.st.font, track: got.st.track, col: got.st.col, shadow: got.st.shadow, kind: r.kind, order: plan.labels.length, spr: null, pt: big ? null : r.pt, lead: lead, explicit: explicit });
    }
    /* river labels slide along their river or are dropped */
    var rv = Object.prototype.toString.call(p.rivers) === '[object Array]' ? p.rivers : [];
    var RG = G && G.regions ? G.regions[region] : null;
    for (i = 0; i < rv.length; i++) {
      var rk = rv[i], names = G && G.rivers ? G.rivers[rk] : null, lines = [];
      if (!RG || !RG.rivers) { break; }
      for (j = 0; j < RG.rivers.length; j++) { if (RG.rivers[j].k === rk) { lines.push(RG.rivers[j].pts); } }
      if (!lines.length) { continue; }
      plan.rivers.push(lines);
      var rtxt = names ? (names[lang] || names.en) : rk;
      tmp.font = LIB.font('serifI', 15);
      var rw = LIB.measure(tmp, rtxt, LIB.font('serifI', 15), 1) + 8, placedR = false;
      lines.sort(function (x, y) { return y.length - x.length; });
      for (var li = 0; li < lines.length && !placedR; li++) {
        var pl2 = lines[li], npt = pl2.length / 2;
        var fr = [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85];
        for (var fi = 0; fi < fr.length && !placedR; fi++) {
          var idx = Math.floor(npt * fr[fi]), i0 = Math.max(0, idx - 3), i1 = Math.min(npt - 1, idx + 3);
          var x0 = pl2[i0 * 2] * W / 10000, y0 = pl2[i0 * 2 + 1] * H / 10000, x1 = pl2[i1 * 2] * W / 10000, y1 = pl2[i1 * 2 + 1] * H / 10000;
          var mx2 = (x0 + x1) / 2, my2 = (y0 + y1) / 2, ang = Math.atan2(y1 - y0, x1 - x0);
          if (ang > PI / 2) { ang -= PI; } if (ang < -PI / 2) { ang += PI; }
          var ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang)), bw2 = rw * ca + 18 * sa, bh2 = rw * sa + 18 * ca;
          var box2 = [mx2 - bw2 / 2, my2 - bh2 / 2, mx2 + bw2 / 2, my2 + bh2 / 2];
          if (box2[0] < SAFE[0] || box2[2] > SAFE[2] || box2[1] < SAFE[1] || box2[3] > SAFE[3]) { continue; }
          if (hitAny(box2, placed) || hitAny(box2, plan.reserved)) { continue; }
          placed.push(box2);
          plan.labels.push({ box: box2, txt: rtxt, font: LIB.font('serifI', 15), track: 1, col: 'rgba(170,200,215,0.95)', shadow: 'rgba(0,0,0,0.7)', kind: 'river', ang: ang, cx: mx2, cy: my2, order: plan.labels.length, spr: null });
          placedR = true;
        }
      }
    }
    return plan;
  }
  CORE.map = function (g, t, p, env) {
    var time = env.time, region = REGDEF[p.region] ? p.region : 'europe', G = G0();
    var s = Math.ceil(clamp(env.cam.z * (g.getTransform ? Math.abs(g.getTransform().a) / env.cam.z : 1), 0.5, 3) * 4) / 4;
    var plan = cached(env, 'plan', function () { return planMap(p, env, s); });
    /* the table */
    bg(g, '#0a1a1f');
    var base = mapBase(region, s);
    g.drawImage(base, -150, -70, W + 300, H + 140);
    if (!G || !G.regions || !G.regions[region]) {
      LIB.text(g, '', 0, 0, {});
    }
    /* occupation ink spreading outward; inkTo dissolves in */
    var ink = typeof p.ink === 'string' ? inkLayer(region, p.ink, s) : null, inkTo = typeof p.inkTo === 'string' ? inkLayer(region, p.inkTo, s) : null;
    function drawInk(c, a, grow) {
      if (!c || a <= 0.01) { return; }
      var b = c.box, cx = c.cen[0], cy = c.cen[1], R = Math.max(Math.abs(b[0] - cx), Math.abs(b[2] - cx)) + Math.max(Math.abs(b[1] - cy), Math.abs(b[3] - cy));
      if (grow >= 1) { g.save(); g.globalAlpha *= a; g.drawImage(c, -150, -70, W + 300, H + 140); g.restore(); return; }
      var steps = [[1.0, 0.45], [0.94, 0.3], [0.87, 0.25]];
      for (var st = 0; st < steps.length; st++) {
        g.save(); g.globalAlpha *= a * steps[st][1];
        g.beginPath(); g.arc(cx, cy, Math.max(1, R * grow * 1.15 * steps[st][0]), 0, TAU); g.clip();
        g.drawImage(c, -150, -70, W + 300, H + 140);
        g.restore();
      }
    }
    if (ink) {
      var gr = ease(smooth01(0.04, 0.5, t));
      drawInk(ink, inkTo ? 1 - smooth01(0.45, 0.8, t) : 1, gr);
      if (inkTo) { drawInk(inkTo, smooth01(0.45, 0.8, t), 1); }
    } else if (inkTo) { drawInk(inkTo, smooth01(0.1, 0.5, t), ease(smooth01(0.1, 0.6, t))); }
    /* highlighted rivers */
    if (plan.rivers.length) {
      g.save(); g.strokeStyle = 'rgba(160,200,220,0.9)'; g.lineWidth = 1.8; g.lineJoin = 'round';
      for (var ri = 0; ri < plan.rivers.length; ri++) { for (var rl = 0; rl < plan.rivers[ri].length; rl++) { var rp = plan.rivers[ri][rl]; g.beginPath(); g.moveTo(rp[0] * W / 10000, rp[1] * H / 10000); for (var q = 2; q < rp.length; q += 2) { g.lineTo(rp[q] * W / 10000, rp[q + 1] * H / 10000); } g.stroke(); } }
      g.restore();
    }
    /* encirclements: a closing ring */
    for (var si = 0; si < plan.stains.length; si++) {
      var S2 = plan.stains[si], cl = ease(smooth01(0.25, 0.7, t)), sr = S2.r * (1.25 - 0.25 * cl);
      g.save();
      if (cl > 0.98) { var pul = 0.5 + 0.5 * Math.sin(time * 3); g.fillStyle = 'rgba(140,43,34,' + (0.22 + 0.08 * pul) + ')'; g.beginPath(); g.arc(S2.pt[0], S2.pt[1], sr, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.arc(S2.pt[0] + 2, S2.pt[1] + 3, sr, -PI / 2 - PI * cl, -PI / 2 + PI * cl); g.stroke();
      g.strokeStyle = '#b3261e'; g.lineWidth = 6;
      g.beginPath(); g.arc(S2.pt[0], S2.pt[1], sr, -PI / 2 - PI * cl, -PI / 2 + PI * cl); g.stroke();
      g.strokeStyle = 'rgba(255,190,160,0.5)'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(S2.pt[0], S2.pt[1], sr - 2, -PI / 2 - PI * cl, -PI / 2 + PI * cl); g.stroke();
      g.restore();
    }
    /* the front: a moving line of front pins */
    if (plan.front) {
      var fp = plan.front, fq = plan.frontTo, mv = fq ? ease(smooth01(0.3, 0.85, t)) : 0, n = fp.length, cur = [];
      for (var k = 0; k < n; k++) { cur.push(fq ? [lerp(fp[k][0], fq[k][0], mv), lerp(fp[k][1], fq[k][1], mv)] : fp[k]); }
      var fa = smooth01(0.02, 0.2, t);
      g.save(); g.globalAlpha *= fa;
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 4; g.setLineDash([9, 6]);
      g.beginPath(); g.moveTo(cur[0][0] + 2, cur[0][1] + 3); for (k = 1; k < n; k++) { g.lineTo(cur[k][0] + 2, cur[k][1] + 3); } g.stroke();
      g.strokeStyle = '#1a1412'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(cur[0][0], cur[0][1]); for (k = 1; k < n; k++) { g.lineTo(cur[k][0], cur[k][1]); } g.stroke();
      g.setLineDash([]);
      var Lc = cumLen(cur), tot = Lc[Lc.length - 1], np = Math.max(2, Math.round(tot / 34));
      for (var pi = 0; pi <= np; pi++) {
        var d = tot * pi / np, j = 1; while (j < cur.length - 1 && Lc[j] < d) { j++; }
        var f = (d - Lc[j - 1]) / Math.max(1e-6, Lc[j] - Lc[j - 1]), px = lerp(cur[j - 1][0], cur[j][0], f), py = lerp(cur[j - 1][1], cur[j][1], f);
        g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(px + 2, py + 3, 4.5, 0, TAU); g.fill();
        g.fillStyle = pi % 2 ? '#c0392b' : '#e8dcc0'; g.beginPath(); g.arc(px, py, 4.2, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(px - 1.3, py - 1.3, 1.3, 0, TAU); g.fill();
      }
      g.restore();
    }
    /* markers */
    for (var mi = 0; mi < plan.markers.length; mi++) {
      var M = plan.markers[mi], mx = M.pt[0], my = M.pt[1], ma = smooth01(0.02 + mi * 0.02, 0.15 + mi * 0.02, t);
      if (ma <= 0) { continue; }
      g.save(); g.globalAlpha *= ma;
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(mx + 1.5, my + 2, 5.5, 0, TAU); g.fill();
      if (M.kind === 'capital') { g.fillStyle = '#1a1612'; g.beginPath(); g.arc(mx, my, 6, 0, TAU); g.fill(); g.strokeStyle = MGILT; g.lineWidth = 1.8; g.beginPath(); g.arc(mx, my, 6, 0, TAU); g.stroke(); g.fillStyle = MGILT; g.beginPath(); g.arc(mx, my, 2.2, 0, TAU); g.fill(); }
      else if (M.kind === 'site' || M.kind === 'town') { g.fillStyle = '#c0392b'; g.beginPath(); g.arc(mx, my - 5, 4, 0, TAU); g.fill(); g.strokeStyle = '#1a1612'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(mx, my - 1); g.lineTo(mx, my + 3); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(mx - 1.2, my - 6.2, 1.2, 0, TAU); g.fill(); }
      else if (M.kind === 'port') { g.fillStyle = '#1a1612'; g.fillRect(mx - 4.5, my - 4.5, 9, 9); g.strokeStyle = MGILT; g.lineWidth = 1.4; g.strokeRect(mx - 4.5, my - 4.5, 9, 9); }
      else if (M.kind === 'island') { g.fillStyle = '#1a1612'; g.beginPath(); g.moveTo(mx, my - 6); g.lineTo(mx + 6, my); g.lineTo(mx, my + 6); g.lineTo(mx - 6, my); g.closePath(); g.fill(); g.strokeStyle = MGILT; g.lineWidth = 1.3; g.stroke(); }
      else { g.fillStyle = '#e8dcc0'; g.beginPath(); g.arc(mx, my, 4.2, 0, TAU); g.fill(); g.strokeStyle = '#1a1612'; g.lineWidth = 1.6; g.stroke(); }
      g.restore();
    }
    /* arrows grow along their paths */
    for (var ai = 0; ai < plan.arrows.length; ai++) {
      var A = plan.arrows[ai], grow = ease(smooth01(A.start, A.start + A.dur, t));
      var trimmed = A.pts;
      if (A.trim > 0) { var Lz = cumLen(A.pts), keep = []; for (var z = 0; z < A.pts.length; z++) { if (Lz[z] <= Lz[Lz.length - 1] - A.trim) { keep.push(A.pts[z]); } } if (keep.length >= 2) { trimmed = keep; } }
      var AG = arrowGeom(trimmed, grow, A.wB);
      if (AG) { drawArrow(g, AG, A.side); }
    }
    /* labels (sprites, faded in in order) */
    var ls = Math.ceil(s * 1.1 * 4) / 4;
    for (var la = 0; la < plan.labels.length; la++) {
      var Lb = plan.labels[la], lA = smooth01(0.06 + Lb.order * 0.018, 0.2 + Lb.order * 0.018, t);
      if (lA <= 0) { continue; }
      if (!Lb.spr || Lb.sprS !== ls) { Lb.spr = labelSprite(Lb.txt, Lb.font, Lb.track, Lb.col, ls, Lb.shadow); Lb.sprS = ls; }
      var sp = Lb.spr;
      g.save(); g.globalAlpha *= lA;
      if (Lb.lead && Lb.pt) {
        var lbx = clamp(Lb.pt[0], Lb.box[0] + 4, Lb.box[2] - 4), lby = clamp(Lb.pt[1], Lb.box[1] + 3, Lb.box[3] - 3);
        var ldx = lbx - Lb.pt[0], ldy = lby - Lb.pt[1], ldl = Math.sqrt(ldx * ldx + ldy * ldy) || 1;
        g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(Lb.pt[0] + ldx / ldl * 8, Lb.pt[1] + ldy / ldl * 8); g.lineTo(lbx - ldx / ldl * 3, lby - ldy / ldl * 3); g.stroke();
        g.strokeStyle = 'rgba(236,222,186,0.62)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(Lb.pt[0] + ldx / ldl * 8, Lb.pt[1] + ldy / ldl * 8); g.lineTo(lbx - ldx / ldl * 3, lby - ldy / ldl * 3); g.stroke();
      }
      if (Lb.kind === 'river') { g.translate(Lb.cx, Lb.cy); g.rotate(Lb.ang); g.drawImage(sp, -sp.lw / 2, -sp.base + sp.px * 0.35, sp.lw, sp.lh); }
      else { var bx = (Lb.box[0] + Lb.box[2]) / 2, by = (Lb.box[1] + Lb.box[3]) / 2; g.drawImage(sp, bx - sp.lw / 2, by - sp.base + sp.px * 0.36, sp.lw, sp.lh); }
      g.restore();
    }
    /* brass furniture fixed to the frame (not the camera), 28 px safe margin */
    var M = g.getTransform ? g.getTransform() : null;
    g.save();
    if (M && env.cam && env.cam.z) {
      var z = env.cam.z, rs = M.a / z;
      g.setTransform(rs, 0, 0, rs, M.e - rs * W / 2 + (W / 2 + env.cam.x) * rs * z, M.f - rs * H / 2 + (H / 2 + env.cam.y) * rs * z);
    }
    if (plan.title) {
      var capR = 0;
      if (env.cap) { var ctx0 = document.createElement('canvas').getContext('2d'); capR = 34 + LIB.measure(ctx0, env.cap, LIB.font('monoB', 17), 1.5) + 48 + 16; }
      var pw = LIB.measure(g, plan.title, LIB.font('capsB', 20), 4.5) + 76, pcx = W / 2;
      if (capR && pcx - Math.min(760, pw) / 2 < capR) { pcx = Math.min(W - 28 - Math.min(760, pw) / 2, capR + Math.min(760, pw) / 2); }
      brassPlate(g, pcx, 28, plan.title, env.lang);
    }
    compass(g, W - 28 - 48, H - 28 - 48, 38);
    scaleBar(g, 38, H - 40, region);
    g.restore();
    /* the hanging lamp: warm pool of light, darker edges (one cached overlay) */
    layer(g, env, 'lamp', function (g) {
      var lp = g.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.5, 820);
      lp.addColorStop(0, 'rgba(255,226,168,0.16)'); lp.addColorStop(0.45, 'rgba(255,226,168,0.05)'); lp.addColorStop(1, 'rgba(255,226,168,0)');
      g.fillStyle = lp; g.fillRect(-170, -100, W + 340, H + 200);
      var dk = g.createRadialGradient(W * 0.5, H * 0.45, 380, W * 0.5, H * 0.5, 900);
      dk.addColorStop(0, 'rgba(4,10,12,0)'); dk.addColorStop(1, 'rgba(4,10,12,0.62)');
      g.fillStyle = dk; g.fillRect(-170, -100, W + 340, H + 200);
    });
    LIB.dust(g, 300, 0, 700, H, { t: time, n: 18, col: '#ffe2a8', a: 0.14 });
  };
  CORE.map.mood = function () { return 'warroom'; };
  /* diagnostics: the label plan of one map shot → { placed: [txt (* = leader line)], dropped: [txt] } */
  CINEMA._mapLabels = function (key, idx, lang) {
    try {
      var film = buildFilm(key, lang, ''), sh = film && film.shots[idx];
      if (!sh || sh.s !== 'map') { return null; }
      var plan = planMap(sh.p || {}, { lang: film.lang }, 1), out = { placed: [], dropped: plan.dropped || [] };
      for (var i = 0; i < plan.labels.length; i++) { out.placed.push(plan.labels[i].txt + (plan.labels[i].lead ? '*' : '')); }
      return out;
    } catch (e) { return { error: String(e && e.message) }; }
  };
  CORE.map.cam = 'push';

  /* ---------------------------------------------------------- start-up --- */
  mergeScenes();
  CINEMA.CORE_NAMES = CORE_NAMES;
  try { setTimeout(function () { try { loadFonts(); } catch (e) { /* ignore */ } }, 0); } catch (e) { /* ignore */ }
})();
