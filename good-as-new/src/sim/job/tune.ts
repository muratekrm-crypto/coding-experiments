/** Every number about giving a car back that is worth tuning. What anything does to people is in `people/tune.ts`. */
import type { NoiseKind } from '../car/signals.ts';

export const DOOR = {
  /** What was there for one moment of a whole morning, or faintly for a few, nobody would swear to: how strong, times how often. */
  passing: 0.05,
  /** From here on an engine shakes so that anybody sees it. */
  uneven: 0.45,
  /** What was at least this much as strong when it came isn't new, unless there is so much more of it now. */
  louder: 0.6, oftener: 0.2,
  /** Seconds between "Nothing? Really nothing?" and the key, if you say no more than that. */
  homeIn: 5,
  /**
   * How good an ear it takes to say "And that?" about a noise that is only just there. The louder, the
   * less it takes, and what roars nobody misses.
   */
  takes: {
    miss: 0, knock: 0.1, pop: 0.3, squeal: 0.35, growl: 0.45, scrape: 0.45, clunk: 0.45, rattle: 0.55,
    hiss: 0.65, whine: 0.65, tick: 0.85, hum: 0.9,
  } satisfies Record<NoiseKind, number>,
  /** How loud a noise can be to be missed at all, and from where on nobody does. */
  loud: { faint: 0.3, roars: 0.95 },
  /** What is left of that when they are alone with it, on the way home. */
  alone: 0.5,
  /** What describing a noise well says about one's ears, and the ear it takes to mind a smell. */
  listens: 0.8, smells: 0.5,
  /** From here on what they hear on the way home turns them round the same day. */
  sameDay: 0.6,
  /** How far a part has to be gone before anybody would say that it was you who broke it, and by how much more if it was ill already. */
  broken: { wear: 0.5, damage: 0.2, dirt: 0.45, off: 0.25, more: 0.12 },
  /** How much harder somebody looks who has caught you once and goes through the rest, and what nobody finds even then. */
  combs: { extra: 0.2, never: 1 },
  /** Nights until even somebody who hears nothing has found the spanner that isn't theirs. */
  tool: 3,
  /** How little somebody believes who has asked for the old part and heard that it is gone, and how much closer they look at that one place at home. */
  gone: { doubt: 0.6, looks: 0.5 },
  /** What is left of the patience for a second handshake, and how far they doubt what you have only just found. */
  again: { patience: 0.6, doubt: 0.45 },
  /**
   * Days within which a second new one in the same place is something to ask about, and how far they doubt it.
   * Whoever can read neither a car nor a face so well only says what a lot of coils a car needs.
   */
  another: { days: 60, doubt: 0.35, sees: 0.25 },
  /** A bolt turned out this far lies on your cloth, where everybody can see it. */
  out: 0.05,
} as const;
