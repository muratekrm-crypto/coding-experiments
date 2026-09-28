// Armour: the British rhomboid heavy tank (Mark I with tail wheels, Mark IV male / female, Mark V),
// the German A7V, the French Renault FT with its turning turret, the Medium Mark A "Whippet" and the
// Rolls-Royce armoured car. Track plates run round the hull as a pure function of the distance
// travelled; hulls pitch and roll over the set's ground; guns fire on cue; exhausts smoke and glow.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { lathe, cached } from "./figures.js";
import { PROPS, M } from "./props.js";
import {
  VM, Parts, built, G, sideSlab, planSlab, faceSlab, loft, section, wheel, labelPlane, rivetRow,
  travel, applyState, stateToWorld, Trail, lamps, bakedFigure, CREW, jitter, DEG, lerp, rng, clamp,
} from "./veh-kit.js";

// ---------------------------------------------------------------- tracks
// Closed track path in the side view ([z, y] points, clockwise: forward along the top, back along the
// ground). Returns an InstancedMesh pair (left/right) of plates with an update(dist).
function trackLoop(pts, o) {
  const P = pts.map(([z, y]) => new THREE.Vector2(z, y));
  // resample by arc length with rounded corners
  const cum = [0];
  for (let i = 1; i <= P.length; i++) cum.push(cum[i - 1] + P[i % P.length].distanceTo(P[i - 1]));
  const perim = cum[cum.length - 1];
  const at = (s) => {
    s = ((s % perim) + perim) % perim;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const k = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    const a = P[i - 1], b = P[i % P.length];
    return [lerp(a.x, b.x, k), lerp(a.y, b.y, k)];
  };
  const pitch = o.pitch ?? 0.2;
  const n = Math.floor(perim / pitch);
  const step = perim / n;
  const plate = cached(`trackplate:${o.width}|${step}|${o.grouser ?? 1}`, () => {
    const base = new THREE.BoxGeometry(o.width, 0.045, step * 0.9);
    const gr = new THREE.BoxGeometry(o.width * 0.96, 0.05, 0.04); gr.translate(0, 0.045, 0);
    const parts = [base, gr].map((g) => g.toNonIndexed());
    const pos = [], nor = [];
    for (const g of parts) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    out.userData.cached = true;
    return out;
  });
  const mat = VM.iron(o.color ?? 0x2a2622);
  const meshes = o.xs.map(() => { const m = new THREE.InstancedMesh(plate, mat, n); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m; });
  const o3 = new THREE.Object3D();
  const update = (dist) => {
    for (let i = 0; i < n; i++) {
      const s = i * step + dist;
      const a = at(s - step * 0.5), b = at(s + step * 0.5), c = at(s);
      const tz = b[0] - a[0], ty = b[1] - a[1];
      const ang = Math.atan2(ty, tz);
      // outward normal of a clockwise loop: tangent rotated +90°
      const nl = Math.hypot(tz, ty) || 1, nz = -ty / nl, ny = tz / nl;
      meshes.forEach((m, k) => {
        o3.position.set(o.xs[k], c[1] + ny * 0.02, c[0] + nz * 0.02);
        o3.rotation.set(-ang, 0, 0);
        o3.updateMatrix();
        m.setMatrixAt(i, o3.matrix);
      });
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { meshes, update, perim };
}

// ---------------------------------------------------------------- shared tank helpers
function muzzleFlash(o) {
  const g = new THREE.Group();
  const f = new THREE.Mesh(cached("flashcone", () => { const c = new THREE.ConeGeometry(0.35, 1.2, 10, 1, true); c.rotateX(Math.PI / 2); c.translate(0, 0, 0.6); return c; }), glowMaterial(0xffc070, 14, { transparent: true, opacity: 0.9, additive: true, side: THREE.DoubleSide }));
  f.layers.set(1);
  const s = new THREE.Mesh(cached("flashball", () => new THREE.SphereGeometry(0.3, 10, 8)), glowMaterial(0xffe0a0, 18, { additive: true, transparent: true }));
  s.layers.set(1);
  g.add(f, s);
  const light = new THREE.PointLight(0xffb060, 0, 30, 1.6);
  g.add(light);
  g.visible = false;
  return {
    g,
    update(t, times) {
      let k = 0;
      for (const ft of times || []) { const u = t - ft; if (u >= 0 && u < 0.18) k = Math.max(k, 1 - u / 0.18); }
      g.visible = k > 0.02;
      g.scale.setScalar(0.6 + k * 0.8);
      light.intensity = 120 * k * (o.power ?? 1);
    },
  };
}
// Assemble a tank prop: parts (merged), tracks, turret/guns (groups), flashes, exhaust.
function tankProp(p, ctx, o) {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);
  hull.add(o.body);
  const tracks = o.track ? trackLoop(o.track.pts, { ...o.track }) : null;
  if (tracks) for (const m of tracks.meshes) hull.add(m);
  for (const x of o.extras || []) hull.add(x);
  const state = travel(p, ctx, { length: o.length, width: o.width, round: 6, tracked: true, speed: 1.5 });
  applyState(root, state(0));
  if (p.scale) root.scale.setScalar(p.scale);
  const flashes = (o.muzzles || []).map((m) => { const f = muzzleFlash(m); f.g.position.set(...m.at); if (m.parent) m.parent.add(f.g); else hull.add(f.g); return { f, times: m.times }; });
  if (ctx && p.fire) for (const ft of p.fire) { ctx.flashes.push({ t: ft, d: 0.3, a: 0.25 }); ctx.impulses.push({ t: ft, d: 0.5, a: 0.3 }); }
  let exhaust = null, glow = null;
  if (o.exhaust && p.exhaust !== false) {
    exhaust = new Trail({ n: 40, life: 3.5, rise: 1.2, spread: 0.6, grow: 2.2, size0: 50, size1: 420, color0: 0x1a1a1a, color1: 0x5a5856, opacity: 0.55, wind: [0.5, 0, 0.2], seed: 13 });
    root.add(exhaust.points);
    if (p.exhaustGlow ?? ctx?.set?.grade === "night") {
      glow = new THREE.Mesh(G.sphere(0.12, 8, 6), glowMaterial(0xff5020, 8));
      glow.position.set(...o.exhaust); glow.layers.set(1); hull.add(glow);
      const pl = new THREE.PointLight(0xff5a20, 2.5, 6, 1.6); pl.position.set(...o.exhaust); hull.add(pl); glow.userData.light = pl;
    }
  }
  if (o.crew && p.crew !== false) for (const c of o.crew) { const f = bakedFigure(typeof p.crew === "object" ? p.crew : CREW[p.crew] || CREW.british, c.pose || "stand"); f.position.set(...c.at); f.rotation.y = (c.face ?? 0) * DEG; hull.add(f); }
  const sc = p.scale ?? 1;
  return {
    object: root, seatParent: hull, focus: o.focus || [0, 1.5, 0], exhaust: o.exhaust,
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      const d = s.dist;
      if (tracks) tracks.update(d);
      if (o.wheels) for (const w of o.wheels) w.g.rotation.x = d / w.r;
      // engine vibration; lurch on the move
      hull.position.y = jitter(t, 4, 17) * 0.006 + (s.moving ? Math.abs(Math.sin(d * 0.9)) * 0.03 : 0);
      hull.rotation.x = s.moving ? Math.sin(d * 0.45) * 0.012 : 0;
      if (o.update) o.update(t, s);
      for (const fl of flashes) fl.f.update(t, fl.times || p.fire);
      if (exhaust) exhaust.update(t, c, (tb) => { const st = state(tb, true); const w = stateToWorld(st, o.exhaust, sc); w[1] += 0.2; return w; });
      if (glow) { const k = 0.7 + 0.3 * Math.sin(t * 23) * Math.sin(t * 7.3); glow.scale.setScalar(0.8 + 0.4 * k); glow.userData.light.intensity = 2.5 * k; }
    },
  };
}

// ---------------------------------------------------------------- British heavy tank (Mark I / IV / V)
// Side profile of the rhomboid track frame [z, y] (clockwise). Length 8.05 m, height 2.44 m.
const RHOMB = (() => {
  const pts = [];
  const arc = (cz, cy, r, a0, a1, n = 8) => { for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * DEG; pts.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  pts.push([-2.3, 2.44]);          // top run, rear → front
  pts.push([1.9, 2.44]);
  arc(1.9, 1.64, 0.8, 90, 20, 6);  // front horn curve
  pts.push([3.97, 1.18]);          // horn tip
  arc(3.6, 1.0, 0.4, 25, -60, 5);
  pts.push([1.75, 0.08]);          // front of the ground run
  arc(1.55, 0.3, 0.22, -60, -90, 3);
  pts.push([-2.65, 0.08]);         // ground run, front → rear
  arc(-2.85, 0.35, 0.28, -90, -150, 3);
  pts.push([-3.95, 1.05]);         // rear horn
  arc(-3.55, 1.25, 0.42, 190, 120, 5);
  arc(-2.3, 1.64, 0.8, 150, 90, 6);
  return pts;
})();
function heavyParts(p) {
  const mark = String(p.mark ?? "IV");
  const female = p.female ?? p.sex === "female";
  const col = p.color ?? (mark === "I" ? 0x5a5a44 : 0x4a4430);
  const hullM = VM.paint(col, { grime: 0.8, roughness: 0.75, metalness: 0.15, pattern: "panels", patScale: 0.9 });
  const plateM = VM.paint(col, { grime: 0.8, roughness: 0.8, metalness: 0.15 });
  const dark = VM.dark(), iron = VM.iron(0x2a2622), steel = VM.steel(0x3a3c38), wood = VM.wood(0x4a3a28, 4), rivet = VM.rivet(col);
  const P = new Parts();
  // side track frames: rhomboid slabs, inner and outer walls either side of the track
  for (const sx of [1, -1]) {
    P.add(hullM, sideSlab(RHOMB.map(([z, y]) => [z * 0.99, 0.12 + (y - 0.12) * 0.965]), 0.06, { key: "rhombhull", bevel: 0.01 }), [sx * 1.02, 0, 0]);
    P.add(plateM, sideSlab(RHOMB.map(([z, y]) => [z * 0.985, 0.2 + (y - 0.2) * 0.9]), 0.05, { key: "rhombinner", bevel: 0.01 }), [sx * 1.58, 0, 0]);
    // rivet rows following the frame edges, plate seams
    for (let k = 0; k < RHOMB.length - 1; k += 2) {
      const a = RHOMB[k], b = RHOMB[k + 1];
      rivetRow(P, rivet, [sx * 1.615, a[1] * 0.93 + 0.08, a[0] * 0.97], [sx * 1.615, b[1] * 0.93 + 0.08, b[0] * 0.97], Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)), [sx, 0, 0], 0.024);
    }
    for (const z of [-2.2, -1.0, 0.4, 1.8]) P.add(dark, G.box(0.01, 1.6, 0.012), [sx * 1.612, 1.25, z]);
    for (const z of [-2.2, -1.0, 0.4, 1.8]) rivetRow(P, rivet, [sx * 1.615, 0.5, z + 0.06], [sx * 1.615, 2.1, z + 0.06], 8, [sx, 0, 0], 0.024);
    // track roller axle bosses visible through the frame
    for (let i = 0; i < 9; i++) P.add(iron, G.cylX(0.07, 0.05, 10), [sx * 1.63, 0.34, -2.4 + i * 0.52]);
    // mud chutes (openings) along the lower frame
    for (let i = 0; i < 5; i++) P.add(dark, G.box(0.02, 0.14, 0.34), [sx * 1.615, 0.62, -2.0 + i * 0.95]);
  }
  // central hull between the frames, cab at the front, roof
  P.add(hullM, G.box(2.0, 1.85, 5.0, 0.02), [0, 1.3, -0.35]);
  // nose: recessed sloping plate under the cab, between the horns
  P.add(hullM, sideSlab([[2.15, 0.45], [2.75, 1.3], [2.75, 1.55], [2.15, 1.55]], 2.0), [0, 0, 0]);
  // driver's cab: a smaller box on the front of the roof with vision flaps
  P.add(hullM, G.box(1.66, 0.95, 1.0, 0.03), [0, 2.05, 2.45]);
  P.add(hullM, G.box(1.72, 0.06, 1.06), [0, 2.54, 2.45]);
  for (const x of [0.42, -0.42]) { P.add(hullM, G.box(0.46, 0.3, 0.05, 0.01), [x, 2.18, 2.97]); P.add(dark, G.box(0.36, 0.05, 0.02), [x, 2.3, 3.0]); }
  P.add(dark, G.box(0.2, 0.2, 0.02), [0, 1.8, 2.96]);
  rivetRow(P, rivet, [-0.8, 2.48, 2.96], [0.8, 2.48, 2.96], 12, [0, 0, 1], 0.022);
  rivetRow(P, rivet, [-0.8, 1.65, 2.96], [0.8, 1.65, 2.96], 12, [0, 0, 1], 0.022);
  P.add(hullM, G.box(2.0, 0.08, 5.2), [0, 2.24, -0.35]);
  // roof hatches, exhaust, unditching rails and beam (Mark IV / V)
  P.add(hullM, G.box(0.6, 0.12, 0.7, 0.02), [0, 2.34, 0.4]);
  P.add(hullM, G.box(0.5, 0.12, 0.5, 0.02), [0, 2.34, -1.9]);
  if (mark === "V") { P.add(hullM, G.box(0.9, 0.5, 0.9, 0.04), [0, 2.55, -2.0]); P.add(dark, G.box(0.5, 0.06, 0.02), [0, 2.65, -1.54]); }
  if (mark !== "I") {
    P.add(steel, G.cyl(0.1, 0.1, 0.9, 10), [0.3, 2.7, mark === "V" ? -2.9 : -0.6]);
    P.add(steel, G.cyl(0.13, 0.1, 0.2, 10), [0.3, 3.12, mark === "V" ? -2.9 : -0.6]);
    for (const sx of [1, -1]) P.add(iron, G.box(0.08, 0.1, 6.2), [sx * 1.3, 2.52, -0.2]);
    P.add(wood, G.box(3.2, 0.3, 0.3, 0.02), [0, 2.7, -2.55]);
    for (const sx of [1, -1]) P.add(iron, G.box(0.04, 0.34, 0.06), [sx * 0.8, 2.7, -2.55]);
  } else {
    // Mark I: anti-grenade wire roof on a frame, tail wheels on a trailing frame
    for (const sx of [1, -1]) for (const z of [-2.0, 0, 2.0]) P.add(iron, G.box(0.04, 0.6, 0.04), [sx * 0.8, 2.55, z]);
    P.add(M("grenadewire", { color: 0x3a3a34, roughness: 0.7, pattern: "tiles", patScale: 3, side: THREE.DoubleSide, lineW: 0.4 }), G.box(1.8, 0.02, 4.4), [0, 2.86, 0], [0, 0, 0]);
    P.add(iron, G.box(0.14, 0.14, 2.6), [0, 1.0, -4.9], [-12, 0, 0]);
    P.add(iron, G.box(1.3, 0.14, 0.14), [0, 0.75, -5.9]);
  }
  // sponsons: trapezoids in plan (angled front and rear faces), 6-pdr (male) or Vickers MGs (female)
  const spZ = 0.35;
  const plan = [[1.58, spZ - 1.3], [2.2, spZ - 0.85], [2.2, spZ + 0.55], [1.58, spZ + 0.95]];
  P.pair(hullM, planSlab(plan, 1.5, { bevel: 0.02 }), [0, 0.55, 0]);
  for (const sx of [1, -1]) {
    rivetRow(P, rivet, [sx * 2.225, 0.62, spZ - 0.8], [sx * 2.225, 0.62, spZ + 0.5], 8, [sx, 0, 0], 0.024);
    rivetRow(P, rivet, [sx * 2.225, 1.98, spZ - 0.8], [sx * 2.225, 1.98, spZ + 0.5], 8, [sx, 0, 0], 0.024);
    P.add(dark, G.box(0.02, 0.05, 0.3), [sx * 2.23, 1.62, spZ - 0.3]);
    P.add(hullM, G.box(0.64, 0.06, 1.5), [sx * 1.9, 2.06, spZ - 0.15]);
  }
  return P;
}
// Heavy tank. Options: mark ("I" with tail wheels and grenade screen | "IV" | "V"), female (MGs instead of 6-pdrs),
//   color, marking (e.g. "D17", painted on the side), fire: [times] (sponson guns flash), exhaust (false),
//   exhaustGlow (default at night), crew (false | CREW key; two men standing on top when parked: crewOnTop),
//   motion: at, face, tilt [pitch, roll] | path, speed (~1.5 m/s), start, accel, round, ground (follows craters)
PROPS.tank = (p, ctx) => {
  const mark = String(p.mark ?? "IV");
  const female = p.female ?? p.sex === "female";
  const body = built("heavytank:" + JSON.stringify([mark, female, p.color]), () => heavyParts(p));
  const extras = [];
  const guns = [];
  const steel = VM.steel(0x2e302c);
  for (const sx of [1, -1]) {
    const gun = new THREE.Group();
    gun.position.set(sx * 1.92, 1.32, 1.12);
    if (!female) {
      const b = new THREE.Mesh(G.cylZ(0.065, 1.4, 12), steel); b.position.z = 0.55; b.castShadow = true; gun.add(b);
      const m = new THREE.Mesh(G.cylZ(0.2, 0.3, 14), VM.paint(p.color ?? 0x5a5238)); gun.add(m);
    } else for (const z of [0.95, -1.7]) { const b = new THREE.Mesh(G.box(0.12, 0.14, 0.9), steel); b.position.set(0, 0, 0.3 + (z < 0 ? -2.65 : 0)); gun.add(b); }
    gun.rotation.y = sx * 0.5;
    extras.push(gun); guns.push({ gun, sx });
  }
  if (p.marking) for (const sx of [1, -1]) { const m = labelPlane(p.marking, 1.0, 0.4, { color: "#e8e2d0", font: "'Special Elite', monospace", weight: 400 }); m.position.set(sx * 1.622, 1.55, -1.2); m.rotation.y = sx * Math.PI / 2; extras.push(m); }
  // Solomon's 1916 camouflage (Mark I at Flers): broad patches of brown, green and ochre outlined in black
  if (p.camo ?? mark === "I") extras.push(camoPatches(p.seed ?? 3, [[1.615, 0.4, 2.2, -3.4, 3.4], [2.23, 0.7, 1.9, -0.9, 0.8]]));
  if (mark === "I") {
    const wm = { tyre: VM.iron(0x2a2622), rim: VM.iron(0x2a2622), spokes: VM.iron(0x3a3830), hub: VM.iron(0x2a2622) };
    for (const sx of [1, -1]) { const w = wheel({ r: 0.7, w: 0.2, kind: "disc", tyre: "iron" }, wm); w.position.set(sx * 0.55, 0.68, -5.9); extras.push(w); }
  }
  const crew = [];
  if (p.crewOnTop) crew.push({ at: [0.4, 2.3, 1.2], face: 20 }, { at: [-0.6, 2.3, -0.8], face: 200 });
  return tankProp(p, ctx, {
    body, extras, length: 8, width: 3.2, focus: [0, 1.4, 0],
    track: { pts: RHOMB, width: 0.52, xs: [1.3, -1.3], pitch: 0.2, color: 0x2a2622 },
    muzzles: female ? [] : [1, -1].map((sx) => ({ at: [sx * 0.62, 0.25, 1.95], parent: guns[sx > 0 ? 0 : 1].gun, times: p.fire })),
    exhaust: mark === "V" ? [0.3, 3.2, -2.9] : [0.3, 3.2, -0.6], crew,
    update(t) { for (const g of guns) g.gun.rotation.y = g.sx * (0.5 + Math.sin(t * 0.4 + g.sx) * 0.15 * (p.traverse ?? 1)); },
  });
};

// Painted camouflage patches as thin decals on the hull sides. boxes: [[x, y0, y1, z0, z1]] (mirrored to -x).
function camoPatches(seed, boxes) {
  const r = rng(seed);
  const g = new THREE.Group();
  const cols = [0x5a4028, 0x3e4a2a, 0x8a7440, 0x2a2a22];
  const geos = new Map();
  for (const [x, y0, y1, z0, z1] of boxes) for (let i = 0; i < Math.round((z1 - z0) * 1.6); i++) {
    const c = cols[i % cols.length];
    const sh = new THREE.Shape();
    const cz = lerp(z0, z1, r()), cy = lerp(y0, y1, r()), rz = 0.35 + r() * 0.45, ry = 0.25 + r() * 0.3;
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; const f = 0.7 + r() * 0.5; const pz = cz + Math.cos(a) * rz * f, py = cy + Math.sin(a) * ry * f; k ? sh.lineTo(pz, py) : sh.moveTo(pz, py); }
    const geo = new THREE.ShapeGeometry(sh);
    for (const sx of [1, -1]) {
      const m = new THREE.Mesh(geo, VM.paint(c, { roughness: 0.8, grime: 0.6 }));
      m.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      m.position.x = sx * (x + 0.012);
      if (sx < 0) m.scale.x = -1;
      m.receiveShadow = true;
      g.add(m);
    }
    void geos;
  }
  return g;
}

// ---------------------------------------------------------------- A7V (German, 1918)
function a7vParts(p) {
  const col = p.color ?? 0x5f6358;
  const hullM = VM.paint(col, { grime: 0.7, roughness: 0.75, metalness: 0.15, pattern: "panels", patScale: 0.8 }), dark = VM.dark(), iron = VM.iron(0x2a2826), rivet = VM.rivet(col), steel = VM.steel(0x2e302c);
  const P = new Parts();
  // armoured box: sides sloping in at the top, skirts flaring at the bottom, long overhangs
  const prof = [[-3.65, 0.45], [-3.4, 0.4], [3.35, 0.4], [3.67, 0.55], [3.5, 1.6], [2.9, 2.35], [-2.9, 2.35], [-3.5, 1.7]];
  const hullG = (w) => sideSlab(prof, w, { bevel: 0.02 });
  P.add(hullM, hullG(3.06));
  P.add(hullM, G.box(3.2, 0.3, 7.0, 0.03), [0, 0.52, 0]);
  // raised commander / driver cabin
  P.add(hullM, G.box(1.8, 0.62, 2.2, 0.04), [0, 2.64, 0.4]);
  P.add(hullM, G.box(1.6, 0.06, 2.0), [0, 2.97, 0.4]);
  for (const sx of [1, -1]) P.add(dark, G.box(0.02, 0.06, 1.6), [sx * 0.905, 2.72, 0.4]);
  P.add(dark, G.box(1.4, 0.06, 0.02), [0, 2.72, 1.51]);
  // vision slits, MG ports, rivet rows
  for (const sx of [1, -1]) {
    for (let i = 0; i < 3; i++) P.add(dark, G.box(0.02, 0.1, 0.18), [sx * 1.54, 1.85, -2.0 + i * 1.8]);
    for (let i = 0; i < 3; i++) { P.add(hullM, G.cylX(0.14, 0.12, 12), [sx * 1.56, 1.35, -2.2 + i * 1.9]); P.add(steel, G.cylX(0.035, 0.6, 8), [sx * 1.8, 1.35, -2.2 + i * 1.9]); }
    for (const y of [0.7, 1.1, 1.6, 2.1]) rivetRow(P, rivet, [sx * 1.55, y, -3.3], [sx * 1.55, y, 3.2], 26, [sx, 0, 0], 0.024);
    for (let z = -3.0; z <= 3.0; z += 1.0) rivetRow(P, rivet, [sx * 1.55, 0.6, z], [sx * 1.55, 2.2, z], 6, [sx, 0, 0], 0.024);
  }
  // front 57 mm gun in the bow plate, MGs at the rear
  P.add(hullM, G.cylZ(0.28, 0.3, 14), [0, 1.45, 3.5]);
  for (const x of [-0.7, 0.7]) P.add(steel, G.cylZ(0.035, 0.6, 8), [x, 1.35, -3.9]);
  // tracks under the hull (short, visible under the skirts), return rollers
  for (const sx of [1, -1]) {
    P.add(iron, G.box(0.5, 0.3, 5.0, 0.04), [sx * 1.1, 0.34, 0]);
    for (let i = 0; i < 8; i++) P.add(iron, G.cylX(0.14, 0.52, 12), [sx * 1.1, 0.2, -2.1 + i * 0.6]);
  }
  // iron cross emblems (painted) on the sides and front
  return P;
}
// A7V. Options: color, name (painted on the bow, e.g. "Mephisto"), crosses (default true), fire: [times] (bow gun),
//   exhaust, motion options as PROPS.tank.
PROPS.a7v = (p, ctx) => {
  const body = built("a7v:" + JSON.stringify([p.color]), () => a7vParts(p));
  const extras = [];
  const gun = new THREE.Group(); gun.position.set(0, 1.45, 3.62);
  const b = new THREE.Mesh(G.cylZ(0.06, 0.9, 12), VM.steel(0x2e302c)); b.position.z = 0.4; gun.add(b);
  extras.push(gun);
  if (p.crosses !== false) {
    const crossTex = crossMaterial();
    for (const sx of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), crossTex); m.position.set(sx * 1.555, 1.55, 0.6); m.rotation.y = sx * Math.PI / 2; extras.push(m); }
  }
  if (p.name) { const m = labelPlane(p.name, 1.6, 0.3, { color: "#e8e2d0", font: "'IM Fell English', Georgia, serif", weight: 600 }); m.position.set(0, 2.0, 3.25); m.rotation.x = -0.6; extras.push(m); }
  return tankProp(p, ctx, {
    body, extras, length: 7.3, width: 3.1, focus: [0, 1.5, 0],
    track: { pts: [[-2.5, 0.62], [2.5, 0.62], [2.75, 0.35], [2.5, 0.06], [-2.5, 0.06], [-2.75, 0.35]], width: 0.5, xs: [1.1, -1.1], pitch: 0.2 },
    muzzles: [{ at: [0, 0, 0.9], parent: gun, times: p.fire }], exhaust: [1.0, 2.4, -3.0],
  });
};
function crossMaterial() {
  return cached("ironcrossmat", () => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d", { willReadFrequently: true });
    const cross = (s, col) => { x.fillStyle = col; x.beginPath(); const m = 64; x.moveTo(m - 12 * s, m - 12 * s); x.lineTo(m - 26 * s, m - 60 * s); x.lineTo(m + 26 * s, m - 60 * s); x.lineTo(m + 12 * s, m - 12 * s); x.lineTo(m + 60 * s, m - 26 * s); x.lineTo(m + 60 * s, m + 26 * s); x.lineTo(m + 12 * s, m + 12 * s); x.lineTo(m + 26 * s, m + 60 * s); x.lineTo(m - 26 * s, m + 60 * s); x.lineTo(m - 12 * s, m + 12 * s); x.lineTo(m - 60 * s, m + 26 * s); x.lineTo(m - 60 * s, m - 26 * s); x.closePath(); x.fill(); };
    cross(1.0, "#e8e4d8"); cross(0.8, "#121212");
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 });
  });
}
export { crossMaterial };

// ---------------------------------------------------------------- Renault FT (1917–18)
function ftParts(p) {
  const col = p.color ?? 0x5a5e44;
  const hullM = VM.paint(col, { grime: 0.7, roughness: 0.75, metalness: 0.15 }), dark = VM.dark(), iron = VM.iron(0x2a2826), rivet = VM.rivet(col);
  const P = new Parts();
  // hull: sloped glacis, raised fighting compartment, engine deck sloping to the tail
  const prof = [[-1.55, 0.55], [1.25, 0.55], [1.7, 0.95], [1.1, 1.55], [0.4, 1.6], [-0.35, 1.55], [-1.55, 1.25]];
  P.add(hullM, sideSlab(prof, 0.9, { bevel: 0.015 }));
  // track frames / side plates covering the road wheels
  for (const sx of [1, -1]) {
    const tf = [[-1.95, 0.35], [-1.7, 0.08], [1.4, 0.08], [2.25, 0.7], [2.05, 1.05], [1.55, 0.95], [-1.95, 0.75]];
    P.add(hullM, sideSlab(tf, 0.06, { bevel: 0.01 }), [sx * 0.72, 0, 0]);
    rivetRow(P, rivet, [sx * 0.755, 0.72, -1.8], [sx * 0.755, 0.72, 1.5], 14, [sx, 0, 0], 0.018);
    rivetRow(P, rivet, [sx * 0.755, 0.15, -1.6], [sx * 0.755, 0.15, 1.35], 12, [sx, 0, 0], 0.018);
    for (let i = 0; i < 6; i++) P.add(iron, G.cylX(0.1, 0.05, 10), [sx * 0.78, 0.3, -1.4 + i * 0.5]);
  }
  // tail skid
  for (const sx of [1, -1]) P.add(hullM, G.box(0.05, 0.4, 1.1), [sx * 0.4, 0.55, -2.05], [-25, 0, 0]);
  P.add(hullM, G.box(0.85, 0.05, 0.3), [0, 0.35, -2.5]);
  // driver's hatches on the glacis
  P.add(hullM, G.box(0.7, 0.05, 0.45, 0.01), [0, 1.28, 1.38], [-50, 0, 0]);
  P.add(dark, G.box(0.4, 0.03, 0.02), [0, 1.42, 1.28]);
  return P;
}
// Renault FT. Options: color, camo (default true: painted patches), turret ("cast" round | "riveted" octagonal),
//   armament ("gun" 37 mm | "mg"), aim: [yawDeg…] keyframes or turn (deg/s) → turret traverses, fire: [times],
//   number (painted on the turret), motion options as PROPS.tank (speed ~2 m/s).
PROPS.renault = (p, ctx) => {
  const body = built("renault:" + JSON.stringify([p.color]), () => ftParts(p));
  const col = p.color ?? 0x5a5e44;
  const turret = new THREE.Group();
  turret.position.set(0, 1.58, 0.35);
  const tp = new Parts();
  const tm = VM.paint(col, { grime: 0.5, roughness: 0.7, metalness: 0.2 });
  if ((p.turret ?? "riveted") === "cast") { tp.add(tm, lathe([[0.5, 0], [0.5, 0.35], [0.42, 0.6], [0.2, 0.68], [0, 0.7]], 20), [0, 0, 0]); tp.add(tm, G.cyl(0.14, 0.18, 0.18, 12), [0, 0.74, 0]); tp.add(tm, G.sphere(0.16, 10, 6), [0, 0.86, 0], [0, 0, 0], [1, 0.45, 1]); }
  else { tp.add(tm, G.cyl(0.48, 0.52, 0.62, 8), [0, 0.31, 0], [0, 22.5, 0]); tp.add(tm, G.cyl(0.4, 0.46, 0.1, 8), [0, 0.66, 0], [0, 22.5, 0]); tp.add(tm, G.cyl(0.14, 0.18, 0.2, 12), [0, 0.8, 0]); tp.add(tm, G.sphere(0.15, 10, 6), [0, 0.92, 0], [0, 0, 0], [1, 0.45, 1]); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; rivetRow(tp, VM.rivet(col), [Math.sin(a) * 0.52, 0.08, Math.cos(a) * 0.52], [Math.sin(a) * 0.49, 0.55, Math.cos(a) * 0.49], 4, [Math.sin(a), 0, Math.cos(a)], 0.016); } }
  tp.add(tm, G.cylZ(0.13, 0.22, 12), [0, 0.3, 0.5]);
  tp.add(VM.steel(0x2e302c), p.armament === "mg" ? G.cylZ(0.035, 0.5, 8) : G.cylZ(0.05, 0.55, 10), [0, 0.3, 0.82]);
  turret.add(built("ftturret:" + JSON.stringify([p.turret, p.armament, p.color]), () => tp));
  if (p.number) { const m = labelPlane(String(p.number), 0.4, 0.22, { color: "#e8e2d0", font: "'Special Elite', monospace", weight: 400 }); m.position.set(0, 0.32, -0.52); m.rotation.y = Math.PI; turret.add(m); }
  const extras = [turret];
  // camouflage patches: dark irregular blotches painted over the hull (flat decals)
  if (p.camo !== false) {
    const r = rng(p.seed ?? 4);
    const cm = [VM.paint(0x3a3a2a, { roughness: 0.8 }), VM.paint(0x7a6a44, { roughness: 0.8 })];
    for (const sx of [1, -1]) for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.18 + r() * 0.16, 7), cm[i % 2]); m.position.set(sx * 0.795, 0.3 + r() * 0.5, -1.5 + r() * 3.2); m.rotation.y = sx * Math.PI / 2; m.scale.set(1.6, 0.8, 1); extras.push(m); }
  }
  // front idler wheel (big spoked wheel ahead of the track), visible and turning
  const wm = { tyre: VM.iron(0x2a2826), rim: VM.iron(0x2a2826), spokes: VM.wood(0x4a3a28, 5), hub: VM.iron(0x2a2826) };
  const wheels = [];
  for (const sx of [1, -1]) { const w = wheel({ r: 0.48, w: 0.28, kind: "wood", spokes: 10, tyre: "iron", felloe: 0.07, hub: 0.12 }, wm); w.position.set(sx * 0.5, 0.62, 1.72); extras.push(w); wheels.push({ g: w, r: 0.48 }); }
  const aimAt = (t) => {
    if (p.turn) return (p.turn * t) * DEG;
    if (Array.isArray(p.aim) && p.aim.length) { const k = clamp(t / Math.max(0.1, p.aimDur ?? 4), 0, 1) * (p.aim.length - 1); const i = Math.floor(k), f = k - i; const a = p.aim[i], b = p.aim[Math.min(i + 1, p.aim.length - 1)]; return lerp(a, b, f * f * (3 - 2 * f)) * DEG; }
    return (p.aim ?? 0) * DEG + Math.sin(t * 0.35) * 0.25;
  };
  return tankProp(p, ctx, {
    body, extras, length: 5, width: 1.74, focus: [0, 1.3, 0], wheels,
    track: { pts: [[-1.75, 0.62], [1.55, 0.62], [2.1, 0.82], [2.15, 0.55], [1.5, 0.06], [-1.75, 0.06], [-1.95, 0.3]], width: 0.34, xs: [0.5, -0.5], pitch: 0.16 },
    muzzles: [{ at: [0, 0.3, 1.12], parent: turret, times: p.fire }], exhaust: [-0.3, 1.4, -1.5],
    update(t) { turret.rotation.y = aimAt(t); },
  });
};

// ---------------------------------------------------------------- Medium Mark A "Whippet"
function whippetParts(p) {
  const col = p.color ?? 0x5a5238;
  const hullM = VM.paint(col, { grime: 0.7, roughness: 0.75, metalness: 0.15 }), dark = VM.dark(), rivet = VM.rivet(col), steel = VM.steel(0x2e302c);
  const P = new Parts();
  const tf = [[-2.9, 0.4], [-2.6, 0.08], [2.2, 0.08], [3.05, 0.95], [2.7, 1.35], [-2.7, 1.35], [-3.05, 0.95]];
  for (const sx of [1, -1]) { P.add(hullM, sideSlab(tf, 0.5, { bevel: 0.01 }), [sx * 1.06, 0, 0]); rivetRow(P, rivet, [sx * 1.32, 1.2, -2.6], [sx * 1.32, 1.2, 2.6], 22, [sx, 0, 0], 0.02); }
  P.add(hullM, G.box(1.6, 0.9, 3.4, 0.03), [0, 0.95, 1.1]);
  P.add(dark, G.box(1.2, 0.3, 0.02), [0, 1.1, 2.81]);
  // fixed fighting compartment at the rear with MG ports
  P.add(hullM, G.box(2.1, 1.5, 2.3, 0.04), [0, 1.55, -1.55]);
  P.add(hullM, G.box(2.0, 0.06, 2.2), [0, 2.32, -1.55]);
  for (const [x, z] of [[1.06, -1.0], [-1.06, -1.0], [0, -0.42], [0, -2.72]]) P.add(steel, x ? G.cylX(0.03, 0.4, 8) : G.cylZ(0.03, 0.4, 8), [x * 1.1, 1.75, z]);
  for (const sx of [1, -1]) rivetRow(P, rivet, [sx * 1.06, 2.2, -2.6], [sx * 1.06, 2.2, -0.5], 10, [sx, 0, 0], 0.02);
  P.add(steel, G.cyl(0.08, 0.08, 0.6, 8), [0.5, 1.7, 2.3]);
  return P;
}
// Whippet. Options: color, name (e.g. "Musical Box"), fire, exhaust, motion options (speed up to ~3.6 m/s).
PROPS.whippet = (p, ctx) => {
  const body = built("whippet:" + JSON.stringify([p.color]), () => whippetParts(p));
  const extras = [];
  if (p.name) for (const sx of [1, -1]) { const m = labelPlane(p.name, 1.3, 0.24, { color: "#e8e2d0", font: "'IM Fell English', Georgia, serif", weight: 600 }); m.position.set(sx * 1.32, 0.8, 0.4); m.rotation.y = sx * Math.PI / 2; extras.push(m); }
  return tankProp(p, ctx, {
    body, extras, length: 6.1, width: 2.6, focus: [0, 1.4, 0],
    track: { pts: [[-2.7, 1.42], [2.7, 1.42], [3.12, 0.95], [2.25, 0.02], [-2.6, 0.02], [-3.12, 0.4]], width: 0.5, xs: [1.06, -1.06], pitch: 0.2 },
    muzzles: [{ at: [0, 1.75, -0.2], times: p.fire }], exhaust: [0.5, 2.1, 2.3],
  });
};

// ---------------------------------------------------------------- Rolls-Royce armoured car (1914 pattern)
function rrParts(p) {
  const col = p.color ?? 0x5a5a48;
  const hullM = VM.paint(col, { grime: 0.6, roughness: 0.7, metalness: 0.2 }), dark = VM.dark(), iron = VM.iron(0x1a1a1a), rivet = VM.rivet(col), steel = VM.steel(0x2e302c);
  const P = new Parts();
  // armoured bonnet with louvred radiator doors
  const bon = [];
  for (let i = 0; i <= 4; i++) bon.push(section(0.9, 0.75, { cy: 1.25, n: 20, exp: 6, top: 0.8, z: lerp(2.3, 0.9, i / 4) }));
  P.add(hullM, loft(bon.reverse(), { caps: true }));
  P.add(hullM, G.box(0.86, 0.8, 0.06), [0, 1.25, 2.33]);
  for (let i = 0; i < 6; i++) P.add(dark, G.box(0.7, 0.03, 0.02), [0, 0.98 + i * 0.1, 2.37]);
  // fighting compartment, turret
  P.add(hullM, G.box(1.6, 1.0, 2.1, 0.03), [0, 1.35, -0.15]);
  P.add(hullM, G.box(1.5, 0.06, 2.0), [0, 1.88, -0.15]);
  for (const sx of [1, -1]) { rivetRow(P, rivet, [sx * 0.805, 1.8, -1.1], [sx * 0.805, 1.8, 0.8], 12, [sx, 0, 0], 0.018); P.add(dark, G.box(0.02, 0.05, 0.25), [sx * 0.805, 1.6, 0.6]); }
  // open rear deck with stowage
  P.add(hullM, G.box(1.6, 0.35, 1.2, 0.02), [0, 1.0, -1.8]);
  P.add(VM.canvas(0x5a5440), G.box(1.2, 0.3, 0.8, 0.1), [0, 1.3, -1.9]);
  // chassis, wings, running boards with spare wheels
  P.pair(iron, G.box(0.06, 0.14, 4.6), [0.42, 0.64, 0]);
  for (const sx of [1, -1]) { P.add(hullM, G.box(0.3, 0.03, 2.2), [sx * 0.9, 0.52, 0.1]); P.add(hullM, G.box(0.28, 0.04, 0.9), [sx * 0.86, 0.92, 1.6], [12, 0, 0]); P.add(hullM, G.box(0.28, 0.04, 0.8), [sx * 0.86, 0.9, -1.5], [-10, 0, 0]); }
  return P;
}
// Armoured car. Options: color, aim / turn (turret), fire, dust, motion options as PROPS.car (speed up to ~15 m/s).
PROPS.armouredcar = (p, ctx) => {
  const body = built("rrarmoured:" + JSON.stringify([p.color]), () => rrParts(p));
  const col = p.color ?? 0x5a5a48;
  const turret = new THREE.Group(); turret.position.set(0, 1.9, -0.15);
  const tp = new Parts();
  tp.add(VM.paint(col, { grime: 0.5, roughness: 0.7, metalness: 0.2 }), G.cyl(0.55, 0.6, 0.55, 12), [0, 0.27, 0]);
  tp.add(VM.paint(col, { grime: 0.5, roughness: 0.7, metalness: 0.2 }), G.cyl(0.5, 0.55, 0.06, 12), [0, 0.57, 0]);
  tp.add(VM.steel(0x2e302c), G.cylZ(0.06, 0.8, 10), [0, 0.28, 0.75]);
  turret.add(built("rrturret" + col, () => tp));
  const wm = { tyre: VM.rubber(), rim: VM.iron(0x1a1a1a), spokes: VM.iron(0x3a3a34), hub: VM.iron(0x2a2a2a) };
  const wheels = [];
  for (const [x, z] of [[0.72, 1.6], [-0.72, 1.6], [0.72, -1.5], [-0.72, -1.5], [0.62, -1.5], [-0.62, -1.5]]) { const w = wheel({ r: 0.46, w: 0.12, kind: "wire", spokes: 36, tyre: "pneu" }, wm); w.position.set(x, 0.46, z); wheels.push({ g: w, r: 0.46 }); }
  const extras = [turret, ...wheels.map((w) => w.g)];
  return tankProp({ ...p, exhaust: p.exhaust ?? false }, ctx, {
    body, extras, length: 4.9, width: 1.9, focus: [0, 1.5, 0], wheels,
    muzzles: [{ at: [0, 0.28, 1.2], parent: turret, times: p.fire }],
    update(t) { turret.rotation.y = p.turn ? p.turn * t * DEG : (p.aim ?? 0) * DEG + Math.sin(t * 0.3) * 0.2; },
  });
};
