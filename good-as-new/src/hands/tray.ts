/** What lies on a car while somebody works on it: a dish for bolts, a cloth for hands and parts, and what they lie on. */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { clothShape } from './things.ts';
import type { Towel } from './things.ts';
import type { Metal } from './tris.ts';

const DOWN = new Vector3(0, -1, 0);
/** Metres of a cell of cloth. */
const WEAVE = 0.012;
/** No cloth hangs lower than this into a gap. */
const HANGS = 0.797;

/** The highest point of still metal in a round patch. */
export function highest(metal: Metal, x: number, z: number, r: number): number {
  let most = 0;
  const from = new Vector3();
  for (let i = -r; i <= r; i += 0.004) for (let j = -r; j <= r; j += 0.004) {
    if (Math.hypot(i, j) > r) continue;
    const hit = metal.cast(from.set(x + i, 1, z + j), DOWN, 0.4);
    if (hit !== null) most = Math.max(most, 1 - hit);
  }
  return most;
}

/** A cloth that lies on whatever is under it, but bridges the gaps. */
export function clothOver(metal: Metal, middle: Vector3, turn: number, { wide, deep }: { readonly wide: number; readonly deep: number }, towel: Towel): BufferGeometry {
  const known = new Map<string, number>();
  const [across, along] = [Math.cos(turn), Math.sin(turn)];
  const at = (x: number, z: number): number => {
    const [i, j] = [Math.round(x / WEAVE), Math.round(z / WEAVE)];
    let high = known.get(`${i} ${j}`);
    if (high === undefined) {
      const [a, b] = [i * WEAVE, j * WEAVE];
      known.set(`${i} ${j}`, (high = Math.max(HANGS, highest(metal, middle.x + a * across + b * along, middle.z - a * along + b * across, WEAVE))));
    }
    return high;
  };
  return clothShape(wide, deep, (x, z) => {
    let sum = 0;
    let much = 0;
    // Towards the higher ones, as cloth hangs from what it touches.
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const high = at(x + i * WEAVE, z + j * WEAVE);
      const pull = Math.exp((high - 0.8) * 250);
      sum += high * pull;
      much += pull;
    }
    return sum / much;
  }, towel);
}
