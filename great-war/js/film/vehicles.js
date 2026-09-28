// Ships, motor car, trains, tank, aircraft and airships.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, ellipsoid, merge, cached, tube } from "./figures.js";
import { PROPS, M, mesh, place, textTexture } from "./props.js";
import { clamp, lerp, ease, smoothstep, DEG, rng, noise1, catmull } from "./util.js";

// ---------------------------------------------------------------- path motion helper
// p.path: [[x,z],...] or [[x,y,z],...]; p.speed m/s; p.start time. Returns {x,y,z,heading}
export function pathAt(p, t) {
  const pts = p.path;
  if (!pts || pts.length < 2) return null;
  const P = pts.map((q) => (q.length === 2 ? [q[0], p.y ?? 0, q[1]] : q));
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  const len = cum[cum.length - 1];
  const t0 = p.start ?? 0;
  let d = Math.max(0, (t - t0) * (p.speed ?? 5));
  if (p.loop) d = d % len; else d = Math.min(d, len);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const k = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
  const a = P[i - 1], b = P[i];
  return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k), heading: Math.atan2(b[0] - a[0], b[2] - a[2]), moving: d < len };
}
function movable(obj, p, extra) {
  return (t, ctx) => {
    const q = pathAt(p, t);
    if (q) { obj.position.set(q.x, q.y, q.z); obj.rotation.y = q.heading + (p.headingOffset ?? 0); }
    extra && extra(t, ctx, q);
  };
}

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

// ---------------------------------------------------------------- 1911 Gräf & Stift double phaeton
PROPS.car = (p) => {
  const g = new THREE.Group();
  const body = M("carbody" + (p.color ?? 0x1c1f24), { color: p.color ?? 0x1c1f24, roughness: 0.3, metalness: 0.3 });
  const brass = M("carbrass", { color: 0xa0803a, roughness: 0.3, metalness: 0.8 });
  const leatherM = M("carseat", { color: 0x3a1a14, roughness: 0.6 });
  const tyre = M("tyre", { color: 0x1a1a1a, roughness: 0.8 });
  // chassis and body tub
  g.add(mesh(box(1.55, 0.55, 4.0, 0.08), body, [0, 0.95, -0.2]));
  g.add(mesh(box(1.1, 0.55, 1.5, 0.12), body, [0, 1.05, 2.05]));      // bonnet
  g.add(mesh(box(1.0, 0.6, 0.1, 0.02), brass, [0, 1.05, 2.82]));       // radiator
  g.add(mesh(box(1.4, 0.04, 0.06, 0.01), brass, [0, 1.55, 1.25], [0, 0, 0]));
  g.add(mesh(new THREE.PlaneGeometry(1.3, 0.55), M("windscreen", { color: 0x9aa4a8, roughness: 0.05, metalness: 0.5 }), [0, 1.62, 1.22], [-12, 0, 0]));
  // seats (front, rear) — rear seat raised
  g.add(mesh(box(1.4, 0.5, 0.55, 0.1), leatherM, [0, 1.25, 0.8]));
  g.add(mesh(box(1.45, 0.7, 0.6, 0.12), leatherM, [0, 1.35, -1.25]));
  g.add(mesh(box(1.5, 0.75, 0.25, 0.1), leatherM, [0, 1.75, -1.6]));
  // folded hood at the back
  g.add(mesh(box(1.6, 0.35, 0.5, 0.15), M("hood", { color: 0x121212, roughness: 0.7 }), [0, 1.95, -2.1]));
  // fenders and running boards
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.28, 0.06, 2.6, 0.02), body, [sx * 0.9, 0.6, 0]));
    for (const zz of [1.9, -1.55]) { const f = mesh(new THREE.TorusGeometry(0.5, 0.12, 6, 20, Math.PI), body, [sx * 0.9, 0.55, zz], [0, 90, 0]); f.scale.set(1, 1, 1.8); g.add(f); }
  }
  // spoked wheels
  const wheels = [];
  for (const [sx, zz] of [[-0.9, 1.9], [0.9, 1.9], [-0.9, -1.55], [0.9, -1.55]]) {
    const w = new THREE.Group();
    w.add(mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 26), tyre, [0, 0, 0], [0, 90, 0]));
    for (let i = 0; i < 12; i++) w.add(mesh(box(0.02, 0.8, 0.03), M("spoke", { color: 0x8a7a5a }), [0, 0, 0], [(i / 12) * 180, 0, 0]));
    w.position.set(sx, 0.5, zz);
    g.add(w); wheels.push(w);
  }
  // headlamps and small flags (the heir's standard on the mudguard)
  for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.2, 12), brass, [sx * 0.55, 1.35, 2.6], [90, 0, 0]));
  if (p.pennant) g.add(mesh(new THREE.PlaneGeometry(0.3, 0.2), inkMaterial({ color: 0xd8c050, side: THREE.DoubleSide }), [0.75, 1.75, 2.3]));
  const root = new THREE.Group(); root.add(g);
  place(root, p);
  const seatParent = g;
  let lastZ = null;
  const upd = movable(root, p);
  return {
    object: root, seatParent, focus: [0, 1.4, 0],
    seats: { driver: [-0.35, 0.75, 0.8], front: [0.35, 0.75, 0.8], rearL: [0.38, 0.85, -1.25], rearR: [-0.38, 0.85, -1.25] },
    update(t, ctx) {
      upd(t, ctx);
      const q = p.path ? pathAt(p, t) : null;
      const dist = q ? (t - (p.start ?? 0)) * (p.speed ?? 5) : 0;
      for (const w of wheels) w.rotation.x = dist / 0.5;
      g.position.y = q && q.moving ? Math.sin(t * 13) * 0.008 : 0;
    },
  };
};

// ---------------------------------------------------------------- trains
PROPS.carriage = (p) => {
  const g = new THREE.Group();
  const L = p.length ?? 20;
  const wood = M("carwood" + (p.color ?? 0x4a2a1a), { color: p.color ?? 0x4a2a1a, roughness: 0.4, pattern: "panels", patScale: 1.6 });
  const roof = M("carroof", { color: 0x2a2a2a, roughness: 0.7 });
  g.add(mesh(box(2.9, 2.6, L, 0.05), wood, [0, 2.4, 0]));
  const rg = new THREE.CylinderGeometry(2.2, 2.2, L, 20, 1, false, -0.7, 1.4); rg.rotateZ(Math.PI / 2); rg.rotateY(Math.PI / 2);
  g.add(mesh(rg, roof, [0, 2.1, 0]));
  const lit = p.lit ?? false;
  const winM = lit ? glowMaterial(0xffc27a, 2.2) : M("carwin", { color: 0x1a1e22, roughness: 0.1 });
  for (let i = 0; i < Math.floor(L / 1.7); i++) for (const sx of [-1, 1]) g.add(mesh(new THREE.PlaneGeometry(0.9, 0.9), winM, [sx * 1.46, 2.7, -L / 2 + 1.2 + i * 1.7], [0, sx * 90, 0]));
  for (const zz of [-L / 2 + 2.5, L / 2 - 2.5]) {
    g.add(mesh(box(2.2, 0.5, 2.8, 0.05), M("bogie", { color: 0x1a1a1a }), [0, 0.7, zz]));
    for (const dz of [-0.9, 0.9]) for (const sx of [-0.75, 0.75]) g.add(mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16), M("wheeliron", { color: 0x2a2a2a, metalness: 0.6 }), [sx, 0.46, zz + dz], [0, 0, 90]));
  }
  if (p.sign) {
    const tex = textTexture("carsign:" + p.sign, (c, W, H) => { c.fillStyle = "#3a2a1a"; c.fillRect(0, 0, W, H); c.fillStyle = "#d8c080"; c.font = "600 54px 'IM Fell English', Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.sign, W / 2, H / 2 + 4); }, 1024, 96);
    for (const sx of [-1, 1]) g.add(mesh(new THREE.PlaneGeometry(8, 0.75), inkMaterial({ color: 0xffffff, map: tex, roughness: 0.5 }), [sx * 1.47, 3.45, 0], [0, sx * 90, 0]));
  }
  const root = new THREE.Group(); root.add(g);
  place(root, p);
  return { object: root, focus: [0, 2.4, 0], update: movable(root, p) };
};

PROPS.locomotive = (p) => {
  const g = new THREE.Group();
  const iron = M("loco", { color: p.color ?? 0x1c1e20, roughness: 0.45, metalness: 0.4 });
  const red = M("locored", { color: 0x6a1a14, roughness: 0.5 });
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 8, 20), iron, [0, 2.3, 1.5], [90, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.4, 12), iron, [0, 3.7, 4.6]));
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.8, 12), iron, [0, 3.4, 2.4]));
  g.add(mesh(box(2.8, 2.6, 2.6, 0.05), iron, [0, 2.9, -3.2]));
  g.add(mesh(box(2.6, 0.4, 11, 0.02), red, [0, 1.2, 0]));
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.15, 20), red, [sx * 1.0, 0.85, 2.5 - i * 1.9], [0, 0, 90]));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10), glowMaterial(0xffe0a0, 6), [0, 2.4, 5.55], [90, 0, 0]));
  const root = new THREE.Group(); root.add(g);
  place(root, p);
  return { object: root, focus: [0, 2.5, 0], funnel: [0, 4.5, 4.6], update: movable(root, p) };
};

// ---------------------------------------------------------------- Mark IV tank
PROPS.tank = (p) => {
  const g = new THREE.Group();
  const col = p.color ?? 0x5a5238;
  const hullM = M("tank" + col, { color: col, roughness: 0.7, grime: 0.6 });
  const trackM = M("track", { color: 0x2a2620, roughness: 0.9, pattern: "planks", patScale: 6 });
  const s = new THREE.Shape();
  s.moveTo(-4.0, 0.2); s.lineTo(-4.1, 1.2); s.quadraticCurveTo(-3.9, 2.4, -2.6, 2.5); s.lineTo(2.2, 2.5); s.quadraticCurveTo(3.8, 2.4, 4.1, 1.0); s.lineTo(3.5, 0.2); s.quadraticCurveTo(3.0, -0.05, 2.4, 0.0); s.lineTo(-3.0, 0.0); s.quadraticCurveTo(-3.8, 0.0, -4.0, 0.2);
  const side = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false, curveSegments: 10 });
  for (const sx of [-1, 1]) { const m2 = mesh(side, trackM, [sx * 1.7 - 0.35, 0, 0], [0, -90, 0]); g.add(m2); }
  g.add(mesh(box(2.6, 1.6, 5.2, 0.05), hullM, [0, 1.45, -0.2]));
  g.add(mesh(box(1.2, 0.6, 1.4, 0.05), hullM, [0, 2.45, 1.2]));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.8, 1.0, 1.6, 0.1), hullM, [sx * 2.2, 1.4, 0.3]));
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.4, 8), M("tankgun", { color: 0x2a2a2a }), [sx * 2.8, 1.5, 0.6], [90, 0, sx * 30]));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), M("tankgun", { color: 0x2a2a2a }), [0.6, 2.9, -1.8]));
  const root = new THREE.Group(); root.add(g); g.scale.setScalar(p.scale ?? 1);
  place(root, p);
  const upd = movable(root, p);
  return { object: root, focus: [0, 1.5, 0], exhaust: [0.6, 3.5, -1.8], update(t, ctx) { upd(t, ctx); g.rotation.x = Math.sin(t * 1.7) * 0.02; g.position.y = Math.abs(Math.sin(t * 1.3)) * 0.06; } };
};

// ---------------------------------------------------------------- aircraft
PROPS.biplane = (p) => {
  const g = new THREE.Group();
  const col = p.color ?? 0x6a6a4a;
  const fab = M("planefab" + col, { color: col, roughness: 0.8 });
  const wing = M("wing" + (p.wingColor ?? col), { color: p.wingColor ?? col, roughness: 0.8 });
  const fus = lathe([[0.02, -3.2], [0.35, -2.6], [0.55, -1.0], [0.6, 0.6], [0.55, 1.4], [0.35, 1.9]], 12);
  fus.rotateX(Math.PI / 2);
  g.add(mesh(fus, fab));
  for (const wy of [0.6, -0.35]) g.add(mesh(box(8.5, 0.1, 1.5, 0.04), wing, [0, wy, 0.4]));
  for (const sx of [-3, -1.2, 1.2, 3]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6), M("strut", { color: 0x3a3a3a }), [sx, 0.12, 0.4]));
  g.add(mesh(box(2.6, 0.08, 0.9, 0.03), wing, [0, 0.1, -2.9]));
  g.add(mesh(box(0.08, 0.9, 0.9, 0.03), wing, [0, 0.5, -3.0]));
  const prop = mesh(new THREE.CircleGeometry(1.2, 20), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.25, side: THREE.DoubleSide }), [0, 0, 2.0]);
  prop.castShadow = false;
  g.add(prop);
  if (p.markings === "cross") for (const sx of [-2.8, 2.8]) g.add(mesh(new THREE.PlaneGeometry(0.9, 0.9), inkMaterial({ color: 0x0a0a0a }), [sx, 0.66, 0.4], [-90, 0, 0]));
  if (p.markings === "roundel") for (const sx of [-2.8, 2.8]) { g.add(mesh(new THREE.CircleGeometry(0.45, 18), inkMaterial({ color: 0x1b2f6b }), [sx, 0.66, 0.4], [-90, 0, 0])); g.add(mesh(new THREE.CircleGeometry(0.2, 18), inkMaterial({ color: 0xb3141e }), [sx, 0.67, 0.4], [-90, 0, 0])); }
  const root = new THREE.Group(); root.add(g);
  place(root, p, p.y ?? 60);
  const upd = movable(root, p);
  return { object: root, focus: [0, 0, 0], update(t, ctx) { upd(t, ctx); g.rotation.z = Math.sin(t * 0.9 + (p.seed ?? 0)) * 0.2 + (p.bank ?? 0); g.rotation.x = Math.sin(t * 0.7) * 0.05; } };
};

PROPS.zeppelin = (p) => {
  const g = new THREE.Group();
  const skin = M("zepskin", { color: p.color ?? 0x8a8c8a, roughness: 0.6, pattern: "panels", patScale: 0.12 });
  const body = lathe([[0.1, -80], [6, -74], [10, -50], [11, -10], [11, 30], [9.5, 60], [5, 76], [0.1, 80]], 24);
  body.rotateX(Math.PI / 2);
  g.add(mesh(body, skin));
  for (let i = 0; i < 4; i++) { const f = mesh(box(0.4, 9, 14, 0.1), skin, [0, 0, -72], [0, 0, i * 90]); f.children; g.add(f); f.position.set(Math.sin(i * Math.PI / 2) * 6, Math.cos(i * Math.PI / 2) * 6, -70); f.rotation.set(0, 0, i * Math.PI / 2); }
  for (const zz of [30, -20]) g.add(mesh(box(2.6, 2.4, 9, 0.3), M("gondola", { color: 0x3a3a3a }), [0, -12.5, zz]));
  const root = new THREE.Group(); root.add(g); g.scale.setScalar(p.scale ?? 1);
  place(root, p, p.y ?? 900);
  return { object: root, focus: [0, 0, 0], update: movable(root, p) };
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
