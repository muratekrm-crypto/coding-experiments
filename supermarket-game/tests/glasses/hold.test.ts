/** The opera glasses in the hands of a player: up and down, near and far, and with somebody else's eyes. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createGlasses } from '../../src/game/glasses/module';
import { seenOfCards } from '../game/cardboard';
import { startLab, type Lab } from '../game/lab';

const start = (preset = 'week2') => startLab(preset, [createGlasses()]);
const glassesOf = (lab: Lab) => lab.app.ctx.glasses;
const front = (lab: Lab, slot: string) => {
  const place = lab.app.ctx.sim.derived.slots.get(slot);
  if (!place) throw new Error(`No slot ${slot}`);
  return place.front;
};

/** Lets somebody in and waits until they stand about in the shop. */
function visitor(lab: Lab): number {
  lab.app.ctx.do({ type: 'shop.open' });
  const sent = lab.app.ctx.do({ type: 'shopper.send', kind: 'pensioner', luck: 7 });
  if (!sent.ok) throw new Error('Nobody came');
  for (let i = 0; i < 90 && !(bodyOf(lab, sent.id).role === 'shopper' && bodyOf(lab, sent.id).z < -1.5); i++) lab.run(0.5);
  return sent.id;
}
const bodyOf = (lab: Lab, id: number) => {
  const body = lab.state.bodies[id];
  if (!body) throw new Error(`No body ${id}`);
  return body;
};
const lookAtSomebody = (lab: Lab, id: number) => {
  const { x, z, height } = bodyOf(lab, id);
  lab.lookAt(x, height * 0.8, z);
};

describe('up and down', () => {
  it('a quarter of a second from the press to the eyes, and down when the key goes up', async () => {
    const lab = await start();
    lab.down('KeyV');
    lab.frame();
    expect(glassesOf(lab).isUp).toBe(true);
    expect(glassesOf(lab).raised).toBeGreaterThan(0);
    lab.run(0.3);
    expect(glassesOf(lab).raised).toBe(1);
    lab.up('KeyV');
    lab.frame();
    expect(glassesOf(lab).isUp).toBe(false);
    lab.run(0.25);
    expect(glassesOf(lab).raised).toBe(0);
    expect(lab.cues).toEqual(['glasses.up', 'glasses.down']);
  });

  it('a tap leaves them up until the next one', async () => {
    const lab = await start();
    lab.tap('KeyV');
    lab.run(1);
    expect(glassesOf(lab).raised).toBe(1);
    lab.tap('KeyV');
    expect(glassesOf(lab).isUp).toBe(false);
  });

  it('while they are up the hands offer nothing else, whatever one points at', async () => {
    const lab = await start();
    const shelf = Object.values(lab.state.shop.furniture).find(({ kind, rot }) => kind === 'wall_shelf' && rot === 0);
    const { x, y, z } = front(lab, `${shelf?.id}:1:0`);
    lab.place(x, z + 0.9, { x, y, z });
    lab.run(0.2);
    expect(lab.prompt?.offers.length).toBeGreaterThan(0);
    lab.tap('KeyV');
    lab.run(0.5, () => expect(lab.prompt).toBeNull());
    lab.tap('KeyV');
    lab.run(0.5);
    expect(lab.prompt?.offers.length).toBeGreaterThan(0);
  });

  it('for hands that would rather not hold: any press is one', async () => {
    const lab = await start();
    lab.settings.set('toggleHolds', true);
    lab.tap('KeyV', 0.8);
    lab.run(0.5);
    expect(glassesOf(lab).isUp).toBe(true);
    lab.tap('KeyV', 0.8);
    expect(glassesOf(lab).isUp).toBe(false);
  });

  it('ten presses in a second leave nothing hanging', async () => {
    const lab = await start();
    for (let i = 0; i < 10; i++) {
      lab.down('KeyV');
      lab.frame();
      lab.frame();
      lab.up('KeyV');
      lab.frame();
      lab.frame();
    }
    lab.run(1);
    // An even number of taps.
    expect([glassesOf(lab).isUp, glassesOf(lab).raised]).toEqual([false, 0]);
  });

  it('need both hands', async () => {
    const lab = await start('slice');
    const carton = Object.values(lab.state.shop.cartons).find(({ at }) => at.where === 'floor');
    if (!carton) throw new Error('No carton');
    if (carton.at.where !== 'floor') return;
    lab.place(carton.at.x + 0.9, carton.at.z, { x: carton.at.x, y: 0.1, z: carton.at.z });
    lab.tap('MouseLeft');
    lab.run(0.5);
    lab.tap('KeyV');
    expect(glassesOf(lab).isUp).toBe(false);
    expect(lab.prompt).toMatchObject({ reason: 'The glasses need both hands' });
  });

  it.each([750 / 800, 1280 / 720])('and flat cardboard goes under the elbow: out of the picture before the barrels open: %f', async (aspect) => {
    const lab = await start('slice');
    lab.state.player.hands.left = { kind: 'cards', count: 8 };
    lab.place(6.5, -2.2, { x: 6.5, y: 1.62 - Math.tan((35 * Math.PI) / 180), z: -3.2 });
    lab.run(0.6);
    expect(seenOfCards(lab.player, aspect).length).toBeGreaterThan(5);
    lab.down('KeyV');
    // Dark after 0.12 seconds, and open again from 0.195 on: DIVES in src/render/overlay/module.ts.
    lab.run(0.19);
    lab.run(0.5, () => expect(seenOfCards(lab.player, aspect)).toEqual([]));
    lab.up('KeyV');
    lab.run(1);
    expect(seenOfCards(lab.player, aspect).length).toBeGreaterThan(5);
  });

  it('a page and another shop take them down', async () => {
    const lab = await start();
    lab.tap('KeyV');
    lab.run(0.4);
    lab.page(true);
    lab.run(0.4);
    expect(glassesOf(lab).raised).toBe(0);
    lab.page(false);
    lab.tap('KeyV');
    lab.app.ctx.newGame({ seed: 2 });
    lab.frame();
    expect([glassesOf(lab).isUp, glassesOf(lab).raised]).toEqual([false, 0]);
  });
});

describe('what one points at', () => {
  it('any slot in sight, also far beyond the reach of an arm, and nothing behind a shelf', async () => {
    const lab = await start();
    const slots = [...lab.app.ctx.sim.derived.slots.values()];
    let far = 0;
    let checked = 0;
    lab.tap('KeyV');
    for (const { id, front: { x, y, z, rot } } of slots) {
      const heading = (rot * Math.PI) / 2;
      for (const metres of [1.2, 3.4]) {
        const [px, pz] = [x + Math.sin(heading) * metres, z + Math.cos(heading) * metres];
        lab.place(px, pz, { x, y: y + 0.08, z });
        const { pose } = lab.player;
        // Where somebody can stand, and where nothing stands in between.
        if (Math.hypot(pose.x - px, pose.z - pz) > 0.05) continue;
        const seen = glassesOf(lab).slot;
        if (seen === null) continue;
        checked++;
        if (seen === id && metres > 3) far++;
        const at = lab.player.aim?.at;
        expect(at && Math.hypot(at.x - pose.x, at.z - pose.z)).toBeLessThanOrEqual(metres + 0.5);
      }
    }
    expect(checked).toBeGreaterThan(40);
    expect(far).toBeGreaterThan(8);
  });

  it('offers nothing the hands could do, and gives the aim back afterwards', async () => {
    const lab = await start();
    const { x, y, z, rot } = front(lab, '14:2:0');
    const heading = (rot * Math.PI) / 2;
    lab.place(x + Math.sin(heading), z + Math.cos(heading), { x, y: y + 0.1, z });
    expect(lab.player.aim?.target.kind).toBe('slot');
    lab.tap('KeyV');
    lab.run(0.3);
    expect(lab.player.aim?.target).toEqual({ kind: 'seen_slot', slot: '14:2:0' });
    expect(lab.offers).toEqual([]);
    lab.tap('KeyV');
    lab.run(0.3);
    expect(lab.player.aim?.target.kind).toBe('slot');
  });

  it('the wheel brings things nearer within its limits, and the view turns that much slower', async () => {
    const lab = await start();
    lab.tap('KeyV');
    lab.run(0.5);
    const first = glassesOf(lab).zoom;
    const turn = () => {
      const before = lab.player.pose.heading;
      lab.move(100, 0);
      lab.frame();
      return Math.abs(lab.player.pose.heading - before);
    };
    const wide = turn();
    lab.turn(20);
    lab.run(1);
    expect(glassesOf(lab).zoom).toBeCloseTo(4, 2);
    expect(wide / turn()).toBeCloseTo(4 / first, 1);
    lab.turn(-40);
    lab.run(1);
    expect(glassesOf(lab).zoom).toBeCloseTo(1, 2);
  });
});

describe('borrowed eyes', () => {
  it('as long as the button is held, and then back to where one stood', async () => {
    const lab = await start();
    const id = visitor(lab);
    lab.place(4, -5);
    lab.tap('KeyV');
    lab.run(0.3);
    lookAtSomebody(lab, id);
    expect(glassesOf(lab).shopper).toBe(id);
    expect(lab.offers.map(({ verb }) => verb)).toEqual(['Borrow their eyes']);
    const { x, z, heading } = lab.player.pose;
    lab.down('MouseLeft');
    lab.frame();
    lab.down('KeyW');
    lab.move(300, 40);
    lab.run(0.6);
    expect([glassesOf(lab).borrowed, glassesOf(lab).inside]).toEqual([id, 1]);
    const sight = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, field: 58, aspect: 16 / 9 };
    lab.player.lens?.see(sight);
    const body = bodyOf(lab, id);
    expect(Math.hypot(sight.x - body.x, sight.z - body.z)).toBeLessThan(0.35);
    expect(sight.y).toBeCloseTo(body.eye, 1);
    lab.up('KeyW');
    lab.up('MouseLeft');
    lab.run(0.5);
    expect([glassesOf(lab).borrowed, glassesOf(lab).inside]).toEqual([null, 0]);
    expect(lab.player.pose.x).toBeCloseTo(x, 1);
    expect(lab.player.pose.z).toBeCloseTo(z, 1);
    expect(lab.player.pose.heading).toBeCloseTo(heading, 5);
  });

  it('go round the head when it turns, and never through it', async () => {
    const lab = await start();
    const id = visitor(lab);
    // Somebody who looks over the shoulder and down into the basket within a quarter of a second.
    const axis = new Vector3(4, 1.6, -4);
    const place = new Matrix4();
    const [turn, nose, size] = [new Quaternion(), new Vector3(), new Vector3(1, 1, 1)];
    let [heading, pitch] = [0, 0];
    const socket = (_: number, name: string, target: Matrix4) => {
      if (name !== 'glasses') return false;
      turn.setFromEuler(new Euler(-pitch, heading, 0, 'YXZ'));
      target.copy(place.compose(nose.set(0, 0, 0.12).applyQuaternion(turn).add(axis), turn, size));
      return true;
    };
    Object.assign(lab.app.ctx, { view: { people: { socket, place: () => null }, doors: new Map() } });
    lab.tap('KeyV');
    lab.run(0.3);
    expect(glassesOf(lab).borrow(id)).toBe(true);
    lab.run(0.6);
    const sight = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, field: 58, aspect: 16 / 9 };
    let [nearest, farthest] = [9, 0];
    for (let i = 0; i < 60; i++) {
      const t = Math.min(1, i / 15);
      [heading, pitch] = [2.4 * t, -1.1 * t];
      lab.frame();
      lab.player.lens?.see(sight);
      const metres = axis.distanceTo(nose.set(sight.x, sight.y, sight.z));
      [nearest, farthest] = [Math.min(nearest, metres), Math.max(farthest, metres)];
    }
    expect(nearest).toBeGreaterThan(0.15);
    expect(farthest).toBeLessThan(0.2);
    expect([sight.heading, sight.pitch]).toEqual([expect.closeTo(2.4, 1), expect.closeTo(-1.1, 1)]);
  });

  it('lowering the glasses gives them back, and so does whoever goes home', async () => {
    const lab = await start();
    const id = visitor(lab);
    lab.tap('KeyV');
    lab.run(0.3);
    expect(glassesOf(lab).borrow(id)).toBe(true);
    lab.run(0.5);
    lab.tap('KeyV');
    lab.run(0.5);
    expect(glassesOf(lab).borrowed).toBeNull();
    expect(glassesOf(lab).borrow(id)).toBe(false);
    lab.tap('KeyV');
    expect(glassesOf(lab).borrow(9999)).toBe(false);
    expect(glassesOf(lab).borrow(id)).toBe(true);
    lab.run(0.5);
    delete lab.state.shoppers[id];
    lab.run(0.5);
    expect(glassesOf(lab).borrowed).toBeNull();
  });
});
