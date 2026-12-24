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
  /** Just tap, now. */
  tap?: boolean;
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
      // The next breath out decides: will they lean this way? They sway there and back in two bars.
      return { off: (bar + (phase > 0.97 ? 1 : 0)) % 2 === 1 };
    case 'carpet':
      return { tap: rule.carpet! > 0.3, off: rule.carpet! < 0 };
    case 'wave':
      return { place: next(EXHALE + 0.03) + (fits > 10.5 && bold > 1 ? 3 : fits > 7 ? 2 : fits > 2.9 ? 1 : 0) };
    case 'asleep':
      return { tap: out && !rule.awake, off: rule.noise! > 0.75 };
    case 'soap':
      if (fits < 3) return {};
      return phase > EXHALE + 0.03 ? { off: true } : { place: bar + 1.4 };
    case 'whistle':
      // All of it goes in at once, and has to fit.
      return { tap: true, off: rule.stack! >= 1 || (rule.stacked! > 0 && rule.stacked! / unit > fits - 1), stay: rule.stacked! > 0 };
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
