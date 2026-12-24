/**
 * How each grip is shown on the bench: what is held, where in front of the eye, and how the hand is
 * turned there. Directions are seen from the eye: x right, y up, z ahead; as a right hand would.
 */
import type { GripName } from '../../hands/grips.ts';

type Triple = readonly [number, number, number];

export interface Shown {
  /** Name in the pack `hand_things`, if the hand isn't empty. */
  readonly thing?: string;
  /** Where the middle of the hand is, metres from the eye. */
  readonly at: Triple;
  /** Where the fingers point and the back of the hand looks. */
  readonly fingers: Triple;
  readonly back: Triple;
}

export const SHOWN: Readonly<Record<GripName, Shown>> = {
  rest: { at: [0.10, -0.10, 0.54], fingers: [-0.60, 0.38, 0.70], back: [0.25, 0.80, -0.50] },
  spanner: { thing: 'spanner', at: [0.03, -0.06, 0.52], fingers: [-0.72, 0.42, 0.55], back: [0.30, 0.55, -0.78] },
  ratchet: { thing: 'ratchet', at: [0.03, -0.06, 0.52], fingers: [-0.72, 0.42, 0.55], back: [0.30, 0.55, -0.78] },
  screwdriver: { thing: 'screwdriver', at: [0.03, -0.06, 0.52], fingers: [-0.74, 0.34, 0.58], back: [0.30, 0.70, -0.60] },
  pliers: { thing: 'pliers', at: [0.03, -0.06, 0.52], fingers: [-0.72, 0.42, 0.55], back: [0.35, 0.45, -0.82] },
  rod: { thing: 'rod', at: [0.03, -0.05, 0.50], fingers: [-0.80, 0.34, 0.48], back: [0.35, 0.40, -0.85] },
  lamp: { thing: 'lamp', at: [0.03, -0.06, 0.52], fingers: [-0.72, 0.42, 0.55], back: [0.30, 0.60, -0.72] },
  rag: { thing: 'rag', at: [0.03, -0.06, 0.52], fingers: [-0.70, 0.40, 0.60], back: [0.20, 0.85, -0.45] },
  bottle: { thing: 'bottle', at: [0.03, -0.06, 0.54], fingers: [-0.72, 0.42, 0.55], back: [0.30, 0.60, -0.72] },
  cap: { at: [0.03, -0.06, 0.52], fingers: [-0.70, 0.36, 0.62], back: [0.20, 0.90, -0.40] },
  tea: { thing: 'tea', at: [0.03, -0.04, 0.50], fingers: [-0.70, 0.36, 0.62], back: [0.25, 0.90, -0.35] },
  nut: { thing: 'nut', at: [0.03, -0.04, 0.48], fingers: [-0.70, 0.36, 0.62], back: [0.25, 0.85, -0.45] },
  heavy: { thing: 'heavy', at: [0.09, -0.07, 0.55], fingers: [-0.42, 0.30, 0.85], back: [0.88, 0.25, -0.25] },
  hose: { thing: 'hose', at: [0.03, -0.06, 0.52], fingers: [-0.72, 0.42, 0.55], back: [0.30, 0.55, -0.78] },
  belt: { thing: 'belt', at: [0.03, -0.06, 0.50], fingers: [-0.70, 0.42, 0.58], back: [0.30, 0.75, -0.60] },
  warmth: { at: [0.03, -0.06, 0.52], fingers: [-0.70, 0.42, 0.58], back: [0.25, 0.75, -0.62] },
  point: { at: [0.03, -0.05, 0.50], fingers: [-0.66, 0.44, 0.60], back: [0.30, 0.65, -0.70] },
  press: { at: [0.03, -0.05, 0.50], fingers: [-0.66, 0.44, 0.60], back: [0.30, 0.70, -0.65] },
  shake: { at: [0.05, -0.07, 0.52], fingers: [-0.50, 0.42, 0.76], back: [0.85, 0.50, 0.10] },
  chalk: { thing: 'chalk', at: [0.03, -0.04, 0.48], fingers: [-0.70, 0.36, 0.62], back: [0.30, 0.80, -0.50] },
  key: { thing: 'key', at: [0.02, -0.05, 0.48], fingers: [-0.60, 0.44, 0.66], back: [0.30, 0.86, -0.40] },
};
