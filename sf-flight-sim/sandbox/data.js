// Data sandbox: the DATA agent's products on one map, to eyeball content and alignment.
//
//   /sandbox/data.html?preset=downtown&manual=1
//   presets: overview, sf, downtown, sfo, gg, ti, sunset, oakland, countyline, sanbruno, marina
//   &layers=img,bld,roads,lc,coast   (default img,bld)   img = Sentinel-2 imagery (base + hi)
//                                    bld = buildings (roof colour, extruded), roads = by class,
//                                    lc = land-cover overlay, coast = land-cover 50 % water edge
//   &tilt=0      0 = orthographic top-down (north up); 20..80 = perspective view from the south
//   &bld=kind    colour buildings by kind (or height) instead of roof colour
//   &span=m      override the preset's view width (meters)
// Interactive: drag = pan, wheel = zoom (top-down), hover = lat/lon, land cover, building info.
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal, localToLatLon, WORLD_BOUNDS, HI_BOUNDS } from '../src/core/geo.js';
import { loadBuildings, BUILDING_KINDS } from '../src/data/buildings.js';
import { loadRoads, ROAD_CLASSES, roadWidth } from '../src/data/roads.js';
import { loadLandcover } from '../src/data/landcover.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
const pickEl = document.getElementById('pick');
const legendEl = document.getElementById('legend');

const PRESETS = {
  overview: { at: [37.705, -122.375], span: 50000 },
  sf: { at: [37.7615, -122.4440], span: 13000 },
  downtown: { at: [37.7915, -122.3990], span: 1800 },
  sfo: { at: [37.6160, -122.3820], span: 5200 },
  gg: { at: [37.8150, -122.4780], span: 4200 },
  ti: { at: [37.8200, -122.3700], span: 3200 },
  sunset: { at: [37.7580, -122.4900], span: 1400 },
  oakland: { at: [37.7700, -122.2400], span: 9000 },
  countyline: { at: [37.7050, -122.4550], span: 4500 }, // SF / Daly City: suburban density gradient
  sanbruno: { at: [37.6330, -122.4150], span: 3000 }, // SFO -> SF corridor houses
  marina: { at: [37.7799, -122.3855], span: 1400 }, // South Beach Harbor: docks, no halos
};
const preset = PRESETS[params.get('preset')] ?? PRESETS.downtown;
const layers = new Set((params.get('layers') ?? 'img,bld').split(','));
const tilt = Number(params.get('tilt') ?? 0);
const bldMode = params.get('bld') ?? 'roof';
const center = latLonToLocal(...preset.at);
const span = Number(params.get('span') ?? preset.span);

const ctx = createContext();
window.__ctx = ctx;
ctx.scene.background = new THREE.Color(0x0b1016);
const info = { decode: {}, buildings: 0, roads: 0 };
const srgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);

// ---- camera ---------------------------------------------------------------------------------
const aspect = innerWidth / innerHeight;
let camera;
if (tilt > 0) {
  camera = ctx.camera;
  camera.fov = 40;
  camera.near = 1;
  camera.far = 200000;
  const dist = span / (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(aspect, 1) * 1.1;
  const el = (tilt * Math.PI) / 180;
  camera.position.set(center.x, dist * Math.sin(el), center.z + dist * Math.cos(el));
  camera.lookAt(center.x, 0, center.z);
} else {
  const h = span / aspect;
  camera = new THREE.OrthographicCamera(-span / 2, span / 2, h / 2, -h / 2, 1, 20000);
  camera.up.set(0, 0, -1); // north up
  camera.position.set(center.x, 5000, center.z);
  camera.lookAt(center.x, 0, center.z);
  ctx.camera = camera;
}
camera.updateProjectionMatrix();
const view = { minX: center.x - span * 0.75, maxX: center.x + span * 0.75, minZ: center.z - span * 0.75, maxZ: center.z + span * 0.75 };

// ---- imagery ---------------------------------------------------------------------------------
async function imageryLayer() {
  const meta = await ctx.data.json('imagery.json');
  const loader = new THREE.TextureLoader();
  for (const [key, y, order] of [['base', 0, 0], ['hi', 0.05, 1]]) {
    const m = meta[key];
    const t0 = performance.now();
    const tex = await loader.loadAsync(ctx.data.url(m.file));
    info.decode[`imagery-${key}`] = Math.round(performance.now() - t0);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const b = m.bounds;
    // a PlaneGeometry rotated to lie in XZ: u -> +x (west->east), v=1 at the top row -> minZ (north)
    const geo = new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, depthWrite: true }));
    mesh.position.set((b.minX + b.maxX) / 2, y, (b.minZ + b.maxZ) / 2);
    mesh.renderOrder = order;
    ctx.scene.add(mesh);
  }
}

// ---- land cover -------------------------------------------------------------------------------
let landcover = null, landcoverHi = null;
async function landcoverLayer() {
  const t0 = performance.now();
  [landcover, landcoverHi] = await Promise.all([loadLandcover('landcover.png'), loadLandcover('landcover-hi.png')]);
  info.decode.landcover = Math.round(performance.now() - t0);
  if (!layers.has('lc') && !layers.has('coast')) return;
  for (const [L, y] of [[landcover, 0.1], [landcoverHi, 0.15]]) {
    const { width, height, data, bounds: b } = L;
    const px = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const w = data[i * 4], t = data[i * 4 + 1], bu = data[i * 4 + 2], g = data[i * 4 + 3];
      let r = 0, gg = 0, bb = 0, a = 0;
      if (layers.has('lc')) {
        r = (w * 30 + t * 40 + bu * 230 + g * 225) / 255;
        gg = (w * 90 + t * 150 + bu * 70 + g * 205) / 255;
        bb = (w * 220 + t * 50 + bu * 60 + g * 60) / 255;
        a = 150;
      }
      if (layers.has('coast')) {
        const x = i % width, z = (i / width) | 0;
        const wet = w >= 128;
        const edge = (x > 0 && data[(i - 1) * 4] >= 128 !== wet) || (z > 0 && data[(i - width) * 4] >= 128 !== wet);
        if (edge) (r = 255), (gg = 0), (bb = 255), (a = 255);
      }
      px.set([r, gg, bb, a], i * 4);
    }
    const tex = new THREE.DataTexture(px, width, height, THREE.RGBAFormat);
    tex.flipY = false; // row 0 = north = minZ
    tex.magFilter = layers.has('coast') ? THREE.NearestFilter : THREE.LinearFilter;
    tex.needsUpdate = true;
    const geo = new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ);
    geo.rotateX(-Math.PI / 2);
    // DataTexture rows are not flipped: v=0 must map to row 0 (north = -Z) -> flip the v coordinate
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k));
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((b.minX + b.maxX) / 2, y, (b.minZ + b.maxZ) / 2);
    mesh.renderOrder = 2;
    ctx.scene.add(mesh);
  }
}

// ---- buildings --------------------------------------------------------------------------------
const KIND_COLORS = [[150, 150, 150], [235, 200, 120], [90, 150, 235], [180, 120, 220], [235, 110, 90], [90, 210, 200], [120, 120, 90]];
let buildings = null;
const bgrid = new Map(); // 100 m cells -> building indices (hover picking)
async function buildingsLayer() {
  const buf = await ctx.data.binary('buildings.bin');
  const t0 = performance.now();
  buildings = loadBuildings(buf);
  info.decode.buildings = Math.round(performance.now() - t0);
  const b = buildings;
  const sel = [];
  for (let i = 0; i < b.count; i++) {
    if (b.cx[i] < view.minX || b.cx[i] > view.maxX || b.cz[i] < view.minZ || b.cz[i] > view.maxZ) continue;
    sel.push(i);
    const key = `${Math.floor(b.cx[i] / 100)},${Math.floor(b.cz[i] / 100)}`;
    (bgrid.get(key) ?? bgrid.set(key, []).get(key)).push(i);
  }
  info.buildings = sel.length;
  if (!layers.has('bld')) return;
  const walls = tilt > 0 && sel.length < 60000;
  const pos = [], col = [];
  const c = new THREE.Color(), cw = new THREE.Color();
  const contour = [];
  for (const i of sel) {
    const s = b.start[i], n = b.length[i], h = b.height[i];
    if (bldMode === 'kind') c.copy(srgb(...KIND_COLORS[b.kind[i]]));
    else if (bldMode === 'height') c.setHSL(0.66 - Math.min(h / 200, 1) * 0.66, 0.8, 0.5);
    else c.copy(srgb(b.roof[i * 3], b.roof[i * 3 + 1], b.roof[i * 3 + 2]));
    contour.length = 0;
    for (let k = 0; k < n; k++) contour.push(new THREE.Vector2(b.xs[s + k], b.zs[s + k]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const t of tris) {
      // emit every roof triangle counter-clockwise seen from above (normal +Y)
      const [a, m, e] = t;
      const ux = b.xs[s + m] - b.xs[s + a], uz = b.zs[s + m] - b.zs[s + a];
      const vx = b.xs[s + e] - b.xs[s + a], vz = b.zs[s + e] - b.zs[s + a];
      for (const k of uz * vx - ux * vz > 0 ? [a, m, e] : [a, e, m]) {
        pos.push(b.xs[s + k], h, b.zs[s + k]);
        col.push(c.r, c.g, c.b);
      }
    }
    if (!walls) continue;
    for (let k = 0; k < n; k++) {
      const k1 = k + 1 === n ? 0 : k + 1;
      const x0 = b.xs[s + k], z0 = b.zs[s + k], x1 = b.xs[s + k1], z1 = b.zs[s + k1];
      const len = Math.hypot(x1 - x0, z1 - z0) || 1;
      const nx = -(z1 - z0) / len, nz = (x1 - x0) / len; // outward normal (documented in buildings.js)
      const shade = 0.55 + 0.3 * Math.max(0, nx * 0.4 + nz * 0.9); // fake sun from the south-east
      cw.copy(c).multiplyScalar(shade);
      const y0 = b.minHeight[i];
      pos.push(x0, y0, z0, x1, y0, z1, x1, h, z1, x0, y0, z0, x1, h, z1, x0, h, z0);
      for (let q = 0; q < 6; q++) col.push(cw.r, cw.g, cw.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.FrontSide }));
  mesh.renderOrder = 3;
  ctx.scene.add(mesh);
}

// ---- roads ------------------------------------------------------------------------------------
const ROAD_COLORS = [[255, 60, 60], [255, 120, 40], [255, 190, 40], [250, 230, 90], [240, 240, 160], [255, 255, 255], [170, 170, 190]];
async function roadsLayer() {
  const buf = await ctx.data.binary('roads.bin');
  const t0 = performance.now();
  const r = loadRoads(buf);
  info.decode.roads = Math.round(performance.now() - t0);
  const pos = [], col = [];
  let n = 0;
  for (let i = 0; i < r.count; i++) {
    const s = r.start[i], L = r.length[i];
    if (r.xs[s] < view.minX - 3000 || r.xs[s] > view.maxX + 3000 || r.zs[s] < view.minZ - 3000 || r.zs[s] > view.maxZ + 3000) continue;
    n++;
    const c = srgb(...ROAD_COLORS[r.cls[i]]);
    if (r.isTunnel[i]) c.multiplyScalar(0.35);
    const y = r.isBridge[i] ? 70 : 1;
    for (let k = 0; k + 1 < L; k++) {
      pos.push(r.xs[s + k], y, r.zs[s + k], r.xs[s + k + 1], y, r.zs[s + k + 1]);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    // one-way arrows: a short tick at the polyline middle pointing along the travel direction
    if (r.oneway[i] && span < 4000 && L >= 2) {
      const k = (L - 1) >> 1, dir = r.oneway[i] === 1 ? 1 : -1;
      const ax = r.xs[s + k], az = r.zs[s + k], bx = r.xs[s + k + 1], bz = r.zs[s + k + 1];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az) || 1;
      const ux = ((bx - ax) / len) * dir, uz = ((bz - az) / len) * dir, a = roadWidth(r, i) * 0.8 + 4;
      for (const side of [1, -1]) {
        pos.push(mx + ux * a * 0.5, y, mz + uz * a * 0.5, mx - ux * a * 0.5 + side * uz * a * 0.4, y, mz - uz * a * 0.5 - side * ux * a * 0.4);
        col.push(0, 1, 1, 0, 1, 1);
      }
    }
  }
  info.roads = n;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false, depthTest: tilt > 0 }));
  lines.renderOrder = 4;
  ctx.scene.add(lines);
}

// ---- hover picking ------------------------------------------------------------------------------
const ray = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
function inRing(i, x, z) {
  const b = buildings, s = b.start[i], n = b.length[i];
  let inside = false;
  for (let k = 0, j = n - 1; k < n; j = k++) {
    const xi = b.xs[s + k], zi = b.zs[s + k], xj = b.xs[s + j], zj = b.zs[s + j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function pickAt(cx, cy) {
  ray.setFromCamera(new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1), camera);
  if (!ray.ray.intersectPlane(ground, hit)) return;
  const ll = localToLatLon(hit.x, hit.z);
  const lines = [`x ${hit.x.toFixed(0)}  z ${hit.z.toFixed(0)}`, `${ll.lat.toFixed(5)}, ${ll.lon.toFixed(5)}`];
  const L = landcoverHi && hit.x > HI_BOUNDS.minX && hit.x < HI_BOUNDS.maxX && hit.z > HI_BOUNDS.minZ && hit.z < HI_BOUNDS.maxZ ? landcoverHi : landcover;
  if (L) {
    const s = L.sample(hit.x, hit.z);
    lines.push(`water ${s.water.toFixed(2)} tree ${s.tree.toFixed(2)} built ${s.built.toFixed(2)} grass ${s.grass.toFixed(2)}`);
  }
  if (buildings) {
    const cand = bgrid.get(`${Math.floor(hit.x / 100)},${Math.floor(hit.z / 100)}`) ?? [];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) cand.push(...(bgrid.get(`${Math.floor(hit.x / 100) + dx},${Math.floor(hit.z / 100) + dz}`) ?? []));
    const i = cand.find((k) => inRing(k, hit.x, hit.z));
    if (i !== undefined) {
      const b = buildings;
      lines.push(`building #${i}${b.names.get(i) ? ` "${b.names.get(i)}"` : ''}`, `  ${b.height[i].toFixed(1)} m, ${BUILDING_KINDS[b.kind[i]]}, ${b.area[i].toFixed(0)} m², roof rgb(${b.roof[i * 3]},${b.roof[i * 3 + 1]},${b.roof[i * 3 + 2]})`);
    }
  }
  pickEl.textContent = lines.join('\n');
}

// ---- interaction (top-down only) -----------------------------------------------------------------
if (!tilt) {
  let drag = null;
  addEventListener('pointerdown', (e) => (drag = { x: e.clientX, y: e.clientY }));
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', (e) => {
    if (drag) {
      const k = (camera.right - camera.left) / camera.zoom / innerWidth;
      camera.position.x -= (e.clientX - drag.x) * k;
      camera.position.z -= (e.clientY - drag.y) * k;
      drag = { x: e.clientX, y: e.clientY };
    }
    pickAt(e.clientX, e.clientY);
  });
  addEventListener('wheel', (e) => {
    camera.zoom = Math.min(200, Math.max(0.05, camera.zoom * Math.exp(-e.deltaY * 0.0015)));
    camera.updateProjectionMatrix();
  });
} else addEventListener('pointermove', (e) => pickAt(e.clientX, e.clientY));

// ---- boot ---------------------------------------------------------------------------------------
legendEl.innerHTML =
  (layers.has('roads') ? ROAD_CLASSES.map((n, i) => `<i style="background:rgb(${ROAD_COLORS[i]})"></i>${n}`).join('') : '') +
  (layers.has('bld') && bldMode === 'kind' ? '<br>' + BUILDING_KINDS.map((n, i) => `<i style="background:rgb(${KIND_COLORS[i]})"></i>${n}`).join('') : '') +
  (layers.has('lc') ? '<br><i style="background:#1e5adc"></i>water<i style="background:#289632"></i>tree<i style="background:#e6463c"></i>built<i style="background:#e1cd3c"></i>grass' : '') ||
  'imagery + buildings (roof colour)';

const t0 = performance.now();
const jobs = [];
if (layers.has('img')) jobs.push(imageryLayer());
jobs.push(landcoverLayer());
jobs.push(buildingsLayer());
if (layers.has('roads')) jobs.push(roadsLayer());
const results = await Promise.allSettled(jobs);
for (const r of results) if (r.status === 'rejected') console.error('[data sandbox]', r.reason);
const loadMs = Math.round(performance.now() - t0);

startLoop(ctx, [], {
  after() {
    const ri = ctx.renderer.info.render;
    hud.textContent =
      `data sandbox — ${params.get('preset') ?? 'downtown'}  span ${span} m  ${tilt ? `tilt ${tilt}°` : 'top-down (north up)'}\n` +
      `layers: ${[...layers].join(', ')}   buildings in view ${info.buildings}   road polylines ${info.roads}\n` +
      `decode ms: ${Object.entries(info.decode).map(([k, v]) => `${k} ${v}`).join(', ')}   total load ${loadMs} ms\n` +
      `draw calls ${ri.calls}   triangles ${ri.triangles}   lines ${ri.lines}`;
  },
});
window.__dataReady = true;
pickAt(innerWidth / 2, innerHeight / 2);
