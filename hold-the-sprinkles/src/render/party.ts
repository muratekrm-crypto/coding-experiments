// The plaques and the Staff Party at the Pass (docs/SPEC.md, "Achievements":
// plaques at the Pass; "Economy": the Staff Party Fund decorates the ending).
//
// The plaque board's plates are in the Pass's own model, dull and empty
// (render/pass.ts); a plaque earned is a polished brass plate over its place,
// a badge a cherry medallion. The decorations the fund puts up are one mesh
// each, built once and shown in the order they went up: bunting along a
// gantry across the Pass, balloons tied to the service bell, string lights
// along the ticket rail, a banner hung from the gantry, a plain cake on the
// Time Clock, new records in the jukebox, confetti that falls when the bell
// is rung, and a mirror ball on the gantry that turns slowly. Everything
// follows the rules' state each frame; nothing here decides anything. With
// reduced motion the ball does not turn and the confetti is already down.
//
// The ending is seen from the bell: the hand comes down to the rim across the
// hole, straight on past the bell and the back of the Pass, and fills a
// corridor about 15 degrees either side of that line, from the far side of
// the donut up past the top of the view (render/ending.ts). Nothing stands in
// it: the gantry crosses the Pass over the way to the bell, overhead or
// behind a player ringing it; the balloons drift off to one side; and the
// lights sit low on the rail, under the line of sight.

import { BufferAttribute, BufferGeometry, CanvasTexture, Group, LinearFilter, Matrix4, Mesh, SRGBColorSpace, Vector3, type IUniform, type RawShaderMaterial } from 'three';
import { ACHIEVEMENTS } from '../content/achievements.ts';
import { PARTY } from '../content/party.ts';
import { passProp, type PassProp } from '../content/pass.ts';
import { t } from '../i18n/index.ts';
import { R_MAJOR, R_TUBE, surfaceFrame, surfacePoint } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder, linearRgb, rod } from './build.ts';
import { PLAQUE_BADGE_R, PLAQUE_FACE, PLAQUE_H, PLAQUE_W, plaqueCell, wrapOnto } from './pass.ts';
import { FONT_DISPLAY, fontOf } from './signs.ts';
import { makeSolidMaterial } from './solid.ts';

const CHROME = '#C9CED6';
const CHOC = '#3B2218';
const TEAL = '#1F7A78';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const MINT = '#BFE3D0';
const WHITE = '#FAFAF7';
const PINK = '#FF4FA3';
const BRASS = '#E2BE6A';
const BRASS_DARK = '#8A6A32';

/** The decorations, by id (content/party.ts). */
const DECO = (id: string): number => PARTY.findIndex((p) => p.id === id);
const CONFETTI = DECO('confetti');

/**
 * The gantry across the middle of the Pass, over the way to the bell, that the bunting is strung along and
 * the banner and the mirror ball hang from: its two poles (Pass metres; one behind the Supply Locker, one
 * behind the chute's sign) and its height. It goes up with the bunting.
 */
const GANTRY_A = [-2.6, -0.75] as const;
const GANTRY_B = [2.55, -0.75] as const;
const GANTRY_TOP = 2.9;
/** The bunting along the gantry: swags, how far each sags, and how much lower it hangs at the chute's end (slightly crooked), metres. */
const BUNTING_SWAGS = 4;
const BUNTING_SAG = 0.07;
const BUNTING_CROOK = 0.04;
/**
 * The banner's canvas, px, and its lettering: one size, never smaller to fit (LOC-011); the words have the
 * canvas less 20 px each side. tests/content/signfit.test.ts checks both languages' words fit.
 */
export const BANNER_PX = { w: 512, h: 96 } as const;
export const bannerType = (h: number) => ({ style: '800', family: FONT_DISPLAY, size: Math.floor(h * 0.62) }) as const;
export const bannerRoom = (w: number): number => w - 40;

/** The banner: half its width, its bottom and top, metres (under the bunting). */
const BANNER_HALF = 1.15;
const BANNER_Z0 = 2.18;
const BANNER_Z1 = 2.58;
/** The mirror ball: the Pass x it hangs at along the gantry (past the banner's end), its radius and the height of its centre. */
const BALL_X = 1.75;
const BALL_R = 0.16;
const BALL_Z = 2.45;
/** Radians a second the ball turns. */
const BALL_SPIN = 0.4;

/** Confetti: pieces, where they come down (Pass metres) and how widely, and when they start after the bell. */
const CONFETTI_N = 180;
const CONFETTI_AT = [0.2, -1.3] as const;
const CONFETTI_RADIUS = 3.2;
export const CONFETTI_START = 0.4;
const CONFETTI_COLOURS = [CHERRY, BUTTER, TEAL, MINT, PINK, WHITE];

/** A small fixed-seed generator: the same confetti and facets every time (no Math.random in pictures that tests compare). */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** The anchor of a Pass prop on the donut. */
function anchor(p: PassProp): [number, number, number] {
  return [p.x / R_MAJOR, p.y / R_TUBE, p.facing];
}

/** A two-sided flat triangle (pennants, the banner's ropes seen from behind). */
function tri2(b: MeshBuilder, a: readonly number[], c: readonly number[], d: readonly number[]): void {
  b.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  b.tri(a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2]);
}

/** The plates of the plaques and badges held, in the plaque board's frame (rebuilt when one is earned). */
export function buildPlates(held: readonly boolean[]): MeshBuilder {
  const b = new MeshBuilder();
  for (let i = 0; i < held.length; i++) {
    if (!held[i]) continue;
    const { y, z } = plaqueCell(i);
    if (ACHIEVEMENTS[i].badge) {
      // a medallion: a brass rim, cherry enamel, a brass star
      b.push().translate(PLAQUE_FACE, y, z).rotate(1, Math.PI / 2);
      b.color(BRASS, 0.95).cyl(0, 0, 0, 0.012, PLAQUE_BADGE_R + 0.006, 16);
      b.color(CHERRY, 0.7).cyl(0, 0, 0.012, 0.015, PLAQUE_BADGE_R - 0.008, 16);
      b.pop();
      b.color(BRASS, 1.1);
      for (let k = 0; k < 5; k++) {
        const a0 = Math.PI / 2 + (k * 2 * Math.PI) / 5;
        const a1 = a0 + Math.PI / 5;
        const a2 = a0 - Math.PI / 5;
        const ro = 0.032;
        const ri = 0.013;
        const x = PLAQUE_FACE + 0.0165;
        b.tri(x, y, z, x, y + Math.cos(a2) * ri, z + Math.sin(a2) * ri, x, y + Math.cos(a0) * ro, z + Math.sin(a0) * ro);
        b.tri(x, y, z, x, y + Math.cos(a0) * ro, z + Math.sin(a0) * ro, x, y + Math.cos(a1) * ri, z + Math.sin(a1) * ri);
      }
      continue;
    }
    // a brass plate, a little proud of its empty place, with two engraved lines
    b.color(BRASS, 0.95).box(PLAQUE_FACE + 0.006, y, z, 0.012, PLAQUE_W + 0.006, PLAQUE_H + 0.006);
    b.color(BRASS_DARK, 0.5);
    b.box(PLAQUE_FACE + 0.0125, y, z + 0.022, 0.002, PLAQUE_W * 0.66, 0.012);
    b.box(PLAQUE_FACE + 0.0125, y, z - 0.012, 0.002, PLAQUE_W * 0.5, 0.008);
    b.box(PLAQUE_FACE + 0.0125, y, z - 0.034, 0.002, PLAQUE_W * 0.3, 0.006);
  }
  return b;
}

/**
 * Bunting along the front of the gantry's beam (the side the banner faces), in swags tied under the beam
 * from pole to pole, a little lower at the chute's end.
 */
function bunting(): MeshBuilder {
  const b = new MeshBuilder();
  const tie = (i: number): number[] => {
    const k = i / BUNTING_SWAGS;
    return [GANTRY_A[0] + (GANTRY_B[0] - GANTRY_A[0]) * k, GANTRY_A[1] + (GANTRY_B[1] - GANTRY_A[1]) * k + 0.035, GANTRY_TOP - 0.03 - BUNTING_CROOK * (1 - k)];
  };
  const colours = [CHERRY, BUTTER, TEAL, MINT, PINK];
  const SEG = 8;
  const N = 7;
  for (let s = 0; s < BUNTING_SWAGS; s++) {
    const a = tie(s);
    const c = tie(s + 1);
    const at = (k: number): number[] => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k - BUNTING_SAG * 4 * k * (1 - k)];
    b.color(WHITE, 0.2);
    for (let i = 0; i < SEG; i++) rod(b, at(i / SEG), at((i + 1) / SEG), 0.004, 4);
    for (let i = 0; i < N; i++) {
      const k = (i + 0.5) / N;
      const half = 0.36 / N;
      const l = at(k - half);
      const r = at(k + half);
      const m = at(k);
      b.color(colours[(s * N + i) % colours.length], 0.35);
      tri2(b, l, r, [m[0], m[1], m[2] - 0.15]);
    }
  }
  return b;
}

/**
 * Three balloons on strings tied round the service bell's stand, the bunch leaning off toward the plaque board
 * (Pass +x): seen from the bell they float to the left of the hand's corridor, strings and all.
 */
function balloons(): MeshBuilder {
  const bell = passProp('bell');
  const tie = [bell.x + 0.17, bell.y - 0.02, 0.45];
  const b = new MeshBuilder();
  const list: [number, number, number, number, string][] = [
    [0.69, -0.1, 1.98, 0.14, CHERRY],
    [0.71, 0.1, 2.18, 0.15, BUTTER],
    [0.78, -0.3, 2.45, 0.13, TEAL],
  ];
  // a ribbon round the stand where the strings are tied
  b.color(WHITE, 0.2).cyl(bell.x, bell.y, tie[2] - 0.012, tie[2] + 0.012, 0.176, 14);
  for (const [dx, dy, z, r, col] of list) {
    const x = bell.x + dx;
    const y = bell.y + dy;
    b.color(col, 0.85).push().translate(x, y, z).scale(1, 1, 1.15).sphere(0, 0, 0, r, 14, 9).pop();
    // the knot, and the string down to the bell
    const bottom = z - r * 1.15;
    b.color(col, 0.6).cyl(x, y, bottom - 0.02, bottom + 0.005, 0.012, 6);
    b.color(WHITE, 0.2);
    rod(b, tie, [x, y, bottom - 0.02], 0.0025, 4);
  }
  return b;
}

/** String lights along the top of the ticket rail, low enough to stay under the line of sight from the bell; two bulbs are out. */
function stringLights(): MeshBuilder {
  const b = new MeshBuilder();
  // in the rail's own frame: its posts stand at y = ±0.82 and its bar is 1.625 m high
  b.color(CHROME, 0.9).cyl(0, -0.82, 1.6, 1.695, 0.008, 6).cyl(0, 0.82, 1.6, 1.695, 0.008, 6);
  const wire = (y: number): number => 1.69 - 0.012 * (1 - (y / 0.82) ** 2);
  const SEG = 16;
  b.color(CHOC, 0.3);
  for (let i = 0; i < SEG; i++) {
    const y0 = -0.82 + (1.64 * i) / SEG;
    const y1 = -0.82 + (1.64 * (i + 1)) / SEG;
    rod(b, [0, y0, wire(y0)], [0, y1, wire(y1)], 0.003, 4);
  }
  const lit = ['#FFE8B0', BUTTER, '#FF8FC0', '#BFF5E0'];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const y = -0.77 + (1.54 * i) / (N - 1);
    const out = i === 4 || i === 9;
    b.color(CHOC, 0.3).cyl(0, y, wire(y) - 0.022, wire(y), 0.006, 6);
    b.color(out ? '#6E6A62' : lit[i % lit.length], out ? 0.6 : 2.3).sphere(0, y, wire(y) - 0.036, 0.018, 8, 5);
  }
  return b;
}

/** The gantry across the Pass: two poles and a beam, for the bunting, then the banner and the mirror ball. */
function gantry(): MeshBuilder {
  const b = new MeshBuilder().color(CHROME, 0.9);
  b.cyl(GANTRY_A[0], GANTRY_A[1], -0.05, GANTRY_TOP + 0.04, 0.025, 8);
  b.cyl(GANTRY_B[0], GANTRY_B[1], -0.05, GANTRY_TOP + 0.04, 0.025, 8);
  rod(b, [GANTRY_A[0], GANTRY_A[1], GANTRY_TOP], [GANTRY_B[0], GANTRY_B[1], GANTRY_TOP], 0.018, 8);
  return b;
}

/** The gantry's middle and the way the banner faces (toward the open side of the Pass), Pass metres and radians. */
function bannerFrame(): [number, number, number] {
  const mx = (GANTRY_A[0] + GANTRY_B[0]) / 2;
  const my = (GANTRY_A[1] + GANTRY_B[1]) / 2;
  const along = Math.atan2(GANTRY_B[1] - GANTRY_A[1], GANTRY_B[0] - GANTRY_A[0]);
  return [mx, my, along + Math.PI / 2];
}

/** The banner's cloth (its text is a texture of its own), its plain back and its ropes, in the banner's frame. */
function bannerCloth(): { front: MeshBuilder; back: MeshBuilder } {
  const front = new MeshBuilder();
  const rect = { u0: 0, v0: 0, u1: 1, v1: 1 };
  front.color('#FFFFFF', 0.15).texQuad([0.01, -BANNER_HALF, BANNER_Z0], [0.01, BANNER_HALF, BANNER_Z0], [0.01, BANNER_HALF, BANNER_Z1], [0.01, -BANNER_HALF, BANNER_Z1], rect);
  const back = new MeshBuilder();
  back.color(BUTTER, 0.15).quad([-0.005, BANNER_HALF, BANNER_Z0], [-0.005, -BANNER_HALF, BANNER_Z0], [-0.005, -BANNER_HALF, BANNER_Z1], [-0.005, BANNER_HALF, BANNER_Z1]);
  back.color(WHITE, 0.2);
  for (const y of [-BANNER_HALF + 0.08, BANNER_HALF - 0.08]) rod(back, [0, y, BANNER_Z1], [0, y, GANTRY_TOP], 0.004, 4);
  return { front, back };
}

/** A plain cake on a chrome plate, on top of the Time Clock (in the clock's frame). */
function cake(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(CHROME, 0.92).cyl(0.02, 0, 1.69, 1.7, 0.13, 18);
  b.color('#F7F0E4', 0.35).cyl(0.02, 0, 1.7, 1.8, 0.105, 18);
  b.color(WHITE, 0.45).cyl(0.02, 0, 1.795, 1.806, 0.1, 18);
  return b;
}

/** New records in the jukebox's window (in the jukebox's frame). */
function records(): MeshBuilder {
  const b = new MeshBuilder();
  const labels = [CHERRY, TEAL, BUTTER, PINK];
  for (let i = 0; i < labels.length; i++) {
    const y = -0.165 + i * 0.11;
    b.push().translate(0.25, y, 0.94).rotate(1, Math.PI / 2);
    b.color('#1C1A1A', 0.75).cyl(0, 0, -0.003, 0.003, 0.045, 16);
    b.color(labels[i], 0.6).cyl(0, 0, 0.003, 0.0045, 0.016, 10);
    b.pop();
  }
  return b;
}

/** The mirror ball's chain (Pass metres) and the ball, faceted, built round its own centre. */
function mirrorBall(): { chain: MeshBuilder; ball: MeshBuilder; at: [number, number] } {
  const k = (BALL_X - GANTRY_A[0]) / (GANTRY_B[0] - GANTRY_A[0]);
  const at: [number, number] = [BALL_X, GANTRY_A[1] + (GANTRY_B[1] - GANTRY_A[1]) * k];
  const chain = new MeshBuilder().color(CHROME, 0.9);
  chain.cyl(at[0], at[1], BALL_Z + BALL_R - 0.01, GANTRY_TOP, 0.005, 6);
  const ball = new MeshBuilder();
  const rnd = prng(0x0ba11);
  const tones = ['#E8ECF2', CHROME, '#9AA3AE', '#F4F6FA'];
  const RINGS = 8;
  const SEGS = 14;
  for (let i = 0; i < RINGS; i++) {
    const a0 = -Math.PI / 2 + (i / RINGS) * Math.PI;
    const a1 = -Math.PI / 2 + ((i + 1) / RINGS) * Math.PI;
    for (let s = 0; s < SEGS; s++) {
      const b0 = (s / SEGS) * Math.PI * 2;
      const b1 = ((s + 1) / SEGS) * Math.PI * 2;
      const p = (a: number, bb: number): number[] => [Math.cos(a) * Math.cos(bb) * BALL_R, Math.cos(a) * Math.sin(bb) * BALL_R, Math.sin(a) * BALL_R];
      const p00 = p(a0, b0);
      const p01 = p(a0, b1);
      const p10 = p(a1, b0);
      const p11 = p(a1, b1);
      ball.color(tones[Math.floor(rnd() * tones.length)], 0.97);
      if (i > 0) ball.tri(p00[0], p00[1], p00[2], p01[0], p01[1], p01[2], p11[0], p11[1], p11[2]);
      if (i < RINGS - 1) ball.tri(p00[0], p00[1], p00[2], p11[0], p11[1], p11[2], p10[0], p10[1], p10[2]);
    }
  }
  return { chain, ball, at };
}

/** One piece of confetti: where it lands, its frame there, and how it falls. */
interface Piece {
  land: Vector3;
  tu: Vector3;
  tv: Vector3;
  n: Vector3;
  a: number;
  b: number;
  spin: number;
  height: number;
  delay: number;
  speed: number;
  sway: number;
  freq: number;
  phase: number;
}

/** Confetti that falls over the Pass when the bell is rung, and stays where it lands. */
class Confetti {
  readonly mesh: Mesh;
  private readonly pieces: Piece[] = [];
  private readonly pos: Float32Array;
  private readonly attr: BufferAttribute;
  /** Every piece is down (and drawn there): nothing more to move. */
  private down = false;
  /** Pieces in the air as last set (thrown and not yet landed), for the tests. */
  aloft = 0;
  /** How long the whole fall takes, seconds from its start. */
  readonly lasts: number;

  constructor(material: RawShaderMaterial) {
    const rnd = prng(0xc0ffee);
    const f = new Float64Array(9);
    const p = new Float64Array(3);
    let lasts = 0;
    const col: number[] = [];
    for (let i = 0; i < CONFETTI_N; i++) {
      const r = CONFETTI_RADIUS * Math.sqrt(rnd());
      const th = rnd() * Math.PI * 2;
      const u = (CONFETTI_AT[0] + Math.cos(th) * r) / R_MAJOR;
      const v = (CONFETTI_AT[1] + Math.sin(th) * r) / R_TUBE;
      surfacePoint(u, v, 0.006, p);
      surfaceFrame(u, v, f);
      const piece: Piece = {
        land: new Vector3(p[0], p[1], p[2]),
        tu: new Vector3(f[0], f[1], f[2]),
        tv: new Vector3(f[3], f[4], f[5]),
        n: new Vector3(f[6], f[7], f[8]),
        a: 0.014 + rnd() * 0.006,
        b: 0.009 + rnd() * 0.004,
        spin: rnd() * Math.PI * 2,
        height: 2.3 + rnd() * 1.0,
        delay: rnd() * 1.4,
        speed: 0.45 + rnd() * 0.2,
        sway: 0.08 + rnd() * 0.08,
        freq: 1.6 + rnd(),
        phase: rnd() * Math.PI * 2,
      };
      this.pieces.push(piece);
      lasts = Math.max(lasts, piece.delay + piece.height / piece.speed);
      const [cr, cg, cb] = linearRgb(CONFETTI_COLOURS[Math.floor(rnd() * CONFETTI_COLOURS.length)]);
      for (let k = 0; k < 6; k++) col.push(cr, cg, cb, 0.25);
    }
    this.lasts = lasts;
    const g = new BufferGeometry();
    this.pos = new Float32Array(CONFETTI_N * 18);
    this.attr = new BufferAttribute(this.pos, 3);
    g.setAttribute('position', this.attr);
    const nor = new Float32Array(CONFETTI_N * 18);
    for (let i = 0; i < CONFETTI_N; i++) {
      const n = this.pieces[i].n;
      for (let k = 0; k < 6; k++) nor.set([n.x, n.y, n.z], i * 18 + k * 3);
    }
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(CONFETTI_N * 12), 2));
    this.mesh = new Mesh(g, material);
    this.mesh.visible = false;
  }

  /** Start again: nothing has fallen. */
  reset(): void {
    this.down = false;
  }

  /**
   * `t` seconds since the fall began (anything past its end, or reduced motion: all down). Once down it stays
   * down until reset, so reduced motion turned off again mid-fall does not throw it back up.
   */
  set(t: number): void {
    const done = t >= this.lasts || this.down;
    if (done && this.down) return;
    this.aloft = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const pc = this.pieces[i];
      const ft = t - pc.delay;
      let h = 0;
      let sway = 0;
      let spin = pc.spin + 2.5 * (pc.height / pc.speed);
      let flat = 1;
      if (!done && ft < 0) {
        // not thrown yet: nothing to draw
        this.pos.fill(0, i * 18, i * 18 + 18);
        continue;
      }
      if (!done && ft < pc.height / pc.speed) {
        this.aloft++;
        h = pc.height - pc.speed * ft;
        sway = pc.sway * Math.sin(pc.freq * ft + pc.phase) * Math.min(1, h / 0.3);
        spin = pc.spin + 2.5 * ft;
        flat = 0.25 + 0.75 * Math.abs(Math.cos(3.1 * ft + pc.phase));
      }
      const cx = pc.land.x + pc.n.x * h + pc.tu.x * sway;
      const cy = pc.land.y + pc.n.y * h + pc.tu.y * sway;
      const cz = pc.land.z + pc.n.z * h + pc.tu.z * sway;
      const c = Math.cos(spin);
      const s = Math.sin(spin);
      const ax = (pc.tu.x * c + pc.tv.x * s) * pc.a;
      const ay = (pc.tu.y * c + pc.tv.y * s) * pc.a;
      const az = (pc.tu.z * c + pc.tv.z * s) * pc.a;
      const bx = (pc.tv.x * c - pc.tu.x * s) * pc.b * flat;
      const by = (pc.tv.y * c - pc.tu.y * s) * pc.b * flat;
      const bz = (pc.tv.z * c - pc.tu.z * s) * pc.b * flat;
      const o = i * 18;
      const put = (k: number, sa: number, sb: number): void => {
        this.pos[o + k * 3] = cx + sa * ax + sb * bx;
        this.pos[o + k * 3 + 1] = cy + sa * ay + sb * by;
        this.pos[o + k * 3 + 2] = cz + sa * az + sb * bz;
      };
      put(0, -1, -1);
      put(1, 1, -1);
      put(2, 1, 1);
      put(3, -1, -1);
      put(4, 1, 1);
      put(5, -1, 1);
    }
    this.attr.needsUpdate = true;
    this.mesh.geometry.computeBoundingSphere();
    this.down = done;
  }
}

export class PartyView {
  readonly group = new Group();
  private readonly solid: RawShaderMaterial;
  private readonly twoSided: RawShaderMaterial;
  private readonly bannerMat: RawShaderMaterial;
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: CanvasTexture;
  private plates: Mesh | null = null;
  /** The plates are to be made again whatever they were made for (another shift). */
  private platesOld = true;
  /** Each decoration's meshes, in the table's order. */
  private readonly deco: Mesh[][] = PARTY.map(() => []);
  private readonly ball: Mesh;
  private readonly ballAt = new Vector3();
  private readonly ballAxis = new Vector3();
  private turn = 0;
  private readonly confetti: Confetti;
  private readonly held: boolean[] = ACHIEVEMENTS.map(() => false);

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    this.solid = makeSolidMaterial(shared, hdr);
    this.twoSided = makeSolidMaterial(shared, hdr, { doubleSide: true });
    this.canvas = document.createElement('canvas');
    this.canvas.width = BANNER_PX.w;
    this.canvas.height = BANNER_PX.h;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    this.bannerMat = makeSolidMaterial(shared, hdr, { map: this.texture });
    this.redraw();

    const add = (id: string, b: MeshBuilder, mat: RawShaderMaterial = this.solid): Mesh => {
      const m = new Mesh(b.geometry(), mat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      this.group.add(m);
      const i = DECO(id);
      if (i >= 0) this.deco[i].push(m);
      return m;
    };
    const wrapPass = (b: MeshBuilder): MeshBuilder => {
      wrapOnto(b, 0, 0, 0);
      return b;
    };
    const wrapProp = (b: MeshBuilder, id: PassProp['id']): MeshBuilder => {
      const [u, v, f] = anchor(passProp(id));
      wrapOnto(b, u, v, f);
      return b;
    };

    add('bunting', wrapPass(gantry()));
    add('bunting', wrapPass(bunting()), this.twoSided);
    add('balloons', wrapPass(balloons()));
    add('stringLights', wrapProp(stringLights(), 'rail'));
    {
      const [mx, my, facing] = bannerFrame();
      const { front, back } = bannerCloth();
      for (const b of [front, back]) wrapOnto(b, mx / R_MAJOR, my / R_TUBE, facing);
      add('banner', front, this.bannerMat);
      add('banner', back, this.twoSided);
    }
    add('cake', wrapProp(cake(), 'clock'));
    add('jukebox', wrapProp(records(), 'jukebox'));
    {
      const { chain, ball, at } = mirrorBall();
      add('mirrorBall', wrapPass(chain));
      // the ball is built round its centre, then put there: it turns about the donut's normal
      const p = new Float64Array(3);
      const f = new Float64Array(9);
      const u = at[0] / R_MAJOR;
      const v = at[1] / R_TUBE;
      surfacePoint(u, v, BALL_Z, p);
      surfaceFrame(u, v, f);
      this.ballAt.set(p[0], p[1], p[2]);
      this.ballAxis.set(f[6], f[7], f[8]);
      ball.mapVertices((q, n) => {
        const x = f[0] * q[0] + f[3] * q[1] + f[6] * q[2];
        const y = f[1] * q[0] + f[4] * q[1] + f[7] * q[2];
        const z = f[2] * q[0] + f[5] * q[1] + f[8] * q[2];
        q[0] = x;
        q[1] = y;
        q[2] = z;
        const nx = f[0] * n[0] + f[3] * n[1] + f[6] * n[2];
        const ny = f[1] * n[0] + f[4] * n[1] + f[7] * n[2];
        const nz = f[2] * n[0] + f[5] * n[1] + f[8] * n[2];
        n[0] = nx;
        n[1] = ny;
        n[2] = nz;
      });
      this.ball = add('mirrorBall', ball);
      this.placeBall();
    }
    this.confetti = new Confetti(this.twoSided);
    this.confetti.mesh.frustumCulled = false;
    this.confetti.mesh.matrixAutoUpdate = false;
    this.group.add(this.confetti.mesh);
    for (const m of this.group.children) (m as Mesh).renderOrder = 3;
  }

  /** The banner's lettering, in the language of the moment (fonts arrived, or the language changed). */
  redraw(): void {
    const g = this.canvas.getContext('2d');
    if (!g) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = BUTTER;
    g.fillRect(0, 0, w, h);
    // a scalloped cherry edge top and bottom
    g.fillStyle = CHERRY;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * w;
      const x1 = ((i + 1) / n) * w;
      g.beginPath();
      g.moveTo(x0, 0);
      g.lineTo(x1, 0);
      g.lineTo((x0 + x1) / 2, h * 0.12);
      g.fill();
      g.beginPath();
      g.moveTo(x0, h);
      g.lineTo(x1, h);
      g.lineTo((x0 + x1) / 2, h * 0.88);
      g.fill();
    }
    // the words, piped in icing: pink first, then white over it
    const text = t('party.bannerText');
    g.font = fontOf(bannerType(h));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = PINK;
    g.lineWidth = 9;
    g.strokeText(text, w / 2, h / 2 + 2);
    g.fillStyle = WHITE;
    g.fillText(text, w / 2, h / 2 + 2);
    this.texture.needsUpdate = true;
  }

  /** The shift drawn last, and the decorations up on it then. */
  private upFor: Sim | null = null;
  private up = 0;

  /** A new world, or a shift loaded: the plates are rebuilt, the confetti waits for its bell. */
  reset(): void {
    this.platesOld = true;
    this.confetti.reset();
    this.upFor = null;
  }

  /**
   * Every frame: the plates for what is held, the decorations up so far, the
   * ball's turn and the confetti's fall. `ending` is seconds since the bell
   * (-1 before it, Infinity for an ending not staged here).
   */
  update(sim: Sim, ending: number, dt: number, reducedMotion: boolean): void {
    const s = sim.s;
    let changed = this.platesOld;
    for (let i = 0; i < this.held.length; i++) {
      const on = s.ach[i] !== 0;
      if (this.held[i] !== on) {
        this.held[i] = on;
        changed = true;
      }
    }
    if (changed) this.rebuildPlates();
    for (let i = 0; i < this.deco.length; i++) for (const m of this.deco[i]) m.visible = i < s.party;
    // a decoration that goes up on this shift (not those up already when it was first drawn)
    if (sim === this.upFor && s.party > this.up) saw('decoration', s.party - this.up);
    this.upFor = sim;
    this.up = s.party;
    if (this.ball.visible && !reducedMotion) {
      this.turn = (this.turn + dt * BALL_SPIN) % (Math.PI * 2);
      this.placeBall();
    }
    // confetti is for the ending: none before the bell, and only if it was up to throw
    const show = CONFETTI >= 0 && s.party > CONFETTI && ending >= 0;
    this.confetti.mesh.visible = show;
    if (show) this.confetti.set(reducedMotion || !Number.isFinite(ending) ? Infinity : ending - CONFETTI_START);
  }

  /**
   * Test builds: how many decorations are up and drawn, whether any confetti is drawn and how many pieces are
   * still falling, how far the mirror ball hangs from the middle of the Pass (metres, from the world matrix
   * the shader draws with) and how far it has turned (radians).
   */
  probe(): { shown: number; plates: number; confettiShown: boolean; confettiAloft: number; ballFromPass: number; ballTurn: number } {
    let shown = 0;
    for (const ms of this.deco) if (ms.length > 0 && ms[0].visible) shown++;
    const pad = new Float64Array(3);
    surfacePoint(0, 0, 0, pad);
    const e = this.ball.matrixWorld.elements;
    const ballFromPass = Math.hypot(e[12] - pad[0], e[13] - pad[1], e[14] - pad[2]);
    const confettiAloft = this.confetti.mesh.visible ? this.confetti.aloft : 0;
    return { shown, plates: this.held.filter(Boolean).length, confettiShown: this.confetti.mesh.visible, confettiAloft, ballFromPass, ballTurn: this.turn };
  }

  /** The ball is built round the origin, already facing the right way: turned about the normal there, then put up on the gantry. */
  private placeBall(): void {
    const c = this.ballAt;
    _r.makeRotationAxis(this.ballAxis, this.turn);
    this.ball.matrix.makeTranslation(c.x, c.y, c.z).multiply(_r);
    // the scene does not update world matrices by itself (renderer.ts): what is drawn is matrixWorld
    this.ball.matrixWorld.copy(this.ball.matrix);
  }

  private rebuildPlates(): void {
    this.platesOld = false;
    if (this.plates) {
      this.group.remove(this.plates);
      this.plates.geometry.dispose();
      this.plates = null;
    }
    if (!this.held.some(Boolean)) return;
    const b = buildPlates(this.held);
    const [u, v, f] = anchor(passProp('plaques'));
    wrapOnto(b, u, v, f);
    const m = new Mesh(b.geometry(), this.solid);
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = 3;
    this.plates = m;
    this.group.add(m);
  }

  dispose(): void {
    for (const m of this.group.children) (m as Mesh).geometry.dispose();
    this.solid.dispose();
    this.twoSided.dispose();
    this.bannerMat.dispose();
    this.texture.dispose();
  }
}

const _r = new Matrix4();
