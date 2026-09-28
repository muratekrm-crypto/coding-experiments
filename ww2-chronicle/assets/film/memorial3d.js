/* WW2 Chronicle — memorial scenes in 3D (overrides NF.KITS.memorial).
   Places and traces, never people: a ledger under a desk lamp, an empty ward, pine forests at dawn,
   ghetto walls and lanes, railway yards and freight wagons, camp fences in fog, ruined villages, the
   sea at night, a memorial hall of candles. Each of the 45 memorial scenes of the chronicle is mapped
   to a parametric setting (see PLACES at the end of this file); unknown scenes fall back by motif.
   Everything is procedural (canvas textures, geometry built in code) and every frame is a pure
   function of scene time t, so any frame can be rendered directly. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF && NF.KITS;
  const W3 = NF && NF.W3;
  if (!K || !W3) return;
  const W = NF.W, H = NF.H;
  const TAU = Math.PI * 2;
  const hh = (n) => W3.hash(n);
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const S3 = () => NF.STREET3D;
  let T = null; // three.js, bound when a world is built

  /* ------------------------------------------------------------------ tileable noise for canvases */
  function phash(ix, iy, s) {
    const v = Math.sin(ix * 127.1 + iy * 311.7 + s * 74.7) * 43758.5453;
    return v - Math.floor(v);
  }
  function pnoise(x, y, P, s) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % P) + P) % P, y0 = ((iy % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = phash(x0, y0, s), b = phash(x1, y0, s), c = phash(x0, y1, s), d = phash(x1, y1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function pfbm(x, y, P, oct, s) {
    let t = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      t += a * pnoise(x * f, y * f, P * f, s + i * 13);
      n += a;
      a *= 0.5;
      f *= 2;
    }
    return t / n;
  }
  /* CPU-backed canvases: drawn in software and uploaded to WebGL an order of magnitude faster
     than GPU-backed ones (the first getContext call fixes the backing) */
  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h || w;
    c.getContext('2d', { willReadFrequently: true });
    return c;
  }
  /* draw fn at the wrapped copies of a shape near the tile edges (so textures tile) */
  function wrap(S, x, y, r, fn, Sy) {
    Sy = Sy || S;
    for (const ox of [-S, 0, S])
      for (const oy of [-Sy, 0, Sy]) {
        const X = x + ox, Y = y + oy;
        if (X + r < 0 || X - r > S || Y + r < 0 || Y - r > Sy) continue;
        fn(X, Y);
      }
  }
  function blob(g, S, x, y, r, col, Sy) {
    wrap(S, x, y, r, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
      gr.addColorStop(0, col);
      gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr;
      g.fillRect(X - r, Y - r, 2 * r, 2 * r);
    }, Sy);
  }
  function specks(g, S, R, n, rgb, a0, a1, s0 = 1, s1 = 3, Sy) {
    Sy = Sy || S;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${rgb},${a0 + R() * (a1 - a0)})`;
      const s = s0 + R() * (s1 - s0);
      g.fillRect(R() * S, R() * Sy, s, s * (0.6 + R() * 0.8));
    }
  }
  /* fbm noise layer computed at low resolution and scaled up smoothly: ramp(n, x, y) -> [r,g,b,a] */
  function noiseLayer(g, S, o) {
    const N = o.res || 256, Ny = o.resY || N;
    const c = cv(N, Ny), gc = c.getContext('2d');
    const img = gc.createImageData(N, Ny);
    const P = o.P || 4, Py = o.Py || P, oct = o.oct || 4, seed = o.seed || 1;
    for (let y = 0; y < Ny; y++)
      for (let x = 0; x < N; x++) {
        const n = Py === P ? pfbm((x / N) * P, (y / Ny) * P, P, oct, seed) : pfbmXY((x / N) * P, (y / Ny) * Py, P, Py, oct, seed);
        const col = o.ramp(n, x / N, y / Ny);
        const i = (y * N + x) * 4;
        img.data[i] = col[0];
        img.data[i + 1] = col[1];
        img.data[i + 2] = col[2];
        img.data[i + 3] = col[3] == null ? 255 : col[3];
      }
    gc.putImageData(img, 0, 0);
    g.save();
    g.imageSmoothingEnabled = true;
    if (o.op) g.globalCompositeOperation = o.op;
    g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    // draw 3x3 to keep the smoothing continuous across the tile seam
    const w = S, h = o.Sy || S;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) g.drawImage(c, ox, oy, w, h);
    g.restore();
  }
  function pnoiseXY(x, y, Px, Py, s) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % Px) + Px) % Px, y0 = ((iy % Py) + Py) % Py, x1 = (x0 + 1) % Px, y1 = (y0 + 1) % Py;
    const a = phash(x0, y0, s), b = phash(x1, y0, s), c = phash(x0, y1, s), d = phash(x1, y1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function pfbmXY(x, y, Px, Py, oct, s) {
    let t = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      t += a * pnoiseXY(x * f, y * f, Px * f, Py * f, s + i * 13);
      n += a;
      a *= 0.5;
      f *= 2;
    }
    return t / n;
  }
  /* an irregular closed polygon (relative points), drawn rounded at (X,Y) */
  function polyPts(rx, ry, n, j, R, rot = 0) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU;
      const k = 1 - j + R() * j * 2;
      pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
    }
    return pts;
  }
  function polyPath(g, pts, X, Y) {
    const n = pts.length;
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const p0 = m(pts[n - 1], pts[0]);
    g.beginPath();
    g.moveTo(X + p0[0], Y + p0[1]);
    for (let i = 0; i < n; i++) {
      const p1 = pts[i], p2 = m(pts[i], pts[(i + 1) % n]);
      g.quadraticCurveTo(X + p1[0], Y + p1[1], X + p2[0], Y + p2[1]);
    }
    g.closePath();
  }
  const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
  const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

  /* ------------------------------------------------------------------ procedural surface textures
     Each entry draws an albedo canvas (c), optionally a height canvas (h) for the bump map and a
     roughness canvas (r). Cached for the whole session (worlds come and go, textures stay). */
  const TXC = {};
  const TDEF = {};
  function ctex(c, srgb) {
    const t = new T.CanvasTexture(c);
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }
  function tex(name) {
    if (TXC[name]) return TXC[name];
    const d = TDEF[name]();
    const out = { alpha: !!d.alpha, c: d.c };
    out.map = ctex(d.c, true);
    out.bump = d.alpha ? null : d.h ? ctex(d.h, false) : out.map;
    out.rough = d.r ? ctex(d.r, false) : null;
    return (TXC[name] = out);
  }
  /* a material from a named texture: rep = texture repeats per metre (UVs are in metres) */
  function mat(name, o = {}) {
    const t = tex(name);
    const rep = o.rep == null ? [1, 1] : typeof o.rep === 'number' ? [o.rep, o.rep] : o.rep;
    const cl = (x) => {
      if (!x) return null;
      const c = x.clone();
      c.repeat.set(rep[0], rep[1]);
      c.needsUpdate = true;
      return c;
    };
    const P = {
      map: cl(t.map),
      color: new T.Color(o.color || '#ffffff'),
      roughness: o.rough == null ? 0.9 : o.rough,
      metalness: o.metal || 0,
    };
    if (t.bump && o.bump !== 0) {
      P.bumpMap = cl(t.bump);
      P.bumpScale = o.bump == null ? 1 : o.bump;
    }
    if (t.rough && o.wet != null) P.roughnessMap = cl(t.rough);
    if (o.vc) P.vertexColors = true;
    if (t.alpha) {
      P.alphaTest = o.alphaTest || 0.5;
      P.side = T.DoubleSide;
    }
    if (o.side) P.side = o.side;
    if (o.emissive) {
      P.emissive = new T.Color(o.emissive);
      P.emissiveIntensity = o.ei == null ? 1 : o.ei;
    }
    // matte surfaces use the cheaper Lambert model (same maps, bump and fog); glossy ones stay PBR
    const lam = !o.physical && !o.pbr && P.roughness >= 0.7 && !P.metalness && !o.env && o.wet == null;
    if (lam) {
      delete P.roughness;
      delete P.metalness;
    }
    const m = o.physical ? new T.MeshPhysicalMaterial(Object.assign(P, o.phys || {})) : lam ? new T.MeshLambertMaterial(P) : new T.MeshStandardMaterial(P);
    if (t.alpha) m.userData.alphaMap = m.map;
    if (o.env) m.envMap = o.env;
    if (o.envI != null) m.envMapIntensity = o.envI;
    return m;
  }
  function plain(color, rough = 0.9, metal = 0, o = {}) {
    const q = Object.assign({}, o);
    const pbr = q.pbr;
    delete q.pbr;
    if (rough >= 0.7 && !metal && !pbr) return new T.MeshLambertMaterial(Object.assign({ color: new T.Color(color) }, q));
    return new T.MeshStandardMaterial(Object.assign({ color: new T.Color(color), roughness: rough, metalness: metal }, q));
  }

  /* ---- bark */
  TDEF.barkPine = () => {
    // Scots pine: long vertical plates split by deep furrows (tile 0.8 x 1.6 m); hue from vertex colours
    const Sx = 512, Sy = 1024, R = W3.rng(11);
    const c = cv(Sx, Sy), g = c.getContext('2d');
    const h = cv(Sx, Sy), gh = h.getContext('2d');
    g.fillStyle = '#2c231e';
    g.fillRect(0, 0, Sx, Sy);
    gh.fillStyle = '#0c0c0c';
    gh.fillRect(0, 0, Sx, Sy);
    for (let i = 0; i < 520; i++) {
      const x = R() * Sx, y = R() * Sy, rx = 9 + R() * 24, ry = 22 + R() * 80;
      const pts = polyPts(rx, ry, 10, 0.28, R);
      const v = 118 + R() * 96, warm = R();
      const col = rgb(v * (0.97 + warm * 0.1), v * 0.86, v * (0.74 - warm * 0.08));
      const hv = 150 + R() * 100;
      wrap(Sx, x, y, Math.max(rx, ry) * 1.3, (X, Y) => {
        polyPath(g, pts, X, Y);
        g.fillStyle = col;
        g.fill();
        g.strokeStyle = 'rgba(20,14,10,0.55)';
        g.lineWidth = 1.5;
        g.stroke();
        polyPath(gh, pts, X, Y);
        const gr = gh.createRadialGradient(X, Y, 0, X, Y, Math.max(rx, ry));
        gr.addColorStop(0, rgb(hv, hv, hv));
        gr.addColorStop(1, rgb(hv * 0.55, hv * 0.55, hv * 0.55));
        gh.fillStyle = gr;
        gh.fill();
      }, Sy);
    }
    // flaky scales and cracks on the plates
    for (let i = 0; i < 2400; i++) {
      const x = R() * Sx, y = R() * Sy, l = 3 + R() * 10;
      g.strokeStyle = R() < 0.6 ? 'rgba(30,20,14,0.35)' : 'rgba(210,170,130,0.18)';
      g.lineWidth = 0.8 + R();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 4, y + l);
      g.stroke();
    }
    specks(g, Sx, R, 5000, '20,14,10', 0.05, 0.3, 1, 2.5, Sy);
    // grey-green lichen
    for (let i = 0; i < 70; i++) blob(g, Sx, R() * Sx, R() * Sy, 4 + R() * 16, `rgba(150,158,130,${0.12 + R() * 0.2})`, Sy);
    noiseLayer(g, Sx, { Sy, P: 2, Py: 4, oct: 4, seed: 5, res: 128, resY: 256, op: 'multiply', alpha: 0.6, ramp: (n) => [180 + n * 75, 180 + n * 75, 180 + n * 75] });
    return { c, h };
  };
  TDEF.barkBirch = () => {
    const S = 512, R = W3.rng(12);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = '#dedad0';
    g.fillRect(0, 0, S, S);
    gh.fillStyle = '#c8c8c8';
    gh.fillRect(0, 0, S, S);
    noiseLayer(g, S, { P: 3, oct: 4, seed: 3, res: 128, alpha: 0.5, op: 'multiply', ramp: (n) => [200 + n * 55, 196 + n * 55, 186 + n * 60] });
    // warm peeling strips
    for (let i = 0; i < 40; i++) {
      const x = R() * S, y = R() * S, w = 30 + R() * 90, hh2 = 2 + R() * 5;
      g.fillStyle = `rgba(230,200,170,${0.15 + R() * 0.25})`;
      g.fillRect(x, y, w, hh2);
      g.fillStyle = 'rgba(80,60,50,0.25)';
      g.fillRect(x, y + hh2, w, 1);
    }
    // lenticels: short dark horizontal dashes
    for (let i = 0; i < 900; i++) {
      const x = R() * S, y = R() * S, w = 4 + R() * R() * 50, hgt = 1 + R() * 2.4;
      const a = 0.35 + R() * 0.5;
      wrap(S, x, y, w, (X, Y) => {
        g.fillStyle = `rgba(40,34,30,${a})`;
        g.fillRect(X - w / 2, Y, w, hgt);
        gh.fillStyle = 'rgba(40,40,40,0.8)';
        gh.fillRect(X - w / 2, Y, w, hgt);
      });
    }
    // black scars and rough patches
    for (let i = 0; i < 26; i++) {
      const x = R() * S, y = R() * S, rx = 10 + R() * 36, ry = 5 + R() * 20;
      const pts = polyPts(rx, ry, 8, 0.4, R);
      wrap(S, x, y, rx * 1.4, (X, Y) => {
        polyPath(g, pts, X, Y);
        g.fillStyle = `rgba(22,20,18,${0.6 + R() * 0.35})`;
        g.fill();
        polyPath(gh, pts, X, Y);
        gh.fillStyle = 'rgba(30,30,30,0.9)';
        gh.fill();
      });
    }
    specks(g, S, R, 3000, '60,56,50', 0.05, 0.25, 1, 2);
    return { c, h };
  };
  TDEF.barkGrey = () => {
    // grey fissured bark (olive, poplar, chestnut, bare trees)
    const S = 512, R = W3.rng(13);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = '#7a726a';
    g.fillRect(0, 0, S, S);
    gh.fillStyle = '#b0b0b0';
    gh.fillRect(0, 0, S, S);
    noiseLayer(g, S, { P: 3, oct: 4, seed: 7, res: 128, ramp: (n) => [95 + n * 70, 90 + n * 64, 82 + n * 58] });
    for (let i = 0; i < 120; i++) {
      let x = R() * S, y = -20;
      const wv = 1.5 + R() * 4;
      const pts = [[x, y]];
      while (y < S + 20) {
        y += 10 + R() * 26;
        x += (R() - 0.5) * 22;
        pts.push([x, y]);
      }
      for (const ox of [-S, 0, S]) {
        g.strokeStyle = `rgba(28,24,20,${0.5 + R() * 0.4})`;
        g.lineWidth = wv;
        gh.strokeStyle = 'rgba(20,20,20,0.9)';
        gh.lineWidth = wv * 1.6;
        g.beginPath();
        gh.beginPath();
        pts.forEach((p, k) => (k ? (g.lineTo(p[0] + ox, p[1]), gh.lineTo(p[0] + ox, p[1])) : (g.moveTo(p[0] + ox, p[1]), gh.moveTo(p[0] + ox, p[1]))));
        g.stroke();
        gh.stroke();
      }
    }
    for (let i = 0; i < 60; i++) blob(g, S, R() * S, R() * S, 5 + R() * 20, `rgba(170,176,150,${0.1 + R() * 0.2})`);
    specks(g, S, R, 4000, '20,18,16', 0.05, 0.3, 1, 2.5);
    return { c, h };
  };

  /* ---- foliage cards (alpha) */
  function card(S, Sy) {
    const c = cv(S, Sy || S);
    return { c, g: c.getContext('2d') };
  }
  TDEF.needles = () => needleCard(false);
  TDEF.needlesSnow = () => needleCard(true);
  function needleCard(snow) {
    // a pine spray seen from above: twigs with bundles of needles (256 px ~ 0.8 m)
    const S = 256, R = W3.rng(snow ? 22 : 21);
    const { c, g } = card(S);
    const twigs = [];
    const main = [[128, 250], [124, 180], [130, 100], [128, 20]];
    twigs.push(main);
    for (let i = 0; i < 7; i++) {
      const k = 0.15 + (i / 7) * 0.75;
      const y = 250 - k * 230, x = 128 + (R() - 0.5) * 6;
      const side = i % 2 ? 1 : -1, len = (1 - k) * 70 + 30;
      twigs.push([[x, y], [x + side * len * 0.5, y - len * 0.35], [x + side * len, y - len * 0.6]]);
    }
    const nd = (x, y, a, l) => {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    };
    for (const tw of twigs) {
      g.strokeStyle = '#3a2c20';
      g.lineWidth = 2.2;
      g.beginPath();
      tw.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
      for (let k = 0; k < tw.length - 1; k++) {
        const [x0, y0] = tw[k], [x1, y1] = tw[k + 1];
        const L = Math.hypot(x1 - x0, y1 - y0), dir = Math.atan2(y1 - y0, x1 - x0);
        for (let s = 0; s < L; s += 2.2) {
          const x = x0 + (x1 - x0) * (s / L), y = y0 + (y1 - y0) * (s / L);
          const v = 62 + R() * 56;
          g.strokeStyle = rgb(v * 0.74, v, v * 0.72);
          g.lineWidth = 1.1 + R() * 0.6;
          const l = 14 + R() * 12;
          nd(x, y, dir - 0.6 - R() * 0.5, l);
          nd(x, y, dir + 0.6 + R() * 0.5, l);
        }
      }
    }
    if (snow) {
      const R2 = W3.rng(9);
      for (let i = 0; i < 55; i++) {
        const tw = twigs[Math.floor(R2() * twigs.length)];
        const p = tw[Math.floor(R2() * (tw.length - 1))];
        const pts = polyPts(8 + R2() * 16, 5 + R2() * 9, 9, 0.35, R2);
        polyPath(g, pts, p[0] + (R2() - 0.5) * 30, p[1] + (R2() - 0.5) * 20);
        const v = 225 + R2() * 30;
        g.fillStyle = rgb(v, v, v + 4);
        g.fill();
      }
    }
    return { c, alpha: true };
  }
  function leafCard(o) {
    // twigs with leaves; o: {seed, n, len:[a,b], wid, shape:'oval'|'lance'|'palm', pal:[[r,g,b],...], twig}
    const S = 256, R = W3.rng(o.seed || 31);
    const { c, g } = card(S);
    const ends = [];
    const br = (x, y, a, l, w, d) => {
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
      g.strokeStyle = o.twig || '#3a3026';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x1, y1);
      g.stroke();
      for (let k = 0.3; k <= 1; k += 0.35) ends.push([x + (x1 - x) * k, y + (y1 - y) * k, a]);
      if (d > 0) {
        br(x1, y1, a - 0.5 - R() * 0.3, l * 0.7, w * 0.7, d - 1);
        br(x1, y1, a + 0.5 + R() * 0.3, l * 0.7, w * 0.7, d - 1);
      }
    };
    br(128, 250, -Math.PI / 2 + (R() - 0.5) * 0.3, 70, 3, 3);
    const n = o.n || 160;
    for (let i = 0; i < n; i++) {
      const e = ends[Math.floor(R() * ends.length)];
      const x = e[0] + (R() - 0.5) * 50, y = e[1] + (R() - 0.5) * 50;
      if (x < 8 || x > S - 8 || y < 8 || y > S - 8) continue;
      const a = e[2] + (R() - 0.5) * 2.4;
      const l = o.len[0] + R() * (o.len[1] - o.len[0]);
      const col = o.pal[Math.floor(R() * o.pal.length)];
      const v = 0.75 + R() * 0.4;
      g.fillStyle = rgb(col[0] * v, col[1] * v, col[2] * v);
      g.save();
      g.translate(x, y);
      g.rotate(a);
      if (o.shape === 'palm') {
        for (let k = -2; k <= 2; k++) {
          g.save();
          g.rotate(k * 0.42);
          g.beginPath();
          g.ellipse(l * 0.5 * (1 - Math.abs(k) * 0.12), 0, l * 0.5 * (1 - Math.abs(k) * 0.12), l * 0.16, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      } else {
        g.beginPath();
        g.ellipse(l * 0.5, 0, l * 0.5, l * (o.shape === 'lance' ? 0.12 : 0.34), 0, 0, TAU);
        g.fill();
        // midrib
        g.strokeStyle = 'rgba(0,0,0,0.18)';
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(1, 0);
        g.lineTo(l * 0.95, 0);
        g.stroke();
      }
      g.restore();
    }
    return { c, alpha: true };
  }
  TDEF.leafBirchAutumn = () => leafCard({ seed: 41, n: 170, len: [9, 14], pal: [[210, 170, 60], [190, 150, 50], [170, 140, 70], [150, 150, 70], [200, 120, 50], [120, 130, 60]] });
  TDEF.leafBirchSpring = () => leafCard({ seed: 42, n: 90, len: [5, 9], pal: [[150, 180, 90], [130, 170, 80], [170, 190, 110]] });
  TDEF.leafSummer = () => leafCard({ seed: 43, n: 190, len: [10, 17], pal: [[70, 96, 50], [60, 86, 46], [86, 106, 60], [54, 74, 40]] });
  TDEF.leafChestnut = () => leafCard({ seed: 44, n: 60, len: [26, 36], shape: 'palm', pal: [[66, 92, 46], [58, 82, 42], [80, 100, 54]] });
  TDEF.leafOlive = () => leafCard({ seed: 45, n: 260, len: [14, 22], shape: 'lance', pal: [[92, 104, 80], [120, 130, 110], [160, 170, 150], [80, 92, 70]] });
  TDEF.twigs = () => {
    // fine bare twigs (256 px ~ 1.5 m)
    const S = 256, R = W3.rng(51);
    const { c, g } = card(S);
    const br = (x, y, a, l, w, d) => {
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
      g.strokeStyle = '#2e2824';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + x1) / 2 + (R() - 0.5) * l * 0.3, (y + y1) / 2, x1, y1);
      g.stroke();
      if (d > 0) {
        const k = 2 + (R() < 0.4 ? 1 : 0);
        for (let i = 0; i < k; i++) br(x1, y1, a + (R() - 0.5) * 1.3, l * (0.6 + R() * 0.2), Math.max(0.6, w * 0.65), d - 1);
      }
    };
    br(128, 255, -Math.PI / 2, 60, 3.2, 5);
    return { c, alpha: true };
  };
  TDEF.grass = () => grassCard(61, 110);
  function grassCard(seed, n) {
    // blades from the bottom edge (256 x 512 px ~ 0.5 x 1 m); luminance only, tinted per use
    const Sx = 256, Sy = 512, R = W3.rng(seed);
    const { c, g } = card(Sx, Sy);
    for (let i = 0; i < n; i++) {
      const x0 = 10 + R() * (Sx - 20), hgt = Sy * (0.35 + R() * 0.62), w = 2.5 + R() * 4.5;
      const bend = (R() - 0.5) * 110;
      const v = 120 + R() * 110;
      const gr = g.createLinearGradient(0, Sy, 0, Sy - hgt);
      gr.addColorStop(0, rgb(v * 0.62, v * 0.62, v * 0.58));
      gr.addColorStop(0.5, rgb(v * 0.88, v * 0.88, v * 0.84));
      gr.addColorStop(1, rgb(v, v, v * 0.92));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x0 - w / 2, Sy);
      g.quadraticCurveTo(x0 - w / 2 + bend * 0.3, Sy - hgt * 0.6, x0 + bend, Sy - hgt);
      g.quadraticCurveTo(x0 + w / 2 + bend * 0.3, Sy - hgt * 0.6, x0 + w / 2, Sy);
      g.closePath();
      g.fill();
    }
    return { c, alpha: true };
  }
  TDEF.frond = () => {
    // a coconut palm frond: rachis with drooping leaflets (128 x 512)
    const Sx = 128, Sy = 512, R = W3.rng(71);
    const { c, g } = card(Sx, Sy);
    g.strokeStyle = '#6a6040';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(64, 512);
    g.lineTo(64, 8);
    g.stroke();
    for (let y = 500; y > 14; y -= 7) {
      const k = y / 512, l = 26 + 36 * Math.sin(k * Math.PI) ** 0.6;
      for (const s of [-1, 1]) {
        const v = 60 + R() * 50;
        g.strokeStyle = R() < 0.08 ? rgb(v * 1.4, v * 1.2, v * 0.6) : rgb(v * 0.8, v, v * 0.6);
        g.lineWidth = 2.6 + R() * 1.6;
        g.beginPath();
        g.moveTo(64, y);
        g.quadraticCurveTo(64 + s * l * 0.6, y + 2, 64 + s * l, y + 10 + R() * 8);
        g.stroke();
      }
    }
    return { c, alpha: true };
  };

  /* ---- ground */
  TDEF.forestFloor = () => {
    // needle litter, moss and sand (1024 px ~ 3 m)
    const S = 1024, R = W3.rng(81);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 81, ramp: (n) => {
      const m = sstep(0.42, 0.62, n);
      return [lerp(92, 50, m), lerp(70, 58, m), lerp(50, 36, m)];
    } });
    for (let i = 0; i < 14000; i++) {
      const x = R() * S, y = R() * S, a = R() * TAU, l = 6 + R() * 12;
      const v = 60 + R() * 90;
      g.strokeStyle = rgba(v * 1.25, v * 0.9, v * 0.6, 0.5 + R() * 0.45);
      g.lineWidth = 1 + R() * 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 160; i++) {
      const x = R() * S, y = R() * S, a = R() * TAU, l = 20 + R() * 70;
      g.strokeStyle = rgba(40, 30, 22, 0.8);
      g.lineWidth = 1.5 + R() * 2.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const x = R() * S, y = R() * S;
      g.fillStyle = 'rgba(70,48,30,0.95)';
      g.beginPath();
      g.ellipse(x, y, 8 + R() * 4, 5 + R() * 2, R() * 3, 0, TAU);
      g.fill();
    }
    specks(g, S, R, 9000, '20,16,10', 0.05, 0.35, 1, 3);
    return { c };
  };
  TDEF.mud = () => {
    const S = 1024, R = W3.rng(82);
    const c = cv(S), g = c.getContext('2d');
    const r = cv(S), gr = r.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 82, ramp: (n) => [62 + n * 60, 54 + n * 50, 44 + n * 40] });
    // wet: smooth where the mud is dark (roughness map)
    noiseLayer(gr, S, { P: 3, oct: 4, seed: 83, ramp: (n) => {
      const v = 60 + sstep(0.38, 0.6, n) * 190;
      return [v, v, v];
    } });
    for (let i = 0; i < 2600; i++) {
      const x = R() * S, y = R() * S, rr = 1 + R() * 4;
      const v = 90 + R() * 80;
      g.fillStyle = rgb(v, v * 0.95, v * 0.88);
      g.beginPath();
      g.ellipse(x, y, rr, rr * 0.7, R() * 3, 0, TAU);
      g.fill();
    }
    // boot / wheel scuffs
    for (let i = 0; i < 90; i++) {
      const x = R() * S, y = R() * S, a = R() * TAU;
      g.strokeStyle = 'rgba(30,24,18,0.35)';
      g.lineWidth = 3 + R() * 8;
      g.beginPath();
      g.arc(x, y, 30 + R() * 90, a, a + 0.4 + R() * 0.6);
      g.stroke();
    }
    specks(g, S, R, 8000, '20,16,12', 0.05, 0.3, 1, 3);
    return { c, r };
  };
  TDEF.sand = () => {
    const S = 1024, R = W3.rng(84);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 84, ramp: (n) => [150 + n * 60, 132 + n * 56, 100 + n * 48] });
    // wind ripples
    for (let i = 0; i < 180; i++) {
      const y0 = R() * S, amp = 4 + R() * 10, ph = R() * TAU, k = 1 + Math.floor(R() * 3);
      g.strokeStyle = R() < 0.5 ? 'rgba(90,76,56,0.18)' : 'rgba(230,214,180,0.16)';
      g.lineWidth = 2 + R() * 3;
      g.beginPath();
      for (let x = 0; x <= S; x += 16) g.lineTo(x, y0 + Math.sin((x / S) * TAU * k + ph) * amp);
      g.stroke();
    }
    for (let i = 0; i < 900; i++) {
      const x = R() * S, y = R() * S, rr = 1.5 + R() * 4;
      const v = 80 + R() * 110;
      g.fillStyle = rgb(v, v * 0.94, v * 0.84);
      g.beginPath();
      g.ellipse(x, y, rr, rr * 0.7, R() * 3, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 20; i++) blob(g, S, R() * S, R() * S, 60 + R() * 160, `rgba(70,56,40,${0.08 + R() * 0.12})`);
    specks(g, S, R, 12000, '60,50,36', 0.05, 0.3, 1, 2);
    specks(g, S, R, 5000, '240,230,210', 0.05, 0.25, 1, 2);
    return { c };
  };
  TDEF.sandSlope = () => {
    // eroded sand/loess wall: strata and vertical rills (1024 px ~ 4 m)
    const S = 1024, R = W3.rng(85);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    noiseLayer(g, S, { P: 2, Py: 8, oct: 4, seed: 85, ramp: (n, x, y) => {
      const band = Math.sin(y * TAU * 7 + n * 3) * 0.5 + 0.5;
      return [140 + n * 50 + band * 18, 122 + n * 46 + band * 14, 92 + n * 40 + band * 8];
    } });
    gh.fillStyle = '#909090';
    gh.fillRect(0, 0, S, S);
    for (let i = 0; i < 300; i++) {
      let x = R() * S, y = R() * S * 0.4;
      const w = 1 + R() * 5, l = 120 + R() * 600;
      const pts = [[x, y]];
      for (let s = 0; s < l; s += 20) {
        x += (R() - 0.5) * 8;
        y += 20;
        pts.push([x, y]);
      }
      for (const [gg, col, lw] of [[g, `rgba(70,56,40,${0.2 + R() * 0.3})`, w], [gh, 'rgba(30,30,30,0.7)', w * 1.4]]) {
        gg.strokeStyle = col;
        gg.lineWidth = lw;
        for (const oy of [0, -S]) {
          gg.beginPath();
          pts.forEach((p, k) => (k ? gg.lineTo(p[0], p[1] + oy) : gg.moveTo(p[0], p[1] + oy)));
          gg.stroke();
        }
      }
    }
    for (let i = 0; i < 700; i++) {
      const x = R() * S, y = R() * S, rr = 1.5 + R() * 5;
      const v = 70 + R() * 120;
      g.fillStyle = rgb(v, v * 0.92, v * 0.8);
      g.beginPath();
      g.ellipse(x, y, rr, rr * 0.8, 0, 0, TAU);
      g.fill();
    }
    specks(g, S, R, 10000, '50,40,28', 0.05, 0.3, 1, 2);
    return { c, h };
  };
  TDEF.snow = () => {
    const S = 512, R = W3.rng(86);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 86, ramp: (n) => [206 + n * 46, 212 + n * 42, 222 + n * 34] });
    for (let i = 0; i < 70; i++) {
      const y0 = R() * S, amp = 3 + R() * 8, ph = R() * TAU, k = 1 + Math.floor(R() * 2);
      g.strokeStyle = R() < 0.5 ? 'rgba(150,164,184,0.14)' : 'rgba(255,255,255,0.18)';
      g.lineWidth = 2 + R() * 4;
      g.beginPath();
      for (let x = 0; x <= S; x += 16) g.lineTo(x, y0 + Math.sin((x / S) * TAU * k + ph) * amp);
      g.stroke();
    }
    specks(g, S, R, 3000, '150,160,176', 0.05, 0.2, 1, 2);
    specks(g, S, R, 1500, '255,255,255', 0.2, 0.6, 1, 1.5);
    return { c };
  };
  TDEF.grassGround = () => groundGrass(87, [58, 70, 38], [96, 104, 58]);
  TDEF.dryGround = () => groundGrass(88, [100, 90, 60], [150, 136, 92]);
  function groundGrass(seed, lo, hi) {
    const S = 1024, R = W3.rng(seed);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed, ramp: (n) => [lerp(lo[0], hi[0], n) * 0.8, lerp(lo[1], hi[1], n) * 0.8, lerp(lo[2], hi[2], n) * 0.8] });
    for (let i = 0; i < 26000; i++) {
      const x = R() * S, y = R() * S, a = -Math.PI / 2 + (R() - 0.5) * 1.6, l = 4 + R() * 12;
      const k = R(), v = 0.55 + R() * 0.7;
      g.strokeStyle = rgba(lerp(lo[0], hi[0], k) * v, lerp(lo[1], hi[1], k) * v, lerp(lo[2], hi[2], k) * v, 0.6 + R() * 0.4);
      g.lineWidth = 1 + R() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    specks(g, S, R, 6000, '20,20,10', 0.05, 0.3, 1, 3);
    return { c };
  }
  TDEF.dirt = () => {
    const S = 1024, R = W3.rng(89);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 89, ramp: (n) => [118 + n * 64, 102 + n * 58, 80 + n * 50] });
    for (let i = 0; i < 1800; i++) {
      const x = R() * S, y = R() * S, rr = 1.5 + R() * 5;
      const v = 70 + R() * 120;
      g.fillStyle = rgb(v, v * 0.94, v * 0.86);
      g.beginPath();
      g.ellipse(x, y, rr, rr * 0.75, R() * 3, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = 'rgba(50,40,30,0.35)';
      g.lineWidth = 1;
      let x = R() * S, y = R() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (R() - 0.5) * 40;
        y += (R() - 0.5) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    specks(g, S, R, 12000, '40,32,24', 0.05, 0.3, 1, 2.5);
    return { c };
  };
  TDEF.gravel = () => {
    // railway ballast: angular granite chips (1024 px ~ 1.2 m)
    const S = 1024, R = W3.rng(90);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = '#1e1c1a';
    g.fillRect(0, 0, S, S);
    gh.fillStyle = '#000';
    gh.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const x = R() * S, y = R() * S, rr = 10 + R() * 16;
      const pts = polyPts(rr, rr * (0.6 + R() * 0.4), 5 + Math.floor(R() * 3), 0.3, R, R() * 3);
      const v = 90 + R() * 90, t = R();
      const base = [v * (1 + t * 0.08), v * (0.97 + t * 0.03), v * (0.92 - t * 0.04)];
      wrap(S, x, y, rr * 1.4, (X, Y) => {
        polyPath(g, pts, X, Y);
        const gr = g.createLinearGradient(X - rr, Y - rr, X + rr, Y + rr);
        gr.addColorStop(0, rgb(base[0] * 1.25, base[1] * 1.25, base[2] * 1.25));
        gr.addColorStop(1, rgb(base[0] * 0.55, base[1] * 0.55, base[2] * 0.55));
        g.fillStyle = gr;
        g.fill();
        polyPath(gh, pts, X, Y);
        const hr = gh.createRadialGradient(X, Y, 0, X, Y, rr);
        hr.addColorStop(0, '#fff');
        hr.addColorStop(1, '#555');
        gh.fillStyle = hr;
        gh.fill();
      });
    }
    specks(g, S, R, 8000, '10,10,10', 0.1, 0.4, 1, 2);
    specks(g, S, R, 3000, '220,215,205', 0.08, 0.3, 1, 2);
    return { c, h };
  };
  TDEF.stoneFloor = () => {
    // honed granite slabs, 1 m (1024 px ~ 2 m)
    const S = 1024, R = W3.rng(91);
    const c = cv(S), g = c.getContext('2d');
    const r = cv(S), gr = r.getContext('2d');
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++) {
        const v = 52 + R() * 16;
        g.fillStyle = rgb(v, v * 0.98, v * 0.96);
        g.fillRect(a * 512, b * 512, 512, 512);
      }
    specks(g, S, R, 60000, '20,20,20', 0.2, 0.7, 1, 3);
    specks(g, S, R, 30000, '150,146,140', 0.15, 0.5, 1, 2.5);
    specks(g, S, R, 4000, '200,190,180', 0.2, 0.5, 1, 2);
    gr.fillStyle = '#2a2a2a';
    gr.fillRect(0, 0, S, S);
    noiseLayer(gr, S, { P: 3, oct: 4, seed: 92, alpha: 0.6, ramp: (n) => [30 + n * 80, 30 + n * 80, 30 + n * 80] });
    for (const k of [0, 512]) {
      g.fillStyle = 'rgba(8,8,8,0.9)';
      g.fillRect(k, 0, 3, S);
      g.fillRect(0, k, S, 3);
      gr.fillStyle = '#e0e0e0';
      gr.fillRect(k, 0, 4, S);
      gr.fillRect(0, k, S, 4);
    }
    return { c, r };
  };
  TDEF.tuff = () => {
    // volcanic tuff cut by picks: yellow-grey, porous, gouged (1024 px ~ 3 m)
    const S = 1024, R = W3.rng(93);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 93, ramp: (n) => [132 + n * 64, 112 + n * 56, 82 + n * 44] });
    gh.fillStyle = '#9a9a9a';
    gh.fillRect(0, 0, S, S);
    noiseLayer(gh, S, { P: 3, oct: 4, seed: 94, alpha: 0.7, ramp: (n) => [70 + n * 150, 70 + n * 150, 70 + n * 150] });
    for (let i = 0; i < 1500; i++) {
      const x = R() * S, y = R() * S, rr = 10 + R() * 26, a0 = -0.6 + R() * 1.2 + (R() < 0.5 ? Math.PI : 0);
      wrap(S, x, y, rr, (X, Y) => {
        g.strokeStyle = 'rgba(60,46,30,0.16)';
        g.lineWidth = 2 + R() * 3;
        g.beginPath();
        g.arc(X, Y, rr, a0, a0 + 0.9);
        g.stroke();
        g.strokeStyle = 'rgba(230,210,170,0.14)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(X, Y - 2, rr, a0, a0 + 0.9);
        g.stroke();
        gh.strokeStyle = 'rgba(20,20,20,0.6)';
        gh.lineWidth = 5;
        gh.beginPath();
        gh.arc(X, Y, rr, a0, a0 + 0.9);
        gh.stroke();
      });
    }
    for (let i = 0; i < 3200; i++) {
      const x = R() * S, y = R() * S, rr = 0.8 + R() * 2.2;
      g.fillStyle = rgba(52, 40, 28, 0.2 + R() * 0.3);
      g.beginPath();
      g.arc(x, y, rr, 0, TAU);
      g.fill();
      gh.fillStyle = 'rgba(0,0,0,0.7)';
      gh.beginPath();
      gh.arc(x, y, rr, 0, TAU);
      gh.fill();
    }
    // pale pumice and dark scoria inclusions
    for (let i = 0; i < 400; i++) {
      const x = R() * S, y = R() * S, rr = 2 + R() * 6;
      g.fillStyle = R() < 0.5 ? 'rgba(220,210,180,0.35)' : 'rgba(50,40,32,0.3)';
      g.beginPath();
      g.ellipse(x, y, rr, rr * 0.7, R() * 3, 0, TAU);
      g.fill();
    }
    return { c, h };
  };
  TDEF.limestone = () => {
    // porous coral limestone (1024 px ~ 3 m)
    const S = 1024, R = W3.rng(95);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 95, ramp: (n) => [150 + n * 70, 144 + n * 66, 128 + n * 60] });
    gh.fillStyle = '#a0a0a0';
    gh.fillRect(0, 0, S, S);
    noiseLayer(gh, S, { P: 4, oct: 5, seed: 96, alpha: 0.8, ramp: (n) => [50 + n * 180, 50 + n * 180, 50 + n * 180] });
    for (let i = 0; i < 70; i++) blob(g, S, R() * S, R() * S, 20 + R() * 90, `rgba(40,42,34,${0.1 + R() * 0.25})`);
    for (let i = 0; i < 7000; i++) {
      const x = R() * S, y = R() * S, rr = 1 + R() * R() * 7;
      g.fillStyle = rgba(30, 28, 24, 0.55 + R() * 0.4);
      g.beginPath();
      g.ellipse(x, y, rr, rr * (0.6 + R() * 0.4), R() * 3, 0, TAU);
      g.fill();
      gh.fillStyle = 'rgba(0,0,0,0.85)';
      gh.beginPath();
      gh.ellipse(x, y, rr, rr * 0.8, 0, 0, TAU);
      gh.fill();
    }
    return { c, h };
  };
  TDEF.rock = () => {
    const S = 1024, R = W3.rng(97);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    noiseLayer(g, S, { P: 3, Py: 6, oct: 5, seed: 97, ramp: (n, x, y) => {
      const b = Math.sin(y * TAU * 5 + n * 5) * 0.5 + 0.5;
      return [96 + n * 70 + b * 12, 92 + n * 64 + b * 10, 84 + n * 56 + b * 8];
    } });
    noiseLayer(gh, S, { P: 3, Py: 6, oct: 5, seed: 98, ramp: (n) => [n * 255, n * 255, n * 255] });
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(20,18,16,${0.3 + R() * 0.4})`;
      g.lineWidth = 1 + R() * 2;
      let x = R() * S, y = R() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (R() - 0.3) * 60;
        y += (R() - 0.5) * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    specks(g, S, R, 8000, '20,18,16', 0.05, 0.3, 1, 3);
    return { c, h };
  };

  /* ---- walls */
  TDEF.brick = () => brickTex(101, [118, 58, 44], 0);
  TDEF.brickDark = () => brickTex(102, [92, 50, 40], 0.25);
  function brickTex(seed, base, soot) {
    // 1024 px ~ 2 m: 32 courses of 25 x 6.5 cm bricks, stretcher bond with header courses
    const S = 1024, R = W3.rng(seed);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = '#8a8276';
    g.fillRect(0, 0, S, S);
    gh.fillStyle = '#303030';
    gh.fillRect(0, 0, S, S);
    const ch = 32;
    for (let r = 0; r < S / ch; r++) {
      const header = r % 6 === 5;
      const bw = header ? 64 : 128;
      const off = header ? 0 : (r % 2) * 64;
      for (let k = -1; k < S / bw + 1; k++) {
        const x = k * bw + off, y = r * ch;
        const burnt = R() < 0.12, pale = R() < 0.08;
        const v = 0.8 + R() * 0.4;
        let col = [base[0] * v, base[1] * v, base[2] * v];
        if (burnt) col = [col[0] * 0.55, col[1] * 0.6, col[2] * 0.68];
        if (pale) col = [col[0] * 1.3, col[1] * 1.4, col[2] * 1.45];
        const X = ((x % S) + S) % S;
        for (const ox of [0, -S]) {
          g.fillStyle = rgb(col[0], col[1], col[2]);
          g.fillRect(X + ox + 3, y + 3, bw - 5, ch - 5);
          gh.fillStyle = '#d0d0d0';
          gh.fillRect(X + ox + 4, y + 4, bw - 7, ch - 7);
          gh.fillStyle = '#ffffff';
          gh.fillRect(X + ox + 7, y + 7, bw - 13, ch - 13);
          for (let q = 0; q < 10; q++) {
            g.fillStyle = `rgba(0,0,0,${R() * 0.15})`;
            g.fillRect(X + ox + 3 + R() * (bw - 10), y + 3 + R() * (ch - 8), 2 + R() * 8, 1 + R() * 3);
          }
          g.fillStyle = 'rgba(255,230,210,0.07)';
          g.fillRect(X + ox + 3, y + 3, bw - 5, 3);
        }
      }
    }
    specks(g, S, R, 9000, '30,20,16', 0.05, 0.3, 1, 2.5);
    for (let i = 0; i < 40; i++) blob(g, S, R() * S, R() * S, 40 + R() * 180, `rgba(20,16,14,${0.05 + R() * 0.1 + soot * 0.2})`);
    for (let i = 0; i < 16; i++) blob(g, S, R() * S, R() * S, 30 + R() * 100, `rgba(200,190,170,${0.03 + R() * 0.06})`);
    return { c, h };
  }
  TDEF.plasterOld = () => {
    // weathered render: broad mottling, rain streaks from the top, a few losses down to the brick (1024 px ~ 4 m)
    const S = 1024, R = W3.rng(103);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 103, ramp: (n) => [170 + n * 64, 166 + n * 62, 156 + n * 58] });
    noiseLayer(g, S, { P: 2, oct: 3, seed: 104, op: 'multiply', alpha: 0.5, ramp: (n) => [200 + n * 55, 196 + n * 55, 188 + n * 55] });
    gh.fillStyle = '#c8c8c8';
    gh.fillRect(0, 0, S, S);
    noiseLayer(gh, S, { P: 8, oct: 4, seed: 105, alpha: 0.35, ramp: (n) => [100 + n * 150, 100 + n * 150, 100 + n * 150] });
    for (let i = 0; i < 30; i++) {
      const x = R() * S, y = R() * S * 0.6, l = 120 + R() * 400, w = 8 + R() * 40;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(60,54,44,${0.06 + R() * 0.1})`);
      gr.addColorStop(1, 'rgba(60,54,44,0)');
      g.fillStyle = gr;
      for (const ox of [-S, 0, S]) g.fillRect(x + ox, y, w, l);
    }
    for (let i = 0; i < 3; i++) {
      const x = R() * S, y = S * (0.55 + R() * 0.4), rx = 40 + R() * 90, ry = 26 + R() * 50;
      const pts = polyPts(rx, ry, 14, 0.45, R);
      wrap(S, x, y, rx * 1.5, (X, Y) => {
        // a halo of loosened, paler render around the loss
        polyPath(g, pts.map(([px, py]) => [px * 1.25, py * 1.25]), X, Y);
        g.fillStyle = 'rgba(214,208,196,0.35)';
        g.fill();
        g.save();
        polyPath(g, pts, X, Y);
        g.clip();
        g.fillStyle = '#9a8c7c';
        g.fillRect(X - rx * 2, Y - ry * 2, rx * 4, ry * 4);
        for (let yy = Math.floor((Y - ry * 2) / 16) * 16; yy < Y + ry * 2; yy += 16) {
          const off = (yy / 16) % 2 ? 32 : 0;
          for (let xx = X - rx * 2 - 64 + off; xx < X + rx * 2; xx += 64) {
            const v = 0.85 + R() * 0.3;
            g.fillStyle = rgb(162 * v, 124 * v, 104 * v);
            g.fillRect(xx + 2, yy + 2, 60, 12);
          }
        }
        // remnants of render clinging inside the loss
        for (let k = 0; k < 6; k++) blob(g, S, X + (R() - 0.5) * rx * 1.4, Y + (R() - 0.5) * ry * 1.4, 8 + R() * 20, 'rgba(180,172,160,0.6)');
        g.restore();
        polyPath(gh, pts, X, Y);
        gh.fillStyle = '#707070';
        gh.fill();
      });
    }
    specks(g, S, R, 6000, '50,46,40', 0.04, 0.16, 1, 2.2);
    for (let i = 0; i < 10; i++) {
      g.strokeStyle = `rgba(50,46,40,${0.15 + R() * 0.2})`;
      g.lineWidth = 0.8;
      let x = R() * S, y = R() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (R() - 0.5) * 36;
        y += R() * 26;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    return { c, h };
  };
  TDEF.plaster = () => {
    // sound render, weathered and stained, no losses (1024 px ~ 4 m)
    const S = 1024, R = W3.rng(141);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 141, ramp: (n) => [182 + n * 56, 178 + n * 54, 168 + n * 50] });
    for (let i = 0; i < 20; i++) {
      const x = R() * S, y = R() * S, l = 80 + R() * 300, w = 6 + R() * 26;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(50,46,40,${0.06 + R() * 0.1})`);
      gr.addColorStop(1, 'rgba(50,46,40,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, w, l);
    }
    for (let i = 0; i < 30; i++) blob(g, S, R() * S, R() * S, 30 + R() * 140, `rgba(${R() < 0.6 ? '60,56,50' : '230,226,215'},${0.04 + R() * 0.06})`);
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = `rgba(40,36,30,${0.15 + R() * 0.2})`;
      g.lineWidth = 0.8;
      let x = R() * S, y = R() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (R() - 0.5) * 34;
        y += R() * 24;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    specks(g, S, R, 9000, '40,36,30', 0.03, 0.14, 1, 2.5);
    return { c };
  };
  TDEF.whitewash = () => {
    const S = 1024, R = W3.rng(104);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 104, ramp: (n) => [208 + n * 40, 204 + n * 40, 192 + n * 40] });
    for (let i = 0; i < 26; i++) {
      const x = R() * S, y = R() * S, l = 60 + R() * 260, w = 4 + R() * 22;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(90,80,64,${0.06 + R() * 0.1})`);
      gr.addColorStop(1, 'rgba(90,80,64,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, w, l);
    }
    for (let i = 0; i < 12; i++) blob(g, S, R() * S, R() * S, 40 + R() * 120, `rgba(${R() < 0.5 ? '170,150,110' : '140,150,160'},${0.06 + R() * 0.08})`);
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = `rgba(60,54,46,${0.18 + R() * 0.2})`;
      g.lineWidth = 0.8;
      let x = R() * S, y = R() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (R() - 0.5) * 30;
        y += R() * 24;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    specks(g, S, R, 7000, '60,54,46', 0.03, 0.15, 1, 2);
    return { c };
  };
  TDEF.fieldstone = () => fieldstoneTex(105, 0);
  TDEF.fieldstoneDark = () => fieldstoneTex(106, 1);
  function fieldstoneTex(seed, dark) {
    // rubble masonry: rounded granite/limestone stones in lime mortar (1024 px ~ 2.5 m)
    const S = 1024, R = W3.rng(seed);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = dark ? '#5a5650' : '#8a8274';
    g.fillRect(0, 0, S, S);
    specks(g, S, R, 9000, '40,36,30', 0.1, 0.3, 1, 3);
    gh.fillStyle = '#202020';
    gh.fillRect(0, 0, S, S);
    const N = 11;
    for (let r = 0; r < N; r++)
      for (let k = 0; k < N; k++) {
        const cx = ((k + 0.5 + (R() - 0.5) * 0.5) / N) * S, cy = ((r + 0.5 + (R() - 0.5) * 0.4) / N) * S;
        const rx = (S / N) * (0.42 + R() * 0.2), ry = (S / N) * (0.3 + R() * 0.18);
        const pts = polyPts(rx, ry, 9, 0.22, R, (R() - 0.5) * 0.3);
        const v = (dark ? 110 : 150) + R() * 60, t = R();
        const col = [v * (1 + t * 0.1), v * (0.97 + t * 0.02), v * (0.9 - t * 0.05)];
        wrap(S, cx, cy, rx * 1.4, (X, Y) => {
          polyPath(g, pts, X, Y);
          const gr = g.createLinearGradient(X - rx, Y - ry, X + rx, Y + ry);
          gr.addColorStop(0, rgb(col[0] * 1.12, col[1] * 1.12, col[2] * 1.12));
          gr.addColorStop(1, rgb(col[0] * 0.72, col[1] * 0.72, col[2] * 0.72));
          g.fillStyle = gr;
          g.fill();
          polyPath(gh, pts, X, Y);
          const hr = gh.createRadialGradient(X, Y, 0, X, Y, Math.max(rx, ry));
          hr.addColorStop(0, '#ffffff');
          hr.addColorStop(1, '#707070');
          gh.fillStyle = hr;
          gh.fill();
        });
      }
    specks(g, S, R, 14000, '30,28,24', 0.05, 0.3, 1, 2.5);
    for (let i = 0; i < 40; i++) blob(g, S, R() * S, R() * S, 30 + R() * 120, `rgba(30,28,24,${0.05 + R() * 0.12})`);
    return { c, h };
  }
  TDEF.boards = () => {
    // vertical boards with battens, weathered (1024 px ~ 2 m)
    const S = 1024, R = W3.rng(107);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    gh.fillStyle = '#808080';
    gh.fillRect(0, 0, S, S);
    let x = 0;
    while (x < S) {
      const w = 90 + R() * 40;
      const v = 0.8 + R() * 0.35;
      g.fillStyle = rgb(112 * v, 100 * v, 84 * v);
      g.fillRect(x, 0, w, S);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(30,24,18,${0.05 + R() * 0.18})`;
        g.lineWidth = 0.6 + R() * 1.8;
        const x0 = x + R() * w, k = 1 + Math.floor(R() * 3), ph = R() * TAU;
        g.beginPath();
        for (let y = 0; y <= S; y += 16) g.lineTo(x0 + Math.sin((y / S) * TAU * k + ph) * 3, y);
        g.stroke();
      }
      if (R() < 0.5) {
        const ky = R() * S;
        g.fillStyle = 'rgba(40,28,20,0.7)';
        g.beginPath();
        g.ellipse(x + w * (0.3 + R() * 0.4), ky, 5 + R() * 5, 8 + R() * 8, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgba(10,8,6,0.9)';
      g.fillRect(x + w - 3, 0, 3, S);
      gh.fillStyle = '#101010';
      gh.fillRect(x + w - 4, 0, 5, S);
      x += w;
    }
    // battens over every second joint
    for (let bx = 60; bx < S; bx += 250) {
      const v = 0.85 + R() * 0.3;
      g.fillStyle = rgb(100 * v, 90 * v, 76 * v);
      g.fillRect(bx, 0, 34, S);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(bx + 34, 0, 5, S);
      gh.fillStyle = '#ffffff';
      gh.fillRect(bx, 0, 34, S);
      for (let y = 40; y < S; y += 200) {
        g.fillStyle = 'rgba(30,30,30,0.9)';
        g.fillRect(bx + 15, y, 4, 4);
      }
    }
    noiseLayer(g, S, { P: 4, oct: 4, seed: 108, op: 'multiply', alpha: 0.5, ramp: (n) => [170 + n * 85, 170 + n * 85, 170 + n * 85] });
    specks(g, S, R, 6000, '20,16,12', 0.05, 0.25, 1, 2);
    return { c, h };
  };
  TDEF.logs = () => {
    // horizontal hewn logs with chinking (1024 px ~ 2 m)
    const S = 1024, R = W3.rng(109);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    const rows = 9, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh, v = 0.8 + R() * 0.35;
      const gr = g.createLinearGradient(0, y, 0, y + rh);
      gr.addColorStop(0, rgb(70 * v, 60 * v, 50 * v));
      gr.addColorStop(0.25, rgb(120 * v, 104 * v, 86 * v));
      gr.addColorStop(0.75, rgb(100 * v, 86 * v, 70 * v));
      gr.addColorStop(1, rgb(46 * v, 38 * v, 30 * v));
      g.fillStyle = gr;
      g.fillRect(0, y, S, rh);
      const hg = gh.createLinearGradient(0, y, 0, y + rh);
      hg.addColorStop(0, '#303030');
      hg.addColorStop(0.35, '#f0f0f0');
      hg.addColorStop(0.7, '#d0d0d0');
      hg.addColorStop(1, '#202020');
      gh.fillStyle = hg;
      gh.fillRect(0, y, S, rh);
      for (let i = 0; i < 30; i++) {
        g.strokeStyle = `rgba(30,24,18,${0.08 + R() * 0.2})`;
        g.lineWidth = 0.7 + R() * 1.5;
        const y0 = y + 8 + R() * (rh - 16), k = 1 + Math.floor(R() * 3), ph = R() * TAU;
        g.beginPath();
        for (let xx = 0; xx <= S; xx += 16) g.lineTo(xx, y0 + Math.sin((xx / S) * TAU * k + ph) * 2.5);
        g.stroke();
      }
      g.fillStyle = 'rgba(150,140,120,0.5)';
      g.fillRect(0, y + rh - 5, S, 4);
    }
    specks(g, S, R, 6000, '20,16,12', 0.05, 0.25, 1, 2);
    return { c, h };
  };
  TDEF.planks = () => {
    // floorboards along u (1024 px ~ 2 m): 12-16 cm boards, joints, nails
    const S = 1024, R = W3.rng(110);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    gh.fillStyle = '#c0c0c0';
    gh.fillRect(0, 0, S, S);
    let y = 0;
    while (y < S) {
      const w = Math.min(S - y, 62 + R() * 22);
      const v = 0.75 + R() * 0.4;
      g.fillStyle = rgb(120 * v, 96 * v, 70 * v);
      g.fillRect(0, y, S, w);
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgba(40,26,14,${0.06 + R() * 0.2})`;
        g.lineWidth = 0.6 + R() * 1.6;
        const y0 = y + R() * w, k = 1 + Math.floor(R() * 3), ph = R() * TAU;
        g.beginPath();
        for (let x = 0; x <= S; x += 16) g.lineTo(x, y0 + Math.sin((x / S) * TAU * k + ph) * 3);
        g.stroke();
      }
      // butt joint somewhere along the board
      const jx = R() * S;
      g.fillStyle = 'rgba(12,8,6,0.9)';
      g.fillRect(jx, y, 3, w);
      g.fillRect(0, y + w - 3, S, 3);
      gh.fillStyle = '#202020';
      gh.fillRect(jx, y, 3, w);
      gh.fillRect(0, y + w - 3, S, 3);
      for (let x = 100; x < S; x += 300) {
        g.fillStyle = 'rgba(20,20,20,0.9)';
        g.fillRect(x, y + w * 0.25, 3, 3);
        g.fillRect(x, y + w * 0.7, 3, 3);
      }
      y += w;
    }
    noiseLayer(g, S, { P: 4, oct: 4, seed: 111, op: 'multiply', alpha: 0.45, ramp: (n) => [175 + n * 80, 175 + n * 80, 175 + n * 80] });
    specks(g, S, R, 5000, '20,14,8', 0.05, 0.25, 1, 2);
    return { c, h };
  };
  TDEF.concrete = () => {
    const S = 1024, R = W3.rng(112);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 5, seed: 112, ramp: (n) => [126 + n * 70, 124 + n * 68, 118 + n * 64] });
    for (let y = 0; y < S; y += 256) {
      g.fillStyle = 'rgba(40,38,34,0.35)';
      g.fillRect(0, y, S, 2);
    }
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = rgba(30, 28, 26, 0.2 + R() * 0.5);
      g.beginPath();
      g.arc(R() * S, R() * S, 0.6 + R() * 2.2, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 24; i++) {
      const x = R() * S, w = 6 + R() * 30, y = R() * S * 0.6, l = 100 + R() * 400;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(40,36,30,${0.1 + R() * 0.2})`);
      gr.addColorStop(1, 'rgba(40,36,30,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, w, l);
    }
    specks(g, S, R, 6000, '30,28,26', 0.05, 0.25, 1, 2.5);
    return { c };
  };
  TDEF.woodDark = () => {
    // varnished desk wood (1024 px ~ 1.2 m)
    const S = 1024, R = W3.rng(113);
    const c = cv(S), g = c.getContext('2d');
    const planks = 4, ph = S / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph, v = 0.8 + R() * 0.3;
      g.fillStyle = rgb(62 * v, 36 * v, 20 * v);
      g.fillRect(0, y0, S, ph);
      for (let i = 0; i < 170; i++) {
        const yy = y0 + R() * ph, a1 = 2 + R() * 7, k1 = 1 + Math.floor(R() * 3), k2 = 3 + Math.floor(R() * 5), p1 = R() * TAU, p2 = R() * TAU;
        g.strokeStyle = R() < 0.72 ? `rgba(14,7,3,${0.05 + R() * 0.2})` : `rgba(150,100,60,${0.03 + R() * 0.07})`;
        g.lineWidth = 0.5 + R() * 2.4;
        g.beginPath();
        for (let x = 0; x <= S; x += 8) {
          const y = yy + Math.sin((x / S) * TAU * k1 + p1) * a1 + Math.sin((x / S) * TAU * k2 + p2) * a1 * 0.35;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(6,3,1,0.85)';
      g.fillRect(0, y0, S, 3);
    }
    specks(g, S, R, 6000, '8,4,2', 0, 0.2, 1, 3);
    return { c };
  };

  /* ---- roofs */
  TDEF.tiles = () => {
    // clay plain tiles (beaver tails), 1024 px ~ 2 m
    const S = 1024, R = W3.rng(114);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = '#2a1a14';
    g.fillRect(0, 0, S, S);
    gh.fillStyle = '#000';
    gh.fillRect(0, 0, S, S);
    const rh = 64, tw = 86;
    for (let r = -1; r < S / rh + 1; r++) {
      const off = (r % 2) * tw * 0.5;
      for (let k = -1; k < S / tw + 1; k++) {
        const x = k * tw + off, y = r * rh;
        const v = 0.7 + R() * 0.45, t = R();
        const col = [150 * v, (72 + t * 18) * v, (54 + t * 8) * v];
        for (const oy of [0, S, -S])
          for (const ox of [0, S, -S]) {
            const X = x + ox, Y = y + oy;
            if (X > S + tw || X < -tw || Y > S + rh * 2 || Y < -rh * 2) continue;
            g.beginPath();
            g.moveTo(X + 2, Y);
            g.lineTo(X + tw - 2, Y);
            g.lineTo(X + tw - 2, Y + rh * 1.3);
            g.quadraticCurveTo(X + tw / 2, Y + rh * 1.62, X + 2, Y + rh * 1.3);
            g.closePath();
            const gr = g.createLinearGradient(0, Y, 0, Y + rh * 1.5);
            gr.addColorStop(0, rgb(col[0] * 0.6, col[1] * 0.6, col[2] * 0.6));
            gr.addColorStop(0.7, rgb(col[0], col[1], col[2]));
            gr.addColorStop(1, rgb(col[0] * 0.85, col[1] * 0.85, col[2] * 0.85));
            g.fillStyle = gr;
            g.fill();
            gh.beginPath();
            gh.moveTo(X + 2, Y);
            gh.lineTo(X + tw - 2, Y);
            gh.lineTo(X + tw - 2, Y + rh * 1.3);
            gh.quadraticCurveTo(X + tw / 2, Y + rh * 1.62, X + 2, Y + rh * 1.3);
            gh.closePath();
            const hg = gh.createLinearGradient(0, Y, 0, Y + rh * 1.5);
            hg.addColorStop(0, '#404040');
            hg.addColorStop(1, '#ffffff');
            gh.fillStyle = hg;
            gh.fill();
          }
      }
    }
    for (let i = 0; i < 50; i++) blob(g, S, R() * S, R() * S, 20 + R() * 90, `rgba(${R() < 0.5 ? '40,44,30' : '20,16,14'},${0.1 + R() * 0.2})`);
    specks(g, S, R, 8000, '20,14,10', 0.05, 0.3, 1, 2.5);
    return { c, h };
  };
  TDEF.shingles = () => {
    const S = 1024, R = W3.rng(115);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    g.fillStyle = '#1a1612';
    g.fillRect(0, 0, S, S);
    gh.fillStyle = '#000';
    gh.fillRect(0, 0, S, S);
    const rh = 48;
    for (let r = 0; r < S / rh; r++) {
      let x = -R() * 40;
      while (x < S) {
        const w = 26 + R() * 34, v = 0.65 + R() * 0.45;
        for (const ox of [0, S]) {
          const X = x - (x + w > S ? ox : 0);
          const gr = g.createLinearGradient(0, r * rh, 0, r * rh + rh);
          gr.addColorStop(0, rgb(50 * v, 44 * v, 38 * v));
          gr.addColorStop(1, rgb(100 * v, 90 * v, 78 * v));
          g.fillStyle = gr;
          g.fillRect(X + 1, r * rh, w - 2, rh - 2);
          gh.fillStyle = gr;
          const hg = gh.createLinearGradient(0, r * rh, 0, r * rh + rh);
          hg.addColorStop(0, '#303030');
          hg.addColorStop(1, '#f0f0f0');
          gh.fillStyle = hg;
          gh.fillRect(X + 1, r * rh, w - 2, rh - 2);
          if (!(x + w > S)) break;
        }
        x += w;
      }
    }
    for (let i = 0; i < 40; i++) blob(g, S, R() * S, R() * S, 20 + R() * 100, `rgba(${R() < 0.5 ? '50,60,40' : '10,8,6'},${0.1 + R() * 0.2})`);
    specks(g, S, R, 6000, '10,8,6', 0.05, 0.3, 1, 2);
    return { c, h };
  };
  TDEF.tin = () => {
    // standing-seam sheet metal roof, painted and rusting (1024 px ~ 2 m)
    const S = 1024, R = W3.rng(116);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 4, seed: 116, ramp: (n) => [92 + n * 50, 96 + n * 50, 94 + n * 46] });
    gh.fillStyle = '#606060';
    gh.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 256) {
      g.fillStyle = 'rgba(200,200,196,0.35)';
      g.fillRect(x, 0, 4, S);
      g.fillStyle = 'rgba(20,20,20,0.5)';
      g.fillRect(x + 4, 0, 5, S);
      gh.fillStyle = '#ffffff';
      gh.fillRect(x - 2, 0, 6, S);
    }
    for (let i = 0; i < 60; i++) {
      const x = R() * S, y = R() * S, l = 40 + R() * 260, w = 3 + R() * 14;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(120,60,30,${0.2 + R() * 0.35})`);
      gr.addColorStop(1, 'rgba(120,60,30,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, w, l);
    }
    specks(g, S, R, 5000, '60,30,16', 0.05, 0.35, 1, 3);
    return { c, h };
  };
  TDEF.tarpaper = () => {
    const S = 512, R = W3.rng(117);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 4, seed: 117, ramp: (n) => [34 + n * 30, 34 + n * 30, 36 + n * 30] });
    for (let y = 0; y < S; y += 128) {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(0, y, S, 3);
      g.fillStyle = 'rgba(120,120,120,0.15)';
      g.fillRect(0, y + 3, S, 2);
    }
    for (let i = 0; i < 30; i++) blob(g, S, R() * S, R() * S, 10 + R() * 50, `rgba(90,90,80,${0.06 + R() * 0.1})`);
    specks(g, S, R, 5000, '120,120,114', 0.05, 0.2, 1, 2);
    return { c };
  };

  /* ---- metal, cloth, leather */
  TDEF.rust = () => {
    const S = 1024, R = W3.rng(118);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 6, seed: 118, ramp: (n) => {
      const k = sstep(0.3, 0.7, n);
      return [lerp(52, 128, k), lerp(34, 62, k), lerp(26, 32, k)];
    } });
    for (let i = 0; i < 40; i++) blob(g, S, R() * S, R() * S, 20 + R() * 90, `rgba(${R() < 0.5 ? '20,16,14' : '60,58,54'},${0.2 + R() * 0.3})`);
    for (let i = 0; i < 900; i++) {
      const x = R() * S, y = R() * S, rr = 2 + R() * 8;
      const pts = polyPts(rr, rr * 0.7, 6, 0.4, R);
      polyPath(g, pts, x, y);
      g.fillStyle = R() < 0.5 ? 'rgba(30,20,14,0.6)' : 'rgba(170,90,44,0.45)';
      g.fill();
    }
    specks(g, S, R, 12000, '20,12,8', 0.1, 0.4, 1, 2.5);
    return { c };
  };
  TDEF.cloth = () => {
    const S = 256, R = W3.rng(119);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 4, seed: 119, res: 128, ramp: (n) => [150 + n * 70, 150 + n * 70, 150 + n * 70] });
    for (let y = 0; y < S; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.06 + R() * 0.06})`;
      g.fillRect(0, y, S, 1);
    }
    for (let x = 0; x < S; x += 2) {
      g.fillStyle = `rgba(255,255,255,${0.03 + R() * 0.04})`;
      g.fillRect(x, 0, 1, S);
    }
    specks(g, S, R, 2000, '0,0,0', 0.05, 0.2, 1, 2);
    return { c };
  };
  TDEF.clothCheck = () => {
    // a woollen shawl or blanket: faded check woven into the cloth
    const S = 256, R = W3.rng(121);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 4, seed: 121, res: 128, ramp: (n) => [176 + n * 50, 170 + n * 48, 160 + n * 46] });
    for (const [off, w, a] of [[0, 18, 0.35], [40, 6, 0.25], [70, 10, 0.3], [100, 4, 0.2]]) {
      g.fillStyle = `rgba(60,44,40,${a})`;
      for (let k = 0; k < S; k += 128) {
        g.fillRect(k + off, 0, w, S);
        g.fillRect(0, k + off, S, w);
      }
    }
    for (let y = 0; y < S; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.05})`;
      g.fillRect(0, y, S, 1);
    }
    specks(g, S, R, 1500, '0,0,0', 0.05, 0.18, 1, 2);
    return { c };
  };
  TDEF.leather = () => {
    const S = 512, R = W3.rng(120);
    const c = cv(S), g = c.getContext('2d');
    noiseLayer(g, S, { P: 6, oct: 5, seed: 120, ramp: (n) => [150 + n * 80, 150 + n * 80, 150 + n * 80] });
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(0,0,0,${0.1 + R() * 0.2})`;
      g.lineWidth = 0.8 + R();
      let x = R() * S, y = R() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (R() - 0.5) * 50;
        y += (R() - 0.5) * 20;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    specks(g, S, R, 14000, '0,0,0', 0.05, 0.2, 1, 2);
    return { c };
  };

  /* ------------------------------------------------------------------ geometry helpers (UVs in metres) */
  const toNI = (g) => (g.index ? g.toNonIndexed() : g);
  /* merge geometries into one (position, normal, uv, and colour when any part is tinted) */
  function merge(list, colors) {
    const flat = list.map(toNI);
    let n = 0;
    for (const g of flat) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
    const wantC = !!colors || flat.some((g) => g.attributes.color);
    const C = wantC ? new Float32Array(n * 3) : null;
    const col = new T.Color();
    let o = 0;
    flat.forEach((g, i) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      const m = g.attributes.position.count;
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      if (C) {
        if (colors && colors[i] != null) {
          col.set(colors[i]);
          for (let k = 0; k < m; k++) {
            C[(o + k) * 3] = col.r;
            C[(o + k) * 3 + 1] = col.g;
            C[(o + k) * 3 + 2] = col.b;
          }
        } else if (g.attributes.color) C.set(g.attributes.color.array, o * 3);
        else C.fill(1, o * 3, (o + m) * 3);
      }
      o += m;
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(P, 3));
    out.setAttribute('normal', new T.BufferAttribute(N, 3));
    out.setAttribute('uv', new T.BufferAttribute(U, 2));
    if (C) out.setAttribute('color', new T.BufferAttribute(C, 3));
    out.computeBoundingSphere();
    return out;
  }
  /* box-projected UVs in metres, chosen by the dominant normal axis */
  function boxUV(g, s = 1) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, nn = g.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) {
        u = p.getX(i);
        v = p.getZ(i);
      } else if (ax >= az) {
        u = p.getZ(i) * Math.sign(nn.getX(i) || 1);
        v = p.getY(i);
      } else {
        u = -p.getX(i) * Math.sign(nn.getZ(i) || 1);
        v = p.getY(i);
      }
      uv[i * 2] = u * s;
      uv[i * 2 + 1] = v * s;
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return g;
  }
  const EUL = (rx, ry, rz) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0));
  /* a box as geometry: metre UVs (world-continuous when wuv), rotated then placed */
  function bx(w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, wuv = false) {
    const g = new T.BoxGeometry(w, h, d);
    if (!wuv) boxUV(g);
    if (rx || ry || rz) g.applyMatrix4(EUL(rx, ry, rz));
    g.translate(x, y, z);
    if (wuv) boxUV(g);
    return g;
  }
  /* a tapered cylinder (r0 bottom, r1 top) standing on y=0..h, metre UVs */
  function cy(r0, r1, h, seg = 10, open = false) {
    const g = new T.CylinderGeometry(r1, r0, h, seg, 1, open);
    const uv = g.attributes.uv;
    const circ = Math.PI * (r0 + r1);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ, uv.getY(i) * h);
    g.translate(0, h / 2, 0);
    return g;
  }
  /* cylinder from point a to point b */
  const _up = () => new T.Vector3(0, 1, 0);
  function cyAB(a, b, r0, r1, seg = 8, open = false) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b);
    const d = B.clone().sub(A);
    const len = d.length();
    const g = cy(r0, r1, len, seg, open);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(_up(), d.normalize()));
    g.translate(A.x, A.y, A.z);
    return g;
  }
  /* a tube through points with radii (and optional per-ring colours): u around, v along, in metres */
  function tube(pts, radii, seg = 8, cols, phase = 0) {
    const n = pts.length;
    const pos = [], nor = [], uv = [], col = [], idx = [];
    const V = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
    let along = 0;
    const tmp = new T.Color();
    let prevN = null;
    for (let i = 0; i < n; i++) {
      const t = (i < n - 1 ? V[i + 1].clone().sub(V[i]) : V[i].clone().sub(V[i - 1])).normalize();
      if (i > 0) along += V[i].distanceTo(V[i - 1]);
      // stable frame: project previous normal
      let N0 = prevN ? prevN.clone().sub(t.clone().multiplyScalar(prevN.dot(t))) : Math.abs(t.y) < 0.9 ? new T.Vector3(0, 1, 0).cross(t) : new T.Vector3(1, 0, 0).cross(t);
      N0.normalize();
      prevN = N0;
      const B0 = t.clone().cross(N0).normalize();
      const r = radii[i];
      if (cols) tmp.set(cols[i]);
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * TAU + phase;
        const nx = N0.x * Math.cos(a) + B0.x * Math.sin(a), ny = N0.y * Math.cos(a) + B0.y * Math.sin(a), nz = N0.z * Math.cos(a) + B0.z * Math.sin(a);
        pos.push(V[i].x + nx * r, V[i].y + ny * r, V[i].z + nz * r);
        nor.push(nx, ny, nz);
        uv.push((k / seg) * TAU * Math.max(0.05, r), along);
        if (cols) col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < seg; k++) {
        const a = i * (seg + 1) + k, b = a + seg + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (cols) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }
  function tint(g, color) {
    const c = new T.Color(color);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  }
  const M4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) =>
    new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(s[0], s[1], s[2]));
  function add(world, geo, material, o = {}) {
    const m = new T.Mesh(geo, material);
    m.castShadow = o.cast !== false;
    m.receiveShadow = o.receive !== false;
    if (o.pos) m.position.set(o.pos[0], o.pos[1], o.pos[2]);
    if (o.ry) m.rotation.y = o.ry;
    (o.parent || world.scene).add(m);
    return m;
  }
  function inst(world, geo, material, mats, o = {}) {
    if (!mats.length) return null;
    const im = new T.InstancedMesh(geo, material, mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    if (o.colors) {
      const c = new T.Color();
      o.colors.forEach((cc, i) => im.setColorAt(i, typeof cc === 'string' ? c.set(cc) : cc));
    }
    im.castShadow = !!o.cast;
    im.receiveShadow = o.receive !== false;
    if (material.userData.alphaMap && o.cast) im.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: material.userData.alphaMap, alphaTest: material.alphaTest, side: T.DoubleSide });
    im.computeBoundingSphere();
    world.scene.add(im);
    return im;
  }

  /* ------------------------------------------------------------------ height fog, forward-scattering haze and wind
     Every lit material of a memorial world is patched: exponential fog plus an analytic height fog
     (dense in hollows and over water, thinning with altitude) whose colour brightens toward the sun,
     and an optional wind sway for grass and leaves (world-space, a pure function of time). */
  const FOG_FRAG = `
#ifdef USE_FOG
  float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  vec3 hfR = vHfW - cameraPosition;
  float hfL = length( hfR );
  float hfK = max( uHF.y, 0.0001 );
  float hfA = uHF.x * exp( clamp( - hfK * ( cameraPosition.y - uHF.z ), -60.0, 60.0 ) );
  float hfX = clamp( - hfK * hfR.y, -60.0, 60.0 );
  float hfI = abs( hfX ) > 0.0001 ? ( exp( hfX ) - 1.0 ) / hfX : 1.0;
  float hfF = 1.0 - exp( - hfA * hfL * hfI );
  fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - hfF );
  vec3 hfV = hfR / max( hfL, 0.001 );
  float hfS = pow( max( dot( hfV, normalize( uHFsun.xyz ) ), 0.0 ), uHFsun.w );
  vec3 hfC = fogColor + uHFsunCol * hfS;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, hfC, fogFactor * uHFmax );
#endif`;
  function patchMat(m, world) {
    if (!m || m.userData.mPatched || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isLineBasicMaterial)) return;
    m.userData.mPatched = true;
    const wind = m.userData.wind;
    const cards = m.side === T.DoubleSide && m.alphaTest > 0;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      sh.uniforms.uHF = world.hf;
      sh.uniforms.uHFsun = world.hfSun;
      sh.uniforms.uHFsunCol = world.hfSunCol;
      sh.uniforms.uHFmax = world.hfMax;
      sh.uniforms.uTime = world.uTime;
      if (wind) sh.uniforms.uWind = { value: new T.Vector4(wind.dx || 1, wind.dz || 0.3, wind.amp || 0.1, wind.h || 1) };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHfW;\nuniform float uTime;\n' + (wind ? 'uniform vec4 uWind;\n' : ''))
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 hfWp = modelMatrix * mvPosition;
` +
            (wind
              ? `{ float wk = clamp( position.y / uWind.w, 0.0, 1.0 ); wk *= wk;
  float ph = dot( hfWp.xz, vec2( 0.21, 0.17 ) );
  float sw = sin( uTime * 1.9 + ph ) * 0.55 + sin( uTime * 3.7 + ph * 2.3 ) * 0.2 + sin( uTime * 0.7 + ph * 0.4 ) * 0.5 + 0.35;
  hfWp.xz += normalize( uWind.xy ) * sw * uWind.z * wk;
  hfWp.y -= abs( sw ) * uWind.z * wk * 0.25; }
`
              : '') +
            `vHfW = hfWp.xyz;
mvPosition = viewMatrix * hfWp;
gl_Position = projectionMatrix * mvPosition;`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHfW;\nuniform vec3 uHF;\nuniform vec4 uHFsun;\nuniform vec3 uHFsunCol;\nuniform float uHFmax;\n')
        .replace('#include <fog_fragment>', FOG_FRAG);
      // foliage and grass cards carry their own (crown or ground) normals: never flip them on back faces
      if (cards) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
      if (prev) prev(sh, r);
    };
    const key = 'mem3d-v1' + (wind ? '-w' : '') + (cards ? '-c' : '');
    m.customProgramCacheKey = () => key;
    m.needsUpdate = true;
  }
  /* Shader programs compile slowly in software GL, so every lit surface is normalised to one
     feature set: instanced (a single instance for static meshes), instance and vertex colours,
     a colour map and a bump map (neutral defaults when a material has none). Matte surfaces then
     share one program, glossy ones another. */
  let DEF_TEX = null;
  function defTex() {
    if (DEF_TEX) return DEF_TEX;
    const w = cv(4), gw = w.getContext('2d');
    gw.fillStyle = '#ffffff';
    gw.fillRect(0, 0, 4, 4);
    const b = cv(4), gb = b.getContext('2d');
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, 4, 4);
    const white = new T.CanvasTexture(w);
    white.colorSpace = T.SRGBColorSpace;
    const flat = new T.CanvasTexture(b);
    return (DEF_TEX = { white, flat });
  }
  const WHITE3 = new Map();
  function whiteColors(g) {
    if (g.attributes.color) return;
    const n = g.attributes.position.count;
    let a = WHITE3.get(n);
    if (!a) {
      a = new Float32Array(n * 3).fill(1);
      WHITE3.set(n, a);
    }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
  }
  function normMat(m) {
    if (m.userData.mNorm || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) return;
    m.userData.mNorm = true;
    const D = defTex();
    if (!m.map) m.map = D.white;
    if (!m.bumpMap) {
      m.bumpMap = D.flat;
      m.bumpScale = 0;
    }
    m.vertexColors = true;
    if (m.side === T.BackSide) m.side = T.DoubleSide;
    m.needsUpdate = true;
  }
  /* a canvas texture that belongs to one world only (signs, pages, flags): freed with that world */
  function ownTex(c) {
    const t = new T.CanvasTexture(c);
    t.userData.memOwn = true;
    return t;
  }
  const TEXKEYS = ['map', 'bumpMap', 'emissiveMap', 'roughnessMap', 'alphaMap'];
  function finish(world) {
    // World.dispose frees geometry and materials; also free the textures made for this world alone
    // (shared procedural textures stay cached for the next scene)
    if (!world.userData) world.userData = {};
    if (!world.userData.memDispose) {
      world.userData.memDispose = true;
      const base = world.dispose.bind(world);
      world.dispose = () => {
        const own = new Set();
        world.scene.traverse((o) => {
          const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          for (const m of ms) for (const k of TEXKEYS) if (m[k] && m[k].userData && m[k].userData.memOwn) own.add(m[k]);
        });
        base();
        own.forEach((t) => t.dispose());
      };
    }
    const swaps = [];
    world.scene.traverse((o) => {
      if (!o.isMesh && !o.isLine) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => patchMat(m, world));
      if (!o.isMesh || Array.isArray(o.material)) return;
      const m = o.material;
      if (!(m.isMeshLambertMaterial || m.isMeshStandardMaterial) || o.geometry.isInstancedBufferGeometry) return;
      normMat(m);
      whiteColors(o.geometry);
      if (o.isInstancedMesh) {
        if (!o.instanceColor) {
          const c = new T.Color(1, 1, 1);
          for (let i = 0; i < o.count; i++) o.setColorAt(i, c);
        }
        return;
      }
      swaps.push(o);
    });
    const I = new T.Matrix4(), c1 = new T.Color(1, 1, 1);
    for (const o of swaps) {
      const im = new T.InstancedMesh(o.geometry, o.material, 1);
      im.setMatrixAt(0, I);
      im.setColorAt(0, c1);
      im.position.copy(o.position);
      im.quaternion.copy(o.quaternion);
      im.scale.copy(o.scale);
      im.castShadow = o.castShadow;
      im.receiveShadow = o.receiveShadow;
      im.renderOrder = o.renderOrder;
      im.visible = o.visible;
      im.frustumCulled = o.frustumCulled;
      if (o.customDepthMaterial) im.customDepthMaterial = o.customDepthMaterial;
      im.userData = o.userData;
      o.geometry.computeBoundingSphere();
      im.computeBoundingSphere();
      const p = o.parent;
      p.add(im);
      p.remove(o);
      if (o.userData.onSwap) o.userData.onSwap(im);
    }
  }
  const windy = (m, o) => ((m.userData.wind = Object.assign({ dx: 1, dz: 0.3, amp: 0.1, h: 1 }, o)), m);

  /* ------------------------------------------------------------------ world, sky, light */
  function mkWorld(o = {}) {
    T = W3.T();
    const world = new W3.World({ fov: o.fov || 35, hemi: 0.3 });
    world.camera.near = o.near || 0.1;
    world.camera.far = o.far || 4000;
    world.scene.fog = new T.FogExp2(new T.Color(o.fog || '#5a6068'), o.fogD == null ? 0.008 : o.fogD);
    world.hf = { value: new T.Vector3(o.hfD || 0, o.hfK || 0.25, o.hfB || 0) };
    world.hfSun = { value: new T.Vector4(0, 0.2, -1, 8) };
    world.hfSunCol = { value: new T.Color(0, 0, 0) };
    world.hfMax = { value: o.fogMax == null ? 1 : o.fogMax };
    world.uTime = { value: 0 };
    world.on((t) => (world.uTime.value = t));
    world.hemi.color.set(o.sky || '#8a929c');
    world.hemi.groundColor.set(o.gnd || '#2a2622');
    world.hemi.intensity = o.hemi == null ? 0.6 : o.hemi;
    world.height = () => 0;
    return world;
  }
  /* forward-scattering tint of the fog toward a light (sun, fire, lamp direction) */
  function fogGlow(world, dir, color, power = 8) {
    const d = new T.Vector3(...dir).normalize();
    world.hfSun.value.set(d.x, d.y, d.z, power);
    world.hfSunCol.value.set(color);
  }
  const SKY_FS = `
    varying vec3 vD;
    uniform vec3 uZen, uHor, uFog, uSunDir, uSunCol, uCLit, uCDark, uGlowDir, uGlowCol, uMoonDir;
    uniform float uSunGlow, uDisc, uCov, uScale, uTime, uSeed, uHaze, uMoon, uStars, uGlowPow, uCloudA, uDrift, uSoft;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
    void main(){
      vec3 d = normalize(vD);
      float e = d.y;
      float eh = max(e, 0.0);
      vec3 col = mix(uHor, uZen, pow(smoothstep(0.0, 0.85, eh), 0.55));
      float sd = max(dot(d, normalize(uSunDir)), 0.0);
      col += uSunCol * (pow(sd, 5.0) * 0.16 + pow(sd, 28.0) * 0.32 + pow(sd, 400.0) * 0.8) * uSunGlow;
      if (e > -0.05) {
        vec2 uv = d.xz / (e + 0.09) * uScale + vec2(uTime * uDrift, uSeed);
        float c = fbm(uv);
        float cov = smoothstep(1.0 - uCov - uSoft * 0.3, 1.0 - uCov + uSoft, c);
        float c2 = fbm(uv + normalize(uSunDir).xz * 0.07);
        float lit = clamp(0.55 + (c - c2) * 5.0, 0.0, 1.0);
        vec3 cc = mix(uCDark, uCLit, lit);
        cc += uSunCol * pow(sd, 9.0) * (1.0 - cov * 0.8) * 0.9 * uSunGlow;
        col = mix(col, cc, cov * smoothstep(-0.03, 0.14, e) * uCloudA);
      }
      float gd = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(uGlowDir)), 0.0);
      col += uGlowCol * pow(gd, uGlowPow) * exp(-eh * 7.0);
      col += uSunCol * smoothstep(0.99955, 0.9998, sd) * uDisc * 2.5;
      if (uMoon > 0.0) {
        float m = max(dot(d, normalize(uMoonDir)), 0.0);
        col += vec3(0.8, 0.85, 0.95) * (smoothstep(0.99992, 0.99996, m) * 1.5 + pow(m, 900.0) * 0.25 + pow(m, 40.0) * 0.05) * uMoon;
      }
      if (uStars > 0.0) {
        vec2 sp = d.xz / (e + 0.25) * 90.0;
        col += vec3(step(0.9975, h2(floor(sp))) * smoothstep(0.08, 0.4, e) * uStars);
      }
      col = mix(col, uFog, 1.0 - smoothstep(-0.03, uHaze, e));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function sky(world, o = {}) {
    const C = (x, d) => new T.Color(x || d);
    const U = {
      uZen: { value: C(o.zen, '#2a3038') },
      uHor: { value: C(o.hor, '#5a6068') },
      uFog: { value: o.fogCol ? C(o.fogCol) : world.scene.fog.color.clone() },
      uSunDir: { value: new T.Vector3(...(o.sunDir || [0.3, 0.2, -1])) },
      uSunCol: { value: C(o.sunCol, '#000000') },
      uSunGlow: { value: o.glow == null ? 1 : o.glow },
      uDisc: { value: o.disc || 0 },
      uCLit: { value: C(o.cLit, '#6a7078') },
      uCDark: { value: C(o.cDark, '#2a3036') },
      uCov: { value: o.cov == null ? 0.6 : o.cov },
      uSoft: { value: o.soft == null ? 0.3 : o.soft },
      uCloudA: { value: o.cloudA == null ? 0.95 : o.cloudA },
      uScale: { value: o.scale || 0.8 },
      uDrift: { value: o.drift == null ? 0.01 : o.drift },
      uTime: world.uTime,
      uSeed: { value: o.seed || 0 },
      uHaze: { value: o.haze == null ? 0.08 : o.haze },
      uMoon: { value: o.moon || 0 },
      uMoonDir: { value: new T.Vector3(...(o.moonDir || [-0.4, 0.35, -1])) },
      uStars: { value: o.stars || 0 },
      uGlowDir: { value: new T.Vector3(...(o.glowDir || [0, 0, -1])) },
      uGlowCol: { value: C(o.glowCol, '#000000') },
      uGlowPow: { value: o.glowPow || 6 },
    };
    const m = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
      fragmentShader: SKY_FS,
    });
    const dome = new T.Mesh(new T.SphereGeometry(1000, 48, 24), m);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    world.scene.add(dome);
    world.skyU = U;
    return U;
  }
  function sunLight(world, dir, color, I, o = {}) {
    const L = new T.DirectionalLight(color, I);
    const c = o.at || [0, 0, 0];
    const d = new T.Vector3(...dir).normalize();
    L.position.set(c[0] + d.x * 300, c[1] + d.y * 300, c[2] + d.z * 300);
    L.target.position.set(c[0], c[1], c[2]);
    world.scene.add(L, L.target);
    if (o.shadow) {
      L.castShadow = true;
      L.shadow.mapSize.set(o.map || 2048, o.map || 2048);
      const s = o.extent || 40;
      // a tight depth range keeps the bias small in world units (no light leaking through walls)
      Object.assign(L.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: Math.max(1, 300 - s * 2 - 40), far: 300 + s * 2 + 40 });
      L.shadow.camera.updateProjectionMatrix();
      L.shadow.bias = o.bias == null ? -0.00012 : o.bias;
      L.shadow.normalBias = o.nb == null ? 0.04 : o.nb;
    }
    return L;
  }
  /* a point light calibrated by the irradiance wanted at a reference distance (decay 2) */
  function lamp(world, pos, color, irr, dist, o = {}) {
    const L = new T.PointLight(color, irr * dist * dist, o.range || 0, 2);
    L.position.set(pos[0], pos[1], pos[2]);
    if (o.shadow) {
      L.castShadow = true;
      L.shadow.mapSize.set(o.map || 512, o.map || 512);
      L.shadow.bias = -0.002;
      L.shadow.radius = 2;
    }
    world.scene.add(L);
    return L;
  }
  function spot(world, pos, target, color, irr, o = {}) {
    const d = Math.hypot(pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]);
    const L = new T.SpotLight(color, irr * d * d, o.range || 0, o.angle || 0.6, o.pen == null ? 0.7 : o.pen, 2);
    L.position.set(pos[0], pos[1], pos[2]);
    L.target.position.set(target[0], target[1], target[2]);
    if (o.shadow) {
      L.castShadow = true;
      L.shadow.mapSize.set(o.map || 1024, o.map || 1024);
      L.shadow.camera.near = o.near || 0.1;
      L.shadow.camera.far = o.far || d * 3;
      L.shadow.bias = o.bias == null ? -0.0006 : o.bias;
      L.shadow.normalBias = o.nb == null ? 0.02 : o.nb;
      L.shadow.radius = 3;
    }
    world.scene.add(L, L.target);
    return L;
  }
  /* reflections: a small equirect gradient (sky above, ground below) turned into a PMREM env map */
  const ENVC = {};
  function envMap(key, top, hor, low, spots) {
    if (ENVC[key]) return ENVC[key];
    const c = cv(256, 128), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, top);
    gr.addColorStop(0.48, hor);
    gr.addColorStop(0.52, low);
    gr.addColorStop(1, low);
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
    if (spots)
      for (const s of spots) {
        const r = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], s[2]);
        r.addColorStop(0, s[3]);
        r.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, 256, 128);
      }
    const t = new T.CanvasTexture(c);
    t.mapping = T.EquirectangularReflectionMapping;
    t.colorSpace = T.SRGBColorSpace;
    const pm = new T.PMREMGenerator(W3.renderer());
    ENVC[key] = pm.fromEquirectangular(t).texture;
    pm.dispose();
    t.dispose();
    return ENVC[key];
  }

  /* ------------------------------------------------------------------ camera: eased spline moves over the scene */
  function camRig(world, keys, o = {}) {
    const n = keys.length;
    const P = keys.map((k) => new T.Vector3(...k.p)), L = keys.map((k) => new T.Vector3(...k.l));
    const cp = n > 2 ? new T.CatmullRomCurve3(P, false, 'centripetal') : null;
    const cl = n > 2 ? new T.CatmullRomCurve3(L, false, 'centripetal') : null;
    const fovs = keys.map((k) => k.fov || o.fov || world.camera.fov);
    const ease = o.ease == null ? 0.7 : o.ease;
    const b = o.breath == null ? 0.01 : o.breath;
    const p = new T.Vector3(), l = new T.Vector3();
    world.camFn = (t, c) => {
      const d = world.dur || 12;
      const u = clamp(t / d);
      const e = lerp(u, u * u * (3 - 2 * u), ease);
      if (cp) {
        cp.getPoint(e, p);
        cl.getPoint(e, l);
      } else {
        p.lerpVectors(P[0], P[n - 1], e);
        l.lerpVectors(L[0], L[n - 1], e);
      }
      p.x += (Math.sin(t * 0.31) + Math.sin(t * 0.83 + 2) * 0.3) * b;
      p.y += (Math.sin(t * 0.23 + 1) + Math.sin(t * 0.71) * 0.3) * b * 0.7;
      c.position.copy(p);
      const fi = e * (n - 1), i0 = Math.min(n - 2, Math.floor(fi));
      const fv = n > 1 ? lerp(fovs[i0], fovs[i0 + 1], fi - i0) : fovs[0];
      if (Math.abs(c.fov - fv) > 1e-4) {
        c.fov = fv;
        c.updateProjectionMatrix();
      }
      c.lookAt(l);
      if (o.roll) c.rotateZ(o.roll);
    };
  }

  /* ------------------------------------------------------------------ atmosphere and small effects (pure functions of t) */
  const camPos = (world) => world.camera.position;
  /* glowing points (lamps, windows far away, coast lights): [{x,y,z,s,c:[r,g,b],a,fl}] */
  function glows(world, list, o = {}) {
    return W3.particles(world, {
      count: list.length,
      tex: 'glow',
      additive: true,
      order: o.order || 14,
      fn: (i, t, out) => {
        const q = list[i];
        const f = q.fl ? 1 + (Math.sin(t * 7.3 + i * 1.7) * Math.sin(t * 3.1 + i) * 0.5) * q.fl : 1;
        out.x = q.x;
        out.y = q.y;
        out.z = q.z;
        out.w = q.s;
        out.h = q.h || q.s;
        out.r = q.c[0] * f;
        out.g = q.c[1] * f;
        out.b = q.c[2] * f;
        out.a = q.a == null ? 1 : typeof q.a === 'function' ? q.a(t) : q.a;
      },
    });
  }
  /* candle / lamp flames: [{x,y,z,h}] two layered quads each, flickering */
  function flames(world, list, o = {}) {
    const g = o.gain || 1;
    W3.particles(world, {
      count: list.length * 2,
      tex: 'flame',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const q = list[i >> 1], core = i & 1;
        const s = q.seed == null ? (i >> 1) * 1.37 : q.seed;
        const fl = 0.86 + 0.1 * Math.sin(t * 11.3 + s * 3.1) * Math.sin(t * 4.7 + s) + 0.04 * Math.sin(t * 23 + s * 7);
        const h = (q.h || 0.035) * fl;
        out.x = q.x + Math.sin(t * 2.3 + s) * h * 0.04;
        out.y = q.y + h * 0.42;
        out.z = q.z;
        out.w = h * (core ? 0.34 : 0.55);
        out.h = h * (core ? 0.8 : 1.15);
        out.r = (core ? 3.4 : 2.6) * g;
        out.g = (core ? 2.9 : 1.35) * g;
        out.b = (core ? 1.9 : 0.35) * g;
        out.a = core ? 0.95 : 0.8;
        out.rot = Math.sin(t * 1.7 + s) * 0.05;
      },
    });
  }
  /* light shafts: volumes from a to b (radius r0 at a, r1 at b). The brightness of each pixel is the
     length of the view ray inside the cone (analytic ray-cylinder chord), so a shaft seen end-on
     glows as it should instead of vanishing. Back faces only: correct from inside or outside. */
  const BEAM_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const BEAM_FS = `uniform vec3 uCol, uA, uD; uniform float uAmt, uTime, uNoise, uLen, uR0, uR1, uFadeA, uFadeB, uFar;
    varying vec3 vW;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec3 C = cameraPosition;
      vec3 V = normalize(vW - C);
      float k = clamp(dot(vW - uA, uD) / uLen, 0.0, 1.0);
      float r = mix(uR0, uR1, k);
      vec3 Wv = C - uA;
      float vd = dot(V, uD), wd = dot(Wv, uD);
      float a = max(1.0 - vd * vd, 1e-4);
      float b = 2.0 * (dot(Wv, V) - wd * vd);
      float c = dot(Wv, Wv) - wd * wd - r * r;
      float disc = b * b - 4.0 * a * c;
      if (disc <= 0.0) discard;
      float t0 = (-b - sqrt(disc)) / (2.0 * a), t1 = (-b + sqrt(disc)) / (2.0 * a);
      t0 = max(t0, 0.0);
      float tEnd = length(vW - C);
      t1 = min(t1, tEnd);
      float chord = max(t1 - t0, 0.0);
      // clip to the segment along the axis
      float s0 = wd + vd * t0, s1 = wd + vd * t1;
      float lo = max(min(s0, s1), 0.0), hi = min(max(s0, s1), uLen);
      float frac = abs(s1 - s0) > 1e-3 ? clamp((hi - lo) / abs(s1 - s0), 0.0, 1.0) : 1.0;
      chord *= frac;
      float dens = min(chord / (2.0 * r), 5.0);
      // soft edge: distance of the ray's closest approach to the axis
      float tm = clamp(-b / (2.0 * a), t0, max(t0, t1));
      vec3 P = C + V * tm - uA;
      float dAx = length(P - dot(P, uD) * uD) / r;
      float soft = 1.0 - smoothstep(0.35, 1.0, dAx);
      float along = smoothstep(0.0, uFadeA, k) * (1.0 - smoothstep(uFadeB, 1.0, k));
      vec3 Pm = C + V * tm;
      float n = 1.0 - uNoise + uNoise * vn(Pm.xz * 0.7 + vec2(Pm.y * 0.5, uTime * 0.05));
      float dist = length(Pm - C);
      float f = dens * soft * along * n * uAmt * smoothstep(0.3, 2.0, dist) * exp(-dist * uFar);
      gl_FragColor = vec4(uCol, f);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function beams(world, list, o = {}) {
    const meshes = [];
    for (const q of list) {
      const A = new T.Vector3(...q.a), Bv = new T.Vector3(...q.b);
      const d = Bv.clone().sub(A);
      const len = d.length();
      const D = d.clone().normalize();
      const rmax = Math.max(q.r0, q.r1) * 1.02;
      const g = new T.CylinderGeometry(rmax, rmax, len, 16, 1, false);
      g.translate(0, len / 2, 0);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(_up(), D));
      g.translate(A.x, A.y, A.z);
      const m = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.BackSide,
        fog: false,
        uniforms: {
          uTime: world.uTime,
          uCol: { value: new T.Color(q.color || o.color || '#ffffff') },
          uAmt: { value: q.amt == null ? (o.amt == null ? 0.1 : o.amt) : q.amt },
          uNoise: { value: o.noise == null ? 0.45 : o.noise },
          uA: { value: A },
          uD: { value: D },
          uLen: { value: len },
          uR0: { value: q.r0 },
          uR1: { value: q.r1 },
          uFadeA: { value: o.fadeA == null ? 0.12 : o.fadeA },
          uFadeB: { value: o.fadeB == null ? 0.6 : o.fadeB },
          uFar: { value: o.far == null ? 0.01 : o.far },
        },
        vertexShader: BEAM_VS,
        fragmentShader: BEAM_FS,
      });
      const mesh = new T.Mesh(g, m);
      mesh.renderOrder = o.order || 15;
      mesh.frustumCulled = false;
      world.scene.add(mesh);
      meshes.push(mesh);
    }
    return meshes;
  }
  /* dust motes drifting in a box; brightness from lit(x,y,z) (0..1), e.g. inside a light shaft */
  function motes(world, o) {
    const B = o.box; // [x0,x1,y0,y1,z0,z1]
    const col = new T.Color(o.color || '#fff4e0');
    const n = o.count || 400;
    W3.particles(world, {
      count: n,
      tex: 'spark',
      additive: true,
      order: 16,
      fn: (i, t, out) => {
        const a = hh(i * 1.31), b = hh(i * 2.97), c = hh(i * 4.13);
        const sp = o.speed || 0.02;
        out.x = lerp(B[0], B[1], a) + Math.sin(t * 0.13 + i) * 0.08 + t * sp * (o.dx || 0);
        out.y = lerp(B[2], B[3], (b + t * sp * 0.15 * (0.5 + c) + 10) % 1);
        out.z = lerp(B[4], B[5], c) + Math.cos(t * 0.11 + i * 1.7) * 0.08;
        const k = o.lit ? o.lit(out.x, out.y, out.z) : 1;
        const tw = 0.55 + 0.45 * Math.sin(t * (0.8 + a * 2.2) + i);
        const cp = camPos(world);
        const dc = Math.hypot(out.x - cp.x, out.y - cp.y, out.z - cp.z);
        const g = (o.gain || 1) * k * tw * sstep(0.25, 1.2, dc);
        out.r = col.r * g;
        out.g = col.g * g;
        out.b = col.b * g;
        out.a = 1;
        out.w = out.h = (o.size || 0.006) * (0.6 + a * 0.8);
      },
    });
  }
  /* low drifting mist banks: soft puffs in a region, faded near the camera */
  function mist(world, o) {
    const n = o.count || 60;
    const col = new T.Color(o.color || '#8a9098');
    const R = o.area; // [x0,x1,z0,z1]
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: o.order || 8,
      fn: (i, t, out) => {
        const w = R[1] - R[0], d = R[3] - R[2];
        const vx = (o.drift ? o.drift[0] : 0.3) * (0.7 + hh(i * 7.1) * 0.6), vz = o.drift ? o.drift[1] : 0;
        out.x = R[0] + ((((hh(i * 1.3) * w + vx * t) % w) + w) % w);
        out.z = R[2] + ((((hh(i * 2.7) * d + vz * t) % d) + d) % d);
        const y0 = o.y == null ? 0.8 : o.y;
        out.y = (o.ground ? o.ground(out.x, out.z) : 0) + y0 + hh(i * 3.9) * (o.dy || 1.2);
        const s = (o.size || 8) * (0.7 + hh(i * 5.3) * 0.7);
        out.w = s * 1.6;
        out.h = s * 0.7;
        const cp = camPos(world);
        const dc = Math.hypot(out.x - cp.x, out.z - cp.z);
        const fade = sstep(o.near || 4, (o.near || 4) + s, dc) * sstep(0, 0.12, (out.x - R[0]) / w) * sstep(0, 0.12, (R[1] - out.x) / w) * sstep(0, 0.12, (out.z - R[2]) / d) * sstep(0, 0.12, (R[3] - out.z) / d);
        const v = 0.85 + hh(i * 9.1) * 0.3;
        out.r = col.r * v;
        out.g = col.g * v;
        out.b = col.b * v;
        out.a = (o.alpha || 0.25) * fade * (0.75 + 0.25 * Math.sin(t * 0.13 + i));
        out.rot = hh(i * 8.8) * 0.4 - 0.2;
      },
    });
  }
  /* falling snow around the camera: flakes 1.5-4 cm, gentle sway, faded close to the lens */
  function snowfall(world, o = {}) {
    const n = o.count || 2600;
    const B = o.box || 22, Hh = o.height || 14;
    const col = new T.Color(o.color || '#dfe4ea');
    const wind = o.wind || [0.5, -0.2];
    W3.particles(world, {
      count: n,
      tex: 'glow',
      order: 20,
      fn: (i, t, out) => {
        const cp = camPos(world);
        const sp = (o.speed || 0.9) * (0.7 + hh(i * 4.4) * 0.6);
        const fx = hh(i * 1.1) * 2 * B + wind[0] * t + Math.sin(t * 0.7 + i) * 0.4;
        const fz = hh(i * 2.2) * 2 * B + wind[1] * t + Math.cos(t * 0.6 + i * 1.3) * 0.4;
        const fy = hh(i * 3.3) * Hh - t * sp;
        out.x = cp.x - B + ((((fx - cp.x) % (2 * B)) + 2 * B) % (2 * B));
        out.z = cp.z - B + ((((fz - cp.z) % (2 * B)) + 2 * B) % (2 * B));
        out.y = cp.y - Hh * 0.35 + (((fy % Hh) + Hh) % Hh);
        const dc = Math.hypot(out.x - cp.x, out.y - cp.y, out.z - cp.z);
        const s = (o.size || 0.03) * (0.5 + hh(i * 5.5));
        out.w = out.h = s * 2.2;
        out.r = col.r;
        out.g = col.g;
        out.b = col.b;
        out.a = (o.alpha || 0.9) * sstep(0.6, 2.5, dc) * (1 - sstep(B * 0.7, B, dc));
      },
    });
  }
  /* rain streaks around the camera */
  function rainfall(world, o = {}) {
    const n = o.count || 1800;
    const B = o.box || 16, Hh = o.height || 10;
    const col = new T.Color(o.color || '#aab4c0');
    W3.particles(world, {
      count: n,
      tex: 'spark',
      order: 20,
      fn: (i, t, out) => {
        const cp = camPos(world);
        const sp = (o.speed || 7) * (0.85 + hh(i * 4.4) * 0.3);
        const fx = hh(i * 1.1) * 2 * B + (o.wind || 0.8) * t;
        const fz = hh(i * 2.2) * 2 * B;
        const fy = hh(i * 3.3) * Hh - t * sp;
        out.x = cp.x - B + ((((fx - cp.x) % (2 * B)) + 2 * B) % (2 * B));
        out.z = cp.z - B + ((((fz - cp.z) % (2 * B)) + 2 * B) % (2 * B));
        out.y = cp.y - Hh * 0.4 + (((fy % Hh) + Hh) % Hh);
        const dc = Math.hypot(out.x - cp.x, out.y - cp.y, out.z - cp.z);
        out.w = o.width || 0.012;
        out.h = o.len || 0.5;
        out.r = col.r;
        out.g = col.g;
        out.b = col.b;
        out.a = (o.alpha || 0.35) * sstep(0.8, 3, dc) * (1 - sstep(B * 0.7, B, dc));
        out.rot = o.slant || 0.08;
      },
    });
  }
  /* smoke columns: [{x,y,z,size,rise,life,dark,lit,alpha,spread}] with wind shear, underside lit by fire */
  function smokeCols(world, cols, o = {}) {
    const per = o.per || 26;
    const wind = o.wind || [3, 0, -0.5];
    const litC = new T.Color(o.lit || '#ff7a30');
    const topC = new T.Color(o.top || '#5a5a5c');
    W3.particles(world, {
      count: cols.length * per,
      tex: 'puff',
      order: o.order || 9,
      fn: (i, t, out) => {
        const c = cols[Math.floor(i / per)];
        const life = (c.life || 16) * (0.8 + hh(i * 1.7) * 0.4);
        const ph = ((t + hh(i * 3.3) * life) % life) / life;
        const sz = c.size || 6;
        const rise = c.rise || 40;
        const sh = ph * ph;
        out.x = c.x + (hh(i * 2.1) - 0.5) * sz * 0.5 + wind[0] * sh * life * 0.5 + Math.sin(ph * 6 + i) * sz * 0.15;
        out.z = c.z + (hh(i * 4.2) - 0.5) * sz * 0.5 + wind[2] * sh * life * 0.5;
        out.y = c.y + ph * rise;
        out.w = out.h = sz * (0.45 + ph * (c.spread || 2.6)) * (0.8 + 0.4 * hh(i * 5.5));
        const dk = c.dark == null ? 0.08 : c.dark;
        const li = c.lit ? Math.max(0, 1 - ph * 2.5) * c.lit : 0;
        const up = ph * (c.topLit || 0.35);
        out.r = dk + litC.r * li + topC.r * up;
        out.g = dk + litC.g * li + topC.g * up;
        out.b = dk * 1.08 + litC.b * li + topC.b * up;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.25)) * (c.alpha || 0.7);
        out.rot = hh(i * 8.8) * TAU + ph * 0.5;
      },
    });
  }
  /* embers and sparks lifting from a fire area */
  function embers(world, o) {
    const n = o.count || 200;
    const A = o.area; // [x0,x1,z0,z1]
    W3.particles(world, {
      count: n,
      tex: 'spark',
      additive: true,
      order: 15,
      fn: (i, t, out) => {
        const life = 3 + hh(i * 3.1) * 4;
        const ph = ((t + hh(i * 7.7) * life) % life) / life;
        out.x = lerp(A[0], A[1], hh(i * 1.3)) + Math.sin(t * 1.3 + i) * 0.4 * ph + (o.wind || 0.6) * ph * life;
        out.z = lerp(A[2], A[3], hh(i * 2.9)) + Math.cos(t * 1.1 + i) * 0.3 * ph;
        out.y = (o.y || 0) + ph * (o.rise || 6) * (0.6 + hh(i * 5.1) * 0.8);
        const f = Math.sin(Math.PI * Math.min(1, ph * 1.2)) * (0.6 + 0.4 * Math.sin(t * 13 + i * 3));
        out.w = out.h = (o.size || 0.05) * (0.6 + hh(i * 9) * 0.8);
        out.r = 3.2 * f;
        out.g = 1.3 * f;
        out.b = 0.35 * f;
        out.a = 1;
      },
    });
  }
  /* things carried by the wind along the ground (papers, leaves): instanced cards tumbling */
  function blowing(world, o) {
    const n = o.count || 30;
    const geo = new T.PlaneGeometry(o.w || 0.21, o.h || 0.28, 2, 1);
    const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) if (Math.abs(pa.getX(i)) < 0.01) pa.setZ(i, (o.w || 0.21) * 0.08);
    geo.computeVertexNormals();
    const material = o.mat || plain('#d8d2c2', 0.9, 0, { side: T.DoubleSide });
    const im = new T.InstancedMesh(geo, material, n);
    im.castShadow = true;
    im.receiveShadow = true;
    if (o.colors) {
      const c = new T.Color();
      for (let i = 0; i < n; i++) im.setColorAt(i, c.set(o.colors[i % o.colors.length]));
    }
    world.scene.add(im);
    const A = o.area; // [x0,x1,z0,z1]
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1);
    const wd = o.wind || [1.2, 0.3];
    world.on((t) => {
      for (let i = 0; i < n; i++) {
        const w = A[1] - A[0], d = A[3] - A[2];
        const gust = 0.6 + 0.4 * Math.sin(t * 0.5 + i * 0.7);
        const sp = (0.5 + hh(i * 3.1)) * gust;
        const x = A[0] + ((((hh(i * 1.3) * w + wd[0] * sp * t) % w) + w) % w);
        const z = A[2] + ((((hh(i * 2.3) * d + wd[1] * sp * t + Math.sin(t * 0.9 + i) * 0.3) % d) + d) % d);
        const air = Math.max(0, Math.sin(t * (1.1 + hh(i * 5) * 1.3) + i * 2.1)) * (o.lift || 0.35) * gust;
        const gy = o.ground ? o.ground(x, z) : 0;
        p.set(x, gy + 0.01 + air, z);
        const tum = air > 0.02 ? t * (2 + hh(i * 7) * 3) : 0;
        e.set(-Math.PI / 2 + (air > 0.02 ? Math.sin(tum) * 1.2 : (hh(i * 9) - 0.5) * 0.15), hh(i * 11) * TAU + t * 0.2 * (hh(i) - 0.5), air > 0.02 ? Math.cos(tum * 0.7) * 0.8 : 0);
        q.setFromEuler(e);
        m.compose(p, q, s);
        im.setMatrixAt(i, m);
      }
      im.instanceMatrix.needsUpdate = true;
    });
    return im;
  }
  /* a soft dark contact shadow under an object (ambient occlusion decal) */
  let AO_TEX = null;
  function aoDecal(world, x, z, w, d, o = {}) {
    if (!AO_TEX) {
      const c = cv(128), g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.45)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      AO_TEX = new T.CanvasTexture(c);
    }
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: AO_TEX, transparent: true, depthWrite: false, opacity: o.a == null ? 0.7 : o.a, color: '#000000', polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = o.rot || 0;
    m.position.set(x, (o.y || 0) + 0.006, z);
    m.renderOrder = 1;
    world.scene.add(m);
    return m;
  }

  /* ------------------------------------------------------------------ terrain */
  function terrain(world, o) {
    const w = o.w || 400, d = o.d || 400, nx = o.nx || 160, nz = o.nz || 160;
    const geo = new T.PlaneGeometry(w, d, nx, nz);
    geo.rotateX(-Math.PI / 2);
    geo.translate(o.cx || 0, 0, o.cz || 0);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    const col = o.col ? new Float32Array(p.count * 3) : null;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const y = o.h ? o.h(x, z) : 0;
      p.setY(i, y);
      uv.setXY(i, x, -z);
      if (col) {
        const c = o.col(x, z, y);
        col[i * 3] = c[0];
        col[i * 3 + 1] = c[1];
        col[i * 3 + 2] = c[2];
      }
    }
    if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    if (o.h && o.setHeight !== false) world.height = o.h;
    return add(world, geo, o.mat, { cast: !!o.cast });
  }
  const srgbLin = (hex) => {
    const c = new T.Color(hex);
    return [c.r, c.g, c.b];
  };
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const hexLerp = (a, b, k) => new T.Color(a).lerp(new T.Color(b), clamp(k));

  /* ------------------------------------------------------------------ trees: bark tubes + foliage cards, instanced by variant */
  function cardAt(cx, cy2, cz, s, rx, ry, rz, sy) {
    const q = new T.PlaneGeometry(s, s * (sy || 1));
    q.rotateZ(rz || 0);
    q.rotateX(rx || 0);
    q.rotateY(ry || 0);
    q.translate(cx, cy2, cz);
    return q;
  }
  /* a spray card lying along a branch: base at p, heading a, tip drooping by 'droop', rolled about the branch */
  function branchCard(p, a, droop, roll, len, wid) {
    const g = new T.PlaneGeometry(wid, len);
    g.rotateZ(-Math.PI / 2);
    g.translate(len / 2, 0, 0);
    g.rotateX(-Math.PI / 2 + roll);
    g.rotateZ(-droop);
    g.rotateY(-a);
    g.translate(p[0], p[1], p[2]);
    return g;
  }
  /* point card normals away from a crown centre: soft volumetric shading of foliage */
  function roundNormals(g, c, k = 1) {
    const p = g.attributes.position, n = g.attributes.normal;
    const v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i) - c[0], (p.getY(i) - c[1]) * (k || 1), p.getZ(i) - c[2]).normalize();
      n.setXYZ(i, v.x * 0.8, v.y * 0.8 + 0.2, v.z * 0.8);
    }
    return g;
  }
  function cardTones(g, R, lo = 0.72, hi = 1.12, per = 4) {
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i += per) {
      const v = lo + R() * (hi - lo), w = 0.97 + R() * 0.06;
      for (let k = 0; k < per && i + k < n; k++) {
        a[(i + k) * 3] = v * w;
        a[(i + k) * 3 + 1] = v;
        a[(i + k) * 3 + 2] = v * (2 - w);
      }
    }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  }
  const SP = {};
  /* Scots pine as it grows in a forest: tall straight bole, dead stubs, crown in the top third */
  SP.pine = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 22) * (0.85 + R() * 0.3);
    const r0 = (o.r || 0.24) * (0.8 + R() * 0.4);
    const far = o.lod === 'far';
    const N = far ? 6 : 14;
    const pts = [], rad = [], cols = [];
    let x = 0, z = 0, dx = (R() - 0.5) * 0.03, dz = (R() - 0.5) * 0.03;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      dx += (R() - 0.5) * 0.018;
      dz += (R() - 0.5) * 0.018;
      x += (dx * Hh) / N;
      z += (dz * Hh) / N;
      pts.push([x, k * Hh, z]);
      rad.push(r0 * (1 - 0.8 * Math.pow(k, 0.95)) * (1 + 0.45 * Math.exp(-k * 30)));
      cols.push(k < 0.3 ? hexLerp('#7a6e64', '#8a7462', k / 0.3) : hexLerp('#8a7462', o.upper || '#c07a4a', sstep(0.3, 0.72, k)));
    }
    const wood = [tube(pts, rad, far ? 6 : 9, cols)];
    const crown0 = o.crown || 0.64;
    for (let i = 0; i < (far ? 0 : o.stubs == null ? 10 : o.stubs); i++) {
      const k = 0.2 + R() * (crown0 - 0.22);
      const idx = Math.floor(k * N), p = pts[idx], r = rad[idx];
      const a = R() * TAU, l = 0.12 + R() * R() * 0.6;
      wood.push(tint(cyAB([p[0] + Math.cos(a) * r * 0.7, p[1], p[2] + Math.sin(a) * r * 0.7], [p[0] + Math.cos(a) * (r + l), p[1] - l * (0.1 + R() * 0.5), p[2] + Math.sin(a) * (r + l)], 0.03, 0.012, 4), '#7a6a5e'));
    }
    const cards = [];
    const nb = far ? 9 : o.branches || 16;
    const ctr = [x, Hh * (crown0 + 1) / 2 + 1, z];
    for (let i = 0; i < nb; i++) {
      const k = crown0 + (i / nb) * (0.99 - crown0) + (R() - 0.5) * 0.02;
      const idx = Math.min(N, Math.round(k * N)), p = pts[idx];
      const a = i * 2.4 + R() * 0.8, up = 0.1 + R() * 0.5;
      const len = (1 - (k - crown0) / (1.02 - crown0)) * (o.spread || 3.2) + 0.7;
      const end = [p[0] + Math.cos(a) * len, p[1] + up * len, p[2] + Math.sin(a) * len];
      if (!far) wood.push(tint(cyAB(p, end, 0.03 + 0.03 * (len / 4), 0.012, 4), '#8a6448'));
      const nc = far ? 2 : 2 + Math.floor(len * 0.6);
      for (let c = 0; c < nc; c++) {
        const f = 0.3 + (c / nc) * 0.6;
        const q = [p[0] + (end[0] - p[0]) * f, p[1] + (end[1] - p[1]) * f + 0.1, p[2] + (end[2] - p[2]) * f];
        const L = (1.1 + R() * 0.8) * (far ? 1.6 : 1);
        cards.push(branchCard(q, a + (R() - 0.5) * 1.2, (R() - 0.3) * 0.5, (R() - 0.5) * 1.4, L, L * 0.8));
      }
    }
    for (let c = 0; c < (far ? 2 : 4); c++) cards.push(cardAt(x + (R() - 0.5) * 0.5, Hh + 0.3 + R() * 0.6, z + (R() - 0.5) * 0.5, (1.1 + R() * 0.6) * (far ? 1.5 : 1), -Math.PI / 2 + (R() - 0.5) * 1.6, R() * TAU, 0));
    const leaves = roundNormals(merge(cards), ctr, 0.6);
    cardTones(leaves, R);
    return { wood: merge(wood), leaves, leafTex: o.snow ? 'needlesSnow' : 'needles', bark: 'barkPine', h: Hh };
  };
  /* Norway spruce: conical, whorls of drooping branches to the ground (snow-laden variant) */
  SP.spruce = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 18) * (0.8 + R() * 0.4);
    const r0 = 0.2 * (0.8 + R() * 0.4);
    const far = o.lod === 'far';
    const pts = [], rad = [], cols = [];
    for (let i = 0; i <= (far ? 4 : 8); i++) {
      const k = i / (far ? 4 : 8);
      pts.push([(R() - 0.5) * 0.05, k * Hh, (R() - 0.5) * 0.05]);
      rad.push(r0 * (1 - 0.92 * k) * (1 + 0.3 * Math.exp(-k * 25)));
      cols.push(hexLerp('#6a5e56', '#7a6454', k));
    }
    const wood = [tube(pts, rad, far ? 5 : 7, cols)];
    const cards = [], snowC = [];
    const w0 = o.bare == null ? 1.2 : o.bare;
    for (let y = w0; y < Hh - 0.4; y += (0.55 + R() * 0.25) * (far ? 1.8 : 1)) {
      const k = y / Hh;
      const len = (1 - k) * (o.spread || 3.4) + 0.35;
      const nw = far ? 4 : 5 + Math.floor(R() * 2);
      for (let j = 0; j < nw; j++) {
        const a = (j / nw) * TAU + R() * 0.6 + y;
        const droop = 0.25 + k * 0.1;
        const end = [Math.cos(a) * len, y - droop * len, Math.sin(a) * len];
        if (!far) wood.push(tint(cyAB([0, y, 0], end, 0.025 + 0.02 * (1 - k), 0.008, 3), '#4a3c32'));
        const sprays = far ? 1 : 2;
        for (let c = 0; c < sprays; c++) {
          const f = far ? 0.1 : c * 0.45;
          const q = [end[0] * f, y - droop * len * f + 0.02, end[2] * f];
          const L = (len * (1 - f) + 0.3) * (far ? 1.2 : 1.05), Wd = Math.max(0.5, L * 0.75);
          const roll = (R() - 0.5) * 0.9;
          cards.push(branchCard(q, a + (R() - 0.5) * 0.3, 0.3 + k * 0.1 + R() * 0.15, roll, L, Wd));
          if (o.snow && R() < 0.85) snowC.push(branchCard([q[0], q[1] + 0.07, q[2]], a + (R() - 0.5) * 0.3, 0.26 + k * 0.1, roll * 0.5 + 0.25, L * 0.85, Wd * 0.8));
        }
      }
    }
    cards.push(cardAt(0, Hh, 0, 0.9, -0.2, R() * 3, 0, 1.4));
    const leaves = roundNormals(merge(cards), [0, Hh * 0.4, 0], 0.4);
    cardTones(leaves, R, 0.7, 1.05);
    const out = { wood: merge(wood), leaves, leafTex: o.snow ? 'needlesSnow' : 'needles', bark: 'barkGrey', h: Hh };
    if (snowC.length) {
      out.snow = merge(snowC);
      out.snow.computeVertexNormals();
    }
    return out;
  };
  /* birch: slender white stem, fine ascending then weeping branches */
  SP.birch = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 13) * (0.8 + R() * 0.4);
    const r0 = (o.r || 0.14) * (0.8 + R() * 0.4);
    const pts = [], rad = [], cols = [];
    let x = 0, z = 0;
    const lean = [(R() - 0.5) * 0.12, (R() - 0.5) * 0.12];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      x = lean[0] * k * Hh + Math.sin(k * 5 + seed) * 0.08;
      z = lean[1] * k * Hh;
      pts.push([x, k * Hh, z]);
      rad.push(r0 * (1 - 0.85 * k) * (1 + 0.3 * Math.exp(-k * 20)));
      cols.push(k < 0.08 ? '#6a645c' : '#f2efe8');
    }
    const wood = [tube(pts, rad, 8, cols)];
    const cards = [];
    const ends = [];
    const br = (p, dir, len, r, d) => {
      const e = [p[0] + dir.x * len, p[1] + dir.y * len, p[2] + dir.z * len];
      wood.push(tint(cyAB(p, e, r, r * 0.65, 4), d > 1 ? '#d8d4cc' : '#4a3a30'));
      if (d <= 0) {
        ends.push(e);
        return;
      }
      for (let i = 0; i < 2; i++) {
        const nd = dir.clone().add(new T.Vector3((R() - 0.5) * 1.1, (d > 1 ? 0.3 : -0.35) + (R() - 0.5) * 0.4, (R() - 0.5) * 1.1)).normalize();
        br(e, nd, len * (0.62 + R() * 0.2), r * 0.6, d - 1);
      }
      ends.push(e);
    };
    for (let i = 0; i < 9; i++) {
      const k = 0.42 + (i / 9) * 0.5;
      const idx = Math.round(k * 12), p = pts[idx];
      const a = i * 2.3 + R();
      br(p, new T.Vector3(Math.cos(a), 0.9 + R() * 0.5, Math.sin(a)).normalize(), (1 - k) * 4 + 1.2, rad[idx] * 0.45, 3);
    }
    const ctr = [x, Hh * 0.72, z];
    const tex2 = o.leaf || 'leafBirchAutumn';
    for (const e of ends) {
      const nc = o.sparse ? 1 : 2;
      for (let c = 0; c < nc; c++) cards.push(cardAt(e[0] + (R() - 0.5) * 0.6, e[1] - 0.2 - R() * 0.5, e[2] + (R() - 0.5) * 0.6, (o.card || 1.4) * (0.8 + R() * 0.5), (R() - 0.5) * 0.8, R() * TAU, (R() - 0.5) * 0.8));
    }
    if (!o.sparse && tex2 !== 'twigs') {
      // hanging curtains of leafy twigs filling a narrow, tall crown
      const n = o.cards || 70;
      for (let i = 0; i < n; i++) {
        const k = 0.45 + R() * 0.52, a = R() * TAU, rr = (1 - k) * 3.2 * (0.4 + R() * 0.6) + 0.3;
        cards.push(cardAt(x * k + Math.cos(a) * rr, k * Hh - R() * 0.8, z * k + Math.sin(a) * rr, (o.card || 1.4) * (0.8 + R() * 0.4), (R() - 0.5) * 0.4, R() * TAU, (R() - 0.5) * 0.4, 1.4));
      }
    }
    const leaves = roundNormals(merge(cards), ctr, 0.8);
    cardTones(leaves, R, 0.75, 1.15);
    return { wood: merge(wood), leaves, leafTex: tex2, bark: 'barkBirch', barkRep: [1 / 0.6, 1 / 0.6], h: Hh };
  };
  /* a broadleaf skeleton (oak, pear, lime...) with twig cards or leaf cards */
  SP.broad = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 9) * (0.8 + R() * 0.4);
    const wood = [], cards = [], ends = [];
    const trunkH = Hh * (o.bole || 0.32);
    const r0 = (o.r || 0.3) * (0.8 + R() * 0.4);
    const pts = [], rad = [];
    for (let i = 0; i <= 6; i++) {
      const k = i / 6;
      pts.push([Math.sin(k * 3 + seed) * 0.15, k * trunkH, Math.cos(k * 2 + seed) * 0.12]);
      rad.push(r0 * (1 - 0.3 * k) * (1 + 0.4 * Math.exp(-k * 12)));
    }
    wood.push(tube(pts, rad, 9));
    const top = pts[6];
    const br = (p, dir, len, r, d) => {
      const e = [p[0] + dir.x * len, p[1] + dir.y * len, p[2] + dir.z * len];
      const mid = [(p[0] + e[0]) / 2 + (R() - 0.5) * len * 0.15, (p[1] + e[1]) / 2 + (R() - 0.5) * len * 0.1, (p[2] + e[2]) / 2 + (R() - 0.5) * len * 0.15];
      wood.push(tube([p, mid, e], [r, r * 0.82, r * 0.64], d > 2 ? 7 : 5));
      if (d <= 1) ends.push(e);
      if (d <= 0) return;
      const nb = d > 2 ? 3 : 2 + (R() < 0.5 ? 1 : 0);
      for (let i = 0; i < nb; i++) {
        const nd = dir.clone().add(new T.Vector3((R() - 0.5) * 1.4, (o.up == null ? 0.35 : o.up) + (R() - 0.5) * 0.5, (R() - 0.5) * 1.4)).normalize();
        br(e, nd, len * (0.66 + R() * 0.16), r * 0.62, d - 1);
      }
    };
    const nm = o.stems || 3;
    for (let i = 0; i < nm; i++) {
      const a = (i / nm) * TAU + R() * 0.8;
      br(top, new T.Vector3(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6).normalize(), Hh * 0.28, r0 * 0.55, o.depth || 4);
    }
    const ctr = [0, trunkH + (Hh - trunkH) * 0.55, 0];
    if (o.leaf) {
      // a full crown: cards through an ellipsoid around the branch tips, denser toward the shell
      const bb = new T.Box3();
      for (const e of ends) bb.expandByPoint(new T.Vector3(e[0], e[1], e[2]));
      const c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3());
      const rx = Math.max(1.6, sz.x * 0.55), ry = Math.max(1.4, sz.y * 0.6), rz = Math.max(1.6, sz.z * 0.55);
      ctr[0] = c.x;
      ctr[1] = c.y;
      ctr[2] = c.z;
      const n = o.cards || 120;
      for (let i = 0; i < n; i++) {
        const u = R() * 2 - 1, a = R() * TAU, f = 0.5 + 0.5 * Math.sqrt(R());
        const sx = Math.sqrt(1 - u * u) * Math.cos(a), sy = u, sz2 = Math.sqrt(1 - u * u) * Math.sin(a);
        const y = c.y + sy * ry * f * (sy < 0 ? 0.7 : 1);
        cards.push(cardAt(c.x + sx * rx * f, y, c.z + sz2 * rz * f, (o.card || 1.6) * (0.8 + R() * 0.5), R() * TAU, R() * TAU, R() * TAU));
      }
      for (const e of ends) if (R() < 0.5) cards.push(cardAt(e[0], e[1], e[2], (o.card || 1.6) * (0.7 + R() * 0.4), R() * TAU, R() * TAU, R() * TAU));
    } else {
      for (const e of ends) cards.push(cardAt(e[0] + (R() - 0.5) * 0.8, e[1] + (R() - 0.3) * 0.64, e[2] + (R() - 0.5) * 0.8, (o.card || 1.6) * (0.8 + R() * 0.5), R() * TAU, R() * TAU, R() * TAU));
    }
    const leaves = roundNormals(merge(cards), ctr, 0.8);
    cardTones(leaves, R, 0.7, 1.12);
    return { wood: merge(wood), leaves, leafTex: o.leaf || 'twigs', bark: 'barkGrey', barkRep: [2, 2], h: Hh };
  };
  /* olive: short gnarled trunk splitting into leaning stems, silver-grey crown */
  SP.olive = (seed, o = {}) => {
    const R = W3.rng(seed);
    const wood = [], cards = [];
    const ns = 2 + Math.floor(R() * 2);
    const tops = [];
    for (let s = 0; s < ns; s++) {
      const a = (s / ns) * TAU + R();
      const pts = [], rad = [];
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        pts.push([Math.cos(a) * k * 1.1 + Math.sin(k * 7 + s) * 0.18, k * (2.2 + R() * 0.6), Math.sin(a) * k * 1.1 + Math.cos(k * 6 + s) * 0.18]);
        rad.push((0.22 - 0.1 * k) * (1 + 0.5 * Math.exp(-k * 8)));
      }
      wood.push(tube(pts, rad, 8));
      tops.push(pts[6]);
    }
    for (const t0 of tops)
      for (let i = 0; i < 26; i++) {
        const a = R() * TAU, r = Math.sqrt(R()) * 2.0, y = t0[1] + 0.2 + R() * 1.6;
        cards.push(cardAt(t0[0] + Math.cos(a) * r, y, t0[2] + Math.sin(a) * r, 1.2 + R() * 0.7, (R() - 0.5) * 1.4, R() * TAU, (R() - 0.5) * 1.4));
      }
    const leaves = roundNormals(merge(cards), [0, 3, 0], 1);
    cardTones(leaves, R, 0.75, 1.1);
    return { wood: merge(wood), leaves, leafTex: 'leafOlive', bark: 'barkGrey', barkRep: [2, 2], h: 4.5 };
  };
  /* Mediterranean cypress: a dense dark spindle */
  SP.cypress = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 12) * (0.8 + R() * 0.4), Rr = Hh * 0.09;
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      prof.push(new T.Vector2(Rr * Math.pow(Math.sin(Math.PI * Math.pow(k, 0.8)), 0.9) * (1 - k * 0.2) + 0.02, k * Hh));
    }
    const lg = new T.LatheGeometry(prof, 14);
    const p = lg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + (W3.fbm(x * 1.3 + seed, y * 0.9 + z * 1.3, 3) - 0.5) * 0.7;
      p.setXYZ(i, x * n, y, z * n);
    }
    lg.computeVertexNormals();
    boxUV(lg);
    const cards = [];
    for (let i = 0; i < 60; i++) {
      const k = 0.1 + R() * 0.85, a = R() * TAU;
      const r = Rr * Math.sin(Math.PI * Math.pow(k, 0.8)) * 0.9;
      cards.push(cardAt(Math.cos(a) * r, k * Hh, Math.sin(a) * r, 0.9 + R() * 0.5, (R() - 0.5) * 0.6, -a, 0, 1.6));
    }
    const leaves = roundNormals(merge(cards), [0, Hh * 0.45, 0], 0.3);
    cardTones(leaves, R, 0.7, 1);
    return { wood: tint(lg, '#2a3222'), woodMat: 'leafMass', leaves, leafTex: 'needles', h: Hh };
  };
  /* Lombardy poplar: fastigiate, bare in winter or a leafy column */
  SP.poplar = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 22) * (0.85 + R() * 0.3);
    const pts = [], rad = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      pts.push([Math.sin(k * 4 + seed) * 0.1, k * Hh, 0]);
      rad.push(0.3 * (1 - 0.9 * k) * (1 + 0.3 * Math.exp(-k * 20)));
    }
    const wood = [tube(pts, rad, 8)];
    const cards = [];
    for (let i = 0; i < 30; i++) {
      const k = 0.12 + (i / 30) * 0.8, idx = Math.round(k * 10), p = pts[idx];
      const a = R() * TAU, len = (1 - k) * 5 + 1.5;
      const e = [p[0] + Math.cos(a) * len * 0.22, p[1] + len, p[2] + Math.sin(a) * len * 0.22];
      wood.push(cyAB(p, e, 0.05 * (1 - k) + 0.015, 0.01, 4));
      const nc = o.leaf ? 4 : 2;
      for (let c = 0; c < nc; c++) {
        const f = 0.4 + (c / nc) * 0.6;
        cards.push(cardAt(p[0] + (e[0] - p[0]) * f, p[1] + (e[1] - p[1]) * f, p[2] + (e[2] - p[2]) * f, (o.leaf ? 1.6 : 2.2) * (0.8 + R() * 0.4), (R() - 0.5) * 0.5, R() * TAU, (R() - 0.5) * 0.3, 1.5));
      }
    }
    const leaves = roundNormals(merge(cards), [0, Hh * 0.55, 0], 0.3);
    cardTones(leaves, R, 0.75, 1.1);
    return { wood: merge(wood), leaves, leafTex: o.leaf || 'twigs', bark: 'barkGrey', barkRep: [2, 2], h: Hh };
  };
  /* coconut palm: ringed curving trunk, drooping fronds */
  SP.palm = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 12) * (0.75 + R() * 0.45);
    const lean = 0.08 + R() * 0.18, la = R() * TAU;
    const pts = [], rad = [], cols = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const b = Math.pow(k, 1.6) * lean * Hh;
      pts.push([Math.cos(la) * b, k * Hh, Math.sin(la) * b]);
      rad.push(0.2 * (1 - 0.3 * k) * (1 + 0.5 * Math.exp(-k * 18)) * (i % 2 ? 1 : 1.06));
      cols.push(i % 2 ? '#8a8070' : '#6a6258');
    }
    const wood = [tube(pts, rad, 9, cols)];
    const top = pts[14];
    const fr = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + R() * 0.3;
      const len = 4.2 + R() * 1.4, up = 0.5 - R() * 0.9;
      const g = new T.PlaneGeometry(1.1, len, 1, 8);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k) + len / 2;
        const u = y / len;
        p.setXYZ(k, p.getX(k) * (1 - u * 0.2), 0, y);
        p.setY(k, up * y - u * u * len * 0.55 + Math.abs(p.getX(k)) * -0.25);
      }
      g.computeVertexNormals();
      g.rotateY(-a + Math.PI / 2);
      g.translate(top[0], top[1], top[2]);
      fr.push(g);
    }
    const leaves = merge(fr);
    cardTones(leaves, R, 0.75, 1.1, 18);
    return { wood: merge(wood), leaves, leafTex: 'frond', bark: 'barkGrey', barkRep: [2, 2], h: Hh };
  };
  /* pandanus (screw pine): leaning stems on prop roots, tufts of long strap leaves */
  SP.pandanus = (seed, o = {}) => {
    const R = W3.rng(seed);
    const wood = [], lv = [];
    const ns = 2 + Math.floor(R() * 3);
    for (let s = 0; s < ns; s++) {
      const a = (s / ns) * TAU + R();
      const h = 2 + R() * 2.2;
      const top = [Math.cos(a) * h * 0.35, h, Math.sin(a) * h * 0.35];
      wood.push(tube([[0, 0.6, 0], [top[0] * 0.5, h * 0.55, top[2] * 0.5], top], [0.11, 0.09, 0.07], 6));
      for (let k = 0; k < 42; k++) {
        const b = R() * TAU, len = 1.0 + R() * 0.8, el = -0.9 + R() * 1.9;
        const g = new T.PlaneGeometry(0.12, len, 1, 4);
        const p = g.attributes.position;
        for (let q = 0; q < p.count; q++) {
          const y = p.getY(q) + len / 2, u = y / len;
          p.setXYZ(q, p.getX(q), el * y - u * u * 0.6, y);
        }
        g.computeVertexNormals();
        g.rotateY(b);
        g.translate(top[0], top[1], top[2]);
        lv.push(g);
      }
    }
    for (let r = 0; r < 6; r++) {
      const a = R() * TAU;
      wood.push(cyAB([Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [0, 0.9, 0], 0.035, 0.05, 5));
    }
    return { wood: merge(wood), leaves: tint(merge(lv), '#76885a'), leafMat: 'strap', bark: 'barkGrey', barkRep: [2, 2], h: 4 };
  };
  /* plant a species: list of [x, z, scale, ry] -> instanced wood + foliage, a few variants */
  function plant(world, sp, list, o = {}) {
    if (!list.length) return;
    const nv = o.variants || 3;
    const V = [];
    for (let v = 0; v < nv; v++) V.push(SP[sp]((o.seed || 1) * 97 + v * 13, o));
    const barkM = {}, leafM = {};
    const getBark = (b, rep) => barkM[b] || (barkM[b] = mat(b, { rep: rep || [1 / 0.8, 1 / 1.6], vc: true, rough: 0.95, bump: o.barkBump == null ? 2.5 : o.barkBump, color: o.barkTint || '#ffffff' }));
    const getLeaf = (lt, blend) => {
      const key = lt + (blend ? '#b' : '');
      if (leafM[key]) return leafM[key];
      const m = mat(lt, { rep: 1, vc: true, rough: 0.85, color: o.leafTint || '#ffffff', alphaTest: o.alphaTest || 0.45 });
      if (blend) {
        // fine twigs: blended rather than cut out, so they thin to a haze instead of vanishing
        m.transparent = true;
        m.depthWrite = false;
        m.alphaTest = 0.02;
      }
      if (o.wind !== false) windy(m, { amp: o.windAmp == null ? 0.12 : o.windAmp, h: o.windH || V[0].h || 10 });
      return (leafM[key] = m);
    };
    for (let v = 0; v < nv; v++) {
      const vv = V[v];
      const mats = [], cols = [];
      list.forEach((p, i) => {
        if (i % nv !== v) return;
        const y = p[4] != null ? p[4] : world.height(p[0], p[1]) - 0.15;
        mats.push(M4(p[0], y, p[1], p[3] != null ? p[3] : hh(i * 7.7 + v) * TAU, p[2] || 1));
        const k = 0.85 + hh(i * 3.3) * 0.3;
        cols.push(new T.Color(k, k, k));
      });
      if (!mats.length) continue;
      const woodMat = vv.woodMat === 'leafMass' ? plain('#ffffff', 0.95, 0, { vertexColors: true }) : getBark(vv.bark, vv.barkRep);
      inst(world, vv.wood, woodMat, mats, { cast: o.cast !== false, colors: cols });
      if (vv.leaves) {
        const lm = vv.leafMat === 'strap' ? plain('#ffffff', 0.8, 0, { vertexColors: true, side: T.DoubleSide }) : getLeaf(vv.leafTex, vv.blend);
        inst(world, vv.leaves, lm, mats, { cast: o.cast !== false && o.leafShadow !== false && !vv.blend, colors: cols });
      }
      if (vv.snow) inst(world, vv.snow, getLeaf('snowCard'), mats, { cast: false });
    }
  }
  /* which ground points the moving camera can see: returns the distance, or -1 if out of view */
  function viewDist(keys, fovV, maxD, margin = 6) {
    const th = Math.tan((fovV * Math.PI) / 360) * (1280 / 536);
    const V = keys.map((k) => {
      const dx = k.l[0] - k.p[0], dz = k.l[2] - k.p[2];
      const L = Math.hypot(dx, dz) || 1;
      return [k.p[0], k.p[2], dx / L, dz / L];
    });
    return (x, z) => {
      let best = -1;
      for (const [px, pz, dx, dz] of V) {
        const vx = x - px, vz = z - pz;
        const al = vx * dx + vz * dz;
        if (al < -margin || al > maxD) continue;
        const lat = Math.abs(vx * dz - vz * dx);
        if (lat > Math.max(0, al) * th + margin) continue;
        const d = Math.hypot(vx, vz);
        if (best < 0 || d < best) best = d;
      }
      return best;
    };
  }
  TDEF.snowCard = () => {
    const S = 128, R = W3.rng(123);
    const { c, g } = card(S);
    for (let i = 0; i < 14; i++) {
      const pts = polyPts(14 + R() * 20, 8 + R() * 12, 9, 0.35, R);
      polyPath(g, pts, 20 + R() * 88, 20 + R() * 88);
      const v = 228 + R() * 25;
      g.fillStyle = rgb(v, v, v + 3);
      g.fill();
    }
    return { c, alpha: true };
  };

  /* ------------------------------------------------------------------ grass, reeds, shrubs: crossed cards, wind-swayed */
  function grass(world, o) {
    const n = o.count || 2000;
    const R = W3.rng(o.seed || 5);
    const p1 = new T.PlaneGeometry(1, 1);
    p1.translate(0, 0.5, 0);
    const p2 = p1.clone().rotateY(Math.PI / 2);
    const p3 = o.cross3 ? p1.clone().rotateY(Math.PI / 4) : null;
    const g = merge(p3 ? [p1, p2, p3] : [p1, p2]);
    const nn = g.attributes.normal;
    for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    const m = mat(o.tex || 'grass', { rep: 1, rough: 1, color: '#ffffff', alphaTest: o.alphaTest || 0.42 });
    windy(m, { amp: o.wind == null ? 0.12 : o.wind, h: 1, dx: o.wdir ? o.wdir[0] : 1, dz: o.wdir ? o.wdir[1] : 0.3 });
    const mats = [], cols = [];
    const c0 = new T.Color(o.c0 || '#6a7040'), c1 = new T.Color(o.c1 || '#a09a60');
    let tries = 0;
    while (mats.length < n && tries < n * 6) {
      tries++;
      const q = o.place(R);
      if (!q) continue;
      const [x, z] = q;
      const hgt = lerp(o.h[0], o.h[1], R()) * (q[2] || 1);
      const w = (o.w || 0.6) * (0.7 + R() * 0.6);
      mats.push(M4(x, world.height(x, z) - 0.03, z, R() * TAU, [w, hgt, w]));
      const k = R();
      cols.push(c0.clone().lerp(c1, k).multiplyScalar(0.8 + R() * 0.35));
    }
    return inst(world, g, m, mats, { colors: cols, cast: !!o.cast });
  }
  /* rocks and stones: displaced icosahedra, instanced */
  function rockGeo(seed, detail = 2, rough = 0.35) {
    const g = new T.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    const R = W3.rng(seed);
    const o = [R() * 10, R() * 10];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + (W3.fbm(x * 1.6 + o[0], y * 1.6 + z * 1.3 + o[1], 3) - 0.5) * rough * 2;
      p.setXYZ(i, x * n, y * n * 0.7, z * n);
    }
    const out = toNI(g);
    out.computeVertexNormals();
    boxUV(out, 1);
    return out;
  }
  function rocks(world, list, o = {}) {
    const g = rockGeo(o.seed || 3, o.detail || 2, o.rough || 0.35);
    const m = o.mat || mat(o.tex || 'rock', { rep: o.rep || 0.5, rough: 0.95, bump: 2 });
    return inst(world, g, m, list.map((q) => M4(q[0], q[1], q[2], q[4] || hh(q[0] * 3 + q[2]) * TAU, q[3], q[5] || 0, q[6] || 0)), { cast: o.cast !== false, colors: o.colors });
  }

  /* ------------------------------------------------------------------ winter broadleaf, far treelines, footprints */
  /* a card whose base sits at p and which reaches along dir, rolled about that axis */
  function dirCard(p, dir, roll, w, len) {
    const g = new T.PlaneGeometry(w, len);
    g.translate(0, len / 2, 0);
    g.rotateY(roll);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize()));
    g.translate(p.x, p.y, p.z);
    return g;
  }
  TDEF.twigsFine = () => {
    // a spray of fine winter twigs (512 px ~ 2 m): drawn anti-aliased so it melts into a lacy haze at distance
    const S = 512, R = W3.rng(57);
    const { c, g } = card(S);
    g.lineCap = 'round';
    const br = (x, y, a, l, w, d) => {
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
      const v = 40 + R() * 16;
      g.strokeStyle = rgb(v, v * 0.93, v * 0.88);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + x1) / 2 + (R() - 0.5) * l * 0.25, (y + y1) / 2 + (R() - 0.5) * l * 0.12, x1, y1);
      g.stroke();
      if (d > 0) {
        const k = d > 4 ? 2 : 2 + (R() < 0.5 ? 1 : 0);
        for (let i = 0; i < k; i++) {
          const f = i === k - 1 ? 1 : 0.45 + R() * 0.4;
          const bx0 = x + (x1 - x) * f, by0 = y + (y1 - y) * f;
          br(bx0, by0, a + (i === k - 1 ? (R() - 0.5) * 0.4 : (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.55)), l * (0.62 + R() * 0.16), Math.max(0.7, w * 0.68), d - 1);
        }
      }
    };
    br(256, 511, -Math.PI / 2 + (R() - 0.5) * 0.1, 120, 5, 6);
    br(236, 511, -Math.PI / 2 - 0.5, 80, 3, 5);
    br(276, 511, -Math.PI / 2 + 0.5, 80, 3, 5);
    return { c, alpha: true };
  };
  /* a field tree in winter (oak / lime): a heavy trunk, five or six scaffold limbs that sag and turn up,
     twigs branching off along each limb, and fine twig cards that read as a grey lace at distance */
  SP.bare = (seed, o = {}) => {
    const R = W3.rng(seed);
    const Hh = (o.h || 12) * (0.9 + R() * 0.2);
    const wood = [], cards = [], tips = [];
    const trunkH = Hh * (o.bole || 0.3);
    const r0 = (o.r || Hh * 0.032) * (0.9 + R() * 0.2);
    const tp = [], tr = [];
    const lx = (R() - 0.5) * 0.6, lz = (R() - 0.5) * 0.6;
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      tp.push([lx * k * k + Math.sin(k * 5 + seed) * 0.07, k * trunkH, lz * k * k + Math.cos(k * 4 + seed) * 0.07]);
      tr.push(r0 * (1 - 0.24 * k) * (1 + 0.6 * Math.exp(-k * 18)));
    }
    wood.push(tube(tp, tr, 12));
    const V = (a) => new T.Vector3(a[0], a[1], a[2]);
    const ctr = new T.Vector3(tp[8][0], trunkH + (Hh - trunkH) * 0.45, tp[8][2]);
    const ax = new T.Vector3();
    const deflect = (dir, th, phi) => {
      const perp = Math.abs(dir.y) < 0.95 ? new T.Vector3(0, 1, 0).cross(dir).normalize() : new T.Vector3(1, 0, 0).cross(dir).normalize();
      ax.copy(perp).applyAxisAngle(dir, phi);
      return dir.clone().applyAxisAngle(ax, th);
    };
    const limb = (p, dir, len, r, d) => {
      const n = d >= 3 ? 4 : d >= 1 ? 3 : 2;
      const pts = [p.clone()], rads = [r];
      const dd = dir.clone();
      let q = p.clone();
      const sag = d >= 3 ? (o.sag == null ? 0.16 : o.sag) : -(o.lift == null ? 0.2 : o.lift);
      for (let s = 1; s <= n; s++) {
        dd.y -= (sag / n) * (0.6 + R() * 0.8);
        dd.x += (R() - 0.5) * 0.28;
        dd.z += (R() - 0.5) * 0.28;
        dd.normalize();
        q = q.clone().addScaledVector(dd, len / n);
        pts.push(q);
        rads.push(Math.max(0.006, r * (1 - 0.42 * (s / n))));
      }
      wood.push(tube(pts.map((v) => [v.x, v.y, v.z]), rads, d >= 4 ? 9 : d >= 3 ? 7 : d >= 1 ? 5 : 3));
      if (d <= 0) {
        tips.push([q, dd.clone(), len]);
        return;
      }
      if (d <= 1) tips.push([pts[1], pts[2].clone().sub(pts[1]).normalize(), len * 0.6]);
      const kids = d >= 3 ? 3 : 2 + (R() < 0.45 ? 1 : 0);
      let phi = R() * TAU;
      for (let c = 0; c < kids; c++) {
        const last = c === kids - 1;
        const idx = last ? n : Math.min(n - 1, 1 + Math.floor(R() * (n - 1)));
        const at = pts[idx];
        const pd = idx < n ? pts[idx + 1].clone().sub(pts[idx]).normalize() : dd.clone();
        phi += 2.4 + (R() - 0.5) * 0.5;
        const th = last ? 0.15 + R() * 0.25 : 0.55 + R() * 0.4;
        const nd = deflect(pd, th, phi);
        const out = at.clone().sub(ctr);
        out.y = 0;
        if (out.lengthSq() > 1e-4) nd.addScaledVector(out.normalize(), 0.22);
        nd.y += o.up == null ? 0.16 : o.up;
        nd.normalize();
        const rr = rads[idx] * (last ? 0.8 : 0.62);
        limb(at, nd, len * (last ? 0.74 : 0.6 + R() * 0.14), rr, d - 1);
      }
    };
    const nL = o.limbs || 5;
    for (let i = 0; i < nL; i++) {
      const a = (i / nL) * TAU + R() * 0.7;
      const el = 0.55 + R() * 0.5;
      const dir = new T.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      limb(V(tp[5 + (i % 4)]), dir, Hh * (0.34 + R() * 0.08), r0 * (0.5 + R() * 0.12), o.depth || 4);
    }
    limb(V(tp[8]), new T.Vector3((R() - 0.5) * 0.2, 1, (R() - 0.5) * 0.2).normalize(), Hh * 0.32, r0 * 0.55, o.depth || 4);
    for (const [p, d, len] of tips) {
      for (let k = 0; k < (o.twigN || 2); k++) {
        const s = (o.twig || 1.7) * (0.7 + R() * 0.5);
        const dir = d.clone().add(new T.Vector3((R() - 0.5) * 0.7, 0.2 + R() * 0.35, (R() - 0.5) * 0.7)).normalize();
        cards.push(dirCard(p.clone().addScaledVector(d, -len * 0.25), dir, R() * TAU, s * 0.85, s));
      }
    }
    const leaves = roundNormals(merge(cards), [ctr.x, ctr.y, ctr.z], 0.8);
    cardTones(leaves, R, 0.82, 1.08);
    return { wood: merge(wood), leaves, leafTex: 'twigsFine', bark: 'barkGrey', barkRep: [2, 2], h: Hh, blend: true };
  };

  /* far treelines: a band of vertical cards carrying painted silhouettes (conifer or bare woods),
     softened by the scene's own fog — cheap depth for horizons */
  function treeSil(g, x, base, h, w, v, R, kind) {
    if (kind === 'broad') {
      // a summer tree at distance: short trunk, a crown built of overlapping rounded masses
      g.fillStyle = rgb(v, v * 1.02, v * 0.96);
      g.fillRect(x - w * 0.03, base - h * 0.4, w * 0.06, h * 0.4);
      const cy0 = base - h * 0.62, rw = w * 0.5, rh = h * 0.38;
      for (let k = 0; k < 14; k++) {
        const a = R() * TAU, d = Math.sqrt(R());
        const px = x + Math.cos(a) * rw * 0.6 * d, py = cy0 + Math.sin(a) * rh * 0.55 * d;
        const r = (0.28 + R() * 0.22) * Math.min(rw, rh * 1.6);
        g.beginPath();
        g.ellipse(px, py, r, r * 0.85, 0, 0, TAU);
        g.fill();
      }
      return;
    }
    if (kind === 'bare') {
      g.strokeStyle = rgba(v, v, v, 1);
      g.lineCap = 'round';
      const br = (bx0, by0, a, l, lw, d) => {
        const x1 = bx0 + Math.cos(a) * l, y1 = by0 + Math.sin(a) * l;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(bx0, by0);
        g.lineTo(x1, y1);
        g.stroke();
        if (d > 0) for (let i = 0; i < 2 + (R() < 0.4 ? 1 : 0); i++) br(x1, y1, a + (R() - 0.5) * 1.1, l * (0.66 + R() * 0.14), Math.max(0.6, lw * 0.66), d - 1);
      };
      br(x, base, -Math.PI / 2 + (R() - 0.5) * 0.12, h * 0.34, Math.max(1.2, w * 0.07), 5);
      return;
    }
    g.fillStyle = rgb(v, v * 1.02, v);
    g.beginPath();
    g.moveTo(x, base - h);
    const tiers = 8 + ((R() * 6) | 0);
    const L = [];
    for (let k = 1; k <= tiers; k++) {
      const yy = base - h + (h * k) / tiers;
      const ww = (w / 2) * Math.pow(k / tiers, 0.9) * (0.75 + R() * 0.5);
      g.lineTo(x + ww, yy);
      g.lineTo(x + ww * 0.45, yy + 1.5);
      L.push([x - ww, yy, x - ww * 0.45]);
    }
    g.lineTo(x + w * 0.05, base);
    g.lineTo(x - w * 0.05, base);
    for (let k = L.length - 1; k >= 0; k--) {
      g.lineTo(L[k][2], L[k][1] + 1.5);
      g.lineTo(L[k][0], L[k][1]);
    }
    g.closePath();
    g.fill();
  }
  function treelineTex(kind, seed) {
    const W = 1024, H = 256, R = W3.rng(seed);
    const { c, g } = card(W, H);
    const n = kind === 'bare' ? 70 : kind === 'broad' ? 46 : 130;
    const items = [];
    for (let i = 0; i < n; i++) items.push([R() * W, H * (kind === 'bare' ? 0.5 + R() * 0.45 : kind === 'broad' ? 0.45 + R() * 0.5 : 0.3 + R() * 0.65), R()]);
    items.sort((a, b) => a[1] - b[1]);
    for (const [x, h, r] of items) {
      const v = 26 + r * 22;
      const w = kind === 'bare' ? h * 0.8 : kind === 'broad' ? h * (0.7 + r * 0.4) : h * (0.2 + r * 0.1);
      for (const off of [-W, 0, W]) if (x + off > -w && x + off < W + w) treeSil(g, x + off, H, h, w, v, W3.rng(seed * 7 + ((x * 13) | 0)), kind);
    }
    g.fillStyle = rgb(30, 31, 30);
    g.fillRect(0, H - (kind === 'bare' ? 8 : 14), W, 14);
    return { c, alpha: true };
  }
  TDEF.treelineConifer = () => treelineTex('conifer', 401);
  TDEF.treelineBare = () => treelineTex('bare', 402);
  TDEF.treelineBroad = () => treelineTex('broad', 403);
  /* pts: [[x,z],...] along the edge of the wood; h: height of the card in metres; tileW: metres per texture repeat */
  function treeline(world, pts, o = {}) {
    const t = tex(o.kind === 'bare' ? 'treelineBare' : o.kind === 'broad' ? 'treelineBroad' : 'treelineConifer');
    const h = o.h || 22, tileW = o.tileW || h * 4;
    const pos = [], uv = [], idx = [];
    let along = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      if (i > 0) along += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const y = (o.y != null ? o.y : world.height ? world.height(x, z) : 0) - (o.sink || 1);
      pos.push(x, y, z, x, y + h, z);
      uv.push(along / tileW + (o.shift || 0), 0, along / tileW + (o.shift || 0), 1);
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const map = t.map.clone();
    map.wrapS = T.RepeatWrapping;
    map.wrapT = T.ClampToEdgeWrapping;
    map.needsUpdate = true;
    const m = new T.MeshBasicMaterial({ map, color: new T.Color(o.color || '#2a2e30'), alphaTest: o.kind === 'bare' ? 0.02 : 0.45, transparent: o.kind === 'bare', depthWrite: o.kind !== 'bare', side: T.DoubleSide });
    return add(world, g, m, { cast: false, receive: false });
  }
  /* an arc of treeline around a centre, from angle a0 to a1 (radians, 0 = -z) */
  function treeArc(world, cx, cz, rad, a0, a1, o = {}) {
    const pts = [];
    const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * rad) / 20));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const rr = rad * (1 + (hh(i * 3.7 + rad) - 0.5) * (o.jitter || 0.08));
      pts.push([cx + Math.sin(a) * rr, cz - Math.cos(a) * rr]);
    }
    return treeline(world, pts, o);
  }

  /* footprints: a multiply decal of many overlapping boot prints (white = untouched snow) laid along a path */
  TDEF.trampled = () => {
    const W = 512, H = 1024, R = W3.rng(77);
    const c = cv(W, H), g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    // compacted snow down the middle of the band
    for (let i = 0; i < 60; i++) {
      const x = W / 2 + (R() - 0.5) * W * 0.5, y = R() * H;
      const gr = g.createRadialGradient(x, y, 0, x, y, 60 + R() * 60);
      gr.addColorStop(0, 'rgba(214,220,230,0.35)');
      gr.addColorStop(1, 'rgba(214,220,230,0)');
      g.fillStyle = gr;
      for (const off of [-H, 0, H]) g.fillRect(x - 130, y - 130 + off, 260, 260);
    }
    g.globalCompositeOperation = 'multiply';
    const print = (x, y, a, s, deep) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      const L = 52 * s, Wd = 19 * s;
      const col = (k) => {
        const v = 255 - (255 - [168, 176, 192][k]) * deep;
        return v | 0;
      };
      const gr = g.createRadialGradient(0, -L * 0.12, 0, 0, -L * 0.12, L * 0.55);
      gr.addColorStop(0, `rgb(${col(0)},${col(1)},${col(2)})`);
      gr.addColorStop(0.75, `rgb(${col(0) + 20},${col(1) + 18},${col(2) + 14})`);
      gr.addColorStop(1, 'rgb(255,255,255)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(0, -L * 0.14, Wd * 0.55, L * 0.36, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.ellipse(0, L * 0.32, Wd * 0.45, L * 0.17, 0, 0, TAU);
      g.fill();
      // the toe pushes deepest
      g.fillStyle = `rgba(${col(0) - 12},${col(1) - 12},${col(2) - 8},0.5)`;
      g.beginPath();
      g.ellipse(0, -L * 0.4, Wd * 0.4, L * 0.1, 0, 0, TAU);
      g.fill();
      g.restore();
    };
    for (let i = 0; i < 420; i++) {
      const u = (R() + R() + R()) / 3;
      const x = W * (0.08 + u * 0.84), y = R() * H;
      const a = (R() - 0.5) * 0.5 + (R() < 0.08 ? Math.PI : 0);
      const s = 0.85 + R() * 0.3, deep = (0.55 + R() * 0.45) * (1 - Math.abs(u - 0.5) * 0.9);
      for (const off of [-H, 0, H]) if (y + off > -60 && y + off < H + 60) print(x, y + off, a, s, deep);
    }
    return { c, alpha: false };
  };
  /* a decal ribbon following [[x,z],...]: w wide, tile metres per texture repeat, fading to nothing toward the end */
  function trackDecal(world, pts, o = {}) {
    const w = o.w || 3, tile = o.tile || w * 2;
    const pos = [], uv = [], col = [], idx = [];
    let along = 0;
    const total = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], pr = pts[Math.max(0, i - 1)];
      if (i > 0) along += Math.hypot(p[0] - pr[0], p[1] - pr[1]);
      const dx = q[0] - pr[0], dz = q[1] - pr[1], L = Math.hypot(dx, dz) || 1;
      const nx = -dz / L, nz = dx / L;
      const f = along / total;
      const k = clamp((o.fade0 == null ? 0 : o.fade0) + f * (o.fade == null ? 1 : o.fade));
      for (const s of [-1, 1]) {
        const x = p[0] + nx * s * w * 0.5, z = p[1] + nz * s * w * 0.5;
        pos.push(x, (world.height ? world.height(x, z) : 0) + (o.lift || 0.02), z);
        uv.push(0.5 + (s * w) / (2 * (o.texW || 3)), along / (o.texL || 6));
        col.push(k, k, k);
      }
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // colour = mix(print, white, k): done in the shader by adding k to the texture
    const map = tex(o.tex || 'trampled').map.clone();
    map.needsUpdate = true;
    const m = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: true, blending: T.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, vertexColors: true });
    m.onBeforeCompile = (sh) => {
      // multiply decal: fades to white (no effect) along the path and with the scene's fog
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix( clamp( 1.0 - ( 1.0 - diffuseColor.rgb ) * ' + (o.strength || 1).toFixed(2) + ', 0.0, 1.0 ), vec3( 1.0 ), vColor.r );').replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
#ifdef FOG_EXP2
  float fogF = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
#else
  float fogF = smoothstep( fogNear, fogFar, vFogDepth );
#endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0 ), clamp( fogF * ${(o.fogK || 1.8).toFixed(2)}, 0.0, 1.0 ) );
#endif`
      );
    };
    m.customProgramCacheKey = () => 'mem3d-decal-fade' + (o.fogK || 1.8) + '-' + (o.strength || 1);
    m.userData.mPatched = true;
    return add(world, g, m, { cast: false, receive: false });
  }
  /* a ploughed field under the first thin snow: eight furrows per 5.6 m tile, earth showing on the ridges */
  TDEF.snowFurrows = () => {
    const S = 1024, R = W3.rng(91);
    const c = cv(S), g = c.getContext('2d');
    const h = cv(S), gh = h.getContext('2d');
    const ridge = (n, u) => 0.5 + 0.5 * Math.cos(u * TAU * 8 + (n - 0.5) * 2.2);
    noiseLayer(g, S, { res: 512, P: 6, oct: 4, seed: 91, ramp: (n, u) => {
      const r = ridge(n, u);
      const e = sstep(0.6, 0.92, r * (0.5 + n * 0.75)) * 0.85;
      const s = 206 + n * 44 - (1 - r) * 14;
      return [lerp(s, 84 + n * 30, e), lerp(s + 5, 76 + n * 26, e), lerp(s + 14, 68 + n * 22, e)];
    } });
    noiseLayer(gh, S, { res: 512, P: 6, oct: 4, seed: 91, ramp: (n, u) => {
      const v = 60 + ridge(n, u) * 140 + n * 50;
      return [v, v, v];
    } });
    specks(g, S, R, 5000, '60,52,44', 0.1, 0.4, 1, 3);
    specks(g, S, R, 3000, '255,255,255', 0.15, 0.5, 1, 2);
    return { c, h };
  };
  /* dry stalks and seed heads standing out of the snow */
  TDEF.stalks = () => {
    const S = 256, R = W3.rng(93);
    const { c, g } = card(S);
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const x0 = 20 + R() * 216, hgt = 70 + R() * 180, lean = (R() - 0.5) * 0.5, bend = (R() - 0.5) * 40;
      const v = 120 + R() * 70;
      g.strokeStyle = rgb(v, v * 0.88, v * 0.66);
      g.lineWidth = 1.1 + R() * 1.4;
      const x1 = x0 + Math.sin(lean) * hgt, y1 = 256 - Math.cos(lean) * hgt;
      g.beginPath();
      g.moveTo(x0, 256);
      g.quadraticCurveTo((x0 + x1) / 2 + bend, (256 + y1) / 2, x1, y1);
      g.stroke();
      if (R() < 0.35) {
        g.fillStyle = rgb(v * 0.8, v * 0.7, v * 0.5);
        g.beginPath();
        g.ellipse(x1, y1 + 6, 2.2, 8, lean, 0, TAU);
        g.fill();
      }
    }
    return { c, alpha: true };
  };
  /* earth thrown up onto the snow around a hole: dark clods and crumbs thinning outward (white = untouched) */
  TDEF.spoil = () => {
    const S = 512, R = W3.rng(97);
    const c = cv(S), g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 40; i++) {
      const a = R() * TAU, r = Math.abs((R() + R() - 1) * 120) + 40;
      const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
      const gr = g.createRadialGradient(x, y, 0, x, y, 30 + R() * 50);
      gr.addColorStop(0, 'rgba(150,140,130,0.6)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - 90, y - 90, 180, 180);
    }
    for (let i = 0; i < 900; i++) {
      const a = R() * TAU, r = Math.abs((R() + R() + R() - 1.5) * 150) + 50;
      const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r * 0.9;
      const v = 50 + R() * 50, sz = (1.5 + R() * 7) * (1.2 - r / 300);
      if (sz <= 0.3) continue;
      g.fillStyle = rgb(v + 20, v + 8, v);
      g.beginPath();
      g.ellipse(x, y, sz, sz * (0.5 + R() * 0.5), R() * 3, 0, TAU);
      g.fill();
    }
    return { c };
  };

  /* ------------------------------------------------------------------ architecture */
  /* a wall panel in XY (x 0..w, y 0..top) extruded to z = depth, with openings (rect or arched) */
  function panel(w, h, o = {}) {
    const s = new T.Shape();
    s.moveTo(0, 0);
    s.lineTo(w, 0);
    if (o.top) {
      const n = o.topN || 14;
      for (let i = 0; i <= n; i++) {
        const x = w - (w * i) / n;
        s.lineTo(x, o.top(x));
      }
    } else if (o.gable) {
      s.lineTo(w, h);
      s.lineTo(w / 2, h + o.gable);
      s.lineTo(0, h);
    } else {
      s.lineTo(w, h);
      s.lineTo(0, h);
    }
    s.closePath();
    for (const q of o.holes || []) {
      const p = new T.Path();
      p.moveTo(q.x, q.y);
      p.lineTo(q.x + q.w, q.y);
      if (q.arch) {
        p.lineTo(q.x + q.w, q.y + q.h - q.w / 2);
        p.absarc(q.x + q.w / 2, q.y + q.h - q.w / 2, q.w / 2, 0, Math.PI, false);
      } else {
        p.lineTo(q.x + q.w, q.y + q.h);
        p.lineTo(q.x, q.y + q.h);
      }
      p.closePath();
      s.holes.push(p);
    }
    const g = new T.ExtrudeGeometry(s, { depth: o.depth || 0.4, bevelEnabled: false, curveSegments: o.curve || 10 });
    return boxUV(toNI(g));
  }
  /* hip roof over w x d (centred), rising 'rise', eaves overhang ov */
  function hipRoof(w, d, rise, ov = 0.4, th = 0.14) {
    const W2 = w / 2 + ov, D2 = d / 2 + ov;
    const hx = Math.max(0, W2 - D2);
    const top = rise * (D2 / (d / 2 + ov));
    const v = [
      [-W2, 0, D2], [W2, 0, D2], [hx, top, 0], [-hx, top, 0],
      [W2, 0, -D2], [-W2, 0, -D2], [-hx, top, 0], [hx, top, 0],
      [-W2, 0, -D2], [-W2, 0, D2], [-hx, top, 0],
      [W2, 0, D2], [W2, 0, -D2], [hx, top, 0],
    ];
    const tri = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13];
    const pos = [];
    for (const i of tri) pos.push(...v[i]);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    // slope-aligned UVs: u along the eave, v up the slope (metres)
    const uv = [], p = g.attributes.position, nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const nx = nn.getX(i), nz = nn.getZ(i);
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const alongZ = Math.abs(nz) > Math.abs(nx);
      uv.push(alongZ ? x : z, Math.hypot(alongZ ? D2 - Math.abs(z) : W2 - Math.abs(x), y));
    }
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    // underside so the eaves have thickness from below
    const under = g.clone();
    under.translate(0, -th, 0);
    const ui = under.attributes.position;
    const arr = [];
    for (let i = 0; i < ui.count; i += 3) arr.push(i, i + 2, i + 1);
    const flipped = new T.BufferGeometry();
    const P2 = [], U2 = [];
    for (const i of arr) {
      P2.push(ui.getX(i), ui.getY(i), ui.getZ(i));
      U2.push(under.attributes.uv.getX(i), under.attributes.uv.getY(i));
    }
    flipped.setAttribute('position', new T.Float32BufferAttribute(P2, 3));
    flipped.setAttribute('uv', new T.Float32BufferAttribute(U2, 2));
    flipped.computeVertexNormals();
    return merge([g, flipped]);
  }
  /* gable roof: ridge along x over w x d; returns merged slabs (u along ridge, v down slope) */
  function gableRoof(w, d, rise, ov = 0.45, th = 0.16) {
    const half = d / 2 + ov;
    const ang = Math.atan2(rise, d / 2);
    const len = half / Math.cos(ang);
    const parts = [];
    for (const s of [-1, 1]) {
      const g = new T.BoxGeometry(w + ov * 2, th, len);
      boxUV(g);
      g.translate(0, 0, (s * len) / 2);
      g.rotateX(s * ang);
      g.translate(0, rise + th * 0.5, 0);
      parts.push(g);
    }
    return merge(parts);
  }
  /* soot marks above openings of burnt buildings: white = untouched, soft grey plumes (multiplied) */
  TDEF.soot = () => {
    const S = 256, R = W3.rng(131);
    const c = cv(S), g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      const x = 50 + R() * 156, top = 10 + R() * 150, w = 20 + R() * 50;
      const gr = g.createLinearGradient(0, S, 0, top);
      const a = 0.08 + R() * 0.12;
      gr.addColorStop(0, `rgba(40,34,30,${a * 1.6})`);
      gr.addColorStop(0.6, `rgba(40,34,30,${a})`);
      gr.addColorStop(1, 'rgba(40,34,30,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, (S + top) / 2 + 20, w * 0.5, (S - top) / 2 + 30, 0, 0, TAU);
      g.fill();
    }
    // fade to white at the sides and the bottom edge so the decal has no border
    const fx = g.createLinearGradient(0, 0, S, 0);
    fx.addColorStop(0, 'rgba(255,255,255,1)');
    fx.addColorStop(0.2, 'rgba(255,255,255,0)');
    fx.addColorStop(0.8, 'rgba(255,255,255,0)');
    fx.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = fx;
    g.fillRect(0, 0, S, S);
    const fy = g.createLinearGradient(0, 0, 0, S);
    fy.addColorStop(0, 'rgba(255,255,255,1)');
    fy.addColorStop(0.25, 'rgba(255,255,255,0)');
    fy.addColorStop(0.92, 'rgba(255,255,255,0)');
    fy.addColorStop(1, 'rgba(255,255,255,0.6)');
    g.fillStyle = fy;
    g.fillRect(0, 0, S, S);
    return { c };
  };
  function sootMat() {
    const t = tex('soot');
    return new T.MeshBasicMaterial({ map: t.map, transparent: true, depthWrite: false, fog: false, color: '#ffffff', blending: T.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  /* A small house: footprint w (x) by d (z), eaves at height h, front toward +z.
     o.win: [{side:'front'|'back'|'left'|'right', x (from the left end of that wall), y, w, h, arch, shut, lit, glass}]
     o.door: {side, x, w, h, open (radians), light}
     o.roof: 'gable' | 'hip' | 'flat' | 'none'; o.pitch; o.ruin: {seed, amt}; materials in o.M */
  function house(o) {
    const M = o.M;
    const grp = new T.Group();
    const w = o.w, d = o.d, h = o.h, wt = o.wt || 0.35;
    const R = W3.rng(o.seed || 1);
    const roof = o.roof || 'gable';
    const rise = roof === 'gable' ? (d / 2) * (o.pitch || 0.9) : roof === 'hip' ? (d / 2) * (o.pitch || 0.55) : 0;
    const wins = o.win || [];
    const holesOf = (side) => {
      const L = [];
      for (const q of wins) if (q.side === side) L.push(q);
      if (o.door && (o.door.side || 'front') === side) L.push(Object.assign({ y: 0.05, door: true }, o.door));
      return L;
    };
    const ruinTop = (len, seed, base) => {
      if (!o.ruin) return null;
      const r2 = W3.rng(seed);
      const pts = [];
      const n = 7;
      for (let i = 0; i <= n; i++) pts.push(base * (1 - o.ruin.amt * (0.15 + r2() * 0.75)) + (i === 0 || i === n ? base * 0.1 * o.ruin.amt : 0));
      return (x) => {
        const k = clamp(x / len) * n;
        const i = Math.min(n - 1, Math.floor(k));
        const f = k - i;
        return Math.max(0.5, lerp(pts[i], pts[i + 1], f) + Math.sin(x * 7.3 + seed) * 0.12);
      };
    };
    const walls = [];
    const wallC = [];
    // front/back walls: full width
    for (const side of ['front', 'back']) {
      const L = holesOf(side);
      const top = ruinTop(w, (o.seed || 1) * 7 + (side === 'front' ? 1 : 2), h + (roof === 'gable' ? 0 : 0));
      const g = panel(w, h, { holes: L, depth: wt, top });
      g.translate(-w / 2, 0, 0);
      if (side === 'front') g.translate(0, 0, d / 2 - wt);
      else {
        g.rotateY(Math.PI);
        g.translate(0, 0, -d / 2 + wt);
      }
      walls.push(g);
    }
    // side walls between them, with gables
    for (const side of ['left', 'right']) {
      const L = holesOf(side);
      const dd = d - 2 * wt;
      const top = ruinTop(dd, (o.seed || 1) * 7 + (side === 'left' ? 3 : 4), h + (roof === 'gable' ? rise * 0.6 : 0));
      const g = panel(dd, h, { holes: L.map((q) => Object.assign({}, q, { x: q.x - wt })), depth: wt, gable: !o.ruin && roof === 'gable' ? rise : 0, top });
      g.translate(-dd / 2, 0, 0);
      g.rotateY(side === 'left' ? -Math.PI / 2 : Math.PI / 2);
      g.translate(side === 'left' ? -w / 2 : w / 2 - wt, 0, 0);
      if (side === 'left') g.translate(wt, 0, 0);
      walls.push(g);
    }
    const wm = new T.Mesh(merge(walls), M.wall);
    wm.castShadow = wm.receiveShadow = true;
    grp.add(wm);
    // plinth, sills, frames, shutters, doors
    const trim = [], tcol = [];
    const frame = [], fcol = [];
    const glassL = [], litL = [];
    const place = (g, side) => {
      // local wall coords (x along wall from its left end seen from outside, z outward) -> house coords
      if (side === 'front') g.translate(-w / 2, 0, d / 2);
      else if (side === 'back') {
        g.rotateY(Math.PI);
        g.translate(w / 2, 0, -d / 2);
      } else if (side === 'left') {
        g.rotateY(-Math.PI / 2);
        g.translate(-w / 2, 0, -d / 2);
      } else {
        g.rotateY(Math.PI / 2);
        g.translate(w / 2, 0, d / 2);
      }
      return g;
    };
    if (o.plinth !== false && !o.ruin) {
      for (const side of ['front', 'back', 'left', 'right']) {
        const len = side === 'front' || side === 'back' ? w : d;
        trim.push(place(bx(len + 0.06, o.plinthH || 0.45, 0.08, len / 2, (o.plinthH || 0.45) / 2, 0.03), side));
        tcol.push(o.plinthCol || '#8a8478');
      }
    }
    for (const q of wins.concat(o.door ? [Object.assign({ door: true, side: o.door.side || 'front', y: 0.05 }, o.door)] : [])) {
      const side = q.side || 'front';
      const cx = q.x + q.w / 2;
      const inset = -wt * 0.55;
      if (!q.door) {
        if (!o.ruin || R() < 0.3) {
          trim.push(place(bx(q.w + 0.16, 0.06, 0.16, cx, q.y - 0.03, 0.05), side));
          tcol.push(o.sillCol || '#b8b0a0');
        }
        if (!o.ruin) {
          const rh = q.arch ? q.h - q.w / 2 : q.h;
          const F = o.frameCol || '#d8d2c4';
          for (const g of [bx(q.w, 0.06, 0.06, cx, q.y + 0.03, inset), bx(q.w, 0.06, 0.06, cx, q.y + rh - 0.03, inset), bx(0.06, rh, 0.06, q.x + 0.03, q.y + rh / 2, inset), bx(0.06, rh, 0.06, q.x + q.w - 0.03, q.y + rh / 2, inset), bx(0.045, rh, 0.05, cx, q.y + rh / 2, inset), bx(q.w, 0.045, 0.05, cx, q.y + rh * 0.66, inset)]) {
            frame.push(place(g, side));
            fcol.push(F);
          }
          if (q.shut) {
            const sc = o.shutCol || '#3a4638';
            const open = q.shut === 'closed' ? 0 : 1;
            if (open) {
              frame.push(place(bx(q.w * 0.52, rh, 0.035, q.x - q.w * 0.27, q.y + rh / 2, 0.03), side), place(bx(q.w * 0.52, rh, 0.035, q.x + q.w * 1.27, q.y + rh / 2, 0.03), side));
              fcol.push(sc, sc);
            } else {
              frame.push(place(bx(q.w, rh, 0.04, cx, q.y + rh / 2, -0.03), side));
              fcol.push(sc);
            }
          }
          if (q.glass !== false && q.shut !== 'closed') {
            const pg = place(new T.PlaneGeometry(q.w - 0.06, rh - 0.06).translate(cx, q.y + rh / 2, inset - 0.02), side);
            (q.lit ? litL : glassL).push(pg);
          }
        }
      } else {
        // door: frame + leaf hinged on the left, open by q.open radians (inward)
        const dh = q.h, dw = q.w;
        const F = o.doorFrame || '#3a2e24';
        if (!o.ruin) {
          frame.push(place(bx(0.08, dh, wt * 0.6, q.x - 0.02, dh / 2, -wt * 0.3), side), place(bx(0.08, dh, wt * 0.6, q.x + dw + 0.02, dh / 2, -wt * 0.3), side), place(bx(dw + 0.12, 0.1, wt * 0.6, cx, dh + 0.05, -wt * 0.3), side));
          fcol.push(F, F, F);
          const leaf = bx(dw - 0.04, dh - 0.06, 0.05, dw / 2 - 0.02, (dh - 0.06) / 2 + 0.03, 0);
          leaf.rotateY(q.open || 0);
          leaf.translate(q.x + 0.02, 0, -wt * 0.45);
          frame.push(place(leaf, side));
          fcol.push(o.doorCol || '#4a3a2c');
          trim.push(place(bx(dw + 0.3, 0.14, 0.4, cx, 0.07, 0.2), side));
          tcol.push(o.stepCol || '#7a766e');
        }
        if (q.light) litL.push(place(new T.PlaneGeometry(dw * 0.95, dh).translate(cx, dh / 2, -wt - 0.6), side));
      }
    }
    if (trim.length) add(null, merge(trim, tcol), M.trim, { parent: grp });
    if (frame.length) add(null, merge(frame, fcol), M.frame, { parent: grp });
    if (glassL.length) add(null, merge(glassL), M.glass, { parent: grp, cast: false });
    if (litL.length) add(null, merge(litL), M.lit, { parent: grp, cast: false });
    // dark interior so openings read as rooms, not as the backs of walls
    if (!o.ruin && o.interior !== false) {
      const ig = bx(w - 2 * wt - 0.02, h - 0.02, d - 2 * wt - 0.02, 0, h / 2, 0);
      const inner = add(null, ig, M.dark, { parent: grp, cast: false });
      inner.material = M.darkBack || M.dark;
    }
    // roof
    if (!o.ruin) {
      if (roof === 'gable') {
        const rg = gableRoof(w, d, rise, o.ov == null ? 0.45 : o.ov);
        rg.translate(0, h, 0);
        add(null, rg, M.roof, { parent: grp });
        // bargeboards along the gables
        const ang = Math.atan2(rise, d / 2), L = (d / 2 + 0.5) / Math.cos(ang);
        const bb = [];
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            const g = bx(0.05, 0.22, L, 0, 0, (sz * L) / 2);
            g.rotateX(sz * ang);
            g.translate(sx * (w / 2 + (o.ov == null ? 0.45 : o.ov) - 0.02), h + rise + 0.02, 0);
            bb.push(g);
          }
        add(null, merge(bb), M.frame, { parent: grp });
      } else if (roof === 'hip') {
        const rg = hipRoof(w, d, rise, o.ov == null ? 0.5 : o.ov);
        rg.translate(0, h, 0);
        add(null, rg, M.roof, { parent: grp });
      } else if (roof === 'flat') {
        add(null, bx(w + 0.3, 0.25, d + 0.3, 0, h + 0.12, 0), M.roof, { parent: grp });
        // projecting beam ends
        if (o.beams) {
          const bb = [];
          for (let x = -w / 2 + 0.4; x < w / 2; x += 0.7) bb.push(bx(0.14, 0.14, 0.5, x, h - 0.1, d / 2 + 0.2));
          add(null, merge(bb), M.frame, { parent: grp });
        }
      }
      if (o.chimney) {
        const [cx, cz] = o.chimney;
        add(null, bx(0.55, rise + 1.3, 0.55, cx, h + (rise + 1.3) / 2, cz), M.chim || M.trim, { parent: grp });
        add(null, bx(0.7, 0.1, 0.7, cx, h + rise + 1.35, cz), M.chim || M.trim, { parent: grp });
      }
    }
    return grp;
  }
  /* materials for a house from texture names and tints */
  function houseMats(o) {
    const wallRep = o.wallRep || (o.wall === 'brick' || o.wall === 'brickDark' || o.wall === 'boards' || o.wall === 'logs' ? 0.5 : o.wall === 'fieldstone' || o.wall === 'fieldstoneDark' ? 0.4 : 0.25);
    return {
      wall: mat(o.wall || 'plasterOld', { rep: wallRep, color: o.wallCol || '#ffffff', rough: 0.93, bump: o.wallBump == null ? 1.5 : o.wallBump }),
      trim: mat('plasterOld', { rep: 0.5, vc: true, rough: 0.9, bump: 0.6 }),
      frame: mat('boards', { rep: 1, vc: true, rough: 0.8, bump: 0.4 }),
      roof: mat(o.roofTex || 'tiles', { rep: 0.5, color: o.roofCol || '#ffffff', rough: 0.85, bump: 1.5 }),
      glass: new T.MeshStandardMaterial({ color: '#1a1e22', roughness: 0.08, metalness: 0.4, envMap: o.env || null, envMapIntensity: 1 }),
      lit: new T.MeshBasicMaterial({ color: new T.Color(o.litCol || '#ffc070').multiplyScalar(o.litI || 1.4) }),
      dark: new T.MeshBasicMaterial({ color: o.darkCol || '#050403', side: T.BackSide }),
      chim: mat('brick', { rep: 0.5, rough: 0.95, color: '#c8b8a8' }),
    };
  }
  /* ---- church with a tower and a spire (small-town Poland) */
  function church(o) {
    const M = o.M;
    const g = new T.Group();
    const nave = house({ M, w: 20, d: 11, h: 9, roof: 'gable', pitch: 1.2, seed: 5, plinth: !o.ruin, ruin: o.ruin ? { amt: 0.2 } : null, win: [0, 1, 2, 3].map((i) => ({ side: 'front', x: 3 + i * 4.2, y: 3, w: 1.4, h: 4.2, arch: true })).concat([0, 1, 2, 3].map((i) => ({ side: 'back', x: 3 + i * 4.2, y: 3, w: 1.4, h: 4.2, arch: true }))) });
    g.add(nave);
    const tw = 5.5, th = 22;
    const tower = new T.Group();
    const holes = [{ x: tw / 2 - 0.6, y: th - 5, w: 1.2, h: 2.6, arch: true }];
    const tg = [];
    for (let s = 0; s < 4; s++) {
      const p = panel(tw, th, { holes: s === 1 ? holes.concat([{ x: tw / 2 - 0.9, y: 0.05, w: 1.8, h: 3.4, arch: true }]) : holes, depth: 0.6 });
      p.translate(-tw / 2, 0, tw / 2 - 0.6);
      p.rotateY((s * Math.PI) / 2);
      tg.push(p);
    }
    add(null, merge(tg), M.wall, { parent: tower });
    // cornice and helm spire
    add(null, bx(tw + 0.5, 0.4, tw + 0.5, 0, th + 0.2, 0), M.trim, { parent: tower });
    if (o.ruin) {
      tower.position.set(10 + tw / 2 - 0.3, 0, 0);
      g.add(tower);
      return g;
    }
    const sp = new T.ConeGeometry(tw * 0.72, o.spire || 11, 8);
    boxUV(sp, 1);
    sp.rotateY(Math.PI / 8);
    sp.translate(0, th + 0.4 + (o.spire || 11) / 2, 0);
    add(null, sp, M.spire || M.roof, { parent: tower });
    const cr = merge([bx(0.08, 1.4, 0.08, 0, 0, 0), bx(0.7, 0.08, 0.08, 0, 0.25, 0)]);
    cr.translate(0, th + 0.4 + (o.spire || 11) + 0.6, 0);
    add(null, cr, M.iron || M.frame, { parent: tower });
    tower.position.set(10 + tw / 2 - 0.3, 0, 0);
    g.add(tower);
    return g;
  }

  /* ------------------------------------------------------------------ baking groups for instancing */
  /* flatten a group into one geometry per material (world transforms baked in) */
  function bake(group) {
    group.updateMatrixWorld(true);
    const by = new Map();
    group.traverse((o) => {
      if (!o.isMesh) return;
      const g = toNI(o.geometry.clone());
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const k = o.material;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(g);
    });
    const out = [];
    for (const [m, list] of by) {
      const anyC = list.some((g) => g.attributes.color);
      if (anyC) list.forEach((g) => g.attributes.color || tint(g, '#ffffff'));
      out.push({ geo: merge(list), mat: m });
    }
    return out;
  }
  /* instance baked parts at matrices */
  function instParts(world, parts, mats, o = {}) {
    return parts.map((p) => inst(world, p.geo, p.mat, mats, { cast: o.cast !== false, colors: o.colors }));
  }

  /* ------------------------------------------------------------------ railway track */
  /* ballast bed, sleepers and profiled rails along a curve through [[x,z],...] */
  function track(world, pts, o = {}) {
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
    const L = curve.getLength();
    const n = Math.max(2, Math.ceil(L / (o.step || 1)));
    const ground = o.ground || ((x, z) => world.height(x, z));
    const frames = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const r = new T.Vector3(-t.z, 0, t.x).normalize();
      frames.push({ p, t, r, s: u * L });
    }
    const bedH = o.bedH == null ? 0.35 : o.bedH;
    // ballast: a trapezoid cross-section ribbon
    {
      const prof = o.bedProf || [[-2.3, -0.1], [-1.9, 0.12], [-1.55, bedH], [1.55, bedH], [1.9, 0.12], [2.3, -0.1]];
      const pos = [], uv = [], idx = [];
      const m = prof.length;
      frames.forEach((f, i) => {
        prof.forEach(([lx, ly], k) => {
          const x = f.p.x + f.r.x * lx, z = f.p.z + f.r.z * lx;
          const bump = (W3.fbm(x * 1.7, z * 1.7, 2) - 0.5) * 0.06 * (k > 0 && k < m - 1 ? 1 : 0);
          pos.push(x, ground(x, z) * (k === 0 || k === m - 1 ? 1 : 0) + (k === 0 || k === m - 1 ? ly : ground(f.p.x, f.p.z) + ly + bump), z);
          uv.push(lx, f.s);
        });
        if (i < frames.length - 1)
          for (let k = 0; k < m - 1; k++) {
            const a = i * m + k, b = a + m;
            idx.push(a, a + 1, b, a + 1, b + 1, b);
          }
      });
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      add(world, g, o.ballastMat || mat('gravel', { rep: 1 / 1.2, rough: 0.95, bump: 2.5, color: o.ballastCol || '#b8b2a8' }), { cast: false });
    }
    // sleepers (timber), slightly irregular
    const R = W3.rng(o.seed || 17);
    const sl = [];
    const gap = o.sleeperGap || 0.65;
    const cols = [];
    const yTop = bedH + 0.02;
    for (let s = gap / 2; s < L; s += gap) {
      const u = s / L;
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const ang = Math.atan2(t.x, t.z);
      sl.push(M4(p.x, ground(p.x, p.z) + yTop + (R() - 0.5) * 0.02, p.z, ang + (R() - 0.5) * 0.03, [1, 1, 1], (R() - 0.5) * 0.02, 0));
      const v = 0.7 + R() * 0.45;
      cols.push(new T.Color(v, v * 0.96, v * 0.9));
    }
    const sg = bx(2.6, 0.16, 0.26, 0, 0.0, 0);
    // chamfer the top edges a little by scaling the top vertices inward
    inst(world, sg, mat('planks', { rep: [1 / 2, 1 / 2], rough: 0.95, bump: 1.5, color: o.sleeperCol || '#8a7a6a' }), sl, { cast: true, colors: cols });
    // tie plates
    const tp = bx(0.34, 0.03, 0.2, 0, 0.095, 0);
    const tl = [];
    const G2 = 0.7175;
    sl.forEach((m) => {
      for (const sx of [-G2, G2]) tl.push(m.clone().multiply(new T.Matrix4().makeTranslation(sx, 0, 0)));
    });
    inst(world, tp, plain('#3a3632', 0.8, 0.3, { pbr: true }), tl, { cast: false });
    // rails: head, web and foot as one profile, swept along the curve
    const railY = yTop + 0.08 + 0.03;
    const prof = [[-0.066, 0], [0.066, 0], [0.066, 0.012], [0.009, 0.02], [0.009, 0.1], [0.034, 0.108], [0.036, 0.142], [-0.036, 0.142], [-0.034, 0.108], [-0.009, 0.1], [-0.009, 0.02], [-0.066, 0.012]];
    const headTop = (k) => prof[k][1] >= 0.141;
    for (const side of [-G2, G2]) {
      const pos = [], uv = [], col = [];
      const push = (f, k) => {
        const [lx, ly] = prof[k];
        const x = f.p.x + f.r.x * (side + lx), z = f.p.z + f.r.z * (side + lx);
        pos.push(x, ground(f.p.x, f.p.z) + railY + ly, z);
        uv.push(f.s, k * 0.05);
        const polished = headTop(k) && headTop((k + 1) % prof.length);
        void polished;
      };
      for (let i = 0; i < frames.length - 1; i++)
        for (let k = 0; k < prof.length; k++) {
          const k2 = (k + 1) % prof.length;
          const f0 = frames[i], f1 = frames[i + 1];
          const top = headTop(k) && headTop(k2);
          const c = top ? [0.42, 0.42, 0.43] : [0.16, 0.11, 0.08];
          for (const [f, kk] of [[f0, k], [f1, k], [f1, k2], [f0, k], [f1, k2], [f0, k2]]) {
            push(f, kk);
            col.push(...c);
          }
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      add(world, g, o.railMat || new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.7, envMap: o.env || null, envMapIntensity: 0.34 }), { cast: true });
    }
    return { curve, L, frames, railY, yTop };
  }

  /* ------------------------------------------------------------------ G10-type covered goods wagon (Deutsche Reichsbahn) */
  function wagonGroup(o = {}) {
    const g = new T.Group();
    const Lb = 7.72, Wb = 2.74, Hw = 2.18, floorY = 1.2;
    const wood = o.woodMat || mat('boards', { rep: 0.5, rough: 0.9, bump: 1.2, color: o.color || '#7a4a38' });
    const steel = o.steelMat || plain('#2a2624', 0.75, 0.35, { pbr: true });
    const roofM = o.roofMat || mat('tarpaper', { rep: 0.5, rough: 0.9, color: o.snow ? '#d0d4d8' : '#8a8680' });
    const addm = (geo, m) => add(null, geo, m, { parent: g });
    // body sides with the door opening
    const dw = 1.9, dh = 1.95;
    for (const s of [-1, 1]) {
      const p = panel(Lb, Hw, { depth: 0.05, holes: [{ x: Lb / 2 - dw / 2, y: 0.02, w: dw, h: dh }, { x: 0.5, y: Hw - 0.5, w: 0.55, h: 0.32 }, { x: Lb - 1.05, y: Hw - 0.5, w: 0.55, h: 0.32 }] });
      p.translate(-Lb / 2, floorY, Wb / 2 - 0.05);
      if (s < 0) p.rotateY(Math.PI);
      addm(p, wood);
    }
    // ends
    for (const s of [-1, 1]) {
      const e = panel(Wb, Hw, { depth: 0.05, gable: 0.32 });
      e.translate(-Wb / 2, floorY, 0);
      e.rotateY(Math.PI / 2);
      e.translate(s * (Lb / 2) - (s > 0 ? 0.05 : 0), 0, 0);
      addm(e, wood);
    }
    // dark interior
    add(null, bx(Lb - 0.12, Hw - 0.05, Wb - 0.12, 0, floorY + Hw / 2, 0), new T.MeshBasicMaterial({ color: '#070605', side: T.BackSide }), { parent: g, cast: false });
    // steel framing: corner posts, door posts, diagonal braces, top and bottom rails
    const fr = [];
    for (const s of [-1, 1]) {
      const z = s * (Wb / 2 + 0.02);
      for (const x of [-Lb / 2 + 0.06, Lb / 2 - 0.06, -dw / 2 - 0.08, dw / 2 + 0.08]) fr.push(bx(0.12, Hw, 0.05, x, floorY + Hw / 2, z));
      fr.push(bx(Lb, 0.1, 0.05, 0, floorY + Hw - 0.05, z), bx(Lb, 0.16, 0.06, 0, floorY + 0.08, z));
      // K-bracing each side of the door
      for (const sx of [-1, 1]) {
        const x0 = sx * (dw / 2 + 0.1), x1 = sx * (Lb / 2 - 0.1);
        const a = [x0, floorY + 0.12, z], b = [x1, floorY + Hw - 0.1, z];
        const c = [(x0 + x1) / 2, floorY + Hw / 2, z];
        fr.push(cyAB(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], 0.035, 0.035, 4), cyAB([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], b, 0.035, 0.035, 4));
        fr.push(bx(0.08, Hw, 0.04, c[0], floorY + Hw / 2, z));
      }
      // door rails and the sliding door (slightly open)
      fr.push(bx(Lb * 0.62, 0.05, 0.08, 0, floorY + Hw + 0.02, z + s * 0.04), bx(Lb * 0.62, 0.05, 0.08, 0, floorY - 0.02, z + s * 0.04));
    }
    // underframe: sole bars, buffers, headstocks
    for (const s of [-1, 1]) fr.push(bx(Lb + 0.3, 0.3, 0.08, 0, floorY - 0.15, s * 1.0));
    for (const s of [-1, 1]) {
      fr.push(bx(0.2, 0.34, Wb, s * (Lb / 2 + 0.12), floorY - 0.12, 0));
      for (const bz of [-0.875, 0.875]) {
        const b1 = new T.CylinderGeometry(0.1, 0.1, 0.42, 12);
        b1.rotateZ(Math.PI / 2);
        b1.translate(s * (Lb / 2 + 0.42), floorY - 0.12, bz);
        const b2 = new T.CylinderGeometry(0.2, 0.2, 0.05, 16);
        b2.rotateZ(Math.PI / 2);
        b2.translate(s * (Lb / 2 + 0.64), floorY - 0.12, bz);
        fr.push(b1, b2);
      }
    }
    // axle boxes, springs, wheels (two axles, 4.5 m apart)
    const wheels = [];
    for (const ax of [-2.25, 2.25]) {
      for (const s of [-1, 1]) {
        fr.push(bx(0.28, 0.3, 0.18, ax, 0.5, s * 0.95), bx(1.3, 0.08, 0.12, ax, 0.78, s * 0.95), bx(1.0, 0.06, 0.12, ax, 0.72, s * 0.95));
        const wh = new T.CylinderGeometry(0.5, 0.5, 0.12, 20);
        wh.rotateX(Math.PI / 2);
        wh.translate(ax, 0.5, s * 0.75);
        const fl = new T.CylinderGeometry(0.54, 0.54, 0.03, 20);
        fl.rotateX(Math.PI / 2);
        fl.translate(ax, 0.5, s * 0.69);
        wheels.push(wh, fl);
      }
      const axle = new T.CylinderGeometry(0.07, 0.07, 1.8, 8);
      axle.rotateX(Math.PI / 2);
      axle.translate(ax, 0.5, 0);
      wheels.push(axle);
    }
    addm(merge(fr.map((x) => toNI(x))), steel);
    addm(merge(wheels.map((x) => toNI(x))), steel);
    // floor beams and the curved roof
    addm(bx(Lb, 0.12, Wb, 0, floorY - 0.02, 0), steel);
    const roof = new T.CylinderGeometry(4.4, 4.4, Lb + 0.24, 36, 1, true, -0.36, 0.72);
    roof.rotateZ(Math.PI / 2);
    roof.rotateX(-Math.PI / 2);
    boxUV(roof);
    roof.translate(0, floorY + Hw + 0.32 - 4.4 + 0.02 + 0.0, 0);
    const rm = addm(roof, roofM);
    rm.material.side = T.DoubleSide;
    // sliding door (per wagon it can be ajar)
    g.userData.door = { w: dw, h: dh, y: floorY + 0.01, z: Wb / 2 + 0.07 };
    g.userData.floorY = floorY;
    g.userData.len = Lb + 1.3;
    return g;
  }
  /* a line of wagons on a track curve: doors ajar by various amounts */
  function wagons(world, trk, list, o = {}) {
    const proto = wagonGroup(o);
    const parts = bake(proto);
    const doorW = proto.userData.door;
    const mats = [], doors = [];
    const dm = mat('boards', { rep: 0.5, rough: 0.9, bump: 1.2, color: o.color || '#7a4a38' });
    for (const q of list) {
      const s = q.s, u = clamp(s / trk.L);
      const p = trk.curve.getPointAt(u), t = trk.curve.getTangentAt(u);
      const ang = Math.atan2(-t.z, t.x);
      const base = new T.Matrix4().compose(new T.Vector3(p.x, world.height(p.x, p.z) + trk.railY + 0.14 - 0.02, p.z), new T.Quaternion().setFromEuler(new T.Euler(0, ang, 0)), new T.Vector3(1, 1, 1));
      mats.push(base);
      for (const side of [-1, 1]) {
        const open = q.open ? q.open[side > 0 ? 1 : 0] || 0 : 0;
        doors.push(base.clone().multiply(new T.Matrix4().makeTranslation(-open, doorW.y + doorW.h / 2, side * doorW.z)));
      }
    }
    instParts(world, parts, mats, { cast: true });
    inst(world, bx(doorW.w + 0.1, doorW.h + 0.06, 0.06, 0, 0, 0), dm, doors, { cast: true });
    return proto;
  }

  /* ------------------------------------------------------------------ camp structures */
  /* concrete fence post, the top curving toward the camp (+x), with porcelain insulators */
  function fencePostGeo(o = {}) {
    const H = o.h || 3.3, bend = o.bend == null ? 0.75 : o.bend;
    const pts = [[0, -0.3, 0], [0, H * 0.5, 0], [0, H - 0.5, 0]];
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * bend;
      pts.push([(1 - Math.cos(a)) * 0.9, H - 0.5 + Math.sin(a) * 0.9, 0]);
    }
    const rad = pts.map((_, i) => (i < 3 ? 0.085 : 0.085 - (i - 2) * 0.006));
    const g = tube(pts, rad, 4, null, Math.PI / 4);
    return { post: g, H, tip: pts[pts.length - 1] };
  }
  /* straight wire spans [a, b, a, b, ...] as one instanced mesh of thin cylinders */
  function wireMesh(world, pairs, o = {}) {
    const g = new T.CylinderGeometry(o.r || 0.005, o.r || 0.005, 1, 4, 1, true);
    g.rotateZ(-Math.PI / 2);
    g.translate(0.5, 0, 0);
    const mats = [];
    const A = new T.Vector3(), Bv = new T.Vector3(), D = new T.Vector3();
    const q = new T.Quaternion(), X = new T.Vector3(1, 0, 0);
    for (let i = 0; i < pairs.length; i += 2) {
      A.set(...pairs[i]);
      Bv.set(...pairs[i + 1]);
      D.subVectors(Bv, A);
      const L = D.length();
      if (L < 1e-3) continue;
      q.setFromUnitVectors(X, D.normalize());
      mats.push(new T.Matrix4().compose(A.clone(), q.clone(), new T.Vector3(L, 1, 1)));
    }
    return inst(world, g, plain(o.col || '#2a2624', 0.6, 0.5, { pbr: true }), mats, { cast: false });
  }
  /* a camp fence along a polyline (two parallel lines when double): posts, insulators, wires, lamps */
  function campFence(world, path, o = {}) {
    const gap = o.gap || 3.4;
    const lines = o.double ? [-(o.sep || 2.6) / 2, (o.sep || 2.6) / 2] : [0];
    const { post, H, tip } = fencePostGeo(o);
    const posts = [], ins = [], lampsAt = [];
    const wire = [];
    const heights = [];
    for (let h = 0.3; h < H - 0.2; h += o.wireGap || 0.33) heights.push(h);
    const insG = merge([toNI(new T.CylinderGeometry(0.028, 0.028, 0.07, 8)), toNI(new T.CylinderGeometry(0.018, 0.018, 0.1, 6).translate(0, -0.02, 0))]);
    insG.rotateZ(Math.PI / 2);
    let li = 0;
    for (let seg = 0; seg < path.length - 1; seg++) {
      const [x0, z0] = path[seg], [x1, z1] = path[seg + 1];
      const L = Math.hypot(x1 - x0, z1 - z0);
      const dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      const nx = -dz * (o.inside || 1), nz = dx * (o.inside || 1); // toward the camp
      const ang = Math.atan2(-nz, nx);
      for (const off of lines) {
        let prev = null;
        for (let s = seg === 0 ? 0 : gap; s <= L + 0.01; s += gap) {
          const x = x0 + dx * s + nx * off, z = z0 + dz * s + nz * off;
          const y = world.height(x, z);
          posts.push(M4(x, y, z, ang));
          for (const h of heights) ins.push(M4(x + nx * 0.1, y + h, z + nz * 0.1, ang));
          if (prev) for (const h of heights) wire.push([prev[0] + nx * 0.13, prev[1] + h, prev[2] + nz * 0.13], [x + nx * 0.13, y + h, z + nz * 0.13]);
          if (off === lines[lines.length - 1] && li++ % (o.lampEvery || 2) === 0) lampsAt.push([x + nx * tip[0], y + tip[1] - 0.05, z + nz * tip[0]]);
          prev = [x, y, z];
        }
      }
    }
    const pm = o.postMat || mat('concrete', { rep: 1, rough: 0.95, bump: 1, color: o.postCol || '#d8d4cc' });
    inst(world, post, pm, posts, { cast: true });
    inst(world, insG, plain('#e8e4dc', 0.35, 0, { pbr: true }), ins, { cast: false });
    // wires: thin instanced cylinders (sub-pixel at a distance, so they fade out as real wire does)
    wireMesh(world, wire, { r: o.wireR || 0.005, col: o.wireCol || '#2a2624' });
    // lamps hanging from the curved tops
    if (lampsAt.length) {
      const shade = merge([toNI(new T.ConeGeometry(0.2, 0.14, 12, 1, true).translate(0, -0.07, 0)), toNI(new T.CylinderGeometry(0.02, 0.02, 0.12, 6).translate(0, 0.04, 0))]);
      inst(world, shade, plain('#2a2c2a', 0.6, 0.4, { side: T.DoubleSide, pbr: true }), lampsAt.map((p) => M4(p[0], p[1], p[2])), { cast: false });
      if (o.lit) {
        glows(world, lampsAt.map((p) => ({ x: p[0], y: p[1] - 0.18, z: p[2], s: o.lampGlow || 1.2, c: [1.2, 1.0, 0.75], a: 0.7 })));
        inst(world, new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: new T.Color('#fff0d0').multiplyScalar(2) }), lampsAt.map((p) => M4(p[0], p[1] - 0.14, p[2])), { cast: false });
      }
    }
    return { lamps: lampsAt, H };
  }
  /* wooden watchtower: four legs, braces, a cabin with windows and a pyramid roof */
  function towerGroup(o = {}) {
    const g = new T.Group();
    const Hl = o.h || 6, w = o.w || 3.2, cw = o.cw || 3.4, ch = 2.3;
    const wood = mat('boards', { rep: 0.5, rough: 0.9, bump: 1.2, color: o.col || '#8a7866' });
    const roofM = mat(o.roofTex || 'tarpaper', { rep: 0.5, rough: 0.9, color: o.roofCol || '#9a9690' });
    const beams = [];
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) beams.push(cyAB([sx * w * 0.62, 0, sz * w * 0.62], [sx * w * 0.45, Hl, sz * w * 0.45], 0.1, 0.09, 6));
    for (let k = 0; k < 3; k++) {
      const y0 = (k * Hl) / 3 + 0.3, y1 = ((k + 1) * Hl) / 3;
      const r0 = lerp(0.62, 0.45, y0 / Hl) * w, r1 = lerp(0.62, 0.45, y1 / Hl) * w;
      for (let sd = 0; sd < 4; sd++) {
        const a = (sd * Math.PI) / 2;
        const c = Math.cos(a), s = Math.sin(a);
        const pA = [c * r0 - s * r0, y0, s * r0 + c * r0], pB = [c * r1 + s * r1, y1, s * r1 - c * r1];
        beams.push(cyAB(pA, pB, 0.05, 0.05, 4));
        beams.push(cyAB([c * r1 - s * r1, y1, s * r1 + c * r1], [c * r1 + s * r1, y1, s * r1 - c * r1], 0.05, 0.05, 4));
      }
    }
    add(null, merge(beams.map(toNI)), wood, { parent: g });
    // platform and cabin
    add(null, bx(cw + 0.8, 0.15, cw + 0.8, 0, Hl, 0), wood, { parent: g });
    const cab = [];
    for (let sd = 0; sd < 4; sd++) {
      const p = panel(cw, ch, { depth: 0.08, holes: [{ x: 0.35, y: 1.0, w: cw - 0.7, h: 0.85 }] });
      p.translate(-cw / 2, 0, cw / 2 - 0.08);
      p.rotateY((sd * Math.PI) / 2);
      cab.push(p);
    }
    const cabG = merge(cab);
    cabG.translate(0, Hl + 0.07, 0);
    add(null, cabG, wood, { parent: g });
    add(null, bx(cw - 0.2, ch - 0.1, cw - 0.2, 0, Hl + ch / 2, 0), new T.MeshBasicMaterial({ color: '#0a0908', side: T.BackSide }), { parent: g, cast: false });
    // rail around the platform
    const rl = [];
    for (let sd = 0; sd < 4; sd++) {
      const a = (sd * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), r = (cw + 0.7) / 2;
      rl.push(cyAB([c * r - s * r, Hl + 1.0, s * r + c * r], [c * r + s * r, Hl + 1.0, s * r - c * r], 0.035, 0.035, 4));
    }
    add(null, merge(rl.map(toNI)), wood, { parent: g });
    const roof = new T.ConeGeometry((cw / 2) * 1.62, o.roofH || 1.5, 4, 1);
    roof.rotateY(Math.PI / 4);
    boxUV(roof);
    roof.translate(0, Hl + ch + 0.07 + (o.roofH || 1.5) / 2, 0);
    add(null, roof, roofM, { parent: g });
    g.userData.top = Hl + ch;
    return g;
  }
  /* barrack as a single geometry set (for rows): kind 'stable' (Birkenau horse-stable type), 'brick', 'hut' */
  function barrackGroup(o = {}) {
    const g = new T.Group();
    const kind = o.kind || 'stable';
    const L = o.len || (kind === 'hut' ? 30 : 40), Wd = o.w || (kind === 'hut' ? 10 : 9.6), Hw = kind === 'brick' ? 2.8 : kind === 'hut' ? 2.4 : 2.5;
    const wallM = kind === 'brick' ? mat('brick', { rep: 0.5, rough: 0.95, bump: 1.4, color: o.col || '#c0a898' }) : mat('boards', { rep: 0.5, rough: 0.92, bump: 1.2, color: o.col || '#7a7a6a' });
    const roofM = mat(o.roofTex || 'tarpaper', { rep: 0.5, rough: 0.9, color: o.roofCol || '#8a8884' });
    const nwin = Math.floor(L / 4);
    const wins = [];
    for (let i = 0; i < nwin; i++) wins.push({ x: 1.6 + i * ((L - 3.2) / Math.max(1, nwin - 1)) - 0.35, y: kind === 'stable' ? Hw - 0.55 : 1.1, w: kind === 'stable' ? 0.7 : 0.9, h: kind === 'stable' ? 0.4 : 1.0 });
    for (const s of [-1, 1]) {
      const p = panel(L, Hw, { depth: 0.12, holes: wins });
      p.translate(-L / 2, 0, Wd / 2 - 0.12);
      if (s < 0) p.rotateY(Math.PI);
      add(null, p, wallM, { parent: g });
    }
    const rise = kind === 'brick' ? 2.6 : kind === 'hut' ? 1.8 : 1.9;
    for (const s of [-1, 1]) {
      const e = panel(Wd - 0.24, Hw, { depth: 0.12, gable: rise, holes: [{ x: Wd / 2 - 0.12 - 0.9, y: 0.05, w: 1.8, h: 2.1 }] });
      e.translate(-(Wd - 0.24) / 2, 0, 0);
      e.rotateY(Math.PI / 2);
      e.translate(s * (L / 2) - (s > 0 ? 0.12 : 0), 0, 0);
      add(null, e, wallM, { parent: g });
    }
    add(null, bx(L - 0.3, Hw + rise - 0.3, Wd - 0.3, 0, (Hw + rise - 0.3) / 2, 0), new T.MeshBasicMaterial({ color: '#070606', side: T.BackSide }), { parent: g, cast: false });
    // doors (closed) in the gables
    const doorM = mat('boards', { rep: 0.8, rough: 0.9, color: '#5a4a3a' });
    for (const s of [-1, 1]) add(null, bx(0.06, 2.1, 1.8, s * (L / 2 - 0.05), 1.1, 0), doorM, { parent: g });
    // roof
    const rg = gableRoof(L, Wd, rise, 0.4, 0.12);
    rg.translate(0, Hw, 0);
    add(null, rg, roofM, { parent: g });
    if (kind === 'stable') {
      // ridge skylight / ventilation clerestory along the whole roof
      add(null, bx(L - 2, 0.45, 1.3, 0, Hw + rise + 0.2, 0), wallM, { parent: g });
      const r2 = gableRoof(L - 1.6, 1.4, 0.35, 0.2, 0.08);
      r2.translate(0, Hw + rise + 0.42, 0);
      add(null, r2, roofM, { parent: g });
    }
    if (kind === 'brick' || kind === 'hut') {
      const cm = mat('brick', { rep: 0.5, rough: 0.95, color: '#b0a098' });
      for (const x of kind === 'hut' ? [0] : [-L / 3, L / 3]) add(null, bx(0.5, 1.4, 0.5, x, Hw + rise - 0.2, 0.6), cm, { parent: g });
    }
    if (o.stilts) {
      // on short stilts (so the guards could see under the floor)
      for (let x = -L / 2 + 1; x <= L / 2 - 1; x += 2.5) for (const s of [-1, 1]) add(null, bx(0.25, 0.7, 0.25, x, -0.35, s * (Wd / 2 - 0.4)), mat('boards', { rep: 1, color: '#6a5a4a' }), { parent: g });
    }
    g.userData = { L, Wd, H: Hw + rise };
    return g;
  }

  /* ------------------------------------------------------------------ props (each returns a Group, origin on the ground) */
  function roundedBoxGeo(w, h, d, r, seg = 3) {
    const s = new T.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * Math.min(r, d * 0.3), bevelEnabled: true, bevelThickness: Math.min(r, d * 0.3), bevelSize: Math.min(r, d * 0.3) * 0.8, bevelSegments: seg, curveSegments: seg * 2 });
    g.translate(0, 0, -(d - 2 * Math.min(r, d * 0.3)) / 2);
    return boxUV(toNI(g));
  }
  const PROPM = {};
  function propMats() {
    if (PROPM.ok && PROPM.T === T) return PROPM;
    Object.assign(PROPM, {
      ok: true,
      T,
      leather: (c) => mat('leather', { rep: 3, rough: 0.7, color: c || '#5a3a24', vc: true }),
      cloth: (c) => mat('cloth', { rep: 3, rough: 0.95, color: c || '#4a4640', vc: true }),
      metal: () => plain('#8a8478', 0.45, 0.8, { pbr: true }),
      dark: () => plain('#141210', 0.6, 0.2),
    });
    return PROPM;
  }
  /* a suitcase lying (lie=true) or standing, w x h x d, with corners, straps and a handle */
  function suitcase(o = {}) {
    const g = new T.Group();
    const w = o.w || 0.62, h = o.h || 0.4, d = o.d || 0.18;
    const PM = propMats();
    const body = roundedBoxGeo(w, h, d, 0.025, 2);
    tint(body, o.col || '#6a4a30');
    add(null, body, o.fibre ? mat('leather', { rep: 2, rough: 0.85, color: '#ffffff', vc: true }) : PM.leather('#ffffff'), { parent: g });
    const parts = [];
    for (const sx of [-1, 1]) {
      parts.push(bx(0.05, h + 0.012, d + 0.012, sx * w * 0.28, 0, 0));
      for (const sy of [-1, 1]) parts.push(bx(0.06, 0.06, d + 0.01, sx * (w / 2 - 0.02), sy * (h / 2 - 0.02), 0));
    }
    const straps = merge(parts);
    tint(straps, o.strap || '#2a1c12');
    add(null, straps, PM.leather('#ffffff'), { parent: g });
    const hd = new T.TorusGeometry(0.06, 0.012, 6, 12, Math.PI);
    hd.translate(0, h / 2, 0);
    add(null, tint(boxUV(toNI(hd)), '#1e140c'), PM.leather('#ffffff'), { parent: g });
    const lk = merge([bx(0.035, 0.03, 0.02, -0.12, h / 2 - 0.02, d / 2 + 0.005), bx(0.035, 0.03, 0.02, 0.12, h / 2 - 0.02, d / 2 + 0.005)]);
    add(null, lk, PM.metal(), { parent: g });
    // lie flat or stand on the long edge
    if (o.lie) {
      g.rotation.x = -Math.PI / 2;
      g.position.y = d / 2;
    } else g.position.y = h / 2;
    const wrap = new T.Group();
    wrap.add(g);
    return wrap;
  }
  /* a cloth bundle knotted at the top */
  function bundle(o = {}) {
    const g = new T.Group();
    const s = o.s || 0.35;
    const geo = new T.IcosahedronGeometry(s, 3);
    const p = geo.attributes.position;
    const R = W3.rng(o.seed || 3);
    const ph = [R() * 5, R() * 5];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + (W3.fbm(x * 5 + ph[0], y * 5 + z * 4 + ph[1], 3) - 0.5) * 0.28 + Math.sin(Math.atan2(z, x) * 7 + y * 6) * 0.05 * sstep(-0.2 * s, 0.6 * s, y);
      p.setXYZ(i, x * n * 1.15, Math.max(y * n * 0.72, -s * 0.5), z * n);
    }
    const g2 = boxUV(toNI(geo), 2);
    g2.computeVertexNormals();
    tint(g2, o.col || '#6a5a4a');
    const cm = mat(o.tex || 'cloth', { rep: o.tex ? 2 : 3, rough: 0.95, vc: true });
    add(null, g2, cm, { parent: g, pos: [0, s * 0.5, 0] });
    // the knot and its ears
    const k = [toNI(new T.SphereGeometry(s * 0.16, 8, 6).translate(0, s * 1.05, 0))];
    for (const sx of [-1, 1]) {
      const e = new T.ConeGeometry(s * 0.12, s * 0.42, 6);
      e.rotateZ(sx * 1.0);
      e.translate(sx * s * 0.2, s * 1.14, 0);
      k.push(toNI(e));
    }
    const kg = boxUV(merge(k), 2);
    tint(kg, o.col || '#6a5a4a');
    add(null, kg, cm, { parent: g });
    return g;
  }
  /* a coat or blanket dropped on the ground: a folded, crumpled sheet */
  function coat(o = {}) {
    const g = new T.Group();
    const L = o.len || 1.1, Wd = o.w || 0.75;
    const geo = new T.PlaneGeometry(L, Wd, 30, 20);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const R = W3.rng(o.seed || 5);
    const ph = [R() * 9, R() * 9];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const folds = Math.sin(x * 9 + ph[0] + Math.sin(z * 5) * 1.5) * 0.025 + Math.sin(z * 13 + ph[1]) * 0.012;
      const lump = Math.max(0, W3.fbm(x * 2.5 + ph[0], z * 2.5 + ph[1], 3) - 0.35) * 0.3;
      const edge = Math.min(1, (L / 2 - Math.abs(x)) * 12, (Wd / 2 - Math.abs(z)) * 12);
      p.setY(i, (folds + lump + 0.015) * Math.max(0, edge));
      // sleeves: the outline narrows at one end
      const kx = (x + L / 2) / L;
      if (kx > 0.72) p.setZ(i, z * (1 - (kx - 0.72) * 1.2) + Math.sin(kx * 7) * 0.05);
    }
    geo.computeVertexNormals();
    const g2 = toNI(geo);
    boxUV(g2, 2);
    tint(g2, o.col || '#3a3834');
    const m = mat('cloth', { rep: 3, rough: 0.95, vc: true, side: T.DoubleSide });
    add(null, g2, m, { parent: g });
    // a collar and buttons
    const bt = [];
    for (let i = 0; i < 4; i++) bt.push(toNI(new T.CylinderGeometry(0.012, 0.012, 0.006, 8).translate(-L * 0.3 + i * 0.13, 0.03, 0.02)));
    add(null, merge(bt), plain('#1a1612', 0.5), { parent: g });
    return g;
  }
  /* a child's leather shoe with a strap (about 17 cm long) */
  function shoe(o = {}) {
    const g = new T.Group();
    const L = o.len || 0.17;
    const up = new T.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI / 2);
    up.scale(L / 2, L * 0.36, L * 0.3);
    const p = up.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setY(i, p.getY(i) * (x > 0 ? 0.8 : 1.05));
      p.setZ(i, p.getZ(i) * (x > 0 ? 1.08 : 0.92));
    }
    up.computeVertexNormals();
    const ug = boxUV(toNI(up), 4);
    tint(ug, o.col || '#2e2018');
    const lm = mat('leather', { rep: 6, rough: 0.55, vc: true, pbr: true });
    add(null, ug, lm, { parent: g, pos: [0, 0.012, 0] });
    const sole = new T.CylinderGeometry(1, 1, 0.014, 20);
    sole.scale(L / 2 + 0.006, 1, L * 0.31 + 0.006);
    const sg = boxUV(toNI(sole), 4);
    tint(sg, '#1a1410');
    add(null, sg, lm, { parent: g, pos: [0, 0.007, 0] });
    // the opening and the strap
    const op = new T.CircleGeometry(1, 16);
    op.scale(L * 0.24, L * 0.15, 1);
    op.rotateX(-Math.PI / 2);
    add(null, op, new T.MeshBasicMaterial({ color: '#0a0706' }), { parent: g, pos: [-L * 0.14, L * 0.3 + 0.004, 0], cast: false });
    const st = new T.TorusGeometry(L * 0.19, 0.006, 4, 12, Math.PI);
    st.rotateY(Math.PI / 2);
    add(null, tint(boxUV(toNI(st)), '#241810'), lm, { parent: g, pos: [L * 0.02, L * 0.18, 0] });
    return g;
  }
  /* a 1930s pram: boat body, folding hood, four large spoked wheels on springs, handle */
  function pram(o = {}) {
    const g = new T.Group();
    const paint = new T.MeshStandardMaterial({ color: o.col || '#1c1e22', roughness: 0.45, metalness: 0.2 });
    const chrome = plain('#b8b8b4', 0.3, 0.9, { pbr: true });
    const hoodM = mat('leather', { rep: 3, rough: 0.7, color: o.hood || '#1a1a1a', side: T.DoubleSide });
    // body: side profile extruded across
    const s = new T.Shape();
    s.moveTo(-0.45, 0.36);
    s.lineTo(0.45, 0.36);
    s.quadraticCurveTo(0.5, 0.12, 0.3, 0.02);
    s.lineTo(-0.3, 0.02);
    s.quadraticCurveTo(-0.52, 0.12, -0.45, 0.36);
    const bg = new T.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    bg.translate(0, 0, -0.24);
    const body = add(null, boxUV(toNI(bg)), paint, { parent: g, pos: [0, 0.42, 0] });
    void body;
    add(null, bx(0.86, 0.02, 0.44, 0, 0.79, 0), plain('#0c0c0c', 0.9), { parent: g });
    // hood over the rear half with ribs
    const hood = new T.SphereGeometry(0.26, 16, 8, 0, Math.PI, 0, Math.PI / 2);
    hood.rotateY(Math.PI / 2);
    hood.scale(1.2, 1.25, 1);
    add(null, boxUV(toNI(hood)), hoodM, { parent: g, pos: [-0.25, 0.79, 0] });
    // chassis, springs, wheels
    const ch = [];
    for (const sz of [-1, 1]) {
      ch.push(cyAB([-0.36, 0.28, sz * 0.2], [0.36, 0.28, sz * 0.2], 0.012, 0.012, 5));
      for (const sx of [-1, 1]) ch.push(tube([[sx * 0.36, 0.28, sz * 0.2], [sx * 0.42, 0.36, sz * 0.2], [sx * 0.36, 0.42, sz * 0.2]], [0.01, 0.01, 0.01], 5));
    }
    ch.push(tube([[-0.42, 0.62, -0.2], [-0.62, 0.95, -0.2], [-0.66, 1.02, -0.2]], [0.012, 0.012, 0.012], 5), tube([[-0.42, 0.62, 0.2], [-0.62, 0.95, 0.2], [-0.66, 1.02, 0.2]], [0.012, 0.012, 0.012], 5), cyAB([-0.66, 1.02, -0.22], [-0.66, 1.02, 0.22], 0.016, 0.016, 8));
    add(null, merge(ch.map(toNI)), chrome, { parent: g });
    const wheel = [];
    for (const sx of [-0.34, 0.34])
      for (const sz of [-0.27, 0.27]) {
        const r = sx < 0 ? 0.25 : 0.22;
        const t = new T.TorusGeometry(r, 0.014, 6, 24);
        t.translate(sx, r, sz);
        wheel.push(toNI(t));
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU;
          wheel.push(cyAB([sx, r, sz], [sx + Math.cos(a) * r, r + Math.sin(a) * r, sz], 0.003, 0.003, 3));
        }
        wheel.push(toNI(new T.CylinderGeometry(0.03, 0.03, 0.05, 8).rotateX(Math.PI / 2).translate(sx, r, sz)));
      }
    add(null, merge(wheel), plain('#141414', 0.6, 0.3, { pbr: true }), { parent: g });
    return g;
  }
  /* helmets from lathe profiles: brodie (British Mk II / US M1917A1), m33 (Italian) */
  function helmet(kind, o = {}) {
    const g = new T.Group();
    let prof;
    if (kind === 'm33')
      prof = [[0.001, 0.165], [0.05, 0.16], [0.09, 0.145], [0.118, 0.118], [0.132, 0.08], [0.138, 0.03], [0.142, 0.0], [0.154, -0.018], [0.15, -0.02]];
    else prof = [[0.001, 0.105], [0.05, 0.102], [0.088, 0.09], [0.112, 0.068], [0.124, 0.04], [0.128, 0.022], [0.17, 0.004], [0.182, -0.004], [0.18, -0.008]];
    // rim first, crown last: the lathe's outer surface then faces outward (outward normals keep the
    // shadow normal-bias from pushing the lookup inside the shell and self-shadowing it)
    const pts = prof.map(([r, y]) => new T.Vector2(r, y)).reverse();
    const lg = new T.LatheGeometry(pts, 36);
    if (kind === 'brodie') lg.scale(1, 1, 0.9);
    lg.computeVertexNormals();
    const geo = boxUV(toNI(lg), 6);
    tint(geo, o.col || (kind === 'm33' ? '#5a5e4e' : '#4e4a38'));
    const m = mat('concrete', { rep: 14, rough: o.rough || 0.75, bump: 0.3, vc: true, side: T.DoubleSide, env: o.env, envI: o.envI });
    add(null, geo, m, { parent: g, pos: [0, 0.02, 0] });
    // chin strap lying loose
    const st = tube([[-0.1, 0.02, 0.06], [0, 0.005, 0.2], [0.08, 0.004, 0.24], [0.14, 0.004, 0.2]], [0.006, 0.006, 0.006, 0.006], 4);
    add(null, tint(st, '#2a2016'), mat('leather', { rep: 4, rough: 0.8, vc: true }), { parent: g });
    return g;
  }
  /* US M1910 canteen in its canvas cover */
  function canteen(o = {}) {
    const g = new T.Group();
    const c = new T.CylinderGeometry(0.085, 0.085, 0.07, 20);
    c.scale(1.15, 1, 0.8);
    add(null, tint(boxUV(toNI(c), 4), o.col || '#6a6448'), mat('cloth', { rep: 6, rough: 0.95, vc: true }), { parent: g, pos: [0, 0.035, 0] });
    add(null, toNI(new T.CylinderGeometry(0.02, 0.022, 0.03, 10)), plain('#3a3a36', 0.5, 0.6, { pbr: true }), { parent: g, pos: [0.1, 0.035, 0] }).rotation.z = Math.PI / 2;
    return g;
  }
  /* a lifebuoy: red and white quarters, the ship's name, grab line */
  function lifebuoy(o = {}) {
    const g = new T.Group();
    const c = cv(512, 64), cg = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      cg.fillStyle = i % 2 ? '#e8e2d4' : '#a82a1e';
      cg.fillRect((i * 512) / 8, 0, 512 / 8 + 1, 64);
    }
    if (o.name) {
      cg.fillStyle = '#1a1612';
      // on the white sections, along the top of the tube (v = 0.25)
      cg.font = '700 22px "Source Sans 3", Arial, sans-serif';
      cg.textAlign = 'center';
      cg.textBaseline = 'middle';
      for (const x of [96, 352]) {
        cg.save();
        cg.translate(x, 47);
        cg.scale(0.62, 1);
        cg.fillText(o.name, 0, 0);
        cg.restore();
      }
    }
    const R2 = W3.rng(4);
    for (let i = 0; i < 900; i++) {
      cg.fillStyle = `rgba(40,30,20,${R2() * 0.25})`;
      cg.fillRect(R2() * 512, R2() * 64, 1 + R2() * 4, 1 + R2() * 3);
    }
    const t = ownTex(c);
    t.colorSpace = T.SRGBColorSpace;
    const tor = new T.TorusGeometry(0.34, 0.075, 12, 40);
    // map u around the ring, v around the tube
    const uv = tor.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i));
    tor.rotateX(-Math.PI / 2);
    add(null, tor, new T.MeshStandardMaterial({ map: t, roughness: 0.6 }), { parent: g });
    const rope = [];
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU + 0.2, a1 = a0 + 1.2;
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const a = lerp(a0, a1, i / 8);
        pts.push([Math.cos(a) * 0.43, -0.02 - Math.sin((i / 8) * Math.PI) * 0.03, Math.sin(a) * 0.43]);
      }
      rope.push(tube(pts, pts.map(() => 0.008), 4));
    }
    add(null, tint(merge(rope), '#9a8a6a'), mat('cloth', { rep: 8, rough: 0.9, vc: true }), { parent: g });
    return g;
  }
  /* a two-wheeled farm cart, shafts resting on the ground */
  function cart(o = {}) {
    const g = new T.Group();
    const wood = mat('planks', { rep: 1, rough: 0.92, bump: 1.2, color: o.col || '#8a7866' });
    const iron = plain('#2a2622', 0.7, 0.4, { pbr: true });
    const parts = [bx(2.4, 0.08, 1.2, 0, 0.95, 0)];
    for (const s of [-1, 1]) {
      parts.push(bx(2.4, 0.3, 0.05, 0, 1.12, s * 0.62));
      for (let x = -1.1; x <= 1.1; x += 0.36) parts.push(bx(0.05, 0.4, 0.05, x, 1.12, s * 0.64));
      parts.push(bx(2.2, 0.08, 0.08, 1.75, 0.55, s * 0.45, 0, 0, -0.38));
    }
    parts.push(bx(0.08, 0.6, 1.2, -1.2, 1.18, 0));
    const pg = merge(parts);
    add(null, pg, wood, { parent: g });
    const wl = [];
    for (const s of [-1, 1]) {
      const r = 0.68;
      const rim = new T.TorusGeometry(r, 0.035, 6, 32);
      rim.translate(0, r, s * 0.78);
      wl.push(toNI(rim));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        wl.push(cyAB([0, r, s * 0.78], [Math.cos(a) * r, r + Math.sin(a) * r, s * 0.78], 0.022, 0.018, 5));
      }
      wl.push(toNI(new T.CylinderGeometry(0.09, 0.09, 0.2, 10).rotateX(Math.PI / 2).translate(0, r, s * 0.78)));
    }
    add(null, merge(wl), wood, { parent: g });
    add(null, toNI(new T.CylinderGeometry(0.035, 0.035, 1.7, 8).rotateX(Math.PI / 2).translate(0, 0.68, 0)), iron, { parent: g });
    return g;
  }
  /* white-painted iron bedstead with mattress, pillow and a folded blanket */
  function bedGroup(o = {}) {
    const g = new T.Group();
    const L = 1.95, Wd = 0.92;
    const iron = new T.MeshStandardMaterial({ color: o.frame || '#d8d4ca', roughness: 0.45, metalness: 0.2 });
    const tubes = [];
    for (const [x, hH] of [[-L / 2, 1.15], [L / 2, 0.95]]) {
      for (const z of [-Wd / 2, Wd / 2]) tubes.push(cyAB([x, 0, z], [x, hH, z], 0.022, 0.022, 8));
      tubes.push(cyAB([x, hH - 0.03, -Wd / 2], [x, hH - 0.03, Wd / 2], 0.018, 0.018, 8), cyAB([x, 0.32, -Wd / 2], [x, 0.32, Wd / 2], 0.015, 0.015, 6));
      for (let k = 1; k < 7; k++) {
        const z = -Wd / 2 + (k * Wd) / 7;
        tubes.push(cyAB([x, 0.32, z], [x, hH - 0.03, z], 0.008, 0.008, 5));
      }
      for (const z of [-Wd / 2, Wd / 2]) tubes.push(toNI(new T.SphereGeometry(0.03, 8, 6).translate(x, hH, z)));
    }
    for (const z of [-Wd / 2, Wd / 2]) tubes.push(cyAB([-L / 2, 0.4, z], [L / 2, 0.4, z], 0.018, 0.018, 6));
    add(null, merge(tubes), iron, { parent: g });
    const cloth = mat('cloth', { rep: 3, rough: 0.95, vc: true });
    const mt = roundedBoxGeo(L - 0.06, 0.16, Wd - 0.04, 0.05, 2);
    mt.rotateX(Math.PI / 2);
    mt.rotateX(-Math.PI / 2);
    add(null, tint(mt, o.sheet || '#d8d4ca'), cloth, { parent: g, pos: [0, 0.5, 0] });
    const pw = roundedBoxGeo(0.62, 0.1, 0.4, 0.05, 2);
    pw.rotateY(Math.PI / 2);
    add(null, tint(pw, '#e0dcd2'), cloth, { parent: g, pos: [-L / 2 + 0.3, 0.62, 0] });
    // folded blanket at the foot, grey with two stripes
    const bl = roundedBoxGeo(0.5, 0.1, Wd - 0.12, 0.03, 2);
    add(null, tint(bl, o.blanket || '#aaa69c'), cloth, { parent: g, pos: [L / 2 - 0.4, 0.63, 0] });
    const stp = merge([bx(0.03, 0.105, Wd - 0.1, L / 2 - 0.55, 0.63, 0), bx(0.03, 0.105, Wd - 0.1, L / 2 - 0.25, 0.63, 0)]);
    add(null, tint(stp, '#5e5a52'), cloth, { parent: g });
    g.userData = { L, Wd };
    return g;
  }
  /* a hospital wheelchair of the 1930s: cane seat and back, two large wheels, a small castor */
  function wheelchair(o = {}) {
    const g = new T.Group();
    const wood = mat('woodDark', { rep: 2, rough: 0.6, color: '#b89070', pbr: true });
    const cane = mat('cloth', { rep: 10, rough: 0.9, color: '#b8a070' });
    const iron = plain('#2a2826', 0.5, 0.6, { pbr: true });
    add(null, bx(0.5, 0.04, 0.46, 0, 0.52, 0), cane, { parent: g });
    const back = bx(0.05, 0.62, 0.46, -0.27, 0.86, 0);
    add(null, back, cane, { parent: g }).rotation.z = 0.12;
    const fr = [];
    for (const s of [-1, 1]) {
      fr.push(cyAB([-0.25, 0.5, s * 0.24], [-0.32, 1.2, s * 0.24], 0.018, 0.018, 6), cyAB([-0.25, 0.72, s * 0.25], [0.2, 0.72, s * 0.25], 0.02, 0.02, 6), cyAB([0.2, 0.72, s * 0.25], [0.2, 0.3, s * 0.25], 0.018, 0.018, 6), cyAB([0.2, 0.3, s * 0.2], [0.34, 0.12, s * 0.16], 0.015, 0.015, 5));
    }
    fr.push(bx(0.16, 0.02, 0.36, 0.36, 0.12, 0));
    add(null, merge(fr), wood, { parent: g });
    const wh = [];
    for (const s of [-1, 1]) {
      const r = 0.31;
      wh.push(toNI(new T.TorusGeometry(r, 0.018, 6, 28).translate(-0.12, r, s * 0.31)), toNI(new T.TorusGeometry(r - 0.035, 0.007, 4, 28).translate(-0.12, r, s * 0.345)));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        wh.push(cyAB([-0.12, r, s * 0.31], [-0.12 + Math.cos(a) * r, r + Math.sin(a) * r, s * 0.31], 0.004, 0.004, 3));
      }
    }
    wh.push(toNI(new T.TorusGeometry(0.08, 0.015, 6, 16).translate(0.36, 0.08, 0)));
    add(null, merge(wh), iron, { parent: g });
    return g;
  }
  /* a candle: pillar with a softened, melted top and a wick; flame is added separately */
  function candleGeo(h, r) {
    const prof = [[0, 0], [r, 0], [r, h - r * 0.25], [r * 0.96, h - r * 0.05], [r * 0.8, h - r * 0.12], [r * 0.3, h - r * 0.2], [0, h - r * 0.22]].map(([a, b]) => new T.Vector2(a, b));
    const g = new T.LatheGeometry(prof, 18);
    g.computeVertexNormals();
    return boxUV(toNI(g), 10);
  }
  /* a street lamp: cast-iron post, lantern; returns the lantern position */
  function lampPostGeo(o = {}) {
    const H = o.h || 4.2;
    const parts = [toNI(new T.CylinderGeometry(0.14, 0.2, 0.6, 10).translate(0, 0.3, 0)), toNI(new T.CylinderGeometry(0.055, 0.085, H - 0.6, 10).translate(0, 0.6 + (H - 0.6) / 2, 0)), toNI(new T.CylinderGeometry(0.1, 0.06, 0.25, 10).translate(0, H + 0.1, 0))];
    parts.push(toNI(new T.CylinderGeometry(0.02, 0.2, 0.28, 8).translate(0, H + 0.82, 0)), toNI(new T.CylinderGeometry(0.19, 0.13, 0.5, 8, 1, true).translate(0, H + 0.45, 0)));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      parts.push(cyAB([Math.cos(a) * 0.14, H + 0.2, Math.sin(a) * 0.14], [Math.cos(a) * 0.19, H + 0.7, Math.sin(a) * 0.19], 0.012, 0.012, 4));
    }
    return { geo: merge(parts), light: [0, H + 0.45, 0] };
  }
  /* the burnt-out, rusted shell of a 1930s saloon (Oradour) */
  function carWreck(o = {}) {
    const g = new T.Group();
    const rust = mat('rust', { rep: 1.5, rough: 0.95, bump: 2, color: '#c8b0a0' });
    const dark = new T.MeshBasicMaterial({ color: '#0a0806', side: T.BackSide });
    // body shell: side profile with window openings, extruded
    const s = new T.Shape();
    s.moveTo(-2.05, 0.35);
    s.lineTo(2.05, 0.35);
    s.quadraticCurveTo(2.2, 0.45, 2.15, 0.72);
    s.quadraticCurveTo(1.9, 0.92, 1.1, 0.98);
    s.lineTo(0.62, 1.0);
    s.quadraticCurveTo(0.35, 1.5, -0.1, 1.52);
    s.lineTo(-0.9, 1.5);
    s.quadraticCurveTo(-1.75, 1.45, -2.1, 0.8);
    s.quadraticCurveTo(-2.2, 0.5, -2.05, 0.35);
    for (const [x0, x1] of [[0.45, -0.25], [-0.35, -1.25]]) {
      const hp = new T.Path();
      hp.moveTo(x0, 1.03);
      hp.lineTo(x0 - 0.2, 1.4);
      hp.lineTo(x1 + 0.1, 1.42);
      hp.quadraticCurveTo(x1 - 0.15, 1.35, x1 - 0.2, 1.03);
      hp.closePath();
      s.holes.push(hp);
    }
    const bg = new T.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 8 });
    bg.translate(0, 0, -0.75);
    add(null, boxUV(toNI(bg)), rust, { parent: g });
    add(null, bx(3.9, 1.0, 1.4, -0.1, 0.9, 0), dark, { parent: g, cast: false });
    // wings over the wheels, bumper remains, rims without tyres
    const wg = [];
    for (const x of [1.4, -1.35])
      for (const z of [-0.78, 0.78]) {
        const w = new T.CylinderGeometry(0.42, 0.42, 0.28, 18, 1, true, 0, Math.PI);
        w.rotateZ(Math.PI / 2);
        w.rotateY(Math.PI / 2);
        w.translate(x, 0.52, z);
        wg.push(toNI(w));
      }
    add(null, boxUV(merge(wg)), rust, { parent: g });
    const rims = [];
    for (const x of [1.4, -1.35])
      for (const z of [-0.72, 0.72]) {
        rims.push(toNI(new T.TorusGeometry(0.26, 0.03, 6, 20).translate(x, 0.26, z)), toNI(new T.CylinderGeometry(0.2, 0.2, 0.05, 16).rotateX(Math.PI / 2).translate(x, 0.26, z)));
      }
    add(null, boxUV(merge(rims), 3), rust, { parent: g });
    g.position.y = -0.12;
    const wrap = new T.Group();
    wrap.add(g);
    wrap.rotation.z = 0.02;
    return wrap;
  }
  /* place copies of a prop group (baked) at [x, y, z, ry, s, rx, rz] */
  function props(world, group, list, o = {}) {
    const parts = bake(group);
    return instParts(world, parts, list.map((q) => M4(q[0], q[1], q[2], q[3] || 0, q[4] || 1, q[5] || 0, q[6] || 0)), o);
  }

  /* ------------------------------------------------------------------ settings (builders) */
  const B = {};
  /* flat irregular patches (old snow, puddles, ash) conforming to the ground */
  function patches(world, list, material, o = {}) {
    const parts = [];
    for (const q of list) {
      const [x0, z0, r, seed] = q;
      const n = 28;
      const R = W3.rng(seed || 1);
      const ph = [R() * 6, R() * 6, R() * 6];
      const g = new T.CircleGeometry(1, n, 0, TAU);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const a = Math.atan2(y, x), rr = Math.hypot(x, y);
        const k = 1 + 0.28 * Math.sin(a * 3 + ph[0]) + 0.16 * Math.sin(a * 5 + ph[1]) + 0.1 * Math.sin(a * 9 + ph[2]);
        const X = x0 + x * r * k * (q[4] || 1), Z = z0 - y * r * k;
        const edge = 1 - rr;
        p.setXYZ(i, X, world.height(X, Z) + (o.lift || 0.02) + edge * (o.thick || 0), Z);
      }
      if (o.edge) {
        const ce = new T.Color(o.edge), cw = new T.Color(o.center || '#ffffff');
        const ca = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const rr = Math.hypot(g.attributes.uv.getX(i) - 0.5, g.attributes.uv.getY(i) - 0.5) * 2;
          const c = ce.clone().lerp(cw, sstep(0, o.soft || 0.55, 1 - rr));
          ca.set([c.r, c.g, c.b], i * 3);
        }
        g.setAttribute('color', new T.BufferAttribute(ca, 3));
      }
      const ng = toNI(g);
      const P2 = ng.attributes.position;
      ng.computeVertexNormals();
      const uv = new Float32Array(P2.count * 2);
      for (let i = 0; i < P2.count; i++) {
        uv[i * 2] = P2.getX(i);
        uv[i * 2 + 1] = -P2.getZ(i);
      }
      ng.setAttribute('uv', new T.BufferAttribute(uv, 2));
      parts.push(ng);
    }
    if (!parts.length) return null;
    return add(world, merge(parts), material, { cast: false });
  }
  /* scatter positions on a jittered grid inside a rectangle, with a rejection test */
  function scatter(R, x0, x1, z0, z1, step, jit, reject) {
    const out = [];
    for (let z = z0; z < z1; z += step)
      for (let x = x0; x < x1; x += step) {
        const px = x + (R() - 0.5) * step * jit, pz = z + (R() - 0.5) * step * jit;
        if (reject && reject(px, pz)) continue;
        out.push([px, pz]);
      }
    return out;
  }
  /* city buildings from the street kit: list of {x, z, ry, w, floors, style, tint, ...}; glass added */
  function cityBlock(world, list, o = {}) {
    const S = S3();
    const M = S.materials({});
    if (o.env) M.glass.envMap = o.env;
    const glass = [], lit = [];
    const R = W3.rng(o.seed || 3);
    const out = [];
    for (const q of list) {
      const b = S.building(M, Object.assign({ depth: 12, roofTint: '#4a4040', frameTint: '#3a2c20', trimTint: '#c8c0b0' }, q));
      b.position.set(q.x, q.y || 0, q.z);
      b.rotation.y = q.ry || 0;
      world.scene.add(b);
      b.updateMatrixWorld(true);
      for (const wn of b.userData.windows) {
        if (wn.broken) continue;
        const m = new T.Matrix4().makeTranslation(wn.x, wn.y, wn.z).premultiply(b.matrixWorld).multiply(new T.Matrix4().makeScale(wn.w, wn.h, 1));
        (R() < (o.lit || 0) && !wn.shop ? lit : glass).push(m);
      }
      out.push(b);
    }
    inst(world, new T.PlaneGeometry(1, 1), M.glass, glass, { cast: false });
    if (lit.length) inst(world, new T.PlaneGeometry(1, 1), M.lit, lit, { cast: false });
    return out;
  }

  /* plant trees of one or two species inside the camera's view: near ones detailed and casting
     shadows, far ones light. spec: [{sp, share, o}] ; returns the placed list */
  function forestPlant(world, R, o) {
    const vd = viewDist(o.keys, o.fov, o.maxD || 120, o.margin || 8);
    const near = o.near || 36;
    const lists = o.spec.map(() => [[], []]);
    for (const [x, z] of scatter(R, o.x0, o.x1, o.z0, o.z1, o.step, 0.9, o.reject)) {
      const d = vd(x, z);
      if (d < 0) continue;
      let r = R(), k = 0;
      while (k < o.spec.length - 1 && r > o.spec[k].share) {
        r -= o.spec[k].share;
        k++;
      }
      lists[k][d < near ? 0 : 1].push([x, z, (o.spec[k].s0 || 0.9) + R() * (o.spec[k].s1 || 0.3)]);
    }
    o.spec.forEach((s, k) => {
      plant(world, s.sp, lists[k][0], Object.assign({ seed: 3 + k * 17, variants: 4 }, s.o));
      plant(world, s.sp, lists[k][1], Object.assign({ seed: 5 + k * 17, variants: 3 }, s.o, { lod: 'far', cast: false, variants: 2 }));
    });
    return lists;
  }

  /* ---- forest: Katyn at dawn (April 1940), the graves found (April 1943), Chełmno in snow (December 1941) */
  B.forest = (P) => {
    const v = P.v || 'dawn';
    const winter = v === 'winter', graves = v === 'graves', dawn = v === 'dawn';
    const R = W3.rng(P.seed);
    const world = mkWorld({
      fov: winter ? 36 : 30,
      fog: winter ? '#687078' : graves ? '#7e8486' : '#6e665c',
      fogD: winter ? 0.024 : graves ? 0.013 : 0.013,
      hfD: winter ? 0.02 : graves ? 0.05 : 0.05,
      hfK: 0.35,
      hfB: 0,
      sky: winter ? '#a8b0bc' : graves ? '#a0a8b0' : '#8a90a0',
      gnd: winter ? '#b8bcc4' : '#3a3228',
      hemi: winter ? 1.25 : graves ? 1.0 : 0.55,
    });
    const sunDir = dawn ? [0.3, 0.24, -1] : winter ? [-0.3, 0.35, -1] : [0.4, 0.5, -0.6];
    sky(world, dawn
      ? { zen: '#3c4656', hor: '#b09078', sunDir, sunCol: '#f0a868', glow: 1.0, disc: 0.3, cLit: '#b89480', cDark: '#4a4450', cov: 0.45, seed: 3, haze: 0.12 }
      : winter
        ? { zen: '#3a4048', hor: '#6e747c', cLit: '#7a8088', cDark: '#454b53', cov: 0.95, seed: 5, haze: 0.2 }
        : { zen: '#4a525c', hor: '#8a8e92', cLit: '#9a9ea2', cDark: '#5a6068', cov: 0.9, seed: 7, haze: 0.15 });
    if (dawn) {
      sunLight(world, sunDir, '#ffc894', 4.2, { shadow: true, extent: 36, at: [0, 0, -16], map: 2048 });
      fogGlow(world, sunDir, '#a86a36', 7);
    } else if (winter) {
      sunLight(world, sunDir, '#c8d2e0', 0.45, { shadow: true, extent: 26, at: [0, 0, -10], map: 1024 });
      fogGlow(world, sunDir, '#2a3038', 3);
    } else {
      sunLight(world, sunDir, '#dfe4ea', 0.9, { shadow: true, extent: 30, at: [4, 0, -8], map: 2048 });
      fogGlow(world, sunDir, '#24282a', 3);
    }
    // camera first: everything is placed for what it will see
    const trackX = (z) => Math.sin(z * 0.035) * 3 + z * 0.04;
    const clear = [5, -7];
    const keys = dawn
      ? [
          { p: [-5.5, 1.62, 9], l: [-1, 2.9, -40] },
          { p: [0, 1.66, 8.4], l: [3, 3.0, -40] },
          { p: [5.5, 1.7, 7.8], l: [7, 3.1, -40] },
        ]
      : graves
        ? [
            { p: [-4.4, 1.5, 5.6], l: [3.5, 2.3, -4.8] },
            { p: [-2.4, 1.45, 2.8], l: [3.8, 2.4, -5.4] },
          ]
        : [
            { p: [trackX(7) + 0.2, 1.15, 7], l: [trackX(-40), 1.9, -40] },
            { p: [trackX(1) + 0.2, 1.2, 1], l: [trackX(-46), 2.0, -46] },
          ];
    const fov = dawn ? 30 : graves ? 32 : 36;
    const hgt = (x, z) => {
      let y = (W3.fbm(x * 0.02 + 3, z * 0.02 - 1, 4) - 0.5) * 3 + (W3.fbm(x * 0.15, z * 0.15, 2) - 0.5) * 0.35;
      if (winter) {
        const dx = x - trackX(z);
        y *= sstep(3, 9, Math.abs(dx));
      }
      if (graves) y *= sstep(6, 18, Math.hypot((x - clear[0]) * 0.8, z - clear[1]));
      return y;
    };
    const gmat = winter ? mat('snow', { rep: 0.25, vc: true, rough: 0.8, bump: 0.6 }) : mat('forestFloor', { rep: 1 / 3, vc: true, rough: 0.95, bump: 1.4 });
    terrain(world, {
      w: 300, d: 260, cz: -95, nx: 150, nz: 130, h: hgt, mat: gmat,
      col: (x, z) => {
        const n = W3.fbm(x * 0.05 + 9, z * 0.05, 3);
        if (winter) {
          const k = 0.92 + n * 0.12;
          return [k * 0.94, k * 0.97, k];
        }
        const k = 0.75 + n * 0.5;
        return [k, k * 0.98, k * 0.94];
      },
    });
    if (winter) {
      // the forest track: fresh snow over two tyre ruts (a fine ribbon mesh, the terrain is too coarse)
      const nz = 240, nx = 48, W2 = 6;
      const g = new T.PlaneGeometry(1, 1, nx, nz);
      const p = g.attributes.position, uv = g.attributes.uv;
      const ca = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
        const z = 12 - v * 110, dx = (u - 0.5) * W2, x = trackX(z) + dx;
        let rut = 0;
        for (const s0 of [-0.82, 0.82]) rut = Math.max(rut, Math.exp(-((dx - s0) ** 2) / 0.03));
        const fill = 0.65 + 0.35 * W3.fbm(z * 0.3, dx, 2);
        const y = hgt(x, z) + 0.04 - rut * 0.13 * fill + 0.035 * Math.exp(-(dx * dx) / 0.1) - 0.05 * sstep(W2 * 0.35, W2 * 0.5, Math.abs(dx));
        p.setXYZ(i, x, y, z);
        uv.setXY(i, x, -z);
        const k = 1 - rut * 0.28 * fill;
        ca.set([k * 0.93, k * 0.96, k], i * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(ca, 3));
      g.computeVertexNormals();
      add(world, g, mat('snow', { rep: 0.25, vc: true, rough: 0.8, bump: 0.8 }), { cast: false });
    }
    if (dawn) {
      // old snow lingering in the shade
      const list = [];
      for (let i = 0; i < 60; i++) {
        const x = (R() - 0.5) * 100, z = -14 - R() * 80;
        list.push([x, z, 0.6 + R() * 2.4, 100 + i, 1 + R() * 0.8]);
      }
      patches(world, list, mat('snow', { rep: 0.4, rough: 0.7, color: '#c4c8cc', bump: 1, vc: true }), { thick: 0.05, edge: '#4a3c30', soft: 0.6 });
    }
    const camZ = keys[0].p[2];
    const reject = (x, z) => {
      if (z > keys[keys.length - 1].p[2] - 2.5 && Math.abs(x - keys[0].p[0] * 0.5) < 10) return true;
      if (winter && Math.abs(x - trackX(z)) < (z > -20 ? 8 : 5.5)) return true;
      if (graves && Math.hypot((x - clear[0]) * 0.8, z - clear[1]) < 12) return true;
      return false;
    };
    const spec = winter
      ? [
          { sp: 'pine', share: 0.85, o: { h: 23, snow: true, upper: '#9a7058' } },
          { sp: 'spruce', share: 0.15, o: { h: 16, snow: true }, s0: 0.6, s1: 0.4 },
        ]
      : [
          { sp: 'pine', share: 0.93, o: { h: 23, upper: '#c47a48' } },
          { sp: 'birch', share: 0.07, o: { h: 15, leaf: graves ? 'leafBirchSpring' : 'twigs', sparse: true, card: 1.8 } },
        ];
    forestPlant(world, R, { keys, fov, maxD: winter ? 80 : 115, near: 32, x0: -110, x1: 110, z0: -140, z1: 26, step: winter ? 4.4 : 5, reject, spec });
    const young = [];
    if (graves)
      for (let i = 0; i < 34; i++) {
        const a = -0.2 - R() * 2.7, rr = 12 + R() * 6;
        young.push([clear[0] + (Math.cos(a) * rr) / 0.8, clear[1] + Math.sin(a) * rr, 0.25 + R() * 0.25]);
      }
    if (dawn)
      for (let i = 0; i < 22; i++) {
        const x = (R() - 0.5) * 60, z = -6 - R() * 55;
        if (reject(x, z)) continue;
        young.push([x, z, 0.12 + R() * 0.14]);
      }
    if (winter)
      for (let i = 0; i < 40; i++) {
        const z = -6 - i * 2.2 - R() * 2, side = R() < 0.5 ? -1 : 1;
        young.push([trackX(z) + side * (3.4 + R() * 2.5), z, 0.12 + R() * 0.12]);
      }
    if (young.length) plant(world, graves ? 'pine' : 'spruce', young, { seed: 13, h: graves ? 9 : 18, variants: 3, crown: 0.3, spread: 2.4, bare: 0.2, snow: winter });
    // undergrowth: bilberry and dead bracken (not in snow)
    if (!winter) {
      const vd = viewDist(keys, fov, 60, 4);
      grass(world, {
        count: 2200, seed: 3, h: [0.22, 0.5], w: 0.7, c0: '#3a4424', c1: '#6a6a3a',
        place: (r) => {
          const x = (r() - 0.5) * 80, z = 8 - r() * 70;
          if (vd(x, z) < 0) return null;
          if (graves && Math.hypot((x - clear[0]) * 0.8, z - clear[1]) < 10) return null;
          return W3.fbm(x * 0.12, z * 0.12, 2) > 0.5 ? [x, z] : null;
        },
      });
      grass(world, {
        count: 700, seed: 4, h: [0.4, 0.8], w: 0.8, c0: '#5a4428', c1: '#8a6a44', wind: 0.05,
        place: (r) => {
          const x = (r() - 0.5) * 70, z = 6 - r() * 60;
          if (vd(x, z) < 0) return null;
          return W3.fbm(x * 0.09 + 4, z * 0.09, 2) > 0.56 ? [x, z] : null;
        },
      });
    }
    // fallen branches
    if (!winter) {
      const g = merge([cyAB([0, 0, 0], [2.4, 0.05, 0.2], 0.05, 0.03, 5), cyAB([1.2, 0.02, 0.1], [1.8, 0.2, 0.6], 0.025, 0.01, 4)]);
      const list = [];
      for (let i = 0; i < 50; i++) {
        const x = (R() - 0.5) * 50, z = 5 - R() * 50;
        if (winter && Math.abs(x - trackX(z)) < 3) continue;
        list.push(M4(x, hgt(x, z) + 0.02, z, R() * TAU, 0.6 + R() * 0.9));
      }
      inst(world, g, mat('barkGrey', { rep: 2, rough: 1, color: winter ? '#6a6660' : '#5a4a3c' }), list, { cast: true });
    }
    if (graves) {
      // fresh sand mounds in the clearing, and a birch cross
      const sandM = mat('sand', { rep: 0.4, rough: 0.95, bump: 1.4, color: '#f4e6c8' });
      const mounds = [[clear[0] - 2.5, clear[1] + 2, 6.5, 2.2, 0.75, 0.1], [clear[0] + 4, clear[1] - 2, 8, 2.6, 0.9, -0.2], [clear[0] - 5, clear[1] - 5, 5, 2, 0.6, 0.35], [clear[0] + 1, clear[1] - 8, 7, 2.4, 0.7, 0.05]];
      for (const [mx, mz, len, wid, mh, ang] of mounds) {
        const g = new T.PlaneGeometry(len * 1.4, wid * 1.6, 40, 20);
        g.rotateX(-Math.PI / 2);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const lx = p.getX(i), lz = p.getZ(i);
          const u = lx / (len * 0.5), w2 = lz / (wid * 0.5);
          const q = u * u + w2 * w2 + (W3.fbm(lx * 0.5 + mx, lz * 0.5, 2) - 0.5) * 0.4;
          const e = Math.max(0, 1 - q);
          const n = (W3.fbm(lx * 0.9 + mx, lz * 0.9 + mz, 3) - 0.5) * 0.18;
          const X = mx + lx * Math.cos(ang) - lz * Math.sin(ang), Z = mz + lx * Math.sin(ang) + lz * Math.cos(ang);
          p.setXYZ(i, X, hgt(X, Z) + sstep(0, 0.7, e) * mh * (0.7 + 0.3 * e) + n * sstep(0, 0.3, e) - 0.08 * (1 - sstep(0, 0.15, e)), Z);
        }
        g.computeVertexNormals();
        const uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
        add(world, g, sandM, { cast: true });
      }
      const [cx, cz] = [clear[0] - 1.5, clear[1] + 2.2];
      const cy0 = hgt(cx, cz) + 0.72;
      const bark = mat('barkBirch', { rep: [1 / 0.6, 1 / 0.6], rough: 0.8, bump: 1.5 });
      const cr = merge([tube([[0, -0.6, 0], [0.03, 1.6, 0], [0, 3.9, 0.01]], [0.11, 0.1, 0.09], 10), tube([[-1.1, 2.75, 0.11], [0, 2.8, 0.11], [1.1, 2.72, 0.11]], [0.085, 0.086, 0.078], 10), cyAB([-0.12, 2.62, 0.02], [0.12, 2.9, 0.2], 0.012, 0.012, 4), cyAB([0.12, 2.62, 0.02], [-0.12, 2.9, 0.2], 0.012, 0.012, 4)]);
      const cm = add(world, cr, bark, { pos: [cx, cy0, cz] });
      cm.rotation.y = 0.35;
      cm.rotation.z = 0.03;
      rocks(world, [[cx + 0.4, cy0 - 0.05, cz + 0.3, 0.12], [cx - 0.3, cy0 - 0.05, cz + 0.4, 0.09]], { tex: 'rock', rep: 1 });
    }
    // light: shafts through the trunks and the low mist
    if (dawn) {
      const Ld = new T.Vector3(...sunDir).normalize();
      const list = [];
      for (let i = 0; i < 16; i++) {
        const q = [(R() - 0.5) * 50 + 4, 0, -10 - R() * 55];
        q[1] = hgt(q[0], q[2]);
        const len = 45 + R() * 30;
        list.push({ a: [q[0] + Ld.x * len, q[1] + Ld.y * len, q[2] + Ld.z * len], b: q, r0: 0.8 + R() * 1.6, r1: 0.5 + R() * 0.9, amt: 0.035 + R() * 0.05 });
      }
      beams(world, list, { color: '#ffc890', fadeA: 0.05, fadeB: 0.75 });
      mist(world, { area: [-60, 60, -100, 0], y: 0.2, dy: 1.4, size: 9, color: '#9a8c7a', alpha: 0.2, count: 60, drift: [0.25, 0.02], ground: hgt, near: 5 });
    } else if (graves) {
      mist(world, { area: [-40, 50, -70, 5], y: 0.2, dy: 1.4, size: 10, color: '#a0a4a6', alpha: 0.13, count: 50, drift: [0.2, 0.03], ground: hgt, near: 7 });
    } else {
      snowfall(world, { count: 3000, box: 24, height: 16, speed: 0.8, size: 0.03, color: '#dde2ea', alpha: 0.85, wind: [0.4, -0.3] });
      mist(world, { area: [-50, 50, -100, 0], y: 0.4, dy: 2, size: 12, color: '#7a8088', alpha: 0.18, count: 40, drift: [0.3, 0.05], ground: hgt, near: 6 });
    }
    camRig(world, keys, { fov });
    world.grade = dawn ? { sat: 0.38, htint: [0.03, 0.016, -0.006], stint: [0, 0.008, 0.024], contrast: 1.14 } : winter ? { sat: 0.26, stint: [0, 0.01, 0.03], htint: [0, 0.006, 0.014], contrast: 1.1, exposure: 1.08 } : { sat: 0.3, contrast: 1.12 };
    return world;
  };

  /* ---- the Birkenau gatehouse: long brick wings, the central tower over the rail arch */
  function birkenauGate(world, o = {}) {
    const g = new T.Group();
    const brick = mat('brickDark', { rep: 0.5, rough: 0.95, bump: 1.6, color: o.brickCol || '#b89a8a' });
    const trimM = mat('plasterOld', { rep: 0.4, rough: 0.9, color: '#8a8278' });
    const roofM = mat('tiles', { rep: 0.55, rough: 0.85, bump: 1.4, color: o.roofCol || '#7a6a64' });
    const frameM = mat('boards', { rep: 1, rough: 0.8, color: '#5a5048' });
    const glassM = new T.MeshStandardMaterial({ color: '#16181a', roughness: 0.1, metalness: 0.5, envMap: o.env || null, envMapIntensity: 0.9 });
    const darkM = new T.MeshBasicMaterial({ color: '#060505', side: T.BackSide });
    const addg = (geo, m, cast = true) => add(null, geo, m, { parent: g, cast });
    // tower: 11 m wide, 13 m deep, brick shaft to 13.6 m with the arch through it
    const TW = 10.5, TD = 12.5, TH = 14.2, AW = 4.8, AH = 6.6;
    const tw = [];
    const arch = [{ x: TW / 2 - AW / 2, y: 0.02, w: AW, h: AH, arch: true }];
    const smallWin = (y) => [{ x: 1.4, y, w: 1.0, h: 1.5 }, { x: TW - 2.4, y, w: 1.0, h: 1.5 }];
    for (const side of [1, -1]) {
      const p = panel(TW, TH, { depth: 0.8, holes: arch.concat(smallWin(8.2)).concat([{ x: TW / 2 - 0.6, y: 8.0, w: 1.2, h: 1.8 }]) });
      p.translate(-TW / 2, 0, TD / 2 - 0.8);
      if (side < 0) p.rotateY(Math.PI);
      tw.push(p);
    }
    for (const side of [1, -1]) {
      const p = panel(TD - 1.6, TH, { depth: 0.8, holes: [{ x: TD / 2 - 1.3, y: 8.2, w: 1.0, h: 1.5 }] });
      p.translate(-(TD - 1.6) / 2, 0, 0);
      p.rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
      p.translate(side > 0 ? TW / 2 - 0.8 : -TW / 2 + 0.8, 0, 0);
      tw.push(p);
    }
    addg(merge(tw), brick);
    // the passage through the arch: brick vault and walls
    {
      const vault = new T.CylinderGeometry(AW / 2, AW / 2, TD - 0.2, 20, 1, true, -Math.PI / 2, Math.PI);
      vault.rotateX(-Math.PI / 2);
      vault.translate(0, AH - AW / 2, 0);
      boxUV(vault);
      const vm = addg(vault, brick, false);
      vm.material = brick.clone();
      vm.material.side = T.BackSide;
      const walls = merge([bx(0.3, AH - AW / 2, TD - 0.2, -AW / 2 - 0.15, (AH - AW / 2) / 2, 0), bx(0.3, AH - AW / 2, TD - 0.2, AW / 2 + 0.15, (AH - AW / 2) / 2, 0)]);
      addg(walls, brick, false);
    }
    // cornice and string course
    addg(merge([bx(TW + 0.5, 0.35, TD + 0.5, 0, TH + 0.17, 0), bx(TW + 0.2, 0.18, TD + 0.2, 0, 7.4, 0)]), trimM);
    // observation room: windows all round under a broad pyramid roof
    const OW = 9.4, OH = 3.1, oy = TH + 0.35;
    const obs = [];
    const oh = [];
    for (let i = 0; i < 6; i++) oh.push({ x: 0.55 + i * 1.46, y: 0.8, w: 1.05, h: 1.6 });
    for (let sd = 0; sd < 4; sd++) {
      const p = panel(OW, OH, { depth: 0.35, holes: oh });
      p.translate(-OW / 2, 0, OW / 2 - 0.35);
      p.rotateY((sd * Math.PI) / 2);
      obs.push(p);
    }
    const og = merge(obs);
    og.translate(0, oy, 0);
    addg(og, brick);
    addg(bx(OW - 0.5, OH, OW - 0.5, 0, oy + OH / 2, 0), darkM, false);
    // window frames and panes on the observation room
    const fr = [], gl = [];
    for (let sd = 0; sd < 4; sd++) {
      const rot = new T.Matrix4().makeRotationY((sd * Math.PI) / 2);
      for (const q of oh) {
        const cx = -OW / 2 + q.x + q.w / 2, z = OW / 2 - 0.2;
        for (const f of [bx(q.w, 0.07, 0.08, cx, oy + q.y, z), bx(q.w, 0.07, 0.08, cx, oy + q.y + q.h, z), bx(0.07, q.h, 0.08, cx - q.w / 2, oy + q.y + q.h / 2, z), bx(0.07, q.h, 0.08, cx + q.w / 2, oy + q.y + q.h / 2, z), bx(0.05, q.h, 0.06, cx, oy + q.y + q.h / 2, z), bx(q.w, 0.05, 0.06, cx, oy + q.y + q.h * 0.62, z)]) fr.push(f.applyMatrix4(rot));
        gl.push(new T.PlaneGeometry(q.w, q.h).translate(cx, oy + q.y + q.h / 2, z - 0.02).applyMatrix4(rot));
      }
    }
    addg(merge(fr), frameM);
    addg(merge(gl), glassM, false);
    // the pyramid roof with flared eaves and a small finial
    const RB = 12.4, RH = 6.4;
    const roof = new T.ConeGeometry(RB / Math.SQRT2, RH, 4, 3, true);
    const rp = roof.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const y = rp.getY(i) + RH / 2, k = y / RH;
      const f = 1 + Math.pow(1 - k, 3) * 0.12;
      rp.setX(i, rp.getX(i) * f);
      rp.setZ(i, rp.getZ(i) * f);
    }
    roof.rotateY(Math.PI / 4);
    roof.computeVertexNormals();
    boxUV(roof);
    roof.translate(0, oy + OH + RH / 2 + 0.1, 0);
    const rmesh = addg(roof, roofM);
    rmesh.material = roofM.clone();
    rmesh.material.side = T.DoubleSide;
    addg(bx(RB * 0.72, 0.25, RB * 0.72, 0, oy + OH + 0.12, 0), trimM);
    addg(merge([cyAB([0, oy + OH + RH, 0], [0, oy + OH + RH + 1.6, 0], 0.05, 0.03, 6), toNI(new T.SphereGeometry(0.12, 8, 6).translate(0, oy + OH + RH + 0.7, 0))]), plain('#2a2826', 0.6, 0.4, { pbr: true }));
    // wings either side: one storey plus the roof, rows of small windows
    const WD = 10.2, WH = 4.3;
    for (const s of [-1, 1]) {
      const WL = s < 0 ? 30 : 36;
      const wins = [];
      const n = Math.floor((WL - 4) / 3.1);
      for (let i = 0; i < n; i++) wins.push({ side: 'front', x: 2 + i * 3.1, y: 1.4, w: 1.0, h: 1.35 });
      for (let i = 0; i < n; i++) wins.push({ side: 'back', x: 2 + i * 3.1, y: 1.4, w: 1.0, h: 1.35 });
      const hM = { wall: brick, trim: mat('plasterOld', { rep: 0.5, vc: true, rough: 0.9 }), frame: mat('boards', { rep: 1, vc: true, rough: 0.8 }), roof: roofM, glass: glassM, lit: new T.MeshBasicMaterial({ color: '#ffc070' }), dark: darkM };
      const wing = house({ M: hM, w: WL, d: WD, h: WH, roof: 'gable', pitch: 0.82, seed: s > 0 ? 3 : 4, win: wins, frameCol: '#4a4038', sillCol: '#8a8074', plinth: true, plinthH: 0.6, plinthCol: '#6a5a50', door: s > 0 ? { side: 'front', x: WL - 6, w: 1.4, h: 2.4, open: 0 } : null, ov: 0.5 });
      wing.position.set(s * (TW / 2 + WL / 2 - 0.2), 0, 0);
      g.add(wing);
      // a lower annex at the outer end
      const ax = house({ M: hM, w: 9, d: 8, h: 3.4, roof: 'gable', pitch: 0.7, seed: s > 0 ? 7 : 8, win: [{ side: 'front', x: 2.5, y: 1.2, w: 1.0, h: 1.2 }, { side: 'front', x: 5.5, y: 1.2, w: 1.0, h: 1.2 }], frameCol: '#4a4038', plinthH: 0.5, plinthCol: '#6a5a50', ov: 0.4 });
      ax.position.set(s * (TW / 2 + WL + 4.3), 0, -0.8);
      g.add(ax);
    }
    g.userData = { TW, TD, AW, AH, WL: 36 + 9, top: oy + OH + RH };
    return g;
  }

  /* ---- 'ramp': Auschwitz-Birkenau, May 1944 — the spur through the gatehouse arch, early summer fog */
  B.ramp = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 30, fog: '#8a8c86', fogD: 0.0042, hfD: 0.03, hfK: 0.55, hfB: 0, sky: '#c0c4c4', gnd: '#5a5a48', hemi: 1.5, near: 0.15 });
    // early light low from behind the camera and to the left: it rakes across the brick of the long front
    const sunDir = [-0.55, 0.3, 0.78];
    sky(world, { zen: '#586068', hor: '#9a9c98', sunDir, sunCol: '#ffe2b8', glow: 0.4, cLit: '#b0aea6', cDark: '#666a6e', cov: 0.75, seed: 11, haze: 0.2 });
    sunLight(world, sunDir, '#ffe2c0', 2.3, { shadow: true, extent: 60, at: [0, 0, 20], map: 2048 });
    fogGlow(world, sunDir, '#4a4032', 5);
    sunLight(world, [0.3, 0.35, 1], '#9aa6b4', 0.3, {}); // skylight from the open side behind the camera
    const env = envMap('ramp', '#8a9098', '#d8d6cc', '#4a4a40');
    // ground: meadow and packed earth
    const hgt = (x, z) => (W3.fbm(x * 0.02, z * 0.02, 3) - 0.5) * 0.8 * sstep(8, 40, Math.abs(x)) + (W3.fbm(x * 0.3, z * 0.3, 2) - 0.5) * 0.08;
    terrain(world, {
      w: 700, d: 500, cz: -60, nx: 140, nz: 110, h: hgt,
      mat: mat('grassGround', { rep: 1 / 3, vc: true, rough: 0.95, bump: 1.2, color: '#d8dcc8' }),
      col: (x, z) => {
        const n = W3.fbm(x * 0.04 + 5, z * 0.04, 3);
        const k = 0.8 + n * 0.4;
        const worn = Math.exp(-(x * x) / 30) * (z < 20 ? 1 : 0.6);
        return mixc([k * 0.92, k, k * 0.86], [0.75, 0.68, 0.58], worn * 0.6);
      },
    });
    // the gatehouse
    const gate = birkenauGate(world, { env });
    world.scene.add(gate);
    // the spur: a gentle curve from the camera through the arch into the camp
    const trk = track(world, [[3.5, 140], [2.2, 90], [0.6, 45], [0, 10], [0, -30], [0.3, -80]], { env, seed: 5, ground: hgt });
    // grass and weeds along the bed
    grass(world, {
      count: 2800, seed: 21, h: [0.18, 0.55], w: 0.55, c0: '#9aa868', c1: '#c8c088', wind: 0.08,
      place: (r) => {
        const z = 10 + r() * 110, x = trk.curve.getPointAt(clamp((140 - z) / 220)).x + (r() < 0.5 ? -1 : 1) * (1.9 + r() * 6);
        return [x, z];
      },
    });
    grass(world, {
      count: 700, seed: 22, h: [0.1, 0.3], w: 0.35, c0: '#5a6040', c1: '#8a8a5a', wind: 0.05,
      place: (r) => {
        const z = 12 + r() * 90;
        const x = trk.curve.getPointAt(clamp((140 - z) / 220)).x + (r() - 0.5) * 3;
        return Math.abs(x - trk.curve.getPointAt(clamp((140 - z) / 220)).x) > 0.9 ? [x, z] : null;
      },
    });
    // the perimeter: double fences from the wings' ends, lamps, watchtowers
    const xe = gate.userData.TW / 2 + gate.userData.WL - 0.4;
    for (const s of [-1, 1]) {
      campFence(world, [[s * xe, 3], [s * 260, 3]], { double: true, sep: 2.8, gap: 3.4, inside: s > 0 ? 1 : -1, lampEvery: 2 });
    }
    // lamps on the approach: posts with angled arms? keep the classic fence lamps only
    const tw = towerGroup({ h: 5.5, col: '#7a6a5a' });
    const tparts = bake(tw);
    const tlist = [];
    for (const s of [-1, 1]) for (let x = 70; x < 260; x += 65) tlist.push(M4(s * x, hgt(s * x, 7), 7, R() * 0.1));
    instParts(world, tparts, tlist);
    // rows of barracks beyond, only roofs in the fog
    const bk = bake(barrackGroup({ kind: 'stable', col: '#6a6a60' }));
    const blist = [];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) blist.push(M4(s * (40 + i * 18), 0, -45 - (i % 2) * 6, Math.PI / 2));
    instParts(world, bk, blist, { cast: false });
    // mist lying on the meadow; faint light through the arch
    mist(world, { area: [-120, 120, -40, 130], y: 0.1, dy: 1.2, size: 14, color: '#c0beb4', alpha: 0.16, count: 70, drift: [0.35, 0], near: 8 });
    camRig(world, [
      { p: [2.6, 1.05, 96], l: [0.1, 4.2, 0] },
      { p: [1.9, 1.15, 83], l: [0.05, 4.4, 0] },
      { p: [1.35, 1.3, 71], l: [0, 4.6, 0] },
    ], { fov: 30, breath: 0.006 });
    world.grade = { sat: 0.3, contrast: 1.13, htint: [0.02, 0.014, 0.004], stint: [0, 0.006, 0.018], exposure: 1.0 };
    return world;
  };

  /* ---- a stack of sawn timber (boards on spacer battens), for the Birkenau woodpile */
  function woodpile(world, x, z, o = {}) {
    const R = W3.rng(o.seed || 9);
    const L = o.len || 6, Wd = o.w || 2.2, layers = o.layers || 14;
    const boards = [], cols = [];
    const bm = mat('planks', { rep: [0.5, 0.5], rough: 0.95, bump: 1.2, color: o.col || '#b8a890' });
    let y = 0.12;
    const sp = [];
    for (const bxp of [-L / 2 + 0.4, 0, L / 2 - 0.4]) sp.push(M4(x + bxp, 0.06, z, 0, [0.12, 0.12, Wd + 0.2]));
    for (let l = 0; l < layers; l++) {
      const n = Math.floor(Wd / 0.22);
      const shrink = l > layers - 3 ? 0.6 + R() * 0.3 : 1;
      for (let i = 0; i < n * shrink; i++) {
        const bz = z - Wd / 2 + 0.11 + i * 0.22 + (R() - 0.5) * 0.02;
        const dl = (R() - 0.5) * 0.5;
        boards.push(M4(x + dl, y + 0.012, bz, (R() - 0.5) * 0.015, [L + (R() - 0.5) * 0.4, 0.025, 0.2]));
        const v = 0.75 + R() * 0.4;
        cols.push(new T.Color(v, v * 0.97, v * 0.92));
      }
      y += 0.025;
      if (l % 2 === 1) {
        for (const bxp of [-L / 2 + 0.5, 0, L / 2 - 0.5]) sp.push(M4(x + bxp, y + 0.02, z, 0, [0.05, 0.04, Wd]));
        y += 0.04;
      }
    }
    const unit = bx(1, 1, 1, 0, 0, 0);
    inst(world, unit, bm, boards, { cast: true, colors: cols });
    inst(world, unit, mat('planks', { rep: 1, rough: 0.95, color: '#7a6a58' }), sp, { cast: true });
    // weathered tarpaper over part of the top, weighted with a plank
    if (o.tarp !== false) add(world, bx(L * 0.7, 0.01, Wd + 0.3, x - L * 0.12, y + 0.01, z), mat('tarpaper', { rep: 0.8, rough: 0.9, color: '#8a8884' }));
    aoDecal(world, x, z, L * 1.25, Wd * 1.6, { a: 0.55 });
    return y;
  }
  /* ---- the Buchenwald gate building, seen from the roll-call square: low wings, the clock tower, the iron gate */
  function buchenwaldGate(world, o = {}) {
    const g = new T.Group();
    const wallM = mat('plaster', { rep: 0.3, rough: 0.92, bump: 1, color: '#d8d0c0' });
    const roofM = mat('tiles', { rep: 0.55, rough: 0.85, color: '#8a7a74' });
    const darkM = new T.MeshBasicMaterial({ color: '#070606', side: T.BackSide });
    const hM = { wall: wallM, trim: mat('plasterOld', { rep: 0.5, vc: true, rough: 0.9 }), frame: mat('boards', { rep: 1, vc: true, rough: 0.8 }), roof: roofM, glass: new T.MeshStandardMaterial({ color: '#15181a', roughness: 0.1, metalness: 0.4, envMap: o.env || null }), lit: new T.MeshBasicMaterial({ color: '#ffc070' }), dark: darkM };
    for (const s of [-1, 1]) {
      const WL = 26;
      const wins = [];
      for (let i = 0; i < 9; i++) wins.push({ side: 'front', x: 1.5 + i * 2.7, y: 1.5, w: 0.9, h: 0.9, shut: false });
      const wing = house({ M: hM, w: WL, d: 9, h: 3.6, roof: 'hip', pitch: 0.5, seed: s > 0 ? 21 : 22, win: wins, frameCol: '#3a3430', plinthH: 0.5, plinthCol: '#8a8478', ov: 0.6 });
      wing.position.set(s * (3.6 + WL / 2), 0, 0);
      g.add(wing);
    }
    // tower: gate passage below, clock above, watch room on top
    const TW = 7.2, TD = 9.4, TH = 10.2;
    const tw = [];
    for (const side of [1, -1]) {
      const p = panel(TW, TH, { depth: 0.6, holes: [{ x: TW / 2 - 1.9, y: 0.02, w: 3.8, h: 3.6 }, { x: 0.9, y: 5.2, w: 1.0, h: 1.3 }, { x: TW - 1.9, y: 5.2, w: 1.0, h: 1.3 }] });
      p.translate(-TW / 2, 0, TD / 2 - 0.6);
      if (side < 0) p.rotateY(Math.PI);
      tw.push(p);
    }
    for (const side of [1, -1]) {
      const p = panel(TD - 1.2, TH, { depth: 0.6 });
      p.translate(-(TD - 1.2) / 2, 0, 0);
      p.rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
      p.translate(side > 0 ? TW / 2 - 0.6 : -TW / 2 + 0.6, 0, 0);
      tw.push(p);
    }
    add(null, merge(tw), wallM, { parent: g });
    add(null, merge([bx(0.3, 3.6, TD - 1.2, -1.9 - 0.15, 1.8, 0), bx(0.3, 3.6, TD - 1.2, 1.9 + 0.15, 1.8, 0), bx(3.8, 0.3, TD - 1.2, 0, 3.75, 0)]), wallM, { parent: g });
    add(null, bx(TW - 1.3, TH - 4, TD - 1.3, 0, 4 + (TH - 4) / 2, 0), darkM, { parent: g, cast: false });
    // the watch room: a band of windows under a low hip roof
    const wr = [];
    const holes = [];
    for (let i = 0; i < 5; i++) holes.push({ x: 0.45 + i * 1.3, y: 0.7, w: 1.0, h: 1.3 });
    for (let sd = 0; sd < 4; sd++) {
      const w2 = sd % 2 ? TD : TW;
      const p = panel(w2, 2.6, { depth: 0.3, holes: sd % 2 ? holes.concat([{ x: 6.95, y: 0.7, w: 1.0, h: 1.3 }]) : holes });
      p.translate(-w2 / 2, TH, (sd % 2 ? TW : TD) / 2 - 0.3);
      p.rotateY((sd * Math.PI) / 2);
      wr.push(p);
    }
    add(null, merge(wr), wallM, { parent: g });
    add(null, bx(TW - 0.5, 2.5, TD - 0.5, 0, TH + 1.3, 0), darkM, { parent: g, cast: false });
    const rf = hipRoof(TW + 0.2, TD + 0.2, 1.8, 0.8);
    rf.translate(0, TH + 2.6, 0);
    add(null, rf, roofM, { parent: g });
    add(null, bx(TW + 0.6, 0.3, TD + 0.6, 0, TH, 0), mat('plasterOld', { rep: 0.5, color: '#a8a090' }), { parent: g });
    // the clock over the gate (camp side), hands at a quarter past three
    const cc = cv(256), cg = cc.getContext('2d');
    cg.fillStyle = '#e8e2d4';
    cg.beginPath();
    cg.arc(128, 128, 124, 0, TAU);
    cg.fill();
    cg.strokeStyle = '#1a1816';
    cg.lineWidth = 6;
    cg.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      cg.lineWidth = i % 3 ? 3 : 7;
      cg.beginPath();
      cg.moveTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100);
      cg.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116);
      cg.stroke();
    }
    const hand = (a, l, w) => {
      cg.lineWidth = w;
      cg.beginPath();
      cg.moveTo(128, 128);
      cg.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l);
      cg.stroke();
    };
    hand(((3 + 15 / 60) / 12) * TAU, 62, 9);
    hand((15 / 60) * TAU, 96, 5);
    const ct = ownTex(cc);
    ct.colorSpace = T.SRGBColorSpace;
    const clock = new T.Mesh(new T.CircleGeometry(0.75, 32), new T.MeshStandardMaterial({ map: ct, roughness: 0.6 }));
    clock.position.set(0, 7.9, TD / 2 + 0.02);
    g.add(clock);
    // the wrought-iron gate with its lettering, reading from inside the camp
    const gc = cv(1024, 256), gg = gc.getContext('2d');
    gg.clearRect(0, 0, 1024, 256);
    gg.strokeStyle = '#141412';
    gg.fillStyle = '#141412';
    gg.lineWidth = 7;
    gg.strokeRect(6, 6, 1012, 244);
    gg.lineWidth = 5;
    gg.beginPath();
    gg.moveTo(0, 80);
    gg.lineTo(1024, 80);
    gg.moveTo(0, 176);
    gg.lineTo(1024, 176);
    gg.stroke();
    gg.font = '700 64px "Source Sans 3", Arial, sans-serif';
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.fillText('JEDEM  DAS  SEINE', 512, 128);
    for (let x = 30; x < 1024; x += 44) {
      gg.fillRect(x - 2, 8, 5, 72);
      gg.fillRect(x - 2, 176, 5, 72);
    }
    const gt = ownTex(gc);
    gt.colorSpace = T.SRGBColorSpace;
    const top = new T.Mesh(new T.PlaneGeometry(3.7, 0.92), new T.MeshStandardMaterial({ map: gt, transparent: true, alphaTest: 0.4, roughness: 0.6, metalness: 0.5, side: T.DoubleSide }));
    top.position.set(0, 2.9, TD / 2 - 0.25);
    g.add(top);
    const bars = [];
    for (let x = -1.8; x <= 1.81; x += 0.14) bars.push(bx(0.03, 2.4, 0.03, x, 1.22, TD / 2 - 0.25));
    bars.push(bx(3.7, 0.06, 0.05, 0, 0.1, TD / 2 - 0.25), bx(3.7, 0.06, 0.05, 0, 2.42, TD / 2 - 0.25), bx(0.06, 3.4, 0.06, 0, 1.7, TD / 2 - 0.25));
    add(null, merge(bars), plain('#1a1918', 0.5, 0.6, { pbr: true }), { parent: g });
    g.userData = { TW, TD, wingEnd: 3.6 + 26 };
    return g;
  }

  /* ---- 'camp': double fence, lamps, watchtowers, barracks fading into fog
     v: woodpile (Birkenau, April 1944) | majdanek (July 1944) | fire (Birkenau, 7 October 1944)
        snow (Auschwitz, January 1945) | buchenwald (April 1945) */
  B.camp = (P) => {
    const v = P.v || 'snow';
    const snow = v === 'snow', fire = v === 'fire', maj = v === 'majdanek', buch = v === 'buchenwald', wood = v === 'woodpile';
    const R = W3.rng(P.seed);
    const world = mkWorld({
      fov: buch ? 34 : 32,
      fog: snow ? '#9aa0a6' : fire ? '#4a4648' : maj ? '#a8a294' : buch ? '#9aa0a0' : '#7c8084',
      fogD: snow ? 0.011 : fire ? 0.0055 : maj ? 0.0075 : buch ? 0.0095 : 0.011,
      hfD: snow ? 0.02 : fire ? 0.012 : maj ? 0.008 : buch ? 0.006 : 0.03,
      hfK: 0.35,
      sky: snow ? '#b8c0c8' : fire ? '#6a6068' : maj ? '#c8c4b8' : buch ? '#b8c4cc' : '#9aa2aa',
      gnd: snow ? '#d0d4d8' : '#4a4238',
      hemi: snow ? 1.3 : fire ? 0.55 : maj ? 1.1 : buch ? 1.05 : 1.1,
    });
    const sunDir = maj ? [0.5, 0.55, -0.6] : buch ? [-0.6, 0.45, -0.4] : fire ? [0.4, 0.12, -1] : [0.3, 0.4, -0.8];
    sky(world, snow
      ? { zen: '#5e666e', hor: '#9aa0a6', cLit: '#9aa2aa', cDark: '#6a7278', cov: 0.95, seed: 3, haze: 0.2 }
      : fire
        ? { zen: '#1e1c22', hor: '#4a4448', cLit: '#5a5054', cDark: '#282428', cov: 0.9, seed: 4, haze: 0.15, glowDir: [0.55, 0.04, -0.83], glowCol: '#a8481c', glowPow: 7 }
        : maj
          ? { zen: '#6a7480', hor: '#c8c0ac', sunDir, sunCol: '#fff0d0', glow: 0.8, disc: 0, cLit: '#d8d0c0', cDark: '#9a9a94', cov: 0.35, seed: 5, haze: 0.18 }
          : buch
            ? { zen: '#4e6070', hor: '#a8b0b4', sunDir, sunCol: '#fff4e0', glow: 0.7, cLit: '#e0e0dc', cDark: '#8a9298', cov: 0.5, seed: 6, haze: 0.15 }
            : { zen: '#50585e', hor: '#8a9094', cLit: '#8c9296', cDark: '#555c62', cov: 0.92, seed: 7, haze: 0.2 });
    if (maj) {
      sunLight(world, sunDir, '#ffe8c8', 2.6, { shadow: true, extent: 55, at: [10, 0, -20] });
      fogGlow(world, sunDir, '#6a5a40', 4);
    } else if (buch) {
      sunLight(world, sunDir, '#fff0dc', 2.4, { shadow: true, extent: 50, at: [0, 0, -20] });
      fogGlow(world, sunDir, '#4a4a40', 4);
    } else if (fire) {
      sunLight(world, [0.2, 0.6, 0.5], '#7a8090', 0.25, {});
      fogGlow(world, [0.55, 0.05, -0.83], '#9a4216', 7);
    } else {
      sunLight(world, sunDir, snow ? '#d8dee6' : '#c8ccd4', snow ? 0.7 : 0.6, { shadow: true, extent: 40, at: [4, 0, -12], map: 1024 });
      fogGlow(world, sunDir, '#2a2e32', 4);
    }
    const env = fire ? envMap('campfire', '#1e1c22', '#7a4430', '#141214') : envMap('camp' + v, '#6a7078', '#a8acb0', '#3a3834');
    const hgt = (x, z) => (W3.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.6 + (W3.fbm(x * 0.4, z * 0.4, 2) - 0.5) * (snow ? 0.12 : 0.08);
    const gtex = snow ? 'snow' : maj ? 'dryGround' : buch ? 'gravel' : 'mud';
    terrain(world, {
      w: 600, d: 600, cz: -150, nx: 150, nz: 150, h: hgt,
      mat: mat(gtex, { rep: buch ? 1 / 2.4 : 1 / 3, vc: true, rough: 0.95, bump: snow ? 0.6 : 1.4, color: buch ? '#b8b0a4' : '#ffffff' }),
      col: (x, z) => {
        const n = W3.fbm(x * 0.05 + 3, z * 0.05, 3);
        const k = (snow ? 0.92 : 0.75) + n * (snow ? 0.12 : 0.45);
        return snow ? [k * 0.95, k * 0.97, k] : [k, k * 0.97, k * 0.92];
      },
    });
    if (!snow && !buch && !maj) {
      // puddles reflecting the sky
      const list = [];
      for (let i = 0; i < (wood ? 26 : 10); i++) list.push([(R() - 0.5) * 30 - 4, 8 - R() * 60, 0.4 + R() * 1.6, 300 + i, 1 + R()]);
      patches(world, list, new T.MeshStandardMaterial({ color: '#1c1e20', roughness: 0.12, metalness: 0.1, envMap: env, envMapIntensity: fire ? 0.25 : 0.5 }), { lift: 0.015 });
    }
    // camera keys and the layout
    let keys;
    const fx = 4; // the fence runs along z at x = fx; the camp lies at x > fx
    if (buch) {
      keys = [
        { p: [2, 1.62, 40], l: [0, 4.5, 0] },
        { p: [1.2, 1.62, 31], l: [0, 4.8, 0] },
      ];
    } else if (fire) {
      keys = [
        { p: [-8, 2.2, 22], l: [30, 5, -70] },
        { p: [-7, 2.35, 16], l: [32, 5.5, -70] },
      ];
    } else if (wood) {
      keys = [
        { p: [-6.5, 1.55, 13], l: [9, 2.2, -50] },
        { p: [-5, 1.6, 6], l: [10, 2.3, -50] },
      ];
    } else {
      keys = [
        { p: [-3.4, 1.6, 14], l: [8, 2.4, -60] },
        { p: [-2.6, 1.68, 6], l: [9, 2.5, -60] },
      ];
    }
    if (buch) {
      const gate = buchenwaldGate(world, { env });
      world.scene.add(gate);
      for (const s of [-1, 1]) campFence(world, [[s * gate.userData.wingEnd, -3], [s * 150, -3]], { double: false, gap: 3.2, inside: s > 0 ? -1 : 1, lampEvery: 3 });
      const tw = bake(towerGroup({ h: 7, col: '#7a6e62', cw: 3, roofH: 1.2 }));
      instParts(world, tw, [M4(-60, 0, -1, 0.1), M4(62, 0, -1, -0.05), M4(-120, 0, -1, 0)]);
      // the beech wood on the Ettersberg, still bare in mid-April
      const trees = [];
      for (let i = 0; i < 46; i++) {
        const x = (R() - 0.5) * 260, z = -30 - R() * 80;
        trees.push([x, z, 0.9 + R() * 0.4]);
      }
      plant(world, 'bare', trees, { seed: 31, h: 24, bole: 0.42, limbs: 5, sag: 0.02, lift: 0.3, up: 0.45, twig: 2.4, twigN: 3, leafTint: '#c4ccb4', barkTint: '#b8b8b4', variants: 3, cast: false, windAmp: 0.04 });
      // the roll-call square edges: kerb stones and a few lamp posts
      const lp = [];
      for (const x of [-18, 18]) lp.push(merge([cy(0.1, 0.08, 6, 8), bx(0.9, 0.08, 0.08, 0.4, 6, 0)]).translate(x, 0, 12));
      add(world, merge(lp), plain('#2a2826', 0.7, 0.3, { pbr: true }));
      mist(world, { area: [-100, 100, -60, 10], y: 0.3, dy: 1.5, size: 14, color: '#b8bcbc', alpha: 0.12, count: 30, drift: [0.2, 0], near: 10 });
    } else {
      // the double fence along the camp, lamps on the curved posts, towers at intervals
      campFence(world, [[fx, 30], [fx, -320]], { double: true, sep: 2.8, gap: 3.4, inside: 1, lampEvery: 2, lit: fire, bend: maj ? 0.35 : 0.75 });
      const tw = bake(towerGroup({ h: maj ? 6 : 5.5, col: maj ? '#6e685c' : '#7a6a5a', roofTex: maj ? 'tiles' : 'tarpaper' }));
      const tl = [];
      for (let z = 4; z > -320; z -= 70) tl.push(M4(fx + 1.4, hgt(fx + 1.4, z), z - 30, R() * 0.1));
      instParts(world, tw, tl);
      // barracks in rows, gables toward the camp road
      const bk = bake(barrackGroup({ kind: maj ? 'hut' : wood || snow ? 'stable' : 'stable', col: maj ? '#6a7064' : '#6e6a60', roofCol: snow ? '#e4e8ec' : '#8a8884', len: maj ? 32 : 40 }));
      const bl = [];
      for (let row = 0; row < 12; row++)
        for (let c = 0; c < 3; c++) {
          const z = 2 - row * 17, x = fx + 26 + c * 50;
          bl.push(M4(x, hgt(x, z) - 0.05, z, 0));
        }
      instParts(world, bk, bl, { cast: true });
      if (wood) woodpile(world, -3.2, 3.5, { len: 6.5, w: 2.4, layers: 18, seed: 5 });
      if (wood) woodpile(world, -9, -6, { len: 5, w: 2, layers: 12, seed: 6, tarp: false });
      if (fire) {
        // the burning building is hidden behind the barracks: its smoke, glow and sparks rise above them
        const src = [46, 0, -58];
        smokeCols(world, [
          { x: src[0], y: 5, z: src[2], size: 13, rise: 90, life: 20, dark: 0.04, lit: 0.9, alpha: 0.96, spread: 3.4, topLit: 0.12 },
          { x: src[0] + 9, y: 4, z: src[2] - 6, size: 10, rise: 70, life: 16, dark: 0.045, lit: 0.8, alpha: 0.92, spread: 3, topLit: 0.12 },
          { x: src[0] - 7, y: 4, z: src[2] + 3, size: 9, rise: 55, life: 14, dark: 0.05, lit: 0.7, alpha: 0.9, spread: 2.6, topLit: 0.12 },
        ], { per: 60, wind: [2.2, 0, -0.5], lit: '#ff5a18', top: '#3a3232' });
        embers(world, { area: [src[0] - 8, src[0] + 8, src[2] - 8, src[2] + 4], y: 4, rise: 22, count: 180, size: 0.14, wind: 1.2 });
        glows(world, [{ x: src[0], y: 6, z: src[2], s: 30, c: [1.2, 0.36, 0.08], a: 0.2 }, { x: src[0] - 14, y: 5, z: src[2] + 4, s: 22, c: [1.1, 0.32, 0.08], a: 0.14 }, { x: src[0] + 14, y: 5, z: src[2] - 3, s: 22, c: [1.1, 0.32, 0.08], a: 0.14 }]);
        const fl = lamp(world, [src[0], 6, src[2] + 8], '#ff7a30', 0.9, 40);
        world.on((t) => (fl.intensity = 0.9 * 1600 * (0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.3))));
        // lamps along the fence are lit at dusk
        world.hemi.color.set('#5a5460');
      }
      if (snow) snowfall(world, { count: 2600, box: 22, height: 14, speed: 0.7, size: 0.028, color: '#e2e6ea', alpha: 0.8, wind: [0.6, -0.2] });
      if (maj) mist(world, { area: [-40, 120, -150, 10], y: 0.5, dy: 3, size: 18, color: '#c8c0ac', alpha: 0.1, count: 30, drift: [0.4, 0], near: 12 });
      else mist(world, { area: [-30, 120, -150, 10], y: 0.2, dy: 1.6, size: 12, color: snow ? '#c4c8cc' : fire ? '#5a5054' : '#9a9ea2', alpha: fire ? 0.2 : 0.18, count: 50, drift: [0.3, 0], near: 8 });
    }
    camRig(world, keys, { fov: buch ? 34 : 32 });
    world.grade = snow
      ? { sat: 0.22, contrast: 1.1, stint: [0, 0.008, 0.024], htint: [0, 0.006, 0.014], exposure: 1.02 }
      : fire
        ? { sat: 0.45, contrast: 1.16, htint: [0.04, 0.012, -0.01], stint: [0, 0.004, 0.02] }
        : maj
          ? { sat: 0.32, contrast: 1.12, htint: [0.03, 0.02, 0.0], stint: [0, 0.004, 0.016] }
          : buch
            ? { sat: 0.36, contrast: 1.12, htint: [0.02, 0.016, 0.004] }
            : { sat: 0.26, contrast: 1.12, stint: [0, 0.006, 0.022] };
    return world;
  };

  /* ---- 'rails': freight wagons in a yard — Warsaw Umschlagplatz (July 1942), Thessaloniki (March 1943),
     Fossoli on the Po plain (February 1944) */
  B.rails = (P) => {
    const v = P.v || 'fossoli';
    const war = v === 'warsaw', sal = v === 'salonika', fos = v === 'fossoli';
    const R = W3.rng(P.seed);
    const world = mkWorld({
      fov: 32,
      fog: war ? '#86827a' : sal ? '#9aa2a8' : '#a4a8aa',
      fogD: war ? 0.0065 : sal ? 0.0009 : 0.014,
      hfD: war ? 0.006 : sal ? 0.004 : 0.05,
      hfK: fos ? 0.3 : 0.2,
      sky: war ? '#c8c4b8' : sal ? '#b8c4d0' : '#c4c8cc',
      gnd: war ? '#5a5244' : '#4a4a44',
      hemi: war ? 0.95 : sal ? 1.0 : 1.35,
    });
    const sunDir = war ? [-0.5, 0.85, 0.3] : sal ? [-0.85, 0.2, -0.55] : [0.2, 0.3, -1];
    if (war) sky(world, { zen: '#5e6874', hor: '#a8a090', sunDir, sunCol: '#fff0d0', glow: 0.6, cLit: '#c8c0b0', cDark: '#8a8880', cov: 0.35, seed: 12, haze: 0.2 });
    else if (sal) sky(world, { zen: '#40546a', hor: '#aaa69c', sunDir, sunCol: '#ffd8a8', glow: 0.8, disc: 0.3, cLit: '#ccc0b0', cDark: '#6a7480', cov: 0.55, seed: 13, haze: 0.12 });
    else sky(world, { zen: '#6e7478', hor: '#a2a6a8', cLit: '#a8acae', cDark: '#868c90', cov: 0.9, seed: 14, haze: 0.3 });
    if (war) {
      sunLight(world, sunDir, '#ffe6c4', 2.8, { shadow: true, extent: 45, at: [0, 0, -18] });
      fogGlow(world, sunDir, '#5a4a30', 5);
    } else if (sal) {
      sunLight(world, sunDir, '#ffd8b0', 2.4, { shadow: true, extent: 45, at: [0, 0, -18] });
      fogGlow(world, sunDir, '#7a5a38', 6);
    } else {
      sunLight(world, sunDir, '#e0e4ea', 0.5, { shadow: true, extent: 30, at: [0, 0, -10], map: 1024 });
      fogGlow(world, sunDir, '#303436', 3);
    }
    const env = envMap('rails' + v, war ? '#8a8c90' : '#7a8894', war ? '#c8c0b0' : '#c0c0bc', '#4a463e');
    const hgt = (x, z) => (fos ? (W3.fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.25 : (W3.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.4 * sstep(6, 30, Math.abs(x)) + (sal ? 1.6 : 0));
    terrain(world, {
      w: sal ? 700 : 1400, d: 1400, cx: sal ? 338 : 0, cz: -300, nx: 160, nz: 160, h: hgt,
      mat: mat(fos ? 'dryGround' : war ? 'dirt' : 'dirt', { rep: 1 / 3, vc: true, rough: 0.95, bump: 1.2, color: fos ? '#e4e8ea' : '#ffffff' }),
      col: (x, z) => {
        const n = W3.fbm(x * 0.05 + 7, z * 0.05, 3);
        const k = 0.78 + n * 0.4;
        return fos ? [k * 0.96, k * 0.98, k] : [k, k * 0.96, k * 0.9];
      },
    });
    // the track and the wagons
    const trk = track(world, [[0, 30], [0, -20], [war ? 0 : 1, -120], [war ? 0 : sal ? 6 : 4, -260]], { env, seed: 3, ground: hgt, ballastCol: fos ? '#c8ccd0' : '#b0a898', sleeperCol: fos ? '#9a948c' : '#8a7a6a' });
    const opens = [[0.55, 0], [0, 0.3], [1.1, 0], [0.2, 0.9], [0, 0], [0.8, 0.2], [0.35, 0], [0, 1.2], [0.6, 0.4], [0.9, 0]];
    const wl = [];
    for (let i = 0; i < 10; i++) wl.push({ s: 34 + i * 9.1, open: opens[i] });
    wagons(world, trk, wl, { color: war ? '#a07464' : sal ? '#a07866' : '#8a6a5a', roofMat: mat('tarpaper', { rep: 0.5, rough: 0.9, color: fos ? '#b8bcc0' : '#8a8680' }) });
    // platform along the track (left), belongings on it
    const platX = -2.9;
    const platH = war ? 1.0 : 0.55;
    const gy = sal ? 1.6 : 0;
    const plat = merge([bx(3.2, platH + 0.3, 120, platX - 1.6 + 0.05, gy + platH / 2 - 0.15, -40, 0, 0, 0, true)]);
    add(world, plat, mat(war ? 'concrete' : 'dirt', { rep: 0.4, rough: 0.95, bump: 1.2, color: war ? '#b0aca4' : '#a8a090' }));
    add(world, bx(0.35, 0.22, 120, platX + 0.12, gy + platH + 0.02, -40, 0, 0, 0, true), mat('concrete', { rep: 0.8, rough: 0.9, color: '#a8a49c' }));
    const PM = propMats();
    void PM;
    const bag = [];
    const bnd = [];
    for (let i = 0; i < (war ? 24 : 16); i++) {
      const z = 16 - R() * 70, x = platX - 0.4 - R() * 2.4;
      if (R() < 0.6) bag.push([x, gy + platH, z, R() * TAU, 0.9 + R() * 0.3]);
      else bnd.push([x, gy + platH, z, R() * TAU, 0.8 + R() * 0.4]);
    }
    for (let i = 0; i < 6; i++) bag.push([1.9 + R() * 1.5, hgt(2.5, -10) + 0.3, 10 - R() * 50, R() * TAU, 1]);
    props(world, suitcase({ lie: true, col: '#7e5a3e' }), bag.filter((_, i) => i % 3 === 0));
    props(world, suitcase({ lie: true, col: '#6a625a', w: 0.7, h: 0.42 }), bag.filter((_, i) => i % 3 === 1));
    props(world, suitcase({ lie: true, fibre: true, col: '#9a8462', w: 0.52, h: 0.36 }), bag.filter((_, i) => i % 3 === 2));
    props(world, bundle({ col: '#9a8a78', seed: 3, tex: 'clothCheck' }), bnd.filter((_, i) => i % 2 === 0));
    props(world, bundle({ col: '#7a7a80', seed: 4, s: 0.3 }), bnd.filter((_, i) => i % 2 === 1));
    if (war) {
      // the walled yard: a high brick wall behind the platform, tall blocks beyond
      add(world, bx(0.5, 3.4, 150, -9, 1.7, -40, 0, 0, 0, true), mat('brick', { rep: 0.5, rough: 0.95, bump: 1.5, color: '#b8a498' }));
      add(world, bx(0.7, 0.2, 150, -9, 3.45, -40), mat('concrete', { rep: 0.8, color: '#8a867e' }));
      const blocks = [];
      let z = 30;
      let i = 0;
      while (z > -160) {
        const w = 14 + R() * 10;
        blocks.push({ x: -13, z: z, ry: Math.PI / 2, w, floors: 4 + Math.floor(R() * 2), style: i % 3 === 1 ? 'tenement' : 'commercial', seed: 40 + i, tint: ['#8a5a44', '#9a6a50', '#a89886', '#7a5040'][i % 4] });
        z -= w + 0.2;
        i++;
      }
      // across the tracks: the warehouse sheds and more blocks
      let z2 = 20;
      while (z2 > -160) {
        const w = 16 + R() * 12;
        blocks.push({ x: 16, z: z2 - w, ry: -Math.PI / 2, w, floors: 3 + Math.floor(R() * 3), style: 'commercial', seed: 70 + i, tint: ['#7a5040', '#9a7a64', '#8a6a54'][i % 3] });
        z2 -= w + 6;
        i++;
      }
      cityBlock(world, blocks, { env, seed: 5 });
      motes(world, { box: [-6, 4, 0.5, 6, -10, 14], count: 500, size: 0.008, gain: 1.3, color: '#fff0d8', lit: (x, y, z) => 0.4 + 0.6 * sstep(-1, 3, x) });
      mist(world, { area: [-10, 14, -140, 20], y: 1, dy: 5, size: 16, color: '#c8c0a8', alpha: 0.08, count: 30, drift: [0.2, 0], near: 10 });
    } else if (sal) {
      // the sea beyond the yard and the mountains across the gulf
      W3.ocean(world, { amp: 0.22, hor: '#b8bcc0', top: '#6a7a8a', deep: '#1a2630', lightDir: [-0.85, 0.2, -0.55], lightCol: '#ffd8b0', glitter: 0.7, foam: 0.08, size: 1000, seg: 140, x: -512, z: -300 });
      const mt = new T.PlaneGeometry(4000, 700, 200, 20);
      const mp = mt.attributes.position;
      for (let k = 0; k < mp.count; k++) {
        const x = mp.getX(k), y = mp.getY(k);
        const ridge = 40 + W3.fbm(x * 0.0015, 3, 5) * 160 + Math.exp(-(((x + 400) / 320) ** 2)) * 330;
        mp.setY(k, y > 0 ? ridge : -40);
      }
      mt.rotateY(0.9);
      mt.translate(-900, 0, -1300);
      mt.computeVertexNormals();
      add(world, mt, plain('#6a727c', 0.95, 0, { side: T.DoubleSide }), { cast: false });
      // the quay edge: a stone wall down to the water, bollards
      add(world, bx(1.2, 2.4, 1400, -12.6, 0.4, -300, 0, 0, 0, true), mat('fieldstoneDark', { rep: 0.4, rough: 0.95, color: '#a8a8a4' }));
      const bl = [];
      for (let z = 20; z > -200; z -= 14) bl.push(toNI(new T.CylinderGeometry(0.2, 0.26, 0.6, 10).translate(-11.6, 1.9, z)));
      add(world, merge(bl), plain('#2a2826', 0.7, 0.3, { pbr: true }));
      // a goods shed
      const shed = house({ M: houseMats({ wall: 'plaster', wallCol: '#c8b89c', roofTex: 'tiles', roofCol: '#b89a88' }), w: 40, d: 12, h: 5, roof: 'gable', pitch: 0.5, seed: 9, win: [0, 1, 2, 3, 4, 5].map((k) => ({ side: 'front', x: 3 + k * 6, y: 2.2, w: 1.4, h: 1.6 })), door: { side: 'front', x: 18, w: 3.4, h: 3.4, open: 0 } });
      shed.position.set(16, 1.5, -60);
      shed.rotation.y = -Math.PI / 2;
      world.scene.add(shed);
      mist(world, { area: [-60, 60, -300, -40], y: 0.5, dy: 3, size: 20, color: '#c0bcb4', alpha: 0.08, count: 24, drift: [0.3, 0], near: 12 });
    } else {
      // rows of bare Lombardy poplars fading into the fog, frost on everything
      const pl = [];
      for (let z = 20; z > -300; z -= 7 + R() * 2) {
        pl.push([-24 + (R() - 0.5), z, 0.9 + R() * 0.3]);
        pl.push([31 + (R() - 0.5), z - 3, 0.9 + R() * 0.3]);
      }
      for (let x = -120; x < 140; x += 8 + R() * 3) pl.push([x, -150 + (R() - 0.5) * 2, 0.9 + R() * 0.3]);
      plant(world, 'poplar', pl, { seed: 17, h: 21, variants: 3, barkTint: '#c8ccd0', leafTint: '#d0d4d8', cast: false });
      // a small halt: a signal post and a hut
      const hut = house({ M: houseMats({ wall: 'plaster', wallCol: '#d4c4a8', roofTex: 'tiles', roofCol: '#c0c4c8' }), w: 6, d: 4.5, h: 3, roof: 'gable', pitch: 0.6, seed: 11, win: [{ side: 'front', x: 1.2, y: 1.1, w: 1, h: 1.1, shut: 'open' }], door: { side: 'front', x: 3.6, w: 1, h: 2.1, open: 0 }, shutCol: '#5a6a5a' });
      hut.position.set(-9, 0, -18);
      hut.rotation.y = Math.PI / 2;
      world.scene.add(hut);
      const sg = merge([cy(0.08, 0.06, 7, 8), bx(0.9, 0.22, 0.05, 0.4, 6.4, 0, 0, 0, 0.3)]);
      add(world, sg, plain('#2a2826', 0.7, 0.3, { pbr: true }), { pos: [2.8, 0, -8] });
      mist(world, { area: [-60, 60, -200, 10], y: 0.1, dy: 2, size: 14, color: '#c4c8ca', alpha: 0.2, count: 60, drift: [0.15, 0], near: 7 });
    }
    // camera: on the platform edge, a slow dolly along the wagons
    const keys = war
      ? [{ p: [-3.6, platH + 1.62, 20], l: [0.8, 2.4, -40] }, { p: [-3.3, platH + 1.66, 12], l: [1, 2.5, -45] }]
      : sal
        ? [{ p: [-4.6, platH + 3.2, 24], l: [-5, 2.6, -60] }, { p: [-4.0, platH + 3.25, 15], l: [-4, 2.6, -60] }]
        : [{ p: [-3.8, platH + 1.4, 20], l: [1, 1.9, -40] }, { p: [-3.4, platH + 1.45, 13], l: [1.4, 2.0, -40] }];
    camRig(world, keys, { fov: 32 });
    world.grade = war ? { sat: 0.32, contrast: 1.13, htint: [0.035, 0.02, 0.0] } : sal ? { sat: 0.36, contrast: 1.12, htint: [0.03, 0.016, 0.0], stint: [0, 0.008, 0.024] } : { sat: 0.2, contrast: 1.08, stint: [0, 0.008, 0.02], exposure: 1.04 };
    return world;
  };

  /* ---- names engraved in limestone blocks (tile ~ 4 m x 2 m), illegible at a distance */
  const SYL = {
    a: ['Ber', 'Gold', 'Rosen', 'Wein', 'Fried', 'Mar', 'Lev', 'Kle', 'Blum', 'Sil', 'Hor', 'Kow', 'Grun', 'Stern', 'Feld', 'Ros', 'Adl', 'Lan', 'Mos', 'Zyl', 'Szpil', 'Ruben', 'Hirsch', 'Kap', 'Laz', 'Dan', 'Fisz', 'Wol', 'Mand', 'Grin'],
    b: ['berg', 'man', 'stein', 'baum', 'blatt', 'feld', 'ski', 'wicz', 'owicz', 'er', 'el', 'ner', 'mann', 'thal', 'ik', 'ak', 'on', 'ow', 'ens', 'zon', 'witz', 'hof', 'sohn', 'or', 'as'],
    f: ['Abraham', 'Chana', 'Dawid', 'Estera', 'Fajga', 'Gitla', 'Hersz', 'Izaak', 'Jakub', 'Lea', 'Mojsze', 'Nechama', 'Rywka', 'Sara', 'Szmul', 'Tauba', 'Chaim', 'Rachel', 'Josef', 'Mirjam', 'Anna', 'Pal', 'Ilona', 'Jan', 'Maria', 'Moric', 'Ruzena', 'Lajos', 'Eva', 'Samuel', 'Bela', 'Frida', 'Karl', 'Rosa'],
  };
  TDEF.names = () => {
    const Sx = 2048, Sy = 1024, R = W3.rng(301);
    const c = cv(Sx, Sy), g = c.getContext('2d');
    const h = cv(Sx, Sy), gh = h.getContext('2d');
    noiseLayer(g, Sx, { Sy, P: 4, Py: 2, oct: 5, seed: 301, res: 256, resY: 128, ramp: (n) => [184 + n * 44, 176 + n * 42, 160 + n * 38] });
    gh.fillStyle = '#c0c0c0';
    gh.fillRect(0, 0, Sx, Sy);
    // block joints: 1 m x 0.5 m blocks (512 x 256 px), staggered
    for (let r = 0; r < 4; r++)
      for (let k = -1; k < 5; k++) {
        const x = k * 512 + (r % 2) * 256, y = r * 256;
        g.fillStyle = 'rgba(60,54,46,0.55)';
        g.fillRect(x, y, 512, 3);
        g.fillRect(x, y, 3, 256);
        gh.fillStyle = '#404040';
        gh.fillRect(x, y, 512, 4);
        gh.fillRect(x, y, 4, 256);
        const v = R();
        g.fillStyle = `rgba(${v < 0.5 ? '40,34,26' : '255,250,240'},${0.03 + R() * 0.05})`;
        g.fillRect(x + 3, y + 3, 509, 253);
      }
    // columns of names, cut into the stone
    g.textBaseline = 'alphabetic';
    const cols = 5, colW = Sx / cols;
    for (let cI = 0; cI < cols; cI++)
      for (let row = 0; row < 40; row++) {
        const y = 36 + row * 24.6;
        let name = SYL.a[Math.floor(R() * SYL.a.length)] + SYL.b[Math.floor(R() * SYL.b.length)];
        name = name.toUpperCase() + '  ' + SYL.f[Math.floor(R() * SYL.f.length)];
        const x = cI * colW + 26;
        g.font = '500 15px "Source Serif 4", Georgia, serif';
        gh.font = g.font;
        g.fillStyle = 'rgba(70,60,48,0.9)';
        g.fillText(name, x, y);
        g.fillStyle = 'rgba(255,248,236,0.25)';
        g.fillText(name, x + 0.8, y + 1);
        gh.fillStyle = '#1a1a1a';
        gh.fillText(name, x, y);
        const yr = 1860 + Math.floor(R() * 80);
        g.fillStyle = 'rgba(70,60,48,0.8)';
        g.fillText(String(yr), x + colW - 92, y);
        gh.fillText(String(yr), x + colW - 92, y);
      }
    specks(g, Sx, R, 16000, '60,52,42', 0.03, 0.18, 1, 2.5, Sy);
    return { c, h };
  };

  /* ---- 'candles': a memorial hall — a long wall of names, hundreds of candles on dark stone */
  B.candles = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, near: 0.05, fog: '#0d0a08', fogD: 0.045, hfD: 0.18, hfK: 1.4, hfB: 0, sky: '#3a3634', gnd: '#1a1410', hemi: 0.05 });
    world.scene.background = new T.Color('#050403');
    fogGlow(world, [0, -0.3, -1], '#000000', 4);
    // the wall: 70 m of limestone blocks with names, a dark cornice above
    const wallZ = -2.4;
    const wm = mat('names', { rep: [1 / 4, 1 / 2], rough: 0.85, bump: 2.2, color: '#c8c0b4' });
    add(world, bx(70, 7.5, 0.6, 0, 3.75, wallZ - 0.3, 0, 0, 0, true), wm);
    add(world, bx(70, 0.5, 1.0, 0, 7.6, wallZ - 0.1), plain('#161412', 0.9));
    // the floor: honed dark granite; depth-write off so the mirrored flames show through as reflections
    const env = envMap('hall', '#050403', '#1a1410', '#050403', [[128, 64, 60, 'rgba(255,170,90,0.35)']]);
    const fm = mat('stoneFloor', { rep: 1 / 2, rough: 0.28, bump: 0.3, pbr: true, env, envI: 0.6, color: '#8a8480' });
    fm.transparent = true;
    fm.opacity = 0.9;
    fm.depthWrite = false;
    const floor = add(world, new T.PlaneGeometry(120, 60).rotateX(-Math.PI / 2).translate(0, 0, 10), fm, { cast: false });
    floor.renderOrder = -1;
    // candles: pillars and glass lights along the foot of the wall and in drifts across the floor
    const list = [];
    const addC = (x, z) => {
      const kind = R();
      const h = kind < 0.45 ? 0.08 + R() * 0.06 : 0.14 + R() * 0.26;
      const r = kind < 0.45 ? 0.032 : 0.028 + R() * 0.018;
      list.push({ x, z, h, r, glass: kind < 0.45 });
    };
    for (let i = 0; i < 520; i++) {
      const x = (R() - 0.5) * 34;
      const band = R() < 0.62;
      const z = band ? wallZ + 0.25 + Math.pow(R(), 1.6) * 1.8 : wallZ + 1.2 + Math.pow(R(), 1.3) * 4.5;
      if (!band && W3.fbm(x * 0.35 + 3, z * 0.35, 2) < 0.5) continue;
      if (list.some((q) => Math.hypot(q.x - x, q.z - z) < 0.09)) continue;
      addC(x, z);
    }
    const waxG = [candleGeo(1, 1)];
    const wax = plain('#eee6d8', 0.5, 0, { pbr: true, emissive: '#ffa860', emissiveIntensity: 0.16 });
    const mats = list.map((q) => M4(q.x, 0, q.z, R() * TAU, [q.r, q.glass ? q.h * 0.75 : q.h, q.r]));
    inst(world, waxG[0], wax, mats, { cast: false });
    // glass cups around the small lights
    const gl = list.filter((q) => q.glass);
    const cup = new T.CylinderGeometry(1.05, 0.95, 1, 14, 1, true);
    cup.translate(0, 0.5, 0);
    inst(world, cup, new T.MeshStandardMaterial({ color: '#a8a098', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false, envMap: env }), gl.map((q) => M4(q.x, 0, q.z, 0, [q.r * 1.25, q.h, q.r * 1.25])), { cast: false });
    const fl = list.map((q) => ({ x: q.x, y: (q.glass ? q.h * 0.75 : q.h) - 0.004, z: q.z, h: 0.03 + q.r * 0.5 }));
    flames(world, fl, { gain: 1 });
    // their reflections in the stone: mirrored, softer, stretched
    W3.particles(world, {
      count: fl.length,
      tex: 'glow',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const q = fl[i];
        const f = 0.8 + 0.2 * Math.sin(t * 9 + i * 1.3) * Math.sin(t * 4.1 + i);
        const cp = camPos(world);
        const dc = Math.hypot(q.x - cp.x, q.z - cp.z);
        out.x = q.x;
        out.y = -q.y - 0.05;
        out.z = q.z;
        out.w = 0.06;
        out.h = 0.2;
        out.r = 0.9 * f;
        out.g = 0.45 * f;
        out.b = 0.15 * f;
        out.a = 0.55 * sstep(1.2, 3.5, dc);
      },
    });
    glows(world, fl.filter((_, i) => i % 2 === 0).map((q, i) => ({ x: q.x, y: q.y + 0.03, z: q.z, s: 0.5, c: [0.55, 0.3, 0.12], a: 0.6, fl: 0.1 })));
    // the light the candles throw: a few warm point lights low over the drifts, raking the wall
    const Ls = [];
    for (let x = -16; x <= 16; x += 5.5) {
      const L = lamp(world, [x + (R() - 0.5), 0.35, wallZ + 0.9], '#ffae62', 0.95, 1.5, { range: 14 });
      Ls.push(L);
    }
    world.on((t) => Ls.forEach((L, i) => (L.intensity = 0.95 * 2.25 * (0.9 + 0.1 * Math.sin(t * 6.3 + i * 2) * Math.sin(t * 2.7 + i)))));
    // cool daylight from a slot in the ceiling, grazing down the wall of names
    for (const x of [-12, 0, 12]) {
      const sl = spot(world, [x, 9.5, wallZ + 1.4], [x + 1, 2.2, wallZ - 0.3], '#b8c8dc', 5.5, { angle: 0.62, pen: 0.95 });
      void sl;
    }
    beams(world, [-12, 0, 12].map((x) => ({ a: [x, 8.2, wallZ + 1.1], b: [x + 0.8, 0.5, wallZ + 0.1], r0: 1.2, r1: 3.2, amt: 0.05 })), { color: '#a8b8d0', fadeA: 0.05, fadeB: 0.5, noise: 0.6 });
    sunLight(world, [0.3, 1, 0.6], '#6a7890', 0.05, {});
    // haze drifting through the candle light
    W3.particles(world, {
      count: 60,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const life = 16;
        const ph = ((t * 0.6 + hh(i) * life) % life) / life;
        out.x = (hh(i * 3) - 0.5) * 30 + Math.sin(t * 0.1 + i) * 0.5;
        out.y = 0.4 + ph * 3;
        out.z = wallZ + 0.6 + hh(i * 5) * 5;
        out.w = out.h = 1.4 + ph * 2.5;
        out.r = 0.32;
        out.g = 0.2;
        out.b = 0.12;
        out.a = Math.sin(ph * Math.PI) * 0.1;
        out.rot = i + ph;
      },
    });
    camRig(world, [
      { p: [-7.5, 1.0, 5.6], l: [-2.5, 1.1, wallZ] },
      { p: [-2.5, 1.05, 5.4], l: [2.5, 1.15, wallZ] },
      { p: [2.5, 1.1, 5.2], l: [7.5, 1.2, wallZ] },
    ], { fov: 34, breath: 0.004 });
    world.grade = { sat: 0.5, contrast: 1.12, bloom: 0.85, thresh: 0.5, htint: [0.03, 0.012, -0.012], stint: [0, 0.004, 0.012], exposure: 1.05, scratch: 0.25 };
    return world;
  };

  /* ---- a fence of wooden poles and barbed wire with pine branches woven in (Operation Reinhard camps) */
  function screenFence(world, path, o = {}) {
    const R = W3.rng(o.seed || 7);
    const posts = [], wires = [], cards = [];
    const H = o.h || 3.0;
    for (let s = 0; s < path.length - 1; s++) {
      const [x0, z0] = path[s], [x1, z1] = path[s + 1];
      const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      let prev = null;
      for (let d = 0; d <= L + 0.01; d += o.gap || 3) {
        const x = x0 + dx * d + (R() - 0.5) * 0.1, z = z0 + dz * d;
        const y = world.height(x, z);
        posts.push(M4(x, y, z, R() * TAU, [1, 0.95 + R() * 0.12, 1], (R() - 0.5) * 0.04, (R() - 0.5) * 0.04));
        if (prev) {
          for (let h = 0.25; h < H; h += 0.36) wires.push([prev[0], prev[1] + h, prev[2]], [x, y + h, z]);
          // branches woven through the wire: cards along the span, dense low, thinning at the top
          const n = o.density || 7;
          for (let k = 0; k < n * 3; k++) {
            const u = R(), hh2 = Math.pow(R(), 0.8) * (H - 0.3) + 0.15;
            const px = lerp(prev[0], x, u), pz = lerp(prev[2], z, u), py = lerp(prev[1], y, u) + hh2;
            const a = Math.atan2(dz, dx);
            cards.push(cardAt(px + (R() - 0.5) * 0.25 * dz, py, pz - (R() - 0.5) * 0.25 * dx, 1.1 + R() * 0.8, (R() - 0.5) * 0.6, -a + (R() - 0.5) * 0.8, (R() - 0.5) * 3));
          }
        }
        prev = [x, y, z];
      }
    }
    inst(world, cy(0.09, 0.07, H + 0.2, 7), mat('barkGrey', { rep: [2, 1], rough: 0.95, color: o.postCol || '#9a8a78' }), posts, { cast: true });
    wireMesh(world, wires, { r: 0.004, col: '#3a3430' });
    if (cards.length) {
      const g = merge(cards);
      const nn = g.attributes.normal;
      for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * 0.5, 0.7, nn.getZ(i) * 0.5);
      cardTones(g, R, 0.55, 1.05);
      const m = mat(o.snow ? 'needlesSnow' : 'needles', { rep: 1, rough: 0.9, vc: true, alphaTest: 0.45, color: o.tint || '#c8c0a0' });
      add(world, g, m, { cast: true });
    }
  }
  /* ---- 'campForest': a railway spur ending among pines, the camouflaged fence, a tower
     v: thaw (Bełżec, March 1942) | fire (Treblinka, 2 August 1943) | autumn (Sobibor, October 1943) */
  B.campForest = (P) => {
    const v = P.v || 'thaw';
    const thaw = v === 'thaw', fire = v === 'fire', aut = v === 'autumn';
    const R = W3.rng(P.seed);
    const world = mkWorld({
      fov: 33,
      fog: fire ? '#5a4a44' : aut ? '#6a6660' : '#80868a',
      fogD: fire ? 0.012 : aut ? 0.017 : 0.016,
      hfD: fire ? 0.02 : aut ? 0.06 : 0.04,
      hfK: 0.35,
      sky: fire ? '#8a6a60' : aut ? '#8a8480' : '#a8b0b8',
      gnd: '#3a3228',
      hemi: fire ? 0.6 : aut ? 0.75 : 1.05,
    });
    const sunDir = fire ? [0.6, 0.12, -1] : aut ? [-0.7, 0.1, -1] : [0.3, 0.45, -0.8];
    if (fire) sky(world, { zen: '#262028', hor: '#6a4034', sunDir, sunCol: '#ff9050', glow: 0.8, cLit: '#8a5a48', cDark: '#3a2c30', cov: 0.6, seed: 21, haze: 0.14, glowDir: [0, 0, -1], glowCol: '#a03a14', glowPow: 5 });
    else if (aut) sky(world, { zen: '#3a4048', hor: '#9a7a64', sunDir, sunCol: '#e08850', glow: 0.8, cLit: '#8a7064', cDark: '#44424a', cov: 0.7, seed: 22, haze: 0.14 });
    else sky(world, { zen: '#56606a', hor: '#9aa0a4', cLit: '#9aa2a8', cDark: '#646c74', cov: 0.9, seed: 23, haze: 0.2 });
    if (fire) {
      sunLight(world, sunDir, '#ff9a5a', 1.2, { shadow: true, extent: 40, at: [2, 0, -18] });
      fogGlow(world, [0.05, 0.08, -1], '#8a3010', 5);
    } else if (aut) {
      sunLight(world, sunDir, '#ffb070', 1.4, { shadow: true, extent: 40, at: [2, 0, -18] });
      fogGlow(world, sunDir, '#6a4428', 6);
    } else {
      sunLight(world, sunDir, '#d8dde4', 0.8, { shadow: true, extent: 36, at: [2, 0, -14], map: 1024 });
      fogGlow(world, sunDir, '#2a2e30', 3);
    }
    const env = envMap('cf' + v, '#5a6068', '#9a9c9c', '#3a342c');
    const hgt = (x, z) => (W3.fbm(x * 0.025, z * 0.025, 3) - 0.5) * 1.4 * sstep(4, 16, Math.abs(x - 1.5)) + (W3.fbm(x * 0.2, z * 0.2, 2) - 0.5) * 0.12;
    terrain(world, {
      w: 320, d: 320, cz: -110, nx: 140, nz: 140, h: hgt,
      mat: mat(aut ? 'forestFloor' : fire ? 'dryGround' : 'mud', { rep: 1 / 3, vc: true, rough: 0.95, bump: 1.3 }),
      col: (x, z) => {
        const n = W3.fbm(x * 0.05 + 11, z * 0.05, 3);
        const k = 0.75 + n * 0.45;
        return [k, k * 0.97, k * 0.92];
      },
    });
    if (thaw) {
      const list = [];
      for (let i = 0; i < 70; i++) {
        const x = (R() - 0.5) * 90, z = 4 - R() * 90;
        if (Math.abs(x - 1.5) < 3.2) continue;
        list.push([x, z, 0.7 + R() * 3, 500 + i, 1 + R() * 0.8]);
      }
      patches(world, list, mat('snow', { rep: 0.4, rough: 0.8, color: '#c8ccd0', vc: true }), { thick: 0.06, edge: '#5a5046', soft: 0.6 });
    }
    // the spur: from behind the camera into the trees, ending at a buffer stop
    const trk = track(world, [[1.5, 30], [1.5, -10], [1.2, -46]], { env, seed: 7, ground: hgt, ballastCol: '#a8a098' });
    const endZ = -45;
    const buf = merge([bx(2.8, 0.35, 0.35, 1.2, 0.95, endZ + 0.6), bx(0.3, 1.0, 0.3, 0.35, 0.5, endZ + 0.4), bx(0.3, 1.0, 0.3, 2.05, 0.5, endZ + 0.4), bx(3.2, 0.9, 1.6, 1.2, 0.45, endZ - 0.6)]);
    add(world, buf, mat('planks', { rep: 1, rough: 0.95, color: '#8a7a68' }));
    // the camouflaged fence alongside the track and across its end
    screenFence(world, [[5.5, 26], [5.5, -52], [-8, -52]], { seed: 3, h: 3, density: 8, snow: false, tint: aut ? '#c8b890' : fire ? '#b8a888' : '#b8b8a0' });
    screenFence(world, [[9, 26], [9, -58]], { seed: 4, h: 3, density: 5 });
    // a wooden watchtower behind the fence
    const tw = towerGroup({ h: 7.5, col: '#7a6a58', cw: 3, roofH: 1.4 });
    tw.position.set(12, hgt(12, -24), -24);
    tw.rotation.y = 0.2;
    world.scene.add(tw);
    // the forest
    const keys = [
      { p: [0.4, 1.35, 16], l: [3.5, 2.4, -40] },
      { p: [0.9, 1.42, 9], l: [3.8, 2.5, -40] },
    ];
    const reject = (x, z) => (x > -4 && x < 10 && z > -60) || (x > 9 && x < 26 && z > -50 && z < 0);
    forestPlant(world, R, {
      keys, fov: 33, maxD: 110, near: 30, x0: -90, x1: 100, z0: -150, z1: 30, step: 5.2, reject,
      spec: [
        { sp: 'pine', share: aut ? 0.8 : 0.9, o: { h: 22, upper: '#b87848' } },
        { sp: 'birch', share: aut ? 0.2 : 0.1, o: { h: 14, leaf: aut ? 'leafBirchAutumn' : fire ? 'leafSummer' : 'twigs', sparse: !aut && !fire, card: 1.8 } },
      ],
    });
    if (fire) {
      // the camp burning beyond the trees: smoke columns lit from below, a red sky, sparks
      smokeCols(world, [
        { x: 30, y: 8, z: -80, size: 14, rise: 90, life: 22, dark: 0.08, lit: 1.2, alpha: 0.9, spread: 3.2, topLit: 0.25 },
        { x: 55, y: 8, z: -95, size: 12, rise: 80, life: 20, dark: 0.08, lit: 1.1, alpha: 0.88, spread: 3, topLit: 0.25 },
        { x: 8, y: 8, z: -100, size: 10, rise: 70, life: 18, dark: 0.08, lit: 1.0, alpha: 0.85, spread: 2.8, topLit: 0.25 },
      ], { per: 40, wind: [2.2, 0, -0.4], lit: '#ff5a1a', top: '#5a4644' });
      glows(world, [{ x: 30, y: 4, z: -80, s: 60, c: [1.3, 0.35, 0.08], a: 0.45 }, { x: 55, y: 4, z: -95, s: 50, c: [1.3, 0.35, 0.08], a: 0.4 }, { x: 10, y: 4, z: -100, s: 40, c: [1.2, 0.35, 0.08], a: 0.35 }]);
      embers(world, { area: [10, 60, -100, -70], y: 10, rise: 30, count: 200, size: 0.25, wind: 1.5 });
      const fl = lamp(world, [30, 12, -70], '#ff6a28', 0.6, 60);
      world.on((t) => (fl.intensity = 0.6 * 3600 * (0.85 + 0.15 * Math.sin(t * 5) * Math.sin(t * 2.3))));
    }
    mist(world, { area: [-50, 60, -110, 10], y: 0.2, dy: 1.6, size: 12, color: fire ? '#6a5048' : aut ? '#9a8c7c' : '#9aa0a4', alpha: 0.18, count: 50, drift: [0.25, 0], ground: hgt, near: 6 });
    camRig(world, keys, { fov: 33 });
    world.grade = fire ? { sat: 0.46, contrast: 1.16, htint: [0.045, 0.012, -0.012], stint: [0.004, 0.002, 0.016] } : aut ? { sat: 0.36, contrast: 1.13, htint: [0.035, 0.016, -0.004] } : { sat: 0.24, contrast: 1.1, stint: [0, 0.008, 0.022] };
    return world;
  };

  /* ---- signs and painted patterns */
  function signTex(lines, o = {}) {
    const Wd = o.w || 1024, Hd = o.h || 384;
    const c = cv(Wd, Hd), g = c.getContext('2d');
    g.fillStyle = o.bg || '#e2dccb';
    g.fillRect(0, 0, Wd, Hd);
    g.strokeStyle = o.fg || '#141210';
    g.lineWidth = 10;
    g.strokeRect(14, 14, Wd - 28, Hd - 28);
    g.fillStyle = o.fg || '#141210';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((L, i) => {
      let fs = L.size || 110;
      g.font = `${L.weight || 700} ${fs}px ${L.font || '"Source Sans 3", Arial, sans-serif'}`;
      while (g.measureText(L.text).width > Wd - 90 && fs > 20) {
        fs -= 4;
        g.font = `${L.weight || 700} ${fs}px ${L.font || '"Source Sans 3", Arial, sans-serif'}`;
      }
      g.fillText(L.text, Wd / 2, (Hd * (i + 0.5)) / n + (L.dy || 0));
    });
    const R = W3.rng(lines[0].text.length * 13);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(60,50,36,${R() * 0.18})`;
      g.fillRect(R() * Wd, R() * Hd, 1 + R() * 5, 1 + R() * 3);
    }
    for (let i = 0; i < 8; i++) blob(g, Wd, R() * Wd, R() * Hd, 20 + R() * 80, `rgba(90,70,40,${0.06 + R() * 0.1})`, Hd);
    const t = ownTex(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function chevronTex() {
    // German sentry box paint: diagonal black-white-red bands
    const c = cv(256), g = c.getContext('2d');
    const cols = ['#161412', '#d8d2c4', '#8a1a14', '#d8d2c4'];
    for (let i = -8; i < 16; i++) {
      g.fillStyle = cols[((i % 4) + 4) % 4];
      g.beginPath();
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32 + 32, 0);
      g.lineTo(i * 32 + 32 + 256, 256);
      g.lineTo(i * 32 + 256, 256);
      g.fill();
    }
    const R = W3.rng(5);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(40,30,20,${R() * 0.2})`;
      g.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 2);
    }
    const t = ownTex(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  /* ---- a Warsaw street cut by the ghetto wall: brick, glass on top, a gate, a sentry box, the sign */
  function ghettoWallAcross(world, z, halfW, o = {}) {
    const H = 3.1;
    const brick = mat('brick', { rep: 0.5, rough: 0.95, bump: 1.6, color: o.brickCol || '#d4bcac' });
    const gw = 4.4, gh = 2.9;
    const p = panel(halfW * 2, H, { depth: 0.38, holes: [{ x: halfW - gw / 2 - 0.9, y: 0.02, w: gw, h: gh }] });
    p.translate(-halfW, 0, z);
    add(world, p, brick);
    add(world, bx(halfW * 2 + 0.1, 0.12, 0.5, 0, H + 0.06, z + 0.19), mat('concrete', { rep: 1, rough: 0.9, color: '#9a968e' }));
    // broken glass set in the mortar cap
    const shard = new T.ConeGeometry(0.035, 0.12, 3);
    const sl = [];
    const R = W3.rng(o.seed || 3);
    for (let x = -halfW; x < halfW; x += 0.07) sl.push(M4(x + (R() - 0.5) * 0.04, H + 0.16, z + 0.19 + (R() - 0.5) * 0.3, R() * TAU, [0.6 + R() * 0.8, 0.5 + R() * 0.9, 0.3], (R() - 0.5) * 0.6, (R() - 0.5) * 0.6));
    inst(world, shard, new T.MeshStandardMaterial({ color: '#8a9a8a', roughness: 0.05, metalness: 0.3, envMap: o.env || null, envMapIntensity: 1.4 }), sl, { cast: false });
    // the gate: two plank leaves in an iron frame
    const gx = -0.9;
    const leaf = mat('boards', { rep: 0.6, rough: 0.9, color: '#a89480' });
    const iron = plain('#1e1c1a', 0.6, 0.5, { pbr: true });
    const open = o.open || 0;
    for (const s of [-1, 1]) {
      const lg = new T.Group();
      add(null, bx(gw / 2 - 0.04, gh - 0.1, 0.07, (-s * gw) / 4, gh / 2, 0), leaf, { parent: lg });
      const fr = merge([bx(gw / 2, 0.08, 0.09, (-s * gw) / 4, 0.25, 0.01), bx(gw / 2, 0.08, 0.09, (-s * gw) / 4, gh - 0.35, 0.01), cyAB([0, 0.3, 0.05], [(-s * gw) / 2 * 0.95, gh - 0.4, 0.05], 0.03, 0.03, 4)]);
      add(null, fr, iron, { parent: lg });
      lg.position.set(gx + (s * gw) / 2, 0, z + 0.1);
      lg.rotation.y = s * open * (s > 0 ? 1 : 0.7);
      world.scene.add(lg);
    }
    // the sign beside the gate
    const tex = signTex([{ text: 'SEUCHENSPERRGEBIET', size: 116 }, { text: 'Nur Durchfahrt gestattet', size: 74, weight: 600 }], { w: 1024, h: 340 });
    const sg = new T.Mesh(new T.PlaneGeometry(1.9, 0.63), new T.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    // (the wall's street face is at z + 0.38)
    sg.position.set(gx + gw / 2 + 1.5, 2.1, z + 0.425);
    world.scene.add(sg);
    add(world, bx(2.0, 0.72, 0.03, gx + gw / 2 + 1.5, 2.1, z + 0.395), plain('#2a2420', 0.8));
    // the sentry box on the pavement side
    const sb = new T.Group();
    const cm = new T.MeshStandardMaterial({ map: chevronTex(), roughness: 0.8 });
    const box = panel(1.1, 2.3, { depth: 0.05, holes: [{ x: 0.2, y: 0.05, w: 0.7, h: 1.95 }] });
    box.translate(-0.55, 0, 0.5);
    add(null, box, cm, { parent: sb });
    for (const s of [-1, 1]) add(null, bx(0.05, 2.3, 1.0, s * 0.55, 1.15, 0), cm, { parent: sb });
    add(null, bx(1.1, 2.3, 0.05, 0, 1.15, -0.5), cm, { parent: sb });
    const rf = gableRoof(1.2, 1.2, 0.35, 0.12, 0.06);
    rf.translate(0, 2.3, 0);
    add(null, rf, plain('#2a2826', 0.8), { parent: sb });
    add(null, bx(1.0, 2.2, 0.9, 0, 1.1, 0), new T.MeshBasicMaterial({ color: '#0a0908', side: T.BackSide }), { parent: sb, cast: false });
    sb.position.set(gx + gw / 2 + 3.4, 0.16, z + 1.3);
    sb.rotation.y = -0.3;
    world.scene.add(sb);
    return { gateX: gx, H };
  }
  /* ---- 'ghettoWall': Warsaw, the wall across a street — v: day (12 October 1940) | night (15 November 1940) */
  B.ghettoWall = (P) => {
    const night = P.v === 'night';
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, fog: night ? '#141820' : '#8a8e90', fogD: night ? 0.022 : 0.012, hfD: night ? 0.02 : 0.01, hfK: 0.3, sky: night ? '#3a4458' : '#b0b6bc', gnd: night ? '#141210' : '#4a4640', hemi: night ? 0.18 : 1.1 });
    if (night) sky(world, { zen: '#06080e', hor: '#1c222c', cLit: '#1e242e', cDark: '#0a0c12', cov: 0.8, seed: 31, haze: 0.2, moon: 0.4, moonDir: [0.4, 0.5, -1] });
    else sky(world, { zen: '#5a626c', hor: '#9a9ea2', cLit: '#9ea4aa', cDark: '#666e76', cov: 0.95, seed: 32, haze: 0.2 });
    if (night) {
      sunLight(world, [0.4, 0.6, -0.6], '#7a8aa8', 0.12, {});
    } else {
      // an overcast autumn day: soft light from the open sky behind us, down the street onto the wall
      sunLight(world, [0.12, 0.8, 0.6], '#dfe2e6', 1.5, { shadow: true, extent: 40, at: [0, 0, -20] });
    }
    const env = envMap('gw' + (night ? 'n' : 'd'), night ? '#0a0c10' : '#8a9096', night ? '#1a1e26' : '#b0b4b8', night ? '#050505' : '#3a3834', night ? [[60, 60, 10, 'rgba(255,190,110,0.8)'], [190, 62, 8, 'rgba(255,190,110,0.7)']] : null);
    const S = S3();
    const M = S.materials({});
    M.glass.envMap = env;
    const st = S.street(world, M, { city: 'warsaw', style: 'tenement', seed: 41, width: 9, walk: 3, tram: 'double', z0: 22, z1: -110, lamps: true, lampsOn: night, lit: night ? 0.04 : 0, shopRate: 0.35, wet: night, night, lampGap: 20 });
    void st;
    const wallZ = -26;
    ghettoWallAcross(world, wallZ, 7.6, { env, open: night ? 0 : 0.45, seed: 5 });
    if (night) {
      S.lampLights(world, st.lamps, [0, 2, 0], { count: 6, power: 45, glow: 0.7 });
      // a bracket lamp over the gate lights the sign
      const gl = lamp(world, [0.4, 3.9, wallZ + 1.2], '#ffd8a0', 0.9, 2.2);
      void gl;
      glows(world, [{ x: 0.4, y: 3.8, z: wallZ + 0.9, s: 1.2, c: [1.4, 1.1, 0.7], a: 0.8 }]);
      add(world, merge([bx(0.05, 0.05, 0.9, 0.4, 3.95, wallZ + 0.6), toNI(new T.ConeGeometry(0.18, 0.14, 10, 1, true).translate(0.4, 3.9, wallZ + 1.05))]), plain('#1a1a1a', 0.6, 0.4, { pbr: true, side: T.DoubleSide }));
      // reflections of the lamps in the wet setts
      const refl = [];
      for (const l of st.lamps) if (l.z > wallZ - 2 && l.z < 20) refl.push({ x: l.x * 0.85, y: 0.02, z: l.z + 2.5, s: 1.6, c: [0.5, 0.36, 0.2], a: 0.5 });
      glows(world, refl);
      rainfall(world, { count: 900, box: 14, speed: 6, alpha: 0.18, color: '#8a94a4', len: 0.35 });
    } else {
      // fallen leaves along the kerbs
      blowing(world, { count: 60, area: [-7, 7, wallZ + 2, 14], w: 0.09, h: 0.07, wind: [0.4, 0.1], lift: 0.15, mat: plain('#7a5a3a', 0.9, 0, { side: T.DoubleSide }), colors: ['#8a6a3a', '#6a4a2a', '#9a7a44', '#5a4a32'] });
      mist(world, { area: [-8, 8, -110, wallZ - 2], y: 0.5, dy: 4, size: 12, color: '#a0a4a6', alpha: 0.12, count: 20, drift: [0.2, 0], near: 8 });
    }
    camRig(world, night
      ? [{ p: [-2.4, 1.7, -4], l: [1.2, 1.9, wallZ] }, { p: [-1.8, 1.72, -10], l: [1.2, 2.0, wallZ] }]
      : [{ p: [2.4, 1.72, -3], l: [0.2, 2.5, wallZ - 14] }, { p: [1.8, 1.74, -9.5], l: [0.3, 2.6, wallZ - 14] }], { fov: 34 });
    world.grade = night ? { sat: 0.34, contrast: 1.14, htint: [0.04, 0.02, -0.01], stint: [0, 0.008, 0.028], exposure: 1.1 } : { sat: 0.28, contrast: 1.12, stint: [0, 0.006, 0.02] };
    return world;
  };
  /* ---- 'ghettoStreet': a narrow ghetto lane — v: vilna (January 1942, night, snow) | lodz (September 1942)
     | empty (June 1943, open doors, papers blowing) */
  B.ghettoStreet = (P) => {
    const v = P.v || 'empty';
    const vil = v === 'vilna', lodz = v === 'lodz', emp = v === 'empty';
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, fog: vil ? '#2a303c' : lodz ? '#8a8c8c' : '#8e8a80', fogD: vil ? 0.028 : lodz ? 0.018 : 0.013, hfD: vil ? 0.02 : 0.012, hfK: 0.3, sky: vil ? '#6a7890' : lodz ? '#c0c4c8' : '#c8c8c0', gnd: vil ? '#5a6068' : '#6a6458', hemi: vil ? 0.75 : lodz ? 1.55 : 1.0 });
    if (vil) sky(world, { zen: '#0a0c12', hor: '#262c36', cLit: '#2a3038', cDark: '#12151a', cov: 0.9, seed: 33, haze: 0.25 });
    else if (lodz) sky(world, { zen: '#5c646c', hor: '#9aa0a4', cLit: '#a0a6aa', cDark: '#6a7278', cov: 0.95, seed: 34, haze: 0.2 });
    else sky(world, { zen: '#5e6a78', hor: '#aaa69a', sunDir: [0.6, 0.6, -0.5], sunCol: '#fff0d8', glow: 0.45, cLit: '#c8c4b8', cDark: '#8a8a84', cov: 0.4, seed: 35, haze: 0.2 });
    if (vil) sunLight(world, [0.2, 0.7, -0.5], '#7a8aa8', 0.35, {});
    else if (lodz) sunLight(world, [0.3, 0.8, -0.3], '#d8dce0', 0.7, { shadow: true, extent: 36, at: [0, 0, -16], map: 1024 });
    else sunLight(world, [0.6, 0.6, -0.5], '#fff0dc', 2.4, { shadow: true, extent: 40, at: [0, 0, -16] });
    const env = envMap('gs' + v, vil ? '#0a0c10' : '#8a9096', vil ? '#1a1e26' : '#b8b8b4', vil ? '#050505' : '#3a3834');
    const S = S3();
    const M = S.materials({});
    M.glass.envMap = env;
    let lanes;
    if (vil || emp) {
      lanes = S.street(world, M, { city: 'warsaw', style: vil ? 'plaster' : 'tenement', seed: vil ? 51 : 52, width: vil ? 4.6 : 7, walk: vil ? 0.9 : 2.2, z0: 18, z1: -90, lamps: !vil, lampsOn: false, lit: 0, shopRate: emp ? 0.35 : 0.1, brokenShops: emp, lampGap: 22, wet: vil });
    } else {
      // Łódź, Bałuty: wooden houses and plastered brick, a cobbled lane
      const hm = [houseMats({ wall: 'logs', wallCol: '#d8c8b4', roofTex: 'shingles', roofCol: '#a89888' }), houseMats({ wall: 'plasterOld', wallCol: '#e0d4c0', roofTex: 'tin', roofCol: '#9aa0a0' }), houseMats({ wall: 'boards', wallCol: '#c8baa8', roofTex: 'tin', roofCol: '#8a9090' })];
      for (const s of [-1, 1]) {
        let z = 16;
        let i = 0;
        while (z > -90) {
          const w = 7 + R() * 5, d = 8 + R() * 3, h = 3.2 + (i % 3 === 1 ? 3 : 0) + R() * 0.6;
          const Mh = hm[(i + (s > 0 ? 1 : 0)) % 3];
          const wins = [];
          for (let k = 0; k < Math.floor(w / 2.2); k++) wins.push({ side: 'front', x: 1 + k * 2.2, y: 1.1, w: 0.9, h: 1.25, shut: R() < 0.4 ? 'open' : false });
          if (h > 5) for (let k = 0; k < Math.floor(w / 2.2); k++) wins.push({ side: 'front', x: 1 + k * 2.2, y: 4.1, w: 0.9, h: 1.2 });
          const hs = house({ M: Mh, w, d, h, roof: 'gable', pitch: 0.75, seed: 60 + i * 2 + (s > 0 ? 1 : 0), win: wins, door: { side: 'front', x: w - 1.6, w: 1.0, h: 2.1, open: R() < 0.5 ? 1.2 : 0 }, shutCol: '#4a5446' });
          hs.position.set(s * (4.8 + d / 2), 0, z - w / 2);
          hs.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
          world.scene.add(hs);
          z -= w + 0.4 + (R() < 0.2 ? 3 : 0);
          i++;
        }
      }
      const road = new T.PlaneGeometry(9.6, 140).rotateX(-Math.PI / 2).translate(0, 0.01, -35);
      const uv = road.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9.6, uv.getY(i) * 140);
      add(world, road, S.surfMat('setts', 0.5, { bump: 1.6, mat: { color: '#a8a49c', roughness: 0.85 } }), { cast: false });
      terrain(world, { w: 400, d: 400, cz: -100, nx: 20, nz: 20, mat: mat('dirt', { rep: 1 / 3, rough: 0.95 }) });
    }
    if (vil) {
      // snow on the lane, the buttress arches of the old town, one lit window, a door ajar
      const sn = new T.PlaneGeometry(6.6, 140, 30, 200).rotateX(-Math.PI / 2);
      const sp = sn.attributes.position;
      for (let i = 0; i < sp.count; i++) sp.setY(i, 0.12 + (W3.fbm(sp.getX(i) * 0.8, sp.getZ(i) * 0.4, 3) - 0.5) * 0.12 + Math.pow(Math.abs(sp.getX(i)) / 3.3, 3) * 0.2);
      sn.translate(0, 0, -35);
      sn.computeVertexNormals();
      const su = sn.attributes.uv;
      for (let i = 0; i < su.count; i++) su.setXY(i, sp.getX(i), -sp.getZ(i));
      add(world, sn, mat('snow', { rep: 0.3, rough: 0.8, bump: 0.8 }), { cast: false });
      const archM = mat('plasterOld', { rep: 0.3, rough: 0.92, color: '#b8b0a4' });
      for (const az of [-22, -52]) {
        const a = panel(6.4, 7.5, { depth: 1.2, holes: [{ x: 0.3, y: 0.1, w: 5.8, h: 5.4, arch: true }] });
        a.translate(-3.2, 0, az);
        add(world, a, archM);
      }
      // the lit window (second floor, left side) and the door ajar across the lane
      const wz = -9.5;
      add(world, new T.PlaneGeometry(0.95, 1.5).rotateY(Math.PI / 2).translate(-3.18, 5.4, wz), new T.MeshBasicMaterial({ color: new T.Color('#ffb868').multiplyScalar(1.3) }), { cast: false });
      lamp(world, [-2.2, 5.3, wz], '#ffb060', 0.9, 1.5);
      glows(world, [{ x: -2.9, y: 5.4, z: wz, s: 2.6, c: [0.9, 0.55, 0.25], a: 0.35 }]);
      const dz = -15;
      add(world, new T.PlaneGeometry(1.1, 2.2).rotateY(-Math.PI / 2).translate(3.4, 1.22, dz), new T.MeshBasicMaterial({ color: new T.Color('#ffa850').multiplyScalar(1.1) }), { cast: false });
      const door = add(world, bx(0.06, 2.15, 1.05, 0, 1.2, 0.52), mat('boards', { rep: 1, color: '#6a5444' }), { pos: [3.3, 0, dz - 0.55] });
      door.rotation.y = 0.9;
      const dl = lamp(world, [2.6, 1.3, dz], '#ffa048', 1.2, 1.6);
      void dl;
      glows(world, [{ x: 3.1, y: 1.3, z: dz, s: 2.4, c: [0.9, 0.5, 0.2], a: 0.3 }]);
      snowfall(world, { count: 2600, box: 16, height: 14, speed: 0.8, size: 0.028, color: '#b8c0cc', alpha: 0.8, wind: [0.3, -0.1] });
    }
    const PM = propMats();
    void PM;
    if (lodz) {
      const pr = pram({ col: '#20242a' });
      pr.position.set(0.6, 0.02, -6);
      pr.rotation.y = 0.5;
      world.scene.add(pr);
      aoDecal(world, 0.6, -6, 1.6, 1.2, { a: 0.5, rot: 0.5 });
      props(world, bundle({ col: '#9a8a78', seed: 5, tex: 'clothCheck' }), [[-1.8, 0.01, -3.5, 0.4], [2.6, 0.01, -12, 1.2, 0.8], [-0.4, 0.01, -18, 2]]);
      props(world, suitcase({ lie: true, col: '#7a5a40' }), [[1.6, 0.01, -2.2, 0.8], [-2.8, 0.01, -9, 2.2, 0.9]]);
      props(world, coat({ col: '#5a5550', seed: 3 }), [[-1.2, 0.012, -1.2, 0.3], [2.2, 0.012, -15, 1.9]]);
      const chair = merge([bx(0.42, 0.04, 0.42, 0, 0.45, 0), bx(0.04, 0.45, 0.04, -0.19, 0.225, -0.19), bx(0.04, 0.45, 0.04, 0.19, 0.225, -0.19), bx(0.04, 0.45, 0.04, -0.19, 0.225, 0.19), bx(0.04, 0.9, 0.04, 0.19, 0.45, 0.19), bx(0.04, 0.9, 0.04, -0.19, 0.45, 0.19), bx(0.42, 0.3, 0.03, 0, 0.75, 0.19)]);
      const ch = add(world, chair, mat('woodDark', { rep: 2, rough: 0.7, color: '#8a6a50' }), { pos: [-2.6, 0.01, -13] });
      ch.rotation.set(0, 0.6, Math.PI / 2 - 0.1);
      ch.position.y = 0.22;
      blowing(world, { count: 18, area: [-3.5, 3.5, -25, 4], wind: [0.3, 0.2], lift: 0.1, mat: mat('paperSheet', { rep: 1, rough: 0.9, side: T.DoubleSide }) });
    }
    if (emp) {
      blowing(world, { count: 46, area: [-4, 4, -30, 8], wind: [1.2, 0.35], lift: 0.5, mat: mat('paperSheet', { rep: 1, rough: 0.9, side: T.DoubleSide }) });
      props(world, suitcase({ lie: true, col: '#5a4030' }), [[1.2, 0.01, -4, 0.5]]);
      props(world, coat({ col: '#4a4038', seed: 7 }), [[-1.6, 0.012, -9, 2.2]]);
      motes(world, { box: [-4, 4, 0.3, 6, -20, 10], count: 300, size: 0.008, gain: 1.1, color: '#fff0d8' });
    }
    const keys = vil
      ? [{ p: [0.3, 1.65, 8], l: [-0.2, 2.6, -30] }, { p: [0.1, 1.7, 2], l: [-0.1, 2.7, -30] }]
      : lodz
        ? [{ p: [-1.6, 1.3, 5], l: [0.8, 0.6, -10] }, { p: [-1.2, 1.4, 1.5], l: [0.8, 0.8, -12] }]
        : [{ p: [1.4, 1.6, 9], l: [-0.6, 2.2, -30] }, { p: [1.0, 1.64, 2.5], l: [-0.6, 2.3, -30] }];
    camRig(world, keys, { fov: 34 });
    world.grade = vil ? { sat: 0.36, contrast: 1.14, htint: [0.04, 0.02, -0.01], stint: [0, 0.008, 0.03], exposure: 1.12 } : lodz ? { sat: 0.26, contrast: 1.1, stint: [0, 0.006, 0.02] } : { sat: 0.32, contrast: 1.12, htint: [0.03, 0.02, 0.0] };
    return world;
  };
  TDEF.paperSheet = () => {
    // a sheet of printed paper (the order, a list), luminance with faint text lines
    const S = 256, R = W3.rng(151);
    const c = cv(S), g = c.getContext('2d');
    g.fillStyle = '#e4dccb';
    g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(40,34,26,0.55)';
    for (let y = 30; y < S - 20; y += 9) {
      const w = 60 + R() * 150;
      g.fillRect(24, y, w, 2);
    }
    g.fillRect(24, 14, 120, 5);
    for (let i = 0; i < 6; i++) blob(g, S, R() * S, R() * S, 20 + R() * 60, 'rgba(150,120,70,0.12)');
    return { c };
  };

  /* a row of gable-fronted houses along a street running along z; side: -1 left (x<0) or 1 right */
  function houseRow(world, side, o) {
    const R = W3.rng(o.seed || 1);
    let z = o.z0;
    let i = 0;
    const out = [];
    while (z > o.z1) {
      const spec = o.pick(i, R);
      const gw = spec.w, dep = spec.d;
      const win = [];
      const face = side < 0 ? 'right' : 'left';
      const withDoor = spec.door !== false;
      const span = withDoor ? gw - 1.8 : gw;
      const n = Math.max(1, Math.floor((span - 0.6) / 1.9));
      // door at the right end of the street front as seen from the street
      const doorX = side < 0 ? 0.55 : gw - 1.55;
      const off = side < 0 && withDoor ? 1.8 : 0;
      for (let k = 0; k < n; k++) win.push({ side: face, x: off + (span - (n - 1) * 1.9) / 2 + k * 1.9 - 0.45, y: spec.sill || 1.0, w: 0.9, h: spec.wh || 1.2, shut: spec.shut ? (R() < 0.5 ? 'open' : 'closed') : false });
      if (spec.upper) for (let k = 0; k < n; k++) win.push({ side: face, x: off + (span - (n - 1) * 1.9) / 2 + k * 1.9 - 0.45, y: spec.h - 1.9 + 3, w: 0.8, h: 1.1 });
      const hs = house({ M: spec.M, w: dep, d: gw, h: spec.h, roof: spec.roof || 'gable', pitch: spec.pitch || 1.0, seed: (o.seed || 1) * 31 + i, win, door: withDoor ? { side: face, x: doorX, w: 1.0, h: 2.05, open: spec.open || 0, light: false } : null, shutCol: spec.shutCol || '#4a5446', frameCol: spec.frameCol, chimney: [dep * 0.15, 0], ov: spec.ov });
      const x = side * (o.half + dep / 2 + (spec.setback || 0));
      hs.position.set(x, world.height(x, z - gw / 2), z - gw / 2);
      world.scene.add(hs);
      out.push({ x, z: z - gw / 2, w: dep, d: gw });
      z -= gw + (spec.gap == null ? 1.5 + R() * 2.5 : spec.gap);
      i++;
    }
    return out;
  }
  /* ---- 'town': a small town in the East — v: dawn (late June 1941) | barn (Jedwabne, 10 July 1941) */
  B.town = (P) => {
    const barn = P.v === 'barn';
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 33, near: 0.05, fog: barn ? '#8e8e88' : '#8a7c6c', fogD: barn ? 0.0095 : 0.0085, hfD: barn ? 0.012 : 0.03, hfK: 0.3, sky: barn ? '#b8bcbc' : '#b0a8a8', gnd: '#4a4034', hemi: barn ? 1.25 : 1.05 });
    const sunDir = barn ? [0.3, 0.8, -0.4] : [0.86, 0.16, -0.48];
    if (barn) sky(world, { zen: '#5e666c', hor: '#a4a6a4', cLit: '#b0b2b0', cDark: '#70767a', cov: 0.95, seed: 41, haze: 0.2 });
    else sky(world, { zen: '#40506a', hor: '#b09078', sunDir, sunCol: '#ffb070', glow: 0.8, disc: 0.3, cLit: '#c8a08a', cDark: '#56505a', cov: 0.45, seed: 42, haze: 0.12 });
    if (barn) sunLight(world, sunDir, '#e4e6e8', 0.8, { shadow: true, extent: 40, at: [0, 0, -18], map: 1024 });
    else {
      sunLight(world, sunDir, '#ffc890', 3.2, { shadow: true, extent: 44, at: [0, 0, -18] });
      fogGlow(world, sunDir, '#7a5030', 5);
    }
    const env = envMap('town' + P.v, '#6a7280', '#b8a898', '#3a3228');
    const half = 5.2;
    const hgt = (x, z) => (W3.fbm(x * 0.02, z * 0.02, 3) - 0.5) * 1.2 * sstep(8, 30, Math.abs(x));
    terrain(world, { w: 600, d: 600, cz: -150, nx: 120, nz: 120, h: hgt, mat: mat('grassGround', { rep: 1 / 3, vc: true, rough: 0.95, color: '#c8c0a8' }), col: (x, z) => { const k = 0.75 + W3.fbm(x * 0.05, z * 0.05, 3) * 0.45; return [k, k * 0.97, k * 0.9]; } });
    // cobbled street with earth verges
    const S = S3();
    const road = new T.PlaneGeometry(half * 2 - 1, 150, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.02, -50);
    const ru = road.attributes.uv;
    for (let i = 0; i < ru.count; i++) ru.setXY(i, ru.getX(i) * (half * 2 - 1), ru.getY(i) * 150);
    add(world, road, S.surfMat('setts', 0.5, { bump: 1.8, mat: { color: '#b0aa9c', roughness: 0.85 } }), { cast: false });
    // houses: timber with shingle or tin roofs, a few plastered brick
    const mw = [houseMats({ wall: 'logs', wallCol: '#c8b8a0', roofTex: 'shingles', roofCol: '#a89c8c' }), houseMats({ wall: 'boards', wallCol: '#b8aa98', roofTex: 'tin', roofCol: '#a0a6a4' }), houseMats({ wall: 'plasterOld', wallCol: '#d8ccb4', roofTex: 'tiles', roofCol: '#c0a898' }), houseMats({ wall: 'logs', wallCol: '#a89880', roofTex: 'shingles', roofCol: '#8a8074' })];
    const pick = (i, r) => {
      const k = Math.floor(r() * 4);
      const brick = k === 2;
      return { M: mw[k], w: 7 + r() * 3, d: 9 + r() * 4, h: brick ? 5.8 : 3.1, pitch: brick ? 0.55 : 1.05, shut: !brick, upper: brick, open: r() < 0.35 ? 1.3 : 0, shutCol: ['#4a5446', '#5a4a3a', '#3a4a5a'][Math.floor(r() * 3)] };
    };
    houseRow(world, -1, { z0: 14, z1: -95, half, seed: 3, pick });
    houseRow(world, 1, { z0: 12, z1: -95, half, seed: 4, pick });
    // the church across the market square
    const ch = church({ M: houseMats({ wall: 'brick', wallCol: '#c8a898', roofTex: 'tin', roofCol: '#7a8484' }), spire: 12 });
    ch.position.set(-4, 0, -118);
    ch.rotation.y = Math.PI / 2 + 0.2;
    world.scene.add(ch);
    // fences and a well sweep? keep: picket fences in the gaps
    // what was left in the street: a bundle, a child's shoe, a cap
    const shoeG = shoe({ col: '#9a7454' });
    shoeG.position.set(0.55, 0.02, 4.2);
    shoeG.rotation.set(0, 2.4, 0.18);
    world.scene.add(shoeG);
    aoDecal(world, 0.55, 4.2, 0.35, 0.25, { a: 0.5 });
    const bd = bundle({ col: '#a8967c', seed: 11, s: 0.32 });
    bd.position.set(-1.3, 0.02, 1.2);
    bd.rotation.y = 0.8;
    world.scene.add(bd);
    aoDecal(world, -1.3, 1.2, 0.9, 0.8, { a: 0.55 });
    props(world, coat({ col: '#4a4038', seed: 13, len: 0.9 }), [[1.9, 0.025, -6, 1.2]]);
    // light thrown back from the house fronts onto the cobbles where the things lie
    lamp(world, [0.9, 1.5, 3.4], barn ? '#d8dce0' : '#f0c8a0', barn ? 0.7 : 0.9, 1.6, { range: 7 });
    // smoke rising behind the roofs
    if (barn) {
      // the barn burning at the edge of the town: a heavy column rising behind the church
      smokeCols(world, [
        { x: -15, y: 2, z: -78, size: 11, rise: 100, life: 30, dark: 0.035, lit: 0.18, alpha: 1.0, spread: 3.2, topLit: 0.14 },
        { x: -10, y: 2, z: -84, size: 9, rise: 90, life: 26, dark: 0.04, lit: 0.15, alpha: 0.95, spread: 3.0, topLit: 0.14 },
      ], { per: 60, wind: [1.6, 0, 0.3], lit: '#ff7a30', top: '#4a4644' });
    } else {
      smokeCols(world, [{ x: 30, y: 4, z: -170, size: 8, rise: 70, life: 22, dark: 0.08, lit: 0.1, alpha: 0.55, spread: 3, topLit: 0.4 }, { x: -20, y: 4, z: -200, size: 7, rise: 60, life: 20, dark: 0.08, lit: 0.05, alpha: 0.45, spread: 3, topLit: 0.4 }], { per: 30, wind: [1.5, 0, 0], top: '#9a8c80' });
      mist(world, { area: [-20, 20, -110, 8], y: 0.2, dy: 1.4, size: 10, color: '#b09a84', alpha: 0.16, count: 40, drift: [0.2, 0], near: 5 });
    }
    // trees behind the houses
    const tl = [];
    for (let i = 0; i < 40; i++) {
      const s = R() < 0.5 ? -1 : 1;
      tl.push([s * (20 + R() * 25), 10 - R() * 110, 0.8 + R() * 0.5]);
    }
    plant(world, 'broad', tl, { seed: 21, h: 11, leaf: 'leafSummer', leafTint: '#a8b890', card: 2.2, depth: 4, variants: 3, cast: false });
    // the camera starts on the shoe and rises to the street
    camRig(world, [
      { p: [1.45, 0.72, 6.9], l: [-0.2, -1.6, -30], fov: 31 },
      { p: [1.5, 0.78, 7.2], l: [-0.2, -1.4, -30], fov: 31 },
      { p: [1.6, 1.1, 8.0], l: [0.0, 0.8, -40], fov: 32 },
      { p: [1.8, 1.7, 9.2], l: [-0.4, 3.2, -60], fov: 33 },
    ], { ease: 0.6 });
    world.grade = barn ? { sat: 0.28, contrast: 1.12, stint: [0, 0.006, 0.02] } : { sat: 0.4, contrast: 1.13, htint: [0.04, 0.016, -0.006], stint: [0, 0.008, 0.024], exposure: 1.1 };
    return world;
  };

  /* ---- a Vainakh stone tower (Chechen and Ingush highlands) */
  function vainakhTower(o = {}) {
    const g = new T.Group();
    const st = mat('fieldstoneDark', { rep: 0.4, rough: 0.95, bump: 2, color: o.col || '#b8b0a4' });
    const H = 20, B0 = 5.4, B1 = 4.0;
    const geo = new T.CylinderGeometry(B1 / Math.SQRT2, B0 / Math.SQRT2, H, 4, 8, false);
    geo.rotateY(Math.PI / 4);
    geo.translate(0, H / 2, 0);
    boxUV(toNI(geo));
    add(null, boxUV(toNI(geo)), st, { parent: g });
    // stepped pyramid roof of slabs with a pointed capstone
    const steps = [];
    for (let k = 0; k < 7; k++) {
      const w = B1 * (1 - k / 7) + 0.3;
      steps.push(bx(w, 0.42, w, 0, H + k * 0.42 + 0.21, 0));
    }
    steps.push(toNI(new T.ConeGeometry(0.5, 1.2, 4).rotateY(Math.PI / 4).translate(0, H + 7 * 0.42 + 0.6, 0)));
    add(null, boxUV(merge(steps)), st, { parent: g });
    // small dark openings
    const op = [];
    for (let k = 0; k < 5; k++)
      for (const [sx, sz] of [[0, 1], [1, 0]]) {
        const y = 3 + k * 3.4, w = lerp(B0, B1, y / H) / 2 + 0.01;
        op.push(new T.PlaneGeometry(0.45, 0.8).rotateY(sx ? Math.PI / 2 : 0).translate(sx * w, y, sz * w));
      }
    add(null, merge(op), new T.MeshBasicMaterial({ color: '#0c0a08' }), { parent: g, cast: false });
    return g;
  }
  /* distant mountains: a ridged height field far away, snow above a line */
  function mountains(world, o) {
    const g = new T.PlaneGeometry(o.w || 6000, o.d || 1600, o.nx || 200, o.nz || 60);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const lo = new T.Color(o.lo || '#5a6068'), hi = new T.Color(o.hi || '#e8ecf0');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const k = clamp((-z + (o.d || 1600) / 2) / (o.d || 1600));
      const ridge = Math.pow(1 - Math.abs(W3.fbm(x * 0.0016 + 3, z * 0.0016, 5) - 0.5) * 2, 2.2);
      const y = (o.base || 0) + k * (o.amp || 900) * (0.35 + ridge * 0.9) * (0.6 + W3.fbm(x * 0.0005, 1, 2) * 0.8);
      p.setY(i, y);
      const snowK = sstep(o.snowLine || 400, (o.snowLine || 400) + 120, y + (W3.fbm(x * 0.01, z * 0.01, 2) - 0.5) * 150);
      const c = lo.clone().lerp(hi, snowK);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.translate(o.x || 0, 0, o.z);
    return add(world, g, mat('rock', { rep: 1 / 40, vc: true, rough: 0.95, bump: 0.5 }), { cast: false });
  }
  /* ---- 'village': deportations of whole peoples — v: caucasus (23 February 1944, dawn, snow)
     | crimea (18 May 1944, before dawn) */
  B.village = (P) => {
    const cau = P.v !== 'crimea';
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 33, near: 0.08, fog: cau ? '#7a8490' : '#8a8078', fogD: cau ? 0.0035 : 0.004, hfD: cau ? 0.02 : 0.03, hfK: 0.18, sky: cau ? '#a8b4c4' : '#a8a0a0', gnd: cau ? '#b8c0c8' : '#4a4034', hemi: cau ? 1.0 : 0.75 });
    const sunDir = cau ? [0.5, 0.06, -1] : [0.6, 0.05, -1];
    sky(world, cau
      ? { zen: '#2e3a4e', hor: '#b0a4a0', sunDir, sunCol: '#ffc0a0', glow: 0.7, cLit: '#b8b0b0', cDark: '#4a5264', cov: 0.5, seed: 51, haze: 0.08 }
      : { zen: '#2a3246', hor: '#c89878', sunDir, sunCol: '#ffa868', glow: 0.9, cLit: '#b89080', cDark: '#44404e', cov: 0.35, seed: 52, haze: 0.1 });
    sunLight(world, sunDir, cau ? '#ffc8a8' : '#ffb888', cau ? 1.2 : 1.4, { shadow: true, extent: 40, at: [0, 0, -16] });
    fogGlow(world, sunDir, cau ? '#5a4a48' : '#7a5034', 6);
    sunLight(world, [-0.4, 0.6, 0.6], cau ? '#6a7a98' : '#6a7088', 0.35, {});
    const env = envMap('vil' + P.v, '#4a5264', '#b0a0a0', '#3a3834');
    const hgt = (x, z) => (W3.fbm(x * 0.015 + 2, z * 0.015, 4) - 0.5) * (cau ? 8 : 3) * sstep(6, 40, Math.abs(x - 0.5 * Math.sin(z * 0.02) * 6)) + (cau ? -z * 0.06 : 0);
    const roadX = (z) => Math.sin(z * 0.02) * 3;
    terrain(world, {
      w: 900, d: 900, cz: -350, nx: 150, nz: 150, h: hgt,
      mat: mat(cau ? 'snow' : 'dryGround', { rep: 1 / 3, vc: true, rough: 0.9, bump: cau ? 0.6 : 1.2, color: cau ? '#ffffff' : '#c8c0a8' }),
      col: (x, z) => {
        const k = (cau ? 0.9 : 0.72) + W3.fbm(x * 0.04, z * 0.04, 3) * (cau ? 0.12 : 0.45);
        return cau ? [k * 0.95, k * 0.97, k] : [k, k * 0.95, k * 0.86];
      },
    });
    // the road out of the village with fresh tyre tracks
    {
      const nz = 260, nx = 36, W2 = 5;
      const g = new T.PlaneGeometry(1, 1, nx, nz);
      const p = g.attributes.position, uv = g.attributes.uv;
      const ca = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
        const z = 14 - v * 300, dx = (u - 0.5) * W2, x = roadX(z) + dx;
        let rut = 0;
        for (const s0 of [-0.85, 0.85]) rut = Math.max(rut, Math.exp(-((dx - s0) ** 2) / 0.04));
        p.setXYZ(i, x, hgt(x, z) + 0.05 - rut * 0.08 - 0.06 * sstep(W2 * 0.3, W2 * 0.5, Math.abs(dx)), z);
        uv.setXY(i, x, -z);
        const k = 1 - rut * (cau ? 0.25 : 0.2);
        ca.set(cau ? [k * 0.9, k * 0.93, k] : [k * 0.95, k * 0.9, k * 0.82], i * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(ca, 3));
      g.computeVertexNormals();
      add(world, g, mat(cau ? 'snow' : 'dirt', { rep: 1 / 3, vc: true, rough: 0.9, bump: 1 }), { cast: false });
    }
    // houses along the road, doors left open
    const pick = cau
      ? (i, r) => ({ M: houseMats({ wall: 'fieldstone', wallCol: '#c8c0b4', roofTex: 'dirt', roofCol: '#e8ecf0' }), w: 7 + r() * 3, d: 7 + r() * 2, h: 3.2, roof: 'flat', open: r() < 0.6 ? 1.4 : 0, shut: false, door: true, gap: 4 + r() * 6 })
      : (i, r) => ({ M: houseMats({ wall: 'whitewash', wallCol: '#f0ece2', roofTex: 'tiles', roofCol: '#d0a898' }), w: 8 + r() * 3, d: 7 + r() * 2, h: 3.0, roof: 'hip', pitch: 0.5, open: r() < 0.6 ? 1.4 : 0, shut: true, shutCol: ['#3a5a6a', '#5a6a4a', '#6a5a4a'][Math.floor(r() * 3)], gap: 5 + r() * 6, ov: 0.7 });
    houseRow(world, -1, { z0: 12, z1: -60, half: 5.5, seed: 5, pick });
    houseRow(world, 1, { z0: 8, z1: -60, half: 5.5, seed: 6, pick });
    // warm light left inside through open doors (a lamp or a stove still burning)
    lamp(world, [-9, 1.4, -6], '#ffa860', 0.4, 2);
    // what was dropped in the road
    const bd = bundle({ col: cau ? '#a09080' : '#b09a80', seed: 9, s: 0.34, tex: 'clothCheck' });
    bd.position.set(roadX(-1) + 1.5, hgt(1.5, -1) + 0.02, -1);
    bd.rotation.y = 0.4;
    world.scene.add(bd);
    props(world, coat({ col: cau ? '#4a3c34' : '#5a4a3c', seed: 17, len: 1.0 }), [[roadX(-4) - 1.2, hgt(-1.2, -4) + 0.03, -4, 1.6]]);
    if (cau) {
      // a Vainakh tower above the village, the snow-covered Caucasus behind
      const vt = vainakhTower();
      vt.position.set(-26, hgt(-26, -70), -70);
      vt.rotation.y = 0.3;
      world.scene.add(vt);
      mountains(world, { z: -2600, w: 7000, d: 1800, amp: 700, snowLine: 260, lo: '#4a525c', hi: '#d8dde4', base: -40 });
      const pl = [];
      for (let i = 0; i < 26; i++) pl.push([(R() - 0.5) * 120, -40 - R() * 120, 0.6 + R() * 0.4]);
      plant(world, 'broad', pl, { seed: 41, h: 9, depth: 4, variants: 2, cast: false, barkTint: '#8a8480' });
    } else {
      mountains(world, { z: -2200, w: 7000, d: 1500, amp: 700, snowLine: 2000, lo: '#4a5048', hi: '#6a7064', base: -20 });
      const pl = [];
      for (let z = 16; z > -120; z -= 9 + R() * 4) for (const s of [-1, 1]) if (R() < 0.7) pl.push([s * (15 + R() * 6), z, 0.9 + R() * 0.3]);
      plant(world, 'poplar', pl, { seed: 43, h: 20, leaf: 'leafSummer', leafTint: '#b8c8a0', variants: 3, cast: false });
      const wal = [];
      for (let i = 0; i < 14; i++) wal.push([(R() < 0.5 ? -1 : 1) * (22 + R() * 30), -R() * 90, 0.9 + R() * 0.4]);
      plant(world, 'broad', wal, { seed: 44, h: 10, leaf: 'leafSummer', leafTint: '#a8b890', card: 2.2, variants: 2, cast: false });
    }
    // the trucks leaving: pairs of red tail lights receding down the road into the haze
    const trucks = [0, 1, 2];
    W3.particles(world, {
      count: trucks.length * 2,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const k = i >> 1, s = i & 1 ? 1 : -1;
        const z = -140 - k * 38 - t * 1.6;
        const x = roadX(z) + s * 0.85;
        out.x = x;
        out.y = hgt(roadX(z), z) + 0.9;
        out.z = z;
        out.w = out.h = 1.4;
        const f = 0.85 + 0.15 * Math.sin(t * 3 + k);
        out.r = 2.2 * f;
        out.g = 0.18 * f;
        out.b = 0.08 * f;
        out.a = 0.8;
      },
    });
    mist(world, { area: [-60, 60, -250, 5], y: 0.2, dy: 2.5, size: 18, color: cau ? '#a8b0bc' : '#b09a88', alpha: 0.14, count: 40, drift: [0.25, 0], ground: hgt, near: 8 });
    camRig(world, [
      { p: [roadX(9) - 0.8, hgt(0, 9) + 1.6, 9], l: [roadX(-120), hgt(0, -120) + 2, -120] },
      { p: [roadX(5) - 0.6, hgt(0, 5) + 1.62, 5], l: [roadX(-126), hgt(0, -126) + 2, -126] },
    ], { fov: 33 });
    world.grade = cau ? { sat: 0.3, contrast: 1.1, stint: [0, 0.01, 0.03], htint: [0.02, 0.012, 0.0] } : { sat: 0.38, contrast: 1.12, htint: [0.04, 0.018, -0.006], stint: [0, 0.008, 0.026] };
    return world;
  };

  /* ------------------------------------------------------------------ interiors */
  /* a ledger page: columns of typed entries (surname, name, date, place, occupation) */
  function ledgerPage(seed, pageNo) {
    const Wd = 1024, Hd = 1448;
    const c = cv(Wd, Hd), g = c.getContext('2d');
    const R = W3.rng(seed);
    g.fillStyle = '#ddd4bf';
    g.fillRect(0, 0, Wd, Hd);
    noiseLayer(g, Wd, { Sy: Hd, P: 3, Py: 4, oct: 4, seed, res: 128, resY: 180, op: 'multiply', alpha: 0.35, ramp: (n) => [200 + n * 55, 196 + n * 55, 186 + n * 60] });
    g.fillStyle = '#23201c';
    g.textBaseline = 'alphabetic';
    g.font = '700 26px "Courier Prime", "Courier New", monospace';
    g.textAlign = 'center';
    g.fillText('Sonderfahndungsbuch Polen', Wd / 2, 70);
    g.font = '400 22px "Courier Prime", "Courier New", monospace';
    g.fillText('— ' + pageNo + ' —', Wd / 2, Hd - 50);
    g.textAlign = 'left';
    g.fillRect(70, 90, Wd - 140, 2);
    const towns = ['Posen', 'Thorn', 'Kattowitz', 'Krakau', 'Lodz', 'Gdingen', 'Bromberg', 'Warschau', 'Lublin', 'Kielce', 'Radom', 'Plock', 'Kalisch', 'Tschenstochau'];
    const jobs = ['Lehrer', 'Priester', 'Arzt', 'Rechtsanw.', 'Beamter', 'Kaufmann', 'Journalist', 'Offizier', 'Ing.', 'Student', 'Landwirt', 'Richter'];
    const sy1 = ['Kow', 'Now', 'Wis', 'Wój', 'Kam', 'Lew', 'Zie', 'Szym', 'Woź', 'Dąb', 'Koz', 'Jank', 'Maz', 'Kwiat', 'Krawcz', 'Pior', 'Grab', 'Paw', 'Mich', 'Zaj', 'Król', 'Wiecz', 'Jabł', 'Wróbl', 'Nowak'];
    const sy2 = ['alski', 'ak', 'niewski', 'cik', 'iński', 'andowski', 'liński', 'ański', 'niak', 'rowski', 'łowski', 'owski', 'ewski', 'czyk', 'ek', 'icz'];
    const fn = ['Jan', 'Stanisław', 'Józef', 'Władysław', 'Tadeusz', 'Franciszek', 'Maria', 'Jadwiga', 'Antoni', 'Kazimierz', 'Zofia', 'Wacław', 'Henryk', 'Leon', 'Marian', 'Helena'];
    let num = 1200 + ((seed * 37) % 400) * 10;
    g.font = '400 17px "Courier Prime", "Courier New", monospace';
    for (let col = 0; col < 2; col++)
      for (let row = 0; row < 58; row++) {
        const x = 70 + col * 452, y = 124 + row * 21.5;
        const sur = sy1[Math.floor(R() * sy1.length)] + sy2[Math.floor(R() * sy2.length)];
        const d = `${1 + Math.floor(R() * 28)}.${1 + Math.floor(R() * 12)}.${80 + Math.floor(R() * 25)}`;
        const line = `${num++}. ${sur}, ${fn[Math.floor(R() * fn.length)]}, ${d}`;
        g.fillStyle = `rgba(28,24,20,${0.78 + R() * 0.2})`;
        g.fillText(line, x, y);
        g.fillStyle = 'rgba(28,24,20,0.7)';
        g.font = '400 14px "Courier Prime", "Courier New", monospace';
        g.fillText(`${towns[Math.floor(R() * towns.length)]}, ${jobs[Math.floor(R() * jobs.length)]} — IV E`, x + 24, y + 9.5);
        g.font = '400 17px "Courier Prime", "Courier New", monospace';
        row++;
      }
    specks(g, Wd, R, 5000, '60,50,36', 0.03, 0.16, 1, 2.5, Hd);
    const t = ownTex(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  /* an open book: two curved page blocks and the cover; pages 0.21 x 0.3 m */
  function openBook(o) {
    const g = new T.Group();
    const pw = o.pw || 0.21, ph = o.ph || 0.3, th = o.th || 0.03;
    const cover = mat(o.coverTex || 'leather', { rep: 6, rough: 0.7, color: o.coverCol || '#2a2420', pbr: true });
    // cover boards
    for (const s of [-1, 1]) add(null, bx(pw + 0.012, 0.004, ph + 0.016, s * (pw / 2 + 0.006), 0.002, 0), cover, { parent: g });
    add(null, bx(0.03, th + 0.004, ph + 0.016, 0, (th + 0.004) / 2 - 0.006, 0).rotateZ(0), cover, { parent: g });
    // page blocks with curling tops (texture per page), edges showing the stack
    const edgeC = cv(64, 256), eg = edgeC.getContext('2d');
    eg.fillStyle = '#cfc6b0';
    eg.fillRect(0, 0, 64, 256);
    const Re = W3.rng(271);
    for (let y = 0; y < 256; y += 2) {
      eg.fillStyle = `rgba(90,80,60,${0.15 + Re() * 0.25})`;
      eg.fillRect(0, y, 64, 1);
    }
    const et = ownTex(edgeC);
    et.colorSpace = T.SRGBColorSpace;
    const edgeM = new T.MeshStandardMaterial({ map: et, roughness: 0.9 });
    [-1, 1].forEach((s, k) => {
      const seg = 24;
      const geo = new T.PlaneGeometry(pw, ph, seg, 4);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const lx = p.getX(i) + pw / 2; // 0..pw away from the spine
        const u = lx / pw;
        const y = th * (0.55 + 0.45 * Math.sin(Math.min(1, u * 3.2) * Math.PI * 0.5)) - th * 0.35 * Math.pow(1 - u, 6) + 0.004 * Math.sin(u * Math.PI);
        p.setXYZ(i, s * lx, y, p.getZ(i));
      }
      geo.computeVertexNormals();
      if (s < 0) {
        // mirror: flip the winding back
        const idx = geo.index.array;
        for (let i = 0; i < idx.length; i += 3) {
          const tmp = idx[i + 1];
          idx[i + 1] = idx[i + 2];
          idx[i + 2] = tmp;
        }
        geo.computeVertexNormals();
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      }
      const pm = new T.MeshStandardMaterial({ map: o.pages[k], roughness: 0.85, side: T.DoubleSide });
      add(null, geo, pm, { parent: g });
      // the fore-edge of the block
      const fe = new T.PlaneGeometry(ph, th * 0.9);
      fe.rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2);
      fe.translate(s * pw, th * 0.5, 0);
      add(null, fe, edgeM, { parent: g });
      for (const sz of [-1, 1]) {
        const he = new T.PlaneGeometry(pw, th * 0.9);
        if (sz < 0) he.rotateY(Math.PI);
        he.translate((s * pw) / 2, th * 0.5, (sz * ph) / 2);
        add(null, he, edgeM, { parent: g });
      }
    });
    return g;
  }
  function fountainPen() {
    const g = new T.Group();
    const bak = new T.MeshPhysicalMaterial({ color: '#0e0c0b', roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    const gold = plain('#c8a058', 0.3, 1, { pbr: true });
    const b = new T.CylinderGeometry(0.0062, 0.0056, 0.11, 18);
    b.rotateZ(Math.PI / 2);
    add(null, b, bak, { parent: g });
    const cap = new T.CylinderGeometry(0.0068, 0.0066, 0.06, 18);
    cap.rotateZ(Math.PI / 2);
    cap.translate(-0.07, 0, 0);
    add(null, cap, bak, { parent: g });
    for (const x of [-0.042, -0.098]) add(null, new T.CylinderGeometry(0.0071, 0.0071, 0.004, 18).rotateZ(Math.PI / 2).translate(x, 0, 0), gold, { parent: g });
    add(null, bx(0.045, 0.0015, 0.002, -0.07, 0.0072, 0), gold, { parent: g });
    const grip = new T.CylinderGeometry(0.0046, 0.0036, 0.022, 14);
    grip.rotateZ(Math.PI / 2);
    grip.translate(0.066, 0, 0);
    add(null, grip, bak, { parent: g });
    const nib = new T.ConeGeometry(0.0038, 0.016, 12, 1, false, 0, Math.PI);
    nib.rotateZ(-Math.PI / 2);
    nib.translate(0.085, 0.0005, 0);
    add(null, nib, gold, { parent: g });
    return g;
  }
  /* ---- 'ledger': occupied Poland, September 1939 — the book of names under a desk lamp at night */
  B.ledger = (P) => {
    const world = mkWorld({ fov: 36, near: 0.01, far: 60, fog: '#050506', fogD: 0.12, hemi: 0.06, sky: '#4a5468', gnd: '#1a120a' });
    world.scene.background = new T.Color('#030304');
    const deskY = 0.76;
    const desk = mat('woodDark', { rep: 1 / 1.2, rough: 0.35, pbr: true, env: envMap('office', '#040404', '#2a1c10', '#040404', [[70, 40, 26, 'rgba(255,200,130,0.9)'], [190, 50, 18, 'rgba(120,140,170,0.35)']]), envI: 0.7 });
    add(world, bx(1.8, 0.05, 0.95, 0, deskY - 0.025, 0, 0, 0, 0, true), desk);
    add(world, bx(1.8, 0.72, 0.05, 0, 0.36, 0.44), plain('#1a120c', 0.8));
    // felt blotter, the book, pen, inkwell, a stack of folders
    const blot = new T.MeshStandardMaterial({ color: '#2a3a2e', roughness: 0.95 });
    add(world, bx(0.62, 0.004, 0.44, 0.02, deskY + 0.002, 0.02), blot);
    add(world, merge([bx(0.03, 0.008, 0.44, -0.3, deskY + 0.004, 0.02), bx(0.03, 0.008, 0.44, 0.34, deskY + 0.004, 0.02)]), plain('#2a1a10', 0.5, 0, { pbr: true }));
    const pages = [ledgerPage(11, 146), ledgerPage(12, 147)];
    const bk = openBook({ pages, pw: 0.2, ph: 0.29, th: 0.034, coverCol: '#2a241e' });
    bk.position.set(0.0, deskY + 0.006, 0.02);
    bk.rotation.y = 0.06;
    world.scene.add(bk);
    const pen = fountainPen();
    pen.position.set(0.1, deskY + 0.046, 0.06);
    pen.rotation.set(0.02, 0.72, 0);
    world.scene.add(pen);
    const ink = new T.Group();
    add(null, new T.CylinderGeometry(0.028, 0.032, 0.045, 10).translate(0, 0.022, 0), new T.MeshPhysicalMaterial({ color: '#10141c', roughness: 0.05, clearcoat: 1 }), { parent: ink });
    add(null, new T.CylinderGeometry(0.013, 0.013, 0.012, 14).translate(0, 0.05, 0), plain('#111', 0.4, 0, { pbr: true }), { parent: ink });
    ink.position.set(0.36, deskY, -0.14);
    world.scene.add(ink);
    const fold = [];
    for (let i = 0; i < 6; i++) fold.push(bx(0.24, 0.012, 0.33, 0, i * 0.013, 0, (hh(i) - 0.5) * 0.08));
    add(world, tint(merge(fold), '#8a7a60'), mat('paperSheet', { rep: 3, rough: 0.9, vc: true }), { pos: [0.55, deskY + 0.006, 0.02] });
    // the desk lamp: weighted base, stem, conical shade; the bulb is the key light
    const lampG = new T.Group();
    const enamel = new T.MeshStandardMaterial({ color: '#1e2a22', roughness: 0.35, metalness: 0.3, side: T.DoubleSide });
    add(null, new T.CylinderGeometry(0.07, 0.08, 0.025, 20).translate(0, 0.012, 0), enamel, { parent: lampG });
    add(null, cyAB([0, 0.02, 0], [0.02, 0.36, 0.05], 0.007, 0.007, 8), plain('#8a7a5a', 0.4, 0.9, { pbr: true }), { parent: lampG });
    const shade = new T.ConeGeometry(0.1, 0.14, 24, 1, true);
    shade.rotateX(0.5);
    shade.translate(0.02, 0.4, 0.09);
    add(null, shade, enamel, { parent: lampG });
    const bulb = new T.Mesh(new T.SphereGeometry(0.022, 12, 10), new T.MeshBasicMaterial({ color: new T.Color('#fff0d0').multiplyScalar(3) }));
    bulb.position.set(0.02, 0.37, 0.1);
    lampG.add(bulb);
    lampG.position.set(-0.42, deskY, -0.3);
    lampG.rotation.y = -0.7;
    world.scene.add(lampG);
    lampG.updateMatrixWorld(true);
    const bp = new T.Vector3();
    bulb.getWorldPosition(bp);
    const key = spot(world, [bp.x, bp.y - 0.01, bp.z], [0.08, deskY, 0.02], '#ffcf94', 2.3, { angle: 0.95, pen: 0.85, shadow: true, near: 0.02, far: 3, map: 2048 });
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.002;
    lamp(world, [0.0, deskY + 0.25, 0.1], '#ffb880', 0.05, 0.3);
    // the dark office: a window with blinds, cold night outside; a filing cabinet
    const winG = new T.Group();
    const frameM = plain('#1a1612', 0.7);
    add(null, merge([bx(1.2, 0.06, 0.08, 0, 0, 0), bx(1.2, 0.06, 0.08, 0, 1.6, 0), bx(0.06, 1.6, 0.08, -0.6, 0.8, 0), bx(0.06, 1.6, 0.08, 0.6, 0.8, 0), bx(0.04, 1.6, 0.06, 0, 0.8, 0)]), frameM, { parent: winG });
    add(null, new T.PlaneGeometry(1.14, 1.54).translate(0, 0.8, -0.05), new T.MeshBasicMaterial({ color: '#1e2a3c' }), { parent: winG, cast: false });
    const sl = [];
    for (let y = 0.05; y < 1.55; y += 0.055) sl.push(bx(1.14, 0.006, 0.05, 0, y, 0.03, 0, 0.9));
    add(null, merge(sl), plain('#2a2824', 0.8), { parent: winG });
    winG.position.set(1.5, 1.0, -2.6);
    winG.rotation.y = -0.4;
    world.scene.add(winG);
    add(world, bx(8, 4, 0.1, 0, 2, -2.7), plain('#1a1714', 0.95));
    add(world, bx(0.6, 1.3, 0.6, -1.4, 0.65, -2.2), mat('woodDark', { rep: 1, rough: 0.5, color: '#6a5a4a', pbr: true }));
    sunLight(world, [0.6, 0.4, -0.8], '#6a82a8', 0.05, {});
    // dust hanging in the lamp light
    motes(world, { box: [-0.5, 0.4, deskY + 0.05, deskY + 0.6, -0.35, 0.35], count: 220, size: 0.0014, gain: 2.2, color: '#ffe6c0', speed: 0.004, lit: (x, y, z) => sstep(0.5, 0.1, Math.hypot(x - 0.0, z - 0.03) - (y - deskY) * 0.4) });
    camRig(world, [
      { p: [-0.16, deskY + 0.36, 0.3], l: [-0.08, deskY, -0.02], fov: 36 },
      { p: [0.02, deskY + 0.33, 0.29], l: [0.06, deskY, -0.03], fov: 35 },
      { p: [0.19, deskY + 0.3, 0.27], l: [0.13, deskY, -0.03], fov: 34 },
    ], { breath: 0.0015 });
    world.grade = { sat: 0.36, contrast: 1.14, htint: [0.035, 0.016, -0.01], stint: [0, 0.004, 0.018], exposure: 1.02, bloom: 0.7 };
    return world;
  };

  /* ---- 'ward': an empty hospital ward (T4, October 1939) — iron beds, tall windows, cold light */
  B.ward = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 36, near: 0.05, far: 300, fog: '#9aa0a4', fogD: 0.008, hfD: 0, sky: '#c8d0d8', gnd: '#8a8274', hemi: 0.5 });
    sky(world, { zen: '#8a9098', hor: '#c8ccce', cLit: '#d0d4d8', cDark: '#9aa0a8', cov: 0.9, seed: 61, haze: 0.3 });
    const L = 30, Wd = 8.4, Hh = 4.6;
    // floor (linoleum over boards), walls (oil-painted dado, distemper above), ceiling
    add(world, bx(Wd, 0.1, L, 0, -0.05, -L / 2 + 2, 0, 0, 0, true), mat('planks', { rep: 1 / 2, rough: 0.55, pbr: true, color: '#8a7a68', env: envMap('ward', '#a8b0b8', '#d8dce0', '#4a4642'), envI: 0.2 }));
    const wins = [];
    for (let i = 0; i < 8; i++) wins.push({ x: 2.2 + i * 3.5, y: 1.0, w: 1.45, h: 2.9, arch: true });
    const left = panel(L, Hh, { depth: 0.45, holes: wins });
    left.rotateY(Math.PI / 2);
    left.translate(-Wd / 2 - 0.45, 0, 2);
    const plasterM = mat('plaster', { rep: 0.3, rough: 0.9, color: '#d8d4c8' });
    add(world, left, plasterM);
    const right = panel(L, Hh, { depth: 0.3 });
    right.rotateY(-Math.PI / 2);
    right.translate(Wd / 2 + 0.3, 0, 2 - L);
    add(world, right, plasterM);
    add(world, bx(Wd + 1, Hh, 0.3, 0, Hh / 2, -L + 2 - 0.15, 0, 0, 0, true), plasterM);
    add(world, bx(Wd + 1, Hh, 0.3, 0, Hh / 2, 2.4 + 0.15, 0, 0, 0, true), plasterM);
    add(world, bx(Wd + 1, 0.2, L + 1, 0, Hh + 0.1, -L / 2 + 2), plain('#d8d6d0', 0.95));
    // the dado: grey-green oil paint to 1.5 m, with a dark line
    const dadoM = new T.MeshStandardMaterial({ color: '#7a8a80', roughness: 0.45, metalness: 0.0 });
    add(world, merge([bx(0.02, 1.5, L, Wd / 2 - 0.01, 0.75, -L / 2 + 2), bx(Wd, 1.5, 0.02, 0, 0.75, -L + 2 + 0.01)]), dadoM);
    add(world, bx(0.02, 0.98, L, -Wd / 2 + 0.01, 0.49, -L / 2 + 2), dadoM);
    // window frames with glazing bars, radiators beneath
    const fr = [];
    for (const q of wins) {
      const z = 2 - q.x - q.w / 2;
      for (let k = 1; k < 4; k++) fr.push(bx(0.06, 0.04, q.w, -Wd / 2 - 0.2, q.y + (k * (q.h - q.w / 2)) / 4, z));
      fr.push(bx(0.06, q.h - q.w / 2, 0.04, -Wd / 2 - 0.2, q.y + (q.h - q.w / 2) / 2, z));
      fr.push(bx(0.3, 0.05, q.w + 0.2, -Wd / 2 - 0.05, q.y - 0.02, z));
    }
    add(world, merge(fr), plain('#e8e4dc', 0.6));
    const rad = [];
    for (const q of wins) {
      const z = 2 - q.x - q.w / 2;
      for (let k = 0; k < 12; k++) rad.push(bx(0.16, 0.62, 0.05, -Wd / 2 + 0.2, 0.42, z - 0.6 + k * 0.11));
    }
    add(world, merge(rad), new T.MeshStandardMaterial({ color: '#c8c4bc', roughness: 0.5, metalness: 0.3 }));
    // beds along both walls, heads to the wall, blankets folded at the foot
    const bed = bedGroup({ frame: '#dcd8d0', blanket: '#a4a49c' });
    const bl = [];
    for (let i = 0; i < 8; i++) {
      const z = 2 - (2.2 + i * 3.5) - 0.725 + 1.75;
      bl.push([-Wd / 2 + 1.15, 0, z, 0, 1]);
      bl.push([Wd / 2 - 1.15, 0, z, Math.PI, 1]);
    }
    props(world, bed, bl);
    for (const q of bl) aoDecal(world, q[0], q[2], 2.4, 1.3, { a: 0.35 });
    // the chart board on the nearest bed end, and the wheelchair
    const cb = new T.Group();
    add(null, bx(0.24, 0.32, 0.01, 0, 0, 0), mat('woodDark', { rep: 4, rough: 0.6, color: '#8a6a4a', pbr: true }), { parent: cb });
    add(null, new T.PlaneGeometry(0.2, 0.26).translate(0, -0.015, 0.006), mat('paperSheet', { rep: 1, rough: 0.9 }), { parent: cb, cast: false });
    add(null, bx(0.08, 0.025, 0.02, 0, 0.15, 0.01), plain('#8a8a88', 0.4, 0.8, { pbr: true }), { parent: cb });
    cb.position.set(Wd / 2 - 1.15 - 0.99, 0.7, 2 - 2.2 - 0.725 + 1.75 + 0.02);
    cb.rotation.set(0.05, -Math.PI / 2, 0);
    world.scene.add(cb);
    const wc = wheelchair();
    wc.position.set(1.9, 0, -2.4);
    wc.rotation.y = 2.4;
    world.scene.add(wc);
    aoDecal(world, 1.9, -2.4, 1.1, 0.9, { a: 0.4 });
    // pendant lamps, unlit
    const pl = [];
    for (let z = 0; z > -L + 3; z -= 4) pl.push(merge([cyAB([0, Hh, z], [0, Hh - 1.1, z], 0.006, 0.006, 4), toNI(new T.ConeGeometry(0.22, 0.16, 16, 1, true).translate(0, Hh - 1.18, z))]));
    add(world, merge(pl), new T.MeshStandardMaterial({ color: '#e8e6e0', roughness: 0.4, side: T.DoubleSide }));
    // cold low sun through the windows: shafts and dust
    const sunDir = [-0.75, 0.42, -0.35];
    sunLight(world, sunDir, '#e6ecf4', 7.5, { shadow: true, extent: 20, at: [0, 2, -12], map: 2048, nb: 0.03 });
    // light thrown back from the sunlit floor onto the walls and ceiling
    lamp(world, [0, 0.6, -6], '#c8ccd0', 0.18, 4, { range: 30 });
    lamp(world, [0, 0.6, -18], '#c8ccd0', 0.14, 4, { range: 30 });
    const Ld = new T.Vector3(...sunDir).normalize();
    const shafts = [];
    for (const q of wins) {
      const z = 2 - q.x - q.w / 2;
      const a = [-Wd / 2 - 0.2, q.y + (q.h - q.w / 2) * 0.55, z];
      const len = (a[1] - 0.05) / Ld.y;
      shafts.push({ a, b: [a[0] - Ld.x * len, a[1] - Ld.y * len, a[2] - Ld.z * len], r0: 0.75, r1: 0.9, amt: 0.07 });
    }
    beams(world, shafts, { color: '#e8eef8', fadeA: 0.02, fadeB: 0.85, noise: 0.5, far: 0.02 });
    motes(world, { box: [-Wd / 2, Wd / 2, 0.3, 3.8, -L + 3, 1.5], count: 700, size: 0.004, gain: 1.4, color: '#f0f4ff', lit: (x, y, z) => {
      let k = 0;
      for (const sh of shafts) {
        const dx = x - sh.a[0], dy = y - sh.a[1], dz = z - sh.a[2];
        const tt = -(dx * Ld.x + dy * Ld.y + dz * Ld.z);
        const px = sh.a[0] - Ld.x * tt, py = sh.a[1] - Ld.y * tt, pz = sh.a[2] - Ld.z * tt;
        const d2 = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
        k = Math.max(k, Math.exp(-d2 / 0.3));
      }
      return k;
    } });
    camRig(world, [
      { p: [0.6, 1.55, 1.6], l: [-0.6, 1.25, -20] },
      { p: [0.4, 1.58, -1.8], l: [-0.8, 1.3, -22] },
    ], { fov: 36, breath: 0.005 });
    world.grade = { sat: 0.24, contrast: 1.1, stint: [0, 0.008, 0.024], htint: [0.0, 0.006, 0.014], exposure: 1.16 };
    return world;
  };

  /* ---- 'attic': the Secret Annex, Amsterdam, August 1944 — beams, the window, the checked diary */
  TDEF.diaryCover = () => {
    const S = 256;
    const c = cv(S), g = c.getContext('2d');
    g.fillStyle = '#d8ccc0';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = 'rgba(160,30,34,0.62)';
      g.fillRect(i * 32 + 4, 0, 14, S);
      g.fillRect(0, i * 32 + 4, S, 14);
    }
    g.fillStyle = 'rgba(120,18,22,0.35)';
    for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) g.fillRect(i * 32 + 4, k * 32 + 4, 14, 14);
    const R = W3.rng(8);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(40,20,20,${R() * 0.12})`;
      g.fillRect(R() * S, R() * S, 1, 1 + R() * 2);
    }
    return { c };
  };
  function diaryPages(seed) {
    const Wd = 1024, Hd = 700;
    const c = cv(Wd, Hd), g = c.getContext('2d');
    const R = W3.rng(seed);
    g.fillStyle = '#e4dcc8';
    g.fillRect(0, 0, Wd, Hd);
    g.fillStyle = 'rgba(80,60,40,0.25)';
    g.fillRect(Wd / 2 - 3, 0, 6, Hd);
    g.fillStyle = 'rgba(110,140,170,0.25)';
    for (let y = 60; y < Hd - 20; y += 30) {
      g.fillRect(30, y, Wd / 2 - 60, 1);
      g.fillRect(Wd / 2 + 30, y, Wd / 2 - 60, 1);
    }
    // handwriting: flowing strokes, not words
    g.strokeStyle = 'rgba(24,26,50,0.8)';
    g.lineWidth = 1.6;
    const lines = (x0, x1, y0, n) => {
      for (let l = 0; l < n; l++) {
        const y = y0 + l * 30 - 6;
        let x = x0 + (l === 0 ? 30 : 0);
        const xe = l === n - 1 ? x0 + (x1 - x0) * (0.3 + R() * 0.4) : x1 - R() * 30;
        g.beginPath();
        g.moveTo(x, y);
        while (x < xe) {
          const w = 6 + R() * 26;
          for (let k = 0; k < w; k += 2) {
            const yy = y + Math.sin((x + k) * 0.9) * (3 + R() * 3) - (R() < 0.08 ? 7 : 0);
            g.lineTo(x + k, yy);
          }
          x += w + 6 + R() * 5;
          g.moveTo(x, y);
        }
        g.stroke();
      }
    };
    lines(40, Wd / 2 - 30, 60, 20);
    lines(Wd / 2 + 40, Wd - 30, 60, 11);
    const t = ownTex(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  B.attic = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 38, near: 0.02, far: 200, fog: '#2a241e', fogD: 0.02, hfD: 0, sky: '#a89a88', gnd: '#5a4230', hemi: 0.55 });
    sky(world, { zen: '#6a86a8', hor: '#c8ccc8', sunDir: [0.5, 0.45, 1], sunCol: '#fff0d0', glow: 0.8, cLit: '#e8e8e4', cDark: '#9aa4b0', cov: 0.35, seed: 71, haze: 0.2 });
    // the attic: floor boards, sloping roof boards on rafters, a gable wall with the window
    const Wa = 5.6, La = 7, H0 = 1.2, ridge = 3.6;
    const planksM = mat('planks', { rep: 1 / 2, rough: 0.8, color: '#9a7a5c' });
    add(world, bx(Wa, 0.06, La, 0, -0.03, -La / 2 + 1, 0, 0, 0, true), planksM);
    const ang = Math.atan2(ridge - H0, Wa / 2);
    const slopeL = Math.hypot(ridge - H0, Wa / 2);
    const roofBoards = mat('planks', { rep: [1 / 2, 1 / 2], rough: 0.9, color: '#7a5e44' });
    for (const s of [-1, 1]) {
      const g = bx(0.03, slopeL + 0.3, La + 0.4, 0, 0, 0);
      g.rotateZ(s * (Math.PI / 2 - ang));
      g.translate(s * (Wa / 4) + s * 0.03, (H0 + ridge) / 2, -La / 2 + 1);
      add(world, g, roofBoards);
      add(world, bx(0.2, H0, La, s * (Wa / 2 + 0.1), H0 / 2, -La / 2 + 1), mat('plasterOld', { rep: 0.4, color: '#a89c8a' }));
    }
    // rafters, a collar beam, the purlins
    const beamsG = [];
    for (let z = 0.8; z > -La + 1; z -= 0.7)
      for (const s of [-1, 1]) {
        const g = bx(0.09, slopeL + 0.2, 0.12, 0, 0, 0);
        g.rotateZ(s * (Math.PI / 2 - ang));
        g.translate(s * (Wa / 4) - s * 0.06, (H0 + ridge) / 2 - 0.05, z);
        beamsG.push(g);
      }
    for (let z = 0.8; z > -La + 1; z -= 2.1) beamsG.push(bx(Wa * 0.62, 0.14, 0.12, 0, H0 + (ridge - H0) * 0.62, z));
    for (const s of [-1, 1]) beamsG.push(bx(0.14, 0.16, La, s * Wa * 0.25, H0 + (ridge - H0) * 0.5 - 0.1, -La / 2 + 1));
    beamsG.push(bx(0.12, 0.2, La, 0, ridge - 0.12, -La / 2 + 1));
    add(world, merge(beamsG), mat('boards', { rep: 1, rough: 0.9, color: '#8a6a50' }));
    // the gable wall with the small window (toward the courtyard garden)
    const gz = -La + 1;
    const gw = panel(Wa, H0, { depth: 0.3, gable: ridge - H0, holes: [{ x: Wa / 2 - 0.45, y: 1.05, w: 0.9, h: 1.05 }] });
    gw.translate(-Wa / 2, 0, gz - 0.3);
    add(world, gw, mat('brick', { rep: 0.5, rough: 0.95, color: '#a88a78' }));
    add(world, merge([bx(0.9, 0.05, 0.05, 0, 1.05, gz - 0.12), bx(0.9, 0.05, 0.05, 0, 2.08, gz - 0.12), bx(0.05, 1.05, 0.05, -0.43, 1.57, gz - 0.12), bx(0.05, 1.05, 0.05, 0.43, 1.57, gz - 0.12), bx(0.04, 1.05, 0.04, 0, 1.57, gz - 0.12), bx(0.9, 0.04, 0.04, 0, 1.6, gz - 0.12)]), plain('#d8d0c0', 0.6));
    // outside: the chestnut tree in full leaf, and the tower of the Westerkerk beyond the roofs
    plant(world, 'broad', [[1.5, gz - 9, 1.2, 0.4, -9], [-4, gz - 12, 1.0, 1.1, -10]], { seed: 81, h: 16, leaf: 'leafChestnut', leafTint: '#b8c890', card: 3.0, cards: 420, bole: 0.3, depth: 4, variants: 2, cast: false });
    const tower = new T.Group();
    add(null, bx(5, 30, 5, 0, 15, 0), mat('brick', { rep: 0.5, color: '#b89080' }), { parent: tower });
    add(null, bx(4, 8, 4, 0, 34, 0), mat('plaster', { rep: 0.4, color: '#c8bca8' }), { parent: tower });
    tower.position.set(-14, -12, gz - 60);
    world.scene.add(tower);
    add(world, bx(60, 10, 30, 0, -6, gz - 30), mat('brick', { rep: 0.3, color: '#7a5a4c' }));
    // the table under the window, the chair, the diary open, a pencil
    const deskY = 0.74;
    const tb = merge([bx(1.1, 0.04, 0.65, 0, deskY, 0), bx(0.05, deskY, 0.05, -0.5, deskY / 2, -0.28), bx(0.05, deskY, 0.05, 0.5, deskY / 2, -0.28), bx(0.05, deskY, 0.05, -0.5, deskY / 2, 0.28), bx(0.05, deskY, 0.05, 0.5, deskY / 2, 0.28)]);
    add(world, tb, mat('woodDark', { rep: 1, rough: 0.55, color: '#b08a68', pbr: true }), { pos: [0.1, 0, gz + 0.75] });
    const pg = diaryPages(5);
    const pageL = pg.clone(), pageR = pg.clone();
    pageL.repeat.set(0.5, 1);
    pageR.repeat.set(0.5, 1);
    pageR.offset.set(0.5, 0);
    pageL.needsUpdate = pageR.needsUpdate = true;
    const dia = openBook({ pages: [pageL, pageR], pw: 0.115, ph: 0.155, th: 0.012, coverTex: 'diaryCover', coverCol: '#ffffff' });
    dia.position.set(0.05, deskY + 0.02, gz + 0.85);
    dia.rotation.y = 0.25;
    world.scene.add(dia);
    const pc = merge([toNI(new T.CylinderGeometry(0.0035, 0.0035, 0.15, 6).rotateZ(Math.PI / 2))]);
    add(world, tint(pc, '#7a2a1e'), plain('#ffffff', 0.6, 0, { vertexColors: true }), { pos: [0.24, deskY + 0.024, gz + 0.74], ry: 0.9 });
    const chair = merge([bx(0.42, 0.04, 0.42, 0, 0.45, 0), bx(0.04, 0.45, 0.04, -0.19, 0.225, -0.19), bx(0.04, 0.45, 0.04, 0.19, 0.225, -0.19), bx(0.04, 0.45, 0.04, -0.19, 0.225, 0.19), bx(0.04, 0.9, 0.04, 0.19, 0.45, 0.19), bx(0.04, 0.9, 0.04, -0.19, 0.45, 0.19), bx(0.42, 0.3, 0.03, 0, 0.75, 0.19)]);
    add(world, chair, mat('woodDark', { rep: 2, rough: 0.6, color: '#9a7458', pbr: true }), { pos: [0.1, 0, gz + 1.45], ry: 0.15 });
    // boxes and a sack in the shadows, a washing line
    add(world, merge([bx(0.5, 0.4, 0.4, -2, 0.2, -1.5), bx(0.4, 0.3, 0.35, -2.1, 0.55, -1.45, 0.3), bx(0.6, 0.35, 0.45, 2.0, 0.17, -3.2)]), mat('boards', { rep: 1, color: '#6a5444' }));
    // the morning sun through the little window: a shaft of light on the table
    const sunDir = [0.25, 0.45, -1];
    sunLight(world, sunDir, '#ffe2b8', 3.6, { shadow: true, extent: 5, at: [0, 1, gz + 1], map: 2048, nb: 0.01, bias: -0.0003 });
    world.hemi.color.set('#a08a74');
    world.hemi.intensity = 1.3;
    lamp(world, [0.1, 0.9, gz + 1.3], '#ffd0a0', 0.7, 1.2, { range: 8 });
    lamp(world, [0.2, 0.3, gz + 2.4], '#e8b890', 0.5, 1.5, { range: 8 });
    // daylight spilling in round the window: the gable wall, the rafters and the floor pick it up
    lamp(world, [0, 1.7, gz + 0.5], '#f0dcc0', 0.9, 1.5, { range: 12 });
    lamp(world, [0, 2.9, gz + 3.2], '#c8b09a', 0.35, 1.5, { range: 10 });
    const Ld = new T.Vector3(...sunDir).normalize();
    const a = [0, 1.57, gz - 0.2];
    beams(world, [{ a, b: [a[0] - Ld.x * 2.3, a[1] - Ld.y * 2.3, a[2] - Ld.z * 2.3], r0: 0.4, r1: 0.5, amt: 0.2 }], { color: '#ffe8c8', fadeA: 0.04, fadeB: 0.7, noise: 0.5 });
    motes(world, { box: [-0.8, 0.9, 0.5, 2.1, gz, gz + 2.5], count: 800, size: 0.0035, gain: 2.6, color: '#fff0d8', speed: 0.006, lit: (x, y, z) => {
      const dx = x - a[0], dy = y - a[1], dz = z - a[2];
      const tt = -(dx * Ld.x + dy * Ld.y + dz * Ld.z);
      const d2 = (x - (a[0] - Ld.x * tt)) ** 2 + (y - (a[1] - Ld.y * tt)) ** 2 + (z - (a[2] - Ld.z * tt)) ** 2;
      return Math.exp(-d2 / 0.08);
    } });
    camRig(world, [
      { p: [0.9, 1.3, gz + 2.6], l: [-0.05, 1.05, gz + 0.3], fov: 38 },
      { p: [0.55, 1.12, gz + 1.75], l: [0.02, 0.8, gz + 0.7], fov: 36 },
    ], { breath: 0.003 });
    world.grade = { sat: 0.4, contrast: 1.12, htint: [0.035, 0.02, -0.004], stint: [0, 0.006, 0.02], exposure: 1.02 };
    return world;
  };

  /* ------------------------------------------------------------------ ruins */
  /* charred timber: dark, with glowing cracks where embers remain */
  TDEF.charred = () => {
    const S = 512, R = W3.rng(161);
    const c = cv(S), g = c.getContext('2d');
    g.fillStyle = '#141210';
    g.fillRect(0, 0, S, S);
    // alligatored char: blocks separated by cracks
    for (let y = 0; y < S; y += 22 + R() * 10) {
      let x = 0;
      while (x < S) {
        const w = 18 + R() * 40;
        const v = 20 + R() * 26;
        g.fillStyle = rgb(v, v * 0.95, v * 0.9);
        g.fillRect(x + 2, y + 2, w - 3, 20);
        x += w;
      }
    }
    specks(g, S, R, 3000, '90,86,80', 0.1, 0.4, 1, 2);
    return { c };
  };
  /* benches: rows of plain wooden pews, some overturned or scattered */
  function pewGeo() {
    const parts = [bx(3.2, 0.06, 0.4, 0, 0.45, 0), bx(3.2, 0.5, 0.05, 0, 0.72, -0.2, 0, -0.12), bx(0.06, 0.45, 0.45, -1.55, 0.225, 0), bx(0.06, 0.45, 0.45, 1.55, 0.225, 0), bx(3.2, 0.04, 0.3, 0, 0.8, 0.3)];
    return merge(parts);
  }
  /* ---- 'synagogue': v: interior (Bucharest, 21-23 January 1941) | exterior (the Great Synagogue of Warsaw, 16 May 1943) */
  B.synagogue = (P) => (P.v === 'exterior' ? synagogueOut(P) : synagogueIn(P));
  function synagogueIn(P) {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 36, near: 0.05, fog: '#6a6866', fogD: 0.016, hfD: 0.02, hfK: 0.25, sky: '#c0c4c8', gnd: '#4a4038', hemi: 1.25 });
    sky(world, { zen: '#454b54', hor: '#80848a', cLit: '#8e9296', cDark: '#50565e', cov: 0.92, seed: 81, haze: 0.2 });
    // a low winter sun from the south-west, through the empty windows on the right
    const sunV = [0.72, 0.42, -0.3];
    sunLight(world, sunV, '#e4e0d8', 2.6, { shadow: true, extent: 24, at: [0, 4, -10] });
    const Lh = 26, Wh = 16, Hh = 12;
    const z0 = 4;
    const wallM = mat('plaster', { rep: 0.3, rough: 0.95, bump: 1.4, color: '#b4a898', vc: true });
    // the fire has blackened the walls from the top down; the window heads carry the heaviest soot
    const sootGrade = (g) => {
      const p = g.attributes.position, ca = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = W3.fbm(x * 0.3 + z * 0.3, y * 0.4, 3);
        const k = lerp(1, 0.16 + n * 0.12, sstep(2.5 + n * 3, 10.5, y)) * (0.86 + n * 0.2);
        ca.set([k, k * 0.97, k * 0.93], i * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(ca, 3));
      return g;
    };
    const wins = [];
    for (let i = 0; i < 5; i++) wins.push({ x: 2.5 + i * 4.6, y: 3.2, w: 1.8, h: 6.2, arch: true });
    const top = (len, seed) => (x) => Hh - Math.abs(W3.fbm(x * 0.25 + seed, seed, 3) - 0.5) * 3.2 - (x > len * 0.6 && x < len * 0.8 ? 2.2 : 0);
    for (const s of [-1, 1]) {
      const p = panel(Lh, Hh, { depth: 0.7, holes: wins, top: top(Lh, s * 3), topN: 30 });
      p.rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2);
      if (s < 0) p.translate(-Wh / 2 - 0.7, 0, z0);
      else p.translate(Wh / 2 + 0.7, 0, z0 - Lh);
      add(world, sootGrade(p), wallM);
    }
    // the east wall: the ark niche, a round window above
    const east = panel(Wh + 1.4, Hh, { depth: 0.8, holes: [{ x: (Wh + 1.4) / 2 - 2.2, y: 0.02, w: 4.4, h: 7.4, arch: true }], top: top(Wh, 7), topN: 20 });
    east.translate(-(Wh + 1.4) / 2, 0, z0 - Lh - 0.8);
    add(world, sootGrade(east), wallM);
    add(world, sootGrade(merge([bx(4.9, 7.8, 0.3, 0, 3.9, z0 - Lh - 2.3), bx(0.3, 7.8, 1.6, -2.35, 3.9, z0 - Lh - 1.5), bx(0.3, 7.8, 1.6, 2.35, 3.9, z0 - Lh - 1.5), bx(4.9, 0.3, 1.6, 0, 7.75, z0 - Lh - 1.5)])), wallM);
    add(world, merge([bx(5.4, 0.3, 2.2, 0, 0.15, z0 - Lh - 1.4), bx(4.8, 0.3, 1.6, 0, 0.45, z0 - Lh - 1.7)]), mat('fieldstone', { rep: 0.6, color: '#8a8278' }));
    // soot over every window
    const sm = sootMat();
    const sootG = [];
    for (const s of [-1, 1]) for (const q of wins) sootG.push(new T.PlaneGeometry(3.2, 5).rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2).translate(s * (Wh / 2 - 0.02), q.y + q.h + 1.5, s < 0 ? z0 - q.x - q.w / 2 : z0 - Lh + q.x + q.w / 2));
    add(world, merge(sootG), sm, { cast: false }).renderOrder = 2;
    // the women's gallery has burned away: only charred joists stand out from the walls above the iron columns
    const gal = [];
    for (const s of [-1, 1]) {
      for (let z = z0 - 2; z > z0 - Lh + 1.5; z -= 1.1) if (R() < 0.7) gal.push(bx(2.6 * (0.3 + R() * 0.7), 0.22, 0.18, s * (Wh / 2 - 1.3 * (0.3 + R() * 0.4)), 5.2 - R() * 0.2, z, 0, 0, s * (R() - 0.5) * 0.2));
      gal.push(bx(0.26, 0.34, Lh - 4, s * (Wh / 2 - 2.6), 5.05, z0 - Lh / 2 - 1));
    }
    add(world, merge(gal), mat('charred', { rep: 1, rough: 0.95, color: '#8a8480' }));
    const cols = [];
    for (const s of [-1, 1]) for (let z = z0 - 3; z > z0 - Lh + 2; z -= 3.3) cols.push(merge([cy(0.13, 0.11, 5.05, 10), toNI(new T.CylinderGeometry(0.24, 0.13, 0.3, 10).translate(0, 4.9, 0))]).translate(s * (Wh / 2 - 2.6), 0, z));
    add(world, merge(cols), plain('#2a2826', 0.6, 0.5, { pbr: true }));
    // the roof trusses: charred beams against the sky, some fallen
    const tr = [];
    for (let k = 0; k < 7; k++) {
      const z = z0 - 1.5 - k * 3.6;
      const broken = R() < 0.35;
      tr.push(bx(Wh + 1.2, 0.35, 0.3, broken ? -2 : 0, Hh + 0.2, z, 0, 0, broken ? 0.08 : 0));
      if (R() < 0.7) for (const s of [-1, 1]) tr.push(bx(0.28, 5.2, 0.26, s * (Wh / 4), Hh + 2.2, z, 0, 0, s * 1.05));
      if (R() < 0.6) tr.push(bx(0.24, 2.6, 0.24, 0, Hh + 1.4, z));
    }
    for (let k = 0; k < 4; k++) tr.push(bx(0.3, 0.3, 8 + R() * 6, (R() - 0.5) * 8, Hh + 1 + R() * 2, z0 - 6 - R() * 12, 0, R() * 0.3, (R() - 0.5) * 0.4));
    // fallen beams on the floor
    for (let k = 0; k < 9; k++) tr.push(bx(0.3, 0.28, 3 + R() * 6, (R() - 0.5) * 11, 0.3 + R() * 0.8, z0 - 3 - R() * 20, (R() - 0.5) * 2, (R() - 0.5) * 0.5, (R() - 0.5) * 0.4));
    add(world, merge(tr), mat('charred', { rep: 1.2, rough: 0.95, color: '#aaa6a0' }));
    // floor: ash and debris over the boards; pews in disorder
    terrain(world, { w: 60, d: 60, cz: z0 - 14, nx: 60, nz: 60, h: (x, z) => Math.max(0, W3.fbm(x * 0.2, z * 0.2, 3) - 0.55) * 0.9, mat: mat('mud', { rep: 1 / 3, rough: 0.95, color: '#8a8480' }) });
    const pl = [];
    for (let r = 0; r < 7; r++)
      for (const s of [-1, 1]) {
        const x = s * 3.4 + (R() - 0.5) * 0.6, z = z0 - 5 - r * 2.3;
        const knock = R();
        pl.push(M4(x, knock < 0.25 ? 0.45 : 0, z, (R() - 0.5) * (knock < 0.5 ? 0.9 : 0.12), 1, knock < 0.25 ? -1.4 : 0, knock < 0.25 ? 0.2 : 0));
      }
    inst(world, pewGeo(), mat('charred', { rep: 1.5, rough: 0.95, color: '#c8bcb0' }), pl, { cast: true });
    rubble(world, [[-5, z0 - 20, 3, 1.2], [5.5, z0 - 12, 2.5, 0.9], [0, z0 - 23, 3.5, 1.4], [-6.5, z0 - 8, 2, 0.8]]);
    // embers still glowing in the debris, wisps of smoke, ash and snow falling through the open roof
    const em = [];
    for (let i = 0; i < 44; i++) em.push({ x: (R() - 0.5) * 12, y: 0.12 + R() * 0.35, z: z0 - 4 - R() * 20, s: 0.3 + R() * 1.1, c: [1.6, 0.5, 0.12], a: 0.6, fl: 0.4 });
    glows(world, em);
    const Lf = [];
    for (let i = 0; i < 3; i++) Lf.push(lamp(world, [(R() - 0.5) * 8, 0.6, z0 - 8 - i * 6], '#ff7a30', 1.3, 2, { range: 14 }));
    const LfI = Lf[0].intensity;
    world.on((t) => Lf.forEach((L, i) => (L.intensity = LfI * (0.8 + 0.2 * Math.sin(t * 5 + i * 2) * Math.sin(t * 2.3 + i)))));
    // the sun through the empty windows on the right, slanting across the nave in the smoke
    const sd = new T.Vector3(...sunV).normalize();
    const shafts = [];
    for (const q of wins) {
      const z = z0 - Lh + q.x + q.w / 2;
      const A = [Wh / 2 + 0.2, q.y + q.h * 0.55, z];
      shafts.push({ a: A, b: [A[0] - sd.x * 16, A[1] - sd.y * 16, A[2] - sd.z * 16], r0: 0.75, r1: 1.0, amt: 0.07 });
    }
    beams(world, shafts, { color: '#e8e4dc', fadeA: 0.04, fadeB: 0.8, noise: 0.55 });
    mist(world, { area: [-7, 7, z0 - 24, z0 - 2], y: 0.1, dy: 1.6, size: 6, color: '#6a4a38', alpha: 0.2, count: 24, drift: [0.15, 0], near: 3 });
    smokeCols(world, [{ x: -3, y: 0.5, z: z0 - 14, size: 2, rise: 18, life: 14, dark: 0.3, alpha: 0.25, spread: 3, topLit: 0.3 }, { x: 4, y: 0.5, z: z0 - 19, size: 2.5, rise: 20, life: 16, dark: 0.3, alpha: 0.22, spread: 3, topLit: 0.3 }], { per: 18, wind: [0.4, 0, -0.2], top: '#8a8a8a' });
    snowfall(world, { count: 1400, box: 16, height: 14, speed: 0.6, size: 0.025, color: '#b8b8b8', alpha: 0.7, wind: [0.2, -0.1] });
    camRig(world, [
      { p: [-0.6, 1.72, z0 - 0.5], l: [0.3, 5.6, z0 - Lh], fov: 38 },
      { p: [-0.2, 1.78, z0 - 4.5], l: [0.2, 6.2, z0 - Lh], fov: 37 },
    ]);
    world.grade = { sat: 0.3, contrast: 1.14, htint: [0.02, 0.01, 0.0], stint: [0, 0.006, 0.02] };
    return world;
  }
  function synagogueOut(P) {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, near: 0.1, fog: '#4a3e3a', fogD: 0.012, hfD: 0.02, hfK: 0.2, sky: '#8a7068', gnd: '#2a2220', hemi: 0.55 });
    const sunDir = [0.6, 0.08, -1];
    sky(world, { zen: '#1e1c24', hor: '#8a4a30', sunDir, sunCol: '#ff8848', glow: 0.9, cLit: '#8a5a48', cDark: '#2a2228', cov: 0.65, seed: 82, haze: 0.12, glowDir: [-0.5, 0, -1], glowCol: '#6a2a10', glowPow: 4 });
    sunLight(world, sunDir, '#ff9a60', 1.6, { shadow: true, extent: 40, at: [0, 5, -20] });
    fogGlow(world, sunDir, '#6a3418', 5);
    const hgt = (x, z) => 0;
    terrain(world, { w: 400, d: 400, cz: -100, nx: 40, nz: 40, h: hgt, mat: mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#8a8078' }) });
    const S = S3();
    const sq = new T.PlaneGeometry(60, 50).rotateX(-Math.PI / 2).translate(0, 0.01, 0);
    const su = sq.attributes.uv;
    for (let i = 0; i < su.count; i++) su.setXY(i, su.getX(i) * 60, su.getY(i) * 50);
    add(world, sq, S.surfMat('setts', 0.5, { bump: 1.6, mat: { color: '#9a9088', roughness: 0.85 } }), { cast: false });
    // the ruin: a neoclassical front with a portico of four columns, the dome gone
    const stone = mat('plaster', { rep: 0.3, rough: 0.92, bump: 1.2, color: '#b8ac9c' });
    const fz = -26;
    const front = panel(40, 16, { depth: 1.2, holes: [0, 1, 2, 3, 4, 5].filter((i) => i !== 2 && i !== 3).map((i) => ({ x: 3 + i * 6, y: 4, w: 2.4, h: 7, arch: true })).concat([{ x: 17.4, y: 0.02, w: 5.2, h: 8, arch: true }]), top: (x) => 16 - (x > 26 ? (x - 26) * 0.55 : 0) - Math.abs(W3.fbm(x * 0.3, 3, 3) - 0.5) * 2.5, topN: 30 });
    front.translate(-20, 0, fz);
    add(world, front, stone);
    // side walls and the burnt interior
    for (const s of [-1, 1]) {
      const sw = panel(30, 14, { depth: 1.0, holes: [0, 1, 2, 3].map((i) => ({ x: 3 + i * 6.6, y: 4, w: 2.2, h: 6.5, arch: true })), top: (x) => 14 - Math.abs(W3.fbm(x * 0.25 + s, 5, 3) - 0.5) * 5 - (x > 18 ? (x - 18) * 0.5 : 0), topN: 24 });
      sw.rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2);
      if (s < 0) sw.translate(-20, 0, fz);
      else sw.translate(19, 0, fz - 30);
      add(world, sw, stone);
    }
    // the portico: four columns (two broken), steps, the fallen pediment
    const colG = [];
    const shaft = new T.CylinderGeometry(0.55, 0.62, 9, 20, 1);
    const flute = shaft.attributes.position;
    for (let i = 0; i < flute.count; i++) {
      const x = flute.getX(i), z = flute.getZ(i), a = Math.atan2(z, x);
      const k = 1 - 0.04 * Math.max(0, Math.cos(a * 20));
      flute.setX(i, x * k);
      flute.setZ(i, z * k);
    }
    shaft.computeVertexNormals();
    [-6, -2.2, 2.2, 6].forEach((x, i) => {
      const h = i === 1 ? 5.5 : i === 3 ? 3.2 : 9;
      const g = boxUV(toNI(shaft.clone().scale(1, h / 9, 1).translate(x, 1.2 + h / 2, fz + 4.5)));
      colG.push(g);
      colG.push(bx(1.6, 0.5, 1.6, x, 1.45, fz + 4.5));
      if (h === 9) colG.push(bx(1.7, 0.6, 1.7, x, 10.5, fz + 4.5));
    });
    colG.push(bx(16, 0.9, 1.8, -3.5, 11.2, fz + 4.5, 0, 0, 0.04));
    for (let k = 0; k < 4; k++) colG.push(bx(18 - k, 0.3, 7 - k * 0.8, 0, 0.15 + k * 0.3, fz + 3.5 + k * 0.4));
    add(world, merge(colG), stone);
    // the dome is gone: only the jagged drum rises behind the front
    const drum = panel(40, 7, { depth: 0.9, top: (x) => 7 - Math.abs(W3.fbm(x * 0.4, 9, 3) - 0.5) * 9 - (x > 22 ? 4 : 0), topN: 40 });
    const dp = drum.attributes.position;
    for (let i = 0; i < dp.count; i++) {
      const a = (dp.getX(i) / 40) * TAU, r = 9 + dp.getZ(i);
      dp.setXYZ(i, Math.cos(a) * r, dp.getY(i) + 14, fz - 14 + Math.sin(a) * r);
    }
    drum.computeVertexNormals();
    add(world, drum, stone);
    rubble(world, [[-8, fz + 8, 6, 2.2, 400], [9, fz + 7, 5, 1.8, 320], [0, fz - 6, 10, 4, 500], [14, fz - 20, 8, 3, 360]]);
    // the district burning around: smoke columns lit from below, glow on the clouds
    smokeCols(world, [
      { x: -8, y: 8, z: fz - 16, size: 12, rise: 80, life: 20, dark: 0.08, lit: 0.8, alpha: 0.9, spread: 3.2, topLit: 0.3 },
      { x: 30, y: 4, z: fz - 60, size: 14, rise: 110, life: 24, dark: 0.07, lit: 0.9, alpha: 0.85, spread: 3.4, topLit: 0.3 },
      { x: -40, y: 4, z: fz - 80, size: 16, rise: 120, life: 26, dark: 0.07, lit: 0.9, alpha: 0.85, spread: 3.4, topLit: 0.3 },
    ], { per: 36, wind: [2, 0, -0.3], lit: '#ff5a1c', top: '#5a4640' });
    glows(world, [{ x: -8, y: 4, z: fz - 14, s: 30, c: [1.3, 0.4, 0.1], a: 0.4 }, { x: 30, y: 2, z: fz - 60, s: 40, c: [1.3, 0.4, 0.1], a: 0.35 }]);
    // the tenements burning on the left of the square throw a flickering light across the portico
    const fl = lamp(world, [-24, 7, fz + 16], '#ff8a40', 0.9, 16, { range: 70 });
    const flI = fl.intensity;
    world.on((t) => (fl.intensity = flI * (0.85 + 0.15 * Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1))));
    glows(world, [{ x: -30, y: 6, z: fz + 16, s: 26, c: [1.2, 0.4, 0.1], a: 0.28, fl: 0.2 }]);
    embers(world, { area: [-14, 0, fz - 20, fz - 8], y: 6, rise: 20, count: 120, size: 0.18, wind: 1 });
    // tenements on the square, gutted
    cityBlock(world, [
      { x: -52, z: fz + 6, ry: 0, w: 26, floors: 4, style: 'tenement', seed: 91, tint: '#8a7a6a', ruin: 0.5 },
      { x: 26, z: fz + 6, ry: 0, w: 24, floors: 5, style: 'plaster', seed: 92, tint: '#9a8a7a', ruin: 0.6 },
      { x: -40, z: 30, ry: Math.PI / 2, w: 22, floors: 4, style: 'tenement', seed: 93, tint: '#7a6a5a', ruin: 0.35 },
    ], { seed: 7 });
    camRig(world, [
      { p: [-9, 1.5, 22], l: [-1, 7, fz] },
      { p: [-6.5, 1.8, 15], l: [0, 7.5, fz] },
    ], { fov: 34 });
    world.grade = { sat: 0.42, contrast: 1.16, htint: [0.045, 0.014, -0.01], stint: [0, 0.004, 0.018] };
    return world;
  }
  TDEF.ripples = () => {
    // rain rings on standing water (bump)
    const S = 256, R = W3.rng(171);
    const c = cv(S), g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S, r = 3 + R() * 16;
      wrap(S, x, y, r + 3, (X, Y) => {
        g.strokeStyle = `rgba(255,255,255,${0.2 + R() * 0.3})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(X, Y, r, 0, TAU);
        g.stroke();
        g.strokeStyle = `rgba(0,0,0,${0.15 + R() * 0.2})`;
        g.beginPath();
        g.arc(X, Y, r + 2, 0, TAU);
        g.stroke();
      });
    }
    return { c };
  };
  /* masonry rubble mounds: [x, z, radius, height, count] */
  function rubble(world, list, o = {}) {
    const g = new T.DodecahedronGeometry(0.25, 0);
    const gg = boxUV(toNI(g), 2);
    const mats = [], cols = [];
    const c = new T.Color();
    list.forEach((q, j) => {
      const n = q[4] || 220;
      for (let i = 0; i < n; i++) {
        const a = hh(j * 91 + i * 1.7) * TAU, rr = Math.sqrt(hh(j * 37 + i * 2.3)) * q[2];
        const hgt = q[3] * Math.pow(1 - rr / q[2], 1.3);
        const sc = 0.5 + hh(i * 3.1 + j) * 1.8;
        const x = q[0] + Math.cos(a) * rr, z = q[1] + Math.sin(a) * rr;
        mats.push(M4(x, world.height(x, z) + hgt * hh(i * 5.3 + j) + 0.05, z, hh(i) * 3, [sc * (0.7 + hh(i * 7)), sc * 0.55, sc], hh(i * 2) * 3, hh(i * 3) * 3));
        const t = hh(i * 11 + j);
        cols.push(c.set(t < 0.3 ? o.c1 || '#9a6a54' : t < 0.6 ? o.c2 || '#b0a898' : t < 0.85 ? '#8a847a' : '#5a5650').clone());
      }
    });
    return inst(world, gg, mat('plaster', { rep: 2, rough: 0.95, bump: 1 }), mats, { cast: true, colors: cols });
  }

  /* ---- 'oradour': Oradour-sur-Glane as it remains — roofless houses, the tram poles and wires, the car */
  B.oradour = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, fog: '#8a8c8a', fogD: 0.011, hfD: 0.008, hfK: 0.25, sky: '#b8bcbe', gnd: '#4a4a3a', hemi: 1.15 });
    sky(world, { zen: '#586068', hor: '#9ea2a4', cLit: '#a8acae', cDark: '#666c72', cov: 0.95, seed: 83, haze: 0.2 });
    sunLight(world, [0.4, 0.75, 0.3], '#dfe2e6', 0.9, { shadow: true, extent: 40, at: [0, 0, -18] });
    const hgt = (x, z) => (W3.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.8 * sstep(6, 20, Math.abs(x));
    terrain(world, { w: 500, d: 500, cz: -150, nx: 100, nz: 100, h: hgt, mat: mat('grassGround', { rep: 1 / 3, vc: true, rough: 0.95, color: '#c8c8b0' }), col: (x, z) => { const k = 0.7 + W3.fbm(x * 0.06, z * 0.06, 3) * 0.5; return [k, k, k * 0.9]; } });
    // the street: old tarmac, worn and grown over at the edges, tram rails still in it
    const road = new T.PlaneGeometry(7, 160).rotateX(-Math.PI / 2).translate(0, 0.02, -60);
    const ru = road.attributes.uv;
    for (let i = 0; i < ru.count; i++) ru.setXY(i, ru.getX(i) * 7, ru.getY(i) * 160);
    add(world, road, mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#8a8680' }), { cast: false });
    const rails = [];
    for (const dx of [-0.5, 0.5]) rails.push(bx(0.06, 0.02, 160, 1.6 + dx, 0.03, -60));
    add(world, merge(rails), plain('#5a4032', 0.6, 0.5, { pbr: true }));
    // roofless stone houses both sides, window holes, soot, beams stubs
    const hm = houseMats({ wall: 'fieldstone', wallCol: '#c8c0b0', wallRep: 0.4 });
    const pick = (i, r) => ({ M: hm, w: 7 + r() * 5, d: 9 + r() * 3, h: 5.2 + (i % 3 === 0 ? 2.8 : 0), roof: 'none', gap: 0.5 + r() * 3, door: true, open: 0, shut: false, upper: true });
    const oM = hm;
    void oM;
    for (const side of [-1, 1]) {
      let z = 14;
      let i = 0;
      while (z > -95) {
        const q = pick(i, R);
        const win = [];
        const face = side < 0 ? 'right' : 'left';
        for (let k = 0; k < Math.floor((q.w - 1) / 2.2); k++) {
          win.push({ side: face, x: 0.9 + k * 2.2, y: 1.1, w: 1.0, h: 1.4 });
          win.push({ side: face, x: 0.9 + k * 2.2, y: 3.6, w: 0.9, h: 1.3 });
        }
        const hs = house({ M: q.M, w: q.d, d: q.w, h: q.h, roof: 'gable', seed: 200 + i * 2 + (side > 0 ? 1 : 0), win, ruin: { amt: 0.3 + R() * 0.5 }, plinth: false });
        const x = side * (5 + q.d / 2);
        hs.position.set(x, hgt(x, z - q.w / 2) - 0.05, z - q.w / 2);
        world.scene.add(hs);
        // soot above the openings, the dark inside
        const sg = [];
        for (const wq of win) sg.push(new T.PlaneGeometry(1.8, 2.4).rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2).translate(x - side * (q.d / 2 + 0.02), wq.y + wq.h + 0.9, z - q.w / 2 - (side < 0 ? 1 : -1) * (wq.x + wq.w / 2 - q.w / 2)));
        add(world, merge(sg), sootMat(), { cast: false }).renderOrder = 2;
        z -= q.w + q.gap;
        i++;
      }
    }
    // grass and nettles inside and along the walls
    grass(world, { count: 3500, seed: 13, h: [0.15, 0.6], w: 0.5, c0: '#6a7a4a', c1: '#a0a070', place: (r) => { const x = (r() < 0.5 ? -1 : 1) * (3.2 + r() * 12), z = 12 - r() * 100; return [x, z]; } });
    // the tram poles with their sagging wires
    const poles = [], wires = [];
    let prev = null;
    for (let z = 10; z > -95; z -= 28) {
      const x = -4.2;
      poles.push(merge([cy(0.11, 0.07, 8.5, 8), bx(6.2, 0.1, 0.1, 3.0, 7.6, 0), cyAB([0, 6.6, 0], [2.2, 7.6, 0], 0.03, 0.03, 4)]).translate(x, hgt(x, z), z));
      if (prev) wires.push([prev[0] + 5.6, 7.3, prev[2]], [x + 5.6, 7.3, z]);
      prev = [x, 0, z];
    }
    add(world, merge(poles), plain('#4a3e36', 0.8, 0.3, { pbr: true }));
    const P2 = [];
    for (let i = 0; i < wires.length; i += 2) {
      const a = wires[i], b = wires[i + 1];
      for (let k = 0; k < 12; k++) {
        const u0 = k / 12, u1 = (k + 1) / 12, sag = (u) => -Math.sin(Math.PI * u) * (1.2 + (i % 4) * 0.4);
        P2.push([lerp(a[0], b[0], u0), a[1] + sag(u0), lerp(a[2], b[2], u0)], [lerp(a[0], b[0], u1), a[1] + sag(u1), lerp(a[2], b[2], u1)]);
      }
    }
    wireMesh(world, P2, { r: 0.012, col: '#2a2420' });
    // the doctor's car, burnt and rusted where it stopped
    const car = carWreck();
    car.position.set(2.6, 0.02, -9);
    car.rotation.y = -Math.PI / 2 + 0.08;
    world.scene.add(car);
    aoDecal(world, 2.6, -9, 5, 2.4, { a: 0.6, rot: 0.08 });
    // the church at the end of the street: the nave roofless, the belfry standing
    const ch = church({ M: houseMats({ wall: 'fieldstone', wallCol: '#b8b0a4', roofTex: 'tiles' }), ruin: true });
    ch.position.set(-6, 0, -112);
    ch.rotation.y = Math.PI / 2;
    world.scene.add(ch);
    const trees = [];
    for (let i = 0; i < 24; i++) trees.push([(R() < 0.5 ? -1 : 1) * (22 + R() * 30), -R() * 120, 0.8 + R() * 0.5]);
    plant(world, 'broad', trees, { seed: 55, h: 12, leaf: 'leafSummer', leafTint: '#a8b890', card: 2.2, variants: 2, cast: false });
    camRig(world, [
      { p: [-0.8, 1.65, 12], l: [0.8, 2.2, -40] },
      { p: [-0.4, 1.68, 3], l: [1.0, 2.4, -40] },
    ], { fov: 34 });
    world.grade = { sat: 0.28, contrast: 1.12, stint: [0, 0.006, 0.02], htint: [0.01, 0.008, 0.004] };
    return world;
  };

  /* ---- 'erased': Lidice, June 1942 — a levelled field, foundation stubs, the pear tree, far smoke */
  B.erased = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 32, fog: '#5e5a56', fogD: 0.006, hfD: 0.01, hfK: 0.2, sky: '#9a9a98', gnd: '#4a4034', hemi: 1.45 });
    // a low sun breaking under the cloud bank beyond the tree: the tree stands dark against the pale band
    const sunDir = [-0.5, 0.12, -1];
    sky(world, { zen: '#181c22', hor: '#8a7c6c', sunDir, sunCol: '#e0a070', glow: 0.7, cLit: '#7a706a', cDark: '#23272d', cov: 0.9, seed: 84, haze: 0.16, soft: 0.4 });
    sunLight(world, sunDir, '#f0c090', 1.8, { shadow: true, extent: 44, at: [4, 0, -18] });
    fogGlow(world, sunDir, '#5a4028', 5);
    const hgt = (x, z) => (W3.fbm(x * 0.02, z * 0.02, 4) - 0.5) * 2.4;
    terrain(world, {
      w: 700, d: 700, cz: -200, nx: 140, nz: 140, h: hgt,
      mat: mat('dirt', { rep: 1 / 3, vc: true, rough: 0.95, bump: 1.3, color: '#b8ac9c' }),
      col: (x, z) => {
        const n = W3.fbm(x * 0.05 + 3, z * 0.05, 3);
        const k = 0.65 + n * 0.5;
        return [k, k * 0.96, k * 0.88];
      },
    });
    // stubs of foundations: low walls outlining the houses that stood here
    const fm = mat('fieldstoneDark', { rep: 0.5, rough: 0.95, color: '#a8a098' });
    const fs = [];
    for (let i = 0; i < 16; i++) {
      const cx = (R() - 0.5) * 60 + 6, cz = -8 - R() * 60;
      const w = 7 + R() * 5, d = 6 + R() * 3, ry = (R() - 0.5) * 0.3;
      const h = 0.25 + R() * 0.5;
      const rot = (x, z) => [cx + x * Math.cos(ry) - z * Math.sin(ry), cz + x * Math.sin(ry) + z * Math.cos(ry)];
      for (const [a, b] of [[[-w / 2, -d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [-w / 2, d / 2]], [[-w / 2, d / 2], [-w / 2, -d / 2]]]) {
        if (R() < 0.2) continue;
        const [x0, z0] = rot(...a), [x1, z1] = rot(...b);
        const L = Math.hypot(x1 - x0, z1 - z0) * (0.5 + R() * 0.5);
        const ang = Math.atan2(z1 - z0, x1 - x0);
        const hh2 = h * (0.5 + R());
        fs.push(bx(L, hh2, 0.55, 0, 0, 0).rotateY(-ang).translate((x0 + x1) / 2, hgt((x0 + x1) / 2, (z0 + z1) / 2) + hh2 / 2 - 0.1, (z0 + z1) / 2));
      }
    }
    add(world, merge(fs), fm);
    rubble(world, [[-4, -14, 4, 0.8, 160], [12, -22, 5, 1, 200], [-16, -34, 5, 0.9, 200], [4, -48, 6, 1.1, 240], [22, -40, 4, 0.7, 140]], { c1: '#8a6a54', c2: '#9a9488' });
    // young weeds already in the soil, sparse
    grass(world, { count: 2500, seed: 17, h: [0.12, 0.4], w: 0.45, c0: '#5a6440', c1: '#8a8a60', place: (r) => { const x = (r() - 0.5) * 90, z = 12 - r() * 90; return W3.fbm(x * 0.1, z * 0.1, 2) > 0.48 ? [x, z] : null; } });
    // the pear tree that survived
    plant(world, 'broad', [[9, -18, 1.15, 0.6]], { seed: 77, h: 8, leaf: 'leafSummer', leafTint: '#b8c098', card: 1.9, bole: 0.34, depth: 4, variants: 1, cast: true, stems: 3 });
    // smoke from fires far away on the horizon
    smokeCols(world, [
      { x: -80, y: 0, z: -300, size: 20, rise: 140, life: 30, dark: 0.1, lit: 0.1, alpha: 0.6, spread: 3.4, topLit: 0.3 },
      { x: 60, y: 0, z: -360, size: 24, rise: 160, life: 34, dark: 0.1, lit: 0.1, alpha: 0.5, spread: 3.4, topLit: 0.3 },
    ], { per: 30, wind: [3, 0, 0], top: '#6a625a' });
    mist(world, { area: [-60, 60, -150, 5], y: 0.2, dy: 1.5, size: 14, color: '#6a645e', alpha: 0.14, count: 30, drift: [0.2, 0], ground: hgt, near: 8 });
    camRig(world, [
      { p: [-3, hgt(-3, 10) + 1.1, 10], l: [8, 3.2, -18] },
      { p: [-1, hgt(-1, 4) + 1.2, 4], l: [8.6, 3.4, -18] },
    ], { fov: 32 });
    world.grade = { sat: 0.3, contrast: 1.16, htint: [0.03, 0.014, -0.004], stint: [0, 0.006, 0.02] };
    return world;
  };

  /* ---- 'farm': a Flanders farmyard at dusk in the drizzle (Le Paradis, 27 May 1940) — a helmet in the mud */
  B.farm = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 33, near: 0.05, fog: '#6a6c70', fogD: 0.014, hfD: 0.025, hfK: 0.3, sky: '#a4aab4', gnd: '#4a4238', hemi: 1.5 });
    // the last light comes low from the west, behind the camera and to the right, under the rain clouds
    const sunDir = [0.72, 0.13, 0.66];
    sky(world, { zen: '#2e343c', hor: '#8a8a8c', sunDir, sunCol: '#e0a070', glow: 0.6, cLit: '#8e8a88', cDark: '#3e4248', cov: 0.9, seed: 85, haze: 0.2 });
    sunLight(world, sunDir, '#e8b890', 1.7, { shadow: true, extent: 30, at: [-2, 0, -10], map: 1024 });
    fogGlow(world, sunDir, '#3a2e28', 5);
    const env = envMap('farm', '#2a3038', '#6a6664', '#1a1816');
    const hgt = (x, z) => (W3.fbm(x * 0.05, z * 0.05, 3) - 0.5) * 0.5 + (W3.fbm(x * 0.5, z * 0.5, 2) - 0.5) * 0.06;
    terrain(world, { w: 300, d: 300, cz: -100, nx: 150, nz: 150, h: hgt, mat: mat('mud', { rep: 1 / 3, vc: true, rough: 0.75, wet: 1, bump: 1.6, env, envI: 0.45 }), col: (x, z) => { const k = 0.7 + W3.fbm(x * 0.07, z * 0.07, 3) * 0.45; return [k, k * 0.96, k * 0.9]; } });
    const pud = [];
    for (let i = 0; i < 9; i++) pud.push([(R() - 0.5) * 14, 1 - R() * 16, 0.25 + R() * 0.9, 400 + i, 1 + R()]);
    patches(world, pud, mat('ripples', { rep: 1.2, rough: 0.12, metal: 0.1, pbr: true, bump: 0.6, color: '#3a3836', env, envI: 0.4 }), { lift: 0.012 });
    // the long barn: red brick, tiled roof, ventilation slits, big doors
    const bM = houseMats({ wall: 'brick', wallCol: '#c0a090', roofTex: 'tiles', roofCol: '#a89088' });
    const slits = [];
    for (let i = 0; i < 9; i++) slits.push({ side: 'front', x: 2 + i * 3.3, y: 2.2, w: 0.14, h: 0.9 });
    const barn = house({ M: bM, w: 32, d: 10, h: 4.6, roof: 'gable', pitch: 1.0, seed: 17, win: slits, door: { side: 'front', x: 14, w: 3.6, h: 3.6, open: 0 }, plinthCol: '#6a5a50', frameCol: '#3a2e24' });
    barn.position.set(-8, hgt(-8, -14), -16);
    barn.rotation.y = 0.28;
    world.scene.add(barn);
    const fh = house({ M: houseMats({ wall: 'brick', wallCol: '#b8a090', roofTex: 'tiles', roofCol: '#9a8a84' }), w: 14, d: 8, h: 5, roof: 'gable', pitch: 1.0, seed: 19, win: [{ side: 'front', x: 2, y: 1.2, w: 1.1, h: 1.4, shut: 'closed' }, { side: 'front', x: 5, y: 1.2, w: 1.1, h: 1.4, shut: 'open' }, { side: 'front', x: 10, y: 1.2, w: 1.1, h: 1.4, shut: 'closed' }], door: { side: 'front', x: 7.4, w: 1.1, h: 2.2, open: 0 }, chimney: [3, 0], shutCol: '#3a4a3e' });
    fh.position.set(16, hgt(16, -30), -30);
    fh.rotation.y = -0.4;
    world.scene.add(fh);
    const c = cart();
    c.position.set(3.6, hgt(3.6, -6), -6);
    c.rotation.y = 2.2;
    world.scene.add(c);
    // the helmet in the mud, tipped on its side
    const hm = helmet('brodie', { col: '#8a8464', rough: 0.45, env, envI: 0.6 });
    hm.position.set(0.3, hgt(0.3, 2.2) + 0.035, 2.2);
    hm.rotation.set(1.05, 0.7, 0.1);
    world.scene.add(hm);
    aoDecal(world, 0.3, 2.2, 0.6, 0.5, { a: 0.5 });
    // pollard willows and a wet hedge line
    const tl = [];
    for (let i = 0; i < 14; i++) tl.push([-30 + i * 7 + (R() - 0.5) * 2, -48 + (R() - 0.5) * 4, 0.7 + R() * 0.3]);
    plant(world, 'broad', tl, { seed: 61, h: 8, leaf: 'leafSummer', leafTint: '#8a9a78', card: 1.8, bole: 0.4, stems: 4, variants: 2, cast: false });
    rainfall(world, { count: 1600, box: 14, speed: 6.5, alpha: 0.22, color: '#a8b0b8', len: 0.4, wind: 0.6 });
    mist(world, { area: [-40, 40, -60, 0], y: 0.2, dy: 1.2, size: 12, color: '#5a5c60', alpha: 0.16, count: 30, drift: [0.3, 0], ground: hgt, near: 5 });
    camRig(world, [
      { p: [1.1, 0.4 + hgt(1.1, 3.8), 3.8], l: [-1.2, -1.5, -12], fov: 32 },
      { p: [1.15, 0.45 + hgt(1.15, 4.1), 4.1], l: [-1.5, -1.2, -12], fov: 32 },
      { p: [1.4, 0.95, 6.0], l: [-2.5, 1.5, -12], fov: 33 },
      { p: [1.6, 1.35, 7.4], l: [-4, 2.2, -18], fov: 34 },
    ], { ease: 0.6 });
    world.grade = { sat: 0.3, contrast: 1.13, stint: [0, 0.008, 0.026], htint: [0.024, 0.014, 0.0], exposure: 1.18 };
    return world;
  };

  /* ------------------------------------------------------------------ landscapes */
  /* the old fortress of Kamianets-Podilskyi: towers with conical roofs on a rock */
  function fortress(world, x0, z0, s) {
    const g = new T.Group();
    const st = mat('fieldstone', { rep: 0.3, rough: 0.95, color: '#b8ac9c' });
    const roof = mat('tin', { rep: 0.4, rough: 0.8, color: '#6a6a66' });
    const towers = [[-38, 0, 5, 20], [-22, 6, 4, 26], [-6, -4, 6, 18], [12, 4, 4.5, 24], [26, -2, 3.5, 16], [36, 8, 5, 21], [4, 14, 3, 30]];
    for (const [x, z, r, h] of towers) {
      add(null, boxUV(toNI(new T.CylinderGeometry(r * 0.92, r, h, 16).translate(x, h / 2, z))), st, { parent: g });
      add(null, boxUV(toNI(new T.ConeGeometry(r * 1.12, r * 2.2, 16).translate(x, h + r * 1.1, z))), roof, { parent: g });
    }
    const walls = [];
    for (let i = 0; i < towers.length - 2; i++) {
      const [xa, za] = towers[i], [xb, zb] = towers[i + 1];
      const L = Math.hypot(xb - xa, zb - za);
      walls.push(bx(L, 11, 2.2, 0, 0, 0).rotateY(-Math.atan2(zb - za, xb - xa)).translate((xa + xb) / 2, 5.5, (za + zb) / 2));
    }
    add(null, merge(walls), st, { parent: g });
    g.position.set(x0, world.height(x0, z0) + 20, z0);
    g.scale.setScalar(s || 1);
    world.scene.add(g);
    // the rock it stands on
    rocks(world, [[x0, world.height(x0, z0) + 4, z0, 32, 0, 0, 0], [x0 - 30, world.height(x0 - 30, z0) + 2, z0 + 10, 22], [x0 + 34, world.height(x0 + 34, z0) + 2, z0 - 6, 24]], { tex: 'limestone', rep: 0.05, detail: 3, rough: 0.3, colors: ['#9a9284', '#8a8274', '#9a9284'] });
    return g;
  }
  /* ---- 'field': Kamianets-Podilskyi, late August 1941 — long dry grass, a track, the fortress far off */
  B.field = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 32, fog: '#7a766e', fogD: 0.0022, hfD: 0.006, hfK: 0.06, sky: '#9a9ea4', gnd: '#5a4e3a', hemi: 1.0 });
    const sunDir = [0.9, 0.55, -0.35];
    sky(world, { zen: '#262a32', hor: '#9a9288', sunDir, sunCol: '#ffd8a0', glow: 0.6, cLit: '#8a8680', cDark: '#2e3238', cov: 0.82, seed: 86, haze: 0.1, soft: 0.45, scale: 0.7 });
    sunLight(world, sunDir, '#ffe0b0', 2.4, { shadow: true, extent: 40, at: [0, 0, -14] });
    fogGlow(world, sunDir, '#4a3e2c', 4);
    const trackX = (z) => Math.sin(z * 0.012) * 8 + z * 0.08;
    const hgt = (x, z) => (W3.fbm(x * 0.006 + 1, z * 0.006, 4) - 0.5) * 14 * sstep(20, 120, Math.hypot(x, z)) + (W3.fbm(x * 0.012, z * 0.012, 2) - 0.5) * 0.8;
    terrain(world, { w: 1800, d: 1600, cz: -620, nx: 220, nz: 200, h: hgt, mat: mat('dryGround', { rep: 1 / 3, vc: true, rough: 0.95, color: '#d8c8a0' }), col: (x, z) => { const k = 0.7 + W3.fbm(x * 0.01, z * 0.01, 3) * 0.5; return [k, k * 0.94, k * 0.8]; } });
    // the track: two wheel ruts through the grass
    {
      const g = new T.PlaneGeometry(1, 1, 24, 240);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
        const z = 20 - v * 600, dx = (u - 0.5) * 3.4, x = trackX(z) + dx;
        let rut = 0;
        for (const s0 of [-0.8, 0.8]) rut = Math.max(rut, Math.exp(-((dx - s0) ** 2) / 0.06));
        p.setXYZ(i, x, hgt(x, z) + 0.03 - rut * 0.06, z);
        uv.setXY(i, x, -z);
      }
      g.computeVertexNormals();
      add(world, g, mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#c0b098' }), { cast: false });
    }
    // long dry grass, swaying; thistles
    const vd = viewDist([{ p: [-1.6, 1.2, 8], l: [30, 4, -600] }, { p: [1.6, 1.3, 6], l: [30, 4, -600] }], 32, 160, 6);
    grass(world, {
      count: 6800, seed: 23, h: [0.55, 1.15], w: 0.8, c0: '#b0a064', c1: '#e8d098', wind: 0.18, wdir: [1, 0.2],
      place: (r) => {
        const z = 10 - Math.pow(r(), 1.6) * 150, x = (r() - 0.5) * (8 + (10 - z) * 1.2);
        if (Math.abs(x - trackX(z)) < 1.6 || vd(x, z) < 0) return null;
        return [x, z];
      },
    });
    // the fortress on its rock, far away across the valley, and a few trees
    fortress(world, 260, -900, 1.1);
    // hedgerows and orchard trees along the far field edges
    // a row of poplars along a lane crossing the fields
    const tl = [];
    for (let i = 0; i < 13; i++) {
      const x = -110 + i * 9 + (R() - 0.5) * 2;
      if (R() < 0.15) continue;
      tl.push([x, -150 - x * 0.3 + (R() - 0.5) * 2, 0.85 + R() * 0.3]);
    }
    plant(world, 'poplar', tl, { seed: 71, h: 20, leaf: 'leafSummer', leafTint: '#9aa07a', variants: 3, cast: false, windAmp: 0.06 });
    treeline(world, [[-500, -260], [-200, -250], [0, -275], [200, -262], [500, -280]], { h: 13, kind: 'broad', color: '#4a4c44', tileW: 90, y: null });
    treeline(world, [[-700, -520], [-300, -505], [100, -530], [700, -515]], { h: 16, kind: 'broad', color: '#5a5c56', tileW: 110, shift: 0.4 });
    camRig(world, [
      { p: [-1.8, hgt(-1.8, 8) + 1.15, 8], l: [26, 8, -600] },
      { p: [1.4, hgt(1.4, 6) + 1.3, 6], l: [30, 9, -600] },
    ], { fov: 32 });
    world.grade = { sat: 0.34, contrast: 1.15, htint: [0.035, 0.022, 0.0], stint: [0, 0.006, 0.022] };
    return world;
  };

  /* ---- 'ravine': Babi Yar, 29-30 September 1941 — the sandy ravine, belongings along the rim, wind */
  B.ravine = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, fog: '#8a8c8a', fogD: 0.009, hfD: 0.03, hfK: 0.08, hfB: -14, sky: '#b8bcbe', gnd: '#5a5040', hemi: 1.2 });
    sky(world, { zen: '#50585e', hor: '#9a9e9e', cLit: '#a8acae', cDark: '#60686e', cov: 0.95, seed: 87, haze: 0.18, drift: 0.03 });
    sunLight(world, [0.3, 0.7, 0.4], '#dfe2e6', 0.9, { shadow: true, extent: 40, at: [0, -2, -14], map: 1024 });
    // the ravine meanders to the left of the path; its walls are bare sand
    const rx = (z) => -14 + Math.sin(z * 0.03) * 6;
    const depth = 16;
    // runnels cut by rain down the bare sand of the walls
    const runnel = (x, z) => {
      const d = Math.abs(x - rx(z)) / 9;
      const wall = sstep(0.35, 0.7, d) * (1 - sstep(1.05, 1.3, d));
      const r = 0.5 + 0.5 * Math.sin(z * 1.25 + W3.fbm(x * 0.2, z * 0.2, 2) * 7);
      return wall * r * r;
    };
    const hgt = (x, z) => {
      const d = (x - rx(z)) / 9;
      const cut = depth * Math.exp(-Math.pow(Math.abs(d), 2.6));
      return -cut + (W3.fbm(x * 0.05, z * 0.05, 3) - 0.5) * 1.2 + (W3.fbm(x * 0.4, z * 0.4, 2) - 0.5) * 0.12 - runnel(x, z) * 0.7;
    };
    terrain(world, {
      w: 260, d: 300, cx: -10, cz: -110, nx: 200, nz: 230, h: hgt,
      mat: mat('sand', { rep: 1 / 3, vc: true, rough: 0.95, bump: 1.5, color: '#e0d4bc' }),
      col: (x, z, y) => {
        const slope = sstep(-1.2, -4, y);
        const n = W3.fbm(x * 0.08, z * 0.08, 3);
        const grassC = [0.55 + n * 0.2, 0.52 + n * 0.18, 0.36 + n * 0.1];
        const k = 1 - runnel(x, z) * 0.28;
        const sandC = [0.95 * k, 0.87 * k, 0.72 * k];
        return mixc(grassC, sandC, slope);
      },
    });
    // birches with yellow leaves and scrub along the rim
    const pathX = (z) => rx(z) + 16.5 + Math.sin(z * 0.11) * 0.5;
    const vd = viewDist([{ p: [pathX(12), 1.6, 12], l: [pathX(-40) - 6, 0, -40] }, { p: [pathX(3), 1.6, 3], l: [pathX(-46) - 6, 0, -46] }], 34, 140, 10);
    const bl = [], scrub = [];
    for (let i = 0; i < 160; i++) {
      const z = 20 - R() * 160, side = R() < 0.35 ? -1 : 1;
      const x = side < 0 ? rx(z) - 11 - R() * 30 : pathX(z) + 4 + R() * 40;
      if (vd(x, z) < 0) continue;
      (R() < 0.45 ? bl : scrub).push([x, z, 0.7 + R() * 0.5]);
    }
    plant(world, 'birch', bl, { seed: 91, h: 13, leaf: 'leafBirchAutumn', card: 1.5, variants: 3, windAmp: 0.2, leafShadow: false });
    grass(world, { count: 1400, seed: 29, h: [0.6, 1.4], w: 1.1, c0: '#5a5230', c1: '#8a7a44', wind: 0.12, cross3: true, place: (r) => { const q = scrub[Math.floor(r() * scrub.length)]; return q ? [q[0] + (r() - 0.5) * 3, q[1] + (r() - 0.5) * 3] : null; } });
    grass(world, { count: 5000, seed: 31, h: [0.2, 0.55], w: 0.55, c0: '#6a6440', c1: '#a09460', wind: 0.2, place: (r) => { const z = 16 - r() * 90, x = rx(z) + 9 + r() * 30; return hgt(x, z) > -0.8 && Math.abs(x - pathX(z)) > 1.3 ? [x, z] : null; } });
    // the path along the rim, and what was left on it
    {
      const g = new T.PlaneGeometry(1, 1, 8, 160);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
        const z = 20 - v * 140, x = pathX(z) + (u - 0.5) * 2.0;
        p.setXYZ(i, x, hgt(x, z) + 0.03, z);
        uv.setXY(i, x, -z);
      }
      g.computeVertexNormals();
      add(world, g, mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#d4c4a8' }), { cast: false });
    }
    const bags = [], bags2 = [], bds = [], cts = [];
    for (let z = 6; z > -70; z -= 1.3 + R() * 2.2) {
      const side = R() < 0.5 ? -1 : 1, x = pathX(z) + side * (1.3 + R() * 0.8);
      const y = hgt(x, z);
      const k = R();
      if (k < 0.3) bags.push([x, y + 0.01, z, R() * TAU, 0.9 + R() * 0.3]);
      else if (k < 0.45) bags2.push([x, y + 0.01, z, R() * TAU, 0.9 + R() * 0.3]);
      else if (k < 0.7) bds.push([x, y + 0.01, z, R() * TAU, 0.8 + R() * 0.4]);
      else cts.push([x, y + 0.02, z, R() * TAU, 0.9 + R() * 0.2]);
    }
    props(world, suitcase({ lie: true, col: '#8a6446' }), bags);
    props(world, suitcase({ lie: true, fibre: true, col: '#9a8a68', w: 0.55, h: 0.36 }), bags2);
    props(world, bundle({ col: '#b0a490', seed: 21, s: 0.4, tex: 'clothCheck' }), bds);
    props(world, coat({ col: '#5e5a54', seed: 23 }), cts.filter((_, i) => i % 2 === 0));
    props(world, coat({ col: '#6e5e4c', seed: 24, len: 0.95 }), cts.filter((_, i) => i % 2 === 1));
    // wind: leaves and papers along the ground
    blowing(world, { count: 70, area: [pathX(0) - 6, pathX(0) + 6, -40, 12], w: 0.06, h: 0.05, wind: [1.3, -0.2], lift: 0.4, mat: plain('#b89040', 0.9, 0, { side: T.DoubleSide }), colors: ['#c8a040', '#a88030', '#d8b050', '#8a7040'], ground: hgt });
    blowing(world, { count: 16, area: [pathX(0) - 2, pathX(0) + 3, -30, 10], wind: [1.0, -0.1], lift: 0.3, mat: mat('paperSheet', { rep: 1, rough: 0.9, side: T.DoubleSide }), ground: hgt });
    mist(world, { area: [-40, -2, -120, 10], y: -12, dy: 6, size: 16, color: '#9a9c9a', alpha: 0.16, count: 30, drift: [0.4, 0], ground: (x, z) => Math.max(-14, hgt(x, z)), near: 8 });
    camRig(world, [
      { p: [pathX(12) + 1.1, hgt(pathX(12) + 1.1, 12) + 1.45, 12], l: [pathX(-40) - 5, -1.6, -40] },
      { p: [pathX(4) + 1.0, hgt(pathX(4) + 1.0, 4) + 1.5, 4], l: [pathX(-46) - 5, -1.8, -46] },
    ], { fov: 34 });
    world.grade = { sat: 0.32, contrast: 1.12, htint: [0.025, 0.018, 0.0], stint: [0, 0.006, 0.02] };
    return world;
  };

  /* ---- 'road': the Bataan march, April 1942 — a tropical dirt road at noon, cogon grass, palms, dust */
  B.road = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, near: 0.05, fog: '#aaa290', fogD: 0.0085, hfD: 0.012, hfK: 0.2, sky: '#d8d4c8', gnd: '#7a6a4a', hemi: 1.1 });
    const sunDir = [0.2, 1, 0.25];
    sky(world, { zen: '#6e7e88', hor: '#c8c0ac', sunDir, sunCol: '#fff4dc', glow: 0.4, cLit: '#dcd8d0', cDark: '#9e9c94', cov: 0.4, seed: 88, haze: 0.3 });
    sunLight(world, sunDir, '#fff2dc', 3.6, { shadow: true, extent: 36, at: [0, 0, -14] });
    const roadX = (z) => Math.sin(z * 0.015) * 4;
    const hgt = (x, z) => (W3.fbm(x * 0.02, z * 0.02, 3) - 0.5) * 2 * sstep(4, 18, Math.abs(x - roadX(z)));
    terrain(world, { w: 800, d: 800, cz: -300, nx: 140, nz: 140, h: hgt, mat: mat('dryGround', { rep: 1 / 3, vc: true, rough: 0.95, color: '#d8ccaa' }), col: (x, z) => { const k = 0.8 + W3.fbm(x * 0.05, z * 0.05, 3) * 0.3; return [k, k * 0.95, k * 0.82]; } });
    {
      const g = new T.PlaneGeometry(1, 1, 16, 220);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
        const z = 20 - v * 400, dx = (u - 0.5) * 6.5, x = roadX(z) + dx;
        p.setXYZ(i, x, hgt(x, z) + 0.03 - 0.04 * Math.exp(-((Math.abs(dx) - 1.2) ** 2) / 0.1), z);
        uv.setXY(i, x, -z);
      }
      g.computeVertexNormals();
      add(world, g, mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#e0d0b0' }), { cast: false });
    }
    // cogon grass, tall and pale, crowding the road
    grass(world, { count: 8000, seed: 33, h: [0.7, 1.5], w: 0.7, c0: '#a8a868', c1: '#d8d098', wind: 0.12, place: (r) => { const z = 16 - Math.pow(r(), 1.3) * 180; const s = r() < 0.5 ? -1 : 1; const x = roadX(z) + s * (3.6 + r() * (12 + (16 - z) * 0.15)); return [x, z]; } });
    // coconut palms and a few broadleaf trees
    const pl = [], bt = [];
    for (let i = 0; i < 60; i++) {
      const z = 10 - R() * 220, s = R() < 0.5 ? -1 : 1;
      const x = roadX(z) + s * (7 + R() * 40);
      (R() < 0.8 ? pl : bt).push([x, z, 0.9 + R() * 0.4]);
    }
    plant(world, 'palm', pl, { seed: 41, h: 13, variants: 3, leafTint: '#b8c090', windAmp: 0.18, windH: 12 });
    plant(world, 'broad', bt, { seed: 43, h: 12, leaf: 'leafSummer', leafTint: '#a8b080', card: 2.6, variants: 2, cast: false });
    // what was dropped by the road: a helmet and a canteen
    const hm = helmet('brodie', { col: '#7a7656', rough: 0.55 });
    hm.position.set(roadX(4) - 3.1, hgt(roadX(4) - 3.1, 4) + 0.01, 4);
    hm.rotation.set(0.08, 1.9, 0.05);
    world.scene.add(hm);
    aoDecal(world, roadX(4) - 3.1, 4, 0.5, 0.45, { a: 0.55 });
    const cn = canteen({ col: '#7a7458' });
    cn.position.set(roadX(3.2) - 2.6, hgt(roadX(3.2) - 2.6, 3.2) + 0.01, 3.2);
    cn.rotation.set(Math.PI / 2 - 0.1, 0.4, 0.3);
    world.scene.add(cn);
    // dust lifting off the road in the hot wind
    W3.particles(world, {
      count: 90,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const life = 7;
        const ph = ((t * 0.7 + hh(i) * life) % life) / life;
        const z = 10 - hh(i * 3) * 120;
        out.x = roadX(z) - 3 + ph * 9 + (hh(i * 5) - 0.5) * 3;
        out.z = z + (hh(i * 7) - 0.5) * 4;
        out.y = 0.3 + ph * 2.2;
        out.w = out.h = 1.2 + ph * 4;
        out.r = 0.85;
        out.g = 0.78;
        out.b = 0.62;
        out.a = Math.sin(ph * Math.PI) * 0.12;
        out.rot = i + ph;
      },
    });
    camRig(world, [
      { p: [roadX(6.6) - 1.9, 0.95, 6.6], l: [roadX(4) - 3.0, 0.02, 3.9], fov: 32 },
      { p: [roadX(6.9) - 1.8, 1.0, 6.9], l: [roadX(3.8) - 2.9, 0.08, 3.6], fov: 32 },
      { p: [roadX(8) - 3.2, 1.2, 8.5], l: [roadX(-40), 1.5, -40], fov: 34 },
      { p: [roadX(10) - 2.4, 1.65, 10.5], l: [roadX(-60), 2.2, -60], fov: 34 },
    ], { ease: 0.6 });
    world.grade = { sat: 0.3, contrast: 1.14, exposure: 0.96, htint: [0.04, 0.03, 0.0], stint: [0.01, 0.006, 0.0] };
    return world;
  };

  /* ---- a dry-stone field wall */
  function stoneWall(world, pts, o = {}) {
    // a dry-stone field wall: a battered core of laid stone, a row of rough capstones, a few stones fallen at its foot
    const R = W3.rng(o.seed || 3);
    const H = o.h || 1.0, T0 = o.th || 0.7;
    const core = [], caps = [], fallen = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, z0] = pts[s], [x1, z1] = pts[s + 1];
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
      const dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      for (let d = 0; d < L; d += 1.2) {
        const l = Math.min(1.2, L - d) + 0.04, x = x0 + dx * (d + l / 2), z = z0 + dz * (d + l / 2);
        const y = world.height(x, z) - 0.15;
        const hh2 = H * (0.94 + R() * 0.1);
        // battered section: wide at the foot, narrower under the capstones
        const sh = new T.Shape();
        sh.moveTo(-T0 / 2, 0);
        sh.lineTo(T0 / 2, 0);
        sh.lineTo(T0 * 0.34, hh2 + 0.15);
        sh.lineTo(-T0 * 0.34, hh2 + 0.15);
        sh.closePath();
        const g = new T.ExtrudeGeometry(sh, { depth: l, bevelEnabled: false });
        g.translate(0, 0, -l / 2);
        g.rotateY(ang);
        const gg = boxUV(toNI(g));
        gg.translate(x, y, z);
        core.push(gg);
        for (let k = 0; k < 4; k++) {
          const t = d + (k + 0.5) * (l / 4);
          const cx = x0 + dx * t + (R() - 0.5) * 0.08, cz = z0 + dz * t + (R() - 0.5) * 0.08;
          caps.push([cx, world.height(x, z) - 0.15 + hh2 + 0.12 + R() * 0.05, cz, 0.2 + R() * 0.08, ang + (R() - 0.5) * 0.4, (R() - 0.5) * 0.2, (R() - 0.5) * 0.2]);
        }
        if (R() < 0.25) fallen.push([x + (R() - 0.5) * 0.8 + dz * 0.6, world.height(x, z) + 0.05, z - dx * 0.6, 0.12 + R() * 0.1, R() * TAU]);
      }
    }
    add(world, merge(core), mat(o.tex || 'fieldstone', { rep: 0.8, rough: 0.95, bump: 2, color: o.col || '#d8cfc0' }), { cast: true });
    rocks(world, caps.concat(fallen), { tex: 'limestone', rep: 2, detail: 1, rough: 0.25, colors: caps.concat(fallen).map(() => new T.Color().setHSL(0.1, 0.08, 0.6 + R() * 0.25)) });
  }
  /* ---- 'coast': Kefalonia, September 1943 — the rocky Ionian shore at sunset, an Italian helmet on a wall */
  B.coast = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 32, near: 0.05, fog: '#8a7a70', fogD: 0.0022, hfD: 0.004, hfK: 0.05, sky: '#c0a898', gnd: '#5a4a3a', hemi: 0.9 });
    const sunDir = [-0.35, 0.06, -1];
    sky(world, { zen: '#2e3a50', hor: '#c08a66', sunDir, sunCol: '#ffa868', glow: 0.55, disc: 0.5, cLit: '#b88070', cDark: '#3e3848', cov: 0.4, seed: 89, haze: 0.05, scale: 0.6 });
    sunLight(world, sunDir, '#ffb070', 2.4, { shadow: true, extent: 30, at: [0, 8, -8] });
    fogGlow(world, sunDir, '#5a3a22', 7);
    sunLight(world, [0.5, 0.6, 0.6], '#7a88a8', 0.9, {});
    W3.ocean(world, { amp: 0.3, hor: '#c89a80', top: '#4a5a78', deep: '#26303c', lightDir: sunDir, lightCol: '#ffc080', glitter: 0.75, foam: 0.2, size: 1200, seg: 160, z: -600 });
    // a walled terrace on the hillside; below its edge the slope falls to the rocks and the sea
    const hgt = (x, z) => {
      const n = (W3.fbm(x * 0.03, z * 0.03, 4) - 0.5);
      const terrace = 12 + n * 0.6 + Math.max(0, z - 12) * 0.25;
      const slope = 12 - (-0.9 - z) * 0.42 + n * 5 + Math.abs(x) * 0.03;
      return Math.max(-4, z > -0.9 ? terrace : Math.min(terrace, slope));
    };
    terrain(world, { w: 400, d: 220, cz: 20, nx: 160, nz: 100, h: hgt, mat: mat('limestone', { rep: 1 / 3, vc: true, rough: 0.95, bump: 2, color: '#d8cab4' }), col: (x, z, y) => { const k = 0.65 + W3.fbm(x * 0.06, z * 0.06, 3) * 0.5; const scrub = sstep(-1, 3, y) * sstep(0.45, 0.6, W3.fbm(x * 0.1, z * 0.1, 2)); return mixc([k, k * 0.95, k * 0.86], [0.42, 0.44, 0.3], scrub); } });
    // rocks at the waterline and on the slope
    const rl = [];
    for (let i = 0; i < 70; i++) {
      const x = (R() - 0.5) * 160, z = -30 - R() * 40;
      rl.push([x, Math.max(-0.6, hgt(x, z) - 0.3), z, 0.6 + R() * 2.4]);
    }
    rocks(world, rl, { tex: 'limestone', rep: 0.4, detail: 2, rough: 0.4 });
    // olive trees and dark cypresses on the hillside
    const ol = [], cp = [];
    for (let i = 0; i < 40; i++) {
      const x = (R() - 0.5) * 140, z = 34 - R() * 50;
      if (Math.abs(x) < 16 && z < 14) continue;
      (R() < 0.6 ? ol : cp).push([x, z, 0.8 + R() * 0.5]);
    }
    cp.push([-7.5, -4.5, 1.15], [-10, -6.5, 1.0], [12.5, -5, 1.1], [15, -3, 0.9]);
    plant(world, 'olive', ol, { seed: 51, variants: 3, leafTint: '#c8d0b8', windAmp: 0.08 });
    plant(world, 'cypress', cp, { seed: 53, h: 12, variants: 3, leafTint: '#5a6a4a', windAmp: 0.05 });
    grass(world, { count: 2600, seed: 35, h: [0.18, 0.42], w: 0.5, c0: '#a09060', c1: '#d0b880', wind: 0.12, place: (r) => { const x = (r() - 0.5) * 40, z = 14 - r() * 34; return hgt(x, z) > 1 && Math.hypot(x + 1, z - 4.5) > 2.2 && Math.abs(z + 0.7) > 0.8 ? [x, z] : null; } });
    // the dry-stone wall running toward the sea, the helmet resting on it
    stoneWall(world, [[-16, -0.5], [-4, -0.7], [6, -0.6], [16, -0.9]], { h: 1.0, seed: 7 });
    const hm = helmet('m33', { col: '#8a8a70', rough: 0.55, env: envMap('coastHelm', '#3a4658', '#d0a080', '#3a3028'), envI: 0.8 });
    hm.position.set(1.2, hgt(1.2, -0.65) + 1.13, -0.65);
    hm.rotation.set(0.12, 0.8, -0.1);
    world.scene.add(hm);
    // low beside the wall: the helmet stands against the sea and the sinking sun
    const hy = hgt(-1, 7.5) + 1.6;
    camRig(world, [
      { p: [-0.5, hy - 0.05, 3.1], l: [2.8, hy - 2.0, -20], fov: 30 },
      { p: [-0.45, hy - 0.06, 2.9], l: [2.7, hy - 2.0, -20], fov: 30 },
      { p: [-0.7, hy + 0.25, 4.3], l: [2.0, hy - 2.6, -30], fov: 32 },
      { p: [-0.9, hy + 0.5, 5.2], l: [1.0, hy - 2.9, -30], fov: 33 },
    ], { ease: 0.6 });
    world.grade = { sat: 0.4, contrast: 1.14, htint: [0.05, 0.02, -0.01], stint: [0, 0.008, 0.028] };
    return world;
  };

  /* ---- 'cliffs': the southern coast of Okinawa at dusk, June 1945 — coral limestone, sea, grass, smoke */
  B.cliffs = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, near: 0.05, fog: '#7a746e', fogD: 0.0032, hfD: 0.006, hfK: 0.05, hfB: -6, sky: '#a8a4a4', gnd: '#5a5040', hemi: 1.1 });
    // the sun is going down in the west-north-west, behind us: the cliffs ahead take its last light
    const sunDir = [-0.72, 0.22, 0.66];
    sky(world, { zen: '#34425a', hor: '#b89484', sunDir, sunCol: '#ff9a58', glow: 0.8, disc: 0, cLit: '#c8a498', cDark: '#4a4a58', cov: 0.55, seed: 90, haze: 0.12 });
    sunLight(world, sunDir, '#ffa468', 2.6, { shadow: true, extent: 50, at: [0, 0, -40] });
    fogGlow(world, sunDir, '#6a4028', 5);
    W3.ocean(world, { amp: 0.6, hor: '#a89088', top: '#4a5a70', deep: '#0e1822', lightDir: sunDir, lightCol: '#ffa060', glitter: 0.5, foam: 0.7, size: 1400, seg: 160, x: -500, z: -400 });
    // the cliff edge runs along z; land to the right (+x), sheer drop to the sea on the left
    const edge = (z) => -6 + 18 * Math.exp(-(((z + 48) / 18) ** 2)) + Math.sin(z * 0.07) * 1.5;
    const hgt = (x, z) => {
      const d = x - edge(z);
      const top = 28 + (W3.fbm(x * 0.02, z * 0.02, 4) - 0.5) * 6;
      return d > 0 ? top + Math.min(0, d * 0.4 - 1) * 0 : lerp(-8, top, sstep(-9, 0, d) ** 0.4) + (W3.fbm(x * 0.2, z * 0.1, 3) - 0.5) * 3 * sstep(0, -6, d);
    };
    terrain(world, { w: 600, d: 600, cx: 200, cz: -200, nx: 240, nz: 200, h: hgt, mat: mat('limestone', { rep: 1 / 4, vc: true, rough: 0.95, bump: 2.5, color: '#d0c8b8' }), col: (x, z, y) => { const d = x - edge(z); const k = 0.7 + W3.fbm(x * 0.05, z * 0.05, 3) * 0.4; return d > 1 ? [0.68 * k, 0.66 * k, 0.48 * k] : [k, k * 0.96, k * 0.88]; } });
    // grass and pandanus on the cliff top, blown by the sea wind
    grass(world, { count: 7000, seed: 37, h: [0.4, 0.9], w: 0.6, c0: '#8a9a5a', c1: '#d4c48c', wind: 0.22, wdir: [1, -0.3], place: (r) => { const z = 16 - Math.pow(r(), 1.3) * 120, x = edge(z) + 1 + r() * 30; return [x, z]; } });
    const pd = [];
    for (let i = 0; i < 30; i++) {
      const z = 10 - R() * 110, x = edge(z) + 2 + R() * 25;
      if (z > -30 && x < edge(z) + 18) continue;
      pd.push([x, z, 0.8 + R() * 0.5]);
    }
    plant(world, 'pandanus', pd, { seed: 57, variants: 3, windAmp: 0.1, windH: 4 });
    // smoke drifting across from inland
    smokeCols(world, [
      { x: 90, y: 20, z: -120, size: 16, rise: 60, life: 26, dark: 0.12, alpha: 0.5, spread: 3.2, topLit: 0.3 },
      { x: 60, y: 20, z: -40, size: 14, rise: 50, life: 24, dark: 0.12, alpha: 0.45, spread: 3, topLit: 0.3 },
    ], { per: 30, wind: [-3, 0, -0.5], top: '#8a7a6a' });
    mist(world, { area: [-60, 0, -200, 0], y: -8, dy: 6, size: 24, color: '#9a8a7c', alpha: 0.14, count: 30, drift: [0.4, 0], near: 12 });
    camRig(world, [
      { p: [edge(12) + 3.2, hgt(edge(12) + 3.2, 12) + 1.65, 12], l: [-14, 16, -130] },
      { p: [edge(6) + 2.4, hgt(edge(6) + 2.4, 6) + 1.7, 6], l: [-12, 15, -130] },
    ], { fov: 34 });
    world.grade = { sat: 0.38, contrast: 1.14, htint: [0.045, 0.02, -0.008], stint: [0, 0.008, 0.028], exposure: 1.05 };
    return world;
  };

  /* ---- 'sea': the Black Sea off the Bosphorus at night, 24 February 1942 — wreckage, the Struma's lifebuoy */
  B.sea = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, near: 0.05, fog: '#1c2330', fogD: 0.0021, hfD: 0.01, hfK: 0.1, sky: '#4a5670', gnd: '#0e1016', hemi: 0.45 });
    sky(world, { zen: '#06080e', hor: '#2c3646', cLit: '#3c465a', cDark: '#10141c', cov: 0.7, seed: 92, haze: 0.1, moon: 0.9, moonDir: [-0.5, 0.42, -1], stars: 0.35, glowDir: [-0.5, 0.3, -1], glowCol: '#243044', glowPow: 4 });
    sunLight(world, [-0.5, 0.25, -1], '#8a9ab8', 0.7, {});
    sunLight(world, [0.4, 0.5, 1], '#6a7890', 1.0, {});
    fogGlow(world, [-0.5, 0.2, -1], '#1a2230', 8);
    W3.ocean(world, { amp: 0.62, hor: '#3a4658', top: '#182030', deep: '#04070a', lightDir: [-0.5, 0.42, -1], lightCol: '#a8b8d0', glitter: 0.5, foam: 0.25, size: 900, seg: 240, z: -300 });
    const sea = (x, z, t) => W3.seaHeight(x, z, t, 0.62);
    // the far coast: dark hills with a few lights, and the lighthouse
    const hills = new T.PlaneGeometry(3000, 300, 120, 10);
    const hp = hills.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), y = hp.getY(i);
      hp.setY(i, y > 0 ? 30 + W3.fbm(x * 0.004, 2, 4) * 90 : -10);
    }
    hills.translate(0, 0, -950);
    add(world, hills, plain('#0a0c10', 0.95), { cast: false });
    const lights = [];
    for (let i = 0; i < 18; i++) lights.push({ x: -500 + R() * 1100, y: 8 + R() * 30, z: -930, s: 4 + R() * 4, c: [1.1, 0.8, 0.5], a: 0.5 + R() * 0.4, fl: 0.1 });
    glows(world, lights);
    const lh = [260, 34, -925];
    add(world, merge([cy(4, 3, 28, 12).translate(0, 0, 0)]), plain('#8a8a88', 0.9), { pos: [lh[0], 12, lh[2]], cast: false });
    glows(world, [{ x: lh[0], y: lh[1] + 2, z: lh[2], s: 30, c: [1.6, 1.4, 1.0], a: (t) => 0.45 + 0.55 * Math.pow(Math.max(0, Math.cos(t * 0.9)), 8) }]);
    const beam = beams(world, [{ a: [0, 0, 0], b: [0, 0, -900], r0: 1.5, r1: 60, amt: 0.02 }], { color: '#d8d8c8', fadeA: 0.01, fadeB: 0.7, noise: 0.3, far: 0.001 })[0];
    beam.position.set(lh[0], lh[1], lh[2]);
    world.on((t) => {
      const th = t * 0.9 + 1.6;
      beam.rotation.set(0, th, 0);
      beam.material.uniforms.uA.value.set(lh[0], lh[1], lh[2]);
      beam.material.uniforms.uD.value.set(-Math.sin(th), 0, -Math.cos(th));
    });
    // wreckage and the lifebuoy riding the swell
    const lb = lifebuoy({ name: 'STRUMA' });
    world.scene.add(lb);
    const planks = [];
    for (let i = 0; i < 14; i++) planks.push({ x: (R() - 0.5) * 24, z: -4 - R() * 26, L: 1.2 + R() * 3, w: 0.2 + R() * 0.2, ry: R() * TAU });
    const pm = mat('planks', { rep: 1, rough: 0.9, color: '#6a5a4a' });
    const pim = new T.InstancedMesh(bx(1, 0.07, 1, 0, 0, 0), pm, planks.length);
    pim.castShadow = true;
    world.scene.add(pim);
    const crate = add(world, bx(0.7, 0.5, 0.6, 0, 0, 0), mat('boards', { rep: 1, rough: 0.9, color: '#6a5444' }));
    const hatch = add(world, bx(1.6, 0.12, 1.3, 0, 0, 0), mat('planks', { rep: 1, rough: 0.9, color: '#5a4a3c' }));
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pv = new T.Vector3();
    const float = (obj, x, z, t, ph, s) => {
      const y = sea(x, z, t);
      const dx = sea(x + 0.6, z, t) - sea(x - 0.6, z, t), dz = sea(x, z + 0.6, t) - sea(x, z - 0.6, t);
      obj.position.set(x + Math.sin(t * 0.3 + ph) * 0.3, y + (s || 0.02), z);
      obj.rotation.set(Math.atan(dz / 1.2), ph + t * 0.02, -Math.atan(dx / 1.2));
    };
    world.on((t) => {
      float(lb, -2.2, -3.8, t, 0.3, 0.02);
      float(crate, 4.5, -12, t, 1.3, 0.12);
      float(hatch, -6, -16, t, 2.1, 0.03);
      planks.forEach((p, i) => {
        const y = sea(p.x, p.z, t);
        const dx = sea(p.x + 0.8, p.z, t) - sea(p.x - 0.8, p.z, t);
        pv.set(p.x + Math.sin(t * 0.2 + i) * 0.4, y + 0.02, p.z);
        e.set(0, p.ry + t * 0.01 * (i % 3 - 1), -Math.atan(dx / 1.6));
        q.setFromEuler(e);
        m4.compose(pv, q, new T.Vector3(p.L, 1, p.w));
        pim.setMatrixAt(i, m4);
      });
      pim.instanceMatrix.needsUpdate = true;
    });
    // the camera rides the swell just above the water
    world.camFn = (t, c) => {
      const d = world.dur || 12, u = clamp(t / d), e2 = u * u * (3 - 2 * u);
      const x = lerp(1.0, 0.3, e2), z = lerp(2.6, 1.6, e2);
      const y = sea(x, z, t) * 0.5 + 2.0;
      c.position.set(x, y, z);
      c.lookAt(lerp(-3.4, -3.6, e2), y - 2.15 + sea(-2.2, -3.8, t) * 0.2, -8.5);
      c.rotation.z += Math.sin(t * 0.7) * 0.015;
    };
    world.grade = { sat: 0.3, contrast: 1.15, stint: [0, 0.01, 0.034], htint: [0.02, 0.02, 0.02], exposure: 1.15 };
    return world;
  };

  /* ---- 'danube': the Pest embankment, November 1944, night — mist on the river, the Buda bank, one candle */
  TDEF.facadeNight = () => {
    // 512 px = 16 m of a dark stone façade: four storeys of windows, cornices; lit windows in a second (emissive) canvas
    const S = 512, R = W3.rng(301), px = S / 16;
    const c = cv(S), g = c.getContext('2d');
    const e = cv(S), ge = e.getContext('2d');
    noiseLayer(g, S, { P: 4, oct: 4, seed: 301, ramp: (n) => [104 + n * 40, 100 + n * 38, 94 + n * 36] });
    ge.fillStyle = '#000000';
    ge.fillRect(0, 0, S, S);
    for (let f = 0; f < 4; f++) {
      const y0 = f * 4 * px;
      g.fillStyle = 'rgba(150,146,138,0.5)';
      g.fillRect(0, y0 + 3.7 * px, S, 0.3 * px);
      for (let k = 0; k < 5; k++) {
        const x = (k * 3.2 + 1.0) * px, y = y0 + 1.1 * px, w = 1.2 * px, h = 2.1 * px;
        g.fillStyle = 'rgb(18,19,22)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(120,116,108,0.8)';
        g.fillRect(x - 3, y + h, w + 6, 4);
        g.fillRect(x + w / 2 - 1, y, 2, h);
        g.fillRect(x, y + h * 0.36, w, 2);
        const r = R();
        if (r < 0.07) {
          const v = 0.6 + R() * 0.4;
          ge.fillStyle = `rgb(${(255 * v) | 0},${(170 * v) | 0},${(96 * v) | 0})`;
          ge.fillRect(x + 1, y + 1, w - 2, h - 2);
          ge.fillStyle = 'rgba(0,0,0,0.55)';
          ge.fillRect(x + w / 2 - 1, y, 2, h);
          ge.fillRect(x, y + h * 0.36, w, 2);
          if (R() < 0.5) ge.fillRect(x, y, w, h * (0.3 + R() * 0.4));
        } else if (r < 0.1) {
          ge.fillStyle = 'rgb(40,52,80)';
          ge.fillRect(x + 1, y + 1, w - 2, h - 2);
        }
      }
    }
    specks(g, S, R, 3000, '40,38,34', 0.1, 0.4, 1, 3);
    TDEF.facadeNight.emis = e;
    return { c };
  };
  function nightFacadeMat(rep, color, ei) {
    const t = tex('facadeNight');
    const map = t.map.clone();
    map.repeat.set(rep, rep);
    map.needsUpdate = true;
    const em = ctex(TDEF.facadeNight.emis, true);
    em.userData.memOwn = true;
    em.repeat.set(rep, rep);
    return new T.MeshLambertMaterial({ map, color: new T.Color(color || '#ffffff'), emissive: new T.Color('#ffffff'), emissiveMap: em, emissiveIntensity: ei == null ? 1 : ei });
  }
  function riverMat(world, o) {
    const U = Object.assign(
      {
        uTime: world.uTime,
        uHor: { value: new T.Color(o.hor) },
        uTop: { value: new T.Color(o.top) },
        uDeep: { value: new T.Color(o.deep) },
        uMoonDir: { value: new T.Vector3(...o.moonDir).normalize() },
        uMoonCol: { value: new T.Color(o.moonCol) },
        uGlit: { value: o.glitter == null ? 1 : o.glitter },
        uFlow: { value: o.flow || 0.5 },
      },
      T.UniformsLib.fog
    );
    return new T.ShaderMaterial({
      fog: true,
      uniforms: U,
      vertexShader: `varying vec3 vW;
#include <fog_pars_vertex>
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform vec3 uHor, uTop, uDeep, uMoonDir, uMoonCol; uniform float uTime, uGlit, uFlow;
varying vec3 vW;
#include <fog_pars_fragment>
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  vec2 q = vW.xz * vec2(0.18, 0.55) + vec2(uTime * uFlow * 0.2, 0.0);
  vec2 q2 = vW.xz * vec2(0.6, 1.5) + vec2(uTime * uFlow * 0.45, uTime * 0.05);
  float e = 0.02;
  float a0 = vn(q) + 0.5 * vn(q2), ax = vn(q + vec2(e, 0.0)) + 0.5 * vn(q2 + vec2(e * 3.3, 0.0)), az = vn(q + vec2(0.0, e)) + 0.5 * vn(q2 + vec2(0.0, e * 2.7));
  float k = 0.22 * (1.0 - smoothstep(30.0, 420.0, dist)) + 0.04;
  vec3 N = normalize(vec3(-(ax - a0) / e * k, 1.0, -(az - a0) / e * k));
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  vec3 sky = mix(uHor, uTop, smoothstep(0.0, 0.3, R.y));
  vec3 col = mix(uDeep, sky, fres);
  float sp = max(dot(R, uMoonDir), 0.0);
  col += uMoonCol * (pow(sp, 400.0) * 2.5 + pow(sp, 40.0) * 0.18) * uGlit;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    });
  }
  /* a solid gable roof: a triangular prism along x, eaves at y=0 */
  function prism(w, d, h) {
    const sh = new T.Shape();
    sh.moveTo(-d / 2, 0);
    sh.lineTo(d / 2, 0);
    sh.lineTo(0, h);
    sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return boxUV(toNI(g));
  }
  function domeGroup(M, o) {
    // a drum ringed by columns, a ribbed dome, a lantern: the Buda palace dome in silhouette
    const g = new T.Group();
    const r = o.r || 12;
    const parts = [cy(r * 0.95, r * 0.95, o.drum || 10, 24)];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      parts.push(cy(0.5, 0.45, (o.drum || 10) - 1, 6).translate(Math.cos(a) * (r + 0.6), 0.5, Math.sin(a) * (r + 0.6)));
    }
    parts.push(toNI(new T.CylinderGeometry(r + 1.4, r + 1.4, 1.1, 24).translate(0, o.drum || 10, 0)));
    const prof = [];
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 0.5;
      prof.push(new T.Vector2(Math.cos(a) * r * 1.02 + 0.01, Math.sin(a) * r * 1.45));
    }
    parts.push(toNI(new T.LatheGeometry(prof, 24).translate(0, (o.drum || 10) + 0.5, 0)));
    const top = (o.drum || 10) + 0.5 + r * 1.45;
    parts.push(cy(2.6, 2.4, 5, 12).translate(0, top - 0.5, 0), toNI(new T.SphereGeometry(2.7, 12, 6, 0, TAU, 0, Math.PI / 2).translate(0, top + 4.5, 0)), cy(0.5, 0.1, 5, 6).translate(0, top + 7, 0));
    add(null, merge(parts), M, { parent: g, cast: false });
    return g;
  }
  TDEF.streak = () => {
    // a light's broken reflection on moving water: soft across, rippled bands along (v = 1 at the light)
    const W = 64, H = 512, R = W3.rng(313);
    const c = cv(W, H), g = c.getContext('2d');
    g.fillStyle = '#000000';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) {
      const v = 1 - y / H;
      const band = Math.max(0, 0.35 + 0.65 * Math.sin(y * 0.21 + R() * 2) * (0.6 + R() * 0.4));
      const a = band * Math.pow(1 - v, 1.4) * (0.4 + 0.6 * sstep(0, 0.1, 1 - v));
      const wd = W * (0.18 + 0.3 * v) * (0.7 + R() * 0.6);
      const gr = g.createLinearGradient(W / 2 - wd, 0, W / 2 + wd, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, `rgba(255,255,255,${a})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(W / 2 - wd + (R() - 0.5) * 6, y, wd * 2, 2);
    }
    return { c };
  };
  /* reflections of distant lights: additive strips lying on the water, reaching toward the camera */
  function reflStreaks(world, list, y) {
    const quads = [], cols = [];
    for (const q of list) {
      const g = new T.PlaneGeometry(q.w, q.len).rotateX(-Math.PI / 2).translate(q.x, y, q.z + q.len / 2);
      quads.push(g);
      cols.push(new T.Color(q.c[0] * q.a, q.c[1] * q.a, q.c[2] * q.a));
    }
    const m = new T.MeshBasicMaterial({ map: tex('streak').map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true, fog: true });
    const mesh = add(world, merge(quads, cols), m, { cast: false, receive: false });
    mesh.renderOrder = 12;
    return mesh;
  }
  B.danube = (P) => {
    const R = W3.rng(P.seed);
    const yw = -2.4;
    const world = mkWorld({ fov: 32, near: 0.02, far: 3000, fog: '#232a36', fogD: 0.0016, hfD: 0.03, hfK: 0.09, hfB: yw, sky: '#4a5468', gnd: '#1a1c22', hemi: 0.5 });
    const moonDir = [0.2, 0.2, -1];
    sky(world, { zen: '#070a10', hor: '#3a4458', cLit: '#4c5670', cDark: '#161c26', cov: 0.82, soft: 0.6, seed: 93, haze: 0.14, moon: 0.24, moonDir, glowDir: moonDir, glowCol: '#34425c', glowPow: 3 });
    sunLight(world, moonDir, '#8898b8', 0.32, {});
    fogGlow(world, moonDir, '#2a3448', 4);
    // ---- the near embankment: granite slabs, a kerb of dressed blocks, the quay wall dropping to the water
    // damp granite: a little of the night sky caught in it
    const env = envMap('danubeNight', '#0c1018', '#46506a', '#0a0a0c', [[128, 58, 22, 'rgba(180,196,224,0.5)']]);
    add(world, bx(90, 0.4, 16, 0, -0.2, 8, 0, 0, 0, true), mat('stoneFloor', { rep: 1 / 2.2, rough: 0.6, pbr: true, env, envI: 0.9, color: '#b4b0a8', bump: 0.8 }));
    const kerb = [];
    for (let x = -45; x < 45; ) {
      const L = 1.1 + R() * 0.8;
      kerb.push(M4(x + L / 2, 0.11 + (R() - 0.5) * 0.012, -0.23, (R() - 0.5) * 0.006, [L - 0.012, 1, 1]));
      x += L;
    }
    inst(world, bx(1, 0.22, 0.46, 0, 0, 0, 0, 0, 0, true), mat('limestone', { rep: 1 / 1.2, rough: 0.85, color: '#a09c94', bump: 1.2 }), kerb, { cast: true });
    add(world, bx(90, -yw + 1.2, 0.8, 0, (yw - 1.2) / 2, -0.85, 0, 0, 0, true), mat('fieldstoneDark', { rep: 0.45, rough: 0.9, color: '#8a8680' }));
    // cast-iron bollards and a mooring ring
    const bol = [];
    for (let x = -34; x <= 34; x += 11) {
      const prof = [[0, 0], [0.15, 0], [0.13, 0.06], [0.11, 0.42], [0.15, 0.5], [0.16, 0.56], [0.1, 0.6], [0, 0.61]].map(([a, b]) => new T.Vector2(a, b));
      bol.push(toNI(new T.LatheGeometry(prof, 14)).translate(x + 3.3, 0, 0.35));
    }
    add(world, merge(bol), plain('#1c1c1e', 0.5, 0.6, { pbr: true }));
    add(world, toNI(new T.TorusGeometry(0.1, 0.017, 6, 18)).translate(1.2, -0.12, -0.5), plain('#1c1c1e', 0.5, 0.6, { pbr: true }));
    // a lamp post of the embankment, dark (blackout)
    const lp = lampPostGeo({ h: 4.4 });
    add(world, lp.geo, plain('#18181a', 0.55, 0.5, { pbr: true }), { pos: [-3.4, 0, 1.4] });
    // ---- the river
    add(world, new T.PlaneGeometry(3000, 385, 1, 1).rotateX(-Math.PI / 2).translate(0, yw, -193), riverMat(world, { hor: '#2a3242', top: '#101620', deep: '#040608', moonDir, moonCol: '#b8c4dc', glitter: 0.8, flow: 0.6 }), { cast: false });
    // ---- the Buda side: quay, a row of houses, Castle Hill with the palace, the church spire, the bridge
    const zq = -386;
    add(world, bx(3000, -yw + 0.4, 2, 0, (yw + 0.4) / 2 - 0.2, zq - 1, 0, 0, 0, true), plain('#2a2a2c', 0.95));
    add(world, bx(3000, 0.4, 14, 0, 0, zq - 8, 0, 0, 0, true), plain('#2a2a2c', 0.95));
    const Hp = (x) => 15 + 38 * sstep(-430, -300, x) * (1 - sstep(230, 380, x));
    const hillY = (x, z) => {
      const d = zq - z;
      return Hp(x) * sstep(14, 95, d) * (1 - sstep(230, 330, d)) + (W3.fbm(x * 0.012, z * 0.012, 3) - 0.5) * 7 * sstep(10, 40, d);
    };
    const hill = new T.PlaneGeometry(2400, 330, 240, 40).rotateX(-Math.PI / 2).translate(0, 0, zq - 165);
    const hp = hill.attributes.position, hc = new Float32Array(hp.count * 3);
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), z = hp.getZ(i);
      hp.setY(i, hillY(x, z));
      const k = 0.55 + W3.fbm(x * 0.05, z * 0.05, 3) * 0.5;
      hc.set([k, k * 1.02, k * 1.05], i * 3);
    }
    hill.setAttribute('color', new T.BufferAttribute(hc, 3));
    hill.computeVertexNormals();
    add(world, hill, plain('#2a2e36', 0.95, 0, { vertexColors: true }), { cast: false });
    // trees on the slopes: bare November woods as a lace in front of the hill
    treeline(world, [[-900, zq - 40], [-300, zq - 38], [300, zq - 42], [900, zq - 40]], { h: 22, y: 6, kind: 'bare', color: '#161a20', tileW: 70 });
    treeline(world, [[-900, zq - 80], [900, zq - 84]], { h: 20, y: 34, kind: 'bare', color: '#1a1e26', tileW: 60, shift: 0.4 });
    // the riverside row
    const houseM = nightFacadeMat(1 / 16, '#8a8a8c', 0.9);
    const roofM = plain('#2a2c30', 0.9);
    const hs = [], rs = [];
    for (let x = -900; x < 900; ) {
      const w = 16 + R() * 18, h = 13 + R() * 11, d = 14;
      if (R() < 0.12) {
        x += w * 0.6;
        continue;
      }
      const b = bx(w, h, d, x + w / 2, h / 2, zq - 16 - d / 2, 0, 0, 0, true);
      hs.push(b);
      rs.push(prism(w + 0.6, d + 0.8, d * (0.28 + R() * 0.22)).translate(x + w / 2, h, zq - 16 - d / 2));
      x += w + 0.5;
    }
    add(world, merge(hs), houseM, { cast: false });
    add(world, merge(rs), roofM, { cast: false });
    // houses of the Castle District along the plateau
    const cs = [], cr = [];
    for (let x = -10; x < 330; ) {
      const w = 12 + R() * 12, h = 10 + R() * 6, d = 12, z = -510 - R() * 8;
      const y0 = hillY(x + w / 2, z) - 2;
      cs.push(bx(w, h, d, x + w / 2, y0 + h / 2, z, 0, 0, 0, true));
      cr.push(prism(w + 0.5, d + 0.8, d * 0.45).translate(x + w / 2, y0 + h, z));
      x += w + 0.4;
    }
    add(world, merge(cs), nightFacadeMat(1 / 14, '#7a7a7e', 0.6), { cast: false });
    add(world, merge(cr), roofM, { cast: false });
    // the royal palace: a long façade on the southern plateau, the dome at its centre
    const palM = nightFacadeMat(1 / 20, '#a4a2a0', 0.7);
    const py = hillY(-100, -485) - 3;
    add(world, merge([bx(230, 27, 30, -105, py + 13.5, -490, 0, 0, 0, true), bx(60, 30, 34, -105, py + 15, -488, 0, 0, 0, true), bx(26, 24, 60, -212, py + 12, -505, 0, 0, 0, true)]), palM, { cast: false });
    add(world, prism(231, 31, 8).translate(-105, py + 27, -490), roofM, { cast: false });
    const dome = domeGroup(plain('#303a3a', 0.8), { r: 12, drum: 11 });
    dome.position.set(-105, py + 30, -488);
    world.scene.add(dome);
    // the church of Matthias: nave, steep roof, the tall spire; the bastion turrets below
    const chY = hillY(150, -540) - 2;
    const ch = [bx(20, 24, 60, 150, chY + 12, -548, 0, 0, 0, true), prism(60, 21, 16).rotateY(Math.PI / 2).translate(150, chY + 24, -548), bx(11, 50, 11, 138, chY + 25, -522, 0, 0, 0, true), toNI(new T.ConeGeometry(6.4, 30, 8)).translate(138, chY + 65, -522)];
    for (let k = 0; k < 4; k++) ch.push(toNI(new T.ConeGeometry(1.3, 9, 6)).translate(138 + (k & 1 ? 5 : -5), chY + 54, -522 + (k & 2 ? 5 : -5)));
    for (let k = 0; k < 7; k++) {
      const x = 95 + k * 16;
      ch.push(cy(3.2, 3, 9, 8).translate(x, chY - 6, -505 - (k % 2) * 3), toNI(new T.ConeGeometry(3.8, 7, 8)).translate(x, chY + 6.5, -505 - (k % 2) * 3));
    }
    add(world, merge(ch), plain('#34363a', 0.9), { cast: false });
    // the Chain Bridge, standing that November: two arched stone towers, the chains, the deck
    const Xb = -105, deckY = yw + 10.6;
    const brM = plain('#2e3034', 0.9);
    const bparts = [];
    for (const zt of [-95, -290]) {
      const tw = panel(24, 46, { depth: 9, holes: [{ x: 6.2, y: 10.7, w: 11.6, h: 14, arch: true }] });
      tw.translate(Xb - 12, yw, zt - 4.5);
      bparts.push(tw, bx(27, 2.2, 11, Xb, yw + 46, zt, 0, 0, 0, true), bx(30, 5, 16, Xb, yw - 1.5, zt, 0, 0, 0, true));
    }
    bparts.push(bx(15, 1.4, 390, Xb, deckY - 0.7, -193, 0, 0, 0, true));
    for (const sx of [-7.2, 7.2]) {
      for (const lift of [0, 2.6]) {
        const pts = [];
        const top = yw + 43.5 - lift;
        for (let z = -2; z >= -386; z -= 6) {
          let y;
          if (z > -95) y = lerp(deckY + 1, top, sstep(-2, -95, z) ** 0.8);
          else if (z < -290) y = lerp(top, deckY + 1, sstep(-290, -384, z) ** 0.8);
          else {
            const u = (z + 192.5) / 97.5;
            y = top - (top - deckY - 2.2 - lift * 0.3) * (1 - u * u);
          }
          pts.push([Xb + sx, y, z]);
        }
        bparts.push(tube(pts, pts.map(() => 0.45), 5));
      }
    }
    add(world, merge(bparts), brM, { cast: false });
    // ---- the few lights of a blacked-out city, and their long reflections
    const lights = [];
    for (let i = 0; i < 22; i++) {
      const x = -700 + R() * 1400;
      lights.push({ x, y: 1.8 + R() * 2, z: zq - 5 - R() * 6, s: 2.4 + R() * 1.6, c: [1.0, 0.7, 0.4], a: 0.3 + R() * 0.35 });
    }
    for (let z = -20; z > -380; z -= 42) lights.push({ x: Xb + 7.8, y: deckY + 3.2, z, s: 2.6, c: [1.0, 0.72, 0.42], a: 0.4 });
    lights.push({ x: 138, y: chY + 22, z: -516, s: 2.2, c: [1, 0.7, 0.4], a: 0.25 });
    // a scatter of lit windows in the houses and on the hill
    const wins = [];
    for (let i = 0; i < 70; i++) {
      const x = -520 + R() * 1040, hill = R() < 0.35;
      const z = hill ? -500 - R() * 30 : zq - 16.2;
      const y = hill ? hillY(x, z) + 3 + R() * 8 : 3 + Math.floor(R() * 4) * 4 + 1.8;
      const v = 0.5 + R() * 0.5;
      wins.push({ x, y, z, s: 1.1 + R() * 0.6, c: [1.0 * v, 0.68 * v, 0.38 * v], a: 0.5 + R() * 0.4 });
    }
    for (let i = 0; i < 9; i++) wins.push({ x: -205 + R() * 200, y: py + 5 + Math.floor(R() * 3) * 7, z: -474.5, s: 1.3, c: [1.0, 0.7, 0.4], a: 0.35 + R() * 0.3 });
    glows(world, lights.concat(wins));
    reflStreaks(world, lights.map((l) => ({ x: l.x, z: zq + 1, w: 3.5 + R() * 2, len: 60 + (l.y - yw) * 8 + R() * 60, c: l.c, a: l.a * 0.6 })).concat(wins.filter((w) => w.z > zq - 20 && R() < 0.5).map((l) => ({ x: l.x, z: zq + 1, w: 2.4, len: 40 + R() * 50, c: l.c, a: l.a * 0.3 }))), yw + 0.03);
    // mist lying on the water
    mist(world, { area: [-420, 420, -380, -14], y: yw + 0.3, dy: 7, size: 60, color: '#3a4454', alpha: 0.2, count: 60, drift: [1.2, 0], near: 20 });
    // ---- the candle on the kerb, its light and its halo
    const cx = 0.3, cz = -0.2, cy0 = 0.22;
    add(world, candleGeo(0.115, 0.034), plain('#f2ece2', 0.55, 0, { pbr: true, emissive: '#ffb070', emissiveIntensity: 0.1 }), { pos: [cx, cy0, cz] });
    add(world, toNI(new T.CylinderGeometry(0.05, 0.056, 0.006, 16)).translate(cx, cy0 + 0.003, cz), plain('#e0d8c8', 0.6, 0, { pbr: true }));
    flames(world, [{ x: cx, y: cy0 + 0.108, z: cz, h: 0.042 }], { gain: 1.0 });
    glows(world, [{ x: cx, y: cy0 + 0.13, z: cz, s: 0.09, c: [1.0, 0.7, 0.4], a: 0.6, fl: 0.15 }, { x: cx, y: cy0 + 0.13, z: cz, s: 0.5, c: [0.5, 0.28, 0.12], a: 0.35, fl: 0.1 }, { x: cx, y: cy0 + 0.13, z: cz, s: 1.6, c: [0.22, 0.12, 0.05], a: 0.3 }]);
    const cl = lamp(world, [cx, cy0 + 0.16, cz], '#ffa860', 4.2, 0.4, { range: 9, shadow: true, map: 256 });
    // the flame's spill down the face of the kerb and onto the slabs (a soft fill standing in for the bounce)
    const fill = lamp(world, [cx - 0.1, 0.4, cz + 0.8], '#ff9c58', 1.4, 0.6, { range: 5 });
    const base = cl.intensity, fb = fill.intensity;
    world.on((t) => {
      const f = 0.88 + 0.12 * Math.sin(t * 9.1) * Math.sin(t * 3.7);
      cl.intensity = base * f;
      fill.intensity = fb * f;
    });
    camRig(world, [
      { p: [-0.55, 0.5, 3.7], l: [14, 2.6, -140], fov: 31 },
      { p: [-0.42, 0.44, 2.3], l: [12, 2.4, -140], fov: 31 },
    ], { ease: 0.85, breath: 0.003 });
    world.grade = { sat: 0.36, contrast: 1.13, htint: [0.04, 0.02, -0.01], stint: [0, 0.01, 0.034], exposure: 1.18 };
    return world;
  };

  /* ---- 'cave': the Ardeatine quarries, Rome, March 1944 — galleries cut in tuff, the arched mouth, a work lamp */
  function tunnelGeo(pts, prof, o = {}) {
    // sweep an irregular cross-section (floor + vault) along a polyline; normals face inward
    const n = pts.length, m = prof.length;
    const pos = [], uv = [], idx = [];
    let along = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.min(n - 1, i + 1)], pr = pts[Math.max(0, i - 1)];
      const dx = q[0] - pr[0], dz = q[2] - pr[2], L = Math.hypot(dx, dz) || 1;
      const rx = -dz / L, rz = dx / L;
      if (i > 0) along += Math.hypot(p[0] - pr[0], p[2] - pr[2]);
      let around = 0;
      for (let k = 0; k < m; k++) {
        const [lx, ly] = prof[k];
        const nz = (W3.fbm(p[0] * 0.4 + lx * 0.5, p[2] * 0.4 + ly * 0.5, 3) - 0.5) * (o.rough || 0.5) * (ly > 0.2 ? 1 : 0.2);
        const s = 1 + nz;
        pos.push(p[0] + rx * lx * s, p[1] + ly * (ly > 0.2 ? s : 1), p[2] + rz * lx * s);
        if (k > 0) around += Math.hypot(lx - prof[k - 1][0], ly - prof[k - 1][1]);
        uv.push(around, along);
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < m - 1; k++) {
        const a = i * m + k, b = a + m;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  B.cave = (P) => {
    const R = W3.rng(P.seed);
    const mouthZ = -27;
    const world = mkWorld({ fov: 40, near: 0.05, far: 600, fog: '#5a5246', fogD: 0.013, hfD: 0, sky: '#d8d0c0', gnd: '#4a3a2a', hemi: 0.3 });
    const sunDir = [0.12, 0.42, -1];
    sky(world, { zen: '#8a9aac', hor: '#e4dccc', sunDir, sunCol: '#fff4e0', glow: 1.2, cLit: '#ece6dc', cDark: '#b4b8bc', cov: 0.45, seed: 94, haze: 0.5 });
    fogGlow(world, sunDir, '#d8c8a8', 3);
    sunLight(world, sunDir, '#fff0d8', 3.4, { shadow: true, extent: 30, at: [0, 0, -16], map: 1024 });
    // the gallery: an irregular vault cut in the tuff, running from behind the camera to the mouth
    const cxAt = (z) => Math.sin(z * 0.05) * 1.2;
    const prof = [];
    const Wt = 2.25, Ht = 4.3;
    prof.push([-Wt, 0], [-Wt * 0.5, -0.05], [0, -0.06], [Wt * 0.5, -0.05], [Wt, 0]);
    for (let k = 0; k <= 14; k++) {
      const a = (k / 14) * Math.PI;
      prof.push([Math.cos(a) * Wt * (1 + Math.sin(a) * 0.04), 1.5 + Math.sin(a) * (Ht - 1.5)]);
    }
    prof.push([-Wt, 0]);
    const pts = [];
    for (let z = 10; z >= mouthZ - 0.4; z -= 0.7) pts.push([cxAt(z), 0, z]);
    const tg = tunnelGeo(pts, prof, { rough: 0.34 });
    const ix = tg.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const t = ix[i + 1];
      ix[i + 1] = ix[i + 2];
      ix[i + 2] = t;
    }
    tg.computeVertexNormals();
    const tuffM = mat('tuff', { rep: [1 / 2.6, 1 / 2.6], rough: 0.95, bump: 3.2, color: '#c8b89c' });
    add(world, tg, tuffM, { cast: true });
    // the face of the hillside around the mouth, the arch a little narrower than the gallery
    const face = panel(40, 22, { depth: 1.2, holes: [{ x: 20 - 1.9 + cxAt(mouthZ), y: 0.02, w: 3.8, h: 3.9, arch: true }] });
    face.translate(-20, -0.4, mouthZ - 1.2);
    add(world, face, mat('tuff', { rep: [1 / 3, 1 / 3], rough: 0.95, bump: 3, color: '#b8a88c' }), { cast: true });
    // side galleries: black mouths in the walls
    const gc = cv(128, 128), gg = gc.getContext('2d');
    const grd = gg.createRadialGradient(64, 90, 4, 64, 80, 80);
    grd.addColorStop(0, '#000000');
    grd.addColorStop(0.35, '#050403');
    grd.addColorStop(0.8, '#261e15');
    grd.addColorStop(1, '#3a2e22');
    gg.fillStyle = grd;
    gg.fillRect(0, 0, 128, 128);
    const gtex = ownTex(gc);
    gtex.colorSpace = T.SRGBColorSpace;
    const sideM = new T.MeshBasicMaterial({ map: gtex });
    for (const [z, s, w] of [[-4, 1, 0.95], [-11.5, -1, 1.05], [-17, 1, 0.9]]) {
      const x = cxAt(z) + s * (Wt - 0.2);
      const sh = new T.Shape();
      const pts2 = [[-w, 0], [w, 0]];
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * Math.PI, rr = w * (1 + (hh(k * 3.1 + z) - 0.5) * 0.18);
        pts2.push([Math.cos(a) * rr, 1.7 + Math.sin(a) * rr * 1.25 + (hh(k * 1.7 + z) - 0.5) * 0.12]);
      }
      sh.moveTo(pts2[0][0], pts2[0][1]);
      for (const q of pts2.slice(1)) sh.lineTo(q[0], q[1]);
      sh.closePath();
      const g = new T.ShapeGeometry(sh, 12);
      const guv = g.attributes.uv, gpp = g.attributes.position;
      for (let k = 0; k < guv.count; k++) guv.setXY(k, (gpp.getX(k) / w + 1) / 2, gpp.getY(k) / (1.7 + w * 1.3));
      g.rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2);
      g.translate(x, -0.02, z);
      add(world, g, sideM, { cast: false });
    }
    // the floor: pozzolana dust, a few fallen blocks along the walls
    const fl = new T.PlaneGeometry(6, 40, 12, 80).rotateX(-Math.PI / 2);
    const fp = fl.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const z = fp.getZ(i) - 9;
      fp.setXYZ(i, fp.getX(i) + cxAt(z), 0.02 + (W3.fbm(fp.getX(i) * 0.8, z * 0.5, 3) - 0.5) * 0.08 + Math.max(0, Math.abs(fp.getX(i)) - 1.3) * 0.12, z);
    }
    fl.computeVertexNormals();
    const fu = fl.attributes.uv;
    for (let i = 0; i < fu.count; i++) fu.setXY(i, fp.getX(i), -fp.getZ(i));
    add(world, fl, mat('dirt', { rep: 1 / 2, rough: 0.95, color: '#a89478' }), { cast: false });
    const blocks = [];
    for (let i = 0; i < 14; i++) {
      const z = 2 - R() * 26, s = R() < 0.5 ? -1 : 1;
      blocks.push([cxAt(z) + s * (Wt - 0.45 - R() * 0.3), 0.05, z, 0.12 + R() * 0.28, R() * TAU, R(), R()]);
    }
    rocks(world, blocks, { mat: mat('tuff', { rep: 0.8, rough: 0.95, bump: 2, color: '#9a8a70' }), cast: true });
    // outside: the path, dry grass and shrubs, umbrella pines of the Campagna in the haze
    terrain(world, { w: 300, d: 200, cz: mouthZ - 100, nx: 40, nz: 30, h: (x, z) => (z < mouthZ - 2 ? (W3.fbm(x * 0.03, z * 0.03, 2) - 0.5) * 3 + Math.max(0, mouthZ - 30 - z) * 0.05 : -0.2), mat: mat('dryGround', { rep: 1 / 4, rough: 0.95, color: '#e0d4b8' }), setHeight: false });
    world.height = (x, z) => (z < mouthZ - 2 ? (W3.fbm(x * 0.03, z * 0.03, 2) - 0.5) * 3 + Math.max(0, mouthZ - 30 - z) * 0.05 : 0);
    grass(world, { count: 900, seed: 71, h: [0.3, 0.8], w: 0.7, c0: '#a0946a', c1: '#d8c898', place: (r) => {
      const x = (r() - 0.5) * 40, z = mouthZ - 2 - r() * 40;
      return Math.abs(x - cxAt(z)) < 1.2 && z > mouthZ - 14 ? null : [x, z];
    } });
    plant(world, 'broad', [[-9, mouthZ - 40, 1.1, 0.3], [7, mouthZ - 62, 1.2, 1.4], [-20, mouthZ - 85, 1.0, 2.5]], { seed: 83, h: 14, bole: 0.66, leaf: 'needles', leafTint: '#8a9a78', card: 2.6, up: 0.02, stems: 5, depth: 3, cards: 90, variants: 3, cast: false });
    // the work lamp: a bare bulb under a tin shade on its cable
    const lz = -12.5, lx = cxAt(lz) - 0.5;
    const cable = [];
    for (let z = 6; z >= -20; z -= 1) cable.push([cxAt(z) - 0.5 + Math.sin(z * 0.9) * 0.03, Ht - 0.22 - Math.abs(Math.sin(z * 0.5)) * 0.08, z]);
    const shade = [tube(cable, cable.map(() => 0.008), 4)];
    const bulbs = [];
    for (const z of [-4.5, lz]) {
      const x = cxAt(z) - 0.5;
      shade.push(cyAB([x, Ht - 0.26, z], [x, 2.95, z], 0.006, 0.006, 4), toNI(new T.ConeGeometry(0.17, 0.12, 14, 1, true).translate(x, 2.88, z)));
      add(world, new T.SphereGeometry(0.045, 10, 8).translate(x, 2.8, z), new T.MeshBasicMaterial({ color: new T.Color('#ffe2b8').multiplyScalar(3) }), { cast: false });
      lamp(world, [x, 2.72, z], '#ffc080', z === lz ? 2.4 : 1.5, 2.4, { range: 16 });
      bulbs.push({ x, y: 2.79, z, s: 0.35, c: [1.4, 1.0, 0.6], a: 0.7 }, { x, y: 2.79, z, s: 1.6, c: [0.4, 0.28, 0.16], a: 0.35 });
    }
    add(world, merge(shade.map(toNI)), plain('#1c1a18', 0.6, 0.3, { pbr: true, side: T.DoubleSide }));
    glows(world, bulbs);
    // daylight bouncing in off the floor of the mouth, and a faint spill behind the camera
    lamp(world, [cxAt(mouthZ + 3), 1.6, mouthZ + 3], '#e8dcc8', 1.6, 3, { range: 30 });
    lamp(world, [0.3, 3.4, 4], '#c8a078', 0.55, 3, { range: 14 });
    // dust hanging in the light
    motes(world, { box: [-2.2, 2.6, 0.3, 4, mouthZ, 4], count: 800, size: 0.005, gain: 1.7, color: '#ffe8c8', speed: 0.01, lit: (x, y, z) => Math.max(Math.exp(-((x - lx) ** 2 + (y - 2.7) ** 2 + (z - lz) ** 2) / 6), sstep(-14, mouthZ, z) * 0.9) });
    beams(world, [{ a: [cxAt(mouthZ) + 0.2, 3.2, mouthZ - 1], b: [cxAt(mouthZ + 12) - 0.2, 0.2, mouthZ + 13], r0: 1.4, r1: 2.0, amt: 0.07 }], { color: '#fff0dc', fadeA: 0.05, fadeB: 0.8, noise: 0.6 });
    camRig(world, [
      { p: [cxAt(3) + 0.35, 1.62, 3], l: [cxAt(mouthZ), 1.8, mouthZ], fov: 40 },
      { p: [cxAt(-5) - 0.15, 1.58, -5], l: [cxAt(mouthZ), 1.85, mouthZ], fov: 38 },
    ], { breath: 0.004 });
    world.grade = { sat: 0.3, contrast: 1.12, htint: [0.03, 0.02, 0.004], stint: [0.004, 0.004, 0.012], exposure: 1.0 };
    return world;
  };

  /* ---- a barbed-wire fence on wooden posts, with coiled wire between double lines */
  function wireFence(world, path, o = {}) {
    const R = W3.rng(o.seed || 5);
    const posts = [], wires = [], coils = [];
    const H = o.h || 2.7;
    const lines = o.double ? [-(o.sep || 2) / 2, (o.sep || 2) / 2] : [0];
    for (let s = 0; s < path.length - 1; s++) {
      const [x0, z0] = path[s], [x1, z1] = path[s + 1];
      const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      for (const off of lines) {
        let prev = null;
        for (let d = 0; d <= L + 0.01; d += o.gap || 3.2) {
          const x = x0 + dx * d - dz * off, z = z0 + dz * d + dx * off, y = world.height(x, z);
          posts.push(M4(x, y, z, R() * TAU, [1, 1, 1], (R() - 0.5) * 0.03, (R() - 0.5) * 0.03));
          if (prev) {
            for (let h = 0.2; h < H; h += 0.3) wires.push([prev[0], prev[1] + h, prev[2]], [x, y + h, z]);
            for (let k = 0; k < 3; k++) wires.push([prev[0], prev[1] + 0.3 + k * 0.9, prev[2]], [x, y + 1.2 + k * 0.6, z]);
          }
          prev = [x, y, z];
        }
      }
      if (o.double)
        for (let d = 0; d <= L; d += 0.28) {
          const x = x0 + dx * d, z = z0 + dz * d;
          coils.push(new T.Matrix4().compose(new T.Vector3(x, world.height(x, z) + 0.45, z), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(dx, 0.08 * Math.sin(d * 3), dz).normalize()), new T.Vector3(1, 1, 1)));
        }
    }
    inst(world, cy(0.07, 0.06, H + 0.15, 6), mat('barkGrey', { rep: [2, 1], rough: 0.95, color: o.postCol || '#7a7066' }), posts, { cast: true });
    wireMesh(world, wires, { r: 0.004, col: '#2a2826' });
    if (coils.length) inst(world, new T.TorusGeometry(0.45, 0.006, 3, 16), plain('#3a3834', 0.6, 0.5, { pbr: true }), coils, { cast: false });
  }
  /* ---- 'powCamp': Stalag Luft III, Sagan, the night of 24-25 March 1944 — seen from the edge of the wood where 'Harry' came up */
  B.powCamp = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 33, near: 0.05, fog: '#1e2533', fogD: 0.0105, hfD: 0.02, hfK: 0.3, sky: '#56627e', gnd: '#8a94a8', hemi: 0.42 });
    const moonDir = [-0.45, 0.52, -0.75];
    sky(world, { zen: '#05070c', hor: '#222a3a', cLit: '#2e384c', cDark: '#0c1016', cov: 0.62, seed: 95, haze: 0.16, moon: 0.35, moonDir, stars: 0.35, glowDir: moonDir, glowCol: '#1c2638', glowPow: 4 });
    sunLight(world, moonDir, '#94a4c8', 0.62, { shadow: true, extent: 44, at: [0, 0, -16], map: 2048 });
    fogGlow(world, moonDir, '#222c40', 5);
    const hgt = (x, z) => (W3.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.7;
    terrain(world, { w: 420, d: 420, cz: -120, nx: 140, nz: 140, h: hgt, mat: mat('snow', { rep: 1 / 4, vc: true, rough: 0.85, bump: 0.7 }), col: (x, z) => { const k = 0.88 + W3.fbm(x * 0.05, z * 0.05, 3) * 0.14; return [k * 0.93, k * 0.96, k]; } });
    // the double wire fence, coiled wire between; the warning rail inside
    const fz = -16;
    wireFence(world, [[-90, fz], [90, fz]], { double: true, sep: 2.4, gap: 3.2, h: 2.8 });
    const ww = [];
    for (let x = -90; x < 90; x += 5) ww.push(cy(0.05, 0.045, 0.55, 5).translate(x, hgt(x, fz - 10), fz - 10));
    add(world, merge(ww), mat('planks', { rep: 1, color: '#8a7a6a' }));
    wireMesh(world, [[-90, 0.5, fz - 10], [90, 0.5, fz - 10]], { r: 0.015, col: '#7a7266' });
    // the huts on their stilts, snow on the roofs; the guard tower at the wire
    const hut = bake(barrackGroup({ kind: 'hut', stilts: true, col: '#6e685c', roofCol: '#d4d8e0', len: 30, w: 10 }));
    const hl = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) hl.push(M4(-44 + i * 22 + (j ? 6 : 0), 0.65, fz - 32 - j * 30, Math.PI / 2 + (R() - 0.5) * 0.02));
    instParts(world, hut, hl);
    const tx = 12, tz = fz - 1.2;
    const tw = towerGroup({ h: 5.4, col: '#6a5e50', cw: 2.8, roofH: 1.1, roofCol: '#c8ccd4' });
    tw.position.set(tx, hgt(tx, tz), tz);
    world.scene.add(tw);
    // lamps on the fence, shades tilted to the wire
    const lampXs = [-40, -20, 0, 20, 40];
    const lpg = [];
    for (const x of lampXs) lpg.push(cy(0.07, 0.06, 4.6, 6).translate(x, hgt(x, fz + 1.6), fz + 1.6), toNI(new T.ConeGeometry(0.28, 0.22, 10, 1, true)).translate(x, 4.55, fz + 1.2));
    add(world, merge(lpg), plain('#2a2a2c', 0.8), { cast: true });
    const lamps = lampXs.map((x) => ({ x, y: 4.45, z: fz + 1.2, s: 0.9, c: [1.3, 1.1, 0.8], a: 0.85 }));
    glows(world, lamps);
    glows(world, lampXs.map((x) => ({ x, y: 4.2, z: fz + 1.2, s: 5, c: [0.3, 0.26, 0.18], a: 0.5 })));
    for (const x of [-20, 0, 20]) lamp(world, [x, 4.35, fz + 1.2], '#ffd49a', 1.1, 4.3, { range: 22 });
    // the searchlight on the tower, sweeping the strip between the wire and the trees
    const sp = [tx, 5.4 + 2.55, tz + 0.6];
    add(world, merge([cy(0.32, 0.32, 0.5, 14).rotateX(Math.PI / 2).translate(sp[0], sp[1], sp[2]), bx(0.1, 0.5, 0.1, sp[0], sp[1] - 0.4, sp[2])]), plain('#1e1e20', 0.5, 0.5, { pbr: true }), { cast: false });
    const sl = new T.SpotLight('#e4ecff', 300, 0, 0.1, 0.9, 2);
    sl.position.set(sp[0], sp[1], sp[2] + 0.3);
    world.scene.add(sl, sl.target);
    const bm = beams(world, [{ a: [0, 0, 0], b: [0, 0, 70], r0: 0.28, r1: 6.0, amt: 0.11 }], { color: '#dfe8ff', fadeA: 0.02, fadeB: 0.8, noise: 0.35, far: 0.004 })[0];
    const dir = new T.Vector3(), tgt = new T.Vector3(), up = new T.Vector3(0, 0, 1);
    world.on((t) => {
      const u = 0.5 + 0.5 * Math.sin(t * 0.22 - 0.9);
      tgt.set(lerp(18, -12, u), 0, -5.5 + Math.sin(t * 0.37) * 2.5);
      tgt.y = hgt(tgt.x, tgt.z);
      dir.copy(tgt).sub(sl.position).normalize();
      sl.target.position.copy(tgt);
      bm.position.set(sp[0], sp[1], sp[2] + 0.3);
      bm.quaternion.setFromUnitVectors(up, dir);
      bm.material.uniforms.uA.value.set(sp[0], sp[1], sp[2] + 0.3);
      bm.material.uniforms.uD.value.copy(dir);
    });
    glows(world, [{ x: sp[0], y: sp[1], z: sp[2] + 0.35, s: 1.1, c: [1.6, 1.7, 2.0], a: 0.9 }]);
    // 'Harry': the shaft came up short of the trees — a square hole, its boards, the rope to the wood, the trodden snow
    const hx = -0.9, hz = -3.6, hy = hgt(hx, hz);
    add(world, bx(0.72, 1.2, 0.72, hx, hy - 0.58, hz), new T.MeshBasicMaterial({ color: '#030304' }), { cast: false });
    const rim = [bx(0.9, 0.08, 0.12, hx, hy + 0.02, hz - 0.42), bx(0.9, 0.08, 0.12, hx, hy + 0.02, hz + 0.42), bx(0.12, 0.08, 0.72, hx - 0.42, hy + 0.02, hz), bx(0.12, 0.08, 0.72, hx + 0.42, hy + 0.02, hz)];
    rim.push(bx(1.3, 0.04, 0.2, hx + 0.9, hy + 0.03, hz + 0.3, 0.4), bx(1.1, 0.04, 0.18, hx + 0.7, hy + 0.05, hz + 0.6, -0.3));
    add(world, merge(rim), mat('planks', { rep: 1, color: '#7a6a58' }), { cast: true });
    const rope = [];
    for (let i = 0; i <= 16; i++) {
      const k = i / 16, x = lerp(hx - 0.3, -4.6, k), z = lerp(hz + 0.3, 1.4, k);
      rope.push([x, hgt(x, z) + 0.03 + Math.sin(k * Math.PI) * 0.01 + (k > 0.94 ? (k - 0.94) * 12 : 0), z]);
    }
    add(world, tube(rope, rope.map(() => 0.012), 5), plain('#6a5e4c', 0.9));
    trackDecal(world, [[hx, hz], [hx - 0.8, hz + 2.2], [-3.2, 0.8], [-5.2, 3.6], [-7.4, 7], [-9.4, 11]], { w: 1.6, fade0: 0.05, fade: 0.45, fogK: 1.2, strength: 1.9 });
    trackDecal(world, [[hx, hz - 1.5], [hx, hz + 1.5]], { w: 3, texW: 3, texL: 3, tex: 'spoil', fade0: 0, fade: 0, strength: 1.4 });
    // moonlight thrown back off the snow onto the trunks around us
    lamp(world, [1, 2, 13], '#8a9ac0', 0.1, 7, { range: 30 });
    // the pine wood: big trunks at the edge where we stand, the forest closing the camp's far side
    const trees = [[-4.2, 0.5, 1.05], [8.4, 1.6, 1.1], [7.8, 7.4, 1.0], [-6.8, 8.8, 0.95], [2.8, 12.5, 1.0], [-10, 4, 1.0], [12, -1, 0.95], [-2.4, 14, 1]];
    for (let i = 0; i < 40; i++) {
      const x = (R() - 0.5) * 120, z = 6 + R() * 40;
      if (Math.abs(x) < 12 && z < 16) continue;
      trees.push([x, z, 0.85 + R() * 0.3]);
    }
    plant(world, 'pine', trees, { seed: 23, h: 21, variants: 3, cast: true, leafShadow: false });
    treeline(world, [[-400, -120], [-150, -126], [100, -118], [400, -124]], { h: 24, color: '#141a24', kind: 'conifer', tileW: 100 });
    treeline(world, [[-500, -170], [500, -175]], { h: 28, color: '#1a2130', kind: 'conifer', tileW: 120, shift: 0.3 });
    snowfall(world, { count: 900, box: 18, height: 12, speed: 0.5, size: 0.024, color: '#aab4c8', alpha: 0.55, wind: [0.3, -0.1] });
    camRig(world, [
      { p: [0.9, 1.6, 9.2], l: [5, 0.9, -40], fov: 34 },
      { p: [0.3, 1.52, 6.0], l: [4.5, 0.7, -40], fov: 33 },
    ], { breath: 0.004 });
    world.grade = { sat: 0.26, contrast: 1.15, stint: [0, 0.012, 0.036], htint: [0.02, 0.022, 0.03], exposure: 1.2 };
    return world;
  };

  /* ---- 'snowfield': v: field (Lublin district, 3-4 November 1943) | crossroads (Baugnez, 17 December 1944) */
  B.snowfield = (P) => {
    const cross = P.v === 'crossroads';
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 33, fog: '#80868e', fogD: 0.0105, hfD: 0.035, hfK: 0.22, sky: '#8a929c', gnd: '#a8acb4', hemi: 0.78 });
    sky(world, { zen: '#343a42', hor: '#7c828a', cLit: '#8c9298', cDark: '#474d55', cov: 0.97, seed: cross ? 98 : 96, haze: 0.34, soft: 0.8 });
    const sunDir = cross ? [-0.62, 0.46, 0.62] : [0.38, 0.42, -0.82];
    sunLight(world, sunDir, '#d4d9e0', 0.62, { shadow: true, extent: 42, at: [2, 0, -16], map: 1024 });
    fogGlow(world, sunDir, '#40464e', 5);
    const hgt = (x, z) => (W3.fbm(x * 0.018, z * 0.018, 3) - 0.5) * 2.4 + Math.max(0, -z - 120) * 0.02;
    // thin snow over a harvested field: dark earth and stubble show through in streaks
    const col = (x, z) => {
      const n = W3.fbm(x * 0.05, z * 0.05, 3), m = W3.fbm(x * 0.4 + 7, z * 0.12, 2);
      const k = 0.84 + n * 0.12 - Math.max(0, m - 0.58) * 0.9;
      return [k * 0.95, k * 0.97, k];
    };
    terrain(world, { w: 520, d: 520, cz: -170, nx: 150, nz: 150, h: hgt, mat: cross ? mat('snow', { rep: 1 / 4, vc: true, rough: 0.85, bump: 0.7 }) : mat('snowFurrows', { rep: 1 / 5.6, vc: true, rough: 0.9, bump: 1.6 }), col });
    // dry stalks standing out of the snow near the lens
    const camX = cross ? 1.0 : 0.4;
    grass(world, { count: cross ? 2600 : 1400, seed: 81, tex: 'stalks', alphaTest: 0.3, h: [0.22, 0.55], w: 0.4, c0: '#8a7a60', c1: '#c4b090', wind: 0.04, place: (r) => {
      const x = camX + (r() - 0.5) * 60, z = 9 - r() * 50;
      if (cross && (Math.abs(x) < 3.6 || Math.abs(z + 14) < 3.6)) return null;
      if (r() > 0.4 + 0.6 * W3.fbm(x * 0.15, z * 0.15, 2)) return null;
      return [x, z];
    } });
    // the far woods closing the horizon, and a nearer copse to one side
    treeArc(world, 0, 10, 330, -1.25, 1.25, { h: 26, color: cross ? '#23282c' : '#2a2e32', kind: 'conifer', tileW: 110 });
    if (cross) treeArc(world, -70, -40, 70, -0.9, 0.2, { h: 22, color: '#1c2024', kind: 'conifer', tileW: 90, shift: 0.3 });
    else treeArc(world, -120, -10, 110, -0.7, 0.35, { h: 16, color: '#2c3034', kind: 'bare', tileW: 60, shift: 0.5 });
    if (!cross) {
      // many feet have trampled a band across the field; it runs on into the fog
      const pts = [];
      for (let i = 0; i <= 110; i++) {
        const z = 14 - i * 2.2;
        pts.push([-1.6 + Math.sin(z * 0.018 + 0.6) * 5 + Math.max(0, -z) * 0.05, z]);
      }
      trackDecal(world, pts, { w: 3.6, tile: 7.2, fade0: 0, fade: 1.25 });
      plant(world, 'bare', [[8.5, -19, 1.0, 0.5]], { seed: 67, h: 13, variants: 1, cast: true, barkTint: '#9a948c', windAmp: 0.03 });
      // a few fence posts left from a boundary, leaning
      const posts = [];
      for (let i = 0; i < 9; i++) {
        const x = -22 + i * 3.4 + (R() - 0.5) * 0.4, z = -34 - i * 1.1;
        posts.push(M4(x, hgt(x, z) - 0.1, z, R() * TAU, [1, 0.85 + R() * 0.3, 1], (R() - 0.5) * 0.14, (R() - 0.5) * 0.14));
      }
      inst(world, cy(0.075, 0.06, 1.4, 6), mat('barkGrey', { rep: [2, 1], rough: 0.95, color: '#6a645c' }), posts, { cast: true });
    } else {
      // the crossroads: two roads with frozen ruts, fence posts and wire, the signpost, the café-farmhouse on the corner
      const roadM = mat('snow', { rep: 1 / 4, vc: true, rough: 0.85, bump: 0.9 });
      for (const [ax, az, len, ang] of [[0, -60, 180, 0], [0, -14, 200, Math.PI / 2]]) {
        const g = new T.PlaneGeometry(8, len, 40, 260);
        g.rotateX(-Math.PI / 2);
        g.rotateY(ang);
        const p = g.attributes.position;
        const ca = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i) + ax, z = p.getZ(i) + az;
          const lx = ang ? z - az : x - ax;
          let rut = 0;
          for (const s0 of [-1.6, -0.8, 0.8, 1.6]) rut = Math.max(rut, Math.exp(-((lx - s0 + Math.sin((ang ? x : z) * 0.13) * 0.08) ** 2) / 0.035));
          const edge = sstep(2.4, 3.8, Math.abs(lx));
          const n = W3.fbm(x * 0.5, z * 0.5, 2);
          p.setXYZ(i, x, hgt(x, z) + lerp(0.05 - rut * 0.06, 0.012, edge), z);
          const tc = col(x, z);
          const k = (1 - rut * 0.5 * (0.7 + n * 0.6)) * (0.9 - (1 - edge) * (n - 0.4) * 0.14);
          ca.set([lerp(k * 0.9, tc[0], edge), lerp(k * 0.9, tc[1], edge), lerp(k * 0.94, tc[2], edge)], i * 3);
        }
        g.setAttribute('color', new T.BufferAttribute(ca, 3));
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
        g.computeVertexNormals();
        add(world, g, roadM, { cast: false });
      }
      const posts = [], caps = [];
      const post = (x, z) => {
        const y = hgt(x, z), s = 0.9 + R() * 0.2, rx = (R() - 0.5) * 0.08, rz = (R() - 0.5) * 0.08;
        posts.push(M4(x, y, z, R() * TAU, [1, s, 1], rx, rz));
        caps.push(M4(x + rz * -1.3 * s, y + 1.3 * s, z + rx * 1.3 * s, R() * TAU, [1, 1, 1]));
      };
      for (let x = 5; x < 90; x += 3.1) post(x, -9.2);
      for (let z = -19; z > -120; z -= 3.1) post(4.6, z);
      for (let x = -6; x > -60; x -= 3.1) post(x, -18.8);
      inst(world, cy(0.07, 0.06, 1.3, 7), mat('barkGrey', { rep: [2, 1], rough: 0.95, color: '#7a7268' }), posts, { cast: true });
      inst(world, new T.SphereGeometry(0.085, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1), mat('snow', { rep: 1, rough: 0.9, color: '#f2f4f8' }), caps, { cast: false });
      const wires = [];
      for (let x = 5; x < 86; x += 3.1) for (const h of [0.55, 1.05]) wires.push([x, hgt(x, -9.2) + h, -9.2], [x + 3.1, hgt(x + 3.1, -9.2) + h - 0.04, -9.2]);
      for (let z = -19; z > -116; z -= 3.1) for (const h of [0.55, 1.05]) wires.push([4.6, hgt(4.6, z) + h, z], [4.6, hgt(4.6, z - 3.1) + h - 0.04, z - 3.1]);
      wireMesh(world, wires, { r: 0.005, col: '#34302c' });
      // signpost: cast-iron post, white arms with black lettering
      const sgn = new T.Group();
      const iron = plain('#26262a', 0.6, 0.4, { pbr: true });
      add(null, merge([cy(0.065, 0.052, 2.9, 10), cy(0.12, 0.1, 0.3, 10), new T.SphereGeometry(0.07, 10, 6).translate(0, 2.92, 0)]), iron, { parent: sgn });
      for (const [txt, ry, y] of [['MALMEDY', 0.25, 2.6], ['LIGNEUVILLE', Math.PI + 0.1, 2.28], ['WAIMES', -1.35, 1.96]]) {
        const tx = signTex([{ text: txt, size: 150, weight: 700 }], { w: 1024, h: 190, bg: '#e6e4de', fg: '#16161a' });
        const piv = new T.Group();
        const arm = new T.Mesh(new T.BoxGeometry(1.25, 0.22, 0.03), new T.MeshLambertMaterial({ map: tx }));
        arm.position.set(0.72, y, 0);
        arm.castShadow = true;
        piv.add(arm);
        const tip = new T.Mesh(new T.ConeGeometry(0.11, 0.18, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.14), plain('#d8d6d0', 0.8));
        tip.position.set(1.43, y, 0);
        piv.add(tip);
        piv.rotation.y = ry;
        sgn.add(piv);
      }
      sgn.position.set(3.7, hgt(3.7, -6.2) - 0.05, -6.2);
      sgn.rotation.y = -0.15;
      world.scene.add(sgn);
      // the farmhouse (café) at the corner: fieldstone, snow on the roof, shutters closed
      const fh = house({ M: houseMats({ wall: 'fieldstone', wallCol: '#d0c8bc', roofTex: 'snow', roofCol: '#e8ecf0' }), w: 13, d: 8.5, h: 5.4, roof: 'gable', pitch: 1.0, seed: 31, win: [{ side: 'front', x: 1.4, y: 1.1, w: 1.0, h: 1.35, shut: 'closed' }, { side: 'front', x: 3.8, y: 1.1, w: 1.0, h: 1.35 }, { side: 'front', x: 8.6, y: 1.1, w: 1.0, h: 1.35 }, { side: 'front', x: 11, y: 1.1, w: 1.0, h: 1.35, shut: 'closed' }, { side: 'front', x: 3.8, y: 3.5, w: 0.9, h: 1.15 }, { side: 'front', x: 8.6, y: 3.5, w: 0.9, h: 1.15, shut: 'closed' }, { side: 'right', x: 3, y: 1.1, w: 0.9, h: 1.3 }, { side: 'right', x: 5.8, y: 3.4, w: 0.8, h: 1.0 }], door: { side: 'front', x: 6.1, w: 1.1, h: 2.25, open: 0 }, chimney: [3.2, 0], shutCol: '#4e5248', plinth: true });
      fh.position.set(-17, hgt(-17, -31) - 0.1, -31);
      fh.rotation.y = 0.45;
      world.scene.add(fh);
      // the barn beside it, lower, boarded gable
      const barn = house({ M: houseMats({ wall: 'fieldstone', wallCol: '#a8a094', roofTex: 'snow', roofCol: '#e4e8ec' }), w: 10, d: 8, h: 4.2, roof: 'gable', pitch: 0.9, seed: 33, win: [{ side: 'front', x: 2, y: 1.4, w: 0.7, h: 0.8 }], door: { side: 'front', x: 6.5, w: 3.0, h: 3.2, open: 0 }, shutCol: '#4e4a42' });
      barn.position.set(-29.5, hgt(-29.5, -38) - 0.1, -38.5);
      barn.rotation.y = 0.45;
      world.scene.add(barn);
      plant(world, 'bare', [[13, -27, 1.0, 1.2], [-30, -24, 0.8, 2.2]], { seed: 69, h: 13, variants: 2, cast: true, barkTint: '#9a948c', windAmp: 0.03 });
    }
    snowfall(world, { count: 2600, box: 22, height: 14, speed: 0.75, size: 0.034, color: '#e8ecf2', alpha: 0.9, wind: [0.7, -0.2] });
    mist(world, { area: [-80, 80, -160, 0], y: 0.2, dy: 3, size: 22, color: '#9aa0a8', alpha: 0.2, count: 46, drift: [0.4, 0], ground: hgt, near: 10 });
    camRig(world, cross
      ? [{ p: [1.6, 1.62, 7.5], l: [-6.5, 1.9, -26] }, { p: [1.1, 1.66, 2.2], l: [-7.5, 2.1, -26] }]
      : [{ p: [0.2, 1.45, 11], l: [4.2, 2.6, -30] }, { p: [-0.3, 1.5, 4.5], l: [4.6, 2.9, -30] }], { fov: 33 });
    world.grade = { sat: 0.18, contrast: 1.16, stint: [0, 0.008, 0.026], htint: [0.004, 0.008, 0.014], exposure: 0.94 };
    return world;
  };

  /* ---- an arcaded colonial block: ground-floor arcade on piers, shuttered upper floors, flat roof */
  function arcadeBlock(o) {
    const g = new T.Group();
    const L = o.len, D = 12, Hg = 4.6, Hu = 3.4, nu = o.floors || 2;
    const bay = 3.6;
    const n = Math.floor(L / bay);
    const wallM = mat('whitewash', { rep: 0.3, rough: 0.92, bump: 0.8, color: o.col || '#f0e8da' });
    const holes = [];
    for (let i = 0; i < n; i++) holes.push({ x: i * bay + 0.45, y: 0.02, w: bay - 0.9, h: Hg - 0.7, arch: true });
    const front = panel(n * bay, Hg, { depth: 0.5, holes });
    front.translate(0, 0, 0);
    add(null, front, wallM, { parent: g });
    // the back wall of the arcade with shop doors (closed shutters)
    const back = panel(n * bay, Hg, { depth: 0.3, holes: holes.map((q) => ({ x: q.x + 0.5, y: 0.02, w: q.w - 1.0, h: 2.8 })) });
    back.translate(0, 0, -3.2);
    add(null, back, wallM, { parent: g });
    const sh = [];
    for (const q of holes) sh.push(bx(q.w - 1.0, 2.8, 0.05, q.x + 0.5 + (q.w - 1.0) / 2, 1.42, -3.05));
    add(null, merge(sh), mat('tin', { rep: 1, rough: 0.7, color: o.shutCol || '#6a7a6e' }), { parent: g });
    add(null, bx(n * bay, 0.3, 3.4, (n * bay) / 2, Hg - 0.15, -1.45), wallM, { parent: g });
    // upper floors: windows with closed louvred shutters
    for (let f = 0; f < nu; f++) {
      const y0 = Hg + f * Hu;
      const wh = [];
      for (let i = 0; i < n; i++) wh.push({ x: i * bay + bay / 2 - 0.6, y: 0.8, w: 1.2, h: 1.9 });
      const up = panel(n * bay, Hu, { depth: 0.5, holes: wh });
      up.translate(0, y0, 0);
      add(null, up, wallM, { parent: g });
      const shu = [];
      for (const q of wh) {
        shu.push(bx(q.w, q.h, 0.04, q.x + q.w / 2, y0 + q.y + q.h / 2, 0.2));
        shu.push(bx(q.w + 0.3, 0.08, 0.3, q.x + q.w / 2, y0 + q.y - 0.04, 0.6));
      }
      add(null, merge(shu), mat('boards', { rep: 2, rough: 0.8, color: o.shutCol || '#6a8a74' }), { parent: g });
    }
    // parapet and cornice
    const top = Hg + nu * Hu;
    add(null, merge([bx(n * bay + 0.3, 0.9, 0.5, (n * bay) / 2, top + 0.45, 0.25), bx(n * bay + 0.5, 0.18, 0.7, (n * bay) / 2, top, 0.35)]), wallM, { parent: g });
    add(null, bx(n * bay, top, D - 3.5, (n * bay) / 2, top / 2, -3.5 - (D - 3.5) / 2), new T.MeshBasicMaterial({ color: '#0a0806', side: T.BackSide }), { parent: g, cast: false });
    g.userData = { len: n * bay, bay, Hg };
    return g;
  }
  function algFlagTex() {
    // green and white halves with a red crescent and star (the flag carried at Sétif)
    const c = cv(512, 340), g = c.getContext('2d');
    g.fillStyle = '#248c46';
    g.fillRect(0, 0, 256, 340);
    g.fillStyle = '#ece8e0';
    g.fillRect(256, 0, 256, 340);
    g.fillStyle = '#c01c24';
    g.beginPath();
    g.arc(262, 170, 86, 0, TAU);
    g.fill();
    g.fillStyle = '#ece8e0';
    g.save();
    g.beginPath();
    g.rect(256, 0, 256, 340);
    g.clip();
    g.beginPath();
    g.arc(290, 170, 70, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = '#248c46';
    g.save();
    g.beginPath();
    g.rect(0, 0, 256, 340);
    g.clip();
    g.beginPath();
    g.arc(290, 170, 70, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = '#c01c24';
    g.save();
    g.translate(300, 170);
    g.rotate(-0.3);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 16 : 40, a = (i / 10) * TAU - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
    g.restore();
    const R = W3.rng(3);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(80,60,40,${R() * 0.18})`;
      g.fillRect(R() * 512, R() * 340, 1 + R() * 4, 1 + R() * 3);
    }
    for (let i = 0; i < 10; i++) blob(g, 512, R() * 512, R() * 340, 20 + R() * 70, `rgba(120,96,60,${0.1 + R() * 0.12})`, 340);
    const t = ownTex(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  /* ---- 'algeria': Sétif, 8 May 1945 — whitewashed arcades in the afternoon dust, a flag left in the street */
  B.algeria = (P) => {
    const R = W3.rng(P.seed);
    const world = mkWorld({ fov: 34, near: 0.04, fog: '#aa9c84', fogD: 0.0085, hfD: 0.016, hfK: 0.25, sky: '#dcd8cc', gnd: '#a89070', hemi: 0.95 });
    const sunDir = [0.6, 0.78, 0.22];
    sky(world, { zen: '#6a88a8', hor: '#c4b8a0', sunDir, sunCol: '#fff0d0', glow: 0.5, cLit: '#e8e0d4', cDark: '#b4b8bc', cov: 0.25, seed: 97, haze: 0.32 });
    sunLight(world, sunDir, '#fff0d4', 3.4, { shadow: true, extent: 36, at: [0, 0, -14] });
    fogGlow(world, sunDir, '#4a3e2a', 3);
    const S = S3();
    const road = new T.PlaneGeometry(12, 160).rotateX(-Math.PI / 2).translate(0, 0.005, -60);
    const ru = road.attributes.uv;
    for (let i = 0; i < ru.count; i++) ru.setXY(i, ru.getX(i) * 12, ru.getY(i) * 160);
    add(world, road, mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#f2e4ca' }), { cast: false });
    for (const s of [-1, 1]) {
      const pv = S.surfMat('flags', 0.5, { bump: 0.6, mat: { color: '#d8ccb8', roughness: 0.9 } });
      const pg = bx(4, 0.16, 160, s * 8, 0.08, -60, 0, 0, 0, true);
      add(world, pg, pv, { cast: false });
    }
    terrain(world, { w: 400, d: 400, cz: -100, nx: 10, nz: 10, mat: mat('dirt', { rep: 1 / 3, rough: 0.95, color: '#d8c8a8' }) });
    // the arcaded blocks on both sides; the café sign under one arcade
    for (const s of [-1, 1]) {
      let z = 16;
      let i = 0;
      while (z > -110) {
        const len = 18 + R() * 14;
        const b = arcadeBlock({ len, floors: 1 + (i % 3 === 0 ? 1 : 0) + (s > 0 ? 1 : 0), col: ['#f0e8da', '#e8dcc8', '#f4ece0', '#e0d4c0'][(i + (s > 0 ? 2 : 0)) % 4], shutCol: ['#5a7a64', '#4a6a7a', '#6a7a5a'][i % 3] });
        const L2 = b.userData.len;
        b.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
        b.position.set(s * 10.4, 0.16, s < 0 ? z : z - L2);
        world.scene.add(b);
        if (s > 0 && i === 0) {
          const tex = signTex([{ text: 'CAFÉ DE FRANCE', size: 110, weight: 700, font: '"Source Serif 4", Georgia, serif' }], { w: 1024, h: 180, bg: '#1e2a24', fg: '#e8dcc0' });
          const sg = new T.Mesh(new T.PlaneGeometry(3.6, 0.62), new T.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
          sg.position.set(s * 10.4 - 0.52, 4.25, z - 5.4);
          sg.rotation.y = -Math.PI / 2;
          world.scene.add(sg);
        }
        z -= L2 + 5 + R() * 3;
        i++;
      }
    }
    // the avenue closes on a building across its far end
    const endB = arcadeBlock({ len: 34, floors: 2, col: '#e4d8c4', shutCol: '#5a6a5a' });
    endB.position.set(-endB.userData.len / 2, 0.16, -122);
    world.scene.add(endB);
    // trees along the avenue: plane trees
    const tl = [];
    for (let z = 12; z > -110; z -= 9) for (const s of [-1, 1]) tl.push([s * 6.8, z + (R() - 0.5), 0.9 + R() * 0.2]);
    plant(world, 'broad', tl, { seed: 73, h: 10, leaf: 'leafSummer', leafTint: '#b8c098', card: 2.2, bole: 0.4, variants: 3, cast: true });
    // the flag, fallen in the street: a cloth lying in folds, the pole beside it
    const fg = new T.PlaneGeometry(1.5, 1.0, 40, 28);
    fg.rotateX(-Math.PI / 2);
    const fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), z = fp.getZ(i);
      const fold = Math.max(0, Math.sin(x * 6.2 + z * 1.4 + 0.8)) ** 2 * 0.05 + Math.max(0, Math.sin(x * 11 - z * 3 + 2)) ** 3 * 0.025;
      const lump = Math.max(0, W3.fbm(x * 1.6 + 3, z * 1.6, 2) - 0.45) * 0.16;
      const nearPole = Math.exp(-(((x + 0.75) / 0.12) ** 2)) * 0.03;
      fp.setXYZ(i, x + Math.sin(z * 3) * 0.03, 0.012 + fold + lump + nearPole, z + Math.sin(x * 2.2) * 0.05);
    }
    fg.computeVertexNormals();
    const fgrp = new T.Group();
    add(null, fg, new T.MeshStandardMaterial({ map: algFlagTex(), roughness: 0.95, side: T.DoubleSide }), { parent: fgrp });
    // the pole along the hoist, running on past the cloth
    add(null, cyAB([-0.79, 0.024, -0.62], [-0.72, 0.026, 1.75], 0.02, 0.017, 8), mat('planks', { rep: 2, color: '#9a7a58' }), { parent: fgrp });
    fgrp.position.set(-0.35, 0, 1.9);
    fgrp.rotation.y = 0.42;
    world.scene.add(fgrp);
    // dust in the afternoon air
    motes(world, { box: [-9, 9, 0.2, 5, -30, 8], count: 700, size: 0.009, gain: 1.2, color: '#fff0d0', speed: 0.02, dx: 1 });
    W3.particles(world, {
      count: 50,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const life = 9, ph = ((t * 0.6 + hh(i) * life) % life) / life;
        out.x = -8 + ph * 16;
        out.z = 6 - hh(i * 3) * 60;
        out.y = 0.2 + ph * 1.5;
        out.w = out.h = 1.5 + ph * 4;
        out.r = 0.92;
        out.g = 0.84;
        out.b = 0.68;
        out.a = Math.sin(ph * Math.PI) * 0.1;
        out.rot = i + ph;
      },
    });
    camRig(world, [
      { p: [1.3, 1.45, 5.2], l: [-0.35, 0.05, 1.9], fov: 33 },
      { p: [1.4, 1.5, 5.5], l: [-0.4, 0.15, 1.7], fov: 33 },
      { p: [1.8, 1.9, 6.6], l: [-0.6, 1.3, -14], fov: 34 },
      { p: [2.05, 2.25, 7.4], l: [-0.8, 2.6, -40], fov: 34 },
    ], { ease: 0.6 });
    world.grade = { sat: 0.46, contrast: 1.12, htint: [0.04, 0.03, 0.005], stint: [0.004, 0.006, 0.012], exposure: 1.0 };
    return world;
  };

  /* ------------------------------------------------------------------ the kit: scene -> setting */
  // film id # scene index -> [setting, options]
  const PLACES = {
    '1939-09#4': ['ledger'],
    '1939-10#6': ['ward'],
    '1940-04#5': ['forest', { v: 'dawn' }],
    '1940-05#5': ['farm'],
    '1940-10#3': ['ghettoWall', { v: 'day' }],
    '1940-11#6': ['ghettoWall', { v: 'night' }],
    '1941-01#5': ['synagogue', { v: 'interior' }],
    '1941-06#6': ['town', { v: 'dawn' }],
    '1941-07#5': ['town', { v: 'barn' }],
    '1941-08#5': ['field'],
    '1941-09#5': ['ravine'],
    '1941-12#4': ['forest', { v: 'winter' }],
    '1942-01#5': ['ghettoStreet', { v: 'vilna' }],
    '1942-02#5': ['sea'],
    '1942-03#3': ['campForest', { v: 'thaw' }],
    '1942-04#3': ['road'],
    '1942-06#3': ['erased'],
    '1942-07#5': ['rails', { v: 'warsaw' }],
    '1942-09#1': ['ghettoStreet', { v: 'lodz' }],
    '1943-03#5': ['rails', { v: 'salonika' }],
    '1943-04#1': ['forest', { v: 'graves' }],
    '1943-05#3': ['synagogue', { v: 'exterior' }],
    '1943-06#4': ['ghettoStreet', { v: 'empty' }],
    '1943-08#4': ['campForest', { v: 'fire' }],
    '1943-09#4': ['coast'],
    '1943-10#3': ['campForest', { v: 'autumn' }],
    '1943-11#2': ['snowfield', { v: 'field' }],
    '1944-02#3': ['village', { v: 'caucasus' }],
    '1944-02#4': ['rails', { v: 'fossoli' }],
    '1944-03#3': ['cave'],
    '1944-03#6': ['powCamp'],
    '1944-04#2': ['camp', { v: 'woodpile' }],
    '1944-05#2': ['village', { v: 'crimea' }],
    '1944-05#3': ['ramp'],
    '1944-06#5': ['oradour'],
    '1944-07#5': ['camp', { v: 'majdanek' }],
    '1944-08#3': ['attic'],
    '1944-10#2': ['camp', { v: 'fire' }],
    '1944-11#5': ['danube'],
    '1944-12#3': ['snowfield', { v: 'crossroads' }],
    '1945-01#3': ['camp', { v: 'snow' }],
    '1945-04#3': ['camp', { v: 'buchenwald' }],
    '1945-05#5': ['algeria'],
    '1945-06#4': ['cliffs'],
    'epilogue#5': ['candles'],
  };
  // unknown scenes: by motif
  const BY_MOTIF = {
    candles: ['candles'],
    names: ['candles'],
    wire: ['camp', { v: 'snow' }],
    gate: ['camp', { v: 'snow' }],
    rails: ['rails', { v: 'fossoli' }],
    snowfield: ['snowfield', { v: 'field' }],
    'empty-street': ['ghettoStreet', { v: 'empty' }],
  };
  const GRADE = { sat: 0.34, contrast: 1.12, bloom: 0.6, thresh: 0.6, stint: [0, 0.006, 0.02], htint: [0.02, 0.012, 0.0], scratch: 0.3, ink: 0.06, exposure: 1.0, grain: 0.075, vign: 0.8 };
  const prevMemorial = K.__flatMemorial || K.memorial;
  function memorialShot(scene, film) {
    const p = scene.params || {};
    const idx = film && film.scenes ? film.scenes.indexOf(scene) : -1;
    const key = (film && film.id) + '#' + idx;
    let entry = PLACES[key];
    if (!entry || !B[entry[0]]) entry = BY_MOTIF[p.motif] || ['candles'];
    if (!B[entry[0]]) entry = ['candles'];
    if (!B[entry[0]]) return (K.__flatMemorial || prevMemorial)(scene, film);
    const name = entry[0], opts = entry[1] || {};
    const seed = NF.seedOf(key + name + (opts.v || ''));
    const wkey = 'mem3d|' + key + '|' + name + '|' + (opts.v || '');
    const P = Object.assign({ seed, film, scene, key }, opts);
    const shot = {
      minDur: 8,
      grade: Object.assign({}, GRADE),
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S, t, info) => {
        if (shot.flat) return shot.flat.draw(S, t, info);
        let world;
        try {
          world = W3.cached(wkey, () => {
            const w = B[name](P);
            finish(w);
            return w;
          });
        } catch (e) {
          // never leave a black frame: fall back to the 2D memorial for this scene
          console.error('memorial3d: building ' + name + ' failed', e);
          shot.flat = (K.__flatMemorial || prevMemorial)(scene, film);
          return shot.flat.draw(S, t, info);
        }
        if (world.grade && !shot.graded) {
          Object.assign(shot.grade, world.grade);
          shot.graded = true;
        }
        world.dur = (info && info.dur) || 12;
        const c = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(c, 0, 0, W, H));
      },
    };
    return shot;
  }
  K.memorial = function (scene, film) {
    if (!W3.available() || NF.force2D) return (K.__flatMemorial || prevMemorial)(scene, film);
    try {
      return memorialShot(scene, film);
    } catch (e) {
      console.error('memorial3d failed', e);
      return (K.__flatMemorial || prevMemorial)(scene, film);
    }
  };
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.memorial = memorialShot;
  NF.MEM3D = { PLACES, B, finish };
})();
