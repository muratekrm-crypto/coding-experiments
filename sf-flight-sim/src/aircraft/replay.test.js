import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ReplayBuffer, ReplayController, createVisualState } from './replay.js';

function fakeState(t) {
  const s = createVisualState(3);
  return Object.assign(s, {
    position: new THREE.Vector3(t * 10, 100 + t, -t * 5),
    quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * 0.1),
    velocity: new THREE.Vector3(10, 1, -5),
    engineRpm: (t % 10) / 10,
    gearCompression: [t * 0.01, 0, 0],
    onGround: t < 3,
  });
}

function bus() {
  const events = [];
  return { events, emit: (type, payload) => events.push({ type, payload }) };
}

describe('ReplayBuffer', () => {
  it('keeps only the last 30 s of 30 Hz samples (ring buffer)', () => {
    const b = new ReplayBuffer({ duration: 30, rate: 30 });
    for (let i = 0; i <= 60 * 45; i++) b.record(i / 60, fakeState(i / 60));
    expect(b.count).toBe(b.capacity);
    expect(b.endTime).toBeCloseTo(45, 5);
    expect(b.length).toBeGreaterThan(29.9);
    expect(b.length).toBeLessThan(30.2);
    expect(b.startTime).toBeGreaterThan(14.8);
  });

  it('interpolates position, attitude and state between samples', () => {
    const b = new ReplayBuffer();
    for (let i = 0; i <= 600; i++) b.record(i / 60, fakeState(i / 60));
    const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() };
    const vs = createVisualState(3);
    expect(b.sample(5.0166, pose, vs)).toBe(true);
    expect(pose.position.x).toBeCloseTo(50.166, 1);
    expect(pose.position.y).toBeCloseTo(105.0166, 1);
    const expectedQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.50166);
    expect(Math.abs(pose.quaternion.dot(expectedQ))).toBeGreaterThan(0.99999);
    expect(vs.gearCompression[0]).toBeCloseTo(0.05, 2);
    expect(vs.onGround).toBe(false);
    b.sample(1, pose, vs);
    expect(vs.onGround).toBe(true);
    // clamps outside the recorded range
    b.sample(-5, pose, vs);
    expect(pose.position.x).toBeCloseTo(0, 5);
  });

  it('keeps events inside the window and restarts when time runs backwards (reset)', () => {
    const b = new ReplayBuffer({ duration: 10 });
    for (let i = 0; i <= 600; i++) {
      b.record(i / 60, fakeState(i / 60));
      if (i === 60) b.event(1, 'touchdown', { verticalSpeed: -1 });
      if (i === 540) b.event(9, 'crash', { reason: 'x' });
    }
    expect(b.eventsBetween(0, 10).map((e) => e.type)).toEqual(['touchdown', 'crash']);
    for (let i = 601; i <= 1200; i++) b.record(i / 60, fakeState(i / 60));
    expect(b.eventsBetween(0, 30).map((e) => e.type)).toEqual(['crash']);
    b.record(0.5, fakeState(0.5));
    expect(b.count).toBe(1);
    expect(b.events.length).toBe(0);
  });
});

describe('ReplayController', () => {
  it('pauses the sim, plays back with events, then restores the pause state', () => {
    const ctx = { paused: false, bus: bus() };
    const rc = new ReplayController(ctx, new ReplayBuffer());
    expect(rc.start()).toBe(false); // nothing recorded yet
    for (let i = 0; i <= 300; i++) rc.buffer.record(i / 60, fakeState(i / 60));
    rc.buffer.event(2, 'touchdown', {});
    expect(rc.start()).toBe(true);
    expect(ctx.paused).toBe(true);
    expect(ctx.bus.events.at(-1)).toEqual({ type: 'replay:state', payload: { active: true, duration: rc.duration } });
    const vs = createVisualState(3);
    let seen = [];
    let steps = 0;
    while (rc.active && steps < 1000) {
      const ev = rc.advance(1 / 30, vs);
      if (ev) seen = seen.concat(ev.map((e) => e.type));
      steps++;
    }
    expect(seen).toEqual(['touchdown']);
    expect(rc.active).toBe(false);
    expect(ctx.paused).toBe(false);
    expect(ctx.bus.events.at(-1)).toEqual({ type: 'replay:state', payload: { active: false } });
    expect(steps).toBeGreaterThan(140);
  });

  it('stop() restores a sim that was already paused', () => {
    const ctx = { paused: true, bus: bus() };
    const rc = new ReplayController(ctx, new ReplayBuffer());
    for (let i = 0; i <= 120; i++) rc.buffer.record(i / 60, fakeState(i / 60));
    rc.start();
    rc.stop();
    expect(ctx.paused).toBe(true);
  });
});
