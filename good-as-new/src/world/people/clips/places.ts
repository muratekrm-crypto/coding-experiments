/**
 * Where hands, feet and eyes go on a car, by name. Metres in the space of the car: its nose looks
 * to -Z, whoever drives sits at -X. Until a pack brings such places along, they are written here;
 * `placesOf` turns them into the world for `Around`.
 */
import { Vector3 } from 'three';
import type { Matrix4 } from 'three';
import { SHOP } from '../../../content/places/shop.ts';
import type { Solid } from '../../camera/floor.ts';
import { yawOf } from '../puppet-moves.ts';
import type { Seat } from '../puppet-moves.ts';

type P3 = readonly [number, number, number];

export interface CarPlaces {
  readonly at: Readonly<Record<string, P3>>;
  /** A seat has a direction, too. */
  readonly seats: Readonly<Record<string, { at: P3; yaw: number }>>;
  /** Height of the floor inside. */
  readonly floor: number;
}

export const KEKLIK: CarPlaces = {
  floor: 0.27,
  at: {
    'car.engine': [0, 0.66, -1.35], 'car.key': [-0.2, 0.8, -0.27], 'car.wheel': [-0.34, 0.85, -0.2], 'car.dash': [-0.3, 0.92, -0.42], 'car.beside_me': [0.3, 0.44, 0.2], 'car.mirror': [-1.0, 0.95, -0.5],
    /** Where one stands to get in, and where whoever doesn't get in stands to turn the key. */
    'car.beside': [-1.2, 0, 0.26], 'car.in_door': [-1.06, 0, -0.03],
    'car.handle': [-0.84, 0.87, 0.12], 'car.door_top': [-1.36, 1.35, -0.25], 'car.roof': [-0.58, 1.455, 0.12], 'car.roof r': [0.58, 1.455, 0.12], 'car.sill': [-0.78, 0.3, -0.1], 'car.window': [-0.8, 0.95, 0.0], 'car.rail': [-0.62, 1.365, 0.1], 'car.ceiling': [-0.34, 1.455, 0.1], 'car.crank': [-0.74, 0.7, -0.08],
    'car.wing l': [-0.7, 0.9, -1.25], 'car.wing r': [0.7, 0.9, -1.25], 'car.edge l': [-0.62, 0.89, -1.35], 'car.edge r': [0.62, 0.89, -1.35],
    'car.grille': [0, 0.72, -1.93], 'car.bonnet': [0, 0.95, -1.2], 'car.boot': [0, 0.92, 1.65], 'car.tail': [0, 0.8, 2.03], 'car.nose': [0, 0.86, -1.9],
    /** Behind the edge of the door, so that it can swing past; and the edge itself while it stands open. */
    'car.by_door': [-1.24, 0, 0.72], 'car.door_edge': [-1.5, 0.92, -0.16], 'car.hinge': [-0.822, 0.6, -0.553],
    /** Feet: on the ground beside the seat, and inside. */
    'car.out r': [-1.06, 0, 0.08], 'car.out l': [-0.98, 0, 0.31], 'car.foot r': [-0.25, 0.27, -0.24], 'car.foot l': [-0.45, 0.27, -0.2],
    /** For whoever leans out of the window: under his forearm, where his finger goes up without hiding his face, and the tin that he pats. */
    'car.ledge': [-0.9, 0.95, -0.02], 'car.finger': [-1.06, 1.22, 0.2], 'car.flank': [-0.87, 0.8, -0.1],
    'car.pillar': [-0.75, 1.12, 0.3], 'car.wheel fl': [-0.75, 0.3, -1.21], 'car.wheel fr': [0.75, 0.3, -1.21], 'car.wheel rl': [-0.75, 0.3, 1.21], 'car.wheel rr': [0.75, 0.3, 1.21],
    /** The same for whoever sits behind the driver. That door is narrower: one comes out along it, not straight, and holds on to what is behind it. */
    'rear.handle': [-0.84, 0.905, 0.8], 'rear.hinge': [-0.825, 0.6, 0.234], 'rear.door_edge': [-1.35, 0.93, 0.57], 'rear.by_door': [-1.26, 0, 1.44], 'rear.beside': [-1.2, 0, 1.0], 'rear.pillar': [-0.76, 1.12, 0.95],
    'rear.out r': [-1.07, 0, 0.81], 'rear.out l': [-0.98, 0, 1.03], 'rear.foot r': [-0.27, 0.27, 0.5], 'rear.foot l': [-0.47, 0.27, 0.52], 'rear.ledge': [-0.89, 0.99, 0.62], 'rear.window': [-0.8, 1.05, 0.62],
  },
  seats: {
    'car.seat': { at: [-0.34, 0.4, 0.2], yaw: 0 }, 'car.edge': { at: [-0.6, 0.41, 0.1], yaw: 108 },
    'rear.seat': { at: [-0.36, 0.42, 0.86], yaw: 0 }, 'rear.edge': { at: [-0.58, 0.42, 0.73], yaw: 112 },
    /** Not to sit on: here one stands with a hip against the wing. */
    'car.lean l': { at: [-1.08, 0.9, -1.15], yaw: 90 }, 'car.lean r': { at: [1.08, 0.9, -1.15], yaw: -90 },
    'car.lean door': { at: [-1.13, 0.9, 0.62], yaw: 90 }, 'car.lean door r': { at: [1.13, 0.9, 0.62], yaw: -90 }, 'car.lean tail': { at: [0.45, 0.8, 2.36], yaw: 180 },
  },
};

/** The walls of No. 14 with the gate open, and the pit: people who come to visit don't climb into it. */
export const WALLS: readonly Solid[] = (() => {
  const { bay: [left, right, back, front], dark, door, pit } = SHOP;
  const wall = (a: readonly [number, number], b: readonly [number, number]): Solid => ({ kind: 'wall', a, b, thick: 0.1 });
  return [
    wall([left, back], [right, back]), wall([right, back], [right, front]), wall([left, back], [left, dark[2]]),
    wall([left, front], [door.from, front]), wall([door.to, front], [right, front]), wall([dark[0], front], [left, front]),
    wall([dark[0], dark[2]], [dark[0], front]), wall([dark[0], dark[2]], [left, dark[2]]),
    { kind: 'box', at: [0, (pit.z[0] + pit.steps[1]) / 2], size: [pit.x[1] - pit.x[0], pit.steps[1] - pit.z[0]] },
  ];
})();

export interface Placed {
  where(name: string): Vector3 | null;
  seat(name: string): Seat | null;
}

/** `car` is where it stands: `object.matrixWorld`. */
export function placesOf(places: CarPlaces, car: Matrix4): Placed {
  const ahead = new Vector3(0, 0, -1).transformDirection(car);
  return {
    where: (name) => {
      const at = places.at[name];
      return at === undefined ? null : new Vector3(...at).applyMatrix4(car);
    },
    seat: (name) => {
      const seat = places.seats[name];
      return seat === undefined ? null : { at: new Vector3(...seat.at).applyMatrix4(car), yaw: seat.yaw + yawOf(ahead) };
    },
  };
}
