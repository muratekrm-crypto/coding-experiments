// Gallipoli: height functions and set dressing for the peninsula's coasts and ridges.
// Convention: the sea lies toward +Z, the land rises toward -Z; the set's focus is near (0, 0).
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { box, lathe, cached, tube } from "./figures.js";
import { M, mesh } from "./props.js";
import { building } from "./architecture.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, DEG } from "./util.js";
import { ridged, smin, smax, col, mix3, mul3, polyDist, mergeGeos, rockGeometry, scatterPoints, instances, rockMat, vcMat } from "./lands-kit.js";

const sq = (v) => v * v;
const bump = (u) => Math.exp(-u * u);

// ---------------------------------------------------------------- Anzac Cove (Arıburnu) and North Beach
// Cove between Arıburnu point (-X, north) and Hell Spit (+X); North Beach runs on to the north below
// the pale scarps of Russell's Top and the Sphinx; ridges of ~100-130 m, the Sarı Bair range inland.
export function anzac(o = {}) {
  const W = -0.35; // water level
  const amp = o.amp ?? 1;
  const shoreZ = (x) => {
    const cove = smoothstep(-600, -430, x) * (1 - smoothstep(390, 560, x));
    return 30 - 27 * cove + 46 * bump((x + 450) / 70) + 26 * bump((x - 430) / 80) + fbm2(x * 0.012, 1.3) * 7 + fbm2(x * 0.05, 4.1) * 1.5;
  };
  const beachW = (x) => clamp(13 + fbm2(x * 0.008, 8.8) * 10 - 13 * bump((x + 450) / 60) - 8 * bump((x - 430) / 60), 1.5, 26);
  const gullies = [
    { pts: [[140, -10], [170, -150], [260, -330], [330, -520], [360, -700]], w: 55, depth: 0.62 },   // Shrapnel Gully / Monash Valley
    { pts: [[-300, 10], [-330, -140], [-300, -300], [-240, -480]], w: 38, depth: 0.45 },               // Ari Burnu gully
    { pts: [[-640, 25], [-600, -160], [-520, -380], [-420, -640]], w: 45, depth: 0.55 },               // below Walker's Ridge
    { pts: [[-1150, 30], [-1050, -300], [-900, -700], [-760, -1100]], w: 70, depth: 0.6 },             // the Aghyl / Chailak Dere
  ];
  const sphinx = { x: -700, z: -150 };
  const hf = (x, z) => {
    const zs = shoreZ(x), d = zs - z, b = beachW(x);
    if (d < -4) return W - 0.34 - 22 * (1 - Math.exp((d + 4) / 160)) + fbm2(x * 0.02, z * 0.02) * 0.4;
    const yb = W + d * 0.085;
    if (d < b) return yb + fbm2(x * 0.3, z * 0.3) * 0.05;
    const rise = d - b;
    // massif: plateau heights of ~100 m by the coast rising to the Sarı Bair range inland
    let H = (92 + 26 * fbm2(x * 0.0035, z * 0.0035) + 0.11 * Math.max(0, d - 280)) * amp;
    // Russell's Top above North Beach (high, flat) and the low knoll of Arıburnu point
    H += 42 * bump((x + 690) / 200) * smoothstep(40, 170, d) * (1 - smoothstep(520, 900, d)) * amp;
    H *= 1 - 0.6 * bump((x + 450) / 120) * (1 - smoothstep(70, 280, d));
    H = smin(H, 265, 40);
    const lam = 42 + 22 * (0.5 + 0.5 * fbm2(x * 0.006, 2.2));
    const p = 1 - Math.exp(-rise / lam) * (1 + rise / (lam * 3));
    // valley network (valleys run inland); interfluves become ridges and plateaus
    const wx = x * 0.0048 + fbm2(x * 0.003, z * 0.003) * 1.1;
    const wz = z * 0.0021 + fbm2(x * 0.003 + 7, z * 0.003) * 0.8;
    const v1 = Math.pow(smoothstep(0.02, 0.36, Math.abs(noise2(wx, wz))), 0.8);
    const v2 = smoothstep(0.0, 0.3, Math.abs(noise2(wx * 2.6 + 3.3, wz * 2.2 + 1.7)));
    const v3 = smoothstep(0.0, 0.25, Math.abs(noise2(wx * 6.1 + 9.1, wz * 5.3 + 4.4)));
    let E = 0.22 + 0.78 * v1 * (0.55 + 0.3 * v2 + 0.15 * v3);
    for (const gl of gullies) {
      const { d: gd, u } = polyDist(gl.pts, x, z);
      if (gd < gl.w * 2) E = Math.min(E, lerp(1, 1 - gl.depth * (1 - u * 0.5), 1 - smoothstep(gl.w * 0.12, gl.w, gd)));
    }
    // Russell's Top and the Sphinx spur
    const sd = Math.hypot((x - sphinx.x) / 70, (z - sphinx.z) / 110);
    E = Math.max(E, 1.05 * bump(sd * 0.9));
    let y = H * E * p;
    y = smin(y, H * 0.95, 5);                         // flat-topped plateaus with sharp scarps
    // clay and sandstone beds: faint steps on the steep faces
    const step = 7.5, q = y / step, fq = q - Math.floor(q);
    y += (smoothstep(0.55, 0.9, fq) - fq) * step * 0.35 * smoothstep(0.1, 0.5, p) * (0.6 + 0.4 * fbm2(x * 0.01, z * 0.01));
    y += fbm2(x * 0.045, z * 0.045) * 2.6 * p + fbm2(x * 0.19, z * 0.19) * 0.6 * p;
    // the inland heights: Baby 700, Battleship Hill, Chunuk Bair rising behind
    y += 70 * smoothstep(500, 1400, d) * (0.6 + 0.4 * ridged(x * 0.0022 + 3.1, z * 0.0022, 3));
    return yb + y;
  };
  return { hf, W, shoreZ, beachW, sphinx, gullies, extent: [-2400, -2600, 2400, 2600], detail: [-850, -600, 650, 220], step: 4, focus: [0, -20] };
}

// ---------------------------------------------------------------- Cape Helles: V Beach and Seddülbahir
// A broad sandy beach in a shallow amphitheatre; the old fort and village on the +X headland,
// Cape Helles on the -X headland; the ground rises gently inland toward Achi Baba (Alçıtepe).
export function helles(o = {}) {
  const W = -0.35;
  const shoreZ = (x) => {
    const bay = smoothstep(-420, -250, x) * (1 - smoothstep(170, 300, x));
    return 60 - 62 * bay + 30 * bump((x - 330) / 110) + 20 * bump((x + 480) / 90) + fbm2(x * 0.015, 2.1) * 5;
  };
  const beachW = (x) => clamp(24 + fbm2(x * 0.01, 3.3) * 8 - 22 * bump((x - 340) / 90) - 18 * bump((x + 480) / 80), 2, 34);
  const fort = { x: 290, z: -40 };
  const hf = (x, z) => {
    const zs = shoreZ(x), d = zs - z, b = beachW(x);
    if (d < -4) return W - 0.34 - 18 * (1 - Math.exp((d + 4) / 200)) + fbm2(x * 0.02, z * 0.02) * 0.3;
    const yb = W + d * 0.075;
    if (d < b) return yb + fbm2(x * 0.3, z * 0.3) * 0.04;
    const rise = d - b;
    // amphitheatre slopes to a 30-35 m terrace, then the long glacis toward Achi Baba
    const H1 = (30 + 8 * fbm2(x * 0.006, 1.1)) * (o.amp ?? 1);
    const p1 = 1 - Math.exp(-rise / 34);
    const H2 = 0.045 * Math.max(0, rise - 120) + 60 * smoothstep(1500, 3600, rise);
    const head = 14 * bump((x - fort.x) / 150) * bump((z - fort.z) / 140);
    const vx = x * 0.006 + fbm2(x * 0.004, z * 0.004), vz = z * 0.003;
    const E = 0.55 + 0.45 * smoothstep(0, 0.4, Math.abs(noise2(vx, vz)));
    let y = H1 * p1 * lerp(1, E, smoothstep(0, 60, rise) * (1 - smoothstep(200, 400, rise))) + H2 + head * p1;
    y += fbm2(x * 0.04, z * 0.04) * 1.6 * p1 + fbm2(x * 0.2, z * 0.2) * 0.4 * p1;
    // the fort platform
    const fd = Math.max(Math.abs(x - fort.x) - 66, Math.abs(z - fort.z) - 52);
    if (fd < 60) y = lerp(y, 33, 1 - smoothstep(0, 60, fd));
    return yb + y;
  };
  return { hf, W, shoreZ, beachW, fort, extent: [-2400, -3800, 2400, 2600], detail: [-650, -520, 600, 220], step: 4, focus: [0, -20] };
}

// ---------------------------------------------------------------- Sarı Bair ridge (Chunuk Bair / Conkbayırı, Baby 700)
// The crest runs along X through the focus (y = 0 on the crest). Seaward (+Z) spurs and ravines fall
// ~260 m to the Aegean about 2.2 km away; landward (-Z) the ground drops into steep ravines.
export function ridge(o = {}) {
  const top = o.height ?? 262;
  const W = -top - 0.35;
  const shoreZ = (x) => 2150 + fbm2(x * 0.001, 3.3) * 220 + 120 * Math.sin(x * 0.0011);
  const hf = (x, z) => {
    // crest line wanders a little; knolls along it
    const cz = 10 * Math.sin(x * 0.006) + fbm2(x * 0.004, 5.5) * 25;
    const dz = z - cz;
    const knolls = 5 * bump(x / 45) + 9 * bump((x - 520) / 120) - 14 * smoothstep(-200, -900, x) + 26 * smoothstep(700, 1900, x) + fbm2(x * 0.008, 1.9) * 4;
    let y;
    if (dz >= 0) {
      // seaward: long spurs and ravines down to the sea
      const zs = shoreZ(x);
      const u = clamp(dz / (zs - cz));
      const prof = -top * (0.62 * (1 - Math.exp(-dz / 330)) + 0.38 * u);
      const wx = x * 0.006 + fbm2(x * 0.002, z * 0.002) * 1.3, wz = z * 0.0016;
      const rav = smoothstep(0, 0.5, Math.abs(noise2(wx, wz))) * (0.6 + 0.4 * smoothstep(0, 0.4, Math.abs(noise2(wx * 2.4 + 5, wz * 2.1))));
      const depth = 95 * Math.sin(Math.PI * clamp(u * 1.15)) * smoothstep(0.0, 0.1, u) * (1 - 0.4 * u);
      y = prof - depth * (1 - rav) + knolls * (1 - smoothstep(0, 0.25, u));
      y = Math.max(y, W + 1.5 + (zs - z) * 0.03);
      // The Farm: a small plateau on a spur
      const fd = Math.hypot((x + 260) / 70, (z - 520) / 50);
      if (fd < 1.6) y = lerp(y, -150, (1 - smoothstep(0.8, 1.6, fd)) * 0.85);
      if (dz > zs - cz) y = -top - 0.7 - 20 * (1 - Math.exp(-(dz - (zs - cz)) / 200));
    } else {
      // landward: steep ravines toward the valley, then rising hills
      const q = -dz;
      const prof = -150 * (1 - Math.exp(-q / 260)) + 60 * smoothstep(900, 2400, q) + 40 * smoothstep(2500, 4200, q);
      const wx = x * 0.007 + fbm2(x * 0.002 + 9, z * 0.002) * 1.2, wz = z * 0.002;
      const rav = smoothstep(0, 0.45, Math.abs(noise2(wx, wz)));
      const depth = 70 * smoothstep(20, 160, q) * (1 - smoothstep(700, 1300, q));
      y = prof - depth * (1 - rav) + knolls * (1 - smoothstep(0, 120, q));
    }
    // crest shoulders are rounded; small-scale roughness
    y += fbm2(x * 0.03, z * 0.03) * 2.2 * smoothstep(3, 40, Math.abs(dz)) + fbm2(x * 0.12, z * 0.12) * 0.5;
    // keep the focus level
    const f = Math.hypot(x, z);
    if (f < 30) y = lerp(y, 0.15 * fbm2(x * 0.2, z * 0.2), 1 - smoothstep(12, 30, f));
    return y;
  };
  return { hf, W, shoreZ, extent: [-3500, -4600, 3500, 4600], detail: [-360, -260, 360, 380], step: 3, focus: [0, 0], top };
}

// ---------------------------------------------------------------- Suvla Bay (Anafartalar): flat shore, the salt lake, low hills
export function suvla(o = {}) {
  const W = -0.35;
  const shoreZ = (x) => 40 * Math.sin(x * 0.0012) + fbm2(x * 0.01, 7.7) * 6 + 90 * smoothstep(900, 1600, Math.abs(x));
  const lake = { x: 250, z: -900, rx: 900, rz: 520 };
  const hf = (x, z) => {
    const d = shoreZ(x) - z;
    if (d < -4) return W - 0.34 - 12 * (1 - Math.exp((d + 4) / 260));
    let y = W + Math.min(d, 30) * 0.06 + Math.max(0, d - 30) * 0.004;
    y += fbm2(x * 0.004, z * 0.004) * 4 * smoothstep(40, 300, d) + fbm2(x * 0.05, z * 0.05) * 0.6 * smoothstep(20, 80, d);
    // the salt lake: a pale flat pan a little below the plain
    const ld = Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz);
    y = lerp(y, W + 0.1, 1 - smoothstep(0.8, 1.05, ld));
    // Kiretch Tepe ridge to the north (-X) and the Anafarta hills inland
    y += 180 * smoothstep(-900, -1900, x) * smoothstep(-150, 400, d) * (0.8 + 0.2 * fbm2(x * 0.004, z * 0.004));
    y += 150 * smoothstep(1800, 3200, d) * (0.7 + 0.3 * ridged(x * 0.002, z * 0.002, 3));
    return y;
  };
  return { hf, W, shoreZ, lake, beachW: () => 20, extent: [-3000, -3600, 3000, 2600], detail: [-600, -600, 600, 220], step: 4.5, focus: [0, -20] };
}

// ---------------------------------------------------------------- paint
const P = {
  wet: col(0x4e4a40), sand: col(0x8e8672), shingle: col(0x6e6a5e),
  soil: col(0x7e7254), soil2: col(0x665c42), scrub: col(0x3a3c28), scrub2: col(0x46442e), grass: col(0x7a7450),
  clay: col(0x9a8662), clay2: col(0x76684c), rock: col(0x6a645a),
};
// Gallipoli ground: sand and shingle, dry soil between the bushes near the focus, the maquis cover
// painted in where individual bushes thin out, muted clay scarps where it is steep.
export function gallipoliPaint(T, o = {}) {
  const scrubAmt = o.scrub ?? 1;
  const [fx, fz] = o.focus || T.focus || [0, 0];
  const near = o.nearR ?? 240;
  return (x, y, z, nx, ny, nz) => {
    const d = T.shoreZ ? T.shoreZ(x) - z : 100;
    const b = T.beachW ? T.beachW(x) : 10;
    const hw = y - T.W;
    if (hw < 0.12) return mix3(P.wet, mul3(P.sand, 0.75), clamp(hw / 0.12 + 0.3));
    if (d < b + 1.5 && ny > 0.8) {
      const sh = smoothstep(0.0, 0.5, fbm2(x * 0.08, z * 0.08) + (d / (b + 1)) * 0.5);
      return mix3(mix3(P.wet, P.sand, smoothstep(0.1, 0.6, hw)), P.shingle, sh * 0.7);
    }
    const steep = 1 - ny;
    const n1 = fbm2(x * 0.03, z * 0.03), n2 = fbm2(x * 0.11 + 3, z * 0.11);
    const bare = smoothstep(0.44, 0.6, steep + n1 * 0.12 + n2 * 0.06) * (o.clay ?? 1);
    // dry soil and bleached grass between the bushes
    let c = mix3(P.soil, P.soil2, clamp(0.5 + n2 * 1.2));
    c = mix3(c, P.grass, smoothstep(0.88, 1, ny) * 0.3 * clamp(0.5 + n1));
    // maquis cover: a near-continuous olive carpet with pale gaps and paths
    const dist = Math.hypot(x - fx, z - fz);
    const patch = smoothstep(-0.35, 0.25, fbm2(x * 0.02 + 11, z * 0.02) + 0.1);
    const far = smoothstep(near * 0.5, near * 2.5, dist);
    const cover = scrubAmt * (0.55 + 0.45 * patch) * (0.8 + 0.25 * far) * (1 - bare * (1 - 0.3 * far)) * (1 - 0.45 * smoothstep(0.92, 0.995, ny) * (1 - patch) * (1 - far));
    c = mix3(c, mix3(P.scrub, P.scrub2, clamp(0.5 + n2)), clamp(cover));
    const clay = mix3(P.clay, P.clay2, clamp(0.5 + fbm2(x * 0.02, y * 0.35) * 1.4));
    return mix3(c, clay, bare);
  };
}
// Where the maquis grows (0..1)
export function scrubDensity(T, o = {}) {
  return (x, z, y, ny) => {
    if (y < T.W + 0.8) return 0;
    const d = T.shoreZ ? T.shoreZ(x) - z : 100;
    if (T.beachW && d < T.beachW(x) + 2) return 0;
    const steep = 1 - ny;
    const n1 = fbm2(x * 0.03, z * 0.03);
    if (steep + n1 * 0.12 > 0.5) return 0;
    const patch = smoothstep(-0.35, 0.25, fbm2(x * 0.02 + 11, z * 0.02) + 0.1);
    return (o.amount ?? 1) * (0.25 + 0.75 * patch) * (steep < 0.08 ? 0.55 : 1);
  };
}

// ---------------------------------------------------------------- the Sphinx
// A razor-edged pinnacle of pale, eroded clay and sandstone above North Beach.
export function sphinxMesh() {
  const geo = cached("gal-sphinx", () => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 48, 36, false);
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const u = v.y + 0.5;                         // 0 bottom .. 1 top
      const a = Math.atan2(v.z, v.x);
      // blade-like plan: long in z, thin in x, tapering to a sharp crest
      const plan = [Math.cos(a) * 0.32, Math.sin(a) * 1.0];
      const taper = Math.pow(1 - u, 0.85) * 0.92 + 0.05;
      // vertical erosion flutes
      const flute = 1 - 0.2 * Math.pow(Math.abs(Math.sin(a * 13 + noise2(u * 3, a) * 1.8)), 2) - 0.12 * noise2(a * 4, u * 7) - 0.06 * Math.abs(Math.sin(a * 31 + u * 4));
      const crest = u > 0.72 ? 1 - (u - 0.72) * 1.2 * Math.abs(Math.sin(a * 2)) : 1;
      const r = taper * flute * crest;
      let x = plan[0] * r * 38, z = plan[1] * r * 70, y = u * 62;
      // crest line rises toward the seaward (+z) end, jagged
      y += u > 0.6 ? (Math.sin(a) * 6 + noise2(a * 6, 1.3) * 4) * (u - 0.6) * 2.5 : 0;
      if (v.y > 0.499) { y = 62 + Math.sin(a) * 6 + noise2(a * 6, 1.3) * 4; x *= 0.3; z *= 0.3; }
      if (v.y < -0.499) y = -20;
      p.setXYZ(i, x, y, z);
    }
    const out = g.toNonIndexed();
    out.computeVertexNormals();
    // horizontal strata: pale clay with darker bands
    const cc = new Float32Array(out.attributes.position.count * 3);
    const pp = out.attributes.position, nn = out.attributes.normal;
    for (let i = 0; i < pp.count; i++) {
      const y = pp.getY(i);
      const band = 0.5 + 0.5 * Math.sin(y * 0.9 + noise2(pp.getX(i) * 0.05, pp.getZ(i) * 0.05) * 3);
      const top = nn.getY(i) > 0.55 ? 1 : 0;
      const c = top ? mix3(P.scrub, P.soil, 0.4) : mix3(col(0x8a7650), col(0x5e5038), band * 0.8);
      cc[i * 3] = c[0]; cc[i * 3 + 1] = c[1]; cc[i * 3 + 2] = c[2];
    }
    out.setAttribute("color", new THREE.BufferAttribute(cc, 3));
    out.userData.cached = true;
    return out;
  });
  const m = new THREE.Mesh(geo, vcMat("gal-sphinx", { pattern: "plaster", patScale: 0.9, hatch: 1.3, lineW: 1.2, paint: 0.2 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- Seddülbahir fort (1659), battered by the 1914-15 bombardments
export function seddulbahirFort(o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 44);
  const stone = M("gal-fortstone", { color: 0x8a8068, roughness: 0.92, pattern: "stone", patScale: 1.1, grime: 0.6, paint: 0.3, lineW: 1.1 });
  const dark = M("gal-fortdark", { color: 0x2a2622, roughness: 0.95 });
  const W = 120, D = 90, H = 10, T = 3.4;              // enclosure (seaward face toward +Z)
  const damaged = (x) => (o.intact ? 0 : Math.max(0, noise2(x * 0.05, 3.3)) * 7);
  // curtain walls with a battered base and crenellations; breaches
  const walls = [
    [[-W / 2, D / 2], [W / 2, D / 2]], [[W / 2, D / 2], [W / 2, -D / 2]], [[W / 2, -D / 2], [-W / 2, -D / 2]], [[-W / 2, -D / 2], [-W / 2, D / 2]],
  ];
  const merlon = [];
  for (const [[ax, az], [bx, bz]] of walls) {
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const nseg = Math.ceil(len / 6);
    for (let i = 0; i < nseg; i++) {
      const u0 = i / nseg, u1 = (i + 1) / nseg, um = (u0 + u1) / 2;
      const x = lerp(ax, bx, um), z = lerp(az, bz, um);
      const hh = H - damaged(x * 1.3 + z);
      if (hh < 2.5) continue;
      const seg = mesh(new THREE.BoxGeometry(T, hh, len / nseg + 0.05), stone, [x, hh / 2, z], [0, ang / DEG, 0]);
      g.add(seg);
      // talus base
      g.add(mesh(new THREE.BoxGeometry(T + 1.6, 2.2, len / nseg + 0.05), stone, [x, 1.1, z], [0, ang / DEG, 0]));
      if (hh > H - 0.5) for (let k = 0; k < 3; k++) {
        const uu = lerp(u0, u1, (k + 0.5) / 3);
        merlon.push([lerp(ax, bx, uu), hh + 0.6, lerp(az, bz, uu), ang]);
      }
    }
  }
  // corner and seaward towers
  const towers = [[-W / 2, D / 2, 12, 19], [W / 2, D / 2, 12, 17], [-W / 2, -D / 2, 7, 15], [W / 2, -D / 2, 7, 14], [-W / 6, D / 2 + 3, 8, 15], [W / 6, D / 2 + 3, 8, 13]];
  for (const [x, z, R, h0] of towers) {
    const th = h0 - (o.intact ? 0 : r() * 5);
    const tg = lathe([[R + 2.4, 0], [R + 1.2, 4], [R, 4.6], [R, th - 1.4], [R + 0.7, th - 1.2], [R + 0.7, th]], 28);
    g.add(mesh(tg, stone, [x, 0, z]));
    g.add(mesh(new THREE.CylinderGeometry(R + 0.2, R + 0.2, 0.4, 28), stone, [x, th - 0.2, z]));
    for (let k = 0; k < Math.round(R * 2.2); k++) { if (!o.intact && r() < 0.3) continue; const a = (k / Math.round(R * 2.2)) * Math.PI * 2; merlon.push([x + Math.cos(a) * (R + 0.2), th + 0.6, z + Math.sin(a) * (R + 0.2), -a]); }
    // a dark gun embrasure band and a string course
    g.add(mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.5, 28), M("gal-fortdark", { color: 0x2a2622, roughness: 0.95 }), [x, 4.9, z]));
    // embrasures
    for (let k = 0; k < 4; k++) { const a = Math.PI / 2 + (k - 1.5) * 0.5; g.add(mesh(new THREE.BoxGeometry(1.1, 1.3, 1.2), dark, [x + Math.cos(a) * R, th - 3, z + Math.sin(a) * R], [0, -a / DEG + 90, 0])); }
  }
  const mg = new THREE.BoxGeometry(1.4, 1.2, T * 0.9);
  const mi = new THREE.InstancedMesh(mg, stone, merlon.length);
  const o3 = new THREE.Object3D();
  merlon.forEach(([x, y, z, a], i) => { o3.position.set(x, y, z); o3.rotation.set(0, a, 0); o3.updateMatrix(); mi.setMatrixAt(i, o3.matrix); });
  mi.castShadow = mi.receiveShadow = true;
  g.add(mi);
  // gate on the landward side
  g.add(mesh(new THREE.BoxGeometry(8, 9, T + 1.4), stone, [0, 4.5, -D / 2]));
  g.add(mesh(new THREE.BoxGeometry(3.4, 5, T + 1.6), dark, [0, 2.5, -D / 2]));
  // rubble at the breaches
  const rub = [];
  for (let i = 0; i < 80; i++) {
    const side = Math.floor(r() * 4), u = r();
    const [[ax, az], [bx, bz]] = walls[side];
    const x = lerp(ax, bx, u), z = lerp(az, bz, u);
    if (damaged(x * 1.3 + z) < 2 && !(r() < 0.15)) continue;
    rub.push({ x: x + (r() - 0.5) * 8, y: 0, z: z + (r() - 0.5) * 8, r: r(), ny: 1 });
  }
  if (!o.intact) g.add(instances(rub, [rockGeometry(3, 0), rockGeometry(4, 0)], rockMat("gal-rubble", { color: 0x9a8e78 }), { scale: (p) => 0.8 + p.r * 1.8 }));
  // barrack roofs inside, a flagstaff
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(22, 5, 9), stone, [-35 + i * 32, 2.5, -20 + (i % 2) * 18]));
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 12, 6), M("gal-pole", { color: 0x3a3028 }), [-W / 2 + 3, H + 6, D / 2 - 3]));
  return g;
}

// ---------------------------------------------------------------- beach dressing
// Piers on timber piles running out from the beach (Watson's Pier, the Anzac jetties)
export function pier(from, len, o = {}) {
  const g = new THREE.Group();
  const wood = M("gal-pierwood", { color: 0x5a4a36, roughness: 0.9, pattern: "planks", patScale: 2.2, lineW: 0.9 });
  const [x0, z0] = from, ang = (o.face ?? 0) * DEG, w = o.w ?? 3.2;
  const deckY = o.y ?? 0.9;
  const piles = [], planks = [];
  for (let d = 0; d <= len; d += 3.2) for (const s of [-1, 1]) {
    const pg = new THREE.CylinderGeometry(0.13, 0.15, 5, 6); pg.translate(s * w * 0.45, deckY - 2.4, d); piles.push(pg);
  }
  const dg = new THREE.BoxGeometry(w, 0.18, len + 1); dg.translate(0, deckY, len / 2);
  planks.push(dg);
  for (const s of [-1, 1]) { const rg = new THREE.BoxGeometry(0.14, 0.14, len); rg.translate(s * w * 0.48, deckY + 0.6, len / 2); planks.push(rg); for (let d = 0; d <= len; d += 3.2) { const pg = new THREE.BoxGeometry(0.12, 0.7, 0.12); pg.translate(s * w * 0.48, deckY + 0.3, d); planks.push(pg); } }
  const pm = new THREE.Mesh(mergeGeos(piles), wood); pm.castShadow = true;
  const dm = new THREE.Mesh(mergeGeos(planks), wood); dm.castShadow = dm.receiveShadow = true;
  g.add(pm, dm);
  g.position.set(x0, 0, z0);
  g.rotation.y = ang;
  return g;
}
// Stacked stores: crates, biscuit boxes, sacks, water tanks (instanced)
export function stores(pts, heightAt, o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 12);
  const crateM = M("gal-crate", { color: 0x8a7656, roughness: 0.9, pattern: "planks", patScale: 5, lineW: 0.9 });
  const sackM = M("gal-sack", { color: 0xa8987a, roughness: 1, hatch: 1.3 });
  const tankM = M("gal-tank", { color: 0x5a5c58, roughness: 0.5, metalness: 0.4 });
  const crates = [], sacks = [];
  for (const [cx, cz, n] of pts) {
    for (let i = 0; i < (n ?? 30); i++) {
      const x = cx + (r() - 0.5) * 10, z = cz + (r() - 0.5) * 6;
      const layer = Math.floor(r() * 3);
      const y = heightAt(x, z) + 0.3 + layer * 0.5;
      (r() < 0.7 ? crates : sacks).push({ x, y, z, r: r(), ny: 1 });
    }
    if (o.tanks !== false && r() < 0.6) { const tg = mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 16), tankM, [cx + 6, heightAt(cx + 6, cz) + 0.9, cz]); g.add(tg); }
  }
  g.add(instances(crates, [new THREE.BoxGeometry(1.0, 0.55, 0.6), new THREE.BoxGeometry(0.8, 0.5, 0.5)], crateM, { scale: (p) => 0.9 + p.r * 0.3 }));
  g.add(instances(sacks, [box(0.8, 0.35, 0.5, 0.12)], sackM, { scale: (p) => 0.9 + p.r * 0.2 }));
  return g;
}
// Terraced dugouts cut into the slope: dark doorways, sandbag walls, timber and tarpaulin roofs
export function dugouts(list, heightAt, o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 9);
  const bagM = M("gal-bags", { color: 0x9a8a66, roughness: 1, hatch: 1.3 });
  const darkM = M("gal-dugdark", { color: 0x0e0c0a, roughness: 1, ink: 1 });
  const tarpM = M("gal-tarp", { color: 0x6a6450, roughness: 1, side: THREE.DoubleSide });
  const bags = [], doors = [], roofs = [];
  for (const [x, z, face] of list) {
    const y = heightAt(x, z);
    const a = (face ?? 0) * DEG;
    const cx = Math.cos(a), sx = Math.sin(a);
    // wall of bags across the front
    for (let k = -3; k <= 3; k++) for (let row = 0; row < 3; row++) bags.push({ x: x + cx * k * 0.5, y: y + 0.1 + row * 0.16, z: z - sx * k * 0.5, r: r(), ny: 1, rot: a });
    const dg = new THREE.PlaneGeometry(1.0, 1.5); dg.rotateY(a); dg.translate(x - sx * 0.6, y + 0.9, z - cx * 0.6); doors.push(dg);
    const rg = new THREE.PlaneGeometry(3.4, 2.4, 2, 2); rg.rotateX(-Math.PI / 2 + 0.25); rg.rotateY(a); rg.translate(x - sx * 1.6, y + 1.7, z - cx * 1.6); roofs.push(rg);
  }
  if (bags.length) {
    const inst = new THREE.InstancedMesh(box(0.52, 0.16, 0.3, 0.07), bagM, bags.length);
    const o3 = new THREE.Object3D();
    bags.forEach((b, i) => { o3.position.set(b.x, b.y, b.z); o3.rotation.set(0, b.rot + (b.r - 0.5) * 0.2, 0); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); });
    inst.castShadow = inst.receiveShadow = true;
    g.add(inst);
  }
  if (doors.length) g.add(new THREE.Mesh(mergeGeos(doors), darkM));
  if (roofs.length) { const rm = new THREE.Mesh(mergeGeos(roofs), tarpM); rm.castShadow = true; g.add(rm); }
  return g;
}

// ---------------------------------------------------------------- warships and transports on the horizon
// Merged silhouettes (one material) for ships 0.5-3 km away. Bow toward +Z. Returns { mesh, funnels: [[x,y,z]] }.
export function shipSilhouette(kind = "battleship", seed = 1) {
  const key = `gal-ship:${kind}:${seed}`;
  const data = cached(key, () => {
    const r = rng(seed);
    const parts = [], funnels = [];
    const add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g); };
    const hullShape = (L, B, free, sheer) => {
      const s = new THREE.Shape();
      s.moveTo(0, L / 2); s.quadraticCurveTo(B * 0.5, L * 0.3, B / 2, L * 0.1); s.lineTo(B / 2, -L * 0.38); s.quadraticCurveTo(B / 2, -L / 2, 0, -L / 2);
      s.quadraticCurveTo(-B / 2, -L / 2, -B / 2, -L * 0.38); s.lineTo(-B / 2, L * 0.1); s.quadraticCurveTo(-B * 0.5, L * 0.3, 0, L / 2);
      const g = new THREE.ExtrudeGeometry(s, { depth: free + 3, bevelEnabled: false, curveSegments: 6 });
      g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); g.translate(0, -3, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const zz = p.getZ(i); if (p.getY(i) > 0) p.setY(i, p.getY(i) + Math.pow(Math.max(0, zz / (L / 2)), 2) * sheer); }
      g.computeVertexNormals();
      return g;
    };
    if (kind === "battleship" || kind === "dreadnought") {
      // pre-dreadnought of the Majestic / Canopus type (or a dreadnought with a tripod)
      const L = 125, B = 22, free = 7.5;
      parts.push(hullShape(L, B, free, 3));
      add(new THREE.BoxGeometry(B * 0.8, 5, L * 0.38), 0, free + 2.5, -2);                       // citadel / superstructure
      add(new THREE.BoxGeometry(8, 7, 8), 0, free + 8, 26);                                       // bridge
      for (const fz of [4, -12]) { add(new THREE.CylinderGeometry(2.4, 2.6, 16, 10), 0, free + 12, fz); funnels.push([0, free + 20, fz]); }
      for (const tz of [40, -44]) { add(new THREE.CylinderGeometry(5, 5.4, 3.4, 12), 0, free + 1.7, tz); const gg = new THREE.CylinderGeometry(0.45, 0.5, 13, 6); gg.rotateX(Math.PI / 2); for (const gx of [-1.2, 1.2]) { const g2 = gg.clone(); g2.translate(gx, free + 2.3, tz + Math.sign(tz) * 9); parts.push(g2); } }
      if (kind === "dreadnought") { for (const [dx, dz] of [[0, 0], [-2.4, -5], [2.4, -5]]) { const tg = new THREE.CylinderGeometry(0.5, 0.6, 30, 6); tg.rotateX(dz * 0.012); tg.rotateZ(-dx * 0.03); tg.translate(dx * 0.4, free + 15, 18 + dz * 0.4); parts.push(tg); } add(new THREE.BoxGeometry(5, 3, 5), 0, free + 30, 18); }
      else for (const mz of [20, -28]) { add(new THREE.CylinderGeometry(0.45, 0.6, 32, 6), 0, free + 16, mz); add(new THREE.CylinderGeometry(2, 1.6, 2.2, 10), 0, free + 19, mz); }
      for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) add(new THREE.BoxGeometry(1.2, 1.3, 2.2), sx * (B / 2 + 0.4), free - 1.8, -18 + k * 9);
    } else if (kind === "destroyer") {
      const L = 70, B = 7.5, free = 4;
      parts.push(hullShape(L, B, free, 2.2));
      add(new THREE.BoxGeometry(4, 3, 5), 0, free + 1.5, 20);
      for (let k = 0; k < 3; k++) { add(new THREE.CylinderGeometry(0.9, 1, 6, 8), 0, free + 3, 8 - k * 8); funnels.push([0, free + 6, 8 - k * 8]); }
      add(new THREE.CylinderGeometry(0.2, 0.3, 14, 5), 0, free + 7, 17);
    } else {
      // transport / collier: high hull, tall single funnel amidships, masts and derricks
      const L = 110, B = 15, free = 8;
      parts.push(hullShape(L, B, free, 4));
      add(new THREE.BoxGeometry(B * 0.7, 7, 16), 0, free + 3.5, 2);
      add(new THREE.BoxGeometry(B * 0.5, 3, 10), 0, free + 8, 3);
      add(new THREE.CylinderGeometry(2.2, 2.3, 14, 10), 0, free + 13, -4); funnels.push([0, free + 20, -4]);
      for (const mz of [34, -34]) { add(new THREE.CylinderGeometry(0.35, 0.5, 26, 6), 0, free + 13, mz); const dg = new THREE.CylinderGeometry(0.15, 0.2, 14, 4); dg.rotateX(0.9); dg.translate(0, free + 6, mz - 5 * Math.sign(mz)); parts.push(dg); }
      add(new THREE.BoxGeometry(B * 0.9, 2.5, 12), 0, free + 1.2, -48);
    }
    const g = mergeGeos(parts);
    g.userData.cached = true;
    return { g, funnels };
  });
  const m = new THREE.Mesh(data.g, M("gal-shipgrey", { color: 0x5a5e62, roughness: 0.6, hatch: 0.8, lineW: 0.8 }));
  m.castShadow = true;
  return { mesh: m, funnels: data.funnels };
}
