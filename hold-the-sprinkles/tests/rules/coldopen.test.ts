// A new shift's cold open (docs/SPEC.md, "Onboarding"; content/coldopen.ts, app/coldopen.ts,
// render/coldopen.ts) and where control begins (ONB-001, ONB-002). The browser half is
// tests/e2e/coldopen.spec.ts.

import { describe, expect, it } from 'vitest';
import { COLD_OPEN, COLD_OPEN_CALM, coldTimeline, type ColdTimeline } from '../../src/content/coldopen.ts';
import { PASS_PROPS, PLAYER_RADIUS, SPAWN, passProp } from '../../src/content/pass.ts';
import { HOUSE_SEED, WORLD_GEN } from '../../src/content/zones.ts';
import { COLD_DONE, COLD_HAND, COLD_LIFT, COLD_PRINT, COLD_STAMP, COLD_TALLY, ColdOpenClock, coldCount, coldFade } from '../../src/app/coldopen.ts';
import { coldCamera, eyesShot, newColdPose, orderPoint } from '../../src/render/coldopen.ts';
import { ViewShake } from '../../src/render/shake.ts';
import { EYE_HEIGHT, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, colOf, rowOf, slotHash, slotU, slotV, surfDist, surfaceFrame, surfacePoint } from '../../src/sim/geom.ts';
import { generateWorld } from '../../src/sim/worldgen.ts';

const DEG = Math.PI / 180;
/** The brief's limit on the cold open, seconds. */
const LIMIT = 20;
/** One step of a walking adult, metres: the nearest sprinkles are at most this far from where control begins. */
const STEP = 0.8;

/** The camera at t, as the renderer places it (render/coldopen.ts), with no jolt. */
function poseAt(t: number, line: ColdTimeline, reduced: boolean): { pos: number[]; fwd: number[]; up: number[] } {
  const q = newColdPose();
  coldCamera(t, line, reduced, 0, q);
  return { pos: [...q.pos], fwd: [...q.fwd], up: [...q.up] };
}

const dist = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Height of a world point over the Pass's patch of frosting (its normal there is +y). */
function heightOverPass(p: number[]): number {
  const g = new Float64Array(3);
  surfacePoint(0, 0, 0, g);
  return p[1] - g[1];
}

/** The first frame of control as render/renderer.ts placeCamera draws it: eye over the spawn, forward and up from yaw and pitch. */
function controlView(): { pos: number[]; fwd: number[]; up: number[]; right: number[] } {
  const u = SPAWN.x / R_MAJOR;
  const v = SPAWN.y / R_TUBE;
  const f = new Float64Array(9);
  surfaceFrame(u, v, f);
  const e = new Float64Array(3);
  surfacePoint(u, v, EYE_HEIGHT, e);
  const cy = Math.cos(SPAWN.yaw);
  const sy = Math.sin(SPAWN.yaw);
  const cp = Math.cos(SPAWN.pitch);
  const sp = Math.sin(SPAWN.pitch);
  const fl = [0, 1, 2].map((i) => cy * f[i] + sy * f[3 + i]);
  return {
    pos: [...e],
    fwd: [0, 1, 2].map((i) => cp * fl[i] + sp * f[6 + i]),
    up: [0, 1, 2].map((i) => -sp * fl[i] + cp * f[6 + i]),
    right: [0, 1, 2].map((i) => sy * f[i] - cy * f[3 + i]),
  };
}

/** Where a world point is in that view: angles from the middle, right and up, radians (null behind the eye). */
function inView(view: ReturnType<typeof controlView>, p: number[]): { x: number; y: number } | null {
  const d = [p[0] - view.pos[0], p[1] - view.pos[1], p[2] - view.pos[2]];
  const z = d[0] * view.fwd[0] + d[1] * view.fwd[1] + d[2] * view.fwd[2];
  if (z <= 0) return null;
  const x = d[0] * view.right[0] + d[1] * view.right[1] + d[2] * view.right[2];
  const y = d[0] * view.up[0] + d[1] * view.up[1] + d[2] * view.up[2];
  return { x: Math.atan2(x, z), y: Math.atan2(y, z) };
}

describe('the cold open (ONB-001)', () => {
  it('is at most 20 seconds either way, and its steps come in the brief order: ticket, stamp, lift with the counter, tweezers', () => {
    for (const line of [COLD_OPEN, COLD_OPEN_CALM]) {
      expect(line.end).toBeLessThanOrEqual(LIMIT);
      expect(line.print[0]).toBeLessThan(line.print[1]);
      expect(line.print[1]).toBeLessThanOrEqual(line.stamp[0]);
      expect(line.stamp[1]).toBeLessThanOrEqual(line.lift[0]);
      // the counter rolls while the camera lifts to show the donut
      expect(line.count[0]).toBeGreaterThanOrEqual(line.lift[0]);
      expect(line.count[1]).toBeLessThanOrEqual(line.down[0]);
      expect(line.lift[1]).toBeLessThanOrEqual(line.down[0]);
      expect(line.hand[1]).toBeLessThanOrEqual(line.end);
      expect(line.down[1]).toBeLessThanOrEqual(line.end);
    }
    expect(COLD_OPEN.end).toBe(11);
    expect(COLD_OPEN_CALM.end).toBeLessThan(COLD_OPEN.end);
  });

  it('beats once each, in order, on display time; the counter ticks as its leading wheels turn over', () => {
    for (const reduced of [false, true]) {
      const c = new ColdOpenClock();
      c.start(reduced, false);
      const seen: [number, number][] = [];
      let tallies = 0;
      for (let i = 0; i < 2000 && c.active; i++) {
        const b = c.update(1 / 60);
        for (const bit of [COLD_PRINT, COLD_STAMP, COLD_LIFT, COLD_HAND, COLD_DONE]) if (b & bit) seen.push([bit, c.t]);
        if (b & COLD_TALLY) tallies++;
        if (b & COLD_DONE) c.stop();
      }
      const order = seen.map(([bit]) => bit);
      expect(order).toEqual(reduced ? [COLD_PRINT, COLD_STAMP, COLD_HAND, COLD_DONE] : [COLD_PRINT, COLD_STAMP, COLD_LIFT, COLD_HAND, COLD_DONE]);
      expect(seen[seen.length - 1][1]).toBeCloseTo(coldTimeline(reduced).end, 1);
      // one tick for each million, at most one a frame
      expect(tallies).toBeGreaterThan(15);
      expect(tallies).toBeLessThanOrEqual(31);
    }
  });

  it('rolls the counter up from 0 to exactly 31,415,926, never back, quickly at first', () => {
    const line = COLD_OPEN;
    let last = -1;
    for (let t = 0; t <= line.end; t += 1 / 60) {
      const n = coldCount(t, line);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(last);
      expect(n).toBeLessThanOrEqual(TOTAL_SPRINKLES);
      last = n;
    }
    expect(coldCount(line.count[0], line)).toBe(0);
    expect(coldCount(line.count[1], line)).toBe(TOTAL_SPRINKLES);
    const mid = (line.count[0] + line.count[1]) / 2;
    expect(coldCount(mid, line)).toBeGreaterThan(TOTAL_SPRINKLES * 0.8);
  });

  it('flies the camera with the motion on: from the ticket, up over the Pass to show the donut, and smoothly down to the eyes control begins with', () => {
    const line = COLD_OPEN;
    const start = poseAt(0, line, false);
    // in front of the order, half a metre or so, looking at it
    const ticket = new Float64Array(3);
    orderPoint(0.022, 0, 1.37, ticket);
    expect(dist(start.pos, [...ticket])).toBeGreaterThan(0.45);
    expect(dist(start.pos, [...ticket])).toBeLessThan(0.65);
    const toTicket = [ticket[0] - start.pos[0], ticket[1] - start.pos[1], ticket[2] - start.pos[2]];
    const l = Math.hypot(...toTicket);
    expect((toTicket[0] * start.fwd[0] + toTicket[1] * start.fwd[1] + toTicket[2] * start.fwd[2]) / l).toBeGreaterThan(0.99);
    // it lifts: tens of metres over the Pass at the top
    let top = 0;
    let fastest = 0;
    let turn = 0;
    let prev = start;
    for (let t = 1 / 60; t <= line.end; t += 1 / 60) {
      const p = poseAt(t, line, false);
      top = Math.max(top, heightOverPass(p.pos));
      fastest = Math.max(fastest, dist(p.pos, prev.pos));
      turn = Math.max(turn, Math.acos(Math.min(1, p.fwd[0] * prev.fwd[0] + p.fwd[1] * prev.fwd[1] + p.fwd[2] * prev.fwd[2])));
      prev = p;
    }
    expect(top).toBeGreaterThan(40);
    // smooth: no jump between two frames at 60 a second (under a metre and 3 degrees, the lift's steepest)
    expect(fastest).toBeLessThan(1);
    expect(turn).toBeLessThan(3 * DEG);
    // and it ends exactly on the first frame of control
    const end = poseAt(line.end, line, false);
    const ctl = controlView();
    expect(dist(end.pos, ctl.pos)).toBeLessThan(1e-6);
    for (let i = 0; i < 3; i++) {
      expect(end.fwd[i]).toBeCloseTo(ctl.fwd[i], 9);
      expect(end.up[i]).toBeCloseTo(ctl.up[i], 9);
    }
    const eyes = { pos: new Float64Array(3), fwd: new Float64Array(3) };
    eyesShot(eyes);
    expect(dist([...eyes.pos], ctl.pos)).toBeLessThan(1e-9);
  });

  it('with reduced motion never moves the camera smoothly: three still shots, cut in the middle of two plain fades', () => {
    const line = COLD_OPEN_CALM;
    const cuts: number[] = [];
    let prev = poseAt(0, line, true);
    for (let t = 1 / 60; t <= line.end + 1e-9; t += 1 / 60) {
      const p = poseAt(t, line, true);
      if (dist(p.pos, prev.pos) > 1e-9 || dist(p.fwd, prev.fwd) > 1e-9) cuts.push(t);
      prev = p;
    }
    expect(cuts.length).toBe(2);
    const mid1 = (line.lift[0] + line.lift[1]) / 2;
    const mid2 = (line.down[0] + line.down[1]) / 2;
    expect(Math.abs(cuts[0] - mid1)).toBeLessThan(1 / 30);
    expect(Math.abs(cuts[1] - mid2)).toBeLessThan(1 / 30);
    // the picture is black at each cut, and the fades take 0.4 s each way (one swing down and back: one
    // flash in the threshold's terms at most, under its three a second)
    expect(coldFade(mid1, line, true)).toBeCloseTo(1, 5);
    expect(coldFade(mid2, line, true)).toBeCloseTo(1, 5);
    expect(coldFade(line.lift[0] - 0.01, line, true)).toBe(0);
    expect(coldFade(line.lift[1] + 0.01, line, true)).toBe(0);
    // with the motion on, nothing fades but the start
    expect(coldFade(mid1, COLD_OPEN, false)).toBe(0);
    // the last shot is the first frame of control
    expect(dist(poseAt(line.end, line, true).pos, controlView().pos)).toBeLessThan(1e-6);
  });

  it('keeps the comfort settings: no flash with reduce flashing, no jolt with reduced motion or no shake', () => {
    const peak = (reduced: boolean, calm: boolean, shake: number): { flash: number; jolt: number; hand: number[] } => {
      const c = new ColdOpenClock();
      c.start(reduced, calm);
      // the jolt reaches the view through the one place every shake passes (render/shake.ts)
      const view = new ViewShake();
      view.setPercent(shake);
      let flash = 0;
      let jolt = 0;
      const hand: number[] = [];
      for (let i = 0; i < 2000 && c.active; i++) {
        if (c.update(1 / 60) & COLD_DONE) break;
        flash = Math.max(flash, c.view.flash);
        jolt = Math.max(jolt, Math.abs(view.scale(c.view.jolt)));
        hand.push(c.view.hand);
      }
      return { flash, jolt, hand };
    };
    const full = peak(false, false, 100);
    expect(full.flash).toBe(1);
    expect(full.jolt).toBeGreaterThan(0.005);
    expect(peak(false, true, 100).flash).toBe(0);
    expect(peak(true, false, 100).jolt).toBe(0);
    expect(peak(false, false, 0).jolt).toBe(0);
    expect(peak(false, false, 50).jolt).toBeCloseTo(full.jolt / 2, 5);
    // the tweezers come up into the hand over a few frames; with reduced motion they are simply there
    expect(full.hand.filter((h) => h > 0 && h < 1).length).toBeGreaterThan(10);
    expect(peak(true, false, 100).hand.filter((h) => h > 0 && h < 1).length).toBe(0);
  });

  it('stops at once when skipped, and beats no more', () => {
    const c = new ColdOpenClock();
    c.start(false, false);
    c.update(1.5);
    expect(c.active).toBe(true);
    c.stop();
    expect(c.active).toBe(false);
    expect(c.update(20)).toBe(0);
    expect(c.fade).toBe(0);
  });
});

describe('control begins at the Pass (ONB-002)', () => {
  const world = generateWorld(HOUSE_SEED);
  const su = SPAWN.x / R_MAJOR;
  const sv = SPAWN.y / R_TUBE;

  it('one step from the nearest sprinkles', () => {
    let nearest = Infinity;
    const c0 = colOf(su);
    const r0 = rowOf(sv);
    for (let dr = -40; dr <= 40; dr++) {
      for (let dc = -40; dc <= 40; dc++) {
        const cell = ((r0 + dr) << GU_SHIFT) | ((c0 + dc) & GU_MASK);
        const m = world.orig[cell];
        if (!m) continue;
        for (let k = 0; k < 16; k++) {
          if (!(m & (1 << k))) continue;
          const h = slotHash(cell, k);
          nearest = Math.min(nearest, surfDist(su, sv, slotU(cell, k, h), slotV(cell, k, h)));
        }
      }
    }
    console.log(`nearest sprinkle ${nearest.toFixed(3)} m from where control begins (the pad's edge ${(WORLD_GEN.padRadius - Math.hypot(SPAWN.x, SPAWN.y)).toFixed(3)} m)`);
    expect(nearest).toBeGreaterThan(PLAYER_RADIUS);
    expect(nearest).toBeLessThanOrEqual(STEP);
  });

  it('with the chute and the Supply Locker in view, at 1280 x 800 and the default field of view (80 degrees across)', () => {
    const view = controlView();
    const halfX = 40 * DEG;
    const halfY = Math.atan(Math.tan(halfX) / (1280 / 800));
    for (const id of ['chute', 'locker'] as const) {
      const prop = passProp(id);
      // its middle at waist height, and the share of its footprint (a ring round it, low and high) in view
      const at = new Float64Array(3);
      surfacePoint(prop.x / R_MAJOR, prop.y / R_TUBE, 0.9, at);
      const mid = inView(view, [...at]);
      expect(mid, `${id} is behind the eye`).not.toBeNull();
      expect(Math.abs(mid!.x), `${id} across`).toBeLessThan(halfX * 0.9);
      expect(Math.abs(mid!.y), `${id} up or down`).toBeLessThan(halfY * 0.9);
      let n = 0;
      let seen = 0;
      const r = prop.radius + prop.half;
      for (let a = 0; a < 360; a += 15) {
        for (const z of [0.2, 1.0]) {
          surfacePoint((prop.x + r * Math.cos(a * DEG)) / R_MAJOR, (prop.y + r * Math.sin(a * DEG)) / R_TUBE, z, at);
          const q = inView(view, [...at]);
          n++;
          if (q && Math.abs(q.x) < halfX && Math.abs(q.y) < halfY) seen++;
        }
      }
      console.log(`${id}: ${(mid!.x / DEG).toFixed(1)} degrees across, ${(mid!.y / DEG).toFixed(1)} up; ${seen} of ${n} points round it in view`);
      expect(seen / n, `${id}: share of it in view`).toBeGreaterThan(0.75);
    }
    // the props stand where the pad leaves them clear (D18): nothing between the eye and the two
    expect(PASS_PROPS.length).toBeGreaterThan(2);
  });
});
