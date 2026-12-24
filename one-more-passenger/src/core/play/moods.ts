import type { Command } from '../commands.ts';
import type { Sight } from './player.ts';

/** What somebody who looks up at a stop with a mood does differently there. Everything that is left out: play as always. */
export interface Hint {
  /** Do this before anything else. */
  first?: Command;
  /** Pull the cord, it does not get any better. */
  leave?: boolean;
  /** Do not reach for anybody now. */
  off?: boolean;
  /** Do not let go now. */
  hold?: boolean;
  /** Take this one, or anybody but this one. */
  person?: number;
  not?: number;
  /** Press them for this long, at least or at most. Seconds. */
  least?: number;
  most?: number;
  /** Just one more: into full lungs only the first gets in. */
  single?: boolean;
  /** Act II: put the hand there. And: all air has to be out before the cord is pulled. */
  press?: { x: number; y: number };
  flat?: boolean;
  /** Act III: not through this opening. */
  avoid?: string;
}

/** The simple answer to each of them, not the best one. It goes by what the glance tells, never by which mood it is. */
export function respond(see: Sight): Hint {
  const { mood, bus } = see;
  if (!mood) return {};
  const { people, fill, sheet } = see.live();
  const { phase } = see.breath;
  const { unit } = see.live();
  if (mood.shoo !== undefined) return mood.shoo && !bus.hand && phase > 0.1 && phase < 0.45 ? { first: { type: 'use', part: mood.id } } : {};
  if (mood.melts) return { leave: bus.trip.shoves >= 4 && mood.rest! > 0.45 };
  if (mood.exactly !== undefined) {
    const missing = mood.exactly - people;
    if (Math.abs(missing) <= mood.slack!) return { leave: true };
    return { single: missing > 0 && missing < unit };
  }
  if (mood.above !== undefined && mood.left! > 0) return { leave: people > mood.above && (mood.left! < 0.8 || see.live().crowd > 0.8) };
  if (mood.tap !== undefined) return { most: mood.tap - 0.12 };
  if (mood.hold !== undefined) return fill < 0.85 ? { least: mood.hold } : {};
  if (mood.watched !== undefined) return { hold: mood.watched };
  if (mood.done !== undefined && mood.done > 0 && !mood.lost) return { leave: mood.more === undefined || (see.live().crowd > 0.82 && mood.more > unit) };
  if (mood.at !== undefined) return mood.press ? { press: mood.press } : {};
  if (mood.flat) return { flat: true };
  if (mood.asks !== undefined) return { off: true };
  if (mood.pick !== undefined) return mood.pick && !bus.hand ? { first: { type: 'use', part: mood.id } } : {};
  if (mood.taken !== undefined) return { avoid: mood.taken };
  if (mood.guest !== undefined) return fill > 0.78 || mood.rest! >= 1 ? { person: mood.guest } : { not: mood.guest };
  return {};
}
