// The last sprinkle staged (docs/SPEC.md, "The last sprinkle" and the feedback
// table): the call home on Interact, the bell offered from the end on, the
// silence after the pluck and the bell that follows it (src/app/finale.ts), the
// light narrowing to a spotlight near the last one (src/render/spotlight.ts),
// and the prompt that says it goes only with the tweezers (src/ui/lastonedata.ts).

import { describe, expect, it } from 'vitest';
import { FinaleClock, SILENCE_SECONDS } from '../../src/app/finale.ts';
import { Interact } from '../../src/app/interact.ts';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { SPAWN, passProp } from '../../src/content/pass.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { SPOT, SpotlightClock } from '../../src/render/spotlight.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, TILES, aimAngles, ringAt, surfDist } from '../../src/sim/geom.ts';
import { BTN_USE, SRC_ANTS, applyCommand, atBell, atPass, lastSprinkleAt, neutralInput, step, sweepTile, type InputFrame, type Sim, type SimEvent } from '../../src/sim/index.ts';
import { LAST_AIM, LAST_NEAR, lastPrompt, type LastPrompt } from '../../src/ui/lastonedata.ts';
import { newSim, own } from './helpers.ts';

/** Every zone certified, everything swept but the protected sprinkle, and one tick run so that the end has begun. */
function lastOneLeft(): Sim {
  const sim = newSim();
  own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
  for (let t = 0; t < TILES && sim.s.remaining > 1; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
  expect(sim.s.remaining).toBe(1);
  step(sim, neutralInput(sim.s.p.yaw));
  expect(sim.s.lastOne).toBeGreaterThanOrEqual(0);
  sim.ev.length = 0;
  return sim;
}

/** A metre short of the protected sprinkle, aiming the tweezers at it. */
function aimAtLast(sim: Sim): InputFrame {
  const p = sim.s.p;
  const l = lastSprinkleAt(sim.world);
  p.u = l.u - 1 / ringAt(l.v);
  p.v = l.v;
  const out = [0, 0];
  aimAngles(p.u, p.v, EYE_HEIGHT, l.u, l.v, out);
  return { mf: 0, ms: 0, yaw: p.yaw, aimYaw: out[0], aimPitch: out[1], buttons: BTN_USE };
}

/** Pluck the last one; the events of that tick. */
function pluckLast(sim: Sim): SimEvent[] {
  const inp = aimAtLast(sim);
  step(sim, inp);
  const evs = [...sim.ev];
  sim.ev.length = 0;
  expect(sim.s.remaining).toBe(0);
  return evs;
}

describe('the last sprinkle, staged', () => {
  it('says when it is plucked: a cleared event after its pluck, once', () => {
    const sim = lastOneLeft();
    const evs = pluckLast(sim);
    const kinds = evs.map((e) => e.t);
    expect(kinds.filter((k) => k === 'cleared')).toHaveLength(1);
    expect(kinds.indexOf('pluck')).toBeLessThan(kinds.indexOf('cleared'));
  });

  it('offers the free ride home on Interact anywhere but the Pass, and nothing of the kind before the end', () => {
    const sim = newSim();
    const it = new Interact();
    const p = sim.s.p;
    p.u = 40 / R_MAJOR;
    p.v = 0;
    it.update(sim, 0, -0.3);
    expect(it.target?.t).not.toBe('home');
    const end = lastOneLeft();
    end.s.p.u = 40 / R_MAJOR;
    end.s.p.v = 0;
    expect(atPass(end)).toBe(false);
    it.update(end, 0, -0.3);
    expect(it.target).toEqual({ t: 'home' });
    // what it sends is the rules' ride home, and the ride ends at the Pass
    expect(applyCommand(end, { t: 'home' })).toBe(true);
    for (let i = 0; i < 60 * 30 && end.s.p.travelT > 0; i++) step(end, neutralInput(end.s.p.yaw));
    expect(atPass(end)).toBe(true);
    it.update(end, 0, -0.3);
    expect(it.target?.t).not.toBe('home');
  });

  it('offers the service bell from the end on, within the rules’ reach of it, before the ticket rail beside it', () => {
    const b = passProp('bell');
    const before = newSim();
    const it = new Interact();
    before.s.p.u = b.x / R_MAJOR;
    before.s.p.v = (b.y + 0.5) / R_TUBE;
    expect(atBell(before)).toBe(true);
    it.update(before, 0, -0.3);
    expect(it.target?.t).toBe('tickets');
    const end = lastOneLeft();
    end.s.p.u = b.x / R_MAJOR;
    end.s.p.v = (b.y + 0.5) / R_TUBE;
    it.update(end, 0, -0.3);
    expect(it.target).toEqual({ t: 'bell' });
    // out of the bell's reach it is not offered
    end.s.p.v = (b.y + b.range + 1) / R_TUBE;
    expect(atBell(end)).toBe(false);
    it.update(end, 0, -0.3);
    expect(it.target?.t).not.toBe('bell');
  });

  it('offers the bell before a nearer prop once the donut is clean, until the order is up', () => {
    const b = passProp('bell');
    const locker = passProp('locker');
    // in front of the bell, a little nearer the Supply Locker than the bell
    const at = (sim: Sim): void => {
      sim.s.p.u = b.x / R_MAJOR;
      sim.s.p.v = (b.y + 1.2) / R_TUBE;
    };
    const sim = lastOneLeft();
    const it = new Interact();
    at(sim);
    expect(atBell(sim)).toBe(true);
    const dBell = surfDist(sim.s.p.u, sim.s.p.v, b.x / R_MAJOR, b.y / R_TUBE);
    const dLocker = surfDist(sim.s.p.u, sim.s.p.v, locker.x / R_MAJOR, locker.y / R_TUBE);
    expect(dLocker).toBeLessThan(dBell);
    // one left: the nearest prop, the locker
    it.update(sim, 0, -0.3);
    expect(it.target).toEqual({ t: 'catalog' });
    // plucked: the bell
    pluckLast(sim);
    at(sim);
    it.update(sim, 0, -0.3);
    expect(it.target).toEqual({ t: 'bell' });
    // rung: the nearest again
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.s.endTick).toBeGreaterThanOrEqual(0);
    it.update(sim, 0, -0.3);
    expect(it.target).toEqual({ t: 'catalog' });
  });

  it('keeps 1.2 s of silence after the pluck, then the bell is due once, until it is rung', () => {
    const sim = lastOneLeft();
    const clock = new FinaleClock();
    clock.reset(sim);
    expect(clock.bellDue).toBe(false);
    for (const ev of pluckLast(sim)) clock.event(ev);
    expect(SILENCE_SECONDS).toBe(1.2);
    expect(clock.hush).toBe(SILENCE_SECONDS);
    let rang = 0;
    let at = -1;
    for (let f = 1; f <= 120; f++) {
      if (clock.update(1 / 60)) {
        rang++;
        at = f / 60;
      }
    }
    expect(rang).toBe(1);
    expect(at).toBeGreaterThanOrEqual(SILENCE_SECONDS - 1e-9);
    expect(at).toBeLessThan(SILENCE_SECONDS + 1 / 60 + 1e-9);
    expect(clock.hush).toBe(0);
    expect(clock.bellDue).toBe(true);
    // the bell rung: the shift has ended and nothing is due
    const b = passProp('bell');
    sim.s.p.u = b.x / R_MAJOR;
    sim.s.p.v = b.y / R_TUBE;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    for (const ev of sim.ev) clock.event(ev);
    expect(sim.s.endTick).toBeGreaterThanOrEqual(0);
    expect(clock.bellDue).toBe(false);
  });

  it('offers nothing to put down from the last one until the bell, and again on the clean donut', () => {
    const it = new Interact();
    /** Stand where the shift starts, clear of the props, with the flies and their flag owned, looking at the last one. */
    const look = (sim: Sim): void => {
      own(sim, { 'crew.flies': 1, 'crew.flag': 1 });
      const p = sim.s.p;
      p.u = SPAWN.x / R_MAJOR;
      p.v = SPAWN.y / R_TUBE;
      const l = lastSprinkleAt(sim.world);
      const out = [0, 0];
      aimAngles(p.u, p.v, EYE_HEIGHT, l.u, l.v, out);
      expect(atPass(sim)).toBe(true);
      it.update(sim, out[0], out[1] + 0.12);
    };
    const before = newSim();
    look(before);
    expect(it.target?.t).toBe('place');
    const end = lastOneLeft();
    look(end);
    expect(it.target).toBeNull();
    pluckLast(end);
    look(end);
    expect(it.target).toBeNull();
    const b = passProp('bell');
    end.s.p.u = b.x / R_MAJOR;
    end.s.p.v = b.y / R_TUBE;
    expect(applyCommand(end, { t: 'bell' })).toBe(true);
    expect(end.s.endTick).toBeGreaterThanOrEqual(0);
    look(end);
    expect(it.target?.t).toBe('place');
  });

  it('has the bell due at once, with no silence, on a save made after the pluck and before the bell', () => {
    const sim = lastOneLeft();
    pluckLast(sim);
    const clock = new FinaleClock();
    clock.reset(sim);
    expect(clock.hush).toBe(0);
    expect(clock.bellDue).toBe(true);
    expect(clock.update(1)).toBe(false);
  });
});

describe('the prompt by the last one', () => {
  const OTHERS = [TOOL_BRUSH, TOOL_SCRAPER, TOOL_VAC, TOOL_RIDE, TOOL_FAN];

  /** Stand `metres` short of the last one along its ring, `side` metres beside it; the aim at that point. */
  function standShort(sim: Sim, metres: number, side = 0): { yaw: number; pitch: number } {
    const p = sim.s.p;
    const l = lastSprinkleAt(sim.world);
    p.u = l.u - metres / ringAt(l.v);
    p.v = l.v;
    const out = [0, 0];
    aimAngles(p.u, p.v, EYE_HEIGHT, l.u, l.v + side / R_TUBE, out);
    return { yaw: out[0], pitch: out[1] };
  }

  /** With `tool` in hand, a tick run aiming along (yaw, pitch) (as the game asks after its ticks): what the prompt says. */
  function promptWith(sim: Sim, tool: number, yaw: number, pitch: number): LastPrompt {
    expect(applyCommand(sim, { t: 'tool', tool })).toBe(true);
    step(sim, { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw: yaw, aimPitch: pitch, buttons: 0 });
    return lastPrompt(sim, yaw, pitch);
  }

  /** What it says with the tweezers in hand, then with each other tool. */
  function promptsAt(sim: Sim, yaw: number, pitch: number): LastPrompt[] {
    return [TOOL_TWEEZERS, ...OTHERS].map((tool) => promptWith(sim, tool, yaw, pitch));
  }

  const PLUCK_OR_SWITCH: LastPrompt[] = ['pluck', ...OTHERS.map((): LastPrompt => 'switch')];
  const NOTHING: LastPrompt[] = [null, ...OTHERS.map((): LastPrompt => null)];

  it('says how it goes near it or with the reticle on it: pluck with the tweezers, or the key that takes them in hand', () => {
    const sim = lastOneLeft();
    own(sim, { 'brush.unlock': 1, 'scraper.unlock': 1, 'vac.unlock': 1, 'ride.unlock': 1, 'fan.unlock': 1 });
    expect(LAST_NEAR).toBe(TOOL_TUNING.tweezersReach);

    // within the tweezers' reach of it, looking the other way
    let a = standShort(sim, LAST_NEAR - 0.1);
    expect(promptsAt(sim, a.yaw + Math.PI, -0.3)).toEqual(PLUCK_OR_SWITCH);
    // a step past that, looking the other way: nothing
    a = standShort(sim, LAST_NEAR + 0.3);
    expect(promptsAt(sim, a.yaw + Math.PI, -0.3)).toEqual(NOTHING);

    // four metres off: with the reticle on it, or just beside it; nothing with the reticle well past it
    a = standShort(sim, 4);
    expect(promptsAt(sim, a.yaw, a.pitch)).toEqual(PLUCK_OR_SWITCH);
    expect(promptsAt(sim, a.yaw + Math.PI, -0.3)).toEqual(NOTHING);
    a = standShort(sim, 4, LAST_AIM - 0.2);
    expect(promptsAt(sim, a.yaw, a.pitch)).toEqual(PLUCK_OR_SWITCH);
    a = standShort(sim, 4, LAST_AIM + 0.3);
    expect(promptsAt(sim, a.yaw, a.pitch)).toEqual(NOTHING);

    // past where the tools aim, even with the reticle on it: nothing
    a = standShort(sim, TOOL_TUNING.aimMaxDist + 2);
    expect(promptsAt(sim, a.yaw, a.pitch)).toEqual(NOTHING);
    expect(sim.s.remaining).toBe(1);
  });

  it('is there where the player plucks it from, though Interact would open the Time Clock there', () => {
    const sim = lastOneLeft();
    own(sim, { 'brush.unlock': 1 });
    const inp = aimAtLast(sim);
    expect(promptWith(sim, TOOL_BRUSH, inp.aimYaw, inp.aimPitch)).toBe('switch');
    expect(promptWith(sim, TOOL_TWEEZERS, inp.aimYaw, inp.aimPitch)).toBe('pluck');
    // the Time Clock stands a step from the last one, and its reach takes in where it is plucked from
    const it = new Interact();
    it.update(sim, inp.aimYaw, inp.aimPitch);
    expect(it.target).toEqual({ t: 'clock' });
    // ... and, nearer the clock and looking at it (where the screens fixture last-tweezers stands), the same
    const c = passProp('clock');
    const [cu, cv] = [c.x / R_MAJOR, c.y / R_TUBE];
    const l = lastSprinkleAt(sim.world);
    const p = sim.s.p;
    p.u = cu + (l.u - cu) * 0.45;
    p.v = cv + (l.v - cv) * 0.45;
    const look = [0, 0];
    aimAngles(p.u, p.v, EYE_HEIGHT, cu, cv, look);
    expect(promptWith(sim, TOOL_BRUSH, look[0], look[1])).toBe('switch');
    it.update(sim, look[0], look[1]);
    expect(it.target).toEqual({ t: 'clock' });
  });

  it('says nothing before the end, or once it is plucked', () => {
    const before = newSim();
    own(before, { 'brush.unlock': 1 });
    const a = standShort(before, 1);
    expect(promptWith(before, TOOL_TWEEZERS, a.yaw, a.pitch)).toBeNull();
    expect(promptWith(before, TOOL_BRUSH, a.yaw, a.pitch)).toBeNull();

    const sim = lastOneLeft();
    own(sim, { 'brush.unlock': 1 });
    // a tool change takes a moment before the tweezers work again
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH })).toBe(true);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_TWEEZERS })).toBe(true);
    for (let i = 0; i < 20; i++) step(sim, neutralInput(sim.s.p.yaw));
    pluckLast(sim);
    const b = standShort(sim, 1);
    expect(promptWith(sim, TOOL_TWEEZERS, b.yaw, b.pitch)).toBeNull();
    expect(promptWith(sim, TOOL_BRUSH, b.yaw, b.pitch)).toBeNull();
  });
});

describe('the spotlight', () => {
  it('stays open before the end, wherever the player stands', () => {
    const sim = newSim();
    const spot = new SpotlightClock();
    spot.snap(sim, 0, 0);
    const at = lastSprinkleAt(sim.world);
    for (let i = 0; i < 120; i++) spot.update(sim, at.u, at.v, 1 / 60);
    expect(spot.share).toBe(0);
  });

  it('narrows near the last one over SPOT.narrow, closing its circle from wide to the sprinkle, and holds through the pluck', () => {
    const sim = lastOneLeft();
    const spot = new SpotlightClock();
    const at = lastSprinkleAt(sim.world);
    // far off: open
    spot.snap(sim, at.u + 40 / R_MAJOR, at.v);
    expect(spot.share).toBe(0);
    expect(spot.radius).toBe(SPOT.wide);
    // come near: it narrows, never jumping, and is fully narrowed after SPOT.narrow seconds
    const u = at.u + 3 / R_MAJOR;
    let last = 0;
    let t = 0;
    while (spot.share < 1 && t < 10) {
      spot.update(sim, u, at.v, 1 / 60);
      t += 1 / 60;
      expect(spot.share - last).toBeLessThan(0.05);
      expect(spot.share).toBeGreaterThanOrEqual(last);
      last = spot.share;
    }
    expect(t).toBeGreaterThan(SPOT.narrow - 0.05);
    expect(t).toBeLessThan(SPOT.narrow + 0.05);
    expect(spot.radius).toBeCloseTo(SPOT.radius, 9);
    // the pluck: still narrowed until the bell
    pluckLast(sim);
    expect(spot.update(sim, u, at.v, 1 / 60)).toBe(false);
    expect(spot.share).toBe(1);
  });

  it('opens again past SPOT.away (not between near and away), and after the bell', () => {
    const sim = lastOneLeft();
    const spot = new SpotlightClock();
    const at = lastSprinkleAt(sim.world);
    spot.snap(sim, at.u, at.v);
    expect(spot.share).toBe(1);
    const mid = at.u + ((SPOT.near + SPOT.away) / 2) / ringAt(at.v);
    expect(surfDist(mid, at.v, at.u, at.v)).toBeGreaterThan(SPOT.near);
    for (let i = 0; i < 300; i++) spot.update(sim, mid, at.v, 1 / 60);
    expect(spot.share).toBe(1);
    const far = at.u + (SPOT.away + 2) / ringAt(at.v);
    for (let i = 0; i < Math.ceil(SPOT.open * 60) + 2; i++) spot.update(sim, far, at.v, 1 / 60);
    expect(spot.share).toBe(0);
    // back near, then the shift ends at the bell: it opens again
    for (let i = 0; i < 200; i++) spot.update(sim, at.u, at.v, 1 / 60);
    expect(spot.share).toBe(1);
    pluckLast(sim);
    const b = passProp('bell');
    sim.s.p.u = b.x / R_MAJOR;
    sim.s.p.v = b.y / R_TUBE;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.s.endTick).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < Math.ceil(SPOT.open * 60) + 2; i++) spot.update(sim, at.u, at.v, 1 / 60);
    expect(spot.share).toBe(0);
  });
});
