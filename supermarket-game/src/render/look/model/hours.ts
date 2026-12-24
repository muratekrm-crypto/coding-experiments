import { hours as usual } from '../base/hours';
import type { HourCurves, HourKey } from '../hours';

/** What the lamp on the workbench does differently from the sun: it stands lower and more before the window, so its light reaches far into the shop. */
const changes: Record<number, Partial<HourKey>> = {
  7: { turn: 52, height: 11, sun: [1.7, 0.98, 0.5] },
  8: { turn: 44, height: 15, sun: [2.05, 1.38, 0.78] },
  9: { turn: 36, height: 18.5, sun: [2.2, 1.6, 1] },
  11: { turn: 22, height: 23, sun: [2.25, 1.75, 1.2] },
  13: { turn: 0, height: 29, sun: [2.25, 1.8, 1.27] },
  15: { turn: -22, height: 23, sun: [2.25, 1.7, 1.1] },
  17: { turn: -40, height: 15, sun: [2.25, 1.4, 0.72] },
  18.5: { turn: -56, height: 8, sun: [1.8, 0.95, 0.4], zenith: [0.16, 0.27, 0.56], horizon: [0.86, 0.62, 0.45], street: [0.31, 0.25, 0.22], outdoors: 0.82, lamps: 0.75 },
  19.5: { turn: -69, height: 2.5, sun: [0.5, 0.2, 0.08], zenith: [0.07, 0.13, 0.32], horizon: [0.52, 0.31, 0.26], street: [0.12, 0.1, 0.11], lamps: 1, stars: 0.1 },
  21: { outdoors: 1.9 },
  23: { outdoors: 2 },
};

export const hours: HourCurves = { keys: usual.keys.map((key) => ({ ...key, ...changes[key.at] })) };
