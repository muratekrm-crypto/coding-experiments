// Trees, forests, barbed wire, tents and graves. (Horses and camels: animals.js)
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, ellipsoid, merge, cached, tube } from "./figures.js";
import { PROPS, M, mesh, place } from "./props.js";
import { rng, clamp, lerp, DEG, noise1 } from "./util.js";
import { pathAt } from "./vehicles.js";

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function mergeColored(parts) {
  const pos = [], nor = [], col = [];
  for (const g of parts) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.push(...g.attributes.color.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}
export { colored, mergeColored };

// Tree geometry (vertex-coloured, merged) per kind
export function treeGeometry(kind = "pine", seed = 1) {
  return cached(`tree:${kind}:${seed}`, () => {
    const r = rng(seed);
    const bark = 0x3a2c22, leaf = { pine: 0x2e3a2a, cypress: 0x26301f, oak: 0x3e4a2c, poplar: 0x46512e, palm: 0x4a5a2a, olive: 0x5a6446, dead: 0x3a3028 }[kind] ?? 0x3a4a2c;
    const parts = [];
    const tr = (g, x = 0, y = 0, z = 0) => { g.translate(x, y, z); return g; };
    if (kind === "pine") {
      const h = 9 + r() * 6;
      parts.push(colored(tr(new THREE.CylinderGeometry(0.12, 0.28, h, 7), 0, h / 2), bark));
      for (let i = 0; i < 5; i++) { const y = h * (0.35 + i * 0.14); const rad = (1 - i / 5) * 2.6 + 0.4; parts.push(colored(tr(new THREE.ConeGeometry(rad, h * 0.3, 9), 0, y), leaf)); }
    } else if (kind === "cypress" || kind === "poplar") {
      const h = 10 + r() * 6;
      parts.push(colored(tr(new THREE.CylinderGeometry(0.12, 0.2, h * 0.3, 6), 0, h * 0.15), bark));
      const e = new THREE.SphereGeometry(1, 12, 10); e.scale(kind === "cypress" ? 1.1 : 1.5, h * 0.48, kind === "cypress" ? 1.1 : 1.5);
      parts.push(colored(tr(e, 0, h * 0.55), leaf));
    } else if (kind === "oak" || kind === "olive") {
      const h = kind === "olive" ? 4 : 7 + r() * 3;
      parts.push(colored(tr(new THREE.CylinderGeometry(0.25, 0.45, h * 0.6, 8), 0, h * 0.3), bark));
      for (let i = 0; i < 7; i++) { const s = new THREE.IcosahedronGeometry(1, 1); const k = (kind === "olive" ? 1.4 : 2.2) * (0.7 + r() * 0.5); s.scale(k, k * 0.8, k); parts.push(colored(tr(s, (r() - 0.5) * 3, h * 0.65 + r() * 2, (r() - 0.5) * 3), leaf)); }
    } else if (kind === "palm") {
      const h = 8 + r() * 5;
      const pts = [[0, 0, 0], [0.3, h * 0.35, 0.1], [0.9, h * 0.7, 0.2], [1.6, h, 0.3]];
      parts.push(colored(tube(pts, 0.22, 7, false, (u) => 1.2 - u * 0.45), bark));
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const fp = [[1.6, h, 0.3], [1.6 + Math.cos(a) * 1.8, h + 0.7, 0.3 + Math.sin(a) * 1.8], [1.6 + Math.cos(a) * 3.6, h - 0.6, 0.3 + Math.sin(a) * 3.6], [1.6 + Math.cos(a) * 4.4, h - 1.8, 0.3 + Math.sin(a) * 4.4]];
        const f = tube(fp, 0.55, 4, false, (u) => Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.1)) * 0.9 + 0.1);
        const pos = f.attributes.position; for (let k = 0; k < pos.count; k++) pos.setY(k, h + (pos.getY(k) - h) * 1.0 - 0.0); f.computeVertexNormals();
        parts.push(colored(f, leaf));
      }
    } else if (kind === "dead") {
      const h = 5 + r() * 5;
      parts.push(colored(tube([[0, 0, 0], [0.2, h * 0.5, 0.1], [(r() - 0.5) * 0.6, h, 0]], 0.2, 6, false, (u) => 1 - u * 0.75), bark));
      for (let i = 0; i < 4; i++) { const y = h * (0.4 + r() * 0.5); const a = r() * Math.PI * 2; parts.push(colored(tube([[0, y, 0], [Math.cos(a) * 1.4, y + 0.8, Math.sin(a) * 1.4], [Math.cos(a) * 2.2, y + 1.9, Math.sin(a) * 2.2]], 0.07, 4, false, (u) => 1 - u * 0.8), bark)); }
    } else if (kind === "stump") {
      parts.push(colored(tube([[0, 0, 0], [0.1, 1.2, 0.05], [0, 1.9, 0.1]], 0.3, 7, false, (u) => 1 - u * 0.3), bark));
    }
    return mergeColored(parts);
  });
}

const vcMat = new Map();
export function vcInk(key, opts = {}) {
  if (!vcMat.has(key)) vcMat.set(key, inkMaterial({ name: "vc" + key, color: 0xffffff, vertexColors: true, roughness: 0.9, ...opts }));
  return vcMat.get(key);
}

// Scatter trees (instanced) over an area, respecting a height function.
export function forest(o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 5);
  const kinds = o.kinds || ["pine"];
  const n = o.n ?? 120;
  const [x0, z0, x1, z1] = o.area || [-60, -60, 60, 60];
  const hf = o.heightAt || (() => 0);
  const byKind = new Map();
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(r() * kinds.length)];
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    if (o.clear && o.clear.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2])) continue;
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push([x, hf(x, z), z, r() * Math.PI * 2, 0.75 + r() * 0.5]);
  }
  const o3 = new THREE.Object3D();
  for (const [kind, list] of byKind) {
    for (let v = 0; v < 3; v++) {
      const items = list.filter((_, i) => i % 3 === v);
      if (!items.length) continue;
      const inst = new THREE.InstancedMesh(treeGeometry(kind, 11 + v * 7), vcInk("tree"), items.length);
      items.forEach(([x, y, z, rot, s], i) => { o3.position.set(x, y - 0.1, z); o3.rotation.set(0, rot, 0); o3.scale.setScalar(s * (o.scale ?? 1)); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); });
      inst.castShadow = o.shadows ?? true; inst.receiveShadow = true;
      g.add(inst);
    }
  }
  return g;
}

PROPS.tree = (p) => {
  const m2 = new THREE.Mesh(treeGeometry(p.kind || "oak", p.seed ?? 3), vcInk("tree"));
  m2.castShadow = m2.receiveShadow = true;
  const g = new THREE.Group(); g.add(m2);
  return { object: place(g, p) };
};

// Barbed wire: posts and concertina coils along a path
export function barbedWire(path, o = {}) {
  const g = new THREE.Group();
  const wireM = M("wire", { color: 0x2a2826, roughness: 0.6, metalness: 0.4 });
  const postM = M("wirepost", { color: 0x3a2e22, roughness: 0.9 });
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const ang = Math.atan2(bx - ax, bz - az);
    const pts = [];
    const turns = Math.floor(len * 2.2);
    for (let k = 0; k <= turns * 10; k++) {
      const u = k / (turns * 10);
      const a = u * turns * Math.PI * 2;
      pts.push([Math.sin(a) * 0.45, 0.5 + Math.cos(a) * 0.45 + noise1(k * 0.3) * 0.05, u * len]);
    }
    const coil = new THREE.Mesh(tube(pts, 0.012, 4), wireM);
    coil.position.set(ax, o.y ?? 0, az); coil.rotation.y = ang;
    g.add(coil);
    for (let d = 0; d < len; d += 2.5) {
      const post = mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 5), postM, [ax + ((bx - ax) * d) / len, (o.y ?? 0) + 0.6, az + ((bz - az) * d) / len], [(noise1(d) * 12), 0, noise1(d + 5) * 12]);
      g.add(post);
    }
  }
  return g;
}
PROPS.wire = (p) => ({ object: barbedWire(p.path || [[-5, 0], [5, 0]], p) });

PROPS.tent = (p) => {
  const g = new THREE.Group();
  const c = M("tent" + (p.color ?? 0xa89a78), { color: p.color ?? 0xa89a78, roughness: 1, side: THREE.DoubleSide });
  const t = new THREE.ConeGeometry(2.4, 3, 4, 1, true); t.rotateY(Math.PI / 4); t.scale(1, 1, 1.4);
  g.add(mesh(t, c, [0, 1.5, 0]));
  return { object: place(g, p) };
};

PROPS.cross = (p) => {
  const g = new THREE.Group();
  const w = M("crosswood", { color: p.color ?? 0x8a7a60, roughness: 0.9 });
  g.add(mesh(box(0.08, 1.1, 0.06), w, [0, 0.55, 0]));
  g.add(mesh(box(0.5, 0.08, 0.06), w, [0, 0.85, 0]));
  return { object: place(g, p) };
};

PROPS.headstone = (p) => {
  const g = new THREE.Group();
  const s = M("headstone", { color: 0xb8b4a8, roughness: 0.9, pattern: "plaster" });
  const shape = lathe([[0, 0], [0.06, 0], [0.06, 1.0], [0.0, 1.12]], 8, 1, 0.25);
  g.add(mesh(shape, s));
  return { object: place(g, p) };
};
