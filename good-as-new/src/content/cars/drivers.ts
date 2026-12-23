/** Three ways to live with a car. Where people go and how they treat it is what breaks it next. */
import type { Driver, Leg } from '../../sim/car/types.ts';

const leg = (road: Leg['road'], minutes: number, speed: number, slope = 0): Leg => ({ road, minutes, speed, slope });

export const drivers: Record<string, Driver> = {
  /** Retired. To the bakery and back, second gear, never warm. Looks under the bonnet every morning. */
  hayri: {
    trips: [
      { legs: [leg('town', 4, 28), leg('stand', 1, 0)], restHours: 1.5 },
      { legs: [leg('town', 4, 28)], restHours: 20 },
    ],
    cargo: 80,
    revs: 0.1,
    heed: 1,
    tops: true,
  },
  /** Taxi. The engine is hot from seven to seven, whatever falls from the sky, and there is always a fare waiting. */
  fikret: {
    trips: [
      {
        legs: [leg('town', 70, 32), leg('stand', 6, 0), leg('open', 34, 85), leg('town', 40, 32), leg('hill', 7, 50, 0.06)],
        restHours: 0.7,
      },
      {
        legs: [leg('open', 34, 85), leg('town', 70, 32), leg('stand', 5, 0), leg('hill', 7, 50, 0.06), leg('town', 22, 30)],
        restHours: 13,
      },
    ],
    cargo: 200,
    revs: 0.45,
    heed: 0.4,
    tops: true,
  },
  /** Greengrocer. A third too much on board, and the market is at the top of the hill. */
  bayram: {
    trips: [
      { legs: [leg('town', 12, 30), leg('hill', 14, 38, 0.075), leg('stand', 3, 0)], restHours: 5 },
      { legs: [leg('town', 20, 32), leg('hill', 9, 38, 0.075), leg('town', 8, 30)], restHours: 17 },
    ],
    cargo: 460,
    revs: 0.6,
    heed: 0.3,
    tops: false,
  },
};
