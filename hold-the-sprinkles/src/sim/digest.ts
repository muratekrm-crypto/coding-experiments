// A canonical digest of the whole game state, used to prove determinism
// (same seed + same command log = same hash, in Node and in the browser).

import { Digest } from './hash.ts';
import type { GameState } from './state.ts';

function walk(d: Digest, x: unknown): void {
  if (typeof x === 'number') {
    d.f64(x);
  } else if (typeof x === 'string') {
    d.str(x);
  } else if (typeof x === 'boolean') {
    d.u32(x ? 1 : 2);
  } else if (x === null || x === undefined) {
    d.u32(0xdead);
  } else if (x instanceof Uint16Array) {
    d.u16s(x);
  } else if (ArrayBuffer.isView(x)) {
    const a = x as unknown as ArrayLike<number>;
    d.u32(a.length);
    for (let i = 0; i < a.length; i++) d.f64(a[i]);
  } else if (Array.isArray(x)) {
    d.u32(x.length);
    for (let i = 0; i < x.length; i++) walk(d, x[i]);
  } else {
    const o = x as Record<string, unknown>;
    const keys = Object.keys(o).sort();
    d.u32(keys.length);
    for (const k of keys) {
      d.str(k);
      walk(d, o[k]);
    }
  }
}

export function hashState(s: GameState): string {
  const d = new Digest();
  walk(d, s);
  return d.hex();
}
