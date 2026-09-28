// A town river between stone embankments (the Miljacka along Sarajevo's Appel Quay, the Neva, the Seine
// quays): promenade parapet, embankment walls, gravel bed and water, far quay and street, bridges,
// trees and lamps along the quay, and (for Sarajevo) the hills with houses and minarets beyond.
//
// riverQuay(o) → { group, water, lamps, anchors, zFar, update }
// o: { style, night, seed, length, roadW (near street, 14), riverW (30), depth (embankment 4.8),
//      bridge (x | [x, ...] | false), bridgeKind (latin for sarajevo, stone otherwise),
//      trees (true), hills (true for sarajevo), lit (lamps lit), farStreet (true) }
import * as THREE from "../vendor/three.module.min.js";
import { rng, lerp, smoothstep, fbm2 } from "./util.js";
import { sea, terrain } from "./terrain.js";
import { Batch, SKIP, col, shade } from "./urban-kit.js";
import { addLamp } from "./architecture.js";
import { streetBlock } from "./urban-street.js";
import { addStoneBridge, addIronArchBridge } from "./urban-bridges.js";
import { addTree } from "./urban-dress.js";
import { cityFabric } from "./urban-skyline.js";
import * as LM from "./urban-landmarks.js";

export function riverQuay(o = {}) {
  const group = new THREE.Group();
  const r = rng((o.seed ?? 11) * 7 + 5);
  const len = o.length ?? 140;
  const roadW = o.roadW ?? 14;
  const z0 = roadW / 2 + 3;              // parapet line (after the 3 m promenade)
  const riverW = o.riverW ?? 30;
  const H = o.depth ?? 4.8;
  const zw0 = z0 + 0.5, zw1 = zw0 + riverW;   // embankment wall faces
  const style = o.style || "sarajevo";
  const B = new Batch();
  const stone = shade(o.stone ?? 0x9a9080, 1);
  const lamps = [];
  const bridges = o.bridge === false || o.bridge == null ? [] : Array.isArray(o.bridge) ? o.bridge : [o.bridge];
  const bridgeKind = o.bridgeKind || (style === "sarajevo" ? "latin" : "stone");
  const bw = bridgeKind === "latin" ? 4.8 : 10;
  const gapAt = (x) => bridges.some((bx) => Math.abs(x - bx) < bw / 2 + 0.2);
  const X0 = -len / 2 - 60, X1 = len / 2 + 60;
  // walls: near and far embankments with a coping course, rusticated faces
  for (const [zf, dir] of [[zw0, 1], [zw1, -1]]) {
    const zA = dir > 0 ? zf - 1.2 : zf, zB = dir > 0 ? zf : zf + 1.2;
    B.boxMM("ashlar", X0, -H - 0.6, zA, X1, 0.12, zB, stone, SKIP.ny);
    // parapet wall with coping, broken where bridges land
    let x = X0;
    const segs = [];
    for (const bx of bridges.slice().sort((a, b) => a - b)) { segs.push([x, bx - bw / 2 - 0.2]); x = bx + bw / 2 + 0.2; }
    segs.push([x, X1]);
    const pz0 = dir > 0 ? zf - 0.5 : zf, pz1 = dir > 0 ? zf : zf + 0.5;
    for (const [a, b] of segs) {
      B.boxMM("ashlar", a, 0.1, pz0, b, 0.95, pz1, shade(stone, 1.05), SKIP.ny);
      B.boxMM("trim", a, 0.95, pz0 - 0.08, b, 1.1, pz1 + 0.08, shade(stone, 1.15), 0);
      // iron railing on the coping
      B.boxMM("iron", a, 1.85, (pz0 + pz1) / 2 - 0.03, b, 1.92, (pz0 + pz1) / 2 + 0.03, col(0x1c1e20), 0);
      for (let xx = a + 0.1; xx < b; xx += 0.14) B.box("iron", xx, 1.5, (pz0 + pz1) / 2, 0.02, 0.8, 0.02, col(0x1c1e20), SKIP.py | SKIP.ny);
      for (let xx = a + 1; xx < b; xx += 2.5) B.box("iron", xx, 1.5, (pz0 + pz1) / 2, 0.07, 0.85, 0.07, col(0x1c1e20), 0);
    }
    // stairs down to the water, mooring rings, drain openings
    for (let k = 0; k < 3; k++) { const sx = -len / 2 + 20 + k * 50 + r() * 10; if (gapAt(sx)) continue; B.archPane("trim", sx, -H + 0.8, dir > 0 ? zf + 0.005 : zf - 0.005, 0.8, 0.6, 0.4, shade(0x141414, 1)); }
  }
  // the river bed: gravel, stones, a shallow channel of water
  B.boxMM("earth", X0, -H - 0.6, zw0, X1, -H, zw1, shade(0x6e6a60, 1), SKIP.ny);
  for (let i = 0; i < 90; i++) { const x = lerp(X0, X1, r()), z = lerp(zw0 + 1, zw1 - 1, r()), s = 0.3 + r() * 0.8; B.boxRotY("rubble", x, -H + s * 0.2, z, s * 1.4, s * 0.45, s, r() * 3, shade(0x8a8478, 0.7 + r() * 0.4), 0); }
  const water = sea({ size: 600, amp: 0.04, chop: 0.5, deep: 0x1c2624, shallow: 0x3e4a44, sky: o.night ? 0x1a2230 : 0x8a9aa0, fogDensity: 0.006 });
  water.mesh.scale.set(1, 1, (riverW - 5) / 600);
  water.mesh.position.set(0, -H + 0.35, (zw0 + zw1) / 2 + (r() - 0.5) * 3);
  water.mesh.layers.set(1);
  group.add(water.mesh);
  // bridges
  for (const bx of bridges) {
    B.save(); B.translate(bx, 0, z0 - 3.2); B.rotateY(-Math.PI / 2);
    if (bridgeKind === "latin" || bridgeKind === "stone") {
      const n = bridgeKind === "latin" ? 4 : 3, pier = bridgeKind === "latin" ? 2.3 : 3.2;
      const base = bridgeKind === "latin" ? [0.88, 1.02, 1.02, 0.88] : [1, 1.1, 1];
      const tot = base.reduce((a, b) => a + b, 0), spanSum = riverW + 1 - pier * (n - 1);
      const arches = base.map((b) => ({ s: (spanSum * b) / tot, r: (spanSum * b) / tot * 0.44 }));
      addStoneBridge(B, { kind: bridgeKind, arches, pier, abutment: 3.2 + 0.5 - 0.5, width: bw, deckY: 0.42, waterY: -H, springY: -H + 0.6, hump: bridgeKind === "latin" ? 1.0 : 0.3, eyeR: 0.9 });
    } else addIronArchBridge(B, { spans: 3, span: riverW / 3 - 2, width: bw, deckY: 0.6, waterY: -H, lit: o.lit });
    B.restore();
  }
  // trees and lamps along the near promenade (and the far quay)
  if (o.trees !== false) for (let x = -len / 2 + 5; x < len / 2; x += 11) { if (gapAt(x) || bridges.some((bx) => Math.abs(x - bx) < 5)) continue; addTree(B, x, 0.15, z0 - 1.1, { kind: o.winter ? "bare" : "lime", scale: 0.85 }); }
  for (let x = -len / 2 + 10.5; x < len / 2; x += 22) { if (bridges.some((bx) => Math.abs(x - bx) < 4)) continue; const inf = addLamp(B, x, 1.1, z0 - 0.25, { style: "vienna", lit: o.lit }); lamps.push(inf.lamp); }
  for (const bx of bridges) for (const s of [-1, 1]) for (const zz of [z0 - 0.3, zw1 + 0.4]) { const inf = addLamp(B, bx + s * (bw / 2 + 0.4), 0.15, zz, { style: "vienna", lit: o.lit }); lamps.push(inf.lamp); }
  const g = B.build({ wet: o.wet });
  group.add(g);
  // the far quay and its street
  const farRoad = 10, zc = zw1 + 0.5 + 3 + farRoad / 2;
  let farU = { lamps: [], glows: [] };
  if (o.farStreet !== false) {
    const far = streetBlock({ style, night: o.night, length: len, roadW: farRoad, sides: ["south"], shops: o.farShops ?? true, seed: (o.seed ?? 11) + 3, lamps: false, ends: false, crossings: bridges.map((b) => b + 1e-3), tram: false, wires: false, clutter: 0.5, lodDist: 30, wet: o.wet });
    far.position.set(0, 0, zc);
    group.add(far);
    farU = { lamps: [], glows: (far.userData.glows || []).map((g2) => [g2[0], g2[1], g2[2] + zc]) };
  }
  // hills beyond: Sarajevo's slopes with houses and minarets
  if (o.hills ?? style === "sarajevo") {
    const zh = zc + farRoad / 2 + 3 + 16;
    const hAt = (x, z) => (z < zh ? -5 : Math.pow(Math.max(0, z - zh) / 260, 1.35) * 130 + fbm2(x * 0.01, z * 0.01, 3) * 6);
    const t = terrain({ size: 1400, depth: 700, seg: 120, height: hAt, center: [0, zh + 330], color: 0x6a6450, pattern: "plaster", patScale: 0.3 });
    group.add(t.mesh);
    const fab = cityFabric({ family: "ottoman", area: [-650, zh + 10, 650, zh + 520], n: 1500, heightAt: hAt, seed: 21, walls: [0xd8ccb4, 0xc8b89a, 0x9a8a72, 0xe0d8c8, 0x8a7a64], roofs: [0x7a4632, 0x6e4a3a, 0x8a5038], night: o.night, litChance: 0.3, density: (x, z) => 1 - smoothstep(zh + 250, zh + 520, z) * 0.7, baseRot: Math.PI, minY: 1 });
    group.add(fab.group);
    const B2 = new Batch();
    for (let i = 0; i < 14; i++) { const x = -500 + r() * 1000, z = zh + 40 + r() * 330; LM.minaret(B2, x, hAt(x, z), z, 24 + r() * 12, { color: 0xe4dccc, balconies: 1, r: 1.1 }); if (r() < 0.5) LM.domeDrum(B2, x + 7, hAt(x + 7, z) + 6, z, 4.5, { drumH: 0, domeH: 4, color: 0xd8d0c0, windows: 0 }); }
    for (let i = 0; i < 70; i++) { const x = -600 + r() * 1200, z = zh + 20 + r() * 450; addTree(B2, x, hAt(x, z), z, { kind: r() < 0.6 ? "poplar" : "cypress", scale: 1.1 }); }
    group.add(B2.build({}));
  }
  const anchors = { quay: [0, 1.6, z0 - 1.5], river: [0, -H + 0.5, (zw0 + zw1) / 2], farQuay: [0, 1.6, zw1 + 2] };
  if (bridges.length) anchors.bridge = [bridges[0], 1.9, (zw0 + zw1) / 2];
  return { group, water, lamps: [...lamps], glows: farU.glows || [], anchors, zFar: zw1, update(t) { water.update(t); } };
}
