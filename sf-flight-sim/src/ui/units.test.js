import { describe, it, expect } from 'vitest';
import {
  speedValue, altValue, vsValue, distValue, knotsTo, wrap360, angleDiff, formatHeading,
  formatClock, nextTimePreset, TIME_PRESETS, groupInt, touchdownRating, timeBandKey,
} from './units.js';

describe('units', () => {
  it('converts speeds', () => {
    expect(speedValue(51.4444, 'imperial')).toBeCloseTo(100, 2);
    expect(speedValue(10, 'metric')).toBeCloseTo(36, 6);
    expect(knotsTo(100, 'imperial')).toBe(100);
    expect(knotsTo(100, 'metric')).toBeCloseTo(185.2, 1);
  });
  it('converts altitude, vertical speed and distance', () => {
    expect(altValue(304.8, 'imperial')).toBeCloseTo(1000, 6);
    expect(altValue(304.8, 'metric')).toBeCloseTo(304.8, 6);
    expect(vsValue(-5.08, 'imperial')).toBeCloseTo(-1000, 0);
    expect(vsValue(-5.08, 'metric')).toBeCloseTo(-5.08, 6);
    expect(distValue(1852 * 4, 'imperial')).toBeCloseTo(4, 6);
    expect(distValue(2500, 'metric')).toBeCloseTo(2.5, 6);
  });
  it('wraps angles', () => {
    expect(wrap360(-10)).toBe(350);
    expect(wrap360(725)).toBe(5);
    expect(angleDiff(10, 350)).toBe(20);
    expect(angleDiff(350, 10)).toBe(-20);
    expect(angleDiff(180, 0)).toBe(180);
    expect(formatHeading(0)).toBe('360');
    expect(formatHeading(7.4)).toBe('007');
    expect(formatHeading(297.9)).toBe('298');
  });
  it('formats clock time and cycles presets', () => {
    expect(formatClock(16.5)).toBe('16:30');
    expect(formatClock(6.999)).toBe('07:00');
    expect(formatClock(24)).toBe('00:00');
    expect(nextTimePreset(16.5).h).toBeGreaterThan(16.5);
    expect(nextTimePreset(23.5)).toBe(TIME_PRESETS[0]);
    expect(timeBandKey(12)).toBe('tod_noon');
    expect(timeBandKey(2)).toBe('tod_night');
  });
  it('groups integers', () => {
    expect(groupInt(12500, 'en')).toBe('12,500');
    expect(groupInt(12500, 'tr')).toBe('12.500');
    expect(groupInt(-180, 'en')).toBe('−180');
  });
  it('rates touchdowns', () => {
    expect(touchdownRating(-0.3)).toBe('td_butter'); // ~60 fpm
    expect(touchdownRating(-0.9)).toBe('td_smooth'); // ~180 fpm
    expect(touchdownRating(-5)).toBe('td_ouch');
  });
});
