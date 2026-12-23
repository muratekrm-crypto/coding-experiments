/** What people let out while nobody listens: a sniff, a cough, a bar of the song on the radio. Seldom, and only who is near. */
import { range, weighted, type Rng } from '../../shared/rng';
import type { Body } from '../../sim/state/people';
import type { SoundName } from '../../audio/voice/wordless';

/** Seconds between two of them if one person is near; more people let out more, but never much. */
const EVERY = [26, 60] as const;
const NEAR = 9;

export interface Idle {
  /** `song`: one can whistle along. Returns who lets out what now, or null. */
  frame(dt: number, rng: Rng, bodies: readonly Body[], ear: { x: number; z: number }, song: boolean): { id: number; sound: SoundName } | null;
  reset(): void;
}

export function createIdle(): Idle {
  let left = EVERY[0] as number;
  return {
    frame(dt, rng, bodies, ear, song) {
      const near = bodies.filter(({ x, z, gesture }) => Math.hypot(x - ear.x, z - ear.z) < NEAR && z < 0 && gesture?.kind !== 'talk');
      left -= dt * (0.6 + 0.4 * Math.sqrt(near.length));
      if (left > 0 || near.length === 0) return null;
      left = range(rng, ...EVERY);
      const { id, mood } = weighted(rng, near, () => 1);
      const sounds: [SoundName, number][] = [['sniff', 2], ['cough', 1.4], ['hm', 1.6], ['sigh', mood < -0.2 ? 2 : 0.2], ['chuckle', mood > 0.3 ? 1.6 : 0], ['whistle', song && mood > -0.1 ? 3 : 0]];
      return { id, sound: weighted(rng, sounds, ([, weight]) => weight)[0] };
    },
    reset: () => void ([left] = EVERY),
  };
}
