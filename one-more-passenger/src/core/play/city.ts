import { EXHALE } from '../breath.ts';
import type { Command } from '../commands.ts';
import type { Sight } from './player.ts';

/** What somebody who has understood the rule of a district does now. Everything that is left out: play as always. */
export interface CityHint {
  /** Do this before anything else. */
  first?: Command;
  /** Do not reach for it now. */
  off?: boolean;
  /** Take hold now and let go at this place: bars, with the phase after the point. Left out: as they breathe out. */
  place?: number;
  /** Never mind the breath: press for so many seconds, now. */
  tap?: number;
  /** What is left of the room is too little for the big bite of this place: off, and begin again. */
  full?: boolean;
  /** Do not leave now, whatever it looks like: somebody is on their way in. */
  stay?: boolean;
}

const past = (from: number, to: number): number => (to - from + 1) % 1;

/** The simple answer to each rule, not the best one. It goes by what the glance tells, never by which district it is. `bold`: below 1 for smaller bites, above it for whoever dares. */
export function cityHint(see: Sight, bold = 1): CityHint {
  const { city, breath, bus } = see;
  if (!city?.giant) return {};
  const { rule } = city;
  const { bar, phase, period } = breath;
  const out = phase >= EXHALE - 0.02;
  // The first time from now on that the bar is there, if the hand needs so many seconds.
  const next = (at: number, seconds = Math.max(bus.next, bus.hand?.reach ?? 0) + 0.25): number => {
    const soonest = bar + phase + seconds / period;
    return Math.floor(soonest - at) + 1 + at;
  };
  // So many ordinary bites are left until it is too much. A big one is for a bus with room.
  const { sheet, load, unit } = see.live();
  const fits = (bold * (0.98 * sheet.room - load)) / unit / city.rules.length ** 0.7;
  // Somebody else's rule on top of it is enjoyed, not studied.
  switch (city.rules[0]) {
    case 'slosh':
      // They sway there and back in two bars: one waits for the breath out in which they come this way. It has two beats.
      return { place: Math.min(...[EXHALE + 0.03, EXHALE + 0.24].map((at) => (next(at) - at) % 2 === 0 ? next(at) : next(at) + 1)) };
    case 'carpet':
      return { ...(rule.carpet! > 0.3 && { tap: 0.1 }), off: rule.carpet! < 0 };
    case 'wave':
      // Whoever knows how much it gets to be with a perfect one, and with those pulling who are in already, stops earlier.
      if (fits < (bold > 1 ? 6.5 : 2.9)) return { full: true };
      return { place: next(EXHALE + 0.03) + (bold > 1 ? (fits > 21 ? 3 : fits > 13 ? 2 : 1) : fits > 7 ? 2 : 1) };
    case 'asleep':
      return { ...(!rule.awake && { tap: 0.1 }), off: !rule.awake && (!out || rule.listens! || phase > 0.97 || rule.noise! > 0.7) };
    case 'band':
      // One on every drum, and nothing in between.
      return { place: next(EXHALE + 0.02) };
    case 'soap':
      if (fits < 2.8) return { full: true };
      return phase > EXHALE + 0.03 ? { off: true } : { place: bar + 1.4 };
    case 'whistle':
      // All of it goes in at once, and has to fit.
      if (rule.stacked === 0 && fits < 4) return { full: true };
      return { tap: 0.24, off: rule.stack! >= 1 || (rule.stacked! > 0 && rule.stacked! / unit > fits - 1), stay: rule.stacked! > 0 };
    case 'stamps': {
      const near = [0, 2 / 9, 4 / 9].some((b) => past(b, phase) < 0.035);
      if (near && rule.ink && rule.stamps! < 9 && !bus.hand) return { first: { type: 'stamp', u: 0.2 + 0.6 * phase, v: 0.5 } };
      return { off: phase < 0.47 || out };
    }
    case 'jetlag':
      return { place: next((EXHALE + 0.03 - rule.lag! / 24 + 1) % 1) };
    case 'floors':
      if (rule.floors! >= (fits > 9 && bold > 1 ? 7 : fits > 6 ? 5 : fits > 4 ? 4 : fits > 2.5 ? 2 : 1)) return {};
      return out && !bus.hand && phase < 0.96 && rule.loose ? { first: { type: 'fold' } } : { off: true };
    default:
      return {};
  }
}
