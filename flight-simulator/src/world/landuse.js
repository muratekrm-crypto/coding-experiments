// Land-use map: one large painted canvas of the valley (fields, woods, meadows, water, villages, roads) that the
// ground shader uses as its colour from any altitude, plus a class map (forest mask, crop-row angle, surface type)
// that drives close-up detail textures and tree placement — so what you see from 5 km matches what is there at 50 m.
import { VALLEY, RUNWAY, APRON, CITY, LAKES, RIVER, cityDist, cityLimit, polyDist } from './layout.js';
import { Rng, fbm, clamp, TAU, smoothstep } from '../core/util.js';

export const LAND = { size: 56000, px: 4096, x0: VALLEY.cx - 28000, z0: VALLEY.cz - 28000, forests: [], villages: [], classData: null };
export const SURF = { MEADOW: 0, WHEAT: 1, GREENCROP: 2, SOIL: 3, STUBBLE: 4, URBAN: 5, SAND: 6, WATER: 7, AIRFIELD: 8 };
const toPx = v => v / LAND.size * LAND.px;
const W2P = (x, z) => [toPx(x - LAND.x0), toPx(z - LAND.z0)];

const CROPS = [
  // [colour, surface, weight]
  ['#bda25e', SURF.WHEAT, 5], ['#c9b47a', SURF.WHEAT, 3], ['#c3b184', SURF.STUBBLE, 3], ['#ad9660', SURF.WHEAT, 2],
  ['#5f7a3a', SURF.GREENCROP, 4], ['#6d8642', SURF.GREENCROP, 3], ['#506a33', SURF.GREENCROP, 2], ['#839049', SURF.GREENCROP, 2],
  ['#7a624b', SURF.SOIL, 2], ['#665342', SURF.SOIL, 1.5], ['#8a755b', SURF.SOIL, 1],
  ['#98a062', SURF.MEADOW, 2], ['#6b884b', SURF.MEADOW, 3], ['#7c9454', SURF.MEADOW, 2],
];

/** everything that must not be farmed over (airport, city, water) */
function blocked(x, z, pad = 0) {
  if (x > RUNWAY.x0 - 900 - pad && x < RUNWAY.x1 + 900 + pad && z > APRON.z0 - 700 - pad && z < 650 + pad) return true;
  const { d, a } = cityDist(x, z); if (d < cityLimit(a) + 120 + pad) return true;
  for (const L of LAKES) if (Math.hypot(x - L.x, z - L.z) < L.r + 60 + pad) return true;
  if (polyDist(RIVER.pts, x, z).d < RIVER.half + 30 + pad) return true;
  return false;
}
export { blocked as landBlocked };

function blob(rng, cx, cz, r, n = 24, rough = 0.35) {
  const pts = [], ph = rng.range(0, 100);
  for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + (fbm(Math.cos(a) * 1.3 + ph, Math.sin(a) * 1.3 - ph, 3) - 0.5) * 2 * rough; pts.push([cx + Math.cos(a) * r * k, cz + Math.sin(a) * r * k]); }
  return pts;
}
function pathW(g, pts) { g.beginPath(); pts.forEach(([x, z], i) => { const [px, pz] = W2P(x, z); i ? g.lineTo(px, pz) : g.moveTo(px, pz); }); g.closePath(); }

/** planRoads(villages) is called once the villages are placed; the roads it returns are painted into the map */
export function buildLandUse(planRoads = () => []) {
  const N = LAND.px, rng = new Rng(4711);
  const col = document.createElement('canvas'); col.width = col.height = N;
  const cls = document.createElement('canvas'); cls.width = cls.height = N;
  const g = col.getContext('2d'), c = cls.getContext('2d');
  const clsStyle = (forest, angle, surf) => `rgb(${forest},${Math.round(((angle % Math.PI) + Math.PI) % Math.PI / Math.PI * 255)},${surf * 28})`;

  // 1. meadow base with broad tonal variation
  g.fillStyle = '#4f6237'; g.fillRect(0, 0, N, N);
  c.fillStyle = clsStyle(0, 0, SURF.MEADOW); c.fillRect(0, 0, N, N);
  { const n = 256, nc = document.createElement('canvas'); nc.width = nc.height = n; const ng = nc.getContext('2d'), id = ng.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = fbm(x / 24 + 3, y / 24 + 9, 4), w = fbm(x / 9 + 30, y / 9 - 4, 3), i = (y * n + x) * 4;
      id.data[i] = 90 + v * 70 + w * 20; id.data[i + 1] = 100 + v * 60 + w * 25; id.data[i + 2] = 60 + v * 40; id.data[i + 3] = 150; }
    ng.putImageData(id, 0, 0); g.globalCompositeOperation = 'overlay'; g.imageSmoothingEnabled = true; g.drawImage(nc, 0, 0, N, N); g.globalCompositeOperation = 'source-over'; }

  // 2. farmland: regions, each a jittered, rotated lattice of fields
  // a jittered grid of regions covers the whole valley floor; each keeps its own field orientation
  const regions = [];
  for (let gx = -27000; gx <= 27000; gx += 3800) for (let gz = -27000; gz <= 27000; gz += 3800) {
    const x = VALLEY.cx + gx + rng.range(-1500, 1500), z = VALLEY.cz + gz + rng.range(-1500, 1500);
    if (Math.hypot(x - VALLEY.cx, z - VALLEY.cz) > 28500 || blocked(x, z, -1200)) continue;
    regions.push({ x, z, rad: rng.range(2300, 3600), ang: rng.range(0, Math.PI) });
  }
  rng.shuffle(regions);
  for (const R of regions) {
    g.save(); c.save();
    const shape = blob(rng, R.x, R.z, R.rad, 28, 0.3); pathW(g, shape); g.clip(); pathW(c, shape); c.clip();
    const ca = Math.cos(R.ang), sa = Math.sin(R.ang);
    const us = [], vs = []; for (let u = -R.rad * 1.3; u < R.rad * 1.3;) { us.push(u); u += rng.range(220, 620); }
    for (let v = -R.rad * 1.3; v < R.rad * 1.3;) { vs.push(v); v += rng.range(140, 420); }
    const jit = {}; const J = (i, j) => { const k = i * 997 + j; if (!jit[k]) jit[k] = [rng.range(-25, 25), rng.range(-25, 25)]; return jit[k]; };
    const P = (i, j) => { const [ju, jv] = J(i, j); const u = us[i] + ju, v = vs[j] + jv; return [R.x + u * ca - v * sa, R.z + u * sa + v * ca]; };
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      const mx = (q[0][0] + q[2][0]) / 2, mz = (q[0][1] + q[2][1]) / 2;
      if (blocked(mx, mz, 60)) continue;
      const [colr, surf] = rng.weighted(CROPS.map(cr => [cr, cr[2]]));
      const long = (us[i + 1] - us[i]) > (vs[j + 1] - vs[j]) ? R.ang : R.ang + Math.PI / 2;
      pathW(g, q); g.fillStyle = colr; g.fill();
      // subtle in-field tone streaks along the rows
      g.save(); pathW(g, q); g.clip(); g.globalAlpha = 0.08; g.strokeStyle = rng.chance(0.5) ? '#fff' : '#000'; g.lineWidth = 2;
      const [cx0, cz0] = W2P(mx, mz); g.translate(cx0, cz0); g.rotate(long);
      for (let s = -60; s < 60; s += rng.range(3, 7)) { g.beginPath(); g.moveTo(-80, s); g.lineTo(80, s); g.stroke(); }
      g.restore();
      pathW(c, q); c.fillStyle = clsStyle(0, long, surf); c.fill();
      // hedgerows / tracks along some field edges
      if (rng.chance(0.45)) { g.strokeStyle = rng.chance(0.6) ? 'rgba(46,70,30,0.85)' : 'rgba(150,135,105,0.8)'; g.lineWidth = rng.range(0.8, 1.6); pathW(g, q); g.stroke(); }
    }
    g.restore(); c.restore();
  }

  // 3. woods: many irregular blobs, larger ones towards the hills
  for (let i = 0; i < 230; i++) {
    const a = rng.range(0, TAU), r = Math.sqrt(rng.f()) * 27500, x = VALLEY.cx + Math.cos(a) * r, z = VALLEY.cz + Math.sin(a) * r;
    const rad = rng.chance(0.15) ? rng.range(700, 1900) : rng.range(90, 520);
    if (blocked(x, z, rad * 0.6)) continue;
    const shape = blob(rng, x, z, rad, 22, 0.45);
    LAND.forests.push({ x, z, rad, shape });
    pathW(g, shape); g.fillStyle = rng.chance(0.5) ? '#2f4a24' : '#34502a'; g.fill();
    g.save(); pathW(g, shape); g.clip(); g.globalAlpha = 0.25;
    for (let k = 0; k < rad / 12; k++) { const [px, pz] = W2P(x + rng.range(-rad, rad), z + rng.range(-rad, rad)); g.fillStyle = rng.chance(0.5) ? '#1f3318' : '#48653a'; g.beginPath(); g.arc(px, pz, rng.range(1, 3), 0, TAU); g.fill(); }
    g.restore();
    pathW(c, shape); c.fillStyle = clsStyle(255, 0, SURF.MEADOW); c.fill();
  }
  // 4. airfield grass, city ground, villages
  { const [x0, z0] = W2P(RUNWAY.x0 - 700, APRON.z0 - 500), [x1, z1] = W2P(RUNWAY.x1 + 700, 520);
    const rr = (ctx) => { ctx.beginPath(); ctx.roundRect(x0, z0, x1 - x0, z1 - z0, 14); };
    rr(g); g.fillStyle = '#5c6f3a'; g.fill(); rr(c); c.fillStyle = clsStyle(0, 0, SURF.AIRFIELD); c.fill();
    g.save(); rr(g); g.clip();                       // mottled mown grass: patches of lusher and drier turf
    for (let k = 0; k < 900; k++) { const px = rng.range(x0, x1), pz = rng.range(z0, z1), r = rng.range(1, 6);
      g.fillStyle = rng.pick(['rgba(92,112,58,.35)', 'rgba(128,132,78,.3)', 'rgba(78,98,50,.35)', 'rgba(140,138,90,.22)']); g.beginPath(); g.arc(px, pz, r, 0, TAU); g.fill(); }
    g.restore(); }
  { const pts = []; for (let i = 0; i < 180; i++) { const a = i / 180 * TAU; pts.push([CITY.cx + Math.cos(a) * (cityLimit(a) + 100), CITY.cz + Math.sin(a) * (cityLimit(a) + 100)]); }
    pathW(g, pts); g.fillStyle = '#8a8c84'; g.fill(); pathW(c, pts); c.fillStyle = clsStyle(0, 0, SURF.URBAN); c.fill(); }
  for (let i = 0; i < 400 && LAND.villages.length < 16; i++) {
    const a = rng.range(0, TAU), r = rng.range(5000, 24500), x = VALLEY.cx + Math.cos(a) * r, z = VALLEY.cz + Math.sin(a) * r;
    if (blocked(x, z, 900) || LAND.villages.some(v => Math.hypot(v.x - x, v.z - z) < 4500) || LAND.forests.some(f => Math.hypot(f.x - x, f.z - z) < f.rad + 300)) continue;
    const v = { x, z, r: rng.range(380, 650), ang: rng.range(0, Math.PI) }; LAND.villages.push(v);
    const shape = blob(rng, x, z, v.r, 20, 0.3); pathW(g, shape); g.fillStyle = '#7d8a5c'; g.fill(); pathW(c, shape); c.fillStyle = clsStyle(0, 0, SURF.MEADOW); c.fill();
  }
  // 5. water and shores
  const water = (drawShape, shoreW) => {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = '#9d9072'; g.fillStyle = '#9d9072'; drawShape(g, shoreW); g.fillStyle = '#233a45'; g.strokeStyle = '#233a45'; drawShape(g, 0); g.restore();
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = c.fillStyle = clsStyle(0, 0, SURF.SAND); drawShape(c, shoreW); c.strokeStyle = c.fillStyle = clsStyle(0, 0, SURF.WATER); drawShape(c, 0); c.restore();
  };
  for (const L of LAKES) { const shape = blob(new Rng(L.x | 0), L.x, L.z, L.r, 40, 0.06); L.shape = shape;
    water((ctx, pad) => { pathW(ctx, blob(new Rng(L.x | 0), L.x, L.z, L.r + pad, 40, 0.06)); ctx.fill(); }, 28); }
  water((ctx, pad) => { ctx.lineWidth = toPx((RIVER.half + pad) * 2); ctx.beginPath(); RIVER.path.forEach(([x, z], i) => { const [px, pz] = W2P(x, z); i ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz); }); ctx.stroke(); }, 18);
  // 6. roads (so they read from altitude where the thin road meshes vanish)
  for (const rd of planRoads(LAND.villages)) {
    g.strokeStyle = rd.width > 15 ? '#5b5d60' : '#6e6b66'; g.lineWidth = Math.max(0.7, toPx(rd.width)); g.lineJoin = 'round';
    g.beginPath(); rd.pts.forEach(([x, z], i) => { const [px, pz] = W2P(x, z); i ? g.lineTo(px, pz) : g.moveTo(px, pz); }); g.stroke();
  }
  LAND.classData = c.getImageData(0, 0, N, N).data;
  LAND.colorCanvas = col; LAND.classCanvas = cls;
  return LAND;
}

/** class lookup at a world position: { forest 0..1, angle rad, surf } */
export function landClass(x, z) {
  const px = Math.floor(toPx(x - LAND.x0)), pz = Math.floor(toPx(z - LAND.z0));
  if (!LAND.classData || px < 0 || pz < 0 || px >= LAND.px || pz >= LAND.px) return { forest: 0, angle: 0, surf: SURF.MEADOW };
  const i = (pz * LAND.px + px) * 4, d = LAND.classData;
  return { forest: d[i] / 255, angle: d[i + 1] / 255 * Math.PI, surf: Math.round(d[i + 2] / 28) };
}
export { W2P as landToPx };
export const _unused = [clamp, smoothstep];
