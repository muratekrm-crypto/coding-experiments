// Take-off performance and the runway line hold: a player using only throttle + pitch must get
// airborne near Vr and stay within ±15 m of the centreline, also in an 8 kt crosswind.
import { describe, it, expect } from 'vitest';
import { makeSim, scriptedTakeoff } from './test-helpers.js';

const IDS = ['c172', 'b737', 'fa18'];
// ground roll to lift-off (m); the 737 is also checked on the regulatory distance to 35 ft
const ROLL = { c172: [250, 450], b737: [1100, 1700], fa18: [200, 600] };
const TOD35 = { b737: [1500, 2500] };
const LOF_ABOVE_VR = { c172: [-3, 12], b737: [-3, 15], fa18: [-3, 25] }; // kt

describe('take-off with throttle + pitch only', () => {
  for (const id of IDS) {
    it(`${id}: calm-air take-off roll and lift-off near Vr`, () => {
      const ctx = makeSim(id);
      const r = scriptedTakeoff(ctx);
      expect(r.crashed).toBe(false);
      expect(r.liftoff).toBeTruthy();
      const vr = ctx.config.vSpeeds.vr;
      console.log(
        `[takeoff] ${id}: ground roll ${r.liftoff.dist.toFixed(0)} m, lift-off ${r.liftoff.ias.toFixed(1)} kt (Vr ${vr}), to 35 ft ${r.distance35ft?.toFixed(0)} m`,
      );
      expect(r.liftoff.dist).toBeGreaterThanOrEqual(ROLL[id][0]);
      expect(r.liftoff.dist).toBeLessThanOrEqual(ROLL[id][1]);
      if (TOD35[id]) {
        expect(r.distance35ft).toBeGreaterThanOrEqual(TOD35[id][0]);
        expect(r.distance35ft).toBeLessThanOrEqual(TOD35[id][1]);
      }
      expect(r.liftoff.ias - vr).toBeGreaterThanOrEqual(LOF_ABOVE_VR[id][0]);
      expect(r.liftoff.ias - vr).toBeLessThanOrEqual(LOF_ABOVE_VR[id][1]);
      expect(ctx.sim.state.scraping).toBe(false);
    });

    for (const from of [90, 270]) {
      it(`${id}: runway heading hold keeps ±15 m through lift-off in an 8 kt crosswind from ${from}° (no rudder)`, () => {
        const ctx = makeSim(id, { wind: { speedKt: 8, fromDeg: from } });
        const r = scriptedTakeoff(ctx);
        expect(r.crashed).toBe(false);
        expect(r.liftoff).toBeTruthy();
        console.log(`[crosswind] ${id} from ${from}°: max centreline error ${r.maxLateral.toFixed(2)} m`);
        expect(r.maxLateral).toBeLessThan(15);
      });
    }
  }

  it('the Hornet afterburner lights only above 95 % throttle', () => {
    const ctx = makeSim('fa18');
    const { sim, controls } = ctx;
    controls.parkingBrake = true;
    controls.throttle = 0.94;
    for (let i = 0; i < 600; i++) sim.update(1 / 60, controls);
    expect(sim.state.afterburner).toBe(0);
    const dry = sim.state.thrust;
    controls.throttle = 1;
    for (let i = 0; i < 300; i++) sim.update(1 / 60, controls);
    expect(sim.state.afterburner).toBeGreaterThan(0.95);
    expect(sim.state.thrust).toBeGreaterThan(dry * 1.5);
    expect(sim.state.engineRpm).toBeGreaterThan(0.95);
  });

  it('jet engines spool up with a lag; the prop engine responds quickly', () => {
    for (const [id, maxT] of [['b737', 9], ['c172', 1.5]]) {
      const { sim, controls } = makeSim(id);
      controls.parkingBrake = true;
      controls.throttle = 1;
      let t90 = null;
      for (let i = 0; i < 900 && t90 == null; i++) {
        sim.update(1 / 60, controls);
        const full = id === 'b737' ? 0.9 * 239000 : 0.9 * 2200;
        if (sim.state.thrust >= full) t90 = (i + 1) / 60;
      }
      expect(t90).not.toBeNull();
      expect(t90).toBeLessThan(maxT);
      if (id === 'b737') expect(t90).toBeGreaterThan(3);
    }
  });
});
