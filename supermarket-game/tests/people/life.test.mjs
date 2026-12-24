/** What makes people believable: eyes before head before shoulders, nobody in step with anybody, the same picture for the same moment. */
import { describe, expect, it } from 'vitest';
import { Attention } from '../../src/render/people/attention';
import { Cloth } from '../../src/render/people/cloth';
import { Gaze } from '../../src/render/people/gaze';
import { mannerOf } from '../../src/render/people/manner';
import { startPreset } from '../../src/test/presets';
import { cast, follow, kit, rehearse } from './troupe.mjs';

const DT = 1 / 60;

describe('attention', () => {
  it('goes from the eyes to the head to the shoulders, without snapping', () => {
    const attention = new Attention();
    attention.reset(0);
    const aim = { yaw: 1.1, pitch: -0.1 };
    const when = {};
    let [last, fastest] = [0, 0];
    for (let t = 0; t < 2; t += DT) {
      attention.update(DT, 0, aim, 'tin', 0.12, 1, 0.6);
      const { eyeYaw, headYaw, chestYaw } = attention;
      if (eyeYaw > 0.2) when.eyes ??= t;
      if (headYaw > 0.4) when.head ??= t;
      if (chestYaw > 0.15) when.chest ??= t;
      fastest = Math.max(fastest, Math.abs(headYaw - last) / DT);
      last = headYaw;
    }
    expect(when.eyes).toBeLessThan(0.05);
    expect(when.head).toBeGreaterThan(when.eyes + 0.1);
    expect(when.chest).toBeGreaterThan(when.head);
    // Radians per second: quick, but a neck.
    expect(fastest).toBeLessThan(7);
    // To be seen from the other end of the shop, the head does most of it.
    expect(last).toBeGreaterThan(0.8);
  });

  it('is on the unit a hand goes to, on the basket after that, and on whoever comes near', () => {
    const gaze = new Gaze();
    const body = { id: 5, x: 0, z: 0, heading: 0, speed: 0, gait: 'stand', mood: 0, waitsFor: null, hands: { left: { kind: 'basket', goods: [] }, right: null }, gesture: { kind: 'reach', start: 10, duration: 7, target: { x: 0.2, y: 1.1, z: 0.5 } } };
    const around = { tick: 12, others: [], slotAt: () => null, gazeOf: () => null, thingAt: () => null, counterAt: () => null };
    const manner = mannerOf(5, 'fenwick');
    gaze.choose(body, manner, false, around);
    expect(gaze.now).toMatchObject({ isFree: false, x: 0.2, y: 1.1, z: 0.5 });
    body.gesture = { kind: 'put', start: 17, duration: 6, target: null };
    around.tick = 18;
    gaze.choose(body, manner, false, around);
    expect(gaze.now.pitch).toBeLessThan(-0.6);
    body.gesture = null;
    // The shopkeeper comes near: sooner or later there is a glance.
    around.others.push({ id: 0, x: 0.3, z: 1.6, eye: 1.62, squeezes: false });
    let glances = 0;
    for (around.tick = 30; around.tick < 900; around.tick++) {
      gaze.choose(body, manner, false, around);
      if (gaze.now.key === 'glance 0') glances++;
    }
    expect(glances).toBeGreaterThan(10);
    // Nobody stares.
    expect(glances).toBeLessThan(400);
  });
});

describe('cloth round the legs', () => {
  it('is pushed by a thigh at once, and falls back late', () => {
    const cloth = new Cloth();
    cloth.reset(0, 0);
    let late = 0;
    for (let t = 0; t < 3; t += DT) {
      // A leg that swings once a second.
      const swing = 0.5 * Math.sin(t * 2 * Math.PI);
      cloth.update(DT, swing, 0);
      expect(cloth.front.angle).toBeGreaterThanOrEqual(swing - 0.09);
      expect(cloth.back.angle).toBeGreaterThanOrEqual(-swing - 0.09);
      if (swing < 0) late = Math.max(late, cloth.front.angle);
    }
    expect(late).toBeGreaterThan(0.05);
    for (let t = 0; t < 1; t += DT) cloth.update(DT, 0, 0);
    expect(Math.abs(cloth.front.angle)).toBeLessThan(0.01);
  });
});

describe('a crowd', () => {
  it('is never in step', () => {
    const play = rehearse('line');
    play.advance(1);
    const actors = [...play.actors.values()];
    const breaths = actors.map(({ manner: { offset, breath } }) => ((offset * breath) % 1).toFixed(2));
    expect(new Set(breaths).size).toBeGreaterThan(6);
    const lids = actors.map(() => []);
    play.advance(20, (actor) => lids[actors.indexOf(actor)].push(actor.face.lid > 0.6));
    const blinks = lids.map((list) => list.filter((shut, k) => shut && !list[k - 1]).length);
    // Everybody blinks, and not all at once.
    expect(Math.min(...blinks)).toBeGreaterThan(1);
    const together = lids[0].filter((_, k) => lids.filter((list) => list[k]).length > 3).length;
    expect(together).toBeLessThan(12);
  });

  it('stands and moves the same way when the same things happen', () => {
    const last = () => {
      const play = rehearse('crowd');
      const all = [];
      play.advance(3, (_, matrices) => all.push(matrices[3], matrices[400]));
      return all;
    };
    expect(last()).toEqual(last());
  });

  it('shows somebody for every look, in the pack or not', () => {
    const sim = startPreset('slice', { bot: true });
    for (const id of Object.keys(sim.state.bodies)) delete sim.state.bodies[id];
    sim.do({ type: 'body.place', body: { look: 'nobody_we_know', x: 5, z: 2, heading: 0 } });
    const play = follow(sim);
    let sum = 0;
    play.advance(0.5, (_, matrices) => (sum += matrices.reduce((a, b) => a + Math.abs(b), 0)));
    expect(sum).toBeGreaterThan(0);
    expect(Number.isFinite(sum)).toBe(true);
  });
});

describe('time', () => {
  it('60 people cost less than 5 ms of processor time in a picture, all of them in sight', () => {
    const play = rehearse('crowd');
    play.advance(2);
    let best = Infinity;
    for (let round = 0; round < 5; round++) {
      // Not by the clock on the wall: others are at work on the same machine. On a quiet one it is about 1.2.
      const before = process.cpuUsage();
      play.advance(0.5);
      const { user, system } = process.cpuUsage(before);
      best = Math.min(best, (user + system) / 1000 / 30);
    }
    expect(play.actors.size).toBe(60);
    expect(kit.puppet.rows).toBe(cast.rig.joints.length + 3);
    expect(best).toBeLessThan(5);
  });
});
