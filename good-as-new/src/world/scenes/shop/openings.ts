/**
 * What opens on the car in the bay: its bonnet, its boot, its doors. A click swings it, the hinges are heard as
 * fast as it goes, and nobody walks through a door that stands open. Whoever leaves shuts them first.
 */
import { Vector3 } from 'three';
import type { Foley } from '../../../audio/foley.ts';
import { boxIn } from '../../shop/things.ts';
import type { Car } from './cars.ts';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

type At = [number, number, number];
type Voice = { open(at: At): void; swings(speed: number, at: At): void; shut(hard: number, at: At): void };

const DOORS = ['fl', 'fr', 'rl', 'rr'];
/** From one end to the other in a second is a slam. */
const SLAM = 2.5;

const voices = ({ bonnet, carDoor }: Foley): Record<string, Voice> => {
  const lid: Voice = { open: (at) => bonnet.latch(at), swings: (speed, at) => bonnet.lift(speed, at), shut: (hard, at) => bonnet.drop(hard, at) };
  const door: Voice = { open: (at) => carDoor.open(0.7, at), swings: (speed, at) => carDoor.swing(speed, 0.7, at), shut: (hard, at) => carDoor.shut(hard, 0.7, at) };
  return { bonnet: lid, boot: lid, ...Object.fromEntries(DOORS.map((name) => [name, door])) };
};

export function openings(shop: Shop): Part {
  const { cars, things, ground, foley, player: { rig }, stage } = shop;
  const voice = voices(foley);
  let car: Car | null = null;
  let takeDown: (() => void)[] = [];
  /** How far each of them is open, and whether it is on its way. */
  const known = new Map<string, { share: number; moves: boolean }>();

  const thingOf = (name: string): string => (DOORS.includes(name) ? `door_${name}` : name);
  const middle = (name: string): At => things.middle(thingOf(name))!.toArray();
  const says = (name: string): Voice => voice[name]!;

  /** One that has come to rest in the way is in the way. */
  const rests = (name: string): void => {
    if (!DOORS.includes(name)) return;
    const { box, on } = things.get(thingOf(name))!;
    const now = box.clone().applyMatrix4(on!.matrixWorld);
    const [size, at] = [now.getSize(new Vector3()), now.getCenter(new Vector3())];
    ground.gate(`car door ${name}`, known.get(name)!.share < 0.05 ? null : { solids: [{ kind: 'box', at: [at.x, at.z], size: [size.x, size.z], from: 0.3, to: 1.3 }] });
  };

  const leaves = (): void => {
    for (const one of takeDown) one();
    for (const name of known.keys()) ground.gate(`car door ${name}`, null);
    known.clear();
    takeDown = [];
    car = null;
  };

  const comes = (next: Car): void => {
    car = next;
    const { view } = next;
    for (const name of view.doors.filter((one) => one in voice)) {
      const on = view.root.getObjectByName(`door:${name}`)!;
      known.set(name, { share: view.isOpen(name), moves: false });
      takeDown.push(things.add({
        name: thingOf(name), box: boxIn(on), on,
        // Whoever leans over the engine has the sheet over their head and means what is under it.
        ready: () => rig.dock === null,
        use() {
          const opens = view.isOpen(name) < 0.5;
          if (opens) says(name).open(middle(name));
          view.open(name, opens ? 1 : 0);
        },
      }));
      rests(name);
    }
  };

  /** Another picture of it: it is heard while it goes, and once when it has got there. */
  const goes = (name: string, share: number, dt: number): void => {
    const one = known.get(name)!;
    if (share !== one.share) {
      const speed = Math.abs(share - one.share) / Math.max(dt, 1e-3);
      if (share === 0) says(name).shut(Math.min(1, speed / SLAM), middle(name));
      else says(name).swings(speed, middle(name));
      Object.assign(one, { share, moves: true });
    } else if (one.moves) {
      one.moves = false;
      if (name === 'bonnet' && share > 0.5) foley.bonnet.stay(middle(name));
      rests(name);
      stage.touch();
      shop.note(`${name} ${share === 0 ? 'shut' : 'open'}`);
      shop.done();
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
      if (car !== null) for (const name of known.keys()) goes(name, car.view.isOpen(name), dt);
    },
    stand: leaves,
    stop: leaves,
  };
}
