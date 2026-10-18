/* WW2 Chronicle — studio portraits of the characters for the Characters pages, rendered
   from the same 3D busts as the films and printed like a 1940s silver-gelatin photograph:
   a mottled painted backdrop, a hard key light, monochrome with warm highlights, grain
   and a soft vignette. Offline use only (tools/portraits.js); the site ships the JPEGs. */
(function () {
  'use strict';
  const NF = window.NF;
  const B3 = NF.B3;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  // painted studio backdrop: a dark ground, a light pool behind the head, slow mottling
  function backdrop(W, H, o) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const R = rng(o.seed || 7);
    g.fillStyle = o.ground || '#242220';
    g.fillRect(0, 0, W, H);
    const px = W * (0.5 - 0.16 * (o.face || 1)), py = H * 0.32;
    let gr = g.createRadialGradient(px, py, 0, px, py, W * 0.85);
    gr.addColorStop(0, o.pool || 'rgba(150,144,134,0.95)');
    gr.addColorStop(0.45, 'rgba(90,86,80,0.55)');
    gr.addColorStop(1, 'rgba(20,19,18,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // mottling: many soft blobs, light and dark
    for (let i = 0; i < 70; i++) {
      const x = R() * W, y = R() * H, r = W * (0.06 + R() * 0.22);
      const light = R() < 0.5;
      const b = g.createRadialGradient(x, y, 0, x, y, r);
      b.addColorStop(0, light ? 'rgba(200,190,175,0.07)' : 'rgba(0,0,0,0.09)');
      b.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = b;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // floor of the frame darker
    gr = g.createLinearGradient(0, H * 0.55, 0, H);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    return c;
  }
  // monochrome print: luminance, tone curve, warm/cool split toning, grain, vignette
  function print(c, o) {
    const W = c.width, H = c.height, g = c.getContext('2d');
    const im = g.getImageData(0, 0, W, H), d = im.data;
    const R = rng((o.seed || 7) * 31 + 5);
    const lo = [14, 13, 12], mid = [118, 113, 104], hi = [240, 232, 214];
    const curve = (v) => {
      // gentle S with a lifted toe (paper never goes fully black)
      const s = v * v * (3 - 2 * v);
      return clamp(0.035 + 0.94 * (0.55 * s + 0.45 * Math.pow(v, 0.92)));
    };
    const exp = o.exposure || 1;
    const cx = W * 0.5, cy = H * 0.42, rmax = Math.hypot(W * 0.62, H * 0.62);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        // panchromatic film: reds a little darker than the eye sees them
        let v = ((d[i] * 0.27 + d[i + 1] * 0.62 + d[i + 2] * 0.11) / 255) * exp;
        v = curve(clamp(v));
        const r = Math.hypot(x - cx, y - cy) / rmax;
        v *= 1 - 0.42 * Math.pow(clamp(r), 2.2);
        v = clamp(v + (R() + R() + R() - 1.5) * 0.045);
        const t = v < 0.5 ? v / 0.5 : (v - 0.5) / 0.5;
        const A = v < 0.5 ? lo : mid, B = v < 0.5 ? mid : hi;
        d[i] = A[0] + (B[0] - A[0]) * t;
        d[i + 1] = A[1] + (B[1] - A[1]) * t;
        d[i + 2] = A[2] + (B[2] - A[2]) * t;
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  // separable box blur (3 passes ~ gaussian) on a Float32 field
  function blur(src, W, H, r) {
    if (r < 1) return src.slice();
    let a = src.slice(), b = new Float32Array(W * H);
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < H; y++) {
        let acc = 0;
        const row = y * W;
        for (let x = -r; x <= r; x++) acc += a[row + clamp(x, 0, W - 1)];
        for (let x = 0; x < W; x++) {
          b[row + x] = acc / (2 * r + 1);
          acc += a[row + Math.min(W - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < W; x++) {
        let acc = 0;
        for (let y = -r; y <= r; y++) acc += b[clamp(y, 0, H - 1) * W + x];
        for (let y = 0; y < H; y++) {
          a[y * W + x] = acc / (2 * r + 1);
          acc += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x];
        }
      }
    }
    return a;
  }
  /* Line engraving after the manner of a 1940s banknote or book frontispiece: parallel
     lines that swell with the shadow and bend with the form, a second cut across them in
     the darks, contours from the tone edges, on cream paper inside an oval. */
  function engrave(c, mask, o) {
    const W = c.width, H = c.height, g = c.getContext('2d');
    const im = g.getImageData(0, 0, W, H), d = im.data;
    const mk = mask.getContext('2d').getImageData(0, 0, W, H).data;
    const N = W * H, L = new Float32Array(N), A = new Float32Array(N);
    const exp = o.exposure || 1;
    for (let i = 0; i < N; i++) {
      const j = i * 4;
      L[i] = clamp(((d[j] * 0.27 + d[j + 1] * 0.62 + d[j + 2] * 0.11) / 255) * exp);
      A[i] = mk[j + 3] / 255;
    }
    const s = W / 900; // scale of the line work
    const Lb = blur(L, W, H, Math.max(1, Math.round(1.5 * s)));
    const Lf = blur(L, W, H, Math.round(26 * s)); // the form, for bending the lines
    const Ab = blur(A, W, H, Math.round(2 * s));
    const period = 7.2 * s, period2 = 9.5 * s;
    const R = rng((o.seed || 7) * 13 + 3);
    const ink = [24, 21, 19], paper = [239, 230, 210];
    const cx = W * 0.5, cy = H * 0.46, rx = W * 0.47, ry = H * 0.475;
    const ang = (o.face || 1) * 0.42;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const a = Ab[i];
        // tone: the figure from the render, the background a pale even ground
        let v = Lb[i];
        v = clamp((v - 0.04) / 0.86);
        v = Math.pow(v, 0.85);
        const bgTone = 0.86 - 0.18 * clamp(((x - cx) * (x - cx)) / (rx * rx) + ((y - cy) * (y - cy)) / (ry * ry) - 0.2);
        const t = a * v + (1 - a) * bgTone;
        // first cut: near-horizontal lines bent by the form
        const bend = a * (Lf[i] - 0.5) * period * 2.4;
        let ph = (y + bend + Math.sin(x / (W * 0.18)) * period * 0.6) / period;
        let dl = Math.abs(ph - Math.floor(ph) - 0.5) * 2; // 0 on the line .. 1 between
        const th1 = clamp(1 - t) * 1.05;
        let cov = clamp((th1 - dl) * period * 0.55 + 0.5);
        // second cut across, only in the darker half of the figure
        const th2 = t < 0.52 ? clamp((0.52 - t) / 0.52) * 0.95 : 0;
        if (th2 > 0) {
          const u = (x * ca + y * sa + bend * 0.6) / period2;
          const d2 = Math.abs(u - Math.floor(u) - 0.5) * 2;
          cov = Math.max(cov, clamp((th2 - d2) * period2 * 0.55 + 0.5));
        }
        // o.tone: no lines, only the ink they would lay down on average (for small versions)
        if (o.tone) cov = clamp(Math.min(1, th1) + th2 - Math.min(1, th1) * th2);
        // the deepest shadows close up
        if (t < 0.1) cov = Math.max(cov, clamp((0.1 - t) * 12));
        // contours: where the tone or the silhouette changes fast
        const xm = Math.max(0, x - 1), xp = Math.min(W - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
        const gx = Lb[y * W + xp] - Lb[y * W + xm], gy = Lb[yp * W + x] - Lb[ym * W + x];
        const ax = Ab[y * W + xp] - Ab[y * W + xm], ay = Ab[yp * W + x] - Ab[ym * W + x];
        const edge = clamp(Math.hypot(gx, gy) * 3.2 * a + Math.hypot(ax, ay) * 2.2 - 0.12);
        cov = Math.max(cov, edge * 0.9);
        // outside the oval: bare paper
        const e = ((x - cx) * (x - cx)) / (rx * rx) + ((y - cy) * (y - cy)) / (ry * ry);
        if (e > 1) cov = e < 1.004 ? 0.85 : 0;
        cov = clamp(cov * (0.92 + 0.16 * R()));
        const j = i * 4;
        const fib = (R() - 0.5) * 6;
        d[j] = paper[0] + (ink[0] - paper[0]) * cov + fib;
        d[j + 1] = paper[1] + (ink[1] - paper[1]) * cov + fib;
        d[j + 2] = paper[2] + (ink[2] - paper[2]) * cov + fib;
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  /* o = { who (id or {id, hat, outfit}), face (+1 subject turned to frame-right, -1 left), yaw,
          size (px width, height = 1.25 × width), frame ('close'|'medium'), camY, key, fill, rim1,
          rim2, amb, exposure, seed, color (true: skip the monochrome print), style ('engrave'),
          tone (true: the engraving's tone without its lines) } */
  NF.portrait = function (o) {
    const W = Math.round(o.size || 900), H = Math.round(W * 1.25);
    const face = o.face || 1;
    const seed = o.seed || (NF.seedOf ? NF.seedOf(typeof o.who === 'string' ? o.who : o.who.id) : 7);
    const c = backdrop(W, H, { face, seed, ground: o.ground, pool: o.pool });
    const bust = B3.render({
      who: o.who,
      face,
      yaw: o.yaw == null ? 0.42 : o.yaw,
      pitch: o.pitch || 0,
      headYaw: o.headYaw || 0,
      frame: o.frame || 'close',
      dist: o.dist == null ? 11.6 : o.dist,
      tgtY: o.tgtY == null ? 7.3 : o.tgtY,
      size: W,
      aspect: 1.25,
      camY: o.camY == null ? 0.15 : o.camY,
      mouth: 0,
      blink: 0,
      t: 1,
      key: Object.assign({ dir: [-0.7 * face, 0.5, 0.5], color: '#fff2e4', amt: 1.35 }, o.key || {}),
      fill: Object.assign({ dir: [0.75 * face, -0.05, 0.65], color: '#8a929e', amt: 0.22 }, o.fill || {}),
      rim1: Object.assign({ dir: [0.9 * face, 0.4, -0.5], color: '#e8eef8', amt: 0.55 }, o.rim1 || {}),
      rim2: Object.assign({ dir: [-0.9 * face, 0.25, -0.6], color: '#ffe8d0', amt: 0.22 }, o.rim2 || {}),
      amb: o.amb || '#1c1e22',
      crisp: o.crisp == null ? 0.5 : o.crisp,
    });
    const g = c.getContext('2d');
    if (o.style === 'engrave') {
      // the figure alone, on black, plus its silhouette as a mask
      const fig = document.createElement('canvas');
      fig.width = W;
      fig.height = H;
      const fg = fig.getContext('2d');
      fg.fillStyle = '#000';
      fg.fillRect(0, 0, W, H);
      const mask = document.createElement('canvas');
      mask.width = W;
      mask.height = H;
      if (bust) {
        fg.drawImage(bust, 0, 0, W, H);
        mask.getContext('2d').drawImage(bust, 0, 0, W, H);
      }
      return engrave(fig, mask, { seed, exposure: o.exposure || 1.15, face, tone: o.tone });
    }
    if (bust) g.drawImage(bust, 0, 0, W, H);
    return o.color ? c : print(c, { seed, exposure: o.exposure });
  };
})();
