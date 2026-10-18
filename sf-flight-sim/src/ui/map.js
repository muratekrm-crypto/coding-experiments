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

// constant dash patterns / fonts / label options (no per-redraw arrays or strings)
const DASH = [4, 4];
const RING_DASH = [5, 5];
const NO_DASH = [];
const NORTH_FONT = `800 10px ${HUD_FONT}`;
const LABEL_OPTS = {
  width: 0,
  height: 0,
  reserved: null,
  pad: 2,
  set(W, H, res) {
    this.width = W;
    this.height = H;
    this.reserved = res;
    return this;
  },
};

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
  const lastTrail = { x: 0, z: 0, set: false };
  let trailPath = null; // Path2D of the trail in world metres, rebuilt when a point is added
  let trailDirty = true;
  let rect = { x: 0, y: 0, w: 200, h: 200 };
  let bridges = null; // [{ path: Path2D (world metres), color, width (m) }] — lazily from refData / bridgePaths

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

  const ctr = { x: 0, z: 0 };
  function center() {
    const p = ctx.aircraft?.state?.position;
    if (api.mode === 'large' && pan) return pan;
    ctr.x = p?.x ?? 0;
    ctr.z = p?.z ?? 0;
    return ctr;
  }

  // --- drawing ---------------------------------------------------------------------------------------
  // The map redraws 15× (small) / 30× (large) a second: label items, ids, airport anchors and the
  // world-space paths (bridges, trail) are cached or pooled so a redraw allocates next to nothing.
  const measureCache = new Map(); // font -> Map(text -> width)
  function measure(textStr, f) {
    let m = measureCache.get(f);
    if (!m) measureCache.set(f, (m = new Map()));
    let w = m.get(textStr);
    if (w === undefined) {
      g.font = f;
      w = g.measureText(textStr).width;
      if (m.size > 400) m.clear();
      m.set(textStr, w);
    }
    return w;
  }

  const labelItems = [];
  const itemPool = [];
  function labelItem(id, x, y, w, hh, priority, r, textStr, f, kind, dot) {
    let it = itemPool[labelItems.length];
    if (!it) itemPool.push((it = { id: '', x: 0, y: 0, w: 0, h: 0, priority: 0, r: 0, text: '', font: '', kind: '', dot: false, prefer: undefined }));
    it.id = id;
    it.x = x;
    it.y = y;
    it.w = w;
    it.h = hh;
    it.priority = priority;
    it.r = r;
    it.text = textStr;
    it.font = f;
    it.kind = kind;
    it.dot = dot;
    it.prefer = lastSides.get(id);
    labelItems.push(it);
    return it;
  }
  /** Stable string ids per traffic callsign / landmark (no string building per redraw). */
  const idCache = new Map();
  const cachedId = (prefix, key) => {
    let m = idCache.get(prefix);
    if (!m) idCache.set(prefix, (m = new Map()));
    let s = m.get(key);
    if (s === undefined) {
      if (m.size > 300) m.clear();
      s = `${prefix}:${key}`;
      m.set(key, s);
    }
    return s;
  };
  // airport label anchors (mean of the runway midpoints), rebuilt when the runway list changes
  let apRunways = null;
  const apAnchors = [];
  function airportAnchors(rwys) {
    if (rwys === apRunways) return apAnchors;
    apRunways = rwys;
    apAnchors.length = 0;
    const by = new Map();
    for (const r of rwys) {
      if (!r?.threshold || !r.end || !r.airport) continue;
      const ap = by.get(r.airport) ?? { code: r.airport, id: `ap:${r.airport}`, n: 0, x: 0, z: 0 };
      ap.n++;
      ap.x += (r.threshold.x + r.end.x) / 2;
      ap.z += (r.threshold.z + r.end.z) / 2;
      by.set(r.airport, ap);
    }
    for (const ap of by.values()) apAnchors.push({ code: ap.code, id: ap.id, x: ap.x / ap.n, z: ap.z / ap.n });
    return apAnchors;
  }
  const reserved = [];
  const resPool = [];
  function reserve(x, y, w, hh) {
    let r = resPool[reserved.length];
    if (!r) resPool.push((r = { x: 0, y: 0, w: 0, h: 0 }));
    r.x = x;
    r.y = y;
    r.w = w;
    r.h = hh;
    reserved.push(r);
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

  const large = { x: 0, y: 0, w: 0, h: 0 };
  function largeRect() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const w = Math.round(Math.min(W - 32, 1180));
    const hh = Math.round(Math.min(H - 32, 820));
    large.x = Math.round((W - w) / 2);
    large.y = Math.round((H - hh) / 2);
    large.w = w;
    large.h = hh;
    return large;
  }

  /** Canvas transform that maps world metres (x east, z south) onto the map for Path2D geometry. */
  function worldTransform(c, mpp, W, H) {
    const k = dpr / mpp;
    g.setTransform(k, 0, 0, k, dpr * (W / 2 - c.x / mpp), dpr * (H / 2 - c.z / mpp));
  }

  function draw() {
    resizeCanvas();
    const isLarge = api.mode === 'large';
    const W = cssW;
    const H = cssH;
    const mpp = ZOOMS[isLarge ? zoomLarge : zoomSmall];
    const c = center();
    const cx = c.x;
    const cz = c.z;
    const sx = (x) => (x - cx) / mpp + W / 2;
    const sy = (z) => (z - cz) / mpp + H / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b1a28';
    g.fillRect(0, 0, W, H);
    // imagery (20 m base; the 10 m core imagery is streamed in when zoomed in)
    if (!img && !imgIsFallback && ctx.world?.terrain) terrainFallback();
    if (img) drawImg(img, imgBounds, c, mpp, W, H, sx, sy);
    if (mpp <= 16 && !imgIsFallback) {
      if (hiState === 'none') loadHi();
      if (hiImg) drawImg(hiImg, hiBounds, c, mpp, W, H, sx, sy);
    }
    // subtle grid every 5 km on the large map
    if (isLarge) {
      g.strokeStyle = 'rgba(255,255,255,0.05)';
      g.lineWidth = 1;
      const step = 5000;
      g.beginPath();
      for (let x = Math.ceil((cx - (W / 2) * mpp) / step) * step; x < cx + (W / 2) * mpp; x += step) {
        g.moveTo(Math.round(sx(x)) + 0.5, 0);
        g.lineTo(Math.round(sx(x)) + 0.5, H);
      }
      for (let z = Math.ceil((cz - (H / 2) * mpp) / step) * step; z < cz + (H / 2) * mpp; z += step) {
        g.moveTo(0, Math.round(sy(z)) + 0.5);
        g.lineTo(W, Math.round(sy(z)) + 0.5);
      }
      g.stroke();
    }
    // bridges (the Sentinel-2 imagery has them painted out)
    drawBridges(c, mpp, W, H);
    // runways
    const rwys = ui.runways();
    for (let i = 0; i < rwys.length; i++) {
      const r = rwys[i];
      if (!r?.threshold || !r.end) continue;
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
        g.setLineDash(DASH);
        g.beginPath();
        g.moveTo(sx(r.threshold.x), sy(r.threshold.z));
        g.lineTo(sx(r.end.x), sy(r.end.z));
        g.stroke();
        g.setLineDash(NO_DASH);
      }
    }
    // mission course
    const course = ui.mission?.mapCourse?.();
    if (course?.rings?.length) {
      const rings = course.rings;
      g.setLineDash(RING_DASH);
      g.strokeStyle = 'rgba(255, 140, 110, 0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = 0; i < rings.length; i++) {
        if (i) g.lineTo(sx(rings[i].x), sy(rings[i].z));
        else g.moveTo(sx(rings[i].x), sy(rings[i].z));
      }
      g.stroke();
      g.setLineDash(NO_DASH);
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const st = course.states?.[i] ?? 'todo';
        const rad = Math.max(3.5, Math.min(7, r.radius / mpp));
        g.beginPath();
        g.arc(sx(r.x), sy(r.z), rad, 0, Math.PI * 2);
        g.lineWidth = 2;
        g.strokeStyle = st === 'next' ? '#ff5a3c' : st === 'hit' ? '#43e08b' : st === 'miss' ? 'rgba(255,70,54,0.6)' : 'rgba(200,236,255,0.85)';
        g.fillStyle = st === 'next' ? 'rgba(255,90,60,0.35)' : 'rgba(0,0,0,0.25)';
        g.fill();
        g.stroke();
      }
    }
    // trail (a world-space Path2D rebuilt only when a point is added) + the live segment to the aircraft
    const pp = ctx.aircraft?.state?.position;
    if (trailN > 1) {
      if (trailDirty || !trailPath) {
        trailPath = new Path2D();
        for (let k = 0; k < trailN; k++) {
          const idx = (trailHead - trailN + k + TRAIL_MAX) % TRAIL_MAX;
          if (k === 0) trailPath.moveTo(trail[idx * 2], trail[idx * 2 + 1]);
          else trailPath.lineTo(trail[idx * 2], trail[idx * 2 + 1]);
        }
        trailDirty = false;
      }
      worldTransform(c, mpp, W, H);
      g.lineWidth = 2 * mpp;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255, 106, 77, 0.75)';
      g.stroke(trailPath);
      if (pp) {
        const li = (trailHead - 1 + TRAIL_MAX) % TRAIL_MAX;
        g.beginPath();
        g.moveTo(trail[li * 2], trail[li * 2 + 1]);
        g.lineTo(pp.x, pp.z);
        g.stroke();
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = 'butt';
    }
    // AI traffic
    const traffic = ctx.ambient?.aircraft;
    labelItems.length = 0;
    if (Array.isArray(traffic)) {
      g.fillStyle = '#53d6ff';
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 1;
      for (let i = 0; i < traffic.length; i++) {
        const a = traffic[i];
        if (!a || !Number.isFinite(a.x)) continue;
        const px = sx(a.x);
        const py = sy(a.z);
        if (px < -10 || py < -10 || px > W + 10 || py > H + 10) continue;
        const hr = ((a.heading ?? 0) * Math.PI) / 180;
        const cs = Math.cos(hr);
        const sn = Math.sin(hr);
        // rotated dart (no save/restore)
        g.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * px, dpr * py);
        g.beginPath();
        g.moveTo(0, -5.5);
        g.lineTo(4, 4);
        g.lineTo(0, 2);
        g.lineTo(-4, 4);
        g.closePath();
        g.fill();
        g.stroke();
        if (isLarge && a.callsign) {
          const f = FONTS.traffic;
          labelItem(cachedId('ai', a.callsign), px, py, measure(a.callsign, f) + 6, 13, 5, 5, a.callsign, f, 'traffic', false);
        }
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    // labels: places, airports, landmarks
    const lang = ui.lang();
    for (let i = 0; i < PLACES.length; i++) {
      const p = PLACES[i];
      if (!isLarge && p.size !== 'city' && mpp > 20) continue;
      const label = p.key ? t(p.key) : p.name;
      const f = FONTS[p.size];
      labelItem(p.id, sx(p.x), sy(p.z), measure(label, f) + 6, p.size === 'city' ? 17 : 15, p.priority, p.size === 'water' ? -4 : 2, label, f, p.size, p.size !== 'water');
    }
    const aps = airportAnchors(rwys);
    for (let i = 0; i < aps.length; i++) {
      const ap = aps[i];
      const f = FONTS.airport;
      labelItem(ap.id, sx(ap.x), sy(ap.z), measure(ap.code, f) + 8, 16, 100, 6, ap.code, f, 'airport', false);
    }
    const lms = ctx.landmarks?.list;
    if (Array.isArray(lms)) {
      for (let i = 0; i < lms.length; i++) {
        const lm = lms[i];
        if (!lm || !Number.isFinite(lm.x)) continue;
        const label = typeof lm.name === 'object' ? lm.name[lang] ?? lm.name.en : lm.name ?? lm.id;
        if (!label) continue;
        const f = FONTS.landmark;
        labelItem(cachedId('lm', lm.id ?? label), sx(lm.x), sy(lm.z), measure(label, f) + 6, 14, 70 + Math.min(25, (lm.height ?? 0) / 15), 3, label, f, 'landmark', true);
      }
    }
    // keep the player arrow and the map controls clear
    reserved.length = 0;
    if (pp) reserve(sx(pp.x) - 12, sy(pp.z) - 12, 24, 24);
    reserve(W - (isLarge ? 54 : 36), 0, isLarge ? 54 : 36, isLarge ? 180 : 40);
    if (isLarge) {
      reserve(0, H - 46, 360, 46); // legend
      reserve(0, 0, 290, 48); // title
      reserve(W - 150, H - 40, 150, 40); // scale
    } else {
      reserve(0, H - 26, 80, 26);
      reserve(0, 0, 26, 34);
    }
    const placed = placeLabels(labelItems, LABEL_OPTS.set(W, H, reserved));
    if (lastSides.size > 600) lastSides.clear();
    g.textBaseline = 'middle';
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const it = p.item;
      lastSides.set(it.id, p.side);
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
    // player arrow
    if (pp) {
      const hr = ((ctx.aircraft.state.heading ?? 0) * Math.PI) / 180;
      const cs = Math.cos(hr);
      const sn = Math.sin(hr);
      g.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * sx(pp.x), dpr * sy(pp.z));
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
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    // north arrow
    g.font = NORTH_FONT;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    const nx = isLarge ? 30 : 13;
    const ny = isLarge ? 66 : 14;
    if (isLarge) {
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

  /** Draws the part of an imagery canvas `im` (covering bounds `b`) that is inside the map view. */
  function drawImg(im, b, c, mpp, W, H, sx, sy) {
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
  }

  /**
   * Bridge decks as world-space Path2D polylines: the landmarks reference data (Golden Gate in
   * International Orange, the rest steel grey), or the landmarks system's traffic lanes when the
   * reference data is missing. Built once.
   */
  function bridgeLines() {
    if (bridges) return bridges;
    const out = [];
    const add = (pts, color, width) => {
      if (!Array.isArray(pts) || pts.length < 2) return;
      const path = new Path2D();
      let ok = true;
      pts.forEach((p, i) => {
        const x = Array.isArray(p) ? p[0] : p?.x;
        const z = Array.isArray(p) ? p[1] : p?.z;
        if (!Number.isFinite(x) || !Number.isFinite(z)) ok = false;
        else if (i) path.lineTo(x, z);
        else path.moveTo(x, z);
      });
      if (ok) out.push({ path, color, width });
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

  function drawBridges(c, mpp, W, H) {
    const lines = bridgeLines();
    if (!lines.length) return;
    worldTransform(c, mpp, W, H);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < lines.length; i++) {
        const b = lines[i];
        const w = Math.max(2, b.width / mpp); // CSS px
        g.lineWidth = (pass === 0 ? w + 2 : w) * mpp; // the transform scales by 1 / mpp
        g.strokeStyle = pass === 0 ? 'rgba(6, 10, 16, 0.7)' : b.color;
        g.stroke(b.path);
      }
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    if (lastTrail.set && Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) > 3000) trailN = 0; // teleported
    if (trailT < 1 && lastTrail.set && Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) < 80) return;
    trailT = 0;
    trail[trailHead * 2] = p.x;
    trail[trailHead * 2 + 1] = p.z;
    trailHead = (trailHead + 1) % TRAIL_MAX;
    trailN = Math.min(trailN + 1, TRAIL_MAX);
    lastTrail.x = p.x;
    lastTrail.z = p.z;
    lastTrail.set = true;
    trailDirty = true;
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
      lastTrail.set = false;
      trailDirty = true;
    },
    refreshText() {
      root.setAttribute('aria-label', t('map.title'));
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
