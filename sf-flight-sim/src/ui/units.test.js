import { describe, it, expect } from 'vitest';
import { toSpeed, toAlt, toVs, toDist, fmtVs, fmtDist, fmtTime, fmtClock, fmtHeading, unitLabels } from './units.js';

describe('units', () => {
  it('converts speeds', () => {
    expect(toSpeed(51.4444, 'imperial')).toBeCloseTo(100, 2);
    expect(toSpeed(10, 'metric')).toBeCloseTo(36, 5);
  });
  it('converts altitudes and vertical speeds', () => {
    expect(toAlt(304.8, 'imperial')).toBeCloseTo(1000, 6);
    expect(toAlt(304.8, 'metric')).toBeCloseTo(304.8, 6);
    expect(toVs(5.08, 'imperial')).toBeCloseTo(1000, 6);
    expect(toVs(-2, 'metric')).toBe(-2);
  });
  it('converts distances', () => {
    expect(toDist(1852, 'imperial')).toBeCloseTo(1, 9);
    expect(toDist(2500, 'metric')).toBeCloseTo(2.5, 9);
    expect(fmtDist(1852 * 4.24, 'imperial')).toBe('4.2');
    expect(fmtDist(1852 * 17.4, 'imperial')).toBe('17');
  });
  it('formats vertical speed with a typographic sign', () => {
    expect(fmtVs(-3.3, 'imperial')).toBe('−650');
    expect(fmtVs(5.08, 'imperial')).toBe('+1000');
    expect(fmtVs(0.001, 'imperial')).toBe('0');
    expect(fmtVs(-1.25, 'metric')).toBe('−1.3');
  });
  it('formats clock, timer and heading', () => {
    expect(fmtClock(16.5)).toBe('16:30');
    expect(fmtClock(6.999)).toBe('07:00');
    expect(fmtTime(83.46)).toBe('1:23.4');
    expect(fmtTime(9.05, false)).toBe('0:09');
    expect(fmtHeading(0.2)).toBe('360');
    expect(fmtHeading(4.6)).toBe('005');
    expect(fmtHeading(-90)).toBe('270');
  });
  it('labels units, aviation abbreviations stay English', () => {
    expect(unitLabels('imperial', 'tr')).toMatchObject({ speed: 'KT', alt: 'FT', vs: 'FPM', dist: 'NM' });
    expect(unitLabels('metric', 'tr').speed).toBe('KM/SA');
    expect(unitLabels('metric', 'en').speed).toBe('KM/H');
  });
});
