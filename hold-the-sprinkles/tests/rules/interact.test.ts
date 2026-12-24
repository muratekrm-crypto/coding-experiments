// What Interact offers and what it holds while placing (src/app/interact.ts):
// pure logic over the simulation, run every display frame after the ticks.

import { describe, expect, it } from 'vitest';
import { Interact } from '../../src/app/interact.ts';
import { FINDS, FIND_TUNING } from '../../src/content/finds.ts';
import { SPAWN, passProp } from '../../src/content/pass.ts';
import { TOOL_RIDE } from '../../src/content/tools.ts';
import { wrapTau } from '../../src/sim/dmath.ts';
import { EYE_HEIGHT, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, aimAngles, ringAt, surfDist } from '../../src/sim/geom.ts';
import { FIND_OUT, SHOP_RANGE, SRC_ANTS, applyCommand, findU, findV, freeToPlace, neutralInput, removeBits, step, type Command, type Sim } from '../../src/sim/index.ts';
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
  it('offers the nearest of the Pass props with a screen when their reaches overlap: the locker, the clock, the rail or the chalkboard', () => {
    const sim = newSim();
    const it = new Interact();
    const open = { locker: 'catalog', clock: 'clock', rail: 'tickets', board: 'perks' } as const;
    const at = (x: number, y: number): string | null => {
      sim.s.p.u = x / R_MAJOR;
      sim.s.p.v = y / R_TUBE;
      it.update(sim, 0, -0.3);
      return it.target?.t ?? null;
    };
    // in front of each, and half way between the rail and the locker, where both reach
    for (const id of ['locker', 'clock', 'rail', 'board'] as const) {
      const p = passProp(id);
      expect(at(p.x + 0.9 * Math.cos(p.facing), p.y + 0.9 * Math.sin(p.facing)), id).toBe(open[id]);
    }
    const rail = passProp('rail');
    const locker = passProp('locker');
    const reach = (id: 'rail' | 'locker', x: number, y: number): boolean => surfDist(x / R_MAJOR, y / R_TUBE, passProp(id).x / R_MAJOR, passProp(id).y / R_TUBE) <= passProp(id).range + 0.4;
    let both = 0;
    for (let f = 0.1; f < 1; f += 0.1) {
      const x = rail.x + (locker.x - rail.x) * f;
      const y = rail.y + 0.8 + (locker.y - rail.y) * f;
      if (!reach('rail', x, y) || !reach('locker', x, y)) continue;
      both++;
      const dr = surfDist(x / R_MAJOR, y / R_TUBE, rail.x / R_MAJOR, rail.y / R_TUBE);
      const dl = surfDist(x / R_MAJOR, y / R_TUBE, locker.x / R_MAJOR, locker.y / R_TUBE);
      expect(at(x, y), `at ${f.toFixed(1)}`).toBe(dr < dl ? 'tickets' : 'catalog');
    }
    expect(both).toBeGreaterThan(2);
  });

  it('knows whether the player looks at the prop that answers: at the chute, facing it, the shelf beside them does, unseen', () => {
    const sim = newSim();
    const it = new Interact();
    const at = (x: number, y: number): void => {
      sim.s.p.u = x / R_MAJOR;
      sim.s.p.v = y / R_TUBE;
    };
    const chute = passProp('chute');
    const shelf = passProp('shelf');
    const toward = (p: { x: number; y: number }, x: number, y: number): number => Math.atan2(p.y - y, p.x - x);
    // where the walk from the start to the chute ends: a little over a metre short of it
    const way = Math.hypot(SPAWN.x - chute.x, SPAWN.y - chute.y);
    const x = chute.x + ((SPAWN.x - chute.x) / way) * 1.2;
    const y = chute.y + ((SPAWN.y - chute.y) / way) * 1.2;
    at(x, y);
    it.update(sim, toward(chute, x, y), -0.5);
    expect(it.target).toEqual({ t: 'finds' });
    expect(it.looked).toBe(false);
    it.update(sim, toward(shelf, x, y), -0.3);
    expect(it.target).toEqual({ t: 'finds' });
    expect(it.looked).toBe(true);
    // with their back to it: in the line of sight, but behind
    it.update(sim, toward(shelf, x, y) + Math.PI, -0.3);
    expect(it.target).toEqual({ t: 'finds' });
    expect(it.looked).toBe(false);
    // every prop with something to open, from a metre in front of it: looked at
    for (const id of ['locker', 'clock', 'rail', 'shelf', 'plaques', 'jukebox'] as const) {
      const p = passProp(id);
      const px = p.x + Math.cos(p.facing);
      const py = p.y + Math.sin(p.facing);
      at(px, py);
      it.update(sim, toward(p, px, py), -0.2);
      expect(it.target, id).not.toBeNull();
      expect(it.looked, id).toBe(true);
    }
    // out on the frosting nothing answers, and nothing is looked at
    at(14, 0);
    it.update(sim, Math.PI, -0.3);
    expect(it.target).toBeNull();
    expect(it.looked).toBe(false);
  });

  it('keeps the house rules chalkboard out of reach where a shift starts, so the first Interact there is not taken by it', () => {
    const sim = newSim();
    const it = new Interact();
    const board = passProp('board');
    expect(surfDist(SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE, board.x / R_MAJOR, board.y / R_TUBE)).toBeGreaterThan(board.range + 0.4);
    sim.s.p.u = SPAWN.x / R_MAJOR;
    sim.s.p.v = SPAWN.y / R_TUBE;
    it.update(sim, SPAWN.yaw, -0.3);
    expect(it.target?.t ?? null).not.toBe('perks');
  });

  it('offers the chalkboard only at the Pass, where house rules change: behind it, outside the Pass, nothing', () => {
    const sim = newSim();
    const it = new Interact();
    const board = passProp('board');
    const back = board.facing + Math.PI;
    let inside = 0;
    let outside = 0;
    for (let d = 0.2; d <= board.range + 0.4; d += 0.1) {
      sim.s.p.u = (board.x + d * Math.cos(back)) / R_MAJOR;
      sim.s.p.v = (board.y + d * Math.sin(back)) / R_TUBE;
      it.update(sim, 0, -0.3);
      const atPass = surfDist(sim.s.p.u, sim.s.p.v, 0, 0) <= SHOP_RANGE;
      if (atPass) inside++;
      else outside++;
      expect(it.target?.t ?? null, `${d.toFixed(1)} m behind the board`).toBe(atPass ? 'perks' : null);
    }
    // the walk out of its back crosses the edge of the Pass within its reach
    expect(inside).toBeGreaterThan(0);
    expect(outside).toBeGreaterThan(0);
  });
  it('offers the Lost & Found at the shelf, and nothing behind it outside its reach', () => {
    const sim = newSim();
    const it = new Interact();
    const shelf = passProp('shelf');
    const at = (d: number, ang: number): string | null => {
      sim.s.p.u = (shelf.x + d * Math.cos(ang)) / R_MAJOR;
      sim.s.p.v = (shelf.y + d * Math.sin(ang)) / R_TUBE;
      it.update(sim, 0, -0.3);
      return it.target?.t ?? null;
    };
    for (const d of [0.5, 0.9, shelf.range]) expect(at(d, shelf.facing), `${d} m in front`).toBe('finds');
    expect(at(shelf.range + 0.6, shelf.facing)).not.toBe('finds');
  });

  it('offers the board of commendations in front of the plaques, and not from across the Pass', () => {
    const sim = newSim();
    const it = new Interact();
    const plaques = passProp('plaques');
    const at = (d: number, ang: number): string | null => {
      sim.s.p.u = (plaques.x + d * Math.cos(ang)) / R_MAJOR;
      sim.s.p.v = (plaques.y + d * Math.sin(ang)) / R_TUBE;
      it.update(sim, 0, -0.3);
      return it.target?.t ?? null;
    };
    // close in front of it the board is the nearest thing to open (further back, the Supply Locker is)
    for (const d of [0.3, 0.6, 0.9]) expect(at(d, plaques.facing), `${d} m in front`).toBe('plaques');
    expect(at(plaques.range + 0.6, plaques.facing)).not.toBe('plaques');
    // the ticket rail and the shelf still open from in front of them
    const rail = passProp('rail');
    sim.s.p.u = (rail.x + 0.6 * Math.cos(rail.facing)) / R_MAJOR;
    sim.s.p.v = (rail.y + 0.6 * Math.sin(rail.facing)) / R_TUBE;
    it.update(sim, 0, -0.3);
    expect(it.target?.t ?? null).toBe('tickets');
  });

  it('offers nothing to put down while the ending plays, and the flag again on the clean donut (M7-19)', () => {
    const sim = newSim();
    own(sim, { 'crew.flies': 1, 'crew.swarm': 2, 'crew.flag': 1 });
    expect(freeToPlace(sim, 'flag')).toBe(1);
    const spot = goodSpot(sim, 'flag', 14);
    sim.s.p.u = spot.u;
    sim.s.p.v = spot.v;
    const it = new Interact();
    it.update(sim, 0, -0.3);
    expect(it.target).toEqual({ t: 'place', kind: 'flag', free: 1 });
    it.update(sim, 0, -0.3, true);
    expect(it.target).toBe(null);
    it.update(sim, 0, -0.3, false);
    expect(it.target?.t).toBe('place');
  });

  it('offers an uncovered find within reach, by hand and from the seat of the Glazier, and nothing buried or out of reach', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 4, 'ride.unlock': 1 });
    const it = new Interact();
    const k = FINDS.findIndex((f) => f.id === 'fortuneSlip');
    const stand = (d: number): string | null => {
      sim.s.p.u = wrapTau(findU(sim, k) + d / ringAt(findV(sim, k)));
      sim.s.p.v = findV(sim, k);
      it.update(sim, 0, -0.3);
      return it.target?.t === 'find' ? `find ${it.target.find}` : (it.target?.t ?? null);
    };
    expect(stand(0.5)).toBe(null);
    const cell = sim.world.finds[k].cell;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) removeBits(sim, (((cell >>> GU_SHIFT) + dj) << GU_SHIFT) | (((cell & GU_MASK) + di) & GU_MASK), 0xffff, SRC_ANTS);
    }
    expect(sim.s.finds[k]).toBe(FIND_OUT);
    expect(stand(0.5)).toBe(`find ${k}`);
    expect(stand(FIND_TUNING.reach - 0.1)).toBe(`find ${k}`);
    expect(stand(FIND_TUNING.reach + 0.3)).toBe(null);
    sim.s.p.tool = TOOL_RIDE;
    expect(stand(0.5)).toBe(`find ${k}`);
    // and what it offers is what the rules take
    expect(applyCommand(sim, { t: 'takeFind', find: k })).toBe(true);
    expect(stand(0.5)).toBe(null);
  });
});
