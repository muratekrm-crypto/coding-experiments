/** Two pieces of printed card made in code: the price tag with its clipped corners, and the card that keeps an empty slot. */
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
const PRINTED = 1;

type Point = readonly [x: number, y: number];

export function platePack(): Pack<SolidsMeta> {
  const [position, normal, uv, mat, index]: number[][] = [[], [], [], [], []];
  const lists = { position, normal, uv, mat, index } as Record<'position' | 'normal' | 'uv' | 'mat' | 'index', number[]>;
  const paper = materials.get('paper').number;
  const vertex = (x: number, y: number, z: number, n: readonly [number, number, number], u: number, v: number, isPrinted: boolean) => {
    lists.position.push(x, y, z);
    lists.normal.push(...n.map((value) => Math.round(value * 32767)), 32767);
    lists.uv.push(u, v);
    lists.mat.push(paper, 0, 0, isPrinted ? PRINTED : 0);
  };

  /** `low` is the height of its lower edge. The front looks along +z, the back lies at z = 0. */
  function plate(outline: readonly Point[], { w, h, d }: typeof TAG_SIZE, low: number): SolidsMeta['meshes'][string] {
    const lods = [true, false].map((isNear) => {
      const [first, start] = [lists.position.length / 3, lists.index.length];
      const face = (z: number, way: 1 | -1) => {
        const from = lists.position.length / 3 - first;
        for (const [x, y] of outline) vertex(x * w, low + y * h, z, [0, 0, way], x + 0.5, y, way > 0);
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
          for (const [px, py, z] of [[x, y, 0], [nx, ny, 0], [nx, ny, d], [x, y, d]] as const) vertex(px * w, low + py * h, z, out, 0, 0, false);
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
  };
  return {
    kind: 'solids', name: 'tags', meta: { meshes },
    blocks: { position: new Float32Array(lists.position), normal: new Int16Array(lists.normal), uv: new Float32Array(lists.uv), mat: new Uint8Array(lists.mat), index: new Uint32Array(lists.index) },
  };
}
