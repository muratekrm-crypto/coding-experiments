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
import { FM, axis, gridTerrain, lin, mix3, instances, sandbagGeo, shatteredTreeGeo, stillWaterMaterial, frontRig, finishFront } from "./front-kit.js";
import { fieldGun, howitzer, machineGun, bagRing, shellPile, ammoStack, signalPost, aidPost, gunPit } from "./front-guns.js";
import { periscopeKit, ladderKit, brazierKit, brazierGlow, kitObject, kitInstances, loopholeKit } from "./front-props.js";
import { SOILS, soilFor, craterList, craterField, groundPainter, craterPools, shatteredTrees, debris, scrub, wireBelt, bagLine, pillbox, duckTrack, cactusHedge, birches } from "./front-ground.js";
import "./front-fx.js";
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
function sunFor(s, open = false) {
  if (s.sunDir) return s.sunDir;
  const east = EASTERN.has(s.army) || (s.style === "german") ? 1 : -1;   // z-sign of east
  const t = s.time || "day";
  if (t === "dawn") return [0.38, 0.13, east * 0.92];
  if (t === "dusk") return [-0.4, 0.13, -east * 0.9];
  if (t === "night") return [-0.45, 0.42, -0.62];
  return open ? [0.62, 0.5, 0.6] : [0.52, 0.72, 0.46];
}
// Particle weather tuned for these sets (the shared defaults are sized for streets).
function weatherFx(rig) {
  return rig.fx.map((f) => (f.type === "rain" ? { ...f, size: 1.3, opacity: 0.22, n: 9000 } : f.type === "snow" ? { ...f, size: 2.2, opacity: 0.45, n: 3000 } : f));
}
function flareFx(s, zc, span) {
  const out = [];
  // flares: n | [t, …] | true (three) — anything else is ignored rather than breaking the shot
  const nF = s.flares === true ? 3 : s.flares;
  const list = typeof nF === "number" ? Array.from({ length: nF }, (_, i) => 0.3 + i * 2.2) : Array.isArray(nF) ? nF : [];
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
//   revet      force one revetment: planks | bags | iron | wattle | timber | concrete | earth
//   concrete   false: no German concrete MG post in the traverse (German style only)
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
//   stepH      fire-step height (m); slope (ground rise per m toward the enemy; Gallipoli -0.1)
//   stumps     false: no shattered stumps close in front of the parapet; scrub: density factor (Gallipoli)
//   dressRange distance (m) from the hero bay that gets full dressing; duckboards: false
//   inside     true: camBounds keep the camera inside the hero bay (framed shots slide into the bay)
//   time, weather, sunDir, moon, fogDensity, fogY, fogAmount, gunline (false to hide), mist (false),
//   fill (sky-fill ratio, default by time), shadowCut (ink threshold, default 0.13)
// Anchors: trench (eye height on the duckboards at the origin), firestep, parapet, nml, enemy, dugout,
//   ladder, periscope, pillbox (German concrete post), bay0..bay3 (bay centres, eye height), rear,
//   camBay (a good in-trench camera position looking back along the hero bay).
// Layout: the hero bay is centred on x = 0 and runs along X (British ±4.5 m); the enemy is toward -Z.
//   Floor ≈ -1.4 (German -1.8); actors at z ≈ -(width/2 + 0.3) stand on the fire step (groundY follows
//   duckboards and fire steps), at z ≈ 0 on the duckboards. In-trench cameras: keep z between the fire
//   step and the rear wall (≈ -1.0 … +0.5), look along X; the parapet crest is ~1.5 m above the step.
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
  const eZ = (x) => {
    if (!ePlanPath) return -gap;
    for (let i = 0; i < ePlanPath.length - 1; i++) { const a = ePlanPath[i], b = ePlanPath[i + 1]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); }
    return -gap;
  };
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
  const craters = craterList(r, s.craters ?? (gallipoli ? 25 : 240), [-110, -gap - 60, 110, 70], {
    avoid: (x, z, rad) => (z > bbox[1] - rad * 1.8 - 2.5 && z < bbox[3] + rad * 1.8 + 2.5 && x > bbox[0] - 6 && x < bbox[2] + 6) || Math.abs(z + gap) < rad * 1.8 + 3,
    big: gallipoli ? 0.02 : 0.1, depth: gallipoli ? 0.6 : 1,
  });
  const cf = craterField(craters);
  const base = (x, z) => ground0(x, z) + cf(x, z)[0];
  const surf = (x, z) => base(x, z) + plan.mound(x, z)[0] + enemy(x, z)[0];
  const cut = trenchHeight(plan, (x, z) => base(x, z) + enemy(x, z)[0]);   // (adds the parapet and parados itself)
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
    surf, paint, soil, night, dusk, time, weather, water, snow: !!soil.snow, wet: !!soil.wet, heroX, fx: [],
    wallColor: soil.chalk ? 0xbab6aa : gallipoli ? 0xa8966e : soil.snow ? 0x7a6e60 : 0x86786a,
    floorColor: gallipoli ? 0x9a8866 : soil.snow ? 0x8a8680 : 0x5c4e40,
    stepColor: soil.chalk ? 0xa8a498 : undefined,
  };
  const rig = frontRig(group, { ...s, sunDir: sunFor(s) }, { shadowSpan: s.shadowSpan ?? 26, center: [heroX, -1, 0], fill: weather === "fog" ? 0.55 : night ? 0.26 : time === "dawn" || dusk ? 0.42 : 0.32 });
  rig.fx = weatherFx(rig);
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
    nml.add(wireBelt(pts, { heightAt: near.heightAt, seed: seed + i * 7, kind: gallipoli ? "low" : i % 2 ? "concertina" : "both", broken: 0.18 }));
  });
  if (ePlanPath) {
    const crest = ePlanPath.map(([x, z]) => [x, z + 1.35]);
    const close = gap < 45;
    const bl = bagLine(crest.filter(([x]) => Math.abs(x) < (close ? 60 : 200)), { heightAt: (x, z) => near.heightAt(x, z) - 0.02, courses: close ? 5 : 2, colors: st.bagCols, seed: seed + 3, lod: close ? 0 : 1, gaps: 0.02 });
    if (bl) nml.add(bl);
    if (close) {
      // loophole plates in the enemy parapet, and a few logs of overhead cover showing
      const lp = [];
      for (let x = -40; x < 40; x += 2.6 + r() * 1.6) { const z = eZ(x) + 1.3; lp.push({ p: [x, near.heightAt(x, z) + 0.3, z], r: [(r() - 0.5) * 0.2, -0.05, 0], s: 1 }); }
      nml.add(kitInstances(loopholeKit(), lp));
    }
  }
  const nearLine = (x, z, m) => { if (plan.inTrench(x, z)) return true; const mi = plan.moundInfo(x, z); return !!mi && mi.d < m; };
  const avoidLines = (x, z) => nearLine(x, z, 3) || Math.abs(z - eZ(x)) < 4;
  if (soil.scrub) {
    const nearZone = (x, z) => Math.abs(x) < 20 && z > -24 && z < 12;
    const avoidS = (x, z) => nearLine(x, z, 1.4) || Math.abs(z - eZ(x)) < 2;
    nml.add(scrub({ area: [-20, -24, 20, 12], n: Math.round((s.scrub ?? 1.0) * 380), lod: 0, heightAt: near.heightAt, avoid: avoidS, size: 0.42, color: 0x4a4c36, tip: 0x767458, seed: seed + 2 }));
    nml.add(scrub({ area: [-55, -gap - 30, 55, 30], n: Math.round((s.scrub ?? 1.0) * 1500), lod: 1, heightAt: near.heightAt, avoid: (x, z) => avoidS(x, z) || nearZone(x, z), size: 0.5, color: 0x4a4c36, tip: 0x767458, seed: seed + 6 }));
  }
  const nTrees = s.trees ?? (gallipoli ? 6 : 26);
  if (nTrees) nml.add(shatteredTrees({ n: nTrees, area: [-70, -gap - 40, 70, 45], heightAt: near.heightAt, avoid: avoidLines, seed: seed + 9, stumps: 0.55 }));
  if (nTrees && s.stumps !== false) nml.add(shatteredTrees({ n: gallipoli ? 2 : 7, area: [-16, -Math.min(gap * 0.6, 30), 16, -7], heightAt: near.heightAt, avoid: avoidLines, seed: seed + 29, stumps: 0.4 }));
  nml.add(debris({ n: 320, area: [-40, -gap - 5, 40, 14], heightAt: near.heightAt, avoid: (x, z) => nearLine(x, z, 0.9), color: soil.chalk ? 0xb0ac9e : soil.snow ? 0xa8a49e : 0x6e6454, seed: seed + 4 }));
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
  if (rec.concretePost) anchors.pillbox = rec.concretePost;
  const out = finishFront(group, rig, {
    groundY: walk, fx, anchors,
    update(t) { for (const u of rec.updates) u(t); },
    camBounds: s.inside ? [[hx0 + 0.35, yF + 0.3, -(plan.wf + plan.stepD) + 0.12], [hx1 - 0.35, yF + plan.depth + 1.4, plan.wf - 0.12]] : undefined,
    // trench interiors are mostly in shade: the rig's own sky fill keeps them above the ink threshold
    fill: rig.fillRatio,
    shadowCut: s.shadowCut ?? 0.13,
    gradeOverride: { lineFar: 300 },
  });
  out.trench = { plan, hero, floorY: yF, stepY: yF + plan.stepH, surf };
  return out;
};

// ---------------------------------------------------------------- battlefield / no-man's-land
// SETS.battlefield — open ground between and around the lines.
// Options (all optional):
//   ground    verdun (churned moonscape, default) | somme (chalk rims, grass) | chalk (Champagne plain) |
//             flanders (Passchendaele: mud, flooded shell holes, duckboard tracks, pillboxes) |
//             snow (Eastern Front, birches) | desert (Gaza: sand, prickly-pear hedges, palms) | gallipoli (scrub) | grass (1914 fields)
//   snow, desert   legacy booleans (= ground "snow" / "desert")
//   terrain   base relief kind (moor | rolling | fields | dunes | flat …); amp (relief scale)
//   craters   number of shell holes; flood: water-table height (m, flooded low ground); pools: 0..1 water in craters
//   wire      z positions of wire belts running along X; wireKind: both | apron | concertina | loose
//   trees     shattered trees (number); treeKinds: legacy forest kinds (e.g. ["poplar"]) for intact trees
//   birches, palms, scrub (numbers of trees / bushes); cactus: true | [[x,z]...] hedge path
//   trenches  [{ z, face: 1 | -1 (parapet toward +Z or -Z), bags: true }] trench lines crossing the field
//   pillboxes [[x, z, faceDeg], ...]; tracks: true | [[[x,z]...], ...] duckboard tracks
//   clear     [[x, z, r], ...] kept free of craters and trees; clearing: radius kept walkable round the origin (default 5)
//   flatten   [{x, z, r, y}] level pads (legacy)
//   barrage   { t0, dur, from, to, x0, x1, rate, depth, size } a creeping barrage walking from z=from to z=to
//   smoke (false to hide smoke columns), groundSmoke (true: drifting banks), flares, searchlights, gunline, fogAmount
//   time, weather, sunDir, moon, fogDensity, fill, shadowCut, wireKind (both | apron | concertina | loose | low)
// Anchors: center, nml, crater (a big shell hole near the origin), wire, pillbox (first), trench (first line).
// FX added by this module for any shot: {type:"creeping", t0, dur, from, to, x0, x1, rate, depth, size}
//   (creeping barrage) and {type:"groundsmoke", area:[x0,z0,x1,z1], opacity} (drifting smoke banks).
const BATTLE = {
  verdun: { terrain: "moor", amp: 1.0, craters: 1500, big: 0.1, depth: 1.15, trees: 34, stumps: 0.6 },
  somme: { terrain: "rolling", amp: 0.45, craters: 700, big: 0.1, depth: 1, trees: 18, stumps: 0.5 },
  chalk: { terrain: "fields", amp: 0.6, craters: 260, big: 0.06, depth: 0.8, trees: 6, stumps: 0.6 },
  flanders: { terrain: "flat", amp: 1, craters: 1300, big: 0.12, depth: 1.0, trees: 22, stumps: 0.5, flood: -0.32, tracks: true, pillboxes: [[16, -26, 185], [-34, -48, 170]] },
  snow: { terrain: "rolling", amp: 0.8, craters: 50, big: 0.05, depth: 0.7, trees: 0, birches: 170 },
  desert: { terrain: "dunes", amp: 0.55, craters: 70, big: 0.05, depth: 0.6, trees: 0, cactus: true, palms: 9 },
  gallipoli: { terrain: "rolling", amp: 1.3, craters: 60, big: 0.04, depth: 0.6, trees: 4, scrub: 1800 },
  grass: { terrain: "fields", amp: 0.8, craters: 36, big: 0.05, depth: 0.7, trees: 0, poplars: 26 },
};
SETS.battlefield = (s, ctx) => {
  const group = new THREE.Group();
  const soil = soilFor({ ...s, ground: s.ground || (s.snow ? "snow" : s.desert ? "desert" : "verdun") });
  const V = BATTLE[soil.key] || BATTLE.verdun;
  const seed = s.seed ?? 8;
  const r = rng(seed);
  const time = s.time || "day", weather = s.weather || (soil.key === "flanders" ? "overcast" : "clear");
  const night = time === "night";
  const clear = [[0, 0, s.clearing ?? 5], ...(s.clear || [])];
  const flat = heightFn(s.terrain || V.terrain, { amp: s.amp ?? V.amp, flatten: s.flatten || [] });
  // trench lines across the field
  const lines = (s.trenches || []).map((t, i) => ({ z: t.z, face: t.face ?? (t.z < 0 ? 1 : -1), bags: t.bags !== false, pts: trenchPath({ bay: 8, trav: 4, back: 3 }, { layout: "crenel", length: 420 }, rng(seed + i)).pts.map(([x, z]) => [x + i * 3.3, t.z - z * (t.face ?? (t.z < 0 ? 1 : -1))]) }));
  const lineAt = (x, z) => {
    let dy = 0, spoil = 0;
    for (const L of lines) {
      if (Math.abs(z - L.z) > 9) continue;
      let bd = 1e9, side = 0;
      for (let i = 0; i < L.pts.length - 1; i++) {
        const a = L.pts[i], b = L.pts[i + 1];
        const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
        const h = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / l2);
        const d = Math.hypot(x - a[0] - vx * h, z - a[1] - vz * h);
        if (d < bd) { bd = d; side = z - (a[1] + vz * h); }
      }
      if (bd < 1.0) dy += -1.5 * (1 - smoothstep(0.7, 1.0, bd));
      else dy += (side * L.face > 0 ? 0.75 * (1 - smoothstep(1.2, 4.2, bd)) : 0.35 * (1 - smoothstep(1.2, 3, bd))) * smoothstep(1.0, 1.35, bd);
      spoil = Math.max(spoil, 1 - smoothstep(1.4, 5, bd));
    }
    return [dy, spoil];
  };
  const avoidC = (x, z, rad) => clear.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2] + rad * 1.6) || lines.some((L) => Math.abs(z - L.z) < rad * 1.8 + 3);
  const craters = craterList(r, s.craters ?? V.craters, [-110, -130, 110, 90], { avoid: avoidC, big: V.big, depth: V.depth, rMin: 1.2, rVar: 2.8 });
  const cf = craterField(craters);
  const hf = (x, z) => flat(x, z) + cf(x, z)[0] + lineAt(x, z)[0] + fbm2(x * 0.004, z * 0.004, 3) * 7 * smoothstep(160, 500, Math.hypot(x, z));
  const painter = groundPainter(soil);
  const paint = (x, y, z, nx, ny, nz) => { const c = cf(x, z); const L = lineAt(x, z); return painter(x, y, z, nx, ny, nz, { rim: c[1], bowl: c[2], spoil: L[1] * (soil.chalk ? 0.95 : 0.6) }); };
  const t = gridTerrain({ xs: zoneAxis(-420, 420, [[-55, 55, 0.45]], 0.07), zs: zoneAxis(-420, 420, [[-55, 55, 0.45]], 0.07), height: hf, paint, material: FM.earth() });
  group.add(t.mesh);
  const far = gridTerrain({ xs: axis(-1600, 1600, -400, 400, 16, 0.08), zs: axis(-1600, 1600, -400, 400, 16, 0.08), height: (x, z) => hf(x, z) - 8 * smoothstep(0, 25, 420 - Math.max(Math.abs(x), Math.abs(z))), paint: (x, y, z, nx, ny, nz) => painter(x, y, z, nx, ny, nz, { rim: 0, bowl: 0, spoil: 0 }), material: FM.earth() });
  far.mesh.receiveShadow = false;
  group.add(far.mesh);
  const rig = frontRig(group, { ...s, weather, sunDir: sunFor(s, true) }, { shadowSpan: s.shadowSpan ?? 55, fill: weather === "fog" ? 0.55 : night ? 0.22 : time === "dawn" || time === "dusk" ? 0.3 : 0.28 });
  rig.fx = weatherFx(rig);
  const waterMat = stillWaterMaterial({ horizon: rig.skyHorizon.getHex(), zenith: rig.skyZenith.getHex(), sunDir: rig.sun.position.clone().normalize().toArray(), sunColor: rig.sun.color.getHex(), glint: night ? 0.8 : 1, rain: weather === "rain" || weather === "storm" ? 1 : 0, mud: soil.snow ? 0x5a6068 : 0x2a241c, gain: night ? 0.6 : 1, scum: soil.key === "flanders" ? 0.4 : 0.2 });
  const flood = s.flood ?? V.flood;
  if (flood != null) {
    const wg = new THREE.PlaneGeometry(840, 840); wg.rotateX(-Math.PI / 2);
    const wm = new THREE.Mesh(wg, waterMat); wm.position.y = flood; group.add(wm);
  } else if ((s.pools ?? (soil.snow || soil.dry ? 0 : 0.5)) > 0) {
    const pools = craterPools(craters, t.heightAt, { material: waterMat, chance: s.pools ?? 0.5, seed });
    if (pools) group.add(pools);
  }
  const walk = t.heightAt;
  // wire belts
  (s.wire ?? [-12, 16]).forEach((zz, i) => {
    const pts = [];
    for (let x = -90; x <= 90; x += 8 + r() * 6) pts.push([x, zz + (r() - 0.5) * 3]);
    group.add(wireBelt(pts, { heightAt: walk, seed: seed + i * 5, kind: s.wireKind || (i % 2 ? "concertina" : "both"), broken: 0.25 }));
  });
  // sandbag crests on trench lines
  for (const L of lines) if (L.bags) { const bl = bagLine(L.pts.map(([x, z]) => [x, z + 1.35 * L.face]), { heightAt: (x, z) => walk(x, z) - 0.02, courses: 2, seed: seed + 3 }); if (bl) group.add(bl); }
  // vegetation and remains
  const avoidT = (x, z) => clear.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2] + 1) || lines.some((L) => Math.abs(z - L.z) < 3);
  const nTrees = s.trees ?? V.trees;
  const legacyKinds = s.treeKinds && s.treeKinds.some((k) => k !== "dead" && k !== "stump");
  if (legacyKinds) group.add(forest({ n: s.trees ?? 40, kinds: s.treeKinds, area: [-110, -110, 110, 110], heightAt: walk, seed: 12, clear: s.clear }));
  else if (nTrees) group.add(shatteredTrees({ n: nTrees, area: [-90, -120, 90, 60], heightAt: walk, avoid: avoidT, seed: seed + 9, stumps: V.stumps }));
  if (V.poplars && !legacyKinds) group.add(forest({ n: V.poplars, kinds: ["poplar"], area: [-140, -160, 140, -40], heightAt: walk, seed: 12 }));
  if (s.birches ?? V.birches) {
    group.add(birches({ n: s.birches ?? V.birches, area: [-160, -170, 160, -55], heightAt: walk, avoid: avoidT, seed }));
    group.add(birches({ n: Math.round((s.birches ?? V.birches) * 0.2), area: [-40, -40, 40, 25], heightAt: walk, avoid: (x, z) => avoidT(x, z) || Math.hypot(x, z) < 9, seed: seed + 1 }));
  }
  if (s.palms ?? V.palms) group.add(forest({ n: s.palms ?? V.palms, kinds: ["palm"], area: [-120, -160, 120, -50], heightAt: walk, seed: 14 }));
  if (s.scrub ?? V.scrub) {
    const nearZone = (x, z) => Math.abs(x) < 22 && Math.abs(z) < 22;
    group.add(scrub({ area: [-22, -22, 22, 22], n: Math.round((s.scrub ?? V.scrub) * 0.2), lod: 0, heightAt: walk, avoid: avoidT, size: 0.42, color: 0x4a4c36, tip: 0x767458, seed }));
    group.add(scrub({ area: [-80, -110, 80, 50], n: Math.round((s.scrub ?? V.scrub) * 0.8), lod: 1, heightAt: walk, avoid: (x, z) => avoidT(x, z) || nearZone(x, z), size: 0.5, color: 0x4a4c36, tip: 0x767458, seed: seed + 1 }));
  }
  if (s.cactus ?? V.cactus) {
    const paths = Array.isArray(s.cactus) ? [s.cactus] : [[[-70, -22], [-30, -18], [0, -24], [40, -20], [80, -26]], [[-60, 24], [-10, 30], [50, 26]]];
    for (const pth of paths) { const c = cactusHedge(pth, { heightAt: walk, seed }); if (c) group.add(c); }
  }
  group.add(debris({ n: soil.dry ? 160 : soil.key === "flanders" ? 300 : 420, area: [-45, -60, 45, 30], heightAt: walk, avoid: (x, z) => flood != null && walk(x, z) < flood + 0.05, color: soil.chalk ? 0xb0ac9e : soil.snow ? 0x8a8278 : soil.dry ? 0xb8a684 : 0x6e6454, boards: !soil.dry, size: soil.dry ? 0.09 : 0.12, seed: seed + 4 }));
  // concrete pillboxes and duckboard tracks (Flanders)
  const pbs = s.pillboxes ?? V.pillboxes ?? [];
  pbs.forEach(([x, z, f], i) => { const pb = pillbox({ seed: seed + i }); pb.position.set(x, walk(x, z), z); pb.rotation.y = (f ?? 180) * DEG; group.add(pb); });
  const tracks = s.tracks ?? V.tracks;
  if (tracks) {
    const list = Array.isArray(tracks) ? tracks : [[[-6, 40], [-4, 20], [1, 6], [2, -8], [-3, -24], [-1, -44], [5, -70]], [[30, 30], [22, 10], [26, -12], [18, -40]]];
    for (const pth of list) group.add(duckTrack(pth, { heightAt: walk, water: flood, seed }));
  }
  // atmosphere
  const fx = [];
  if (s.fogAmount !== 0 && (s.fogAmount || weather === "fog" || time === "dawn" || night)) fx.push({ type: "fog", size: 320, y: 0.3, layers: 3, gap: 0.9, opacity: s.fogAmount ?? (weather === "fog" ? 0.4 : 0.26), color: night ? 0x3a4250 : time === "dawn" ? 0xa8a8a8 : 0x9a9894 });
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 320, span: 700, glow: night ? 1.0 : time === "dusk" ? 0.4 : 0.15 });
  if (s.smoke !== false) for (let i = 0; i < 4; i++) fx.push({ type: "smoke", at: [(r() - 0.5) * 140, walk(0, -60) + 0.5, -45 - r() * 70], n: 50, size1: 1100, life: 14, rise: 2.2, wind: 0.5, opacity: 0.5 });
  if (s.groundSmoke) fx.push({ type: "groundsmoke", area: [-90, -90, 90, -8], heightAt: walk, opacity: 0.4 });
  fx.push(...flareFx(s, -35, 80));
  for (let i = 0; i < (s.searchlights ?? 0); i++) fx.push({ type: "searchlight", at: [-70 + i * 60, walk(0, -150), -150], sweep: [[-30 + i * 10, 60], [25 + i * 5, 72]], period: 12 + i * 3, phase: i * 4, strength: 0.35, length: 460 });
  if (s.barrage) fx.push({ type: "creeping", heightAt: walk, ...s.barrage });
  let big = null;
  for (const c of craters) if (c.r > 3 && (!big || Math.hypot(c.x, c.z) < Math.hypot(big.x, big.z))) big = c;
  const anchors = {
    center: [0, walk(0, 0) + 1.6, 0], nml: [0, walk(0, -30) + 1.5, -30],
    wire: [0, walk(0, (s.wire ?? [-12])[0]) + 1, (s.wire ?? [-12])[0]],
  };
  if (big) anchors.crater = [big.x, walk(big.x, big.z) + 0.5, big.z];
  if (pbs[0]) anchors.pillbox = [pbs[0][0], walk(pbs[0][0], pbs[0][1]) + 1.6, pbs[0][1]];
  if (lines[0]) anchors.trench = [0, walk(0, lines[0].z) + 1.5, lines[0].z];
  return finishFront(group, rig, {
    groundY: walk, groundProps: true, fx, anchors,
    fill: rig.fillRatio,
    shadowCut: s.shadowCut ?? 0.14,
    gradeOverride: { lineFar: 320 },
  });
};

// ---------------------------------------------------------------- props
// PROPS.sandbags — a wall of filled sandbags laid in courses.
//   n (bags per course, default 12), rows (courses, default 3), color (base hessian colour), army
//   (colour set), seed, bond: "stretcher" (default) | "header" | "mixed", curve (m of bow along the wall),
//   at, face, scale.
PROPS.sandbags = (p) => {
  const n = p.n ?? 12, rows = p.rows ?? 3;
  const r = rng(p.seed ?? 3);
  const base = new THREE.Color(p.color ?? ARMY_BAGS[p.army] ?? 0x8a7a58);
  const items = [];
  const bond = p.bond || "stretcher";
  const L = n * 0.5;
  for (let row = 0; row < rows; row++) {
    const header = bond === "header" || (bond === "mixed" && row % 2 === 1);
    const pitch = header ? 0.285 : 0.5, cnt = header ? Math.round(L / 0.285) : n;
    for (let i = 0; i < cnt; i++) {
      if (row === rows - 1 && r() < 0.08) continue;
      const x = (i - (cnt - 1) / 2) * pitch + (row % 2) * pitch * 0.5 + (r() - 0.5) * 0.04;
      const z = (p.curve ?? 0) * (1 - (2 * x / L) ** 2) + (r() - 0.5) * 0.04;
      const c = base.clone().multiplyScalar(0.72 + r() * 0.36);
      items.push({ p: [x, 0.065 + row * 0.124, z - row * 0.015], r: [(header ? Math.PI / 2 : 0) + (r() - 0.5) * 0.14, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08], s: [1 + (r() - 0.5) * 0.12, 1, 1 + (r() - 0.5) * 0.1], c: c.getHex() });
    }
  }
  const g = new THREE.Group();
  for (let v = 0; v < 3; v++) { const im = instances(sandbagGeo(0, v), FM.bag(), items.filter((_, i) => i % 3 === v)); if (im) g.add(im); }
  return { object: place(g, p), focus: [0, rows * 0.12, 0] };
};

// PROPS.gun — artillery and machine guns, facing +Z, with muzzle flash, recoil, smoke and camera kick.
//   kind   field guns: "75" (French 75, default) | "18pdr" (British 18-pounder) | "77" (German 7.7 cm FK 96)
//          heavy: "howitzer" | "6inch" (British 6-inch 26 cwt) | "21cm" (German 21 cm Mörser, wheel plates)
//          machine guns: "mg" | "vickers" | "maxim" (MG 08 on its sled)
//   army   picks the kind and paint when kind is omitted (french, british, german, ...)
//   elev   barrel elevation in degrees (field 8, howitzer 38, MG 2); traverse (MG, degrees)
//   fire   [t, ...] shot times (s); burst: [[t0, t1], ...] machine-gun bursts
//   color  paint override; camo: true (1916-18 disruptive patches); smoke: false (no muzzle smoke)
//   pit    true: sandbagged gun pit with earth berm, shells and boxes (net: true adds the camouflage net); nest: false (no MG sandbag horseshoe)
//   platform: false (howitzer timber platform off); shield (Maxim)
PROPS.gun = (p) => {
  const k = String(p.kind || "");
  const isMG = ["mg", "vickers", "maxim", "machinegun"].includes(k);
  const isHow = ["howitzer", "6inch", "21cm", "mortar", "heavy"].includes(k);
  const built = isMG ? machineGun({ ...p, kind: k === "maxim" ? "maxim" : k === "vickers" ? "vickers" : undefined }) : isHow ? howitzer({ ...p, kind: k === "howitzer" || k === "heavy" ? undefined : k }) : fieldGun(p);
  const g = new THREE.Group();
  g.add(built.object);
  if (p.pit) { const pit = gunPit({ heavy: isHow, r: isHow ? 4.2 : 3.4, net: p.net === true }); g.add(pit); }
  if (isMG && p.nest !== false) g.add(bagRing({ r: 1.25, courses: p.courses ?? 4, arc: 230 * DEG, loophole: 0.35, seed: p.seed ?? 5 }));
  if (isMG && p.cover) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 2.2), FM.iron(0x6a6660)); roof.position.set(0, 1.25, -0.2); roof.castShadow = true; g.add(roof);
    for (const [x, z] of [[-1.1, 0.7], [1.1, 0.7], [-1.1, -1.1], [1.1, -1.1]]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.12), FM.timber(0x6a5440)); post.position.set(x, 0.62, z); g.add(post); }
    g.add(bagLine([[-1.3, -0.2], [1.3, -0.2]], { courses: 1, lift: 1.25 }));
  }
  return { object: place(g, p), focus: built.focus, update: built.update };
};
// PROPS.howitzer / PROPS.mg — shorthands for PROPS.gun with kind "howitzer" / "mg" (same options).
PROPS.howitzer = (p) => PROPS.gun({ ...p, kind: p.kind || "howitzer" });
PROPS.mg = (p) => PROPS.gun({ ...p, kind: p.kind === "maxim" || p.kind === "vickers" ? p.kind : "mg" });
// PROPS.shells — kind "field" (stacked fixed rounds and wicker baskets) | "heavy" (6-inch shells standing) | "cases" (spent brass).
//   n, cols, layers, perRow, baskets, r (spread of cases), seed
PROPS.shells = (p) => ({ object: place(shellPile(p), p), focus: [0, 0.3, 0] });
// PROPS.ammo — stacked wooden ammunition and bomb boxes. n, bombs (0..1 share of bomb boxes), seed
PROPS.ammo = (p) => ({ object: place(ammoStack(p), p), focus: [0, 0.3, 0] });
// PROPS.gunpit — sandbag horseshoe with camouflage net on poles, shells, cases and boxes. r, courses, net: false, heavy
PROPS.gunpit = (p) => ({ object: place(gunPit(p), p), focus: [0, 1, 0] });
// PROPS.signalpost — telephones, cable drum, signal lamp, flag and board in a sandbag niche. army, text, flag: false
PROPS.signalpost = (p) => ({ object: place(signalPost(p), p), focus: [0, 0.8, 0] });
// PROPS.aidpost — regimental aid post: sandbags, iron roof, Red Cross flag, stretchers, blankets, chest; lit: true lights the lamp
PROPS.aidpost = (p, ctx) => { const a = aidPost({ ...p, night: ctx?.spec?.set?.time === "night" }); return { object: place(a.group, p), focus: [0, 1, -1] }; };
// PROPS.pillbox — German concrete shelter (MEBU), slit facing +Z. w, d, h, sink, seed
PROPS.pillbox = (p) => ({ object: place(pillbox(p), p), focus: [0, 1.2, 0] });
// PROPS.periscope / ladder / brazier — trench props on their own. brazier: lit (default true at night), power
PROPS.periscope = (p) => ({ object: place(kitObject(periscopeKit()), p), focus: [0, 1.7, 0] });
PROPS.ladder = (p) => { const o = kitObject(ladderKit(p.length ?? 2.7)); o.rotation.x = (p.lean ?? 20) * DEG; const g = new THREE.Group(); g.add(o); return { object: place(g, p) }; };
PROPS.brazier = (p, ctx) => {
  const g = new THREE.Group(); g.add(kitObject(brazierKit()));
  const lit = p.lit ?? true;
  let gl = null;
  if (lit) { gl = brazierGlow({ power: p.power ?? 6 }); g.add(gl.object); }
  return { object: place(g, p), focus: [0, 0.5, 0], update: (t) => gl && gl.update(t) };
};
// PROPS.wirebelt — barbed wire on screw pickets along path [[x,z],...] (world coords); kind both | apron | concertina | loose
PROPS.wirebelt = (p, ctx) => ({ object: wireBelt(p.path || [[-6, 0], [6, 0]], { heightAt: ctx?.groundY || undefined, kind: p.kind, seed: p.seed, broken: p.broken }) });
// PROPS.stump — a shattered tree (v: variant 0-4, stump: true for a low stump)
PROPS.stump = (p) => {
  const m = new THREE.Mesh(shatteredTreeGeo(p.v ?? 0), FM.vc("tree", { hatch: 1.3, lineW: 1.1 }));
  m.castShadow = m.receiveShadow = true;
  if (p.stump) m.scale.set(2, 0.35, 2);
  const g = new THREE.Group(); g.add(m);
  return { object: place(g, p) };
};
