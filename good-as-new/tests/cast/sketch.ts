/**
 * A quick drawing of what happens in the shop, made without a browser and without waiting for a render slot:
 * people, car, walls and furniture in flat colours, lit from the street. It can't say whether something is
 * beautiful. It says where everybody stands, where they look and what their hands do.
 *
 *     const sketch = await Sketch.of(bare);
 *     sketch.draw(camera)                        // rgb, SIZE[0] × SIZE[1]
 *     png(rgb, SIZE)                             // a file
 */
import { deflateSync } from 'node:zlib';
import { Matrix4, Mesh, PerspectiveCamera, SkinnedMesh, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { COLOUR_NAMES, FIRST_SLOT, SLOTS, SLOT_DEFAULTS, linearColour } from '../../src/world/render/palette.ts';
import type { Colour, Rgb, Slots } from '../../src/world/render/palette.ts';
import { looksOf } from '../../src/world/scenes/cast/people.ts';
import { mouldOf } from '../puppet/people.ts';
import type { Bare } from './bare.ts';

export const SIZE = [480, 300] as const;
const PIXELS = SIZE[0] * SIZE[1];
const LIGHT = new Vector3(0.25, 0.75, 0.9).normalize();
const SKY: Rgb = [0.55, 0.6, 0.62];
const GROUND: Rgb = [0.18, 0.17, 0.16];

/** Corners in the world, three to a triangle, and a colour for each triangle. */
interface Soup {
  readonly at: Float32Array;
  readonly paint: Uint16Array;
  readonly count: number;
}

const paints: Rgb[] = [];
const paintOf = new Map<string, number>();
function paint(number: number, slots: Slots): number {
  const slot = SLOTS[number - FIRST_SLOT];
  const colour: Colour = slot === undefined ? COLOUR_NAMES[number] ?? 'grey_warm' : slots[slot] ?? SLOT_DEFAULTS[slot];
  let known = paintOf.get(colour);
  if (known === undefined) {
    paintOf.set(colour, known = paints.length);
    paints.push(linearColour(colour));
  }
  return known;
}

const p = new Vector3();
function soup(geometry: BufferGeometry, corner: (i: number, to: Vector3) => void, slots: Slots): Soup {
  const position = geometry.getAttribute('position');
  const mat = geometry.getAttribute('mat');
  const { index } = geometry;
  const { start, count } = geometry.drawRange;
  const all = Math.min(index?.count ?? position.count, start + count) - start;
  const moved = new Float32Array(position.count * 3);
  const done = new Uint8Array(position.count);
  const at = new Float32Array(all * 3);
  const colours = new Uint16Array(all / 3);
  for (let i = 0; i < all; i++) {
    const v = index === null ? start + i : index.getX(start + i);
    if (done[v] === 0) {
      corner(v, p);
      p.toArray(moved, v * 3);
      done[v] = 1;
    }
    at.set(moved.subarray(v * 3, v * 3 + 3), i * 3);
    if (i % 3 === 0) colours[i / 3] = paint(mat?.getY(v) ?? 0, slots);
  }
  return { at, paint: colours, count: all / 3 };
}

/** Everything under it that one would see. */
function soups(object: Object3D, slots: Slots, without: RegExp): Soup[] {
  object.updateMatrixWorld(true);
  const found: Soup[] = [];
  const visit = (one: Object3D): void => {
    if (!one.visible || without.test(one.name)) return;
    if (one instanceof SkinnedMesh) found.push(soup(one.geometry as BufferGeometry, (i, to) => one.getVertexPosition(i, to).applyMatrix4(one.matrixWorld), slots));
    else if (one instanceof Mesh && (one.geometry as BufferGeometry).getAttribute('position') !== undefined) {
      const position = (one.geometry as BufferGeometry).getAttribute('position');
      found.push(soup(one.geometry as BufferGeometry, (i, to) => to.fromBufferAttribute(position, i).applyMatrix4(one.matrixWorld), slots));
    }
    for (const child of one.children) visit(child);
  };
  visit(object);
  return found;
}

export class Sketch {
  readonly #bare: Bare;
  readonly #room: readonly Soup[];
  readonly #car: readonly Soup[];
  readonly #depth = new Float32Array(PIXELS);
  readonly #rgb = new Float32Array(PIXELS * 3);

  static async of(bare: Bare): Promise<Sketch> {
    const room = [];
    for (const name of ['shop_building', 'shop_things', 'shop_small']) room.push(...soups((await mouldOf(name)).make(), {}, /shutter|roller|skylight|roof|beam/));
    const car = [];
    for (const name of ['keklik_body', 'keklik_cabin']) car.push(...soups((await mouldOf(name)).make(), {}, /glass|window|pane|windscreen/));
    return new Sketch(bare, room, car);
  }

  private constructor(bare: Bare, room: Soup[], car: Soup[]) {
    [this.#bare, this.#room, this.#car] = [bare, room, car];
  }

  draw(camera: PerspectiveCamera): Uint8Array {
    camera.aspect = SIZE[0] / SIZE[1];
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const rgb = this.#rgb;
    this.#depth.fill(0);
    const look = camera.getWorldDirection(new Vector3());
    for (let y = 0; y < SIZE[1]; y++) {
      const high = look.y + (0.5 - y / SIZE[1]) * 2 * Math.tan((camera.fov * Math.PI) / 360) > 0;
      for (let x = 0; x < SIZE[0]; x++) rgb.set(high ? SKY : GROUND, (y * SIZE[0] + x) * 3);
    }
    const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const one of this.#room) this.#fill(one, view);
    const { rolled, troupe } = this.#bare;
    if (rolled !== null) for (const one of this.#car) this.#fill(one, view.clone().multiply(new Matrix4().makeTranslation(0, 0, rolled)));
    for (const [who, { person: { puppet } }] of troupe.all) {
      puppet.refine(camera, SIZE[1] * 1.5, 'high');
      puppet.afar = false;
      for (const one of soups(puppet, { ...puppet.mould.pack.slots as Slots, ...looksOf(who).slots, ...puppet.skin.slots }, /^fuzz|mouth\.dark/)) this.#fill(one, view);
    }
    return Uint8Array.from(rgb, (v) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2)));
  }

  /** One soup after the other, whatever is nearer stays. */
  #fill({ at, paint: colours, count }: Soup, view: Matrix4): void {
    const { elements: e } = view;
    const [wide, high] = SIZE;
    const s = new Float32Array(9);
    for (let t = 0; t < count; t++) {
      let behind = false;
      for (let k = 0; k < 3; k++) {
        const o = t * 9 + k * 3;
        const [x, y, z] = [at[o]!, at[o + 1]!, at[o + 2]!];
        const w = e[3]! * x + e[7]! * y + e[11]! * z + e[15]!;
        if (w < 0.05) {
          behind = true;
          break;
        }
        s[k * 3] = (((e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) / w + 1) / 2) * wide;
        s[k * 3 + 1] = ((1 - (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) / w) / 2) * high;
        s[k * 3 + 2] = 1 / w;
      }
      if (behind) continue;
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = s as unknown as [number, number, number, number, number, number, number, number, number];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area === 0) continue;
      const [x0, x1] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), Math.min(wide - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))];
      const [y0, y1] = [Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), Math.min(high - 1, Math.floor(Math.max(ay, by, cy) - 0.5))];
      if (x0 > x1 || y0 > y1) continue;
      const o = t * 9;
      const [ux, uy, uz] = [at[o + 3]! - at[o]!, at[o + 4]! - at[o + 1]!, at[o + 5]! - at[o + 2]!];
      const [vx, vy, vz] = [at[o + 6]! - at[o]!, at[o + 7]! - at[o + 1]!, at[o + 8]! - at[o + 2]!];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const long = Math.hypot(nx, ny, nz) || 1;
      // Seen from behind it is the other side, and gets the other side's light.
      const lit = (nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z) / long;
      const bright = 0.42 + 0.75 * Math.max(0, lit) + 0.12 * (ny / long);
      const [r, g, b] = paints[colours[t]!]!;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area;
        const v = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const near = az + (bz - az) * u + (cz - az) * v;
        const i = y * wide + x;
        if (near <= this.#depth[i]!) continue;
        this.#depth[i] = near;
        this.#rgb[i * 3] = r * bright;
        this.#rgb[i * 3 + 1] = g * bright;
        this.#rgb[i * 3 + 2] = b * bright;
      }
    }
  }
}

/** The same as a file. */
export function png(rgb: Uint8Array, [wide, high]: readonly [number, number]): Buffer {
  const lines = Buffer.alloc(high * (wide * 3 + 1));
  for (let y = 0; y < high; y++) lines.set(rgb.subarray(y * wide * 3, (y + 1) * wide * 3), y * (wide * 3 + 1) + 1);
  const chunk = (name: string, body: Buffer): Buffer => {
    const data = Buffer.concat([Buffer.from(name, 'latin1'), body]);
    const out = Buffer.alloc(data.length + 8);
    out.writeUInt32BE(body.length, 0);
    data.copy(out, 4);
    out.writeUInt32BE(crc(data), data.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(wide, 0);
  head.writeUInt32BE(high, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(lines, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (data: Uint8Array): number => (data.reduce((c, byte) => TABLE[(c ^ byte) & 255]! ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
