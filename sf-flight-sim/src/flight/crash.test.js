// Landings, touchdown events and every crash path: hard landing, gear-up landing, water (Bay /
// Pacific), obstacle collision (names the label), wingtip strike; crashed aircraft freeze.
import { describe, it, expect } from 'vitest';
import { makeSim, run, airSpawn, scriptedLanding, RUNWAY } from './test-helpers.js';
import { AIRCRAFT } from './aircraft-configs.js';
import { KT, FPM } from '../core/geo.js';

const IDS = ['c172', 'b737', 'fa18'];

function approachSpawn(id, over = {}) {
  const cfg = AIRCRAFT[id];
  return airSpawn({ z: 1800, alt: RUNWAY.height + cfg.gearHeight + 12, speed: cfg.vSpeeds.vref * KT, flaps: 3, gearDown: true, ...over });
}

describe('landing', () => {
  for (const id of IDS) {
    it(`${id}: a flared touchdown at about −150 fpm is not a crash and fires aircraft:touchdown`, () => {
      const ctx = makeSim(id, { spawn: approachSpawn(id) });
      ctx.controls.flapsDetent = ctx.sim.state.flapsDetent;
      const r = scriptedLanding(ctx, { vsTarget: -150 * FPM });
      console.log(`[landing] ${id}: touchdown ${(r.tdEvent?.verticalSpeed / FPM).toFixed(0)} fpm at ${(r.td?.ias).toFixed(0)} kt, pitch ${r.td?.pitch.toFixed(1)}°`);
      expect(r.crashed).toBe(false);
      expect(r.tdEvent).toBeTruthy();
      expect(r.tdEvent.verticalSpeed).toBeLessThan(0);
      expect(r.tdEvent.verticalSpeed).toBeGreaterThan(-1.6);
      expect(r.tdEvent.groundSpeed).toBeGreaterThan(20);
      expect(r.tdEvent.runway).toBe('runway');
      expect(r.stoppedOn).toBe('runway');
      expect(ctx.sim.state.groundSpeed).toBeLessThan(0.3);
    });
  }

  it('a 5.5 m/s slam onto the runway is a "Hard landing"', () => {
    const ctx = makeSim('c172', { spawn: approachSpawn('c172') });
    ctx.controls.flapsDetent = ctx.sim.state.flapsDetent;
    const r = scriptedLanding(ctx, { vsTarget: -5.5 });
    expect(r.crashed).toBe(true);
    expect(r.crashReason).toBe('Hard landing');
  });

  for (const id of ['b737', 'fa18']) {
    it(`${id}: landing with the gear up is a "Gear-up landing"`, () => {
      const ctx = makeSim(id, { spawn: approachSpawn(id, { gearDown: false }) });
      ctx.controls.flapsDetent = ctx.sim.state.flapsDetent;
      ctx.controls.gearDown = false;
      expect(ctx.sim.state.gearPosition).toBe(0);
      const r = scriptedLanding(ctx, { vsTarget: -150 * FPM });
      expect(r.crashed).toBe(true);
      expect(r.crashReason).toBe('Gear-up landing');
    });
  }

  it('the gear still in transit at touchdown does not hold the aircraft up', () => {
    const ctx = makeSim('b737', { spawn: approachSpawn('b737', { gearDown: false }) });
    ctx.controls.flapsDetent = ctx.sim.state.flapsDetent;
    ctx.controls.gearDown = true; // selected down too late: ~12 m above the runway, 8 s to lock
    const r = scriptedLanding(ctx, { vsTarget: -2.5 });
    expect(r.crashed).toBe(true);
    expect(r.crashReason).toBe('Gear-up landing');
  });
});

describe('crashes', () => {
  it('water contact east of x = −14 km is "Ditched in the Bay"', () => {
    const ctx = makeSim('c172', { spawn: approachSpawn('c172', { x: -8000, z: 0, alt: 15 }) });
    const r = scriptedLanding(ctx, { vsTarget: -1 });
    expect(r.crashed).toBe(true);
    expect(r.crashReason).toBe('Ditched in the Bay');
  });

  it('water contact west of x = −14 km is "Ditched in the Pacific"', () => {
    const ctx = makeSim('b737', { spawn: approachSpawn('b737', { x: -20000, z: 0, alt: 20 }) });
    const r = scriptedLanding(ctx, { vsTarget: -1 });
    expect(r.crashed).toBe(true);
    expect(r.crashReason).toBe('Ditched in the Pacific');
  });

  for (const id of IDS) {
    it(`${id}: flying into an obstacle names it ("Collided with Test Tower")`, () => {
      const { sim, controls } = makeSim(id, { spawn: airSpawn({ x: 400, z: -7000, alt: 250, heading: 0, speed: 160 * KT }) });
      run(sim, controls, 60);
      expect(sim.state.crashed).toBe(true);
      expect(sim.state.crashReason).toBe('Collided with Test Tower');
      expect(Math.abs(sim.state.position.z - -9000)).toBeLessThan(60);
    });
  }

  it('a wingtip touching the ground at speed is a crash', () => {
    const { sim, controls } = makeSim('c172', { flightAssist: false, spawn: approachSpawn('c172', { alt: 8 }) });
    controls.flapsDetent = sim.state.flapsDetent;
    run(sim, controls, 20, (st) => {
      controls.roll = st.roll < 70 ? 1 : 0.2;
      controls.pitch = -0.2;
    });
    expect(sim.state.crashed).toBe(true);
    expect(sim.state.crashReason).toBe('Wingtip struck the ground');
  });

  it('after a crash the aircraft freezes; reset() brings it back', () => {
    const { sim, controls } = makeSim('c172', { spawn: airSpawn({ x: 400, z: -8500, alt: 150, speed: 110 * KT }) });
    controls.throttle = 1;
    run(sim, controls, 30);
    expect(sim.state.crashed).toBe(true);
    const p = sim.state.position.clone();
    const q = sim.state.quaternion.clone();
    run(sim, controls, 5);
    expect(sim.state.position.equals(p)).toBe(true);
    expect(sim.state.quaternion.equals(q)).toBe(true);
    expect(sim.state.velocity.length()).toBe(0);
    expect(sim.state.thrust).toBe(0);
    sim.reset(airSpawn());
    expect(sim.state.crashed).toBe(false);
    expect(sim.state.crashReason).toBe(null);
    run(sim, controls, 1);
    expect(sim.state.crashed).toBe(false);
  });

  it('parked at walking pace next to an obstacle is not a collision', () => {
    const { sim, controls } = makeSim('c172', { spawn: { x: 400, z: -8960, alt: 3, heading: 0, onGround: true, flaps: 0, throttle: 0 } });
    run(sim, controls, 3);
    expect(sim.state.crashed).toBe(false);
  });
});
