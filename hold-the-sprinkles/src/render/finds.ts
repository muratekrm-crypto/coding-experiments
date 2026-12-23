// Finds on the glaze (docs/SPEC.md, "Finds"): each uncovered find lies where
// it was hidden, a small model of the object itself, with a glint over it that
// shows within the glint range (the same distance at which the rules mark it
// seen, sim/finds.ts). The Hair has no glint and is drawn as thin as a hair.
// When one is picked up it rises and turns (unless motion is reduced) and is
// put away. Everything here reads state and plays events; nothing decides.
//
// Models are made with the mesh builder, lying on the glaze with z up, about
// the size of a few sprinkles. The Lost & Found shelf at the Pass shows the
// same models, each find picked up standing in its own place on the boards
// with a manila label below it (each as large as its place allows, the flat
// ones leaning back so their face is seen, the Hair taped to a white card).
// All of it is made once, a find a frame from the title's first frame on, so
// that uncovering a find or picking one up makes nothing in the middle of play
// (D466): it only changes which of it is drawn.

import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, Group, Matrix4, Mesh, RawShaderMaterial, Vector3, type IUniform } from 'three';
import { FINDS } from '../content/finds.ts';
import { passProp } from '../content/pass.ts';
import { findDist, findU, findV } from '../sim/finds.ts';
import { R_MAJOR, R_TUBE, surfacePoint } from '../sim/geom.ts';
import { FIND_OUT, FIND_TAKEN, type Sim } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder, wire } from './build.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { wrapOnto } from './pass.ts';
import { standAt } from './placed.ts';
import { makeSolidMaterial } from './solid.ts';

const CHROME = '#C9CED6';
const GOLD = '#E3B341';
const BRASS = '#C9A24A';
const PAPER = '#FBF7EE';
const INK = '#2A1712';
const CHERRY = '#D7263D';
const TEAL = '#1F7A78';
const BUTTER = '#FFD25A';

/** Points along an arc in the plane z = h, from angle a0 to a1 (radians), n steps. */
function arc(cx: number, cy: number, rad: number, a0: number, a1: number, n: number, h: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, h]);
  }
  return out;
}

/** A flat slab from z0 to z1 over a polygon (counter-clockwise, star-shaped about its mean point). */
function slab(b: MeshBuilder, pts: readonly (readonly number[])[], z0: number, z1: number): void {
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p[0];
    cy += p[1];
  }
  cx /= pts.length;
  cy /= pts.length;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    b.tri(cx, cy, z1, x0, y0, z1, x1, y1, z1);
    b.tri(cx, cy, z0, x1, y1, z0, x0, y0, z0);
    b.quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]);
  }
}

/** A small square dot on a face: centre (x, y, z) on the face, normal axis and sign. */
function pip(b: MeshBuilder, x: number, y: number, z: number, axis: 0 | 1 | 2, size: number): void {
  const t = 0.004;
  b.box(x, y, z, axis === 0 ? t : size, axis === 1 ? t : size, axis === 2 ? t : size);
}

/** Lying down: the builder's local z axis along +x, its axis `h` above the glaze. */
function lieDown(b: MeshBuilder, x: number, h: number): MeshBuilder {
  return b.push().translate(x, 0, h).rotate(1, Math.PI / 2);
}

/** Every find's model, by id: the object lying on the glaze, z up, centred on the origin. */
export const FIND_MODELS: Readonly<Record<string, (b: MeshBuilder) => void>> = {
  birthdayCandle(b) {
    lieDown(b, -0.2, 0.03);
    for (let i = 0; i < 8; i++) b.color(i % 2 === 0 ? '#FF8FB8' : '#FFF6E8', 0.35).cyl(0, 0, i * 0.05, (i + 1) * 0.05, 0.03, 12);
    b.color(INK, 0.2).cyl(0, 0, 0.4, 0.43, 0.005, 6);
    b.pop();
  },
  contactLens(b) {
    b.color('#A8DDEB', 0.78).lathe(
      [
        [0.105, 0.0],
        [0.1, 0.012],
        [0.08, 0.03],
        [0.045, 0.042],
        [0.0, 0.046],
      ],
      20,
    );
  },
  raisin(b) {
    b.color('#4A2433', 0.5)
      .push()
      .translate(0, 0, 0.04)
      .scale(1.4, 1, 0.7)
      .sphere(0, 0, 0, 0.06, 10, 6)
      .pop();
    b.color('#3A1A28', 0.45).sphere(0.05, 0.02, 0.035, 0.035, 8, 5).sphere(-0.05, -0.015, 0.035, 0.038, 8, 5);
  },
  button(b) {
    b.color('#E8DCC0', 0.5).lathe(
      [
        [0.11, 0.0],
        [0.11, 0.02],
        [0.1, 0.026],
        [0.085, 0.022],
        [0.0, 0.018],
      ],
      24,
    );
    b.color(INK, 0.2);
    for (const [x, y] of [
      [-0.025, -0.025],
      [0.025, -0.025],
      [0.025, 0.025],
      [-0.025, 0.025],
    ])
      b.cyl(x, y, 0.012, 0.0215, 0.012, 8);
  },
  fortuneSlip(b) {
    b.color(PAPER, 0.15).box(0, 0, 0.003, 0.34, 0.075, 0.004);
    b.color('#B23A3A', 0.1).box(-0.06, 0, 0.0055, 0.16, 0.012, 0.001).box(0.075, 0, 0.0055, 0.07, 0.012, 0.001);
  },
  paperUmbrella(b) {
    lieDown(b, -0.18, 0.036);
    b.color('#E8D2A6', 0.2).cyl(0, 0, 0, 0.38, 0.006, 6);
    b.color('#FF5FA2', 0.2).lathe(
      [
        [0.006, 0.2],
        [0.036, 0.235],
        [0.03, 0.33],
        [0.006, 0.35],
      ],
      10,
    );
    b.color(BUTTER, 0.2).lathe(
      [
        [0.03, 0.33],
        [0.022, 0.343],
        [0.006, 0.352],
      ],
      10,
    );
    b.pop();
  },
  guitarPick(b) {
    const pts: number[][] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      // a rounded triangle, one corner sharper: the tip points along -x
      const r = 0.12 * (1 + 0.16 * Math.cos(3 * (a - Math.PI))) * (1 + 0.1 * Math.cos(a - Math.PI));
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    b.color('#E36A2E', 0.6);
    slab(b, pts, 0, 0.012);
  },
  tinyScrew(b) {
    lieDown(b, -0.075, 0.02);
    const prof: [number, number][] = [[0.0, 0.0]];
    for (let i = 0; i <= 12; i++) prof.push([i % 2 === 0 ? 0.009 : 0.013, 0.004 + i * 0.0085]);
    b.color(CHROME, 0.92).lathe(prof, 10, false);
    b.lathe(
      [
        [0.012, 0.106],
        [0.028, 0.11],
        [0.028, 0.12],
        [0.02, 0.13],
        [0.0, 0.132],
      ],
      14,
    );
    b.color('#5A5F66', 0.4).box(0, 0, 0.131, 0.05, 0.007, 0.006);
    b.pop();
  },
  scratchCard(b) {
    b.color('#FFD25A', 0.3).box(0, 0, 0.0025, 0.36, 0.24, 0.005);
    b.color(CHERRY, 0.3).box(-0.15, 0, 0.0055, 0.04, 0.22, 0.002);
    b.color('#B8BCC4', 0.85).box(0.03, 0, 0.0055, 0.22, 0.13, 0.002);
    // scratched off: three of the same, which is how it won
    b.color(CHERRY, 0.4);
    for (const x of [-0.04, 0.03, 0.1]) b.cyl(x, 0, 0.006, 0.0075, 0.024, 10);
  },
  die(b) {
    const s = 0.18;
    const h = s / 2;
    b.color('#FAFAF7', 0.45).box(0, 0, h, s, s, s);
    b.color(INK, 0.3);
    const q = 0.045;
    const ps = 0.03;
    // six on top
    for (const x of [-q, q]) for (const y of [-0.05, 0, 0.05]) pip(b, x, y, s, 2, ps);
    // three on +x, two on +y, four on -x, five on -y
    for (const k of [-1, 0, 1]) pip(b, h, k * q, h + k * q, 0, ps);
    for (const k of [-1, 1]) pip(b, k * q, h, h + k * q, 1, ps);
    for (const y of [-q, q]) for (const z of [-q, q]) pip(b, -h, y, h + z, 0, ps);
    for (const [x, z] of [
      [-q, -q],
      [q, -q],
      [0, 0],
      [-q, q],
      [q, q],
    ])
      pip(b, x, -h, h + z, 1, ps);
  },
  pearlEarring(b) {
    b.color('#F4EFE6', 0.75).sphere(0.02, 0, 0.055, 0.055, 14, 9);
    b.color(GOLD, 0.92).sphere(-0.03, 0, 0.08, 0.012, 8, 4);
    // the hook, curling down from the cap onto the glaze
    wire(
      b,
      [
        [-0.035, 0, 0.075],
        [-0.07, 0, 0.06],
        [-0.1, 0.01, 0.035],
        [-0.115, 0.03, 0.012],
        [-0.11, 0.055, 0.005],
        [-0.09, 0.07, 0.005],
      ],
      0.004,
    );
  },
  bottleCap(b) {
    const teeth = 21;
    b.color('#A82A33', 0.6);
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = (i / (teeth * 2)) * Math.PI * 2;
      const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
      const r0 = i % 2 === 0 ? 0.125 : 0.112;
      const r1 = i % 2 === 0 ? 0.112 : 0.125;
      b.quad(
        [Math.cos(a0) * r0, Math.sin(a0) * r0, 0],
        [Math.cos(a1) * r1, Math.sin(a1) * r1, 0],
        [Math.cos(a1) * 0.11, Math.sin(a1) * 0.11, 0.035],
        [Math.cos(a0) * 0.11, Math.sin(a0) * 0.11, 0.035],
      );
    }
    b.color('#C8323C', 0.7).lathe(
      [
        [0.11, 0.035],
        [0.095, 0.04],
        [0.0, 0.041],
      ],
      teeth * 2,
      false,
    );
    b.color('#FAFAF7', 0.4).lathe(
      [
        [0.06, 0.0418],
        [0.045, 0.0418],
      ],
      24,
      false,
    );
  },
  appointmentCard(b) {
    b.color(PAPER, 0.15).box(0, 0, 0.002, 0.34, 0.21, 0.004);
    b.color(TEAL, 0.3).box(0, 0.075, 0.0045, 0.34, 0.05, 0.001);
    b.color('#8A8A8A', 0.1);
    for (const [y, w] of [
      [0.015, 0.24],
      [-0.025, 0.18],
      [-0.065, 0.22],
    ])
      b.box(-0.03 + (0.24 - w) / -2, y, 0.0045, w, 0.012, 0.001);
  },
  paperclip(b) {
    const h = 0.005;
    const pts: number[][] = [[0.08, -0.015, h]];
    pts.push(...arc(-0.07, 0, 0.015, -Math.PI / 2, -Math.PI * 1.5, 6, h));
    pts.push(...arc(0.1, 0.04, 0.025, -Math.PI / 2, Math.PI * 0.85, 10, h));
    // half as large again: a wire this thin is lost at a step's distance
    b.color(CHROME, 0.92).push().scale(1.5, 1.5, 1.5);
    wire(b, pts, 0.005);
    b.pop();
  },
  marble(b) {
    b.color('#3FA3E0', 0.8).sphere(0, 0, 0.1, 0.1, 16, 10);
    b.color('#FFD25A', 0.6).push().translate(0, 0, 0.1).rotate(0, 0.6).scale(1.02, 0.22, 1.02).sphere(0, 0, 0, 0.1, 16, 6).pop();
  },
  seashell(b) {
    const n = 14;
    const hx = -0.1;
    const lo = (-65 * Math.PI) / 180;
    const hi = (65 * Math.PI) / 180;
    const inner: number[][] = [];
    const outer: number[][] = [];
    for (let j = 0; j <= 2 * n; j++) {
      const a = lo + ((hi - lo) * j) / (2 * n);
      const rib = j % 2 === 1 ? 0.01 : 0;
      inner.push([hx + 0.1 * Math.cos(a), 0.1 * Math.sin(a), 0.045 + rib]);
      outer.push([hx + 0.2 * Math.cos(a), 0.2 * Math.sin(a), 0.004 + rib * 0.6]);
    }
    b.color('#F4B89A', 0.35);
    for (let j = 0; j < 2 * n; j++) {
      const p = inner[j];
      const q = inner[j + 1];
      b.tri(hx, 0, 0.02, p[0], p[1], p[2], q[0], q[1], q[2]);
      b.quad(inner[j], outer[j], outer[j + 1], inner[j + 1]);
    }
    b.color('#E59E80', 0.3).box(hx - 0.01, 0, 0.012, 0.04, 0.09, 0.022);
  },
  stamp(b) {
    b.color(PAPER, 0.15).box(0, 0, 0.0015, 0.2, 0.24, 0.003);
    b.color('#2E6FB0', 0.25).box(0, 0, 0.0035, 0.16, 0.2, 0.001);
    b.color(CHERRY, 0.3).cyl(0.03, 0.04, 0.003, 0.0045, 0.035, 12);
    b.color('#FAFAF7', 0.2).box(-0.03, -0.06, 0.0045, 0.07, 0.014, 0.001);
  },
  domino(b) {
    b.color('#1E1A1A', 0.55).box(0, 0, 0.025, 0.34, 0.17, 0.05);
    b.color('#FAFAF7', 0.4).box(0, 0, 0.0505, 0.006, 0.15, 0.002);
    for (const side of [-1, 1]) for (const dx of [-0.04, 0.04]) for (const y of [-0.05, 0, 0.05]) b.cyl(side * 0.085 + dx, y, 0.049, 0.0515, 0.012, 8);
  },
  key(b) {
    b.color(BRASS, 0.88);
    b.push().translate(-0.17, 0, 0);
    b.lathe(
      [
        [0.06, 0.0],
        [0.06, 0.014],
        [0.03, 0.014],
        [0.03, 0.0],
      ],
      18,
      false,
    );
    b.pop();
    b.box(-0.105, 0, 0.007, 0.02, 0.05, 0.014);
    b.box(0.045, 0, 0.007, 0.31, 0.03, 0.014);
    for (const [x, d] of [
      [0.08, 0.016],
      [0.11, 0.022],
      [0.14, 0.012],
      [0.17, 0.02],
    ])
      b.box(x, -0.015 - d / 2, 0.007, 0.022, d, 0.014);
  },
  watchBattery(b) {
    b.color(CHROME, 0.92).lathe(
      [
        [0.075, 0.0],
        [0.08, 0.004],
        [0.08, 0.026],
        [0.074, 0.03],
        [0.06, 0.03],
        [0.058, 0.034],
        [0.0, 0.034],
      ],
      28,
    );
    b.color('#5A5F66', 0.5).box(0, 0, 0.0345, 0.04, 0.008, 0.001).box(0, 0, 0.0345, 0.008, 0.04, 0.001);
  },
  oldCoin(b) {
    b.color('#B8924A', 0.85).lathe(
      [
        [0.11, 0.0],
        [0.115, 0.004],
        [0.115, 0.016],
        [0.108, 0.02],
        [0.095, 0.02],
        [0.093, 0.016],
        [0.0, 0.016],
      ],
      28,
    );
    b.push().translate(0, 0, 0.014).scale(1, 0.8, 0.12).sphere(0, 0, 0, 0.05, 12, 6).pop();
  },
  weddingRing(b) {
    const R = 0.11;
    const r = 0.02;
    const prof: [number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = -Math.PI / 2 + (i / 14) * Math.PI * 2;
      prof.push([R + r * Math.cos(t), r + r * Math.sin(t)]);
    }
    b.color('#E8B84A', 0.93).lathe(prof, 28, false);
  },
  goldTooth(b) {
    lieDown(b, -0.03, 0.05);
    b.color(GOLD, 0.9);
    b.push().translate(0, 0, 0.07).scale(1, 0.9, 0.8).sphere(0, 0, 0, 0.05, 12, 8).pop();
    for (const [x, y] of [
      [-0.022, -0.02],
      [0.022, -0.02],
      [0.022, 0.02],
      [-0.022, 0.02],
    ])
      b.sphere(x, y, 0.1, 0.02, 8, 4);
    for (const x of [-0.02, 0.02])
      b.push()
        .translate(x, 0, 0)
        .lathe(
          [
            [0.0, -0.06],
            [0.018, -0.01],
            [0.025, 0.04],
          ],
          8,
          false,
        )
        .pop();
    b.pop();
  },
  cufflink(b) {
    lieDown(b, -0.03, 0.06);
    b.color(CHROME, 0.92).lathe(
      [
        [0.0, -0.018],
        [0.05, -0.018],
        [0.06, -0.014],
        [0.06, 0.0],
      ],
      20,
    );
    b.color('#151214', 0.7).lathe(
      [
        [0.0, -0.0185],
        [0.042, -0.0185],
      ],
      20,
      false,
    );
    b.color(CHROME, 0.92).cyl(0, 0, 0, 0.05, 0.008, 8);
    b.box(0, 0, 0.056, 0.016, 0.09, 0.016);
    b.pop();
  },
  hair(b) {
    const pts: number[][] = [];
    for (let i = 0; i <= 16; i++) {
      const x = -0.4 + (0.8 * i) / 16;
      pts.push([x, 0.06 * Math.sin((x / 0.4) * Math.PI * 1.2), 0.004]);
    }
    b.color('#2B1B14', 0.4);
    wire(b, pts, 0.004, 5);
  },
};

/** Draw find `k` into a builder at its current transform. */
export function buildFind(k: number, b: MeshBuilder): void {
  const model = FIND_MODELS[FINDS[k].id];
  if (!model) throw new Error(`no model for find ${FINDS[k].id}`);
  model(b);
}

/** Each find's turn on the glaze, from its index: the same every time it is drawn. */
function facing(k: number): number {
  return (k * 2.399963) % (Math.PI * 2);
}

/** The bounds of everything in a builder so far. */
function extent(b: MeshBuilder): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  const p = b.pos;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < e.x0) e.x0 = p[i];
    if (p[i] > e.x1) e.x1 = p[i];
    if (p[i + 1] < e.y0) e.y0 = p[i + 1];
    if (p[i + 1] > e.y1) e.y1 = p[i + 1];
    if (p[i + 2] < e.z0) e.z0 = p[i + 2];
    if (p[i + 2] > e.z1) e.z1 = p[i + 2];
  }
  return e;
}

// The Lost & Found shelf (the 'shelf' prop of content/pass.ts and render/pass.ts), in its own
// frame: x out of its front, y along the boards, z up. Its three boards are 0.9 m wide.
/** The tops of the boards, top board first. */
const SHELF_TOPS = [1.1175, 0.6975, 0.2775];
/** Places per board, top board first, filled in table order: the Hair has the last place on the bottom board. */
const SHELF_PLACES = [9, 9, 7];
/** From one place to the next along a board, metres. */
const SHELF_PITCH = 0.1;
/**
 * The room each find has in its place, metres: half the width along the board (the places are
 * SHELF_PITCH apart and the end ones 0.04 m from the sides), the height, and half the depth.
 * Each find is shown as large as its place allows, as it stands (turned, or leaned back).
 */
const SLOT_HALF = 0.036;
const SLOT_TALL = 0.1;
const SLOT_DEEP = 0.12;
/** How far back a flat find leans, radians from lying flat. */
const SHELF_LEAN = 1.0;
const TAG = '#ECD2A6';

/** Which board and where along it find `k` stands on the shelf. */
export function shelfPlace(k: number): { top: number; y: number } {
  let i = k;
  for (let b = 0; b < SHELF_PLACES.length; b++) {
    const n = SHELF_PLACES[b];
    if (i < n) return { top: SHELF_TOPS[b], y: (i - (n - 1) / 2) * SHELF_PITCH };
    i -= n;
  }
  throw new Error(`no place on the shelf for find ${k}`);
}

/** The Hair on the shelf: taped to a white card that leans back, since a hair alone would not be seen. */
function specimenCard(b: MeshBuilder): void {
  b.push().rotate(1, -0.3);
  b.color(PAPER, 0.15).box(0, 0, 0.05, 0.003, 0.075, 0.1);
  const pts: number[][] = [];
  for (let i = 0; i <= 14; i++) pts.push([0.0025, -0.03 + (0.06 * i) / 14, 0.05 + 0.014 * Math.sin(i * 0.9) + 0.006 * Math.sin(i * 2.3)]);
  b.color('#2A1A12', 0.5);
  wire(b, pts, 0.0011, 4);
  b.color('#DDE3E8', 0.6).box(0.0024, 0.021, 0.05, 0.0012, 0.012, 0.034);
  b.pop();
}

/**
 * Find `k` standing in its place on the shelf, with a label on the board's edge below it, in the shelf's
 * frame. `model`: the find as it lies on the glaze (buildFind).
 */
export function shelfPiece(k: number, model: MeshBuilder): MeshBuilder {
  const { top, y } = shelfPlace(k);
  const item = new MeshBuilder();
  let s = 1;
  if (FINDS[k].hair) specimenCard(item);
  else {
    const e0 = extent(model);
    // flat things lean back so their face is seen from the front; the others are turned, each its own way
    const flat = e0.z1 - e0.z0 < (Math.max(e0.x1 - e0.x0, e0.y1 - e0.y0) / 2) * 0.4;
    item.push();
    if (flat) item.rotate(1, SHELF_LEAN);
    else item.rotate(2, facing(k));
    item.place(model).pop();
    const e = extent(item);
    s = Math.min(4, (2 * SLOT_HALF) / Math.max(e.y1 - e.y0, 1e-3), SLOT_TALL / Math.max(e.z1 - e.z0, 1e-3), (2 * SLOT_DEEP) / Math.max(e.x1 - e.x0, 1e-3));
  }
  // as large as its place allows, standing on its board, centred on its place
  const e = extent(item);
  const dx = (-(e.x0 + e.x1) / 2) * s;
  const dy = y - ((e.y0 + e.y1) / 2) * s;
  const dz = top - e.z0 * s;
  item.mapVertices((p) => {
    p[0] = p[0] * s + dx;
    p[1] = p[1] * s + dy;
    p[2] = p[2] * s + dz;
  });
  return item.color(TAG, 0.12).box(0.162, y, top - 0.02, 0.004, 0.05, 0.026);
}

/** Finds farther than this from the camera are not drawn (they are smaller than a pixel well before). */
const DRAW_RANGE = 90;
/** Glints drawn at once, at most (one per find in range). */
const MAX_GLINTS = 16;
/** A glint flares once in this long, seconds; each find at its own moment. */
const GLINT_PERIOD = 1.7;
/** How long a picked-up find takes to rise, turn and go, seconds of display time. */
export const LIFT_TIME = 0.9;

const GLINT_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 aGlint;   // corner x, corner y (-1..1), half size in metres, strength 0..1
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec2 vC;
out float vA;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 w = position + (right * aGlint.x + up * aGlint.y) * aGlint.z;
  vC = aGlint.xy;
  vA = aGlint.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

const GLINT_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vC;
in float vA;
out vec4 fragColor;
void main() {
  vec2 c = abs(vC);
  float r = length(vC);
  // a four-pointed twinkle: a soft core and two thin crossed rays
  float core = exp(-r * r * 16.0);
  float rays = exp(-c.y * 30.0) * (1.0 - c.x) + exp(-c.x * 30.0) * (1.0 - c.y);
  float a = clamp((core + 0.75 * rays) * vA, 0.0, 1.0);
  if (a < 0.004) discard;
  fragColor = vec4(finalize(vec3(3.4, 3.1, 2.5)).rgb, a);
}
`;

const _p = new Float64Array(3);
const _q = new Float64Array(3);
const _m = new Matrix4();
const _spin = new Matrix4();
const _v = new Vector3();

export interface FindsFrame {
  /** Where the camera is (world), and which way it looks and which way is up on screen. */
  cam: Vector3;
  fwd: Vector3;
  up: Vector3;
  reduceFlashing: boolean;
  reducedMotion: boolean;
}

/** Where a picked-up find is shown to the player: this far ahead of the eye, and this far below the middle of the view. */
const SHOW_AHEAD = 0.95;
const SHOW_BELOW = 0.18;

export class FindsView {
  readonly group = new Group();
  /** For tests: finds drawn on the glaze in the last frame, glints shown, finds rising. */
  drawn = 0;
  glints = 0;
  lifting = 0;

  private readonly solid: RawShaderMaterial;
  private readonly geos: (BufferGeometry | null)[] = [];
  /** How tall each stands on the glaze, metres (its glint is over it). */
  private readonly tops = new Float64Array(FINDS.length);
  private readonly meshes: (Mesh | null)[] = [];
  /** Per find, display seconds since it was picked up (-1: not rising). */
  private readonly lift: number[] = [];
  /** Finds drawn lying bared since they were uncovered (recorded once each: the feedback table's findUncovered), and the shift that was for. */
  private readonly bared = new Set<number>();
  private baredSim: Sim | null = null;
  private readonly glintMesh: Mesh;
  private readonly glintPos: Float32Array;
  private readonly glintAttr: Float32Array;
  private time = 0;
  /** Every find as it stands on the shelf in the diner, until the last is made and the shelf's one mesh of them. */
  private readonly pieces: (MeshBuilder | null)[] = [];
  /** How many finds are made: the model and the piece of the shelf of each. */
  private made = 0;
  /** The Lost & Found shelf: all the finds in one mesh, and `corners`, the ones it draws. */
  private shelfMesh: Mesh | null = null;
  private corners = new Uint16Array(0);
  /** Where each find's corners begin in that mesh (and after the last one's, where they end). */
  private readonly from = new Uint32Array(FINDS.length + 1);
  /** Per find: 1 while the shelf shows it. */
  private readonly onShelf = new Uint8Array(FINDS.length);
  /** For tests: finds standing on the shelf. */
  shelved = 0;

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    this.solid = makeSolidMaterial(shared, hdr);
    for (let k = 0; k < FINDS.length; k++) {
      this.geos.push(null);
      this.meshes.push(null);
      this.lift.push(-1);
      this.pieces.push(null);
    }
    this.glintPos = new Float32Array(MAX_GLINTS * 4 * 3);
    this.glintAttr = new Float32Array(MAX_GLINTS * 4 * 4);
    const idx: number[] = [];
    for (let i = 0; i < MAX_GLINTS; i++) {
      const a = i * 4;
      idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.glintPos, 3));
    g.setAttribute('aGlint', new BufferAttribute(this.glintAttr, 4));
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: GLINT_VERT,
      fragmentShader: GLINT_FRAG,
      uniforms: { ...shared },
      defines: hdr ? { HDR_TARGET: 1 } : {},
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.glintMesh = new Mesh(g, mat);
    this.glintMesh.matrixAutoUpdate = false;
    this.glintMesh.frustumCulled = false;
    this.glintMesh.renderOrder = 7;
    this.group.add(this.glintMesh);
    this.group.matrixAutoUpdate = false;
  }

  /** Make find `k`, once: its model, and its piece of the shelf (kept only until the shelf's mesh is made). */
  private make(k: number): void {
    if (this.geos[k]) return;
    const model = new MeshBuilder();
    buildFind(k, model);
    this.geos[k] = model.geometry();
    this.tops[k] = extent(model).z1;
    const piece = shelfPiece(k, model);
    const prop = passProp('shelf');
    wrapOnto(piece, prop.x / R_MAJOR, prop.y / R_TUBE, prop.facing);
    this.pieces[k] = piece;
    this.made++;
  }

  private mesh(k: number): Mesh {
    let m = this.meshes[k];
    if (!m) {
      // made now if its turn has not come yet
      this.make(k);
      m = new Mesh(this.geos[k]!, this.solid);
      m.matrixAutoUpdate = false;
      m.renderOrder = 0;
      this.meshes[k] = m;
      this.group.add(m);
    }
    return m;
  }

  /** A find was picked up: it rises and turns where it lay. */
  pickUp(k: number): void {
    if (k >= 0 && k < this.lift.length) {
      this.lift[k] = 0;
      saw('findRise');
    }
  }

  /** A new shift or a save loaded: a find still rising belonged to the last one. */
  reset(): void {
    this.lift.fill(-1);
    this.lifting = 0;
    this.baredSim = null;
  }

  /** The shelf's mesh, every find on it (those whose turn has not come yet are made now). */
  private makeShelf(): Mesh {
    const from = this.from;
    for (let k = 0; k < FINDS.length; k++) {
      this.make(k);
      from[k + 1] = from[k] + this.pieces[k]!.pos.length / 3;
    }
    const n = from[FINDS.length];
    if (n > 65_536) throw new Error(`the shelf has ${n} corners, too many for 16-bit indices`);
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    const col = new Float32Array(n * 4);
    for (let k = 0; k < FINDS.length; k++) {
      const p = this.pieces[k]!;
      pos.set(p.pos, from[k] * 3);
      nor.set(p.nor, from[k] * 3);
      col.set(p.col, from[k] * 4);
      this.pieces[k] = null;
    }
    this.corners = new Uint16Array(n);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 4));
    g.setIndex(new BufferAttribute(this.corners, 1));
    g.computeBoundingSphere();
    const m = new Mesh(g, this.solid);
    m.matrixAutoUpdate = false;
    m.visible = false;
    this.shelfMesh = m;
    this.group.add(m);
    return m;
  }

  /** The shelf follows the finds picked up (a new shift or a save loaded changes them all at once). */
  private updateShelf(sim: Sim): void {
    // a find a frame from the first frame on, then the mesh of them all
    if (!this.shelfMesh) {
      if (this.made < FINDS.length) this.make(this.geos.indexOf(null));
      else this.makeShelf();
    }
    const s = sim.s;
    const had = this.onShelf;
    let n = 0;
    let changed = false;
    for (let k = 0; k < had.length; k++) {
      const on = k < sim.world.finds.length && s.finds[k] === FIND_TAKEN ? 1 : 0;
      if (had[k] !== on) {
        had[k] = on;
        changed = true;
      }
      n += on;
    }
    if (!changed) return;
    this.shelved = n;
    const m = this.shelfMesh ?? this.makeShelf();
    let drawn = 0;
    for (let k = 0; k < had.length; k++) {
      if (had[k] === 1) for (let i = this.from[k]; i < this.from[k + 1]; i++) this.corners[drawn++] = i;
    }
    m.geometry.setDrawRange(0, drawn);
    m.geometry.getIndex()!.needsUpdate = true;
    m.visible = drawn > 0;
  }

  /** Follow the rules' finds: what lies uncovered, what glints, what is rising, what is on the shelf. */
  update(sim: Sim, dt: number, f: FindsFrame): void {
    this.time += dt;
    this.updateShelf(sim);
    const s = sim.s;
    let drawn = 0;
    let glints = 0;
    let lifting = 0;
    // what lies bared already when a shift is first drawn (a save loaded) is not news
    const news = sim === this.baredSim;
    if (!news) this.bared.clear();
    this.baredSim = sim;
    for (let k = 0; k < FINDS.length && k < sim.world.finds.length; k++) {
      const out = s.finds[k] === FIND_OUT;
      if (!out) this.bared.delete(k);
      else if (!news) this.bared.add(k);
      let t = this.lift[k];
      if (t >= 0) {
        t += dt;
        this.lift[k] = t >= LIFT_TIME ? -1 : t;
        if (t >= LIFT_TIME) t = -1;
      }
      const m = this.meshes[k];
      if (!out && t < 0) {
        if (m) m.visible = false;
        continue;
      }
      const u = findU(sim, k);
      const v = findV(sim, k);
      surfacePoint(u, v, 0, _p);
      const camD = Math.hypot(_p[0] - f.cam.x, _p[1] - f.cam.y, _p[2] - f.cam.z);
      if (camD > DRAW_RANGE && t < 0) {
        if (m) m.visible = false;
        continue;
      }
      const mesh = this.mesh(k);
      mesh.visible = true;
      if (out && !this.bared.has(k)) {
        this.bared.add(k);
        saw('findBare');
      }
      standAt(u, v, facing(k), mesh.matrix);
      if (t >= 0) {
        // It rises and turns, coming up in front of the eye where it can be seen, and
        // then goes into the pocket. With reduced motion it only rises a little and goes.
        lifting++;
        const x = t / LIFT_TIME;
        const ease = 1 - (1 - x) * (1 - x) * (1 - x);
        const turn = f.reducedMotion ? 0 : Math.PI * 2.5 * ease;
        const shrink = x < 0.7 ? 1 : Math.max(0.001, 1 - (x - 0.7) / 0.3);
        _spin.makeRotationZ(turn);
        _m.makeScale(shrink, shrink, shrink);
        mesh.matrix.multiply(_spin).multiply(_m);
        surfacePoint(u, v, 0, _p);
        if (f.reducedMotion) {
          surfacePoint(u, v, 0.25 * ease, _p);
          mesh.matrix.setPosition(_p[0], _p[1], _p[2]);
        } else {
          _v.copy(f.cam).addScaledVector(f.fwd, SHOW_AHEAD).addScaledVector(f.up, -SHOW_BELOW);
          // from where it lay to the spot in front of the eye, on a small arc up from the glaze
          const arc = 0.25 * Math.sin(Math.PI * Math.min(1, ease));
          surfacePoint(u, v, arc, _q);
          mesh.matrix.setPosition(_q[0] + (_v.x - _p[0]) * ease, _q[1] + (_v.y - _p[1]) * ease, _q[2] + (_v.z - _p[2]) * ease);
        }
      } else drawn++;
      mesh.matrixWorld.copy(mesh.matrix);
      // the glint: within the glint range of the player, as the rules see it (never the Hair)
      if (!out || FINDS[k].hair || glints >= MAX_GLINTS) continue;
      const d = findDist(sim, k);
      const range = sim.d.glintRange;
      if (d > range) continue;
      const fade = Math.min(1, (range - d) / 0.5 + 0.2);
      const phase = (this.time / GLINT_PERIOD + k * 0.37) % 1;
      const flare = f.reduceFlashing ? 0.5 : 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
      const strength = fade * (f.reduceFlashing ? 0.75 : 0.45 + 0.55 * flare * flare * flare);
      surfacePoint(u, v, this.tops[k] + 0.07, _p);
      const half = Math.max(0.09, camD * 0.008) * (0.8 + 0.4 * flare);
      this.glintQuad(glints++, _p, half, strength);
    }
    this.glintMesh.geometry.setDrawRange(0, glints * 6);
    if (glints > 0) {
      (this.glintMesh.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
      (this.glintMesh.geometry.getAttribute('aGlint') as BufferAttribute).needsUpdate = true;
    }
    this.glintMesh.visible = glints > 0;
    this.drawn = drawn;
    this.glints = glints;
    this.lifting = lifting;
  }

  private glintQuad(i: number, at: Float64Array, half: number, strength: number): void {
    for (let c = 0; c < 4; c++) {
      const o = (i * 4 + c) * 3;
      this.glintPos[o] = at[0];
      this.glintPos[o + 1] = at[1];
      this.glintPos[o + 2] = at[2];
      const a = (i * 4 + c) * 4;
      // the quad's corners in turn: (-1, -1), (1, -1), (1, 1), (-1, 1)
      this.glintAttr[a] = c === 1 || c === 2 ? 1 : -1;
      this.glintAttr[a + 1] = c >= 2 ? 1 : -1;
      this.glintAttr[a + 2] = half;
      this.glintAttr[a + 3] = strength;
    }
  }

  /** Where find `k` is drawn this frame (world), or null when it is not. */
  drawnAt(k: number): Vector3 | null {
    const m = this.meshes[k];
    if (!m || !m.visible) return null;
    return _v.setFromMatrixPosition(m.matrixWorld).clone();
  }

  dispose(): void {
    for (const g of this.geos) g?.dispose();
    this.shelfMesh?.geometry.dispose();
    this.glintMesh.geometry.dispose();
  }
}
