// Flight-model behaviour tests on a mock flat world (runway, water, one obstacle).
// Run: npx vitest run src/flight
import { describe, it, expect, vi, afterEach } from 'vitest';

// physics-heavy scenarios: generous timeouts (the CPU is shared with other jobs)
vi.setConfig({ testTimeout: 60000 });
// these scenarios are long synchronous loops: hand the event loop back to Vitest between tests
// (on a loaded CPU its worker RPC times out when a whole file runs without a macrotask break)
afterEach(() => new Promise((resolve) => setTimeout(resolve, 0)));
import { AIRCRAFT, createFlightSim, ditchReason } from './index.js';
import { createMockWorld } from './testing/mock-world.js';
import { isa } from './atmosphere.js';
import { makeSim, runwaySpawn, neutralControls, run, takeoff, crossTrack, alongTrack, KT, FPM, DEG, clamp } from './testing/harness.js';

const IDS = ['c172', 'b737', 'fa18'];

describe('aircraft configs', () => {
  it('have the contract fields with realistic numbers', () => {
    for (const id of IDS) {
      const c = AIRCRAFT[id];
      expect(c.id).toBe(id);
      expect(typeof c.name).toBe('string');
      expect(c.description.tr.length).toBeGreaterThan(20);
      expect(c.description.en.length).toBeGreaterThan(20);
      expect(['piston', 'jet']).toContain(c.engine);
      expect(c.engineCount).toBeGreaterThanOrEqual(1);
      expect(c.gearHeight).toBeGreaterThan(0.5);
      expect(c.wingspan).toBeGreaterThan(5);
      expect(c.length).toBeGreaterThan(5);
      expect(c.cockpitEye).toHaveLength(3);
      for (const k of ['vr', 'vref', 'vne', 'stall', 'stallClean']) expect(c.vSpeeds[k]).toBeGreaterThan(0);
      expect(c.vSpeeds.stall).toBeLessThan(c.vSpeeds.stallClean);
      expect(c.flapDetents[0]).toBe(0);
      expect(typeof c.retractableGear).toBe('boolean');
      expect(c.gear.wheels.length).toBe(3);
      for (const w of c.gear.wheels) for (const k of ['x', 'y', 'z']) expect(Number.isFinite(w[k])).toBe(true);
      // the computed 1 g stall speeds match the advertised ones (±3 kt)
      expect(Math.abs(c.stallSpeeds[0] - c.vSpeeds.stallClean)).toBeLessThan(3);
      expect(Math.abs(c.stallSpeeds[c.stallSpeeds.length - 1] - c.vSpeeds.stall)).toBeLessThan(3);
    }
    const c172 = AIRCRAFT.c172;
    expect(c172.mass).toBe(1111);
    expect(c172.wingArea).toBeCloseTo(16.2);
    expect(c172.wingspan).toBeCloseTo(11.0);
    expect(c172.engine).toBe('piston');
    expect(c172.vSpeeds).toMatchObject({ stall: 40, stallClean: 48, vr: 55 });
    expect(c172.retractableGear).toBe(false);
    const b737 = AIRCRAFT.b737;
    expect(b737.mass).toBeGreaterThanOrEqual(65000);
    expect(b737.mass).toBeLessThanOrEqual(70000);
    expect(b737.wingArea).toBeCloseTo(124.6);
    expect(b737.wingspan).toBeCloseTo(35.8);
    expect(b737.flapDetents).toEqual([0, 1, 5, 15, 30, 40]);
    expect(b737.engineCount).toBe(2);
    expect(b737.vSpeeds.vr).toBeGreaterThanOrEqual(145);
    expect(b737.vSpeeds.vr).toBeLessThanOrEqual(150);
    const fa18 = AIRCRAFT.fa18;
    expect(fa18.name).toBe('F/A-18 Hornet');
    expect(fa18.wingArea).toBeCloseTo(37.2);
    expect(fa18.wingspan).toBeCloseTo(12.3);
    expect(fa18.engineSpec.thrustWet).toBe(79000);
    expect(`${fa18.name} ${fa18.description.en} ${fa18.description.tr}`).not.toMatch(/blue angels/i);
  });

  it('put the cockpit eye inside the fuselage, ahead of the CG, at a pilot height', () => {
    for (const id of IDS) {
      const c = AIRCRAFT[id];
      const [x, y, z] = c.cockpitEye;
      expect(Math.abs(x)).toBeLessThan(1);
      expect(z).toBeLessThan(0);
      expect(-z).toBeLessThan(c.length / 2 + 1);
      expect(y + c.gearHeight).toBeGreaterThan(1.3); // eye height above the ground
    }
  });
});

describe('reset', () => {
  it('ground spawn: gear resting on the runway, level, take-off trim, no motion', () => {
    for (const id of IDS) {
      const h = makeSim(id);
      h.sim.reset(runwaySpawn(h.world));
      const st = h.state;
      expect(st.onGround).toBe(true);
      expect(st.crashed).toBe(false);
      expect(st.position.y - h.world.runway.elevation).toBeCloseTo(h.cfg.gearHeight, 1);
      expect(st.altitudeAGL).toBeLessThan(0.05);
      expect(Math.abs(st.pitch)).toBeLessThan(2);
      expect(Math.abs(st.roll)).toBeLessThan(0.5);
      expect(Math.abs(((st.heading - 284 + 540) % 360) - 180)).toBeLessThan(0.2);
      expect(st.velocity.length()).toBeLessThan(1e-6);
      expect(st.trim).toBeCloseTo(h.cfg.takeoffTrim, 5);
      expect(st.gearDown).toBe(true);
      expect(st.gearPosition).toBe(1);
      for (const c of st.gearCompression) expect(c).toBeGreaterThan(0.02);
      expect(st.groundType).toBe('runway');
    }
  });

  it('air spawn: trimmed level flight at >= 1.3 Vs with the generic flap notch mapped per aircraft', () => {
    for (const id of IDS) {
      for (const flaps of [0, 1, 2, 3]) {
        const h = makeSim(id);
        h.sim.reset({ x: -3000, z: -2000, alt: 500, heading: 45, onGround: false, speed: 20, flaps, gearDown: true });
        const st = h.state;
        expect(st.flapsDetent).toBe(h.cfg.flapMap[flaps]);
        const vs = h.cfg.stallSpeeds[st.flapsDetent];
        expect(st.ias / KT).toBeGreaterThanOrEqual(1.3 * vs - 0.5);
        expect(st.throttle).toBeGreaterThan(0);
        expect(st.throttle).toBeLessThanOrEqual(1);
        const c = neutralControls({ throttle: st.throttle, flapsDetent: st.flapsDetent, gearDown: st.gearDown });
        let maxDev = 0;
        run(h, 10, c, () => (maxDev = Math.max(maxDev, Math.abs(st.position.y - 500))));
        expect(maxDev).toBeLessThan(6);
        expect(Math.abs(st.verticalSpeed)).toBeLessThan(1);
      }
    }
  });

  it('honours the spawn speed when it is above 1.3 Vs, and air-spawned gear up for retractable gear', () => {
    const h = makeSim('b737');
    h.sim.reset({ x: 0, z: -5000, alt: 900, heading: 270, onGround: false, speed: 240 * KT, flaps: 0, gearDown: false });
    expect(h.state.ias / KT).toBeCloseTo(240, 0);
    expect(h.state.gearDown).toBe(false);
    expect(h.state.gearPosition).toBe(0);
    const c172 = makeSim('c172');
    c172.sim.reset({ x: 0, z: -5000, alt: 900, heading: 270, onGround: false, speed: 100 * KT, flaps: 0, gearDown: false });
    expect(c172.state.gearDown).toBe(true); // fixed gear
  });

  it("'cruise' spawns use a type-appropriate speed", () => {
    for (const [id, kt] of [
      ['c172', 100],
      ['b737', 220],
      ['fa18', 300],
    ]) {
      const h = makeSim(id);
      h.sim.reset({ x: 0, z: -5000, alt: 300, heading: 70, onGround: false, speed: 100 * KT, flaps: 0, gearDown: false, speedKind: 'cruise' });
      expect(h.state.ias / KT).toBeCloseTo(kt, 0);
    }
  });

  it('replaces nothing: state and its vectors keep their identity across resets', () => {
    const h = makeSim('c172');
    const { state } = h;
    const pos = state.position;
    const q = state.quaternion;
    h.sim.reset(runwaySpawn(h.world));
    h.sim.reset({ x: 0, z: 0, alt: 300, heading: 0, onGround: false, speed: 50 });
    expect(h.sim.state).toBe(state);
    expect(state.position).toBe(pos);
    expect(state.quaternion).toBe(q);
  });
});

describe('take-off (throttle + pitch only, flight assist on)', () => {
  const ranges = { c172: [250, 450], b737: [1100, 2500], fa18: [150, 600] };
  for (const id of IDS) {
    it(`${id}: realistic roll, lift-off near Vr`, () => {
      const h = makeSim(id);
      const r = takeoff(h, { targetPitch: id === 'c172' ? 8 : 12 });
      expect(r.crashed).toBe(false);
      expect(r.liftoff).not.toBeNull();
      const [lo, hi] = ranges[id];
      expect(r.liftoff.dist).toBeGreaterThan(lo);
      expect(r.liftoff.dist).toBeLessThan(hi);
      const vr = h.cfg.vSpeeds.vr;
      expect(r.liftoff.ias).toBeGreaterThan(vr - 4);
      // (the Hornet accelerates ≈ 10 kt/s on afterburner: its 1–2 s rotation adds ≈ 20 kt)
      expect(r.liftoff.ias).toBeLessThan(vr + (id === 'fa18' ? 30 : 20));
      if (id === 'fa18') expect(h.state.afterburner).toBeGreaterThan(0.5);
      expect(h.state.altitudeAGL).toBeGreaterThan(100);
    });
  }

  for (const id of IDS) {
    for (const from of [284 + 90, 284 - 90]) {
      it(`${id}: stays within ±15 m of the centreline in an 8 kt crosswind from ${from % 360}° (no rudder)`, () => {
        const h = makeSim(id, { wind: { speedKt: 8, fromDeg: from % 360 } });
        const r = takeoff(h, { targetPitch: id === 'c172' ? 8 : 12 });
        expect(r.crashed).toBe(false);
        expect(r.liftoff).not.toBeNull();
        expect(r.maxOff).toBeLessThan(15);
      });
    }
  }

  it('c172 in a 10 kt direct crosswind from either side stays within ±8 m (the hold trims out the weathercock and P-factor moments)', () => {
    for (const from of [284 + 90, 284 - 90, 284 - 60]) {
      const h = makeSim('c172', { wind: { speedKt: 10, fromDeg: from % 360 } });
      const r = takeoff(h, { targetPitch: 8 });
      expect(r.crashed, `from ${from % 360}°`).toBe(false);
      expect(r.maxOff, `from ${from % 360}°`).toBeLessThan(8);
    }
  });

  it('c172 tracks the centreline even with a gusty 15 kt quartering wind', () => {
    const h = makeSim('c172', { wind: { speedKt: 15, fromDeg: 330 } });
    const r = takeoff(h, { targetPitch: 8 });
    expect(r.crashed).toBe(false);
    expect(r.maxOff).toBeLessThan(15);
  });

  it('assist off: the C172 needs right rudder (P-factor swings it left)', () => {
    const h = makeSim('c172', { assist: false });
    const r = takeoff(h, { targetPitch: 8, untilAGL: 20 });
    expect(r.crashed).toBe(false);
    // left of the centreline: negative cross-track
    expect(crossTrack(h.world, h.state.position.x, h.state.position.z)).toBeLessThan(-0.5);
  });
});

describe('ground handling', () => {
  it('zero creep at rest with the parking brake (and at idle without it)', () => {
    for (const id of IDS) {
      for (const pb of [true, false]) {
        const h = makeSim(id, { wind: { speedKt: 12, fromDeg: 14 } });
        h.sim.reset(runwaySpawn(h.world, 45, { parkingBrake: pb }));
        const p0 = h.state.position.clone();
        run(h, 60, neutralControls({ parkingBrake: pb, flapsDetent: h.state.flapsDetent }));
        // parking brake: only the tyres' elastic deflection; brakes off at idle, a gusting 12 kt
        // crosswind may nudge a light aircraft a few centimetres, but it never rolls away
        expect(h.state.position.distanceTo(p0)).toBeLessThan(pb ? 0.03 : 0.12);
        expect(h.state.groundSpeed).toBeLessThan(0.01);
      }
    }
  });

  it('parking brake holds the C172 at full power', () => {
    const h = makeSim('c172');
    h.sim.reset(runwaySpawn(h.world, 45, { parkingBrake: true }));
    const p0 = h.state.position.clone();
    run(h, 20, neutralControls({ parkingBrake: true, throttle: 1, flapsDetent: h.state.flapsDetent }));
    expect(h.state.position.distanceTo(p0)).toBeLessThan(0.1);
    expect(h.state.thrust).toBeGreaterThan(1500);
  });

  it('nosewheel steering turns the aircraft while taxiing (speed scheduled)', () => {
    for (const id of IDS) {
      const h = makeSim(id);
      h.sim.reset(runwaySpawn(h.world));
      const c = neutralControls({ throttle: 0.3, flapsDetent: h.state.flapsDetent });
      let prev = h.state.heading;
      let turned = 0; // unwrapped (the turn may go round several times)
      let maxRoll = 0;
      run(h, 30, c, () => {
        c.throttle = h.state.groundSpeed > 7 ? 0 : 0.35;
        c.yaw = 1;
        turned += ((h.state.heading - prev + 540) % 360) - 180;
        prev = h.state.heading;
        maxRoll = Math.max(maxRoll, Math.abs(h.state.roll));
      });
      expect(turned, id).toBeGreaterThan(20);
      expect(h.state.crashed, id).toBe(false);
      expect(maxRoll, id).toBeLessThan(5);
    }
  });

  it('brakes stop the aircraft; a 200 kt rejected take-off stays stable on the runway', () => {
    for (const id of ['b737', 'fa18']) {
      const h = makeSim(id, { wind: { speedKt: 8, fromDeg: 14 } });
      h.sim.reset(runwaySpawn(h.world, 45, { flaps: 0 }));
      const st = h.state;
      // put it on the runway at 200 kt
      const r = h.world.runway;
      st.velocity.set(r.dir.x * 200 * KT, 0, r.dir.z * 200 * KT);
      const c = neutralControls({ throttle: 0, brake: 1, speedbrake: 1, flapsDetent: 0, pitch: -0.3 });
      let maxPitch = 0;
      let maxRoll = 0;
      let airborne = 0;
      run(h, 90, c, () => {
        maxPitch = Math.max(maxPitch, Math.abs(st.pitch));
        maxRoll = Math.max(maxRoll, Math.abs(st.roll));
        if (!st.onGround) airborne += 1 / 60;
      });
      expect(st.crashed).toBe(false);
      expect(st.groundSpeed).toBeLessThan(0.5);
      expect(maxPitch).toBeLessThan(5);
      expect(maxRoll).toBeLessThan(2);
      expect(airborne).toBeLessThan(0.5);
      expect(Math.abs(crossTrack(h.world, st.position.x, st.position.z))).toBeLessThan(15);
      expect(alongTrack(h.world, st.position.x, st.position.z)).toBeLessThan(3600);
    }
  });

  it('landing roll-out: a crabbed touchdown off the centreline converges to the centreline (no pedals)', () => {
    for (const id of IDS) {
      const h = makeSim(id, { wind: { speedKt: 12, fromDeg: 14 } });
      const r = h.world.runway;
      h.sim.reset(runwaySpawn(h.world, 500, { flaps: 3 }));
      const st = h.state;
      // rolling at touchdown speed, 8 m right of the centreline, nose 6° into the wind (crab)
      const v = h.cfg.vSpeeds.vref * KT;
      const rx = -r.dir.z;
      const rz = r.dir.x;
      st.position.x += rx * 8;
      st.position.z += rz * 8;
      st.velocity.set(r.dir.x * v, 0, r.dir.z * v);
      const yaw = new st.quaternion.constructor().setFromAxisAngle({ x: 0, y: 1, z: 0, isVector3: true }, 6 * DEG);
      st.quaternion.premultiply(yaw);
      const c = neutralControls({ throttle: 0, flapsDetent: st.flapsDetent, brake: 0.5, speedbrake: 1 });
      let maxOff = 0;
      run(h, 60, c, () => (maxOff = Math.max(maxOff, Math.abs(crossTrack(h.world, st.position.x, st.position.z)))));
      expect(st.crashed).toBe(false);
      expect(maxOff).toBeLessThan(15);
      expect(Math.abs(crossTrack(h.world, st.position.x, st.position.z))).toBeLessThan(4);
      expect(st.groundSpeed).toBeLessThan(1);
    }
  });

  it('gear cannot retract with weight on wheels (interlock) and retracts once airborne', () => {
    const h = makeSim('b737');
    h.sim.reset(runwaySpawn(h.world));
    const c = neutralControls({ flapsDetent: h.state.flapsDetent, gearDown: false });
    run(h, 3, c);
    expect(h.state.gearDown).toBe(true);
    expect(h.state.gearPosition).toBe(1);
    expect(h.state.crashed).toBe(false);
    expect(h.bus.events.some((e) => e.type === 'aircraft:gear')).toBe(false);
    h.sim.reset({ x: 0, z: -5000, alt: 600, heading: 270, onGround: false, speed: 200 * KT, flaps: 1, gearDown: true });
    const c2 = neutralControls({ throttle: h.state.throttle, flapsDetent: h.state.flapsDetent, gearDown: true });
    run(h, 1, c2);
    c2.gearDown = false;
    run(h, 12, c2);
    expect(h.state.gearDown).toBe(false);
    expect(h.state.gearPosition).toBe(0);
    expect(h.bus.events.filter((e) => e.type === 'aircraft:gear').at(-1).payload).toEqual({ down: false });
  });
});

describe('flight', () => {
  for (const id of IDS) {
    it(`${id}: hands-off cruise holds altitude ±30 m for 60 s (gusty wind)`, () => {
      const h = makeSim(id, { wind: { speedKt: 12, fromDeg: 280 } });
      const spd = { c172: 105, b737: 250, fa18: 320 }[id];
      h.sim.reset({ x: -5000, z: -3000, alt: 800, heading: 90, onGround: false, speed: spd * KT, flaps: 0, gearDown: false });
      const st = h.state;
      const c = neutralControls({ throttle: st.throttle, gearDown: st.gearDown, flapsDetent: st.flapsDetent });
      let dev = 0;
      let maxRoll = 0;
      const hdg0 = st.heading;
      run(h, 60, c, () => {
        dev = Math.max(dev, Math.abs(st.position.y - 800));
        maxRoll = Math.max(maxRoll, Math.abs(st.roll));
      });
      expect(st.crashed).toBe(false);
      expect(dev).toBeLessThan(30);
      expect(maxRoll).toBeLessThan(5);
      expect(Math.abs(((st.heading - hdg0 + 540) % 360) - 180)).toBeLessThan(10);
    });
  }

  it('assist: bank hold keeps a released bank, attitude hold keeps the pitch', () => {
    const h = makeSim('c172');
    h.sim.reset({ x: 0, z: -5000, alt: 800, heading: 0, onGround: false, speed: 100 * KT, flaps: 0 });
    const st = h.state;
    const c = neutralControls({ throttle: st.throttle });
    run(h, 0.6, c, () => (c.roll = 1));
    c.roll = 0;
    run(h, 3, c);
    const bank = st.roll;
    expect(bank).toBeGreaterThan(15);
    run(h, 10, c);
    expect(Math.abs(st.roll - bank)).toBeLessThan(3);
    // coordinated: small sideslip, turning right
    expect(Math.abs(st.sideslip)).toBeLessThan(2);
    // nearly level bank is levelled
    const h2 = makeSim('c172');
    h2.sim.reset({ x: 0, z: -5000, alt: 800, heading: 0, onGround: false, speed: 100 * KT, flaps: 0 });
    const c2 = neutralControls({ throttle: h2.state.throttle });
    run(h2, 0.15, c2, () => (c2.roll = 0.6));
    c2.roll = 0;
    run(h2, 8, c2);
    expect(Math.abs(h2.state.roll)).toBeLessThan(1);
    // pitch up then release: holds the new attitude
    run(h2, 1.2, c2, () => (c2.pitch = 0.6));
    c2.pitch = 0;
    run(h2, 2, c2);
    const p = h2.state.pitch;
    expect(p).toBeGreaterThan(4);
    run(h2, 6, c2);
    expect(Math.abs(h2.state.pitch - p)).toBeLessThan(2.5);
  });

  it('assist + auto-trim never trims into a stall (full aft stick, idle)', () => {
    for (const id of IDS) {
      const h = makeSim(id);
      h.sim.reset({ x: 0, z: -5000, alt: 1500, heading: 0, onGround: false, speed: h.cfg.vSpeeds.stallClean * 1.5 * KT, flaps: 0 });
      const c = neutralControls({ throttle: 0, gearDown: h.state.gearDown });
      let stalled = false;
      run(h, 40, c, () => {
        c.pitch = 1;
        if (h.state.stall) stalled = true;
      });
      expect(stalled).toBe(false);
      expect(h.state.crashed).toBe(false);
      // let go: no stall afterwards either, the trim did not run away nose-up
      c.pitch = 0;
      run(h, 20, c, () => {
        if (h.state.stall) stalled = true;
      });
      expect(stalled).toBe(false);
    }
  });

  it('stall speeds (assist off, ~1 kt/s deceleration) match the configs', () => {
    for (const id of ['c172', 'b737']) {
      for (const landing of [false, true]) {
        const h = makeSim(id, { assist: false });
        const cfg = h.cfg;
        const vs = landing ? cfg.vSpeeds.stall : cfg.vSpeeds.stallClean;
        h.sim.reset({ x: -5000, z: -3000, alt: 1500, heading: 90, onGround: false, speed: vs * 1.35 * KT, flaps: landing ? 3 : 0, gearDown: true });
        const st = h.state;
        const c = neutralControls({ throttle: 0, gearDown: true, flapsDetent: landing ? cfg.flapDetents.length - 1 : 0 });
        // simple pitch-rate autopilot holding a level flight path (gains from the aircraft's own derivatives)
        const qbar0 = 0.5 * 1.225 * (cfg.vSpeeds.stallClean * KT) ** 2;
        const gain = cfg.inertia.pitch / (qbar0 * cfg.wingArea * cfg.chord * cfg.aero.Cmde);
        let iP = 0;
        let stallIas = null;
        run(h, 120, c, () => {
          const qDes = clamp(((1500 - st.position.y) * 0.05 - st.verticalSpeed) * 0.02, -0.05, 0.05);
          const e = qDes - st.angularVelocity.x;
          iP = clamp(iP + (e * gain * 0.5) / 60, -1, 1);
          c.pitch = clamp(iP + e * gain * 2, -1, 1);
          c.roll = clamp(-st.roll * 0.03, -1, 1);
          if (st.stall && stallIas === null) stallIas = st.ias / KT;
        });
        expect(stallIas).not.toBeNull();
        expect(Math.abs(stallIas - vs)).toBeLessThan(Math.max(3, vs * 0.04));
      }
    }
  });

  it('stall warning comes before the stall; aircraft:stall events fire', () => {
    const h = makeSim('c172', { assist: false });
    h.sim.reset({ x: 0, z: -5000, alt: 1500, heading: 0, onGround: false, speed: 70 * KT, flaps: 0 });
    const st = h.state;
    const c = neutralControls({ throttle: 0 });
    let warnFirst = null;
    run(h, 30, c, () => {
      c.pitch = 0.6;
      if (st.stallWarning && warnFirst === null) warnFirst = !st.stall;
    });
    expect(warnFirst).toBe(true);
    const ev = h.bus.events.filter((e) => e.type === 'aircraft:stall');
    expect(ev.length).toBeGreaterThan(0);
    expect(ev[0].payload).toEqual({ stall: true });
    // recovery: release, power
    c.pitch = -0.2;
    c.throttle = 1;
    run(h, 8, c);
    expect(st.stall).toBe(false);
    expect(h.bus.events.filter((e) => e.type === 'aircraft:stall').at(-1).payload).toEqual({ stall: false });
  });

  it('Hornet: roll rate ~200+ deg/s, g limit, afterburner only above 95 % throttle', () => {
    const h = makeSim('fa18');
    h.sim.reset({ x: 0, z: -5000, alt: 2000, heading: 0, onGround: false, speed: 350 * KT, flaps: 0, gearDown: false });
    const st = h.state;
    const c = neutralControls({ throttle: 0.9, gearDown: false });
    let maxP = 0;
    run(h, 2, c, () => {
      c.roll = 1;
      maxP = Math.max(maxP, Math.abs(st.angularVelocity.z) / DEG);
    });
    expect(maxP).toBeGreaterThan(190);
    expect(maxP).toBeLessThan(260);
    expect(st.afterburner).toBe(0);
    h.sim.reset({ x: 0, z: -5000, alt: 2000, heading: 0, onGround: false, speed: 400 * KT, flaps: 0, gearDown: false });
    const c2 = neutralControls({ throttle: 1, gearDown: false });
    let maxG = 0;
    run(h, 6, c2, () => {
      c2.pitch = 1;
      maxG = Math.max(maxG, st.gForce);
    });
    expect(maxG).toBeGreaterThan(6);
    expect(maxG).toBeLessThan(8.2);
    expect(st.afterburner).toBeGreaterThan(0.5);
    expect(st.thrust).toBeGreaterThan(2 * 60000);
  });

  it('airliner and Cessna roll rates are type-like (assist on, full stick)', () => {
    for (const [id, lo, hi] of [
      ['c172', 30, 90],
      ['b737', 12, 40],
    ]) {
      const h = makeSim(id);
      h.sim.reset({ x: 0, z: -5000, alt: 1500, heading: 0, onGround: false, speed: (id === 'c172' ? 100 : 230) * KT, flaps: 0 });
      const c = neutralControls({ throttle: h.state.throttle, gearDown: h.state.gearDown });
      let maxP = 0;
      run(h, 1.5, c, () => {
        c.roll = 1;
        maxP = Math.max(maxP, Math.abs(h.state.angularVelocity.z) / DEG);
      });
      expect(maxP).toBeGreaterThan(lo);
      expect(maxP).toBeLessThan(hi);
    }
  });
});

describe('engines', () => {
  it('piston: engineRpm is a fraction of 2700 rpm, idle ~0.25; jets: N1 with spool lag, idle ~0.2', () => {
    const c = makeSim('c172');
    c.sim.reset(runwaySpawn(c.world));
    expect(c.state.engineRpm).toBeGreaterThan(0.2);
    expect(c.state.engineRpm).toBeLessThan(0.3);
    run(c, 4, neutralControls({ throttle: 1, parkingBrake: true }));
    expect(c.state.engineRpm * 2700).toBeGreaterThan(2250);
    expect(c.state.engineRpm * 2700).toBeLessThan(2500);
    const j = makeSim('b737');
    j.sim.reset(runwaySpawn(j.world));
    expect(j.state.engineRpm).toBeGreaterThan(0.17);
    expect(j.state.engineRpm).toBeLessThan(0.23);
    const ctl = neutralControls({ throttle: 1, parkingBrake: true });
    run(j, 1, ctl);
    const n1At1s = j.state.engineRpm;
    expect(n1At1s).toBeLessThan(0.6); // spool lag
    run(j, 9, ctl);
    expect(j.state.engineRpm).toBeGreaterThan(0.95);
    expect(j.state.thrust).toBeGreaterThan(2 * 100000);
  });

  it('Hornet afterburner lights only above 95 % throttle', () => {
    const h = makeSim('fa18');
    h.sim.reset({ x: 0, z: -5000, alt: 1500, heading: 0, onGround: false, speed: 300 * KT, flaps: 0, gearDown: false });
    const c = neutralControls({ throttle: 0.94, gearDown: false });
    run(h, 6, c);
    expect(h.state.afterburner).toBe(0);
    const dry = h.state.thrust;
    c.throttle = 1;
    run(h, 3, c);
    expect(h.state.afterburner).toBeGreaterThan(0.9);
    expect(h.state.thrust).toBeGreaterThan(dry * 1.3);
  });
});

describe('landing, crashes and events', () => {
  function approach(id, { sinkFpm, gearDown = true, world, x0 = 600 } = {}) {
    const h = makeSim(id, { world });
    const r = h.world.runway;
    const vref = h.cfg.vSpeeds.vref;
    // 10 m above the runway in the landing configuration; hold the requested sink rate with the
    // stick (assist rate command), ease the power back, close the throttle below 5 m (C172)
    h.sim.reset({ x: r.dir.x * x0, z: r.dir.z * x0, alt: r.elevation + h.cfg.gearHeight + 10, heading: r.heading, onGround: false, speed: (vref + 3) * KT, flaps: 3, gearDown });
    const st = h.state;
    const c = neutralControls({ throttle: st.throttle * 0.7, flapsDetent: st.flapsDetent, gearDown });
    let td = null;
    h.bus.on('aircraft:touchdown', (e) => (td ??= e));
    const target = -sinkFpm * FPM;
    run(h, 40, c, () => {
      if (!st.onGround && !td) {
        const vsCmd = Math.max(target, -st.altitudeAGL * 0.25 - 0.4);
        const thetaDes = st.aoa + Math.asin(clamp(vsCmd / Math.max(st.airspeed, 1), -1, 1)) / DEG + (vsCmd - st.verticalSpeed) * 0.8;
        c.pitch = clamp((thetaDes - st.pitch) * 0.12 - st.angularVelocity.x * 0.5, -1, 1);
        c.roll = clamp(-st.roll * 0.05, -1, 1);
        if (id === 'c172' && st.altitudeAGL < 5) c.throttle = 0;
      } else {
        c.pitch = 0;
        c.throttle = 0;
        c.brake = 0.6;
      }
    });
    return { h, td };
  }

  for (const id of IDS) {
    it(`${id}: a -150 fpm touchdown on the runway is fine and reports the runway`, () => {
      const { h, td } = approach(id, { sinkFpm: 150 });
      expect(h.state.crashed).toBe(false);
      expect(td).not.toBeNull();
      expect(td.verticalSpeed).toBeLessThan(0);
      expect(td.verticalSpeed / FPM).toBeGreaterThan(-260);
      expect(td.groundSpeed).toBeGreaterThan(20);
      expect(td.runway).toMatchObject({ airport: 'TEST', id: '28' });
      expect(td.ias).toBeGreaterThan(0);
      expect(h.bus.events.filter((e) => e.type === 'aircraft:touchdown')).toHaveLength(1);
    });
  }

  /**
   * Arrives on the runway at a given sink rate without a flare: trimmed in the landing
   * configuration with the wheels 0.6 m above the runway, then the vertical speed is set — the
   * contact follows within a few tenths of a second, before any control law could flare.
   * Returns the first touchdown.
   */
  function noFlare(id, sinkMs) {
    const h = makeSim(id);
    const r = h.world.runway;
    h.sim.reset({ x: r.dir.x * 300, z: r.dir.z * 300, alt: r.elevation + h.cfg.gearHeight + 0.6, heading: r.heading, onGround: false, speed: h.cfg.vSpeeds.vref * KT, flaps: 3, gearDown: true });
    const st = h.state;
    st.velocity.y = -sinkMs;
    const c = neutralControls({ throttle: 0, flapsDetent: st.flapsDetent });
    let td = null;
    h.bus.on('aircraft:touchdown', (e) => (td ??= e));
    run(h, 20, c, () => {
      if (td) {
        c.brake = 0.7;
        c.speedbrake = 1;
      }
    });
    return { h, td, st };
  }

  it('a 6+ m/s arrival is a "Hard landing" crash and freezes the aircraft', () => {
    for (const id of IDS) {
      const { st } = noFlare(id, id === 'fa18' ? 8 : 6.5);
      expect(st.crashed).toBe(true);
      expect(st.crashReason).toBe('Hard landing');
    }
    const { h, st } = noFlare('c172', 6.5);
    const p = st.position.clone();
    h.sim.update(0.1, neutralControls({ throttle: 1 }));
    expect(st.position.equals(p)).toBe(true);
    expect(st.velocity.length()).toBe(0);
  });

  it('a firm 3.5 m/s arrival is not a crash', () => {
    for (const id of IDS) {
      const { st, td } = noFlare(id, 3.5);
      expect(st.crashed, id).toBe(false);
      expect(td.verticalSpeed, id).toBeLessThan(-2.5);
    }
  });

  it('gear-up landing is a crash', () => {
    const { h } = approach('b737', { sinkFpm: 150, gearDown: false });
    expect(h.state.crashed).toBe(true);
    expect(h.state.crashReason).toBe('Gear-up landing');
  });

  // (rotation tail scrapes: see rotation.test.js)

  it('slamming the tail down (> 6 m/s) is a crash', () => {
    const h = makeSim('b737');
    const r = h.world.runway;
    h.sim.reset(runwaySpawn(h.world));
    const st = h.state;
    // nose high, falling fast with gear up
    st.position.y += 6;
    const e = new st.quaternion.constructor().setFromAxisAngle({ x: 1, y: 0, z: 0, isVector3: true }, 14 * DEG);
    st.quaternion.multiply(e);
    st.velocity.set(r.dir.x * 70, -8, r.dir.z * 70);
    run(h, 3, neutralControls({ gearDown: true }));
    expect(st.crashed).toBe(true);
  });

  it('water: ditching in the Bay vs the Pacific', () => {
    for (const [x, reason] of [
      [9000, 'Ditched in the Bay'],
      [-25000, 'Ditched in the Pacific'],
    ]) {
      const h = makeSim('c172');
      h.sim.reset({ x, z: -3000, alt: 40, heading: 90, onGround: false, speed: 80 * KT, flaps: 0 });
      const c = neutralControls({ throttle: 0 });
      run(h, 60, c, () => (c.pitch = clamp((-3 - h.state.verticalSpeed) * 0.2, -1, 1)));
      expect(h.state.crashed).toBe(true);
      expect(h.state.crashReason).toBe(reason);
    }
  });

  it('ditch reason by location', () => {
    expect(ditchReason(3000, -12000)).toBe('Ditched in the Bay');
    expect(ditchReason(-8800, -22500)).toBe('Ditched in the Bay'); // under the Golden Gate
    expect(ditchReason(-13000, -21500)).toBe('Ditched in the Bay'); // strait, west of the bridge
    expect(ditchReason(-16000, -22000)).toBe('Ditched in the Pacific');
    expect(ditchReason(-11500, -8000)).toBe('Ditched in the Pacific'); // off Pacifica
    expect(ditchReason(2000, 5000)).toBe('Ditched in the Bay'); // off SFO
  });

  it('obstacles: "Collided with <label>" — wingtips count', () => {
    const tower = { x: 0, z: -9000, r: 10, h: 300, label: 'Test Tower' };
    // straight at it
    const h = makeSim('c172', { tower });
    h.sim.reset({ x: 0, z: -8500, alt: 150, heading: 0, onGround: false, speed: 100 * KT, flaps: 0 });
    run(h, 40, neutralControls({ throttle: h.state.throttle }));
    expect(h.state.crashed).toBe(true);
    expect(h.state.crashReason).toBe('Collided with Test Tower');
    // offset so only the right wingtip reaches the tower (C172 half span 5.5 m, tower r 10 m)
    const h2 = makeSim('c172', { tower });
    h2.sim.reset({ x: -14.5, z: -8500, alt: 150, heading: 0, onGround: false, speed: 100 * KT, flaps: 0 });
    run(h2, 40, neutralControls({ throttle: h2.state.throttle }));
    expect(h2.state.crashed).toBe(true);
    // well clear: no crash
    const h3 = makeSim('c172', { tower });
    h3.sim.reset({ x: -40, z: -8500, alt: 150, heading: 0, onGround: false, speed: 100 * KT, flaps: 0 });
    run(h3, 30, neutralControls({ throttle: h3.state.throttle }));
    expect(h3.state.crashed).toBe(false);
    // unlabeled obstacles use the name
    const w = createMockWorld({ tower: null });
    w.obstacles.push({ name: 'crane', test: (x, y, z, r) => (Math.hypot(x, z + 9000) < 20 + r && y < 200 ? { name: 'crane' } : null) });
    const h4 = makeSim('c172', { world: w });
    h4.sim.reset({ x: 0, z: -8500, alt: 100, heading: 0, onGround: false, speed: 100 * KT, flaps: 0 });
    run(h4, 40, neutralControls({ throttle: h4.state.throttle }));
    expect(h4.state.crashReason).toBe('Collided with crane');
  });

  it('flap and gear events', () => {
    const h = makeSim('b737');
    h.sim.reset({ x: 0, z: -5000, alt: 900, heading: 270, onGround: false, speed: 220 * KT, flaps: 0, gearDown: false });
    const c = neutralControls({ throttle: h.state.throttle, gearDown: false });
    c.flapsDetent = 2;
    run(h, 1, c);
    c.gearDown = true;
    run(h, 1, c);
    const flapEv = h.bus.events.filter((e) => e.type === 'aircraft:flaps');
    expect(flapEv.at(-1).payload.detent).toBe(2);
    expect(h.bus.events.filter((e) => e.type === 'aircraft:gear').at(-1).payload).toEqual({ down: true });
    run(h, 10, c);
    expect(h.state.flapsAngle).toBeCloseTo(5, 3);
    expect(h.state.gearPosition).toBe(1);
  });
});

describe('robustness and performance', () => {
  it('10k random control steps produce no NaN', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (const id of IDS) {
      const h = makeSim(id, { wind: { speedKt: 25, fromDeg: 200 } });
      h.sim.reset({ x: 0, z: -5000, alt: 1200, heading: 30, onGround: false, speed: h.cfg.vSpeeds.stallClean * 1.6 * KT, flaps: 0, gearDown: true });
      const c = neutralControls({ throttle: 0.6 });
      for (let i = 0; i < 10000; i++) {
        if (i % 30 === 0) {
          c.pitch = rnd() * 2 - 1;
          c.roll = rnd() * 2 - 1;
          c.yaw = rnd() * 2 - 1;
          c.throttle = rnd();
          c.flapsDetent = Math.floor(rnd() * h.cfg.flapDetents.length);
          c.gearDown = rnd() > 0.3;
          c.speedbrake = rnd() > 0.7 ? 1 : 0;
          c.trim = rnd() * 2 - 1;
        }
        const dt = rnd() * 0.1;
        h.sim.update(dt, c);
        const st = h.state;
        const vals = [st.position.x, st.position.y, st.position.z, st.velocity.x, st.velocity.y, st.velocity.z, st.quaternion.x, st.quaternion.w, st.angularVelocity.x, st.airspeed, st.aoa, st.gForce, st.altitudeAGL, st.heading, st.thrust];
        for (const v of vals) if (!Number.isFinite(v)) throw new Error(`${id}: NaN at step ${i}`);
        if (st.crashed) h.sim.reset({ x: 0, z: -5000, alt: 1200, heading: 30, onGround: false, speed: h.cfg.vSpeeds.stallClean * 1.6 * KT, flaps: 0, gearDown: true });
      }
    }
  });

  it('variable dt and dt = 0 are handled', () => {
    const h = makeSim('c172');
    h.sim.reset(runwaySpawn(h.world));
    const p = h.state.position.clone();
    h.sim.update(0, neutralControls());
    h.sim.update(-1, neutralControls());
    h.sim.update(NaN, neutralControls());
    expect(h.state.position.distanceTo(p)).toBeLessThan(1e-9);
    h.sim.update(5, neutralControls({ throttle: 1 })); // clamped to 0.1 s
    expect(h.state.time).toBeLessThan(0.11);
  });

  it('costs <= 0.5 ms per 60 Hz frame (ground roll with contacts and in flight)', () => {
    for (const id of IDS) {
      const h = makeSim(id, { wind: { speedKt: 10, fromDeg: 300 } });
      h.sim.reset(runwaySpawn(h.world));
      const c = neutralControls({ throttle: 0.6, flapsDetent: h.state.flapsDetent });
      run(h, 2, c); // warm-up (JIT)
      const t0 = performance.now();
      run(h, 20, c);
      const msGround = (performance.now() - t0) / (20 * 60);
      h.sim.reset({ x: 0, z: -5000, alt: 800, heading: 0, onGround: false, speed: h.cfg.vSpeeds.stallClean * 1.6 * KT });
      const t1 = performance.now();
      run(h, 20, neutralControls({ throttle: h.state.throttle, roll: 0.3 }));
      const msAir = (performance.now() - t1) / (20 * 60);
      expect(msGround).toBeLessThan(0.5);
      expect(msAir).toBeLessThan(0.5);
    }
  });

  it('createFlightSim works without world/bus/settings', () => {
    const sim = createFlightSim({ config: AIRCRAFT.c172 });
    sim.reset({ x: 0, z: 0, heading: 90, onGround: true });
    sim.update(1 / 60, neutralControls());
    expect(sim.state.onGround).toBe(true);
    expect(Number.isFinite(sim.state.position.y)).toBe(true);
  });
});

describe('high-speed limits (transonic drag rise, thrust lapse)', () => {
  /** Fastest steady level speed: thrust = drag at 1 g (searching down from 700 m/s). */
  function maxLevel(id, alt, throttle) {
    const cfg = AIRCRAFT[id];
    const sim = createFlightSim({ config: cfg });
    const { aero, engine } = sim.debug;
    const atm = isa(alt, {});
    for (let V = 700; V > 40; V -= 0.5) {
      const q = 0.5 * atm.rho * V * V;
      const M = V / atm.a;
      const CLreq = (cfg.mass * 9.80665) / (q * cfg.wingArea);
      let lo = -0.2;
      let hi = 0.4;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (aero.compute(mid, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, M, 1e3, 0).CL < CLreq) lo = mid;
        else hi = mid;
      }
      const D = aero.compute((lo + hi) / 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, M, 1e3, 0).CD * q * cfg.wingArea;
      if (engine.steadyThrust(throttle, V, atm.sigma, M, 1) >= D) return { mach: M, kias: (V * Math.sqrt(atm.sigma)) / KT };
    }
    return { mach: 0, kias: 0 };
  }

  it('737 at full thrust tops out near MMO (M 0.78–0.86 at FL100 and FL350), not at M 0.88+', () => {
    const fl100 = maxLevel('b737', 3048, 1);
    expect(fl100.mach).toBeGreaterThan(0.78);
    expect(fl100.mach).toBeLessThan(0.86);
    const fl350 = maxLevel('b737', 10668, 1);
    expect(fl350.mach).toBeGreaterThan(0.78);
    expect(fl350.mach).toBeLessThan(0.87);
  });

  it('Hornet: subsonic on dry thrust at sea level, ≈ M 1.0–1.2 only with the afterburner', () => {
    const mil = maxLevel('fa18', 300, 0.94);
    expect(mil.mach).toBeLessThan(0.97);
    expect(mil.mach).toBeGreaterThan(0.85);
    const ab = maxLevel('fa18', 300, 1);
    expect(ab.mach).toBeGreaterThan(1.0);
    expect(ab.mach).toBeLessThan(1.2);
  });

  it('C172 full-throttle level speed ≈ 120–130 KTAS', () => {
    const r = maxLevel('c172', 300, 1);
    expect(r.kias).toBeGreaterThan(115);
    expect(r.kias).toBeLessThan(135);
  });

  it('Hornet flown level at 300 m on dry thrust for 2 minutes stays subsonic (full sim)', () => {
    const h = makeSim('fa18', { tower: null });
    h.sim.reset({ x: 0, z: 0, alt: 300, heading: 90, onGround: false, speed: 250, flaps: 0, gearDown: false });
    const c = neutralControls({ throttle: 0.94, gearDown: false });
    run(h, 120, c, () => {
      c.pitch = clamp((300 - h.state.position.y) * 0.02 - h.state.verticalSpeed * 0.05, -0.5, 0.5);
    });
    expect(h.state.crashed).toBe(false);
    expect(h.state.mach).toBeLessThan(0.98);
    expect(h.state.mach).toBeGreaterThan(0.85);
  });
});

describe('obstacle collision spheres', () => {
  // airframe reference lines (body frame, right side; mirrored): wing mid-chord, horizontal tail, fin
  const OUTLINES = {
    c172: [
      { from: [1.0, 0.9, 0.2], to: [5.5, 0.9, 0.2] }, // wing
      { from: [0.3, 0.05, 4.75], to: [1.7, 0.05, 4.8] }, // horizontal tail
      { from: [0, 0.3, 5.0], to: [0, 1.6, 5.5] }, // fin
    ],
    b737: [
      { from: [2.5, -0.73, 0.42], to: [17.3, 0.67, 5.0] }, // swept wing with dihedral
      { from: [0.5, 1.0, 16.82], to: [7.0, 1.0, 18.38] }, // stabiliser
      { from: [0, 2, 15.5], to: [0, 9, 19.35] }, // fin
    ],
    fa18: [
      { from: [1.9, 0, 1.6], to: [6.1, 0, 2.23] }, // wing
      { from: [0.6, 0, 6.54], to: [3.3, 0, 6.7] }, // stabilator
      { from: [1.5, 1.0, 5.5], to: [1.5, 2.6, 6.14] }, // fin
    ],
  };

  it('cover the wings, horizontal tails and fins without gaps', () => {
    for (const id of IDS) {
      const spheres = AIRCRAFT[id].spheres;
      for (const { from, to } of OUTLINES[id]) {
        const len = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
        const n = Math.ceil(len / 0.25);
        for (const side of [1, -1]) {
          for (let i = 0; i <= n; i++) {
            const t = i / n;
            const p = from.map((v, k) => (v + (to[k] - v) * t) * (k === 0 ? side : 1));
            const inside = spheres.some((s) => Math.hypot(p[0] - s.x, p[1] - s.y, p[2] - s.z) < s.r);
            expect(inside, `${id}: no collision sphere at (${p.map((v) => v.toFixed(2)).join(', ')})`).toBe(true);
          }
        }
      }
    }
  });

  it('a thin mast in a former gap of the 737 wing is hit; one beyond the wingtip is not', () => {
    const mast = (lateral) => {
      const w = createMockWorld({ tower: null });
      // 10 cm vertical mast, 400 m tall, `lateral` m right of the flight path (heading north)
      w.obstacles.push({
        name: 'mast',
        test: (x, y, z, r) => ((x - lateral) ** 2 + (z + 6000) ** 2 < (0.1 + r) ** 2 && y - r < 400 ? { name: 'mast', label: 'Radio mast' } : null),
      });
      const h = makeSim('b737', { world: w });
      h.sim.reset({ x: 0, z: -5000, alt: 200, heading: 0, onGround: false, speed: 180 * KT, flaps: 1, gearDown: false });
      const c = neutralControls({ throttle: h.state.throttle, gearDown: false, flapsDetent: h.state.flapsDetent });
      run(h, 15, c, () => {
        // hold the line: the mast must pass exactly `lateral` m right of the CG
        c.roll = clamp(-h.state.position.x * 0.2 - h.state.roll * 0.05, -0.3, 0.3);
      });
      return h.state;
    };
    for (const lateral of [9.0, 14.3]) {
      const st = mast(lateral);
      expect(st.crashed, `mast at ${lateral} m`).toBe(true);
      expect(st.crashReason).toBe('Collided with Radio mast');
    }
    expect(mast(19).crashed).toBe(false);
  });
});

describe('hot loop allocations', () => {
  it('steady state: < 100 B of JS heap per 60 Hz frame in cruise and on the runway', async () => {
    const { execFile } = await import('node:child_process');
    // asynchronous child process: a blocking spawnSync would starve Vitest's worker RPC
    const runProbe = (args) =>
      new Promise((resolve) => execFile(process.execPath, args, { encoding: 'utf8', timeout: 180000 }, (error, stdout, stderr) => resolve({ status: error ? (error.code ?? 1) : 0, stdout, stderr })));
    const { fileURLToPath } = await import('node:url');
    const script = fileURLToPath(new URL('./testing/alloc-probe.mjs', import.meta.url));
    for (const [id, kind] of [
      ['b737', 'cruise'],
      ['b737', 'taxi'],
      ['c172', 'taxi'],
      ['fa18', 'cruise'],
    ]) {
      const r = await runProbe(['--expose-gc', '--min-semi-space-size=64', '--max-semi-space-size=64', script, id, kind, '4000', '8']);
      expect(r.status, r.stderr).toBe(0);
      const res = JSON.parse(r.stdout.trim().split('\n').at(-1));
      expect(res.crashed).toBe(false);
      // a per-frame allocation shows in EVERY window; on a loaded machine the optimiser may still
      // be compiling during the first ones, so the best window is the steady state
      expect(Math.min(...res.perFrame), `${id} ${kind}: ${res.perFrame.join(' / ')} B/frame`).toBeLessThan(100);
    }
  }, 300000);
});
