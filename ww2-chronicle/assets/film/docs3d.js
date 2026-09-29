/* Noir Film engine — 3D documents: typewriters, teleprinters, telegram forms, letters, diaries, leaflets.
   Replaces the flat 'telegram' kit when WebGL is available. Every moving part is a pure function of
   scene time, so any frame can be rendered directly (seekable).

   params: medium  teletype | typewriter | telegraph | letter | diary | leaflet
           text    {en, tr}           the words that appear on the paper
           setting office | green | bulb | bunker | candle | tunnel | field | ship | newsroom
           stamp   {en, tr} | string  red rubber stamp added after the text is complete
           shadow  true               a silhouette passes between the lamp and the paper
           pencil  true               (letter) graphite instead of ink
           date    {en, tr}           (letter) date written in the top corner              */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatTelegram || K.telegram;
  K.__flatTelegram = flat;
  const use3D = () => W3.available() && !NF.force2D;
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const hh = (n) => W3.hash(n);
  const MONO = '"Courier Prime", "Courier New", monospace';
  const HAND = '"Cedarville Cursive", "Source Serif 4", cursive';
  const SERIF = '"Source Serif 4", Georgia, serif';
  const SANS = '"Source Sans 3", Arial, sans-serif';
  let T = null;
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  const loc = (v, lang) => (v == null ? '' : typeof v === 'string' ? v : v[lang] || v.en || '');

  /* ------------------------------------------------------------------ surfaces (tileable canvases, cached) */
  const SURF = {};
  function surface(name) {
    if (SURF[name]) return SURF[name];
    const S = 1024;
    const c = mk(S, S), g = c.getContext('2d'), R = W3.rng(name.length * 977 + name.charCodeAt(0) * 31);
    const blob = (x, y, r, col) => {
      for (const ox of [-S, 0, S])
        for (const oy of [-S, 0, S]) {
          const X = x + ox, Y = y + oy;
          if (X + r < 0 || X - r > S || Y + r < 0 || Y - r > S) continue;
          const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
          gr.addColorStop(0, col);
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(X - r, Y - r, 2 * r, 2 * r);
        }
    };
    const speck = (n, col, a0, a1, s0 = 1, s1 = 3) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = `rgba(${col},${a0 + R() * (a1 - a0)})`;
        g.fillRect(R() * S, R() * S, s0 + R() * (s1 - s0), s0 + R() * (s1 - s0) * 0.5);
      }
    };
    if (name === 'wood' || name === 'woodDark' || name === 'olive' || name === 'planks') {
      const planks = name === 'planks' ? 3 : 4, ph = S / planks;
      const tone = name === 'olive' ? [66, 70, 48] : name === 'woodDark' ? [46, 28, 16] : name === 'planks' ? [92, 74, 52] : [74, 44, 24];
      for (let p = 0; p < planks; p++) {
        const y0 = p * ph, v = 0.8 + R() * 0.32;
        g.save();
        g.beginPath();
        g.rect(0, y0, S, ph);
        g.clip();
        g.fillStyle = `rgb(${(tone[0] * v) | 0},${(tone[1] * v) | 0},${(tone[2] * v) | 0})`;
        g.fillRect(0, y0, S, ph);
        for (let i = 0; i < 180; i++) {
          const yy = y0 + R() * ph, a1 = 2 + R() * 7, k1 = 1 + Math.floor(R() * 3), k2 = 3 + Math.floor(R() * 5), p1 = R() * TAU, p2 = R() * TAU;
          const dark = R() < 0.72;
          g.strokeStyle = dark ? `rgba(16,8,3,${0.05 + R() * 0.2})` : `rgba(160,110,66,${0.03 + R() * 0.07})`;
          g.lineWidth = 0.5 + R() * 2.4;
          g.beginPath();
          for (let x = 0; x <= S; x += 8) {
            const y = yy + Math.sin((x / S) * TAU * k1 + p1) * a1 + Math.sin((x / S) * TAU * k2 + p2) * a1 * 0.35;
            if (x === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
          }
          g.stroke();
        }
        g.restore();
        g.fillStyle = 'rgba(6,3,1,0.85)';
        g.fillRect(0, y0, S, name === 'planks' ? 5 : 3);
        g.fillStyle = 'rgba(170,120,80,0.08)';
        g.fillRect(0, y0 + 3, S, 1);
      }
      speck(9000, '8,4,2', 0, 0.22, 1, 4);
      for (let i = 0; i < 10; i++) blob(R() * S, R() * S, 80 + R() * 220, R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,200,150,0.05)');
      for (let i = 0; i < 50; i++) {
        g.strokeStyle = `rgba(200,150,100,${0.03 + R() * 0.06})`;
        g.lineWidth = 0.7;
        const x = R() * S, y = R() * S, a = (R() - 0.5) * 0.5, l = 20 + R() * 140;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      if (name === 'olive') for (let i = 0; i < 40; i++) blob(R() * S, R() * S, 6 + R() * 26, 'rgba(120,96,70,0.5)');
    } else if (name === 'concrete') {
      g.fillStyle = '#5a5750';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 70; i++) blob(R() * S, R() * S, 40 + R() * 200, R() < 0.5 ? `rgba(20,18,15,${0.1 + R() * 0.15})` : `rgba(210,205,190,${0.05 + R() * 0.08})`);
      for (let y = 0; y < S; y += 128) {
        g.fillStyle = 'rgba(20,18,16,0.4)';
        g.fillRect(0, y, S, 2);
        for (let i = 0; i < 26; i++) {
          g.fillStyle = `rgba(30,28,24,${R() * 0.12})`;
          g.fillRect(0, y + R() * 128, S, 1);
        }
      }
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = `rgba(15,14,12,${0.2 + R() * 0.5})`;
        g.beginPath();
        g.arc(R() * S, R() * S, 0.5 + R() * 2.2, 0, TAU);
        g.fill();
      }
      for (let i = 0; i < 26; i++) {
        const x = R() * S, w = 6 + R() * 30, y = R() * S * 0.6, l = 100 + R() * 400;
        const gr = g.createLinearGradient(0, y, 0, y + l);
        gr.addColorStop(0, `rgba(25,22,18,${0.1 + R() * 0.2})`);
        gr.addColorStop(1, 'rgba(25,22,18,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, w, l);
      }
    } else if (name === 'rock') {
      // pale limestone, pick-cut
      g.fillStyle = '#8a7a60';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 160; i++) blob(R() * S, R() * S, 20 + R() * 170, R() < 0.55 ? `rgba(30,22,12,${0.12 + R() * 0.22})` : `rgba(230,210,170,${0.06 + R() * 0.1})`);
      for (let i = 0; i < 900; i++) {
        const x = R() * S, y = R() * S, a = -0.9 + R() * 0.5, l = 10 + R() * 30;
        g.strokeStyle = `rgba(40,30,18,${0.08 + R() * 0.2})`;
        g.lineWidth = 1 + R() * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(20,14,8,${0.3 + R() * 0.4})`;
        g.lineWidth = 0.8 + R() * 2;
        let x = R() * S, y = R() * S;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 8; k++) {
          x += (R() - 0.5) * 60;
          y += R() * 40;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      speck(5000, '20,14,8', 0.05, 0.35, 1, 3);
    } else if (name === 'canvas') {
      g.fillStyle = '#6e6448';
      g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 3) {
        g.fillStyle = `rgba(30,26,16,${0.05 + R() * 0.06})`;
        g.fillRect(0, y, S, 1);
      }
      for (let x = 0; x < S; x += 3) {
        g.fillStyle = `rgba(200,190,150,${0.02 + R() * 0.035})`;
        g.fillRect(x, 0, 1, S);
      }
      for (let i = 0; i < 30; i++) blob(R() * S, R() * S, 30 + R() * 160, R() < 0.6 ? `rgba(30,24,12,${0.1 + R() * 0.15})` : `rgba(220,200,150,${0.05 + R() * 0.06})`);
      for (const x of [0, 512]) {
        g.fillStyle = 'rgba(20,18,10,0.35)';
        g.fillRect(x, 0, 5, S);
        for (let y = 0; y < S; y += 12) {
          g.fillStyle = 'rgba(210,200,160,0.25)';
          g.fillRect(x + 8, y, 2, 6);
        }
      }
    } else if (name === 'steel') {
      g.fillStyle = '#5e6264';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 50; i++) blob(R() * S, R() * S, 30 + R() * 200, R() < 0.5 ? `rgba(20,22,24,${0.1 + R() * 0.12})` : `rgba(200,205,210,${0.04 + R() * 0.06})`);
      const rivet = (x, y) => {
        const gr = g.createRadialGradient(x - 2, y - 2, 0, x, y, 6);
        gr.addColorStop(0, 'rgba(210,215,220,0.6)');
        gr.addColorStop(0.5, 'rgba(90,95,98,0.9)');
        gr.addColorStop(1, 'rgba(20,20,22,0.9)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, 5.5, 0, TAU);
        g.fill();
      };
      for (const p of [0, 512]) {
        g.fillStyle = 'rgba(15,16,17,0.75)';
        g.fillRect(p, 0, 3, S);
        g.fillRect(0, p, S, 3);
        for (let k = 16; k < S; k += 32) {
          rivet(p + 14, k);
          rivet(k, p + 14);
        }
      }
      for (let i = 0; i < 22; i++) {
        const x = R() * S, y = R() * S, l = 60 + R() * 260;
        const gr = g.createLinearGradient(0, y, 0, y + l);
        gr.addColorStop(0, `rgba(90,50,20,${0.2 + R() * 0.25})`);
        gr.addColorStop(1, 'rgba(90,50,20,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, 2 + R() * 6, l);
      }
      speck(4000, '20,20,20', 0.05, 0.3, 1, 3);
    } else if (name === 'leather') {
      g.fillStyle = '#1f3024';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 40; i++) blob(R() * S, R() * S, 40 + R() * 200, R() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(120,150,110,0.05)');
      for (let i = 0; i < 26000; i++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '150,170,140'},${R() * 0.08})`;
        g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2);
      }
    } else if (name === 'paper') {
      g.fillStyle = '#d6cdb8';
      g.fillRect(0, 0, S, S);
      speck(14000, '110,95,70', 0.02, 0.08, 1, 4);
      for (let i = 0; i < 12; i++) blob(R() * S, R() * S, 60 + R() * 200, 'rgba(150,120,70,0.06)');
    } else if (name === 'crinkle') {
      // crackle paint on a teleprinter case (used as bump)
      g.fillStyle = '#808080';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 40000; i++) {
        const v = R() < 0.5 ? 40 : 200;
        g.fillStyle = `rgba(${v},${v},${v},${0.08 + R() * 0.15})`;
        g.beginPath();
        g.arc(R() * S, R() * S, 1 + R() * 3.5, 0, TAU);
        g.fill();
      }
    } else if (name === 'stone') {
      g.fillStyle = '#a8a294';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 80; i++) blob(R() * S, R() * S, 30 + R() * 200, R() < 0.5 ? `rgba(60,56,48,${0.08 + R() * 0.12})` : `rgba(240,236,225,${0.05 + R() * 0.08})`);
      speck(9000, '60,56,48', 0.04, 0.2, 1, 3);
      for (const p of [0, 512]) {
        g.fillStyle = 'rgba(50,46,40,0.35)';
        g.fillRect(p, 0, 2, S);
        g.fillRect(0, p, S, 2);
      }
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    const bump = new T.CanvasTexture(c);
    bump.colorSpace = T.NoColorSpace;
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    return (SURF[name] = { map, bump, canvas: c });
  }
  function surfMat(name, rx, ry, o = {}) {
    const s = surface(name);
    const map = s.map.clone(), bump = s.bump.clone();
    map.repeat.set(rx, ry);
    bump.repeat.set(rx, ry);
    map.needsUpdate = bump.needsUpdate = true;
    return new T.MeshStandardMaterial(Object.assign({ map, bumpMap: bump, bumpScale: o.bumpScale == null ? 1.2 : o.bumpScale, roughness: 0.6, metalness: 0 }, o.mat || {}));
  }

  /* a dim room reflected in glossy surfaces: a warm lamp blob, a window, darkness */
  let ENV = null;
  function envMap(renderer) {
    if (ENV) return ENV;
    const c = mk(256, 128), g = c.getContext('2d');
    g.fillStyle = '#050403';
    g.fillRect(0, 0, 256, 128);
    const gr = g.createRadialGradient(80, 34, 0, 80, 34, 30);
    gr.addColorStop(0, 'rgba(255,215,160,1)');
    gr.addColorStop(0.3, 'rgba(255,190,120,0.5)');
    gr.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(120,135,160,0.35)';
    g.fillRect(170, 30, 30, 36);
    g.fillStyle = 'rgba(40,30,20,0.6)';
    g.fillRect(0, 90, 256, 38);
    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.colorSpace = T.SRGBColorSpace;
    const pm = new T.PMREMGenerator(renderer);
    ENV = pm.fromEquirectangular(tex).texture;
    pm.dispose();
    return ENV;
  }

  /* ------------------------------------------------------------------ text layout and timing */
  function layoutText(g, text, o) {
    g.font = o.font;
    const words = text.replace(/[ \t\n\r]+/g, ' ').trim().split(' ');
    const lines = [];
    let cur = '';
    const fits = (s) => (o.maxChars ? s.length <= o.maxChars : g.measureText(s).width <= o.maxW);
    for (const w0 of words) {
      let w = w0;
      const cand = cur ? cur + ' ' + w : w;
      if (fits(cand)) {
        cur = cand;
        continue;
      }
      if (cur) lines.push(cur);
      while (!fits(w) && w.length > 1) {
        let k = w.length - 1;
        while (k > 1 && !fits(w.slice(0, k))) k--;
        lines.push(w.slice(0, k));
        w = w.slice(k);
      }
      cur = w;
    }
    if (cur) lines.push(cur);
    const chars = [];
    lines.forEach((ln, li) => {
      const lw = o.pitch ? ln.length * o.pitch : g.measureText(ln).width;
      const x0 = o.align === 'center' ? o.x0 + (o.maxW - lw) / 2 : o.x0;
      for (let k = 0; k < ln.length; k++) {
        const x = o.pitch ? x0 + k * o.pitch : x0 + g.measureText(ln.slice(0, k)).width;
        const w = o.pitch || g.measureText(ln[k]).width;
        chars.push({ ch: ln[k], x, w, y: o.y0 + li * o.lineH, line: li, col: k, x0 });
      }
    });
    return { lines, chars };
  }
  function schedule(L, t0, span, o = {}) {
    const n = L.chars.length, nl = L.lines.length;
    const pause = o.pause || 0;
    let units = 0;
    for (const c of L.chars) units += c.ch === ' ' ? 1.35 : 1;
    const dt = Math.max(0.018, (span - pause * Math.max(0, nl - 1)) / Math.max(1, units));
    const times = new Float32Array(n);
    let t = t0;
    for (let i = 0; i < n; i++) {
      if (i > 0 && L.chars[i].line !== L.chars[i - 1].line) t += pause;
      times[i] = t + (o.jitter ? (hh(i * 3.7 + 1) - 0.5) * dt * o.jitter : 0);
      t += dt * (L.chars[i].ch === ' ' ? 1.35 : 1);
    }
    const lineEnd = [];
    for (let i = 0; i < n; i++) if (i === n - 1 || L.chars[i + 1].line !== L.chars[i].line) lineEnd.push(times[i] + dt * 0.6);
    return { times, lineEnd, dt, end: n ? times[n - 1] + dt : t0 };
  }
  function countAt(times, t) {
    let lo = 0, hi = times.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (times[m] <= t) lo = m + 1;
      else hi = m;
    }
    return lo;
  }

  /* ink noise used to break up typed and written strokes */
  const INK = {};
  function inkNoise(w, h, kind) {
    const key = kind + w + 'x' + h;
    if (INK[key]) return INK[key];
    const c = mk(w, h), g = c.getContext('2d'), R = W3.rng(w * 7 + h);
    if (kind === 'type') {
      for (let i = 0; i < (w * h) / 55; i++) {
        g.fillStyle = `rgba(0,0,0,${0.25 + R() * 0.6})`;
        g.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6);
      }
    } else if (kind === 'pencil') {
      for (let i = 0; i < (w * h) / 16; i++) {
        g.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.6})`;
        g.fillRect(R() * w, R() * h, 1, 1);
      }
    } else {
      for (let i = 0; i < 90; i++) {
        const x = R() * w, y = R() * h, r = 20 + R() * 80;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(0,0,0,0.3)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    }
    return (INK[key] = c);
  }

  /* ------------------------------------------------------------------ paper canvases */
  function paperGround(g, w, h, seed, o = {}) {
    const R = W3.rng(seed);
    g.fillStyle = o.color || '#dcd3be';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 260; i++) {
      g.fillStyle = `rgba(${100 + R() * 50},${85 + R() * 40},${55 + R() * 30},${0.02 + R() * 0.06})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 5, 1 + R() * 1.5);
    }
    for (let i = 0; i < 7; i++) {
      const x = R() * w, y = R() * h, r = 80 + R() * 300;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(140,105,50,${0.04 + R() * 0.06})`);
      gr.addColorStop(1, 'rgba(140,105,50,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // darker, handled edges
    const e = Math.min(w, h) * 0.08;
    for (const [x0, y0, x1, y1] of [
      [0, 0, e, 0],
      [w, 0, w - e, 0],
      [0, 0, 0, e],
      [0, h, 0, h - e],
    ]) {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(120,90,50,0.16)');
      gr.addColorStop(1, 'rgba(120,90,50,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    if (o.fold) {
      // a fold line across the middle
      const y = h * o.fold;
      const gr = g.createLinearGradient(0, y - 8, 0, y + 8);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, 'rgba(90,70,40,0.18)');
      gr.addColorStop(0.55, 'rgba(255,250,235,0.18)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, y - 8, w, 16);
    }
  }
  function tornEdge(g, w, y, seed) {
    // cut away everything above a ragged line (alpha)
    const R = W3.rng(seed);
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(0, 0);
    let yy = y;
    for (let x = 0; x <= w; x += 6) {
      yy = y + Math.sin(x * 0.02) * 4 + (R() - 0.5) * 7;
      g.lineTo(x, yy);
    }
    g.lineTo(w, 0);
    g.closePath();
    g.fillStyle = '#000';
    g.fill();
    g.restore();
  }
  /* a rubber stamp imprint in red ink */
  function drawStamp(g, text, cx, cy, size, rot, seed) {
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.font = `700 ${size}px ${SANS}`;
    const tw = g.measureText(text).width;
    const pw = tw + size * 1.1, ph = size * 1.9;
    const c = mk(Math.ceil(pw + 20), Math.ceil(ph + 20)), s = c.getContext('2d');
    s.strokeStyle = s.fillStyle = 'rgba(160,24,28,0.92)';
    s.lineWidth = size * 0.12;
    s.strokeRect(10 + s.lineWidth, 10 + s.lineWidth, pw - 2 * s.lineWidth, ph - 2 * s.lineWidth);
    s.lineWidth = size * 0.05;
    s.strokeRect(10 + size * 0.28, 10 + size * 0.28, pw - size * 0.56, ph - size * 0.56);
    s.font = `700 ${size}px ${SANS}`;
    s.textBaseline = 'middle';
    s.textAlign = 'center';
    s.fillText(text, 10 + pw / 2, 10 + ph / 2 + size * 0.05);
    // uneven inking
    const R = W3.rng(seed);
    s.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (pw * ph) / 30; i++) {
      s.fillStyle = `rgba(0,0,0,${0.3 + R() * 0.7})`;
      s.fillRect(R() * c.width, R() * c.height, 1 + R() * 3, 1 + R() * 2);
    }
    const gr = s.createLinearGradient(0, 0, c.width, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.45)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.25)');
    s.fillStyle = gr;
    s.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(c, -c.width / 2, -c.height / 2);
    g.restore();
  }

  /* ------------------------------------------------------------------ paper that runs over a platen */
  function buildProfile(o) {
    const r = o.r, th0 = o.th0, thE = o.exit, thB = o.back;
    const ds = 0.001, sMin = -0.45, sMax = 0.6;
    const N = Math.round((sMax - sMin) / ds) + 1, i0 = Math.round(-sMin / ds);
    const Y = new Float32Array(N), Z = new Float32Array(N), NY = new Float32Array(N), NZ = new Float32Array(N);
    const put = (i, y, z, phi) => {
      Y[i] = y;
      Z[i] = z;
      NY[i] = Math.sin(phi);
      NZ[i] = Math.cos(phi);
    };
    let y, z, phi;
    const sE = (thE - th0) * r;
    for (let i = i0; i < N; i++) {
      const s = (i - i0) * ds;
      if (s <= sE) {
        phi = th0 + s / r;
        y = r * Math.sin(phi);
        z = r * Math.cos(phi);
      } else {
        const e = s - sE - o.curlStart;
        phi = Math.min(o.maxPhi || 2.3, thE + (e > 0 ? o.curl * e * e : 0));
        y += Math.cos(phi) * ds;
        z -= Math.sin(phi) * ds;
      }
      put(i, y, z, phi);
    }
    const sB = (thB - th0) * r;
    for (let i = i0 - 1; i >= 0; i--) {
      const s = (i - i0) * ds;
      if (s >= sB) {
        phi = th0 + s / r;
        y = r * Math.sin(phi);
        z = r * Math.cos(phi);
      } else {
        const e = sB - s - (o.backCurlStart || 0.08);
        phi = thB + (e > 0 ? (o.backCurl || 0) * e * e : 0);
        y -= Math.cos(phi) * ds;
        z += Math.sin(phi) * ds;
      }
      put(i, y, z, phi);
    }
    return (s, out) => {
      let f = (s - sMin) / ds;
      if (f < 0) f = 0;
      if (f > N - 1.001) f = N - 1.001;
      const i = Math.floor(f), k = f - i;
      out[0] = Y[i] + (Y[i + 1] - Y[i]) * k;
      out[1] = Z[i] + (Z[i + 1] - Z[i]) * k;
      out[2] = NY[i] + (NY[i + 1] - NY[i]) * k;
      out[3] = NZ[i] + (NZ[i + 1] - NZ[i]) * k;
      return out;
    };
  }
  /* a strip of paper between distances d0..d1 from the top edge; positions follow the profile each frame */
  function paperStrip(pw, d0, d1, mat, segX, segY, uvOf) {
    const g = new T.BufferGeometry();
    const n = (segX + 1) * (segY + 1);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const U = new Float32Array(n), D = new Float32Array(n);
    let k = 0;
    for (let j = 0; j <= segY; j++)
      for (let i = 0; i <= segX; i++, k++) {
        U[k] = (i / segX) * pw;
        D[k] = d0 + (j / segY) * (d1 - d0);
        const q = uvOf(U[k], D[k]);
        uv[k * 2] = q[0];
        uv[k * 2 + 1] = q[1];
      }
    const idx = [];
    for (let j = 0; j < segY; j++)
      for (let i = 0; i < segX; i++) {
        const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    g.setIndex(idx);
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const m = new T.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    const out = [0, 0, 0, 0];
    m.userData.update = (prof, sOf, ripple) => {
      for (let q = 0; q < n; q++) {
        const s = sOf(D[q]);
        prof(s, out);
        const u = U[q];
        let w = 0;
        if (ripple) w = ripple(u, D[q], s);
        pos[q * 3] = u - pw / 2;
        pos[q * 3 + 1] = out[0] + out[2] * w;
        pos[q * 3 + 2] = out[1] + out[3] * w;
        nor[q * 3] = 0;
        nor[q * 3 + 1] = out[2];
        nor[q * 3 + 2] = out[3];
      }
      g.attributes.position.needsUpdate = true;
      g.attributes.normal.needsUpdate = true;
      g.computeBoundingSphere();
    };
    return m;
  }

  /* ------------------------------------------------------------------ the rooms */
  const SETTINGS = {
    office: { desk: 'wood', wall: 'woodDark', lamp: '#ffc488', kind: 'lamp' },
    green: { desk: 'wood', wall: 'woodDark', lamp: '#ffd09a', kind: 'lamp', shade: 'green' },
    bulb: { desk: 'planks', wall: 'concrete', lamp: '#ffd6a0', kind: 'bulb' },
    bunker: { desk: 'planks', wall: 'concrete', lamp: '#ffd6a0', kind: 'bulb', thuds: true },
    candle: { desk: 'planks', wall: 'rock', lamp: '#ff9d52', kind: 'candle', thuds: true },
    tunnel: { desk: 'planks', wall: 'rock', lamp: '#ffcf8c', kind: 'lamp', bulbs: true, dust: true },
    field: { desk: 'olive', wall: 'canvas', lamp: '#ffb870', kind: 'lantern' },
    ship: { desk: 'steel', wall: 'steel', lamp: '#ffdcae', kind: 'bulb', roll: true },
    newsroom: { desk: 'wood', wall: 'woodDark', lamp: '#ffe0b0', kind: 'lamp', shade: 'green', busy: true },
  };
  function settingOf(p) {
    return SETTINGS[p.setting] ? p.setting : 'office';
  }

  /* a mild ship roll, lamp swing, candle flicker and bomb thuds — shared by all media */
  function motion(st, seed) {
    const thudT = [];
    if (st.thuds) {
      const R = W3.rng(seed + 5);
      let t = 2.4 + R() * 1.5;
      while (t < 60) {
        thudT.push(t);
        t += 3.6 + R() * 4.5;
      }
    }
    const thud = (t) => {
      let v = 0;
      for (const a of thudT) if (t >= a && t < a + 2.5) v = Math.max(v, Math.exp(-(t - a) * 2.6));
      return v;
    };
    const flick = (t) => {
      if (st.kind === 'candle') return 0.82 + 0.1 * Math.sin(t * 13.1 + Math.sin(t * 5.3) * 2) + 0.08 * Math.sin(t * 29.7);
      if (st.kind === 'lantern') return 0.93 + 0.05 * Math.sin(t * 9.3) + 0.03 * Math.sin(t * 23.1);
      const th = thud(t);
      return 1 - th * 0.55 * (0.5 + 0.5 * Math.sin(t * 60));
    };
    const roll = (t) => (st.roll ? Math.sin((t / 7.5) * TAU) * 0.035 : 0);
    const swing = (t) => (st.kind === 'bulb' ? Math.sin(t * 1.1) * (st.roll ? 0.12 : 0.05) + thud(t) * Math.sin(t * 7) * 0.08 : 0);
    return { thud, flick, roll, swing, thudT };
  }

  function room(world, st, o) {
    // o: {deskW, deskD, wallZ, wallY, focus:[x,y,z]}
    const add = (m) => (world.scene.add(m), m);
    const desk = add(new T.Mesh(new T.PlaneGeometry(o.deskW || 2.4, o.deskD || 1.6), surfMat(st.desk, (o.deskW || 2.4) / 0.62, (o.deskD || 1.6) / 0.62, { bumpScale: 0.8, mat: { roughness: st.desk === 'steel' ? 0.5 : st.desk === 'wood' ? 0.38 : 0.75, metalness: st.desk === 'steel' ? 0.35 : 0 } })));
    desk.rotation.x = -Math.PI / 2;
    desk.receiveShadow = true;
    if (o.wallZ != null) {
      const wall = add(new T.Mesh(new T.PlaneGeometry(4, 2.4), surfMat(st.wall, 4 / 1.2, 2.4 / 1.2, { bumpScale: 2, mat: { roughness: 0.9 } })));
      wall.position.set(0, 0.9, o.wallZ);
      wall.receiveShadow = true;
      if (st.wall === 'rock' || st.wall === 'canvas') {
        // a curved vault / sagging tent roof above
        const vault = add(new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 3, 24, 1, true, Math.PI * 0.5, Math.PI), surfMat(st.wall, 3, 2, { bumpScale: 2, mat: { roughness: 0.9, side: T.BackSide } })));
        vault.rotation.z = Math.PI / 2;
        vault.position.set(0, 0.5, o.wallZ + 1.2);
        vault.receiveShadow = true;
      }
    }
    return desk;
  }

  function lights(world, st, o, mo) {
    // o.focus: point of interest, o.lampPos, o.irr (irradiance wanted at the focus)
    const add = (m) => (world.scene.add(m), m);
    const F = new T.Vector3(...o.focus);
    const base = new T.Vector3(...o.lampPos);
    const d2 = base.distanceToSquared(F);
    const I = (o.irr || 2.4) * d2;
    const L = add(new T.SpotLight(st.lamp, I, 0, o.angle || 0.62, o.penumbra == null ? 0.85 : o.penumbra, 2));
    L.position.copy(base);
    L.target.position.copy(F);
    add(L.target);
    L.castShadow = true;
    L.shadow.mapSize.set(2048, 2048);
    L.shadow.camera.near = 0.05;
    L.shadow.camera.far = 4;
    L.shadow.bias = -0.00015;
    L.shadow.normalBias = 0.0015;
    L.shadow.radius = 3;
    world.hemi.color.set(st.wall === 'canvas' ? '#5a5040' : '#39404c');
    world.hemi.groundColor.set('#120c08');
    world.hemi.intensity = o.hemi == null ? 0.05 : o.hemi;
    // bounce from the paper / desk
    const bounce = add(new T.PointLight(st.lamp, I * 0.012, 0, 2));
    bounce.position.set(F.x, F.y + 0.25, F.z + 0.2);
    const dir = base.clone().sub(F);
    world.on((t) => {
      const f = mo.flick(t);
      L.intensity = I * f;
      bounce.intensity = I * 0.012 * f;
      if (st.kind === 'bulb' || st.kind === 'candle' || st.kind === 'lantern') {
        const sw = mo.swing(t);
        L.position.set(base.x + Math.sin(sw) * dir.length() * 0.35, base.y, base.z + Math.sin(sw * 0.7) * dir.length() * 0.2);
        if (st.kind === 'candle') L.position.x += Math.sin(t * 7.3) * 0.004;
      }
    });
    // visible sources
    if (st.kind === 'bulb' && o.showSource) {
      const bulb = add(new T.Mesh(new T.SphereGeometry(0.03, 16, 12), new T.MeshBasicMaterial({ color: '#fff2d8' })));
      const wire = add(new T.Mesh(new T.CylinderGeometry(0.002, 0.002, 1, 6), new T.MeshBasicMaterial({ color: '#050505' })));
      world.on(() => {
        bulb.position.copy(L.position);
        wire.position.set(L.position.x, L.position.y + 0.5, L.position.z);
      });
    }
    return L;
  }

  /* dust motes in the beam (and falling grit after a thud) */
  function dust(world, L, st, mo, o) {
    const n = o.count || 180;
    const box = o.box; // [cx, cy, cz, sx, sy, sz]
    const col = new T.Color(st.lamp);
    const axis = new T.Vector3(), v = new T.Vector3();
    const cosO = Math.cos(L.angle), cosI = Math.cos(L.angle * (1 - L.penumbra));
    W3.particles(world, {
      count: n,
      tex: 'spark',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const a = hh(i * 1.3), b = hh(i * 2.9), c = hh(i * 4.1);
        out.x = box[0] + (a - 0.5) * box[3] + Math.sin(t * 0.13 + i) * 0.03;
        out.y = box[1] + (((b + t * 0.004 * (0.5 + c)) % 1) - 0.5) * box[4];
        out.z = box[2] + (c - 0.5) * box[5] + Math.cos(t * 0.11 + i * 1.7) * 0.03;
        axis.copy(L.target.position).sub(L.position).normalize();
        v.set(out.x, out.y, out.z).sub(L.position);
        const dist = v.length();
        const cs = v.dot(axis) / dist;
        const inCone = sstep(cosO, cosI, cs) / Math.max(0.2, dist * dist);
        const tw = 0.6 + 0.4 * Math.sin(t * (1 + a * 2) + i);
        const k = inCone * tw * 0.05 * (o.gain || 1) * mo.flick(t);
        out.r = col.r * k;
        out.g = col.g * k;
        out.b = col.b * k;
        out.a = 1;
        out.w = out.h = 0.0016 + a * 0.0018;
      },
    });
    if (st.thuds || st.dust) {
      // grit trickling from the ceiling after each thud (or constantly in a tunnel)
      const m = 140;
      const gcol = new T.Color('#c8b89a');
      W3.particles(world, {
        count: m,
        tex: 'spark',
        order: 11,
        fn: (i, t, out) => {
          const stream = i % 5;
          const sx = box[0] + (hh(stream * 9.1 + 3) - 0.5) * box[3] * 1.4, sz = box[2] + (hh(stream * 5.3 + 1) - 0.5) * box[5];
          let life = 1.1, ph, vis;
          if (st.dust && !st.thuds) {
            ph = (t * 0.9 + hh(i * 7.7)) % 1;
            vis = 0.35 + 0.65 * sstep(0.2, 0.5, Math.sin(t * 0.4 + stream * 2) * 0.5 + 0.5);
          } else {
            let best = -1;
            for (const a of mo.thudT) if (t >= a + 0.05 && t < a + 3) best = a;
            if (best < 0) {
              out.a = 0;
              return;
            }
            const age = t - best - 0.05 - hh(i * 3.1) * 0.8;
            if (age < 0) {
              out.a = 0;
              return;
            }
            ph = age / life;
            vis = ph < 1.6 ? 1 : 0;
          }
          const fall = ph * ph * 0.9 * life;
          out.x = sx + (hh(i * 2.3) - 0.5) * 0.02 + ph * 0.01;
          out.y = box[1] + box[4] * 0.5 - fall;
          out.z = sz + (hh(i * 4.9) - 0.5) * 0.02;
          const k = vis * 0.8;
          out.r = gcol.r * k * 0.5;
          out.g = gcol.g * k * 0.5;
          out.b = gcol.b * k * 0.5;
          out.a = out.y > 0.005 ? k * 0.7 : 0;
          out.w = 0.0014 + hh(i) * 0.0012;
          out.h = out.w * 2.2;
        },
      });
    }
  }
  /* a wisp of cigarette smoke */
  function smokeWisp(world, x, y, z, o = {}) {
    const n = 46;
    const col = new T.Color(o.color || '#8a8f98');
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 13,
      fn: (i, t, out) => {
        const life = 5.5;
        const ph = ((t * 0.55 + hh(i * 3.3) * life) % life) / life;
        const h = ph * 0.34;
        out.x = x + Math.sin(ph * 7 + t * 0.4 + hh(i) * 2) * 0.02 * ph + ph * 0.05;
        out.y = y + h;
        out.z = z + Math.cos(ph * 5 + t * 0.3) * 0.015 * ph;
        out.w = out.h = 0.012 + ph * 0.08;
        const k = (o.gain || 1) * 0.55;
        out.r = col.r * k;
        out.g = col.g * k;
        out.b = col.b * k;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.4)) * 0.13 * (o.alpha || 1);
        out.rot = ph * 2 + i;
      },
    });
  }

  /* ------------------------------------------------------------------ props */
  function materials() {
    return {
      enamel: new T.MeshPhysicalMaterial({ color: '#0c0c0d', roughness: 0.36, metalness: 0.05, clearcoat: 0.55, clearcoatRoughness: 0.25 }),
      chrome: new T.MeshStandardMaterial({ color: '#d0d0d0', roughness: 0.22, metalness: 1 }),
      rubber: new T.MeshStandardMaterial({ color: '#0d0d0d', roughness: 0.72 }),
      brass: new T.MeshStandardMaterial({ color: '#b08a4a', roughness: 0.32, metalness: 1 }),
      bakelite: new T.MeshPhysicalMaterial({ color: '#15100c', roughness: 0.25, clearcoat: 0.6 }),
      paint: new T.MeshStandardMaterial({ color: '#3a443e', roughness: 0.62, bumpMap: surface('crinkle').bump, bumpScale: 1.5 }),
      dark: new T.MeshStandardMaterial({ color: '#141414', roughness: 0.5, metalness: 0.5 }),
      ribbon: new T.MeshStandardMaterial({ color: '#15131a', roughness: 0.55 }),
      glass: new T.MeshPhysicalMaterial({ color: '#1a2a20', roughness: 0.05, metalness: 0, transmission: 0, opacity: 0.8, transparent: true, clearcoat: 1 }),
    };
  }
  function keyCapTexture() {
    if (SURF.keycaps) return SURF.keycaps;
    const c = mk(512, 512), g = c.getContext('2d');
    const letters = 'QWERTYUIOPASDFGHJKLZXCVBNM1234567890.,-/?:;!';
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * 64, y = Math.floor(i / 8) * 64;
      g.fillStyle = '#e9e3d4';
      g.fillRect(x, y, 64, 64);
      const gr = g.createRadialGradient(x + 26, y + 24, 2, x + 32, y + 32, 34);
      gr.addColorStop(0, 'rgba(255,255,255,0.3)');
      gr.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = gr;
      g.fillRect(x, y, 64, 64);
      g.fillStyle = '#121212';
      g.font = `700 30px ${SANS}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(letters[i % letters.length], x + 32, y + 34);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return (SURF.keycaps = t);
  }
  /* round glass-topped keys, rows stepping up toward the machine */
  function keyboard(M, o) {
    const grp = new T.Group();
    const capTex = keyCapTexture();
    const keys = [];
    const rimG = new T.TorusGeometry(o.r * 1.02, o.r * 0.14, 6, 18);
    const stemG = new T.CylinderGeometry(o.r * 0.18, o.r * 0.18, o.stem, 6);
    let idx = 0;
    for (let r = 0; r < o.rows; r++)
      for (let k = 0; k < o.cols; k++, idx++) {
        const key = new T.Group();
        const capG = new T.CylinderGeometry(o.r, o.r, o.r * 0.5, 18);
        // map the cap top to one cell of the atlas
        const uv = capG.attributes.uv, pos = capG.attributes.position, nor = capG.attributes.normal;
        const cx = (idx % 8) / 8, cy = 1 - (Math.floor(idx / 8) % 8) / 8;
        for (let i = 0; i < uv.count; i++) {
          if (nor.getY(i) > 0.5) uv.setXY(i, cx + (0.5 + (pos.getX(i) / o.r) * 0.42) / 8, cy - (0.5 + (pos.getZ(i) / o.r) * 0.42) / 8);
          else uv.setXY(i, cx + 0.5 / 8, cy - 0.02);
        }
        const cap = new T.Mesh(capG, new T.MeshPhysicalMaterial({ map: capTex, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }));
        cap.castShadow = true;
        const rim = new T.Mesh(rimG, M.chrome);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = o.r * 0.1;
        const stem = new T.Mesh(stemG, M.dark);
        stem.position.y = -o.stem / 2;
        key.add(cap, rim, stem);
        key.position.set(o.x0 + k * o.dx + r * o.stagger, o.y0 + r * o.dy, o.z0 - r * o.dz);
        key.userData.y = key.position.y;
        grp.add(key);
        keys.push(key);
      }
    return { grp, keys };
  }
  function ashtray(M, x, z) {
    const g = new T.Group();
    const bowl = new T.Mesh(new T.CylinderGeometry(0.045, 0.038, 0.016, 24, 1, true), new T.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.3, metalness: 0.8, side: T.DoubleSide }));
    bowl.position.y = 0.008;
    const floor = new T.Mesh(new T.CircleGeometry(0.038, 24), new T.MeshStandardMaterial({ color: '#3a3836', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.003;
    const cig = new T.Mesh(new T.CylinderGeometry(0.0035, 0.0035, 0.06, 10), new T.MeshStandardMaterial({ color: '#e8e2d4', roughness: 0.8 }));
    cig.rotation.z = Math.PI / 2 - 0.12;
    cig.rotation.y = 0.5;
    cig.position.set(0.03, 0.016, 0.01);
    const ash = new T.Mesh(new T.CylinderGeometry(0.0036, 0.0036, 0.012, 10), new T.MeshStandardMaterial({ color: '#6a6660', roughness: 1 }));
    ash.rotation.copy(cig.rotation);
    ash.position.set(0.058, 0.02, 0.025);
    const ember = new T.Mesh(new T.SphereGeometry(0.0033, 8, 6), new T.MeshBasicMaterial({ color: '#ff6a20' }));
    ember.position.set(0.064, 0.021, 0.028);
    for (const m of [bowl, floor, cig, ash]) m.castShadow = m.receiveShadow = true;
    g.add(bowl, floor, cig, ash, ember);
    g.position.set(x, 0, z);
    g.userData.tip = [x + 0.064 * Math.cos(0) , 0.024, z + 0.028];
    return g;
  }
  function pencil(x, z, rot, color = '#7a1e1a') {
    const g = new T.Group();
    const body = new T.Mesh(new T.CylinderGeometry(0.0038, 0.0038, 0.15, 6), new T.MeshStandardMaterial({ color, roughness: 0.45 }));
    body.rotation.z = Math.PI / 2;
    const wood = new T.Mesh(new T.ConeGeometry(0.0038, 0.018, 6), new T.MeshStandardMaterial({ color: '#c8a070', roughness: 0.8 }));
    wood.rotation.z = -Math.PI / 2;
    wood.position.x = 0.084;
    const lead = new T.Mesh(new T.ConeGeometry(0.0012, 0.005, 6), new T.MeshStandardMaterial({ color: '#202022', roughness: 0.4, metalness: 0.3 }));
    lead.rotation.z = -Math.PI / 2;
    lead.position.x = 0.0955;
    for (const m of [body, wood, lead]) m.castShadow = m.receiveShadow = true;
    g.add(body, wood, lead);
    g.position.set(x, 0.0038, z);
    g.rotation.y = rot;
    return g;
  }
  function fountainPen(M, x, z, rot) {
    const g = new T.Group();
    const barrel = new T.Mesh(new T.CylinderGeometry(0.0055, 0.005, 0.1, 16), M.bakelite);
    barrel.rotation.z = Math.PI / 2;
    const band = new T.Mesh(new T.CylinderGeometry(0.0057, 0.0057, 0.004, 16), M.brass);
    band.rotation.z = Math.PI / 2;
    band.position.x = -0.02;
    const grip = new T.Mesh(new T.CylinderGeometry(0.004, 0.0032, 0.02, 12), M.bakelite);
    grip.rotation.z = Math.PI / 2;
    grip.position.x = 0.06;
    const nib = new T.Mesh(new T.ConeGeometry(0.0032, 0.014, 12, 1, false, 0, Math.PI), new T.MeshStandardMaterial({ color: '#d8b060', metalness: 1, roughness: 0.25, side: T.DoubleSide }));
    nib.rotation.z = -Math.PI / 2;
    nib.position.x = 0.077;
    const clip = new T.Mesh(new T.BoxGeometry(0.035, 0.0012, 0.0016), M.brass);
    clip.position.set(-0.03, 0.0058, 0);
    for (const m of [barrel, band, grip, nib, clip]) m.castShadow = m.receiveShadow = true;
    g.add(barrel, band, grip, nib, clip);
    g.position.set(x, 0.0055, z);
    g.rotation.y = rot;
    return g;
  }
  function inkwell(x, z) {
    const g = new T.Group();
    const glass = new T.Mesh(new T.CylinderGeometry(0.026, 0.03, 0.04, 8), new T.MeshPhysicalMaterial({ color: '#0e1220', roughness: 0.06, clearcoat: 1, metalness: 0.1 }));
    glass.position.y = 0.02;
    const cap = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.012, 16), new T.MeshStandardMaterial({ color: '#111', roughness: 0.3 }));
    cap.position.y = 0.046;
    for (const m of [glass, cap]) m.castShadow = m.receiveShadow = true;
    g.add(glass, cap);
    g.position.set(x, 0, z);
    return g;
  }
  /* banker's lamp with a green glass shade (only its underside glow reads in frame) */
  function bankersLamp(M, x, z, rotY) {
    const g = new T.Group();
    const baseM = M.brass;
    const base = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 0.02, 24), baseM);
    base.position.y = 0.01;
    const stem = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.3, 10), baseM);
    stem.position.y = 0.16;
    const shadeG = new T.CylinderGeometry(0.075, 0.075, 0.24, 24, 1, true, 0, Math.PI);
    const shade = new T.Mesh(shadeG, new T.MeshPhysicalMaterial({ color: '#0f4a2c', roughness: 0.12, clearcoat: 1, side: T.DoubleSide, emissive: '#081a0c', emissiveIntensity: 0.4 }));
    shade.rotation.z = Math.PI / 2;
    shade.position.set(0, 0.31, 0.06);
    const inner = new T.Mesh(new T.PlaneGeometry(0.22, 0.12), new T.MeshBasicMaterial({ color: '#ffe6b8' }));
    inner.rotation.x = Math.PI / 2;
    inner.position.set(0, 0.305, 0.06);
    for (const m of [base, stem]) m.castShadow = m.receiveShadow = true;
    g.add(base, stem, shade, inner);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return g;
  }
  /* a silhouette (head and shoulders) that can pass through the lamp beam */
  function silhouette(world) {
    const c = mk(256, 256), g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(128, 80, 44, 56, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(20, 256);
    g.bezierCurveTo(24, 170, 70, 150, 110, 138);
    g.lineTo(146, 138);
    g.bezierCurveTo(186, 150, 232, 170, 236, 256);
    g.closePath();
    g.fill();
    const a = new T.CanvasTexture(c);
    const mat = new T.MeshBasicMaterial({ color: '#000', alphaMap: a, alphaTest: 0.5, side: T.DoubleSide, colorWrite: false, depthWrite: false });
    const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), mat);
    m.castShadow = true;
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, alphaMap: a, alphaTest: 0.5 });
    world.scene.add(m);
    return m;
  }

  /* ------------------------------------------------------------------ typewriter and teleprinter */
  function platenScene(scene, film, medium, p) {
    const tele = medium === 'teletype';
    const stName = settingOf(p);
    const st = SETTINGS[stName];
    const seed = NF.seedOf(film.id + medium + JSON.stringify(p.text || ''));
    const key = 'doc|' + film.id + '|' + seed + '|' + stName;
    const mo = motion(st, seed);
    // physical layout (metres)
    const pw = tele ? 0.216 : 0.21;
    const pitch = 0.0034, lineH = tele ? 0.0064 : 0.0062;
    const PX = 7400; // canvas px per metre
    const cols = tele ? 40 : 28;
    const marginL = tele ? (pw - cols * pitch) / 2 : (pw - cols * pitch) / 2;
    const topM = tele ? 0.07 : p.stamp ? 0.05 : 0.036;
    const canvasLen = tele ? 0.16 : 0.13;
    const paperLen = tele ? 0.62 : 0.297;
    const yp = tele ? 0.2 : 0.165, r = tele ? 0.02 : 0.019;
    const cw = Math.round(pw * PX), ch = Math.round(canvasLen * PX);
    const cvs = mk(cw, ch), g = cvs.getContext('2d');
    const base = mk(cw, ch), bg = base.getContext('2d');
    const tcv = mk(cw, ch), tg = tcv.getContext('2d');
    paperGround(bg, cw, ch, seed, { color: tele ? '#d8d0b8' : '#ddd5c2' });
    if (tele) {
      tornEdge(bg, cw, 26, seed);
    }
    const fontPx = (pitch / 0.6) * PX;
    const font = `${tele ? 700 : 400} ${fontPx.toFixed(1)}px ${MONO}`;
    let tex = null, paperA = null, paperB = null, prof = null, world = null;
    let L = null, S = null, lastKey = '', layoutKey = '';
    let carriage = null, typebar = null, head = null, ribbonLift = null, keys = [];
    const plan = (lang, dur) => {
      const k = lang + '|' + dur.toFixed(2);
      if (k === layoutKey) return;
      layoutKey = k;
      const txt = loc(p.text, lang);
      L = layoutText(g, tele ? txt.toUpperCase() : txt, { font, pitch: pitch * PX, maxChars: cols, x0: marginL * PX, y0: topM * PX, lineH: lineH * PX });
      const span = Math.max(2.4, dur * 0.6);
      S = schedule(L, 0.9, span, { pause: tele ? 0.3 : 0.42, jitter: tele ? 0.1 : 0.7 });
      lastKey = '';
    };
    const stampText = p.stamp ? loc(p.stamp, 'en') : '';
    const drawPaper = (n, lang, stampK) => {
      g.globalCompositeOperation = 'source-over';
      g.drawImage(base, 0, 0);
      tg.clearRect(0, 0, cw, ch);
      tg.font = font;
      tg.textBaseline = 'middle';
      tg.fillStyle = tele ? '#1b1712' : '#15120e';
      for (let i = 0; i < n; i++) {
        const c = L.chars[i];
        if (c.ch === ' ') continue;
        const a = hh(i * 7.1 + seed), b = hh(i * 3.3 + 1), e = hh(i * 5.9 + 2);
        tg.globalAlpha = tele ? 0.8 + 0.2 * a : 0.66 + 0.34 * a;
        const dy = (b - 0.5) * (tele ? 1 : 2.2);
        tg.fillText(c.ch, c.x + (e - 0.5) * 1.2, c.y + dy);
        if (!tele && e < 0.18) {
          tg.globalAlpha *= 0.3;
          tg.fillText(c.ch, c.x + 1.1, c.y + dy + 0.8);
        }
      }
      tg.globalAlpha = 1;
      tg.globalCompositeOperation = 'destination-out';
      tg.drawImage(inkNoise(cw, ch, 'type'), 0, 0);
      tg.globalCompositeOperation = 'source-over';
      g.globalCompositeOperation = 'multiply';
      g.drawImage(tcv, 0, 0);
      g.globalCompositeOperation = 'source-over';
      if (stampK > 0 && stampText) drawStamp(g, stampText, cw * 0.5, (tele ? topM - 0.03 : 0.0095) * PX, 0.0046 * PX, -0.035, seed);
      tex.needsUpdate = true;
    };
    const build = () => {
      T = W3.T();
      const world = new W3.World({ fov: 22, hemi: 0.05 });
      world.camera.near = 0.01;
      world.camera.far = 30;
      world.scene.background = new T.Color('#020202');
      world.scene.fog = new T.FogExp2(new T.Color('#050403'), 0.35);
      world.scene.environment = envMap(W3.renderer());
      world.scene.environmentIntensity = 0.35;
      const add = (m) => (world.scene.add(m), m);
      const M = materials();
      room(world, st, { deskW: 2.6, deskD: 1.8, wallZ: -0.75 });
      // ---- paper
      tex = new T.CanvasTexture(cvs);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.minFilter = T.LinearMipmapLinearFilter;
      const plain = surface('paper').map.clone();
      plain.repeat.set(pw / 0.25, 1);
      plain.needsUpdate = true;
      const pmA = new T.MeshStandardMaterial({ map: tex, roughness: 0.88, side: T.DoubleSide, alphaTest: tele ? 0.5 : 0 });
      const pmB = new T.MeshStandardMaterial({ map: plain, color: '#e6decb', roughness: 0.9, side: T.DoubleSide });
      prof = buildProfile(tele ? { r: r + 0.0004, th0: 0.1, exit: 0.3, back: -0.3, curlStart: 0.05, curl: 18, maxPhi: 2.1 } : { r: r + 0.0004, th0: 0.1, exit: 0.4, back: -2.705, curlStart: 0.05, curl: 3, maxPhi: 0.75, backCurl: 3, backCurlStart: 0.1 });
      paperA = paperStrip(pw, 0, canvasLen, pmA, 30, 90, (u, d) => [u / pw, 1 - d / canvasLen]);
      paperB = paperStrip(pw, canvasLen, paperLen, pmB, 16, tele ? 120 : 90, (u, d) => [u / pw, 1 - d / 0.25]);
      carriage = new T.Group();
      const pg = new T.Group();
      pg.position.set(0, yp, 0);
      pg.add(paperA, paperB);
      carriage.add(pg);
      // ---- platen and carriage
      const platen = W3.cyl(r, r, tele ? 0.3 : 0.33, M.rubber, 32);
      platen.rotation.z = Math.PI / 2;
      platen.position.set(0, yp, 0);
      carriage.add(platen);
      if (!tele) {
        for (const s of [-1, 1]) {
          const knob = W3.cyl(0.022, 0.022, 0.024, M.bakelite, 24);
          knob.rotation.z = Math.PI / 2;
          knob.position.set(s * 0.18, yp, 0);
          carriage.add(knob);
          const ring = W3.cyl(0.0225, 0.0225, 0.004, M.chrome, 24);
          ring.rotation.z = Math.PI / 2;
          ring.position.set(s * 0.166, yp, 0);
          carriage.add(ring);
        }
        // rails and paper table
        for (const [yy, zz] of [
          [yp - 0.012, -0.04],
          [yp + 0.004, -0.05],
        ]) {
          const rail = W3.cyl(0.003, 0.003, 0.42, M.chrome, 10);
          rail.rotation.z = Math.PI / 2;
          rail.position.set(0, yy, zz);
          carriage.add(rail);
        }
        const table = W3.box(0.3, 0.003, 0.15, M.enamel, 0, yp + 0.07, -0.075);
        table.rotation.x = -Math.PI / 2 + 0.44;
        carriage.add(table);
        // return lever
        const lever = W3.box(0.07, 0.006, 0.006, M.chrome, -0.235, yp + 0.03, 0.02);
        lever.rotation.z = 0.35;
        carriage.add(lever);
        const lever2 = W3.box(0.006, 0.04, 0.006, M.chrome, -0.2, yp + 0.012, 0.02);
        carriage.add(lever2);
      }
      // paper bail with two rollers, resting on the paper
      const bailAt = [0, 0, 0, 0];
      prof(tele ? 0.016 : 0.03, bailAt);
      const bailY = yp + bailAt[0] + bailAt[2] * 0.004, bailZ = bailAt[1] + bailAt[3] * 0.004;
      const bail = W3.cyl(0.0016, 0.0016, 0.3, M.chrome, 8);
      bail.rotation.z = Math.PI / 2;
      bail.position.set(0, bailY, bailZ);
      if (!tele) carriage.add(bail);
      if (!tele) for (const s of [-1, 1]) {
        const roll = W3.cyl(0.0042, 0.0042, 0.012, M.rubber, 14);
        roll.rotation.z = Math.PI / 2;
        roll.position.set(s * 0.05, bailY - bailAt[2] * 0.0022, bailZ - bailAt[3] * 0.0022);
        carriage.add(roll);
      }
      add(carriage);
      // ---- machine body
      if (!tele) {
        add(W3.box(0.34, 0.05, 0.3, M.enamel, 0, 0.03, 0.05, 0.012));
        for (const s of [-1, 1]) {
          const side = W3.box(0.022, 0.1, 0.26, M.enamel, s * 0.158, 0.09, 0.0, 0.008);
          add(side);
        }
        // front plate over the typebar basket (sloped)
        const front = W3.box(0.3, 0.06, 0.004, M.enamel, 0, 0.115, 0.085);
        front.rotation.x = -0.9;
        add(front);
        // gold pinstripe along the front plate edge
        const stripe = W3.box(0.26, 0.0012, 0.0006, M.brass, 0, 0.134, 0.07);
        stripe.rotation.x = -0.9;
        add(stripe);
        const deck = W3.box(0.3, 0.012, 0.09, M.enamel, 0, 0.138, 0.02);
        add(deck);
        // ribbon spool covers
        for (const s of [-1, 1]) {
          const sp = W3.cyl(0.03, 0.03, 0.012, M.enamel, 32);
          sp.position.set(s * 0.1, 0.15, 0.03);
          add(sp);
          const hub = W3.cyl(0.006, 0.006, 0.016, M.chrome, 12);
          hub.position.set(s * 0.1, 0.152, 0.03);
          add(hub);
        }
        const kb = keyboard(M, { rows: 4, cols: 11, r: 0.0068, stem: 0.03, x0: -0.125, dx: 0.0235, stagger: 0.006, y0: 0.07, dy: 0.012, z0: 0.2, dz: 0.022 });
        add(kb.grp);
        keys = kb.keys;
        const space = W3.box(0.16, 0.006, 0.01, M.enamel, 0, 0.058, 0.222, 0.002);
        add(space);
        // the striking typebar
        typebar = W3.box(0.0022, 0.0016, 0.07, M.chrome, 0, 0, 0);
        typebar.geometry.translate(0, 0, -0.035);
        add(typebar);
        // ribbon strands and the vibrator that lifts it at each stroke
        for (const s of [-1, 1]) {
          const strand = W3.box(0.1, 0.0125, 0.0004, M.ribbon, s * 0.055, yp - 0.012, r + 0.0045);
          add(strand);
        }
        ribbonLift = W3.box(0.018, 0.0125, 0.0005, M.ribbon, 0, yp - 0.012, r + 0.004);
        add(ribbonLift);
        const guide = W3.box(0.014, 0.003, 0.002, M.chrome, 0, yp - 0.0075, r + 0.006);
        add(guide);
      } else {
        // teleprinter: crackle-painted case with a hood over the platen
        add(W3.box(0.46, 0.14, 0.42, M.paint, 0, 0.07, 0.03, 0.02));
        const hoodL = W3.box(0.1, 0.07, 0.16, M.paint, -0.18, 0.175, -0.01, 0.015);
        const hoodR = W3.box(0.1, 0.07, 0.16, M.paint, 0.18, 0.175, -0.01, 0.015);
        add(hoodL);
        add(hoodR);
        const hoodB = W3.box(0.46, 0.08, 0.1, M.paint, 0, 0.18, -0.12, 0.015);
        add(hoodB);
        const lip = W3.box(0.26, 0.012, 0.07, M.paint, 0, 0.162, 0.07, 0.004);
        add(lip);
        const plate = W3.box(0.08, 0.02, 0.002, M.chrome, 0.15, 0.1, 0.241);
        add(plate);
        const kb = keyboard(M, { rows: 3, cols: 10, r: 0.0075, stem: 0.02, x0: -0.12, dx: 0.026, stagger: 0.007, y0: 0.15, dy: 0.01, z0: 0.215, dz: 0.022 });
        add(kb.grp);
        keys = kb.keys;
        // type box that runs along the line, with its ribbon
        head = new T.Group();
        const hb = W3.box(0.024, 0.02, 0.018, M.dark, 0, -0.013, r + 0.016, 0.003);
        const hf = W3.box(0.016, 0.004, 0.003, M.chrome, 0, -0.005, r + 0.007);
        head.add(hb, hf);
        head.position.y = yp;
        add(head);
        const rib = W3.box(0.26, 0.009, 0.0005, M.ribbon, 0, yp - 0.0105, r + 0.004);
        add(rib);
        for (const s of [-1, 1]) {
          const sp = W3.cyl(0.022, 0.022, 0.012, M.dark, 20);
          sp.rotation.x = Math.PI / 2;
          sp.position.set(s * 0.14, yp - 0.01, r + 0.01);
          add(sp);
        }
      }
      // ---- props
      if (st.kind === 'candle') {
        const cd = W3.cyl(0.012, 0.013, 0.09, new T.MeshStandardMaterial({ color: '#e8dcc0', roughness: 0.6 }), 16);
        cd.position.set(-0.3, 0.045, 0.12);
        add(cd);
      }
      if (st.desk !== 'steel' && stName !== 'newsroom' && !tele) {
        const at = ashtray(M, 0.3, 0.2);
        add(at);
        smokeWisp(world, 0.3 + 0.064, 0.024, 0.2 + 0.028, { gain: 1 });
      }
      if (tele) {
        const mug = W3.cyl(0.035, 0.032, 0.085, new T.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.35 }), 24);
        mug.position.set(0.34, 0.0425, 0.2);
        add(mug);
      }
      // ---- lights
      const focus = [0, yp + 0.03, 0.0];
      const lampPos = st.kind === 'bulb' ? [0.05, yp + 0.62, 0.3] : st.kind === 'candle' ? [-0.3, 0.11, 0.12] : st.kind === 'lantern' ? [-0.34, 0.3, 0.16] : [-0.42, yp + 0.46, 0.34];
      const Lt = lights(world, st, { focus, lampPos, irr: st.kind === 'candle' ? 1.3 : 2.1, angle: st.kind === 'bulb' ? 1.0 : 0.62, hemi: 0.05, showSource: false }, mo);
      dust(world, Lt, st, mo, { box: [0, yp + 0.12, 0.08, 0.5, 0.3, 0.35], gain: 1 });
      if (p.shadow) {
        const sil = silhouette(world);
        world.on((t) => {
          const k = sstep(0.4 * (world.dur || 12), 0.85 * (world.dur || 12), t);
          sil.position.set(lerp(-0.6, 0.5, k) + lampPos[0] * 0.5, lampPos[1] * 0.55, lampPos[2] * 0.6);
          sil.lookAt(...lampPos);
        });
      }
      world.lamp = Lt;
      return world;
    };
    const tmp = [0, 0, 0, 0];
    function update(world, t) {
      const n = countAt(S.times, t);
      const nl = L.lines.length;
      // feed: one line after each finished line
      let feed = 0;
      for (let l = 0; l < nl - 1; l++) feed += sstep(S.lineEnd[l], S.lineEnd[l] + 0.22, t);
      // column of the next character (for carriage / type head position)
      let nextX;
      if (!L.chars.length) nextX = marginL;
      else if (n >= L.chars.length) {
        const c = L.chars[L.chars.length - 1];
        nextX = (c.x + c.w) / PX;
      } else {
        const c = L.chars[n];
        const prev = n > 0 ? L.chars[n - 1] : null;
        const endX = prev ? (prev.x + prev.w) / PX : c.x / PX;
        if (prev && prev.line !== c.line) {
          // carriage return between lines
          const te = S.lineEnd[prev.line];
          nextX = lerp(endX, c.x / PX, sstep(te, te + 0.26, t));
        } else nextX = c.x / PX;
      }
      const dLine = topM + feed * lineH;
      const sOf = (d) => dLine - d;
      const ripple = (u, d, s) => {
        const up = sstep(0.004, 0.04, s);
        return up * (0.0007 * Math.sin(u * 60 + d * 23) + 0.0025 * (1 - Math.pow((2 * u) / pw - 1, 2)) * sstep(0.02, 0.1, s));
      };
      paperA.userData.update(prof, sOf, ripple);
      paperB.userData.update(prof, sOf, ripple);
      // strike impulse of the last character
      const last = n > 0 ? S.times[n - 1] : -9;
      const age = t - last;
      const strike = n > 0 && age < 0.12 && L.chars[n - 1].ch !== ' ' ? Math.exp(-age / 0.03) : 0;
      if (tele) {
        head.position.x = nextX - pw / 2 + 0.0017;
        head.position.z = -strike * 0.003;
      } else {
        carriage.position.x = pw / 2 - nextX;
        // typebar swings up from the basket to the print point
        const piv = new T.Vector3(0, 0.1, 0.085);
        const tip = new T.Vector3(0, yp - 0.003, r + 0.002);
        const k = strike;
        const rest = new T.Vector3(0, 0.1 - 0.01, 0.085 + 0.06);
        const aim = rest.clone().lerp(tip, k);
        typebar.position.copy(piv);
        typebar.lookAt(aim);
        typebar.rotateY(Math.PI);
        typebar.visible = k > 0.05;
        ribbonLift.position.y = yp - 0.012 + k * 0.009;
      }
      // keys dip as they are struck
      for (const kk of keys) kk.position.y = kk.userData.y;
      if (!tele && n > 0 && age < 0.1) {
        const ci = L.chars[n - 1].ch.toUpperCase().charCodeAt(0);
        const kk = keys[(ci * 7) % keys.length];
        kk.position.y = kk.userData.y - 0.004 * Math.exp(-age / 0.05);
      }
      return { n, feed };
    }
    return {
      minDur: 7,
      grade: { sat: 0.7, contrast: 1.08, bloom: 0.22, thresh: 0.82, htint: [0.03, 0.012, -0.012], stint: [-0.004, 0.004, 0.014], ink: 0.06, exposure: 1.0 },
      cam: () => ({}),
      post: (t) => ({ flash: 0, shake: mo.thud(t) * 0.6 }),
      draw: (S2, t, info) => {
        const lang = info.lang || 'en';
        const dur = info.dur || 12;
        world = W3.cached(key, build);
        world.dur = dur;
        plan(lang, dur);
        const st2 = update(world, t);
        const stampK = p.stamp ? (t > S.end + 0.9 ? 1 : 0) : 0;
        const kk = lang + '|' + st2.n + '|' + stampK;
        if (kk !== lastKey) {
          lastKey = kk;
          drawPaper(st2.n, lang, stampK);
        }
        // camera: establishing, then a slow push to the print line
        const k = sstep(0, Math.max(3.5, dur * 0.5), t);
        const tr = mo.thud(t) * 0.002;
        const px = !tele ? 0 : 0;
        const c = world.camera;
        const lineY = yp + (tele ? 0.006 : 0.004) + Math.min(4, st2.feed) * 0.003;
        c.fov = lerp(26, tele ? 15.5 : 15, k);
        c.position.set(lerp(0.2, 0.012, k) + Math.sin(t * 0.21) * 0.004 + (hh(Math.floor(t * 30)) - 0.5) * tr, lerp(yp + 0.2, yp + 0.085, k) + Math.sin(t * 0.17) * 0.002, lerp(0.62, 0.36, k));
        c.up.set(Math.sin(mo.roll(t)), Math.cos(mo.roll(t)), 0);
        world.camFn = (tt, cam) => cam.lookAt(px, lerp(yp - 0.01, lineY, k), -0.005);
        const cv = world.render(t, S2.pw, S2.ph);
        S2.screen((gg) => gg.drawImage(cv, 0, 0, W, H));
      },
    };
  }

  /* ------------------------------------------------------------------ flat documents on a desk */
  function deskScene(scene, film, medium, p) {
    const stName = settingOf(p);
    const st = SETTINGS[stName];
    const seed = NF.seedOf(film.id + medium + JSON.stringify(p.text || ''));
    const key = 'doc|' + film.id + '|' + seed + '|' + stName;
    const mo = motion(st, seed);
    const hand = medium === 'letter' || medium === 'diary';
    const pencilInk = !!p.pencil;
    // physical sizes (m)
    const form = medium === 'telegraph';
    const pw = form ? 0.205 : medium === 'diary' ? 0.13 : 0.165;
    const ph = form ? 0.14 : medium === 'diary' ? 0.19 : 0.215;
    const PX = form ? 7600 : 6600;
    const cw = Math.round(pw * PX), chh = Math.round(ph * PX);
    const cvs = mk(cw, chh), g = cvs.getContext('2d');
    const base = mk(cw, chh), bg = base.getContext('2d');
    const tcv = mk(cw, chh), tg = tcv.getContext('2d');
    let world = null, tex = null, L = null, S = null, layoutKey = '', lastKey = '';
    let morse = null, stripW = [];
    const fontPx = form ? 0.0062 * PX : medium === 'diary' ? 0.0098 * PX : 0.0112 * PX;
    const font = hand ? `400 ${fontPx.toFixed(1)}px ${HAND}` : `700 ${fontPx.toFixed(1)}px ${MONO}`;
    const lineH = (form ? 0.0126 : medium === 'diary' ? 0.0118 : 0.0142) * PX;
    const x0 = (form ? 0.022 : medium === 'diary' ? 0.014 : 0.02) * PX;
    const y0 = (form ? 0.066 : medium === 'diary' ? 0.03 : 0.05) * PX;
    const maxW = cw - x0 - (form ? 0.02 : 0.016) * PX;
    const baseFor = (lang) => {
      paperGround(bg, cw, chh, seed, { color: form ? '#d9d0b6' : medium === 'diary' ? '#dcd4bd' : '#e0d8c6', fold: medium === 'letter' ? 0.5 : 0 });
      if (form) {
        // a printed telegram form
        bg.fillStyle = 'rgba(40,34,26,0.85)';
        bg.strokeStyle = 'rgba(40,34,26,0.6)';
        bg.lineWidth = 3;
        bg.strokeRect(0.008 * PX, 0.008 * PX, cw - 0.016 * PX, chh - 0.016 * PX);
        bg.lineWidth = 1;
        bg.strokeRect(0.0095 * PX, 0.0095 * PX, cw - 0.019 * PX, chh - 0.019 * PX);
        bg.font = `600 ${(0.0105 * PX).toFixed(0)}px ${SERIF}`;
        bg.textAlign = 'center';
        bg.textBaseline = 'alphabetic';
        const title = lang === 'tr' ? 'T E L G R A F' : 'T E L E G R A M';
        bg.fillText(title, cw / 2, 0.028 * PX);
        bg.font = `400 ${(0.0034 * PX).toFixed(0)}px ${SANS}`;
        bg.textAlign = 'left';
        const labels = lang === 'tr' ? ['Sıra No.', 'Kelime', 'Veriliş', 'Alınış', 'Memur'] : ['Serial No.', 'Words', 'Handed in', 'Received', 'Clerk'];
        labels.forEach((lb, i) => {
          const x = 0.016 * PX + i * (cw - 0.032 * PX) / 5;
          bg.fillText(lb, x, 0.041 * PX);
          bg.fillRect(x, 0.047 * PX, (cw - 0.032 * PX) / 5 - 0.01 * PX, 1.5);
        });
        bg.fillRect(0.012 * PX, 0.053 * PX, cw - 0.024 * PX, 2);
        bg.font = `400 ${(0.0028 * PX).toFixed(0)}px ${SANS}`;
        bg.textAlign = 'center';
        bg.fillText(lang === 'tr' ? 'Bu telgrafa ilişkin sorularda bu formu ibraz ediniz.' : 'Any inquiry respecting this telegram should be accompanied by this form.', cw / 2, chh - 0.013 * PX);
        bg.textAlign = 'left';
      } else if (medium === 'diary') {
        bg.strokeStyle = 'rgba(70,90,140,0.28)';
        bg.lineWidth = 2;
        for (let y = y0 + lineH * 0.35; y < chh - 0.008 * PX; y += lineH) {
          bg.beginPath();
          bg.moveTo(0.004 * PX, y);
          bg.lineTo(cw - 0.006 * PX, y);
          bg.stroke();
        }
        bg.strokeStyle = 'rgba(170,60,60,0.3)';
        bg.beginPath();
        bg.moveTo(x0 - 0.004 * PX, 0);
        bg.lineTo(x0 - 0.004 * PX, chh);
        bg.stroke();
      }
    };
    const plan = (lang, dur) => {
      const k = lang + '|' + dur.toFixed(2);
      if (k === layoutKey) return;
      layoutKey = k;
      baseFor(lang);
      const txt = loc(p.text, lang);
      L = layoutText(g, form ? txt.toUpperCase() : txt, { font, maxW, x0, y0, lineH, pitch: form ? fontPx * 0.6 : 0 });
      const span = Math.max(2.6, dur * (hand ? 0.66 : 0.58));
      S = schedule(L, hand ? 1.0 : 0.9, span, { pause: hand ? 0.28 : 0.2, jitter: hand ? 0.2 : 0.3 });
      stripW = L.lines.map((ln) => g.measureText(ln).width);
      lastKey = '';
    };
    const stampText = p.stamp ? loc(p.stamp, 'en') : '';
    const dateText = p.date ? null : null;
    const drawPaper = (t, lang, stampK) => {
      const exact = L.chars.length ? countAt(S.times, t) : 0;
      g.globalCompositeOperation = 'source-over';
      g.drawImage(base, 0, 0);
      if (form) {
        // gummed tape strips, one per printed line
        const R = W3.rng(seed + 3);
        L.lines.forEach((ln, li) => {
          const first = L.chars.findIndex((c) => c.line === li);
          if (first < 0 || S.times[first] - 0.15 > t) return;
          const y = y0 + li * lineH, w = ln.length * fontPx * 0.6 + 0.01 * PX;
          g.save();
          g.translate(x0 - 0.005 * PX, y);
          g.rotate((R() - 0.5) * 0.008);
          g.fillStyle = 'rgba(40,30,20,0.18)';
          g.fillRect(2, -lineH * 0.36 + 3, w, lineH * 0.72);
          g.fillStyle = '#ece6d6';
          g.fillRect(0, -lineH * 0.36, w, lineH * 0.72);
          g.fillStyle = 'rgba(120,100,70,0.12)';
          g.fillRect(0, -lineH * 0.36, w, 2);
          g.restore();
        });
      }
      tg.clearRect(0, 0, cw, chh);
      tg.font = font;
      tg.textBaseline = 'middle';
      const ink = hand ? (pencilInk ? '#3b3b40' : '#1a2146') : '#16120d';
      tg.fillStyle = ink;
      if (hand) {
        // whole words, with the character being written revealed left to right
        const f = L.chars.length ? clamp((t - 1.0) / 1) : 0;
        for (let li = 0; li < L.lines.length; li++) {
          const lc = L.chars.filter((c) => c.line === li);
          if (!lc.length) continue;
          const i0 = L.chars.indexOf(lc[0]);
          const done = clamp(exact - i0, 0, lc.length);
          if (done <= 0) continue;
          const y = lc[0].y;
          const xs = lc[0].x0;
          let xe;
          if (done >= lc.length) xe = lc[lc.length - 1].x + lc[lc.length - 1].w + 4;
          else {
            const c = lc[done];
            const tt = S.times[i0 + done - 1];
            const frac = clamp((t - tt) / Math.max(0.02, S.dt));
            xe = c.x + c.w * frac;
          }
          tg.save();
          tg.beginPath();
          tg.rect(0, y - lineH, xe, lineH * 2);
          tg.clip();
          tg.globalAlpha = pencilInk ? 0.85 : 0.95;
          tg.fillText(L.lines[li], xs, y);
          tg.restore();
        }
        void f;
      } else {
        for (let i = 0; i < exact; i++) {
          const c = L.chars[i];
          if (c.ch === ' ') continue;
          tg.globalAlpha = 0.8 + 0.2 * hh(i * 7.1 + seed);
          tg.fillText(c.ch, c.x + (hh(i * 5.9) - 0.5) * 1.2, c.y + (hh(i * 3.3) - 0.5) * 1.4);
        }
        tg.globalAlpha = 1;
      }
      if (p.date && hand) {
        tg.save();
        tg.font = `400 ${(fontPx * 0.9).toFixed(1)}px ${HAND}`;
        tg.textAlign = 'right';
        tg.globalAlpha = pencilInk ? 0.85 : 0.95;
        tg.fillText(loc(p.date, lang), cw - 0.018 * PX, 0.028 * PX);
        tg.restore();
      }
      tg.globalCompositeOperation = 'destination-out';
      tg.drawImage(inkNoise(cw, chh, hand ? (pencilInk ? 'pencil' : 'ink') : 'type'), 0, 0);
      tg.globalCompositeOperation = 'source-over';
      g.globalCompositeOperation = 'multiply';
      g.drawImage(tcv, 0, 0);
      g.globalCompositeOperation = 'source-over';
      if (stampK > 0 && stampText) drawStamp(g, stampText, cw * 0.68, chh * 0.82, 0.0062 * PX, -0.08, seed);
      tex.needsUpdate = true;
    };
    const build = () => {
      T = W3.T();
      const world = new W3.World({ fov: 28, hemi: 0.05 });
      world.camera.near = 0.01;
      world.camera.far = 30;
      world.scene.background = new T.Color('#020202');
      world.scene.fog = new T.FogExp2(new T.Color('#040302'), 0.3);
      world.scene.environment = envMap(W3.renderer());
      world.scene.environmentIntensity = 0.3;
      const add = (m) => (world.scene.add(m), m);
      const M = materials();
      room(world, st, { deskW: 2.6, deskD: 1.8, wallZ: st.wall === 'rock' || st.wall === 'canvas' || st.wall === 'concrete' ? -0.9 : null });
      // desk pad under letters and diaries
      if (hand && st.desk === 'wood') {
        const pad = add(new T.Mesh(new T.PlaneGeometry(0.46, 0.34), surfMat('leather', 0.46 / 0.4, 0.34 / 0.4, { bumpScale: 0.6, mat: { roughness: 0.55 } })));
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(0.01, 0.0015, 0.0);
        pad.receiveShadow = true;
        const edge = add(new T.Mesh(new T.PlaneGeometry(0.47, 0.35), new T.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.4 })));
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(0.01, 0.001, 0.0);
        edge.receiveShadow = true;
      }
      tex = new T.CanvasTexture(cvs);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
      const pgeo = new T.PlaneGeometry(pw, ph, 24, 30);
      const pp = pgeo.attributes.position;
      const R = W3.rng(seed + 9);
      const lift = [R() * 0.004, R() * 0.004, R() * 0.003, R() * 0.005];
      for (let i = 0; i < pp.count; i++) {
        const u = pp.getX(i) / pw + 0.5, v = pp.getY(i) / ph + 0.5;
        let z = lift[0] * Math.pow(1 - u, 3) * Math.pow(v, 3) + lift[1] * Math.pow(u, 3) * Math.pow(v, 3) + lift[2] * Math.pow(1 - u, 3) * Math.pow(1 - v, 3) + lift[3] * Math.pow(u, 3) * Math.pow(1 - v, 3);
        if (medium === 'letter') z += 0.0016 * Math.exp(-Math.pow((v - 0.5) / 0.03, 2));
        if (medium === 'diary') z += 0.022 * Math.pow(u, 2.6) * 0 + 0.0;
        pp.setZ(i, z);
      }
      pgeo.computeVertexNormals();
      const paper = add(new T.Mesh(pgeo, new T.MeshStandardMaterial({ map: tex, roughness: 0.86, side: T.DoubleSide })));
      paper.rotation.x = -Math.PI / 2;
      const rotZ = form ? 0.03 : medium === 'letter' ? -0.05 : 0;
      paper.rotation.z = rotZ;
      paper.position.set(0, hand && st.desk === 'wood' ? 0.0026 : 0.0012, 0);
      paper.castShadow = paper.receiveShadow = true;
      if (medium === 'diary') {
        // the open book: left page (ruled, earlier entries), spine, cover
        paper.position.set(pw / 2 + 0.002, 0.012, 0);
        const cover = add(W3.box(pw * 2 + 0.026, 0.006, ph + 0.016, new T.MeshStandardMaterial({ color: '#2a1414', roughness: 0.7 }), 0, 0.003, 0));
        cover.receiveShadow = true;
        const blockL = add(W3.box(pw, 0.008, ph, new T.MeshStandardMaterial({ color: '#cfc6ae', roughness: 0.9 }), -pw / 2 - 0.002, 0.008, 0));
        const blockR = add(W3.box(pw, 0.008, ph, new T.MeshStandardMaterial({ color: '#cfc6ae', roughness: 0.9 }), pw / 2 + 0.002, 0.008, 0));
        void blockL;
        void blockR;
        const lc = mk(512, 748), lg = lc.getContext('2d');
        paperGround(lg, 512, 748, seed + 1, { color: '#dcd4bd' });
        lg.strokeStyle = 'rgba(70,90,140,0.28)';
        lg.lineWidth = 1.5;
        for (let y = 60; y < 740; y += 29) {
          lg.beginPath();
          lg.moveTo(10, y);
          lg.lineTo(506, y);
          lg.stroke();
        }
        // earlier writing: unreadable pen loops, not words
        lg.strokeStyle = 'rgba(26,33,70,0.55)';
        lg.lineWidth = 1.6;
        const Rl = W3.rng(seed + 11);
        for (let y = 56; y < 700; y += 29) {
          if (Rl() < 0.12) continue;
          let x = 30 + Rl() * 20;
          const end = 470 - Rl() * (Rl() < 0.2 ? 250 : 40);
          lg.beginPath();
          lg.moveTo(x, y);
          while (x < end) {
            const w = 3 + Rl() * 5, hgt = 6 + Rl() * 9;
            lg.bezierCurveTo(x + w * 0.3, y - hgt, x + w, y - hgt, x + w, y - 2);
            lg.bezierCurveTo(x + w, y + 1, x + w * 1.4, y + 1, x + w * 1.6, y - 1);
            x += w * 1.6;
            if (Rl() < 0.13) {
              x += 8 + Rl() * 6;
              lg.moveTo(x, y);
            }
          }
          lg.stroke();
        }
        const ltex = new T.CanvasTexture(lc);
        ltex.colorSpace = T.SRGBColorSpace;
        const lgeo = new T.PlaneGeometry(pw, ph, 20, 4);
        const lp = lgeo.attributes.position;
        for (let i = 0; i < lp.count; i++) {
          const u = lp.getX(i) / pw + 0.5;
          lp.setZ(i, 0.01 * Math.pow(u, 3));
        }
        lgeo.computeVertexNormals();
        const left = add(new T.Mesh(lgeo, new T.MeshStandardMaterial({ map: ltex, roughness: 0.86 })));
        left.rotation.x = -Math.PI / 2;
        left.position.set(-pw / 2 - 0.002, 0.012, 0);
        left.receiveShadow = left.castShadow = true;
        // right page rises toward the gutter too
        for (let i = 0; i < pp.count; i++) {
          const u = pp.getX(i) / pw + 0.5;
          pp.setZ(i, pp.getZ(i) + 0.01 * Math.pow(1 - u, 3));
        }
        pgeo.computeVertexNormals();
      }
      // ---- props
      if (form) {
        // Morse key
        const kbase = add(W3.box(0.05, 0.01, 0.1, new T.MeshStandardMaterial({ color: '#3a2212', roughness: 0.45 }), 0.19, 0.005, 0.03, 0.003));
        void kbase;
        const lever = new T.Group();
        const bar = W3.box(0.008, 0.005, 0.085, M.brass, 0, 0, 0.0);
        const knob = W3.cyl(0.011, 0.011, 0.008, M.bakelite, 24);
        knob.position.set(0, 0.006, 0.042);
        lever.add(bar, knob);
        lever.position.set(0.19, 0.024, 0.02);
        add(lever);
        for (const zz of [-0.03, 0.02]) add(W3.cyl(0.004, 0.004, 0.012, M.brass, 10)).position.set(0.19, 0.016, zz);
        const pivot = add(W3.box(0.022, 0.012, 0.01, M.brass, 0.19, 0.016, -0.012));
        void pivot;
        morse = lever;
        add(pencil(-0.26, 0.1, 0.12));
      } else if (hand) {
        if (pencilInk) add(pencil(0.12, 0.05, -0.5, '#2b4a2a'));
        else {
          add(fountainPen(M, 0.12, 0.07, -0.6));
          add(inkwell(-0.19, -0.1));
        }
      }
      if ((st.kind === 'lamp' && !hand) || stName === 'green') {
        const at = ashtray(M, -0.2, 0.08);
        add(at);
        smokeWisp(world, -0.2 + 0.064, 0.024, 0.08 + 0.028, { gain: 1.1, alpha: p.haze ? 1.8 : 1 });
      }
      if (st.shade === 'green') add(bankersLamp(M, -0.2, -0.2, 0.5));
      if (st.kind === 'candle') {
        const cd = add(W3.cyl(0.011, 0.012, 0.08, new T.MeshStandardMaterial({ color: '#e8dcc0', roughness: 0.6 }), 16));
        cd.position.set(-0.13, 0.04, -0.08);
        const flame = add(new T.Mesh(new T.SphereGeometry(0.005, 10, 8), new T.MeshBasicMaterial({ color: '#ffd9a0' })));
        flame.scale.set(1, 2.2, 1);
        flame.position.set(-0.13, 0.087, -0.08);
        world.on((t) => {
          flame.scale.set(1 + Math.sin(t * 17) * 0.1, 2.2 + Math.sin(t * 11.3) * 0.35, 1);
        });
        W3.particles(world, {
          count: 1,
          tex: 'glow',
          additive: true,
          fn: (i, t, out) => {
            out.x = -0.13;
            out.y = 0.088;
            out.z = -0.08;
            out.w = out.h = 0.05;
            const k = mo.flick(t) * 0.9;
            out.r = 1 * k;
            out.g = 0.62 * k;
            out.b = 0.3 * k;
            out.a = 1;
          },
        });
      }
      if (st.kind === 'lantern') {
        const lt = new T.Group();
        const glass = new T.Mesh(new T.CylinderGeometry(0.03, 0.035, 0.08, 16), new T.MeshStandardMaterial({ color: '#3a2a18', emissive: '#ff9a40', emissiveIntensity: 0.9, roughness: 0.1, transparent: true, opacity: 0.92 }));
        glass.position.y = 0.07;
        const cage = W3.cyl(0.05, 0.055, 0.03, new T.MeshStandardMaterial({ color: '#4a3a24', roughness: 0.5, metalness: 0.6 }), 16);
        cage.position.y = 0.015;
        const top = W3.cyl(0.02, 0.045, 0.03, new T.MeshStandardMaterial({ color: '#4a3a24', roughness: 0.5, metalness: 0.6 }), 16);
        top.position.y = 0.125;
        lt.add(glass, cage, top);
        lt.position.set(-0.24, 0, -0.14);
        add(lt);
        W3.particles(world, {
          count: 1,
          tex: 'glow',
          additive: true,
          fn: (i, t, out) => {
            out.x = -0.24;
            out.y = 0.07;
            out.z = -0.14;
            out.w = out.h = 0.16;
            const k = mo.flick(t) * 0.35;
            out.r = 1 * k;
            out.g = 0.6 * k;
            out.b = 0.25 * k;
            out.a = 1;
          },
        });
      }
      // ---- light
      const focus = [0, 0.0, 0.0];
      const lampPos = st.kind === 'bulb' ? [0.04, 0.8, 0.02] : st.kind === 'candle' ? [-0.13, 0.1, -0.08] : st.kind === 'lantern' ? [-0.24, 0.13, -0.14] : st.shade === 'green' ? [-0.17, 0.27, -0.13] : [-0.36, 0.5, -0.22];
      const Lt = lights(world, st, { focus, lampPos, irr: st.kind === 'candle' ? 1.35 : st.kind === 'lantern' ? 1.7 : 2.2, angle: st.kind === 'bulb' ? 0.8 : st.kind === 'candle' || st.kind === 'lantern' ? 1.3 : 0.75, penumbra: 0.9, hemi: 0.05 }, mo);
      dust(world, Lt, st, mo, { box: [0, 0.2, 0, 0.5, 0.4, 0.4], gain: 1 });
      if (p.shadow) {
        const sil = silhouette(world);
        world.on((t) => {
          const k = sstep(0.4 * (world.dur || 12), 0.85 * (world.dur || 12), t);
          sil.position.set(lerp(-0.5, 0.4, k), 0.28, lerp(-0.1, 0.05, k));
          sil.lookAt(...lampPos);
        });
      }
      world.paper = paper;
      return world;
    };
    return {
      minDur: 7,
      grade: { sat: 0.72, contrast: 1.08, bloom: 0.22, thresh: 0.82, htint: [0.03, 0.012, -0.012], stint: [-0.004, 0.004, 0.014], ink: 0.06, exposure: 1.0 },
      cam: () => ({}),
      post: (t) => ({ flash: 0, shake: mo.thud(t) * 0.6 }),
      draw: (S2, t, info) => {
        const lang = info.lang || 'en';
        const dur = info.dur || 12;
        world = W3.cached(key, build);
        world.dur = dur;
        plan(lang, dur);
        const stampK = p.stamp ? (t > S.end + 0.9 ? 1 : 0) : 0;
        // handwriting is revealed smoothly, so redraw at a steady rate while writing
        const n = L.chars.length ? countAt(S.times, t) : 0;
        const kk = lang + '|' + (hand && n < L.chars.length ? Math.floor(t * 30) : n) + '|' + stampK;
        if (kk !== lastKey) {
          lastKey = kk;
          drawPaper(t, lang, stampK);
        }
        if (morse) {
          // a steady run of Morse from the text (dots and dashes at ~18 wpm)
          const code = morseAt(loc(p.text, lang), t);
          morse.rotation.x = code ? 0.06 : 0;
        }
        const k = sstep(0, Math.max(4, dur * 0.8), t);
        const c = world.camera;
        const tr = mo.thud(t) * 0.002;
        const dist = form ? lerp(0.42, 0.3, k) : medium === 'diary' ? lerp(0.5, 0.38, k) : lerp(0.44, 0.33, k);
        const el = lerp(1.05, 1.18, k);
        const az = lerp(-0.12, 0.06, k) + Math.sin(t * 0.15) * 0.01;
        c.fov = 28;
        const cx = medium === 'diary' ? 0.02 : 0, cz = 0.0;
        c.position.set(cx + Math.sin(az) * Math.cos(el) * dist + (hh(Math.floor(t * 30)) - 0.5) * tr, Math.sin(el) * dist, cz + Math.cos(az) * Math.cos(el) * dist);
        c.up.set(Math.sin(mo.roll(t)), Math.cos(mo.roll(t)), 0);
        world.camFn = (tt, cam) => cam.lookAt(cx + (medium === 'diary' ? 0.03 : 0), 0, cz - 0.004);
        const cv = world.render(t, S2.pw, S2.ph);
        S2.screen((gg) => gg.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  /* International Morse timing: is the key down at time t? */
  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
  const MCACHE = {};
  function morseAt(text, t) {
    let seq = MCACHE[text];
    if (!seq) {
      seq = [];
      for (const ch of text.toUpperCase()) {
        const m = MORSE[ch];
        if (!m) {
          seq.push([0, 4]);
          continue;
        }
        for (const s of m) seq.push([1, s === '.' ? 1 : 3], [0, 1]);
        seq.push([0, 2]);
      }
      let tot = 0;
      for (const s of seq) tot += s[1];
      seq.total = tot || 1;
      MCACHE[text] = seq;
    }
    const unit = 0.066;
    let u = ((t - 0.8) / unit) % seq.total;
    if (u < 0) return 0;
    for (const s of seq) {
      if (u < s[1]) return s[0];
      u -= s[1];
    }
    return 0;
  }

  /* ------------------------------------------------------------------ the White Rose leaflets: a glass-roofed stone atrium */
  function leafletScene(scene, film, p) {
    const seed = NF.seedOf(film.id + 'leaflet' + JSON.stringify(p.text || ''));
    const key = 'doc|' + film.id + '|' + seed + '|atrium';
    const pw = 0.148, ph = 0.21, PX = 6200;
    const cw = Math.round(pw * PX), chh = Math.round(ph * PX);
    const cvs = mk(cw, chh), g = cvs.getContext('2d');
    let tex = null, lastLang = '';
    const draw = (lang) => {
      paperGround(g, cw, chh, seed, { color: '#e2dccb' });
      const txt = loc(p.text, lang);
      const more = loc(p.more, lang);
      const fpx = 0.0052 * PX;
      g.fillStyle = '#17130e';
      g.textBaseline = 'middle';
      // the salutation as a heading, then the body in typewriter type (the leaflets were typed and duplicated)
      const cut = txt.indexOf('!') > 0 ? txt.indexOf('!') + 1 : 0;
      const head = txt.slice(0, cut).trim(), body = (txt.slice(cut).trim() + (more ? ' ' + more : '')).trim();
      let y = 0.026 * PX;
      if (head) {
        g.font = `700 ${(fpx * 1.2).toFixed(1)}px ${MONO}`;
        g.textAlign = 'center';
        g.fillText(head, cw / 2, y);
        y += fpx * 2.4;
      }
      g.textAlign = 'left';
      const f2 = more ? fpx * 0.86 : fpx;
      const L = layoutText(g, body, { font: `400 ${f2.toFixed(1)}px ${MONO}`, maxW: cw - 0.026 * PX, x0: 0.013 * PX, y0: y, lineH: f2 * 1.5 });
      g.font = `400 ${f2.toFixed(1)}px ${MONO}`;
      L.chars.forEach((c, i) => {
        g.globalAlpha = 0.72 + 0.28 * hh(i * 3.1);
        g.fillText(c.ch, c.x, c.y + (hh(i * 1.7) - 0.5) * 1.2);
      });
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(inkNoise(cw, chh, 'type'), 0, 0);
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = '#e2dccb';
      g.fillRect(0, 0, cw, chh);
      g.globalCompositeOperation = 'source-over';
      if (tex) tex.needsUpdate = true;
    };
    let world = null;
    // atrium dimensions (m): our gallery rail top at y = 0, floors every 6 m, the far arcade 20 m away
    const FLOOR = -13, STOREY = 6, FAR = -20, SIDE = 13, ROOF = 6.5;
    const build = () => {
      T = W3.T();
      const world = new W3.World({ fov: 30, hemi: 0.3, skyLight: '#c4ccd4', groundLight: '#5a544a' });
      world.camera.near = 0.01;
      world.camera.far = 200;
      world.scene.background = new T.Color('#aab2b8');
      world.scene.fog = new T.FogExp2(new T.Color('#9aa2a8'), 0.028);
      const add = (m) => (world.scene.add(m), m);
      const stoneM = surfMat('stone', 1.5, 1.5, { bumpScale: 1, mat: { roughness: 0.82 } });
      const archM = surfMat('stone', 0.25, 0.25, { bumpScale: 0.6, mat: { roughness: 0.85, color: '#d8d2c4' } });
      const darkM = new T.MeshStandardMaterial({ color: '#2e2b27', roughness: 1 });
      // our balustrade: rail slab and balusters
      const rail = add(W3.box(8, 0.1, 0.32, stoneM, 0, -0.05, 0));
      rail.receiveShadow = true;
      const balG = new T.CylinderGeometry(0.045, 0.06, 0.8, 12);
      const bal = new T.InstancedMesh(balG, stoneM, 30);
      const m4 = new T.Matrix4();
      for (let i = 0; i < 30; i++) bal.setMatrixAt(i, m4.makeTranslation(-4 + i * 0.27, -0.5, 0.02));
      bal.castShadow = bal.receiveShadow = true;
      add(bal);
      add(W3.box(8, 0.12, 0.36, stoneM, 0, -0.96, 0.02));
      // an arcade wall: piers and round arches with a dark corridor behind
      const archShape = (w, h) => {
        const sh = new T.Shape();
        sh.moveTo(-w / 2, 0);
        sh.lineTo(w / 2, 0);
        sh.lineTo(w / 2, h);
        sh.lineTo(-w / 2, h);
        sh.closePath();
        const hole = new T.Path();
        const aw = w * 0.34;
        hole.moveTo(-aw, 0);
        hole.lineTo(-aw, h * 0.56);
        hole.absarc(0, h * 0.56, aw, Math.PI, 0, true);
        hole.lineTo(aw, 0);
        hole.closePath();
        sh.holes.push(hole);
        return sh;
      };
      const bayW = 4.4;
      const archGeo = new T.ExtrudeGeometry(archShape(bayW, STOREY), { depth: 0.9, bevelEnabled: false });
      const corniceGeo = new T.BoxGeometry(bayW, 0.35, 1.3);
      const parapetGeo = new T.BoxGeometry(bayW, 1.0, 0.3);
      const pilGeo = new T.BoxGeometry(0.5, STOREY - 0.34, 0.2);
      const bays = [];
      const side = (count, place) => {
        for (let fl = 0; fl < 3; fl++)
          for (let i = 0; i < count; i++) {
            const o = place(i, count);
            bays.push({ o, y: FLOOR + fl * STOREY, fl });
          }
      };
      side(9, (i, n) => ({ x: (i - (n - 1) / 2) * bayW, z: FAR, ry: 0 }));
      side(5, (i) => ({ x: -SIDE, z: FAR + 2.2 + i * bayW, ry: Math.PI / 2 }));
      side(5, (i) => ({ x: SIDE, z: FAR + 2.2 + i * bayW, ry: -Math.PI / 2 }));
      const grpA = new T.Group();
      for (const b of bays) {
        const g2 = new T.Group();
        const a2 = new T.Mesh(archGeo, archM);
        a2.receiveShadow = a2.castShadow = true;
        g2.add(a2);
        const back = new T.Mesh(new T.PlaneGeometry(bayW, STOREY), darkM);
        back.position.set(0, STOREY / 2, -3.2);
        g2.add(back);
        const cor = new T.Mesh(corniceGeo, archM);
        cor.position.set(0, STOREY - 0.17, 0.3);
        cor.castShadow = cor.receiveShadow = true;
        g2.add(cor);
        if (b.fl > 0) {
          const par = new T.Mesh(parapetGeo, archM);
          par.position.set(0, 0.5, 1.05);
          par.castShadow = par.receiveShadow = true;
          g2.add(par);
        }
        const pil = new T.Mesh(pilGeo, archM);
        pil.position.set(bayW / 2, STOREY / 2 - 0.17, 0.98);
        pil.castShadow = pil.receiveShadow = true;
        g2.add(pil);
        g2.position.set(b.o.x, b.y, b.o.z);
        g2.rotation.y = b.o.ry;
        grpA.add(g2);
      }
      add(grpA);
      // atrium floor, with fallen leaflets
      const floor = add(new T.Mesh(new T.PlaneGeometry(40, 40), surfMat('stone', 8, 8, { bumpScale: 0.5, mat: { roughness: 0.7 } })));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, FLOOR, FAR / 2);
      floor.receiveShadow = true;
      // glass roof: iron glazing bars over a bright sky
      const sky = add(new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({ color: '#e8eef2', fog: false })));
      sky.rotation.x = Math.PI / 2;
      sky.position.set(0, ROOF + 0.6, FAR / 2);
      const ironM = new T.MeshStandardMaterial({ color: '#1c1e20', roughness: 0.6, metalness: 0.4 });
      for (let i = -13; i <= 13; i += 1.1) add(W3.box(0.08, 0.14, 26, ironM, i, ROOF, FAR / 2));
      for (let j = FAR - 2; j <= 4; j += 2.2) add(W3.box(28, 0.16, 0.1, ironM, 0, ROOF, j));
      // daylight through the glass
      const sun = new T.DirectionalLight('#f2f2ee', 2.8);
      sun.position.set(-6, 30, 8);
      sun.target.position.set(0, FLOOR, FAR / 2);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.03;
      add(sun);
      add(sun.target);
      // a small key light that shapes the stack on our rail
      const key2 = new T.DirectionalLight('#f2f4f6', 0.55);
      key2.position.set(-1.5, 3, 1.2);
      key2.target.position.set(0, 0, 0);
      key2.castShadow = true;
      key2.shadow.mapSize.set(1024, 1024);
      Object.assign(key2.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.5, far: 8 });
      key2.shadow.bias = -0.0003;
      key2.shadow.radius = 3;
      add(key2);
      add(key2.target);
      // the stack on the rail and the readable top sheet
      tex = new T.CanvasTexture(cvs);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
      lastLang = '';
      const stackM = new T.MeshStandardMaterial({ color: '#d8d2c0', roughness: 0.9 });
      const stack = add(W3.box(pw, 0.014, ph, stackM, 0.004, 0.007, 0.002));
      stack.rotation.y = 0.05;
      const topG = new T.PlaneGeometry(pw, ph, 10, 14);
      const tp = topG.attributes.position;
      for (let i = 0; i < tp.count; i++) tp.setZ(i, 0.002 * Math.pow(tp.getY(i) / ph + 0.5, 3));
      topG.computeVertexNormals();
      const top = add(new T.Mesh(topG, new T.MeshStandardMaterial({ map: tex, roughness: 0.85 })));
      top.rotation.x = -Math.PI / 2;
      top.rotation.z = -0.08;
      top.position.set(0, 0.0145, 0);
      top.receiveShadow = true;
      // leaflet texture for the ones in the air and on the floor
      const lc = mk(128, 180), lg = lc.getContext('2d');
      lg.fillStyle = '#e2dccb';
      lg.fillRect(0, 0, 128, 180);
      lg.fillStyle = 'rgba(30,26,20,0.45)';
      lg.fillRect(24, 12, 80, 5);
      for (let y = 26; y < 172; y += 5) lg.fillRect(10, y, 108 - ((y * 7) % 40), 1.4);
      const ltex = new T.CanvasTexture(lc);
      ltex.colorSpace = T.SRGBColorSpace;
      const fm = new T.MeshStandardMaterial({ map: ltex, roughness: 0.85, side: T.DoubleSide, emissive: '#777570', emissiveMap: ltex, emissiveIntensity: 0.35 });
      const n = 150;
      const inst = new T.InstancedMesh(new T.PlaneGeometry(pw, ph), fm, n);
      inst.castShadow = true;
      inst.frustumCulled = false;
      add(inst);
      const ground = new T.InstancedMesh(new T.PlaneGeometry(pw, ph), fm, 90);
      const q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(1, 1, 1);
      for (let i = 0; i < 90; i++) {
        e.set(-Math.PI / 2, 0, hh(i * 5.1) * TAU);
        q.setFromEuler(e);
        const r = Math.sqrt(hh(i * 2.2)) * 7;
        ground.setMatrixAt(i, m4.compose(v.set(-1 + Math.cos(i) * r, FLOOR + 0.01 + i * 0.0004, FAR / 2 + 3 + Math.sin(i * 1.3) * r * 0.8), q, sc));
      }
      ground.receiveShadow = true;
      add(ground);
      world.on((t) => {
        for (let i = 0; i < n; i++) {
          const a = hh(i * 1.7), b = hh(i * 2.3), c = hh(i * 3.9);
          const fallT = 11 + a * 6;
          const ph2 = ((t + b * fallT) % fallT) / fallT;
          const near = i < 14;
          const x = near ? (a - 0.5) * 3 : (a - 0.5) * 16 + Math.sin(t * (0.5 + c) + i) * 0.5;
          const z = near ? -0.6 - c * 2.5 : -2.5 - c * 15;
          const y = (near ? 3.5 : 5) - ph2 * (near ? 9 : 18) + Math.sin(t * 1.3 + i) * 0.15;
          e.set(Math.sin(t * (1.1 + a) + i) * 1.1 + 1.1, t * (0.35 + b * 0.6) + i, Math.cos(t * (0.8 + c) + i) * 0.7);
          q.setFromEuler(e);
          m4.compose(v.set(x, Math.max(FLOOR + 0.02, y), z), q, sc);
          inst.setMatrixAt(i, m4);
        }
        inst.instanceMatrix.needsUpdate = true;
      });
      // shafts of light slanting down from the roof
      const shaftTex = (() => {
        const c = mk(64, 256), s2 = c.getContext('2d');
        const gr = s2.createLinearGradient(0, 0, 64, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.5, 'rgba(255,255,255,1)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        s2.fillStyle = gr;
        s2.fillRect(0, 0, 64, 256);
        const g3 = s2.createLinearGradient(0, 0, 0, 256);
        g3.addColorStop(0, 'rgba(0,0,0,0)');
        g3.addColorStop(0.2, 'rgba(0,0,0,1)');
        g3.addColorStop(1, 'rgba(0,0,0,0)');
        s2.globalCompositeOperation = 'destination-in';
        s2.fillStyle = g3;
        s2.fillRect(0, 0, 64, 256);
        const t2 = new T.CanvasTexture(c);
        return t2;
      })();
      const shaftM = new T.MeshBasicMaterial({ color: '#eef3f6', map: shaftTex, transparent: true, opacity: 0.1, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      const sunDir = new T.Vector3(-6, 30, 8).normalize();
      for (let i = 0; i < 7; i++) {
        const sft = add(new T.Mesh(new T.PlaneGeometry(1.4 + hh(i) * 1.8, 24), shaftM));
        sft.position.set(-9 + i * 3, FLOOR + 9, FAR * 0.3 - hh(i * 3) * 12);
        sft.lookAt(sft.position.clone().add(new T.Vector3(0, 0, 1)));
        sft.rotation.z = Math.atan2(sunDir.x, sunDir.y);
      }
      return world;
    };
    return {
      minDur: 7,
      grade: { sat: 0.62, contrast: 1.1, bloom: 0.3, thresh: 0.8, htint: [0.0, 0.006, 0.012], stint: [-0.004, 0.004, 0.016], ink: 0.06, exposure: 0.98 },
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S2, t, info) => {
        const lang = info.lang || 'en';
        const dur = info.dur || 12;
        world = W3.cached(key, build);
        if (lang !== lastLang) {
          lastLang = lang;
          draw(lang);
        }
        // read the leaflet first, then rise and look out over the atrium as the paper falls
        const k = sstep(dur * 0.52, dur, t);
        const c = world.camera;
        c.fov = lerp(30, 42, k);
        c.position.set(lerp(0.02, 0.35, k) + Math.sin(t * 0.2) * 0.004, lerp(0.34, 1.35, k), lerp(0.14, 1.9, k));
        world.camFn = (tt, cam) => cam.lookAt(lerp(0, -1.2, k), lerp(0, -3.2, k), lerp(-0.01, -14, k));
        const cv = world.render(t, S2.pw, S2.ph);
        S2.screen((gg) => gg.drawImage(cv, 0, 0, W, H));
      },
    };
  }

  /* ------------------------------------------------------------------ the treaty on the table (insert shot inside signing scenes) */
  function treatyInsert(scene, film, p, signers) {
    const seed = NF.seedOf(film.id + 'treaty' + JSON.stringify(p.document || ''));
    const key = 'treaty|' + film.id + '|' + seed;
    const pw = 0.21, ph = 0.297, PX = 6200;
    const cw = Math.round(pw * PX), chh = Math.round(ph * PX);
    const cvs = mk(cw, chh), g = cvs.getContext('2d');
    const base = mk(cw, chh), bg = base.getContext('2d');
    const tcv = mk(cw, chh), tg = tcv.getContext('2d');
    let tex = null, lastKey = '', layoutLang = '';
    const sig = signers.slice(0, 3);
    const nameOf = (id, lang) => (NF.charName ? NF.charName(id, lang) : id);
    const surname = (id) => {
      const n = nameOf(id, 'en').replace(/\(.*?\)/g, '').trim().split(/\s+/);
      return n[n.length - 1];
    };
    const slots = sig.map((id, i) => {
      const cols = sig.length;
      const x = cw * (cols === 1 ? 0.62 : cols === 2 ? 0.28 + i * 0.44 : 0.2 + i * 0.3);
      return { id, x, y: chh * 0.84 };
    });
    const drawBase = (lang) => {
      paperGround(bg, cw, chh, seed, { color: '#e4dcc8' });
      // printed title
      const title = loc(p.document, lang) || (lang === 'tr' ? 'ANTLAŞMA' : 'AGREEMENT');
      bg.fillStyle = '#1e1a14';
      bg.textAlign = 'center';
      bg.textBaseline = 'middle';
      let fs = 0.0068 * PX;
      bg.font = `600 ${fs.toFixed(0)}px ${SERIF}`;
      const words = title.toUpperCase().split(' ');
      const lines = [];
      let cur = '';
      for (const w of words) {
        const c = cur ? cur + ' ' + w : w;
        if (bg.measureText(c).width > cw * 0.78 && cur) {
          lines.push(cur);
          cur = w;
        } else cur = c;
      }
      if (cur) lines.push(cur);
      lines.slice(0, 3).forEach((ln, i) => bg.fillText(ln, cw / 2, 0.034 * PX + i * fs * 1.35));
      const y0 = 0.034 * PX + Math.min(3, lines.length) * fs * 1.35 + 0.01 * PX;
      bg.fillRect(cw * 0.42, y0 - 0.005 * PX, cw * 0.16, 2);
      // small print: set in a small serif, far too small to read from the camera, but it reads as type
      const R = W3.rng(seed + 1);
      const LET = 'eeeeeeaaaaiiiioooonnnnrrrrttttssssllhhddccuummffppggwwyybbvkj';
      bg.fillStyle = 'rgba(30,26,20,0.78)';
      bg.textAlign = 'left';
      bg.textBaseline = 'alphabetic';
      const lh = 0.0058 * PX;
      bg.font = `400 ${(0.0032 * PX).toFixed(0)}px ${SERIF}`;
      let y = y0 + 0.008 * PX;
      const yEnd = chh * 0.7;
      let para = 0;
      while (y < yEnd) {
        let x = cw * 0.12 + (para === 0 ? cw * 0.04 : 0);
        const end = cw * 0.88 - (R() < 0.12 ? R() * cw * 0.4 : 0);
        while (x < end) {
          let wd = '';
          const n = 2 + Math.floor(R() * 8);
          for (let q = 0; q < n; q++) wd += LET[Math.floor(R() * LET.length)];
          const ww = bg.measureText(wd).width;
          if (x + ww > end) break;
          bg.fillText(wd, x, y);
          x += ww + bg.measureText(' ').width;
        }
        y += lh;
        para = R() < 0.14 ? 0 : 1;
        if (para === 0) y += lh * 0.6;
      }
      // signature blocks: a rule, the printed name, a place for the seal
      bg.textAlign = 'center';
      bg.font = `400 ${(0.0036 * PX).toFixed(0)}px ${SERIF}`;
      for (const s of slots) {
        bg.fillStyle = 'rgba(30,26,20,0.7)';
        bg.fillRect(s.x - cw * 0.12, s.y, cw * 0.24, 2);
        bg.fillText(nameOf(s.id, lang), s.x, s.y + 0.008 * PX);
      }
    };
    const sigTimes = slots.map((s, i) => [0.18 + i * 0.26, 0.18 + i * 0.26 + 0.2]);
    const drawDoc = (k, lang) => {
      g.globalCompositeOperation = 'source-over';
      g.drawImage(base, 0, 0);
      tg.clearRect(0, 0, cw, chh);
      tg.fillStyle = '#16183a';
      tg.textBaseline = 'alphabetic';
      tg.textAlign = 'left';
      slots.forEach((s, i) => {
        const [a, b] = sigTimes[i];
        const f = clamp((k - a) / (b - a));
        if (f <= 0) return;
        const name = surname(s.id);
        let fs = 0.013 * PX;
        tg.font = `400 ${fs.toFixed(0)}px ${HAND}`;
        const slotW = cw * (slots.length === 3 ? 0.26 : 0.36);
        if (tg.measureText(name).width > slotW) {
          fs *= slotW / tg.measureText(name).width;
          tg.font = `400 ${fs.toFixed(0)}px ${HAND}`;
        }
        const w = tg.measureText(name).width;
        const x0 = s.x - w / 2;
        tg.save();
        tg.translate(s.x, s.y - 0.004 * PX);
        tg.rotate(-0.06 + hh(i * 7 + seed) * 0.08);
        tg.beginPath();
        tg.rect(-w / 2 - 10, -fs * 1.2, (w + 20) * f, fs * 1.8);
        tg.clip();
        tg.fillText(name, -w / 2, 0);
        // the flourish under the name
        if (f > 0.9) {
          tg.strokeStyle = '#16183a';
          tg.lineWidth = 2.2;
          tg.beginPath();
          tg.moveTo(-w / 2, fs * 0.25);
          tg.quadraticCurveTo(0, fs * 0.55, w / 2 + 12, fs * 0.05);
          tg.stroke();
        }
        tg.restore();
        void x0;
      });
      tg.globalCompositeOperation = 'destination-out';
      tg.drawImage(inkNoise(cw, chh, 'ink'), 0, 0);
      tg.globalCompositeOperation = 'source-over';
      g.globalCompositeOperation = 'multiply';
      g.drawImage(tcv, 0, 0);
      g.globalCompositeOperation = 'source-over';
      tex.needsUpdate = true;
    };
    const build = () => {
      T = W3.T();
      const world = new W3.World({ fov: 30, hemi: 0.06 });
      world.camera.near = 0.01;
      world.camera.far = 30;
      world.scene.background = new T.Color('#020202');
      world.scene.fog = new T.FogExp2(new T.Color('#040302'), 0.3);
      world.scene.environment = envMap(W3.renderer());
      world.scene.environmentIntensity = 0.3;
      const add = (m) => (world.scene.add(m), m);
      const M = materials();
      const st = SETTINGS.green;
      room(world, st, { deskW: 2.6, deskD: 1.8 });
      const pad = add(new T.Mesh(new T.PlaneGeometry(0.62, 0.44), surfMat('leather', 0.62 / 0.4, 0.44 / 0.4, { bumpScale: 0.6, mat: { roughness: 0.55 } })));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0.02, 0.0015, 0.0);
      pad.receiveShadow = true;
      tex = new T.CanvasTexture(cvs);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
      const pg = new T.PlaneGeometry(pw, ph, 16, 22);
      const pp = pg.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const u = pp.getX(i) / pw + 0.5, v = pp.getY(i) / ph + 0.5;
        pp.setZ(i, 0.003 * Math.pow(Math.max(0, v - 0.8) / 0.2, 2) + 0.0015 * Math.pow(u, 4));
      }
      pg.computeVertexNormals();
      const paper = add(new T.Mesh(pg, new T.MeshStandardMaterial({ map: tex, roughness: 0.86, side: T.DoubleSide })));
      paper.rotation.x = -Math.PI / 2;
      paper.rotation.z = 0.04;
      paper.position.set(0, 0.0028, 0);
      paper.castShadow = paper.receiveShadow = true;
      // the second sheet under it, slightly askew
      const under = add(new T.Mesh(new T.PlaneGeometry(pw, ph), new T.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.9 })));
      under.rotation.x = -Math.PI / 2;
      under.rotation.z = -0.03;
      under.position.set(0.006, 0.0022, -0.004);
      under.receiveShadow = true;
      add(fountainPen(M, 0.15, 0.1, -0.5));
      add(inkwell(-0.2, -0.13));
      add(bankersLamp(M, -0.26, -0.26, 0.6));
      const mo = motion(st, seed);
      const Lt = lights(world, st, { focus: [0, 0, 0.03], lampPos: [-0.23, 0.27, -0.2], irr: 1.6, angle: 0.8, penumbra: 0.95, hemi: 0.06 }, mo);
      dust(world, Lt, st, mo, { box: [0, 0.2, 0, 0.5, 0.4, 0.4], gain: 0.8 });
      return world;
    };
    let world = null;
    return {
      draw: (S2, t, dur, lang) => {
        world = W3.cached(key, build);
        world.dur = dur;
        if (layoutLang !== lang) {
          layoutLang = lang;
          drawBase(lang);
          lastKey = '';
        }
        const k = clamp(t / Math.max(1, dur));
        const kk = lang + '|' + Math.floor(k * 90);
        if (kk !== lastKey) {
          lastKey = kk;
          drawDoc(k, lang);
        }
        // from the printed title down to the signatures
        const e = sstep(0, 0.75, k);
        const c = world.camera;
        c.fov = 30;
        c.position.set(lerp(0.02, 0.05, e) + Math.sin(t * 0.2) * 0.003, lerp(0.36, 0.25, e), lerp(0.03, 0.22, e));
        world.camFn = (tt, cam) => cam.lookAt(lerp(0, 0.01, e), 0, lerp(-0.1, 0.085, e));
        const cv = world.render(t, S2.pw, S2.ph);
        S2.screen((gg) => gg.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  const flatSigning = K.__flatSigning || K.signing;
  K.__flatSigning = flatSigning;
  K.signing = function (scene, film) {
    const shot = flatSigning(scene, film);
    if (!use3D()) return shot;
    const p = scene.params || {};
    const signers = p.signers || (scene.characters || []).filter((c) => c !== 'narrator' && !/crowd|officer|soldier/.test(c));
    const ins = treatyInsert(scene, film, p, signers.length ? signers : ['x', 'y']);
    const draw2d = shot.draw;
    shot.draw = (S, t, info) => {
      const d = info.dur;
      const a = Math.min(2.6, d * 0.3), b = d * 0.78;
      if (t >= a && t < b) return ins.draw(S, t - a, b - a, info.lang || 'en');
      return draw2d(S, t, info);
    };
    return shot;
  };

  /* conference scenes that end in a signature use the same table insert */
  const SH = NF.shots;
  if (SH && SH.insertSign) {
    const flatInsertSign = SH.__flatInsertSign || SH.insertSign;
    SH.__flatInsertSign = flatInsertSign;
    const TREATY = new Map();
    SH.insertSign = function (S, t, o) {
      if (!use3D()) return flatInsertSign(S, t, o);
      const seg = o.seg || { a: 0, b: 6 };
      const k = (o.doc || '') + '|' + (o.signer || '') + '|' + (o.seed || 0);
      let ins = TREATY.get(k);
      if (!ins) {
        ins = treatyInsert({}, { id: 'ins' + (o.seed || 0) }, { document: o.doc }, [o.signer || 'x']);
        TREATY.set(k, ins);
      }
      return ins.draw(S, t - seg.a, seg.b - seg.a, NF.lang || 'en');
    };
  }
  /* a conference scene's 'reading' insert: the paper on the desk under the lamp, headed with the
     place and date of the meeting (no title is invented for it), the camera moving down the type */
  if (SH && SH.insertPaper) {
    const flatInsertPaper = SH.__flatInsertPaper || SH.insertPaper;
    SH.__flatInsertPaper = flatInsertPaper;
    const PAPERS = new Map();
    SH.insertPaper = function (S, t, o) {
      if (!use3D() || !o || !o.head) return flatInsertPaper(S, t, o);
      const seg = o.seg || { a: 0, b: 6 };
      const k = JSON.stringify(o.head) + '|' + (o.seed || 0);
      let ins = PAPERS.get(k);
      if (!ins) {
        const head = { en: loc(o.head, 'en').replace(/ · /g, ' — '), tr: loc(o.head, 'tr').replace(/ · /g, ' — ') };
        ins = treatyInsert({}, { id: 'paper' + (o.seed || 0) }, { document: head }, []);
        PAPERS.set(k, ins);
      }
      return ins.draw(S, t, seg.b - seg.a, NF.lang || 'en');
    };
  }
  function docs3d(scene, film) {
    const p = scene.params || {};
    const medium = p.medium || 'teletype';
    if (medium === 'leaflet') return leafletScene(scene, film, p);
    if (medium === 'typewriter' || medium === 'teletype') return platenScene(scene, film, medium, p);
    return deskScene(scene, film, medium, p);
  }
  K.telegram = function (scene, film) {
    return use3D() ? docs3d(scene, film) : flat(scene, film);
  };
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.telegram = true;
})();
