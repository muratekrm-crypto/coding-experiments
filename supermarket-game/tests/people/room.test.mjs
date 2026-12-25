/** Room for two: how those who stand close together are drawn, and how deep anybody gets into anybody else in a shop full of people. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { startPreset } from '../../src/test/presets';
import { roomNear } from '../../src/sim/nav/floor';
import { hire } from '../../tools/bots/week';
import { ROOT } from '../../tools/lib/paths.mjs';
import { readPack } from '../../tools/lib/pack.mjs';
import { describeOnce, SIM } from '../lib/once.mjs';
import { fastest, turnsIn, watchHands } from './motion-lab';
import { createTroupe, depthInPost, depthOf, watchRoom } from './room-lab';

const newTroupe = () => createTroupe(readPack(readFileSync(join(ROOT, 'public/packs/people.wasm'))));
const FACING = { left: Math.PI / 2, right: -Math.PI / 2 };

/** People who stand there, and three pictures for every tick. `see` is called after each. */
function standing(places, ticks, see, player = null) {
  const sim = startPreset('slice', { bot: true, visitors: 0 });
  const troupe = newTroupe();
  const ids = places.map(([look, x, z, heading]) => sim.do({ type: 'body.place', body: { look, x, z, heading } }).id);
  for (let tick = 0; tick < ticks; tick++) {
    // Nobody walks: the simulation would send them apart by itself.
    sim.state.tick++;
    troupe.follow(sim, player);
    see?.(troupe, ids);
    for (const alpha of [1 / 3, 2 / 3]) {
      troupe.goOn(alpha, player);
      see?.(troupe, ids);
    }
  }
  return { sim, troupe, ids };
}

describe('two who stand closer than they are wide', () => {
  const places = [['fenwick', 1, 2, FACING.left], ['halloran', 1.42, 2, FACING.right]];

  it('are drawn apart, softly, and nobody further than a hand is wide', () => {
    const were = new Map();
    let [most, quickest, pictures] = [0, 0, 0];
    const { sim, troupe, ids } = standing(places, 15, ({ crowd }, all) => {
      pictures++;
      for (const id of all) {
        const { drawn } = crowd.actors.get(id);
        const { x, z } = drawn;
        const was = were.get(id);
        // Whoever has only just appeared stands there with room at once.
        if (was && pictures > 2) quickest = Math.max(quickest, Math.hypot(x - was.x, z - was.z) * 30);
        were.set(id, { x, z });
        const [, atX, atZ] = places[all.indexOf(id)];
        most = Math.max(most, Math.hypot(x - atX, z - atZ));
      }
    });
    expect(most).toBeGreaterThan(0.03);
    expect(most).toBeLessThan(0.081);
    expect(quickest).toBeLessThan(0.55);
    const [a, b] = ids.map((id) => troupe.cut(id));
    expect(depthOf(a, b)?.deep ?? 0).toBeLessThan(0.02);
    // The simulation knows nothing of it.
    expect(ids.map((id) => sim.state.bodies[id].x)).toEqual([1, 1.42]);
  });

  it('not into a wall, whoever stands with the back to one', () => {
    const sim = startPreset('slice', { bot: true });
    const freeAt = (x, z) => roomNear(sim.derived.walkFloor, x, z);
    // The western wall of the shop is at x = 0.
    const { troupe, ids } = standing([['fenwick', 0.34, -2.5, FACING.left], ['halloran', 0.76, -2.5, FACING.right]], 15);
    const [one, other] = ids.map((id) => troupe.crowd.actors.get(id).drawn);
    expect(freeAt(one.x, one.z)).toBeGreaterThan(Math.min(0.24, freeAt(0.34, -2.5)) - 0.005);
    expect(other.x).toBeGreaterThan(0.79);
  });
});

describe('the player', () => {
  it('stays where they are, and somebody close to them does all of the making room', () => {
    const me = { x: 1, z: 2 };
    const { troupe, ids: [id] } = standing([['halloran', 1.44, 2, FACING.right]], 15, null, me);
    expect(troupe.crowd.actors.get(id).drawn.x).toBeGreaterThan(1.47);
    expect(depthInPost(troupe.cut(id), me.x, me.z, 0.3)?.deep ?? 0).toBeLessThan(0.06);
  });
});

describeOnce('a full shop on the twelfth morning', [...SIM, 'src/render/people', 'tools/bots', 'tests/people/room-lab.ts', 'tests/people/motion-lab.ts', 'tests/people/room.test.mjs', 'public/packs/people.wasm'], () => {
  /** Plays until noon; `see` is called after every tick from this hour on. */
  function play(sim, from, see) {
    const job = hire(sim, 'average', 1).day();
    while (sim.state.clock.time < 11.75 * 3600 && !job.next().done) {
      if (sim.state.clock.phase === 'open') sim.tick();
      sim.drain();
      if (sim.state.clock.time > from * 3600) see();
    }
  }

  it('has hardly anybody in anybody else, and nobody for long', () => {
    const sim = startPreset('week2', { seed: 1 });
    const { tally, see, end } = watchRoom(newTroupe(), sim, 1);
    play(sim, 9.75, see);
    end();
    const { near, of } = tally;
    const isLong = (most) => ({ seconds }) => seconds > most;
    expect(near).toBeGreaterThan(200);
    // When nobody made room these were 24 and 42 of 100 seconds, for up to five and seven at a time.
    expect(of.bodies.deep[0] / near).toBeLessThan(0.03);
    expect(of.bodies.clashes.filter(isLong(1))).toEqual([]);
    expect(of.all.deep[0] / near).toBeLessThan(0.12);
    expect(of.all.clashes.filter(isLong(3))).toEqual([]);
  }, 60_000);

  it('has nobody who flaps with an arm to make room', () => {
    const sim = startPreset('week2', { seed: 1 });
    const { motions, see } = watchHands(newTroupe(), sim);
    play(sim, 10.75, see);
    // Before anybody made room it was 1.85 m/s, and arm and basket turned back fifteen times a minute.
    expect(fastest(motions.basket, 0.99)).toBeLessThan(1.8);
    expect(fastest(motions.basket, 0.999)).toBeLessThan(3.2);
    for (const what of ['left hand', 'basket']) expect(turnsIn(motions[what])).toBeLessThan(14);
  }, 60_000);
});
