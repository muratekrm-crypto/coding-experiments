/**
 * Goods for review: `?stage=goods`. Keys: 1 a full shelf, 2 every package, 3 an aisle, 4 cartons in every state, 5 the
 * whole house stocked, 6 the shelf as customers leave it, 7 those with labels of their own in rows; V the light versions of all shapes and back. With the slot in the middle: G sweeps it onto a tray,
 * P pours that back, T takes one, F faces up, X throws all away. Arrows change the hour, the mouse turns, the wheel comes
 * closer. `&show=aisle` begins with that part. Scripts: `await __sc.show('shelf')`, which waits for the labels.
 */
import { Matrix4 } from 'three';
import type { Ctx, Stage } from '../app';
import { slotPacking } from '../data/fitting';
import { packages, products } from '../data/index';
import type { FurnitureKind, ProductId, ShopStart, StartPiece } from '../data/types';
import type { Tripod } from '../render/camera';
import { goods } from '../render/goods/module';
import { LIMITS } from '../render/goods/crowd';
import type { Unit } from '../render/goods/types';
import { picture, view } from '../render/view';
import { HOUR } from '../shared/calendar';
import type { Command, CommandType, CommandOf } from '../sim/types';
import { presets } from '../test/presets';

const PARTS = ['shelf', 'packages', 'aisle', 'cartons', 'house', 'used', 'drawn'] as const;
type Part = (typeof PARTS)[number];

declare module '../test/api' {
  interface TestApi {
    /** Shows one part of the review page for goods. */
    show(part: Part): Promise<void>;
  }
}

interface Exhibit {
  camera: Required<Pick<Tripod, 'pos' | 'look'>> & { fov: number };
  dispose?(): void;
}

const rooms: ShopStart['rooms'] = {
  shop: { use: 'sales', floor: 'old_boards', wall: 'paint_oat' },
  back: { use: 'storage', floor: 'old_boards', wall: 'paint_paper' },
};

/** What goes on the boards, from the upper one down. Neighbours with other colours, as somebody with taste would do it. */
const PLAN: ProductId[] = [
  'fennimore_breakfast_tea', 'bramble_end_plum_jam', 'kettleby_butter_biscuits', 'millrace_sugar', 'osk_garden_peas', 'osk_chopped_tomatoes',
  'tidewell_sardines_in_oil', 'tidewell_mackerel_in_tomato', 'perlman_milk_chocolate', 'perlman_nut_bar',
  'osk_sweetcorn', 'osk_butter_beans', 'perlman_dark_chocolate', 'perlman_wafer_bar', 'tidewell_tuna_chunks', 'perlman_caramel_chews',
  'nonna_pia_spaghetti', 'olio_vesta_olive_oil', 'bramble_end_honey', 'ladle_and_co_tomato_soup', 'nonna_pia_tomato_sauce', 'crackle_and_daughters_salted_crisps',
];
const planned = [...PLAN.filter((id) => products.has(id)), ...products.all.map(({ id }) => id).filter((id) => !PLAN.includes(id))];
/** Everything that has a label of its own stands at the head of the plan. */
const DRAWN = 16;

/** Every slot full to the back. */
function stocked(kind: FurnitureKind, levels: number, first: number): Record<string, [ProductId, number]> {
  const full: Record<string, [ProductId, number]> = {};
  let next = first;
  for (let level = 0; level < levels; level++) {
    for (const index of [0, 1]) {
      let product = planned[next % planned.length] as ProductId;
      while (slotPacking(kind, level, product).capacity === 0) product = planned[++next % planned.length] as ProductId;
      full[`${level}:${index}`] = [product, slotPacking(kind, level, product).capacity];
    }
    next++;
  }
  return full;
}

const painted = (kind: FurnitureKind, x: number, z: number, rot: 0 | 1 | 2 | 3, levels: number, first: number): StartPiece => ({
  kind, x, z, rot, colours: ['mint', 'oak'], goods: stocked(kind, levels, first),
});
const lamps: StartPiece[] = [[1.75, -2.25], [4.75, -2.25], [1.75, -4.5], [4.75, -4.5]].map(([x, z]) => ({ kind: 'pendant_lamp', x: x as number, z: z as number }));

const shopOf = (furniture: StartPiece[], cartons: ShopStart['cartons'] = []): ShopStart => ({ rooms, front: 'as_found', furniture: [...furniture, ...lamps], cartons });

function newShop(ctx: Ctx, shop: ShopStart): void {
  ctx.newGame({ seed: 1, day: 2, shop });
}

const makers: Record<Part, (ctx: Ctx) => Exhibit> = {
  shelf(ctx) {
    newShop(ctx, shopOf([painted('wall_shelf', 3, -5.75, 0, 5, 0), painted('wall_shelf', 4, -5.75, 0, 5, 5), painted('wall_shelf', 2, -5.75, 0, 5, 9), painted('wall_shelf', 5, -5.75, 0, 5, 2)]));
    return { camera: { pos: [3.62, 1.58, -3.5], look: [3.5, 1.13, -5.55], fov: 50 } };
  },

  drawn(ctx) {
    // One board for every product, up to eight in a row.
    const shelves = [2, 3, 4, 5].map((x, i) => {
      const goodsOf: Record<string, [ProductId, number]> = {};
      for (let level = 0; level < 5; level++) {
        for (const index of [0, 1]) {
          const id = planned[(i * 5 + level) % DRAWN] as ProductId;
          const { capacity } = slotPacking('wall_shelf', level, id);
          if (capacity > 0) goodsOf[`${level}:${index}`] = [id, capacity];
        }
      }
      return { kind: 'wall_shelf', x, z: -5.75, rot: 0, colours: ['mint', 'oak'], goods: goodsOf } satisfies StartPiece;
    });
    newShop(ctx, shopOf(shelves));
    return { camera: { pos: [3.5, 1.45, -2.9], look: [3.5, 1.1, -5.55], fov: 50 } };
  },

  used(ctx) {
    const exhibit = makers.shelf(ctx);
    // Everybody takes from the front, and some rows are nearly gone.
    Object.values(ctx.sim.state.shop.furniture).flatMap(({ slots }) => slots.flat()).forEach((slot, i) => {
      const left = [1, 0.85, 0.5, 0.95, 0.12, 0.7, 0.3, 1, 0][i % 9] as number;
      const [full, taken] = [slot.count, (i * 7) % 5];
      slot.count = Math.round((full - taken) * left);
      slot.pulled = slot.count === 0 ? 0 : taken;
    });
    return exhibit;
  },

  packages(ctx) {
    newShop(ctx, shopOf([]));
    const units: Unit[] = [];
    const spot = new Matrix4();
    const all = packages.all;
    all.forEach(({ id }, i) => {
      const product = products.all.find((one) => one.package === id);
      if (!product || !ctx.view.goods) return;
      const unit = ctx.view.goods.unit(product.id);
      unit.moveTo(spot.makeRotationY((i % 3) * 0.35 - 0.2).setPosition(2.2 + (i % 9) * 0.2, 1.62 - Math.floor(i / 9) * 0.36, -4.2));
      units.push(unit);
    });
    return { camera: { pos: [3, 1.4, -2.75], look: [3, 1.36, -4.2], fov: 50 }, dispose: () => units.forEach((unit) => unit.remove()) };
  },

  aisle(ctx) {
    const wall = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].map((x, i) => painted('wall_shelf', x, -5.75, 0, 5, i * 3));
    const low = [1, 2, 3, 4, 5].map((x, i) => painted('low_aisle_shelf', x, -3.9, 0, 6, i * 5 + 1));
    newShop(ctx, shopOf([...wall, ...low]));
    return { camera: { pos: [7, 1.6, -4.85], look: [1.4, 1.02, -4.95], fov: 58 } };
  },

  cartons(ctx) {
    const [tins, tea, jam, sugar] = ['osk_garden_peas', 'fennimore_breakfast_tea', 'bramble_end_plum_jam', 'millrace_sugar'] as [ProductId, ProductId, ProductId, ProductId];
    newShop(ctx, shopOf([{ kind: 'storage_rack', x: 5.5, z: -5.75, rot: 0 }, { kind: 'cardboard_cage', x: 6.75, z: -5.7, rot: 0 }], [
      { product: tins, x: 3, z: -4.3, heading: 0.15 },
      { product: tins, x: 3.02, z: -4.32, y: 0.282, heading: 0.3 },
      { product: jam, x: 2.35, z: -4.1, heading: -0.35, open: true },
      { product: tea, x: 3.75, z: -4.15, heading: 0.12, open: true, count: 7 },
      { product: sugar, x: 2.95, z: -3.55, heading: -0.12, count: 0, open: true },
      { product: tea, rack: 0, level: 0, index: 0 }, { product: tins, rack: 0, level: 1, index: 0, open: true, count: 9 }, { product: jam, rack: 0, level: 1, index: 1 },
      { product: sugar, rack: 0, level: 2, index: 0 },
    ]));
    const { shop } = ctx.sim.state;
    const cage = Object.values(shop.furniture).find(({ kind }) => kind === 'cardboard_cage');
    if (cage) shop.cages[cage.id] = 14;
    return { camera: { pos: [4.15, 1.62, -2.05], look: [3.75, 0.55, -4.9], fov: 55 } };
  },

  house(ctx) {
    const { game, play } = presets.full_shop;
    ctx.newGame({ seed: 1, ...game }, play);
    return { camera: { pos: [21.5, 2.4, 0.4], look: [6, 0.6, -13], fov: 75 } };
  },
};

const usual = LIMITS.near;
let shown: Exhibit | null = null;
/** What the mouse has done to the camera: turned to the side and up, and share of the distance. */
const turned = { side: 0, up: 0, near: 1 };

function show(ctx: Ctx, part: Part): void {
  shown?.dispose?.();
  shown = makers[part](ctx);
  Object.assign(turned, { side: 0, up: 0, near: 1 });
  ctx.view.touch();
  place(ctx, shown);
}

/** The camera of the exhibit, turned around what it looks at. */
function place(ctx: Ctx, { camera: { pos, look, fov } }: Exhibit): void {
  const [x, y, z] = [pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]];
  const far = Math.hypot(x, y, z) * turned.near;
  const side = Math.atan2(x, z) + turned.side;
  const up = Math.min(1.5, Math.max(-0.2, Math.asin(y / Math.hypot(x, y, z)) + turned.up));
  const flat = Math.cos(up) * far;
  ctx.view.camera.tripod = { pos: [look[0] + Math.sin(side) * flat, look[1] + Math.sin(up) * far, look[2] + Math.cos(side) * flat], look, fov };
}

/** What the hands will do later, for the slot next to the middle of the picture. */
function act(ctx: Ctx, key: string): void {
  const { eye } = ctx.view;
  const { state, derived } = ctx.sim;
  const [first] = [...derived.slots.values()]
    .map(({ id, piece, level, index, front }) => {
      const point = eye.position.clone().set(front.x, front.y + 0.08, front.z).project(eye);
      return { id, front, slot: state.shop.furniture[piece]?.slots[level]?.[index], far: point.z < 1 ? Math.hypot(point.x, point.y) : Infinity };
    })
    .toSorted((a, b) => a.far - b.far);
  if (!first?.slot) return;
  const { id: slot, front } = first;
  const run = <K extends CommandType>(command: CommandOf<K>) => ctx.do(command);
  run({ type: 'player.pose', x: front.x, z: front.z + 0.6, heading: Math.PI, pitch: 0, crouched: false });
  const commands: Record<string, Command> = {
    p: { type: 'slot.pour', slot }, g: { type: 'slot.sweep', slot }, t: { type: 'slot.take', slot }, f: { type: 'slot.face', slot }, x: { type: 'goods.discard', slot },
  };
  const command = commands[key];
  if (command) ctx.do(command);
}

function listen(ctx: Ctx): void {
  addEventListener('keydown', ({ key }) => {
    const part = PARTS[Number(key) - 1];
    if (part) show(ctx, part);
    const hours = { ArrowRight: 0.5, ArrowLeft: -0.5 }[key];
    if (hours) ctx.do({ type: 'clock.set', time: ctx.sim.state.clock.time + hours * HOUR });
    if (key === 'v') LIMITS.near = LIMITS.near === 0 ? usual : 0;
    act(ctx, key);
  });
  addEventListener('pointermove', ({ buttons, movementX, movementY }) => {
    if (buttons === 0) return;
    turned.side -= movementX * 0.005;
    turned.up += movementY * 0.005;
    if (shown) place(ctx, shown);
  });
  addEventListener('wheel', ({ deltaY }) => {
    turned.near = Math.min(3, Math.max(0.15, turned.near * Math.exp(deltaY * 0.001)));
    if (shown) place(ctx, shown);
  }, { passive: true });
}

export const stage: Stage = {
  preset: 'slice',
  modules: [
    view,
    goods,
    {
      id: 'goods_stage',
      init(ctx) {
        const { test } = ctx;
        if (test) {
          test.show = (part) => {
            show(ctx, part);
            return test.settled();
          };
        }
        listen(ctx);
        const wanted = new URLSearchParams(location.search).get('show');
        const part = PARTS.find((one) => one === wanted) ?? 'shelf';
        // Not before everybody is set up.
        queueMicrotask(() => show(ctx, part));
      },
    },
    picture,
  ],
};
