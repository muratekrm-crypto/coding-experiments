// The war at sea: open sea and straits, warships, liners, boats.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached, ellipsoid, merge, tube } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh, place, textTexture } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import { lightRig, finish } from "./rig.js";
import { rng, clamp, lerp, ease, smoothstep, DEG, noise1, catmull } from "./util.js";
import { pathAt, movable } from "./vehicles.js";

// ---------------------------------------------------------------- sea (with optional straits)
SETS.sea = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const rig = lightRig(group, s, { shadowSpan: 200 });
  const w = sea({ size: 4000, amp: s.amp ?? (s.weather === "storm" ? 1.6 : 0.7), chop: s.chop ?? 1, deep: night ? 0x060c14 : 0x142230, shallow: night ? 0x1a2838 : 0x3a5064, sky: night ? 0x1a2436 : s.time === "dusk" ? 0x8a6a5a : 0x8a9aa8, sunDir: rig.sun.position.clone().normalize().toArray(), sunColor: night ? 0xaec4ff : 0xffe6c0, fogColor: rig.fogColor ? new THREE.Color(...rig.fogColor) : 0x2a3038, fogDensity: s.fogDensity ?? 0.0018 });
  w.mesh.layers.set(1);
  group.add(w.mesh);
  if (s.coast) {
    // hills on both sides (the Dardanelles narrows) or one side
    const sides = s.coast === "both" ? [-1, 1] : [s.coast === "left" ? -1 : 1];
    for (const sx of sides) {
      const hf = (x, z) => { const d = sx * x - (s.width ?? 700) / 2; return d < 0 ? -8 : Math.min(120, d * 0.35) * (0.6 + 0.4 * Math.sin(z * 0.004 + sx)) + (Math.sin(x * 0.02) + Math.cos(z * 0.013)) * 6; };
      const t = terrain({ size: 3000, seg: 160, height: hf, color: 0x6a624a, pattern: "plaster", patScale: 0.2 });
      group.add(t.mesh);
      if (s.forts) for (let i = 0; i < 3; i++) { const fx2 = sx * ((s.width ?? 700) / 2 + 40), fz = -300 + i * 250; group.add(mesh(new THREE.BoxGeometry(40, 10, 30), M("fort", { color: 0x8a8068, pattern: "stone", patScale: 0.5 }), [fx2, hf(fx2, fz) + 4, fz])); }
    }
  }
  rig.fog.density = s.fogDensity ?? (night ? 0.0022 : 0.0014);
  return finish(group, rig, { waveAt: w.waveAt, update(t) { w.update(t); }, gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 1200 } });
};


// ---------------------------------------------------------------- ships
const SHIPS = {
  dreadnought: { L: 170, B: 26, free: 7.5, funnels: [[-8, 4.4, 17], [12, 4.4, 17]], turrets: [[62, 1], [45, 1.5], [-10, 1], [-45, 1.5], [-62, 1]], tripods: [22], bridge: [26, 16, 12], color: 0x7c8084 },
  battlecruiser: { L: 186, B: 29, free: 7, funnels: [[10, 4.6, 16], [-18, 4.6, 16]], turrets: [[64, 1], [40, 1.3], [-30, 1], [-52, 1.5], [-68, 1]], tripods: [28], bridge: [30, 16, 12], color: 0x6f7378 },
  predreadnought: { L: 125, B: 22, free: 8.5, funnels: [[4, 3.4, 15], [-12, 3.4, 15]], turrets: [[42, 1], [-44, 1]], masts: [26, -30], bridge: [26, 14, 10], color: 0x6a6e70, casemates: true },
  cruiser: { L: 138, B: 13.5, free: 6, funnels: [[22, 2.4, 12], [8, 2.4, 12], [-6, 2.4, 12], [-20, 2.4, 12]], turrets: [[52, 0.6], [-52, 0.6]], masts: [34, -40], bridge: [36, 9, 7], color: 0x7a7e80, light: true },
  destroyer: { L: 80, B: 8, free: 4, funnels: [[6, 1.6, 7], [-8, 1.6, 7]], turrets: [[30, 0.4], [-30, 0.4]], masts: [16], bridge: [22, 6, 5], color: 0x5a5e60, light: true },
  liner: { L: 230, B: 27, free: 16, funnels: [[42, 5.5, 24], [14, 5.5, 24], [-14, 5.5, 24], [-42, 5.5, 24]], turrets: [], masts: [90, -90], bridge: [70, 14, 10], color: 0x141414, upper: 0xe6e2d8, funnelColor: 0x9a4a2a, liner: true },
  minelayer: { L: 40, B: 7.5, free: 3, funnels: [[-2, 1.4, 6]], turrets: [], masts: [10], bridge: [6, 5, 4], color: 0x5c6064, light: true },
  collier: { L: 120, B: 16, free: 7, funnels: [[-40, 2.6, 12]], turrets: [], masts: [30, -10], bridge: [-38, 10, 8], color: 0x3a3a3a },
  steamer: { L: 45, B: 8, free: 2.5, funnels: [[4, 1.2, 8]], turrets: [], masts: [], bridge: [8, 7, 4], color: 0x6a5a48, light: true, paddle: true },
};
function hullGeometry(L, B, free, draft = 4) {
  return cached(`hull${L}|${B}|${free}`, () => {
    const s = new THREE.Shape();
    const hl = L / 2, hb = B / 2;
    s.moveTo(hl, 0);
    s.bezierCurveTo(hl * 0.8, hb * 0.5, hl * 0.55, hb, hl * 0.35, hb);
    s.lineTo(-hl * 0.6, hb);
    s.bezierCurveTo(-hl * 0.85, hb, -hl, hb * 0.6, -hl, 0);
    s.bezierCurveTo(-hl, -hb * 0.6, -hl * 0.85, -hb, -hl * 0.6, -hb);
    s.lineTo(hl * 0.35, -hb);
    s.bezierCurveTo(hl * 0.55, -hb, hl * 0.8, -hb * 0.5, hl, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: free + draft, bevelEnabled: false, curveSegments: 12 });
    g.rotateX(-Math.PI / 2);          // extrude along +Y
    g.translate(0, -draft, 0);
    // sheer: raise the bow a little
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.y > 0) v.y += Math.pow(Math.max(0, v.x / hl), 2) * free * 0.35; pos.setXYZ(i, v.x, v.y, v.z); }
    g.rotateY(-Math.PI / 2);          // length along +Z (bow toward +Z)
    g.computeVertexNormals();
    return g;
  });
}
export function ship(o = {}) {
  const T = SHIPS[o.kind] || SHIPS.dreadnought;
  const s = o.scale ?? 1;
  const g = new THREE.Group();
  const col = o.color ?? T.color;
  const hullM = M("hull" + col, { color: col, roughness: 0.6, grime: 0 });
  const upM = M("ship_up" + (T.upper ?? col), { color: T.upper ?? col, roughness: 0.6 });
  const deckM = M("deck", { color: 0x8a7a60, roughness: 0.8, pattern: "planks", patScale: 0.8 });
  const darkM = M("shipdark", { color: 0x2a2c2e, roughness: 0.5 });
  const L = T.L, B = T.B, free = T.free;
  g.add(mesh(hullGeometry(L, B, free), hullM));
  g.add(mesh(new THREE.BoxGeometry(B * 0.92, 0.3, L * 0.9), deckM, [0, free + 0.1, -L * 0.03]));
  // boot-top stripe
  g.add(mesh(new THREE.BoxGeometry(B + 0.1, 0.8, L * 0.86), darkM, [0, 0.2, -L * 0.02]));
  // superstructure
  const [bz, bh, bw] = T.bridge;
  g.add(mesh(new THREE.BoxGeometry(bw, bh * 0.6, bw * 0.9), upM, [0, free + bh * 0.3, bz]));
  g.add(mesh(new THREE.BoxGeometry(bw * 0.8, bh * 0.25, bw * 0.6), upM, [0, free + bh * 0.72, bz]));
  if (T.liner) {
    for (let k = 0; k < 4; k++) g.add(mesh(new THREE.BoxGeometry(B * 0.86, 3, L * (0.62 - k * 0.1)), upM, [0, free + 1.5 + k * 3, -L * 0.02]));
    // rows of portholes / lit windows
    const winM = o.night ? glowMaterial(0xffc27a, 2.4) : M("porth", { color: 0x2a2a2e });
    for (let k = 0; k < 60; k++) for (const sx of [-1, 1]) g.add(mesh(new THREE.CircleGeometry(0.35, 8), winM, [sx * (B / 2 + 0.02), free - 2.5, -L * 0.4 + k * (L * 0.8) / 60], [0, sx * 90, 0]));
  }
  // funnels
  for (const [fz, fr, fh] of T.funnels) {
    const f = mesh(new THREE.CylinderGeometry(fr, fr * 1.05, fh, 16), M("funnel" + (T.funnelColor ?? col), { color: T.funnelColor ?? col, roughness: 0.55 }), [0, free + fh / 2 + 2, fz]);
    f.scale.z = 1.35;
    g.add(f);
    g.add(mesh(new THREE.CylinderGeometry(fr * 1.02, fr * 1.02, 1.2, 16), darkM, [0, free + fh + 2, fz], [0, 0, 0]));
  }
  // masts (tripod or pole)
  for (const mz of T.tripods || []) {
    for (const [dx, dz] of [[0, 0], [-2.2, -4], [2.2, -4]]) g.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 36, 8), upM, [dx * 0.5, free + 18, mz + dz * 0.5], [dz * -3, 0, dx * -3]));
    g.add(mesh(new THREE.BoxGeometry(6, 3, 6), upM, [0, free + 34, mz]));
  }
  for (const mz of T.masts || []) g.add(mesh(new THREE.CylinderGeometry(0.35, 0.55, 30, 8), upM, [0, free + 15, mz]));
  // turrets with twin guns
  const turrets = [];
  for (const [tz, lvl] of T.turrets) {
    const tg = new THREE.Group();
    const r = T.light ? 2.4 : 5.2;
    tg.add(mesh(new THREE.CylinderGeometry(r, r * 1.08, T.light ? 1.6 : 3.2, 18), hullM));
    const gl = T.light ? 6 : 16;
    for (const sx of T.light ? [0] : [-1.1, 1.1]) tg.add(mesh(new THREE.CylinderGeometry(T.light ? 0.18 : 0.42, T.light ? 0.22 : 0.52, gl, 10), darkM, [sx, 0.4, gl / 2 + r * 0.6], [90, 0, 0]));
    tg.position.set(0, free + lvl * (T.light ? 1.6 : 3.2) + 0.8, tz);
    if (tz < 0) tg.rotation.y = Math.PI;
    g.add(tg);
    turrets.push(tg);
  }
  if (T.casemates) for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 5, 8), darkM, [sx * (B / 2 + 1.8), free - 1.6, -20 + k * 10], [0, 0, 90]));
  if (T.paddle) for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.4, 18), hullM, [sx * (B / 2 + 1.2), free - 0.6, 2], [0, 0, 90]));
  g.scale.setScalar(s);
  g.userData.funnels = T.funnels.map(([fz, fr, fh]) => new THREE.Vector3(0, free + fh + 2.5, fz).multiplyScalar(s));
  g.userData.turrets = turrets;
  g.userData.length = L * s;
  return g;
}

PROPS.ship = (p, ctx) => {
  const s = ship({ kind: p.kind, scale: p.scale, color: p.color, night: p.night ?? ctx?.spec?.set?.time === "night" });
  const root = new THREE.Group();
  root.add(s);
  place(root, p, p.y ?? 0);
  const fires = p.fire || [];
  const sink = p.sink; // {t, d, list, trim}
  const flashes = [];
  for (const tg of s.userData.turrets) {
    const f = mesh(new THREE.SphereGeometry(4, 10, 8), glowMaterial(0xffc070, 14), [0, 1, 22]);
    f.visible = false; f.castShadow = false; tg.add(f); flashes.push(f);
  }
  const base = { y: p.y ?? 0 };
  const upd = movable(root, p);
  return {
    object: root, focus: [0, 12, 0], ship: s,
    update(t, ctx) {
      upd(t, ctx);
      const wav = ctx?.set?.waveAt;
      const x = root.position.x, z = root.position.z;
      const bob = wav ? wav(x, z, t) * 0.6 : Math.sin(t * 0.6) * 0.3;
      root.position.y = (p.path ? root.position.y : base.y) + bob;
      s.rotation.z = Math.sin(t * 0.5 + x * 0.01) * 0.015;
      s.rotation.x = Math.sin(t * 0.37 + z * 0.01) * 0.008;
      // guns
      let k = 0;
      for (const ft of fires) { const u = t - ft; if (u >= 0 && u < 0.5) k = Math.max(k, Math.exp(-u * 9)); }
      flashes.forEach((f, i) => { f.visible = k > 0.1 && (i % 2 === 0 || k > 0.5); f.scale.setScalar(0.5 + k * 1.5); });
      if (ctx && !this._reg) { this._reg = true; for (const ft of fires) ctx.flashes.push({ t: ft, d: 0.5, a: 0.18 }); }
      // sinking: list, trim, settle
      if (sink) {
        const u = clamp((t - sink.t) / (sink.d ?? 20));
        const e = ease.in(u);
        s.rotation.z += (sink.list ?? 0.5) * e;
        s.rotation.x += (sink.trim ?? -0.15) * e;
        s.position.y = -(sink.depth ?? 25) * e;
      }
    },
  };
};

PROPS.boat = (p) => {
  // ship's cutter / landing boat with oars
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(4, 0); s.quadraticCurveTo(2.5, 1.0, 0, 1.0); s.lineTo(-3.4, 0.9); s.lineTo(-3.4, -0.9); s.lineTo(0, -1.0); s.quadraticCurveTo(2.5, -1.0, 4, 0);
  const hull = new THREE.ExtrudeGeometry(s, { depth: 1.0, bevelEnabled: false });
  hull.rotateX(-Math.PI / 2); hull.translate(0, -0.3, 0); hull.rotateY(-Math.PI / 2);
  g.add(mesh(hull, M("boatwood", { color: p.color ?? 0x5a4a38, roughness: 0.7, pattern: "planks", patScale: 3 })));
  const oars = [];
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const o = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6), M("oar", { color: 0x8a7a5a }), [sx * 1.3, 0.6, 1.5 - i * 1.1], [0, 0, sx * 70]); g.add(o); oars.push(o); }
  const root = new THREE.Group(); root.add(g);
  place(root, p);
  const upd = movable(root, p);
  return { object: root, seatParent: g, focus: [0, 0.8, 0], update(t, ctx) { upd(t, ctx); const w = ctx?.set?.waveAt; if (w) root.position.y = w(root.position.x, root.position.z, t) + 0.1; g.rotation.z = Math.sin(t * 1.3) * 0.04; oars.forEach((o, i) => { o.rotation.x = Math.sin(t * 2.2) * 0.5; }); } };
};
