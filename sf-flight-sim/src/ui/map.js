// Moving map: small north-up corner map + large map (M). The base map is generated once from
// ctx.world.terrain (getHeight / isWater) into an offscreen canvas with hillshading, in time-sliced
// chunks so it never stalls a frame. Optional landcover.png tints urban/park areas.
import { h, svg } from './dom.js';
import { ICON, MAP_LABELS } from './catalog.js';
import { runwaySegments } from './runways.js';
import { WORLD_BOUNDS, NM } from '../core/geo.js';
import { clamp, distValue, distUnit } from './units.js';

const RES = 60; // meters per base-map pixel
// radius shown by the small map + range ring (per unit system)
const SMALL_RANGES = {
  imperial: [{ range: 2 * NM, ring: 1 * NM }, { range: 5 * NM, ring: 2 * NM }, { range: 10 * NM, ring: 5 * NM }],
  metric: [{ range: 4000, ring: 2000 }, { range: 10000, ring: 5000 }, { range: 20000, ring: 10000 }],
};

export function createMap(ctx, { layer, t, getRunways, onToggle }) {
  const B = ctx.world?.terrain?.bounds ?? WORLD_BOUNDS;
  const bounds = { minX: B.minX, maxX: B.maxX, minZ: B.minZ, maxZ: B.maxZ };
  const MW = Math.round((bounds.maxX - bounds.minX) / RES);
  const MH = Math.round((bounds.maxZ - bounds.minZ) / RES);

  // ---------------------------------------------------------------- base map generation
  const base = document.createElement('canvas');
  base.width = MW;
  base.height = MH;
  const bg = base.getContext('2d');
  bg.fillStyle = '#0c243e';
  bg.fillRect(0, 0, MW, MH);
  let gen = null; // generation state
  let baseReady = false;
  // landcover source: {rgba, width, height, bounds} (from the terrain system, or loaded here)
  let landcover = null;
  let landcoverTried = false;

  function tryLandcover() {
    if (landcoverTried) return;
    landcoverTried = true;
    const fromTerrain = ctx.world?.terrain?.landcover;
    if (fromTerrain?.rgba && fromTerrain.width && fromTerrain.height) {
      landcover = { rgba: fromTerrain.rgba, width: fromTerrain.width, height: fromTerrain.height, bounds: fromTerrain.bounds ?? bounds };
      return;
    }
    if (!ctx.dataUrl) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = MW;
        c.height = MH;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, MW, MH);
        landcover = { rgba: g.getImageData(0, 0, MW, MH).data, width: MW, height: MH, bounds };
        if (baseReady) startGeneration(true); // recolour with landcover
        else if (gen && gen.phase === 1) gen.row = 0; // restart colouring
      } catch {
        landcover = null;
      }
    };
    img.onerror = () => {};
    img.src = ctx.dataUrl('landcover.png');
  }

  // Generation runs in idle time (requestIdleCallback) so it neither depends on nor hurts the frame rate.
  let scheduled = false;
  const ric = window.requestIdleCallback
    ? (fn) => window.requestIdleCallback(fn, { timeout: 120 })
    : (fn) => setTimeout(() => fn({ timeRemaining: () => 8, didTimeout: true }), 16);
  function schedule() {
    if (scheduled || !gen || gen.phase >= 2) return;
    scheduled = true;
    ric((deadline) => {
      scheduled = false;
      const budget = deadline.didTimeout ? 6 : Math.max(4, Math.min(deadline.timeRemaining(), ctx.paused ? 30 : 12));
      stepGeneration(budget);
      schedule();
    });
  }

  function startGeneration(recolourOnly = false) {
    const terr = ctx.world?.terrain;
    if (!terr?.getHeight) return false;
    gen = {
      phase: recolourOnly && gen?.heights ? 1 : 0,
      row: 0,
      heights: recolourOnly && gen?.heights ? gen.heights : new Float32Array(MW * MH),
      water: recolourOnly && gen?.water ? gen.water : new Uint8Array(MW * MH),
      img: bg.createImageData(MW, MH),
      terr,
    };
    schedule();
    return true;
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  function landColour(hgt, out) {
    // muted dark-theme hypsometric tint
    const stops = [
      [0, 46, 58, 50],
      [60, 52, 66, 52],
      [200, 66, 76, 56],
      [400, 86, 86, 64],
      [700, 110, 104, 84],
      [900, 135, 128, 110],
    ];
    let i = 0;
    while (i < stops.length - 2 && hgt > stops[i + 1][0]) i++;
    const [h0, r0, g0, b0] = stops[i];
    const [h1, r1, g1, b1] = stops[i + 1];
    const tt = clamp((hgt - h0) / (h1 - h0), 0, 1);
    out[0] = lerp(r0, r1, tt);
    out[1] = lerp(g0, g1, tt);
    out[2] = lerp(b0, b1, tt);
    return out;
  }

  const col = [0, 0, 0];
  function stepGeneration(budgetMs) {
    if (!gen) return;
    const t0 = performance.now();
    const { heights, water, img, terr } = gen;
    while (performance.now() - t0 < budgetMs) {
      if (gen.phase === 0) {
        const z = bounds.minZ + (gen.row + 0.5) * RES;
        const o = gen.row * MW;
        for (let i = 0; i < MW; i++) {
          const x = bounds.minX + (i + 0.5) * RES;
          const hh = terr.getHeight(x, z);
          heights[o + i] = Number.isFinite(hh) ? hh : 0;
          water[o + i] = terr.isWater ? (terr.isWater(x, z) ? 1 : 0) : hh <= 0 ? 1 : 0;
        }
        if (++gen.row >= MH) {
          gen.phase = 1;
          gen.row = 0;
        }
      } else if (gen.phase === 1) {
        const y = gen.row;
        const d = img.data;
        let lcRow = -1;
        let lcCols = null;
        if (landcover) {
          const lb = landcover.bounds;
          const z = bounds.minZ + (y + 0.5) * RES;
          lcRow = Math.floor(((z - lb.minZ) / (lb.maxZ - lb.minZ)) * landcover.height);
          if (lcRow < 0 || lcRow >= landcover.height) lcRow = -1;
          lcCols = gen.lcCols ??= Int32Array.from({ length: MW }, (_, i) => {
            const x = bounds.minX + (i + 0.5) * RES;
            const c = Math.floor(((x - lb.minX) / (lb.maxX - lb.minX)) * landcover.width);
            return c >= 0 && c < landcover.width ? c : -1;
          });
        }
        for (let i = 0; i < MW; i++) {
          const k = y * MW + i;
          const hc = heights[k];
          const hl = heights[k - (i > 0 ? 1 : 0)];
          const hr = heights[k + (i < MW - 1 ? 1 : 0)];
          const hu = heights[k - (y > 0 ? MW : 0)];
          const hd = heights[k + (y < MH - 1 ? MW : 0)];
          // hillshade, light from the north-west
          const dx = (hr - hl) / (2 * RES);
          const dz = (hd - hu) / (2 * RES);
          const nx = -dx * 2.2;
          const nz = -dz * 2.2;
          const inv = 1 / Math.hypot(nx, 1, nz);
          const shade = clamp((nx * -0.5 + 1 * 0.7 + nz * -0.5) * inv / 0.7, 0.35, 1.45);
          const p = k * 4;
          if (water[k] && hc <= 0.5) {
            const depth = clamp(-hc / 60, 0, 1);
            d[p] = lerp(26, 12, depth);
            d[p + 1] = lerp(62, 36, depth);
            d[p + 2] = lerp(94, 62, depth);
            // shoreline glow
            const shore = !water[k - 1] || !water[k + 1] || !water[k - MW] || !water[k + MW];
            if (shore) {
              d[p] += 30;
              d[p + 1] += 45;
              d[p + 2] += 50;
            }
          } else {
            landColour(Math.max(0, hc), col);
            let r = col[0];
            let g = col[1];
            let b = col[2];
            if (lcRow >= 0 && lcCols[i] >= 0) {
              const q = (lcRow * landcover.width + lcCols[i]) * 4;
              const urban = landcover.rgba[q + 2] / 255;
              const veg = landcover.rgba[q + 1] / 255;
              r = lerp(r, 70, urban * 0.75);
              g = lerp(g, 72, urban * 0.75);
              b = lerp(b, 80, urban * 0.75);
              r = lerp(r, 44, veg * 0.4);
              g = lerp(g, 74, veg * 0.4);
              b = lerp(b, 48, veg * 0.4);
            }
            d[p] = r * shade;
            d[p + 1] = g * shade;
            d[p + 2] = b * shade;
          }
          d[p + 3] = 255;
        }
        if (++gen.row >= MH) {
          bg.putImageData(img, 0, 0);
          baseReady = true;
          gen.phase = 2;
          smallDirty = bigDirty = true;
        } else if (gen.row % 64 === 0) {
          bg.putImageData(img, 0, 0, 0, gen.row - 64, MW, 64);
        }
      } else break;
    }
  }

  // ---------------------------------------------------------------- DOM
  const smallCv = h('canvas');
  const small = h('div.sfui-minimap', { title: t('map'), onclick: () => onToggle?.() }, smallCv);
  small.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    smallZoom = clamp(smallZoom + (e.deltaY > 0 ? 1 : -1), 0, 2);
    smallDirty = true;
  }, { passive: false });
  let smallZoom = 1;
  let smallSize = 0;
  let smallDirty = true;

  let big = null;
  let bigCv = null;
  let bigDirty = true;
  const view = { cx: 0, cz: 0, mpp: 60, follow: true }; // meters per CSS pixel

  layer.appendChild(small);

  // trail
  const TRAIL_MAX = 1500;
  const trail = new Float32Array(TRAIL_MAX * 2);
  let trailLen = 0;
  let trailHead = 0;
  let lastTrail = null;
  function pushTrail(x, z) {
    trail[trailHead * 2] = x;
    trail[trailHead * 2 + 1] = z;
    trailHead = (trailHead + 1) % TRAIL_MAX;
    trailLen = Math.min(trailLen + 1, TRAIL_MAX);
  }

  function sizeCv(cv, w, hgt) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * dpr);
    const H = Math.round(hgt * dpr);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    return dpr;
  }

  // ---------------------------------------------------------------- drawing
  function drawMap(cv, cssW, cssH, cx, cz, mpp, opts) {
    const dpr = sizeCv(cv, cssW, cssH);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0c243e';
    g.fillRect(0, 0, cssW, cssH);
    const toX = (x) => cssW / 2 + (x - cx) / mpp;
    const toY = (z) => cssH / 2 + (z - cz) / mpp;
    // base image
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(base, toX(bounds.minX), toY(bounds.minZ), (bounds.maxX - bounds.minX) / mpp, (bounds.maxZ - bounds.minZ) / mpp);
    if (!baseReady) {
      g.fillStyle = 'rgba(8,12,18,0.35)';
      g.fillRect(0, 0, cssW, cssH);
    }
    if (opts.big) {
      // edge of the modelled world
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.setLineDash([6, 6]);
      g.lineWidth = 1;
      g.strokeRect(toX(bounds.minX), toY(bounds.minZ), (bounds.maxX - bounds.minX) / mpp, (bounds.maxZ - bounds.minZ) / mpp);
      g.setLineDash([]);
    }
    // graticule-ish range rings around the aircraft (small map)
    const s = ctx.aircraft?.state;
    const p = s?.position;
    // runways
    const segs = getSegs();
    for (const r of segs) {
      const w = Math.max(2.2, r.width / mpp);
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = w + 2;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(toX(r.x1), toY(r.z1));
      g.lineTo(toX(r.x2), toY(r.z2));
      g.stroke();
      g.strokeStyle = '#e6ebf0';
      g.lineWidth = w;
      g.stroke();
      if (opts.labels && mpp < 30) {
        g.font = '700 10px ui-monospace, Menlo, monospace';
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const dx = r.x2 - r.x1;
        const dz = r.z2 - r.z1;
        const L = Math.hypot(dx, dz) || 1;
        const off = 14 * mpp;
        halo(g, r.a, toX(r.x1 - (dx / L) * off), toY(r.z1 - (dz / L) * off));
        if (r.b) halo(g, r.b, toX(r.x2 + (dx / L) * off), toY(r.z2 + (dz / L) * off));
      }
    }
    // labels
    if (opts.labels) {
      const maxPri = mpp > 80 ? 1 : mpp > 35 ? 2 : 3;
      for (const L of MAP_LABELS) {
        if (L.pri > maxPri) continue;
        const x = toX(L.x);
        const y = toY(L.z);
        if (x < -80 || y < -20 || x > cssW + 80 || y > cssH + 20) continue;
        const txt = L.text.startsWith('lbl_') ? t(L.text) : L.text;
        if (L.kind === 'water') {
          g.font = `italic 600 ${opts.big ? 15 : 11}px system-ui, sans-serif`;
          g.fillStyle = 'rgba(150,190,230,0.75)';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(txt, x, y);
          continue;
        }
        const dot = L.kind === 'airport' ? '#e04a39' : L.kind === 'peak' ? '#c9b98f' : '#fff';
        g.beginPath();
        if (L.kind === 'peak') {
          g.moveTo(x, y - 4);
          g.lineTo(x + 4, y + 3);
          g.lineTo(x - 4, y + 3);
          g.closePath();
        } else g.arc(x, y, L.kind === 'airport' ? 4 : 2.6, 0, Math.PI * 2);
        g.fillStyle = dot;
        g.fill();
        g.lineWidth = 1.2;
        g.strokeStyle = 'rgba(0,0,0,0.6)';
        g.stroke();
        g.font = `${L.pri === 1 ? 700 : 600} ${opts.big ? (L.pri === 1 ? 13 : 12) : L.pri === 1 ? 11 : 10}px system-ui, sans-serif`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillStyle = L.kind === 'airport' ? '#ffb4aa' : '#f2f5f8';
        halo(g, txt, x + 7, y, true);
      }
    }
    // trail
    if (trailLen > 1) {
      g.strokeStyle = 'rgba(255,120,90,0.75)';
      g.lineWidth = 2;
      g.setLineDash([4, 4]);
      g.beginPath();
      const start = (trailHead - trailLen + TRAIL_MAX) % TRAIL_MAX;
      for (let i = 0; i < trailLen; i++) {
        const k = ((start + i) % TRAIL_MAX) * 2;
        const x = toX(trail[k]);
        const y = toY(trail[k + 1]);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      if (p) g.lineTo(toX(p.x), toY(p.z));
      g.stroke();
      g.setLineDash([]);
    }
    // aircraft
    if (p) {
      const x = toX(p.x);
      const y = toY(p.z);
      // range ring (small map)
      if (opts.ring) {
        const rr = opts.ring / mpp;
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(x, y, rr, 0, Math.PI * 2);
        g.stroke();
        g.font = '700 9.5px ui-monospace, Menlo, monospace';
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.textAlign = 'center';
        const units = ctx.settings.units;
        halo(g, `${+distValue(opts.ring, units).toFixed(1)} ${distUnit(units)}`, x, y - rr + 9);
      }
      g.save();
      g.translate(x, y);
      g.rotate(((s.heading ?? 0) * Math.PI) / 180);
      const sc = opts.big ? 1.25 : 1;
      g.scale(sc, sc);
      g.beginPath();
      g.moveTo(0, -12);
      g.lineTo(8, 9);
      g.lineTo(0, 5);
      g.lineTo(-8, 9);
      g.closePath();
      g.fillStyle = '#e04a39';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#fff';
      g.stroke();
      g.restore();
    }
    // north indicator
    g.save();
    g.translate(cssW - 18, 18);
    g.fillStyle = 'rgba(8,12,18,0.6)';
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e04a39';
    g.beginPath();
    g.moveTo(0, -8);
    g.lineTo(4, 1);
    g.lineTo(-4, 1);
    g.closePath();
    g.fill();
    g.font = '800 8px system-ui, sans-serif';
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', 0, 5.5);
    g.restore();
    if (!baseReady && opts.big) {
      g.font = '600 13px system-ui, sans-serif';
      g.fillStyle = '#cfd8e3';
      g.textAlign = 'center';
      g.fillText(t('map_building'), cssW / 2, cssH - 24);
    }
  }

  function halo(g, txt, x, y, keepAlign) {
    if (!keepAlign) g.textAlign = 'center';
    const fill = g.fillStyle;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(6,10,16,0.85)';
    g.lineJoin = 'round';
    g.strokeText(txt, x, y);
    g.fillStyle = fill;
    g.fillText(txt, x, y);
  }

  let segCache = null;
  let segSrc = null;
  function getSegs() {
    const ends = getRunways();
    if (ends !== segSrc) {
      segSrc = ends;
      segCache = ends?.length ? runwaySegments(ends) : [];
    }
    return segCache ?? [];
  }

  // ---------------------------------------------------------------- large map
  function openBig() {
    if (big) return;
    const p = ctx.aircraft?.state?.position;
    view.follow = true;
    view.cx = p?.x ?? 0;
    view.cz = p?.z ?? 0;
    view.mpp = 45;
    bigCv = h('canvas');
    const cvWrap = h('div.sfui-bigmap-cv', bigCv);
    const zoom = (f) => {
      view.mpp = clamp(view.mpp * f, 6, 160);
      bigDirty = true;
    };
    big = h(
      'div.sfui-bigmap',
      { onclick: (e) => e.target === e.currentTarget && onToggle?.() },
      h(
        'div.sfui-panel',
        h(
          'div.sfui-bigmap-head',
          h('h2', t('map')),
          h('span.sfui-hint', t('map_hint')),
          h('button.sfui-iconbtn', { type: 'button', title: t('zoom_out'), 'aria-label': t('zoom_out'), onclick: () => zoom(1.4) }, svg(ICON.minus)),
          h('button.sfui-iconbtn', { type: 'button', title: t('zoom_in'), 'aria-label': t('zoom_in'), onclick: () => zoom(1 / 1.4) }, svg(ICON.plus)),
          h('button.sfui-iconbtn', { type: 'button', title: t('map_center'), 'aria-label': t('map_center'), onclick: () => { view.follow = true; bigDirty = true; } }, svg(ICON.target)),
          h('button.sfui-iconbtn', { type: 'button', title: t('close'), 'aria-label': t('close'), onclick: () => onToggle?.() }, svg(ICON.close)),
        ),
        cvWrap,
      ),
    );
    cvWrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      zoom(e.deltaY > 0 ? 1.18 : 1 / 1.18);
    }, { passive: false });
    let drag = null;
    cvWrap.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, cx: view.cx, cz: view.cz };
      cvWrap.setPointerCapture(e.pointerId);
    });
    cvWrap.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) view.follow = false;
      view.cx = drag.cx - dx * view.mpp;
      view.cz = drag.cz - dy * view.mpp;
      bigDirty = true;
    });
    const end = () => (drag = null);
    cvWrap.addEventListener('pointerup', end);
    cvWrap.addEventListener('pointercancel', end);
    layer.appendChild(big);
    bigDirty = true;
  }

  function closeBig() {
    big?.remove();
    big = null;
    bigCv = null;
  }

  // ---------------------------------------------------------------- api
  let drawAcc = 0;
  return {
    get bigOpen() {
      return !!big;
    },
    openBig,
    closeBig,
    setSmallVisible(v) {
      small.classList.toggle('sfui-hidden', !v);
    },
    layout(rect) {
      if (!rect) return;
      smallSize = rect.size;
      Object.assign(small.style, { top: `${rect.top}px`, right: `${rect.right}px`, width: `${rect.size}px`, height: `${rect.size}px` });
      smallDirty = true;
    },
    resetTrail() {
      trailLen = 0;
      trailHead = 0;
      lastTrail = null;
    },
    /** Kick off base-map generation (call when terrain is available). */
    ensureGenerated() {
      if (!gen && !baseReady) {
        tryLandcover();
        startGeneration();
      }
    },
    get ready() {
      return baseReady;
    },
    /** 0..1 generation progress (debug / loading display) */
    get progress() {
      if (baseReady) return 1;
      if (!gen) return 0;
      return gen.phase === 0 ? (gen.row / MH) * 0.8 : 0.8 + (gen.row / MH) * 0.2;
    },
    update(dt) {
      if (!gen && !baseReady && ctx.world?.terrain) this.ensureGenerated();

      const s = ctx.aircraft?.state;
      const p = s?.position;
      if (p && !s.crashed) {
        if (!lastTrail || Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) > 60) {
          pushTrail(p.x, p.z);
          lastTrail = { x: p.x, z: p.z };
        }
      }
      drawAcc += dt;
      const redraw = drawAcc > 1 / 30 || dt === 0 || smallDirty;
      if (!redraw) return;
      drawAcc = 0;
      if (!small.classList.contains('sfui-hidden') && smallSize > 0 && p) {
        const z = (SMALL_RANGES[ctx.settings.units] ?? SMALL_RANGES.imperial)[smallZoom];
        drawMap(smallCv, smallSize, smallSize, p.x, p.z, z.range / (smallSize / 2 - 6), { labels: true, ring: z.ring });
        smallDirty = false;
      }
      if (big && bigCv) {
        const r = bigCv.parentElement.getBoundingClientRect();
        if (view.follow && p) {
          view.cx = p.x;
          view.cz = p.z;
        }
        drawMap(bigCv, Math.max(50, r.width), Math.max(50, r.height), view.cx, view.cz, view.mpp, { labels: true, big: true });
        bigDirty = false;
      }
    },
  };
}
