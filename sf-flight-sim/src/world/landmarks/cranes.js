// Port of Oakland ship-to-shore container cranes (the "AT-AT" cranes): instanced, two boom poses
// (lowered over the water / raised), full detail near the camera and a simplified far version.
import * as THREE from 'three';
import { CRANE_BERTHS } from './refData.js';
import { MeshBuilder } from './lib/builder.js';
import { ShapeSet, obb } from './lib/collide.js';

const WHITE = 0xe6e6df;
const GREY = 0x9aa0a2;
const RED = 0xc23b2c;
const DARK = 0x3b3f42;

// crane frame: +x toward the water (across the wharf), +z along the wharf, y up
const GAUGE = 30.5; // rail gauge (waterside legs at x = +GAUGE/2)
const SPAN = 17.5; // leg spacing along the wharf
const PORTAL = 44; // top of the legs
const BOOM_OUT = 62; // outreach beyond the waterside rail
const BACK = 26; // backreach behind the landside rail

/** Crane placements: [{x, z, rot, up}] (rot: three.js Y rotation of the crane +x axis). */
export function cranePlacements() {
  const out = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const waterSide = [1, 1, -1, -1, -1, -1];
  CRANE_BERTHS.forEach((b, i) => {
    const [ax, az] = b.a;
    const [bx, bz] = b.b;
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    // right of travel = (-uz, ux); water on that side when waterSide = +1
    const ws = waterSide[i] ?? 1;
    const wx = -uz * ws;
    const wz = ux * ws;
    const margin = 40;
    const n = b.count;
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? len / 2 : margin + ((len - 2 * margin) * k) / (n - 1);
      // cranes park in loose groups: jitter along the wharf
      const tj = t + (rnd() - 0.5) * 18;
      const cx = ax + ux * tj - wx * (GAUGE / 2 + 3);
      const cz = az + uz * tj - wz * (GAUGE / 2 + 3);
      const rot = Math.atan2(-wz, wx);
      out.push({ x: cx, z: cz, rot, up: rnd() < 0.5 });
    }
  });
  return out;
}

/** Local geometry of one crane (paint builder), boom lowered or raised. */
function craneGeometry(b, up, simple) {
  const hx = GAUGE / 2;
  const hz = SPAN / 2;
  b.color(WHITE).glow(0.25);
  // legs (slightly tapered boxes) + sill beams + portal beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.beam([sx * hx, 0.8, sz * hz], [sx * hx, PORTAL, sz * hz], 1.8, 1.8, [1, 0, 0]);
    }
    b.beam([sx * hx, 2.2, -hz - 1.5], [sx * hx, 2.2, hz + 1.5], 1.4, 2.6, [0, 1, 0]); // sill (along the wharf)
    b.beam([sx * hx, PORTAL - 1.5, -hz], [sx * hx, PORTAL - 1.5, hz], 2.0, 3.0, [0, 1, 0]);
  }
  // cross (portal) beams across the gauge
  for (const sz of [-1, 1]) b.beam([-hx, PORTAL - 1.8, sz * hz], [hx, PORTAL - 1.8, sz * hz], 1.8, 3.4, [0, 1, 0]);
  if (!simple) {
    // diagonal leg bracing (landside frame)
    b.color(GREY);
    b.beam([-hx, 4, -hz], [-hx, PORTAL - 3, hz], 0.8, 0.8, [1, 0, 0]);
    b.beam([-hx, 4, hz], [-hx, PORTAL - 3, -hz], 0.8, 0.8, [1, 0, 0]);
    // wheel bogies
    b.color(DARK);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.boxC(sx * hx, 0.9, sz * hz, 1.2, 0.9, 2.6);
  }
  // backreach girders + machinery house
  b.color(WHITE);
  const gy = PORTAL + 2.5;
  for (const sz of [-1, 1]) b.beam([-hx - BACK, gy, sz * 3.2], [hx, gy, sz * 3.2], 1.6, 4.2, [0, 1, 0]);
  b.boxC(-hx - BACK * 0.55, gy + 5.2, 0, 9, 3.5, 4.8); // machinery house
  b.color(GREY);
  b.boxC(-hx - BACK * 0.55, gy + 8.9, 0, 7, 0.3, 4); // roof
  // A-frame (apex over the waterside legs)
  b.color(WHITE);
  const apex = [hx - 2, PORTAL + 30, 0];
  for (const sz of [-1, 1]) {
    b.beam([hx - 2, gy + 1.5, sz * 3.4], apex, 1.2, 1.2, null);
    b.beam([-hx + 4, gy + 1.5, sz * 3.4], apex, 1.0, 1.0, null);
  }
  // boom (hinged at the waterside legs), lattice-free box girders
  const hinge = [hx, gy, 0];
  const L = BOOM_OUT;
  const dir = up ? [Math.cos(1.33), Math.sin(1.33), 0] : [1, 0, 0];
  const tip = [hinge[0] + dir[0] * L, hinge[1] + dir[1] * L, 0];
  for (const sz of [-1, 1]) b.beam([hinge[0], hinge[1], sz * 3.2], [tip[0], tip[1], sz * 3.0], 1.4, 3.6, up ? [-dir[1], dir[0], 0] : [0, 1, 0]);
  // boom tip warning stripes
  b.color(RED);
  const tip2 = [hinge[0] + dir[0] * (L - 5), hinge[1] + dir[1] * (L - 5), 0];
  b.beam([tip2[0], tip2[1], -3.4], [tip2[0], tip2[1], 3.4], 1.0, 1.0, [0, 1, 0]);
  // forestays from the apex to the boom (two ties)
  b.color(GREY);
  const mid = [hinge[0] + dir[0] * L * 0.62, hinge[1] + dir[1] * L * 0.62, 0];
  b.beam(apex, [mid[0], mid[1] + 1.5, 0], 0.5, 0.5, null);
  b.beam(apex, [tip[0], tip[1] + 1.5, 0], 0.5, 0.5, null);
  b.beam(apex, [-hx - BACK + 1, gy + 2, 0], 0.5, 0.5, null);
  if (!simple) {
    // trolley + operator cab under the boom (only when lowered)
    if (!up) {
      b.color(DARK);
      b.boxC(hx + 8, gy - 3.4, 0, 3.2, 1.8, 2.4);
      b.color(WHITE);
      b.boxC(hx + 8, gy - 1.2, 0, 3.6, 0.8, 3.6);
    }
    // stair tower on one landside leg
    b.color(GREY);
    b.boxC(-hx - 1.6, PORTAL / 2, -hz, 1.2, PORTAL / 2, 1.2);
  }
  return { tip, apex };
}

export function craneShapes(placements) {
  const set = new ShapeSet([], 90);
  for (const p of placements) {
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    const w = (x, z) => [p.x + x * c + z * s, p.z - x * s + z * c];
    // legs region (4 legs as boxes)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [x, z] = w(sx * GAUGE * 0.5, sz * SPAN * 0.5);
        set.add(obb(x, PORTAL / 2, z, 1.2, PORTAL / 2, 1.2, p.rot));
      }
    }
    // upper structure: backreach + portal + A-frame
    const [ux, uz] = w(-BACK / 2, 0);
    set.add(obb(ux, PORTAL + 6, uz, (GAUGE + BACK) / 2, 6.5, 5, p.rot));
    const [ax, az] = w(GAUGE / 2 - 2, 0);
    set.add(obb(ax, PORTAL + 18, az, 3, 14, 4, p.rot));
    // boom
    if (p.up) {
      const [bx, bz] = w(GAUGE / 2 + 9, 0);
      set.add(obb(bx, PORTAL + 2.5 + 30, bz, 6, 30, 4, p.rot));
    } else {
      const [bx, bz] = w(GAUGE / 2 + BOOM_OUT / 2, 0);
      set.add(obb(bx, PORTAL + 2.5, bz, BOOM_OUT / 2, 2.5, 4, p.rot));
    }
  }
  return set;
}

/** Builds instanced near/far crane meshes. */
export function buildCranes(placements, mats, lights) {
  const near = new THREE.Group();
  near.name = 'cranes-near';
  const far = new THREE.Group();
  far.name = 'cranes-far';
  const variants = [false, true];
  const dummy = new THREE.Object3D();
  for (const up of variants) {
    const list = placements.filter((p) => p.up === up);
    if (!list.length) continue;
    for (const [group, simple] of [
      [near, false],
      [far, true],
    ]) {
      const b = new MeshBuilder();
      craneGeometry(b, up, simple);
      const geom = b.toGeometry();
      const mesh = new THREE.InstancedMesh(geom, mats.paint, list.length);
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.y ?? 0, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = `cranes-${up ? 'up' : 'down'}-${simple ? 'far' : 'near'}`;
      group.add(mesh);
    }
  }
  if (lights) {
    for (const p of placements) {
      const c = Math.cos(p.rot);
      const s = Math.sin(p.rot);
      const w = (x, y, z) => ({ x: p.x + x * c + z * s, y, z: p.z - x * s + z * c });
      const apex = w(GAUGE / 2 - 2, PORTAL + 31, 0);
      lights.aviation(apex.x, apex.y, apex.z, { phase: (p.x * 0.001) % 1, size: 2.4 });
      const tip = p.up ? w(GAUGE / 2 + 15, PORTAL + 63, 0) : w(GAUGE / 2 + BOOM_OUT, PORTAL + 4, 0);
      lights.add({ x: tip.x, y: tip.y, z: tip.z, color: [2, 0.12, 0.05], size: 2, day: 0.25, minPx: 1.8 });
      // floodlights under the portal (sodium) — the port glows at night
      for (const zz of [-6, 6]) {
        const f = w(0, PORTAL - 3, zz);
        lights.add({ x: f.x, y: f.y, z: f.z, color: [1.9, 1.15, 0.5], size: 7, day: 0, minPx: 1.6 });
      }
    }
  }
  let cx = 0;
  let cz = 0;
  for (const p of placements) {
    cx += p.x / placements.length;
    cz += p.z / placements.length;
  }
  return { near, far, center: new THREE.Vector3(cx, 40, cz), radius: 1800, nearDist: 2500 };
}
