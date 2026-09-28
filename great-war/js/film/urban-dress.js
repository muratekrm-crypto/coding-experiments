// Street dressing, emitted into a Batch: trees, telegraph poles and sagging wires, tram rails and
// overhead lines, advertising columns, kiosks, benches, carts, barrels, crates, café tables,
// pillar boxes, bollards, horse troughs, fountains, rubble. Also registers them as PROPS.
import * as THREE from "../vendor/three.module.min.js";
import { PROPS, place } from "./props.js";
import { rng, clamp, lerp, DEG } from "./util.js";
import { Batch, SKIP, col, shade, mix, cylGeo, latheGeo, sphereGeo, kcached } from "./urban-kit.js";
import { addLamp } from "./architecture.js";
import { posterAtlas } from "./urban-signs.js";

const IRON = 0x1c1f22;

// ---------------------------------------------------------------- trees
// kind: plane | lime | chestnut | poplar | cypress | palm | bare (winter plane) ; s = scale
// foliage lump: a smooth low sphere with a lumpy, displaced surface (indexed, smooth normals)
const lumpCache = new Map();
function lump(seed) {
  const k = seed % 6;
  if (lumpCache.has(k)) return lumpCache.get(k);
  const g = new THREE.SphereGeometry(1, 9, 7);
  const p = g.attributes.position, v = new THREE.Vector3();
  const r = rng(k * 31 + 7);
  const bumps = Array.from({ length: 7 }, () => [new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.12 + r() * 0.2]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let d = 1;
    for (const [b, a] of bumps) d += a * Math.max(0, v.dot(b) - 0.55) * 2.2;
    d -= 0.18 * Math.max(0, -v.y);
    v.multiplyScalar(d);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  lumpCache.set(k, g);
  return g;
}
export function addTree(B, x, y, z, o = {}) {
  const r = rng(o.seed ?? Math.floor((x * 13.1 + z * 7.3) * 100));
  const kind = o.kind || "plane";
  const s = (o.scale ?? 1) * (0.85 + r() * 0.3);
  const bark = shade(kind === "plane" || kind === "bare" ? 0x7a7466 : 0x3e3428, 0.9 + r() * 0.2);
  const leaf = shade(o.leaf ?? { plane: 0x484c3c, lime: 0x4c5240, chestnut: 0x3c4236, poplar: 0x464c38, cypress: 0x2a3028, palm: 0x565a3e }[kind] ?? 0x464c3a, 0.85 + r() * 0.25);
  B.save(); B.translate(x, y, z); B.rotateY(r() * Math.PI * 2);
  if (kind === "palm") {
    const h = 7 + r() * 5;
    let px = 0, pz = 0;
    for (let i = 0; i < 6; i++) { const nx = px + (r() - 0.3) * 0.25, nz = pz + (r() - 0.5) * 0.2; B.beam("bark", [px, (i * h) / 6, pz], [nx, ((i + 1) * h) / 6, nz], 0.32 - i * 0.025, bark); px = nx; pz = nz; }
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + r() * 0.3, L = 3.2 + r() * 1.2;
      const p1 = [px + Math.cos(a) * L * 0.5, h + 0.6, pz + Math.sin(a) * L * 0.5], p2 = [px + Math.cos(a) * L, h - 0.8 - r() * 0.8, pz + Math.sin(a) * L];
      B.beam("foliage", [px, h, pz], p1, 0.12, leaf, 0.7); B.beam("foliage", p1, p2, 0.1, leaf, 0.55);
    }
    B.restore(); return;
  }
  if (kind === "cypress" || kind === "poplar") {
    const h = (kind === "cypress" ? 11 : 16) * s;
    B.cyl("bark", 0, h * 0.1, 0, 0.22, 0.16, h * 0.2, 6, bark);
    const rr = kind === "cypress" ? 1.1 : 1.6;
    B.geom("foliage", latheGeo([[0.01, 0], [rr * 0.7, h * 0.08], [rr, h * 0.3], [rr * 0.85, h * 0.6], [rr * 0.4, h * 0.85], [0.01, h]], 9), leaf, new THREE.Matrix4().makeTranslation(0, h * 0.12, 0));
    B.restore(); return;
  }
  // broadleaf: trunk, a few limbs, foliage clumps (or bare branches in winter)
  const th = (kind === "bare" ? 5.5 : 4.2) * s, tr = 0.2 * s;
  B.cyl("bark", 0, th / 2, 0, tr * 1.25, tr * 0.8, th, 7, bark);
  const limbs = kind === "bare" ? 7 : 5;
  const tops = [];
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + r() * 0.8, lean = 0.35 + r() * 0.35;
    const L = (kind === "bare" ? 4.5 : 3.6) * s * (0.8 + r() * 0.4);
    const p0 = [0, th * (0.8 + r() * 0.2), 0];
    const p1 = [Math.cos(a) * L * lean, p0[1] + L * 0.85, Math.sin(a) * L * lean];
    B.beam("bark", p0, p1, tr * 0.55, bark);
    tops.push(p1);
    if (kind === "bare") for (let k = 0; k < 3; k++) {
      const a2 = a + (r() - 0.5) * 1.6, L2 = L * (0.4 + r() * 0.3);
      const p2 = [p1[0] + Math.cos(a2) * L2 * 0.6, p1[1] + L2 * (0.5 + r() * 0.4), p1[2] + Math.sin(a2) * L2 * 0.6];
      B.beam("bark", p1, p2, tr * 0.25, bark);
      const p3 = [p2[0] + (r() - 0.5) * L2, p2[1] + L2 * 0.5, p2[2] + (r() - 0.5) * L2];
      B.beam("bark", p2, p3, tr * 0.12, bark);
    }
  }
  if (kind !== "bare") {
    // crown: many small clumps scattered over an ellipsoid shell, lighter on top
    // crown: a few big lumpy masses, the edges broken by smaller ones (reads as drawn foliage)
    const cy0 = th + 3.2 * s, rx = 3.6 * s, ry = 2.8 * s;
    const n = o.clumps ?? 16;
    for (let i = 0; i < n; i++) {
      const big = i < 5;
      const u = big ? (r() - 0.35) * 0.9 : r() * 1.7 - 0.7, a = r() * Math.PI * 2, sh = big ? 0.35 + r() * 0.25 : 0.8 + r() * 0.3;
      const q = Math.sqrt(Math.max(0, 1 - u * u));
      const cx = Math.cos(a) * q * rx * sh, cy = cy0 + u * ry * sh, cz = Math.sin(a) * q * rx * sh;
      const rad = (big ? 2.1 + r() * 0.6 : 0.9 + r() * 0.6) * s;
      B.geom("foliage", lump(i + Math.floor(r() * 6)), shade(leaf, 0.72 + r() * 0.16 + (u + 1) * 0.12), new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.5, r() * 6, r() * 0.5)), new THREE.Vector3(rad * (1 + r() * 0.3), rad * 0.72, rad * (1 + r() * 0.3))));
    }
    for (const t of tops) B.beam("bark", t, [t[0] * 1.3, cy0 + ry * 0.4, t[2] * 1.3], tr * 0.25, bark);
  }
  B.restore();
}
// iron tree grille and guard around a boulevard tree
export function addTreeGuard(B, x, y, z) {
  B.boxMM("iron", x - 0.7, y, z - 0.7, x + 0.7, y + 0.03, z + 0.7, col(IRON), SKIP.ny);
  for (const a of [0, 1, 2, 3]) { const ax = Math.cos(a * Math.PI / 2) * 0.28, az = Math.sin(a * Math.PI / 2) * 0.28; B.beam("iron", [x + ax, y, z + az], [x + ax * 0.9, y + 1.6, z + az * 0.9], 0.025, col(IRON)); }
  B.cyl("iron", x, y + 1.55, z, 0.32, 0.3, 0.05, 8, col(IRON));
}

// ---------------------------------------------------------------- wires, poles, trams
// sagging wire from a to b as a chain of thin beams
export function addWire(B, a, b, sag = 0.6, t = 0.022, c = 0x141414) {
  const n = 10;
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 4 * sag * u * (1 - u), lerp(a[2], b[2], u)];
    B.beam("iron", prev, p, t, col(c));
    prev = p;
  }
}
// wooden telegraph pole with cross-arms and insulators; returns insulator points
export function addTelegraphPole(B, x, y, z, o = {}) {
  const h = o.h ?? 8.5, arms = o.arms ?? 2, rot = o.rot ?? 0;
  const wood = shade(0x4a3a2a, 0.9);
  B.cyl("wood", x, y + h / 2, z, 0.13, 0.1, h, 7, wood);
  const pts = [];
  for (let a = 0; a < arms; a++) {
    const ay = y + h - 0.35 - a * 0.7, aw = 1.6 - a * 0.2;
    B.save(); B.translate(x, ay, z); B.rotateY(rot);
    B.box("wood", 0, 0, 0.14, aw, 0.1, 0.1, wood, 0);
    B.restore();
    for (let i = 0; i < 4; i++) {
      const u = -aw / 2 + 0.12 + (i * (aw - 0.24)) / 3;
      const px = x + Math.cos(rot) * u + Math.sin(rot) * 0.14, pz = z - Math.sin(rot) * u + Math.cos(rot) * 0.14;
      B.cyl("glass", px, ay + 0.12, pz, 0.035, 0.03, 0.12, 5, col(0x8a9a9a));
      pts.push([px, ay + 0.18, pz]);
    }
  }
  return pts;
}
// grooved tram rails set into the cobbles (two tracks along X)
export function addTramRails(B, x0, x1, zs, gauge = 1.435) {
  for (const z of zs) for (const s of [-1, 1]) {
    const zz = z + s * gauge / 2;
    B.boxMM("iron", x0, 0.0, zz - 0.035, x1, 0.022, zz + 0.035, col(0x5a5c5e), SKIP.ny);
    B.boxMM("iron", x0, 0.0, zz - s * 0.07 - 0.02, x1, 0.012, zz - s * 0.07 + 0.02, col(0x0e0e0e), SKIP.ny);
  }
}
// overhead line: contact wires over each track, span wires between facades/poles every `every` m
export function addTramWires(B, x0, x1, zs, zL, zR, o = {}) {
  const h = o.h ?? 5.8, every = o.every ?? 32;
  const poles = o.poles;
  for (let x = x0 + 10; x < x1 - 5; x += every) {
    let a, b;
    if (poles) {
      for (const zp of [zL, zR]) { B.cyl("iron", x, 3.6, zp, 0.12, 0.08, 7.2, 8, col(0x2a2e2e)); B.cyl("iron", x, 7.3, zp, 0.1, 0.02, 0.4, 8, col(0x2a2e2e)); }
      a = [x, 6.9, zL]; b = [x, 6.9, zR];
    } else {
      a = [x, 8.5, zL]; b = [x, 8.5, zR];
      for (const p of [a, b]) B.box("iron", p[0], p[1], p[2], 0.2, 0.2, 0.08, col(0x2a2a2a), 0); // rosettes on the walls
    }
    addWire(B, a, b, 0.7, 0.02);
    for (const z of zs) B.beam("iron", [x, h + 0.25, z], [x, h, z], 0.03, col(0x202020));
  }
  for (const z of zs) for (let x = x0; x < x1; x += every) addWire(B, [x, h + 0.02, z], [Math.min(x1, x + every), h + 0.02, z], 0.12, 0.016);
}

// ---------------------------------------------------------------- street objects
// Litfaß / Morris column with pasted posters (posters come from a poster atlas material in "uv:posters")
export function addAdColumn(B, x, y, z, o = {}) {
  const paris = o.style === "paris";
  const c = paris ? shade(0x2e4034, 1) : shade(0x3a3a38, 1);
  const r = rng(Math.floor(x * 31 + z * 17));
  const R = paris ? 0.62 : 0.68, H = paris ? 3.1 : 2.9;
  B.cyl("iron", x, y + 0.2, z, R + 0.12, R + 0.08, 0.4, 16, c);
  B.cyl("plaster", x, y + 0.4 + H / 2, z, R, R, H, 12, shade(0xcfc6b0, 1));
  // posters: 12 facets
  B.bucket("uv:posters", true);
  const cells = o.cells || [[0, 0, 1, 1]];
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
    const cell = cells[Math.floor(r() * cells.length)];
    const yb = y + 0.5 + r() * 0.2, yt = y + 0.45 + H - 0.15 - r() * 0.3;
    const p = (a) => [x + Math.sin(a) * (R + 0.012), 0, z + Math.cos(a) * (R + 0.012)];
    const A = p(a0), Bp = p(a1);
    B.quad("uv:posters", [A[0], yb, A[2]], [Bp[0], yb, Bp[2]], [Bp[0], yt, Bp[2]], [A[0], yt, A[2]], shade(0xffffff, 0.85 + r() * 0.15), [[cell[0], cell[1]], [cell[2], cell[1]], [cell[2], cell[3]], [cell[0], cell[3]]]);
  }
  B.cyl("iron", x, y + 0.45 + H + 0.12, z, R + 0.16, R + 0.14, 0.24, 16, c);
  if (paris) { B.lathe("iron", [[R + 0.05, 0], [R * 0.85, 0.35], [R * 0.4, 0.75], [0.05, 1.0], [0.02, 1.3]], 14, x, y + 0.45 + H + 0.24, z, c); }
  else { B.lathe("zinc", [[R + 0.1, 0], [R * 0.9, 0.25], [R * 0.5, 0.45], [0.05, 0.6]], 14, x, y + 0.45 + H + 0.24, z, shade(0x4a5048, 1)); }
}
// Parisian / Viennese newspaper kiosk
export function addKiosk(B, x, y, z, o = {}) {
  const c = shade(o.color ?? 0x2e4034, 1);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  B.cyl("panel", 0, 1.1, 0, 1.0, 1.0, 2.2, 8, c);
  B.box("glass", 0, 1.5, 0.95, 0.9, 0.6, 0.05, col(0x1a2024), 0);
  B.box("wood", 0, 1.1, 1.05, 1.2, 0.08, 0.3, shade(0x5a4a3a, 1), 0);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.box("paper", Math.sin(a) * 0.98, 0.7, Math.cos(a) * 0.98, 0.5, 0.7, 0.02, shade(0xd8d0bc, 0.8 + (i % 3) * 0.1), 0); }
  B.cyl("iron", 0, 2.3, 0, 1.25, 1.1, 0.2, 8, c);
  B.lathe("zinc", [[1.3, 0], [1.1, 0.35], [0.6, 0.8], [0.15, 1.2], [0.03, 1.6]], 8, 0, 2.4, 0, shade(0x3e4a42, 1));
  B.restore();
}
export function addBench(B, x, y, z, rot = 0) {
  const w = shade(0x4a3a2a, 1), ir = col(IRON);
  B.save(); B.translate(x, y, z); B.rotateY(rot);
  for (const sx of [-0.8, 0.8]) { B.box("iron", sx, 0.22, 0, 0.06, 0.44, 0.5, ir, 0); B.box("iron", sx, 0.62, -0.22, 0.06, 0.5, 0.06, ir, 0); }
  for (let i = 0; i < 3; i++) B.box("wood", 0, 0.45, -0.17 + i * 0.14, 1.9, 0.04, 0.1, w, 0);
  for (let i = 0; i < 2; i++) B.box("wood", 0, 0.62 + i * 0.16, -0.25, 1.9, 0.1, 0.03, w, 0);
  B.restore();
}
export function addBarrel(B, x, y, z, s = 1, c = 0x5a4430) {
  B.lathe("wood", [[0.26 * s, 0], [0.31 * s, 0.22 * s], [0.33 * s, 0.42 * s], [0.31 * s, 0.62 * s], [0.26 * s, 0.84 * s], [0.001, 0.84 * s]], 10, x, y, z, shade(c, 1));
  for (const h of [0.1, 0.74]) B.cyl("iron", x, y + h * s, z, 0.3 * s, 0.3 * s, 0.04 * s, 10, col(0x2a2a2a));
}
export function addCrate(B, x, y, z, s = 0.6, rot = 0, c = 0x6a5234) {
  B.boxRotY("wood", x, y + s * 0.35, z, s, s * 0.7, s * 0.8, rot, shade(c, 1), 0);
}
export function addSack(B, x, y, z, rot = 0) {
  B.geom("cloth", sphereGeo(0.3, 8, 6), shade(0x9a8a6a, 1), new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.28, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0.2)), new THREE.Vector3(0.9, 1.0, 0.7)));
}
// two-wheeled handcart or a cart without its horse (shafts down)
export function addCart(B, x, y, z, rot = 0, o = {}) {
  const w = shade(o.color ?? 0x5a4632, 1), ir = col(0x222222);
  const big = o.big ?? false;
  const L = big ? 3.2 : 2.0, W = big ? 1.5 : 1.1, wr = big ? 0.75 : 0.55;
  B.save(); B.translate(x, y, z); B.rotateY(rot);
  B.save(); B.translate(0, wr + 0.1, 0); B.rotateX(big ? 0 : -0.12);
  B.boxMM("boards", -W / 2, 0, -L / 2, W / 2, 0.08, L / 2, w, 0);
  for (const s of [-1, 1]) B.boxMM("boards", s * W / 2 - 0.03, 0.08, -L / 2, s * W / 2 + 0.03, 0.5, L / 2, shade(w, 0.9), 0);
  B.boxMM("boards", -W / 2, 0.08, -L / 2 - 0.03, W / 2, 0.5, -L / 2 + 0.03, shade(w, 0.9), 0);
  for (const s of [-1, 1]) B.beam("wood", [s * 0.45, 0.02, L / 2], [s * 0.35, -wr + 0.05, L / 2 + (big ? 2.2 : 1.4)], 0.07, w);
  B.restore();
  for (const s of [-1, 1]) {
    B.save(); B.translate(s * (W / 2 + 0.08), wr, 0); B.rotateZ(Math.PI / 2);
    B.geom("wood", kcached("wheel" + wr, () => new THREE.TorusGeometry(wr, 0.05, 5, 16).rotateX(Math.PI / 2)), shade(0x3a2a1e, 1));
    B.restore();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; B.beam("wood", [s * (W / 2 + 0.08), wr + Math.cos(a) * wr, Math.sin(a) * wr], [s * (W / 2 + 0.08), wr - Math.cos(a) * wr, -Math.sin(a) * wr], 0.035, shade(0x3a2a1e, 1)); }
    B.cyl("wood", s * (W / 2 + 0.08), wr, 0, 0.09, 0.09, 0.14, 8, ir);
  }
  // load: sacks, crates, a tarpaulin or furniture
  const r = rng(Math.floor(x * 7 + z * 3));
  if (o.load !== false) for (let i = 0; i < (big ? 6 : 3); i++) addCrate(B, (r() - 0.5) * (W - 0.5), wr + 0.2, (r() - 0.5) * (L - 0.8), 0.45 + r() * 0.2, r(), r() < 0.5 ? 0x6a5234 : 0x5a4a3a);
  B.restore();
}
export function addCafe(B, x, y, z, n = 4, rot = 0) {
  const r = rng(Math.floor(x * 11 + z * 5));
  B.save(); B.translate(x, y, z); B.rotateY(rot);
  for (let i = 0; i < n; i++) {
    const tx = (i - (n - 1) / 2) * 1.6 + (r() - 0.5) * 0.3, tz = (r() - 0.5) * 0.5;
    B.cyl("iron", tx, 0.36, tz, 0.03, 0.03, 0.72, 6, col(IRON));
    B.cyl("iron", tx, 0.02, tz, 0.22, 0.2, 0.04, 8, col(IRON));
    B.cyl("stone", tx, 0.73, tz, 0.33, 0.33, 0.03, 12, shade(0xd8d0c0, 1));
    for (const s of [-1, 1]) {
      const cx = tx + s * 0.55, ang = s * 0.3 + (r() - 0.5);
      B.save(); B.translate(cx, 0, tz); B.rotateY(ang + (s > 0 ? Math.PI : 0) + Math.PI / 2);
      B.cyl("wood", 0, 0.46, 0, 0.2, 0.2, 0.04, 10, shade(0x3a2a1c, 1));
      for (const [lx, lz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) B.beam("wood", [lx, 0, lz], [lx * 0.8, 0.45, lz * 0.8], 0.025, shade(0x3a2a1c, 1));
      B.beam("wood", [-0.16, 0.46, -0.16], [-0.1, 0.9, -0.2], 0.025, shade(0x3a2a1c, 1)); B.beam("wood", [0.16, 0.46, -0.16], [0.1, 0.9, -0.2], 0.025, shade(0x3a2a1c, 1));
      B.boxRotZ("wood", 0, 0.88, -0.2, 0.3, 0.04, 0.03, 0, shade(0x3a2a1c, 1), 0);
      B.restore();
    }
  }
  B.restore();
}
export function addPillarBox(B, x, y, z) {
  B.cyl("iron", x, y + 0.7, z, 0.28, 0.28, 1.4, 12, shade(0x8a1a14, 1));
  B.lathe("iron", [[0.31, 0], [0.3, 0.1], [0.2, 0.22], [0.001, 0.26]], 12, x, y + 1.4, z, shade(0x8a1a14, 1));
  B.box("iron", x, y + 1.15, z + 0.27, 0.22, 0.04, 0.04, col(0x111111), 0);
}
export function addBollard(B, x, y, z) { B.lathe("iron", [[0.14, 0], [0.12, 0.6], [0.14, 0.7], [0.08, 0.85], [0.001, 0.9]], 8, x, y, z, col(0x2a2c2c)); }
export function addHydrant(B, x, y, z) { B.cyl("iron", x, y + 0.35, z, 0.1, 0.1, 0.7, 8, shade(0x3a4a3a, 1)); B.lathe("iron", [[0.12, 0], [0.08, 0.1], [0.001, 0.14]], 8, x, y + 0.7, z, shade(0x3a4a3a, 1)); }
export function addTrough(B, x, y, z, rot = 0) { B.save(); B.translate(x, y, z); B.rotateY(rot); B.boxMM("stone", -1.2, 0, -0.4, 1.2, 0.7, 0.4, shade(0x8a8478, 1), SKIP.ny); B.face("glass", 0, 0.66, 0, 1.1, 0, 0, 0, 0, -0.32, col(0x1a2224)); B.restore(); }
// public fountain: Ottoman çeşme (wall fountain) or a basin with a column
export function addFountain(B, x, y, z, o = {}) {
  const stone = shade(o.color ?? 0xb8b0a0, 1);
  if (o.style === "ottoman") {
    B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
    B.boxMM("ashlar", -1.4, 0, -0.6, 1.4, 3.4, 0.3, stone, SKIP.ny);
    B.boxMM("trim", -1.7, 3.4, -0.7, 1.7, 3.7, 0.9, shade(0xa89a88, 1), 0);
    B.boxMM("stone", -1.0, 0, 0.3, 1.0, 0.5, 0.9, shade(0x9a9080, 1), SKIP.ny);
    B.boxMM("trim", -0.7, 1.0, 0.3, 0.7, 2.6, 0.34, shade(0xd0c8b4, 1), 0);
    B.cyl("gilt", 0, 1.2, 0.45, 0.03, 0.03, 0.3, 6, col(0x8a7040));
    B.restore(); return;
  }
  // octagonal basin with a moulded rim, a pillar with spouts, a small bowl and a finial
  B.geom("ashlar", new THREE.CylinderGeometry(2.6, 2.7, 0.75, 8, 1), stone, new THREE.Matrix4().makeTranslation(x, y + 0.37, z));
  B.geom("trim", new THREE.CylinderGeometry(2.75, 2.75, 0.14, 8, 1), shade(stone, 1.08), new THREE.Matrix4().makeTranslation(x, y + 0.8, z));
  B.face("glass", x, y + 0.7, z, 2.3, 0, 0, 0, 0, -2.3, col(0x182024));
  B.cyl("ashlar", x, y + 1.3, z, 0.5, 0.55, 1.8, 8, stone);
  B.lathe("stone", [[0.3, 0], [1.1, 0.25], [1.2, 0.4], [0.3, 0.5]], 12, x, y + 2.2, z, stone);
  B.lathe("stone", [[0.3, 0], [0.26, 0.9], [0.4, 1.0], [0.2, 1.3], [0.001, 1.6]], 8, x, y + 2.7, z, stone);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; B.beam("iron", [x + Math.sin(a) * 0.5, y + 1.6, z + Math.cos(a) * 0.5], [x + Math.sin(a) * 0.8, y + 1.55, z + Math.cos(a) * 0.8], 0.05, col(0x5a5040)); }
}
// rubble heaps and broken beams (shelled streets)
export function addRubble(B, x, y, z, s = 1, seed = 1, c = 0x8a7a66) {
  const r = rng(seed);
  for (let i = 0; i < Math.round(14 * s); i++) {
    const a = r() * Math.PI * 2, d = r() * 1.6 * s, h = (1 - d / (1.6 * s)) * 0.9 * s;
    const bs = 0.2 + r() * 0.5;
    B.boxRotY(r() < 0.3 ? "brick" : "rubble", x + Math.cos(a) * d, y + h * r(), z + Math.sin(a) * d, bs * (1 + r()), bs * 0.6, bs, r() * 3, shade(c, 0.6 + r() * 0.5), 0);
  }
  for (let i = 0; i < Math.round(2 * s); i++) B.beam("wood", [x + (r() - 0.5) * 2 * s, y, z + (r() - 0.5) * 2 * s], [x + (r() - 0.5) * 3 * s, y + 0.5 + r() * s, z + (r() - 0.5) * 3 * s], 0.12, col(0x2a2018));
}
// sandbag or barricade line (carts, barrels, beams) across a street
export function addBarricade(B, x0, z0, x1, z1, seed = 3) {
  const r = rng(seed);
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.3));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = lerp(x0, x1, u), z = lerp(z0, z1, u);
    const k = r();
    if (k < 0.3) addBarrel(B, x, 0, z, 1, 0x4a3a2a);
    else if (k < 0.6) addCrate(B, x, 0, z, 0.7 + r() * 0.3, r(), 0x5a4a34);
    else addRubble(B, x, 0, z, 0.6, i * 7 + seed);
  }
  B.beam("wood", [x0, 0.9, z0], [x1, 0.7, z1], 0.18, col(0x3a2c20));
}

// ---------------------------------------------------------------- props (standalone)
function propFrom(fn, p, focus = [0, 1.5, 0], mats = {}) {
  const B = new Batch();
  fn(B);
  const g = B.build({ mats });
  const root = new THREE.Group(); root.add(g);
  return { object: place(root, p), focus };
}
// PROPS.lamppost { style: vienna|paris|london|ottoman|plain|wall, lit, power, range, double }
PROPS.lamppost = (p) => {
  const B = new Batch();
  const info = addLamp(B, 0, 0, 0, { ...p, rot: 0 });
  const g = B.build();
  const root = new THREE.Group(); root.add(g);
  if (p.lit) { const l = new THREE.PointLight(0xffb060, p.power ?? 6, p.range ?? 18, 1.7); l.position.set(...info.lamp); root.add(l); }
  return { object: place(root, p), focus: info.lamp };
};
// PROPS.streettree { kind: plane|lime|chestnut|poplar|cypress|palm|bare, scale, guard }
PROPS.streettree = (p) => propFrom((B) => { addTree(B, 0, 0, 0, { kind: p.kind, scale: p.scale, seed: p.seed }); if (p.guard) addTreeGuard(B, 0, 0, 0); }, p, [0, 3, 0]);
// PROPS.adcolumn { style: paris|vienna, lang }
PROPS.adcolumn = (p) => { const pa = posterAtlas(p.lang || (p.style === "paris" ? "fr" : "de")); return propFrom((B) => addAdColumn(B, 0, 0, 0, { style: p.style, cells: pa.cells }), p, [0, 2, 0], { "uv:posters": pa.mat }); };
PROPS.kiosk = (p) => propFrom((B) => addKiosk(B, 0, 0, 0, p), p, [0, 1.5, 0]);
PROPS.streetbench = (p) => propFrom((B) => addBench(B, 0, 0, 0), p, [0, 0.5, 0]);
PROPS.handcart = (p) => propFrom((B) => addCart(B, 0, 0, 0, 0, { big: p.big, load: p.load, color: p.color }), p, [0, 0.8, 0]);
PROPS.barrels = (p) => propFrom((B) => { const r = rng(p.seed ?? 4); for (let i = 0; i < (p.n ?? 3); i++) addBarrel(B, (r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.2, 1, 0x5a4430); }, p, [0, 0.5, 0]);
PROPS.cafe = (p) => propFrom((B) => addCafe(B, 0, 0, 0, p.n ?? 4), p, [0, 0.8, 0]);
PROPS.pillarbox = (p) => propFrom((B) => addPillarBox(B, 0, 0, 0), p, [0, 1, 0]);
PROPS.fountain = (p) => propFrom((B) => addFountain(B, 0, 0, 0, p), p, [0, 1.2, 0]);
PROPS.rubble = (p) => propFrom((B) => addRubble(B, 0, 0, 0, p.size ?? 1, p.seed ?? 1, p.color ?? 0x8a7a66), p, [0, 0.4, 0]);
PROPS.barricade = (p) => propFrom((B) => addBarricade(B, -(p.w ?? 6) / 2, 0, (p.w ?? 6) / 2, 0, p.seed ?? 3), p, [0, 0.8, 0]);
PROPS.telegraphpole = (p) => propFrom((B) => addTelegraphPole(B, 0, 0, 0, p), p, [0, 5, 0]);
