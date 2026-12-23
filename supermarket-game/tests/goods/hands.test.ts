/** The hands of the first person and the goods on the screen: who moves a carton when, and that it is never moved twice. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Ctx, Module } from '../../src/app';
import { maps } from '../../src/audio/maps';
import { createPlayer } from '../../src/audio/player';
import type { AnyRule, Hit } from '../../src/audio/rules';
import { isThrown } from '../../src/game/player';
import { PUT } from '../../src/render/goods/pace';
import { createPose, type Pose } from '../../src/render/goods/pose';
import { insideOf } from '../../src/sim/state/shop';
import { middleOf } from '../../src/sim/systems/cartons';
import { startLab } from '../game/lab';
import { openGoods, type GoodsShop } from './workshop';

const FRAME = 1 / 60;

/** Real hands, real goods, and what is heard, picture by picture. */
async function play() {
  let shop: GoodsShop | null = null;
  const ears = createPlayer(1);
  const heard: { hit: Hit; at: number }[] = [];
  const goods: Module = {
    id: 'goods',
    init(ctx) {
      shop = openGoods(ctx.sim);
    },
    event(ctx: Ctx, event) {
      const now = shop?.now ?? 0;
      shop?.goods.tell(ctx.sim, event, now, isThrown(ctx));
      const hits = maps.flatMap((map) => (map.events?.[event.type] as AnyRule | undefined)?.(event, ctx, ears) ?? []);
      heard.push(...hits.map((hit) => ({ hit, at: now + (hit.delay ?? 0) })));
    },
    frame(ctx, dt) {
      const { held } = ctx.player.carry;
      const turn = held && new Quaternion().setFromEuler(new Euler(held.pitch, held.heading, held.roll, 'YXZ'));
      shop?.offer.hold(held && turn ? new Matrix4().compose(new Vector3(held.x, held.y, held.z), turn, new Vector3(1, 1, 1)) : null);
      shop?.show(dt);
    },
  };
  const lab = await startLab('slice', [goods]);
  const carton = Object.values(lab.state.shop.cartons).find(({ product, at }) => product === 'vob_garden_peas' && at.where === 'floor')!;
  Object.assign(carton, { count: 40, batches: [] });
  const middle = middleOf(lab.state.shop, carton)!;
  lab.place(middle.x + 0.9, middle.z, middle);
  /** The middle of its underside, as it is drawn: between the two units in opposite corners of the lowest layer. */
  const drawn = (): Pose => {
    const { places, columns, rows } = insideOf(carton);
    const [one, other] = [createPose(), createPose()];
    const last = places.length - 1;
    shop!.goods.cartons.placeOf(carton.id, last, one);
    shop!.goods.cartons.placeOf(carton.id, last - columns * rows + 1, other);
    return { ...one, x: (one.x + other.x) / 2, y: (one.y + other.y) / 2 - (places[last]?.y ?? 0), z: (one.z + other.z) / 2 };
  };
  const path = (seconds: number) => {
    const way: Pose[] = [];
    lab.run(seconds, () => void way.push(drawn()));
    return way;
  };
  return { lab, carton, drawn, path, heard, shop: shop as unknown as GoodsShop };
}

const apart = (a: Pose, b: Pose) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('a carton', () => {
  it('comes into the hands as they say, and nowhere else', async () => {
    const { lab, drawn } = await play();
    lab.down('MouseLeft');
    for (let i = 0; i < 24; i++) {
      lab.frame();
      const { held } = lab.player.carry;
      const { x, y, z } = drawn();
      expect(Math.hypot(x - held!.x, z - held!.z)).toBeLessThan(0.03);
      expect(Math.abs(y - held!.y)).toBeLessThan(0.03);
    }
    lab.up('MouseLeft');
  });

  it('that is thrown stands when it touches the ground, and is heard in that moment', async () => {
    const { lab, carton, path, heard, shop } = await play();
    lab.tap('MouseLeft');
    lab.run(0.4);
    lab.place(4, -1, { x: 4, y: 1.5, z: -5 });
    lab.down('KeyQ');
    lab.run(1);
    lab.up('KeyQ');
    heard.length = 0;
    let landed = -1;
    const way: Pose[] = [];
    for (let i = 0; i < 60; i++) {
      way.push(path(FRAME)[0]!);
      if (landed < 0 && carton.at.where === 'floor') landed = i;
    }
    expect(landed).toBeGreaterThan(10);
    // It flies in one arc, and from the picture in which it lands it does not move any more.
    for (const pose of way.slice(landed)) expect(apart(pose, way.at(-1)!)).toBeLessThan(1e-6);
    expect(way.at(-1)!.y).toBeCloseTo(0, 3);
    for (let i = 1; i < landed; i++) expect(apart(way[i]!, way[i - 1]!)).toBeLessThan(0.16);
    const thud = heard.find(({ hit }) => hit.sound === 'carton_put');
    expect(thud!.hit.delay).toBe(0);
    expect(shop.now - thud!.at).toBeCloseTo((60 - landed) * FRAME, 1);
  });

  it('that is put down goes there by itself, and is heard when it stands', async () => {
    const { lab, path, heard } = await play();
    lab.tap('MouseLeft');
    lab.run(0.4);
    lab.place(4, -1.6, { x: 4, y: 0, z: -3 });
    heard.length = 0;
    lab.down('MouseRight');
    const way = path(0.4);
    lab.up('MouseRight');
    const still = way.findIndex((pose) => apart(pose, way.at(-1)!) < 0.002);
    expect(Math.abs(still * FRAME - PUT)).toBeLessThanOrEqual(2 * FRAME);
    expect(apart(way[0]!, way.at(-1)!)).toBeGreaterThan(0.2);
    expect(heard.find(({ hit }) => hit.sound === 'carton_put')!.hit.delay).toBe(PUT);
  });
});
