// Minimap (top-right, always on) + big map (KeyM). The base terrain/imagery bitmap and the
// runway overlay are rendered ONCE into an offscreen canvas; every frame only draws a cheap
// crop (minimap) or the aircraft marker (big map) on top of it.
import { pick } from './i18n.js';
import { PLACES, placeLocal } from '../core/geo.js';

const LC_COLOR = [
  [30, 58, 92], [58, 58, 64], [58, 74, 50], [70, 96, 58], [40, 70, 46], [82, 92, 60],
  [196, 182, 140], [110, 108, 100], [70, 90, 78], [120, 150, 150], [58, 58, 66],
  [70, 96, 62], [56, 60, 68], [70, 110, 66], [96, 88, 60], [90, 90, 96],
];
const FALLBACK_KEYS = ['sfo', 'goldenGateCenter', 'alcatraz', 'transamerica', 'salesforce', 'oceanBeach', 'twinPeaks', 'oaklandDowntown', 'ferryBuilding', 'sausalito'];

function fallbackPlaces() {
  return FALLBACK_KEYS.map((k) => { const p = placeLocal(k); return p ? { name: PLACES[k].name, x: p.x, z: p.z } : null; }).filter(Boolean);
}

// engine.data.places also carries many Overture micro/neighborhood labels (kind: 'neighborhood' |
// 'microhood' | 'macrohood' | 'locality' | 'landmark' | 'island' | 'peak' | 'water') — the big map
// only shows the ones that read well at this scale.
const MAP_KINDS = new Set(['landmark', 'island', 'locality', 'macrohood', 'peak']);
function mapPlaces(engine) {
  const list = engine.data?.places;
  if (!list?.length) return fallbackPlaces();
  const filtered = list.filter((p) => MAP_KINDS.has(p.kind));
  return filtered.length ? filtered : fallbackPlaces();
}

function buildBase(engine) {
  const W = 640, H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const imagery = engine.data?.imagery?.inner || engine.data?.imagery?.outer;
  const bounds = imagery || engine.data?.landclass?.inner || engine.data?.manifest?.inner || { minX: -18000, minZ: -18000, maxX: 18000, maxZ: 18000 };
  ctx.fillStyle = '#243547'; ctx.fillRect(0, 0, W, H);
  if (imagery?.image) {
    try { ctx.drawImage(imagery.image, 0, 0, W, H); } catch { /* image not decodable, keep flat fill */ }
  } else {
    const lc = engine.data?.landclass?.inner;
    if (lc?.data) {
      const off = document.createElement('canvas'); off.width = lc.cols; off.height = lc.rows;
      const octx = off.getContext('2d');
      const img = octx.createImageData(lc.cols, lc.rows);
      for (let i = 0; i < lc.data.length; i++) {
        const c = LC_COLOR[lc.data[i]] || LC_COLOR[0];
        img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
    }
  }
  const pxPerMx = W / (bounds.maxX - bounds.minX), pxPerMz = H / (bounds.maxZ - bounds.minZ);
  const toPx = (x, z) => [(x - bounds.minX) * pxPerMx, (z - bounds.minZ) * pxPerMz];
  const rws = engine.data?.airport?.runways || [];
  ctx.strokeStyle = 'rgba(238,242,248,0.92)'; ctx.lineCap = 'round';
  for (const rw of rws) {
    const [a, b] = rw.ends || [];
    if (!a || !b) continue;
    const [ax, az] = toPx(a.x, a.z), [bx, bz] = toPx(b.x, b.z);
    ctx.lineWidth = Math.max(1.4, (rw.width || 45) * pxPerMx);
    ctx.beginPath(); ctx.moveTo(ax, az); ctx.lineTo(bx, bz); ctx.stroke();
  }
  return { canvas, bounds, toPx };
}

function drawPlane(ctx, x, y, headingDeg, size, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate((headingDeg || 0) * Math.PI / 180);
  ctx.fillStyle = color; ctx.strokeStyle = 'rgba(10,12,16,.7)'; ctx.lineWidth = size * 0.18;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.64, size * 0.8); ctx.lineTo(0, size * 0.42); ctx.lineTo(-size * 0.64, size * 0.8); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawLabels(ctx, toPx, places, W, H) {
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(6,7,10,.75)';
  for (const p of places) {
    const [x, y] = toPx(p.x, p.z);
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fillStyle = '#ffb066'; ctx.fill();
    ctx.fillStyle = '#eef2f8';
    ctx.strokeText(p.name, x, y - 7); ctx.fillText(p.name, x, y - 7);
  }
}

export function createMapOverlay(engine, root, { onClose } = {}) {
  let base = null;
  const ensureBase = () => { if (!base) base = buildBase(engine); };

  const mm = document.createElement('div');
  mm.className = 'minimap-wrap glass';
  mm.innerHTML = '<canvas></canvas><div class="minimap-ring"></div><div class="minimap-north">N</div>';
  root.appendChild(mm);
  const mmCanvas = mm.querySelector('canvas');
  const mmCtx = mmCanvas.getContext('2d');

  const bigRoot = document.createElement('div');
  bigRoot.className = 'map-root';
  bigRoot.style.display = 'none';
  bigRoot.innerHTML = `<div class="map-panel glass"><div class="map-head"><h2 data-title></h2><button class="btn" data-close></button></div>
    <div class="map-canvas-wrap"><canvas class="base"></canvas><canvas class="dyn"></canvas></div></div>`;
  root.appendChild(bigRoot);
  const bigBase = bigRoot.querySelector('canvas.base');
  const bigDyn = bigRoot.querySelector('canvas.dyn');
  let bigOpen = false;

  function relabelBig() {
    const L = pick(engine.settings.get('language'));
    bigRoot.querySelector('[data-title]').textContent = L.map.title;
    bigRoot.querySelector('[data-close]').textContent = L.map.close;
  }
  bigRoot.querySelector('[data-close]').addEventListener('click', () => closeBig());

  function sizeBig() {
    const r = bigRoot.querySelector('.map-canvas-wrap').getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [bigBase, bigDyn]) { c.width = Math.max(1, r.width * dpr); c.height = Math.max(1, r.height * dpr); }
  }

  function drawBigBase() {
    ensureBase();
    sizeBig();
    const ctx = bigBase.getContext('2d');
    const W = bigBase.width, H = bigBase.height;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(base.canvas, 0, 0, W, H);
    const places = mapPlaces(engine);
    const toPxBig = (x, z) => { const [bx, bz] = base.toPx(x, z); return [(bx / base.canvas.width) * W, (bz / base.canvas.height) * H]; };
    drawLabels(ctx, toPxBig, places, W, H);
  }

  function drawBigDyn() {
    if (!bigDyn.width) return;
    const ctx = bigDyn.getContext('2d');
    const W = bigDyn.width, H = bigDyn.height;
    ctx.clearRect(0, 0, W, H);
    const p = engine.aircraft?.player;
    if (!p?.pose || !base) return;
    const pos = p.pose.position;
    const [bx, bz] = base.toPx(pos.x, pos.z);
    drawPlane(ctx, (bx / base.canvas.width) * W, (bz / base.canvas.height) * H, p.state.heading, 10, '#ffb066');
  }

  function openBig() { ensureBase(); bigOpen = true; relabelBig(); bigRoot.style.display = 'flex'; drawBigBase(); drawBigDyn(); }
  function closeBig() { if (!bigOpen) return; bigOpen = false; bigRoot.style.display = 'none'; onClose?.(); }

  window.addEventListener('resize', () => { if (bigOpen) drawBigBase(); });
  engine.events.on('settings', ({ key }) => { if (key === 'language' && bigOpen) relabelBig(); });

  function sizeMinimap() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = mm.clientWidth || 168;
    mmCanvas.width = s * dpr; mmCanvas.height = s * dpr;
  }
  sizeMinimap();

  const RADIUS = 5500;
  function drawMinimap() {
    ensureBase();
    const W = mmCanvas.width, H = mmCanvas.height;
    mmCtx.clearRect(0, 0, W, H);
    const p = engine.aircraft?.player?.pose ? engine.aircraft.player : null;
    const centerX = p ? p.pose.position.x : (base.bounds.minX + base.bounds.maxX) / 2;
    const centerZ = p ? p.pose.position.z : (base.bounds.minZ + base.bounds.maxZ) / 2;
    const bw = base.canvas.width, bh = base.canvas.height;
    const pxPerMx = bw / (base.bounds.maxX - base.bounds.minX), pxPerMz = bh / (base.bounds.maxZ - base.bounds.minZ);
    const [cx, cz] = base.toPx(centerX, centerZ);
    const rw = RADIUS * pxPerMx, rh = RADIUS * pxPerMz;
    let sx = cx - rw, sy = cz - rh, sw = rw * 2, sh = rh * 2;
    if (sw > bw) { sx = 0; sw = bw; } else sx = Math.max(0, Math.min(bw - sw, sx));
    if (sh > bh) { sy = 0; sh = bh; } else sy = Math.max(0, Math.min(bh - sh, sy));
    mmCtx.save();
    mmCtx.beginPath(); mmCtx.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); mmCtx.clip();
    mmCtx.drawImage(base.canvas, sx, sy, sw, sh, 0, 0, W, H);
    mmCtx.restore();
    if (p) drawPlane(mmCtx, W / 2, H / 2, p.state?.heading, W * 0.09, '#ffb066');
  }

  return {
    update() { drawMinimap(); if (bigOpen) drawBigDyn(); },
    onResize() { sizeMinimap(); if (bigOpen) drawBigBase(); },
    get bigOpen() { return bigOpen; },
    openBig, closeBig,
  };
}
