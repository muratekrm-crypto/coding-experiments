import { Buffer, BufferImageSource, BufferUsage, Geometry, Shader } from 'pixi.js';
import { RAYS, type BeanPose } from '../../squeeze/types.ts';
import { BOIL_RATE, noiseTexture, PrintMesh } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { drawFaces } from './art-face.ts';
import { drawWear } from './art-wear.ts';
import { AROUND, BACK_PARTS, FACE_PARTS, BENT_X, BENT_Y, HEAD, KIND, LIMB0, LIMB_STEPS, LIMBS, PART0, PART_TEXELS, partIndex, PARTS, ROW, type PartName } from './layout.ts';
import type { Look, Piece } from './look.ts';
import { PlateAtlas, type Cell } from './plates.ts';
import { FRAGMENT, VERTEX } from './shader.ts';

export const MOODS = ['calm', 'waiting', 'hold', 'exhale', 'squeezed', 'crushed', 'shocked', 'flying', 'annoyed', 'paying', 'asleep', 'dazed'] as const;
export type Mood = (typeof MOODS)[number];
export type Arms = 'auto' | 'none' | 'hang' | 'brace' | 'flail' | 'pay' | 'hips' | 'wheel' | 'reach';

export interface PersonDraw {
  pose: BeanPose;
  look: Look;
  mood: Mood;
  /** Packed with others: outlines are shared, limbs are hidden, hats give way. Others are drawn whole, one after another. */
  crowd: boolean;
  /** Where they look, in the units of the poses. Without it they glance about. */
  lookAt?: { x: number; y: number } | null;
  /** Length of the legs, 0 = none, 1 = standing. Default 1, or 0 in the crowd. */
  legs?: number;
  arms?: Arms;
  /** Face pressed on the glass, 0..1. Default: from `pose.wall`. */
  glass?: number;
  /** Only a head that looks out from behind somebody: its face is looked after in every other frame. */
  behind?: boolean;
}

/** What a mood does to a face. Everything glides there, except the mouth, which snaps. */
interface Face {
  /** Upper and lower lid, 0 open … 1 shut; `slant` > 0 = angry. */
  top: number;
  low: number;
  slant: number;
  /** Size of the eye and of its pupil. */
  eye: number;
  pupil: number;
  /** Brows: up (< 0), slant (> 0 = worried), pinch. */
  brow: number;
  worry: number;
  pinch: number;
  mouth: string | null;
  mouthSize: number;
  blush: number;
  /** A drawing in place of both eyes. */
  shut?: string;
}
const F = (o: Partial<Face>): Face => ({ top: 0, low: 0, slant: 0, eye: 1, pupil: 0.4, brow: 0, worry: 0, pinch: 0, mouth: null, mouthSize: 1, blush: 0.25, ...o });
const FACES: Record<Mood, Face> = {
  calm: F({}),
  waiting: F({ top: 0.2, brow: 0.03, mouth: 'm_bored', pupil: 0.36 }),
  // Full of air, for the moment before everybody lets go.
  hold: F({ top: -0.06, eye: 1.12, pupil: 0.3, brow: -0.13, worry: 0.16, mouth: 'm_pout', mouthSize: 0.92, blush: 0.9 }),
  exhale: F({ brow: -0.1, worry: 0.12, mouth: 'm_blow', shut: 'e_sleep', blush: 0.7 }),
  squeezed: F({ top: -0.12, low: 0.12, eye: 1.08, pupil: 0.33, brow: -0.04, worry: 0.3, pinch: 0.02, mouth: 'm_wavy', blush: 0.45 }),
  crushed: F({ top: -0.4, eye: 1.3, pupil: 0.2, brow: -0.13, worry: 0.4, mouth: 'm_pout', mouthSize: 1.15, blush: 0.8 }),
  shocked: F({ top: -0.5, eye: 1.3, pupil: 0.19, brow: -0.22, worry: 0.1, mouth: 'm_o', mouthSize: 1.15, blush: 0.1 }),
  flying: F({ top: -0.5, eye: 1.26, pupil: 0.21, brow: -0.18, worry: 0.34, mouth: 'm_flap', mouthSize: 1.25, blush: 0.3 }),
  annoyed: F({ top: 0.2, low: 0.12, slant: 0.42, pupil: 0.36, brow: 0.1, worry: -0.42, pinch: 0.05, mouth: 'm_rant', mouthSize: 1.05, blush: 0.55 }),
  paying: F({ brow: -0.09, worry: 0.02, mouth: 'm_grin', mouthSize: 1.12, blush: 0.6, shut: 'e_joy' }),
  asleep: F({ brow: 0, worry: 0.1, mouth: 'm_sleep', shut: 'e_sleep', blush: 0.4 }),
  dazed: F({ brow: -0.06, worry: 0.3, mouth: 'm_wavy', blush: 0.3, shut: 'e_dizzy' }),
};

interface Person {
  row: number;
  /** Time that has gone by since their face was looked after. */
  owed: number;
  look: Look | null;
  seen: number;
  mood: Mood;
  /** Time in this mood. */
  since: number;
  top: number;
  low: number;
  slant: number;
  eye: number;
  pupil: number;
  brow: number;
  worry: number;
  pinch: number;
  size: number;
  blush: number;
  gx: number;
  gy: number;
  turn: number;
  side: number;
  blinkAt: number;
  glanceAt: number;
  tx: number;
  ty: number;
  /** Hat and load lag behind the head. */
  sway: number;
  swayV: number;
  tilt: number;
  walk: number;
  pop: number;
  /** 0 = drawn free, 1 = packed; glides, so that nobody's hat jumps in the doorway. */
  packed: number;
  /** Middle of the face, away from the middle of the body, in the person's frame. */
  fx: number;
  fy: number;
}

/** Parts that move with the middle of the face. */
const FACE = new Set<PartName>(['press', 'extra', 'eyeL', 'eyeR', 'mouth', 'stache', 'nose', 'glasses', 'browL', 'browR']);

const ATLAS = 2048;
const UNIT = 128;

let shared: { atlas: PlateAtlas; source: BufferImageSource } | null = null;
/** The drawings of all people, printed once and shared by every PeopleView. */
export function peopleAtlas(): { atlas: PlateAtlas; source: BufferImageSource } {
  if (!shared) {
    const atlas = new PlateAtlas();
    drawFaces(atlas);
    drawWear(atlas);
    shared = { atlas, source: atlas.print(ATLAS, UNIT) };
  }
  return shared;
}

export interface PeopleOpts {
  /** Most people at once. Default 160. */
  max?: number;
  /** Strength of the living line, 0 = still. Default 1. */
  boil?: number;
}

/**
 * Draws many people in ONE draw call. Call `update` once a frame with everybody who is to be seen, back to front:
 *
 *   people.update([{ pose, look, mood: 'calm', crowd: true }, …], dt);
 *
 * Those with `crowd` form one packed mass, drawn where the first of them stands in the list. A pose's id is the person:
 * keep it, and blinks, glances and swaying hats carry on.
 */
export class PeopleView {
  readonly view: PrintMesh;
  boil: number;
  private readonly max: number;
  private readonly data: Float32Array;
  private readonly source: BufferImageSource;
  private readonly press: Float32Array;
  private readonly cells: Map<string, Cell>;
  private readonly people = new Map<number, Person>();
  private readonly free: number[] = [];
  private readonly index: Buffer;
  private order = new Int32Array(0);
  private orderUsed = 0;
  /** Which corners, in the order of drawing; the array only grows. */
  private corners = new Uint32Array(0);
  private time = 0;
  private frame = 0;

  constructor(opts: PeopleOpts = {}) {
    const max = (this.max = opts.max ?? 160);
    this.boil = opts.boil ?? 1;
    const { atlas, source } = peopleAtlas();
    this.cells = atlas.cells;
    this.data = new Float32Array(ROW * max * 4);
    this.source = new BufferImageSource({
      resource: this.data, width: ROW, height: max, format: 'rgba32float', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', autoGenerateMipmaps: false,
    });
    for (let i = max - 1; i >= 0; i--) this.free.push(i);
    const { vertices, count } = corners(max);
    const buffer = new Buffer({ data: vertices, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: 'people corners' });
    this.index = new Buffer({ data: new Uint32Array(0), usage: BufferUsage.INDEX | BufferUsage.COPY_DST, label: 'people order' });
    const geometry = new Geometry({
      attributes: {
        aWho: { buffer, format: 'float32x3', stride: 20, offset: 0 },
        aAt: { buffer, format: 'float32x2', stride: 20, offset: 12 },
      },
      indexBuffer: this.index,
    });
    this.press = new Float32Array([0, this.boil, ATLAS, 0]);
    const shader = Shader.from({
      gl: { vertex: VERTEX, fragment: FRAGMENT, name: 'people' },
      resources: {
        uData: this.source,
        uAtlas: source,
        uNoise: noiseTexture(),
        pressUniforms: { uPress: { value: this.press, type: 'vec4<f32>' } },
      },
    });
    this.view = new PrintMesh({ geometry, shader, label: 'people' });
    this.perPerson = count;
  }
  private readonly perPerson: number;

  destroy(): void {
    const { geometry, shader } = this.view;
    this.view.destroy();
    geometry.destroy(true);
    shader?.destroy();
    this.source.destroy();
  }

  update(list: readonly PersonDraw[], dt: number): void {
    this.time += dt;
    this.frame++;
    const b = this.view.area;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    const n = Math.min(list.length, this.max);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const d = list[i]!;
      let p = this.people.get(d.pose.id);
      if (!p) {
        if (!this.free.length) this.sweep(true);
        p = this.join(d);
      }
      p.seen = this.frame;
      if (p.row > last) last = p.row;
      // Half of the heads in the second row in one frame, the other half in the next: only where they are is always true.
      if (d.behind && p.look === d.look && p.mood === d.mood && (this.frame + p.row) % 2) {
        this.shift(p, d);
        p.owed += dt;
      } else {
        this.pose(p, d, dt + p.owed);
        p.owed = 0;
      }
      const reach = d.pose.rest * 4;
      x0 = Math.min(x0, d.pose.x - reach);
      x1 = Math.max(x1, d.pose.x + reach);
      y0 = Math.min(y0, d.pose.y - reach);
      y1 = Math.max(y1, d.pose.y + reach);
    }
    this.sweep(false);
    this.sort(list, n);
    this.press[0] = Math.floor(this.time * BOIL_RATE) % 64;
    this.press[1] = this.boil;
    this.view.shader!.resources.pressUniforms.uniforms.uPress = this.press;
    if (n) this.source.update(0, ROW * (last + 1));
    if (n) b.set(x0, y0, x1, y1);
    else b.set(0, 0, 0, 0);
    this.view.visible = n > 0;
  }

  /** Take somebody over from another view, with where they look and how their hat swings. Call it before the first `update` with them. */
  adopt(from: PeopleView, id: number): void {
    const p = from.people.get(id);
    if (!p || from === this || this.people.has(id)) return;
    from.people.delete(id);
    from.free.push(p.row);
    if (!this.free.length) this.sweep(true);
    this.people.set(id, { ...p, row: this.free.pop()!, look: null, seen: this.frame });
  }

  /** Forget people who are no longer drawn. */
  private sweep(now: boolean): void {
    if (!now && this.people.size === 0) return;
    for (const [id, p] of this.people) {
      if (p.seen < this.frame) {
        this.free.push(p.row);
        this.people.delete(id);
      }
    }
  }

  private join(d: PersonDraw): Person {
    const row = this.free.pop()!;
    const s = d.look.seed;
    const p: Person = {
      row, owed: 0, look: null, seen: 0, mood: d.mood, since: 9, top: d.look.lid, low: 0, slant: 0, eye: 1, pupil: 0.4, brow: 0, worry: 0, pinch: 0, size: 1, blush: 0.2,
      gx: 0, gy: 0, turn: s > 0.5 ? 0.4 : -0.4, side: s > 0.5 ? 1 : -1, blinkAt: 0.6 + s * 3, glanceAt: s * 1.5, tx: 0, ty: 0, sway: 0, swayV: 0, tilt: d.pose.tilt, walk: s * 6, pop: 0,
      packed: d.crowd ? 1 : 0, fx: 0, fy: 0,
    };
    const f = FACES[d.mood];
    p.top = d.look.lid + f.top;
    p.eye = f.eye;
    p.pupil = f.pupil;
    p.brow = f.brow;
    p.worry = f.worry;
    p.pinch = f.pinch;
    p.blush = f.blush;
    this.people.set(d.pose.id, p);
    return p;
  }

  /** Which corners to draw, and in what order. Only rebuilt when somebody comes, goes, changes or overtakes. */
  private sort(list: readonly PersonDraw[], n: number): void {
    if (this.order.length < n) this.order = new Int32Array(Math.max(n, this.max));
    let same = this.orderUsed === n;
    for (let i = 0; i < n; i++) {
      const p = this.people.get(list[i]!.pose.id)!;
      const key = p.row * 2 + (list[i]!.crowd ? 1 : 0);
      if (this.order[i] !== key) same = false;
      this.order[i] = key;
      if (p.look !== list[i]!.look) {
        p.look = list[i]!.look;
        same = false;
      }
    }
    if (same) return;
    this.orderUsed = n;
    let out = this.corners;
    let m = 0;
    const add = (row: number, look: Look, from: number, to: number): void => {
      const base = row * this.perPerson;
      const layers = dressOf(look);
      for (let l = from; l <= to; l++) for (const indices of layers[l]!) {
        if (m + indices.length > out.length) {
          const bigger = new Uint32Array(Math.max(65536, out.length * 2));
          bigger.set(out);
          out = bigger;
        }
        for (let k = 0; k < indices.length; k++) out[m++] = base + indices[k]!;
      }
    };
    let packed = false;
    for (let i = 0; i < n; i++) {
      const key = this.order[i]!;
      if (!(key & 1)) add(key >> 1, list[i]!.look, 0, 5);
      else if (!packed) {
        packed = true;
        // Layer by layer: all hats lie under all faces, so nobody is hidden behind somebody's hair.
        for (let l = 0; l < 6; l++) for (let j = i; j < n; j++) if (this.order[j]! & 1) add(this.order[j]! >> 1, list[j]!.look, l, l);
      }
    }
    this.view.geometry.indexCount = m;
    if (out !== this.corners) this.index.data = this.corners = out;
    else this.index.update(m * 4);
  }

  // ---------------------------------------------------------------------------------------------------------- one person

  /** They have moved, and nothing else. */
  private shift(p: Person, { pose }: PersonDraw): void {
    const { data } = this;
    const o = p.row * ROW * 4;
    data[o] = pose.x;
    data[o + 1] = pose.y;
    data[o + 2] = pose.tilt;
    for (let i = 0; i < RAYS; i++) data[o + HEAD * 4 + i] = pose.ray[i]!;
  }

  private pose(p: Person, d: PersonDraw, dt: number): void {
    const { pose, look } = d;
    const data = this.data;
    const o = p.row * ROW * 4;
    const seed = look.seed;
    const t = this.time + seed * 20;
    const cat = look.kind === 'cat';
    // A cat is never impressed.
    const mood: Mood = cat && (d.mood === 'squeezed' || d.mood === 'crushed' || d.mood === 'exhale') ? 'calm' : d.mood;
    if (p.mood !== mood) {
      p.mood = mood;
      p.since = 0;
      p.pop = 1;
    }
    p.since += dt;
    p.pop *= Math.pow(2, -dt / 0.05);
    const sq = Math.max(0, Math.min(1, pose.squeeze));

    // -- outline
    const ray = pose.ray;
    for (let i = 0; i < RAYS; i++) data[o + HEAD * 4 + i] = ray[i]!;
    const ct = Math.cos(pose.tilt);
    const st = Math.sin(pose.tilt);
    const reach = (a: number): number => {
      const s = (((a + pose.tilt) / (Math.PI * 2)) * RAYS + RAYS * 4) % RAYS;
      const i = Math.floor(s);
      const f = s - i;
      return ray[i % RAYS]! * (1 - f) + ray[(i + 1) % RAYS]! * f;
    };
    const span = (a: number): number => (reach(a) * 2 + reach(a - 0.45) + reach(a + 0.45)) * 0.262;
    const R = span(0);
    const B = span(Math.PI / 2);
    const L = span(Math.PI);
    const T = span(-Math.PI / 2);
    const rest = pose.rest;
    // Features give way less than the body: a squashed face must stay a face.
    const give = (r: number): number => Math.pow(r, r > 1 ? 0.45 : 0.75) * rest;
    const fx = give((L + R) / 2 / rest);
    const fy = give((T + B) / 2 / rest);
    const lw = 1.7 + rest * 0.068;
    p.packed += ((d.crowd ? 1 : 0) - p.packed) * (1 - Math.pow(2, -dt / 0.07));
    const ox = (pose.midX ?? 0) * 0.85;
    const oy = (pose.midY ?? 0) * 0.85;
    p.fx = Math.max(-0.4, Math.min(0.4, (ox * ct + oy * st) / ((L + R) / 2)));
    p.fy = Math.max(-0.4, Math.min(0.4, (-ox * st + oy * ct) / ((T + B) / 2)));
    set4(data, o, 0, pose.x, pose.y, pose.tilt, rest);
    set4(data, o, 1, L, R, T, B);
    set4(data, o, 2, 1 - p.packed * (0.38 + 0.36 * sq), p.blush, lw, seed);
    const flush = 0.16 * Math.max(0, sq - 0.25) + (mood === 'annoyed' ? 0.12 : 0);
    // Many small faces side by side turn into one brown field; in the crowd everybody is printed a little lighter.
    const skin = cat ? look.skin : mix(mix(look.skin, TOMATO, flush), PAPER, 0.13 * p.packed);
    set4(data, o, 3, look.clothes.a, look.clothes.b, skin, p.blush);
    const wearCell = this.cells.get(look.clothes.cell)!;
    set4(data, o, PART0 - 2, fx, fy, wearCell.box[1] + 1.12 - wearCell.box[3], 0);
    set4(data, o, PART0 - 1, wearCell.uv[0], wearCell.uv[1], wearCell.uv[2], wearCell.uv[3]);

    // -- attention
    const face = FACES[mood];
    const glass = d.glass ?? Math.max(0, Math.min(1, (pose.wall - 0.12) * 4));
    if (d.lookAt) {
      const dx = d.lookAt.x - pose.x;
      const dy = d.lookAt.y - pose.y;
      const l = Math.hypot(dx, dy) + rest * 1.5;
      p.tx = (dx * ct + dy * st) / l;
      p.ty = (-dx * st + dy * ct) / l;
    } else if (t > p.glanceAt) {
      const r = rnd(seed, Math.floor(t * 10));
      p.glanceAt = t + 0.8 + 2.6 * r;
      const a = r * 40;
      p.tx = Math.cos(a) * 0.95;
      p.ty = Math.sin(a) * 0.5 + (mood === 'crushed' ? -0.35 : 0.08);
    }
    const quick = 1 - Math.pow(2, -dt / 0.045);
    const slow = 1 - Math.pow(2, -dt / 0.13);
    p.gx += (p.tx - p.gx) * quick;
    p.gy += (p.ty - p.gy) * quick;
    p.turn += (Math.max(-1, Math.min(1, p.tx * 1.1)) - p.turn) * slow;
    if (p.turn > 0.18) p.side = 1;
    else if (p.turn < -0.18) p.side = -1;
    // Tremble when it is really tight.
    const shake = Math.max(0, sq - 0.7) * 0.05;
    const jx = shake * Math.sin(t * 61);
    const jy = shake * Math.sin(t * 73 + 1);

    // -- the face glides to its mood
    const k = 1 - Math.pow(2, -dt / 0.055);
    const lidRest = look.lid * (face.top < -0.2 ? 0.2 : 1);
    p.top += (Math.max(0, lidRest + face.top) - p.top) * k;
    p.low += (face.low - p.low) * k;
    p.slant += (face.slant - p.slant) * k;
    p.eye += (face.eye - p.eye) * k;
    p.pupil += (face.pupil - p.pupil) * k;
    p.brow += (face.brow - p.brow) * k;
    p.worry += (face.worry - p.worry) * k;
    p.pinch += (face.pinch - p.pinch) * k;
    p.size += (face.mouthSize - p.size) * k;
    p.blush += (face.blush - p.blush) * k;
    if (t > p.blinkAt + 0.13) p.blinkAt = t + 1.4 + 3.6 * rnd(seed, Math.floor(t * 7));
    const blink = t > p.blinkAt ? 1 : 0;

    // -- parts
    const part = (name: PartName, cell: string | null, x: number, y: number, rot: number, sx: number, sy: number, a: number, b: number, mode = 0, alpha = 1): void => {
      const at = PART0 + partIndex[name] * PART_TEXELS;
      const c = cell === null ? undefined : this.cells.get(cell);
      if (!c) {
        set4(data, o, at + 1, 0, 0, 0, 0);
        return;
      }
      const face = FACE.has(name);
      set4(data, o, at, face ? x + p.fx : x, face ? y + p.fy : y, rot, a);
      set4(data, o, at + 1, sx, sy, b, mode * 2 + alpha);
      set4(data, o, at + 2, c.box[0], c.box[1], c.box[2], c.box[3]);
      set4(data, o, at + 3, c.uv[0], c.uv[1], c.uv[2], c.uv[3]);
    };
    const none = (name: PartName): void => part(name, null, 0, 0, 0, 0, 0, 0, 0);
    const piece = (name: PartName, w: Piece | null, x = 0, y = 0, rot = 0, sx = 1, sy = sx, mode = 0): void =>
      w ? part(name, w.cell, x, y, rot, sx, sy, w.a, w.b, mode) : none(name);

    const turn = p.turn;
    const side = p.side;
    const eyeY = cat ? -0.2 : -0.26;
    const press = glass > 0.02 ? glass : 0;
    // Eyes.
    const wink = look.strain === 'wink';
    for (const s of [-1, 1] as const) {
      const name = s < 0 ? 'eyeL' : 'eyeR';
      const far = 1 - 0.2 * turn * s;
      const size = look.eyeSize * p.eye * (1 + (seed > 0.5 ? 0.05 : -0.05) * s);
      const x = s * look.eyeGap * (p.eye > 1.12 ? 1.06 : 1) + 0.15 * turn + jx;
      const y = eyeY + 0.05 * p.gy + jy;
      let cell = face.shut ?? null;
      if (mood === 'crushed' && (look.strain === 'shut' || (wink && s === side))) cell = 'e_tight';
      if (mood === 'squeezed' && wink && s === side) cell = 'e_tight';
      if (look.glasses?.cell === 'g_sun' && mood !== 'crushed' && mood !== 'shocked' && mood !== 'flying') {
        none(name);
        continue;
      }
      if (cell) {
        part(name, cell, x, y, 0, s * look.eyeSize * far * 1.02, look.eyeSize * 1.02, PAPER, PAPER);
        continue;
      }
      const at = PART0 + partIndex[name] * PART_TEXELS;
      const pr = p.pupil;
      const room = 0.92 - pr;
      const top = blink ? 1 : p.top;
      set4(data, o, at, x + p.fx, y + p.fy, 0, mix(skin, TOMATO, cat ? 0 : 0.12));
      set4(data, o, at + 1, s * 0.235 * size * far, 0.3 * size, p.slant * (cat ? 0.4 : 1), 4 + Math.min(1.9, pr));
      set4(data, o, at + 2, -1.55, -1.55, 1.55, 1.55);
      const px = Math.max(-room, Math.min(room, p.gx * 0.62)) * s;
      const py = Math.max(-room, Math.min(room, p.gy * 0.7 + Math.max(0, top - 0.3) * 0.6));
      set4(data, o, at + 3, top, p.low, px, py + 2 + 4 * ((look.bags ? 1 : 0) + (look.lashes ? 2 : 0)));
    }
    // Nose, mouth, moustache: nearer to us than the eyes, so they move more when the head turns.
    const flat = 1 + 0.3 * press;
    part('nose', look.nose, 0.05 * side + 0.13 * turn + jx, -0.05 + jy + 0.02 * p.gy, 0.08 * press * side, side * 0.8 * look.noseSize * flat, (0.8 * look.noseSize * (1 + 0.1 * p.pop)) / flat, skin, INK);
    if (cat) part('nose', 'n_cat', 0.12 * turn, 0.16, 0, 0.85, 0.85, PAPER, PINK);
    let mouth = face.mouth ?? look.mouth;
    if (mood === 'squeezed') mouth = seed < 0.4 ? 'm_grit' : seed < 0.75 ? 'm_wavy' : 'm_frown';
    if (mood === 'crushed') mouth = look.strain === 'shut' ? (seed < 0.5 ? 'm_grit' : 'm_pout') : seed < 0.7 ? 'm_pout' : 'm_scream';
    if (mood === 'flying') mouth = seed < 0.5 ? 'm_flap' : 'm_scream';
    if (mood === 'waiting' && seed < 0.4) mouth = 'm_flat';
    if (cat) mouth = mood === 'flying' || mood === 'shocked' || mood === 'annoyed' ? 'm_yowl' : 'm_cat';
    if (look.kind === 'hiccupper' && Math.sin(t * 2.4) > 0.86 && mood !== 'flying') mouth = 'm_o';
    const stache = look.stache !== null;
    // Lips are the skin with some colour on it, whoever it is; painted ones only when closed.
    const lips = mouth === 'm_lips' ? mix(skin, look.lips, 0.75) : mix(skin, TOMATO, 0.42);
    const my = (cat ? 0.38 : stache ? 0.47 : 0.4) + jy;
    const teeth = mouth === 'm_grit' || mouth === 'm_grin' || mouth === 'm_scream' || mouth === 'm_flap' || mouth === 'm_rant' || mouth === 'm_yowl';
    const ms = 0.86 * p.size * (1 + 0.25 * p.pop);
    part('mouth', mouth, 0.1 * turn + 0.08 * press * side + jx, my, press * 0.12 * side, side * ms * (1 + 0.12 * sq), ms * (1 + 0.1 * sq), teeth || mouth === 'm_o' || mouth === 'm_sleep' ? mix(TOMATO, PINK, 0.35) : lips, mouth === 'm_sleep' ? mix(TURQUOISE, PAPER, 0.6) : PAPER);
    const huff = mood === 'exhale' ? 0.04 * Math.sin(t * 14) : 0;
    piece('stache', look.stache, 0.12 * turn + jx, 0.22 + jy + huff, 0.05 * Math.sin(t * 1.3), 0.84 * (1 + 0.1 * sq), 0.84 * (1 - 0.08 * sq));
    // Brows.
    for (const s of [-1, 1] as const) {
      const x = s * (look.eyeGap + 0.03 - p.pinch) + 0.13 * turn + jx;
      const lift = eyeY - 0.3 * look.eyeSize * (0.62 + 0.4 * p.eye) + look.browY + p.brow + (s === side ? -0.025 : 0.015);
      const rot = s * (look.browTilt * 0.8 + p.worry);
      if (cat) none(s < 0 ? 'browL' : 'browR');
      else part(s < 0 ? 'browL' : 'browR', look.brow, x, lift + jy, rot, s * 0.84, 0.84, look.hairColor, PAPER);
    }
    piece('glasses', look.glasses, 0.14 * turn + jx, eyeY + 0.02 + jy, 0.1 * press * side + (sq > 0.6 ? 0.14 * (seed - 0.5) * 2 : 0), 0.86 * look.eyeSize * (1 + 0.1 * (p.eye - 1)), 0.9 * look.eyeSize);
    if (look.old) part('extra', 'x_wrinkle', 0.1 * turn, -0.2, 0, 1, 1, INK, INK);
    else if (look.mole) part('extra', 'x_mole', 0.42 + 0.1 * turn, 0.26, 0, 1.1, 1.1, INK, INK);
    else none('extra');
    if (press > 0.35 && !cat) part('press', 'x_press', 0.42 * side + 0.05 * turn, 0.14, 0, side * 0.9 * press, 0.9 * press, mix(skin, PAPER, 0.4), PAPER);
    else none('press');

    // -- hair and hats: they lag behind and tip over
    const dTilt = pose.tilt - p.tilt;
    p.tilt = pose.tilt;
    p.swayV += (-p.sway * 160 - p.swayV * 9) * dt - dTilt * 5 - (pose.vx * ct + pose.vy * st) * 0.0009 * dt * 60 * 0.3;
    p.sway = Math.max(-0.5, Math.min(0.5, p.sway + p.swayV * dt));
    const tip = p.sway * 0.6 + sq * 0.3 * (seed - 0.5) * 2;
    const lift = mood === 'flying' ? -0.2 - 0.04 * Math.sin(t * 9) : mood === 'shocked' ? -0.1 * Math.min(1, p.since * 12) : 0;
    piece('ears', look.ears ? { cell: 'x_ears', a: skin, b: skin } : null);
    piece('rings', look.rings === null ? null : { cell: 'x_rings', a: look.rings, b: PAPER }, 0, 0, p.sway * 0.4);
    if (cat) part('ears', 'x_whisker', 0, 0.02, 0, 1, 1, INK, INK);
    piece('beard', look.beard?.cell === 's_goatee' ? null : look.beard);
    if (look.beard?.cell === 's_goatee') part('beard', 's_goatee', 0.1 * turn, 0.66, 0, 0.9, 0.9, look.beard.a, look.beard.b);
    piece('hair', look.hair, 0, 0, tip * 0.12);
    const scarf = look.hat?.cell === 'c_scarf' || look.hat?.cell === 'c_hijab';
    piece('hat', look.hat, scarf ? 0 : tip * 0.3, scarf ? 0 : lift, scarf ? tip * 0.1 : tip, scarf ? 1 : side, 1);
    piece('neck', look.neck);

    this.limbs(p, d, { o, t, sq, ct, st, L, R, T, B, rest, skin, mood, part, none, piece, dt });
  }

  private limbs(p: Person, d: PersonDraw, c: Ctx): void {
    const { pose, look } = d;
    const { o, t, ct, st, L, R, T, B, rest, skin, mood, part, none, piece, sq } = c;
    const data = this.data;
    const cat = look.kind === 'cat';
    const seed = look.seed;
    const mapX = (u: number): number => u * (L + (R - L) * smooth01((u + 1) / 2));
    const mapY = (v: number): number => v * (T + (B - T) * smooth01((v + 1) / 2));
    /** Person frame to world. */
    const wx = (u: number, v: number): number => pose.x + mapX(u) * ct - mapY(v) * st;
    const wy = (u: number, v: number): number => pose.y + mapX(u) * st + mapY(v) * ct;
    const limb = (i: number, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, color: number): void => {
      set4(data, o, LIMB0 + i * 2, x0, y0, x1, y1);
      set4(data, o, LIMB0 + i * 2 + 1, x2, y2, w, color);
    };
    const gone = (i: number): void => limb(i, pose.x, pose.y, pose.x, pose.y, pose.x, pose.y, 0, 0);

    // Legs hang from the lowest part of the outline and stand on the ground below it.
    const legs = d.legs ?? (d.crowd ? 0 : 1);
    const pants = look.trousers;
    const speed = Math.abs(pose.vx);
    p.walk += c.dt * (4 + speed * 0.06) * (speed > 8 ? 1 : 0);
    if (legs > 0.02) {
      const air = mood === 'flying' || mood === 'crushed' || mood === 'squeezed';
      const len = rest * 0.52 * legs;
      for (const s of [-1, 1] as const) {
        const i = s < 0 ? 0 : 1;
        const u = 0.36 * s * look.wide;
        const x0 = wx(u, 0.86);
        const y0 = wy(u, 0.86);
        const gait = speed > 8 ? Math.sin(p.walk + (s > 0 ? Math.PI : 0)) : 0;
        const lift = speed > 8 ? Math.max(0, Math.cos(p.walk + (s > 0 ? Math.PI : 0))) : 0;
        let fxw = x0 + gait * rest * 0.34;
        let fyw = pose.y + B * ct + Math.abs(st) * rest * 0.2 + len - lift * rest * 0.2;
        let rot = -pose.tilt * 0.4 - lift * 0.35;
        const kick = air ? 1 : 0;
        if (kick) {
          const a = Math.sin(t * (mood === 'flying' ? 13 : 8) + s * 1.4);
          fxw = pose.x + (mapX(u * 1.35) + a * rest * 0.22) * ct - (B + len * 1.1) * st;
          fyw = pose.y + (mapX(u * 1.35) + a * rest * 0.22) * st + (B + len * (1.1 - 0.2 * Math.abs(a))) * ct;
          rot = a * 0.5 + s * 0.2;
        }
        limb(i, x0, y0, (x0 + fxw) / 2 + (kick ? 0 : p.side * lift * rest * 0.16), (y0 + fyw) / 2, fxw, fyw, rest * (cat ? 0.12 : 0.135), cat ? look.skin : look.kind === 'wrestler' ? look.clothes.a : pants);
        // Shoes are placed in the person's frame, so undo tilt and mapping.
        const [u2, v2] = inverse(fxw - pose.x, fyw - pose.y, ct, st, L, R, T, B);
        const point = kick ? s : p.side;
        part(s < 0 ? 'shoeL' : 'shoeR', look.shoes.cell, u2, v2, rot, point * 0.78, 0.78, look.shoes.a, look.shoes.b, 1);
      }
    } else {
      gone(0);
      gone(1);
      none('shoeL');
      none('shoeR');
    }

    // Arms.
    let arms = d.arms ?? 'auto';
    if (arms === 'auto') {
      if (d.crowd) arms = 'none';
      else if (mood === 'flying') arms = 'flail';
      else if (mood === 'paying') arms = 'pay';
      else if (mood === 'annoyed') arms = 'hips';
      else if (mood === 'squeezed' || mood === 'crushed' || mood === 'shocked') arms = 'brace';
      else arms = 'hang';
    }
    const free = arms === 'hang' || arms === 'pay' || arms === 'hips' || arms === 'none';
    const swing = speed > 8 ? 0.2 * Math.sin(p.walk) : 0.03 * Math.sin(t * 1.7);
    const thick = rest * (look.kind === 'wrestler' ? 0.2 : cat ? 0.1 : 0.135);
    none('load');
    none('back');
    if (look.load) piece('load', look.load, p.sway * 0.4, -1.16 - (look.hat ? 0.12 : 0) + 0.3 * p.packed, p.sway * 0.5, d.crowd ? 0.62 : 0.86, (d.crowd ? 0.62 : 0.86) * (1 + 0.1 * p.pop), 1);
    if (look.back) {
      const tail = cat ? Math.sin(t * 2.1) * 0.16 : 0;
      if (cat) piece('back', look.back, d.crowd ? 0.5 : 0.72, d.crowd ? -0.1 : 0.62, tail - 0.1, 0.8, 0.8, 1);
      else piece('back', look.back, 0.02, 0.04, p.sway * 0.2, p.side, 1);
    }
    for (const s of [-1, 1] as const) {
      const left = s < 0;
      const hand = left ? 'handL' : 'handR';
      const propName = left ? 'propL' : 'propR';
      const prop = left ? look.left : look.right;
      let hu = s * (1.06 + 0.06 * look.pear);
      let hv = 0.92;
      let bend = 0.2;
      let cell = cat ? 'k_paw' : 'k_rest';
      let rot = -s * 0.25;
      let held = prop;
      let hideArm = false;
      if (arms === 'none') {
        // In the crowd a few have a palm against the glass; carried things stay in sight.
        const palm = !cat && !prop && rnd(seed, left ? 5 : 6) < 0.1 + 0.5 * Math.min(1, pose.wall * 3) && sq > 0.15;
        hideArm = true;
        if (palm) {
          cell = 'k_open';
          hu = s * 0.66;
          hv = 0.62;
          rot = Math.PI + s * 0.35;
        } else cell = '';
      } else if (arms === 'hang') {
        hu += swing * s * 0.4;
        hv += 0.04 * Math.sin(t * 1.7 + s);
        if (speed > 8) hu = s * 0.98 + swing;
      } else if (arms === 'flail') {
        const a = -0.7 + 0.75 * Math.sin(t * 15 + s * 1.2 + seed * 9);
        hu = s * (1.05 + 0.55 * Math.cos(a));
        hv = 0.25 + 1.05 * Math.sin(a);
        cell = cat ? 'k_paw' : 'k_open';
        rot = s * (-Math.PI / 2 - a * 1.0);
        bend = -0.3;
        held = prop && prop.cell === 'p_balloons' ? prop : null;
      } else if (arms === 'brace') {
        const w = 0.06 * Math.sin(t * 11 + s);
        hu = s * 1.42;
        hv = -0.42 + w;
        cell = cat ? 'k_paw' : 'k_open';
        rot = Math.PI + s * 0.45 + w;
        bend = 0.5;
        held = prop && prop.cell === 'p_balloons' ? prop : null;
      } else if (arms === 'pay' && s === p.side) {
        hu = s * 1.5;
        hv = -0.1 + 0.06 * Math.sin(t * 6);
        cell = cat ? 'k_paw' : 'k_fist';
        rot = Math.PI + s * 0.5;
        held = null;
      } else if (arms === 'hips') {
        hu = s * 1.0;
        hv = 0.62;
        cell = cat ? 'k_paw' : 'k_fist';
        rot = s * 1.1;
        bend = 0.9;
        held = null;
      } else if (arms === 'wheel') {
        hu = 1.26 + s * 0.06;
        hv = 0.5 + s * 0.15;
        cell = 'k_fist';
        rot = -1.2;
        bend = 0.4;
        held = null;
      } else if (arms === 'reach') {
        hu = 1.35;
        hv = -0.05 + s * 0.24;
        cell = 'k_open';
        rot = -Math.PI / 2 + s * 0.2;
        held = null;
      }
      // Special trades.
      const calmArms = arms === 'hang' || arms === 'pay';
      if (look.load && calmArms && !(arms === 'pay' && s === p.side) && s === (p.side > 0 ? -1 : 1)) {
        hu = s * 1.02;
        hv = -1.32;
        cell = 'k_open';
        rot = Math.PI + s * 0.1;
        bend = 0.9;
      }
      if (look.kind === 'musician' && free && arms !== 'none') {
        const pluck = Math.sin(t * 9) * 0.05;
        if (left) {
          hu = -0.32 + pluck;
          hv = 0.78 + pluck * 0.6;
          cell = 'k_fist';
          rot = -1.9;
          bend = 0.75;
        } else {
          hu = 0.92 + 0.06 * Math.sin(t * 2.2);
          hv = 0.02 - 0.06 * Math.sin(t * 2.2);
          cell = 'k_fist';
          rot = 2.2;
          bend = 0.4;
        }
      }
      if (look.kind === 'balloons' && !left && arms !== 'none') {
        hu = 1.24;
        hv = 0.0 + 0.04 * Math.sin(t * 1.2);
        cell = 'k_fist';
        rot = Math.PI + 0.3;
      }
      if (look.kind === 'hiccupper' && !left && calmArms && !(arms === 'pay' && p.side === 1)) {
        hu = 0.92;
        hv = 0.6;
        cell = 'k_fist';
        rot = 2.5;
        bend = 0.7;
      }
      if (look.kind === 'student' && !left && calmArms && !(arms === 'pay' && p.side === 1)) {
        hu = 0.8;
        hv = 0.82;
        rot = 0.9;
        bend = 0.8;
      }
      if (cell === '') none(hand);
      else part(hand, cell, hu, hv, rot, (cell === 'k_open' ? 1 : s) * (look.kind === 'wrestler' ? 1.25 : 0.98), look.kind === 'wrestler' ? 1.25 : 0.98, cat ? look.skin : skin, PAPER, 1);
      if (hideArm) gone(2 + (left ? 0 : 1));
      else {
        const low = arms === 'wheel' ? 0.86 : 0.44;
        const sx = wx(s * (arms === 'wheel' ? 0.5 : 0.8), low);
        const sy = wy(s * (arms === 'wheel' ? 0.5 : 0.8), low);
        const ex = wx(hu, hv);
        const ey = wy(hu, hv);
        const mx = (sx + ex) / 2 + s * bend * rest * 0.6 * ct;
        const my = (sy + ey) / 2 + s * bend * rest * 0.6 * st + Math.abs(bend) * rest * 0.18;
        limb(2 + (left ? 0 : 1), sx, sy, mx, my, ex, ey, thick, cat ? look.skin : look.kind === 'wrestler' ? skin : look.sleeves);
      }
      // Things in hands.
      if (arms === 'pay' && s === p.side) part(propName, 'p_coin', hu + s * 0.12, hv - 0.42, 0.2 * Math.sin(t * 5), 1.1, 1.1, SUNFLOWER, PAPER, 1);
      else if (!held) none(propName);
      else if (held.cell === 'p_balloons') {
        const pack = d.crowd ? 0.6 : 0.92;
        const drift = Math.sin(t * 0.9) * 0.05 - pose.tilt * 0.9 - pose.vx * 0.0008;
        piece(propName, held, d.crowd ? 0.3 : hu, d.crowd ? -0.5 : hv - 0.12, drift, pack, pack, 1);
      } else if (held.cell === 'p_saz') piece(propName, held, d.crowd ? 0.12 : 0.16, d.crowd ? 0.42 : 0.5, 0.05 * Math.sin(t * 2), d.crowd ? 0.78 : 0.95, d.crowd ? 0.78 : 0.95, 1);
      else if (d.crowd) piece(propName, held, s * 0.62, held.cell === 'p_books' || held.cell === 'p_bottle' ? 0.6 : 0.36, s * 0.12, 0.62, 0.62, 1);
      else if (held.cell === 'p_bottle') piece(propName, held, hu + 0.06, hv - 0.2, 0.25, 0.9, 0.9, 1);
      else if (held.cell === 'p_books') piece(propName, held, hu - 0.08, hv - 0.06, -0.1, 0.95, 0.95, 1);
      else piece(propName, held, hu, hv + 0.24, -p.sway * 0.6 + swing * 0.3 - pose.tilt * 0.8, 0.92, 0.92, 1);
    }

    // Effects.
    none('fx1');
    none('fx2');
    if (cat) return;
    if (mood === 'crushed' || mood === 'squeezed') {
      const u = (t * 0.7 + seed) % 1;
      if (mood === 'crushed' || seed > 0.5) part('fx1', 'x_sweat', 0.62 * -p.side, -0.42 + u * u * 0.6, 0.2 * -p.side, 0.9 * Math.min(1, u * 5), 0.9 * Math.min(1, u * 5) * (1 + 0.3 * u), mix(TURQUOISE, PAPER, 0.62), PAPER);
    } else if (mood === 'asleep') {
      const u = 0.5 + 0.5 * Math.sin(t * 1.6);
      part('fx1', 'x_bubble', 0.26 * p.side + 0.13 * p.turn + 0.2 * u * p.side, 0.16, 0, 0.35 + 0.75 * u, 0.35 + 0.75 * u, mix(TURQUOISE, PAPER, 0.7), PAPER);
    } else if (mood === 'exhale') {
      const u = (p.since * 1.3) % 1;
      const away = p.side * (0.52 + 0.5 * u);
      part('fx2', 'x_puff', away, 0.38 - 0.1 * u, 0, p.side * (0.35 + 0.5 * u), 0.35 + 0.5 * u, PAPER, PAPER, 0, 1);
      if (u > 0.82) none('fx2');
    } else if (mood === 'dazed') {
      part('fx2', 'x_stars', 0.06 * Math.sin(t * 4), -1.24, 0.1 * Math.sin(t * 3), Math.cos(t * 2) > 0 ? 0.9 : -0.9, 0.9, SUNFLOWER, PAPER);
    } else if (look.kind === 'hiccupper' && Math.sin(t * 2.4) > 0.86) {
      part('fx2', 'x_hic', 0.1, -1.9, 0, 1, 1, INK, INK);
    }
  }
}

interface Ctx {
  o: number; t: number; dt: number; sq: number; ct: number; st: number; L: number; R: number; T: number; B: number;
  rest: number; skin: number; mood: Mood;
  part: (name: PartName, cell: string | null, x: number, y: number, rot: number, sx: number, sy: number, a: number, b: number, mode?: number, alpha?: number) => void;
  none: (name: PartName) => void;
  piece: (name: PartName, w: Piece | null, x?: number, y?: number, rot?: number, sx?: number, sy?: number, mode?: number) => void;
}

function set4(d: Float32Array, o: number, texel: number, a: number, b: number, c: number, e: number): void {
  const i = o + texel * 4;
  d[i] = a;
  d[i + 1] = b;
  d[i + 2] = c;
  d[i + 3] = e;
}

function smooth01(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
}

/** World offset to person frame: the reverse of what the shader does with a flat part's place. */
function inverse(dx: number, dy: number, ct: number, st: number, L: number, R: number, T: number, B: number): [number, number] {
  const x = dx * ct + dy * st;
  const y = -dx * st + dy * ct;
  let u = x / (x < 0 ? L : R);
  let v = y / (y < 0 ? T : B);
  for (let i = 0; i < 4; i++) {
    u = x / (L + (R - L) * smooth01((u + 1) / 2));
    v = y / (T + (B - T) * smooth01((v + 1) / 2));
  }
  return [u, v];
}

/** A fixed random number for a person and an occasion. */
function rnd(seed: number, n: number): number {
  const x = Math.sin(seed * 9301.7 + n * 127.13) * 43758.5453;
  return x - Math.floor(x);
}

/** The corners of what somebody wears, layer by layer, for the first person of a view: the lists are those of `LAYERS`. A copy for each of a thousand looks was 10 MB. */
const dresses = new WeakMap<Look, Uint16Array[][]>();
function dressOf(look: Look): Uint16Array[][] {
  let all = dresses.get(look);
  if (!all) dresses.set(look, (all = LAYERS.map((layer) => layer.filter(([part]) => part < 0 || worn(look, part)).map(([, indices]) => indices))));
  return all;
}

/** Does this look need the part at all? What nobody wears is not sent through the pipeline. */
function worn(l: Look, part: number): boolean {
  switch (PARTS[part]![0]) {
    case 'back': return l.back !== null;
    case 'ears': return l.ears || l.kind === 'cat';
    case 'rings': return l.rings !== null;
    case 'beard': return l.beard !== null;
    case 'stache': return l.stache !== null;
    case 'extra': return l.old || l.mole;
    case 'hair': return l.hair !== null;
    case 'glasses': return l.glasses !== null;
    case 'neck': return l.neck !== null;
    case 'hat': return l.hat !== null;
    case 'load': return l.load !== null;
    case 'propL': return true;
    default: return true;
  }
}

/** Layer → list of [part or -1, corner numbers]. Layers: behind, shadow, fill, line, worn round the head, face and hands. */
const LAYERS: [number, Uint16Array][][] = [[], [], [], [], [], []];

/** The corners of `max` people; fills LAYERS with the indices for one of them. */
function corners(max: number): { vertices: Float32Array; count: number } {
  const v: number[] = [];
  const put = (kind: number, part: number, x: number, y: number): number => v.push(kind, part, x, y) / 4 - 1;
  const first = LAYERS[1]!.length === 0;
  const add = (layer: number, part: number, idx: number[]): void => {
    if (first) LAYERS[layer]!.push([part, Uint16Array.from(idx)]);
  };
  const grid = (kind: number, part: number, nx: number, ny: number, y0 = 0, y1 = 1): number[] => {
    const idx: number[] = [];
    const base = v.length / 4;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) put(kind, part, i / (nx - 1), y0 + ((y1 - y0) * j) / (ny - 1));
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = base + j * nx + i;
      idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx);
    }
    return idx;
  };
  const fan = (kind: number): number[] => {
    const idx: number[] = [];
    const mid = put(kind, 0, 0, 0);
    for (let i = 0; i < AROUND; i++) put(kind, 0, i, 1);
    for (let i = 0; i < AROUND; i++) idx.push(mid, mid + 1 + i, mid + 1 + ((i + 1) % AROUND));
    return idx;
  };
  for (let i = 0; i < 2; i++) add(0, -1, grid(KIND.limb, i, LIMB_STEPS, 2, -1, 1));
  PARTS.forEach(([, shape], i) => {
    if (i < BACK_PARTS) add(0, i, shape === 'flat' ? grid(KIND.flat, i, 2, 2) : grid(KIND.bent, i, BENT_X, BENT_Y));
  });
  add(1, -1, fan(KIND.shadow));
  add(2, -1, fan(KIND.fill));
  {
    const idx: number[] = [];
    const base = v.length / 4;
    for (let i = 0; i < AROUND; i++) {
      put(KIND.line, 0, i, -1);
      put(KIND.line, 0, i, 1);
    }
    for (let i = 0; i < AROUND; i++) {
      const a = base + i * 2;
      const b = base + ((i + 1) % AROUND) * 2;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    add(3, -1, idx);
  }
  const arms: [number, number[]][] = [];
  for (let i = 2; i < LIMBS; i++) arms.push([-1, grid(KIND.limb, i, LIMB_STEPS, 2, -1, 1)]);
  PARTS.forEach(([name, shape], i) => {
    if (i < BACK_PARTS) return;
    // Bags hang under the hands, arms lie over the body and its hat, hands over what they hold.
    if (name === 'propL') for (const [p, idx] of arms) add(5, p, idx);
    add(i < FACE_PARTS ? 4 : 5, i, shape === 'flat' ? grid(KIND.flat, i, 2, 2) : grid(KIND.bent, i, BENT_X, BENT_Y));
  });
  const count = v.length / 4;
  const out = new Float32Array(max * count * 5);
  for (let r = 0, k = 0; r < max; r++) {
    for (let i = 0; i < v.length; i += 4) {
      out[k++] = r;
      out[k++] = v[i]!;
      out[k++] = v[i + 1]!;
      out[k++] = v[i + 2]!;
      out[k++] = v[i + 3]!;
    }
  }
  return { vertices: out, count };
}

