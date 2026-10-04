// Moving map (M: small ↔ large, Shift+M: hide): Sentinel-2 imagery (imagery-base.jpg), runways,
// collision-aware labels, player arrow + trail, AI traffic, mission rings, zoom (buttons / wheel /
// keys) and drag-to-pan on the large map. North-up.
import { h } from './dom.js';
import { placeLabels } from './labels.js';
import { WORLD_BOUNDS, latLonToLocal } from '../core/geo.js';
import { HUD_FONT } from './hud.js';
import { isMetric } from './format.js';

const ZOOMS = [6, 10, 16, 25, 40, 64, 100]; // metres per CSS px
const TRAIL_MAX = 900;

const PLACES = [
  { id: 'sf', name: 'San Francisco', lat: 37.7775, lon: -122.4310, priority: 95, size: 'city' },
  { id: 'oak', name: 'Oakland', lat: 37.8044, lon: -122.2712, priority: 85, size: 'city' },
  { id: 'berkeley', name: 'Berkeley', lat: 37.8715, lon: -122.273, priority: 60, size: 'town' },
  { id: 'alameda', name: 'Alameda', lat: 37.7652, lon: -122.2416, priority: 55, size: 'town' },
  { id: 'sausalito', name: 'Sausalito', lat: 37.8591, lon: -122.4853, priority: 58, size: 'town' },
  { id: 'tiburon', name: 'Tiburon', lat: 37.8735, lon: -122.4566, priority: 45, size: 'town' },
  { id: 'daly', name: 'Daly City', lat: 37.6879, lon: -122.4702, priority: 50, size: 'town' },
  { id: 'ssf', name: 'South San Francisco', lat: 37.6547, lon: -122.4077, priority: 40, size: 'town' },
  { id: 'sanbruno', name: 'San Bruno', lat: 37.6305, lon: -122.4111, priority: 30, size: 'town' },
  { id: 'millvalley', name: 'Mill Valley', lat: 37.906, lon: -122.545, priority: 35, size: 'town' },
  { id: 'sanleandro', name: 'San Leandro', lat: 37.7249, lon: -122.1561, priority: 30, size: 'town' },
  { id: 'pacifica', name: 'Pacifica', lat: 37.6138, lon: -122.4869, priority: 35, size: 'town' },
  { id: 'bay', key: 'map.bay', lat: 37.705, lon: -122.29, priority: 20, size: 'water' },
  { id: 'pacific', key: 'map.pacific', lat: 37.72, lon: -122.585, priority: 20, size: 'water' },
].map((p) => ({ ...p, ...latLonToLocal(p.lat, p.lon) }));

const FONTS = {
  city: `700 13px ${HUD_FONT}`,
  town: `600 11px ${HUD_FONT}`,
  water: `italic 500 11px ${HUD_FONT}`,
  landmark: `600 10.5px ${HUD_FONT}`,
  airport: `800 11px ${HUD_FONT}`,
  traffic: `600 9px ${HUD_FONT}`,
};

export function createMap(ui) {
  const { ctx, t } = ui;
  const canvas = h('canvas', { class: 'sfui-map-canvas', 'aria-hidden': 'true' });
  const g = canvas.getContext('2d');
  const btn = (cls, label, onClick, html) => h('button', { class: `sfui-map-btn ${cls}`, type: 'button', 'aria-label': label, title: label, onClick, html });
  const zoomIn = btn('zin', t('map.zoomIn'), () => zoom(-1), '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10"/></svg>');
  const zoomOut = btn('zout', t('map.zoomOut'), () => zoom(1), '<svg viewBox="0 0 16 16"><path d="M3 8h10"/></svg>');
  const expand = btn('exp', t('map.expand'), () => api.setMode(api.mode === 'large' ? 'small' : 'large'), '<svg viewBox="0 0 16 16"><path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9"/></svg>');
  const recenter = btn('ctr', t('map.recenter'), () => {
    pan = null;
  }, '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="3"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/></svg>');
  const legend = h('div', { class: 'sfui-map-legend' });
  const scaleEl = h('div', { class: 'sfui-map-scale' }, h('span', { class: 'bar' }), h('span', { class: 'txt' }));
  const titleEl = h('div', { class: 'sfui-map-title' });
  const root = h('div', { class: 'sfui-map small', role: 'img', 'aria-label': t('map.title') }, canvas, titleEl, h('div', { class: 'sfui-map-ctrls' }, zoomIn, zoomOut, recenter, expand), legend, scaleEl);
  root.addEventListener('click', (e) => {
    if (api.mode === 'small' && e.target === canvas) api.setMode('large');
  });

  let img = null; // tinted canvas of the imagery (or terrain fallback)
  let imgBounds = WORLD_BOUNDS;
  let imgIsFallback = false;
  let meta = null; // imagery.json
  let hiImg = null; // 10 m imagery over HI_BOUNDS, loaded on demand when zoomed in
  let hiBounds = null;
  let hiState = 'none'; // none | loading | ready | failed
  let zoomSmall = 4;
  let zoomLarge = 5;
  let pan = null; // {x,z} when the large map is dragged away from the player
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let acc = 0;
  let lastSides = new Map();
  const trail = new Float32Array(TRAIL_MAX * 2);
  let trailN = 0;
  let trailHead = 0;
  let trailT = 0;
  let lastTrail = null;
  let rect = { x: 0, y: 0, w: 200, h: 200 };
  const measureCache = new Map();
  let bridges = null; // [{ pts: Float32Array [x,z,…], color, width (m) }] — lazily from refData / bridgePaths

  // --- imagery --------------------------------------------------------------------------------
  let resolveReady;
  const ready = new Promise((r) => (resolveReady = r));
  async function loadImagery() {
    try {
      meta = await ctx.data.json('imagery.json').catch(() => null);
      const base = meta?.base;
      const file = base?.file ?? 'imagery-base.jpg';
      const bmp = await ctx.data.bitmap(file);
      if (base?.bounds && Number.isFinite(base.bounds.minX)) imgBounds = base.bounds;
      img = tint(bmp);
      bmp.close?.();
      imgIsFallback = false;
      api.dirty = true;
    } catch {
      img = null; // fall back to the terrain-rendered map when terrain appears
    }
    resolveReady();
  }

  async function loadHi() {
    if (hiState !== 'none' || !meta?.hi?.file || !meta.hi.bounds) return;
    hiState = 'loading';
    try {
      const bmp = await ctx.data.bitmap(meta.hi.file);
      hiImg = tint(bmp, 4096);
      hiBounds = meta.hi.bounds;
      bmp.close?.();
      hiState = 'ready';
      api.dirty = true;
    } catch {
      hiState = 'failed';
    }
  }

  function tint(src, maxSide = 2048) {
    const k = Math.min(1, maxSide / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * k);
    c.height = Math.round(src.height * k);
    const cg = c.getContext('2d');
    cg.filter = 'saturate(0.95) brightness(0.95) contrast(1.05)';
    cg.drawImage(src, 0, 0, c.width, c.height);
    cg.filter = 'none';
    cg.fillStyle = 'rgba(8, 14, 24, 0.14)';
    cg.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /** Shaded-relief stand-in rendered from ctx.world.terrain when the imagery is missing. */
  function terrainFallback() {
    const tr = ctx.world?.terrain;
    if (!tr?.getHeight) return;
    const b = tr.bounds ?? WORLD_BOUNDS;
    const W = 360;
    const H = Math.round((W * (b.maxZ - b.minZ)) / (b.maxX - b.minX));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cg = c.getContext('2d');
    const id = cg.createImageData(W, H);
    const dx = (b.maxX - b.minX) / W;
    const dz = (b.maxZ - b.minZ) / H;
    for (let j = 0; j < H; j++) {
      const z = b.minZ + (j + 0.5) * dz;
      for (let i = 0; i < W; i++) {
        const x = b.minX + (i + 0.5) * dx;
        const hgt = tr.getHeight(x, z);
        const o = (j * W + i) * 4;
        if (tr.isWater?.(x, z) || hgt < 0.3) {
          const d = Math.min(1, Math.max(0, -hgt / 40));
          id.data[o] = 16 - d * 6;
          id.data[o + 1] = 40 - d * 12;
          id.data[o + 2] = 60 - d * 14;
        } else {
          const e = tr.getHeight(x + dx, z) - hgt;
          const s = Math.max(-1, Math.min(1, -e / (dx * 0.6)));
          const v = Math.min(1, hgt / 600);
          const base = 58 + v * 60 + s * 26;
          id.data[o] = base * 0.92;
          id.data[o + 1] = base * 1.0;
          id.data[o + 2] = base * 0.82;
        }
        id.data[o + 3] = 255;
      }
    }
    cg.putImageData(id, 0, 0);
    img = c;
    imgBounds = b;
    imgIsFallback = true;
  }

  // --- interaction -------------------------------------------------------------------------------
  function zoom(dir) {
    if (api.mode === 'large') zoomLarge = Math.max(0, Math.min(ZOOMS.length - 1, zoomLarge + dir));
    else zoomSmall = Math.max(0, Math.min(ZOOMS.length - 2, zoomSmall + dir));
    api.dirty = true;
  }
  root.addEventListener(
    'wheel',
    (e) => {
      if (api.mode !== 'large') return;
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1 : -1);
    },
    { passive: false },
  );
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (api.mode !== 'large') return;
    const c = center();
    drag = { x: e.clientX, y: e.clientY, cx: c.x, cz: c.z };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const mpp = ZOOMS[zoomLarge];
    pan = { x: drag.cx - (e.clientX - drag.x) * mpp, z: drag.cz - (e.clientY - drag.y) * mpp };
    api.dirty = true;
  });
  const endDrag = () => (drag = null);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function center() {
    const p = ctx.aircraft?.state?.position;
    if (api.mode === 'large' && pan) return pan;
    return { x: p?.x ?? 0, z: p?.z ?? 0 };
  }

  // --- drawing ---------------------------------------------------------------------------------------
  function measure(textStr, f) {
    const k = `${f}|${textStr}`;
    let w = measureCache.get(k);
    if (w == null) {
      g.font = f;
      w = g.measureText(textStr).width;
      if (measureCache.size > 400) measureCache.clear();
      measureCache.set(k, w);
    }
    return w;
  }

  function resizeCanvas() {
    const r = api.mode === 'large' ? largeRect() : rect;
    const nd = Math.min(window.devicePixelRatio || 1, 2);
    if (r.w !== cssW || r.h !== cssH || nd !== dpr) {
      cssW = r.w;
      cssH = r.h;
      dpr = nd;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
  }

  function largeRect() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const w = Math.round(Math.min(W - 32, 1180));
    const hh = Math.round(Math.min(H - 32, 820));
    return { x: Math.round((W - w) / 2), y: Math.round((H - hh) / 2), w, h: hh };
  }

  function draw() {
    resizeCanvas();
    const large = api.mode === 'large';
    const W = cssW;
    const H = cssH;
    const mpp = ZOOMS[large ? zoomLarge : zoomSmall];
    const c = center();
    const sx = (x) => (x - c.x) / mpp + W / 2;
    const sy = (z) => (z - c.z) / mpp + H / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b1a28';
    g.fillRect(0, 0, W, H);
    // imagery (20 m base; the 10 m core imagery is streamed in when zoomed in)
    if (!img && !imgIsFallback && ctx.world?.terrain) terrainFallback();
    const drawImg = (im, b) => {
      const kx = im.width / (b.maxX - b.minX);
      const kz = im.height / (b.maxZ - b.minZ);
      const cx0 = Math.max(c.x - (W / 2) * mpp, b.minX);
      const cz0 = Math.max(c.z - (H / 2) * mpp, b.minZ);
      const cx1 = Math.min(c.x + (W / 2) * mpp, b.maxX);
      const cz1 = Math.min(c.z + (H / 2) * mpp, b.maxZ);
      if (cx1 > cx0 && cz1 > cz0) {
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(im, (cx0 - b.minX) * kx, (cz0 - b.minZ) * kz, (cx1 - cx0) * kx, (cz1 - cz0) * kz, sx(cx0), sy(cz0), (cx1 - cx0) / mpp, (cz1 - cz0) / mpp);
      }
    };
    if (img) drawImg(img, imgBounds);
    if (mpp <= 16 && !imgIsFallback) {
      if (hiState === 'none') loadHi();
      if (hiImg) drawImg(hiImg, hiBounds);
    }
    // subtle grid every 5 km on the large map
    if (large) {
      g.strokeStyle = 'rgba(255,255,255,0.05)';
      g.lineWidth = 1;
      const step = 5000;
      g.beginPath();
      for (let x = Math.ceil((c.x - (W / 2) * mpp) / step) * step; x < c.x + (W / 2) * mpp; x += step) {
        g.moveTo(Math.round(sx(x)) + 0.5, 0);
        g.lineTo(Math.round(sx(x)) + 0.5, H);
      }
      for (let z = Math.ceil((c.z - (H / 2) * mpp) / step) * step; z < c.z + (H / 2) * mpp; z += step) {
        g.moveTo(0, Math.round(sy(z)) + 0.5);
        g.lineTo(W, Math.round(sy(z)) + 0.5);
      }
      g.stroke();
    }
    // bridges (the Sentinel-2 imagery has them painted out)
    drawBridges(sx, sy, mpp);
    // runways
    const rwys = ui.runways();
    const airports = new Map();
    for (const r of rwys) {
      if (!r?.threshold || !r.end) continue;
      const a = r.airport ?? '';
      const ap = airports.get(a) ?? { n: 0, x: 0, z: 0 };
      ap.n++;
      ap.x += (r.threshold.x + r.end.x) / 2;
      ap.z += (r.threshold.z + r.end.z) / 2;
      airports.set(a, ap);
      const w = Math.max(2.2, (r.widthM ?? 45) / mpp);
      g.lineCap = 'butt';
      g.strokeStyle = 'rgba(214, 222, 230, 0.92)';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(sx(r.threshold.x), sy(r.threshold.z));
      g.lineTo(sx(r.end.x), sy(r.end.z));
      g.stroke();
      if (w > 5) {
        g.strokeStyle = 'rgba(40, 46, 54, 0.9)';
        g.lineWidth = 1;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(sx(r.threshold.x), sy(r.threshold.z));
        g.lineTo(sx(r.end.x), sy(r.end.z));
        g.stroke();
        g.setLineDash([]);
      }
    }
    // mission course
    const course = ui.mission?.mapCourse?.();
    if (course?.rings?.length) {
      g.setLineDash([5, 5]);
      g.strokeStyle = 'rgba(255, 140, 110, 0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      course.rings.forEach((r, i) => (i ? g.lineTo(sx(r.x), sy(r.z)) : g.moveTo(sx(r.x), sy(r.z))));
      g.stroke();
      g.setLineDash([]);
      course.rings.forEach((r, i) => {
        const st = course.states?.[i] ?? 'todo';
        const rad = Math.max(3.5, Math.min(7, r.radius / mpp));
        g.beginPath();
        g.arc(sx(r.x), sy(r.z), rad, 0, Math.PI * 2);
        g.lineWidth = 2;
        g.strokeStyle = st === 'next' ? '#ff5a3c' : st === 'hit' ? '#43e08b' : st === 'miss' ? 'rgba(255,70,54,0.6)' : 'rgba(200,236,255,0.85)';
        g.fillStyle = st === 'next' ? 'rgba(255,90,60,0.35)' : 'rgba(0,0,0,0.25)';
        g.fill();
        g.stroke();
      });
    }
    // trail
    if (trailN > 1) {
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255, 106, 77, 0.75)';
      g.beginPath();
      for (let k = 0; k < trailN; k++) {
        const idx = (trailHead - trailN + k + TRAIL_MAX) % TRAIL_MAX;
        const px = sx(trail[idx * 2]);
        const py = sy(trail[idx * 2 + 1]);
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      const p = ctx.aircraft?.state?.position;
      if (p) g.lineTo(sx(p.x), sy(p.z));
      g.stroke();
    }
    // AI traffic
    const traffic = ctx.ambient?.aircraft;
    const labelItems = [];
    if (Array.isArray(traffic)) {
      g.fillStyle = '#53d6ff';
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 1;
      for (const a of traffic) {
        if (!a || !Number.isFinite(a.x)) continue;
        const px = sx(a.x);
        const py = sy(a.z);
        if (px < -10 || py < -10 || px > W + 10 || py > H + 10) continue;
        const hr = ((a.heading ?? 0) * Math.PI) / 180;
        g.save();
        g.translate(px, py);
        g.rotate(hr);
        g.beginPath();
        g.moveTo(0, -5.5);
        g.lineTo(4, 4);
        g.lineTo(0, 2);
        g.lineTo(-4, 4);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
        if (large && a.callsign) {
          const f = FONTS.traffic;
          labelItems.push({ id: `ai:${a.callsign}`, x: px, y: py, w: measure(a.callsign, f) + 6, h: 13, priority: 5, r: 5, text: a.callsign, font: f, kind: 'traffic' });
        }
      }
    }
    // labels: places, airports, landmarks
    const lang = ui.lang();
    for (const p of PLACES) {
      if (!large && p.size !== 'city' && mpp > 20) continue;
      const label = p.key ? t(p.key) : p.name;
      const f = FONTS[p.size];
      labelItems.push({ id: p.id, x: sx(p.x), y: sy(p.z), w: measure(label, f) + 6, h: p.size === 'city' ? 17 : 15, priority: p.priority, r: p.size === 'water' ? -4 : 2, text: label, font: f, kind: p.size, dot: p.size !== 'water' });
    }
    for (const [code, ap] of airports) {
      if (!code) continue;
      const f = FONTS.airport;
      labelItems.push({ id: `ap:${code}`, x: sx(ap.x / ap.n), y: sy(ap.z / ap.n), w: measure(code, f) + 8, h: 16, priority: 100, r: 6, text: code, font: f, kind: 'airport' });
    }
    const lms = ctx.landmarks?.list;
    if (Array.isArray(lms)) {
      for (const lm of lms) {
        if (!lm || !Number.isFinite(lm.x)) continue;
        const label = typeof lm.name === 'object' ? lm.name[lang] ?? lm.name.en : lm.name ?? lm.id;
        if (!label) continue;
        const f = FONTS.landmark;
        labelItems.push({ id: `lm:${lm.id ?? label}`, x: sx(lm.x), y: sy(lm.z), w: measure(label, f) + 6, h: 14, priority: 70 + Math.min(25, (lm.height ?? 0) / 15), r: 3, text: label, font: f, kind: 'landmark', dot: true });
      }
    }
    for (const it of labelItems) it.prefer = lastSides.get(it.id);
    // keep the player arrow and the map controls clear
    const pp = ctx.aircraft?.state?.position;
    const reserved = [];
    if (pp) reserved.push({ x: sx(pp.x) - 12, y: sy(pp.z) - 12, w: 24, h: 24 });
    reserved.push({ x: W - (large ? 54 : 36), y: 0, w: large ? 54 : 36, h: large ? 180 : 40 });
    if (large) {
      reserved.push({ x: 0, y: H - 46, w: 360, h: 46 }); // legend
      reserved.push({ x: 0, y: 0, w: 290, h: 48 }); // title
      reserved.push({ x: W - 150, y: H - 40, w: 150, h: 40 }); // scale
    } else reserved.push({ x: 0, y: H - 26, w: 80, h: 26 }, { x: 0, y: 0, w: 26, h: 34 });
    const placed = placeLabels(labelItems, { width: W, height: H, reserved, pad: 2 });
    const sides = new Map();
    g.textBaseline = 'middle';
    for (const p of placed) {
      const it = p.item;
      sides.set(it.id, p.side);
      if (it.dot) {
        g.beginPath();
        g.arc(it.x, it.y, it.kind === 'landmark' ? 2.6 : 2.2, 0, Math.PI * 2);
        g.fillStyle = it.kind === 'landmark' ? '#ffd166' : '#ffffff';
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.7)';
        g.lineWidth = 1;
        g.stroke();
      }
      g.font = it.font;
      g.textAlign = 'center';
      const tx = p.x + p.w / 2;
      const ty = p.y + p.h / 2 + 0.5;
      if (it.kind === 'airport') {
        g.beginPath();
        g.roundRect ? g.roundRect(p.x, p.y, p.w, p.h, 4) : g.rect(p.x, p.y, p.w, p.h);
        g.fillStyle = 'rgba(192, 54, 44, 0.92)';
        g.fill();
        g.fillStyle = '#fff';
        g.fillText(it.text, tx, ty);
        continue;
      }
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(4, 8, 14, 0.85)';
      g.lineJoin = 'round';
      g.strokeText(it.text, tx, ty);
      g.fillStyle = it.kind === 'water' ? 'rgba(160, 205, 235, 0.85)' : it.kind === 'traffic' ? '#9fe6ff' : it.kind === 'landmark' ? '#ffe3a3' : '#ffffff';
      g.fillText(it.text, tx, ty);
    }
    lastSides = sides;
    // player arrow
    if (pp) {
      const st = ctx.aircraft.state;
      const px = sx(pp.x);
      const py = sy(pp.z);
      g.save();
      g.translate(px, py);
      g.rotate(((st.heading ?? 0) * Math.PI) / 180);
      g.beginPath();
      g.moveTo(0, -10);
      g.lineTo(7, 8);
      g.lineTo(0, 4.5);
      g.lineTo(-7, 8);
      g.closePath();
      g.fillStyle = '#ff5a3c';
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = '#fff';
      g.stroke();
      g.restore();
    }
    // north arrow
    g.font = `800 10px ${HUD_FONT}`;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    const nx = large ? 30 : 13;
    const ny = large ? 66 : 14;
    if (large) {
      g.beginPath();
      g.arc(nx, ny + 6, 15, 0, Math.PI * 2);
      g.fillStyle = 'rgba(8, 12, 18, 0.78)';
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)';
    }
    g.fillText('N', nx, ny);
    g.beginPath();
    g.moveTo(nx, ny + 6);
    g.lineTo(nx - 3.5, ny + 14);
    g.lineTo(nx + 3.5, ny + 14);
    g.closePath();
    g.fill();
    // scale bar
    updateScale(mpp);
  }

  /**
   * Bridge decks as polylines: the landmarks reference data (Golden Gate in International Orange,
   * the rest steel grey), or the landmarks system's traffic lanes when the reference data is missing.
   */
  function bridgeLines() {
    if (bridges) return bridges;
    const out = [];
    const add = (pts, color, width) => {
      if (!Array.isArray(pts) || pts.length < 2) return;
      const a = new Float32Array(pts.length * 2);
      pts.forEach((p, i) => {
        a[i * 2] = Array.isArray(p) ? p[0] : p.x;
        a[i * 2 + 1] = Array.isArray(p) ? p[1] : p.z;
      });
      if (a.every(Number.isFinite)) out.push({ pts: a, color, width });
    };
    const ref = ui.refData;
    const steel = 'rgba(214, 220, 228, 0.95)';
    if (ref?.GG_REF?.centerline) {
      add(ref.GG_REF.centerline, '#e0523f', 27);
      add(ref.BB_REF?.upper, steel, 30);
      add(ref.BB_REF?.eastEB, steel, 30);
      add(ref.SM_REF?.a, steel, 22);
      add(ref.RSR_REF?.a, steel, 20);
      add(ref.DB_REF?.a, steel, 22);
    } else {
      const paths = ctx.landmarks?.bridgePaths;
      if (!paths) return out; // not ready yet: try again next draw
      for (const [key, bp] of Object.entries(paths)) add(bp?.lanes?.[0], /golden/i.test(key) ? '#e0523f' : steel, 25);
    }
    bridges = out;
    return out;
  }

  function drawBridges(sx, sy, mpp) {
    const lines = bridgeLines();
    if (!lines.length) return;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      for (const b of lines) {
        const w = Math.max(2, b.width / mpp);
        g.lineWidth = pass === 0 ? w + 2 : w;
        g.strokeStyle = pass === 0 ? 'rgba(6, 10, 16, 0.7)' : b.color;
        g.beginPath();
        const p = b.pts;
        g.moveTo(sx(p[0]), sy(p[1]));
        for (let i = 2; i < p.length; i += 2) g.lineTo(sx(p[i]), sy(p[i + 1]));
        g.stroke();
      }
    }
    g.lineCap = 'butt';
  }

  function updateScale(mpp) {
    const metric = isMetric(ctx.settings.units);
    const unit = metric ? 1000 : 1852;
    const targetPx = api.mode === 'large' ? 110 : 60;
    const raw = (targetPx * mpp) / unit;
    const nice = [0.25, 0.5, 1, 2, 5, 10, 20].find((n) => n >= raw * 0.7) ?? 20;
    const px = (nice * unit) / mpp;
    const bar = scaleEl.firstChild;
    bar.style.width = `${Math.round(px)}px`;
    scaleEl.lastChild.textContent = `${nice} ${metric ? 'km' : 'NM'}`;
  }

  function updateTrail(dt) {
    const st = ctx.aircraft?.state;
    if (!st?.position || dt <= 0) return;
    trailT += dt;
    const p = st.position;
    if (lastTrail && Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) > 3000) trailN = 0; // teleported
    if (trailT < 1 && lastTrail && Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) < 80) return;
    trailT = 0;
    trail[trailHead * 2] = p.x;
    trail[trailHead * 2 + 1] = p.z;
    trailHead = (trailHead + 1) % TRAIL_MAX;
    trailN = Math.min(trailN + 1, TRAIL_MAX);
    lastTrail = { x: p.x, z: p.z };
  }

  function renderLegend() {
    const items = [h('span', { class: 'lg you' }, t('map.you')), h('span', { class: 'lg ai' }, t('map.traffic')), h('span', { class: 'lg lm' }, t('map.landmarks'))];
    if (ui.mission?.active) items.push(h('span', { class: 'lg ring' }, t('map.rings')));
    legend.replaceChildren(...items);
    titleEl.replaceChildren(t('map.title'), h('span', { class: 'hint' }, ui.touch ? '' : t('map.hint')));
  }

  const api = {
    el: root,
    mode: 'small',
    dirty: true,
    visible: true,
    /** 'small' | 'large' | 'hidden' */
    setMode(m) {
      api.mode = m;
      root.classList.toggle('small', m === 'small');
      root.classList.toggle('large', m === 'large');
      root.classList.toggle('hidden', m === 'hidden');
      if (m !== 'large') pan = null;
      if (m === 'large') renderLegend();
      api.position(rect);
      api.dirty = true;
      ui.bus?.emit?.('ui:map', { mode: m });
    },
    toggleSize() {
      api.setMode(api.mode === 'large' ? 'small' : 'large');
    },
    zoom,
    /** Small-map placement from the HUD layout. */
    position(r) {
      if (r) rect = r;
      if (api.mode === 'large') {
        const L = largeRect();
        Object.assign(root.style, { left: `${L.x}px`, top: `${L.y}px`, width: `${L.w}px`, height: `${L.h}px` });
      } else {
        Object.assign(root.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
      }
    },
    resetTrail() {
      trailN = 0;
      lastTrail = null;
    },
    refreshText() {
      zoomIn.setAttribute('aria-label', t('map.zoomIn'));
      zoomIn.title = t('map.zoomIn');
      zoomOut.setAttribute('aria-label', t('map.zoomOut'));
      zoomOut.title = t('map.zoomOut');
      expand.setAttribute('aria-label', t('map.expand'));
      expand.title = t('map.expand');
      recenter.setAttribute('aria-label', t('map.recenter'));
      recenter.title = t('map.recenter');
      if (api.mode === 'large') renderLegend();
      api.dirty = true;
    },
    update(dt, show) {
      updateTrail(dt);
      if (!show || api.mode === 'hidden') return;
      acc += Math.max(dt, ctx.manual ? 1 / 60 : 0.016);
      const interval = api.mode === 'large' ? 1 / 30 : 1 / 15;
      if (acc < interval && !api.dirty) return;
      acc = 0;
      api.dirty = false;
      draw();
    },
    /** For tests: draws immediately. */
    drawNow: () => draw(),
    /** Resolves once the base imagery has loaded (or failed). */
    ready,
    get hasImagery() {
      return !!img && !imgIsFallback;
    },
  };
  loadImagery();
  return api;
}
