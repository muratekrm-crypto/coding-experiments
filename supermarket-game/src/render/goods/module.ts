/**
 * Offers `ctx.view.goods` and draws everything that is for sale: in slots, cartons and hands, with its price tags. What is
 * where says the state; events say from where, and in which order.
 */
import type { Ctx, Module } from '../../app';
import { isThrown } from '../../game/player';
import { loadPack } from '../pack';
import { createShapes, type SolidsMeta } from '../solids/shapes';
import { createCloseups, type Closeups } from './closeup';
import { countState, type Counts } from './counts';
import { LIMITS, type Crowd, type Limits } from './crowd';
import { createGoods, type AllGoods } from './goods';
import { createLabels, type Labels } from './labels';
import { createLayers } from './layers';
import { loadLetters } from './letters';
import { platePack } from './plates';
import { createShades, type Shades } from './shades';
import { standIns } from './standins';
import { PRINT, tagPrinter } from './tagprint';
import { trayPack } from './tray';

/** For scripts: `__sc.goods`. */
export interface GoodsTest {
  /** Units by the kind of place they are in, as the state has them and as they are drawn. */
  counts(): { state: Counts; picture: Counts };
  /** Packages nobody has modelled, and products nobody has drawn a label for, as far as they have been shown. */
  missing(): { shapes: string[]; labels: string[] };
  /** May be changed to compare the versions. */
  readonly limits: Limits;
  readonly stats: Crowd['stats'];
  /** Milliseconds of script the goods took in the last picture: following the state, and choosing what can be seen. */
  readonly script: number;
}

declare module '../../test/api' {
  interface TestApi {
    goods: GoodsTest;
  }
}

/** After more ticks than this without a picture nobody has seen what happened, and everything simply is where it is. */
const JUMP = 10;

let all: AllGoods | null = null;
let shades: Shades | null = null;
/** Seconds that pictures have shown; it stands still while the game does. */
let now = 0;
let ticks = 0;
let script = 0;

export const goods: Module = {
  id: 'goods',
  needsView: true,

  async init(ctx) {
    const { view, settings, log } = ctx;
    const { renderer, world } = view;
    const [pack, labels] = await Promise.all([
      loadPack<SolidsMeta>('packs/goods.wasm'), createLabels({ renderer, onError: (error) => log.error('goods', error) }), loadLetters(),
    ]);
    const { missing, pack: others } = standIns(pack);
    const [shapes, plates] = [createShapes(), createShapes()];
    for (const one of [pack, others, trayPack()]) shapes.add(one);
    plates.add(platePack());
    const layers = createLayers({ renderer, name: 'tags', ...PRINT, room: 64, onLost: () => all?.tags.restore() });
    const closeups = createCloseups({ renderer, hasOwnLabel: labels.isDrawn, onError: (error) => log.error('goods', error) });
    shades = createShades(world);
    all = createGoods({ ...view, shapes, plates, labels, closeups, layers, printer: tagPrinter, shades, touch: view.touch });
    view.goods = all.offer;
    settings.watch('lessMotion', (isOn) => all?.setCalm(isOn));
    addTestFunctions(ctx, all, labels, closeups, missing);
    // The first picture of the shop already shows it as it is.
    all.follow(ctx.sim, now);
    await labels.settled();
  },

  reset() {
    all?.reset();
  },

  event(ctx, event) {
    all?.tell(ctx.sim, event, now, isThrown(ctx));
  },

  tick() {
    ticks++;
  },

  frame({ sim }, dt) {
    if (!all) return;
    const began = performance.now();
    now += dt;
    if (ticks > JUMP) all.settle();
    ticks = 0;
    all.follow(sim, now);
    script = performance.now() - began;
  },
};

function addTestFunctions({ test }: Ctx, shown: AllGoods, labels: Labels, closeups: Closeups, shapes: readonly string[]): void {
  if (!test) return;
  test.goods = {
    counts: () => ({ state: countState(test.state()), picture: shown.counts }),
    missing: () => ({ shapes: [...shapes], labels: [...labels.missing] }),
    limits: LIMITS,
    get stats() {
      return shown.crowd.stats;
    },
    get script() {
      return Math.round((script + shown.crowd.stats.script) * 1000) / 1000;
    },
  };
  // Pictures wait for the labels too.
  const before = test.settled;
  test.settled = async () => {
    // What has just come into the shop asks for its label in the next picture.
    await test.advance(0);
    await labels.settled();
    await closeups.settled();
    // The first picture of a new shop waits for them, and is a dear one with all of its shadows: whoever counts wants the next.
    await test.advance(0);
    await before();
  };
}
