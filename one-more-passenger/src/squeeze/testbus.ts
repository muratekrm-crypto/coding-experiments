import type { ContainerSpec } from './container.ts';

/** A bus for the tests: 1200 x 630 at scale 1, floor at 830, door on the left, window on the right, hatch in the roof. */
export function miniBus(scale = 1, open = 0): ContainerSpec {
  const x0 = 600;
  const x1 = 600 + 1200 * scale;
  const y0 = 830 - 630 * scale;
  const y1 = 830;
  return {
    corners: [
      { x: x0, y: y0, round: 70, stiff: 0.55, bow: 12 },
      { x: x1, y: y0, round: 90, stiff: 0.9, bow: 6 },
      { x: x1, y: y1, round: 45, stiff: 4 },
      { x: x0, y: y1, round: 45, stiff: 0.9, bow: 6 },
    ],
    openings: [
      { id: 'door', a: { x: x0, y: y1 - 50 }, b: { x: x0, y: y1 - 160 }, open },
      { id: 'window', a: { x: x1, y: y0 + 120 }, b: { x: x1, y: y0 + 240 }, open: 0 },
      { id: 'hatch', a: { x: (x0 + x1) / 2 - 60, y: y0 }, b: { x: (x0 + x1) / 2 + 60, y: y0 }, open: 0 },
    ],
    thickness: 14,
  };
}
