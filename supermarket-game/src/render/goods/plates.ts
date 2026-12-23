/** Pieces of card made in code: the price tag with its clipped corners, the card that keeps an empty slot, and a strip for the rail. */
import { materials } from '../../data/index';
import type { Pack } from '../pack';
import type { SolidsMeta } from '../solids/shapes';

export const TAG = 'price_tag';
export const CARD_SHAPE = 'slot_card';
/** Metres. Both are twice as wide as high, like the pictures on them. */
export const TAG_SIZE = { w: 0.1, h: 0.05, d: 0.0012 };
export const CARD_SIZE = { w: 0.15, h: 0.075, d: 0.0015 };
/** Share of the height that is clipped off the two left corners. */
export const CLIP = 0.2;
/** A metre long and as high as the rail inside: whoever puts one up stretches it. Colour slot 1, with a light of its own. */
export const STRIP_SHAPE = 'rail_strip';
const STRIP_SIZE = { w: 1, h: 0.026, d: 0.0008 };
const [PRINTED, SHINES] = [1, 2];

type Point = readonly [x: number, y: number];

export function platePack(): Pack<SolidsMeta> {
  const [position, normal, uv, mat, index]: number[][] = [[], [], [], [], []];
  const lists = { position, normal, uv, mat, index } as Record<'position' | 'normal' | 'uv' | 'mat' | 'index', number[]>;
  const paper = materials.get('paper').number;
  const vertex = (x: number, y: number, z: number, n: readonly [number, number, number], u: number, v: number, flags: number, slot: number) => {
    lists.position.push(x, y, z);
    lists.normal.push(...n.map((value) => Math.round(value * 32767)), 32767);
    lists.uv.push(u, v);
    lists.mat.push(paper, slot, 0, flags);
  };

  /** `low` is the height of its lower edge. The front looks along +z, the back lies at z = 0. */
  function plate(outline: readonly Point[], { w, h, d }: typeof TAG_SIZE, low: number, kind = PRINTED): SolidsMeta['meshes'][string] {
    const slot = kind === SHINES ? 1 : 0;
    const lods = [true, false].map((isNear) => {
      const [first, start] = [lists.position.length / 3, lists.index.length];
      const face = (z: number, way: 1 | -1) => {
        const from = lists.position.length / 3 - first;
        for (const [x, y] of outline) vertex(x * w, low + y * h, z, [0, 0, way], x + 0.5, y, way > 0 ? kind : 0, slot);
        for (let i = 1; i < outline.length - 1; i++) lists.index.push(from, ...(way > 0 ? [from + i, from + i + 1] : [from + i + 1, from + i]));
      };
      face(d, 1);
      if (isNear) {
        face(0, -1);
        outline.forEach(([x, y], i) => {
          const [nx, ny] = outline[(i + 1) % outline.length] as Point;
          const [dx, dy] = [(nx - x) * w, (ny - y) * h];
          const length = Math.hypot(dx, dy);
          const out = [dy / length, -dx / length, 0] as const;
          const from = lists.position.length / 3 - first;
          for (const [px, py, z] of [[x, y, 0], [nx, ny, 0], [nx, ny, d], [x, y, d]] as const) vertex(px * w, low + py * h, z, out, 0, 0, 0, slot);
          lists.index.push(from, from + 1, from + 2, from, from + 2, from + 3);
        });
      }
      return { v: [first, lists.position.length / 3 - first] as [number, number], i: [start, lists.index.length - start] as [number, number] };
    });
    return { bounds: [[-w / 2, low, 0], [w / 2, low + h, d]], lods };
  }

  const side = CLIP / 2;
  const meshes = {
    // Counter-clockwise, seen from the front.
    [TAG]: plate([[side - 0.5, 0], [0.5, 0], [0.5, 1], [side - 0.5, 1], [-0.5, 1 - CLIP], [-0.5, CLIP]], TAG_SIZE, -TAG_SIZE.h / 2),
    [CARD_SHAPE]: plate([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], CARD_SIZE, 0),
    [STRIP_SHAPE]: plate([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], STRIP_SIZE, -STRIP_SIZE.h / 2, SHINES),
  };
  return {
    kind: 'solids', name: 'tags', meta: { meshes },
    blocks: { position: new Float32Array(lists.position), normal: new Int16Array(lists.normal), uv: new Float32Array(lists.uv), mat: new Uint8Array(lists.mat), index: new Uint32Array(lists.index) },
  };
}
