/** Small meshes this look makes itself, with everything the renderer wants to know about a point. */
import { BufferAttribute, BufferGeometry } from 'three';
import { craftIndex, colourIndex } from '../../render/vertex.ts';
import type { ColourName, CraftName, SlotName } from '../../render/vertex.ts';

export interface Points {
  position: number[];
  normal: number[];
  uv: number[];
  index: number[];
  /** 0..1 per point: how much paint is rubbed off there. */
  bare?: number[];
}

/** `open` 0..1 is how much of the light in the room reaches it; lamps and sun always do. */
export function made({ position, normal, uv, index, bare }: Points, craft: CraftName, colour: ColourName | SlotName, open = 1): BufferGeometry {
  const count = position.length / 3;
  const mat = new Uint8Array(count * 4);
  const mask = new Uint8Array(count * 4);
  const n = new Int8Array(count * 4);
  const [c, p] = [craftIndex(craft), colourIndex(colour)];
  for (let i = 0; i < count; i++) {
    mat.set([c, p, 128, 0], i * 4);
    mask.set([Math.round(open * 255), Math.round((bare?.[i] ?? 0) * 255), 0, 0], i * 4);
    n.set([normal[i * 3]! * 127, normal[i * 3 + 1]! * 127, normal[i * 3 + 2]! * 127].map(Math.round), i * 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(n, 4, true));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
