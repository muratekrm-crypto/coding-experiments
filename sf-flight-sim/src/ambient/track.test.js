import { describe, it, expect } from 'vitest';
import { Track, filletPath, filletLoop, headingOf } from './track.js';

describe('filletPath', () => {
  it('keeps the end points, bounds the sample spacing and rounds corners with the requested radius', () => {
    const pts = [
      [0, 0],
      [1000, 0],
      [1000, 1000],
    ];
    const p = filletPath(pts, 200, 10);
    expect(p.x[0]).toBe(0);
    expect(p.z[0]).toBe(0);
    expect(p.x.at(-1)).toBeCloseTo(1000, 6);
    expect(p.z.at(-1)).toBeCloseTo(1000, 6);
    for (let i = 1; i < p.x.length; i++) expect(Math.hypot(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1])).toBeLessThanOrEqual(10.0001);
    // arc points are at distance R from the fillet centre (800, 200)
    let arcPts = 0;
    for (let i = 0; i < p.x.length; i++) {
      if (p.x[i] > 800.5 && p.z[i] < 199.5) {
        expect(Math.hypot(p.x[i] - 800, p.z[i] - 200)).toBeCloseTo(200, 3);
        arcPts++;
      }
    }
    expect(arcPts).toBeGreaterThan(10);
    // never passes through the sharp corner
    for (let i = 0; i < p.x.length; i++) expect(Math.hypot(p.x[i] - 1000, p.z[i])).toBeGreaterThan(50);
  });

  it('closed loops start and end at the same point with the same direction', () => {
    const p = filletLoop(
      [
        [0, 0],
        [500, 0],
        [500, 500],
        [0, 500],
      ],
      80,
      10,
    );
    const n = p.x.length;
    expect(p.x[0]).toBeCloseTo(p.x[n - 1], 6);
    expect(p.z[0]).toBeCloseTo(p.z[n - 1], 6);
    const h0 = headingOf(p.x[1] - p.x[0], p.z[1] - p.z[0]);
    const h1 = headingOf(p.x[n - 1] - p.x[n - 2], p.z[n - 1] - p.z[n - 2]);
    expect(Math.abs(h0 - h1)).toBeLessThan(1e-6);
  });
});

describe('Track timing', () => {
  const straight = (len, n) => {
    const x = [];
    const z = [];
    for (let i = 0; i < n; i++) {
      x.push(0);
      z.push((-len * i) / (n - 1));
    }
    return { x, z };
  };

  it('constant speed: duration = L / v and uniform motion', () => {
    const t = Track.fromPath(straight(1000, 101));
    t.fill('v', () => 50);
    t.finalize();
    expect(t.duration).toBeCloseTo(20, 9);
    const o = {};
    t.sample(10, o);
    expect(o.s).toBeCloseTo(500, 6);
    expect(o.heading).toBeCloseTo(0, 6); // moving north (−Z)
    expect(o.speed).toBeCloseTo(50, 9);
  });

  it('constant acceleration from rest is exact (s = a t² / 2)', () => {
    const a = 2;
    const t = Track.fromPath(straight(1600, 161));
    t.fill('v', (s) => Math.sqrt(2 * a * s));
    t.finalize();
    const o = {};
    for (const tau of [5, 10, 20, 35]) {
      t.sample(tau, o);
      expect(o.s).toBeCloseTo(0.5 * a * tau * tau, 4);
      expect(o.speed).toBeCloseTo(a * tau, 4);
    }
    expect(t.timeAtS(900)).toBeCloseTo(30, 4);
  });

  it('holds: the vehicle waits at a sample, then continues', () => {
    const t = Track.fromPath(straight(200, 21));
    t.fill('v', () => 10);
    t.v[10] = 0;
    t.hold[10] = 30;
    t.finalize();
    const o = {};
    t.sample(t.tArr[10] + 15, o);
    expect(o.s).toBeCloseTo(100, 6);
    expect(o.speed).toBe(0);
    t.sample(t.duration, o);
    expect(o.s).toBeCloseTo(200, 6);
  });

  it('reversing segments keep the bow heading', () => {
    const t = Track.fromPath(straight(100, 11));
    t.rev = new Uint8Array(11).fill(1);
    t.fill('v', () => 2);
    t.finalize();
    const o = {};
    t.sample(10, o);
    expect(o.heading).toBeCloseTo(180, 6); // moving north, bow pointing south
  });

  it('bank follows a coordinated turn', () => {
    const p = filletPath(
      [
        [0, 0],
        [0, -3000],
        [3000, -3000],
      ],
      2000,
      20,
    );
    const t = Track.fromPath(p, []);
    t.fill('v', () => 90);
    t.finalize({ bank: true, maxBank: 40, bankSmoothM: 50 });
    const o = {};
    // mid-turn (right turn north → east): bank ≈ atan(v² / (g R)) ≈ 22.4°
    const tMid = t.timeAtS(t.length / 2);
    t.sample(tMid, o);
    expect(o.bank).toBeGreaterThan(19);
    expect(o.bank).toBeLessThan(25);
  });
});
