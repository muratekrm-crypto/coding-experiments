// Horses, camels and cavalry with an animated gait.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, ellipsoid, merge, cached, tube } from "./figures.js";
import { PROPS, M, mesh, place } from "./props.js";
import { rng, clamp, lerp, DEG, noise1 } from "./util.js";
import { pathAt } from "./vehicles.js";
import { colored, mergeColored, vcInk } from "./nature.js";

// ---------------------------------------------------------------- horse & camel (animated gait)
function quadruped(kind, color) {
  const g = new THREE.Group();
  const coat = M(kind + color, { color, roughness: 0.6, hatch: 1.2 });
  const dark = M(kind + "dark", { color: 0x1a1612, roughness: 0.7 });
  const isCamel = kind === "camel";
  const bodyL = isCamel ? 1.9 : 1.7;
  const body = ellipsoid(0.42, 0.46, bodyL / 2, 18, 12);
  const bodyY = isCamel ? 1.75 : 1.45;
  g.add(mesh(body, coat, [0, bodyY, 0]));
  if (isCamel) g.add(mesh(ellipsoid(0.32, 0.38, 0.45, 14, 10), coat, [0, bodyY + 0.45, -0.1]));
  const neck = new THREE.Group();
  neck.position.set(0, bodyY + 0.2, bodyL / 2 - 0.1);
  const neckG = isCamel ? tube([[0, 0, 0], [0, 0.2, 0.5], [0, 0.9, 0.7], [0, 1.1, 0.9]], 0.16, 8, false, (u) => 1 - u * 0.3) : tube([[0, 0, 0], [0, 0.45, 0.35], [0, 0.85, 0.55]], 0.2, 8, false, (u) => 1 - u * 0.35);
  neck.add(mesh(neckG, coat));
  const head = mesh(isCamel ? ellipsoid(0.13, 0.13, 0.32, 12, 8) : ellipsoid(0.14, 0.17, 0.36, 12, 8), coat, isCamel ? [0, 1.1, 1.15] : [0, 0.8, 0.85], isCamel ? [10, 0, 0] : [40, 0, 0]);
  neck.add(head);
  if (!isCamel) { neck.add(mesh(box(0.06, 0.55, 0.25, 0.02), dark, [0, 0.55, 0.3], [-30, 0, 0])); for (const sx of [-1, 1]) neck.add(mesh(new THREE.ConeGeometry(0.04, 0.14, 6), coat, [sx * 0.07, 1.05, 0.62], [-20, 0, 0])); }
  g.add(neck);
  const legs = [];
  const legLen = isCamel ? 1.55 : 1.3;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.22, bodyY - 0.15, sz * (bodyL / 2 - 0.25));
    const upper = new THREE.Group();
    upper.add(mesh(tube([[0, 0, 0], [0, -legLen * 0.5, 0]], isCamel ? 0.09 : 0.1, 6, false, (u) => 1 - u * 0.3), coat));
    const lower = new THREE.Group();
    lower.position.set(0, -legLen * 0.5, 0);
    lower.add(mesh(tube([[0, 0, 0], [0, -legLen * 0.5, 0]], 0.06, 6), coat));
    lower.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 8), dark, [0, -legLen * 0.5, 0.02]));
    upper.add(lower);
    hip.add(upper);
    g.add(hip);
    legs.push({ upper, lower, phase: (sz > 0 ? 0 : Math.PI) + (sx > 0 ? Math.PI * 0.5 : 0) });
  }
  const tail = mesh(tube([[0, 0, 0], [0, -0.3, -0.15], [0, -0.7, -0.2]], 0.05, 5), dark, [0, bodyY + 0.1, -bodyL / 2]);
  g.add(tail);
  return { g, legs, neck, bodyY };
}
function gait(q, t, speed, run) {
  const f = run ? 2.2 : 1.1;
  q.legs.forEach((L, i) => {
    const ph = t * f * Math.PI * 2 + L.phase;
    const amp = run ? 0.7 : 0.35;
    L.upper.rotation.x = Math.sin(ph) * amp * Math.min(1, speed);
    L.lower.rotation.x = Math.max(0, Math.sin(ph + 1.2)) * (run ? 1.1 : 0.6) * Math.min(1, speed);
  });
  q.neck.rotation.x = Math.sin(t * f * Math.PI * 2) * (run ? 0.12 : 0.05) * Math.min(1, speed);
  q.g.position.y = Math.abs(Math.sin(t * f * Math.PI * 2)) * (run ? 0.12 : 0.03) * Math.min(1, speed);
}
function animalProp(kind, p) {
  const q = quadruped(kind, p.color ?? (kind === "camel" ? 0xa88a60 : 0x4a3222));
  const root = new THREE.Group(); root.add(q.g);
  place(root, p);
  const run = p.gait === "gallop";
  return {
    object: root, seatParent: q.g, focus: [0, q.bodyY + 0.5, 0], seat: [0, q.bodyY + 0.35, -0.1],
    update(t) {
      const r = p.path ? pathAt(p, t) : null;
      if (r) { root.position.set(r.x, r.y, r.z); root.rotation.y = r.heading; }
      gait(q, t + (p.phase ?? 0), r ? (r.moving ? 1 : 0) : (p.idle ? 0.15 : 0), run);
    },
  };
}
PROPS.horse = (p) => animalProp("horse", p);
PROPS.camel = (p) => animalProp("camel", p);

// Horse herd / cavalry charge (instanced would lose the gait; use several animated props)
PROPS.cavalry = (p, ctx) => {
  const g = new THREE.Group();
  const r = rng(p.seed ?? 9);
  const items = [];
  const n = p.n ?? 12;
  for (let i = 0; i < n; i++) {
    const ox = (r() - 0.5) * (p.spread ?? 30), oz = (r() - 0.5) * (p.depth ?? 12);
    const path = (p.path || [[0, 0], [0, 100]]).map((q) => [q[0] + ox, q[1] + oz]);
    const h = animalProp(p.animal ?? "horse", { ...p, path, phase: r() * 3, color: [0x4a3222, 0x3a2a1a, 0x5a4030, 0x2a221c][i % 4] });
    g.add(h.object);
    items.push(h);
  }
  return { object: g, update(t) { for (const h of items) h.update(t); } };
};
