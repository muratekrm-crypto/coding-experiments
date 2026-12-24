// The ending in time (src/app/ending.ts; the timeline is content/ending.ts):
// one clock for the hand and the plate, the sound, the last ticket and the
// receipt. Each beat falls once, in order, in the frame that crosses it; a
// game loaded after its ending has its ticket up and nothing to stage.

import { describe, expect, it } from 'vitest';
import { BEAT_DOWN, BEAT_LIFT, BEAT_RECEIPT, BEAT_TICKET, EndingClock } from '../../src/app/ending.ts';
import { ENDING_SHOW, LOOK_UP, PLATE_HAND } from '../../src/content/ending.ts';
import { PLATE_R } from '../../src/render/backdrop.ts';
import { handAway, handScale, plateLift, plateTurn, rimAhead } from '../../src/render/ending.ts';
import { R_MAJOR } from '../../src/sim/geom.ts';
import { newSim } from './helpers.ts';

describe('the ending, in time', () => {
  it('runs its beats in the order the brief tells them: the hand comes, the plate goes up and down, the hand goes, the ticket, the receipt', () => {
    const S = ENDING_SHOW;
    expect(S.reachIn).toBeGreaterThan(0);
    expect(S.grip).toBeGreaterThan(S.reachIn);
    expect(S.lift).toBeGreaterThanOrEqual(S.grip);
    expect(S.up).toBeGreaterThan(S.lift);
    expect(S.lower).toBeGreaterThan(S.up);
    expect(S.down).toBeGreaterThan(S.lower);
    expect(S.letGo).toBeGreaterThanOrEqual(S.down);
    expect(S.gone).toBeGreaterThan(S.letGo);
    expect(S.ticket).toBeGreaterThan(S.down);
    expect(S.receipt).toBeGreaterThan(S.ticket);
  });

  it('waits for the bell, then lets each beat fall once, in the frame that crosses it', () => {
    const c = new EndingClock();
    c.reset(newSim());
    expect(c.t).toBe(-1);
    expect(c.staging).toBe(false);
    expect(c.update(1, 0)).toBe(0);
    expect(c.ticket).toBe(false);
    c.event({ t: 'ending', review: 4 });
    expect(c.staging).toBe(true);
    const seen: [number, number][] = [];
    for (let i = 0; i < 60 * 20; i++) {
      const beats = c.update(1 / 60, 0);
      if (beats !== 0) seen.push([beats, c.t]);
    }
    expect(seen.map((b) => b[0])).toEqual([BEAT_LIFT, BEAT_DOWN, BEAT_TICKET, BEAT_RECEIPT]);
    expect(seen[0][1]).toBeCloseTo(ENDING_SHOW.lift, 1);
    expect(seen[2][1]).toBeCloseTo(ENDING_SHOW.ticket, 1);
    expect(c.ticket).toBe(true);
    expect(c.staging).toBe(false);
    expect(c.takeReceipt()).toBe(true);
    expect(c.takeReceipt()).toBe(false);
  });

  it('gives every beat crossed in one long frame together; a stopped world holds it', () => {
    const c = new EndingClock();
    c.event({ t: 'ending', review: 5 });
    expect(c.update(0, 0)).toBe(0);
    expect(c.update(ENDING_SHOW.ticket, 0)).toBe(BEAT_LIFT | BEAT_DOWN | BEAT_TICKET);
    expect(c.receiptDue).toBe(false);
    expect(c.update(5, 0)).toBe(BEAT_RECEIPT);
    expect(c.receiptDue).toBe(true);
  });

  it('holds the hand off for whoever looks down at the bell: until the view comes up, or for ten seconds, and not twice (D554)', () => {
    const { reachIn } = ENDING_SHOW;
    const down = LOOK_UP.pitch - 0.2;
    const c = new EndingClock();
    c.event({ t: 'ending', review: 4 });
    for (let i = 0; i < 60 * 4; i++) expect(c.update(1 / 60, down)).toBe(0);
    expect(c.t).toBe(reachIn);
    expect(c.waiting).toBe(true);
    expect(c.staging).toBe(true);
    // (the confetti, thrown at the bell, falls on meanwhile)
    expect(c.sinceBell).toBeCloseTo(4, 6);
    // a stopped world changes nothing about that
    c.update(0, 0);
    expect(c.waiting).toBe(true);
    // the eyes up: it goes on, and looking down again does not stop it
    c.update(0.1, LOOK_UP.pitch);
    expect(c.waiting).toBe(false);
    expect(c.t).toBeCloseTo(reachIn + 0.1, 9);
    c.update(0.5, down);
    expect(c.waiting).toBe(false);
    expect(c.t).toBeCloseTo(reachIn + 0.6, 9);
    expect(c.sinceBell).toBeCloseTo(4.6, 6);
    // never looked up: it comes all the same, and every beat falls once
    for (const fps of [10, 60]) {
      const d = new EndingClock();
      d.event({ t: 'ending', review: 4 });
      let secs = 0;
      while (d.t <= reachIn && secs < 60) {
        d.update(1 / fps, down);
        secs += 1 / fps;
      }
      expect(secs, `at ${fps} frames a second`).toBeGreaterThan(reachIn + LOOK_UP.most);
      expect(secs, `at ${fps} frames a second`).toBeLessThan(reachIn + LOOK_UP.most + 2.1 / fps);
      expect(d.waiting).toBe(false);
      expect(d.update(60, down)).toBe(BEAT_LIFT | BEAT_DOWN | BEAT_TICKET | BEAT_RECEIPT);
      // a Second Helping's ending waits again
      d.event({ t: 'ending', review: 4 });
      d.update(reachIn + 1, down);
      expect(d.waiting).toBe(true);
    }
  });

  it('stages nothing for a game loaded after its ending: the ticket is up and no receipt is pushed at the player', () => {
    const sim = newSim();
    sim.s.endTick = 1234;
    const c = new EndingClock();
    c.reset(sim);
    expect(c.ticket).toBe(true);
    expect(c.staging).toBe(false);
    expect(c.update(60, 0)).toBe(0);
    expect(c.takeReceipt()).toBe(false);
    // and another game afterwards starts from nothing
    c.reset(newSim());
    expect(c.ticket).toBe(false);
    expect(c.t).toBe(-1);
  });
});

describe('the giant hand and the plate', () => {
  const S = ENDING_SHOW;
  const times = (a: number, b: number, n = 200): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

  it('comes down, holds the rim the whole time the plate is up, and goes back up out of sight', () => {
    expect(handAway(-1)).toBe(1);
    expect(handAway(S.reachIn - 0.01)).toBe(1);
    expect(handAway(Infinity)).toBe(1);
    expect(handAway(S.gone)).toBe(1);
    let prev = 1;
    for (const t of times(S.reachIn, S.grip)) {
      expect(handAway(t)).toBeLessThanOrEqual(prev);
      prev = handAway(t);
    }
    for (const t of times(S.grip, S.letGo)) expect(handAway(t)).toBe(0);
    prev = 0;
    for (const t of times(S.letGo, S.gone - 1e-6)) {
      expect(handAway(t)).toBeGreaterThanOrEqual(prev);
      prev = handAway(t);
    }
    // the plate is only ever up in the hand
    for (const t of times(0, S.gone + 1, 2000)) if (plateLift(t) > 0) expect(handAway(t)).toBe(0);
  });

  it('lifts the plate smoothly, turns it out and back while it is up, and sets it down where it was', () => {
    expect(plateLift(S.lift)).toBe(0);
    expect(plateLift(S.down)).toBe(0);
    expect(plateLift(Infinity)).toBe(0);
    expect(plateLift(-1)).toBe(0);
    for (const t of times(S.up, S.lower - 1e-9)) expect(plateLift(t)).toBe(1);
    // no jumps: a frame moves it a little at most
    for (const t of times(0, S.gone, 4000)) {
      expect(Math.abs(plateLift(t + 1 / 60) - plateLift(t))).toBeLessThan(0.05);
      expect(Math.abs(plateTurn(t + 1 / 60) - plateTurn(t))).toBeLessThan(0.05);
    }
    expect(plateTurn(S.up)).toBeCloseTo(0, 9);
    expect(plateTurn((S.up + S.lower) / 2)).toBeCloseTo(1, 9);
    expect(plateTurn(S.lower)).toBe(0);
  });

  it('takes hold of the rim on the side the player faces', () => {
    // from the Pass, looking out and looking in across the hole
    const out = rimAhead(R_MAJOR, 0, 1, 0);
    expect(out[0]).toBeCloseTo(PLATE_R, 6);
    expect(out[1]).toBeCloseTo(0, 6);
    const across = rimAhead(R_MAJOR, 0, -1, 0);
    expect(across[0]).toBeCloseTo(-PLATE_R, 6);
    for (let a = 0; a < 2 * Math.PI; a += 0.37) {
      const [x, z] = rimAhead(R_MAJOR * 0.7, 40, Math.cos(a), Math.sin(a));
      expect(Math.hypot(x, z)).toBeCloseTo(PLATE_R, 6);
      // ahead, not behind
      expect((x - R_MAJOR * 0.7) * Math.cos(a) + (z - 40) * Math.sin(a)).toBeGreaterThan(0);
    }
  });

  it('is as big as it was made to be across the hole from the Pass, and less for a rim close by, never under its least share', () => {
    expect(handScale(R_MAJOR + PLATE_R)).toBe(PLATE_HAND.scale);
    // out from the Pass the rim is 149 m off: the least share
    const near = handScale(PLATE_R - R_MAJOR);
    expect(near).toBeCloseTo(PLATE_HAND.scale * PLATE_HAND.nearest, 2);
    expect(near).toBeGreaterThanOrEqual(1 - 0.02);
    expect(handScale(0)).toBe(near);
    // in step with the distance between, and never smaller farther off
    let last = 0;
    for (let d = 0; d <= 600; d += 5) {
      const k = handScale(d);
      expect(k).toBeGreaterThanOrEqual(last);
      expect(k).toBeLessThanOrEqual(PLATE_HAND.scale);
      last = k;
    }
    expect(handScale((R_MAJOR + PLATE_R) * 0.75)).toBeCloseTo(PLATE_HAND.scale * 0.75, 2);
  });
});
