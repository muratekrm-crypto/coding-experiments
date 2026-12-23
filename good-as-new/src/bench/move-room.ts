/**
 * The room of the bench page `move` as data: what stops feet, what stops the camera, and where one
 * can lean in. The tests walk through the same room without a browser.
 */
import type { PlayerWorld } from '../world/camera/player.ts';

export const ROOM = { left: -3.2, right: 3.2, front: -5.4, back: 5.4, height: 3.3 } as const;
/** Under the car, with the stairs at the end towards the door. */
export const PIT = { wide: 0.84, from: -1.8, to: 2.4, top: 4.6, deep: 1.6, steps: 8 } as const;
export const KERB = { at: [-2.55, -3.9], size: [1.3, 2.2], y: 0.14 } as const;
export const CAR = { wide: 1.68, nose: -1.98, screen: -0.72, tail: 1.98, belly: 0.25, wing: 0.94, roof: 1.45 } as const;
/** The open bonnet: its hinge, how long it is and how far it's open. */
export const LID = { y: 0.985, z: -0.77, long: 1.14, wide: 1.4, thick: 0.05, open: 1.08 } as const;
export const BENCH = { at: [2.82, -2.9], size: [0.7, 2.3], y: 0.88 } as const;
export const POST = { at: [-2.35, 2.2], r: 0.14 } as const;
export const STOOL = { at: [1.75, -4.35], r: 0.19, y: 0.47 } as const;
export const WHEELS = [[-0.73, -1.22], [0.73, -1.22], [-0.73, 1.22], [0.73, 1.22]] as const;

/** The rod that holds the bonnet up. */
export const ROD = { foot: [-0.6, 0.9, -1.74], head: [-0.6, 1.743, -1.175] } as const;

const { left, right, front, back } = ROOM;
const slab = 0.2;

export const MOVE_WORLD: PlayerWorld = {
  floor: {
    solids: [
      { kind: 'wall', a: [left - slab / 2, front], b: [left - slab / 2, back], thick: slab },
      { kind: 'wall', a: [right + slab / 2, front], b: [right + slab / 2, back], thick: slab },
      { kind: 'wall', a: [left, front - slab / 2], b: [right, front - slab / 2], thick: slab },
      { kind: 'wall', a: [left, back + slab / 2], b: [right, back + slab / 2], thick: slab },
      { kind: 'box', at: [0, (CAR.nose + CAR.screen) / 2], size: [CAR.wide, CAR.screen - CAR.nose], from: CAR.belly, to: CAR.wing },
      { kind: 'box', at: [0, (CAR.screen + CAR.tail) / 2], size: [CAR.wide, CAR.tail - CAR.screen], from: CAR.belly, to: CAR.roof },
      ...WHEELS.map(([x, z]) => ({ kind: 'box', at: [x, z], size: [0.2, 0.6], from: 0, to: 0.6 }) as const),
      { kind: 'box', at: BENCH.at, size: BENCH.size, from: 0, to: BENCH.y },
      { kind: 'circle', at: POST.at, r: POST.r },
      { kind: 'circle', at: STOOL.at, r: STOOL.r, from: 0, to: STOOL.y },
    ],
    ground: [
      { kind: 'level', at: [0, (PIT.from + PIT.to) / 2], size: [PIT.wide, PIT.to - PIT.from], y: -PIT.deep },
      { kind: 'stairs', at: [0, (PIT.to + PIT.top) / 2], size: [PIT.wide, PIT.top - PIT.to], from: -PIT.deep, to: 0 },
      { kind: 'level', ...KERB },
    ],
  },
  blocks: [
    {
      at: [0, LID.y + (Math.sin(LID.open) * LID.long) / 2, LID.z - (Math.cos(LID.open) * LID.long) / 2],
      size: [LID.wide, LID.thick, LID.long], tilt: LID.open,
    },
    { at: [-0.6, 1.3215, -1.4575], size: [0.02, 0.02, 1.015], tilt: -0.98 },
  ],
  docks: [
    { id: 'bay_front', at: [0, 1.44, -2.18], to: [0, 0.75, -1.4], left: 'bay_right' },
    { id: 'bay_right', at: [1.04, 1.38, -1.5], to: [0.34, 0.76, -1.28], left: 'wheel_right', right: 'bay_front' },
    { id: 'wheel_right', at: [1.72, 0.62, -0.95], to: [0.84, 0.32, -1.22], fov: 40, right: 'bay_right', settle: 0.7 },
    { id: 'pit_front', at: [0.04, -0.36, -0.42], to: [0, 0.16, -0.98], limits: { yaw: 5, pitch: 5 } },
  ],
  start: { x: 0.9, z: -4.1, yaw: Math.PI * 0.9, pitch: -0.12 },
};
