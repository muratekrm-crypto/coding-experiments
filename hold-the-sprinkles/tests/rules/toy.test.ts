import { describe, expect, it } from 'vitest';
import { passProp } from '../../src/content/pass.ts';
import { TOOL_TUNING } from '../../src/content/tools.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, aimAngles, castAim, surfDist, surfaceFrame, surfacePoint, surfaceStand } from '../../src/sim/geom.ts';
import { BTN_POUR, hashState, movementOptions, step, type Sim, neutralInput } from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, newSim, run } from './helpers.ts';

describe('the toy: walk, pluck, pour', () => {
  it('casts the aim ray onto the surface and back', () => {
    const sim = newSim();
    const p = sim.s.p;
    const out = [0, 0];
    const hit = [0, 0];
    for (const [dx, dy] of [[1, 0.5], [-1.5, 1], [0.3, -2], [2.2, 0.1]]) {
      const tu = p.u + dx / R_MAJOR;
      const tv = p.v + dy / R_TUBE;
      aimAngles(p.u, p.v, EYE_HEIGHT, tu, tv, out);
      const t = castAim(p.u, p.v, EYE_HEIGHT, out[0], out[1], TOOL_TUNING.aimMaxDist, hit);
      expect(t).toBeGreaterThan(0);
      expect(surfDist(tu, tv, hit[0], hit[1])).toBeLessThan(1e-6);
    }
    // looking up at the diner hits nothing
    expect(castAim(p.u, p.v, EYE_HEIGHT, 0, 0.4, TOOL_TUNING.aimMaxDist, hit)).toBe(-1);
  });

  it('gives a place and its frame at once as it gives them one by one, to the bit', () => {
    const one = [new Float64Array(3), new Float64Array(9)];
    const both = [new Float64Array(3), new Float64Array(9)];
    for (let i = 0; i < 400; i++) {
      const u = -4 + i * 0.0337;
      const v = -2.1 + ((i * 0.617) % 4.2);
      const h = [0, 0.03, EYE_HEIGHT, 5.5][i & 3];
      surfacePoint(u, v, h, one[0]);
      surfaceFrame(u, v, one[1]);
      surfaceStand(u, v, h, both[0], both[1]);
      expect(both, `u ${u}, v ${v}, h ${h}`).toEqual(one);
    }
  });

  it('plucks one sprinkle per pluck interval into the pouch and never raises the counter', () => {
    const sim = newSim();
    const s = sim.s;
    let prev = s.remaining;
    let plucks = 0;
    for (let i = 0; i < 60 * 8; i++) {
      const inp = aimAtNearest(sim) ?? neutralInput(s.p.yaw);
      inp.buttons &= ~BTN_POUR;
      step(sim, inp);
      for (const e of sim.ev) if (e.t === 'pluck') plucks++;
      sim.ev.length = 0;
      expect(s.remaining).toBeLessThanOrEqual(prev);
      prev = s.remaining;
    }
    // 8 seconds at 2.86 plucks a second would be 22, but the pouch holds 20
    expect(plucks).toBe(20);
    expect(s.pouchN).toBe(20);
    expect(TOTAL_SPRINKLES - s.remaining).toBe(20);
    expect(s.pouchMc).toBe(20 * sim.valHand[1]);
    expect(s.money).toBe(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('stops the tool when the pouch is full and says why', () => {
    const sim = newSim();
    const cap = sim.d.pouchCap;
    let fullEvents = 0;
    for (let i = 0; i < 60 * 60 && sim.s.pouchN < cap; i++) {
      const inp = aimAtNearest(sim, i * 0.9, 0.6 + 0.2 * (i % 8));
      if (!inp) throw new Error('nothing within reach of the spawn');
      inp.buttons &= ~BTN_POUR;
      step(sim, inp);
      for (const ev of sim.ev) if (ev.t === 'pouchFull') fullEvents++;
      sim.ev.length = 0;
    }
    expect(sim.s.pouchN).toBe(cap);
    expect(fullEvents).toBe(1);
    // keep pressing at a sprinkle in reach: nothing more comes off, and each press says why
    const before = sim.s.remaining;
    const reasons: string[] = [];
    for (let i = 0; i < 240; i++) {
      const inp = aimAtNearest(sim)!;
      inp.buttons &= ~BTN_POUR;
      if (i % 40 >= 20) inp.buttons = 0; // release between presses
      step(sim, inp);
      for (const ev of sim.ev) if (ev.t === 'blocked') reasons.push(ev.why);
      sim.ev.length = 0;
    }
    expect(sim.s.remaining).toBe(before);
    expect(sim.s.pouchN).toBe(cap);
    // six presses; the first falls inside the cooldown of the pluck that filled the pouch
    expect(reasons.length).toBeGreaterThanOrEqual(5);
    expect(new Set(reasons)).toEqual(new Set(['full']));
    assertConservation(sim);
  });

  it('pours the pouch at the chute and pays as it pours', () => {
    const sim = newSim();
    const s = sim.s;
    for (let i = 0; i < 60 * 8; i++) {
      const inp = aimAtNearest(sim) ?? neutralInput(s.p.yaw);
      inp.buttons &= ~BTN_POUR;
      step(sim, inp);
    }
    sim.ev.length = 0;
    const value = s.pouchMc;
    expect(value).toBeGreaterThan(0);
    // walk to the chute
    const chute = passProp('chute');
    const out = [0, 0];
    let ended = false;
    let sawPartial = false;
    for (let i = 0; i < 60 * 10 && !ended; i++) {
      aimAngles(s.p.u, s.p.v, EYE_HEIGHT, chute.x / R_MAJOR, chute.y / R_TUBE, out);
      const far = surfDist(s.p.u, s.p.v, chute.x / R_MAJOR, chute.y / R_TUBE) > 1.0;
      step(sim, { mf: far ? 1 : 0, ms: 0, yaw: out[0], aimYaw: out[0], aimPitch: -0.5, buttons: BTN_POUR });
      if (s.money > 0 && s.pouchN > 0) sawPartial = true;
      for (const e of sim.ev) {
        if (e.t === 'pourEnd') {
          ended = true;
          expect(e.n).toBe(20);
          expect(e.mc).toBe(value);
        }
      }
      sim.ev.length = 0;
    }
    expect(ended).toBe(true);
    expect(sawPartial).toBe(true); // money arrives as it pours, not in one lump
    expect(s.pouchN).toBe(0);
    expect(s.pouchMc).toBe(0);
    // the pour, and the tips of the tutorial's order tickets (pluck ten; pour them), paid on top
    expect(s.money - s.tipsMc).toBe(value);
    expect(s.earned - s.tipsMc).toBe(value);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('returns to the start after a full loop around the ring, and around the tube with the edge stop off', () => {
    const sim = newSim();
    const p = sim.s.p;
    p.u = 1.0;
    p.v = 0.3;
    const u0 = p.u;
    const v0 = p.v;
    // around the ring: heading +u, constant speed, until u wraps once
    let wrapped = false;
    let ticks = 0;
    let last = p.u;
    while (!(wrapped && p.u >= u0) && ticks < 60 * 600) {
      run(sim, 1, { mf: 1, yaw: 0 });
      if (p.u < last) wrapped = true;
      last = p.u;
      ticks++;
    }
    expect(wrapped).toBe(true);
    expect(p.v).toBe(v0); // no drift across the lane
    expect(p.yaw).toBe(0); // no accumulated turn
    expect(Math.abs(p.u - u0)).toBeLessThan((5 / 60 / 150) * 1.5); // within one step of the start
    // around the tube
    movementOptions.edgeStop = false;
    try {
      p.u = 2.0;
      p.v = 0.1;
      p.ve = 0;
      p.vs = 0;
      let wrapsV = 0;
      let lastV = p.v;
      ticks = 0;
      while (!(wrapsV === 1 && p.v >= 0.1) && ticks < 60 * 200) {
        run(sim, 1, { mf: 1, yaw: Math.PI / 2 });
        if (p.v < lastV) wrapsV++;
        lastV = p.v;
        ticks++;
      }
      expect(wrapsV).toBe(1);
      expect(Math.abs(p.u - 2.0)).toBeLessThan(1e-12); // no drift along the ring
      expect(Math.abs(p.yaw - Math.PI / 2)).toBeLessThan(1e-12);
      expect(Math.abs(p.v - 0.1)).toBeLessThan((5 / 60 / R_TUBE) * 1.5);
    } finally {
      movementOptions.edgeStop = true;
    }
  });

  it('stops softly at the frosting edge', () => {
    const sim = newSim();
    const p = sim.s.p;
    p.v = 1.9;
    run(sim, 60 * 3, { mf: 1, yaw: Math.PI / 2 });
    expect(p.v).toBeLessThan(110 * (Math.PI / 180));
    expect(p.vs).toBe(0);
  });

  it('reaches the same state hash from the same seed and inputs', () => {
    const a = newSim();
    const b = newSim();
    const script = (sim: Sim): void => {
      for (let i = 0; i < 600; i++) {
        const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
        inp.mf = i % 90 < 20 ? 1 : 0;
        inp.yaw = (i % 400) * 0.01;
        step(sim, inp);
      }
    };
    script(a);
    script(b);
    expect(hashState(a.s)).toBe(hashState(b.s));
    step(b, neutralInput(0.5));
    expect(hashState(a.s)).not.toBe(hashState(b.s));
  });
});
