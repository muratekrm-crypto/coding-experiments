/**
 * Five thousand clicks by somebody who cannot make up their mind: any button, anywhere, in the middle of anything, two at
 * once. Nothing may be lost or doubled by it, and the picture has to show what the state has.
 */
import { expect, it } from 'vitest';
import type { Module } from '../../src/app';
import { countState, type Counts } from '../../src/render/goods/counts';
import { chance, createRng, int, pick, range } from '../../src/shared/rng';
import { audit } from '../../src/test/audit';
import { openGoods, type GoodsShop } from '../goods/workshop';
import { startLab } from '../game/lab';
import { describeOnce, SIM } from '../lib/once.mjs';
import { createStocking } from '../../src/game/stock/module';
import { before, lookInto } from './shelf';

const CLICKS = 5000;
const BUTTONS = ['MouseLeft', 'MouseLeft', 'MouseLeft', 'MouseRight', 'MouseRight', 'KeyE', 'KeyQ'];

describeOnce('random clicks', [...SIM, 'src/game', 'src/render/goods', 'src/render/solids', 'src/app.ts', 'tests/stock', 'tests/game', 'tests/goods/workshop.ts'], () => {
  it('lose nothing and double nothing, in the state and in the picture', { timeout: 240_000 }, async () => {
    let shown: GoodsShop | null = null;
    const picture: Module = {
      id: 'goods',
      reset: ({ sim }) => void (shown = openGoods(sim)),
      event: ({ sim }, event) => shown?.goods.tell(sim, event, shown.now),
      frame: (_, dt) => shown?.show(dt),
    };
    const lab = await startLab('slice', [createStocking(), picture]);
    const rng = createRng(7);
    const places = [...lab.app.ctx.sim.derived.slots.keys()];
    const down = new Set<string>();
    let here = pick(rng, places);
    // Cartons on the floor of the shop, with so few in each that they are soon empty.
    const { cartons } = lab.state.shop;
    const { ever } = lab.state.stats;
    Object.values(cartons).filter(({ open }) => !open).forEach((carton, i) => {
      const some = 2 + (i % 4);
      (ever[carton.product] as { arrived: number }).arrived -= carton.count - some;
      Object.assign(carton, { count: some, batches: [], at: { where: 'floor', x: 3.5 + (i % 3) * 0.8, y: 0, z: -4.6 + Math.floor(i / 3) * 0.9, heading: 0 } });
    });
    expect(audit(lab.app.ctx.sim)).toEqual([]);
    for (let click = 0; click < CLICKS; click++) {
      // From time to time somewhere else, or to a carton; else to the next place, a tag, or the floor.
      const lying = Object.values(lab.state.shop.cartons).flatMap(({ at }) => (at.where === 'floor' && at.y < 0.6 ? [at] : []));
      if (click % 24 === 12 && lying.length > 0) {
        const { x, y, z } = pick(rng, lying);
        lab.place(x, z + 0.8, { x, y: y + 0.1, z });
      } else if (click % 12 === 0) before(lab, (here = pick(rng, places)), range(rng, 0.7, 1.2));
      else if (chance(rng, 0.6)) {
        const place = lab.app.ctx.sim.derived.slots.get(here);
        lookInto(lab, pick(rng, [here, place?.left ?? here, place?.right ?? here, here.replace(/:\d:/, `:${int(rng, 0, 2)}:`)].filter((id) => places.includes(id))), range(rng, -0.2, 0.2));
      } else if (chance(rng, 0.5)) {
        const { x, z, heading } = lab.player.pose;
        lab.lookAt(x + Math.sin(heading) * 1.1, chance(rng, 0.6) ? 0 : 0.3, z + Math.cos(heading) * 1.1);
      }
      const code = pick(rng, BUTTONS);
      if (chance(rng, 0.12)) lab.turn(int(rng, -4, 4));
      if (down.has(code)) {
        lab.up(code);
        down.delete(code);
      } else {
        lab.down(code);
        down.add(code);
      }
      // Most are clicks, some are held through the next ones.
      if (chance(rng, 0.7)) {
        lab.run(int(rng, 0, 9) / 60);
        for (const each of down) lab.up(each);
        down.clear();
      }
      lab.frame();
      if (click % 50 === 49) expect(audit(lab.app.ctx.sim), `after ${click + 1} clicks`).toEqual([]);
    }
    for (const each of down) lab.up(each);
    lab.run(3);
    expect(audit(lab.app.ctx.sim)).toEqual([]);
    expect(lab.app.ctx.log.errors()).toEqual([]);
    const { goods } = shown as unknown as GoodsShop;
    const seen = ({ shelf, cartons: boxes, carton, cards }: Counts) => ({ shelf, boxes, carton, cards });
    expect(seen(goods.counts)).toEqual(seen(countState(lab.state)));
    // It was not the same few things again and again.
    const did = new Set(lab.events.map(({ type }) => type));
    for (const type of ['slot.poured', 'slot.swept', 'slots.swapped', 'slot.faced', 'slot.reserved', 'price.changed', 'carton.taken', 'carton.put', 'carton.opened', 'carton.flattened']) expect(did, type).toContain(type);
  });
});
