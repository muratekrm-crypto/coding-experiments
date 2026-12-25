// What is on the plate (src/content/plates.ts; docs/SPEC.md, stretch goals: "a second, re-skinned order"). It is a look
// and a set of words: the reference player's shift on one seed is the same shift on either plate, tick by tick and
// purchase by purchase, which stands in for a balance run of the bagel's own. The state says which plate it is, a save
// keeps it, and a save from before there was a second one is on the donut.

import { describe, expect, it } from 'vitest';
import { PLATES, PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import {
  MODE_FIRST,
  MODE_NO_CREW,
  MODE_SECONDS,
  REGIONS,
  attachSim,
  createSim,
  encodeRegion,
  hashState,
  makeHeader,
  newGameState,
  refreshDerived,
  restoreState,
  secondHelping,
  step,
  unreadable,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { worldFor } from './helpers.ts';

const world = worldFor();

/** The reference player's first `secs` seconds on this plate. */
function played(plate: number, secs: number): Sim {
  const sim = createSim({ seed: world.seed, world, plate });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, sim.s.seed);
  for (let i = 0; i < secs * 60; i++) {
    step(sim, bot.tick());
    settleTick(sim, bot);
  }
  return sim;
}

/** Saved, and what the header holds changed by `change` before it is read again. */
function again(sim: Sim, change: (h: Record<string, unknown>) => void = () => undefined): Sim {
  const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as Record<string, unknown>;
  change(header);
  const regions = Array.from({ length: REGIONS }, (_, r) => encodeRegion(world, sim.s, r));
  const back = attachSim(world, restoreState(world, header as unknown as SaveHeader, regions, sim.s.tileDone.slice()));
  refreshDerived(back);
  return back;
}

describe('what is on the plate', () => {
  it('changes nothing that is played: half an hour of the reference player is the same on both, but for the plate itself', () => {
    const [donut, bagel] = [played(PLATE_DONUT, 1800), played(PLATE_BAGEL, 1800)];
    expect([donut.s.plate, bagel.s.plate]).toEqual([PLATE_DONUT, PLATE_BAGEL]);
    // (it was a shift: bought, certified, crewed)
    expect(donut.s.bought).toBeGreaterThan(10);
    expect(donut.s.colonies.length).toBeGreaterThan(0);
    expect(hashState(bagel.s)).not.toBe(hashState(donut.s));
    bagel.s.plate = PLATE_DONUT;
    expect(hashState(bagel.s)).toBe(hashState(donut.s));
  }, 60_000);

  it('is saved with the shift; a save from before there were two is on the donut; one this build does not know is refused', () => {
    const sim = played(PLATE_BAGEL, 5);
    expect(again(sim).s.plate).toBe(PLATE_BAGEL);
    expect(hashState(again(sim).s)).toBe(hashState(sim.s));
    const old = again(sim, (h) => {
      h.schema = 10;
      delete h.plate;
      expect(unreadable(h)).toBeNull();
    });
    expect(old.s.plate).toBe(PLATE_DONUT);
    old.s.plate = PLATE_BAGEL;
    expect(hashState(old.s)).toBe(hashState(sim.s));
    for (const wrong of [PLATES.length, -1, 0.5, null, 'bagel']) expect(() => again(sim, (h) => (h.plate = wrong)), String(wrong)).toThrow(/plate/);
  });

  it('is the donut unless a Second Helping asks for the other', () => {
    expect(newGameState(world, MODE_FIRST).plate).toBe(PLATE_DONUT);
    const done = newGameState(world, MODE_FIRST);
    done.endTick = 1000;
    for (const mode of [MODE_SECONDS, MODE_NO_CREW]) {
      expect(secondHelping(done, world, mode)).toMatchObject({ mode, plate: PLATE_DONUT });
      expect(secondHelping(done, world, mode, PLATE_BAGEL)).toMatchObject({ mode, plate: PLATE_BAGEL });
    }
  });
});
