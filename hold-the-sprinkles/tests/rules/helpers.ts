// Shared helpers for rule tests. Generating a world takes about 0.15 s, so
// each test file builds the house donut once and clones states from it.

import { HOUSE_SEED } from '../../src/content/zones.ts';
import { attachSim, generateWorld, newGameState, refreshDerived, step, type InputFrame, type Sim, type World, neutralInput } from '../../src/sim/index.ts';

const cache = new Map<number, World>();

export function worldFor(seed: number = HOUSE_SEED): World {
  let w = cache.get(seed);
  if (!w) {
    w = generateWorld(seed);
    cache.set(seed, w);
  }
  return w;
}

export function newSim(seed: number = HOUSE_SEED, mode = 0): Sim {
  const w = worldFor(seed);
  const sim = attachSim(w, newGameState(w, mode));
  refreshDerived(sim);
  return sim;
}

export function run(sim: Sim, ticks: number, inp?: Partial<InputFrame>): void {
  const base = neutralInput(sim.s.p.yaw);
  const f: InputFrame = { ...base, aimYaw: sim.s.p.aimYaw, aimPitch: sim.s.p.aimPitch, ...inp };
  if (inp && inp.yaw !== undefined && inp.aimYaw === undefined) f.aimYaw = inp.yaw;
  for (let i = 0; i < ticks; i++) step(sim, f);
}

/** Every number in the state must be finite; no currency may be negative. */
export function assertHealthy(sim: Sim): void {
  const s = sim.s;
  const bad: string[] = [];
  const walk = (x: unknown, path: string): void => {
    if (typeof x === 'number') {
      if (!Number.isFinite(x)) bad.push(path + '=' + x);
    } else if (ArrayBuffer.isView(x)) {
      if (x instanceof Uint16Array || x instanceof Uint8Array || x instanceof Uint32Array || x instanceof Int32Array) return;
      const a = x as unknown as ArrayLike<number>;
      for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad.push(path + '[' + i + ']=' + a[i]);
    } else if (Array.isArray(x)) {
      x.forEach((v, i) => walk(v, path + '[' + i + ']'));
    } else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) walk(v, path + '.' + k);
    }
  };
  walk(s, 's');
  if (s.money < 0) bad.push('money<0');
  if (s.pouchN < 0 || s.pouchMc < 0) bad.push('pouch<0');
  if (s.remaining < 0) bad.push('remaining<0');
  if (bad.length) throw new Error('unhealthy state: ' + bad.slice(0, 8).join(', '));
}

/** removed + remaining must always be the grand total. */
export function assertConservation(sim: Sim): void {
  const s = sim.s;
  let removed = 0;
  for (let i = 0; i < s.removedBy.length; i++) removed += s.removedBy[i];
  if (removed + s.remaining !== 31_415_926) throw new Error(`conservation broken: removed ${removed} + remaining ${s.remaining}`);
  let z = s.lastAlive;
  for (let i = 1; i < s.zoneRem.length; i++) z += s.zoneRem[i];
  if (z !== s.remaining) throw new Error(`zone counts ${z} do not match the counter ${s.remaining}`);
}
