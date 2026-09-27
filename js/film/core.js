/* The Great War — film engine · core
   Shared maths, colour, seeded noise, textures, projection and text helpers.
   Everything lives on window.GW so the classic <script> files can share it. */
(function () {
  "use strict";
  var GW = (window.GW = window.GW || {});
  var W = 1600, H = 900;
  GW.W = W;
  GW.H = H;
  GW.BAR = 96; // letterbox bar height in frame units (≈2.3:1 picture)

  /* ---------- maths ---------- */
  GW.rng = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  GW.hash = function (s) {
    s = String(s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  GW.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  GW.lerp = function (a, b, t) { return a + (b - a) * t; };
  GW.seg = function (t, a, b) { return b <= a ? (t >= b ? 1 : 0) : GW.clamp((t - a) / (b - a), 0, 1); };
  GW.ease = {
    lin: function (t) { return t; },
    io: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    sm: function (t) { return t * t * (3 - 2 * t); },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inn: function (t) { return t * t * t; }
  };
  GW.TAU = Math.PI * 2;

  /* ---------- colour ---------- */
  var HEXC = {};
  GW.hex = function (c) {
    if (Array.isArray(c)) return c;
    if (HEXC[c]) return HEXC[c];
    var s = c.replace("#", "");
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16);
    return (HEXC[c] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  };
  GW.mix = function (a, b, t) {
    a = GW.hex(a); b = GW.hex(b);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  GW.css = function (c, a) {
    var v = GW.hex(c);
    if (a == null) return "rgb(" + (v[0] | 0) + "," + (v[1] | 0) + "," + (v[2] | 0) + ")";
    return "rgba(" + (v[0] | 0) + "," + (v[1] | 0) + "," + (v[2] | 0) + "," + a + ")";
  };
  GW.cmix = function (a, b, t, alpha) { return GW.css(GW.mix(a, b, t), alpha); };

  GW.mk = function (w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  /* ---------- value noise ---------- */
  GW.noise = function (seed) {
    var R = GW.rng(seed), T = new Float32Array(4096);
    for (var i = 0; i < 4096; i++) T[i] = R();
    function v(x, y) { return T[((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) & 4095]; }
    return function (x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      var u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
      var a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    };
  };
  GW.fbm = function (n, x, y, o) {
    var s = 0, a = 0.5, f = 1, t = 0;
    for (var i = 0; i < (o || 4); i++) { s += a * n(x * f, y * f); t += a; a *= 0.5; f *= 2.03; }
    return s / t;
  };

  /* Blur by resampling — works in every browser (Safari ignores ctx.filter). */
  GW.softBlur = function (src, k) {
    var w = Math.max(1, Math.round(src.width / k)), h = Math.max(1, Math.round(src.height / k));
    var a = GW.mk(w, h), g = a.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, w, h);
    var out = GW.mk(src.width, src.height), o = out.getContext("2d");
    o.imageSmoothingEnabled = true;
    o.imageSmoothingQuality = "high";
    o.drawImage(a, 0, 0, src.width, src.height);
    return out;
  };

  /* ---------- shared textures (built once, lazily) ---------- */
  var TEX = null;
  function alphaTex(s, seed, fn) {
    var c = GW.mk(s, s), g = c.getContext("2d"), id = g.createImageData(s, s), d = id.data, n = GW.noise(seed);
    for (var y = 0; y < s; y++) {
      for (var x = 0; x < s; x++) {
        var a = fn(n, x / s, y / s);
        var i = (y * s + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = 255;
        d[i + 3] = GW.clamp(a, 0, 1) * 255;
      }
    }
    g.putImageData(id, 0, 0);
    return c;
  }
  GW.tex = function () {
    if (TEX) return TEX;
    TEX = {};
    var f, i;
    TEX.grain = [];
    for (f = 0; f < 5; f++) {
      var gw = 480, gh = 270, gc = GW.mk(gw, gh), gg = gc.getContext("2d"), id = gg.createImageData(gw, gh), d = id.data, R = GW.rng(977 + f * 131);
      for (i = 0; i < d.length; i += 4) {
        var v = 128 + (R() + R() + R() - 1.5) * 150;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      gg.putImageData(id, 0, 0);
      TEX.grain.push(gc);
    }
    TEX.cloud = [];
    for (f = 0; f < 3; f++) {
      TEX.cloud.push(alphaTex(192, 51 + f * 17, function (n, x, y) {
        var dx = x - 0.5, dy = (y - 0.5) * 1.35, r = Math.sqrt(dx * dx + dy * dy) * 2;
        var v = GW.fbm(n, x * 5.2, y * 5.2, 5);
        return GW.clamp((v - 0.36) * 2.4, 0, 1) * GW.clamp(1.05 - r, 0, 1);
      }));
    }
    TEX.puff = [];
    for (f = 0; f < 4; f++) {
      TEX.puff.push(alphaTex(96, 211 + f * 29, function (n, x, y) {
        var dx = x - 0.5, dy = y - 0.5, r = Math.sqrt(dx * dx + dy * dy) * 2;
        var v = GW.fbm(n, x * 4, y * 4, 4);
        return GW.clamp(1 - r * r, 0, 1) * (0.45 + 0.8 * v) * GW.clamp(1.2 - r, 0, 1);
      }));
    }
    TEX.paper = (function () {
      var s = 256, c = GW.mk(s, s), g = c.getContext("2d"), id = g.createImageData(s, s), d = id.data, n = GW.noise(8), R = GW.rng(5);
      for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
        var v = 128 + (GW.fbm(n, x / 22, y / 22, 5) - 0.5) * 120 + (R() - 0.5) * 26;
        var k = (y * s + x) * 4;
        d[k] = d[k + 1] = d[k + 2] = GW.clamp(v, 0, 255);
        d[k + 3] = 255;
      }
      g.putImageData(id, 0, 0);
      return c;
    })();
    TEX.vig = (function () {
      var c = GW.mk(W / 2, H / 2), g = c.getContext("2d");
      var gr = g.createRadialGradient(W / 4, H / 4 * 0.94, H * 0.12, W / 4, H / 4, W * 0.31);
      gr.addColorStop(0, "rgba(8,5,3,0)");
      gr.addColorStop(0.62, "rgba(8,5,3,0.18)");
      gr.addColorStop(1, "rgba(6,4,2,0.82)");
      g.fillStyle = gr;
      g.fillRect(0, 0, W / 2, H / 2);
      return c;
    })();
    return TEX;
  };

  /* Tinted copy of an alpha texture (cached by colour). */
  var TINTC = {};
  GW.tinted = function (src, col, key) {
    var k = key + "|" + col;
    if (TINTC[k]) return TINTC[k];
    var c = GW.mk(src.width, src.height), g = c.getContext("2d");
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = GW.css(col);
    g.fillRect(0, 0, c.width, c.height);
    return (TINTC[k] = c);
  };

  /* ---------- Lambert conformal conic (matches geo-land.js) ---------- */
  GW.projector = function (P) {
    var D2R = Math.PI / 180;
    var f1 = P.p1 * D2R, f2 = P.p2 * D2R, f0 = P.p0 * D2R;
    var n = Math.log(Math.cos(f1) / Math.cos(f2)) / Math.log(Math.tan(Math.PI / 4 + f2 / 2) / Math.tan(Math.PI / 4 + f1 / 2));
    var F = Math.cos(f1) * Math.pow(Math.tan(Math.PI / 4 + f1 / 2), n) / n;
    var rho0 = F / Math.pow(Math.tan(Math.PI / 4 + f0 / 2), n);
    return function (lat, lon) {
      var rho = F / Math.pow(Math.tan(Math.PI / 4 + lat * D2R / 2), n);
      var th = n * (lon - P.l0) * D2R;
      return [P.R * rho * Math.sin(th), -P.R * (rho0 - rho * Math.cos(th))];
    };
  };

  /* ---------- language + text ---------- */
  GW.lang = function () {
    return document.documentElement.getAttribute("data-lang") === "tr" ? "tr" : "en";
  };
  GW.T = function (v) {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return GW.lang() === "tr" ? (v[1] || v[0]) : v[0];
    return v[GW.lang()] || v.en || "";
  };
  GW.wrap = function (g, text, maxW) {
    var words = String(text).split(/\s+/), lines = [], cur = "";
    for (var i = 0; i < words.length; i++) {
      var tryL = cur ? cur + " " + words[i] : words[i];
      if (g.measureText(tryL).width > maxW && cur) { lines.push(cur); cur = words[i]; }
      else cur = tryL;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  /* Upper-case that respects Turkish dotted/dotless i. */
  GW.upper = function (s) {
    return GW.lang() === "tr" ? String(s).toLocaleUpperCase("tr-TR") : String(s).toUpperCase();
  };

  GW.FONTS = {
    display: '"Bodoni Moda", "Didot", "Bodoni 72", Georgia, serif',
    text: '"Libre Caslon Text", "Iowan Old Style", Georgia, serif',
    type: '"Courier Prime", "Courier New", Courier, monospace'
  };
})();
