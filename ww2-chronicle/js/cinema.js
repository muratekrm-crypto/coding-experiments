/* ============================================================
   THE CINEMA v2 — premium period engine for the month films.
   Look defined in CINEMA-STYLE.md: twenty WWII animation
   references distilled into twelve rules — film-print post
   (gate, weave, silver grain, dust, iris), duotone grading,
   animation on twos, multiplane depth, drawn fire and smoke,
   parchment briefing maps, period silhouette libraries.
   API unchanged: films in window.WW2FILMS, CINEMA.play/close/seek.
   No hateful symbols are ever drawn; banners stay abstract.
   ============================================================ */
(function () {
  'use strict';

  var W = 960, H = 540;

  /* ---------- rng & math ---------- */
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function seedFrom(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function makeR(seed) {
    var f = mulberry(seed), arr = new Float32Array(1024);
    for (var i = 0; i < 1024; i++) arr[i] = f();
    return function (i) { return arr[((i | 0) % 1024 + 1024) % 1024]; };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }

  /* clocks: NOW smooth seconds, NOWQ stepped at 12 fps (animation on twos) */
  var NOW = 0, NOWQ = 0;
  function setClock(t) { NOW = t; NOWQ = Math.floor(t * 12) / 12; }
  function Q(x) { return Math.floor(x * 12) / 12; }

  /* ---------- palette ---------- */
  var IVORY = '#efe3c2', CRIM = '#8e2b1d', INKB = '#0a0b10';

  /* ---------- offscreen sprite cache (per shot) ---------- */
  function sprite(S, key, w, h, fn) {
    if (S[key]) return S[key];
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    S[key] = c;
    return c;
  }

  /* full-frame filter support (grading) */
  var FILTER_OK = (function () {
    try {
      var c = document.createElement('canvas').getContext('2d');
      c.filter = 'sepia(0.5)';
      return c.filter.indexOf('sepia') >= 0;
    } catch (e) { return false; }
  })();

  /* ---------- atmosphere ---------- */
  function sky2(ctx, mode) {
    var g = ctx.createLinearGradient(0, 0, 0, H), s;
    if (mode === 'red')        s = [['#4a1013', 0], ['#2c0c10', .45], ['#120709', 1]];
    else if (mode === 'dawn')  s = [['#1e0f18', 0], ['#54201a', .45], ['#a5562a', .8], ['#241010', 1]];
    else if (mode === 'dusk')  s = [['#241318', 0], ['#141019', .55], ['#0a090f', 1]];
    else if (mode === 'day')   s = [['#363c4a', 0], ['#242836', .62], ['#161923', 1]];
    else                       s = [['#0c1019', 0], ['#090b12', .6], ['#06070c', 1]];
    s.forEach(function (p) { g.addColorStop(p[1], p[0]); });
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function stars2(ctx, R, n, a) {
    for (var i = 0; i < n; i++) {
      var tw = .5 + .5 * Math.sin(NOWQ * 3 + R(i + 300) * 9);
      ctx.fillStyle = 'rgba(235,228,205,' + ((a || .5) * (0.4 + 0.6 * tw) * R(i + 200)) + ')';
      var x = R(i) * W, y = R(i + 90) * H * .46, s = R(i + 180) * 1.5 + .4;
      ctx.fillRect(x, y, s, s);
    }
  }
  function moon2(ctx, x, y, r) {
    var g = ctx.createRadialGradient(x, y, r * .3, x, y, r * 4);
    g.addColorStop(0, 'rgba(238,230,203,.55)'); g.addColorStop(.3, 'rgba(238,230,203,.14)'); g.addColorStop(1, 'rgba(238,230,203,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ece2c4'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(180,170,146,.5)';
    ctx.beginPath(); ctx.arc(x - r * .3, y - r * .2, r * .22, 0, 7); ctx.arc(x + r * .25, y + r * .3, r * .15, 0, 7); ctx.fill();
  }
  function glow(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  /* painterly cloud bank: pre-rendered cluster sprites drifting */
  function cloudSprite(S, key, R, w, h, tint, lit) {
    return sprite(S, key, w, h, function (c) {
      for (var i = 0; i < 16; i++) {
        var cx = w * .5 + (R(i + 20) - .5) * w * .8;
        var cy = h * .62 + (R(i + 50) - .5) * h * .5;
        var cr = (h * .2) + R(i + 80) * h * .3;
        var g = c.createRadialGradient(cx, cy - cr * .4, cr * .1, cx, cy, cr);
        g.addColorStop(0, 'rgba(' + lit + ',.30)');
        g.addColorStop(.55, 'rgba(' + tint + ',.22)');
        g.addColorStop(1, 'rgba(' + tint + ',0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(cx, cy, cr, 0, 7); c.fill();
      }
    });
  }
  function cloudLayer(ctx, S, R, y, scale, speed, tint, lit, key) {
    var sp = cloudSprite(S, key || ('cl' + y + scale), R, 420, 150, tint, lit);
    for (var i = 0; i < 3; i++) {
      var x = ((NOW * speed + i * .37 + R(i + 7) * .2) % 1.4) * (W + 500) - 480;
      ctx.drawImage(sp, x, y + (i % 2) * 14, 420 * scale, 150 * scale);
    }
  }
  function haze(ctx, y0, y1, rgb, a) {
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(' + rgb + ',0)');
    g.addColorStop(1, 'rgba(' + rgb + ',' + a + ')');
    ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
  }

  /* ---------- fire, smoke, embers, ash ---------- */
  function flames(ctx, x, y, w, seed, hgt) {
    var R = makeR(seed | 0);
    var n = Math.max(3, Math.round(w / 22));
    glow(ctx, x + w / 2, y - 6, w * 1.1, '210,110,30', .30 + .06 * Math.sin(NOWQ * 21));
    for (var i = 0; i < n; i++) {
      var fx = x + (i + .5) * (w / n);
      var fh = (hgt || 34) * (0.55 + R(i) * .7) * (0.75 + 0.25 * Math.sin(NOWQ * 19 + i * 2.7 + R(i + 9) * 9));
      var sway = Math.sin(NOWQ * 13 + i * 1.9) * fh * .16;
      var grd = ctx.createLinearGradient(fx, y, fx, y - fh);
      grd.addColorStop(0, 'rgba(255,214,140,.95)');
      grd.addColorStop(.45, 'rgba(255,140,50,.85)');
      grd.addColorStop(1, 'rgba(150,40,16,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(fx - 7, y);
      ctx.quadraticCurveTo(fx - 8, y - fh * .45, fx + sway, y - fh);
      ctx.quadraticCurveTo(fx + 8, y - fh * .45, fx + 7, y);
      ctx.closePath(); ctx.fill();
    }
  }
  function embers(ctx, x, y, w, n, R, riseH) {
    for (var i = 0; i < n; i++) {
      var ph = (NOW * (.12 + R(i) * .12) + R(i + 40)) % 1;
      var ex = x + R(i + 80) * w + Math.sin(NOW * 1.3 + i) * 14 * ph;
      var ey = y - ph * (riseH || 190);
      var a = (1 - ph) * (0.5 + 0.5 * Math.sin(NOWQ * 17 + i * 3));
      ctx.fillStyle = 'rgba(255,' + (150 + ((i * 37) % 60)) + ',70,' + (a * .85) + ')';
      ctx.fillRect(ex, ey, 2, 2);
    }
  }
  function ashFall(ctx, R, n, tint) {
    for (var i = 0; i < n; i++) {
      var sp = 26 + R(i) * 30;
      var x = (R(i + 31) * (W + 80) - 40 + Math.sin(NOW * .8 + i) * 26) % (W + 80);
      var y = (R(i + 61) * H + NOW * sp) % H;
      ctx.fillStyle = 'rgba(' + (tint || '188,182,170') + ',' + (.14 + R(i + 91) * .2) + ')';
      ctx.fillRect(x, y, 1.7, 1.7);
    }
  }
  function smokePlume(ctx, x, y, seed, big, lean) {
    var R = makeR(seed | 0);
    for (var i = 0; i < 8; i++) {
      var ph = ((NOW * .05 + i / 8 + R(i) * .1) % 1);
      var py = y - ph * (big ? 260 : 150);
      var px = x + (lean || 0) * ph * 90 + Math.sin(NOWQ * 1.6 + i * 1.8 + R(i + 5) * 6) * (8 + ph * 26);
      var pr = (big ? 16 : 9) + ph * (big ? 46 : 26);
      var g = ctx.createRadialGradient(px, py, pr * .2, px, py, pr);
      var al = (1 - ph) * (big ? .34 : .26);
      g.addColorStop(0, 'rgba(70,62,58,' + al + ')');
      g.addColorStop(1, 'rgba(70,62,58,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
    }
  }

  /* ---------- water ---------- */
  function seaLayers(ctx, horizon, tone, glitterX, glitterRGB) {
    var g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, tone[0]); g.addColorStop(1, tone[1]);
    ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
    for (var l = 0; l < 3; l++) {
      var y0 = horizon + 14 + l * ((H - horizon) / 3.4);
      ctx.fillStyle = 'rgba(6,9,15,' + (.18 + l * .1) + ')';
      ctx.beginPath(); ctx.moveTo(-20, y0 + 22);
      for (var x = -20; x <= W + 20; x += 34) {
        var yy = y0 + Math.sin(x * .015 + NOW * (0.7 + l * .3) + l * 2) * (2.5 + l * 2);
        ctx.lineTo(x, yy);
      }
      ctx.lineTo(W + 20, H + 20); ctx.lineTo(-20, H + 20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(205,214,226,' + (.10 - l * .02) + ')'; ctx.lineWidth = 1.2;
      for (var fx = ((NOW * 22) % 90) - 90; fx < W; fx += 90) {
        var fy = y0 + Math.sin(fx * .015 + NOW * (0.7 + l * .3) + l * 2) * (2.5 + l * 2);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 18 + l * 8, fy); ctx.stroke();
      }
    }
    if (glitterX != null) {
      for (var i = 0; i < 26; i++) {
        var gy = horizon + 8 + ((i * 37) % (H - horizon - 20));
        var sway = Math.sin(NOWQ * 6 + i * 2.4);
        if (sway < .1) continue;
        var gw = 6 + (i % 4) * 5, spread = (gy - horizon) * .55;
        ctx.fillStyle = 'rgba(' + (glitterRGB || '230,216,180') + ',' + (.22 * sway) + ')';
        ctx.fillRect(glitterX + Math.sin(i * 7.3) * spread - gw / 2, gy, gw, 1.6);
      }
    }
  }
  function splash(ctx, x, baseY, ph, big) {
    /* shell splash water column: rise then collapse */
    if (ph <= 0 || ph >= 1) return;
    var up = ph < .45 ? easeOut(ph / .45) : 1 - (ph - .45) / .55;
    var h = (big ? 70 : 44) * up, w = (big ? 13 : 9) * (1 + ph * .8);
    var g = ctx.createLinearGradient(x, baseY, x, baseY - h);
    g.addColorStop(0, 'rgba(208,220,232,.55)'); g.addColorStop(1, 'rgba(208,220,232,.05)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w * .35, baseY);
    ctx.quadraticCurveTo(x - w, baseY - h * .7, x - w * .35, baseY - h);
    ctx.lineTo(x + w * .35, baseY - h);
    ctx.quadraticCurveTo(x + w, baseY - h * .7, x + w * .35, baseY);
    ctx.closePath(); ctx.fill();
  }

  /* ---------- light & bursts ---------- */
  function beam(ctx, bx, by, ang, len, wid, a) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var tx = bx + Math.cos(ang) * len, ty = by - Math.sin(ang) * len;
    for (var i = 0; i < 3; i++) {
      var w2 = (wid || .05) * (1 + i * .9);
      var g = ctx.createLinearGradient(bx, by, tx, ty);
      g.addColorStop(0, 'rgba(232,222,192,' + ((a || .2) / (i + 1)) + ')');
      g.addColorStop(1, 'rgba(232,222,192,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang - w2) * len, by - Math.sin(ang - w2) * len);
      ctx.lineTo(bx + Math.cos(ang + w2) * len, by - Math.sin(ang + w2) * len);
      ctx.closePath(); ctx.fill();
    }
    glow(ctx, bx, by, 26, '235,225,195', .5);
    ctx.restore();
  }
  function flakField(ctx, R, n, yMax) {
    /* two-stage: spark flash then lingering dark blossom drifting */
    for (var i = 0; i < n; i++) {
      var cyc = 2.2 + R(i) * 2.2;
      var ph = ((NOW + R(i + 40) * 9) % cyc) / cyc;
      var x = R(i + 7) * W + ph * 14, y = 30 + R(i + 77) * (yMax || 210);
      if (ph < .06) {
        glow(ctx, x, y, 16, '255,214,150', .9);
      } else if (ph < .75) {
        var p2 = (ph - .06) / .69;
        var r = 7 + p2 * 15;
        var g = ctx.createRadialGradient(x, y, r * .2, x, y, r);
        g.addColorStop(0, 'rgba(52,48,46,' + (.5 * (1 - p2)) + ')');
        g.addColorStop(1, 'rgba(52,48,46,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
    }
  }
  function tracer(ctx, x1, y1, x2, y2, a) {
    var g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, 'rgba(255,220,150,0)');
    g.addColorStop(.7, 'rgba(255,200,110,' + (a || .8) + ')');
    g.addColorStop(1, 'rgba(255,244,210,' + (a || .9) + ')');
    ctx.strokeStyle = g; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function weather2(ctx, R, mode, n, depth) {
    for (var i = 0; i < (n || 90); i++) {
      var far = i % 2 === 0 && depth;
      if (mode === 'rain') {
        var sp = far ? 620 : 950;
        var x = (R(i) * (W + 100) - 50 + NOW * 30) % (W + 100);
        var y = (R(i + 60) * H + NOW * sp) % H;
        ctx.strokeStyle = 'rgba(176,188,206,' + (far ? .18 : .32) + ')';
        ctx.lineWidth = far ? .8 : 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + (far ? 8 : 14)); ctx.stroke();
      } else {
        var sp2 = far ? 30 : 60 + R(i) * 40;
        var x2 = (R(i) * (W + 100) - 50 + Math.sin(NOW * 1.1 + i) * (far ? 12 : 26)) % (W + 100);
        var y2 = (R(i + 60) * H + NOW * sp2) % H;
        var s = (far ? 1 : 1.6) + R(i + 120) * 1.6;
        ctx.fillStyle = 'rgba(240,238,230,' + (far ? .4 : .8) + ')';
        ctx.fillRect(x2, y2, s, s);
      }
    }
  }

  var SC = {};
  var HELP = { sky2: sky2, stars2: stars2, moon2: moon2, glow: glow, cloudLayer: cloudLayer,
    haze: haze, flames: flames, embers: embers, ashFall: ashFall, smokePlume: smokePlume,
    seaLayers: seaLayers, splash: splash, beam: beam, flakField: flakField, tracer: tracer,
    weather2: weather2, sprite: sprite, makeR: makeR, clamp: clamp, lerp: lerp, ease: ease,
    easeOut: easeOut, Q: Q };

  /* ---------- silhouette libraries ---------- */
  /* deco building strip pre-rendered per layer: towers with setbacks,
     rowhouses with chimneys, spires, gasometers, water towers */
  function skylineSprite(S, key, R, hMax, s, kind) {
    return sprite(S, key, W + 320, hMax + 40, function (c, w, h) {
      c.fillStyle = '#000';
      var x = 0, i = 0;
      while (x < w) {
        var type = R(i + 3) * 10 | 0, bw, bh;
        if (kind === 'docks' && i % 4 === 2) type = 9;
        if (type < 4) {                       /* setback tower */
          bw = (46 + R(i) * 60) * s; bh = (110 + R(i + 33) * (hMax - 130)) * s;
          c.fillRect(x, h - bh, bw, bh);
          c.fillRect(x + bw * .16, h - bh - 22 * s, bw * .68, 22 * s);
          c.fillRect(x + bw * .34, h - bh - 40 * s, bw * .32, 18 * s);
          if (R(i + 66) > .5) c.fillRect(x + bw * .48, h - bh - 58 * s, 3 * s, 20 * s);
        } else if (type < 7) {                /* rowhouses + chimneys */
          bw = (70 + R(i) * 70) * s; bh = (58 + R(i + 33) * 70) * s;
          c.fillRect(x, h - bh, bw, bh);
          c.beginPath(); c.moveTo(x, h - bh); c.lineTo(x + bw / 2, h - bh - 16 * s); c.lineTo(x + bw, h - bh); c.fill();
          c.fillRect(x + bw * .2, h - bh - 24 * s, 5 * s, 20 * s);
          c.fillRect(x + bw * .7, h - bh - 20 * s, 5 * s, 16 * s);
        } else if (type < 8) {                /* church spire */
          bw = 34 * s; bh = (100 + R(i + 33) * 60) * s;
          c.fillRect(x, h - bh, bw, bh);
          c.beginPath(); c.moveTo(x - 2, h - bh); c.lineTo(x + bw / 2, h - bh - 52 * s); c.lineTo(x + bw + 2, h - bh); c.fill();
        } else if (type < 9) {                /* gasometer / dome */
          bw = (60 + R(i) * 40) * s; bh = 60 * s;
          c.fillRect(x, h - bh, bw, bh);
          c.beginPath(); c.arc(x + bw / 2, h - bh, bw / 2, Math.PI, 0); c.fill();
        } else {                              /* dock crane */
          bw = 60 * s; bh = 90 * s;
          c.fillRect(x + bw * .4, h - bh, 6 * s, bh);
          c.save(); c.translate(x + bw * .4 + 3 * s, h - bh); c.rotate(-.5);
          c.fillRect(0, -4 * s, 70 * s, 5 * s); c.restore();
          c.fillRect(x + bw * .28, h - 30 * s, 20 * s, 30 * s);
        }
        x += bw + (4 + R(i + 99) * 12) * s; i++;
      }
    });
  }
  function skyline2(ctx, S, R, baseY, drift, layer, litAmt, kind) {
    /* layer 0 far (haze grey), 1 mid, 2 near-black */
    var keys = ['skyF', 'skyM', 'skyN'];
    var hM = [120, 190, 250][layer], sc = [.55, .8, 1.05][layer];
    var sp = skylineSprite(S, keys[layer] + (kind || ''), function (i) { return R(i + layer * 137); }, hM, sc, kind);
    var off = (drift % (W + 320));
    ctx.save();
    ctx.globalAlpha = 1;
    if (layer === 0) ctx.globalAlpha = .5;
    if (layer === 1) ctx.globalAlpha = .8;
    ctx.drawImage(sp, -off, baseY - sp.height + 40);
    ctx.drawImage(sp, -off + sp.width, baseY - sp.height + 40);
    ctx.restore();
    if (litAmt && layer === 2) {
      var Rl = makeR(9177);
      for (var i = 0; i < litAmt * 26; i++) {
        var wx = ((Rl(i) * (W + 320)) - off + (W + 320)) % (W + 320);
        if (wx > W) continue;
        var wy = baseY - 20 - Rl(i + 50) * 150;
        var fl = .55 + .45 * Math.sin(NOWQ * 5 + i * 2.2);
        ctx.fillStyle = 'rgba(224,176,92,' + (.5 * fl) + ')';
        ctx.fillRect(wx, wy, 3.2, 4.6);
        glow(ctx, wx + 1.5, wy + 2, 7, '224,176,92', .16 * fl);
      }
    }
  }

  function figure2(ctx, x, y, h, phase, o) {
    o = o || {};
    var ph = o.still ? 0 : Q(phase);
    var g = h * .15;
    var stride = o.still ? 0 : Math.sin(ph * Math.PI * 2) * h * .17;
    var stride2 = o.still ? 0 : Math.sin(ph * Math.PI * 2 + Math.PI) * h * .17;
    var bob = o.still ? 0 : Math.abs(Math.sin(ph * Math.PI * 2)) * h * .03;
    var col = o.color || '#050505';
    ctx.save();
    ctx.translate(x, y - bob);
    if (o.rim) { ctx.save(); ctx.translate(o.rim * 1.4, -.8); drawBody('rgba(224,186,120,.55)'); ctx.restore(); }
    drawBody(col);
    ctx.restore();
    function drawBody(fill) {
      ctx.fillStyle = fill; ctx.strokeStyle = fill;
      /* legs */
      ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, h * .11);
      ctx.beginPath(); ctx.moveTo(-g * .3, -h * .42); ctx.lineTo(-g * .3 + stride, 0);
      ctx.moveTo(g * .3, -h * .42); ctx.lineTo(g * .3 + stride2, 0); ctx.stroke();
      /* greatcoat */
      ctx.beginPath();
      ctx.moveTo(-g * 1.05, -h + g * 2.2);
      ctx.lineTo(g * 1.05, -h + g * 2.2);
      ctx.lineTo(g * 1.6, -h * .38);
      ctx.lineTo(-g * 1.6, -h * .38);
      ctx.closePath(); ctx.fill();
      /* arm swing */
      ctx.lineWidth = Math.max(2, h * .09);
      ctx.beginPath(); ctx.moveTo(0, -h + g * 2.6);
      ctx.lineTo(g * .9 + stride2 * .5, -h * .55); ctx.stroke();
      /* head + helmet / cap */
      var hy = -h + g * (o.bowed ? 1.5 : 1);
      var hx = o.bowed ? g * .55 : 0;
      ctx.beginPath(); ctx.arc(hx, hy, g * .92, 0, 7); ctx.fill();
      if (o.helmet) {
        ctx.beginPath(); ctx.ellipse(hx, hy - g * .18, g * 1.18, g * .74, 0, Math.PI, 0); ctx.fill();
        ctx.fillRect(hx - g * 1.18, hy - g * .2, g * 2.36, g * .3);
      } else if (o.cap) {
        ctx.fillRect(hx - g * .95, hy - g * .72, g * 1.9, g * .4);
        ctx.fillRect(hx - g * 1.2, hy - g * .38, g * 2.4, g * .18);
      }
      /* slung rifle */
      if (o.rifle) {
        ctx.lineWidth = Math.max(1.6, h * .05);
        ctx.beginPath(); ctx.moveTo(-g * .9, -h * .5); ctx.lineTo(g * 1.15, -h * 1.06); ctx.stroke();
      }
    }
  }

  function tank2(ctx, x, y, s, dir, o) {
    o = o || {};
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
    var col = o.color || '#060605';
    ctx.fillStyle = col;
    /* tracks + road wheels */
    ctx.beginPath();
    ctx.moveTo(-26, 0); ctx.quadraticCurveTo(-30, -9, -20, -10);
    ctx.lineTo(20, -10); ctx.quadraticCurveTo(30, -9, 26, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(232,222,196,.10)';
    for (var wpos = -18; wpos <= 18; wpos += 9) {
      ctx.beginPath(); ctx.arc(wpos + (Q(NOW * 2) % .167) * 0, -4.5, 3.2, 0, 7); ctx.fill();
    }
    ctx.fillStyle = col;
    /* hull with sloped glacis + fender */
    ctx.beginPath();
    ctx.moveTo(-24, -10); ctx.lineTo(-18, -16); ctx.lineTo(18, -16); ctx.lineTo(27, -10); ctx.closePath(); ctx.fill();
    /* turret + hatch + gun */
    ctx.beginPath();
    ctx.moveTo(-9, -16); ctx.quadraticCurveTo(-11, -25, -2, -25.5);
    ctx.lineTo(7, -25.5); ctx.quadraticCurveTo(12, -24, 11, -16); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, -27.5, 6, 2.4);
    ctx.fillRect(9, -22.5, 24, 2.8);
    if (o.flash) {
      glow(ctx, 36, -21, 15, '255,216,150', .95);
      ctx.fillStyle = 'rgba(255,236,190,.9)';
      ctx.beginPath(); ctx.moveTo(33, -21); ctx.lineTo(44, -25); ctx.lineTo(40, -21); ctx.lineTo(44, -17); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (!o.still && Math.sin(NOWQ * 9 + x) > .3) {
      ctx.fillStyle = 'rgba(90,80,66,.18)';
      ctx.beginPath(); ctx.arc(x - dir * 30 * s, y - 4 * s, (6 + (NOWQ * 40 + x) % 8) * s * .8, 0, 7); ctx.fill();
    }
  }

  function plane2(ctx, x, y, s, dir, type, bank) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s); ctx.rotate((bank || 0) * dir);
    ctx.beginPath();
    if (type === 'bomber') {          /* twin-engine, glazed nose */
      ctx.moveTo(-24, 0); ctx.quadraticCurveTo(0, -4.5, 20, -1.6); ctx.lineTo(24, 0);
      ctx.quadraticCurveTo(0, 3.5, -24, 1.6); ctx.closePath();
      ctx.moveTo(-20, -1); ctx.lineTo(-27, -8); ctx.lineTo(-23.5, -8.4); ctx.lineTo(-16, -1);
      ctx.moveTo(-4, -2); ctx.lineTo(-13, -13); ctx.lineTo(-8.5, -13.5); ctx.lineTo(1, -2);
      ctx.rect(-6, -3.4, 3.4, 3.4); ctx.rect(4, -3, 3, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(214,206,182,.35)'; ctx.fillRect(19, -1.8, 3.4, 1.8);
    } else if (type === 'stuka') {    /* inverted gull, fixed gear */
      ctx.moveTo(-15, 0); ctx.quadraticCurveTo(0, -3.4, 15, -.8); ctx.lineTo(17, .4);
      ctx.quadraticCurveTo(0, 2.6, -15, 1.4); ctx.closePath();
      ctx.moveTo(-2, 0); ctx.lineTo(-7, 4); ctx.lineTo(-11, -4); ctx.lineTo(-13, -3.4); ctx.lineTo(-8, 5.4); ctx.lineTo(-1.4, 1.4);
      ctx.moveTo(4, 1); ctx.lineTo(5.4, 5); ctx.moveTo(8, 1); ctx.lineTo(8.6, 4.6);
      ctx.rect(-16.5, -5.2, 3.2, 5.2);
      ctx.fill();
    } else if (type === 'b29') {      /* long slender, four nacelles */
      ctx.moveTo(-30, 0); ctx.quadraticCurveTo(0, -3.2, 28, -.8); ctx.lineTo(30, .2);
      ctx.quadraticCurveTo(0, 2.4, -30, 1.2); ctx.closePath();
      ctx.moveTo(-6, -1.4); ctx.lineTo(-18, -10); ctx.lineTo(-14.6, -10.4); ctx.lineTo(-2, -1.4);
      ctx.rect(-12, -3.2, 2.6, 3); ctx.rect(-7, -3.8, 2.6, 3.4); ctx.rect(0, -3.2, 2.6, 3); ctx.rect(5, -2.8, 2.6, 2.6);
      ctx.rect(-30.5, -5.8, 3, 5.8);
      ctx.fill();
    } else if (type === 'biplane') {
      ctx.moveTo(-12, 0); ctx.quadraticCurveTo(0, -2.4, 12, -.6); ctx.lineTo(13, .4);
      ctx.quadraticCurveTo(0, 2, -12, 1.2); ctx.closePath();
      ctx.rect(-6, -7.4, 14, 1.6); ctx.rect(-4, -1.8, 12, 1.5);
      ctx.moveTo(-2, -6); ctx.lineTo(-1, -1); ctx.lineTo(.4, -1); ctx.lineTo(-.6, -6);
      ctx.moveTo(6, -6); ctx.lineTo(7, -1); ctx.lineTo(8.4, -1); ctx.lineTo(7.4, -6);
      ctx.fill();
    } else {                           /* fighter */
      ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -3, 14, -.8); ctx.lineTo(16, .3);
      ctx.quadraticCurveTo(0, 2.4, -13, 1.2); ctx.closePath();
      ctx.moveTo(-1, -1); ctx.lineTo(-7.4, -8.4); ctx.lineTo(-4, -8.8); ctx.lineTo(2.4, -1);
      ctx.moveTo(-1, 1); ctx.lineTo(-6, 6.4); ctx.lineTo(-3, 6.8); ctx.lineTo(2, 1.2);
      ctx.rect(-13.5, -4.6, 2.8, 4.6);
      ctx.fill();
    }
    ctx.restore();
  }

  function ship2(ctx, x, y, s, kind, o) {
    o = o || {};
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (o.roll) ctx.rotate(o.roll);
    ctx.fillStyle = o.color || '#04060b';
    ctx.beginPath();
    if (kind === 'carrier') {
      ctx.moveTo(-52, -3); ctx.lineTo(54, -3); ctx.lineTo(46, 9); ctx.lineTo(-44, 9); ctx.closePath();
      ctx.rect(-50, -5.4, 104, 2.6);
      ctx.rect(16, -14, 9, 8.6); ctx.rect(19, -18, 3, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(226,216,190,.14)';
      for (var pk = -40; pk < 10; pk += 12) ctx.fillRect(pk, -7.4, 7, 2);
    } else if (kind === 'uboat') {
      ctx.moveTo(-34, 2); ctx.quadraticCurveTo(0, -2, 36, 1); ctx.lineTo(30, 6); ctx.lineTo(-28, 6); ctx.closePath();
      ctx.rect(-6, -8, 12, 10); ctx.rect(-2, -12, 3, 5);
      ctx.fill();
    } else if (kind === 'small') {
      ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(10, 6); ctx.lineTo(-10, 6); ctx.closePath();
      ctx.rect(-4, -5, 7, 5); ctx.rect(2, -9, 1.6, 9);
      ctx.fill();
    } else if (kind === 'liner') {
      ctx.moveTo(-46, -2); ctx.lineTo(48, -2); ctx.lineTo(42, 10); ctx.lineTo(-40, 10); ctx.closePath();
      ctx.rect(-34, -9, 66, 7);
      ctx.rect(-20, -15, 6, 6); ctx.rect(-6, -15, 6, 6); ctx.rect(8, -15, 6, 6);
      ctx.fill();
    } else {                            /* battleship / warship */
      ctx.moveTo(-50, -2.6); ctx.lineTo(52, -2.6); ctx.lineTo(44, 10); ctx.lineTo(-42, 10); ctx.closePath(); /* hull sheer */
      ctx.rect(-22, -10, 26, 7.4);       /* superstructure */
      ctx.rect(-14, -17, 11, 7);
      ctx.rect(6, -8.6, 13, 6);
      ctx.rect(-9.4, -25, 2.6, 8);       /* tripod mast */
      ctx.rect(-12.4, -20, 8.6, 1.6);
      ctx.rect(-6, -27.6, 6, 3);         /* top */
      ctx.rect(12, -13.4, 2.4, 5);       /* funnel */
      /* turrets fore & aft with guns */
      ctx.moveTo(-38, -2.6); ctx.quadraticCurveTo(-37, -7.4, -30, -7.6); ctx.lineTo(-26, -2.6);
      ctx.moveTo(26, -2.6); ctx.quadraticCurveTo(27, -7, 34, -7); ctx.lineTo(38, -2.6);
      ctx.fill();
      ctx.fillRect(-44, -6.8, 12, 1.8);
      ctx.fillRect(34, -6.2, 12, 1.8);
      if (Math.sin(NOWQ * 4 + x) > 0) { ctx.fillStyle = 'rgba(78,76,70,.5)'; ctx.fillRect(11, -17, 4.6, 4); }
    }
    /* bow wake */
    if (o.wake !== false && kind !== 'uboat') {
      ctx.fillStyle = 'rgba(210,220,232,.22)';
      ctx.beginPath(); ctx.moveTo(kind === 'carrier' ? 54 : 52, 6);
      ctx.quadraticCurveTo(62, 8, 70, 11); ctx.lineTo(52, 11); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function letterpress(ctx, txt, x, y, size, o) {
    o = o || {};
    ctx.save();
    ctx.textAlign = o.align || 'center';
    ctx.font = (o.weight || '700') + ' ' + size + 'px Georgia, "Times New Roman", serif';
    try { ctx.letterSpacing = (o.sp == null ? 6 : o.sp) + 'px'; } catch (e) {}
    ctx.translate(x, y);
    if (o.condensed !== false) ctx.scale(.86, 1);
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillText(txt, 2.4, 2.6);
    ctx.fillStyle = o.color || IVORY;
    ctx.fillText(txt, 0, 0);
    if (o.highlight !== false) {
      ctx.save(); ctx.beginPath(); ctx.rect(-W, -size, 2 * W, size * .38); ctx.clip();
      ctx.fillStyle = 'rgba(255,252,238,.32)'; ctx.fillText(txt, 0, 0); ctx.restore();
    }
    ctx.restore();
  }
  HELP.skyline2 = skyline2; HELP.figure2 = figure2; HELP.tank2 = tank2;
  HELP.plane2 = plane2; HELP.ship2 = ship2; HELP.letterpress = letterpress;

  /* ================= SCENES ================= */

  SC.title = function (ctx, t, p, R, S) {
    /* letterpress card under a projector spotlight */
    var g = ctx.createRadialGradient(W / 2, H * .40, 40, W / 2, H * .40, 700);
    if (p.end) { g.addColorStop(0, '#221a15'); g.addColorStop(1, '#0a0807'); }
    else { g.addColorStop(0, '#3c1112'); g.addColorStop(.55, '#1d0b0c'); g.addColorStop(1, '#0b0707'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* card mottle */
    var mott = sprite(S, 'mott', 480, 270, function (c, w, h) {
      var Rm = makeR(4451);
      for (var i = 0; i < 260; i++) {
        c.fillStyle = 'rgba(0,0,0,' + (Rm(i) * .1) + ')';
        c.beginPath(); c.arc(Rm(i + 9) * w, Rm(i + 99) * h, Rm(i + 199) * 26, 0, 7); c.fill();
      }
    });
    ctx.globalAlpha = .5; ctx.drawImage(mott, 0, 0, W, H); ctx.globalAlpha = 1;
    if (!p.end) {
      /* deco skyline strip with two idle searchlights */
      skyline2(ctx, S, R, H + 6, 6 + NOW * 2, 2, 0);
      beam(ctx, W * .16, H, 1.1 + Math.sin(NOW * .5) * .12, 500, .03, .10);
      beam(ctx, W * .8, H, 1.9 + Math.sin(NOW * .43 + 2) * .12, 500, .03, .10);
    }
    /* frame rules with center diamonds */
    ctx.strokeStyle = 'rgba(205,176,118,.75)'; ctx.lineWidth = 1.2;
    [[.285], [.293], [.62], [.628]].forEach(function (yy) {
      ctx.beginPath(); ctx.moveTo(W * .16, H * yy[0]); ctx.lineTo(W * .84, H * yy[0]); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(205,176,118,.9)';
    [H * .289, H * .624].forEach(function (yy) {
      ctx.save(); ctx.translate(W / 2, yy); ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    });
    var a = clamp(t * 2.6, 0, 1);
    ctx.globalAlpha = a;
    letterpress(ctx, 'THE CHRONICLE · 1939–1945', W / 2, H * .245, 13, { sp: 5, color: 'rgba(205,176,118,.95)', weight: '400', highlight: false });
    letterpress(ctx, p._text || '', W / 2, H * .475, p.small ? 40 : 58, { sp: 10 });
    if (p._sub) {
      ctx.font = 'italic 21px Georgia, serif';
      ctx.textAlign = 'center';
      try { ctx.letterSpacing = '2px'; } catch (e) {}
      ctx.fillStyle = 'rgba(216,190,140,.9)';
      ctx.fillText(p._sub, W / 2, H * .565);
    }
    ctx.globalAlpha = 1;
  };

  SC.city = function (ctx, t, p, R, S) {
    var mode = p.skyMode || (p.burn ? 'red' : 'dusk');
    sky2(ctx, mode);
    if (!p.burn && mode !== 'day') stars2(ctx, R, 44, .4);
    if (p.moon) moon2(ctx, W * .78, 86, 24);
    /* clouds — fire tints their bellies when the city burns */
    cloudLayer(ctx, S, R, 26, 1.15, .008, p.burn ? '90,44,30' : '46,50,64', p.burn ? '224,110,50' : '120,124,140', 'cA');
    cloudLayer(ctx, S, R, 96, .9, .014, p.burn ? '70,32,22' : '36,40,52', p.burn ? '190,90,40' : '96,100,116', 'cB');
    if (p.fireworks) {
      for (var f = 0; f < 6; f++) {
        var cyc = 1.6 + R(f) * 1.2, ph = ((NOW * .8 + R(f) * 7) % cyc) / cyc;
        var fx = 120 + R(f + 9) * (W - 240), fy = 60 + R(f + 19) * 170;
        if (ph < .12) tracer(ctx, fx, H - 160, fx, lerp(H - 160, fy, ph / .12), .5);
        else if (ph < .7) {
          var p2 = (ph - .12) / .58;
          for (var q = 0; q < 16; q++) {
            var an = q / 16 * 6.283, rr = easeOut(p2) * (70 + R(f + 30) * 40);
            ctx.fillStyle = 'rgba(' + (q % 2 ? '226,140,70' : '234,206,130') + ',' + (1 - p2) + ')';
            ctx.fillRect(fx + Math.cos(an) * rr, fy + Math.sin(an) * rr * .9 + p2 * 26, 2.2, 2.2);
          }
          glow(ctx, fx, fy, 40 * (1 - p2), '240,200,120', .3 * (1 - p2));
        }
      }
    }
    /* far & mid planes with haze between */
    skyline2(ctx, S, R, H - 170, NOW * 2, 0);
    haze(ctx, H - 240, H - 160, p.burn ? '120,50,26' : '30,34,46', .35);
    skyline2(ctx, S, R, H - 118, NOW * 5, 1);
    if (p.burn) {
      var fireX = [W * .16, W * .44, W * .74];
      fireX.forEach(function (fx2, i) {
        glow(ctx, fx2, H - 150, 130 + 18 * Math.sin(NOWQ * 15 + i * 2), '214,96,30', .34);
        smokePlume(ctx, fx2 + 14, H - 140, 71 + i, true, .25);
      });
    }
    if (p.planes) {
      for (var b = 0; b < p.planes; b++) {
        var px = ((NOW * .045 + (b % 5) * .13 + R(b) * .05) % 1.3) * (W + 240) - 120;
        var py = 58 + Math.floor(b / 5) * 30 + (b % 5) * 9 + Math.sin(NOWQ * 2 + b) * 2;
        var lit = p.searchlights && Math.abs(px - W * (.2 + .54 * (.5 + .5 * Math.sin(NOW * .55)))) < 60;
        ctx.fillStyle = lit ? 'rgba(226,214,182,.9)' : '#07070a';
        plane2(ctx, px, py, 1.0, 1, 'bomber');
      }
    }
    if (p.buzz) {
      var bx = ((NOW * .17) % 1.35) * (W + 320) - 160, by = 86 + Math.sin(NOWQ * 5) * 3;
      ctx.fillStyle = '#07070a'; plane2(ctx, bx, by, .9, 1, 'fighter');
      if (Math.sin(NOWQ * 34) > -0.6) { glow(ctx, bx - 16, by - 1, 10, '255,170,70', .9); ctx.fillStyle = 'rgba(255,196,110,.9)'; ctx.fillRect(bx - 24, by - 2.4, 9, 3); }
    }
    if (p.flak) flakField(ctx, R, 9, 210);
    /* near plane, lit windows */
    skyline2(ctx, S, R, H - 52, NOW * 10, 2, p.lights ? (p.lights === 2 ? 2.4 : 1) : 0);
    if (p.landmark === 'eiffel') {
      ctx.strokeStyle = '#050507'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(W * .5 - 66, H - 120); ctx.quadraticCurveTo(W * .5 - 15, H - 262, W * .5, H - 348);
      ctx.quadraticCurveTo(W * .5 + 15, H - 262, W * .5 + 66, H - 120);
      ctx.moveTo(W * .5 - 43, H - 206); ctx.lineTo(W * .5 + 43, H - 206);
      ctx.moveTo(W * .5 - 24, H - 264); ctx.lineTo(W * .5 + 24, H - 264);
      ctx.stroke();
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(5,5,7,.8)';
      for (var lat = 0; lat < 5; lat++) {
        ctx.beginPath();
        ctx.moveTo(W * .5 - 56 + lat * 8, H - 130); ctx.lineTo(W * .5 + 30 - lat * 4, H - 220 - lat * 16); ctx.stroke();
      }
    }
    ctx.fillStyle = '#050508'; ctx.fillRect(0, H - 56, W, 56);
    if (p.burn) { flames(ctx, W * .3, H - 118, 90, 33, 30); flames(ctx, W * .62, H - 126, 70, 87, 24); embers(ctx, W * .2, H - 120, W * .6, 42, R, 230); }
    if (p.searchlights) {
      var a1 = 1.02 + Math.sin(NOW * .55) * .34, a2 = 1.95 + Math.sin(NOW * .47 + 2.2) * .3;
      beam(ctx, W * .2, H - 46, a1, 660, .045, .22);
      beam(ctx, W * .72, H - 46, a2, 660, .045, .22);
    }
    if (p.crowd) {
      for (var c2 = 0; c2 < 40; c2++) {
        figure2(ctx, 8 + c2 * 24 + R(c2) * 10, H - 46 + R(c2 + 50) * 12, 27 + R(c2 + 99) * 9,
          NOW * 1.1 + c2, { still: R(c2 + 30) > .35, rim: p.lights ? .8 : 0, cap: c2 % 3 === 0 });
      }
    }
    if (p.snow) weather2(ctx, R, 'snow', 100, true);
    if (p.rain) weather2(ctx, R, 'rain', 110, true);
  };

  SC.map = function (ctx, t, p, R, S) {
    /* parchment briefing map — Capra ink-language */
    var parch = sprite(S, 'parch', W, H, function (c) {
      var Rp = makeR(881);
      var g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#c9b184'); g.addColorStop(.5, '#bda276'); g.addColorStop(1, '#a98e63');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (var i = 0; i < 340; i++) {
        c.fillStyle = 'rgba(' + (Rp(i) > .5 ? '92,72,44' : '226,208,168') + ',' + (Rp(i + 9) * .07) + ')';
        c.beginPath(); c.arc(Rp(i + 19) * W, Rp(i + 29) * H, Rp(i + 39) * 34, 0, 7); c.fill();
      }
      /* edge burn + vignette */
      var v = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .92);
      v.addColorStop(0, 'rgba(60,40,18,0)'); v.addColorStop(1, 'rgba(46,28,12,.55)');
      c.fillStyle = v; c.fillRect(0, 0, W, H);
      /* fold creases */
      c.strokeStyle = 'rgba(70,52,28,.22)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(W * .5, 0); c.lineTo(W * .5, H); c.stroke();
      c.beginPath(); c.moveTo(0, H * .52); c.lineTo(W, H * .52); c.stroke();
      c.strokeStyle = 'rgba(236,222,190,.18)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(W * .5 + 1.5, 0); c.lineTo(W * .5 + 1.5, H); c.stroke();
      /* graticule */
      c.strokeStyle = 'rgba(88,66,38,.14)';
      for (var gx = 40; gx < W; gx += 88) { c.beginPath(); c.moveTo(gx, 24); c.lineTo(gx, H - 24); c.stroke(); }
      for (var gy = 40; gy < H; gy += 88) { c.beginPath(); c.moveTo(24, gy); c.lineTo(W - 24, gy); c.stroke(); }
      /* wobbling ink coast + hatched sea corner */
      c.strokeStyle = 'rgba(48,34,18,.6)'; c.lineWidth = 2.2;
      c.beginPath();
      var yy = H * .18;
      c.moveTo(-4, yy);
      for (var xx = 0; xx <= W * .42; xx += 14) {
        yy += (Rp(xx) - .48) * 16;
        c.lineTo(xx, clamp(yy, H * .06, H * .4));
      }
      for (var xs = 0; xs < 30; xs++) {
        c.moveTo(Rp(xs + 200) * W * .34, Rp(xs + 260) * H * .13 + 10);
        c.lineTo(Rp(xs + 200) * W * .34 + 10, Rp(xs + 260) * H * .13 + 16);
      }
      c.stroke();
      /* border frame + compass rose */
      c.strokeStyle = 'rgba(48,34,18,.7)'; c.lineWidth = 2.6;
      c.strokeRect(16, 16, W - 32, H - 32);
      c.lineWidth = 1; c.strokeRect(22, 22, W - 44, H - 44);
      var cx = W - 84, cy = H - 88;
      c.strokeStyle = 'rgba(48,34,18,.75)'; c.lineWidth = 1.6;
      c.beginPath(); c.arc(cx, cy, 26, 0, 7); c.stroke();
      c.fillStyle = 'rgba(48,34,18,.8)';
      for (var d = 0; d < 4; d++) {
        c.save(); c.translate(cx, cy); c.rotate(d * Math.PI / 2);
        c.beginPath(); c.moveTo(0, -34); c.lineTo(5, -8); c.lineTo(-5, -8); c.closePath(); c.fill(); c.restore();
      }
      c.font = '700 11px Georgia'; c.textAlign = 'center'; c.fillText('N', cx, cy - 40);
    });
    ctx.drawImage(parch, 0, 0);
    var INK = 'rgba(38,26,14,.9)', RED = '#7c231a';
    if (p.front) {
      ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([11, 8]);
      ctx.beginPath();
      var dx = (p.frontShift || 0) * ease(t);
      p.front.forEach(function (pt, i) {
        var jx = Math.sin(i * 9.1) * 3;
        i === 0 ? ctx.moveTo(pt[0] * W + dx + jx, pt[1] * H) : ctx.lineTo(pt[0] * W + dx + jx, pt[1] * H);
      });
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (p.ring) {
      var rr = lerp(p.ring[2] * W, p.ring[3] * W, ease(t));
      /* the Capra ink-stain: conquest as spilled ink */
      var st = ctx.createRadialGradient(p.ring[0] * W, p.ring[1] * H, 2, p.ring[0] * W, p.ring[1] * H, Math.max(8, rr * 1.4));
      st.addColorStop(0, 'rgba(24,18,12,.5)'); st.addColorStop(.8, 'rgba(24,18,12,.28)'); st.addColorStop(1, 'rgba(24,18,12,0)');
      ctx.fillStyle = st;
      ctx.beginPath();
      for (var bi = 0; bi <= 26; bi++) {
        var ba = bi / 26 * 6.283;
        var br = rr * 1.15 * (1 + .16 * Math.sin(ba * 3 + R(60) * 9) + .1 * Math.sin(ba * 7));
        var bx2 = p.ring[0] * W + Math.cos(ba) * br, by2 = p.ring[1] * H + Math.sin(ba) * br * .85;
        bi === 0 ? ctx.moveTo(bx2, by2) : ctx.lineTo(bx2, by2);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.setLineDash([13, 9]);
      ctx.beginPath(); ctx.arc(p.ring[0] * W, p.ring[1] * H, Math.max(6, rr), 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    (p.arrows || []).forEach(function (a, i) {
      var tt = clamp(ease(t) * 1.3 - i * .07, 0, 1);
      if (tt <= .02) return;
      var col = a[4] ? '#243b52' : RED;
      var x1 = a[0] * W, y1 = a[1] * H;
      var x2 = lerp(x1, a[2] * W, tt), y2 = lerp(y1, a[3] * H, tt);
      var mx = (x1 + x2) / 2 + (y2 - y1) * .12, my = (y1 + y2) / 2 - (x2 - x1) * .12;
      /* tapered brush stroke: layered strokes thick→thin */
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineCap = 'round';
      ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x1 + 2, y1 + 3); ctx.quadraticCurveTo(mx + 2, my + 3, x2 + 2, y2 + 3); ctx.stroke();
      ctx.strokeStyle = col;
      [10, 6.5, 3.4].forEach(function (lw, li) {
        ctx.lineWidth = lw;
        ctx.beginPath();
        var t0 = li * .18;
        var sx = lerp(x1, x2, t0), sy = lerp(y1, y2, t0);
        ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
      });
      var ang = Math.atan2(y2 - my, x2 - mx);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x2 + Math.cos(ang) * 19, y2 + Math.sin(ang) * 19);
      ctx.lineTo(x2 + Math.cos(ang + 2.5) * 14, y2 + Math.sin(ang + 2.5) * 14);
      ctx.lineTo(x2 + Math.cos(ang - 2.5) * 14, y2 + Math.sin(ang - 2.5) * 14);
      ctx.closePath(); ctx.fill();
    });
    (p.dots || []).forEach(function (d, i) {
      var x = d[0] * W, y = d[1] * H;
      ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
      var pulse = .5 + .5 * Math.sin(NOWQ * 6 + i * 2);
      ctx.strokeStyle = 'rgba(124,35,26,' + (.5 * pulse) + ')';
      ctx.beginPath(); ctx.arc(x, y, 9 + pulse * 5, 0, 7); ctx.stroke();
    });
    (p.labels || []).forEach(function (L) {
      ctx.save();
      ctx.font = '700 ' + (L.s || 17) + 'px Georgia, serif';
      try { ctx.letterSpacing = '4px'; } catch (e) {}
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(240,228,198,.55)';
      ctx.fillText(L._text, L.x * W + 1, L.y * H + 1.4);
      ctx.fillStyle = 'rgba(44,30,16,.92)';
      ctx.fillText(L._text, L.x * W, L.y * H);
      ctx.restore();
    });
  };

  SC.conf = function (ctx, t, p, R, S) {
    ctx.fillStyle = '#0b0908'; ctx.fillRect(0, 0, W, H);
    /* panelled wall + side window with blind shafts */
    ctx.fillStyle = '#100d0a';
    for (var pn = 0; pn < 6; pn++) ctx.fillRect(40 + pn * 150, 40, 120, 230);
    ctx.save();
    ctx.translate(W * .84, 0); ctx.rotate(.46);
    for (var s5 = 0; s5 < 8; s5++) {
      ctx.fillStyle = 'rgba(212,186,132,' + (.075 + .02 * Math.sin(NOW * .6 + s5)) + ')';
      ctx.fillRect(-560, s5 * 56, 900, 24);
    }
    ctx.restore();
    for (var mote = 0; mote < 26; mote++) {
      var mR = R(mote + 500);
      var mx = W * .55 + mR * 330 + Math.sin(NOW * .5 + mote) * 10;
      var my = (mR * 400 + NOW * 7) % 420 + 60;
      ctx.fillStyle = 'rgba(222,200,150,' + (.14 * R(mote + 700)) + ')';
      ctx.fillRect(mx, my, 1.4, 1.4);
    }
    if (p.banners) {
      ctx.fillStyle = '#12100c';
      [110, W - 190].forEach(function (bx) {
        ctx.fillRect(bx, 56, 74, 216);
        ctx.beginPath(); ctx.moveTo(bx, 272); ctx.lineTo(bx + 37, 296); ctx.lineTo(bx + 74, 272); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(205,176,118,.5)'; ctx.fillRect(bx - 4, 52, 82, 5); ctx.fillStyle = '#12100c';
      });
    }
    /* pendant lamp + cone */
    var cx = W / 2, topY = 104;
    ctx.strokeStyle = '#050403'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, 24); ctx.lineTo(cx, topY - 20); ctx.stroke();
    ctx.fillStyle = '#050403';
    ctx.beginPath(); ctx.moveTo(cx - 24, topY); ctx.lineTo(cx + 24, topY); ctx.lineTo(cx + 14, topY - 18); ctx.lineTo(cx - 14, topY - 18); ctx.closePath(); ctx.fill();
    glow(ctx, cx, topY + 6, 30, '236,208,150', .8);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var cone = ctx.createRadialGradient(cx, topY, 8, cx, H - 120, 470);
    cone.addColorStop(0, 'rgba(236,210,160,.36)'); cone.addColorStop(.55, 'rgba(200,170,120,.10)'); cone.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(cx - 16, topY);
    ctx.lineTo(cx + 16, topY); ctx.lineTo(cx + 348, H - 84); ctx.lineTo(cx - 348, H - 84);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    /* table with papers, glasses */
    ctx.fillStyle = '#181008';
    ctx.beginPath(); ctx.moveTo(cx - 310, H - 168); ctx.lineTo(cx + 310, H - 168);
    ctx.lineTo(cx + 372, H - 86); ctx.lineTo(cx - 372, H - 86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(236,214,168,.16)';
    ctx.beginPath(); ctx.moveTo(cx - 298, H - 165); ctx.lineTo(cx + 298, H - 165);
    ctx.lineTo(cx + 354, H - 92); ctx.lineTo(cx - 354, H - 92); ctx.closePath(); ctx.fill();
    var Rp = makeR(313);
    for (var pp = 0; pp < 7; pp++) {
      var px2 = cx - 250 + pp * 84 + Rp(pp) * 20, py2 = H - 150 + Rp(pp + 9) * 34;
      ctx.save(); ctx.translate(px2, py2); ctx.rotate((Rp(pp + 19) - .5) * .5);
      ctx.fillStyle = 'rgba(238,228,200,' + (.5 + Rp(pp + 29) * .3) + ')';
      ctx.fillRect(-16, -10, 32, 20); ctx.restore();
    }
    for (var gl = 0; gl < 4; gl++) {
      var gx2 = cx - 180 + gl * 120;
      ctx.fillStyle = 'rgba(226,216,190,.35)'; ctx.fillRect(gx2, H - 152, 5, 9);
    }
    /* figures: varied silhouettes, one gesturing speaker */
    var n = p.n || 6;
    for (var i = 0; i < n; i++) {
      var fx = cx - 262 + (524 / Math.max(1, n - 1)) * i;
      var bob = Math.sin(NOWQ * 1.2 + i * 1.9) * 1.6;
      var lean = (R(i + 40) - .5) * .3;
      ctx.fillStyle = '#050404'; ctx.strokeStyle = '#050404';
      ctx.save(); ctx.translate(fx, H - 168 + bob); ctx.rotate(lean * .12);
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.quadraticCurveTo(-20, -44, 0, -46);
      ctx.quadraticCurveTo(20, -44, 26, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(lean * 20, -56, 13, 0, 7); ctx.fill();
      if (i % 3 === 0) { ctx.fillRect(-12 + lean * 20, -70, 24, 6); }
      if (i === (p.speaker == null ? 1 : p.speaker)) {
        ctx.lineWidth = 7; ctx.lineCap = 'round';
        var ga = Math.sin(NOWQ * 2.6) * .4;
        ctx.beginPath(); ctx.moveTo(14, -40); ctx.quadraticCurveTo(30, -52 - ga * 18, 44, -50 - ga * 30); ctx.stroke();
      }
      ctx.restore();
    }
    /* cigarette smoke curls */
    smokePlume(ctx, cx - 168, H - 196, 55, false, .1);
    if (p.sign) {
      ctx.save(); ctx.translate(cx, H - 138); ctx.rotate(-.02);
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-72, -22, 150, 48);
      ctx.fillStyle = 'rgba(244,234,206,.96)'; ctx.fillRect(-76, -26, 150, 48);
      var prog = clamp(t * 1.5, 0, 1);
      ctx.strokeStyle = '#221a10'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var sp2 = 0; sp2 <= prog; sp2 += .03) {
        var sx = -62 + sp2 * 118;
        var sy = -4 + Math.sin(sp2 * 30) * 4.4 * (sp2 * .8 + .4) + sp2 * 4;
        sp2 === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      /* pen + hand */
      ctx.fillStyle = '#0a0806';
      ctx.save(); ctx.translate(-62 + prog * 118, -8 + prog * 4); ctx.rotate(.7);
      ctx.fillRect(-1.6, -22, 3.2, 24);
      ctx.beginPath(); ctx.arc(2, 4, 7, 0, 7); ctx.fill();
      ctx.restore(); ctx.restore();
    }
    haze(ctx, H - 130, H, '4,3,3', .5);
  };

  SC.naval = function (ctx, t, p, R, S) {
    var mode = p.skyMode || 'night';
    sky2(ctx, mode);
    if (mode !== 'day' && mode !== 'dawn') stars2(ctx, R, 46, .45);
    var moonX = W * .8;
    if (p.moon !== false && mode !== 'day') moon2(ctx, moonX, 78, 20);
    cloudLayer(ctx, S, R, 60, 1, .009, mode === 'day' ? '52,58,70' : '22,26,38', mode === 'day' ? '120,126,140' : '70,76,94', 'nc');
    var horizon = H * .56;
    haze(ctx, horizon - 60, horizon, '16,20,30', .5);
    seaLayers(ctx, horizon,
      p.ice ? ['#15202e', '#080d16'] : ['#0d1523', '#05080f'],
      (p.moon !== false && mode !== 'day') ? moonX : (p.flash ? W * .4 : null),
      p.flash ? '235,160,80' : '226,214,180');
    if (p.ice) {
      var Ri = makeR(77);
      for (var f = 0; f < 14; f++) {
        var ix = ((Ri(f) * (W + 200)) - NOW * 6 + W + 200) % (W + 200) - 100;
        var iy = horizon + 16 + Ri(f + 30) * (H - horizon - 50);
        var iw = 34 + Ri(f + 9) * 60, sc2 = iy / H;
        ctx.fillStyle = 'rgba(216,226,238,.24)';
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + iw * .3, iy - 6 * sc2);
        ctx.lineTo(ix + iw * .8, iy - 4 * sc2); ctx.lineTo(ix + iw, iy + 3);
        ctx.lineTo(ix + iw * .2, iy + 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(10,16,26,.5)'; ctx.fillRect(ix, iy + 3, iw, 2);
      }
    }
    var ships = p.ships || 2;
    for (var i = 0; i < ships; i++) {
      var sx = W * (.16 + i * (.66 / Math.max(1, ships - 1 || 1)));
      var sy = horizon - 1 + (i % 2) * 12;
      var roll = Math.sin(NOW * .9 + i * 1.7) * .012;
      var kind = p.kind || 'warship';
      if (p.sink && i === (p.sinkIdx || 0)) {
        var st = clamp((t - .3) / .58, 0, 1);
        ctx.save(); ctx.translate(sx, sy + st * st * 40);
        ctx.rotate(-st * .5 + roll);
        ship2(ctx, 0, 0, (p.big ? 1.45 : 1.05), kind, { roll: 0, wake: false });
        ctx.restore();
        smokePlume(ctx, sx + 4, sy - 18, 91 + i, true, .3);
        if (st > .12) { flames(ctx, sx - 34, sy - 8, 52, 17, 20); }
        if (st > .05) {
          /* spreading oil slick + debris */
          ctx.fillStyle = 'rgba(4,5,8,.5)';
          ctx.beginPath(); ctx.ellipse(sx, sy + 10, 60 + st * 90, 7 + st * 5, 0, 0, 7); ctx.fill();
          for (var dd = 0; dd < 8; dd++) {
            ctx.fillStyle = 'rgba(20,22,26,.8)';
            ctx.fillRect(sx - 50 + R(dd + 60) * 110, sy + 6 + R(dd + 70) * 10 + Math.sin(NOW + dd) * 1.5, 5, 2);
          }
        }
      } else {
        ship2(ctx, sx, sy, (p.big ? 1.45 : 1.02) * (1 - (i % 2) * .12), kind, { roll: roll });
        if (p.flash && Math.sin(NOWQ * 4.4 + i * 3.1) > .78) {
          var gx3 = sx - 44, gy3 = sy - 8;
          glow(ctx, gx3, gy3, 42, '255,214,140', .9);
          ctx.fillStyle = 'rgba(255,238,196,.95)';
          ctx.beginPath(); ctx.moveTo(gx3, gy3); ctx.lineTo(gx3 - 22, gy3 - 7); ctx.lineTo(gx3 - 13, gy3); ctx.lineTo(gx3 - 22, gy3 + 6); ctx.closePath(); ctx.fill();
          glow(ctx, gx3 - 10, horizon + 30, 70, '235,170,90', .18);
        }
      }
    }
    if (p.flash) {
      for (var spf = 0; spf < 4; spf++) {
        var cyc = 2.6 + R(spf + 20) * 1.8;
        var ph = ((NOW + R(spf + 44) * 9) % cyc) / cyc;
        splash(ctx, W * (.2 + R(spf + 8) * .6), horizon + 24 + R(spf + 16) * 40, ph, spf % 2 === 0);
      }
    }
    if (p.little) {
      var Rl = makeR(214);
      for (var L = 0; L < 10; L++) {
        var lx = ((NOW * .022 + L * .11) % 1.15) * (W + 140) - 70;
        var ly = horizon + 22 + (L % 3) * 30;
        ship2(ctx, lx, ly + Math.sin(NOW * 1.4 + L) * 1.6, .42 + (L % 3) * .16, L % 4 === 0 ? 'liner' : 'small', {});
      }
    }
    if (p.periscope) {
      ctx.fillStyle = '#04050a';
      var pxp = W * .15, pyp = horizon + 66;
      ctx.fillRect(pxp, pyp, 6, -30);
      ctx.fillRect(pxp - 5, pyp - 30, 16, 6);
      ctx.fillStyle = 'rgba(214,224,236,.3)';
      ctx.beginPath(); ctx.ellipse(pxp + 3, pyp + 2, 20, 4, 0, 0, 7); ctx.fill();
      var wt = clamp(t * 1.5, 0, 1);
      var tx2 = lerp(pxp + 30, W * .62, wt), ty2 = lerp(pyp - 6, horizon + 8, wt);
      ctx.strokeStyle = 'rgba(222,232,242,.55)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(pxp + 20, pyp - 4); ctx.lineTo(tx2, ty2); ctx.stroke();
      for (var bb = 0; bb < 8; bb++) {
        var bt = wt * bb / 8;
        ctx.fillStyle = 'rgba(226,234,244,.5)';
        ctx.fillRect(lerp(pxp + 30, tx2, bb / 8), lerp(pyp - 6, ty2, bb / 8) - 2 - Math.sin(NOW * 6 + bb) * 1.4, 1.6, 1.6);
      }
    }
    if (p.planes) {
      for (var pl = 0; pl < p.planes; pl++) {
        var php = (NOW * .12 + pl * .3) % 1.25;
        var plx = php * (W + 200) - 100;
        var ply = 90 + pl * 26 + Math.sin(php * 8) * 20;
        ctx.fillStyle = '#05060a';
        plane2(ctx, plx, ply, .8, 1, p.kind === 'carrier' ? 'fighter' : 'biplane', Math.sin(php * 8) * .2);
      }
    }
    if (p.snow) weather2(ctx, R, 'snow', 70, true);
  };

  SC.desert = function (ctx, t, p, R, S) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (p.night) { g.addColorStop(0, '#120d12'); g.addColorStop(.6, '#0c0a0e'); g.addColorStop(1, '#080607'); }
    else { g.addColorStop(0, '#38150c'); g.addColorStop(.42, '#652811'); g.addColorStop(.62, '#8f4c1c'); g.addColorStop(1, '#1c0e08'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (p.night) stars2(ctx, R, 60, .5);
    else {
      /* huge low sun with shimmer bands */
      var sx = W * .32, sy = H * .5;
      glow(ctx, sx, sy, 150, '240,150,60', .5);
      ctx.fillStyle = '#f2c078';
      ctx.beginPath(); ctx.arc(sx, sy, 52, Math.PI, 0); ctx.fill();
      for (var sh = 0; sh < 4; sh++) {
        ctx.fillStyle = 'rgba(56,21,12,.7)';
        ctx.fillRect(sx - 70, sy - 40 + sh * 12 + Math.sin(NOWQ * 6 + sh) * 1.6, 140, 3.4);
      }
    }
    /* dune planes with haze */
    function dune(y, amp, color, ph) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (var x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x * .008 + ph) * amp);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    }
    dune(H * .58, 13, p.night ? 'rgba(20,15,12,.9)' : 'rgba(70,32,14,.9)', 1);
    haze(ctx, H * .52, H * .62, p.night ? '14,10,10' : '120,60,24', .4);
    dune(H * .68, 17, p.night ? '#0d0a08' : '#2e1509', 3.4);
    dune(H * .8, 20, p.night ? '#080605' : '#170b06', 5.2);
    if (p.flashline) {
      for (var fl = 0; fl < 12; fl++) {
        var cyc = 1.1 + R(fl) * 1.3, ph2 = ((NOW + R(fl + 30) * 7) % cyc) / cyc;
        var fx = 30 + fl * (W - 60) / 11;
        if (ph2 < .12) { glow(ctx, fx, H * .57, 40 + R(fl) * 26, '255,200,110', .6 * (1 - ph2 / .12)); }
        if (ph2 > .1 && ph2 < .8) {
          ctx.fillStyle = 'rgba(60,50,42,' + (.3 * (1 - ph2)) + ')';
          ctx.beginPath(); ctx.arc(fx + ph2 * 10, H * .55 - ph2 * 26, 8 + ph2 * 14, 0, 7); ctx.fill();
        }
      }
    }
    /* armoured column with dust wake + tiny infantry file */
    var n = p.n || 5, dir = p.dir || 1;
    for (var i = 0; i < n; i++) {
      var tx = ((NOW * .028 * dir + i * .17 + .06) % 1.2); if (dir < 0) tx = 1.2 - tx;
      var vx = tx * (W + 200) - 100, vy = H * .76 + (i % 2) * 16;
      ctx.fillStyle = 'rgba(120,80,40,.16)';
      ctx.beginPath(); ctx.ellipse(vx - dir * 34, vy - 4, 34 + Math.sin(NOWQ * 5 + i) * 6, 10, 0, 0, 7); ctx.fill();
      tank2(ctx, vx, vy, 1.15 + (i % 2) * .3, dir, {});
    }
    for (var inf = 0; inf < 7; inf++) {
      var fx2 = ((NOW * .02 * dir + inf * .09 + .5) % 1.2); if (dir < 0) fx2 = 1.2 - fx2;
      figure2(ctx, fx2 * (W + 200) - 100, H * .87, 34, NOW * 1.4 + inf * .8, { helmet: true, rifle: inf % 2 === 0 });
    }
  };

  SC.winter = function (ctx, t, p, R, S) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#121722'); g.addColorStop(.55, '#1a2130'); g.addColorStop(1, '#0d1119');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    stars2(ctx, R, 30, .3);
    moon2(ctx, W * .18, 76, 22);
    cloudLayer(ctx, S, R, 40, 1, .007, '26,32,46', '84,92,110', 'wc');
    /* snowfield planes + birch clusters */
    ctx.fillStyle = 'rgba(224,230,240,.16)';
    ctx.beginPath(); ctx.moveTo(0, H * .6);
    for (var x = 0; x <= W; x += 60) ctx.lineTo(x, H * .6 + Math.sin(x * .01 + 2) * 10);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    var Rb = makeR(4123);
    for (var cl2 = 0; cl2 < 4; cl2++) {
      var bx = 80 + cl2 * 240 + Rb(cl2) * 60;
      for (var b2 = 0; b2 < 3; b2++) {
        var tx2 = bx + b2 * 16 + Rb(cl2 * 7 + b2) * 10, ty2 = H * .58 + Rb(cl2 + b2 + 9) * 16;
        var th = 54 + Rb(cl2 * 3 + b2) * 34;
        ctx.fillStyle = 'rgba(226,228,232,.6)';
        ctx.fillRect(tx2, ty2 - th, 3.4, th);
        ctx.fillStyle = 'rgba(20,22,28,.9)';
        for (var d2 = 0; d2 < 6; d2++) ctx.fillRect(tx2, ty2 - th + d2 * th / 6 + Rb(d2 + b2) * 5, 3.4, 2.2);
        ctx.strokeStyle = 'rgba(30,34,42,.8)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(tx2 + 1.7, ty2 - th); ctx.lineTo(tx2 + 1.7 + (Rb(b2) - .5) * 26, ty2 - th - 22); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(230,236,246,.34)'; ctx.fillRect(0, H * .74, W, H);
    /* blowing ground drift */
    for (var dft = 0; dft < 20; dft++) {
      var dx2 = ((NOW * (70 + R(dft) * 60)) + R(dft + 40) * W) % (W + 120) - 60;
      ctx.fillStyle = 'rgba(232,238,248,' + (.1 + R(dft + 80) * .12) + ')';
      ctx.fillRect(dx2, H * .76 + R(dft + 20) * (H * .2), 30 + R(dft + 60) * 40, 1.6);
    }
    if (p.tanks) {
      for (var tk = 0; tk < (p.tanks || 3); tk++) {
        var kx = ((NOW * .026 + tk * .23) % 1.15) * (W + 180) - 90;
        if ((p.dir || 1) < 0) kx = W - kx;
        tank2(ctx, kx, H * .78 + (tk % 2) * 13, 1.2, p.dir || 1, { color: '#20242c' });
      }
    }
    var n = p.n == null ? 9 : p.n, dir = p.dir || 1;
    for (var i = 0; i < n; i++) {
      var fx = ((NOW * .02 * dir + i * .1) % 1.12); if (dir < 0) fx = 1.12 - fx;
      var fy = H * .85 + (i % 3) * 7;
      figure2(ctx, fx * (W + 120) - 60, fy, 40 + (i % 3) * 6, NOW * 1.5 + i * 1.7,
        { helmet: !p.grim && i % 2 === 0, rifle: p.rifles && i % 2 === 0, bowed: p.grim, color: '#0a0c12' });
      /* breath puffs */
      if (Math.sin(NOWQ * 2.4 + i * 2.2) > .55) {
        var bh = 40 + (i % 3) * 6;
        ctx.fillStyle = 'rgba(226,232,240,.18)';
        ctx.beginPath(); ctx.arc(fx * (W + 120) - 60 + dir * 9, fy - bh * .82, 4.2, 0, 7); ctx.fill();
      }
    }
    weather2(ctx, R, 'snow', p.blizzard ? 170 : 90, true);
    if (p.blizzard) {
      for (var gust = 0; gust < 8; gust++) {
        var gx4 = ((NOW * 220 + gust * 160) % (W + 300)) - 150;
        ctx.fillStyle = 'rgba(230,236,246,.07)';
        ctx.beginPath(); ctx.ellipse(gx4, 90 + gust * 55, 130, 12, -.12, 0, 7); ctx.fill();
      }
    }
  };

  SC.air = function (ctx, t, p, R, S) {
    sky2(ctx, p.skyMode || (p.night ? 'night' : 'day'));
    if (p.night) stars2(ctx, R, 56, .5);
    /* fly BETWEEN cloud decks */
    cloudLayer(ctx, S, R, 30, 1.25, .012, p.night ? '20,24,36' : '48,54,66', p.night ? '64,70,88' : '118,124,138', 'aT');
    if (p.balloons) {
      for (var bl = 0; bl < 4; bl++) {
        var bx2 = 110 + bl * 236, by2 = 150 + Math.sin(NOW * .7 + bl) * 7;
        ctx.fillStyle = '#0a0b12';
        ctx.beginPath(); ctx.ellipse(bx2, by2, 36, 15, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx2 + 26, by2 - 5); ctx.lineTo(bx2 + 44, by2 - 1); ctx.lineTo(bx2 + 26, by2 + 6); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx2 + 20, by2 - 12); ctx.lineTo(bx2 + 32, by2 - 16); ctx.lineTo(bx2 + 24, by2 - 4); ctx.fill();
        ctx.strokeStyle = 'rgba(150,152,164,.4)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx2, by2 + 14); ctx.lineTo(bx2 - 12, H); ctx.stroke();
      }
    }
    if (p.contrails) {
      for (var ct = 0; ct < (p.contrails || 4); ct++) {
        var lead = ((NOW * .05 + ct * .16) % 1.3) * (W + 300) - 150;
        var cy = 84 + ct * 30;
        var trail = ctx.createLinearGradient(lead - 400, 0, lead, 0);
        trail.addColorStop(0, 'rgba(232,236,244,0)');
        trail.addColorStop(.8, 'rgba(232,236,244,.34)');
        trail.addColorStop(1, 'rgba(232,236,244,.06)');
        ctx.strokeStyle = trail; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(lead - 400, cy + 15); ctx.lineTo(lead - 16, cy + 1); ctx.stroke();
        ctx.fillStyle = '#0a0b10';
        plane2(ctx, lead, cy, .82, 1, 'b29');
      }
    }
    if (p.bombers) {
      /* vics of three, slight out-of-phase bob */
      for (var b = 0; b < p.bombers; b++) {
        var vic = Math.floor(b / 3), pos = b % 3;
        var bx = ((NOW * .04 + vic * .17) % 1.3) * (W + 260) - 130 + (pos === 0 ? 0 : (pos === 1 ? -34 : 34));
        var by = 120 + vic * 44 + (pos ? 12 : 0) + Math.sin(NOWQ * 2 + b) * 2.4;
        ctx.fillStyle = '#07080d';
        plane2(ctx, bx, by, 1.1, 1, 'bomber');
      }
    }
    if (p.fighters) {
      for (var f = 0; f < p.fighters; f++) {
        var php = (NOW * .16 + f * .19) % 1.35;
        var fdir = f % 2 ? -1 : 1;
        var fx = fdir > 0 ? php * (W + 260) - 130 : W + 130 - php * (W + 260);
        var fy = 190 + Math.sin(php * 6.4 + f) * 96;
        var bank = Math.cos(php * 6.4 + f) * .34;
        ctx.fillStyle = '#06070c';
        plane2(ctx, fx, fy, .72, fdir, f % 3 === 2 ? 'stuka' : 'fighter', bank);
        if (p.tracers && Math.sin(NOWQ * 8 + f * 4) > .35) {
          tracer(ctx, fx + fdir * 14, fy, fx + fdir * 120, fy + Math.sin(f) * 12, .8);
          if (Math.sin(NOWQ * 8 + f * 4) > .9) glow(ctx, fx + fdir * 120, fy + Math.sin(f) * 12, 6, '255,220,150', .8);
        }
      }
    }
    if (p.fall) {
      var ft = clamp(t * 1.15, 0, 1);
      var fxx = lerp(W * .74, W * .2, ft), fyy = lerp(110, H - 100, ft * ft);
      ctx.strokeStyle = 'rgba(70,60,54,.5)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(W * .74 + 24, 100);
      ctx.quadraticCurveTo(lerp(W * .74, fxx, .5) + 60, lerp(110, fyy, .4) - 30, fxx + 14, fyy - 6);
      ctx.stroke();
      ctx.fillStyle = '#06070c';
      plane2(ctx, fxx, fyy, .9, -1, 'bomber', .5 + ft * .8);
      flames(ctx, fxx - 6, fyy + 4, 20, 5, 13);
    }
    if (p.para) {
      var Rp2 = makeR(3355);
      /* the aircraft that dropped them cross above */
      for (var tr2 = 0; tr2 < 3; tr2++) {
        var txp = ((NOW * .06 + tr2 * .3) % 1.3) * (W + 260) - 130;
        ctx.fillStyle = '#07080d'; plane2(ctx, txp, 54 + tr2 * 16, .95, 1, 'bomber');
      }
      for (var pa = 0; pa < (p.para || 14); pa++) {
        var py = ((NOW * .05 + Rp2(pa) * .9) % 1) * (H - 140) + 60;
        var px = 80 + Rp2(pa + 40) * (W - 160) + Math.sin(NOW * .8 + pa) * 10;
        var sway = Math.sin(NOWQ * 2 + pa) * .16;
        ctx.save(); ctx.translate(px, py); ctx.rotate(sway);
        ctx.fillStyle = '#0a0b10';
        ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(0, 5, 14, 0); ctx.lineTo(12, 2); ctx.quadraticCurveTo(0, 7, -12, 2); ctx.fill();
        ctx.strokeStyle = 'rgba(10,11,16,.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-13, 1); ctx.lineTo(-2, 20); ctx.moveTo(13, 1); ctx.lineTo(2, 20); ctx.stroke();
        ctx.fillRect(-2.6, 18, 5.2, 8);
        ctx.restore();
      }
    }
    if (p.rocket) {
      var rt = (NOW * .22) % 1.1;
      var rx = W * .68 + rt * 60, ry = H - 60 - rt * (H + 120);
      var colg = ctx.createLinearGradient(W * .68, H - 40, rx, ry);
      colg.addColorStop(0, 'rgba(190,186,178,.4)'); colg.addColorStop(1, 'rgba(190,186,178,0)');
      ctx.strokeStyle = colg; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(W * .68, H - 40); ctx.quadraticCurveTo(W * .68 + 20, H * .5, rx, ry); ctx.stroke();
      ctx.fillStyle = '#0c0d12';
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(.5);
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(5, -4, 4, 6); ctx.lineTo(7, 12); ctx.lineTo(-7, 12); ctx.lineTo(-4, 6); ctx.quadraticCurveTo(-5, -4, 0, -16); ctx.fill();
      ctx.restore();
      glow(ctx, rx - 6, ry + 16, 22, '255,220,150', .95);
      glow(ctx, rx - 6, ry + 16, 60, '255,170,80', .3);
    }
    if (p.flak) flakField(ctx, R, 11, 300);
    cloudLayer(ctx, S, R, H - 170, 1.5, .02, p.night ? '14,17,26' : '34,38,48', p.night ? '46,52,68' : '90,96,110', 'aB');
    skyline2(ctx, S, R, H + 26, NOW * 3, 2);
  };

  SC.radio = function (ctx, t, p, R, S) {
    ctx.fillStyle = '#0b0906'; ctx.fillRect(0, 0, W, H);
    if (p.mic) {
      /* stage: podium, triple mics, towering wall shadow (Education for Death) */
      glow(ctx, W * .47, H * .3, 320, '222,196,140', .10);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var spot = ctx.createRadialGradient(W * .47, H * .58, 30, W * .47, H * .58, 330);
      spot.addColorStop(0, 'rgba(232,210,160,.30)'); spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H);
      ctx.restore();
      /* giant wall shadow of the speaker */
      ctx.fillStyle = 'rgba(3,2,2,.55)';
      var ga2 = Math.sin(NOWQ * 2.2) * .3;
      ctx.save(); ctx.translate(W * .6, H - 130); ctx.scale(2.6, 2.6);
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(-18, -60, 0, -64);
      ctx.quadraticCurveTo(16, -60, 22, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(2, -76, 15, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(14, -50); ctx.rotate(-.5 - ga2 * .4); ctx.fillRect(0, -5, 42, 9); ctx.restore();
      ctx.restore();
      /* podium + speaker */
      ctx.fillStyle = '#070503';
      ctx.beginPath(); ctx.moveTo(W * .38, H - 88); ctx.lineTo(W * .56, H - 88); ctx.lineTo(W * .54, H - 208); ctx.lineTo(W * .4, H - 208); ctx.closePath(); ctx.fill();
      for (var m2 = 0; m2 < 3; m2++) {
        var mx2 = W * .43 + m2 * 22;
        ctx.strokeStyle = '#070503'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(mx2, H - 208); ctx.lineTo(mx2 + 4, H - 238); ctx.stroke();
        ctx.fillStyle = '#070503';
        ctx.beginPath(); ctx.arc(mx2 + 5, H - 244, 7, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(214,196,150,.5)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(mx2 + 5, H - 244, 7, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = '#050403'; ctx.strokeStyle = '#050403';
      ctx.beginPath(); ctx.moveTo(W * .43, H - 208); ctx.quadraticCurveTo(W * .45, H - 268, W * .47, H - 272);
      ctx.quadraticCurveTo(W * .5, H - 268, W * .51, H - 208); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(W * .47, H - 282, 12, 0, 7); ctx.fill();
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * .5, H - 252); ctx.quadraticCurveTo(W * .55, H - 258 - ga2 * 26, W * .58, H - 250 - ga2 * 40); ctx.stroke();
      if (p.flagHalf !== 1) {
        ctx.fillStyle = '#0d0b08';
        ctx.fillRect(W * .12, 60, 60, 210); ctx.fillRect(W * .78, 60, 60, 210);
      }
    } else {
      /* parlor: wallpaper, framed prints, cathedral radio, armchair listener */
      var wall = sprite(S, 'wall', 480, 270, function (c, w2, h2) {
        c.fillStyle = '#0e0b07'; c.fillRect(0, 0, w2, h2);
        c.fillStyle = 'rgba(196,168,112,.05)';
        for (var wx2 = 0; wx2 < w2; wx2 += 26)
          for (var wy2 = 0; wy2 < h2; wy2 += 30)
            c.fillRect(wx2 + ((wy2 / 30) % 2) * 13, wy2, 2.4, 12);
      });
      ctx.drawImage(wall, 0, 0, W, H - 84);
      [[.14, .2], [.24, .16]].forEach(function (fr) {
        ctx.strokeStyle = 'rgba(186,158,104,.4)'; ctx.lineWidth = 3;
        ctx.strokeRect(W * fr[0], H * fr[1], 64, 48);
        ctx.fillStyle = 'rgba(24,20,14,.9)'; ctx.fillRect(W * fr[0] + 3, H * fr[1] + 3, 58, 42);
      });
      /* blackout curtain gap with cold shaft */
      ctx.fillStyle = '#060504'; ctx.fillRect(W * .8, 50, 130, H - 190);
      ctx.fillStyle = 'rgba(150,170,200,.10)'; ctx.fillRect(W * .845, 60, 16, H - 210);
      /* table + doily + cathedral radio */
      ctx.fillStyle = '#0a0705'; ctx.fillRect(W * .3, H - 152, 240, 14);
      ctx.fillRect(W * .33, H - 138, 12, 54); ctx.fillRect(W * .5, H - 138, 12, 54);
      ctx.fillStyle = 'rgba(226,212,180,.14)';
      ctx.beginPath(); ctx.ellipse(W * .41, H - 152, 74, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#141009';
      ctx.beginPath();
      ctx.moveTo(W * .345, H - 152); ctx.lineTo(W * .345, H - 250);
      ctx.quadraticCurveTo(W * .41, H - 306, W * .475, H - 250);
      ctx.lineTo(W * .475, H - 152); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(196,168,112,.5)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W * .355, H - 156); ctx.lineTo(W * .355, H - 248);
      ctx.quadraticCurveTo(W * .41, H - 296, W * .465, H - 248); ctx.lineTo(W * .465, H - 156); ctx.stroke();
      /* grille + glowing dial + knobs */
      ctx.fillStyle = 'rgba(196,168,112,.16)';
      for (var gr = 0; gr < 5; gr++) ctx.fillRect(W * .375 + gr * 10, H - 268, 4, 66);
      var dial = .72 + .1 * Math.sin(NOWQ * 7);
      ctx.fillStyle = 'rgba(232,182,92,' + dial + ')';
      ctx.fillRect(W * .372, H - 196, 62, 11);
      glow(ctx, W * .403, H - 190, 34, '232,182,92', .3 * dial);
      ctx.fillStyle = '#060504';
      ctx.beginPath(); ctx.arc(W * .383, H - 172, 4.6, 0, 7); ctx.arc(W * .428, H - 172, 4.6, 0, 7); ctx.fill();
      /* sound arcs */
      for (var wv = 0; wv < 4; wv++) {
        var wr = ((NOW * 46 + wv * 30) % 130) + 26;
        ctx.strokeStyle = 'rgba(224,192,130,' + clamp(.5 - wr / 300, 0, 1) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(W * .41, H - 226, wr, -.8, .8); ctx.stroke();
      }
      /* armchair + listener silhouette + cigarette */
      ctx.fillStyle = '#050403';
      ctx.beginPath();
      ctx.moveTo(W * .6, H - 84); ctx.lineTo(W * .6, H - 210);
      ctx.quadraticCurveTo(W * .64, H - 224, W * .66, H - 208);
      ctx.lineTo(W * .67, H - 160);
      ctx.quadraticCurveTo(W * .73, H - 172, W * .75, H - 152);
      ctx.lineTo(W * .78, H - 84); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(W * .655, H - 226, 13, 0, 7); ctx.fill();
      glow(ctx, W * .705, H - 186, 3.4, '255,140,60', .8 + .2 * Math.sin(NOWQ * 9));
      smokePlume(ctx, W * .705, H - 190, 61, false, .05);
      if (p.flagHalf) {
        ctx.strokeStyle = '#050403'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(W * .86, H - 130); ctx.lineTo(W * .86, 66); ctx.stroke();
        ctx.fillStyle = '#1c1710';
        ctx.beginPath(); ctx.moveTo(W * .862, 200);
        for (var fx2 = 0; fx2 <= 74; fx2 += 8) ctx.lineTo(W * .862 + fx2, 200 + Math.sin(NOWQ * 3 + fx2 * .12) * 4);
        for (var fx3 = 74; fx3 >= 0; fx3 -= 8) ctx.lineTo(W * .862 + fx3, 246 + Math.sin(NOWQ * 3 + fx3 * .12) * 4);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.fillStyle = '#070604'; ctx.fillRect(0, H - 86, W, 86);
    ctx.fillStyle = 'rgba(196,168,112,.06)'; ctx.fillRect(0, H - 86, W, 3);
  };

  SC.march = function (ctx, t, p, R, S) {
    var vict = p.mood === 'victory';
    sky2(ctx, vict ? 'dawn' : 'dusk');
    cloudLayer(ctx, S, R, 30, 1, .008, vict ? '70,34,20' : '26,26,36', vict ? '190,110,50' : '70,72,86', 'mc');
    /* boulevard facades in perspective */
    skyline2(ctx, S, R, H - 150, NOW * 2, 1);
    haze(ctx, H - 210, H - 148, vict ? '110,52,26' : '22,24,34', .4);
    var fac = sprite(S, 'fac', W, 130, function (c) {
      c.fillStyle = '#08080c'; c.fillRect(0, 0, W, 130);
      var Rf = makeR(6612);
      for (var b = 0; b < 16; b++) {
        var bx = b * 62, bh = 90 + Rf(b) * 40;
        c.fillStyle = '#08080c'; c.fillRect(bx, 130 - bh, 58, bh);
        for (var wnd = 0; wnd < 8; wnd++) {
          c.fillStyle = 'rgba(' + (Rf(b * 9 + wnd) > .72 ? '216,170,92,.5' : '26,26,34,.9') + ')';
          c.fillRect(bx + 7 + (wnd % 3) * 16, 130 - bh + 12 + Math.floor(wnd / 3) * 26, 9, 14);
        }
        c.fillStyle = 'rgba(180,160,120,.12)'; c.fillRect(bx, 130 - bh, 58, 3);
      }
    });
    ctx.drawImage(fac, 0, H - 178);
    ctx.fillStyle = '#0a0a0e'; ctx.fillRect(0, H - 60, W, 60);
    /* cobbles hint */
    ctx.strokeStyle = 'rgba(180,170,150,.05)';
    for (var cb = 0; cb < 5; cb++) {
      ctx.beginPath(); ctx.ellipse(W / 2, H + 60, 330 + cb * 90, 56 + cb * 22, 0, Math.PI, 0, true); ctx.stroke();
    }
    if (p.snow) weather2(ctx, R, 'snow', 80, true);
    /* cheering crowd lines the route (victory) */
    if (vict) {
      for (var cr = 0; cr < 34; cr++) {
        var crx = 6 + cr * 29 + R(cr) * 8;
        var wave = Math.sin(NOWQ * 3 + cr) > .3;
        figure2(ctx, crx, H - 118 + R(cr + 50) * 6, 24, 0, { still: true, cap: cr % 4 === 0 });
        if (wave) { ctx.fillStyle = '#050505'; ctx.fillRect(crx + 4, H - 148 - R(cr) * 6, 2.4, 10); }
      }
    }
    /* column rows — in step (victory) or ragged (grim) */
    var rows = 3;
    for (var r2 = 0; r2 < rows; r2++) {
      var y = H - 88 + r2 * 24, hgt = 42 + r2 * 9;
      var speed = (p.mood === 'grim' ? .012 : .02) + r2 * .004, dir = p.dir || 1;
      for (var i = 0; i < 12; i++) {
        var fx = ((NOW * speed * dir + i * .088 + r2 * .028 + (p.mood === 'grim' ? R(i + r2 * 7) * .02 : 0)) % 1.12);
        if (dir < 0) fx = 1.12 - fx;
        var phase = p.mood === 'grim' ? NOW * .9 + i * 1.3 : NOW * 1.9 + r2 * .5;  /* in step per row */
        figure2(ctx, fx * (W + 130) - 65, y, hgt, phase,
          { bowed: p.mood === 'grim', helmet: vict && i % 2 === 0, rifle: vict && i % 3 === 0,
            color: r2 === rows - 1 ? '#040405' : '#08080b', rim: vict ? .7 : 0 });
        if (p.flags && i % 4 === 1 && r2 === 1) {
          var px2 = fx * (W + 130) - 65;
          ctx.strokeStyle = '#050505'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(px2, y - hgt); ctx.lineTo(px2 + 4, y - hgt - 52); ctx.stroke();
          ctx.fillStyle = vict ? '#5e1a14' : '#15120e';
          ctx.beginPath(); ctx.moveTo(px2 + 4, y - hgt - 52);
          for (var ff = 0; ff <= 36; ff += 6) ctx.lineTo(px2 + 4 + ff, y - hgt - 52 + 3 + Math.sin(NOWQ * 4 + ff * .2 + i) * 3.4);
          for (var ff2 = 36; ff2 >= 0; ff2 -= 6) ctx.lineTo(px2 + 4 + ff2, y - hgt - 30 + Math.sin(NOWQ * 4 + ff2 * .2 + i) * 3.4);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    if (p.guards) {
      for (var gd = 0; gd < 4; gd++)
        figure2(ctx, 80 + gd * 250, H - 66, 52, 0, { still: true, rifle: true, helmet: true, color: '#030304' });
    }
    haze(ctx, H - 46, H, '3,3,5', .5);
  };

  SC.memorial = function (ctx, t, p, R, S) {
    ctx.fillStyle = '#040404'; ctx.fillRect(0, 0, W, H);
    var vg = ctx.createRadialGradient(W / 2, H * .58, 60, W / 2, H * .58, 620);
    vg.addColorStop(0, 'rgba(26,22,18,.5)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (p.train) {
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, H * .46, W, 2.4);
      for (var c = 0; c < 7; c++) {
        ctx.fillRect(50 + c * 128, H * .46 - 30, 106, 30);
        ctx.fillStyle = 'rgba(20,20,24,.9)'; ctx.fillRect(50 + c * 128 + 44, H * .46 - 24, 14, 8); ctx.fillStyle = '#0a0a0c';
      }
      ctx.fillRect(12, H * .46 - 36, 34, 36);
      glow(ctx, 20, H * .46 - 20, 10, '210,180,120', .12);
    }
    ashFall(ctx, R, 80);
    var nC = p.candles == null ? 7 : p.candles;
    for (var i = 0; i < nC; i++) {
      var cx = W / 2 + (i - (nC - 1) / 2) * 72, cy = H - 108;
      glow(ctx, cx, cy - 12, 44, '224,172,90', .22 + .05 * Math.sin(NOWQ * 8 + i * 2.4));
      ctx.fillStyle = 'rgba(238,228,206,.9)';
      ctx.fillRect(cx - 3.4, cy, 6.8, 30);
      ctx.fillStyle = 'rgba(238,228,206,.4)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 31, 8, 2.4, 0, 0, 7); ctx.fill();
      var fl2 = Math.sin(NOWQ * 8.6 + i * 2.4) * 2;
      var grd2 = ctx.createLinearGradient(cx, cy - 4, cx, cy - 18);
      grd2.addColorStop(0, 'rgba(255,226,150,.95)'); grd2.addColorStop(1, 'rgba(226,120,40,.08)');
      ctx.fillStyle = grd2;
      ctx.beginPath();
      ctx.moveTo(cx - 2.6, cy - 3);
      ctx.quadraticCurveTo(cx - 3, cy - 11, cx + fl2 * .5, cy - 18);
      ctx.quadraticCurveTo(cx + 3, cy - 11, cx + 2.6, cy - 3);
      ctx.closePath(); ctx.fill();
    }
    (p.lines || []).forEach(function (L, i) {
      var appear = clamp(t * (p.lines.length + 1.6) - i * 1.05, 0, 1);
      ctx.save(); ctx.globalAlpha = appear * .95;
      if (i === 0) letterpress(ctx, L._text, W / 2, H * .3, 27, { sp: 4 });
      else {
        ctx.font = 'italic 20px Georgia, serif'; ctx.textAlign = 'center';
        try { ctx.letterSpacing = '1px'; } catch (e) {}
        ctx.fillStyle = 'rgba(222,212,190,.92)';
        ctx.fillText(L._text, W / 2, H * .3 + i * 46);
      }
      ctx.restore();
    });
  };

  SC.landing = function (ctx, t, p, R, S) {
    sky2(ctx, p.night ? 'night' : 'day');
    if (p.night) stars2(ctx, R, 36, .4);
    cloudLayer(ctx, S, R, 24, 1.1, .01, p.night ? '18,22,32' : '66,72,84', p.night ? '54,60,76' : '150,156,170', 'lc');
    var horizon = H * .46;
    if (p.night) haze(ctx, horizon - 40, horizon + 6, '20,26,36', .5);
    else { haze(ctx, horizon - 64, horizon, '138,146,160', .34); haze(ctx, horizon - 14, horizon + 10, '182,190,202', .16); }
    seaLayers(ctx, horizon, ['#101a28', '#0a1018'], null);
    /* smoke bank drifting along shore */
    for (var sm = 0; sm < 4; sm++) {
      var smx = ((NOW * 8 + sm * 260) % (W + 400)) - 200;
      ctx.fillStyle = 'rgba(60,58,54,.14)';
      ctx.beginPath(); ctx.ellipse(smx, H * .6 - sm * 8, 150, 22, 0, 0, 7); ctx.fill();
    }
    /* beach */
    ctx.fillStyle = p.jungle ? '#101408' : '#191410';
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * .84); ctx.lineTo(W * .4, H * .7);
    ctx.lineTo(W, H * .64); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(214,200,170,.05)';
    ctx.beginPath(); ctx.moveTo(0, H * .86); ctx.lineTo(W * .4, H * .72); ctx.lineTo(W, H * .66); ctx.lineTo(W, H * .68); ctx.lineTo(W * .4, H * .745); ctx.lineTo(0, H * .885); ctx.fill();
    if (p.cliff) {
      ctx.fillStyle = '#070708';
      ctx.beginPath(); ctx.moveTo(W * .58, H * .66); ctx.lineTo(W * .66, H * .4); ctx.lineTo(W * .78, H * .3);
      ctx.lineTo(W * .9, H * .26); ctx.lineTo(W, H * .28); ctx.lineTo(W, H * .66); ctx.closePath(); ctx.fill();
      /* pillbox slit muzzle flicker */
      ctx.fillStyle = '#0c0c0e'; ctx.fillRect(W * .8, H * .3, 40, 16);
      if (Math.sin(NOWQ * 12) > .1) glow(ctx, W * .8, H * .308, 13, '255,214,140', .8);
    }
    if (p.jungle) {
      ctx.strokeStyle = '#050705'; ctx.lineWidth = 5; ctx.fillStyle = '#050705';
      for (var pj = 0; pj < 6; pj++) {
        var pxj = W * .55 + pj * 74, pyj = H * .68 - pj * 2;
        ctx.beginPath(); ctx.moveTo(pxj, pyj);
        ctx.quadraticCurveTo(pxj + 8 + Math.sin(NOWQ * 1.4 + pj) * 2, pyj - 64, pxj + 24, pyj - 92); ctx.stroke();
        for (var fr = 0; fr < 6; fr++) {
          var fa = -1.4 + fr * .5;
          ctx.beginPath(); ctx.moveTo(pxj + 24, pyj - 92);
          ctx.quadraticCurveTo(pxj + 24 + Math.cos(fa) * 30, pyj - 96 + Math.sin(fa) * 22 - 8,
            pxj + 24 + Math.cos(fa) * 52, pyj - 92 + Math.sin(fa) * 34);
          ctx.lineWidth = 3.4; ctx.stroke();
        }
      }
    }
    /* obstacles: hedgehogs + wire */
    var Ro = makeR(9218);
    for (var ob = 0; ob < 6; ob++) {
      var ox = W * .34 + ob * 92 + Ro(ob) * 30, oy = H * .7 + Ro(ob + 8) * 40;
      ctx.strokeStyle = '#07080b'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
      [[-.6, .5], [.5, .55], [0, -.62]].forEach(function (ang) {
        ctx.beginPath(); ctx.moveTo(ox - Math.cos(ang[0]) * 15, oy - Math.sin(ang[0]) * 15 * ang[1] - 8);
        ctx.lineTo(ox + Math.cos(ang[0]) * 15, oy + Math.sin(ang[0]) * 15 * ang[1]); ctx.stroke();
      });
    }
    ctx.strokeStyle = 'rgba(10,11,14,.8)'; ctx.lineWidth = 1.4;
    for (var wr2 = 0; wr2 < 22; wr2++) {
      var wx3 = W * .3 + wr2 * 26;
      ctx.beginPath(); ctx.arc(wx3, H * .78 + Math.sin(wr2) * 6, 7, 0, 7); ctx.stroke();
    }
    /* landing craft waves + wading silhouettes */
    for (var b = 0; b < (p.craft || 3); b++) {
      var bt = clamp(t * 1.05 - b * .13, 0, 1);
      var bx = lerp(-90, W * .3, easeOut(bt)) + b * 54, by = horizon + 44 + b * 32;
      ctx.fillStyle = '#04050a';
      ctx.beginPath();
      ctx.moveTo(bx - 42, by - 20); ctx.lineTo(bx + 40, by - 20); ctx.lineTo(bx + 44, by - 2);
      ctx.lineTo(bx - 46, by - 2); ctx.closePath(); ctx.fill();
      ctx.fillRect(bx - 46, by - 24, 8, 6);
      ctx.fillStyle = 'rgba(206,216,228,.25)';
      ctx.beginPath(); ctx.ellipse(bx - 46, by - 1, 13, 3.4, 0, 0, 7); ctx.fill();
      var ramp = clamp((bt - .82) * 6.2, 0, 1);
      ctx.save(); ctx.translate(bx + 42, by - 20); ctx.rotate(ramp * 1.15);
      ctx.fillStyle = '#04050a'; ctx.fillRect(0, 0, 4, 20); ctx.restore();
      if (ramp > .5) {
        for (var s3 = 0; s3 < 5; s3++) {
          var sxw = bx + 54 + s3 * 19 + ramp * 26 + Math.sin(NOWQ * 1.4 + s3) * 2;
          var syw = by + 3 + (s3 % 2) * 4;
          /* wading: waist-deep, only torso shows near water */
          figure2(ctx, sxw, syw, 30, NOW * 1.6 + s3, { helmet: true, rifle: true });
          ctx.fillStyle = 'rgba(16,24,36,.85)';
          ctx.fillRect(sxw - 9, syw - 8, 18, 9);
          ctx.fillStyle = 'rgba(206,216,228,.2)';
          ctx.beginPath(); ctx.ellipse(sxw, syw - 7, 10, 2.4, 0, 0, 7); ctx.fill();
        }
      }
    }
    /* incoming fire: tracer fans + splashes + sand geysers */
    if (p.tracers !== false) {
      var srcX = p.cliff ? W * .8 : W * .9, srcY = p.cliff ? H * .31 : H * .6;
      for (var tr3 = 0; tr3 < 6; tr3++) {
        if (Math.sin(NOWQ * 7 + tr3 * 2.4) < .2) continue;
        tracer(ctx, srcX, srcY + R(tr3 + 4) * 20, W * .28 + R(tr3 + 9) * 200, H * .62 + R(tr3 + 14) * 60, .6);
      }
      for (var spl = 0; spl < 3; spl++) {
        var cyc2 = 2 + R(spl + 60) * 1.6, ph3 = ((NOW + R(spl + 70) * 8) % cyc2) / cyc2;
        splash(ctx, W * (.18 + R(spl + 80) * .3), horizon + 50 + R(spl + 90) * 50, ph3, spl === 0);
      }
      for (var gey = 0; gey < 2; gey++) {
        var cyc3 = 2.6 + R(gey + 100) * 2, ph4 = ((NOW + R(gey + 110) * 9) % cyc3) / cyc3;
        if (ph4 < .5) {
          var gup = ph4 < .2 ? easeOut(ph4 / .2) : 1 - (ph4 - .2) / .3;
          var gx5 = W * .5 + R(gey + 120) * W * .3, gy5 = H * .74 + R(gey + 130) * 30;
          ctx.fillStyle = 'rgba(96,84,64,' + (.5 * gup) + ')';
          ctx.beginPath(); ctx.ellipse(gx5, gy5 - gup * 30, 9, 28 * gup, 0, 0, 7); ctx.fill();
        }
      }
    }
    if (p.night) {
      /* hanging parachute flare — Bashir amber */
      var flx = W * .55 + Math.sin(NOW * .8) * 30, fly = 90 + (NOW * 7 % 60);
      glow(ctx, flx, fly, 120, '255,170,70', .30);
      glow(ctx, flx, fly, 26, '255,220,150', .8);
      ctx.strokeStyle = 'rgba(255,200,120,.4)';
      ctx.beginPath(); ctx.arc(flx, fly - 16, 12, Math.PI, 0); ctx.stroke();
    }
  };

  SC.flash = function (ctx, t, p, R, S) {
    /* Barefoot Gen protocol: silence, white, drained colour, black rain */
    function ruins(alpha) {
      var Rr = makeR(5150);
      ctx.fillStyle = 'rgba(12,11,11,' + alpha + ')';
      var x = 0, i = 0;
      while (x < W) {
        var bw = 30 + Rr(i) * 70, bh = 14 + Rr(i + 30) * 60;
        ctx.beginPath();
        ctx.moveTo(x, H - 64);
        ctx.lineTo(x, H - 64 - bh * .6);
        ctx.lineTo(x + bw * .3, H - 64 - bh);
        ctx.lineTo(x + bw * .44, H - 64 - bh * .4);
        ctx.lineTo(x + bw * .7, H - 64 - bh * .75);
        ctx.lineTo(x + bw, H - 64 - bh * .2);
        ctx.lineTo(x + bw, H - 64);
        ctx.closePath(); ctx.fill();
        if (Rr(i + 60) > .72) { ctx.fillRect(x + bw * .5, H - 64 - bh - 16, 2.6, bh + 16); }
        x += bw + 6; i++;
      }
      ctx.fillRect(0, H - 66, W, 66);
    }
    if (t < .2) {
      sky2(ctx, 'night'); stars2(ctx, R, 60, .5);
      if (p.tower) {
        ctx.strokeStyle = '#07080c'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 17, H - 74); ctx.lineTo(W / 2, H - 230); ctx.lineTo(W / 2 + 17, H - 74);
        ctx.moveTo(W / 2 - 11, H - 128); ctx.lineTo(W / 2 + 11, H - 128);
        ctx.moveTo(W / 2 - 6, H - 180); ctx.lineTo(W / 2 + 6, H - 180);
        ctx.stroke();
        ctx.fillStyle = '#07080c'; ctx.fillRect(W / 2 - 7, H - 242, 14, 12);
      }
      if (p.city) { skyline2(ctx, S, R, H - 64, 0, 2, .4); }
      ctx.fillStyle = '#0a0908'; ctx.fillRect(0, H - (p.city ? 60 : 72), W, 80);
      if (p._pre) {
        ctx.font = '13px "Courier New", monospace'; ctx.textAlign = 'center';
        try { ctx.letterSpacing = '3px'; } catch (e) {}
        ctx.fillStyle = 'rgba(226,216,190,.75)';
        ctx.fillText(p._pre, W / 2, H * .26);
      }
    } else if (t < .3) {
      /* the silent white — negative frame */
      ctx.fillStyle = '#fbf7ea'; ctx.fillRect(0, 0, W, H);
      var neg = clamp((t - .2) / .1, 0, 1);
      if (neg > .35) {
        ctx.fillStyle = 'rgba(20,18,16,' + ((neg - .35) * .9) + ')';
        if (p.city) skyline2(ctx, S, R, H - 64, 0, 2, 0);
        if (p.tower) { ctx.fillRect(W / 2 - 2, H - 230, 4, 160); }
      }
    } else {
      var ft = (t - .3) / .7;
      var skyTop = [250, 246, 236], skyBot = [190, 168, 140];
      function mix(c1, target, k) { return Math.round(lerp(c1, target, k)); }
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgb(' + mix(skyTop[0], 44, ft) + ',' + mix(skyTop[1], 40, ft) + ',' + mix(skyTop[2], 38, ft) + ')');
      g.addColorStop(1, 'rgb(' + mix(skyBot[0], 26, ft) + ',' + mix(skyBot[1], 24, ft) + ',' + mix(skyBot[2], 22, ft) + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      /* distant slow column of smoke — muted, no spectacle */
      var colA = .3 + ft * .4;
      var cg = ctx.createLinearGradient(W * .5, H, W * .5, 40);
      cg.addColorStop(0, 'rgba(50,44,40,' + colA + ')');
      cg.addColorStop(1, 'rgba(50,44,40,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(W * .47, H - 60);
      ctx.quadraticCurveTo(W * .45, H * .55, W * .42 + Math.sin(NOW * .4) * 6, 150);
      ctx.quadraticCurveTo(W * .5, 60, W * .58 - Math.sin(NOW * .3) * 6, 150);
      ctx.quadraticCurveTo(W * .55, H * .55, W * .53, H - 60);
      ctx.closePath(); ctx.fill();
      ruins(.6 + ft * .4);
      /* black rain */
      if (ft > .25) {
        for (var i = 0; i < 70; i++) {
          var x = (R(i) * (W + 60) - 30 + NOW * 12) % (W + 60);
          var y = (R(i + 60) * H + NOW * (180 + R(i + 20) * 120)) % H;
          ctx.strokeStyle = 'rgba(22,20,20,' + (.3 + R(i + 90) * .3) + ')';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1, y + 10); ctx.stroke();
        }
      }
      ashFall(ctx, R, 60, '120,112,104');
    }
  };

  SC.deck = function (ctx, t, p, R, S) {
    sky2(ctx, 'day');
    cloudLayer(ctx, S, R, 50, 1.1, .008, '52,58,68', '124,130,142', 'dk');
    /* anchored fleet on the horizon */
    var horizon = H * .5;
    haze(ctx, horizon - 44, horizon, '30,36,46', .5);
    seaLayers(ctx, horizon, ['#18222e', '#0d141c'], null);
    for (var f2 = 0; f2 < 4; f2++) ship2(ctx, 90 + f2 * 240, horizon - 2, .5, f2 % 2 ? 'carrier' : 'warship', { wake: false, color: 'rgba(14,18,26,.8)' });
    /* the deck: converging planks, rail, 16-inch guns overhead */
    ctx.fillStyle = '#151a22';
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * .66); ctx.lineTo(W, H * .6); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(210,214,222,.07)';
    for (var pl2 = 0; pl2 < 9; pl2++) {
      ctx.beginPath(); ctx.moveTo(W * .5 + (pl2 - 4) * 30, H * .62);
      ctx.lineTo(W * .5 + (pl2 - 4) * 150, H + 30); ctx.stroke();
    }
    ctx.strokeStyle = '#0c0f15'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, H * .655); ctx.lineTo(W, H * .597); ctx.stroke();
    for (var rl = 0; rl < 20; rl++) { ctx.beginPath(); ctx.moveTo(rl * 50, H * .657 - rl * .14); ctx.lineTo(rl * 50, H * .69); ctx.stroke(); }
    /* guns overhead in perspective */
    ctx.fillStyle = '#0a0d13';
    for (var g2 = 0; g2 < 3; g2++) {
      ctx.save();
      ctx.translate(-40, 40 + g2 * 34); ctx.rotate(-.13);
      var gg = ctx.createLinearGradient(0, 0, W * .62, 0);
      gg.addColorStop(0, '#080a10'); gg.addColorStop(1, '#10141c');
      ctx.fillStyle = gg;
      ctx.fillRect(0, 0, W * .6, 26 - g2 * 3);
      ctx.fillRect(W * .6, 5, W * .1, 14 - g2 * 2);
      ctx.restore();
    }
    ctx.fillStyle = '#070a10';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * .34, 0); ctx.lineTo(W * .1, H * .34); ctx.lineTo(0, H * .4); ctx.closePath(); ctx.fill();
    /* table with white cloth + delegations */
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath(); ctx.moveTo(W * .36, H * .6); ctx.lineTo(W * .62, H * .585);
    ctx.lineTo(W * .65, H * .66); ctx.lineTo(W * .33, H * .676); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(30,30,34,.85)'; ctx.fillRect(W * .45, H * .6, 34, 5);
    figure2(ctx, W * .3, H * .73, 78, 0, { still: true, cap: true });
    figure2(ctx, W * .24, H * .72, 72, 0, { still: true, cap: true });
    figure2(ctx, W * .69, H * .72, 76, 0, { still: true });
    figure2(ctx, W * .75, H * .71, 70, 0, { still: true });
    for (var i = 0; i < 9; i++) figure2(ctx, W * .1 + i * 88, H * .82, 56, 0, { still: true, helmet: i % 3 === 0, cap: i % 3 === 1 });
    /* massed flypast at the end */
    if (t > .64) {
      var fp = (t - .64) / .36;
      for (var fpl = 0; fpl < 15; fpl++) {
        var fx = fp * (W + 420) - 210 + (fpl % 5) * 46;
        var fy = 52 + Math.floor(fpl / 5) * 26;
        ctx.fillStyle = '#0a0c12';
        plane2(ctx, fx, fy, .55, 1, fpl % 5 === 2 ? 'b29' : 'fighter');
      }
    }
  };

  SC.noir = function (ctx, t, p, R, S) {
    ctx.fillStyle = '#080706'; ctx.fillRect(0, 0, W, H);
    if (p.tunnel) {
      ctx.fillStyle = '#020202'; ctx.fillRect(0, 0, W, H);
      /* shoring props rhythm + rail glints under sweeping torches */
      for (var b = 0; b < 3; b++) {
        var bx = ((NOW * .09 + b * .33) % 1) * W;
        glow(ctx, bx, H * .58 + Math.sin(NOW * 1.1 + b) * 24, 66, '228,206,156', .22);
        glow(ctx, bx, H * .58 + Math.sin(NOW * 1.1 + b) * 24, 18, '244,230,190', .5);
      }
      ctx.fillStyle = 'rgba(40,34,26,.9)';
      for (var pr = 0; pr < 8; pr++) {
        ctx.fillRect(40 + pr * 120, H * .2, 10, H * .6);
        ctx.fillRect(28 + pr * 120, H * .2 - 8, 34, 8);
      }
      ctx.fillStyle = 'rgba(206,196,170,.12)'; ctx.fillRect(0, H * .76, W, 3);
      ctx.fillStyle = 'rgba(206,196,170,.07)'; ctx.fillRect(0, H * .8, W, 2.4);
      return;
    }
    /* venetian blinds: volumetric shafts + wall stripes + motes */
    ctx.save();
    ctx.translate(W * .64, -40); ctx.rotate(.44);
    for (var s6 = 0; s6 < 9; s6++) {
      var wob = .07 + .02 * Math.sin(NOW * .5 + s6);
      var sg = ctx.createLinearGradient(-500, 0, 640, 0);
      sg.addColorStop(0, 'rgba(214,188,136,0)');
      sg.addColorStop(.4, 'rgba(214,188,136,' + wob + ')');
      sg.addColorStop(1, 'rgba(214,188,136,' + (wob * 1.6) + ')');
      ctx.fillStyle = sg;
      ctx.fillRect(-500, s6 * 58, 1140, 26);
    }
    ctx.restore();
    for (var mote = 0; mote < 30; mote++) {
      var mR = R(mote + 300);
      var mx = W * .4 + mR * 470 + Math.sin(NOW * .4 + mote) * 12;
      var my = (mR * 430 + NOW * 6) % 460 + 40;
      ctx.fillStyle = 'rgba(222,200,150,' + (.13 * R(mote + 400)) + ')';
      ctx.fillRect(mx, my, 1.3, 1.3);
    }
    /* window frame hint */
    ctx.fillStyle = 'rgba(6,5,4,.8)';
    ctx.fillRect(W * .70, 30, 10, H * .5);
    ctx.fillRect(W * .55, H * .26, W * .4, 8);
    if (p.clock) {
      ctx.strokeStyle = 'rgba(216,200,164,.6)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(W * .2, 122, 40, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(216,200,164,.5)';
      for (var hh = 0; hh < 12; hh++) {
        ctx.fillRect(W * .2 + Math.cos(hh * .524) * 34 - 1, 122 + Math.sin(hh * .524) * 34 - 1, 2.4, 2.4);
      }
      ctx.beginPath(); ctx.moveTo(W * .2, 122);
      ctx.lineTo(W * .2 + Math.cos(Q(NOW) * 1.6 - 1.57) * 29, 122 + Math.sin(Q(NOW) * 1.6 - 1.57) * 29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * .2, 122);
      ctx.lineTo(W * .2 + Math.cos(NOW * .12 - .9) * 20, 122 + Math.sin(NOW * .12 - .9) * 20); ctx.stroke();
      /* pendulum */
      ctx.strokeStyle = 'rgba(216,200,164,.4)';
      var pang = Math.sin(NOW * 3.4) * .3;
      ctx.beginPath(); ctx.moveTo(W * .2, 166);
      ctx.lineTo(W * .2 + Math.sin(pang) * 34, 166 + Math.cos(pang) * 34); ctx.stroke();
      ctx.beginPath(); ctx.arc(W * .2 + Math.sin(pang) * 34, 166 + Math.cos(pang) * 34, 5, 0, 7); ctx.fill();
    }
    /* desk: banker lamp pool, papers, typewriter, phone */
    ctx.fillStyle = '#0d0b08';
    ctx.beginPath(); ctx.moveTo(W * .1, H - 150); ctx.lineTo(W * .58, H - 158); ctx.lineTo(W * .62, H - 86); ctx.lineTo(W * .07, H - 80); ctx.closePath(); ctx.fill();
    glow(ctx, W * .22, H - 168, 90, '226,196,130', .3);
    ctx.fillStyle = '#060504';
    ctx.fillRect(W * .17, H - 208, 5, 44);
    ctx.beginPath(); ctx.ellipse(W * .2, H - 206, 26, 9, -.2, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(240,230,204,.85)';
    ctx.save(); ctx.translate(W * .27, H - 150); ctx.rotate(-.06); ctx.fillRect(-30, -18, 62, 38); ctx.restore();
    ctx.fillStyle = 'rgba(240,230,204,.6)';
    ctx.save(); ctx.translate(W * .35, H - 144); ctx.rotate(.1); ctx.fillRect(-24, -14, 50, 30); ctx.restore();
    ctx.fillStyle = 'rgba(30,26,20,.9)';
    for (var ln2 = 0; ln2 < 4; ln2++) ctx.fillRect(W * .245, H - 162 + ln2 * 7, 44, 1.4);
    /* typewriter silhouette */
    ctx.fillStyle = '#070604';
    ctx.fillRect(W * .45, H - 172, 66, 22);
    ctx.fillRect(W * .455, H - 184, 56, 10);
    ctx.fillRect(W * .47, H - 192, 30, 6);
    /* standing figure backlit at the window */
    figure2(ctx, W * .78, H - 84, 168, 0, { still: true, color: '#040403', rim: -1.2, cap: p.desk ? false : true });
    smokePlume(ctx, W * .8, H - 240, 44, false, -.08);
    ctx.fillStyle = '#060505'; ctx.fillRect(0, H - 84, W, 84);
  };

  SC.train = function (ctx, t, p, R, S) {
    sky2(ctx, p.grim ? 'night' : 'dusk');
    stars2(ctx, R, 44, .4);
    moon2(ctx, W * .15, 82, 17);
    cloudLayer(ctx, S, R, 40, .9, .006, '18,20,30', '58,62,78', 'tc');
    ctx.fillStyle = '#090a0f';
    ctx.beginPath(); ctx.moveTo(0, H * .56);
    for (var x = 0; x <= W; x += 50) ctx.lineTo(x, H * .56 + Math.sin(x * .006 + 2) * 16);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    if (p.snow !== 0) { ctx.fillStyle = 'rgba(226,232,242,.12)'; ctx.fillRect(0, H * .6, W, H); }
    /* embankment + track */
    ctx.fillStyle = '#0c0d12';
    ctx.beginPath(); ctx.moveTo(0, H * .78); ctx.lineTo(W, H * .74); ctx.lineTo(W, H * .82); ctx.lineTo(0, H * .86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#14151b'; ctx.fillRect(0, H * .765, W, 3);
    var off = -((NOW * 66) % 172);
    /* locomotive: boiler, cab, drivers with connecting rod */
    var ly = H * .765;
    ctx.fillStyle = '#050506';
    ctx.fillRect(off - 190, ly - 46, 96, 34);                    /* boiler */
    ctx.beginPath(); ctx.arc(off - 190, ly - 29, 17, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    ctx.fillRect(off - 110, ly - 58, 30, 46);                    /* cab */
    ctx.fillRect(off - 176, ly - 62, 10, 18);                    /* stack */
    ctx.fillRect(off - 148, ly - 54, 8, 10);                     /* dome */
    var wA = Q(NOW * 2.2) * 6.283;
    [[-172, 8], [-150, 8], [-128, 8]].forEach(function (wp, wi) {
      ctx.beginPath(); ctx.arc(off + wp[0], ly - 9, wp[1], 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(210,200,180,.25)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(off + wp[0], ly - 9, wp[1] - 2.4, 0, 7); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(190,180,160,.4)'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(off - 172 + Math.cos(wA) * 5, ly - 9 + Math.sin(wA) * 5);
    ctx.lineTo(off - 128 + Math.cos(wA) * 5, ly - 9 + Math.sin(wA) * 5);
    ctx.stroke();
    if (!p.grim) glow(ctx, off - 104, ly - 14, 14, '255,170,80', .5 + .2 * Math.sin(NOWQ * 11));
    glow(ctx, off - 196, ly - 32, 8, '236,220,180', .5);
    /* cars */
    for (var c = 0; c < 9; c++) {
      var cx = off + c * 150 - 60;
      if (p.industrial && c % 2) {
        ctx.fillStyle = '#050506';
        ctx.fillRect(cx, ly - 24, 122, 12);
        ctx.beginPath(); ctx.arc(cx + 36, ly - 34, 14, Math.PI, 0); ctx.fill();
        ctx.fillRect(cx + 62, ly - 44, 40, 20);
        ctx.strokeStyle = 'rgba(150,150,160,.2)';
        ctx.beginPath(); ctx.moveTo(cx + 20, ly - 24); ctx.lineTo(cx + 52, ly - 24); ctx.stroke();
      } else {
        ctx.fillStyle = '#050506';
        ctx.fillRect(cx, ly - 44, 122, 32);
        if (p.grim) { ctx.fillStyle = 'rgba(20,20,26,.9)'; ctx.fillRect(cx + 50, ly - 40, 20, 7);
          ctx.strokeStyle = 'rgba(120,120,130,.35)'; ctx.lineWidth = 1;
          for (var bar = 0; bar < 4; bar++) { ctx.beginPath(); ctx.moveTo(cx + 52 + bar * 5, ly - 40); ctx.lineTo(cx + 52 + bar * 5, ly - 33); ctx.stroke(); }
        }
      }
      ctx.fillStyle = '#050506';
      ctx.beginPath(); ctx.arc(cx + 20, ly - 8, 6, 0, 7); ctx.arc(cx + 100, ly - 8, 6, 0, 7); ctx.fill();
    }
    /* long drifting smoke */
    for (var sm2 = 0; sm2 < 9; sm2++) {
      var ph5 = sm2 / 9;
      var smx2 = off - 172 + ph5 * 420 + Math.sin(NOW * 1.2 + sm2) * 8;
      var smy2 = ly - 66 - ph5 * 60;
      var srad = 8 + ph5 * 26;
      var sg2 = ctx.createRadialGradient(smx2, smy2, srad * .2, smx2, smy2, srad);
      sg2.addColorStop(0, 'rgba(66,60,56,' + (.3 * (1 - ph5)) + ')');
      sg2.addColorStop(1, 'rgba(66,60,56,0)');
      ctx.fillStyle = sg2; ctx.beginPath(); ctx.arc(smx2, smy2, srad, 0, 7); ctx.fill();
    }
    /* telegraph poles foreground parallax */
    ctx.strokeStyle = '#08090d'; ctx.lineWidth = 5;
    for (var tp = 0; tp < 7; tp++) {
      var px = ((tp * 170 - NOW * 120) % (W + 170) + W + 170) % (W + 170) - 85;
      ctx.beginPath(); ctx.moveTo(px, H); ctx.lineTo(px, H * .5); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px - 16, H * .53); ctx.lineTo(px + 16, H * .53);
      ctx.moveTo(px - 12, H * .56); ctx.lineTo(px + 12, H * .56); ctx.stroke();
      ctx.lineWidth = 5;
    }
    if (p.snow !== 0) weather2(ctx, R, 'snow', 70, true);
  };

  SC.flagraise = function (ctx, t, p, R, S) {
    sky2(ctx, p.skyMode || 'dawn');
    cloudLayer(ctx, S, R, 40, 1.1, .01, '76,36,20', '196,110,52', 'fc');
    if (p.ruin) {
      /* shattered building: window holes, leaning spikes, ember glints */
      ctx.fillStyle = '#0a0a0e';
      ctx.beginPath();
      ctx.moveTo(W * .06, H); ctx.lineTo(W * .09, H * .46) ; ctx.lineTo(W * .17, H * .42);
      ctx.lineTo(W * .19, H * .58); ctx.lineTo(W * .3, H * .54); ctx.lineTo(W * .33, H * .3);
      ctx.lineTo(W * .37, H * .27); ctx.lineTo(W * .52, H * .25); ctx.lineTo(W * .55, H * .56);
      ctx.lineTo(W * .72, H * .52); ctx.lineTo(W * .78, H * .68); ctx.lineTo(W, H * .64);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      for (var wd = 0; wd < 12; wd++) {
        var wx = W * .36 + (wd % 4) * 36, wy = H * .32 + Math.floor(wd / 4) * 44;
        ctx.fillStyle = Math.sin(NOWQ * 6 + wd * 2.7) > .5 ? 'rgba(96,32,16,.9)' : 'rgba(40,14,10,.9)';
        ctx.fillRect(wx, wy, 15, 24);
      }
      ctx.strokeStyle = '#0a0a0e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(W * .55, H * .56); ctx.lineTo(W * .6, H * .34); ctx.stroke();
      smokePlume(ctx, W * .68, H * .55, 88, false, .2);
    } else {
      ctx.fillStyle = '#0b0b0e';
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W * .24, H * .56); ctx.lineTo(W * .5, H * .4);
      ctx.lineTo(W * .74, H * .52); ctx.lineTo(W, H * .8); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      /* rubble strokes */
      ctx.strokeStyle = 'rgba(160,150,140,.10)'; ctx.lineWidth = 2;
      var Rr2 = makeR(6161);
      for (var rb = 0; rb < 30; rb++) {
        var rx = W * (.2 + Rr2(rb) * .55), ry = H * (.46 + Rr2(rb + 40) * .3);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 8 + Rr2(rb + 80) * 12, ry + 3); ctx.stroke();
      }
    }
    var baseX = W * (p.x || .5), baseY = H * (p.y || .42);
    /* pole rises on twos, effortful pauses */
    var lift = ease(clamp(Q(t * 1.25), 0, 1));
    var ang = lerp(.42, 1.5, lift);
    var tipX = baseX + Math.cos(ang) * 168, tipY = baseY - Math.sin(ang) * 168;
    ctx.strokeStyle = '#060606'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(tipX, tipY); ctx.stroke();
    if (t > .42) {
      var un = clamp((t - .42) * 2.6, 0, 1);
      ctx.fillStyle = p.red ? '#63140f' : '#17130e';
      ctx.beginPath(); ctx.moveTo(tipX, tipY);
      var fw = 74 * un;
      for (var fx = 0; fx <= fw; fx += 6) ctx.lineTo(tipX + fx, tipY + 7 + Math.sin(NOWQ * 5 + fx * .16) * (5 + fx * .06));
      for (var fx2 = fw; fx2 >= 0; fx2 -= 6) ctx.lineTo(tipX + fx2, tipY + 44 + Math.sin(NOWQ * 5 + fx2 * .16 + 1) * (4 + fx2 * .05));
      ctx.closePath(); ctx.fill();
      /* backlit rim on the cloth */
      ctx.strokeStyle = 'rgba(232,160,80,.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (var fx3 = 0; fx3 <= fw; fx3 += 6) {
        var yv = tipY + 7 + Math.sin(NOWQ * 5 + fx3 * .16) * (5 + fx3 * .06);
        fx3 === 0 ? ctx.moveTo(tipX, yv) : ctx.lineTo(tipX + fx3, yv);
      }
      ctx.stroke();
    }
    /* the group leaning into the pole, staggered poses */
    var poses = [[-.4, 46], [-.62, 40], [-.9, 36], [-1.2, 32]];
    for (var i = 0; i < (p.n || 4); i++) {
      var po = poses[i % 4];
      var gx = baseX + po[0] * 46 - i * 9, gy = baseY + 44 + i * 5;
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(-.16 - i * .05 + lift * .1);
      figure2(ctx, 0, 0, po[1], 0, { still: true, helmet: true, rim: 1 });
      ctx.restore();
    }
    /* wind streaks */
    for (var wnd2 = 0; wnd2 < 6; wnd2++) {
      var wx2 = ((NOW * 160 + wnd2 * 170) % (W + 220)) - 110;
      ctx.strokeStyle = 'rgba(226,200,160,.06)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wx2, 70 + wnd2 * 40); ctx.lineTo(wx2 + 90, 66 + wnd2 * 40); ctx.stroke();
    }
  };

  SC.tanks = function (ctx, t, p, R, S) {
    sky2(ctx, 'night'); stars2(ctx, R, 30, .3);
    cloudLayer(ctx, S, R, 30, 1, .008, '18,18,26', '52,54,66', 'kc');
    if (p.searchlights) {
      /* Seelow: a wall of vertical beams silhouetting the field */
      for (var sl = 0; sl < 5; sl++) {
        beam(ctx, W * (.08 + sl * .2), H - 60, 1.44 + Math.sin(NOW * .3 + sl) * .06, 760, .03, .16);
      }
    }
    /* ridge lines with haze */
    ctx.fillStyle = '#0b0a09';
    ctx.beginPath(); ctx.moveTo(0, H * .6);
    for (var x = 0; x <= W; x += 60) ctx.lineTo(x, H * .6 + Math.sin(x * .007 + 1) * 14);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    haze(ctx, H * .55, H * .66, '14,12,10', .5);
    ctx.fillStyle = p.snow ? 'rgba(226,230,240,.16)' : '#080706';
    ctx.beginPath(); ctx.moveTo(0, H * .72);
    for (var x2 = 0; x2 <= W; x2 += 60) ctx.lineTo(x2, H * .72 + Math.sin(x2 * .009 + 4) * 10);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    /* burning hulks accumulate */
    var Rh = makeR(7311);
    for (var b = 0; b < 4; b++) {
      if (t > .18 + b * .14) {
        var hx = 120 + Rh(b) * (W - 240), hy = H * .66 + Rh(b + 9) * 30;
        ctx.fillStyle = '#040404';
        tank2(ctx, hx, hy, 1.05, Rh(b + 5) > .5 ? 1 : -1, { still: true, color: '#040404' });
        flames(ctx, hx - 16, hy - 12, 30, b * 13 + 5, 20);
        smokePlume(ctx, hx, hy - 20, b * 31 + 3, false, .3);
      }
    }
    if (p.mud) {
      ctx.fillStyle = 'rgba(38,30,20,.9)'; ctx.fillRect(0, H * .84, W, H);
      for (var m = 0; m < 10; m++) {
        ctx.fillStyle = 'rgba(70,56,36,.5)';
        ctx.beginPath(); ctx.ellipse(Rh(m + 40) * W, H * .87 + Rh(m + 50) * 36, 46 + Rh(m + 60) * 40, 7, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(120,104,72,.14)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(Rh(m + 40) * W - 40, H * .875 + Rh(m + 50) * 36);
        ctx.lineTo(Rh(m + 40) * W + 46, H * .873 + Rh(m + 50) * 36); ctx.stroke();
      }
    }
    /* opposing forces exchange fire */
    for (var i = 0; i < (p.n || 4); i++) {
      var lx = ((NOW * .018 + i * .21) % 1) * W * .42;
      var flashL = Math.sin(NOWQ * 5.2 + i * 2.2) > .84;
      tank2(ctx, lx, H * .8 + (i % 2) * 13, 1.25, 1, { flash: flashL, color: p.snow ? '#181c24' : '#060605' });
      if (flashL) tracer(ctx, lx + 44, H * .77 + (i % 2) * 13 - 26, lx + 300, H * .78, .7);
    }
    for (var j = 0; j < (p.n || 4); j++) {
      var rx = W - ((NOW * .014 + j * .21) % 1) * W * .38;
      var flashR = Math.sin(NOWQ * 5.8 + j * 2.9) > .86;
      tank2(ctx, rx, H * .82 + (j % 2) * 11, 1.12, -1, { flash: flashR, color: '#050504' });
      if (flashR) tracer(ctx, rx - 40, H * .79 + (j % 2) * 11 - 24, rx - 290, H * .8, .7);
    }
    if (p.snow) weather2(ctx, R, 'snow', 90, true);
  };

  SC.barricade = function (ctx, t, p, R, S) {
    sky2(ctx, 'red');
    cloudLayer(ctx, S, R, 26, 1, .01, '80,34,22', '190,96,44', 'bc');
    /* street canyon with balconies, shutters, tram wire */
    function facade(x0, w2, flip) {
      ctx.fillStyle = '#0a090d';
      ctx.fillRect(x0, 44, w2, H - 44);
      var Rf = makeR(551 + x0);
      for (var f = 0; f < 12; f++) {
        var wx = x0 + (flip ? 18 : w2 - 52) + (f % 2) * 22;
        var wy = 92 + Math.floor(f / 2) * 66;
        var lit = Math.sin(NOWQ * 6.4 + f * 2.3 + x0) > .74;
        ctx.fillStyle = lit ? 'rgba(255,196,110,.85)' : 'rgba(46,18,14,.9)';
        ctx.fillRect(wx, wy, 15, 24);
        if (lit) glow(ctx, wx + 7, wy + 12, 20, '255,180,90', .3);
        ctx.fillStyle = '#08070b';
        ctx.fillRect(wx - 4, wy + 24, 23, 3.4);
        if (Rf(f) > .5) { ctx.fillRect(wx - 5, wy - 2, 4, 28); ctx.fillRect(wx + 16, wy - 2, 4, 28); }
      }
    }
    facade(0, W * .26, true);
    facade(W * .74, W * .26, false);
    ctx.strokeStyle = 'rgba(8,8,10,.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(W * .26, 120); ctx.quadraticCurveTo(W * .5, 160, W * .74, 116); ctx.stroke();
    /* burning block behind the barricade */
    glow(ctx, W * .5, H * .46, 150, '218,100,34', .32 + .05 * Math.sin(NOWQ * 14));
    skyline2(ctx, S, R, H * .56, 0, 1);
    smokePlume(ctx, W * .42, H * .5, 66, true, .2);
    ctx.fillStyle = '#0a090b'; ctx.fillRect(0, H * .78, W, H);
    ctx.strokeStyle = 'rgba(190,180,160,.05)';
    for (var cb2 = 0; cb2 < 4; cb2++) {
      ctx.beginPath(); ctx.ellipse(W / 2, H + 40, 280 + cb2 * 100, 50 + cb2 * 20, 0, Math.PI, 0, true); ctx.stroke();
    }
    /* the barricade: heaped furniture, cart wheel, door, sandbags */
    ctx.fillStyle = '#070607';
    ctx.beginPath();
    ctx.moveTo(W * .28, H * .8); ctx.lineTo(W * .34, H * .62); ctx.lineTo(W * .43, H * .58);
    ctx.lineTo(W * .52, H * .6); ctx.lineTo(W * .6, H * .57) ; ctx.lineTo(W * .68, H * .63);
    ctx.lineTo(W * .73, H * .8); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(W * .40, H * .66); ctx.rotate(.7); ctx.fillRect(-4, -26, 8, 52); ctx.fillRect(-26, -4, 52, 8); ctx.restore();
    ctx.strokeStyle = '#070607'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(W * .585, H * .64, 17, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * .585 - 17, H * .64); ctx.lineTo(W * .585 + 17, H * .64);
    ctx.moveTo(W * .585, H * .64 - 17); ctx.lineTo(W * .585, H * .64 + 17); ctx.stroke();
    ctx.save(); ctx.translate(W * .47, H * .63); ctx.rotate(-.4); ctx.fillRect(0, 0, 30, 44); ctx.restore();
    for (var sb = 0; sb < 6; sb++) {
      ctx.fillStyle = '#0b0a0a';
      ctx.beginPath(); ctx.ellipse(W * .33 + sb * 14, H * .78 - (sb % 2) * 8, 12, 6, 0, 0, 7); ctx.fill();
    }
    /* defenders + muzzle flashes; window snipers answer */
    for (var i = 0; i < 5; i++) {
      var dx = W * .33 + i * 66, dy = H * .64 - (i % 2) * 10;
      figure2(ctx, dx, dy, 34, 0, { still: true, rifle: true, cap: i % 2 === 0, rim: .8 });
      if (Math.sin(NOWQ * 7.4 + i * 2.1) > .82) {
        glow(ctx, dx + 18, dy - 30, 15, '255,220,150', .9);
        tracer(ctx, dx + 18, dy - 30, dx + 120, dy - 60 - R(i) * 40, .7);
      }
    }
    if (p.flag !== false) {
      ctx.strokeStyle = '#060606'; ctx.lineWidth = 4;
      ctx.save(); ctx.translate(W * .5, H * .585); ctx.rotate(-.08);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -104); ctx.stroke();
      ctx.fillStyle = p.redflag ? '#63140f' : '#e6dcc2';
      ctx.beginPath(); ctx.moveTo(0, -104);
      for (var f4 = 0; f4 <= 52; f4 += 6) ctx.lineTo(f4, -104 + 4 + Math.sin(NOWQ * 5 + f4 * .18) * 4.6);
      for (var f5 = 52; f5 >= 0; f5 -= 6) ctx.lineTo(f5, -74 + Math.sin(NOWQ * 5 + f5 * .18 + 1) * 4);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    embers(ctx, W * .3, H * .6, W * .4, 26, R, 200);
  };

  SC.factory = function (ctx, t, p, R, S) {
    ctx.fillStyle = '#0b0908'; ctx.fillRect(0, 0, W, H);
    /* skylight shafts through smoke haze */
    for (var sh2 = 0; sh2 < 3; sh2++) {
      ctx.save(); ctx.translate(W * (.2 + sh2 * .3), 0); ctx.rotate(.1);
      var sg3 = ctx.createLinearGradient(0, 0, 0, H * .8);
      sg3.addColorStop(0, 'rgba(214,196,150,.14)'); sg3.addColorStop(1, 'rgba(214,196,150,0)');
      ctx.fillStyle = sg3;
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.lineTo(90, H * .8); ctx.lineTo(-90, H * .8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(60,52,44,.14)';
    ctx.beginPath(); ctx.ellipse(W * .5, H * .3, 400, 60 + Math.sin(NOW * .5) * 8, 0, 0, 7); ctx.fill();
    if (p.pile) {
      /* CP-1: graphite blocks, gauge climbing, observers on the scaffold */
      ctx.fillStyle = '#0e0c0b';
      for (var r3 = 0; r3 < 7; r3++)
        for (var c3 = 0; c3 < 9 - (r3 % 2); c3++) {
          ctx.fillRect(W * .27 + c3 * 47 + (r3 % 2) * 23, H - 116 - r3 * 33, 43, 29);
          ctx.strokeStyle = 'rgba(160,150,130,.08)';
          ctx.strokeRect(W * .27 + c3 * 47 + (r3 % 2) * 23, H - 116 - r3 * 33, 43, 29);
        }
      ctx.strokeStyle = 'rgba(234,220,186,.8)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(W * .14, H * .3, 46, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(234,220,186,.14)';
      ctx.beginPath(); ctx.arc(W * .14, H * .3, 46, 0, 7); ctx.fill();
      for (var tick = 0; tick < 9; tick++) {
        var ta = -2.4 + tick * .3;
        ctx.beginPath(); ctx.moveTo(W * .14 + Math.cos(ta) * 38, H * .3 + Math.sin(ta) * 38);
        ctx.lineTo(W * .14 + Math.cos(ta) * 44, H * .3 + Math.sin(ta) * 44); ctx.stroke();
      }
      var need = lerp(-2.4, -.2, ease(clamp(t * 1.2, 0, 1))) + Math.sin(NOWQ * 9) * .02;
      ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W * .14, H * .3);
      ctx.lineTo(W * .14 + Math.cos(need) * 36, H * .3 + Math.sin(need) * 36); ctx.stroke();
      ctx.fillStyle = '#0a0908'; ctx.fillRect(W * .68, H - 210, 250, 8);
      ctx.fillRect(W * .7, H - 202, 6, 120); ctx.fillRect(W * .9, H - 202, 6, 120);
      figure2(ctx, W * .74, H - 214, 60, 0, { still: true, cap: true });
      figure2(ctx, W * .82, H - 212, 58, 0, { still: true });
    } else if (p.lab) {
      ctx.fillStyle = '#0d0b09'; ctx.fillRect(W * .08, H - 178, W * .84, 12);
      for (var fl3 = 0; fl3 < 4; fl3++) {
        var fx4 = W * .18 + fl3 * 150;
        ctx.strokeStyle = 'rgba(224,208,170,.5)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(fx4, H - 252); ctx.lineTo(fx4, H - 212); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fx4 - 15, H - 178); ctx.arc(fx4, H - 192, 19, 2.5, .6); ctx.stroke();
        var bub = Math.sin(NOWQ * 8 + fl3 * 2) * .5 + .5;
        glow(ctx, fx4, H - 190, 12, '190,210,170', .2 * bub);
      }
      ctx.fillStyle = 'rgba(238,232,214,.1)'; ctx.fillRect(W * .56, 74, 310, 190);
      ctx.strokeStyle = 'rgba(238,232,214,.5)'; ctx.lineWidth = 1.6;
      var Rc = makeR(919);
      for (var ln3 = 0; ln3 < 6; ln3++) {
        var lw2 = clamp(t * 2.2 - ln3 * .28, 0, 1) * (140 + Rc(ln3) * 130);
        ctx.beginPath(); ctx.moveTo(W * .58, 104 + ln3 * 28);
        ctx.lineTo(W * .58 + lw2, 104 + ln3 * 28 + Math.sin(ln3 * 7) * 4); ctx.stroke();
      }
      figure2(ctx, W * .4, H - 92, 96, 0, { still: true, color: '#050403' });
      smokePlume(ctx, W * .4, H - 190, 12, false, .1);
    } else {
      /* line shafting, belts, flywheels, sparks, ladle pour */
      ctx.fillStyle = '#080706'; ctx.fillRect(0, 96, W, 10);
      for (var g4 = 0; g4 < 4; g4++) {
        var gx6 = W * (.14 + g4 * .24), gy4 = 101;
        ctx.save(); ctx.translate(gx6, gy4); ctx.rotate(NOW * (g4 % 2 ? -2.4 : 2.4));
        ctx.strokeStyle = '#060504'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.stroke();
        for (var sp3 = 0; sp3 < 4; sp3++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = '#060504'; ctx.fillRect(-3, -22, 6, 44); }
        ctx.restore();
        ctx.strokeStyle = 'rgba(30,26,22,.9)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(gx6 - 22, gy4); ctx.lineTo(gx6 - 60, H - 160);
        ctx.moveTo(gx6 + 22, gy4); ctx.lineTo(gx6 + 60, H - 160); ctx.stroke();
      }
      for (var mach = 0; mach < 4; mach++) {
        var mx3 = W * (.08 + mach * .24);
        ctx.fillStyle = '#070605';
        ctx.fillRect(mx3, H - 160, 120, 70);
        ctx.fillRect(mx3 + 20, H - 186, 60, 26);
        var burst = Math.sin(NOWQ * (6 + mach)) > .74;
        if (burst) {
          for (var spk = 0; spk < 10; spk++) {
            var sa = -.6 - R(spk + mach * 9) * 2;
            var sd = R(spk + 30) * 26;
            ctx.fillStyle = 'rgba(255,' + (190 + spk * 5) + ',110,' + (.9 - sd / 30) + ')';
            ctx.fillRect(mx3 + 78 + Math.cos(sa) * sd, H - 176 + Math.sin(sa) * sd, 2, 2);
          }
          glow(ctx, mx3 + 78, H - 176, 16, '255,200,120', .5);
        }
        figure2(ctx, mx3 + 44, H - 92, 62, 0, { still: Math.sin(NOWQ * 3 + mach) < .4, cap: true });
      }
      /* molten pour far right */
      glow(ctx, W * .93, H - 170, 40, '255,150,50', .5 + .1 * Math.sin(NOWQ * 12));
      ctx.fillStyle = '#070605'; ctx.fillRect(W * .885, H - 230, 60, 40);
      var pour = ctx.createLinearGradient(0, H - 192, 0, H - 120);
      pour.addColorStop(0, 'rgba(255,220,140,.95)'); pour.addColorStop(1, 'rgba(226,90,30,.5)');
      ctx.fillStyle = pour; ctx.fillRect(W * .91, H - 192, 7, 72);
      embers(ctx, W * .88, H - 130, 70, 16, R, 90);
    }
    ctx.fillStyle = '#070605'; ctx.fillRect(0, H - 90, W, 90);
    haze(ctx, H - 130, H, '5,4,4', .4);
  };

  /* ================= FILM-PRINT POST PIPELINE ================= */
  var LOOKS = {
    card:   { f: 'sepia(0.24) contrast(1.08)',                 m: 'rgba(40,26,16,.16)',  s: 'rgba(255,226,170,.05)' },
    noir:   { f: 'saturate(0.82) contrast(1.10) brightness(0.97)', m: 'rgba(16,24,44,.22)',  s: 'rgba(190,205,235,.04)' },
    fire:   { f: 'saturate(1.02) contrast(1.10) sepia(0.12)',  m: 'rgba(48,14,6,.20)',   s: 'rgba(255,130,50,.06)' },
    sepia:  { f: 'sepia(0.5) contrast(1.05) saturate(0.92)',   m: 'rgba(66,46,22,.12)',  s: 'rgba(255,236,190,.05)' },
    winter: { f: 'saturate(0.55) contrast(1.06) brightness(1.02)', m: 'rgba(22,30,48,.18)', s: 'rgba(210,224,244,.05)' },
    day:    { f: 'saturate(0.72) contrast(1.09) brightness(1.06)', m: 'rgba(24,28,40,.10)', s: 'rgba(222,228,240,.05)' },
    mono:   { f: 'saturate(0.22) contrast(1.10)',              m: 'rgba(10,10,12,.18)',  s: 'rgba(220,218,210,.03)' },
    none:   { f: '', m: null, s: null }
  };
  function sceneLook(name, p) {
    switch (name) {
      case 'title': case 'factory': case 'noir': return 'card';
      case 'map': case 'radio': return 'sepia';
      case 'memorial': return 'mono';
      case 'flash': return 'none';
      case 'winter': return 'winter';
      case 'train': return p.grim ? 'mono' : 'winter';
      case 'deck': return 'day';
      case 'flagraise': case 'barricade': return 'fire';
      case 'desert': return p.night ? 'noir' : 'fire';
      case 'air': case 'landing': return p.night ? 'noir' : 'day';
      case 'march': return p.mood === 'victory' ? 'fire' : 'winter';
      case 'city': return p.burn || p.fireworks ? 'fire' : (p.skyMode === 'day' ? 'day' : 'noir');
      case 'naval': return p.skyMode === 'day' ? 'day' : 'noir';
      default: return 'noir';
    }
  }

  var grainTiles = null, mottle = null;
  function makeGrainTiles() {
    grainTiles = [];
    for (var g = 0; g < 3; g++) {
      var c = document.createElement('canvas'); c.width = 480; c.height = 270;
      var x = c.getContext('2d'), img = x.createImageData(480, 270), rnd = mulberry(g * 7919 + 13);
      for (var i = 0; i < img.data.length; i += 4) {
        var v = 128 + (rnd() - .5) * 118;                /* centred: overlay-neutral */
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      grainTiles.push(c);
    }
    mottle = document.createElement('canvas'); mottle.width = 240; mottle.height = 135;
    var mx = mottle.getContext('2d'), Rm = mulberry(4242);
    mx.fillStyle = '#fff'; mx.fillRect(0, 0, 240, 135);
    for (var b = 0; b < 90; b++) {
      var gr = mx.createRadialGradient(Rm() * 240, Rm() * 135, 0, Rm() * 240, Rm() * 135, 8 + Rm() * 30);
      var dk = 210 + Rm() * 45 | 0;
      gr.addColorStop(0, 'rgb(' + dk + ',' + dk + ',' + dk + ')');
      gr.addColorStop(1, '#ffffff');
      mx.fillStyle = gr; mx.fillRect(0, 0, 240, 135);
    }
  }

  function filmPost(ctx, filmT, shotStartT, shotEndT, firstShot, lastShot, dur) {
    if (!grainTiles) makeGrainTiles();
    var t = filmT;
    /* silver grain (overlay: darkens & lightens, no fog) */
    try {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = .3;
      ctx.drawImage(grainTiles[Math.abs(Math.floor(t * 12)) % 3], 0, 0, W, H);
      ctx.globalAlpha = .07;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(mottle, 0, 0, W, H);
      ctx.restore();
    } catch (e) { ctx.restore(); }
    /* projector flicker */
    var fl = Math.sin(t * 43) * Math.sin(t * 29.3);
    if (fl > .8) { ctx.fillStyle = 'rgba(255,250,236,' + ((fl - .8) * .16) + ')'; ctx.fillRect(0, 0, W, H); }
    if (fl < -.86) { ctx.fillStyle = 'rgba(0,0,0,' + ((-fl - .86) * .3) + ')'; ctx.fillRect(0, 0, W, H); }
    /* dust motes + hair + scratch */
    for (var d = 0; d < 3; d++) {
      if (Math.random() > .5) continue;
      ctx.fillStyle = 'rgba(232,226,210,' + (Math.random() * .3 + .12) + ')';
      ctx.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2.2, 1 + Math.random() * 2.2);
    }
    if (Math.sin(t * .83 + 2) > .965) {
      ctx.strokeStyle = 'rgba(20,18,16,.5)'; ctx.lineWidth = 1.1;
      var hx = W * (.5 + .4 * Math.sin(t * 3.1));
      ctx.beginPath(); ctx.moveTo(hx, H - 6);
      ctx.bezierCurveTo(hx + 14, H - 60, hx - 18, H - 110, hx + 6, H - 168);
      ctx.stroke();
    }
    if (Math.sin(t * 12.7) > .982) {
      ctx.strokeStyle = 'rgba(226,220,206,.20)'; ctx.lineWidth = 1;
      var sx = (Math.sin(t * 91) * .5 + .5) * W;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 3, H); ctx.stroke();
    }
    /* cut handling: dip + splice flash */
    var inEdge = t - shotStartT, outEdge = shotEndT - t;
    if (outEdge < .22) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - outEdge / .22) + ')'; ctx.fillRect(0, 0, W, H); }
    if (inEdge < .22 && !firstShot) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - inEdge / .22) + ')'; ctx.fillRect(0, 0, W, H); }
    if (inEdge >= 0 && inEdge < .07 && !firstShot) {
      ctx.fillStyle = 'rgba(252,248,236,' + ((1 - inEdge / .07) * .3) + ')'; ctx.fillRect(0, 0, W, H);
    }
    /* iris in / iris out at the ends of the whole film */
    var irisR = null;
    if (t < 1.1 && firstShot !== false) { if (t < 1.1) irisR = easeOut(clamp(t / 1.1, 0, 1)); }
    if (dur - t < 1.2) irisR = clamp((dur - t) / 1.2, 0, 1);
    if (irisR != null && irisR < 1) {
      var rr = Math.max(2, irisR * H * .78);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(W / 2, H / 2, rr, 0, 7, true);
      ctx.fill('evenodd');
    }
    /* vignette + warm print tint + film gate */
    var v = ctx.createRadialGradient(W / 2, H / 2, H * .34, W / 2, H / 2, H * .92);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(126,54,22,.05)'; ctx.fillRect(0, 0, W, H);
    var r2 = 26;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(r2, 6); ctx.arcTo(W - 6, 6, W - 6, H - 6, r2); ctx.arcTo(W - 6, H - 6, 6, H - 6, r2);
    ctx.arcTo(6, H - 6, 6, 6, r2); ctx.arcTo(6, 6, W - 6, 6, r2);
    ctx.closePath();
    ctx.fill('evenodd');
  }

  /* ================= PLAYER ================= */
  var ui = null, st = null, rafId = 0, OFF = null, OFFX = null;

  function tx(o, lang) { return o ? (o[lang] != null ? o[lang] : o.en) : ''; }
  function resolveParams(p, lang) {
    var out = {};
    for (var k in p) out[k] = p[k];
    if (p.t) out._text = tx(p.t, lang);
    if (p.subT) out._sub = tx(p.subT, lang);
    if (p.pre) out._pre = tx(p.pre, lang);
    if (p.labels) out.labels = p.labels.map(function (L) { return { x: L.x, y: L.y, s: L.s, _text: tx(L.t, lang) }; });
    if (p.lines) out.lines = p.lines.map(function (L) { return { _text: tx(L, lang) }; });
    return out;
  }

  function ensureUI() {
    if (ui) return;
    OFF = document.createElement('canvas'); OFF.width = W; OFF.height = H;
    OFFX = OFF.getContext('2d');
    var ov = document.createElement('div');
    ov.className = 'cinema-overlay';
    ov.innerHTML =
      '<div class="cinema-frame">' +
        '<div class="cinema-bar"><span class="cinema-title"></span>' +
        '<span class="cinema-hint"></span>' +
        '<button type="button" class="cinema-close" aria-label="Close">✕</button></div>' +
        '<div class="cinema-stage"><canvas width="' + W + '" height="' + H + '"></canvas>' +
        '<div class="cinema-subs"></div>' +
        '<button type="button" class="cinema-replay">↻</button></div>' +
        '<div class="cinema-progress"><i></i></div>' +
      '</div>';
    document.body.appendChild(ov);
    ui = {
      ov: ov,
      canvas: ov.querySelector('canvas'),
      subs: ov.querySelector('.cinema-subs'),
      title: ov.querySelector('.cinema-title'),
      hint: ov.querySelector('.cinema-hint'),
      prog: ov.querySelector('.cinema-progress i'),
      replay: ov.querySelector('.cinema-replay')
    };
    ui.ctx = ui.canvas.getContext('2d');
    ov.querySelector('.cinema-close').addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ui.canvas.addEventListener('click', function () { if (st && !st.done) st.paused = !st.paused; });
    ui.replay.addEventListener('click', function () {
      if (st) { st.t = 0; st.done = false; st.paused = false; ui.replay.classList.remove('show'); }
    });
    document.addEventListener('keydown', function (e) {
      if (!st) return;
      if (e.key === 'Escape') close();
      if (e.key === ' ') { e.preventDefault(); if (!st.done) st.paused = !st.paused; }
    });
  }

  /* A leading all-caps "SPEAKER:" in a subtitle becomes a styled name label.
     The first word before the colon must be uppercase (Turkish letters included,
     "Mc" tolerated) so timestamps ("17:00") and ordinary sentences never split. */
  function splitWho(txt) {
    var ci = txt.indexOf(':');
    if (ci < 2 || ci > 44) return null;
    var head = txt.slice(0, ci), rest = txt.slice(ci + 1).replace(/^\s+/, '');
    if (!rest || /[“”"]/.test(head)) return null;
    if (!/[A-ZÇĞİÖŞÜÂÎÛ]/.test(head)) return null;
    if (/[a-zçğıöşüâîû]/.test(head)) {          /* mixed case: first word must be caps */
      var fw = head.split(/[\s,]+/)[0];
      if (fw.length < 2) return null;
      if (!/^[A-Z0-9ÇĞİÖŞÜÂÎÛc.'’\-]+$/.test(fw)) return null;
      if (!/[A-ZÇĞİÖŞÜÂÎÛ]/.test(fw)) return null;
    }
    return { who: head, text: rest };
  }

  function compile(film, lang) {
    var shots = [], at = 0;
    var list = film.shots.slice();
    list.push({ s: 'title', d: 2.8, p: { end: true, small: true, t: { en: '— FIN —', tr: '— SON —' } } });
    list.forEach(function (sh, idx) {
      var p = resolveParams(sh.p || {}, lang);
      if (sh.t) p._text = tx(sh.t, lang);
      if (sh.st) p._sub = tx(sh.st, lang);
      var subs = (sh.sub || []).map(function (s, i, arr) {
        var raw = tx(s[1], lang), sp = splitWho(raw);
        return { start: s[0], end: (arr[i + 1] ? arr[i + 1][0] : 1.02),
                 text: sp ? sp.text : raw, who: sp ? sp.who : '' };
      });
      var R = makeR(seedFrom((film.key || '') + sh.s + idx));
      /* per-shot camera: push-in or lateral pan, gentler on cards/maps */
      var gentle = sh.s === 'title' || sh.s === 'map' || sh.s === 'memorial' || sh.s === 'flash';
      var mode = Math.floor(R(500) * 3);
      var cam = {
        z0: gentle ? 1.03 : 1.06,
        z1: gentle ? 1.06 : 1.11,
        px: mode === 1 ? -14 : (mode === 2 ? 14 : 0),
        py: mode === 0 ? (R(501) > .5 ? 7 : -7) : 0
      };
      shots.push({ fn: SC[sh.s] || SC.title, name: sh.s, d: sh.d || 6, p: p, subs: subs, at: at, R: R, cam: cam, C: {} });
      at += sh.d || 6;
    });
    return { shots: shots, dur: at };
  }

  function close() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0; st = null;
    if (ui) ui.ov.classList.remove('open');
    document.documentElement.classList.remove('cinema-lock');
  }

  function frame(now) {
    if (!st) return;
    rafId = requestAnimationFrame(frame);
    var dt = Math.min(.05, (now - st.last) / 1000) * (st.rate || 1);
    st.last = now;
    if (!st.paused && !st.done) st.t += dt;
    if (st.t >= st.dur) { st.t = st.dur - .001; st.done = true; ui.replay.classList.add('show'); }
    try { render(); } catch (e) {}
  }

  function render() {
    var ctx = ui.ctx;
    var shots = st.shots, cur = shots[0], idx = 0;
    for (var i = 0; i < shots.length; i++) if (st.t >= shots[i].at) { cur = shots[i]; idx = i; }
    var tt = clamp((st.t - cur.at) / cur.d, 0, 1);
    setClock(st.t);
    /* draw scene into buffer under the shot camera */
    OFFX.save();
    OFFX.fillStyle = '#000'; OFFX.fillRect(0, 0, W, H);
    var cz = lerp(cur.cam.z0, cur.cam.z1, tt);
    OFFX.translate(W / 2 + lerp(-cur.cam.px, cur.cam.px, tt), H / 2 + lerp(-cur.cam.py, cur.cam.py, tt));
    OFFX.scale(cz, cz);
    OFFX.translate(-W / 2, -H / 2);
    try { cur.fn(OFFX, tt, cur.p, cur.R, cur.C); } catch (e) {}
    OFFX.restore();
    /* gate weave, then graded blit */
    var jx = (Math.sin(Math.floor(st.t * 12) * 77.7) * .9);
    var jy = (Math.sin(Math.floor(st.t * 12) * 31.3 + 4) * .7);
    var inEdge = st.t - cur.at;
    if (inEdge < .12 && idx > 0) jy += Math.sin(inEdge * 80) * 2.4;
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.translate(jx, jy);
    var look = LOOKS[sceneLook(cur.name, cur.p)] || LOOKS.noir;
    if (FILTER_OK && look.f) ctx.filter = look.f;
    ctx.drawImage(OFF, 0, 0);
    if (FILTER_OK) ctx.filter = 'none';
    if (look.m) {
      try { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = look.m; ctx.fillRect(-4, -4, W + 8, H + 8); } catch (e) {}
      try { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = look.s; ctx.fillRect(-4, -4, W + 8, H + 8); } catch (e) {}
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    filmPost(ctx, st.t, cur.at, cur.at + cur.d, idx === 0, idx === shots.length - 1, st.dur);
    var subText = '', subWho = '';
    for (var s2 = 0; s2 < cur.subs.length; s2++)
      if (tt >= cur.subs[s2].start && tt < cur.subs[s2].end) { subText = cur.subs[s2].text; subWho = cur.subs[s2].who || ''; }
    var subKey = subWho + '\u0001' + subText;
    if (subKey !== st.lastSub) {
      st.lastSub = subKey;
      ui.subs.textContent = '';
      if (subWho) { var whoEl = document.createElement('span'); whoEl.className = 'cinema-who'; whoEl.textContent = subWho; ui.subs.appendChild(whoEl); }
      if (subText) { var lineEl = document.createElement('span'); lineEl.className = 'cinema-line'; lineEl.textContent = subText; ui.subs.appendChild(lineEl); }
    }
    ui.prog.style.width = (st.t / st.dur * 100).toFixed(2) + '%';
  }

  function play(key, opts) {
    opts = opts || {};
    var film = (window.WW2FILMS || {})[key];
    if (!film) return false;
    ensureUI();
    film.key = key;
    var lang = opts.lang || 'en';
    var c = compile(film, lang);
    st = { shots: c.shots, dur: c.dur, t: 0, paused: false, done: false, last: performance.now(), lastSub: null, rate: opts.rate || 1 };
    ui.title.textContent = opts.title || key;
    ui.hint.textContent = lang === 'tr' ? 'duraklat: tıkla · kapat: Esc' : 'click to pause · Esc to close';
    ui.replay.classList.remove('show');
    ui.subs.textContent = '';
    ui.ov.classList.add('open');
    document.documentElement.classList.add('cinema-lock');
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
    return true;
  }

  window.CINEMA = {
    play: play,
    close: close,
    scenes: SC,
    helpers: HELP,
    seek: function (sec) { if (st) { st.t = clamp(sec, 0, st.dur - .01); st.paused = true; try { render(); } catch (e) {} } },
    _state: function () { return st; }
  };
})();
