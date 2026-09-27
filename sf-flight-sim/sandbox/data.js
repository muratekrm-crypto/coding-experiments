// Data sandbox: imagery (base + hi), landcover, buildings (roof colours) and roads, to eyeball the
// data pipeline output in the browser.
//   /sandbox/data.html?view=downtown|sfo|gg|treasure|sunset|oakland|world&manual=1
//   options: &layer=imagery|landcover|water|tree|built|grass   ground layer (default imagery)
//            &buildings=0 &roads=0 &radius=2500 (m around the view centre that gets buildings)
//            &tilt=0..70 (deg; 0 = straight down, north up) &span=metres (visible width) &hud=1
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal, WORLD_BOUNDS, HI_BOUNDS } from '../src/core/geo.js';
import { loadLandcover } from '../src/data/landcover.js';
import { loadBuildings } from '../src/data/buildings.js';
import { loadRoads } from '../src/data/roads.js';

const params = new URLSearchParams(location.search);
const ctx = createContext();
window.__ctx = ctx;
ctx.scene.background = new THREE.Color(0x202428);
const hud = document.getElementById('hud');

// [lat, lon, visible width (m)]
const VIEWS = {
  downtown: [37.7915, -122.4, 3200],
  sfo: [37.6175, -122.381, 5200],
  gg: [37.8105, -122.4745, 4200],
  treasure: [37.8175, -122.3705, 3200],
  sunset: [37.7575, -122.4905, 2400],
  oakland: [37.8045, -122.2715, 3600],
  world: [37.705, -122.375, 56000],
};
const view = VIEWS[params.get('view')] ?? VIEWS.downtown;
const centre = latLonToLocal(view[0], view[1]);
const span = Number(params.get('span') ?? view[2]);
const tilt = THREE.MathUtils.degToRad(Number(params.get('tilt') ?? 0));
const radius = Number(params.get('radius') ?? Math.min(2500, span * 0.75));
const layer = params.get('layer') ?? 'imagery';

// --- camera: orthographic straight down (north up) or perspective when tilted -----------------
let camera;
const aspect = innerWidth / innerHeight;
if (tilt < 1e-3) {
  camera = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2 / aspect, -span / 2 / aspect, 1, 60000);
  camera.position.set(centre.x, 20000, centre.z);
  camera.up.set(0, 0, -1); // north (-Z) at the top of the screen
  camera.lookAt(centre.x, 0, centre.z);
} else {
  camera = new THREE.PerspectiveCamera(45, aspect, 5, 200000);
  const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(22.5));
  camera.position.set(centre.x, dist * Math.cos(tilt), centre.z + dist * Math.sin(tilt));
  camera.lookAt(centre.x, 0, centre.z);
}
ctx.camera = camera;
addEventListener('resize', () => {
  const a = innerWidth / innerHeight;
  if (camera.isOrthographicCamera) {
    camera.top = span / 2 / a;
    camera.bottom = -span / 2 / a;
  } else camera.aspect = a;
  camera.updateProjectionMatrix();
});

ctx.scene.add(new THREE.HemisphereLight(0xdfe8f0, 0x806850, 1.4));
const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
sun.position.set(-0.45, 1, 0.55).multiplyScalar(1000); // afternoon sun from the south-west
ctx.scene.add(sun);

// --- ground: textured quad over a bounds box (row 0 of the image = north = minZ) -----------------
function groundQuad(bounds, texture, y) {
  const g = new THREE.BufferGeometry();
  const { minX, maxX, minZ, maxZ } = bounds;
  g.setAttribute('position', new THREE.Float32BufferAttribute([minX, y, minZ, maxX, y, minZ, minX, y, maxZ, maxX, y, maxZ], 3));
  // flipY = false below: v = 0 is the first (north) row
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  const m = new THREE.MeshBasicMaterial({ map: texture });
  return new THREE.Mesh(g, m);
}

async function imageTexture(name) {
  const bmp = await ctx.data.bitmap(name); // flipY false: row 0 at v = 0
  const t = new THREE.Texture(bmp);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

function landcoverTexture(lc, which) {
  const { width: W, height: H, data } = lc;
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const w = data[4 * i] / 255;
    const t = data[4 * i + 1] / 255;
    const b = data[4 * i + 2] / 255;
    const g = data[4 * i + 3] / 255;
    let r = 0.1, gg = 0.1, bb = 0.1;
    if (which === 'landcover') {
      r += w * 0.1 + t * 0.05 + b * 0.75 + g * 0.85;
      gg += w * 0.35 + t * 0.45 + b * 0.3 + g * 0.8;
      bb += w * 0.8 + t * 0.1 + b * 0.3 + g * 0.35;
    } else {
      const v = { water: w, tree: t, built: b, grass: g }[which] ?? 0;
      r = gg = bb = v;
    }
    out[4 * i] = Math.min(255, r * 255);
    out[4 * i + 1] = Math.min(255, gg * 255);
    out[4 * i + 2] = Math.min(255, bb * 255);
    out[4 * i + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// --- buildings: walls + flat roofs, vertex-coloured by the roof colour --------------------------
function buildingMesh(B) {
  // two index lists: roofs (DoubleSide) and walls (FrontSide — verifies the documented winding:
  // with CCW-from-above rings the quads below face outwards, so walls vanish if the winding is wrong)
  const pos = [];
  const col = [];
  const roofIdx = [];
  const wallIdx = [];
  const c = new THREE.Color();
  let count = 0;
  const pts = [];
  for (let i = 0; i < B.count; i++) {
    if (Math.hypot(B.cx[i] - centre.x, B.cz[i] - centre.z) > radius) continue;
    count++;
    const s = B.start[i];
    const n = B.length[i];
    const h = B.height[i];
    const h0 = B.minHeight[i];
    c.setRGB(B.roof[3 * i] / 255, B.roof[3 * i + 1] / 255, B.roof[3 * i + 2] / 255, THREE.SRGBColorSpace);
    pts.length = 0;
    for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(B.xs[s + k], -B.zs[s + k]));
    const base = pos.length / 3;
    for (let k = 0; k < n; k++) {
      pos.push(B.xs[s + k], h, B.zs[s + k]);
      col.push(c.r, c.g, c.b);
    }
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) roofIdx.push(base + t[0], base + t[1], base + t[2]);
    const wc = 0.72;
    for (let k = 0; k < n; k++) {
      const a = s + k;
      const b = s + ((k + 1) % n);
      const w = pos.length / 3;
      pos.push(B.xs[a], h0, B.zs[a], B.xs[b], h0, B.zs[b], B.xs[b], h, B.zs[b], B.xs[a], h, B.zs[a]);
      for (let q = 0; q < 4; q++) col.push(c.r * wc, c.g * wc, c.b * wc);
      wallIdx.push(w, w + 1, w + 2, w, w + 2, w + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex([...roofIdx, ...wallIdx]);
  g.addGroup(0, roofIdx.length, 0);
  g.addGroup(roofIdx.length, wallIdx.length, 1);
  g.computeVertexNormals();
  const roofMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const wallMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(g, [roofMat, wallMat]);
  mesh.userData.count = count;
  return mesh;
}

const ROAD_COLORS = [0xff4030, 0xff8c00, 0xffb000, 0xffe040, 0xfff080, 0xffffff, 0xb0b0b0];
function roadLines(R) {
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  for (let i = 0; i < R.count; i++) {
    const s = R.start[i];
    const n = R.length[i];
    c.setHex(ROAD_COLORS[R.cls[i]]);
    if (R.isBridge[i]) c.setHex(0x40e0ff);
    if (R.isTunnel[i]) c.setHex(0xa050ff);
    const y = 3 + R.level[i] * 6;
    for (let k = 0; k < n - 1; k++) {
      pos.push(R.xs[s + k], y, R.zs[s + k], R.xs[s + k + 1], y, R.zs[s + k + 1]);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
}

async function main() {
  const t0 = performance.now();
  const lines = [];
  if (layer === 'imagery') {
    const [base, hi] = await Promise.all([imageTexture('imagery-base.jpg'), imageTexture('imagery-hi.jpg')]);
    ctx.scene.add(groundQuad(WORLD_BOUNDS, base, 0));
    ctx.scene.add(groundQuad(HI_BOUNDS, hi, 0.5));
  } else {
    const t = performance.now();
    const lc = loadLandcover(await ctx.data.binary('landcover.png'));
    lines.push(`landcover ${lc.width}x${lc.height} decoded in ${(performance.now() - t).toFixed(0)} ms`);
    ctx.scene.add(groundQuad(WORLD_BOUNDS, landcoverTexture(lc, layer), 0));
    const p = latLonToLocal(37.75, -122.35);
    lines.push(`mid-bay water ${lc.sample(p.x, p.z).water.toFixed(2)}`);
  }
  if (params.get('buildings') !== '0') {
    const t = performance.now();
    const B = loadBuildings(await ctx.data.binary('buildings.bin'));
    const parse = performance.now() - t;
    const mesh = buildingMesh(B);
    ctx.scene.add(mesh);
    lines.push(`buildings ${B.count} parsed in ${parse.toFixed(0)} ms; ${mesh.userData.count} shown`);
  }
  if (params.get('roads') !== '0') {
    const t = performance.now();
    const R = loadRoads(await ctx.data.binary('roads.bin'));
    lines.push(`roads ${R.count} parsed in ${(performance.now() - t).toFixed(0)} ms`);
    if (params.get('roads') === '1') ctx.scene.add(roadLines(R));
  }
  lines.push(`ready in ${(performance.now() - t0).toFixed(0)} ms`);
  if (params.has('hud')) hud.textContent = lines.join('\n');
  console.log(lines.join('\n'));
  window.__dataInfo = lines;
  startLoop(ctx, []);
}

main().catch((e) => {
  hud.textContent = `ERROR: ${e.message}`;
  console.error(e);
});
