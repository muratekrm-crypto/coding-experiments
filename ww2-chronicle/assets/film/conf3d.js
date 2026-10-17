/* WW2 Chronicle — conference wide shots, rebuilt in 3D.
   Panelled rooms with real window openings, curtains, chandeliers and desk lamps, a
   reflective parquet floor lit by an environment captured from the room itself, tables
   dressed with cloth, papers, glasses and flags, chairs, and the cast seated or standing.
   Several camera set-ups per scene (establishing, tracking along the table, over the
   shoulder, high angle). Close-ups and inserts still come from the flat kit (busts, the
   treaty insert). Every frame is a pure function of scene time. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const base = K.__flatConference;
  if (!base || !W3) return;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady();
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const hh = (n) => W3.hash(n);
  let T = null;
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  const shade = (hex, k) => {
    const c = new T.Color(hex);
    c.multiplyScalar(k);
    return '#' + c.getHexString();
  };

  /* ------------------------------------------------------------------ canvas textures */
  const TX = new Map();
  function texOf(key, w, h, draw, o = {}) {
    if (TX.has(key)) return TX.get(key);
    const c = mk(w, h), g = c.getContext('2d');
    const R = W3.rng(key.length * 131 + key.charCodeAt(0) * 17 + (o.seed || 0));
    const bc = o.bump ? mk(w, h) : null;
    draw(g, w, h, R, bc ? bc.getContext('2d') : null);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    let bump = null;
    if (bc) {
      bump = new T.CanvasTexture(bc);
      bump.wrapS = bump.wrapT = T.RepeatWrapping;
    }
    const r = { map, bump, canvas: c };
    TX.set(key, r);
    return r;
  }
  function noiseSpecks(g, w, h, R, n, rgb, a0, a1, s0 = 1, s1 = 3) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${rgb},${a0 + R() * (a1 - a0)})`;
      g.fillRect(R() * w, R() * h, s0 + R() * (s1 - s0), s0 + R() * (s1 - s0));
    }
  }
  function blotch(g, w, h, R, n, rgba, r0, r1) {
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, r = r0 + R() * (r1 - r0);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  // wood grain inside a rectangle (vertical or horizontal)
  function grain(g, x, y, w, h, rgb, R, vertical) {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    g.fillRect(x, y, w, h);
    const L = vertical ? h : w, S = vertical ? w : h;
    const n = Math.max(8, Math.round(S / 3));
    for (let i = 0; i < n; i++) {
      const o = R() * S, a = 1 + R() * 4, k = 1 + R() * 3, p = R() * TAU;
      g.strokeStyle = R() < 0.7 ? `rgba(20,10,4,${0.05 + R() * 0.16})` : `rgba(255,220,170,${0.03 + R() * 0.05})`;
      g.lineWidth = 0.6 + R() * 1.8;
      g.beginPath();
      for (let s = 0; s <= L; s += 6) {
        const d = o + Math.sin((s / L) * TAU * k + p) * a;
        if (vertical) s === 0 ? g.moveTo(x + d, y + s) : g.lineTo(x + d, y + s);
        else s === 0 ? g.moveTo(x + s, y + d) : g.lineTo(x + s, y + d);
      }
      g.stroke();
    }
    g.restore();
  }
  const rgbOf = (hex) => {
    const c = new T.Color(hex).convertSRGBToLinear ? new T.Color(hex) : new T.Color(hex);
    return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
  };
  // damask: ogee medallions, tone on tone
  function damask(g, x, y, w, h, col, R) {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
    const s = 64;
    g.strokeStyle = 'rgba(255,240,210,0.07)';
    g.fillStyle = 'rgba(255,240,210,0.05)';
    g.lineWidth = 2;
    for (let yy = y - s; yy < y + h + s; yy += s)
      for (let xx = x - s; xx < x + w + s; xx += s) {
        const ox = (Math.floor((yy - y) / s) % 2) * s * 0.5;
        const cx = xx + ox, cy = yy;
        g.beginPath();
        g.moveTo(cx, cy - s * 0.46);
        g.bezierCurveTo(cx + s * 0.34, cy - s * 0.2, cx + s * 0.34, cy + s * 0.2, cx, cy + s * 0.46);
        g.bezierCurveTo(cx - s * 0.34, cy + s * 0.2, cx - s * 0.34, cy - s * 0.2, cx, cy - s * 0.46);
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, s * 0.09, 0, TAU);
        g.fill();
      }
    noiseSpecks(g, w, h, R, 2000, '0,0,0', 0, 0.06, 1, 2);
    g.restore();
  }
  /* A panelled bay: dado panel, tall upper panel (wood, paint or fabric field), cornice zone.
     1 texture unit = one bay (bayW m wide, Hc m high). */
  function panelTex(st) {
    const key = 'panel|' + JSON.stringify(st);
    return texOf(
      key,
      512,
      Math.min(2048, Math.round((512 * st.Hc) / st.bay)),
      (g, w, h, R, b) => {
        const ppm = w / st.bay;
        const Y = (m) => h - m * ppm; // metres from the floor -> canvas y
        const wood = st.kind === 'oak' || st.kind === 'walnut';
        const baseRGB = rgbOf(st.wall);
        if (wood) grain(g, 0, 0, w, h, baseRGB, R, true);
        else {
          g.fillStyle = st.wall;
          g.fillRect(0, 0, w, h);
          blotch(g, w, h, R, 30, 'rgba(0,0,0,0.05)', 40, 200);
          noiseSpecks(g, w, h, R, 3000, '0,0,0', 0, 0.05, 1, 3);
        }
        b.fillStyle = '#808080';
        b.fillRect(0, 0, w, h);
        const inset = 0.16 * ppm;
        const dado = st.dado == null ? 0.95 : st.dado;
        const corn = 0.5;
        const rects = [
          [inset, Y(dado - 0.12), w - 2 * inset, Y(0.18) - Y(dado - 0.12)],
          [inset, Y(st.Hc - corn - 0.18), w - 2 * inset, Y(dado + 0.2) - Y(st.Hc - corn - 0.18)],
        ];
        rects.forEach(([x, y, rw, rh], i) => {
          // field
          if (i === 1 && st.field === 'damask') damask(g, x + 14, y + 14, rw - 28, rh - 28, st.fieldCol || shade(st.wall, 0.8), R);
          else if (wood) grain(g, x + 14, y + 14, rw - 28, rh - 28, rgbOf(shade(st.wall, 0.92)), R, true);
          else if (st.fieldCol) {
            g.fillStyle = st.fieldCol;
            g.fillRect(x + 14, y + 14, rw - 28, rh - 28);
          }
          // raised frame: light top-left, dark bottom-right, then the sunk bevel of the field
          const bev = (x0, y0, ww, hh2, lw, light, dark) => {
            g.lineWidth = lw;
            g.strokeStyle = light;
            g.beginPath();
            g.moveTo(x0, y0 + hh2);
            g.lineTo(x0, y0);
            g.lineTo(x0 + ww, y0);
            g.stroke();
            g.strokeStyle = dark;
            g.beginPath();
            g.moveTo(x0 + ww, y0);
            g.lineTo(x0 + ww, y0 + hh2);
            g.lineTo(x0, y0 + hh2);
            g.stroke();
          };
          bev(x, y, rw, rh, 5, 'rgba(255,235,200,0.22)', 'rgba(0,0,0,0.5)');
          bev(x + 12, y + 12, rw - 24, rh - 24, 4, 'rgba(0,0,0,0.45)', 'rgba(255,235,200,0.18)');
          if (st.gilt) {
            g.strokeStyle = 'rgba(214,176,90,0.75)';
            g.lineWidth = 2;
            g.strokeRect(x + 7, y + 7, rw - 14, rh - 14);
          }
          b.fillStyle = '#b0b0b0';
          b.fillRect(x, y, rw, rh);
          b.fillStyle = '#707070';
          b.fillRect(x + 12, y + 12, rw - 24, rh - 24);
          b.fillStyle = '#909090';
          b.fillRect(x + 16, y + 16, rw - 32, rh - 32);
        });
        // dado rail
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(0, Y(dado + 0.06), w, 4);
        g.fillStyle = 'rgba(255,235,200,0.2)';
        g.fillRect(0, Y(dado + 0.06) + 4, w, 3);
        b.fillStyle = '#c8c8c8';
        b.fillRect(0, Y(dado + 0.07), w, 0.06 * ppm);
        // wear and smoke staining toward the top
        const gr = g.createLinearGradient(0, 0, 0, h * 0.4);
        gr.addColorStop(0, 'rgba(10,6,2,0.25)');
        gr.addColorStop(1, 'rgba(10,6,2,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h * 0.4);
      },
      { bump: true }
    );
  }
  function herringbone(tone) {
    return texOf(
      'herring|' + tone,
      1024,
      1024,
      (g, w, h, R, b) => {
        const base = rgbOf(tone);
        g.fillStyle = '#140c06';
        g.fillRect(0, 0, w, h);
        b.fillStyle = '#303030';
        b.fillRect(0, 0, w, h);
        // 2 m tile: planks 7 cm x 42 cm at 45 degrees
        const ppm = w / 2, pw = 0.07 * ppm, pl = 0.42 * ppm;
        g.save();
        b.save();
        for (const ctx of [g, b]) {
          ctx.translate(w / 2, h / 2);
          ctx.rotate(Math.PI / 4);
        }
        const span = w * 0.8;
        for (let row = -span; row < span; row += pl) {
          for (let col = -span, k = 0; col < span; col += pw, k++) {
            const flip = k % 2;
            const v = 0.78 + R() * 0.36;
            const c = [base[0] * v, base[1] * v, base[2] * v].map((q) => Math.min(255, Math.round(q)));
            const x = col, y = row + (flip ? pl / 2 : 0);
            g.save();
            g.translate(x, y);
            if (flip) g.rotate(Math.PI / 2);
            grain(g, 0.8, 0.8, flip ? pl - 1.6 : pw - 1.6, flip ? pw - 1.6 : pl - 1.6, c, R, !flip);
            g.restore();
            b.fillStyle = '#9a9a9a';
            b.save();
            b.translate(x, y);
            if (flip) b.rotate(Math.PI / 2);
            b.fillRect(1, 1, (flip ? pl : pw) - 2, (flip ? pw : pl) - 2);
            b.restore();
          }
        }
        g.restore();
        b.restore();
        blotch(g, w, h, R, 18, 'rgba(0,0,0,0.14)', 60, 240);
        blotch(g, w, h, R, 10, 'rgba(255,230,190,0.05)', 80, 220);
      },
      { bump: true }
    );
  }
  function boards(tone) {
    return texOf('boards|' + tone, 1024, 1024, (g, w, h, R) => {
      const base = rgbOf(tone);
      const n = 8;
      for (let i = 0; i < n; i++) {
        const v = 0.8 + R() * 0.3;
        grain(g, 0, (i * h) / n, w, h / n - 3, base.map((q) => Math.min(255, Math.round(q * v))), R, false);
        g.fillStyle = 'rgba(0,0,0,0.8)';
        g.fillRect(0, ((i + 1) * h) / n - 3, w, 3);
      }
      blotch(g, w, h, R, 20, 'rgba(0,0,0,0.12)', 60, 200);
    });
  }
  function marble(col, vein) {
    return texOf('marble|' + col + vein, 512, 512, (g, w, h, R) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      blotch(g, w, h, R, 40, 'rgba(255,255,255,0.06)', 30, 160);
      blotch(g, w, h, R, 30, 'rgba(0,0,0,0.06)', 30, 160);
      g.strokeStyle = vein;
      for (let k = 0; k < 14; k++) {
        g.lineWidth = 0.5 + R() * 2;
        g.globalAlpha = 0.25 + R() * 0.4;
        let x = R() * w, y = R() * h, a = R() * TAU;
        g.beginPath();
        g.moveTo(x, y);
        for (let s = 0; s < 60; s++) {
          a += (R() - 0.5) * 0.7;
          x += Math.cos(a) * 9;
          y += Math.sin(a) * 9;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
    });
  }
  // square floor tiles (black and white or two marbles)
  function tiles(a, b2) {
    return texOf('tiles|' + a + b2, 512, 512, (g, w, h, R) => {
      const n = 4, s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = (i + j) % 2 ? a : b2;
          g.fillRect(i * s, j * s, s, s);
        }
      blotch(g, w, h, R, 40, 'rgba(0,0,0,0.08)', 20, 90);
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 2;
      for (let i = 0; i <= n; i++) {
        g.beginPath();
        g.moveTo(i * s, 0);
        g.lineTo(i * s, h);
        g.moveTo(0, i * s);
        g.lineTo(w, i * s);
        g.stroke();
      }
    });
  }
  // oriental rug: border bands, field, lozenge medallion, small motifs, wear
  function rugTex(pal) {
    return texOf('rug|' + pal.join(), 1024, 640, (g, w, h, R) => {
      const [field, border, motif, ink] = pal;
      g.fillStyle = border;
      g.fillRect(0, 0, w, h);
      const band = (m, col) => {
        g.fillStyle = col;
        g.fillRect(m, m, w - 2 * m, h - 2 * m);
      };
      band(18, ink);
      band(24, border);
      band(70, ink);
      band(76, field);
      // border motifs
      g.fillStyle = motif;
      g.globalAlpha = 0.55;
      for (let x = 40; x < w - 20; x += 34) {
        g.beginPath();
        g.moveTo(x, 36);
        g.lineTo(x + 10, 47);
        g.lineTo(x, 58);
        g.lineTo(x - 10, 47);
        g.fill();
        g.beginPath();
        g.moveTo(x, h - 36);
        g.lineTo(x + 10, h - 47);
        g.lineTo(x, h - 58);
        g.lineTo(x - 10, h - 47);
        g.fill();
      }
      // field lattice
      g.globalAlpha = 0.3;
      for (let y = 100; y < h - 90; y += 40)
        for (let x = 100 + ((y / 40) % 2) * 20; x < w - 90; x += 40) {
          g.fillStyle = R() < 0.5 ? motif : ink;
          g.fillRect(x, y, 6, 6);
        }
      g.globalAlpha = 1;
      // medallion (low contrast: an old, worn rug)
      const cx = w / 2, cy = h / 2;
      g.globalAlpha = 0.45;
      for (const [s, col] of [[1, ink], [0.86, motif], [0.7, border], [0.46, field], [0.3, motif], [0.14, ink]]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(cx - 300 * s, cy);
        g.lineTo(cx, cy - 190 * s);
        g.lineTo(cx + 300 * s, cy);
        g.lineTo(cx, cy + 190 * s);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 16000, '0,0,0', 0, 0.12, 1, 2);
      noiseSpecks(g, w, h, R, 6000, '255,240,220', 0, 0.05, 1, 2);
      blotch(g, w, h, R, 8, 'rgba(255,240,220,0.06)', 80, 260); // wear
    });
  }
  function feltTex(col) {
    return texOf('felt|' + col, 256, 256, (g, w, h, R) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 9000, '0,0,0', 0, 0.12, 1, 2);
      noiseSpecks(g, w, h, R, 4000, '255,255,255', 0, 0.05, 1, 2);
      blotch(g, w, h, R, 8, 'rgba(0,0,0,0.08)', 30, 90);
    });
  }
  function linenTex() {
    return texOf('linen', 512, 512, (g, w, h, R) => {
      g.fillStyle = '#c4beb2';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        g.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.03})`;
        g.fillRect(0, y, w, 1);
      }
      for (let x = 0; x < w; x += 2) {
        g.fillStyle = `rgba(0,0,0,${0.015 + R() * 0.02})`;
        g.fillRect(x, 0, 1, h);
      }
      // pressed folds
      g.fillStyle = 'rgba(0,0,0,0.05)';
      g.fillRect(w / 2 - 1, 0, 2, h);
      g.fillRect(0, h / 2 - 1, w, 2);
    });
  }
  function plasterTex(col) {
    return texOf('plaster|' + col, 512, 512, (g, w, h, R) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      blotch(g, w, h, R, 50, 'rgba(0,0,0,0.05)', 30, 140);
      blotch(g, w, h, R, 30, 'rgba(255,255,255,0.04)', 30, 140);
      noiseSpecks(g, w, h, R, 6000, '0,0,0', 0, 0.06, 1, 2);
    });
  }
  function concreteTex() {
    return texOf('concrete', 512, 512, (g, w, h, R) => {
      g.fillStyle = '#5c5a54';
      g.fillRect(0, 0, w, h);
      blotch(g, w, h, R, 60, 'rgba(20,18,15,0.18)', 20, 140);
      blotch(g, w, h, R, 30, 'rgba(220,215,200,0.08)', 20, 140);
      for (let y = 0; y < h; y += 128) {
        g.fillStyle = 'rgba(20,18,16,0.45)';
        g.fillRect(0, y, w, 2);
      }
      for (let i = 0; i < 1600; i++) {
        g.fillStyle = `rgba(15,14,12,${0.2 + R() * 0.4})`;
        g.beginPath();
        g.arc(R() * w, R() * h, 0.5 + R() * 2, 0, TAU);
        g.fill();
      }
    });
  }
  function logsTex() {
    return texOf('logs', 512, 512, (g, w, h, R) => {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const y = (i * h) / n, lh = h / n;
        grain(g, 0, y, w, lh, [88 + R() * 20, 66 + R() * 12, 44], R, false);
        const gr = g.createLinearGradient(0, y, 0, y + lh);
        gr.addColorStop(0, 'rgba(0,0,0,0.6)');
        gr.addColorStop(0.25, 'rgba(0,0,0,0)');
        gr.addColorStop(0.75, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(0,0,0,0.7)');
        g.fillStyle = gr;
        g.fillRect(0, y, w, lh);
      }
    });
  }
  // an oil painting under old varnish: landscape, portrait or battle
  function paintingTex(kind, seed) {
    return texOf('paint|' + kind + seed, 384, kind === 'portrait' ? 480 : 288, (g, w, h, R) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      if (kind === 'portrait') {
        gr.addColorStop(0, '#2a2216');
        gr.addColorStop(1, '#0e0a06');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
        // sitter: dark coat, pale face, a sash
        g.fillStyle = '#0a0806';
        g.beginPath();
        g.ellipse(w / 2, h * 0.95, w * 0.42, h * 0.42, 0, 0, TAU);
        g.fill();
        const fg = g.createRadialGradient(w / 2 - 6, h * 0.36, 4, w / 2, h * 0.38, w * 0.16);
        fg.addColorStop(0, '#c8a282');
        fg.addColorStop(1, '#4a3222');
        g.fillStyle = fg;
        g.beginPath();
        g.ellipse(w / 2, h * 0.38, w * 0.12, h * 0.13, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#6a1a14';
        g.save();
        g.translate(w / 2, h * 0.75);
        g.rotate(-0.5);
        g.fillRect(-w * 0.5, -8, w, 16);
        g.restore();
      } else {
        gr.addColorStop(0, kind === 'battle' ? '#5a4632' : '#6a6048');
        gr.addColorStop(0.55, '#3a3022');
        gr.addColorStop(1, '#16120a');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
        blotch(g, w, h * 0.5, R, 14, 'rgba(230,210,170,0.18)', 20, 70);
        g.fillStyle = '#1a150c';
        g.beginPath();
        g.moveTo(0, h * 0.62);
        for (let x = 0; x <= w; x += 12) g.lineTo(x, h * 0.62 - Math.sin(x * 0.02 + seed) * 12 - R() * 10);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.fill();
        for (let i = 0; i < 6; i++) {
          g.fillStyle = 'rgba(10,8,4,0.8)';
          const x = R() * w, y = h * 0.62;
          g.beginPath();
          g.ellipse(x, y - 30, 16 + R() * 20, 36 + R() * 20, 0, 0, TAU);
          g.fill();
        }
        if (kind === 'battle') blotch(g, w, h, R, 8, 'rgba(200,190,170,0.15)', 30, 80);
      }
      // brush texture, craquelure, yellowed varnish
      noiseSpecks(g, w, h, R, 5000, '255,230,190', 0, 0.05, 1, 4);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.lineWidth = 0.6;
      for (let i = 0; i < 90; i++) {
        let x = R() * w, y = R() * h;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (R() - 0.5) * 30;
          y += (R() - 0.5) * 30;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(120,80,20,0.18)';
      g.fillRect(0, 0, w, h);
      const vg = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.55)');
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
    });
  }
  // what is seen through the windows, out of focus: sky, a park, a roofline or mountains
  function outsideTex(kind) {
    return texOf('out|' + kind, 1024, 512, (g, w, h, R) => {
      const night = kind.startsWith('night');
      const dusk = kind.startsWith('dusk');
      const sun = kind.includes('sun');
      const gr = g.createLinearGradient(0, 0, 0, h);
      if (night) {
        gr.addColorStop(0, '#05080f');
        gr.addColorStop(1, '#101824');
      } else if (dusk) {
        gr.addColorStop(0, '#3a465a');
        gr.addColorStop(0.62, '#b08a68');
        gr.addColorStop(1, '#6a5040');
      } else if (sun) {
        gr.addColorStop(0, '#a4b8cc');
        gr.addColorStop(0.62, '#f2eee4');
        gr.addColorStop(1, '#d8d4c8');
      } else {
        gr.addColorStop(0, '#aab2ba');
        gr.addColorStop(0.62, '#e8eae8');
        gr.addColorStop(1, '#c8cac6');
      }
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.filter = 'blur(7px)';
      if (!night) blotch(g, w, h * 0.5, R, 30, 'rgba(255,255,255,0.22)', 40, 180);
      const hz = h * 0.7; // horizon, low in the frame
      const trees = kind.includes('trees') || kind.includes('park');
      const mountains = kind.includes('alps');
      if (mountains) {
        // the Untersberg across the valley: grey rock, snow in the gullies
        g.filter = 'blur(3px)';
        g.fillStyle = sun ? '#5a5e66' : '#4e545e';
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 6) g.lineTo(x, h * 0.34 + Math.sin(x * 0.005 + 1) * 55 + Math.sin(x * 0.019) * 22 + Math.sin(x * 0.07) * 6);
        g.lineTo(w, h);
        g.fill();
        g.fillStyle = 'rgba(245,245,250,0.85)';
        for (let i = 0; i < 90; i++) {
          const x = R() * w;
          const y = h * 0.34 + Math.sin(x * 0.005 + 1) * 55 + Math.sin(x * 0.019) * 22 + 10 + R() * 40;
          g.fillRect(x, y, 3 + R() * 8, 18 + R() * 40);
        }
        g.fillStyle = '#4a5048';
        g.fillRect(0, hz, w, h - hz);
      }
      if (trees) {
        // clumps of trees in soft focus, darker toward the base
        for (let i = 0; i < 70; i++) {
          const x = R() * w, r = 30 + R() * 70, y = hz - r * (0.3 + R() * 0.6);
          const c = night ? '4,6,8' : dusk ? '40,34,34' : '62,70,64';
          const gg = g.createRadialGradient(x, y, 0, x, y, r);
          gg.addColorStop(0, `rgba(${c},0.95)`);
          gg.addColorStop(0.7, `rgba(${c},0.8)`);
          gg.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = gg;
          g.beginPath();
          g.arc(x, y, r, 0, TAU);
          g.fill();
        }
        g.fillStyle = night ? '#05070a' : dusk ? '#3a3230' : '#6a7466';
        g.fillRect(0, hz, w, h - hz);
      }
      if (!trees && !mountains) {
        // a roofline across the street
        g.fillStyle = night ? '#030407' : dusk ? '#2a2424' : '#7a7c7c';
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) {
          const y = hz - 60 - (Math.floor(x / 120) % 3) * 24 - (R() < 0.1 ? 40 : 0);
          g.lineTo(x, y);
          g.lineTo(x + 40, y);
        }
        g.lineTo(w, h);
        g.fill();
      }
      g.filter = 'none';
      if (night) {
        for (let i = 0; i < 50; i++) {
          g.fillStyle = `rgba(255,${190 + R() * 40},120,${0.25 + R() * 0.5})`;
          g.fillRect(R() * w, hz - 40 + R() * 80, 3, 4);
        }
      }
    });
  }
  // a sheet of typescript seen from a distance
  function paperTex(i) {
    return texOf('paper|' + (i % 4), 256, 360, (g, w, h, R) => {
      g.fillStyle = '#dcd4c0';
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 3000, '90,70,40', 0, 0.06, 1, 3);
      g.fillStyle = 'rgba(30,26,20,0.55)';
      const top = i % 2 ? 60 : 36;
      if (i % 2) g.fillRect(70, 24, 116, 8);
      for (let y = top; y < h - 30; y += 11) {
        const ww = 150 + R() * 50;
        if (R() < 0.08) continue;
        g.fillRect(28, y, ww, 3);
      }
    });
  }
  function booksTex() {
    return texOf('books', 512, 512, (g, w, h, R) => {
      g.fillStyle = '#120c08';
      g.fillRect(0, 0, w, h);
      const shelf = h / 4;
      for (let s = 0; s < 4; s++) {
        let x = 4;
        const y1 = (s + 1) * shelf - 10;
        while (x < w - 6) {
          const bw = 8 + R() * 16, bh = shelf * (0.6 + R() * 0.3);
          const c = [['#4a1a14', '#2a3a2a', '#3a2a1a', '#1a2438', '#5a4a2a', '#2a1a10'][Math.floor(R() * 6)]];
          g.fillStyle = c[0];
          g.fillRect(x, y1 - bh, bw - 1, bh);
          g.fillStyle = 'rgba(210,180,110,0.5)';
          g.fillRect(x + 2, y1 - bh + 8, bw - 5, 2);
          g.fillRect(x + 2, y1 - 14, bw - 5, 2);
          x += bw;
        }
        g.fillStyle = '#2a1c10';
        g.fillRect(0, y1, w, 10);
      }
    });
  }

  /* ------------------------------------------------------------------ materials */
  function mat(o) {
    return new T.MeshStandardMaterial(o);
  }
  function texMat(t, rx, ry, o = {}) {
    const map = t.map.clone();
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    const m = Object.assign({ map, roughness: 0.7, metalness: 0 }, o);
    if (t.bump && o.bumpScale !== 0) {
      const b = t.bump.clone();
      b.repeat.set(rx, ry);
      b.needsUpdate = true;
      m.bumpMap = b;
      m.bumpScale = o.bumpScale || 1.5;
    }
    delete m.bumpScale === undefined;
    return new T.MeshStandardMaterial(m);
  }
  // a plane whose UVs follow world size (so textures stay at scale across pieces)
  function plane(w, h, m, uvScale, uOff = 0, vOff = 0) {
    const g = new T.PlaneGeometry(w, h);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + w / 2 + uOff) / uvScale[0], (p.getY(i) + h / 2 + vOff) / uvScale[1]);
    const me = new T.Mesh(g, m);
    me.receiveShadow = true;
    return me;
  }
  function boxM(w, h, d, m, x, y, z, shadow = true) {
    const me = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    me.position.set(x, y, z);
    me.castShadow = shadow;
    me.receiveShadow = true;
    return me;
  }
  function lathe(pts, seg = 24) {
    return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  }
  // a moulding profile run along x (cornice, skirting, dado rail)
  function moulding(len, profile, m) {
    const s = new T.Shape();
    s.moveTo(profile[0][0], profile[0][1]);
    for (let i = 1; i < profile.length; i++) s.lineTo(profile[i][0], profile[i][1]);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    g.rotateY(Math.PI / 2);
    const me = new T.Mesh(g, m);
    me.castShadow = false;
    me.receiveShadow = true;
    return me;
  }
  const CORNICE = [[0, 0], [0.05, 0.02], [0.08, 0.1], [0.2, 0.16], [0.26, 0.3], [0.32, 0.34], [0.36, 0.42], [0, 0.42]];
  const SKIRT = [[0, 0], [0.03, 0], [0.03, 0.16], [0.045, 0.2], [0.02, 0.24], [0, 0.24]];

  /* ------------------------------------------------------------------ venues */
  const STYLE = {
    kremlin: { L: 15, D: 9, Hc: 4.6, wall: '#5a4a38', kind: 'oak', upper: 'plaster', upperCol: '#8a8474', dado: 1.5, floor: 'herring', floorTone: '#6a4428', rug: ['#3a1210', '#1a1a24', '#a08a5a', '#0e0c0a'], windows: { wall: 'left', n: 3, w: 1.5, h: 2.6, sill: 0.9, frame: '#d8d2c4', curtain: '#3a1a14' }, lamp: 'green', table: { shape: 'long', cloth: 'baize' }, chairs: 'wood', decor: ['portraits', 'clock', 'map'], light: '#ffcf8a' },
    chancellery: { L: 20, D: 12, Hc: 7, wall: '#4a3a2c', kind: 'walnut', dado: 2.2, floor: 'marble', floorCol: '#6a5a4a', rug: ['#4a3420', '#1a1410', '#a08050', '#0c0a08'], windows: { wall: 'back', n: 3, w: 2.2, h: 4.6, sill: 0.8, frame: '#2a2018', curtain: '#4a3a24' }, lamp: 'chandelier', table: { shape: 'long', cloth: 'wood' }, chairs: 'armchair', decor: ['tapestry', 'fireplace', 'globe'], light: '#ffd49a' },
    palace: { L: 22, D: 13, Hc: 8, wall: '#c8c0ae', kind: 'paint', gilt: true, field: 'damask', fieldCol: '#7a2a24', dado: 1.1, floor: 'herring', floorTone: '#7a5232', rug: ['#5a1a16', '#1c2238', '#b89a60', '#10100c'], windows: { wall: 'back', n: 4, w: 2.2, h: 4.8, sill: 0.7, frame: '#e0dccf', curtain: '#6a1c18', sheer: true }, lamp: 'chandelier', table: { shape: 'long', cloth: 'baize' }, chairs: 'gilt', decor: ['paintings', 'mirror'], light: '#ffd49a' },
    office: { L: 10, D: 7, Hc: 3.8, wall: '#4a3a2a', kind: 'oak', upper: 'plaster', upperCol: '#7a7466', dado: 1.1, floor: 'herring', floorTone: '#5a3a22', rug: ['#3a1a14', '#20202a', '#8a7a5a', '#0e0c0a'], windows: { wall: 'back', n: 2, w: 1.4, h: 2.4, sill: 0.9, frame: '#d0cabc', curtain: '#2a2a22', blinds: true }, lamp: 'green', table: { shape: 'desk' }, chairs: 'leather', decor: ['books', 'map', 'clock'], light: '#ffcf8a' },
    hall: { L: 20, D: 12, Hc: 6.5, wall: '#8a806e', kind: 'paint', gilt: false, dado: 1.2, floor: 'boards', floorTone: '#5a4028', windows: { wall: 'back', n: 4, w: 1.9, h: 3.8, sill: 1.0, frame: '#d8d2c4', curtain: '#3a3428' }, lamp: 'chandelier', table: { shape: 'long', cloth: 'baize' }, chairs: 'wood', decor: ['flags', 'paintings'], light: '#ffd8a0' },
    villa: { L: 14, D: 9, Hc: 4.4, wall: '#b8ae98', kind: 'paint', dado: 0.9, floor: 'herring', floorTone: '#6a4a30', rug: ['#6a3a20', '#2a2418', '#c0a070', '#14100a'], windows: { wall: 'back', n: 3, w: 1.6, h: 3.0, sill: 0.4, frame: '#e8e2d6', curtain: '#8a7a5a', sheer: true, out: 'day-sun-park' }, lamp: 'none', table: { shape: 'long', cloth: 'linen' }, chairs: 'armchair', decor: ['paintings', 'fireplace'], light: '#ffe2b0' },
    'train-car': { L: 7.5, D: 2.8, Hc: 2.6, wall: '#4a2c1a', kind: 'walnut', dado: 0.85, floor: 'carpet', carpetCol: '#3a1c18', windows: { wall: 'back', n: 4, w: 0.95, h: 0.95, sill: 0.95, frame: '#2a1a10', curtain: '#5a3a1c', out: 'day-overcast-trees' }, lamp: 'sconce', table: { shape: 'long', cloth: 'wood' }, chairs: 'armchair', decor: [], light: '#ffc27a' },
    bunker: { L: 9, D: 6, Hc: 2.7, wall: '#6a6860', kind: 'concrete', floor: 'concrete', windows: null, lamp: 'bulb', table: { shape: 'long', cloth: 'wood' }, chairs: 'wood', decor: ['map', 'phone'], light: '#e8d8b0' },
    parliament: { L: 24, D: 16, Hc: 8, wall: '#6a5a44', kind: 'oak', upper: 'plaster', upperCol: '#b8b0a0', dado: 2.4, floor: 'boards', floorTone: '#4a3420', windows: { wall: 'left', n: 4, w: 1.8, h: 3.8, sill: 3.0, frame: '#d8d2c4', curtain: '#6a1a18' }, lamp: 'chandelier', table: { shape: 'rostrum' }, chairs: 'benches', decor: ['flagTR'], light: '#ffd49a' },
  };
  /* per-scene venues: 'film#scene' -> overrides */
  const WH = { style: 'office', wall: '#6a6454', kind: 'paint', upper: null, windows: { wall: 'back', n: 3, w: 1.4, h: 2.8, sill: 0.8, frame: '#e0dccf', curtain: '#5a4a2a', out: 'day-overcast-park' } };
  const ANK = { style: 'office', wall: '#5a4630', kind: 'oak', upper: 'plaster', upperCol: '#b0a690', L: 12, D: 8, Hc: 4.2, windows: { wall: 'back', n: 3, w: 1.4, h: 2.6, sill: 0.9, frame: '#d8d2c4', curtain: '#6a1a18', out: 'day-sun' }, flags: ['tr'], decor: ['paintings'] };
  const SCENE = {
    // the signing scenes reuse these rooms
    '1939-10#5': ANK,
    '1941-02#4': ANK,
    '1941-06#0': ANK,
    '1941-10#1': ANK,
    '1940-03#1': { style: 'kremlin', night: true },
    'prologue#7': { style: 'kremlin', night: true },
    '1940-09#6': { style: 'chancellery' },
    '1941-03#3': WH,
    '1942-01#1': Object.assign({}, WH, { night: true }),
    '1942-05#3': { style: 'palace', wall: '#bcb4a0', field: null, gilt: true },
    '1943-12#2': { style: 'palace', wall: '#6a5a44', field: 'damask', fieldCol: '#4a2a1c', flags: ['su', 'uk', 'us'] },
    '1945-05#1': { style: 'hall', night: true, wall: '#7a766a', kind: 'paint', upper: null, L: 12, D: 8, Hc: 4, decor: ['map', 'clock'], windows: { wall: 'left', n: 3, w: 1.5, h: 2.4, sill: 1.0, frame: '#d8d2c4', curtain: null, blinds: true }, table: { shape: 'long', cloth: 'wood' } },
    '1945-06#1': { style: 'villa', wall: '#b8ae98', table: { shape: 'long', cloth: 'baize' }, flags: ['su', 'us', 'uk', 'fr'] },
    '1945-09#2': { special: 'missouri' },
    '1941-08#0': { special: 'placentia' },
    '1945-09#1': { special: 'missouri' },
    '1943-01#1': { special: 'casablanca' },
    '1943-11#5': { special: 'cairo' },
    '1940-10#1': { special: 'montoire' },
    'epilogue#2': { special: 'court' },
    '1942-12#1': { special: 'pile' },
    '1942-11#3': { special: 'assembly' },
    '1944-08#2': { special: 'assembly' },
    '1945-02#5': { special: 'assembly' },
    '1940-07#3': { special: 'theatre' },
    'prologue#0': { special: 'mirrors' },
    'prologue#4': { style: 'chancellery', night: true, table: { shape: 'long', cloth: 'wood' } },
    'prologue#6': { style: 'kremlin', night: true },
    '1945-07#2': { style: 'palace', wall: '#6a4e34', kind: 'oak', field: null, gilt: false, table: { shape: 'round', r: 1.9, cloth: 'claret' }, flags: ['us', 'uk', 'su'], windows: { wall: 'back', n: 1, w: 5.5, h: 5.2, sill: 0.8, frame: '#3a2a1c', curtain: '#4a3a28', out: 'day-overcast-park', mullions: 5 }, L: 18, D: 12, Hc: 7 },
    '1945-07#3': { style: 'palace', wall: '#6a4e34', kind: 'oak', field: null, gilt: false, table: { shape: 'round', r: 1.9, cloth: 'claret' }, flags: ['us', 'uk', 'su'], windows: { wall: 'back', n: 1, w: 5.5, h: 5.2, sill: 0.8, frame: '#3a2a1c', curtain: '#4a3a28', out: 'day-overcast-park', mullions: 5 }, L: 18, D: 12, Hc: 7 },
    '1945-02#0': { style: 'palace', wall: '#e2ddd0', field: null, gilt: false, table: { shape: 'round', r: 1.8, cloth: 'linen' }, flags: ['us', 'uk', 'su'], windows: { wall: 'back', n: 4, w: 1.8, h: 3.6, sill: 0.8, frame: '#ece8de', curtain: '#8a8070', sheer: true, out: 'day-sun-trees' } },
    '1943-11#6': { style: 'palace', night: true, wall: '#6a5a44', field: 'damask', fieldCol: '#4a2a1c', table: { shape: 'round', r: 1.8, cloth: 'baize' }, flags: ['us', 'uk', 'su'] },
    '1943-12#0': { style: 'palace', wall: '#6a5a44', field: 'damask', fieldCol: '#4a2a1c', flags: ['su', 'uk', 'us'] },
    '1943-12#1': { style: 'palace', night: true, wall: '#6a5a44', field: 'damask', fieldCol: '#4a2a1c', table: { shape: 'dinner', cloth: 'linen' } },
    '1940-07#6': { style: 'villa', wall: '#8a7a64', floor: 'boards', floorTone: '#4a3220', windows: { wall: 'back', n: 1, w: 8, h: 3.6, sill: 0.8, frame: '#2a2018', curtain: '#6a5a40', out: 'day-overcast-alps', mullions: 8 }, L: 18, D: 11, Hc: 5.5, decor: ['fireplace', 'globe'] },
    '1942-01#4': { style: 'villa', wall: '#c8bea8', table: { shape: 'long', cloth: 'linen' }, windows: { wall: 'back', n: 3, w: 1.6, h: 2.8, sill: 0.6, frame: '#e8e2d6', curtain: '#8a7a5a', sheer: true, out: 'day-overcast-trees' } },
    '1943-07#4': { style: 'villa', wall: '#c8bea8', field: null },
    '1940-12#2': { style: 'office', wall: '#6a6454', kind: 'paint', upper: null, windows: { wall: 'back', n: 3, w: 1.4, h: 2.8, sill: 0.8, frame: '#e0dccf', curtain: '#5a4a2a', out: 'day-overcast-park' } },
    '1942-06#4': { style: 'office', wall: '#6a6454', kind: 'paint', upper: null, windows: { wall: 'back', n: 3, w: 1.4, h: 2.8, sill: 0.8, frame: '#e0dccf', curtain: '#5a4a2a', out: 'day-overcast-park' } },
    '1944-07#2': { style: 'office', hut: true, lamp: 'none', fill: 1.1, wall: '#6a5a44', kind: 'oak', upper: null, dado: 0, floor: 'boards', floorTone: '#5a4632', windows: { wall: 'back', n: 4, w: 1.1, h: 1.3, sill: 1.0, frame: '#d0c8b8', curtain: null, out: 'day-sun-trees' }, table: { shape: 'map' }, standing: true, L: 12, D: 6, Hc: 3.0, decor: [] },
    '1942-02#1': { style: 'office', wall: '#8a8270', kind: 'paint', upper: null, windows: { wall: 'back', n: 3, w: 1.5, h: 2.0, sill: 1.0, frame: '#d8d2c4', curtain: null, blinds: true, out: 'dusk-trees' }, table: { shape: 'long', cloth: 'wood' }, decor: ['flags'], flags: ['jp', 'uk'] },
    '1942-09#2': { style: 'bunker', dugout: true },
    '1940-11#3': { style: 'bunker' },
    '1945-08#4': { style: 'bunker', wall: '#4a3a2a', shelter: true, table: { shape: 'long', cloth: 'wood' } },
    '1943-01#5': { style: 'train-car' },
    '1940-03#4': { style: 'train-car', windows: { wall: 'back', n: 4, w: 0.95, h: 0.95, sill: 0.95, frame: '#2a1a10', curtain: '#5a3a1c', out: 'day-overcast-alps' } },
    '1945-05#2': { style: 'hall', wall: '#8a8676', flags: ['su', 'us', 'uk', 'fr'], table: { shape: 'long', cloth: 'baize' }, night: true },
    '1941-01#3': { style: 'hall', table: { shape: 'dinner', cloth: 'linen' }, night: true, wall: '#5a4a38', kind: 'oak', upper: 'plaster', upperCol: '#9a927e' },
  };
  function venueFor(scene, film, info) {
    let idx = (film.scenes || []).indexOf(scene);
    if (idx < 0) {
      const cap = JSON.stringify(scene.caption || '') + JSON.stringify((scene.lines || []).slice(0, 1));
      idx = (film.scenes || []).findIndex((q) => JSON.stringify(q.caption || '') + JSON.stringify((q.lines || []).slice(0, 1)) === cap);
    }
    const key = film.id + '#' + idx;
    const sp = SCENE[key] || {};
    const st = sp.style || info.roomKey;
    const V = Object.assign({}, STYLE[st] || STYLE.palace, sp);
    V.key = key;
    V.style = st;
    V.night = sp.night != null ? sp.night : info.night;
    V.flags = sp.flags || info.flags || [];
    V.table = Object.assign({}, (STYLE[st] || STYLE.palace).table, sp.table || {});
    if (info.action === 'toast' && V.table.shape !== 'round' && !sp.table) V.table = { shape: 'dinner', cloth: 'linen' };
    if (V.windows) V.windows = Object.assign({}, (STYLE[st] || {}).windows || {}, sp.windows || {});
    return V;
  }

  /* ------------------------------------------------------------------ room shell */
  function buildRoom(world, V, seed) {
    const add = (m) => (world.scene.add(m), m);
    const { L, D, Hc } = V;
    const night = V.night;
    // wall materials
    let wallM, upperM = null;
    if (V.kind === 'concrete') wallM = texMat(concreteTex(), 1, 1, { roughness: 0.95, bumpScale: 0 });
    else if (V.dugout) wallM = texMat(logsTex(), 1, 1, { roughness: 0.95 });
    else {
      const pt = panelTex({ wall: V.wall, kind: V.kind, bay: V.bay || (V.Hc > 5 ? 1.8 : 1.25), Hc: V.upper ? V.dado + 0.3 : Hc, dado: V.dado, gilt: V.gilt, field: V.field, fieldCol: V.fieldCol });
      wallM = texMat(pt, 1, 1, { roughness: V.kind === 'oak' || V.kind === 'walnut' ? 0.45 : 0.75, bumpScale: 2.2 });
      if (V.upper) upperM = texMat(plasterTex(V.upperCol || '#8a8474'), 1, 1, { roughness: 0.92, bumpScale: 0, color: V.night ? '#b8b0a4' : '#ffffff' });
    }
    const bay = V.kind === 'concrete' || V.dugout ? [2.5, 2.5] : [V.bay || (V.Hc > 5 ? 1.8 : 1.25), V.upper ? V.dado + 0.3 : Hc];
    const walls = [];
    // a wall along local x (length len), facing +z, with rectangular openings
    function wall(len, openings, place) {
      const g = new T.Group();
      const pieces = [];
      const ops = openings.slice().sort((a, b) => a.x - b.x);
      let x0 = -len / 2;
      const full = (a, b) => b - a > 0.01 && pieces.push([a, b, 0, Hc]);
      for (const o of ops) {
        full(x0, o.x - o.w / 2);
        pieces.push([o.x - o.w / 2, o.x + o.w / 2, 0, o.sill]);
        pieces.push([o.x - o.w / 2, o.x + o.w / 2, o.sill + o.h, Hc]);
        x0 = o.x + o.w / 2;
      }
      full(x0, len / 2);
      for (const [a, b, y0, y1] of pieces) {
        if (y1 - y0 < 0.01) continue;
        // lower panelled band and (optionally) plaster above it
        const split = upperM ? Math.min(y1, Math.max(y0, V.dado + 0.3)) : y1;
        if (split > y0) {
          const m = plane(b - a, split - y0, wallM, bay, a + len / 2, y0);
          m.position.set((a + b) / 2, (y0 + split) / 2, 0);
          g.add(m);
        }
        if (upperM && y1 > split) {
          const m = plane(b - a, y1 - split, upperM, [3, 3], a, split);
          m.position.set((a + b) / 2, (split + y1) / 2, 0);
          g.add(m);
        }
      }
      place(g);
      add(g);
      walls.push(g);
      return g;
    }
    const WN = V.windows;
    const winList = [];
    const openingsFor = (side, len) => {
      if (!WN || WN.wall !== side) return [];
      const out = [];
      for (let i = 0; i < WN.n; i++) {
        const x = WN.n === 1 ? WN.x || 0 : -len * 0.36 + (i * len * 0.72) / (WN.n - 1);
        out.push({ x, w: WN.w, h: WN.h, sill: WN.sill });
      }
      return out;
    };
    const backOps = openingsFor('back', L), leftOps = openingsFor('left', D), rightOps = openingsFor('right', D);
    wall(L, backOps, (g) => g.position.set(0, 0, -D / 2));
    wall(D, leftOps, (g) => {
      g.position.set(-L / 2, 0, 0);
      g.rotation.y = Math.PI / 2;
    });
    wall(D, rightOps, (g) => {
      g.position.set(L / 2, 0, 0);
      g.rotation.y = -Math.PI / 2;
    });
    wall(L, [], (g) => {
      g.position.set(0, 0, D / 2);
      g.rotation.y = Math.PI;
    });
    // outer shells so the windows open onto something and walls cast shadows
    const shellM = mat({ color: '#0a0908', roughness: 1 });
    for (const [w, h, d, x, y, z] of [[L + 1, Hc + 1, 0.3, 0, Hc / 2, -D / 2 - 0.45], [0.3, Hc + 1, D + 1, -L / 2 - 0.45, Hc / 2, 0], [0.3, Hc + 1, D + 1, L / 2 + 0.45, Hc / 2, 0]]) {
      const s = boxM(w, h, d, shellM, x, y, z, true);
      s.material = new T.MeshStandardMaterial({ color: '#000', colorWrite: false });
      s.visible = false; // (openings are real; shells only matter to the sun, handled below)
    }
    // windows: reveals, frames, glass, backdrop, curtains, light shafts
    const winM = mat({ color: WN ? WN.frame : '#ccc', roughness: 0.55 });
    const revealM = upperM || mat({ color: shade(V.wall, 0.9), roughness: 0.8 });
    const outT = outsideTex(WN && WN.out ? WN.out : night ? 'night' : 'day-overcast');
    const curM = WN && WN.curtain ? mat({ color: WN.curtain, roughness: 0.95, side: T.DoubleSide }) : null;
    const sheerM = WN && WN.sheer ? new T.MeshStandardMaterial({ color: '#e8e4da', roughness: 1, transparent: true, opacity: night ? 0.55 : 0.42, side: T.DoubleSide, emissive: night ? '#000000' : '#8a8e94', emissiveIntensity: night ? 0 : 0.55, depthWrite: false }) : null;
    function curtainGeo(w, h, folds, amp) {
      const g = new T.PlaneGeometry(w, h, folds * 10, 10);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5;
        p.setZ(i, Math.sin(u * folds * TAU) * amp * (0.75 + 0.25 * (1 - v)) + Math.sin(u * folds * TAU * 2.3 + 1) * amp * 0.2);
      }
      g.computeVertexNormals();
      return g;
    }
    const decorate = (side, ops) => {
      const g = new T.Group();
      for (const o of ops) {
        const dep = 0.38;
        // reveals
        g.add(boxM(0.06, o.h, dep, revealM, o.x - o.w / 2 - 0.03, o.sill + o.h / 2, -dep / 2));
        g.add(boxM(0.06, o.h, dep, revealM, o.x + o.w / 2 + 0.03, o.sill + o.h / 2, -dep / 2));
        g.add(boxM(o.w + 0.12, 0.06, dep + 0.08, revealM, o.x, o.sill - 0.03, -dep / 2 + 0.04));
        g.add(boxM(o.w + 0.12, 0.06, dep, revealM, o.x, o.sill + o.h + 0.03, -dep / 2));
        // casement frame with mullions and transoms
        const fz = -dep * 0.55;
        const nm = WN.mullions || (o.w > 1.3 ? 2 : 1);
        for (let k = 0; k <= nm; k++) g.add(boxM(0.055, o.h, 0.07, winM, o.x - o.w / 2 + (k * o.w) / nm, o.sill + o.h / 2, fz, false));
        const nt = Math.max(2, Math.round(o.h / 0.8));
        for (let k = 0; k <= nt; k++) g.add(boxM(o.w, 0.045, 0.06, winM, o.x, o.sill + (k * o.h) / nt, fz, false));
        // glass
        const glass = new T.Mesh(new T.PlaneGeometry(o.w, o.h), new T.MeshStandardMaterial({ color: '#1c2228', roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.16, depthWrite: false }));
        glass.position.set(o.x, o.sill + o.h / 2, fz - 0.01);
        g.add(glass);
        // the view outside: a backdrop well behind the window
        const bw = o.w * 6 + 8, bh = bw * 0.5;
        const bd = new T.Mesh(new T.PlaneGeometry(bw, bh), new T.MeshBasicMaterial({ map: outT.map, color: night ? '#8a94a4' : '#d0d2d4', fog: false }));
        bd.userData.backdrop = true;
        // horizon (70% down the texture) at about eye height outside
        const alps = WN.out && WN.out.includes('alps');
        bd.position.set(o.x, alps ? o.sill + o.h * 0.75 - 0.16 * bh : 1.4 + bh * 0.2, -9);
        g.add(bd);
        winList.push({ side, o, g });
        // curtains: two heavy drapes and a pelmet; a sheer across the glass
        if (curM) {
          const cw = Math.min(0.9, o.w * 0.42), ch = Math.min(Hc - 0.1, o.sill + o.h + 0.5);
          for (const sgn of [-1, 1]) {
            const c = new T.Mesh(curtainGeo(cw, ch, 4, 0.05), curM);
            c.position.set(o.x + sgn * (o.w / 2 + cw * 0.3), ch / 2, 0.12);
            c.castShadow = true;
            c.receiveShadow = true;
            g.add(c);
          }
          g.add(boxM(o.w + cw * 1.4, 0.32, 0.16, curM, o.x, ch - 0.1, 0.12));
        }
        if (sheerM) {
          const s = new T.Mesh(curtainGeo(o.w * 0.98, o.h, 9, 0.025), sheerM);
          s.position.set(o.x, o.sill + o.h / 2, 0.03);
          g.add(s);
        }
        if (WN.blinds) {
          const bm = mat({ color: '#d8d0bc', roughness: 0.7, emissive: '#6a6e74', emissiveIntensity: V.night ? 0 : 0.35 });
          // venetian blinds half lowered, slats tilted open
          const n = Math.round((o.h * 0.5) / 0.06);
          for (let k = 0; k < n; k++) {
            const sl = boxM(o.w, 0.003, 0.05, bm, o.x, o.sill + o.h - 0.06 - k * 0.06, 0.05, false);
            sl.rotation.x = 1.15;
            g.add(sl);
          }
        }
      }
      return g;
    };
    if (backOps.length) {
      const g = decorate('back', backOps);
      g.position.set(0, 0, -D / 2);
      add(g);
    }
    if (leftOps.length) {
      const g = decorate('left', leftOps);
      g.position.set(-L / 2, 0, 0);
      g.rotation.y = Math.PI / 2;
      add(g);
    }
    if (rightOps.length) {
      const g = decorate('right', rightOps);
      g.position.set(L / 2, 0, 0);
      g.rotation.y = -Math.PI / 2;
      add(g);
    }
    // floor
    let floorM;
    if (V.floor === 'herring') floorM = texMat(herringbone(V.floorTone || '#6a4428'), L / 2, D / 2, { roughness: 0.48, bumpScale: 0.6, envMapIntensity: 1.0 });
    else if (V.floor === 'marble') floorM = texMat(marble(V.floorCol || '#6a5a4a', 'rgba(20,14,10,0.8)'), L / 1.2, D / 1.2, { roughness: 0.24, bumpScale: 0, envMapIntensity: 1.1 });
    else if (V.floor === 'tiles') floorM = texMat(tiles(V.tileA || '#b8b0a0', V.tileB || '#4a4238'), L / 1.6, D / 1.6, { roughness: 0.25, bumpScale: 0, envMapIntensity: 1.2 });
    else if (V.floor === 'carpet') floorM = texMat(feltTex(V.carpetCol || '#3a1c18'), L / 1.5, D / 1.5, { roughness: 1, bumpScale: 0 });
    else if (V.floor === 'concrete') floorM = texMat(concreteTex(), L / 3, D / 3, { roughness: 0.85, bumpScale: 0 });
    else floorM = texMat(boards(V.floorTone || '#5a4028'), L / 2.5, D / 2.5, { roughness: 0.72, bumpScale: 0, envMapIntensity: 0.8 });
    const floor = add(new T.Mesh(new T.PlaneGeometry(L, D), floorM));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    if (V.rug) {
      const rw = Math.min(L * 0.62, 9), rd = Math.min(D * 0.62, 5.6);
      const rug = add(new T.Mesh(new T.PlaneGeometry(rw, rd), texMat(rugTex(V.rug), 1, 1, { roughness: 1, bumpScale: 0 })));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.006, -0.2);
      rug.receiveShadow = true;
    }
    // ceiling with a coffered grid (large rooms) and cornice + skirting around the walls
    const ceilM = mat({ color: shade(V.upperCol || V.wall, 0.55), roughness: 0.95 });
    const ceil = add(new T.Mesh(new T.PlaneGeometry(L, D), ceilM));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = Hc;
    if (Hc > 5 && V.kind !== 'concrete') {
      const bm = mat({ color: shade(V.upperCol || V.wall, 0.7), roughness: 0.9 });
      for (let x = -L / 2 + L / 6; x < L / 2 - 0.1; x += L / 6) add(boxM(0.35, 0.3, D, bm, x, Hc - 0.15, 0, false));
      for (let z = -D / 2 + D / 4; z < D / 2 - 0.1; z += D / 4) add(boxM(L, 0.3, 0.35, bm, 0, Hc - 0.15, z, false));
    }
    if (V.kind !== 'concrete' && !V.dugout) {
      const cm = mat({ color: V.gilt ? '#c8b890' : shade(V.upperCol || V.wall, 1.1), roughness: 0.7 });
      const sm = mat({ color: shade(V.wall, 0.55), roughness: 0.6 });
      const runs = [[L, 0, -D / 2, 0], [L, 0, D / 2, Math.PI], [D, -L / 2, 0, Math.PI / 2], [D, L / 2, 0, -Math.PI / 2]];
      for (const [len, x, z, ry] of runs) {
        const c = moulding(len, CORNICE, cm);
        c.position.set(x, Hc - 0.42, z);
        c.rotation.y = ry;
        add(c);
        const s = moulding(len, SKIRT, sm);
        s.position.set(x, 0, z);
        s.rotation.y = ry;
        add(s);
      }
    }
    // dugout: log ceiling beams and posts
    if (V.dugout) {
      const lm = mat({ color: '#3a2a1a', roughness: 1 });
      for (let x = -L / 2 + 0.6; x < L / 2; x += 0.9) {
        const b = add(new T.Mesh(new T.CylinderGeometry(0.13, 0.15, D, 10), lm));
        b.rotation.x = Math.PI / 2;
        b.position.set(x, Hc - 0.12, 0);
        b.castShadow = true;
      }
      for (const x of [-L / 4, L / 4]) add(new T.Mesh(new T.CylinderGeometry(0.12, 0.13, Hc, 10), lm)).position.set(x, Hc / 2, -D / 2 + 0.5);
    }
    // the imperial conference in the palace air-raid shelter: a gold folding screen at the head
    if (V.shelter) {
      const sc = texOf('byobu', 512, 256, (g, w, h, R) => {
        g.fillStyle = '#9a7a38';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 6; i++) {
          const gr = g.createLinearGradient((i * w) / 6, 0, ((i + 1) * w) / 6, 0);
          gr.addColorStop(0, 'rgba(255,230,160,0.25)');
          gr.addColorStop(1, 'rgba(60,40,10,0.25)');
          g.fillStyle = gr;
          g.fillRect((i * w) / 6, 0, w / 6, h);
          g.fillStyle = 'rgba(30,20,8,0.7)';
          g.fillRect((i * w) / 6, 0, 3, h);
        }
        blotch(g, w, h, R, 30, 'rgba(255,240,200,0.12)', 10, 60);
        g.strokeStyle = 'rgba(40,40,30,0.55)';
        g.lineWidth = 3;
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          let x = R() * w, y = h * 0.8;
          g.moveTo(x, y);
          for (let q = 0; q < 6; q++) g.lineTo((x += (R() - 0.3) * 40), (y -= 10 + R() * 20));
          g.stroke();
        }
      });
      const scr = new T.Group();
      for (let i = 0; i < 6; i++) {
        const pnl = new T.Mesh(new T.PlaneGeometry(0.6, 1.7), new T.MeshStandardMaterial({ map: sc.map.clone(), roughness: 0.35, metalness: 0.6, side: T.DoubleSide }));
        pnl.material.map.repeat.set(1 / 6, 1);
        pnl.material.map.offset.set(i / 6, 0);
        pnl.material.map.needsUpdate = true;
        pnl.position.set(-1.5 + i * 0.58, 0.85, (i % 2) * 0.12);
        pnl.rotation.y = (i % 2 ? -1 : 1) * 0.25;
        scr.add(pnl);
      }
      scr.position.set(-L / 2 + 0.6, 0, 0);
      scr.rotation.y = Math.PI / 2;
      add(scr);
    }
    // bunker: pipes, cable runs, a painted dado
    if (V.kind === 'concrete') {
      const pm = mat({ color: '#2a2c2a', roughness: 0.6, metalness: 0.5 });
      for (const [y, z] of [[Hc - 0.2, -D / 2 + 0.15], [Hc - 0.35, -D / 2 + 0.2]]) {
        const p = add(new T.Mesh(new T.CylinderGeometry(0.05, 0.05, L, 10), pm));
        p.rotation.z = Math.PI / 2;
        p.position.set(0, y, z);
      }
      const dm = mat({ color: V.shelter ? '#3a2a1c' : '#3e4a3c', roughness: 0.8 });
      for (const [w2, x, z, ry] of [[L, 0, -D / 2 + 0.01, 0], [D, -L / 2 + 0.01, 0, Math.PI / 2], [D, L / 2 - 0.01, 0, -Math.PI / 2]]) {
        const pnl = add(new T.Mesh(new T.PlaneGeometry(w2, 1.2), dm));
        pnl.position.set(x, 0.6, z);
        pnl.rotation.y = ry;
      }
    }
    return { walls, winList };
  }

  /* ------------------------------------------------------------------ decor */
  const gold = () => mat({ color: '#b8923e', roughness: 0.32, metalness: 0.9 });
  function framed(world, t, w, h, x, y, z, ry, frameM) {
    const g = new T.Group();
    const f = 0.1;
    const fm = frameM || gold();
    g.add(boxM(w + 2 * f, f, 0.06, fm, 0, h / 2 + f / 2, 0, false));
    g.add(boxM(w + 2 * f, f, 0.06, fm, 0, -h / 2 - f / 2, 0, false));
    g.add(boxM(f, h, 0.06, fm, -w / 2 - f / 2, 0, 0, false));
    g.add(boxM(f, h, 0.06, fm, w / 2 + f / 2, 0, 0, false));
    const c = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t.map, roughness: 0.55 }));
    c.position.z = 0.01;
    g.add(c);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    world.scene.add(g);
    return g;
  }
  function decor(world, V, seed) {
    const add = (m) => (world.scene.add(m), m);
    const { L, D, Hc } = V;
    const R = W3.rng(seed + 7);
    const WN = V.windows;
    const backFree = !WN || WN.wall !== 'back';
    const d = V.decor || [];
    // paintings / portraits on the side walls (or the back wall when it has no windows)
    if (d.includes('paintings') || d.includes('portraits')) {
      const kind = d.includes('portraits') ? 'portrait' : 'landscape';
      const n = d.includes('portraits') ? 2 : 2;
      for (let i = 0; i < n; i++) {
        const w = kind === 'portrait' ? 0.9 : 1.8, h = kind === 'portrait' ? 1.15 : 1.25;
        const sideWall = WN && WN.wall === 'left' ? 1 : -1;
        const z = -D * 0.25 + i * D * 0.4;
        framed(world, paintingTex(kind === 'portrait' ? 'portrait' : i % 2 ? 'battle' : 'landscape', seed + i), w, h, sideWall * (L / 2 - 0.04), Math.min(Hc - 1.2, 2.5), z, -sideWall * Math.PI / 2);
      }
      if (backFree) framed(world, paintingTex('portrait', seed + 9), 1.1, 1.4, -L * 0.2, Math.min(Hc - 1.1, 2.6), -D / 2 + 0.04, 0);
    }
    if (d.includes('tapestry')) {
      const tt = rugTex(['#3a2a1a', '#2a1a10', '#8a6a3a', '#120c08']);
      const tp = add(new T.Mesh(new T.PlaneGeometry(4.8, 3.2), new T.MeshStandardMaterial({ map: tt.map, roughness: 1 })));
      tp.position.set(-L / 2 + 0.05, 3.6, 0);
      tp.rotation.y = Math.PI / 2;
    }
    // a map on the wall
    if (d.includes('map') && NF.mapTexture) {
      const year = V.year || 1941;
      const mc = NF.mapTexture(V.region || 'europe', 1200, 760, { lang: NF.lang || 'en', year });
      const mt = new T.CanvasTexture(mc);
      mt.colorSpace = T.SRGBColorSpace;
      const sideWall = WN && WN.wall === 'left' ? 1 : -1;
      const onBack = backFree;
      const m = add(new T.Mesh(new T.PlaneGeometry(2.6, 1.65), new T.MeshStandardMaterial({ map: mt, roughness: 0.85 })));
      if (onBack) m.position.set(L * 0.18, 1.9, -D / 2 + 0.04);
      else {
        m.position.set(sideWall * (L / 2 - 0.04), 1.9, D * 0.12);
        m.rotation.y = -sideWall * Math.PI / 2;
      }
      const fr = add(new T.Mesh(new T.PlaneGeometry(2.72, 1.77), mat({ color: '#1a120c', roughness: 0.6 })));
      fr.position.copy(m.position);
      fr.rotation.copy(m.rotation);
      fr.translateZ(-0.01);
    }
    // a wall clock (or a grandfather clock in large rooms)
    if (d.includes('clock')) {
      const g = new T.Group();
      const face = new T.Mesh(new T.CircleGeometry(0.2, 32), mat({ color: '#d8d0bc', roughness: 0.5 }));
      face.position.z = 0.03;
      g.add(face);
      g.add(new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.05, 32).rotateX(Math.PI / 2), mat({ color: '#2a1a10', roughness: 0.4 })));
      const hand = boxM(0.012, 0.15, 0.005, mat({ color: '#111' }), 0, 0.06, 0.04, false);
      hand.rotation.z = 0.8;
      g.add(hand);
      const hand2 = boxM(0.01, 0.11, 0.005, mat({ color: '#111' }), 0, 0.045, 0.045, false);
      hand2.rotation.z = -1.9;
      g.add(hand2);
      const sideWall = WN && WN.wall === 'left' ? 1 : -1;
      g.position.set(sideWall * (L / 2 - 0.05), Hc * 0.62, -D * 0.34);
      g.rotation.y = -sideWall * Math.PI / 2;
      add(g);
    }
    // bookcases along the back wall
    if (d.includes('books')) {
      const bt = booksTex();
      const bm = texMat({ map: bt.map }, 1, 1, { roughness: 0.8, bumpScale: 0 });
      const cm = mat({ color: '#2a1a10', roughness: 0.5 });
      for (const sx of [-1, 1]) {
        const x = sx * (L / 2 - 1.2);
        add(boxM(2.0, 2.4, 0.4, cm, x, 1.2, -D / 2 + 0.2));
        const f = add(new T.Mesh(new T.PlaneGeometry(1.85, 2.2), bm));
        f.position.set(x, 1.2, -D / 2 + 0.41);
      }
    }
    // fireplace with a fire (a warm flickering light)
    if (d.includes('fireplace')) {
      const mm = texMat(marble('#d8d0c0', 'rgba(60,50,40,0.6)'), 1, 1, { roughness: 0.2, bumpScale: 0 });
      const sideWall = WN && WN.wall === 'left' ? 1 : -1;
      const g = new T.Group();
      g.add(boxM(2.0, 0.14, 0.45, mm, 0, 1.3, 0.2));
      g.add(boxM(0.3, 1.25, 0.35, mm, -0.8, 0.62, 0.17));
      g.add(boxM(0.3, 1.25, 0.35, mm, 0.8, 0.62, 0.17));
      g.add(boxM(1.3, 1.0, 0.3, mat({ color: '#050403', roughness: 1 }), 0, 0.5, 0.05));
      const embers = new T.Mesh(new T.PlaneGeometry(0.9, 0.2), new T.MeshBasicMaterial({ color: '#ff7a30' }));
      embers.position.set(0, 0.15, 0.22);
      g.add(embers);
      const fl = new T.PointLight('#ff9a4a', 6, 0, 2);
      fl.position.set(0, 0.5, 0.6);
      g.add(fl);
      world.on((t) => (fl.intensity = 5 + 1.6 * Math.sin(t * 7.1) * Math.sin(t * 3.3 + 1)));
      g.position.set(sideWall * (L / 2 - 0.2), 0, -D * 0.18);
      g.rotation.y = -sideWall * Math.PI / 2;
      add(g);
    }
    if (d.includes('globe')) {
      const g = new T.Group();
      const s = new T.Mesh(new T.SphereGeometry(0.42, 32, 16), new T.MeshStandardMaterial({ map: NF.mapTexture ? new T.CanvasTexture(NF.mapTexture('world', 1024, 512, { lang: NF.lang || 'en', year: 1940 })) : null, roughness: 0.4 }));
      if (s.material.map) s.material.map.colorSpace = T.SRGBColorSpace;
      s.position.y = 1.15;
      s.rotation.z = 0.41;
      g.add(s);
      const ring = new T.Mesh(new T.TorusGeometry(0.47, 0.018, 8, 48), gold());
      ring.position.y = 1.15;
      ring.rotation.y = Math.PI / 2;
      g.add(ring);
      g.add(boxM(0.08, 0.7, 0.08, mat({ color: '#2a1a10', roughness: 0.5 }), 0, 0.35, 0));
      g.position.set(L * 0.36, 0, -D * 0.3);
      add(g);
    }
    // standing flags
    // (the flat kit's German banner is a symbol-free placeholder; in a lit room it reads as a
    // wrong emblem, so the 3D rooms leave it out)
    const flags = (V.flags || []).filter((f) => f !== 'de');
    flags.slice(0, 4).forEach((nat, i) => {
      const g = new T.Group();
      const c = mk(256, 170);
      try {
        NF.props.flagField(c.getContext('2d'), nat, 256, 170);
      } catch (e) {
        const gg = c.getContext('2d');
        gg.fillStyle = '#6a1a1a';
        gg.fillRect(0, 0, 256, 170);
      }
      const ft = new T.CanvasTexture(c);
      ft.colorSpace = T.SRGBColorSpace;
      const fg = new T.PlaneGeometry(1.3, 0.9, 12, 6);
      const p = fg.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin((p.getX(k) + 0.65) * 5 + i) * 0.05 * (p.getX(k) + 0.65));
      fg.computeVertexNormals();
      // hanging from a pole with a cross-bar, falling in folds
      fg.rotateZ(-Math.PI / 2);
      const fl = new T.Mesh(fg, new T.MeshStandardMaterial({ map: ft, roughness: 0.85, side: T.DoubleSide }));
      fl.position.set(0.47, 2.0, 0);
      g.add(fl);
      const pole = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 3.0, 8), gold());
      pole.position.y = 1.5;
      g.add(pole);
      g.add(boxM(1.0, 0.03, 0.03, gold(), 0.45, 2.66, 0, false));
      const n = flags.length;
      g.position.set(V.table.shape === 'round' ? -L * 0.28 + i * 1.3 : L * 0.2 + (i - (n - 1) / 2) * 1.35, 0, -D / 2 + 0.7);
      add(g);
    });
  }

  /* ------------------------------------------------------------------ table, chairs, props */
  function clothMat(kind) {
    if (kind === 'baize') return texMat(feltTex('#1f3a24'), 3, 3, { roughness: 1, bumpScale: 0 });
    if (kind === 'claret') return texMat(feltTex('#4a1414'), 3, 3, { roughness: 1, bumpScale: 0 });
    if (kind === 'linen') return texMat(linenTex(), 1, 1, { roughness: 0.95, bumpScale: 0, color: '#7e7a72' });
    return null;
  }
  function buildTable(world, V, n, seed) {
    const add = (m) => (world.scene.add(m), m);
    const tb = V.table;
    const woodM = texMat(herringbone('#4a2c18'), 1, 1, { roughness: 0.42, bumpScale: 0, envMapIntensity: 1.0 });
    woodM.map = boards('#3a2212').map.clone();
    woodM.map.repeat.set(1, 1);
    woodM.map.needsUpdate = true;
    const cm = clothMat(tb.cloth);
    const topH = tb.shape === 'desk' ? 0.76 : 0.77;
    const out = { seats: [], props: [], top: topH };
    if (tb.shape === 'round') {
      const r = tb.r || 1.7;
      const top = add(new T.Mesh(new T.CylinderGeometry(r, r, 0.05, 64), cm || woodM));
      top.position.y = topH;
      top.castShadow = top.receiveShadow = true;
      if (cm) {
        // skirt with soft folds
        const sk = new T.CylinderGeometry(r + 0.02, r + 0.06, 0.55, 96, 1, true);
        const p = sk.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const a = Math.atan2(p.getZ(i), p.getX(i));
          const k = 1 + 0.012 * Math.sin(a * 48) * (0.5 - p.getY(i) / 0.55);
          p.setX(i, p.getX(i) * k);
          p.setZ(i, p.getZ(i) * k);
        }
        sk.computeVertexNormals();
        const s = add(new T.Mesh(sk, cm));
        s.position.y = topH - 0.27;
        s.castShadow = s.receiveShadow = true;
      }
      add(new T.Mesh(new T.CylinderGeometry(0.2, 0.35, topH, 16), woodM)).position.y = topH / 2;
      for (let i = 0; i < Math.max(n, 3); i++) {
        const a = Math.PI / 2 + (i / Math.max(n, 3)) * TAU;
        out.seats.push({ x: Math.cos(a) * (r + 0.55), z: Math.sin(a) * (r + 0.55), heading: Math.atan2(-Math.cos(a), -Math.sin(a)), a });
      }
      out.radius = r;
      out.span = [r * 2, r * 2];
    } else if (tb.shape === 'map') {
      // heavy oak map table (Wolfsschanze): officers stand around it
      const tl = 5.2, td = 1.6;
      add(boxM(tl, 0.1, td, woodM, 0, 0.92, 0));
      for (const sx of [-1, 1]) add(boxM(0.25, 0.87, td * 0.9, woodM, sx * (tl / 2 - 0.4), 0.44, 0));
      if (NF.mapTexture) {
        const mc = NF.mapTexture('east-europe', 1600, 500, { lang: NF.lang || 'en', year: 1944 });
        const mt = new T.CanvasTexture(mc);
        mt.colorSpace = T.SRGBColorSpace;
        const m = add(new T.Mesh(new T.PlaneGeometry(tl - 0.2, td - 0.2), new T.MeshStandardMaterial({ map: mt, roughness: 0.85 })));
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, 0.972, 0);
      }
      out.top = 0.97;
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        const x = -tl / 2 + 0.7 + (Math.floor(i / 2) * (tl - 1.4)) / Math.max(1, Math.ceil(n / 2) - 1);
        out.seats.push({ x, z: side * (td / 2 + 0.45), heading: side > 0 ? Math.PI : 0, stand: true });
      }
      out.span = [tl, td];
    } else if (tb.shape === 'desk') {
      // a large desk; the principal behind it, visitors in front
      const dl = 2.2, dd = 1.1;
      add(boxM(dl, 0.07, dd, woodM, 0, topH, -1.2));
      for (const sx of [-1, 1]) add(boxM(0.5, topH - 0.04, dd * 0.95, woodM, sx * (dl / 2 - 0.26), (topH - 0.04) / 2, -1.2));
      add(boxM(dl * 0.5, 0.004, 0.6, mat({ color: '#1e3024', roughness: 0.9 }), 0, topH + 0.037, -1.2)); // blotter
      out.seats.push({ x: 0, z: -2.0, heading: 0 });
      for (let i = 1; i < n; i++) {
        const u = n === 2 ? 0 : (i - 1) / (n - 2) - 0.5;
        out.seats.push({ x: u * 1.8, z: -0.2 + Math.abs(u) * 0.3, heading: Math.PI + u * 0.4 });
      }
      out.span = [dl, dd];
      out.cz = -1.2;
    } else if (tb.shape === 'rostrum') {
      // parliament: a raised dais with the speaker's rostrum; rows of desks
      const pm = mat({ color: '#3a2616', roughness: 0.5 });
      add(boxM(8, 0.6, 3, pm, 0, 0.3, -V.D / 2 + 2));
      add(boxM(2.2, 1.1, 0.8, pm, 0, 1.15, -V.D / 2 + 2.9));
      add(boxM(4.5, 0.9, 0.7, pm, 0, 1.05, -V.D / 2 + 1.6));
      for (let r = 0; r < 6; r++)
        for (const sx of [-1, 1]) add(boxM(V.L * 0.3, 0.75, 0.5, pm, sx * V.L * 0.2, 0.38 + r * 0.18, -V.D / 2 + 5 + r * 1.2));
      out.seats.push({ x: 0, z: -V.D / 2 + 3.1, heading: 0, stand: true, y: 0.6 });
      for (let i = 1; i < n; i++) out.seats.push({ x: -2 + i * 1.3, z: -V.D / 2 + 1.25, heading: 0, y: 0 });
      out.span = [8, 3];
      out.cz = -V.D / 2 + 3;
    } else {
      // long table (optionally a dinner table)
      const per = n <= 2 ? 1 : Math.ceil(n / 2);
      const tl = Math.min(V.L * 0.62, Math.max(3.2, per * 1.25 + 1.2)), td = V.style === 'train-car' ? 1.0 : tb.shape === 'dinner' ? 1.3 : 1.5;
      const top = add(boxM(tl, 0.06, td, cm || woodM, 0, topH, 0));
      top.castShadow = true;
      if (cm) {
        const drop = tb.shape === 'dinner' ? 0.45 : 0.3;
        for (const [w2, d2, x, z] of [[tl + 0.04, 0.02, 0, td / 2 + 0.01], [tl + 0.04, 0.02, 0, -td / 2 - 0.01], [0.02, td + 0.04, tl / 2 + 0.01, 0], [0.02, td + 0.04, -tl / 2 - 0.01, 0]]) {
          add(boxM(w2, drop, d2, cm, x, topH - drop / 2 + 0.02, z));
        }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(boxM(0.08, topH - 0.03, 0.08, woodM, sx * (tl / 2 - 0.15), (topH - 0.03) / 2, sz * (td / 2 - 0.15)));
      // seats: along the two long sides (far side faces the camera)
      const far = Math.ceil(n / 2), near = n - far;
      for (let i = 0; i < n; i++) {
        const isFar = n <= 2 ? true : i % 2 === 0;
        const k = isFar ? Math.floor(i / 2) : Math.floor(i / 2);
        const cnt = isFar ? (n <= 2 ? n : far) : near;
        const idx = n <= 2 ? i : k;
        const x = cnt <= 1 ? 0 : -tl / 2 + 0.8 + (idx * (tl - 1.6)) / (cnt - 1);
        out.seats.push({ x, z: isFar ? -(td / 2 + 0.5) : td / 2 + 0.5, heading: isFar ? 0 : Math.PI, far: isFar });
      }
      out.span = [tl, td];
    }
    out.woodM = woodM;
    return out;
  }
  function chairGeo(kind) {
    const parts = [], cols = [];
    const P = (geo, c) => (parts.push(geo), cols.push(c));
    const frame = kind === 'gilt' ? '#b8923e' : kind === 'leather' ? '#1c120a' : '#2a1a0e';
    const uph = kind === 'gilt' ? '#6a1c18' : kind === 'leather' ? '#3a1e12' : kind === 'armchair' ? '#3a2a1c' : '#2a1a0e';
    const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
    const leg = (x, z) => new T.CylinderGeometry(0.022, 0.018, 0.44, 8).translate(x, 0.22, z);
    for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) P(leg(x, z), frame);
    P(box(0.5, 0.05, 0.5, 0, 0.45, 0), frame);
    P(box(0.46, 0.07, 0.46, 0, 0.5, 0.01), uph);
    if (kind === 'leather' || kind === 'armchair') {
      P(box(0.54, 0.62, 0.1, 0, 0.8, -0.24), uph);
      for (const s of [-1, 1]) P(box(0.08, 0.2, 0.46, s * 0.27, 0.64, 0), kind === 'leather' ? uph : frame);
    } else {
      P(box(0.04, 0.6, 0.04, -0.22, 0.78, -0.22), frame);
      P(box(0.04, 0.6, 0.04, 0.22, 0.78, -0.22), frame);
      P(box(0.46, 0.08, 0.04, 0, 1.06, -0.22), frame);
      P(box(0.38, 0.4, 0.03, 0, 0.8, -0.22), kind === 'gilt' ? uph : frame);
    }
    return W3.mergeColor(parts, (i) => cols[i]);
  }
  function chairs(world, seats, kind) {
    if (kind === 'benches') return;
    const geo = chairGeo(kind || 'wood');
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'gilt' ? 0.4 : 0.6, metalness: kind === 'gilt' ? 0.35 : 0 });
    for (const s of seats) {
      if (s.stand) continue;
      const c = new T.Mesh(geo, m);
      c.position.set(s.x - Math.sin(s.heading) * 0.06, 0, s.z - Math.cos(s.heading) * 0.06);
      c.rotation.y = s.heading;
      c.castShadow = c.receiveShadow = true;
      world.scene.add(c);
    }
  }
  function tableProps(world, V, tb, seats, action, seed) {
    const add = (m) => (world.scene.add(m), m);
    const y = tb.top + 0.035;
    const R = W3.rng(seed + 3);
    const cz = tb.cz || 0;
    const paperM = [0, 1, 2, 3].map((i) => new T.MeshStandardMaterial({ map: paperTex(i).map, roughness: 0.85 }));
    const glassM = new T.MeshStandardMaterial({ color: '#b8c4c8', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 1.6 });
    const glassG = lathe([[0, 0], [0.032, 0], [0.034, 0.005], [0.038, 0.12], [0.036, 0.121]], 20);
    const carafeG = lathe([[0, 0], [0.06, 0], [0.07, 0.02], [0.075, 0.12], [0.05, 0.19], [0.022, 0.24], [0.024, 0.28], [0.026, 0.281]], 24);
    const ashG = lathe([[0, 0], [0.07, 0], [0.075, 0.02], [0.07, 0.03], [0.055, 0.018], [0, 0.018]], 20);
    const ashM = new T.MeshStandardMaterial({ color: '#8a8a88', roughness: 0.2, metalness: 0.2, envMapIntensity: 1.4 });
    const dinner = V.table.shape === 'dinner';
    const plateG = lathe([[0, 0], [0.1, 0], [0.13, 0.01], [0.135, 0.016], [0.1, 0.008], [0, 0.008]], 28);
    const plateM = mat({ color: '#e8e4dc', roughness: 0.25, envMapIntensity: 1.2 });
    for (const s of seats) {
      if (V.table.shape === 'rostrum') break;
      // place in front of each seat, on the table
      const ix = s.x + Math.sin(s.heading) * 0.55, iz = s.z + Math.cos(s.heading) * 0.55;
      if (Math.hypot(ix - 0, iz - cz) > 6) continue;
      const px = ix, pz = iz;
      if (dinner) {
        const pl = add(new T.Mesh(plateG, plateM));
        pl.position.set(px, y - 0.03, pz);
        const gl = add(new T.Mesh(lathe([[0, 0], [0.035, 0], [0.006, 0.01], [0.004, 0.09], [0.03, 0.1], [0.042, 0.17], [0.043, 0.171]], 20), glassM));
        gl.position.set(px + 0.2, y - 0.03, pz - 0.12 * Math.cos(s.heading));
      } else {
        const n = 1 + Math.floor(R() * 3);
        for (let k = 0; k < n; k++) {
          const p = add(new T.Mesh(new T.BoxGeometry(0.21, 0.004 + k * 0.001, 0.297), paperM[Math.floor(R() * 4)]));
          p.position.set(px + (R() - 0.5) * 0.12, y - 0.03 + k * 0.004, pz + (R() - 0.5) * 0.06);
          p.rotation.y = s.heading + (R() - 0.5) * 0.5;
          p.receiveShadow = true;
          p.castShadow = true;
        }
        if (R() < 0.8) {
          const gl = add(new T.Mesh(glassG, glassM));
          gl.position.set(px + 0.25 * Math.cos(s.heading), y - 0.03, pz - 0.25 * Math.sin(s.heading) - 0.1);
        }
      }
    }
    if (V.table.shape === 'rostrum' || V.table.shape === 'map') return;
    // carafes, ashtrays with smoke, pens, candelabra (dinner) along the centre line
    const [tl, td] = tb.span;
    const round = V.table.shape === 'round';
    const cnt = round ? 3 : Math.max(2, Math.round(tl / 1.6));
    for (let i = 0; i < cnt; i++) {
      const x = round ? Math.cos((i / cnt) * TAU) * 0.6 : -tl / 2 + (tl * (i + 0.5)) / cnt;
      const z = round ? Math.sin((i / cnt) * TAU) * 0.6 : cz;
      if (dinner) {
        const cg = new T.Group();
        cg.add(new T.Mesh(lathe([[0, 0], [0.09, 0], [0.02, 0.05], [0.015, 0.3], [0.03, 0.34], [0.02, 0.36]], 16), gold()));
        for (let k = -1; k <= 1; k++) {
          const arm = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.22, 6), gold());
          arm.rotation.z = Math.PI / 2;
          arm.position.set(0, 0.35, 0);
          cg.add(arm);
          const cand = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.16, 8), mat({ color: '#e8e0cc', roughness: 0.6 }));
          cand.position.set(k * 0.11, 0.44, 0);
          cg.add(cand);
        }
        cg.position.set(x, y - 0.03, z);
        add(cg);
        const L = new T.PointLight('#ffb870', 0.35, 0, 2);
        L.position.set(x, y + 0.62, z);
        add(L);
        world.on((t) => (L.intensity = 0.32 + 0.04 * Math.sin(t * 8 + i * 2)));
        W3.particles(world, {
          count: 3,
          tex: 'flame',
          additive: true,
          order: 12,
          fn: (k, t, o) => {
            const f = 0.85 + 0.15 * Math.sin(t * 9 + k * 2 + i);
            o.x = x + (k - 1) * 0.11;
            o.y = y + 0.49;
            o.z = z;
            o.w = 0.02 * f;
            o.h = 0.05 * f;
            o.r = 3 * f;
            o.g = 2 * f;
            o.b = 0.9 * f;
            o.a = 1;
          },
        });
      } else {
        const c = add(new T.Mesh(carafeG, glassM));
        c.position.set(x + 0.15, y - 0.03, z);
        const a = add(new T.Mesh(ashG, ashM));
        a.position.set(x - 0.2, y - 0.03, z + 0.05);
        smokeWisp(world, x - 0.2, y + 0.0, z + 0.05, { gain: 1, alpha: 1.2 });
      }
    }
    // desk flags in the middle of a round table
    if (round && V.flags && V.flags.length) {
      V.flags.forEach((nat, i) => {
        const c = mk(96, 64);
        try {
          NF.props.flagField(c.getContext('2d'), nat, 96, 64);
        } catch (e) {}
        const ft = new T.CanvasTexture(c);
        ft.colorSpace = T.SRGBColorSpace;
        const a = (i / V.flags.length) * TAU;
        const g = new T.Group();
        g.add(new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.36, 6), gold()).translateY(0.18));
        const f = new T.Mesh(new T.PlaneGeometry(0.16, 0.1), new T.MeshStandardMaterial({ map: ft, side: T.DoubleSide, roughness: 0.8 }));
        f.position.set(0.08, 0.3, 0);
        g.add(f);
        g.position.set(Math.cos(a) * 0.18, y - 0.03, Math.sin(a) * 0.18);
        g.rotation.y = -a;
        add(g);
      });
    }
  }
  function smokeWisp(world, x, y, z, o = {}) {
    const n = 40;
    const col = new T.Color(o.color || '#9a9ea6');
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 13,
      fn: (i, t, out) => {
        const life = 6;
        const ph = ((t * 0.5 + hh(i * 3.3 + x) * life) % life) / life;
        out.x = x + Math.sin(ph * 6 + t * 0.4 + hh(i) * 2) * 0.04 * ph + ph * 0.1;
        out.y = y + ph * 0.7;
        out.z = z + Math.cos(ph * 5 + t * 0.3) * 0.03 * ph;
        out.w = out.h = 0.02 + ph * 0.22;
        const k = (o.gain || 1) * 0.6;
        out.r = col.r * k;
        out.g = col.g * k;
        out.b = col.b * k;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.3)) * 0.1 * (o.alpha || 1);
        out.rot = ph * 2 + i;
      },
    });
  }

  /* ------------------------------------------------------------------ lights */
  function chandelier(world, x, y, z, s, col, night) {
    const g = new T.Group();
    const gm = gold();
    g.add(new T.Mesh(new T.CylinderGeometry(0.02 * s, 0.02 * s, 1.2 * s, 8), gm).translateY(0.6 * s));
    g.add(new T.Mesh(lathe([[0, -0.25], [0.12, -0.2], [0.16, -0.05], [0.1, 0.05], [0.04, 0.1], [0, 0.12]].map(([r, h]) => [r * s, h * s]), 16), gm));
    const bulbs = [];
    for (const [tier, r, n] of [[0, 0.62, 8], [0.28, 0.4, 6]]) {
      const ring = new T.Mesh(new T.TorusGeometry(r * s, 0.012 * s, 6, 40), gm);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = tier * s;
      g.add(ring);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + tier;
        const bx = Math.cos(a) * r * s, bz = Math.sin(a) * r * s, by = tier * s + 0.1 * s;
        g.add(new T.Mesh(new T.CylinderGeometry(0.018 * s, 0.018 * s, 0.1 * s, 8), mat({ color: '#e8e0cc', roughness: 0.5 })).translateX(bx).translateY(by).translateZ(bz));
        bulbs.push([x + bx, y + by + 0.08 * s, z + bz]);
      }
    }
    // crystal drops: small bright octahedra that pick up the lights
    const cn = 90;
    const cry = new T.InstancedMesh(new T.OctahedronGeometry(0.025 * s), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.02, metalness: 1, envMapIntensity: 3 }), cn);
    const m4 = new T.Matrix4();
    for (let i = 0; i < cn; i++) {
      const a = (i / cn) * TAU * 3, r = (0.2 + (i % 3) * 0.22) * s;
      m4.makeTranslation(Math.cos(a) * r, (-0.1 - (i % 5) * 0.08) * s, Math.sin(a) * r);
      cry.setMatrixAt(i, m4);
    }
    g.add(cry);
    g.position.set(x, y, z);
    world.scene.add(g);
    // flame-shaped bulbs with glow
    W3.particles(world, {
      count: bulbs.length * 2,
      tex: 'glow',
      additive: true,
      order: 12,
      fn: (i, t, o) => {
        const b = bulbs[i >> 1];
        o.x = b[0];
        o.y = b[1];
        o.z = b[2];
        const big = i & 1;
        o.w = o.h = (big ? 0.34 : 0.07) * s;
        const k = night ? 1 : 0.55;
        o.r = (big ? 0.5 : 3.2) * k;
        o.g = (big ? 0.34 : 2.6) * k;
        o.b = (big ? 0.16 : 1.6) * k;
        o.a = 1;
      },
    });
    return bulbs;
  }
  function greenLamp(world, x, y, z, ry) {
    const g = new T.Group();
    const brass = mat({ color: '#9a7a3a', roughness: 0.3, metalness: 0.9 });
    g.add(new T.Mesh(lathe([[0, 0], [0.09, 0], [0.09, 0.02], [0.02, 0.03], [0.012, 0.3], [0, 0.3]], 16), brass));
    const shade = new T.Mesh(new T.CylinderGeometry(0.06, 0.15, 0.12, 24, 1, true, 0, Math.PI), new T.MeshStandardMaterial({ color: '#0e4a24', roughness: 0.25, side: T.DoubleSide, emissive: '#0a3a18', emissiveIntensity: 0.6 }));
    shade.rotation.set(-Math.PI / 2 + 0.25, 0, 0);
    shade.position.set(0, 0.36, 0.02);
    g.add(shade);
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    world.scene.add(g);
    const L = new T.SpotLight('#ffe0a8', 0.38, 0, 0.9, 0.9, 2);
    L.position.set(x, y + 0.32, z + 0.05);
    L.target.position.set(x, y, z + 0.35);
    world.scene.add(L);
    world.scene.add(L.target);
    return L;
  }

  // free the captured environment with the world
  function keepRT(world, rt) {
    const d = world.dispose.bind(world);
    world.dispose = () => {
      d();
      rt.dispose();
    };
  }

  /* ------------------------------------------------------------------ the world */
  function confWorld(info, scene, film) {
    T = W3.T();
    const V = venueFor(scene, film, info);
    const seed = info.seed;
    const R0 = W3.rng(seed);
    const night = V.night;
    const world = new W3.World({ fov: 38, hemi: 0.1 });
    world.camera.near = 0.05;
    world.camera.far = 200;
    world.scene.background = new T.Color('#020202');
    world.scene.fog = new T.FogExp2(new T.Color(night ? '#0a0806' : '#16140f'), night ? 0.035 : 0.028);
    world.hemi.color.set(night ? '#2a2c34' : '#6a707c');
    world.hemi.groundColor.set('#1a120a');
    world.hemi.intensity = night ? 0.16 : 0.32;
    const room = buildRoom(world, V, seed);
    decor(world, V, seed);
    const n = Math.max(1, info.chars.length);
    const tb = buildTable(world, V, n, seed);
    const standingAll = V.standing || tb.seats.every((s) => s.stand) || ['argument'].includes(info.action) && V.table.shape === 'map';
    chairs(world, tb.seats.slice(0, n), V.chairs);
    tableProps(world, V, tb, tb.seats.slice(0, n), info.action, seed);
    const { L, D, Hc } = V;
    const lightC = V.light || '#ffd49a';
    // ---- light
    const key = new T.SpotLight(lightC, 1, 0, 0.75, 0.85, 2);
    const tcz = tb.cz || 0;
    key.position.set(0.3, Hc - 0.3, tcz + 0.2);
    key.target.position.set(0, 0, tcz);
    const kd2 = key.position.distanceToSquared(new T.Vector3(0, tb.top, tcz));
    const pale = V.table.cloth === 'linen' || V.table.shape === 'dinner';
    key.intensity = (night ? (pale ? 1.0 : 3.2) : pale ? 0.7 : 1.2) * kd2;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = Hc + 4;
    world.scene.add(key);
    world.scene.add(key.target);
    const lamps = [];
    if (V.lamp === 'chandelier') {
      const nC = L > 16 ? 3 : L > 10 ? 2 : 1;
      for (let i = 0; i < nC; i++) {
        const x = nC === 1 ? 0 : -L * 0.28 + (i * L * 0.56) / (nC - 1);
        const cy = Hc - 1.6;
        chandelier(world, x, cy, tcz, Hc > 6 ? 1.6 : 1.1, lightC, night);
        const d2 = Math.pow(cy - 1, 2) + 1;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU;
          const p = new T.PointLight(lightC, 1, 0, 2);
          p.position.set(x + Math.cos(a) * 0.9, cy, tcz + Math.sin(a) * 0.9);
          p.intensity = ((night ? 2.4 : 1.4) * d2) / 3;
          world.scene.add(p);
          lamps.push(p);
        }
      }
    } else if (V.lamp === 'green') {
      const [tl, td] = tb.span;
      if (V.table.shape === 'desk') lamps.push(greenLamp(world, -0.75, tb.top + 0.03, (tb.cz || 0) - 0.25, 0.3));
      else for (const x of [-tl * 0.3, tl * 0.3]) lamps.push(greenLamp(world, x, tb.top + 0.03, -0.1, 0));
      // pendant over the table
      const shadeM = new T.MeshStandardMaterial({ color: '#2a2418', roughness: 0.5, side: T.DoubleSide });
      const sh = new T.Mesh(new T.ConeGeometry(0.4, 0.28, 32, 1, true), shadeM);
      sh.position.set(0, Hc - 1.1, tcz);
      world.scene.add(sh);
      const bulb = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), new T.MeshBasicMaterial({ color: '#fff0d0' }));
      bulb.position.set(0, Hc - 1.2, tcz);
      world.scene.add(bulb);
      const glow = new T.SpotLight(lightC, 1, 0, 1.0, 0.8, 2);
      glow.position.set(0, Hc - 1.15, tcz);
      glow.target.position.set(0, 0, tcz);
      glow.intensity = (night ? 1.8 : 0.8) * Math.pow(Hc - 1.15 - tb.top, 2);
      world.scene.add(glow);
      world.scene.add(glow.target);
      const cord = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 1.0, 4), mat({ color: '#111' }));
      cord.position.set(0, Hc - 0.5, tcz);
      world.scene.add(cord);
    } else if (V.lamp === 'bulb') {
      for (const x of [-L * 0.2, L * 0.2]) {
        const p = new T.PointLight(lightC, 3.5, 0, 2);
        p.position.set(x, Hc - 0.35, tcz);
        world.scene.add(p);
        lamps.push(p);
        const b = new T.Mesh(new T.SphereGeometry(0.05, 12, 8), new T.MeshBasicMaterial({ color: '#fff4dc' }));
        b.position.copy(p.position);
        world.scene.add(b);
        world.on((t) => (p.intensity = 3.3 + 0.3 * Math.sin(t * 13 + x) * (Math.sin(t * 0.7 + x) > 0.8 ? 1 : 0.1)));
      }
    } else if (V.lamp === 'sconce') {
      for (let i = 0; i < 3; i++) {
        const x = -L * 0.3 + i * L * 0.3;
        const p = new T.PointLight(lightC, 0.8, 0, 2);
        p.position.set(x, 1.9, -D / 2 + 0.25);
        world.scene.add(p);
        const b = new T.Mesh(new T.SphereGeometry(0.06, 12, 8), new T.MeshBasicMaterial({ color: '#ffe0b0' }));
        b.position.copy(p.position);
        world.scene.add(b);
      }
    }
    // at night: wall sconces throw pools of light on the panelling
    if (night && V.lamp !== 'bulb' && V.kind !== 'concrete') {
      const sc = [];
      const nS = L > 14 ? 3 : 2;
      for (let i = 0; i < nS; i++) sc.push([-L * 0.3 + (i * L * 0.6) / (nS - 1), -D / 2 + 0.16, 0]);
      const sideX = V.windows && V.windows.wall === 'left' ? L / 2 - 0.16 : -L / 2 + 0.16;
      sc.push([sideX, D * 0.15, 1]);
      for (const [x, z, side] of sc) {
        const p = new T.PointLight('#ffc27a', 1, 0, 2);
        const off = side ? (x > 0 ? -0.35 : 0.35) : 0;
        p.position.set(x + off, 2.15, side ? z : z + 0.35);
        p.intensity = 0.9;
        world.scene.add(p);
        const b = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), new T.MeshBasicMaterial({ color: '#ffe2b0' }));
        b.position.set(x, 2.15, z);
        world.scene.add(b);
        const sh = new T.Mesh(new T.CylinderGeometry(0.06, 0.1, 0.14, 16, 1, true), new T.MeshStandardMaterial({ color: '#e8d8b8', roughness: 0.8, side: T.DoubleSide, emissive: '#ffb870', emissiveIntensity: 0.5 }));
        sh.position.set(x, 2.2, z);
        world.scene.add(sh);
        void side;
      }
      world.hemi.intensity = 0.34;
    }
    if (night) {
      // bounce: the lamps' light returned by the ceiling and walls
      for (const x of [-L * 0.25, L * 0.25]) {
        const f = new T.PointLight('#e0c090', 0.9 * Math.pow(D * 0.4, 2), 0, 2);
        f.position.set(x, 1.15, tcz + 0.6);
        world.scene.add(f);
      }
    }
    // daylight through the windows: a low sun with shadows of the glazing bars on the floor
    const WN = V.windows;
    if (WN && !night) {
      const dir = WN.wall === 'back' ? new T.Vector3(0.35, 0.55, -1) : WN.wall === 'left' ? new T.Vector3(-1, 0.6, 0.3) : new T.Vector3(1, 0.6, 0.3);
      dir.normalize();
      const sunny = WN.out && WN.out.includes('sun');
      const sun = new T.DirectionalLight(sunny ? '#fff0dc' : '#dfe6f0', sunny ? 2.4 : 0.55);
      sun.position.copy(dir.clone().multiplyScalar(30));
      sun.target.position.set(0, 0, 0);
      sun.castShadow = !!sunny;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -L / 2 - 2, right: L / 2 + 2, top: D / 2 + 2 + Hc, bottom: -D / 2 - 2 - Hc, near: 5, far: 70 });
      sun.shadow.bias = -0.0006;
      world.scene.add(sun);
      world.scene.add(sun.target);
      // the walls themselves must cast the sun's shadow: an outer shell with the openings
      for (const w of room.walls) w.traverse((m) => m.isMesh && (m.castShadow = true));
      // skylight through each window: a broad soft spot from outside the glass, aimed at the
      // table, so the light falls in a wedge across the floor and onto the people
      const tgt = new T.Vector3(0, tb.top, tcz);
      const nWin = Math.min(5, room.winList.length);
      for (const wv of room.winList.slice(0, 5)) {
        const area = clamp((wv.o.w * wv.o.h) / 4.5, 0.4, 3);
        const wp = new T.Vector3(wv.o.x, wv.o.sill + wv.o.h * 0.6, -1.6);
        wv.g.localToWorld(wp);
        const d2 = wp.distanceToSquared(tgt);
        const p = new T.SpotLight('#c4cedc', 1, 0, 1.05, 1, 2);
        p.intensity = (2.4 * area * (V.fill || 1) * d2) / Math.max(1, nWin * 0.6);
        p.position.copy(wp);
        p.target.position.copy(tgt);
        world.scene.add(p);
        world.scene.add(p.target);
      }
      world.hemi.color.set('#8a96a8');
      world.hemi.intensity = 0.55;
      // light shafts in the haze
      if (sunny) shafts(world, room.winList, dir, V);
    } else if (WN && night) {
      world.hemi.intensity = 0.12;
    }
    // ---- environment captured from the room (reflections in parquet, glass, brass)
    try {
      const pm = new T.PMREMGenerator(W3.renderer());
      const rt = pm.fromScene(world.scene, 0.02, 0.05, 80, { size: 128, position: new T.Vector3(0, 1.7, tcz + 0.5) });
      world.scene.environment = rt.texture;
      world.scene.environmentIntensity = night ? 0.5 : 0.7;
      pm.dispose();
      keepRT(world, rt);
    } catch (e) {}
    // ---- the cast
    const list = castList(info, V, tb, standingAll);
    const castP = W3.cast(world, list);
    world.cast = castP;
    world.castList = list;
    dressCast(castP, list);
    // paper held when reading; glasses for a toast
    holdProps(world, castP, list, info.action);
    // dust in the light
    dustMotes(world, V, tb, night);
    world.V = V;
    world.tb = tb;
    world.camFn = null;
    return world;
  }
  function shafts(world, winList, dir, V) {
    const mat2 = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: { uC: { value: new T.Color('#c8d2e0') }, uA: { value: V.style === 'palace' ? 0.05 : 0.07 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vU; void main(){ float a = smoothstep(0.0,0.2,vU.x)*smoothstep(1.0,0.8,vU.x)*smoothstep(0.0,0.35,vU.y)*uA; gl_FragColor = vec4(uC*a, a); }',
    });
    for (const wv of winList) {
      const o = wv.o;
      const len = 7;
      const g = new T.PlaneGeometry(o.w, len);
      g.translate(0, -len / 2, 0);
      const m = new T.Mesh(g, mat2);
      // start at the window centre (room side) and run along the light direction into the room
      const start = new T.Vector3(o.x, o.sill + o.h * 0.5, 0.05);
      wv.g.localToWorld(start);
      m.position.copy(start);
      const into = dir.clone().multiplyScalar(-1);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), into);
      world.scene.add(m);
    }
  }
  function dustMotes(world, V, tb, night) {
    const n = 220;
    const cz = tb.cz || 0;
    W3.particles(world, {
      count: n,
      tex: 'spark',
      additive: true,
      order: 12,
      fn: (i, t, o) => {
        const a = hh(i * 1.3), b = hh(i * 2.9), c = hh(i * 4.1);
        o.x = (a - 0.5) * V.L * 0.6 + Math.sin(t * 0.13 + i) * 0.05;
        o.y = 0.8 + ((b + t * 0.006 * (0.4 + c)) % 1) * (V.Hc - 1.2);
        o.z = cz + (c - 0.5) * V.D * 0.5;
        const k = (night ? 0.6 : 0.9) * (0.5 + 0.5 * Math.sin(t * (0.6 + a) + i));
        o.r = 0.9 * k;
        o.g = 0.8 * k;
        o.b = 0.6 * k;
        o.a = 1;
        o.w = o.h = 0.006 + a * 0.006;
      },
    });
  }

  /* ------------------------------------------------------------------ cast */
  function castList(info, V, tb, standingAll) {
    const ids = info.layout.map((l) => l.id);
    const seats = tb.seats;
    const act = info.action;
    return ids.map((id, i) => {
      const s = seats[i % seats.length] || { x: i, z: 0, heading: 0 };
      const phase = hh(i * 5.1 + info.seed);
      if (act === 'toast' || act === 'handshake' || act === 'photograph' || standingAll || s.stand || act === 'argument' && i === 0) {
        // stand at the seat, turned toward the table centre
        const cz = tb.cz || 0;
        const hd = Math.atan2(0 - s.x, cz - s.z);
        let pose = act === 'toast' ? 'toast' : act === 'argument' ? (i === 0 ? 'gesture' : 'reach') : standingAll ? (i === 0 ? 'reach' : i % 2 ? 'behind' : 'stand') : 'behind';
        const fz = (tb.cz || 0) + tb.span[1] / 2 + 2.1;
        if (act === 'handshake' && i < 2) {
          return { id, x: i === 0 ? -0.36 : 0.36, z: fz, heading: i === 0 ? Math.PI / 2 : -Math.PI / 2, pose: 'handshake', phase, y: s.y || 0 };
        }
        if (act === 'handshake') {
          const a = (i - 2) % 2 ? 1 : -1, r = 1.5 + Math.floor((i - 2) / 2) * 0.7;
          return { id, x: a * r, z: fz - 0.9 - Math.floor((i - 2) / 2) * 0.3, heading: a * -0.6, pose: 'behind', phase };
        }
        return { id, x: s.x + Math.sin(s.heading) * -0.1, z: s.z + Math.cos(s.heading) * -0.1, heading: act === 'toast' ? hd : s.heading, pose, phase, y: s.y || 0 };
      }
      if (act === 'signing' && i === 0) return { id, x: s.x, z: s.z, heading: s.heading, pose: 'sit_write', phase };
      if (act === 'reading' && i === 0) return { id, x: s.x, z: s.z, heading: s.heading, pose: 'sit_read', phase };
      return { id, x: s.x, z: s.z, heading: s.heading, pose: 'sit', phase };
    });
  }
  /* small clothing details that make the low-poly figures read as dressed at a distance:
     shirt front and tie (suits), belt and buttons (uniforms), gold buttons (naval) */
  function dressCast(P, list) {
    if (!P) return;
    const white = mat({ color: '#d8d4ca', roughness: 0.8 });
    P.forEach((p, i) => {
      const id = list[i].id;
      const spec = (NF.charSpec && NF.charSpec(id)) || {};
      const o = spec.outfit || 'suit';
      const chest = p.B.chest || p.B.spine;
      if (!chest) return;
      p.mesh.updateMatrixWorld(true);
      const g = new T.Group();
      if (o === 'suit' || o === 'morning' || o === 'overcoat' || o === 'cape') {
        const sh = new T.Mesh(new T.ConeGeometry(0.075, 0.26, 3, 1), white);
        sh.rotation.z = Math.PI;
        sh.scale.set(1, 1, 0.25);
        sh.position.set(0, 0.03, 0.105);
        g.add(sh);
        const tie = new T.Mesh(new T.BoxGeometry(0.03, 0.2, 0.01), mat({ color: spec.acc && spec.acc.includes('bowtie') ? '#111' : '#4a1818', roughness: 0.6 }));
        tie.position.set(0, 0.02, 0.118);
        if (!(spec.acc && spec.acc.includes('bowtie'))) g.add(tie);
      } else if (o === 'tunic' || o === 'ike' || o === 'tunic_high' || o === 'naval' || o === 'greatcoat') {
        const bm = mat({ color: o === 'naval' ? '#c9a44a' : '#8a7a4a', roughness: 0.4, metalness: 0.8 });
        for (let k = 0; k < 4; k++) {
          const b = new T.Mesh(new T.SphereGeometry(0.009, 6, 4), bm);
          b.position.set(o === 'naval' ? -0.05 : 0, 0.08 - k * 0.075, 0.118);
          g.add(b);
          if (o === 'naval') {
            const b2 = b.clone();
            b2.position.x = 0.05;
            g.add(b2);
          }
        }
        if (o === 'tunic' || o === 'ike') {
          const collar = new T.Mesh(new T.ConeGeometry(0.05, 0.1, 3, 1), white);
          collar.rotation.z = Math.PI;
          collar.scale.set(1, 1, 0.25);
          collar.position.set(0, 0.12, 0.1);
          g.add(collar);
        }
      }
      if (!g.children.length) return;
      // place relative to the chest bone at rest
      const wp = new T.Vector3();
      chest.getWorldPosition(wp);
      g.position.copy(wp);
      g.position.y += 0.02;
      g.quaternion.copy(p.holder.quaternion);
      p.holder.parent.add(g);
      chest.attach(g);
      g.traverse((m) => m.isMesh && (m.castShadow = true));
    });
  }
  function holdProps(world, P, list, action) {
    if (!P) return;
    const paperM = new T.MeshStandardMaterial({ map: paperTex(1).map, roughness: 0.85, side: T.DoubleSide });
    P.forEach((p, i) => {
      const pose = list[i].pose;
      const hand = p.B['hand.R'];
      if (!hand) return;
      if (pose === 'toast') {
        const g = new T.Mesh(lathe([[0, 0], [0.03, 0], [0.005, 0.01], [0.004, 0.08], [0.028, 0.09], [0.038, 0.16]], 16), new T.MeshStandardMaterial({ color: '#d8e0e0', roughness: 0.05, transparent: true, opacity: 0.5 }));
        g.position.set(0, 0.05, 0.04);
        hand.add(g);
      } else if (pose === 'sit_read' || pose === 'reach' && action === 'reading') {
        const sheet = new T.Mesh(new T.PlaneGeometry(0.21, 0.29), paperM);
        sheet.position.set(0, 0.06, 0.08);
        sheet.rotation.x = -0.9;
        hand.add(sheet);
      }
    });
  }

  /* ------------------------------------------------------------------ special venues (outdoors and one-offs) */
  function steelTex() {
    return texOf('steelplate', 512, 512, (g, w, h, R) => {
      g.fillStyle = '#6a6e70';
      g.fillRect(0, 0, w, h);
      blotch(g, w, h, R, 40, 'rgba(20,22,24,0.12)', 30, 180);
      blotch(g, w, h, R, 20, 'rgba(220,225,230,0.06)', 30, 180);
      for (const p of [0, 256]) {
        g.fillStyle = 'rgba(20,22,24,0.6)';
        g.fillRect(p, 0, 2, h);
        g.fillRect(0, p, w, 2);
        for (let k = 8; k < w; k += 16) {
          g.fillStyle = 'rgba(30,32,34,0.5)';
          g.beginPath();
          g.arc(p + 7, k, 2.2, 0, TAU);
          g.arc(k, p + 7, 2.2, 0, TAU);
          g.fill();
        }
      }
      for (let i = 0; i < 26; i++) {
        const x = R() * w, y = R() * h, l = 40 + R() * 200;
        const gr = g.createLinearGradient(0, y, 0, y + l);
        gr.addColorStop(0, `rgba(70,50,30,${0.1 + R() * 0.2})`);
        gr.addColorStop(1, 'rgba(70,50,30,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, 2 + R() * 4, l);
      }
    });
  }
  function portholes(g, w, h) {
    g.fillStyle = '#111416';
    for (let x = 40; x < w; x += 110) {
      g.beginPath();
      g.arc(x, h * 0.4, 13, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(180,185,190,0.5)';
      g.lineWidth = 3;
      g.stroke();
    }
  }
  function superTex() {
    return texOf('superstructure', 1024, 256, (g, w, h, R) => {
      g.drawImage(steelTex().canvas, 0, 0, w, h);
      portholes(g, w, h);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, h - 10, w, 10);
    });
  }
  function teakTex() {
    return texOf('teak', 1024, 1024, (g, w, h, R) => {
      const n = 16;
      for (let i = 0; i < n; i++) {
        const v = 0.85 + R() * 0.25;
        grain(g, 0, (i * h) / n, w, h / n - 3, [Math.round(128 * v), Math.round(116 * v), Math.round(98 * v)], R, false);
        g.fillStyle = '#1a1612';
        g.fillRect(0, ((i + 1) * h) / n - 3, w, 3);
        // butt joints
        for (let k = 0; k < 3; k++) g.fillRect(R() * w, (i * h) / n, 3, h / n);
      }
      blotch(g, w, h, R, 20, 'rgba(0,0,0,0.1)', 60, 200);
      blotch(g, w, h, R, 12, 'rgba(255,250,240,0.06)', 60, 220);
    });
  }
  function grassTex() {
    return texOf('lawn', 512, 512, (g, w, h, R) => {
      g.fillStyle = '#3a4a26';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 30000; i++) {
        const v = R();
        g.fillStyle = v < 0.5 ? `rgba(20,30,10,${0.2 + R() * 0.3})` : `rgba(150,170,90,${0.08 + R() * 0.15})`;
        const x = R() * w, y = R() * h;
        g.fillRect(x, y, 1, 2 + R() * 4);
      }
      blotch(g, w, h, R, 20, 'rgba(90,80,40,0.12)', 30, 120);
    });
  }
  function turretMesh(barrels, M, o = {}) {
    const g = new T.Group();
    const Lh = o.len || 11, Wd = o.w || 9, Hh = o.h || 3.4;
    const s = new T.Shape();
    s.moveTo(-Lh / 2, 0);
    s.lineTo(Lh / 2 - 0.4, 0);
    s.lineTo(Lh / 2, Hh * 0.75);
    s.lineTo(Lh / 2 - 1.8, Hh);
    s.lineTo(-Lh / 2 + 0.6, Hh);
    s.lineTo(-Lh / 2, Hh * 0.8);
    s.closePath();
    const hg = new T.ExtrudeGeometry(s, { depth: Wd, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
    hg.translate(0, 0, -Wd / 2);
    const house = new T.Mesh(hg, M);
    house.castShadow = house.receiveShadow = true;
    g.add(house);
    const bm = new T.MeshStandardMaterial({ color: '#4a4e52', roughness: 0.5, metalness: 0.6 });
    const bagM = new T.MeshStandardMaterial({ color: '#5a5a54', roughness: 1 });
    const len = o.barrel || 17;
    for (let i = 0; i < barrels; i++) {
      const z = (i - (barrels - 1) / 2) * (Wd / (barrels + 0.6));
      const b = new T.Mesh(new T.CylinderGeometry(0.26, 0.4, len, 18), bm);
      b.rotation.z = -Math.PI / 2 + (o.elev || 0.03);
      b.position.set(Lh / 2 + len / 2 - 0.8, Hh * 0.45, z);
      b.castShadow = true;
      g.add(b);
      const muzzle = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.5, 18), bm);
      muzzle.rotation.z = -Math.PI / 2 + (o.elev || 0.03);
      muzzle.position.set(Lh / 2 + len - 0.8, Hh * 0.45 + Math.sin(o.elev || 0.03) * len * 0.5, z);
      g.add(muzzle);
      const bag = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.9, 16), bagM);
      bag.rotation.z = -Math.PI / 2;
      bag.position.set(Lh / 2 + 0.1, Hh * 0.45, z);
      g.add(bag);
    }
    // rangefinder ears at the back
    const rf = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, Wd + 2.4, 16), M);
    rf.rotation.x = Math.PI / 2;
    rf.position.set(-Lh / 2 + 1.5, Hh + 0.3, 0);
    g.add(rf);
    return g;
  }
  function railing(world, x0, x1, z, y, M) {
    const n = Math.round((x1 - x0) / 1.8);
    const st = new T.InstancedMesh(new T.CylinderGeometry(0.025, 0.025, 1.0, 6), M, n + 1);
    const m4 = new T.Matrix4();
    for (let i = 0; i <= n; i++) {
      m4.makeTranslation(x0 + (i * (x1 - x0)) / n, y + 0.5, z);
      st.setMatrixAt(i, m4);
    }
    world.scene.add(st);
    for (const hgt of [0.5, 1.0]) {
      const w = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, x1 - x0, 5), M);
      w.rotation.z = Math.PI / 2;
      w.position.set((x0 + x1) / 2, y + hgt, z);
      world.scene.add(w);
    }
  }
  function outdoorWorld(sky, o = {}) {
    const world = new W3.World({ fov: o.fov || 36, hemi: o.hemi || 0.8 });
    world.camera.near = 0.1;
    world.camera.far = 4000;
    W3.skyDome(world, sky, Object.assign({ sunDir: o.sunDir || [0.4, 0.35, -1], seed: o.seed || 7 }, o.skyO || {}));
    world.scene.fog = new T.FogExp2(new T.Color(o.fog || '#6a7078'), o.fogD || 0.003);
    world.hemi.color.set(o.skyC || '#9aa4b0');
    world.hemi.groundColor.set(o.groundC || '#3a3228');
    return world;
  }
  const SAILOR_US = { tunic: '#c8c6be', trousers: '#c8c6be', boots: '#111', helmet: 'sailor', helmetCol: '#ececec', skin: '#c49a80', neckerchief: true, belt: null };
  const SAILOR_US2 = { tunic: '#3a4a64', trousers: '#2a3448', boots: '#111', helmet: 'sailor', helmetCol: '#ececec', skin: '#b88a6c', belt: '#2a2016' };
  const SAILOR_RN = { tunic: '#1a1e2c', trousers: '#1a1e2c', boots: '#111', helmet: 'sailor', helmetCol: '#e0e0da', skin: '#c49a80', neckerchief: true };
  const OFFICER_KHAKI = { tunic: '#7a6c4c', trousers: '#6e6246', boots: '#1a1410', helmet: 'none', skin: '#c49a80', belt: '#2a1e12', collarShirt: true, shirt: '#8a7c5a', tie: false };
  const OFFICER_BLUE = { tunic: '#1a1e2c', trousers: '#1a1e2c', boots: '#111', helmet: 'none', skin: '#c49a80', suit: true, tieCol: '#0a0a0c', buttons: '#c9a44a' };
  const DARK_SUIT = { tunic: '#202024', trousers: '#1c1c20', boots: '#0e0e0e', helmet: 'none', skin: '#c49a80', suit: true };
  function crowdAt(world, pals, list, pose) {
    // no two men stand exactly alike: small offsets, turned heads, hands behind the back
    const vars = [];
    pals.forEach((pal) => {
      vars.push({ army: 'civ', pal, pose: pose || 'stand', t: 0.3 });
      vars.push({ army: 'civ', pal, pose: pose || 'behind', t: 1.1 });
    });
    const L = list.map((q, i) => Object.assign({}, q, { x: q.x + (hh(i * 3.1) - 0.5) * 0.18, z: q.z + (hh(i * 5.7) - 0.5) * 0.18, heading: (q.heading || 0) + (hh(i * 7.3) - 0.5) * 0.35, v: ((q.v || 0) % pals.length) * 2 + (hh(i * 9.1) < 0.5 ? 0 : 1), s: 0.96 + hh(i * 2.3) * 0.08 }));
    W3.crowd(world, vars, L, { shadows: true });
  }
  // ---- ship's deck: USS Missouri (surrender) or HMS Prince of Wales (divine service)
  function deckWorld(info, V) {
    const miss = V.special === 'missouri';
    // a bright grey overcast morning
    const world = outdoorWorld('overcast', { sunDir: [0.5, 0.45, 0.6], fog: '#8a9098', fogD: 0.0018, hemi: 1.2, skyO: { top: '#56606c', mid: '#8a929c', hor: '#b4b8bc', cloud: '#9aa0a8', cloudAmt: 0.8 }, skyC: '#b8c0ca', groundC: '#4a4640' });
    world.sun([0.45, 0.7, 0.55], '#eef0f2', 1.9, { shadows: true, extent: 40, tz: 0 });
    W3.ocean(world, { amp: 0.35, size: 3000, glitter: 0.4, foam: 0.15, lightDir: [0.5, 0.45, -0.8] }).position.y = -8.5;
    const add = (m) => (world.scene.add(m), m);
    // painted steel is a dielectric: matte grey paint over rivets and seams
    const M = texMat(steelTex(), 0.2, 0.2, { roughness: 0.72, metalness: 0, color: miss ? '#b4b8bc' : '#a4a8ac', bumpScale: 0 });
    const deck = add(new T.Mesh(new T.PlaneGeometry(90, 34), texMat(teakTex(), 30, 11, { roughness: 0.85, bumpScale: 0 })));
    deck.rotation.x = -Math.PI / 2;
    deck.receiveShadow = true;
    // superstructure behind (stepped decks with portholes)
    const SM = new T.MeshStandardMaterial({ map: superTex().map.clone(), roughness: 0.72, metalness: 0, color: miss ? '#bcc0c4' : '#a4a8ac' });
    SM.map.repeat.set(3, 1);
    SM.map.wrapS = T.RepeatWrapping;
    if (miss) {
      for (const [x, w, h, z, d] of [[-8, 26, 3.2, -8, 8], [-9, 20, 3, -9, 6], [-10, 12, 3.2, -9.5, 5], [-10, 6, 5, -10, 4]]) {
        const lvl = add(boxM(w, h, d, SM, x, 0, z));
        lvl.position.y = h / 2 + (w === 20 ? 3.2 : w === 12 ? 6.2 : w === 6 ? 9.4 : 0);
      }
      railing(world, -21, 5, -4, 3.2, mat({ color: '#c8ccd0', roughness: 0.4 }));
      railing(world, -19, 1, -6, 6.2, mat({ color: '#c8ccd0', roughness: 0.4 }));
      // turret No. 2 forward, the 16-inch guns trained out
      const tu = turretMesh(3, M, { len: 12, w: 11, h: 3.4, barrel: 18, elev: 0.02 });
      tu.position.set(16, 0, -2);
      tu.rotation.y = 0.35;
      add(tu);
      // the surrender table: a mess table under green baize, two chairs, microphones
      const tm = clothMat('baize');
      add(boxM(2.4, 0.06, 1.1, tm, 0, 0.78, 2.5));
      for (const [w2, d2, x, z] of [[2.44, 0.02, 0, 3.06], [2.44, 0.02, 0, 1.94], [0.02, 1.14, 1.21, 2.5], [0.02, 1.14, -1.21, 2.5]]) add(boxM(w2, 0.5, d2, tm, x, 0.54, z));
      const ch = chairGeo('wood');
      for (const x of [-0.5, 0.5]) {
        const c = new T.Mesh(ch, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
        c.position.set(x, 0, 3.3);
        c.rotation.y = Math.PI;
        add(c);
      }
      const docM = new T.MeshStandardMaterial({ map: paperTex(1).map, roughness: 0.8 });
      for (const x of [-0.4, 0.4]) {
        const d = add(new T.Mesh(new T.BoxGeometry(0.34, 0.01, 0.46), docM));
        d.position.set(x, 0.82, 2.5);
      }
      for (const x of [-1.8, -1.5]) {
        const stand = add(new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1.5, 6), mat({ color: '#222', metalness: 0.8, roughness: 0.3 })));
        stand.position.set(x, 0.75, 3.6);
        const mic = add(new T.Mesh(new T.BoxGeometry(0.08, 0.14, 0.06), mat({ color: '#333', metalness: 0.7, roughness: 0.3 })));
        mic.position.set(x, 1.55, 3.6);
      }
      // the delegation and the Allied officers in ranks, sailors crowding every vantage point
      const jp = [], al = [], sail = [];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) jp.push({ x: -5.5 + k * 0.75 + r * 0.3, z: 1.2 - r * 0.8, heading: Math.PI / 2 + 0.3, v: (r + k) % 2 });
      for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) al.push({ x: 1.8 + k * 0.72, z: 0.2 - r * 0.85, heading: -Math.PI / 2 + 0.15, v: (r * 3 + k) % 2 });
      for (let k = 0; k < 34; k++) sail.push({ x: -20 + k * 0.72, y: 3.2, z: -4.5 - (k % 2) * 0.5, heading: 0.1, v: k % 2 });
      for (let k = 0; k < 18; k++) sail.push({ x: -18 + k * 1.0, y: 6.2, z: -6.4, heading: 0.1, v: k % 2 });
      for (let k = 0; k < 14; k++) sail.push({ x: 12 + k * 0.6, y: 3.4, z: -2 + (k % 3) * 1.5, heading: -0.8, v: k % 2 });
      crowdAt(world, [DARK_SUIT, OFFICER_KHAKI], jp);
      crowdAt(world, [OFFICER_KHAKI, OFFICER_BLUE], al);
      crowdAt(world, [SAILOR_US, SAILOR_US2], sail);
      // distant ships of the Allied fleet in Tokyo Bay
      for (const [type, x, z, ry] of [['battleship', -600, -900, 0.3], ['cruiser', 500, -1100, -0.2], ['destroyer', -200, -700, 0.6], ['cruiser', 900, -1500, 0.1]]) {
        const sh = W3.ship(type, {});
        sh.position.set(x, -8.5, z);
        sh.rotation.y = ry;
        add(sh);
      }
      world.stage = { cast: [{ x: -1.65, z: 3.9, heading: Math.PI }, { x: 0.5, z: 3.3, heading: Math.PI, pose: 'sit_write' }, { x: -4.6, z: 1.9, heading: Math.PI / 2 }, { x: 2.6, z: 1.0, heading: -Math.PI / 2 }, { x: 3.3, z: 1.0, heading: -Math.PI / 2 }, { x: 4.0, z: 1.0, heading: -Math.PI / 2 }, { x: 4.7, z: 1.0, heading: -Math.PI / 2 }] };
      world.shots = [
        { P: [7, 4.2, 12], L: [-1, 1.2, 1], to: [5, 3.8, 11] },
        { P: [-3.5, 1.6, 7.5], L: [0.3, 1.0, 2.4], to: [-2.5, 1.55, 7.2] },
        { P: [4.5, 1.5, 6.5], L: [-4.5, 1.4, 1.2], to: [3.6, 1.5, 6.2] },
      ];
    } else {
      // the quarterdeck under Y turret's four 14-inch guns
      const tu = turretMesh(4, M, { len: 10, w: 10, h: 3.2, barrel: 15, elev: 0.14 });
      tu.position.set(-13, 1.6, 0);
      add(tu);
      const bb = add(new T.Mesh(new T.CylinderGeometry(5.2, 5.2, 1.6, 40), M));
      bb.position.set(-13, 0.8, 0);
      add(boxM(4, 4, 8, M, -20, 2, 0));
      // lectern draped with the two flags
      const lect = new T.Group();
      lect.add(boxM(0.9, 1.15, 0.6, mat({ color: '#3a2a1a', roughness: 0.6 }), 0, 0.58, 0));
      const mkFlag = (nat) => {
        const c = mk(256, 170);
        try {
          NF.props.flagField(c.getContext('2d'), nat, 256, 170);
        } catch (e) {}
        const ft = new T.CanvasTexture(c);
        ft.colorSpace = T.SRGBColorSpace;
        return new T.MeshStandardMaterial({ map: ft, roughness: 0.9, side: T.DoubleSide });
      };
      const f1 = new T.Mesh(new T.PlaneGeometry(1.0, 0.7), mkFlag('uk'));
      f1.position.set(0, 0.75, 0.31);
      lect.add(f1);
      const f2 = new T.Mesh(new T.PlaneGeometry(1.0, 0.7), mkFlag('us'));
      f2.position.set(0.46, 0.75, 0);
      f2.rotation.y = Math.PI / 2;
      lect.add(f2);
      lect.position.set(-1, 0, 3.2);
      lect.rotation.y = -Math.PI / 2;
      add(lect);
      const ch = chairGeo('armchair');
      for (const z of [-0.4, 0.4]) {
        const c = new T.Mesh(ch, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
        c.position.set(-5, 0, z);
        c.rotation.y = Math.PI / 2;
        add(c);
      }
      const rn = [], us = [];
      for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) (k < 5 ? rn : us).push({ x: 1 + r * 0.85, z: -3.4 + k * 0.8, heading: -Math.PI / 2, v: (r + k) % 2 });
      for (let k = 0; k < 16; k++) rn.push({ x: -9 + k * 0.6, z: -5.8, heading: 0.2, v: k % 2 });
      crowdAt(world, [SAILOR_RN, SAILOR_RN], rn);
      crowdAt(world, [SAILOR_US, SAILOR_US2], us);
      railing(world, -30, 30, 7.5, 0, mat({ color: '#b8bcc0', roughness: 0.5 }));
      const aug = W3.ship('cruiser', {});
      aug.position.set(-300, -8.5, -700);
      aug.rotation.y = 0.4;
      add(aug);
      world.stage = { cast: [{ x: -5.1, z: 0.4, heading: Math.PI / 2, pose: 'sit_lap' }, { x: -5.1, z: -0.4, heading: Math.PI / 2, pose: 'sit_lap' }, { x: -4.4, z: 1.7, heading: Math.PI / 2 }, { x: -1.4, z: 2.8, heading: -Math.PI / 2 }] };
      world.shots = [
        { P: [6, 3.2, 8], L: [-6, 2.2, -0.5], to: [4.5, 3.0, 7] },
        { P: [-1.6, 1.4, 4.6], L: [-5.2, 1.0, 0], to: [-1.2, 1.4, 4.2] },
        { P: [-8.6, 1.3, 3.6], L: [-2, 1.6, -0.5], to: [-8.2, 1.35, 3.2] },
      ];
    }
    world.hemi.intensity = 0.9;
    return world;
  }
  // ---- a villa garden for the press: Casablanca (Anfa) or Cairo (Mena House, the Pyramids beyond)
  function palmMesh(seed) {
    const g = new T.Group();
    const R = W3.rng(seed);
    const hgt = 7 + R() * 4, lean = (R() - 0.5) * 0.5;
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(new T.Vector3(Math.sin((i / 10) * 1.2) * lean * hgt * 0.2, (i / 10) * hgt, 0));
    const trunk = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.18, 8), texMat(boards('#5a4a38'), 1, 6, { roughness: 1, bumpScale: 0 }));
    trunk.castShadow = true;
    g.add(trunk);
    const top = pts[pts.length - 1];
    const frondT = texOf('frond', 256, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = '#2a3a1c';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, h / 2);
      c.lineTo(w, h / 2);
      c.stroke();
      for (let x = 6; x < w; x += 5) {
        const l = (h / 2) * Math.sin((x / w) * Math.PI) * 0.95;
        c.strokeStyle = 'rgba(52,72,34,0.95)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, h / 2);
        c.lineTo(x + 8, h / 2 - l);
        c.moveTo(x, h / 2);
        c.lineTo(x + 8, h / 2 + l);
        c.stroke();
      }
    });
    const fm = new T.MeshStandardMaterial({ map: frondT.map, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const fg = new T.PlaneGeometry(3.2, 0.8, 8, 1);
      const p = fg.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const u = (p.getX(k) + 1.6) / 3.2;
        p.setY(k, p.getY(k) - u * u * 1.6);
        p.setX(k, p.getX(k) + 1.6);
      }
      fg.computeVertexNormals();
      const f = new T.Mesh(fg, fm);
      f.position.copy(top);
      f.rotation.set(0.3 * (R() - 0.5), (i / 14) * TAU, 0.25 + R() * 0.2);
      f.castShadow = true;
      g.add(f);
    }
    return g;
  }
  function gardenWorld(info, V) {
    const cairo = V.special === 'cairo';
    const world = outdoorWorld(cairo ? 'desert' : 'day', { sunDir: [0.5, 0.55, 0.3], fog: cairo ? '#b8a888' : '#a8b0b8', fogD: cairo ? 0.0035 : 0.0025, hemi: 1.0, skyC: '#a8b4c4', groundC: '#4a4230' });
    world.sun([0.5, 0.7, 0.4], '#fff4e0', 2.6, { shadows: true, extent: 30 });
    const add = (m) => (world.scene.add(m), m);
    const ground = add(new T.Mesh(new T.PlaneGeometry(400, 400), texMat(grassTex(), 120, 120, { roughness: 1, bumpScale: 0, color: cairo ? '#b8b090' : '#ffffff' })));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    // the villa behind: white plaster, arched openings, a terrace
    const pl = texMat(plasterTex('#d8d0c0'), 6, 3, { roughness: 0.95, bumpScale: 0 });
    const vill = new T.Group();
    vill.add(boxM(24, 7, 10, pl, 0, 3.5, 0));
    const dark = mat({ color: '#18140f', roughness: 1 });
    const shutM = mat({ color: cairo ? '#3a4a3a' : '#2a4a5a', roughness: 0.8 });
    const frameM = mat({ color: '#e8e2d4', roughness: 0.7 });
    for (let i = 0; i < 6; i++) {
      const x = -10 + i * 4;
      for (const [y, h] of [[1.5, 2.6], [5.0, 1.8]]) {
        vill.add(boxM(1.6, h, 0.1, dark, x, y, 5.02));
        vill.add(boxM(1.8, 0.12, 0.2, frameM, x, y + h / 2 + 0.06, 5.08));
        vill.add(boxM(1.8, 0.1, 0.25, frameM, x, y - h / 2 - 0.05, 5.1));
        for (const sx of [-1, 1]) {
          const sh = boxM(0.82, h, 0.05, shutM, x + sx * 1.25, y, 5.12);
          sh.rotation.y = sx * 0.35;
          vill.add(sh);
        }
      }
    }
    vill.add(boxM(26, 0.4, 12, pl, 0, 7.2, 0));
    // terrace with a balustrade in front of the villa
    vill.add(boxM(24, 0.5, 3.2, pl, 0, 0.25, 6.6));
    const balM = mat({ color: '#d0c8b8', roughness: 0.9 });
    for (let k = 0; k < 48; k++) {
      const b = new T.Mesh(lathe([[0.06, 0], [0.09, 0.1], [0.05, 0.35], [0.08, 0.55], [0.06, 0.62]], 10), balM);
      b.position.set(-11.8 + k * 0.5, 0.5, 8.1);
      vill.add(b);
    }
    vill.add(boxM(24, 0.1, 0.22, balM, 0, 1.17, 8.1));
    // bougainvillea over the terrace corners
    for (const sx of [-1, 1])
      for (let k = 0; k < 40; k++) {
        const bl = new T.Mesh(new T.IcosahedronGeometry(0.28 + hh(k) * 0.3, 0), mat({ color: hh(k * 3) < 0.6 ? '#8a2a5a' : '#3a4a26', roughness: 1 }));
        bl.position.set(sx * (9 + hh(k * 5) * 3), 1.2 + hh(k * 7) * 4.5, 5.2 + hh(k * 11) * 0.6);
        vill.add(bl);
      }
    vill.position.set(0, 0, -16);
    add(vill);
    if (cairo) {
      const py = add(new T.Mesh(new T.ConeGeometry(160, 146, 4), texMat(plasterTex('#c8b48a'), 8, 8, { roughness: 1, bumpScale: 0 })));
      py.position.set(-220, 73 - 4, -620);
      py.rotation.y = Math.PI / 4 + 0.2;
      const py2 = add(new T.Mesh(new T.ConeGeometry(150, 140, 4), texMat(plasterTex('#c0ac84'), 8, 8, { roughness: 1, bumpScale: 0 })));
      py2.position.set(140, 70 - 4, -900);
      py2.rotation.y = Math.PI / 4 - 0.1;
    }
    for (let i = 0; i < 9; i++) {
      const pm = palmMesh(i * 7 + (cairo ? 3 : 1));
      pm.position.set(-22 + i * 5.5 + (hh(i) - 0.5) * 2, 0, -9 - hh(i * 3) * 8);
      add(pm);
    }
    // chairs in a row, photographers and officers standing
    const n = Math.max(3, info.chars.length);
    const ch = chairGeo(cairo ? 'armchair' : 'wood');
    const seats = [];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.05;
      const c = new T.Mesh(ch, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
      c.position.set(x, 0, -0.1);
      add(c);
      seats.push({ x, z: 0, heading: 0, pose: 'sit_lap' });
    }
    const press = [], staff = [];
    for (let k = 0; k < 9; k++) press.push({ x: -6.5 + k * 0.8 + (hh(k) - 0.5) * 0.4, z: 3.6 + (k % 2) * 0.6 + Math.abs(k - 4) * 0.25, heading: Math.PI + (hh(k * 3) - 0.5) * 0.4 + (k - 4) * 0.08, v: k % 2 });
    for (let k = 0; k < 10; k++) staff.push({ x: -4.5 + k * 1.0, z: -1.6 - (k % 2) * 0.5, heading: 0.1 * (hh(k) - 0.5), v: k % 2 });
    crowdAt(world, [DARK_SUIT, { tunic: '#3a3630', trousers: '#2a2824', boots: '#111', helmet: 'none', skin: '#c49a80', suit: true, coat: true }], press);
    crowdAt(world, [OFFICER_KHAKI, OFFICER_BLUE], staff);
    world.stage = { cast: seats };
    world.shots = [
      { P: [2.6, 1.5, 4.6], L: [-0.3, 0.95, -0.2], to: [2.2, 1.45, 4.2] },
      { P: [-4.8, 1.3, 2.6], L: [0.6, 0.9, -0.2], to: [-4.3, 1.3, 2.4] },
      { P: [4.2, 2.6, 6.4], L: [-1.2, 0.9, -0.6], to: [3.6, 2.4, 5.8] },
    ];
    return world;
  }

  // ---- Montoire station, evening of 24 October 1940: the handshake on the platform by Hitler's train
  function stationWorld(info, V) {
    const world = outdoorWorld('dusk', { sunDir: [-0.6, 0.06, -1], fog: '#2a2a30', fogD: 0.01, hemi: 0.6, skyC: '#5a5c6a', groundC: '#2a2420' });
    const add = (m) => (world.scene.add(m), m);
    const SP = NF.SPECIAL3D;
    const ground = add(new T.Mesh(new T.PlaneGeometry(400, 400), mat({ color: '#2a2622', roughness: 1 })));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    if (SP && SP.track) SP.track(world, -80, 80);
    // the special train standing at the platform, its windows lit
    if (SP && SP.coach) {
      for (let i = 0; i < 3; i++) {
        const c = SP.coach({ color: '#1e2226', len: 20 });
        c.position.set(-24 + i * 20.6, 0.35, 0);
        add(c);
        for (let k = 0; k < 8; k++) {
          const w = add(boxM(0.9, 0.7, 0.05, new T.MeshStandardMaterial({ color: '#2a2016', emissive: '#e8a050', emissiveIntensity: 0.35 }), -24 + i * 20.6 - 7.5 + k * 2.1, 2.5, 1.48, false));
          void w;
        }
      }
    }
    if (SP && SP.locomotive) {
      const lo = SP.locomotive({});
      lo.position.set(29, 0.35, 0);
      add(lo);
    }
    // the platform: stone edge, gravel, a small station building behind the camera
    const plat = add(boxM(90, 0.9, 14, texMat(concreteTex(), 30, 5, { roughness: 0.95, bumpScale: 0, color: '#9a968e' }), 0, 0.45, 9.2));
    plat.receiveShadow = true;
    const edge = add(boxM(90, 0.06, 0.35, mat({ color: '#c8c4bc', roughness: 0.9 }), 0, 0.92, 2.35));
    void edge;
    const stM = texMat(plasterTex('#8a8070'), 4, 2, { roughness: 1, bumpScale: 0 });
    const st = new T.Group();
    st.add(boxM(16, 5, 7, stM, 0, 2.5, 0));
    st.position.set(14, 0.9, 20);
    add(st);
    // platform lamps along the building side
    for (const x of [-14, -3, 8, 19]) {
      const pole = add(new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 4.2, 8), mat({ color: '#141414', roughness: 0.6 })));
      pole.position.set(x, 0.9 + 2.1, 8.9);
      const lamp = new T.PointLight('#ffc27a', 1, 0, 2);
      lamp.position.set(x, 0.9 + 4.0, 8.6);
      lamp.intensity = 30;
      add(lamp);
      const b = add(new T.Mesh(new T.SphereGeometry(0.12, 10, 8), new T.MeshBasicMaterial({ color: '#ffe2b0' })));
      b.position.copy(lamp.position);
    }
    // newsreel floodlight on the handshake
    const fl = new T.SpotLight('#fff0dc', 1, 0, 0.5, 0.8, 2);
    fl.position.set(4, 4.8, 11);
    fl.target.position.set(0, 1.8, 5.6);
    fl.intensity = 2.4 * fl.position.distanceToSquared(fl.target.position);
    fl.castShadow = true;
    fl.shadow.mapSize.set(1024, 1024);
    add(fl);
    add(fl.target);
    // the honour guard along the train side, officers on either side of the principals
    const guard = [];
    for (let k = 0; k < 22; k++) guard.push({ x: -14 + k * 1.1, y: 0.9, z: 3.1, heading: 0, v: 0 });
    W3.crowd(world, [{ army: 'de', pose: 'stand', t: 0.3, hat: 'de', hatCol: '#3e4238', rifle: true }], guard, { shadows: true });
    const staff = [];
    for (let k = 0; k < 8; k++) {
      const sx = k < 4 ? -1 : 1, j = k % 4;
      staff.push({ x: sx * (2.4 + j * 0.8), y: 0.9, z: 4.6 + (j % 2) * 0.7, heading: -sx * 1.25, v: k % 2 });
    }
    // officers in greatcoats and peaked caps, civilians in dark overcoats and hats
    W3.crowd(
      world,
      [
        { army: 'civ', pal: { tunic: '#4a4c44', trousers: '#44463e', boots: '#111', skin: '#c49a80', coat: true, belt: '#221810' }, pose: 'behind', t: 0.3, hat: 'peaked', hatCol: '#4a4c44' },
        { army: 'civ', pal: { tunic: '#26262a', trousers: '#202024', boots: '#111', skin: '#c49a80', coat: true, suit: true }, pose: 'stand', t: 0.6, hat: 'fedora', hatCol: '#1a1a1c' },
      ],
      staff,
      { shadows: true }
    );
    world.stage = { cast: [{ x: -0.36, y: 0.9, z: 5.6, heading: Math.PI / 2, pose: 'handshake' }, { x: 0.36, y: 0.9, z: 5.6, heading: -Math.PI / 2, pose: 'handshake' }, { x: 1.3, y: 0.9, z: 6.3, heading: -Math.PI / 2 - 0.5, pose: 'behind' }] };
    world.shots = [
      { P: [2.2, 2.4, 13.5], L: [0, 1.9, 5.4], to: [1.6, 2.35, 12.6] },
      { P: [-11, 3.2, 11.5], L: [0, 1.8, 5.2], to: [-10, 3.1, 11] },
      { P: [9.5, 4.2, 12], L: [-1, 1.6, 4.6], to: [8.6, 4.0, 11.5] },
    ];
    return world;
  }
  // ---- Nuremberg, Courtroom 600, 21 November 1945: Jackson opens for the prosecution
  function courtWorld(info, V) {
    const world = new W3.World({ fov: 40, hemi: 0.5 });
    world.camera.near = 0.05;
    world.camera.far = 200;
    world.scene.background = new T.Color('#050505');
    world.scene.fog = new T.FogExp2(new T.Color('#1a1814'), 0.02);
    world.hemi.color.set('#8a8478');
    world.hemi.groundColor.set('#2a2016');
    const add = (m) => (world.scene.add(m), m);
    const L = 22, D = 16, Hc = 8;
    const pt = panelTex({ wall: '#4a3622', kind: 'oak', bay: 1.4, Hc: 3.4, dado: 1.2 });
    const wallM = texMat(pt, 1, 1, { roughness: 0.5, bumpScale: 2 });
    const upM = texMat(plasterTex('#8a7e6a'), 3, 3, { roughness: 0.95, bumpScale: 0 });
    for (const [w, x, z, ry] of [[L, 0, -D / 2, 0], [D, -L / 2, 0, Math.PI / 2], [D, L / 2, 0, -Math.PI / 2], [L, 0, D / 2, Math.PI]]) {
      const lo = plane(w, 3.4, wallM, [1.4, 3.4]);
      lo.position.set(x, 1.7, z);
      lo.rotation.y = ry;
      add(lo);
      const up = plane(w, Hc - 3.4, upM, [3, 3]);
      up.position.set(x, 3.4 + (Hc - 3.4) / 2, z);
      up.rotation.y = ry;
      add(up);
    }
    const floor = add(new T.Mesh(new T.PlaneGeometry(L, D), texMat(boards('#4a3420'), L / 2.5, D / 2.5, { roughness: 0.55, bumpScale: 0 })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const ceil = add(new T.Mesh(new T.PlaneGeometry(L, D), mat({ color: '#3a342c', roughness: 1 })));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = Hc;
    // tall windows along the left wall, curtained green (drawn: the court sat under electric light)
    const curM = mat({ color: '#2a3a2a', roughness: 1, side: T.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const c = add(boxM(2.2, 4.4, 0.12, curM, 0, 0, 0));
      c.position.set(-L / 2 + 0.12, 5.5, -5 + i * 3.4);
      c.rotation.y = Math.PI / 2;
    }
    const wood = mat({ color: '#3a2616', roughness: 0.45 });
    // the dock along the left: two rows of benches, the white-helmeted guards behind
    add(boxM(1.0, 0.95, 10, wood, -L / 2 + 3.4, 0.48, -1));
    add(boxM(1.0, 0.3, 10, wood, -L / 2 + 1.9, 0.15, -1));
    add(boxM(1.0, 0.95, 10, wood, -L / 2 + 2.4, 0.78, -1));
    // the judges' bench on the right under the four flags
    add(boxM(1.4, 1.3, 11, wood, L / 2 - 2.6, 0.65, -1));
    add(boxM(1.6, 0.3, 12, wood, L / 2 - 2.2, 0.15, -1));
    const flg = ['su', 'uk', 'us', 'fr'];
    flg.forEach((nat, i) => {
      const c = mk(256, 170);
      try {
        NF.props.flagField(c.getContext('2d'), nat, 256, 170);
      } catch (e) {}
      const ft = new T.CanvasTexture(c);
      ft.colorSpace = T.SRGBColorSpace;
      const f = add(new T.Mesh(new T.PlaneGeometry(1.5, 1.0), new T.MeshStandardMaterial({ map: ft, roughness: 0.9, side: T.DoubleSide })));
      f.position.set(L / 2 - 0.1, 3.4, -5 + i * 2.6);
      f.rotation.y = -Math.PI / 2;
    });
    // counsel's tables in the well of the court, and the lectern
    for (let r = 0; r < 3; r++) add(boxM(1.2, 0.76, 7, wood, -2.5 + r * 1.9, 0.38, -1));
    add(boxM(0.7, 1.15, 0.5, wood, 2.2, 0.58, 2.6));
    // interpreters' glass booth at the far end
    const glass = new T.MeshStandardMaterial({ color: '#8a9aa0', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25 });
    add(boxM(5, 1.4, 1.6, wood, 0, 0.7, -D / 2 + 1.2));
    add(boxM(5, 1.2, 0.05, glass, 0, 2.0, -D / 2 + 1.99, false));
    // people: defendants in two rows, guards behind; the judges; lawyers; the press gallery
    const dockA = [], dockB = [], guards = [], judges = [], law = [];
    for (let k = 0; k < 11; k++) dockA.push({ x: -L / 2 + 3.0, z: -5.5 + k * 0.85, heading: Math.PI / 2, v: k % 2 });
    for (let k = 0; k < 10; k++) dockB.push({ x: -L / 2 + 2.0, y: 0.3, z: -5.1 + k * 0.85, heading: Math.PI / 2, v: k % 2 });
    for (let k = 0; k < 6; k++) guards.push({ x: -L / 2 + 0.9, y: 0.3, z: -5.2 + k * 1.8, heading: Math.PI / 2, v: 0 });
    for (let k = 0; k < 8; k++) judges.push({ x: L / 2 - 1.7, y: 0.3, z: -4.6 + k * 1.2, heading: -Math.PI / 2, v: k % 2 });
    for (let k = 0; k < 14; k++) law.push({ x: -3.1 + (k % 3) * 1.9, z: -4 + Math.floor(k / 3) * 1.4, heading: k % 3 === 2 ? -Math.PI / 2 : Math.PI / 2, v: k % 2 });
    const GREY = { tunic: '#4a4a44', trousers: '#44443e', boots: '#111', helmet: 'none', skin: '#c49a80', suit: true };
    crowdAt(world, [DARK_SUIT, GREY], dockA, 'sit_lap');
    crowdAt(world, [DARK_SUIT, { tunic: '#5a5a4c', trousers: '#4e4e44', boots: '#111', helmet: 'none', skin: '#c49a80', belt: '#221810' }], dockB, 'sit_lap');
    W3.crowd(world, [{ army: 'civ', pal: { tunic: '#6a6450', trousers: '#6a6450', boots: '#111', skin: '#c49a80', belt: '#e8e4dc' }, pose: 'stand', t: 0.3, hat: 'us', hatCol: '#e8e6e0' }], guards, { shadows: true });
    crowdAt(world, [{ tunic: '#141414', trousers: '#141414', boots: '#111', helmet: 'none', skin: '#c49a80' }, OFFICER_KHAKI], judges, 'sit_lap');
    crowdAt(world, [DARK_SUIT, GREY], law, 'sit_lap');
    // light: the famous flat, even floodlight of the filmed trial, from fixtures in the ceiling
    for (let i = 0; i < 6; i++) {
      const x = -L * 0.35 + (i % 3) * L * 0.35, z = i < 3 ? -3 : 3;
      const p = new T.SpotLight('#f4ecdc', 1, 0, 0.9, 0.7, 2);
      p.position.set(x, Hc - 0.2, z);
      p.target.position.set(x, 0, z);
      p.intensity = 4.5 * Math.pow(Hc - 0.2, 2);
      if (i === 1) {
        p.castShadow = true;
        p.shadow.mapSize.set(1024, 1024);
      }
      add(p);
      add(p.target);
      const fx = add(boxM(1.6, 0.12, 0.8, new T.MeshBasicMaterial({ color: '#fff6e0' }), x, Hc - 0.08, z, false));
      void fx;
    }
    world.stage = { cast: [{ x: 2.2, z: 3.1, heading: Math.PI, pose: 'gesture' }, { x: -L / 2 + 3.0, z: -5.5, heading: Math.PI / 2, pose: 'sit_lap' }, { x: -L / 2 + 3.0, z: -4.65, heading: Math.PI / 2, pose: 'sit_lap' }, { x: -L / 2 + 3.0, z: -3.8, heading: Math.PI / 2, pose: 'sit_lap' }, { x: -L / 2 + 3.0, z: -2.95, heading: Math.PI / 2, pose: 'sit_lap' }] };
    world.shots = [
      { P: [6.5, 3.4, 7.2], L: [-6, 1.0, -2], to: [5.5, 3.2, 6.6] },
      { P: [-2.5, 1.6, 6.8], L: [2.2, 1.5, 2.6], to: [-2.0, 1.6, 6.4] },
      { P: [-5, 2.2, 5.5], L: [-9, 1.1, -3], to: [-4.6, 2.1, 5.0] },
    ];
    return world;
  }
  // ---- Chicago Pile-1 under the west stands of Stagg Field, 2 December 1942, 15:25
  function pileWorld(info, V) {
    const world = new W3.World({ fov: 42, hemi: 0.3 });
    world.camera.near = 0.05;
    world.camera.far = 200;
    world.scene.background = new T.Color('#040404');
    world.scene.fog = new T.FogExp2(new T.Color('#0e0c0a'), 0.03);
    world.hemi.color.set('#6a6860');
    world.hemi.groundColor.set('#1a1612');
    const add = (m) => (world.scene.add(m), m);
    const L = 18, D = 9, Hc = 8;
    const brick = texOf('brickwall', 512, 512, (g, w, h, R) => {
      g.fillStyle = '#3a2a22';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16)
        for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) {
          const v = 0.8 + R() * 0.35;
          g.fillStyle = `rgb(${Math.round(110 * v)},${Math.round(66 * v)},${Math.round(50 * v)})`;
          g.fillRect(x + 1, y + 1, 30, 14);
        }
      blotch(g, w, h, R, 30, 'rgba(0,0,0,0.2)', 30, 120);
    });
    const bm = texMat(brick, 1, 1, { roughness: 0.95, bumpScale: 0 });
    for (const [w, x, z, ry] of [[L, 0, -D / 2, 0], [D, -L / 2, 0, Math.PI / 2], [D, L / 2, 0, -Math.PI / 2]]) {
      const m = plane(w, Hc, bm, [2.2, 2.2]);
      m.position.set(x, Hc / 2, z);
      m.rotation.y = ry;
      add(m);
    }
    const floor = add(new T.Mesh(new T.PlaneGeometry(L, D), texMat(boards('#5a4630'), L / 2.5, D / 2.5, { roughness: 0.7, bumpScale: 0 })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    // the pile: about 45,000 graphite blocks, a flattened ellipsoid about 7.5 m wide and 6 m high,
    // on a square timber frame
    const blocks = texOf('graphite', 512, 128, (g, w, h, R) => {
      g.fillStyle = '#0c0c0e';
      g.fillRect(0, 0, w, h);
      // block ends 10 x 10 cm and sides 42 cm long, alternating by course
      for (let y = 0; y < h; y += 32)
        for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) {
          const v = 72 + R() * 30;
          g.fillStyle = `rgb(${v},${v},${v + 4})`;
          g.fillRect(x + 2, y + 2, 60, 28);
          g.fillStyle = 'rgba(255,255,255,0.06)';
          g.fillRect(x + 2, y + 2, 60, 3);
        }
    });
    const graphite = new T.MeshStandardMaterial({ map: blocks.map, color: '#c8c8d0', roughness: 0.45, metalness: 0.4 });
    const cx = 0, cz = -1.2, a = 3.8, b = 3.05;
    const nL = 30;
    for (let k = 0; k < nL; k++) {
      const y0 = (k / nL) * 2 * b, y1 = ((k + 1) / nL) * 2 * b;
      const ym = (y0 + y1) / 2 - b;
      const rr = a * Math.sqrt(Math.max(0, 1 - (ym * ym) / (b * b)));
      if (rr < 0.3) continue;
      const lg = new T.CylinderGeometry(rr, rr, y1 - y0, 40, 1, false);
      const mt = graphite.clone();
      mt.map = blocks.map.clone();
      mt.map.repeat.set(Math.max(2, Math.round((TAU * rr) / 1.6)), 1);
      mt.map.needsUpdate = true;
      const layer = add(new T.Mesh(lg, mt));
      layer.position.set(cx, (y0 + y1) / 2, cz);
      layer.castShadow = layer.receiveShadow = true;
    }
    // the square balloon-cloth envelope drawn up above the pile
    const cloth = new T.Mesh(new T.BoxGeometry(8.4, 0.02, 8.4, 8, 1, 8), mat({ color: '#4a4236', roughness: 1 }));
    cloth.position.set(cx, 6.6, cz);
    add(cloth);
    const timber = mat({ color: '#6a5034', roughness: 0.9 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(boxM(0.2, 6.4, 0.2, timber, cx + sx * 3.9, 3.2, cz + sz * 3.9));
    for (const y of [2, 4.2, 6.3]) {
      add(boxM(8, 0.15, 0.15, timber, cx, y, cz + 3.9));
      add(boxM(8, 0.15, 0.15, timber, cx, y, cz - 3.9));
    }
    // the control rod sticking out at the front, and the balcony where the physicists watched
    const rod = add(new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 4.5, 8), mat({ color: '#8a8a88', metalness: 0.8, roughness: 0.3 })));
    rod.rotation.z = Math.PI / 2;
    rod.position.set(cx + 4.8, 2.2, cz + 1.0);
    add(boxM(L * 0.6, 0.2, 2.4, timber, 2, 3.4, D / 2 - 1.2));
    add(boxM(L * 0.6, 1.0, 0.08, timber, 2, 3.9, D / 2 - 2.4));
    // counters and a pen recorder on the balcony
    add(boxM(1.2, 0.8, 0.5, mat({ color: '#2a2a2a', roughness: 0.5, metalness: 0.3 }), 4.5, 3.9, D / 2 - 0.9));
    const watchers = [];
    for (let k = 0; k < 12; k++) watchers.push({ x: -3 + k * 0.8, y: 3.5, z: D / 2 - 1.3 + (k % 2) * 0.5, heading: Math.PI + (hh(k) - 0.5) * 0.4, v: k % 2 });
    crowdAt(world, [DARK_SUIT, { tunic: '#8a8474', trousers: '#3a3632', boots: '#111', helmet: 'none', skin: '#c49a80' }], watchers);
    // light: bare bulbs on long leads, the pile a black mass between them
    for (const [x, z] of [[-5, 0], [5, 0], [0, 2.5]]) {
      const p = new T.PointLight('#f0dcb0', 1, 0, 2);
      p.position.set(x, 6.8, z);
      p.intensity = 3 * Math.pow(6, 2);
      add(p);
      const bulb = add(new T.Mesh(new T.SphereGeometry(0.08, 10, 8), new T.MeshBasicMaterial({ color: '#fff4dc' })));
      bulb.position.copy(p.position);
    }
    const kl = new T.SpotLight('#ffe8c0', 1, 0, 0.8, 0.6, 2);
    kl.position.set(6, 7.5, 5);
    kl.target.position.set(0, 2.5, -1);
    kl.intensity = 2.5 * 100;
    kl.castShadow = true;
    add(kl);
    add(kl.target);
    world.stage = { cast: [{ x: 3.4, y: 3.5, z: D / 2 - 1.6, heading: Math.PI + 0.35, pose: 'point' }, { x: 2.4, y: 3.5, z: D / 2 - 1.4, heading: Math.PI + 0.2, pose: 'behind' }] };
    world.shots = [
      { P: [7.5, 1.7, 3.8], L: [-0.5, 3.0, -1.2], to: [6.8, 1.8, 3.4] },
      { P: [-7.2, 5.4, -2.2], L: [2.5, 3.9, 3.8], to: [-6.6, 5.2, -1.8] },
      { P: [0.5, 5.8, 3.6], L: [0, 2.2, -1.2], to: [0.2, 5.5, 3.4] },
    ];
    return world;
  }

  // ---- the Grand National Assembly, Ankara (the second assembly building, in use 1924–1960)
  function assemblyWorld(info, V) {
    const world = new W3.World({ fov: 40, hemi: 0.5 });
    world.camera.near = 0.05;
    world.camera.far = 300;
    world.scene.background = new T.Color('#050505');
    world.scene.fog = new T.FogExp2(new T.Color('#1a1712'), 0.016);
    world.hemi.color.set('#9a927e');
    world.hemi.groundColor.set('#2a1e14');
    const add = (m) => (world.scene.add(m), m);
    const L = 26, D = 22, Hc = 9;
    const Vr = Object.assign({}, STYLE.hall, { L, D, Hc, wall: '#5a4028', kind: 'oak', upper: 'plaster', upperCol: '#a89c84', dado: 2.2, floor: 'boards', floorTone: '#3a2a1a', rug: null, windows: { wall: 'left', n: 4, w: 1.8, h: 3.4, sill: 4.6, frame: '#d8d2c4', curtain: '#5a1414' }, night: false, decor: [], flags: [] });
    const room = buildRoom(world, Vr, info.seed);
    // wooden coffered ceiling
    const cm = mat({ color: '#4a3220', roughness: 0.7 });
    for (let x = -L / 2 + 2; x < L / 2; x += 2.6) add(boxM(0.3, 0.5, D, cm, x, Hc - 0.25, 0, false));
    for (let z = -D / 2 + 2; z < D / 2; z += 2.6) add(boxM(L, 0.5, 0.3, cm, 0, Hc - 0.25, z, false));
    // the public gallery round three sides, on slender columns
    const gm = mat({ color: '#3a2616', roughness: 0.55 });
    const colM = mat({ color: '#c8bca4', roughness: 0.6 });
    for (const [w, d, x, z] of [[L, 2.6, 0, D / 2 - 1.3], [2.6, D - 2.6, -L / 2 + 1.3, 0.8], [2.6, D - 2.6, L / 2 - 1.3, 0.8]]) {
      add(boxM(w, 0.35, d, gm, x, 3.8, z));
      // balustrade
      const bz = d > w ? 0 : z - 1.3, bx = d > w ? (x < 0 ? x + 1.3 : x - 1.3) : 0;
      add(boxM(d > w ? 0.12 : w, 0.95, d > w ? d : 0.12, gm, d > w ? bx : x, 4.45, d > w ? z : bz));
    }
    for (let i = 0; i < 8; i++) {
      const x = -L / 2 + 2.6 + i * ((L - 5.2) / 7);
      add(W3.cyl(0.14, 0.16, 3.6, colM, 12)).position.set(x, 1.8, D / 2 - 2.6);
    }
    // spectators in the galleries
    const gal = [];
    for (let k = 0; k < 26; k++) gal.push({ x: -L / 2 + 2 + k * 0.85, y: 3.97, z: D / 2 - 1.0 - (k % 2) * 0.5, heading: Math.PI, v: k % 2 });
    for (let k = 0; k < 16; k++) gal.push({ x: -L / 2 + 1.0 + (k % 2) * 0.5, y: 3.97, z: -6 + k * 0.9, heading: Math.PI / 2, v: k % 2 });
    for (let k = 0; k < 16; k++) gal.push({ x: L / 2 - 1.0 - (k % 2) * 0.5, y: 3.97, z: -6 + k * 0.9, heading: -Math.PI / 2, v: k % 2 });
    crowdAt(world, [DARK_SUIT, { tunic: '#3a3630', trousers: '#2a2824', boots: '#111', helmet: 'none', skin: '#c49a80', suit: true }], gal);
    // the presidium dais, the President's desk and the speakers' rostrum
    const wood = mat({ color: '#4a2e18', roughness: 0.45 });
    const pz = -D / 2 + 2.2;
    add(boxM(10, 1.1, 3.4, wood, 0, 0.55, pz));
    add(boxM(7, 1.0, 1.0, wood, 0, 1.6, pz + 0.3));
    add(boxM(2.0, 1.25, 0.9, wood, 0, 0.62, pz + 2.6));
    const trim = gold();
    add(boxM(2.05, 0.06, 0.95, trim, 0, 1.26, pz + 2.6));
    // the flag and a portrait above the presidium
    const c = mk(512, 340);
    try {
      NF.props.flagField(c.getContext('2d'), 'tr', 512, 340);
    } catch (e) {}
    const ft = new T.CanvasTexture(c);
    ft.colorSpace = T.SRGBColorSpace;
    const fg = new T.PlaneGeometry(4.2, 2.8, 16, 4);
    const fp = fg.attributes.position;
    for (let k = 0; k < fp.count; k++) fp.setZ(k, Math.sin(fp.getX(k) * 3.2) * 0.06);
    fg.computeVertexNormals();
    const flag = add(new T.Mesh(fg, new T.MeshStandardMaterial({ map: ft, roughness: 0.9, side: T.DoubleSide })));
    flag.position.set(-3.4, 4.2, -D / 2 + 0.12);
    framed(world, paintingTex('portrait', 77), 1.5, 1.9, 2.6, 4.4, -D / 2 + 0.06, 0);
    // the deputies' desks in curved rows facing the rostrum, and the deputies
    const deskM = new T.MeshStandardMaterial({ color: '#3a2414', roughness: 0.5 });
    const rows = 7, deskList = [], seatList = [];
    const cz = pz + 2.6;
    for (let r = 0; r < rows; r++) {
      const rad = 5.2 + r * 1.45;
      const n = Math.round((rad * 2.1) / 0.72);
      for (let k = 0; k < n; k++) {
        const a = -1.05 + (k / (n - 1)) * 2.1;
        const x = Math.sin(a) * rad, z = cz + Math.cos(a) * rad;
        if (z > D / 2 - 3) continue;
        deskList.push([x, z, a]);
        if (hh(r * 31 + k) < 0.82) seatList.push({ x: x + Math.sin(a) * 0.55, z: z + Math.cos(a) * 0.55, heading: a + Math.PI, v: (r + k) % 2 });
      }
    }
    const deskG = new T.BoxGeometry(0.7, 0.78, 0.45);
    deskG.translate(0, 0.39, 0);
    const desks = new T.InstancedMesh(deskG, deskM, deskList.length);
    deskList.forEach(([x, z, a], i) => desks.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, 0, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), new T.Vector3(1, 1, 1))));
    desks.castShadow = desks.receiveShadow = true;
    add(desks);
    crowdAt(world, [DARK_SUIT, { tunic: '#2e2c2a', trousers: '#262422', boots: '#111', helmet: 'none', skin: '#b88a6c', suit: true }], seatList, 'sit');
    // light: chandeliers and the high windows
    for (const x of [-7, 0, 7]) {
      chandelier(world, x, Hc - 2.2, 1, 1.4, '#ffd8a0', false);
      const p = new T.PointLight('#ffd8a0', 1, 0, 2);
      p.position.set(x, Hc - 2.2, 1);
      p.intensity = 1.6 * Math.pow(Hc - 2.2, 2);
      add(p);
    }
    const key = new T.SpotLight('#f0e4cc', 1, 0, 0.6, 0.7, 2);
    key.position.set(0, Hc - 0.5, cz + 5);
    key.target.position.set(0, 1.4, cz);
    key.intensity = 3 * key.position.distanceToSquared(key.target.position);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    add(key);
    add(key.target);
    const sun = new T.DirectionalLight('#dfe6f0', 0.9);
    sun.position.set(-30, 25, 6);
    add(sun);
    world.hemi.intensity = 0.7;
    world.stage = { cast: [{ x: 0, z: cz + 0.85, heading: Math.PI, pose: 'gesture' }, { x: -1.6, y: 1.1, z: pz, heading: 0, pose: 'sit' }] };
    world.shots = [
      { P: [2.5, 3.2, D / 2 - 3.2], L: [0, 1.6, cz - 1], to: [1.8, 3.0, D / 2 - 3.6] },
      { P: [-8.5, 2.2, 1.5], L: [0, 1.6, cz], to: [-7.8, 2.1, 1.2] },
      { P: [0.6, 1.9, cz + 4.2], L: [0, 1.7, cz], to: [0.3, 1.85, cz + 3.6] },
    ];
    void room;
    return world;
  }
  // ---- the opera house of the Grand Casino, Vichy, 10 July 1940
  function theatreWorld(info, V) {
    const world = new W3.World({ fov: 42, hemi: 0.4 });
    world.camera.near = 0.05;
    world.camera.far = 300;
    world.scene.background = new T.Color('#050303');
    world.scene.fog = new T.FogExp2(new T.Color('#1c120e'), 0.018);
    world.hemi.color.set('#8a6a5a');
    world.hemi.groundColor.set('#2a1410');
    const add = (m) => (world.scene.add(m), m);
    const W2 = 20, Dd = 26, Hc = 14;
    const redM = texMat(feltTex('#5a1612'), 6, 6, { roughness: 1, bumpScale: 0 });
    const giltM = gold();
    const creamM = mat({ color: '#c8b890', roughness: 0.6 });
    // the auditorium shell: horseshoe walls, dark red with cream and gold
    const shell = new T.Mesh(new T.CylinderGeometry(W2 / 2, W2 / 2, Hc, 48, 1, true, -Math.PI / 2, Math.PI), redM);
    shell.material.side = T.BackSide;
    shell.position.set(0, Hc / 2, 2);
    add(shell);
    add(boxM(W2, Hc, 0.4, redM, 0, Hc / 2, -8));
    const floor = add(new T.Mesh(new T.PlaneGeometry(W2 + 4, Dd), texMat(feltTex('#3a100c'), 8, 10, { roughness: 1, bumpScale: 0 })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const ceil = add(new T.Mesh(new T.CircleGeometry(W2 / 2, 48), mat({ color: '#6a5a40', roughness: 0.8, side: T.DoubleSide })));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, Hc, 2);
    // two tiers of balconies following the horseshoe, gilded fronts
    for (const [y, r] of [[3.6, W2 / 2 - 1.6], [7.2, W2 / 2 - 1.3]]) {
      const front = add(new T.Mesh(new T.CylinderGeometry(r, r, 1.1, 48, 1, true, -Math.PI / 2 - 0.2, Math.PI + 0.4), creamM));
      front.material.side = T.DoubleSide;
      front.position.set(0, y + 0.55, 2);
      const rail = add(new T.Mesh(new T.TorusGeometry(r, 0.06, 6, 64, Math.PI + 0.4), giltM));
      rail.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.2);
      rail.position.set(0, y + 1.12, 2);
      const deck = add(new T.Mesh(new T.RingGeometry(r, W2 / 2, 48, 1, -0.2 - Math.PI, Math.PI + 0.4), mat({ color: '#2a0e0a', roughness: 1, side: T.DoubleSide })));
      deck.rotation.x = -Math.PI / 2;
      deck.position.set(0, y, 2);
      // people in the boxes
      const box = [];
      for (let k = 0; k < 30; k++) {
        const a = -Math.PI / 2 - 0.1 + (k / 29) * (Math.PI + 0.2);
        box.push({ x: Math.sin(a) * (r + 0.6), y, z: 2 + Math.cos(a) * (r + 0.6), heading: a + Math.PI, v: k % 2 });
      }
      crowdAt(world, [DARK_SUIT, { tunic: '#2e2c2a', trousers: '#262422', boots: '#111', helmet: 'none', skin: '#c49a80', suit: true }], box);
    }
    // the stage: proscenium arch, curtains drawn, the presiding table
    const stageZ = -8;
    add(boxM(W2, 1.2, 7, mat({ color: '#2a1a10', roughness: 0.6 }), 0, 0.6, stageZ + 3.5 - 7));
    const archM = giltM;
    add(boxM(1.2, 10, 1.2, archM, -W2 / 2 + 2.5, 5, stageZ + 0.6));
    add(boxM(1.2, 10, 1.2, archM, W2 / 2 - 2.5, 5, stageZ + 0.6));
    add(boxM(W2 - 3.8, 1.6, 1.2, archM, 0, 10.2, stageZ + 0.6));
    const curM = mat({ color: '#6a1410', roughness: 0.95, side: T.DoubleSide });
    for (const sx of [-1, 1]) {
      const g = new T.PlaneGeometry(3.2, 9.4, 24, 6);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 6) * 0.18);
      g.computeVertexNormals();
      const cu = add(new T.Mesh(g, curM));
      cu.position.set(sx * (W2 / 2 - 4.6), 5.9, stageZ + 0.2);
    }
    const tbl = add(boxM(6, 0.8, 1.2, texMat(feltTex('#1f3a24'), 3, 1, { roughness: 1, bumpScale: 0 }), 0, 1.2 + 0.4, stageZ - 1.5));
    void tbl;
    const tri = add(boxM(1.3, 1.15, 0.7, mat({ color: '#3a2414', roughness: 0.5 }), 3.8, 1.2 + 0.58, stageZ - 0.2));
    void tri;
    // the stalls: rows of red plush seats, deputies and senators
    const seatG = new T.BoxGeometry(0.55, 0.9, 0.5);
    seatG.translate(0, 0.45, 0);
    const seats = [], people = [];
    for (let r = 0; r < 16; r++) {
      const z = stageZ + 3 + r * 0.95;
      const n = Math.round((W2 - 4 - Math.max(0, r - 10) * 0.8) / 0.62);
      for (let k = 0; k < n; k++) {
        const x = -(n - 1) * 0.31 + k * 0.62;
        if (Math.abs(x) < 0.6) continue; // centre aisle
        seats.push([x, z]);
        if (hh(r * 19 + k) < 0.75) people.push({ x, z: z - 0.1, heading: Math.PI, v: (r + k) % 2 });
      }
    }
    const si = new T.InstancedMesh(seatG, mat({ color: '#6a1814', roughness: 0.95 }), seats.length);
    seats.forEach(([x, z], i) => si.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0, z)));
    si.receiveShadow = true;
    add(si);
    crowdAt(world, [DARK_SUIT, { tunic: '#3a3834', trousers: '#2e2c28', boots: '#111', helmet: 'none', skin: '#b88a6c', suit: true }], people, 'sit_lap');
    // light: the great chandelier, footlights and stage floods
    chandelier(world, 0, Hc - 3, 4, 2.2, '#ffd8a0', true);
    const cl = new T.PointLight('#ffd8a0', 1, 0, 2);
    cl.position.set(0, Hc - 3, 4);
    cl.intensity = 1.4 * Math.pow(Hc - 3, 2);
    add(cl);
    const st = new T.SpotLight('#fff0d8', 1, 0, 0.55, 0.6, 2);
    st.position.set(0, 12, 6);
    st.target.position.set(0, 1.6, stageZ - 1.2);
    st.intensity = 3.5 * st.position.distanceToSquared(st.target.position);
    st.castShadow = true;
    st.shadow.mapSize.set(1024, 1024);
    add(st);
    add(st.target);
    for (let k = 0; k < 7; k++) {
      const f = new T.PointLight('#ffc27a', 1.2, 0, 2);
      f.position.set(-6 + k * 2, 1.35, stageZ + 0.4);
      add(f);
    }
    world.stage = { cast: [{ x: 3.8, y: 1.2, z: stageZ + 0.3, heading: 0, pose: 'gesture' }, { x: -0.8, y: 1.2, z: stageZ - 2.3, heading: 0, pose: 'sit' }] };
    world.shots = [
      { P: [2.5, 4.2, 10], L: [0, 2.2, stageZ - 1], to: [1.8, 4.0, 9] },
      { P: [-7.5, 8.0, 5], L: [1, 1.8, stageZ], to: [-7.0, 7.8, 4.4] },
      { P: [5.5, 2.0, stageZ + 6], L: [1.5, 2.2, stageZ - 0.5], to: [5.0, 2.0, stageZ + 5.4] },
    ];
    return world;
  }
  // ---- the Hall of Mirrors, Versailles, 28 June 1919, 15:12
  function mirrorsWorld(info, V) {
    const world = new W3.World({ fov: 40, hemi: 0.6 });
    world.camera.near = 0.05;
    world.camera.far = 400;
    world.scene.background = new T.Color('#0a0806');
    world.scene.fog = new T.FogExp2(new T.Color('#3a3226'), 0.012);
    world.hemi.color.set('#c8b89a');
    world.hemi.groundColor.set('#3a2a1a');
    const add = (m) => (world.scene.add(m), m);
    const Lg = 64, Dg = 10.5, Hw = 8.4, Hv = 12.3;
    const n = 15, bay = Lg / n;
    // parquet
    const floor = add(new T.Mesh(new T.PlaneGeometry(Lg, Dg), texMat(herringbone('#7a5634'), Lg / 2, Dg / 2, { roughness: 0.4, bumpScale: 0.5, envMapIntensity: 1.2 })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const marbleM = texMat(marble('#7a3a2a', 'rgba(220,200,170,0.5)'), 1, 3, { roughness: 0.2, bumpScale: 0 });
    const paleM = texMat(marble('#d8ccb0', 'rgba(120,100,70,0.5)'), 2, 2, { roughness: 0.3, bumpScale: 0 });
    const giltM = gold();
    // old mirror glass: silvery, catching the light of the windows opposite
    const mirrorM = new T.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.04, metalness: 1, envMapIntensity: 2.2, emissive: '#5a5448', emissiveIntensity: 0.55 });
    const outT = outsideTex('day-sun-park');
    // the two long walls: 15 arched bays each; windows on the garden side (z = -Dg/2), mirrors opposite
    for (const side of [-1, 1]) {
      const z = side * (Dg / 2);
      for (let i = 0; i < n; i++) {
        const x = -Lg / 2 + (i + 0.5) * bay;
        // pilaster pair between bays
        const px = x - bay / 2;
        add(boxM(0.7, Hw, 0.3, marbleM, px, Hw / 2, z - side * 0.15));
        add(boxM(0.85, 0.5, 0.4, giltM, px, Hw - 0.25, z - side * 0.2));
        // the arched opening: a window (garden side) or a mirror arcade
        const ow = bay - 1.3, oh = 6.4;
        const shape = new T.Shape();
        shape.moveTo(-ow / 2, 0);
        shape.lineTo(ow / 2, 0);
        shape.lineTo(ow / 2, oh - ow / 2);
        shape.absarc(0, oh - ow / 2, ow / 2, 0, Math.PI, false);
        shape.lineTo(-ow / 2, 0);
        const og = new T.ShapeGeometry(shape, 24);
        if (side < 0) {
          const bd = add(new T.Mesh(og, new T.MeshBasicMaterial({ map: outT.map, color: '#fff4e0', fog: false })));
          bd.position.set(x, 0.5, z - 0.02);
          // glazing bars
          for (let k = 1; k < 4; k++) add(boxM(0.05, oh, 0.05, giltM, x - ow / 2 + (k * ow) / 4, 0.5 + oh / 2, z + 0.02, false));
          for (let k = 1; k < 7; k++) add(boxM(ow, 0.05, 0.05, giltM, x, 0.5 + (k * oh) / 7, z + 0.02, false));
        } else {
          const mr = add(new T.Mesh(og, mirrorM));
          mr.position.set(x, 0.5, z - 0.02);
          mr.rotation.y = Math.PI;
          for (let k = 1; k < 3; k++) add(boxM(0.06, oh, 0.04, giltM, x - ow / 2 + (k * ow) / 3, 0.5 + oh / 2, z - 0.05, false));
          for (let k = 1; k < 7; k++) add(boxM(ow, 0.06, 0.04, giltM, x, 0.5 + (k * oh) / 7, z - 0.05, false));
        }
        // wall panel above and between (pale marble)
        add(boxM(bay, Hw - 7.0, 0.2, paleM, x, 7.0 + (Hw - 7.0) / 2, z + side * 0.05));
      }
      add(boxM(Lg, 0.5, 0.25, paleM, 0, 0.25, z - side * 0.1));
      // cornice
      add(boxM(Lg, 0.6, 0.8, giltM, 0, Hw + 0.3, z - side * 0.35, false));
    }
    // painted barrel vault
    const vaultT = texOf('vault', 1024, 256, (g, w, h, R) => {
      g.fillStyle = '#6a5436';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const x = (i * w) / 12;
        g.fillStyle = 'rgba(214,176,90,0.8)';
        g.fillRect(x, 0, 6, h);
        const gr = g.createLinearGradient(x, 0, x + w / 12, h);
        gr.addColorStop(0, 'rgba(160,120,80,0.6)');
        gr.addColorStop(0.5, 'rgba(90,110,130,0.5)');
        gr.addColorStop(1, 'rgba(140,90,60,0.6)');
        g.fillStyle = gr;
        g.fillRect(x + 14, 16, w / 12 - 28, h - 32);
      }
      blotch(g, w, h, R, 60, 'rgba(255,230,190,0.12)', 10, 40);
    });
    const vault = add(new T.Mesh(new T.CylinderGeometry(Dg / 2, Dg / 2, Lg, 32, 1, true, Math.PI / 2, Math.PI), new T.MeshStandardMaterial({ map: vaultT.map, roughness: 0.8, side: T.BackSide, emissive: '#ffffff', emissiveMap: vaultT.map, emissiveIntensity: 0.35 })));
    vault.rotation.z = Math.PI / 2;
    vault.scale.set(1, 1, (Hv - Hw) / (Dg / 2));
    vault.position.set(0, Hw + 0.6, 0);
    // the end walls: arches opening onto the sunlit Salon de la Guerre and Salon de la Paix
    for (const ex of [-1, 1]) {
      const x = ex * (Lg / 2);
      add(boxM(0.4, Hw, Dg, paleM, x, Hw / 2, 0));
      const arch = new T.Shape();
      arch.moveTo(-2.2, 0);
      arch.lineTo(2.2, 0);
      arch.lineTo(2.2, 5.2);
      arch.absarc(0, 5.2, 2.2, 0, Math.PI, false);
      arch.lineTo(-2.2, 0);
      const glow = add(new T.Mesh(new T.ShapeGeometry(arch, 24), new T.MeshBasicMaterial({ color: '#f4e2c0', fog: false })));
      glow.position.set(x - ex * 0.22, 0.02, 0);
      glow.rotation.y = -ex * Math.PI / 2;
      const gl = new T.PointLight('#ffe6c0', 1, 0, 2);
      gl.position.set(x - ex * 2.5, 3.5, 0);
      gl.intensity = 60;
      add(gl);
    }
    // crystal chandeliers down the gallery
    for (let i = 0; i < 7; i++) chandelier(world, -Lg / 2 + 5 + i * ((Lg - 10) / 6), Hw - 1.2, 0, 1.3, '#ffe0b0', false);
    // the table (a green baize horseshoe) and the assembly around it
    const tm = clothMat('baize');
    add(boxM(9, 0.8, 1.4, tm, 0, 0.4, -1.6));
    add(boxM(1.4, 0.8, 5, tm, -3.8, 0.4, 1.0));
    add(boxM(1.4, 0.8, 5, tm, 3.8, 0.4, 1.0));
    add(boxM(1.2, 0.78, 0.7, mat({ color: '#3a2414', roughness: 0.45 }), 0, 0.39, 1.6)); // the signing table
    const docM = new T.MeshStandardMaterial({ map: paperTex(1).map, roughness: 0.8 });
    add(new T.Mesh(new T.BoxGeometry(0.4, 0.02, 0.55), docM)).position.set(0, 0.8, 1.6);
    const seated = [], standing = [];
    for (let k = 0; k < 14; k++) seated.push({ x: -4.2 + k * 0.65, z: -2.6, heading: 0, v: k % 2 });
    for (let k = 0; k < 7; k++) {
      seated.push({ x: -4.9, z: -0.8 + k * 0.62, heading: Math.PI / 2, v: k % 2 });
      seated.push({ x: 4.9, z: -0.8 + k * 0.62, heading: -Math.PI / 2, v: (k + 1) % 2 });
    }
    for (let k = 0; k < 90; k++) {
      const x = -26 + (k % 45) * 1.1 + (hh(k) - 0.5) * 0.5, z = k < 45 ? -4.2 - hh(k * 3) * 0.6 : 3.6 + hh(k * 5) * 0.8;
      if (Math.abs(x) < 6.5) continue;
      standing.push({ x, z, heading: z < 0 ? 0.2 * (hh(k) - 0.5) + (x < 0 ? 0.6 : -0.6) : Math.PI + (x < 0 ? -0.6 : 0.6), v: k % 2 });
    }
    const UNI = { tunic: '#3a3c3a', trousers: '#2e302e', boots: '#111', helmet: 'none', skin: '#c49a80', belt: '#1a1410' };
    crowdAt(world, [DARK_SUIT, { tunic: '#1a1a1c', trousers: '#1a1a1c', boots: '#0e0e0e', helmet: 'none', skin: '#c49a80', suit: true, tieCol: '#0a0a0c' }], seated, 'sit');
    crowdAt(world, [DARK_SUIT, UNI], standing);
    // light: the afternoon sun through the garden windows, and the chandeliers
    const sun = new T.DirectionalLight('#fff0d8', 2.2);
    sun.position.set(12, 22, -30);
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 20, bottom: -20, near: 5, far: 90 });
    add(sun);
    add(sun.target);
    for (let i = 0; i < 5; i++) {
      const p = new T.SpotLight('#f4ead6', 1, 0, 1.0, 1, 2);
      p.position.set(-20 + i * 10, 5, -Dg / 2 - 3);
      p.target.position.set(-20 + i * 10, 0.5, 0);
      p.intensity = 2.2 * 50;
      add(p);
      add(p.target);
    }
    world.hemi.intensity = 1.1;
    world.hemi.groundColor.set('#6a5236');
    world.stage = { cast: [{ x: 0, z: -2.6, heading: 0, pose: 'sit' }, { x: 0.8, z: -2.6, heading: 0, pose: 'sit' }, { x: -0.8, z: -2.6, heading: 0, pose: 'sit' }] };
    world.shots = [
      { P: [18, 2.4, 3.2], L: [-4, 1.6, -0.6], to: [16, 2.3, 3.0] },
      { P: [-3.2, 1.7, 4.4], L: [0.6, 1.2, -2.4], to: [-2.6, 1.7, 4.2] },
      { P: [-24, 6.5, -2.5], L: [4, 1.0, 0], to: [-22, 6.2, -2.2] },
    ];
    return world;
  }

  /* ------------------------------------------------------------------ cameras */
  function camFor(world, info, seg, segIndex, seed) {
    const V = world.V, tb = world.tb;
    const cz = tb.cz || 0;
    const [tl, td] = tb.span;
    const k = clamp((info.t - seg.a) / Math.max(0.5, seg.b - seg.a));
    const e = k * k * (3 - 2 * k);
    const zMax = V.D / 2 - 0.35;
    const types = V.table.shape === 'round' ? ['establish', 'orbit', 'ots', 'high'] : V.table.shape === 'rostrum' ? ['establish', 'track', 'high'] : ['establish', 'track', 'ots', 'high', 'low'];
    const type = window.__confCam || (segIndex === 0 ? 'establish' : types[(segIndex + Math.floor(hh(seed) * 3)) % types.length]);
    const P = new T.Vector3(), Lk = new T.Vector3();
    if (V.D < 4) {
      // a railway carriage: look down the length of the car from either end
      const sx = (segIndex + Math.floor(hh(seed) * 2)) % 2 ? 1 : -1;
      P.set(sx * (V.L / 2 - 0.45), 1.62 - 0.1 * e, lerp(0.55, 0.25, e) * (segIndex % 2 ? -1 : 1));
      Lk.set(-sx * 0.6, 1.0, 0);
      return { P, Lk };
    }
    if (type === 'establish') {
      const sx = hh(seed + 1) < 0.5 ? -1 : 1;
      P.set(sx * Math.min(V.L * 0.3, tl * 0.75 + 1.2), Math.min(V.Hc - 0.5, 2.3 + V.Hc * 0.12), Math.min(zMax, cz + td / 2 + 3.4));
      Lk.set(-sx * 0.3, 0.9, cz - 0.3);
      P.lerp(Lk, 0.1 * e);
    } else if (type === 'track') {
      const x = lerp(-tl * 0.45, tl * 0.1, e);
      P.set(x, 1.28, Math.min(zMax, cz + td / 2 + 2.0));
      Lk.set(x + 0.9, 1.0, cz - 0.4);
    } else if (type === 'orbit') {
      const r = (tb.radius || 1.7) + 3.2;
      const a = lerp(0.35, 0.85, e) + Math.PI / 2;
      P.set(Math.cos(a) * r, 1.55, cz + Math.sin(a) * r);
      P.z = Math.min(P.z, zMax);
      Lk.set(0, 0.95, cz);
    } else if (type === 'ots') {
      // behind a near-side figure, looking across the table
      const near = world.castList.find((c) => c.z > cz + 0.2) || world.castList[world.castList.length - 1];
      const far = world.castList.find((c) => c.z < cz - 0.2) || world.castList[0];
      P.set(near.x + 0.45, 1.42, Math.min(zMax, near.z + 0.95 - 0.15 * e));
      Lk.set(far.x, 1.1, far.z);
    } else if (type === 'high') {
      // elevated three-quarter view across the corner of the table
      const sx = hh(seed + 5) < 0.5 ? -1 : 1;
      P.set(sx * (tl / 2 + 1.6) + lerp(0, -sx * 0.5, e), Math.min(V.Hc - 0.4, 2.7), Math.min(zMax, cz + td / 2 + 2.2));
      Lk.set(-sx * 0.4, 0.95, cz - 0.2);
    } else {
      // low angle from the floor, the chandeliers above
      P.set(lerp(tl * 0.35, tl * 0.2, e), 0.62, Math.min(zMax, cz + td / 2 + 2.6));
      Lk.set(-0.4, 1.5, cz - 0.6);
    }
    return { P, Lk };
  }

  /* ------------------------------------------------------------------ portrait plates
     The portrait kit's bust stands in front of a real room or landscape, out of focus,
     instead of a painted backdrop. One table entry per scene; `face` (+1: the subject
     faces screen-right) decides which side of the plate carries the window or lamp. */
  const PLATES = {
    'prologue#1': { room: 'study', out: 'snow-trees', wall: '#5a4c3a' },
    '1939-09#6': { room: 'office', window: 'rain', out: 'day-overcast' },
    '1939-11#2': { room: 'cell' },
    '1939-12#2': { room: 'spartan' },
    '1940-01#3': { ext: 'crash' },
    '1940-03#2': { room: 'office', flag: 'fi', out: 'snow-trees', wall: '#6a5c48' },
    '1940-08#6': { room: 'study', shutters: true, out: 'day-sun-trees' },
    '1941-01#4': { ext: 'bush' },
    '1941-02#3': { room: 'office', colonial: true, map: true, out: 'day-sun' },
    '1941-03#1': { ext: 'fort' },
    '1941-04#6': { room: 'office', map: true, night: true },
    '1941-05#2': { ext: 'moor' },
    '1941-10#4': { room: 'office', flag: 'jp', out: 'day-overcast', wall: '#5a4a36' },
    '1941-10#5': { room: 'office', kremlin: true, map: true, night: true },
    '1942-01#3': { room: 'tunnel' },
    '1942-02#4': { room: 'office', out: 'day-overcast' },
    '1942-07#4': { room: 'office', out: 'day-sun' },
    '1942-08#4': { room: 'caravan', map: true, night: true },
    '1942-12#5': { room: 'office', colonial: true, night: true },
    '1943-03#4': { room: 'hut', night: true },
    '1943-09#5': { ext: 'mountain' },
    '1943-10#6': { room: 'office', window: 'rain', night: true },
    '1943-12#4': { room: 'office', colonial: true, map: true, out: 'day-sun' },
    '1944-02#6': { room: 'study', map: true, night: true },
    '1944-04#1': { room: 'annex', window: 'rain' },
    '1944-06#6': { room: 'office', out: 'day-sun' },
    '1944-07#1': { room: 'hut', map: true, night: true },
    '1944-07#4': { ext: 'courtyard' },
    '1944-07#6': { room: 'office', colonial: true, out: 'day-sun' },
    '1944-09#6': { room: 'caravan', map: true },
    '1944-10#3': { room: 'study', out: 'day-overcast-trees' },
    '1945-03#5': { room: 'office', night: true },
    '1945-04#2': { room: 'office', night: true, flag: 'us' },
    '1945-04#6': { room: 'bunker' },
  };
  function flagStand(world, nat, x, z, ry) {
    const g = new T.Group();
    const c = mk(256, 170);
    try {
      NF.props.flagField(c.getContext('2d'), nat, 256, 170);
    } catch (e) {}
    const ft = new T.CanvasTexture(c);
    ft.colorSpace = T.SRGBColorSpace;
    const fg = new T.PlaneGeometry(1.2, 0.8, 12, 6);
    const p = fg.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin((p.getX(k) + 0.6) * 6) * 0.05 * (p.getX(k) + 0.6));
    fg.computeVertexNormals();
    fg.rotateZ(-Math.PI / 2);
    const fl = new T.Mesh(fg, new T.MeshStandardMaterial({ map: ft, roughness: 0.85, side: T.DoubleSide }));
    fl.position.set(0.43, 1.95, 0);
    g.add(fl);
    g.add(new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 2.8, 8), gold()).translateY(1.4));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    world.scene.add(g);
  }
  function deskWithLamp(world, x, z, ry, woodM) {
    const g = new T.Group();
    g.add(boxM(1.6, 0.06, 0.85, woodM, 0, 0.76, 0));
    for (const sx of [-1, 1]) g.add(boxM(0.42, 0.72, 0.8, woodM, sx * 0.58, 0.36, 0));
    const pm = new T.MeshStandardMaterial({ map: paperTex(2).map, roughness: 0.85 });
    for (let k = 0; k < 3; k++) {
      const s = new T.Mesh(new T.BoxGeometry(0.21, 0.004, 0.3), pm);
      s.position.set(-0.2 + k * 0.17, 0.795 + k * 0.004, 0.05);
      s.rotation.y = (k - 1) * 0.25;
      g.add(s);
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    world.scene.add(g);
    return greenLamp(world, x + 0.5 * Math.cos(ry || 0), 0.79, z - 0.5 * Math.sin(ry || 0) - 0.15, ry || 0);
  }
  // rooms: an office (panelled or colonial), a study, a cell, a hut, a caravan, a tunnel, the bunker, the annex
  function plateRoom(v, face, seed) {
    const night = !!v.night;
    const world = new W3.World({ fov: 34, hemi: 0.2 });
    world.camera.near = 0.05;
    world.camera.far = 200;
    world.scene.background = new T.Color('#030303');
    world.scene.fog = new T.FogExp2(new T.Color(night ? '#0a0806' : '#1a1814'), 0.04);
    world.hemi.color.set(night ? '#2a2c34' : '#7a808c');
    world.hemi.groundColor.set('#1a120a');
    world.hemi.intensity = night ? 0.32 : 0.55;
    const add = (m) => (world.scene.add(m), m);
    const r = v.room;
    const S0 = STYLE.office;
    const wx = face * 1.3; // window / interest on the side the subject faces
    let V = Object.assign({}, S0, { L: 7, D: 6, Hc: 3.4, night, decor: [], flags: [], table: { shape: 'desk' }, rug: S0.rug });
    if (v.kremlin) Object.assign(V, STYLE.kremlin, { L: 7, D: 6, Hc: 4.2, night, decor: [], flags: [], table: { shape: 'desk' } });
    if (v.colonial) Object.assign(V, { wall: '#c8c0ac', kind: 'paint', upper: null, dado: 0.9, floor: 'tiles', tileA: '#b8ae9a', tileB: '#6a5e4e', Hc: 4.2, rug: null });
    if (v.wall) V.wall = v.wall;
    if (r === 'study') Object.assign(V, { wall: '#3a2a1c', kind: 'walnut', upper: null, dado: 1.0, Hc: 3.2 });
    if (r === 'cell') Object.assign(V, { wall: '#7a766c', kind: 'paint', upper: null, dado: 1.2, floor: 'concrete', rug: null, Hc: 3.2 });
    if (r === 'spartan') Object.assign(V, { wall: '#8a8272', kind: 'paint', upper: null, dado: 1.0, floor: 'boards', floorTone: '#4a3a2a', rug: null, Hc: 3.2 });
    if (r === 'hut') Object.assign(V, { dugout: true, floor: 'boards', floorTone: '#4a3a28', rug: null, Hc: 2.6, L: 6, D: 5 });
    if (r === 'caravan') Object.assign(V, { wall: '#5a4028', kind: 'oak', upper: null, dado: 0.9, floor: 'boards', floorTone: '#3a2a1c', rug: null, Hc: 2.1, L: 5.5, D: 2.4 });
    if (r === 'annex') Object.assign(V, { wall: '#8a7a5a', kind: 'paint', upper: null, dado: 0, floor: 'boards', floorTone: '#4a3a28', rug: null, Hc: 2.6, L: 4.5, D: 4 });
    if (r === 'bunker' || r === 'tunnel') Object.assign(V, STYLE.bunker, { night: true, L: r === 'tunnel' ? 6 : 5, D: r === 'tunnel' ? 30 : 4.5, Hc: r === 'tunnel' ? 5 : 2.5, decor: [], flags: [], table: { shape: 'desk' }, windows: null });
    // windows on the back wall, on the subject's side
    if (r !== 'bunker' && r !== 'tunnel' && r !== 'cell') {
      const small = r === 'hut' || r === 'caravan' || r === 'annex';
      V.windows = {
        wall: 'back',
        n: small ? 1 : 2,
        w: small ? 0.9 : 1.3,
        h: small ? 1.0 : 2.3,
        sill: small ? 1.0 : 0.85,
        frame: v.colonial ? '#e8e2d6' : '#d0cabc',
        curtain: v.colonial || small ? null : r === 'study' ? '#3a2a1c' : '#4a3a28',
        blinds: !!v.shutters || (!v.colonial && !small && !night && r === 'office'),
        out: night ? 'night' : v.out || 'day-overcast',
      };
    }
    if (r === 'cell') V.windows = { wall: 'back', n: 1, w: 0.8, h: 0.5, sill: 2.4, frame: '#3a3a36', curtain: null, out: 'night' };
    if (V.windows) {
      // one window, on the side the subject faces
      V.windows.n = 1;
      V.windows.x = face * Math.min(1.3, V.L * 0.22);
      if (!(r === 'hut' || r === 'caravan' || r === 'annex')) V.windows.w = 1.6;
    }
    const room = buildRoom(world, V, seed);
    const { L, D, Hc } = V;
    const woodM = texMat(herringbone('#4a2c18'), 1, 1, { roughness: 0.42, bumpScale: 0 });
    woodM.map = boards('#3a2212').map.clone();
    woodM.map.needsUpdate = true;
    let lamp = null;
    // furniture and dressing
    if (r === 'office' || r === 'study') {
      lamp = deskWithLamp(world, -face * 0.6, -D / 2 + 1.6, 0, woodM);
      if (r === 'study' || !v.colonial) {
        const bt = booksTex();
        const bm = new T.MeshStandardMaterial({ map: bt.map, roughness: 0.8 });
        const cm = mat({ color: '#2a1a10', roughness: 0.5 });
        const bx = -face * (L / 2 - 1.1);
        add(boxM(1.9, 2.3, 0.4, cm, bx, 1.15, -D / 2 + 0.2));
        const f = add(new T.Mesh(new T.PlaneGeometry(1.75, 2.1), bm));
        f.position.set(bx, 1.15, -D / 2 + 0.41);
      }
      if (v.colonial) {
        // a ceiling fan
        const fan = new T.Group();
        fan.add(new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.6, 6), mat({ color: '#222' })).translateY(0.3));
        for (let k = 0; k < 4; k++) {
          const bl = boxM(0.7, 0.01, 0.12, mat({ color: '#3a2a1c', roughness: 0.6 }), 0.35, 0, 0, false);
          const hub = new T.Group();
          hub.add(bl);
          hub.rotation.y = (k * Math.PI) / 2;
          fan.add(hub);
        }
        fan.position.set(0, Hc - 0.7, -D / 2 + 2);
        add(fan);
        world.on((t) => (fan.rotation.y = t * 1.2));
      }
    }
    if (v.map && NF.mapTexture) {
      const region = v.region || (v.colonial ? 'north-africa' : v.kremlin ? 'ussr' : r === 'caravan' ? (seed % 2 ? 'north-africa' : 'west-europe') : 'europe');
      const mc = NF.mapTexture(region, 1200, 760, { lang: NF.lang || 'en', year: 1942 });
      const mt = new T.CanvasTexture(mc);
      mt.colorSpace = T.SRGBColorSpace;
      const m = add(new T.Mesh(new T.PlaneGeometry(r === 'caravan' ? 1.6 : 2.4, r === 'caravan' ? 1.0 : 1.5), new T.MeshStandardMaterial({ map: mt, roughness: 0.85 })));
      m.position.set(-face * (r === 'caravan' ? 0.9 : 0.4), r === 'caravan' ? 1.35 : 1.75, -D / 2 + 0.05);
    }
    if (v.flag) flagStand(world, v.flag, face * (L / 2 - 1.0), -D / 2 + 0.7, 0);
    if (r === 'cell') {
      // a table and a chair under a hanging bulb; bars on the window
      add(boxM(1.2, 0.05, 0.7, woodM, face * 0.4, 0.76, -D / 2 + 1.4));
      const bm2 = mat({ color: '#1a1a1a', metalness: 0.7, roughness: 0.4 });
      for (let k = 0; k < 5; k++) add(boxM(0.02, 0.5, 0.02, bm2, -0.3 + k * 0.15, 2.65, -D / 2 + 0.06, false));
    }
    if (r === 'hut') {
      add(boxM(1.4, 0.05, 0.8, woodM, face * 0.5, 0.76, -D / 2 + 1.2));
      for (let k = 0; k < 4; k++) {
        const pp = add(new T.Mesh(new T.PlaneGeometry(0.21, 0.3), new T.MeshStandardMaterial({ map: paperTex(k).map, roughness: 0.9 })));
        pp.position.set(-face * 0.8 + k * 0.28, 1.5 + (k % 2) * 0.12, -D / 2 + 0.2);
        pp.rotation.z = (hh(k) - 0.5) * 0.2;
      }
    }
    if (r === 'caravan') {
      add(boxM(1.3, 0.05, 0.6, woodM, face * 0.9, 0.74, -D / 2 + 0.5));
      add(boxM(L, 0.05, 0.4, woodM, 0, 1.95, -D / 2 + 0.2));
    }
    if (r === 'annex') {
      // film-star pictures and postcards pinned on the wall, the sloping roof beam
      for (let k = 0; k < 9; k++) {
        const pp = add(new T.Mesh(new T.PlaneGeometry(0.13 + hh(k) * 0.06, 0.17 + hh(k * 3) * 0.06), mat({ color: ['#c8c0a8', '#a89878', '#d8d0b8'][k % 3], roughness: 0.9 })));
        pp.position.set(-face * (0.5 + (k % 3) * 0.28), 1.3 + Math.floor(k / 3) * 0.24, -D / 2 + 0.02);
        pp.rotation.z = (hh(k * 7) - 0.5) * 0.3;
      }
      const beam = add(boxM(L, 0.22, 0.2, mat({ color: '#3a2a1a', roughness: 0.9 }), 0, 0, 0));
      beam.position.set(0, Hc - 0.4, -D / 2 + 1.0);
      beam.rotation.x = 0.35;
      add(boxM(1.0, 0.05, 0.55, woodM, face * 0.9, 0.72, -D / 2 + 0.45));
    }
    if (r === 'tunnel') {
      // Malinta Tunnel: an arched concrete bore, beds and crates along the wall, bulbs receding
      const arch = add(new T.Mesh(new T.CylinderGeometry(L / 2, L / 2, D, 24, 1, true, -Math.PI / 2, Math.PI), texMat(concreteTex(), 3, 8, { roughness: 0.95, bumpScale: 0, side: T.BackSide })));
      arch.rotation.x = -Math.PI / 2;
      arch.position.set(0, 1.8, 0);
      const cm = mat({ color: '#4a3a24', roughness: 0.9 });
      for (let k = 0; k < 12; k++) {
        const z = D / 2 - 3 - k * 2.2;
        add(boxM(0.8, 0.45, 1.9, mat({ color: '#6a6a5a', roughness: 1 }), -L / 2 + 0.6, 0.3, z));
        if (k % 2) add(boxM(0.6, 0.5, 0.6, cm, L / 2 - 0.5, 0.25, z));
        const b = new T.PointLight('#f0d8a8', 9, 0, 2);
        b.position.set(0, 4.4, z);
        add(b);
        const bb = add(new T.Mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: '#fff0d0' })));
        bb.position.copy(b.position);
      }
    }
    if (r === 'bunker') {
      // the Führerbunker: a painting of Frederick the Great in a heavy gilt frame, a bench, a bulb
      framed(world, paintingTex('portrait', 17), 0.8, 1.0, -face * 0.6, 1.55, -D / 2 + 0.05, 0);
      add(boxM(1.6, 0.45, 0.5, mat({ color: '#3a2a1c', roughness: 0.8 }), face * 0.6, 0.22, -D / 2 + 0.35));
      const b = new T.PointLight('#e8d4a8', 6, 0, 2);
      b.position.set(face * 0.4, Hc - 0.3, -D / 2 + 1.4);
      add(b);
      const bb = add(new T.Mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: '#fff0d0' })));
      bb.position.copy(b.position);
    }
    // light: the lamp, the window (day: skylight; night: moon), a practical in the far corner
    if (!night && room.winList.length) {
      for (const wv of room.winList) {
        const wp = new T.Vector3(wv.o.x, wv.o.sill + wv.o.h * 0.6, -1.4);
        wv.g.localToWorld(wp);
        const tgt = new T.Vector3(0, 1.0, 0);
        const p = new T.SpotLight(v.out && v.out.includes('sun') ? '#fff0dc' : '#c4cedc', 1, 0, 1.0, 1, 2);
        p.intensity = (v.out && v.out.includes('sun') ? 5 : 2.8) * wp.distanceToSquared(tgt);
        p.position.copy(wp);
        p.target.position.copy(tgt);
        add(p);
        add(p.target);
      }
    }
    if (night && room.winList.length) {
      const moon = new T.DirectionalLight('#7a8cb0', 1.0);
      moon.position.set(face * 2, 5, -10);
      add(moon);
    }
    if (lamp) lamp.intensity *= night ? 6 : 1.6;
    if (r === 'hut' || r === 'caravan' || r === 'annex') {
      // a hurricane lamp / a small table lamp near the table
      const hl = new T.PointLight('#ffc27a', night ? 2.4 : 0.9, 0, 2);
      hl.position.set(face * 0.7, 1.1, -D / 2 + 0.7);
      add(hl);
      const hb = add(new T.Mesh(new T.SphereGeometry(0.04, 8, 6), new T.MeshBasicMaterial({ color: '#ffe0b0' })));
      hb.position.copy(hl.position);
    }
    const warm = new T.PointLight('#ffc27a', night ? 7 : 2, 0, 2);
    warm.position.set(-face * (L / 2 - 0.8), 1.9, -D / 2 + 0.8);
    add(warm);
    if (r === 'cell' || r === 'spartan') {
      const bulb = new T.PointLight('#f0dcb0', 2.6, 0, 2);
      bulb.position.set(face * 0.3, Hc - 0.5, -D / 2 + 1.4);
      add(bulb);
      const bb = add(new T.Mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: '#fff4dc' })));
      bb.position.copy(bulb.position);
    }
    // camera: from where the subject stands, toward the back wall
    const zc = r === 'tunnel' ? D / 2 - 1.2 : Math.min(D / 2 - 0.3, 1.2);
    world.plateCam = (t, c, dur) => {
      const k = clamp(t / Math.max(1, dur || 10));
      c.position.set(face * (-0.45 + 0.25 * k), 1.45, zc);
      c.lookAt(face * 0.6 + face * 0.2 * k, 1.35, r === 'tunnel' ? -D / 2 : -D / 2 + 0.5);
    };
    return world;
  }
  // landscapes at night or in winter light
  function plateExt(v, face, seed) {
    const e = v.ext;
    const add = (m) => (world.scene.add(m), m);
    const P = {
      crash: { sky: 'snow', fog: '#8a929c', fogD: 0.012, hemi: 0.9, ground: '#8e949a' },
      bush: { sky: 'night', fog: '#0a0c10', fogD: 0.02, hemi: 0.25, ground: '#2a2418' },
      fort: { sky: 'night', fog: '#0c0e14', fogD: 0.012, hemi: 0.25, ground: '#3a3024' },
      moor: { sky: 'moon', fog: '#243044', fogD: 0.012, hemi: 0.6, ground: '#2e3a26' },
      mountain: { sky: 'overcast', fog: '#8a929a', fogD: 0.0009, hemi: 0.8, ground: '#5a5c44' },
      courtyard: { sky: 'night', fog: '#0a0a0c', fogD: 0.03, hemi: 0.2, ground: '#2a2826' },
    }[e];
    const world = new W3.World({ fov: 34, hemi: P.hemi });
    world.camera.near = 0.1;
    world.camera.far = 3000;
    W3.skyDome(world, P.sky, { sunDir: [face * 0.4, 0.25, -1], moonDir: [face * 0.5, 0.3, -1], seed: seed % 97 });
    world.scene.fog = new T.FogExp2(new T.Color(P.fog), P.fogD);
    const ground = add(new T.Mesh(new T.PlaneGeometry(2000, 2000, 60, 60), mat({ color: P.ground, roughness: 1 })));
    const gp = ground.geometry.attributes.position;
    for (let i = 0; i < gp.count; i++) gp.setZ(i, (W3.fbm(gp.getX(i) * 0.01 + seed, gp.getY(i) * 0.01, 4) - 0.5) * (e === 'mountain' ? 6 : 2));
    ground.geometry.computeVertexNormals();
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    const dark = mat({ color: '#0e0c0a', roughness: 1 });
    const fireAt = (x, z, s) => {
      const L = new T.PointLight('#ff8a3a', 40 * s, 0, 2);
      L.position.set(x, 1.2 * s, z);
      add(L);
      world.on((t) => (L.intensity = 40 * s * (0.85 + 0.15 * Math.sin(t * 9 + x) * Math.sin(t * 4.3 + z))));
      W3.particles(world, {
        count: 30,
        tex: 'flame',
        additive: true,
        order: 12,
        fn: (i, t, o) => {
          const ph = (t * 1.3 + hh(i * 3.1)) % 1;
          o.x = x + (hh(i) - 0.5) * 0.8 * s * (1 - ph);
          o.y = ph * 1.8 * s;
          o.z = z + (hh(i * 5) - 0.5) * 0.6 * s;
          o.w = o.h = (0.5 - ph * 0.3) * s;
          o.r = 3.2;
          o.g = 1.6 * (1 - ph * 0.5);
          o.b = 0.5;
          o.a = Math.sin(ph * Math.PI) * 0.9;
        },
      });
    };
    if (e === 'crash') {
      world.sun([face * 0.3, 0.5, -1], '#d8dce4', 0.9, { shadows: false });
      // hedgerow, a farmhouse, the crashed Bf 108 in the field, papers smoking
      for (let k = 0; k < 40; k++) {
        const b = add(new T.Mesh(new T.IcosahedronGeometry(1.2 + hh(k) * 0.8, 0), dark));
        b.position.set(-30 + k * 1.6, 0.8, -26 - hh(k * 3) * 2);
      }
      const farm = add(boxM(10, 5, 7, mat({ color: '#6a5a4a', roughness: 1 }), face * 24, 2.5, -60));
      const roof = add(new T.Mesh(new T.ConeGeometry(6.5, 3.5, 4), mat({ color: '#2a2622', roughness: 1 })));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.2, 1, 0.8);
      roof.position.set(face * 24, 6.7, -60);
      void farm;
      const plane = new T.Group();
      const fus = new T.Mesh(lathe([[0, -4], [0.35, -3.2], [0.55, -1.5], [0.6, 0], [0.5, 1.5], [0.25, 3], [0.05, 3.6]], 16), mat({ color: '#6a6e66', roughness: 0.6 }));
      fus.rotation.x = Math.PI / 2;
      plane.add(fus);
      const wing = boxM(10.5, 0.1, 1.5, mat({ color: '#6a6e66', roughness: 0.6 }), 0, -0.3, -0.8);
      wing.rotation.z = 0.12;
      plane.add(wing);
      plane.add(boxM(3.2, 0.06, 0.8, mat({ color: '#6a6e66' }), 0, 0.1, 3.2));
      plane.position.set(face * 6, 0.5, -16);
      plane.rotation.set(0.1, face * 0.9, 0.25);
      add(plane);
      W3.particles(world, {
        count: 30,
        tex: 'puff',
        order: 13,
        fn: (i, t, o) => {
          const ph = (t * 0.12 + hh(i)) % 1;
          o.x = face * 2 + ph * 3;
          o.y = 0.3 + ph * 6;
          o.z = -9 - ph * 2;
          o.w = o.h = 0.5 + ph * 3;
          o.r = o.g = o.b = 0.35;
          o.a = Math.sin(ph * Math.PI) * 0.3;
        },
      });
      fireAt(face * 2, -9, 0.5);
      W3.precip(world, { kind: 'snow', count: 600, box: 30, wind: 0.3 });
    } else if (e === 'bush' || e === 'fort') {
      world.hemi.color.set('#3a4458');
      // acacia silhouettes / the fort on its rise, tents, a campfire
      for (let k = 0; k < (e === 'bush' ? 14 : 3); k++) {
        const x = -40 + k * 6 + hh(k) * 3, z = -25 - hh(k * 3) * 30;
        const tr = new T.Group();
        tr.add(boxM(0.25, 3, 0.25, dark, 0, 1.5, 0));
        const top = new T.Mesh(new T.CylinderGeometry(2.6, 1.6, 0.8, 10), dark);
        top.position.y = 3.2;
        top.scale.set(1, 1, 0.7);
        tr.add(top);
        tr.position.set(x, 0, z);
        add(tr);
      }
      if (e === 'fort') {
        const fm = mat({ color: '#5a4a38', roughness: 1 });
        add(boxM(60, 6, 4, fm, face * 30, 3, -120));
        for (const x of [0, 60]) add(boxM(8, 10, 8, fm, face * 30 - 30 + x, 5, -120));
        fireAt(face * 20, -116, 3);
        fireAt(face * 40, -118, 2);
      }
      for (let k = 0; k < 3; k++) {
        const tent = add(new T.Mesh(new T.ConeGeometry(2, 2.2, 4), mat({ color: '#4a4030', roughness: 1 })));
        tent.position.set(-face * (6 + k * 5), 1.1, -14 - k * 3);
        tent.rotation.y = Math.PI / 4;
      }
      fireAt(face * 3.5, -7, 1);
      const men = [];
      for (let k = 0; k < 5; k++) men.push({ x: face * 3.5 + Math.cos(k * 1.3) * 2, z: -7 + Math.sin(k * 1.3) * 1.6, heading: Math.atan2(-Math.cos(k * 1.3), -Math.sin(k * 1.3)), v: k % 2 });
      W3.crowd(world, [{ army: 'civ', pal: { tunic: '#6a5e46', trousers: '#5a4e3a', boots: '#111', skin: '#6a4a34' }, pose: 'stand', t: 0.3 }, { army: 'civ', pal: { tunic: '#7a6a4e', trousers: '#6a5a40', boots: '#111', skin: '#8a5a3c' }, pose: 'behind', t: 0.3 }], men, { shadows: false });
    } else if (e === 'moor') {
      world.sun([face * 0.5, 0.35, -1], '#9aaac8', 1.2, { shadows: false });
      const house = add(boxM(9, 5, 6, mat({ color: '#6a6a64', roughness: 1 }), -face * 14, 2.5, -40));
      const hroof = add(new T.Mesh(new T.ConeGeometry(6, 3, 4), mat({ color: '#2a2a2e', roughness: 1 })));
      hroof.rotation.y = Math.PI / 4;
      hroof.scale.set(1.1, 1, 0.75);
      hroof.position.set(-face * 14, 6.5, -40);
      void house;
      add(boxM(1, 1.2, 0.1, new T.MeshBasicMaterial({ color: '#ffb060' }), -face * 12, 2, -36.95));
      const wl = new T.PointLight('#ffb060', 16, 0, 2);
      wl.position.set(-face * 12, 2, -35);
      add(wl);
      // the wreck of the Bf 110 burning far off across the field
      fireAt(face * 30, -90, 3);
      W3.particles(world, {
        count: 40,
        tex: 'puff',
        order: 13,
        fn: (i, t, o) => {
          const ph = (t * 0.08 + hh(i)) % 1;
          o.x = face * 30 + ph * 12;
          o.y = 2 + ph * 30;
          o.z = -90;
          o.w = o.h = 3 + ph * 14;
          o.r = 0.25;
          o.g = 0.22;
          o.b = 0.2;
          o.a = Math.sin(ph * Math.PI) * 0.35;
        },
      });
      for (let k = 0; k < 20; k++) add(boxM(0.12, 1.1, 0.12, dark, -20 + k * 2.2, 0.55, -18));
    } else if (e === 'mountain') {
      world.sun([face * 0.7, 0.5, 0.5], '#dfe4ea', 2.0, { shadows: true, extent: 60 });
      // the hotel at Campo Imperatore on the high plateau; the peaks of the Gran Sasso behind
      const hm = texMat(plasterTex('#c8bca4'), 6, 2, { roughness: 1, bumpScale: 0 });
      const hotel = new T.Group();
      hotel.add(boxM(40, 14, 12, hm, 0, 7, 0));
      hotel.add(boxM(41, 1.2, 13, mat({ color: '#3a3430', roughness: 1 }), 0, 14.6, 0));
      for (let fl = 0; fl < 4; fl++) for (let k = 0; k < 14; k++) hotel.add(boxM(1.2, 1.6, 0.1, mat({ color: '#1a1a1c' }), -18 + k * 2.8, 2 + fl * 3.2, 6.02, false));
      hotel.position.set(face * 20, 0, -90);
      hotel.rotation.y = -face * 0.4;
      add(hotel);
      // the peaks of the Gran Sasso: a ridge heightfield, rock with snow in the gullies
      const rg = new T.PlaneGeometry(3000, 900, 200, 60);
      const rp = rg.attributes.position;
      const cols = new Float32Array(rp.count * 3);
      const rock = new T.Color('#5e5e5a'), snow = new T.Color('#c8ccd0');
      for (let i = 0; i < rp.count; i++) {
        const x = rp.getX(i), y = rp.getY(i);
        const u = (y + 450) / 900;
        const ridge = Math.pow(W3.fbm(x * 0.0035 + 11, 7.3, 6), 1.6) * 520 + W3.fbm(x * 0.02, u * 3, 4) * 60;
        const hgt = ridge * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5) * (1 - Math.max(0, u - 0.85) * 4);
        rp.setZ(i, hgt);
        const sn = Math.max(0, Math.min(1, (hgt - 260) / 120)) * (0.5 + 0.5 * W3.fbm(x * 0.05, y * 0.05, 3));
        const c = rock.clone().lerp(snow, sn);
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      rg.setAttribute('color', new T.BufferAttribute(cols, 3));
      rg.computeVertexNormals();
      const ridgeM = add(new T.Mesh(rg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
      ridgeM.rotation.x = -Math.PI / 2;
      ridgeM.position.set(0, -10, -1100);
      // a glider nosed into the slope
      const gl = new T.Group();
      gl.add(boxM(9, 0.8, 0.9, mat({ color: '#5a5e52' }), 0, 0, 0));
      gl.add(boxM(1.2, 0.1, 21, mat({ color: '#5a5e52' }), 1, 0.4, 0));
      gl.position.set(-face * 10, 0.6, -40);
      gl.rotation.set(0.1, face * 0.6, 0.12);
      add(gl);
    } else if (e === 'courtyard') {
      // the Bendlerblock courtyard: stone walls with dark windows; a lorry's headlights glaring
      const wm = texMat(plasterTex('#5a5650'), 8, 4, { roughness: 1, bumpScale: 0 });
      add(boxM(60, 20, 1, wm, 0, 10, -22));
      add(boxM(1, 20, 40, wm, -face * 16, 10, -6));
      for (let fl = 0; fl < 4; fl++) for (let k = 0; k < 14; k++) add(boxM(1.2, 2, 0.1, mat({ color: '#0a0a0c' }), -24 + k * 3.6, 3 + fl * 4.2, -21.4, false));
      for (const dx of [-0.8, 0.8]) {
        const hl = new T.SpotLight('#fff4e0', 1, 0, 0.5, 0.6, 2);
        hl.position.set(face * 6 + dx, 1.0, -12);
        hl.target.position.set(0, 1.2, 4);
        hl.intensity = 260;
        add(hl);
        add(hl.target);
        const glow = add(new T.Mesh(new T.CircleGeometry(0.16, 20), new T.MeshBasicMaterial({ color: '#ffffff' })));
        glow.position.set(face * 6 + dx, 1.0, -11.9);
        glow.lookAt(0, 1.4, 4);
      }
      add(boxM(3, 1.2, 1.4, mat({ color: '#1a1a18', roughness: 0.8 }), face * 6, 1.4, -13.5));
      const sand = add(new T.Mesh(new T.SphereGeometry(2.2, 12, 8, 0, TAU, 0, Math.PI / 2), mat({ color: '#3a342a', roughness: 1 })));
      sand.scale.set(1.4, 0.5, 1);
      sand.position.set(-face * 4, 0, -20);
      const sol = [];
      for (let k = 0; k < 8; k++) sol.push({ x: face * (2 + k * 0.7), z: -9 - (k % 2) * 0.6, heading: Math.PI + face * 0.3, v: 0 });
      W3.crowd(world, [{ army: 'de', pose: 'stand', t: 0.3, hat: 'de', hatCol: '#3e4238', rifle: true }], sol, { shadows: false });
    }
    world.plateCam = (t, c, dur) => {
      const k = clamp(t / Math.max(1, dur || 10));
      c.position.set(face * (-0.5 + 0.3 * k), 1.55, 4);
      c.lookAt(face * 3 + face * 0.4 * k, e === 'mountain' ? 6 : 1.8, -30);
    };
    return world;
  }
  function plateWorld(v, face, seed) {
    T = W3.T();
    return v.ext ? plateExt(v, face, seed) : plateRoom(v, face, seed);
  }
  const basePortrait = K.portrait;
  if (basePortrait) {
    K.portrait = function (scene, film) {
      if (!use3D()) return basePortrait(scene, film);
      T = W3.T();
      let idx = (film.scenes || []).indexOf(scene);
      const v = PLATES[film.id + '#' + idx];
      if (!v) return basePortrait(scene, film);
      // the flat kit draws the bust and its light; its painted background is replaced
      const p = scene.params || {};
      const bg = p.background;
      const shot = basePortrait(Object.assign({}, scene, { params: Object.assign({}, p, { background: 'plate' }) }), film);
      const who = (scene.characters || []).find((c) => c !== 'narrator' && c !== 'crowd') || 'officer';
      const seed = NF.seedOf(film.id + (scene.kit || '') + who + (scene.caption ? scene.caption.en : ''));
      const face = NF.hash(seed) < 0.5 ? 1 : -1;
      const key = 'plate|' + film.id + '|' + idx;
      const draw2d = shot.draw;
      shot.draw = (S, t, info) => {
        const w = W3.cached(key, () => plateWorld(v, face, seed));
        w.camFn = (tt, c) => w.plateCam(tt, c, info && info.dur);
        const cv = w.render(t, S.pw, S.ph);
        S.layer({ d: 0.2, blur: 0.8 }, (g) => {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height);
          const gr = g.createLinearGradient(0, 0, g.canvas.width, 0);
          gr.addColorStop(face > 0 ? 0 : 1, 'rgba(0,0,0,0.5)');
          gr.addColorStop(0.5, 'rgba(0,0,0,0.12)');
          gr.addColorStop(face > 0 ? 1 : 0, 'rgba(0,0,0,0.0)');
          g.fillStyle = gr;
          g.fillRect(0, 0, g.canvas.width, g.canvas.height);
        });
        const SH = NF.shots, cb = SH.closeBg;
        SH.closeBg = () => {};
        try {
          draw2d(S, t, info);
        } finally {
          SH.closeBg = cb;
        }
        const W_ = NF.W, H_ = NF.H;
        if (v.window === 'rain') S.world(1.2, (g) => NF.fx.windowRain(g, t, { x: face > 0 ? 1150 : 0, y: -50, w: 770, h: H_ + 100, seed, count: 70 }));
        void bg;
        void W_;
      };
      return shot;
    };
  }

  /* ------------------------------------------------------------------ kit */
  function specialWorld(info, scene, film) {
    T = W3.T();
    const V = venueFor(scene, film, info);
    const sp = V.special;
    const B = { missouri: deckWorld, placentia: deckWorld, montoire: stationWorld, court: courtWorld, pile: pileWorld, assembly: assemblyWorld, theatre: theatreWorld, mirrors: mirrorsWorld };
    const world = (B[sp] || gardenWorld)(info, V);
    // interiors: reflections from the room itself
    const ENVAT = { court: [0, 1.8, 2], pile: [2, 2.5, 2], assembly: [0, 2.2, 0], theatre: [0, 3, 2], mirrors: [0, 2.4, 0] };
    if (ENVAT[sp]) {
      try {
        const pm = new T.PMREMGenerator(W3.renderer());
        const rt = pm.fromScene(world.scene, 0.02, 0.05, 120, { size: 128, position: new T.Vector3(...ENVAT[sp]) });
        world.scene.environment = rt.texture;
        world.scene.environmentIntensity = 0.7;
        pm.dispose();
        keepRT(world, rt);
      } catch (e) {}
    }
    let slots = world.stage.cast;
    if (info.action === 'signing' && sp === 'missouri') slots = [slots[1], slots[0]].concat(slots.slice(2));
    const ids = info.layout.map((l) => l.id);
    const list = ids.slice(0, slots.length).map((id, i) => Object.assign({ id, pose: 'stand', phase: hh(i * 3.7 + info.seed) }, slots[i]));
    const castP = W3.cast(world, list);
    world.cast = castP;
    world.castList = list;
    dressCast(castP, list);
    world.V = V;
    return world;
  }
  K.conference = function (scene, film) {
    const shot = base(scene, film);
    if (!use3D() || !shot.segAt || !shot.info3d) return shot;
    T = W3.T();
    const V0 = venueFor(scene, film, shot.info3d);
    if (shot.info3d.room.outdoor && !V0.special) return shot;
    const draw2d = shot.draw;
    const key = 'conf3|' + film.id + '|' + shot.info3d.seed;
    let world = null;
    const g0 = shot.grade || {};
    const EXP = { montoire: 1.5, court: 1.35, pile: 1.35, placentia: 1.1, missouri: 1.1, casablanca: 1.05, cairo: 1.05, assembly: 1.15, theatre: 1.3, mirrors: 1.05 };
    const g3 = (shot.grade = Object.assign({}, g0, { sat: 0.62, contrast: 1.14, bloom: 0.6, thresh: 0.64, htint: [0.04, 0.016, -0.02], stint: [-0.01, 0.006, 0.024], exposure: EXP[V0.special] || (V0.night ? 1.45 : 1.15), lift: [0.016, 0.017, 0.024] }));
    const getWorld = () => W3.cached(key, () => (V0.special ? specialWorld(shot.info3d, scene, film) : confWorld(shot.info3d, scene, film)));
    /* close-ups: the room itself, out of focus, behind the bust (instead of the painted
       backdrop), seen from across the table with the speaker's own figure hidden */
    function closePlate(S, t, info, seg) {
      const w = getWorld();
      w.dur = info && info.dur;
      const i = w.castList ? w.castList.findIndex((c) => c.id === seg.who) : -1;
      if (i < 0 || !w.cast || !w.cast[i]) return false;
      const c = w.castList[i], p = w.cast[i];
      const seated = /sit/.test(c.pose || '');
      const head = new T.Vector3(c.x, (c.y || 0) + (seated ? 1.25 : 1.62), c.z);
      const fwd = new T.Vector3(Math.sin(c.heading || 0), 0, Math.cos(c.heading || 0));
      const L2 = (shot.info3d.layout || []).find((q) => q.id === seg.who);
      const face = L2 ? (L2.x <= 960 ? 1 : -1) : 1;
      const cam = head.clone().addScaledVector(fwd, 2.6);
      cam.y += 0.08;
      const r = new T.Vector3().crossVectors(fwd.clone().negate(), new T.Vector3(0, 1, 0)).normalize();
      const look = head.clone().addScaledVector(r, face * 0.95);
      const k = clamp((t - seg.a) / Math.max(0.5, seg.b - seg.a));
      cam.addScaledVector(r, -face * 0.12 * k);
      w.camFn = (tt, cc) => {
        cc.position.copy(cam);
        cc.lookAt(look);
      };
      // the speaker's own figure is hidden, and so is anyone standing at the camera's place
      // (a figure across the table can be right where the lens is)
      const hidden = [];
      const hide = (q) => {
        hidden.push([q, q.holder.visible]);
        q.holder.visible = false;
      };
      hide(p);
      (w.cast || []).forEach((q) => {
        if (q === p) return;
        const hp = q.holder.position;
        for (const h of [0.5, 1.0, 1.35, 1.6]) {
          const dx = hp.x - cam.x, dy = hp.y + h - cam.y, dz = hp.z - cam.z;
          if (dx * dx + dy * dy + dz * dz < 0.8 * 0.8) {
            hide(q);
            break;
          }
        }
      });
      let cv;
      try {
        cv = w.render(t, S.pw, S.ph);
      } finally {
        for (const [q, v] of hidden) q.holder.visible = v;
      }
      S.layer({ d: 0.2, blur: 0.85 }, (g) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height);
        // let the bust stand out: darken toward its side of the frame
        const gr = g.createLinearGradient(0, 0, g.canvas.width, 0);
        gr.addColorStop(face > 0 ? 0 : 1, 'rgba(0,0,0,0.55)');
        gr.addColorStop(0.55, 'rgba(0,0,0,0.15)');
        gr.addColorStop(face > 0 ? 1 : 0, 'rgba(0,0,0,0.05)');
        g.fillStyle = gr;
        g.fillRect(0, 0, g.canvas.width, g.canvas.height);
      });
      return true;
    }
    shot.draw = (S, t, info) => {
      const seg = shot.segAt(info, t);
      // the flat inserts (a page, a handshake, a toast) are lit for the flat kit's own grade;
      // the room's exposure would burn them out
      shot.grade = seg.type === 'insert' ? g0 : g3;
      if (seg.type === 'insert') return draw2d(S, t, info);
      if (seg.type === 'close') {
        let plate = false;
        try {
          plate = closePlate(S, t, info, seg);
        } catch (e) {
          plate = false;
        }
        if (!plate) return draw2d(S, t, info);
        // the flat close-up without its painted backdrop
        const SH = NF.shots, bg = SH.closeBg;
        SH.closeBg = () => {};
        try {
          return draw2d(S, t, info);
        } finally {
          SH.closeBg = bg;
        }
      }
      world = getWorld();
      world.dur = info && info.dur;
      // which wide segment is this?
      const segs = [];
      for (let tt = 0; tt < info.dur; ) {
        const s = shot.segAt(info, tt);
        segs.push(s);
        tt = s.b + 0.001;
        if (segs.length > 40) break;
      }
      const wides = segs.filter((s) => s.type === 'wide');
      const wi = Math.max(0, wides.findIndex((s) => s.a === seg.a));
      let cam;
      if (world.shots) {
        const sh = world.shots[(wi + (window.__confShot || 0)) % world.shots.length];
        const k = clamp((t - seg.a) / Math.max(0.5, seg.b - seg.a));
        const e = k * k * (3 - 2 * k);
        cam = { P: new T.Vector3(...sh.P).lerp(new T.Vector3(...sh.to), e), Lk: new T.Vector3(...sh.L) };
      } else cam = camFor(world, { t }, seg, wi, shot.info3d.seed);
      world.camFn = (tt, c) => {
        c.position.copy(cam.P);
        c.lookAt(cam.Lk);
      };
      if (world.cast) {
        const spk = info && info.speaker;
        world.cast.forEach((p, i) => {
          const Lc = world.castList[i];
          if (Lc.pose === 'sit' || Lc.pose === 'sit_talk') Lc.pose = spk === Lc.id ? 'sit_talk' : 'sit';
          else if (Lc.pose === 'behind' || Lc.pose === 'gesture') Lc.pose = spk === Lc.id ? 'gesture' : shot.info3d.action === 'argument' && i === 0 ? 'gesture' : 'behind';
        });
      }
      const cv = world.render(t, S.pw, S.ph);
      S.screen((g) => g.drawImage(cv, 0, 0, W, H));
    };
    return shot;
  };
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.conference = true;
  // debugging aid: NF.CONF3D.tex('out|day-overcast-park') -> the cached canvas
  NF.CONF3D = {
    tex: (k) => {
      T = W3.T();
      const [kind, a] = k.split('|');
      if (kind === 'out') return outsideTex(a);
      if (kind === 'rug') return rugTex(a.split(','));
      if (kind === 'herring') return herringbone(a);
      return TX.get(k);
    },
  };
})();
