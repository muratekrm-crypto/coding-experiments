import type { HourCurves } from '../hours';

/** A mild, clear day by the sea: a low warm sun all day, dusk at eight, deep blue after nine. */
export const hours: HourCurves = {
  keys: [
    { at: 5, turn: 86, height: -8, sun: [0, 0, 0], zenith: [0.018, 0.032, 0.085], horizon: [0.07, 0.075, 0.13], street: [0.016, 0.02, 0.036], indoors: 1.9, outdoors: 1.6, lamps: 1, stars: 0.5 },
    { at: 6, turn: 80, height: 1, sun: [0.16, 0.06, 0.02], zenith: [0.1, 0.16, 0.32], horizon: [0.6, 0.4, 0.32], street: [0.12, 0.1, 0.11], indoors: 1.5, outdoors: 1.1, lamps: 0.6, stars: 0.05 },
    { at: 7, turn: 68, height: 10, sun: [1.35, 0.78, 0.38], zenith: [0.21, 0.36, 0.63], horizon: [0.9, 0.74, 0.58], street: [0.36, 0.3, 0.24], indoors: 1.34, outdoors: 0.86, lamps: 0, stars: 0 },
    { at: 8, turn: 57, height: 18, sun: [1.85, 1.28, 0.74], zenith: [0.26, 0.46, 0.8], horizon: [0.92, 0.86, 0.74], street: [0.52, 0.43, 0.33], indoors: 1.25, outdoors: 0.75, lamps: 0, stars: 0 },
    { at: 9, turn: 46, height: 25, sun: [2.02, 1.55, 1.02], zenith: [0.27, 0.51, 0.89], horizon: [0.9, 0.91, 0.86], street: [0.6, 0.51, 0.4], indoors: 1.2, outdoors: 0.71, lamps: 0, stars: 0 },
    { at: 11, turn: 26, height: 32, sun: [2.1, 1.75, 1.28], zenith: [0.28, 0.54, 0.96], horizon: [0.87, 0.96, 1], street: [0.66, 0.59, 0.49], indoors: 1.17, outdoors: 0.69, lamps: 0, stars: 0 },
    { at: 13, turn: 0, height: 35, sun: [2.1, 1.8, 1.36], zenith: [0.28, 0.55, 0.98], horizon: [0.86, 0.97, 1.04], street: [0.68, 0.62, 0.52], indoors: 1.17, outdoors: 0.68, lamps: 0, stars: 0 },
    { at: 15, turn: -24, height: 32, sun: [2.1, 1.72, 1.2], zenith: [0.27, 0.53, 0.94], horizon: [0.89, 0.95, 0.96], street: [0.66, 0.58, 0.46], indoors: 1.17, outdoors: 0.69, lamps: 0, stars: 0 },
    { at: 17, turn: -45, height: 23, sun: [2.02, 1.42, 0.8], zenith: [0.25, 0.46, 0.82], horizon: [0.95, 0.84, 0.68], street: [0.6, 0.48, 0.35], indoors: 1.2, outdoors: 0.73, lamps: 0, stars: 0 },
    { at: 18.5, turn: -59, height: 13, sun: [1.7, 0.95, 0.4], zenith: [0.2, 0.33, 0.62], horizon: [1, 0.7, 0.45], street: [0.42, 0.31, 0.22], indoors: 1.3, outdoors: 0.85, lamps: 0.1, stars: 0 },
    { at: 19.5, turn: -69, height: 4.5, sun: [0.8, 0.32, 0.1], zenith: [0.12, 0.18, 0.39], horizon: [0.9, 0.46, 0.27], street: [0.22, 0.16, 0.14], indoors: 1.46, outdoors: 1.05, lamps: 0.7, stars: 0 },
    { at: 20.25, turn: -76, height: -3, sun: [0, 0, 0], zenith: [0.045, 0.075, 0.19], horizon: [0.32, 0.2, 0.22], street: [0.06, 0.055, 0.075], indoors: 1.6, outdoors: 1.6, lamps: 1, stars: 0.2 },
    { at: 21, turn: -82, height: -9, sun: [0, 0, 0], zenith: [0.012, 0.026, 0.083], horizon: [0.05, 0.072, 0.15], street: [0.018, 0.022, 0.04], indoors: 1.8, outdoors: 2.5, lamps: 1, stars: 0.8 },
    { at: 23, turn: -88, height: -14, sun: [0, 0, 0], zenith: [0.008, 0.018, 0.062], horizon: [0.03, 0.05, 0.115], street: [0.012, 0.016, 0.03], indoors: 1.9, outdoors: 2.8, lamps: 1, stars: 1 },
  ],
};
