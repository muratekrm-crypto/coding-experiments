/**
 * What opens on the car in the bay: its bonnet, its boot, its doors. A click swings it, the hinges are heard as
 * fast as it goes, and nobody walks through a door that stands open. Whoever leaves shuts them first.
 */
import { Box3, Vector3 } from 'three';
import type { Foley } from '../../../audio/foley.ts';
import { boxOf } from '../../shop/things.ts';
import type { Car } from './cars.ts';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

/** From one end to the other, in radians or so: how loud a hinge is, is asked by speed. */
const WIDE = 1;
const DOORS = ['fl', 'fr', 'rl', 'rr'];
type At = [number, number, number];
type Voice = { open(at: At): void; swings(speed: number, at: At): void; shut(hard: number, at: At): void };

const voices = ({ bonnet, carDoor }: Foley): Record<string, Voice> => {
  const door: Voice = { open: (at) => carDoor.open(0.7, at), swings: (speed, at) => carDoor.swing(speed, 0.7, at), shut: (hard, at) => carDoor.shut(hard, 0.7, at) };
  return {
    bonnet: { open: (at) => bonnet.latch(at), swings: (speed, at) => bonnet.lift(speed, at), shut: (hard, at) => bonnet.drop(hard, at) },
    boot: { open: (at) => bonnet.latch(at), swings: (speed, at) => bonnet.lift(speed, at), shut: (hard, at) => bonnet.drop(hard, at) },
    ...Object.fromEntries(DOORS.map((name) => [name, door])),
  };
};

export function openings(shop: Shop): Part {
  const { cars, things, ground, foley, player: { rig }, stage } = shop;
  const voice = voices(foley);
  let car: Car | null = null;
  let takeDown: (() => void)[] = [];
  const known = new Map<string, { share: number; moves: boolean; readonly box: Box3 }>();

  const nodeOf = (name: string) => car!.view.root.getObjectByName(`door:${name}`)!;
  const middle = (box: Box3): At => box.getCenter(new Vector3()).toArray();
  const gateOf = (name: string): string => `car door ${name}`;

  /** A door that has come to rest in the way is in the way. */
  const rests = (name: string): void => {
    const { box, share } = known.get(name)!;
    if (!DOORS.includes(name)) return;
    const [size, at] = [box.getSize(new Vector3()), box.getCenter(new Vector3())];
    ground.gate(gateOf(name), share < 0.05 ? null : { solids: [{ kind: 'box', at: [at.x, at.z], size: [size.x, size.z], from: 0.3, to: 1.3 }] });
  };

  const leaves = (): void => {
    for (const one of takeDown) one();
    for (const name of known.keys()) ground.gate(gateOf(name), null);
    known.clear();
    takeDown = [];
    car = null;
  };

  const comes = (next: Car): void => {
    car = next;
    const { view } = next;
    for (const name of view.doors.filter((one) => one in voice)) {
      const box = new Box3();
      known.set(name, { share: view.isOpen(name), moves: false, box });
      boxOf(nodeOf(name), box);
      rests(name);
      takeDown.push(things.add({
        name: DOORS.includes(name) ? `door_${name}` : name, box,
        // Whoever leans over the engine has the sheet over their head and means what is under it.
        ready: () => rig.dock === null,
        use() {
          const opens = view.isOpen(name) < 0.5;
          if (opens) voice[name]!.open(middle(box));
          view.open(name, opens ? 1 : 0);
        },
      }));
    }
  };

  return {
    step(dt) {
      const { bay } = cars;
      const next = bay !== null && bay.rolls.going === null ? bay : null;
      if (car !== next) {
        if (car !== null) leaves();
        if (next !== null) comes(next);
      }
      if (car === null) return;
      for (const [name, one] of known) {
        const share = car.view.isOpen(name);
        if (share === one.share) {
          if (!one.moves) continue;
          one.moves = false;
          if (name === 'bonnet' && share > 0.5) foley.bonnet.stay(middle(one.box));
          rests(name);
          stage.touch();
          shop.note(`${name} ${share === 0 ? 'shut' : 'open'}`);
          shop.done();
          continue;
        }
        const speed = Math.abs(share - one.share) * WIDE / Math.max(dt, 1e-3);
        Object.assign(one, { share, moves: true });
        boxOf(nodeOf(name), one.box);
        if (share === 0) voice[name]!.shut(Math.min(1, speed / 2.5), middle(one.box));
        else voice[name]!.swings(speed, middle(one.box));
      }
    },
    stand: leaves,
    stop: leaves,
  };
}
