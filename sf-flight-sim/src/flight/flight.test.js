import { describe, it, expect } from 'vitest';
import { AIRCRAFT, createFlightSim, PHYSICS_HZ, ditchReason } from './index.js';
import { liftCurve, stallAngles } from './aero.js';
import { isa } from './atmosphere.js';
import { createMockWorld } from './mock-world.js';
import { createTestPilot, createAutoLander } from './test-pilot.js';
import { SPAWNS } from '../world/airports/spawns.js';

const KT = 0.514444;
const H = 1 / PHYSICS_HZ;
const IDS = ['c172', 'b737', 'fa18'];

function setup(id, worldOpts, simOpts = {}) {
  const world = createMockWorld(
    worldOpts ?? { height: 4, runway: { x: 0, z: 0, heading: 0, length: 6000, width: 45 } },
  );
  const events = [];
  const bus = { emit: (type, payload) => events.push({ type, payload }) };
  const sim = createFlightSim({ config: AIRCRAFT[id], world, bus, ...simOpts });
  return { sim, s: sim.state, world, events };
}

/** Controls that keep every lever where the (freshly reset) aircraft has it. */
function controlsFor(s, extra = {}) {
  return {
    pitch: 0,
    roll: 0,
    yaw: 0,
    throttle: s.throttle,
    brake: 0,
    flapsDetent: s.flapsDetent,
    gearDown: s.gearDown,
    parkingBrake: false,
    lightsOn: true,
    trim: s.trim,
    ...extra,
  };
}

function run(sim, seconds, c, each) {
  const n = Math.round(seconds * PHYSICS_HZ);
  for (let i = 0; i < n; i++) {
    each?.(i * H);
    sim.update(H, c);
    if (sim.state.crashed) break;
  }
}

/** Full-throttle take-off roll: rotate at Vr towards a pitch target, return distance at liftoff. */
function takeoff(id, throttle = 1) {
  const { sim, s } = setup(id);
  const cfg = AIRCRAFT[id];
  sim.reset({ x: 0, z: 2900, heading: 0, onGround: true, flaps: 1, throttle: 0 });
  const z0 = s.position.z;
  const c = controlsFor(s, { throttle });
  const target = { c172: 8, b737: 9, fa18: 10 }[id];
  const rate = id === 'b737' ? 2 : 4;
  let rotT = null;
  let t = 0;
  let off = 0;
  let liftoff = null;
  let first = null;
  while (t < 120 && !s.crashed) {
    c.pitch = 0;
    if (s.airspeed >= cfg.vSpeeds.vr * KT) {
      if (rotT === null) rotT = t;
      const tgt = Math.min(target, (t - rotT) * rate);
      c.pitch = Math.max(-1, Math.min(1, (tgt - s.pitch) * 0.2 - s.angularVelocity.x * 57.3 * 0.08));
    }
    sim.update(H, c);
    t += H;
    if (!s.onGround) {
      if (off === 0) first = { d: z0 - s.position.z, kt: s.airspeed / KT, t };
      off += H;
      if (off > 1 && !liftoff) liftoff = first;
    } else off = 0;
    if (liftoff && t > liftoff.t + 3) break;
  }
  return { liftoff, s };
}

describe('aircraft configs', () => {
  it('have the fields other systems read', () => {
    for (const id of IDS) {
      const c = AIRCRAFT[id];
      expect(c.id).toBe(id);
      expect(typeof c.name).toBe('string');
      expect(c.description.length).toBeGreaterThan(20);
      for (const k of ['gearHeight', 'wingspan', 'length', 'engineCount', 'maxThrottleRate', 'mass']) {
        expect(c[k]).toBeGreaterThan(0);
      }
      expect(['piston', 'jet']).toContain(c.engine);
      expect(typeof c.retractableGear).toBe('boolean');
      for (const k of ['vr', 'vref', 'vne', 'stall', 'stallClean', 'cruise']) expect(c.vSpeeds[k]).toBeGreaterThan(0);
      expect(c.flapDetents[0]).toBe(0);
      expect(c.cockpitEye).toHaveLength(3);
    }
    expect(AIRCRAFT.c172.flapDetents).toEqual([0, 10, 20, 30]);
    expect(AIRCRAFT.b737.flapDetents).toEqual([0, 1, 5, 15, 30, 40]);
    expect(AIRCRAFT.c172.retractableGear).toBe(false);
    expect(AIRCRAFT.fa18.afterburner).toBe(true);
  });
});

describe('aerodynamics helpers', () => {
  it('lift curve is continuous and peaks at CLmax', () => {
    const CL0 = 0.3, CLa = 5, CLmax = 1.6, CLmin = -0.9, d = (3 * Math.PI) / 180, w = (7 * Math.PI) / 180;
    const { pos, neg } = stallAngles(CL0, CLa, CLmax, CLmin, d);
    let prev = liftCurve(-Math.PI, CL0, CLa, CLmax, CLmin, pos, neg, d, w);
    let max = -9;
    for (let a = -Math.PI; a <= Math.PI; a += 0.001) {
      const cl = liftCurve(a, CL0, CLa, CLmax, CLmin, pos, neg, d, w);
      expect(Math.abs(cl - prev)).toBeLessThan(0.02);
      max = Math.max(max, cl);
      prev = cl;
    }
    expect(max).toBeCloseTo(CLmax, 3);
    expect(liftCurve(0, CL0, CLa, CLmax, CLmin, pos, neg, d, w)).toBeCloseTo(CL0, 6);
    expect(liftCurve(pos + 0.2, CL0, CLa, CLmax, CLmin, pos, neg, d, w)).toBeLessThan(CLmax * 0.8);
  });

  it('ISA density', () => {
    expect(isa(0).rho).toBeCloseTo(1.225, 3);
    expect(isa(3048).rho).toBeCloseTo(0.9046, 2);
  });

  it('ditch reason: Bay vs Pacific', () => {
    expect(ditchReason(-3000, -15000)).toBe('Ditched in the Bay');
    expect(ditchReason(-16000, -30000)).toBe('Ditched in the Pacific');
    expect(ditchReason(-11000, -15000)).toBe('Ditched in the Pacific');
  });
});

describe('ground handling', () => {
  it.each(IDS)('%s sits perfectly still at rest for 60 s', (id) => {
    const { sim, s } = setup(id);
    sim.reset({ x: 0, z: 0, heading: 297.9, onGround: true, flaps: 1, throttle: 0 });
    expect(s.onGround).toBe(true);
    expect(s.altitudeAGL).toBeLessThan(0.05);
    expect(s.position.y).toBeCloseTo(4 + AIRCRAFT[id].gearHeight, 0);
    const p0 = s.position.clone();
    const c = controlsFor(s, { throttle: 0 });
    let maxV = 0;
    run(sim, 60, c, () => (maxV = Math.max(maxV, s.velocity.length())));
    expect(s.position.distanceTo(p0)).toBeLessThan(0.01);
    expect(maxV).toBeLessThan(0.005);
    expect(s.onGround).toBe(true);
    expect(s.crashed).toBe(false);
    expect(Math.abs(s.heading - 297.9)).toBeLessThan(0.01);
  });

  it('c172 full-throttle take-off roll 250–550 m', () => {
    const { liftoff, s } = takeoff('c172');
    expect(s.crashed).toBe(false);
    expect(liftoff.d).toBeGreaterThan(250);
    expect(liftoff.d).toBeLessThan(550);
  });

  it('b737 full-thrust take-off roll 1500–2600 m', () => {
    const { liftoff, s } = takeoff('b737');
    expect(s.crashed).toBe(false);
    expect(liftoff.d).toBeGreaterThan(1500);
    expect(liftoff.d).toBeLessThan(2600);
  });

  it('fa18 afterburner take-off is short (and shorter than dry)', () => {
    const ab = takeoff('fa18', 1).liftoff;
    const dry = takeoff('fa18', 0.94).liftoff;
    expect(ab.d).toBeLessThan(700);
    expect(dry.d).toBeGreaterThan(ab.d * 1.2);
  });

  it.each(['b737', 'fa18'])('%s decelerates stably from a 200 kt ground roll', (id) => {
    const { sim, s } = setup(id, { height: 4, runway: { x: 0, z: 0, heading: 0, length: 8000, width: 45 } });
    sim.reset({ x: 0, z: 3800, heading: 0, onGround: true, speed: 200 * KT, flaps: 0, throttle: 0 });
    expect(s.groundSpeed).toBeCloseTo(200 * KT, 1);
    const c = controlsFor(s, { throttle: 0, pitch: -0.5 });
    let airborne = 0;
    let maxLat = 0;
    let maxRoll = 0;
    run(sim, 60, c, (t) => {
      c.brake = t > 2 ? 1 : 0;
      if (!s.onGround) airborne += H;
      maxLat = Math.max(maxLat, Math.abs(s.position.x));
      maxRoll = Math.max(maxRoll, Math.abs(s.roll));
    });
    expect(s.crashed).toBe(false);
    expect(airborne).toBe(0);
    expect(maxLat).toBeLessThan(0.5);
    expect(maxRoll).toBeLessThan(1);
    expect(s.groundSpeed).toBeLessThan(0.05);
  });

  it('nosewheel steering turns the aircraft while taxiing', () => {
    const { sim, s } = setup('c172', { height: 4 });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: true, speed: 6 * KT, flaps: 0, throttle: 0 });
    const c = controlsFor(s, { yaw: 1, throttle: 0.3 });
    run(sim, 3, c);
    expect(s.heading).toBeGreaterThan(30);
    expect(s.heading).toBeLessThan(270);
    expect(s.crashed).toBe(false);
  });

  it('parking brake holds against a high-power run-up', () => {
    const { sim, s } = setup('c172');
    sim.reset({ x: 0, z: 0, heading: 0, onGround: true, flaps: 0, throttle: 0, parkingBrake: true });
    const p0 = s.position.clone();
    run(sim, 10, controlsFor(s, { throttle: 0.6, parkingBrake: true }));
    expect(s.position.distanceTo(p0)).toBeLessThan(0.05);
  });

  it('gear cannot retract on the ground; retracts in flight with an event', () => {
    const { sim, s, events } = setup('b737');
    sim.reset({ x: 0, z: 0, heading: 0, onGround: true, flaps: 1, throttle: 0 });
    run(sim, 1, controlsFor(s, { gearDown: false }));
    expect(s.gearDown).toBe(true);
    expect(s.gearPosition).toBe(1);
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 1000, speed: 220 * KT, flaps: 0, gearDown: true });
    const c = controlsFor(s, { gearDown: false });
    run(sim, 2, c);
    expect(s.gearDown).toBe(false);
    expect(s.gearPosition).toBeGreaterThan(0);
    expect(s.gearPosition).toBeLessThan(1);
    run(sim, 8, c);
    expect(s.gearPosition).toBe(0);
    expect(events.some((e) => e.type === 'aircraft:gear' && e.payload.down === false)).toBe(true);
  });

  it('flaps move at their rate and emit an event per detent change', () => {
    const { sim, s, events } = setup('c172');
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 600, speed: 70 * KT, flaps: 0 });
    run(sim, 1, controlsFor(s, { flapsDetent: 3 }));
    expect(s.flapsDetent).toBe(3);
    expect(s.flaps).toBeGreaterThan(0.05);
    expect(s.flaps).toBeLessThan(0.5);
    run(sim, 10, controlsFor(s, { flapsDetent: 3 }));
    expect(s.flaps).toBe(1);
    expect(s.flapsAngle).toBe(30);
    expect(events.filter((e) => e.type === 'aircraft:flaps')).toEqual([{ type: 'aircraft:flaps', payload: { detent: 3 } }]);
  });
});

describe('flight', () => {
  const cruise = { c172: 110, b737: 250, fa18: 350 };
  it.each(IDS)('%s trimmed cruise holds altitude ±30 m for 60 s hands-off', (id) => {
    const { sim, s } = setup(id, { height: 4 });
    sim.reset({ x: 0, z: 0, heading: 280, onGround: false, alt: 900, speed: cruise[id] * KT, flaps: 0, gearDown: false });
    expect(s.onGround).toBe(false);
    expect(s.airspeed / KT).toBeCloseTo(cruise[id], 0);
    const a0 = s.altitudeMSL;
    let dev = 0;
    run(sim, 60, controlsFor(s), () => (dev = Math.max(dev, Math.abs(s.altitudeMSL - a0))));
    expect(dev).toBeLessThan(30);
    expect(Math.abs(s.airspeed / KT - cruise[id])).toBeLessThan(5);
    expect(s.crashed).toBe(false);
  });

  it.each(IDS)('%s airborne spawns are trimmed for level flight', (id) => {
    for (const sp of SPAWNS.filter((x) => !x.onGround)) {
      const { sim, s } = setup(id, { height: 4 });
      sim.reset({ ...sp, x: 0, z: 0 });
      expect(s.gearDown).toBe(AIRCRAFT[id].retractableGear ? sp.gearDown : true);
      expect(s.airspeed).toBeGreaterThanOrEqual(sp.speed - 0.01);
      const a0 = s.altitudeMSL;
      let dev = 0;
      run(sim, 30, controlsFor(s), () => (dev = Math.max(dev, Math.abs(s.altitudeMSL - a0))));
      expect(dev, `${id} @ ${sp.id}`).toBeLessThan(30);
    }
  });

  it('keeps the trimmed airspeed when spawned into wind', () => {
    const settings = { wind: { speedKt: 15, fromDeg: 270 } };
    const { sim, s } = setup('c172', { height: 4 }, { settings });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 600, speed: 100 * KT, flaps: 0 });
    expect(s.airspeed / KT).toBeCloseTo(100, 0);
    expect(s.velocity.x).toBeGreaterThan(5); // drifting east with a westerly
    run(sim, 5, controlsFor(s));
    expect(Math.abs(s.airspeed / KT - 100)).toBeLessThan(8);
  });

  it('uses a getWind provider when given', () => {
    const getWind = (x, y, z, out) => {
      out.x = 0;
      out.y = 0;
      out.z = 10;
    };
    const { sim, s } = setup('c172', { height: 4 }, { getWind });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 600, speed: 100 * KT, flaps: 0 });
    run(sim, 1, controlsFor(s));
    expect(s.wind.z).toBe(10);
    expect(s.airspeed - s.groundSpeed).toBeGreaterThan(8); // headwind
  });

  const stallCases = [
    ['c172', 0, 'stallClean'],
    ['c172', 3, 'stall'],
    ['b737', 0, 'stallClean'],
    ['b737', 3, 'stall'],
  ];
  it.each(stallCases)('%s (flaps %i) stalls near the published %s speed', (id, flaps, key) => {
    const { sim, s, events } = setup(id, { height: 4 });
    const cfg = AIRCRAFT[id];
    const vpub = cfg.vSpeeds[key];
    sim.reset({ x: 0, z: 0, heading: 90, onGround: false, alt: 600, speed: vpub * 1.3 * KT, flaps, gearDown: true });
    const pilot = createTestPilot(sim);
    const a0 = s.altitudeMSL;
    const c = controlsFor(s, { throttle: 0 });
    let stallKias = null;
    let warnKias = null;
    let t = 0;
    while (t < 240 && stallKias === null) {
      c.pitch = pilot.holdAltitude(a0, H);
      sim.update(H, c);
      t += H;
      if (s.stallWarning && warnKias === null) warnKias = s.ias / KT;
      if (s.stall) stallKias = s.ias / KT;
    }
    expect(stallKias).not.toBeNull();
    expect(Math.abs(stallKias - vpub) / vpub).toBeLessThan(0.12);
    expect(warnKias).toBeGreaterThan(stallKias + 2); // warning comes first
    expect(events.some((e) => e.type === 'aircraft:stall' && e.payload.stall === true)).toBe(true);
  });

  it('ground spawns get take-off trim (airliner nose-up, FBW none)', () => {
    const t = {};
    for (const id of IDS) {
      const { sim, s } = setup(id);
      sim.reset({ x: 0, z: 0, heading: 0, onGround: true, flaps: 1, throttle: 0 });
      t[id] = s.trim;
    }
    expect(t.b737).toBeGreaterThan(0.1);
    expect(Math.abs(t.c172)).toBeLessThan(0.3);
    expect(t.fa18).toBe(0);
  });

  it.each([true, false])('stability assist %s: releasing the stick holds the attitude via auto-trim', (assist) => {
    const settings = { flightAssist: assist };
    const { sim, s } = setup('c172', { height: 4 }, { settings });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 800, speed: 100 * KT, flaps: 0 });
    const trim0 = s.trim;
    const c = controlsFor(s);
    let t = 0;
    // keyboard-like tap on "pitch up": ramp in for 0.4 s, then auto-centre
    while (t < 0.8) {
      c.pitch = t < 0.4 ? Math.min(1, c.pitch + 1.4 * H) : Math.max(0, c.pitch - 3.2 * H);
      sim.update(H, c);
      t += H;
    }
    run(sim, 0.5, c);
    const p0 = s.pitch;
    expect(p0).toBeGreaterThan(5);
    run(sim, 4, c);
    if (assist) {
      expect(Math.abs(s.pitch - p0)).toBeLessThan(2.5);
      expect(s.autoTrim).toBeGreaterThan(0);
    } else {
      expect(s.autoTrim).toBe(0);
      expect(s.trim).toBe(trim0);
    }
  });

  it('fa18 fly-by-wire rolls at ~220°/s and holds bank when released', () => {
    const { sim, s } = setup('fa18', { height: 4 });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 1500, speed: 350 * KT, flaps: 0, gearDown: false });
    let pmax = 0;
    const c = controlsFor(s, { roll: 1 });
    run(sim, 1.5, c, () => (pmax = Math.max(pmax, -s.angularVelocity.z)));
    expect((pmax * 180) / Math.PI).toBeGreaterThan(190);
    expect((pmax * 180) / Math.PI).toBeLessThan(250);
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 1500, speed: 350 * KT, flaps: 0, gearDown: false });
    c.roll = 0.3;
    let t = 0;
    while (s.roll < 30 && t < 5) {
      sim.update(H, c);
      t += H;
    }
    c.roll = 0;
    run(sim, 10, c);
    expect(s.roll).toBeGreaterThan(25);
    expect(s.roll).toBeLessThan(40);
  });

  it('fa18 fly-by-wire limits g', () => {
    const { sim, s } = setup('fa18', { height: 4 });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 2000, speed: 450 * KT, flaps: 0, gearDown: false });
    let gmax = 0;
    run(sim, 4, controlsFor(s, { pitch: 1, throttle: 1 }), () => (gmax = Math.max(gmax, s.gForce)));
    expect(gmax).toBeGreaterThan(5);
    expect(gmax).toBeLessThan(8.5);
  });
});

describe('landing & crashes', () => {
  function approach(id, { gearDown = true, flareHeight, withLander = true, sinkPitch = 0 } = {}) {
    const { sim, s, events } = setup(id);
    const cfg = AIRCRAFT[id];
    sim.reset({
      x: 0,
      z: 3000,
      heading: 0,
      onGround: false,
      alt: 4 + cfg.gearHeight + 63,
      speed: (cfg.vSpeeds.vref + 5) * KT,
      flaps: 3,
      gearDown,
    });
    const lander = createAutoLander(sim, { flareHeight });
    const c = controlsFor(s);
    let t = 0;
    while (t < 150 && !s.crashed) {
      if (withLander) lander.step(c, H);
      else {
        c.throttle = 0;
        c.pitch = sinkPitch;
      }
      sim.update(H, c);
      t += H;
      if (lander.phase === 'rollout' && s.groundSpeed < 0.05) break;
    }
    return { sim, s, events };
  }

  it.each([
    ['c172', undefined],
    ['fa18', undefined],
    ['b737', 12],
  ])('%s lands normally on the runway and stops', (id, flareHeight) => {
    const { s, events } = approach(id, { flareHeight });
    expect(s.crashed).toBe(false);
    expect(s.onGround).toBe(true);
    expect(s.groundSpeed).toBeLessThan(0.1);
    const td = events.find((e) => e.type === 'aircraft:touchdown');
    expect(td).toBeTruthy();
    expect(td.payload.verticalSpeed).toBeLessThan(0);
    expect(td.payload.verticalSpeed).toBeGreaterThan(-4);
    expect(td.payload.groundSpeed).toBeGreaterThan(20);
  });

  it('gear-up landing crashes', () => {
    const { s } = approach('b737', { gearDown: false, flareHeight: 12 });
    expect(s.crashed).toBe(true);
    expect(s.crashReason).toMatch(/gear-up/i);
  });

  it('touchdown faster than 4 m/s is a hard landing', () => {
    // steep (−5.5°) approach flown straight into the runway without a flare: ~7 m/s sink
    const { sim, s, events } = setup('b737');
    sim.reset({ x: 0, z: 3000, heading: 0, onGround: false, alt: 4 + 3 + 80, speed: 145 * KT, flaps: 3, gearDown: true });
    const lander = createAutoLander(sim, { flareHeight: 0, gamma: -5.5 });
    const c = controlsFor(s);
    let t = 0;
    while (!s.crashed && t < 60) {
      lander.step(c, H);
      sim.update(H, c);
      t += H;
    }
    expect(s.crashed).toBe(true);
    expect(s.crashReason).toBe('Hard landing');
    const td = events.find((e) => e.type === 'aircraft:touchdown');
    expect(td.payload.verticalSpeed).toBeLessThan(-4);
  });

  it.each([
    [3000, 'Ditched in the Bay'],
    [-16000, 'Ditched in the Pacific'],
  ])('water contact at x=%i crashes: %s', (x0, reason) => {
    const { sim, s } = setup('c172', { height: 4, water: (x) => x > 1000 || x < -14000 });
    sim.reset({ x: x0, z: 0, heading: 90, onGround: false, alt: 40, speed: 60 * KT, flaps: 0 });
    run(sim, 60, controlsFor(s, { pitch: -0.2, throttle: 0 }));
    expect(s.crashed).toBe(true);
    expect(s.crashReason).toBe(reason);
  });

  it('collision provider triggers a crash and the aircraft freezes', () => {
    const { sim, s } = setup('c172', {
      height: 4,
      boxes: [{ name: 'Test Tower', x: 0, z: -1500, w: 30, d: 30, h: 400 }],
    });
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 150, speed: 100 * KT, flaps: 0 });
    run(sim, 60, controlsFor(s));
    expect(s.crashed).toBe(true);
    expect(s.crashReason).toBe('Collided with Test Tower');
    const p = s.position.clone();
    sim.update(0.05, controlsFor(s, { throttle: 1 }));
    expect(s.position.equals(p)).toBe(true);
    // reset clears the crash
    sim.reset({ x: 0, z: 0, heading: 0, onGround: true, flaps: 0, throttle: 0 });
    expect(s.crashed).toBe(false);
    expect(s.crashReason).toBe(null);
  });

  it.each(IDS)('%s survives 10k steps of random inputs without NaN', (id) => {
    const { sim, s } = setup(id);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    sim.reset({ x: 0, z: 0, heading: 0, onGround: false, alt: 1500, speed: 180 * KT, flaps: 0, gearDown: false });
    const c = controlsFor(s);
    let bad = 0;
    let crashes = 0;
    const vals = () => [
      s.position.x, s.position.y, s.position.z, s.velocity.length(), s.quaternion.w, s.airspeed,
      s.aoa, s.sideslip, s.gForce, s.pitch, s.roll, s.heading, s.altitudeAGL, s.engineRpm, s.thrust,
    ];
    for (let i = 0; i < 10000; i++) {
      if (i % 25 === 0) {
        c.pitch = rnd() * 2 - 1;
        c.roll = rnd() * 2 - 1;
        c.yaw = rnd() * 2 - 1;
        c.throttle = rnd();
        c.brake = rnd();
        c.flapsDetent = Math.floor(rnd() * 7);
        c.gearDown = rnd() > 0.5;
        c.trim = rnd() * 2 - 1;
      }
      sim.update(rnd() * 0.1, c);
      for (const v of vals()) if (!Number.isFinite(v)) bad++;
      if (s.crashed) {
        crashes++;
        sim.reset({ x: 0, z: 0, heading: rnd() * 360, onGround: rnd() > 0.5, alt: 800, speed: 150 * KT });
      }
    }
    expect(bad).toBe(0);
    expect(s.crashReason === null || s.crashReason !== 'Numerical failure').toBe(true);
    expect(crashes).toBeLessThan(10000);
  }, 30000);
});

describe('performance', () => {
  it('simulates much faster than real time', () => {
    const { sim, s } = setup('b737');
    sim.reset({ x: 0, z: 0, heading: 0, onGround: true, flaps: 1, throttle: 0 });
    const c = controlsFor(s, { throttle: 1 });
    const t0 = performance.now();
    run(sim, 30, c);
    const msPerSimSecond = (performance.now() - t0) / 30;
    expect(msPerSimSecond).toBeLessThan(25); // typically ~1–3 ms
  });
});
