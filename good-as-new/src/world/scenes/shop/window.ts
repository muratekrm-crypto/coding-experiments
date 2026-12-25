/**
 * The driver's window: whoever stands beside that door and clicks into the car leans in there, and whatever they click
 * on then leads to the key. The hand that turns it is in `src/hands/verbs/seat.ts`, what moves inside in `inside.ts`.
 *
 * If somebody sits at the wheel no hand goes in past them. A click on the key is a sign then, and what comes of it is
 * for whoever has seated them to say:
 *
 *     const window = shop.part('window') as DriversWindow;
 *     window.asks = (what) => zeyno.nods().then(() => zeyno.turns(what));      // 'start' or 'stop'
 */
import { Box3, Vector3 } from 'three';
import type { Ray } from 'three';
import { Sitting } from '../../../hands/verbs/seat.ts';
import type { Dash } from '../../../hands/verbs/seat.ts';
import type { Dock } from '../../camera/docks.ts';
import type { Shop } from '../shop.ts';
import type { Car } from './cars.ts';
import { Inside } from './inside.ts';
import type { Part } from './parts.ts';

/**
 * At the open window of a car in the bay. Over the rim of the wheel one sees every needle from here, and to the left of
 * it the lock. An open door swings past before one's face, and stands further forward.
 */
export const WINDOW: Dock = { id: 'driver_window', at: [-0.89, 1.26, 0.3], to: [-0.44, 0.87, -0.34], fov: 40, limits: { yaw: 5, pitch: 4 } };

type Two = readonly [[number, number, number], [number, number, number]];
const box = ([low, high]: Two): Box3 => new Box3(new Vector3(...low), new Vector3(...high));
/**
 * What means the window from outside: everything behind glass, and the seats, wherever one sees them past a door that
 * stands open. All of it is a little inside of the sheet, so a door that is meant itself is met first.
 */
const ROOM: Readonly<Record<string, Two>> = {
  window: [[-0.71, 0.95, -0.5], [0.71, 1.42, 1.3]],
  seats: [[-0.7, 0.3, -0.5], [0.7, 0.94, 1.2]],
};

/** Metres from a ray within which the knob, the middle of the wheel and the key are meant. */
const NEAR = { lights: 0.022, horn: 0.052, key: 0.07 } as const;
/** Metres across that a script may point at. */
const FIST = 0.04;
/** Seconds after which somebody at the wheel does what they are asked for by a sign, as long as nobody says otherwise. */
const NODS = 1;

export interface DriversWindow extends Part {
  /** Somebody sits at the wheel, and you have pointed at the key. */
  asks: (what: 'start' | 'stop') => void;
  /** Whether somebody does. `true` for as long as anybody hangs on that seat. */
  taken: () => boolean;
}

export function driversWindow(shop: Shop): DriversWindow {
  const { cars, things, player, foley, street, hands } = shop;
  const { ask } = hands.senses;
  /** `open`: the glass belongs down. */
  const insides = new Map<Car, { readonly inside: Inside; open: boolean }>();
  /** The car in the bay whose room can be clicked on, and what takes that away again. */
  let on: Car | null = null;
  let takeDown: (() => void)[] = [];
  /** What somebody at the wheel has been asked for, and how long they still take to do it. */
  let sign: { readonly what: 'start' | 'stop'; left: number } | null = null;

  const inside = (): Inside | null => (hands.on === null ? null : insides.get(hands.on)?.inside ?? null);
  const dash = (): Dash => inside()!.dash();
  const sitting = new Sitting(() => hands.verbs.elsewhere, ask, {
    dash, key: () => inside()!.key, stand: WINDOW,
    toot: (at) => street.toot(at.toArray()),
    clicks: (at) => foley.light.switch(at.toArray()),
    did: () => shop.done(),
  });

  const here = (): boolean => player.rig.dock?.id === WINDOW.id && inside() !== null;

  /** Whatever one clicks on in there leads to the key. Only an engine that runs is never turned off by accident. */
  const meant = (ray: Ray): keyof Dash | null => {
    const all = dash();
    const far = (name: keyof Dash): number => ray.distanceToPoint(all[name].at) / NEAR[name];
    if (Math.min(far('lights'), far('horn')) < 1) return far('lights') < far('horn') ? 'lights' : 'horn';
    return far('key') < 1 || !ask.run.live.running ? 'key' : null;
  };

  const press = (name: keyof Dash): void => {
    if (!part.taken()) sitting.press(name, () => player.gestures.busy);
    else if (name === 'key') part.asks(ask.run.live.running ? 'stop' : 'start');
  };
  // For as long as the button is down it is one and the same press, wherever the pointer goes meanwhile.
  const letGo = player.gestures.on('click', {
    grab: ({ ray }) => {
      const name = here() ? meant(ray) : null;
      if (name === null) return null;
      press(name);
      return { within: Infinity, slop: Infinity };
    },
  });

  const leaves = (): void => {
    for (const one of takeDown) one();
    takeDown = [];
    sign = null;
    on = null;
    sitting.leaves();
  };

  const comes = (car: Car): void => {
    on = car;
    const { view: { root } } = car;
    for (const [name, where] of Object.entries(ROOM)) {
      takeDown.push(things.add({ name, box: box(where), on: root, ready: () => player.rig.dock === null, use: () => { player.goTo(WINDOW.id); } }));
    }
    const back = root.matrixWorld.clone().invert();
    for (const [name, { at }] of Object.entries(dash()) as [keyof Dash, Dash['key']][]) {
      const fist = new Box3().setFromCenterAndSize(at.clone().applyMatrix4(back), new Vector3().setScalar(FIST));
      takeDown.push(things.add({ name, box: fist, on: root, ready: here, use: () => press(name) }));
    }
    if (!part.taken()) sitting.recall();
  };

  /** Whoever is here, and nobody who isn't any more. */
  const meets = (): void => {
    for (const car of insides.keys()) if (!cars.all.includes(car)) insides.delete(car);
    for (const car of cars.all) {
      if (insides.has(car)) continue;
      const one = Inside.of(car.view, (place, at) => foley.knock('steel', place === 'start' ? 0.2 : 0.14, at.toArray()));
      if (one !== null) insides.set(car, { inside: one, open: false });
    }
    if (hands.on === on) return;
    leaves();
    if (hands.on !== null && insides.has(hands.on)) comes(hands.on);
  };

  /** While they stand in your shop it is down: they have wound it down when they got out. Nobody drives off like that into the rain. */
  const winds = (one: { open: boolean }, { spot, rolls: { going } }: Car): boolean => {
    const { look } = shop.weather;
    if (spot === 'bay' && going === null) one.open = true;
    else if (look === 'rain' || look === 'snow') one.open = false;
    return one.open;
  };

  const moves = (dt: number): void => {
    for (const [car, one] of insides) one.inside.step(dt, cars.run(car.id).car.live.controls, car.signals.shake.amp, winds(one, car));
  };

  const part: DriversWindow = {
    asks: (what) => { sign ??= { what, left: NODS }; },
    taken: () => (hands.on?.seats.driver.children.length ?? 0) > 0,

    step(dt) {
      meets();
      moves(dt);
      if (on === null) return;
      sitting.step();
      if (sign === null || (sign.left -= dt) > 0) return;
      shop.game.dispatch({ type: 'car.wish', car: on.id, by: 'owner', wish: sign.what });
      sign = null;
    },

    /** Nobody has a hand on anything after a save has been opened. */
    stand() {
      leaves();
      insides.clear();
      meets();
      moves(0);
    },

    stop() {
      leaves();
      letGo();
    },
  };
  return part;
}
