/** The radio on its shelf. A click finds the next station, and after the last one it is off. */
import { BenchRadio } from '../onebolt/radio.ts';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';
import { boxOf } from '../../shop/things.ts';

export function radio(shop: Shop): Part {
  const node = shop.room.small.find('take:radio');
  node.updateWorldMatrix(true, false);
  const set = new BenchRadio(shop.stage, node.matrixWorld, shop.sound, shop.foley);
  shop.things.add({ name: 'radio', box: boxOf(node), use: () => {
    set.press();
    shop.note(`radio ${set.onAir?.name ?? 'off'}`);
    shop.done();
  } });
  return {
    step: (dt) => set.tick(dt),
    keep: () => set.station,
    stand: (kept) => set.tune(kept),
    wake: () => set.wake(),
    stop: () => set.stop(),
  };
}
