/**
 * What has to be in the picture of whoever serves, and where the head has to be for that. Work begins from the usual
 * place of the head; in a window too narrow for it the view turns first, no further than it must, and then the head goes
 * back. Everything is said in the counter's own metres: x to the left of whoever serves, z towards the customers.
 */

/** `keys`: a price is typed. */
export type Work = 'goods' | 'scale' | 'keys' | 'money';

export interface Head {
  /** Metres to the left, back from the counter and up, from where the head of whoever stands there would be. */
  left: number;
  back: number;
  up: number;
  /** Radians to the left of straight ahead, and below the horizon. */
  turn: number;
  down: number;
}

/** What is seen of it: degrees from top to bottom, and width by height of the window. */
export interface Pane {
  field: number;
  aspect: number;
}

type Spot = readonly [x: number, y: number, z: number];

/** Where the eyes are without any lean: the post and the height of somebody who stands. */
const EYES = { x: 0.1, y: 1.62, z: -0.867 };
/** Outermost points only: what lies between them is in the picture, too. */
const NEEDED: Readonly<Record<Work, readonly Spot[]>> = {
  // The open bag, the sixth thing on the belt, the scale with its pan.
  goods: [[0.67, 1.02, -0.2], [0.1, 0.92, -0.2], [-0.63, 0.96, -0.08], [-0.63, 1.04, 0.185], [0.2, 0.92, 0.27]],
  scale: [[0.2, 0.92, -0.2], [-0.65, 1.04, 0.185], [-0.6, 1.36, 0.2]],
  // The keys of the machine and its drum.
  keys: [[1.2, 1.12, 0.05], [1.2, 1.26, 0.24]],
  // The smallest coin, the smallest note, and the front of the drawer.
  money: [[1.05, 0.95, -0.25], [1.08, 0.95, -0.06], [0.72, 0.95, -0.17], [0.1, 0.92, 0.27]],
};
/** The face opposite, seen from its eyes: both cheeks, the chin and the brows. */
const FACE: readonly Spot[] = [[-0.24, 0, 0.7], [0, 0, 0.7], [-0.12, -0.12, 0.7], [-0.12, 0.05, 0.72]];
/** Free at the edges, as a part of the picture: at the sides, above, and below, where the slip with the sums lies. */
const FREE = { side: 0.045, above: 0.03, below: 0.2 };
/** Metres the head may go back from its usual place, and in which steps that is tried. */
const MOST = 0.3;
const STEP = 0.02;

/** How far the head has to turn to the left and up so that all of `spots` are inside, and what then still does not fit. */
function missedBy({ left, back, up, turn, down }: Head, spots: readonly Spot[], { field, aspect }: Pane) {
  const high = Math.tan((field * Math.PI) / 360);
  const [sin, cos, sinDown, cosDown] = [Math.sin(turn), Math.cos(turn), Math.sin(down), Math.cos(down)];
  const over = { left: 0, right: 0, above: 0, below: 0 };
  for (const [x, y, z] of spots) {
    const [dx, dy, dz] = [x - EYES.x - left, y - EYES.y - up, z - EYES.z + back];
    const [flat, aside] = [dx * sin + dz * cos, dx * cos - dz * sin];
    const [ahead, rise] = [flat * cosDown - dy * sinDown, dy * cosDown + flat * sinDown];
    const [across, along] = [aside / ahead / high / aspect / 2, rise / ahead / high / 2];
    over.left = Math.max(over.left, across - 0.5 + FREE.side);
    over.right = Math.max(over.right, -across - 0.5 + FREE.side);
    over.above = Math.max(over.above, along - 0.5 + FREE.above);
    over.below = Math.max(over.below, -along - 0.5 + FREE.below);
  }
  return { over, left: (over.left - over.right) * 2 * Math.atan(high * aspect), up: (over.above - over.below) * 2 * Math.atan(high) };
}

/** Radians and parts of the picture that nobody misses. */
const ENOUGH = 0.002;

/** The head for this work in this window. `usual` is where it would be with room for everything, `eyes` the height of those opposite. */
export function headFor(work: Work, usual: Readonly<Head>, eyes: number, pane: Pane): Head {
  const spots = [...NEEDED[work], ...FACE.map(([x, y, z]): Spot => [x, y + eyes, z])];
  const head = { ...usual };
  for (let back = 0; back <= MOST; back += STEP) {
    Object.assign(head, usual, { back: usual.back + back });
    for (let i = 0; i < 12; i++) {
      const { over, left, up } = missedBy(head, spots, pane);
      if (Math.max(over.left, over.right, over.above, over.below) < ENOUGH) return head;
      // Too much on both sides: no turn helps.
      if (Math.min(over.left, over.right) > ENOUGH || Math.min(over.above, over.below) > ENOUGH) break;
      head.turn += left;
      head.down -= up;
    }
  }
  return head;
}
