/* WW2 Chronicle — radio and speech wide shots, rebuilt in 3D.
   Every radio and speech scene gets its own set: a London parlour with a wireless and a coal
   fire, a French kitchen, an American living room with a console set, a German flat with a
   Volksempfänger, Chequers, a tunnel on Corregidor, a cellar in Stalingrad, Moscow streets under
   loudspeakers, Red Square on Victory night, the Imperial Palace plaza; the Kroll Opera House,
   the Commons and the Lords, the Capitol, beer hall and Sportpalast, Guildhall, balconies and
   squares. Wide segments (and the speech kit's crowd-reaction inserts) are rendered here with two
   or three camera set-ups per scene; close-ups and the listener inserts keep the flat kit's bust
   but stand it in front of the real set, rendered from in front of the speaker (whose figure is
   hidden) and thrown out of focus. Some scenes change place half-way (an 'alt' set: the same
   evening elsewhere). Exposure is measured once per camera set-up when a set is built (tone-
   mapping exposure before the curve, a small trim after it). Every frame is a pure function of
   scene time. Party symbols are never drawn. Table of scenes: RADIO / SPEECH near the end. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF && NF.KITS;
  const W3 = NF && NF.W3;
  if (!K || !W3 || !K.radio || !K.speech) return;
  const W = NF.W, H = NF.H;
  const baseRadio = K.radio, baseSpeech = K.speech;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady() && !!W3.crowd && !!W3.people;
  const REACT3D = true; // the speech kit's crowd-reaction insert is shot in the 3D venue as well
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const hh = (n) => W3.hash(n);
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
  // a random number snapped to n levels: crowds then share a few dozen looks and instance well
  const qr = (r, n = 12) => (Math.floor(r * n) + 0.5) / n;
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
  const mix = (a, b, k) => {
    const c = new T.Color(a);
    c.lerp(new T.Color(b), k);
    return '#' + c.getHexString();
  };
  const rgbOf = (hex) => {
    const c = new T.Color(hex);
    return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
  };

  /* ------------------------------------------------------------------ canvas textures */
  const TX = new Map();
  function texOf(key, w, h, draw, o = {}) {
    if (TX.has(key)) return TX.get(key);
    const c = mk(w, h), g = c.getContext('2d');
    let s = 7;
    for (let i = 0; i < key.length; i++) s = (s * 31 + key.charCodeAt(i)) >>> 0;
    const R = W3.rng(s + (o.seed || 0));
    const bc = o.bump ? mk(w, h) : null;
    if (bc) {
      const b = bc.getContext('2d');
      b.fillStyle = '#808080';
      b.fillRect(0, 0, w, h);
    }
    draw(g, w, h, R, bc ? bc.getContext('2d') : null);
    const map = new T.CanvasTexture(c);
    map.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    let bump = null;
    if (bc) {
      bump = new T.CanvasTexture(bc);
      bump.colorSpace = T.NoColorSpace;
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
  // soft blotches, wrapped so the tile stays seamless
  function blotch(g, w, h, R, n, rgba, r0, r1) {
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, r = r0 + R() * (r1 - r0);
      for (const ox of [-w, 0, w])
        for (const oy of [-h, 0, h]) {
          const X = x + ox, Y = y + oy;
          if (X + r < 0 || X - r > w || Y + r < 0 || Y - r > h) continue;
          const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
          gr.addColorStop(0, rgba);
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(X - r, Y - r, 2 * r, 2 * r);
        }
    }
  }
  // draw fn at (x, y) and its wrapped copies
  function wrapDraw(g, w, h, x, y, fn) {
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        g.save();
        g.translate(x + ox, y + oy);
        fn(g);
        g.restore();
      }
  }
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
  // a five-petal flower with two leaves (wallpaper and chintz)
  function sprig(g, s, flower, leaf, R) {
    g.strokeStyle = leaf;
    g.lineWidth = 1.6 * s;
    g.beginPath();
    g.moveTo(0, 10 * s);
    g.quadraticCurveTo(3 * s, 0, 0, -6 * s);
    g.stroke();
    g.fillStyle = leaf;
    for (const d of [-1, 1]) {
      g.save();
      g.translate(d * 2 * s, 4 * s);
      g.rotate(d * 0.9);
      g.beginPath();
      g.ellipse(0, 0, 5 * s, 2 * s, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.fillStyle = flower;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      g.beginPath();
      g.arc(Math.cos(a) * 3.2 * s, -8 * s + Math.sin(a) * 3.2 * s, 2.6 * s, 0, TAU);
      g.fill();
    }
    g.fillStyle = 'rgba(255,230,160,0.6)';
    g.beginPath();
    g.arc(0, -8 * s, 1.4 * s, 0, TAU);
    g.fill();
  }
  // a cabbage rose (chintz, wallpaper): spiralling petals
  function rose(g, s, col, dark, leaf, R) {
    g.fillStyle = leaf;
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i / 4) * TAU + R() * 0.8);
      g.beginPath();
      g.ellipse(18 * s, 0, 14 * s, 6 * s, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    for (let k = 0; k < 5; k++) {
      const r = (16 - k * 3) * s;
      g.fillStyle = k % 2 ? dark : col;
      g.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * TAU + k;
        const rr = r * (0.85 + 0.15 * Math.sin(a * 5 + k));
        i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.fill();
    }
  }
  /* wallpaper: one tile = 0.53 m square (a standard roll width) */
  function wallpaperTex(style, bg, fg, acc) {
    return texOf('wp|' + style + bg + fg + (acc || ''), 512, 512, (g, w, h, R, b) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 9000, '0,0,0', 0, 0.035, 1, 2);
      noiseSpecks(g, w, h, R, 3000, '255,250,235', 0, 0.03, 1, 2);
      if (style === 'stripe') {
        for (let x = 0; x < w; x += 64) {
          g.fillStyle = fg;
          g.globalAlpha = 0.32;
          g.fillRect(x + 8, 0, 22, h);
          g.globalAlpha = 0.22;
          g.fillRect(x + 36, 0, 3, h);
          g.fillRect(x + 44, 0, 3, h);
        }
        g.globalAlpha = 1;
      } else if (style === 'sprig') {
        g.globalAlpha = 0.5;
        for (let r = 0; r < 6; r++)
          for (let c = 0; c < 6; c++) {
            const x = c * 85.3 + 42, y = r * 85.3 + 30 + (c % 2) * 42;
            wrapDraw(g, w, h, x, y, (q) => {
              q.rotate((R() - 0.5) * 0.8);
              sprig(q, 1.5, acc || fg, fg, R);
            });
          }
        g.globalAlpha = 1;
      } else if (style === 'roses') {
        g.globalAlpha = 0.45;
        for (let r = 0; r < 4; r++)
          for (let c = 0; c < 4; c++) {
            const x = c * 128 + 64, y = r * 128 + 50 + (c % 2) * 64;
            wrapDraw(g, w, h, x, y, (q) => rose(q, 1.05, acc || '#8a4a44', shade(acc || '#8a4a44', 0.7), fg, R));
            wrapDraw(g, w, h, x + 64, y + 40, (q) => sprig(q, 0.9, acc || fg, fg, R));
          }
        g.globalAlpha = 1;
        // faint trellis ground behind the roses
        g.strokeStyle = fg;
        g.globalAlpha = 0.1;
        g.lineWidth = 2;
        for (let k = -8; k < 16; k++) {
          g.beginPath();
          g.moveTo(k * 64, 0);
          g.lineTo(k * 64 + h, h);
          g.stroke();
        }
        g.globalAlpha = 1;
      } else if (style === 'trellis') {
        g.strokeStyle = fg;
        g.globalAlpha = 0.3;
        g.lineWidth = 3;
        for (let k = -8; k < 16; k++) {
          g.beginPath();
          g.moveTo(k * 64, 0);
          g.lineTo(k * 64 + h, h);
          g.moveTo(k * 64, 0);
          g.lineTo(k * 64 - h, h);
          g.stroke();
        }
        g.globalAlpha = 1;
        for (let r = 0; r < 8; r++)
          for (let c = 0; c < 8; c++) {
            g.fillStyle = acc || fg;
            g.beginPath();
            g.arc(c * 64 + (r % 2) * 32, r * 64, 5, 0, TAU);
            g.fill();
          }
      } else if (style === 'deco') {
        for (let c = 0; c < 4; c++) {
          const x = c * 128 + 64;
          g.fillStyle = fg;
          g.globalAlpha = 0.25;
          g.fillRect(x - 3, 0, 6, h);
          g.globalAlpha = 0.45;
          for (let r = 0; r < 4; r++) {
            const y = r * 128 + (c % 2) * 64 + 64;
            g.beginPath();
            g.moveTo(x, y);
            for (let i = 0; i <= 8; i++) {
              const a = -Math.PI + (i / 8) * Math.PI;
              g.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
            }
            g.closePath();
            g.fill();
          }
        }
        g.globalAlpha = 1;
      } else if (style === 'damask') {
        const s = 128;
        g.fillStyle = fg;
        g.globalAlpha = 0.35;
        for (let yy = 0; yy < h + s; yy += s)
          for (let xx = 0; xx < w + s; xx += s) {
            const cx = xx + (Math.floor(yy / s) % 2) * s * 0.5, cy = yy;
            g.beginPath();
            g.moveTo(cx, cy - s * 0.46);
            g.bezierCurveTo(cx + s * 0.34, cy - s * 0.2, cx + s * 0.34, cy + s * 0.2, cx, cy + s * 0.46);
            g.bezierCurveTo(cx - s * 0.34, cy + s * 0.2, cx - s * 0.34, cy - s * 0.2, cx, cy - s * 0.46);
            g.fill();
          }
        g.globalAlpha = 1;
      }
      // paper seam, sun fade and grime
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(0, 0, 2, h);
      blotch(g, w, h, R, 16, 'rgba(40,26,10,0.07)', 40, 180);
      blotch(g, w, h, R, 10, 'rgba(255,245,220,0.05)', 40, 160);
      if (b) {
        b.fillStyle = '#7a7a7a';
        b.fillRect(0, 0, 2, h);
      }
    }, { bump: true });
  }
  // plaster or distemper: soft mottling, hairline cracks
  function plasterTex(col, crack) {
    return texOf('plaster|' + col + (crack || ''), 512, 512, (g, w, h, R) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      blotch(g, w, h, R, 50, 'rgba(0,0,0,0.05)', 30, 140);
      blotch(g, w, h, R, 30, 'rgba(255,255,255,0.04)', 30, 140);
      noiseSpecks(g, w, h, R, 6000, '0,0,0', 0, 0.06, 1, 2);
      if (crack)
        for (let i = 0; i < crack; i++) {
          g.strokeStyle = `rgba(0,0,0,${0.12 + R() * 0.2})`;
          g.lineWidth = 0.8;
          let x = R() * w, y = R() * h;
          g.beginPath();
          g.moveTo(x, y);
          for (let k = 0; k < 8; k++) {
            x += (R() - 0.5) * 40;
            y += R() * 30;
            g.lineTo(x, y);
          }
          g.stroke();
        }
    });
  }
  // raw concrete with shuttering lines
  function concreteTex(col) {
    return texOf('concrete|' + (col || ''), 512, 512, (g, w, h, R) => {
      g.fillStyle = col || '#5c5a54';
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
      for (let i = 0; i < 18; i++) {
        const x = R() * w, y = R() * h, l = 40 + R() * 200;
        const gr = g.createLinearGradient(0, y, 0, y + l);
        gr.addColorStop(0, `rgba(40,30,20,${0.1 + R() * 0.2})`);
        gr.addColorStop(1, 'rgba(40,30,20,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, 2 + R() * 5, l);
      }
    });
  }
  // brick: one tile = 2 m x 2 m (32 courses)
  function brickTex(col, mortar, o = {}) {
    return texOf('brick|' + col + mortar + JSON.stringify(o), 1024, 1024, (g, w, h, R, b) => {
      g.fillStyle = mortar;
      g.fillRect(0, 0, w, h);
      const ch = 32, bw = 110;
      const base = rgbOf(col);
      for (let r = 0; r < h / ch; r++) {
        const off = (r % 2) * (bw / 2);
        for (let k = -1; k < w / bw + 1; k++) {
          const x = k * bw + off, y = r * ch;
          const v = 0.72 + R() * 0.5 - (R() < 0.1 ? 0.25 : 0);
          const c = base.map((q, i) => Math.min(255, Math.round(q * v * (i === 0 ? 1 + (R() - 0.5) * 0.12 : 1))));
          g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
          g.fillRect(x + 3, y + 3, bw - 6, ch - 6);
          for (let q = 0; q < 10; q++) {
            g.fillStyle = `rgba(0,0,0,${R() * 0.14})`;
            g.fillRect(x + 3 + R() * (bw - 10), y + 3 + R() * (ch - 8), 2 + R() * 8, 1 + R() * 3);
          }
          b.fillStyle = '#b8b8b8';
          b.fillRect(x + 3, y + 3, bw - 6, ch - 6);
        }
      }
      blotch(g, w, h, R, 40, `rgba(0,0,0,${o.soot || 0.12})`, 30, 180);
      if (o.lime) blotch(g, w, h, R, 30, 'rgba(230,225,210,0.18)', 20, 120);
    }, { bump: true });
  }
  // floorboards: one tile = 2 m, 8 boards
  function boardsTex(tone, n = 8) {
    return texOf('boards|' + tone + n, 1024, 1024, (g, w, h, R, b) => {
      const base = rgbOf(tone);
      for (let i = 0; i < n; i++) {
        const v = 0.8 + R() * 0.3;
        grain(g, 0, (i * h) / n, w, h / n - 3, base.map((q) => Math.min(255, Math.round(q * v))), R, false);
        g.fillStyle = 'rgba(0,0,0,0.8)';
        g.fillRect(0, ((i + 1) * h) / n - 3, w, 3);
        // butt joints and nails
        for (let k = 0; k < 2; k++) {
          const x = R() * w;
          g.fillRect(x, (i * h) / n, 3, h / n);
          g.fillStyle = 'rgba(0,0,0,0.6)';
          g.fillRect(x + 8, (i * h) / n + 10, 3, 3);
          g.fillRect(x + 8, ((i + 1) * h) / n - 16, 3, 3);
          g.fillStyle = 'rgba(0,0,0,0.8)';
        }
        b.fillStyle = '#404040';
        b.fillRect(0, ((i + 1) * h) / n - 3, w, 3);
      }
      blotch(g, w, h, R, 24, 'rgba(0,0,0,0.12)', 60, 220);
      blotch(g, w, h, R, 10, 'rgba(255,230,190,0.05)', 80, 220);
    }, { bump: true });
  }
  // parquet herringbone: one tile = 2 m
  function herringTex(tone) {
    return texOf('herring|' + tone, 1024, 1024, (g, w, h, R) => {
      const base = rgbOf(tone);
      g.fillStyle = '#140c06';
      g.fillRect(0, 0, w, h);
      const ppm = w / 2, pw = 0.07 * ppm, pl = 0.42 * ppm;
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate(Math.PI / 4);
      const span = w * 0.8;
      for (let row = -span; row < span; row += pl)
        for (let col = -span, k = 0; col < span; col += pw, k++) {
          const flip = k % 2;
          const v = 0.78 + R() * 0.36;
          const c = base.map((q) => Math.min(255, Math.round(q * v)));
          g.save();
          g.translate(col, row + (flip ? pl / 2 : 0));
          if (flip) g.rotate(Math.PI / 2);
          grain(g, 0.8, 0.8, flip ? pl - 1.6 : pw - 1.6, flip ? pw - 1.6 : pl - 1.6, c, R, !flip);
          g.restore();
        }
      g.restore();
      blotch(g, w, h, R, 18, 'rgba(0,0,0,0.14)', 60, 240);
    });
  }
  // linoleum: printed tiles, worn paths
  function linoTex(a, b2, kind) {
    return texOf('lino|' + a + b2 + kind, 512, 512, (g, w, h, R) => {
      const n = kind === 'small' ? 8 : 4, s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = (i + j) % 2 ? a : b2;
          g.fillRect(i * s, j * s, s, s);
        }
      noiseSpecks(g, w, h, R, 12000, '0,0,0', 0, 0.08, 1, 2);
      noiseSpecks(g, w, h, R, 5000, '255,255,255', 0, 0.05, 1, 2);
      blotch(g, w, h, R, 20, 'rgba(60,40,20,0.12)', 40, 160);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.lineWidth = 1.5;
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
  // hexagonal terracotta tiles (tomettes): one tile = ~0.9 m
  function tomettesTex() {
    return texOf('tomettes', 512, 512, (g, w, h, R, b) => {
      g.fillStyle = '#2a1a12';
      g.fillRect(0, 0, w, h);
      const r = 32, dx = r * Math.sqrt(3), dy = r * 1.5;
      for (let row = -1; row < h / dy + 1; row++)
        for (let col = -1; col < w / dx + 1; col++) {
          const x = col * dx + (row % 2 ? dx / 2 : 0), y = row * dy;
          const v = 0.75 + R() * 0.4;
          const c = [150 * v, 72 * v, 46 * v].map((q) => Math.round(Math.min(255, q)));
          wrapDraw(g, w, h, 0, 0, (q) => {
            q.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = Math.PI / 6 + (i / 6) * TAU;
              q.lineTo(x + Math.cos(a) * (r - 2.5), y + Math.sin(a) * (r - 2.5));
            }
            q.closePath();
            q.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
            q.fill();
          });
          b.fillStyle = '#b0b0b0';
          b.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 6 + (i / 6) * TAU;
            b.lineTo(x + Math.cos(a) * (r - 2.5), y + Math.sin(a) * (r - 2.5));
          }
          b.fill();
        }
      noiseSpecks(g, w, h, R, 8000, '0,0,0', 0, 0.1, 1, 2);
      blotch(g, w, h, R, 20, 'rgba(255,220,180,0.06)', 30, 120);
      blotch(g, w, h, R, 20, 'rgba(0,0,0,0.12)', 30, 140);
    }, { bump: true });
  }
  // glazed wall tiles (kitchens, fireplaces): one tile = 0.6 m
  function glazedTex(col, grout, kind) {
    return texOf('glazed|' + col + grout + (kind || ''), 512, 512, (g, w, h, R, b) => {
      g.fillStyle = grout;
      g.fillRect(0, 0, w, h);
      const metro = kind === 'metro';
      const tw = metro ? 128 : 85.33, th = metro ? 64 : 85.33;
      for (let r = 0; r < h / th; r++)
        for (let c = -1; c < w / tw + 1; c++) {
          const x = c * tw + (metro && r % 2 ? tw / 2 : 0), y = r * th;
          const v = 0.9 + R() * 0.16;
          const base = rgbOf(col).map((q) => Math.min(255, Math.round(q * v)));
          const gr = g.createLinearGradient(x, y, x + tw, y + th);
          gr.addColorStop(0, `rgb(${base.map((q) => Math.min(255, q + 18)).join(',')})`);
          gr.addColorStop(1, `rgb(${base.join(',')})`);
          g.fillStyle = gr;
          g.fillRect(x + 2, y + 2, tw - 4, th - 4);
          b.fillStyle = '#a0a0a0';
          b.fillRect(x + 2, y + 2, tw - 4, th - 4);
          if (kind === 'deco' && (r + c) % 3 === 0) {
            g.fillStyle = 'rgba(40,60,50,0.4)';
            g.beginPath();
            g.arc(x + tw / 2, y + th / 2, tw * 0.25, 0, TAU);
            g.fill();
          }
        }
      blotch(g, w, h, R, 16, 'rgba(60,40,20,0.08)', 30, 120);
      noiseSpecks(g, w, h, R, 2000, '0,0,0', 0, 0.06, 1, 2);
    }, { bump: true });
  }
  // fabrics: chintz, velour, tweed, check, blackout, lace
  function fabricTex(kind, col, fg, acc) {
    return texOf('fab|' + kind + col + (fg || '') + (acc || ''), 256, 256, (g, w, h, R) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      if (kind === 'chintz') {
        for (let r = 0; r < 2; r++)
          for (let c = 0; c < 2; c++) wrapDraw(g, w, h, c * 128 + 64, r * 128 + 60 + (c % 2) * 64, (q) => rose(q, 1.2, acc || '#8a4a44', shade(acc || '#8a4a44', 0.7), fg || '#4a5a3a', R));
      } else if (kind === 'check') {
        const s = 32;
        g.fillStyle = fg ? mix(fg, col, 0.25) : '#c8c0b0';
        for (let i = 0; i < w / s; i++)
          for (let j = 0; j < h / s; j++) {
            if ((i + j) % 2) g.fillRect(i * s, j * s, s, s);
          }
        g.fillStyle = 'rgba(255,255,255,0.12)';
        for (let i = 0; i < w / s; i += 2) g.fillRect(i * s, 0, s, h);
      } else if (kind === 'stripe') {
        g.fillStyle = fg || '#c8b890';
        for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 10, h);
      } else if (kind === 'tweed') {
        for (let i = 0; i < 9000; i++) {
          g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.1)';
          g.fillRect(R() * w, R() * h, 1 + R() * 3, 1);
        }
      }
      // weave
      for (let y = 0; y < h; y += 2) {
        g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.05})`;
        g.fillRect(0, y, w, 1);
      }
      for (let x = 0; x < w; x += 2) {
        g.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.04})`;
        g.fillRect(x, 0, 1, h);
      }
      noiseSpecks(g, w, h, R, 3000, '0,0,0', 0, 0.08, 1, 2);
      blotch(g, w, h, R, 6, 'rgba(0,0,0,0.08)', 30, 90);
    });
  }
  function laceTex() {
    return texOf('lace', 256, 256, (g, w, h, R) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(235,230,215,0.55)';
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out';
      for (let r = 0; r < 8; r++)
        for (let c = 0; c < 8; c++) {
          g.beginPath();
          g.arc(c * 32 + 16 + (r % 2) * 16, r * 32 + 16, 7 + R() * 3, 0, TAU);
          g.fill();
        }
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = 'rgba(245,240,228,0.8)';
      g.lineWidth = 2;
      for (let r = 0; r < 8; r++)
        for (let c = 0; c < 8; c++) {
          g.beginPath();
          g.arc(c * 32 + 16 + (r % 2) * 16, r * 32 + 16, 10, 0, TAU);
          g.stroke();
        }
    });
  }
  // an oriental or rag rug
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
      g.fillStyle = motif;
      g.globalAlpha = 0.55;
      for (let x = 40; x < w - 20; x += 34) {
        for (const y of [47, h - 47]) {
          g.beginPath();
          g.moveTo(x, y - 11);
          g.lineTo(x + 10, y);
          g.lineTo(x, y + 11);
          g.lineTo(x - 10, y);
          g.fill();
        }
      }
      g.globalAlpha = 0.3;
      for (let y = 100; y < h - 90; y += 40)
        for (let x = 100 + ((y / 40) % 2) * 20; x < w - 90; x += 40) {
          g.fillStyle = R() < 0.5 ? motif : ink;
          g.fillRect(x, y, 6, 6);
        }
      g.globalAlpha = 0.45;
      const cx = w / 2, cy = h / 2;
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
      blotch(g, w, h, R, 8, 'rgba(255,240,220,0.06)', 80, 260);
    });
  }
  function ragRugTex(cols) {
    return texOf('rag|' + cols.join(), 512, 512, (g, w, h, R) => {
      g.fillStyle = cols[0];
      g.fillRect(0, 0, w, h);
      for (let r = 250; r > 4; r -= 9) {
        g.strokeStyle = cols[Math.floor(R() * cols.length)];
        g.lineWidth = 8;
        g.beginPath();
        g.ellipse(w / 2, h / 2, r, r * 0.98, 0, 0, TAU);
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.lineWidth = 1;
        g.stroke();
      }
      noiseSpecks(g, w, h, R, 9000, '0,0,0', 0, 0.12, 1, 2);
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
      g.fillStyle = 'rgba(0,0,0,0.05)';
      g.fillRect(w / 2 - 1, 0, 2, h);
      g.fillRect(0, h / 2 - 1, w, 2);
    });
  }
  function woodTex(tone) {
    return texOf('wood|' + tone, 512, 512, (g, w, h, R) => {
      grain(g, 0, 0, w, h, rgbOf(tone), R, true);
      blotch(g, w, h, R, 10, 'rgba(0,0,0,0.1)', 40, 160);
    });
  }
  // a painting or framed photograph under glass
  function paintingTex(kind, seed) {
    return texOf('paint|' + kind + seed, 256, kind === 'portrait' || kind === 'photo' ? 320 : 192, (g, w, h, R) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      if (kind === 'portrait' || kind === 'photo') {
        const photo = kind === 'photo';
        gr.addColorStop(0, photo ? '#8a8478' : '#2a2216');
        gr.addColorStop(1, photo ? '#4a4640' : '#0e0a06');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
        g.fillStyle = photo ? '#26241f' : '#0a0806';
        g.beginPath();
        g.ellipse(w / 2, h * 0.95, w * 0.42, h * 0.42, 0, 0, TAU);
        g.fill();
        const fg = g.createRadialGradient(w / 2 - 6, h * 0.36, 4, w / 2, h * 0.38, w * 0.16);
        fg.addColorStop(0, photo ? '#d8d0c0' : '#c8a282');
        fg.addColorStop(1, photo ? '#5a5650' : '#4a3222');
        g.fillStyle = fg;
        g.beginPath();
        g.ellipse(w / 2, h * 0.38, w * 0.12, h * 0.13, 0, 0, TAU);
        g.fill();
        if (photo) {
          // a peaked cap: the son at the front
          g.fillStyle = '#2a2822';
          g.fillRect(w / 2 - w * 0.15, h * 0.22, w * 0.3, h * 0.07);
          g.fillStyle = 'rgba(255,255,255,0.08)';
          g.fillRect(0, 0, w, h);
        }
      } else {
        gr.addColorStop(0, kind === 'sea' ? '#7a8488' : '#7a7058');
        gr.addColorStop(0.55, kind === 'sea' ? '#4a5a60' : '#4a4030');
        gr.addColorStop(1, '#1a160e');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
        blotch(g, w, h * 0.5, R, 14, 'rgba(230,210,170,0.2)', 10, 50);
        g.fillStyle = '#1a150c';
        g.beginPath();
        g.moveTo(0, h * 0.64);
        for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.64 - Math.sin(x * 0.03 + seed) * 8 - R() * 6);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.fill();
        for (let i = 0; i < 5; i++) {
          g.fillStyle = 'rgba(10,8,4,0.8)';
          const x = R() * w;
          g.beginPath();
          g.ellipse(x, h * 0.6, 10 + R() * 14, 22 + R() * 14, 0, 0, TAU);
          g.fill();
        }
      }
      noiseSpecks(g, w, h, R, 3000, '255,230,190', 0, 0.05, 1, 3);
      g.fillStyle = 'rgba(120,80,20,0.14)';
      g.fillRect(0, 0, w, h);
      const vg = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
    });
  }
  function booksTex(seed) {
    return texOf('books|' + (seed || 0), 512, 512, (g, w, h, R) => {
      g.fillStyle = '#120c08';
      g.fillRect(0, 0, w, h);
      const shelf = h / 4;
      for (let s = 0; s < 4; s++) {
        let x = 4;
        const y1 = (s + 1) * shelf - 10;
        while (x < w - 6) {
          const bw = 8 + R() * 16, bh = shelf * (0.6 + R() * 0.3);
          g.fillStyle = pick(['#4a1a14', '#2a3a2a', '#3a2a1a', '#1a2438', '#5a4a2a', '#2a1a10', '#6a5a44'], R());
          g.fillRect(x, y1 - bh, bw - 1, bh);
          g.fillStyle = 'rgba(210,180,110,0.45)';
          g.fillRect(x + 2, y1 - bh + 8, bw - 5, 2);
          g.fillRect(x + 2, y1 - 14, bw - 5, 2);
          x += bw;
        }
        g.fillStyle = '#2a1c10';
        g.fillRect(0, y1, w, 10);
      }
    });
  }
  // a printed sheet (newspaper, order paper) seen from a few metres
  function paperTex(i) {
    return texOf('paper|' + (i % 4), 256, 360, (g, w, h, R) => {
      g.fillStyle = '#dcd4c0';
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 3000, '90,70,40', 0, 0.06, 1, 3);
      g.fillStyle = 'rgba(30,26,20,0.55)';
      if (i % 2) g.fillRect(20, 20, w - 40, 26);
      for (let y = i % 2 ? 60 : 30; y < h - 30; y += 11) {
        if (R() < 0.08) continue;
        g.fillRect(28, y, 150 + R() * 50, 3);
      }
    });
  }
  // text on cloth, board or stone (banners, signs, dials)
  function textTex(text, o = {}) {
    const w = o.w || 1024, h = o.h || 160;
    return texOf('txt|' + text + JSON.stringify(o), w, h, (g, W2, H2, R) => {
      g.fillStyle = o.bg || '#1a1410';
      g.fillRect(0, 0, W2, H2);
      if (o.border) {
        g.strokeStyle = o.border;
        g.lineWidth = 6;
        g.strokeRect(12, 12, W2 - 24, H2 - 24);
      }
      let fs = o.size || Math.round(H2 * 0.6);
      const font = o.font || '"Source Sans 3", Arial, sans-serif';
      g.font = `${o.weight || 700} ${fs}px ${font}`;
      while (g.measureText(text).width > W2 * 0.92 && fs > 12) {
        fs -= 2;
        g.font = `${o.weight || 700} ${fs}px ${font}`;
      }
      g.fillStyle = o.fg || '#e8e0cc';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (o.spacing) g.letterSpacing = o.spacing + 'px';
      g.fillText(text, W2 / 2, H2 / 2 + fs * 0.05);
      if (o.age !== false) {
        noiseSpecks(g, W2, H2, R, (W2 * H2) / 180, '0,0,0', 0, 0.18, 1, 4);
        blotch(g, W2, H2, R, 8, 'rgba(0,0,0,0.12)', 20, 120);
      }
    });
  }

  /* ------------------------------------------------------------------ flags (state flags only) */
  function star5(g, x, y, r1, r2, rot = 0) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1;
      const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  }
  function unionJack(g, x0, y0, w, h) {
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, h);
    g.clip();
    g.fillStyle = '#1f2a60';
    g.fillRect(x0, y0, w, h);
    g.strokeStyle = '#ebe6da';
    g.lineWidth = h * 0.2;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + w, y0 + h);
    g.moveTo(x0 + w, y0);
    g.lineTo(x0, y0 + h);
    g.stroke();
    g.strokeStyle = '#b3202a';
    g.lineWidth = h * 0.066;
    // counterchanged red saltire (offset)
    const o = h * 0.033;
    g.beginPath();
    g.moveTo(x0, y0 - o);
    g.lineTo(x0 + w / 2, y0 + h / 2 - o);
    g.moveTo(x0 + w / 2, y0 + h / 2 + o);
    g.lineTo(x0 + w, y0 + h + o);
    g.moveTo(x0 + w + o * 2, y0);
    g.lineTo(x0 + w / 2 + o * 2, y0 + h / 2);
    g.moveTo(x0 + w / 2 - o * 2, y0 + h / 2);
    g.lineTo(x0 - o * 2, y0 + h);
    g.stroke();
    g.fillStyle = '#ebe6da';
    g.fillRect(x0 + w / 2 - h * 0.167, y0, h * 0.333, h);
    g.fillRect(x0, y0 + h / 2 - h * 0.167, w, h * 0.333);
    g.fillStyle = '#b3202a';
    g.fillRect(x0 + w / 2 - h * 0.1, y0, h * 0.2, h);
    g.fillRect(x0, y0 + h / 2 - h * 0.1, w, h * 0.2);
    g.restore();
  }
  function flagPaint(g, nat, w, h) {
    const F = (c, x, y, ww, hh2) => {
      g.fillStyle = c;
      g.fillRect(x, y, ww, hh2);
    };
    const V3 = (a, b, c) => [a, b, c].forEach((col, i) => F(col, (i * w) / 3, 0, w / 3 + 1, h));
    const H3 = (a, b, c) => [a, b, c].forEach((col, i) => F(col, 0, (i * h) / 3, w, h / 3 + 1));
    switch (nat) {
      case 'us': {
        for (let i = 0; i < 13; i++) F(i % 2 ? '#ebe6da' : '#a8202a', 0, (i * h) / 13, w, h / 13 + 1);
        const cw = w * 0.4, chh = (h * 7) / 13;
        F('#1f2a5c', 0, 0, cw, chh);
        g.fillStyle = '#ebe6da';
        for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) star5(g, cw * (0.07 + c * 0.123), chh * (0.1 + r * 0.16), h * 0.022, h * 0.009);
        break;
      }
      case 'uk':
        unionJack(g, 0, 0, w, h);
        break;
      case 'fr':
        V3('#233a8a', '#ebe6da', '#c0262e');
        break;
      case 'it': {
        V3('#2a7a3e', '#ebe6da', '#c0262e');
        // the royal arms of Savoy: red shield, white cross, blue border
        const sx = w / 2, sy = h * 0.5, sw = w * 0.13, sh2 = h * 0.36;
        const shield = (pad) => {
          g.beginPath();
          g.moveTo(sx - sw / 2 + pad, sy - sh2 / 2 + pad);
          g.lineTo(sx + sw / 2 - pad, sy - sh2 / 2 + pad);
          g.lineTo(sx + sw / 2 - pad, sy + sh2 * 0.1);
          g.quadraticCurveTo(sx + sw / 2 - pad, sy + sh2 / 2 - pad, sx, sy + sh2 / 2 - pad);
          g.quadraticCurveTo(sx - sw / 2 + pad, sy + sh2 / 2 - pad, sx - sw / 2 + pad, sy + sh2 * 0.1);
          g.closePath();
        };
        g.fillStyle = '#2a4aa0';
        shield(0);
        g.fill();
        g.fillStyle = '#c0262e';
        shield(sw * 0.1);
        g.fill();
        F('#ebe6da', sx - sw * 0.08, sy - sh2 * 0.38, sw * 0.16, sh2 * 0.76);
        F('#ebe6da', sx - sw * 0.34, sy - sh2 * 0.12, sw * 0.68, sh2 * 0.16);
        break;
      }
      case 'su': {
        F('#b01c20', 0, 0, w, h);
        g.fillStyle = '#e8c050';
        g.strokeStyle = '#e8c050';
        const cx = w * 0.14, cy = h * 0.3, s = h * 0.1;
        g.lineWidth = s * 0.28;
        g.beginPath();
        g.arc(cx + s * 0.1, cy, s * 0.8, -0.3, Math.PI * 0.95);
        g.stroke();
        g.save();
        g.translate(cx - s * 0.1, cy);
        g.rotate(-0.75);
        g.fillRect(-s * 0.1, -s * 0.9, s * 0.2, s * 1.7);
        g.fillRect(-s * 0.4, -s * 0.95, s * 0.8, s * 0.3);
        g.restore();
        g.lineWidth = s * 0.12;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? s * 0.18 : s * 0.42, a = (i * Math.PI) / 5 - Math.PI / 2;
          g.lineTo(cx + Math.cos(a) * r, cy - s * 1.6 + Math.sin(a) * r);
        }
        g.closePath();
        g.stroke();
        break;
      }
      case 'tr': {
        F('#c8102e', 0, 0, w, h);
        g.fillStyle = '#f2ece2';
        g.beginPath();
        g.arc(w * 0.4, h / 2, h * 0.25, 0, TAU);
        g.fill();
        g.fillStyle = '#c8102e';
        g.beginPath();
        g.arc(w * 0.425, h / 2, h * 0.2, 0, TAU);
        g.fill();
        g.fillStyle = '#f2ece2';
        star5(g, w * 0.545, h / 2, h * 0.125, h * 0.05, -Math.PI / 2 + 0.3);
        break;
      }
      case 'jp':
        F('#ebe6da', 0, 0, w, h);
        g.fillStyle = '#b8202a';
        g.beginPath();
        g.arc(w / 2, h / 2, h * 0.3, 0, TAU);
        g.fill();
        break;
      case 'vn':
        F('#c0201e', 0, 0, w, h);
        g.fillStyle = '#f4d030';
        star5(g, w / 2, h / 2, h * 0.3, h * 0.12);
        break;
      case 'inc': {
        // the Indian National Congress flag: saffron, white, green, the spinning wheel
        H3('#e0842c', '#ebe6da', '#2a7a3a');
        g.strokeStyle = '#2a3a7a';
        g.lineWidth = h * 0.025;
        const cx = w / 2, cy = h / 2, r = h * 0.12;
        g.beginPath();
        g.arc(cx - r * 0.5, cy, r, 0, TAU);
        g.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          g.beginPath();
          g.moveTo(cx - r * 0.5, cy);
          g.lineTo(cx - r * 0.5 + Math.cos(a) * r, cy + Math.sin(a) * r);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(cx - r * 0.5, cy + r);
        g.lineTo(cx + r * 1.6, cy + r);
        g.lineTo(cx + r * 1.6, cy - r * 0.2);
        g.stroke();
        break;
      }
      case 'ro':
        V3('#1a3a8a', '#f0c828', '#c01c28');
        break;
      case 'un': {
        F('#5a8ec8', 0, 0, w, h);
        g.strokeStyle = '#f2f0ea';
        g.lineWidth = h * 0.015;
        const cx = w / 2, cy = h * 0.47;
        for (const r of [0.08, 0.14, 0.2, 0.26]) {
          g.beginPath();
          g.arc(cx, cy, h * r, 0, TAU);
          g.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + Math.cos(a) * h * 0.26, cy + Math.sin(a) * h * 0.26);
          g.stroke();
        }
        for (const s of [-1, 1]) {
          g.beginPath();
          g.arc(cx, cy + h * 0.02, h * 0.33, Math.PI / 2 + s * 0.3, Math.PI / 2 + s * 1.9, s < 0);
          g.lineWidth = h * 0.03;
          g.stroke();
        }
        break;
      }
      case 'cn': {
        F('#c0201e', 0, 0, w, h);
        F('#1c2c78', 0, 0, w / 2, h / 2);
        g.fillStyle = '#f2f0ea';
        const cx = w / 4, cy = h / 4;
        g.beginPath();
        for (let i = 0; i < 24; i++) {
          const r = i % 2 ? h * 0.08 : h * 0.15, a = (i / 24) * TAU;
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        g.fill();
        break;
      }
      case 'nl':
        H3('#b0202e', '#ebe6da', '#233a80');
        break;
      case 'be':
        V3('#141414', '#f0c828', '#c8202a');
        break;
      case 'no':
        F('#b8202e', 0, 0, w, h);
        F('#ebe6da', w * 0.3, 0, w * 0.14, h);
        F('#ebe6da', 0, h * 0.4, w, h * 0.2);
        F('#1c2a6a', w * 0.33, 0, w * 0.08, h);
        F('#1c2a6a', 0, h * 0.45, w, h * 0.1);
        break;
      case 'gr':
        for (let i = 0; i < 9; i++) F(i % 2 ? '#ebe6da' : '#2a5ca8', 0, (i * h) / 9, w, h / 9 + 1);
        F('#2a5ca8', 0, 0, w * 0.37, (h * 5) / 9);
        F('#ebe6da', w * 0.15, 0, w * 0.07, (h * 5) / 9);
        F('#ebe6da', 0, h * 0.22, w * 0.37, h / 9);
        break;
      case 'br': {
        F('#2a8a3a', 0, 0, w, h);
        g.fillStyle = '#f0d028';
        g.beginPath();
        g.moveTo(w * 0.08, h / 2);
        g.lineTo(w / 2, h * 0.1);
        g.lineTo(w * 0.92, h / 2);
        g.lineTo(w / 2, h * 0.9);
        g.fill();
        g.fillStyle = '#1c2a78';
        g.beginPath();
        g.arc(w / 2, h / 2, h * 0.24, 0, TAU);
        g.fill();
        break;
      }
      case 'ca':
      case 'au':
      case 'nz': {
        F(nat === 'ca' ? '#b8202a' : '#1f2a60', 0, 0, w, h);
        unionJack(g, 0, 0, w / 2, h / 2);
        g.fillStyle = nat === 'ca' ? '#d8c8a0' : nat === 'nz' ? '#c0202a' : '#ebe6da';
        if (nat === 'ca') g.fillRect(w * 0.66, h * 0.36, w * 0.12, h * 0.3);
        else for (const [x, y] of [[0.75, 0.25], [0.65, 0.5], [0.85, 0.45], [0.75, 0.78]]) star5(g, w * x, h * y, h * 0.06, h * 0.025);
        break;
      }
      case 'mx':
        V3('#1c6a3a', '#ebe6da', '#c0262e');
        g.fillStyle = '#6a4a2a';
        g.beginPath();
        g.arc(w / 2, h / 2, h * 0.1, 0, TAU);
        g.fill();
        break;
      case 'ph':
        F('#1c2c80', 0, 0, w, h / 2);
        F('#c0202a', 0, h / 2, w, h / 2);
        g.fillStyle = '#ebe6da';
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(w * 0.43, h / 2);
        g.lineTo(0, h);
        g.fill();
        g.fillStyle = '#f0c828';
        g.beginPath();
        g.arc(w * 0.14, h / 2, h * 0.08, 0, TAU);
        g.fill();
        break;
      case 'cz':
        F('#ebe6da', 0, 0, w, h / 2);
        F('#c0202a', 0, h / 2, w, h / 2);
        g.fillStyle = '#1c3a80';
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(w / 2, h / 2);
        g.lineTo(0, h);
        g.fill();
        break;
      case 'yu':
        H3('#1c3a8a', '#ebe6da', '#c0202a');
        break;
      case 'pl':
        F('#ebe6da', 0, 0, w, h / 2);
        F('#c0202a', 0, h / 2, w, h / 2);
        break;
      case 'red':
        F('#8a1414', 0, 0, w, h);
        break;
      default:
        F('#5a5048', 0, 0, w, h);
    }
  }
  function flagTex(nat) {
    return texOf('flag|' + nat, 256, 160, (g, w, h, R) => {
      flagPaint(g, nat, w, h);
      noiseSpecks(g, w, h, R, 1500, '0,0,0', 0, 0.08, 1, 2);
      for (let y = 0; y < h; y += 2) {
        g.fillStyle = 'rgba(0,0,0,0.03)';
        g.fillRect(0, y, w, 1);
      }
    });
  }
  /* waving cloth: displacement in the vertex shader, driven by one shared time uniform */
  const WAVE_T = { value: 0 };
  function waveMat(map, o = {}) {
    const m = new T.MeshStandardMaterial({ map, roughness: o.rough || 0.85, side: T.DoubleSide, color: o.color || '#ffffff' });
    const amp = o.amp == null ? 0.12 : o.amp, freq = o.freq || 6, speed = o.speed || 3;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWT = WAVE_T;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWT;')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          float wu = uv.x;
          float wph = modelMatrix[3][0] * 0.37 + modelMatrix[3][2] * 0.23 + modelMatrix[3][1] * 0.11;
          float warg = wu * ${freq.toFixed(2)} - uWT * ${speed.toFixed(2)} + wph + uv.y * 1.3;
          float wdz = ${amp.toFixed(3)} * (cos(warg) * ${freq.toFixed(2)} * wu + sin(warg));
          objectNormal = normalize(objectNormal + vec3(-wdz, 0.0, 0.0));`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed.z += sin(warg) * ${amp.toFixed(3)} * wu;
          transformed.y -= wu * wu * ${(amp * 0.5).toFixed(3)};`
        );
    };
    m.customProgramCacheKey = () => 'wave' + amp + freq + speed;
    return m;
  }
  // a flag on a pole (outdoor, waving) — the pole base at (0,0,0), flag toward +x
  function flagOnPole(nat, o = {}) {
    const g = new T.Group();
    const L = o.len || 6, fw = o.fw || 1.8, fh = o.fh || fw * 0.62;
    const pole = new T.Mesh(new T.CylinderGeometry(o.r || 0.035, (o.r || 0.035) * 1.3, L, 8), o.poleMat || mat({ color: '#d8d4cc', roughness: 0.5, metalness: 0.3 }));
    pole.position.y = L / 2;
    pole.castShadow = true;
    g.add(pole);
    const fg = new T.PlaneGeometry(fw, fh, 14, 6);
    fg.translate(fw / 2, 0, 0);
    const fl = new T.Mesh(fg, waveMat(flagTex(nat).map, { amp: o.amp == null ? 0.14 : o.amp, speed: o.speed }));
    fl.position.set(0.03, L - fh / 2 - 0.08, 0);
    fl.castShadow = !!o.shadow;
    g.add(fl);
    const knob = new T.Mesh(new T.SphereGeometry((o.r || 0.035) * 2, 10, 8), mat({ color: '#c8a050', metalness: 0.9, roughness: 0.3 }));
    knob.position.y = L + 0.03;
    g.add(knob);
    return g;
  }
  // a flag hanging straight down from a bar (indoors, on a building front), in soft folds
  function hangingFlag(nat, w, h, o = {}) {
    const geo = new T.PlaneGeometry(w, h, Math.max(8, Math.round(w * 10)), 4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5;
      p.setZ(i, Math.sin(u * (o.folds || 5) * TAU) * (o.amp || 0.03) * (0.6 + 0.4 * (1 - v)));
    }
    geo.computeVertexNormals();
    let map = flagTex(nat).map;
    if (o.vertical) {
      map = map.clone();
      map.center.set(0.5, 0.5);
      map.rotation = Math.PI / 2;
      map.needsUpdate = true;
    }
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: 0.9, side: T.DoubleSide }));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /* ------------------------------------------------------------------ views through windows (out of focus) */
  function viewTex(kind, time, o = {}) {
    return texOf('view|' + kind + '|' + time + JSON.stringify(o), 1024, 512, (g, w, h, R) => {
      const night = time === 'night', dusk = time === 'dusk', snow = !!o.snow;
      const gr = g.createLinearGradient(0, 0, 0, h * 0.7);
      if (night) {
        gr.addColorStop(0, '#04060c');
        gr.addColorStop(1, o.glow || '#141a26');
      } else if (dusk) {
        gr.addColorStop(0, '#1c2438');
        gr.addColorStop(0.7, '#6a5a6a');
        gr.addColorStop(1, '#c08a62');
      } else if (snow) {
        gr.addColorStop(0, '#8a9098');
        gr.addColorStop(1, '#c8ccd0');
      } else if (o.sun) {
        gr.addColorStop(0, '#8aa0b8');
        gr.addColorStop(1, '#e8e4d8');
      } else {
        gr.addColorStop(0, '#6a727c');
        gr.addColorStop(1, '#b4b8bc');
      }
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      if (!night) blotch(g, w, h * 0.5, R, 26, dusk ? 'rgba(40,30,50,0.25)' : 'rgba(255,255,255,0.14)', 40, 160);
      const hz = h * 0.72; // street level
      const winCol = () => {
        if (night) return o.lit && R() < o.lit ? `rgba(255,${180 + R() * 50},${100 + R() * 40},${0.6 + R() * 0.4})` : 'rgba(0,0,0,0.5)';
        if (dusk) return o.lit && R() < o.lit ? `rgba(255,${190 + R() * 40},120,0.8)` : 'rgba(20,20,30,0.6)';
        return `rgba(${20 + R() * 20},${22 + R() * 20},${28 + R() * 20},0.75)`;
      };
      const wallC = night ? '#07080b' : dusk ? '#2a2226' : snow ? '#6a625a' : o.sun ? '#8a7a66' : '#5a524a';
      if (kind === 'terrace' || kind === 'berlin' || kind === 'paris' || kind === 'city' || kind === 'bucharest') {
        const floors = kind === 'terrace' ? 2 : kind === 'city' ? 5 : 4;
        const fh = kind === 'terrace' ? 95 : 70;
        let x = -20;
        while (x < w) {
          const bw = kind === 'terrace' ? 150 : 220 + R() * 120;
          const top = hz - floors * fh - 30 - (kind === 'terrace' ? 0 : R() * 30);
          const tint = kind === 'terrace' ? (night ? '#08080a' : mix(wallC, '#6a4a3a', 0.4)) : kind === 'paris' ? (night ? '#0a0a0c' : mix(wallC, '#a8a090', 0.5)) : mix(wallC, R() < 0.5 ? '#3a3a40' : '#5a4a40', 0.3);
          g.fillStyle = tint;
          g.fillRect(x, top, bw + 2, hz - top + 60);
          // roof
          g.fillStyle = night ? '#030304' : snow ? '#d8dcde' : '#2a2a2e';
          if (kind === 'paris') {
            g.beginPath();
            g.moveTo(x - 4, top);
            g.lineTo(x + 12, top - 46);
            g.lineTo(x + bw - 12, top - 46);
            g.lineTo(x + bw + 4, top);
            g.fill();
            for (let k = 0; k < 3; k++) {
              g.fillStyle = night ? '#050506' : '#3a3a3e';
              g.fillRect(x + 30 + k * (bw / 3), top - 36, 22, 26);
            }
          } else {
            g.beginPath();
            g.moveTo(x - 6, top);
            g.lineTo(x + bw / 2, top - (kind === 'terrace' ? 40 : 20));
            g.lineTo(x + bw + 6, top);
            g.fill();
          }
          // chimney stacks with pots
          g.fillStyle = night ? '#040405' : '#3a3230';
          const cx = x + bw * (0.2 + R() * 0.6);
          g.fillRect(cx, top - 70, 26, 50);
          for (let k = 0; k < 3; k++) g.fillRect(cx + 2 + k * 8, top - 82, 5, 14);
          // windows
          const nb = kind === 'terrace' ? 2 : Math.max(3, Math.round(bw / 60));
          for (let f = 0; f < floors; f++)
            for (let b = 0; b < nb; b++) {
              const ww = kind === 'terrace' ? 34 : 26, wh = fh * 0.55;
              const wx = x + (bw / nb) * (b + 0.5) - ww / 2, wy = hz - (f + 1) * fh + fh * 0.2;
              g.fillStyle = kind === 'terrace' && !night ? '#e8e2d4' : 'rgba(0,0,0,0.3)';
              g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
              g.fillStyle = winCol();
              g.fillRect(wx, wy, ww, wh);
              if (snow) {
                g.fillStyle = 'rgba(235,238,240,0.9)';
                g.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);
              }
              if (o.tape && !night) {
                g.strokeStyle = 'rgba(230,225,210,0.7)';
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(wx, wy);
                g.lineTo(wx + ww, wy + wh);
                g.moveTo(wx + ww, wy);
                g.lineTo(wx, wy + wh);
                g.stroke();
              }
            }
          if (kind === 'terrace') {
            // front door and step
            g.fillStyle = night ? '#020203' : '#1a1a1c';
            g.fillRect(x + bw * 0.72, hz - fh * 0.85, 30, fh * 0.85);
          }
          x += bw + (kind === 'terrace' ? 0 : 4);
        }
      } else if (kind === 'suburb' || kind === 'village' || kind === 'fields') {
        // trees behind, then frame houses (or stone cottages) with pitched roofs, a fence
        for (let i = 0; i < 40; i++) {
          const tx = R() * w, r = 30 + R() * 60, ty = hz - 60 - r * 0.6;
          const c = night ? '4,5,8' : snow ? '70,72,74' : dusk ? '40,34,40' : o.sun ? '62,74,52' : '58,64,58';
          const gg = g.createRadialGradient(tx, ty, 0, tx, ty, r);
          gg.addColorStop(0, `rgba(${c},0.95)`);
          gg.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = gg;
          g.beginPath();
          g.arc(tx, ty, r, 0, TAU);
          g.fill();
          if (snow || o.bare) {
            g.strokeStyle = night ? 'rgba(10,10,12,0.9)' : 'rgba(40,36,34,0.8)';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(tx, hz);
            g.lineTo(tx, ty - r * 0.6);
            for (let k = 0; k < 5; k++) {
              g.moveTo(tx, ty - r * 0.1 * k);
              g.lineTo(tx + (R() - 0.5) * r, ty - r * (0.2 + R() * 0.6));
            }
            g.stroke();
          }
        }
        const n = kind === 'fields' ? 1 : 3;
        for (let i = 0; i < n; i++) {
          const bx = kind === 'fields' ? w * 0.62 : 60 + i * 340 + R() * 60, bw = kind === 'fields' ? 200 : 220, bh = kind === 'fields' ? 130 : 110;
          g.fillStyle = kind === 'fields' ? (night ? '#0a0605' : '#5a2a1e') : kind === 'village' ? (night ? '#08080a' : '#8a8274') : night ? '#0c0c10' : snow ? '#b8b8b4' : '#c8c2b4';
          g.fillRect(bx, hz - bh, bw, bh);
          g.fillStyle = night ? '#040405' : snow ? '#e8eaec' : kind === 'village' ? '#5a3a2e' : '#3a3634';
          g.beginPath();
          g.moveTo(bx - 14, hz - bh);
          g.lineTo(bx + bw / 2, hz - bh - 70);
          g.lineTo(bx + bw + 14, hz - bh);
          g.fill();
          if (kind !== 'fields')
            for (let k = 0; k < 3; k++) {
              g.fillStyle = winCol();
              g.fillRect(bx + 24 + k * 64, hz - bh + 26, 32, 46);
            }
          if (o.xmas && night)
            for (let k = 0; k < 18; k++) {
              g.fillStyle = pick(['#ff4030', '#40a0ff', '#40ff60', '#ffd040'], R());
              g.fillRect(bx + (k / 18) * bw, hz - bh - 4 + Math.sin(k) * 3, 4, 4);
            }
        }
        // ground
        g.fillStyle = snow ? (night ? '#1a1e26' : '#d4d8dc') : night ? '#020203' : o.sun ? '#4a5a36' : '#3a3e34';
        g.fillRect(0, hz, w, h - hz);
        if (kind !== 'fields') {
          g.fillStyle = night ? '#050506' : snow ? '#a8aaa8' : '#6a6258';
          for (let x2 = 0; x2 < w; x2 += 22) g.fillRect(x2, hz + 16, 5, 34);
          g.fillRect(0, hz + 24, w, 4);
        }
        if (kind === 'village') {
          // a church tower beyond the roofs
          g.fillStyle = night ? '#060608' : '#7a746a';
          g.fillRect(w * 0.8, hz - 290, 70, 290);
          g.beginPath();
          g.moveTo(w * 0.8 - 6, hz - 290);
          g.lineTo(w * 0.8 + 35, hz - 390);
          g.lineTo(w * 0.8 + 76, hz - 290);
          g.fill();
        }
      } else if (kind === 'garden') {
        for (let i = 0; i < 80; i++) {
          const tx = R() * w, r = 40 + R() * 90, ty = hz - r * (0.2 + R() * 0.9);
          const c = o.sun ? `${60 + R() * 40},${80 + R() * 40},${40 + R() * 20}` : '50,60,46';
          const gg = g.createRadialGradient(tx, ty, 0, tx, ty, r);
          gg.addColorStop(0, `rgba(${c},0.95)`);
          gg.addColorStop(0.7, `rgba(${c},0.7)`);
          gg.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = gg;
          g.beginPath();
          g.arc(tx, ty, r, 0, TAU);
          g.fill();
        }
        g.fillStyle = o.sun ? '#5a6a3a' : '#3a4430';
        g.fillRect(0, hz, w, h - hz);
      }
      if (o.lamp && night) {
        // a street lamp (dimmed) and its pool
        const lx = w * (o.lampX || 0.3);
        const gl = g.createRadialGradient(lx, hz - 150, 0, lx, hz - 150, 90);
        gl.addColorStop(0, 'rgba(255,220,160,0.9)');
        gl.addColorStop(0.2, 'rgba(255,200,120,0.3)');
        gl.addColorStop(1, 'rgba(255,200,120,0)');
        g.fillStyle = gl;
        g.fillRect(lx - 90, hz - 240, 180, 180);
        g.fillStyle = '#050505';
        g.fillRect(lx - 2, hz - 150, 4, 160);
      }
      if (o.searchlights && night) {
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const x0 = w * (0.2 + i * 0.3), a = -0.3 + R() * 0.6;
          const gg = g.createLinearGradient(x0, hz, x0 + Math.sin(a) * 400, 0);
          gg.addColorStop(0, 'rgba(160,180,220,0.18)');
          gg.addColorStop(1, 'rgba(160,180,220,0)');
          g.fillStyle = gg;
          g.beginPath();
          g.moveTo(x0 - 3, hz - 60);
          g.lineTo(x0 + Math.sin(a) * 500 - 30, -40);
          g.lineTo(x0 + Math.sin(a) * 500 + 30, -40);
          g.lineTo(x0 + 3, hz - 60);
          g.fill();
        }
        g.globalCompositeOperation = 'source-over';
      }
      // soften: the view is out of focus
      const c2 = mk(w, h), g2 = c2.getContext('2d');
      g2.filter = `blur(${o.blur == null ? 2.5 : o.blur}px)`;
      g2.drawImage(g.canvas, 0, 0);
      g.clearRect(0, 0, w, h);
      g.drawImage(c2, 0, 0);
    });
  }
  // raindrops and runs on a window pane (transparent)
  function rainGlassTex() {
    return texOf('rainglass', 256, 256, (g, w, h, R) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const x = R() * w, y = R() * h, r = 0.8 + R() * 2.4;
        g.fillStyle = `rgba(220,230,240,${0.25 + R() * 0.4})`;
        g.beginPath();
        g.ellipse(x, y, r, r * 1.2, 0, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.fillRect(x - r * 0.3, y - r * 0.5, 1, 1);
      }
      for (let i = 0; i < 16; i++) {
        let x = R() * w, y = R() * h * 0.5;
        g.strokeStyle = `rgba(210,220,235,${0.2 + R() * 0.25})`;
        g.lineWidth = 1.2 + R() * 1.4;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 10; k++) {
          x += (R() - 0.5) * 5;
          y += 8 + R() * 10;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    });
  }
  function frostTex() {
    return texOf('frost', 256, 256, (g, w, h, R) => {
      g.clearRect(0, 0, w, h);
      const gr = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.72);
      gr.addColorStop(0, 'rgba(230,235,245,0)');
      gr.addColorStop(1, 'rgba(230,235,245,0.55)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(240,245,250,0.3)';
      for (let i = 0; i < 90; i++) {
        const x = R() < 0.5 ? R() * w : R() < 0.5 ? R() * 30 : w - R() * 30, y = R() < 0.5 ? h - R() * 40 : R() * h;
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (R() - 0.5) * 30, y + (R() - 0.5) * 30);
        g.stroke();
      }
    });
  }

  /* ------------------------------------------------------------------ materials and geometry */
  function mat(o) {
    return new T.MeshStandardMaterial(o);
  }
  // material with a tiling texture; size = metres covered by one tile
  function tmat(t, size, o = {}) {
    const map = t.map.clone();
    const sx = Array.isArray(size) ? size[0] : size, sy = Array.isArray(size) ? size[1] : size;
    map.repeat.set(1 / sx, 1 / sy);
    map.needsUpdate = true;
    const p = Object.assign({ map, roughness: 0.8, metalness: 0 }, o);
    delete p.bump;
    if (t.bump && o.bump) {
      const b = t.bump.clone();
      b.repeat.set(1 / sx, 1 / sy);
      b.needsUpdate = true;
      p.bumpMap = b;
      p.bumpScale = o.bump;
    }
    return new T.MeshStandardMaterial(p);
  }
  // a plane whose UVs are world metres (textures stay at scale); lies in x-y, faces +z
  function plane(w, h, m, x0 = 0, y0 = 0) {
    const g = new T.PlaneGeometry(w, h);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + w / 2 + x0, p.getY(i) + h / 2 + y0);
    const me = new T.Mesh(g, m);
    me.receiveShadow = true;
    return me;
  }
  // box with metre UVs on every face
  function boxUV(w, h, d) {
    const g = new T.BoxGeometry(w, h, d);
    const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ax > 0.5) uv.setXY(i, p.getZ(i), p.getY(i));
      else if (ay > 0.5) uv.setXY(i, p.getX(i), p.getZ(i));
      else uv.setXY(i, p.getX(i), p.getY(i));
    }
    return g;
  }
  function boxM(w, h, d, m, x, y, z, shadow = true) {
    const me = new T.Mesh(boxUV(w, h, d), m);
    me.position.set(x, y, z);
    me.castShadow = shadow;
    me.receiveShadow = true;
    return me;
  }
  function lathe(pts, seg = 24) {
    return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  }
  // rounded box (cushions, cabinets): ExtrudeGeometry with bevels, metre UVs
  const RB = new Map();
  function rbox(w, h, d, r, seg = 2) {
    const key = [w, h, d, r, seg].map((v) => v.toFixed(3)).join();
    if (RB.has(key)) return RB.get(key);
    r = Math.max(0.002, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
    const iw = w - 2 * r, ih = h - 2 * r, cr = Math.min(r * 0.6, iw / 2 - 0.001, ih / 2 - 0.001);
    const s = new T.Shape();
    const x0 = -iw / 2, x1 = iw / 2, y0 = -ih / 2, y1 = ih / 2;
    s.moveTo(x0 + cr, y0);
    s.lineTo(x1 - cr, y0);
    s.quadraticCurveTo(x1, y0, x1, y0 + cr);
    s.lineTo(x1, y1 - cr);
    s.quadraticCurveTo(x1, y1, x1 - cr, y1);
    s.lineTo(x0 + cr, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - cr);
    s.lineTo(x0, y0 + cr);
    s.quadraticCurveTo(x0, y0, x0 + cr, y0);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 3 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    g.computeVertexNormals();
    RB.set(key, g);
    return g;
  }
  function rboxM(w, h, d, r, m, x, y, z, shadow = true) {
    const me = new T.Mesh(rbox(w, h, d, r), m);
    me.position.set(x, y, z);
    me.castShadow = shadow;
    me.receiveShadow = true;
    return me;
  }
  // a moulding profile [[depth, height]...] run along x
  function moulding(len, profile, m) {
    const s = new T.Shape();
    s.moveTo(profile[0][0], profile[0][1]);
    for (let i = 1; i < profile.length; i++) s.lineTo(profile[i][0], profile[i][1]);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    g.rotateY(Math.PI / 2);
    const me = new T.Mesh(g, m);
    me.receiveShadow = true;
    return me;
  }
  const CORNICE = [[0, 0], [0.03, 0.01], [0.05, 0.05], [0.1, 0.08], [0.13, 0.15], [0, 0.15]];
  const SKIRT = [[0, 0], [0.025, 0], [0.025, 0.14], [0.035, 0.17], [0.015, 0.2], [0, 0.2]];
  const RAIL = [[0, 0], [0.02, 0.005], [0.025, 0.025], [0.02, 0.045], [0, 0.05]];
  // heavy fabric in vertical folds
  function curtainGeo(w, h, folds, amp, bunch = 0) {
    const g = new T.PlaneGeometry(w, h, Math.max(4, Math.round(folds * 8)), 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5;
      let z = Math.sin(u * folds * TAU) * amp * (0.75 + 0.25 * (1 - v)) + Math.sin(u * folds * TAU * 2.3 + 1) * amp * 0.2;
      // gathered toward a tie-back: pinch the lower middle
      if (bunch) {
        const pinch = Math.exp(-Math.pow((v - 0.42) / 0.12, 2)) * bunch;
        p.setX(i, p.getX(i) * (1 - pinch * 0.55) + pinch * w * 0.2);
      }
      p.setZ(i, z);
    }
    g.computeVertexNormals();
    return g;
  }
  // merged geometry from [geo, colour] pairs (vertex colours)
  function merged(parts) {
    return W3.mergeColor(
      parts.map((q) => q[0]),
      (i) => parts[i][1]
    );
  }
  const bx = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const cy = (r0, r1, h, x, y, z, seg = 10) => new T.CylinderGeometry(r0, r1, h, seg).translate(x, y, z);

  /* ------------------------------------------------------------------ people: palettes */
  const SKINS = ['#c49a80', '#b88a6c', '#d2ac96', '#a8795a', '#c8a088', '#b8927a'];
  const HAIRS = ['#15110d', '#231a13', '#3a2a1e', '#4a3a2a', '#6e6a64', '#8a8680', '#6a5038'];
  const SUITS = ['#1c1c20', '#2a2622', '#26282e', '#34302a', '#1e2228', '#3a3632', '#2e2a26', '#44403a'];
  const KNITS = ['#5a4a3a', '#4a4a3c', '#6a5a44', '#3e4448', '#5a3e34', '#4a4034', '#6a6456'];
  const DRESSES = ['#3a2a2e', '#2a3040', '#4a3a30', '#302a36', '#44403a', '#4a2e2a', '#3a4448', '#5a4a52', '#2e3a34'];
  // (no pale warm greys: a plain dress in a skin-like tone reads as a bare body)
  const LIGHTDRESS = ['#6e7e9e', '#7a8c6c', '#9a6c6c', '#5e6e8e', '#8c7c4e', '#6a8a8a', '#8a6a80'];
  const COATS = ['#2e2e34', '#3c362e', '#34383e', '#4a4238', '#2a3038', '#4e463c', '#3a383e', '#56504a', '#3a2e28'];
  /* a person's clothes: kind = suit | shirt | cardigan | coat | work | dress | knit | lightdress |
     wcoat (woman's coat) | whiteshirt | kokumin | monpe | nurse | sailor | army:<nat> */
  function pal(kind, r, o = {}) {
    const R = (k) => hh(r * 17.31 + k * 3.7);
    const skin = o.skin || pick(SKINS, R(1));
    const hair = o.hair || (o.old ? pick(['#5e5a54', '#6e6a64', '#4e4a46', '#76726a'], R(2)) : pick(HAIRS.slice(0, 5), R(2)));
    const P = { boots: o.boots || pick(['#101010', '#1a1410', '#221a12'], R(3)), skin, hair };
    const dark = pick(SUITS, R(4));
    if (kind.startsWith('army:')) {
      const A = (W3.ARMY && W3.ARMY[kind.slice(5)]) || {};
      return Object.assign({ tunic: A.tunic || '#4a4a3c', trousers: A.trousers || '#44443a', boots: A.boots || '#15130f', skin, hair, belt: A.belt || '#241a10', collarShirt: !!o.shirt, shirt: o.shirt }, o.over || {});
    }
    switch (kind) {
      case 'suit':
        return Object.assign(P, { tunic: dark, trousers: dark, suit: true, shirt: o.shirtCol || '#d6d0c2', tieCol: pick(['#3a1414', '#1a1a2a', '#2a2a1a', '#4a3a2a', '#141414'], R(5)) });
      case 'shirt':
        // cool blues and greys: a warm grey shirt under a table lamp reads as bare skin
        return Object.assign(P, { tunic: pick(['#8e9cb0', '#7e8ca2', '#96a2b2', '#72809a', '#a2acba', '#8894a4'], R(6)), trousers: dark, collarShirt: true, shirt: '#d8d8d4', tie: R(7) < 0.8, tieCol: pick(['#3a1a14', '#2a2a3a', '#4a3a24'], R(8)), belt: R(9) < 0.4 ? '#1a1410' : null });
      case 'whiteshirt':
        return Object.assign(P, { tunic: pick(['#d0d4d6', '#c8ccd0', '#dcdcd6', '#bcc4c8'], R(6)), trousers: pick(['#3a3a3c', '#4a4640', '#2a2a2e', '#5a5448'], R(10)), belt: '#1a1410', collarShirt: true, shirt: '#e0e0dc' });
      case 'cardigan':
        return Object.assign(P, { tunic: pick(KNITS, R(6)), trousers: pick(['#2e2c2a', '#3a3834', '#44403a'], R(11)), collarShirt: true, shirt: '#d0cabc', tie: R(7) < 0.6 });
      case 'coat':
        return Object.assign(P, { tunic: pick(COATS, R(6)), trousers: pick(SUITS, R(11)), coat: true, collarShirt: true, shirt: '#d0cabc' });
      case 'work':
        return Object.assign(P, { tunic: pick(['#3a4458', '#4a3e30', '#3e3e3a', '#2e3a4a', '#4a4a44'], R(6)), trousers: pick(['#2e2c2a', '#3a3834', '#34302a'], R(11)), collarShirt: true, shirt: '#8a8478', tie: false });
      case 'kokumin':
        return Object.assign(P, { tunic: pick(['#6a6448', '#5e5a42', '#72684a', '#585440'], R(6)), trousers: pick(['#5e5a42', '#4e4a3a'], R(11)), collarShirt: true, shirt: '#c8c0a8', tie: false, belt: R(9) < 0.3 ? '#2a2016' : null });
      case 'monpe':
        return Object.assign(P, { tunic: pick(['#d8d0c0', '#c0b8a8', '#8a8478', '#5a5a64'], R(6)), trousers: pick(['#3a3a48', '#4a3e44', '#2e3440', '#443a36'], R(11)), hair: pick(['#0e0c0a', '#15110d'], R(2)) });
      case 'sailor':
        return Object.assign(P, { tunic: '#1a1e2c', trousers: '#1a1e2c', neckerchief: true });
      case 'dress':
        return Object.assign(P, { tunic: o.col || pick(DRESSES, R(6)), trousers: o.col || pick(DRESSES, R(6)), dress: true });
      case 'lightdress': {
        const c = o.col || pick(LIGHTDRESS, R(6));
        return Object.assign(P, { tunic: c, trousers: c, dress: true });
      }
      case 'knit':
        return Object.assign(P, { tunic: pick(KNITS, R(6)), trousers: pick(DRESSES, R(12)), dress: true });
      case 'wcoat':
        return Object.assign(P, { tunic: pick(COATS, R(6)), trousers: pick(COATS, R(6)), dress: true });
      case 'nurse':
        return Object.assign(P, { tunic: '#c8c8c4', trousers: '#c8c8c4', dress: true });
      case 'whitesport':
        return Object.assign(P, { tunic: '#e0dcd2', trousers: pick(['#e0dcd2', '#1c1c20'], R(11)), boots: '#d8d4cc' });
      default:
        return Object.assign(P, { tunic: dark, trousers: dark });
    }
  }

  /* ------------------------------------------------------------------ people: hats (head-bone space) */
  const HATS = new Map();
  function hatGeo(kind) {
    if (HATS.has(kind)) return HATS.get(kind);
    const r = 0.13;
    let g = null;
    const L = (pts, seg = 18) => lathe(pts, seg);
    if (kind === 'fedora') g = L([[0.15, 0.072], [0.146, 0.08], [0.104, 0.084], [0.1, 0.12], [0.095, 0.168], [0.062, 0.182], [0.022, 0.172], [0.001, 0.174]], 22);
    else if (kind === 'homburg') g = L([[0.145, 0.085], [0.14, 0.092], [0.104, 0.09], [0.1, 0.13], [0.094, 0.175], [0.05, 0.185], [0.001, 0.182]], 22);
    else if (kind === 'bowler') g = L([[0.138, 0.085], [0.13, 0.09], [0.104, 0.09], [0.106, 0.13], [0.09, 0.175], [0.05, 0.19], [0.001, 0.192]], 22);
    else if (kind === 'ushanka') g = L([[0.114, 0.0], [0.122, 0.08], [0.114, 0.16], [0.074, 0.205], [0.001, 0.21]]);
    else if (kind === 'headscarf') g = L([[0.102, -0.08], [0.108, 0.02], [0.105, 0.11], [0.072, 0.175], [0.001, 0.185]]);
    else if (kind === 'beret') g = L([[0.101, 0.095], [0.118, 0.13], [0.1, 0.158], [0.001, 0.163]]);
    else if (kind === 'cloche') g = L([[0.112, 0.04], [0.108, 0.1], [0.1, 0.15], [0.06, 0.18], [0.001, 0.185]]);
    else if (kind === 'boater') g = L([[0.16, 0.09], [0.158, 0.098], [0.105, 0.098], [0.105, 0.16], [0.001, 0.16]], 22);
    else if (kind === 'turban') g = L([[0.11, 0.06], [0.125, 0.12], [0.1, 0.19], [0.001, 0.2]]);
    else if (kind === 'gandhicap') {
      // the white khadi cap: a folded boat shape, a little taller than a garrison cap
      const sh = new T.Shape();
      sh.moveTo(-0.08, 0);
      sh.lineTo(0.08, 0);
      sh.lineTo(0.035, 0.095);
      sh.lineTo(-0.035, 0.095);
      sh.closePath();
      g = new T.ExtrudeGeometry(sh, { depth: 0.22, steps: 6, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
      g.translate(0, 0.1, -0.11);
      // pinched to points at the front and the back, the crown line dipping in the middle
      const gp = g.attributes.position;
      for (let i = 0; i < gp.count; i++) {
        const z = gp.getZ(i), k = Math.min(1, Math.abs(z) / 0.125);
        gp.setX(i, gp.getX(i) * (1 - 0.5 * k * k));
        const y = gp.getY(i);
        if (y > 0.15) gp.setY(i, y + 0.02 * k * k - 0.008);
      }
      g.computeVertexNormals();
    } else if (kind === 'sidecap') {
      // a garrison cap: a folded wedge along the head
      const sh = new T.Shape();
      sh.moveTo(-0.075, 0);
      sh.lineTo(0.075, 0);
      sh.lineTo(0.01, 0.085);
      sh.lineTo(-0.01, 0.085);
      sh.closePath();
      g = new T.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1 });
      g.translate(0, 0.115, -0.125);
    } else if (kind === 'cap' || kind === 'flatcap' || kind === 'kepi' || kind === 'peaked' || kind === 'sucap') {
      const crown = kind === 'kepi' ? L([[0.102, 0.065], [0.104, 0.15], [0.094, 0.166], [0.001, 0.166]]) : kind === 'peaked' || kind === 'sucap' ? L([[0.102, 0.08], [0.108, 0.12], [0.132, 0.16], [0.13, 0.175], [0.001, 0.178]], 20) : kind === 'cap' ? L([[r + 0.012 - 0.03, 0.07], [0.105, 0.13], [0.08, 0.16], [0.001, 0.165]]) : L([[0.104, 0.075], [0.114, 0.108], [0.098, 0.138], [0.001, 0.143]]);
      const visor = new T.CylinderGeometry(0.09, 0.09, 0.01, 16, 1, false, -0.9, 1.8);
      visor.scale(1, 1, 0.62);
      visor.translate(0, kind === 'kepi' ? 0.07 : 0.078, 0.058);
      g = W3.mergeColor([crown, visor], () => '#ffffff');
      g.deleteAttribute('color');
    } else if (kind === 'mortar') g = W3.mergeGeos([L([[0.104, 0.07], [0.106, 0.14], [0.07, 0.16], [0.001, 0.165]]), new T.BoxGeometry(0.3, 0.014, 0.3).translate(0, 0.168, 0)]);
    else if (kind === 'nonla') g = L([[0.27, 0.05], [0.2, 0.095], [0.1, 0.18], [0.001, 0.262]], 20);
    else if (kind === 'pith') g = L([[0.175, 0.045], [0.165, 0.056], [0.118, 0.086], [0.112, 0.15], [0.086, 0.205], [0.036, 0.225], [0.001, 0.228]], 20);
    else if (kind === 'bobby') g = L([[0.132, 0.045], [0.124, 0.055], [0.108, 0.092], [0.11, 0.18], [0.1, 0.24], [0.07, 0.276], [0.03, 0.292], [0.013, 0.3], [0.013, 0.322], [0.001, 0.326]], 18);
    else if (kind === 'helmet_fr') g = L([[r + 0.045, 0.035], [r + 0.03, 0.05], [r + 0.012, 0.1], [r - 0.03, 0.19], [0.025, 0.225], [0.012, 0.25], [0.001, 0.252]]);
    else if (kind === 'helmet_uk') g = L([[r + 0.1, 0.07], [r + 0.08, 0.075], [r + 0.02, 0.1], [r - 0.03, 0.18], [0.001, 0.2]]);
    else if (kind === 'helmet_de') g = L([[r + 0.045, -0.02], [r + 0.03, 0.02], [r + 0.012, 0.07], [r + 0.005, 0.12], [r - 0.04, 0.2], [0.001, 0.225]]);
    else if (kind === 'helmet_us') g = L([[r + 0.03, 0.03], [r + 0.025, 0.1], [r - 0.03, 0.2], [0.001, 0.225], [r + 0.045, 0.03]]);
    else if (kind === 'helmet_su') g = L([[r + 0.035, 0.02], [r + 0.03, 0.09], [r - 0.02, 0.19], [0.001, 0.215]]);
    else if (kind === 'helmet_it' || kind === 'helmet_jp') g = L([[r + 0.03, 0.04], [r + 0.022, 0.11], [r - 0.03, 0.2], [0.001, 0.22]]);
    HATS.set(kind, g);
    return g;
  }

  // women's hair: a cap over the crown and back, a roll of hair at the nape (or a bun)
  const HAIRG = new Map();
  function hairGeo(kind) {
    if (HAIRG.has(kind)) return HAIRG.get(kind);
    const cap = new T.SphereGeometry(0.114, 16, 10, 0, TAU, 0, Math.PI * 0.5);
    cap.rotateX(-0.45);
    cap.translate(0, 0.1, -0.008);
    const back = new T.SphereGeometry(0.1, 14, 10);
    back.scale(1.12, kind === 'bun' ? 0.7 : 0.9, 0.74);
    back.translate(0, kind === 'bun' ? 0.07 : 0.035, -0.058);
    const parts = [cap, back];
    if (kind === 'bun') parts.push(new T.SphereGeometry(0.05, 10, 8).translate(0, 0.08, -0.12));
    const g = W3.mergeGeos(parts);
    HAIRG.set(kind, g);
    return g;
  }
  const hairFor = (p, hat) => (p && p.dress && hat !== 'headscarf' ? (p.hair && /^#[5-8]/.test(p.hair) ? 'bun' : 'bob') : null);

  // our hat names -> the engine's gear names (for W3.walkers / W3.crowd)
  const W3HAT = { helmet_de: 'de', helmet_uk: 'uk', helmet_us: 'us', helmet_su: 'su', helmet_it: 'it', helmet_jp: 'jp', sidecap: 'cap', sucap: 'kepi', peaked: 'kepi', homburg: 'fedora', bowler: 'fedora', boater: 'fedora', cloche: 'headscarf', gandhicap: 'cap' };
  const w3hat = (h) => (h ? W3HAT[h] || h : undefined);

  /* ------------------------------------------------------------------ people: custom poses
     (person space: x = the figure's left, y up, z forward). Applied to the bones after the
     engine's own reset; used both for baked crowds and, per frame, for named cast members. */
  const _q1 = () => new T.Quaternion();
  function aimBone(P, bone, child, dir) {
    const b = P.B[bone], c = P.B[child];
    if (!b || !c) return;
    b.parent.updateMatrixWorld(true);
    const pq = _q1();
    b.parent.getWorldQuaternion(pq);
    const mq = _q1();
    P.holder.getWorldQuaternion(mq);
    const d = new T.Vector3(dir[0], dir[1], dir[2]).normalize().applyQuaternion(mq).applyQuaternion(pq.invert());
    const rest = c.position.clone().normalize();
    b.quaternion.setFromUnitVectors(rest, d);
    b.updateMatrixWorld(true);
  }
  function limbs(P, o) {
    P.mesh.updateMatrixWorld(true);
    if (o.thL) aimBone(P, 'thigh.L', 'shin.L', o.thL);
    if (o.thR) aimBone(P, 'thigh.R', 'shin.R', o.thR);
    if (o.shL) aimBone(P, 'shin.L', 'foot.L', o.shL);
    if (o.shR) aimBone(P, 'shin.R', 'foot.R', o.shR);
    if (o.uaL) aimBone(P, 'upperarm.L', 'forearm.L', o.uaL);
    if (o.faL) aimBone(P, 'forearm.L', 'hand.L', o.faL);
    if (o.uaR) aimBone(P, 'upperarm.R', 'forearm.R', o.uaR);
    if (o.faR) aimBone(P, 'forearm.R', 'hand.R', o.faR);
  }
  function resetBones(P) {
    for (const k in P.B) {
      P.B[k].rotation.set(0, 0, 0);
      P.B[k].position.copy(P.rest[k]);
    }
    P.B['upperarm.L'].rotation.z = -0.72;
    P.B['upperarm.R'].rotation.z = 0.72;
  }
  const rotX = (P, n, x, y = 0, z = 0) => {
    const b = P.B[n];
    if (b) {
      b.rotation.x += x;
      b.rotation.y += y;
      b.rotation.z += z;
    }
  };
  const POSES = {
    // kneeling, sitting back on the heels; bow = how far the body bends forward (0..1)
    seiza: (P, t, o = {}) => {
      const bow = o.bow || 0;
      P.B.root.position.y -= 0.6;
      P.B.root.position.z -= 0.1;
      rotX(P, 'spine', 0.1 + bow * 0.75);
      rotX(P, 'chest', bow * 0.35);
      rotX(P, 'head', 0.1 + bow * 0.25);
      limbs(P, bow > 0.6 ? { thL: [0.12, -0.55, 0.82], thR: [-0.12, -0.55, 0.82], shL: [0.02, -0.05, -1], shR: [-0.02, -0.05, -1], uaL: [0.2, -0.75, 0.7], faL: [0, -0.85, 0.5], uaR: [-0.2, -0.75, 0.7], faR: [0, -0.85, 0.5] } : { thL: [0.12, -0.55, 0.82], thR: [-0.12, -0.55, 0.82], shL: [0.02, -0.05, -1], shR: [-0.02, -0.05, -1], uaL: [0.12, -1, 0.35], faL: [-0.12, -0.45, 1], uaR: [-0.12, -1, 0.35], faR: [0.12, -0.45, 1] });
    },
    // standing bow, arms at the sides (or hands together in front: o.hands)
    bow: (P, t, o = {}) => {
      rotX(P, 'spine', 0.35 + (o.deep || 0) * 0.4);
      rotX(P, 'chest', 0.12);
      rotX(P, 'head', 0.3);
      limbs(P, o.hands ? { uaL: [0.1, -1, 0.25], faL: [-0.7, -0.6, 0.5], uaR: [-0.1, -1, 0.25], faR: [0.7, -0.6, 0.5] } : { uaL: [0.1, -1, 0.12], faL: [0.02, -1, 0.12], uaR: [-0.1, -1, 0.12], faR: [-0.02, -1, 0.12] });
    },
    // sitting on the ground, legs crossed
    sitfloor: (P, t, o = {}) => {
      P.B.root.position.y -= 0.8;
      rotX(P, 'spine', 0.12 + (o.lean || 0));
      rotX(P, 'head', 0.08 + 0.04 * Math.sin(t * 0.4 + P.phase * 7), 0.15 * Math.sin(t * 0.3 + P.phase * 5));
      limbs(P, { thL: [0.72, -0.2, 0.66], thR: [-0.72, -0.2, 0.66], shL: [-0.85, -0.12, 0.35], shR: [0.85, -0.18, 0.4], uaL: [0.2, -1, 0.3], faL: [-0.2, -0.5, 1], uaR: [-0.2, -1, 0.3], faR: [0.2, -0.5, 1] });
    },
    // seated, leaning forward, forearms on the knees
    lean: (P, t) => {
      P.B.root.position.y -= 0.43;
      rotX(P, 'spine', 0.42);
      rotX(P, 'chest', 0.15);
      rotX(P, 'head', -0.35 + 0.03 * Math.sin(t * 0.5 + P.phase * 7), 0.1 * Math.sin(t * 0.3 + P.phase * 9));
      limbs(P, { thL: [0.1, -0.05, 1], thR: [-0.1, -0.05, 1], shL: [0.02, -1, 0.08], shR: [-0.02, -1, 0.08], uaL: [0.05, -0.85, 0.5], faL: [-0.45, 0.05, 1], uaR: [-0.05, -0.85, 0.5], faR: [0.45, 0.08, 1] });
    },
    // slumped back in an armchair, hands on the arms
    sitback: (P, t) => {
      P.B.root.position.y -= 0.46;
      rotX(P, 'spine', -0.22);
      rotX(P, 'chest', 0.05);
      rotX(P, 'head', 0.28 + 0.03 * Math.sin(t * 0.4 + P.phase * 7), 0.1 * Math.sin(t * 0.25 + P.phase * 9));
      limbs(P, { thL: [0.12, 0.1, 1], thR: [-0.1, 0.1, 1], shL: [0.04, -0.95, 0.3], shR: [-0.04, -0.95, 0.3], uaL: [0.35, -0.85, -0.1], faL: [0.05, -0.1, 1], uaR: [-0.35, -0.85, -0.1], faR: [-0.05, -0.1, 1] });
    },
    // seated upright, hands folded in the lap (knitting abandoned, listening)
    sithands: (P, t) => {
      P.B.root.position.y -= 0.43;
      rotX(P, 'spine', 0.08);
      rotX(P, 'head', 0.12 + 0.03 * Math.sin(t * 0.5 + P.phase * 7), 0.12 * Math.sin(t * 0.3 + P.phase * 9));
      limbs(P, { thL: [0.08, -0.05, 1], thR: [-0.08, -0.05, 1], shL: [0.02, -1, 0.05], shR: [-0.02, -1, 0.05], uaL: [0.08, -1, 0.25], faL: [-0.55, -0.35, 1], uaR: [-0.08, -1, 0.25], faR: [0.55, -0.3, 1] });
    },
    // standing, arms folded
    fold: (P, t) => {
      rotX(P, 'spine', 0.02 * Math.sin(t * 1.3 + P.phase * 9));
      rotX(P, 'head', 0.1, 0.12 * Math.sin(t * 0.3 + P.phase * 7));
      limbs(P, { uaL: [0.22, -1, 0.3], faL: [-1, 0.1, 0.3], uaR: [-0.22, -1, 0.34], faR: [1, 0.2, 0.32] });
    },
    // holding a sheet of paper up in the right hand
    paperup: (P, t) => {
      rotX(P, 'head', -0.06, 0.1 * Math.sin(t * 0.4 + P.phase * 3));
      limbs(P, { uaR: [-0.4, 0.7, 0.4], faR: [-0.12, 1, 0.08], uaL: [0.12, -1, 0.1], faL: [0.02, -1, 0.15] });
    },
    // writing in a notebook held in the left hand
    notebook: (P, t) => {
      rotX(P, 'head', 0.35 + 0.05 * Math.sin(t * 0.6 + P.phase * 5));
      limbs(P, { uaL: [0.12, -0.95, 0.35], faL: [-0.55, 0.15, 1], uaR: [-0.12, -0.95, 0.35], faR: [0.6, 0.1, 1] });
    },
    // hands on the hips, chin up (Mussolini on the balcony)
    akimbo: (P, t) => {
      rotX(P, 'spine', -0.06);
      rotX(P, 'head', -0.12 + 0.03 * Math.sin(t * 0.7), 0.25 * Math.sin(t * 0.35 + P.phase * 3));
      limbs(P, { uaL: [0.75, -0.62, -0.1], faL: [-0.55, -0.35, 0.3], uaR: [-0.75, -0.62, -0.1], faR: [0.55, -0.35, 0.3] });
    },
    // seated, arms folded (a minister on the front bench)
    sitfold: (P, t) => {
      P.B.root.position.y -= 0.43;
      rotX(P, 'spine', -0.08);
      rotX(P, 'head', 0.05 + 0.02 * Math.sin(t * 0.4 + P.phase * 7), 0.08 * Math.sin(t * 0.25 + P.phase * 9));
      limbs(P, { thL: [0.1, -0.05, 1], thR: [-0.1, -0.05, 1], shL: [0.02, -1, 0.06], shR: [-0.02, -1, 0.06], uaL: [0.22, -1, 0.34], faL: [-1, 0.12, 0.3], uaR: [-0.22, -1, 0.38], faR: [1, 0.22, 0.32] });
    },
    // standing, hands in the trouser pockets
    pockets: (P, t) => {
      rotX(P, 'spine', -0.03);
      rotX(P, 'head', 0.06, 0.12 * Math.sin(t * 0.3 + P.phase * 7));
      limbs(P, { uaL: [0.35, -1, -0.12], faL: [-0.25, -1, 0.3], uaR: [-0.35, -1, -0.12], faR: [0.25, -1, 0.3] });
    },
    // standing, one hand at the chin
    chin: (P, t) => {
      rotX(P, 'head', 0.15, -0.1);
      limbs(P, { uaL: [0.12, -1, 0.25], faL: [-1, 0.05, 0.3], uaR: [-0.1, -1, 0.4], faR: [0.3, 1, 0.3] });
    },
    // standing, hands clasped in front
    clasp: (P, t) => {
      rotX(P, 'head', 0.18 + 0.03 * Math.sin(t * 0.6 + P.phase * 5));
      limbs(P, { uaL: [0.1, -1, 0.22], faL: [-0.75, -0.55, 0.5], uaR: [-0.1, -1, 0.22], faR: [0.75, -0.5, 0.5] });
    },
    // standing with a hand on the back of a chair / mantel (arm forward and down)
    rest: (P, t) => {
      rotX(P, 'spine', 0.05);
      rotX(P, 'head', 0.1, 0.1 * Math.sin(t * 0.3 + P.phase * 7));
      limbs(P, { uaL: [0.12, -1, 0.1], faL: [0, -1, 0.15], uaR: [-0.05, -0.75, 0.66], faR: [0, -0.6, 1] });
    },
    // raised fist / hat in the air (street celebrations)
    hurrah: (P, t) => {
      const w = Math.sin(t * 5 + P.phase * 11);
      rotX(P, 'head', -0.25);
      limbs(P, { uaR: [-0.25, 1, 0.1 + w * 0.1], faR: [-0.1, 1, 0.2], uaL: [0.15, -1, 0.2], faL: [-0.2, -0.6, 0.8] });
    },
    // a soldier at attention
    attention: (P) => {
      limbs(P, { uaL: [0.08, -1, 0], faL: [0.02, -1, 0.04], uaR: [-0.08, -1, 0], faR: [-0.02, -1, 0.04] });
    },
  };
  function applyPose(P, name, t, o) {
    resetBones(P);
    POSES[name](P, t || 0, o || {});
    P.mesh.updateMatrixWorld(true);
  }

  /* ------------------------------------------------------------------ people: baking and crowds */
  const BAKE = new Map();
  function bakeFigure(p, pose, o = {}) {
    const key = JSON.stringify(p) + '|' + pose + '|' + (o.hat || '') + (o.hatCol || '') + '|' + (o.t || 0) + JSON.stringify(o.po || {});
    if (BAKE.has(key)) return BAKE.get(key);
    // the engine animates its own poses through the handler it registers; ours are applied after
    const fake = {
      scene: new T.Scene(),
      fns: [],
      on(fn) {
        this.fns.push(fn);
      },
    };
    const builtin = BUILTIN.has(pose);
    const P = W3.people(fake, 'civ', builtin ? pose : 'stand', [{ x: 0, z: 0, heading: 0, phase: 0 }], { pal: p, rifle: false, pack: false, helmet: false })[0];
    const tt = o.t == null ? 0.3 : o.t;
    for (const fn of fake.fns) fn(tt, fake);
    if (!builtin) applyPose(P, pose, tt, o.po);
    P.holder.updateMatrixWorld(true);
    P.mesh.skeleton.update();
    const src = P.mesh.geometry;
    const n = src.attributes.position.count;
    const pos = [];
    const v = new T.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i);
      P.mesh.applyBoneTransform(i, v);
      v.applyMatrix4(P.mesh.matrix);
      pos.push(v.x, v.y, v.z);
    }
    const col = Array.from(src.attributes.color.array);
    const cloth = Array.from(src.attributes.cloth ? src.attributes.cloth.array : new Float32Array(n));
    const idx = Array.from(src.index.array);
    // things on the head (hair, hat), carried into the baked mesh
    const onHead = (geo, colr, clothV) => {
      const hg = geo.clone();
      hg.applyMatrix4(new T.Matrix4().compose(new T.Vector3(0, 0.005, 0.01), new T.Quaternion(), new T.Vector3(1, 1, 1.12)));
      P.B.head.updateMatrixWorld(true);
      hg.applyMatrix4(P.B.head.matrixWorld);
      const hp = hg.attributes.position, m = hp.count, base = pos.length / 3;
      const hc = new T.Color(colr);
      for (let i = 0; i < m; i++) {
        pos.push(hp.getX(i), hp.getY(i), hp.getZ(i));
        const q = 0.9 + 0.2 * hh(i * 3.1);
        col.push(hc.r * q, hc.g * q, hc.b * q);
        cloth.push(clothV);
      }
      const hi = hg.index ? Array.from(hg.index.array) : Array.from({ length: m }, (_, i) => i);
      for (const i of hi) idx.push(i + base);
    };
    const hk = hairFor(p, o.hat);
    if (hk) onHead(hairGeo(hk), p.hair || '#2a2018', 0);
    if (o.hat && hatGeo(o.hat)) onHead(hatGeo(o.hat), o.hatCol || '#1c1a18', 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('cloth', new T.Float32BufferAttribute(cloth, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    BAKE.set(key, g);
    return g;
  }
  const BUILTIN = new Set(['stand', 'behind', 'gesture', 'toast', 'handshake', 'sit', 'sit_talk', 'sit_write', 'sit_read', 'sit_lap', 'point', 'reach', 'lookup', 'wave', 'cheer', 'mourn', 'umbrella', 'walk', 'march', 'kneel', 'aim']);
  function crowdMat(world) {
    return world.crowdMat || (world.crowdMat = W3.clothify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  }
  /* people: [{x, y, z, heading, s, pal, pose, hat, hatCol, t, po}] — instanced by identical look */
  /* a coarser copy of a baked figure for people further off: vertices clustered on a grid
     (about a third of the vertices), colours and cloth weights averaged */
  const LOBAKE = new Map();
  function decimate(geo, cell) {
    const pos = geo.attributes.position, col = geo.attributes.color, cl = geo.attributes.cloth;
    const idx = geo.index ? geo.index.array : null;
    const map = new Map(), rep = new Int32Array(pos.count);
    const P = [], C = [], K = [], N = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663 ^ Math.floor(z / cell) * 83492791;
      let j = map.get(key);
      if (j === undefined) {
        j = N.length;
        map.set(key, j);
        N.push(0);
        P.push(0, 0, 0);
        C.push(0, 0, 0);
        K.push(0);
      }
      N[j]++;
      P[j * 3] += x;
      P[j * 3 + 1] += y;
      P[j * 3 + 2] += z;
      C[j * 3] += col.getX(i);
      C[j * 3 + 1] += col.getY(i);
      C[j * 3 + 2] += col.getZ(i);
      K[j] += cl ? cl.getX(i) : 0;
      rep[i] = j;
    }
    for (let j = 0; j < N.length; j++) {
      for (let k = 0; k < 3; k++) {
        P[j * 3 + k] /= N[j];
        C[j * 3 + k] /= N[j];
      }
      K[j] /= N[j];
    }
    const I = [];
    const tri = idx ? idx.length : pos.count;
    for (let t = 0; t < tri; t += 3) {
      const a = rep[idx ? idx[t] : t], b = rep[idx ? idx[t + 1] : t + 1], c = rep[idx ? idx[t + 2] : t + 2];
      if (a !== b && b !== c && a !== c) I.push(a, b, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('cloth', new T.Float32BufferAttribute(K, 1));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  function crowd(world, people, o = {}) {
    const groups = new Map();
    for (const q of people) {
      const k = JSON.stringify([q.pal, q.pose, q.hat || '', q.hatCol || '', q.t || 0, q.po || 0, q.rifle || 0, q.lo ? 1 : 0]);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(q);
    }
    const out = [];
    const m4 = new T.Matrix4(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    for (const list of groups.values()) {
      const q0 = list[0];
      const pose = q0.pose || 'stand';
      let geo = bakeFigure(q0.pal, pose, { hat: q0.hat, hatCol: q0.hatCol, t: q0.t, po: q0.po });
      if (q0.lo) {
        if (!LOBAKE.has(geo)) LOBAKE.set(geo, decimate(geo, 0.055));
        geo = LOBAKE.get(geo);
      }
      const inst = new T.InstancedMesh(geo, crowdMat(world), list.length);
      list.forEach((q, i) => {
        qu.setFromAxisAngle(up, q.heading || 0);
        const s = q.s || 1;
        sc.set(s, s, s);
        ps.set(q.x, q.y || 0, q.z);
        m4.compose(ps, qu, sc);
        inst.setMatrixAt(i, m4);
      });
      inst.castShadow = o.shadows !== false && !q0.lo;
      inst.receiveShadow = true;
      world.scene.add(inst);
      out.push(inst);
    }
    return out;
  }
  /* distant crowds: a capsule body, a head and a hat per person, instanced (a few dozen triangles) */
  function farCrowd(world, list, o = {}) {
    if (!list.length) return null;
    // standing, or (o.sit) sitting cross-legged on the ground
    const prof = o.sit
      ? lathe([[0.001, 0], [0.3, 0.01], [0.34, 0.06], [0.3, 0.14], [0.2, 0.2], [0.16, 0.42], [0.18, 0.62], [0.19, 0.72], [0.12, 0.78], [0.06, 0.81], [0.001, 0.82]], 6)
      : lathe([[0.001, 0], [0.09, 0.02], [0.11, 0.42], [0.15, 0.86], [0.17, 1.02], [0.19, 1.3], [0.2, 1.4], [0.13, 1.46], [0.06, 1.5], [0.001, 1.51]], 6);
    const dy = o.sit ? -0.69 : 0;
    {
      // legs darker than the coat
      const c = [], p = prof.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = p.getY(i) < (o.sit ? 0.19 : 0.84) ? 0.62 : 1;
        c.push(v, v, v);
      }
      prof.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    }
    prof.scale(1, 1, o.sit ? 0.8 : 0.72);
    const body = prof;
    // (indexed, low segment counts: thousands of these)
    const white = (g) => {
      g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      return g;
    };
    const head = white(new T.SphereGeometry(0.105, 6, 4).translate(0, 1.6 + dy, 0.01));
    const hat = white(lathe([[0.15, 1.662 + dy], [0.15, 1.674 + dy], [0.118, 1.678 + dy], [0.1, 1.74 + dy], [0.001, 1.745 + dy]], 6));
    const mk2 = (geo, colFn) => {
      const im = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), list.length);
      const m4 = new T.Matrix4(), qu = new T.Quaternion(), c = new T.Color();
      list.forEach((q, i) => {
        qu.setFromAxisAngle(new T.Vector3(0, 1, 0), q.heading || 0);
        const s = q.s || 1;
        m4.compose(new T.Vector3(q.x, q.y || 0, q.z), qu, new T.Vector3(s, s * (q.sy || 1), s));
        im.setMatrixAt(i, m4);
        im.setColorAt(i, c.set(colFn(q, i)));
      });
      im.receiveShadow = true;
      im.castShadow = !!o.shadows;
      world.scene.add(im);
      return im;
    };
    const cols = o.cols || COATS;
    mk2(body, (q, i) => q.col || pick(cols, hh(i * 1.7 + 3)));
    mk2(head, (q, i) => q.skin || o.skin || pick(SKINS, hh(i * 2.3 + 1)));
    // hair over the crown and the back of the head (seen from behind a crowd is mostly hair)
    const hairG = white(new T.SphereGeometry(0.114, 6, 3, 0, TAU, 0, Math.PI * 0.5).rotateX(-0.6).translate(0, 1.603 + dy, -0.004));
    mk2(hairG, (q, i) => q.hair || o.hair || pick(HAIRS.slice(0, 5), hh(i * 3.9 + 2)));
    const hatted = list.filter((q, i) => (q.hat != null ? q.hat : hh(i * 5.1) < (o.hats == null ? 0.5 : o.hats)));
    if (hatted.length) {
      const im = new T.InstancedMesh(hat, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), hatted.length);
      const m4 = new T.Matrix4(), c = new T.Color();
      hatted.forEach((q, i) => {
        const s = q.s || 1;
        m4.compose(new T.Vector3(q.x, q.y || 0, q.z), new T.Quaternion(), new T.Vector3(s, s * (q.sy || 1), s));
        im.setMatrixAt(i, m4);
        im.setColorAt(i, c.set(q.hatCol || o.hatCol || pick(['#1c1a18', '#2e2a26', '#3a3632', '#4a4640'], hh(i * 7.7))));
      });
      im.receiveShadow = true;
      world.scene.add(im);
    }
    return true;
  }

  /* ------------------------------------------------------------------ people: named cast */
  /* small clothing details for the named figures: shirt front and tie, buttons, collars */
  function dressCast(P, list) {
    if (!P) return;
    const white = mat({ color: '#d8d4ca', roughness: 0.8 });
    P.forEach((p, i) => {
      const id = list[i].id;
      if (id === '__none') return;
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
        const bow = spec.acc && spec.acc.includes('bowtie');
        const tie = new T.Mesh(new T.BoxGeometry(bow ? 0.07 : 0.03, bow ? 0.03 : 0.2, 0.01), mat({ color: bow ? '#1a1a2a' : '#4a1818', roughness: 0.6 }));
        tie.position.set(0, bow ? 0.12 : 0.02, 0.118);
        g.add(tie);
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
      }
      if (!g.children.length) return;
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
  /* named people: [{id, x, y, z, heading, pose | custom, po, hat, hatCol, speakPose}] */
  function castAt(world, list) {
    if (!list.length) return [];
    const L = list.map((q, i) => {
      const s = Object.assign({ phase: hh(i * 3.7 + (q.x || 0)) }, q, { pose: q.custom ? 'stand' : q.pose || 'stand' });
      if (q.speakPose) {
        const basePose = s.pose;
        s.poseAt = () => (world.info && world.info.speaker === q.id ? q.speakPose : basePose);
      }
      return s;
    });
    // generic people get their palette through a temporary override of the character lookup
    const orig = W3.paletteFor;
    W3.paletteFor = (id) => {
      const q = L.find((z) => z.id === id);
      return q && q.pal ? q.pal : orig(id);
    };
    let P = [];
    try {
      P = W3.cast(world, L) || [];
    } finally {
      W3.paletteFor = orig;
    }
    dressCast(P, L.map((q) => (q.pal ? { id: '__none' } : q)));
    world.people3 = (world.people3 || []).concat(P.map((p, i) => ({ p, q: L[i] })));
    P.forEach((p, i) => {
      const q = L[i];
      const hk = q.pal ? hairFor(q.pal, q.hat) : null;
      if (hk) {
        const hm = new T.Mesh(hairGeo(hk), mat({ color: q.pal.hair || '#2a2018', roughness: 0.75 }));
        hm.position.set(0, 0.005, 0.01);
        hm.scale.set(1, 1, 1.12);
        hm.castShadow = true;
        p.B.head.add(hm);
      }
      if (q.hat && hatGeo(q.hat)) {
        const hm = new T.Mesh(hatGeo(q.hat), mat({ color: q.hatCol || '#1c1a18', roughness: 0.7 }));
        hm.position.set(0, 0.005, 0.01);
        hm.scale.set(1, 1, 1.12);
        hm.castShadow = true;
        p.B.head.add(hm);
      }
    });
    // custom poses and speaking gestures, after the engine's own animation each frame
    world.on((t) => {
      const spk = world.info && world.info.speaker;
      P.forEach((p, i) => {
        const q = L[i];
        if (q.speakPose && spk === q.id) return;
        if (q.custom) applyPose(p, q.custom, t, q.po);
      });
    });
    return P;
  }

  /* ------------------------------------------------------------------ radio sets */
  const STATIONS = {
    uk: ['DROITWICH', 'LONDON', 'NORTH', 'SCOTTISH', 'PARIS', 'HILVERSUM', 'ATHLONE'],
    us: ['550', '700', '880', '1010', '1200', '1400', '1600'],
    fr: ['PARIS', 'RADIO-CITÉ', 'LYON', 'VICHY', 'LONDRES', 'ALGER', 'SOTTENS'],
    de: ['BERLIN', 'DEUTSCHLAND', 'MÜNCHEN', 'WIEN', 'HAMBURG', 'BRESLAU', 'KÖNIGSBERG'],
    it: ['ROMA', 'MILANO', 'TORINO', 'NAPOLI', 'FIRENZE', 'BARI', 'PALERMO'],
    su: ['МОСКВА', 'ЛЕНИНГРАД', 'КИЕВ', 'МИНСК', 'ХАРЬКОВ'],
  };
  function dialTex(nat, round) {
    return texOf('dial|' + nat + (round ? 'r' : ''), 256, round ? 256 : 128, (g, w, h, R) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#e8c888');
      gr.addColorStop(1, '#c89858');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(40,24,10,0.85)';
      g.strokeStyle = 'rgba(40,24,10,0.85)';
      const names = STATIONS[nat] || STATIONS.uk;
      if (round) {
        g.lineWidth = 2;
        g.beginPath();
        g.arc(w / 2, h / 2, w * 0.42, 0, TAU);
        g.stroke();
        for (let i = 0; i < 40; i++) {
          const a = Math.PI * 0.8 + (i / 39) * Math.PI * 1.4;
          g.beginPath();
          g.moveTo(w / 2 + Math.cos(a) * w * 0.36, h / 2 + Math.sin(a) * h * 0.36);
          g.lineTo(w / 2 + Math.cos(a) * w * (i % 5 ? 0.39 : 0.41), h / 2 + Math.sin(a) * h * (i % 5 ? 0.39 : 0.41));
          g.stroke();
        }
        g.font = '600 17px "Source Sans 3", Arial, sans-serif';
        g.textAlign = 'center';
        names.slice(0, 6).forEach((n, i) => {
          const a = Math.PI * 0.85 + (i / 5) * Math.PI * 1.3;
          g.fillText(n, w / 2 + Math.cos(a) * w * 0.26, h / 2 + Math.sin(a) * h * 0.26 + 6);
        });
        g.strokeStyle = '#6a1a10';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(w / 2, h / 2);
        g.lineTo(w / 2 + Math.cos(-0.5) * w * 0.4, h / 2 + Math.sin(-0.5) * h * 0.4);
        g.stroke();
      } else {
        g.lineWidth = 1.5;
        for (let i = 0; i < 60; i++) {
          const x = 12 + (i / 59) * (w - 24);
          g.beginPath();
          g.moveTo(x, h * 0.62);
          g.lineTo(x, h * (i % 5 ? 0.7 : 0.76));
          g.stroke();
        }
        g.font = '600 15px "Source Sans 3", Arial, sans-serif';
        g.textAlign = 'center';
        names.forEach((n, i) => {
          g.save();
          g.translate(18 + (i / (names.length - 1)) * (w - 36), h * 0.45);
          g.scale(0.62, 1);
          g.fillText(n, 0, 0);
          g.restore();
        });
        g.fillStyle = '#6a1a10';
        g.fillRect(w * 0.37, 6, 3, h - 12);
      }
      noiseSpecks(g, w, h, R, 600, '60,30,10', 0, 0.15, 1, 2);
    });
  }
  // speaker cloth behind a fret: sunburst rays, vertical bars, or plain
  function grilleTex(kind, wood, cloth) {
    return texOf('grille|' + kind + wood + cloth, 256, 256, (g, w, h, R) => {
      g.fillStyle = cloth;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        g.fillStyle = `rgba(0,0,0,${0.06 + R() * 0.06})`;
        g.fillRect(0, y, w, 1);
      }
      for (let x = 0; x < w; x += 3) {
        g.fillStyle = 'rgba(255,240,210,0.05)';
        g.fillRect(x, 0, 1, h);
      }
      g.fillStyle = wood;
      if (kind === 'sunburst') {
        const cx = w / 2, cy = h * 1.02;
        for (let i = 0; i < 11; i++) {
          const a0 = Math.PI + (i / 11) * Math.PI + 0.06, a1 = Math.PI + ((i + 1) / 11) * Math.PI - 0.06;
          if (i % 2) continue;
          g.beginPath();
          g.moveTo(cx, cy);
          g.arc(cx, cy, w * 0.95, a0, a1);
          g.closePath();
          g.fill();
        }
        g.beginPath();
        g.arc(cx, cy, w * 0.22, Math.PI, TAU);
        g.fill();
      } else if (kind === 'bars') {
        for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h);
      } else if (kind === 'hbars') {
        for (let y = 0; y < h; y += 28) g.fillRect(0, y, w, 12);
      } else if (kind === 'gothic') {
        for (let x = 16; x < w; x += 56) {
          g.fillRect(x - 10, 0, 20, h);
        }
        g.beginPath();
        g.arc(w / 2, 0, w * 0.7, 0, Math.PI);
        g.lineWidth = 16;
        g.strokeStyle = wood;
        g.stroke();
      }
    });
  }
  const bakel = (col) => mat({ color: col, roughness: 0.28, metalness: 0.05 });
  function dialMat(nat, round, on) {
    const t = dialTex(nat, round);
    return new T.MeshStandardMaterial({ map: t.map, emissive: '#ffb45a', emissiveMap: t.map, emissiveIntensity: on === false ? 0.05 : 1.25, roughness: 0.3 });
  }
  function knob(r, col, x, y, z) {
    const k = new T.Mesh(new T.CylinderGeometry(r, r * 1.08, r * 0.9, 14), bakel(col || '#1a0e08'));
    k.rotation.x = Math.PI / 2;
    k.position.set(x, y, z);
    return k;
  }
  /* returns a Group, front toward +z, base at y = 0; userData.dial = local position of the dial */
  function radioSet(kind, o = {}) {
    const g = new T.Group();
    const nat = o.nat || 'uk';
    const walnut = tmat(woodTex(o.wood || '#5a3218'), 0.5, { roughness: 0.32 });
    let dial = [0, 0.2, 0.15];
    if (kind === 'uk' || kind === 'fr') {
      // a wooden table set with an arched top and a fretted speaker grille
      const w = kind === 'fr' ? 0.34 : 0.4, h = kind === 'fr' ? 0.44 : 0.46, d = 0.25;
      const s = new T.Shape();
      const ar = w / 2;
      s.moveTo(-w / 2, 0);
      s.lineTo(w / 2, 0);
      s.lineTo(w / 2, h - ar * (kind === 'fr' ? 1.1 : 0.7));
      if (kind === 'fr') s.quadraticCurveTo(w / 2, h, 0, h);
      else s.absarc(0, h - ar * 0.7, ar, 0, Math.PI, false);
      if (kind === 'fr') s.quadraticCurveTo(-w / 2, h, -w / 2, h - ar * 1.1);
      s.lineTo(-w / 2, 0);
      const cg = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 16 });
      cg.translate(0, 0, -d / 2);
      const cab = new T.Mesh(cg, walnut);
      cab.castShadow = cab.receiveShadow = true;
      g.add(cab);
      const gm = new T.MeshStandardMaterial({ map: grilleTex(kind === 'fr' ? 'gothic' : 'sunburst', o.wood ? shade(o.wood, 0.8) : '#3a1e0c', '#a08a68').map, roughness: 0.9 });
      const gs = new T.Shape();
      const gw = w * 0.7, gy0 = h * 0.36, gh2 = h * 0.5;
      gs.moveTo(-gw / 2, gy0);
      gs.lineTo(gw / 2, gy0);
      gs.lineTo(gw / 2, gy0 + gh2 * 0.6);
      gs.quadraticCurveTo(gw / 2, gy0 + gh2, 0, gy0 + gh2);
      gs.quadraticCurveTo(-gw / 2, gy0 + gh2, -gw / 2, gy0 + gh2 * 0.6);
      gs.lineTo(-gw / 2, gy0);
      const gg = new T.ShapeGeometry(gs);
      const uv = gg.attributes.uv, p = gg.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + gw / 2) / gw, (p.getY(i) - gy0) / gh2);
      const gr = new T.Mesh(gg, gm);
      gr.position.z = d / 2 + 0.009;
      g.add(gr);
      const dm = new T.Mesh(new T.PlaneGeometry(w * 0.5, 0.06), dialMat(nat, false, o.on));
      dm.position.set(0, h * 0.24, d / 2 + 0.01);
      g.add(dm);
      dial = [0, h * 0.24, d / 2 + 0.02];
      for (const x of [-w * 0.3, 0, w * 0.3]) g.add(knob(0.018, '#2a160a', x, h * 0.1, d / 2 + 0.02));
    } else if (kind === 'console') {
      // an American floor-standing console
      const w = 0.72, h = 1.02, d = 0.36;
      g.add(rboxM(w, h - 0.08, d, 0.03, walnut, 0, 0.08 + (h - 0.08) / 2, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxM(0.06, 0.1, 0.06, walnut, sx * (w / 2 - 0.06), 0.05, sz * (d / 2 - 0.06)));
      const gm = new T.MeshStandardMaterial({ map: grilleTex('bars', '#2a160a', '#8a765a').map, roughness: 0.9 });
      const gr = new T.Mesh(new T.PlaneGeometry(w * 0.72, h * 0.46), gm);
      gr.position.set(0, h * 0.4, d / 2 + 0.002);
      g.add(gr);
      const dm = new T.Mesh(new T.CircleGeometry(0.085, 32), dialMat(nat, true, o.on));
      dm.position.set(0, h * 0.8, d / 2 + 0.003);
      g.add(dm);
      const bez = new T.Mesh(new T.TorusGeometry(0.088, 0.008, 6, 32), mat({ color: '#b89a5a', metalness: 0.9, roughness: 0.3 }));
      bez.position.copy(dm.position);
      g.add(bez);
      dial = [0, h * 0.8, d / 2 + 0.02];
      for (const x of [-0.26, -0.15, 0.15, 0.26]) g.add(knob(0.024, '#1a0e06', x, h * 0.8, d / 2 + 0.015));
    } else if (kind === 'table_us') {
      const w = 0.36, h = 0.23, d = 0.19;
      g.add(rboxM(w, h, d, 0.045, bakel(o.col || '#4a2a16'), 0, h / 2, 0));
      const gm = new T.MeshStandardMaterial({ map: grilleTex('hbars', o.col || '#4a2a16', '#9a8a6a').map, roughness: 0.9 });
      const gr = new T.Mesh(new T.PlaneGeometry(w * 0.4, h * 0.6), gm);
      gr.position.set(-w * 0.2, h * 0.5, d / 2 + 0.001);
      g.add(gr);
      const dm = new T.Mesh(new T.PlaneGeometry(w * 0.34, h * 0.36), dialMat(nat, false, o.on));
      dm.position.set(w * 0.22, h * 0.58, d / 2 + 0.002);
      g.add(dm);
      dial = [w * 0.22, h * 0.58, d / 2 + 0.02];
      for (const x of [w * 0.12, w * 0.32]) g.add(knob(0.018, '#1a0e06', x, h * 0.2, d / 2 + 0.01));
    } else if (kind === 've301') {
      // the Volksempfänger: black bakelite, a round speaker, a small dial slot
      const w = 0.28, h = 0.38, d = 0.19;
      const bk = bakel('#0e0c0b');
      g.add(rboxM(w, h, d, 0.015, bk, 0, h / 2, 0));
      g.add(rboxM(w * 0.9, 0.03, d * 0.9, 0.01, bk, 0, h + 0.012, 0));
      const cloth = new T.Mesh(new T.CircleGeometry(0.095, 32), new T.MeshStandardMaterial({ map: grilleTex('plain', '#000', '#6a5a44').map, roughness: 0.95 }));
      cloth.position.set(0, h * 0.63, d / 2 + 0.003);
      g.add(cloth);
      const rim = new T.Mesh(new T.TorusGeometry(0.097, 0.006, 6, 32), bk);
      rim.position.copy(cloth.position);
      g.add(rim);
      const dm = new T.Mesh(new T.PlaneGeometry(0.11, 0.035), dialMat('de', false, o.on));
      dm.position.set(0, h * 0.24, d / 2 + 0.003);
      g.add(dm);
      dial = [0, h * 0.24, d / 2 + 0.02];
      for (const x of [-0.085, 0.085]) g.add(knob(0.02, '#0e0c0b', x, h * 0.12, d / 2 + 0.012));
    } else if (kind === 'portable') {
      const w = 0.33, h = 0.2, d = 0.2;
      const lea = mat({ color: '#3a2618', roughness: 0.6 });
      g.add(rboxM(w, h, d, 0.012, lea, 0, h / 2, 0));
      const lid = rboxM(w, 0.02, d, 0.008, lea, 0, 0, 0);
      lid.position.set(0, h + 0.1, -d / 2 - 0.02);
      lid.rotation.x = -1.4;
      lid.position.set(0, h + d / 2 - 0.01, -d / 2 + 0.005);
      g.add(lid);
      const dm = new T.Mesh(new T.PlaneGeometry(w * 0.6, 0.05), dialMat(nat, false, o.on));
      dm.rotation.x = -Math.PI / 2 + 0.4;
      dm.position.set(0, h + 0.004, 0.02);
      g.add(dm);
      dial = [0, h + 0.02, 0.04];
      for (const x of [-0.12, 0.12]) {
        const k = knob(0.016, '#1a0e06', x, h + 0.01, -0.05);
        k.rotation.x = 0;
        g.add(k);
      }
    } else if (kind === 'field') {
      // a field wireless set: grey-green steel cases, dials, headphones
      const w = 0.42, h = 0.34, d = 0.24;
      const st = mat({ color: '#4a4c40', roughness: 0.55, metalness: 0.35 });
      g.add(rboxM(w, h, d, 0.01, st, 0, h / 2, 0));
      g.add(rboxM(w, h * 0.8, d, 0.01, st, 0, h + h * 0.4 + 0.005, 0));
      const pan = mat({ color: '#1a1a18', roughness: 0.5 });
      g.add(boxM(w * 0.9, h * 0.7, 0.01, pan, 0, h * 1.4, d / 2 + 0.002, false));
      const dm = new T.Mesh(new T.CircleGeometry(0.05, 24), dialMat('de', true, o.on));
      dm.position.set(-0.1, h * 1.45, d / 2 + 0.008);
      g.add(dm);
      dial = [-0.1, h * 1.45, d / 2 + 0.03];
      for (const x of [0.04, 0.12]) g.add(knob(0.018, '#0e0e0c', x, h * 1.45, d / 2 + 0.012));
      const hp = new T.Mesh(new T.TorusGeometry(0.08, 0.008, 6, 20, Math.PI), mat({ color: '#141414', roughness: 0.5 }));
      hp.position.set(0.05, h * 1.8 + 0.01, 0.02);
      g.add(hp);
    }
    g.traverse((m) => m.isMesh && (m.castShadow = true, (m.receiveShadow = true)));
    g.userData.dial = dial;
    return g;
  }
  // the dial's own glow: a small warm light in front of the set, flickering faintly with the valves
  function dialLight(world, grp, o = {}) {
    const d = new T.Vector3(...grp.userData.dial);
    grp.updateMatrixWorld(true);
    grp.localToWorld(d);
    const L = new T.PointLight(o.color || '#ffae58', 1, 0, 2);
    const base = (o.power == null ? 0.35 : o.power) * 0.25;
    const fwd = new T.Vector3(0, 0, 0.35).applyQuaternion(grp.getWorldQuaternion(new T.Quaternion()));
    L.position.copy(d).add(fwd);
    world.scene.add(L);
    // remembered for the radio insert: a close-up of this set, its dial lit
    if (!world.radio3) world.radio3 = { at: d.clone(), fwd: fwd.clone().setY(0).normalize() };
    world.on((t) => (L.intensity = base * (0.94 + 0.06 * Math.sin(t * 13.7) * Math.sin(t * 5.1))));
    glows(world, [{ x: d.x + fwd.x * 0.06, y: d.y, z: d.z + fwd.z * 0.06, s: o.glow || 0.12, c: [1.0, 0.62, 0.28], a: 0.4 }]);
    return L;
  }

  /* ------------------------------------------------------------------ light helpers */
  // additive glow sprites: [{x,y,z,s,c:[r,g,b],a,flick}]
  function glows(world, list, o = {}) {
    if (!list.length) return;
    W3.particles(world, {
      count: list.length,
      tex: 'glow',
      additive: true,
      order: o.order || 14,
      fn: (i, t, out) => {
        const q = list[i];
        const f = q.flick ? 0.85 + 0.15 * Math.sin(t * 9 + i) * Math.sin(t * 5.3 + i * 2) : 1;
        out.x = q.x;
        out.y = q.y;
        out.z = q.z;
        out.w = out.h = q.s;
        out.r = q.c[0] * f;
        out.g = q.c[1] * f;
        out.b = q.c[2] * f;
        out.a = q.a == null ? 1 : q.a;
      },
    });
  }
  // a spot aimed at a target, intensity given as illuminance at the target
  function spotAt(world, col, from, to, lux, o = {}) {
    const L = new T.SpotLight(col, 1, 0, o.angle || 0.8, o.pen == null ? 0.7 : o.pen, 2);
    L.position.set(...from);
    L.target.position.set(...to);
    L.intensity = lux * L.position.distanceToSquared(L.target.position);
    if (o.shadow) {
      L.castShadow = true;
      L.shadow.mapSize.set(o.map || 1024, o.map || 1024);
      L.shadow.bias = o.bias == null ? -0.0005 : o.bias;
      L.shadow.normalBias = 0.02;
      L.shadow.camera.near = o.near || 0.2;
      L.shadow.camera.far = o.far || 40;
      L.shadow.radius = 3;
    }
    world.scene.add(L);
    world.scene.add(L.target);
    return L;
  }
  function pointAt(world, col, pos, lux, dist, o = {}) {
    const L = new T.PointLight(col, lux * dist * dist, o.range || 0, 2);
    L.position.set(...pos);
    world.scene.add(L);
    return L;
  }
  // haze in a light: a soft additive cone (lamps, windows, floodlights)
  function beamCone(world, from, to, r0, r1, col, amt, o = {}) {
    const len = new T.Vector3(...from).distanceTo(new T.Vector3(...to));
    const geo = new T.CylinderGeometry(r0, r1, len, 24, 1, true);
    geo.translate(0, -len / 2, 0);
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: { uC: { value: new T.Color(col) }, uA: { value: amt } },
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float a = e * uA * smoothstep(0.0, 0.25, vY) * (0.35 + 0.65 * vY); gl_FragColor = vec4(uC * a, 1.0); }',
    });
    const me = new T.Mesh(geo, m);
    me.position.set(...from);
    const dir = new T.Vector3(...to).sub(new T.Vector3(...from)).normalize();
    me.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dir);
    me.renderOrder = o.order || 11;
    me.frustumCulled = false;
    world.scene.add(me);
    return me;
  }
  // dust motes drifting in a box of light
  function motes(world, box, o = {}) {
    const n = o.count || 160;
    W3.particles(world, {
      count: n,
      tex: 'spark',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const a = hh(i * 1.3), b = hh(i * 2.9), c = hh(i * 4.1);
        out.x = box[0] + a * (box[3] - box[0]) + Math.sin(t * 0.13 + i) * 0.05;
        out.y = box[1] + ((b + t * 0.004 * (0.4 + c)) % 1) * (box[4] - box[1]);
        out.z = box[2] + c * (box[5] - box[2]);
        const k = (o.gain || 0.3) * (0.4 + 0.6 * Math.sin(t * (0.6 + a) + i) ** 2);
        out.r = 0.95 * k;
        out.g = 0.85 * k;
        out.b = 0.7 * k;
        out.a = 1;
        out.w = out.h = 0.003 + a * 0.004;
      },
    });
  }
  function smokeWisp(world, x, y, z, o = {}) {
    const n = o.count || 36;
    const col = new T.Color(o.color || '#9a9ea6');
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 13,
      fn: (i, t, out) => {
        const life = o.life || 6;
        const ph = ((t * 0.5 + hh(i * 3.3 + x) * life) % life) / life;
        out.x = x + Math.sin(ph * 6 + t * 0.4 + hh(i) * 2) * 0.04 * ph + ph * 0.1;
        out.y = y + ph * (o.rise || 0.7);
        out.z = z + Math.cos(ph * 5 + t * 0.3) * 0.03 * ph;
        out.w = out.h = 0.02 + ph * (o.size || 0.22);
        const k = (o.gain || 1) * 0.6;
        out.r = col.r * k;
        out.g = col.g * k;
        out.b = col.b * k;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.3)) * 0.1 * (o.alpha || 1);
        out.rot = ph * 2 + i;
      },
    });
  }
  // flames on a coal bed or a log fire: particles + glow + flickering light
  function hearthFire(world, x, y, z, o = {}) {
    const w = o.w || 0.4, n = o.n || 26;
    W3.particles(world, {
      count: n,
      tex: 'flame',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const life = 0.45 + hh(i * 3.1) * 0.4;
        const ph = ((t + hh(i * 7.7) * life) % life) / life;
        const sz = o.size || 0.16;
        out.x = x + (hh(i * 1.3) - 0.5) * w + Math.sin(t * 3 + i) * 0.02 * ph;
        out.z = z + (hh(i * 2.9) - 0.5) * (o.d || 0.12);
        out.y = y + ph * sz * (1 + hh(i * 5.1));
        const k = 1 - ph;
        out.w = sz * (0.4 + 0.5 * hh(i * 9.3)) * (0.5 + 0.6 * k);
        out.h = out.w * 1.9;
        const inten = o.inten || 1;
        out.r = 3.0 * inten;
        out.g = Math.max(0, 0.85 - ph * 1.1) * 2.2 * inten;
        out.b = Math.max(0, 0.4 - ph * 1.6) * 1.3 * inten;
        out.a = Math.min(1, ph * 8) * k * 0.85;
        out.rot = (hh(i * 4.4) - 0.5) * 0.4;
      },
    });
    glows(world, [{ x, y: y + 0.12, z, s: (o.glow || 1.2) * w * 2.5, c: [1.1, 0.45, 0.14], a: 0.55, flick: true }]);
    const L = new T.PointLight(o.color || '#ff8a3a', 1, 0, 2);
    const base = (o.lux || 1.6) * 4; // ~lux at 2 m
    L.position.set(x + (o.lx || 0), y + 0.35, z + (o.lz || 0.35));
    world.scene.add(L);
    world.on((t) => (L.intensity = base * (0.78 + 0.14 * Math.sin(t * 7.1) * Math.sin(t * 3.3 + 1) + 0.08 * Math.sin(t * 17.3))));
    return L;
  }
  function coalTex() {
    return texOf('coals', 256, 128, (g, w, h, R) => {
      g.fillStyle = '#0a0604';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = R() * w, y = R() * h, r = 6 + R() * 16;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const hot = R();
        gr.addColorStop(0, hot < 0.5 ? 'rgba(255,170,60,1)' : 'rgba(200,60,10,1)');
        gr.addColorStop(0.6, 'rgba(120,20,0,0.6)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let i = 0; i < 60; i++) {
        g.fillStyle = 'rgba(10,6,4,0.85)';
        g.beginPath();
        g.ellipse(R() * w, R() * h, 4 + R() * 10, 3 + R() * 7, R() * 3, 0, TAU);
        g.fill();
      }
    });
  }
  // candle flames at points: [{x,y,z}]
  function candles(world, list, o = {}) {
    const wax = mat({ color: o.wax || '#e0d8c4', roughness: 0.6, emissive: '#ffb060', emissiveIntensity: 0.08 });
    for (const c of list) {
      const h = c.h || 0.14;
      const m = new T.Mesh(new T.CylinderGeometry(0.012, 0.013, h, 10), wax);
      m.position.set(c.x, c.y + h / 2, c.z);
      world.scene.add(m);
      c.top = c.y + h;
    }
    W3.particles(world, {
      count: list.length * 2,
      tex: 'flame',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const c = list[i >> 1];
        const fl = 0.85 + 0.15 * Math.sin(t * 7 + i * 1.3) * Math.sin(t * 3.1 + i);
        out.x = c.x + Math.sin(t * 2 + i) * 0.002;
        out.y = c.top + 0.025;
        out.z = c.z;
        out.w = (i & 1 ? 0.018 : 0.03) * fl;
        out.h = out.w * 2.4;
        out.r = 3.2 * fl;
        out.g = (i & 1 ? 2.6 : 1.7) * fl;
        out.b = (i & 1 ? 1.4 : 0.5) * fl;
        out.a = i & 1 ? 1 : 0.7;
      },
    });
    glows(world, list.map((c) => ({ x: c.x, y: c.top + 0.03, z: c.z, s: 0.3, c: [1.0, 0.6, 0.25], a: 0.5, flick: true })));
    if (o.light !== false) {
      const n = Math.min(o.lights || 2, list.length);
      for (let i = 0; i < n; i++) {
        const c = list[Math.floor((i / n) * list.length)];
        const L = new T.PointLight('#ffb070', 1, 0, 2);
        const base = (o.lux || 0.5) * 1.0;
        L.position.set(c.x, c.top + 0.08, c.z);
        world.scene.add(L);
        world.on((t) => (L.intensity = base * (0.88 + 0.12 * Math.sin(t * 6 + i) * Math.sin(t * 2.7 + i))));
      }
    }
  }

  /* ------------------------------------------------------------------ lamps */
  function shadeMat(col, glow) {
    return new T.MeshStandardMaterial({ color: col, roughness: 0.9, side: T.DoubleSide, emissive: '#ffb060', emissiveIntensity: glow == null ? 0.9 : glow, transparent: false });
  }
  /* a standard lamp: turned pole, a fabric shade; key spot down (optionally shadowing), fill up */
  function standardLamp(world, x, z, o = {}) {
    const g = new T.Group();
    const wood = tmat(woodTex(o.wood || '#4a2a14'), 0.4, { roughness: 0.35 });
    g.add(new T.Mesh(lathe([[0, 0], [0.16, 0], [0.16, 0.03], [0.05, 0.06], [0.03, 0.12], [0.025, 1.3], [0.035, 1.33], [0.02, 1.4], [0, 1.4]], 16), wood));
    const sh = new T.Mesh(lathe([[0.26, 1.34], [0.24, 1.38], [0.15, 1.62], [0.14, 1.63]], 24), shadeMat(o.shade || '#d8c49a', o.glow));
    g.add(sh);
    // fringe
    g.add(new T.Mesh(new T.CylinderGeometry(0.262, 0.265, 0.04, 24, 1, true), shadeMat('#b89a6a', 0.5)));
    g.children[g.children.length - 1].position.y = 1.33;
    g.position.set(x, 0, z);
    g.traverse((m) => m.isMesh && (m.castShadow = false, (m.receiveShadow = true)));
    world.scene.add(g);
    const lux = o.lux || 3;
    const key = spotAt(world, o.color || '#ffc27a', [x, 1.5, z], [x + (o.aim ? o.aim[0] : 0), 0, z + (o.aim ? o.aim[1] : 0)], lux, { angle: 1.05, pen: 0.8, shadow: o.shadow !== false, map: 1024, near: 0.1, far: 8 });
    const up = pointAt(world, o.color || '#ffc27a', [x, 1.55, z], lux * 0.45, 1.5);
    glows(world, [{ x, y: 1.47, z, s: 0.9, c: [1, 0.7, 0.36], a: 0.35 }]);
    return { g, key, up };
  }
  function tableLamp(world, x, y, z, o = {}) {
    const g = new T.Group();
    const base = o.brass ? mat({ color: '#9a7a3a', metalness: 0.9, roughness: 0.35 }) : bakel(o.baseCol || '#3a2a1a');
    g.add(new T.Mesh(lathe([[0, 0], [0.08, 0], [0.08, 0.02], [0.03, 0.05], [0.05, 0.14], [0.02, 0.26], [0.01, 0.3], [0, 0.3]], 16), base));
    const sh = new T.Mesh(lathe([[0.14, 0.24], [0.13, 0.26], [0.08, 0.44], [0.075, 0.445]], 20), shadeMat(o.shade || '#d8c49a', o.glow == null ? 0.7 : o.glow));
    g.add(sh);
    g.position.set(x, y, z);
    world.scene.add(g);
    const lux = o.lux || 1.6;
    // the pool on the table top, light through the shade on faces nearby, a little up
    const key = spotAt(world, o.color || '#ffc27a', [x, y + 0.34, z], [x, y, z], lux, { angle: 1.25, pen: 0.85, shadow: !!o.shadow, near: 0.05, far: 6 });
    const side = pointAt(world, o.color || '#ffc27a', [x, y + 0.36, z], lux * 0.35, 1.0);
    glows(world, [{ x, y: y + 0.35, z, s: 0.55, c: [1, 0.7, 0.36], a: 0.3 }]);
    return { g, key, up: side };
  }
  // a ceiling pendant: cord, a glass or enamel shade, a bare bulb glow; lux at o.targetY (table top)
  function pendant(world, x, y, z, o = {}) {
    const g = new T.Group();
    const drop = o.drop || 0.7;
    const cord = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, drop, 5), mat({ color: '#141210' }));
    cord.position.set(0, -drop / 2, 0);
    g.add(cord);
    let shadeM;
    if (o.kind === 'enamel') shadeM = new T.MeshStandardMaterial({ color: o.on === false ? '#8a8a84' : '#c8c8c0', roughness: 0.35, side: T.DoubleSide, emissive: '#ffe8c0', emissiveIntensity: o.on === false ? 0 : 0.08 });
    else shadeM = new T.MeshStandardMaterial({ color: o.col || '#e8dcc0', roughness: 0.6, side: T.DoubleSide, emissive: '#ffc070', emissiveIntensity: o.on === false ? 0 : 0.45 });
    const sh = new T.Mesh(o.kind === 'enamel' ? lathe([[0.02, 0], [0.05, -0.02], [0.2, -0.12], [0.21, -0.13]], 20) : lathe([[0.02, 0.02], [0.12, -0.02], [0.17, -0.1], [0.14, -0.16], [0, -0.17]], 20), shadeM);
    sh.position.y = -drop;
    g.add(sh);
    const bulb = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), new T.MeshBasicMaterial({ color: o.on === false ? '#555' : '#fff2d8' }));
    bulb.position.y = -drop - 0.06;
    g.add(bulb);
    g.position.set(x, y, z);
    world.scene.add(g);
    if (o.on === false) return { g };
    const by = y - drop - 0.08;
    const lux = o.lux || 2.0;
    const ty = o.targetY == null ? 0.77 : o.targetY;
    const key = spotAt(world, o.color || '#ffd8a0', [x, by, z], [x, ty, z], lux, { angle: o.angle || 1.2, pen: 0.9, shadow: o.shadow !== false, near: 0.05, far: 8, map: 1024 });
    const fill = pointAt(world, o.color || '#ffd8a0', [x, by - 0.35, z], lux * 0.22, 1.5);
    glows(world, [{ x, y: by, z, s: o.glowS || 0.55, c: [1, 0.8, 0.5], a: 0.35 }]);
    return { g, key, fill };
  }
  // the light a practical returns from the walls and ceiling (there is no global illumination)
  function bounce(world, pos, col, lux) {
    return pointAt(world, col || '#ffd0a0', pos, lux, 2);
  }

  /* ------------------------------------------------------------------ furniture (front toward +z, on the floor at y = 0) */
  function place(world, g, x, z, ry = 0, y = 0) {
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.traverse((m) => m.isMesh && (m.castShadow = m.castShadow !== false, (m.receiveShadow = true)));
    world.scene.add(g);
    return g;
  }
  function legs4(g, w, d, h, m, r = 0.025, inset = 0.05) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const l = new T.Mesh(lathe([[0, 0], [r * 0.7, 0], [r, h * 0.2], [r * 0.8, h * 0.5], [r * 1.1, h * 0.85], [r, h], [0, h]], 8), m);
        l.position.set(sx * (w / 2 - inset), 0, sz * (d / 2 - inset));
        g.add(l);
      }
  }
  /* armchairs: wing (English), club, easy (American overstuffed); fab = upholstery material */
  function armchair(kind, fab, woodM) {
    const g = new T.Group();
    const wd = woodM || tmat(woodTex('#3a2010'), 0.4, { roughness: 0.4 });
    if (kind === 'wing') {
      g.add(rboxM(0.78, 0.26, 0.74, 0.03, fab, 0, 0.21, 0));
      g.add(rboxM(0.56, 0.13, 0.6, 0.05, fab, 0, 0.4, 0.05));
      const back = rboxM(0.62, 0.7, 0.16, 0.05, fab, 0, 0.72, -0.29);
      back.rotation.x = -0.12;
      g.add(back);
      for (const s of [-1, 1]) {
        g.add(rboxM(0.12, 0.3, 0.7, 0.05, fab, s * 0.33, 0.5, 0.02));
        const wing = rboxM(0.09, 0.4, 0.3, 0.04, fab, s * 0.34, 0.9, -0.2);
        wing.rotation.y = s * 0.25;
        g.add(wing);
      }
      legs4(g, 0.72, 0.68, 0.09, wd, 0.022);
    } else if (kind === 'club') {
      g.add(rboxM(0.84, 0.3, 0.8, 0.06, fab, 0, 0.23, 0));
      g.add(rboxM(0.56, 0.12, 0.6, 0.05, fab, 0, 0.42, 0.06));
      const back = rboxM(0.8, 0.46, 0.2, 0.08, fab, 0, 0.62, -0.3);
      back.rotation.x = -0.15;
      g.add(back);
      for (const s of [-1, 1]) g.add(rboxM(0.16, 0.32, 0.78, 0.07, fab, s * 0.34, 0.52, 0));
      legs4(g, 0.76, 0.72, 0.08, wd, 0.025);
    } else {
      // easy chair: skirted base, rolled arms
      g.add(rboxM(0.9, 0.34, 0.84, 0.05, fab, 0, 0.17, 0));
      g.add(rboxM(0.62, 0.15, 0.66, 0.06, fab, 0, 0.42, 0.06));
      const back = rboxM(0.84, 0.56, 0.2, 0.08, fab, 0, 0.7, -0.32);
      back.rotation.x = -0.14;
      g.add(back);
      for (const s of [-1, 1]) {
        g.add(rboxM(0.14, 0.3, 0.8, 0.05, fab, s * 0.38, 0.47, 0.02));
        const roll = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.8, 14), fab);
        roll.rotation.x = Math.PI / 2;
        roll.position.set(s * 0.39, 0.62, 0.02);
        g.add(roll);
      }
    }
    g.userData.seat = [0, 0.1];
    return g;
  }
  function settee(fab, w = 1.7, woodM) {
    const g = new T.Group();
    const wd = woodM || tmat(woodTex('#3a2010'), 0.4, { roughness: 0.4 });
    g.add(rboxM(w, 0.28, 0.78, 0.04, fab, 0, 0.22, 0));
    for (let i = 0; i < 2; i++) g.add(rboxM((w - 0.34) / 2 - 0.01, 0.12, 0.62, 0.05, fab, (i - 0.5) * ((w - 0.34) / 2), 0.41, 0.05));
    const back = rboxM(w - 0.1, 0.52, 0.18, 0.06, fab, 0, 0.68, -0.3);
    back.rotation.x = -0.13;
    g.add(back);
    for (const s of [-1, 1]) g.add(rboxM(0.16, 0.34, 0.76, 0.06, fab, s * (w / 2 - 0.08), 0.5, 0));
    legs4(g, w - 0.06, 0.72, 0.09, wd, 0.024);
    return g;
  }
  // a plain dining/kitchen chair; kind: spindle | bentwood | ladder
  const CHAIRG = new Map();
  function chairGeo(kind, col) {
    const key = kind + col;
    if (CHAIRG.has(key)) return CHAIRG.get(key);
    const P = [];
    const c = col || '#3a2414';
    for (const [x, z] of [[-0.2, -0.19], [0.2, -0.19], [-0.19, 0.18], [0.19, 0.18]]) P.push([cy(0.017, 0.014, 0.45, x, 0.225, z, 8), c]);
    P.push([bx(0.44, 0.035, 0.42, 0, 0.455, 0), kind === 'bentwood' ? shade(c, 0.7) : c]);
    if (kind === 'bentwood') {
      const hoop = new T.TorusGeometry(0.19, 0.012, 6, 20, Math.PI);
      hoop.translate(0, 0.72, -0.2);
      P.push([hoop, c]);
      P.push([cy(0.012, 0.012, 0.34, -0.19, 0.64, -0.2, 6), c]);
      P.push([cy(0.012, 0.012, 0.34, 0.19, 0.64, -0.2, 6), c]);
      const ring = new T.TorusGeometry(0.17, 0.008, 5, 18);
      ring.rotateX(Math.PI / 2);
      ring.translate(0, 0.2, 0);
      P.push([ring, c]);
    } else {
      P.push([cy(0.018, 0.018, 0.52, -0.2, 0.72, -0.19, 8), c]);
      P.push([cy(0.018, 0.018, 0.52, 0.2, 0.72, -0.19, 8), c]);
      if (kind === 'ladder') for (const y of [0.62, 0.74, 0.86]) P.push([bx(0.4, 0.05, 0.02, 0, y, -0.19), c]);
      else {
        P.push([bx(0.44, 0.07, 0.03, 0, 0.94, -0.19), c]);
        for (const x of [-0.1, 0, 0.1]) P.push([cy(0.01, 0.01, 0.42, x, 0.7, -0.19, 6), c]);
      }
      P.push([bx(0.4, 0.02, 0.02, 0, 0.14, 0.18), c]);
    }
    const g = merged(P);
    CHAIRG.set(key, g);
    return g;
  }
  function chair(world, kind, col, x, z, ry) {
    const m = new T.Mesh(chairGeo(kind, col), mat({ vertexColors: true, roughness: 0.55 }));
    m.castShadow = m.receiveShadow = true;
    return place(world, m, x, z, ry);
  }
  /* a table: rect or round top; cloth: material for a cloth with a drop; o.h height */
  function table(world, x, z, o = {}) {
    const g = new T.Group();
    const wd = o.wood || tmat(woodTex(o.tone || '#4a2a16'), 0.6, { roughness: 0.4 });
    const h = o.h || 0.75, w = o.w || 1.2, d = o.d || 0.8;
    if (o.round) {
      const top = new T.Mesh(new T.CylinderGeometry(o.r || 0.5, o.r || 0.5, 0.035, 40), o.cloth || wd);
      top.position.y = h;
      g.add(top);
      if (o.cloth) {
        const sk = new T.Mesh(new T.CylinderGeometry((o.r || 0.5) + 0.01, (o.r || 0.5) + 0.06, o.drop || 0.3, 48, 1, true), o.cloth);
        sk.position.y = h - (o.drop || 0.3) / 2;
        g.add(sk);
      }
      g.add(new T.Mesh(lathe([[0, 0], [0.22, 0], [0.22, 0.03], [0.06, 0.08], [0.05, h * 0.6], [0.07, h * 0.8], [0.05, h], [0, h]], 16), wd));
    } else {
      g.add(boxM(w, 0.035, d, o.cloth || wd, 0, h, 0));
      if (o.cloth) {
        const dr = o.drop || 0.22;
        for (const [ww, dd, xx, zz] of [[w + 0.02, 0.01, 0, d / 2 + 0.005], [w + 0.02, 0.01, 0, -d / 2 - 0.005], [0.01, d + 0.02, w / 2 + 0.005, 0], [0.01, d + 0.02, -w / 2 - 0.005, 0]]) g.add(boxM(ww, dr, dd, o.cloth, xx, h - dr / 2 + 0.015, zz));
      }
      legs4(g, w, d, h - 0.02, wd, 0.03, 0.07);
    }
    g.userData.top = h + 0.018;
    return place(world, g, x, z, o.ry || 0);
  }
  function cabinet(world, x, z, ry, o = {}) {
    // sideboard / buffet: doors, drawers, brass handles
    const g = new T.Group();
    const w = o.w || 1.4, h = o.h || 0.86, d = o.d || 0.46;
    const wd = o.wood || tmat(woodTex(o.tone || '#3e2412'), 0.6, { roughness: 0.35 });
    g.add(boxM(w, h - 0.12, d, wd, 0, 0.12 + (h - 0.12) / 2, 0));
    g.add(boxM(w + 0.04, 0.03, d + 0.03, wd, 0, h + 0.015, 0));
    const pan = tmat(woodTex(shade(o.tone || '#3e2412', 0.85)), 0.5, { roughness: 0.35 });
    const nd = Math.max(2, Math.round(w / 0.45));
    const brass = mat({ color: '#a8883a', metalness: 0.9, roughness: 0.35 });
    for (let i = 0; i < nd; i++) {
      const px = -w / 2 + (w / nd) * (i + 0.5);
      g.add(boxM(w / nd - 0.06, h * 0.52, 0.015, pan, px, 0.12 + h * 0.3, d / 2 + 0.006, false));
      g.add(boxM(w / nd - 0.06, h * 0.14, 0.015, pan, px, h - 0.1, d / 2 + 0.006, false));
      const k = new T.Mesh(new T.SphereGeometry(0.012, 8, 6), brass);
      k.position.set(px + (i % 2 ? -1 : 1) * (w / nd / 2 - 0.08), 0.12 + h * 0.34, d / 2 + 0.02);
      g.add(k);
      const k2 = k.clone();
      k2.position.set(px, h - 0.1, d / 2 + 0.02);
      g.add(k2);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxM(0.05, 0.12, 0.05, wd, sx * (w / 2 - 0.05), 0.06, sz * (d / 2 - 0.05)));
    if (o.plates) {
      // a dresser: open shelves above with plates
      const back = boxM(w, 0.9, 0.03, wd, 0, h + 0.47, -d / 2 + 0.08);
      g.add(back);
      for (const y of [h + 0.34, h + 0.66]) g.add(boxM(w, 0.025, 0.22, wd, 0, y, -d / 2 + 0.18));
      g.add(boxM(w + 0.04, 0.05, 0.26, wd, 0, h + 0.94, -d / 2 + 0.17));
      const plateM = mat({ color: o.plateCol || '#d8d4c8', roughness: 0.3 });
      const blue = mat({ color: '#4a5a7a', roughness: 0.3 });
      for (const y of [h + 0.05, h + 0.37]) {
        for (let i = 0; i < Math.floor(w / 0.24); i++) {
          const pl = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.012, 20), i % 3 === 1 ? blue : plateM);
          pl.rotation.x = Math.PI / 2 - 0.2;
          pl.position.set(-w / 2 + 0.14 + i * 0.24, y + 0.12, -d / 2 + 0.13);
          g.add(pl);
        }
      }
    }
    g.userData.top = h + 0.03;
    return place(world, g, x, z, ry);
  }
  function bookcase(world, x, z, ry, o = {}) {
    const g = new T.Group();
    const w = o.w || 1.0, h = o.h || 1.9, d = 0.32;
    const wd = tmat(woodTex(o.tone || '#3a2212'), 0.6, { roughness: 0.4 });
    g.add(boxM(w, h, d, wd, 0, h / 2, 0));
    const f = new T.Mesh(new T.PlaneGeometry(w - 0.08, h - 0.12), new T.MeshStandardMaterial({ map: booksTex(o.seed || 1).map, roughness: 0.85 }));
    f.position.set(0, h / 2, d / 2 + 0.002);
    g.add(f);
    return place(world, g, x, z, ry);
  }
  function piano(world, x, z, ry) {
    const g = new T.Group();
    const wd = tmat(woodTex('#2a140a'), 0.6, { roughness: 0.2 });
    g.add(boxM(1.45, 1.26, 0.34, wd, 0, 0.63, -0.1));
    g.add(boxM(1.45, 0.1, 0.6, wd, 0, 0.72, 0.02));
    g.add(boxM(1.25, 0.02, 0.16, mat({ color: '#e8e2d2', roughness: 0.4 }), 0, 0.78, 0.2));
    const bk = mat({ color: '#101010', roughness: 0.4 });
    for (let i = 0; i < 36; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) g.add(boxM(0.012, 0.012, 0.09, bk, -0.6 + i * 0.034, 0.795, 0.17, false));
    for (const sx of [-1, 1]) g.add(boxM(0.06, 0.66, 0.06, wd, sx * 0.64, 0.33, 0.25));
    return place(world, g, x, z, ry);
  }
  // a framed picture (texture) hung on a wall
  function framed(world, t, w, h, x, y, z, ry, o = {}) {
    const g = new T.Group();
    const f = o.frame || 0.05;
    const fm = o.frameMat || mat({ color: o.gilt ? '#9a7a3a' : '#2a1a10', roughness: o.gilt ? 0.35 : 0.5, metalness: o.gilt ? 0.8 : 0 });
    for (const [ww, hh2, xx, yy] of [[w + 2 * f, f, 0, h / 2 + f / 2], [w + 2 * f, f, 0, -h / 2 - f / 2], [f, h, -w / 2 - f / 2, 0], [f, h, w / 2 + f / 2, 0]]) g.add(boxM(ww, hh2, 0.03, fm, xx, yy, 0, false));
    const c = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t.map, roughness: o.glass ? 0.15 : 0.6 }));
    c.position.z = 0.008;
    g.add(c);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    world.scene.add(g);
    return g;
  }
  function mirror(world, w, h, x, y, z, ry, o = {}) {
    const g = new T.Group();
    const fm = mat({ color: o.col || '#8a6a2a', roughness: 0.35, metalness: 0.8 });
    const f = 0.06;
    for (const [ww, hh2, xx, yy] of [[w + 2 * f, f, 0, h / 2 + f / 2], [w + 2 * f, f, 0, -h / 2 - f / 2], [f, h, -w / 2 - f / 2, 0], [f, h, w / 2 + f / 2, 0]]) g.add(boxM(ww, hh2, 0.04, fm, xx, yy, 0, false));
    const gl = new T.Mesh(new T.PlaneGeometry(w, h), mat({ color: '#9aa0a4', roughness: 0.06, metalness: 1, envMapIntensity: 1 }));
    gl.position.z = 0.01;
    g.add(gl);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    world.scene.add(g);
    return g;
  }
  function mantelClock(g, x, y, z) {
    const wd = tmat(woodTex('#3a1e0e'), 0.3, { roughness: 0.3 });
    const s = new T.Shape();
    s.moveTo(-0.16, 0);
    s.lineTo(0.16, 0);
    s.lineTo(0.16, 0.12);
    s.quadraticCurveTo(0.16, 0.2, 0.08, 0.21);
    s.quadraticCurveTo(0, 0.26, -0.08, 0.21);
    s.quadraticCurveTo(-0.16, 0.2, -0.16, 0.12);
    s.closePath();
    const cg = new T.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
    cg.translate(0, 0, -0.05);
    const c = new T.Mesh(cg, wd);
    c.position.set(x, y, z);
    g.add(c);
    const face = new T.Mesh(new T.CircleGeometry(0.055, 24), mat({ color: '#e0d8c4', roughness: 0.4 }));
    face.position.set(x, y + 0.13, z + 0.058);
    g.add(face);
    for (const [len, a] of [[0.04, 0.6], [0.028, 2.4]]) {
      const hand = boxM(0.004, len, 0.002, mat({ color: '#111' }), 0, 0, 0, false);
      hand.geometry.translate(0, len / 2, 0);
      hand.position.set(x, y + 0.13, z + 0.06);
      hand.rotation.z = -a;
      g.add(hand);
    }
  }
  function plant(world, x, y, z, o = {}) {
    const g = new T.Group();
    g.add(new T.Mesh(lathe([[0, 0], [0.1, 0], [0.13, 0.2], [0.14, 0.22], [0, 0.22]], 16), mat({ color: o.pot || '#6a3a24', roughness: 0.6 })));
    const leafM = mat({ color: o.leaf || '#2a3a1e', roughness: 0.55, side: T.DoubleSide });
    for (let i = 0; i < (o.n || 11); i++) {
      const lg = new T.PlaneGeometry(0.09, 0.55, 1, 6);
      const p = lg.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const v = (p.getY(k) + 0.275) / 0.55;
        p.setX(k, p.getX(k) * Math.sin(v * Math.PI) * 1.2);
        p.setZ(k, -v * v * 0.25);
      }
      lg.translate(0, 0.275, 0);
      const l = new T.Mesh(lg, leafM);
      l.position.y = 0.2;
      l.rotation.set(0.3 + hh(i) * 0.4, (i / 11) * TAU + hh(i * 3) * 0.5, 0);
      g.add(l);
    }
    g.position.set(x, y, z);
    world.scene.add(g);
    g.traverse((m) => m.isMesh && (m.castShadow = true));
    return g;
  }
  /* fireplaces: 'uk' (cast-iron insert, tiled cheeks, wood surround), 'marble' (French), 'brick'
     (American). Front toward +z; returns {g, fireAt:[x,y,z] local} */
  function fireplace(kind, o = {}) {
    const g = new T.Group();
    const add = (m) => (g.add(m), m);
    if (kind === 'uk') {
      const surround = tmat(woodTex(o.tone || '#3a2414'), 0.6, { roughness: 0.4 });
      add(boxM(0.2, 1.1, 0.14, surround, -0.66, 0.55, 0.07));
      add(boxM(0.2, 1.1, 0.14, surround, 0.66, 0.55, 0.07));
      add(boxM(1.52, 0.22, 0.14, surround, 0, 1.0, 0.07));
      add(boxM(1.66, 0.045, 0.26, surround, 0, 1.13, 0.1));
      const tile = tmat(glazedTex(o.tile || '#5a6a50', '#2a2a24', 'deco'), 0.6, { roughness: 0.2, bump: 0.3 });
      add(boxM(0.16, 0.86, 0.04, tile, -0.48, 0.45, 0.02));
      add(boxM(0.16, 0.86, 0.04, tile, 0.48, 0.45, 0.02));
      const iron = mat({ color: '#141414', roughness: 0.45, metalness: 0.6 });
      const s = new T.Shape();
      s.moveTo(-0.4, 0);
      s.lineTo(0.4, 0);
      s.lineTo(0.4, 0.9);
      s.lineTo(-0.4, 0.9);
      s.closePath();
      const hole = new T.Path();
      hole.moveTo(-0.24, 0.12);
      hole.lineTo(0.24, 0.12);
      hole.lineTo(0.24, 0.5);
      hole.absarc(0, 0.5, 0.24, 0, Math.PI, false);
      hole.lineTo(-0.24, 0.12);
      s.holes.push(hole);
      const ig = new T.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
      add(new T.Mesh(ig, iron));
      add(boxM(0.5, 0.7, 0.012, mat({ color: '#050403', roughness: 1 }), 0, 0.46, 0.012, false));
      // the grate and the coal bed
      const coal = new T.Mesh(new T.PlaneGeometry(0.42, 0.16), new T.MeshStandardMaterial({ map: coalTex().map, emissive: '#ffffff', emissiveMap: coalTex().map, emissiveIntensity: o.lit === false ? 0.05 : 1.6, roughness: 1 }));
      coal.position.set(0, 0.22, 0.02);
      add(coal);
      for (let i = 0; i < 5; i++) add(boxM(0.43, 0.012, 0.012, iron, 0, 0.14 + i * 0.03, 0.06, false));
      add(boxM(1.5, 0.05, 0.46, tmat(glazedTex('#4a2a22', '#1a120e'), 0.6, { roughness: 0.3 }), 0, 0.025, 0.3));
      // brass fender
      const br = mat({ color: '#a8883a', metalness: 0.9, roughness: 0.3 });
      add(boxM(1.2, 0.03, 0.02, br, 0, 0.12, 0.5, false));
      for (const sx of [-1, 1]) add(boxM(0.02, 0.03, 0.4, br, sx * 0.6, 0.12, 0.3, false));
      g.userData.fireAt = [0, 0.24, 0.05];
      g.userData.shelf = 1.155;
    } else if (kind === 'marble') {
      const mm = mat({ color: o.col || '#b8b0a4', roughness: 0.25 });
      add(boxM(0.16, 1.0, 0.24, mm, -0.62, 0.5, 0.12));
      add(boxM(0.16, 1.0, 0.24, mm, 0.62, 0.5, 0.12));
      add(boxM(1.5, 0.08, 0.34, mm, 0, 1.04, 0.14));
      add(boxM(1.28, 0.16, 0.2, mm, 0, 0.92, 0.1));
      add(boxM(1.1, 0.84, 0.2, mat({ color: '#080605', roughness: 1 }), 0, 0.42, -0.02, false));
      g.userData.fireAt = [0, 0.14, 0.1];
      g.userData.shelf = 1.08;
    } else {
      const bm = tmat(brickTex('#8a4a34', '#6a625a', { soot: 0.2 }), 2, { roughness: 0.9, bump: 1 });
      add(boxM(1.7, 1.2, 0.3, bm, 0, 0.6, 0.1));
      add(boxM(0.8, 0.66, 0.34, mat({ color: '#060504', roughness: 1 }), 0, 0.4, 0.1, false));
      const wd = tmat(woodTex(o.tone || '#5a3a20'), 0.6, { roughness: 0.4 });
      add(boxM(1.9, 0.07, 0.34, wd, 0, 1.24, 0.14));
      add(boxM(1.8, 0.06, 0.6, bm, 0, 0.03, 0.5));
      g.userData.fireAt = [0, 0.16, 0.22];
      g.userData.shelf = 1.28;
    }
    g.traverse((m) => m.isMesh && (m.receiveShadow = true));
    return g;
  }
  // a tiled stove (Kachelofen) with a small iron door
  function kachelofen(o = {}) {
    const g = new T.Group();
    const tm = tmat(glazedTex(o.col || '#56604a', '#2a2a24'), 0.6, { roughness: 0.18, bump: 0.5 });
    g.add(boxM(0.9, 1.6, 0.62, tm, 0, 0.8 + 0.1, 0));
    g.add(boxM(0.98, 0.12, 0.7, tm, 0, 1.76, 0));
    g.add(boxM(0.8, 0.3, 0.52, tm, 0, 1.97, 0));
    g.add(boxM(0.96, 0.1, 0.66, mat({ color: '#2a2622', roughness: 0.9 }), 0, 0.05, 0));
    const door = boxM(0.26, 0.2, 0.02, mat({ color: '#1a1816', roughness: 0.5, metalness: 0.6 }), 0, 0.42, 0.32, false);
    g.add(door);
    const glow = new T.Mesh(new T.PlaneGeometry(0.2, 0.03), new T.MeshBasicMaterial({ color: o.lit === false ? '#200a04' : '#ff7a2a' }));
    glow.position.set(0, 0.35, 0.335);
    g.add(glow);
    return g;
  }
  // a kitchen range (British, black-leaded) or a cuisinière (French enamel)
  function range(kind) {
    const g = new T.Group();
    if (kind === 'uk') {
      const iron = mat({ color: '#141414', roughness: 0.35, metalness: 0.7 });
      g.add(boxM(1.3, 0.8, 0.55, iron, 0, 0.4, 0));
      g.add(boxM(0.4, 0.45, 0.02, mat({ color: '#1e1e1e', roughness: 0.3, metalness: 0.8 }), -0.4, 0.4, 0.28, false));
      g.add(boxM(0.4, 0.45, 0.02, mat({ color: '#1e1e1e', roughness: 0.3, metalness: 0.8 }), 0.4, 0.4, 0.28, false));
      const fire = new T.Mesh(new T.PlaneGeometry(0.3, 0.14), new T.MeshStandardMaterial({ map: coalTex().map, emissive: '#ffffff', emissiveMap: coalTex().map, emissiveIntensity: 1.3 }));
      fire.position.set(0, 0.5, 0.281);
      g.add(fire);
      for (let i = 0; i < 4; i++) g.add(boxM(0.32, 0.01, 0.01, iron, 0, 0.44 + i * 0.03, 0.29, false));
      g.add(boxM(1.34, 0.03, 0.02, mat({ color: '#b8983a', metalness: 0.9, roughness: 0.3 }), 0, 0.84, 0.3, false));
      g.userData.fireAt = [0, 0.52, 0.3];
    } else {
      const en = mat({ color: '#d4ccb8', roughness: 0.25 });
      g.add(boxM(1.0, 0.8, 0.6, en, 0, 0.4, 0));
      g.add(boxM(1.02, 0.03, 0.62, mat({ color: '#1a1a1a', roughness: 0.4, metalness: 0.6 }), 0, 0.815, 0));
      for (const x of [-0.25, 0.25]) g.add(boxM(0.36, 0.34, 0.02, mat({ color: '#b8b0a0', roughness: 0.3 }), x, 0.4, 0.3, false));
      g.add(boxM(1.02, 0.02, 0.02, mat({ color: '#c8c8c8', metalness: 0.9, roughness: 0.25 }), 0, 0.72, 0.33, false));
      const pipe = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.6, 12), mat({ color: '#1a1a1a', roughness: 0.5, metalness: 0.5 }));
      pipe.position.set(0.35, 1.6, -0.2);
      g.add(pipe);
      g.userData.fireAt = null;
    }
    return g;
  }
  // a Christmas tree: stacked boughs, glass baubles, electric lights (optional)
  function xmasTree(world, x, z, o = {}) {
    const g = new T.Group();
    const h = o.h || 1.9;
    const nm = mat({ color: '#1e2e1e', roughness: 0.9, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const r = (0.62 - i * 0.09) * (h / 1.9), y = 0.35 + i * h * 0.13;
      const cone = new T.Mesh(new T.ConeGeometry(r, h * 0.28, 9, 2), nm);
      const p = cone.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const j = hh(k * 3.1 + i * 7);
        p.setX(k, p.getX(k) * (0.85 + j * 0.3));
        p.setZ(k, p.getZ(k) * (0.85 + hh(k * 5.3 + i) * 0.3));
      }
      cone.geometry.computeVertexNormals();
      cone.position.y = y + h * 0.14;
      cone.rotation.y = i * 0.7;
      g.add(cone);
    }
    g.add(boxM(0.36, 0.3, 0.36, tmat(woodTex('#6a3a1e'), 0.4), 0, 0.15, 0));
    const lights = [];
    const cols = [[1.6, 0.3, 0.2], [0.3, 0.6, 1.6], [0.3, 1.4, 0.4], [1.6, 1.1, 0.3], [1.4, 0.4, 1.0]];
    for (let i = 0; i < (o.n || 44); i++) {
      const u = hh(i * 1.7), a = hh(i * 3.3) * TAU;
      const y = 0.45 + u * h * 0.78;
      const r = (0.6 - u * 0.52) * (h / 1.9) * 0.95;
      lights.push({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, s: 0.09, c: cols[i % 5], a: 0.9, flick: false });
    }
    const baub = [];
    for (let i = 0; i < 26; i++) {
      const u = hh(i * 2.1 + 9), a = hh(i * 4.7) * TAU;
      const r = (0.6 - u * 0.52) * (h / 1.9);
      const b = new T.Mesh(new T.SphereGeometry(0.03, 10, 8), mat({ color: pick(['#a8302a', '#c8a040', '#3a5a9a', '#d8d4cc'], hh(i)), roughness: 0.1, metalness: 0.8 }));
      b.position.set(Math.cos(a) * r, 0.45 + u * h * 0.78, Math.sin(a) * r);
      g.add(b);
      baub.push(b);
    }
    const star = new T.Mesh(new T.OctahedronGeometry(0.07), mat({ color: '#e8d080', metalness: 0.9, roughness: 0.2, emissive: '#6a5020', emissiveIntensity: 0.4 }));
    star.position.y = h + 0.3;
    g.add(star);
    place(world, g, x, z, 0);
    if (o.lit !== false) {
      glows(world, lights, { order: 15 });
      const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.014, 6, 4), new T.MeshBasicMaterial({ color: '#ffffff' }), lights.length);
      lights.forEach((q, i) => {
        bulbs.setMatrixAt(i, new T.Matrix4().makeTranslation(q.x, q.y, q.z));
        bulbs.setColorAt(i, new T.Color(Math.min(1, q.c[0]), Math.min(1, q.c[1]), Math.min(1, q.c[2])));
      });
      world.scene.add(bulbs);
      const L = pointAt(world, '#ffd8b0', [x, 1.0, z + 0.4], 0.6, 1.2);
      void L;
    }
    return g;
  }
  // paper chains in loops across a ceiling: [[x0,z0],[x1,z1]] pairs
  function paperChains(world, spans, y, o = {}) {
    const pts = [];
    for (const [a, b] of spans) {
      const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        pts.push([lerp(a[0], b[0], u), y - Math.sin(u * Math.PI) * (o.sag || 0.35), lerp(a[1], b[1], u), i]);
      }
    }
    const im = new T.InstancedMesh(new T.TorusGeometry(0.022, 0.006, 4, 8), mat({ roughness: 0.8 }), pts.length);
    const cols = ['#b8302a', '#3a6a3a', '#c8a830', '#3a4a8a', '#c86a2a'];
    pts.forEach((p, i) => {
      const m4 = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, p[3] % 2 ? Math.PI / 2 : 0, 0));
      m4.setPosition(p[0], p[1], p[2]);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, new T.Color(cols[i % 5]));
    });
    world.scene.add(im);
  }
  // an American service flag (a blue star for a son in the forces) hung in a window
  function serviceFlagTex(gold) {
    return texOf('svcflag' + (gold ? 'g' : ''), 128, 192, (g, w, h) => {
      g.fillStyle = '#b8202a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8e2d4';
      g.fillRect(14, 14, w - 28, h - 28);
      g.fillStyle = gold ? '#c8a030' : '#1f2a6a';
      star5(g, w / 2, h / 2, 34, 14);
    });
  }
  function bunk(world, x, z, ry, o = {}) {
    const g = new T.Group();
    const ir = mat({ color: '#2a2c2a', roughness: 0.5, metalness: 0.6 });
    const bl = tmat(fabricTex('tweed', o.blanket || '#4a4a40'), 0.3, { roughness: 1 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyM(0.018, 0.018, o.double ? 1.7 : 0.8, ir, sx * 0.42, o.double ? 0.85 : 0.4, sz * 0.95));
    for (const y of o.double ? [0.35, 1.3] : [0.35]) {
      g.add(boxM(0.84, 0.03, 1.9, ir, 0, y, 0, false));
      g.add(rboxM(0.8, 0.12, 1.86, 0.04, bl, 0, y + 0.08, 0));
      g.add(rboxM(0.5, 0.08, 0.3, 0.04, mat({ color: '#c8c4b8', roughness: 1 }), 0, y + 0.18, -0.75));
    }
    return place(world, g, x, z, ry);
  }
  function cyM(r0, r1, h, m, x, y, z) {
    const me = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 8), m);
    me.position.set(x, y, z);
    me.castShadow = true;
    return me;
  }
  function crate(world, x, y, z, w, h, d, ry, o = {}) {
    const wm = tmat(boardsTex(o.tone || '#6a5236', 5), 1, { roughness: 0.95, color: o.col || '#ffffff' });
    const m = boxM(w, h, d, wm, x, y + h / 2, z);
    m.rotation.y = ry || 0;
    world.scene.add(m);
    if (o.text) {
      const t = new T.Mesh(new T.PlaneGeometry(w * 0.8, h * 0.3), new T.MeshStandardMaterial({ map: textTex(o.text, { bg: 'rgba(0,0,0,0)', fg: '#1a1410', w: 512, h: 128, font: '"Courier Prime", monospace' }).map, transparent: true, roughness: 0.9 }));
      t.position.set(0, 0, d / 2 + 0.003);
      m.add(t);
    }
    return m;
  }
  function sandbags(world, x0, z0, x1, z1, rows, o = {}) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.5));
    const ang = Math.atan2(x1 - x0, z1 - z0);
    const geo = rbox(0.5, 0.14, 0.3, 0.06, 2);
    const im = new T.InstancedMesh(geo, tmat(fabricTex('tweed', o.col || '#8a7a5a'), 0.3, { roughness: 1 }), n * rows);
    let k = 0;
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < n; i++) {
        const u = (i + (r % 2) * 0.5) / n;
        const m4 = new T.Matrix4().compose(new T.Vector3(lerp(x0, x1, u), (o.y || 0) + 0.07 + r * 0.13, lerp(z0, z1, u)), new T.Quaternion().setFromEuler(new T.Euler((hh(k) - 0.5) * 0.1, ang + Math.PI / 2 + (hh(k * 3) - 0.5) * 0.15, (hh(k * 5) - 0.5) * 0.1)), new T.Vector3(1, 1, 1));
        im.setMatrixAt(k++, m4);
      }
    im.castShadow = im.receiveShadow = true;
    world.scene.add(im);
    return im;
  }
  // a Morrison shelter: a steel table-cage with wire-mesh sides, a mattress inside
  function meshTex() {
    return texOf('wiremesh', 256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(60,62,60,1)';
      g.lineWidth = 3;
      for (let i = 0; i <= 8; i++) {
        g.beginPath();
        g.moveTo(i * 32, 0);
        g.lineTo(i * 32, h);
        g.moveTo(0, i * 32);
        g.lineTo(w, i * 32);
        g.stroke();
      }
    });
  }
  function morrison(world, x, z, ry, o = {}) {
    const g = new T.Group();
    const st = mat({ color: '#3a4038', roughness: 0.5, metalness: 0.5 });
    g.add(boxM(2.0, 0.04, 1.22, st, 0, 0.76, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxM(0.05, 0.76, 0.05, st, sx * 0.97, 0.38, sz * 0.58));
    for (const sz of [-1, 1]) g.add(boxM(1.96, 0.05, 0.04, st, 0, 0.1, sz * 0.58));
    for (const sx of [-1, 1]) g.add(boxM(0.04, 0.05, 1.18, st, sx * 0.97, 0.1, 0));
    const mt = meshTex().map.clone();
    mt.repeat.set(2.0 / 0.25, 0.6 / 0.25);
    mt.needsUpdate = true;
    const mm = new T.MeshStandardMaterial({ map: mt, transparent: true, alphaTest: 0.3, side: T.DoubleSide, roughness: 0.6, metalness: 0.5 });
    const side = new T.Mesh(new T.PlaneGeometry(1.94, 0.6), mm);
    side.position.set(0, 0.43, -0.58);
    g.add(side);
    for (const sx of [-1, 1]) {
      const m2 = mt.clone();
      m2.repeat.set(1.16 / 0.25, 0.6 / 0.25);
      m2.needsUpdate = true;
      const e = new T.Mesh(new T.PlaneGeometry(1.16, 0.6), new T.MeshStandardMaterial({ map: m2, transparent: true, alphaTest: 0.3, side: T.DoubleSide, roughness: 0.6, metalness: 0.5 }));
      e.rotation.y = Math.PI / 2;
      e.position.set(sx * 0.97, 0.43, 0);
      g.add(e);
    }
    g.add(rboxM(1.85, 0.12, 1.1, 0.05, tmat(fabricTex('stripe', '#8a8474', '#5a6a7a'), 0.3, { roughness: 1 }), 0, 0.18, 0));
    g.add(rboxM(1.6, 0.06, 0.9, 0.03, tmat(fabricTex('tweed', o.blanket || '#6a4a3a'), 0.3, { roughness: 1 }), 0.1, 0.27, 0.05));
    return place(world, g, x, z, ry);
  }

  /* ------------------------------------------------------------------ rooms
     R = { L, D, Hc, bands: [{y0, y1, m}] (wall treatment from the floor up), floor: material,
           ceil: colour, skirt, rail (picture-rail height), cornice, windows: [...], doors: [...] }
     window: { wall: back|left|right|front, x (along the wall), w, h, sill, kind: sash|casement|french,
               frame, curtains: open|drawn|half|none, curtainMat, nets, blind: blackout|venetian,
               shutters: closed|open, view: [kind, time, opts], weather: rain|snow, tape, flag,
               outDim (brightness of the view), deep (reveal depth) } */
  const WALLS = {
    back: (R) => ({ len: R.L, pos: [0, 0, -R.D / 2], ry: 0 }),
    front: (R) => ({ len: R.L, pos: [0, 0, R.D / 2], ry: Math.PI }),
    left: (R) => ({ len: R.D, pos: [-R.L / 2, 0, 0], ry: Math.PI / 2 }),
    right: (R) => ({ len: R.D, pos: [R.L / 2, 0, 0], ry: -Math.PI / 2 }),
  };
  function wallFrame(R, side) {
    const w = WALLS[side](R);
    const o = new T.Object3D();
    o.position.set(...w.pos);
    o.rotation.y = w.ry;
    o.updateMatrixWorld(true);
    return { o, len: w.len };
  }
  function buildRoom(world, R) {
    const add = (m) => (world.scene.add(m), m);
    const { L, D, Hc } = R;
    const out = { windows: [], walls: [], frames: {} };
    world.bounds = [-L / 2, L / 2, -D / 2, D / 2];
    const wins = R.windows || [], doors = R.doors || [];
    for (const side of ['back', 'front', 'left', 'right']) {
      if (R.skipWalls && R.skipWalls.includes(side)) continue;
      const { o, len } = wallFrame(R, side);
      out.frames[side] = o;
      const ops = wins.filter((q) => q.wall === side).map((q) => ({ x: q.x || 0, w: q.w, y0: q.sill, y1: q.sill + q.h })).concat(doors.filter((q) => q.wall === side).map((q) => ({ x: q.x || 0, w: q.w, y0: 0, y1: q.h })));
      ops.sort((a, b) => a.x - b.x);
      const g = new T.Group();
      g.position.copy(o.position);
      g.rotation.copy(o.rotation);
      // columns between openings, full height; above and below each opening
      const pieces = [];
      let x0 = -len / 2;
      for (const op of ops) {
        if (op.x - op.w / 2 > x0 + 0.001) pieces.push([x0, op.x - op.w / 2, 0, Hc]);
        if (op.y0 > 0.001) pieces.push([op.x - op.w / 2, op.x + op.w / 2, 0, op.y0]);
        pieces.push([op.x - op.w / 2, op.x + op.w / 2, op.y1, Hc]);
        x0 = op.x + op.w / 2;
      }
      if (len / 2 > x0 + 0.001) pieces.push([x0, len / 2, 0, Hc]);
      for (const [a, b, y0, y1] of pieces) {
        for (const band of R.bands) {
          const ya = Math.max(y0, band.y0), yb = Math.min(y1, band.y1);
          if (yb - ya < 0.002) continue;
          const m = plane(b - a, yb - ya, band.m, a + len / 2 + (side === 'front' || side === 'right' ? 7.3 : 0), ya);
          m.position.set((a + b) / 2, (ya + yb) / 2, 0);
          g.add(m);
        }
      }
      add(g);
      out.walls.push(g);
      // mouldings: skirting, picture rail, cornice (interrupted by nothing: they run behind the curtains)
      const runs = [];
      let rx = -len / 2;
      for (const op of ops.filter((q) => q.y0 < 0.05)) {
        runs.push([rx, op.x - op.w / 2 - 0.08]);
        rx = op.x + op.w / 2 + 0.08;
      }
      runs.push([rx, len / 2]);
      if (R.skirt !== false)
        for (const [a, b] of runs) {
          if (b - a < 0.05) continue;
          const s = moulding(b - a, SKIRT, R.skirtMat || mat({ color: R.skirtCol || '#2a1c12', roughness: 0.5 }));
          s.position.set((a + b) / 2, 0, 0);
          g.add(s);
        }
      if (R.rail) {
        const s = moulding(len, RAIL, R.railMat || mat({ color: R.railCol || '#2a1c12', roughness: 0.5 }));
        s.position.set(0, R.rail, 0);
        g.add(s);
      }
      if (R.cornice !== false) {
        const s = moulding(len, CORNICE, mat({ color: R.corniceCol || shade(R.ceil || '#b8b0a0', 0.95), roughness: 0.85 }));
        s.position.set(0, Hc - 0.15, 0);
        g.add(s);
      }
      if (R.dadoRail) {
        const s = moulding(len, RAIL, R.railMat || mat({ color: R.railCol || '#2a1c12', roughness: 0.5 }));
        s.position.set(0, R.dadoRail, 0);
        g.add(s);
      }
    }
    // floor and ceiling
    const fl = add(new T.Mesh(new T.PlaneGeometry(L, D), R.floor));
    fl.rotation.x = -Math.PI / 2;
    fl.receiveShadow = true;
    // metre UVs on the floor
    {
      const uv = fl.geometry.attributes.uv, p = fl.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + L / 2, p.getY(i) + D / 2);
    }
    const ce = add(new T.Mesh(new T.PlaneGeometry(L, D), R.ceilMat || tmat(plasterTex(R.ceil || '#b8b0a0', 3), 2, { roughness: 0.95 })));
    ce.rotation.x = Math.PI / 2;
    ce.position.y = Hc;
    ce.receiveShadow = true;
    {
      const uv = ce.geometry.attributes.uv, p = ce.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + L / 2, p.getY(i) + D / 2);
    }
    if (R.rose) {
      const rs = add(new T.Mesh(lathe([[0, 0], [0.22, 0], [0.2, -0.02], [0.14, -0.035], [0.05, -0.05], [0, -0.05]], 24), mat({ color: shade(R.ceil || '#b8b0a0', 1.05), roughness: 0.9 })));
      rs.position.set(R.rose[0], Hc, R.rose[1]);
    }
    for (const w of wins) out.windows.push(windowUnit(world, R, w));
    for (const d of doors) doorUnit(world, R, d);
    out.add = add;
    return out;
  }
  /* a window: reveals, sill, frame and glazing bars, glass (rain, frost, tape), curtains, nets,
     blinds or shutters, the view outside and its weather. Returns info for the lights. */
  function windowUnit(world, R, q) {
    const { o } = wallFrame(R, q.wall);
    const g = new T.Group();
    g.position.copy(o.position);
    g.rotation.copy(o.rotation);
    world.scene.add(g);
    const dep = q.deep || 0.26;
    const x = q.x || 0, w = q.w, h = q.h, sill = q.sill;
    const revealM = q.revealMat || R.bands[R.bands.length - 1].m;
    const frameM = mat({ color: q.frame || '#d8d2c4', roughness: 0.5 });
    g.add(boxM(0.04, h, dep, revealM, x - w / 2 - 0.02, sill + h / 2, -dep / 2, false));
    g.add(boxM(0.04, h, dep, revealM, x + w / 2 + 0.02, sill + h / 2, -dep / 2, false));
    g.add(boxM(w + 0.08, 0.04, dep, revealM, x, sill + h + 0.02, -dep / 2, false));
    if (sill > 0.1) g.add(boxM(w + 0.16, 0.035, dep + 0.06, mat({ color: q.sillCol || q.frame || '#d8d2c4', roughness: 0.45 }), x, sill - 0.017, -dep / 2 + 0.03));
    // frame at 60% of the reveal depth
    const fz = -dep * 0.62;
    const bars = [];
    const kind = q.kind || 'sash';
    if (kind === 'sash') {
      // two sashes, the upper overlapping; glazing bars (6 over 6, or 2 over 2)
      const cols = q.panes || 3;
      for (const [y0, y1, dz] of [[sill, sill + h / 2 + 0.02, 0.03], [sill + h / 2 - 0.02, sill + h, -0.02]]) {
        bars.push([w, 0.05, 0.05, x, y0 + 0.025, fz + dz], [w, 0.05, 0.05, x, y1 - 0.025, fz + dz], [0.05, y1 - y0, 0.05, x - w / 2 + 0.025, (y0 + y1) / 2, fz + dz], [0.05, y1 - y0, 0.05, x + w / 2 - 0.025, (y0 + y1) / 2, fz + dz]);
        for (let k = 1; k < cols; k++) bars.push([0.02, y1 - y0, 0.03, x - w / 2 + (k * w) / cols, (y0 + y1) / 2, fz + dz]);
        if (cols > 2) bars.push([w, 0.02, 0.03, x, (y0 + y1) / 2, fz + dz]);
      }
    } else {
      // casement / French window: two leaves, a central mullion, transoms
      const nt = q.transoms || Math.max(2, Math.round(h / 0.5));
      bars.push([w, 0.06, 0.06, x, sill + 0.03, fz], [w, 0.06, 0.06, x, sill + h - 0.03, fz], [0.06, h, 0.06, x - w / 2 + 0.03, sill + h / 2, fz], [0.06, h, 0.06, x + w / 2 - 0.03, sill + h / 2, fz], [0.07, h, 0.06, x, sill + h / 2, fz]);
      for (let k = 1; k < nt; k++) bars.push([w, 0.025, 0.035, x, sill + (k * h) / nt, fz]);
      if (q.espag !== false) bars.push([0.015, h * 0.9, 0.02, x + 0.05, sill + h / 2, fz + 0.04]);
    }
    for (const b of bars) g.add(boxM(b[0], b[1], b[2], frameM, b[3], b[4], b[5], true));
    // glass with rain / frost / tape
    const glassM = new T.MeshStandardMaterial({ color: '#1a2026', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 0.8 });
    const gl = new T.Mesh(new T.PlaneGeometry(w, h), glassM);
    gl.position.set(x, sill + h / 2, fz - 0.005);
    g.add(gl);
    if (q.weather === 'rain' || q.frost || q.tape) {
      const ov = q.weather === 'rain' ? rainGlassTex() : q.frost ? frostTex() : null;
      if (ov) {
        const m = ov.map.clone();
        m.repeat.set(w / 0.5, h / 0.5);
        m.needsUpdate = true;
        const om = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: m, transparent: true, depthWrite: false, opacity: q.night ? 0.35 : 0.8, color: q.night ? '#6a7080' : '#e8ecf0', fog: false }));
        om.position.set(x, sill + h / 2, fz + 0.002);
        g.add(om);
      }
      if (q.tape) {
        const tm = mat({ color: '#d8d0bc', roughness: 0.9 });
        const cols = kind === 'sash' ? q.panes || 3 : 2;
        const rows = kind === 'sash' ? 2 * (cols > 2 ? 2 : 1) : q.transoms || 3;
        const pw = w / cols, ph = h / rows;
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            const cx = x - w / 2 + pw * (i + 0.5), cyy = sill + ph * (j + 0.5);
            const len2 = Math.hypot(pw, ph) * 0.9, a = Math.atan2(ph, pw);
            for (const s of [-1, 1]) {
              const tp = boxM(len2, 0.025, 0.002, tm, cx, cyy, fz + 0.012, false);
              tp.rotation.z = s * a;
              g.add(tp);
            }
          }
      }
    }
    // the view: a painted backdrop some metres outside
    const night = q.view && q.view[1] === 'night';
    if (q.view) {
      const vt = viewTex(q.view[0], q.view[1], q.view[2] || {});
      const bw = Math.max(10, w * 7), bh = bw * 0.5;
      const bd = new T.Mesh(new T.PlaneGeometry(bw, bh), new T.MeshBasicMaterial({ map: vt.map, color: q.outDim || (night ? '#9098a8' : '#c8ccd0'), fog: false }));
      // the view keeps its brightness when the room is exposed up for its lamps (no blown windows)
      if (!world.viewMats) {
        world.viewMats = [];
        world.on(() => {
          const x = Math.pow(Math.max(0.3, W3.renderer().toneMappingExposure), -0.65);
          for (const v of world.viewMats) v.m.color.copy(v.c).multiplyScalar(x);
        });
      }
      world.viewMats.push({ m: bd.material, c: bd.material.color.clone() });
      const dist = q.viewDist || 7;
      // street level (72% down the texture) a little below the sill
      bd.position.set(x, sill - (q.streetBelow == null ? 0.9 : q.streetBelow) + bh * 0.22, -dist);
      g.add(bd);
      // what falls outside
      if (q.weather === 'rain' || q.weather === 'snow') {
        const snow = q.weather === 'snow';
        const n = snow ? 260 : 320;
        const pw = w + 3, pd = dist - 0.6;
        const tmp = new T.Vector3();
        g.updateMatrixWorld(true);
        const mw = g.matrixWorld.clone();
        W3.particles(world, {
          count: n,
          tex: 'spark',
          additive: false,
          order: 8,
          fn: (i, t, out) => {
            const sp = snow ? 0.7 : 7.5;
            const hgt = h + 2.2;
            const fall = (hh(i * 3.3) * hgt + t * sp * (0.7 + hh(i * 4.4) * 0.5)) % hgt;
            tmp.set(x + (hh(i * 1.1) - 0.5) * pw + (snow ? Math.sin(t * 0.7 + i) * 0.25 : 0), sill + h + 1 - fall, -0.5 - hh(i * 2.2) * pd);
            tmp.applyMatrix4(mw);
            out.x = tmp.x;
            out.y = tmp.y;
            out.z = tmp.z;
            out.w = snow ? 0.03 + hh(i * 5) * 0.03 : 0.008;
            out.h = snow ? out.w : 0.28;
            const v = night ? 0.35 : 0.85;
            out.r = out.g = out.b = v;
            out.a = snow ? 0.9 : 0.4;
          },
        });
      }
      if (q.weather === 'snow') {
        // snow lying on the outer sill
        g.add(boxM(w + 0.1, 0.05, 0.22, mat({ color: '#e8ecf0', roughness: 0.9 }), x, sill + 0.02, -dep - 0.08, false));
      }
    }
    // curtains, pelmet, nets, blinds, shutters
    const cm = q.curtainMat;
    if (q.nets) {
      const lt = laceTex();
      const m = lt.map.clone();
      m.repeat.set(w / 0.25, h / 0.25);
      m.needsUpdate = true;
      const nm = new T.MeshStandardMaterial({ map: m, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: 1, emissive: night ? '#000000' : '#9aa0a8', emissiveIntensity: night ? 0 : 0.35, emissiveMap: night ? null : m });
      const nt = new T.Mesh(curtainGeo(w, q.netsHalf ? h * 0.55 : h, 9, 0.015), nm);
      nt.position.set(x, sill + (q.netsHalf ? h * 0.275 : h / 2), fz + 0.06);
      g.add(nt);
    }
    if (q.blind === 'blackout') {
      const bm = mat({ color: '#1a1814', roughness: 0.9, side: T.DoubleSide });
      g.add(boxM(w + 0.06, h - (q.blindGap || 0), 0.005, bm, x, sill + h / 2 + (q.blindGap || 0) / 2, -0.02, false));
      g.add(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, w + 0.1, 10), bm)).rotation.z = Math.PI / 2;
      g.children[g.children.length - 1].position.set(x, sill + h + 0.04, -0.01);
    } else if (q.blind === 'venetian') {
      const bm = mat({ color: q.blindCol || '#c8c0a8', roughness: 0.6, emissive: night ? '#000' : '#5a6068', emissiveIntensity: night ? 0 : 0.3 });
      const n = Math.round((h * (q.blindDown || 0.6)) / 0.05);
      for (let k = 0; k < n; k++) {
        const sl = boxM(w - 0.02, 0.003, 0.045, bm, x, sill + h - 0.04 - k * 0.05, fz + 0.08, false);
        sl.rotation.x = q.blindTilt == null ? 1.0 : q.blindTilt;
        g.add(sl);
      }
    }
    if (q.shutters === 'closed') {
      const sm = tmat(boardsTex(q.shutterCol || '#4a5a4a', 6), 0.6, { roughness: 0.9 });
      for (const s of [-1, 1]) {
        const sh = boxM(w / 2 - 0.01, h, 0.03, sm, x + (s * w) / 4, sill + h / 2, -dep - 0.02);
        g.add(sh);
      }
      // light through the louvre slits
      if (!night) {
        const lm = new T.MeshBasicMaterial({ color: '#8a8e90' });
        for (let k = 0; k < 8; k++) g.add(boxM(w - 0.1, 0.012, 0.005, lm, x, sill + 0.2 + (k * (h - 0.4)) / 7, -dep + 0.0, false));
      }
    }
    if (cm && q.curtains && q.curtains !== 'none') {
      const top = Math.min(R.Hc - 0.12, sill + h + 0.25);
      const drawn = q.curtains === 'drawn', half = q.curtains === 'half';
      const cw = drawn ? w / 2 + 0.2 : half ? w * 0.36 : Math.min(0.55, w * 0.38);
      for (const s of [-1, 1]) {
        const c = new T.Mesh(curtainGeo(cw, top - (q.curtainFloor ? 0.02 : sill - 0.1), drawn ? 5 : 4, drawn ? 0.035 : 0.05, drawn || !q.tieback ? 0 : 0.8), cm);
        const cx = drawn ? x + s * (cw / 2 - 0.02) : x + s * (w / 2 + cw * (half ? 0.1 : 0.32));
        const c0 = q.curtainFloor ? 0.02 : sill - 0.1;
        c.position.set(cx, (top + c0) / 2, 0.07);
        c.castShadow = true;
        c.receiveShadow = true;
        g.add(c);
      }
      const pel = boxM(w + cw * 1.6 + 0.2, 0.22, 0.12, q.pelmetMat || cm, x, top + 0.02, 0.08);
      g.add(pel);
    }
    if (q.flag === 'service' || q.flag === 'gold') {
      const f = new T.Mesh(new T.PlaneGeometry(0.2, 0.3), new T.MeshStandardMaterial({ map: serviceFlagTex(q.flag === 'gold').map, side: T.DoubleSide, roughness: 0.9 }));
      f.position.set(x + w * 0.18, sill + h * 0.62, fz + 0.03);
      g.add(f);
      const cord = boxM(0.3, 0.004, 0.004, mat({ color: '#c8b070' }), x + w * 0.18, sill + h * 0.62 + 0.16, fz + 0.03, false);
      g.add(cord);
    }
    // centre of the opening in world space, the inward normal
    const c = new T.Vector3(x, sill + h / 2, fz);
    g.updateMatrixWorld(true);
    g.localToWorld(c);
    const n = new T.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    const outside = new T.Vector3(x, sill + h * 0.7, -2.5);
    g.localToWorld(outside);
    return { q, c, n, g, outside, w, h, sill };
  }
  function doorUnit(world, R, q) {
    const { o } = wallFrame(R, q.wall);
    const g = new T.Group();
    g.position.copy(o.position);
    g.rotation.copy(o.rotation);
    world.scene.add(g);
    const x = q.x || 0, w = q.w, h = q.h, dep = 0.16;
    const fm = mat({ color: q.frame || '#3a2414', roughness: 0.45 });
    g.add(boxM(0.08, h + 0.08, 0.03, fm, x - w / 2 - 0.04, (h + 0.08) / 2, 0.015));
    g.add(boxM(0.08, h + 0.08, 0.03, fm, x + w / 2 + 0.04, (h + 0.08) / 2, 0.015));
    g.add(boxM(w + 0.16, 0.08, 0.03, fm, x, h + 0.04, 0.015));
    g.add(boxM(0.03, h, dep, fm, x - w / 2 - 0.015, h / 2, -dep / 2, false));
    g.add(boxM(0.03, h, dep, fm, x + w / 2 + 0.015, h / 2, -dep / 2, false));
    const leafM = tmat(woodTex(q.tone || '#4a2e18'), 0.8, { roughness: 0.45 });
    const leaf = new T.Group();
    leaf.add(boxM(w - 0.02, h - 0.02, 0.04, leafM, (w - 0.02) / 2, h / 2, 0));
    const pm = tmat(woodTex(shade(q.tone || '#4a2e18', 0.85)), 0.6, { roughness: 0.45 });
    for (const [px, py, pw, ph] of [[0.25, 0.3, 0.3, 0.5], [0.25, 0.72, 0.3, 0.36]]) for (const side of [-1, 1]) leaf.add(boxM(w * pw, h * (py < 0.5 ? 0.3 : 0.4), 0.012, pm, (w - 0.02) / 2 + side * w * px * 0.95, h * py + (py < 0.5 ? 0 : 0.05), 0.024, false));
    const knobM = mat({ color: '#a8883a', metalness: 0.9, roughness: 0.3 });
    const kn = new T.Mesh(new T.SphereGeometry(0.025, 10, 8), knobM);
    kn.position.set(w - 0.1, 1.0, 0.05);
    leaf.add(kn);
    leaf.position.set(x - w / 2 + 0.01, 0, -dep + 0.02);
    leaf.rotation.y = -(q.open || 0);
    g.add(leaf);
    if (q.open) {
      // a dim passage beyond
      const hall = new T.Group();
      const hm = mat({ color: q.hallCol || '#2a2420', roughness: 0.95 });
      hall.add(boxM(w + 0.8, h + 0.4, 0.05, hm, x, (h + 0.4) / 2, -2.2));
      hall.add(boxM(0.05, h + 0.4, 2.2, hm, x - w / 2 - 0.4, (h + 0.4) / 2, -1.1));
      hall.add(boxM(0.05, h + 0.4, 2.2, hm, x + w / 2 + 0.4, (h + 0.4) / 2, -1.1));
      hall.add(boxM(w + 0.8, 0.02, 2.2, mat({ color: '#1a1410', roughness: 0.8 }), x, 0.0, -1.1));
      g.add(hall);
      if (q.hallLight) {
        const p = new T.Vector3(x, h * 0.9, -1.2);
        g.updateMatrixWorld(true);
        g.localToWorld(p);
        pointAt(world, q.hallLight, [p.x, p.y, p.z], 0.8, 1.2);
      }
    }
    return g;
  }
  // lighting through a window: a soft spot from outside (skylight or sun), with or without shadows
  function windowLight(world, win, o = {}) {
    const to = o.to || [win.c.x + win.n.x * 2.2, 0.6, win.c.z + win.n.z * 2.2];
    const from = [win.outside.x - win.n.x * 1.2, win.outside.y + (o.up || 0.8), win.outside.z - win.n.z * 1.2];
    const area = clamp((win.w * win.h) / 2.5, 0.4, 2.5);
    const L = spotAt(world, o.color || '#c4cedc', from, to, (o.lux || 2.2) * area, { angle: o.angle || 0.75, pen: 0.95, shadow: !!o.shadow, map: 1024, near: 0.5, far: 20, bias: -0.0008 });
    return L;
  }
  // additive planes that read as light falling through the glass into haze
  function windowShaft(world, win, dir, o = {}) {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: { uC: { value: new T.Color(o.color || '#c8d2e0') }, uA: { value: o.amt || 0.05 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vU; void main(){ float a = smoothstep(0.0,0.25,vU.x)*smoothstep(1.0,0.75,vU.x)*smoothstep(0.0,0.5,vU.y)*uA; gl_FragColor = vec4(uC*a, a); }',
    });
    const len = o.len || 4.5;
    for (const k of [0, 1]) {
      const g = new T.PlaneGeometry(win.w * 0.9, len);
      g.translate(0, -len / 2, 0);
      const me = new T.Mesh(g, m);
      me.position.copy(win.c).addScaledVector(win.n, 0.1);
      me.position.y = win.sill + win.h * (0.5 + (k - 0.5) * 0.3);
      me.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dir.clone().normalize());
      me.rotateY(k * Math.PI / 2);
      me.renderOrder = 11;
      world.scene.add(me);
    }
  }
  // capture the room into an environment map (reflections in polish, glass, brass)
  function roomEnv(world, pos, amt) {
    // (the hemisphere light is left out of the capture: on curved vaults it can poison the map with NaN)
    const hv = world.hemi.visible;
    world.hemi.visible = false;
    try {
      const pm = new T.PMREMGenerator(W3.renderer());
      const env = pm.fromScene(world.scene, 0.02, 0.05, 100, { size: 128, position: new T.Vector3(...pos) }).texture;
      world.scene.environment = env;
      world.scene.environmentIntensity = amt == null ? 0.5 : amt;
      pm.dispose();
    } catch (e) {
      /* no environment */
    }
    world.hemi.visible = hv;
  }

  /* ================================================================== VENUES */
  const VENUES = {};
  function interiorWorld(o = {}) {
    const world = new W3.World({ fov: o.fov || 46, hemi: 0.1 });
    world.camera.near = 0.04;
    world.camera.far = o.far || 150;
    world.scene.background = new T.Color(o.bg || '#040303');
    world.scene.fog = new T.FogExp2(new T.Color(o.fog || '#0c0a08'), o.fogD == null ? 0.03 : o.fogD);
    world.hemi.color.set(o.sky || '#7a7068');
    world.hemi.groundColor.set(o.ground || '#2a1e14');
    world.hemi.intensity = o.hemi == null ? 0.08 : o.hemi;
    return world;
  }
  /* people in a room: [{role | pal, id?, x, z, y, heading, pose | custom, po, s, hat}] */
  function rolePal(role, nat, r, S) {
    const o = {};
    let p;
    const smart = S && S.smart;
    switch (role) {
      case 'father':
        p = pal(smart ? 'suit' : pick(nat === 'fr' ? ['work', 'cardigan', 'suit'] : nat === 'us' ? ['shirt', 'shirt', 'suit', 'cardigan'] : ['cardigan', 'suit', 'shirt'], hh(r * 3.3)), r);
        if (hh(r * 5.1) < 0.45) p.stache = 'pencil';
        break;
      case 'grandad':
        p = pal(pick(['suit', 'cardigan'], hh(r)), r, { old: true });
        p.stache = hh(r * 2) < 0.6 ? 'walrus' : 'pencil';
        p.stacheColor = '#b8b4ac';
        break;
      case 'mother':
        p = pal(pick(['knit', 'dress', 'dress'], hh(r * 3.3)), r);
        break;
      case 'granny':
        p = pal('dress', r, { old: true, col: pick(['#1e1c1e', '#2a2628', '#26222a'], hh(r)) });
        break;
      case 'daughter':
      case 'girl':
        p = pal(pick(['lightdress', 'dress'], hh(r * 3.3)), r);
        break;
      case 'son':
      case 'boy':
        p = pal('cardigan', r);
        p.tunic = pick(['#5a5a44', '#4a4a5a', '#6a5040', '#3a4a5a'], hh(r * 7));
        p.tie = false;
        break;
      case 'soldier':
        p = pal('army:' + (nat === 'us' ? 'us' : nat === 'fr' ? 'fr' : nat === 'de' ? 'de' : 'uk'), r);
        break;
      default:
        p = pal(role, r);
    }
    return p;
  }
  function household(world, list, S) {
    const nat = S.nat || 'uk';
    const L = list.map((q, i) => {
      const r = (S.seed || 1) * 0.013 + i * 1.37 + (q.r || 0);
      const p = q.pal || (q.id ? null : rolePal(q.role, nat, r, S));
      const kid = q.role === 'boy' || q.role === 'girl';
      return Object.assign({ id: q.id || '__p' + i + '_' + Math.round(r * 1000), pal: p, s: q.s || (kid ? 0.7 : q.role === 'granny' || q.role === 'mother' || q.role === 'daughter' ? 0.95 : 1) }, q, { scale: q.s || (kid ? 0.7 : q.role === 'granny' || q.role === 'mother' || q.role === 'daughter' ? 0.95 : 1) });
    });
    return castAt(world, L);
  }
  const headTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  // a seat and its sitter: chair turned toward (tx, tz); the person sits in it
  function seated(world, fab, kind, x, z, tx, tz, person) {
    const hd = headTo(x, z, tx, tz);
    if (kind) {
      const c = kind === 'wing' || kind === 'club' || kind === 'easy' ? armchair(kind, fab) : null;
      if (c) place(world, c, x - Math.sin(hd) * 0.1, z - Math.cos(hd) * 0.1, hd);
      else chair(world, kind, fab, x - Math.sin(hd) * 0.08, z - Math.cos(hd) * 0.08, hd);
    }
    return Object.assign({ x, z, heading: hd }, person || {});
  }

  /* ---------------------------------------------------------------- a London parlour
     chimney breast and coal fire in the back wall, a sash window in the alcove beside it, the
     wireless on a sideboard against the right wall; the family turned toward it */
  VENUES.parlour = (S) => {
    const night = S.time === 'night' || S.time === 'dusk';
    const world = interiorWorld({ fov: 42, fog: night ? '#0a0806' : '#14161a', fogD: 0.03, hemi: night ? 0.04 : 0.16, sky: night ? '#3a3a48' : '#8a96a8' });
    const L = 4.6, D = 4.4, Hc = 2.8;
    const mx = S.mirror ? -1 : 1; // mirrored variant
    const wp = tmat(wallpaperTex(S.paper || 'roses', S.paperBg || '#8a7a5e', S.paperFg || '#5a6a4a', S.paperAcc || '#8a4a3e'), 0.53, { roughness: 0.85, bump: 0.4 });
    const frieze = tmat(plasterTex(S.frieze || '#a09478', 2), 2, { roughness: 0.95 });
    const curM = tmat(fabricTex(S.curtainKind || 'velvet', S.curtainCol || '#3a1c16', '#4a5a3a', '#8a4a3e'), 0.5, { roughness: 0.95, side: T.DoubleSide });
    const cbX = -0.75 * mx, winX = 1.3 * mx;
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 2.1, m: wp }, { y0: 2.1, y1: Hc, m: frieze }],
      rail: 2.1,
      ceil: '#a8a090',
      floor: tmat(boardsTex(S.boards || '#4a3020'), 2, { roughness: 0.55, bump: 0.6 }),
      rose: [0, 0.2],
      windows: [
        { wall: 'back', x: winX, w: 1.1, h: 1.72, sill: 0.78, kind: 'sash', panes: 2, frame: '#d8d2c4', curtains: night && S.blackout !== false ? 'drawn' : 'open', curtainMat: curM, tieback: true, nets: !night, netsHalf: true, tape: S.tape, view: ['terrace', night ? 'night' : S.time === 'dusk' ? 'dusk' : 'day', { snow: S.weather === 'snow', lit: S.blackout === false ? 0.4 : 0, tape: S.tape }], weather: S.weather === 'clear' ? null : S.weather, night },
      ],
      doors: [{ wall: mx > 0 ? 'left' : 'right', x: -1.3 * mx * (mx > 0 ? 1 : -1), w: 0.84, h: 2.04, open: 0.45, hallLight: night ? '#ffc890' : null, tone: '#3a2414' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // chimney breast with the fireplace, a painting or a mirror above the mantel
    const bz = -D / 2 + 0.18;
    add(boxM(1.6, Hc, 0.36, wp, cbX, Hc / 2, bz, false)).receiveShadow = true;
    const fp = fireplace('uk', { tile: S.tile || '#4a5a48', tone: S.mantel || '#3a2212' });
    place(world, fp, cbX, bz + 0.18, 0);
    if (S.overmantel === 'mirror') mirror(world, 0.9, 0.6, cbX, 1.72, bz + 0.2, 0, { col: '#6a5226' });
    else framed(world, paintingTex(S.overmantel || 'landscape', S.seed % 7), 0.95, 0.62, cbX, 1.75, bz + 0.2, 0, { gilt: true, frame: 0.07 });
    const orn = new T.Group();
    mantelClock(orn, 0, 0, 0);
    const china = mat({ color: '#e0dcd0', roughness: 0.25 });
    for (const sgn of [-1, 1]) {
      const dog = new T.Mesh(lathe([[0, 0], [0.04, 0], [0.045, 0.06], [0.03, 0.12], [0.035, 0.16], [0, 0.18]], 10), china);
      dog.position.set(sgn * 0.6, 0, 0);
      orn.add(dog);
      const cs = new T.Mesh(lathe([[0, 0], [0.04, 0], [0.012, 0.02], [0.01, 0.16], [0.02, 0.18], [0, 0.18]], 10), mat({ color: '#a8883a', metalness: 0.9, roughness: 0.3 }));
      cs.position.set(sgn * 0.34, 0, 0.02);
      orn.add(cs);
    }
    if (S.xmas) {
      for (let i = 0; i < 9; i++) {
        const c = new T.Mesh(new T.PlaneGeometry(0.1, 0.13), mat({ color: pick(['#d8d0c0', '#b83a2a', '#2a4a3a', '#d8c898'], hh(i * 3)), roughness: 0.8, side: T.DoubleSide }));
        c.position.set(-0.72 + i * 0.16 + (i > 3 ? 0.2 : 0), 0.065, -0.02 + hh(i) * 0.05);
        c.rotation.y = (hh(i * 5) - 0.5) * 0.6;
        c.rotation.x = -0.1;
        orn.add(c);
      }
      const holly = new T.InstancedMesh(new T.SphereGeometry(0.018, 6, 4), mat({ color: '#ffffff', roughness: 0.6 }), 70);
      for (let i = 0; i < 70; i++) {
        holly.setMatrixAt(i, new T.Matrix4().makeTranslation(-0.8 + (i / 70) * 1.6, 0.01 + hh(i) * 0.03, 0.08 + hh(i * 2) * 0.05));
        holly.setColorAt(i, new T.Color(i % 5 === 0 ? '#a01818' : '#1e3014'));
      }
      orn.add(holly);
    }
    place(world, orn, cbX, bz + 0.28, 0, fp.userData.shelf);
    // the wireless on a sideboard against the side wall, facing the room
    const sx = (L / 2 - 0.25) * mx, sz = 0.15;
    const sb = cabinet(world, sx, sz, -Math.PI / 2 * mx, { w: 1.3, tone: S.sideboard || '#3a2010' });
    const rs = radioSet('uk', { nat: 'uk', wood: S.radioWood || '#5a3218' });
    place(world, rs, sx - 0.02 * mx, sz - 0.2, -Math.PI / 2 * mx + 0.25 * mx, sb.userData.top);
    dialLight(world, rs, { power: night ? 0.3 : 0.15 });
    const ph = framed(world, paintingTex('photo', S.seed % 5), 0.16, 0.21, 0, 0, 0, 0, { frame: 0.02, glass: true });
    ph.position.set(sx - 0.05 * mx, sb.userData.top + 0.13, sz + 0.4);
    ph.rotation.set(-0.15, -Math.PI / 2 * mx + 0.4 * mx, 0);
    framed(world, paintingTex('sea', S.seed % 3), 0.75, 0.5, (L / 2 - 0.02) * mx, 1.72, sz, -Math.PI / 2 * mx, { gilt: false });
    framed(world, paintingTex('portrait', S.seed % 4), 0.4, 0.5, (-L / 2 + 0.02) * mx, 1.65, -0.5, Math.PI / 2 * mx, { gilt: true });
    if (S.piano) {
      piano(world, -1.2 * mx, D / 2 - 0.45, Math.PI);
      if (S.xmas) candles(world, [{ x: -1.65 * mx, y: 1.27, z: D / 2 - 0.5 }, { x: -0.75 * mx, y: 1.27, z: D / 2 - 0.5 }], { lights: 1, lux: 0.3 });
    }
    plant(world, winX - 0.75 * mx, 0.62, -D / 2 + 0.4, { n: 12 });
    table(world, winX - 0.75 * mx, -D / 2 + 0.4, { round: true, r: 0.2, h: 0.62, tone: '#3a2010' });
    const rug = add(new T.Mesh(new T.PlaneGeometry(2.8, 2.0), new T.MeshStandardMaterial({ map: rugTex(S.rug || ['#5a2418', '#1e2030', '#a08050', '#120c08']).map, roughness: 1 })));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.1 * mx, 0.004, 0.0);
    rug.receiveShadow = true;
    // chairs and people, turned toward the set
    const fabA = tmat(fabricTex(S.chairKind || 'chintz', S.chairCol || '#6a5a44', '#4a5a3a', '#8a4a3e'), 0.4, { roughness: 1 });
    const fabB = tmat(fabricTex('velvet', S.chairCol2 || '#3a2a22'), 0.3, { roughness: 0.9 });
    const rx = sx - 0.3 * mx, rz = sz - 0.2;
    const F = S.family || [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'sithands' }, { role: 'boy', custom: 'sitfloor' }, { role: 'granny', custom: 'clasp' }];
    const slots = [
      { x: 0.1 * mx, z: 0.95, chair: ['wing', fabA] },
      { x: -0.05 * mx, z: -0.8, chair: ['club', fabB] },
      { x: 1.05 * mx, z: 0.35 },
      { x: -0.95 * mx, z: 0.1 },
      { x: 1.2 * mx, z: -1.35 },
      { x: -0.8 * mx, z: 1.4 },
    ];
    const used = new Set();
    if (S.morrison) {
      // the shelter doubles as a table: the children lie inside, the set on top
      morrison(world, -1.15 * mx, 0.45, Math.PI / 2);
      slots.push({ x: -1.25 * mx, z: 0.2, y: 0.27 }, { x: -1.05 * mx, z: 0.9, y: 0.27 });
    }
    const people = F.map((q, i) => {
      const k = q.slot == null ? i : q.slot;
      used.add(k);
      const sl = slots[k];
      if (sl.y) return Object.assign({ x: sl.x, z: sl.z, y: sl.y, heading: headTo(sl.x, sl.z, rx, rz) }, q);
      if (sl.chair) return seated(world, sl.chair[1], sl.chair[0], sl.x, sl.z, rx, rz, q);
      return Object.assign({ x: sl.x, z: sl.z, heading: headTo(sl.x, sl.z, rx, rz) }, q);
    });
    for (const k of [0, 1]) if (!used.has(k)) seated(world, slots[k].chair[1], slots[k].chair[0], slots[k].x, slots[k].z, rx, rz);
    household(world, people, S);
    if (S.xmas) paperChains(world, [[[-L / 2, -D / 2], [L / 2, D / 2]], [[L / 2, -D / 2], [-L / 2, D / 2]]], Hc - 0.02, { sag: 0.45 });
    // ---- light: the lamp behind the father's chair, the fire, the window by day
    const lx = 1.78 * mx, lz = 1.72;
    if (night) {
      standardLamp(world, lx, lz, { lux: 2.6, shadow: true, aim: [-0.9 * mx, -0.8] });
      bounce(world, [0.3 * mx, 2.4, 0.5], '#ffcf98', 0.32);
      world.hemi.intensity = 0.2;
      if (S.time === 'dusk') {
        windowLight(world, room.windows[0], { lux: 0.9, color: '#8a98c0', up: 0.6, to: [0.2 * mx, 0.8, 0.4] });
        windowShaft(world, room.windows[0], new T.Vector3(-0.3 * mx, -0.3, 1), { amt: 0.02, color: '#8a9ac8' });
      }
    } else {
      standardLamp(world, lx, lz, { lux: 0.0001, glow: 0, shadow: false }).key.visible = false;
      const win = room.windows[0];
      windowLight(world, win, { lux: S.weather === 'snow' ? 2.4 : 2.0, color: S.weather === 'snow' ? '#d8e0ec' : '#c0cad8', shadow: true, up: 1.1, to: [0.2 * mx, 0.7, 0.3] });
      windowShaft(world, win, new T.Vector3(-0.35 * mx, -0.4, 1), { amt: 0.03, color: '#b8c4d4' });
      pointAt(world, '#a8b2c0', [0.3, 2.2, 1.9], 0.35, 2.2);
    }
    hearthFire(world, cbX, 0.2, bz + 0.25, { w: 0.34, size: 0.13, lux: night ? 1.3 : 0.6, lx: 0, lz: 0.35 });
    motes(world, [-1.8, 0.5, -1.8, 1.8, 2.4, 1.2], { count: 90, gain: night ? 0.15 : 0.35 });
    roomEnv(world, [0, 1.4, 0.4], night ? 0.35 : 0.45);
    // ---- cameras: establishing from the door side; faces from beside the set; over the shoulder
    world.shots = [
      { P: [-0.3 * mx, 1.48, 2.1], to: [-0.05 * mx, 1.42, 1.85], L: [0.75 * mx, 0.92, -1.4], Lto: [0.8 * mx, 0.9, -1.5], fov: 42 },
      { P: [1.95 * mx, 1.18, -0.95], to: [1.9 * mx, 1.2, -0.7], L: [-0.6 * mx, 0.92, 0.7], Lto: [-0.6 * mx, 0.9, 0.8], fov: 40 },
      { P: [-0.75 * mx, 1.32, 1.85], to: [-0.6 * mx, 1.3, 1.7], L: [sx, 0.85, sz - 0.3], Lto: [sx, 0.85, sz - 0.5], fov: 36 },
    ];
    world.grade = { exposure: night ? 1.6 : 1.3 };
    return world;
  };

  /* ------------------------------------------------------------------ panelling (oak halls, Chequers, chambers)
     one texture unit = one bay (bay m wide, Hc m high): dado panel, tall upper panel, rails */
  function panelTex(st) {
    return texOf('panel|' + JSON.stringify(st), 512, Math.min(2048, Math.round((512 * st.Hc) / st.bay)), (g, w, h, R, b) => {
      const ppm = w / st.bay;
      const Y = (m) => h - m * ppm;
      const wood = st.kind !== 'paint';
      const baseRGB = rgbOf(st.wall);
      if (wood) grain(g, 0, 0, w, h, baseRGB, R, true);
      else {
        g.fillStyle = st.wall;
        g.fillRect(0, 0, w, h);
        blotch(g, w, h, R, 30, 'rgba(0,0,0,0.05)', 40, 200);
        noiseSpecks(g, w, h, R, 3000, '0,0,0', 0, 0.05, 1, 3);
      }
      const inset = 0.12 * ppm;
      const dado = st.dado == null ? 0.9 : st.dado;
      const rows = st.rows || [[0.16, dado - 0.1], [dado + 0.18, st.Hc - 0.3]];
      const lin = st.linenfold;
      rows.forEach(([y0, y1], i) => {
        const x = inset, rw = w - 2 * inset, y = Y(y1), rh = Y(y0) - Y(y1);
        if (wood) grain(g, x + 12, y + 12, rw - 24, rh - 24, rgbOf(shade(st.wall, 0.9)), R, true);
        else if (st.fieldCol) {
          g.fillStyle = st.fieldCol;
          g.fillRect(x + 12, y + 12, rw - 24, rh - 24);
        }
        if (lin && i === 0) {
          // linenfold: vertical folds carved in the lower panels
          for (let k = 0; k < 6; k++) {
            const fx = x + 20 + (k * (rw - 40)) / 6;
            const gr = g.createLinearGradient(fx, 0, fx + (rw - 40) / 6, 0);
            gr.addColorStop(0, 'rgba(255,230,190,0.12)');
            gr.addColorStop(0.5, 'rgba(0,0,0,0.25)');
            gr.addColorStop(1, 'rgba(255,230,190,0.1)');
            g.fillStyle = gr;
            g.fillRect(fx, y + 24, (rw - 40) / 6, rh - 48);
          }
        }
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
        bev(x, y, rw, rh, 5, 'rgba(255,235,200,0.2)', 'rgba(0,0,0,0.5)');
        bev(x + 12, y + 12, rw - 24, rh - 24, 4, 'rgba(0,0,0,0.45)', 'rgba(255,235,200,0.16)');
        if (st.gilt) {
          g.strokeStyle = 'rgba(214,176,90,0.7)';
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
      const gr = g.createLinearGradient(0, 0, 0, h * 0.4);
      gr.addColorStop(0, 'rgba(10,6,2,0.25)');
      gr.addColorStop(1, 'rgba(10,6,2,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h * 0.4);
    }, { bump: true });
  }
  function panelMat(st, o = {}) {
    const t = panelTex(st);
    return tmat(t, [st.bay, st.Hc], Object.assign({ roughness: st.kind === 'paint' ? 0.7 : 0.45, bump: 1.8 }, o));
  }
  // standard cameras for a room: [P, to, L, Lto, fov]
  const cams = (list) => list.map(([P, to, L, Lto, fov]) => ({ P, to, L, Lto, fov }));

  /* ---------------------------------------------------------------- a British back kitchen
     the black range in the chimney recess, a dresser of plates, a table under oilcloth, the
     wireless on a shelf, a bare bulb */
  VENUES.backkitchen = (S) => {
    const night = S.time !== 'day';
    const world = interiorWorld({ fov: 42, fog: '#0a0806', fogD: 0.035, hemi: night ? 0.05 : 0.2 });
    const L = 4.2, D = 3.9, Hc = 2.65;
    const gloss = mat({ color: S.dadoCol || '#3a4a3a', roughness: 0.35 });
    const upper = S.paper ? tmat(wallpaperTex(S.paper, S.paperBg || '#9a8e70', S.paperFg || '#6a5a3a', S.paperAcc), 0.53, { roughness: 0.85, bump: 0.3 }) : tmat(plasterTex(S.wall || '#b0a484', 4), 2, { roughness: 0.9 });
    const curM = tmat(fabricTex('check', '#3a3a5a', '#8a8470'), 0.35, { roughness: 1, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 1.25, m: gloss }, { y0: 1.25, y1: Hc, m: upper }],
      dadoRail: 1.25,
      ceil: '#9a927e',
      floor: tmat(linoTex(S.linoA || '#5a3a2a', S.linoB || '#7a5a3a'), 1.2, { roughness: 0.45 }),
      windows: [{ wall: 'left', x: -0.5, w: 0.95, h: 1.3, sill: 1.0, kind: 'sash', panes: 3, frame: '#d8d2c4', curtains: night ? 'drawn' : 'open', curtainMat: curM, blind: night ? 'blackout' : null, view: ['terrace', night ? 'night' : 'day', { snow: S.weather === 'snow' }], weather: S.weather === 'clear' ? null : S.weather, night }],
      doors: [{ wall: 'right', x: 1.2, w: 0.8, h: 2.0, open: 0.25, tone: '#3a2c20' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // chimney recess with the range, mantel shelf with tea caddies and a clock
    add(boxM(0.3, Hc, 1.9, upper, -0.95 - 0.95, Hc / 2, -D / 2 + 0.15, false));
    add(boxM(0.3, Hc, 1.9, upper, -0.95 + 0.95, Hc / 2, -D / 2 + 0.15, false));
    add(boxM(1.6, Hc - 1.35, 0.3, upper, -0.95, 1.35 + (Hc - 1.35) / 2, -D / 2 + 0.15, false));
    const rg = range('uk');
    place(world, rg, -0.95, -D / 2 + 0.3, 0);
    const shelfM = tmat(woodTex('#3a2a1a'), 0.5, { roughness: 0.6 });
    add(boxM(1.9, 0.04, 0.24, shelfM, -0.95, 1.4, -D / 2 + 0.42));
    const orn = new T.Group();
    mantelClock(orn, 0, 0, 0);
    for (const [x, c] of [[-0.5, '#6a2a1a'], [-0.32, '#2a3a5a'], [0.34, '#5a4a1a'], [0.52, '#3a2a1a']]) orn.add(boxM(0.1, 0.16, 0.1, mat({ color: c, roughness: 0.4, metalness: 0.3 }), x, 0.08, 0, true));
    place(world, orn, -0.95, -D / 2 + 0.42, 0, 1.42);
    // a line of washing over the range
    const cloth = [];
    for (let i = 0; i < 5; i++) cloth.push([0.3 + hh(i) * 0.2, 0.35 + hh(i * 2) * 0.25, pick(['#c8c4b8', '#8a8478', '#b8b0a0', '#6a6a7a'], hh(i * 3))]);
    let cxs = -1.7;
    for (const [w2, h2, c] of cloth) {
      const m = new T.Mesh(curtainGeo(w2, h2, 2, 0.02), mat({ color: c, roughness: 1, side: T.DoubleSide }));
      m.position.set(cxs + w2 / 2, 2.1 - h2 / 2, -D / 2 + 0.75);
      add(m);
      cxs += w2 + 0.05;
    }
    add(boxM(1.9, 0.006, 0.006, mat({ color: '#8a8070' }), -0.95, 2.12, -D / 2 + 0.75, false));
    // the dresser with its plates
    cabinet(world, 1.15, -D / 2 + 0.27, 0, { w: 1.3, tone: '#4a3420', plates: true });
    // the wireless on a shelf on the right wall
    const shf = boxM(0.3, 0.035, 0.7, shelfM, L / 2 - 0.15, 1.45, 0.2);
    add(shf);
    for (const z of [-0.05, 0.45]) add(boxM(0.2, 0.2, 0.03, shelfM, L / 2 - 0.1, 1.33, z));
    const rs = radioSet(S.radio || 'uk', { nat: 'uk', wood: '#4a2a14' });
    place(world, rs, L / 2 - 0.2, 0.2, -Math.PI / 2 + 0.15, 1.47);
    dialLight(world, rs, { power: 0.3 });
    // the table with oilcloth, tea things
    const oil = tmat(fabricTex('check', S.oil || '#8a2a24', '#d8d0bc'), 0.25, { roughness: 0.35 });
    const tb = table(world, 0.1, 0.35, { w: 1.3, d: 0.85, h: 0.74, cloth: oil, drop: 0.18, tone: '#5a3a22' });
    const top = tb.userData.top;
    const china = mat({ color: '#e0dcd0', roughness: 0.25 });
    const pot = new T.Mesh(lathe([[0, 0], [0.07, 0], [0.1, 0.05], [0.095, 0.11], [0.05, 0.14], [0.03, 0.16], [0, 0.17]], 16), mat({ color: '#6a4a2a', roughness: 0.3 }));
    pot.position.set(0.1, top, 0.35);
    add(pot);
    for (let i = 0; i < 4; i++) {
      const cup = new T.Mesh(lathe([[0, 0], [0.03, 0], [0.042, 0.06], [0.04, 0.062], [0, 0.01]], 12), china);
      cup.position.set(0.1 + Math.cos(i * 1.6) * 0.38, top, 0.35 + Math.sin(i * 1.6) * 0.25);
      add(cup);
    }
    const loaf = new T.Mesh(new T.SphereGeometry(0.09, 12, 8), mat({ color: '#9a6a3a', roughness: 0.8 }));
    loaf.scale.set(1.4, 0.7, 1);
    loaf.position.set(-0.35, top + 0.04, 0.3);
    add(loaf);
    const chCol = '#4a3220';
    const rx = L / 2 - 0.2, rz = 0.2;
    const F = S.family || [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'clasp' }, { role: 'grandad', pose: 'sit_lap' }, { role: 'son', custom: 'fold' }];
    const slots = [
      { x: -0.4, z: 0.95, chair: 'spindle' },
      { x: 0.95, z: -0.55 },
      { x: -0.55, z: -0.25, chair: 'spindle' },
      { x: -1.3, z: 0.9 },
      { x: 0.55, z: 1.05, chair: 'spindle' },
    ];
    const people = F.map((q, i) => {
      const sl = slots[q.slot == null ? i : q.slot];
      if (sl.chair) return seated(world, chCol, sl.chair, sl.x, sl.z, rx, rz, q);
      return Object.assign({ x: sl.x, z: sl.z, heading: headTo(sl.x, sl.z, rx, rz) }, q);
    });
    household(world, people, S);
    const rug = add(new T.Mesh(new T.CircleGeometry(0.6, 32), new T.MeshStandardMaterial({ map: ragRugTex(['#5a3a2a', '#3a4a5a', '#7a5a3a', '#4a2a22']).map, roughness: 1 })));
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(1.4, 1, 1);
    rug.position.set(-0.95, 0.005, -D / 2 + 0.95);
    // light: the bulb over the table, the range fire, the set
    pendant(world, 0.1, Hc, 0.35, { kind: 'enamel', drop: 0.85, lux: 2.2, shadow: true, angle: 1.25 });
    bounce(world, [0.2, 2.3, 0.6], '#ffd8a8', 0.3);
    world.hemi.intensity = 0.18;
    hearthFire(world, -0.95, 0.46, -D / 2 + 0.6, { w: 0.26, size: 0.08, lux: 0.9, n: 14, glow: 0.8 });
    if (!night) windowLight(world, room.windows[0], { lux: 2.2, shadow: false });
    motes(world, [-1.5, 0.8, -1.2, 1.5, 2.3, 1.4], { count: 60, gain: 0.15 });
    roomEnv(world, [0, 1.4, 0.4], 0.35);
    world.shots = cams([
      [[1.25, 1.55, 1.75], [1.0, 1.5, 1.55], [-0.9, 0.95, -1.2], [-0.95, 0.95, -1.3], 44],
      [[1.55, 1.2, -1.0], [1.45, 1.22, -0.75], [-0.9, 1.0, 1.0], [-0.9, 0.98, 1.1], 40],
      [[-1.55, 1.75, 1.6], [-1.35, 1.7, 1.45], [0.8, 0.8, -0.4], [0.9, 0.8, -0.5], 40],
    ]);
    world.grade = { exposure: 1.45 };
    return world;
  };

  /* ---------------------------------------------------------------- Chequers, the dining room, 21:00 */
  VENUES.chequers = (S) => {
    const world = interiorWorld({ fov: 40, fog: '#0a0806', fogD: 0.03, hemi: 0.05 });
    const L = 7.6, D = 5.6, Hc = 3.3;
    const oak = panelMat({ wall: '#4a3220', kind: 'oak', bay: 0.9, Hc: 2.4, dado: 0.9, linenfold: true });
    const upper = tmat(plasterTex('#8a7e68', 2), 2, { roughness: 0.95 });
    const curM = tmat(fabricTex('velvet', '#4a1814'), 0.4, { roughness: 0.95, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 2.4, m: oak }, { y0: 2.4, y1: Hc, m: upper }],
      rail: 2.4,
      railMat: mat({ color: '#2a1a0e', roughness: 0.5 }),
      ceil: '#6a6252',
      floor: tmat(boardsTex('#3a2414', 10), 2, { roughness: 0.4, bump: 0.4 }),
      windows: [
        { wall: 'back', x: -1.7, w: 1.5, h: 2.0, sill: 0.8, kind: 'casement', transoms: 3, frame: '#3a3228', curtains: 'drawn', curtainMat: curM, view: ['fields', 'night', {}], night: true },
        { wall: 'back', x: 1.7, w: 1.5, h: 2.0, sill: 0.8, kind: 'casement', transoms: 3, frame: '#3a3228', curtains: 'drawn', curtainMat: curM, view: ['fields', 'night', {}], night: true },
      ],
      doors: [{ wall: 'right', x: -1.4, w: 0.95, h: 2.2, open: 0.3, hallLight: '#ffc890', tone: '#3a2414' }],
    };
    buildRoom(world, R);
    const add = (m) => (world.scene.add(m), m);
    // stone fireplace on the left wall with a log fire
    const st = mat({ color: '#8a8070', roughness: 0.9 });
    const fg = new T.Group();
    fg.add(boxM(0.25, 1.4, 0.3, st, -0.9, 0.7, 0.15));
    fg.add(boxM(0.25, 1.4, 0.3, st, 0.9, 0.7, 0.15));
    fg.add(boxM(2.1, 0.3, 0.34, st, 0, 1.5, 0.17));
    fg.add(boxM(1.55, 1.3, 0.1, mat({ color: '#0a0806', roughness: 1 }), 0, 0.65, 0.02, false));
    place(world, fg, -L / 2 + 0.02, 0.4, Math.PI / 2);
    const logs = mat({ color: '#2a1a10', roughness: 1 });
    for (let i = 0; i < 3; i++) {
      const lg = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 0.7, 8), logs);
      lg.rotation.set(0, 0, Math.PI / 2);
      lg.rotation.y = Math.PI / 2 + (i - 1) * 0.2;
      lg.position.set(-L / 2 + 0.25, 0.1 + (i === 2 ? 0.1 : 0), 0.4 + (i - 1) * 0.1);
      add(lg);
    }
    hearthFire(world, -L / 2 + 0.25, 0.1, 0.4, { w: 0.5, size: 0.3, lux: 2.2, n: 30, lx: 0.5, lz: 0 });
    // portraits in gilt frames
    framed(world, paintingTex('portrait', 3), 0.9, 1.15, 0.2, 2.0, -D / 2 + 0.04, 0, { gilt: true, frame: 0.09 });
    framed(world, paintingTex('portrait', 5), 0.8, 1.0, L / 2 - 0.04, 1.9, 1.2, -Math.PI / 2, { gilt: true, frame: 0.09 });
    framed(world, paintingTex('landscape', 2), 1.3, 0.9, 0.3, 1.95, D / 2 - 0.04, Math.PI, { gilt: true, frame: 0.09 });
    // the long table, cloth, silver, glasses, the little portable wireless
    const cl = tmat(linenTex(), 1, { roughness: 0.9, color: '#8a857a' });
    const tb = table(world, 0.3, 0.2, { w: 3.4, d: 1.1, h: 0.75, cloth: cl, drop: 0.35, tone: '#3a2212' });
    const top = tb.userData.top;
    const silver = mat({ color: '#c8c8c4', metalness: 1, roughness: 0.2 });
    const glassM = new T.MeshStandardMaterial({ color: '#c8d0d0', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false });
    const cand = [];
    for (const x of [-0.9, 0.3, 1.5]) {
      const cs = new T.Mesh(lathe([[0, 0], [0.07, 0], [0.02, 0.03], [0.015, 0.28], [0.03, 0.3], [0, 0.31]], 14), silver);
      cs.position.set(x, top, 0.2);
      add(cs);
      cand.push({ x, y: top + 0.31, z: 0.2, h: 0.2 });
    }
    candles(world, cand, { lights: 2, lux: 1.4 });
    const seatsX = [-0.9, 0.3, 1.5];
    for (const x of seatsX)
      for (const zz of [-0.25, 0.65]) {
        const pl = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.012, 24), mat({ color: '#e0dcd2', roughness: 0.25 }));
        pl.position.set(x, top + 0.006, zz);
        add(pl);
        const gl = new T.Mesh(lathe([[0, 0], [0.035, 0], [0.006, 0.01], [0.004, 0.09], [0.03, 0.1], [0.04, 0.17], [0.041, 0.171]], 14), glassM);
        gl.position.set(x + 0.18, top, zz + (zz < 0 ? 0.12 : -0.12));
        add(gl);
      }
    const dec = new T.Mesh(lathe([[0, 0], [0.06, 0], [0.08, 0.06], [0.07, 0.15], [0.025, 0.22], [0.02, 0.28], [0.03, 0.3], [0, 0.31]], 16), glassM);
    dec.position.set(0.85, top, 0.2);
    add(dec);
    const rs = radioSet('portable', { nat: 'uk' });
    place(world, rs, -0.25, 0.25, 0.2, top);
    dialLight(world, rs, { power: 0.5 });
    const chM = mat({ color: '#3a2210', roughness: 0.5 });
    // Churchill at the head of the table, Winant and Harriman; Sawyers the valet by the door
    const hx = 0.3 + 1.95;
    const castL = [
      { id: 'churchill', x: hx, z: 0.2, heading: -Math.PI / 2, pose: 'sit', speakPose: 'sit_talk' },
      { id: 'winant', x: 0.95, z: -0.55, heading: 0, pose: 'sit' },
      { pal: pal('suit', 11, { hair: '#3a2a1e' }), id: '__harriman', x: 0.95, z: 0.95, heading: Math.PI, pose: 'sit' },
      { pal: pal('suit', 23, { hair: '#6e6a64' }), id: '__sawyers', x: 2.9, z: 1.8, heading: -Math.PI / 2 - 0.5, custom: 'clasp' },
    ];
    for (const q of castL.slice(0, 3)) {
      const c = new T.Mesh(chairGeo('ladder', '#3a2010'), mat({ vertexColors: true, roughness: 0.5 }));
      place(world, c, q.x - Math.sin(q.heading) * 0.08, q.z - Math.cos(q.heading) * 0.08, q.heading);
    }
    for (const x of [-0.9, 0.3]) for (const zz of [-0.55, 0.95]) {
      const c = new T.Mesh(chairGeo('ladder', '#3a2010'), mat({ vertexColors: true, roughness: 0.5 }));
      place(world, c, x, zz + (zz < 0 ? -0.08 : 0.08), zz < 0 ? 0 : Math.PI);
    }
    void chM;
    household(world, castL, S);
    // wall sconces
    for (const [x, z, ry] of [[-2.6, -D / 2 + 0.1, 0], [2.6, -D / 2 + 0.1, 0], [L / 2 - 0.1, -0.8, -Math.PI / 2]]) {
      const b = boxM(0.12, 0.2, 0.06, mat({ color: '#e8d8b0', emissive: '#ffc070', emissiveIntensity: 1.2 }), x, 2.2, z, false);
      b.rotation.y = ry;
      add(b);
      pointAt(world, '#ffc890', [x + (ry ? -0.3 : 0), 2.15, z + (ry ? 0 : 0.3)], 1.1, 1.2);
      glows(world, [{ x, y: 2.2, z: z + (ry ? 0 : 0.05), s: 0.6, c: [1, 0.7, 0.35], a: 0.4 }]);
    }
    spotAt(world, '#ffd8a8', [0.3, Hc - 0.1, 0.2], [0.3, top, 0.2], 1.2, { angle: 0.9, pen: 0.9, shadow: true, near: 0.5, far: 6 });
    bounce(world, [0.3, 2.6, 0.2], '#ffcf98', 0.45);
    world.hemi.intensity = 0.2;
    roomEnv(world, [0.3, 1.4, 0.2], 0.4);
    world.shots = cams([
      [[-2.5, 1.55, 1.85], [-2.25, 1.5, 1.65], [1.5, 0.95, 0.1], [1.55, 0.95, 0.05], 38],
      [[0.25, 1.28, -1.35], [0.45, 1.26, -1.3], [2.25, 1.0, 0.6], [2.25, 1.0, 0.45], 36],
      [[3.3, 1.9, -2.1], [3.1, 1.85, -1.9], [-0.2, 0.8, 0.5], [-0.3, 0.8, 0.55], 40],
    ]);
    world.grade = { exposure: 1.5 };
    return world;
  };

  /* ---------------------------------------------------------------- a French kitchen */
  VENUES.kitchenFR = (S) => {
    const night = S.time !== 'day';
    const world = interiorWorld({ fov: 42, fog: night ? '#0a0806' : '#16181c', fogD: 0.03, hemi: night ? 0.04 : 0.2, sky: night ? '#3a3a48' : '#8a96a8' });
    const L = 4.4, D = 4.1, Hc = 2.9;
    const lime = tmat(plasterTex(S.wall || '#b8b4a4', 5), 2, { roughness: 0.95 });
    const dado = mat({ color: S.dadoCol || '#5a4a3a', roughness: 0.6 });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 0.95, m: dado }, { y0: 0.95, y1: Hc, m: lime }],
      dadoRail: 0.95,
      ceil: '#8a8272',
      cornice: false,
      floor: tmat(tomettesTex(), 0.9, { roughness: 0.6, bump: 0.6 }),
      windows: [{ wall: 'back', x: 0.35, w: 1.2, h: 2.2, sill: 0.35, kind: 'casement', transoms: 4, frame: '#c8c4b4', shutters: night ? 'closed' : null, shutterCol: '#4a5a52', view: ['village', night ? 'night' : 'day', {}], weather: S.weather === 'clear' ? null : S.weather, night, curtains: 'none' }],
      doors: [{ wall: 'left', x: 1.3, w: 0.85, h: 2.1, open: 0.2, tone: '#5a4a38' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // the brise-bise: a half-curtain of lace on a rod across the lower glass
    const lt = laceTex();
    const lm = lt.map.clone();
    lm.repeat.set(4, 3);
    lm.needsUpdate = true;
    const bb = new T.Mesh(curtainGeo(1.12, 0.75, 8, 0.012), new T.MeshStandardMaterial({ map: lm, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: 1, emissive: night ? '#000' : '#8a9098', emissiveIntensity: night ? 0 : 0.3, emissiveMap: night ? null : lm }));
    bb.position.set(0.35, 0.35 + 0.42, -D / 2 + 0.14);
    add(bb);
    // the cuisinière and its pipe, pans on the wall
    const cu = range('fr');
    place(world, cu, -L / 2 + 0.32, -0.6, Math.PI / 2);
    const copper = mat({ color: '#a8603a', metalness: 0.9, roughness: 0.35 });
    for (let i = 0; i < 4; i++) {
      const pan = new T.Mesh(new T.CylinderGeometry(0.1 + i * 0.02, 0.09 + i * 0.02, 0.08, 20), copper);
      pan.rotation.z = Math.PI / 2;
      pan.position.set(-L / 2 + 0.06, 1.55 + (i % 2) * 0.05, -1.3 + i * 0.3);
      add(pan);
    }
    // the buffet with the wireless, a calendar, a clock
    const bf = cabinet(world, L / 2 - 0.26, -0.4, -Math.PI / 2, { w: 1.5, h: 0.95, tone: '#5a3a1e', plates: true, plateCol: '#e0dccc' });
    const rs = radioSet('fr', { nat: 'fr', wood: '#4a2a14' });
    place(world, rs, L / 2 - 0.3, -0.1, -Math.PI / 2 - 0.2, bf.userData.top);
    dialLight(world, rs, { power: 0.3 });
    framed(world, textTex('JUIN 1940', { bg: '#d8d0bc', fg: '#8a2a1a', w: 256, h: 320, size: 34, font: '"Source Serif 4", Georgia, serif' }), 0.26, 0.34, L / 2 - 0.02, 1.95, 0.6, -Math.PI / 2, { frame: 0.01 });
    const wc = new T.Group();
    wc.add(boxM(0.3, 0.55, 0.12, tmat(woodTex('#4a2a14'), 0.4), 0, 0, 0));
    const face = new T.Mesh(new T.CircleGeometry(0.1, 24), mat({ color: '#e0d8c4' }));
    face.position.set(0, 0.12, 0.062);
    wc.add(face);
    place(world, wc, 1.5, -D / 2 + 0.07, 0, 2.0);
    // the table: oilcloth, soup, bread and wine at noon; bare at night
    const oil = tmat(fabricTex('check', S.oil || '#7a2a22', '#e0d8c4'), 0.2, { roughness: 0.35 });
    const tb = table(world, 0.0, 0.45, { w: 1.4, d: 0.85, h: 0.76, cloth: oil, drop: 0.2, tone: '#6a4a2a' });
    const top = tb.userData.top;
    if (!night) {
      const tur = new T.Mesh(lathe([[0, 0], [0.08, 0], [0.13, 0.06], [0.13, 0.12], [0.1, 0.15], [0.02, 0.18], [0, 0.19]], 18), mat({ color: '#e8e4d8', roughness: 0.2 }));
      tur.position.set(0, top, 0.45);
      add(tur);
      smokeWisp(world, 0, top + 0.2, 0.45, { count: 20, gain: 1.4, alpha: 1.6, rise: 0.5, size: 0.14 });
      const bread = new T.Mesh(new T.SphereGeometry(0.12, 14, 10), mat({ color: '#a8703a', roughness: 0.8 }));
      bread.scale.set(1, 0.55, 1);
      bread.position.set(-0.45, top + 0.05, 0.35);
      add(bread);
      const bottle = new T.Mesh(lathe([[0, 0], [0.04, 0], [0.04, 0.2], [0.015, 0.26], [0.013, 0.32], [0, 0.32]], 14), mat({ color: '#1a2a1a', roughness: 0.1, metalness: 0.2 }));
      bottle.position.set(0.4, top, 0.3);
      add(bottle);
      for (let i = 0; i < 4; i++) {
        const bw = new T.Mesh(lathe([[0, 0], [0.04, 0], [0.08, 0.05], [0.082, 0.052], [0, 0.01]], 16), mat({ color: '#d8d4c4', roughness: 0.25 }));
        bw.position.set(-0.45 + i * 0.3, top, i % 2 ? 0.1 : 0.8);
        add(bw);
      }
    } else {
      const np = new T.Mesh(new T.PlaneGeometry(0.4, 0.56), new T.MeshStandardMaterial({ map: paperTex(1).map, roughness: 0.9 }));
      np.rotation.x = -Math.PI / 2;
      np.rotation.z = 0.3;
      np.position.set(-0.2, top + 0.002, 0.4);
      add(np);
    }
    const rx = L / 2 - 0.3, rz = -0.1;
    const F = S.family || (night ? [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'clasp', slot: 3 }] : [{ role: 'granny', custom: 'sithands' }, { role: 'father', custom: 'pockets', slot: 3 }, { role: 'mother', custom: 'clasp', slot: 4 }, { role: 'girl', custom: 'sithands', slot: 2 }]);
    const slots = [
      { x: -0.45, z: 1.0, chair: 'bentwood' },
      { x: 0.45, z: 1.0, chair: 'bentwood' },
      { x: -0.25, z: -0.15, chair: 'bentwood' },
      { x: -1.3, z: 0.5 },
      { x: 1.0, z: 1.35 },
    ];
    const people = F.map((q, i) => {
      const sl = slots[q.slot == null ? i : q.slot];
      if (sl.chair) return seated(world, '#3a2416', sl.chair, sl.x, sl.z, rx, rz, q);
      return Object.assign({ x: sl.x, z: sl.z, heading: headTo(sl.x, sl.z, rx, rz) }, q);
    });
    household(world, people, Object.assign({}, S, { nat: 'fr' }));
    // light
    if (night) {
      pendant(world, 0, Hc, 0.45, { kind: 'enamel', drop: 1.05, lux: 2.0, shadow: true, angle: 1.2 });
      bounce(world, [0, 2.4, 0.4], '#ffd8a8', 0.3);
      world.hemi.intensity = 0.18;
    }
    else {
      pendant(world, 0, Hc, 0.45, { kind: 'enamel', drop: 1.05, on: false });
      windowLight(world, room.windows[0], { lux: 1.5, shadow: true, up: 0.6, to: [0, 0.7, 0.6] });
      windowShaft(world, room.windows[0], new T.Vector3(0, -0.35, 1), { amt: 0.03 });
      pointAt(world, '#a8b2c0', [0.4, 2.3, 1.8], 0.45, 2);
    }
    motes(world, [-1.6, 0.6, -1.6, 1.6, 2.4, 1.6], { count: 70, gain: night ? 0.12 : 0.3 });
    roomEnv(world, [0, 1.4, 0.5], night ? 0.3 : 0.45);
    world.shots = cams([
      [[1.75, 1.78, 2.2], [1.5, 1.72, 2.0], [-0.5, 0.9, -1.2], [-0.55, 0.9, -1.35], 44],
      [[-1.6, 1.25, -1.2], [-1.45, 1.25, -1.0], [1.2, 0.95, 0.9], [1.25, 0.95, 1.0], 42],
      [[-1.35, 1.65, 1.75], [-1.2, 1.6, 1.6], [1.9, 1.0, -0.3], [1.95, 1.0, -0.35], 38],
    ]);
    world.grade = { exposure: night ? 1.5 : 1.3 };
    return world;
  };

  /* ---------------------------------------------------------------- a Paris salon at night */
  VENUES.salonFR = (S) => {
    const world = interiorWorld({ fov: 40, fog: '#0a0806', fogD: 0.03, hemi: 0.04 });
    const L = 5.6, D = 4.8, Hc = 3.4;
    const panel = panelMat({ wall: '#8a826e', kind: 'paint', bay: 1.2, Hc: Hc, dado: 0.9, fieldCol: '#948c78', gilt: true });
    const curM = tmat(fabricTex('velvet', '#3a2a3a'), 0.4, { roughness: 0.95, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: panel }],
      ceil: '#a09a8a',
      corniceCol: '#b8b2a2',
      floor: tmat(herringTex('#5a3a22'), 2, { roughness: 0.3 }),
      rose: [0, 0.3],
      windows: [
        { wall: 'back', x: -1.4, w: 1.2, h: 2.6, sill: 0.1, kind: 'casement', transoms: 4, frame: '#d0ccc0', curtains: 'drawn', curtainMat: curM, curtainFloor: true, view: ['paris', 'night', {}], night: true },
        { wall: 'back', x: 1.4, w: 1.2, h: 2.6, sill: 0.1, kind: 'casement', transoms: 4, frame: '#d0ccc0', curtains: 'drawn', curtainMat: curM, curtainFloor: true, view: ['paris', 'night', {}], night: true },
      ],
      doors: [{ wall: 'right', x: 1.5, w: 1.1, h: 2.5, open: 0.35, tone: '#c8c2b2' }],
    };
    buildRoom(world, R);
    const add = (m) => (world.scene.add(m), m);
    const fp = fireplace('marble', { col: '#c8c0b4' });
    place(world, fp, -L / 2 + 0.02, 0, Math.PI / 2);
    mirror(world, 1.1, 1.3, -L / 2 + 0.06, 1.95, 0, Math.PI / 2, { col: '#a8883a' });
    const orn = new T.Group();
    mantelClock(orn, 0, 0, 0);
    place(world, orn, -L / 2 + 0.15, 0, Math.PI / 2, fp.userData.shelf);
    // a bergère pair, a canapé, a guéridon with the wireless
    const fab = tmat(fabricTex('stripe', '#6a5a44', '#8a7a5a'), 0.3, { roughness: 0.9 });
    const tb = table(world, 1.6, -0.8, { round: true, r: 0.32, h: 0.7, tone: '#4a2a14' });
    const rs = radioSet('fr', { nat: 'fr', wood: '#5a3218' });
    place(world, rs, 1.6, -0.85, -0.5, tb.userData.top);
    dialLight(world, rs, { power: 0.35 });
    tableLamp(world, 1.35, tb.userData.top, -0.6, { lux: 1.8, shadow: true, shade: '#d8c8a8' });
    // sconces either side of the mirror, the light the room returns
    for (const zz of [-1.0, 1.0]) {
      const b = boxM(0.1, 0.18, 0.08, mat({ color: '#e8d8b0', emissive: '#ffc070', emissiveIntensity: 1.0 }), -L / 2 + 0.06, 2.1, zz, false);
      add(b);
      pointAt(world, '#ffc890', [-L / 2 + 0.35, 2.05, zz], 0.9, 1.0);
      glows(world, [{ x: -L / 2 + 0.1, y: 2.1, z: zz, s: 0.5, c: [1, 0.7, 0.35], a: 0.35 }]);
    }
    bounce(world, [0.3, 2.9, -0.3], '#ffcf98', 0.35);
    world.hemi.intensity = 0.18;
    const rx = 1.6, rz = -0.85;
    const F = S.family || [{ role: 'father', custom: 'rest', smart: true }, { role: 'mother', custom: 'sithands' }, { role: 'grandad', custom: 'sitback' }];
    const slots = [
      { x: -1.6, z: -0.2 },
      { x: -0.4, z: 0.9, chair: ['club', fab] },
      { x: -0.5, z: -0.9, chair: ['wing', fab] },
    ];
    const people = F.map((q, i) => {
      const sl = slots[q.slot == null ? i : q.slot];
      if (sl.chair) return seated(world, sl.chair[1], sl.chair[0], sl.x, sl.z, rx, rz, q);
      return Object.assign({ x: sl.x, z: sl.z, heading: headTo(sl.x, sl.z, rx, rz) }, q);
    });
    household(world, people, Object.assign({}, S, { smart: true }));
    const cs = settee(fab, 1.8);
    place(world, cs, 0.2, D / 2 - 0.5, Math.PI);
    const rug = add(new T.Mesh(new T.PlaneGeometry(3.2, 2.2), new T.MeshStandardMaterial({ map: rugTex(['#4a2a2a', '#2a2430', '#a0885a', '#140c0a']).map, roughness: 1 })));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.2, 0.004, 0);
    framed(world, paintingTex('landscape', 9), 1.2, 0.85, 0.2, 2.05, D / 2 - 0.04, Math.PI, { gilt: true, frame: 0.08 });
    pointAt(world, '#9aa8d8', [0, Hc - 0.3, 0], 0.08, 2.5);
    roomEnv(world, [0, 1.4, 0], 0.4);
    world.shots = cams([
      [[1.9, 1.55, 2.05], [1.7, 1.5, 1.85], [-1.4, 1.0, -0.6], [-1.5, 1.0, -0.7], 42],
      [[-1.9, 1.3, 1.6], [-1.75, 1.3, 1.45], [1.5, 0.95, -0.9], [1.55, 0.95, -0.95], 40],
      [[2.4, 1.2, -1.9], [2.3, 1.2, -1.7], [-1.0, 1.0, 0.2], [-1.0, 1.0, 0.3], 40],
    ]);
    world.grade = { exposure: 1.5 };
    return world;
  };

  // vertical beadboard (farmhouse wainscot), one tile = 1 m
  function beadboardTex(col) {
    return texOf('bead|' + col, 512, 512, (g, w, h, R, b) => {
      const base = rgbOf(col);
      for (let x = 0; x < w; x += 51.2) {
        const v = 0.92 + R() * 0.12;
        g.fillStyle = `rgb(${base.map((q) => Math.min(255, Math.round(q * v))).join(',')})`;
        g.fillRect(x, 0, 51.2, h);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x, 0, 3, h);
        g.fillStyle = 'rgba(255,255,255,0.1)';
        g.fillRect(x + 3, 0, 2, h);
        b.fillStyle = '#505050';
        b.fillRect(x, 0, 4, h);
      }
      noiseSpecks(g, w, h, R, 4000, '0,0,0', 0, 0.06, 1, 2);
      blotch(g, w, h, R, 16, 'rgba(0,0,0,0.08)', 30, 140);
    }, { bump: true });
  }
  // generic helper: family slots around a target, chairs where asked
  function seatFamily(world, S, F, slots, rx, rz, chairCol) {
    const people = F.map((q, i) => {
      const sl = slots[q.slot == null ? i : q.slot];
      if (!sl) return null;
      if (sl.chair) return seated(world, Array.isArray(sl.chair) ? sl.chair[1] : chairCol, Array.isArray(sl.chair) ? sl.chair[0] : sl.chair, sl.x, sl.z, sl.tx == null ? rx : sl.tx, sl.tz == null ? rz : sl.tz, q);
      return Object.assign({ x: sl.x, z: sl.z, heading: headTo(sl.x, sl.z, sl.tx == null ? rx : sl.tx, sl.tz == null ? rz : sl.tz) }, q);
    }).filter(Boolean);
    return household(world, people, S);
  }

  /* ---------------------------------------------------------------- an American living room */
  VENUES.livingUS = (S) => {
    const night = S.time !== 'day';
    const world = interiorWorld({ fov: 42, fog: night ? '#0a0806' : '#16181c', fogD: 0.028, hemi: night ? 0.05 : 0.2 });
    const L = 5.4, D = 4.8, Hc = 2.7;
    const wp = S.paper === 'paint' ? tmat(plasterTex(S.paperBg || '#8a9482', 1), 2, { roughness: 0.8 }) : tmat(wallpaperTex(S.paper || 'stripe', S.paperBg || '#9a9278', S.paperFg || '#6a7a5e', S.paperAcc || '#8a5a4a'), 0.53, { roughness: 0.85, bump: 0.3 });
    const curM = tmat(fabricTex('chintz', S.curtainCol || '#5a3a2a', '#4a5a3a', '#a86a4a'), 0.5, { roughness: 0.95, side: T.DoubleSide });
    const view = ['suburb', night ? 'night' : 'day', { snow: S.weather === 'snow', lit: night ? 0.55 : 0, xmas: S.xmas, lamp: night }];
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: wp }],
      ceil: '#b0a894',
      skirtCol: '#e0dccc',
      floor: tmat(boardsTex('#6a4a2e', 12), 2, { roughness: 0.4, bump: 0.3 }),
      windows: [
        { wall: 'back', x: 1.25, w: 1.0, h: 1.55, sill: 0.8, kind: 'sash', panes: 1, frame: '#e8e4d8', curtains: 'open', curtainMat: curM, blind: 'venetian', blindDown: 0.35, view, weather: S.weather === 'clear' ? null : S.weather, night, flag: S.service },
        { wall: 'left', x: -0.2, w: 1.0, h: 1.55, sill: 0.8, kind: 'sash', panes: 1, frame: '#e8e4d8', curtains: 'open', curtainMat: curM, blind: 'venetian', blindDown: 0.35, view, weather: S.weather === 'clear' ? null : S.weather, night },
      ],
      doors: [{ wall: 'front', x: 1.6, w: 0.85, h: 2.05, open: 0.35, tone: '#5a3a22' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    const fp = fireplace('brick', { tone: '#5a3a20' });
    place(world, fp, -0.9, -D / 2 + 0.02, 0);
    hearthFire(world, -0.9, 0.12, -D / 2 + 0.3, { w: 0.5, size: 0.22, lux: night ? 1.2 : 0.5, n: 24 });
    const orn = new T.Group();
    mantelClock(orn, 0, 0, 0);
    for (const x of [-0.6, 0.55]) {
      const f = framed(world, paintingTex('photo', 3 + x * 10), 0.14, 0.18, 0, 0, 0, 0, { frame: 0.015, glass: true });
      world.scene.remove(f);
      f.position.set(x, 0.1, 0);
      orn.add(f);
    }
    if (S.xmas)
      for (let i = 0; i < 3; i++) {
        const st = new T.Mesh(new T.BoxGeometry(0.12, 0.34, 0.04), mat({ color: pick(['#8a1a1a', '#1a4a2a', '#8a1a1a'], hh(i)), roughness: 0.9 }));
        st.position.set(-0.5 + i * 0.5, -0.2, 0.12);
        orn.add(st);
      }
    place(world, orn, -0.9, -D / 2 + 0.14, 0, fp.userData.shelf);
    framed(world, paintingTex('landscape', 4), 1.0, 0.7, -0.9, 1.85, -D / 2 + 0.04, 0, { gilt: true, frame: 0.07 });
    // the console against the right wall
    const cx = L / 2 - 0.22, cz = 0.2;
    const rs = radioSet('console', { nat: 'us', wood: '#5a3218' });
    place(world, rs, cx, cz, -Math.PI / 2 + 0.1);
    dialLight(world, rs, { power: 0.45 });
    framed(world, paintingTex('sea', 6), 0.8, 0.55, L / 2 - 0.02, 1.8, cz, -Math.PI / 2, { gilt: true });
    if (S.xmas) xmasTree(world, 2.1, -D / 2 + 0.6, { h: 1.9 });
    else plant(world, 2.1, 0, -D / 2 + 0.5, { n: 14, pot: '#5a4a3a' });
    // chairs, sofa, rug
    const fabA = tmat(fabricTex(S.fabKind || 'chintz', S.fabCol || '#6a5a4a', '#4a5a3a', '#9a5a4a'), 0.4, { roughness: 1 });
    const fabB = tmat(fabricTex('velvet', S.fabCol2 || '#4a3a3a'), 0.3, { roughness: 0.9 });
    const rug = add(new T.Mesh(new T.PlaneGeometry(3.2, 2.4), new T.MeshStandardMaterial({ map: rugTex(S.rug || ['#4a3028', '#2a2a36', '#a88a5a', '#140e0a']).map, roughness: 1 })));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.2, 0.004, 0.2);
    const sofa = settee(fabB, 1.9);
    place(world, sofa, -1.9, 0.6, headTo(-1.9, 0.6, cx, cz) + 0.2);
    const rx = cx - 0.3, rz = cz;
    const F = S.family || [{ role: 'father', custom: 'sitback' }, { role: 'mother', custom: 'sithands' }, { role: 'boy', custom: 'sitfloor' }, { role: 'girl', custom: 'sitfloor' }];
    const slots = [
      { x: 0.2, z: -0.75, chair: ['easy', fabA] },
      { x: -1.7, z: 0.55 },
      { x: 1.35, z: 0.75 },
      { x: 1.2, z: -0.35 },
      { x: -0.3, z: 1.2, chair: ['easy', fabA] },
      { x: -1.2, z: -1.1 },
    ];
    // the sofa sitters sit on the sofa: seat height from the sofa
    seatFamily(world, S, F, slots, rx, rz, '#3a2414');
    if (!F.some((q, i) => (q.slot == null ? i : q.slot) === 0)) seated(world, fabA, 'easy', 0.2, -0.75, rx, rz);
    // light: floor lamp by the console, the fire, table lamp on an end table
    const lampOn = night;
    const fl = standardLamp(world, 1.95, 1.75, { lux: lampOn ? 2.5 : 0.0001, glow: lampOn ? 0.9 : 0, shadow: lampOn, aim: [-1.0, -0.9], shade: '#e0d0b0' });
    if (!lampOn) fl.key.visible = fl.up.visible = false;
    const et = table(world, -2.2, -0.6, { round: true, r: 0.24, h: 0.6, tone: '#4a2a16' });
    if (night) tableLamp(world, -2.2, et.userData.top, -0.6, { lux: 1.4, shade: '#e8dcc0' });
    if (!night) {
      windowLight(world, room.windows[0], { lux: 2.6, shadow: true, up: 0.8, to: [0.2, 0.6, 0.2], color: S.weather === 'snow' ? '#d8e0ec' : '#e8e0d0' });
      windowLight(world, room.windows[1], { lux: 1.6, shadow: false, up: 0.8, color: '#c8d0dc' });
      pointAt(world, '#b8c0cc', [0, 2.2, 2.0], 0.3, 2);
    } else {
      bounce(world, [0.2, 2.3, 0.6], '#ffd0a0', 0.32);
      world.hemi.intensity = 0.2;
    }
    motes(world, [-2, 0.6, -2, 2, 2.3, 1.6], { count: 70, gain: night ? 0.12 : 0.3 });
    roomEnv(world, [0, 1.3, 0.4], night ? 0.35 : 0.45);
    world.shots = cams([
      [[-2.3, 1.5, 2.2], [-2.05, 1.46, 2.0], [0.9, 0.9, -1.2], [1.0, 0.9, -1.3], 42],
      [[2.3, 1.15, -1.3], [2.25, 1.17, -1.05], [-0.8, 0.9, 0.8], [-0.8, 0.88, 0.9], 42],
      [[-0.9, 1.35, 2.15], [-0.75, 1.32, 2.0], [2.4, 0.8, 0.0], [2.4, 0.8, -0.15], 36],
    ]);
    world.grade = { exposure: night ? 1.5 : 1.3 };
    return world;
  };

  /* ---------------------------------------------------------------- an American farmhouse kitchen in snow */
  VENUES.farmUS = (S) => {
    const world = interiorWorld({ fov: 42, fog: '#14161a', fogD: 0.028, hemi: 0.22, sky: '#9aa4b4' });
    const L = 4.8, D = 4.3, Hc = 2.6;
    const bead = tmat(beadboardTex('#8a7a60'), 1, { roughness: 0.6, bump: 0.8 });
    const wp = tmat(wallpaperTex('sprig', '#a89c80', '#6a7a58', '#9a5a4a'), 0.53, { roughness: 0.85, bump: 0.3 });
    const curM = tmat(fabricTex('check', '#8a2a24', '#d8d0bc'), 0.3, { roughness: 1, side: T.DoubleSide });
    const view = ['fields', 'day', { snow: true }];
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 1.0, m: bead }, { y0: 1.0, y1: Hc, m: wp }],
      dadoRail: 1.0,
      ceil: '#8a806c',
      cornice: false,
      floor: tmat(boardsTex('#7a5a3a', 6), 2, { roughness: 0.7, bump: 0.5 }),
      windows: [
        { wall: 'back', x: 0.6, w: 1.05, h: 1.4, sill: 0.85, kind: 'sash', panes: 3, frame: '#e0dcd0', curtains: 'open', curtainMat: curM, view, weather: 'snow', frost: true },
        { wall: 'right', x: -0.5, w: 0.9, h: 1.3, sill: 0.9, kind: 'sash', panes: 3, frame: '#e0dcd0', curtains: 'open', curtainMat: curM, view: ['fields', 'day', { snow: true }], weather: 'snow', frost: true },
      ],
      doors: [{ wall: 'left', x: 1.3, w: 0.85, h: 2.0, open: 0.1, tone: '#6a5236' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // a cast-iron wood stove and its pipe
    const iron = mat({ color: '#1a1a1a', roughness: 0.4, metalness: 0.6 });
    const stove = new T.Group();
    stove.add(boxM(0.75, 0.7, 0.55, iron, 0, 0.45, 0));
    stove.add(boxM(0.82, 0.04, 0.6, iron, 0, 0.82, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) stove.add(boxM(0.05, 0.1, 0.05, iron, sx * 0.32, 0.05, sz * 0.22));
    const pipe = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, Hc - 0.84, 12), iron);
    pipe.position.set(0.1, 0.84 + (Hc - 0.84) / 2, -0.1);
    stove.add(pipe);
    const gl2 = new T.Mesh(new T.PlaneGeometry(0.24, 0.08), new T.MeshBasicMaterial({ color: '#ff8a3a' }));
    gl2.position.set(0, 0.5, 0.281);
    stove.add(gl2);
    place(world, stove, -L / 2 + 0.55, -0.9, Math.PI / 2);
    hearthFire(world, -L / 2 + 0.85, 0.46, -0.9, { w: 0.12, size: 0.05, lux: 0.7, n: 8, glow: 0.6 });
    const kettle = new T.Mesh(lathe([[0, 0], [0.1, 0], [0.12, 0.08], [0.07, 0.16], [0.02, 0.18], [0, 0.18]], 16), mat({ color: '#6a6a66', metalness: 0.8, roughness: 0.35 }));
    kettle.position.set(-L / 2 + 0.55, 0.84, -1.05);
    add(kettle);
    smokeWisp(world, -L / 2 + 0.55, 1.05, -1.05, { count: 16, alpha: 1.5, gain: 1.5, size: 0.12 });
    // dresser shelf with the table radio
    const sb = cabinet(world, L / 2 - 0.25, 0.9, -Math.PI / 2, { w: 1.2, tone: '#6a4a2e' });
    const rs = radioSet('fr', { nat: 'us', wood: '#6a3a1a' });
    place(world, rs, L / 2 - 0.27, 0.9, -Math.PI / 2 - 0.25, sb.userData.top);
    dialLight(world, rs, { power: 0.2 });
    framed(world, textTex('FEBRUARY 1941', { bg: '#d8d0bc', fg: '#2a2a2a', w: 256, h: 340, size: 28, font: '"Source Serif 4", Georgia, serif' }), 0.3, 0.4, L / 2 - 0.02, 1.7, 1.5, -Math.PI / 2, { frame: 0.01 });
    // table with a checked cloth, an oil lamp (unlit), coffee cups
    const tcl = tmat(fabricTex('check', '#2a3a6a', '#d8d0bc'), 0.25, { roughness: 0.9 });
    const tb = table(world, 0.1, 0.3, { round: true, r: 0.55, h: 0.75, cloth: tcl, drop: 0.25, tone: '#6a4a2a' });
    const ol = new T.Mesh(lathe([[0, 0], [0.07, 0], [0.08, 0.06], [0.03, 0.1], [0.02, 0.14], [0.05, 0.2], [0.04, 0.3], [0.02, 0.32], [0, 0.32]], 14), new T.MeshStandardMaterial({ color: '#c8d0c8', roughness: 0.05, transparent: true, opacity: 0.6 }));
    ol.position.set(0.25, tb.userData.top, 0.25);
    add(ol);
    for (let i = 0; i < 3; i++) {
      const cup = new T.Mesh(lathe([[0, 0], [0.035, 0], [0.045, 0.08], [0, 0.01]], 12), mat({ color: '#e0dcd0', roughness: 0.3 }));
      cup.position.set(0.1 + Math.cos(i * 2.1) * 0.35, tb.userData.top, 0.3 + Math.sin(i * 2.1) * 0.35);
      add(cup);
    }
    const rx = L / 2 - 0.3, rz = 0.9;
    // a rocking chair for grandpa
    const rock = new T.Group();
    rock.add(new T.Mesh(chairGeo('spindle', '#5a3a1e'), mat({ vertexColors: true, roughness: 0.6 })));
    for (const sx of [-1, 1]) {
      const rk = new T.Mesh(new T.TorusGeometry(0.9, 0.018, 5, 20, 0.7), mat({ color: '#5a3a1e', roughness: 0.6 }));
      rk.rotation.set(0, Math.PI / 2, 0);
      rk.position.set(sx * 0.2, 0.9 - 0.02, 0);
      rk.rotation.z = 0;
      rk.rotateX(Math.PI / 2 + Math.PI - 0.35);
      rock.add(rk);
    }
    const F = S.family || [{ role: 'grandad', custom: 'sitback' }, { role: 'father', custom: 'fold', pal: Object.assign(pal('work', 5), { tunic: '#3a4a64', trousers: '#34405a' }) }, { role: 'mother', custom: 'sithands' }, { role: 'son', custom: 'lean' }];
    const slots = [
      { x: -1.2, z: 0.9 },
      { x: 0.9, z: -1.2 },
      { x: -0.35, z: 0.75, chair: 'spindle' },
      { x: 0.6, z: 0.85, chair: 'spindle' },
    ];
    place(world, rock, -1.2 - Math.sin(headTo(-1.2, 0.9, rx, rz)) * 0.08, 0.9 - Math.cos(headTo(-1.2, 0.9, rx, rz)) * 0.08, headTo(-1.2, 0.9, rx, rz));
    seatFamily(world, S, F, slots, rx, rz, '#5a3a1e');
    // light: the snow-bright windows
    windowLight(world, room.windows[0], { lux: 2.5, shadow: true, up: 0.7, to: [0, 0.6, 0.4], color: '#dce4ee' });
    windowLight(world, room.windows[1], { lux: 1.7, shadow: false, up: 0.6, color: '#d0d8e4' });
    windowShaft(world, room.windows[0], new T.Vector3(0.1, -0.4, 1), { amt: 0.03, color: '#d0dae8' });
    pointAt(world, '#c0c8d4', [0, 2.2, 1.8], 0.4, 2);
    motes(world, [-1.6, 0.6, -1.6, 1.6, 2.2, 1.6], { count: 60, gain: 0.3 });
    roomEnv(world, [0, 1.3, 0.3], 0.5);
    world.shots = cams([
      [[-1.9, 1.5, 1.95], [-1.7, 1.46, 1.75], [0.9, 0.95, -0.9], [1.0, 0.95, -1.0], 44],
      [[1.9, 1.2, -1.2], [1.8, 1.2, -1.0], [-1.0, 0.9, 0.8], [-1.0, 0.9, 0.9], 42],
      [[-1.0, 1.35, 2.0], [-0.85, 1.33, 1.85], [2.2, 0.95, 0.8], [2.2, 0.95, 0.7], 38],
    ]);
    world.grade = { exposure: 1.25 };
    return world;
  };

  /* ---------------------------------------------------------------- an American kitchen */
  VENUES.kitchenUS = (S) => {
    const night = S.time !== 'day';
    const world = interiorWorld({ fov: 42, fog: night ? '#0a0806' : '#16181c', fogD: 0.028, hemi: night ? 0.05 : 0.22 });
    const L = 4.4, D = 3.9, Hc = 2.6;
    const paint = tmat(plasterTex(S.wall || '#c8c0a4', 1), 2, { roughness: 0.6 });
    const tile = tmat(glazedTex('#e0dccc', '#8a8678', 'metro'), 0.6, { roughness: 0.15, bump: 0.3 });
    const curM = tmat(fabricTex('check', S.curtain || '#8a2a24', '#e0d8c4'), 0.25, { roughness: 1, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: paint }],
      ceil: '#c0b8a4',
      skirtCol: '#2a2a2a',
      floor: tmat(linoTex('#1e1e22', '#d8d2c4'), 0.6, { roughness: 0.35 }),
      windows: [{ wall: 'back', x: 0.3, w: 1.1, h: 1.1, sill: 1.05, kind: 'sash', panes: 2, frame: '#f0ece0', curtains: 'open', curtainMat: curM, nets: false, view: [night ? 'suburb' : 'garden', night ? 'night' : 'day', { sun: !night, lit: 0.5 }], night, flag: S.service }],
      doors: [{ wall: 'left', x: 1.1, w: 0.8, h: 2.0, open: 0.3, tone: '#e0dccc' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // counters and cabinets along the back wall, a tiled splash, the sink under the window
    const enamel = mat({ color: '#cfcabe', roughness: 0.35 });
    const top = mat({ color: '#2a3a3a', roughness: 0.3 });
    add(boxM(L - 0.4, 0.88, 0.6, enamel, 0, 0.44, -D / 2 + 0.3));
    add(boxM(L - 0.38, 0.04, 0.64, top, 0, 0.9, -D / 2 + 0.32));
    for (let i = 0; i < 6; i++) add(boxM(0.02, 0.7, 0.01, mat({ color: '#b8b4a8' }), -L / 2 + 0.2 + i * ((L - 0.4) / 6), 0.45, -D / 2 + 0.605, false));
    add(boxM(L - 0.4, 0.5, 0.01, tile, 0, 1.17, -D / 2 + 0.005, false));
    const sink = boxM(0.7, 0.12, 0.45, mat({ color: '#f0ece4', roughness: 0.15 }), 0.3, 0.87, -D / 2 + 0.3);
    add(sink);
    add(boxM(1.2, 0.7, 0.35, enamel, -1.3, 1.95, -D / 2 + 0.18));
    // the refrigerator and the stove
    const fr = new T.Group();
    fr.add(rboxM(0.72, 1.55, 0.7, 0.08, enamel, 0, 0.85, 0));
    fr.add(boxM(0.04, 0.3, 0.05, mat({ color: '#c8c8c8', metalness: 0.9, roughness: 0.2 }), 0.28, 1.2, 0.37, false));
    place(world, fr, L / 2 - 0.42, -0.9, -Math.PI / 2);
    const rs = radioSet('table_us', { nat: 'us', col: S.radioCol || '#6a2a1a' });
    place(world, rs, L / 2 - 0.45, -0.9, -Math.PI / 2 + 0.3, 1.63);
    dialLight(world, rs, { power: 0.35 });
    const stv = new T.Group();
    stv.add(boxM(0.9, 0.9, 0.62, enamel, 0, 0.45, 0));
    for (const x of [-0.22, 0.22]) for (const z of [-0.14, 0.14]) {
      const b = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.015, 16), mat({ color: '#1a1a1a' }));
      b.position.set(x, 0.91, z);
      stv.add(b);
    }
    place(world, stv, -L / 2 + 0.35, 0.5, Math.PI / 2);
    // dinette: a table and chrome chairs
    const dt = table(world, 0.0, 0.45, { w: 1.1, d: 0.75, h: 0.76, wood: mat({ color: S.tableCol || '#c8c0a8', roughness: 0.3 }), tone: '#c8c0a8' });
    const tt = dt.userData.top;
    for (let i = 0; i < 3; i++) {
      const cup = new T.Mesh(lathe([[0, 0], [0.035, 0], [0.045, 0.08], [0, 0.01]], 12), mat({ color: '#e8e0d0', roughness: 0.3 }));
      cup.position.set(-0.3 + i * 0.3, tt, 0.45 + (i % 2 ? 0.2 : -0.2));
      add(cup);
    }
    if (S.paper) {
      const np = new T.Mesh(new T.PlaneGeometry(0.4, 0.56), new T.MeshStandardMaterial({ map: paperTex(1).map, roughness: 0.9 }));
      np.rotation.x = -Math.PI / 2;
      np.rotation.z = -0.4;
      np.position.set(0.15, tt + 0.002, 0.4);
      add(np);
    }
    const rx = L / 2 - 0.45, rz = -0.9;
    const F = S.family || [{ role: 'father', custom: 'lean', pal: pal('shirt', 3) }, { role: 'grandad', custom: 'lean', pal: pal('shirt', 8, { old: true }) }, { role: 'mother', custom: 'fold' }, { role: 'son', custom: 'rest' }];
    const slots = [
      { x: -0.35, z: 0.95, chair: 'ladder' },
      { x: 0.35, z: 0.95, chair: 'ladder' },
      { x: 1.2, z: 0.5 },
      { x: -0.9, z: -0.5 },
      { x: -0.45, z: -0.05, chair: 'ladder' },
    ];
    seatFamily(world, S, F, slots, rx, rz, '#8a8a8a');
    if (night) {
      pendant(world, 0.0, Hc, 0.45, { drop: 0.55, lux: 1.6, shadow: true, col: '#f0e8d8', angle: 1.3 });
      pointAt(world, '#ffe0b0', [0.3, 2.2, -D / 2 + 0.5], 0.3, 1);
      bounce(world, [0, 2.3, 0.5], '#ffe0b8', 0.22);
    } else {
      pendant(world, 0.0, Hc, 0.45, { drop: 0.55, on: false });
      const win = room.windows[0];
      const sun = windowLight(world, win, { lux: 3.3, shadow: true, up: 1.4, to: [-0.3, 0.3, 1.0], color: '#fff0d8', angle: 0.5 });
      void sun;
      windowShaft(world, win, new T.Vector3(-0.2, -0.55, 1), { amt: 0.06, color: '#ffe8c8' });
      pointAt(world, '#d8d0c0', [0, 2.2, 1.6], 0.5, 2);
    }
    motes(world, [-1.5, 0.6, -1.5, 1.5, 2.2, 1.4], { count: 90, gain: night ? 0.12 : 0.45 });
    roomEnv(world, [0, 1.3, 0.4], night ? 0.35 : 0.5);
    world.shots = cams([
      [[-1.6, 1.5, 1.75], [-1.4, 1.46, 1.55], [0.9, 0.95, -1.1], [1.0, 0.95, -1.2], 44],
      [[1.6, 1.3, -0.25], [1.55, 1.3, -0.05], [-0.8, 0.95, 0.9], [-0.8, 0.95, 1.0], 42],
      [[0.2, 1.75, 1.8], [0.1, 1.7, 1.65], [1.4, 0.9, -1.0], [1.5, 0.9, -1.1], 40],
    ]);
    world.grade = { exposure: night ? 1.25 : 1.2 };
    return world;
  };

  /* ---------------------------------------------------------------- a city apartment at night */
  VENUES.apartmentUS = (S) => {
    const world = interiorWorld({ fov: 42, fog: '#0a0806', fogD: 0.028, hemi: 0.05 });
    const L = 5.0, D = 4.4, Hc = 2.8;
    const wp = tmat(wallpaperTex(S.paper || 'deco', S.paperBg || '#7a7a6a', S.paperFg || '#5a5a4a', S.paperAcc), 0.53, { roughness: 0.85, bump: 0.3 });
    const curM = tmat(fabricTex('velvet', S.curtainCol || '#3a4a3a'), 0.4, { roughness: 0.95, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: wp }],
      ceil: '#a8a090',
      skirtCol: '#2a1c12',
      floor: tmat(boardsTex('#5a3a22', 12), 2, { roughness: 0.4, bump: 0.3 }),
      windows: [{ wall: 'back', x: 0.2, w: 1.8, h: 1.75, sill: 0.7, kind: 'sash', panes: 2, frame: '#d8d4c8', curtains: 'open', curtainMat: curM, blind: 'venetian', blindDown: 0.3, view: ['city', 'night', { lit: 0.75, glow: '#2a2a3a', lamp: true, lampX: 0.62 }], night: true, viewDist: 10, streetBelow: 4.5, outDim: '#d0d4e0' }],
      doors: [{ wall: 'left', x: 1.2, w: 0.85, h: 2.1, open: 0.2, tone: '#4a3020' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // radiator under the window
    const rad = new T.Group();
    for (let i = 0; i < 14; i++) rad.add(rboxM(0.06, 0.6, 0.18, 0.02, mat({ color: '#8a8478', roughness: 0.5, metalness: 0.3 }), -0.5 + i * 0.075, 0.38, 0));
    place(world, rad, 0.2, -D / 2 + 0.16, 0);
    // a neon glow from the street below
    pointAt(world, S.neon || '#ff5a4a', [0.2, 0.6, -D / 2 - 1.5], 0.25, 2);
    const rs = radioSet(S.radio || 'console', { nat: 'us', wood: '#4a2a14' });
    const radX = L / 2 - 0.25, radZ = 0.0;
    place(world, rs, radX, radZ, -Math.PI / 2 + 0.1);
    dialLight(world, rs, { power: 0.45 });
    const fab = tmat(fabricTex('velvet', S.fabCol || '#5a4a3a'), 0.3, { roughness: 0.9 });
    const sofa = settee(fab, 1.9);
    place(world, sofa, -1.3, 0.9, headTo(-1.3, 0.9, radX, radZ));
    const ct = table(world, 0.0, 0.5, { w: 1.0, d: 0.55, h: 0.45, tone: '#3a2212' });
    if (S.election) {
      for (let i = 0; i < 3; i++) {
        const np = new T.Mesh(new T.PlaneGeometry(0.4, 0.56), new T.MeshStandardMaterial({ map: paperTex(i).map, roughness: 0.9 }));
        np.rotation.x = -Math.PI / 2;
        np.rotation.z = (hh(i) - 0.5) * 1.2;
        np.position.set(-0.25 + i * 0.25, ct.userData.top + 0.002 + i * 0.001, 0.5);
        add(np);
      }
      const pot = new T.Mesh(lathe([[0, 0], [0.07, 0], [0.08, 0.1], [0.06, 0.2], [0.03, 0.24], [0, 0.25]], 14), mat({ color: '#b8b8b4', metalness: 0.9, roughness: 0.25 }));
      pot.position.set(0.35, ct.userData.top, 0.45);
      add(pot);
    }
    const rx = radX - 0.3, rz = radZ;
    const F = S.family || [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'sithands' }];
    const slots = [
      { x: -0.2, z: -0.7, chair: ['club', fab] },
      { x: -1.45, z: 0.75 },
      // (out of the standard lamp's beam: standing in it at arm's length, a dark suit lit from
      // behind by a bare bulb reads as bare skin)
      { x: 1.2, z: 0.35 },
      { x: -1.0, z: -1.2 },
      { x: 0.9, z: -1.3 },
      { x: -2.0, z: 0.1 },
    ];
    seatFamily(world, S, F, slots, rx, rz, '#3a2414');
    if (!F.some((q, i) => (q.slot == null ? i : q.slot) === 0)) seated(world, fab, 'club', -0.2, -0.7, rx, rz);
    standardLamp(world, 1.95, 1.7, { lux: 2.4, shadow: true, aim: [-1.0, -0.9], shade: '#e0d0b0' });
    const et = table(world, -2.25, 0.2, { round: true, r: 0.22, h: 0.6, tone: '#3a2212' });
    tableLamp(world, -2.25, et.userData.top, 0.2, { lux: 1.2, shade: '#d8c8a8' });
    framed(world, paintingTex('landscape', 11), 0.9, 0.6, -L / 2 + 0.03, 1.7, -0.6, Math.PI / 2, { frame: 0.04 });
    windowLight(world, room.windows[0], { lux: 0.45, color: '#8a9ac0', up: 0.5 });
    bounce(world, [0.3, 2.4, 0.3], '#ffd0a0', 0.3);
    world.hemi.intensity = 0.2;
    roomEnv(world, [0, 1.3, 0.3], 0.4);
    world.shots = cams([
      [[-2.1, 1.5, 2.0], [-1.85, 1.46, 1.8], [1.0, 0.95, -1.3], [1.1, 0.95, -1.4], 42],
      [[2.1, 1.2, -1.3], [2.05, 1.22, -1.05], [-0.9, 0.9, 0.7], [-0.9, 0.88, 0.8], 42],
      [[-0.7, 1.35, 2.0], [-0.55, 1.33, 1.85], [2.3, 0.85, 0.0], [2.3, 0.85, -0.15], 36],
    ]);
    world.grade = { exposure: 1.5 };
    return world;
  };

  /* ---------------------------------------------------------------- a German flat, blacked out */
  VENUES.flatDE = (S) => {
    const world = interiorWorld({ fov: 42, fog: '#0a0806', fogD: 0.035, hemi: 0.04 });
    const L = 4.6, D = 4.3, Hc = 3.0;
    const wp = tmat(wallpaperTex(S.paper || 'trellis', S.paperBg || '#6a6250', S.paperFg || '#4a4234', S.paperAcc || '#5a4a3a'), 0.53, { roughness: 0.85, bump: 0.3 });
    const frieze = tmat(plasterTex('#8a8270', 2), 2, { roughness: 0.95 });
    const curM = tmat(fabricTex('velvet', '#3a3024'), 0.4, { roughness: 0.95, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 2.3, m: wp }, { y0: 2.3, y1: Hc, m: frieze }],
      rail: 2.3,
      ceil: '#8a8270',
      floor: tmat(boardsTex('#4a3422', 9), 2, { roughness: 0.5, bump: 0.4 }),
      windows: [{ wall: 'back', x: 0.6, w: 1.2, h: 1.9, sill: 0.8, kind: 'casement', transoms: 3, frame: '#d0cabc', curtains: 'open', curtainMat: curM, blind: 'blackout', view: ['berlin', 'night', { snow: S.weather === 'snow' }], night: true }],
      doors: [{ wall: 'left', x: 1.3, w: 0.9, h: 2.2, open: S.door || 0.15, tone: '#4a3020', hallLight: S.hall ? '#ffc890' : null }],
    };
    buildRoom(world, R);
    const add = (m) => (world.scene.add(m), m);
    const ofen = kachelofen({ col: S.ofen || '#56604a', lit: !S.cold });
    place(world, ofen, -L / 2 + 0.5, -D / 2 + 0.45, Math.PI / 4);
    // the sideboard with the Volksempfänger; photographs
    const sb = cabinet(world, L / 2 - 0.25, 0.1, -Math.PI / 2, { w: 1.4, tone: '#3a2818' });
    const rs = radioSet('ve301', { nat: 'de' });
    place(world, rs, L / 2 - 0.28, 0.1, -Math.PI / 2 + 0.3, sb.userData.top);
    dialLight(world, rs, { power: 0.45 });
    if (S.mourning) {
      // the son at the front: a framed photograph with a black ribbon across the corner, a candle
      const ph = framed(world, paintingTex('photo', 2), 0.2, 0.26, 0, 0, 0, 0, { frame: 0.02, glass: true });
      ph.position.set(L / 2 - 0.3, sb.userData.top + 0.16, 0.55);
      ph.rotation.set(-0.12, -Math.PI / 2 + 0.35, 0);
      const rib = boxM(0.04, 0.2, 0.004, mat({ color: '#0a0a0a', roughness: 0.8 }), 0.06, 0.08, 0.012, false);
      rib.rotation.z = -0.78;
      ph.add(rib);
      candles(world, [{ x: L / 2 - 0.3, y: sb.userData.top, z: 0.85, h: 0.16 }], { lights: 1, lux: 0.45 });
    }
    framed(world, paintingTex('landscape', 8), 0.8, 0.55, L / 2 - 0.02, 1.8, 0.1, -Math.PI / 2, { frame: 0.05 });
    framed(world, paintingTex('portrait', 7), 0.4, 0.5, -L / 2 + 0.02, 1.75, 0.6, Math.PI / 2, { frame: 0.05 });
    // the table with a crocheted cloth
    const tcl = tmat(linenTex(), 0.6, { roughness: 0.95, color: '#6e6a62' });
    const tb = table(world, -0.3, 0.3, { round: true, r: 0.55, h: 0.75, cloth: tcl, drop: 0.3, tone: '#3a2818' });
    const top = tb.userData.top;
    if (S.cold) {
      // no electricity: candles, coats, packed suitcases by the door
      candles(world, [{ x: -0.3, y: top, z: 0.3, h: 0.18 }, { x: -0.05, y: top, z: 0.45, h: 0.12 }, { x: -0.55, y: top, z: 0.1, h: 0.08 }], { lights: 2, lux: 1.6 });
      const leather = mat({ color: '#4a3020', roughness: 0.6 });
      for (let i = 0; i < 3; i++) {
        const sc = rboxM(0.62 - i * 0.08, 0.4 - i * 0.05, 0.2, 0.02, leather, -1.6 + i * 0.1, 0.2 - i * 0.02 + (i === 2 ? 0.37 : 0), 1.7 - i * 0.5 + (i === 2 ? 0.5 : 0));
        sc.rotation.y = 0.2 * i;
        add(sc);
      }
      const bundle = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), mat({ color: '#5a4a3a', roughness: 1 }));
      bundle.scale.set(1.2, 0.8, 1);
      bundle.position.set(-1.1, 0.18, 1.9);
      add(bundle);
    }
    const rx = L / 2 - 0.3, rz = 0.1;
    const F = S.family || [{ role: 'mother', custom: 'sithands' }, { role: 'grandad', custom: 'lean' }, { role: 'girl', custom: 'clasp' }];
    const fab = tmat(fabricTex('velvet', '#4a3a2a'), 0.3, { roughness: 0.9 });
    const slots = [
      { x: -0.75, z: 0.8, chair: 'bentwood' },
      { x: 0.2, z: 0.85, chair: 'bentwood' },
      { x: 0.8, z: -1.0 },
      { x: -0.9, z: -0.45, chair: ['wing', fab] },
      { x: 1.0, z: 1.4 },
      { x: -1.4, z: 0.9 },
    ];
    seatFamily(world, S, F, slots, rx, rz, '#3a2416');
    // light: one weak bulb in a fringed shade (or candles only)
    if (!S.cold) {
      pendant(world, -0.3, Hc, 0.3, { drop: 0.9, lux: S.dim || 1.8, shadow: true, col: '#d8b888', angle: 1.25 });
      bounce(world, [0, 2.6, 0.2], '#ffcf98', 0.35);
    } else {
      pendant(world, -0.3, Hc, 0.3, { drop: 0.9, on: false });
      candles(world, [{ x: L / 2 - 0.3, y: 0.89, z: -0.45, h: 0.14 }, { x: L / 2 - 0.3, y: 0.89, z: 0.65, h: 0.1 }], { lights: 1, lux: 0.9 });
      bounce(world, [-0.3, 2.2, 0.3], '#ffb880', 0.2);
    }
    // the stove's warmth, and the hall beyond the door
    pointAt(world, '#ff9a50', [-L / 2 + 0.95, 0.5, -D / 2 + 0.95], S.cold ? 0.05 : 0.45, 1);
    if (S.hall) spotAt(world, '#ffd8a8', [-L / 2 - 1.2, 2.0, 1.3], [0.5, 0.3, 0.6], 0.9, { angle: 0.6, pen: 0.8 });
    world.hemi.intensity = 0.2;
    roomEnv(world, [0, 1.3, 0.3], 0.35);
    world.shots = cams([
      [[-1.3, 1.55, 2.05], [-1.1, 1.5, 1.85], [1.2, 0.95, -1.0], [1.3, 0.95, -1.1], 44],
      [[1.9, 1.2, -1.2], [1.85, 1.22, -0.95], [-0.8, 0.95, 0.7], [-0.8, 0.93, 0.8], 42],
      [[0.2, 1.45, 1.95], [0.3, 1.42, 1.8], [2.2, 1.0, 0.1], [2.2, 1.0, 0.0], 36],
    ]);
    world.grade = { exposure: S.cold ? 1.85 : 1.7, sat: 0.5 };
    return world;
  };

  /* ------------------------------------------------------------------ vaults (tunnels, cellars) */
  // an arched vault along z, seen from inside: walls to `spring`, then a semicircle; metre UVs
  function vaultGeo(hw, spring, len, o = {}) {
    const prof = [];
    const n = o.seg || 24;
    prof.push([-hw, 0]);
    prof.push([-hw, spring]);
    for (let i = 1; i < n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      prof.push([Math.cos(a) * hw, spring + Math.sin(a) * hw * (o.flat || 1)]);
    }
    prof.push([hw, spring]);
    prof.push([hw, 0]);
    const arc = [0];
    for (let i = 1; i < prof.length; i++) arc.push(arc[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const zs = Math.max(2, Math.round(len / 2));
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= zs; j++) {
      const z = -len / 2 + (j / zs) * len;
      for (let i = 0; i < prof.length; i++) {
        pos.push(prof[i][0], prof[i][1], z);
        uv.push(arc[i], z);
      }
    }
    const np = prof.length;
    for (let j = 0; j < zs; j++)
      for (let i = 0; i < np - 1; i++) {
        const a = j * np + i, b = a + 1, c = a + np, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // broken masonry in mounds: [{x, z, r, h, n}]
  function rubbleHeaps(world, list, o = {}) {
    const n = list.reduce((a, q) => a + (q.n || Math.round(q.r * q.r * 40)), 0);
    const im = new T.InstancedMesh(new T.DodecahedronGeometry(0.12, 0), mat({ color: '#ffffff', roughness: 1, flatShading: true }), n);
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3();
    const col = new T.Color();
    let k = 0;
    list.forEach((md, j) => {
      const cnt = md.n || Math.round(md.r * md.r * 40);
      for (let i = 0; i < cnt; i++) {
        const a = hh(j * 91 + i * 1.7) * TAU, rr = Math.sqrt(hh(j * 37 + i * 2.3)) * md.r;
        const hgt = md.h * Math.pow(1 - rr / md.r, 1.3);
        const s = 0.5 + hh(i * 3.1 + j) * 1.6;
        e.set(hh(i) * 3, hh(i * 2) * 3, hh(i * 3) * 3);
        q4.setFromEuler(e);
        v.set(md.x + Math.cos(a) * rr, hgt * hh(i * 5.3 + j) + 0.03, md.z + Math.sin(a) * rr);
        sc.set(s * (0.8 + hh(i * 7) * 0.9), s * 0.6, s);
        m4.compose(v, q4, sc);
        im.setMatrixAt(k, m4);
        const tt = hh(i * 11 + j);
        col.set(o.cols ? pick(o.cols, tt) : tt < 0.3 ? '#6a4434' : tt < 0.55 ? '#8a8278' : tt < 0.8 ? '#5a544c' : '#3a3632');
        im.setColorAt(k, col);
        k++;
      }
    });
    im.count = k;
    im.castShadow = im.receiveShadow = true;
    world.scene.add(im);
    return im;
  }
  POSES.lie = (P, t) => {
    P.B.root.rotation.x = -Math.PI / 2;
    rotX(P, 'head', -0.25 + 0.05 * Math.sin(t * 0.3 + P.phase * 7), 0.3 * Math.sin(P.phase * 9));
    limbs(P, { uaL: [0.3, -0.2, -1], faL: [-0.2, 0.3, -1], uaR: [-0.3, -0.2, -1], faR: [0.35, 0.6, -0.4] });
  };
  POSES.huddle = (P, t) => {
    // sitting on a crate, hunched against the cold, arms wrapped round
    P.B.root.position.y -= 0.47;
    rotX(P, 'spine', 0.4);
    rotX(P, 'chest', 0.15);
    rotX(P, 'head', -0.1 + 0.04 * Math.sin(t * 0.4 + P.phase * 7), 0.15 * Math.sin(t * 0.2 + P.phase * 9));
    limbs(P, { thL: [0.18, 0.05, 1], thR: [-0.18, 0.05, 1], shL: [0.05, -1, 0.15], shR: [-0.05, -1, 0.15], uaL: [0.2, -0.8, 0.55], faL: [-1, 0.1, 0.25], uaR: [-0.2, -0.8, 0.55], faR: [1, 0.15, 0.25] });
  };
  POSES.phones = (P, t) => {
    // seated at a set, both hands to the headphones
    P.B.root.position.y -= 0.43;
    rotX(P, 'spine', 0.25);
    rotX(P, 'head', 0.15);
    limbs(P, { thL: [0.1, -0.05, 1], thR: [-0.1, -0.05, 1], shL: [0.02, -1, 0.05], shR: [-0.02, -1, 0.05], uaL: [0.5, -0.6, 0.3], faL: [-0.3, 1, -0.1], uaR: [-0.5, -0.6, 0.3], faR: [0.3, 1, -0.1] });
  };

  /* ---------------------------------------------------------------- Corregidor: Malinta Tunnel, the Voice of Freedom */
  VENUES.tunnel = (S) => {
    const world = interiorWorld({ fov: 44, fog: '#14100c', fogD: 0.045, hemi: 0.05, far: 200 });
    const add = (m) => (world.scene.add(m), m);
    const hw = 3.4, spring = 2.3, len = 60;
    const conc = tmat(concreteTex('#8a8474'), 3, { roughness: 0.95 });
    const vault = add(new T.Mesh(vaultGeo(hw, spring, len), conc));
    vault.receiveShadow = true;
    const floor = add(new T.Mesh(new T.PlaneGeometry(hw * 2, len), tmat(concreteTex('#5a5448'), 3, { roughness: 0.9 })));
    floor.rotation.x = -Math.PI / 2;
    {
      const uv = floor.geometry.attributes.uv, p = floor.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    }
    floor.receiveShadow = true;
    // the trolley line down the middle
    const rm = mat({ color: '#6a6660', roughness: 0.4, metalness: 0.8 });
    for (const x of [-0.45, 0.45]) add(boxM(0.06, 0.06, len, rm, 0.9 + x, 0.03, 0, false));
    const sl = new T.InstancedMesh(new T.BoxGeometry(1.3, 0.05, 0.16), mat({ color: '#3a2a1a', roughness: 1 }), 80);
    for (let i = 0; i < 80; i++) sl.setMatrixAt(i, new T.Matrix4().makeTranslation(0.9, 0.02, -len / 2 + i * 0.75));
    add(sl);
    // lateral openings: dark arched mouths along both walls
    const dark = new T.MeshBasicMaterial({ color: '#070605' });
    for (let k = 0; k < 6; k++)
      for (const sx of [-1, 1]) {
        const z = -24 + k * 9 + (sx > 0 ? 4 : 0);
        const m = add(new T.Mesh(new T.PlaneGeometry(2.6, 2.5), dark));
        m.position.set(sx * (hw - 0.01), 1.25, z);
        m.rotation.y = -sx * Math.PI / 2;
      }
    // cables and conduit along the crown, bulbs every few metres
    add(boxM(0.04, 0.04, len, mat({ color: '#1a1a1a' }), 0.3, spring + hw - 0.1, 0, false));
    add(boxM(0.1, 0.1, len, mat({ color: '#4a4a44', metalness: 0.4, roughness: 0.6 }), -2.6, 3.4, 0, false));
    const bulbs = [];
    for (let z = -26; z < 26; z += 4.5) bulbs.push({ x: 0.3, y: spring + hw - 0.45, z, s: 0.5, c: [1.1, 0.85, 0.55], a: 0.55 });
    glows(world, bulbs);
    const bm = new T.InstancedMesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: '#fff0d0' }), bulbs.length);
    bulbs.forEach((b, i) => bm.setMatrixAt(i, new T.Matrix4().makeTranslation(b.x, b.y, b.z)));
    add(bm);
    const shake = (t) => {
      // shell hits overhead: the tunnel shivers, the lights dip, dust falls
      let s = 0;
      for (const at of [2.2, 6.9, 11.5]) {
        const a = t - at;
        if (a > 0 && a < 1.2) s = Math.max(s, (1 - a / 1.2) ** 2);
      }
      return s;
    };
    const pl = [];
    world.hemi.intensity = 0.16;
    for (const z of [-16, -8, -1, 6, 13]) {
      const L = pointAt(world, '#ffd8a0', [0.3, spring + hw - 0.6, z], 1.6, 3);
      pl.push([L, L.intensity]);
    }
    world.on((t) => {
      const s = shake(t);
      for (const [L, b] of pl) L.intensity = b * (1 - 0.5 * s * (0.5 + 0.5 * Math.sin(t * 40)));
    });
    // supplies along the walls: crates, sacks, stretchers, cots
    const R0 = W3.rng(S.seed || 3);
    for (let k = 0; k < 16; k++) {
      const sx = k % 2 ? 1 : -1;
      const z = -20 + k * 2.6 + R0() * 0.8;
      if (z > -3.5 && z < 3 && sx < 0) continue;
      const hgt = 0.4 + R0() * 0.5;
      crate(world, sx * (hw - 0.55), 0, z, 0.7 + R0() * 0.3, hgt, 0.6, R0() * 0.3, { tone: '#7a6a4a', text: R0() < 0.4 ? 'U.S. ARMY' : null });
      if (R0() < 0.5) crate(world, sx * (hw - 0.55), hgt, z + 0.1, 0.5, 0.35, 0.45, R0(), { tone: '#6a5a3a' });
    }
    for (let k = 0; k < 4; k++) bunk(world, 2.6, 6 + k * 2.2, 0, { blanket: '#6a6a5a' });
    // the broadcast table in a bay on the left: microphone, transmitter rack, a lamp
    const tb = table(world, -2.2, -0.2, { w: 1.4, d: 0.75, h: 0.76, tone: '#5a4a32' });
    const top = tb.userData.top;
    const mic = new T.Group();
    mic.add(new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.03, 16), mat({ color: '#2a2a2a', metalness: 0.7, roughness: 0.3 })));
    mic.add(boxM(0.015, 0.3, 0.015, mat({ color: '#8a8a88', metalness: 0.9, roughness: 0.25 }), 0, 0.16, 0, false));
    const head = rboxM(0.09, 0.2, 0.06, 0.02, mat({ color: '#6a6a66', metalness: 0.8, roughness: 0.35 }), 0, 0.38, 0);
    mic.add(head);
    place(world, mic, -2.0, -0.05, 0.9, top);
    const rack = new T.Group();
    rack.add(boxM(0.6, 1.6, 0.45, mat({ color: '#3a3e3a', roughness: 0.6, metalness: 0.3 }), 0, 0.8, 0));
    for (let i = 0; i < 6; i++) {
      const d = new T.Mesh(new T.CircleGeometry(0.035, 16), new T.MeshStandardMaterial({ color: '#d8c8a0', emissive: '#ffb050', emissiveIntensity: 0.6 }));
      d.position.set(-0.15 + (i % 3) * 0.15, 0.9 + Math.floor(i / 3) * 0.3, 0.23);
      rack.add(d);
    }
    place(world, rack, -3.0, -1.3, Math.PI / 2);
    glows(world, [{ x: -2.75, y: 1.0, z: -1.3, s: 0.35, c: [1, 0.6, 0.25], a: 0.4 }]);
    tableLamp(world, -2.6, top, -0.45, { lux: 2.0, shadow: true, shade: '#3a4a3a', glow: 0.3 });
    // Norman Reyes at the microphone; soldiers crowding round, others along the tunnel
    const castL = [{ id: 'norman_reyes', x: -2.05, z: 0.45, heading: Math.PI - 0.5, pose: 'sit', speakPose: 'sit_talk' }];
    const c0 = new T.Mesh(chairGeo('ladder', '#4a3a2a'), mat({ vertexColors: true, roughness: 0.6 }));
    place(world, c0, -2.0, 0.53, Math.PI - 0.5);
    household(world, castL, S);
    // olive drab, not tan: under the warm bulbs a light khaki reads as bare skin
    const us = W3.ARMY.us, uniform = (r, o = {}) => Object.assign({ tunic: pick(['#46462e', '#4c4a30', '#42422c'], hh(r * 7)), trousers: '#3a3826', boots: '#1e160e', skin: pick(['#c49a80', '#a8795a', '#9a6a4a', '#b88a6c'], r), hair: '#15110d', belt: '#2a2618', collarShirt: true, shirt: '#50503a', tie: false }, o);
    void us;
    const people = [];
    const spots = [
      [-1.2, 0.9, 'fold'], [-0.5, 0.4, 'pockets'], [-1.4, -0.6, 'chin'], [-0.3, -0.9, 'rest'], [-0.9, 1.6, 'clasp'], [0.1, 1.2, 'fold'],
    ];
    spots.forEach(([x, z, pose], i) => people.push({ x, z, heading: headTo(x, z, -2.2, -0.1), pal: uniform(hh(i * 3.1), i % 3 ? {} : { tunic: '#524e34' }), pose, hat: i % 2 ? 'helmet_uk' : 'sidecap', hatCol: i % 2 ? '#4e4e36' : '#44442e' }));
    for (let k = 0; k < 7; k++) people.push({ x: (k % 2 ? 1 : -1) * (hw - 0.6), z: -16 + k * 3.8, y: 0.45, heading: (k % 2 ? -1 : 1) * Math.PI / 2 + (hh(k) - 0.5) * 0.6, pal: uniform(hh(k * 7.7)), pose: 'huddle', hat: k % 3 ? 'helmet_uk' : null, hatCol: '#5a5a3e' });
    for (let k = 0; k < 4; k++) people.push({ x: 2.6, z: 6 + k * 2.2 - 0.1, y: -0.33, heading: Math.PI, pal: uniform(hh(k * 5.3), { tunic: '#6e6a5a' }), pose: 'lie' });
    for (let k = 0; k < 6; k++) people.push({ x: -0.6 + hh(k) * 2.2, z: -12 - k * 2.5, heading: Math.PI * (hh(k * 3) < 0.5 ? 0 : 1) + (hh(k * 2) - 0.5), pal: uniform(hh(k * 9.1)), pose: pick(['stand', 'fold', 'pockets'], hh(k * 4)), hat: 'helmet_uk', hatCol: '#5a5a3e' });
    crowd(world, people);
    // dust sifting down in the lamp light after each hit
    W3.particles(world, {
      count: 240,
      tex: 'puff',
      order: 12,
      fn: (i, t, out) => {
        const s = shake(t - 0.15);
        const x = -2.8 + hh(i * 1.3) * 5.6, z = -8 + hh(i * 2.7) * 14;
        const ph = (hh(i * 3.9) + t * 0.08) % 1;
        out.x = x + Math.sin(t * 0.3 + i) * 0.1;
        out.y = spring + hw - 0.3 - ph * 5.2;
        out.z = z;
        out.w = out.h = 0.05 + hh(i * 5) * 0.12;
        out.r = out.g = out.b = 0.55;
        out.a = (0.03 + 0.2 * s) * (1 - ph);
      },
    });
    motes(world, [-3, 0.5, -10, 3, 5, 6], { count: 200, gain: 0.25 });
    world.shakeFn = shake;
    world.shots = cams([
      [[1.6, 1.7, 7.0], [1.4, 1.65, 6.2], [-1.6, 1.1, -1.0], [-1.7, 1.1, -1.4], 42],
      // from the side: the men round the table in profile, Reyes at the microphone
      [[0.3, 1.42, -2.1], [0.12, 1.4, -1.8], [-1.6, 1.12, 0.45], [-1.7, 1.1, 0.4], 40],
      [[-2.9, 0.75, -5.5], [-2.8, 0.78, -5.0], [0.2, 1.8, 6], [0.2, 1.8, 7], 44],
    ]);
    world.shots.forEach((q) => (q.shake = 0.03));
    world.grade = { exposure: 1.5, sat: 0.5, htint: [0.05, 0.02, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- Stalingrad: a cellar, January 1943 */
  VENUES.cellar = (S) => {
    const world = interiorWorld({ fov: 44, fog: '#0a0908', fogD: 0.05, hemi: 0.04, sky: '#6a7890', far: 80 });
    const add = (m) => (world.scene.add(m), m);
    const hw = 2.6, spring = 1.3, len = 12;
    const brick = tmat(brickTex('#6a4434', '#3a3632', { soot: 0.35, lime: true }), 2, { roughness: 0.95, bump: 1.2 });
    const vault = add(new T.Mesh(vaultGeo(hw, spring, len, { flat: 0.75 }), brick));
    vault.receiveShadow = true;
    const floor = add(new T.Mesh(new T.PlaneGeometry(hw * 2, len), tmat(concreteTex('#3a3630'), 3, { roughness: 1 })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    // end walls: brick, the far one broken open to the night and the snow
    const ew = add(new T.Mesh(new T.PlaneGeometry(hw * 2, spring + hw), brick));
    ew.position.set(0, (spring + hw) / 2, len / 2 - 0.01);
    ew.rotation.y = Math.PI;
    const shape = new T.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, spring + hw);
    shape.lineTo(-hw, spring + hw);
    shape.closePath();
    const hole = new T.Path();
    const hp = [[0.3, 1.2], [0.9, 1.05], [1.5, 1.4], [1.7, 2.1], [1.2, 2.55], [0.5, 2.4], [0.1, 1.9]];
    hole.moveTo(hp[0][0], hp[0][1]);
    for (const p of hp.slice(1)) hole.lineTo(p[0], p[1]);
    hole.closePath();
    shape.holes.push(hole);
    const fw = add(new T.Mesh(new T.ShapeGeometry(shape), brick));
    fw.position.set(0, 0, -len / 2 + 0.01);
    {
      const uv = fw.geometry.attributes.uv, p = fw.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    }
    // beyond the hole: a ruined street under snow, night sky with a burning glow
    const out = add(new T.Mesh(new T.PlaneGeometry(14, 8), new T.MeshBasicMaterial({ map: viewTex('berlin', 'night', { snow: true, glow: '#3a2a2a', blur: 3 }).map, color: '#8a94a8', fog: false })));
    out.position.set(1, 2.2, -len / 2 - 5);
    rubbleHeaps(world, [{ x: 0.9, z: -len / 2 + 0.8, r: 1.3, h: 0.9 }, { x: -1.2, z: -len / 2 + 0.6, r: 1.0, h: 0.5 }, { x: 1.8, z: -len / 2 + 1.6, r: 0.7, h: 0.35 }]);
    // snow blowing in through the hole
    W3.particles(world, {
      count: 220,
      tex: 'spark',
      order: 8,
      fn: (i, t, o) => {
        const ph = (hh(i * 3.3) + t * (0.12 + hh(i * 4.4) * 0.1)) % 1;
        o.x = 0.9 + (hh(i * 1.1) - 0.5) * 2.2 + Math.sin(t + i) * 0.2 - ph * 0.5;
        o.y = 2.5 - ph * 2.5;
        o.z = -len / 2 - 1.5 + ph * 3.2 + hh(i * 2.2) * 0.6;
        o.w = o.h = 0.025 + hh(i * 5) * 0.02;
        o.r = o.g = o.b = 0.75;
        o.a = 0.85 * Math.min(1, (1 - ph) * 3);
      },
    });
    spotAt(world, '#8aa0c8', [1.2, 3.2, -len / 2 - 2.5], [0.2, 0, -len / 2 + 2.5], 2.2, { angle: 0.5, pen: 0.9, shadow: true, near: 1, far: 20 });
    // straw, a stove, crates; the field set on a crate with its operator
    const straw = add(new T.Mesh(new T.PlaneGeometry(1.6, 4.5), mat({ color: '#6a5a3a', roughness: 1 })));
    straw.rotation.x = -Math.PI / 2;
    straw.position.set(1.7, 0.01, 1.0);
    crate(world, -0.5, 0, 0.2, 0.7, 0.5, 0.5, 0.2, { tone: '#5a4a32' });
    const rs = radioSet('field', { nat: 'de', on: true });
    place(world, rs, -0.5, 0.2, 0.3 + Math.PI, 0.5);
    dialLight(world, rs, { power: 0.5 });
    const stove = new T.Mesh(new T.CylinderGeometry(0.22, 0.25, 0.6, 12), mat({ color: '#1a1a1a', roughness: 0.4, metalness: 0.6 }));
    stove.position.set(-1.9, 0.3, 2.6);
    add(stove);
    const pipe = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), mat({ color: '#1a1a1a', roughness: 0.4, metalness: 0.6 }));
    pipe.position.set(-1.9, 1.7, 2.6);
    add(pipe);
    hearthFire(world, -1.9, 0.25, 2.8, { w: 0.12, size: 0.06, lux: 1.8, n: 8, glow: 0.7, lz: 0.2 });
    // candles in tins on the crates
    candles(world, [{ x: -0.2, y: 0.5, z: 0.05, h: 0.05 }, { x: 1.1, y: 0.45, z: 2.9, h: 0.05 }, { x: -1.6, y: 0.62, z: -1.4, h: 0.06 }], { lights: 3, lux: 3.2 });
    bounce(world, [0, 2.2, 0.5], '#ffb070', 0.45);
    world.hemi.intensity = 0.14;
    crate(world, 1.1, 0, 2.9, 0.6, 0.45, 0.5, 0.4, { tone: '#4a3a2a' });
    crate(world, -1.6, 0, -1.4, 0.5, 0.62, 0.45, -0.3, { tone: '#4a3a2a' });
    // the men: greatcoats, helmets, caps, blankets; the wounded on the straw; Paulus in the corner
    const fg = (r, o = {}) => Object.assign({ tunic: pick(['#4c4e44', '#54564a', '#44463c'], r), trousers: '#3e4036', boots: '#15130f', skin: pick(['#b89078', '#a88068', '#c49a80'], hh(r * 3)), hair: '#2a2016', belt: '#241a10', coat: true, stubble: 1 }, o);
    const castL = [{ id: 'paulus', x: -1.7, z: -2.8, heading: 0.6, custom: 'huddle', y: 0.02 }];
    crate(world, -1.75, 0, -2.95, 0.6, 0.45, 0.5, 0.6, { tone: '#3a2e22' });
    household(world, castL, S);
    const men = [
      { x: -0.45, z: 0.9, heading: Math.PI + 0.3, pose: 'phones', y: 0.02 },
      { x: 0.4, z: -0.3, heading: -0.9, pose: 'huddle', y: 0.02 },
      { x: -1.2, z: -0.2, heading: 0.9, pose: 'huddle', y: 0.02 },
      { x: 0.7, z: 0.8, heading: -1.9, pose: 'fold' },
      { x: -1.0, z: 1.4, heading: 2.4, pose: 'clasp' },
      { x: 0.1, z: -1.2, heading: -0.2, pose: 'fold' },
    ];
    men.forEach((q, i) => Object.assign(q, { pal: fg(hh(i * 2.3)), hat: i % 3 === 0 ? 'helmet_de' : i % 3 === 1 ? 'cap' : null, hatCol: i % 3 === 0 ? '#3e4238' : '#4a4c42' }));
    for (const q of men.filter((m) => m.pose === 'huddle')) crate(world, q.x - Math.sin(q.heading) * 0.1, 0, q.z - Math.cos(q.heading) * 0.1, 0.45, 0.42, 0.4, q.heading, { tone: '#4a3a2a' });
    crate(world, -0.45 - 0.1, 0, 0.9 + 0.12, 0.45, 0.42, 0.4, Math.PI, { tone: '#4a3a2a' });
    for (let k = 0; k < 3; k++) men.push({ x: 1.75, z: -0.3 + k * 1.3, y: -0.8, heading: Math.PI / 2 * 0 + Math.PI, pal: fg(hh(k * 5.1), { tunic: '#5a5448' }), pose: 'lie' });
    crowd(world, men);
    // breath in the cold
    W3.particles(world, {
      count: 30,
      tex: 'puff',
      order: 12,
      fn: (i, t, o) => {
        const m = men[i % 6];
        const ph = ((t * 0.35 + hh(i) * 3) % 1);
        const hx = m.x + Math.sin(m.heading) * (0.18 + ph * 0.3), hz = m.z + Math.cos(m.heading) * (0.18 + ph * 0.3);
        o.x = hx;
        o.y = (m.pose === 'huddle' || m.pose === 'phones' ? 1.12 : 1.55) + ph * 0.15;
        o.z = hz;
        o.w = o.h = 0.06 + ph * 0.2;
        o.r = o.g = o.b = 0.7;
        o.a = Math.sin(ph * Math.PI) * 0.06;
      },
    });
    roomEnv(world, [0, 1.2, 0], 0.25);
    world.shots = cams([
      [[1.4, 1.5, 4.8], [1.2, 1.45, 4.3], [-0.6, 0.9, -0.6], [-0.6, 0.9, -0.9], 44],
      [[-0.9, 1.05, -1.6], [-0.8, 1.05, -1.35], [0.3, 0.95, 1.4], [0.3, 0.95, 1.5], 42],
      [[-1.3, 1.35, 3.6], [-1.1, 1.32, 3.3], [0.8, 1.3, -len / 2], [0.8, 1.35, -len / 2], 44],
    ]);
    world.grade = { exposure: 1.6, sat: 0.42, stint: [-0.01, 0.006, 0.03] };
    return world;
  };

  /* ---------------------------------------------------------------- an Italian barracks, 8 September 1943, 19:45 */
  VENUES.barracksIT = (S) => {
    const world = interiorWorld({ fov: 44, fog: '#0c0a08', fogD: 0.03, hemi: 0.08 });
    const L = 7.0, D = 12.0, Hc = 3.6;
    const white = tmat(plasterTex('#c0b8a4', 6), 2, { roughness: 0.95 });
    const dado = mat({ color: '#5a6a58', roughness: 0.5 });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 1.4, m: dado }, { y0: 1.4, y1: Hc, m: white }],
      dadoRail: 1.4,
      ceil: '#a8a090',
      cornice: false,
      skirt: false,
      floor: tmat(tomettesTex(), 0.9, { roughness: 0.7, bump: 0.4 }),
      windows: [-3.5, 0.5, 4.5].map((z) => ({ wall: 'left', x: -z, w: 1.2, h: 2.0, sill: 1.0, kind: 'casement', transoms: 3, frame: '#8a8270', curtains: 'none', view: ['village', 'dusk', { lit: 0.3 }] })),
      doors: [{ wall: 'front', x: 2.0, w: 1.2, h: 2.4, open: 0.4, tone: '#5a4a38' }],
    };
    const room = buildRoom(world, R);
    const add = room.add;
    // iron bunks in two rows
    for (let k = 0; k < 5; k++) {
      bunk(world, L / 2 - 0.55, -4.5 + k * 2.2, 0, { double: true, blanket: '#5a5a48' });
      if (k < 3) bunk(world, -L / 2 + 0.55, 1.2 + k * 2.2, 0, { double: true, blanket: '#5a5a48' });
    }
    // the radio on a table at the far end, the men around it
    const tb = table(world, -1.4, -4.6, { w: 1.3, d: 0.75, h: 0.76, tone: '#5a4a32' });
    const rs = radioSet('fr', { nat: 'it', wood: '#5a3218' });
    place(world, rs, -1.4, -4.7, 0.3, tb.userData.top);
    dialLight(world, rs, { power: 0.5 });
    framed(world, paintingTex('portrait', 12), 0.5, 0.65, -1.4, 2.3, -D / 2 + 0.03, 0, { gilt: true });
    const it = (r, o = {}) => Object.assign({ tunic: pick(['#6a6448', '#72684c', '#5e5a44'], r), trousers: '#5e5840', boots: '#16130e', skin: pick(['#b89078', '#a8795a', '#c49a80'], hh(r * 2)), hair: '#15110d', belt: '#2a2016', collarShirt: true, shirt: '#8a8468', tie: false }, o);
    const shirt = (r) => it(r, { tunic: pick(['#7e7a62', '#8a846a', '#6e6c58'], r), collarShirt: false });
    const rx = -1.4, rz = -4.7;
    const men = [];
    const ring = [[-2.4, -3.8, 'fold'], [-0.5, -3.7, 'hurrah'], [-1.9, -3.2, 'pockets'], [-0.9, -3.0, 'chin'], [-2.8, -4.9, 'clasp'], [0.1, -4.6, 'cheer'], [-1.4, -2.6, 'fold'], [-0.2, -2.5, 'hurrah'], [-2.3, -2.3, 'stand'], [0.6, -3.4, 'rest']];
    ring.forEach(([x, z, pose], i) => men.push({ x, z, heading: headTo(x, z, rx, rz) + (pose === 'hurrah' || pose === 'cheer' ? Math.PI * 0.9 : 0), pal: i % 3 ? it(hh(i * 3.3)) : shirt(hh(i * 3.3)), pose, hat: i % 2 ? 'sidecap' : null, hatCol: '#5e5a44' }));
    men.push({ x: -1.9, z: -5.3, heading: 0.3, pal: it(0.7), pose: 'lean', hat: 'sidecap', hatCol: '#5e5a44' });
    const c0 = new T.Mesh(chairGeo('ladder', '#4a3a2a'), mat({ vertexColors: true, roughness: 0.6 }));
    place(world, c0, -1.93, -5.38, 0.3);
    // a few sitting on the lower bunks
    for (let k = 0; k < 4; k++) men.push({ x: L / 2 - 1.05, z: -3.5 + k * 2.2, heading: -Math.PI / 2 + (hh(k) - 0.5) * 0.6, pal: shirt(hh(k * 7)), pose: k % 2 ? 'sit_lap' : 'lean', y: 0 });
    crowd(world, men);
    // light: the evening sky at the windows, one bulb over the table
    pendant(world, -1.4, Hc, -4.6, { kind: 'enamel', drop: 1.2, lux: 3.4, shadow: true, angle: 1.2 });
    pendant(world, 0, Hc, 1.5, { kind: 'enamel', drop: 1.2, lux: 1.2, shadow: false });
    for (const w of room.windows) windowLight(world, w, { lux: 1.1, color: '#c8a078', up: 0.3 });
    motes(world, [-3, 0.6, -5.5, 3, 3.2, 3], { count: 120, gain: 0.2 });
    roomEnv(world, [0, 1.4, -2], 0.35);
    world.shots = cams([
      [[1.0, 1.65, 4.8], [0.9, 1.6, 4.2], [-1.4, 1.1, -4.4], [-1.4, 1.1, -4.6], 40],
      [[-1.2, 1.3, -5.6], [-1.05, 1.3, -5.5], [-0.8, 1.35, -1.6], [-0.8, 1.35, -1.4], 44],
      [[2.3, 1.2, -2.0], [2.2, 1.2, -1.7], [-2.2, 1.2, -4.2], [-2.3, 1.2, -4.3], 42],
    ]);
    world.grade = { exposure: 1.45 };
    return world;
  };

  /* ================================================================== exteriors: shared pieces */
  const S3 = () => NF.STREET3D;
  function extWorld(o = {}) {
    const world = new W3.World({ fov: o.fov || 40, hemi: 0.5 });
    world.camera.near = o.near || 0.1;
    world.camera.far = o.far || 4000;
    W3.skyDome(world, o.sky || 'overcast', Object.assign({ sunDir: o.sunDir || [0.3, 0.4, -1], seed: o.seed || 7 }, o.skyO || {}));
    world.scene.fog = new T.FogExp2(new T.Color(o.fog || '#6a7078'), o.fogD == null ? 0.004 : o.fogD);
    world.hemi.color.set(o.skyC || '#9aa4b0');
    world.hemi.groundColor.set(o.groundC || '#3a3228');
    world.hemi.intensity = o.hemi == null ? 0.8 : o.hemi;
    if (o.sun !== false) {
      const s = world.sun(o.sunL || o.sunDir || [0.3, 0.6, 0.4], o.sunCol || '#fff0dc', o.sunI == null ? 2.2 : o.sunI, { shadows: o.shadows !== false, extent: o.extent || 50, tx: o.tx || 0, tz: o.tz || 0, map: 2048 });
      s.shadow.normalBias = 0.05;
      s.shadow.bias = -0.0004;
      world.sunL = s;
    }
    return world;
  }
  // ground plane with a tiling surface (metres per tile), metre UVs
  function ground(world, w, d, m, x = 0, z = 0, y = 0) {
    const g = new T.Mesh(new T.PlaneGeometry(w, d), m);
    g.rotation.x = -Math.PI / 2;
    g.position.set(x, y, z);
    const uv = g.geometry.attributes.uv, p = g.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + x, p.getY(i) - z);
    g.receiveShadow = true;
    world.scene.add(g);
    return g;
  }
  function smat(name, size, o = {}) {
    // a STREET3D surface (plaster, brick, ashlar, setts, flags, asphalt, slate, wood) at size metres per tile
    return S3().surfMat(name, 1 / size, { bump: o.bump == null ? 1 : o.bump, wet: o.wet, mat: Object.assign({ color: o.color || '#ffffff', roughness: o.rough == null ? 0.9 : o.rough }, o.mat || {}) });
  }
  // glazing for buildings made with STREET3D.building: dark glass, some windows lit
  function glaze(world, M, blds, o = {}) {
    const dark = [], lit = [];
    const R = W3.rng(o.seed || 5);
    for (const b of blds) {
      b.updateMatrixWorld(true);
      for (const wn of b.userData.windows) {
        if (wn.broken) continue;
        const m = new T.Matrix4().makeTranslation(wn.x, wn.y, wn.z);
        m.premultiply(b.matrixWorld);
        const full = m.multiply(new T.Matrix4().makeScale(wn.w, wn.h, 1));
        (R() < (o.lit || 0) * (wn.shop ? 1.4 : 1) ? lit : dark).push(full);
      }
    }
    M.glass.envMap = S3().envFor(W3.renderer(), o.night ? 'night' : 'day');
    const inst = (mt, list) => {
      if (!list.length) return null;
      const im = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mt, list.length);
      list.forEach((q, i) => im.setMatrixAt(i, q));
      im.receiveShadow = true;
      world.scene.add(im);
      return im;
    };
    inst(M.glass, dark);
    const lm = inst(M.lit, lit);
    if (lm) {
      const c = new T.Color();
      for (let i = 0; i < lit.length; i++) {
        const v = 0.35 + R() * 0.65;
        c.setRGB(v, v * (0.8 + R() * 0.15), v * (0.6 + R() * 0.2));
        lm.setColorAt(i, c);
      }
    }
  }
  /* a row of buildings along a line: from (x0, z0), direction ang (radians, 0 = +x), facades
     facing the side given by `face` (+1 = left of the direction). o: {len, city tints, styles,
     floors [a,b], signs, seed} */
  function buildRow(world, M, o) {
    const R = W3.rng(o.seed || 11);
    const blds = [];
    let s = 0;
    const dir = new T.Vector3(Math.cos(o.ang || 0), 0, -Math.sin(o.ang || 0));
    let i = 0;
    while (s < o.len) {
      const style = pick(o.styles, R());
      const w = Math.min(o.len - s, (o.wmin || 10) + R() * ((o.wmax || 18) - (o.wmin || 10)));
      if (w < 4) break;
      const fl = o.floors[0] + Math.floor(R() * (o.floors[1] - o.floors[0] + 1));
      const shop = o.signs && R() < (o.shopRate == null ? 0.45 : o.shopRate) ? { text: pick(o.signs, R()), bg: R() < 0.5 ? '#141210' : '#d8d0bc', fg: R() < 0.5 ? '#c8a860' : '#1a1410' } : null;
      const b = S3().building(M, { w, floors: fl, style, seed: (o.seed || 11) * 31 + i * 7, tint: pick(o.tints, R()), roofTint: o.roof || '#3a3a3c', shop, depth: 14, frameTint: o.frame || (R() < 0.5 ? '#d6d0c2' : '#3a2c20'), shutTint: o.shut || '#3a4a3a', bays: o.bays ? Math.max(2, Math.round(w / o.bays)) : undefined });
      // building() puts x along [0, w] with the facade toward +z
      const p = new T.Vector3(o.x0, 0, o.z0).addScaledVector(dir, s);
      b.position.copy(p);
      b.rotation.y = (o.ang || 0) + (o.face < 0 ? Math.PI : 0);
      if (o.face < 0) b.position.addScaledVector(dir, w);
      world.scene.add(b);
      blds.push(b);
      s += w + (o.gap || 0);
      i++;
    }
    return blds;
  }
  function loudspeaker(o = {}) {
    const g = new T.Group();
    const m = mat({ color: o.col || '#3a3c38', roughness: 0.5, metalness: 0.5 });
    const horn = new T.Mesh(new T.CylinderGeometry(0.34, 0.05, 0.7, 20, 1, true), new T.MeshStandardMaterial({ color: o.col || '#3a3c38', roughness: 0.5, metalness: 0.5, side: T.DoubleSide }));
    horn.rotation.x = Math.PI / 2;
    horn.position.z = 0.35;
    g.add(horn);
    const drv = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.18, 14), m);
    drv.rotation.x = Math.PI / 2;
    drv.position.z = -0.05;
    g.add(drv);
    g.traverse((q) => q.isMesh && (q.castShadow = true));
    return g;
  }
  // a speaker pole: a post with one to three horns, aimed along `aims` (yaw, pitch)
  function speakerPole(world, x, z, h, aims, o = {}) {
    const g = new T.Group();
    const pm = mat({ color: o.poleCol || '#2a2a28', roughness: 0.7, metalness: 0.3 });
    g.add(cyM(0.07, 0.1, h, pm, 0, h / 2, 0));
    for (const [yaw, pitch] of aims) {
      const hs = loudspeaker(o);
      const arm = new T.Group();
      arm.add(hs);
      hs.position.z = 0.1;
      arm.position.y = h - 0.15;
      arm.rotation.order = 'YXZ';
      arm.rotation.y = yaw;
      arm.rotation.x = pitch;
      g.add(arm);
    }
    g.position.set(x, 0, z);
    world.scene.add(g);
    return g;
  }
  // bunting between points: small triangular flags on a line with a sag
  function bunting(world, a, b, o = {}) {
    const n = Math.round(new T.Vector3(...a).distanceTo(new T.Vector3(...b)) / 0.45);
    const tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.Float32BufferAttribute([-0.14, 0, 0, 0.14, 0, 0, 0, -0.3, 0], 3));
    tri.computeVertexNormals();
    const im = new T.InstancedMesh(tri, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9 }), n);
    const cols = o.cols || ['#b01c20', '#e8e4d8', '#1c2a6a'];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const p = new T.Vector3(...a).lerp(new T.Vector3(...b), u);
      p.y -= Math.sin(u * Math.PI) * (o.sag || 1.2);
      const m4 = new T.Matrix4().makeRotationY(Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI / 2 + (hh(i) - 0.5) * 0.4);
      m4.setPosition(p);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, new T.Color(cols[i % cols.length]));
    }
    world.scene.add(im);
    return im;
  }
  /* a field of people: detailed figures near the lens, simple ones beyond.
     o: { area: [x0, x1, z0, z1], n, face(x, z) -> heading, near: [x, z, r], pals: [fn(r)] ,
          poses: [[pose, weight]], hats(r, woman) -> [hat, col], avoid(x, z), y(x, z), maxNear } */
  function peopleField(world, o) {
    const R = W3.rng(o.seed || 21);
    const all = [];
    const [x0, x1, z0, z1] = o.area;
    const totalW = o.poses.reduce((a, q) => a + q[1], 0);
    let tries = 0;
    while (all.length < o.n && tries < o.n * 6) {
      tries++;
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
      if (o.avoid && o.avoid(x, z)) continue;
      if (o.density && R() > o.density(x, z)) continue;
      const r = qr(R(), o.looks || 12);
      const pl = o.pals[Math.floor(R() * o.pals.length)];
      const p = pl(r);
      let wsum = R() * totalW, pose = o.poses[0][0];
      for (const [ps, wt] of o.poses) {
        wsum -= wt;
        if (wsum <= 0) {
          pose = ps;
          break;
        }
      }
      const hd = (o.face ? o.face(x, z) : 0) + (R() - 0.5) * (o.jitter == null ? 0.5 : o.jitter);
      const y = o.y ? o.y(x, z) : 0;
      const rh = R();
      const [hat, hatCol] = o.hats ? o.hats(qr(hh(r * 31.7 + Math.floor(rh * 2)), 12), !!p.dress, p) : [null, null];
      const d = o.near ? Math.hypot(x - o.near[0], z - o.near[1]) : 1e9;
      const s = (o.scale ? o.scale(R()) : 0.94 + R() * 0.1) * (p.dress ? 0.95 : 1);
      all.push({ d, q: { x, y, z, heading: hd, s, pal: p, pose, hat: hat || undefined, hatCol: hatCol || undefined, t: pose === 'cheer' || pose === 'wave' ? (R() * 0.9).toFixed(1) * 1 : 0.3 } });
    }
    // the nearest people get full figures, the rest simple ones
    all.sort((a, b) => a.d - b.d);
    const near = [], far = [];
    for (const { d, q } of all) {
      if (o.near && d < o.near[2] && near.length < (o.maxNear || 360)) near.push(q);
      else far.push({ x: q.x, y: q.y, z: q.z, heading: q.heading, s: q.s, col: q.pal.tunic, skin: q.pal.skin, hair: q.pal.hair, hat: q.hat ? 1 : 0, hatCol: q.hatCol, low: q.pose === 'seiza' || q.pose === 'sitfloor' || q.pose === 'bow', sy: q.pose === 'seiza' ? 1.05 : q.pose === 'bow' ? 1.35 : 1 });
    }
    // kneeling and seated people far off get the low (cross-legged) silhouette
    const farLow = far.filter((q) => q.low), farUp = far.filter((q) => !q.low);
    if (farLow.length) farCrowd(world, farLow, { hats: 0, sit: true });
    far.length = 0;
    far.push(...farUp);
    const nFull = o.full || Math.round((o.maxNear || 360) * 0.45);
    near.forEach((q, i) => i >= nFull && (q.lo = true));
    if (near.length) crowd(world, near, { shadows: o.shadows !== false });
    if (far.length) farCrowd(world, far, { hats: 0 });
    return { near, far };
  }
  // an animated crowd (cheering, waving): W3.walkers with frames of a periodic pose
  function cheeringField(world, o) {
    const R = W3.rng(o.seed || 23);
    const V = [];
    const nv = o.variants || 10;
    for (let i = 0; i < nv; i++) {
      const pl = o.pals[i % o.pals.length];
      const p = pl(R());
      const [hat, hatCol] = o.hats ? o.hats(R(), !!p.dress, p) : [null, null];
      V.push({ army: 'civ', pal: p, pose: pick(o.poses || ['cheer', 'wave'], R()), period: 0.8 + R() * 0.4, hat: w3hat(hat), hatCol: hatCol || undefined });
    }
    const list = [];
    const [x0, x1, z0, z1] = o.area;
    for (let i = 0; i < o.n; i++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
      if (o.avoid && o.avoid(x, z)) continue;
      list.push({ x, y: o.y ? o.y(x, z) : 0, z, heading: (o.face ? o.face(x, z) : 0) + (R() - 0.5) * 0.8, speed: 0, phase: R(), rate: 0.8 + R() * 0.5, v: Math.floor(R() * nv), s: 0.94 + R() * 0.1 });
    }
    // walkers only animate moving people: give each a zero-distance fn so the frames still cycle
    for (const q of list) q.fn = (t, out) => void t;
    return W3.walkers(world, V, list, { shadows: o.shadows !== false, frames: 6 });
  }
  const HATS_EU = (r, woman) => (woman ? (r < 0.35 ? ['headscarf', pick(['#6a5a4e', '#3a3a46', '#8a7a6a', '#d8d0c0'], hh(r * 9))] : r < 0.55 ? ['beret', '#2a2a2e'] : [null, null]) : r < 0.45 ? ['fedora', pick(['#1c1a18', '#2e2a26', '#3a3632', '#4a4640'], hh(r * 7))] : r < 0.75 ? ['flatcap', pick(['#2a2a2a', '#3a3632', '#4a463e'], hh(r * 5))] : [null, null]);

  /* ---------------------------------------------------------------- fireworks: rockets, bursts, falling stars */
  function fireworks(world, bursts, o = {}) {
    const per = o.per || 70;
    const cols = bursts.map((b) => new T.Color(b.col));
    W3.particles(world, {
      count: bursts.length * per * 2,
      tex: 'spark',
      additive: true,
      order: 16,
      fn: (i, t, out) => {
        const bi = Math.floor(i / (per * 2)), j = i % (per * 2), tr = j >= per ? 1 : 0, k = j % per;
        const b = bursts[bi];
        const age = t - b.t - (tr ? 0.06 : 0);
        out.a = 0;
        if (age < -0.9 || age > 3.2) return;
        if (age < 0) {
          // the rocket climbing
          if (k > 2) return;
          const u = 1 + age / 0.9;
          out.x = b.x + (hh(bi) - 0.5) * 2 * (1 - u);
          out.y = b.y * u * u * (3 - 2 * u) * 0.98 + (b.y0 || 0);
          out.z = b.z;
          out.w = out.h = 0.9 - k * 0.2;
          out.r = 3;
          out.g = 2.4;
          out.b = 1.6;
          out.a = 0.9;
          return;
        }
        // a sphere of stars thrown out, drag and gravity, fading
        const th = hh(bi * 31 + k * 1.7) * TAU, ph = Math.acos(2 * hh(bi * 17 + k * 2.3) - 1);
        const v = (b.size || 26) * (0.75 + 0.25 * hh(k * 5.1 + bi));
        const d = (v * (1 - Math.exp(-age * 1.6))) / 1.6;
        out.x = b.x + Math.sin(ph) * Math.cos(th) * d;
        out.y = b.y + (b.y0 || 0) + Math.cos(ph) * d - 4.5 * age * age;
        out.z = b.z + Math.sin(ph) * Math.sin(th) * d;
        const f = Math.max(0, 1 - age / (2.4 + hh(k) * 0.8));
        const c = cols[bi];
        const flick = 0.75 + 0.25 * Math.sin(t * 30 + k);
        out.w = out.h = (tr ? 1.3 : 2.0) * (0.6 + f * 0.6);
        out.r = c.r * 3.2 * f * flick;
        out.g = c.g * 3.2 * f * flick;
        out.b = c.b * 3.2 * f * flick;
        out.a = f * (tr ? 0.45 : 1);
      },
    });
    // a big soft glow at each burst, and one light that follows the newest bursts
    W3.particles(world, {
      count: bursts.length,
      tex: 'glow',
      additive: true,
      order: 15,
      fn: (i, t, out) => {
        const b = bursts[i];
        const age = t - b.t;
        out.a = 0;
        if (age < 0 || age > 2.2) return;
        const f = Math.exp(-age * 2.2);
        out.x = b.x;
        out.y = b.y + (b.y0 || 0);
        out.z = b.z;
        out.w = out.h = (b.size || 26) * 1.4;
        out.r = cols[i].r * 0.13 * f;
        out.g = cols[i].g * 0.13 * f;
        out.b = cols[i].b * 0.13 * f;
        out.a = 1;
      },
    });
    const L = new T.PointLight('#ffffff', 0, 0, 2);
    world.scene.add(L);
    const L2 = new T.PointLight('#ffffff', 0, 0, 2);
    world.scene.add(L2);
    world.on((t) => {
      let best = null, second = null;
      for (const b of bursts) {
        const age = t - b.t;
        if (age < 0 || age > 2.5) continue;
        if (!best || b.t > best.t) {
          second = best;
          best = b;
        } else if (!second || b.t > second.t) second = b;
      }
      for (const [Lx, b] of [[L, best], [L2, second]]) {
        if (!b) {
          Lx.intensity = 0;
          continue;
        }
        const age = t - b.t;
        Lx.position.set(b.x, b.y + (b.y0 || 0), b.z);
        Lx.color.set(b.col);
        Lx.intensity = (o.power || 60000) * Math.exp(-age * 1.8);
      }
    });
  }

  /* ================================================================== Red Square */
  // an onion dome's colours: stripes, spirals, chevrons, scales
  function domeTex(kind, a, b) {
    return texOf('dome|' + kind + a + b, 256, 256, (g, w, h, R) => {
      g.fillStyle = a;
      g.fillRect(0, 0, w, h);
      g.fillStyle = b;
      if (kind === 'spiral' || kind === 'stripe') {
        const n = 8;
        for (let i = -n; i < n * 2; i++) {
          g.beginPath();
          const x0 = (i * w) / n, sk = kind === 'spiral' ? w * 0.6 : 0;
          g.moveTo(x0, h);
          g.lineTo(x0 + w / n / 2, h);
          g.lineTo(x0 + w / n / 2 + sk, 0);
          g.lineTo(x0 + sk, 0);
          g.fill();
        }
      } else if (kind === 'chevron') {
        for (let y = 0; y < h; y += 32)
          for (let x = 0; x < w; x += 32) {
            g.beginPath();
            g.moveTo(x, y + 16);
            g.lineTo(x + 16, y);
            g.lineTo(x + 32, y + 16);
            g.lineTo(x + 32, y + 26);
            g.lineTo(x + 16, y + 10);
            g.lineTo(x, y + 26);
            g.fill();
          }
      } else {
        for (let y = 0; y < h; y += 24)
          for (let x = (y / 24) % 2 ? 12 : 0; x < w; x += 24) {
            g.beginPath();
            g.arc(x + 12, y + 12, 10, 0, Math.PI);
            g.fill();
          }
      }
      noiseSpecks(g, w, h, R, 1500, '0,0,0', 0, 0.1, 1, 2);
    });
  }
  function onion(R2, m) {
    const pts = [[0.55, 0], [0.62, 0.12], [0.8, 0.38], [0.84, 0.55], [0.72, 0.8], [0.45, 1.02], [0.2, 1.2], [0.08, 1.36], [0.06, 1.5], [0, 1.52]].map(([r, y]) => [r * R2, y * R2]);
    return new T.Mesh(lathe(pts, 24), m);
  }
  function stBasil(world, x, z, o = {}) {
    const g = new T.Group();
    const brick = smat('brick', 2.2, { color: '#b05a42', bump: 1 });
    const white = mat({ color: '#d8d0bc', roughness: 0.8 });
    const gold = mat({ color: '#c8a048', metalness: 0.9, roughness: 0.3 });
    g.add(boxM(40, 7, 40, brick, 0, 3.5, 0));
    g.add(boxM(44, 1.2, 44, brick, 0, 0.6, 0));
    // arcaded gallery: dark arches along the base
    const arcM = mat({ color: '#2a1410', roughness: 1 });
    for (const s of [-1, 1])
      for (let i = -3; i <= 3; i++) {
        g.add(boxM(2.2, 3.2, 0.2, arcM, i * 5, 3.2, s * 20.05, false));
        g.add(boxM(0.2, 3.2, 2.2, arcM, s * 20.05, 3.2, i * 5, false));
      }
    // central tent tower
    const oct = new T.Mesh(new T.CylinderGeometry(6, 6.5, 26, 8), brick);
    oct.position.y = 7 + 13;
    g.add(oct);
    const tent = new T.Mesh(new T.ConeGeometry(6.2, 20, 8), mat({ color: '#c8b890', roughness: 0.7 }));
    tent.position.y = 33 + 10;
    g.add(tent);
    for (let k = 0; k < 3; k++) {
      const band = new T.Mesh(new T.CylinderGeometry(6.6 - k * 0.1, 6.6 - k * 0.1, 0.6, 8), white);
      band.position.y = 12 + k * 7;
      g.add(band);
    }
    const cup = new T.Mesh(new T.CylinderGeometry(1, 1.2, 3, 8), brick);
    cup.position.y = 54;
    g.add(cup);
    const d0 = onion(1.5, gold);
    d0.position.y = 55.5;
    g.add(d0);
    // eight chapels round it, each with its own dome
    const designs = [['spiral', '#2a7a3a', '#d8c84a'], ['stripe', '#c83a2a', '#e8e0cc'], ['chevron', '#2a6a4a', '#e8e0cc'], ['scales', '#3a6a9a', '#e8e0cc'], ['spiral', '#c8a84a', '#2a6a3a'], ['stripe', '#2a5a3a', '#c86a2a'], ['chevron', '#b83a2a', '#d8c84a'], ['scales', '#2a7a5a', '#d8c070']];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const big = i % 2 === 0;
      const r = big ? 13 : 11.5;
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
      const dh = big ? 17 : 12, dr = big ? 3.4 : 2.3;
      const drum = new T.Mesh(new T.CylinderGeometry(dr, dr * 1.05, dh, 12), brick);
      drum.position.set(cx, 7 + dh / 2, cz);
      g.add(drum);
      const ring = new T.Mesh(new T.CylinderGeometry(dr * 1.08, dr * 1.08, 0.5, 12), white);
      ring.position.set(cx, 7 + dh - 0.5, cz);
      g.add(ring);
      const [kind, c1, c2] = designs[i];
      const dt = domeTex(kind, c1, c2);
      const dm = onion(dr * 1.35, new T.MeshStandardMaterial({ map: dt.map, roughness: 0.5 }));
      dm.position.set(cx, 7 + dh, cz);
      g.add(dm);
      const cr = boxM(0.12, 1.6, 0.12, gold, cx, 7 + dh + dr * 1.35 * 1.52 + 0.8, cz, false);
      g.add(cr);
    }
    g.position.set(x, 0, z);
    g.rotation.y = o.ry || 0;
    g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(g);
    return g;
  }
  function kremlinTower(o) {
    const g = new T.Group();
    const brick = o.brick;
    const w = o.w || 14;
    g.add(boxM(w, o.h1 || 30, w, brick, 0, (o.h1 || 30) / 2, 0));
    let y = o.h1 || 30;
    if (o.tiers)
      for (const [tw, th] of o.tiers) {
        g.add(boxM(tw, th, tw, brick, 0, y + th / 2, 0));
        g.add(boxM(tw + 0.8, 0.5, tw + 0.8, mat({ color: '#d8d0bc', roughness: 0.8 }), 0, y + 0.25, 0));
        y += th;
      }
    if (o.clock) {
      const cm = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.4, emissive: o.night ? '#302418' : '#000000' });
      for (const [dx, dz, ry] of [[0, w / 2 + 0.02, 0], [w / 2 + 0.02, 0, Math.PI / 2], [0, -w / 2 - 0.02, Math.PI], [-w / 2 - 0.02, 0, -Math.PI / 2]]) {
        const c = new T.Mesh(new T.CircleGeometry(o.clockR || 3.2, 32), cm);
        c.position.set(dx, o.clock, dz);
        c.rotation.y = ry;
        g.add(c);
        const ring = new T.Mesh(new T.RingGeometry(o.clockR || 3.2, (o.clockR || 3.2) + 0.35, 32), mat({ color: '#c8a048', metalness: 0.9, roughness: 0.3 }));
        ring.position.copy(c.position);
        ring.rotation.y = ry;
        g.add(ring);
      }
    }
    const tent = new T.Mesh(new T.ConeGeometry(o.tentR || w * 0.45, o.tentH || 16, 8), mat({ color: '#2e5a3e', roughness: 0.55 }));
    tent.position.y = y + (o.tentH || 16) / 2;
    tent.rotation.y = Math.PI / 8;
    g.add(tent);
    y += o.tentH || 16;
    if (o.star) {
      const sm = new T.MeshStandardMaterial({ color: '#8a1010', emissive: '#ff2a1a', emissiveIntensity: o.night ? 2.2 : 0.3, roughness: 0.3 });
      const sh = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.9 : 2.2, a = (i / 10) * TAU + Math.PI / 2;
        i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const st = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 1 }), sm);
      st.position.set(0, y + 2.6, -0.3);
      g.add(st);
      const st2 = st.clone();
      st2.rotation.y = Math.PI / 2;
      st2.position.set(-0.3, y + 2.6, 0);
      g.add(st2);
      g.userData.star = y + 2.6;
    }
    g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    return g;
  }
  function gumFacadeTex(night) {
    return texOf('gum|' + (night ? 'n' : 'd'), 1024, 512, (g, w, h, R) => {
      g.fillStyle = '#b8b0a0';
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 8000, '0,0,0', 0, 0.06, 1, 3);
      for (let f = 0; f < 3; f++)
        for (let i = 0; i < 8; i++) {
          const x = 20 + i * 126, y = 60 + f * 140, ww = 70, hh2 = 100;
          g.fillStyle = night ? (R() < 0.35 ? '#c89858' : '#141418') : '#2a2c30';
          g.beginPath();
          g.moveTo(x, y + hh2);
          g.lineTo(x, y + 30);
          g.arc(x + ww / 2, y + 30, ww / 2, Math.PI, 0);
          g.lineTo(x + ww, y + hh2);
          g.fill();
          g.strokeStyle = 'rgba(255,250,235,0.35)';
          g.lineWidth = 3;
          g.stroke();
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(x - 12, y + hh2 + 4, ww + 24, 8);
        }
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(0, 0, w, 30);
    });
  }
  /* S.night: Victory night with the salute; else a snowy November morning with troops marching */
  VENUES.redsquare = (S) => {
    const night = S.time === 'night';
    const world = extWorld(
      night
        ? { sky: 'night', skyO: { top: '#04060e', mid: '#14182a', hor: '#4a3a3e', cloud: '#2a2632', cloudAmt: 0.45 }, sunDir: [0.2, 0.3, -1], sunL: [-0.3, 0.6, 0.5], sunCol: '#8aa0d0', sunI: 0.3, fog: '#101420', fogD: 0.0022, hemi: 0.35, skyC: '#3a4a6a', groundC: '#1a1410', extent: 120, tx: 20, fov: 42 }
        : { sky: 'snow', skyO: { top: '#6a7078', mid: '#8a9098', hor: '#a8aeb4', cloud: '#7a8088', cloudAmt: 0.95 }, sunDir: [0.3, 0.2, -1], sunL: [0.4, 0.5, 0.4], sunCol: '#e0e4ea', sunI: 1.2, fog: '#9aa0a8', fogD: 0.009, hemi: 1.1, skyC: '#c0c8d2', groundC: '#8a8a88', extent: 90, fov: 40 }
    );
    const add = (m) => (world.scene.add(m), m);
    const brick = smat('brick', 2.2, { color: '#9a3e2e', bump: 1 });
    // the square: setts (snow-covered in November)
    ground(world, 700, 400, smat('setts', 2, { color: night ? '#6a6660' : '#e8ecf0', rough: night ? 0.55 : 0.95, wet: night ? 0.4 : null, bump: night ? 1.4 : 0.3 }), 0, 0);
    // Kremlin wall with its swallowtail merlons, the Senate tower behind the Mausoleum, Spasskaya
    const wallZ = -36;
    add(boxM(330, 13, 5, brick, -20, 6.5, wallZ));
    const mer = new T.Shape();
    mer.moveTo(-0.9, 0);
    mer.lineTo(0.9, 0);
    mer.lineTo(0.9, 2.2);
    mer.lineTo(0.35, 1.5);
    mer.lineTo(0, 2.6);
    mer.lineTo(-0.35, 1.5);
    mer.lineTo(-0.9, 2.2);
    mer.closePath();
    const mg = new T.ExtrudeGeometry(mer, { depth: 1.2, bevelEnabled: false });
    const nm = 120;
    const mi = new T.InstancedMesh(mg, mat({ color: '#9a3e2e', roughness: 0.9 }), nm);
    for (let i = 0; i < nm; i++) mi.setMatrixAt(i, new T.Matrix4().makeTranslation(-185 + i * 2.8, 13, wallZ + 1.8));
    mi.castShadow = true;
    add(mi);
    const spas = kremlinTower({ brick, w: 15, h1: 30, tiers: [[12, 10], [9, 8]], clock: 36, clockR: 3.3, tentH: 16, tentR: 4.6, star: true, night });
    spas.position.set(95, 0, wallZ - 1);
    add(spas);
    const sen = kremlinTower({ brick, w: 10, h1: 20, tentH: 12, tentR: 4.2, star: true, night });
    sen.position.set(-5, 0, wallZ - 4);
    add(sen);
    const nik = kremlinTower({ brick, w: 12, h1: 28, tiers: [[9, 12]], tentH: 18, tentR: 3.8, star: true, night });
    nik.position.set(-150, 0, wallZ - 1);
    add(nik);
    const nab = kremlinTower({ brick, w: 7, h1: 18, tentH: 10, tentR: 3, night });
    nab.position.set(130, 0, wallZ - 1);
    add(nab);
    // the Mausoleum: stepped red and black granite with the tribune on top
    const gr1 = mat({ color: '#4a1c18', roughness: 0.35 });
    const gr2 = mat({ color: '#141212', roughness: 0.3 });
    let y = 0;
    const maus = new T.Group();
    for (const [w, hgt, d, m] of [[26, 3, 13, gr1], [24, 0.6, 11.5, gr2], [21, 2.6, 10, gr1], [17, 0.6, 8.5, gr2], [14, 2.2, 7, gr1], [9, 0.6, 5.5, gr2], [8, 2.8, 5, gr1]]) {
      maus.add(boxM(w, hgt, d, m, 0, y + hgt / 2, 0));
      y += hgt;
    }
    const nameP = new T.Mesh(new T.PlaneGeometry(7, 1.5), new T.MeshStandardMaterial({ map: textTex('ЛЕНИН', { bg: '#141212', fg: '#9a3a2a', w: 512, h: 110, size: 86, age: false }).map, roughness: 0.3 }));
    nameP.position.set(0, 4.3, 6.52);
    maus.add(nameP);
    maus.position.set(-5, 0, wallZ + 12);
    maus.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    add(maus);
    // St Basil's at the south end; GUM along the east side; the Historical Museum to the north
    stBasil(world, 175, 5, { ry: 0.2 });
    const gum = add(boxM(250, 20, 18, new T.MeshStandardMaterial({ map: gumFacadeTex(night).map, roughness: 0.85, emissive: night ? '#ffffff' : '#000000', emissiveMap: night ? gumFacadeTex(night).map : null, emissiveIntensity: night ? 0.02 : 0 }), -10, 10, 56));
    {
      const uv = gum.geometry.attributes.uv, p = gum.geometry.attributes.position, n = gum.geometry.attributes.normal;
      for (let i = 0; i < uv.count; i++) if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, (p.getX(i) + 125) / 31, (p.getY(i) + 10) / 20);
      gum.material.map = gum.material.map.clone();
      gum.material.map.wrapS = T.RepeatWrapping;
      gum.material.map.needsUpdate = true;
    }
    add(boxM(26, 30, 20, smat('ashlar', 2, { color: '#c8c0b0' }), -10, 15, 55));
    const hm = kremlinTower({ brick: smat('brick', 2.2, { color: '#a84a34' }), w: 26, h1: 26, tentH: 22, tentR: 5 });
    hm.position.set(-205, 0, 12);
    add(hm);
    for (const [dx, dz] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) {
      const sp = kremlinTower({ brick: smat('brick', 2.2, { color: '#a84a34' }), w: 4, h1: 34, tentH: 10, tentR: 2 });
      sp.position.set(-205 + dx, 0, 12 + dz);
      add(sp);
    }
    world.speaker3 = null;
    if (night) {
      // ---- Victory night: the salute over the river, searchlights, the crowd cheering
      const bursts = [];
      const R0 = W3.rng(S.seed || 9);
      const pal2 = ['#ff4a3a', '#5aff6a', '#ffffff', '#ffd24a', '#6aa0ff', '#ff6aff'];
      for (let i = 0; i < 48; i++) bursts.push({ t: -0.6 + i * 0.36 + R0() * 0.3, x: -40 + R0() * 300, y: 90 + R0() * 120, z: -90 - R0() * 140, size: 34 + R0() * 26, col: pal2[Math.floor(R0() * pal2.length)] });
      fireworks(world, bursts, { per: 110, power: 60000 });
      W3.searchlights(world, [-120, -80, -40, 0, 40, 80, 120, 160, 200].map((x, i) => ({ x, y: 0, z: -120 - (i % 3) * 30, az: (i - 4) * 0.13, el: 1.05 + (i % 2) * 0.2, sweep: 0.12, speed: 0.15 + i * 0.02 })), { len: 1800, amt: 0.2, color: '#cfdcff' });
      // floodlights on the tower and the cathedral, and on the crowd from the GUM side
      spotAt(world, '#ffe8c8', [60, 2, 0], [95, 40, wallZ], 7.0, { angle: 0.35, pen: 0.6 });
      spotAt(world, '#ffe8c8', [120, 2, 30], [175, 25, 5], 6.0, { angle: 0.4, pen: 0.6 });
      spotAt(world, '#ffe0b8', [-20, 2, 20], [-5, 8, wallZ], 3.5, { angle: 0.5, pen: 0.7 });
      spotAt(world, '#ffd8a8', [-60, 25, 20], [-10, 0, 5], 2.6, { angle: 0.8, pen: 0.8, shadow: true, near: 20, far: 200, map: 2048 });
      spotAt(world, '#c8d4ff', [40, 30, -20], [-30, 0, 15], 1.2, { angle: 0.9, pen: 0.9 });
      glows(world, [{ x: 95, y: spas.userData.star, z: wallZ - 1, s: 14, c: [1.2, 0.2, 0.1], a: 0.6 }, { x: -5, y: sen.userData.star, z: wallZ - 4, s: 9, c: [1.2, 0.2, 0.1], a: 0.5 }, { x: -150, y: nik.userData.star, z: wallZ - 1, s: 10, c: [1.2, 0.2, 0.1], a: 0.5 }]);
      // lamp posts along the GUM side
      const lamps = [];
      for (let x = -120; x < 120; x += 20) lamps.push([x, 5.5, 42]);
      const lp = [];
      for (const [x, yy, z] of lamps) lp.push([cy(0.08, 0.12, 5.5, x, 2.75, z, 8), '#1a1a1a'], [cy(0.25, 0.18, 0.6, x, 5.8, z, 8), '#1a1a1a']);
      add(new T.Mesh(merged(lp), mat({ vertexColors: true, roughness: 0.6 })));
      glows(world, lamps.map(([x, yy, z]) => ({ x, y: yy + 0.2, z, s: 3, c: [1, 0.8, 0.5], a: 0.7 })));
      for (const [x, yy, z] of lamps.filter((l, i) => i % 3 === 1)) pointAt(world, '#ffcf98', [x, yy, z], 1.6, 6);
      // the crowd: soldiers, women in light coats, men in caps; cheering near the lens
      const svPal = (r) => pal('army:su', r, { shirt: '#6a6448' });
      const civM = (r) => pal(pick(['coat', 'suit', 'work', 'whiteshirt'], r), r);
      const civW = (r) => pal(pick(['lightdress', 'wcoat', 'dress'], r), r);
      const hats = (r, woman, p) => (p.belt && !woman ? [pick(['sidecap', 'sucap'], r), '#5a5a40'] : woman ? (r < 0.4 ? ['headscarf', pick(['#d8d0c0', '#8a3a3a', '#5a5a7a'], hh(r * 3))] : r < 0.6 ? ['beret', '#2a2a2e'] : [null, null]) : r < 0.6 ? ['flatcap', '#2a2a2a'] : [null, null]);
      const faceStB = (x, z) => headTo(x, z, 175, 5);
      cheeringField(world, { area: [-60, 20, -8, 38], n: 260, pals: [svPal, civM, civW, civW, civM], poses: ['cheer', 'wave'], hats, face: faceStB, seed: 3, variants: 12, avoid: (x, z) => z < -24 || Math.hypot(x + 17, z - 16) < 3.2 });
      peopleField(world, { area: [-160, 150, -20, 44], n: 2600, face: faceStB, pals: [svPal, civM, civW], poses: [['stand', 1]], hats, seed: 5, avoid: (x, z) => (x > -60 && x < 20 && z > -8 && z < 38) || (x > -20 && x < 12 && z < -18) });
      // soldiers thrown into the air by the crowd
      const tossed = [0, 1, 2].map((i) => ({ x: -30 + i * 14, z: 12 + i * 7, ph: i * 0.37 }));
      const tossList = tossed.map((q, i) => ({ pal: svPal(0.3 + i * 0.2), id: '__toss' + i, x: q.x, z: q.z, y: 2, heading: 0.5 + i, pose: 'cheer', keep: true }));
      const tp = household(world, tossList, S);
      world.on((t) => {
        tp.forEach((p, i) => {
          const u = (t * 0.55 + tossed[i].ph) % 1;
          p.holder.position.y = 1.7 + Math.sin(u * Math.PI) * 2.6;
          p.holder.rotation.x = Math.sin(u * TAU) * 0.35;
        });
      });
      world.shots = cams([
        [[-75, 7.5, 30], [-68, 7.6, 28], [80, 42, -60], [85, 44, -62], 44],
        [[-18, 1.75, 16], [-15, 1.78, 15], [160, 28, 0], [162, 30, 0], 42],
        [[48, 1.6, 6], [50, 1.65, 4.5], [110, 58, -60], [112, 62, -62], 46],
      ]);
      world.react = world.shots;
      world.grade = { exposure: 1.3, bloom: 0.9, thresh: 0.55, sat: 0.7 };
    } else {
      // ---- 7 November 1941: snow, troops marching past the Mausoleum to the front
      W3.precip(world, { kind: 'snow', count: 2600, box: 45, wind: 0.8 });
      const SV = [{ army: 'su', pal: pal('army:su', 0.3), pose: 'march', hat: 'ushanka', hatCol: '#4a4a3a', rifle: true, period: 1.05 }, { army: 'su', pal: pal('army:su', 0.6, { over: { tunic: '#5a5a48' } }), pose: 'march', hat: 'su', hatCol: '#3e4830', rifle: true, period: 1.05 }];
      const troops = [];
      for (let b = 0; b < 4; b++)
        for (let r = 0; r < 10; r++)
          for (let c = 0; c < 12; c++) troops.push({ x: -48 + b * 22 + r * 1.25, z: -18 + c * 1.1, heading: Math.PI / 2, speed: 1.55, phase: (r % 2) * 0.5, v: b % 2 });
      W3.walkers(world, SV, troops, { shadows: true, frames: 8 });
      // whitewashed tanks following the infantry, straight on to the front
      const tanks = [];
      for (let i = 0; i < 6; i++) {
        const tk = W3.tank('t34', '#a8aaa2');
        tk.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
        world.scene.add(tk);
        tanks.push({ tk, x0: -64 - Math.floor(i / 2) * 11, z: i % 2 ? -9.5 : -15 });
      }
      world.on((t) => tanks.forEach((q) => q.tk.position.set(q.x0 + 2.2 * t, 0, q.z)));
      // Stalin and the leaders on the tribune
      const trib = maus.position.clone();
      const castL = [{ id: 'stalin', x: trib.x + 0.5, y: 13.3, z: trib.z + 1.6, heading: 0.05, pose: 'stand', speakPose: 'gesture', hat: 'sucap', hatCol: '#4a4a3a' }];
      household(world, castL, S);
      world.speaker3 = world.people3[world.people3.length - 1];
      world.plate = { dist: 4, lift: -0.4, fov: 34 };
      const lead = [];
      for (let i = 0; i < 8; i++) if (i !== 4) lead.push({ x: trib.x - 3.4 + i * 0.95, y: 13.3, z: trib.z + 1.5, heading: 0, pal: pal('coat', i * 0.13), pose: 'stand', hat: i % 2 ? 'sucap' : 'fedora', hatCol: '#2a2a28' });
      crowd(world, lead);
      // spectators and guards along the GUM side, dark against the snow
      peopleField(world, { area: [-120, 80, 30, 44], n: 700, face: () => Math.PI, pals: [(r) => pal('coat', r), (r) => pal('wcoat', r)], poses: [['stand', 1]], hats: (r, w) => (w ? ['headscarf', '#4a4a4a'] : ['ushanka', '#3a3630']), seed: 7, near: [-20, 30, 40], maxNear: 200 });
      world.shots = cams([
        [[-28, 3.2, 26], [-24, 3.1, 24], [-5, 7, wallZ + 6], [-3, 7, wallZ + 6], 40],
        [[-60, 1.7, 8], [-57, 1.72, 7.5], [40, 4, -14], [42, 4, -14], 40],
        [[4, 10, 14], [3, 9.8, 12.8], [-5, 13.8, wallZ + 12], [-5, 13.8, wallZ + 12], 30],
      ]);
      world.react = cams([[[-2, 14.2, wallZ + 18.5], [-2.5, 14.2, wallZ + 18.2], [-70, 1.5, 0], [-72, 1.5, 0], 36]]);
      world.grade = { exposure: 1.1, sat: 0.45 };
    }
    return world;
  };

  /* ================================================================== the Imperial Palace plaza, 15 August 1945, noon */
  function gravelTex() {
    return texOf('gravel', 512, 512, (g, w, h, R, b) => {
      g.fillStyle = '#a8a08e';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) {
        const v = 120 + R() * 110;
        g.fillStyle = `rgba(${v},${v * 0.96},${v * 0.88},${0.5 + R() * 0.5})`;
        const r = 0.8 + R() * 2.2;
        g.beginPath();
        g.arc(R() * w, R() * h, r, 0, TAU);
        g.fill();
        if (R() < 0.3) {
          g.fillStyle = 'rgba(40,36,30,0.35)';
          g.fillRect(R() * w, R() * h, 1.5, 1.5);
        }
      }
      blotch(g, w, h, R, 20, 'rgba(60,50,40,0.1)', 30, 140);
      noiseSpecks(b, w, h, R, 20000, '255,255,255', 0.1, 0.6, 1, 3);
    }, { bump: true });
  }
  // Japanese black pines: a leaning trunk, flat clouds of needles; merged per variant
  const PINES = new Map();
  function pineGeo(v) {
    if (PINES.has(v)) return PINES.get(v);
    const R = W3.rng(v * 97 + 5);
    const parts = [];
    const lean = (R() - 0.5) * 0.5, hgt = 7 + R() * 5;
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push(new T.Vector3(Math.sin(u * 2.2) * lean * hgt * 0.5, u * hgt, Math.sin(u * 3 + v) * 0.4));
    }
    const trunk = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, 0.22, 7);
    parts.push([trunk, '#3a2e24']);
    const nC = 5 + Math.floor(R() * 4);
    for (let k = 0; k < nC; k++) {
      const u = 0.45 + (k / nC) * 0.6;
      const p = new T.CatmullRomCurve3(pts).getPoint(Math.min(1, u));
      const a = R() * TAU, reach = 1.2 + R() * 2.2;
      const sz = 1.2 + R() * 1.3;
      const cx = p.x + Math.cos(a) * reach, cyy = p.y + R() * 0.8, cz = p.z + Math.sin(a) * reach;
      for (let m = 0; m < 7; m++) {
        const c = new T.IcosahedronGeometry(1, 0);
        const pa = c.attributes.position;
        for (let i = 0; i < pa.count; i++) {
          const s = 0.75 + hh(i * 3.1 + k * 7 + m + v) * 0.5;
          pa.setXYZ(i, pa.getX(i) * s, pa.getY(i) * s, pa.getZ(i) * s);
        }
        const r = sz * (0.35 + R() * 0.35);
        c.scale(r * 1.2, r * 0.5, r);
        const ma = R() * TAU, md = R() * sz * 0.8;
        c.translate(cx + Math.cos(ma) * md, cyy + (R() - 0.3) * sz * 0.25, cz + Math.sin(ma) * md);
        c.computeVertexNormals();
        parts.push([c, pick(['#1e2e1a', '#243420', '#1a2816', '#2a3a22'], R())]);
      }
      const br = new T.CylinderGeometry(0.05, 0.09, reach, 5);
      br.rotateZ(Math.PI / 2);
      br.rotateY(-a);
      br.translate(p.x + Math.cos(a) * reach * 0.5, p.y, p.z + Math.sin(a) * reach * 0.5);
      parts.push([br, '#3a2e24']);
    }
    const g = merged(parts);
    PINES.set(v, g);
    return g;
  }
  function pines(world, list) {
    const byV = new Map();
    list.forEach((q) => {
      const v = q.v % 3;
      if (!byV.has(v)) byV.set(v, []);
      byV.get(v).push(q);
    });
    for (const [v, L] of byV) {
      const im = new T.InstancedMesh(pineGeo(v), mat({ vertexColors: true, roughness: 0.9, flatShading: true }), L.length);
      L.forEach((q, i) => im.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(q.x, q.y || 0, q.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), q.r || 0), new T.Vector3(q.s || 1, q.s || 1, q.s || 1))));
      im.castShadow = im.receiveShadow = true;
      world.scene.add(im);
    }
  }
  // a tiled Japanese roof: a low hip with upturned corners
  function jroof(w, d, h, over, m) {
    const g = new T.ConeGeometry(1, 1, 4, 3, false);
    g.rotateY(Math.PI / 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z) / 0.7071;
      const corner = Math.abs(Math.abs(x) - Math.abs(z)) < 0.05 && r > 0.9 ? 0.18 : 0;
      p.setXYZ(i, x * (w / 2 + over) * 1.4142, (y + 0.5) * h + corner * h * (1 - y - 0.5 + 0.5), z * (d / 2 + over) * 1.4142);
    }
    g.computeVertexNormals();
    const me = new T.Mesh(g, m);
    me.castShadow = me.receiveShadow = true;
    return me;
  }
  function yagura(o = {}) {
    const g = new T.Group();
    const white = tmat(plasterTex('#dcd8cc', 1), 2, { roughness: 0.85 });
    const roof = mat({ color: '#3a3c3e', roughness: 0.6 });
    const stone = smat('ashlar', 2, { color: '#9a948a' });
    g.add(boxM(18, 1.2, 11, stone, 0, 0.6, 0));
    g.add(boxM(16, 6, 9.5, white, 0, 4.2, 0));
    const r1 = jroof(16, 9.5, 2.6, 1.6, roof);
    r1.position.y = 7.2;
    g.add(r1);
    g.add(boxM(10, 4.2, 6.5, white, 0, 9.9 + 0.2, 0));
    const r2 = jroof(10, 6.5, 3.2, 1.4, roof);
    r2.position.y = 12.1;
    g.add(r2);
    // windows: dark barred openings
    const dk = mat({ color: '#1a1a1a', roughness: 0.8 });
    for (let i = -2; i <= 2; i++) {
      g.add(boxM(1.2, 1.0, 0.1, dk, i * 3, 4.8, 4.78, false));
      if (Math.abs(i) < 2) g.add(boxM(1.0, 0.9, 0.1, dk, i * 3, 10.4, 3.28, false));
    }
    // the long tamon wall-house running off to the side
    g.add(boxM(34, 4.5, 5, white, 25, 3.45, 1.5));
    const r3 = jroof(34, 5, 1.8, 1.0, roof);
    r3.position.set(25, 5.7, 1.5);
    g.add(r3);
    for (let i = 0; i < 10; i++) g.add(boxM(0.9, 0.8, 0.1, dk, 10 + i * 3.2, 3.8, 4.03, false));
    return g;
  }
  function meganebashi(o = {}) {
    // the stone bridge with two elliptical arches, built along z (crossing the moat), width along x
    const len = 36, hgt = 6.5, W2 = 11;
    const s = new T.Shape();
    s.moveTo(-len / 2, -4);
    s.lineTo(len / 2, -4);
    s.lineTo(len / 2, hgt);
    s.lineTo(-len / 2, hgt);
    s.closePath();
    for (const c of [-7.5, 7.5]) {
      const ph = new T.Path();
      ph.moveTo(c - 6.5, -4);
      ph.lineTo(c + 6.5, -4);
      ph.lineTo(c + 6.5, 0);
      ph.absellipse(c, 0, 6.5, 4.6, 0, Math.PI, false);
      ph.lineTo(c - 6.5, -4);
      s.holes.push(ph);
    }
    const g = new T.ExtrudeGeometry(s, { depth: W2, bevelEnabled: false, curveSegments: 18 });
    g.translate(0, 0, -W2 / 2);
    g.rotateY(Math.PI / 2);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getZ(i) + p.getX(i), p.getY(i));
    const grp = new T.Group();
    const stone = smat('ashlar', 1.6, { color: '#b8b2a4' });
    const br = new T.Mesh(g, stone);
    br.castShadow = br.receiveShadow = true;
    grp.add(br);
    for (const sx of [-1, 1]) grp.add(boxM(0.5, 0.9, len, stone, sx * (W2 / 2 - 0.25), hgt + 0.45, 0));
    // the ornate lamp standards
    const iron = mat({ color: '#1e2220', roughness: 0.5, metalness: 0.5 });
    const glob = mat({ color: '#e8e4d8', roughness: 0.3, emissive: '#302a20' });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const lp = new T.Group();
        lp.add(cyM(0.12, 0.2, 3.6, iron, 0, 1.8, 0));
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU;
          const gl = new T.Mesh(new T.SphereGeometry(0.28, 12, 10), glob);
          gl.position.set(Math.cos(a) * 0.45, 3.4, Math.sin(a) * 0.45);
          lp.add(gl);
        }
        const top = new T.Mesh(new T.SphereGeometry(0.34, 12, 10), glob);
        top.position.y = 3.9;
        lp.add(top);
        lp.position.set(sx * (W2 / 2 - 0.25), hgt + 0.9, sz * (len / 2 - 1.5));
        grp.add(lp);
      }
    return grp;
  }
  VENUES.tokyo = (S) => {
    const world = extWorld({ sky: 'day', skyO: { top: '#3a5a80', mid: '#7a92aa', hor: '#b8bcb8', cloud: '#d8d8d0', cloudAmt: 0.35, sun: '#fff4dc' }, sunDir: [0.35, 0.8, 0.45], sunL: [0.35, 0.8, 0.5], sunCol: '#fff2dc', sunI: 3.4, fog: '#aab4bc', fogD: 0.003, hemi: 0.62, skyC: '#b8c0c8', groundC: '#8a8070', extent: 70, tz: -10, fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    // the gravel plaza, a granite kerb along the moat
    ground(world, 400, 160, tmat(gravelTex(), 1.2, { roughness: 1, bump: 0.6 }), 0, 60);
    add(boxM(300, 0.4, 0.6, smat('ashlar', 1, { color: '#a09a8e' }), 0, 0.2, -20.3));
    // the moat: dark green water under the walls
    const water = add(new T.Mesh(new T.PlaneGeometry(400, 40), new T.MeshStandardMaterial({ color: '#2a3a2e', roughness: 0.08, metalness: 0.4, envMap: S3().envFor(W3.renderer(), 'day'), envMapIntensity: 1.1 })));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -3.5, -40);
    const bank = add(boxM(300, 3.6, 0.8, smat('ashlar', 1.5, { color: '#8a8478' }), 0, -1.7, -20.8));
    void bank;
    // the far wall rising from the water (ishigaki), the wooded palace grounds above it
    const wall = add(new T.Mesh(new T.PlaneGeometry(300, 18), smat('ashlar', 2.2, { color: '#8a8478', bump: 1.4 })));
    wall.position.set(0, 3.5, -62);
    wall.rotation.x = -0.35;
    {
      const uv = wall.geometry.attributes.uv, p = wall.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    }
    ground(world, 300, 80, mat({ color: '#4a4a34', roughness: 1 }), 0, -100, 11.5);
    W3.trees(world, { kind: 'broadleaf', count: 180, seed: 5, x0: -140, x1: 140, z0: -140, z1: -72, scale: 1.3, cam: [0, 2, 20], lodNear: 60, lodFar: 160 });
    W3.trees(world, { kind: 'conifer', pine: 1, count: 60, seed: 9, x0: -140, x1: 140, z0: -120, z1: -70, scale: 1.1, cam: [0, 2, 20] });
    const yg = yagura();
    yg.position.set(22, 11.5, -74);
    add(yg);
    // the stone bridge and the gate beyond it
    const mb = meganebashi();
    mb.position.set(-6, -3.5, -40);
    add(mb);
    const gate = new T.Group();
    const wood = mat({ color: '#2a2622', roughness: 0.8 });
    gate.add(boxM(12, 7, 1.2, wood, 0, 3.5, 0));
    gate.add(boxM(5, 5.6, 1.4, mat({ color: '#141414', roughness: 1 }), 0, 2.8, 0.1, false));
    const gr = jroof(13, 3, 1.6, 1.0, mat({ color: '#3a3c3e', roughness: 0.6 }));
    gr.position.y = 7;
    gate.add(gr);
    gate.position.set(-6, 3.0, -58);
    add(gate);
    // pines on the plaza
    const R0 = W3.rng(17);
    const pl = [];
    for (let i = 0; i < 46; i++) {
      const x = -120 + R0() * 240, z = -12 + R0() * 120;
      if (Math.abs(x + 2) < 16 && z < 34) continue;
      pl.push({ x, z, v: i, r: R0() * TAU, s: 0.8 + R0() * 0.5 });
    }
    pines(world, pl);
    // the people: kneeling with heads bowed to the gravel, others standing, bowing
    const men = (r) => pal(pick(['whiteshirt', 'whiteshirt', 'kokumin', 'kokumin', 'suit'], r), r, { hair: '#0e0c0a', skin: pick(['#c8a07a', '#b88c68', '#d0aa84'], hh(r * 3)) });
    const women = (r) => pal(pick(['monpe', 'monpe', 'lightdress'], r), r, { hair: '#0e0c0a', skin: pick(['#d0aa84', '#c8a07a'], hh(r * 5)) });
    const soldier = (r) => pal('army:jp', r, { skin: '#b89070', hair: '#0e0c0a' });
    const hats = (r, woman, p) => (woman ? (r < 0.3 ? ['headscarf', '#d8d4c8'] : [null, null]) : p.belt ? ['cap', '#6a6040'] : r < 0.3 ? ['cap', '#5a5440'] : r < 0.45 ? ['boater', '#c8b890'] : [null, null]);
    const face = (x, z) => headTo(x, z, -6, -58);
    peopleField(world, { area: [-40, 30, -16, 26], n: 720, density: (x, z) => clamp(1.25 - (z + 16) / 40, 0.3, 1), face, jitter: 0.15, pals: [men, men, women, soldier], poses: [['seiza', 5], ['bow', 1.4], ['sitfloor', 0.4]], hats, seed: 31, near: [-6, 14, 80], maxNear: 480, avoid: (x, z) => Math.hypot(x + 22, z - 20) < 3 || Math.hypot(x - 5.6, z - 1.3) < 2.5 || (Math.abs(x + 2) > 1 && hh(Math.floor(x / 1.1) * 7.1 + Math.floor(z / 1.2) * 3.3) < 0.18) });
    // the deep bows of the nearest kneeling people
    const bowers = [];
    for (let i = 0; i < 24; i++) {
      const x = -12 + (i % 8) * 1.3 + hh(i) * 0.4, z = 17 + Math.floor(i / 8) * 1.4 + hh(i * 3) * 0.3;
      bowers.push({ x, z, heading: face(x, z), pal: i % 3 === 2 ? women(hh(i * 7)) : men(hh(i * 7)), pose: 'seiza', po: { bow: 0.95 }, hat: undefined, s: 0.97 });
    }
    crowd(world, bowers);
    world.shots = cams([
      [[6, 5.2, 2], [5.2, 5.0, 0.6], [-6, -2.2, -40], [-6, -1.9, -42], 40],
      [[-22, 0.75, 20], [-21.5, 0.77, 19.2], [4, 0.6, 16], [5, 0.62, 16], 38],
      [[-36, 11, 42], [-34, 10.5, 40], [4, 1.5, -40], [4, 1.5, -42], 42],
    ]);
    world.react = world.shots;
    world.grade = { exposure: 1.05, sat: 0.55, contrast: 1.2, htint: [0.04, 0.025, -0.01] };
    return world;
  };

  /* ================================================================== streets: crowds under loudspeakers */
  const SUMMER_M = (r) => pal(pick(['whiteshirt', 'whiteshirt', 'work', 'suit', 'shirt'], r), r);
  const SUMMER_W = (r) => pal(pick(['lightdress', 'lightdress', 'dress'], r), r);
  const hatsMoscow = (r, woman) => (woman ? (r < 0.5 ? ['headscarf', pick(['#e0dcd0', '#b83a2a', '#5a6a8a', '#d8c070'], hh(r * 9))] : r < 0.65 ? ['beret', '#2a2a2e'] : [null, null]) : r < 0.55 ? ['flatcap', pick(['#2a2a2a', '#4a463e', '#5a5448', '#d8d4c8'], hh(r * 7))] : r < 0.7 ? ['fedora', '#3a3632'] : [null, null]);

  /* ---------------------------------------------------------------- Moscow, 22 June 1941, noon: a street under the loudspeaker */
  VENUES.moscowNoon = (S) => {
    const world = extWorld({ sky: 'day', skyO: { top: '#44546a', mid: '#6a7a8e', hor: '#848e98', cloud: '#8a8e96', cloudAmt: 0.6 }, sunDir: [0.3, 0.8, -0.5], sunL: [0.35, 0.85, 0.3], sunCol: '#fff0d8', sunI: 2.8, fog: '#8a929a', fogD: 0.0045, hemi: 1.0, skyC: '#b0bccb', groundC: '#5a5448', extent: 45, tz: -6, fov: 40 });
    const M = S3().materials({});
    const st = S3().street(world, M, { city: 'moscow', seed: (S.seed % 97) + 3, width: 18, walk: 4.5, tram: 'double', lit: 0, z0: 30, z1: -150, lampGap: 26 });
    void st;
    speakerPole(world, -11.2, -6, 6.2, [[Math.PI / 2 + 0.3, 0.25], [Math.PI / 2 - 0.5, 0.25]]);
    speakerPole(world, -11.2, -52, 6.2, [[Math.PI / 2 + 0.4, 0.25]]);
    const face = (x, z) => headTo(x, z, -11.2, -6) + 0;
    peopleField(world, { area: [-15, 6, -24, 10], n: 520, face, pals: [SUMMER_M, SUMMER_M, SUMMER_W, SUMMER_W, (r) => pal('army:su', r, { shirt: '#6a6448' })], poses: [['lookup', 4], ['stand', 2], ['clasp', 1], ['fold', 1]], hats: hatsMoscow, seed: 41, near: [-4, 0, 26], maxNear: 300, y: (x) => (Math.abs(x) > 9 ? 0.16 : 0), density: (x, z) => clamp(1.25 - Math.hypot(x + 9, z + 6) / 16, 0.25, 1) });
    peopleField(world, { area: [-15, 12, -70, -26], n: 260, face: () => 0.2, pals: [SUMMER_M, SUMMER_W], poses: [['stand', 1]], hats: hatsMoscow, seed: 43, y: (x) => (Math.abs(x) > 9 ? 0.16 : 0) });
    world.shots = cams([
      [[5, 2.4, 16], [4.2, 2.35, 14.5], [-9, 3.6, -8], [-9.2, 3.8, -8.5], 40],
      [[-9.4, 2.7, -9.2], [-9.1, 2.65, -9.0], [3, 1.3, 4], [3.2, 1.35, 4.5], 44],
      [[9.5, 1.7, -1.5], [9.3, 1.7, -2.4], [-11, 4.5, -7], [-11, 4.6, -8.2], 38],
    ]);
    world.grade = { exposure: 1.05, sat: 0.52 };
    world.tmxMax = 1.5;
    return world;
  };

  /* ---------------------------------------------------------------- Moscow, 3 July 1941, 06:30: a square at dawn, a tram, workers */
  VENUES.moscowDawn = (S) => {
    const world = extWorld({ sky: 'dawn', skyO: { top: '#2a3448', mid: '#5e6272', hor: '#c89068', cloud: '#6a5e66', cloudAmt: 0.5 }, sunDir: [-0.35, 0.14, 0.95], sunL: [-0.4, 0.5, 0.78], sunCol: '#ffc890', sunI: 2.4, fog: '#a8988a', fogD: 0.006, hemi: 0.7, skyC: '#8a90a8', groundC: '#4a3a30', extent: 50, fov: 40 });
    const M = S3().materials({});
    const tints = ['#c8a870', '#b8a890', '#c09878', '#a8a498', '#c8b890'];
    const b1 = buildRow(world, M, { x0: -60, z0: -34, ang: 0, len: 110, face: 1, styles: ['stalin', 'plaster', 'tenement'], tints, floors: [4, 7], signs: ['АПТЕКА', 'ХЛЕБ', 'ГАСТРОНОМ', 'КНИГИ', 'МОЛОКО'], seed: 5 });
    const b2 = buildRow(world, M, { x0: -34, z0: 40, ang: Math.PI / 2, len: 80, face: 1, styles: ['stalin', 'plaster'], tints, floors: [5, 6], signs: ['ТАБАК', 'ОВОЩИ'], seed: 9 });
    glaze(world, M, b1.concat(b2), { lit: 0.08, seed: 3 });
    ground(world, 300, 300, smat('setts', 2, { color: '#8a8680', bump: 1.2 }), 0, 0);
    // tram lines across the square and a tram waiting at the stop
    const rm = mat({ color: '#9a9ca0', roughness: 0.25, metalness: 1 });
    for (const dz of [-0.72, 0.72]) {
      const r = boxM(200, 0.012, 0.07, rm, 0, 0.006, 8 + dz, false);
      world.scene.add(r);
    }
    const tr = S3().tram({ color: '#7a1c18' });
    tr.position.set(16, 0, 8);
    world.scene.add(tr);
    speakerPole(world, -6, -4, 7, [[0.4, 0.3], [-0.9, 0.3], [2.2, 0.3]]);
    const face = (x, z) => headTo(x, z, -6, -4);
    const work = (r) => pal(pick(['work', 'work', 'shirt', 'coat'], r), r);
    peopleField(world, { area: [-22, 12, -20, 8], n: 420, face, pals: [work, work, SUMMER_W, (r) => pal('army:su', r)], poses: [['lookup', 3], ['stand', 2], ['fold', 2], ['pockets', 1]], hats: hatsMoscow, seed: 45, near: [-4, 0, 22], maxNear: 260, density: (x, z) => clamp(1.3 - Math.hypot(x + 6, z + 4) / 15, 0.2, 1) });
    world.shots = cams([
      [[10, 2.2, 14], [9, 2.15, 12.8], [-8, 4, -6], [-8.3, 4.2, -6.5], 40],
      [[-6.5, 2.8, -6.8], [-6.2, 2.75, -6.5], [4, 1.3, 6], [4.4, 1.3, 6.2], 44],
      [[-20, 1.6, 4], [-19, 1.62, 3.2], [6, 2.5, -6], [7, 2.6, -6.5], 40],
    ]);
    world.grade = { exposure: 1.15, sat: 0.55, htint: [0.05, 0.025, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- the Elizabeth Tower and the Palace of Westminster */
  function gothicTex(col) {
    return texOf('gothic|' + col, 512, 1024, (g, w, h, R, b) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      noiseSpecks(g, w, h, R, 12000, '0,0,0', 0, 0.06, 1, 3);
      // tall panels with pointed heads, vertical shafts, string courses
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(x, 0, 6, h);
        b.fillStyle = '#b0b0b0';
        b.fillRect(x, 0, 6, h);
        for (let y = 40; y < h; y += 160) {
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.beginPath();
          g.moveTo(x + 14, y + 130);
          g.lineTo(x + 14, y + 40);
          g.quadraticCurveTo(x + 14, y + 10, x + 32, y);
          g.quadraticCurveTo(x + 50, y + 10, x + 50, y + 40);
          g.lineTo(x + 50, y + 130);
          g.fill();
          b.fillStyle = '#5a5a5a';
          b.fill();
        }
      }
      for (let y = 0; y < h; y += 160) {
        g.fillStyle = 'rgba(255,245,220,0.15)';
        g.fillRect(0, y + 142, w, 5);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(0, y + 147, w, 5);
      }
      blotch(g, w, h, R, 30, 'rgba(40,30,20,0.12)', 30, 160);
    }, { bump: true });
  }
  function bigBen(o = {}) {
    const g = new T.Group();
    const stone = tmat(gothicTex('#c8b890'), [4, 8], { roughness: 0.85, bump: 0.8 });
    g.add(boxM(12, 55, 12, stone, 0, 27.5, 0));
    g.add(boxM(13.4, 8, 13.4, stone, 0, 59, 0));
    const face = mat({ color: '#e8e2cc', roughness: 0.4, emissive: o.night ? '#ffe8b0' : '#000000', emissiveIntensity: o.night ? 0.6 : 0 });
    const gold = mat({ color: '#b8923e', metalness: 0.9, roughness: 0.3 });
    const blk = mat({ color: '#141414', roughness: 0.5 });
    for (const [dx, dz, ry] of [[0, 6.72, 0], [6.72, 0, Math.PI / 2], [0, -6.72, Math.PI], [-6.72, 0, -Math.PI / 2]]) {
      const c = new T.Mesh(new T.CircleGeometry(3.5, 40), face);
      c.position.set(dx, 59, dz);
      c.rotation.y = ry;
      g.add(c);
      const rg = new T.Mesh(new T.RingGeometry(3.5, 4.0, 40), gold);
      rg.position.copy(c.position);
      rg.rotation.y = ry;
      g.add(rg);
      for (const [len, a] of [[2.6, 0.5], [1.8, 2.3]]) {
        const hnd = new T.Mesh(new T.PlaneGeometry(0.16, len), blk);
        hnd.geometry.translate(0, len / 2, 0);
        hnd.position.copy(c.position).add(new T.Vector3(Math.sin(ry) * 0.05, 0, Math.cos(ry) * 0.05));
        hnd.rotation.set(0, ry, -a);
        g.add(hnd);
      }
    }
    // belfry and the spire
    g.add(boxM(11.5, 10, 11.5, stone, 0, 68, 0));
    const roof = new T.Mesh(new T.ConeGeometry(8.6, 20, 4), mat({ color: '#3a3e40', roughness: 0.55, metalness: 0.2 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 83;
    g.add(roof);
    for (const [dx, dz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
      const pn = new T.Mesh(new T.ConeGeometry(0.8, 8, 4), stone);
      pn.position.set(dx, 77, dz);
      g.add(pn);
    }
    const sp = cyM(0.15, 0.3, 8, gold, 0, 96, 0);
    g.add(sp);
    g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    return g;
  }
  VENUES.whitehall = (S) => {
    const world = extWorld({ sky: 'day', skyO: { top: '#4a5a70', mid: '#7a8898', hor: '#a4acb4', cloud: '#a8acb2', cloudAmt: 0.6 }, sunDir: [0.6, 0.5, 0.4], sunL: [0.55, 0.62, 0.35], sunCol: '#fff0da', sunI: 2.6, fog: '#9aa2aa', fogD: 0.003, hemi: 1.0, skyC: '#b8c2ce', groundC: '#5a544a', extent: 60, tz: -20, fov: 40 });
    const M = S3().materials({});
    // Whitehall's government offices on the left, a row opposite on the right
    const portland = ['#cfc8b8', '#c4bdae', '#d4cebe', '#bab4a6'];
    const bl = buildRow(world, M, { x0: -22, z0: 120, ang: Math.PI / 2, len: 230, face: 1, styles: ['baroque', 'baroque', 'plaster'], tints: portland, floors: [4, 5], seed: 7, frame: '#d8d2c4', bays: 3.2, wmin: 16, wmax: 26 });
    const br = buildRow(world, M, { x0: 22, z0: -110, ang: -Math.PI / 2, len: 230, face: 1, styles: ['baroque', 'plaster', 'baroque'], tints: portland, floors: [4, 5], seed: 13, frame: '#d8d2c4', bays: 3.2, wmin: 16, wmax: 26 });
    const bEnd = buildRow(world, M, { x0: -30, z0: 124, ang: 0, len: 60, face: -1, styles: ['baroque'], tints: portland, floors: [4, 5], seed: 17, frame: '#d8d2c4', bays: 3.2 });
    glaze(world, M, bl.concat(br, bEnd), { lit: 0 });
    ground(world, 400, 400, S3().surfMat('asphalt', 0.4, { bump: 0.5, mat: { color: '#7a7670', roughness: 0.85 } }), 0, 0);
    // Big Ben at the end of the street, the Palace running off behind it
    const bb = bigBen();
    bb.position.set(18, 0, -150);
    world.scene.add(bb);
    const pm = tmat(gothicTex('#c2b28a'), [4, 8], { roughness: 0.85, bump: 0.8 });
    const pal2 = boxM(160, 24, 22, pm, 105, 12, -158);
    world.scene.add(pal2);
    const pn = new T.InstancedMesh(new T.ConeGeometry(0.6, 5, 4), pm, 40);
    for (let i = 0; i < 40; i++) pn.setMatrixAt(i, new T.Matrix4().makeTranslation(28 + i * 4, 26.5, -147));
    world.scene.add(pn);
    // flags on the buildings, bunting across the street, loudspeakers on posts
    const flagsL = [];
    for (let i = 0; i < 8; i++) {
      const f = flagOnPole(pick(['uk', 'uk', 'us', 'su', 'uk'], hh(i * 3)), { len: 4.5, fw: 2.4, amp: 0.18 });
      const left = i % 2 === 0;
      f.position.set(left ? -21.4 : 21.4, 9 + (i % 3) * 3.5, 20 - i * 16);
      f.rotation.z = left ? -0.9 : 0.9;
      f.rotation.y = left ? 0 : Math.PI;
      world.scene.add(f);
      flagsL.push(f);
    }
    for (let i = 0; i < 5; i++) bunting(world, [-21.5, 14, 30 - i * 26], [21.5, 14, 22 - i * 26], { sag: 2.2 });
    speakerPole(world, -6, 6, 6.5, [[0.3, 0.2], [Math.PI - 0.3, 0.2]]);
    speakerPole(world, 7, -24, 6.5, [[-0.3, 0.2], [Math.PI + 0.3, 0.2]]);
    // the crowd: listening in silence to the Prime Minister, then cheering
    const svc = (r) => pal(pick(['army:uk', 'army:uk'], r), r);
    const raf = (r) => Object.assign(pal('suit', r), { tunic: '#4a5468', trousers: '#4a5468', tieCol: '#1a1a1a', suit: true });
    const navyW = (r) => pal('dress', r, { col: '#1e2230' });
    const coatM = (r) => pal(pick(['coat', 'suit', 'coat'], r), r);
    const dressW = (r) => pal(pick(['lightdress', 'wcoat', 'dress'], r), r);
    const hats = (r, woman, p) => (woman ? (r < 0.3 ? ['beret', pick(['#2a2a2e', '#6a2a2a', '#2a3a5a'], hh(r * 3))] : r < 0.45 ? ['headscarf', pick(['#d8d0c0', '#8a3a3a'], hh(r))] : [null, null]) : p.belt ? ['sidecap', '#4a4a3a'] : p.tunic === '#4a5468' ? ['peaked', '#3a4458'] : r < 0.5 ? ['fedora', pick(['#1c1a18', '#3a3632', '#4a4640'], hh(r * 5))] : r < 0.65 ? ['bowler', '#141414'] : [null, null]);
    const face = (x, z) => headTo(x, z, 0, -150) + (hh(x * 3.1 + z) - 0.5) * 0.8;
    peopleField(world, { area: [-20, 20, -30, 26], n: 900, face, pals: [coatM, coatM, dressW, dressW, svc, raf, navyW], poses: [['lookup', 2], ['stand', 3], ['clasp', 1], ['fold', 1], ['pockets', 1]], hats, seed: 51, near: [0, 14, 22], maxNear: 330, y: (x) => (Math.abs(x) > 17 ? 0.16 : 0) });
    cheeringField(world, { area: [-18, 18, -70, -32], n: 180, pals: [coatM, dressW, svc], hats, face, seed: 53, variants: 10 });
    peopleField(world, { area: [-20, 40, -140, -72], n: 1400, face, pals: [coatM, dressW, svc], poses: [['stand', 1]], hats, seed: 55 });
    world.shots = cams([
      [[-4, 11, 34], [-3.5, 10.6, 31], [8, 20, -150], [9, 22, -150], 38],
      [[4.5, 1.72, 12], [4.2, 1.74, 11], [-3, 3.5, -30], [-3, 4, -32], 40],
      [[-6.5, 5.8, 7.2], [-6.2, 5.6, 7.0], [2, 1.3, 20], [2.5, 1.3, 20], 44],
    ]);
    world.react = world.shots;
    world.grade = { exposure: 1.02, sat: 0.55 };
    world.tmxMax = 1.5;
    return world;
  };

  /* ---------------------------------------------------------------- Rome, 25 July 1943, late evening: the fall of Mussolini */
  VENUES.romeNight = (S) => {
    const world = extWorld({ sky: 'night', skyO: { top: '#03050c', mid: '#0c1426', hor: '#26283a', cloud: '#141a26', cloudAmt: 0.3 }, sunDir: [0.3, 0.3, -1], moonDir: [-0.4, 0.4, -1], sunL: [-0.4, 0.7, 0.3], sunCol: '#8aa0d0', sunI: 0.35, fog: '#141620', fogD: 0.012, hemi: 0.3, skyC: '#4a5a7a', groundC: '#1a140e', extent: 50, fov: 42 });
    const M = S3().materials({});
    const tints = ['#c89868', '#b87a52', '#d0b088', '#a86a48', '#c8a078', '#b89070'];
    const signs = ['TABACCHI', 'FARMACIA', 'CAFFÈ', 'PANIFICIO', 'OSTERIA', 'LIBRERIA', 'SALUMERIA'];
    const bA = buildRow(world, M, { x0: -40, z0: -28, ang: 0, len: 80, face: 1, styles: ['baroque', 'plaster', 'mansard'], tints, floors: [4, 5], signs, seed: 21, shut: '#4a5a4a' });
    const bB = buildRow(world, M, { x0: -26, z0: 40, ang: Math.PI / 2, len: 70, face: 1, styles: ['baroque', 'plaster'], tints, floors: [4, 5], signs, seed: 23, shut: '#5a4a3a' });
    const bC = buildRow(world, M, { x0: 26, z0: -30, ang: -Math.PI / 2, len: 70, face: 1, styles: ['plaster', 'baroque'], tints, floors: [4, 5], signs, seed: 25, shut: '#4a5a4a' });
    glaze(world, M, bA.concat(bB, bC), { lit: 0.45, night: true, seed: 7 });
    ground(world, 200, 200, smat('setts', 1.6, { color: '#8a8278', rough: 0.5, wet: 0.45 }), 0, 0);
    // a fountain in the square, street lamps, a café with its light spilling out
    const trav = smat('ashlar', 1, { color: '#d0c8b4' });
    const basin = new T.Mesh(new T.CylinderGeometry(5, 5.2, 0.8, 40, 1, true), trav);
    basin.position.set(4, 0.4, -6);
    world.scene.add(basin);
    const bw = new T.Mesh(new T.CircleGeometry(4.9, 40), mat({ color: '#1a2226', roughness: 0.05, metalness: 0.4 }));
    bw.rotation.x = -Math.PI / 2;
    bw.position.set(4, 0.6, -6);
    world.scene.add(bw);
    world.scene.add(cyM(0.8, 1.2, 3.5, trav, 4, 1.75, -6));
    const lamps = [];
    for (const [x, z] of [[-16, -14], [16, -14], [-16, 10], [16, 10], [0, -22]]) {
      const lp = new T.Group();
      lp.add(cyM(0.08, 0.12, 4.2, mat({ color: '#1a1a1a', roughness: 0.6 }), 0, 2.1, 0));
      const lan = new T.Mesh(new T.CylinderGeometry(0.2, 0.14, 0.5, 6), new T.MeshBasicMaterial({ color: '#ffd9a0' }));
      lan.position.y = 4.4;
      lp.add(lan);
      lp.position.set(x, 0, z);
      world.scene.add(lp);
      lamps.push({ x, y: 4.4, z, s: 3, c: [1, 0.78, 0.45], a: 0.8 });
      pointAt(world, '#ffc880', [x, 4.2, z], 2.2, 5);
    }
    glows(world, lamps);
    // the café: an awning, tables outside, the room lit
    const aw = new T.Mesh(new T.PlaneGeometry(8, 2.4), new T.MeshStandardMaterial({ map: fabricTex('stripe', '#6a2a1a', '#d8c8a8').map, side: T.DoubleSide, roughness: 0.9 }));
    aw.position.set(-6, 3.8, -26.3);
    aw.rotation.x = -1.0;
    world.scene.add(aw);
    spotAt(world, '#ffc070', [-6, 2.4, -28.5], [-6, 0, -20], 2.2, { angle: 0.9, pen: 0.8 });
    // Italian flags waved and hung from the windows
    for (let i = 0; i < 6; i++) {
      const f = flagOnPole('it', { len: 3.2, fw: 1.6, amp: 0.2, speed: 4 });
      f.position.set(-10 + i * 4 + hh(i) * 2, 1.2, 2 + hh(i * 3) * 10);
      f.rotation.set(0, hh(i * 5) * TAU, (hh(i * 7) - 0.5) * 0.5);
      world.scene.add(f);
    }
    for (let i = 0; i < 4; i++) {
      const hf = hangingFlag('it', 1.2, 1.9, { vertical: false, amp: 0.02 });
      hf.position.set(-20 + i * 12, 8.5, -27.7);
      world.scene.add(hf);
    }
    // the crowd celebrating in the square
    const men = (r) => pal(pick(['whiteshirt', 'suit', 'shirt', 'whiteshirt'], r), r);
    const women = (r) => pal(pick(['lightdress', 'dress'], r), r);
    const sold = (r) => pal('army:it', r, { shirt: '#8a8468' });
    const hats = (r, woman, p) => (woman ? [null, null] : p.belt ? ['sidecap', '#5e5a44'] : r < 0.35 ? ['fedora', pick(['#2a2622', '#4a4640', '#c8c0a8'], hh(r * 3))] : r < 0.45 ? ['boater', '#d0c49a'] : [null, null]);
    cheeringField(world, { area: [-16, 16, -18, 14], n: 300, pals: [men, men, women, sold], hats, face: (x, z) => headTo(x, z, 0, -30) + (hh(x + z * 3) - 0.5) * 2.5, seed: 61, variants: 12, avoid: (x, z) => Math.hypot(x - 4, z + 6) < 5.5 });
    peopleField(world, { area: [-24, 24, -26, 36], n: 700, face: (x, z) => headTo(x, z, 0, -30), pals: [men, women, sold], poses: [['stand', 2], ['cheer', 1], ['wave', 1]], hats, seed: 63, avoid: (x, z) => Math.hypot(x - 4, z + 6) < 5.5 || (x > -16 && x < 16 && z > -18 && z < 14) });
    // people standing on the fountain's rim
    const rim = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      rim.push({ x: 4 + Math.cos(a) * 5.05, y: 0.8, z: -6 + Math.sin(a) * 5.05, heading: a + Math.PI, pal: men(hh(i * 3)), pose: i % 2 ? 'cheer' : 'wave', t: hh(i) * 0.9 });
    }
    crowd(world, rim);
    world.shots = cams([
      [[-14, 6.5, 26], [-12.5, 6.3, 24], [4, 3, -20], [5, 3.2, -21], 42],
      [[-3, 1.75, 6], [-2.6, 1.77, 5.2], [8, 3, -18], [8.5, 3.2, -19], 44],
      [[12, 2.6, -18], [11.3, 2.55, -17.2], [-10, 2, 10], [-10.5, 2, 10.5], 42],
    ]);
    world.grade = { exposure: 1.5, sat: 0.6, htint: [0.05, 0.02, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- Bucharest, 23 August 1944, 22:00: the King's proclamation */
  VENUES.bucharest = (S) => {
    const world = extWorld({ sky: 'night', skyO: { top: '#03050a', mid: '#0a1220', hor: '#222634', cloud: '#141a24', cloudAmt: 0.45 }, sunL: [0.4, 0.7, -0.3], sunCol: '#8aa0d0', sunI: 0.3, fog: '#12141c', fogD: 0.013, hemi: 0.28, skyC: '#4a5a7a', groundC: '#1a140e', extent: 50, fov: 40 });
    const M = S3().materials({});
    const tints = ['#d0c4a8', '#c8b090', '#b8b4a8', '#d8c8b0', '#c0a888'];
    const signs = ['FARMACIE', 'CAFENEA', 'BRUTĂRIE', 'LIBRĂRIE', 'TUTUNGERIE', 'CROITORIE'];
    const S0 = S3().street(world, M, { city: 'belgrade', seed: (S.seed % 89) + 7, width: 16, walk: 4.5, lit: 0.5, night: true, lampsOn: true, z0: 30, z1: -140, lampGap: 18, shops: false, wet: 0.3 });
    // shop signs in Romanian on a few ground floors
    for (let i = 0; i < 6; i++) {
      const sg = new T.Mesh(new T.PlaneGeometry(3.4, 0.6), new T.MeshStandardMaterial({ map: S3().signTexture(signs[i], { bg: '#141210', fg: '#c8a860' }), roughness: 0.6 }));
      const side = i % 2 ? 1 : -1;
      sg.position.set(side * 12.45, 4.2, 10 - i * 14);
      sg.rotation.y = -side * Math.PI / 2;
      world.scene.add(sg);
    }
    S3().lampLights(world, S0.lamps, [0, 4, -6], { count: 6, power: 70, glow: 0.9 });
    for (let i = 0; i < 10; i++) {
      const hf = hangingFlag('ro', 1.3, 2.0, { amp: 0.02 });
      const side = i % 2 ? 1 : -1;
      hf.position.set(side * 12.35, 7 + (i % 3) * 3.2, 14 - i * 11);
      hf.rotation.y = -side * Math.PI / 2;
      world.scene.add(hf);
    }
    const car = S3().car({ color: '#141618' });
    car.position.set(3.2, 0, -14);
    car.rotation.y = 0.2;
    world.scene.add(car);
    speakerPole(world, -9.2, -6, 6, [[Math.PI / 2 + 0.3, 0.3], [Math.PI / 2 - 0.4, 0.3]]);
    const men = (r) => pal(pick(['suit', 'coat', 'whiteshirt', 'shirt'], r), r);
    const women = (r) => pal(pick(['lightdress', 'dress', 'wcoat'], r), r);
    const sold = (r) => pal('army:it', r, { over: { tunic: '#6a6448' } });
    const face = (x, z) => headTo(x, z, -9.2, -6);
    peopleField(world, { area: [-12, 8, -24, 10], n: 420, face, pals: [men, men, women, women, sold], poses: [['lookup', 3], ['stand', 2], ['clasp', 1], ['cheer', 1]], hats: HATS_EU, seed: 71, near: [-3, 2, 22], maxNear: 280, y: (x) => (Math.abs(x) > 8 ? 0.16 : 0), density: (x, z) => clamp(1.3 - Math.hypot(x + 9, z + 6) / 16, 0.3, 1) });
    cheeringField(world, { area: [-8, 8, -60, -28], n: 150, pals: [men, women], hats: HATS_EU, face: () => 0, seed: 73, variants: 8 });
    spotAt(world, '#ffd8a8', [-8.8, 5.6, -5.6], [-4, 0.5, -2], 1.4, { angle: 0.9, pen: 0.9 });
    world.shots = cams([
      [[4, 3.6, 18], [3.3, 3.5, 16.5], [-7, 3, -10], [-7.3, 3.2, -11], 40],
      [[-8.6, 2.6, -8.5], [-8.3, 2.55, -8.2], [2, 1.4, 5], [2.4, 1.4, 5.5], 44],
      [[7.5, 1.7, -3], [7.3, 1.7, -3.8], [-12, 6, -14], [-12, 6.5, -15], 40],
    ]);
    world.grade = { exposure: 1.55, sat: 0.6 };
    return world;
  };

  /* ================================================================== speech venues: shared pieces */
  // microphones on stands (a cluster for the networks, or one ribbon microphone)
  function micStand(kind, o = {}) {
    const g = new T.Group();
    const chrome = mat({ color: '#b8b8b4', metalness: 1, roughness: 0.22 });
    const dark = mat({ color: '#2a2a2a', metalness: 0.6, roughness: 0.4 });
    if (kind === 'desk') {
      g.add(new T.Mesh(new T.CylinderGeometry(0.07, 0.09, 0.025, 16), dark));
      g.add(boxM(0.012, 0.28, 0.012, chrome, 0, 0.15, 0, false));
      g.add(rboxM(0.07, 0.16, 0.05, 0.02, chrome, 0, 0.34, 0));
    } else {
      const n = kind === 'cluster' ? o.n || 5 : 1;
      g.add(boxM(0.012, o.h || 1.4, 0.012, chrome, 0, (o.h || 1.4) / 2, 0, false));
      g.add(new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.03, 16), dark));
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.35;
        const m = rboxM(0.065, 0.13, 0.05, 0.018, i % 2 ? chrome : dark, Math.sin(a) * 0.12, (o.h || 1.4) + 0.02 + (i % 2) * 0.05, Math.cos(a) * 0.05);
        m.rotation.y = a;
        g.add(m);
        if (o.plates) {
          const p = new T.Mesh(new T.PlaneGeometry(0.08, 0.035), new T.MeshStandardMaterial({ map: textTex(o.plates[i % o.plates.length], { bg: '#1a1a1a', fg: '#e8e4d8', w: 128, h: 56, age: false }).map, roughness: 0.4 }));
          p.position.set(Math.sin(a) * 0.12, (o.h || 1.4) - 0.07, Math.cos(a) * 0.05 + 0.03);
          p.rotation.y = a;
          g.add(p);
        }
      }
    }
    g.traverse((m) => m.isMesh && (m.castShadow = true));
    return g;
  }
  function lectern(o = {}) {
    const g = new T.Group();
    const wd = o.mat || tmat(woodTex(o.tone || '#3a2414'), 0.6, { roughness: 0.4 });
    g.add(boxM(o.w || 0.9, 1.05, 0.55, wd, 0, 0.525, 0));
    const top = boxM((o.w || 0.9) + 0.08, 0.05, 0.6, wd, 0, 1.12, 0.03);
    top.rotation.x = -0.18;
    g.add(top);
    if (o.drape) {
      const d = new T.Mesh(new T.PlaneGeometry((o.w || 0.9) * 0.9, 0.7), o.drape);
      d.position.set(0, 0.62, 0.281);
      g.add(d);
    }
    return g;
  }
  // a line of seat backs (theatre seats) as one instanced mesh: list [{x, y, z, heading}]
  function seatBacks(world, list, col) {
    if (!list.length) return;
    const geo = merged([
      [bx(0.52, 0.5, 0.07, 0, 0.72, -0.24), col],
      [bx(0.5, 0.08, 0.45, 0, 0.43, 0), col],
      [bx(0.05, 0.2, 0.45, -0.26, 0.55, 0), '#2a1a10'],
      [bx(0.05, 0.2, 0.45, 0.26, 0.55, 0), '#2a1a10'],
      [bx(0.5, 0.4, 0.05, 0, 0.2, 0.2), shade(col, 0.6)],
    ]);
    const im = new T.InstancedMesh(geo, mat({ vertexColors: true, roughness: 0.85 }), list.length);
    list.forEach((q, i) => im.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(q.x - Math.sin(q.heading) * 0.06, q.y || 0, q.z - Math.cos(q.heading) * 0.06), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), q.heading), new T.Vector3(1, 1, 1))));
    im.castShadow = im.receiveShadow = true;
    world.scene.add(im);
  }
  // drapery: tall hanging cloth in folds
  function drape(world, w, h, m, x, y, z, ry = 0, o = {}) {
    const d = new T.Mesh(curtainGeo(w, h, o.folds || Math.max(3, Math.round(w * 1.4)), o.amp || 0.12), m);
    d.position.set(x, y + h / 2, z);
    d.rotation.y = ry;
    d.castShadow = false;
    d.receiveShadow = true;
    world.scene.add(d);
    return d;
  }
  function chandelier(world, x, y, z, s, o = {}) {
    const g = new T.Group();
    const gm = mat({ color: '#b8923e', roughness: 0.32, metalness: 0.9 });
    g.add(new T.Mesh(new T.CylinderGeometry(0.02 * s, 0.02 * s, 1.2 * s, 6), gm).translateY(0.6 * s));
    g.add(new T.Mesh(lathe([[0, -0.25], [0.12, -0.2], [0.16, -0.05], [0.1, 0.05], [0.04, 0.1], [0, 0.12]].map(([r, h2]) => [r * s, h2 * s]), 14), gm));
    const bulbs = [];
    for (const [tier, r, n] of [[0, 0.62, 8], [0.28, 0.4, 6]]) {
      const ring = new T.Mesh(new T.TorusGeometry(r * s, 0.012 * s, 5, 32), gm);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = tier * s;
      g.add(ring);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + tier;
        bulbs.push({ x: x + Math.cos(a) * r * s, y: y + tier * s + 0.1 * s, z: z + Math.sin(a) * r * s, s: 0.16 * s, c: [1, 0.72, 0.4], a: 0.5 });
      }
    }
    g.position.set(x, y, z);
    world.scene.add(g);
    glows(world, bulbs);
    glows(world, bulbs.map((b) => Object.assign({}, b, { s: 0.045 * s, c: [1.8, 1.5, 1.1], a: 1 })));
    return g;
  }
  // an audience in rows: seated people with seat backs. rows: [{x, y, z, heading}] seat positions
  function audience(world, seats, o = {}) {
    const R = W3.rng(o.seed || 81);
    const people = [], backs = [];
    for (const q of seats) {
      backs.push(q);
      if (R() < (o.empty || 0.06)) continue;
      const rp = qr(R(), 12);
      const pl = pick(o.pals, R())(rp);
      const rh = R();
      const [hat, hatCol] = o.hats ? o.hats(qr(hh(rp * 31.7 + Math.floor(rh * 2)), 12), !!pl.dress, pl) : [null, null];
      people.push({ x: q.x, y: (q.y || 0) + (o.dy || 0), z: q.z, heading: q.heading + (R() - 0.5) * 0.25, pal: pl, pose: q.pose || o.pose || 'sit_lap', hat: hat || undefined, hatCol, s: 0.95 + R() * 0.08 });
    }
    if (o.backs !== false) seatBacks(world, backs, o.seatCol || '#6a1c18');
    // beyond a few hundred, the people furthest from where the cameras look become simple figures
    if (o.detail && people.length > o.detail.n) {
      const d = (q) => o.detail.pts.reduce((m, [x, z]) => Math.min(m, Math.hypot(q.x - x, q.z - z)), 1e9);
      people.sort((a, b) => d(a) - d(b));
      // the nearest in full, the next ones coarser, the rest as simple figures
      const nFull = o.detail.full || Math.round(o.detail.n * 0.45);
      for (let i = nFull; i < people.length; i++) people[i].lo = true;
      const far = people.splice(o.detail.n);
      const sitting = (q) => /sit|lap|lean|hands|back/.test(q.pose || '');
      farCrowd(world, far.map((q) => ({ x: q.x, y: (q.y || 0) - (sitting(q) ? 0.34 : 0), z: q.z, heading: q.heading, s: q.s, col: q.pal.tunic, skin: q.pal.skin, hair: q.pal.hair, hat: q.hat ? 1 : 0, hatCol: q.hatCol, sy: sitting(q) ? 0.8 : 1 })), { hats: 0 });
    }
    return crowd(world, people);
  }
  // seats on concentric arcs round a centre, rows rising
  function arcSeats(cx, cz, r0, rows, span, rise, o = {}) {
    const out = [];
    for (let r = 0; r < rows; r++) {
      const rad = r0 + r * (o.pitch || 1.0);
      const n = Math.floor((rad * span * 2) / (o.gap || 0.62));
      for (let i = 0; i <= n; i++) {
        const a = -span + (i / n) * span * 2 + (o.a0 || 0);
        if (o.aisles && o.aisles.some((q) => Math.abs(a - q) < 0.035)) continue;
        const x = cx + Math.sin(a) * rad, z = cz + Math.cos(a) * rad;
        out.push({ x, y: (o.y0 || 0) + r * rise, z, heading: Math.atan2(cx - x, cz - z) });
      }
    }
    return out;
  }
  // a stepped platform under rows of seats
  function tiers(world, cx, cz, r0, rows, span, rise, m, o = {}) {
    for (let r = 0; r < rows; r++) {
      const rad = r0 + r * (o.pitch || 1.0) - 0.45;
      const g = new T.CylinderGeometry(rad + (o.pitch || 1.0), rad + (o.pitch || 1.0), rise * (r + 1) + (o.y0 || 0), 48, 1, false, Math.PI / 2 - span - 0.05 + (o.a0 || 0), span * 2 + 0.1);
      const me = new T.Mesh(g, m);
      me.position.set(cx, (rise * (r + 1) + (o.y0 || 0)) / 2, cz);
      me.receiveShadow = true;
      world.scene.add(me);
    }
  }
  const DEPUTY = (r) => (r < 0.45 ? pal('army:de', r, { over: { tunic: pick(['#4c4e44', '#54564a', '#5a5040'], hh(r * 3)) } }) : pal('suit', r));
  const MP = (r) => pal(r < 0.8 ? 'suit' : 'army:uk', r, r < 0.8 ? {} : { shirt: '#8a8068' });
  const MPW = (r) => pal('dress', r, { col: pick(['#2a2a30', '#3a2a2e', '#2a3040'], hh(r * 5)) });

  /* ---------------------------------------------------------------- the House of Commons (and the Lords' chamber, 1941-50) */
  VENUES.chamber = (S) => {
    const lords = !!S.lords;
    const world = interiorWorld({ fov: 42, fog: '#14100c', fogD: 0.018, hemi: 0.3, sky: '#9a9488', ground: '#3a2a1a', far: 200 });
    const L = 16, D = 24, Hc = 11.5;
    const oak = panelMat({ wall: lords ? '#5a3a1e' : '#4a3220', kind: 'oak', bay: 0.9, Hc: 4.4, dado: 1.0, linenfold: true, gilt: lords });
    const upper = lords ? panelMat({ wall: '#6a4a26', kind: 'oak', bay: 1.4, Hc: 7.1, dado: 2.5, gilt: true }) : panelMat({ wall: '#5a4028', kind: 'oak', bay: 1.4, Hc: 7.1, dado: 2.5 });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 4.4, m: oak }, { y0: 4.4, y1: Hc, m: upper }],
      rail: 4.4,
      railMat: mat({ color: lords ? '#9a7a3a' : '#2a1a0e', metalness: lords ? 0.6 : 0, roughness: 0.4 }),
      ceil: lords ? '#4a3018' : '#3a2a1a',
      ceilMat: tmat(panelTex({ wall: lords ? '#5a3a1a' : '#3e2c1c', kind: 'oak', bay: 1.6, Hc: 1.6, rows: [[0.12, 1.48]], gilt: lords }), 1.6, { roughness: 0.6 }),
      floor: tmat(boardsTex('#3a2616', 12), 2, { roughness: 0.4 }),
      windows: [-7.5, -2.5, 2.5, 7.5].flatMap((z) => [
        { wall: 'left', x: -z, w: 2.2, h: 4.2, sill: 6.2, kind: 'casement', transoms: 4, frame: '#3a3228', curtains: 'none', view: ['fields', S.time === 'night' ? 'night' : 'day', {}], outDim: '#a8b0b8', viewDist: 4, weather: S.rain ? 'rain' : null },
        { wall: 'right', x: z, w: 2.2, h: 4.2, sill: 6.2, kind: 'casement', transoms: 4, frame: '#3a3228', curtains: 'none', view: ['fields', S.time === 'night' ? 'night' : 'day', {}], outDim: '#a8b0b8', viewDist: 4, weather: S.rain ? 'rain' : null },
      ]),
      doors: [{ wall: 'front', x: 0, w: 1.8, h: 3.0, open: 0.3, tone: '#3a2414' }],
    };
    buildRoom(world, R);
    const add = (m) => (world.scene.add(m), m);
    const leather = mat({ color: lords ? '#7a1e1c' : '#264a30', roughness: 0.55 });
    const wood = tmat(woodTex('#3a2414'), 0.6, { roughness: 0.4 });
    // five rising rows of benches each side, split by a gangway; the seated members
    const seatsG = [], seatsO = [];
    for (const sd of [-1, 1])
      for (let r = 0; r < 5; r++) {
        const x = sd * (2.3 + r * 0.95), y = r * 0.42;
        add(boxM(0.95, y + 0.02, 17, wood, x, (y + 0.02) / 2, -0.5));
        add(boxM(0.62, 0.14, 7.6, leather, x - sd * 0.05, y + 0.4, -4.6));
        add(boxM(0.62, 0.14, 7.6, leather, x - sd * 0.05, y + 0.4, 4.2));
        add(boxM(0.1, 0.5, 7.6, leather, x + sd * 0.36, y + 0.72, -4.6));
        add(boxM(0.1, 0.5, 7.6, leather, x + sd * 0.36, y + 0.72, 4.2));
        for (let k = 0; k < 26; k++) {
          const z = -8.2 + k * 0.62 + (k >= 12 ? 0.8 : 0);
          if (z > 8) break;
          (sd < 0 ? seatsG : seatsO).push({ x: x - sd * 0.05, y, z, heading: -sd * Math.PI / 2 });
        }
      }
    // galleries along both sides and over the bar
    const galM = tmat(woodTex('#3a2416'), 0.6, { roughness: 0.5 });
    for (const sd of [-1, 1]) {
      add(boxM(1.8, 0.3, 20, galM, sd * (L / 2 - 0.9), 4.4, 0));
      add(boxM(0.12, 0.9, 20, galM, sd * (L / 2 - 1.8), 4.95, 0));
    }
    add(boxM(L - 3.6, 0.3, 2.6, galM, 0, 4.4, D / 2 - 1.3));
    add(boxM(L - 3.6, 0.9, 0.12, galM, 0, 4.95, D / 2 - 2.6));
    const galSeats = [];
    for (const sd of [-1, 1]) for (let k = 0; k < 30; k++) galSeats.push({ x: sd * (L / 2 - 1.0), y: 4.55, z: -9 + k * 0.6, heading: -sd * Math.PI / 2 });
    for (let k = 0; k < 16; k++) galSeats.push({ x: -4.5 + k * 0.6, y: 4.55, z: D / 2 - 1.8, heading: Math.PI });
    // the Speaker's chair with its canopy; the Table with the dispatch boxes and the Mace
    const chairG = new T.Group();
    chairG.add(boxM(1.6, 0.5, 1.4, wood, 0, 0.25, 0));
    chairG.add(boxM(1.1, 2.2, 0.3, wood, 0, 1.6, -0.5));
    chairG.add(boxM(1.3, 0.2, 1.0, wood, 0, 2.8, -0.2));
    const canM = lords ? mat({ color: '#7a5a26', metalness: 0.55, roughness: 0.5 }) : wood;
    chairG.add(boxM(1.5, 1.3, 1.1, canM, 0, 3.55, -0.25));
    chairG.add(boxM(1.7, 0.18, 1.3, canM, 0, 4.25, -0.25));
    for (const sx of [-0.65, 0, 0.65]) {
      const pn = new T.Mesh(new T.ConeGeometry(0.1, 0.9, 4), canM);
      pn.position.set(sx, 4.8, -0.25);
      chairG.add(pn);
    }
    chairG.add(boxM(0.9, 0.12, 0.8, leather, 0, 0.9, 0));
    place(world, chairG, 0, -10.2, 0);
    if (lords) {
      // the Throne and its gilded canopy behind the Speaker's chair
      const gold = mat({ color: '#8a6a2e', metalness: 0.55, roughness: 0.5 });
      const goldP = panelMat({ wall: '#6a4c22', kind: 'paint', bay: 0.55, Hc: 7, dado: 1.2, gilt: true });
      const th = new T.Group();
      th.add(boxM(4.4, 7, 0.3, goldP, 0, 3.5 + 1.2, 0));
      th.add(boxM(5, 0.4, 1.6, gold, 0, 8.4, 0.6));
      th.add(boxM(3, 1.2, 1.2, mat({ color: '#7a1e1c', roughness: 0.6 }), 0, 0.6, 0.6));
      for (let i = -3; i <= 3; i++) th.add(new T.Mesh(new T.ConeGeometry(0.12, 1.4, 4), gold).translateX(i * 0.7).translateY(9.3).translateZ(0.6));
      place(world, th, 0, -D / 2 + 0.2, 0);
    }
    const tb = new T.Group();
    tb.add(boxM(1.9, 0.9, 4.2, wood, 0, 0.45, 0));
    tb.add(boxM(2.0, 0.04, 4.3, mat({ color: '#2a3a2a', roughness: 0.8 }), 0, 0.92, 0));
    const brass = mat({ color: '#b89a4a', metalness: 0.9, roughness: 0.3 });
    for (const sx of [-1, 1]) tb.add(boxM(0.5, 0.22, 0.35, wood, sx * 0.62, 1.05, 1.5), boxM(0.52, 0.03, 0.37, brass, sx * 0.62, 1.17, 1.5));
    const mace = new T.Mesh(new T.CylinderGeometry(0.04, 0.05, 1.5, 10), mat({ color: '#d8b050', metalness: 1, roughness: 0.25 }));
    mace.rotation.z = Math.PI / 2;
    mace.position.set(0, 1.05, 2.0);
    tb.add(mace);
    for (let i = 0; i < 8; i++) {
      const pp = new T.Mesh(new T.PlaneGeometry(0.21, 0.3), new T.MeshStandardMaterial({ map: paperTex(i).map, roughness: 0.9 }));
      pp.rotation.x = -Math.PI / 2;
      pp.rotation.z = hh(i) - 0.5;
      pp.position.set((hh(i * 3) - 0.5) * 1.4, 0.945, (hh(i * 5) - 0.5) * 3);
      tb.add(pp);
    }
    place(world, tb, 0, -5.2, 0);
    // clerks at the table in wigs and gowns
    const clerk = { tunic: '#141414', trousers: '#141414', boots: '#111', skin: '#d2ac96', hair: '#e0dcd4', coat: true };
    crowd(world, [-0.55, 0.55].map((x) => ({ x, y: 0, z: -7.7, heading: 0, pal: clerk, pose: 'sit_lap' })).concat([{ x: 0, y: 0.5, z: -10.0, heading: 0, pal: Object.assign({}, clerk, { hair: '#e8e4dc' }), pose: 'sit_lap' }]));
    // the speaker at the dispatch box (or on his feet in the benches)
    const sp = S.at || 'box';
    const spk = S.speaker;
    let spos;
    if (sp === 'box') spos = { x: -1.2, y: 0, z: -3.7, heading: Math.PI / 2 };
    else if (sp === 'oppbox') spos = { x: 1.2, y: 0, z: -3.7, heading: -Math.PI / 2 };
    else if (sp === 'back') spos = { x: -4.2, y: 1.26, z: 3.0, heading: Math.PI / 2 };
    else spos = { x: 4.2, y: 1.26, z: 3.0, heading: -Math.PI / 2 };
    const near = (q) => Math.hypot(q.x - spos.x, q.z - spos.z) < 0.5 && Math.abs((q.y || 0) - spos.y) < 0.3;
    const stand = S.stand ? S.stand : null;
    const hatsNone = () => [null, null];
    const benchPals = [MP, MP, MP, MP, MPW];
    const cheerP = (list, sd) => (S.cheer ? list.map((q, i) => (hh(i * 3.7 + sd) < 0.7 ? Object.assign({}, q, { pose: hh(i * 5.3 + sd) < 0.5 ? 'wave' : 'cheer', y: q.y }) : q)) : list);
    audience(world, cheerP(seatsG.filter((q) => !near(q)), 1), { pals: benchPals, hats: hatsNone, seed: 83, backs: false, empty: S.empty || 0.08, dy: 0 });
    audience(world, cheerP(seatsO.filter((q) => !near(q)), 2), { pals: benchPals, hats: hatsNone, seed: 85, backs: false, empty: S.empty || 0.1 });
    audience(world, galSeats, { pals: [MP, MPW, (r) => pal('coat', r)], hats: hatsNone, seed: 87, backs: false, empty: 0.15, pose: 'stand' });
    // members standing at the bar
    const barP = [];
    for (let k = 0; k < 14; k++) barP.push({ x: -2.6 + k * 0.42 + hh(k) * 0.2, z: 8.6 + hh(k * 3) * 0.8, heading: Math.PI + (hh(k * 5) - 0.5) * 0.6, pal: MP(hh(k * 7)), pose: pick(['fold', 'stand', 'clasp', 'pockets'], hh(k * 9)) });
    crowd(world, barP);
    const castL = [Object.assign({ id: spk, pose: 'stand', speakPose: 'gesture' }, spos)];
    if (S.second) castL.push(Object.assign({ id: S.second, pose: 'sit_lap' }, S.secondPose ? { custom: S.secondPose } : {}, S.secondAt || { x: -2.3, y: 0, z: -2.8, heading: Math.PI / 2 }));
    household(world, castL, S);
    world.speaker3 = world.people3.find((r) => r.q.id === spk);
    world.plate = { dist: 3.2, fov: 36, side: 0.8 };
    // light: lanterns hung from the ceiling, the windows high up, the table lit
    for (const z of [-7, 0, 7]) {
      const lg = new T.Group();
      lg.add(boxM(0.5, 0.9, 0.5, mat({ color: '#8a7a60', emissive: '#ffb060', emissiveIntensity: S.mourning ? 0.25 : 0.42 }), 0, 0, 0));
      lg.add(cyM(0.015, 0.015, 3, mat({ color: '#1a1a1a' }), 0, 1.9, 0));
      lg.position.set(0, Hc - 3.6, z);
      add(lg);
      glows(world, [{ x: 0, y: Hc - 3.6, z, s: 1.5, c: [1, 0.72, 0.4], a: S.mourning ? 0.2 : 0.32 }]);
      pointAt(world, '#ffd0a0', [0, Hc - 3.8, z], S.mourning ? 0.9 : 1.5, 5);
    }
    const key = spotAt(world, '#ffe0b8', [0, Hc - 0.5, 3], [0, 0.5, -2.5], S.mourning ? 1.6 : 2.4, { angle: 0.62, pen: 0.8, shadow: true, near: 2, far: 30, map: 2048 });
    void key;
    if (S.time !== 'night') for (const sd of [-1, 1]) spotAt(world, '#c8d2e0', [sd * (L / 2 + 3), 10, 0], [-sd * 2, 0.5, 0], 1.2, { angle: 0.9, pen: 1 });
    world.hemi.intensity = 0.35;
    roomEnv(world, [0, 3, 0], 0.5);
    world.shots = cams([
      [[0.6, 7.2, 11.2], [0.4, 7.0, 10.4], [-0.6, 1.2, -5.5], [-0.6, 1.2, -6.0], 42],
      [[2.6, 1.55, 0.5], [2.55, 1.55, 0.1], [-2.5, 1.6, -4.5], [-2.6, 1.6, -4.8], 38],
      [[0.4, 1.3, 7.2], [0.35, 1.3, 6.6], [0, 1.6, -10], [0, 1.7, -10], 30],
    ]);
    world.react = cams([[[0.3, 3.4, -9.0], [0.2, 3.35, -8.6], [0.2, 1.1, 8], [0.2, 1.1, 8], 46]]);
    if (S.mourning) world.grade = { sat: 0.35, contrast: 1.2, stint: [-0.01, 0, 0.02] };
    // a spoken line from the benches: the view across the floor at the speaker
    if (sp === 'back' || sp === 'oppback') world.shots[1] = { P: [-spos.x * 0.75, 1.7, spos.z - 3.5], to: [-spos.x * 0.72, 1.7, spos.z - 3.2], L: [spos.x, spos.y + 1.5, spos.z], Lto: [spos.x, spos.y + 1.5, spos.z + 0.3], fov: 36 };
    if (!world.grade) world.grade = { sat: 0.55 };
    return world;
  };

  /* ---------------------------------------------------------------- theatres and assembly halls
     S.style: kroll (Reichstag in the Kroll Opera), capitol (House of Representatives),
     central (Central Hall Westminster), sfopera (San Francisco, the Charter), chaillot (UN, 1948) */
  VENUES.hall = (S) => {
    const st = S.style || 'kroll';
    const world = interiorWorld({ fov: 42, fog: '#120e0a', fogD: 0.012, hemi: 0.3, sky: '#8a847a', ground: '#2a1c12', far: 300 });
    const add = (m) => (world.scene.add(m), m);
    const gym = st === 'gym';
    const L = st === 'capitol' ? 34 : 30, D = 40, Hc = st === 'central' ? 22 : gym ? 14 : 17;
    const wallCol = { kroll: '#6a5a44', capitol: '#b8b09c', central: '#a89c84', sfopera: '#8a7a5e', chaillot: '#7a8078', gym: '#6a4a3a' }[st];
    const wallM = gym ? tmat(brickTex('#6e4434', '#8a8070', { soot: 0.1 }), 2.1, { roughness: 0.9, bump: 0.5 }) : st === 'chaillot' ? tmat(plasterTex('#8a9088', 1), 3, { roughness: 0.8 }) : panelMat({ wall: wallCol, kind: 'paint', bay: 2.4, Hc: 8, dado: 1.2, fieldCol: shade(wallCol, 0.92), gilt: st !== 'chaillot' });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: wallM }],
      ceil: gym ? '#2e2c2a' : shade(wallCol, 0.8),
      ceilMat: gym ? tmat(boardsTex('#4a3a2a', 10), 2.5, { roughness: 0.8 }) : tmat(panelTex({ wall: shade(wallCol, 0.85), kind: 'paint', bay: 3, Hc: 3, rows: [[0.2, 2.8]], gilt: st !== 'chaillot' }), 3, { roughness: 0.8 }),
      floor: gym ? tmat(boardsTex('#7a5a3a', 14), 2, { roughness: 0.35 }) : tmat(feltTex(st === 'chaillot' ? '#3a3a40' : '#4a1a18'), 1.5, { roughness: 1 }),
      skirt: false,
      cornice: !gym,
      windows: gym ? [-12, -4, 4, 12].flatMap((z) => [
        { wall: 'left', x: -z, w: 3.2, h: 3.6, sill: 8.5, kind: 'casement', transoms: 3, frame: '#3a3228', curtains: 'none', view: ['fields', 'day', {}], outDim: '#c8ccd0', viewDist: 4 },
        { wall: 'right', x: z, w: 3.2, h: 3.6, sill: 8.5, kind: 'casement', transoms: 3, frame: '#3a3228', curtains: 'none', view: ['fields', 'day', {}], outDim: '#c8ccd0', viewDist: 4 },
      ]) : [],
      doors: [],
    };
    buildRoom(world, R);
    // the stage (platform) at the -z end behind a proscenium
    const stageZ = -D / 2 + 7, stageH = st === 'capitol' ? 0 : 1.2;
    const wood = tmat(woodTex('#3a2414'), 0.8, { roughness: 0.45 });
    if (stageH) {
      add(boxM(L, stageH, 7, tmat(boardsTex('#4a3220'), 2, { roughness: 0.5 }), 0, stageH / 2, -D / 2 + 3.5));
      add(boxM(L, stageH, 0.1, mat({ color: '#1a120c' }), 0, stageH / 2, stageZ + 0.02, false));
    }
    const prosc = st === 'kroll' || st === 'sfopera' || st === 'central';
    if (gym) {
      // steel roof trusses; the platform hung with bunting and the flag
      const steel = mat({ color: '#2a2a28', roughness: 0.6, metalness: 0.5 });
      for (let z = -16; z <= 16; z += 6.4) {
        add(boxM(L, 0.35, 0.25, steel, 0, Hc - 1.4, z, false));
        for (let x = -12; x <= 12; x += 3) {
          const d = boxM(0.1, 2.0, 0.1, steel, x, Hc - 0.7, z, false);
          d.rotation.z = (x / 3) % 2 ? 0.7 : -0.7;
          add(d);
        }
      }
      const fl = hangingFlag('us', 8, 4.4, { amp: 0.05, folds: 6 });
      fl.position.set(0, stageH + 4.4, -D / 2 + 0.35);
      add(fl);
      bunting(world, [-L / 2 + 1, stageH + 1.1, stageZ + 0.1], [L / 2 - 1, stageH + 1.1, stageZ + 0.1], { sag: 0.25, cols: ['#8a1c1e', '#d8d4c8', '#1c2a5a'] });
      drape(world, L - 2, stageH, mat({ color: '#1c2a4a', roughness: 0.9, side: T.DoubleSide }), 0, 0, stageZ + 0.08, 0, { folds: 30, amp: 0.05 });
      // daylight from the high windows and the hanging lamps over the floor
      for (const sd of [-1, 1]) spotAt(world, '#d8dce4', [sd * (L / 2 + 5), Hc + 3, 0], [-sd * 4, 0, 2], 1.3, { angle: 0.75, pen: 1 });
      for (const z of [-6, 6]) {
        spotAt(world, '#ffe4c0', [0, Hc - 2.2, z], [0, 0, z + 1], 1.1, { angle: 1.1, pen: 1 });
        glows(world, [{ x: 0, y: Hc - 2.1, z, s: 1.0, c: [1, 0.85, 0.6], a: 0.35 }]);
      }
    }
    const goldM = mat({ color: '#b8923e', metalness: 0.8, roughness: 0.35 });
    if (prosc) {
      const pm = panelMat({ wall: shade(wallCol, 0.8), kind: 'paint', bay: 2, Hc: Hc, dado: 1.5, gilt: true });
      add(boxM(5, Hc, 1.2, pm, -L / 2 + 2.5, Hc / 2, stageZ));
      add(boxM(5, Hc, 1.2, pm, L / 2 - 2.5, Hc / 2, stageZ));
      add(boxM(L, Hc - 12, 1.2, pm, 0, 12 + (Hc - 12) / 2, stageZ));
      add(boxM(L - 10, 0.35, 1.3, goldM, 0, 12, stageZ));
      for (const sx of [-1, 1]) add(boxM(0.35, 12, 1.3, goldM, sx * (L / 2 - 5), 6, stageZ));
    }
    // backdrop by style (plain cloth: no emblems of the regime)
    const backZ = -D / 2 + 0.3;
    if (st === 'kroll') {
      drape(world, L - 10, 11.5, mat({ color: '#34343a', roughness: 0.9, side: T.DoubleSide }), 0, stageH, backZ, 0, { folds: 22, amp: 0.18 });
      drape(world, 4.2, 12, mat({ color: '#5a1614', roughness: 0.8, side: T.DoubleSide }), -L / 2 + 7.6, 0, stageZ - 0.8, 0, { folds: 5 });
      drape(world, 4.2, 12, mat({ color: '#5a1614', roughness: 0.8, side: T.DoubleSide }), L / 2 - 7.6, 0, stageZ - 0.8, 0, { folds: 5 });
      // the presidium: a long raised desk, the government bench below it
      add(boxM(10, 1.5, 1.2, wood, 0, stageH + 0.75, -D / 2 + 2.6));
      add(boxM(12, 0.05, 1.3, mat({ color: '#2a1a10', roughness: 0.5 }), 0, stageH + 1.52, -D / 2 + 2.6));
      add(boxM(14, 0.8, 0.8, wood, 0, stageH + 0.4, -D / 2 + 4.6));
    } else if (st === 'capitol') {
      const marble = tmat(ashlarTex('#a8a090', { bw: 1.2, bh: 0.6, vary: 0.05 }), 4, { roughness: 0.55 });
      add(boxM(10, 1.0, 3.2, marble, 0, 0.5, -D / 2 + 3.2));
      add(boxM(7, 1.0, 2.2, marble, 0, 1.5, -D / 2 + 2.4));
      add(boxM(4.2, 1.0, 1.4, marble, 0, 2.5, -D / 2 + 1.8));
      const fl = hangingFlag('us', 9, 5.2, { amp: 0.04, folds: 6 });
      fl.position.set(0, 7.0, -D / 2 + 0.35);
      add(fl);
      for (const sx of [-1, 1]) add(boxM(1.2, Hc, 1.2, marble, sx * 7, Hc / 2, -D / 2 + 0.7));
    } else if (st === 'central') {
      // the organ: rows of pipes above the platform
      const pipeM = mat({ color: '#b8a878', metalness: 0.8, roughness: 0.35 });
      for (let i = 0; i < 44; i++) {
        const hgt = 3 + Math.sin((i / 43) * Math.PI) * 4 + (i % 3) * 0.4;
        add(cyM(0.12, 0.12, hgt, pipeM, -8 + i * 0.37, stageH + 3 + hgt / 2, -D / 2 + 0.8));
      }
      add(boxM(18, 3, 1.2, wood, 0, stageH + 1.5, -D / 2 + 1.2));
    } else if (st === 'sfopera') {
      drape(world, L - 10, 11.5, mat({ color: '#3a5a8a', roughness: 0.85, side: T.DoubleSide }), 0, stageH, backZ, 0, { folds: 16, amp: 0.12 });
      // the flags of the United Nations in a crescent round the stage
      const nats = ['us', 'uk', 'su', 'cn', 'fr', 'nl', 'be', 'no', 'gr', 'br', 'ca', 'au', 'nz', 'mx', 'ph', 'cz', 'yu', 'tr', 'pl'];
      for (let i = 0; i < 24; i++) {
        const a = -1.15 + (i / 23) * 2.3;
        const f = new T.Group();
        f.add(cyM(0.025, 0.03, 3.6, goldM, 0, 1.8, 0));
        const fg = hangingFlag(nats[i % nats.length], 0.9, 1.3, { vertical: false, amp: 0.02, folds: 2 });
        fg.position.set(0.47, 2.9, 0);
        f.add(fg);
        f.position.set(Math.sin(a) * 9, stageH, -D / 2 + 1.8 + (1 - Math.cos(a)) * 5.5);
        f.rotation.y = -a * 0.6;
        add(f);
      }
    } else if (st === 'chaillot') {
      drape(world, 16, 9, mat({ color: '#3a4c56', roughness: 0.9, side: T.DoubleSide }), 0, stageH, backZ, 0, { folds: 14, amp: 0.08 });
      const em = new T.Mesh(new T.CircleGeometry(1.6, 48), new T.MeshStandardMaterial({ map: flagTex('un').map, color: '#7a8a96', roughness: 0.7 }));
      // the high lights of the modern hall: rows of ceiling lamps over the delegations
      const cl = [];
      for (let z = -10; z <= 14; z += 4) for (let x = -12; x <= 12; x += 4) cl.push({ x, y: Hc - 0.3, z, s: 0.9, c: [1, 0.92, 0.78], a: 0.45 });
      glows(world, cl);
      for (const z of [-6, 3, 12]) spotAt(world, '#fff2e0', [0, Hc - 0.5, z], [0, 0, z + 0.5], 1.5, { angle: 1.1, pen: 1 });
      em.position.set(0, stageH + 6, backZ + 0.3);
      em.scale.set(1.6, 1, 1);
      add(em);
      add(boxM(12, 1.1, 1.2, tmat(woodTex('#6a4a2a'), 0.8, { roughness: 0.4 }), 0, stageH + 0.55, -D / 2 + 3.2));
    }
    // the speaker's rostrum front centre, microphones on it
    const rz = st === 'capitol' ? -D / 2 + 4.9 : stageZ - 1.3;
    const ry = st === 'capitol' ? 1.0 : stageH;
    const lec = lectern({ w: 1.0, tone: '#3a2414' });
    place(world, lec, 0, rz, 0, ry);
    const mic = micStand(st === 'capitol' || st === 'sfopera' ? 'cluster' : 'cluster', { h: 0.25, n: st === 'capitol' ? 7 : 4, plates: st === 'capitol' ? ['NBC', 'CBS', 'MBS', 'NBC'] : null });
    place(world, mic, 0, rz + 0.18, 0, ry + 1.12);
    // the audience in the stalls (arcs), galleries in a horseshoe
    const cz0 = rz - 2;
    const rows = st === 'chaillot' ? 12 : 16;
    const seats = arcSeats(0, cz0, st === 'capitol' ? 7 : 6.5, rows, st === 'capitol' ? 0.9 : 0.78, st === 'chaillot' ? 0.32 : 0.12, { aisles: [-0.3, 0.3], gap: st === 'chaillot' ? 0.9 : 0.62, pitch: st === 'chaillot' ? 1.2 : 1.0 });
    const BROWN = (r) => pal('army:de', r, { over: { tunic: pick(['#6a4a2a', '#724e2c', '#5e4226'], hh(r * 3)), trousers: pick(['#2a2622', '#5a4028'], hh(r * 7)) }, shirt: '#7a5a38' });
    const GOWN = (r) => ({ tunic: '#121214', trousers: '#121214', boots: '#0c0c0c', skin: pick(['#c49a80', '#d2ac96', '#c8a088', '#b8927a'], hh(r * 5)), hair: pick(['#15110d', '#3a2a1e', '#6a5038'], hh(r * 7)), coat: true, collarShirt: true, shirt: '#d8d4c8' });
    const pals = gym ? [GOWN, GOWN, GOWN, (r) => pal('suit', r), (r) => pal('lightdress', r)] : st === 'kroll' ? (S.brown ? [BROWN, BROWN, DEPUTY] : [DEPUTY, DEPUTY, (r) => pal('suit', r)]) : st === 'capitol' ? [(r) => pal('suit', r), (r) => pal('suit', r), (r) => pal('dress', r, { col: '#2a2a30' })] : st === 'central' ? [(r) => pal('suit', r), (r) => pal('suit', r), (r) => pal('dress', r)] : [(r) => pal('suit', r), (r) => pal('suit', r), (r) => pal('army:us', r, { shirt: '#7a6c4c' }), (r) => pal('dress', r, { col: '#2a2a3a' })];
    if (st === 'chaillot') {
      // delegation desks instead of seats
      const desks = [];
      for (const q of seats) desks.push(q);
      const dm = new T.InstancedMesh(new T.BoxGeometry(0.85, 0.75, 0.5), tmat(woodTex('#6a4a2a'), 0.8, { roughness: 0.45 }), desks.length);
      desks.forEach((q, i) => dm.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(q.x + Math.sin(q.heading) * 0.55, (q.y || 0) + 0.375, q.z + Math.cos(q.heading) * 0.55), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), q.heading), new T.Vector3(1, 1, 1))));
      dm.castShadow = dm.receiveShadow = true;
      add(dm);
      tiers(world, 0, cz0, 6.5, rows, 0.78, 0.32, mat({ color: '#3a3a40', roughness: 0.9 }), { pitch: 1.2 });
    }
    const aud = audience(world, seats.filter((q) => Math.abs(q.x) < L / 2 - 1 && q.z < D / 2 - 1), { pals, hats: gym ? (r, w, p) => (p.tunic === '#121214' ? ['mortar', '#141416'] : [null, null]) : () => [null, null], seed: 91, seatCol: st === 'capitol' ? '#3a2a1e' : st === 'chaillot' ? '#2a2a30' : gym ? '#4a3a2a' : '#6a1c18', backs: st !== 'chaillot', empty: 0.05, detail: { n: 380, pts: [[0, rz + 5], [-5, -4]] } });
    void aud;
    // horseshoe galleries
    const galM = panelMat({ wall: shade(wallCol, 0.75), kind: 'paint', bay: 1.2, Hc: 1.1, dado: 0.5, gilt: true });
    const galRows = [];
    for (const [gy, gr] of [[5.5, 15.5], [9.5, 16.5]]) {
      if ((st === 'chaillot' || gym) && gy > 6) continue;
      const span = 1.05;
      const pg = new T.CylinderGeometry(gr, gr, 1.1, 48, 1, true, Math.PI / 2 + Math.PI - span, span * 2);
      const pm = new T.Mesh(pg, new T.MeshStandardMaterial({ map: galM.map, color: '#ffffff', roughness: 0.7, side: T.DoubleSide }));
      pm.position.set(0, gy + 0.55, cz0 + 1);
      pm.rotation.y = Math.PI;
      add(pm);
      const fl = new T.Mesh(new T.RingGeometry(gr, gr + 3, 48, 1, Math.PI / 2 - span, span * 2), mat({ color: '#2a1a14', roughness: 0.9, side: T.DoubleSide }));
      fl.rotation.x = -Math.PI / 2;
      fl.position.set(0, gy, cz0 + 1);
      add(fl);
      galRows.push(...arcSeats(0, cz0 + 1, gr + 0.6, 2, span * 0.92, 0.45, { y0: gy, gap: 0.65, pitch: 1.0 }));
    }
    audience(world, galRows.filter((q) => Math.abs(q.x) < L / 2 - 0.5 && q.z < D / 2 - 0.5), { detail: { n: 90, pts: [[-8, 0]] }, pals, hats: () => [null, null], seed: 93, seatCol: '#6a1c18', empty: 0.12 });
    // chandelier or ceiling lights; a dome at Central Hall
    if (st === 'central') {
      const dome = new T.Mesh(new T.SphereGeometry(13, 40, 16, 0, TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({ map: panelTex({ wall: '#a09a88', kind: 'paint', bay: 2, Hc: 2, rows: [[0.2, 1.8]] }).map, side: T.BackSide, roughness: 0.8 }));
      dome.position.set(0, Hc - 1, 2);
      dome.scale.set(1, 0.45, 1);
      add(dome);
    }
    if (st === 'sfopera' || st === 'kroll' || st === 'central') chandelier(world, 0, Hc - 3.5, 4, 3.2);
    // lights: the platform floodlit, the house lights warm and dimmer
    const lx = st === 'capitol' ? 0 : 0;
    spotAt(world, '#fff0dc', [6, 9, rz + 12], [lx, ry + 1.5, rz], 2.4, { angle: 0.17, pen: 0.6, shadow: true, near: 4, far: 40, map: 1024 });
    spotAt(world, '#ffe8d0', [-7, 9, rz + 10], [lx, ry + 1.2, rz - 1.0], 0.9, { angle: 0.3, pen: 0.8 });
    spotAt(world, '#ffe0c0', [0, Hc - 0.5, cz0 + 8], [0, 0, cz0 + 9], 1.3, { angle: 1.0, pen: 1 });
    spotAt(world, '#ffd8b0', [0, Hc - 1, rz + 2], [0, stageH, -D / 2 + 3], 0.45, { angle: 0.8, pen: 1 });
    pointAt(world, '#ffd8a8', [0, Hc - 3, cz0 + 5], 0.8, 8);
    pointAt(world, '#ffd8a8', [0, 6, -D / 2 + 3], 1.2, 4);
    world.hemi.intensity = 0.32;
    // the speaker at the rostrum; others on the platform
    const castL = [{ id: S.speaker, x: 0, y: ry, z: rz - 0.45, heading: 0, pose: 'behind', speakPose: 'gesture' }];
    if (S.second) castL.push(Object.assign({ id: S.second, pose: 'sit_lap' }, S.secondAt || { x: 0, y: stageH + 1.5, z: -D / 2 + 2.0, heading: 0 }));
    household(world, castL, S);
    world.speaker3 = world.people3.find((r) => r.q.id === S.speaker);
    world.plate = { dist: 4.5, fov: 34, lift: -0.2, side: 1.0 };
    // the platform party / presidium
    if (st !== 'chaillot') {
      const party = [];
      const pz = st === 'capitol' ? -D / 2 + 2.4 : -D / 2 + 4.0;
      const py = st === 'capitol' ? 2.0 : stageH;
      for (let i = 0; i < 12; i++) {
        const x = -5.5 + i * 1.0;
        if (Math.abs(x) < 0.8 && st === 'capitol') continue;
        party.push({ x, y: py, z: pz, heading: 0, pal: st === 'kroll' ? DEPUTY(hh(i * 3)) : pal('suit', hh(i * 3)), pose: 'sit_lap' });
      }
      crowd(world, party);
      seatBacks(world, party, '#3a2414');
    }
    roomEnv(world, [0, 4, 0], 0.5);
    const sy = ry + 1.55;
    world.shots = cams([
      [[-7.5, 7.2, -1.0], [-6.8, 7.0, -2.0], [0, sy, rz - 1], [0, sy, rz - 1.2], 40],
      [[3.4, 1.8, rz + 9], [3.0, 1.85, rz + 8.4], [0, sy + 0.1, rz], [0, sy + 0.1, rz], 34],
      [[-4.2, ry + 2.0, rz - 0.9], [-4.0, ry + 2.0, rz - 0.7], [4, ry + 0.4, rz + 10], [4, ry + 0.4, rz + 10.5], 42],
    ]);
    world.react = cams([[[0.8, ry + 2.6, rz - 1.2], [0.6, ry + 2.55, rz - 1.0], [0, 1.2, rz + 14], [0, 1.2, rz + 15], 44]]);
    // the camera pulls back from the rostrum over the rows into the dark of the house
    if (S.pull) world.shots.unshift({ P: [0.8, sy + 0.3, rz + 5], to: [-1.5, 7.5, 2], L: [0, sy, rz], Lto: [0, sy - 0.6, rz], fov: 32, fovTo: 44 });
    world.grade = { sat: 0.55 };
    return world;
  };

  // a long table set for a banquet (cloth, plates, glasses) with sitters on both sides
  function banquetRow(world, x, z0, z1, o = {}) {
    const len = z1 - z0, zc = (z0 + z1) / 2;
    const cl = o.cloth || tmat(linenTex(), 1, { roughness: 0.9, color: '#b8b2a6' });
    world.scene.add(boxM(o.w || 1.1, 0.05, len, cl, x, 0.76, zc));
    for (const sx of [-1, 1]) world.scene.add(boxM(0.02, 0.3, len, cl, x + sx * ((o.w || 1.1) / 2 + 0.01), 0.62, zc, false));
    const n = Math.floor(len / 0.62);
    const seats = [];
    const plates = [], glasses = [];
    for (let i = 0; i < n; i++) {
      const z = z0 + 0.31 + i * 0.62;
      for (const sx of [-1, 1]) {
        seats.push({ x: x + sx * ((o.w || 1.1) / 2 + 0.42), y: 0, z, heading: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
        plates.push([x + sx * 0.3, z]);
        glasses.push([x + sx * 0.22, z + 0.18]);
      }
    }
    const pm = new T.InstancedMesh(new T.CylinderGeometry(0.12, 0.12, 0.012, 20), mat({ color: '#e0dcd2', roughness: 0.25 }), plates.length);
    plates.forEach(([px, pz], i) => pm.setMatrixAt(i, new T.Matrix4().makeTranslation(px, 0.79, pz)));
    world.scene.add(pm);
    const gm = new T.InstancedMesh(lathe([[0, 0], [0.035, 0], [0.006, 0.01], [0.004, 0.09], [0.03, 0.1], [0.04, 0.17], [0.041, 0.171]], 10), new T.MeshStandardMaterial({ color: '#c8d0d0', roughness: 0.05, transparent: true, opacity: 0.4, depthWrite: false }), glasses.length);
    glasses.forEach(([px, pz], i) => gm.setMatrixAt(i, new T.Matrix4().makeTranslation(px, 0.785, pz)));
    world.scene.add(gm);
    return seats;
  }
  // a statue on a plinth: a baked figure in marble
  function statue(world, x, z, ry, o = {}) {
    const marble = { tunic: '#aaa69e', trousers: '#a4a098', boots: '#9e9a92', skin: '#aeaaa2', hair: '#a4a098', coat: true, face: false };
    world.scene.add(boxM(1.2, 1.6, 1.2, mat({ color: o.plinth || '#6a655c', roughness: 0.6 }), x, 0.8, z));
    crowd(world, [{ x, y: 1.6, z, heading: ry, pal: marble, pose: o.pose || 'rest', s: 1.25 }], { shadows: true });
  }

  /* ---------------------------------------------------------------- Munich, the Bürgerbräukeller, 8 November 1939 */
  VENUES.beerhall = (S) => {
    const world = interiorWorld({ fov: 42, fog: '#1a140e', fogD: 0.03, hemi: 0.3, sky: '#8a7a64', ground: '#2a1c10', far: 150 });
    const add = (m) => (world.scene.add(m), m);
    const L = 26, D = 34, Hc = 9.5;
    const pan = panelMat({ wall: '#3a2616', kind: 'oak', bay: 1.2, Hc: 3.2, dado: 1.0 });
    const pl = tmat(plasterTex('#a08a64', 3), 2, { roughness: 0.95 });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 3.2, m: pan }, { y0: 3.2, y1: Hc, m: pl }],
      rail: 3.2,
      ceil: '#6a5a44',
      ceilMat: tmat(panelTex({ wall: '#4a3420', kind: 'oak', bay: 2.4, Hc: 2.4, rows: [[0.2, 2.2]] }), 2.4, { roughness: 0.7 }),
      floor: tmat(boardsTex('#4a3220', 8), 2, { roughness: 0.7 }),
      windows: [-10, -3, 4, 11].flatMap((z) => [
        { wall: 'left', x: -z, w: 1.8, h: 2.6, sill: 5.0, kind: 'casement', transoms: 3, frame: '#3a2a1a', curtains: 'none', view: ['berlin', 'night', {}], viewDist: 4 },
        { wall: 'right', x: z, w: 1.8, h: 2.6, sill: 5.0, kind: 'casement', transoms: 3, frame: '#3a2a1a', curtains: 'none', view: ['berlin', 'night', {}], viewDist: 4 },
      ]),
      doors: [{ wall: 'front', x: 0, w: 2.2, h: 2.8, open: 0.2, tone: '#3a2414' }],
    };
    buildRoom(world, R);
    const wood = tmat(woodTex('#3a2414'), 0.8, { roughness: 0.5 });
    // the side galleries on heavy pillars; the great pillar behind the rostrum
    for (const sx of [-1, 1]) {
      add(boxM(3.2, 0.4, D - 4, wood, sx * (L / 2 - 1.6), 4.2, 1));
      add(boxM(0.12, 1.0, D - 4, wood, sx * (L / 2 - 3.2), 4.9, 1));
      for (let z = -12; z <= 14; z += 6.5) add(boxM(0.7, 4.2, 0.7, pan, sx * (L / 2 - 3.2), 2.1, z));
    }
    add(boxM(2.6, Hc, 2.6, pan, 0, Hc / 2, -D / 2 + 1.8));
    // plain banners hung from the galleries and the end wall
    const ban = mat({ color: '#5a1814', roughness: 0.85, side: T.DoubleSide });
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) drape(world, 1.2, 3.2, ban, sx * (L / 2 - 3.25), 0.9, -10 + i * 6, sx * Math.PI / 2, { folds: 2, amp: 0.05 });
    drape(world, 3.2, 6.5, ban, -4.2, 1.2, -D / 2 + 0.2, 0, { folds: 3 });
    drape(world, 3.2, 6.5, ban, 4.2, 1.2, -D / 2 + 0.2, 0, { folds: 3 });
    // the platform and the rostrum
    add(boxM(10, 0.8, 4.5, wood, 0, 0.4, -D / 2 + 4.8));
    const lec = lectern({ w: 1.0 });
    place(world, lec, 0, -D / 2 + 5.6, 0, 0.8);
    place(world, micStand('cluster', { h: 0.25, n: 3 }), 0, -D / 2 + 5.8, 0, 1.92);
    // the long tables, beer mugs, the old guard at their places
    const seats = [];
    const beer = mat({ color: '#9a9284', roughness: 0.6 });
    const mugs = [];
    for (let k = 0; k < 7; k++) {
      const x = -8.1 + k * 2.7;
      world.scene.add(boxM(0.9, 0.06, 20, wood, x, 0.76, 1.5));
      for (const sz of [-8.5, 1.5, 11.5]) for (const sx of [-0.4, 0.4]) world.scene.add(boxM(0.08, 0.73, 0.08, wood, x + sx, 0.365, sz));
      for (const sx of [-1, 1]) world.scene.add(boxM(0.3, 0.45, 20, wood, x + sx * 0.75, 0.225, 1.5));
      for (let i = 0; i < 30; i++) {
        const z = -8.2 + i * 0.66;
        for (const sx of [-1, 1]) {
          const hx = x + sx * 0.72;
          seats.push({ x: hx, y: 0, z, heading: (sx > 0 ? -Math.PI / 2 : Math.PI / 2) * 0.35 + Math.PI * (0.65 * (sx > 0 ? -1 : 1)) + (hh(i * 7 + k) - 0.5) * 0.4 });
          if (hh(i * 3.1 + k + sx) < 0.7) mugs.push([x + sx * 0.25, z + (hh(i + k) - 0.5) * 0.2]);
        }
      }
    }
    const mg = new T.InstancedMesh(new T.CylinderGeometry(0.048, 0.045, 0.16, 10), mat({ color: '#6a645a', roughness: 0.55 }), mugs.length);
    mugs.forEach(([mx2, mz], i) => mg.setMatrixAt(i, new T.Matrix4().makeTranslation(mx2, 0.87, mz)));
    add(mg);
    audience(world, seats, { pals: [DEPUTY, (r) => pal('suit', r), (r) => pal('coat', r)], hats: () => [null, null], seed: 101, backs: false, empty: 0.1, pose: 'sit' });
    // the gallery crowd
    const gal = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 40; i++) if (!(sx < 0 && i > 26)) gal.push({ x: sx * (L / 2 - 2.2 - hh(i) * 0.6), y: 4.4, z: -12 + i * 0.66, heading: -sx * Math.PI / 2 + (hh(i * 3) - 0.5) * 0.4 });
    audience(world, gal, { pals: [DEPUTY, (r) => pal('suit', r)], hats: () => [null, null], seed: 103, backs: false, empty: 0.2, pose: 'stand' });
    household(world, [{ id: S.speaker || 'hitler', x: 0, y: 0.8, z: -D / 2 + 5.1, heading: 0, pose: 'behind', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3[world.people3.length - 1];
    world.plate = { dist: 4, fov: 34, side: 0.9 };
    // iron wheel chandeliers, smoke hanging under the ceiling
    for (const z of [-9, 1, 11]) {
      const ring = new T.Mesh(new T.TorusGeometry(1.6, 0.05, 6, 32), mat({ color: '#1a1a1a', metalness: 0.6, roughness: 0.5 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, Hc - 2.5, z);
      add(ring);
      const b = [];
      for (let i = 0; i < 10; i++) b.push({ x: Math.cos((i / 10) * TAU) * 1.6, y: Hc - 2.4, z: z + Math.sin((i / 10) * TAU) * 1.6, s: 0.6, c: [1, 0.7, 0.38], a: 0.7 });
      glows(world, b);
      pointAt(world, '#ffc890', [0, Hc - 2.8, z], 2.0, 5);
    }
    W3.haze(world, { count: 30, x0: -12, x1: 12, z0: -14, z1: 14, color: '#6a5a4a', size: 7, lift: 0.9, alpha: 0.1, wind: 0.2 });
    spotAt(world, '#fff0d8', [5, 6.5, -2], [0, 1.6, -D / 2 + 5.4], 1.5, { angle: 0.22, pen: 0.7, shadow: true, near: 2, far: 30 });
    // the panelled pillar behind the rostrum catches a little of the light
    spotAt(world, '#ffd8b0', [-3, 7.5, -D / 2 + 11], [0, 3.2, -D / 2 + 3.1], 0.32, { angle: 0.45, pen: 1 });
    world.hemi.intensity = 0.3;
    roomEnv(world, [0, 3, 0], 0.4);
    world.shots = cams([
      [[-10.5, 6.6, 12], [-9.8, 6.4, 11], [0, 1.6, -12], [0, 1.6, -12.5], 42],
      [[-5.4, 1.55, -3.2], [-5.2, 1.55, -3.8], [0, 2.3, -D / 2 + 5.1], [0, 2.3, -D / 2 + 5.1], 38],
      [[2.6, 1.75, -D / 2 + 9.5], [2.4, 1.75, -D / 2 + 8.9], [0, 2.8, -D / 2 + 2.2], [0, 3.0, -D / 2 + 2.2], 38],
    ]);
    world.react = cams([[[1.5, 2.6, -D / 2 + 5.6], [1.3, 2.6, -D / 2 + 5.9], [-2, 1.1, 6], [-2.4, 1.1, 7], 44]]);
    // he left early: the later wide stays on the empty rostrum and the pillar behind it
    if (S.leave) world.shots[1] = Object.assign({}, world.shots[2], { hideSpeaker: true });
    world.grade = { sat: 0.5, htint: [0.05, 0.02, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- Berlin, the Sportpalast */
  VENUES.sportpalast = (S) => {
    const world = interiorWorld({ fov: 44, fog: '#16120e', fogD: 0.012, hemi: 0.28, sky: '#7a7068', ground: '#1a140e', far: 300 });
    const add = (m) => (world.scene.add(m), m);
    const L = 56, D = 70, Hc = 24;
    const wall = tmat(plasterTex('#6a6254', 2), 3, { roughness: 0.95 });
    const R = { L, D, Hc, bands: [{ y0: 0, y1: Hc, m: wall }], ceil: '#2a2622', floor: tmat(boardsTex('#3a2a1c', 10), 2, { roughness: 0.8 }), skirt: false, cornice: false, doors: [] };
    buildRoom(world, R);
    // the roof trusses
    const steel = mat({ color: '#2a2a28', roughness: 0.6, metalness: 0.5 });
    for (let z = -30; z <= 30; z += 7.5) {
      add(boxM(L, 0.5, 0.3, steel, 0, Hc - 1.5, z, false));
      for (let x = -24; x <= 24; x += 4) {
        const d = boxM(0.12, 3.2, 0.12, steel, x, Hc - 2.8, z, false);
        d.rotation.z = (x / 4) % 2 ? 0.6 : -0.6;
        add(d);
      }
    }
    // steep banks of seats round three sides (big steps), the crowd on them
    const bankM = mat({ color: '#2a2420', roughness: 1 });
    const bankSeats = [];
    for (let r = 0; r < 12; r++) {
      const y = 0.6 + r * 0.55, off = 7 + r * 0.9;
      add(boxM(L - 2 * off + 1, 0.55, 0.9, bankM, 0, y - 0.275, D / 2 - off));
      for (const sx of [-1, 1]) add(boxM(0.9, 0.55, D - 2 * off - 16, bankM, sx * (L / 2 - off), y - 0.275, 4));
      for (let x = -L / 2 + off + 1; x < L / 2 - off - 1; x += 0.6) bankSeats.push({ x, y, z: D / 2 - off, heading: Math.PI });
      for (const sx of [-1, 1]) for (let z = -D / 2 + off + 8; z < D / 2 - off - 1; z += 0.6) bankSeats.push({ x: sx * (L / 2 - off), y, z, heading: -sx * Math.PI / 2 });
    }
    // the floor packed with chairs up to the platform
    const floorSeats = [];
    for (let z = -16; z < 20; z += 0.95) for (let x = -15; x < 15; x += 0.62) if (Math.abs(x) > 0.9) floorSeats.push({ x, y: 0, z, heading: Math.PI + Math.atan2(x, 30 + z) * 0.3 });
    // the platform, the rostrum, the banner above
    const wood = tmat(woodTex('#3a2414'), 0.8, { roughness: 0.5 });
    add(boxM(22, 1.6, 8, wood, 0, 0.8, -D / 2 + 9));
    const drapeM = mat({ color: '#4a1614', roughness: 0.85, side: T.DoubleSide });
    drape(world, 30, 12, drapeM, 0, 1.6, -D / 2 + 0.4, 0, { folds: 24, amp: 0.2 });
    const btxt = S.banner || 'TOTALER KRIEG — KÜRZESTER KRIEG';
    const bnr = new T.Mesh(new T.PlaneGeometry(34, 3.4), new T.MeshStandardMaterial({ map: textTex(btxt, { bg: '#5a1a16', fg: '#e8e0cc', w: 2048, h: 205, size: 150, font: '"Source Sans 3", Arial, sans-serif', weight: 800, age: true }).map, roughness: 0.8 }));
    bnr.position.set(0, 14.2, -D / 2 + 0.5);
    add(bnr);
    const lec = lectern({ w: 1.2, drape: mat({ color: '#5a1a16', roughness: 0.8 }) });
    place(world, lec, 0, -D / 2 + 11.5, 0, 1.6);
    place(world, micStand('cluster', { h: 0.25, n: 5 }), 0, -D / 2 + 11.7, 0, 2.72);
    const pals = [(r) => pal(pick(['suit', 'coat', 'suit'], r), r), (r) => pal(pick(['dress', 'wcoat'], r), r), (r) => pal('army:de', r), (r) => pal('nurse', r)];
    const camsP = [[-7, 30], [-7, -D / 2 + 12.5], [2.8, 1.4]];
    const clearOf = (q) => camsP.every(([cx, cz]) => Math.hypot(q.x - cx, q.z - cz) > 2.2);
    const nearSeats = floorSeats.filter((q) => q.z < 6 && clearOf(q));
    const farSeats = floorSeats.filter((q) => q.z >= 6).concat(bankSeats);
    const pose = S.roar ? 'cheer' : 'sit_lap';
    audience(world, nearSeats, { pals, hats: () => [null, null], seed: 111, backs: false, empty: 0.03, pose, detail: { n: 360, pts: [[0, -D / 2 + 14], [2.8, 1.4], [-3, 4]] } });
    farCrowd(world, farSeats.map((q) => ({ x: q.x, y: q.y - (S.roar ? 0 : 0.42), z: q.z, heading: q.heading, sy: S.roar ? 1 : 0.8 })), { hats: 0 });
    household(world, [{ id: S.speaker || 'goebbels', x: 0, y: 1.6, z: -D / 2 + 11.05, heading: 0, pose: 'behind', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3[world.people3.length - 1];
    world.plate = { dist: 6, fov: 30, lift: -0.8, side: 1.2 };
    // floodlights on the platform, the haze of the hall
    spotAt(world, '#fff4e0', [10, 14, 10], [0, 3, -D / 2 + 11], 2.8, { angle: 0.13, pen: 0.6, shadow: true, near: 5, far: 60 });
    spotAt(world, '#fff4e0', [-12, 14, 8], [0, 3, -D / 2 + 10], 1.4, { angle: 0.16, pen: 0.7 });
    // house lights over the floor and the banks
    for (const [x, z] of [[-9, -6], [9, -6], [0, 10]]) spotAt(world, '#ffe0b8', [x, Hc - 3, z], [x * 1.1, 0, z + 1], 2.2, { angle: 1.05, pen: 1 });
    for (const [x, z, tx] of [[-18, 20, -22], [18, 20, 22]]) spotAt(world, '#ffd8a8', [x * 0.5, Hc - 4, z - 12], [tx, 4, z + 6], 1.8, { angle: 0.9, pen: 1 });
    spotAt(world, '#ffe8c8', [0, Hc - 2, -D / 2 + 6], [0, 6, -D / 2 + 2], 1.5, { angle: 0.8, pen: 0.8 });
    beamCone(world, [10, 14, 10], [0, 3, -D / 2 + 11], 0.3, 2.6, '#fff0d8', 0.028);
    beamCone(world, [-12, 14, 8], [0, 3, -D / 2 + 10], 0.3, 2.6, '#fff0d8', 0.02);
    W3.haze(world, { count: 40, x0: -25, x1: 25, z0: -30, z1: 30, color: '#7a6a5a', size: 12, lift: 0.8, alpha: 0.09, wind: 0.3 });
    world.hemi.intensity = 0.3;
    world.shots = cams([
      [[-7, 11, 30], [-6.5, 10.5, 28.5], [0, 4, -D / 2 + 10], [0, 4.2, -D / 2 + 10], 40],
      [[-7, 2.8, -D / 2 + 12.5], [-6.7, 2.8, -D / 2 + 12.7], [6, 2.6, 5], [6, 2.8, 6], 44],
      [[2.8, 2.3, 1.4], [2.6, 2.3, 0.8], [0, 3.6, -D / 2 + 11], [0, 3.8, -D / 2 + 11], 36],
    ]);
    world.react = cams([[[1.4, 3.2, -D / 2 + 12.4], [1.2, 3.1, -D / 2 + 12.8], [-3, 1.6, 10], [-3.2, 1.8, 12], 46]]);
    world.grade = { sat: 0.5 };
    return world;
  };

  /* ---------------------------------------------------------------- the Guildhall, London, and the Mansion House's Egyptian Hall */
  function stainedTex() {
    return texOf('stained', 256, 512, (g, w, h, R) => {
      g.fillStyle = '#1a1a1a';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32)
        for (let x = 0; x < w; x += 32) {
          const c = pick(['#8a2a2a', '#2a4a8a', '#c8a84a', '#2a6a4a', '#b8b0a0', '#6a3a7a', '#d8c890'], R());
          g.fillStyle = c;
          g.fillRect(x + 2, y + 2, 28, 28);
        }
      g.strokeStyle = '#141414';
      g.lineWidth = 3;
      for (let x = 0; x < w; x += 32) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      noiseSpecks(g, w, h, R, 3000, '0,0,0', 0, 0.2, 1, 3);
    });
  }
  VENUES.guildhall = (S) => {
    const egypt = S.style === 'egyptian';
    const world = interiorWorld({ fov: 42, fog: '#18140e', fogD: 0.012, hemi: 0.35, sky: '#9aa0a8', ground: '#2a2016', far: 200 });
    const add = (m) => (world.scene.add(m), m);
    const L = egypt ? 18 : 15.5, D = egypt ? 30 : 42, Hc = egypt ? 11 : 17;
    const stone = tmat(ashlarTex(egypt ? '#b8b09c' : '#948a78', { bw: 0.9, bh: 0.45, vary: 0.08 }), 4, { roughness: 0.85, bump: 0.4 });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: stone }],
      ceil: egypt ? '#b8b09c' : '#3a2a1a',
      ceilMat: egypt ? tmat(panelTex({ wall: '#b0a892', kind: 'paint', bay: 1.5, Hc: 1.5, rows: [[0.15, 1.35]], gilt: true }), 1.5, { roughness: 0.7 }) : tmat(panelTex({ wall: '#3e2c1c', kind: 'oak', bay: 2.2, Hc: 2.2, rows: [[0.2, 2.0]] }), 2.2, { roughness: 0.7 }),
      floor: tmat(egypt ? feltTex('#5a1a18') : tmat ? boardsTex('#4a3422', 8) : null, 2, { roughness: 0.8 }),
      windows: egypt ? [] : [-15, -9, -3, 3, 9, 15].flatMap((z) => [
        { wall: 'left', x: -z, w: 2.4, h: 6.5, sill: 7.5, kind: 'casement', transoms: 6, frame: '#3a3228', curtains: 'none', view: ['fields', 'day', {}], viewDist: 3, outDim: '#d8dce0' },
        { wall: 'right', x: z, w: 2.4, h: 6.5, sill: 7.5, kind: 'casement', transoms: 6, frame: '#3a3228', curtains: 'none', view: ['fields', 'day', {}], viewDist: 3, outDim: '#d8dce0' },
      ]),
      doors: [{ wall: 'front', x: 0, w: 2.4, h: 3.5, open: 0.1, tone: '#3a2414' }],
    };
    const room = buildRoom(world, R);
    if (!egypt) {
      // stained glass in the windows, livery-company banners, transverse roof arches
      const sm = new T.MeshBasicMaterial({ map: stainedTex().map, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
      for (const w of room.windows) {
        const p = new T.Mesh(new T.PlaneGeometry(w.w, w.h), sm);
        p.position.copy(w.c).addScaledVector(w.n, -0.03);
        p.lookAt(p.position.clone().add(w.n));
        add(p);
      }
      const bcols = [['#5a1616', '#a89058'], ['#18203c', '#a8a090'], ['#223a22', '#a89058'], ['#3a1630', '#a8a090'], ['#5a3e16', '#201c18']];
      for (let i = 0; i < 10; i++) {
        const [a, b] = bcols[i % 5];
        const t = texOf('livery2|' + a + b + (i % 3), 128, 256, (g, w, h, R) => {
          g.fillStyle = a;
          g.fillRect(0, 0, w, h);
          g.fillStyle = b;
          // quartered arms on a shield, a fringe, the cloth's weave and dirt
          g.save();
          g.translate(w / 2, h * 0.42);
          g.beginPath();
          g.moveTo(-34, -40);
          g.lineTo(34, -40);
          g.lineTo(34, 8);
          g.quadraticCurveTo(34, 38, 0, 52);
          g.quadraticCurveTo(-34, 38, -34, 8);
          g.closePath();
          g.fill();
          g.fillStyle = a;
          if (i % 3 === 0) {
            g.fillRect(-34, -40, 34, 46);
            g.fillRect(0, 6, 34, 50);
          } else if (i % 3 === 1) {
            g.fillRect(-6, -40, 12, 92);
            g.fillRect(-34, -8, 68, 12);
          } else {
            g.beginPath();
            g.moveTo(-34, -40);
            g.lineTo(34, 30);
            g.lineTo(34, 8);
            g.lineTo(-12, -40);
            g.fill();
          }
          g.restore();
          g.fillStyle = b;
          for (let x = 0; x < w; x += 6) g.fillRect(x, h - 14, 3, 14);
          g.fillRect(0, h - 18, w, 4);
          noiseSpecks(g, w, h, R, 2500, '0,0,0', 0, 0.12, 1, 2);
          const gr = g.createLinearGradient(0, 0, 0, h);
          gr.addColorStop(0, 'rgba(0,0,0,0.25)');
          gr.addColorStop(0.5, 'rgba(0,0,0,0)');
          gr.addColorStop(1, 'rgba(0,0,0,0.3)');
          g.fillStyle = gr;
          g.fillRect(0, 0, w, h);
        });
        const sx = i % 2 ? 1 : -1;
        const bn = new T.Mesh(new T.PlaneGeometry(1.3, 2.8), new T.MeshStandardMaterial({ map: t.map, roughness: 0.9, side: T.DoubleSide }));
        bn.position.set(sx * (L / 2 - 0.6), 5.4, -16 + Math.floor(i / 2) * 7.2);
        bn.rotation.y = -sx * Math.PI / 2;
        add(bn);
      }
      const arcM = tmat(woodTex('#3a2414'), 1, { roughness: 0.6 });
      for (let z = -18; z <= 18; z += 6) {
        const a = new T.Mesh(new T.TorusGeometry(L / 2 - 0.3, 0.25, 6, 24, Math.PI), arcM);
        a.position.set(0, Hc - L / 2 - 0.2, z);
        add(a);
      }
      statue(world, -L / 2 + 1.2, -8, Math.PI / 2);
      statue(world, L / 2 - 1.2, 2, -Math.PI / 2, { pose: 'fold' });
    } else {
      // the Egyptian Hall: giant columns, an entablature, statues in niches, chandeliers
      const colM = smat('ashlar', 1, { color: '#d0c8b4', bump: 0.3 });
      for (const sx of [-1, 1])
        for (let z = -12; z <= 12; z += 3.6) {
          add(cyM(0.45, 0.5, 7.4, colM, sx * (L / 2 - 2.2), 3.9, z));
          add(boxM(1.2, 0.6, 1.2, colM, sx * (L / 2 - 2.2), 7.9, z));
          add(boxM(1.3, 0.5, 1.3, colM, sx * (L / 2 - 2.2), 0.25, z));
        }
      for (const sx of [-1, 1]) add(boxM(1.6, 1.2, D - 3, colM, sx * (L / 2 - 2.2), 8.8, 0));
      for (let i = 0; i < 4; i++) statue(world, (i % 2 ? 1 : -1) * (L / 2 - 0.9), -9 + i * 5.5, (i % 2 ? -1 : 1) * Math.PI / 2, { pose: i % 2 ? 'rest' : 'chin' });
      for (const z of [-8, 0, 8]) chandelier(world, 0, 7.6, z, 2.6);
    }
    // tables down the hall; the high table across the end
    const seats = [];
    for (const x of [-4.2, 0, 4.2]) seats.push(...banquetRow(world, x, -D / 2 + 7, D / 2 - 3));
    const high = [];
    world.scene.add(boxM(9, 0.5, 2.4, tmat(woodTex('#3a2414'), 0.8), 0, 0.25, -D / 2 + 3.2));
    for (let i = 0; i < 12; i++) high.push({ x: -3.9 + i * 0.7, y: 0.5, z: -D / 2 + 2.6, heading: 0 });
    world.scene.add(boxM(9, 0.05, 1.0, tmat(linenTex(), 1, { color: '#b8b2a6' }), 0, 1.26, -D / 2 + 3.4));
    world.scene.add(boxM(9, 0.72, 0.9, tmat(linenTex(), 1, { color: '#a8a296' }), 0, 0.5 + 0.36, -D / 2 + 3.4));
    seatBacks(world, high.filter((q) => Math.abs(q.x) > 0.5).concat([{ x: 0.2, y: 0.5, z: -D / 2 + 2.6, heading: 0 }]), '#3a2414');
    const sailor = (r) => pal('sailor', r);
    const guests = S.sailors ? [sailor, sailor, sailor, (r) => pal('suit', r)] : [(r) => pal('suit', r), (r) => pal('suit', r), (r) => pal('army:uk', r, { shirt: '#8a8068' }), (r) => pal('dress', r, { col: '#2a2430' })];
    audience(world, seats, { pals: guests, hats: (r, w, p) => (p.neckerchief ? ['cap', '#1a1e2c'] : [null, null]), seed: 121, backs: false, empty: 0.06, pose: 'sit' });
    audience(world, high.filter((q) => Math.abs(q.x) > 0.5), { pals: [(r) => pal('suit', r)], hats: () => [null, null], seed: 123, backs: false, empty: 0, pose: 'sit' });
    household(world, [{ id: S.speaker || 'churchill', x: 0.2, y: 0.5, z: -D / 2 + 2.6, heading: 0, pose: 'behind', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3[world.people3.length - 1];
    world.plate = { dist: 3.4, fov: 36, side: 0.9 };
    place(world, micStand('stand', { h: 1.35 }), 0.8, -D / 2 + 3.3, 0, 0.5);
    // light: the windows (daylight, luncheon), the chandeliers or pendants
    if (!egypt) {
      for (const sd of [-1, 1]) spotAt(world, '#d0d8e4', [sd * (L / 2 + 6), 14, 0], [-sd * 2, 0, 0], 1.6, { angle: 0.9, pen: 1, shadow: sd < 0, near: 5, far: 60 });
      for (const z of [-12, 0, 12]) {
        pointAt(world, '#ffd8a8', [0, 8, z], 0.8, 6);
        glows(world, [{ x: 0, y: 8, z, s: 1.4, c: [1, 0.75, 0.45], a: 0.5 }]);
      }
    } else {
      for (const z of [-8, 0, 8]) pointAt(world, '#ffd8a8', [0, 6.6, z], 1.0, 4);
      spotAt(world, '#fff0dc', [0, 9.5, -2], [0, 1, -D / 2 + 3], 1.3, { angle: 0.32, pen: 0.8, shadow: true, near: 2, far: 40 });
    }
    world.hemi.intensity = 0.35;
    roomEnv(world, [0, 3, 0], 0.5);
    world.shots = cams([
      [[1.5, 3.6, D / 2 - 2.5], [1.3, 3.5, D / 2 - 3.5], [0, 1.8, -D / 2 + 3], [0, 1.9, -D / 2 + 3], 40],
      [[-3.4, 1.75, -D / 2 + 6.6], [-3.2, 1.75, -D / 2 + 6.2], [0.2, 2.1, -D / 2 + 2.6], [0.2, 2.15, -D / 2 + 2.6], 34],
      egypt ? [[4.8, 3.6, 8], [4.6, 3.5, 7.4], [-2, 1.0, -D / 2 + 5], [-2, 1.0, -D / 2 + 4.5], 44] : [[L / 2 - 2.2, 4.5, 4], [L / 2 - 2.4, 4.4, 3.4], [-3, 0.9, -D / 2 + 6], [-3, 0.9, -D / 2 + 5], 44],
    ]);
    world.react = cams([[[1.4, 2.3, -D / 2 + 2.2], [1.2, 2.3, -D / 2 + 2.5], [-1, 1.0, 6], [-1.2, 1.0, 7], 44]]);
    world.grade = { sat: 0.55 };
    return world;
  };

  /* ---------------------------------------------------------------- Posen, 4 October 1943: a dim hall, rows of officers */
  VENUES.posen = (S) => {
    const world = interiorWorld({ fov: 40, fog: '#100e0c', fogD: 0.03, hemi: 0.18, sky: '#6a6a70', ground: '#1a1410', far: 100 });
    const add = (m) => (world.scene.add(m), m);
    const L = 14, D = 22, Hc = 8;
    const walls = panelMat({ wall: '#6a5c4a', kind: 'paint', bay: 1.6, Hc: 3.2, dado: 1.3, fieldCol: '#5c4e3e' });
    const upperW = tmat(plasterTex('#8a8474', 2), 2, { roughness: 0.95 });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: 3.2, m: walls }, { y0: 3.2, y1: Hc, m: upperW }],
      rail: 3.2,
      ceil: '#3a2a1a',
      ceilMat: tmat(panelTex({ wall: '#4a3420', kind: 'paint', bay: 1.4, Hc: 1.4, rows: [[0.12, 1.28]], gilt: true, fieldCol: '#3a2a1e' }), 1.4, { roughness: 0.6 }),
      floor: tmat(boardsTex('#5a4430', 10), 2, { roughness: 0.5 }),
      windows: [-6, 0, 6].map((z) => ({ wall: 'left', x: -z, w: 1.6, h: 3.2, sill: 2.2, kind: 'casement', transoms: 3, frame: '#3a3228', curtains: 'drawn', curtainMat: mat({ color: '#2a2622', roughness: 0.95, side: T.DoubleSide }), view: ['berlin', 'night', {}] })),
      doors: [{ wall: 'front', x: 0, w: 1.8, h: 3.0, open: 0, tone: '#3a2414' }],
    };
    buildRoom(world, R);
    const wood = tmat(woodTex('#2a1a10'), 0.8, { roughness: 0.5 });
    add(boxM(6, 0.4, 2.6, wood, 0, 0.2, -D / 2 + 1.8));
    const lec = lectern({ w: 0.9, tone: '#2a1a10' });
    place(world, lec, 0.4, -D / 2 + 2.6, 0, 0.4);
    place(world, micStand('desk'), 0.2, -D / 2 + 2.75, 0, 1.52);
    tableLamp(world, 0.75, 1.52, -D / 2 + 2.55, { lux: 0.8, shade: '#2a3a2a', glow: 0.1 });
    // the disc recorder on its table, turning
    const rt = new T.Group();
    rt.add(boxM(0.9, 0.75, 0.6, tmat(woodTex('#2a1a10'), 0.8), 0, 0.375, 0));
    rt.add(boxM(0.6, 0.18, 0.5, mat({ color: '#2a2a28', roughness: 0.5, metalness: 0.4 }), 0, 0.84, 0));
    const disc = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.01, 32), mat({ color: '#101010', roughness: 0.25, metalness: 0.3 }));
    disc.position.set(0, 0.94, 0);
    rt.add(disc);
    const arm = boxM(0.02, 0.02, 0.24, mat({ color: '#8a8a88', metalness: 0.8, roughness: 0.3 }), 0.14, 0.97, -0.05);
    arm.rotation.y = 0.5;
    rt.add(arm);
    place(world, rt, 2.6, -D / 2 + 2.4, -0.3, 0.4);
    world.on((t) => (disc.rotation.y = t * 8.2));
    // rows of officers on chairs, field grey without insignia
    const seats = [];
    for (let r = 0; r < 10; r++) for (let i = 0; i < 12; i++) if (Math.abs(i - 5.5) > 0.6) seats.push({ x: -4.4 + i * 0.8, y: 0, z: -4.5 + r * 1.05, heading: Math.PI });
    const off = (r) => pal('army:de', r, { over: { tunic: pick(['#3c3e38', '#44463e', '#383a34'], hh(r * 3)), trousers: '#2e302a' }, shirt: '#8a8a80' });
    audience(world, seats, { pals: [off], hats: () => [null, null], seed: 131, seatCol: '#2a2018', empty: 0.08, pose: 'sit_lap' });
    household(world, [{ id: S.speaker || 'himmler', x: 0.4, y: 0.4, z: -D / 2 + 2.15, heading: 0, pose: 'behind', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3[world.people3.length - 1];
    world.plate = { dist: 3.4, fov: 36, side: 0.9 };
    // one hard light on the lectern, the rest in gloom
    spotAt(world, '#f0e8d8', [2.5, 6.5, -4], [0.4, 1.4, -D / 2 + 2.3], 3.0, { angle: 0.35, pen: 0.8, shadow: true, near: 2, far: 20 });
    // enamel pendants over the rows: cold pools of light, the officers' heads and shoulders caught in them
    for (const z of [-4, 0.5, 5]) for (const x of [-3.2, 3.2]) pendant(world, x, Hc, z, { kind: 'enamel', drop: Hc - 3.6, lux: 2.4, targetY: 1.2, shadow: false, color: '#e8e0cc', glowS: 0.3 });
    bounce(world, [0, 3, 0], '#d8ccb8', 0.55);
    for (const sx of [-1, 1]) spotAt(world, '#c8d0dc', [sx * 2, Hc - 0.5, 8], [sx * (L / 2), 3.5, -2], 0.8, { angle: 0.9, pen: 1 });
    world.hemi.intensity = 0.24;
    roomEnv(world, [0, 2, 0], 0.3);
    world.shots = cams([
      [[-3.2, 2.2, 7.5], [-2.9, 2.15, 7], [0.4, 1.5, -D / 2 + 2.4], [0.4, 1.5, -D / 2 + 2.4], 36],
      [[-5.8, 1.7, -3.5], [-5.6, 1.7, -3.2], [2, 1.2, -D / 2 + 2.5], [2, 1.2, -D / 2 + 2.5], 38],
      [[-2.8, 2.5, -D / 2 + 1.2], [-2.7, 2.5, -D / 2 + 1.5], [1.5, 1.0, 4], [1.5, 1.0, 5], 44],
    ]);
    world.react = [world.shots[2]];
    world.grade = { sat: 0.35, contrast: 1.18 };
    return world;
  };

  /* ---------------------------------------------------------------- a BBC studio at Broadcasting House, and Churchill's study at Chequers */
  // studio walls: fabric-covered acoustic panels between narrow wooden battens
  function acousticTex() {
    return texOf('acoustic2', 512, 512, (g, w, h, R, b) => {
      g.fillStyle = '#7a705a';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 128) {
        const gr = g.createLinearGradient(x, 0, x + 128, 0);
        gr.addColorStop(0, '#6e6450');
        gr.addColorStop(0.5, '#847a62');
        gr.addColorStop(1, '#6e6450');
        g.fillStyle = gr;
        g.fillRect(x + 8, 0, 112, h);
        g.fillStyle = '#3a2a1a';
        g.fillRect(x, 0, 8, h);
        b.fillStyle = '#b0b0b0';
        b.fillRect(x + 8, 0, 112, h);
        b.fillStyle = '#d0d0d0';
        b.fillRect(x, 0, 8, h);
      }
      g.fillStyle = '#3a2a1a';
      g.fillRect(0, h - 6, w, 6);
      noiseSpecks(g, w, h, R, 14000, '0,0,0', 0, 0.06, 1, 2);
      noiseSpecks(g, w, h, R, 6000, '255,250,240', 0, 0.04, 1, 2);
    }, { bump: true });
  }
  VENUES.studio = (S) => {
    const study = S.style === 'study';
    const world = interiorWorld({ fov: 42, fog: '#0c0a08', fogD: 0.03, hemi: 0.2, sky: '#8a847a', ground: '#2a1c12' });
    const add = (m) => (world.scene.add(m), m);
    const L = study ? 6.2 : 5.2, D = study ? 5.4 : 4.4, Hc = study ? 3.2 : 3.0;
    const wallM = study ? panelMat({ wall: '#4a3220', kind: 'oak', bay: 0.9, Hc: 2.2, dado: 0.9 }) : tmat(acousticTex(), 0.6, { roughness: 0.95, bump: 1.2 });
    const upper = study ? tmat(plasterTex('#8a7e68', 2), 2, { roughness: 0.95 }) : wallM;
    const curM = tmat(fabricTex('velvet', study ? '#4a1814' : '#3a3a30'), 0.4, { roughness: 0.95, side: T.DoubleSide });
    const R = {
      L, D, Hc,
      bands: study ? [{ y0: 0, y1: 2.2, m: wallM }, { y0: 2.2, y1: Hc, m: upper }] : [{ y0: 0, y1: Hc, m: wallM }],
      rail: study ? 2.2 : null,
      ceil: study ? '#6a6252' : '#8a8472',
      floor: study ? tmat(boardsTex('#3a2414', 10), 2, { roughness: 0.4 }) : tmat(feltTex('#2a2a30'), 1, { roughness: 1 }),
      windows: study ? [{ wall: 'back', x: 1.2, w: 1.4, h: 1.8, sill: 0.8, kind: 'casement', transoms: 3, frame: '#3a3228', curtains: 'drawn', curtainMat: curM, view: ['fields', 'dusk', { lit: 0 }], night: true }] : [{ wall: 'back', x: 0.8, w: 1.6, h: 0.9, sill: 1.1, kind: 'casement', transoms: 1, frame: '#2a2622', curtains: 'none', view: null, deep: 0.3 }],
      doors: study ? [{ wall: 'left', x: 1.4, w: 0.9, h: 2.1, open: 0.1, tone: '#3a2414' }] : [{ wall: 'left', x: 1.2, w: 0.9, h: 2.1, open: 0, tone: '#5a5448' }],
    };
    const room = buildRoom(world, R);
    // the table (baize) or the desk; the microphone; a lamp; a clock
    const cloth = tmat(feltTex('#2a3a2a'), 0.5, { roughness: 1 });
    const tb = table(world, 0, -0.3, { w: study ? 1.8 : 1.4, d: study ? 0.9 : 0.8, h: 0.76, cloth: study ? null : cloth, drop: 0.3, tone: '#3a2414' });
    const top = tb.userData.top;
    const mic = micStand('stand', { h: 0.34 });
    place(world, mic, 0, -0.05, Math.PI, top);
    const bbc = new T.Mesh(new T.PlaneGeometry(0.1, 0.04), new T.MeshStandardMaterial({ map: textTex('BBC', { bg: '#1a1a1a', fg: '#e8e4d8', w: 128, h: 52, age: false }).map }));
    bbc.position.set(0, top + 0.28, 0.0);
    add(bbc);
    for (let i = 0; i < 3; i++) {
      const p = new T.Mesh(new T.PlaneGeometry(0.21, 0.297), new T.MeshStandardMaterial({ map: paperTex(i).map, roughness: 0.9 }));
      p.rotation.x = -Math.PI / 2;
      p.rotation.z = (i - 1) * 0.15;
      p.position.set(-0.15 + i * 0.12, top + 0.003 + i * 0.001, -0.55);
      add(p);
    }
    if (!study) {
      // the kepi laid on the table; the control-room window; the red light
      const kp = new T.Mesh(hatGeo('kepi'), mat({ color: '#6a6450', roughness: 0.7 }));
      kp.position.set(0.5, top - 0.06, -0.45);
      add(kp);
      // the control room behind the glass: the engineer in his headphones at the desk, a lamp
      const cr = new T.Group();
      const crW = tmat(plasterTex('#7a7058', 1), 2, { roughness: 0.95 });
      cr.add(boxM(4, 0.05, 2.6, mat({ color: '#2a2622', roughness: 0.9 }), 0.8, 0, -1.3));
      cr.add(boxM(4, 2.8, 0.05, crW, 0.8, 1.4, -2.6));
      for (const sx of [-1, 1]) cr.add(boxM(0.05, 2.8, 2.6, crW, 0.8 + sx * 2, 1.4, -1.3));
      cr.add(boxM(4, 0.05, 2.6, mat({ color: '#8a8474' }), 0.8, 2.8, -1.3));
      cr.add(boxM(2.2, 0.8, 0.7, tmat(woodTex('#3a2414'), 0.8), 0.8, 0.4, -0.55));
      for (let i = 0; i < 5; i++) cr.add(boxM(0.36, 0.3, 0.3, mat({ color: '#2a2a28', roughness: 0.4, metalness: 0.4 }), 0.05 + i * 0.38, 0.95, -0.7));
      const dl = [];
      for (let i = 0; i < 5; i++) dl.push({ x: 0.05 + i * 0.38, y: 1.0, z: -D / 2 - 0.54, s: 0.08, c: [1, 0.7, 0.3], a: 0.9 });
      cr.position.z = -D / 2;
      add(cr);
      glows(world, dl);
      crowd(world, [{ x: 0.8, y: 0, z: -D / 2 - 1.25, heading: 0, pal: pal('suit', 3), pose: 'phones' }]);
      pointAt(world, '#ffd8a0', [1.3, 2.1, -D / 2 - 1.4], 2.6, 1.2);
      spotAt(world, '#ffe0b0', [0.2, 2.5, -D / 2 - 0.4], [0.8, 0.9, -D / 2 - 0.9], 2.2, { angle: 0.8, pen: 0.8 });
      const onair = add(new T.Mesh(new T.PlaneGeometry(0.5, 0.18), new T.MeshStandardMaterial({ map: textTex('ON AIR', { bg: '#3a0a08', fg: '#ff5a40', w: 256, h: 92, age: false }).map, emissive: '#ffffff', emissiveMap: textTex('ON AIR', { bg: '#3a0a08', fg: '#ff5a40', w: 256, h: 92, age: false }).map, emissiveIntensity: 1.2 })));
      onair.position.set(-1.1, 2.3, -D / 2 + 0.03);
      glows(world, [{ x: -1.1, y: 2.3, z: -D / 2 + 0.1, s: 0.7, c: [1.2, 0.2, 0.1], a: 0.45 }]);
      pointAt(world, '#ff3020', [-1.1, 2.2, -D / 2 + 0.3], 0.25, 0.6);
      const clk = new T.Group();
      clk.add(new T.Mesh(new T.CircleGeometry(0.2, 32), mat({ color: '#e0dcd0' })));
      place(world, clk, L / 2 - 0.02, -0.6, -Math.PI / 2, 2.2);
    } else {
      bookcase(world, -L / 2 + 0.17, -0.8, Math.PI / 2, { w: 1.6, h: 2.1, seed: 3 });
      bookcase(world, -L / 2 + 0.17, 1.0, Math.PI / 2, { w: 1.4, h: 2.1, seed: 4 });
      const fp = fireplace('marble', { col: '#8a8070' });
      place(world, fp, L / 2 - 0.02, 0.5, -Math.PI / 2);
      hearthFire(world, L / 2 - 0.25, 0.1, 0.5, { w: 0.4, size: 0.2, lux: 3.4, lx: -0.4, lz: 0 });
      // wall lights either side of the portrait, turned low
      for (const sx of [-1.9, -0.5]) {
        glows(world, [{ x: sx, y: 2.1, z: -D / 2 + 0.12, s: 0.35, c: [1, 0.75, 0.45], a: 0.5 }]);
        pointAt(world, '#ffc890', [sx, 2.1, -D / 2 + 0.3], 0.7, 1.2);
      }
      framed(world, paintingTex('portrait', 9), 0.7, 0.9, -1.2, 1.8, -D / 2 + 0.03, 0, { gilt: true });
      const smk = [0.35, top + 0.02, -0.1];
      smokeWisp(world, smk[0], smk[1], smk[2], { count: 20, gain: 1.2, alpha: 1.4 });
    }
    const who = S.speaker || 'de_gaulle';
    const castL = [{ id: who, x: 0, y: 0, z: -0.95, heading: 0, pose: 'sit_read', speakPose: 'sit_talk' }];
    const c0 = new T.Mesh(chairGeo('ladder', '#3a2414'), mat({ vertexColors: true, roughness: 0.6 }));
    place(world, c0, 0, -1.03, 0);
    household(world, castL, S);
    world.speaker3 = world.people3[world.people3.length - 1];
    world.plate = { dist: 2.2, fov: 40, side: 0.7 };
    const lampT = study ? tableLamp(world, -0.82, top, -0.2, { lux: 0.9, shadow: true, shade: '#2a4a2a', glow: 0.08 }) : tableLamp(world, -0.55, top, -0.5, { lux: 1.1, shadow: true, shade: '#b8a888', glow: 0.35 });
    void lampT;
    bounce(world, [0, 2.4, 0.4], '#ffd8a8', study ? 1.1 : 0.45);
    void room;
    world.hemi.intensity = study ? 0.32 : 0.26;
    roomEnv(world, [0, 1.4, 0.4], 0.4);
    world.shots = cams([
      [[1.6, 1.55, 1.7], [1.4, 1.5, 1.5], [-0.2, 1.0, -0.8], [-0.25, 1.0, -0.9], 42],
      [[-1.5, 1.25, 1.2], [-1.35, 1.25, 1.05], [0.3, 1.1, -0.9], [0.3, 1.1, -0.95], 38],
      [[0.9, 1.3, -D / 2 + 0.5], [0.8, 1.3, -D / 2 + 0.6], [-0.3, 1.0, 0.8], [-0.3, 1.0, 1.0], 44],
    ]);
    world.grade = { sat: 0.55 };
    if (study) world.tmxMax = 3.2;
    return world;
  };

  /* ================================================================== speeches out of doors */
  // dressed stone in big courses, low contrast, weathered (palaces, town halls); covers 4 x 4 m
  function ashlarTex(col, o = {}) {
    const bw = o.bw || 1.0, bh = o.bh || 0.5;
    return texOf('ashlar2|' + col + '|' + bw + '|' + bh + '|' + (o.rust || 0), 512, 512, (g, w, h, R, b) => {
      g.fillStyle = col;
      g.fillRect(0, 0, w, h);
      const rows = Math.round(4 / bh), rh = h / rows;
      const cols = Math.round(4 / bw), cw = w / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * cw * 0.5;
        for (let k = -1; k <= cols; k++) {
          const x = k * cw + off, y = r * rh;
          const v = (R() - 0.5) * (o.vary || 0.1);
          g.fillStyle = v > 0 ? `rgba(255,248,236,${v})` : `rgba(0,0,0,${-v})`;
          g.fillRect(x + 1, y + 1, cw - 2, rh - 2);
          g.fillStyle = `rgba(0,0,0,${o.joint || 0.2})`;
          g.fillRect(x, y + rh - 2, cw, 2);
          g.fillRect(x + cw - 2, y, 2, rh);
          b.fillStyle = '#5a5a5a';
          b.fillRect(x, y + rh - 3, cw, 3);
          b.fillRect(x + cw - 3, y, 3, rh);
          if (o.rust) {
            // rusticated: chamfered edges
            b.fillStyle = '#6e6e6e';
            b.fillRect(x, y + rh - 9, cw, 6);
            b.fillRect(x + cw - 9, y, 6, rh);
          }
        }
      }
      noiseSpecks(g, w, h, R, 9000, '0,0,0', 0, 0.07, 1, 2);
      noiseSpecks(g, w, h, R, 4000, '255,248,236', 0, 0.05, 1, 2);
      blotch(g, w, h, R, 18, 'rgba(0,0,0,0.06)', 30, 120);
      // rain streaks down the stone
      for (let i = 0; i < 26; i++) {
        const x = R() * w, y = R() * h * 0.5, len = 60 + R() * 200;
        const gr = g.createLinearGradient(0, y, 0, y + len);
        gr.addColorStop(0, 'rgba(0,0,0,0.06)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, 2 + R() * 5, len);
      }
    }, { bump: true });
  }
  // corrugated iron sheeting (hangars, sheds): vertical ribs, streaks of rust and dirt; covers 2 m
  function corrugTex(col) {
    return texOf('corrug|' + col, 256, 256, (g, w, h, R) => {
      for (let x = 0; x < w; x++) {
        const v = 0.78 + 0.22 * Math.sin((x / w) * TAU * 26);
        const c = rgbOf(col).map((q) => Math.round(q * v));
        g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        g.fillRect(x, 0, 1, h);
      }
      for (let i = 0; i < 30; i++) {
        const x = R() * w, y = R() * h * 0.6, len = 30 + R() * 120;
        const gr = g.createLinearGradient(0, y, 0, y + len);
        gr.addColorStop(0, `rgba(${R() < 0.4 ? '90,50,30' : '0,0,0'},0.18)`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, 2 + R() * 6, len);
      }
      noiseSpecks(g, w, h, R, 3000, '0,0,0', 0, 0.1, 1, 2);
    });
  }
  // windows on a flat facade in the x-y plane facing +z at z = o.z: dark glass (or lit rooms),
  // stone surrounds, cross mullions. list: [{x, y, w, h, lit?, cross?}]
  function facadeWins(world, list, o = {}) {
    const R = W3.rng(o.seed || 3);
    const z0 = o.z || 0;
    const q0 = new T.Quaternion();
    if (o.ry) q0.setFromAxisAngle(new T.Vector3(0, 1, 0), o.ry);
    const org = new T.Vector3(...(o.at || [0, 0, 0]));
    const M = (x, y, z, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x, y, z).applyQuaternion(q0).add(org), q0, new T.Vector3(sx, sy, sz));
    const glass = [], lit = [], frame = [], bars = [];
    for (const q of list) {
      const on = q.lit != null ? q.lit : R() < (o.lit || 0);
      (on ? lit : glass).push(M(q.x, q.y + q.h / 2, z0 + 0.02, q.w, q.h, 1));
      const t = o.trim == null ? 0.22 : o.trim, d = o.depth || 0.22;
      if (t > 0) {
        frame.push(M(q.x, q.y - t / 2, z0 + d / 2, q.w + 2 * t + 0.1, t, d + 0.06));
        frame.push(M(q.x, q.y + q.h + t / 2, z0 + d / 2, q.w + 2 * t, t, d));
        frame.push(M(q.x - q.w / 2 - t / 2, q.y + q.h / 2, z0 + d / 2, t, q.h, d));
        frame.push(M(q.x + q.w / 2 + t / 2, q.y + q.h / 2, z0 + d / 2, t, q.h, d));
        if (o.pediment) frame.push(M(q.x, q.y + q.h + t + 0.12, z0 + d / 2 + 0.04, q.w + 2 * t + 0.3, 0.16, d + 0.1));
      }
      if (q.cross || o.cross) {
        bars.push(M(q.x, q.y + q.h / 2, z0 + 0.06, 0.14, q.h, 0.1));
        bars.push(M(q.x, q.y + q.h * 0.68, z0 + 0.06, q.w, 0.14, 0.1));
      } else if (o.sash) {
        bars.push(M(q.x, q.y + q.h / 2, z0 + 0.05, 0.05, q.h, 0.05));
        bars.push(M(q.x, q.y + q.h / 2, z0 + 0.05, q.w, 0.06, 0.05));
        bars.push(M(q.x, q.y + q.h * 0.25, z0 + 0.05, q.w, 0.03, 0.04));
        bars.push(M(q.x, q.y + q.h * 0.75, z0 + 0.05, q.w, 0.03, 0.04));
      }
    }
    const inst = (geo, m, arr, sh) => {
      if (!arr.length) return null;
      const im = new T.InstancedMesh(geo, m, arr.length);
      arr.forEach((x, i) => im.setMatrixAt(i, x));
      im.castShadow = !!sh;
      im.receiveShadow = true;
      world.scene.add(im);
      return im;
    };
    const gm = new T.MeshStandardMaterial({ color: o.glass || '#0c1014', roughness: 0.12, metalness: 0.75, envMapIntensity: 0.7 });
    if (o.env) gm.envMap = o.env;
    inst(new T.PlaneGeometry(1, 1), gm, glass);
    const lm = inst(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffffff', map: litTex().map }), lit);
    if (lm) {
      const c = new T.Color();
      for (let i = 0; i < lit.length; i++) {
        const v = (o.litGain || 0.8) * (0.55 + R() * 0.45);
        c.setRGB(v, v * (0.72 + R() * 0.12), v * (0.45 + R() * 0.15));
        lm.setColorAt(i, c);
      }
    }
    inst(new T.BoxGeometry(1, 1, 1), o.frameMat || mat({ color: o.frame || '#b8ae98', roughness: 0.85 }), frame, true);
    inst(new T.BoxGeometry(1, 1, 1), o.barMat || o.frameMat || mat({ color: o.frame || '#b8ae98', roughness: 0.85 }), bars);
  }
  // a lit room seen through a window: warm, with curtains at the sides and a lamp's hot spot
  function litTex() {
    return texOf('litroom', 128, 256, (g, w, h, R) => {
      const gr = g.createRadialGradient(w * 0.55, h * 0.3, 4, w * 0.5, h * 0.45, h * 0.7);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.5, '#b8a890');
      gr.addColorStop(1, '#4a4034');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(60,30,20,0.55)';
      g.fillRect(0, 0, w * 0.2, h);
      g.fillRect(w * 0.8, 0, w * 0.2, h);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(0, h * 0.8, w, h * 0.2);
    });
  }
  // a row of battlements along x from x0 to x1 at height y, facing +z at z
  function merlons(world, x0, x1, y, z, m, o = {}) {
    const step = o.step || 2.0, mw = o.w || 1.1, mh = o.h || 1.6, md = o.d || 0.7;
    const n = Math.floor((x1 - x0) / step);
    const im = new T.InstancedMesh(new T.BoxGeometry(mw, mh, md), m, n);
    for (let i = 0; i < n; i++) im.setMatrixAt(i, new T.Matrix4().makeTranslation(x0 + step * (i + 0.5), y + mh / 2, z));
    im.castShadow = true;
    im.receiveShadow = true;
    world.scene.add(im);
    return im;
  }
  // floodlight on a stand: a lamp head, its hot face and haze in the beam
  function floodlight(world, from, to, lux, o = {}) {
    const g = new T.Group();
    const dir = new T.Vector3(...to).sub(new T.Vector3(...from)).normalize();
    const head = new T.Mesh(new T.CylinderGeometry(0.32, 0.26, 0.5, 16, 1, true), mat({ color: '#1a1a1a', roughness: 0.5, metalness: 0.5, side: T.DoubleSide }));
    head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    head.position.set(...from);
    g.add(head);
    const lens = new T.Mesh(new T.CircleGeometry(0.28, 16), new T.MeshBasicMaterial({ color: o.face || '#8a7c64' }));
    lens.position.copy(new T.Vector3(...from).addScaledVector(dir, 0.26));
    lens.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir);
    g.add(lens);
    if (o.stand !== false) g.add(cyM(0.03, 0.04, from[1], mat({ color: '#1a1a1a' }), from[0], from[1] / 2, from[2]));
    world.scene.add(g);
    glows(world, [{ x: from[0] + dir.x * 0.4, y: from[1] + dir.y * 0.4, z: from[2] + dir.z * 0.4, s: o.glow || 2.2, c: [1, 0.9, 0.75], a: o.glowA || 0.3 }]);
    if (o.beam) beamCone(world, from, to, 0.3, o.beamR || 3, o.col || '#fff0d8', o.beam);
    return spotAt(world, o.col || '#ffecd0', from, to, lux, { angle: o.angle || 0.3, pen: o.pen == null ? 0.6 : o.pen, shadow: !!o.shadow, near: o.near || 2, far: o.far || 80, map: o.map || 1024 });
  }
  // umbrellas over the people holding them (their right hand is up)
  function umbrellas(world, people, o = {}) {
    const us = people.filter((q) => q.pose === 'umbrella');
    if (!us.length) return;
    const geo = new T.ConeGeometry(0.52, 0.3, 8, 1, true);
    geo.translate(0, -0.15, 0);
    const im = new T.InstancedMesh(geo, mat({ color: '#141414', roughness: o.wet ? 0.25 : 0.6, side: T.DoubleSide }), us.length);
    const sh = new T.InstancedMesh(new T.CylinderGeometry(0.008, 0.008, 0.75, 4), mat({ color: '#1a1a1a' }), us.length);
    us.forEach((q, i) => {
      const s = q.s || 1, hd = q.heading || 0;
      // right hand: to the figure's right (-x in person space) and a little forward
      const rx = -Math.cos(hd) * 0.2 + Math.sin(hd) * 0.1, rz = Math.sin(hd) * 0.2 + Math.cos(hd) * 0.1;
      const top = (q.y || 0) + 2.12 * s;
      im.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(q.x + rx, top, q.z + rz), new T.Quaternion().setFromEuler(new T.Euler((hh(i) - 0.5) * 0.2, 0, (hh(i * 3) - 0.5) * 0.2)), new T.Vector3(s, s, s)));
      sh.setMatrixAt(i, new T.Matrix4().makeTranslation(q.x + rx, top - 0.4 * s, q.z + rz));
    });
    im.castShadow = true;
    world.scene.add(im, sh);
  }
  // people for a field: [x, z] -> person record for crowd()
  const summerMen = (r) => pal(pick(['whiteshirt', 'suit', 'shirt', 'whiteshirt'], r), r);
  const summerWomen = (r) => pal(pick(['lightdress', 'dress', 'lightdress'], r), r);

  /* ---------------------------------------------------------------- Rome, Piazza Venezia, 10 June 1940, dusk */
  VENUES.venezia = (S) => {
    const world = extWorld({ sky: 'dusk', skyO: { top: '#060a12', mid: '#161c28', hor: '#5e4436', cloud: '#1a1c24', cloudAmt: 0.45, sun: '#d8804a' }, sunDir: [-0.4, 0.03, -1], sunL: [-0.35, 0.8, -0.3], sunCol: '#8a9ac8', sunI: 0.35, shadows: false, fog: '#1e2230', fogD: 0.0065, hemi: 0.4, skyC: '#56668a', groundC: '#2a221c', fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    const stone = tmat(ashlarTex('#8e7a60', { bw: 1.2, bh: 0.6 }), 4, { roughness: 0.9, bump: 0.5 });
    const trim = mat({ color: '#a8987a', roughness: 0.85 });
    // the palazzo: a long crenellated front, the tower at the north end
    const W0 = -37, W1 = 37, Hf = 22.5;
    add(boxM(W1 - W0, Hf, 26, stone, 0, Hf / 2, -13));
    add(boxM(W1 - W0 + 0.6, 1.4, 0.5, trim, 0, 0.7, 0.15));
    for (const y of [8.1, 14.6, 20.9]) add(boxM(W1 - W0, 0.3, 0.4, trim, 0, y, 0.1));
    add(boxM(W1 - W0 + 1.2, 0.8, 1.2, trim, 0, Hf - 0.4, 0.3));
    merlons(world, W0, W1, Hf, 0.1, stone, { step: 2.1, w: 1.15, h: 1.7, d: 0.75 });
    const tw = boxM(12, 36, 12, stone, 43, 18, -4);
    add(tw);
    add(boxM(13, 0.8, 13, trim, 43, 34.2, -4));
    merlons(world, 37, 49, 34.6, 2.1, stone, { step: 2, w: 1.1, h: 1.6, d: 0.7 });
    merlons(world, 37, 49, 34.6, -10.1, stone, { step: 2, w: 1.1, h: 1.6, d: 0.7 });
    // windows: small barred ones below, the great cross windows of the piano nobile, the upper row
    const wins = [];
    for (let i = 0; i < 15; i++) {
      const x = (i - 7) * 4.9;
      if (i !== 4) wins.push({ x, y: 3.4, w: 1.0, h: 1.3 });
      wins.push({ x, y: 6.2, w: 0.8, h: 0.8 });
      if (i !== 7) wins.push({ x, y: 9.0, w: 1.9, h: 3.3, cross: true, lit: i === 6 || i === 8 || i === 9 || i === 5 ? true : null });
      wins.push({ x, y: 16.1, w: 1.5, h: 2.3, cross: true });
    }
    for (const y of [9, 16, 23, 29]) wins.push({ x: 43, y, w: 1.4, h: 2.2, cross: true, z: 2 });
    facadeWins(world, wins.filter((q) => !q.z), { z: 0, frame: '#a89a7c', trim: 0.25, lit: 0.1, seed: 5, litGain: 0.75 });
    facadeWins(world, wins.filter((q) => q.z), { z: 2, frame: '#a89a7c', trim: 0.25, seed: 6 });
    // the portal: an arched door in rusticated stone
    add(boxM(3.4, 5.0, 0.3, mat({ color: '#141210', roughness: 0.9 }), (4 - 7) * 4.9, 2.5, 0.05));
    const arch = new T.Mesh(new T.TorusGeometry(1.95, 0.35, 8, 20, Math.PI), trim);
    arch.position.set((4 - 7) * 4.9, 5.0, 0.2);
    add(arch);
    // the balcony, its lit door, the microphones
    const bY = 8.6;
    add(boxM(4.4, 0.35, 1.5, trim, 0, bY - 0.175, 0.75));
    add(boxM(4.4, 1.0, 0.22, trim, 0, bY + 0.5, 1.4));
    for (const sx of [-1, 1]) add(boxM(0.22, 1.0, 1.5, trim, sx * 2.09, bY + 0.5, 0.75));
    for (const sx of [-1.6, 0, 1.6]) add(boxM(0.35, 0.8, 1.1, trim, sx, bY - 0.75, 0.55));
    const door = add(new T.Mesh(new T.PlaneGeometry(1.9, 3.4), new T.MeshBasicMaterial({ color: '#8a7458', map: litTex().map })));
    door.position.set(0, bY + 1.7, 0.02);
    for (const sx of [-1, 1]) add(boxM(0.25, 3.7, 0.3, trim, sx * 1.07, bY + 1.85, 0.12));
    add(boxM(2.4, 0.3, 0.35, trim, 0, bY + 3.55, 0.14));
    place(world, micStand('cluster', { h: 0.28, n: 3 }), 0.4, 1.3, 0, bY + 1.0);
    pointAt(world, '#ffc890', [0, bY + 2.2, -0.6], 1.2, 1.6);
    // flags from the piano nobile
    for (const i of [2, 4, 5, 9, 10, 12]) {
      const hf = hangingFlag('it', 1.5, 2.7, { vertical: true, amp: 0.04, folds: 3 });
      hf.position.set((i - 7) * 4.9, 7.1, 0.35);
      add(hf);
    }
    // Mussolini on the balcony, two men of his staff in the doorway
    household(world, [{ id: S.speaker || 'mussolini', x: 0, y: bY, z: 0.72, heading: 0, custom: 'akimbo', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3.find((r) => r.q.id === (S.speaker || 'mussolini'));
    crowd(world, [-1.2, 1.25].map((x, i) => ({ x, y: bY, z: 0.3, heading: 0.1 - i * 0.2, pal: pal('suit', 0.3 + i * 0.4), pose: i ? 'fold' : 'clasp' })));
    world.plate = { dist: 5.5, fov: 30, lift: -0.5, side: 1.1 };
    // the Vittoriano to the south: white terraces and a colonnade
    const marble = tmat(ashlarTex('#cfc8b8', { bw: 1.4, bh: 0.7, vary: 0.06 }), 4, { roughness: 0.7, bump: 0.3 });
    const vx = -88;
    add(boxM(24, 8, 130, marble, vx + 6, 4, 60));
    add(boxM(18, 16, 124, marble, vx - 2, 8, 60));
    add(boxM(10, 22, 116, marble, vx - 8, 11, 60));
    for (let i = 0; i < 17; i++) add(cyM(0.75, 0.8, 14, marble, vx - 6, 22 + 7, 10 + i * 6.2));
    add(boxM(4, 3, 104, marble, vx - 6, 37.5, 60));
    add(boxM(3, 18, 100, marble, vx - 10, 31, 60));
    for (const z of [2, 118]) add(boxM(14, 24, 14, marble, vx - 6, 34, z));
    // the other sides of the square: palazzi, and the Generali opposite with its own battlements
    const M = S3().materials({});
    const tints = ['#b89070', '#c8a078', '#a88060', '#c0987a'];
    const bE = buildRow(world, M, { x0: 52, z0: 12, ang: -Math.PI / 2, len: 110, face: 1, styles: ['baroque', 'plaster'], tints, floors: [4, 5], seed: 31 });
    glaze(world, M, bE, { lit: 0.35, night: true, seed: 9 });
    add(boxM(70, 22, 20, stone, 8, 11, 142));
    merlons(world, -27, 43, 22, 131.9, stone, { step: 2.1 });
    const gw = [];
    for (let i = 0; i < 12; i++) for (const y of [4, 9, 15]) gw.push({ x: -20 + i * 5.2 - 8 + 8, y, w: 1.6, h: 2.6, cross: y > 5 });
    facadeWins(world, gw, { z: 131.9, ry: Math.PI, at: [8, 0, 263.8], frame: '#a89a7c', lit: 0.3, seed: 12 });
    ground(world, 400, 400, smat('setts', 1.8, { color: '#8a8074', rough: 0.6 }), 0, 60);
    // lamp posts round the square
    const lamps = [];
    for (const [x, z] of [[-30, 14], [30, 14], [-30, 42], [30, 42], [-30, 70], [30, 70], [-12, 96], [14, 96]]) {
      const lp = new T.Group();
      lp.add(cyM(0.09, 0.14, 5.4, mat({ color: '#1a1a1a', roughness: 0.6, metalness: 0.4 }), 0, 2.7, 0));
      for (const sx of [-1, 1]) {
        const ln = new T.Mesh(new T.SphereGeometry(0.26, 12, 8), new T.MeshBasicMaterial({ color: '#ffe0b0' }));
        ln.position.set(sx * 0.6, 5.3, 0);
        lp.add(ln);
        lamps.push({ x: x + sx * 0.6, y: 5.3, z, s: 2.6, c: [1, 0.8, 0.5], a: 0.75 });
      }
      lp.add(boxM(1.4, 0.06, 0.06, mat({ color: '#1a1a1a' }), 0, 5.1, 0));
      lp.position.set(x, 0, z);
      add(lp);
    }
    glows(world, lamps);
    for (const [x, z] of [[-30, 14], [30, 14], [-30, 42], [30, 42]]) pointAt(world, '#ffc880', [x, 5, z], 0.45, 6);
    // floodlights on stands in the crowd, aimed at the balcony; a wash over the front
    floodlight(world, [21, 5.5, 22], [0, bY + 1.4, 0.7], 2.1, { angle: 0.12, pen: 0.5, shadow: true, near: 10, far: 50, beam: 0.035, beamR: 2.5 });
    floodlight(world, [-22, 5.5, 20], [0, bY + 1.2, 0.7], 1.1, { angle: 0.16, pen: 0.6, beam: 0.025, beamR: 3 });
    spotAt(world, '#ffd8a8', [4, 18, 70], [0, 10, 0], 0.9, { angle: 0.32, pen: 0.9 });
    // light thrown back from the lit front onto the nearest heads
    spotAt(world, '#c8a888', [0, 12, 2], [0, 0, 22], 0.35, { angle: 1.0, pen: 1 });
    // the crowd: packed toward the palazzo, waving and cheering; Italian flags among them
    const hats = (r, woman, p) => (woman ? (r < 0.25 ? ['cloche', pick(['#3a3032', '#d8d0c0', '#5a4a3a'], hh(r * 7))] : [null, null]) : p.army ? ['sidecap', '#5e5a44'] : r < 0.4 ? ['fedora', pick(['#2a2622', '#4a4640', '#c8c0a8', '#6a6258'], hh(r * 3))] : r < 0.55 ? ['boater', '#d0c49a'] : [null, null]);
    const sold = (r) => Object.assign(pal('army:it', r, { shirt: '#8a8468' }), { army: 1 });
    const face = (x, z) => headTo(x, z, 0, 0);
    cheeringField(world, { area: [-16, 16, 12, 34], n: 230, pals: [summerMen, summerMen, summerWomen, sold], hats, face, seed: 61, variants: 12, poses: ['cheer', 'wave', 'cheer'] });
    peopleField(world, { area: [-36, 36, 3, 110], n: 2600, face, pals: [summerMen, summerMen, summerWomen, sold], poses: [['stand', 3], ['cheer', 2], ['wave', 2], ['lookup', 2]], hats, seed: 63, near: [-8, 30, 24], maxNear: 240, avoid: (x, z) => x > -16 && x < 16 && z > 12 && z < 34, density: (x, z) => clamp(1.25 - z / 140, 0.35, 1) });
    for (let i = 0; i < 18; i++) {
      const f = flagOnPole('it', { len: 3.4, fw: 1.3, amp: 0.2, speed: 3.5 });
      f.position.set(-26 + hh(i * 3.1) * 52, 1.1, 8 + hh(i * 5.7) * 60);
      f.rotation.set(0, hh(i * 7) * TAU, (hh(i * 9) - 0.5) * 0.5);
      add(f);
    }
    W3.haze(world, { count: 26, x0: -30, x1: 30, z0: 4, z1: 70, color: '#4a4a58', size: 18, lift: 5, alpha: 0.07, wind: 0.2 });
    world.shots = cams([
      [[-9, 3.0, 34], [-7.8, 3.1, 31], [0, 9.8, 0.8], [0, 9.9, 0.8], 36],
      [[28, 15, 88], [25, 14.5, 84], [-4, 7, 0], [-4, 7.5, 0], 44],
      [[15, 10.8, 6.5], [14.2, 10.8, 7.3], [0, 9.6, 0.8], [0, 9.6, 0.8], 32],
    ]);
    world.react = cams([[[2.9, 10.9, 1.1], [2.7, 10.8, 1.3], [-8, 1.6, 38], [-10, 1.8, 40], 44]]);
    world.grade = { sat: 0.6, htint: [0.05, 0.02, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- Heston aerodrome, 30 September 1938, late afternoon */
  VENUES.heston = (S) => {
    const world = extWorld({ sky: 'overcast', skyO: { top: '#262c34', mid: '#48505a', hor: '#8a8c8a', cloud: '#3a4048', cloudAmt: 0.92 }, sunDir: [0.5, 0.15, 0.85], sunL: [0.45, 0.42, 0.8], sunCol: '#e8e2d8', sunI: 1.3, fog: '#6e747a', fogD: 0.009, hemi: 1.0, skyC: '#9aa2ac', groundC: '#3a3a30', extent: 36, fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    const grass = S3().grassMat(1 / 5);
    grass.color = new T.Color('#9a9a80');
    ground(world, 700, 700, grass, 0, -100);
    ground(world, 70, 44, tmat(concreteTex('#6e6a64'), 5, { roughness: 0.85 }), -4, -8, 0.02);
    // the airliner, parked, the steps at its door
    const ac = W3.plane('c47', { scheme: 'metal', markings: false, shadows: true });
    const acg = new T.Group();
    ac.rotation.z = 0.19;
    acg.add(ac);
    const gm = mat({ color: '#2a2a2a', roughness: 0.6, metalness: 0.5 });
    for (const z of [-2.5, 2.5]) {
      const leg = cyM(0.09, 0.09, 1.9, gm, 2.0, -1.45, z);
      acg.add(leg);
      const wh = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 0.34, 18), mat({ color: '#111', roughness: 0.8 }));
      wh.rotation.x = Math.PI / 2;
      wh.position.set(2.0, -2.35, z);
      acg.add(wh);
    }
    const tw = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.14, 12), mat({ color: '#111' }));
    tw.rotation.x = Math.PI / 2;
    tw.position.set(-14.2, -0.1, 0);
    acg.add(tw);
    acg.position.set(-6, 2.95, -15);
    acg.rotation.y = 2.5;
    add(acg);
    const stp = new T.Group();
    for (let i = 0; i < 6; i++) stp.add(boxM(0.9, 0.05, 0.3, mat({ color: '#6a6a66', roughness: 0.6 }), 0, 0.25 + i * 0.28, -i * 0.26));
    for (const sx of [-1, 1]) {
      const rl = boxM(0.04, 0.04, 2.1, gm, sx * 0.45, 1.2, -0.7);
      rl.rotation.x = -0.82;
      stp.add(rl);
    }
    stp.position.set(-3.2, 0, -9.2);
    stp.rotation.y = 0.9;
    add(stp);
    // hangars and the aerodrome buildings beyond the field
    const tin = tmat(corrugTex('#5a5c5a'), 3, { roughness: 0.6, metalness: 0.35 });
    for (const [x, z, w] of [[30, -95, 60], [-50, -110, 44]]) {
      const roof = new T.Mesh(new T.CylinderGeometry(14, 14, w, 24, 1, false, -Math.PI / 2, Math.PI), tin);
      roof.rotation.z = Math.PI / 2;
      roof.position.set(x, 8, z);
      roof.scale.set(1, 1, 0.9);
      add(roof);
      add(boxM(w, 8, 28, tin, x, 4, z));
      add(boxM(w - 4, 7.6, 0.2, tmat(corrugTex('#3a3c3a'), 2, { roughness: 0.6, metalness: 0.4 }), x, 3.8, z + 14.05));
    }
    add(boxM(26, 7, 12, tmat(brickTex('#6a4a3a', '#8a8278'), 2.1), -12, 3.5, -70));
    add(boxM(6, 5, 6, mat({ color: '#d0ccc0', roughness: 0.8 }), -12, 9.5, -70));
    add(boxM(7, 0.3, 7, mat({ color: '#2a2a2a' }), -12, 12.1, -70));
    const ws = new T.Group();
    ws.add(cyM(0.05, 0.06, 7, mat({ color: '#d8d4cc' }), 0, 3.5, 0));
    const sock = new T.Mesh(new T.CylinderGeometry(0.4, 0.18, 2.4, 10, 1, true), new T.MeshStandardMaterial({ color: '#c86a3a', roughness: 0.9, side: T.DoubleSide }));
    sock.rotation.z = Math.PI / 2 - 0.25;
    sock.position.set(1.2, 6.8, 0);
    ws.add(sock);
    ws.position.set(24, 0, -30);
    add(ws);
    // Chamberlain holds up the paper; the men who met him behind; the microphone, the newsreel
    const cx = 0, cz = 0;
    household(world, [{ id: S.speaker || 'chamberlain', x: cx, y: 0, z: cz, heading: 0.15, custom: 'paperup', hat: null }], S);
    const ch = world.people3.find((r) => r.q.id === (S.speaker || 'chamberlain'));
    world.speaker3 = ch;
    if (ch && ch.p.B['hand.R']) {
      const pp = new T.Mesh(new T.PlaneGeometry(0.2, 0.28), new T.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.8, side: T.DoubleSide }));
      pp.position.set(0, 0.16, 0.02);
      ch.p.B['hand.R'].add(pp);
    }
    world.plate = { dist: 3.0, fov: 34, side: 0.9, lift: 0.05 };
    const dign = [];
    for (let i = 0; i < 9; i++) dign.push({ x: -3.2 + i * 0.75 + hh(i) * 0.3, z: -2.2 - hh(i * 3) * 1.6, heading: 0.1 + (hh(i * 5) - 0.5) * 0.4, pal: pal(i % 3 ? 'coat' : 'suit', hh(i * 7)), pose: pick(['stand', 'clasp', 'behind', 'fold'], hh(i * 9)), hat: pick(['homburg', 'bowler', 'fedora', null], hh(i * 11)), hatCol: '#1a1816' });
    crowd(world, dign);
    place(world, micStand('stand', { h: 1.5 }), cx + 0.25, cz + 0.75, Math.PI + 0.15, 0);
    const cam = (x, z, hd) => {
      const g = new T.Group();
      for (let k = 0; k < 3; k++) {
        const l = cyM(0.02, 0.02, 1.6, mat({ color: '#3a2a1a' }), Math.sin(k * 2.1) * 0.3, 0.75, Math.cos(k * 2.1) * 0.3);
        l.rotation.set(Math.cos(k * 2.1) * 0.2, 0, -Math.sin(k * 2.1) * 0.2);
        g.add(l);
      }
      g.add(boxM(0.28, 0.36, 0.5, mat({ color: '#1a1a1a', roughness: 0.4, metalness: 0.3 }), 0, 1.72, 0));
      const mag = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.08, 18), mat({ color: '#1a1a1a', metalness: 0.4 }));
      mag.rotation.z = Math.PI / 2;
      mag.position.set(0, 2.02, 0.05);
      g.add(mag);
      const lensM = cyM(0.05, 0.06, 0.18, mat({ color: '#0a0a0a', metalness: 0.6, roughness: 0.3 }), 0, 1.74, -0.33);
      lensM.rotation.x = Math.PI / 2;
      g.add(lensM);
      g.position.set(x, 0, z);
      g.rotation.y = hd;
      add(g);
    };
    for (const [x, z] of [[-1.6, 5.2], [0.9, 5.6], [3.2, 5.0]]) {
      cam(x, z, headTo(x, z, cx, cz) + Math.PI);
    }
    const ops = [[-1.6, 5.75], [0.9, 6.15], [3.2, 5.55], [2.2, 4.6], [-2.8, 4.4]].map(([x, z], i) => ({ x, z, heading: headTo(x, z, cx, cz), pal: pal(i % 2 ? 'coat' : 'suit', hh(i * 13)), pose: i > 2 ? 'notebook' : 'behind', hat: i % 2 ? 'fedora' : 'flatcap', hatCol: '#2a2622' }));
    crowd(world, ops);
    // the crowd behind the rope, hats raised
    const rope = [];
    for (let x = -14; x <= 14; x += 3.5) rope.push([x, 8.2]);
    const posts = new T.InstancedMesh(new T.CylinderGeometry(0.04, 0.05, 1.0, 8), mat({ color: '#d8d4cc', roughness: 0.6 }), rope.length);
    rope.forEach(([x, z], i) => posts.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0.5, z)));
    add(posts);
    const rg = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 28, 4), mat({ color: '#8a7a5a' }));
    rg.rotation.z = Math.PI / 2;
    rg.position.set(0, 0.92, 8.2);
    add(rg);
    const face = (x, z) => headTo(x, z, cx, cz);
    const men = (r) => pal(pick(['coat', 'suit', 'coat'], r), r);
    const women = (r) => pal(pick(['wcoat', 'dress'], r), r);
    const hats = (r, woman) => (woman ? (r < 0.7 ? ['cloche', pick(['#2a2426', '#4a3a36', '#3a3a44'], hh(r * 5))] : [null, null]) : r < 0.55 ? ['fedora', pick(['#1c1a18', '#2e2a26', '#3a3632'], hh(r * 7))] : r < 0.8 ? ['bowler', '#161412'] : ['flatcap', '#3a3632']);
    cheeringField(world, { area: [-12, 12, 8.8, 13], n: 110, pals: [men, men, women], hats, face, seed: 81, variants: 10, poses: ['cheer', 'wave'] });
    peopleField(world, { area: [-18, 18, 13, 34], n: 520, face, pals: [men, men, women], poses: [['stand', 3], ['cheer', 1], ['wave', 1], ['lookup', 1]], hats, seed: 83, near: [6, 14, 16], maxNear: 200, avoid: (x, z) => Math.hypot(x - 7, z - 17.5) < 3.2 });
    W3.haze(world, { count: 16, x0: -40, x1: 40, z0: -120, z1: -20, color: '#8a9098', size: 30, lift: 4, alpha: 0.12, wind: 0.4 });
    world.shots = cams([
      [[7.5, 3.9, 18], [6.6, 3.8, 15.6], [-1, 1.7, -2], [-1, 1.75, -2.6], 38],
      [[-8.5, 1.65, 5.5], [-7.7, 1.65, 4.8], [0.6, 1.7, -2.5], [0.6, 1.75, -2.5], 40],
      [[-3.2, 2.5, -5.2], [-2.8, 2.45, -4.8], [1.5, 1.4, 14], [1.8, 1.5, 15], 42],
    ]);
    world.react = [world.shots[2]];
    world.grade = { sat: 0.5, contrast: 1.18 };
    return world;
  };

  /* ---------------------------------------------------------------- Downing Street, 30 September 1938, evening, drizzle */
  VENUES.downing = (S) => {
    const world = extWorld({ sky: 'night', skyO: { top: '#05070c', mid: '#10141e', hor: '#2a2a30', cloud: '#1a1c22', cloudAmt: 0.85 }, sunL: [0.3, 0.8, 0.2], sunCol: '#8a9ab8', sunI: 0.2, shadows: false, fog: '#14161c', fogD: 0.02, hemi: 0.3, skyC: '#4a5670', groundC: '#141210', fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    const env = S3().envFor(W3.renderer(), 'night');
    // No. 10: black brick, the first-floor window open and lit, the door with its lantern
    const brick = tmat(brickTex('#34302c', '#403c38', { soot: 0.35 }), 2.1, { roughness: 0.85, bump: 0.6 });
    const g10 = new T.Group();
    const fw = 12, fh = 13;
    const sh = new T.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(fw, 0);
    sh.lineTo(fw, fh);
    sh.lineTo(0, fh);
    sh.closePath();
    const holes = [];
    const wlist = [];
    for (let i = 0; i < 4; i++) {
      const x = 1.5 + i * 3;
      if (i !== 1) holes.push([x, 0.9, 1.1, 1.9]);
      holes.push([x, 4.6, 1.3, 2.5]);
      holes.push([x, 8.9, 1.2, 1.9]);
    }
    holes.push([4.5, 0.15, 1.2, 2.6]);
    for (const [x, y, w, h] of holes) {
      const p = new T.Path();
      p.moveTo(x - w / 2, y);
      p.lineTo(x - w / 2, y + h);
      p.lineTo(x + w / 2, y + h);
      p.lineTo(x + w / 2, y);
      p.closePath();
      sh.holes.push(p);
      wlist.push({ x, y, w, h });
    }
    const fg = new T.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: false });
    const fm = new T.Mesh(fg, brick);
    fm.position.z = -0.45;
    fm.castShadow = fm.receiveShadow = true;
    g10.add(fm);
    // sills, frames, sashes; glass (lit or dark); the room behind the speaking window
    const white = mat({ color: '#c8c4b8', roughness: 0.6 });
    for (const q of wlist) {
      if (q.w === 1.2 && q.h === 2.6) continue;
      g10.add(boxM(q.w + 0.2, 0.08, 0.2, white, q.x, q.y - 0.04, 0.05));
      const open = q.x === 4.5 && q.y === 4.6;
      for (const [y0, y1, dz] of [[q.y, q.y + q.h / 2, -0.2], [q.y + q.h / 2, q.y + q.h, -0.28]]) {
        const yy0 = open && dz === -0.2 ? y0 + q.h * 0.42 : y0, yy1 = open && dz === -0.2 ? y1 + q.h * 0.42 : y1;
        g10.add(boxM(q.w, 0.05, 0.05, white, q.x, yy0 + 0.025, dz));
        g10.add(boxM(q.w, 0.05, 0.05, white, q.x, yy1 - 0.025, dz));
        g10.add(boxM(0.05, yy1 - yy0, 0.05, white, q.x - q.w / 2 + 0.025, (yy0 + yy1) / 2, dz));
        g10.add(boxM(0.05, yy1 - yy0, 0.05, white, q.x + q.w / 2 - 0.025, (yy0 + yy1) / 2, dz));
        g10.add(boxM(0.025, yy1 - yy0, 0.03, white, q.x, (yy0 + yy1) / 2, dz));
      }
      if (!open) {
        const lit = hh(q.x * 3 + q.y) < 0.4;
        const gl = new T.Mesh(new T.PlaneGeometry(q.w, q.h), lit ? new T.MeshBasicMaterial({ color: '#a89070', map: litTex().map }) : new T.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.1, metalness: 0.8, envMap: env }));
        gl.position.set(q.x, q.y + q.h / 2, -0.32);
        g10.add(gl);
      }
    }
    // the room behind the open window
    const rm = tmat(wallpaperTex('damask', '#6a5a40', '#4a3e2a', '#8a6a44'), 0.6, { roughness: 0.9 });
    g10.add(boxM(3.6, 3.2, 0.1, rm, 4.5, 4.6 + 1.2, -3.6));
    for (const sx of [-1, 1]) g10.add(boxM(0.1, 3.2, 3.2, rm, 4.5 + sx * 1.8, 5.8, -2.0));
    g10.add(boxM(3.6, 0.1, 3.2, mat({ color: '#d8d0c0' }), 4.5, 7.4, -2.0));
    g10.add(boxM(3.6, 0.1, 3.2, tmat(boardsTex('#4a3220'), 1.5), 4.5, 4.2, -2.0));
    const pic = new T.Mesh(new T.PlaneGeometry(0.9, 1.1), new T.MeshStandardMaterial({ map: paintingTex('portrait', 3).map }));
    pic.position.set(3.6, 5.9, -3.54);
    g10.add(pic);
    // the door, its fanlight, the lantern on its bracket; area railings
    g10.add(boxM(1.2, 2.6, 0.1, mat({ color: '#0c0c0c', roughness: 0.25, metalness: 0.1 }), 4.5, 1.45, -0.3));
    const fan = new T.Mesh(new T.CircleGeometry(0.62, 16, 0, Math.PI), new T.MeshBasicMaterial({ color: '#c8a070' }));
    fan.position.set(4.5, 2.78, -0.3);
    g10.add(fan);
    g10.add(boxM(1.6, 0.14, 0.3, white, 4.5, 2.8, 0.05));
    const lan = new T.Group();
    lan.add(boxM(0.34, 0.5, 0.34, new T.MeshBasicMaterial({ color: '#ffe0a8' }), 0, 0, 0, false));
    lan.add(boxM(0.42, 0.06, 0.42, mat({ color: '#111' }), 0, 0.28, 0));
    lan.add(boxM(0.04, 0.04, 0.9, mat({ color: '#111' }), 0, 0.5, -0.45));
    lan.position.set(4.5, 3.8, 0.95);
    g10.add(lan);
    const rails = new T.InstancedMesh(new T.BoxGeometry(0.025, 1.0, 0.025), mat({ color: '#0e0e0e', metalness: 0.5, roughness: 0.4 }), 60);
    for (let i = 0; i < 60; i++) rails.setMatrixAt(i, new T.Matrix4().makeTranslation(0.2 + i * 0.12 + (i >= 30 ? 2.6 : 0), 0.5, 1.2));
    g10.add(rails);
    g10.rotation.y = Math.PI / 2;
    g10.position.set(-4.5, 0, 2);
    add(g10);
    // the rest of the street: the terrace running on, the Foreign Office opposite
    const M = S3().materials({});
    const rowN = buildRow(world, M, { x0: -4.5, z0: -10, ang: Math.PI / 2, len: 36, face: 1, styles: ['terrace'], tints: ['#3a302a', '#34302c', '#2e2824'], floors: [3, 3], seed: 41, frame: '#c8c4b8' });
    const rowW = buildRow(world, M, { x0: -4.5, z0: 34, ang: Math.PI / 2, len: 32, face: 1, styles: ['plaster', 'baroque'], tints: ['#6a6660', '#5a5650'], floors: [3, 4], seed: 43 });
    const rowS = buildRow(world, M, { x0: 4.8, z0: -50, ang: -Math.PI / 2, len: 84, face: 1, styles: ['baroque'], tints: ['#6e685e', '#626058'], floors: [4, 4], seed: 45, wmin: 16, wmax: 24 });
    glaze(world, M, rowN.concat(rowW, rowS), { lit: 0.25, night: true, seed: 11 });
    const road = smat('asphalt', 3, { color: '#3a3a3c', rough: 0.3, wet: 0.25 });
    road.envMap = env;
    road.envMapIntensity = 1.2;
    ground(world, 9.4, 120, road, 0.15, -10);
    const pave = smat('flags', 1.8, { color: '#6a6a66', rough: 0.4, wet: 0.35 });
    pave.envMap = env;
    for (const sx of [-1, 1]) ground(world, 1.8, 120, pave, sx * 3.6 + 0.15, -10, 0.12);
    // street lamps (gas lanterns on posts) and newsreel floodlights aimed at the window
    const lamps = [];
    for (const [x, z] of [[-3.3, 12], [-3.3, -16], [3.6, 4], [3.6, -24]]) {
      const lp = new T.Group();
      lp.add(cyM(0.06, 0.1, 3.6, mat({ color: '#141414', metalness: 0.4, roughness: 0.5 }), 0, 1.8, 0));
      lp.add(boxM(0.34, 0.5, 0.34, new T.MeshBasicMaterial({ color: '#ffe0a8' }), 0, 3.85, 0, false));
      lp.position.set(x, 0, z);
      add(lp);
      lamps.push({ x, y: 3.85, z, s: 2.2, c: [1, 0.8, 0.5], a: 0.8 });
      pointAt(world, '#ffc880', [x, 3.7, z], 1.6, 3.5);
    }
    lamps.push({ x: -3.55, y: 3.8, z: -2.5, s: 1.8, c: [1, 0.82, 0.55], a: 0.85 });
    glows(world, lamps);
    pointAt(world, '#ffd8a0', [-3.2, 3.6, -2.5], 1.2, 2.2);
    floodlight(world, [4.4, 7.2, 13], [-4.3, 5.8, -2.5], 4, { angle: 0.1, pen: 0.5, shadow: true, near: 6, far: 40, beam: 0.04, beamR: 1.6, stand: false });
    floodlight(world, [3.4, 7.8, 21], [-4.3, 5.6, -2.5], 1.6, { angle: 0.12, pen: 0.6, beam: 0.025, beamR: 1.6, stand: false });
    pointAt(world, '#ffc890', [-6.2, 6.4, -2.5], 1.6, 1.5);
    // press photographers' flashes, at fixed moments
    const flashes = [[1.2, 2.5, 3], [2.4, 2.4, -6], [-1.5, 2.6, 9]];
    const fl = flashes.map(([x, y, z]) => pointAt(world, '#e8f0ff', [x, y, z], 0, 6));
    world.on((t) => {
      fl.forEach((L, i) => {
        const ph = (t * 0.37 + i * 0.41) % 1;
        const k = ph < 0.03 ? 1 - ph / 0.03 : 0;
        L.intensity = k * 30 * 36;
      });
    });
    // the crowd filling the street, hats, umbrellas, constables at the door
    const men = (r) => pal(pick(['coat', 'suit', 'coat', 'coat'], r), r);
    const women = (r) => pal(pick(['wcoat', 'wcoat', 'dress'], r), r);
    const hats = (r, woman) => (woman ? (r < 0.75 ? ['cloche', pick(['#1e1a1c', '#3a2e2e', '#2a2a34'], hh(r * 5))] : [null, null]) : r < 0.45 ? ['homburg', pick(['#161412', '#26221e', '#3a3632'], hh(r * 7))] : r < 0.75 ? ['bowler', '#121110'] : ['flatcap', '#2a2826']);
    const face = (x, z) => headTo(x, z, -4.5, -2.5);
    const F = peopleField(world, { area: [-3.2, 4.4, -30, 24], n: 780, face, pals: [men, men, men, women], poses: [['stand', 4], ['lookup', 3], ['umbrella', 2], ['cheer', 1], ['wave', 1]], hats, seed: 91, near: [2.6, 14, 30], maxNear: 330, avoid: (x, z) => x < -2.6 && z > -4.6 && z < -0.4, y: (x) => (Math.abs(x - 0.15) > 2.7 ? 0.12 : 0) });
    umbrellas(world, F.near, { wet: true });
    const bob = { tunic: '#141824', trousers: '#141824', boots: '#0c0c0c', skin: '#c8a088', hair: '#2a2016', belt: '#101010', coat: true };
    crowd(world, [{ x: -3.3, z: -1.2, heading: Math.PI / 2 + 0.3, pal: bob, pose: 'attention', hat: 'bobby', hatCol: '#12141c' }, { x: -3.3, z: -3.9, heading: Math.PI / 2 - 0.3, pal: bob, pose: 'behind', hat: 'bobby', hatCol: '#12141c' }]);
    // Chamberlain at the open window
    household(world, [{ id: S.speaker || 'chamberlain', x: -4.95, y: 4.2, z: -2.5, heading: Math.PI / 2, custom: 'paperup', speakPose: 'gesture' }], S);
    const ch = world.people3.find((r) => r.q.id === (S.speaker || 'chamberlain'));
    world.speaker3 = ch;
    if (ch && ch.p.B['hand.R']) {
      const pp = new T.Mesh(new T.PlaneGeometry(0.2, 0.28), new T.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.8, side: T.DoubleSide }));
      pp.position.set(0, 0.16, 0.02);
      ch.p.B['hand.R'].add(pp);
    }
    world.plate = { dist: 2.4, fov: 38, side: 0.8, lift: -0.1 };
    W3.precip(world, { kind: 'rain', count: 1600, box: 26 });
    W3.haze(world, { count: 16, x0: -4, x1: 5, z0: -30, z1: 20, color: '#3a3c44', size: 10, lift: 3, alpha: 0.08, wind: 0.2 });
    world.shots = cams([
      [[3.8, 2.5, 9.4], [3.6, 2.45, 8.4], [-4.5, 5.3, -2.5], [-4.5, 5.4, -2.6], 40],
      [[3.9, 1.75, 1.8], [3.7, 1.75, 1.2], [-4.4, 5.9, -3.2], [-4.4, 6.0, -3.2], 38],
      [[-3.0, 6.8, -12.5], [-2.9, 6.8, -11.9], [-4.6, 5.4, -2.5], [-4.6, 5.3, -2.5], 36],
    ]);
    world.react = cams([[[-3.7, 5.9, -3.9], [-3.6, 5.85, -4.2], [2.5, 1.2, 12], [2.8, 1.2, 13], 44]]);
    world.grade = { sat: 0.5, htint: [0.04, 0.015, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- Paris, the Hôtel de Ville, 25 August 1944, evening
     a gilded salon packed with FFI fighters and townspeople; low sun through the west windows;
     below them the square, a sea of tricolours */
  VENUES.hdv = (S) => {
    const world = interiorWorld({ fov: 42, fog: '#2a2018', fogD: 0.012, hemi: 0.45, sky: '#a09888', ground: '#3a2a1a', far: 400 });
    W3.skyDome(world, 'dusk', { top: '#1a2436', mid: '#4a4a56', hor: '#c8905a', cloud: '#5a4a48', cloudAmt: 0.35, sun: '#ffb070', sunDir: [-1, 0.18, 0.25], seed: 3 });
    world.scene.background = null;
    const add = (m) => (world.scene.add(m), m);
    const L = 18, D = 26, Hc = 9.5;
    const walls = panelMat({ wall: '#c2b69a', kind: 'paint', bay: 2.2, Hc: Hc, dado: 1.1, fieldCol: '#b8ab8e', gilt: true });
    const R = {
      L, D, Hc,
      bands: [{ y0: 0, y1: Hc, m: walls }],
      ceil: '#b0a488',
      ceilMat: tmat(panelTex({ wall: '#a89a7c', kind: 'paint', bay: 2.6, Hc: 2.6, rows: [[0.2, 2.4]], gilt: true }), 2.6, { roughness: 0.7 }),
      floor: tmat(herringTex('#5a3a22'), 1.2, { roughness: 0.35 }),
      cornice: true,
      windows: [-9, -3, 3, 9].map((z) => ({ wall: 'left', x: -z, w: 2.3, h: 5.4, sill: 0.35, kind: 'casement', transoms: 5, frame: '#d8d0bc', curtains: 'open', curtainMat: mat({ color: '#6a2a22', roughness: 0.9, side: T.DoubleSide }), view: null, deep: 0.6 })),
      doors: [{ wall: 'right', x: -6, w: 2.0, h: 3.6, open: 0.4, tone: '#c8bca0' }, { wall: 'front', x: 0, w: 2.6, h: 3.8, open: 0.2, tone: '#c8bca0' }],
    };
    const room = buildRoom(world, R);
    for (const z of [-7, 3]) chandelier(world, 1.5, Hc - 2.6, z, 2.3);
    // the square below the windows: the crowd, tricolours, the houses opposite in the low sun
    const sqY = -7.5;
    ground(world, 260, 260, smat('setts', 1.8, { color: '#9a8e80', rough: 0.7 }), -110, 0, sqY);
    add(boxM(1.2, 7.4, D + 40, smat('ashlar', 6, { color: '#c8bca4' }), -L / 2 - 0.6, sqY + 3.7, 0));
    const M = S3().materials({});
    const opp = buildRow(world, M, { x0: -150, z0: 70, ang: Math.PI / 2, len: 150, face: 1, styles: ['mansard'], tints: ['#d0c0a0', '#c8b490', '#d8c8a8'], floors: [5, 6], seed: 51, wmin: 14, wmax: 22 });
    glaze(world, M, opp, { lit: 0.1, seed: 13 });
    const face = (x, z) => headTo(x, z, -L / 2, 0);
    const far = [];
    const RR = W3.rng(55);
    for (let i = 0; i < 2600; i++) {
      const x = -16 - RR() * 110, z = -60 + RR() * 120;
      far.push({ x, y: sqY, z, heading: face(x, z) + (RR() - 0.5) * 0.6, s: 0.94 + RR() * 0.1, col: pick(['#d8d4c8', '#3a3a40', '#5a5044', '#8a7a64', '#c8c0b0', '#2e3440', '#6a6a70'], RR()) });
    }
    farCrowd(world, far, { hats: 0.2 });
    for (let i = 0; i < 46; i++) {
      const f = flagOnPole('fr', { len: 3.2, fw: 1.3, amp: 0.22, speed: 3 });
      f.position.set(-20 - hh(i * 3.3) * 80, sqY + 1.2, -45 + hh(i * 7.1) * 90);
      f.rotation.set(0, hh(i * 5) * TAU, (hh(i * 9) - 0.5) * 0.4);
      add(f);
    }
    for (let i = 0; i < 10; i++) {
      const hf = hangingFlag('fr', 1.6, 3.0, { vertical: true, amp: 0.03 });
      hf.position.set(-149.4, sqY + 8 + (i % 2) * 4, -40 + i * 9);
      hf.rotation.y = Math.PI / 2;
      add(hf);
    }
    // the low sun: warm light through the windows onto the crowd in the hall, haze in the shafts
    const sunDir = new T.Vector3(1, -0.36, -0.25).normalize();
    for (const w of room.windows) {
      spotAt(world, '#ffc890', [w.c.x - 8, w.c.y + 2.9, w.c.z + 2], [w.c.x + 5.5, 0.3, w.c.z - 1.3], 3.6, { angle: 0.3, pen: 0.5, shadow: w === room.windows[1], near: 2, far: 30 });
      windowShaft(world, w, sunDir, { color: '#ffc080', amt: 0.06, len: 8 });
    }
    // the sun on the square (kept out of the hall: no shadows through these walls)
    spotAt(world, '#ffc890', [-330, 115, 85], [-78, sqY, 0], 2.2, { angle: 0.16, pen: 0.5 });
    // de Gaulle at the microphones, film lights on stands, the crowd round him
    const gx = 1.5, gz = -D / 2 + 3.4;
    household(world, [{ id: S.speaker || 'de_gaulle', x: gx, y: 0, z: gz, heading: 0.05, pose: 'stand', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3.find((r) => r.q.id === (S.speaker || 'de_gaulle'));
    world.plate = { dist: 3.0, fov: 36, side: 0.9, lift: 0.05 };
    for (const [dx, h] of [[-0.35, 1.55], [0.3, 1.6], [0.02, 1.5]]) place(world, micStand('stand', { h }), gx + dx, gz + 0.75, Math.PI, 0);
    floodlight(world, [gx - 4.2, 2.9, gz + 5], [gx, 1.8, gz], 2.2, { angle: 0.22, pen: 0.6, shadow: true, near: 1, far: 20, glow: 1.0 });
    floodlight(world, [gx + 4.6, 2.6, gz + 4], [gx, 1.7, gz], 1.2, { angle: 0.3, pen: 0.7, glow: 1.2 });
    const ffi = (r) => pal(pick(['shirt', 'work', 'shirt', 'suit', 'cardigan'], r), r);
    const town = (r) => pal(pick(['suit', 'lightdress', 'dress', 'suit', 'coat'], r), r);
    const sold = (r) => Object.assign(pal('army:fr', r, { shirt: '#8a8068' }), { army: 1 });
    const hats = (r, woman, p) => (woman ? [null, null] : p.army ? (r < 0.5 ? ['kepi', '#4a4a3a'] : ['helmet_fr', '#4a4e40']) : r < 0.25 ? ['beret', '#1c1c20'] : r < 0.4 ? ['fedora', pick(['#2a2622', '#4a4640'], hh(r * 5))] : [null, null]);
    const RP = W3.rng(57);
    const hall = [];
    for (let i = 0; i < 900 && hall.length < 330; i++) {
      const x = -L / 2 + 1.2 + RP() * (L - 2.2), z = -D / 2 + 5.6 + RP() * (D - 7);
      if (Math.hypot(x - gx, z - gz) < 2.4) continue;
      if (hall.some((q) => Math.hypot(q.x - x, q.z - z) < 0.5)) continue;
      const r = qr(RP(), 12);
      const p = pick([ffi, ffi, town, sold], RP())(r);
      RP();
      const [hat, hatCol] = hats(qr(hh(r * 17.3), 6), !!p.dress, p);
      hall.push({ x, z, heading: headTo(x, z, gx, gz) + (RP() - 0.5) * 0.5, pal: p, pose: pick(['stand', 'stand', 'lookup', 'clasp', 'fold', 'pockets'], RP()), hat: hat || undefined, hatCol: hatCol || undefined, s: (p.dress ? 0.94 : 0.97) + RP() * 0.08 });
    }
    hall.sort((a, b) => Math.hypot(a.x - 1, a.z - 4) - Math.hypot(b.x - 1, b.z - 4));
    hall.forEach((q, i) => i >= 150 && (q.lo = true));
    crowd(world, hall);
    // officials beside him
    crowd(world, [[-1.4, 0.4], [3.6, 0.2], [4.5, -0.5], [-2.3, -0.4]].map(([dx, dz], i) => ({ x: gx + dx, z: gz + dz, heading: headTo(gx + dx, gz + dz, gx, gz + 4), pal: pal(i % 2 ? 'suit' : 'shirt', hh(i * 3 + 1)), pose: pick(['clasp', 'stand', 'fold'], hh(i * 7)) })));
    bounce(world, [0, 4, 2], '#ffd8a8', 0.4);
    W3.haze(world, { count: 24, x0: -8, x1: 8, z0: -12, z1: 12, color: '#a08a6a', size: 7, lift: 2.5, alpha: 0.08, wind: 0.15 });
    world.hemi.intensity = 0.45;
    roomEnv(world, [0, 3, 0], 0.45);
    world.shots = cams([
      [[3.2, 2.7, 11.5], [2.7, 2.65, 10.3], [0, 2.1, -10], [0.2, 2.2, -10.5], 40],
      [[-7.4, 2.3, -7.2], [-7.2, 2.3, -7.6], [gx, 1.9, gz], [gx, 1.9, gz], 38],
      [[-8.75, 2.6, 3.0], [-8.8, 2.6, 2.9], [-40, -6, -2], [-40, -6.4, -3], 46],
    ]);
    world.react = cams([[[gx + 1.2, 2.2, gz - 0.9], [gx + 1.0, 2.2, gz - 0.7], [-1, 1.4, 8], [-1.3, 1.4, 9], 44]]);
    world.grade = { sat: 0.62, htint: [0.05, 0.02, -0.02] };
    return world;
  };

  /* ---------------------------------------------------------------- Terowie, South Australia, 20 March 1942, dusk */
  VENUES.terowie = (S) => {
    const world = extWorld({ sky: 'dusk', skyO: { top: '#0c1222', mid: '#262c3e', hor: '#7a4e3a', cloud: '#3a3036', cloudAmt: 0.3, sun: '#d07840' }, sunDir: [1, 0.02, 0.3], sunL: [0.6, 0.5, 0.4], sunCol: '#c8a0a0', sunI: 0.35, shadows: false, fog: '#3a3440', fogD: 0.005, hemi: 0.5, skyC: '#6a7090', groundC: '#3a2e22', fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    const plain = S3().grassMat(1 / 6);
    plain.color = new T.Color('#b8a070');
    ground(world, 900, 900, plain, 0, 0);
    // the line, the platform, the station house with its iron verandah
    NF.SPECIAL3D.track(world, -120, 120, {});
    const conc = tmat(concreteTex('#9a8e7a'), 3, { roughness: 0.9 });
    add(boxM(60, 0.9, 5, conc, 2, 0.45, 4.6));
    add(boxM(60, 0.12, 0.3, mat({ color: '#d0c8b4', roughness: 0.8 }), 2, 0.92, 2.2));
    const stoneW = tmat(ashlarTex('#a89272', { bw: 0.6, bh: 0.3, vary: 0.16 }), 4, { roughness: 0.95, bump: 0.6 });
    add(boxM(16, 3.6, 6, stoneW, 4, 0.9 + 1.8, 10.2));
    const roofM = mat({ color: '#6a6660', roughness: 0.45, metalness: 0.6 });
    const roof = boxM(17, 0.08, 7.4, roofM, 4, 5.0, 10.2);
    roof.rotation.x = 0.08;
    add(roof);
    const ver = boxM(22, 0.06, 3.6, roofM, 4, 4.15, 5.3);
    ver.rotation.x = -0.12;
    add(ver);
    const post = mat({ color: '#2a2a2a', roughness: 0.6, metalness: 0.4 });
    for (let x = -6; x <= 14; x += 4) add(cyM(0.05, 0.05, 3.2, post, x, 0.9 + 1.6, 3.6));
    const dw = [];
    for (const x of [-6, -3, 0, 3, 6]) dw.push({ x, y: x === 0 ? 0.9 : 1.6, w: 1.0, h: x === 0 ? 2.2 : 1.4, lit: x === -3 || x === 3 });
    facadeWins(world, dw, { z: 0, ry: Math.PI, at: [4, 0, 7.19], frame: '#6a5a44', trim: 0.12, sash: true, litGain: 1.0, seed: 4 });
    const nb = new T.Mesh(new T.PlaneGeometry(3.6, 0.55), new T.MeshStandardMaterial({ map: textTex('TEROWIE', { bg: '#1a1e1a', fg: '#e0d8c4', w: 512, h: 78, age: true }).map, roughness: 0.7 }));
    nb.position.set(-24, 2.6, 5.2);
    add(nb);
    for (const sx of [-1.5, 1.5]) add(cyM(0.04, 0.04, 2.0, post, -24 + sx, 1.9, 5.2));
    // lamps on the verandah posts, lit; two lamp posts on the open platform by the group
    const lamps = [];
    for (const x of [-9.5, -17.5]) {
      add(cyM(0.05, 0.07, 3.4, post, x, 0.9 + 1.7, 6.7));
      add(boxM(0.26, 0.36, 0.26, new T.MeshBasicMaterial({ color: '#ffd8a0' }), x, 4.45, 6.7, false));
      lamps.push({ x, y: 4.45, z: 6.7, s: 1.6, c: [1, 0.78, 0.45], a: 0.85 });
    }
    spotAt(world, '#ffc890', [-9.5, 4.3, 6.6], [-13, 1.6, 4.6], 2.4, { angle: 0.9, pen: 0.8, shadow: true, near: 0.5, far: 20 });
    pointAt(world, '#ffc070', [-17.5, 4.2, 6.6], 0.9, 3);
    for (const x of [-4, 4, 12]) {
      add(boxM(0.22, 0.32, 0.22, new T.MeshBasicMaterial({ color: '#ffd8a0' }), x, 3.6, 3.6, false));
      lamps.push({ x, y: 3.6, z: 3.6, s: 1.4, c: [1, 0.78, 0.45], a: 0.8 });
      pointAt(world, '#ffc070', [x, 3.4, 3.5], 0.8, 2.5);
    }
    glows(world, lamps);
    // water tank on its stand, a windmill, telegraph poles, a few gums
    const tank = new T.Group();
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tank.add(cyM(0.08, 0.1, 5, mat({ color: '#3a3026' }), x, 2.5, z));
    tank.add(cyM(1.6, 1.6, 2.4, mat({ color: '#7a7670', roughness: 0.5, metalness: 0.6 }), 0, 6.2, 0));
    tank.position.set(26, 0, 12);
    add(tank);
    const wm = new T.Group();
    wm.add(cyM(0.12, 0.6, 9, mat({ color: '#6a6a66', metalness: 0.5, roughness: 0.5 }), 0, 4.5, 0));
    const wheel = new T.Group();
    for (let i = 0; i < 16; i++) {
      const b = boxM(0.3, 1.5, 0.02, mat({ color: '#8a8a86', metalness: 0.5, roughness: 0.4 }), 0, 0.9, 0);
      const pv = new T.Group();
      pv.add(b);
      pv.rotation.z = (i / 16) * TAU;
      wheel.add(pv);
    }
    wheel.position.set(0, 9.2, 0.4);
    wm.add(wheel);
    wm.position.set(-60, 0, 60);
    add(wm);
    world.on((t) => (wheel.rotation.z = t * 0.6));
    const poles = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.13, 7, 6), mat({ color: '#4a3a2a', roughness: 1 }), 12);
    for (let i = 0; i < 12; i++) poles.setMatrixAt(i, new T.Matrix4().makeTranslation(-110 + i * 20, 3.5, -5));
    add(poles);
    S3().leafyTrees(world, [[40, 0, 30, 1.6], [48, 0, 36, 1.3], [-40, 0, 26, 1.5], [70, 0, -40, 1.8], [-90, 0, -60, 2.0], [110, 0, 40, 1.7]], 7, { leafTint: '#8a9470' });
    // the train standing at the platform, steam drifting over it
    const loco = NF.SPECIAL3D.locomotive({ frameCol: '#2a1e18' });
    loco.position.set(-28, 0.35, 0);
    loco.rotation.y = Math.PI;
    add(loco);
    for (let i = 0; i < 3; i++) {
      const c = NF.SPECIAL3D.coach({ len: 18, color: '#4a2a1e' });
      c.position.set(-6 + i * 19, 0.35, 0);
      add(c);
    }
    W3.smoke(world, [{ x: -33.3, y: 4.7, z: 0, life: 8, rise: 7, size: 2.4, dark: 0.7, alpha: 0.5 }], { per: 34, wind: [1.5, 0, 0.9] });
    W3.haze(world, { count: 18, x0: -34, x1: 8, z0: -2, z1: 6, color: '#c8c0b4', size: 4.5, lift: 1.4, alpha: 0.12, wind: 0.8 });
    // MacArthur and the reporters round him; officers and the few people on the platform
    const mx = -13, mz = 4.9, py = 0.9;
    household(world, [{ id: S.speaker || 'macarthur', x: mx, y: py, z: mz - 0.6, heading: 0.3, pose: 'stand', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3.find((r) => r.q.id === (S.speaker || 'macarthur'));
    world.plate = { dist: 1.3, fov: 46, side: 0.7, lift: 0.08 };
    const rep = [];
    for (let i = 0; i < 9; i++) {
      const a = (i < 5 ? -1.35 + i * 0.22 : 0.42 + (i - 5) * 0.24) + 0.3 + hh(i) * 0.06, r = 1.45 + hh(i * 3) * 0.5;
      const x = mx + Math.sin(a) * r, z = Math.min(mz - 0.6 + Math.cos(a) * r, 6.8);
      rep.push({ x, y: py, z, heading: headTo(x, z, mx, mz - 0.6), pal: pal(i % 3 === 2 ? 'coat' : 'suit', hh(i * 5 + 2)), pose: i % 3 === 1 ? 'stand' : 'notebook', hat: 'fedora', hatCol: pick(['#3a3632', '#5a5046', '#2a2622'], hh(i * 7)) });
    }
    rep.push({ x: mx + 2.2, y: py, z: mz - 1.2, heading: -1.2, pal: pal('army:us', 0.3, { shirt: '#8a7a5a' }), pose: 'behind', hat: 'peaked', hatCol: '#5a4e3a' });
    rep.push({ x: mx - 2.6, y: py, z: mz - 1.5, heading: 1.0, pal: pal('army:us', 0.6, { shirt: '#8a7a5a' }), pose: 'clasp', hat: 'peaked', hatCol: '#5a4e3a' });
    rep.push({ x: 6, y: py, z: 6.3, heading: -2.2, pal: pal('work', 0.4), pose: 'fold', hat: 'flatcap', hatCol: '#3a3632' });
    rep.push({ x: -20, y: py, z: 3.4, heading: 1.6, pal: pal('work', 0.8), pose: 'stand', hat: 'peaked', hatCol: '#1a1a1e' });
    crowd(world, rep);
    world.shots = cams([
      [[4.5, 1.95, 5.3], [3.0, 1.95, 5.1], [-16, 1.8, 4.2], [-16.5, 1.85, 4.2], 38],
      [[-26, 1.8, 6.2], [-25, 1.8, 6.0], [-10, 1.9, 4.2], [-10, 1.9, 4.2], 40],
      [[-31, 5.6, 10.5], [-30, 5.4, 10], [-12, 1.4, 4.4], [-12, 1.4, 4.4], 38],
    ]);
    world.react = cams([[[mx - 0.55, py + 1.75, mz - 1.5], [mx - 0.5, py + 1.72, mz - 1.35], [mx + 0.9, py + 1.5, mz + 1.4], [mx + 1.0, py + 1.5, mz + 1.6], 46]]);
    world.grade = { sat: 0.62, htint: [0.06, 0.02, -0.03] };
    world.expoMax = 1.7;
    world.target = 48;
    return world;
  };

  /* ---------------------------------------------------------------- Hanoi, Ba Đình square, 2 September 1945, afternoon */
  VENUES.badinh = (S) => {
    const world = extWorld({ sky: 'tropic', skyO: { top: '#4a5a6a', mid: '#8a9098', hor: '#c8c0a8', cloud: '#a8a8a0', cloudAmt: 0.55, sun: '#fff0c8' }, sunDir: [0.5, 0.55, 0.6], sunL: [0.45, 0.6, 0.65], sunCol: '#fff0d0', sunI: 2.8, fog: '#b8b4a8', fogD: 0.004, hemi: 0.8, skyC: '#c8ccd0', groundC: '#6a5a44', extent: 45, fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    const dirt = S3().grassMat(1 / 5);
    dirt.color = new T.Color('#a8a080');
    ground(world, 600, 600, dirt, 0, 40);
    // the wooden tribune: a platform draped in red, a back panel, a tall flagpole
    const wood = tmat(woodTex('#8a6a44'), 1, { roughness: 0.8 });
    const tH = 3.0;
    add(boxM(14, tH, 7, wood, 0, tH / 2, -1));
    const redM = mat({ color: '#9a1c18', roughness: 0.85, side: T.DoubleSide });
    drape(world, 14.2, tH, redM, 0, 0, 2.55, 0, { folds: 18, amp: 0.05 });
    for (const sx of [-1, 1]) {
      const st = new T.Group();
      for (let i = 0; i < 8; i++) st.add(boxM(1.6, 0.18, 0.35, wood, 0, 0.19 + i * 0.37, -i * 0.35));
      st.position.set(sx * 8, 0, 2.2);
      add(st);
    }
    add(boxM(12, 5.5, 0.3, wood, 0, tH + 2.75, -4.2));
    const bf = new T.Mesh(new T.PlaneGeometry(6.6, 4.4), new T.MeshStandardMaterial({ map: flagTex('vn').map, roughness: 0.85 }));
    bf.position.set(0, tH + 3.0, -4.03);
    add(bf);
    const bnr = new T.Mesh(new T.PlaneGeometry(14, 1.1), new T.MeshStandardMaterial({ map: textTex('ĐỘC LẬP — TỰ DO — HẠNH PHÚC', { bg: '#8a1a16', fg: '#e8d8a0', w: 1536, h: 120, size: 84, font: '"Source Sans 3", Arial, sans-serif', weight: 800, age: true }).map, roughness: 0.85 }));
    bnr.position.set(0, tH + 6.1, -4.02);
    add(bnr);
    const pole = flagOnPole('vn', { len: 16, fw: 3.4, amp: 0.12, speed: 2.4, r: 0.08 });
    pole.position.set(0, 0, -6.5);
    add(pole);
    for (const sx of [-6.4, -3.2, 3.2, 6.4]) {
      const f = flagOnPole('vn', { len: 6, fw: 1.5, amp: 0.16, speed: 3, r: 0.035 });
      f.position.set(sx, tH, 2.2);
      add(f);
    }
    place(world, micStand('cluster', { h: 0.3, n: 3 }), 0.1, 1.9, 0, tH + 1.05);
    place(world, lectern({ w: 0.9, tone: '#5a3a22' }), 0, 1.5, 0, tH);
    // Ho Chi Minh at the front of the platform; the members of the provisional government behind
    household(world, [{ id: S.speaker || 'ho_chi_minh', x: 0, y: tH, z: 1.05, heading: 0, pose: 'behind', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3.find((r) => r.q.id === (S.speaker || 'ho_chi_minh'));
    world.plate = { dist: 3.4, fov: 34, side: 1.0, lift: -0.25 };
    const gov = [];
    for (let i = 0; i < 12; i++) {
      const x = -5.5 + i * 1.0 + (i > 5 ? 1.0 : 0);
      if (Math.abs(x) < 1.2) continue;
      gov.push({ x, y: tH, z: -1.6 - hh(i) * 0.8, heading: 0, pal: pal(i % 3 ? 'whiteshirt' : 'suit', hh(i * 3), { skin: pick(['#c8a07a', '#b88c68', '#c09470'], hh(i * 5)), hair: '#0e0c0a' }), pose: pick(['clasp', 'behind', 'stand'], hh(i * 7)) });
    }
    crowd(world, gov);
    // the sea of people: white shirts and áo dài, conical hats, pith helmets; red flags
    const vnSkin = (r) => pick(['#c8a07a', '#b88c68', '#c09470', '#a87c5c', '#caa482'], hh(r * 13.3));
    const men = (r) => Object.assign(pal(pick(['whiteshirt', 'whiteshirt', 'shirt', 'work'], r), r), { skin: vnSkin(r), hair: '#0e0c0a' });
    const women = (r) => Object.assign(pal('lightdress', r, { col: pick(['#e0dcd0', '#d8d4c8', '#c8b8a0', '#e8e4d8', '#b8c0c0', '#2a2a30'], hh(r * 7)) }), { skin: vnSkin(r), hair: '#0e0c0a' });
    const guard = (r) => Object.assign(pal('army:fr', r, { over: { tunic: '#6a6448', trousers: '#5a5640' } }), { skin: vnSkin(r), hair: '#0e0c0a', army: 1 });
    const hats = (r, woman, p) => (p.army ? ['pith', '#5a5840'] : r < 0.45 ? ['nonla', pick(['#d8ceb0', '#c8bc98', '#e0d8c0'], hh(r * 3))] : r < 0.6 ? ['pith', pick(['#d8d0b8', '#c8c0a0'], hh(r * 5))] : [null, null]);
    const face = (x, z) => headTo(x, z, 0, 0);
    peopleField(world, { area: [-60, 60, 5, 150], n: 3600, face, pals: [men, men, women, women, guard], poses: [['stand', 5], ['lookup', 2], ['cheer', 1], ['clasp', 1]], hats, seed: 101, near: [-12, 26, 24], maxNear: 360, density: (x, z) => clamp(1.2 - Math.abs(x) / 90 - z / 260, 0.3, 1), scale: (r) => 0.9 + r * 0.1 });
    // guards in a line before the tribune
    const gl = [];
    for (let i = 0; i < 14; i++) gl.push({ x: -9 + i * 1.4, z: 4.2, heading: Math.PI, pal: guard(hh(i * 3)), pose: 'attention', hat: 'pith', hatCol: '#5a5840' });
    crowd(world, gl);
    for (let i = 0; i < 40; i++) {
      const f = flagOnPole('vn', { len: 3.6, fw: 1.4, amp: 0.2, speed: 3 });
      f.position.set(-40 + hh(i * 3.7) * 80, 1.0, 8 + hh(i * 5.3) * 90);
      f.rotation.set(0, hh(i * 7) * TAU, (hh(i * 9) - 0.5) * 0.4);
      add(f);
    }
    for (let i = 0; i < 6; i++) {
      const b = new T.Mesh(new T.PlaneGeometry(6, 0.9), new T.MeshStandardMaterial({ map: textTex(pick(['VIỆT NAM ĐỘC LẬP', 'ỦNG HỘ CHÍNH PHỦ LÂM THỜI', 'ĐỘC LẬP HAY LÀ CHẾT'], hh(i)), { bg: '#9a1c18', fg: '#f0e8c8', w: 1024, h: 150, size: 88, weight: 800, font: '"Source Sans 3", Arial, sans-serif', age: true }).map, roughness: 0.85, side: T.DoubleSide }));
      b.position.set(-30 + i * 12 + hh(i) * 4, 2.9, 20 + hh(i * 3) * 40);
      b.rotation.y = (hh(i * 5) - 0.5) * 0.4;
      add(b);
      for (const sx of [-3, 3]) add(cyM(0.03, 0.03, 3.4, mat({ color: '#6a5a3a' }), b.position.x + sx * Math.cos(b.rotation.y), 1.7, b.position.z - sx * Math.sin(b.rotation.y)));
    }
    // trees round the square; colonial houses beyond them
    const trees = [];
    for (let i = 0; i < 15; i++) trees.push([-70 + i * 10 + hh(i) * 3, 0, -18 - hh(i * 3) * 8, 1.9 + hh(i * 5) * 0.6]);
    for (let i = 0; i < 7; i++) trees.push([-74 - hh(i * 7) * 6, 0, -10 + i * 20, 1.8 + hh(i * 9) * 0.6], [74 + hh(i * 11) * 6, 0, -10 + i * 20, 1.8 + hh(i * 13) * 0.6]);
    S3().leafyTrees(world, trees, 17, { leafTint: '#a8b888' });
    W3.trees(world, { kind: 'palm', count: 14, x0: 60, x1: 90, z0: 60, z1: 150, seed: 7 });
    const M = S3().materials({});
    const bl = buildRow(world, M, { x0: -60, z0: -34, ang: 0, len: 120, face: 1, styles: ['plaster', 'mansard'], tints: ['#d8c8a0', '#e0d0a8', '#c8b890'], floors: [2, 3], seed: 71, shut: '#5a6a4a' });
    glaze(world, M, bl, { lit: 0, seed: 17 });
    W3.haze(world, { count: 24, x0: -60, x1: 60, z0: 0, z1: 140, color: '#d0c8b8', size: 26, lift: 5, alpha: 0.045, wind: 0.2 });
    world.shots = cams([
      [[-14, 4.6, 32], [-12, 4.5, 28.5], [0, 4.4, 0], [0, 4.6, 0], 38],
      [[26, 16, 64], [23.5, 15.4, 60], [-3, 2, 6], [-3, 2.4, 6], 44],
      [[5.2, 4.2, 4.2], [4.8, 4.2, 4.5], [0, 4.6, 0.6], [0, 4.6, 0.6], 34],
    ]);
    world.react = cams([[[1.6, 4.8, 0.2], [1.4, 4.75, 0.4], [-5, 1.3, 38], [-7, 1.4, 40], 44]]);
    world.grade = { sat: 0.62, htint: [0.03, 0.015, -0.01] };
    world.tmxMax = 1.4;
    return world;
  };

  /* ---------------------------------------------------------------- Ankara, 19 Mayıs Stadium, Youth Day 1944
     the field (long axis x) with its cinder track; the covered tribune on the -z side; open
     terraces round the rest; blocks of students in white on the field facing the tribune */
  VENUES.ankara = (S) => {
    const world = extWorld({ sky: 'day', skyO: { top: '#34506e', mid: '#6e8298', hor: '#a8b0b4', cloud: '#c0c4c8', cloudAmt: 0.3, sun: '#fff4dc' }, sunDir: [0.35, 0.75, 0.6], sunL: [0.35, 0.8, 0.6], sunCol: '#fff2dc', sunI: 2.5, fog: '#9aa8b8', fogD: 0.0016, hemi: 0.75, skyC: '#a8b8cc', groundC: '#5a5440', extent: 90, tz: 30, fov: 40 });
    const add = (m) => (world.scene.add(m), m);
    const fz = 40;
    ground(world, 900, 900, smat('asphalt', 5, { color: '#7a7466' }), 0, fz, -0.03);
    const turf = S3().grassMat(1 / 7);
    turf.color = new T.Color('#7a8a58');
    ground(world, 110, 72, turf, 0, fz, 0);
    const track = new T.Mesh(new T.RingGeometry(40, 46.5, 72, 1), mat({ color: '#7a4e3a', roughness: 1 }));
    track.rotation.x = -Math.PI / 2;
    track.scale.set(1.45, 1, 1);
    track.position.set(0, 0.012, fz);
    add(track);
    // terraces: risers and treads round three sides, spectators on them
    const conc = tmat(concreteTex('#a8a090'), 4, { roughness: 0.95 });
    const specs = [];
    const gap = 0.62;
    for (let r = 0; r < 12; r++) {
      const rr = 47.5 + r * 0.95, y = 0.45 + r * 0.45;
      const riser = new T.Mesh(new T.CylinderGeometry(rr, rr, 0.45, 72, 1, true, Math.PI + gap, TAU - 2 * gap), conc);
      riser.position.set(0, y - 0.225, fz);
      riser.scale.set(1.45, 1, 1);
      add(riser);
      const tread = new T.Mesh(new T.RingGeometry(rr, rr + 0.95, 72, 1, Math.PI / 2 + gap, TAU - 2 * gap), conc);
      tread.rotation.x = -Math.PI / 2;
      tread.scale.set(1.45, 1, 1);
      tread.position.set(0, y, fz);
      add(tread);
      for (let a = -Math.PI + gap + 0.02; a < Math.PI - gap; a += 0.028) {
        const x = Math.sin(a) * (rr + 0.45) * 1.45, z = fz + Math.cos(a) * (rr + 0.45);
        if (hh(a * 91 + r) < 0.72) specs.push({ x, y, z, heading: headTo(x, z, 0, fz), s: 0.95 });
      }
    }
    // the tribune: stepped concrete seats under a cantilevered roof on columns; flags on its front
    const tz = -8, tH = 3.4;
    add(boxM(86, tH, 3, conc, 0, tH / 2, tz - 1.5));
    for (let r = 0; r < 10; r++) add(boxM(86, 0.45, 0.95, conc, 0, tH + 0.225 + r * 0.45, tz - 3.5 - r * 0.95));
    add(boxM(86, 4.5 + 0.45 * 10, 1, conc, 0, (4.5 + 4.5) / 2, tz - 13.5));
    const roofM = mat({ color: '#c8c0b0', roughness: 0.8 });
    const rf = boxM(88, 0.4, 14, roofM, 0, tH + 9.2, tz - 7);
    rf.rotation.x = -0.05;
    add(rf);
    for (let x = -40; x <= 40; x += 8) add(cyM(0.22, 0.22, 9.2, conc, x, tH + 4.6, tz - 13));
    add(boxM(7, 1.15, 1.6, conc, 0, tH + 0.575, tz + 0.8));
    place(world, micStand('cluster', { h: 0.3, n: 4 }), 0, tz + 1.1, 0, tH + 1.15);
    for (let i = 0; i < 11; i++) {
      const hf = hangingFlag('tr', 2.4, 3.2, { vertical: true, amp: 0.04 });
      hf.position.set(-35 + i * 7, tH - 1.62, tz + 0.03);
      add(hf);
    }
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI + gap + 0.1 + (i / 23) * (TAU - 2 * gap - 0.2);
      const f = flagOnPole('tr', { len: 8, fw: 2.2, amp: 0.14, speed: 2.4, r: 0.05 });
      f.position.set(Math.sin(a) * 60 * 1.45, 5.8, fz + Math.cos(a) * 60);
      add(f);
    }
    speakerPole(world, -9, tz + 5, 7.5, [[0.25, 0.15], [-0.35, 0.15]]);
    speakerPole(world, 9, tz + 5, 7.5, [[-0.25, 0.15], [0.35, 0.15]]);
    // İnönü at the front of the tribune; ministers, deputies and officers behind him
    household(world, [{ id: S.speaker || 'inonu', x: 0, y: tH, z: tz + 0.05, heading: 0, pose: 'behind', speakPose: 'gesture' }], S);
    world.speaker3 = world.people3.find((r) => r.q.id === (S.speaker || 'inonu'));
    world.plate = { dist: 4.2, fov: 32, side: 1.0, lift: -0.3 };
    const dig = [];
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 30; i++) {
        const x = -21 + i * 1.45 + (r % 2) * 0.7;
        if (r === 0 && Math.abs(x) < 2.2) continue;
        dig.push({ x, y: tH + 0.45 + r * 0.45, z: tz - 3.5 - r * 0.95 + 0.25, heading: 0, pal: (i + r) % 5 === 0 ? pal('army:tr', hh(i * 3 + r), { shirt: '#8a8068' }) : pal((i + r) % 4 ? 'suit' : 'lightdress', hh(i * 7 + r)), pose: 'stand', hat: (i + r) % 4 && hh(i + r * 3) < 0.4 ? 'homburg' : null, hatCol: '#2a2622' });
      }
    crowd(world, dig);
    // blocks of students in white, standing to attention toward the tribune; flag bearers in front
    const skins = ['#c8a080', '#b8906c', '#d0a888', '#c09878'], hairs = ['#15110d', '#231a13', '#3a2a1e'];
    const stud = (r, w) => Object.assign(pal('whitesport', r), { dress: !!w, trousers: w ? '#e0dcd2' : pick(['#e0dcd2', '#1c1c20'], hh(r * 11)), skin: pick(skins, hh(r * 5)), hair: pick(hairs, hh(r * 7)) });
    const near = [], far = [];
    for (let bx = 0; bx < 6; bx++)
      for (let bz = 0; bz < 3; bz++) {
        const w = (bx + bz) % 2 === 1;
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 8; j++) {
            const x = -41 + bx * 14 + i * 1.1, z = 12 + bz * 13 + j * 1.25;
            const p = stud(qr(hh(x * 3.1 + z * 7.7), 10), w);
            if (Math.hypot(x - 4, z - 14) < 17 && near.length < 360) near.push({ x, z, heading: Math.PI, pal: p, pose: 'attention', s: 0.92 + hh(x + z) * 0.08, lo: Math.hypot(x - 4, z - 14) > 9 });
            else far.push({ x, z, heading: Math.PI, col: '#dedad0', s: 0.93 + hh(x * 2 + z) * 0.08, skin: p.skin, hair: p.hair });
          }
      }
    crowd(world, near);
    farCrowd(world, far, { hats: 0 });
    farCrowd(world, specs.map((q, i) => Object.assign(q, { col: pick(['#3a3a40', '#5a5044', '#8a7a64', '#d8d4c8', '#4a4a52', '#6a6258', '#b8b0a0'], hh(i * 3.3)) })), { hats: 0.35 });
    for (let i = 0; i < 6; i++) {
      const f = flagOnPole('tr', { len: 3.2, fw: 1.3, amp: 0.2, speed: 3 });
      f.position.set(-36.6 + i * 14, 0, 9.6);
      add(f);
    }
    W3.haze(world, { count: 10, x0: -70, x1: 70, z0: -10, z1: 100, color: '#c0c4c0', size: 34, lift: 7, alpha: 0.025, wind: 0.2 });
    world.shots = cams([
      [[-26, 14, 92], [-23, 13.5, 88], [0, 3, -6], [0, 3.4, -8], 40],
      [[6, 1.7, 9.2], [5.6, 1.72, 8.4], [0, 5.6, tz - 0.5], [0, 5.8, tz - 0.5], 36],
      [[3.3, tH + 2.2, tz - 0.6], [3.1, tH + 2.2, tz - 0.4], [-10, 0.5, 40], [-12, 0.5, 42], 44],
    ]);
    world.react = cams([[[2, 1.6, 6.8], [1.9, 1.62, 7.3], [-4, 1.5, 30], [-5, 1.5, 32], 38]]);
    world.grade = { sat: 0.6, contrast: 1.12 };
    world.tmxMax = 1.3;
    return world;
  };

  /* ---------------------------------------------------------------- Bombay, Gowalia Tank maidan, 8 August 1942, night */
  VENUES.bombay = (S) => {
    const world = extWorld({ sky: 'night', skyO: { top: '#04060a', mid: '#0e1420', hor: '#2a2630', cloud: '#1a1c24', cloudAmt: 0.7 }, sunL: [0.3, 0.8, 0.2], sunCol: '#8a9ab8', sunI: 0.15, shadows: false, fog: '#1e1a18', fogD: 0.012, hemi: 0.3, skyC: '#5a5a70', groundC: '#2a2018', fov: 42 });
    const add = (m) => (world.scene.add(m), m);
    const earth = S3().grassMat(1 / 4);
    earth.color = new T.Color('#8a7a5a');
    ground(world, 400, 400, earth, 0, 30);
    // durries spread over the ground under the canopy
    const dur = tmat(fabricTex('stripe', '#6a3a2a', '#a8906a'), 1.4, { roughness: 1 });
    ground(world, 44, 60, dur, 0, 30, 0.01);
    // the canopy (shamiana): striped cloth on timber poles, open at the sides
    const cloth = tmat(fabricTex('stripe', '#c8b89a', '#8a2a22'), 2.4, { roughness: 1, side: T.DoubleSide });
    const cH = 7.5;
    const can = new T.Mesh(new T.PlaneGeometry(48, 66, 24, 30), cloth);
    const cp = can.geometry.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i);
      const fx = x / 8 - Math.round(x / 8), fy = y / 11 - Math.round(y / 11);
      cp.setZ(i, -0.9 + 1.4 * Math.abs(fx) + 1.2 * Math.abs(fy));
    }
    can.geometry.computeVertexNormals();
    can.rotation.x = Math.PI / 2;
    can.position.set(0, cH, 30);
    add(can);
    const polesP = [];
    for (let x = -24; x <= 24; x += 8) for (let z = -3; z <= 63; z += 11) polesP.push([x, z]);
    const pm = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.12, cH + 0.4, 8), mat({ color: '#5a4028', roughness: 0.9 }), polesP.length);
    polesP.forEach(([x, z], i) => pm.setMatrixAt(i, new T.Matrix4().makeTranslation(x, (cH + 0.4) / 2 - 0.2, z)));
    pm.castShadow = true;
    add(pm);
    // strings of electric bulbs under the canopy, a few big lamps; Congress flags on the poles
    const bulbs = [];
    for (let z = 2; z <= 62; z += 5.5) for (let x = -23; x <= 23; x += 0.9) bulbs.push({ x, y: cH - 1.0 - Math.sin(((x + 23) / 8) * Math.PI) * 0.5, z, s: 0.34, c: [1, 0.72, 0.38], a: 0.9 });
    glows(world, bulbs);
    glows(world, bulbs.filter((b, i) => i % 4 === 0).map((b) => Object.assign({}, b, { s: 1.0, a: 0.07 })));
    for (const [x, z] of [[-12, 8], [12, 8], [-12, 30], [12, 30], [0, 50]]) pointAt(world, '#ffb870', [x, cH - 2.4, z], 0.75, 4.5);
    for (const [x, z] of [[-24, -3], [24, -3], [-24, 19], [24, 19], [-24, 41], [24, 41]]) {
      const f = flagOnPole('inc', { len: 3, fw: 1.6, amp: 0.1, speed: 2 });
      f.position.set(x, cH - 0.4, z);
      add(f);
    }
    // the low dais: white cloth, bolsters, a microphone; Gandhi seated, leaders beside him
    const dais = new T.Group();
    dais.add(boxM(9, 0.8, 4.5, tmat(linenTex(), 1, { color: '#b8b2a4', roughness: 0.95 }), 0, 0.4, 0));
    for (const sx of [-1, 1]) dais.add(cyM(0.18, 0.18, 1.0, mat({ color: '#e0dcd0', roughness: 0.95 }), sx * 0.9, 0.98, -0.6).rotateZ(Math.PI / 2));
    add(dais);
    dais.position.set(0, 0, 0);
    drape(world, 12, 4.6, tmat(linenTex(), 1, { color: '#a8a090', roughness: 0.95, side: T.DoubleSide }), 0, 0.8, -2.7, 0, { folds: 14, amp: 0.08 });
    const cf = flagOnPole('inc', { len: 6.5, fw: 2.6, amp: 0.08, speed: 1.6, r: 0.05 });
    cf.position.set(-5.2, 0.8, -2.2);
    add(cf);
    const back = hangingFlag('inc', 3.4, 2.2, { amp: 0.03, folds: 4 });
    back.position.set(0, 3.4, -2.55);
    add(back);
    const bnr = new T.Mesh(new T.PlaneGeometry(12, 1.0), new T.MeshStandardMaterial({ map: textTex('ALL INDIA CONGRESS COMMITTEE — BOMBAY 1942', { bg: '#e0d8c4', fg: '#2a2a2a', w: 1536, h: 128, size: 80, weight: 700, font: '"Source Sans 3", Arial, sans-serif', age: true }).map, roughness: 0.9 }));
    bnr.position.set(0, 5.6, -2.55);
    add(bnr);
    place(world, micStand('desk'), 0.1, 0.55, Math.PI, 0.8);
    household(world, [{ id: S.speaker || 'gandhi', x: 0, y: 0.8, z: -0.05, heading: 0, custom: 'sitfloor', po: { lean: 0.12 } }], S);
    world.speaker3 = world.people3.find((r) => r.q.id === (S.speaker || 'gandhi'));
    world.plate = { dist: 2.6, fov: 38, side: 0.9, lift: -0.15 };
    const inSkin = (r) => pick(['#a8795a', '#9a6e50', '#b88a6c', '#8a6048', '#c09474'], hh(r * 11.7));
    const khadiM = (r) => Object.assign(pal('whiteshirt', r), { tunic: pick(['#e0dcd0', '#d8d2c4', '#e8e4d8', '#cfc8b8'], hh(r * 3)), trousers: pick(['#e0dcd0', '#d8d2c4', '#cfc8b8'], hh(r * 5)), skin: inSkin(r), hair: '#0e0c0a' });
    const sari = (r) => Object.assign(pal('lightdress', r, { col: pick(['#e0dcd0', '#c8a878', '#8a2a2a', '#d8c8a0', '#6a5a8a', '#e8e0d0'], hh(r * 7)) }), { skin: inSkin(r), hair: '#0e0c0a' });
    const leaders = [];
    for (const [x, z] of [[-3.4, -0.6], [-2.2, -0.9], [2.3, -0.8], [3.5, -0.5], [-1.2, -1.5], [1.4, -1.6]]) leaders.push({ x, y: 0.8, z, heading: headTo(x, z, 0, 3), pal: khadiM(hh(x * 3 + z)), pose: 'sitfloor', hat: 'gandhicap', hatCol: '#e8e4d8' });
    crowd(world, leaders);
    const face = (x, z) => headTo(x, z, 0, 0);
    const hats = (r, woman) => (woman ? ['headscarf', pick(['#e0dcd0', '#c8a878', '#8a2a2a', '#d8c8a0'], hh(r * 7))] : r < 0.7 ? ['gandhicap', '#e8e4d8'] : r < 0.8 ? ['turban', pick(['#d8c8a0', '#c86a3a', '#e0dcd0'], hh(r * 9))] : [null, null]);
    const R = W3.rng(111);
    const near = [], farL = [];
    for (let i = 0; i < 5200; i++) {
      const x = -22 + R() * 44, z = 3.4 + R() * 58;
      if (Math.abs(x) < 1.0 && z < 30) continue;
      const r = qr(R(), 12);
      const woman = R() < 0.3;
      const p = (woman ? sari : khadiM)(r);
      R();
      const [hat, hatCol] = hats(qr(hh(r * 23.1), 8), woman);
      const d = Math.hypot(x + 7, z - 16);
      if (d < 13 && near.length < 420) near.push({ x, z, heading: face(x, z) + (R() - 0.5) * 0.3, pal: p, pose: 'sitfloor', po: { lean: Math.round((0.1 + R() * 0.2) * 20) / 20 }, hat: hat || undefined, hatCol: hatCol || undefined, s: 0.95 + R() * 0.08, lo: d > 7.5 });
      else farL.push({ x, z, heading: face(x, z), s: 0.95 + R() * 0.08, col: p.tunic, skin: p.skin, hair: '#0e0c0a', hat: hat ? 1 : 0, hatCol });
    }
    crowd(world, near);
    farCrowd(world, farL, { hats: 0, sit: true });
    // people standing all round the edges, beyond the canopy
    const edge = [];
    for (let i = 0; i < 900; i++) {
      const side = R();
      const x = side < 0.5 ? (R() < 0.5 ? -1 : 1) * (24 + R() * 10) : -30 + R() * 60;
      const z = side < 0.5 ? R() * 66 : 63 + R() * 8;
      edge.push({ x, z, heading: face(x, z), s: 0.95 + R() * 0.08, col: pick(['#d8d2c4', '#c8c0b0', '#8a7a64', '#e0dcd0'], R()), skin: inSkin(R()), hair: '#0e0c0a', hat: R() < 0.6 ? 1 : 0, hatCol: '#e8e4d8' });
    }
    farCrowd(world, edge, { hats: 0 });
    spotAt(world, '#ffe0b8', [4, cH - 0.6, 6], [0, 1.2, 0], 2.2, { angle: 0.4, pen: 0.8, shadow: true, near: 2, far: 20 });
    W3.haze(world, { count: 24, x0: -22, x1: 22, z0: 0, z1: 60, color: '#6a5a4a', size: 12, lift: 4, alpha: 0.06, wind: 0.2 });
    world.shots = cams([
      [[-9, 3.3, 27], [-8.2, 3.2, 24.5], [0, 1.3, 0], [0, 1.3, -0.5], 40],
      [[5.5, 1.25, 4.6], [5.1, 1.25, 4.1], [0, 1.3, 0], [0, 1.3, 0], 40],
      [[0.8, 5.6, -1.6], [0.8, 5.6, -1.2], [0, 0.2, 26], [0, 0.2, 27], 50],
    ]);
    world.react = cams([[[1.5, 1.55, 1.2], [1.3, 1.55, 1.5], [-4, 0.7, 16], [-5, 0.7, 18], 42]]);
    world.grade = { sat: 0.62, htint: [0.06, 0.02, -0.03] };
    return world;
  };

  /* ================================================================== scene table: 'film#scene' -> set */
  const ATS = { tunic: '#5e5640', trousers: '#5e5640', boots: '#1a1410', skin: '#d2ac96', hair: '#3a2a1e', dress: true, belt: '#3a3020', collarShirt: true, shirt: '#8a8068' };
  const ROBE_M = { tunic: '#4a2a2a', trousers: '#2a2a2e', boots: '#2a1a14', skin: '#c49a80', hair: '#6e6a64', coat: true, collarShirt: true, shirt: '#c8c4bc', tie: false };
  const ROBE_W = { tunic: '#3a3a52', trousers: '#3a3a52', boots: '#2a1a14', skin: '#c8a088', hair: '#4a3a2a', dress: true };
  const RADIO = {
    '1939-09#3': { v: 'parlour', time: 'day', weather: 'clear', tape: true, smart: true, paper: 'roses', paperBg: '#8a7a5e', family: [{ role: 'father', custom: 'sitback' }, { role: 'mother', custom: 'sithands' }, { role: 'boy', custom: 'clasp', slot: 2 }, { role: 'granny', custom: 'clasp' }] },
    '1939-10#1': { v: 'parlour', time: 'night', weather: 'rain', paper: 'sprig', paperBg: '#6a6a52', paperFg: '#3a4a34', paperAcc: '#7a5a3a', curtainCol: '#1e2a22', overmantel: 'mirror', family: [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'sithands' }, { role: 'daughter', custom: 'fold', slot: 3 }] },
    '1939-12#5': { v: 'parlour', time: 'day', weather: 'snow', xmas: true, piano: true, smart: true, paper: 'stripe', paperBg: '#7a6a52', paperFg: '#5a3a2a', mirror: true, family: [{ role: 'grandad', custom: 'sitback' }, { role: 'granny', custom: 'sithands' }, { role: 'girl', custom: 'sitfloor' }, { role: 'mother', custom: 'clasp' }, { role: 'father', custom: 'pockets' }] },
    '1940-01#2': { v: 'backkitchen', time: 'night', weather: 'snow' },
    '1941-04#5': { v: 'parlour', time: 'night', weather: 'rain', morrison: true, mirror: true, paper: 'roses', paperBg: '#6e6450', paperFg: '#4a5a44', paperAcc: '#7a4a3a', family: [{ role: 'mother', custom: 'sithands', slot: 0 }, { role: 'father', custom: 'rest', slot: 3 }, { role: 'boy', custom: 'sitfloor', slot: 6 }, { role: 'girl', custom: 'sitfloor', slot: 7 }] },
    '1941-08#3': { v: 'backkitchen', time: 'night', weather: 'rain', paper: 'sprig', paperBg: '#8a8068', dadoCol: '#4a3a2a', oil: '#2a4a6a', linoA: '#3a3a44', linoB: '#6a6a70', family: [{ role: 'grandad', custom: 'lean' }, { role: 'daughter', custom: 'fold', pal: ATS }, { role: 'granny', custom: 'sithands', slot: 2 }] },
    '1941-12#2': { v: 'chequers' },
    '1942-02#2': { v: 'parlour', time: 'night', weather: 'rain', mirror: true, paper: 'trellis', paperBg: '#5a5244', paperFg: '#3a3428', paperAcc: '#6a4a3a', curtainCol: '#221a1a', tile: '#3a4a5a', family: [{ role: 'father', custom: 'rest', slot: 3 }, { role: 'mother', custom: 'sithands', slot: 1 }] },
    '1943-03#6': { v: 'parlour', time: 'night', weather: 'rain', paper: 'sprig', paperBg: '#7a6e58', paperFg: '#4a5a44', paperAcc: '#8a6a4a', curtainCol: '#2a1e2a', overmantel: 'sea', family: [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'sithands' }, { role: 'soldier', custom: 'fold', slot: 3 }, { role: 'girl', custom: 'sitfloor', slot: 2 }] },
    '1945-07#4': { v: 'parlour', time: 'dusk', weather: 'clear', blackout: false, mirror: true, paper: 'stripe', paperBg: '#8a7e66', paperFg: '#6a5a44', curtainCol: '#4a3a2a', family: [{ role: 'grandad', custom: 'sitback' }, { role: 'granny', custom: 'sithands' }] },
    '1940-06#3': { v: 'kitchenFR', time: 'day', weather: 'rain' },
    '1940-10#2': { v: 'kitchenFR', time: 'night', weather: 'rain', oil: '#2a3a6a' },
    '1942-06#5': { v: 'salonFR', time: 'night' },
    '1940-12#6': { v: 'livingUS', time: 'night', weather: 'snow', xmas: true },
    '1941-02#2': { v: 'farmUS', time: 'day', weather: 'snow' },
    '1941-05#6': { v: 'livingUS', time: 'night', weather: 'clear', paper: 'sprig', paperBg: '#8a8a70', paperFg: '#5a6a4a', family: [{ role: 'father', custom: 'sitback' }, { role: 'mother', custom: 'sithands' }, { role: 'son', custom: 'fold', slot: 5 }] },
    '1941-09#3': { v: 'kitchenUS', time: 'night', paper: true },
    '1941-10#6': { v: 'apartmentUS', time: 'night' },
    '1944-01#4': { v: 'livingUS', time: 'night', weather: 'clear', paper: 'paint', paperBg: '#7e8a78', service: 'service', fabCol: '#5a4a44', family: [{ role: 'father', custom: 'sitback' }, { role: 'mother', custom: 'rest', slot: 5 }] },
    '1944-11#1': { v: 'apartmentUS', time: 'night', election: true, paper: 'stripe', paperBg: '#7a7462', paperFg: '#5a5444', curtainCol: '#4a2a2a', family: [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'sithands' }, { role: 'grandad', custom: 'fold' }, { role: 'son', custom: 'pockets' }, { role: 'daughter', custom: 'clasp' }] },
    '1945-08#2': { v: 'kitchenUS', time: 'day', service: 'service', wall: '#d0c8a8', curtain: '#3a5a8a', tableCol: '#b8c8c0', family: [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'clasp', slot: 2 }, { role: 'girl', custom: 'sithands', slot: 1 }] },
    '1943-02#1': { v: 'flatDE', weather: 'snow', mourning: true },
    '1944-07#3': { v: 'flatDE', weather: 'clear', door: 0.5, hall: true, paper: 'damask', paperBg: '#5a5646', paperFg: '#4a4436', ofen: '#8a8270', dim: 1.6, family: [{ role: 'father', custom: 'lean', pal: ROBE_M, slot: 3 }, { role: 'mother', custom: 'clasp', pal: ROBE_W, slot: 2 }] },
    '1945-01#4': { v: 'flatDE', weather: 'snow', cold: true, paper: 'sprig', paperBg: '#5a5446', paperFg: '#3a3a2e', ofen: '#6a5a4a', family: [{ role: 'mother', custom: 'sithands', pal: Object.assign(pal('wcoat', 3), { hair: '#3a2a1e' }), hat: 'headscarf', hatCol: '#4a3e38' }, { role: 'granny', custom: 'lean', pal: Object.assign(pal('wcoat', 9, { old: true })), hat: 'headscarf', hatCol: '#2a2a30', slot: 1 }, { role: 'boy', custom: 'clasp', pal: pal('coat', 4), slot: 2 }, { role: 'girl', custom: 'clasp', pal: pal('wcoat', 13), slot: 5 }] },
  };
  const SPEECH = {};
  function radioFallback(info3d) {
    return null;
  }
  function speechFallback(info3d) {
    return null;
  }
  RADIO['1945-05#4'] = { v: 'redsquare', time: 'night' };
  RADIO['1942-04#2'] = { v: 'tunnel' };
  RADIO['1943-01#4'] = { v: 'cellar' };
  RADIO['1943-09#1'] = { v: 'barracksIT' };
  SPEECH['1941-11#1'] = { v: 'redsquare', time: 'day' };
  Object.assign(SPEECH, {
    '1939-09#2': { v: 'hall', style: 'kroll', time: 'night' },
    '1939-10#2': { v: 'hall', style: 'kroll', brown: true, pull: true, time: 'night' },
    '1940-07#5': { v: 'hall', style: 'kroll', second: 'goering', time: 'night', shotsOrder: [1, 0, 2] },
    '1939-11#1': { v: 'beerhall', time: 'night', leave: true },
    '1940-02#3': { v: 'guildhall', sailors: true, time: 'day' },
    '1942-11#2': { v: 'guildhall', style: 'egyptian', time: 'night' },
    '1940-04#0': { v: 'hall', style: 'central', time: 'day' },
    '1940-05#0': { v: 'chamber', at: 'back', second: 'chamberlain', time: 'night' },
    '1940-05#2': { v: 'chamber', at: 'box', time: 'day' },
    '1940-06#1': { v: 'chamber', at: 'box', time: 'day', shotsOrder: [2, 0, 1] },
    '1940-07#2': { v: 'chamber', at: 'box', time: 'day', cheer: true, shotsOrder: [0, 2, 1] },
    '1940-08#3': { v: 'chamber', at: 'box', time: 'day', shotsOrder: [1, 0, 2] },
    '1942-07#2': { v: 'chamber', lords: true, at: 'oppback', second: 'churchill', secondPose: 'sitfold', time: 'day' },
    '1942-12#3': { v: 'chamber', lords: true, at: 'box', time: 'day', shotsOrder: [1, 2, 0] },
    '1943-07#1': { v: 'chamber', lords: true, at: 'box', time: 'night', mourning: true },
    '1945-01#2': { v: 'chamber', lords: true, at: 'box', time: 'day', rain: true },
    '1945-02#6': { v: 'chamber', lords: true, at: 'box', time: 'day', shotsOrder: [2, 1, 0] },
    '1940-06#4': { v: 'studio', time: 'night', alt: { v: 'parlour', time: 'night', weather: 'clear', paper: 'trellis', paperBg: '#6a604e', paperFg: '#4a4234', paperAcc: '#7a5a3a', curtainCol: '#2a1e1a', family: [{ role: 'father', custom: 'lean' }, { role: 'mother', custom: 'sithands' }, { role: 'granny', custom: 'sitback', slot: 3 }, { role: 'boy', custom: 'sitfloor', slot: 5 }] } },
    '1941-06#4': { v: 'studio', style: 'study', time: 'night' },
    '1940-09#1': { v: 'sportpalast', banner: 'WINTERHILFSWERK DES DEUTSCHEN VOLKES 1940/41', time: 'night' },
    '1943-02#3': { v: 'sportpalast', roar: true, time: 'night' },
    '1941-01#1': { v: 'hall', style: 'capitol', time: 'day' },
    '1941-12#3': { v: 'hall', style: 'capitol', time: 'day', shotsOrder: [1, 0, 2] },
    '1943-10#2': { v: 'posen', time: 'night' },
    '1945-06#6': { v: 'hall', style: 'sfopera', time: 'day' },
    'epilogue#3': { v: 'hall', style: 'chaillot', time: 'night' },
    '1940-06#2': { v: 'venezia', time: 'night', alt: { v: 'hall', style: 'gym', speaker: 'roosevelt', time: 'day' }, altFrom: 1 },
    '1942-03#2': { v: 'terowie', time: 'dusk' },
    '1944-08#6': { v: 'hdv', time: 'day' },
    '1945-09#3': { v: 'badinh', time: 'day' },
    '1944-05#5': { v: 'ankara', time: 'day' },
    '1942-08#1': { v: 'bombay', time: 'night' },
    'prologue#5': { v: 'heston', time: 'day', alt: { v: 'downing', time: 'night' }, altFrom: 99, altReact: true, altLine: 3 },
  });
  RADIO['1941-06#3'] = { v: 'moscowNoon' };
  RADIO['1941-07#1'] = { v: 'moscowDawn' };
  RADIO['1943-07#5'] = { v: 'romeNight' };
  RADIO['1944-08#5'] = { v: 'bucharest' };
  RADIO['1945-05#3'] = { v: 'whitehall' };
  RADIO['1945-08#5'] = { v: 'tokyo' };

  /* ================================================================== the kits */
  function sceneKey(scene, film) {
    let idx = (film.scenes || []).indexOf(scene);
    if (idx < 0) {
      const cap = JSON.stringify(scene.caption || '') + JSON.stringify((scene.lines || []).slice(0, 1));
      idx = (film.scenes || []).findIndex((q) => JSON.stringify(q.caption || '') + JSON.stringify((q.lines || []).slice(0, 1)) === cap);
    }
    return film.id + '#' + idx;
  }
  // mean luminance each venue is exposed to: [night, day]
  const TARGETS = {
    parlour: [58, 72], backkitchen: [60, 70], chequers: [58, 58], kitchenFR: [58, 70], salonFR: [54, 54], livingUS: [58, 72], farmUS: [74, 74], kitchenUS: [62, 76], apartmentUS: [56, 56], flatDE: [52, 52],
    tunnel: [50, 50], cellar: [44, 44], barracksIT: [56, 56], redsquare: [52, 84], moscowNoon: [68, 68], moscowDawn: [66, 66], whitehall: [66, 66], romeNight: [52, 52], bucharest: [50, 50], tokyo: [76, 76],
    chamber: [52, 54], hall: [50, 54], beerhall: [60, 60], sportpalast: [56, 56], guildhall: [58, 62], posen: [52, 52], studio: [52, 52],
    venezia: [52, 52], heston: [72, 72], downing: [46, 46], hdv: [62, 62], terowie: [58, 58], badinh: [72, 72], ankara: [74, 74], bombay: [48, 48],
  };
  const GRADE3D = { sat: 0.6, contrast: 1.12, bloom: 0.55, thresh: 0.62, exposure: 1.2, ink: 0.1, lift: [0.014, 0.015, 0.02], htint: [0.035, 0.014, -0.016], stint: [-0.008, 0.004, 0.02] };
  // people standing too close to the lens are left out of the shot (and the plate's own subject)
  // people too close to the lens are hidden: by their feet (a body standing over the camera) and by
  // their chest and head (a figure leaning or reaching into the frame from a little further off)
  const _nh = [0.9, 1.3, 1.6];
  function nearHide(world, c) {
    for (const r of world.people3 || []) {
      const hp = r.p.holder.position;
      const dx = hp.x - c.position.x, dz = hp.z - c.position.z;
      let near = dx * dx + dz * dz < 1.4 * 1.4;
      if (!near) {
        const sc = r.q.scale || r.q.s || 1;
        for (const h of _nh) {
          const dy = hp.y + h * sc - c.position.y;
          if (dx * dx + dy * dy + dz * dz < 0.75 * 0.75) near = true;
        }
      }
      // (a strict boolean: three.js only skips objects whose visible is exactly false)
      r.p.holder.visible = r.p !== world.hideP && (!near || !!r.q.keep);
    }
  }
  function camSet(world, sh, e, t) {
    world.camFn = (tt, c) => {
      const P = sh.to ? sh.P.map((v, i) => lerp(v, sh.to[i], e)) : sh.P;
      const Lk = sh.Lto ? sh.L.map((v, i) => lerp(v, sh.Lto[i], e)) : sh.L;
      const hs = sh.hand == null ? 0.006 : sh.hand;
      c.position.set(P[0] + Math.sin(tt * 0.37 + 1.3) * hs, P[1] + Math.sin(tt * 0.29) * hs * 0.7, P[2] + Math.sin(tt * 0.23 + 2.1) * hs * 0.5);
      const f = sh.fovTo ? lerp(sh.fov || 45, sh.fovTo, e) : sh.fov || 45;
      if (c.fov !== f) {
        c.fov = f;
        c.updateProjectionMatrix();
      }
      c.lookAt(Lk[0], Lk[1], Lk[2]);
      nearHide(world, c);
      if (sh.roll) c.rotateZ(sh.roll);
      if (sh.shake && world.shakeFn) {
        const s = world.shakeFn(tt) * sh.shake;
        if (s > 0) {
          const f = Math.floor(tt * 30);
          c.rotateZ((hh(f) - 0.5) * s);
          c.rotateX((hh(f * 1.7 + 3) - 0.5) * s * 0.6);
        }
      }
    };
  }
  /* close-ups and listener inserts: the set itself, out of focus, behind the bust. The camera
     stands in front of the subject (whose own figure is hidden) and looks past the head so the
     head falls where the flat kit draws the bust; face = the side the bust looks toward */
  const PLATE_THUMB = {};
  function closePlate(world, S2, t, info, seg, face, subj) {
    if (!subj) {
      // no one to stand in front of (a street, a barrack room): an eye-level view of the place
      const pc = world.plateCam || (world.shots && (world.shots[1] || world.shots[0]));
      if (!pc) return false;
      const k = clamp((t - seg.a) / Math.max(0.5, seg.b - seg.a));
      camSet(world, Object.assign({}, pc, { hand: 0.004 }), 0.3 + 0.4 * k, t);
      return platePaint(world, S2, t, face, world.plate || {});
    }
    const q = subj.q;
    const sit = /sit|lean|hands|back|huddle|phones|seiza/.test((q.custom || '') + (q.pose || ''));
    const sc = q.scale || q.s || 1;
    const head = new T.Vector3(q.x, (q.y || 0) + (sit ? 1.18 : 1.6) * sc, q.z);
    const pc = world.plate || {};
    const hd = (q.heading || 0) + (pc.turn || 0) * face;
    const fwd = new T.Vector3(Math.sin(hd), 0, Math.cos(hd));
    const r = new T.Vector3().crossVectors(fwd.clone().negate(), new T.Vector3(0, 1, 0)).normalize();
    const k = clamp((t - seg.a) / Math.max(0.5, seg.b - seg.a));
    const cam = head.clone().addScaledVector(fwd, pc.dist || 2.6);
    cam.y += pc.lift == null ? 0.06 : pc.lift;
    cam.addScaledVector(r, -face * 0.1 * k);
    if (world.bounds) {
      const b = world.bounds, m = 0.25;
      cam.x = clamp(cam.x, b[0] + m, b[1] - m);
      cam.z = clamp(cam.z, b[2] + m, b[3] - m);
    }
    const look = head.clone().addScaledVector(r, face * (pc.side || 0.9));
    look.y += pc.lookUp || 0;
    world.hideP = subj.p;
    world.camFn = (tt, c) => {
      c.position.copy(cam);
      if (c.fov !== (pc.fov || 40)) {
        c.fov = pc.fov || 40;
        c.updateProjectionMatrix();
      }
      c.lookAt(look);
      nearHide(world, c);
    };
    return platePaint(world, S2, t, face, pc);
  }
  // render the plate (half size, the subject hidden), expose it on its own mean, lay it in out of focus
  function platePaint(world, S2, t, face, pc) {
    // rendered at half size: it is thrown out of focus anyway
    const R0 = W3.renderer(), x0 = R0.toneMappingExposure;
    R0.toneMappingExposure = world.tmxMean || 1;
    let cv;
    try {
      cv = world.render(t, Math.max(160, Math.round(S2.pw * 0.5)), Math.max(68, Math.round(S2.ph * 0.5)));
    } finally {
      world.hideP = null;
      R0.toneMappingExposure = x0;
    }
    // its exposure measured on the frame itself (a thumbnail), aimed at a dim mean
    const tc = PLATE_THUMB.c || (PLATE_THUMB.c = mk(32, 14));
    const tg = tc.getContext('2d', { willReadFrequently: true });
    tg.drawImage(cv, 0, 0, 32, 14);
    const px = tg.getImageData(0, 0, 32, 14).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += Math.min(210, 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    const mean = sum / (32 * 14);
    const ex = clamp((pc.target || 62) / Math.max(3, mean), 0.4, 3.2) * (pc.gain || 1);
    S2.layer({ d: 0.2, blur: 0.85 }, (g) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.filter = `brightness(${ex.toFixed(2)}) saturate(0.8)`;
      g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height);
      g.filter = 'none';
      const gr = g.createLinearGradient(0, 0, g.canvas.width, 0);
      gr.addColorStop(face > 0 ? 0 : 1, 'rgba(0,0,0,0.5)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.14)');
      gr.addColorStop(face > 0 ? 1 : 0, 'rgba(0,0,0,0.04)');
      g.fillStyle = gr;
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    });
    return true;
  }
  /* exposure per camera set-up, measured once when the world is built: each set-up is rendered
     small, its (highlight-clipped) mean luminance read back, and the grade's exposure chosen to
     bring it to the venue's target. Deterministic, so frames stay seekable. */
  function probe(world) {
    const R = W3.renderer(), gl = R.getContext();
    const pw = 128, ph = 54, px = new Uint8Array(pw * ph * 4);
    const pools = [world.shots || [], world.react || []];
    // measured once offline and shipped (voice3d_expo.js): the same numbers, without the renders
    const C = world.pkey && NF.VOICE_EXPO && NF.VOICE_EXPO[world.pkey];
    if (C && C.s.length === pools[0].length && C.r.length === pools[1].length) {
      if (!C.e) world.scene.environment = null;
      [C.s, C.r].forEach((list, pi) =>
        list.forEach((v, i) => {
          if (v && !pools[pi][i].expo) {
            pools[pi][i].tmx = v[0];
            pools[pi][i].expo = v[1];
          }
        })
      );
      const all = pools[0].concat(pools[1]).filter((q) => q.tmx);
      world.expoMean = all.length ? all.reduce((a, q) => a + q.expo, 0) / all.length : 1.1;
      world.tmxMean = all.length ? all.reduce((a, q) => a + q.tmx, 0) / all.length : 1;
      return;
    }
    const preset = pools.map((pool) => pool.map((sh) => !!sh.expo));
    let envKept = 1;
    const meanOf = () => {
      gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let s = 0;
      for (let i = 0; i < px.length; i += 4) s += Math.min(165, 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
      return Math.max(0.5, s / (pw * ph));
    };
    const e0 = R.toneMappingExposure;
    const tmxMax = world.tmxMax || (world.expoMax ? world.expoMax * 1.4 : 4.5);
    // the lights stand still and every probe is taken at the same moment, so the shadow maps
    // drawn for the first probe serve all the others (on a software renderer the shadow pass is
    // most of the cost of these small renders)
    const sm = R.shadowMap, au = sm.autoUpdate;
    sm.autoUpdate = false;
    sm.needsUpdate = true;
    try {
      R.toneMappingExposure = 1;
      // a broken environment map blackens every surface: test it once, drop it if so
      if (world.scene.environment && pools[0][0]) {
        camSet(world, pools[0][0], 0.5, 1.2);
        world.render(1.2, pw, ph);
        const withEnv = meanOf();
        const env = world.scene.environment;
        world.scene.environment = null;
        world.render(1.2, pw, ph);
        const without = meanOf();
        if (withEnv >= without * 0.6) world.scene.environment = env;
        else envKept = 0;
      }
      for (const pool of pools)
        for (const sh of pool) {
          if (sh.expo) continue;
          camSet(world, sh, 0.5, 1.2);
          const target = sh.target || world.target || 60;
          R.toneMappingExposure = 1;
          world.render(1.2, pw, ph);
          const m0 = meanOf();
          // the light is lifted (or lowered) before the tone curve, the remainder trimmed after it
          const tmx = clamp(Math.pow(target / m0, 1.15), world.tmxMin || 0.55, tmxMax);
          R.toneMappingExposure = tmx;
          world.render(1.2, pw, ph);
          const m1 = meanOf();
          sh.tmx = tmx;
          sh.expo = clamp(target / m1, 0.85, 1.35);
        }
    } finally {
      R.toneMappingExposure = e0;
      sm.autoUpdate = au;
      sm.needsUpdate = true;
    }
    const all = pools[0].concat(pools[1]).filter((q) => q.tmx);
    world.expoMean = all.length ? all.reduce((a, q) => a + q.expo, 0) / all.length : 1.1;
    world.tmxMean = all.length ? all.reduce((a, q) => a + q.tmx, 0) / all.length : 1;
    // kept for tools/voice-expo.js, which writes them out for shipping
    if (world.pkey) {
      const out = (NF.VOICE_EXPO_OUT = NF.VOICE_EXPO_OUT || {});
      const r4 = (x) => Math.round(x * 1e4) / 1e4;
      out[world.pkey] = { e: envKept, s: pools[0].map((q, i) => (preset[0][i] || !q.tmx ? null : [r4(q.tmx), r4(q.expo)])), r: pools[1].map((q, i) => (preset[1][i] || !q.tmx ? null : [r4(q.tmx), r4(q.expo)])) };
    }
  }
  function wrap(kit, base, TABLE, fallback) {
    return function (scene, film) {
      const shot = base(scene, film);
      if (!use3D() || !shot || !shot.segAt || !shot.info3d) return shot;
      T = W3.T();
      const key = sceneKey(scene, film);
      const spec0 = TABLE[key] || fallback(shot.info3d, scene, film);
      if (!spec0 || !VENUES[spec0.v]) return shot;
      const info3d = shot.info3d;
      const S = Object.assign({ seed: info3d.seed || 1, key, nat: info3d.nation, speaker: info3d.speaker }, spec0);
      if (S.time == null) S.time = info3d.night ? 'night' : 'day';
      // a second place in the same scene (the same evening elsewhere; the arrival, then the window)
      const SA = S.alt && VENUES[S.alt.v] ? Object.assign({ seed: (info3d.seed || 1) + 7, key: key + '|alt', nat: info3d.nation, speaker: S.speaker }, S.alt) : null;
      if (SA && SA.time == null) SA.time = S.time;
      const draw2d = shot.draw;
      const g0 = shot.grade || {};
      const wkey = 'voice|' + key + '|' + (info3d.seed || 0);
      let segCache = null;
      const segsFor = (info) => {
        if (segCache && segCache.dur === info.dur) return segCache.list;
        const list = [];
        for (let tt = 0; tt < info.dur; ) {
          const s = shot.segAt(info, tt);
          list.push(s);
          tt = s.b + 0.001;
          if (list.length > 60) break;
        }
        segCache = { dur: info.dur, list };
        return list;
      };
      const build = (spec, k2) =>
        W3.cached(k2, () => {
          T = W3.T();
          const w = VENUES[spec.v](spec, { scene, film, info3d });
          w.pkey = k2.replace(/\|\d+(\|alt)?$/, '$1');
          // the same set used for several scenes: its camera set-ups in another order
          if (spec.shotsOrder && w.shots) w.shots = spec.shotsOrder.map((i) => w.shots[i]).filter(Boolean);
          WAVE_T.value = 0;
          w.on((tt) => (WAVE_T.value = tt));
          if (w.target == null) {
            const tg = TARGETS[spec.v];
            w.target = tg ? (spec.time === 'day' ? tg[1] : tg[0]) : 60;
          }
          try {
            probe(w);
          } catch (e) {
            /* keep the venue's own exposure */
          }
          return w;
        });
      const lineAt = (info, t) => {
        let li = -1;
        (info.lines || []).forEach((L, i) => {
          if (L.start != null && t >= L.start - 0.1) li = i;
        });
        return li;
      };
      // a venue that fails to build falls back to the flat kit for the whole scene
      let broken = false;
      shot.draw = (S2, t, info) => {
        if (broken) {
          shot.grade = g0;
          return draw2d(S2, t, info);
        }
        try {
          return draw3d(S2, t, info);
        } catch (e) {
          broken = true;
          console.warn('voice3d: 3D set failed, using the flat kit', key, e);
          shot.grade = g0;
          return draw2d(S2, t, info);
        }
      };
      const draw3d = (S2, t, info) => {
        const F = window.__voiceForce;
        let seg = shot.segAt(info, t);
        let react = kit === 'speech' && REACT3D && seg.type === 'insert' && seg.ins === 'react';
        if (F) {
          react = !!F.react;
          seg = { type: react ? 'insert' : 'wide', a: 0, b: info.dur };
        }
        const getAlt = () => build(SA, wkey + '|alt');
        // the second set is built together with the first, at the cut (hidden in the dip to black)
        const getWorld = () => {
          const w = build(S, wkey);
          if (SA) {
            getAlt();
            build(S, wkey);
          }
          return w;
        };
        // a radio's listener insert is a tighter shot of the room itself, the people listening in it
        // (not a generic bust pasted over the set)
        const lis = kit === 'radio' && !F && seg.type === 'insert' && seg.ins === 'listener';
        // the radio insert: the set in this room, if the room has one (loudspeaker squares do not)
        let rad = false;
        if (kit === 'radio' && !F && seg.type === 'insert' && seg.ins === 'radio') {
          try {
            rad = !!getWorld().radio3;
          } catch (e) {
            rad = false;
          }
        }
        if (seg.type !== 'wide' && !react && !lis && !rad) {
          shot.grade = g0;
          const listener = kit === 'radio' && seg.type === 'insert' && seg.ins === 'listener';
          if (seg.type === 'close' || listener) {
            let ok = false;
            try {
              const useAlt = SA && S.altLine != null && lineAt(info, t) >= S.altLine;
              const w = useAlt ? getAlt() : getWorld();
              w.dur = info.dur;
              w.info = info;
              const ppl = w.people3 || [];
              const subj = listener ? w.listener3 || ppl.find((r) => !r.q.id || /^__p/.test(r.q.id)) || ppl[0] : w.speaker3 || ppl.find((r) => r.q.id === seg.who);
              ok = closePlate(w, S2, t, info, seg, listener ? -1 : 1, subj);
            } catch (e) {
              ok = false;
            }
            if (ok) {
              const SH = NF.shots, bg = SH.closeBg;
              SH.closeBg = () => {};
              try {
                return draw2d(S2, t, info);
              } finally {
                SH.closeBg = bg;
              }
            }
          }
          return draw2d(S2, t, info);
        }
        // which camera set-up: wides cycle through world.shots, reactions through world.react
        const segs = segsFor(info);
        let idx = 0;
        if (F) idx = (F.cam || 0) + (F.alt && SA ? (S.altFrom == null ? 1 : S.altFrom) : 0);
        else if (lis || rad) idx = 0;
        else {
          const same = segs.filter((s) => (react ? s.type === 'insert' && s.ins === 'react' : s.type === 'wide'));
          idx = Math.max(0, same.findIndex((s) => s.a === seg.a));
        }
        let wv, pool, wi = idx;
        const altFrom = S.altFrom == null ? 1 : S.altFrom;
        if (SA && ((react && (S.altReact || (F && F.alt))) || (!react && idx >= altFrom))) {
          wv = getAlt();
          pool = react ? wv.react || wv.shots : wv.shots;
          if (!react) wi = idx - altFrom;
        } else {
          wv = getWorld();
          pool = react ? wv.react || wv.shots : wv.shots;
        }
        wv.dur = info.dur;
        wv.info = info;
        const sh = pool[wi % pool.length];
        const k = F && F.k != null ? F.k : clamp((t - seg.a) / Math.max(0.5, seg.b - seg.a));
        // the speaker has gone (a later wide of the hall he left)
        wv.hideP = sh.hideSpeaker && wv.speaker3 ? wv.speaker3.p : null;
        let framed = false;
        if (rad && wv.radio3) {
          // close on the set: a little above and to one side of the dial, easing in
          const R3 = wv.radio3, side = new T.Vector3(-R3.fwd.z, 0, R3.fwd.x);
          const e = k * k * (3 - 2 * k);
          const cam = R3.at.clone().addScaledVector(R3.fwd, 1.05 - 0.2 * e).addScaledVector(side, 0.34 - 0.08 * e);
          cam.y += 0.07;
          const look = R3.at.clone();
          look.y += 0.03;
          wv.camFn = (tt, c) => {
            c.position.set(cam.x + Math.sin(tt * 0.37 + 1.3) * 0.002, cam.y + Math.sin(tt * 0.29) * 0.0015, cam.z);
            if (c.fov !== 34) {
              c.fov = 34;
              c.updateProjectionMatrix();
            }
            c.lookAt(look);
            nearHide(wv, c);
          };
          framed = true;
        }
        if (lis) {
          // a medium shot of one of the people listening: three-quarter front, easing in. The
          // listener is the one the camera can see clearly (no one else standing in the way).
          const ppl = wv.people3 || [];
          const first = wv.listener3 || ppl.find((r) => !r.q.id || /^__p/.test(r.q.id)) || ppl[0];
          const setup = (subj, kk, sideSel) => {
            const q = subj.q;
            const sit = /sit|lean|hands|back|huddle|phones|seiza/.test((q.custom || '') + (q.pose || ''));
            const sc = q.scale || q.s || 1;
            const head = new T.Vector3(q.x, (q.y || 0) + (sit ? 1.18 : 1.6) * sc, q.z);
            const hd = q.heading || 0, fwd = new T.Vector3(Math.sin(hd), 0, Math.cos(hd));
            const r = new T.Vector3().crossVectors(fwd.clone().negate(), new T.Vector3(0, 1, 0)).normalize();
            const side = sideSel || (hh((q.x || 0) * 3.1 + (q.z || 0)) < 0.5 ? 1 : -1);
            const cam = head.clone().addScaledVector(fwd, 2.05 - 0.3 * kk).addScaledVector(r, side * 0.75);
            cam.y += 0.1;
            let out = 0;
            if (wv.bounds) {
              const b = wv.bounds, m = 0.25;
              const cx = clamp(cam.x, b[0] + m, b[1] - m), cz = clamp(cam.z, b[2] + m, b[3] - m);
              out = Math.hypot(cx - cam.x, cz - cam.z);
              cam.x = cx;
              cam.z = cz;
            }
            // anyone nearer than the listener who stands inside the frame blocks the shot, the more
            // so the more of the frame they cover (a body beside the lens covers a third of it)
            let occ = 0;
            const view = head.clone().sub(cam), vd = view.length();
            view.normalize();
            const d = new T.Vector3();
            for (const o of ppl) {
              if (o === subj || o.p === wv.hideP) continue;
              const P = o.p.holder.position, osc = o.q.scale || o.q.s || 1;
              d.set(P.x - cam.x, P.y + 1.15 * osc - cam.y, P.z - cam.z);
              const dist = d.length();
              if (dist > vd + 0.2 || dist < 0.05) continue;
              const ang = Math.acos(clamp(d.dot(view) / dist, -1, 1));
              const half = Math.atan(0.32 / dist);
              if (ang < 0.3 + half) occ += dist < 1.6 ? 3 : 1;
              else if (ang < 0.62 + half && dist < 1.4) occ += 1;
            }
            return { head, cam, score: occ * 10 + out * 4 + (subj === first ? 0 : 0.5) + (/lie/.test(q.pose || '') ? 20 : 0) };
          };
          let subj = null, S0 = null, side0 = 0;
          for (const cand of ppl) {
            if (!cand.q || cand.p === wv.hideP || (wv.speaker3 && cand === wv.speaker3)) continue;
            for (const sd of [1, -1]) {
              const su = setup(cand, 0.5, sd);
              if (!S0 || su.score < S0.score) {
                S0 = su;
                subj = cand;
                side0 = sd;
              }
            }
          }
          if (subj && subj.q) {
            const { head, cam } = setup(subj, k, side0);
            const look = head.clone();
            look.y -= 0.16;
            wv.camFn = (tt, c) => {
              c.position.set(cam.x + Math.sin(tt * 0.37 + 1.3) * 0.004, cam.y + Math.sin(tt * 0.29) * 0.003, cam.z);
              if (c.fov !== 36) {
                c.fov = 36;
                c.updateProjectionMatrix();
              }
              c.lookAt(look);
              nearHide(wv, c);
            };
            framed = true;
          }
        }
        if (!framed) camSet(wv, sh, k * k * (3 - 2 * k), t);
        shot.grade = Object.assign({}, g0, GRADE3D, wv.grade || {}, sh.grade || {});
        if (sh.expo) shot.grade.exposure = sh.expo;
        const R0 = W3.renderer(), x0 = R0.toneMappingExposure;
        R0.toneMappingExposure = sh.tmx || 1;
        let cv;
        try {
          cv = wv.render(t, S2.pw, S2.ph);
        } finally {
          wv.hideP = null;
          R0.toneMappingExposure = x0;
        }
        S2.screen((g) => g.drawImage(cv, 0, 0, W, H));
      };
      return shot;
    };
  }
  K.radio = wrap('radio', baseRadio, RADIO, radioFallback);
  K.speech = wrap('speech', baseSpeech, SPEECH, speechFallback);
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.radio = true;
  NF.KITS3D.speech = true;
  NF.VOICE3D = { RADIO, SPEECH, VENUES, tex: (k) => TX.get(k) };
})();
