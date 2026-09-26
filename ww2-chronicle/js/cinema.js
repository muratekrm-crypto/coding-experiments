/* ============================================================
   THE CINEMA — dark-deco animated shorts for the chronicle.
   Canvas engine, no dependencies. Style: 1990s dark-deco noir —
   black-paper skies, blood-red gradients, hard silhouettes,
   searchlights, venetian blinds, film grain and flicker.
   Films register on window.WW2FILMS (js/films/*.js).
   No hateful symbols are ever drawn; flags and banners are
   deliberately abstract. Subtitles are DOM text (EN/TR).
   ============================================================ */
(function () {
  'use strict';

  var W = 960, H = 540, BAR = 36;

  /* ---------- utils ---------- */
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
    var f = mulberry(seed), arr = new Float32Array(768);
    for (var i = 0; i < 768; i++) arr[i] = f();
    return function (i) { return arr[((i % 768) + 768) % 768]; };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  var IVORY = '#efe3c2', CRIM = '#a32222', CRIMD = '#6f1414', AMBER = '#d8a24a';

  /* ---------- shared drawing ---------- */
  function sky(ctx, mode) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (mode === 'red')       { g.addColorStop(0, '#3a0c10'); g.addColorStop(.55, '#1d090d'); g.addColorStop(1, '#0a0709'); }
    else if (mode === 'dusk') { g.addColorStop(0, '#2b1616'); g.addColorStop(.6, '#161018'); g.addColorStop(1, '#0a090f'); }
    else if (mode === 'dawn') { g.addColorStop(0, '#241019'); g.addColorStop(.5, '#4a1a17'); g.addColorStop(.75, '#8a3b1f'); g.addColorStop(1, '#1a0d0d'); }
    else if (mode === 'day')  { g.addColorStop(0, '#2b303c'); g.addColorStop(.7, '#1c2029'); g.addColorStop(1, '#111319'); }
    else                      { g.addColorStop(0, '#0d1017'); g.addColorStop(.6, '#0a0c12'); g.addColorStop(1, '#07080c'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function stars(ctx, R, n, alpha) {
    ctx.fillStyle = 'rgba(238,230,205,' + (alpha || .5) + ')';
    for (var i = 0; i < n; i++) {
      var x = R(i) * W, y = R(i + 90) * H * .5, s = R(i + 180) * 1.4 + .3;
      ctx.fillRect(x, y, s, s);
    }
  }
  function moon(ctx, x, y, r, glow) {
    var g = ctx.createRadialGradient(x, y, r * .2, x, y, r * (glow || 3));
    g.addColorStop(0, 'rgba(240,230,200,.9)'); g.addColorStop(.25, 'rgba(240,230,200,.25)'); g.addColorStop(1, 'rgba(240,230,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * (glow || 3), 0, 7); ctx.fill();
    ctx.fillStyle = '#efe6cb'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function glowSpot(ctx, x, y, r, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', a)); g.addColorStop(1, color.replace('A', 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function fireGlow(ctx, x, y, r, flick) {
    glowSpot(ctx, x, y, r * (1 + flick * .18), 'rgba(220,110,30,A)', .5);
    glowSpot(ctx, x, y, r * .45, 'rgba(255,190,80,A)', .55);
  }
  function skyline(ctx, R, base, off, color, s, lit, litColor) {
    ctx.fillStyle = color;
    var x = -60 + (off % 240) - 240;
    var i = 0;
    ctx.beginPath();
    while (x < W + 80) {
      var w = (30 + R(i) * 90) * s, h = (50 + R(i + 33) * 190) * s;
      ctx.rect(x, base - h, w, h + 40);
      if (R(i + 66) > .55) ctx.rect(x + w * .3, base - h - 18 * s, w * .4, 18 * s);       /* setback */
      if (R(i + 99) > .8) ctx.rect(x + w * .45, base - h - 40 * s, 3 * s, 40 * s);        /* spire */
      x += w + 6 * s; i++;
    }
    ctx.fill();
    if (lit) {
      ctx.fillStyle = litColor || 'rgba(216,162,74,.75)';
      x = -60 + (off % 240) - 240; i = 0;
      while (x < W + 80) {
        var w2 = (30 + R(i) * 90) * s, h2 = (50 + R(i + 33) * 190) * s;
        for (var k = 0; k < lit; k++) {
          if (R(i * 7 + k) > .5) continue;
          var wx = x + 4 + R(i * 13 + k) * (w2 - 10), wy = base - h2 + 6 + R(i * 17 + k) * (h2 - 16);
          ctx.fillRect(wx, wy, 3.4 * s, 4.6 * s);
        }
        x += w2 + 6 * s; i++;
      }
    }
  }
  function figure(ctx, x, y, h, phase, opts) {
    opts = opts || {};
    var g = h * .16, leg = h * .42, sw = Math.sin(phase) * (opts.still ? 0 : leg * .35);
    ctx.beginPath(); ctx.arc(x, y - h + g, g, 0, 7); ctx.fill();          /* head */
    ctx.beginPath();                                                       /* coat */
    ctx.moveTo(x - g * 1.15, y - h + g * 2.1);
    ctx.lineTo(x + g * 1.15, y - h + g * 2.1);
    ctx.lineTo(x + g * 1.7, y - leg * .55);
    ctx.lineTo(x - g * 1.7, y - leg * .55);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = Math.max(2, h * .09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - g * .5, y - leg * .6); ctx.lineTo(x - g * .5 + sw, y);
    ctx.moveTo(x + g * .5, y - leg * .6); ctx.lineTo(x + g * .5 - sw, y); ctx.stroke();
    if (opts.rifle) { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + g, y - h * .62); ctx.lineTo(x + g + h * .5, y - h * 1.02); ctx.stroke(); }
    if (opts.bowed) { ctx.beginPath(); ctx.arc(x + g * .5, y - h + g * 1.5, g * .8, 0, 7); ctx.fill(); }
  }
  function plane(ctx, x, y, s, dir) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(10, -2); ctx.lineTo(16, 0); ctx.lineTo(10, 2); ctx.closePath();
    ctx.moveTo(-2, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, -9); ctx.lineTo(2, 0);
    ctx.moveTo(-2, 0); ctx.lineTo(-8, 9); ctx.lineTo(-4, 9); ctx.lineTo(2, 0);
    ctx.moveTo(-14, 0); ctx.lineTo(-17, -4); ctx.lineTo(-15, 0); ctx.closePath();
    ctx.fill(); ctx.restore();
  }
  function ship(ctx, x, y, s, kind) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath();
    if (kind === 'carrier') { ctx.moveTo(-46, 0); ctx.lineTo(46, 0); ctx.lineTo(40, 8); ctx.lineTo(-40, 8); ctx.closePath(); ctx.rect(-44, -4, 88, 4); ctx.rect(10, -12, 8, 8); }
    else if (kind === 'small') { ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(10, 6); ctx.lineTo(-10, 6); ctx.closePath(); ctx.rect(-4, -5, 8, 5); }
    else { /* warship */
      ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.lineTo(36, 9); ctx.lineTo(-36, 9); ctx.closePath();
      ctx.rect(-18, -8, 20, 8); ctx.rect(-8, -16, 8, 8); ctx.rect(16, -6, 10, 6);
      ctx.moveTo(-26, -8); ctx.lineTo(-38, -11); ctx.lineTo(-38, -9.4); ctx.lineTo(-26, -6.5);
      ctx.moveTo(26, -4); ctx.lineTo(38, -7); ctx.lineTo(38, -5.4); ctx.lineTo(26, -2.5);
    }
    ctx.fill(); ctx.restore();
  }
  function tank(ctx, x, y, s, dir) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
    ctx.beginPath();
    ctx.moveTo(-20, 0); ctx.quadraticCurveTo(-22, -8, -12, -9); ctx.lineTo(14, -9); ctx.quadraticCurveTo(22, -7, 20, 0); ctx.closePath();
    ctx.rect(-8, -15, 14, 7);
    ctx.rect(6, -13.4, 20, 2.6);
    ctx.fill(); ctx.restore();
  }
  function smoke(ctx, x, y, t, R, i, up, alpha) {
    ctx.strokeStyle = 'rgba(120,110,100,' + (alpha || .25) + ')'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (var k = 1; k < 6; k++) {
      var yy = y - k * (up || 26), xx = x + Math.sin(t * 2 + k * 1.7 + i) * (6 + k * 4);
      ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  function searchBeam(ctx, bx, ang, len) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createLinearGradient(bx, H - BAR, bx + Math.cos(ang) * len, H - BAR - Math.sin(ang) * len);
    g.addColorStop(0, 'rgba(230,220,190,.28)'); g.addColorStop(1, 'rgba(230,220,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(bx, H - BAR);
    ctx.lineTo(bx + Math.cos(ang - .045) * len, H - BAR - Math.sin(ang - .045) * len);
    ctx.lineTo(bx + Math.cos(ang + .045) * len, H - BAR - Math.sin(ang + .045) * len);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function weather(ctx, t, R, mode, n) {
    ctx.strokeStyle = mode === 'rain' ? 'rgba(180,190,210,.35)' : 'rgba(240,236,224,.8)';
    ctx.fillStyle = 'rgba(240,236,224,.85)';
    n = n || 90;
    for (var i = 0; i < n; i++) {
      var sp = mode === 'rain' ? 900 : 55 + R(i) * 45;
      var x = (R(i) * (W + 100) - 50 + (mode === 'snow' ? Math.sin(t * 1.3 + i) * 22 : t * 40 * (R(i + 30) - .5))) % (W + 100);
      var y = (R(i + 60) * H + t * sp) % H;
      if (mode === 'rain') { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 12); ctx.stroke(); }
      else { var s = R(i + 120) * 2.2 + .8; ctx.fillRect(x, y, s, s); }
    }
  }
  function flakBursts(ctx, t, R, n, yMax) {
    for (var i = 0; i < n; i++) {
      var ph = (t * (0.7 + R(i) * .9) + R(i + 40) * 9) % 1;
      if (ph > .3) continue;
      var x = R(i + 7) * W, y = R(i + 77) * (yMax || 220) + 30, r = ph * 26 + 3;
      ctx.strokeStyle = 'rgba(230,200,150,' + (0.7 - ph * 2.2) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    }
  }
  function ground(ctx, y, color) { ctx.fillStyle = color || '#07070a'; ctx.fillRect(0, y, W, H - y); }
  function label(ctx, txt, x, y, size, color, spacing) {
    ctx.save();
    ctx.font = (size || 15) + 'px "Courier New", monospace';
    ctx.fillStyle = color || 'rgba(230,220,195,.8)';
    try { ctx.letterSpacing = (spacing == null ? 3 : spacing) + 'px'; } catch (e) {}
    ctx.textAlign = 'center'; ctx.fillText(txt, x, y);
    ctx.restore();
  }

  /* ---------- scenes ---------- */
  var SC = {};

  SC.title = function (ctx, t, p, R) {
    var g = ctx.createRadialGradient(W / 2, H * .42, 60, W / 2, H * .42, 640);
    g.addColorStop(0, p.end ? '#181212' : '#4a1113'); g.addColorStop(1, '#0a0708');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); var z = 1 + t * .045; ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
    ctx.fillStyle = '#050505';
    skyline(ctx, R, H - 30, 0, '#050505', 1.05, 0);
    ctx.restore();
    ctx.strokeStyle = 'rgba(210,180,120,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W * .18, H * .30); ctx.lineTo(W * .82, H * .30);
    ctx.moveTo(W * .18, H * .305 + 4); ctx.lineTo(W * .82, H * .305 + 4);
    ctx.moveTo(W * .18, H * .60); ctx.lineTo(W * .82, H * .60);
    ctx.moveTo(W * .18, H * .605 + 4); ctx.lineTo(W * .82, H * .605 + 4); ctx.stroke();
    ctx.save();
    ctx.fillStyle = IVORY; ctx.textAlign = 'center';
    ctx.font = (p.small ? '600 30px' : '700 44px') + ' Georgia, serif';
    try { ctx.letterSpacing = '8px'; } catch (e) {}
    var alpha = clamp(t * 3, 0, 1); ctx.globalAlpha = alpha;
    ctx.fillText(p._text || '', W / 2, H * .47);
    if (p._sub) { ctx.font = 'italic 19px Georgia, serif'; try { ctx.letterSpacing = '2px'; } catch (e) {} ctx.fillStyle = 'rgba(210,180,130,.85)'; ctx.fillText(p._sub, W / 2, H * .545); }
    ctx.restore();
  };

  SC.city = function (ctx, t, p, R) {
    sky(ctx, p.skyMode || (p.burn ? 'red' : 'dusk'));
    if (!p.burn) stars(ctx, R, 40, .35);
    if (p.moon) moon(ctx, W * .78, 90, 26);
    if (p.fireworks) {
      for (var f = 0; f < 5; f++) {
        var ph = (t * .9 + R(f) * 2) % 1, fx = 120 + R(f + 9) * (W - 240), fy = 70 + R(f + 19) * 160;
        if (ph < .55) {
          for (var q = 0; q < 14; q++) {
            var a = q / 14 * 6.28, rr = ph * 90;
            ctx.fillStyle = 'rgba(' + (q % 2 ? '220,120,60' : '230,200,120') + ',' + (1 - ph * 1.6) + ')';
            ctx.fillRect(fx + Math.cos(a) * rr, fy + Math.sin(a) * rr, 2.4, 2.4);
          }
        }
      }
    }
    if (p.burn) {
      for (var i = 0; i < 5; i++)
        fireGlow(ctx, 90 + R(i + 5) * (W - 180), H - 190 - R(i + 15) * 60, 80 + R(i + 25) * 90, Math.sin(t * 9 + i * 2));
    }
    if (p.planes) {
      ctx.fillStyle = '#050507';
      for (var b = 0; b < p.planes; b++) {
        var px = ((t * .11 + b * .13 + R(b) * .2) % 1.3) * (W + 200) - 100;
        plane(ctx, px, 60 + (b % 3) * 26 + R(b + 8) * 14, 1.05, 1);
      }
    }
    if (p.buzz) {
      var bx = ((t * .5) % 1.4) * (W + 300) - 150, by = 90 + Math.sin(t * 6) * 4;
      ctx.fillStyle = '#050507'; plane(ctx, bx, by, .8, 1);
      ctx.fillStyle = 'rgba(255,170,60,.85)'; ctx.fillRect(bx - 22, by - 2, 8 + Math.sin(t * 40) * 3, 3);
    }
    if (p.flak) flakBursts(ctx, t, R, 8, 200);
    skyline(ctx, R, H - 150, 8 * t, '#0c0d13', .8, 0);
    if (p.landmark === 'eiffel') {
      ctx.strokeStyle = '#060608'; ctx.lineWidth = 5; ctx.beginPath();
      ctx.moveTo(W * .5 - 62, H - 132); ctx.quadraticCurveTo(W * .5 - 14, H - 260, W * .5, H - 336);
      ctx.quadraticCurveTo(W * .5 + 14, H - 260, W * .5 + 62, H - 132);
      ctx.moveTo(W * .5 - 40, H - 208); ctx.lineTo(W * .5 + 40, H - 208);
      ctx.moveTo(W * .5 - 22, H - 262); ctx.lineTo(W * .5 + 22, H - 262); ctx.stroke();
    }
    skyline(ctx, R2(R), H - 66, 22 * t, '#060609', 1.25, p.lights ? (p.lights === 2 ? 7 : 2) : 0);
    ground(ctx, H - 60);
    if (p.searchlights) {
      searchBeam(ctx, W * .2, 1.05 + Math.sin(t * .8) * .3, 620);
      searchBeam(ctx, W * .74, 1.9 + Math.sin(t * .6 + 2) * .32, 620);
    }
    if (p.snow) weather(ctx, t, R, 'snow');
    if (p.rain) weather(ctx, t, R, 'rain');
    if (p.crowd) {
      ctx.fillStyle = '#050507';
      for (var c = 0; c < 46; c++) figure(ctx, 10 + c * 21 + R(c) * 8, H - 58 + R(c + 50) * 14, 26 + R(c + 99) * 8, t * 5 + c, { still: R(c + 30) > .4 });
    }
  };
  function R2(R) { return function (i) { return R(i + 311); }; }

  SC.map = function (ctx, t, p, R) {
    ctx.fillStyle = '#0e1118'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,125,140,.10)'; ctx.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = 0; gy < H; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(150,150,160,.16)'; ctx.lineWidth = 1.4;
    for (var c = 0; c < 6; c++) {
      ctx.beginPath();
      for (var x = 0; x <= W; x += 24) {
        var y = 70 + c * 78 + Math.sin(x * .013 + c * 2.2 + R(c) * 6) * 26 + R(c * 31 + x) * 6;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (p.front) {
      ctx.strokeStyle = 'rgba(200,180,140,.55)'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 7]);
      ctx.beginPath();
      var dx = (p.frontShift || 0) * ease(t);
      for (var i = 0; i < p.front.length; i++) {
        var pt = p.front[i];
        i === 0 ? ctx.moveTo(pt[0] * W + dx, pt[1] * H) : ctx.lineTo(pt[0] * W + dx, pt[1] * H);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }
    (p.arrows || []).forEach(function (a, i) {
      var tt = clamp(ease(t) * 1.25 - i * .06, 0, 1);
      if (tt <= 0.02) return;
      var x1 = a[0] * W, y1 = a[1] * H, x2 = lerp(a[0] * W, a[2] * W, tt), y2 = lerp(a[1] * H, a[3] * H, tt);
      ctx.strokeStyle = a[4] || CRIM; ctx.fillStyle = a[4] || CRIM; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      var ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath(); ctx.moveTo(x2 + Math.cos(ang) * 16, y2 + Math.sin(ang) * 16);
      ctx.lineTo(x2 + Math.cos(ang + 2.5) * 13, y2 + Math.sin(ang + 2.5) * 13);
      ctx.lineTo(x2 + Math.cos(ang - 2.5) * 13, y2 + Math.sin(ang - 2.5) * 13);
      ctx.closePath(); ctx.fill();
    });
    (p.dots || []).forEach(function (d, i) {
      var pulse = (Math.sin(t * 6 + i * 2) + 1) / 2;
      ctx.fillStyle = 'rgba(210,80,60,' + (.4 + pulse * .5) + ')';
      ctx.beginPath(); ctx.arc(d[0] * W, d[1] * H, 5 + pulse * 4, 0, 7); ctx.fill();
    });
    (p.labels || []).forEach(function (L) { label(ctx, L._text, L.x * W, L.y * H, L.s || 16); });
    if (p.ring) {
      var rr = lerp(p.ring[2] * W, p.ring[3] * W, ease(t));
      ctx.strokeStyle = CRIM; ctx.lineWidth = 5; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(p.ring[0] * W, p.ring[1] * H, Math.max(6, rr), 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
  };

  SC.conf = function (ctx, t, p, R) {
    ctx.fillStyle = '#0a0908'; ctx.fillRect(0, 0, W, H);
    var cx = W / 2, topY = 110;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(cx, topY, 10, cx, H - 130, 460);
    g.addColorStop(0, 'rgba(235,210,160,.34)'); g.addColorStop(.5, 'rgba(200,170,120,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx - 14, topY); ctx.lineTo(cx + 14, topY);
    ctx.lineTo(cx + 330, H - 90); ctx.lineTo(cx - 330, H - 90); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#050403';
    ctx.fillRect(cx - 3, 40, 6, topY - 60); ctx.beginPath(); ctx.arc(cx, topY - 12, 18, 0, 7); ctx.fill();
    if (p.banners) { ctx.fillStyle = '#0d0b09'; ctx.fillRect(90, 60, 60, 200); ctx.fillRect(W - 150, 60, 60, 200); }
    ctx.fillStyle = '#141009';
    ctx.beginPath(); ctx.moveTo(cx - 300, H - 160); ctx.lineTo(cx + 300, H - 160); ctx.lineTo(cx + 360, H - 90); ctx.lineTo(cx - 360, H - 90); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(230,205,155,.14)';
    ctx.beginPath(); ctx.moveTo(cx - 290, H - 158); ctx.lineTo(cx + 290, H - 158); ctx.lineTo(cx + 344, H - 96); ctx.lineTo(cx - 344, H - 96); ctx.closePath(); ctx.fill();
    var n = p.n || 6;
    ctx.fillStyle = '#060504'; ctx.strokeStyle = '#060504';
    for (var i = 0; i < n; i++) {
      var fx = cx - 260 + (520 / Math.max(1, n - 1)) * i;
      var bob = Math.sin(t * 1.4 + i * 1.9) * 2;
      ctx.beginPath(); ctx.arc(fx, H - 208 + bob, 16, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(fx - 24, H - 160); ctx.quadraticCurveTo(fx, H - 205 + bob, fx + 24, H - 160); ctx.closePath(); ctx.fill();
      if (i === (p.speaker == null ? 1 : p.speaker)) {
        ctx.lineWidth = 7; ctx.lineCap = 'round';
        var ga = Math.sin(t * 3) * .35;
        ctx.beginPath(); ctx.moveTo(fx + 14, H - 186); ctx.lineTo(fx + 44, H - 196 - ga * 30); ctx.stroke();
      }
    }
    if (p.sign) {
      ctx.fillStyle = 'rgba(240,228,196,.92)';
      ctx.save(); ctx.translate(cx, H - 150); ctx.rotate(-.02);
      ctx.fillRect(-70, -26, 140, 44); ctx.restore();
      ctx.strokeStyle = '#221a10'; ctx.lineWidth = 1.6;
      var prog = clamp(t * 1.4, 0, 1);
      ctx.beginPath();
      for (var s = 0; s <= prog; s += .04) {
        var sx = cx - 58 + s * 108, sy = H - 150 + Math.sin(s * 34) * 4 - 4;
        s === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.fillStyle = '#060504';
      ctx.save(); ctx.translate(cx - 60 + prog * 108, H - 158); ctx.rotate(.6); ctx.fillRect(0, -22, 4, 24); ctx.restore();
    }
    smoke(ctx, cx - 180, H - 200, t, R, 1, 20, .18);
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, 46);
  };

  SC.naval = function (ctx, t, p, R) {
    sky(ctx, p.skyMode || 'night');
    if (!p.day) stars(ctx, R, 46, .4);
    if (p.moon !== false) moon(ctx, W * .82, 84, 20);
    var horizon = H * .58;
    var g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, p.ice ? '#1a2230' : '#0d1420'); g.addColorStop(1, '#05070c');
    ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = 'rgba(180,190,210,.12)';
    for (var wl = 0; wl < 12; wl++) {
      var wy = horizon + 8 + wl * 14 + Math.sin(t * 2 + wl) * 2;
      ctx.beginPath(); ctx.moveTo(((t * 30 + wl * 90) % 160) - 80, wy); ctx.lineTo(((t * 30 + wl * 90) % 160) + 60, wy); ctx.stroke();
    }
    if (p.ice) {
      ctx.fillStyle = 'rgba(220,228,238,.20)';
      for (var f = 0; f < 12; f++) {
        var ix = R(f) * W, iy = horizon + 20 + R(f + 30) * (H - horizon - 60);
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + 30 + R(f + 9) * 50, iy - 5); ctx.lineTo(ix + 60 + R(f + 60) * 40, iy + 4); ctx.lineTo(ix + 20, iy + 7); ctx.closePath(); ctx.fill();
      }
    }
    var ships = p.ships || 2;
    for (var i = 0; i < ships; i++) {
      var sx = W * (.18 + i * (.64 / Math.max(1, ships - 1 || 1))), sy = horizon - 2 + (i % 2) * 10;
      var roll = Math.sin(t * 1.2 + i) * .015;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(roll);
      if (p.sink && i === (p.sinkIdx || 0)) {
        var st = clamp((t - .25) / .6, 0, 1);
        ctx.rotate(-st * .42); ctx.translate(0, st * 46);
        ctx.fillStyle = '#04050a'; ship(ctx, 0, 0, p.big ? 1.5 : 1.1, p.kind);
        smoke(ctx, 6, -16, t, R, i, 30, .5);
        if (st > .1) fireGlow(ctx, -10, -10, 40, Math.sin(t * 10));
      } else {
        ctx.fillStyle = '#04050a'; ship(ctx, 0, 0, p.big ? 1.5 : 1.05, p.kind);
        if (p.flash && Math.sin(t * 7 + i * 3.1) > .82) {
          glowSpot(ctx, -34, -8, 34, 'rgba(255,210,120,A)', .9);
          glowSpot(ctx, W * .001, 0, 0, 'rgba(0,0,0,A)', 0);
        }
      }
      ctx.restore();
      if (p.flash && Math.sin(t * 5.3 + i * 2.4) > .9) glowSpot(ctx, R(i * 9) * W, horizon - 6, 46, 'rgba(255,190,90,A)', .5);
    }
    if (p.little) {
      ctx.fillStyle = '#04050a';
      for (var L = 0; L < 9; L++) {
        var lx = ((t * .06 + L * .12) % 1.1) * W, ly = horizon + 26 + (L % 3) * 26;
        ship(ctx, lx, ly, .5 + (L % 3) * .16, 'small');
      }
    }
    if (p.periscope) {
      ctx.fillStyle = '#04050a';
      ctx.fillRect(W * .16, horizon + 60, 7, -26);
      ctx.fillRect(W * .16 - 6, horizon + 36, 19, 6);
      ctx.strokeStyle = 'rgba(220,230,240,.5)'; ctx.lineWidth = 3;
      var wt = clamp(t * 1.6, 0, 1);
      ctx.beginPath(); ctx.moveTo(W * .18, horizon + 52);
      ctx.lineTo(lerp(W * .18, W * .62, wt), lerp(horizon + 52, horizon + 6, wt)); ctx.stroke();
    }
    if (p.planes) {
      ctx.fillStyle = '#04050a';
      for (var pl = 0; pl < p.planes; pl++) {
        var ph = (t * .35 + pl * .3) % 1.2;
        plane(ctx, ph * (W + 160) - 80, 100 + pl * 30 + Math.sin(ph * 9) * 8, .9, 1);
      }
    }
    if (p.snow) weather(ctx, t, R, 'snow', 60);
  };

  SC.desert = function (ctx, t, p, R) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, p.night ? '#120d10' : '#33150f'); g.addColorStop(.55, p.night ? '#0b0a0d' : '#57230f'); g.addColorStop(1, '#140b08');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!p.night) { moon(ctx, W * .3, H * .34, 40, 2.2); }
    else stars(ctx, R, 50, .4);
    ctx.fillStyle = p.night ? '#0a0806' : '#20100a';
    ctx.beginPath(); ctx.moveTo(0, H * .62);
    for (var x = 0; x <= W; x += 40) ctx.lineTo(x, H * .62 + Math.sin(x * .01 + 1) * 16);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = '#070605';
    ctx.beginPath(); ctx.moveTo(0, H * .78);
    for (var x2 = 0; x2 <= W; x2 += 40) ctx.lineTo(x2, H * .78 + Math.sin(x2 * .008 + 4) * 20);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    if (p.flashline) {
      for (var fl = 0; fl < 10; fl++)
        if (Math.sin(t * 9 + fl * 2.7) > .55) glowSpot(ctx, 40 + fl * (W - 80) / 9, H * .60, 40 + R(fl) * 30, 'rgba(255,200,110,A)', .55);
    }
    var n = p.n || 5, dir = p.dir || 1;
    ctx.fillStyle = '#060504';
    for (var i = 0; i < n; i++) {
      var tx = ((t * .09 * dir + i * .16 + .1) % 1.15); if (dir < 0) tx = 1.15 - tx;
      tank(ctx, tx * (W + 160) - 80, H * .74 + (i % 2) * 16, 1.15 + (i % 2) * .3, dir);
      ctx.fillStyle = 'rgba(120,90,60,.14)';
      ctx.beginPath(); ctx.arc(tx * (W + 160) - 80 - dir * 30, H * .75 + (i % 2) * 16, 18 + Math.sin(t * 5 + i) * 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#060504';
    }
  };

  SC.winter = function (ctx, t, p, R) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#11141c'); g.addColorStop(.6, '#181c26'); g.addColorStop(1, '#0c0e14');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    moon(ctx, W * .2, 80, 22);
    ctx.fillStyle = 'rgba(226,230,238,.16)';
    ctx.beginPath(); ctx.moveTo(0, H * .62);
    for (var x = 0; x <= W; x += 60) ctx.lineTo(x, H * .62 + Math.sin(x * .01 + 2) * 12);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.strokeStyle = '#05060a'; ctx.lineWidth = 3;
    for (var tr = 0; tr < 7; tr++) {
      var txx = 60 + tr * 140 + R(tr) * 40, tyy = H * .60 + R(tr + 8) * 20;
      ctx.beginPath(); ctx.moveTo(txx, tyy); ctx.lineTo(txx, tyy - 60 - R(tr + 4) * 30);
      ctx.moveTo(txx, tyy - 30); ctx.lineTo(txx - 16, tyy - 48);
      ctx.moveTo(txx, tyy - 40); ctx.lineTo(txx + 14, tyy - 60); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(232,236,244,.30)'; ctx.fillRect(0, H * .74, W, H);
    ctx.fillStyle = '#06070b'; ctx.strokeStyle = '#06070b';
    if (p.tanks) {
      for (var tk = 0; tk < (p.tanks || 3); tk++) {
        var kx = ((t * .07 + tk * .22) % 1.1) * (W + 140) - 70;
        tank(ctx, kx, H * .78 + (tk % 2) * 14, 1.2, p.dir || 1);
      }
    }
    var n = p.n == null ? 9 : p.n, dir = p.dir || 1;
    for (var i = 0; i < n; i++) {
      var fx = ((t * .05 * dir + i * .11) % 1.08); if (dir < 0) fx = 1.08 - fx;
      figure(ctx, fx * (W + 100) - 50, H * .84 + (i % 3) * 8, 40 + (i % 3) * 6, t * 6 + i * 2, { rifle: p.rifles && i % 2 === 0, bowed: p.grim });
    }
    weather(ctx, t, R, 'snow', p.blizzard ? 160 : 90);
  };

  SC.air = function (ctx, t, p, R) {
    sky(ctx, p.skyMode || (p.night ? 'night' : 'day'));
    if (p.night) stars(ctx, R, 50, .5);
    ctx.fillStyle = 'rgba(190,195,205,.08)';
    for (var c = 0; c < 4; c++) {
      var cy = 60 + c * 90, cxo = (t * (18 + c * 7)) % (W + 400) - 200;
      ctx.beginPath(); ctx.ellipse(cxo, cy, 150, 22, 0, 0, 7); ctx.fill();
    }
    if (p.contrails) {
      ctx.strokeStyle = 'rgba(235,238,244,.5)'; ctx.lineWidth = 3;
      for (var ct = 0; ct < (p.contrails || 4); ct++) {
        var lead = ((t * .12 + ct * .14) % 1.2) * (W + 240) - 120;
        ctx.beginPath(); ctx.moveTo(-40, 70 + ct * 26 + 40); ctx.lineTo(lead, 70 + ct * 26); ctx.stroke();
        ctx.fillStyle = '#05060a'; plane(ctx, lead, 70 + ct * 26, .8, 1);
      }
    }
    if (p.bombers) {
      ctx.fillStyle = '#05060a';
      for (var b = 0; b < p.bombers; b++) {
        var bx = ((t * .09 + (b % 5) * .11) % 1.2) * (W + 200) - 100;
        plane(ctx, bx, 110 + Math.floor(b / 5) * 46 + (b % 5) * 10, 1.25, 1);
      }
    }
    if (p.fighters) {
      ctx.fillStyle = '#04050a';
      for (var f = 0; f < p.fighters; f++) {
        var ph = (t * .5 + f * .21) % 1.3;
        var fy = 200 + Math.sin(ph * 7 + f) * 90, fdir = f % 2 ? -1 : 1;
        var fx = fdir > 0 ? ph * (W + 200) - 100 : W + 100 - ph * (W + 200);
        plane(ctx, fx, fy, .75, fdir);
        if (p.tracers && Math.sin(t * 11 + f * 4) > .5) {
          ctx.strokeStyle = 'rgba(255,200,110,.8)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(fx + fdir * 16, fy); ctx.lineTo(fx + fdir * 90, fy + 6); ctx.stroke();
        }
      }
    }
    if (p.fall) {
      var ft = clamp(t * 1.2, 0, 1);
      var fxx = lerp(W * .7, W * .25, ft), fyy = lerp(120, H - 120, ft * ft);
      ctx.fillStyle = '#05060a'; plane(ctx, fxx, fyy, .95, -1);
      smoke(ctx, fxx + 20, fyy - 6, t, R, 3, -22, .45);
      fireGlow(ctx, fxx + 8, fyy, 16, Math.sin(t * 12));
    }
    if (p.para) {
      ctx.strokeStyle = '#05060a'; ctx.fillStyle = '#05060a';
      for (var pa = 0; pa < (p.para || 14); pa++) {
        var py = ((t * .12 + R(pa) * .8) % 1) * (H - 120) + 40, px = 80 + R(pa + 40) * (W - 160) + Math.sin(t + pa) * 8;
        ctx.beginPath(); ctx.arc(px, py, 13, Math.PI, 0); ctx.fill();
        ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px - 12, py); ctx.lineTo(px, py + 17); ctx.lineTo(px + 12, py); ctx.stroke();
        ctx.fillRect(px - 2, py + 15, 4, 7);
      }
    }
    if (p.balloons) {
      ctx.fillStyle = '#07080d';
      for (var bl = 0; bl < 4; bl++) {
        var bx2 = 100 + bl * 240, by2 = 140 + Math.sin(t + bl) * 8;
        ctx.beginPath(); ctx.ellipse(bx2, by2, 34, 15, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(160,160,170,.3)'; ctx.beginPath(); ctx.moveTo(bx2, by2 + 14); ctx.lineTo(bx2 - 10, H); ctx.stroke();
      }
    }
    if (p.rocket) {
      var rt = (t * .5) % 1;
      ctx.strokeStyle = 'rgba(240,230,200,.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W * .7 + rt * 40, H); ctx.lineTo(W * .7 + rt * 120, H - rt * (H + 80)); ctx.stroke();
      glowSpot(ctx, W * .7 + rt * 120, H - rt * (H + 80), 20, 'rgba(255,220,150,A)', .8);
    }
    if (p.flak) flakBursts(ctx, t, R, 10, 300);
    skyline(ctx, R, H, 0, '#05060a', .7, 0);
  };

  SC.radio = function (ctx, t, p, R) {
    ctx.fillStyle = '#0a0907'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    for (var s = 0; s < 7; s++) {
      ctx.fillStyle = 'rgba(200,170,110,' + (.05 + .02 * Math.sin(t + s)) + ')';
      ctx.save(); ctx.translate(W * .68, 0); ctx.rotate(.5);
      ctx.fillRect(0, -200 + s * 90, W, 26); ctx.restore();
    }
    ctx.restore();
    if (p.mic) {
      ctx.fillStyle = '#050403';
      ctx.fillRect(W * .40, H - 240, 180, 180);
      ctx.beginPath(); ctx.arc(W * .49, H - 268, 26, 0, 7); ctx.fill();
      ctx.fillRect(W * .3, H - 148, 360, 16);
      ctx.fillRect(W * .46, H - 210, 5, 60);
      ctx.beginPath(); ctx.arc(W * .463, H - 216, 11, 0, 7); ctx.fill();
      var ga2 = Math.sin(t * 2.4) * .3;
      ctx.lineWidth = 9; ctx.strokeStyle = '#050403'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * .52, H - 200); ctx.lineTo(W * .58, H - 216 - ga2 * 40); ctx.stroke();
      glowSpot(ctx, W * .49, H - 250, 190, 'rgba(220,190,130,A)', .10);
    } else {
      ctx.fillStyle = '#0f0c08';
      ctx.beginPath(); ctx.moveTo(W * .30, H - 90); ctx.lineTo(W * .30, H - 300);
      ctx.quadraticCurveTo(W * .40, H - 380, W * .50, H - 300); ctx.lineTo(W * .50, H - 90); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(226,178,90,' + (.7 + Math.sin(t * 8) * .12) + ')';
      ctx.fillRect(W * .345, H - 200, 88, 12);
      ctx.fillStyle = 'rgba(20,16,10,1)'; ctx.fillRect(W * .345, H - 290, 88, 70);
      ctx.fillStyle = 'rgba(226,178,90,.10)'; ctx.fillRect(W * .345, H - 290, 88, 70);
      var lf = clamp(1 - Math.abs(Math.sin(t * 1)) * .1, 0, 1);
      ctx.fillStyle = '#050403';
      figure(ctx, W * .66, H - 92, 130 * lf, 0, { still: true });
      for (var wv = 0; wv < 4; wv++) {
        var wr = ((t * 60 + wv * 34) % 140) + 20;
        ctx.strokeStyle = 'rgba(220,190,130,' + (0.5 - wr / 320) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(W * .40, H - 250, wr, -0.9, 0.9); ctx.stroke();
      }
    }
    if (p.flagHalf) {
      ctx.strokeStyle = '#050403'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(W * .14, H - 90); ctx.lineTo(W * .14, 90); ctx.stroke();
      ctx.fillStyle = '#241d16';
      ctx.beginPath(); ctx.moveTo(W * .145, 210);
      for (var fx2 = 0; fx2 <= 90; fx2 += 10) ctx.lineTo(W * .145 + fx2, 210 + Math.sin(t * 3 + fx2 * .1) * 4);
      for (var fx3 = 90; fx3 >= 0; fx3 -= 10) ctx.lineTo(W * .145 + fx3, 262 + Math.sin(t * 3 + fx3 * .1) * 4);
      ctx.closePath(); ctx.fill();
    }
    ground(ctx, H - 88, '#070605');
  };

  SC.march = function (ctx, t, p, R) {
    sky(ctx, p.mood === 'victory' ? 'dawn' : 'dusk');
    skyline(ctx, R, H - 130, 0, '#08090e', 1.0, p.mood === 'victory' ? 3 : 0);
    ground(ctx, H - 120, '#0a0a0d');
    if (p.snow) weather(ctx, t, R, 'snow', 70);
    var rows = 3;
    for (var r = 0; r < rows; r++) {
      var y = H - 96 + r * 26, hgt = 44 + r * 10, speed = .05 + r * .012, dir = p.dir || 1;
      ctx.fillStyle = r === rows - 1 ? '#040405' : '#07070a'; ctx.strokeStyle = ctx.fillStyle;
      for (var i = 0; i < 13; i++) {
        var fx = ((t * speed * dir + i * .085 + r * .03) % 1.1); if (dir < 0) fx = 1.1 - fx;
        figure(ctx, fx * (W + 120) - 60, y, hgt, t * (p.mood === 'grim' ? 3.4 : 6) + i * 2 + r, { bowed: p.mood === 'grim', rifle: p.mood !== 'grim' && i % 3 === 0 });
        if (p.flags && i % 4 === 1 && r === 1) {
          var px2 = fx * (W + 120) - 60;
          ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px2, y - hgt); ctx.lineTo(px2, y - hgt - 46); ctx.stroke();
          ctx.fillStyle = p.mood === 'victory' ? CRIMD : '#15120e';
          ctx.beginPath(); ctx.moveTo(px2, y - hgt - 46);
          ctx.lineTo(px2 + 34, y - hgt - 40 + Math.sin(t * 4 + i) * 3); ctx.lineTo(px2, y - hgt - 30); ctx.closePath(); ctx.fill();
          ctx.fillStyle = r === rows - 1 ? '#040405' : '#07070a';
        }
      }
      if (p.guards && r === 0) {
        ctx.fillStyle = '#030304'; ctx.strokeStyle = '#030304';
        for (var gd = 0; gd < 4; gd++) figure(ctx, 90 + gd * 240, H - 74, 52, 0, { still: true, rifle: true });
      }
    }
  };

  SC.memorial = function (ctx, t, p, R) {
    ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);
    if (p.train) {
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, H * .52, W, 3);
      for (var c = 0; c < 7; c++) ctx.fillRect(60 + c * 120, H * .52 - 34, 100, 34);
      ctx.fillRect(20, H * .52 - 40, 36, 40);
    }
    for (var a = 0; a < 70; a++) {
      var ax = R(a) * W, ay = (R(a + 70) * H + t * 22) % H;
      ctx.fillStyle = 'rgba(200,196,188,' + (.12 + R(a + 140) * .2) + ')';
      ctx.fillRect(ax, ay, 1.6, 1.6);
    }
    var nC = p.candles == null ? 7 : p.candles;
    for (var i = 0; i < nC; i++) {
      var cx = W / 2 + (i - (nC - 1) / 2) * 70, cy = H - 120;
      ctx.fillStyle = 'rgba(235,225,205,.85)'; ctx.fillRect(cx - 3, cy, 6, 26);
      var fl = Math.sin(t * 9 + i * 2.4) * 2;
      glowSpot(ctx, cx + fl * .4, cy - 10, 26, 'rgba(230,180,90,A)', .5);
      ctx.fillStyle = '#f2d9a0';
      ctx.beginPath(); ctx.ellipse(cx + fl * .4, cy - 8, 2.6, 7, fl * .06, 0, 7); ctx.fill();
    }
    (p.lines || []).forEach(function (L, i) {
      var appear = clamp(t * (p.lines.length + 1) - i, 0, 1);
      ctx.save(); ctx.globalAlpha = appear * .92;
      ctx.fillStyle = IVORY; ctx.textAlign = 'center';
      ctx.font = (i === 0 ? '600 26px' : 'italic 20px') + ' Georgia, serif';
      try { ctx.letterSpacing = i === 0 ? '4px' : '1px'; } catch (e) {}
      ctx.fillText(L._text, W / 2, H * .34 + i * 44);
      ctx.restore();
    });
  };

  SC.landing = function (ctx, t, p, R) {
    sky(ctx, p.night ? 'night' : 'day');
    if (p.night) stars(ctx, R, 40, .4);
    var horizon = H * .5;
    var g = ctx.createLinearGradient(0, horizon, 0, H * .72);
    g.addColorStop(0, '#101826'); g.addColorStop(1, '#0a0f18');
    ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H * .72 - horizon);
    ctx.fillStyle = p.jungle ? '#0d1208' : '#16120c';
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * .8); ctx.lineTo(W * .45, H * .68); ctx.lineTo(W, H * .64); ctx.lineTo(W, H); ctx.fill();
    if (p.cliff) { ctx.fillStyle = '#070707'; ctx.beginPath(); ctx.moveTo(W * .62, H * .64); ctx.lineTo(W * .78, H * .30); ctx.lineTo(W, H * .26); ctx.lineTo(W, H * .64); ctx.fill(); }
    if (p.jungle) {
      ctx.strokeStyle = '#060806'; ctx.lineWidth = 6;
      for (var pj = 0; pj < 5; pj++) {
        var pxj = W * .6 + pj * 70, pyj = H * .66;
        ctx.beginPath(); ctx.moveTo(pxj, pyj); ctx.quadraticCurveTo(pxj + 10, pyj - 70, pxj + 26, pyj - 96); ctx.stroke();
        for (var fr = 0; fr < 5; fr++) {
          ctx.beginPath(); ctx.moveTo(pxj + 26, pyj - 96);
          ctx.quadraticCurveTo(pxj + 26 + Math.cos(fr * 1.2) * 40, pyj - 110, pxj + 26 + Math.cos(fr * 1.2) * 58, pyj - 96 + Math.sin(fr) * 14); ctx.stroke();
        }
      }
    }
    ctx.fillStyle = '#05060a';
    for (var ob = 0; ob < 6; ob++) {
      var ox = W * .35 + ob * 90 + R(ob) * 30, oy = H * .70 + R(ob + 8) * 30;
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(.6);
      ctx.fillRect(-14, -3, 28, 5); ctx.rotate(1.2); ctx.fillRect(-14, -3, 28, 5); ctx.restore();
    }
    for (var b = 0; b < (p.craft || 3); b++) {
      var bt = clamp(t * 1.1 - b * .12, 0, 1);
      var bx = lerp(-80, W * .28, bt) + b * 60, by = horizon + 40 + b * 34;
      ctx.fillStyle = '#04050a';
      ctx.fillRect(bx - 40, by - 18, 80, 20);
      var ramp = clamp((bt - .8) * 6, 0, 1);
      ctx.save(); ctx.translate(bx + 40, by - 16); ctx.rotate(ramp * 1.1); ctx.fillRect(0, 0, 4, 18); ctx.restore();
      if (ramp > .6) {
        for (var s2 = 0; s2 < 4; s2++)
          figure(ctx, bx + 52 + s2 * 20 + ramp * 20, by + 4 + (s2 % 2) * 5, 30, t * 8 + s2, { rifle: true });
      }
    }
    if (p.tracers !== false) {
      for (var tr2 = 0; tr2 < 7; tr2++) {
        if (Math.sin(t * 8 + tr2 * 2.6) < .1) continue;
        ctx.strokeStyle = 'rgba(255,190,90,.7)'; ctx.lineWidth = 2;
        var ty1 = H * .5 + R(tr2) * 40;
        ctx.beginPath(); ctx.moveTo(W * (p.cliff ? .8 : .9), H * (p.cliff ? .42 : .6) + R(tr2 + 4) * 30);
        ctx.lineTo(W * .3 + R(tr2 + 9) * 120, ty1 + 80); ctx.stroke();
      }
    }
    if (p.night) { for (var gl = 0; gl < 3; gl++) if (Math.sin(t * 6 + gl * 2) > .6) fireGlow(ctx, W * .55 + gl * 120, H * .62, 30, Math.sin(t * 11)); }
  };

  SC.flash = function (ctx, t, p, R) {
    if (t < .22) {
      sky(ctx, 'night'); stars(ctx, R, 60, .5);
      if (p.tower) { ctx.strokeStyle = '#05060a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2 - 16, H - 80); ctx.lineTo(W / 2, H - 220); ctx.lineTo(W / 2 + 16, H - 80); ctx.moveTo(W / 2 - 10, H - 130); ctx.lineTo(W / 2 + 10, H - 130); ctx.stroke(); }
      if (p.city) skyline(ctx, R, H - 70, 0, '#06070b', 1.1, 1);
      ground(ctx, H - (p.city ? 64 : 78), '#0a0908');
      label(ctx, p._pre || '', W / 2, H * .3, 15);
    } else if (t < .34) {
      var wt = 1 - (t - .22) / .12 * .15;
      ctx.fillStyle = 'rgba(255,252,240,' + wt + ')'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,.9)';
      if (p.city) skyline(ctx, R, H - 70, 0, 'rgba(0,0,0,.9)', 1.1, 0);
    } else {
      var ft = (t - .34) / .66;
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(' + Math.round(lerp(250, 40, ft)) + ',' + Math.round(lerp(240, 30, ft)) + ',' + Math.round(lerp(220, 28, ft)) + ',1)');
      g.addColorStop(1, 'rgba(' + Math.round(lerp(180, 12, ft)) + ',' + Math.round(lerp(140, 10, ft)) + ',' + Math.round(lerp(110, 10, ft)) + ',1)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(20,14,10,' + (.5 + ft * .5) + ')';
      var col = ctx.createLinearGradient(W * .5, H, W * .5, 60);
      col.addColorStop(0, 'rgba(30,22,16,' + (.5 + ft * .4) + ')'); col.addColorStop(1, 'rgba(30,22,16,0)');
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(W * .46, H); ctx.quadraticCurveTo(W * .44, H * .5, W * .40, 140);
      ctx.quadraticCurveTo(W * .5, 60, W * .60, 140); ctx.quadraticCurveTo(W * .56, H * .5, W * .54, H); ctx.fill();
      if (p.city) skyline(ctx, R, H - 70, 0, 'rgba(10,8,8,' + (.6 + ft * .4) + ')', 1.1, 0);
      for (var a = 0; a < 80; a++) {
        var ax = R(a) * W, ay = (R(a + 70) * H + t * 30) % H;
        ctx.fillStyle = 'rgba(60,52,46,' + (.3 + R(a + 140) * .3) + ')';
        ctx.fillRect(ax, ay, 2, 2);
      }
    }
  };

  SC.deck = function (ctx, t, p, R) {
    sky(ctx, 'day');
    ctx.fillStyle = 'rgba(230,232,238,.12)';
    ctx.beginPath(); ctx.ellipse(W * .3 + t * 30, 90, 170, 26, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#0a0c12';
    ctx.beginPath(); ctx.moveTo(0, H * .30);
    ctx.lineTo(W * .5, H * .34); ctx.lineTo(W, H * .30); ctx.lineTo(W, 0); ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = '#05060a';
    ctx.save();
    ctx.translate(0, -30);
    for (var g2 = 0; g2 < 3; g2++) {
      ctx.save(); ctx.translate(W * .12, H * .22 + g2 * 20); ctx.rotate(-.16);
      ctx.fillRect(0, 0, W * .5, 14); ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = '#0d0f16'; ctx.fillRect(0, H * .62, W, H);
    ctx.fillStyle = '#12141c'; ctx.fillRect(0, H * .62, W, 6);
    ctx.fillStyle = '#100d08';
    ctx.fillRect(W * .38, H * .56, 220, 34);
    ctx.fillStyle = '#050505'; ctx.strokeStyle = '#050505';
    figure(ctx, W * .34, H * .60, 74, 0, { still: true });
    figure(ctx, W * .64, H * .60, 74, 0, { still: true });
    for (var i = 0; i < 8; i++) figure(ctx, W * .12 + i * 44, H * .70, 60, 0, { still: true });
    if (t > .68) {
      ctx.fillStyle = '#05060a';
      for (var fpl = 0; fpl < 12; fpl++) {
        var fx = (t - .68) / .32 * (W + 300) - 150 + (fpl % 4) * 40;
        plane(ctx, fx, 60 + Math.floor(fpl / 4) * 22, .6, 1);
      }
    }
  };

  SC.noir = function (ctx, t, p, R) {
    ctx.fillStyle = '#080706'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W * .62, H * .1); ctx.rotate(.42);
    for (var s = 0; s < 9; s++) {
      ctx.fillStyle = 'rgba(215,190,140,' + (.10 + .03 * Math.sin(t * .7 + s)) + ')';
      ctx.fillRect(-500, s * 64, 1100, 30);
    }
    ctx.restore();
    if (p.tunnel) {
      ctx.fillStyle = '#020202'; ctx.fillRect(0, 0, W, H);
      for (var b = 0; b < 3; b++) {
        var bx = ((t * .2 + b * .3) % 1) * W;
        glowSpot(ctx, bx, H * .6 + Math.sin(t * 2 + b) * 30, 60, 'rgba(230,210,160,A)', .25);
      }
      ctx.fillStyle = 'rgba(200,190,170,.06)'; ctx.fillRect(0, H * .52, W, 4);
    } else {
      ctx.fillStyle = '#0d0b08';
      ctx.fillRect(W * .12, H - 200, 300, 110);
      ctx.fillStyle = 'rgba(238,226,196,.85)';
      ctx.fillRect(W * .16, H - 190, 90, 60);
      ctx.fillRect(W * .28, H - 184, 80, 54);
      if (p.clock) {
        ctx.strokeStyle = 'rgba(220,205,170,.6)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(W * .82, 130, 40, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * .82, 130);
        ctx.lineTo(W * .82 + Math.cos(t * 2 - 1.57) * 28, 130 + Math.sin(t * 2 - 1.57) * 28); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * .82, 130); ctx.lineTo(W * .82 + Math.cos(t * .3 - .8) * 20, 130 + Math.sin(t * .3 - .8) * 20); ctx.stroke();
      }
      ctx.fillStyle = '#040404'; ctx.strokeStyle = '#040404';
      figure(ctx, W * .5, H - 88, 150, 0, { still: true });
      smoke(ctx, W * .53, H - 210, t, R, 2, 24, .2);
    }
    ground(ctx, H - 86, '#060505');
  };

  SC.train = function (ctx, t, p, R) {
    sky(ctx, p.grim ? 'night' : 'dusk');
    stars(ctx, R, 40, .35);
    moon(ctx, W * .16, 90, 18);
    ctx.fillStyle = '#08090d';
    ctx.beginPath(); ctx.moveTo(0, H * .58);
    for (var x = 0; x <= W; x += 50) ctx.lineTo(x, H * .58 + Math.sin(x * .006 + 2) * 18);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.strokeStyle = '#0b0c10'; ctx.lineWidth = 3;
    for (var tp = 0; tp < 8; tp++) {
      var px = ((tp * 140 - t * 60) % (W + 140) + W + 140) % (W + 140) - 70;
      ctx.beginPath(); ctx.moveTo(px, H * .72); ctx.lineTo(px, H * .52);
      ctx.moveTo(px - 12, H * .55); ctx.lineTo(px + 12, H * .55); ctx.stroke();
    }
    ctx.fillStyle = '#0f1013'; ctx.fillRect(0, H * .74, W, 5);
    ctx.fillStyle = '#050506';
    var off = -((t * 90) % 160);
    ctx.fillRect(off - 160, H * .74 - 46, 70, 46);
    ctx.beginPath(); ctx.arc(off - 105, H * .74 - 56, 12, 0, 7); ctx.fill();
    for (var c = 0; c < 9; c++) {
      var cx = off + c * 150;
      ctx.fillRect(cx, H * .74 - (p.industrial && c % 2 ? 26 : 40), 120, p.industrial && c % 2 ? 26 : 40);
      if (p.industrial && c % 2) { ctx.beginPath(); ctx.arc(cx + 60, H * .74 - 40, 16, Math.PI, 0); ctx.fill(); }
    }
    smoke(ctx, off - 105, H * .74 - 66, t, R, 4, 20, .3);
    if (p.snow) weather(ctx, t, R, 'snow', 70);
  };

  SC.flagraise = function (ctx, t, p, R) {
    sky(ctx, p.skyMode || 'dawn');
    if (p.ruin) {
      ctx.fillStyle = '#08080b';
      ctx.beginPath(); ctx.moveTo(W * .1, H); ctx.lineTo(W * .12, H * .42); ctx.lineTo(W * .2, H * .40);
      ctx.lineTo(W * .22, H * .56); ctx.lineTo(W * .34, H * .52); ctx.lineTo(W * .36, H * .30);
      ctx.lineTo(W * .52, H * .28); ctx.lineTo(W * .55, H * .6); ctx.lineTo(W * .8, H * .55);
      ctx.lineTo(W * .84, H * .72); ctx.lineTo(W, H * .7); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      for (var wdw = 0; wdw < 9; wdw++) {
        ctx.fillStyle = 'rgba(58,20,14,.8)';
        ctx.fillRect(W * .38 + (wdw % 3) * 34, H * .34 + Math.floor(wdw / 3) * 40, 16, 24);
      }
    } else {
      ctx.fillStyle = '#0a0a0d';
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W * .28, H * .52); ctx.lineTo(W * .52, H * .40);
      ctx.lineTo(W * .72, H * .5); ctx.lineTo(W, H * .78); ctx.lineTo(W, H); ctx.fill();
    }
    var baseX = W * (p.x || .5), baseY = H * (p.y || .42);
    var ang = lerp(.5, 1.45, ease(clamp(t * 1.3, 0, 1)));
    ctx.strokeStyle = '#050505'; ctx.lineWidth = 6;
    var tipX = baseX + Math.cos(ang) * 150, tipY = baseY - Math.sin(ang) * 150;
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(tipX, tipY); ctx.stroke();
    if (t > .45) {
      var un = clamp((t - .45) * 3, 0, 1);
      ctx.fillStyle = p.red ? CRIMD : '#191410';
      ctx.beginPath(); ctx.moveTo(tipX, tipY);
      for (var fx = 0; fx <= 60 * un; fx += 8) ctx.lineTo(tipX + fx, tipY + 8 + Math.sin(t * 5 + fx * .18) * 5);
      for (var fx2 = 60 * un; fx2 >= 0; fx2 -= 8) ctx.lineTo(tipX + fx2, tipY + 40 + Math.sin(t * 5 + fx2 * .18) * 5);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#050505'; ctx.strokeStyle = '#050505';
    for (var i = 0; i < (p.n || 4); i++)
      figure(ctx, baseX - 40 - i * 26, baseY + 40 + i * 6, 46, 0, { still: true });
  };

  SC.tanks = function (ctx, t, p, R) {
    sky(ctx, 'night'); stars(ctx, R, 30, .3);
    if (p.searchlights) { searchBeam(ctx, W * .1, 1.2, 700); searchBeam(ctx, W * .3, 1.5, 700); searchBeam(ctx, W * .55, 1.1, 700); }
    ctx.fillStyle = p.snow ? 'rgba(226,230,238,.14)' : '#0b0a08';
    ctx.beginPath(); ctx.moveTo(0, H * .64);
    for (var x = 0; x <= W; x += 60) ctx.lineTo(x, H * .64 + Math.sin(x * .009) * 14);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    for (var b = 0; b < 4; b++) {
      var hx = 120 + R(b) * (W - 240);
      if (t > .2 + b * .12) fireGlow(ctx, hx, H * .66, 26, Math.sin(t * 10 + b));
    }
    ctx.fillStyle = '#050504';
    for (var i = 0; i < (p.n || 4); i++) {
      var lx = ((t * .05 + i * .2) % 1) * W * .45;
      tank(ctx, lx, H * .78 + (i % 2) * 14, 1.25, 1);
      if (Math.sin(t * 6.5 + i * 2.2) > .78) glowSpot(ctx, lx + 34, H * .74 + (i % 2) * 14 - 14, 30, 'rgba(255,210,120,A)', .9);
    }
    for (var j = 0; j < (p.n || 4); j++) {
      var rx = W - ((t * .04 + j * .2) % 1) * W * .4;
      tank(ctx, rx, H * .80 + (j % 2) * 12, 1.15, -1);
      if (Math.sin(t * 7.1 + j * 2.9) > .8) glowSpot(ctx, rx - 30, H * .76 + (j % 2) * 12 - 14, 26, 'rgba(255,200,110,A)', .85);
    }
    if (p.mud) {
      ctx.fillStyle = 'rgba(40,32,22,.8)'; ctx.fillRect(0, H * .84, W, H);
      for (var m = 0; m < 12; m++) {
        ctx.fillStyle = 'rgba(60,48,32,.6)';
        ctx.beginPath(); ctx.ellipse(R(m) * W, H * .87 + R(m + 20) * 40, 40 + R(m + 40) * 40, 8, 0, 0, 7); ctx.fill();
      }
    }
    if (p.snow) weather(ctx, t, R, 'snow', 90);
  };

  SC.barricade = function (ctx, t, p, R) {
    sky(ctx, 'red');
    ctx.fillStyle = '#08080b'; ctx.fillRect(0, 60, W * .24, H);
    ctx.fillStyle = '#0a090c'; ctx.fillRect(W * .76, 40, W * .24, H);
    for (var wd = 0; wd < 10; wd++) {
      var wx = (wd % 2) ? W * .8 + (wd % 4) * 26 : W * .04 + (wd % 4) * 26;
      var wy = 120 + Math.floor(wd / 2) * 70;
      ctx.fillStyle = Math.sin(t * 7 + wd * 2.3) > .74 ? 'rgba(255,205,120,.9)' : 'rgba(46,20,14,.9)';
      ctx.fillRect(wx, wy, 14, 22);
    }
    fireGlow(ctx, W * .5, H * .5, 120, Math.sin(t * 8));
    skyline(ctx, R, H * .56, 0, '#0b0a0e', .6, 0);
    ground(ctx, H * .8, '#0a090b');
    ctx.fillStyle = '#060505';
    ctx.beginPath(); ctx.moveTo(W * .3, H * .8);
    ctx.lineTo(W * .38, H * .62); ctx.lineTo(W * .5, H * .58); ctx.lineTo(W * .62, H * .63); ctx.lineTo(W * .7, H * .8);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(W * .43, H * .68); ctx.rotate(.8); ctx.fillRect(0, 0, 60, 8); ctx.restore();
    ctx.save(); ctx.translate(W * .55, H * .64); ctx.rotate(-.5); ctx.fillRect(0, 0, 52, 8); ctx.restore();
    ctx.strokeStyle = '#060505';
    for (var i = 0; i < 5; i++) {
      figure(ctx, W * .34 + i * 60, H * .66 - (i % 2) * 8, 36, 0, { still: true, rifle: true });
      if (Math.sin(t * 9 + i * 2.1) > .8) glowSpot(ctx, W * .34 + i * 60 + 20, H * .66 - 30, 20, 'rgba(255,210,130,A)', .9);
    }
    if (p.flag !== false) {
      ctx.strokeStyle = '#050505'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(W * .5, H * .58); ctx.lineTo(W * .5, H * .40); ctx.stroke();
      ctx.fillStyle = p.redflag ? CRIMD : '#e8dfc6';
      ctx.beginPath(); ctx.moveTo(W * .5, H * .40);
      for (var f = 0; f <= 44; f += 8) ctx.lineTo(W * .5 + f, H * .40 + 4 + Math.sin(t * 5 + f * .2) * 4);
      for (var f2 = 44; f2 >= 0; f2 -= 8) ctx.lineTo(W * .5 + f2, H * .40 + 26 + Math.sin(t * 5 + f2 * .2) * 4);
      ctx.closePath(); ctx.fill();
    }
  };

  SC.factory = function (ctx, t, p, R) {
    ctx.fillStyle = '#0a0908'; ctx.fillRect(0, 0, W, H);
    glowSpot(ctx, W * .5, H * .3, 300, 'rgba(214,170,100,A)', .07);
    if (p.pile) {
      ctx.fillStyle = '#0e0c0a';
      for (var r = 0; r < 7; r++)
        for (var c = 0; c < 9 - (r % 2); c++)
          ctx.fillRect(W * .28 + c * 46 + (r % 2) * 22, H - 120 - r * 34, 42, 30);
      ctx.strokeStyle = 'rgba(230,215,180,.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W * .16, H * .32, 46, 0, 7); ctx.stroke();
      var need = lerp(-2.2, -0.5, ease(clamp(t * 1.2, 0, 1)));
      ctx.beginPath(); ctx.moveTo(W * .16, H * .32);
      ctx.lineTo(W * .16 + Math.cos(need) * 36, H * .32 + Math.sin(need) * 36); ctx.stroke();
      ctx.fillStyle = '#050504'; ctx.strokeStyle = '#050504';
      figure(ctx, W * .78, H - 96, 90, 0, { still: true });
      figure(ctx, W * .86, H - 92, 84, 0, { still: true });
    } else if (p.lab) {
      ctx.fillStyle = '#0d0b09'; ctx.fillRect(W * .1, H - 190, W * .8, 14);
      ctx.strokeStyle = 'rgba(220,205,170,.5)'; ctx.lineWidth = 2;
      for (var fl2 = 0; fl2 < 4; fl2++) {
        var fx = W * .2 + fl2 * 150;
        ctx.beginPath(); ctx.moveTo(fx, H - 250); ctx.lineTo(fx, H - 214);
        ctx.moveTo(fx - 16, H - 190); ctx.arc(fx, H - 200, 18, 2.6, .5); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(240,232,210,.10)'; ctx.fillRect(W * .58, 80, 300, 180);
      ctx.strokeStyle = 'rgba(240,232,210,.4)';
      for (var ln = 0; ln < 5; ln++) {
        ctx.beginPath(); ctx.moveTo(W * .6, 110 + ln * 32);
        ctx.lineTo(W * .6 + clamp(t * 2 - ln * .3, 0, 1) * 230 * R(ln), 110 + ln * 32); ctx.stroke();
      }
      ctx.fillStyle = '#050504'; ctx.strokeStyle = '#050504';
      figure(ctx, W * .4, H - 96, 96, 0, { still: true });
    } else {
      for (var g3 = 0; g3 < 3; g3++) {
        var gx = W * (.2 + g3 * .3), gy = H * .36, gr = 60 + g3 * 14;
        ctx.strokeStyle = '#050403'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.stroke();
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(t * (g3 % 2 ? -1 : 1) * 1.2);
        for (var sp = 0; sp < 8; sp++) { ctx.rotate(Math.PI / 4); ctx.fillStyle = '#050403'; ctx.fillRect(gr - 6, -7, 16, 14); }
        ctx.restore();
      }
      for (var s3 = 0; s3 < 14; s3++) {
        var ph2 = (t * 2 + R(s3) * 3) % 1;
        ctx.fillStyle = 'rgba(255,190,90,' + (1 - ph2) + ')';
        ctx.fillRect(W * .5 + (R(s3 + 9) - .5) * 200, H * .6 + ph2 * 80, 2.4, 2.4);
      }
      ctx.fillStyle = '#050504'; ctx.strokeStyle = '#050504';
      for (var wk = 0; wk < 4; wk++) figure(ctx, W * .16 + wk * 220, H - 92, 66, 0, { still: true });
      ctx.fillStyle = '#0b0a08'; ctx.fillRect(0, H - 88, W, 10);
    }
    ground(ctx, H - 80, '#070605');
  };

  /* ---------- post effects ---------- */
  var grainTiles = null;
  function makeGrain() {
    grainTiles = [];
    for (var g = 0; g < 3; g++) {
      var c = document.createElement('canvas'); c.width = 480; c.height = 270;
      var x = c.getContext('2d'), img = x.createImageData(480, 270), rnd = mulberry(g * 999 + 7);
      for (var i = 0; i < img.data.length; i += 4) {
        var v = rnd() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 26;
      }
      x.putImageData(img, 0, 0); grainTiles.push(c);
    }
  }
  function post(ctx, time, R) {
    if (!grainTiles) makeGrain();
    var idx = Math.abs(Math.floor(((time || 0) * 11))) % 3;
    var tile = grainTiles[idx];
    if (tile) { ctx.save(); ctx.globalAlpha = .5; try { ctx.drawImage(tile, 0, 0, W, H); } catch (e) {} ctx.restore(); }
    var v = ctx.createRadialGradient(W / 2, H / 2, H * .38, W / 2, H / 2, H * .95);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(140,40,20,.045)'; ctx.fillRect(0, 0, W, H);
    var fl = Math.sin(time * 47) * Math.sin(time * 31);
    if (fl > .93) { ctx.fillStyle = 'rgba(255,250,235,.04)'; ctx.fillRect(0, 0, W, H); }
    if (Math.sin(time * 13.7) > .985) {
      ctx.strokeStyle = 'rgba(230,225,210,.16)'; ctx.lineWidth = 1;
      var sx = (Math.sin(time * 91) * .5 + .5) * W;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 4, H); ctx.stroke();
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, BAR); ctx.fillRect(0, H - BAR, W, BAR);
  }

  /* ---------- player ---------- */
  var ui = null, st = null, rafId = 0;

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

  function compile(film, lang) {
    var shots = [], at = 0;
    var list = film.shots.slice();
    list.push({ s: 'title', d: 2.6, p: { end: true, small: true, t: { en: '— FIN —', tr: '— SON —' } } });
    list.forEach(function (sh, idx) {
      var p = resolveParams(sh.p || {}, lang);
      if (sh.t) p._text = tx(sh.t, lang);
      if (sh.st) p._sub = tx(sh.st, lang);
      var subs = (sh.sub || []).map(function (s, i, arr) {
        return { start: s[0], end: (arr[i + 1] ? arr[i + 1][0] : 1.02), text: tx(s[1], lang) };
      });
      shots.push({ fn: SC[sh.s] || SC.title, d: sh.d || 6, p: p, subs: subs, at: at, R: makeR(seedFrom((film.key || '') + sh.s + idx)) });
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
    rafId = requestAnimationFrame(frame);            /* re-arm first: a draw error must never kill the loop */
    var dt = Math.min(.05, (now - st.last) / 1000) * (st.rate || 1);
    st.last = now;
    if (!st.paused && !st.done) st.t += dt;
    if (st.t >= st.dur) { st.t = st.dur - .001; st.done = true; ui.replay.classList.add('show'); }
    try { render(); } catch (e) {}
  }

  function render() {
    var ctx = ui.ctx;
    var shots = st.shots, cur = shots[0];
    for (var i = 0; i < shots.length; i++) if (st.t >= shots[i].at) cur = shots[i];
    var tt = clamp((st.t - cur.at) / cur.d, 0, 1);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    try { cur.fn(ctx, tt, cur.p, cur.R); } catch (e) { /* never kill the loop on a draw error */ }
    var edge = Math.min(tt, 1 - tt) * cur.d;
    if (edge < .4) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - edge / .4) + ')'; ctx.fillRect(0, 0, W, H); }
    post(ctx, st.t, cur.R);
    ctx.restore();
    var subText = '';
    for (var s2 = 0; s2 < cur.subs.length; s2++)
      if (tt >= cur.subs[s2].start && tt < cur.subs[s2].end) subText = cur.subs[s2].text;
    if (subText !== st.lastSub) { ui.subs.textContent = subText; st.lastSub = subText; }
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
    seek: function (sec) { if (st) { st.t = clamp(sec, 0, st.dur - .01); st.paused = true; render(); } },
    _state: function () { return st; }
  };
})();
