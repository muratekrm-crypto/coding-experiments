/* WW2 Chronicle — 3D streets for the 'street' kit: facades with real window openings, cornices and
   roofs; cobbles, pavements, lamps, tram lines; cars, trams and carts; animated crowds; and the
   individual street scenes of the chronicle (funerals, queues, parades, uprisings, celebrations).
   Everything that moves is a pure function of scene time. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatStreet || K.street;
  K.__flatStreet = flat;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady();
  const TAU = Math.PI * 2;
  const hh = (n) => W3.hash(n);
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  let T = null;
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  /* ------------------------------------------------------------------ tileable surface textures (greyscale, tinted per use) */
  const TX = {};
  function surf(name) {
    if (TX[name]) return TX[name];
    const S = name === 'setts' || name === 'brick' ? 1024 : 512;
    const c = mk(S, S), g = c.getContext('2d'), R = W3.rng(name.length * 131 + name.charCodeAt(1) * 7);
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
    const speck = (n, a0, a1, dark = true, s0 = 1, s1 = 3) => {
      for (let i = 0; i < n; i++) {
        const v = dark ? 0 : 255;
        g.fillStyle = `rgba(${v},${v},${v},${a0 + R() * (a1 - a0)})`;
        g.fillRect(R() * S, R() * S, s0 + R() * (s1 - s0), s0 + R() * (s1 - s0));
      }
    };
    let rough = null;
    if (name === 'plaster') {
      // covers 4 m; weathered render with soot streaks
      g.fillStyle = '#c8c8c8';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 60; i++) blob(R() * S, R() * S, 20 + R() * 120, R() < 0.55 ? `rgba(0,0,0,${0.04 + R() * 0.08})` : `rgba(255,255,255,${0.04 + R() * 0.06})`);
      speck(9000, 0.02, 0.1, true, 1, 2.5);
      speck(3000, 0.03, 0.08, false, 1, 2);
      for (let i = 0; i < 16; i++) {
        const x = R() * S, y = R() * S, l = 40 + R() * 200, w = 3 + R() * 18;
        const gr = g.createLinearGradient(0, y, 0, y + l);
        gr.addColorStop(0, `rgba(0,0,0,${0.06 + R() * 0.1})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, w, l);
      }
      for (let i = 0; i < 10; i++) {
        g.strokeStyle = `rgba(0,0,0,${0.12 + R() * 0.15})`;
        g.lineWidth = 0.8;
        let x = R() * S, y = R() * S;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (R() - 0.5) * 30;
          y += R() * 22;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    } else if (name === 'brick') {
      // covers 2 m: 32 courses, 8 bricks per course, stretcher bond
      g.fillStyle = '#b8b4ae';
      g.fillRect(0, 0, S, S);
      const ch = 32, bw = 128;
      for (let r = 0; r < S / ch; r++) {
        const off = (r % 2) * (bw / 2);
        for (let k = -1; k < S / bw + 1; k++) {
          const x = k * bw + off, y = r * ch;
          const v = 110 + R() * 70 - (R() < 0.08 ? 45 : 0);
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x + 3, y + 3, bw - 6, ch - 6);
          for (let q = 0; q < 14; q++) {
            g.fillStyle = `rgba(0,0,0,${R() * 0.12})`;
            g.fillRect(x + 3 + R() * (bw - 10), y + 3 + R() * (ch - 8), 2 + R() * 8, 1 + R() * 3);
          }
        }
      }
      for (let i = 0; i < 40; i++) blob(R() * S, R() * S, 30 + R() * 160, `rgba(0,0,0,${0.05 + R() * 0.1})`);
    } else if (name === 'ashlar') {
      // covers 2 m: rusticated stone blocks 0.5 x 0.25 m
      g.fillStyle = '#c4c2bc';
      g.fillRect(0, 0, S, S);
      const bh = 64, bw = 128;
      for (let r = 0; r < S / bh; r++)
        for (let k = -1; k < S / bw + 1; k++) {
          const x = k * bw + (r % 2) * 64, y = r * bh;
          const v = 175 + R() * 45;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(x + 3, y + bh - 6, bw - 6, 3);
        }
      speck(6000, 0.03, 0.12, true, 1, 2.5);
      for (let i = 0; i < 30; i++) blob(R() * S, R() * S, 20 + R() * 100, `rgba(0,0,0,${0.05 + R() * 0.1})`);
    } else if (name === 'setts') {
      // covers 2 m: granite setts in rows, worn tops, dark joints
      g.fillStyle = '#1a1a1a';
      g.fillRect(0, 0, S, S);
      const rh = 64;
      rough = mk(S, S);
      const rg = rough.getContext('2d');
      rg.fillStyle = '#404040';
      rg.fillRect(0, 0, S, S);
      for (let r = 0; r < S / rh; r++) {
        let x = -R() * 40;
        while (x < S) {
          const w = 44 + R() * 30;
          const y = r * rh;
          const v = 95 + R() * 70;
          for (const ox of [0, S]) {
            const X = x - (x + w > S ? ox : 0);
            const gr = g.createLinearGradient(0, y, 0, y + rh);
            gr.addColorStop(0, `rgb(${v + 30},${v + 30},${v + 28})`);
            gr.addColorStop(0.5, `rgb(${v},${v},${v})`);
            gr.addColorStop(1, `rgb(${v - 35},${v - 35},${v - 35})`);
            g.fillStyle = gr;
            g.beginPath();
            g.roundRect(X + 3, y + 3, w - 6, rh - 6, 9);
            g.fill();
            if (!(x + w > S)) break;
          }
          x += w;
        }
      }
      speck(12000, 0.04, 0.16, true, 1, 2.5);
      speck(3000, 0.03, 0.1, false, 1, 2);
      // wet joints and puddles are glossy (roughness map: dark = smooth)
      rg.drawImage(c, 0, 0);
      rg.globalCompositeOperation = 'difference';
      rg.fillStyle = '#ffffff';
      rg.fillRect(0, 0, S, S);
      rg.globalCompositeOperation = 'source-over';
      const R2 = W3.rng(77);
      for (let i = 0; i < 18; i++) {
        const x = R2() * S, y = R2() * S, r = 40 + R2() * 160;
        for (const ox of [-S, 0, S])
          for (const oy of [-S, 0, S]) {
            const gr = rg.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
            gr.addColorStop(0, 'rgba(0,0,0,0.95)');
            gr.addColorStop(0.7, 'rgba(0,0,0,0.6)');
            gr.addColorStop(1, 'rgba(0,0,0,0)');
            rg.fillStyle = gr;
            rg.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
          }
      }
    } else if (name === 'flags') {
      // covers 2 m: pavement slabs 0.5 m
      g.fillStyle = '#2a2a2a';
      g.fillRect(0, 0, S, S);
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 4; k++) {
          const v = 150 + R() * 40;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(k * 128 + 2, r * 128 + 2, 124, 124);
        }
      speck(7000, 0.03, 0.14, true, 1, 3);
      for (let i = 0; i < 20; i++) blob(R() * S, R() * S, 15 + R() * 60, `rgba(0,0,0,${0.06 + R() * 0.12})`);
    } else if (name === 'asphalt') {
      g.fillStyle = '#5a5a5a';
      g.fillRect(0, 0, S, S);
      speck(30000, 0.05, 0.25, true, 1, 2);
      speck(8000, 0.04, 0.12, false, 1, 2);
      for (let i = 0; i < 30; i++) blob(R() * S, R() * S, 20 + R() * 120, `rgba(0,0,0,${0.06 + R() * 0.1})`);
      for (let i = 0; i < 12; i++) {
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.lineWidth = 1.2;
        let x = R() * S, y = R() * S;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 8; k++) {
          x += (R() - 0.5) * 50;
          y += (R() - 0.5) * 50;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    } else if (name === 'slate') {
      // covers 2 m: rows of slates / tiles
      g.fillStyle = '#505050';
      g.fillRect(0, 0, S, S);
      const rh = 32;
      for (let r = 0; r < S / rh; r++) {
        let x = (r % 2) * 20 - 20;
        while (x < S) {
          const w = 34 + R() * 12;
          const v = 70 + R() * 50;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x + 1, r * rh + 1, w - 2, rh - 1);
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.fillRect(x + 1, r * rh + rh - 5, w - 2, 4);
          x += w;
        }
      }
      for (let i = 0; i < 30; i++) blob(R() * S, R() * S, 20 + R() * 120, `rgba(0,0,0,${0.06 + R() * 0.12})`);
    } else if (name === 'wood') {
      g.fillStyle = '#7a7a7a';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = `rgba(0,0,0,${0.05 + R() * 0.2})`;
        g.lineWidth = 0.6 + R() * 2;
        const y0 = R() * S, k = 1 + Math.floor(R() * 3), ph = R() * TAU;
        g.beginPath();
        for (let x = 0; x <= S; x += 8) g.lineTo(x, y0 + Math.sin((x / S) * TAU * k + ph) * 5);
        g.stroke();
      }
      for (let y = 0; y < S; y += 64) {
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(0, y, S, 2);
      }
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    const bump = new T.CanvasTexture(c);
    bump.colorSpace = T.NoColorSpace;
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    let rmap = null;
    if (rough) {
      rmap = new T.CanvasTexture(rough);
      rmap.colorSpace = T.NoColorSpace;
      rmap.wrapS = rmap.wrapT = T.RepeatWrapping;
    }
    return (TX[name] = { map, bump, rough: rmap });
  }
  function surfMat(name, perM, o = {}) {
    const s = surf(name);
    const clone = (t) => {
      if (!t) return null;
      const c = t.clone();
      c.repeat.set(perM, perM);
      c.needsUpdate = true;
      return c;
    };
    const m = new T.MeshStandardMaterial(Object.assign({ map: clone(s.map), bumpMap: clone(s.bump), bumpScale: o.bump == null ? 1 : o.bump, roughness: 0.9, metalness: 0 }, o.mat || {}));
    if (o.wet && s.rough) {
      m.roughnessMap = clone(s.rough);
      m.roughness = o.wet;
    }
    return m;
  }

  /* reflections for glass and wet stone */
  const ENVS = {};
  function envFor(renderer, kind) {
    if (ENVS[kind]) return ENVS[kind];
    const c = mk(256, 128), g = c.getContext('2d');
    const night = kind === 'night';
    const gr = g.createLinearGradient(0, 0, 0, 128);
    if (night) {
      gr.addColorStop(0, '#04060a');
      gr.addColorStop(0.5, '#0e1420');
      gr.addColorStop(0.52, '#08080a');
      gr.addColorStop(1, '#020202');
    } else {
      gr.addColorStop(0, kind === 'dawn' ? '#4a4a5a' : '#8a929c');
      gr.addColorStop(0.5, kind === 'dawn' ? '#c08060' : '#b8bec4');
      gr.addColorStop(0.52, '#3a3834');
      gr.addColorStop(1, '#1a1816');
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
    // facades opposite: darker bands with window grids
    const R = W3.rng(5);
    for (let i = 0; i < 26; i++) {
      const x = R() * 256, w = 8 + R() * 30, h = 20 + R() * 34;
      g.fillStyle = night ? 'rgba(10,10,12,0.9)' : 'rgba(60,58,54,0.7)';
      g.fillRect(x, 64 - h, w, h);
      if (night)
        for (let k = 0; k < 6; k++) {
          g.fillStyle = `rgba(255,190,110,${R() * 0.6})`;
          g.fillRect(x + R() * w, 64 - R() * h, 2, 2);
        }
    }
    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.colorSpace = T.SRGBColorSpace;
    const pm = new T.PMREMGenerator(renderer);
    ENVS[kind] = pm.fromEquirectangular(tex).texture;
    pm.dispose();
    return ENVS[kind];
  }

  /* ------------------------------------------------------------------ window textures */
  let WINTEX = null;
  function winTextures() {
    if (WINTEX) return WINTEX;
    // dark glass with lace curtains at the sides
    const c = mk(128, 192), g = c.getContext('2d');
    g.fillStyle = '#101214';
    g.fillRect(0, 0, 128, 192);
    const lace = (x0, x1) => {
      const gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(200,196,186,0.55)');
      gr.addColorStop(1, 'rgba(200,196,186,0.1)');
      g.fillStyle = gr;
      g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), 192);
      for (let y = 0; y < 192; y += 6) {
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), 2);
      }
    };
    lace(0, 34);
    lace(128, 94);
    const dark = new T.CanvasTexture(c);
    dark.colorSpace = T.SRGBColorSpace;
    // a lit room behind curtains
    const c2 = mk(128, 192), g2 = c2.getContext('2d');
    const gr = g2.createRadialGradient(64, 70, 5, 64, 90, 120);
    gr.addColorStop(0, '#ffd8a0');
    gr.addColorStop(0.5, '#c0804a');
    gr.addColorStop(1, '#40220e');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 128, 192);
    g2.fillStyle = 'rgba(60,30,10,0.55)';
    g2.fillRect(0, 0, 30, 192);
    g2.fillRect(98, 0, 30, 192);
    g2.fillStyle = 'rgba(30,14,6,0.5)';
    g2.fillRect(20, 150, 90, 42);
    const lit = new T.CanvasTexture(c2);
    lit.colorSpace = T.SRGBColorSpace;
    return (WINTEX = { dark, lit });
  }
  function signTexture(text, o = {}) {
    const c = mk(1024, 128), g = c.getContext('2d');
    g.fillStyle = o.bg || '#141210';
    g.fillRect(0, 0, 1024, 128);
    g.strokeStyle = o.fg || '#c8a860';
    g.lineWidth = 4;
    g.strokeRect(10, 10, 1004, 108);
    g.fillStyle = o.fg || '#c8a860';
    g.font = `${o.weight || 600} ${o.size || 76}px ${o.font || '"Source Serif 4", Georgia, serif'}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let fs = o.size || 76;
    while (g.measureText(text).width > 960 && fs > 30) {
      fs -= 4;
      g.font = `${o.weight || 600} ${fs}px ${o.font || '"Source Serif 4", Georgia, serif'}`;
    }
    g.fillText(text, 512, 68);
    // weathering
    const R = W3.rng(text.length * 7);
    for (let i = 0; i < 600; i++) {
      g.fillStyle = `rgba(0,0,0,${R() * 0.3})`;
      g.fillRect(R() * 1024, R() * 128, 1 + R() * 4, 1 + R() * 2);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  /* ------------------------------------------------------------------ materials shared by a street */
  function materials(o) {
    const M = {};
    M.plaster = surfMat('plaster', 0.25, { bump: 0.6, mat: { vertexColors: true, roughness: 0.92 } });
    M.brick = surfMat('brick', 0.5, { bump: 1.2, mat: { vertexColors: true, roughness: 0.95 } });
    M.ashlar = surfMat('ashlar', 0.5, { bump: 1.2, mat: { vertexColors: true, roughness: 0.9 } });
    M.trim = surfMat('plaster', 0.5, { bump: 0.4, mat: { vertexColors: true, roughness: 0.85 } });
    M.slate = surfMat('slate', 0.5, { bump: 1.2, mat: { vertexColors: true, roughness: 0.75 } });
    M.frame = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    M.iron = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 });
    const wt = winTextures();
    M.glass = new T.MeshStandardMaterial({ map: wt.dark, color: '#8a8e94', roughness: 0.04, metalness: 0.05, envMapIntensity: 1.3 });
    M.lit = new T.MeshBasicMaterial({ map: wt.lit, color: '#ffffff' });
    M.dark = new T.MeshStandardMaterial({ color: '#0c0c0c', roughness: 1 });
    return M;
  }
  function tint(geo, col) {
    const c = new T.Color(col);
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(a, 3));
    return geo;
  }
  const boxG = (w, h, d, x, y, z) => {
    const g = new T.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return g;
  };

  /* ------------------------------------------------------------------ one building (facade toward +z, x along the street) */
  const STYLE = {
    baroque: { sh: 3.6, gh: 4.4, win: [0.44, 0.56], sur: 1, cornice: 1, roof: 'pitch', ped: 1, rust: 1, quoin: 1, balc: 0.3 },
    plaster: { sh: 3.4, gh: 4.0, win: [0.44, 0.56], sur: 1, cornice: 0.7, roof: 'pitch', rust: 1, balc: 0.25 },
    mansard: { sh: 3.4, gh: 4.2, win: [0.46, 0.58], sur: 1, cornice: 0.9, roof: 'mansard', rust: 1, balc: 0.6 },
    stalin: { sh: 3.8, gh: 5.0, win: [0.42, 0.55], sur: 1, cornice: 1.2, roof: 'flat', rust: 1, quoin: 1, pil: 1 },
    tenement: { sh: 3.2, gh: 3.8, win: [0.42, 0.55], sur: 0, cornice: 0.5, roof: 'pitch', rust: 0, balc: 0.35 },
    terrace: { sh: 3.0, gh: 3.3, win: [0.42, 0.6], sur: 0, cornice: 0.35, roof: 'pitch', brick: 1, stucco: 1, chim: 1, sash: 1 },
    canal: { sh: 3.0, gh: 3.6, win: [0.52, 0.62], sur: 0, cornice: 0, roof: 'gable', brick: 1, sash: 1 },
    ottoman: { sh: 3.3, gh: 4.0, win: [0.4, 0.6], sur: 1, cornice: 0.5, roof: 'low', bay: 1, shut: 0.5 },
    commercial: { sh: 3.5, gh: 4.4, win: [0.56, 0.52], sur: 0, cornice: 0.6, roof: 'flat', brick: 1, escape: 0.5 },
  };
  function building(M, o) {
    const S = STYLE[o.style] || STYLE.plaster;
    const R = W3.rng(o.seed || 1);
    const g = new T.Group();
    const w = o.w, D = o.depth || 12, WT = 0.45;
    const sh = o.sh || S.sh, gh = o.gh || S.gh;
    const floors = o.floors;
    let h = gh + floors * sh;
    const bays = o.bays || Math.max(2, Math.round(w / (o.style === 'canal' ? 2.3 : 3.1)));
    const bw = w / bays;
    const ruin = o.ruin || 0;
    const holes = [], wins = [];
    // ---- ground floor
    const shop = o.shop && !ruin;
    if (shop) {
      const dw = 1.25;
      holes.push({ x: 0.45, y: 0.55, w: w - dw - 1.2, h: gh - 1.55, kind: 'shop' });
      holes.push({ x: w - dw - 0.45, y: 0.12, w: dw, h: Math.min(2.8, gh - 0.9), kind: 'door' });
    } else {
      const doorBay = o.doorBay != null ? o.doorBay : Math.floor(bays / 2);
      for (let b = 0; b < bays; b++) {
        if (b === doorBay) {
          const dw = Math.min(1.5, bw * 0.55);
          holes.push({ x: b * bw + (bw - dw) / 2, y: 0.12, w: dw, h: Math.min(3.1, gh - 0.7), kind: 'door', arch: S.ped || o.style === 'stalin' });
        } else {
          const ww = Math.min(bw * S.win[0], 1.3), wh = gh * 0.5;
          holes.push({ x: b * bw + (bw - ww) / 2, y: gh * 0.3, w: ww, h: wh, kind: 'win', floor: 0 });
        }
      }
    }
    // ---- upper floors
    for (let f = 0; f < floors; f++) {
      const y0 = gh + f * sh;
      for (let b = 0; b < bays; b++) {
        const ww = Math.min(bw * S.win[0], o.style === 'commercial' ? 1.8 : 1.35), wh = sh * S.win[1] * (f === 0 && (S.ped || o.style === 'mansard') ? 1.08 : 1);
        holes.push({ x: b * bw + (bw - ww) / 2, y: y0 + (sh - wh) * 0.55, w: ww, h: wh, kind: 'win', floor: f + 1, arch: o.arches && f === floors - 1 });
      }
    }
    // ---- outline (gables, ruins)
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(w, 0);
    let topY = (x) => h;
    if (ruin) {
      const pts = [];
      const n = 7;
      for (let i = 0; i <= n; i++) pts.push([w - (w * i) / n, h * (1 - ruin * 0.75) + R() * h * ruin * 0.75 * (i % 2 ? 1 : 0.5)]);
      pts[0][1] = Math.max(pts[0][1], gh + 1);
      for (const p of pts) shape.lineTo(p[0], p[1]);
      topY = (x) => {
        const k = ((w - x) / w) * n;
        const i = Math.min(n - 1, Math.floor(k));
        return lerp(pts[i][1], pts[i + 1][1], k - i);
      };
    } else if (S.roof === 'gable') {
      const kind = o.gable || ['step', 'neck', 'bell', 'spout'][Math.floor(R() * 4)];
      const gh2 = w * 0.9;
      shape.lineTo(w, h);
      if (kind === 'step') {
        const st = 4;
        for (let i = 1; i <= st; i++) {
          const x = w - (i * w) / (2 * st + 1);
          shape.lineTo(x + (w / (2 * st + 1)) * 0, h + ((i - 1) * gh2) / st);
          shape.lineTo(x, h + (i * gh2) / st);
        }
        shape.lineTo(w / 2 - w / (2 * (2 * st + 1)), h + gh2);
        for (let i = st; i >= 1; i--) {
          const x = (i * w) / (2 * st + 1);
          shape.lineTo(x, h + (i * gh2) / st);
          shape.lineTo(x, h + ((i - 1) * gh2) / st);
        }
      } else if (kind === 'neck') {
        shape.quadraticCurveTo(w * 0.72, h + 0.1, w * 0.72, h + gh2 * 0.45);
        shape.lineTo(w * 0.7, h + gh2 * 0.95);
        shape.quadraticCurveTo(w / 2, h + gh2 * 1.12, w * 0.3, h + gh2 * 0.95);
        shape.lineTo(w * 0.28, h + gh2 * 0.45);
        shape.quadraticCurveTo(w * 0.28, h + 0.1, 0, h);
      } else if (kind === 'bell') {
        shape.bezierCurveTo(w * 0.95, h + gh2 * 0.4, w * 0.62, h + gh2 * 0.5, w * 0.62, h + gh2 * 0.9);
        shape.quadraticCurveTo(w / 2, h + gh2 * 1.05, w * 0.38, h + gh2 * 0.9);
        shape.bezierCurveTo(w * 0.38, h + gh2 * 0.5, w * 0.05, h + gh2 * 0.4, 0, h);
      } else {
        shape.lineTo(w / 2, h + gh2);
        shape.lineTo(0, h);
      }
      // attic windows in the gable
      holes.push({ x: w / 2 - 0.45, y: h + 0.5, w: 0.9, h: 1.3, kind: 'win', floor: floors + 1 });
      if (kind !== 'spout') holes.push({ x: w / 2 - 0.3, y: h + gh2 * 0.62, w: 0.6, h: 0.7, kind: 'win', floor: floors + 2 });
    } else {
      shape.lineTo(w, h);
    }
    if (!ruin) shape.lineTo(0, h);
    shape.closePath();
    const kept = holes.filter((hl) => hl.y + hl.h + 0.35 < topY(hl.x + hl.w / 2) && hl.y + hl.h + 0.35 < topY(hl.x) && hl.y + hl.h + 0.35 < topY(hl.x + hl.w));
    for (const hl of kept) {
      const p = new T.Path();
      p.moveTo(hl.x, hl.y);
      p.lineTo(hl.x + hl.w, hl.y);
      if (hl.arch) {
        p.lineTo(hl.x + hl.w, hl.y + hl.h - hl.w / 2);
        p.absarc(hl.x + hl.w / 2, hl.y + hl.h - hl.w / 2, hl.w / 2, 0, Math.PI, false);
      } else {
        p.lineTo(hl.x + hl.w, hl.y + hl.h);
        p.lineTo(hl.x, hl.y + hl.h);
      }
      p.closePath();
      shape.holes.push(p);
    }
    const wallMat = S.brick ? M.brick : M.plaster;
    const wallGeo = tint(new T.ExtrudeGeometry(shape, { depth: WT, bevelEnabled: false, curveSegments: 10 }), o.tint);
    const wall = new T.Mesh(wallGeo, wallMat);
    wall.castShadow = wall.receiveShadow = true;
    g.add(wall);
    // stucco ground floor on brick terraces / rusticated base
    const trim = [], tcol = [];
    const T1 = o.trimTint || '#d8d2c4', T2 = o.baseTint || '#9a968c';
    const push = (geo, col) => {
      trim.push(geo);
      tcol.push(col);
    };
    if (!ruin || ruin < 0.5) {
      // plinth, interrupted by the doors
      const doors = kept.filter((hl) => hl.kind === 'door').sort((a, b) => a.x - b.x);
      let px = 0;
      for (const d of doors.concat([{ x: w, w: 0 }])) {
        if (d.x - px > 0.05) push(boxG(d.x - px, 0.45, 0.14, (px + d.x) / 2, 0.22, WT + 0.05), T2);
        px = d.x + d.w;
      }
      if (S.cornice && !ruin) {
        const c = S.cornice;
        push(boxG(w + 0.1, 0.2 * c, 0.22 * c, w / 2, h - 0.52 * c, WT + 0.08 * c), T1);
        push(boxG(w + 0.3, 0.16 * c, 0.42 * c, w / 2, h - 0.34 * c, WT + 0.18 * c), T1);
        push(boxG(w + 0.5, 0.22 * c, 0.66 * c, w / 2, h - 0.12 * c, WT + 0.3 * c), T1);
        // dentils
        for (let x = 0.2; x < w; x += 0.34) push(boxG(0.14, 0.12 * c, 0.16 * c, x, h - 0.66 * c, WT + 0.08), T1);
      }
      for (let f = 1; f <= floors; f++) {
        const y = gh + (f - 1) * sh;
        if (y + 0.2 < topY(w / 2)) push(boxG(w, 0.16, 0.12, w / 2, y - 0.02, WT + 0.05), T1);
      }
      if (S.quoin && !ruin)
        for (const x of [0.3, w - 0.3])
          for (let y = gh; y < h - 0.8; y += 0.6) push(boxG(y % 1.2 < 0.6 ? 0.7 : 0.5, 0.52, 0.06, x, y + 0.3, WT + 0.02), T1);
      if (S.pil && !ruin)
        for (let b = 1; b < bays; b++) push(boxG(0.36, floors * sh - 0.6, 0.12, b * bw, gh + (floors * sh) / 2, WT + 0.05), T1);
    }
    // rusticated stone (or painted stucco) ground floor: a thin layer with the same openings
    if ((S.rust || S.stucco) && !(ruin > 0.6)) {
      const bs = new T.Shape();
      bs.moveTo(0, 0.45);
      bs.lineTo(w, 0.45);
      bs.lineTo(w, gh - 0.12);
      bs.lineTo(0, gh - 0.12);
      bs.closePath();
      for (const hl of kept) {
        if (hl.floor > 0 || hl.kind === 'win' && hl.floor == null) continue;
        if (hl.y + hl.h > gh - 0.2) continue;
        const p = new T.Path();
        const y0 = Math.max(hl.y, 0.5);
        p.moveTo(hl.x, y0);
        p.lineTo(hl.x + hl.w, y0);
        if (hl.arch) {
          p.lineTo(hl.x + hl.w, hl.y + hl.h - hl.w / 2);
          p.absarc(hl.x + hl.w / 2, hl.y + hl.h - hl.w / 2, hl.w / 2, 0, Math.PI, false);
        } else {
          p.lineTo(hl.x + hl.w, hl.y + hl.h);
          p.lineTo(hl.x, hl.y + hl.h);
        }
        p.closePath();
        bs.holes.push(p);
      }
      const bgeo = tint(new T.ExtrudeGeometry(bs, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }), S.stucco ? '#d4d0c6' : o.baseTint || '#b0aca2');
      bgeo.translate(0, 0, WT);
      const bm = new T.Mesh(bgeo, M.ashlar);
      bm.castShadow = bm.receiveShadow = true;
      g.add(bm);
    }
    // window trims, sills, lintels, frames; glass placements
    const frames = [], fcol = [];
    const F = o.frameTint || '#d6d0c2';
    for (const hl of kept) {
      const cx = hl.x + hl.w / 2;
      if (hl.kind === 'win') {
        push(boxG(hl.w + 0.26, 0.08, 0.2, cx, hl.y - 0.04, WT + 0.08), T1);
        if (S.sur) {
          push(boxG(0.12, hl.h + 0.1, 0.05, hl.x - 0.06, hl.y + hl.h / 2, WT + 0.02), T1);
          push(boxG(0.12, hl.h + 0.1, 0.05, hl.x + hl.w + 0.06, hl.y + hl.h / 2, WT + 0.02), T1);
        }
        if (!hl.arch) {
          if (S.ped && hl.floor === 1) {
            const tri = new T.Shape();
            tri.moveTo(-hl.w / 2 - 0.3, 0);
            tri.lineTo(hl.w / 2 + 0.3, 0);
            tri.lineTo(0, 0.5);
            tri.closePath();
            const pg = new T.ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: false });
            pg.translate(cx, hl.y + hl.h + 0.2, WT);
            push(pg, T1);
            push(boxG(hl.w + 0.5, 0.12, 0.2, cx, hl.y + hl.h + 0.14, WT + 0.08), T1);
          } else if (S.sur || o.style === 'tenement' || S.sash) push(boxG(hl.w + 0.3, 0.2, 0.1, cx, hl.y + hl.h + 0.12, WT + 0.04), S.sash ? '#cfcac0' : T1);
        }
        // frames, set back in the reveal
        const zf = WT - 0.2;
        const rh = hl.arch ? hl.h - hl.w / 2 : hl.h;
        frames.push(boxG(hl.w, 0.07, 0.08, cx, hl.y + 0.035, zf), boxG(hl.w, 0.07, 0.08, cx, hl.y + rh - 0.035, zf), boxG(0.07, rh, 0.08, hl.x + 0.035, hl.y + rh / 2, zf), boxG(0.07, rh, 0.08, hl.x + hl.w - 0.035, hl.y + rh / 2, zf));
        fcol.push(F, F, F, F);
        if (S.sash) {
          frames.push(boxG(hl.w, 0.06, 0.08, cx, hl.y + rh * 0.5, zf + 0.02), boxG(0.035, rh, 0.06, cx, hl.y + rh / 2, zf), boxG(hl.w, 0.035, 0.06, cx, hl.y + rh * 0.25, zf), boxG(hl.w, 0.035, 0.06, cx, hl.y + rh * 0.75, zf));
          fcol.push(F, F, F, F);
        } else {
          frames.push(boxG(0.06, rh, 0.08, cx, hl.y + rh / 2, zf), boxG(hl.w, 0.06, 0.08, cx, hl.y + rh * 0.72, zf));
          fcol.push(F, F);
        }
        if (S.shut && R() < S.shut) {
          const sc = o.shutTint || '#3a4a3a';
          frames.push(boxG(hl.w * 0.5, hl.h, 0.04, hl.x - hl.w * 0.27, hl.y + hl.h / 2, WT + 0.03), boxG(hl.w * 0.5, hl.h, 0.04, hl.x + hl.w * 1.27, hl.y + hl.h / 2, WT + 0.03));
          fcol.push(sc, sc);
        }
        wins.push({ x: cx, y: hl.y + rh / 2, z: zf - 0.03, w: hl.w - 0.04, h: rh - 0.04, arch: hl.arch ? hl.w / 2 : 0, top: hl.y + rh, floor: hl.floor });
      } else if (hl.kind === 'door') {
        const dz = WT - 0.28;
        const dg = boxG(hl.w, hl.arch ? hl.h - hl.w / 2 : hl.h, 0.08, cx, hl.y + (hl.arch ? hl.h - hl.w / 2 : hl.h) / 2, dz);
        frames.push(dg);
        fcol.push(o.doorTint || '#2a1c12');
        // panels
        for (const dx of [-hl.w / 4, hl.w / 4]) {
          frames.push(boxG(hl.w * 0.36, 0.9, 0.03, cx + dx, hl.y + 0.8, dz + 0.05), boxG(hl.w * 0.36, 1.0, 0.03, cx + dx, hl.y + 2.0, dz + 0.05));
          fcol.push('#1c120c', '#1c120c');
        }
        if (hl.arch) {
          const fan = new T.CircleGeometry(hl.w / 2, 16, 0, Math.PI);
          fan.translate(cx, hl.y + hl.h - hl.w / 2, dz + 0.02);
          frames.push(fan);
          fcol.push('#141210');
        }
        push(boxG(hl.w + 0.5, 0.18, 0.5, cx, 0.09, WT + 0.25), T2);
      } else if (hl.kind === 'shop') {
        const zg = WT - 0.3;
        frames.push(boxG(hl.w, 0.1, 0.1, cx, hl.y + 0.05, zg), boxG(hl.w, 0.1, 0.1, cx, hl.y + hl.h - 0.05, zg));
        fcol.push(o.shopTint || '#1c1a18', o.shopTint || '#1c1a18');
        const nb = Math.max(2, Math.round(hl.w / 1.3));
        for (let i = 0; i <= nb; i++) {
          frames.push(boxG(0.08, hl.h, 0.1, hl.x + (hl.w * i) / nb, hl.y + hl.h / 2, zg));
          fcol.push(o.shopTint || '#1c1a18');
        }
        wins.push({ x: cx, y: hl.y + hl.h / 2, z: zg - 0.03, w: hl.w, h: hl.h - 0.1, shop: true });
        // dark shop interior
        const inn = boxG(hl.w, hl.h, 0.05, cx, hl.y + hl.h / 2, zg - 1.6);
        frames.push(inn);
        fcol.push('#0a0908');
        // fascia sign
        if (o.shop.text) {
          const sg = new T.Mesh(new T.PlaneGeometry(hl.w + 0.4, 0.62), new T.MeshStandardMaterial({ map: signTexture(o.shop.text, o.shop), roughness: 0.55 }));
          sg.position.set(cx, hl.y + hl.h + 0.42, WT + 0.07);
          sg.castShadow = sg.receiveShadow = true;
          g.add(sg);
          push(boxG(hl.w + 0.6, 0.78, 0.08, cx, hl.y + hl.h + 0.42, WT + 0.02), '#1a1816');
        }
        if (o.shop.broken) wins[wins.length - 1].broken = true;
      }
    }
    // balconies
    if (S.balc && !ruin)
      for (let f = 1; f <= floors - 1; f++)
        for (let b = 0; b < bays; b++) {
          if (R() > S.balc * (b === Math.floor(bays / 2) ? 1.6 : 0.6)) continue;
          const y = gh + (f - 1) * sh;
          const cx = b * bw + bw / 2;
          push(boxG(bw * 0.8, 0.14, 0.85, cx, y + 0.05, WT + 0.42), T1);
          frames.push(boxG(bw * 0.8, 0.04, 0.04, cx, y + 1.05, WT + 0.82));
          fcol.push('#141414');
          for (let k = 0; k <= 8; k++) {
            frames.push(boxG(0.025, 0.95, 0.025, cx - bw * 0.4 + (bw * 0.8 * k) / 8, y + 0.6, WT + 0.82));
            fcol.push('#141414');
          }
        }
    // fire escapes (American commercial blocks)
    if (S.escape && R() < S.escape && !ruin && floors > 1) {
      const x0 = w * 0.25, x1 = w * 0.75;
      for (let f = 1; f <= floors; f++) {
        const y = gh + (f - 1) * sh + 0.1;
        frames.push(boxG(x1 - x0, 0.05, 1.0, (x0 + x1) / 2, y, WT + 0.52), boxG(x1 - x0, 0.04, 0.04, (x0 + x1) / 2, y + 0.95, WT + 1.0));
        fcol.push('#121212', '#121212');
        for (let k = 0; k <= 10; k++) {
          frames.push(boxG(0.02, 0.95, 0.02, x0 + ((x1 - x0) * k) / 10, y + 0.48, WT + 1.0));
          fcol.push('#121212');
        }
        if (f < floors) {
          const lad = boxG(0.5, 0.05, Math.hypot(sh, (x1 - x0) * 0.6), 0, 0, 0);
          lad.rotateX(Math.PI / 2 - Math.atan2(sh, (x1 - x0) * 0.6));
          lad.rotateY(Math.PI / 2);
          lad.translate((x0 + x1) / 2, y + sh / 2, WT + 0.75);
          frames.push(lad);
          fcol.push('#121212');
        }
      }
    }
    // ottoman bay window (cumba)
    if (S.bay && !ruin && floors >= 2) {
      const bb = Math.max(0, Math.floor(bays / 2) - 1), bwid = Math.min(w - 0.6, bw * 2 * 0.86), bx = bb * bw + bw - bwid / 2 + bw / 2 - bw / 2;
      const cx = Math.min(w - bwid / 2 - 0.3, Math.max(bwid / 2 + 0.3, bx + bwid / 2));
      const y0 = gh + 0.1, hb = floors * sh - 0.4;
      push(boxG(bwid, hb, 0.9, cx, y0 + hb / 2, WT + 0.45), o.bayTint || o.tint);
      push(boxG(bwid + 0.3, 0.22, 1.2, cx, y0 + hb + 0.11, WT + 0.6), T1);
      for (let f = 0; f < floors; f++) {
        const yy = y0 + f * sh + sh * 0.25, whh = sh * 0.52;
        for (let k = 0; k < 3; k++) wins.push({ x: cx - bwid / 3 + (k * bwid) / 3, y: yy + whh / 2, z: WT + 0.91, w: bwid / 3 - 0.2, h: whh, floor: f + 1 });
        push(boxG(bwid, 0.08, 0.95, cx, yy - 0.06, WT + 0.48), T1);
      }
    }
    if (trim.length) {
      const tm = new T.Mesh(W3.mergeColor(trim, (i) => tcol[i]), M.trim);
      tm.castShadow = tm.receiveShadow = true;
      g.add(tm);
    }
    if (frames.length) {
      const fm = new T.Mesh(W3.mergeColor(frames, (i) => fcol[i]), M.frame);
      fm.castShadow = fm.receiveShadow = true;
      g.add(fm);
    }
    // ---- roof, chimneys and the body of the building behind the facade
    if (!ruin) {
      const roofCol = o.roofTint || '#4a4a4c';
      let roof = null;
      if (S.roof === 'pitch' || S.roof === 'low' || S.roof === 'mansard') {
        const s = new T.Shape();
        const ov = S.roof === 'low' ? 0.9 : 0.35;
        if (S.roof === 'mansard') {
          s.moveTo(-WT - 0.25, h);
          s.lineTo(-WT + 1.0, h + 3.0);
          s.lineTo(D * 0.5, h + 3.8);
          s.lineTo(D - 0.2, h);
        } else {
          const pitch = S.roof === 'low' ? 0.28 : 0.85;
          s.moveTo(-WT - ov, h - ov * pitch);
          s.lineTo(D * 0.5 - WT, h + (D * 0.5) * pitch);
          s.lineTo(D + ov - WT, h - ov * pitch);
        }
        s.closePath();
        const rg = new T.ExtrudeGeometry(s, { depth: w + (S.roof === 'low' ? 1.2 : 0.1), bevelEnabled: false });
        rg.rotateY(Math.PI / 2);
        rg.translate(S.roof === 'low' ? -0.6 : -0.05, 0, 0);
        // shape x = distance behind the facade front; rotateY maps shape x to -z
        roof = new T.Mesh(tint(rg, roofCol), M.slate);
        roof.position.z = WT;
        if (S.roof === 'mansard') {
          // dormers
          const dm = [], dc = [];
          for (let b = 0; b < bays; b++) {
            const cx = b * bw + bw / 2;
            dm.push(boxG(1.1, 1.5, 1.2, cx, h + 1.2, WT - 0.35));
            dc.push(T1);
            const cap = new T.ConeGeometry(0.85, 0.6, 4);
            cap.rotateY(Math.PI / 4);
            cap.scale(1, 1, 0.9);
            cap.translate(cx, h + 2.25, WT - 0.35);
            dm.push(cap);
            dc.push(roofCol);
            wins.push({ x: cx, y: h + 1.15, z: WT + 0.26, w: 0.7, h: 1.0, floor: floors + 1 });
          }
          const dmm = new T.Mesh(W3.mergeColor(dm, (i) => dc[i]), M.trim);
          dmm.castShadow = dmm.receiveShadow = true;
          g.add(dmm);
        }
      } else if (S.roof === 'flat') {
        push(boxG(w, 0.9, 0.3, w / 2, h + 0.45, WT - 0.15), o.tint);
        const pm = new T.Mesh(tint(boxG(w, 0.9, 0.3, w / 2, h + 0.45, WT - 0.15), o.tint), M.plaster);
        pm.castShadow = true;
        g.add(pm);
        const rs = new T.Mesh(tint(boxG(w, 0.2, D, w / 2, h + 0.1, -D / 2), '#2a2a2a'), M.plaster);
        g.add(rs);
        if (o.style === 'stalin') {
          // balustrade
          const bl = [];
          for (let x = 0.3; x < w; x += 0.4) bl.push(boxG(0.12, 0.7, 0.12, x, h + 0.35, WT + 0.2));
          bl.push(boxG(w, 0.14, 0.3, w / 2, h + 0.76, WT + 0.2));
          const bm = new T.Mesh(W3.mergeColor(bl, () => T1), M.trim);
          bm.castShadow = true;
          g.add(bm);
        }
      } else if (S.roof === 'gable') {
        const s = new T.Shape();
        s.moveTo(-0.05, h - 0.1);
        s.lineTo(w / 2, h + w * 0.86);
        s.lineTo(w + 0.05, h - 0.1);
        s.closePath();
        const rg = new T.ExtrudeGeometry(s, { depth: D, bevelEnabled: false });
        rg.translate(0, 0, -D + WT - 0.2);
        roof = new T.Mesh(tint(rg, roofCol), M.slate);
        // hoisting beam
        const hb = new T.Mesh(tint(boxG(0.18, 0.18, 1.1, w / 2, h + w * 0.72, WT + 0.4), '#2a1c10'), M.frame);
        g.add(hb);
      }
      if (roof) {
        roof.castShadow = roof.receiveShadow = true;
        g.add(roof);
      }
      // chimneys
      const nch = S.chim ? 2 + Math.floor(R() * 2) : R() < 0.6 ? 1 : 0;
      const cm = [];
      for (let i = 0; i < nch; i++) {
        const cx = S.chim ? (i + 0.5) * (w / nch) : 1 + R() * (w - 2);
        const cz = -D * (0.3 + R() * 0.3);
        const ch = S.roof === 'flat' ? 1.6 : S.roof === 'low' ? 2.2 : 4.2;
        cm.push(boxG(S.chim ? 1.4 : 0.7, ch, 0.6, cx, h + ch / 2, cz));
        cm.push(boxG(S.chim ? 1.55 : 0.85, 0.15, 0.75, cx, h + ch, cz));
        if (S.chim) for (let k = 0; k < 4; k++) cm.push(new T.CylinderGeometry(0.1, 0.12, 0.45, 8).translate(cx - 0.45 + k * 0.3, h + ch + 0.28, cz));
      }
      if (cm.length) {
        const cmm = new T.Mesh(W3.mergeColor(cm, (i) => (i % 7 >= 2 && S.chim ? '#6a4a3a' : o.chimTint || '#5a4a40')), M.brick);
        cmm.castShadow = cmm.receiveShadow = true;
        g.add(cmm);
      }
      // the body behind the facade
      const body = new T.Mesh(tint(boxG(w, h, D - WT, w / 2, h / 2, -(D - WT) / 2), o.tint), wallMat);
      body.receiveShadow = true;
      body.castShadow = true;
      g.add(body);
    }
    g.userData.windows = wins;
    g.userData.height = h;
    return g;
  }

  /* ------------------------------------------------------------------ a straight street of buildings along -z */
  const CITY = {
    prague: { styles: ['baroque', 'plaster', 'plaster', 'mansard'], tints: ['#c9b48a', '#d8c9a4', '#b8c0a0', '#d0a888', '#c4c0b0', '#b89878'], floors: [3, 5], roof: '#6a3a2e', lang: 'cs', tram: ['#8a1c18', '#d8ccb0'], signs: ['LÉKÁRNA', 'KAVÁRNA', 'PEKAŘSTVÍ', 'TABÁK', 'KNIHKUPECTVÍ', 'HOSTINEC'] },
    london: { styles: ['terrace', 'terrace', 'terrace'], tints: ['#8a6a50', '#7a5a44', '#9a7a5a', '#6a5040'], floors: [2, 3], roof: '#3a3a40', lang: 'en', signs: ['TOBACCONIST', 'GROCER', 'CHEMIST', 'TEA ROOMS', 'BUTCHER', 'NEWSAGENT'] },
    amsterdam: { styles: ['canal'], tints: ['#5a3a2a', '#4a3024', '#6a4a36', '#3e2a20', '#7a5a44'], floors: [3, 4], roof: '#3a3030', lang: 'nl', tram: ['#2a3a5a', '#d8d0bc'], signs: ['BAKKERIJ', 'APOTHEEK', 'SIGAREN', 'CAFÉ'] },
    belgrade: { styles: ['mansard', 'plaster', 'baroque'], tints: ['#d0c4a8', '#c8b090', '#b8b4a8', '#d8c8b0', '#c0a888'], floors: [3, 5], roof: '#4a4a4c', lang: 'sr', tram: ['#6a1c18', '#d8ccb0'], signs: ['АПОТЕКА', 'КАФАНА', 'ПЕКАРА', 'КЊИЖАРА'] },
    moscow: { styles: ['stalin', 'plaster', 'tenement'], tints: ['#c8a870', '#b8a890', '#c09878', '#a8a498', '#c8b890'], floors: [4, 7], roof: '#3a4a3a', lang: 'ru', tram: ['#7a1c18', '#d8ccb0'], signs: ['АПТЕКА', 'ХЛЕБ', 'ГАСТРОНОМ', 'КНИГИ'] },
    istanbul: { styles: ['ottoman', 'ottoman', 'plaster'], tints: ['#d0c8b4', '#b8b0a0', '#c8b8a0', '#a8b0b0', '#d4c0a0'], floors: [3, 5], roof: '#7a4a38', lang: 'tr', tram: ['#8a2a1c', '#d8ccb0'], signs: ['ECZANE', 'KAHVEHANE', 'FIRIN', 'BAKKAL', 'KIRTASİYE'] },
    warsaw: { styles: ['tenement', 'plaster', 'baroque'], tints: ['#a8a090', '#b8a888', '#989488', '#c0b098', '#a09078'], floors: [4, 6], roof: '#4a4040', lang: 'pl', tram: ['#b89a3a', '#d8ccb0'], signs: ['APTEKA', 'PIEKARNIA', 'KAWIARNIA', 'TYTOŃ'] },
    berlin: { styles: ['plaster', 'mansard', 'baroque'], tints: ['#b8b0a0', '#a8a498', '#c0b8a4', '#9a968c', '#b0a890'], floors: [4, 5], roof: '#3a3a3c', lang: 'de', tram: ['#c8a83a', '#e0d8c0'], signs: ['APOTHEKE', 'BÄCKEREI', 'CAFÉ', 'TABAKWAREN', 'BUCHHANDLUNG'] },
    detroit: { styles: ['commercial'], tints: ['#7a4a3a', '#8a5a44', '#6a4034', '#9a6a50', '#8a7a6a'], floors: [2, 4], roof: '#2a2a2a', lang: 'en', signs: ['DRUGS', 'HARDWARE', 'LUNCH ROOM', 'FURNITURE', 'SHOES', 'PAWN BROKER'] },
  };
  function street(world, M, o) {
    const C = CITY[o.city] || CITY.berlin;
    const R = W3.rng(o.seed || 7);
    const add = (m) => (world.scene.add(m), m);
    const width = o.width || 12, walk = o.walk == null ? 3.2 : o.walk;
    const z0 = o.z0 == null ? 16 : o.z0, z1 = o.z1 == null ? -120 : o.z1;
    const all = [];
    const mt = new T.Matrix4();
    for (const side of o.sides || [-1, 1]) {
      let z = z0;
      let i = 0;
      while (z > z1) {
        const style = o.style || C.styles[Math.floor(R() * C.styles.length)];
        const bw = style === 'canal' ? 5.5 + R() * 3 : style === 'terrace' ? 5.5 + R() * 1 : 9 + R() * 9;
        const fl = C.floors[0] + Math.floor(R() * (C.floors[1] - C.floors[0] + 1));
        const gap = o.gapAt && o.gapAt(side, z);
        if (gap) {
          z -= gap;
          continue;
        }
        const ruin = o.ruinAt ? o.ruinAt(side, z, R) : 0;
        const shop = o.shops !== false && R() < (o.shopRate == null ? 0.45 : o.shopRate) && style !== 'canal' ? { text: C.signs[Math.floor(R() * C.signs.length)], bg: R() < 0.5 ? '#141210' : '#d8d0bc', fg: R() < 0.5 ? '#c8a860' : '#1a1410', broken: o.brokenShops && R() < 0.6 } : null;
        const b = building(M, { w: bw, floors: fl, style, seed: (o.seed || 7) * 31 + i * 7 + side * 3, tint: C.tints[Math.floor(R() * C.tints.length)], roofTint: C.roof, shop, ruin, depth: 12, trimTint: style === 'terrace' ? '#d8d2c4' : undefined, frameTint: style === 'canal' || style === 'terrace' ? '#e6e2d8' : R() < 0.5 ? '#d6d0c2' : '#3a2c20', shutTint: ['#3a4a3a', '#5a3a2a', '#44504a'][Math.floor(R() * 3)] });
        const xf = side * (width / 2 + walk);
        if (side < 0) {
          b.rotation.y = Math.PI / 2;
          b.position.set(xf - 0.45, 0, z);
        } else {
          b.rotation.y = -Math.PI / 2;
          b.position.set(xf + 0.45, 0, z - bw);
        }
        add(b);
        all.push(b);
        z -= bw + (o.joint || 0);
        i++;
      }
    }
    // glass: dark (reflective), lit at night, broken
    const dark = [], lit = [], arches = [];
    const litRate = o.lit || 0;
    for (const b of all) {
      b.updateMatrixWorld(true);
      for (const wn of b.userData.windows) {
        if (wn.broken) continue;
        const m = new T.Matrix4().makeTranslation(wn.x, wn.y, wn.z);
        m.premultiply(b.matrixWorld);
        const s = new T.Matrix4().makeScale(wn.w, wn.h, 1);
        const full = m.clone().multiply(s);
        const isLit = !wn.shop && R() < litRate * (wn.floor > 3 ? 0.7 : 1);
        (isLit ? lit : dark).push(full);
        if (wn.arch) {
          const ma = new T.Matrix4().makeTranslation(wn.x, wn.top, wn.z);
          ma.premultiply(b.matrixWorld);
          arches.push(ma.multiply(new T.Matrix4().makeScale(wn.arch * 2, wn.arch * 2, 1)));
        }
      }
    }
    const env = envFor(W3.renderer(), o.night ? 'night' : o.dawn ? 'dawn' : 'day');
    M.glass.envMap = env;
    const inst = (geo, mat, list) => {
      if (!list.length) return null;
      const im = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.receiveShadow = true;
      add(im);
      return im;
    };
    inst(new T.PlaneGeometry(1, 1), M.glass, dark);
    const litMesh = inst(new T.PlaneGeometry(1, 1), M.lit, lit);
    if (litMesh) {
      const c = new T.Color();
      for (let i = 0; i < lit.length; i++) {
        const v = 0.35 + R() * 0.65;
        c.setRGB(v, v * (0.8 + R() * 0.15), v * (0.6 + R() * 0.2));
        litMesh.setColorAt(i, c);
      }
    }
    inst(new T.CircleGeometry(0.5, 16, 0, Math.PI), M.glass, arches);
    // carriageway, pavements and kerbs
    const len = z0 - z1 + 40, zc = (z0 + z1) / 2;
    const road = add(new T.Mesh(new T.PlaneGeometry(width, len), o.asphalt ? surfMat('asphalt', 0.4, { bump: 0.5, mat: { roughness: o.wet ? 0.35 : 0.85 } }) : surfMat('setts', 0.5, { bump: 1.6, wet: o.wet ? 0.55 : 0, mat: { color: o.roadTint || '#b8b4ac', roughness: o.wet ? 0.55 : 0.8, envMapIntensity: o.wet ? 1 : 0.3 } })));
    road.material.map.repeat.set(width / 2, len / 2);
    road.material.bumpMap.repeat.set(width / 2, len / 2);
    if (road.material.roughnessMap) road.material.roughnessMap.repeat.set(width / 2, len / 2);
    road.material.envMap = env;
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, zc);
    road.receiveShadow = true;
    for (const side of [-1, 1]) {
      const pv = add(new T.Mesh(new T.BoxGeometry(walk, 0.16, len), surfMat('flags', 0.5, { bump: 0.8, mat: { color: '#a8a49c', roughness: o.wet ? 0.45 : 0.9 } })));
      pv.material.map.repeat.set(walk / 2, len / 2);
      pv.material.bumpMap.repeat.set(walk / 2, len / 2);
      pv.material.envMap = env;
      pv.position.set(side * (width / 2 + walk / 2), 0.08, zc);
      pv.receiveShadow = true;
      const kerb = add(new T.Mesh(new T.BoxGeometry(0.3, 0.18, len), new T.MeshStandardMaterial({ color: '#8a8880', roughness: o.wet ? 0.4 : 0.85 })));
      kerb.position.set(side * (width / 2 + 0.15), 0.09, zc);
      kerb.receiveShadow = kerb.castShadow = true;
    }
    // tram tracks and overhead wires
    if (o.tram) {
      const rm = new T.MeshStandardMaterial({ color: '#9a9ca0', roughness: 0.25, metalness: 1 });
      for (const tx of o.tram === 'double' ? [-1.6, 1.6] : [0])
        for (const dx of [-0.72, 0.72]) {
          const r = add(new T.Mesh(new T.BoxGeometry(0.07, 0.012, len), rm));
          r.position.set(tx + dx, 0.006, zc);
          r.receiveShadow = true;
        }
      const wm = new T.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.6 });
      for (const tx of o.tram === 'double' ? [-1.6, 1.6] : [0]) {
        const wire = add(new T.Mesh(new T.CylinderGeometry(0.008, 0.008, len, 4), wm));
        wire.rotation.x = Math.PI / 2;
        wire.position.set(tx, 5.9, zc);
      }
      for (let z = z0 - 5; z > z1; z -= 30) {
        const span = add(new T.Mesh(new T.CylinderGeometry(0.006, 0.006, width + 2 * walk, 4), wm));
        span.rotation.z = Math.PI / 2;
        span.position.set(0, 6.0, z);
      }
    }
    // street lamps
    const lamps = [];
    if (o.lamps !== false) {
      const post = [], pc = [];
      const lanterns = [];
      for (const side of [-1, 1])
        for (let z = z0 - 4 + (side > 0 ? 9 : 0); z > z1; z -= o.lampGap || 18) {
          const x = side * (width / 2 + 0.5);
          post.push(new T.CylinderGeometry(0.2, 0.24, 0.7, 10).translate(x, 0.5, z), new T.CylinderGeometry(0.06, 0.09, 3.8, 8).translate(x, 2.6, z), new T.CylinderGeometry(0.12, 0.06, 0.3, 8).translate(x, 4.5, z), new T.ConeGeometry(0.34, 0.35, 8).translate(x, 5.35, z));
          pc.push('#161616', '#161616', '#161616', '#161616');
          lanterns.push([x, 4.95, z]);
          lamps.push({ x, y: 4.95, z });
        }
      const pm = add(new T.Mesh(W3.mergeColor(post, (i) => pc[i]), M.iron));
      pm.castShadow = pm.receiveShadow = true;
      const lg = new T.CylinderGeometry(0.22, 0.17, 0.62, 8);
      const on = !!o.lampsOn;
      const lm = new T.InstancedMesh(lg, on ? new T.MeshBasicMaterial({ color: '#ffd9a0' }) : new T.MeshStandardMaterial({ color: '#2a2c2e', roughness: 0.1, metalness: 0.4 }), lanterns.length);
      lanterns.forEach((p, i) => lm.setMatrixAt(i, new T.Matrix4().makeTranslation(p[0], p[1], p[2])));
      add(lm);
    }
    return { buildings: all, lamps, width, walk, zc, len };
  }

  /* ------------------------------------------------------------------ vehicles and props */
  function car(o = {}) {
    const g = new T.Group();
    const col = o.color || '#1a1c1e';
    const paint = new T.MeshPhysicalMaterial({ color: col, roughness: 0.35, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
    const chrome = new T.MeshStandardMaterial({ color: '#cfd0d2', roughness: 0.2, metalness: 1 });
    const tyre = new T.MeshStandardMaterial({ color: '#0e0e0e', roughness: 0.9 });
    const glass = new T.MeshStandardMaterial({ color: '#0a0c0e', roughness: 0.05, metalness: 0.2 });
    const add = (m) => {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    // body: long bonnet, cabin set back, sweeping wings (x forward)
    add(W3.box(4.3, 0.5, 1.62, paint, 0, 0.62, 0, 0.18));
    add(W3.box(1.55, 0.5, 1.02, paint, 1.25, 1.02, 0, 0.14));
    const grille = add(W3.box(0.06, 0.6, 0.62, chrome, 2.02, 0.95, 0));
    void grille;
    if (o.hearse) {
      // glass-sided rear compartment, so the coffin shows
      add(W3.box(3.0, 0.12, 1.5, paint, -0.9, 2.0, 0, 0.05));
      for (const x of [0.5, -0.9, -2.35]) for (const s of [-1, 1]) add(W3.box(0.1, 1.1, 0.1, paint, x, 1.45, s * 0.7));
      add(W3.box(0.1, 1.1, 1.4, paint, -2.4, 1.45, 0));
      const hg = new T.MeshPhysicalMaterial({ color: '#20262a', roughness: 0.05, transparent: true, opacity: 0.28, side: T.DoubleSide });
      for (const s of [-1, 1]) {
        const pane = new T.Mesh(new T.PlaneGeometry(2.8, 1.0), hg);
        pane.position.set(-0.9, 1.45, s * 0.71);
        g.add(pane);
      }
      add(W3.box(2.9, 0.08, 1.4, new T.MeshStandardMaterial({ color: '#1a1410', roughness: 0.7 }), -0.9, 0.95, 0));
    } else if (!o.open) {
      add(W3.box(2.0, 0.72, 1.5, paint, -0.55, 1.22, 0, 0.3));
      for (const s of [-1, 1]) add(new T.Mesh(new T.PlaneGeometry(1.5, 0.46), glass)).position.set(-0.5, 1.27, s * 0.76);
      g.children[g.children.length - 1].rotation.y = Math.PI;
      const ws = add(new T.Mesh(new T.PlaneGeometry(1.3, 0.5), glass));
      ws.position.set(0.47, 1.28, 0);
      ws.rotation.y = Math.PI / 2;
      ws.rotation.x = 0;
    } else {
      // open tourer: windscreen frame, seats
      const fr = add(W3.box(0.05, 0.45, 1.4, chrome, 0.46, 1.45, 0));
      void fr;
      add(W3.box(0.6, 0.5, 1.4, new T.MeshStandardMaterial({ color: '#1a1410', roughness: 0.7 }), -0.2, 1.05, 0));
      add(W3.box(0.6, 0.5, 1.4, new T.MeshStandardMaterial({ color: '#1a1410', roughness: 0.7 }), -1.3, 1.05, 0));
      add(W3.box(1.6, 0.3, 1.5, new T.MeshStandardMaterial({ color: '#141414', roughness: 0.8 }), -1.9, 1.0, 0, 0.1));
    }
    for (const x of [1.35, -1.3])
      for (const s of [-1, 1]) {
        const wh = add(W3.cyl(0.38, 0.38, 0.22, tyre, 18));
        wh.rotation.x = Math.PI / 2;
        wh.position.set(x, 0.38, s * 0.72);
        const hub = add(W3.cyl(0.16, 0.16, 0.24, chrome, 14));
        hub.rotation.x = Math.PI / 2;
        hub.position.set(x, 0.38, s * 0.72);
        const wing = add(new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.34, 16, 1, true, 0, Math.PI), paint));
        wing.rotation.x = Math.PI / 2;
        wing.rotation.z = Math.PI / 2;
        wing.rotation.y = 0;
        wing.position.set(x, 0.42, s * 0.74);
      }
    for (const s of [-1, 1]) {
      const hl = add(new T.Mesh(new T.SphereGeometry(0.13, 12, 10), o.lights ? new T.MeshBasicMaterial({ color: '#ffe6b0' }) : chrome));
      hl.position.set(2.0, 1.0, s * 0.55);
      add(W3.box(0.1, 0.08, 1.8, chrome, 2.18, 0.45, 0));
      add(W3.box(0.1, 0.08, 1.8, chrome, -2.2, 0.45, 0));
      add(W3.box(1.3, 0.06, 0.18, paint, 0.05, 0.36, s * 0.85));
    }
    g.userData.headlights = [
      [2.1, 1.0, -0.55],
      [2.1, 1.0, 0.55],
    ];
    return g;
  }
  function tram(o = {}) {
    const g = new T.Group();
    const [lo, hi] = o.colors || ['#8a1c18', '#d8ccb0'];
    const burnt = !!o.burnt;
    const A = new T.MeshStandardMaterial({ color: burnt ? '#1a1612' : lo, roughness: burnt ? 1 : 0.45, metalness: burnt ? 0 : 0.2 });
    const B = new T.MeshStandardMaterial({ color: burnt ? '#24201c' : hi, roughness: burnt ? 1 : 0.5 });
    const dk = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.7 });
    const glass = new T.MeshStandardMaterial({ color: '#0c0e10', roughness: 0.05, metalness: 0.2 });
    const add = (m) => {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const L = 10.5;
    add(W3.box(L, 1.1, 2.2, A, 0, 1.15, 0, 0.12));
    // window band: posts between openings
    for (let i = 0; i <= 8; i++) add(W3.box(0.14, 1.0, 2.18, B, -L / 2 + 0.6 + (i * (L - 1.2)) / 8, 2.2, 0));
    add(W3.box(L, 0.28, 2.2, B, 0, 1.78, 0));
    add(W3.box(L, 0.3, 2.2, B, 0, 2.82, 0));
    if (!burnt)
      for (const s of [-1, 1]) {
        const gl = add(new T.Mesh(new T.PlaneGeometry(L - 1.2, 0.95), glass));
        gl.position.set(0, 2.2, s * 1.06);
        if (s < 0) gl.rotation.y = Math.PI;
      }
    const roof = add(W3.box(L + 0.2, 0.3, 2.3, burnt ? dk : B, 0, 3.08, 0, 0.14));
    void roof;
    add(W3.box(L - 1, 0.25, 0.9, dk, 0, 3.35, 0));
    for (const x of [-3.2, 3.2]) add(W3.box(2.2, 0.6, 1.9, dk, x, 0.42, 0));
    if (!burnt) {
      const pole = add(W3.cyl(0.03, 0.03, 4.2, dk, 6));
      pole.position.set(-1.6, 4.4, 0);
      pole.rotation.z = -1.15;
      const hl = add(new T.Mesh(new T.SphereGeometry(0.14, 10, 8), new T.MeshBasicMaterial({ color: o.lights ? '#ffe6b0' : '#555' })));
      hl.position.set(L / 2 + 0.02, 1.35, 0);
      const num = add(new T.Mesh(new T.PlaneGeometry(0.8, 0.4), new T.MeshStandardMaterial({ map: signTexture(o.route || '11', { bg: '#e8e0c8', fg: '#141414', size: 96, font: '"Source Sans 3", Arial, sans-serif', weight: 700 }), roughness: 0.6 })));
      num.position.set(L / 2 + 0.03, 2.9, 0);
      num.rotation.y = Math.PI / 2;
    }
    return g;
  }
  function handcart(o = {}) {
    const g = new T.Group();
    const wd = new T.MeshStandardMaterial({ color: '#4a3a2a', roughness: 0.9 });
    const add = (m) => {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    add(W3.box(1.6, 0.1, 1.0, wd, 0, 0.7, 0));
    for (const s of [-1, 1]) {
      add(W3.box(1.6, 0.3, 0.05, wd, 0, 0.85, s * 0.5));
      const wh = add(W3.cyl(0.55, 0.55, 0.06, wd, 16));
      wh.rotation.x = Math.PI / 2;
      wh.position.set(0, 0.55, s * 0.58);
      add(W3.box(1.4, 0.05, 0.05, wd, 1.4, 0.8, s * 0.35));
    }
    const cols = ['#5a4a3a', '#3a3a44', '#6a5a48', '#44403a', '#2e2a26'];
    for (let i = 0; i < 7; i++) {
      const b = add(new T.Mesh(new T.IcosahedronGeometry(0.28 + hh(i) * 0.12, 1), new T.MeshStandardMaterial({ color: cols[i % 5], roughness: 1, flatShading: true })));
      b.scale.set(1.3, 0.8, 1);
      b.position.set(-0.55 + (i % 4) * 0.36, 0.95 + Math.floor(i / 4) * 0.3, (hh(i * 3) - 0.5) * 0.5);
    }
    return g;
  }
  function flagMesh(kind, w = 1.6, h = 1.0) {
    // stripes / plain colours; returns a plane with a waving vertex shader
    const c = mk(256, 160), g = c.getContext('2d');
    const bands = { it: null, yu: ['#1c3a8a', '#e8e6e0', '#b01c1c'], uk: null, pl: ['#e8e6e0', '#c01c28'], su: ['#b01c1c'], us: null, cz: null, red: ['#8a1818'], tr: ['#c0101c'] }[kind];
    if (kind === 'us') {
      for (let i = 0; i < 13; i++) {
        g.fillStyle = i % 2 ? '#e8e6e0' : '#a8161c';
        g.fillRect(0, (i * 160) / 13, 256, 160 / 13 + 1);
      }
      g.fillStyle = '#1c2a5a';
      g.fillRect(0, 0, 106, 86);
      g.fillStyle = '#e8e6e0';
      for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) g.fillRect(6 + c * 17 + (r % 2) * 8.5, 5 + r * 8.8, 3, 3);
    } else if (kind === 'it') {
      ['#1c6a3a', '#e8e6e0', '#b01c1c'].forEach((col, i) => {
        g.fillStyle = col;
        g.fillRect((i * 256) / 3, 0, 256 / 3 + 1, 160);
      });
      // the Kingdom's flag carried the Savoy shield: a white cross on red, bordered in blue
      const shield = (pad) => {
        g.beginPath();
        g.moveTo(106 + pad, 48 + pad);
        g.lineTo(150 - pad, 48 + pad);
        g.lineTo(150 - pad, 90);
        g.quadraticCurveTo(150 - pad, 112 - pad, 128, 118 - pad * 1.4);
        g.quadraticCurveTo(106 + pad, 112 - pad, 106 + pad, 90);
        g.closePath();
        g.fill();
      };
      g.fillStyle = '#1c3a8a';
      shield(0);
      g.fillStyle = '#b01c1c';
      shield(4);
      g.fillStyle = '#e8e6e0';
      g.fillRect(124, 54, 8, 58);
      g.fillRect(111, 72, 34, 8);
    } else if (kind === 'fr') {
      ['#1c2c6a', '#e8e6e0', '#b01c1c'].forEach((col, i) => {
        g.fillStyle = col;
        g.fillRect((i * 256) / 3, 0, 256 / 3 + 1, 160);
      });
    } else if (kind === 'jp') {
      g.fillStyle = '#e8e6e0';
      g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#b01c1c';
      g.beginPath();
      g.arc(128, 80, 46, 0, TAU);
      g.fill();
    } else if (kind === 'su') {
      g.fillStyle = '#a8141a';
      g.fillRect(0, 0, 256, 160);
      g.strokeStyle = '#e8c050';
      g.fillStyle = '#e8c050';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(46, 52, 16, -0.4, Math.PI * 0.9);
      g.stroke();
      g.save();
      g.translate(40, 50);
      g.rotate(-0.8);
      g.fillRect(-3, -14, 6, 30);
      g.fillRect(-9, -18, 18, 7);
      g.restore();
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 3 : 7, a = (i / 10) * TAU - Math.PI / 2;
        g.lineTo(46 + Math.cos(a) * r, 22 + Math.sin(a) * r);
      }
      g.fill();
    } else if (kind === 'uk') {
      g.fillStyle = '#1c2a6a';
      g.fillRect(0, 0, 256, 160);
      g.strokeStyle = '#e8e6e0';
      g.lineWidth = 34;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(256, 160);
      g.moveTo(256, 0);
      g.lineTo(0, 160);
      g.stroke();
      g.strokeStyle = '#b01c1c';
      g.lineWidth = 12;
      g.stroke();
      g.fillStyle = '#e8e6e0';
      g.fillRect(0, 56, 256, 48);
      g.fillRect(104, 0, 48, 160);
      g.fillStyle = '#b01c1c';
      g.fillRect(0, 66, 256, 28);
      g.fillRect(114, 0, 28, 160);
    } else if (kind === 'tr') {
      g.fillStyle = '#c0101c';
      g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#f0ece4';
      g.beginPath();
      g.arc(96, 80, 40, 0, TAU);
      g.fill();
      g.fillStyle = '#c0101c';
      g.beginPath();
      g.arc(106, 80, 32, 0, TAU);
      g.fill();
      g.fillStyle = '#f0ece4';
      g.save();
      g.translate(150, 80);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 9 : 22, a = (i / 10) * TAU - Math.PI / 2;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.fill();
      g.restore();
    } else {
      const b = bands || ['#8a1818'];
      b.forEach((col, i) => {
        g.fillStyle = col;
        g.fillRect(0, (i * 160) / b.length, 256, 160 / b.length + 1);
      });
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.9, side: T.DoubleSide });
    const geo = new T.PlaneGeometry(w, h, 12, 6);
    geo.translate(w / 2, 0, 0);
    const m = new T.Mesh(geo, mat);
    m.castShadow = true;
    const base = geo.attributes.position.array.slice();
    m.userData.wave = (t, amt = 1) => {
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const x = base[i];
        p[i + 2] = Math.sin(x * 3.2 - t * 4 + base[i + 1]) * 0.09 * (x / w) * amt;
        p[i + 1] = base[i + 1] - (x / w) * 0.1 * amt;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    };
    return m;
  }
  function banner(text, w, o = {}) {
    const c = mk(1024, 180), g = c.getContext('2d');
    g.fillStyle = o.bg || '#e0dccc';
    g.fillRect(0, 0, 1024, 180);
    g.fillStyle = o.fg || '#1a1410';
    let fs = 110;
    g.font = `700 ${fs}px "Source Sans 3", Arial, sans-serif`;
    while (g.measureText(text).width > 980 && fs > 40) {
      fs -= 4;
      g.font = `700 ${fs}px "Source Sans 3", Arial, sans-serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 512, 96);
    const R = W3.rng(text.length);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${R() * 0.12})`;
      g.fillRect(R() * 1024, R() * 180, 2 + R() * 6, 1 + R() * 3);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    const geo = new T.PlaneGeometry(w, w * 0.176, 16, 3);
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex, roughness: 0.9, side: T.DoubleSide }));
    m.castShadow = true;
    const base = geo.attributes.position.array.slice();
    m.userData.wave = (t) => {
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) p[i + 2] = Math.sin(base[i] * 1.3 - t * 2.2) * 0.06 + Math.sin(base[i] * 0.4 + t) * 0.04;
      geo.attributes.position.needsUpdate = true;
    };
    return m;
  }
  function rubble(world, list, o = {}) {
    // list: [{x, z, r, h}] mounds of broken masonry
    const n = list.reduce((a, q) => a + (q.n || 60), 0);
    const geo = new T.DodecahedronGeometry(0.25, 0);
    const im = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), n);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3();
    let k = 0;
    const col = new T.Color();
    list.forEach((mnd, j) => {
      for (let i = 0; i < (mnd.n || 60); i++) {
        const a = hh(j * 91 + i * 1.7) * TAU, rr = Math.sqrt(hh(j * 37 + i * 2.3)) * mnd.r;
        const hgt = (mnd.h || 1.5) * (1 - rr / mnd.r) ** 1.4;
        const sc = 0.5 + hh(i * 3.1 + j) * 1.6;
        e.set(hh(i) * 3, hh(i * 2) * 3, hh(i * 3) * 3);
        q.setFromEuler(e);
        v.set(mnd.x + Math.cos(a) * rr, hgt * hh(i * 5.3 + j) + 0.05, mnd.z + Math.sin(a) * rr);
        s.set(sc * (0.8 + hh(i * 7) * 0.9), sc * 0.55, sc);
        m4.compose(v, q, s);
        im.setMatrixAt(k, m4);
        const t = hh(i * 11 + j);
        col.set(t < 0.28 ? '#8a5a44' : t < 0.55 ? '#a89e94' : t < 0.82 ? '#7a746a' : '#4e4a44');
        if (o.color) col.lerp(new T.Color(o.color), 0.35);
        im.setColorAt(k, col);
        k++;
      }
    });
    im.count = k;
    im.castShadow = im.receiveShadow = true;
    world.scene.add(im);
    return im;
  }
  function bareTree(seed) {
    const parts = [];
    const R = W3.rng(seed);
    const branch = (x, y, z, dir, len, r, depth) => {
      const end = new T.Vector3(x, y, z).addScaledVector(dir, len);
      const c = new T.CylinderGeometry(r * 0.7, r, len, 5);
      c.translate(0, len / 2, 0);
      c.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir));
      c.translate(x, y, z);
      parts.push(c);
      if (depth <= 0 || r < 0.02) return;
      const nb = depth > 2 ? 3 : 2;
      for (let i = 0; i < nb; i++) {
        const d = dir.clone().add(new T.Vector3((R() - 0.5) * 1.3, 0.25 + R() * 0.5, (R() - 0.5) * 1.3)).normalize();
        branch(end.x, end.y, end.z, d, len * (0.62 + R() * 0.2), r * 0.62, depth - 1);
      }
    };
    branch(0, 0, 0, new T.Vector3(0, 1, 0), 3.2, 0.2, 5);
    return W3.mergeColor(parts, () => '#2a2622');
  }

  let LEAF = null;
  function leafTexture() {
    if (LEAF) return LEAF;
    const c = mk(256, 256), g = c.getContext('2d');
    const R = W3.rng(11);
    for (let i = 0; i < 70; i++) {
      const x = 20 + R() * 216, y = 20 + R() * 216, a = R() * TAU, l = 14 + R() * 16;
      const v = 60 + R() * 70;
      g.fillStyle = `rgb(${v * 0.62 | 0},${v | 0},${v * 0.42 | 0})`;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.beginPath();
      g.ellipse(0, 0, l, l * 0.45, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    LEAF = new T.CanvasTexture(c);
    LEAF.colorSpace = T.SRGBColorSpace;
    return LEAF;
  }
  function mergeUV(list) {
    let n = 0;
    const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of flat) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
    let o = 0;
    for (const g of flat) {
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      U.set(g.attributes.uv.array, o * 2);
      o += g.attributes.position.count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(P, 3));
    out.setAttribute('normal', new T.BufferAttribute(N, 3));
    out.setAttribute('uv', new T.BufferAttribute(U, 2));
    return out;
  }
  /* broad-leaved tree: branches plus clusters of leaf cards; instanced over a list of placements */
  function leafyTrees(world, list, seed, o = {}) {
    const R = W3.rng(seed);
    const wood = [], leaves = [], ends = [];
    const branch = (x, y, z, dir, len, r, depth) => {
      const end = new T.Vector3(x, y, z).addScaledVector(dir, len);
      const c = new T.CylinderGeometry(r * 0.7, r, len, 6);
      c.translate(0, len / 2, 0);
      c.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir));
      c.translate(x, y, z);
      wood.push(c);
      if (depth <= 1) for (let k = 0.3; k < 1; k += 0.35) ends.push(new T.Vector3(x, y, z).lerp(end, k));
      if (depth <= 0) {
        ends.push(end);
        return;
      }
      for (let i = 0; i < (depth > 2 ? 3 : 2); i++) {
        const d = dir.clone().add(new T.Vector3((R() - 0.5) * 1.4, 0.2 + R() * 0.5, (R() - 0.5) * 1.4)).normalize();
        branch(end.x, end.y, end.z, d, len * (0.62 + R() * 0.2), r * 0.62, depth - 1);
      }
    };
    branch(0, 0, 0, new T.Vector3(0, 1, 0), 3.4, 0.24, 4);
    for (const e of ends)
      for (let i = 0; i < 7; i++) {
        const q = new T.PlaneGeometry(1.2, 1.2);
        q.rotateX(R() * TAU);
        q.rotateY(R() * TAU);
        q.rotateZ(R() * TAU);
        q.translate(e.x + (R() - 0.5) * 1.6, e.y + (R() - 0.35) * 1.2, e.z + (R() - 0.5) * 1.6);
        leaves.push(q);
      }
    const wg = W3.mergeColor(wood, () => '#3a3026');
    const lg = mergeUV(leaves);
    const lt = leafTexture();
    const wm = new T.InstancedMesh(wg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), list.length);
    const lm = new T.InstancedMesh(lg, new T.MeshStandardMaterial({ map: lt, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.9, color: o.leafTint || '#b8c49a' }), list.length);
    lm.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: lt, alphaTest: 0.45 });
    list.forEach((p, i) => {
      const m = new T.Matrix4().compose(new T.Vector3(p[0], p[1] || 0, p[2]), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), hh(i * 3.3) * TAU), new T.Vector3(p[3] || 1, p[3] || 1, p[3] || 1));
      wm.setMatrixAt(i, m);
      lm.setMatrixAt(i, m);
    });
    wm.castShadow = lm.castShadow = true;
    wm.receiveShadow = lm.receiveShadow = true;
    world.scene.add(wm, lm);
    return { wm, lm };
  }
  function grassMat(rep) {
    if (!TX.grass) {
      const c = mk(1024, 1024), g = c.getContext('2d');
      g.fillStyle = '#4e5c32';
      g.fillRect(0, 0, 1024, 1024);
      const R = W3.rng(3);
      // patches: worn earth, clover, darker tussocks
      for (let i = 0; i < 90; i++) {
        const x = R() * 1024, y = R() * 1024, r = 30 + R() * 140;
        const col = R() < 0.3 ? '96,84,56' : R() < 0.6 ? '38,50,22' : '110,128,70';
        for (const ox of [-1024, 0, 1024])
          for (const oy of [-1024, 0, 1024]) {
            const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
            gr.addColorStop(0, `rgba(${col},${0.25 + R() * 0.2})`);
            gr.addColorStop(1, `rgba(${col},0)`);
            g.fillStyle = gr;
            g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
          }
      }
      for (let i = 0; i < 120000; i++) {
        const v = R();
        g.fillStyle = `rgba(${v < 0.5 ? '30,40,16' : v < 0.85 ? '104,124,66' : '150,150,110'},${0.06 + R() * 0.22})`;
        g.fillRect(R() * 1024, R() * 1024, 1, 2 + R() * 5);
      }
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      TX.grass = t;
    }
    const m = TX.grass.clone();
    m.repeat.set(rep, rep);
    m.needsUpdate = true;
    return new T.MeshStandardMaterial({ map: m, roughness: 1 });
  }

  /* ------------------------------------------------------------------ light and weather */
  function sky(world, o) {
    // o.time: day | overcast | drizzle | dawn | dusk | night | bright ; o.seed
    const night = o.time === 'night';
    const preset = night ? 'night' : o.time === 'dawn' ? 'dawn' : o.time === 'dusk' ? 'dusk' : o.time === 'bright' || o.time === 'day' ? 'day' : o.snow ? 'snow' : 'overcast';
    W3.skyDome(world, preset, Object.assign({ sunDir: o.sunDir || [0.3, 0.2, -1], seed: (o.seed || 1) % 97 }, o.skyCols || (preset === 'overcast' ? { top: '#3e4650', mid: '#5c646e', hor: '#7c848c', cloud: '#4a525c' } : {})));
    world.scene.background = null;
    const fogC = night ? '#0a0d14' : o.time === 'dawn' ? '#8a7466' : o.time === 'bright' ? '#9aa4ae' : o.snow ? '#8a9098' : '#6a7078';
    world.scene.fog = new T.FogExp2(new T.Color(o.fogColor || fogC), o.fog || (night ? 0.012 : 0.009));
    world.hemi.color.set(night ? '#5a6a8a' : o.time === 'dawn' ? '#9a8a90' : '#b8c0cc');
    world.hemi.groundColor.set(night ? '#0a0a0c' : '#3a3632');
    world.hemi.intensity = o.hemi || (night ? 0.16 : o.time === 'bright' ? 0.7 : 1.25);
    const sd = o.sunDir || (o.time === 'dawn' ? [0.1, 0.12, -1] : [0.5, 0.75, 0.35]);
    const sun = world.sun(sd, night ? '#8aa0d0' : o.time === 'dawn' ? '#ffb880' : o.time === 'bright' || o.time === 'day' ? '#fff0dc' : '#dde2e8', night ? 0.25 : o.time === 'bright' ? 3.2 : o.time === 'dawn' ? 2.4 : 1.1, { shadows: true, extent: o.extent || 45, map: 2048, tx: o.tx || 0, tz: o.tz || -20 });
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0004;
    if (o.rain) W3.precip(world, { kind: 'rain', count: o.rain === 'drizzle' ? 1400 : 2600, box: 40 });
    if (o.snow) W3.precip(world, { kind: 'snow', count: 2400, box: 40, wind: 0.6 });
    return sun;
  }
  function lampLights(world, lamps, cam, o = {}) {
    // real lights for the lamps nearest the camera path, glow sprites for all
    const near = lamps.slice().sort((a, b) => Math.hypot(a.x - cam[0], a.z - cam[2]) - Math.hypot(b.x - cam[0], b.z - cam[2])).slice(0, o.count || 6);
    for (const l of near) {
      const p = new T.PointLight(o.color || '#ffc880', o.power || 60, 30, 2);
      p.position.set(l.x, l.y - 0.2, l.z);
      world.scene.add(p);
    }
    W3.particles(world, {
      count: lamps.length,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const l = lamps[i];
        out.x = l.x;
        out.y = l.y;
        out.z = l.z;
        out.w = out.h = 2.2;
        out.r = 1.0 * (o.glow || 0.7);
        out.g = 0.78 * (o.glow || 0.7);
        out.b = 0.5 * (o.glow || 0.7);
        out.a = 1;
      },
    });
  }

  /* ------------------------------------------------------------------ helpers for crowds */
  const COATS = ['#2e2e34', '#3c362e', '#34383e', '#4a4238', '#2a3038', '#4e463c', '#3a383e', '#56504a', '#3a2e28'];
  const SKIN = ['#c49a80', '#b88a6c', '#d2ac96', '#a8795a', '#c8a088'];
  function civVariants(seed, n, o = {}) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = (k) => hh(seed * 17.3 + i * 7.1 + k);
      const woman = o.women == null ? r(1) < 0.4 : r(1) < o.women;
      const coat = (o.coats || COATS)[Math.floor(r(2) * (o.coats || COATS).length)];
      const pal = { tunic: coat, trousers: woman ? coat : COATS[Math.floor(r(3) * COATS.length)], boots: '#0e0e0e', skin: SKIN[Math.floor(r(4) * SKIN.length)], hair: ['#15110d', '#2a1f16', '#4a3a2a', '#6a6660'][Math.floor(r(5) * 4)], dress: woman, coat: !woman && (o.coat == null ? r(6) < 0.7 : o.coat) };
      const hats = woman ? o.womenHats || ['headscarf', 'beret', null, 'headscarf'] : o.menHats || ['fedora', 'fedora', 'flatcap', null];
      const hat = hats[Math.floor(r(7) * hats.length)];
      out.push({ army: 'civ', pal, hat: hat || undefined, hatCol: hat === 'headscarf' ? ['#5a4a44', '#3a3a46', '#6a5a4a', '#48403a'][Math.floor(r(8) * 4)] : hat === 'fedora' ? ['#1c1a18', '#2e2a26', '#3a3632'][Math.floor(r(9) * 3)] : '#242222', pose: o.pose || 'walk', period: o.period, still: o.still, t: o.t != null ? o.t + r(10) * 0.5 : undefined });
    }
    return out;
  }

  /* ------------------------------------------------------------------ the scenes */
  // Each scene returns a world with camFn set; `st` carries grade and post settings.
  function baseWorld(o) {
    T = W3.T();
    const world = new W3.World({ fov: o.fov || 38, hemi: 0.3 });
    world.camera.near = 0.1;
    world.camera.far = 3000;
    return world;
  }
  const SCENES = {};

  /* camera along a path of keys [{t:0..1, p:[x,y,z], l:[x,y,z], fov}] */
  function camPath(world, keys, o = {}) {
    world.camFn = (t, c) => {
      const d = world.dur || 14;
      const u = clamp(t / d);
      let i = 0;
      while (i < keys.length - 2 && u > keys[i + 1].t) i++;
      const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)];
      const k = b.t > a.t ? sstep(a.t, b.t, u) : 0;
      const sw = o.sway == null ? 0.03 : o.sway;
      c.position.set(lerp(a.p[0], b.p[0], k) + Math.sin(t * 0.37) * sw, lerp(a.p[1], b.p[1], k) + Math.sin(t * 0.29) * sw * 0.6, lerp(a.p[2], b.p[2], k));
      if (a.fov || b.fov) {
        c.fov = lerp(a.fov || 38, b.fov || a.fov || 38, k);
        c.updateProjectionMatrix();
      }
      c.lookAt(lerp(a.l[0], b.l[0], k), lerp(a.l[1], b.l[1], k), lerp(a.l[2], b.l[2], k));
      if (o.shake) {
        const s = o.shake(t);
        if (s) c.rotation.z += (hh(Math.floor(t * 30)) - 0.5) * s;
      }
    };
  }
  function crowdOn(world, V, list, o) {
    return W3.walkers(world, V, list, Object.assign({ shadows: true }, o || {}));
  }
  /* people standing along a pavement, facing the street */
  function bystanders(world, seed, o) {
    const V = civVariants(seed, 8, { pose: o.pose || 'stand', still: true, women: o.women == null ? 0.45 : o.women, menHats: o.menHats, womenHats: o.womenHats, t: 0.2 });
    const list = [];
    for (const side of o.sides || [-1, 1])
      for (let z = o.z0; z > o.z1; z -= o.gap || 0.9) {
        if (hh(z * 3.1 + side) < (o.sparse || 0.25)) continue;
        const rows = o.rows || 2;
        for (let r = 0; r < rows; r++) {
          const x = side * (o.x + r * 0.7 + hh(z * 7 + r) * 0.3);
          list.push({ x, z: z + (hh(z * 5 + r * 3) - 0.5) * 0.5, heading: side < 0 ? Math.PI / 2 + (hh(z + r) - 0.5) * 0.8 : -Math.PI / 2 + (hh(z * 2 + r) - 0.5) * 0.8, speed: 0, phase: hh(z * 9 + r), v: Math.floor(hh(z * 11 + r * 5 + side) * V.length), y: o.y || 0.16 });
        }
      }
    return crowdOn(world, V, list);
  }
  const CITY2 = { londonc: { styles: ['baroque', 'stalin', 'mansard'], tints: ['#cfcac0', '#bdb8ae', '#c8c2b4', '#b0aa9e', '#d8d2c6'], floors: [4, 6], roof: '#3a3a3e', lang: 'en', signs: ['TOBACCONIST', 'BOOKSELLER', 'TEA ROOMS', 'CHEMIST', 'BANK', 'OUTFITTERS'] } };
  Object.assign(CITY, CITY2);

  /* Prague, 15 November 1939: Jan Opletal's coffin and the students who follow it. */
  SCENES.funeral = (P) => {
    const world = baseWorld({ fov: 38 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.016, sunDir: [0.45, 0.7, 0.2], rain: 'drizzle', hemi: 1.35 });
    street(world, M, { city: P.city || 'prague', seed: P.seed, width: 13, walk: 3.4, tram: 'double', wet: 0.5, lit: 0, z1: -140 });
    // the hearse at the head of the procession
    const hearse = car({ color: '#0b0b0c', hearse: true });
    world.scene.add(hearse);
    hearse.rotation.y = -Math.PI / 2;
    const coffin = new T.Mesh(new T.BoxGeometry(0.6, 0.45, 2.1), new T.MeshStandardMaterial({ color: '#3a2618', roughness: 0.35 }));
    const flowers = new T.Mesh(new T.IcosahedronGeometry(0.34, 1), new T.MeshStandardMaterial({ color: '#d8d4c8', roughness: 1, flatShading: true }));
    flowers.scale.set(1, 0.45, 2.2);
    world.scene.add(coffin, flowers);
    const V = civVariants(P.seed, 12, { pose: 'mournwalk', women: 0.3, menHats: ['fedora', 'fedora', null, 'flatcap', null], womenHats: ['headscarf', 'beret', null] });
    const list = [];
    for (let r = 0; r < 34; r++)
      for (let c = 0; c < 7; c++) {
        if (hh(r * 13 + c) < 0.1) continue;
        list.push({ x: -4.5 + c * 1.5 + (hh(r * 7 + c * 3) - 0.5) * 0.5, z: -30 - r * 1.3 + (hh(r + c * 5) - 0.5) * 0.4, heading: 0, speed: 0.72, phase: hh(r * 3 + c), v: Math.floor(hh(r * 5 + c * 11) * V.length) });
      }
    crowdOn(world, V, list);
    bystanders(world, P.seed + 3, { x: 7.6, z0: 6, z1: -60, pose: 'stand', sparse: 0.35, rows: 2 });
    world.on((t) => {
      const z = -23 + 0.72 * t;
      hearse.position.set(0, 0, z);
      coffin.position.set(0, 1.25, z - 0.6);
      flowers.position.set(0, 1.5, z - 0.6);
    });
    camPath(world, [
      { t: 0, p: [3.6, 1.62, -6], l: [0, 1.4, -24], fov: 36 },
      { t: 1, p: [6.2, 7.2, 3], l: [-0.6, 0.5, -30], fov: 40 },
    ]);
    return { world };
  };

  /* London, September 1940: the King and Queen walk through a bombed street of terraced houses. */
  SCENES.blitz = (P) => {
    const world = baseWorld({ fov: 38 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.02, fogColor: '#6e6a64', sunDir: [0.5, 0.6, 0.3], hemi: 1.3 });
    const ruinZ = [-8, -26, -30, -44];
    street(world, M, {
      city: 'london',
      seed: P.seed,
      width: 9,
      walk: 2.4,
      shopRate: 0.1,
      z0: 14,
      z1: -80,
      ruinAt: (side, z, R) => (ruinZ.some((q) => Math.abs(q - z) < 4 && (side > 0) === (q !== -26)) ? 0.55 + R() * 0.35 : 0),
      gapAt: (side, z) => (side > 0 && z < -22 && z > -30 ? 7 : 0),
    });
    rubble(world, [
      { x: -6.2, z: -10, r: 4.5, h: 2.2, n: 240 },
      { x: 6.4, z: -28, r: 5, h: 2.6, n: 260 },
      { x: -5.8, z: -46, r: 4, h: 1.8, n: 200 },
      { x: 1.5, z: -18, r: 2.2, h: 0.5, n: 60 },
      { x: -2, z: -36, r: 2.6, h: 0.6, n: 80 },
    ]);
    // residents in small groups on the pavements
    bystanders(world, P.seed + 7, { x: 5, z0: 8, z1: -40, pose: 'stand', sparse: 0.55, rows: 1, women: 0.55, menHats: ['flatcap', 'fedora', null], womenHats: ['headscarf', null, 'beret'] });
    const king = { tunic: '#1c2236', trousers: '#1c2236', boots: '#0e0e0e', skin: '#d2ac96', hair: '#3a2a1e', helmet: 'kepi', helmetCol: '#141828' };
    const queen = { tunic: '#b4b0bc', trousers: '#b4b0bc', boots: '#2a2a2a', skin: '#e0bca6', hair: '#3a2a1e', dress: true, helmet: 'beret', helmetCol: '#a8a4b0' };
    const warden = { tunic: '#2a2e34', trousers: '#2a2e34', boots: '#0e0e0e', skin: '#c49a80', helmet: 'uk', helmetCol: '#2a2c2e' };
    W3.people(world, 'civ', 'walk', [{ x: -0.5, z: -20, heading: 0, speed: 0.42, phase: 0.1 }], { pal: king, rifle: false, pack: false });
    W3.people(world, 'civ', 'walk', [{ x: 0.35, z: -19.6, heading: 0, speed: 0.42, phase: 0.55 }], { pal: queen, rifle: false, pack: false });
    W3.people(world, 'civ', 'walk', [{ x: 1.3, z: -21.5, heading: 0, speed: 0.42, phase: 0.3 }, { x: -1.6, z: -22, heading: 0, speed: 0.42, phase: 0.8 }], { pal: warden, rifle: false, pack: false });
    // dust hanging in the air
    W3.particles(world, {
      count: 60,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        out.x = (hh(i) - 0.5) * 22;
        out.y = 1 + hh(i * 3) * 6 + Math.sin(t * 0.2 + i) * 0.3;
        out.z = -6 - hh(i * 5) * 50;
        out.w = out.h = 6 + hh(i * 7) * 6;
        out.r = out.g = 0.5;
        out.b = 0.46;
        out.a = 0.08;
        out.rot = i + t * 0.02;
      },
    });
    camPath(world, [
      { t: 0, p: [1.6, 1.6, -4], l: [-0.2, 1.5, -20], fov: 34 },
      { t: 1, p: [2.2, 1.9, 0.5], l: [0, 1.4, -14], fov: 36 },
    ]);
    return { world };
  };

  /* Amsterdam, 25 February 1941: the strike. Empty tram lines in the rain, dock workers by the canal. */
  SCENES.canal = (P) => {
    const world = baseWorld({ fov: 38 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.02, rain: 'rain', sunDir: [0.4, 0.6, 0.3], hemi: 1.25 });
    const S = street(world, M, { city: 'amsterdam', style: 'canal', seed: P.seed, width: 18, walk: 7, shops: false, wet: 0.35, z1: -110 });
    // replace the carriageway with the canal: water between brick quay walls
    const water = new T.Mesh(new T.PlaneGeometry(17.2, 200, 1, 1), new T.MeshStandardMaterial({ color: '#0c1012', roughness: 0.06, metalness: 0.1, envMap: envFor(W3.renderer(), 'day'), envMapIntensity: 1.1 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -1.4, -40);
    world.scene.add(water);
    const qm = surfMat('brick', 0.5, { bump: 1, mat: { color: '#5a3a2a', roughness: 0.9 } });
    for (const s of [-1, 1]) {
      const q = new T.Mesh(new T.BoxGeometry(0.6, 1.6, 200), qm);
      q.position.set(s * 8.9, -0.62, -40);
      q.receiveShadow = true;
      world.scene.add(q);
    }
    // hide the road plane under the water (the canal is where the road was)
    world.scene.traverse((m) => {
      if (m.isMesh && m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width === 18) m.visible = false;
    });
    // tram rails glistening on the near quay
    const rm = new T.MeshStandardMaterial({ color: '#b8bcc0', roughness: 0.15, metalness: 1 });
    for (const dx of [-0.72, 0.72]) {
      const r = new T.Mesh(new T.BoxGeometry(0.07, 0.012, 200), rm);
      r.position.set(-12.5 + dx, 0.17, -40);
      world.scene.add(r);
    }
    // bare elms along the water
    const tg = bareTree(P.seed);
    const trees = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 16);
    let k = 0;
    for (const s of [-1, 1])
      for (let z = 4; z > -110 && k < 16; z -= 14) {
        trees.setMatrixAt(k++, new T.Matrix4().compose(new T.Vector3(s * 9.8, 0.16, z + (s > 0 ? 7 : 0)), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), hh(z) * 6), new T.Vector3(1.4, 1.5, 1.4)));
      }
    trees.count = k;
    trees.castShadow = true;
    world.scene.add(trees);
    // a humpbacked bridge across the canal
    const br = new T.Shape();
    br.moveTo(-9.2, 0);
    br.lineTo(9.2, 0);
    br.lineTo(9.2, -1.4);
    br.lineTo(4.5, -1.4);
    br.quadraticCurveTo(0, 1.2, -4.5, -1.4);
    br.lineTo(-9.2, -1.4);
    br.closePath();
    const bg = new T.ExtrudeGeometry(br, { depth: 7, bevelEnabled: false });
    const bridge = new T.Mesh(tint(bg, '#5a3a2c'), M.brick);
    bridge.position.set(0, 0.5, -52);
    bridge.castShadow = bridge.receiveShadow = true;
    world.scene.add(bridge);
    // knots of dock workers standing silently
    const V = civVariants(P.seed + 1, 6, { pose: 'stand', still: true, women: 0.1, menHats: ['flatcap', 'flatcap', 'fedora', null], coats: ['#2a2c30', '#34302a', '#23262a', '#3a3632'] });
    const list = [];
    [
      [-11.5, -8],
      [-12.8, -17],
      [-11, -30],
      [-13.2, -42],
      [11.6, -12],
      [12.4, -26],
    ].forEach(([gx, gz], gi) => {
      for (let i = 0; i < 5 + (gi % 3); i++) {
        const a = (i / 6) * TAU + gi;
        list.push({ x: gx + Math.cos(a) * 0.9, z: gz + Math.sin(a) * 0.9, heading: Math.atan2(gx - (gx + Math.cos(a)), gz - (gz + Math.sin(a))) + (hh(i + gi) - 0.5), speed: 0, v: (i + gi) % 6, y: 0.16, phase: hh(i * 3 + gi) });
      }
    });
    crowdOn(world, V, list);
    // a leaflet passes from hand to hand
    const pal = V[0].pal;
    W3.people(world, 'civ', 'handshake', [{ x: -10.6, z: -3.2, heading: Math.PI / 2 + 0.3, speed: 0, y: 0.16 }], { pal: Object.assign({}, pal, { helmet: 'flatcap', helmetCol: '#222' }), rifle: false, pack: false });
    W3.people(world, 'civ', 'handshake', [{ x: -9.9, z: -3.0, heading: -Math.PI / 2 - 0.2, speed: 0, y: 0.16 }], { pal: Object.assign({}, V[2].pal, { helmet: 'flatcap', helmetCol: '#1a1a1a' }), rifle: false, pack: false });
    camPath(world, [
      { t: 0, p: [-13.2, 1.8, 6], l: [-4.5, 0.2, -30], fov: 40 },
      { t: 1, p: [-12.4, 2.3, 1], l: [-3, 0.0, -36], fov: 38 },
    ]);
    return { world };
  };

  /* Belgrade, 27 March 1941: at dawn the crowds flood the boulevards with flags. */
  SCENES.belgrade = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'dawn', seed: P.seed, fog: 0.012, sunDir: [0.15, 0.1, -1], tz: -30 });
    street(world, M, { city: 'belgrade', seed: P.seed, width: 18, walk: 5, tram: 'double', dawn: true, z1: -150, lit: 0.05 });
    const V = civVariants(P.seed, 12, { pose: 'walk', women: 0.35, menHats: ['fedora', 'fedora', 'flatcap', null], womenHats: ['headscarf', 'beret', null] });
    const CH = civVariants(P.seed + 9, 6, { pose: 'cheer', period: 0.9, women: 0.35 });
    const list = [], cheer = [];
    for (let i = 0; i < 420; i++) {
      const x = (hh(i * 1.3) - 0.5) * 26, z = -18 - hh(i * 2.7) * 110;
      list.push({ x, z, heading: (hh(i * 5) - 0.5) * 0.3, speed: 0.9 + hh(i * 7) * 0.35, phase: hh(i * 9), v: i % V.length });
    }
    for (let i = 0; i < 110; i++) cheer.push({ x: (hh(i * 3.3) < 0.5 ? -1 : 1) * (9.6 + hh(i * 4.4) * 3.5), z: -4 - hh(i * 5.5) * 70, heading: hh(i * 3.3) < 0.5 ? Math.PI / 2 : -Math.PI / 2, phase: hh(i * 6.6), v: i % CH.length, y: 0.16 });
    crowdOn(world, V, list);
    crowdOn(world, CH, cheer);
    // flags and banners carried in the crowd (they move with it)
    const carried = [];
    const ban = [
      [lang(P, 'БОЉЕ РАТ НЕГО ПАКТ'), -4, -30],
      [lang(P, 'БОЉЕ ГРОБ НЕГО РОБ'), 5, -52],
      [lang(P, 'БОЉЕ РАТ НЕГО ПАКТ'), -2, -80],
    ];
    const poleM = new T.MeshStandardMaterial({ color: '#2a2016', roughness: 0.8 });
    for (const [txt, x, z] of ban) {
      const b = banner(txt, 6.5, { bg: '#ddd6c4', fg: '#1a1410' });
      const g = new T.Group();
      b.position.set(0, 3.3, 0);
      g.add(b);
      for (const s of [-1, 1]) {
        const pole = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 3.6, 6), poleM);
        pole.position.set(s * 3.25, 1.8, 0);
        g.add(pole);
      }
      world.scene.add(g);
      carried.push({ g, b, x, z, sp: 1.05 });
    }
    for (let i = 0; i < 14; i++) {
      const f = flagMesh('yu', 1.5, 1.0);
      const g = new T.Group();
      f.position.set(0, 3.4, 0);
      g.add(f);
      const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 3.9, 6), poleM);
      pole.position.set(0, 1.95, 0);
      g.add(pole);
      world.scene.add(g);
      carried.push({ g, b: f, x: (hh(i * 17) - 0.5) * 22, z: -20 - hh(i * 19) * 100, sp: 0.95 + hh(i) * 0.3, flag: true });
    }
    // flags from balconies and windows
    for (let i = 0; i < 16; i++) {
      const f = flagMesh('yu', 2.2, 1.4);
      const side = i % 2 ? 1 : -1;
      f.position.set(side * 13.8, 8 + (i % 3) * 3.4, -8 - i * 7);
      f.rotation.y = side < 0 ? 0 : Math.PI;
      f.rotation.z = -0.5;
      world.scene.add(f);
      carried.push({ g: null, b: f, fixed: true });
    }
    world.on((t) => {
      for (const c of carried) {
        if (c.g) c.g.position.set(c.x, 0, c.z + c.sp * t);
        c.b.userData.wave(t + (c.x || 0), c.flag || c.fixed ? 1 : 0.6);
      }
    });
    camPath(world, [
      { t: 0, p: [-3, 8.5, 10], l: [0, 2, -40], fov: 40 },
      { t: 1, p: [-1.5, 6.5, 2], l: [1, 1.8, -34], fov: 38 },
    ]);
    return { world };
  };
  const lang = (P, s) => s;

  /* Moscow, 16 October 1941: panic and flight. Night, wet snow, ash from burning files. */
  SCENES.station = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'night', seed: P.seed, fog: 0.016, fogColor: '#1c1a20', snow: true, sunDir: [-0.3, 0.5, 0.4], hemi: 0.6, skyCols: { top: '#06070c', mid: '#16141c', hor: '#4a2a1a', cloud: '#221c1c', glow: '#c05020', glowDir: [0.1, 0.02, -1] } });
    const S = street(world, M, { city: 'moscow', seed: P.seed, width: 20, walk: 4.5, tram: 'double', night: true, wet: 0.45, lit: 0.015, z1: -100, lamps: true, lampsOn: false, roadTint: '#9a9ca0' });
    void S;
    // the station at the end of the street, its entrance dimly lit
    const st = new T.Group();
    const stone = new T.MeshStandardMaterial({ color: '#8a8478', roughness: 0.9 });
    st.add(W3.box(60, 16, 12, stone, 0, 8, 0));
    st.add(W3.box(14, 34, 12, stone, 0, 17, 1));
    st.add(W3.box(10, 8, 10, stone, 0, 38, 1));
    const spire = new T.Mesh(new T.ConeGeometry(4.5, 12, 8), new T.MeshStandardMaterial({ color: '#3a4a3a', roughness: 0.6 }));
    spire.position.set(0, 48, 1);
    st.add(spire);
    const door = new T.Mesh(new T.PlaneGeometry(8, 6), new T.MeshBasicMaterial({ color: '#7a5a34' }));
    door.position.set(0, 3.5, 6.05);
    st.add(door);
    st.position.set(0, 0, -112);
    st.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(st);
    const glow = new T.PointLight('#ffb070', 400, 60, 2);
    glow.position.set(0, 4, -104);
    world.scene.add(glow);
    // a closed metro entrance with its letter M
    const pav = new T.Group();
    pav.add(W3.box(5, 3.4, 3.2, new T.MeshStandardMaterial({ color: '#6a6660', roughness: 0.9 }), 0, 1.7, 0));
    pav.add(W3.box(5.4, 0.3, 3.6, new T.MeshStandardMaterial({ color: '#4a4640', roughness: 0.8 }), 0, 3.55, 0));
    const mSign = new T.Mesh(new T.PlaneGeometry(1.2, 1.2), new T.MeshStandardMaterial({ map: signTexture('M', { bg: '#1a1a1a', fg: '#b01c1c', size: 110, font: '"Source Sans 3", Arial, sans-serif', weight: 700 }), roughness: 0.6 }));
    mSign.position.set(0, 4.4, 1.6);
    pav.add(mSign);
    const grille = new T.Mesh(new T.PlaneGeometry(3, 2.4), new T.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.6 }));
    grille.position.set(0, 1.3, 1.61);
    pav.add(grille);
    pav.position.set(-12.5, 0.16, -14);
    pav.rotation.y = Math.PI / 2;
    world.scene.add(pav);
    // the crowd pressing toward the station with bundles and suitcases
    const V = civVariants(P.seed, 10, { pose: 'suitcase', women: 0.5, menHats: ['ushanka', 'flatcap', 'fedora', 'ushanka'], womenHats: ['headscarf', 'headscarf', 'ushanka'] });
    const V2 = civVariants(P.seed + 4, 6, { pose: 'carry', women: 0.5, menHats: ['ushanka', 'flatcap'], womenHats: ['headscarf'] });
    const list = [], list2 = [];
    for (let i = 0; i < 300; i++) list.push({ x: (hh(i * 1.1) - 0.5) * 17, z: 6 - hh(i * 2.3) * 95, heading: Math.PI + (hh(i * 3.7) - 0.5) * 0.25, speed: 0.75 + hh(i * 5.1) * 0.3, phase: hh(i * 7.3), v: i % V.length });
    for (let i = 0; i < 120; i++) list2.push({ x: (hh(i * 9.1) - 0.5) * 18, z: 4 - hh(i * 8.3) * 90, heading: Math.PI + (hh(i * 6.7) - 0.5) * 0.2, speed: 0.7 + hh(i * 4.1) * 0.2, phase: hh(i * 3.9), v: i % V2.length });
    crowdOn(world, V, list);
    crowdOn(world, V2, list2);
    // lorries and cars jammed in the road, masked headlamps
    const jam = [];
    for (let i = 0; i < 6; i++) {
      const tr = i % 3 === 0 ? W3.truck() : car({ color: ['#1a1c1a', '#2a2a26', '#161616'][i % 3], lights: true });
      tr.rotation.y = Math.PI / 2;
      tr.position.set(i % 2 ? 4.2 : -3.8, 0, -12 - i * 11);
      tr.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      world.scene.add(tr);
      jam.push(tr);
    }
    for (let i = 0; i < 3; i++) {
      const hc = handcart();
      hc.position.set(-6 + i * 5, 0, -6 - i * 9);
      hc.rotation.y = Math.PI / 2 + 0.2;
      world.scene.add(hc);
    }
    // papers burning in a courtyard: firelight and ash on the wind
    W3.fires(world, [
      { x: 13, y: 0.4, z: -9, size: 1.4, inten: 1 },
      { x: -13.5, y: 0.4, z: -34, size: 1.2, inten: 1 },
      { x: 12.8, y: 0.4, z: -52, size: 1.7, inten: 1 },
    ], { per: 10, power: 55, lights: 3 });
    // masked headlamps of the jammed vehicles
    for (const tr of jam.slice(0, 4)) {
      const L = new T.SpotLight('#ffd8a0', 160, 40, 0.45, 0.8, 2);
      L.position.set(tr.position.x, 1.1, tr.position.z + 2.2);
      L.target.position.set(tr.position.x, 0, tr.position.z + 20);
      world.scene.add(L, L.target);
    }
    W3.particles(world, {
      count: 260,
      tex: 'spark',
      order: 16,
      fn: (i, t, out) => {
        const life = 7 + hh(i) * 5;
        const ph = ((t + hh(i * 3) * life) % life) / life;
        out.x = 13 - ph * 30 + Math.sin(t * 1.3 + i) * 1.5;
        out.y = 0.5 + ph * 9 + Math.sin(t * 2 + i) * 0.5;
        out.z = -9 - hh(i * 5) * 30 + ph * 8;
        out.w = out.h = 0.06 + hh(i * 7) * 0.08;
        const ember = hh(i * 11) < 0.12 && ph < 0.4;
        out.r = ember ? 2 : 0.06;
        out.g = ember ? 0.7 : 0.055;
        out.b = ember ? 0.2 : 0.05;
        out.a = 0.9 * (1 - ph);
        out.rot = t * 3 + i;
      },
    });
    camPath(world, [
      { t: 0, p: [2.2, 1.8, 4], l: [0, 2.0, -45], fov: 42 },
      { t: 1, p: [1.4, 2.0, -2], l: [0, 2.4, -55], fov: 40 },
    ]);
    return { world };
  };

  /* Prague-Libeň, 27 May 1942: a tram at the hairpin bend; an open car slows; a man steps into the road. */
  SCENES.bend = (P) => {
    const world = baseWorld({ fov: 34 });
    const M = materials({});
    sky(world, { time: 'bright', seed: P.seed, fog: 0.011, fogColor: '#a8b0b4', sunDir: [0.6, 0.55, 0.3], tz: -10, extent: 50 });
    const hill = new T.Mesh(new T.PlaneGeometry(400, 160, 40, 16), grassMat(40));
    const hp = hill.geometry.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const v = hp.getY(i);
      hp.setZ(i, Math.max(0, (v + 20) * 0.22) + Math.sin(hp.getX(i) * 0.05) * 1.5);
    }
    hill.geometry.computeVertexNormals();
    hill.rotation.x = -Math.PI / 2;
    hill.position.set(0, -0.05, -150);
    hill.receiveShadow = true;
    world.scene.add(hill);
    // the road curves round a steep bend: a spline strip with setts, kerbs and tram rails
    const pts = [new T.Vector3(-60, 0, -30), new T.Vector3(-20, 0, -14), new T.Vector3(-4, 0, -6), new T.Vector3(6, 0, -12), new T.Vector3(10, 0, -30), new T.Vector3(16, 0, -70)];
    const curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
    const N = 160;
    const strip = (hw, off, mat, y = 0) => {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
        const nx = -tg.z, nz = tg.x;
        const l = Math.hypot(nx, nz) || 1;
        for (const s of [-1, 1]) {
          pos.push(p.x + ((nx / l) * (off + s * hw)), p.y + y + 0.005, p.z + ((nz / l) * (off + s * hw)));
          uv.push((s + 1) * hw * 0.5, u * curve.getLength() * 0.5);
        }
        if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new T.Mesh(g, mat);
      m.receiveShadow = true;
      world.scene.add(m);
      return m;
    };
    const road = surfMat('setts', 1, { bump: 1.4, mat: { color: '#bab6ae', roughness: 0.8 } });
    strip(6, 0, road);
    strip(1.6, 7.6, surfMat('flags', 1, { mat: { color: '#b0aca4' } }), 0.14);
    strip(1.6, -7.6, surfMat('flags', 1, { mat: { color: '#b0aca4' } }), 0.14);
    const rm = new T.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.2, metalness: 1 });
    for (const off of [-2.3, -0.86, 0.86, 2.3]) strip(0.035, off, rm, 0.006);
    // grass slopes and villas behind the bend, trees in leaf
    const ground = new T.Mesh(new T.PlaneGeometry(300, 300), grassMat(60));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -40);
    ground.receiveShadow = true;
    world.scene.add(ground);
    const vil = [
      [-24, -34, 0.4],
      [2, -34, -0.2],
      [26, -18, -1.2],
      [-36, 4, 0.8],
    ];
    vil.forEach(([x, z, r], i) => {
      const b = building(M, { w: 11, floors: 2, style: i % 2 ? 'mansard' : 'plaster', seed: P.seed + i * 13, tint: ['#d8ccb0', '#c8b898', '#d0c4b4', '#e0d4bc'][i], roofTint: '#6a3a2e', depth: 10 });
      b.position.set(x, 0, z);
      b.rotation.y = r;
      world.scene.add(b);
    });
    const treePos = [];
    const Rt = W3.rng(P.seed + 4);
    for (let i = 0; i < 400 && treePos.length < 70; i++) {
      const x = -90 + Rt() * 180, z = -150 + Rt() * 170;
      const u = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((q) => curve.getPointAt(q));
      if (u.some((p) => Math.hypot(p.x - x, p.z - z) < 12)) continue;
      if (Math.hypot(x + 7, z - 12) < 14) continue;
      treePos.push([x, z < -80 ? Math.max(0, (-(z + 80) - 20 + 20) * 0.22) : 0, z, 1.1 + Rt() * 0.7]);
    }
    // a low garden wall along the inside of the bend
    const wallPts = [];
    for (let u = 0.3; u <= 0.72; u += 0.006) {
      const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
      wallPts.push([p.x + tg.z * 10.2, p.z - tg.x * 10.2, Math.atan2(tg.x, tg.z)]);
    }
    const wall = new T.InstancedMesh(new T.BoxGeometry(0.5, 1.1, 0.7), new T.MeshStandardMaterial({ color: '#a8a296', roughness: 0.95 }), wallPts.length);
    wallPts.forEach(([x, z, a], i) => wall.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, 0.55, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), new T.Vector3(1, 1, 1))));
    wall.castShadow = wall.receiveShadow = true;
    world.scene.add(wall);
    leafyTrees(world, treePos, P.seed, { leafTint: '#a8b88a' });
    // tram poles along the outside of the bend carrying the overhead wire
    const poleM = new T.MeshStandardMaterial({ color: '#2a2c2a', roughness: 0.6, metalness: 0.4 });
    const polePts = [];
    for (let u = 0.02; u <= 0.98; u += 0.07) {
      const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
      // on the outside of the bend (the garden wall is on the inside)
      polePts.push({ x: p.x - tg.z * 8.6, z: p.z + tg.x * 8.6, wx: p.x, wz: p.z, a: Math.atan2(tg.x, tg.z) });
    }
    const poleG = new T.CylinderGeometry(0.1, 0.14, 7.2, 8);
    poleG.translate(0, 3.6, 0);
    const poles = new T.InstancedMesh(poleG, poleM, polePts.length);
    polePts.forEach((q, i) => poles.setMatrixAt(i, new T.Matrix4().makeTranslation(q.x, 0, q.z)));
    poles.castShadow = true;
    world.scene.add(poles);
    const wireM = new T.MeshBasicMaterial({ color: '#1a1a1a' });
    const span = (a, b, y, r) => {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const w = new T.Mesh(new T.CylinderGeometry(r, r, len, 4), wireM);
      w.position.set((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2);
      w.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize());
      world.scene.add(w);
    };
    for (let i = 0; i < polePts.length; i++) {
      const q = polePts[i];
      span([q.x, 0, q.z], [q.wx, 0, q.wz], 6.4, 0.012); // cross-span to the contact wire
      if (i) span([polePts[i - 1].wx, 0, polePts[i - 1].wz], [q.wx, 0, q.wz], 6.0, 0.008);
    }
    // people waiting at the tram stop on the outside of the bend
    const stopP = curve.getPointAt(0.34), stopT = curve.getTangentAt(0.34);
    const SV = civVariants(P.seed + 5, 6, { pose: 'stand', still: true, women: 0.5, menHats: ['fedora', 'flatcap'], womenHats: ['headscarf', 'beret', null], t: 0.2 });
    const stopL = [];
    for (let i = 0; i < 6; i++) stopL.push({ x: stopP.x - stopT.z * 7.8 + stopT.x * (i - 2.5) * 0.9, y: 0.14, z: stopP.z + stopT.x * 7.8 + stopT.z * (i - 2.5) * 0.9, heading: Math.atan2(stopT.z, -stopT.x) + (hh(i) - 0.5) * 0.6, speed: 0, v: i % SV.length });
    crowdOn(world, SV, stopL);
    // the tram passes through the bend
    const tr = tram({ colors: ['#8a1c18', '#d8ccb0'], route: '3' });
    tr.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(tr);
    // the open car slows into the bend
    const mc = car({ color: '#1e2a22', open: true });
    world.scene.add(mc);
    const seat = { tunic: '#2a2c2a', trousers: '#2a2c2a', boots: '#111', skin: '#d2ac96', helmet: 'kepi', helmetCol: '#1e2020' };
    const occ = W3.people(world, 'civ', 'sit', [{ x: 0, z: 0, speed: 0 }, { x: 0, z: 0, speed: 0 }], { pal: seat, rifle: false, pack: false });
    // the man in the raincoat
    const coat = { tunic: '#6a6250', trousers: '#3a3632', boots: '#141414', skin: '#c49a80', coat: true, hair: '#2a1f16' };
    const man = W3.people(world, 'civ', 'walk', [{ x: 0, z: 0, speed: 0 }], { pal: coat, rifle: false, pack: false })[0];
    const up = new T.Vector3(0, 1, 0);
    world.on((t) => {
      const d = world.dur || 14;
      // tram: comes down through the bend early in the shot
      const ut = clamp(0.98 - (t / d) * 1.1);
      const pt = curve.getPointAt(ut), tt = curve.getTangentAt(ut);
      tr.position.set(pt.x + -tt.z * 2.3, pt.y, pt.z + tt.x * 2.3);
      tr.rotation.y = Math.atan2(-tt.z, tt.x) + Math.PI;
      // car: fast, then braking hard into the bend
      const k = clamp(t / (d * 0.8));
      const uc = lerp(0.04, 0.47, 1 - Math.pow(1 - k, 2.2));
      const pc = curve.getPointAt(uc), tc = curve.getTangentAt(uc);
      mc.position.set(pc.x - tc.z * -1.8, pc.y, pc.z + tc.x * -1.8);
      mc.rotation.y = Math.atan2(-tc.z, tc.x);
      const fw = new T.Vector3(tc.x, 0, tc.z).normalize();
      const side = new T.Vector3().crossVectors(up, fw);
      occ[0].holder.position.copy(mc.position).addScaledVector(fw, -0.2).addScaledVector(side, 0.35);
      occ[1].holder.position.copy(mc.position).addScaledVector(fw, -1.25).addScaledVector(side, -0.35);
      for (const o of occ) {
        o.holder.position.y = pc.y + 0.62;
        o.holder.rotation.y = mc.rotation.y + Math.PI / 2;
      }
      // the man steps off the pavement into the road and stands
      const sm = sstep(d * 0.55, d * 0.75, t);
      const pm = curve.getPointAt(0.5), tm = curve.getTangentAt(0.5);
      const nx = -tm.z, nz = tm.x;
      man.holder.position.set(pm.x + nx * lerp(9, 4.5, sm), 0.14 * (1 - sm), pm.z + nz * lerp(9, 4.5, sm));
      man.holder.rotation.y = Math.atan2(-nx, -nz);
      man.pose = sm > 0 && sm < 1 ? 'walk' : sm >= 1 ? 'stand' : 'stand';
    });
    camPath(world, [
      { t: 0, p: [-13, 1.5, 7], l: [2, 1.6, -12], fov: 40 },
      { t: 1, p: [-10, 1.35, 4.5], l: [3, 1.4, -11], fov: 34 },
    ]);
    return { world };
  };

  /* London, December 1942: a queue in the drizzle for the Beveridge Report. */
  SCENES.queue = (P) => {
    const world = baseWorld({ fov: 36 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.018, rain: 'drizzle', sunDir: [0.4, 0.6, 0.35], hemi: 1.3 });
    street(world, M, { city: 'londonc', seed: P.seed, width: 12, walk: 4, wet: 0.45, z0: 30, z1: -110, shopRate: 0.35 });
    // the government bookshop, with its fascia, next to the camera
    const shop = building(M, { w: 16, floors: 4, style: 'baroque', seed: P.seed + 3, tint: '#cfcac0', roofTint: '#3a3a3e', shop: { text: 'H.M. STATIONERY OFFICE', bg: '#161412', fg: '#d0b070' }, depth: 12 });
    shop.rotation.y = Math.PI / 2;
    shop.position.set(-10.42, 0, -6);
    world.scene.add(shop);
    // the queue along the pavement, some under umbrellas
    const V = civVariants(P.seed, 10, { pose: 'stand', still: true, women: 0.45, menHats: ['fedora', 'fedora', 'flatcap', 'fedora'], womenHats: ['beret', 'headscarf', 'beret'], t: 0.1 });
    const U = civVariants(P.seed + 2, 6, { pose: 'umbrella', still: true, women: 0.5, menHats: ['fedora'], womenHats: ['beret', null], t: 0.1 });
    const q = [], qu = [], umbs = [];
    for (let i = 0; i < 80; i++) {
      const z = -9 - i * 0.78, x = -8.2 + Math.sin(i * 0.7) * 0.18 + (i % 2) * 0.55;
      const um = hh(i * 3.3) < 0.28;
      (um ? qu : q).push({ x, z, y: 0.16, heading: Math.PI + (hh(i) - 0.5) * 0.4, speed: 0, phase: hh(i * 5), v: i % (um ? U.length : V.length) });
      if (um) umbs.push([x + 0.25, z - 0.1]);
    }
    crowdOn(world, V, q);
    crowdOn(world, U, qu);
    const umG = new T.SphereGeometry(0.62, 12, 6, 0, TAU, 0, Math.PI * 0.32);
    const um = new T.InstancedMesh(umG, new T.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.35, side: T.DoubleSide }), umbs.length);
    umbs.forEach(([x, z], i) => um.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 2.05, z)));
    um.castShadow = true;
    world.scene.add(um);
    // people leaving with the report
    const Lv = civVariants(P.seed + 5, 4, { pose: 'walk', women: 0.4 });
    crowdOn(world, Lv, [0, 1, 2, 3, 4].map((i) => ({ x: -9.6 + (i % 2) * 0.8, z: -6.5 + i * 0.01, y: 0.16, heading: 0.05, speed: 1.1, phase: i * 0.3, v: i % 4, fn: (t, out) => {
      const tt = (t + i * 3.1) % 16;
      out.z = -6.5 + tt * 1.1;
      out.x = -9.6 + (i % 2) * 0.8;
      out.y = 0.16;
      out.heading = 0.05;
    } })));
    camPath(world, [
      { t: 0, p: [-3.5, 1.7, 10], l: [-8, 1.6, -12], fov: 36 },
      { t: 1, p: [-4.2, 2.0, 3], l: [-8.5, 1.5, -22], fov: 34 },
    ]);
    return { world };
  };

  /* Istanbul, December 1942: lists of the capital tax pinned to the wall of a tax office. */
  SCENES.lists = (P) => {
    const world = baseWorld({ fov: 36 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.016, sunDir: [0.3, 0.6, 0.4], hemi: 1.25 });
    street(world, M, { city: 'istanbul', seed: P.seed, width: 9, walk: 2.6, tram: 'single', z0: 20, z1: -90, shopRate: 0.4 });
    // the tax office, its sign and the board of lists
    const off = building(M, { w: 15, floors: 3, style: 'plaster', seed: P.seed + 11, tint: '#c8c0ae', roofTint: '#7a4a38', shop: { text: 'MALİYE ŞUBESİ', bg: '#1a1a1a', fg: '#d8d0bc' }, depth: 12 });
    off.rotation.y = Math.PI / 2;
    off.position.set(-7.55, 0, -4);
    world.scene.add(off);
    const lc = mk(1024, 512), g = lc.getContext('2d');
    g.fillStyle = '#2a2622';
    g.fillRect(0, 0, 1024, 512);
    const R = W3.rng(P.seed);
    for (let s = 0; s < 14; s++) {
      const x = 14 + (s % 7) * 144, y = 12 + Math.floor(s / 7) * 250;
      g.save();
      g.translate(x + 64, y + 115);
      g.rotate((R() - 0.5) * 0.04);
      g.fillStyle = '#d8d2c0';
      g.fillRect(-64, -115, 128, 230);
      g.fillStyle = 'rgba(30,24,18,0.75)';
      g.fillRect(-50, -104, 100, 5);
      for (let l = 0; l < 30; l++) {
        const w1 = 40 + R() * 30;
        g.fillRect(-54, -90 + l * 6.6, w1, 1.6);
        g.fillRect(40 - R() * 10, -90 + l * 6.6, 12 + R() * 8, 1.6);
      }
      g.restore();
    }
    const lt = new T.CanvasTexture(lc);
    lt.colorSpace = T.SRGBColorSpace;
    const board = new T.Mesh(new T.PlaneGeometry(6, 3), new T.MeshStandardMaterial({ map: lt, roughness: 0.9 }));
    board.rotation.y = Math.PI / 2;
    board.position.set(-6.95, 2.4, -14);
    world.scene.add(board);
    // men in overcoats crowding round the lists
    const V = civVariants(P.seed, 10, { pose: 'lookup', still: true, women: 0.08, menHats: ['fedora', 'fedora', 'fedora', 'flatcap'], coat: true, t: 0.3 });
    const list = [];
    for (let i = 0; i < 46; i++) {
      const r = Math.floor(i / 9), c = i % 9;
      list.push({ x: -6.2 + r * 0.6 + hh(i) * 0.2, z: -10.2 - c * 0.46 + (hh(i * 3) - 0.5) * 0.3, y: 0.16, heading: -Math.PI / 2 + (hh(i * 5) - 0.5) * 0.5, speed: 0, phase: hh(i * 7), v: i % V.length });
    }
    crowdOn(world, V, list);
    const man = { tunic: '#34302a', trousers: '#2a2622', boots: '#101010', skin: '#c8a088', coat: true, helmet: 'fedora', helmetCol: '#24201c' };
    W3.people(world, 'civ', 'stand', [{ x: -3.4, z: -8.5, heading: -2.4, speed: 0, y: 0 }], { pal: man, rifle: false, pack: false });
    camPath(world, [
      { t: 0, p: [0.8, 2.0, -1], l: [-6.6, 2.0, -14], fov: 38 },
      { t: 1, p: [-0.4, 2.1, -4], l: [-6.8, 2.2, -14], fov: 34 },
    ]);
    return { world };
  };

  /* Warsaw ghetto, 19 April 1943, dawn: a German column enters, is met with fire from the windows and falls back. */
  SCENES.ghetto = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'dawn', seed: P.seed, fog: 0.018, sunDir: [-0.2, 0.18, -1], tz: -30, skyCols: { top: '#1c2230', mid: '#4a4452', hor: '#9a6a52', cloud: '#3a3440' } });
    street(world, M, { city: 'warsaw', style: 'tenement', seed: P.seed, width: 8, walk: 2.2, shops: true, shopRate: 0.3, dawn: true, z0: 10, z1: -110, lamps: true });
    const d0 = () => world.dur || 14;
    const V = [{ army: 'de', pose: 'march', hat: 'de', hatCol: '#3e4238', rifle: true }];
    const R2 = [{ army: 'de', pose: 'run', hat: 'de', hatCol: '#3e4238', rifle: true }];
    const col = [];
    for (let r = 0; r < 12; r++) for (let c = 0; c < 3; c++) col.push({ r, c });
    const posOf = (q, t, out) => {
      const d = d0();
      const tStop = d * 0.42, tBack = d * 0.52;
      const zA = -66 + q.r * 1.3;
      let z;
      if (t < tStop) z = zA + 1.35 * t;
      else if (t < tBack) z = zA + 1.35 * tStop;
      else z = zA + 1.35 * tStop - 3.4 * (t - tBack);
      out.x = -1.6 + q.c * 1.6;
      out.z = z;
      out.heading = t < tBack ? 0 : Math.PI;
      out.moving = t < tStop || t >= tBack ? 1 : 0;
    };
    crowdOn(world, V, col.map((q) => ({ x: 0, z: 0, fn: (t, out) => (posOf(q, t, out), (out.hide = t >= d0() * 0.52)) })));
    crowdOn(world, R2, col.map((q) => ({ x: 0, z: 0, fn: (t, out) => (posOf(q, t, out), (out.hide = t < d0() * 0.52)) })));
    // muzzle flashes from windows and rooftops
    const flashes = [];
    for (let i = 0; i < 40; i++) flashes.push({ x: (hh(i) < 0.5 ? -1 : 1) * 6.4, y: 5 + hh(i * 3) * 13, z: -34 - hh(i * 5) * 30, t: 0.4 + hh(i * 7) * 0.15 });
    W3.particles(world, {
      count: flashes.length,
      tex: 'glow',
      additive: true,
      order: 15,
      fn: (i, t, out) => {
        const f = flashes[i];
        const d = d0();
        const tt = f.t * d;
        const rep = (t - tt) % 1.3;
        const on = t > tt && t < tt + d * 0.14 && rep < 0.06;
        out.x = f.x;
        out.y = f.y;
        out.z = f.z;
        out.w = out.h = on ? 2.4 : 0.01;
        out.r = 3;
        out.g = 2;
        out.b = 1;
        out.a = on ? 1 : 0;
      },
    });
    // later: smoke rises over the district
    lateSmoke(world, [
      { x: -14, y: 14, z: -60, size: 8, rise: 60, dark: 0.04, alpha: 0.85, life: 16 },
      { x: 12, y: 12, z: -85, size: 9, rise: 70, dark: 0.035, alpha: 0.85, life: 18 },
      { x: -4, y: 16, z: -110, size: 12, rise: 80, dark: 0.03, alpha: 0.8, life: 20 },
      { x: 7, y: 10, z: -52, size: 6, rise: 50, dark: 0.04, lit: 0.4, alpha: 0.8, life: 12 },
    ], 0.62, { per: 22, wind: 2 });
    camPath(world, [
      { t: 0, p: [2.6, 11, -16], l: [-0.5, 0, -52], fov: 40 },
      { t: 0.55, p: [2.8, 10.5, -19], l: [0, 0.5, -48], fov: 38 },
      { t: 1, p: [3.0, 11.5, -21], l: [0, 12, -80], fov: 44 },
    ]);
    return { world };
  };

  /* smoke that only begins at a given moment (fraction of the scene) */
  function lateSmoke(world, cols, from, o = {}) {
    const per = o.per || 22;
    W3.particles(world, {
      count: cols.length * per,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const c = cols[Math.floor(i / per)];
        const d = world.dur || 14;
        const t0 = d * from + hh(Math.floor(i / per) * 3.3) * d * 0.1;
        const life = c.life || 14;
        const age = t - t0 - hh(i * 3.3) * life;
        if (age < 0) {
          out.a = 0;
          return;
        }
        const ph = (age % life) / life;
        out.x = c.x + (hh(i * 2.1) - 0.5) * c.size * 0.5 + (o.wind || 2) * ph * life * 0.3;
        out.y = c.y + ph * c.rise;
        out.z = c.z + (hh(i * 4.2) - 0.5) * c.size * 0.5;
        out.w = out.h = c.size * (0.5 + ph * 2.2);
        const dk = c.dark == null ? 0.05 : c.dark;
        out.r = out.g = dk + (c.lit || 0) * Math.max(0, 1 - ph * 3);
        out.b = dk * 1.1;
        if (c.lit) {
          out.r = dk + 0.9 * c.lit * Math.max(0, 1 - ph * 3);
          out.g = dk + 0.35 * c.lit * Math.max(0, 1 - ph * 3);
        }
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.3)) * (c.alpha || 0.8) * Math.min(1, age / 2);
        out.rot = hh(i * 8.8) * TAU + ph * 0.6;
      },
    });
  }

  /* Detroit, 21 June 1943: overturned cars, broken windows; army trucks roll in and the crowd scatters. */
  SCENES.riot = (P) => {
    const world = baseWorld({ fov: 38 });
    const M = materials({});
    sky(world, { time: 'night', seed: P.seed, fog: 0.014, fogColor: '#10121a', sunDir: [-0.3, 0.6, 0.3], hemi: 0.22 });
    const S = street(world, M, { city: 'detroit', style: 'commercial', seed: P.seed, width: 14, walk: 3.6, asphalt: true, night: true, lampsOn: true, lit: 0.18, brokenShops: true, shopRate: 0.7, z0: 16, z1: -110, lampGap: 22 });
    lampLights(world, S.lamps, [0, 2, 0], { count: 8, power: 70, glow: 0.8 });
    // overturned and burnt-out cars, glass and debris
    const cars = [
      [-3.5, -10, 1.45, '#2a2a2c', true],
      [4.2, -24, -1.4, '#141414', false],
      [-2, -38, 0.3, '#3a3228', false],
    ];
    for (const [x, z, roll, c, side] of cars) {
      const cm = car({ color: c });
      cm.rotation.set(side ? Math.PI / 2 : 0, 0.4 + roll, side ? 0 : 0);
      if (side) cm.rotation.set(0, 0.4, Math.PI / 2);
      cm.position.set(x, side ? 0.85 : 0, z);
      cm.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      world.scene.add(cm);
    }
    const shards = new T.InstancedMesh(new T.PlaneGeometry(0.12, 0.08), new T.MeshStandardMaterial({ color: '#8a9aa0', roughness: 0.05, metalness: 0.5, side: T.DoubleSide }), 400);
    for (let i = 0; i < 400; i++) {
      const s = hh(i) < 0.5 ? -1 : 1;
      shards.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(s * (7.2 + hh(i * 3) * 3.4), 0.17, -hh(i * 5) * 80), new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2 + (hh(i * 7) - 0.5) * 0.2, 0, hh(i * 9) * 6)), new T.Vector3(1, 1, 1)));
    }
    world.scene.add(shards);
    // army trucks rolling in with their lights on
    const trucks = [];
    for (let i = 0; i < 3; i++) {
      const tk = W3.truck();
      tk.rotation.y = Math.PI / 2;
      tk.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      world.scene.add(tk);
      const L = new T.SpotLight('#ffe8c0', 900, 80, 0.5, 0.6, 2);
      world.scene.add(L);
      world.scene.add(L.target);
      trucks.push({ tk, L, z0: -95 - i * 12, x: i % 2 ? 2.2 : -2 });
    }
    world.on((t) => {
      for (const q of trucks) {
        const z = q.z0 + 4.2 * t;
        q.tk.position.set(q.x, 0, z);
        q.L.position.set(q.x, 1.4, z + 3.2);
        q.L.target.position.set(q.x, 0, z + 30);
      }
    });
    // the crowd scatters toward the camera and into side streets
    const V = civVariants(P.seed, 10, { pose: 'run', women: 0.2, menHats: ['fedora', null, 'flatcap', null], coat: false });
    const list = [];
    for (let i = 0; i < 90; i++) list.push({ x: (hh(i * 1.7) - 0.5) * 14, z: -20 - hh(i * 2.9) * 40, heading: (hh(i * 3.3) - 0.5) * 1.2, speed: 2.4 + hh(i * 4.4) * 1.4, phase: hh(i * 5.5), v: i % V.length });
    crowdOn(world, V, list);
    camPath(world, [
      { t: 0, p: [2.5, 1.7, 8], l: [0, 1.8, -40], fov: 40 },
      { t: 1, p: [3.2, 2.1, 5], l: [0, 1.5, -40], fov: 38 },
    ]);
    return { world };
  };

  /* Warsaw, August 1944: barricades of paving stones, insurgents running between them, a courier in a doorway. */
  SCENES.barricade = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'day', seed: P.seed, fog: 0.013, fogColor: '#8a8478', sunDir: [-0.45, 0.7, 0.55], hemi: 1.2 });
    street(world, M, { city: 'warsaw', seed: P.seed, width: 11, walk: 3, tram: 'double', z0: 14, z1: -100, shopRate: 0.35, ruinAt: (side, z, R) => (R() < 0.3 ? 0.4 + R() * 0.5 : 0) });
    // barricades: paving stones, sandbags and an overturned tram
    const pave = new T.InstancedMesh(new T.BoxGeometry(0.2, 0.14, 0.24), new T.MeshStandardMaterial({ color: '#9a968e', roughness: 1 }), 1400);
    let k = 0;
    const heap = (cx, cz, wdt, hgt, n) => {
      for (let i = 0; i < n && k < 1400; i++, k++) {
        const x = cx + (hh(k * 1.3) - 0.5) * wdt, u = Math.abs(x - cx) / (wdt / 2);
        const y = hh(k * 2.1) * hgt * (1 - u * 0.5);
        pave.setMatrixAt(k, new T.Matrix4().compose(new T.Vector3(x, y + 0.07, cz + (hh(k * 3.7) - 0.5) * 1.6), new T.Quaternion().setFromEuler(new T.Euler(hh(k) * 0.8, hh(k * 5) * 3, hh(k * 7) * 0.8)), new T.Vector3(1, 1, 1)));
      }
    };
    heap(-2.5, -9, 7, 1.4, 600);
    heap(1.5, -40, 9, 1.6, 700);
    pave.count = k;
    pave.castShadow = pave.receiveShadow = true;
    world.scene.add(pave);
    const bags = new T.InstancedMesh(new T.SphereGeometry(0.3, 10, 6), new T.MeshStandardMaterial({ color: '#8a8068', roughness: 1 }), 60);
    for (let i = 0; i < 60; i++) {
      const row = Math.floor(i / 12), col = i % 12;
      bags.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(1.2 + col * 0.52 + (row % 2) * 0.26, 0.14 + row * 0.22, -9.4 + (hh(i) - 0.5) * 0.1), new T.Quaternion().setFromEuler(new T.Euler(0, (hh(i * 3) - 0.5) * 0.3, 0)), new T.Vector3(0.95, 0.42, 0.62)));
    }
    bags.castShadow = true;
    world.scene.add(bags);
    const tr = tram({ colors: ['#b89a3a', '#d8ccb0'], route: '17' });
    tr.rotation.set(0, 0.2, Math.PI / 2);
    tr.position.set(4.2, 1.1, -41);
    tr.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(tr);
    // insurgents: running across between the barricades, crouching behind the first
    const ins = (i) => ({ tunic: ['#4a4a3a', '#3a3632', '#56503e', '#2e3034'][i % 4], trousers: ['#3a3630', '#2a2a2c', '#44403a'][i % 3], boots: '#141210', skin: '#c49a80', hair: '#3a2a1e' });
    const R3 = [0, 1, 2, 3].map((i) => ({ army: 'civ', pal: ins(i), pose: 'run', hat: i % 2 ? 'de' : 'beret', hatCol: i % 2 ? '#3e4238' : '#222' }));
    const runs = [];
    for (let i = 0; i < 10; i++) {
      const z = -14 - i * 2.6;
      runs.push({ x: 0, z, fn: (t, out) => {
        const per = 5.5, ph = ((t + i * 1.9) % per) / per;
        const dir = Math.floor((t + i * 1.9) / per) % 2 ? 1 : -1;
        out.x = dir * lerp(-7, 7, ph);
        out.z = z;
        out.heading = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        out.hide = ph > 0.98;
      }, phase: hh(i), v: i % 4 });
    }
    crowdOn(world, R3, runs);
    const Kn = [0, 1, 2].map((i) => ({ army: 'civ', pal: ins(i + 1), pose: 'kneel', still: true, t: 0.2, hat: i === 1 ? 'beret' : 'de', hatCol: i === 1 ? '#222' : '#3e4238' }));
    crowdOn(world, Kn, [-4.8, -3.2, -1.6, 0.2, 1.8].map((x, i) => ({ x, z: -8.2, heading: Math.PI, speed: 0, v: i % 3 })));
    // the courier in a doorway
    const girl = { tunic: '#5a4a44', trousers: '#5a4a44', boots: '#1a1612', skin: '#e0bca6', hair: '#6a4a2a', dress: true, helmet: 'headscarf', helmetCol: '#6a5a4a' };
    W3.people(world, 'civ', 'kneel', [{ x: -8.2, z: -16, heading: Math.PI / 2, speed: 0, y: 0.16 }], { pal: girl, rifle: false, pack: true });
    // smoke over the city
    lateSmoke(world, [
      { x: -30, y: 20, z: -120, size: 14, rise: 90, dark: 0.05, alpha: 0.8, life: 20 },
      { x: 25, y: 16, z: -90, size: 12, rise: 80, dark: 0.06, alpha: 0.8, life: 18 },
    ], 0);
    camPath(world, [
      { t: 0, p: [-1.8, 2.1, -3.5], l: [0, 1.2, -30], fov: 42 },
      { t: 1, p: [-2.4, 2.4, -5], l: [0.5, 1.0, -30], fov: 40 },
    ]);
    return { world };
  };

  /* Torgau, 25 April 1945: the broken bridge over the Elbe; Americans and Soviets clamber over the girders to shake hands. */
  SCENES.torgau = (P) => {
    const world = baseWorld({ fov: 38 });
    T = W3.T();
    sky(world, { time: 'day', seed: P.seed, fog: 0.006, fogColor: '#a0a8ae', sunDir: [-0.55, 0.6, 0.55], tx: 0, tz: -40, extent: 70, hemi: 1.1 });
    const water = new T.Mesh(new T.PlaneGeometry(124, 500), new T.MeshStandardMaterial({ color: '#3a4446', roughness: 0.05, metalness: 0.2, envMap: envFor(W3.renderer(), 'day'), envMapIntensity: 2.2 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -4, -60);
    world.scene.add(water);
    const bankM = grassMat(80);
    for (const s of [-1, 1]) {
      const bank = new T.Mesh(new T.BoxGeometry(160, 6, 500), bankM);
      bank.position.set(s * 140, -3.2, -60);
      bank.receiveShadow = true;
      world.scene.add(bank);
      const slope = new T.Mesh(new T.BoxGeometry(14, 1, 500), bankM);
      slope.position.set(s * 62, -3.6, -60);
      slope.rotation.z = s * 0.35;
      world.scene.add(slope);
    }
    // the steel truss bridge: two spans stand, the middle one has fallen into the river
    const steel = new T.MeshStandardMaterial({ color: '#3a3c3e', roughness: 0.6, metalness: 0.5 });
    const truss = (len) => {
      const parts = [];
      const hgt = 6;
      for (const z of [-3.5, 3.5]) {
        parts.push(boxG(len, 0.5, 0.5, len / 2, 0, z), boxG(len, 0.45, 0.45, len / 2, hgt, z));
        const n = Math.round(len / 5);
        for (let i = 0; i <= n; i++) {
          const x = (i * len) / n;
          parts.push(boxG(0.35, hgt, 0.35, x, hgt / 2, z));
          if (i < n) {
            const dg = boxG(0.3, Math.hypot(len / n, hgt), 0.3, 0, 0, 0);
            dg.rotateZ((i % 2 ? 1 : -1) * Math.atan2(len / n, hgt));
            dg.translate(x + len / n / 2, hgt / 2, z);
            parts.push(dg);
          }
        }
      }
      for (let i = 0; i <= Math.round(len / 5); i++) parts.push(boxG(0.3, 0.3, 7, (i * len) / Math.round(len / 5), hgt, 0));
      parts.push(boxG(len, 0.3, 6.8, len / 2, 0.1, 0));
      const g = new T.Mesh(W3.mergeColor(parts, () => '#848a82'), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 }));
      g.castShadow = g.receiveShadow = true;
      return g;
    };
    void steel;
    const west = truss(40);
    west.position.set(-60, 0, -40);
    const east = truss(40);
    east.position.set(20, 0, -40);
    const fallen = truss(40);
    fallen.position.set(-20, -0.4, -40);
    fallen.rotation.set(0.1, 0, -0.085);
    fallen.scale.set(1, 0.92, 1);
    world.scene.add(west, east, fallen);
    // twisted girders hanging from the broken ends
    const tw = [];
    for (let i = 0; i < 6; i++) {
      const b = boxG(0.3, 7 + hh(i) * 5, 0.3, 0, 0, 0);
      b.translate(0, -(3.5 + hh(i) * 2.5), 0);
      b.rotateZ((hh(i * 3) - 0.5) * 1.4);
      b.rotateX((hh(i * 5) - 0.5) * 0.6);
      b.translate(i < 3 ? -20 : 20, 6, -43.5 + (i % 3) * 3.5);
      tw.push(b);
    }
    const twm = new T.Mesh(W3.mergeColor(tw, () => '#2a2c2e'), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.4 }));
    twm.castShadow = true;
    world.scene.add(twm);
    // piers
    for (const x of [-20, 20]) {
      const pier = new T.Mesh(new T.BoxGeometry(4, 10, 9), new T.MeshStandardMaterial({ color: '#7a7064', roughness: 0.95 }));
      pier.position.set(x, -4.5, -40);
      pier.castShadow = pier.receiveShadow = true;
      world.scene.add(pier);
    }
    // Americans from the west, Soviets from the east, meeting on the fallen span
    W3.people(world, 'us', 'walk', [
      { x: -34, z: -40.5, heading: Math.PI / 2, speed: 0.55, phase: 0.1 },
      { x: -38, z: -39, heading: Math.PI / 2, speed: 0.55, phase: 0.6 },
      { x: -44, z: -40.8, heading: Math.PI / 2, speed: 0.5, phase: 0.3 },
    ], { rifle: true, pack: false });
    W3.people(world, 'su', 'walk', [
      { x: 16, z: -40.2, heading: -Math.PI / 2, speed: 0.5, phase: 0.4 },
      { x: 21, z: -39.3, heading: -Math.PI / 2, speed: 0.5, phase: 0.9 },
      { x: 26, z: -40.9, heading: -Math.PI / 2, speed: 0.5, phase: 0.2 },
    ], { rifle: true, pack: false });
    const hs = W3.people(world, 'us', 'handshake', [{ x: -0.6, z: -40, heading: Math.PI / 2, speed: 0 }], { rifle: false, pack: false });
    const hs2 = W3.people(world, 'su', 'handshake', [{ x: 0.6, z: -40, heading: -Math.PI / 2, speed: 0 }], { rifle: false, pack: false });
    const Y = (x) => -1 + 0.1 + (x + 20) * Math.tan(-0.16) * -1 * 0 + (-(x + 20) * 0.16 + 6.3 - 6.3);
    world.on(() => {
      // stand the handshake on the sloping fallen span (roughly follows its deck)
      // stand the pair on the sloping deck of the fallen span
      for (const p of [hs[0], hs2[0]]) p.holder.position.y = -0.4 + 0.1 + (p.holder.position.x + 20) * Math.tan(-0.085) + 0.45;
    });
    void Y;
    // Torgau on the far bank
    const M = materials({});
    for (let i = 0; i < 7; i++) {
      const b = building(M, { w: 10 + hh(i) * 6, floors: 2 + (i % 2), style: i % 3 ? 'plaster' : 'baroque', seed: P.seed + i * 5, tint: ['#d8ccb0', '#c8b898', '#b8b0a0', '#d0c0a0'][i % 4], roofTint: '#6a3a2e', depth: 10 });
      b.position.set(72 + (i % 3) * 14, -0.2, -20 - Math.floor(i / 3) * 18 - i * 6);
      b.rotation.y = -Math.PI / 2;
      world.scene.add(b);
    }
    const tower = new T.Mesh(new T.CylinderGeometry(4, 4.5, 30, 12), new T.MeshStandardMaterial({ color: '#b8ac98', roughness: 0.9 }));
    tower.position.set(96, 14, -70);
    world.scene.add(tower);
    const cap = new T.Mesh(new T.ConeGeometry(5, 9, 12), new T.MeshStandardMaterial({ color: '#3a4238', roughness: 0.7 }));
    cap.position.set(96, 33, -70);
    world.scene.add(cap);
    const bankTrees = [[-72, -0.2, -10, 1.4], [-80, -0.2, -24, 1.2], [-70, -0.2, -58, 1.5], [-76, -0.2, -70, 1.3]];
    for (let i = 0; i < 30; i++) bankTrees.push([66 + hh(i) * 30, -0.2, 40 - i * 9 - hh(i * 3) * 4, 1.2 + hh(i * 5) * 0.6]);
    leafyTrees(world, bankTrees, P.seed, { leafTint: '#b8c89a' });
    camPath(world, [
      { t: 0, p: [-44, 1.6, -2], l: [-6, -0.5, -40], fov: 30 },
      { t: 1, p: [-38, 1.9, -10], l: [-2, -0.6, -40], fov: 18 },
    ]);
    return { world };
  };

  /* Moscow, 24 June 1945: the Victory Parade in driving rain; captured standards thrown at the foot of the Mausoleum. */
  SCENES.redsquare = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.011, rain: 'rain', sunDir: [0.3, 0.6, 0.4], hemi: 1.3, skyCols: { top: '#2a3038', mid: '#444c54', hor: '#626a72', cloud: '#343c44' } });
    // the square: wet setts
    const sq = new T.Mesh(new T.PlaneGeometry(200, 140), surfMat('setts', 0.5, { bump: 1.6, wet: 0.35, mat: { color: '#9a9690', roughness: 0.35, envMap: envFor(W3.renderer(), 'day'), envMapIntensity: 1 } }));
    sq.material.map.repeat.set(100, 70);
    sq.material.bumpMap.repeat.set(100, 70);
    sq.material.roughnessMap.repeat.set(100, 70);
    sq.rotation.x = -Math.PI / 2;
    sq.position.set(0, 0, -30);
    sq.receiveShadow = true;
    world.scene.add(sq);
    // the Kremlin wall with swallowtail merlons
    const wallM = surfMat('brick', 0.5, { bump: 1.2, mat: { color: '#8a3a2c', roughness: 0.9 } });
    const wall = new T.Mesh(new T.BoxGeometry(220, 14, 4), wallM);
    wall.position.set(0, 7, -62);
    wall.castShadow = wall.receiveShadow = true;
    world.scene.add(wall);
    const mer = new T.Shape();
    mer.moveTo(-0.9, 0);
    mer.lineTo(0.9, 0);
    mer.lineTo(0.9, 2.2);
    mer.lineTo(0.35, 1.5);
    mer.lineTo(0, 2.6);
    mer.lineTo(-0.35, 1.5);
    mer.lineTo(-0.9, 2.2);
    mer.closePath();
    const merG = new T.ExtrudeGeometry(mer, { depth: 1.2, bevelEnabled: false });
    const mi = new T.InstancedMesh(merG, new T.MeshStandardMaterial({ color: '#8a3a2c', roughness: 0.9 }), 80);
    for (let i = 0; i < 80; i++) mi.setMatrixAt(i, new T.Matrix4().makeTranslation(-110 + i * 2.8, 14, -61.5));
    mi.castShadow = true;
    world.scene.add(mi);
    // Spasskaya tower
    const tw = new T.Group();
    const tm = new T.MeshStandardMaterial({ color: '#8a3a2c', roughness: 0.85 });
    tw.add(W3.box(14, 30, 14, tm, 0, 15, 0), W3.box(11, 12, 11, tm, 0, 36, 0), W3.box(8, 10, 8, tm, 0, 47, 0));
    const tent = new T.Mesh(new T.ConeGeometry(5.2, 18, 8), new T.MeshStandardMaterial({ color: '#3a5a44', roughness: 0.5 }));
    tent.position.set(0, 61, 0);
    tw.add(tent);
    const star = new T.Mesh(new T.OctahedronGeometry(1.4, 0), new T.MeshStandardMaterial({ color: '#6a1010', emissive: '#6a0a0a', emissiveIntensity: 0.6 }));
    star.position.set(0, 71.5, 0);
    tw.add(star);
    const clock = new T.Mesh(new T.CircleGeometry(3.2, 24), new T.MeshStandardMaterial({ color: '#141414', roughness: 0.4 }));
    clock.position.set(0, 36, 5.6);
    tw.add(clock);
    tw.position.set(62, 0, -66);
    tw.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(tw);
    // the Mausoleum: stepped dark red and black granite
    const maus = new T.Group();
    const gr1 = new T.MeshStandardMaterial({ color: '#4a1c18', roughness: 0.3, metalness: 0.1, envMap: envFor(W3.renderer(), 'day'), envMapIntensity: 0.8 });
    const gr2 = new T.MeshStandardMaterial({ color: '#141212', roughness: 0.25, metalness: 0.1, envMap: envFor(W3.renderer(), 'day'), envMapIntensity: 0.8 });
    const tiers = [
      [24, 3, 12, gr1],
      [22, 0.6, 10.5, gr2],
      [20, 2.6, 9.5, gr1],
      [16, 0.6, 8, gr2],
      [14, 2.2, 7, gr1],
      [9, 0.6, 5.5, gr2],
      [8, 2.8, 5, gr1],
    ];
    let y = 0;
    for (const [w, h, d, m] of tiers) {
      maus.add(W3.box(w, h, d, m, 0, y + h / 2, 0));
      y += h;
    }
    const name = new T.Mesh(new T.PlaneGeometry(7, 1.6), new T.MeshStandardMaterial({ map: signTexture('ЛЕНИН', { bg: '#141212', fg: '#8a2a22', size: 100, font: '"Source Sans 3", Arial, sans-serif', weight: 700 }), roughness: 0.3 }));
    name.position.set(0, 4.6, 5.3);
    maus.add(name);
    // the leaders on the tribune
    maus.position.set(-6, 0, -52);
    maus.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(maus);
    const lead = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: -9 + i * 1, z: -49.8, heading: 0, speed: 0, y: 9.2, phase: hh(i) }));
    crowdOn(world, [{ army: 'civ', pal: { tunic: '#5a5a48', trousers: '#4a4a3c', boots: '#111', skin: '#c49a80' }, pose: 'stand', still: true, hat: 'kepi', hatCol: '#4a4a3c' }], lead);
    // regiments marching past in blocks, with rifles, helmets
    const SV = [{ army: 'su', pose: 'march', hat: 'su', hatCol: '#3e4830', rifle: true }];
    const troops = [];
    for (let b = 0; b < 3; b++)
      for (let r = 0; r < 10; r++)
        for (let c = 0; c < 12; c++) troops.push({ x: -34 - b * 24 - r * 1.25, z: -38 + c * 1.05, heading: Math.PI / 2, speed: 1.6, phase: 0 });
    crowdOn(world, SV, troops);
    // the captured standards thrown down at the foot of the Mausoleum
    const stdC = mk(128, 96), sg = stdC.getContext('2d');
    sg.fillStyle = '#3a1414';
    sg.fillRect(0, 0, 128, 96);
    sg.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 20; i++) sg.fillRect(Math.random() * 128, 0, 3, 96);
    const stdT = new T.CanvasTexture(stdC);
    stdT.colorSpace = T.SRGBColorSpace;
    const stdM = new T.MeshStandardMaterial({ map: stdT, roughness: 0.5, side: T.DoubleSide });
    const stds = [];
    for (let i = 0; i < 26; i++) {
      const f = new T.Mesh(new T.PlaneGeometry(1.6, 1.1, 4, 3), stdM);
      f.rotation.set(-Math.PI / 2 + (hh(i) - 0.5) * 0.3, 0, hh(i * 3) * 6);
      f.position.set(-12 + hh(i * 5) * 12, 0.03 + i * 0.004, -44 + hh(i * 7) * 3);
      f.visible = false;
      world.scene.add(f);
      const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.4, 5), new T.MeshStandardMaterial({ color: '#2a2016', roughness: 0.7 }));
      pole.rotation.set(Math.PI / 2, 0, hh(i * 9) * 6);
      pole.position.set(f.position.x + 0.4, 0.05, f.position.z);
      pole.visible = false;
      world.scene.add(pole);
      stds.push([f, pole, 0.45 + (i / 26) * 0.4]);
    }
    world.on((t) => {
      const d = world.dur || 14;
      for (const [f, pole, at] of stds) f.visible = pole.visible = t > at * d;
    });
    camPath(world, [
      { t: 0, p: [-24, 1.7, -16], l: [-6, 3.5, -50], fov: 40 },
      { t: 1, p: [-16, 1.9, -19], l: [-5, 2.2, -46], fov: 36 },
    ]);
    return { world };
  };

  /* London, 14-15 August 1945, VJ night: searchlights, crowds, floodlit buildings. */
  SCENES.vjnight = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'night', seed: P.seed, fog: 0.012, fogColor: '#141824', sunDir: [0.3, 0.6, 0.4], hemi: 0.3 });
    const S = street(world, M, { city: 'londonc', seed: P.seed, width: 16, walk: 4.5, night: true, lampsOn: true, lit: 0.55, z0: 16, z1: -120, lampGap: 20 });
    lampLights(world, S.lamps, [0, 4, -10], { count: 8, power: 90, glow: 0.9 });
    // a floodlit building closes the view
    const fl = building(M, { w: 40, floors: 5, style: 'baroque', seed: P.seed + 1, tint: '#d8d2c6', roofTint: '#3a3a3e', depth: 14, bays: 11 });
    fl.position.set(-20, 0, -128);
    world.scene.add(fl);
    for (const x of [-14, 0, 14]) {
      const L = new T.SpotLight('#fff0d8', 12000, 120, 0.55, 0.7, 2);
      L.position.set(x, 0.5, -112);
      L.target.position.set(x * 0.8, 14, -128);
      world.scene.add(L, L.target);
    }
    W3.searchlights(world, [-40, -18, 6, 28, 46].map((x, i) => ({ x, y: 0, z: -160 - (i % 2) * 40, az: (i - 2) * 0.2, el: 1.1, sweep: 0.4, speed: 0.2 + i * 0.03 })), { len: 900, amt: 0.2 });
    // the crowd
    const V = civVariants(P.seed, 12, { pose: 'cheer', period: 0.9, women: 0.5, menHats: ['fedora', null, 'flatcap', null], womenHats: [null, 'beret', null] });
    const Vw = civVariants(P.seed + 3, 8, { pose: 'wave', period: 0.9, women: 0.5 });
    const Vs = civVariants(P.seed + 6, 8, { pose: 'walk', women: 0.5 });
    const a = [], b = [], c = [];
    for (let i = 0; i < 520; i++) {
      const x = (hh(i * 1.3) - 0.5) * 24, z = -4 - hh(i * 2.1) * 100;
      const r = hh(i * 3.7);
      const q = { x, z, heading: Math.PI + (hh(i * 4.1) - 0.5) * 2.4, phase: hh(i * 5.3), v: i, y: Math.abs(x) > 8 ? 0.16 : 0 };
      if (r < 0.35) a.push(q);
      else if (r < 0.6) b.push(q);
      else c.push(Object.assign(q, { speed: 0.3 + hh(i * 6.1) * 0.5 }));
    }
    crowdOn(world, V, a);
    crowdOn(world, Vw, b);
    crowdOn(world, Vs, c);
    // flags from windows
    const flags = [];
    for (let i = 0; i < 18; i++) {
      const f = flagMesh('uk', 2.0, 1.2);
      const side = i % 2 ? 1 : -1;
      f.position.set(side * 12.2, 6 + (i % 3) * 3.6, -6 - i * 6);
      f.rotation.y = side < 0 ? 0 : Math.PI;
      f.rotation.z = -0.45;
      world.scene.add(f);
      flags.push(f);
    }
    world.on((t) => flags.forEach((f, i) => f.userData.wave(t + i)));
    camPath(world, [
      { t: 0, p: [-2, 6.5, 12], l: [0, 3, -60], fov: 42 },
      { t: 1, p: [-1, 5.2, 4], l: [0, 8, -80], fov: 40 },
    ]);
    return { world };
  };

  /* Berlin, winter 1945-46: rubble women pass bricks hand to hand; a burnt-out tram; a child with a suitcase. */
  SCENES.ruins = (P) => {
    const world = baseWorld({ fov: 38 });
    const M = materials({});
    sky(world, { time: 'overcast', seed: P.seed, fog: 0.02, fogColor: '#9098a0', snow: true, sunDir: [0.3, 0.6, 0.4], hemi: 1.3, skyCols: { top: '#5a626c', mid: '#7a828a', hor: '#9aa2aa', cloud: '#6a727c' } });
    street(world, M, { city: 'berlin', seed: P.seed, width: 12, walk: 3.2, tram: 'double', roadTint: '#d8dade', z0: 14, z1: -100, lamps: true, shopRate: 0.2, ruinAt: (side, z, R) => (R() < 0.8 ? 0.45 + R() * 0.5 : 0) });
    // snow lying on everything: a pale ground plane, rubble mounds
    const snow = new T.Mesh(new T.PlaneGeometry(60, 140), new T.MeshStandardMaterial({ color: '#dfe2e6', roughness: 0.95, transparent: true, opacity: 0.55 }));
    snow.rotation.x = -Math.PI / 2;
    snow.position.set(0, 0.2, -40);
    world.scene.add(snow);
    rubble(world, [
      { x: -8, z: -6, r: 5, h: 2.4, n: 260 },
      { x: 8.5, z: -18, r: 5.5, h: 2.8, n: 280 },
      { x: -8.5, z: -34, r: 5, h: 2.2, n: 240 },
      { x: 8, z: -52, r: 4.5, h: 2, n: 200 },
    ], { color: '#8a8480' });
    // the line of women passing bricks, from the heap to a neat stack
    const W5 = civVariants(P.seed, 6, { pose: 'pass', period: 2.4, women: 1, womenHats: ['headscarf'], coats: ['#3a3632', '#44403a', '#2e2c2a', '#4a4238'] });
    const line = [];
    for (let i = 0; i < 9; i++) line.push({ x: -5.2 + i * 0.95, z: -7.5 + i * 0.25, heading: Math.PI + (i % 2 ? 0.5 : -0.3), phase: i * 0.37, v: i % W5.length });
    crowdOn(world, W5, line);
    const stack = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.07, 0.115), new T.MeshStandardMaterial({ color: '#7a4a3a', roughness: 1 }), 240);
    for (let i = 0; i < 240; i++) stack.setMatrixAt(i, new T.Matrix4().makeTranslation(3.6 + (i % 6) * 0.25, 0.04 + Math.floor(i / 36) * 0.075, -6 + (Math.floor(i / 6) % 6) * 0.12));
    stack.castShadow = stack.receiveShadow = true;
    world.scene.add(stack);
    // the burnt-out tram
    const tr = tram({ burnt: true });
    tr.rotation.y = Math.PI / 2 + 0.05;
    tr.position.set(1.8, 0, -30);
    tr.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    world.scene.add(tr);
    // a handcart piled with bundles, pulled along the street
    const hc = handcart();
    world.scene.add(hc);
    const puller = W3.people(world, 'civ', 'walk', [{ x: 0, z: 0, speed: 0 }], { pal: { tunic: '#3a3430', trousers: '#3a3430', boots: '#111', skin: '#d2ac96', dress: true, helmet: 'headscarf', helmetCol: '#4a4040' }, rifle: false, pack: false })[0];
    // and a child with a cardboard suitcase
    const child = W3.people(world, 'civ', 'suitcase', [{ x: 0, z: 0, speed: 0, scale: 0.62 }], { pal: { tunic: '#4a3a34', trousers: '#2a2622', boots: '#111', skin: '#e0bca6', hair: '#6a4a2a', helmet: 'beret', helmetCol: '#2a2a2e' }, rifle: false, pack: false })[0];
    const case1 = new T.Mesh(new T.BoxGeometry(0.34, 0.24, 0.1), new T.MeshStandardMaterial({ color: '#8a7050', roughness: 0.9 }));
    world.scene.add(case1);
    const hand = new T.Vector3();
    world.on((t) => {
      const z = -40 + 0.6 * t;
      hc.position.set(-2.4, 0, z);
      hc.rotation.y = -Math.PI / 2;
      puller.holder.position.set(-2.4, 0, z + 2.2);
      puller.holder.rotation.y = 0;
      puller.pose = 'walk';
      const zc = -14 + 0.5 * t;
      child.holder.position.set(1.2, 0, zc);
      child.holder.rotation.y = 0;
      child.pose = 'suitcase';
      child.B['hand.R'].getWorldPosition(hand);
      case1.position.set(hand.x + 0.02, hand.y - 0.14, hand.z);
    });
    camPath(world, [
      { t: 0, p: [4.5, 3.4, 9], l: [-1, 1.0, -20], fov: 40 },
      { t: 1, p: [3.6, 3.0, 5], l: [-1.5, 0.9, -22], fov: 38 },
    ]);
    return { world };
  };

  /* Berlin, 30 January 1933: SA columns carry torches through the Brandenburg Gate. */
  SCENES.brandenburg = (P) => {
    const world = baseWorld({ fov: 40 });
    const M = materials({});
    sky(world, { time: 'night', seed: P.seed, fog: 0.014, fogColor: '#120e10', sunDir: [0.3, 0.6, 0.4], hemi: 0.18 });
    // Pariser Platz paving
    const pl = new T.Mesh(new T.PlaneGeometry(160, 200), surfMat('setts', 0.5, { bump: 1.4, mat: { color: '#8a8680', roughness: 0.75 } }));
    pl.material.map.repeat.set(80, 100);
    pl.material.bumpMap.repeat.set(80, 100);
    pl.rotation.x = -Math.PI / 2;
    pl.position.set(0, 0, -40);
    pl.receiveShadow = true;
    world.scene.add(pl);
    // the Gate: twelve Doric columns, entablature, attic, the quadriga in silhouette
    const gate = new T.Group();
    const sand = surfMat('ashlar', 0.4, { bump: 0.8, mat: { color: '#b8aa90', roughness: 0.9 } });
    const colG = new T.CylinderGeometry(0.85, 0.95, 13.5, 20);
    const xs = [-26, -18.5, -10.5, -3.4, 3.4, 10.5, 18.5, 26];
    for (const x of xs)
      for (const z of [-4.2, 4.2]) {
        const c = new T.Mesh(colG, sand);
        c.position.set(x, 6.75 + 1.2, z);
        c.castShadow = c.receiveShadow = true;
        gate.add(c);
      }
    // passage walls between the column pairs
    for (let i = 0; i < xs.length; i += 1) {
      if (i % 2 === 1 && i < xs.length - 1) continue;
    }
    for (const x of [-22.2, -14.5, 14.5, 22.2]) gate.add(W3.box(1.4, 13.5, 8.4, sand, x, 8.0, 0));
    gate.add(W3.box(60, 1.2, 12, sand, 0, 0.6, 0));
    gate.add(W3.box(58, 3.4, 11, sand, 0, 16.4, 0));
    gate.add(W3.box(56, 0.5, 11.6, sand, 0, 18.3, 0));
    gate.add(W3.box(28, 4.6, 10, sand, 0, 20.8, 0));
    gate.add(W3.box(30, 0.6, 10.6, sand, 0, 23.3, 0));
    // quadriga: four horses and the chariot as dark masses against the sky
    const bronze = new T.MeshStandardMaterial({ color: '#2a3028', roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 4; i++) {
      const hx = -2.4 + i * 1.6;
      const body = new T.Mesh(new T.CapsuleGeometry(0.55, 1.6, 4, 10), bronze);
      body.rotation.x = Math.PI / 2;
      body.position.set(hx, 26.2, 0.4);
      gate.add(body);
      const neck = new T.Mesh(new T.CapsuleGeometry(0.28, 1.0, 4, 8), bronze);
      neck.position.set(hx, 27.2, 1.4);
      neck.rotation.x = -0.6;
      gate.add(neck);
      for (const [lx, lz] of [
        [-0.3, 1],
        [0.3, 1],
        [-0.3, -0.6],
        [0.3, -0.6],
      ]) {
        const leg = new T.Mesh(new T.CylinderGeometry(0.1, 0.08, 1.4, 6), bronze);
        leg.position.set(hx + lx, 25.0, 0.4 + lz);
        leg.rotation.x = lz > 0 ? -0.4 : 0.15;
        gate.add(leg);
      }
    }
    const chariot = new T.Mesh(new T.BoxGeometry(2.2, 1.6, 1.6), bronze);
    chariot.position.set(0, 26, -1.6);
    gate.add(chariot);
    const fig = new T.Mesh(new T.CapsuleGeometry(0.45, 2.2, 4, 8), bronze);
    fig.position.set(0, 28.4, -1.8);
    gate.add(fig);
    const staff = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 4, 6), bronze);
    staff.position.set(0.6, 29.5, -1.8);
    gate.add(staff);
    gate.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    gate.position.set(0, 0, -45);
    world.scene.add(gate);
    // buildings on the square
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const b = building(M, { w: 20, floors: 3, style: 'mansard', seed: P.seed + i * 3 + s, tint: '#a8a090', roofTint: '#2a2a2c', depth: 14, lit: 0 });
        b.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
        b.position.set(s * 34, 0, s < 0 ? -2 - i * 21 : -22 - i * 21);
        world.scene.add(b);
      }
    // the columns of marchers with torches, through the passages toward the camera
    const SA = [{ army: 'civ', pal: { tunic: '#5a4a32', trousers: '#4a3e2c', boots: '#141210', skin: '#c49a80' }, pose: 'torch', hat: 'kepi', hatCol: '#4a3e2c' }];
    const cols = [-7, 0, 7];
    const marchers = [];
    for (const cx of cols)
      for (let r = 0; r < 30; r++)
        for (let c = 0; c < 4; c++) marchers.push({ x: cx - 1.8 + c * 1.2, z: -52 - r * 1.6, heading: 0, speed: 1.35, phase: (r % 2) * 0.5, v: 0 });
    crowdOn(world, SA, marchers);
    // torch flames at the raised hands, smoke drifting over, firelight on the stone
    const handOff = new T.Vector3(0.28, 2.02, 0.5);
    W3.particles(world, {
      count: marchers.length * 2,
      tex: 'flame',
      additive: true,
      order: 16,
      fn: (i, t, out) => {
        const q = marchers[i >> 1];
        const z = q.z + q.speed * t;
        const fl = 0.8 + 0.2 * Math.sin(t * 17 + i) + 0.1 * Math.sin(t * 31 + i * 3);
        out.x = q.x + handOff.x + (i & 1 ? 0.03 : 0);
        out.y = handOff.y + 0.18 + (i & 1 ? 0.12 : 0);
        out.z = z + handOff.z;
        out.w = (i & 1 ? 0.26 : 0.42) * fl;
        out.h = (i & 1 ? 0.5 : 0.85) * fl;
        out.r = 2.2;
        out.g = i & 1 ? 1.4 : 0.8;
        out.b = i & 1 ? 0.5 : 0.2;
        out.a = z > 6 ? 0 : 1;
      },
    });
    lateSmoke(world, cols.map((cx) => ({ x: cx, y: 3, z: -40, size: 5, rise: 18, dark: 0.03, lit: 0.5, alpha: 0.45, life: 9 })), 0, { per: 26, wind: 1 });
    const fire = [];
    for (let i = 0; i < 6; i++) {
      const L = new T.PointLight('#ff8a3a', 700, 45, 2);
      world.scene.add(L);
      fire.push(L);
    }
    world.on((t) => {
      fire.forEach((L, i) => {
        const cx = cols[i % 3];
        L.position.set(cx, 5.5, -54 - (i >> 1) * 16 + 1.35 * t);
        L.intensity = 700 * (0.85 + 0.15 * Math.sin(t * 13 + i * 2));
      });
    });
    // onlookers along the square
    bystanders(world, P.seed + 5, { x: 13, z0: 6, z1: -30, pose: 'cheer', sparse: 0.2, rows: 3, women: 0.4, y: 0 });
    camPath(world, [
      { t: 0, p: [9, 2.2, 14], l: [0, 8, -45], fov: 42 },
      { t: 1, p: [5, 1.8, 8], l: [0, 6, -45], fov: 38 },
    ]);
    return { world };
  };

  const PLACE = {
    'mourning|prague': 'funeral',
    'mourning|london': 'blitz',
    'resistance|amsterdam': 'canal',
    'celebration|belgrade': 'belgrade',
    'refugees|moscow': 'station',
    'resistance|prague': 'bend',
    'queue|london': 'queue',
    'queue|istanbul': 'lists',
    'ghetto|warsaw': 'ghetto',
    'riot|generic': 'riot',
    'resistance|warsaw': 'barricade',
    'celebration|generic': 'torgau',
    'parade|moscow': 'redsquare',
    'celebration|london': 'vjnight',
    'refugees|berlin': 'ruins',
    'parade|berlin': 'brandenburg',
  };

  function streetScene(scene, film) {
    const p = scene.params || {};
    const place = p.place || PLACE[(p.mood || '') + '|' + (p.city || '')] || (p.mood === 'mourning' ? 'funeral' : p.mood === 'celebration' ? 'vjnight' : p.mood === 'parade' ? 'redsquare' : p.mood === 'refugees' ? 'station' : p.mood === 'queue' ? 'queue' : 'funeral');
    const seed = NF.seedOf(film.id + 'street' + (p.mood || '') + (p.city || '') + place);
    const key = 'street|' + film.id + '|' + seed;
    const make = SCENES[place] || SCENES.funeral;
    let built = null;
    return {
      minDur: 7,
      grade: { sat: 0.55, contrast: 1.12, bloom: 0.45, thresh: 0.7, exposure: 1.0 },
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S2, t, info) => {
        const world = W3.cached(key, () => {
          built = make(Object.assign({ seed, film }, p));
          built.world.st = built;
          return built.world;
        });
        world.dur = info.dur;
        const cv = world.render(t, S2.pw, S2.ph);
        S2.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  /* ------------------------------------------------------------------ war rooms: map tables, the RAF plotting room, a ship's bridge, a command tent */
  function warWorld(info) {
    T = W3.T();
    const world = new W3.World({ fov: 40, hemi: 0.14 });
    world.camera.near = 0.05;
    world.camera.far = 400;
    world.scene.background = new T.Color('#030303');
    world.scene.fog = new T.FogExp2(new T.Color('#0a0908'), 0.028);
    world.hemi.color.set('#6a6a74');
    world.hemi.groundColor.set('#1a140c');
    world.hemi.intensity = 0.45;
    const add = (m) => (world.scene.add(m), m);
    const type = info.type || 'map-table';
    const plot = type === 'plotting-room', ship = type === 'ship-bridge', tent = type === 'command-tent', bunker = type === 'bunker';
    const Lr = plot ? 22 : 13, Wr = plot ? 15 : 9.5, Hr = plot ? 7.5 : tent ? 3.2 : 3.6;
    const lang = NF.lang || 'en';
    const year = +(info.year || 1941);
    // ---- the room
    const wallName = bunker ? 'ashlar' : tent ? 'plaster' : 'wood';
    const wallCol = bunker ? '#6a6862' : tent ? '#7a6a4a' : ship ? '#5a5e60' : '#5a4430';
    const wm = surfMat(wallName, wallName === 'wood' ? 0.6 : 0.4, { bump: 0.8, mat: { color: wallCol, roughness: 0.85 } });
    const floor = add(new T.Mesh(new T.PlaneGeometry(Lr, Wr), surfMat(ship ? 'flags' : 'wood', 0.8, { bump: 0.4, mat: { color: ship ? '#6a6a64' : '#6a4a30', roughness: 0.55 } })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const ceil = add(new T.Mesh(new T.PlaneGeometry(Lr, Wr), new T.MeshStandardMaterial({ color: '#181614', roughness: 1 })));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = Hr;
    const wallAt = (w, h, x, z, ry) => {
      const m = add(new T.Mesh(new T.PlaneGeometry(w, h), wm));
      m.position.set(x, h / 2, z);
      m.rotation.y = ry;
      m.receiveShadow = true;
      return m;
    };
    if (!ship) {
      wallAt(Lr, Hr, 0, -Wr / 2, 0);
      wallAt(Wr, Hr, -Lr / 2, 0, Math.PI / 2);
      wallAt(Wr, Hr, Lr / 2, 0, -Math.PI / 2);
    }
    // ---- the table and its map
    const tL = plot ? 10 : ship ? 1.6 : 4.2, tW = plot ? 6.4 : ship ? 1.1 : 2.6, tH = plot ? 0.85 : 0.95;
    const region = plot ? 'channel' : info.region || 'europe';
    const mc = NF.mapTexture ? NF.mapTexture(region, 2048, Math.round((2048 * tW) / tL), { lang, year }) : null;
    const top = add(new T.Mesh(new T.BoxGeometry(tL + 0.2, 0.08, tW + 0.2), new T.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.45 })));
    top.position.set(0, tH - 0.04, 0);
    top.castShadow = top.receiveShadow = true;
    if (mc) {
      const mt = new T.CanvasTexture(mc);
      mt.colorSpace = T.SRGBColorSpace;
      mt.anisotropy = 8;
      const map = add(new T.Mesh(new T.PlaneGeometry(tL, tW), new T.MeshStandardMaterial({ map: mt, roughness: 0.82 })));
      map.rotation.x = -Math.PI / 2;
      map.position.set(0, tH + 0.002, 0);
      map.receiveShadow = true;
      // markers and a few arrows on the map
      const mk2 = new T.InstancedMesh(new T.BoxGeometry(plot ? 0.22 : 0.07, plot ? 0.06 : 0.04, plot ? 0.14 : 0.05), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), plot ? 60 : 24);
      const col = new T.Color();
      for (let i = 0; i < (plot ? 60 : 24); i++) {
        mk2.setMatrixAt(i, new T.Matrix4().makeTranslation((hh(i * 1.7 + info.seed) - 0.5) * tL * 0.8, tH + 0.03, (hh(i * 2.9 + info.seed) - 0.5) * tW * 0.8));
        col.set(hh(i * 5.1) < 0.5 ? '#9a1c18' : plot ? '#2a3a6a' : '#1c3a6a');
        mk2.setColorAt(i, col);
      }
      mk2.castShadow = true;
      add(mk2);
      if (!plot && !ship) {
        const arrow = new T.Shape();
        arrow.moveTo(0, -0.05);
        arrow.lineTo(0.5, -0.05);
        arrow.lineTo(0.5, -0.12);
        arrow.lineTo(0.72, 0);
        arrow.lineTo(0.5, 0.12);
        arrow.lineTo(0.5, 0.05);
        arrow.lineTo(0, 0.05);
        arrow.closePath();
        for (let i = 0; i < 3; i++) {
          const am = add(new T.Mesh(new T.ShapeGeometry(arrow), new T.MeshStandardMaterial({ color: i % 2 ? '#8a1a14' : '#1c2c5a', roughness: 0.6, side: T.DoubleSide })));
          am.rotation.x = -Math.PI / 2;
          am.rotation.z = hh(i * 7 + info.seed) * 6;
          am.position.set((hh(i * 3 + info.seed) - 0.5) * tL * 0.6, tH + 0.006, (hh(i * 5 + info.seed) - 0.5) * tW * 0.5);
        }
      }
    }
    for (const [x, z] of [
      [-tL / 2 + 0.2, -tW / 2 + 0.2],
      [tL / 2 - 0.2, -tW / 2 + 0.2],
      [-tL / 2 + 0.2, tW / 2 - 0.2],
      [tL / 2 - 0.2, tW / 2 - 0.2],
    ]) add(W3.box(0.12, tH - 0.08, 0.12, new T.MeshStandardMaterial({ color: '#1e140c', roughness: 0.6 }), x, (tH - 0.08) / 2, z));
    // ---- the wall map, a clock, blackout curtains
    if (!ship && !plot && NF.mapTexture) {
      const wc = NF.mapTexture(info.region === 'pacific' ? 'pacific' : 'europe', 1600, 1000, { lang, year });
      const wt = new T.CanvasTexture(wc);
      wt.colorSpace = T.SRGBColorSpace;
      const wmap = add(new T.Mesh(new T.PlaneGeometry(4.2, 2.6), new T.MeshStandardMaterial({ map: wt, roughness: 0.85 })));
      wmap.position.set(-1.5, 2.0, -Wr / 2 + 0.03);
      add(W3.box(4.4, 2.8, 0.05, new T.MeshStandardMaterial({ color: '#1a120c', roughness: 0.6 }), -1.5, 2.0, -Wr / 2 + 0.01));
      const clock = add(new T.Mesh(new T.CircleGeometry(0.3, 32), new T.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.5 })));
      clock.position.set(2.8, 2.6, -Wr / 2 + 0.03);
      add(W3.box(1.2, 2.6, 0.12, new T.MeshStandardMaterial({ color: '#141212', roughness: 1 }), 4.6, 1.7, -Wr / 2 + 0.08));
    }
    // ---- the RAF plotting room: tote board and a gallery
    if (plot) {
      const tc = mk(1024, 512), tg = tc.getContext('2d');
      tg.fillStyle = '#0c0c0c';
      tg.fillRect(0, 0, 1024, 512);
      const R = W3.rng(info.seed);
      for (let r = 0; r < 8; r++)
        for (let c = 0; c < 20; c++) {
          const on = R() < 0.3;
          tg.fillStyle = on ? ['#ffb050', '#ff5a3a', '#e8e0c0'][Math.floor(R() * 3)] : '#1e1e1c';
          tg.fillRect(20 + c * 49, 30 + r * 58, 40, 36);
        }
      const tt = new T.CanvasTexture(tc);
      tt.colorSpace = T.SRGBColorSpace;
      const tote = add(new T.Mesh(new T.PlaneGeometry(14, 3.4), new T.MeshBasicMaterial({ map: tt, color: '#bbbbbb' })));
      tote.position.set(0, 5.4, -Wr / 2 + 0.05);
      // the gallery behind glass
      add(W3.box(Lr, 0.3, 2.2, new T.MeshStandardMaterial({ color: '#2a2622', roughness: 0.8 }), 0, 3.2, -Wr / 2 + 1.1));
      add(W3.box(Lr, 1.0, 0.08, new T.MeshStandardMaterial({ color: '#1a1816', roughness: 0.7 }), 0, 3.85, -Wr / 2 + 2.2));
      const off = [0, 1, 2, 3, 4].map((i) => ({ x: -6 + i * 3, z: -Wr / 2 + 1.2, y: 3.35, heading: 0, speed: 0, v: i % 2 }));
      crowdOn(world, [{ army: 'civ', pal: { tunic: '#4a5468', trousers: '#3e4658', boots: '#111', skin: '#c49a80' }, pose: 'behind', still: true }, { army: 'civ', pal: { tunic: '#3e4658', trousers: '#3e4658', boots: '#111', skin: '#d2ac96' }, pose: 'stand', still: true }], off);
      // plotters round the table, reaching with their rakes
      const wa = { tunic: '#4e586c', trousers: '#4e586c', boots: '#111', skin: '#e0bca6', hair: '#4a3a2a', dress: true };
      const pl = [];
      for (let i = 0; i < 16; i++) {
        const side = i % 4;
        const u = (Math.floor(i / 4) + 0.5) / 4;
        const x = side < 2 ? (u - 0.5) * tL : (side === 2 ? -1 : 1) * (tL / 2 + 0.6);
        const z = side < 2 ? (side === 0 ? -1 : 1) * (tW / 2 + 0.6) : (u - 0.5) * tW;
        pl.push({ x, z, heading: Math.atan2(-x, -z), speed: 0, v: i % 2 });
      }
      crowdOn(world, [{ army: 'civ', pal: wa, pose: 'reach', still: true }, { army: 'civ', pal: wa, pose: 'stand', still: true }], pl);
      const rake = new T.InstancedMesh(new T.CylinderGeometry(0.012, 0.012, 1.8, 5), new T.MeshStandardMaterial({ color: '#1a1410', roughness: 0.6 }), pl.length);
      pl.forEach((q, i) => {
        const dir = new T.Vector3(-q.x, 0, -q.z).normalize();
        const m = new T.Matrix4().compose(new T.Vector3(q.x + dir.x * 1.0, 1.02, q.z + dir.z * 1.0), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dir.x, -0.3, dir.z).normalize()), new T.Vector3(1, 1, 1));
        rake.setMatrixAt(i, m);
      });
      add(rake);
    }
    // ---- a ship's bridge: windows onto a grey sea
    if (ship) {
      W3.skyDome(world, 'overcast', { seed: info.seed % 97 });
      world.scene.background = null;
      world.scene.fog = new T.FogExp2(new T.Color('#4a525a'), 0.004);
      const sea = add(new T.Mesh(new T.PlaneGeometry(2000, 2000), new T.MeshStandardMaterial({ color: '#1c2428', roughness: 0.3, metalness: 0.2 })));
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -18;
      const steel = new T.MeshStandardMaterial({ color: '#4a4e50', roughness: 0.6, metalness: 0.4 });
      add(W3.box(Lr, 1.1, 0.2, steel, 0, 0.55, -Wr / 2));
      add(W3.box(Lr, 0.8, 0.2, steel, 0, Hr - 0.4, -Wr / 2));
      for (let i = 0; i <= 8; i++) add(W3.box(0.14, Hr - 1.9, 0.14, steel, -Lr / 2 + (i * Lr) / 8, 1.1 + (Hr - 1.9) / 2, -Wr / 2));
      wallAt(Wr, Hr, -Lr / 2, 0, Math.PI / 2).material = steel;
      wallAt(Wr, Hr, Lr / 2, 0, -Math.PI / 2).material = steel;
      const bin = add(W3.cyl(0.3, 0.4, 1.2, new T.MeshStandardMaterial({ color: '#8a6a3a', roughness: 0.3, metalness: 0.8 }), 16));
      bin.position.set(0, 0.6, -1.5);
      world.sun([0.3, 0.5, -1], '#c8d0d8', 1.6, { shadows: true, extent: 12 });
      world.hemi.color.set('#9aa4ae');
      world.hemi.intensity = 1.1;
    }
    // ---- a command tent
    if (tent) {
      const canvasM = new T.MeshStandardMaterial({ color: '#6a5a3c', roughness: 1, side: T.DoubleSide });
      const roof = new T.Mesh(new T.CylinderGeometry(Wr / 2, Wr / 2, Lr, 4, 1, true, 0, Math.PI), canvasM);
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.5);
      roof.position.y = Hr;
      add(roof);
    }
    // ---- people round the table (named figures where known)
    const chars = (info.chars || []).slice(0, ship ? 4 : 6);
    if (!plot && chars.length && W3.cast) {
      const list = chars.map((id, i) => {
        const n = chars.length;
        const a = ship ? 0 : ((i + 0.5) / n) * Math.PI * 1.2 + Math.PI * 0.9;
        const x = ship ? -2.4 + i * 1.6 : Math.cos(a) * (tL / 2 + 0.55);
        const z = ship ? -1.2 - (i % 2) * 0.8 : Math.sin(a) * (tW / 2 + 0.55);
        return { id, x, z, heading: ship ? Math.PI : Math.atan2(-x, -z), pose: i === 0 ? 'gesture' : i % 2 ? 'behind' : 'stand' };
      });
      world.cast = W3.cast(world, list);
      world.castList = list;
    }
    // ---- light: lamps over the table, smoke in the beams
    const lampC = info.lamp || '#ffc27a';
    if (!ship) {
      const nL = plot ? 4 : 2;
      for (let i = 0; i < nL; i++) {
        const x = nL === 1 ? 0 : (-0.5 + i / (nL - 1)) * tL * 0.6;
        const L = new T.SpotLight(lampC, (plot ? 1.3 : 1.15) * Math.pow(Hr - 1.2 - tH, 2) * (plot ? 1.4 : 1), 0, plot ? 0.95 : 0.9, 0.85, 2);
        L.position.set(x, Hr - 1.2, 0);
        L.target.position.set(x, 0, 0);
        L.castShadow = i === 0;
        L.shadow.mapSize.set(1024, 1024);
        L.shadow.bias = -0.0005;
        add(L);
        add(L.target);
        const shade = add(new T.Mesh(new T.ConeGeometry(0.34, 0.3, 24, 1, true), new T.MeshStandardMaterial({ color: '#1f3a28', roughness: 0.3, side: T.DoubleSide })));
        shade.position.set(x, Hr - 1.05, 0);
        add(new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 1.05, 4), new T.MeshStandardMaterial({ color: '#111' }))).position.set(x, Hr - 0.5, 0);
        const bulb = add(new T.Mesh(new T.SphereGeometry(0.07, 12, 8), new T.MeshBasicMaterial({ color: '#fff0d0' })));
        bulb.position.set(x, Hr - 1.18, 0);
      }
      // light thrown back up off the map onto faces and uniforms, and a little on the walls
      const fill = new T.PointLight(lampC, plot ? 60 : 22, 0, 2);
      fill.position.set(0, tH + 0.35, 0);
      add(fill);
      const wallWash = new T.PointLight('#8a7a64', plot ? 40 : 14, 0, 2);
      wallWash.position.set(0, Hr - 0.4, Wr * 0.2);
      add(wallWash);
    }
    W3.particles(world, {
      count: 40,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const life = 9;
        const ph = ((t * 0.5 + hh(i) * life) % life) / life;
        out.x = (hh(i * 3) - 0.5) * tL * 0.9 + Math.sin(t * 0.2 + i) * 0.3;
        out.y = 1.6 + ph * (Hr - 1.8);
        out.z = (hh(i * 5) - 0.5) * tW;
        out.w = out.h = 0.8 + ph * 1.6;
        out.r = out.g = 0.45;
        out.b = 0.42;
        out.a = Math.sin(ph * Math.PI) * 0.06;
        out.rot = i + ph;
      },
    });
    const R = Math.max(tL, tW);
    world.camFn = (t, c) => {
      const k = world.dur ? clamp(t / world.dur) : 0;
      if (ship) {
        // from the back of the bridge toward the windows: officers against the grey sea
        c.position.set(lerp(2.2, 1.4, sstep(0, 1, k)), 1.72, lerp(2.6, 1.8, sstep(0, 1, k)));
        c.lookAt(-0.4, 1.55, -Wr / 2);
        return;
      }
      const a = lerp(-0.55, -0.25, sstep(0, 1, k));
      const d = plot ? R * 0.9 : ship ? 4.2 : R * 1.05;
      c.position.set(Math.sin(a) * d, plot ? 5.2 : ship ? 1.7 : 2.05, Math.cos(a) * d + (ship ? -1 : 0.6));
      c.lookAt(0, ship ? 1.6 : tH + 0.45, ship ? -Wr / 2 : -0.3);
    };
    return world;
  }
  if (K.warroom) {
    const flatWar = K.__flatWar || K.warroom;
    K.__flatWar = flatWar;
    K.warroom = function (scene, film) {
      const shot = flatWar(scene, film);
      if (!use3D() || !shot.segAt || !shot.info3d) return shot;
      const draw2d = shot.draw;
      const key = 'war|' + film.id + '|' + shot.info3d.seed;
      const year = +(film.id || '1941').slice(0, 4) || 1941;
      const getWorld = () => W3.cached(key, () => warWorld(Object.assign({ year }, shot.info3d)));
      // close-ups: the war room itself behind the speaker, out of focus
      function closePlate(S, t, info, seg) {
        const world = getWorld();
        const L = world.castList || [];
        const i = L.findIndex((c) => c.id === seg.who);
        const c = i >= 0 ? L[i] : null;
        const hide = c && world.cast && world.cast[i] ? world.cast[i].holder : null;
        const head = c ? new T.Vector3(c.x, 1.62, c.z) : new T.Vector3(0, 1.6, 2.5);
        const hd = c ? c.heading : Math.PI;
        const fwd = new T.Vector3(Math.sin(hd), 0, Math.cos(hd));
        // a diagonal single: the lit table and the others fill the background beside the speaker
        const side = new T.Vector3(fwd.z, 0, -fwd.x);
        const cam = head.clone().addScaledVector(fwd, 2.3).addScaledVector(side, 1.1);
        const look = head.clone().addScaledVector(fwd, 0.6).addScaledVector(side, -1.8);
        look.y = 1.05;
        const fcam = world.camFn;
        world.camFn = (tt, cc) => {
          cc.position.copy(cam);
          cc.lookAt(look);
        };
        if (hide) hide.visible = false;
        const cv = world.render(t, S.pw, S.ph);
        if (hide) hide.visible = true;
        world.camFn = fcam;
        S.layer({ d: 0.2, blur: 0.85 }, (g) => {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height);
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(0, 0, g.canvas.width, g.canvas.height);
        });
        return true;
      }
      shot.draw = (S, t, info) => {
        const seg = shot.segAt(info, t);
        if (seg.type === 'wide') {
          const world = getWorld();
          world.dur = info.dur;
          const cv = world.render(t, S.pw, S.ph);
          S.screen((g) => g.drawImage(cv, 0, 0, W, H));
          return;
        }
        if (seg.type === 'close') {
          let ok = false;
          try {
            ok = closePlate(S, t, info, seg);
          } catch (e) {
            ok = false;
          }
          if (ok) {
            const SH = NF.shots, bg = SH.closeBg;
            SH.closeBg = () => {};
            try {
              return draw2d(S, t, info);
            } finally {
              SH.closeBg = bg;
            }
          }
        }
        return draw2d(S, t, info);
      };
      return shot;
    };
  }
  // exported helpers make sure three.js is bound before they run
  const ready = (fn) => (...a) => ((T = W3.T()), fn(...a));
  NF.STREET3D = { SCENES, mk };
  Object.entries({ building, street, car, tram, handcart, flagMesh, banner, rubble, bareTree, leafyTrees, grassMat, sky, lampLights, civVariants, materials, surfMat, envFor, signTexture, camPath, lateSmoke, crowdOn, tint, boxG }).forEach(([k, fn]) => (NF.STREET3D[k] = ready(fn)));
  K.street = function (scene, film) {
    return use3D() ? streetScene(scene, film) : flat(scene, film);
  };
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.street = true;
})();
