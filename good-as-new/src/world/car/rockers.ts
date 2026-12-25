/** What moves under the covers: eight rockers that nod, each in its turn, with the gap in the one that ticks, and the contact points. */
import { Quaternion, Vector3 } from 'three';
import type { CarSpec, CarState } from '../../sim/index.ts';
import type { Part, Rig } from './rig.ts';
import type { Contacts, Shape } from './shape.ts';
import { wrap } from './sums.ts';

const DEGREE = Math.PI / 180;
/** Turns of the crank a valve stands open. */
const OPEN = 0.62;
/** Degrees a rocker goes down. */
const LIFT = 12;
/** Millimetres of gap a rocker should have, and degrees it hangs askew for each one more. That is five times what is real, or nobody could see it. */
const SOUND = 0.3;
const GAP = 11;
/** Turns after it fires at which the valves of a cylinder are shut again. */
const SHUTS = { inlet: 1.45, outlet: 1.05 };

export class Rockers {
  readonly #all: { part: Part; opens: number }[];

  constructor(spec: CarSpec, rig: Rig) {
    this.#all = spec.engine.cylinders.flatMap(({ fires, inlet, outlet }) => (['inlet', 'outlet'] as const).flatMap((which) => {
      const part = rig.parts.get(which === 'inlet' ? inlet : outlet);
      return part === undefined ? [] : [{ part, opens: fires + SHUTS[which] - OPEN }];
    }));
  }

  update(car: CarState, crank: number): void {
    for (const { part, opens } of this.#all) {
      if (part.home.left) continue;
      const t = wrap(crank - opens, 2) / OPEN;
      const gap = Math.max(0, (car.parts[part.id]?.adjust ?? SOUND) - SOUND) * GAP;
      // It hangs back until the cam has taken up the gap, and then it is hit.
      const down = t < 1 ? LIFT * Math.sin(Math.PI * t) ** 1.4 : 0;
      part.home.node.quaternion.copy(part.seat.turn).multiply(turn.setFromAxisAngle(Z, (down > gap ? gap - down : gap) * DEGREE));
    }
  }
}

/** The cam under the points lifts them once for every cylinder, and just when they open it sparks. */
export function breaks({ contacts, shape, part }: { contacts: Contacts; shape: Shape; part: Part }, car: CarState, crank: number, cylinders: number): void {
  const t = wrap((crank * cylinders) / 2);
  const lift = t < 0.42 ? Math.sin((Math.PI * t) / 0.42) ** 0.5 : 0;
  contacts.show(shape, lift * (car.parts[part.id]?.adjust ?? 0.4));
}

const turn = new Quaternion();
const Z = new Vector3(0, 0, 1);
