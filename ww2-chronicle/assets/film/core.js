/* Noir Film engine — core utilities.
   Everything here is deterministic so any frame can be rendered from its time alone. */
(function () {
  'use strict';
  const NF = (window.NF = window.NF || {});

  // Design space: 2.39:1 cinemascope frame.
  NF.W = 1920;
  NF.H = 804;

  // ---------- math ----------
  NF.clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  NF.lerp = (a, b, t) => a + (b - a) * t;
  NF.inv = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
  NF.smooth = (a, b, v) => {
    const t = NF.clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  NF.ease = {
    lin: (t) => t,
    in: (t) => t * t,
    out: (t) => 1 - (1 - t) * (1 - t),
    inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    cubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    expo: (t) => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
    back: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
  };
  // fade window: 0 before a, rises to 1 over fa, stays, falls to 0 over fb before b
  NF.window = (t, a, b, fa = 0.4, fb = 0.4) => NF.smooth(a, a + fa, t) * (1 - NF.smooth(b - fb, b, t));
  NF.TAU = Math.PI * 2;

  // ---------- hashing / random ----------
  NF.hash = function (n) {
    // integer hash → [0,1)
    n = (n | 0) ^ 0x9e3779b9;
    n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  NF.hash2 = (a, b) => NF.hash((a | 0) * 374761393 + (b | 0) * 668265263);
  NF.rng = function (seed) {
    let s = (seed | 0) || 1;
    const f = function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.sign = () => (f() < 0.5 ? -1 : 1);
    return f;
  };
  NF.seedOf = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  // ---------- value noise ----------
  function vnoise(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const s = seed | 0;
    const a = NF.hash2(xi + s, yi), b = NF.hash2(xi + 1 + s, yi);
    const c = NF.hash2(xi + s, yi + 1), d = NF.hash2(xi + 1 + s, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  NF.noise = vnoise;
  NF.fbm = function (x, y, oct = 4, seed = 0) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * vnoise(x * f, y * f, seed + i * 17);
      n += a;
      a *= 0.5;
      f *= 2.03;
    }
    return s / n;
  };
  // 1D smooth noise for flicker, sway, etc.
  NF.n1 = function (t, seed = 0) {
    const i = Math.floor(t), f = t - i;
    const a = NF.hash(i * 7919 + seed * 104729), b = NF.hash((i + 1) * 7919 + seed * 104729);
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  };
  NF.flicker = (t, seed = 0, speed = 9) =>
    0.55 * NF.n1(t * speed, seed) + 0.3 * NF.n1(t * speed * 2.7, seed + 3) + 0.15 * NF.n1(t * speed * 7.1, seed + 9);

  // ---------- colour ----------
  NF.hex = function (h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  NF.rgba = function (c, a = 1) {
    if (typeof c === 'string') {
      if (c[0] !== '#') {
        const m = /rgba?\(([^)]+)\)/.exec(c);
        if (!m) return c;
        const v = m[1].split(',').map(Number);
        return `rgba(${v[0] | 0},${v[1] | 0},${v[2] | 0},${(v.length > 3 ? v[3] : 1) * a})`;
      }
      c = NF.hex(c);
    }
    return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  };
  NF.mixc = function (c1, c2, t) {
    if (typeof c1 === 'string') c1 = NF.hex(c1);
    if (typeof c2 === 'string') c2 = NF.hex(c2);
    return [NF.lerp(c1[0], c2[0], t), NF.lerp(c1[1], c2[1], t), NF.lerp(c1[2], c2[2], t)];
  };
  NF.scalec = (c, k) => {
    if (typeof c === 'string') c = NF.hex(c);
    return [c[0] * k, c[1] * k, c[2] * k];
  };

  // ---------- canvases ----------
  NF.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  NF.ctx2d = (c) => c.getContext('2d');

  // ---------- procedural textures (generated once, cached) ----------
  const TEX = (NF.TEX = {});
  function tileNoiseCanvas(size, oct, seed, contrast = 1.0, bias = 0) {
    const c = NF.canvas(size, size), g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const per = 8; // period in lattice cells, tileable
    const lat = (x, y, s) => NF.hash2(((x % per) + per) % per + s, ((y % per) + per) % per);
    function tnoise(x, y, s, p) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const L = (a, b) => NF.hash2((((a % p) + p) % p) + s * 131, (((b % p) + p) % p) + s * 71);
      const A = L(xi, yi), B = L(xi + 1, yi), C = L(xi, yi + 1), D = L(xi + 1, yi + 1);
      return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v;
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let s = 0, a = 0.5, n = 0, f = per;
        for (let o = 0; o < oct; o++) {
          s += a * tnoise((x / size) * f, (y / size) * f, seed + o, f);
          n += a;
          a *= 0.5;
          f *= 2;
        }
        let v = s / n;
        v = NF.clamp((v - 0.5) * contrast + 0.5 + bias);
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = v * 255;
      }
    }
    void lat;
    g.putImageData(img, 0, 0);
    return c;
  }
  // soft cloud/fog alpha texture (white with alpha = noise)
  NF.tex = function (name) {
    if (TEX[name]) return TEX[name];
    let c;
    switch (name) {
      case 'fog':
        c = tileNoiseCanvas(256, 5, 11, 1.6, -0.05);
        break;
      case 'cloud':
        c = tileNoiseCanvas(256, 6, 23, 2.2, -0.12);
        break;
      case 'grain':
        c = tileNoiseCanvas(128, 1, 5, 1.0, 0);
        break;
      case 'grit': {
        // fine high-frequency speckle for paper/ink texture
        const s = 256;
        c = NF.canvas(s, s);
        const g = c.getContext('2d');
        const img = g.createImageData(s, s);
        for (let i = 0; i < s * s; i++) {
          const v = NF.hash(i * 3 + 7);
          img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v > 0.5 ? 255 : 0;
          img.data[i * 4 + 3] = Math.abs(v - 0.5) * 2 * 70;
        }
        g.putImageData(img, 0, 0);
        break;
      }
      case 'puff': {
        // smoke puff sprite: noisy soft disc
        const s = 128;
        c = NF.canvas(s, s);
        const g = c.getContext('2d');
        const img = g.createImageData(s, s);
        for (let y = 0; y < s; y++)
          for (let x = 0; x < s; x++) {
            const dx = (x - s / 2) / (s / 2), dy = (y - s / 2) / (s / 2);
            const r = Math.sqrt(dx * dx + dy * dy);
            const n = NF.fbm(x / 18, y / 18, 4, 77);
            let a = NF.clamp(1 - r * (0.85 + 0.5 * n)) ;
            a = Math.pow(a, 1.3) * (0.55 + 0.6 * n);
            const i = (y * s + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = NF.clamp(a) * 255;
          }
        g.putImageData(img, 0, 0);
        break;
      }
      case 'puff2': {
        const s = 128;
        c = NF.canvas(s, s);
        const g = c.getContext('2d');
        const img = g.createImageData(s, s);
        for (let y = 0; y < s; y++)
          for (let x = 0; x < s; x++) {
            const dx = (x - s / 2) / (s / 2), dy = (y - s / 2) / (s / 2);
            const r = Math.sqrt(dx * dx + dy * dy);
            const n = NF.fbm(x / 13 + 40, y / 13, 5, 91);
            let a = NF.clamp(1 - r * (0.7 + 0.7 * n));
            a = Math.pow(a, 1.1) * (0.4 + 0.8 * n);
            const i = (y * s + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = NF.clamp(a) * 255;
          }
        g.putImageData(img, 0, 0);
        break;
      }
      case 'glow': {
        const s = 128;
        c = NF.canvas(s, s);
        const g = c.getContext('2d');
        const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.2, 'rgba(255,255,255,0.55)');
        gr.addColorStop(0.5, 'rgba(255,255,255,0.14)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, s, s);
        break;
      }
      default:
        throw new Error('unknown texture ' + name);
    }
    TEX[name] = c;
    return c;
  };
  // tinted copy of a white-alpha texture
  const TINT = {};
  NF.tinted = function (name, color) {
    const key = name + '|' + color;
    if (TINT[key]) return TINT[key];
    const src = NF.tex(name);
    const c = NF.canvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    TINT[key] = c;
    return c;
  };

  // ---------- small drawing helpers ----------
  NF.poly = function (ctx, pts, close = true) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    if (close) ctx.closePath();
  };
  NF.path = function (pts, close = true) {
    const p = new Path2D();
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    if (close) p.closePath();
    return p;
  };
  // smooth closed curve through points (Catmull-Rom → Bezier)
  NF.smoothPath = function (pts, close = true, p = new Path2D(), tension = 0.5) {
    const n = pts.length / 2;
    if (n < 2) return p;
    const P = (i) => {
      if (close) i = ((i % n) + n) % n;
      else i = Math.max(0, Math.min(n - 1, i));
      return [pts[i * 2], pts[i * 2 + 1]];
    };
    const [x0, y0] = P(0);
    p.moveTo(x0, y0);
    const last = close ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const [ax, ay] = P(i - 1), [bx, by] = P(i), [cx, cy] = P(i + 1), [dx, dy] = P(i + 2);
      const k = tension / 3 * 2;
      p.bezierCurveTo(bx + (cx - ax) * k / 2, by + (cy - ay) * k / 2, cx - (dx - bx) * k / 2, cy - (dy - by) * k / 2, cx, cy);
    }
    if (close) p.closePath();
    return p;
  };
  NF.ellipse = function (ctx, x, y, rx, ry, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, NF.TAU);
  };
  NF.radial = function (ctx, x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  };
  NF.linear = function (ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  };
  // draw a glow sprite (additive)
  NF.glow = function (ctx, x, y, r, color, alpha = 1) {
    if (r <= 0 || alpha <= 0) return;
    const spr = NF.tinted('glow', color);
    const a = ctx.globalAlpha;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * NF.clamp(alpha);
    ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = op;
  };

  // text helpers
  NF.fonts = {
    title: '"Cinzel", "Trajan Pro", Georgia, serif',
    serif: '"Source Serif 4", Georgia, serif',
    mono: '"Courier Prime", "Courier New", monospace',
    sans: '"Source Sans 3", "Helvetica Neue", Arial, sans-serif',
    hand: '"Cedarville Cursive", "Source Serif 4", cursive',
  };
})();
