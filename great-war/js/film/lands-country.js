// Forests and open country: the Compiègne / Crépy forest clearing with its railway sidings, the lakes
// and pine woods of Masuria (Tannenberg), French fields with poplar-lined roads, a village church,
// haystacks and wheat. The focus (0, 0) sits at y = 0 on a level pad.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { box, lathe, cached } from "./figures.js";
import { M, mesh } from "./props.js";
import { building } from "./architecture.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, DEG } from "./util.js";
import { ridged, col, mix3, mul3, polyDist, mergeGeos, instances, rockMat, vcMat } from "./lands-kit.js";

const bump = (u) => Math.exp(-u * u);

// ---------------------------------------------------------------- height functions
// Gently rolling farmland / forest floor; optional lakes carved below the water level W.
export function country(o = {}) {
  const amp = o.amp ?? 1;
  const lakes = o.lakes || [];
  const road = o.road;
  const W = -1.6;
  const raw = (x, z) => {
    let y = (fbm2(x * 0.0022, z * 0.0022) * 16 + fbm2(x * 0.007, z * 0.007) * 3.5) * amp + fbm2(x * 0.05, z * 0.05) * 0.25;
    for (const l of lakes) {
      const d = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) + fbm2(x * 0.01 + l.x, z * 0.01) * 0.25;
      if (d < 1.6) y = lerp(y, W - 2.5 - 2 * (1 - d), 1 - smoothstep(0.85, 1.25, d));
    }
    return y;
  };
  const c = raw(0, 0);
  const hf = (x, z) => {
    let y = raw(x, z) - c;
    const d = Math.hypot(x, z);
    y = lerp(y, 0, 1 - smoothstep(o.pad ?? 25, (o.pad ?? 25) * 2.4, d));
    if (road) { const q = roadDist(road, x, z); if (q < 8) y = lerp(y, y * 0.6 + (raw(x, z) - c) * 0.4 - 0.12, 1 - smoothstep(3, 8, q)); }
    return y;
  };
  return { hf, W: W - c, lakes, road, extent: [-3200, -3200, 3200, 3200], detail: [-420, -460, 420, 320], step: 3.2 };
}
// distance to a straight road {z (offset), angle (degrees, 0 = along X)} or {pts}
export function roadDist(road, x, z) {
  if (road.pts) return polyDist(road.pts, x, z).d;
  const a = (road.angle ?? 0) * DEG;
  return Math.abs(-(x - (road.x ?? 0)) * Math.sin(a) + (z - (road.z ?? 0)) * Math.cos(a));
}

// ---------------------------------------------------------------- paints
const C = {
  wheat: col(0xa89560), wheat2: col(0x96844e), stubble: col(0x9a8c66), plough: col(0x5e5040), pasture: col(0x5e6a3e), pasture2: col(0x6e7648),
  hedge: col(0x2e3624), road: col(0x9a907c), mud: col(0x4e4638), leaves: col(0x5a4632), moss: col(0x4a5234), sand: col(0x9c8e70), reed: col(0x6a6a44),
  snow: col(0xd8dde4),
};
// Patchwork of fields in a rotated grid, hedgerows along the boundaries, the road; or forest floor.
export function countryPaint(T, o = {}) {
  const forestFloor = o.floor === "forest";
  const winter = o.season === "winter", autumn = o.season === "autumn";
  const ang = (o.gridAngle ?? 12) * DEG, ca = Math.cos(ang), sa = Math.sin(ang);
  return (x, y, z, nx, ny, nz) => {
    const n1 = fbm2(x * 0.03, z * 0.03), n2 = fbm2(x * 0.12 + 4, z * 0.12);
    let c;
    if (forestFloor) {
      c = mix3(C.leaves, C.moss, clamp(0.5 + n1));
      c = mix3(c, C.mud, smoothstep(0.1, 0.5, n2) * 0.4);
    } else {
      const u = x * ca + z * sa, v = -x * sa + z * ca;
      const fu = Math.floor(u / (120 + 40 * noise2(Math.floor(v / 90), 1.3))), fv = Math.floor(v / 90);
      const cell = (noise2(fu * 1.7 + 0.3, fv * 2.3 + 0.7) + 1) / 2;
      const crops = [C.wheat, C.stubble, C.pasture, C.plough, C.wheat2, C.pasture2];
      c = crops[Math.floor(cell * 5.999)];
      // furrows / drill rows
      c = mul3(c, 0.92 + 0.08 * Math.sin(u * 2.2));
      c = mix3(c, mul3(c, 0.8), smoothstep(0.2, 0.6, n1) * 0.4);
      // hedgerows on the field boundaries
      const bu = Math.abs(((u / (120 + 40 * noise2(Math.floor(v / 90), 1.3))) % 1 + 1) % 1 - 0.5), bv = Math.abs(((v / 90) % 1 + 1) % 1 - 0.5);
      const hedge = Math.max(smoothstep(0.47, 0.495, bu), smoothstep(0.465, 0.49, bv)) * (noise2(x * 0.01, z * 0.01) > -0.3 ? 1 : 0);
      c = mix3(c, C.hedge, hedge * 0.85);
    }
    if (T.road) { const q = roadDist(T.road, x, z); c = mix3(c, C.road, 1 - smoothstep(3.2, 4.4, q)); c = mix3(c, C.mud, (1 - smoothstep(0, 1.4, Math.abs(q - 2))) * 0.35); }
    for (const l of T.lakes || []) { const d = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz); if (d < 1.4) c = mix3(c, mix3(C.sand, C.reed, clamp(0.5 + n2)), 1 - smoothstep(1.0, 1.25, d)); }
    if (winter && o.snow) c = mix3(c, C.snow, clamp(0.75 + ny * 0.25 - n2 * 0.2));
    else if (winter) c = mul3(mix3(c, C.mud, 0.35), 0.9);
    else if (autumn) c = mix3(c, C.leaves, 0.2);
    return c;
  };
}

// ---------------------------------------------------------------- dressing
// Wheat / grass clump: a sheaf of thin blades with ears (vertex-coloured). Unit ~1 m.
export function wheatGeometry(seed = 1, stalks = 9, ears = true) {
  return cached(`cty-wheat:${seed}:${stalks}:${ears}`, () => {
    const r = rng(seed);
    const pos = [], cols = [];
    const cS = new THREE.Color(0xa8965a), cE = new THREE.Color(0xd2b872), cB = new THREE.Color(0x6e6438);
    const tri = (a, b, c2, ca, cb, cc) => { pos.push(...a, ...b, ...c2); cols.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); };
    for (let i = 0; i < stalks; i++) {
      const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5, h = 0.8 + r() * 0.35, lean = (r() - 0.5) * 0.25, a = r() * Math.PI;
      const w = 0.018, dx = Math.cos(a) * w, dz = Math.sin(a) * w;
      const top = [x + lean, h, z + lean * 0.4];
      tri([x - dx, 0, z - dz], [x + dx, 0, z + dz], top, cB, cB, cS);
      if (ears) { const e = 0.03; tri([top[0] - dz * 2, h - 0.14, top[2] + dx * 2], [top[0] + dz * 2, h - 0.14, top[2] - dx * 2], [top[0] + lean * 0.1, h + 0.06, top[2]], cE, cE, cE); tri([top[0] - e, h - 0.12, top[2]], [top[0] + e, h - 0.12, top[2]], [top[0], h + 0.05, top[2] + e], cE, cE, cE); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    g.userData.cached = true;
    return g;
  });
}
// A haystack / wheat stook: a rounded cone of straw
export function haystack(o = {}) {
  const straw = M("cty-straw", { color: o.color ?? 0x9a8656, roughness: 1, pattern: "hair", patScale: 1, hatch: 1.3, lineW: 0.8 });
  const g = lathe([[2.4, 0], [2.6, 0.8], [2.4, 2.2], [1.6, 3.6], [0.5, 4.4], [0.0, 4.6]], 14);
  const m = mesh(g, straw);
  return m;
}
// A village church: nave, choir, a square tower with a slate spire (French / Flemish village)
export function church(o = {}) {
  const g = new THREE.Group();
  const stone = M("cty-church", { color: o.color ?? 0x8e887a, roughness: 0.95, pattern: "stone", patScale: 1.1, grime: 0.6, lineW: 1 });
  const slate = M("cty-slate", { color: 0x3e4248, roughness: 0.7, pattern: "tiles", patScale: 2.5 });
  const dark = M("cty-dark", { color: 0x14161a, roughness: 1 });
  g.add(mesh(new THREE.BoxGeometry(10, 9, 26), stone, [0, 4.5, 0]));
  const roof = new THREE.CylinderGeometry(0.01, 7.6, 5.4, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1, 1, 26 / 7.6 / 1.41 * 1.02);
  g.add(mesh(roof, slate, [0, 11.7, 0]));
  g.add(mesh(new THREE.BoxGeometry(8, 7, 7), stone, [0, 3.5, -16]));
  g.add(mesh(new THREE.BoxGeometry(6.4, 24, 6.4), stone, [0, 12, 14.5]));
  const sp = new THREE.ConeGeometry(4.6, 15, 8); sp.rotateY(Math.PI / 8);
  g.add(mesh(sp, slate, [0, 31.5, 14.5]));
  g.add(mesh(new THREE.BoxGeometry(0.15, 2.2, 0.15), M("cty-iron", { color: 0x222222, metalness: 0.5 }), [0, 40, 14.5]));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.add(mesh(new THREE.PlaneGeometry(1.4, 3.6), dark, [s * 5.02, 5, -8 + i * 5.2], [0, s * 90, 0]));
  g.add(mesh(new THREE.PlaneGeometry(1.6, 2.4), dark, [0, 18, 17.72]));
  g.add(mesh(new THREE.PlaneGeometry(2, 3.2), dark, [0, 1.6, 17.72]));
  if (o.ruined) g.children.slice(-1);
  return g;
}
// Railway sidings for the forest clearing: parallel tracks on ballast with buffer stops
export function sidings(xs, o = {}) {
  const g = new THREE.Group();
  const len = o.length ?? 300, hAt = o.heightAt || (() => 0);
  const railM = M("cty-rail", { color: 0x3a3634, metalness: 0.6, roughness: 0.4, lineW: 0.8 });
  const sleeperM = M("cty-sleeper", { color: 0x3a2e24, roughness: 0.9, pattern: "planks", patScale: 5 });
  const ballastM = M("cty-ballast", { color: 0x56524a, roughness: 1, pattern: "plaster", patScale: 3, hatch: 1.3 });
  const sl = [];
  const rails = [], bal = [];
  for (const x of xs) {
    const bg = new THREE.CylinderGeometry(1.7, 2.6, 0.5, 4, 1); bg.rotateY(Math.PI / 4); bg.scale(1, 1, len / (2.6 * Math.SQRT2)); bg.translate(x, hAt(x, 0) + 0.02, 0); bal.push(bg);
    for (const s of [-0.7175, 0.7175]) { const rg = new THREE.BoxGeometry(0.07, 0.14, len); rg.translate(x + s, hAt(x, 0) + 0.45, 0); rails.push(rg); }
    for (let z = -len / 2; z < len / 2; z += 0.65) sl.push([x, hAt(x, z) + 0.31, z]);
    if (o.buffers !== false) {
      const bs = new THREE.Group();
      bs.add(mesh(new THREE.BoxGeometry(3.2, 1.2, 1.2), M("cty-buffer", { color: 0x3e3226, pattern: "planks", patScale: 4 }), [0, 0.9, 0]));
      for (const s of [-0.9, 0.9]) bs.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 10), railM, [s, 1.05, 0.8], [90, 0, 0]));
      bs.position.set(x, hAt(x, -len / 2 + 4), -len / 2 + 4);
      g.add(bs);
    }
  }
  const si = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.14, 0.24), sleeperM, sl.length);
  const o3 = new THREE.Object3D();
  sl.forEach(([x, y, z], i) => { o3.position.set(x, y, z); o3.updateMatrix(); si.setMatrixAt(i, o3.matrix); });
  si.receiveShadow = true;
  g.add(si);
  const rm = new THREE.Mesh(mergeGeos(rails), railM); rm.castShadow = true; g.add(rm);
  const bm = new THREE.Mesh(mergeGeos(bal), ballastM); bm.receiveShadow = true; g.add(bm);
  return g;
}
