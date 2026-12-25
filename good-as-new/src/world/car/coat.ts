/**
 * What lies on the parts and what time has done to them: grease, dust, soot, water, dried coolant,
 * rust, grey and cracked rubber. All of it is written into the vertices a batch has anyway, so a
 * filthy engine costs what a clean one does.
 *
 * This is the coarse truth, as fine as the corners of the mesh: enough to see from an arm's length
 * where something leaks. Maps that a rag can wipe come on top of it (task 1.17), see `soils`.
 */
import { Matrix3, Matrix4, Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';
import { colourIndex, craftIndex } from '../render/vertex.ts';
import type { Batch, Piece, Sheet } from './batch.ts';
import { ledger } from './ledger.ts';
import type { Ledger } from './ledger.ts';
import { CORNERS } from './steps.ts';
import type { Steps } from './steps.ts';
import { smooth, wander } from './sums.ts';

/**
 * What a part looks like, each from 0 to 1. `crust` is dried coolant, pale and with a hem. `fur` are
 * the green and white salts on lead and copper. `perished` rubber is grey, dull and cracked,
 * `glazed` rubber polished. `worn` is rubbed bare at the edges, `black` like a plug that doesn't burn.
 */
export const LOOKS = ['oil', 'dust', 'soot', 'wet', 'crust', 'rust', 'fur', 'perished', 'glazed', 'worn', 'black'] as const;
export type Look = Ledger<(typeof LOOKS)[number]>;
export const plain = (): Look => ledger(LOOKS);

/** What a spot can leave on its surroundings. */
export const STAINS = ['oil', 'soot', 'wet', 'crust'] as const;
export type Stain = (typeof STAINS)[number];

/** A place on the car that dirties whatever is near it. */
export interface Spot {
  readonly id: string;
  /** In the space of the car. */
  readonly at: Vector3;
  /** Metres. */
  readonly reach: number;
  /** It runs down from here, so below it reaches further. */
  readonly runs?: boolean;
  /** Thrown off by something that turns in this plane: how many times less far it gets sideways. */
  readonly flat?: number;
  /** Only parts that this lets through. */
  readonly on?: (piece: string) => boolean;
}
export type Stains = Ledger<Stain>;
export const spotless = (): Stains => ledger(STAINS);

const C = {
  soot: colourIndex('soot'), rust: colourIndex('rust'), rustLight: colourIndex('rust_light'), chalk: colourIndex('chalk'),
  white: colourIndex('white'), green: colourIndex('plaster_green'), turquoise: colourIndex('turquoise'),
  greyDark: colourIndex('grey_dark'), charcoal: colourIndex('charcoal'),
};
const K = { rust: craftIndex('rust'), plaster: craftIndex('plaster'), rubber: craftIndex('rubber'), glow: craftIndex('glow') };
/** Bare metal shines as it is: a film of water on it gives it a hard edge and no mirror. */
const METAL: ReadonlySet<number> = new Set(['cast', 'steel', 'chrome', 'brass', 'sheet', 'foil'].map(craftIndex));
/** Metres: a triangle longer than this would show one corner's crust as a white flake. Scales lie there instead, see `marks`. */
const COARSE = 0.024;
/** Spots a vertex remembers. */
const NEAR = 3;

/** How much of a surface is covered: grows out of the high places of the noise. */
const cover = (much: number, noise: number): number => (much <= 0.004 ? 0 : smooth(1 - much * 1.12 - 0.12, 1 - much * 1.12 + 0.12, noise));

/** What paint has to know about the corners of a sheet, the same on every car. */
export interface Ground {
  /** Fine and coarse noise, and how far a corner looks up. */
  readonly fine: Uint8Array;
  readonly coarse: Uint8Array;
  readonly up: Uint8Array;
  /** The spots that count most for it, and how much. */
  readonly near: Uint8Array;
  readonly share: Uint8Array;
  /** 1 where the triangles are too long for crust. */
  readonly long: Uint8Array;
  /** For each part, the numbers of the spots that come anywhere near it. */
  readonly reaches: readonly (readonly number[])[];
}

/** `places`: where each part stands on the finished car. */
export function* groundOf(sheet: Sheet, places: readonly Matrix4[], spots: readonly Spot[]): Steps<Ground> {
  const { geometry, outlines } = sheet;
  const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const { count } = position;
  const ground = {
    fine: new Uint8Array(count), coarse: new Uint8Array(count), up: new Uint8Array(count), near: new Uint8Array(count * NEAR), share: new Uint8Array(count * NEAR),
    long: yield* longOnes(sheet), reaches: [] as number[][],
  };
  const [p, n, turn, best] = [new Vector3(), new Vector3(), new Matrix3(), [] as { i: number; w: number }[]];
  yield;
  for (const [k, { name, ball, from, count: many }] of outlines.entries()) {
    const matrix = places[k] as Matrix4;
    turn.getNormalMatrix(matrix);
    const close = spots.map((one, i) => ({ one, i })).filter(({ one }) => one.on?.(name) !== false
      && p.copy(ball.center).applyMatrix4(matrix).distanceTo(one.at) < ball.radius + one.reach * (one.runs === true ? 2.4 : 1));
    ground.reaches.push(close.map(({ i }) => i));
    for (let v = from; v < from + many; v++) {
      if (v % CORNERS === 0) yield;
      p.fromBufferAttribute(position, v).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, v).applyMatrix3(turn).normalize();
      ground.fine[v] = wander(p.x * 105, p.y * 105, p.z * 105) * 255;
      ground.coarse[v] = wander(p.x * 34 + 7, p.y * 34, p.z * 34) * 255;
      ground.up[v] = smooth(0.1, 0.9, n.y) * 255;
      if (close.length === 0) continue;
      best.length = 0;
      for (const { one, i } of close) {
        const w = weight(one, p);
        if (w > 0.02) best.push({ i, w });
      }
      best.sort((a, b) => b.w - a.w).slice(0, NEAR).forEach(({ i, w }, at) => {
        ground.near[v * NEAR + at] = i;
        ground.share[v * NEAR + at] = w * 255;
      });
    }
    yield;
  }
  return ground;
}

/** Paints one batch of one car. */
export class Coat {
  readonly #batch: Batch;
  readonly #ground: Ground;
  readonly #stains: readonly Stains[];

  /** `stains`: how much each of the spots of the ground dirties this car right now. */
  constructor(batch: Batch, ground: Ground, stains: readonly Stains[]) {
    this.#batch = batch;
    this.#ground = ground;
    this.#stains = stains;
  }

  /** `below`: what is black is so only under this height of the part's own space. `close`: whether
   * its corners lie so close together that cracks and what dries on it can be painted. On a long smooth thing they'd be clouds. */
  paint(piece: Piece, now: Look, below = Infinity, close = true): void {
    const { geometry, sheet } = this.#batch;
    const bytes = (of: BufferGeometry, name: string) => (of.getAttribute(name) as BufferAttribute).array as Uint8Array;
    // As the model has them, and as they are here.
    const [wasMat, wasMask] = [bytes(sheet.geometry, 'mat'), bytes(sheet.geometry, 'mask')];
    const [mat, mask] = [bytes(geometry, 'mat'), bytes(geometry, 'mask')];
    const heights = (geometry.getAttribute('position') as BufferAttribute).array;
    const ground = this.#ground;
    // Plain numbers. To ask the ledger again for every corner would take longer than all the rest.
    const look = { ...now };
    for (let v = piece.from; v < piece.from + piece.count; v++) {
      const o = v * 4;
      const [fine, coarse, up] = [(ground.fine[v] as number) / 255, (ground.coarse[v] as number) / 255, (ground.up[v] as number) / 255];
      const open = (wasMask[o] as number) / 255;
      let { oil, soot, wet, crust } = look;
      for (let k = v * NEAR; k < v * NEAR + NEAR; k++) {
        const w = (ground.share[k] as number) / 255;
        if (w === 0) break;
        const much = this.#stains[ground.near[k] as number] as Stains;
        oil += much.oil * w;
        soot += much.soot * w;
        wet += much.wet * w;
        crust += much.crust * w;
      }
      let craft = wasMat[o] as number;
      let colour = wasMat[o + 1] as number;
      let shine = wasMat[o + 2] as number;
      let bare = (wasMask[o + 1] as number) / 255;
      let dirt = (wasMask[o + 2] as number) / 255;
      let film = (wasMask[o + 3] as number) / 255;
      let light = open;

      dirt += look.dust * 0.42 * (0.12 + 0.88 * up) * (0.5 + coarse);
      dirt += oil * (0.22 + 0.5 * (1 - open) + 0.75 * (coarse - 0.35));
      film = Math.max(film, 0.75 * cover(oil * 0.9, coarse));
      bare *= 1 + 1.6 * look.worn;

      const old = craft === K.rubber ? cover(look.perished, 0.55 * fine + 0.45 * coarse) : 0;
      if (old > 0) {
        // Dull and grey, never pale: pale spots are what dries on it.
        if (old > 0.5) colour = close && fine > 0.66 ? C.greyDark : C.charcoal;
        shine -= 70 * old;
        light *= 1 - (close ? 0.55 : 0.12) * old * smooth(0.55, 0.2, fine);
      }
      if (craft === K.rubber) shine += 105 * look.glazed;

      const rust = cover(look.rust, 0.45 * fine + 0.55 * coarse);
      if (rust > 0.45) {
        craft = K.rust;
        colour = fine > 0.55 ? C.rustLight : C.rust;
        shine = 128;
      }
      const black = heights[v * 3 + 1] as number < below ? look.black : 0;
      const sooty = Math.max(cover(soot, 0.35 * fine + 0.65 * coarse), cover(black, 0.4 + 0.6 * fine));
      if (sooty > 0.4 && craft !== K.glow) {
        // Soot swallows the shine of metal, and metal can't be dull by itself.
        craft = K.plaster;
        colour = C.soot;
        shine = 70;
        bare = 0; // where plaster is worn through there is brick
        dirt *= 0.4;
      }
      const dry = !close || ground.long[v] === 1 ? 0 : cover(crust, 0.6 * fine + 0.4 * coarse);
      if (dry > 0.45) {
        craft = K.plaster;
        colour = fine > 0.62 ? C.white : coarse > 0.5 ? C.green : C.chalk;
        shine = 120;
        bare = 0;
        dirt *= 0.3;
        film = 0;
      }
      const salts = cover(look.fur, 0.75 * fine + 0.25 * coarse);
      if (salts > 0.4) {
        craft = K.plaster;
        colour = fine > 0.7 ? C.white : coarse > 0.52 ? C.turquoise : C.green;
        shine = 110;
        bare = 0;
        dirt *= 0.3;
      }
      const water = cover(wet * 1.1, 0.4 * coarse + 0.6 * (1 - 0.6 * fine));
      if (water > 0) {
        film = Math.max(film, 0.9 * water);
        shine += (METAL.has(craft) ? 18 : 62) * water;
        dirt *= 1 - 0.5 * water;
      }

      mat[o] = craft;
      mat[o + 1] = colour;
      mat[o + 2] = Math.min(255, Math.max(1, shine));
      mask[o] = 255 * light;
      mask[o + 1] = 255 * Math.min(1, bare);
      mask[o + 2] = 255 * Math.min(1, Math.max(0, dirt));
      mask[o + 3] = 255 * Math.min(1, Math.max(0, film));
    }
    this.#batch.touch(piece, 'mat', 'mask');
  }
}

/** Marks every corner that has a long edge in one of the copies that the model brought. */
function* longOnes({ geometry, outlines }: Sheet): Steps<Uint8Array> {
  const long = new Uint8Array(geometry.getAttribute('position').count);
  const at = geometry.getAttribute('position').array;
  const all = (geometry.index as BufferAttribute).array;
  for (const { from, count, own } of outlines.flatMap(({ spans }) => spans)) {
    if (!own) continue;
    yield;
    for (let k = 0; k < count; k++) {
      const i = all[from + k] as number;
      const j = all[from + (k % 3 === 2 ? k - 2 : k + 1)] as number;
      const x = (at[i * 3] as number) - (at[j * 3] as number);
      const y = (at[i * 3 + 1] as number) - (at[j * 3 + 1] as number);
      const z = (at[i * 3 + 2] as number) - (at[j * 3 + 2] as number);
      if (x * x + y * y + z * z > COARSE * COARSE) long[i] = long[j] = 1;
    }
  }
  return long;
}

const d = new Vector3();
function weight({ at, reach, runs, flat = 1 }: Spot, p: Vector3): number {
  d.subVectors(p, at);
  if (runs === true && d.y < 0) {
    d.y *= 0.42;
    d.x *= 1.5;
    d.z *= 1.5;
  }
  d.z *= flat;
  return smooth(reach, reach * 0.25, d.length());
}
