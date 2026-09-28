// Deserts and the Middle East: Sinai dunes, the Mesopotamian plain and the Tigris, the black lava
// fields and granite wadis of the Hejaz, the stony terraced hills of Palestine; and the structures
// that stand in them (Taq Kasra, the tomb at Salman Pak, a mud-brick town, the Hejaz railway, wells).
// Convention: the focus is at (0, 0) at y ~ 0 (flattened pad); +Z is toward the default camera side.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { box, lathe, cached } from "./figures.js";
import { M, mesh } from "./props.js";
import { building } from "./architecture.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, DEG } from "./util.js";
import { ridged, smin, smax, col, mix3, mul3, polyDist, mergeGeos, rockGeometry, scatterPoints, instances, rockMat, vcMat } from "./lands-kit.js";

const bump = (u) => Math.exp(-u * u);
const pad = (x, z, y, f, r0 = 18, r1 = 45) => { const d = Math.hypot(x, z); return d < r1 ? lerp(y, f, 1 - smoothstep(r0, r1, d)) : y; };

// ---------------------------------------------------------------- height functions
// Re-centre a raw height function so the focus sits at y = 0, flattened within r0..r1 metres.
function centred(raw, o, r0, r1) {
  const c = raw(0, 0);
  const a = o.clearing ?? r0, b = (o.clearing ?? r0) * (r1 / r0);
  return (x, z) => pad(x, z, raw(x, z) - c, 0, a, b);
}
// Sinai: sinuous transverse dunes with gentle windward backs and steep slip faces
export function dunes(o = {}) {
  const amp = o.amp ?? 1, wl = o.wavelength ?? 95;
  const th = (o.wind ?? 20) * DEG, cw = Math.cos(th), sw = Math.sin(th);
  const prof = (f) => (f < 0.78 ? Math.pow(f / 0.78, 1.35) : Math.pow(1 - (f - 0.78) / 0.22, 1.25));
  const raw = (x, z) => {
    const u = x * cw + z * sw, v = -x * sw + z * cw;
    const warp = fbm2(v * 0.004, u * 0.002) * 2.4 + fbm2(v * 0.013, 3.3) * 0.5;
    const ph = u / wl + warp;
    const f = ph - Math.floor(ph);
    const crest = 0.55 + 0.45 * fbm2(v * 0.006 + Math.floor(ph) * 3.7, 1.1);
    let y = prof(f) * 13 * crest * amp;
    const ph2 = u / (wl * 0.37) + warp * 1.7 + fbm2(v * 0.02, 7.7);
    const f2 = ph2 - Math.floor(ph2);
    y += prof(f2) * 2.2 * amp * (0.5 + 0.5 * noise2(x * 0.01, z * 0.01));
    y += fbm2(x * 0.0025, z * 0.0025) * 22 * amp;
    return y;
  };
  return { hf: centred(raw, o, 14, 36), kind: "dunes", extent: [-2600, -2600, 2600, 2600], detail: [-520, -520, 520, 360], step: 3.2 };
}
// Mesopotamia: a dead-flat alluvial plain, old irrigation bunds, low tells, the river in its banks
export function plain(o = {}) {
  const river = o.river;
  const rz = river && typeof river === "object" ? (river.z ?? -120) : (o.riverZ ?? -120);
  const rw = river && typeof river === "object" ? (river.width ?? 200) : 200;
  const straight = !!(o.canal || (river && river.straight));
  const meander = (x) => (straight ? rz : rz + 90 * Math.sin(x * 0.0021 + 0.7) + 40 * Math.sin(x * 0.0057 + 2.1));
  const loop = o.loop ? { x: o.loop.x ?? 0, z: o.loop.z ?? rz, r: o.loop.r ?? 420 } : null;
  const W = -3.2;
  const riverDist = (x, z) => {
    if (!river) return 1e9;
    let d = Math.abs(z - meander(x)) - rw / 2;
    if (loop) {
      // the river swings round the town in a tight bend (Kut)
      const dl = Math.abs(Math.hypot(x - loop.x, (z - loop.z) * 1.15) - loop.r) - rw / 2;
      const inBend = smoothstep(loop.r * 1.8, loop.r * 1.2, Math.abs(x - loop.x));
      d = lerp(d, dl, inBend);
    }
    return d;
  };
  const hf = (x, z) => {
    let y = fbm2(x * 0.004, z * 0.004) * 0.9 + fbm2(x * 0.04, z * 0.04) * 0.15;
    // bunds: low straight banks of old canals
    const b = Math.abs(((x * 0.8 + z * 0.6) / 70) % 1 - 0.5);
    y += smoothstep(0.47, 0.5, b) * 0.6 * smoothstep(-0.2, 0.3, noise2(x * 0.004, z * 0.004));
    // tells
    for (const [tx, tz, tr, th] of o.tells || [[-620, -540, 70, 9], [540, -780, 110, 14], [980, 240, 60, 7]]) y += th * Math.pow(Math.max(0, 1 - Math.hypot(x - tx, z - tz) / tr), 1.6);
    if (river) {
      const d = riverDist(x, z);
      if (d < 40) {
        // banks 3-4 m high, a muddy shelf, then deep water
        const bank = smoothstep(-6, 12, d);
        y = lerp(W - 2.5 + clamp(d + 20, 0, 20) * 0.08, y, bank);
        y += 0.9 * bump((d - 10) / 7); // levee
      }
    }
    return pad(x, z, y, 0, o.clearing ?? 20, (o.clearing ?? 20) * 2.5);
  };
  return { hf, W, riverDist, meander, loop, kind: "plain", extent: [-3000, -3000, 3000, 3000], detail: [-600, -700, 600, 360], step: 4 };
}
// Hejaz: a black lava field (harrat) with cinder cones and flow ridges
export function lava(o = {}) {
  const cones = o.cones || [[-420, -700, 180, 70], [380, -950, 240, 95], [900, -380, 150, 55], [-1100, -250, 200, 60]];
  const raw = (x, z) => {
    let y = fbm2(x * 0.003, z * 0.003) * 8 + ridged(x * 0.012, z * 0.012, 3) * 2.6 + fbm2(x * 0.06, z * 0.06) * 0.5;
    for (const [cx, cz, r, h] of cones) {
      const d = Math.hypot(x - cx, z - cz) / r;
      if (d < 1.4) { const cone = h * Math.max(0, 1 - d) ** 1.1 - h * 0.35 * Math.max(0, 1 - d / 0.3) ** 2; y = Math.max(y, cone + y * 0.3); }
    }
    return y;
  };
  return { hf: centred(raw, o, 16, 45), kind: "lava", extent: [-2800, -2800, 2800, 2800], detail: [-520, -560, 520, 360], step: 3.5 };
}
// A winding wadi / granite gorge (Wadi Itm): sandy floor, steep blocky walls, a plateau above
export function wadi(o = {}) {
  const depth = o.depth ?? 120, floor = o.width ?? 60;
  const path = o.path || [[-40, 900], [10, 400], [-30, 0], [40, -400], [0, -900], [80, -1600], [30, -2600]];
  const hf = (x, z) => {
    const q = polyDist(path, x, z);
    const d = Math.max(0, q.d - floor / 2 + fbm2(x * 0.01, z * 0.01) * 12);
    // granite: joint-bounded blocks give near-vertical faces and flat shelves
    const bx = Math.floor(x / 23 + noise2(z * 0.02, 1.3) * 0.6), bz = Math.floor(z / 31 + noise2(x * 0.02, 2.7) * 0.6);
    const blockH = (noise2(bx * 1.7, bz * 1.3) * 0.5 + 0.5);
    const walls = depth * (1 - Math.exp(-Math.pow(d / 55, 1.8)));
    const tiers = 18, qq = walls / tiers, fr = qq - Math.floor(qq);
    let y = walls + (smoothstep(0.55, 0.8, fr) - fr) * tiers * 0.7 * smoothstep(3, 30, d);
    y += blockH * 16 * smoothstep(8, 40, d) * (1 - smoothstep(200, 400, d));
    y += ridged(x * 0.03, z * 0.03, 2) * 5 * smoothstep(6, 30, d);
    y += fbm2(x * 0.004, z * 0.004) * 40 * smoothstep(60, 300, d);
    // floor: sand, a braided dry channel
    y += fbm2(x * 0.03, z * 0.03) * 0.6 - 0.9 * bump(q.d / (floor * 0.14));
    return y;
  };
  return { hf, path, kind: "wadi", extent: [-2400, -2800, 2400, 2800], detail: [-320, -640, 320, 420], step: 2.6 };
}
// Palestine: rounded limestone hills, terraced slopes, stony ground
export function hills(o = {}) {
  const amp = o.amp ?? 1;
  const raw = (x, z) => {
    let y = (fbm2(x * 0.0028, z * 0.0028) * 110 + ridged(x * 0.0015 + 5, z * 0.0015, 3) * 60 + fbm2(x * 0.009 + 3, z * 0.009) * 22) * amp;
    y += fbm2(x * 0.02, z * 0.02) * 2.2;
    if (o.terraces !== false) { const st = 3.4, q = y / st, f = q - Math.floor(q); y += (smoothstep(0.72, 0.95, f) - f) * st * 0.8 * smoothstep(-0.2, 0.3, noise2(x * 0.004, z * 0.004)); }
    y += Math.max(0, ridged(x * 0.03, z * 0.03, 2) - 0.6) * 3;
    return y;
  };
  return { hf: centred(raw, o, 16, 40), kind: "hills", extent: [-2600, -2600, 2600, 2600], detail: [-480, -520, 480, 360], step: 3.2 };
}

// Dry-stone terrace walls along the contours of a height function (Palestine, olive terraces):
// contour lines are traced on a grid and walls laid as overlapping stone courses along them.
export function terraceWalls(heightAt, area, o = {}) {
  const r = rng(o.seed ?? 51);
  const step = o.step ?? 3.4, cell = o.cell ?? 1.6;
  const [x0, z0, x1, z1] = area;
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
  const lev = new Int32Array((nx + 1) * (nz + 1)), hh = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const y = heightAt(x0 + i * cell, z0 + j * cell); hh[j * (nx + 1) + i] = y; lev[j * (nx + 1) + i] = Math.floor(y / step); }
  const pts = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i;
    const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
    if (o.inside && !o.inside(x, z)) continue;
    const a = lev[k], b = lev[k + 1], c = lev[k + nx + 1];
    if (a === b && a === c) continue;
    const gx = (hh[k + 1] - hh[k]) / cell, gz = (hh[k + nx + 1] - hh[k]) / cell;
    const g = Math.hypot(gx, gz);
    if (g < 0.1 || g > 1.3) continue;
    if (noise2(x * 0.02, z * 0.02) < -0.35) continue;   // some terraces are broken or abandoned
    const ang = Math.atan2(gx, gz) + Math.PI / 2;
    const lvl = (Math.max(a, b, c)) * step;
    pts.push({ x, y: Math.min(lvl, heightAt(x, z) + 0.35), z, a: ang, r: r() });
  }
  const geo = cached("des-wallblock", () => { const g = new THREE.BoxGeometry(2.1, 0.9, 0.6, 2, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.94); p.setZ(i, p.getZ(i) * 0.75); } } g.computeVertexNormals(); return g; });
  const inst = new THREE.InstancedMesh(geo, rockMat("des-wall", { patScale: 3.2, pattern: "stone", lineW: 0.8 }), pts.length);
  const o3 = new THREE.Object3D(), c = new THREE.Color();
  pts.forEach((p, i) => { o3.position.set(p.x, p.y - 0.3, p.z); o3.rotation.set((p.r - 0.5) * 0.06, p.a, (p.r - 0.5) * 0.05); o3.scale.set(1 + p.r * 0.2, 0.7 + p.r * 0.4, 1); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); const k = 0.75 + p.r * 0.3; c.setRGB(0.2 * k, 0.185 * k, 0.15 * k); inst.setColorAt(i, c); });
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

// ---------------------------------------------------------------- paints
const D = {
  sand: col(0xc4ab82), sand2: col(0xae946c), sandSh: col(0x9c8462),
  dun: col(0xa89470), dun2: col(0x8c7a5a), mud: col(0x6a5a44), crop: col(0x6e6a44),
  lava: col(0x2e2c2c), lava2: col(0x3e3a38), ash: col(0x7a6e5c), grit: col(0x958670),
  granite: col(0x7a5846), granite2: col(0x5e4436), wsand: col(0xbe9e76),
  lime: col(0xa8a292), lime2: col(0x8a8676), terra: col(0x7a5e46), scrubG: col(0x5a5e44),
};
export function desertPaint(T, o = {}) {
  const k = T.kind;
  return (x, y, z, nx, ny, nz) => {
    const n1 = fbm2(x * 0.02, z * 0.02), n2 = fbm2(x * 0.09 + 3, z * 0.09);
    const steep = 1 - ny;
    if (k === "dunes") {
      let c = mix3(D.sand, D.sand2, clamp(0.5 + n1 * 0.8));
      c = mix3(c, D.sandSh, smoothstep(0.35, 0.6, steep) * 0.5);
      return c;
    }
    if (k === "plain") {
      let c = mix3(D.dun, D.dun2, clamp(0.5 + n1));
      if (T.riverDist) { const d = T.riverDist(x, z); c = mix3(D.mud, c, smoothstep(0, 45, d)); c = mix3(c, D.crop, (1 - smoothstep(20, 260, d)) * smoothstep(0.1, 0.4, n2 + 0.2) * 0.6); }
      return c;
    }
    if (k === "lava") {
      // pale grit and gravel between the boulders, darker flows and cone flanks
      let c = mix3(D.ash, D.grit, clamp(0.5 + n2 * 1.2));
      c = mix3(c, mix3(D.lava, D.lava2, clamp(0.5 + n1)), clamp(smoothstep(-0.1, 0.35, n1) * 0.7 + smoothstep(0.1, 0.4, steep) * 0.8));
      return c;
    }
    if (k === "wadi") {
      const q = T.path ? polyDist(T.path, x, z).d : 100;
      let c = mix3(D.granite, D.granite2, clamp(0.5 + n2 + (y * 0.04 % 1) * 0.2));
      c = mix3(D.wsand, c, smoothstep(0, 22, q - (o.width ?? 60) / 2) * (0.5 + 0.5 * smoothstep(0.15, 0.45, steep)));
      return c;
    }
    // hills
    let c = mix3(D.terra, D.scrubG, clamp(0.4 + n1));
    c = mix3(c, mix3(D.lime, D.lime2, clamp(0.5 + n2)), smoothstep(0.3, 0.55, steep + n2 * 0.2));
    return c;
  };
}

// ---------------------------------------------------------------- structures
// Taq Kasra, the great iwan of Ctesiphon: the parabolic brick vault and the surviving south wing of
// the facade with its tiers of blind arcades. Front toward +Z, the vault runs back to -Z.
export function taqKasra(o = {}) {
  const g = new THREE.Group();
  const brick = M("des-taq", { color: 0xae9470, roughness: 0.95, pattern: "bricks", patScale: 0.55, grime: 0.8, paint: 0.3, lineW: 1.1 });
  const dark = M("des-taqdark", { color: 0x3a3026, roughness: 1 });
  const S = 25.5, Hh = 35, T0 = 6.5, T1 = 3.6, Dp = 43;
  const arch = (u) => Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 2)), 0.85);     // parabolic-ish profile
  // the vault: rings of an arched section extruded back
  const ring = new THREE.Shape();
  const n = 28;
  ring.moveTo(-S / 2 - T0, 0);
  for (let i = 0; i <= n; i++) { const u = i / n; const w = S + 2 * lerp(T0, T1, Math.sin(Math.PI * u)); ring.lineTo(-w / 2 + w * u, (Hh + T1) * arch(u) + 0.01); }
  ring.lineTo(S / 2 + T0, 0);
  for (let i = n; i >= 0; i--) { const u = i / n; ring.lineTo(-S / 2 + S * u, Hh * arch(u)); }
  const vg = new THREE.ExtrudeGeometry(ring, { depth: Dp, bevelEnabled: false, curveSegments: 2 });
  vg.translate(0, 0, -Dp);
  g.add(mesh(vg, brick));
  // the south wing of the facade (to +X), 4 tiers of blind arcades
  const Wd = 44, Fh = 32, Ft = 7;
  const fx0 = S / 2 + T0 - 1;
  g.add(mesh(new THREE.BoxGeometry(Wd, Fh, Ft), brick, [fx0 + Wd / 2, Fh / 2, -Ft / 2 + 1.2]));
  // a broken stump of the fallen north wing
  g.add(mesh(new THREE.BoxGeometry(9, 11, Ft), brick, [-fx0 - 4.5, 5.5, -Ft / 2 + 1.2]));
  const tiers = [[0.6, 11.5, 8, 5.2], [12.6, 7, 11, 3.6], [20.3, 5.4, 13, 2.8], [26.4, 4.4, 16, 2.2]];
  const niches = [], pil = [];
  for (const [y0, h, cols, w] of tiers) {
    const pitch = (Wd - 2) / cols;
    for (let c = 0; c < cols; c++) {
      const cx = fx0 + 1 + pitch * (c + 0.5);
      const nsh = new THREE.Shape();
      nsh.moveTo(-w / 2, 0); nsh.lineTo(w / 2, 0); nsh.lineTo(w / 2, h - w / 2); nsh.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); nsh.lineTo(-w / 2, 0);
      const ng = new THREE.ExtrudeGeometry(nsh, { depth: 0.9, bevelEnabled: false, curveSegments: 6 });
      ng.translate(cx, y0, 1.2 - 0.6);
      niches.push(ng);
      const pg = new THREE.BoxGeometry(0.9, h + 0.6, 0.8); pg.translate(cx - pitch / 2, y0 + (h + 0.6) / 2, 1.6); pil.push(pg);
    }
    const cg = new THREE.BoxGeometry(Wd, 0.7, 1.4); cg.translate(fx0 + Wd / 2, y0 + h + 0.35, 1.5); pil.push(cg);
  }
  g.add(mesh(mergeGeos(niches), dark));
  g.add(mesh(mergeGeos(pil), brick));
  // rubble mounds at the foot
  const r = rng(o.seed ?? 3);
  const rub = [];
  for (let i = 0; i < 60; i++) rub.push({ x: (r() - 0.5) * 90, y: 0, z: (r() - 0.3) * 60 - 20, r: r(), ny: 1 });
  g.add(instances(rub, [rockGeometry(11, 0), rockGeometry(12, 0)], rockMat("des-rubble", { color: 0xa08868 }), { scale: (p) => 1 + p.r * 3 }));
  return g;
}
// Mud-brick domed shrine with a small minaret (Salman Pak)
export function tomb(o = {}) {
  const g = new THREE.Group();
  const mud = M("des-mud", { color: 0xa48e6c, roughness: 0.95, pattern: "plaster", patScale: 1.2, grime: 0.6 });
  const dome = M("des-dome", { color: 0x8c7c64, roughness: 0.8, pattern: "tiles", patScale: 1.6 });
  g.add(mesh(new THREE.BoxGeometry(16, 7, 16), mud, [0, 3.5, 0]));
  g.add(mesh(new THREE.CylinderGeometry(6.6, 6.6, 3.2, 8), mud, [0, 8.6, 0]));
  const dg = new THREE.SphereGeometry(6.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 1.25, 1);
  g.add(mesh(dg, dome, [0, 10.2, 0]));
  g.add(mesh(new THREE.ConeGeometry(0.4, 2.2, 8), M("des-finial", { color: 0x8a7040, metalness: 0.6, roughness: 0.4 }), [0, 19, 0]));
  const mn = minaret(18, mud);
  mn.position.set(9.5, 0, -6);
  g.add(mn);
  // courtyard wall
  g.add(mesh(new THREE.BoxGeometry(34, 3, 0.8), mud, [0, 1.5, 17]));
  g.add(mesh(new THREE.BoxGeometry(0.8, 3, 34), mud, [-17, 1.5, 0]));
  g.add(mesh(new THREE.BoxGeometry(0.8, 3, 34), mud, [17, 1.5, 0]));
  return g;
}
// A mud-brick minaret: tapering shaft, a balcony, a small cap
export function minaret(h = 22, matl) {
  const g = new THREE.Group();
  const m = matl || M("des-mud", { color: 0xa48e6c, roughness: 0.95, pattern: "plaster", patScale: 1.2, grime: 0.6 });
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.6, h, 12), m, [0, h / 2, 0]));
  g.add(mesh(new THREE.CylinderGeometry(1.9, 1.3, 0.9, 12), m, [0, h * 0.8, 0]));
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.1, h * 0.14, 12), m, [0, h + h * 0.07, 0]));
  const cap = new THREE.SphereGeometry(1.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 1.4, 1);
  g.add(mesh(cap, m, [0, h + h * 0.14, 0]));
  g.add(mesh(new THREE.BoxGeometry(0.5, 1.0, 0.1), M("des-dark", { color: 0x1a1612 }), [0, h * 0.62, 1.35]));
  return g;
}
// Flat-roofed mud-brick town (Kut): courtyard houses, a minaret, parapets, palm-trunk beams
export function mudTown(o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 21);
  const n = o.n ?? 40;
  const mud = [M("des-mudA", { color: 0xa8926e, roughness: 0.95, pattern: "plaster", patScale: 1, grime: 0.7, paint: 0.3 }), M("des-mudB", { color: 0x947e5c, roughness: 0.95, pattern: "plaster", patScale: 1, grime: 0.7, paint: 0.3 })];
  const dark = M("des-dark", { color: 0x1a1612, roughness: 1 });
  const lit = glowMaterial(0xffb060, 2.4);
  const houses = [[], []], doors = [], lamps = [], beams = [];
  const spread = o.spread ?? 150;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread;
    const x = (o.x ?? 0) + Math.cos(a) * d, z = (o.z ?? 0) + Math.sin(a) * d * 0.7;
    const w = 8 + r() * 10, dd = 8 + r() * 10, h = 3.2 + (r() < 0.35 ? 3.2 : 0) + r() * 0.6;
    const y = o.heightAt ? o.heightAt(x, z) : 0;
    const rot = (r() - 0.5) * 0.3;
    const gb = new THREE.BoxGeometry(w, h, dd); gb.rotateY(rot); gb.translate(x, y + h / 2, z); houses[i % 2].push(gb);
    // parapet
    const pp = new THREE.BoxGeometry(w + 0.3, 0.6, dd + 0.3); pp.rotateY(rot); pp.translate(x, y + h + 0.3, z); houses[i % 2].push(pp);
    // door and small windows on the +Z face
    const df = new THREE.PlaneGeometry(1.1, 2.0); df.translate(0, 1.0, dd / 2 + 0.02); df.rotateY(rot); df.translate(x, y, z); doors.push(df);
    for (let k = 0; k < 2; k++) {
      const wf = new THREE.PlaneGeometry(0.6, 0.8); wf.translate((k - 0.5) * w * 0.5, h - 1.3, dd / 2 + 0.02); wf.rotateY(rot); wf.translate(x, y, z);
      (o.night && r() < 0.3 ? lamps : doors).push(wf);
    }
    // protruding roof beams
    for (let k = 0; k < 4; k++) { const bg = new THREE.CylinderGeometry(0.09, 0.09, 0.9, 5); bg.rotateX(Math.PI / 2); bg.translate(-w / 2 + (k + 0.5) * w / 4, h - 0.5, dd / 2 + 0.3); bg.rotateY(rot); bg.translate(x, y, z); beams.push(bg); }
  }
  houses.forEach((list, i) => { const m = new THREE.Mesh(mergeGeos(list), mud[i]); m.castShadow = m.receiveShadow = true; g.add(m); });
  g.add(new THREE.Mesh(mergeGeos(doors), dark));
  if (lamps.length) { const lm = new THREE.Mesh(mergeGeos(lamps), lit); g.add(lm); }
  g.add(new THREE.Mesh(mergeGeos(beams), M("des-beam", { color: 0x4a3a2a })));
  if (o.minaret !== false) { const mn = minaret(24); mn.position.set((o.x ?? 0) + 12, o.heightAt ? o.heightAt((o.x ?? 0) + 12, (o.z ?? 0) - 10) : 0, (o.z ?? 0) - 10); g.add(mn); }
  return g;
}
// Hejaz railway: rails and sleepers on a low embankment, telegraph poles and wire alongside.
// path [[x, z], ...] (straight by default along Z at x = o.x)
export function railway(o = {}) {
  const g = new THREE.Group();
  const path = o.path || [[o.x ?? 0, 1400], [o.x ?? 0, -1400]];
  const hAt = o.heightAt || (() => 0);
  const railM = M("des-rail", { color: 0x3a3634, metalness: 0.6, roughness: 0.4, lineW: 0.8 });
  const sleeperM = M("des-sleeper", { color: 0x3e3226, roughness: 0.9, pattern: "planks", patScale: 5 });
  const ballastM = M("des-ballast", { color: 0x5a524a, roughness: 1, pattern: "plaster", patScale: 3, hatch: 1.3 });
  const poleM = M("des-pole", { color: 0x4a3c2e, roughness: 0.9 });
  const sl = [], rails = [], bal = [], poles = [], wires = [];
  const gauge = 1.05;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, ang = Math.atan2(dx, dz);
    const segs = Math.ceil(len / 8);
    for (let k = 0; k < segs; k++) {
      const u0 = (k * 8) / len, u1 = Math.min(1, ((k + 1) * 8) / len);
      const x0 = ax + (bx - ax) * u0, z0 = az + (bz - az) * u0, x1 = ax + (bx - ax) * u1, z1 = az + (bz - az) * u1;
      const y0 = Math.max(hAt(x0, z0), hAt(x0 + dz * 3, z0 - dx * 3) - 0.5, hAt(x0 - dz * 3, z0 + dx * 3) - 0.5) + 0.7, y1 = Math.max(hAt(x1, z1), hAt(x1 + dz * 3, z1 - dx * 3) - 0.5, hAt(x1 - dz * 3, z1 + dx * 3) - 0.5) + 0.7;
      const sl8 = Math.hypot(x1 - x0, z1 - z0);
      // embankment: a trapezoid prism
      const eb = new THREE.CylinderGeometry(2.2, 3.8, 1.4, 4, 1); eb.rotateY(Math.PI / 4); eb.scale(1, 1, sl8 / (3.8 * Math.SQRT2)); eb.rotateY(ang); eb.translate((x0 + x1) / 2, (y0 + y1) / 2 - 0.75, (z0 + z1) / 2);
      bal.push(eb);
      for (const s of [-1, 1]) { const rg = new THREE.BoxGeometry(0.07, 0.12, sl8 + 0.02); rg.rotateX(Math.atan2(y0 - y1, sl8)); rg.rotateY(ang); rg.translate((x0 + x1) / 2 + dz * s * gauge / 2, (y0 + y1) / 2 + 0.08, (z0 + z1) / 2 - dx * s * gauge / 2); rails.push(rg); }
      for (let q = 0; q < 12; q++) { const u = (q + 0.5) / 12; sl.push({ x: lerp(x0, x1, u), y: lerp(y0, y1, u) - 0.04, z: lerp(z0, z1, u), rot: ang }); }
    }
    // telegraph poles every 50 m, 6 m to the side
    for (let d = 0; d < len; d += 50) {
      const x = ax + dx * d + dz * 6, z = az + dz * d - dx * 6, y = hAt(x, z);
      const pg = new THREE.CylinderGeometry(0.1, 0.13, 6.5, 6); pg.translate(x, y + 3.2, z); poles.push(pg);
      const cg = new THREE.BoxGeometry(1.2, 0.1, 0.1); cg.rotateY(ang + Math.PI / 2); cg.translate(x, y + 6.1, z); poles.push(cg);
      if (d + 50 < len) {
        const x2 = x + dx * 50, z2 = z + dz * 50, y2 = hAt(x2, z2);
        for (const s of [-0.45, 0.45]) { const pts = []; for (let k = 0; k <= 6; k++) { const u = k / 6; pts.push(new THREE.Vector3(lerp(x, x2, u) + dz * s, lerp(y, y2, u) + 6.1 - Math.sin(u * Math.PI) * 0.5, lerp(z, z2, u) - dx * s)); } const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.01, 3); wires.push(tg); }
      }
    }
  }
  const sleeperG = new THREE.BoxGeometry(2.0, 0.12, 0.22);
  const si = new THREE.InstancedMesh(sleeperG, sleeperM, sl.length);
  const o3 = new THREE.Object3D();
  sl.forEach((p, i) => { o3.position.set(p.x, p.y, p.z); o3.rotation.set(0, p.rot + Math.PI / 2, 0); o3.updateMatrix(); si.setMatrixAt(i, o3.matrix); });
  si.receiveShadow = si.castShadow = true;
  g.add(si);
  const rm = new THREE.Mesh(mergeGeos(rails), railM); rm.castShadow = true; g.add(rm);
  const bm = new THREE.Mesh(mergeGeos(bal), ballastM); bm.receiveShadow = bm.castShadow = true; g.add(bm);
  const pm = new THREE.Mesh(mergeGeos(poles), poleM); pm.castShadow = true; g.add(pm);
  if (wires.length) g.add(new THREE.Mesh(mergeGeos(wires), M("des-wire", { color: 0x222222, lineW: 0.5 })));
  g.userData.railY = (x, z) => hAt(x, z) + 0.78;
  return g;
}
// Hejaz railway station / blockhouse of dressed black basalt: two storeys, flat roof, loopholes
export function station(o = {}) {
  const g = new THREE.Group();
  const st = M("des-basalt", { color: o.color ?? 0x5a544c, roughness: 0.9, pattern: "stone", patScale: 1.3, grime: 0.5, lineW: 1.1 });
  const trim = M("des-trim", { color: 0x8a8272, roughness: 0.9 });
  const dark = M("des-dark", { color: 0x1a1612, roughness: 1 });
  g.add(mesh(new THREE.BoxGeometry(16, 7.6, 8), st, [0, 3.8, 0]));
  g.add(mesh(new THREE.BoxGeometry(16.6, 0.5, 8.6), trim, [0, 7.8, 0]));
  g.add(mesh(new THREE.BoxGeometry(16.2, 0.9, 8.2), st, [0, 8.4, 0]));
  for (let i = 0; i < 5; i++) for (const y of [1.6, 5.3]) {
    const x = -6.4 + i * 3.2;
    g.add(mesh(new THREE.PlaneGeometry(1.1, y < 3 ? 2.1 : 1.5), i === 2 && y < 3 ? dark : dark, [x, y, 4.02]));
    g.add(mesh(new THREE.BoxGeometry(1.5, 0.25, 0.3), trim, [x, y + (y < 3 ? 1.2 : 0.9), 4.1]));
  }
  // a water tank on a stone tower beside the line
  g.add(mesh(new THREE.BoxGeometry(4, 7, 4), st, [12, 3.5, -2]));
  g.add(mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.2, 16), M("des-tank", { color: 0x4a4a48, metalness: 0.5, roughness: 0.5 }), [12, 8.6, -2]));
  return g;
}
// Stone well-heads with troughs and a wooden frame (Beersheba)
export function wells(list, heightAt) {
  const g = new THREE.Group();
  const st = M("des-wellstone", { color: 0x9a907c, roughness: 0.95, pattern: "stone", patScale: 2.2, lineW: 1 });
  const wood = M("des-wellwood", { color: 0x4a3a2a, roughness: 0.9 });
  for (const [x, z, rot] of list) {
    const y = heightAt(x, z);
    const w = new THREE.Group();
    w.add(mesh(lathe([[1.5, 0], [1.5, 0.9], [1.1, 0.9], [1.1, 0.2]], 18), st));
    w.add(mesh(new THREE.CircleGeometry(1.1, 18), M("des-dark", { color: 0x1a1612 }), [0, 0.3, 0], [-90, 0, 0]));
    for (const s of [-1, 1]) w.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6), wood, [s * 1.2, 1.3, 0]));
    w.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), wood, [0, 2.5, 0], [0, 0, 90]));
    w.add(mesh(new THREE.BoxGeometry(4.2, 0.6, 0.9), st, [0, 0.3, 2.4]));
    w.position.set(x, y - 0.05, z); w.rotation.y = (rot ?? 0) * DEG;
    g.add(w);
  }
  return g;
}
