/**
 * A harbour far up in the north: the sun never climbs high, so all day long it looks in through the shop windows and lays
 * them on floor, shelves and people. The hours differ by where it comes from, how long the patches are, their colour, and
 * by how full the shade is: a long orange one from the right in the morning, a short pale one in a bright shop at noon, a
 * long golden one from the left before closing time, and after that blue, with lamps in it.
 */
import type { HourCurves } from '../hours';

export const hours: HourCurves = {
  keys: [
    { at: 5, turn: 35, height: -8, sun: [0, 0, 0], zenith: [0.018, 0.032, 0.085], horizon: [0.07, 0.075, 0.13], street: [0.016, 0.02, 0.036], indoors: 1.9, outdoors: 1.6, lamps: 1, stars: 0.5 },
    { at: 6, turn: 28, height: 1.5, sun: [0.5, 0.17, 0.05], zenith: [0.1, 0.16, 0.34], horizon: [0.6, 0.38, 0.3], street: [0.12, 0.1, 0.11], indoors: 1.5, outdoors: 1.1, lamps: 0.6, stars: 0.05 },
    { at: 7, turn: 24, height: 8.5, sun: [3.1, 1.5, 0.56], zenith: [0.17, 0.32, 0.64], horizon: [0.8, 0.68, 0.6], street: [0.3, 0.26, 0.23], indoors: 1.24, outdoors: 0.86, lamps: 0, stars: 0 },
    { at: 8, turn: 15, height: 12, sun: [4.4, 2.8, 1.42], zenith: [0.22, 0.43, 0.8], horizon: [0.86, 0.84, 0.8], street: [0.46, 0.4, 0.33], indoors: 1.2, outdoors: 0.76, lamps: 0, stars: 0 },
    { at: 9, turn: 8, height: 14.5, sun: [5.0, 3.7, 2.25], zenith: [0.26, 0.51, 0.92], horizon: [0.84, 0.89, 0.92], street: [0.58, 0.5, 0.4], indoors: 1.15, outdoors: 0.7, lamps: 0, stars: 0 },
    { at: 11, turn: -5, height: 20, sun: [5.1, 4.15, 2.9], zenith: [0.32, 0.6, 1.08], horizon: [0.94, 1.04, 1.12], street: [0.72, 0.65, 0.55], indoors: 1.16, outdoors: 0.68, lamps: 0, stars: 0 },
    { at: 13, turn: -10, height: 24, sun: [5.0, 4.3, 3.2], zenith: [0.36, 0.67, 1.18], horizon: [1.02, 1.14, 1.24], street: [0.8, 0.74, 0.64], indoors: 1.18, outdoors: 0.66, lamps: 0, stars: 0 },
    { at: 15, turn: -19, height: 20, sun: [5.0, 3.85, 2.4], zenith: [0.3, 0.57, 1.02], horizon: [0.94, 1.0, 1.02], street: [0.7, 0.6, 0.48], indoors: 1.14, outdoors: 0.68, lamps: 0, stars: 0 },
    { at: 17, turn: -28, height: 11, sun: [4.9, 2.7, 1.05], zenith: [0.24, 0.42, 0.78], horizon: [0.96, 0.78, 0.6], street: [0.56, 0.42, 0.3], indoors: 1.14, outdoors: 0.72, lamps: 0, stars: 0 },
    { at: 18.5, turn: -41, height: 6.5, sun: [3.2, 1.4, 0.42], zenith: [0.18, 0.28, 0.58], horizon: [1, 0.6, 0.38], street: [0.38, 0.26, 0.21], indoors: 1.22, outdoors: 0.84, lamps: 0.3, stars: 0 },
    { at: 19.5, turn: -52, height: 2.4, sun: [1.7, 0.55, 0.14], zenith: [0.1, 0.16, 0.38], horizon: [0.84, 0.4, 0.27], street: [0.18, 0.14, 0.15], indoors: 1.42, outdoors: 1.05, lamps: 0.8, stars: 0 },
    { at: 20.25, turn: -62, height: -3, sun: [0, 0, 0], zenith: [0.036, 0.075, 0.21], horizon: [0.24, 0.18, 0.25], street: [0.05, 0.052, 0.08], indoors: 1.55, outdoors: 1.55, lamps: 1, stars: 0.2 },
    { at: 21, turn: -75, height: -9, sun: [0, 0, 0], zenith: [0.012, 0.032, 0.1], horizon: [0.036, 0.075, 0.17], street: [0.016, 0.023, 0.045], indoors: 1.7, outdoors: 2, lamps: 1, stars: 0.8 },
    { at: 23, turn: -82, height: -14, sun: [0, 0, 0], zenith: [0.008, 0.02, 0.072], horizon: [0.024, 0.052, 0.13], street: [0.011, 0.016, 0.034], indoors: 1.8, outdoors: 2.3, lamps: 1, stars: 1 },
  ],
};
