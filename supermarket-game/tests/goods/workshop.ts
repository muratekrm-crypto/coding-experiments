/** All goods of a shop in Node: a real simulation and a real picture, with plain bars for packages and no graphics card. */
import { DataArrayTexture, PerspectiveCamera, Scene, type InstancedBufferGeometry, type Mesh, type Object3D } from 'three';
import { packages } from '../../src/data/index';
import { createFeet } from '../../src/render/feet';
import { createFurniture } from '../../src/render/furniture';
import type { Closeups } from '../../src/render/goods/closeup';
import { createGoods, type AllGoods } from '../../src/render/goods/goods';
import type { Labels, Print } from '../../src/render/goods/labels';
import { platePack } from '../../src/render/goods/plates';
import { createShades } from '../../src/render/goods/shades';
import { trayPack } from '../../src/render/goods/tray';
import type { Pose } from '../../src/render/goods/pose';
import type { Bunch } from '../../src/render/goods/crowd';
import type { PassHook } from '../../src/render/passes';
import type { View } from '../../src/render/view';
import type { DrawList } from '../../src/render/solids/drawlist';
import { createShapes } from '../../src/render/solids/shapes';
import { createSolids } from '../../src/render/solids/solids';
import type { Command, Sim, SimEvent } from '../../src/sim/types';
import { materialsFor, packOf, type Corner, type ThingSpec } from '../render/workshop';

const bar = (w: number, h: number, d: number): ThingSpec => ({ box: [[-w / 2, 0, -d / 2], [w / 2, h, d / 2]] });
const flap = (axis: Corner): NonNullable<ThingSpec['moving']>[string] => ({ kind: 'turn', pivot: [0, 0.32, 0], axis, limits: [0, 4.2], box: [[-0.1, 0, 0], [0.1, 0.01, 0.1]] });

/** It slides into the board, as in art/goods/carton.py. */
const frontPrint: NonNullable<ThingSpec['moving']>[string] = { kind: 'slide', pivot: [0, 0, 0], axis: [0, 0, -1], limits: [0, 0.003], box: [[-0.16, 0.06, 0.15], [0.16, 0.23, 0.151]] };

const THINGS: Record<string, ThingSpec> = {
  ...Object.fromEntries(packages.all.map(({ id, w, h, d }) => [id, bar(w, h, d)])),
  carton: { ...bar(0.42, 0.32, 0.3), moving: { print_front: frontPrint, flap_front: flap([1, 0, 0]), flap_back: flap([-1, 0, 0]), flap_left: flap([0, 0, 1]), flap_right: flap([0, 0, -1]) } },
  carton_flat: bar(0.72, 0.01, 0.62),
  bar_tray: bar(0.1552, 0.026, 0.398),
};
const PIECES: Record<string, ThingSpec> = {
  cardboard_cage: { ...bar(0.8, 1.6, 0.6), sockets: { cards: { at: [0, 0.2, -0.2] } } },
};

export interface GoodsShop {
  sim: Sim;
  goods: AllGoods;
  /** What others get to see of it. */
  offer: NonNullable<View['goods']>;
  eye: PerspectiveCamera;
  /** Seconds the pictures have shown. */
  readonly now: number;
  /** Gives a command, and the picture hears of it. */
  do(command: Command): SimEvent[];
  /** The picture hears what has happened in the simulation meanwhile. */
  hear(): SimEvent[];
  /** The next picture, so many seconds later. */
  show(dt?: number): void;
  /** Pictures until everything stands still. */
  rest(seconds?: number): void;
  /** What stands on the price tags and cards one sees, and where they are. */
  tags(): { text: string; x: number; y: number; z: number }[];
  /** Where the things of one list are, such as `cartons`, flat ones included. `mark`: 1 has the outline, far below zero covers it. */
  drawn(list: 'cartons' | 'tags'): { mark: number; layer: number; x: number; y: number; z: number }[];
  /** Things that are kept for the picture, to see whether any of them stay behind. */
  kept(): Record<string, number>;
}

export function openGoods(sim: Sim, { labels = plainLabels(), closeups }: { labels?: Labels; closeups?: Closeups } = {}): GoodsShop {
  const [world, casters] = [new Scene(), new Scene()];
  const passes = new Set<PassHook>();
  const marks = new Set<unknown>();
  const batch = { materials: materialsFor(), world, casters, passes, marks };
  const [shapes, plates, pieces] = [createShapes(), createShapes(), createShapes()];
  shapes.add(packOf('goods', THINGS));
  shapes.add(trayPack());
  plates.add(platePack());
  pieces.add(packOf('pieces', PIECES));
  const feet = createFeet(world);
  const solids = createSolids({ name: 'pieces', shapes: pieces, ...batch });
  const furniture = createFurniture(solids, feet, () => true);
  const eye = new PerspectiveCamera(58, 16 / 9, 0.05, 160);
  eye.position.set(3, 1.6, -2);
  eye.updateMatrixWorld();
  /** What is printed on each layer of the tags. */
  const printed: string[] = [];
  const print = (text: string) => text as unknown as OffscreenCanvas;
  const goods = createGoods({
    ...batch, shapes, plates, labels, ...(closeups && { closeups }), furniture, feet, eye, shades: createShades(world), touch: () => {},
    layers: { uniform: { value: new DataArrayTexture() }, put: (picture, layer) => void (printed[layer] = picture as unknown as string), dispose: () => {} },
    printer: { tag: (product, cents, face, shown = cents) => print(`${product} ${shown} ${face}`), card: (product) => print(`card ${product}`) },
  });
  let now = 0;
  sim.drain();

  const shop: GoodsShop = {
    sim, goods, eye, offer: goods.offer,
    get now() {
      return now;
    },
    hear() {
      const events = sim.drain();
      for (const event of events) goods.tell(sim, event, now);
      return events;
    },
    do(command) {
      const result = sim.do(command);
      if (!result.ok) throw new Error(`${JSON.stringify(command)} was refused: ${result.reason}`);
      return shop.hear();
    },
    show(dt = 1 / 30) {
      now += dt;
      furniture.follow(sim.state, sim.derived.layout, dt);
      goods.follow(sim, now);
      eye.updateMatrixWorld();
      for (const hook of passes) hook(eye, 'eye', 1);
    },
    rest(seconds = 3) {
      for (let t = 0; t < seconds; t += 1 / 30) shop.show();
    },
    tags: () => shop.drawn('tags').map(({ layer, x, y, z }) => ({ text: printed[layer] ?? '', x, y, z })),
    drawn(name) {
      const list = world.children.find((child) => child.name === `${name} solid`) as DrawList;
      const { _multiDrawCount: length, _indirectTexture: order } = list;
      const [rows, ids] = [list.rows().image.data as Float32Array, order.image.data as Uint32Array];
      return Array.from({ length }, (_, i) => {
        // As in src/render/solids/instances.ts: three rows of the matrix, four inks, then the outline, and last of all the layer.
        const row = rows.subarray((ids[i] as number) * 20);
        return { mark: row[16] as number, layer: row[19] as number, x: row[3] as number, y: row[7] as number, z: row[11] as number };
      });
    },
    kept() {
      const { bunches } = goods.crowd.stats;
      const things = world.children.reduce((sum, child) => sum + ownThings(child), 0);
      return { bunches, layers: printed.length, things };
    },
  };
  furniture.follow(sim.state, sim.derived.layout, 0);
  shop.show(0);
  return shop;
}

/** Things in a mesh that draws many of them. */
function ownThings(object: Object3D): number {
  const { geometry } = object as Mesh;
  return geometry && 'instanceCount' in geometry ? (geometry as InstancedBufferGeometry).instanceCount : 0;
}

/** Every product has a layer of its own from the start. */
export function plainLabels(more: Partial<Labels> = {}): Labels {
  const layers = new Map<string, number>();
  return {
    uniform: { value: new DataArrayTexture() }, bareCarton: 1, version: 0, missing: new Set(), isDrawn: () => true,
    layerOf(what: Print, product) {
      const key = `${what} ${product}`;
      layers.set(key, layers.get(key) ?? layers.size + 2);
      return layers.get(key) as number;
    },
    isSettled: true,
    settled: async () => {},
    dispose: () => {}, ...more,
  };
}

/** Where the units of a bunch are drawn. */
export function posesOf(bunch: Bunch | null | undefined): Pose[] {
  if (!bunch) return [];
  const { lists: { iPlace, iTurn }, count } = bunch.parts.all;
  return Array.from({ length: count }, (_, i) => {
    const [x, y, z] = iPlace.subarray(i * 4) as unknown as [number, number, number];
    const [qx, qy, qz, qw] = iTurn.subarray(i * 4) as unknown as [number, number, number, number];
    return { x, y, z, qx, qy, qz, qw };
  });
}
