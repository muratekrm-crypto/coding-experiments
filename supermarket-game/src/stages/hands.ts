/**
 * The player's hands at work: `?stage=hands`. Every scene goes on and on, once as fast as in the game and once at a fifth
 * of that. Keys: 1 to 0 and - for a scene, S for one speed only, T for the next tone of skin, B for the other build,
 * arrows up and down for the angle of view, left and right for the hour. `&show=pour` begins with that one.
 * Scripts: `await __sc.hands.show('pour')`, then `__sc.advance(…)`; time is then always that of the game.
 */
import { Matrix4 } from 'three';
import type { Ctx, Module, Stage } from '../app';
import { packages, products } from '../data/index';
import { slice } from '../data/starts';
import type { ProductId } from '../data/types';
import { noDevices } from '../game/devices';
import { createFirstPerson } from '../game/module';
import { goods } from '../render/goods/module';
import type { Unit } from '../render/goods/types';
import { hands } from '../render/hands/module';
import { pointOf, TAG } from '../render/hands/plain';
import type { Place } from '../render/hands/types';
import { picture, view } from '../render/view';
import { HOUR } from '../shared/calendar';
import { headingOfTurn } from '../shared/heading';
import { findSlot, slotId, type Slot } from '../sim/state/shop';
import { standAt } from '../sim/state/tills';

const NAMES = ['carton', 'pour', 'pick', 'face', 'open', 'scan', 'keys', 'money', 'card', 'house', 'looks'] as const;
type SceneName = (typeof NAMES)[number];
const KEYS = '1234567890-';

declare module '../test/api' {
  interface TestApi {
    /** Begins a scene, or begins it again. */
    hands: { show(name: SceneName): Promise<void> };
  }
}

/** Something that is done so many seconds after the beginning. */
type Beat = readonly [at: number, act: () => void];

interface Scene {
  /** Puts the player and the things where they have to be, also when it begins again. */
  begin(): void;
  beats: readonly Beat[];
  lasts: number;
}

const TINS: ProductId = 'vob_garden_peas';
const SLOW = 0.2;
let speed = 1;
let isSlowed: 'in turns' | 'no' | 'always' = 'in turns';
let name: SceneName = 'pour';
let scene: Scene | null = null;
let passed = 0;
let next = 0;
let rounds = 0;
const units: Unit[] = [];

/* ------------------------------------------------------------------ the shop */

const pieceOf = ({ sim }: Ctx, kind: string) => {
  const piece = Object.values(sim.state.shop.furniture).find((one) => one.kind === kind);
  if (!piece) throw new Error(`There is no ${kind} here`);
  return piece;
};

/** Two metres of floor before the wall shelf, and where one stands at the counter. */
function stand(ctx: Ctx, x: number, z: number, look: { x: number; y: number; z: number }): void {
  const [dx, dy, dz] = [look.x - x, look.y - 1.62, look.z - z];
  ctx.do({ type: 'player.pose', x, z, heading: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), crouched: false });
}

function atShelf(ctx: Ctx, level: number, height = 0.1) {
  const piece = pieceOf(ctx, 'wall_shelf');
  const ids = [0, 1].map((index) => slotId(piece.id, level, index)) as [string, string];
  const slots = ids.map((id) => findSlot(ctx.sim.state.shop, id)?.slot as Slot) as [Slot, Slot];
  const look = () => {
    const front = ctx.sim.derived.slots.get(ids[0])?.front;
    if (front) stand(ctx, front.x + 0.12, front.z + 0.92, { x: front.x + 0.04, y: front.y + height, z: front.z });
  };
  return { ids, slots, look };
}

function atCounter(ctx: Ctx, look: string) {
  const piece = pieceOf(ctx, 'dots_counter');
  const at = standAt(piece, 'operator');
  const spot = (socket: string): Place => pointOf(ctx, piece.id, socket) ?? { x: piece.x, y: 0.95, z: piece.z };
  return { piece, spot, look: () => stand(ctx, at.x, at.z, spot(look)) };
}

/** A carton of tins in both hands, and nothing else in the way. Goes there for it: stand where you want to be afterwards. */
function holding(ctx: Ctx, count: number, isOpen: boolean): void {
  const { player, shop } = ctx.sim.state;
  if (player.hands.right?.kind !== 'carton') {
    const free = Object.values(shop.cartons)[0];
    if (!free) return;
    player.hands.left = null;
    stand(ctx, 4.3, -1.82, { x: 4.25, y: 0.2, z: -2.8 });
    ctx.do({ type: 'carton.take', carton: free.id });
  }
  const carton = Object.values(shop.cartons).find(({ at }) => at.where === 'hands');
  if (carton) Object.assign(carton, { product: TINS, count, open: isOpen });
}

function letGo(ctx: Ctx): void {
  const { player, shop } = ctx.sim.state;
  for (const { id, at } of Object.values(shop.cartons)) if (at.where === 'hands') delete shop.cartons[id];
  Object.assign(player.hands, { left: null, right: null });
}

/** As many cartons as a scene needs: every round of `open` uses one up. */
function supply(ctx: Ctx): void {
  ctx.newGame({ seed: 1, day: 2, shop: { ...slice, cartons: [{ product: TINS, x: 4.25, z: -2.7, heading: 0.1, open: true, count: 9 }] } });
}

/* ------------------------------------------------------------------ the scenes */

const every = (count: number, from: number, step: number, act: (i: number) => void): Beat[] => Array.from({ length: count }, (_, i) => [from + i * step, () => act(i)]);

const makers: Record<SceneName, (ctx: Ctx) => Scene> = {
  carton(ctx) {
    const [carton] = Object.values(ctx.sim.state.shop.cartons);
    const id = carton?.id ?? 0;
    const place = { x: 4.25, z: -2.7, heading: 0.1 };
    return {
      begin: () => stand(ctx, 4.3, -1.82, { x: 4.25, y: 0.2, z: -2.8 }),
      beats: [[0.4, () => ctx.do({ type: 'carton.take', carton: id })], [1.9, () => ctx.do({ type: 'carton.put', ...place })]],
      lasts: 3,
    };
  },

  pour(ctx) {
    const { ids: [slot], slots: [row], look } = atShelf(ctx, 2);
    return {
      begin() {
        letGo(ctx);
        if (Object.keys(ctx.sim.state.shop.cartons).length === 0) supply(ctx);
        Object.assign(row, { product: TINS, count: 2, pulled: 0 });
        holding(ctx, 12, true);
        look();
      },
      beats: [
        ...every(10, 0.8, 1 / 12, () => ctx.do({ type: 'slot.pour', slot, count: 1 })),
        ...every(10, 2.8, 1 / 12, () => ctx.do({ type: 'slot.sweep', slot, count: 1 })),
        [4.7, () => ctx.do({ type: 'slot.pour', slot })],
      ],
      lasts: 6.6,
    };
  },

  pick(ctx) {
    const { ids: [slot], slots: [row], look } = atShelf(ctx, 2);
    return {
      begin() {
        letGo(ctx);
        Object.assign(row, { product: TINS, count: 8, pulled: 0 });
        look();
      },
      beats: [[0.5, () => ctx.do({ type: 'slot.take', slot })], [1.7, () => ctx.do({ type: 'slot.putBack', slot })]],
      lasts: 3.2,
    };
  },

  face(ctx) {
    const { ids, slots, look } = atShelf(ctx, 2, 0.05);
    const product = slots.map((slot) => slot.product ?? TINS);
    return {
      begin() {
        letGo(ctx);
        slots.forEach((slot, i) => Object.assign(slot, { product: product[i], count: 6, pulled: 5 }));
        look();
      },
      beats: [
        ...every(2, 0.5, 0.12, (i) => ctx.do({ type: 'slot.face', slot: ids[i] as string })),
        ...every(3, 1.9, 0.3, (i) => {
          const front = ctx.sim.derived.slots.get(ids[0])?.front;
          if (!front) return;
          const heading = headingOfTurn(front.rot);
          const target = { x: front.x + Math.sin(heading) * TAG.before, y: front.y - TAG.below, z: front.z + Math.cos(heading) * TAG.before, heading };
          ctx.view.hands?.play('price', { target, size: TAG, way: i === 2 ? -1 : 1 });
        }),
      ],
      lasts: 4,
    };
  },

  open: (ctx) => ({
    begin() {
      letGo(ctx);
      supply(ctx);
      holding(ctx, 12, false);
      stand(ctx, 4.2, -1.7, { x: 4.2, y: 0.6, z: -3.4 });
    },
    beats: [
      [1.2, () => ctx.do({ type: 'carton.open' })],
      [2.6, () => holding(ctx, 0, true)],
      [2.8, () => ctx.do({ type: 'carton.flatten' })],
      [4.6, () => ctx.do({ type: 'cards.drop' })],
    ],
    lasts: 5.8,
  }),

  scan(ctx) {
    const { spot, look, piece } = atCounter(ctx, 'scanner');
    const three: ProductId[] = [TINS, 'dunkerby_butter_biscuits', 'fennimore_breakfast_tea'];
    const belt = (i: number): Place => {
      const { x, y, z } = spot('scanner');
      const [sin, cos] = [Math.sin(headingOfTurn(piece.rot)), Math.cos(headingOfTurn(piece.rot))];
      const far = 0.27 + 0.15 * i;
      return { x: x - cos * far, y: y - 0.009, z: z + sin * far };
    };
    return {
      begin() {
        letGo(ctx);
        look();
        clear();
        three.forEach((product, i) => {
          const unit = ctx.view.goods?.unit(product);
          const { x, y, z } = belt(i);
          unit?.moveTo(new Matrix4().setPosition(x, y, z));
          if (unit) units.push(unit);
        });
      },
      beats: every(3, 0.6, 0.5, (i) => {
        const bag = spot('bag');
        const product = three[i] as ProductId;
        const { d } = packages.get(products.get(product).package);
        ctx.view.hands?.play('scan', { target: belt(i), over: spot('scanner'), to: { ...bag, x: bag.x + (i - 1) * (d + 0.03) }, product, thing: units[i] });
      }),
      lasts: 3.2,
    };
  },

  keys(ctx) {
    const { spot, look } = atCounter(ctx, 'key_2');
    return { begin: () => (letGo(ctx), look()), beats: every(7, 0.5, 0.17, (i) => ctx.view.hands?.play('press', { target: spot(`key_${((i * 5) % 6) + 1}`) })), lasts: 3 };
  },

  money(ctx) {
    const { spot, look, piece } = atCounter(ctx, 'cash_100');
    const customer = { ...standAt(piece, 'customer'), y: 1.08 };
    const pieces = [100, 20, 5, 500];
    return {
      begin: () => (letGo(ctx), look()),
      beats: [
        ...every(4, 0.6, 0.34, (i) => ctx.view.hands?.play(i < 3 ? 'coin' : 'note', { target: spot(`cash_${pieces[i]}`) })),
        [2.4, () => ctx.view.hands?.play('give', { to: customer })],
      ],
      lasts: 4,
    };
  },

  card(ctx) {
    const { spot, look, piece } = atCounter(ctx, 'card');
    const lever = () => ctx.view.furniture.get(piece.id);
    return {
      begin: () => (letGo(ctx), look()),
      beats: [
        [0.5, () => ctx.view.hands?.play('card', { target: spot('tray'), to: spot('card') })],
        [1.2, () => ctx.view.hands?.play('pull', { target: () => spot('lever'), moves: (share) => lever()?.move('lever', 0.2 * share) })],
        [2.4, () => ctx.view.hands?.play('tear', { target: spot('slip') })],
      ],
      lasts: 3.8,
    };
  },

  /** At the real things, by the commands of the game: radio, a lamp, the sign in the shop door. */
  house(ctx) {
    const { look } = atCounter(ctx, 'radio');
    return {
      begin() {
        supply(ctx);
        look();
      },
      beats: [
        [0.5, () => ctx.do({ type: 'radio.switch', on: !ctx.sim.state.radio.on })],
        ...every(4, 1.5, 0.16, (i) => ctx.do({ type: 'radio.turn', volume: 0.3 + 0.1 * i })),
        [3.2, () => {
          const { x, z } = pieceOf(ctx, 'pendant_lamp');
          stand(ctx, x, z + 0.9, { x, y: 2.3, z });
        }],
        [3.6, () => {
          const { id, on } = pieceOf(ctx, 'pendant_lamp');
          ctx.do({ type: 'furniture.switch', piece: id, on: !on });
        }],
        [4.9, () => stand(ctx, 6.5, -0.6, { x: 6.5, y: 1.66, z: 0.2 })],
        [5.4, () => ctx.do({ type: 'shop.open' })],
        [6.6, () => ctx.do({ type: 'shop.close' })],
      ],
      lasts: 8,
    };
  },

  looks: (ctx) => ({
    begin: () => (letGo(ctx), stand(ctx, 4.2, -1.7, { x: 4.2, y: 1.4, z: -5.7 })),
    beats: [
      [0.5, () => ctx.view.hands?.play('wave')],
      [2.6, () => ctx.view.hands?.play('point', { target: { x: 4.5, y: 1.3, z: -5.7 } })],
      [4.2, () => ctx.view.hands?.play('lift')],
      [5.2, () => ctx.view.hands?.play('lower')],
    ],
    lasts: 6.6,
  }),
};

/* ------------------------------------------------------------------ the page */

function clear(): void {
  for (const unit of units) unit.remove();
  units.length = 0;
}

function begin(ctx: Ctx): void {
  [passed, next] = [0, 0];
  speed = isSlowed === 'always' || (isSlowed === 'in turns' && !ctx.test && rounds % 2 === 1) ? SLOW : 1;
  scene?.begin();
}

function show(ctx: Ctx, wanted: SceneName): void {
  [name, rounds] = [wanted, 0];
  clear();
  supply(ctx);
  scene = makers[name](ctx);
  begin(ctx);
}

/** The whole page goes slower, not only the hands. */
const slowed = (module: Module): Module => ({ ...module, frame: (ctx, dt, alpha) => module.frame?.(ctx, dt * speed, alpha) });

function listen(ctx: Ctx): void {
  const { settings } = ctx;
  addEventListener('keydown', ({ key }) => {
    const wanted = NAMES[KEYS.indexOf(key)];
    if (wanted) show(ctx, wanted);
    if (key === 's') isSlowed = isSlowed === 'in turns' ? 'no' : isSlowed === 'no' ? 'always' : 'in turns';
    if (key === 't') settings.set('skin', ({ light: 'medium', medium: 'dark', dark: 'light' } as const)[settings.get('skin')]);
    if (key === 'b') settings.set('build', settings.get('build') === 'slim' ? 'broad' : 'slim');
    const wider = { ArrowUp: 5, ArrowDown: -5 }[key];
    if (wider) settings.set('fieldOfView', Math.min(90, Math.max(50, settings.get('fieldOfView') + wider)));
    const hours = { ArrowRight: 0.5, ArrowLeft: -0.5 }[key];
    if (hours) ctx.do({ type: 'clock.set', time: ctx.sim.state.clock.time + hours * HOUR });
  });
}

export const stage: Stage = {
  preset: 'slice',
  modules: [
    {
      id: 'hands_stage',
      init(ctx) {
        const { test } = ctx;
        if (test) {
          test.hands = {
            show(wanted) {
              show(ctx, wanted);
              return test.settled();
            },
          };
        }
        listen(ctx);
      },
      frame(ctx, dt) {
        // Not before everybody is set up.
        if (!scene) {
          const wanted = new URLSearchParams(location.search).get('show');
          show(ctx, NAMES.find((one) => one === wanted) ?? 'pour');
        }
        if (!scene) return;
        passed += dt * speed;
        for (let beat = scene.beats[next]; beat && passed >= beat[0]; beat = scene.beats[++next]) beat[1]();
        if (passed < scene.lasts) return;
        rounds++;
        begin(ctx);
      },
    },
    ...[createFirstPerson(noDevices), view, hands, goods].map(slowed),
    picture,
  ],
};
