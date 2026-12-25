/**
 * Paper as a thing in the room: a band that lies along a line, and the ink on it. The line may be
 * different in every picture. Ink are pieces of the same band, a trace nearer to the eye.
 */
import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, LinearFilter, LinearMipmapLinearFilter, Mesh, RedFormat, RepeatWrapping, Vector3 } from 'three';
import type { Texture } from 'three';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import { GLOWS, colourIndex, craftIndex } from '../render/vertex.ts';
import type { ColourName } from '../render/vertex.ts';
import { DOTS_AT, NEEDLE_AT, WIDE } from './strip.ts';
import type { Ink } from './strip.ts';
import { fewer } from './sparse.ts';

/** The middle of the band `s` metres along it: where it is, and which way its written side looks. */
export type Line = (s: number, p: Vector3, n: Vector3) => void;

/** Between the lanes of the two pens, millimetres from the middle. */
const BORDER = (NEEDLE_AT + 14 + DOTS_AT) / 2;
const mm = 0.001;

/** A piece of band: rows along it, columns across. */
export class Leaf {
  readonly mesh: Mesh<BufferGeometry, SceneMaterial>;
  readonly #along: Float32Array;
  readonly #across: Float32Array;
  readonly #lift: number;

  /**
   * `rows` are metres along the line, `columns` millimetres from its middle. `jag` moves a corner
   * along the line, for torn ends. `ink`: where in the picture a corner lies. `mirrored`: the dots
   * are to the right of whoever looks along the line, not to the left.
   */
  constructor(material: SceneMaterial, rows: readonly number[], columns: readonly number[], colour: (across: number) => ColourName, {
    jag = () => 0, ink, lift = 0, mirrored = false,
  }: { mirrored?: boolean; jag?: (row: number, across: number) => number; ink?: (along: number, across: number) => readonly [number, number]; lift?: number } = {}) {
    const many = rows.length * columns.length;
    this.#along = new Float32Array(many);
    this.#across = new Float32Array(many);
    this.#lift = lift;
    const [uv, mat, mask, at] = [new Float32Array(many * 2), new Uint8Array(many * 4), new Uint8Array(many * 4), new Float32Array(many * 2)];
    const index: number[] = [];
    rows.forEach((row, r) => columns.forEach((across, c) => {
      const i = r * columns.length + c;
      const along = row + jag(r, across);
      this.#along[i] = along;
      this.#across[i] = across * mm;
      uv.set([across * mm, along], i * 2);
      mat.set([craftIndex('paper'), colourIndex(colour(across)), 128, GLOWS], i * 4);
      // Its edges have been through many hands, or at least through one.
      mask.set([255, 0, Math.abs(across) > WIDE / 2 - 1 ? 40 : 0, 0], i * 4);
      if (ink !== undefined) at.set(ink(along, across), i * 2);
      if (r === 0 || c === 0) return;
      const [a, b, d, e] = [i - columns.length - 1, i - columns.length, i - 1, i];
      if (mirrored) index.push(a, e, b, a, d, e);
      else index.push(a, b, e, a, e, d);
    }));
    const geometry = new BufferGeometry();
    for (const name of ['position', 'normal']) geometry.setAttribute(name, new BufferAttribute(new Float32Array(many * 3), 3).setUsage(DynamicDrawUsage));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('mat', new BufferAttribute(mat, 4));
    geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
    if (ink !== undefined) geometry.setAttribute('ink', new BufferAttribute(at, 2));
    geometry.setIndex(index);
    // Bends need all of their rows, or ink would sink into the paper. Across it is flat, but for the line between two colours.
    const last = columns.length - 1;
    const seam = columns.findIndex((across, c) => c < last && colour(across) !== colour(columns[c + 1] as number));
    fewer(geometry, columns.length, rows.map((_, r) => r), seam < 0 ? [[0, last]] : [[0, seam], [seam + 1, last]], mirrored);
    this.mesh = new Mesh(geometry, material);
  }

  /** Lays it along a line. `side` is one unit long and points to where the dots are. */
  lay(line: Line, side: Vector3, longest = Infinity): void {
    const { geometry } = this.mesh;
    const [position, normal] = [geometry.getAttribute('position') as BufferAttribute, geometry.getAttribute('normal') as BufferAttribute];
    let last = NaN;
    for (let i = 0; i < this.#along.length; i++) {
      const along = Math.min(longest, this.#along[i] as number);
      if (along !== last) line((last = along), p, n);
      const across = this.#across[i] as number;
      position.setXYZ(i, p.x + side.x * across + n.x * this.#lift, p.y + side.y * across + n.y * this.#lift, p.z + side.z * across + n.z * this.#lift);
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
    geometry.computeBoundingSphere();
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
const [p, n] = [new Vector3(), new Vector3()];

/** The two pens: blue and red, side by side on one mesh. */
export function inkLeaf(material: SceneMaterial, rows: readonly number[], v: (along: number) => number, ink: Ink, colours: readonly [ColourName, ColourName] = ['carbon_blue', 'red'], options: { jag?: (row: number, across: number) => number; lift?: number; mirrored?: boolean } = {}): Leaf {
  const columns = [-WIDE / 2, -14, 0, BORDER - 0.01, BORDER + 0.01, WIDE / 2];
  return new Leaf(material, rows, columns, (across) => colours[across > BORDER ? 1 : 0], { ...options, ink: (along, across) => [((across + WIDE / 2) * ink.fine) / ink.wide, v(along)] });
}

/** Ink as the graphics card has it. `round`: it is a roll that goes round. */
export function inkTexture(ink: Ink, round = false): DataTexture {
  const texture = new DataTexture(ink.data as Uint8Array<ArrayBuffer>, ink.wide, ink.rows, RedFormat);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (round) texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** A till roll is thin: it lets some light through, and one sees both of its sides. */
export const paperMaterial = (materials: Materials): SceneMaterial => materials.set({ twoSided: true, glow: 0 });
/** Ink takes light and gives none. */
export function inkMaterial(materials: Materials, ink: Texture): SceneMaterial {
  const material = materials.decal({ ink });
  material.glow = 0;
  return material;
}

/** Even steps from one end to the other. */
export const steps = (from: number, to: number, many: number): number[] => Array.from({ length: many + 1 }, (_, i) => from + ((to - from) * i) / many);
