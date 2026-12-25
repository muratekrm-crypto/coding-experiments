/**
 * Where somebody stands who works at an engine, and where they put things down there. In front of the
 * car everything was measured first (`stand.ts`); from the wings one gets at what lies further back.
 */
import { Matrix4, Vector3 } from 'three';
import type { Dock } from '../../world/camera/docks.ts';
import { EYE } from '../stand.ts';
import type { Eye } from '../stand.ts';

type Triple = readonly [number, number, number];

/** A place to lean in, in the space of the car. */
export interface Stand {
  readonly id: string;
  readonly eye: Eye;
  /** Where one gets to with a step to the side. */
  readonly left?: string;
  readonly right?: string;
  /** Middle of the dish, along x and z: it stands on whatever is highest there. */
  readonly dish: readonly [number, number];
  /** Middle of the cloth and its turn in degrees. It lies over the edge of the car, its long side to its owner, and beside the stay of the bonnet. */
  readonly cloth: { readonly at: readonly [number, number]; readonly turn: number };
  /** Where the trolley is meanwhile, for what is too big: the marks of the shop, `trolley.front` and so on. */
  readonly trolley: { readonly at: readonly [number, number]; readonly turn: number };
}

/** Names as the docks of the pack have them, so a scene that knows those finds these. */
export const STANDS: readonly Stand[] = [
  { id: 'bay_front', eye: EYE, left: 'bay_right', right: 'bay_left', dish: [0.09, -1.81], cloth: { at: [-0.385, -1.79], turn: 0 }, trolley: { at: [0.98, -2.5], turn: 0 } },
  { id: 'bay_left', eye: { at: [-0.98, 1.38, -1.2], to: [-0.3, 0.7, -1.17], fov: 46 }, left: 'bay_front', dish: [-0.65, -1.355], cloth: { at: [-0.67, -0.965], turn: 90 }, trolley: { at: [-1.5, -1.9], turn: 90 } },
  { id: 'bay_right', eye: { at: [0.98, 1.38, -1.2], to: [0.3, 0.7, -1.17], fov: 46 }, right: 'bay_front', dish: [0.65, -1.015], cloth: { at: [0.69, -1.233], turn: 90 }, trolley: { at: [1.5, -1.9], turn: -90 } },
];

/** The same place for a car that stands somewhere in a shop. */
export function eyeAt({ at, to, fov }: Eye, root: Matrix4): Eye {
  const place = (point: Triple): Triple => new Vector3(...point).applyMatrix4(root).toArray();
  return { at: place(at), to: place(to), fov };
}

export function dockOf({ id, eye, left, right }: Stand, root: Matrix4): Dock {
  return { id, ...eyeAt(eye, root), limits: { yaw: 2.4, pitch: 1.8 }, ...(left === undefined ? {} : { left }), ...(right === undefined ? {} : { right }) };
}
