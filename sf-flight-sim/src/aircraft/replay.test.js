import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ReplayBuffer, ReplayPlayer, createReplayState } from './replay.js';

function fakeState() {
  return {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    gearCompression: [0, 0, 0],
    flapsAngle: 0,
    engineRpm: 0.5,
    onGround: false,
    crashed: false,
    crashReason: null,
    lightsOn: true,
  };
}

/** Flies a straight line at 50 m/s for `seconds`, recording at 1/hz steps. */
function fly(buffer, seconds, hz = 60, t0 = 0) {
  const s = fakeState();
  const dt = 1 / hz;
  let t = t0;
  for (let i = 0; i < Math.round(seconds * hz); i++) {
    t += dt;
    s.position.set(t * 50, 100 + Math.sin(t), 0);
    s.velocity.set(50, Math.cos(t), 0);
    s.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), t * 0.1);
    s.surfaces.elevator = Math.sin(t);
    s.flapsAngle = t;
    buffer.record(s, dt);
  }
  return s;
}

describe('ReplayBuffer', () => {
  it('keeps only the last 30 s (ring buffer wraps)', () => {
    const b = new ReplayBuffer({ seconds: 30, rate: 120 });
    fly(b, 75, 60);
    expect(b.count).toBeLessThanOrEqual(b.capacity);
    expect(b.duration).toBeCloseTo(30, 1);
    expect(b.endTime).toBeCloseTo(75, 3);
    expect(b.startTime).toBeCloseTo(45, 1);
  });

  it('does not overflow at frame rates above the sample rate', () => {
    const b = new ReplayBuffer({ seconds: 30, rate: 120 });
    fly(b, 40, 240);
    expect(b.duration).toBeGreaterThan(29.5);
    expect(b.duration).toBeLessThanOrEqual(30.01);
  });

  it('samples recorded values exactly and interpolates linearly', () => {
    const b = new ReplayBuffer({ seconds: 30, rate: 120 });
    fly(b, 10, 60);
    const out = createReplayState();
    const t = 5; // exactly a recorded instant
    b.sample(t, out);
    expect(out.position.x).toBeCloseTo(t * 50, 3);
    expect(out.flapsAngle).toBeCloseTo(t, 3);
    expect(out.surfaces.elevator).toBeCloseTo(Math.sin(t), 3);
    // halfway between two samples → linear blend
    const t2 = 5 + 0.5 / 60;
    b.sample(t2, out);
    expect(out.position.x).toBeCloseTo(t2 * 50, 3);
    expect(out.quaternion.length()).toBeCloseTo(1, 5);
    const expected = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), t2 * 0.1);
    expect(Math.abs(out.quaternion.dot(expected))).toBeGreaterThan(0.99999);
  });

  it('clamps outside the window and records flags / crash reason', () => {
    const b = new ReplayBuffer({ seconds: 30, rate: 120 });
    const s = fly(b, 5, 60);
    s.crashed = true;
    s.crashReason = 'Collided with Salesforce Tower';
    b.record(s, 1 / 60);
    const out = createReplayState();
    b.sample(1e9, out);
    expect(out.crashed).toBe(true);
    expect(out.crashReason).toBe('Collided with Salesforce Tower');
    b.sample(-1e9, out);
    expect(out.crashed).toBe(false);
    expect(b.findFlagRise('crashed')).toBeCloseTo(b.endTime, 5);
  });

  it('logs events and forgets them when they leave the window', () => {
    const b = new ReplayBuffer({ seconds: 30, rate: 120 });
    fly(b, 5, 60);
    b.event('touchdown', { verticalSpeed: -1.5 });
    expect(b.eventsBetween(0, 10)).toHaveLength(1);
    fly(b, 40, 60, 5);
    expect(b.events).toHaveLength(0);
  });
});

describe('ReplayPlayer', () => {
  it('plays the window and loops after a short hold', () => {
    const b = new ReplayBuffer({ seconds: 30, rate: 120 });
    fly(b, 12, 60);
    const p = new ReplayPlayer(b);
    let loops = 0;
    p.onLoop = () => loops++;
    expect(p.start()).toBe(true);
    const first = p.step(0).state.position.x;
    expect(first).toBeCloseTo(b.startTime * 50, 1);
    for (let i = 0; i < 60 * 14; i++) p.step(1 / 60);
    expect(loops).toBe(0); // 12 s window + 3 s hold not yet over
    for (let i = 0; i < 60 * 2; i++) p.step(1 / 60);
    expect(loops).toBe(1);
  });

  it('refuses to start without data', () => {
    const p = new ReplayPlayer(new ReplayBuffer());
    expect(p.start()).toBe(false);
    expect(p.active).toBe(false);
  });
});
