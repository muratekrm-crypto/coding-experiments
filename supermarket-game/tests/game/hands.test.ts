/** The shop run by hand: every verb the rules offer, with the presses of a real player. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { startLab, type Lab } from './lab';
import { furniture } from '../../src/data/index';
import { FLAT } from '../../src/render/goods/cards';
import { carriedBy, middleOf } from '../../src/sim/systems/cartons';
import { findSlot, frontOf, slotId } from '../../src/sim/state/shop';
import { priceOf } from '../../src/sim/state/prices';
import { headingOfTurn } from '../../src/shared/heading';

const pieceOf = (lab: Lab, kind: string, nth = 0) => {
  const piece = Object.values(lab.state.shop.furniture).filter((each) => each.kind === kind)[nth];
  if (!piece) throw new Error(`No ${kind}`);
  return piece;
};
const verbsOf = (lab: Lab) => lab.offers.map(({ verb }) => verb);
const slotOf = (lab: Lab, id: string) => findSlot(lab.state.shop, id)?.slot ?? { product: null, count: -1, pulled: 0, batches: [] };

/** Stands before a slot and looks at the goods in it. */
function before(lab: Lab, id: string, far = 1): void {
  const found = findSlot(lab.state.shop, id);
  if (!found) throw new Error(`No slot ${id}`);
  const front = frontOf(found.piece, found.level, found.index);
  const heading = headingOfTurn(front.rot);
  lab.place(front.x + Math.sin(heading) * far, front.z + Math.cos(heading) * far, { x: front.x, y: front.y + 0.12, z: front.z });
}

/** Takes the only open carton on the floor of the shop: 0.8 m before it. */
function takePeas(lab: Lab): number {
  const carton = Object.values(lab.state.shop.cartons).find(({ product, at }) => product === 'vob_garden_peas' && at.where === 'floor');
  const middle = carton && middleOf(lab.state.shop, carton);
  if (!carton || !middle) throw new Error('No peas');
  Object.assign(carton, { count: 40, batches: [] });
  lab.place(middle.x + 0.9, middle.z, middle);
  lab.tap('MouseLeft');
  return carton.id;
}

describe('cartons', () => {
  it('a press takes one in the same picture, and what it offers changes with it', async () => {
    const lab = await startLab();
    const carton = Object.values(lab.state.shop.cartons).find(({ at }) => at.where === 'floor');
    const middle = carton && middleOf(lab.state.shop, carton);
    if (!middle) throw new Error('No carton');
    lab.place(middle.x + 0.9, middle.z, middle);
    expect(verbsOf(lab)).toContain('Take');
    lab.down('MouseLeft');
    lab.frame();
    expect(carriedBy(lab.state, 0)?.id).toBe(carton?.id);
    expect(verbsOf(lab)).not.toContain('Take');
    expect(lab.player.carry.held).not.toBeNull();
  });

  it('is put down where one looks, and the hands are empty when it lands', async () => {
    const lab = await startLab();
    const id = takePeas(lab);
    lab.run(0.4);
    lab.place(4, -1.6, { x: 4, y: 0, z: -3 });
    expect(verbsOf(lab)).toContain('Put down');
    lab.tap('MouseRight');
    lab.run(0.4);
    const { at } = lab.state.shop.cartons[id] ?? { at: null };
    expect(at?.where).toBe('floor');
    if (at?.where === 'floor') expect(Math.hypot(at.x - 4, at.z + 3)).toBeLessThan(0.1);
    expect(lab.player.carry.held).toBeNull();
  });

  it('a tap on the key puts it down before the feet, a hold throws it further', async () => {
    const far = async (seconds: number) => {
      const lab = await startLab();
      const id = takePeas(lab);
      lab.run(0.4);
      lab.place(4, -1, { x: 4, y: 1.5, z: -5 });
      lab.tap('KeyQ', seconds);
      lab.run(0.8);
      const at = lab.state.shop.cartons[id]?.at;
      return at?.where === 'floor' ? -1 - at.z : null;
    };
    const [near, thrown] = [await far(0.08), await far(1.2)];
    expect(near).toBeGreaterThan(0.5);
    expect(near).toBeLessThan(1);
    expect(thrown).toBeGreaterThan(1.7);
    expect(thrown).toBeLessThan(2.3);
  });

  it('nothing is dropped or thrown when the page loses the keyboard', async () => {
    const lab = await startLab();
    const id = takePeas(lab);
    lab.run(0.4);
    lab.down('KeyQ');
    lab.run(0.6);
    lab.devices.input.letGo();
    lab.run(0.6);
    expect(lab.state.shop.cartons[id]?.at.where).toBe('hands');
  });

  it('goes into a rack', async () => {
    const lab = await startLab();
    const id = takePeas(lab);
    const rack = pieceOf(lab, 'storage_rack');
    const taken = new Set(Object.values(lab.state.shop.cartons).flatMap(({ at }) => (at.where === 'rack' ? [slotId(at.piece, at.level, at.index)] : [])));
    const place = [0, 1, 2, 3].flatMap((level) => [0, 1].map((index) => [level, index] as const)).find(([level, index]) => !taken.has(slotId(rack.id, level, index)));
    if (!place) throw new Error('The rack is full');
    const front = frontOf(rack, ...place);
    lab.place(front.x, front.z + 1.1, { x: front.x, y: front.y + 0.15, z: front.z - 0.1 });
    expect(verbsOf(lab)).toContain('Store');
    lab.tap('MouseLeft');
    lab.run(0.4);
    expect(lab.state.shop.cartons[id]?.at.where).toBe('rack');
  });

  it('an empty one is flattened, and the cardboard goes into the cage', async () => {
    const lab = await startLab();
    const id = takePeas(lab);
    const carton = lab.state.shop.cartons[id];
    if (carton) Object.assign(carton, { count: 0, batches: [], open: true });
    lab.lookAt(4, 1.4, -5);
    lab.tap('MouseLeft');
    expect(lab.state.shop.cartons[id]).toBeUndefined();
    expect(lab.state.player.hands.left).toEqual({ kind: 'cards', count: 1 });
    const cage = pieceOf(lab, 'cardboard_cage');
    lab.place(cage.x, cage.z + 1, { x: cage.x, y: 0.7, z: cage.z });
    lab.tap('MouseLeft');
    expect(lab.state.shop.cages[cage.id]).toBe(1);
  });

  describe('everything flat goes at once', () => {
    const withEmpty = async (cards: number) => {
      const lab = await startLab();
      const id = takePeas(lab);
      const carton = lab.state.shop.cartons[id];
      if (carton) Object.assign(carton, { count: 0, batches: [], open: true });
      lab.state.player.hands.left = cards > 0 ? { kind: 'cards', count: cards } : null;
      const says = () => lab.offers.find(({ key }) => key === 'MouseLeft');
      return { lab, id, says };
    };

    it.each([[8, 'Flatten, leave all here'], [3, 'Flatten, leave all here'], [0, 'Flatten, leave it here']])('at the kerb with %d under the arm and an empty one in the hands: one click', async (cards, verb) => {
      const { lab, id, says } = await withEmpty(cards);
      lab.place(11, 2.6, { x: 11, y: 0, z: 4.2 });
      lab.run(0.2);
      expect(says()).toMatchObject({ verb, unless: null });
      lab.tap('MouseLeft');
      expect(lab.state.player.hands).toEqual({ left: null, right: null });
      expect(lab.state.shop.cartons[id]).toBeUndefined();
    });

    it.each([[8, 0.6], [3, 0.6], [8, 1]])('and until they fall, %d of them stay below what one looks at, %d down', async (cards, down) => {
      const { lab } = await withEmpty(cards);
      const { eye } = lab.player;
      lab.place(11, 2.6, { x: 11, y: 0, z: 4.2 });
      lab.lookAt(11, eye.y - Math.sin(down), eye.z + Math.cos(down));
      lab.run(1);
      lab.tap('MouseLeft');
      const forward = new Vector3(0, -Math.sin(down), Math.cos(down));
      const up = new Vector3(0, Math.cos(down), Math.sin(down));
      let pictures = 0;
      for (let at = lab.player.carry.cards; at; at = lab.player.carry.cards) {
        pictures++;
        const place = new Matrix4().compose(new Vector3(at.x, at.y, at.z), new Quaternion().setFromEuler(new Euler(at.pitch, at.heading, at.roll, 'YXZ')), new Vector3(1, 1, 1));
        for (const x of [-FLAT.w / 2, FLAT.w / 2]) {
          for (const z of [-FLAT.h / 2, FLAT.h / 2]) {
            const corner = new Vector3(x, cards * FLAT.d, z).applyMatrix4(place).sub(eye as Vector3);
            if (corner.dot(forward) > 0.05) expect(corner.dot(up) / corner.dot(forward)).toBeLessThan(-0.05);
          }
        }
        lab.frame();
      }
      expect(pictures).toBeGreaterThan(5);
      expect(pictures).toBeLessThan(24);
    });

    it('at the cage, if there is room for all of them', async () => {
      const { lab, says } = await withEmpty(8);
      const cage = pieceOf(lab, 'cardboard_cage');
      lab.place(cage.x, cage.z + 1, { x: cage.x, y: 0.7, z: cage.z });
      lab.run(0.2);
      expect(says()).toMatchObject({ verb: 'Flatten, put all in', unless: null });
      lab.tap('MouseLeft');
      expect(lab.state.player.hands).toEqual({ left: null, right: null });
      expect(lab.state.shop.cages[cage.id]).toBe(9);
    });

    it('at a cage without room for all of them the empty one stays in the hands', async () => {
      const { lab, says } = await withEmpty(8);
      const cage = pieceOf(lab, 'cardboard_cage');
      const room = furniture.get('cardboard_cage').cards ?? 0;
      lab.state.shop.cages[cage.id] = room - 5;
      lab.place(cage.x, cage.z + 1, { x: cage.x, y: 0.7, z: cage.z });
      lab.run(0.2);
      expect(says()).toMatchObject({ verb: 'Put cardboard in', unless: null });
      lab.tap('MouseLeft');
      expect(lab.state.shop.cages[cage.id]).toBe(room);
      expect(lab.state.player.hands).toMatchObject({ left: { kind: 'cards', count: 3 }, right: { kind: 'carton' } });
    });

    it('elsewhere a full arm is no place for another one, and the words say so before the click', async () => {
      const { lab, id, says } = await withEmpty(8);
      lab.lookAt(4, 1.4, -5);
      lab.run(0.2);
      expect(says()?.verb ?? 'Flatten').toBe('Flatten');
      lab.tap('MouseLeft');
      expect(lab.state.shop.cartons[id]).toBeDefined();
      expect(lab.state.player.hands.left).toEqual({ kind: 'cards', count: 8 });
    });
  });
});

describe('stocking', () => {
  const half = async () => {
    const lab = await startLab();
    const shelf = pieceOf(lab, 'low_aisle_shelf');
    const id = slotId(shelf.id, 0, 1);
    return { lab, id };
  };

  it('gathers speed up to twelve units a second, and stops with the button, whatever the picture rate', async () => {
    for (const fps of [30, 60, 144]) {
      const { lab, id } = await half();
      takePeas(lab);
      before(lab, id);
      const count = slotOf(lab, id).count;
      lab.down('MouseLeft');
      for (let i = 0; i < fps; i++) lab.frame(1 / fps);
      lab.up('MouseLeft');
      lab.frame();
      expect(slotOf(lab, id).count - count, `${fps} pictures`).toBeGreaterThanOrEqual(10);
      expect(slotOf(lab, id).count - count, `${fps} pictures`).toBeLessThanOrEqual(12);
      const now = slotOf(lab, id).count;
      lab.run(0.5);
      expect(slotOf(lab, id).count).toBe(now);
    }
  });

  it('says how full it is, and why not', async () => {
    const { lab, id } = await half();
    takePeas(lab);
    before(lab, id);
    expect(lab.prompt?.title).toBe('Garden Peas');
    expect(lab.prompt?.detail).toBe('25 of 40 · room for 15 · 40 in the carton');
    expect(lab.offers[0]).toMatchObject({ key: 'MouseLeft', verb: 'Pour', hold: true, unless: null });
    before(lab, id.replace(/:0:1$/, ':1:0'));
    expect(lab.offers[0]).toMatchObject({ verb: 'Pour', unless: `This place holds Sweetcorn` });
    // The second verb fails for the same reason; the interface says it once below both.
    expect(new Set(lab.offers.map(({ unless }) => unless))).toEqual(new Set(['This place holds Sweetcorn']));
    lab.down('MouseLeft');
    lab.frame();
    expect(lab.cues).toContain('refuse');
  });

  it('opens a closed carton with the same press and goes on pouring', async () => {
    const { lab, id } = await half();
    const carton = takePeas(lab);
    const held = lab.state.shop.cartons[carton];
    if (held) held.open = false;
    before(lab, id);
    expect(verbsOf(lab)[0]).toBe('Open and pour');
    lab.down('MouseLeft');
    lab.run(0.9);
    expect(held?.open).toBe(true);
    expect(slotOf(lab, id).count).toBeGreaterThan(29);
  });

  it('after the last tin one still looks at the place, though the button is down', async () => {
    const { lab, id } = await half();
    const held = lab.state.shop.cartons[takePeas(lab)];
    if (held) held.count = 5;
    before(lab, id);
    lab.down('MouseLeft');
    lab.run(1);
    expect(held?.count).toBe(0);
    expect(lab.prompt?.title).toBe('Garden Peas');
  });

  it('sweeps all of it into a tray with empty hands', async () => {
    const { lab, id } = await half();
    before(lab, id);
    lab.tap('MouseRight');
    const tray = carriedBy(lab.state, 0);
    expect(tray).toMatchObject({ kind: 'tray', count: 25 });
    expect(slotOf(lab, id).count).toBe(0);
  });

  it('faces up one place after the other while the button is held', async () => {
    const { lab, id } = await half();
    before(lab, id);
    expect(verbsOf(lab)).toContain('Face up');
    lab.tap('MouseLeft');
    expect(slotOf(lab, id).pulled).toBe(0);
    expect(verbsOf(lab)).not.toContain('Face up');
  });

  it('keeps a place for what one carries, and frees it again', async () => {
    const lab = await startLab();
    const shelf = pieceOf(lab, 'low_aisle_shelf', 1);
    const free = shelf.slots.flatMap((level, l) => level.map((slot, i) => ({ slot, id: slotId(shelf.id, l, i) }))).find(({ slot }) => !slot.product);
    if (!free) throw new Error('No free place');
    takePeas(lab);
    before(lab, free.id);
    expect(verbsOf(lab)).toContain('Keep for Garden Peas');
    lab.tap('KeyE');
    expect(slotOf(lab, free.id).product).toBe('vob_garden_peas');
  });
});

describe('price tags', () => {
  it('a notch is five cents, with Shift a quarter', async () => {
    const lab = await startLab();
    const shelf = pieceOf(lab, 'low_aisle_shelf');
    const id = slotId(shelf.id, 1, 0);
    const front = frontOf(shelf, 1, 0);
    const heading = headingOfTurn(front.rot);
    lab.place(front.x + Math.sin(heading), front.z + Math.cos(heading), { x: front.x, y: front.y - 0.02, z: front.z });
    const product = slotOf(lab, id).product ?? '';
    const price = priceOf(lab.state, product);
    expect(lab.player.aim?.target.kind).toBe('tag');
    expect(verbsOf(lab)).toEqual(['Price']);
    lab.turn(1);
    lab.frame();
    expect(priceOf(lab.state, product)).toBe(price + 5);
    lab.turn(-3);
    lab.frame();
    expect(priceOf(lab.state, product)).toBe(price - 10);
    lab.down('ShiftLeft');
    lab.turn(1);
    lab.frame();
    expect(priceOf(lab.state, product)).toBe(price + 15);
  });
});

describe('the rest of the shop', () => {
  it('lamps, sign, stairs and radio', async () => {
    const lab = await startLab();
    const lamp = pieceOf(lab, 'pendant_lamp');
    lab.place(lamp.x + 0.6, lamp.z, { x: lamp.x, y: 2.5, z: lamp.z });
    expect(verbsOf(lab)).toEqual(['Switch off']);
    lab.tap('KeyE');
    expect(lamp.on).toBe(false);

    const counter = pieceOf(lab, 'dots_counter');
    lab.place(counter.x + 0.4, counter.z - 0.9, { x: counter.x + 0.52, y: 1.03, z: counter.z + 0.32 });
    expect(lab.player.aim?.target.kind).toBe('radio');
    const { on, volume } = lab.state.radio;
    lab.turn(1);
    lab.frame();
    expect(lab.state.radio.volume).toBeCloseTo(volume + 0.05);
    lab.tap('MouseLeft');
    expect(lab.state.radio.on).toBe(!on);

    const { phase } = lab.state.clock;
    lab.place(6.5, -1, { x: 6.5, y: 1.74, z: 0.2 });
    expect(verbsOf(lab)).toEqual([phase === 'morning' ? 'Open the shop' : 'Close the shop']);
    lab.app.ctx.do({ type: 'clock.set', phase: 'evening' });
    const { day } = lab.state.clock;
    lab.place(1, -8, { x: -0.2, y: 1.2, z: -8 });
    lab.down('KeyE');
    lab.run(0.5);
    expect(lab.state.clock.day).toBe(day);
    lab.run(0.5);
    expect(lab.state.clock.day).toBe(day + 1);
  });
});
