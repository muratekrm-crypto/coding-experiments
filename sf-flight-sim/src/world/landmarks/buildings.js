// Towers and buildings: Salesforce Tower, Transamerica Pyramid, Coit Tower, Sutro Tower,
// City Hall, Ferry Building, Palace of Fine Arts, Oracle Park, Chase Center, Mount Davidson
// Cross, Fort Point and Alcatraz. Each factory returns a landmark descriptor part:
//   { info {x,y,z,height}, shapes (ShapeSet), build(mats, lights) -> {near, far?, center, radius, …} }
import * as THREE from 'three';
import { BUILDINGS as BD, FOOTPRINTS, ALCATRAZ_BUILDINGS, ALCATRAZ_LIGHTHOUSE, ALCATRAZ_WATER_TOWER, ALCATRAZ_CHIMNEY } from './refData.js';
import { toXZ, groundAt, groundMin } from './lib/frame.js';
import { MeshBuilder, roundedRectRing, regularRing, rectRing, ccwRing } from './lib/builder.js';
import { ShapeSet, obb, cylinder, capsule } from './lib/collide.js';
import { LIGHT } from './lib/lights.js';

const DEG = Math.PI / 180;

function add(group, b, mat, name) {
  const g = b.toGeometry();
  if (!g) return null;
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  group.add(m);
  return m;
}

/** Base placement: position, ground height (terrain min over radius, else fallback), rotation. */
function base(ctx, ll, rotDeg = 0, fallback = 0, radius = 10) {
  const p = toXZ(ll);
  const y = groundMin(ctx, p.x, p.z, radius, fallback);
  return { x: p.x, y, z: p.z, rot: rotDeg * DEG };
}

/** Rotates a local (x, z) offset by rot (three.js Y rotation). */
function rotXZ(x, z, rot) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [x * c + z * s, -x * s + z * c];
}

function ringFromLatLon(list) {
  return ccwRing(list.map((ll) => {
    const p = toXZ(ll);
    return [p.x, p.z];
  }));
}

// ==========================================================================================
// Salesforce Tower (326 m): rounded-square glass shaft with pearl sunshades, open crown with
// the "Day for Night" LED artwork.
// ==========================================================================================
export function salesforce(ctx) {
  const d = BD.salesforce;
  const b = base(ctx, d.pos, d.rotDeg, d.ground, 20);
  const H = d.height;
  const half0 = d.size / 2;
  const half1 = half0 * 0.84; // gentle taper
  const crown0 = 275;
  const shapes = new ShapeSet([obb(b.x, b.y + H / 2, b.z, half0, H / 2, half0, b.rot)]);
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const glass = new MeshBuilder({ lattice: true });
    const led = new MeshBuilder();
    const paint = new MeshBuilder();
    glass.setPlacement(b.x, b.y, b.z, b.rot);
    led.setPlacement(b.x, b.y, b.z, b.rot);
    paint.setPlacement(b.x, b.y, b.z, b.rot);
    const ringAt = (h) => roundedRectRing(h, h, h * 0.36, 6);
    const halfAt = (y) => half0 + (half1 - half0) * Math.pow(y / H, 1.6);
    // lobby (darker glass, taller floors)
    glass.color(0x9fa3a3).lattice(9, 3.2, 0.14, 0.05);
    glass.loft(ringAt(halfAt(0)), 0, ringAt(halfAt(18)), 18);
    // office shaft
    glass.color(0xe9e7e0).lattice(4.4, 1.52, 0.3, 0.07);
    const steps = [18, 80, 140, 200, 250, crown0];
    for (let i = 0; i < steps.length - 1; i++) {
      glass.loft(ringAt(halfAt(steps[i])), steps[i], ringAt(halfAt(steps[i + 1])), steps[i + 1]);
    }
    // crown: perforated white panels carrying the LED artwork, open at the top
    led.color(0xdedcd4).glow(0.2);
    const cTop = halfAt(H) * 0.97;
    led.loft(ringAt(halfAt(crown0)), crown0, ringAt(cTop), H);
    // inner face of the crown (visible through the open top) + roof deck
    paint.color(0x8e918f).glow(0.1);
    paint.cap(ringAt(halfAt(crown0) - 1), crown0 + 2, true);
    const inner = ringAt(cTop - 0.6).slice().reverse();
    paint.loft(inner, crown0 + 2, inner, H - 0.2);
    add(near, glass, mats.glass, 'salesforce-glass');
    add(near, led, mats.led, 'salesforce-crown');
    add(near, paint, mats.paint, 'salesforce-roof');
    if (lights) {
      for (const [cx, cz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const [ox, oz] = rotXZ(cx * cTop * 0.72, cz * cTop * 0.72, b.rot);
        lights.aviation(b.x + ox, b.y + H + 1.2, b.z + oz, { phase: 0.2, size: 3.2 });
      }
    }
    return { near, center: new THREE.Vector3(b.x, b.y + H / 2, b.z), radius: 170, nearDist: 1e9 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: H }, shapes, build };
}

// ==========================================================================================
// Transamerica Pyramid (260 m)
// ==========================================================================================
export function transamerica(ctx) {
  const d = BD.transamerica;
  const b = base(ctx, d.pos, d.rotDeg, d.ground, 20);
  const H = d.height;
  const h0 = d.size / 2; // 26.65
  const topBody = 212;
  const h1 = 8.2; // half width where the spire begins
  const wing = { depth: 17.8, half: 13.6, top: 214 };
  const halfAt = (y) => h0 + ((h1 - h0) * y) / topBody;
  const shapes = new ShapeSet([]);
  // pyramid as stacked boxes + spire + wings
  for (let y = 0; y < topBody; y += 30) {
    const hw = halfAt(y);
    shapes.add(obb(b.x, b.y + y + 15, b.z, hw, 15, hw, b.rot));
  }
  shapes.add(cylinder(b.x, b.z, b.y + topBody, b.y + H, h1, 0.4));
  for (const sgn of [-1, 1]) {
    const [ox, oz] = rotXZ(sgn * (wing.depth / 2 + 1), 0, b.rot);
    shapes.add(obb(b.x + ox, b.y + wing.top / 2, b.z + oz, wing.depth / 2, wing.top / 2, wing.half, b.rot));
  }
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const glass = new MeshBuilder({ lattice: true });
    const conc = new MeshBuilder();
    const alu = new MeshBuilder();
    for (const bb of [glass, conc, alu]) bb.setPlacement(b.x, b.y, b.z, b.rot);
    // pyramid body: white quartz precast with narrow windows
    glass.color(0xe4e0d6).lattice(3.85, 1.9, 0.42, 0.58);
    const sq = (h) => rectRing(0, 0, h, h);
    const ys = [0, 9, 60, 120, 170, topBody];
    for (let i = 0; i < ys.length - 1; i++) glass.loft(sq(halfAt(ys[i])), ys[i], sq(halfAt(ys[i + 1])), ys[i + 1]);
    // base: sloping corner buttresses at street level (the "legs")
    conc.color(0xd9d5cb).glow(0.3);
    for (const [cx, cz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const x = cx * (h0 - 1.2);
      const z = cz * (h0 - 1.2);
      conc.beam([x * 1.08, 0, z * 1.08], [x * 0.93, 16, z * 0.93], 2.6, 2.6, null);
    }
    // wings (elevators east, stairs west) emerging from the faces
    for (const sgn of [-1, 1]) {
      glass.color(0xdcd8ce).lattice(3.85, 2.6, 0.55, 0.62);
      const x0 = sgn > 0 ? 1 : -wing.depth - 0.5;
      const x1 = sgn > 0 ? wing.depth + 0.5 : -1;
      glass.prism(rectRing((x0 + x1) / 2, 0, (x1 - x0) / 2, wing.half), 60, wing.top, { top: false });
      conc.color(0xcfcbc1);
      conc.loft(rectRing((x0 + x1) / 2, 0, (x1 - x0) / 2, wing.half), wing.top, rectRing((x0 + x1) / 2 - sgn * 3, 0, (x1 - x0) / 2 - 3, wing.half - 2), wing.top + 5, { top: true });
    }
    // spire: aluminium-clad, lit at night
    alu.color(0xcfd2d0).glow(1.0);
    alu.loft(sq(h1), topBody, sq(0.35), H, { top: true });
    add(near, glass, mats.glass, 'transamerica-body');
    add(near, conc, mats.masonry, 'transamerica-concrete');
    add(near, alu, mats.paint, 'transamerica-spire');
    if (lights) {
      lights.aviation(b.x, b.y + H + 0.8, b.z, { phase: 0.6, size: 3.4 });
      lights.add({ x: b.x, y: b.y + H - 25, z: b.z, color: [1.5, 1.45, 1.35], size: 9, day: 0, minPx: 1.5 });
    }
    return { near, center: new THREE.Vector3(b.x, b.y + H / 2, b.z), radius: 140, nearDist: 1e9 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: H }, shapes, build };
}

// ==========================================================================================
// Coit Tower (64 m fluted concrete column on Telegraph Hill)
// ==========================================================================================
export function coit(ctx) {
  const d = BD.coit;
  const b = base(ctx, d.pos, d.rotDeg, d.ground, 12);
  const H = d.height;
  const shapes = new ShapeSet([cylinder(b.x, b.z, b.y - 2, b.y + H, 6.2, 5.2), obb(b.x, b.y + 3, b.z, 11.5, 5, 11.5, b.rot)]);
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    m.setPlacement(b.x, b.y, b.z, b.rot);
    const fluted = (r, k = 32) => {
      const out = [];
      for (let i = 0; i < k; i++) {
        const a = (i / k) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : r * 0.93;
        out.push([rr * Math.cos(a), -rr * Math.sin(a)]);
      }
      return out;
    };
    m.color(0xe2ddd0).glow(1.0);
    // base building (loggia around the foot)
    m.box(-11.1, -3, -11.1, 11.1, 5, 11.1);
    m.color(0xd6d0c2);
    m.box(-11.6, 4.6, -11.6, 11.6, 5.4, 11.6);
    m.box(-7, 5, -7, 7, 11.5, 7);
    // fluted shaft
    m.color(0xe7e2d6);
    m.loft(fluted(5.65), 5, fluted(5.1), 52);
    // observation gallery with arched openings (dark recesses) and crown
    m.color(0x3b3a38).glow(0.2);
    m.prism(regularRing(4.9, 16), 52, 58.5, { top: false });
    m.color(0xe7e2d6).glow(1.0);
    for (let i = 0; i < 16; i += 2) {
      const a0 = (i / 16) * Math.PI * 2;
      const [x, z] = [5.25 * Math.cos(a0), -5.25 * Math.sin(a0)];
      m.box(x - 0.55, 52, z - 0.55, x + 0.55, 58.5, z + 0.55);
    }
    m.prism(regularRing(5.5, 24), 58.5, 61.5, { top: true });
    m.prism(regularRing(4.6, 24), 61.5, 63.2, { top: true });
    m.prism(regularRing(3.2, 16), 63.2, H, { top: true });
    add(near, m, mats.masonry, 'coit');
    if (lights) lights.add({ x: b.x, y: b.y + H + 0.5, z: b.z, color: LIGHT.redBright, size: 2.2, period: 0, day: 0.2, minPx: 1.8 });
    return { near, center: new THREE.Vector3(b.x, b.y + 30, b.z), radius: 40, nearDist: 1e9, hideDist: 30000 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: H }, shapes, build };
}

// ==========================================================================================
// Sutro Tower (298 m three-legged antenna mast, red/white bands)
// ==========================================================================================
function sutroLegs(b) {
  // leg azimuths: one leg due west, the others ±120°
  const legs = [];
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + (i * 2 * Math.PI) / 3; // world angle from +X
    legs.push({ ux: Math.cos(a), uz: Math.sin(a) });
  }
  const r = (y) => (y <= 170 ? 27.8 + ((10.6 - 27.8) * y) / 170 : 10.6 + ((17.8 - 10.6) * (y - 170)) / 62);
  return { legs, r, x: b.x, z: b.z };
}

export function sutro(ctx) {
  const d = BD.sutro;
  const b = base(ctx, d.pos, 0, d.ground, 28);
  const H = d.height;
  const L = sutroLegs(b);
  const shapes = new ShapeSet([], 30);
  for (const lg of L.legs) {
    const pts = [0, 170, 232].map((y) => [b.x + lg.ux * L.r(y), b.y + y, b.z + lg.uz * L.r(y)]);
    shapes.add(capsule(...pts[0], ...pts[1], 2.2));
    shapes.add(capsule(...pts[1], ...pts[2], 2.2));
    shapes.add(capsule(pts[2][0], b.y + 232, pts[2][2], pts[2][0], b.y + H, pts[2][2], 1.4));
  }
  shapes.add(cylinder(b.x, b.z, b.y + 226, b.y + 233, 21));
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const p = new MeshBuilder();
    const lat = new MeshBuilder({ lattice: true });
    const RED = 0xbf4e3b;
    const WHITE = 0xe9e9df;
    const band = (y) => (Math.floor(y / 26) % 2 === 0 ? WHITE : RED);
    const legPt = (lg, y) => [b.x + lg.ux * L.r(y), b.y + y, b.z + lg.uz * L.r(y)];
    // legs: lattice box segments with alternating colour bands
    for (const lg of L.legs) {
      for (let y = 0; y < 232; y += 26) {
        const y1 = Math.min(232, y + 26);
        const a = legPt(lg, y);
        const c = legPt(lg, y1);
        p.color(band(y)).glow(0.15);
        // chords (4 corner members) as thin beams + lattice faces
        const dirx = c[0] - a[0];
        const dirz = c[2] - a[2];
        const len = Math.hypot(dirx, c[1] - a[1], dirz);
        const hw = 1.45;
        // side vector (horizontal, perpendicular to the leg's radial direction)
        const sx = -lg.uz;
        const sz = lg.ux;
        for (const [ss, rr] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ]) {
          const off = [sx * ss * hw + lg.ux * rr * hw, 0, sz * ss * hw + lg.uz * rr * hw];
          p.beam([a[0] + off[0], a[1], a[2] + off[2]], [c[0] + off[0], c[1], c[2] + off[2]], 0.45, 0.45, null, true);
        }
        void len;
        // lattice faces (X bracing) on the 4 sides
        lat.color(band(y)).glow(0.15).lattice(6.5, 2 * hw, 0.22, 1);
        for (const [fx, fz, px, pz] of [
          [sx, sz, lg.ux, lg.uz],
          [lg.ux, lg.uz, sx, sz],
        ]) {
          for (const sgn of [-1, 1]) {
            const o = [fx * sgn * hw, fz * sgn * hw];
            const q0 = [a[0] + o[0] - px * hw, a[1], a[2] + o[1] - pz * hw];
            const q1 = [a[0] + o[0] + px * hw, a[1], a[2] + o[1] + pz * hw];
            const q2 = [c[0] + o[0] + px * hw, c[1], c[2] + o[1] + pz * hw];
            const q3 = [c[0] + o[0] - px * hw, c[1], c[2] + o[1] - pz * hw];
            const nrm = [fx * sgn, 0, fz * sgn];
            const i0 = lat.vert(...q0, ...nrm, y, 0);
            const i1 = lat.vert(...q1, ...nrm, y, 2 * hw);
            const i2 = lat.vert(...q2, ...nrm, y1, 2 * hw);
            const i3 = lat.vert(...q3, ...nrm, y1, 0);
            // wind consistently with the normal (double-sided lighting uses gl_FrontFacing)
            const ex = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
            const ey = [q3[0] - q0[0], q3[1] - q0[1], q3[2] - q0[2]];
            const gx = ex[1] * ey[2] - ex[2] * ey[1];
            const gz = ex[0] * ey[1] - ex[1] * ey[0];
            if (gx * nrm[0] + gz * nrm[2] >= 0) lat.quadIdx(i0, i1, i2, i3);
            else lat.quadIdx(i0, i3, i2, i1);
          }
        }
      }
    }
    // crossarms / platforms between the legs
    for (const [y0, y1] of [
      [53, 57],
      [112.5, 116.5],
      [165.75, 169.75],
      [196.25, 200.25],
      [228.25, 232.25],
    ]) {
      const ym = (y0 + y1) / 2;
      for (let i = 0; i < 3; i++) {
        const A = legPt(L.legs[i], ym);
        const C = legPt(L.legs[(i + 1) % 3], ym);
        p.color(band(ym)).glow(0.2);
        p.beam(A, C, 1.2, y1 - y0, [0, 1, 0]);
      }
    }
    // top platform + antenna masts (red/white)
    p.color(RED);
    const top = [0, 1, 2].map((i) => legPt(L.legs[i], 232.25));
    for (let i = 0; i < 3; i++) p.beam(top[i], top[(i + 1) % 3], 3.5, 1.2, [0, 1, 0]);
    for (const lg of L.legs) {
      const t0 = legPt(lg, 232.25);
      for (let y = 232.25; y < H; y += 13) {
        const y1 = Math.min(H, y + 13);
        const k = (y - 232) / (H - 232);
        const w = 1.9 - 1.2 * k;
        p.color(Math.floor((y - 232) / 13) % 2 === 0 ? WHITE : RED).glow(0.15);
        p.box(t0[0] - w / 2, y, t0[2] - w / 2, t0[0] + w / 2, y1, t0[2] + w / 2);
      }
      // antenna arrays (small horizontal arms)
      p.color(0x9c9f9d);
      for (let y = 250; y < H - 4; y += 9) p.box(t0[0] - 2.6, y, t0[2] - 0.15, t0[0] + 2.6, y + 0.3, t0[2] + 0.15);
    }
    // concrete footings
    p.color(0xb0aca2);
    for (const lg of L.legs) {
      const f0 = legPt(lg, 0);
      p.box(f0[0] - 4, b.y - 4, f0[2] - 4, f0[0] + 4, b.y + 1.5, f0[2] + 4);
    }
    add(near, p, mats.paint, 'sutro');
    add(near, lat, mats.lattice, 'sutro-lattice');
    if (lights) {
      for (const lg of L.legs) {
        const t0 = legPt(lg, H);
        lights.aviation(t0[0], t0[1] + 0.6, t0[2], { phase: 0, size: 3.4 });
        for (const y of [57, 116.5, 169.75, 200.25, 232.25]) {
          const q = legPt(lg, y);
          lights.add({ x: q[0], y: q[1] + 0.5, z: q[2], color: LIGHT.redBright, size: 2.6, period: y > 200 ? 1.6 : 0, phase: 0, duty: 0.45, day: 0.3, minPx: 2 });
        }
      }
    }
    return { near, center: new THREE.Vector3(b.x, b.y + 150, b.z), radius: 160, nearDist: 1e9 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: H }, shapes, build };
}

// ==========================================================================================
// San Francisco City Hall (Beaux-Arts, dome 94 m with gilded lantern)
// ==========================================================================================
export function cityHall(ctx) {
  const d = BD.cityHall;
  const b = base(ctx, d.pos, d.rotDeg, d.ground, 30);
  const shapes = new ShapeSet([
    obb(b.x, b.y + 15, b.z, d.L / 2, 17, d.W / 2, b.rot),
    cylinder(b.x, b.z, b.y + 30, b.y + 75, 20, 13),
    cylinder(b.x, b.z, b.y + 75, b.y + d.domeTop, 3, 1),
  ]);
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    const dome = new MeshBuilder();
    m.setPlacement(b.x, b.y, b.z, b.rot);
    dome.setPlacement(b.x, b.y, b.z, b.rot);
    const STONE = 0xdad6cb;
    m.color(STONE).glow(0.85);
    const hl = d.L / 2;
    const hw = d.W / 2;
    // main block with a rusticated base, colonnaded upper floors, cornice and attic
    m.box(-hl, -3, -hw, hl, 8, hw);
    m.color(0xd2cdc1);
    m.box(-hl + 1.5, 8, -hw + 1.5, hl - 1.5, 25, hw - 1.5);
    m.color(STONE);
    // giant order columns along the long facades (engaged)
    for (let x = -hl + 5; x <= hl - 5; x += 4.2) {
      for (const sgn of [-1, 1]) {
        m.box(x - 0.6, 8, sgn * (hw - 1.5) - 0.8, x + 0.6, 25, sgn * (hw - 1.5) + 0.8, 'tb');
      }
    }
    for (let z = -hw + 5; z <= hw - 5; z += 4.2) {
      for (const sgn of [-1, 1]) m.box(sgn * (hl - 1.5) - 0.8, 8, z - 0.6, sgn * (hl - 1.5) + 0.8, 25, z + 0.6, 'tb');
    }
    m.box(-hl - 0.6, 25, -hw - 0.6, hl + 0.6, 27.5, hw + 0.6);
    m.box(-hl + 1, 27.5, -hw + 1, hl - 1, 31, hw - 1);
    // central pavilions (porticos) on the long sides
    for (const sgn of [-1, 1]) m.box(-14, -3, sgn * hw - 0.1 - (sgn > 0 ? 0 : 3.5), 14, 33, sgn * hw + (sgn > 0 ? 3.5 : 0));
    // rotunda base, drum with colonnade, dome, lantern
    m.box(-19.6, 25, -19.6, 19.6, 40, 19.6);
    m.color(0xe0dcd2);
    m.prism(regularRing(17.4, 32), 40, 42, { top: true });
    m.color(STONE);
    m.prism(regularRing(15.2, 32), 42, 56, { top: false });
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const x = 16.6 * Math.cos(a);
      const z = -16.6 * Math.sin(a);
      m.cylinder(x, z, 0.75, 0.68, 42, 55.2, 8, { top: false });
    }
    m.prism(regularRing(17.2, 32), 55.2, 57.5, { top: true });
    m.prism(regularRing(15.2, 32), 57.5, 60.5, { top: true });
    // dome (slightly pointed) with gilded ribs
    const prof = [];
    for (let i = 0; i <= 12; i++) {
      const t = (i / 12) * (Math.PI / 2);
      prof.push([13.8 * Math.cos(t), 60.5 + 15.5 * Math.sin(t) ** 0.9]);
    }
    prof[prof.length - 1][0] = 2.4;
    dome.color(0x5b6d70).glow(0.6);
    dome.lathe(prof, 32);
    dome.color(0xc9a24a).glow(1.0);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const pts = prof.map(([r, y]) => [(r + 0.12) * Math.cos(a), y, -(r + 0.12) * Math.sin(a)]);
      for (let k = 0; k < pts.length - 1; k++) dome.beam(pts[k], pts[k + 1], 0.35, 0.3, null, true);
    }
    // lantern: small drum with columns, gilded cupola and finial
    dome.color(STONE).glow(0.9);
    dome.prism(regularRing(3.2, 16), 75.5, 77, { top: true });
    dome.prism(regularRing(2.4, 16), 77, 82, { top: false });
    dome.color(0xc9a24a).glow(1.0);
    dome.lathe(
      [
        [2.9, 82],
        [2.6, 83.5],
        [1.6, 86.5],
        [0.6, 88.5],
        [0.35, 90],
        [0.6, 91],
        [0.05, 93],
      ],
      16,
    );
    add(near, m, mats.masonry, 'cityhall');
    add(near, dome, mats.paint, 'cityhall-dome');
    if (lights) lights.add({ x: b.x, y: b.y + 93.5, z: b.z, color: LIGHT.redBright, size: 1.8, day: 0.1, minPx: 1.6 });
    return { near, center: new THREE.Vector3(b.x, b.y + 40, b.z), radius: 90, nearDist: 1e9, hideDist: 30000 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: d.domeTop }, shapes, build };
}

// ==========================================================================================
// Ferry Building (1898; 75 m clock tower)
// ==========================================================================================
export function ferryBuilding(ctx) {
  const d = BD.ferryBuilding;
  const b = base(ctx, d.pos, d.rotDeg, d.ground, 30);
  const tp = toXZ(BD.ferryTower);
  const shapes = new ShapeSet([obb(b.x, b.y + 8, b.z, d.L / 2, 10, d.W / 2, b.rot), obb(tp.x, b.y + 38, tp.z, 6, 38, 6, b.rot)]);
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    const roof = new MeshBuilder();
    const glowB = new MeshBuilder();
    m.setPlacement(b.x, b.y, b.z, b.rot);
    roof.setPlacement(b.x, b.y, b.z, b.rot);
    const hl = d.L / 2;
    const hw = d.W / 2;
    const STONE = 0xd4ccba;
    m.color(STONE).glow(0.5);
    m.box(-hl, -2, -hw, hl, 13.5, hw);
    m.color(0xc7bfad);
    m.box(-hl - 0.4, 13.5, -hw - 0.4, hl + 0.4, 14.6, hw + 0.4);
    // arcade: arched windows as recessed dark bays along the long facades
    m.color(0x55524c).glow(0.3);
    for (let x = -hl + 4; x < hl - 3; x += 5.6) {
      for (const sgn of [-1, 1]) m.box(x - 1.7, 1.2, sgn * hw - (sgn > 0 ? 0.25 : -0.05) - 0.1, x + 1.7, 9.5, sgn * hw + (sgn > 0 ? 0.05 : -0.25) + 0.1, 'tb');
    }
    // roof: long hipped roof (dark slate) + skylight ridge
    roof.color(0x6d7072).glow(0.1);
    roof.loft(rectRing(0, 0, hl, hw), 14.6, rectRing(0, 0, hl - 12, 6), 21, { top: true });
    roof.color(0xa9b3b6);
    roof.box(-hl + 14, 21, -3, hl - 14, 22.2, 3);
    // clock tower (offset toward the Embarcadero side)
    const [tox, toz] = [tp.x - b.x, tp.z - b.z];
    const c = Math.cos(-b.rot);
    const s = Math.sin(-b.rot);
    const lx = tox * c + toz * s;
    const lz = -tox * s + toz * c;
    const stage = (h0, h1, half, col = STONE) => {
      m.color(col).glow(1.0);
      m.box(lx - half, h0, lz - half, lx + half, h1, lz + half);
    };
    stage(-2, 43.5, 5.8);
    stage(43.5, 45, 6.3, 0xc9c1af);
    stage(45, 50.5, 5.3);
    stage(50.5, 54.2, 4.4);
    stage(54.2, 60.5, 3.3);
    stage(60.5, 64.5, 2.5);
    stage(64.5, 68.2, 2.05);
    m.color(0xd8d0bf).glow(1.0);
    m.cylinder(lx, lz, 1.9, 0.2, 68.2, 73.5, 12);
    m.color(0x8e8f8c);
    m.cylinder(lx, lz, 0.18, 0.1, 73.5, 83, 6);
    // arched openings of the tower stages (dark)
    m.color(0x2f2d2a).glow(0.2);
    for (const [y0, y1, hw2, w] of [
      [51, 53.8, 4.45, 1.2],
      [55, 59.8, 3.35, 0.9],
    ]) {
      for (const [ax, az] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const cx = lx + ax * hw2;
        const cz = lz + az * hw2;
        m.box(cx - (az ? w : 0.06), y0, cz - (ax ? w : 0.06), cx + (az ? w : 0.06), y1, cz + (ax ? w : 0.06));
      }
    }
    // clock faces (lit at night)
    glowB.setPlacement(b.x, b.y, b.z, b.rot);
    glowB.color(0xfff1d0);
    for (const [ax, az] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const cx = lx + ax * 5.36;
      const cz = lz + az * 5.36;
      const ring = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ring.push([Math.cos(a) * 2.1, Math.sin(a) * 2.1]);
      }
      for (let i = 0; i < 16; i++) {
        const p0 = ring[i];
        const p1 = ring[(i + 1) % 16];
        const P = (p) => (ax ? [cx, 47.8 + p[1], cz + p[0] * ax] : [cx - p[0] * az, 47.8 + p[1], cz]);
        glowB.quad(P([0, 0]), P(p0), P(p1), P([0, 0]));
      }
    }
    add(near, m, mats.masonry, 'ferry');
    add(near, roof, mats.paint, 'ferry-roof');
    const clocks = add(near, glowB, mats.glow, 'ferry-clocks');
    if (clocks) clocks.material = mats.glow;
    if (lights) {
      lights.add({ x: tp.x, y: b.y + 83.4, z: tp.z, color: LIGHT.redBright, size: 1.6, day: 0.1, minPx: 1.5 });
      // festoon lights along the roofline
      for (let x = -hl + 3; x <= hl - 3; x += 7) {
        for (const sgn of [-1, 1]) {
          const [ox, oz] = rotXZ(x, sgn * (hw + 0.5), b.rot);
          lights.add({ x: b.x + ox, y: b.y + 14.8, z: b.z + oz, color: [1.6, 1.4, 1.05], size: 1.2, day: 0, minPx: 1.0 });
        }
      }
    }
    return { near, center: new THREE.Vector3(b.x, b.y + 20, b.z), radius: 110, nearDist: 1e9, hideDist: 25000 };
  };
  return { info: { x: tp.x, y: b.y, z: tp.z, height: d.towerTop }, shapes, build };
}

// ==========================================================================================
// Palace of Fine Arts (rotunda + curved peristyle around the lagoon)
// ==========================================================================================
export function palaceOfFineArts(ctx) {
  const d = BD.palaceOfFineArts;
  const b = base(ctx, d.pos, 0, d.ground, 25);
  const shapes = new ShapeSet([cylinder(b.x, b.z, b.y - 2, b.y + 40, 20, 18), cylinder(b.x, b.z, b.y + 40, b.y + d.domeTop, 16, 3)]);
  // colonnade arc: centred on the lagoon east of the rotunda
  const arcC = { x: b.x + 95, z: b.z };
  const arcR = 95;
  for (let a = 115; a <= 245; a += 10) {
    const r = a * DEG;
    shapes.add(cylinder(arcC.x + arcR * Math.cos(r), arcC.z - arcR * Math.sin(r), b.y - 2, b.y + 16, 7));
  }
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    const dome = new MeshBuilder();
    const OCHRE = 0xd6aa82;
    m.setPlacement(b.x, b.y, b.z, 0);
    dome.setPlacement(b.x, b.y, b.z, 0);
    m.color(OCHRE).glow(0.9);
    // 8 column clusters with entablature, open rotunda
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = 21.5 * Math.cos(a);
      const z = -21.5 * Math.sin(a);
      for (const k of [-1, 0, 1]) {
        const aa = a + k * 0.09;
        m.cylinder(21.5 * Math.cos(aa), -21.5 * Math.sin(aa), 1.1, 0.95, 0, 21, 10, { top: false });
      }
      m.box(x - 3.2, 21, z - 3.2, x + 3.2, 25.5, z + 3.2);
      // corner sculpture boxes (the "weeping women" planters) on top
      m.box(x - 1.6, 25.5, z - 1.6, x + 1.6, 36, z + 1.6);
    }
    m.color(0xcf9f78);
    m.prism(regularRing(24.6, 8, Math.PI / 8), 25, 28.5, { top: true, bottom: true });
    m.prism(regularRing(19.2, 8, Math.PI / 8), 28.5, 40, { top: false });
    m.color(0xc89770);
    m.prism(regularRing(19.8, 8, Math.PI / 8), 38.5, 40.5, { top: true });
    // dome
    const prof = [];
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * (Math.PI / 2);
      prof.push([16.2 * Math.cos(t), 40.5 + 9.5 * Math.sin(t)]);
    }
    prof[prof.length - 1][0] = 0.01;
    dome.color(0xc6835c).glow(0.8);
    dome.lathe(prof, 24);
    // peristyle: columns along the arc + entablature
    const arcLocal = { x: arcC.x - b.x, z: 0 };
    m.color(OCHRE).glow(0.7);
    for (let a = 112; a <= 248; a += 2.6) {
      const r = a * DEG;
      for (const rr of [arcR - 3.2, arcR + 3.2]) {
        const x = arcLocal.x + rr * Math.cos(r);
        const z = -rr * Math.sin(r);
        if (Math.hypot(x, z) < 30) continue;
        m.cylinder(x, z, 0.65, 0.55, 0, 12.5, 6, { top: false });
      }
    }
    // entablature as short beams between arc points
    for (let a = 112; a < 248; a += 4) {
      const r0 = a * DEG;
      const r1 = (a + 4) * DEG;
      const p0 = [arcLocal.x + arcR * Math.cos(r0), 13.5, -arcR * Math.sin(r0)];
      const p1 = [arcLocal.x + arcR * Math.cos(r1), 13.5, -arcR * Math.sin(r1)];
      if (Math.hypot(p0[0], p0[2]) < 30) continue;
      m.beam(p0, p1, 8.2, 2.2, [0, 1, 0]);
    }
    add(near, m, mats.masonry, 'pfa');
    add(near, dome, mats.masonry, 'pfa-dome');
    void lights;
    return { near, center: new THREE.Vector3(b.x + 40, b.y + 20, b.z), radius: 140, nearDist: 1e9, hideDist: 22000 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: d.domeTop }, shapes, build };
}

// ==========================================================================================
// Oracle Park (Giants ballpark) and Chase Center (Warriors arena)
// ==========================================================================================
export function oraclePark(ctx) {
  const d = BD.oraclePark;
  const ring = ringFromLatLon(FOOTPRINTS.oraclePark);
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
  const cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const g0 = groundAt(ctx, cx, cz, d.ground);
  const shapes = new ShapeSet([cylinder(cx, cz, g0 - 2, g0 + 30, 120)]);
  // home plate toward the west corner (3rd St & King St)
  const home = { x: -0.66, z: 0.75 };
  const hLen = Math.hypot(home.x, home.z);
  const heightAt = (x, z) => {
    const dx = x - cx;
    const dz = z - cz;
    const l = Math.hypot(dx, dz) || 1;
    const dot = (dx * home.x + dz * home.z) / (l * hLen);
    return 9 + 23 * THREE.MathUtils.smoothstep(dot, -0.35, 0.55);
  };
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    const field = new MeshBuilder();
    const steel = new MeshBuilder();
    // outer facade (brick) following the footprint, height varying around the bowl
    const n = ring.length;
    const outer = ring;
    const inner = ring.map(([x, z]) => [cx + (x - cx) * 0.58, cz + (z - cz) * 0.58]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const hA = heightAt(outer[i][0], outer[i][1]);
      const hB = heightAt(outer[j][0], outer[j][1]);
      m.color(0x8f4d3c).glow(0.5);
      m.quad([outer[i][0], g0 - 1, outer[i][1]], [outer[j][0], g0 - 1, outer[j][1]], [outer[j][0], g0 + hB, outer[j][1]], [outer[i][0], g0 + hA, outer[i][1]]);
      // seating bowl: slope from the rim down to the field edge
      m.color(0x39424a).glow(0.3);
      m.quad([outer[i][0], g0 + hA, outer[i][1]], [outer[j][0], g0 + hB, outer[j][1]], [inner[j][0], g0 + 3, inner[j][1]], [inner[i][0], g0 + 3, inner[i][1]]);
      // field wall
      m.color(0x1f4a35);
      m.quad([inner[i][0], g0 + 3, inner[i][1]], [inner[j][0], g0 + 3, inner[j][1]], [inner[j][0], g0 + 0.3, inner[j][1]], [inner[i][0], g0 + 0.3, inner[i][1]]);
    }
    // outer ring faces outward: the ring is CCW so the quads above wind CCW from outside
    field.color(0x3d7a3a).glow(0.0);
    field.cap(inner, g0 + 0.3, true);
    // infield dirt diamond
    const hx = cx + home.x * 0.4 * 100 * 0.58;
    const hz = cz + home.z * 0.4 * 100 * 0.58;
    field.color(0x9a6a45);
    const dia = [
      [hx, hz],
      [hx - home.z * 26 - home.x * 26, hz + home.x * 26 - home.z * 26],
      [hx - home.x * 52, hz - home.z * 52],
      [hx + home.z * 26 - home.x * 26, hz - home.x * 26 - home.z * 26],
    ];
    field.cap(ccwRing(dia), g0 + 0.35, true);
    // light towers around the rim
    const lightTowers = [];
    for (let k = 0; k < n; k += Math.max(1, Math.floor(n / 6))) {
      const [x, z] = outer[k];
      const top = g0 + heightAt(x, z) + 28;
      steel.color(0x2f3336).glow(0.2);
      steel.box(x - 0.8, g0 + heightAt(x, z) - 2, z - 0.8, x + 0.8, top, z + 0.8);
      steel.box(x - 4, top, z - 0.6, x + 4, top + 5, z + 0.6);
      lightTowers.push([x, top + 2.5, z]);
    }
    // the giant Coca-Cola bottle + glove in left field
    const lf = [cx - home.x * 90 + home.z * 60, cz - home.z * 90 - home.x * 60];
    steel.color(0xc0262d).glow(0.5);
    steel.lathe(
      [
        [2.5, g0],
        [3.2, g0 + 4],
        [3.4, g0 + 11],
        [2.6, g0 + 15],
        [1.1, g0 + 20],
        [0.9, g0 + 24],
      ],
      12,
      { cx: lf[0], cz: lf[1] },
    );
    steel.color(0x8a5a3a);
    steel.cylinder(lf[0] + 12, lf[1] + 4, 4.5, 4, g0, g0 + 8, 10);
    add(near, m, mats.masonry, 'oracle');
    add(near, field, mats.masonry, 'oracle-field');
    add(near, steel, mats.paint, 'oracle-steel');
    if (lights) for (const [x, y, z] of lightTowers) lights.add({ x, y, z, color: [1.8, 1.8, 1.7], size: 8, day: 0, minPx: 2.2 });
    return { near, center: new THREE.Vector3(cx, g0 + 20, cz), radius: 150, nearDist: 1e9, hideDist: 22000 };
  };
  return { info: { x: cx, y: g0, z: cz, height: d.height }, shapes, build };
}

export function chaseCenter(ctx) {
  const d = BD.chaseCenter;
  const p = toXZ(d.pos);
  const g0 = groundAt(ctx, p.x, p.z, d.ground);
  const R = d.size / 2 - 4;
  const shapes = new ShapeSet([cylinder(p.x, p.z, g0 - 2, g0 + d.height, R + 2, R - 20)]);
  const build = (mats) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    const glass = new MeshBuilder({ lattice: true });
    m.setPlacement(p.x, g0, p.z, d.rotDeg * DEG);
    glass.setPlacement(p.x, g0, p.z, d.rotDeg * DEG);
    // glazed ground floor, silver fins above, gently domed white roof
    glass.color(0x7a8084).lattice(6, 3, 0.2, 0.08);
    glass.lathe([[R + 1, -1], [R + 1, 8]], 40);
    m.color(0xd9dbd8).glow(0.4);
    m.lathe(
      [
        [R + 1.5, 8],
        [R + 2.2, 18],
        [R + 1.2, 28],
        [R - 3, 33],
        [R - 16, 36.5],
        [R - 40, 38],
        [0.01, 38.2],
      ],
      48,
    );
    add(near, m, mats.masonry, 'chase');
    add(near, glass, mats.glass, 'chase-glass');
    return { near, center: new THREE.Vector3(p.x, g0 + 20, p.z), radius: 90, nearDist: 1e9, hideDist: 20000 };
  };
  return { info: { x: p.x, y: g0, z: p.z, height: d.height }, shapes, build };
}

// ==========================================================================================
// Mount Davidson Cross (31 m concrete cross on the summit)
// ==========================================================================================
export function mtDavidsonCross(ctx) {
  const d = BD.mtDavidsonCross;
  const b = base(ctx, d.pos, 0, d.ground, 4);
  const H = d.height;
  const shapes = new ShapeSet([obb(b.x, b.y + H / 2, b.z, 1.6, H / 2, 1.6, 0), obb(b.x, b.y + 22, b.z, 5.6, 1.6, 1.6, 0.35)]);
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    m.setPlacement(b.x, b.y, b.z, 0.35);
    m.color(0xe6e2d8).glow(1.0);
    m.box(-3.2, -3, -3.2, 3.2, 1.2, 3.2);
    m.box(-1.5, 1.2, -1.5, 1.5, H, 1.5);
    m.box(-5.6, 20.3, -1.5, 5.6, 23.3, 1.5);
    add(near, m, mats.masonry, 'davidson-cross');
    if (lights) lights.add({ x: b.x, y: b.y + H + 0.4, z: b.z, color: LIGHT.redBright, size: 1.6, day: 0.1, minPx: 1.5 });
    return { near, center: new THREE.Vector3(b.x, b.y + 15, b.z), radius: 20, nearDist: 1e9, hideDist: 20000 };
  };
  return { info: { x: b.x, y: b.y, z: b.z, height: H }, shapes, build };
}

// ==========================================================================================
// Fort Point (1861 brick fort under the Golden Gate's south approach)
// ==========================================================================================
export function fortPoint(ctx) {
  const d = BD.fortPoint;
  const ring = ringFromLatLon(FOOTPRINTS.fortPoint);
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
  const cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const g0 = groundMin(ctx, cx, cz, 25, d.ground);
  const shapes = new ShapeSet([obb(cx, g0 + d.height / 2 - 2, cz, d.L / 2, d.height / 2 + 2, d.W / 2, d.rotDeg * DEG)]);
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    m.color(0x8b5242).glow(0.6);
    m.prism(ring, g0 - 3, g0 + d.height - 1.2, { top: true });
    m.color(0x9a9186);
    const coping = ring.map(([x, z]) => [cx + (x - cx) * 1.01, cz + (z - cz) * 1.01]);
    m.prism(coping, g0 + d.height - 1.2, g0 + d.height, { top: true });
    // embrasures: rows of dark openings (3 tiers)
    m.color(0x2e2521).glow(0.1);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const c = ring[(i + 1) % ring.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const ux = (c[0] - a[0]) / len;
      const uz = (c[1] - a[1]) / len;
      const nx = -uz;
      const nz = ux;
      for (let s = 3; s < len - 2; s += 4.2) {
        for (const y of [2.2, 6.4, 10.4]) {
          const x0 = a[0] + ux * s + nx * 0.05;
          const z0 = a[1] + uz * s + nz * 0.05;
          m.quad([x0, g0 + y, z0], [x0 + ux * 1.1, g0 + y, z0 + uz * 1.1], [x0 + ux * 1.1, g0 + y + 1.6, z0 + uz * 1.1], [x0, g0 + y + 1.6, z0]);
        }
      }
    }
    // Fort Point Light (small iron tower on the parapet)
    const [lx, lz] = [cx - 17, cz + 6];
    m.color(0xeeeeea).glow(0.8);
    m.prism(regularRing(1.6, 6), g0 + d.height, g0 + d.height + 7, { top: true });
    m.color(0x2c2c2c);
    m.prism(regularRing(1.2, 8), g0 + d.height + 7, g0 + d.height + 9, { top: true });
    void lx;
    void lz;
    add(near, m, mats.masonry, 'fortpoint');
    if (lights) lights.add({ x: cx, y: g0 + d.height + 8, z: cz, color: LIGHT.warm, size: 2, day: 0, minPx: 1.3 });
    return { near, center: new THREE.Vector3(cx, g0 + 8, cz), radius: 60, nearDist: 1e9, hideDist: 15000 };
  };
  return { info: { x: cx, y: g0, z: cz, height: d.height }, shapes, build };
}

// ==========================================================================================
// Alcatraz (cellhouse, lighthouse, water tower, ruins, powerhouse chimney)
// ==========================================================================================
export function alcatraz(ctx) {
  const d = BD.alcatraz;
  const c = toXZ(d.pos);
  const parts = ALCATRAZ_BUILDINGS.map((bd) => {
    const ring = ringFromLatLon(bd.poly);
    const x = ring.reduce((a, p) => a + p[0], 0) / ring.length;
    const z = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    const r = Math.max(...ring.map((p) => Math.hypot(p[0] - x, p[1] - z)));
    const g = groundMin(ctx, x, z, r * 0.7, d.ground);
    return { ...bd, ring, x, z, r, g };
  });
  const lh = toXZ(ALCATRAZ_LIGHTHOUSE);
  const lhG = groundAt(ctx, lh.x, lh.z, 38);
  const wt = toXZ(ALCATRAZ_WATER_TOWER);
  const wtG = groundAt(ctx, wt.x, wt.z, 18);
  const ch = toXZ(ALCATRAZ_CHIMNEY);
  const chG = groundAt(ctx, ch.x, ch.z, 4);
  const shapes = new ShapeSet([], 40);
  for (const p of parts) shapes.add(cylinder(p.x, p.z, p.g - 3, p.g + p.h, p.r * 0.85));
  shapes.add(cylinder(lh.x, lh.z, lhG, lhG + 26.5, 2.6));
  shapes.add(cylinder(wt.x, wt.z, wtG, wtG + 28, 6.2));
  shapes.add(cylinder(ch.x, ch.z, chG, chG + 33, 2.2));
  const build = (mats, lights) => {
    const near = new THREE.Group();
    const m = new MeshBuilder();
    const steel = new MeshBuilder();
    for (const p of parts) {
      const wall = p.name === 'Building 64' ? 0xd9cdb2 : p.ruin ? 0xa9998a : 0xd3cbbb;
      m.color(wall).glow(p.ruin ? 0.05 : 0.35);
      if (p.ruin) {
        // roofless shell: outer walls + inner face, no roof
        m.prism(p.ring, p.g - 3, p.g + p.h, { top: false });
        const inner = p.ring.map(([x, z]) => [p.x + (x - p.x) * 0.9, p.z + (z - p.z) * 0.9]).reverse();
        m.prism(inner, p.g - 3, p.g + p.h - 0.3, { top: false });
        m.color(0x6e6153);
        const cap = p.ring.map(([x, z]) => [p.x + (x - p.x) * 0.95, p.z + (z - p.z) * 0.95]);
        m.cap(cap, p.g + 0.2, true);
      } else {
        m.prism(p.ring, p.g - 3, p.g + p.h, { top: true });
        // roof cap (slightly darker) and window band hints
        m.color(0x8c8a84);
        const cap = p.ring.map(([x, z]) => [p.x + (x - p.x) * 0.97, p.z + (z - p.z) * 0.97]);
        m.prism(cap, p.g + p.h, p.g + p.h + 0.8, { top: true });
      }
    }
    // lighthouse: white tapered tower + lantern
    m.color(0xefece4).glow(1.0);
    m.prism(regularRing(2.4, 8), lhG, lhG + 3, { top: true });
    m.loft(regularRing(1.9, 8), lhG + 3, regularRing(1.5, 8), lhG + 22, { top: true });
    m.color(0x2d2f30).glow(0.3);
    m.prism(regularRing(1.8, 8), lhG + 22, lhG + 22.6, { top: true });
    m.color(0xdfe8ea).glow(1.2);
    m.prism(regularRing(1.25, 8), lhG + 22.6, lhG + 24.8, { top: false });
    m.color(0x2d2f30);
    m.loft(regularRing(1.45, 8), lhG + 24.8, regularRing(0.3, 8), lhG + 26.4, { top: true });
    // water tower: tank on steel legs
    steel.color(0xc9c2b4).glow(0.3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      steel.beam([wt.x + 6.2 * Math.cos(a), wtG - 1, wt.z + 6.2 * Math.sin(a)], [wt.x + 4.6 * Math.cos(a), wtG + 18, wt.z + 4.6 * Math.sin(a)], 0.5, 0.5, null);
    }
    steel.lathe(
      [
        [5.2, wtG + 17.5],
        [5.4, wtG + 18.5],
        [5.4, wtG + 25.5],
        [4.2, wtG + 27.2],
        [0.3, wtG + 28.2],
      ],
      16,
      { cx: wt.x, cz: wt.z },
    );
    // powerhouse smokestack
    m.color(0x8a5a47).glow(0.3);
    m.cylinder(ch.x, ch.z, 1.9, 1.4, chG, chG + 33, 12, { top: true });
    add(near, m, mats.masonry, 'alcatraz');
    add(near, steel, mats.paint, 'alcatraz-steel');
    if (lights) {
      // rotating beacon (white flash every 5 s) + warm dock lights
      lights.add({ x: lh.x, y: lhG + 23.7, z: lh.z, color: [2.4, 2.35, 2.2], size: 7, period: 5, phase: 0, duty: 0.12, day: 0.05, minPx: 3 });
      for (const p of parts) if (!p.ruin && p.h > 7) lights.add({ x: p.x, y: p.g + p.h + 1, z: p.z, color: LIGHT.warm, size: 2.5, day: 0, minPx: 1.1 });
    }
    return { near, center: new THREE.Vector3(c.x, 30, c.z), radius: 260, nearDist: 1e9, hideDist: 30000 };
  };
  return { info: { x: c.x, y: 0, z: c.z, height: 41 }, shapes, build };
}
