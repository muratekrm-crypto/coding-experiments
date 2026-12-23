/** People where they belong: in a shop, led by the simulation, round shelves and past each other (docs/briefs/A07.md). */
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { standAt } from '../../src/sim/state/tills';
import { nextMove } from '../../src/sim/till/clerk';
import { startPreset } from '../../src/test/presets';
import { follow, kit, watchFeet } from './troupe.mjs';

const LOOKS = ['fenwick', 'halloran'];
const PACES = [0.8, 1, 1.2, 1.4];

/** Eight people who walk from one shelf to another for two minutes. */
function errands() {
  const sim = startPreset('slice', { bot: true });
  const slots = Object.values(sim.state.shop.furniture).flatMap((piece) => piece.slots.flatMap((row, level) => row.map((_, k) => `${piece.id}:${level}:${k}`)));
  const ids = Array.from({ length: 8 }, (_, k) => {
    const made = sim.do({ type: 'body.place', body: { look: LOOKS[k % 2], x: 3 + k * 0.7, z: 1.6, heading: Math.PI, pace: PACES[k % 4] } });
    expect(made.ok).toBe(true);
    return made.id;
  });
  return { sim, slots, ids };
}

describe('eight people in the shop of the preset "slice"', () => {
  const { sim, slots, ids } = errands();
  const show = follow(sim);
  const feet = watchFeet();
  const gaits = new Set();
  /** Height of the hips when they stand. */
  const usual = new Map();
  let [pictures, sunk, count] = [0, 0, 0];
  for (let round = 0; round < 60; round++) {
    ids.forEach((id, k) => {
      if ((round + k) % 5 === 0) sim.do({ type: 'body.walk', id, goal: { to: 'slot', slot: slots[(count++ * 7) % slots.length] } });
    });
    show.advance(2, (actor, matrices, id) => {
      feet.see(actor, matrices);
      gaits.add(sim.state.bodies[id].gait);
      pictures++;
      const hips = kit.puppet.body.places[0].y;
      if (!usual.has(id)) usual.set(id, hips);
      if (hips < usual.get(id) - 0.13) sunk++;
    });
  }

  it('squeeze, shuffle, turn, walk and stand', () => {
    expect([...gaits].toSorted()).toEqual(['shuffle', 'squeeze', 'stand', 'turn', 'walk']);
  });

  it('do not slide on the foot that carries', () => {
    expect(feet.found.steps).toBeGreaterThan(800);
    expect(feet.found.drift).toBeLessThan(0.02);
    expect(feet.found.deepest).toBeGreaterThan(-0.015);
    expect(feet.found.highest).toBeLessThan(0.02);
  });

  it('do not sink into their knees to reach the floor', () => {
    expect(sunk / pictures).toBeLessThan(0.002);
  });
});

describe('somebody on whom a shelf is put', () => {
  it.each([['fenwick', 0, 0], ['halloran', 1.5, 0.1], ['fenwick', 3, -0.2], ['halloran', -1.2, 0.2]])('%s comes out from under it in steps, looking towards %f', (look, heading, aside) => {
    const sim = startPreset('slice', { bot: true });
    for (const id of Object.keys(sim.state.bodies)) delete sim.state.bodies[id];
    const { id } = sim.do({ type: 'body.place', body: { look, x: 4 + aside, z: -2, heading } });
    const show = follow(sim);
    show.advance(1);
    // The game does not let anybody do this; a purchase elsewhere tells the walkers that the shop has changed.
    Object.assign(sim.state.shop.furniture[5], { x: 4, z: -2 });
    expect(sim.do({ type: 'furniture.buy', kind: 'pendant_lamp', x: 7.25, z: -5.25, rot: 0 }).ok).toBe(true);
    const feet = watchFeet();
    let fastest = 0;
    show.advance(3, (actor, matrices) => {
      feet.see(actor, matrices);
      fastest = Math.max(fastest, sim.state.bodies[id].speed);
    });
    expect(fastest).toBeGreaterThan(0.4);
    // It is not much more than a metre.
    expect(feet.found.steps).toBeGreaterThanOrEqual(4);
    expect(feet.found.drift).toBeLessThan(0.02);
    expect(feet.found.highest).toBeLessThan(0.025);
  });
});

describe('somebody who takes something', () => {
  const sim = startPreset('slice', { bot: true });
  const slots = Object.values(sim.state.shop.furniture).flatMap((piece) => piece.slots.flatMap((row, level) => row.map((_, k) => `${piece.id}:${level}:${k}`)));
  const { id } = sim.do({ type: 'body.place', body: { look: 'halloran', x: 3, z: -1.4, heading: Math.PI } });
  const reach = (seconds) => {
    const { x, z, heading } = sim.state.bodies[id];
    sim.state.bodies[id].gesture = { kind: 'reach', start: sim.state.tick, duration: seconds * 10, target: { x: x + 0.45 * Math.sin(heading), y: 1, z: z + 0.45 * Math.cos(heading) } };
  };

  it.each([0, 1, 2, 3, 4, 5])('has both feet under the body, however soon after the way (%i)', (round) => {
    const { state } = sim;
    sim.do({ type: 'body.walk', id, goal: { to: 'slot', slot: slots[(round * 11) % slots.length] } });
    const show = follow(sim);
    const isThere = () => state.walking.walks[id].there;
    // Seen all the way, only from its last steps on, or not at all until then.
    if (round % 3) while (!isThere()) show.skip(1);
    else while (!isThere()) show.advance(0.1);
    if (round % 3 === 1) show.advance(0.1);
    reach(1.5);
    let farthest = 0;
    show.advance(0.7);
    show.advance(0.7, ({ feet, root }) => {
      for (const foot of [feet.l, feet.r]) farthest = Math.max(farthest, Math.hypot(foot.x - root.x, foot.z - root.z));
    });
    expect(farthest).toBeLessThan(0.3);
  });
});

describe('the customers of a morning', () => {
  it('never throw a hand from one place to another', () => {
    const sim = startPreset('week2');
    const { state } = sim;
    const [till] = Object.values(state.tills);
    const post = standAt(state.shop.furniture[till.id], 'operator');
    sim.do({ type: 'shop.open' });
    sim.do({ type: 'player.pose', x: post.x, z: post.z, heading: 0, pitch: 0, crouched: false });
    sim.do({ type: 'till.enter', till: till.id });
    let rests = 0;
    const served = {
      state,
      tick() {
        const move = rests-- > 0 ? null : nextMove(state, till);
        if (move && sim.do(move).ok) rests = 10;
        sim.tick();
        sim.drain();
      },
    };
    const show = follow(served);
    show.skip(2400);
    const last = new Map();
    const seen = new Set();
    let fastest = 0;
    show.advance(30, ({ hands }, _, id) => {
      const { gesture } = state.bodies[id] ?? {};
      if (gesture && state.tick <= gesture.start + (gesture.duration ?? 0)) seen.add(gesture.kind);
      for (const side of ['left', 'right']) {
        const now = new Vector3().setFromMatrixPosition(hands[side]);
        const key = `${id} ${side}`;
        if (last.has(key)) fastest = Math.max(fastest, now.distanceTo(last.get(key)) * 60);
        last.set(key, now);
      }
    });
    expect([...seen]).toEqual(expect.arrayContaining(['reach', 'put', 'pay', 'scratch']));
    // One of them has 0.4 s from the side of the body into the basket and onto the counter.
    expect(fastest).toBeLessThan(12);
  });
});
