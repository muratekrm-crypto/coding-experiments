import { describe, it, expect } from 'vitest';
import { scoreLanding, scoreRings, ringCrossing, touchdownGrade, starsFor, gradeFor, isBetter } from './scoring.js';

describe('landing score', () => {
  it('perfect landing scores 100 / 3 stars', () => {
    const r = scoreLanding({ sinkFpm: 90, lateralM: 0.5, fromAimM: 10, speedKt: 138, vrefKt: 142, widthM: 61 });
    expect(r.total).toBe(100);
    expect(r.stars).toBe(3);
    expect(r.grade).toBe('S');
  });
  it('penalises each criterion independently', () => {
    const good = { sinkFpm: 90, lateralM: 0.5, fromAimM: 10, speedKt: 65, vrefKt: 65, widthM: 45 };
    expect(scoreLanding({ ...good, sinkFpm: 700 }).parts.rate).toBe(0);
    expect(scoreLanding({ ...good, lateralM: -22.5 }).parts.centreline).toBe(0);
    expect(scoreLanding({ ...good, fromAimM: -600 }).parts.aim).toBe(0);
    expect(scoreLanding({ ...good, speedKt: 95 }).parts.speed).toBe(0);
    const mid = scoreLanding({ ...good, sinkFpm: 410 });
    expect(mid.parts.rate).toBeGreaterThan(10);
    expect(mid.parts.rate).toBeLessThan(15);
  });
  it('grades and stars are monotonic', () => {
    let prev = -1;
    for (let s = 0; s <= 100; s += 5) {
      expect(starsFor(s)).toBeGreaterThanOrEqual(Math.max(prev, 0));
      prev = starsFor(s);
    }
    expect(gradeFor(96)).toBe('S');
    expect(gradeFor(10)).toBe('F');
  });
  it('touchdown grades', () => {
    expect(touchdownGrade(-60)).toBe('butter');
    expect(touchdownGrade(200)).toBe('smooth');
    expect(touchdownGrade(900)).toBe('hard');
  });
});

describe('ring course score', () => {
  it('par time is 100, twice par is 50, missed rings cost time and cap stars', () => {
    expect(scoreRings({ timeS: 60, parS: 60 }).total).toBe(100);
    expect(scoreRings({ timeS: 120, parS: 60 }).total).toBe(50);
    expect(scoreRings({ timeS: 1000, parS: 60 }).total).toBe(10);
    const m = scoreRings({ timeS: 40, parS: 60, missed: 1 });
    expect(m.effectiveTimeS).toBe(45);
    expect(m.total).toBe(92);
    expect(m.stars).toBe(2);
    expect(m.grade).toBe('A');
  });
  it('isBetter compares score then time', () => {
    expect(isBetter({ total: 80, timeS: 50 }, null)).toBe(true);
    expect(isBetter({ total: 80, timeS: 50 }, { total: 90, timeS: 40 })).toBe(false);
    expect(isBetter({ total: 90, timeS: 38 }, { total: 90, timeS: 40 })).toBe(true);
  });
});

describe('ring crossing', () => {
  const ring = { x: 0, y: 35, z: 0, nx: 1, ny: 0, nz: 0, radius: 20 };
  it('detects a centred pass and its direction', () => {
    const r = ringCrossing({ x: -5, y: 36, z: 1 }, { x: 5, y: 34, z: -1 }, ring);
    expect(r.dist).toBeLessThan(1.5);
    expect(r.forward).toBe(true);
    expect(ringCrossing({ x: 5, y: 35, z: 0 }, { x: -5, y: 35, z: 0 }, ring).forward).toBe(false);
  });
  it('reports the miss distance and ignores segments that do not cross', () => {
    expect(ringCrossing({ x: -5, y: 90, z: 0 }, { x: 5, y: 90, z: 0 }, ring).dist).toBeCloseTo(55, 6);
    expect(ringCrossing({ x: 1, y: 35, z: 0 }, { x: 5, y: 35, z: 0 }, ring)).toBe(null);
  });
});
