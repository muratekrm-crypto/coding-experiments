/* The Great War — film engine · painting kit
   Moods (silent-film tinting x "dark deco"), skies, terrain, architecture, landmarks, ground props.
   Painters draw in frame units (1600x900); layer canvases carry a margin M on every side. */
(function () {
  "use strict";
  var GW = window.GW, W = GW.W, H = GW.H;
  var A = (GW.A = {});
  var M = (A.M = 140);

  /* ---------- moods ---------- */
  A.MOODS = {
    night:  { sky: ["#03050a", "#0b1524", "#23384f"], ink: "#04060a", far: "#1a2a3c", mid: "#0c1520", rim: "#bcd2ee", glow: "#8fb2dc", light: "#e2ebf6", tint: "#3e6390", fog: "#243a52", sea: ["#0a1624", "#02050a"], moon: 1 },
    dusk:   { sky: ["#0a0406", "#3a0e0b", "#b8431c"], ink: "#0a0405", far: "#3b1711", mid: "#1c0a08", rim: "#ffb070", glow: "#ff8a3c", light: "#ffd6a6", tint: "#b04a28", fog: "#5a2418", sea: ["#2a0e0a", "#070203"], sun: 1 },
    dawn:   { sky: ["#0c0a13", "#3a1f2f", "#c67a4b"], ink: "#0a0608", far: "#3c2534", mid: "#1c1018", rim: "#ffcb92", glow: "#f2a462", light: "#ffe3bd", tint: "#b27449", fog: "#5c3b40", sea: ["#231824", "#07050a"], sun: 1 },
    day:    { sky: ["#2e2c26", "#6b6558", "#b6ad94"], ink: "#16140f", far: "#6f695b", mid: "#3a362d", rim: "#f4e8ca", glow: "#e7d7ae", light: "#f7eed6", tint: "#a98b5d", fog: "#8d8672", sea: ["#3d3d36", "#1a1a16"], sun: 1, soft: 1 },
    fire:   { sky: ["#0b0403", "#45140a", "#d85c1f"], ink: "#0b0403", far: "#4c1d0e", mid: "#220b06", rim: "#ffb462", glow: "#ff7b30", light: "#ffd392", tint: "#c2522b", fog: "#6a2a14", sea: ["#2e0e06", "#080302"] },
    gas:    { sky: ["#0d1007", "#2c3612", "#7d8b37"], ink: "#0a0c05", far: "#3b4519", mid: "#1b200b", rim: "#dde68c", glow: "#b7c35b", light: "#eff3b2", tint: "#8a9a3f", fog: "#6a7a30", sea: ["#1a1f0c", "#050603"] },
    snow:   { sky: ["#0e131b", "#3a4656", "#909fae"], ink: "#0a0d12", far: "#5f6c7b", mid: "#2b3440", rim: "#ecf3fa", glow: "#c9d7e7", light: "#f5f9fd", tint: "#8aa0b8", fog: "#a8b6c4", sea: ["#2a3440", "#0a0e14"], moon: 1, soft: 1 },
    desert: { sky: ["#1f140b", "#78491c", "#e3a557"], ink: "#140b05", far: "#8b5b2b", mid: "#3f2710", rim: "#ffd996", glow: "#f8c172", light: "#fff1cd", tint: "#c89149", fog: "#b98a4c", sea: ["#2c2418", "#0d0a06"], sun: 1 },
    storm:  { sky: ["#090b0c", "#242b2e", "#50595b"], ink: "#07090a", far: "#394144", mid: "#1a1f21", rim: "#cad6da", glow: "#9baaae", light: "#e1e8ea", tint: "#6b7b81", fog: "#58666b", sea: ["#161c1e", "#050707"] },
    amber:  { sky: ["#140c06", "#3a2412", "#7a5226"], ink: "#0c0704", far: "#4a3018", mid: "#22160b", rim: "#ffcf8a", glow: "#f5b060", light: "#ffe6b8", tint: "#c08a48", fog: "#6a4a2a", sea: ["#2a1c10", "#0a0704"] }
  };
  A.mood = function (m) { return A.MOODS[m] || A.MOODS.night; };

  /* ---------- small helpers ---------- */
  A.rect = function (g, x, y, w, h) { g.beginPath(); g.rect(x, y, w, h); g.fill(); };
  A.poly = function (g, pts) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fill();
  };
  A.glow = function (g, x, y, r, col, a, mode) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, GW.css(col, a));
    gr.addColorStop(0.35, GW.css(col, a * 0.42));
    gr.addColorStop(1, GW.css(col, 0));
    var o = g.globalCompositeOperation;
    if (mode) g.globalCompositeOperation = mode;
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.globalCompositeOperation = o;
  };
  A.beam = function (g, x, y, ang, len, spread, col, a) {
    var x1 = x + Math.cos(ang - spread) * len, y1 = y + Math.sin(ang - spread) * len;
    var x2 = x + Math.cos(ang + spread) * len, y2 = y + Math.sin(ang + spread) * len;
    var gr = g.createLinearGradient(x, y, (x1 + x2) / 2, (y1 + y2) / 2);
    gr.addColorStop(0, GW.css(col, a));
    gr.addColorStop(1, GW.css(col, 0));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill();
  };
  /* Rough (brushed) closed or open polygon path — does not fill. */
  A.rough = function (g, pts, amp, seed, closed) {
    var n = GW.noise(seed || 7), out = [], L = pts.length, segs = closed ? L : L - 1;
    for (var i = 0; i < segs; i++) {
      var a = pts[i], b = pts[(i + 1) % L], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
      var k = Math.max(1, Math.round(len / 12)), nx = -dy / len, ny = dx / len;
      for (var j = 0; j < k; j++) {
        var t = j / k, x = a[0] + dx * t, y = a[1] + dy * t;
        var d = (n(x * 0.021, y * 0.021) - 0.5) * 2 * amp + (n(x * 0.12 + 9, y * 0.12) - 0.5) * amp * 0.6;
        out.push([x + nx * d, y + ny * d]);
      }
    }
    if (!closed) out.push(pts[L - 1]);
    g.beginPath(); g.moveTo(out[0][0], out[0][1]);
    for (var m = 1; m < out.length; m++) g.lineTo(out[m][0], out[m][1]);
    if (closed) g.closePath();
  };
  /* Painterly mottling confined to what is already painted on the layer. */
  A.mottle = function (g, col, a, seed, count, size) {
    var T = GW.tex(), R = GW.rng(seed || 3), c = GW.tinted(T.cloud[(seed || 0) % 3], col, "mot" + ((seed || 0) % 3));
    g.save();
    g.globalCompositeOperation = "source-atop";
    for (var i = 0; i < (count || 26); i++) {
      var s = (size || 380) * (0.5 + R());
      g.globalAlpha = a * (0.4 + R() * 0.6);
      g.drawImage(c, -M + R() * (W + 2 * M) - s / 2, -M + R() * (H + 2 * M) - s / 3, s, s * 0.62);
    }
    g.restore();
  };
  A.haze = function (g, y, h, col, a) {
    var gr = g.createLinearGradient(0, y - h, 0, y + h);
    gr.addColorStop(0, GW.css(col, 0));
    gr.addColorStop(0.5, GW.css(col, a));
    gr.addColorStop(1, GW.css(col, 0));
    g.fillStyle = gr;
    g.fillRect(-M, y - h, W + 2 * M, h * 2);
  };

  /* ---------- sky ---------- */
  A.sky = function (g, P, o) {
    o = o || {};
    var hz = o.horizon || 600, R = GW.rng(o.seed || 11);
    var gr = g.createLinearGradient(0, -M, 0, hz + 60);
    gr.addColorStop(0, P.sky[0]);
    gr.addColorStop(0.55, P.sky[1]);
    gr.addColorStop(1, P.sky[2]);
    g.fillStyle = gr;
    g.fillRect(-M, -M, W + 2 * M, H + 2 * M);
    A.haze(g, hz, 150, P.glow, 0.28);
    if (o.stars !== false && (P.moon || o.stars)) {
      for (var i = 0; i < 90; i++) {
        var sx = -M + R() * (W + 2 * M), sy = -M + R() * (hz * 0.7 + M);
        g.fillStyle = GW.css(P.light, 0.25 + R() * 0.5);
        g.fillRect(sx, sy, R() < 0.9 ? 1.4 : 2.4, R() < 0.9 ? 1.4 : 2.4);
      }
    }
    var cel = o.cel !== undefined ? o.cel : (P.moon ? [1180, 190, 58] : P.sun ? [1110, hz - 90, 86] : null);
    if (cel) {
      A.glow(g, cel[0], cel[1], cel[2] * 5.2, P.glow, 0.34);
      A.glow(g, cel[0], cel[1], cel[2] * 2.1, P.light, 0.4);
      g.fillStyle = GW.css(P.light, P.moon ? 0.92 : 0.86);
      g.beginPath(); g.arc(cel[0], cel[1], cel[2], 0, GW.TAU); g.fill();
      if (P.moon) { g.fillStyle = GW.css(P.sky[1], 0.2); g.beginPath(); g.arc(cel[0] + cel[2] * 0.3, cel[1] - cel[2] * 0.12, cel[2] * 0.92, 0, GW.TAU); g.fill(); }
    }
    /* painted cloud banks */
    var T = GW.tex(), cc = GW.tinted(T.cloud[1], P.far, "skyc"), cl = GW.tinted(T.cloud[2], P.glow, "skyg");
    var n = o.clouds == null ? 9 : o.clouds;
    for (var k = 0; k < n; k++) {
      var cw = 380 + R() * 620, ch = cw * (0.2 + R() * 0.16), cx = -M + R() * (W + 2 * M), cy = 60 + R() * (hz - 180);
      g.globalAlpha = 0.35 + R() * 0.4;
      g.drawImage(cc, cx - cw / 2, cy - ch / 2, cw, ch);
      g.globalAlpha = 0.16 + R() * 0.18;
      g.drawImage(cl, cx - cw / 2, cy - ch / 2 + ch * 0.18, cw, ch * 0.8);
    }
    g.globalAlpha = 1;
    return cel;
  };

  /* ---------- terrain ---------- */
  A.ridge = function (g, o) {
    var n = GW.noise(o.seed || 5), step = 6;
    g.beginPath(); g.moveTo(-M, H + M);
    for (var x = -M; x <= W + M; x += step) {
      var v = GW.fbm(n, x * (o.freq || 0.004), (o.seed || 5) * 0.37, o.oct || 5);
      var y = o.y - (o.amp || 60) * v - (o.tilt || 0) * (x - W / 2) / W;
      if (o.peaks) y -= Math.pow(Math.max(0, v - 0.45), 1.6) * o.peaks;
      g.lineTo(x, y);
    }
    g.lineTo(W + M, H + M); g.closePath();
    g.fillStyle = o.col; g.fill();
  };
  A.snowcaps = function (g, o) { // light on ridge tops: redraw ridge shifted & clipped
    g.save();
    A.ridgePath(g, o);
    g.clip();
    g.fillStyle = GW.css(o.snow, o.a || 0.5);
    var n = GW.noise(o.seed || 5);
    g.beginPath(); g.moveTo(-M, -M);
    for (var x = -M; x <= W + M; x += 6) {
      var v = GW.fbm(n, x * (o.freq || 0.004), (o.seed || 5) * 0.37, o.oct || 5);
      var y = o.y - (o.amp || 60) * v - (o.tilt || 0) * (x - W / 2) / W;
      if (o.peaks) y -= Math.pow(Math.max(0, v - 0.45), 1.6) * o.peaks;
      g.lineTo(x, y + 26 + 14 * Math.sin(x * 0.05));
    }
    g.lineTo(W + M, -M); g.closePath(); g.fill();
    g.restore();
  };
  A.ridgePath = function (g, o) {
    var n = GW.noise(o.seed || 5);
    g.beginPath(); g.moveTo(-M, H + M);
    for (var x = -M; x <= W + M; x += 6) {
      var v = GW.fbm(n, x * (o.freq || 0.004), (o.seed || 5) * 0.37, o.oct || 5);
      var y = o.y - (o.amp || 60) * v - (o.tilt || 0) * (x - W / 2) / W;
      if (o.peaks) y -= Math.pow(Math.max(0, v - 0.45), 1.6) * o.peaks;
      g.lineTo(x, y);
    }
    g.lineTo(W + M, H + M); g.closePath();
  };
  A.ground = function (g, y, col, seed, amp) {
    A.ridge(g, { y: y, amp: amp || 16, freq: 0.003, seed: seed || 3, col: col, oct: 3 });
  };

  /* ---------- architecture primitives (fill with current fillStyle) ---------- */
  var B = (A.B = {});
  B.block = function (g, x, base, w, h) { A.rect(g, x, base - h, w, h); };
  B.gable = function (g, x, base, w, h, rh) { A.poly(g, [x, base, x, base - h, x + w / 2, base - h - rh, x + w, base - h, x + w, base]); };
  B.stepGable = function (g, x, base, w, h) {
    var s = w / 7, pts = [x, base, x, base - h];
    for (var i = 0; i < 3; i++) { pts.push(x + s * i, base - h - s * (i + 1) * 0.9, x + s * (i + 1), base - h - s * (i + 1) * 0.9); }
    pts.push(x + s * 3, base - h - s * 4 * 0.9, x + s * 4, base - h - s * 4 * 0.9);
    for (i = 3; i > 0; i--) { pts.push(x + w - s * i, base - h - s * i * 0.9, x + w - s * (i - 1), base - h - s * i * 0.9); }
    pts.push(x + w, base - h, x + w, base);
    A.poly(g, pts);
  };
  B.mansard = function (g, x, base, w, h) { A.poly(g, [x, base, x, base - h, x + 10, base - h - 30, x + w - 10, base - h - 30, x + w, base - h, x + w, base]); };
  B.dome = function (g, cx, base, r, drum, lantern) {
    drum = drum || 0;
    if (drum) A.rect(g, cx - r * 0.86, base - drum, r * 1.72, drum);
    g.beginPath(); g.ellipse(cx, base - drum, r, r * 0.95, 0, Math.PI, 0); g.fill();
    if (lantern) { A.rect(g, cx - 4, base - drum - r * 0.95 - lantern, 8, lantern + 2); g.beginPath(); g.arc(cx, base - drum - r * 0.95 - lantern, 5, 0, GW.TAU); g.fill(); }
  };
  B.onion = function (g, cx, base, r, drum) {
    A.rect(g, cx - r * 0.7, base - drum, r * 1.4, drum);
    var y = base - drum;
    g.beginPath(); g.moveTo(cx - r * 0.7, y);
    g.bezierCurveTo(cx - r * 1.35, y - r * 0.6, cx - r * 0.5, y - r * 1.2, cx, y - r * 1.9);
    g.bezierCurveTo(cx + r * 0.5, y - r * 1.2, cx + r * 1.35, y - r * 0.6, cx + r * 0.7, y);
    g.closePath(); g.fill();
    A.rect(g, cx - 1.5, y - r * 2.4, 3, r * 0.6);
    A.rect(g, cx - r * 0.25, y - r * 2.2, r * 0.5, 2.5);
  };
  B.spire = function (g, x, base, w, h, sh) {
    A.rect(g, x, base - h, w, h);
    A.poly(g, [x - 2, base - h, x + w / 2, base - h - sh, x + w + 2, base - h]);
  };
  B.minaret = function (g, x, base, h, w) {
    w = w || 13;
    A.poly(g, [x - w / 2, base, x - w / 2 + 1.5, base - h, x + w / 2 - 1.5, base - h, x + w / 2, base]);
    A.rect(g, x - w * 0.95, base - h * 0.64, w * 1.9, 5);
    A.rect(g, x - w * 0.8, base - h * 0.64 - 9, w * 1.6, 2);
    A.rect(g, x - w * 0.9, base - h * 0.86, w * 1.8, 4);
    A.poly(g, [x - w / 2 + 1, base - h, x, base - h - h * 0.24, x + w / 2 - 1, base - h]);
    A.rect(g, x - 1, base - h - h * 0.24 - 10, 2, 10);
  };
  B.mosque = function (g, cx, base, s, mins) {
    A.rect(g, cx - 150 * s, base - 70 * s, 300 * s, 70 * s);
    B.dome(g, cx - 92 * s, base - 70 * s, 34 * s, 10 * s);
    B.dome(g, cx + 92 * s, base - 70 * s, 34 * s, 10 * s);
    B.dome(g, cx, base - 70 * s, 84 * s, 34 * s, 12 * s);
    B.dome(g, cx - 52 * s, base - 70 * s, 40 * s, 18 * s);
    B.dome(g, cx + 52 * s, base - 70 * s, 40 * s, 18 * s);
    var m = mins || 4, pos = m >= 6 ? [-185, -160, -128, 128, 160, 185] : m === 2 ? [-168, 168] : [-176, -140, 140, 176];
    for (var i = 0; i < pos.length; i++) B.minaret(g, cx + pos[i] * s, base, 250 * s * (Math.abs(pos[i]) > 170 ? 1 : 0.9), 13 * s);
  };
  B.hagia = function (g, cx, base, s) {
    A.rect(g, cx - 130 * s, base - 80 * s, 260 * s, 80 * s);
    A.poly(g, [cx - 130 * s, base - 80 * s, cx - 100 * s, base - 120 * s, cx + 100 * s, base - 120 * s, cx + 130 * s, base - 80 * s]);
    B.dome(g, cx, base - 120 * s, 76 * s, 22 * s);
    B.dome(g, cx - 70 * s, base - 116 * s, 32 * s, 4 * s);
    B.dome(g, cx + 70 * s, base - 116 * s, 32 * s, 4 * s);
    [-150, -118, 118, 150].forEach(function (p) { B.minaret(g, cx + p * s, base, 205 * s, 12 * s); });
  };
  B.galata = function (g, x, base, s) {
    A.rect(g, x - 20 * s, base - 150 * s, 40 * s, 150 * s);
    A.rect(g, x - 24 * s, base - 158 * s, 48 * s, 10 * s);
    A.poly(g, [x - 22 * s, base - 158 * s, x, base - 205 * s, x + 22 * s, base - 158 * s]);
  };
  B.cypress = function (g, x, base, h) {
    g.beginPath(); g.moveTo(x, base - h);
    g.quadraticCurveTo(x + h * 0.13, base - h * 0.45, x + h * 0.05, base);
    g.lineTo(x - h * 0.05, base);
    g.quadraticCurveTo(x - h * 0.13, base - h * 0.45, x, base - h);
    g.fill();
  };
  B.poplar = function (g, x, base, h) { g.beginPath(); g.ellipse(x, base - h * 0.55, h * 0.09, h * 0.5, 0, 0, GW.TAU); g.fill(); A.rect(g, x - 2, base - h * 0.1, 4, h * 0.1); };
  B.oak = function (g, x, base, h, seed) {
    var R = GW.rng(seed || x);
    A.rect(g, x - 4, base - h * 0.45, 8, h * 0.45);
    for (var i = 0; i < 7; i++) { g.beginPath(); g.arc(x + (R() - 0.5) * h * 0.55, base - h * 0.62 - R() * h * 0.3, h * (0.16 + R() * 0.12), 0, GW.TAU); g.fill(); }
  };
  B.palm = function (g, x, base, h, lean) {
    lean = lean || 0.12;
    var tx = x + h * lean, ty = base - h;
    g.beginPath(); g.moveTo(x - 5, base); g.quadraticCurveTo(x + h * lean * 0.2, base - h * 0.55, tx - 3, ty); g.lineTo(tx + 3, ty); g.quadraticCurveTo(x + h * lean * 0.3 + 5, base - h * 0.55, x + 5, base); g.fill();
    for (var i = 0; i < 8; i++) {
      var a = -Math.PI + i * Math.PI / 7 + 0.1, L = h * (0.32 + (i % 2) * 0.08);
      var ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 + L * 0.35;
      g.beginPath(); g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.6 - 6, ex, ey);
      g.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.6 + 4, tx, ty + 4);
      g.fill();
    }
  };
  B.deadTree = function (g, x, base, h, seed) {
    var R = GW.rng(seed || x | 0);
    g.beginPath(); g.moveTo(x - 7, base); g.lineTo(x - 2, base - h); g.lineTo(x + 3, base - h * 0.96); g.lineTo(x + 7, base); g.fill();
    for (var i = 0; i < 4; i++) {
      var by = base - h * (0.35 + R() * 0.55), dir = R() < 0.5 ? -1 : 1, L = h * (0.18 + R() * 0.2);
      g.beginPath(); g.moveTo(x, by); g.lineTo(x + dir * L, by - L * (0.4 + R() * 0.5)); g.lineTo(x + dir * L * 0.9, by - L * 0.3); g.lineTo(x, by + 5); g.fill();
    }
  };
  B.eiffel = function (g, cx, base, h) {
    var w = h * 0.36;
    g.beginPath();
    g.moveTo(cx - w / 2, base);
    g.quadraticCurveTo(cx - w * 0.18, base - h * 0.35, cx - w * 0.05, base - h * 0.72);
    g.lineTo(cx - 2, base - h); g.lineTo(cx + 2, base - h); g.lineTo(cx + w * 0.05, base - h * 0.72);
    g.quadraticCurveTo(cx + w * 0.18, base - h * 0.35, cx + w / 2, base);
    g.lineTo(cx + w * 0.28, base);
    g.quadraticCurveTo(cx, base - h * 0.2, cx - w * 0.28, base);
    g.closePath(); g.fill();
    A.rect(g, cx - w * 0.3, base - h * 0.28, w * 0.6, 5);
    A.rect(g, cx - w * 0.16, base - h * 0.55, w * 0.32, 4);
    A.rect(g, cx - 1, base - h - 18, 2, 18);
  };
  B.clocktower = function (g, x, base, w, h) {
    A.rect(g, x, base - h, w, h);
    A.rect(g, x - 3, base - h - w * 0.9, w + 6, w * 0.9);
    A.poly(g, [x - 4, base - h - w * 0.9, x + w / 2, base - h - w * 3.1, x + w + 4, base - h - w * 0.9]);
    return [x + w / 2, base - h - w * 0.45, w * 0.3];
  };
  B.parliament = function (g, x, base, w, h) {
    A.rect(g, x, base - h, w, h);
    for (var i = 0; i <= w; i += 26) { A.rect(g, x + i - 2, base - h - 16, 4, 16); A.poly(g, [x + i - 3, base - h - 16, x + i, base - h - 26, x + i + 3, base - h - 16]); }
  };
  B.capitol = function (g, cx, base, s) {
    A.rect(g, cx - 220 * s, base - 60 * s, 440 * s, 60 * s);
    A.rect(g, cx - 70 * s, base - 90 * s, 140 * s, 30 * s);
    A.rect(g, cx - 56 * s, base - 150 * s, 112 * s, 60 * s);
    B.dome(g, cx, base - 150 * s, 58 * s, 12 * s, 26 * s);
  };
  B.obelisk = function (g, x, base, h) { A.poly(g, [x - 10, base, x - 7, base - h, x, base - h - 14, x + 7, base - h, x + 10, base]); };
  B.brandenburg = function (g, cx, base, s) {
    A.rect(g, cx - 110 * s, base - 16 * s, 220 * s, 16 * s);
    for (var i = 0; i < 6; i++) A.rect(g, cx - 104 * s + i * 40 * s, base - 110 * s, 12 * s, 96 * s);
    A.rect(g, cx - 116 * s, base - 132 * s, 232 * s, 24 * s);
    A.rect(g, cx - 40 * s, base - 150 * s, 80 * s, 20 * s);
    g.beginPath(); g.ellipse(cx, base - 164 * s, 26 * s, 16 * s, 0, 0, GW.TAU); g.fill();
  };
  B.reichstag = function (g, cx, base, s) {
    A.rect(g, cx - 200 * s, base - 110 * s, 400 * s, 110 * s);
    [-200, 160].forEach(function (p) { A.rect(g, cx + p * s, base - 150 * s, 40 * s, 150 * s); });
    A.poly(g, [cx - 60 * s, base - 110 * s, cx, base - 140 * s, cx + 60 * s, base - 110 * s]);
    B.dome(g, cx, base - 130 * s, 50 * s, 30 * s, 16 * s);
  };
  B.gothic = function (g, cx, base, s, broken) {
    A.rect(g, cx - 120 * s, base - 150 * s, 240 * s, 150 * s);
    A.poly(g, [cx - 120 * s, base - 150 * s, cx, base - 230 * s, cx + 120 * s, base - 150 * s]);
    [-95, 95].forEach(function (p, i) {
      var th = broken && i ? 250 : 330;
      A.rect(g, cx + p * s - 32 * s, base - th * s, 64 * s, th * s);
      if (!broken) A.poly(g, [cx + p * s - 34 * s, base - th * s, cx + p * s, base - (th + 120) * s, cx + p * s + 34 * s, base - th * s]);
      else A.poly(g, [cx + p * s - 32 * s, base - th * s, cx + p * s - 10 * s, base - (th + 30) * s, cx + p * s + 8 * s, base - (th + 8) * s, cx + p * s + 32 * s, base - (th + 22) * s, cx + p * s + 32 * s, base - th * s]);
    });
  };
  B.clothhall = function (g, cx, base, s, ruined) {
    if (!ruined) {
      A.rect(g, cx - 260 * s, base - 90 * s, 520 * s, 90 * s);
      A.poly(g, [cx - 260 * s, base - 90 * s, cx - 250 * s, base - 150 * s, cx + 250 * s, base - 150 * s, cx + 260 * s, base - 90 * s]);
      A.rect(g, cx - 34 * s, base - 260 * s, 68 * s, 260 * s);
      A.poly(g, [cx - 38 * s, base - 260 * s, cx, base - 330 * s, cx + 38 * s, base - 260 * s]);
    } else {
      A.poly(g, [cx - 260 * s, base, cx - 260 * s, base - 70 * s, cx - 200 * s, base - 40 * s, cx - 150 * s, base - 88 * s, cx - 90 * s, base - 30 * s, cx - 40 * s, base - 60 * s, cx - 34 * s, base - 200 * s, cx - 10 * s, base - 170 * s, cx + 12 * s, base - 230 * s, cx + 34 * s, base - 150 * s, cx + 90 * s, base - 50 * s, cx + 150 * s, base - 80 * s, cx + 260 * s, base - 30 * s, cx + 260 * s, base]);
    }
  };
  B.winterpalace = function (g, x, base, w, s) {
    A.rect(g, x, base - 70 * s, w, 70 * s);
    for (var i = 0; i < w; i += 22 * s) A.rect(g, x + i, base - 78 * s, 5 * s, 8 * s);
    B.spire(g, x + w + 60 * s, base, 30 * s, 110 * s, 170 * s);
    B.dome(g, x - 90 * s, base - 90 * s, 46 * s, 50 * s, 14 * s);
    A.rect(g, x - 136 * s, base - 90 * s, 92 * s, 90 * s);
  };
  B.domeRock = function (g, cx, base, s) {
    A.poly(g, [cx - 70 * s, base, cx - 70 * s, base - 40 * s, cx - 30 * s, base - 62 * s, cx + 30 * s, base - 62 * s, cx + 70 * s, base - 40 * s, cx + 70 * s, base]);
    A.rect(g, cx - 34 * s, base - 84 * s, 68 * s, 22 * s);
    g.beginPath(); g.ellipse(cx, base - 84 * s, 36 * s, 40 * s, 0, Math.PI, 0); g.fill();
    A.rect(g, cx - 1.5 * s, base - 132 * s, 3 * s, 10 * s);
  };
  B.walls = function (g, x0, x1, base, h) {
    A.rect(g, x0, base - h, x1 - x0, h);
    for (var x = x0; x < x1; x += 22) A.rect(g, x, base - h - 10, 12, 10);
  };
  B.houses = function (g, x0, x1, base, seed, style, hmin, hmax) {
    var R = GW.rng(seed || 3), x = x0, wins = [];
    hmin = hmin || 50; hmax = hmax || 130;
    while (x < x1) {
      var w = 40 + R() * 70, h = hmin + R() * (hmax - hmin), st = style || "mixed", r = R();
      if (st === "flemish" || (st === "mixed" && r < 0.25)) B.stepGable(g, x, base, w, h);
      else if (st === "paris" || (st === "mixed" && r < 0.5)) B.mansard(g, x, base, w, h);
      else if (st === "flat") { B.block(g, x, base, w, h * 0.6); if (R() < 0.3) A.rect(g, x + w * 0.2, base - h * 0.6 - 16, w * 0.3, 16); }
      else if (st === "wood") { B.gable(g, x, base, w, h * 0.7, 18); }
      else B.gable(g, x, base, w, h, 26 + R() * 20);
      if (R() < 0.6 && st !== "flat") A.rect(g, x + w * (0.2 + R() * 0.5), base - h - 26, 8, 22);
      var rows = Math.max(1, Math.floor(h / 34)), cols = Math.max(1, Math.floor(w / 24));
      for (var i = 0; i < rows; i++) for (var j = 0; j < cols; j++) if (R() < 0.22) wins.push([x + 8 + j * 24, base - h + 14 + i * 32]);
      x += w + R() * 6;
    }
    return wins;
  };
  B.factory = function (g, x, base, w, h, n) {
    A.rect(g, x, base - h, w, h);
    for (var i = 0; i < w; i += 40) A.poly(g, [x + i, base - h, x + i + 40, base - h - 26, x + i + 40, base - h]);
    for (var k = 0; k < (n || 2); k++) A.rect(g, x + 20 + k * 50, base - h - 150, 14, 150);
  };
  B.fortress = function (g, x, base, w, h) {
    B.walls(g, x, x + w, base, h);
    A.rect(g, x - 20, base - h - 40, 50, h + 40);
    A.rect(g, x + w - 30, base - h - 40, 50, h + 40);
    for (var i = 0; i < 2; i++) for (var xx = (i ? x + w - 30 : x - 20); xx < (i ? x + w + 20 : x + 30); xx += 14) A.rect(g, xx, base - h - 50, 8, 10);
  };
  B.bridge = function (g, x0, x1, deck, water, arches) {
    g.beginPath();
    g.moveTo(x0, water + 30); g.lineTo(x0, deck); g.lineTo(x1, deck); g.lineTo(x1, water + 30); g.closePath();
    var span = (x1 - x0) / arches;
    for (var i = 0; i < arches; i++) {
      var ax = x0 + span * i + span / 2, rw = span * 0.38;
      g.moveTo(ax + rw, water + 30); g.lineTo(ax + rw, water - rw * 0.2);
      g.ellipse(ax, water - rw * 0.2, rw, (deck - water) * -0.62 + rw * 0.2 > 0 ? rw * 0.9 : rw * 0.9, 0, 0, Math.PI, true);
      g.lineTo(ax - rw, water + 30); g.closePath();
    }
    g.fill("evenodd");
  };

  /* ---------- city skylines ---------- */
  A.city = function (g, key, base, col, seed) {
    if (!key || key === "none") return [];
    if (key === true) key = "town";
    g.fillStyle = col;
    var wins = [], R = GW.rng(seed || 9), s;
    function fill(x0, x1, style, a, b) { wins = wins.concat(B.houses(g, x0, x1, base, R() * 999 | 0, style, a, b)); }
    switch (key) {
      case "istanbul":
        fill(-M, W + M, "wood", 40, 90);
        B.hagia(g, 380, base - 20, 1.05);
        B.mosque(g, 820, base - 40, 1.15, 6);
        B.galata(g, 1330, base - 30, 1.2);
        for (var i = 0; i < 9; i++) B.cypress(g, 150 + i * 160 + R() * 60, base, 70 + R() * 50);
        break;
      case "paris":
        fill(-M, W + M, "paris", 70, 140);
        B.eiffel(g, 1140, base, 470);
        B.gothic(g, 420, base, 0.62);
        B.dome(g, 720, base - 120, 60, 40, 22); A.rect(g, 650, base - 120, 140, 120);
        break;
      case "london":
        fill(-M, W + M, "mixed", 60, 120);
        B.parliament(g, 260, base, 620, 110);
        wins.push(B.clocktower(g, 890, base, 48, 280));
        A.rect(g, 180, base - 250, 80, 250);
        B.dome(g, 1260, base - 150, 80, 60, 30); A.rect(g, 1150, base - 150, 220, 150);
        break;
      case "berlin":
        fill(-M, W + M, "mixed", 70, 140);
        B.reichstag(g, 480, base, 1);
        B.brandenburg(g, 1020, base, 1.1);
        B.dome(g, 1360, base - 110, 70, 50, 26); A.rect(g, 1280, base - 110, 160, 110);
        break;
      case "vienna":
        fill(-M, W + M, "mixed", 70, 140);
        B.spire(g, 560, base, 70, 260, 260);
        A.rect(g, 460, base - 150, 280, 150);
        B.dome(g, 1080, base - 120, 64, 40, 20); A.rect(g, 980, base - 120, 200, 120);
        A.rect(g, 960, base - 240, 22, 180); A.rect(g, 1178, base - 240, 22, 180);
        break;
      case "petrograd":
        fill(-M, W + M, "flat", 70, 120);
        B.winterpalace(g, 140, base, 620, 1);
        B.dome(g, 1100, base - 150, 90, 70, 34); A.rect(g, 1000, base - 150, 200, 150);
        B.onion(g, 1390, base - 120, 30, 60); B.onion(g, 1440, base - 110, 22, 50); B.onion(g, 1340, base - 110, 22, 50);
        A.rect(g, 1320, base - 120, 150, 120);
        break;
      case "sarajevo":
        fill(-M, W + M, "mixed", 60, 110);
        B.minaret(g, 360, base, 230, 14); B.dome(g, 450, base - 70, 60, 20); A.rect(g, 390, base - 70, 130, 70);
        B.minaret(g, 980, base, 200, 12); B.spire(g, 1230, base, 44, 150, 110);
        break;
      case "belgrade":
        fill(-M, W + M, "mixed", 50, 110);
        B.fortress(g, 240, base - 40, 420, 90);
        B.spire(g, 1060, base, 50, 160, 120);
        break;
      case "jerusalem":
        fill(-M, W + M, "flat", 40, 90);
        B.walls(g, -M, W + M, base, 90);
        B.fortress(g, 180, base, 170, 120);
        B.domeRock(g, 900, base - 60, 1.6);
        B.dome(g, 1260, base - 110, 44, 20); A.rect(g, 1200, base - 110, 120, 110);
        B.minaret(g, 520, base, 220, 12);
        for (var c = 0; c < 6; c++) B.cypress(g, 620 + c * 140 + R() * 40, base + 6, 90 + R() * 40);
        break;
      case "baghdad":
        fill(-M, W + M, "flat", 40, 90);
        B.dome(g, 520, base - 80, 70, 40); B.minaret(g, 420, base, 240, 14); B.minaret(g, 620, base, 240, 14);
        B.dome(g, 1100, base - 60, 50, 30); B.minaret(g, 1180, base, 190, 12);
        for (var p = 0; p < 7; p++) B.palm(g, 100 + p * 230 + R() * 60, base + 10, 150 + R() * 70, (R() - 0.5) * 0.4);
        break;
      case "washington":
        fill(-M, W + M, "mixed", 40, 90);
        B.capitol(g, 520, base, 1.2);
        B.obelisk(g, 1180, base, 380);
        break;
      case "ypres":
        B.clothhall(g, 760, base, 1.1, true);
        B.gothic(g, 1220, base, 0.5, true);
        g.fillStyle = col;
        break;
      case "reims":
        fill(-M, W + M, "mixed", 50, 110);
        B.gothic(g, 800, base, 1.05, false);
        break;
      case "kut":
        fill(-M, W + M, "flat", 30, 70);
        B.minaret(g, 900, base, 150, 12);
        for (var q = 0; q < 8; q++) B.palm(g, 60 + q * 200 + R() * 60, base + 10, 130 + R() * 70, (R() - 0.5) * 0.5);
        break;
      case "erzurum":
        fill(-M, W + M, "flat", 40, 80);
        B.fortress(g, 380, base - 20, 360, 80);
        B.minaret(g, 1020, base, 160, 14); B.minaret(g, 1080, base, 160, 14);
        B.dome(g, 1250, base - 50, 40, 20);
        break;
      case "damascus":
        fill(-M, W + M, "flat", 40, 90);
        B.dome(g, 740, base - 90, 60, 30); A.rect(g, 540, base - 90, 420, 90);
        B.minaret(g, 520, base, 210, 13); B.minaret(g, 980, base, 230, 13);
        for (var d = 0; d < 6; d++) B.poplar(g, 120 + d * 260, base + 6, 160);
        break;
      case "town":
        fill(-M, W + M, "flemish", 50, 110);
        B.spire(g, 820, base, 46, 170, 140);
        break;
      case "eastvillage":
        fill(-M, W + M, "flat", 22, 52);
        B.minaret(g, 760, base, 120, 10); B.dome(g, 840, base - 40, 30, 10); A.rect(g, 800, base - 40, 80, 40);
        for (var ev = 0; ev < 6; ev++) B.palm(g, 90 + ev * 260 + R() * 70, base + 8, 110 + R() * 60, (R() - 0.5) * 0.5);
        break;
      case "village":
        fill(-M, W + M, "mixed", 30, 70);
        B.spire(g, 700, base, 30, 90, 70);
        break;
      default:
        fill(-M, W + M, "mixed", 60, 140);
        B.spire(g, 500, base, 40, 180, 120);
        B.dome(g, 1100, base - 110, 54, 26, 18); A.rect(g, 1030, base - 110, 140, 110);
    }
    return wins;
  };

  /* ---------- ground props ---------- */
  A.wire = function (g, x0, x1, y, col, seed) {
    var R = GW.rng(seed || 4);
    g.strokeStyle = col; g.fillStyle = col;
    for (var x = x0; x < x1; x += 70 + R() * 50) {
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 10, y - 46 - R() * 16); g.stroke();
    }
    g.lineWidth = 1.2;
    for (var k = 0; k < 3; k++) {
      g.beginPath(); g.moveTo(x0, y - 14 - k * 12);
      for (x = x0; x < x1; x += 14) g.lineTo(x, y - 14 - k * 12 + Math.sin(x * 0.21 + k) * 6 + (R() - 0.5) * 5);
      g.stroke();
    }
    for (x = x0; x < x1; x += 22) { g.beginPath(); g.arc(x + R() * 10, y - 26 + (R() - 0.5) * 20, 7 + R() * 5, 0, GW.TAU); g.stroke(); }
  };
  A.sandbags = function (g, x0, x1, y, rows, col, seed) {
    var R = GW.rng(seed || 6);
    g.fillStyle = col;
    for (var r = 0; r < rows; r++) {
      for (var x = x0 + (r % 2) * 18; x < x1; x += 36 + R() * 4) {
        g.beginPath(); g.ellipse(x, y - r * 17, 20, 10 + R() * 2, (R() - 0.5) * 0.12, 0, GW.TAU); g.fill();
      }
    }
  };
  A.crater = function (g, x, y, r, col, lip) {
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, r * 0.26, 0, 0, GW.TAU); g.fill();
    if (lip) { g.strokeStyle = lip; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - 3, r * 1.08, r * 0.3, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
  };
  A.crosses = function (g, x0, x1, y, col, seed) {
    var R = GW.rng(seed || 2); g.fillStyle = col;
    for (var x = x0; x < x1; x += 44 + R() * 20) { var h = 30 + R() * 10; A.rect(g, x - 2.5, y - h, 5, h); A.rect(g, x - 11, y - h * 0.72, 22, 4.5); }
  };
  A.lamppost = function (g, x, base, h, col) {
    g.fillStyle = col; A.rect(g, x - 3, base - h, 6, h); A.rect(g, x - 12, base - h - 4, 24, 5);
    A.poly(g, [x - 9, base - h - 4, x - 6, base - h - 26, x + 6, base - h - 26, x + 9, base - h - 4]);
    return [x, base - h - 14];
  };
})();
