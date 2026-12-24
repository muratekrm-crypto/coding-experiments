/** Hair and wool that never glitter. */
import { Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';
import { craftIndex } from '../render/vertex.ts';

/** Metres a loose hair is wide, and the least part of a pixel at which it still is a hair and not noise. */
const HAIR_WIDE = 0.0016;
const LEAST = 0.45;

/** Whether loose hair can be seen where a metre takes that many pixels. */
export const woolShows = (perMetre: number): boolean => perMetre * HAIR_WIDE > LEAST;

/**
 * Gives a grain to what has none. A loose hair has one and the same `uv` from root to tip, and so has
 * the tip of a strand: a craft that shines along its grain has no direction to shine in there, it
 * divides by nothing, and dark hair is full of white dots. `uv` is in metres, so where a point is
 * does as well as anything, and `share` of it is too little to be seen on what already has a grain.
 */
export function grained(geometry: BufferGeometry, share: number): void {
  const at = geometry.getAttribute('position') as BufferAttribute;
  const uv = geometry.getAttribute('uv') as BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const [x, y, z] = [at.getX(i) * share, at.getY(i) * share, at.getZ(i) * share];
    uv.setXY(i, uv.getX(i) + x + 0.31 * y, uv.getY(i) + y + 0.47 * z);
  }
}

/** Points of a loose hair, from its root to its tip: src/world/looks/motion/fibres.ts. */
const POINTS = 5;
/** On a head they are shorter than on a coat: longer than a brow is thick, they are thorns. */
const ON_HEADS = 0.45;
/** A hair that grows where less light than this comes stays in there; all others stand in the open, 0..255. */
const HIDDEN = 95;
const OPEN = 215;
/** Off felt only the finest comes loose, and light goes through that. */
const FINE = 255;

/**
 * Combs loose hair. Each has the shade of the place where it grows, and on the underside of a white
 * brow that is black, although its other end sticks out into the light.
 */
export function combed(geometry: BufferGeometry): void {
  const [at, mat, mask] = ['position', 'mat', 'mask'].map((name) => geometry.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute];
  if (at.count % POINTS !== 0) throw new Error('A loose hair no longer has five points');
  const shades = mask.array as Uint8Array;
  const [hair, felt] = [craftIndex('hair'), craftIndex('felt')];
  const [root, p] = [new Vector3(), new Vector3()];
  for (let first = 0; first < at.count; first += POINTS) {
    root.fromBufferAttribute(at, first).add(p.fromBufferAttribute(at, first + 1)).multiplyScalar(0.5);
    const long = (shades[first * 4] as number) < HIDDEN ? 0 : mat.getX(first) === hair ? ON_HEADS : 1;
    for (let i = first; i < first + POINTS; i++) {
      if (long === 0 || i > first + 1) p.fromBufferAttribute(at, i).lerp(root, 1 - long).toArray(at.array, i * 3);
      shades[i * 4] = mat.getX(first) === felt ? FINE : OPEN;
    }
  }
}
