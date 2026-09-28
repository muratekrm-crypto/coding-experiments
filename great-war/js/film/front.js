// The war front: trenches, no-man's-land and battlefields, gun positions and their props.
// Construction lives in front-kit.js (helpers, materials, lighting), front-ground.js (craters,
// soils, wire, shattered trees), front-trench.js (trench lines) and front-props.js (small props).
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached, ellipsoid, merge, tube } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh, place, textTexture } from "./props.js";
import { terrain, heightFn } from "./terrain.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import { rng, clamp, lerp, ease, smoothstep, DEG, noise1, noise2, fbm2, catmull } from "./util.js";
import { FM, axis, gridTerrain, lin, mix3, instances, sandbagGeo, stillWaterMaterial, frontRig, finishFront } from "./front-kit.js";
import { SOILS, soilFor, craterList, craterField, groundPainter, craterPools, shatteredTrees, debris, scrub, wireBelt, bagLine } from "./front-ground.js";
import { trenchStyle, trenchPlan, trenchPath, trenchHeight, walkFn, buildTrench, dressTrench } from "./front-trench.js";

const ARMY_BAGS = { british: 0x8a7a58, french: 0x8a8268, german: 0x7a7258, ottoman: 0x9a8a62, russian: 0x7a7258, italian: 0x8a8268, anzac: 0x9a8a62, austrian: 0x7a7258, american: 0x8a7a58 };
const EASTERN = new Set(["german", "austrian", "ottoman", "bulgarian"]);

// Multi-zone axis: zones [[a, b, step], ...] contiguous and ascending; spacing grows outside to [e0, e1].
function zoneAxis(e0, e1, zones, growth = 0.06) {
  const out = [];
  for (const [a, b, st] of zones) {
    const n = Math.max(1, Math.round((b - a) / st));
    for (let i = out.length ? 1 : 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
  }
  const lo = [], hi = [];
  let s = zones[0][2], x = zones[0][0];
  while (x > e0 + 1e-6) { s *= 1 + growth; x = Math.max(e0, x - s); if (x - e0 < s * 0.35) x = e0; lo.push(x); }
  s = zones[zones.length - 1][2]; x = zones[zones.length - 1][1];
  while (x < e1 - 1e-6) { s *= 1 + growth; x = Math.min(e1, x + s); if (e1 - x < s * 0.35) x = e1; hi.push(x); }
  return Float64Array.from([...lo.reverse(), ...out, ...hi]);
}
// Sun / moon placement: dawn rises behind the eastern army's line, dusk sets behind the western.
function sunFor(s) {
  if (s.sunDir) return s.sunDir;
  const east = EASTERN.has(s.army) || (s.style === "german") ? 1 : -1;   // z-sign of east
  const t = s.time || "day";
  if (t === "dawn") return [0.38, 0.13, east * 0.92];
  if (t === "dusk") return [-0.4, 0.13, -east * 0.9];
  if (t === "night") return [-0.45, 0.42, -0.62];
  return [0.52, 0.72, 0.46];
}
function flareFx(s, zc, span) {
  const out = [];
  const list = typeof s.flares === "number" ? Array.from({ length: s.flares }, (_, i) => 0.3 + i * 2.2) : s.flares || [];
  const r = rng(91);
  list.forEach((t, i) => out.push({ type: "flare", at: [(r() - 0.5) * span, 0, zc + (r() - 0.5) * 16], t, height: 38 + r() * 20, hang: 10, power: 520, shadow: i === 0 && s.flareShadow !== false }));
  return out;
}

// ---------------------------------------------------------------- trench
// SETS.trench — a front-line fire trench in the gothic ink look.
// Options (all optional):
//   army       british | french | german | ottoman | anzac | russian | austrian | italian | american
//              (sandbag colours, construction and which side dawn comes from)
//   style      construction override: british | french | german | gallipoli
//   front      "gallipoli" (dry stony ridge, winding narrow trench, enemy ~22 m away) | "west"
//   layout     crenel (square traverses; default W. Front) | zigzag | winding (Gallipoli) | straight
//   path       custom polyline [[x,z], ...] (overrides layout); enemy is toward -Z
//   length     length of the line (m, default 64); bay: fire-bay length (m); traverse, back: traverse size
//   width      floor width (m); depth: floor below ground (m); parapet: parapet crest above ground (m)
//   revet      force one revetment: planks | bags | iron | wattle | timber | earth
//   stepFace   fire-step facing: planks | bags | wattle | timber | earth
//   ground     soil: verdun | somme | chalk | flanders | snow | desert | gallipoli | grass
//   snow, chalk, season ("summer" | "winter"), water (0..1 floor flooding), dry
//   gap        distance to the enemy line (m); enemy: false hides it
//   wire       z positions of own/enemy wire belts (default computed from gap)
//   craters, trees, seed, dress (0..1 clutter), dressRange (m)
//   dugouts    number of dugouts (default 2) or false; dugoutAt: 0..1 along the hero bay
//   ladders    true | n: scaling ladders on the parapet (zero hour); rifles, periscopes, gong: false to hide
//   brazier    true | "lit" | false; cover: false (Gallipoli overhead cover)
//   flares     [t, ...] | n: star shells over no-man's-land; searchlights: n
//   inside     true: camBounds keep the camera inside the hero bay
//   time, weather, sunDir, moon, fogDensity, fogY, fogAmount, gunline (false to hide), mist (false)
// Anchors: trench (eye height on the duckboards at the origin), firestep, parapet, nml, enemy, dugout,
//   ladder, periscope, bay0..bay3 (bay centres, eye height), rear, camBay (a good in-trench camera spot).
// The hero bay is centred on x = 0 and runs along X; its fire step is on the -Z side (z ≈ -0.6 … -1.2).
SETS.trench = (s, ctx) => {
  const group = new THREE.Group();
  const st = trenchStyle(s);
  const gallipoli = st.key === "gallipoli";
  const soil = soilFor({ ...s, ground: s.ground ?? (gallipoli ? "gallipoli" : s.snow || s.season === "winter" && s.snow !== false && s.snow ? "snow" : s.chalk ? "chalk" : undefined) });
  const seed = s.seed ?? 3;
  const r = rng(seed * 11 + 7);
  const time = s.time || "day", weather = s.weather || "clear";
  const night = time === "night", dusk = time === "dusk";
  const gap = s.gap ?? st.gap;
  const slope = s.slope ?? (gallipoli ? -0.1 : 0);
  // broad ground: undulating, quiet near the line; Gallipoli rises toward the enemy
  const ground0 = (x, z) => {
    const q = smoothstep(5, 18, Math.abs(z));
    return fbm2(x * 0.017 + 3, z * 0.017, 3) * 1.8 * (0.2 + 0.8 * q) + fbm2(x * 0.12, z * 0.12, 2) * 0.14 * q + slope * z + (gallipoli ? fbm2(x * 0.03, 9.1, 3) * 2 * smoothstep(30, 80, -z) : 0)
      + fbm2(x * 0.004, z * 0.004, 3) * 7 * smoothstep(140, 480, Math.hypot(x, z));
  };
  const plan = trenchPlan({ ...s, seed }, st, ground0);
  const { bbox } = plan;
  // enemy line: same construction family, mirrored across no-man's-land
  const ePlanPath = s.enemy === false ? null : trenchPath({ ...st, bay: st.bay * 0.9 }, { layout: gallipoli ? "winding" : "crenel", length: 150 }, rng(seed + 5)).pts.map(([x, z]) => [x + 3.1, -gap - z * 0.9]);
  const eDist = (x, z) => {
    if (!ePlanPath || z > -gap + 8 || z < -gap - 8) return null;
    let bd = 1e9, bs = 0;
    for (let i = 0; i < ePlanPath.length - 1; i++) {
      const a = ePlanPath[i], b = ePlanPath[i + 1];
      const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz;
      const h = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / L2);
      const px = a[0] + vx * h, pz = a[1] + vz * h, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; bs = z - pz; }
    }
    return [bd, bs];     // distance, signed (+ toward us)
  };
  const enemy = (x, z) => {
    const e = eDist(x, z);
    if (!e) return [0, 0];
    const [d, sz] = e;
    if (d < 1.0) return [-1.45 * (1 - smoothstep(0.75, 1.0, d)), 1];
    const k = sz > 0 ? 0.75 * (1 - smoothstep(1.2, 4.5, d)) : 0.35 * (1 - smoothstep(1.2, 3.2, d));
    return [k * smoothstep(1.0, 1.4, d), 1 - smoothstep(1.5, 5, d)];
  };
  // craters: no-man's-land and the rear, clear of both lines
  const craters = craterList(r, s.craters ?? (gallipoli ? 25 : 90), [-110, -gap - 60, 110, 70], {
    avoid: (x, z, rad) => (z > bbox[1] - rad - 3 && z < bbox[3] + rad + 3 && x > bbox[0] - 6 && x < bbox[2] + 6) || Math.abs(z + gap) < rad + 4,
    big: gallipoli ? 0.02 : 0.1, depth: gallipoli ? 0.6 : 1,
  });
  const cf = craterField(craters);
  const base = (x, z) => ground0(x, z) + cf(x, z)[0];
  const surf = (x, z) => base(x, z) + plan.mound(x, z)[0] + enemy(x, z)[0];
  const cut = trenchHeight(plan, surf);
  // terrain: a fine band along the trench (0.2 m) inside a medium mesh (0.7 m) with a hole for it
  const zBand0 = bbox[1] - 3.5, zBand1 = bbox[3] + 3.5, xBand0 = bbox[0] - 1, xBand1 = bbox[2] + 1, OV = 0.8;
  const painter = groundPainter(soil);
  const trampled = lin(soil.low), chalkSp = lin(soil.spoil);
  const paint = (x, y, z, nx, ny, nz) => {
    const c = cf(x, z);
    const m = plan.mound(x, z), e = enemy(x, z);
    const spoil = Math.max(m[1], e[1]) * (soil.chalk ? 0.95 : 0.6);
    let col = painter(x, y, z, nx, ny, nz, { rim: c[1], bowl: c[2], spoil });
    const mi = Math.abs(z) < 14 ? plan.moundInfo(x, z) : null;
    if (mi && mi.d < 6) col = mix3(col, trampled, (1 - smoothstep(0.5, 6, mi.d)) * 0.35);
    return col;
  };
  const inBand = (x, z) => x >= xBand0 && x <= xBand1 && z >= zBand0 && z <= zBand1;
  const band = gridTerrain({
    xs: axis(xBand0 - OV, xBand1 + OV, xBand0 - OV, xBand1 + OV, 0.2), zs: axis(zBand0 - OV, zBand1 + OV, zBand0 - OV, zBand1 + OV, 0.2),
    height: (x, z) => cut(x, z) + (inBand(x, z) ? 0 : 0.012), paint, material: FM.earth(),
  });
  group.add(band.mesh);
  const outer = gridTerrain({
    xs: zoneAxis(-240, 240, [[-70, xBand0, 0.7], [xBand0, xBand1, 0.7], [xBand1, 70, 0.7]], 0.08),
    zs: zoneAxis(-gap - 190, 150, [[-gap - 14, zBand0, 0.7], [zBand0, zBand1, 0.7], [zBand1, zBand1 + 24, 0.7]], 0.08),
    height: surf, paint, material: FM.earth(),
    skip: (x0, z0, x1, z1) => x0 >= xBand0 - 1e-6 && x1 <= xBand1 + 1e-6 && z0 >= zBand0 - 1e-6 && z1 <= zBand1 + 1e-6,
  });
  group.add(outer.mesh);
  const near = { heightAt: (x, z) => (inBand(x, z) ? band.heightAt(x, z) : outer.heightAt(x, z)) };
  // far land to the horizon, sunk under the near terrain; the lines continue as scars
  // (sunk deep under the near meshes so it never shows inside the trench)
  const farH = (x, z) => {
    const e = Math.min(240 - Math.abs(x), z + gap + 190, 150 - z);
    return ground0(x, z) - 8 * smoothstep(0, 22, e);
  };
  const farPaint = (x, y, z, nx, ny, nz) => {
    let c = painter(x, y, z, nx, ny, nz, { rim: 0, bowl: 0, spoil: 0 });
    const scar = (zz) => 1 - smoothstep(0.8, 2.6, Math.abs(z - zz - Math.sin(x * 0.21) * 1.2));
    c = mix3(c, chalkSp, Math.max(scar(-2.2), ePlanPath ? scar(-gap + 2.2) : 0) * (soil.chalk ? 0.9 : 0.45));
    c = mix3(c, [0.02, 0.02, 0.02], Math.max(scar(0) * 0.7, ePlanPath ? scar(-gap) * 0.7 : 0));
    return c;
  };
  const fx0 = axis(-1400, 1400, -300, 300, 12, 0.08), fz0 = axis(-1400, 1400, -300, 300, 12, 0.08);
  const far = gridTerrain({ xs: fx0, zs: fz0, height: farH, paint: farPaint, material: FM.earth() });
  far.mesh.receiveShadow = false;
  group.add(far.mesh);
  // the trench itself
  const water = s.water ?? (soil.wet ? 0.55 : gallipoli || s.dry || soil.snow ? 0 : 0.3);
  const heroX = 0;
  const env = {
    surf, soil, night, dusk, time, weather, water, snow: !!soil.snow, wet: !!soil.wet, heroX, fx: [],
    wallColor: soil.chalk ? 0xbab6aa : gallipoli ? 0xa8966e : soil.snow ? 0x7a6e60 : 0x86786a,
    floorColor: gallipoli ? 0x9a8866 : soil.snow ? 0x8a8680 : 0x5c4e40,
    stepColor: soil.chalk ? 0xa8a498 : undefined,
  };
  const rig = frontRig(group, { ...s, sunDir: sunFor(s) }, { shadowSpan: s.shadowSpan ?? 26, center: [heroX, -1, 0] });
  env.waterMat = stillWaterMaterial({ horizon: rig.skyHorizon.getHex(), zenith: rig.skyZenith.getHex(), sunDir: rig.sun.position.clone().normalize().toArray(), sunColor: rig.sun.color.getHex(), glint: night ? 0.8 : 1, rain: weather === "rain" || weather === "storm" ? 1 : 0, mud: soil.snow ? 0x5a6068 : 0x1c1812, gain: night ? 0.6 : 1 });
  const rec = buildTrench(plan, { ...s, seed }, env);
  group.add(rec.group);
  const dress = dressTrench(rec, plan, { ...s, seed }, env);
  group.add(dress.group);
  // no-man's-land: wire, shattered trees or scrub, debris, pools, the enemy parapet
  const nml = new THREE.Group();
  const wires = s.wire ?? (gallipoli ? [-gap * 0.45] : [-11.5, -16.5, -gap + 13, -gap + 18].filter((z) => z < -8));
  wires.forEach((zz, i) => {
    const pts = [];
    for (let x = -80; x <= 80; x += 8 + r() * 6) pts.push([x, zz + (r() - 0.5) * 2.4]);
    nml.add(wireBelt(pts, { heightAt: near.heightAt, seed: seed + i * 7, kind: gallipoli ? "loose" : i % 2 ? "concertina" : "both", broken: 0.18 }));
  });
  if (ePlanPath) {
    const crest = ePlanPath.map(([x, z]) => [x, z + 1.35]);
    const bl = bagLine(crest, { heightAt: (x, z) => near.heightAt(x, z) - 0.02, courses: gallipoli ? 3 : 2, colors: st.bagCols, seed: seed + 3 });
    if (bl) nml.add(bl);
  }
  const avoidLines = (x, z) => (z > bbox[1] - 3 && z < bbox[3] + 3) || Math.abs(z + gap) < 4;
  if (soil.scrub) nml.add(scrub({ area: [-70, -gap - 30, 70, 40], n: s.scrub ?? 900, heightAt: near.heightAt, avoid: (x, z) => (z > bbox[1] - 1.5 && z < bbox[3] + 1.5 && Math.abs(x) < 40) || Math.abs(z + gap) < 2.2, size: 0.4, color: 0x3a3e26, tip: 0x62603e, seed: seed + 2 }));
  const nTrees = s.trees ?? (gallipoli ? 6 : 26);
  if (nTrees) nml.add(shatteredTrees({ n: nTrees, area: [-70, -gap - 40, 70, 45], heightAt: near.heightAt, avoid: avoidLines, seed: seed + 9, stumps: 0.55 }));
  nml.add(debris({ n: 700, area: [-40, -gap - 5, 40, 14], heightAt: near.heightAt, avoid: (x, z) => plan.inTrench(x, z) || (z > bbox[1] - 0.8 && z < bbox[3] + 0.8 && Math.abs(x) < 40), color: soil.chalk ? 0xb0ac9e : soil.snow ? 0xa8a49e : 0x6e6454, seed: seed + 4 }));
  if (water > 0.4 || soil.wet) { const pools = craterPools(craters, near.heightAt, { material: env.waterMat, chance: 0.8, seed }); if (pools) nml.add(pools); }
  group.add(nml);
  // atmosphere
  const fx = [...env.fx];
  if (s.mist !== false) {
    const mistY = s.fogY ?? (weather === "fog" || time === "dawn" ? 0.25 : -0.4);
    const amt = s.fogAmount ?? (weather === "fog" ? 0.4 : time === "dawn" ? 0.3 : night ? 0.16 : 0);
    if (amt > 0) fx.push({ type: "fog", size: 300, y: mistY, layers: 3, gap: 0.9, opacity: amt, color: night ? 0x3a4458 : time === "dawn" ? 0xa8a8a8 : dusk ? 0x7a6e6a : 0xa0a09c });
  }
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 320, span: 700, glow: night ? 0.9 : dusk ? 0.35 : 0.12 });
  fx.push(...flareFx(s, -gap * 0.5, 60));
  for (let i = 0; i < (s.searchlights ?? 0); i++) fx.push({ type: "searchlight", at: [-60 + i * 55, 0, -gap - 120], sweep: [[-30 + i * 10, 62], [25 + i * 5, 72]], period: 12 + i * 3, phase: i * 4, strength: 0.35, length: 420 });
  // anchors and camera helpers
  const walk = walkFn(plan, near.heightAt, { duck: st.duck !== false && s.duckboards !== false });
  const hero = rec.hero;
  const hx0 = Math.min(hero.a[0], hero.b[0]), hx1 = Math.max(hero.a[0], hero.b[0]);
  const yF = plan.floorAt(hero, hero.len / 2);
  const fsZ = -(plan.wf + plan.stepD / 2);
  const anchors = {
    trench: [0, walk(0, 0) + 1.6, 0],
    firestep: [0, yF + plan.stepH + 1.6, fsZ],
    parapet: [0, surf(0, -(plan.wf + plan.stepD + plan.bat + 0.3)) + (plan.P.total - plan.P.earth) + 0.1, -(plan.wf + plan.stepD + plan.bat + 0.3)],
    nml: [0, near.heightAt(0, -gap / 2) + 1.5, -gap / 2],
    enemy: [0, near.heightAt(0, -gap + 1.4) + 0.8, -gap + 1.4],
    rear: [0, near.heightAt(0, 12) + 1.6, 12],
    camBay: [hx1 - 0.9, yF + 1.55, 0.15],
    ...dress.anchors,
  };
  if (rec.dugouts[0]) anchors.dugout = rec.dugouts[0].at;
  const out = finishFront(group, rig, {
    groundY: walk, fx, anchors,
    update(t) { for (const u of rec.updates) u(t); },
    camBounds: s.inside ? [[hx0 + 0.35, yF + 0.3, -(plan.wf + plan.stepD) + 0.12], [hx1 - 0.35, yF + plan.depth + 1.4, plan.wf - 0.12]] : undefined,
    // trench interiors are mostly in shade: keep the sky fill well above the ink threshold
    fill: s.fill ?? (weather === "fog" ? 0.5 : night ? 0.24 : time === "dawn" || dusk ? 0.4 : 0.3),
    shadowCut: s.shadowCut ?? 0.13,
    gradeOverride: { lineFar: 300 },
  });
  out.trench = { plan, hero, floorY: yF, stepY: yF + plan.stepH };
  return out;
};

// ---------------------------------------------------------------- battlefield / no-man's-land
SETS.battlefield = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 8);
  const craters = [];
  for (let i = 0; i < (s.craters ?? 160); i++) craters.push({ x: (r() - 0.5) * 220, z: (r() - 0.5) * 220, r: 1.5 + r() * 5, d: 0.8 + r() * 2 });
  const hf = heightFn(s.terrain || "moor", { amp: 1, craters, flatten: s.flatten || [] });
  const mud = s.snow ? 0xd8dce0 : s.desert ? 0xb8a07a : 0x5e5242;
  const t = terrain({ size: 260, seg: 260, height: hf, color: mud, hatch: 1.1 });
  group.add(t.mesh);
  const far = terrain({ size: 1400, seg: 120, height: (x, z) => hf(x, z) - (Math.hypot(x, z) < 120 ? 0.8 : 0), color: mud });
  far.mesh.position.y = -0.05;
  group.add(far.mesh);
  for (const zz of s.wire ?? [-12, 16]) group.add(barbedWire([[-80, zz], [-30, zz + 2], [20, zz - 1], [80, zz + 1]], { y: hf(0, zz) }));
  group.add(forest({ n: s.trees ?? 40, kinds: s.treeKinds || ["dead", "stump"], area: [-110, -110, 110, 110], heightAt: hf, seed: 12, clear: s.clear }));
  const rig = frontRig(group, { ...s, sunDir: sunFor(s) }, { shadowSpan: 70 });
  const fx = [{ type: "fog", size: 300, y: 0.2, opacity: s.fogAmount ?? 0.28, color: s.time === "night" ? 0x3a4250 : 0x9a9894 }];
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 300, span: 600, glow: s.time === "night" ? 1.2 : 0.3 });
  if (s.smoke !== false) for (let i = 0; i < 4; i++) fx.push({ type: "smoke", at: [(r() - 0.5) * 120, 0, -40 - r() * 60], n: 50, size1: 900, life: 12, opacity: 0.55 });
  return finishFront(group, rig, { groundY: hf, fx });
};

// ---------------------------------------------------------------- props
PROPS.sandbags = (p) => {
  const n = p.n ?? 12, rows = p.rows ?? 3;
  const geo = cached("sandbag", () => { const g = box(0.52, 0.16, 0.3, 0.07); return g; });
  const matl = M("sandbag", { color: p.color ?? 0x8a7a58, roughness: 1, hatch: 1.3 });
  const inst = new THREE.InstancedMesh(geo, matl, n * rows);
  const r = rng(p.seed ?? 3), o = new THREE.Object3D();
  let k = 0;
  for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
    o.position.set((i - n / 2) * 0.5 + (row % 2) * 0.25 + (r() - 0.5) * 0.05, 0.08 + row * 0.15, (r() - 0.5) * 0.06);
    o.rotation.set((r() - 0.5) * 0.1, (r() - 0.5) * 0.18, (r() - 0.5) * 0.08);
    o.scale.set(1 + (r() - 0.5) * 0.15, 1, 1 + (r() - 0.5) * 0.1);
    o.updateMatrix(); inst.setMatrixAt(k++, o.matrix);
  }
  inst.castShadow = inst.receiveShadow = true;
  const g = new THREE.Group(); g.add(inst);
  return { object: place(g, p) };
};

PROPS.gun = (p) => {
  // WWI field gun (e.g. French 75 / 18-pounder) with recoil and muzzle flash
  const g = new THREE.Group();
  const iron = M("gunmetal", { color: p.color ?? 0x4a4c44, roughness: 0.5, metalness: 0.5 });
  const wheelG = cached("gunwheel", () => { const t = new THREE.TorusGeometry(0.6, 0.05, 8, 28); return t; });
  for (const sx of [-1, 1]) {
    const wh = mesh(wheelG, MAT.darkwood(), [sx * 0.75, 0.62, 0], [0, 90, 0]);
    g.add(wh);
    for (let i = 0; i < 12; i++) g.add(mesh(box(0.035, 1.16, 0.03), MAT.darkwood(), [sx * 0.75, 0.62, 0], [(i / 12) * 180, 0, 0]));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 10), iron, [0, 0.62, 0], [0, 0, 90]));
  g.add(mesh(box(1.3, 1.0, 0.06, 0.01), iron, [0, 1.0, 0.2], [-8, 0, 0]));
  const barrel = new THREE.Group();
  barrel.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 14), iron, [0, 0, 1.0], [90, 0, 0]));
  barrel.add(mesh(box(0.28, 0.28, 1.2, 0.03), iron, [0, -0.08, 0.1]));
  barrel.position.set(0, 1.0, 0);
  barrel.rotation.x = -(p.elev ?? 12) * DEG;
  g.add(barrel);
  g.add(mesh(box(0.2, 0.14, 2.2, 0.02), iron, [0, 0.35, -1.3], [-12, 0, 0]));
  const flash = mesh(new THREE.SphereGeometry(0.35, 12, 8), glowMaterial(0xffc070, 18), [0, 0, 2.35]);
  flash.visible = false;
  barrel.add(flash);
  const light = new THREE.PointLight(0xffa050, 0, 30, 1.5);
  light.position.set(0, 1.2, 2.5);
  g.add(light);
  const shots = p.fire || [];
  return {
    object: place(g, p), focus: [0, 1.0, 0.5],
    update(t, ctx) {
      let k = 0;
      for (const s of shots) { const u = t - s; if (u >= 0 && u < 0.6) k = Math.max(k, Math.exp(-u * 10)); }
      flash.visible = k > 0.15;
      flash.scale.setScalar(0.6 + k * 1.6);
      light.intensity = k * 60;
      barrel.position.z = -0.25 * k;
      if (ctx && !this._registered) { this._registered = true; for (const s of shots) { ctx.flashes.push({ t: s, d: 0.5, a: 0.25 }); ctx.impulses.push({ t: s, d: 0.6, a: 0.6 }); } }
    },
  };
};
