// What Interact offers and what it holds while placing (src/app/interact.ts):
// pure logic over the simulation, run every display frame after the ticks.

import { describe, expect, it } from 'vitest';
import { Interact } from '../../src/app/interact.ts';
import { EYE_HEIGHT, R_MAJOR, aimAngles } from '../../src/sim/geom.ts';
import { applyCommand, freeToPlace, neutralInput, step, type Command, type Sim } from '../../src/sim/index.ts';
import { assertHealthy, goodSpot, newSim, own } from './helpers.ts';

/** An inlet set down fourteen metres out (clear of the Pass's props), and the player two metres short of it, looking at it. */
function lookingAtAnInlet(): { sim: Sim; yaw: number; pitch: number } {
  const sim = newSim();
  own(sim, { 'legs.permits': 1 });
  const spot = goodSpot(sim, 'inlet', 14);
  expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: spot.u, v: spot.v })).toBe(true);
  expect(freeToPlace(sim, 'inlet')).toBe(0);
  sim.s.p.u = spot.u - 2 / R_MAJOR;
  sim.s.p.v = spot.v;
  const a = [0, 0];
  aimAngles(sim.s.p.u, sim.s.p.v, EYE_HEIGHT, spot.u, spot.v, a);
  return { sim, yaw: a[0], pitch: a[1] };
}

describe('Interact', () => {
  it('keeps what it picked up in hand until the pickup is applied, however many frames pass without a tick', () => {
    const { sim, yaw, pitch } = lookingAtAnInlet();
    const it = new Interact();
    it.update(sim, yaw, pitch);
    const index = sim.s.inlets.length - 1; // the sell chute is inlet 0
    expect(it.target).toEqual({ t: 'pickup', kind: 'inlet', index });
    // the press queues the pickup and puts the inlet in hand at once
    const cmd: Command = { t: 'pickup', kind: 'inlet', index };
    it.start('inlet', sim.s.tick);
    // a fast display draws several frames before the next tick: the permit is not free yet
    for (let f = 0; f < 5; f++) {
      it.update(sim, yaw, pitch);
      expect(it.placing).toBe('inlet');
    }
    // the next tick applies the pickup: the permit is free and the inlet still in hand
    expect(applyCommand(sim, cmd)).toBe(true);
    step(sim, neutralInput());
    it.update(sim, yaw, pitch);
    expect(it.placing).toBe('inlet');
    expect(freeToPlace(sim, 'inlet')).toBe(1);
    expect(it.ghost.on).toBe(true);
    assertHealthy(sim);
  });

  it('lets go once a tick has passed without the pickup, and at once when nothing was picked up', () => {
    const { sim, yaw, pitch } = lookingAtAnInlet();
    const it = new Interact();
    // a pickup the rules refused (or never got): after its tick there is still no free permit
    it.start('inlet', sim.s.tick);
    it.update(sim, yaw, pitch);
    expect(it.placing).toBe('inlet');
    step(sim, neutralInput());
    it.update(sim, yaw, pitch);
    expect(it.placing).toBe(null);
    // without a pickup, no free permit ends the placing in the same frame
    it.start('inlet');
    it.update(sim, yaw, pitch);
    expect(it.placing).toBe(null);
  });
});
