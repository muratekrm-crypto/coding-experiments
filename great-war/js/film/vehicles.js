// Vehicles hub: the path-motion helpers shared by every moving prop (pathAt, movable) and the
// vehicle modules — cars and lorries (veh-cars.js), horse-drawn vehicles (veh-horse.js), railways
// (veh-rail.js), armour (veh-armour.js), aircraft and airships (veh-air.js). (Ships: naval.js;
// horses, camels and cavalry: animals.js; shared kit: veh-kit.js.)
import * as THREE from "../vendor/three.module.min.js";
import "./veh-cars.js";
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
export function movable(obj, p, extra) {
  return (t, ctx) => {
    const q = pathAt(p, t);
    if (q) { obj.position.set(q.x, q.y, q.z); obj.rotation.y = q.heading + (p.headingOffset ?? 0); }
    extra && extra(t, ctx, q);
  };
}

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
