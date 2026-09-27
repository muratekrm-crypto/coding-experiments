/* The Great War — film engine · interiors, staff maps, public squares
   Same contract as sets.js: { light, ground, layers:[{z,res,blur,blend,paint}], dyn:[{z,blend,draw}], init, sway, pt }.
   Interiors are lit like film noir: hard window shafts, pools of lamplight, rim-lit silhouettes. */
(function () {
  "use strict";
  var GW = window.GW, A = GW.A, B = A.B, FX = GW.FX, ACT = GW.ACT, W = GW.W, H = GW.H, M = A.M, TAU = GW.TAU;
  var SETS = GW.SETS, occluder = SETS._occluder;
  function c(col, a) { return GW.css(col, a); }
  function mix(a, b, t) { return GW.mix(a, b, t); }
  function persp(vx, vy) { return function (x, y, d) { return [vx + (x - vx) / d, vy + (y - vy) / d]; }; }
  function quad(g, q) { A.poly(g, [q[0][0], q[0][1], q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]]); }
  function vgrad(g, y0, y1, c0, c1) { var gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
  function hgrad(g, x0, x1, c0, c1) { var gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }

  /* ================= shared interior pieces ================= */
  /* Light shaft between a window edge (a) and a floor patch (b); each is [x0,y0,x1,y1]. */
  function shaft(g, a, b, col, alpha) {
    var gr = g.createLinearGradient((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    gr.addColorStop(0, c(col, alpha)); gr.addColorStop(0.55, c(col, alpha * 0.4)); gr.addColorStop(1, c(col, 0));
    g.fillStyle = gr;
    A.poly(g, [a[0], a[1], a[2], a[3], b[2], b[3], b[0], b[1]]);
  }
  function glass(g, P, x, y, w, h) { return vgrad(g, y, y + h, c(mix(P.light, P.sky[2], 0.25)), c(mix(P.sky[2], P.sky[1], 0.35))); }
  /* Flat arched or square window with glazing bars. */
  function windowFlat(g, P, x, y, w, h, arch, bars, view) {
    g.save();
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + (arch ? w / 2 : 0));
    if (arch) g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); else g.lineTo(x + w, y);
    g.lineTo(x + w, y + h); g.closePath();
    g.fillStyle = glass(g, P, x, y, w, h); g.fill();
    g.clip();
    if (view) view(g, x, y, w, h);
    g.restore();
    g.strokeStyle = c(P.ink, 0.9); g.lineWidth = Math.max(3, w * 0.035);
    g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h);
    var nb = bars || 4, top = y + (arch ? w / 2 : 0);
    for (var k = 1; k < nb; k++) { var yy = top + k * (h - (top - y)) / nb; g.moveTo(x, yy); g.lineTo(x + w, yy); }
    g.stroke();
    g.lineWidth = Math.max(5, w * 0.06); g.strokeStyle = c(P.ink);
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, top); if (arch) g.arc(x + w / 2, top, w / 2, Math.PI, 0); else g.lineTo(x + w, y); g.lineTo(x + w, y + h); g.stroke();
  }
  function drape(g, x, y0, y1, w, lite, dark, swag) {
    var n = Math.max(3, Math.round(w / 16));
    for (var i = 0; i < n; i++) {
      var x0 = x + (i / n) * w, x1 = x + ((i + 1) / n) * w;
      g.fillStyle = hgrad(g, x0, x1, dark, i % 2 ? lite : dark);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0);
      g.lineTo(x1 + (i % 2 ? 5 : -3) + (swag || 0) * (i / n), y1); g.lineTo(x0 + (i % 2 ? -2 : 4) + (swag || 0) * (i / n), y1); g.closePath(); g.fill();
    }
  }
  function portrait(g, P, x, y, w, h, who) {
    g.fillStyle = c(mix(P.ink, P.mid, 0.25)); A.rect(g, x - 12, y - 12, w + 24, h + 24);
    g.strokeStyle = c(P.rim, 0.3); g.lineWidth = 2; g.strokeRect(x - 7, y - 7, w + 14, h + 14);
    g.fillStyle = vgrad(g, y, y + h, c(mix(P.far, P.mid, 0.35)), c(mix(P.mid, P.ink, 0.55))); A.rect(g, x, y, w, h);
    var cx = x + w / 2, cy = y + h * 0.4;
    g.fillStyle = c(mix(P.ink, P.mid, 0.35));
    g.beginPath(); g.arc(cx, cy, w * 0.15, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(cx - w * 0.38, y + h); g.quadraticCurveTo(cx - w * 0.32, cy + w * 0.22, cx, cy + w * 0.17); g.quadraticCurveTo(cx + w * 0.32, cy + w * 0.22, cx + w * 0.38, y + h); g.fill();
    if (who === "kaiser") A.poly(g, [cx - 3, cy - w * 0.14, cx, cy - w * 0.32, cx + 3, cy - w * 0.14]);
    if (who === "fez") A.poly(g, [cx - w * 0.1, cy - w * 0.1, cx - w * 0.08, cy - w * 0.28, cx + w * 0.08, cy - w * 0.28, cx + w * 0.1, cy - w * 0.1]);
    g.fillStyle = c(P.rim, 0.12); A.rect(g, x, y, w, 3);
  }
  function chandelier(g, P, x, y, s) {
    g.fillStyle = c(P.ink); g.strokeStyle = c(P.ink);
    g.lineWidth = 2.5 * s; g.beginPath(); g.moveTo(x, -M); g.lineTo(x, y - 30 * s); g.stroke();
    g.beginPath(); g.ellipse(x, y, 64 * s, 13 * s, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x - 24 * s, y); g.quadraticCurveTo(x, y + 70 * s, x + 24 * s, y); g.fill();
    g.beginPath(); g.ellipse(x, y - 30 * s, 30 * s, 7 * s, 0, 0, TAU); g.fill();
    for (var i = -3; i <= 3; i++) A.rect(g, x + i * 19 * s - 1.6 * s, y - 20 * s, 3.2 * s, 14 * s);
    for (i = -4; i <= 4; i++) { g.beginPath(); g.arc(x + i * 14 * s, y + 20 * s - Math.abs(i) * 1.6 * s, 2.4 * s, 0, TAU); g.fill(); }
  }
  function chandelierLight(g, P, x, y, s) {
    A.glow(g, x, y - 14 * s, 300 * s, P.glow, 0.3);
    for (var i = -3; i <= 3; i++) A.glow(g, x + i * 19 * s, y - 25 * s, 13 * s, "#fff0c8", 0.95);
  }
  function glints(g, t, pts, seed) {
    for (var i = 0; i < pts.length; i++) {
      var k = Math.max(0, Math.sin(t * 0.004 + i * 2.3 + seed) * Math.sin(t * 0.0017 + i));
      if (k > 0.6) A.glow(g, pts[i][0], pts[i][1], 9, "#fff6e0", (k - 0.6) * 2.2);
    }
  }
  function flicker(t, i) { return 0.82 + 0.1 * Math.sin(t * 0.021 + i * 3.1) + 0.08 * Math.sin(t * 0.047 + i); }
  function rivets(g, x0, x1, y, step, col) { g.fillStyle = col; for (var x = x0; x < x1; x += step) { g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); } }
  function books(g, P, x, y, w, h, R) {
    g.fillStyle = c(mix(P.ink, P.mid, 0.35)); A.rect(g, x, y, w, h);
    for (var sh = 0; sh < 5; sh++) {
      var sy = y + 18 + sh * (h - 20) / 5, bh = (h - 20) / 5 - 12;
      g.fillStyle = c(P.ink); A.rect(g, x, sy + bh, w, 10);
      for (var bx = x + 6; bx < x + w - 10;) {
        var bw = 7 + R() * 9, hh = bh * (0.7 + R() * 0.3);
        g.fillStyle = c(mix(mix(P.mid, P.far, R() * 0.5), ["#5a2a1e", "#23303b", "#3d3a22", "#2d1e16"][(R() * 4) | 0], 0.35));
        A.rect(g, bx, sy + bh - hh, bw, hh);
        if (R() < 0.3) { g.fillStyle = c(P.rim, 0.18); A.rect(g, bx + 2, sy + bh - hh + 8, bw - 4, 2); }
        bx += bw + 1;
      }
    }
  }
  function clock(g, P, x, y, r, hour) {
    g.fillStyle = c(P.ink); g.beginPath(); g.arc(x, y, r + 7, 0, TAU); g.fill();
    g.fillStyle = c(mix(P.light, P.far, 0.45)); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = c(P.ink); g.lineWidth = 2;
    for (var i = 0; i < 12; i++) { var a = i * TAU / 12; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); g.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); g.stroke(); }
    var hh = (hour == null ? 10.2 : hour), ha = (hh % 12) / 12 * TAU - Math.PI / 2, ma = (hh % 1) * TAU - Math.PI / 2;
    g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ha) * r * 0.5, y + Math.sin(ha) * r * 0.5); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ma) * r * 0.78, y + Math.sin(ma) * r * 0.78); g.stroke();
  }
  function banner(g, x, y, w, h, cols, t) {
    var n = cols.length;
    for (var i = 0; i < n; i++) {
      g.fillStyle = cols[i];
      var y0 = y + (i / n) * h, y1 = y + ((i + 1) / n) * h;
      g.beginPath(); g.moveTo(x, y0);
      for (var k = 0; k <= 6; k++) g.lineTo(x + (k / 6) * w + Math.sin((t || 0) * 0.003 + k) * 2, y0 + Math.sin((t || 0) * 0.004 + k * 0.8) * 3 * (k / 6));
      for (k = 6; k >= 0; k--) g.lineTo(x + (k / 6) * w + Math.sin((t || 0) * 0.003 + k) * 2, y1 + Math.sin((t || 0) * 0.004 + k * 0.8 + 0.4) * 3 * (k / 6));
      g.closePath(); g.fill();
    }
  }
  /* Nation colours for flags/banners (kept muted, like old dyed cloth). */
  SETS.FLAGS = {
    de: ["#16130f", "#d8d1bf", "#8f2a22"], at: ["#8f2a22", "#d8d1bf", "#8f2a22"], fr: ["#27345a", "#d8d1bf", "#8f2a22"],
    uk: ["#27345a", "#8f2a22", "#27345a"], ru: ["#d8d1bf", "#27345a", "#8f2a22"], tr: ["#8f2a22"], it: ["#35553a", "#d8d1bf", "#8f2a22"],
    us: ["#8f2a22", "#d8d1bf", "#8f2a22", "#d8d1bf"], rs: ["#8f2a22", "#27345a", "#d8d1bf"], bg: ["#d8d1bf", "#35553a", "#8f2a22"],
    be: ["#16130f", "#c9a23a", "#8f2a22"], red: ["#8f2a22"], arab: ["#16130f", "#35553a", "#d8d1bf"], gr: ["#3a5a8a", "#d8d1bf", "#3a5a8a"]
  };
  function flagCols(k) { return SETS.FLAGS[k] || [k]; }

  /* ================= furniture & props =================
     Local coords: origin on the floor, facing right, ~1 unit = 1 px at scale 1. Drawn twice (rim, body). */
  var PROPS = (SETS.PROPS = {});
  PROPS.table = function (g, p, P, pass) {
    var w = p.w || 320, d = 16;
    A.poly(g, [-w / 2, -72, w / 2, -72, w / 2 - d, -86, -w / 2 + d, -86]);
    A.rect(g, -w / 2, -73, w, 10);
    if (p.cloth) A.poly(g, [-w / 2 - 6, -73, w / 2 + 6, -73, w / 2 + 12, -12, -w / 2 - 12, -12]);
    else { A.rect(g, -w / 2 + 14, -64, 10, 64); A.rect(g, w / 2 - 24, -64, 10, 64); A.rect(g, -w / 2 + 40, -64, 8, 58); A.rect(g, w / 2 - 48, -64, 8, 58); }
    if (pass === "body") {
      var n = p.papers == null ? 3 : p.papers;
      for (var i = 0; i < n; i++) {
        var px = -w / 2 + 40 + (i + 0.5) * (w - 80) / Math.max(1, n);
        g.fillStyle = c("#e6dcc2", 0.85); A.poly(g, [px - 22, -74, px + 22, -74, px + 18, -83, px - 18, -83]);
      }
      if (p.ink !== false) { g.fillStyle = c(P.ink); A.rect(g, w / 2 - 70, -92, 12, 10); g.strokeStyle = c(P.ink); g.lineWidth = 1.5; g.beginPath(); g.moveTo(w / 2 - 64, -92); g.lineTo(w / 2 - 54, -110); g.stroke(); }
      if (p.map) { g.fillStyle = c("#cbbd96", 0.75); A.poly(g, [-w / 2 + 30, -74, w / 2 - 30, -74, w / 2 - 44, -85, -w / 2 + 44, -85]); }
    }
  };
  PROPS.desk = function (g, p, P, pass) {
    var w = p.w || 260;
    A.poly(g, [-w / 2, -76, w / 2, -76, w / 2 - 12, -88, -w / 2 + 12, -88]);
    A.rect(g, -w / 2, -77, 90, 77); A.rect(g, w / 2 - 90, -77, 90, 77); A.rect(g, -w / 2, -77, w, 16);
    if (pass === "body") {
      g.strokeStyle = c(P.rim, 0.14); g.lineWidth = 1.5;
      [-58, -38, -18].forEach(function (yy) { g.strokeRect(-w / 2 + 10, yy, 70, 16); g.strokeRect(w / 2 - 80, yy, 70, 16); });
      g.fillStyle = c("#e6dcc2", 0.8); A.poly(g, [-30, -78, 30, -78, 26, -87, -26, -87]);
    }
    if (p.lamp !== false) {
      var lx = p.lampX != null ? p.lampX : w / 2 - 50;
      A.rect(g, lx - 3, -130, 6, 44); A.rect(g, lx - 14, -92, 28, 6);
      A.poly(g, [lx - 30, -126, lx + 30, -126, lx + 18, -146, lx - 18, -146]);
      if (pass === "body") { g.fillStyle = c("#2f5a3a"); A.poly(g, [lx - 29, -127, lx + 29, -127, lx + 17, -145, lx - 17, -145]); }
    }
    if (p.phone) { A.rect(g, -w / 2 + 30, -104, 8, 18); g.beginPath(); g.ellipse(-w / 2 + 34, -108, 14, 5, 0, 0, TAU); g.fill(); A.rect(g, -w / 2 + 20, -92, 28, 6); }
  };
  PROPS.desk.lit = function (g, p) {
    if (p.lamp === false) return;
    var lx = p.lampX != null ? p.lampX : (p.w || 260) / 2 - 50;
    A.glow(g, lx, -110, 260, "#ffc98a", 0.42); A.glow(g, lx, -118, 34, "#fff1d0", 0.8);
  };
  PROPS.lectern = function (g) { A.poly(g, [-24, 0, 24, 0, 16, -98, 36, -122, -30, -126, -16, -98]); A.rect(g, -32, -6, 64, 6); };
  PROPS.rostrum = function (g, p, P, pass) {
    A.poly(g, [-70, 0, 70, 0, 60, -110, -60, -110]); A.rect(g, -78, -120, 156, 14);
    if (pass === "body" && p.flag) { var fc = flagCols(p.flag); for (var i = 0; i < fc.length; i++) { g.fillStyle = c(mix(fc[i], P.ink, 0.35)); A.rect(g, -56, -100 + i * (80 / fc.length), 112, 80 / fc.length); } }
  };
  PROPS.chair = function (g) {
    A.rect(g, -22, -50, 46, 7); A.rect(g, -22, -46, 6, 46); A.rect(g, 18, -46, 6, 46);
    A.poly(g, [-26, -48, -20, -48, -16, -124, -24, -126]);
  };
  PROPS.armchair = function (g) {
    A.poly(g, [-34, 0, -30, -56, 34, -56, 38, 0]); A.poly(g, [-40, -40, -36, -132, -18, -136, -22, -40]);
    A.rect(g, -36, -74, 12, 30); A.rect(g, 24, -70, 14, 26);
  };
  PROPS.throne = function (g, p, P, pass) {
    A.poly(g, [-44, 0, -40, -60, 40, -60, 44, 0]); A.poly(g, [-46, -50, -42, -190, -8, -206, 20, -190, 16, -50]);
    A.rect(g, -60, 0, 130, 10); A.rect(g, -70, 10, 150, 12);
    if (pass === "body") { g.fillStyle = c(P.rim, 0.2); A.rect(g, -38, -186, 50, 3); }
  };
  PROPS.telegraph = function (g, p, P, pass) {
    A.rect(g, -60, -70, 120, 8); A.rect(g, -54, -62, 8, 62); A.rect(g, 46, -62, 8, 62);
    A.rect(g, -40, -84, 30, 14); A.rect(g, 0, -80, 40, 10); A.rect(g, 16, -96, 6, 16);
    if (pass === "body") { g.fillStyle = c("#e6dcc2", 0.7); A.rect(g, -58, -76, 16, 4); }
  };
  PROPS.typewriter = function (g) { A.rect(g, -26, -84, 52, 12); A.poly(g, [-22, -84, 22, -84, 16, -100, -16, -100]); A.rect(g, -30, -104, 60, 5); };
  PROPS.globe = function (g, p, P, pass) {
    A.rect(g, -4, -70, 8, 70); A.rect(g, -24, -4, 48, 4);
    g.beginPath(); g.arc(0, -104, 34, 0, TAU); g.fill();
    g.lineWidth = 3; g.beginPath(); g.arc(0, -104, 40, -2.2, 1.2); g.stroke();
    if (pass === "body") { g.fillStyle = c(P.rim, 0.1); g.beginPath(); g.arc(-10, -114, 16, 0, TAU); g.fill(); }
  };
  PROPS.flagstand = function (g, p, P, pass) {
    A.rect(g, -3, -300, 6, 300); A.rect(g, -18, -6, 36, 6); g.beginPath(); g.arc(0, -304, 6, 0, TAU); g.fill();
    var fc = flagCols(p.flag || "de"), fw = 120, fh = 150;
    if (pass === "body") {
      for (var i = 0; i < fc.length; i++) {
        g.fillStyle = c(mix(fc[i], P.ink, 0.42));
        g.beginPath(); g.moveTo(3, -296 + i * fh / fc.length);
        g.bezierCurveTo(40, -280 + i * fh / fc.length, 70, -300 + i * fh / fc.length, fw, -286 + i * fh / fc.length);
        g.lineTo(fw - 8, -286 + (i + 1) * fh / fc.length);
        g.bezierCurveTo(70, -300 + (i + 1) * fh / fc.length + 20, 40, -280 + (i + 1) * fh / fc.length, 3, -296 + (i + 1) * fh / fc.length + 40 * (i + 1) / fc.length);
        g.closePath(); g.fill();
      }
    } else A.poly(g, [3, -296, fw, -286, fw - 8, -136, 3, -150]);
  };
  PROPS.easel = function (g, p, P, pass) {
    g.lineWidth = 6; g.beginPath(); g.moveTo(-40, 0); g.lineTo(0, -260); g.lineTo(40, 0); g.moveTo(0, -260); g.lineTo(6, 0); g.stroke();
    A.rect(g, -90, -250, 180, 130);
    if (pass === "body") { g.fillStyle = c("#c9bb93", 0.7); A.rect(g, -84, -244, 168, 118); g.strokeStyle = c("#8f2a22", 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(-70, -150); g.bezierCurveTo(-30, -210, 20, -140, 70, -200); g.stroke(); }
  };
  PROPS.bed = function (g, p, P, pass) {
    A.rect(g, -110, -52, 220, 10); A.rect(g, -110, -96, 8, 96); A.rect(g, 102, -74, 8, 74);
    g.beginPath(); g.moveTo(-100, -52); g.bezierCurveTo(-60, -80, 40, -62, 100, -58); g.lineTo(100, -48); g.lineTo(-100, -48); g.fill();
    g.beginPath(); g.ellipse(-80, -64, 20, 10, 0, 0, TAU); g.fill();
    if (pass === "body" && p.patient !== false) { g.fillStyle = c("#d9d1bd", 0.55); g.beginPath(); g.ellipse(-80, -64, 17, 7, 0, 0, TAU); g.fill(); g.fillStyle = c("#d9d1bd", 0.3); A.poly(g, [-60, -60, 96, -58, 96, -52, -60, -54]); }
  };
  PROPS.bunk = function (g) { A.rect(g, -100, -60, 200, 10); A.rect(g, -100, -150, 200, 10); A.rect(g, -100, -170, 8, 170); A.rect(g, 92, -170, 8, 170); };
  PROPS.crate = function (g, p) { var s = p.w || 70; A.rect(g, -s / 2, -s * 0.7, s, s * 0.7); };
  PROPS.phone = function (g) { A.rect(g, -30, -50, 60, 50); A.rect(g, -22, -86, 44, 34); g.beginPath(); g.ellipse(0, -92, 24, 5, 0, 0, TAU); g.fill(); A.rect(g, 22, -80, 12, 4); };
  PROPS.candle = function (g) { A.poly(g, [-9, 0, 9, 0, 7, -30, 3, -38, 3, -46, -3, -46, -3, -38, -7, -30]); A.rect(g, -2, -60, 4, 14); };
  PROPS.candle.lit = function (g, p, t) { var k = t == null ? 1 : flicker(t, p.x || 0); A.glow(g, 0, -66, 200 * k, "#ffb562", 0.4 * k); A.glow(g, 0, -66, 12, "#fff3d2", 0.95); };
  PROPS.lamp = function (g) { A.rect(g, -4, -160, 8, 160); A.rect(g, -26, -4, 52, 4); A.poly(g, [-36, -150, 36, -150, 22, -190, -22, -190]); };
  PROPS.lamp.lit = function (g, p, t) { var k = t == null ? 1 : 0.95 + 0.05 * Math.sin(t * 0.01); A.glow(g, 0, -160, 300 * k, "#ffc98a", 0.4); A.glow(g, 0, -162, 40, "#fff1d0", 0.7); };
  PROPS.wheel = function (g, p, P, pass) {
    A.rect(g, -14, -110, 28, 110); g.lineWidth = 7; g.beginPath(); g.arc(0, -150, 44, 0, TAU); g.stroke();
    g.lineWidth = 5; for (var i = 0; i < 8; i++) { var a = i * TAU / 8; g.beginPath(); g.moveTo(Math.cos(a) * 10, -150 + Math.sin(a) * 10); g.lineTo(Math.cos(a) * 58, -150 + Math.sin(a) * 58); g.stroke(); }
    g.beginPath(); g.arc(0, -150, 12, 0, TAU); g.fill();
  };
  PROPS.binnacle = function (g) { A.poly(g, [-20, 0, 20, 0, 14, -100, -14, -100]); g.beginPath(); g.arc(0, -112, 24, Math.PI, 0); g.fill(); A.rect(g, -24, -112, 48, 12); };
  PROPS.dock = function (g, p, P, pass) {
    var w = p.w || 300;
    A.rect(g, -w / 2, -96, w, 12); A.rect(g, -w / 2, -40, w, 40);
    for (var x = -w / 2 + 8; x < w / 2; x += 22) A.rect(g, x, -90, 5, 54);
  };
  PROPS.bench = function (g, p) { var w = p.w || 260; A.rect(g, -w / 2, -46, w, 9); A.rect(g, -w / 2 + 10, -40, 8, 40); A.rect(g, w / 2 - 18, -40, 8, 40); A.rect(g, -w / 2, -96, w, 8); A.rect(g, -w / 2 + 10, -96, 6, 56); };
  PROPS.stove = function (g) { A.rect(g, -40, -80, 80, 80); A.rect(g, -12, -300, 24, 220); A.rect(g, -50, -86, 100, 8); };
  PROPS.stove.lit = function (g, p, t) { var k = t == null ? 1 : flicker(t, 7); A.glow(g, 0, -34, 150 * k, "#ff7a2e", 0.4 * k); };
  PROPS.bust = function (g) { A.rect(g, -26, -110, 52, 110); A.rect(g, -34, -118, 68, 10); g.beginPath(); g.arc(0, -150, 18, 0, TAU); g.fill(); A.poly(g, [-30, -118, -24, -140, 24, -140, 30, -118]); };
  PROPS.pillar = function (g, p) { var h = p.h || 700, w = p.w || 60; A.rect(g, -w / 2, -h, w, h); A.rect(g, -w / 2 - 10, -h, w + 20, 24); A.rect(g, -w / 2 - 10, -26, w + 20, 26); };
  PROPS.gramophone = function (g) { A.rect(g, -26, -70, 52, 26); g.beginPath(); g.moveTo(0, -70); g.quadraticCurveTo(10, -110, 50, -140); g.lineTo(70, -110); g.quadraticCurveTo(20, -100, 6, -70); g.fill(); };
  PROPS.mapboard = function (g, p, P, pass) {
    A.rect(g, -120, -330, 240, 170); A.rect(g, -6, -160, 12, 160); A.rect(g, -50, -6, 100, 6);
    if (pass === "body") { g.fillStyle = c("#c9bb93", 0.65); A.rect(g, -112, -322, 224, 154); g.strokeStyle = c("#8f2a22", 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(-90, -200); g.bezierCurveTo(-40, -280, 20, -220, 96, -300); g.stroke(); g.strokeStyle = c("#26324a", 0.8); g.beginPath(); g.moveTo(-90, -180); g.bezierCurveTo(-30, -250, 30, -200, 96, -270); g.stroke(); }
  };

  function drawProp(g, p, S, light) {
    var fn = PROPS[p.k]; if (!fn) return;
    var P = S.P, s = p.s || 1, f = p.face || 1, x = p.x, y = p.y != null ? p.y : S.ground;
    var dx = light[0] - x, dy = light[1] - (y - 60 * s), L = Math.hypot(dx, dy) || 1;
    [[c(P.rim, 0.55), dx / L * 2.6, dy / L * 2.6, "rim"], [c(mix(p.col || "#2c2824", P.ink, S.darken == null ? 0.55 : S.darken)), 0, 0, "body"]].forEach(function (pass) {
      g.save(); g.translate(x + pass[1], y + pass[2]); g.scale(s * f, s);
      g.fillStyle = pass[0]; g.strokeStyle = pass[0]; g.lineCap = "round"; g.lineJoin = "round";
      fn(g, p, P, pass[3]);
      g.restore();
    });
  }
  function propLight(g, p, S, t) {
    var fn = PROPS[p.k]; if (!fn || !fn.lit) return;
    var s = p.s || 1, f = p.face || 1, y = p.y != null ? p.y : S.ground;
    g.save(); g.translate(p.x, y); g.scale(s * f, s); fn.lit(g, p, t); g.restore();
  }
  /* Append prop layers and a flickering light pass to any set. */
  function withProps(set, o, S) {
    var props = (o.props || []).concat(set.props || []);
    if (!props.length) return set;
    var back = props.filter(function (p) { return !p.front; }), front = props.filter(function (p) { return p.front; });
    if (back.length) set.layers.push({ z: 0.97, paint: function (g) { back.forEach(function (p) { drawProp(g, p, S, set.light); }); } });
    if (front.length) set.layers.push({ z: 1.02, paint: function (g) { front.forEach(function (p) { drawProp(g, p, S, set.light); }); } });
    var lit = props.filter(function (p) { return PROPS[p.k] && PROPS[p.k].lit; });
    if (lit.length) set.dyn.push({ z: 0.985, blend: "lighter", draw: function (g, t) { lit.forEach(function (p) { propLight(g, p, S, t); }); } });
    return set;
  }
  SETS._withProps = withProps;

  /* ================= interiors ================= */
  var HALL = {};
  SETS.hall = function (o, S) {
    var set = (HALL[o.kind] || HALL.palace)(o, S);
    set.layers = set.layers || []; set.dyn = set.dyn || [];
    return withProps(set, o, S);
  };

  /* Grand room seen head-on: tall back windows (backlit silhouettes), drapes, chandeliers, parquet. */
  HALL.palace = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), vx = 800, vy = 360, D = o.depth || 2.6, p = persp(vx, vy);
    var xl = -420, xr = W + 420, yc = -760, yf = 1300;
    var bl = p(xl, yc, D)[0], br = p(xr, yc, D)[0], fl = p(xl, yf, D)[1];
    var nwin = o.windows == null ? (o.portrait || o.throne ? 2 : 3) : o.windows, wins = [], ww = o.plain ? 130 : 150;
    for (var i = 0; i < nwin; i++) wins.push(nwin === 2 ? bl + (i ? 0.8 : 0.2) * (br - bl) - ww / 2 : bl + (i + 1) * (br - bl) / (nwin + 1) - ww / 2);
    var wy0 = 180, wy1 = fl - 90;
    var chand = o.chandeliers == null ? [[560, 205, 0.95], [1040, 205, 0.95]] : o.chandeliers;
    var night = !!P.moon;
    return {
      light: o.light || [vx, 420], ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          /* shell */
          g.fillStyle = c(mix(P.ink, P.mid, 0.55)); A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          var wall = mix(P.mid, P.far, o.plain ? 0.35 : 0.5);
          g.fillStyle = vgrad(g, -M, fl, c(mix(wall, P.ink, 0.45)), c(wall)); A.rect(g, bl, -M, br - bl, fl + M);
          A.mottle(g, P.far, 0.25, S.seed + 3, 14, 280);
          /* side walls */
          var Lw = [p(xl, yc, 1), p(xl, yc, D), p(xl, yf, D), p(xl, yf, 1)], Rw = [p(xr, yc, 1), p(xr, yc, D), p(xr, yf, D), p(xr, yf, 1)];
          g.fillStyle = hgrad(g, -M, bl, c(mix(P.mid, P.ink, 0.6)), c(mix(wall, P.ink, 0.3))); quad(g, Lw);
          g.fillStyle = hgrad(g, W + M, br, c(mix(P.mid, P.ink, 0.65)), c(mix(wall, P.ink, 0.35))); quad(g, Rw);
          /* floor */
          var F = [p(xl, yf, D), p(xr, yf, D), p(xr, yf, 1), p(xl, yf, 1)];
          g.fillStyle = vgrad(g, fl, H + M, c(mix(P.mid, P.far, 0.2)), c(mix(P.ink, P.mid, 0.35))); quad(g, F);
          g.strokeStyle = c(P.ink, 0.35); g.lineWidth = 2;
          for (var x = xl; x <= xr; x += 110) { var a = p(x, yf, D), b = p(x, yf, 1); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
          for (var d = D; d > 1.05; d /= 1.16) { var q = p(0, yf, d)[1]; g.beginPath(); g.moveTo(-M, q); g.lineTo(W + M, q); g.stroke(); }
          if (o.carpet !== false) { g.fillStyle = c(mix("#4a1512", P.ink, 0.45), 0.85); quad(g, [p(vx - 300, yf, D), p(vx + 300, yf, D), p(vx + 300, yf, 1), p(vx - 300, yf, 1)]); g.strokeStyle = c(P.rim, 0.12); g.lineWidth = 3; g.beginPath(); var c1 = p(vx - 270, yf, D), c2 = p(vx - 270, yf, 1); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); c1 = p(vx + 270, yf, D); c2 = p(vx + 270, yf, 1); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.stroke(); }
          /* cornice + pilasters on the back wall */
          g.fillStyle = c(mix(wall, P.ink, 0.55)); A.rect(g, bl, 120, br - bl, 26);
          g.fillStyle = c(P.rim, 0.14); A.rect(g, bl, 146, br - bl, 3);
          g.fillStyle = c(mix(wall, P.ink, 0.25));
          for (var k = 0; k <= nwin; k++) {
            var px = k === 0 ? bl + 8 : k === nwin ? br - 48 : (wins[k - 1] + ww + wins[k]) / 2 - 20;
            A.rect(g, px, 150, 40, fl - 150); g.fillStyle = c(P.rim, 0.12); A.rect(g, px + 36, 150, 3, fl - 150); g.fillStyle = c(mix(wall, P.ink, 0.25));
          }
          /* windows with drapes, and what lies outside */
          wins.forEach(function (x, i) {
            windowFlat(g, P, x, wy0, ww, wy1 - wy0, !o.plain, 5, function (h) {
              h.fillStyle = c(mix(P.far, P.sky[2], 0.45));
              if (o.outside === "city") A.city(h, o.city || "default", wy1 - 40, c(mix(P.far, P.sky[2], 0.4)), S.seed + i);
              else { for (var tq = 0; tq < 4; tq++) B.oak(h, x + tq * 50 - 10, wy1 - 30, 80 + (tq * 37) % 50, S.seed + i * 5 + tq); }
            });
            if (!o.plain) {
              drape(g, x - 46, 160, wy1 + 30, 58, c(mix("#6d1f18", P.far, 0.45)), c(mix("#2a0a08", P.ink, 0.5)), -6);
              drape(g, x + ww - 12, 160, wy1 + 30, 58, c(mix("#6d1f18", P.far, 0.45)), c(mix("#2a0a08", P.ink, 0.5)), 6);
              g.fillStyle = c(mix("#3a0e0a", P.ink, 0.45)); g.beginPath(); g.moveTo(x - 50, 156); g.quadraticCurveTo(x + ww / 2, 214, x + ww + 50, 156); g.lineTo(x + ww + 50, 146); g.lineTo(x - 50, 146); g.fill();
            }
          });
          /* side-wall portraits in perspective */
          if (o.portraits !== false) {
            [[xl, 1.35, 1.75], [xr, 1.35, 1.75]].forEach(function (pp, j) {
              var q = [p(pp[0], -150, pp[1]), p(pp[0], -150, pp[2]), p(pp[0], 420, pp[2]), p(pp[0], 420, pp[1])];
              g.fillStyle = c(mix(P.ink, P.mid, 0.2)); quad(g, q);
              g.fillStyle = c(mix(P.mid, P.far, 0.25)); quad(g, [p(pp[0], -110, pp[1] + 0.04), p(pp[0], -110, pp[2] - 0.04), p(pp[0], 380, pp[2] - 0.04), p(pp[0], 380, pp[1] + 0.04)]);
            });
          }
          if (o.portrait) portrait(g, P, vx - 80, 210, 160, 210, o.portrait);
          if (o.throne) { g.fillStyle = c(mix("#3a0e0a", P.ink, 0.4)); A.poly(g, [vx - 120, 150, vx + 120, 150, vx + 150, fl, vx - 150, fl]); g.fillStyle = c(P.rim, 0.15); A.rect(g, vx - 120, 150, 240, 3); }
          /* floor reflections of the windows */
          wins.forEach(function (x) { g.fillStyle = vgrad(g, fl, fl + 230, c(P.light, night ? 0.14 : 0.1), c(P.light, 0)); A.rect(g, x + 8, fl + 2, ww - 16, 230); });
          A.haze(g, fl - 30, 110, P.fog, 0.22);
        } },
        { z: 0.84, blend: "lighter", paint: function (g) {
          wins.forEach(function (x) {
            var a = [x + 10, wy0 + 40, x + ww - 10, wy0 + 40], bx0 = vx + (x - vx) * 2.2, bx1 = vx + (x + ww - vx) * 2.2;
            shaft(g, a, [bx0 - 60, H + 60, bx1 + 60, H + 60], P.light, night ? 0.1 : 0.13);
          });
          chand.forEach(function (ch) { chandelierLight(g, P, ch[0], ch[1], ch[2]); });
        } },
        { z: 0.9, paint: function (g) { chand.forEach(function (ch) { chandelier(g, P, ch[0], ch[1], ch[2]); }); } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) {
          if (o.occ === "none") return;
          drape(g, -M, -M, H + M, 230, c(mix("#3a0e0a", P.ink, 0.55)), c(P.ink), 20);
        } }
      ],
      dyn: [
        { z: 0.86, blend: "lighter", draw: function (g, t) {
          wins.forEach(function (x, i) { FX.motes(g, t + i * 5000, [x - 60, wy1 - 60, ww + 120, 420], P.light); });
          chand.forEach(function (ch, i) { glints(g, t, [[ch[0] - 40 * ch[2], ch[1] + 14], [ch[0] + 20, ch[1] + 22], [ch[0] + 56 * ch[2], ch[1] + 10]], i * 3); });
        } }
      ]
    };
  };
  HALL.club = function (o, S) { o.plain = true; o.carpet = false; o.portraits = false; o.chandeliers = o.chandeliers || [[800, 190, 0.8]]; return HALL.palace(o, S); };

  /* Offices and studies. Styles: ministry (bookcase, wall map), war (map room), salon (fireplace, mirror),
     ottoman (arched lattice window over İstanbul, divan, tile dado, calligraphy panel, hanging lantern).
     Chosen by o.style, else Ottoman when the cast is mostly Ottoman, else varied by the shot's seed. */
  HALL.office = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), fl = 700;
    var style = o.style || (S.ottoman ? "ottoman" : ["ministry", "war", "salon"][S.seed % 3]);
    var winW = 300, winX = o.winX != null ? o.winX : (style === "salon" ? 170 : 1060);
    var lantern = style === "ottoman" ? [560, 250] : null;
    function damask(g, base, a) {
      g.fillStyle = c(base, a);
      for (var y = 120; y < fl - 180; y += 60) for (var x = -M + ((y / 60) % 2) * 30; x < W + M; x += 60) { g.beginPath(); g.ellipse(x, y, 7, 12, 0, 0, TAU); g.fill(); }
    }
    return {
      light: o.light || (lantern || [winX + winW / 2, 330]), ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          var wallCol = { ministry: mix(mix(P.mid, P.far, 0.35), "#3a4a3a", 0.18), war: mix(P.mid, P.far, 0.42), salon: mix(mix(P.mid, P.far, 0.3), "#5a1c18", 0.25), ottoman: mix(mix(P.mid, P.far, 0.45), "#8a6a3a", 0.25) }[style];
          g.fillStyle = vgrad(g, -M, fl, c(mix(wallCol, P.ink, 0.5)), c(wallCol)); A.rect(g, -M, -M, W + 2 * M, fl + M);
          if (style !== "war") damask(g, style === "ottoman" ? "#c9a23a" : P.far, style === "ottoman" ? 0.06 : 0.12);
          A.mottle(g, P.ink, 0.25, S.seed, 16, 300);
          /* dado: wood wainscot, or İznik-style tiles */
          if (style === "ottoman") {
            g.fillStyle = c(mix("#2e4a5e", P.mid, 0.45)); A.rect(g, -M, fl - 200, W + 2 * M, 200);
            for (var ty = fl - 190; ty < fl - 10; ty += 36) for (var tx = -M + ((ty / 36) % 2) * 18; tx < W + M; tx += 36) {
              g.fillStyle = c(mix("#d8cfb8", P.mid, 0.45), 0.55); g.beginPath(); g.arc(tx, ty, 7, 0, TAU); g.fill();
              g.fillStyle = c(mix("#8f2a22", P.mid, 0.4), 0.6); g.beginPath(); g.arc(tx, ty, 3, 0, TAU); g.fill();
            }
            g.fillStyle = c(mix("#c9a23a", P.mid, 0.4), 0.7); A.rect(g, -M, fl - 204, W + 2 * M, 5);
          } else {
            g.fillStyle = c(mix(P.ink, P.mid, 0.4)); A.rect(g, -M, fl - 190, W + 2 * M, 190);
            g.strokeStyle = c(P.rim, 0.1); g.lineWidth = 2; for (var px = -M + 20; px < W + M; px += 170) g.strokeRect(px, fl - 170, 140, 150);
            g.fillStyle = c(P.rim, 0.12); A.rect(g, -M, fl - 192, W + 2 * M, 3);
          }
          /* furniture and wall pieces by style */
          if (style === "ministry") {
            books(g, P, 60, 150, 430, fl - 150, R);
            if (o.map !== false) { g.fillStyle = c(P.ink); A.rect(g, 560, 190, 380, 260); miniMap(g, 572, 202, 356, 236, o.mapView || "europe", P); }
            clock(g, P, o.map === false ? 760 : 1000, 150, 30, o.hour);
          } else if (style === "war") {
            [[70, 170, 460, 300, o.mapView || "west"], [580, 150, 420, 330, o.mapView2 || "east"]].forEach(function (mp) {
              g.fillStyle = c(P.ink); A.rect(g, mp[0] - 10, mp[1] - 10, mp[2] + 20, mp[3] + 20);
              miniMap(g, mp[0], mp[1], mp[2], mp[3], mp[4], P);
              for (var k = 0; k < 9; k++) { g.fillStyle = c(k % 3 ? "#8f2a22" : "#26324a"); g.beginPath(); g.arc(mp[0] + 40 + R() * (mp[2] - 80), mp[1] + 30 + R() * (mp[3] - 60), 4, 0, TAU); g.fill(); }
            });
            g.fillStyle = c(mix(P.ink, P.mid, 0.3)); A.rect(g, 60, 500, 180, 200); for (var d = 0; d < 4; d++) { g.fillStyle = c(P.rim, 0.12); A.rect(g, 70, 512 + d * 48, 160, 2); }
            clock(g, P, 1010, 140, 28, o.hour);
          } else if (style === "salon") {
            portrait(g, P, 560, 200, 150, 200, o.portrait || true);
            /* fireplace with mirror */
            g.fillStyle = c(mix(P.ink, P.mid, 0.25)); A.rect(g, 1000, 470, 380, 230); A.rect(g, 980, 452, 420, 22);
            g.fillStyle = c(P.ink); A.rect(g, 1080, 540, 220, 160);
            g.fillStyle = c(mix(P.light, P.far, 0.5), 0.35); A.rect(g, 1030, 170, 320, 260); g.strokeStyle = c("#c9a23a", 0.5); g.lineWidth = 6; g.strokeRect(1030, 170, 320, 260);
            clock(g, P, 1190, 430, 18, o.hour);
          } else {
            /* ottoman: calligraphy panel, sultan's portrait, divan */
            g.fillStyle = c(mix("#1f3a2c", P.ink, 0.35)); A.rect(g, 120, 190, 300, 150); g.strokeStyle = c("#c9a23a", 0.55); g.lineWidth = 4; g.strokeRect(128, 198, 284, 134);
            g.strokeStyle = c("#c9a23a", 0.6); g.lineWidth = 3;
            for (var cs = 0; cs < 5; cs++) { g.beginPath(); g.moveTo(160 + cs * 50, 300 - (cs % 2) * 30); g.bezierCurveTo(190 + cs * 50, 220, 200 + cs * 44, 320, 230 + cs * 48, 250); g.stroke(); }
            portrait(g, P, 1180 - (winX > 900 ? 700 : 0), 180, 120, 160, "fez");
            g.fillStyle = c(mix("#5a1814", P.ink, 0.4)); A.rect(g, 60, 560, 520, 90); A.rect(g, 60, 520, 520, 44);
            for (var cu = 0; cu < 5; cu++) { g.fillStyle = c(mix(cu % 2 ? "#8a6a2a" : "#6a1f18", P.ink, 0.35)); g.beginPath(); g.ellipse(110 + cu * 104, 520, 44, 30, 0, Math.PI, 0); g.fill(); }
          }
          /* window */
          if (style === "ottoman") {
            var wx = winX, wy = 170, ww = winW, wh = 420;
            g.save(); g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + 110); g.quadraticCurveTo(wx + 10, wy + 20, wx + ww / 2, wy); g.quadraticCurveTo(wx + ww - 10, wy + 20, wx + ww, wy + 110); g.lineTo(wx + ww, wy + wh); g.closePath();
            g.fillStyle = glass(g, P, wx, wy, ww, wh); g.fill(); g.clip();
            A.city(g, "istanbul", wy + wh - 20, c(mix(P.far, P.sky[2], 0.45)), S.seed);
            g.strokeStyle = c(P.ink, 0.75); g.lineWidth = 2.5;
            for (var lt = -wh; lt < ww + wh; lt += 26) { g.beginPath(); g.moveTo(wx + lt, wy + wh * 0.45); g.lineTo(wx + lt + wh, wy + wh * 0.45 + wh); g.moveTo(wx + lt, wy + wh * 0.45); g.lineTo(wx + lt - wh, wy + wh * 0.45 + wh); g.stroke(); }
            g.restore();
            g.strokeStyle = c(P.ink); g.lineWidth = 12; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + 110); g.quadraticCurveTo(wx + 10, wy + 20, wx + ww / 2, wy); g.quadraticCurveTo(wx + ww - 10, wy + 20, wx + ww, wy + 110); g.lineTo(wx + ww, wy + wh); g.stroke();
          } else {
            windowFlat(g, P, winX, 180, winW, 400, false, 4, function (h, x, y, w, hh) {
              if (o.outside === "trees") { h.fillStyle = c(mix(P.far, P.sky[2], 0.4)); for (var tq = 0; tq < 5; tq++) B.oak(h, x + tq * 70, y + hh, 120 + tq * 13, S.seed + tq); }
              else {
                A.city(h, o.city || "london", y + hh + 10, c(mix(P.far, P.sky[2], 0.45)), S.seed);
                h.fillStyle = c(P.light, 0.7); for (var k2 = 0; k2 < 14; k2++) h.fillRect(x + R() * w, y + hh - 20 - R() * 90, 3, 4);
              }
            });
            var dc = style === "salon" ? "#5a1814" : style === "war" ? "#3a3a2a" : "#23303b";
            drape(g, winX - 60, 150, fl, 70, c(mix(dc, P.far, 0.35)), c(P.ink), -4);
            drape(g, winX + winW - 10, 150, fl, 70, c(mix(dc, P.far, 0.35)), c(P.ink), 4);
          }
          /* floor, rug */
          g.fillStyle = vgrad(g, fl, H + M, c(mix(P.mid, P.ink, 0.2)), c(P.ink)); A.rect(g, -M, fl, W + 2 * M, H + M - fl);
          if (style === "ottoman") {
            g.fillStyle = c(mix("#6a1f18", P.ink, 0.45), 0.9); A.poly(g, [160, 760, 1440, 760, 1580, H + M, 20, H + M]);
            g.strokeStyle = c(mix("#c9a23a", P.ink, 0.4), 0.7); g.lineWidth = 3;
            for (var zz = 0; zz < 22; zz++) { g.beginPath(); g.moveTo(190 + zz * 58, 780); g.lineTo(219 + zz * 58, 800); g.lineTo(248 + zz * 58, 780); g.stroke(); }
          } else { g.fillStyle = c(mix("#3b1510", P.ink, 0.5), 0.8); A.poly(g, [180, 760, 1420, 760, 1560, H + M, 40, H + M]); }
          g.fillStyle = vgrad(g, fl, fl + 200, c(P.light, 0.1), c(P.light, 0)); A.rect(g, winX + 10, fl, winW - 20, 200);
        } },
        { z: 0.84, blend: "lighter", paint: function (g) {
          var dir = winX < 800 ? 1 : -1;
          shaft(g, [winX + 20, 200, winX + winW - 20, 200], dir > 0 ? [winX + 200, H + 80, winX + 620, H + 80] : [winX - 360, H + 80, winX + 60, H + 80], P.light, 0.12);
          A.glow(g, winX + winW / 2, 380, 380, P.glow, 0.12);
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") occluder(g, P, o.occ || (winX < 800 ? "br" : "bl"), S.seed); } }
      ],
      dyn: [{ z: 0.86, blend: "lighter", draw: function (g, t) {
        FX.motes(g, t, winX < 800 ? [winX, 300, 600, 460] : [winX - 300, 300, 500, 460], P.light);
        if (lantern) { var k = flicker(t, 3); A.glow(g, lantern[0], lantern[1] + 20, 520 * k, "#ffb562", 0.3 * k); A.glow(g, lantern[0], lantern[1] + 20, 16, "#fff3d2", 0.95); }
      } }, { z: 0.9, draw: function (g) {
        if (!lantern) return;
        g.strokeStyle = c(P.ink); g.lineWidth = 2; g.beginPath(); g.moveTo(lantern[0], -M); g.lineTo(lantern[0], lantern[1]); g.stroke();
        g.fillStyle = c(P.ink); g.beginPath(); g.moveTo(lantern[0] - 16, lantern[1]); g.lineTo(lantern[0] + 16, lantern[1]); g.lineTo(lantern[0] + 10, lantern[1] + 40); g.lineTo(lantern[0], lantern[1] + 50); g.lineTo(lantern[0] - 10, lantern[1] + 40); g.closePath(); g.fill();
      } }],
      props: o.desk === false ? [] : [{ k: "desk", x: o.deskX || (winX < 800 ? 900 : 820), w: 300, phone: o.phone, lamp: style !== "ottoman", front: true }]
    };
  };

  /* Chamber: tiers of members behind bench fronts, a public gallery, high windows, a rostrum. */
  HALL.parliament = function (o, S) {
    var P = S.P, tiers = o.tiers || 3, cheer = o.cheer != null ? o.cheer * S.dur : null;
    var tierY = [], tierS = [];
    for (var i = 0; i < tiers; i++) { tierY.push(470 + i * 95); tierS.push(0.72 + i * 0.17); }
    return {
      light: o.light || [320, 140], ground: 842,
      layers: [
        { z: 0.55, paint: function (g) {
          var wall = mix(P.mid, P.far, 0.42), wood = mix("#4a2c1a", P.mid, 0.4);
          g.fillStyle = vgrad(g, -M, 700, c(mix(wall, P.ink, 0.5)), c(wall)); A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          A.mottle(g, P.far, 0.2, S.seed, 14, 280);
          for (var k = 0; k < 6; k++) windowFlat(g, P, 70 + k * 260, 96, 130, 170, true, 3);
          g.fillStyle = c(mix(wall, P.ink, 0.55)); A.rect(g, -M, 272, W + 2 * M, 26);
          g.fillStyle = c(P.rim, 0.16); A.rect(g, -M, 298, W + 2 * M, 2);
          /* presiding dais and canopy */
          g.fillStyle = c(mix("#3a0e0a", P.ink, 0.45)); A.poly(g, [690, 300, 910, 300, 930, 520, 670, 520]);
          g.fillStyle = c(mix(wood, P.ink, 0.35)); A.poly(g, [660, 300, 940, 300, 800, 238]); A.rect(g, 650, 300, 300, 14);
          if (o.flag) banner(g, 745, 330, 110, 100, flagCols(o.flag).map(function (q) { return c(mix(q, P.ink, 0.4)); }), 0);
          g.fillStyle = c(mix(wood, P.ink, 0.2)); A.rect(g, 630, 520, 340, 60);
          g.fillStyle = c(P.rim, 0.14); A.rect(g, 630, 520, 340, 2);
        } },
        { z: 0.6, blend: "lighter", paint: function (g) {
          for (var k = 0; k < 6; k++) shaft(g, [80 + k * 260, 200, 190 + k * 260, 200], [300 + k * 260, 820, 520 + k * 260, 820], P.light, 0.075);
        } },
        { z: 1.34, res: 0.5, blur: 6, paint: function (g) { occluder(g, P, o.occ || "bl", S.seed); } }
      ],
      dyn: [
        { z: 0.56, draw: function (g, t) {
          var ch = S.cheerT != null ? S.cheerT : cheer, wood = mix("#4a2c1a", P.mid, 0.4);
          /* public gallery */
          ACT.drawCrowd(g, { x0: -M, x1: 560, y: 262, rows: 1, s: 0.5, gap: 30, seed: S.seed + 9, hats: o.galleryHats || ["womanhat", "bowler", "bare"], cheerT: ch }, t, S);
          ACT.drawCrowd(g, { x0: 1040, x1: W + M, y: 262, rows: 1, s: 0.5, gap: 30, seed: S.seed + 19, hats: o.galleryHats || ["womanhat", "bowler", "bare"], cheerT: ch }, t, S);
          g.fillStyle = c(mix(wood, P.ink, 0.45)); A.rect(g, -M, 262, 700 + M, 16); A.rect(g, 1040, 262, W + M - 1040, 16);
          for (var k = 0; k < tiers; k++) {
            var y = tierY[k], sc = tierS[k];
            [[-M, 600], [1000, W + M]].forEach(function (span, j) {
              ACT.drawCrowd(g, { x0: span[0], x1: span[1], y: y - 18 * sc, rows: 1, s: sc, gap: 46, seed: S.seed + k * 7 + j * 31, hats: o.hats || ["bare", "bare", "bare"], cheerT: ch, raised: o.raised }, t, S);
            });
            g.fillStyle = c(mix(wood, P.ink, 0.35 - k * 0.06)); A.rect(g, -M, y + 8 * sc, 740 + M, 70); A.rect(g, 960, y + 8 * sc, W + M - 960, 70);
            g.fillStyle = c(P.rim, 0.16); A.rect(g, -M, y + 8 * sc, 740 + M, 3); A.rect(g, 960, y + 8 * sc, W + M - 960, 3);
            g.fillStyle = c(P.ink, 0.35); for (var x = -M + 60; x < W + M; x += 230) if (x < 740 || x > 960) A.rect(g, x, y + 20 * sc, 4, 50);
          }
        } },
        { z: 0.62, blend: "lighter", draw: function (g, t) { FX.motes(g, t, [100, 200, 1400, 500], P.light); } }
      ],
      props: o.rostrum === false ? [] : [{ k: o.lectern ? "lectern" : "rostrum", x: o.rostrumX || 800, flag: o.flag, front: true }]
    };
  };

  /* Railway carriage (Compiègne, Wagon 2419D): panelled wall, row of windows onto the forest. */
  HALL.carriage = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), wy0 = 270, wy1 = 530, fl = 720, lamps = [400, 800, 1200];
    return {
      light: o.light || [800, 380], ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          var wood = mix("#4a2c1a", P.mid, 0.45);
          g.fillStyle = vgrad(g, 150, fl, c(mix(wood, P.ink, 0.35)), c(mix(wood, P.ink, 0.1))); A.rect(g, -M, -M, W + 2 * M, fl + M);
          for (var x = -M + 30; x < W + M; x += 280) {
            windowFlat(g, P, x + 50, wy0, 190, wy1 - wy0, false, 1, function (h, wx, wy, ww, wh) {
              h.fillStyle = c(mix(P.far, P.ink, 0.2));
              for (var k = 0; k < 7; k++) { var tx = wx + k * 30 + R() * 12; h.fillStyle = c(mix(P.far, P.ink, 0.1 + (k % 3) * 0.2)); A.rect(h, tx, wy, 4 + R() * 6, wh); }
              h.fillStyle = c(mix(P.far, P.ink, 0.45)); A.ridge(h, { y: wy + wh - 20, amp: 30, freq: 0.03, seed: S.seed + 3, col: c(mix(P.far, P.ink, 0.45)) });
              A.haze(h, wy + wh - 40, 60, P.fog, 0.5);
            });
            g.strokeStyle = c(mix(wood, P.ink, 0.6)); g.lineWidth = 3; g.strokeRect(x + 20, wy1 + 40, 250, fl - wy1 - 70);
            g.fillStyle = c(P.rim, 0.12); A.rect(g, x + 20, wy1 + 38, 250, 2);
          }
          /* clerestory ceiling */
          g.fillStyle = c(mix(P.ink, wood, 0.25)); A.rect(g, -M, -M, W + 2 * M, 200 + M);
          g.fillStyle = c(mix(P.ink, wood, 0.45)); A.poly(g, [-M, 200, W + M, 200, W + M, 150, -M, 150]);
          for (var cx = -M + 60; cx < W + M; cx += 180) { g.fillStyle = c(P.light, 0.12); A.rect(g, cx, 110, 90, 26); }
          g.fillStyle = c(P.ink); A.rect(g, -M, 196, W + 2 * M, 8);
          lamps.forEach(function (lx) { g.fillStyle = c(P.ink); A.rect(g, lx - 2, 200, 4, 30); g.beginPath(); g.ellipse(lx, 238, 30, 12, 0, 0, TAU); g.fill(); });
          g.fillStyle = vgrad(g, fl, H + M, c(mix("#2b1812", P.ink, 0.3)), c(P.ink)); A.rect(g, -M, fl, W + 2 * M, H + M - fl);
        } },
        { z: 0.84, blend: "lighter", paint: function (g) {
          for (var x = -M + 30; x < W + M; x += 280) shaft(g, [x + 60, wy1, x + 230, wy1], [x - 40, H + 40, x + 300, H + 40], P.light, 0.08);
          lamps.forEach(function (lx) { A.glow(g, lx, 244, 280, "#ffc98a", 0.3); A.glow(g, lx, 246, 22, "#fff0cc", 0.9); });
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") { g.fillStyle = c(P.ink); A.rect(g, -M, -M, 150 + M, H + 2 * M); A.rect(g, W - 110, -M, 110 + M, H + 2 * M); } } }
      ],
      dyn: [{ z: 0.86, blend: "lighter", draw: function (g, t) { FX.motes(g, t, [200, 300, 1200, 420], P.light); } }],
      props: o.table === false ? [] : [{ k: "table", x: o.tableX || 800, w: o.tableW || 640, cloth: true, papers: 4, map: o.map, front: true }]
    };
  };

  /* Wardroom of a warship: steel deckhead and beams, wood panelling, portholes, a swinging lamp. */
  HALL.wardroom = function (o, S) {
    var P = S.P, fl = 720, holes = [250, 560, 1040, 1350];
    return {
      light: o.light || [800, 250], ground: 842, sway: 0.006,
      layers: [
        { z: 0.8, paint: function (g) {
          var steel = mix("#8a8674", P.mid, 0.55), wood = mix("#5a3420", P.mid, 0.45);
          g.fillStyle = vgrad(g, 150, 470, c(mix(steel, P.ink, 0.35)), c(steel)); A.rect(g, -M, -M, W + 2 * M, 480 + M);
          /* deckhead beams and pipes */
          g.fillStyle = c(mix(P.ink, steel, 0.25)); A.rect(g, -M, -M, W + 2 * M, 150 + M);
          for (var bx = -M; bx < W + M; bx += 320) { g.fillStyle = c(mix(P.ink, steel, 0.4)); A.poly(g, [bx, 150, bx + 60, 150, bx + 40, 190, bx + 20, 190]); }
          g.fillStyle = c(mix(steel, P.light, 0.12)); A.rect(g, -M, 128, W + 2 * M, 14); A.rect(g, -M, 160, W + 2 * M, 8);
          g.fillStyle = c(P.rim, 0.2); A.rect(g, -M, 128, W + 2 * M, 2);
          for (var x = -M; x < W + M; x += 44) { g.fillStyle = c(P.ink, 0.45); g.beginPath(); g.arc(x, 200, 2.2, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 22, 460, 2.2, 0, TAU); g.fill(); }
          /* wood panelling */
          g.fillStyle = vgrad(g, 470, fl, c(mix(wood, P.light, 0.06)), c(mix(wood, P.ink, 0.35))); A.rect(g, -M, 470, W + 2 * M, fl - 470);
          g.fillStyle = c(mix(wood, P.ink, 0.5)); A.rect(g, -M, 466, W + 2 * M, 10);
          g.strokeStyle = c(P.rim, 0.14); g.lineWidth = 2; for (var px = -M + 30; px < W + M; px += 180) g.strokeRect(px, 500, 150, 190);
          g.strokeStyle = c(P.ink, 0.4); g.lineWidth = 2; for (px = -M + 34; px < W + M; px += 180) g.strokeRect(px + 4, 504, 142, 182);
          /* portholes onto the sea */
          holes.forEach(function (hx) {
            g.fillStyle = c(mix(steel, P.ink, 0.6)); g.beginPath(); g.arc(hx, 320, 60, 0, TAU); g.fill();
            g.fillStyle = c(mix(steel, P.light, 0.3)); g.beginPath(); g.arc(hx, 320, 52, 0, TAU); g.fill();
            g.save(); g.beginPath(); g.arc(hx, 320, 44, 0, TAU); g.clip();
            g.fillStyle = vgrad(g, 276, 364, c(mix(P.sky[2], P.light, 0.3)), c(P.sky[1])); A.rect(g, hx - 50, 270, 100, 100);
            g.restore();
            for (var r = 0; r < 8; r++) { var an = r * TAU / 8; g.fillStyle = c(P.ink, 0.6); g.beginPath(); g.arc(hx + Math.cos(an) * 56, 320 + Math.sin(an) * 56, 2.6, 0, TAU); g.fill(); }
          });
          /* the King's portrait and a clock */
          portrait(g, P, 740, 230, 120, 150, true);
          clock(g, P, 1200, 262, 26, o.hour);
          /* sideboard with decanters */
          g.fillStyle = c(mix(wood, P.ink, 0.55)); A.rect(g, 1180, 560, 300, 160); A.rect(g, 1170, 548, 320, 14);
          g.fillStyle = c(mix(P.ink, wood, 0.2)); [1210, 1250, 1300, 1420].forEach(function (dx, i) { A.poly(g, [dx - 10, 548, dx + 10, 548, dx + 6, 516 - (i % 2) * 8, dx + 3, 500 - (i % 2) * 8, dx - 3, 500 - (i % 2) * 8, dx - 6, 516 - (i % 2) * 8]); });
          g.fillStyle = vgrad(g, fl, H + M, c(mix("#3a2418", P.ink, 0.35)), c(P.ink)); A.rect(g, -M, fl, W + 2 * M, H + M - fl);
          g.fillStyle = c(mix("#5a1814", P.ink, 0.5), 0.8); A.poly(g, [220, 760, 1380, 760, 1520, H + M, 80, H + M]);
          A.mottle(g, P.ink, 0.2, S.seed, 14, 260);
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) {
          if (o.occ === "none") return;
          g.fillStyle = c(P.ink); A.rect(g, -M, -M, 110 + M, H + 2 * M); A.rect(g, W - 90, -M, 90 + M, H + 2 * M);
          g.fillStyle = c(mix(P.ink, "#8a8674", 0.25)); A.rect(g, 110, -M, 18, H + 2 * M); A.rect(g, W - 108, -M, 18, H + 2 * M);
        } }
      ],
      dyn: [
        { z: 0.81, draw: function (g, t) {
          holes.forEach(function (hx, i) {
            g.save(); g.beginPath(); g.arc(hx, 320, 44, 0, TAU); g.clip();
            var hz = 328 + Math.sin(t * 0.0009 + i * 0.3) * 12;
            g.fillStyle = c(P.sea[0]); A.rect(g, hx - 50, hz, 100, 70);
            g.fillStyle = c(P.light, 0.35); A.rect(g, hx - 50, hz, 100, 2);
            g.restore();
          });
        } },
        { z: 0.9, draw: function (g, t) {
          var sw = Math.sin(t * 0.0011) * 0.12, lx = 800 + Math.sin(sw) * 130, ly = 190 + Math.cos(sw) * 130;
          g.strokeStyle = c(P.ink); g.lineWidth = 3; g.beginPath(); g.moveTo(800, 190); g.lineTo(lx, ly); g.stroke();
          g.fillStyle = c(P.ink); g.beginPath(); g.moveTo(lx - 34, ly + 20); g.quadraticCurveTo(lx, ly - 14, lx + 34, ly + 20); g.closePath(); g.fill();
          A.glow(g, lx, ly + 26, 520, "#ffc98a", 0.3, "lighter"); A.glow(g, lx, ly + 24, 90, "#ffe2b0", 0.35, "lighter"); A.glow(g, lx, ly + 22, 16, "#fff0cc", 0.95, "lighter");
          S.lightAt = [lx, ly + 24];
        } }
      ],
      props: o.table === false ? [] : [{ k: "table", x: o.tableX || 780, w: 560, cloth: true, papers: 3, front: true }]
    };
  };

  /* U-boat control room: curved pressure hull, pipes and valves, gauges, periscope, red battle lamps. */
  HALL.sub = function (o, S) {
    var P = S.P, gauges = [[250, 300, 34], [340, 250, 24], [330, 350, 20], [1180, 270, 36], [1290, 330, 26], [1230, 420, 20], [1120, 360, 18]];
    return {
      light: o.light || [800, 180], ground: 842, sway: 0.004,
      layers: [
        { z: 0.8, paint: function (g) {
          var hull = mix("#4a4c42", P.mid, 0.35);
          var gr = g.createRadialGradient(800, 300, 80, 800, 360, 1000);
          gr.addColorStop(0, c(mix(hull, P.light, 0.12))); gr.addColorStop(0.6, c(hull)); gr.addColorStop(1, c(mix(hull, P.ink, 0.7)));
          g.fillStyle = gr; A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          /* pressure-hull frames: curved ribs converging overhead */
          for (var k = -1; k < 10; k++) {
            var x = 40 + k * 180, bend = (x - 800) * 0.18;
            g.strokeStyle = c(mix(P.ink, hull, 0.25)); g.lineWidth = 22;
            g.beginPath(); g.moveTo(x - bend * 0.4, H + M); g.quadraticCurveTo(x + bend * 0.2, 360, x + bend, -M); g.stroke();
            g.strokeStyle = c(P.rim, 0.12); g.lineWidth = 3;
            g.beginPath(); g.moveTo(x - bend * 0.4 + 10, H + M); g.quadraticCurveTo(x + bend * 0.2 + 10, 360, x + bend + 10, -M); g.stroke();
          }
          /* pipe runs */
          [[108, 16], [140, 10], [168, 7], [640, 12]].forEach(function (pp) { g.fillStyle = c(mix(P.ink, hull, 0.35)); A.rect(g, -M, pp[0], W + 2 * M, pp[1]); g.fillStyle = c(P.rim, 0.16); A.rect(g, -M, pp[0], W + 2 * M, 2); });
          [[520, 12], [1060, 10], [140, 9], [1480, 12]].forEach(function (pp) { g.fillStyle = c(mix(P.ink, hull, 0.35)); A.rect(g, pp[0], 100, pp[1], 560); g.fillStyle = c(P.rim, 0.14); A.rect(g, pp[0], 100, 2, 560); });
          /* valve wheels */
          [[520, 470], [1066, 240], [146, 520], [1486, 470]].forEach(function (v) {
            g.strokeStyle = c(P.ink); g.lineWidth = 6; g.beginPath(); g.arc(v[0] + 6, v[1], 26, 0, TAU); g.stroke();
            g.lineWidth = 4; for (var s = 0; s < 4; s++) { var an = s * Math.PI / 4; g.beginPath(); g.moveTo(v[0] + 6 + Math.cos(an) * 26, v[1] + Math.sin(an) * 26); g.lineTo(v[0] + 6 - Math.cos(an) * 26, v[1] - Math.sin(an) * 26); g.stroke(); }
          });
          /* gauges */
          gauges.forEach(function (q) {
            g.fillStyle = c(P.ink); g.beginPath(); g.arc(q[0], q[1], q[2] + 7, 0, TAU); g.fill();
            g.fillStyle = c(mix(P.light, P.far, 0.4)); g.beginPath(); g.arc(q[0], q[1], q[2], 0, TAU); g.fill();
            g.strokeStyle = c(P.ink, 0.6); g.lineWidth = 1.5; for (var tk = 0; tk < 9; tk++) { var ta = Math.PI * 0.75 + tk * Math.PI * 1.5 / 8; g.beginPath(); g.moveTo(q[0] + Math.cos(ta) * q[2] * 0.72, q[1] + Math.sin(ta) * q[2] * 0.72); g.lineTo(q[0] + Math.cos(ta) * q[2] * 0.9, q[1] + Math.sin(ta) * q[2] * 0.9); g.stroke(); }
          });
          /* periscope well and chart table */
          g.fillStyle = c(P.ink); A.rect(g, 772, -M, 56, 690 + M); A.rect(g, 744, 560, 112, 64); A.rect(g, 700, 586, 44, 16); A.rect(g, 856, 586, 44, 16);
          g.fillStyle = c(P.rim, 0.2); A.rect(g, 774, -M, 3, 690 + M);
          g.fillStyle = c(mix(P.ink, hull, 0.2)); A.rect(g, 1180, 600, 280, 16); A.rect(g, 1190, 616, 12, 110); A.rect(g, 1436, 616, 12, 110);
          g.fillStyle = c("#c9bb93", 0.35); A.rect(g, 1200, 590, 240, 10);
          /* hatch */
          g.strokeStyle = c(P.ink); g.lineWidth = 16; g.beginPath(); g.ellipse(1480, 520, 72, 112, 0, 0, TAU); g.stroke();
          g.fillStyle = c(mix(P.ink, hull, 0.15)); g.beginPath(); g.ellipse(1480, 520, 60, 100, 0, 0, TAU); g.fill();
          g.fillStyle = vgrad(g, 700, H + M, c(mix(hull, P.ink, 0.55)), c(P.ink)); A.rect(g, -M, 700, W + 2 * M, H + M - 700);
          g.strokeStyle = c(P.ink, 0.6); g.lineWidth = 2; for (var gx = -M; gx < W + M; gx += 26) { g.beginPath(); g.moveTo(gx, 712); g.lineTo(gx + 10, H + M); g.stroke(); }
          A.mottle(g, P.ink, 0.3, S.seed, 16, 260);
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { g.fillStyle = c(P.ink); A.poly(g, [-M, -M, 280, -M, 130, 300, 70, H + M, -M, H + M]); A.poly(g, [W + M, -M, W - 220, -M, W - 100, 400, W - 40, H + M, W + M, H + M]); } }
      ],
      dyn: [
        { z: 0.81, draw: function (g, t) {
          g.strokeStyle = c(P.ink); g.lineWidth = 3;
          gauges.forEach(function (q, i) { var a = -0.8 + Math.sin(t * 0.0006 + i * 2) * 0.35 + (i % 2 ? 0.03 * Math.sin(t * 0.03) : 0); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + Math.cos(a) * q[2] * 0.8, q[1] + Math.sin(a) * q[2] * 0.8); g.stroke(); });
        } },
        { z: 0.83, blend: "lighter", draw: function (g, t) {
          var k = 0.9 + 0.1 * Math.sin(t * 0.004);
          [[420, 150], [1160, 150], [800, 110]].forEach(function (l, i) { A.glow(g, l[0], l[1], i === 2 ? 300 : 520, o.red === false ? "#ffc98a" : "#e0442a", (i === 2 ? 0.18 : 0.3) * k); A.glow(g, l[0], l[1], 14, "#fff0dc", 0.95); });
          A.glow(g, 1320, 590, 200, "#ffd9a0", 0.12);
        } }
      ]
    };
  };

  /* Galerie des Glaces: arcaded windows on the left, mirrors on the right, chandeliers receding. */
  HALL.versailles = function (o, S) {
    var P = S.P, vx = 820, vy = 400, p = persp(vx, vy), xl = -300, xr = W + 300, yc = -700, yf = 1250, D = 7;
    var bays = [];
    for (var d = 1.25; d < D; d *= 1.28) bays.push(d);
    return {
      light: o.light || [200, 350], ground: 842,
      layers: [
        { z: 0.7, paint: function (g) {
          var wall = mix(P.mid, P.far, 0.5), gilt = mix("#8a6a2a", P.far, 0.4);
          g.fillStyle = c(mix(P.ink, P.mid, 0.4)); A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          /* vault */
          var V = [p(xl, yc, 1), p(xr, yc, 1), p(xr, yc, D), p(xl, yc, D)];
          g.fillStyle = vgrad(g, -M, vy - 100, c(mix(gilt, P.ink, 0.45)), c(mix(gilt, P.mid, 0.3))); quad(g, V);
          for (var i = 0; i < bays.length; i++) { var a = p(xl, yc, bays[i]), b = p(xr, yc, bays[i]); g.strokeStyle = c(P.rim, 0.2); g.lineWidth = 6 / bays[i]; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(vx, a[1] - 160 / bays[i], b[0], b[1]); g.stroke(); }
          A.mottle(g, gilt, 0.35, S.seed + 2, 18, 220);
          /* walls */
          g.fillStyle = hgrad(g, -M, p(xl, 0, D)[0], c(mix(wall, P.ink, 0.35)), c(wall)); quad(g, [p(xl, yc, 1), p(xl, yc, D), p(xl, yf, D), p(xl, yf, 1)]);
          g.fillStyle = hgrad(g, W + M, p(xr, 0, D)[0], c(mix(wall, P.ink, 0.4)), c(wall)); quad(g, [p(xr, yc, 1), p(xr, yc, D), p(xr, yf, D), p(xr, yf, 1)]);
          /* far end: bright doorway */
          var e0 = p(xl, yc, D), e1 = p(xr, yf, D);
          g.fillStyle = c(mix(wall, P.ink, 0.2)); A.rect(g, e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1]);
          var dw2 = (e1[0] - e0[0]) * 0.16, dh2 = (e1[1] - e0[1]) * 0.55;
          g.fillStyle = vgrad(g, e1[1] - dh2, e1[1], c(P.light, 0.9), c(mix(P.light, wall, 0.5)));
          g.beginPath(); g.moveTo(vx - dw2, e1[1]); g.lineTo(vx - dw2, e1[1] - dh2 + dw2); g.arc(vx, e1[1] - dh2 + dw2, dw2, Math.PI, 0); g.lineTo(vx + dw2, e1[1]); g.fill();
          /* bays: windows left, mirrors right */
          for (i = 0; i < bays.length - 1; i++) {
            var d0 = bays[i] * 1.05, d1 = bays[i + 1] * 0.97;
            var wl = [p(xl, -250, d0), p(xl, -250, d1), p(xl, 800, d1), p(xl, 800, d0)], ah = (wl[3][1] - wl[0][1]) * 0.16;
            g.fillStyle = glass(g, P, 0, wl[0][1], 0, 400);
            g.beginPath(); g.moveTo(wl[3][0], wl[3][1]); g.lineTo(wl[0][0], wl[0][1]); g.quadraticCurveTo((wl[0][0] + wl[1][0]) / 2, (wl[0][1] + wl[1][1]) / 2 - ah, wl[1][0], wl[1][1]); g.lineTo(wl[2][0], wl[2][1]); g.closePath(); g.fill();
            g.strokeStyle = c(P.ink, 0.8); g.lineWidth = 5 / bays[i];
            var mid0 = p(xl, 275, d0), mid1 = p(xl, 275, d1); g.beginPath(); g.moveTo(mid0[0], mid0[1]); g.lineTo(mid1[0], mid1[1]); g.stroke();
            var mr = [p(xr, -250, d0), p(xr, -250, d1), p(xr, 800, d1), p(xr, 800, d0)], mh = (mr[3][1] - mr[0][1]) * 0.16;
            g.fillStyle = hgrad(g, mr[0][0], mr[1][0], c(mix(P.light, wall, 0.5), 0.85), c(mix(P.light, wall, 0.25), 0.7));
            g.beginPath(); g.moveTo(mr[3][0], mr[3][1]); g.lineTo(mr[0][0], mr[0][1]); g.quadraticCurveTo((mr[0][0] + mr[1][0]) / 2, (mr[0][1] + mr[1][1]) / 2 - mh, mr[1][0], mr[1][1]); g.lineTo(mr[2][0], mr[2][1]); g.closePath(); g.fill();
            g.fillStyle = c(P.light, 0.12); g.fill();
            g.strokeStyle = c(gilt, 0.8); g.lineWidth = 7 / bays[i];
            g.beginPath(); for (var k = 1; k < 4; k++) { var m0 = p(xr, -250 + k * 262, d0), m1 = p(xr, -250 + k * 262, d1); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); } g.stroke();
            [xl, xr].forEach(function (xx) { var pa = p(xx, yc, bays[i + 1] * 0.97), pb = p(xx, yf, bays[i + 1] * 1.03); g.fillStyle = c(mix(wall, P.ink, 0.2)); A.rect(g, Math.min(pa[0], pb[0]) - 2, pa[1], Math.abs(pb[0] - pa[0]) + 14 / bays[i], pb[1] - pa[1]); });
          }
          /* parquet */
          var F = [p(xl, yf, D), p(xr, yf, D), p(xr, yf, 1), p(xl, yf, 1)];
          g.fillStyle = vgrad(g, vy, H + M, c(mix(P.mid, P.far, 0.35)), c(mix(P.ink, P.mid, 0.4))); quad(g, F);
          g.strokeStyle = c(P.ink, 0.3); g.lineWidth = 1.5;
          for (var x = xl; x <= xr; x += 90) { var a1 = p(x, yf, D), b1 = p(x, yf, 1); g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(b1[0], b1[1]); g.stroke(); }
          for (i = 0; i < bays.length; i++) { var q = p(0, yf, bays[i]); g.beginPath(); g.moveTo(-M, q[1]); g.lineTo(W + M, q[1]); g.stroke(); }
        } },
        { z: 0.74, blend: "lighter", paint: function (g) {
          for (var i = 0; i < bays.length - 1; i++) {
            var d0 = bays[i] * 1.05, d1 = bays[i + 1] * 0.97, a = p(xl, -100, d0), b = p(xl, -100, d1);
            var f0 = p(xl + 1300, yf, d0 * 1.02), f1 = p(xl + 1300, yf, d1);
            shaft(g, [a[0], a[1], b[0], b[1]], [f0[0], f0[1], f1[0], f1[1]], P.light, 0.1 / Math.sqrt(bays[i]));
          }
          bays.forEach(function (d) { var q = p(vx, -60, d); chandelierLight(g, P, q[0], q[1], 1.2 / d); });
        } },
        { z: 0.76, paint: function (g) { bays.slice().reverse().forEach(function (d) { var q = p(vx, -60, d); chandelier(g, P, q[0], q[1], 1.2 / d); }); } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") { g.fillStyle = c(P.ink); A.rect(g, -M, -M, 120 + M, H + 2 * M); g.fillStyle = c(mix("#8a6a2a", P.ink, 0.6)); A.rect(g, 100, -M, 24, H + 2 * M); } } }
      ],
      dyn: [{ z: 0.78, blend: "lighter", draw: function (g, t) { FX.motes(g, t, [100, 200, 900, 560], P.light); glints(g, t, bays.map(function (d) { return p(vx + 30, -40, d); }), 2); } }],
      props: o.table === false ? [] : [{ k: "table", x: o.tableX || 820, w: o.tableW || 560, cloth: true, papers: 3, front: true }]
    };
  };

  /* Courtroom / court-martial. */
  HALL.court = function (o, S) {
    var P = S.P, fl = 700;
    /* a row of judges on the bench, unless the screenplay seats its own people up there */
    var judges = o.judges != null ? o.judges : !(S.castDefs || []).some(function (d) { return d.y != null && d.y < 520; });
    return {
      light: o.light || [1300, 160], ground: 842,
      layers: [
        { z: 0.78, paint: function (g) {
          var wall = mix(P.mid, P.far, 0.35);
          g.fillStyle = vgrad(g, -M, fl, c(mix(wall, P.ink, 0.45)), c(wall)); A.rect(g, -M, -M, W + 2 * M, fl + M);
          [150, 1250].forEach(function (x) { windowFlat(g, P, x, 130, 180, 230, true, 3); g.strokeStyle = c(P.ink); g.lineWidth = 5; for (var b = x + 20; b < x + 180; b += 26) { g.beginPath(); g.moveTo(b, 130); g.lineTo(b, 360); g.stroke(); } });
          /* emblem */
          g.fillStyle = c(mix(P.ink, P.mid, 0.3)); g.beginPath(); g.arc(800, 200, 58, 0, TAU); g.fill();
          g.fillStyle = c(P.rim, 0.2); g.beginPath(); g.arc(800, 200, 50, 0, TAU); g.fill();
          g.fillStyle = c(P.ink);
          A.poly(g, [800, 176, 818, 190, 846, 170, 838, 206, 856, 204, 830, 226, 812, 222, 806, 244, 794, 244, 788, 222, 770, 226, 744, 204, 762, 206, 754, 170, 782, 190]);
          g.beginPath(); g.arc(786, 170, 7, 0, TAU); g.arc(814, 170, 7, 0, TAU); g.fill(); A.poly(g, [780, 168, 770, 164, 780, 172]); A.poly(g, [820, 168, 830, 164, 820, 172]);
          g.fillStyle = vgrad(g, fl, H + M, c(mix(P.mid, P.ink, 0.3)), c(P.ink)); A.rect(g, -M, fl, W + 2 * M, H + M - fl);
        } },
        /* the judges' bench, in front of the judges (who are a dyn between the two layers) */
        { z: 0.79, paint: function (g) {
          var wood = mix("#3d2618", P.mid, 0.4);
          g.fillStyle = c(mix(wood, P.ink, 0.3)); A.rect(g, 380, 300, 840, 70); g.fillStyle = vgrad(g, 370, fl, c(wood), c(mix(wood, P.ink, 0.5))); A.rect(g, 360, 370, 880, fl - 370);
          g.strokeStyle = c(P.rim, 0.12); g.lineWidth = 2; for (var px = 380; px < 1220; px += 140) g.strokeRect(px, 400, 110, 250);
          g.fillStyle = c(P.rim, 0.15); A.rect(g, 360, 368, 880, 3); A.rect(g, 380, 298, 840, 3);
        } },
        { z: 0.84, blend: "lighter", paint: function (g) { [150, 1250].forEach(function (x) { shaft(g, [x + 10, 200, x + 170, 200], [x - 260, H + 60, x + 60, H + 60], P.light, 0.1); }); } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") occluder(g, P, o.occ || "bl", S.seed); } }
      ],
      dyn: [
        { z: 0.785, draw: function (g, t) { if (judges) ACT.drawCrowd(g, { x0: 470, x1: 1150, y: 300, rows: 1, s: 0.72, gap: 110, seed: S.seed + 3, hats: ["bare"] }, t, S); } },
        { z: 0.86, blend: "lighter", draw: function (g, t) { FX.motes(g, t, [0, 260, 400, 500], P.light); FX.motes(g, t + 3000, [1000, 260, 400, 500], P.light); } }
      ],
      props: o.dock === false ? [] : [{ k: "dock", x: o.dockX || 330, w: 380, front: true }]
    };
  };

  /* Vaulted cellar / fort gallery lit by one bulb or lantern. */
  HALL.cellar = function (o, S) {
    var P = S.P, vx = 800, vy = 440, p = persp(vx, vy), lamp = o.lamp || [800, 250];
    var arches = [3.3, 2.3, 1.6, 1.12];
    return {
      light: lamp, ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          var brick = mix("#6a4630", P.mid, 0.45), lit = mix(brick, P.light, 0.2);
          /* lit vault and walls behind the arches */
          var gr = g.createRadialGradient(lamp[0], lamp[1], 20, lamp[0], lamp[1], 900);
          gr.addColorStop(0, c(mix(brick, P.light, 0.25))); gr.addColorStop(0.4, c(mix(brick, P.ink, 0.35))); gr.addColorStop(1, c(mix(brick, P.ink, 0.8)));
          g.fillStyle = gr; A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          /* floor */
          var fz = p(0, 1250, 4.4)[1];
          g.fillStyle = vgrad(g, fz, H + M, c(mix(brick, P.ink, 0.5)), c(P.ink)); A.poly(g, [-M, H + M, W + M, H + M, p(W + 700, 1250, 4.4)[0], fz, p(-700, 1250, 4.4)[0], fz]);
          /* end wall with doorway */
          var ew = 520 / 4.4, es = vy + (420 - vy) / 4.4;
          g.fillStyle = c(mix(brick, P.ink, 0.62)); g.beginPath(); g.moveTo(vx - ew, fz); g.lineTo(vx - ew, es); g.arc(vx, es, ew, Math.PI, 0); g.lineTo(vx + ew, fz); g.fill();
          g.fillStyle = o.door === false ? c(P.ink) : vgrad(g, fz - 90, fz, c(mix(P.glow, P.ink, 0.3)), c(mix(P.glow, P.ink, 0.65)));
          g.beginPath(); g.moveTo(vx - 26, fz); g.lineTo(vx - 26, fz - 64); g.arc(vx, fz - 64, 26, Math.PI, 0); g.lineTo(vx + 26, fz); g.fill();
          /* arch rings, far to near */
          arches.forEach(function (d, i) {
            var w = 520 / d, rw = w + 70 / d, spring = vy + (420 - vy) / d, floor = vy + 810 / d, shade = 0.62 - i * 0.14;
            g.beginPath();
            g.moveTo(vx - rw - 400 / d, floor); g.lineTo(vx - rw - 400 / d, -M); g.lineTo(vx + rw + 400 / d, -M); g.lineTo(vx + rw + 400 / d, floor); g.closePath();
            g.moveTo(vx - w, floor); g.lineTo(vx - w, spring); g.arc(vx, spring, w, Math.PI, 0); g.lineTo(vx + w, floor); g.closePath();
            g.fillStyle = c(mix(lit, P.ink, Math.max(0.05, shade))); g.fill("evenodd");
            g.strokeStyle = c(P.ink, 0.5); g.lineWidth = Math.max(1, 2.2 / d);
            for (var a = 0; a <= 18; a++) { var an = Math.PI + a / 18 * Math.PI; g.beginPath(); g.moveTo(vx + Math.cos(an) * w, spring + Math.sin(an) * w); g.lineTo(vx + Math.cos(an) * rw, spring + Math.sin(an) * rw); g.stroke(); }
            g.beginPath(); g.arc(vx, spring, rw, Math.PI, 0); g.stroke();
            g.strokeStyle = c(P.ink, 0.28); g.lineWidth = 1.2;
            for (var y = spring; y < floor; y += 22 / d) { g.beginPath(); g.moveTo(vx - rw - 400 / d, y); g.lineTo(vx - w, y); g.moveTo(vx + w, y); g.lineTo(vx + rw + 400 / d, y); g.stroke(); }
            g.fillStyle = c(P.rim, 0.1 + 0.05 * i); g.beginPath(); g.arc(vx, spring, w + 3, Math.PI * 1.1, Math.PI * 1.9); g.arc(vx, spring, w, Math.PI * 1.9, Math.PI * 1.1, true); g.fill();
          });
          A.mottle(g, P.ink, 0.3, S.seed, 18, 260);
          A.mottle(g, "#3a4a3a", 0.1, S.seed + 4, 10, 200);
          if (o.bulb !== false) { g.strokeStyle = c(P.ink); g.lineWidth = 2; g.beginPath(); g.moveTo(lamp[0], -M); g.lineTo(lamp[0], lamp[1] - 12); g.stroke(); g.fillStyle = c(P.ink); A.rect(g, lamp[0] - 7, lamp[1] - 16, 14, 8); }
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") occluder(g, P, o.occ || "both", S.seed); } }
      ],
      dyn: [{ z: 0.85, blend: "lighter", draw: function (g, t) {
        var k = o.flicker ? flicker(t, 2) : 1 - 0.04 * Math.max(0, Math.sin(t * 0.013) * Math.sin(t * 0.031));
        A.glow(g, lamp[0], lamp[1], 700 * k, o.bulb === false ? "#ffb562" : "#ffd9a0", 0.3 * k);
        A.glow(g, lamp[0], lamp[1], 150, "#fff0d0", 0.3 * k);
        A.glow(g, lamp[0], lamp[1], 15, "#fffaf0", 0.95);
        FX.motes(g, t, [lamp[0] - 300, lamp[1], 600, 450], P.light);
      } }]
    };
  };

  /* Hospital ward, one-point: two rows of beds, tall windows, a lamp at the far end. */
  HALL.hospital = function (o, S) {
    var P = S.P, vx = 800, vy = 380, p = persp(vx, vy), xl = -380, xr = W + 380, yf = 1250, D = 5;
    var rows = [1.5, 1.95, 2.55, 3.3, 4.3];
    return {
      light: o.light || [200, 320], ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          var wall = mix(P.mid, P.far, 0.55);
          g.fillStyle = c(mix(wall, P.ink, 0.35)); A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          g.fillStyle = hgrad(g, -M, p(xl, 0, D)[0], c(mix(wall, P.ink, 0.3)), c(wall)); quad(g, [p(xl, -700, 1), p(xl, -700, D), p(xl, yf, D), p(xl, yf, 1)]);
          g.fillStyle = hgrad(g, W + M, p(xr, 0, D)[0], c(mix(wall, P.ink, 0.45)), c(mix(wall, P.ink, 0.1))); quad(g, [p(xr, -700, 1), p(xr, -700, D), p(xr, yf, D), p(xr, yf, 1)]);
          var e0 = p(xl, -700, D), e1 = p(xr, yf, D); g.fillStyle = c(mix(wall, P.ink, 0.15)); A.rect(g, e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1]);
          rows.forEach(function (d) { var q = [p(xl, -250, d), p(xl, -250, d * 1.12), p(xl, 650, d * 1.12), p(xl, 650, d)]; g.fillStyle = glass(g, P, 0, q[0][1], 0, 300); quad(g, q); });
          g.fillStyle = vgrad(g, vy, H + M, c(mix(P.mid, P.far, 0.3)), c(mix(P.ink, P.mid, 0.3))); quad(g, [p(xl, yf, D), p(xr, yf, D), p(xr, yf, 1), p(xl, yf, 1)]);
          g.strokeStyle = c(P.ink, 0.2); g.lineWidth = 1.5; for (var d = D; d > 1.05; d /= 1.12) { var q = p(0, yf, d)[1]; g.beginPath(); g.moveTo(-M, q); g.lineTo(W + M, q); g.stroke(); }
          /* beds in perspective (scaled silhouettes) */
          rows.slice().reverse().forEach(function (d) {
            [[-120, -1], [W + 120, 1]].forEach(function (side) {
              var base = p(side[0] + side[1] * -180, yf, d), s = 1.6 / d;
              g.save(); g.translate(base[0], base[1]); g.scale(s * -side[1], s);
              g.fillStyle = c(mix(P.ink, P.mid, 0.25)); A.rect(g, -120, -100, 12, 100); A.rect(g, 106, -70, 10, 70); A.rect(g, -116, -46, 230, 8);
              g.fillStyle = c(mix("#d9d1bd", P.mid, 0.35)); A.rect(g, -110, -70, 220, 24);
              g.beginPath(); g.moveTo(-60, -70); g.bezierCurveTo(-20, -96, 40, -84, 110, -76); g.lineTo(110, -60); g.lineTo(-60, -60); g.fill();
              g.fillStyle = c(mix("#f0ead8", P.light, 0.3)); g.beginPath(); g.ellipse(-84, -78, 24, 12, 0, 0, TAU); g.fill();
              g.fillStyle = c(mix(P.ink, P.mid, 0.4)); g.beginPath(); g.arc(-80, -90, 11, 0, TAU); g.fill();
              g.restore();
            });
          });
        } },
        { z: 0.84, blend: "lighter", paint: function (g) { rows.forEach(function (d) { var a = p(xl, -150, d), b = p(xl, -150, d * 1.12), f0 = p(xl + 1200, yf, d), f1 = p(xl + 1200, yf, d * 1.12); shaft(g, [a[0], a[1], b[0], b[1]], [f0[0], f0[1], f1[0], f1[1]], P.light, 0.09); }); } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") occluder(g, P, o.occ || "br", S.seed); } }
      ],
      dyn: [{ z: 0.86, blend: "lighter", draw: function (g, t) { FX.motes(g, t, [100, 250, 900, 500], P.light); } }]
    };
  };

  /* Field headquarters tent: canvas lit by a lantern, a pole, an open flap on the night or the desert. */
  HALL.tent = function (o, S) {
    var P = S.P, pole = o.pole || 560, lan = [pole + 44, 300], fx0 = o.flapX || 1150;
    return {
      light: lan, ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          var canvas = mix("#9a865e", P.mid, 0.5);
          var gr = g.createRadialGradient(lan[0], lan[1], 40, lan[0], lan[1], 1200);
          gr.addColorStop(0, c(mix(canvas, P.light, 0.25))); gr.addColorStop(0.45, c(canvas)); gr.addColorStop(1, c(mix(canvas, P.ink, 0.7)));
          g.fillStyle = gr; A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          /* the flap: a slit of outside world */
          g.save(); g.beginPath(); g.moveTo(fx0, 745); g.quadraticCurveTo(fx0 + 60, 420, fx0 + 110, 230); g.quadraticCurveTo(fx0 + 150, 440, fx0 + 250, 745); g.closePath(); g.clip();
          g.fillStyle = vgrad(g, 230, 745, c(P.sky[1]), c(mix(P.sky[2], P.glow, 0.3))); A.rect(g, fx0 - 10, 220, 280, 540);
          if (P.moon) { g.fillStyle = c(P.light, 0.8); for (var s = 0; s < 14; s++) g.fillRect(fx0 + 20 + ((s * 53) % 200), 260 + ((s * 97) % 300), 2, 2); }
          A.ridge(g, { y: 700, amp: 30, freq: 0.012, seed: S.seed, col: c(mix(P.far, P.ink, 0.35)) });
          if (o.outside === "palms" || (o.outside == null && /desert/.test(S.moodName || ""))) { g.fillStyle = c(P.ink); B.palm(g, fx0 + 190, 710, 190, -0.08); }
          g.restore();
          g.fillStyle = c(mix(canvas, P.ink, 0.55));
          A.poly(g, [fx0 - 30, 745, fx0 + 100, 230, fx0 + 60, 470, fx0 + 20, 745]); A.poly(g, [fx0 + 280, 745, fx0 + 120, 230, fx0 + 170, 480, fx0 + 250, 745]);
          /* seams and sag */
          for (var x = -M; x < W + M; x += 130) {
            var bend = (x - pole) * 0.1;
            g.strokeStyle = c(P.ink, 0.35); g.lineWidth = 3; g.beginPath(); g.moveTo(x, -M); g.quadraticCurveTo(x + 24, 380, x + bend, 745); g.stroke();
            g.strokeStyle = c(P.light, 0.07); g.lineWidth = 16; g.beginPath(); g.moveTo(x + 34, -M); g.quadraticCurveTo(x + 58, 380, x + 34 + bend, 745); g.stroke();
          }
          g.strokeStyle = c(P.ink, 0.5); g.lineWidth = 5; g.beginPath(); g.moveTo(-M, 120); g.quadraticCurveTo(pole, 190, W + M, 110); g.stroke();
          g.fillStyle = c(P.ink); A.rect(g, pole - 11, -M, 22, 745 + M);
          g.fillStyle = c(P.rim, 0.25); A.rect(g, pole + 7, -M, 3, 745 + M);
          g.strokeStyle = c(P.ink); g.lineWidth = 2; g.beginPath(); g.moveTo(pole, 250); g.lineTo(lan[0], lan[1] - 26); g.stroke();
          g.fillStyle = c(P.ink); A.rect(g, lan[0] - 12, lan[1] - 26, 24, 8); A.rect(g, lan[0] - 10, lan[1] + 8, 20, 6);
          g.strokeStyle = c(P.ink); g.lineWidth = 2.5; g.strokeRect(lan[0] - 9, lan[1] - 18, 18, 26);
          /* rugs and ground */
          g.fillStyle = vgrad(g, 730, H + M, c(mix("#5a2a18", P.mid, 0.4)), c(P.ink)); A.rect(g, -M, 730, W + 2 * M, H + M - 730);
          g.strokeStyle = c("#c9a23a", 0.22); g.lineWidth = 3; g.strokeRect(60, 760, 1480, 240); g.strokeRect(80, 776, 1440, 208);
          A.mottle(g, P.ink, 0.25, S.seed, 18, 260);
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") { g.fillStyle = c(mix("#4a3c26", P.ink, 0.75)); A.poly(g, [-M, -M, 330, -M, 120, 400, 90, H + M, -M, H + M]); } } }
      ],
      dyn: [{ z: 0.85, blend: "lighter", draw: function (g, t) {
        var k = flicker(t, 4);
        A.glow(g, lan[0], lan[1] - 6, 760 * k, "#ffb562", 0.3 * k); A.glow(g, lan[0], lan[1] - 6, 70, "#ffe0a8", 0.5 * k); A.glow(g, lan[0], lan[1] - 6, 14, "#fff6dc", 0.95);
      } }],
      props: o.table === false ? [] : [{ k: "table", x: o.tableX || 860, w: 440, map: true, papers: 1, front: true }]
    };
  };

  /* Warship's bridge: a band of windows onto a grey sea, far gun flashes. */
  HALL.bridge = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), wy0 = 230, wy1 = 470;
    var flashes = [];
    for (var i = 0; i < (o.flashes == null ? 6 : o.flashes); i++) flashes.push([200 + R() * 1200, 3000 + R() * 12000, 6000 + R() * 6000]);
    return {
      light: o.light || [800, 340], ground: 842, sway: 0.008,
      layers: [
        { z: 0.3, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: 400, seed: S.seed, clouds: 8, cel: o.cel || null });
          g.fillStyle = vgrad(g, 400, 520, c(P.sea[0]), c(P.sea[1])); A.rect(g, -M, 400, W + 2 * M, H + M - 400);
          g.fillStyle = c(mix(P.far, P.sky[2], 0.3));
          for (var k = 0; k < 5; k++) { g.save(); g.translate(200 + k * 290, 402); g.scale(0.16, 0.16); ACT.VEH.ship(g, { k: "ship", type: "dread", fx: {} }, 0, S, false); g.restore(); }
        } },
        { z: 0.8, paint: function (g) {
          var steel = mix("#434a47", P.mid, 0.4);
          g.fillStyle = c(mix(steel, P.ink, 0.3));
          A.rect(g, -M, -M, W + 2 * M, wy0 + M); A.rect(g, -M, wy1, W + 2 * M, H + M - wy1);
          for (var x = -M; x < W + M; x += 230) { A.rect(g, x, wy0, 26, wy1 - wy0); }
          g.fillStyle = c(P.rim, 0.15); A.rect(g, -M, wy1, W + 2 * M, 3);
          g.fillStyle = c(mix(steel, P.ink, 0.55)); A.rect(g, -M, 560, W + 2 * M, 20);
          for (var v = 0; v < 4; v++) { g.fillStyle = c(P.ink); A.rect(g, 300 + v * 60, 470, 10, 90); g.beginPath(); g.arc(305 + v * 60, 470, 12, Math.PI, 0); g.fill(); }
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") occluder(g, P, o.occ || "bl", S.seed); } }
      ],
      dyn: [{ z: 0.31, blend: "lighter", draw: function (g, t) {
        flashes.forEach(function (f) { var ph = (t + f[1]) % f[2]; if (ph < 380) { var k = 1 - ph / 380; A.glow(g, f[0], 396, 120 * k + 20, "#ffc080", 0.6 * k); } });
      } }],
      props: o.wheel === false ? [] : [{ k: "binnacle", x: 1000 }, { k: "wheel", x: 1180 }]
    };
  };

  /* Trench dugout: timber frames, sandbag walls, candle in a bottle, field telephone, dust falling from shellfire. */
  HALL.dugout = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), cand = o.candle || [980, 713];
    var shakes = [];
    for (var i = 0; i < (o.shells == null ? 3 : o.shells); i++) shakes.push(4000 + i * (S.dur / 3.2) + R() * 3000);
    return {
      light: [cand[0], cand[1]], ground: 842,
      layers: [
        { z: 0.8, paint: function (g) {
          var earth = mix("#5a4630", P.mid, 0.45), bag = mix("#8a7450", P.mid, 0.4);
          var gr = g.createRadialGradient(cand[0], cand[1] - 10, 30, cand[0], cand[1] - 10, 1000);
          gr.addColorStop(0, c(mix(earth, P.light, 0.2))); gr.addColorStop(0.5, c(earth)); gr.addColorStop(1, c(mix(earth, P.ink, 0.75)));
          g.fillStyle = gr; A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          g.save(); g.globalCompositeOperation = "source-atop";
          for (var r = 0; r < 34; r++) for (var x = -M + (r % 2) * 22; x < W + M; x += 46) {
            var y = 740 - r * 20, gx = Math.hypot(x - cand[0], y - cand[1]);
            g.fillStyle = c(mix(bag, P.ink, GW.clamp(gx / 1100, 0, 0.85)));
            g.beginPath(); g.ellipse(x, y, 22, 9.5, (R() - 0.5) * 0.1, 0, TAU); g.fill();
          }
          g.restore();
          g.fillStyle = c(P.ink, 0.35); for (var r2 = 0; r2 < 34; r2++) A.rect(g, -M, 750 - r2 * 20, W + 2 * M, 1.4);
          /* timber frames */
          var tim = mix("#4a3420", P.mid, 0.3);
          [70, 540, 1060, 1500].forEach(function (x) {
            g.fillStyle = c(mix(tim, P.ink, GW.clamp(Math.abs(x - cand[0]) / 1400, 0.1, 0.7))); A.rect(g, x, -M, 46, 760 + M);
            g.fillStyle = c(P.rim, 0.18 * (1 - Math.min(1, Math.abs(x - cand[0]) / 900))); A.rect(g, x + (x < cand[0] ? 42 : 0), -M, 4, 760 + M);
          });
          g.fillStyle = c(mix(tim, P.ink, 0.45)); A.rect(g, -M, 140, W + 2 * M, 46); A.rect(g, -M, -M, W + 2 * M, 60 + M);
          g.fillStyle = c(P.rim, 0.12); A.rect(g, -M, 184, W + 2 * M, 3);
          /* floor */
          g.fillStyle = vgrad(g, 740, H + M, c(mix(earth, P.ink, 0.45)), c(P.ink)); A.rect(g, -M, 740, W + 2 * M, H + M - 740);
          for (var k = 0; k < 20; k++) { g.fillStyle = c(P.ink, 0.4); A.rect(g, -M + k * 90, 760 + (k % 3) * 8, 70, 6); }
          if (o.map !== false) {
            g.fillStyle = c("#cdbd96", 0.85); A.rect(g, 640, 280, 280, 190);
            miniMap(g, 648, 288, 264, 174, o.mapView || "west", P);
            g.fillStyle = c(P.ink); [[644, 284], [916, 284], [644, 466], [916, 466]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1], 4, 0, TAU); g.fill(); });
          }
          A.mottle(g, P.ink, 0.3, S.seed, 18, 240);
        } },
        { z: 1.36, res: 0.5, blur: 6, paint: function (g) { if (o.occ !== "none") { g.fillStyle = c(P.ink); A.rect(g, -M, -M, W + 2 * M, 120 + M); occluder(g, P, "bl", S.seed); } } }
      ],
      dyn: [{ z: 0.85, blend: "lighter", draw: function (g, t) {
        var k = flicker(t, 1), sh = 0;
        shakes.forEach(function (s0) { if (t > s0 && t < s0 + 1400) sh = Math.max(sh, 1 - (t - s0) / 1400); });
        k *= 1 - 0.5 * sh * Math.abs(Math.sin(t * 0.08));
        A.glow(g, cand[0], cand[1], 640 * k, "#ffb060", 0.34 * k); A.glow(g, cand[0], cand[1], 60, "#ffdca0", 0.5 * k); A.glow(g, cand[0], cand[1], 11, "#fff3d2", 0.95);
      } }, { z: 0.9, draw: function (g, t) {
        shakes.forEach(function (s0, i) {
          if (t < s0 || t > s0 + 2600) return;
          var u = (t - s0) / 2600; g.fillStyle = c(mix("#6a5a44", P.ink, 0.4), 0.6 * (1 - u));
          for (var d = 0; d < 26; d++) g.fillRect(200 + ((d * 173 + i * 311) % 1200), 190 + u * 650 * (0.6 + (d % 5) * 0.12), 3, 5);
        });
      } }],
      init: function (fx) { shakes.forEach(function (s0) { fx.at(s0, function (f) { f.shake = Math.max(f.shake, 6); f.flash = Math.max(f.flash, 0.08); }); }); },
      props: (o.props ? [] : [{ k: "crate", x: cand[0], w: 90, y: 842 }, { k: "candle", x: cand[0], y: 842 - 63 }, { k: "phone", x: 300, y: 842 }, { k: "bunk", x: 1320, y: 842 }])
    };
  };

  /* ================= staff map ================= */
  var SIDE = SETS.SIDE = { e: "#9e2b25", c: "#263049", n: "#8a6a2a", g: "#3f6a34", k: "#1d1b16", r: "#b8361f", red: "#b8361f" };
  var COUNTRIES = [
    [46.8, 2.5, "FRANCE", "FRANSA", 1], [51.3, 10.4, "GERMAN EMPIRE", "ALMAN İMPARATORLUĞU", 1], [47.4, 18.5, "AUSTRIA-HUNGARY", "AVUSTURYA-MACARİSTAN", 1],
    [55.2, 36, "RUSSIAN EMPIRE", "RUS İMPARATORLUĞU", 1], [39.2, 33.5, "OTTOMAN EMPIRE", "OSMANLI DEVLETİ", 1], [42.9, 12.6, "ITALY", "İTALYA", 1],
    [44.0, 20.9, "SERBIA", "SIRBİSTAN", 2], [42.75, 19.25, "MONTENEGRO", "KARADAĞ", 3], [42.8, 25.2, "BULGARIA", "BULGARİSTAN", 2],
    [45.9, 25.0, "ROMANIA", "ROMANYA", 2], [39.4, 21.8, "GREECE", "YUNANİSTAN", 2], [50.7, 4.5, "BELGIUM", "BELÇİKA", 2],
    [52.4, 5.6, "NETHERLANDS", "HOLLANDA", 3], [46.8, 8.1, "SWITZERLAND", "İSVİÇRE", 3], [40.2, -3.6, "SPAIN", "İSPANYA", 2],
    [52.8, -1.6, "GREAT BRITAIN", "BÜYÜK BRİTANYA", 1], [56.1, 9.2, "DENMARK", "DANİMARKA", 3], [60.6, 15.2, "SWEDEN", "İSVEÇ", 2],
    [61.2, 9.0, "NORWAY", "NORVEÇ", 2], [32.8, 53.5, "PERSIA", "İRAN", 2], [26.6, 30.0, "EGYPT", "MISIR", 2], [41.1, 20.1, "ALBANIA", "ARNAVUTLUK", 3],
    [24.0, 39.2, "HEJAZ", "HİCAZ", 2], [34.8, 38.3, "SYRIA", "SURİYE", 2], [33.2, 43.8, "MESOPOTAMIA", "IRAK", 2], [31.4, 34.9, "PALESTINE", "FİLİSTİN", 3],
    [29.0, 17.0, "LIBYA", "TRABLUSGARP", 2], [52.1, 20.2, "POLAND", "LEHİSTAN", 3], [49.6, 22.9, "GALICIA", "GALİÇYA", 3], [48.6, 6.9, "ALSACE-LORRAINE", "ALSAS-LOREN", 3],
    [42.2, 44.2, "CAUCASUS", "KAFKASYA", 2], [29.6, 33.8, "SINAI", "SİNA", 3], [39.0, 31.5, "ANATOLIA", "ANADOLU", 3], [53.5, 26.5, "BELARUS", "BEYAZ RUSYA", 3],
    [50.5, 31.0, "UKRAINE", "UKRAYNA", 3], [56.9, 24.6, "BALTIC PROVINCES", "BALTIK EYALETLERİ", 3], [36.2, 3.5, "ALGERIA", "CEZAYİR", 3], [49.0, 17.8, "BOHEMIA", "BOHEMYA", 3]
  ];
  var SEAS = [
    [56.2, 3.6, "North Sea", "Kuzey Denizi", 1], [50.1, -1.8, "English Channel", "Manş Denizi", 2], [56.3, 18.8, "Baltic Sea", "Baltık Denizi", 1],
    [43.3, 34.3, "Black Sea", "Karadeniz", 1], [34.8, 18.2, "Mediterranean Sea", "Akdeniz", 1], [38.6, 25.0, "Aegean Sea", "Ege Denizi", 2],
    [42.9, 15.6, "Adriatic Sea", "Adriyatik Denizi", 2], [48.2, -9.5, "Atlantic Ocean", "Atlas Okyanusu", 1], [40.72, 28.15, "Sea of Marmara", "Marmara Denizi", 3],
    [21.5, 38.4, "Red Sea", "Kızıldeniz", 2], [27.2, 51.2, "Persian Gulf", "Basra Körfezi", 2], [42.0, 50.6, "Caspian Sea", "Hazar Denizi", 2],
    [45.4, -4.3, "Bay of Biscay", "Biskay Körfezi", 2], [37.8, 18.6, "Ionian Sea", "İyon Denizi", 3], [40.1, 11.8, "Tyrrhenian Sea", "Tiren Denizi", 3],
    [57.6, 23.4, "Gulf of Riga", "Riga Körfezi", 3], [40.25, 26.45, "Dardanelles", "Çanakkale Boğazı", 4], [41.12, 29.07, "Bosporus", "İstanbul Boğazı", 4],
    [40.55, 26.35, "Gulf of Saros", "Saros Körfezi", 4], [31.5, 35.5, "Dead Sea", "Lut Gölü", 4], [54.6, 11.4, "Kiel Bight", "Kiel Körfezi", 4],
    [44.8, 37.0, "Sea of Azov", "Azak Denizi", 3], [59.8, 25.5, "Gulf of Finland", "Fin Körfezi", 3], [40.0, 26.0, "Aegean", "Ege", 5]
  ];
  var PROJ = null, BOXES = null;
  function proj() { return PROJ || (PROJ = GW.projector(GW.GEO.proj)); }
  function polyBoxes(list) {
    return list.map(function (p) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (var i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; } return [x0, y0, x1, y1]; });
  }
  function viewBox(v) { return typeof v === "string" ? (GW.VIEWS[v] || GW.VIEWS.europe) : (v || GW.VIEWS.europe); }
  /* Fit a [w,e,s,n] view into a screen rect. Returns projection helpers in screen px. */
  function fitView(vb, rect) {
    var pr = proj(), bx = [1e9, 1e9, -1e9, -1e9];
    for (var i = 0; i <= 20; i++) {
      var u = i / 20, lon = vb[0] + (vb[1] - vb[0]) * u, lat = vb[2] + (vb[3] - vb[2]) * u;
      [[vb[2], lon], [vb[3], lon], [lat, vb[0]], [lat, vb[1]]].forEach(function (q) { var p = pr(q[0], q[1]); bx[0] = Math.min(bx[0], p[0]); bx[1] = Math.min(bx[1], p[1]); bx[2] = Math.max(bx[2], p[0]); bx[3] = Math.max(bx[3], p[1]); });
    }
    var k = Math.min(rect[2] / (bx[2] - bx[0]), rect[3] / (bx[3] - bx[1]));
    var ox = rect[0] + (rect[2] - (bx[2] - bx[0]) * k) / 2 - bx[0] * k, oy = rect[1] + (rect[3] - (bx[3] - bx[1]) * k) / 2 - bx[1] * k;
    var inDetail = GW.GEO.detail && vb[0] >= GW.GEO.detail.box[0] - 0.3 && vb[1] <= GW.GEO.detail.box[1] + 0.3 && vb[2] >= GW.GEO.detail.box[2] - 0.3 && vb[3] <= GW.GEO.detail.box[3] + 0.3;
    return {
      k: k, ox: ox, oy: oy, vb: vb, detail: inDetail,
      xy: function (lat, lon) { var p = pr(lat, lon); return [ox + p[0] * k, oy + p[1] * k]; },
      kmW: (bx[2] - bx[0])
    };
  }
  /* Land outlines as a canvas path. useDetail: the fine Straits data; forStroke: leave out the edges where that
     data was cut to its box, so they are not drawn as coast. */
  function landPath(g, F, pad, useDetail, forStroke) {
    var src, sc = 1, boxes, cut = null;
    if (useDetail) { src = GW.GEO.detail.land; sc = 1 / GW.GEO.detail.scale; boxes = src._b || (src._b = polyBoxes(src)); if (forStroke) cut = GW.GEO.detail.cut || null; }
    else { src = GW.GEO.land; boxes = BOXES || (BOXES = polyBoxes(src)); }
    var lim = [(-M - pad - F.ox) / F.k / sc, (-M - pad - F.oy) / F.k / sc, (W + M + pad - F.ox) / F.k / sc, (H + M + pad - F.oy) / F.k / sc];
    g.beginPath();
    for (var i = 0; i < src.length; i++) {
      var b = boxes[i];
      if (b[2] < lim[0] || b[0] > lim[2] || b[3] < lim[1] || b[1] > lim[3]) continue;
      var p = src[i], cs = cut && cut[i];
      if (!cs) {
        g.moveTo(F.ox + p[0] * sc * F.k, F.oy + p[1] * sc * F.k);
        for (var j = 2; j < p.length; j += 2) g.lineTo(F.ox + p[j] * sc * F.k, F.oy + p[j + 1] * sc * F.k);
        g.closePath();
        continue;
      }
      var n = p.length / 2, skip = {};
      cs.forEach(function (e) { skip[e] = 1; });
      for (var v = 0; v <= n; v++) {
        var q = (v % n) * 2, x = F.ox + p[q] * sc * F.k, y = F.oy + p[q + 1] * sc * F.k;
        if (v === 0 || skip[v - 1]) g.moveTo(x, y); else g.lineTo(x, y);
      }
    }
  }
  /* The Straits box as a clip, inside or outside (sampled along its parallels and meridians). */
  function detailClip(g, F, inside) {
    var b = GW.GEO.detail.box, pts = [], i;
    for (i = 0; i <= 16; i++) pts.push(F.xy(b[2], b[0] + (b[1] - b[0]) * i / 16));
    for (i = 0; i <= 16; i++) pts.push(F.xy(b[2] + (b[3] - b[2]) * i / 16, b[1]));
    for (i = 0; i <= 16; i++) pts.push(F.xy(b[3], b[1] - (b[1] - b[0]) * i / 16));
    for (i = 0; i <= 16; i++) pts.push(F.xy(b[3] - (b[3] - b[2]) * i / 16, b[0]));
    g.beginPath();
    if (!inside) g.rect(-M - 2000, -M - 2000, W + 2 * M + 4000, H + 2 * M + 4000);
    pts.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
    g.closePath(); g.clip("evenodd");
  }
  /* Build the land path and hand it to fn (which fills, strokes or clips). On a zoomed Straits map the fine
     data is used inside its box and the ordinary data outside, so there is no seam at the box. */
  function landDo(g, F, pad, fn, forStroke) {
    if (!F.detail) { g.save(); landPath(g, F, pad, false, forStroke); fn(g); g.restore(); return; }
    g.save(); detailClip(g, F, false); landPath(g, F, pad, false, forStroke); fn(g); g.restore();
    g.save(); detailClip(g, F, true); landPath(g, F, pad, true, forStroke); fn(g); g.restore();
  }
  function linePath(g, F, pts) {
    g.beginPath();
    pts.forEach(function (q, i) { var p = F.xy(q[0], q[1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
  }
  /* Small framed map for walls and easels. */
  function miniMap(g, x, y, w, h, view, P) {
    var F = fitView(viewBox(view), [x, y, w, h]);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = c(mix("#8f9489", P.far, 0.5)); A.rect(g, x, y, w, h);
    landDo(g, F, 0, function (g) { g.fillStyle = c(mix("#cbbd96", P.far, 0.45)); g.fill("evenodd"); });
    landDo(g, F, 0, function (g) { g.strokeStyle = c(P.ink, 0.6); g.lineWidth = 1; g.stroke(); }, true);
    g.strokeStyle = c("#8f2a22", 0.7); g.lineWidth = 2.5; linePath(g, F, GW.FRONTS.wf1914 || []); g.stroke();
    g.restore();
  }
  SETS._miniMap = miniMap;

  function resolvePt(F, ref) {
    if (!ref) return null;
    if (typeof ref === "string") { var pl = GW.PLACES[ref]; return pl ? F.xy(pl[0], pl[1]) : null; }
    if (ref.length === 2 && Math.abs(ref[0]) <= 90) return F.xy(ref[0], ref[1]);
    return ref;
  }
  function polyPts(F, ref) {
    var list = typeof ref === "string" ? (GW.FRONTS[ref] || GW.RIVERS[ref] || []) : ref;
    return list.map(function (q) { return typeof q === "string" ? resolvePt(F, q) : F.xy(q[0], q[1]); }).filter(Boolean);
  }
  function resample(pts, n) {
    var L = [0], i;
    for (i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var tot = L[L.length - 1] || 1, out = [], j = 0;
    for (i = 0; i < n; i++) {
      var d = tot * i / (n - 1);
      while (j < L.length - 2 && L[j + 1] < d) j++;
      var seg = (L[j + 1] - L[j]) || 1, u = (d - L[j]) / seg;
      out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
    }
    return out;
  }
  function frac(t, at, dur, def) { var a = at || def || [0, 0.4]; return GW.ease.io(GW.seg(t, a[0] * dur, a[1] * dur)); }
  function tLabel(v) { return GW.T(v); }

  function drawFront(g, pts, prog, col, dir, width) {
    if (prog <= 0 || pts.length < 2) return;
    var n = Math.max(2, Math.round(pts.length * prog)), sub = pts.slice(0, n);
    g.lineCap = "round"; g.lineJoin = "round";
    g.strokeStyle = c("#f3ead2", 0.55); g.lineWidth = width + 5; g.beginPath(); sub.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
    g.strokeStyle = c(col, 0.95); g.lineWidth = width; g.stroke();
    g.fillStyle = c(col, 0.95);
    for (var i = 2; i < sub.length - 1; i += 3) {
      var a = sub[i - 1], b = sub[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * (dir || 1), ny = dx / L * (dir || 1);
      var m = sub[i];
      A.poly(g, [m[0] - dx / L * 4.5, m[1] - dy / L * 4.5, m[0] + dx / L * 4.5, m[1] + dy / L * 4.5, m[0] + nx * (width + 6), m[1] + ny * (width + 6)]);
    }
  }
  function bez(a, cp, b, u) { var v = 1 - u; return [v * v * a[0] + 2 * v * u * cp[0] + u * u * b[0], v * v * a[1] + 2 * v * u * cp[1] + u * u * b[1]]; }
  function drawArrow(g, a, b, prog, col, w, bend) {
    if (prog <= 0.01) return;
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    var cp = [(a[0] + b[0]) / 2 - dy / L * L * (bend == null ? 0.18 : bend), (a[1] + b[1]) / 2 + dx / L * L * (bend == null ? 0.18 : bend)];
    var N = 28, left = [], right = [], head = bez(a, cp, b, prog), pre = bez(a, cp, b, Math.max(0, prog - 0.03)), hw = w * 1.15, hl = w * 2.2;
    var hd = [head[0] - pre[0], head[1] - pre[1]], hL = Math.hypot(hd[0], hd[1]) || 1; hd = [hd[0] / hL, hd[1] / hL];
    var stop = Math.max(0, prog - hl / L);
    for (var i = 0; i <= N; i++) {
      var u = stop * i / N, p = bez(a, cp, b, u), q = bez(a, cp, b, Math.min(1, u + 0.01)), tx = q[0] - p[0], ty = q[1] - p[1], tl = Math.hypot(tx, ty) || 1;
      var ww = w * (0.35 + 0.65 * (i / N)) * 0.5;
      left.push([p[0] - ty / tl * ww, p[1] + tx / tl * ww]); right.push([p[0] + ty / tl * ww, p[1] - tx / tl * ww]);
    }
    var base = bez(a, cp, b, stop);
    var poly = left.concat([[base[0] - hd[1] * hw, base[1] + hd[0] * hw], head, [base[0] + hd[1] * hw, base[1] - hd[0] * hw]]).concat(right.reverse());
    g.save();
    g.beginPath(); poly.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
    g.fillStyle = c("#1d1b16", 0.25); g.save(); g.translate(4, 5); g.fill(); g.restore();
    g.fillStyle = c(col, 0.86); g.fill();
    g.save(); g.clip(); g.strokeStyle = c("#1d1b16", 0.22); g.lineWidth = 1.2;
    var bb = [Math.min(a[0], b[0], cp[0]) - 60, Math.min(a[1], b[1], cp[1]) - 60, Math.max(a[0], b[0], cp[0]) + 60, Math.max(a[1], b[1], cp[1]) + 60];
    g.beginPath(); for (var x = bb[0] - (bb[3] - bb[1]); x < bb[2]; x += 7) { g.moveTo(x, bb[3]); g.lineTo(x + (bb[3] - bb[1]), bb[1]); } g.stroke();
    g.restore();
    g.beginPath(); poly.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
    g.strokeStyle = c("#1d1b16", 0.75); g.lineWidth = 1.4; g.stroke();
    g.restore();
    return head;
  }
  function drawPin(g, p, col, k) {
    if (k <= 0) return;
    var s = 1 + (1 - k) * 0.8, al = Math.min(1, k * 1.5);
    g.save(); g.globalAlpha = al; g.translate(p[0], p[1]); g.scale(s, s);
    g.fillStyle = c("#1d1b16", 0.3); g.beginPath(); g.ellipse(6, 2, 7, 2.5, 0, 0, TAU); g.fill();
    g.strokeStyle = c("#1d1b16"); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -30); g.stroke();
    g.fillStyle = c(col); A.poly(g, [0, -30, 20, -26, 0, -18]);
    g.fillStyle = c("#f3ead2", 0.5); A.rect(g, 0, -30, 20, 1.2);
    g.fillStyle = c("#1d1b16"); g.beginPath(); g.arc(0, -31, 2.4, 0, TAU); g.fill();
    g.restore();
  }
  function drawRing(g, p, r, prog, col, seed) {
    if (prog <= 0) return;
    var n = GW.noise(seed || 3), end = prog * TAU * 1.12;
    g.strokeStyle = c(col, 0.9); g.lineWidth = 3.2; g.lineCap = "round"; g.beginPath();
    for (var a = 0; a <= end; a += 0.08) { var rr = r * (1 + (n(a * 1.3, 1) - 0.5) * 0.14 + a * 0.012); var x = p[0] + Math.cos(a - 2) * rr * 1.18, y = p[1] + Math.sin(a - 2) * rr * 0.92; if (a) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  function shipGlyph(g, p, ang, col) {
    g.save(); g.translate(p[0], p[1]); g.rotate(ang); g.fillStyle = c(col);
    A.poly(g, [-14, -3, 12, -3, 18, 0, 12, 3, -14, 3]); A.rect(g, -6, -6, 4, 4); A.rect(g, 0, -6, 4, 4);
    g.restore();
  }

  SETS.map = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), vb = viewBox(o.view), rect = [70, 110, W - 140, H - 220];
    var F = fitView(vb, rect), dur = S.dur;
    var paper = mix("#dccda6", P.light, 0.1), sea = mix("#93a3a0", P.fog, 0.1), ink = "#231c14";
    var fronts = (o.fronts || []).map(function (f) {
      var a = polyPts(F, f.key || f.pts || f.from), b = f.to ? polyPts(F, f.to) : null;
      return { f: f, a: resample(a.length > 1 ? a : [[0, 0], [1, 1]], 140), b: b && b.length > 1 ? resample(b, 140) : null };
    });
    var arrows = (o.arrows || []).map(function (ar) { return { ar: ar, a: resolvePt(F, ar.from), b: resolvePt(F, ar.to) }; }).filter(function (x) { return x.a && x.b; });
    var routes = (o.routes || []).map(function (r) { var pts = polyPts(F, r.pts); return { r: r, pts: pts.length > 1 ? resample(pts, 90) : null }; }).filter(function (x) { return x.pts; });
    var areas = (o.areas || []).map(function (ar) { return { ar: ar, pts: polyPts(F, ar.pts) }; });
    var span = F.kmW;
    var rankMax = o.rank || (span > 2600 ? 1 : span > 1200 ? 2 : 3);
    var labelBoxes = [];
    function collide(b) { for (var i = 0; i < labelBoxes.length; i++) { var q = labelBoxes[i]; if (b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) return true; } return false; }
    function inFrame(p, pad) { return p[0] > 60 + (pad || 0) && p[0] < W - 60 - (pad || 0) && p[1] > 110 + (pad || 0) && p[1] < H - 110 - (pad || 0); }
    var lamp = o.lamp || [820, 360];
    var set = {
      light: [lamp[0], lamp[1] - 300], ground: 842, camY: 0,
      pt: function (ref) { return resolvePt(F, ref); },
      layers: [
        { z: 0.5, paint: function (g) {
          var lang = GW.lang(), T = GW.tex(), R = GW.rng(S.seed + 77);
          labelBoxes.length = 0;
          /* paper */
          g.fillStyle = c(paper); A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          /* sea with water-lining */
          g.save();
          g.fillStyle = c(sea); A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          g.strokeStyle = c(ink, 0.12); g.lineWidth = 1;
          g.beginPath(); for (var yy = -M; yy < H + M; yy += 5) { g.moveTo(-M, yy); g.lineTo(W + M, yy); } g.stroke();
          [30, 22, 15, 9].forEach(function (w, i) {
            landDo(g, F, 80, function (g) {
              g.lineJoin = "round"; g.strokeStyle = c(ink, 0.2 + i * 0.05); g.lineWidth = w; g.stroke();
              g.strokeStyle = c(sea); g.lineWidth = w - 2.2; g.stroke();
            }, true);
          });
          landDo(g, F, 80, function (g) { g.fillStyle = c(mix(paper, "#e2d6b4", 0.4)); g.fill("evenodd"); });
          g.restore();
          /* land relief mottling (the same stamps in both halves of a Straits map) */
          var cl = GW.tinted(T.cloud[2], "#8a7a50", "mapc");
          landDo(g, F, 80, function (g) {
            g.clip("evenodd");
            var R2 = GW.rng(S.seed + 78);
            for (var m = 0; m < 26; m++) { var s = 200 + R2() * 400; g.globalAlpha = 0.07 + R2() * 0.08; g.drawImage(cl, -M + R2() * (W + 2 * M), -M + R2() * (H + 2 * M), s, s * 0.7); }
            g.globalAlpha = 1;
          });
          /* coast */
          landDo(g, F, 80, function (g) { g.strokeStyle = c(ink, 0.85); g.lineWidth = 1.5; g.lineJoin = "round"; g.stroke(); }, true);
          /* graticule */
          var step = span > 2600 ? 5 : span > 900 ? 2 : span > 300 ? 1 : 0.25;
          g.strokeStyle = c(ink, 0.18); g.lineWidth = 0.9; g.setLineDash([5, 5]);
          for (var lon = Math.ceil((vb[0] - 20) / step) * step; lon <= vb[1] + 20; lon += step) { g.beginPath(); for (var la = vb[2] - 12; la <= vb[3] + 12; la += step / 4) { var q = F.xy(la, lon); if (la === vb[2] - 12) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); } g.stroke(); }
          for (var lat = Math.ceil((vb[2] - 12) / step) * step; lat <= vb[3] + 12; lat += step) { g.beginPath(); for (var lo = vb[0] - 20; lo <= vb[1] + 20; lo += step / 4) { var q2 = F.xy(lat, lo); if (lo === vb[0] - 20) g.moveTo(q2[0], q2[1]); else g.lineTo(q2[0], q2[1]); } g.stroke(); }
          g.setLineDash([]);
          /* rivers */
          g.strokeStyle = c("#44606e", 0.75); g.lineCap = "round"; g.lineJoin = "round";
          Object.keys(GW.RIVERS).forEach(function (k) { var pts = polyPts(F, k); if (pts.length < 2) return; g.lineWidth = k === "suezcanal" ? 2.4 : 1.6; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); });
          /* area hatching (static) */
          /* country / region labels */
          g.textAlign = "center"; g.textBaseline = "middle";
          COUNTRIES.forEach(function (cn) {
            if (cn[4] > rankMax + 1) return;
            var p = F.xy(cn[0], cn[1]); if (!inFrame(p, 40)) return;
            var fs = cn[4] === 1 ? 27 : cn[4] === 2 ? 21 : 17;
            g.font = "600 " + fs + "px " + GW.FONTS.display;
            var txt = (lang === "tr" ? cn[3] : cn[2]).split("").join(" ");
            var wd = g.measureText(txt).width, b = [p[0] - wd / 2, p[1] - fs, p[0] + wd / 2, p[1] + fs];
            if (collide(b)) return; labelBoxes.push(b);
            g.fillStyle = c(ink, 0.42); g.fillText(txt, p[0], p[1]);
          });
          SEAS.forEach(function (sn) {
            if (sn[4] > rankMax + 2) return;
            var p = F.xy(sn[0], sn[1]); if (!inFrame(p, 30)) return;
            var fs = sn[4] <= 1 ? 24 : sn[4] <= 3 ? 19 : 17;
            g.font = "italic " + fs + "px " + GW.FONTS.text;
            var txt = lang === "tr" ? sn[3] : sn[2], wd = g.measureText(txt).width, b = [p[0] - wd / 2, p[1] - fs, p[0] + wd / 2, p[1] + fs];
            if (collide(b)) return; labelBoxes.push(b);
            g.fillStyle = c("#2d4450", 0.6); g.fillText(txt, p[0], p[1]);
          });
          /* places */
          var must = o.places || [];
          var keys = Object.keys(GW.PLACES).filter(function (k) { return must.indexOf(k) >= 0 || GW.PLACES[k][4] <= rankMax; });
          keys.sort(function (a, b) { return (must.indexOf(b) >= 0) - (must.indexOf(a) >= 0) || GW.PLACES[a][4] - GW.PLACES[b][4]; });
          keys.forEach(function (k) {
            var pl = GW.PLACES[k], p = F.xy(pl[0], pl[1]); if (!inFrame(p, 10)) return;
            var big = pl[4] === 1, em = must.indexOf(k) >= 0, fs = em ? 23 : big ? 20 : 18;
            g.font = (em ? "700 " : big ? "600 " : "") + fs + "px " + GW.FONTS.text;
            var txt = lang === "tr" ? pl[3] : pl[2], wd = g.measureText(txt).width;
            var cands = [[p[0] + 9, p[1] - 1, "left"], [p[0] - 9, p[1] - 1, "right"], [p[0], p[1] - 16, "center"], [p[0], p[1] + 16, "center"]], chosen = null;
            for (var i = 0; i < cands.length && !chosen; i++) {
              var cd = cands[i], x0 = cd[2] === "left" ? cd[0] : cd[2] === "right" ? cd[0] - wd : cd[0] - wd / 2, b = [x0 - 2, cd[1] - fs / 2 - 2, x0 + wd + 2, cd[1] + fs / 2 + 2];
              if (!collide(b)) { chosen = cd; labelBoxes.push(b); }
            }
            if (!chosen && !em) return;
            g.fillStyle = c(ink); g.beginPath(); g.arc(p[0], p[1], big ? 4.2 : 3, 0, TAU); g.fill();
            if (big) { g.strokeStyle = c(ink); g.lineWidth = 1.2; g.beginPath(); g.arc(p[0], p[1], 7, 0, TAU); g.stroke(); }
            if (!chosen) chosen = cands[0];
            g.textAlign = chosen[2]; g.fillStyle = c(ink, 0.92); g.fillText(txt, chosen[0], chosen[1]);
          });
          /* compass rose + scale */
          var cx = W - 150, cy = H - 190;
          g.strokeStyle = c(ink, 0.6); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 34, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy, 28, 0, TAU); g.stroke();
          g.fillStyle = c(ink, 0.75); A.poly(g, [cx, cy - 46, cx + 7, cy, cx, cy + 46, cx - 7, cy]); A.poly(g, [cx - 30, cy, cx, cy - 5, cx + 30, cy, cx, cy + 5]);
          g.fillStyle = c("#9e2b25", 0.8); A.poly(g, [cx, cy - 46, cx + 7, cy, cx - 7, cy]);
          g.font = "700 15px " + GW.FONTS.display; g.textAlign = "center"; g.fillStyle = c(ink); g.fillText(lang === "tr" ? "K" : "N", cx, cy - 58);
          var kmPx = F.k, nice = [10, 20, 25, 50, 100, 200, 250, 500, 1000], km = nice[0];
          nice.forEach(function (n) { if (n * kmPx < 220) km = n; });
          var sx = W - 420, sy = H - 128;
          g.fillStyle = c(ink); A.rect(g, sx, sy, km * kmPx, 5); g.fillStyle = c(paper); A.rect(g, sx + km * kmPx / 2, sy + 1, km * kmPx / 2 - 1, 3);
          g.font = "13px " + GW.FONTS.type; g.fillStyle = c(ink); g.textAlign = "left"; g.fillText("0", sx - 3, sy + 18); g.textAlign = "right"; g.fillText(km + " km", sx + km * kmPx + 14, sy + 18);
          /* cartouche */
          if (o.title) {
            var tt = GW.upper(tLabel(o.title)), st = tLabel(o.sub);
            g.font = "600 30px " + GW.FONTS.display; var tw = g.measureText(tt).width; g.font = "italic 19px " + GW.FONTS.text; tw = Math.max(tw, g.measureText(st).width);
            var bx = 110, by = 130, bw = tw + 64, bh = st ? 104 : 72;
            g.fillStyle = c(paper, 0.94); A.rect(g, bx, by, bw, bh);
            g.strokeStyle = c(ink, 0.85); g.lineWidth = 2.5; g.strokeRect(bx, by, bw, bh); g.lineWidth = 1; g.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
            g.fillStyle = c(ink); g.textAlign = "center"; g.font = "600 30px " + GW.FONTS.display; g.fillText(tt, bx + bw / 2, by + 44);
            if (st) { g.font = "italic 19px " + GW.FONTS.text; g.fillStyle = c(ink, 0.8); g.fillText(st, bx + bw / 2, by + 78); }
          }
          /* stains, folds, age */
          g.save(); g.globalCompositeOperation = "multiply";
          var pat = g.createPattern(T.paper, "repeat"); g.fillStyle = pat; g.globalAlpha = 0.55; A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
          g.restore();
          A.mottle(g, "#6a4a22", 0.14, S.seed + 4, 12, 420);
          g.strokeStyle = c("#6a4a22", 0.22); g.lineWidth = 2; g.beginPath(); g.ellipse(1240, 700, 58, 52, 0.3, 0.3, 5.9); g.stroke();
          [[W * 0.34, 0], [W * 0.67, 0]].forEach(function (f) { g.fillStyle = c("#fff8e4", 0.14); A.rect(g, f[0], -M, 3, H + 2 * M); g.fillStyle = c(ink, 0.12); A.rect(g, f[0] + 3, -M, 2, H + 2 * M); });
          g.fillStyle = c("#fff8e4", 0.12); A.rect(g, -M, H * 0.5, W + 2 * M, 3); g.fillStyle = c(ink, 0.1); A.rect(g, -M, H * 0.5 + 3, W + 2 * M, 2);
          if (o.stamp) {
            g.save(); g.translate(250, H - 170); g.rotate(-0.07);
            var stx = GW.upper(tLabel(o.stamp)); g.font = "700 22px " + GW.FONTS.type; var sw = g.measureText(stx).width + 30;
            g.strokeStyle = c("#4f3584", 0.7); g.lineWidth = 3; g.strokeRect(-sw / 2, -22, sw, 40);
            g.fillStyle = c("#4f3584", 0.7); g.textAlign = "center"; g.fillText(stx, 0, 6); g.restore();
          }
        } },
        { z: 0.5, blend: "multiply", paint: function (g) {
          var gr = g.createRadialGradient(lamp[0], lamp[1], 80, lamp[0], lamp[1], 1100);
          gr.addColorStop(0, "rgba(255,246,226,1)"); gr.addColorStop(0.6, c(mix("#eadcbc", P.mid, 0.2))); gr.addColorStop(1, c(mix("#9c8a68", P.mid, 0.45)));
          g.fillStyle = gr; A.rect(g, -M, -M, W + 2 * M, H + 2 * M);
        } },
        { z: 0.52, paint: function (g) {
          if (o.occ === "none") return;
          /* brass dividers and a pencil lying on the sheet */
          g.save(); g.translate(1385, 205); g.rotate(0.5);
          g.fillStyle = "rgba(30,22,14,0.28)"; A.poly(g, [6, 8, -34, 190, -28, 192, 12, 10]); A.poly(g, [10, 8, 60, 186, 66, 184, 16, 8]);
          g.fillStyle = "#6e5520"; A.poly(g, [0, 0, -40, 182, -35, 184, 6, 2]); A.poly(g, [4, 0, 54, 178, 59, 176, 10, 0]);
          g.fillStyle = "#c9a23a"; g.beginPath(); g.arc(4, 0, 9, 0, TAU); g.fill(); g.fillStyle = "#f3e2a8"; g.beginPath(); g.arc(2, -2, 3, 0, TAU); g.fill();
          g.restore();
          g.save(); g.translate(200, 700); g.rotate(-0.28);
          g.fillStyle = "rgba(30,22,14,0.25)"; A.rect(g, 6, 8, 230, 12);
          g.fillStyle = "#2e3b2a"; A.rect(g, 0, 0, 200, 11); g.fillStyle = "#d8c49a"; A.poly(g, [200, 0, 230, 5.5, 200, 11]); g.fillStyle = "#1d1b16"; A.poly(g, [222, 4, 230, 5.5, 222, 7]);
          g.fillStyle = "#9a8a5a"; A.rect(g, -14, 0, 14, 11);
          g.restore();
        } },
      ],
      dyn: [
        { z: 0.5, draw: function (g, t) {
          var lang = GW.lang();
          areas.forEach(function (x) {
            var k = frac(t, x.ar.at, dur, [0, 0.3]); if (k <= 0 || x.pts.length < 3) return;
            g.save(); g.globalAlpha = k;
            g.beginPath(); x.pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
            g.fillStyle = c(SIDE[x.ar.side] || x.ar.side || SIDE.c, 0.16); g.fill();
            g.save(); g.clip(); g.strokeStyle = c(SIDE[x.ar.side] || SIDE.c, 0.45); g.lineWidth = 1.5; g.beginPath();
            for (var hx = -M - H; hx < W + M; hx += 11) { g.moveTo(hx, H + M); g.lineTo(hx + H + 2 * M, -M); } g.stroke(); g.restore();
            /* the outline: rebuild the area's own path (the current path is the hatching) */
            g.beginPath(); x.pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
            g.strokeStyle = c(SIDE[x.ar.side] || SIDE.c, 0.7); g.lineWidth = 1.5; g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
            g.restore();
          });
          fronts.forEach(function (fr, i) {
            var f = fr.f, col = SIDE[f.side] || f.side || SIDE.e, pts = fr.a;
            if (fr.b) { var mk = frac(t, f.at, dur, [0.2, 0.7]); pts = fr.a.map(function (p, j) { return [GW.lerp(p[0], fr.b[j][0], mk), GW.lerp(p[1], fr.b[j][1], mk)]; }); drawFront(g, pts, 1, col, f.dir, f.w || 5); }
            else drawFront(g, pts, frac(t, f.at, dur, [0.05, 0.4]), col, f.dir, f.w || 5);
            if (f.label && frac(t, f.at, dur, [0.05, 0.4]) > 0.95) { var mp = pts[(pts.length * (f.lp || 0.5)) | 0]; g.font = "italic 600 21px " + GW.FONTS.text; g.textAlign = "left"; g.fillStyle = c(col); g.fillText(tLabel(f.label), mp[0] + 14, mp[1]); }
          });
          routes.forEach(function (x) {
            var k = frac(t, x.r.at, dur, [0.1, 0.8]); if (k <= 0) return;
            var n = Math.max(2, Math.round(x.pts.length * k)), sub = x.pts.slice(0, n), col = SIDE[x.r.side] || x.r.side || SIDE.c;
            g.strokeStyle = c(col, 0.9); g.lineWidth = 2.6; g.setLineDash(x.r.dash === false ? [] : [10, 7]);
            g.beginPath(); sub.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); g.setLineDash([]);
            var hd = sub[sub.length - 1], pv = sub[Math.max(0, sub.length - 3)];
            if (x.r.ship !== false) shipGlyph(g, hd, Math.atan2(hd[1] - pv[1], hd[0] - pv[0]), col);
            if (x.r.label && k > 0.98) { g.font = "italic 20px " + GW.FONTS.text; g.fillStyle = c(col); g.textAlign = "left"; g.fillText(tLabel(x.r.label), hd[0] + 16, hd[1] - 12); }
          });
          arrows.forEach(function (x) {
            var ar = x.ar, k = frac(t, ar.at, dur, [0.2, 0.6]);
            var head = drawArrow(g, x.a, x.b, k, SIDE[ar.side] || ar.side || SIDE.c, ar.w || 26, ar.bend);
            if (head && ar.label && k > 0.98) { g.font = "italic 700 22px " + GW.FONTS.text; g.textAlign = "center"; g.fillStyle = c(SIDE[ar.side] || SIDE.c); var m = [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2 - 26]; g.fillText(tLabel(ar.label), m[0], m[1]); }
          });
          (o.rings || []).forEach(function (r, i) { var p = resolvePt(F, r.at); if (p) drawRing(g, p, r.r || 34, frac(t, r.t ? [r.t, r.t + 0.06] : null, dur, [0.3, 0.36]), SIDE[r.side] || "#9e2b25", i + 3); });
          (o.pins || []).forEach(function (pn) {
            var p = resolvePt(F, pn.at); if (!p) return;
            var t0 = (pn.t || 0) * dur, k = GW.ease.out(GW.seg(t, t0, t0 + 700));
            drawPin(g, p, SIDE[pn.side] || pn.side || SIDE.e, k);
            if (pn.label && k > 0.9) { g.font = "700 18px " + GW.FONTS.type; g.textAlign = "left"; g.fillStyle = c("#1d1b16"); g.fillText(GW.upper(tLabel(pn.label)), p[0] + 24, p[1] - 22); }
          });
          (o.notes || []).forEach(function (nt) {
            var p = resolvePt(F, nt.at); if (!p) return;
            var k = GW.seg(t, (nt.t || 0) * dur, (nt.t || 0) * dur + 900); if (k <= 0) return;
            g.save(); g.globalAlpha = k; g.font = "18px " + GW.FONTS.type; var txt = tLabel(nt.text), wd = g.measureText(txt).width;
            g.translate(p[0] + (nt.dx || 20), p[1] + (nt.dy || -40)); g.rotate(nt.rot || -0.03);
            g.fillStyle = c("#efe5c8", 0.95); A.rect(g, -10, -18, wd + 20, 28); g.strokeStyle = c("#1d1b16", 0.5); g.lineWidth = 1; g.strokeRect(-10, -18, wd + 20, 28);
            g.fillStyle = c("#1d1b16"); g.textAlign = "left"; g.fillText(txt, 0, 1); g.restore();
          });
        } },
        { z: 0.8, draw: function (g, t) {
          if (!o.pointer) return;
          var tgt = null;
          arrows.forEach(function (x) { var k = frac(t, x.ar.at, dur, [0.2, 0.6]); if (k > 0 && k < 1.2) { var d = x.b; tgt = [x.a[0] + (d[0] - x.a[0]) * k, x.a[1] + (d[1] - x.a[1]) * k]; } });
          if (!tgt) return;
          var bx = Math.min(W + 100, tgt[0] + 420), by = H + 80, wob = Math.sin(t * 0.002) * 6;
          g.strokeStyle = c("#1d1b16", 0.28); g.lineWidth = 9; g.beginPath(); g.moveTo(bx + 30, by + 30); g.lineTo(tgt[0] + 24, tgt[1] + 30 + wob); g.stroke();
          g.strokeStyle = c("#2a1a10"); g.lineWidth = 7; g.beginPath(); g.moveTo(bx, by); g.lineTo(tgt[0] + wob, tgt[1]); g.stroke();
          g.strokeStyle = c("#c9a23a", 0.7); g.lineWidth = 2; g.beginPath(); g.moveTo(tgt[0] + wob, tgt[1]); g.lineTo(tgt[0] + wob + 20, tgt[1] + 14); g.stroke();
        } }
      ]
    };
    return set;
  };

  /* ================= public square: balcony / steps, crowd ================= */
  /* Close-up palace facade: rusticated ground floor, columned upper storeys, cornice with statues. */
  function facade(g, P, f) {
    var R = GW.rng(f.seed || 5), wall = f.col, dark = mix(wall, P.ink, 0.55), lite = mix(wall, P.light, 0.22);
    var top = f.base - f.h, gf = f.h * 0.3, bay = f.bay || 92;
    g.fillStyle = vgrad(g, top, f.base, c(mix(wall, P.light, 0.08)), c(mix(wall, P.ink, 0.25))); A.rect(g, f.x0, top, f.x1 - f.x0, f.h);
    g.strokeStyle = c(dark, 0.45); g.lineWidth = 2;
    for (var y = f.base - gf; y < f.base; y += 20) { g.beginPath(); g.moveTo(f.x0, y); g.lineTo(f.x1, y); g.stroke(); }
    g.fillStyle = c(dark); A.rect(g, f.x0, f.base - gf - 12, f.x1 - f.x0, 12); A.rect(g, f.x0, top + 40, f.x1 - f.x0, 10);
    g.fillStyle = c(lite, 0.6); A.rect(g, f.x0, f.base - gf - 14, f.x1 - f.x0, 2);
    var fh = (f.h - gf - 60) / 2;
    for (var x = f.x0 + bay / 2; x < f.x1 - bay / 3; x += bay) {
      var skip = f.skip && Math.abs(x - f.skip[0]) < f.skip[1];
      /* paired columns between bays */
      g.fillStyle = c(mix(lite, wall, 0.3)); A.rect(g, x - bay / 2 + 2, top + 50, 9, f.h - gf - 62); A.rect(g, x - bay / 2 + 14, top + 50, 9, f.h - gf - 62);
      g.fillStyle = c(dark, 0.5); A.rect(g, x - bay / 2 + 10, top + 50, 3, f.h - gf - 62);
      if (skip) continue;
      /* ground floor arch */
      g.fillStyle = c(mix(P.ink, wall, 0.2));
      g.beginPath(); g.moveTo(x - 18, f.base - 12); g.lineTo(x - 18, f.base - gf + 40); g.arc(x, f.base - gf + 40, 18, Math.PI, 0); g.lineTo(x + 18, f.base - 12); g.fill();
      for (var fl = 0; fl < 2; fl++) {
        var wy = top + 60 + fl * fh + 22, wh = fh - 50, lit = R() < (f.lit == null ? 0.22 : f.lit);
        g.fillStyle = lit ? c(P.light, 0.55 + R() * 0.3) : c(mix(P.ink, wall, 0.25));
        if (fl === 0) { g.beginPath(); g.moveTo(x - 16, wy + wh); g.lineTo(x - 16, wy + 16); g.arc(x, wy + 16, 16, Math.PI, 0); g.lineTo(x + 16, wy + wh); g.fill(); }
        else A.rect(g, x - 15, wy + 6, 30, wh - 6);
        if (lit) A.glow(g, x, wy + wh / 2, 50, P.glow, 0.25);
        g.fillStyle = c(dark); A.poly(g, [x - 24, wy - 2, x, wy - 16, x + 24, wy - 2]);
        g.fillStyle = c(lite, 0.5); A.rect(g, x - 22, wy + wh, 44, 3);
      }
    }
    /* cornice, balustrade, statues */
    g.fillStyle = c(dark); A.rect(g, f.x0 - 8, top - 6, f.x1 - f.x0 + 16, 22);
    g.fillStyle = c(lite, 0.5); A.rect(g, f.x0 - 8, top + 16, f.x1 - f.x0 + 16, 2);
    g.fillStyle = c(mix(wall, P.ink, 0.35));
    A.rect(g, f.x0, top - 34, f.x1 - f.x0, 6); for (var bx = f.x0; bx < f.x1; bx += 12) A.rect(g, bx, top - 28, 5, 22);
    if (f.statues !== false) for (var sx = f.x0 + bay / 2; sx < f.x1; sx += bay) {
      g.fillStyle = c(mix(P.far, P.ink, 0.5));
      A.rect(g, sx - 7, top - 44, 14, 12); g.beginPath(); g.ellipse(sx, top - 62, 7, 18, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(sx, top - 84, 6, 0, TAU); g.fill();
    }
  }
  SETS.square = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), bld = o.building || "palace", cr = o.crowd || {}, fb = 720;
    var bal = o.balcony || (o.steps ? [800, 600] : [800, 430]);
    var cheer = cr.cheer != null ? cr.cheer * S.dur : null;
    return {
      light: o.light || [bal[0] + 260, 140], ground: 850, fig: 0.9,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: 600, seed: S.seed, clouds: 8, cel: o.cel }); } },
        { z: 0.3, paint: function (g) { if (o.city) A.city(g, o.city, 640, c(mix(P.far, P.sky[2], 0.35)), S.seed); A.haze(g, 620, 90, P.fog, 0.3); } },
        { z: 0.45, paint: function (g) {
          var wall = mix(mix(P.mid, P.far, 0.5), o.tint || "#7a4a36", o.tint ? 0.35 : 0.15);
          if (bld === "mosque") {
            g.fillStyle = c(mix(wall, P.far, 0.2)); B.mosque(g, 800, fb - 150, 1.6, 2);
            g.fillStyle = c(mix(wall, P.ink, 0.1)); A.rect(g, 60, fb - 200, 1480, 200);
            for (var ax = 90; ax < 1500; ax += 118) { if (Math.abs(ax + 40 - 800) < 150) continue; g.fillStyle = c(mix(P.ink, wall, 0.2)); g.beginPath(); g.moveTo(ax, fb); g.lineTo(ax, fb - 110); g.arc(ax + 40, fb - 110, 40, Math.PI, 0); g.lineTo(ax + 80, fb); g.fill(); g.fillStyle = c(mix(wall, P.light, 0.2), 0.5); A.rect(g, ax - 6, fb - 200, 4, 200); }
            g.fillStyle = c(mix(wall, P.light, 0.05)); A.rect(g, 660, fb - 330, 280, 330);
            g.fillStyle = c(mix(P.ink, wall, 0.2)); g.beginPath(); g.moveTo(710, fb); g.lineTo(710, fb - 170); g.arc(800, fb - 170, 90, Math.PI, 0); g.lineTo(890, fb); g.fill();
            g.fillStyle = c(P.glow, 0.25); g.beginPath(); g.moveTo(720, fb); g.lineTo(720, fb - 165); g.arc(800, fb - 165, 80, Math.PI, 0); g.lineTo(880, fb); g.fill();
          } else if (bld === "townhall" || bld === "moorish") {
            g.fillStyle = c(mix(mix(P.far, P.sky[2], 0.3), P.ink, 0.15)); B.houses(g, -M, W + M, fb, S.seed, "mixed", 260, 340);
            facade(g, P, { x0: 380, x1: 1220, base: fb, h: 440, col: bld === "moorish" ? mix(wall, "#b08a5a", 0.3) : wall, bay: 105, seed: S.seed, skip: o.steps ? null : [bal[0], 70], statues: false, lit: o.lit });
            if (bld === "moorish") { for (var st = 0; st < 10; st++) { g.fillStyle = c(mix("#7a3a26", P.ink, 0.35), 0.55); A.rect(g, 380, fb - 440 + 60 + st * 36, 840, 7); } g.fillStyle = c(wall); B.dome(g, 800, fb - 440, 70, 40); }
            else { g.fillStyle = c(mix(wall, P.ink, 0.1)); B.clocktower(g, 760, fb - 440, 80, 260); }
          } else {
            facade(g, P, { x0: -M, x1: W + M, base: fb, h: o.h || 470, col: wall, bay: 96, seed: S.seed, skip: o.steps ? null : [bal[0], 110], lit: o.lit });
            if (bld === "palace") { g.fillStyle = c(mix(wall, P.ink, 0.15)); B.dome(g, 800, fb - (o.h || 470) - 34, 120, 70, 40); }
          }
          if (o.banners) o.banners.forEach(function (bn, i) { banner(g, 160 + i * 330, fb - 420, 70, 200, flagCols(bn).map(function (q) { return c(mix(q, P.ink, 0.35)); }), 0); });
          if (o.steps) { g.fillStyle = c(mix(wall, P.ink, 0.3)); for (var sp = 0; sp < 6; sp++) { A.rect(g, bal[0] - 260 + sp * 16, bal[1] + 24 + sp * 16, 520 - sp * 32, 16); } g.fillStyle = c(P.rim, 0.14); A.rect(g, bal[0] - 260, bal[1] + 24, 520, 2); }
          else {
            g.fillStyle = c(mix(P.ink, P.mid, 0.25));
            g.beginPath(); g.moveTo(bal[0] - 80, bal[1]); g.lineTo(bal[0] - 80, bal[1] - 150); g.arc(bal[0], bal[1] - 150, 80, Math.PI, 0); g.lineTo(bal[0] + 80, bal[1]); g.fill();
            g.fillStyle = vgrad(g, bal[1] - 220, bal[1], c(mix(P.glow, P.ink, 0.45)), c(mix(P.glow, P.ink, 0.8)));
            g.beginPath(); g.moveTo(bal[0] - 64, bal[1]); g.lineTo(bal[0] - 64, bal[1] - 150); g.arc(bal[0], bal[1] - 150, 64, Math.PI, 0); g.lineTo(bal[0] + 64, bal[1]); g.fill();
            g.strokeStyle = c(P.ink, 0.8); g.lineWidth = 4; g.beginPath(); g.moveTo(bal[0], bal[1]); g.lineTo(bal[0], bal[1] - 214); g.stroke();
            g.fillStyle = c(mix(P.far, P.ink, 0.35)); A.poly(g, [bal[0] - 120, bal[1] - 236, bal[0], bal[1] - 290, bal[0] + 120, bal[1] - 236]); A.rect(g, bal[0] - 124, bal[1] - 238, 248, 10);
          }
          g.fillStyle = vgrad(g, fb, H + M, c(mix(P.mid, P.ink, 0.35)), c(P.ink)); A.rect(g, -M, fb, W + 2 * M, H + M - fb);
          if (bld === "winter" && o.column !== false) {
            g.fillStyle = c(mix(P.far, P.ink, 0.45)); A.rect(g, 1255, fb - 20, 50, 40); A.rect(g, 1266, fb - 430, 28, 420); A.rect(g, 1258, fb - 440, 44, 14);
            g.beginPath(); g.arc(1280, fb - 470, 14, 0, TAU); g.fill(); A.poly(g, [1262, fb - 460, 1280, fb - 510, 1298, fb - 460]);
          }
        } },
        { z: 0.47, paint: function (g) {
          if (o.steps) return;
          g.fillStyle = c(mix(P.ink, P.mid, 0.35));
          A.rect(g, bal[0] - 170, bal[1] - 4, 340, 16); A.rect(g, bal[0] - 170, bal[1] + 50, 340, 12);
          for (var x = bal[0] - 166; x < bal[0] + 170; x += 22) { g.beginPath(); g.ellipse(x + 6, bal[1] + 31, 6, 18, 0, 0, TAU); g.fill(); }
          A.poly(g, [bal[0] - 170, bal[1] + 62, bal[0] + 170, bal[1] + 62, bal[0] + 120, bal[1] + 118, bal[0] - 120, bal[1] + 118]);
          g.fillStyle = c(P.rim, 0.22); A.rect(g, bal[0] - 170, bal[1] - 4, 340, 2);
          if (o.drape) { var fc = flagCols(o.drape); for (var i = 0; i < fc.length; i++) { g.fillStyle = c(mix(fc[i], P.ink, 0.35)); A.rect(g, bal[0] - 110 + i * (220 / fc.length), bal[1] + 12, 220 / fc.length, 44); } }
        } },
        { z: 1.34, res: 0.5, blur: 6, paint: function (g) {
          g.fillStyle = c(P.ink);
          for (var i = 0; i < 8; i++) { var x = -40 + i * 230 + R() * 60, r = 64 + R() * 24; g.beginPath(); g.arc(x, H + 20 - R() * 30, r, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x, H + 110, r * 1.7, 100, 0, 0, TAU); g.fill(); }
        } }
      ],
      dyn: [
        { z: 0.46, draw: function (g, t) { if (o.flicker) { for (var i = 0; i < 4; i++) A.glow(g, 200 + i * 400, fb - 30, 160 * flicker(t, i), "#ff9a50", 0.35, "lighter"); } } },
        { z: 0.6, draw: function (g, t) { var ch = S.cheerT != null ? S.cheerT : cheer; ACT.drawCrowd(g, { x0: -M, x1: W + M, y: fb + 34, rows: 1, s: 0.72, gap: 34, seed: S.seed + 1, hats: cr.hats, cheerT: ch, raised: cr.raised, flags: cr.flags, col: cr.col }, t, S); } },
        { z: 0.78, draw: function (g, t) { var ch = S.cheerT != null ? S.cheerT : cheer; ACT.drawCrowd(g, { x0: -M, x1: W + M, y: fb + 92, rows: 2, s: 0.98, gap: 44, dy: 46, seed: S.seed + 2, hats: cr.hats, cheerT: ch, raised: cr.raised, col: cr.col }, t, S); } },
        { z: 1.1, draw: function (g, t) { var ch = S.cheerT != null ? S.cheerT : cheer; ACT.drawCrowd(g, { x0: -M, x1: W + M, y: 812, rows: 1, s: 1.6, gap: 74, seed: S.seed + 3, hats: cr.hats, cheerT: ch, raised: cr.raised, col: cr.col }, t, S); } }
      ]
    };
  };
})();
