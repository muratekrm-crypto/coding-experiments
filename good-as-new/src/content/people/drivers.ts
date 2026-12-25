/**
 * How the others live with their cars. Hayri, Fikret and Bayram are in `content/cars/drivers.ts`.
 * The minutes go with the landmarks in `customers.ts` and `street.ts`.
 */
import type { Driver, Leg } from '../../sim/car/types.ts';

const leg = (road: Leg['road'], minutes: number, speed: number, slope = 0): Leg => ({ road, minutes, speed, slope });
const there = (legs: readonly Leg[], restHours: number) => ({ legs, restHours });

export const drivers: Record<string, Driver> = {
  /** Can't hear it, so he drives with one hand on the dashboard. */
  sabri: { trips: [there([leg('town', 8, 30)], 3), there([leg('town', 8, 30)], 20)], cargo: 90, revs: 0.2, heed: 0.9, tops: true },
  /** From the glass door to the glass door. */
  cengiz: { trips: [there([leg('town', 10, 40)], 9), there([leg('town', 10, 40)], 14)], cargo: 80, revs: 0.5, heed: 0.7, tops: false },
  /** Whatever is on it, there is more on it than it can carry. */
  riza: {
    trips: [there([leg('town', 10, 32), leg('open', 15, 65)], 2), there([leg('open', 15, 60), leg('hill', 4, 40, 0.05), leg('town', 10, 30)], 20)],
    cargo: 380, revs: 0.5, heed: 0.4, tops: false,
  },
  /** Gently, and never in a hurry to be anywhere. */
  perihan: { trips: [there([leg('town', 15, 34)], 3), there([leg('town', 15, 34)], 20)], cargo: 90, revs: 0.15, heed: 0.95, tops: true },
  /** At exactly the speed on the sign. */
  rustu: { trips: [there([leg('town', 14, 50), leg('open', 6, 80)], 8), there([leg('open', 6, 80), leg('town', 14, 50)], 14)], cargo: 90, revs: 0.3, heed: 0.8, tops: true },
  /** At night, up the hill, with the radio on. */
  gulizar: {
    trips: [there([leg('town', 4, 45), leg('hill', 12, 55, 0.06)], 3), there([leg('hill', 12, 55, -0.04), leg('town', 4, 45)], 16)],
    cargo: 110, revs: 0.75, heed: 0.15, tops: false,
  },
  /** As if it had been lent to her. */
  anahit: { trips: [there([leg('town', 10, 28)], 4), there([leg('town', 10, 28)], 19)], cargo: 70, revs: 0.1, heed: 0.8, tops: false },
  /** Everywhere, and with everybody. */
  onur: { trips: [there([leg('town', 12, 45)], 6), there([leg('open', 14, 90), leg('town', 12, 40)], 15)], cargo: 260, revs: 0.9, heed: 0.3, tops: false },
  /** Fourteen hours, a stop every three minutes. */
  adem: {
    trips: [there([leg('town', 80, 26), leg('stand', 8, 0), leg('town', 80, 26)], 1), there([leg('town', 90, 26), leg('hill', 5, 32, 0.05), leg('town', 60, 26)], 10)],
    cargo: 700, revs: 0.4, heed: 0.6, tops: true,
  },
  /** To the quay before it is light, back when the fish is sold. */
  salih: { trips: [there([leg('town', 10, 32), leg('open', 12, 55)], 7), there([leg('open', 12, 55), leg('town', 10, 30)], 16)], cargo: 320, revs: 0.3, heed: 0.6, tops: false },
  /** At walking pace, with tin cans behind it. */
  zeki: { trips: [there([leg('town', 25, 18), leg('stand', 10, 0)], 4), there([leg('town', 18, 28)], 40)], cargo: 240, revs: 0.35, heed: 0.4, tops: false },
  /** To the bus station and back, in time for the first one. */
  bride: { trips: [there([leg('town', 9, 34)], 9), there([leg('town', 9, 34)], 14)], cargo: 90, revs: 0.35, heed: 0.75, tops: false },
};
