/** Whoever stands on a foot does not slide on it (docs/briefs/A07.md): measured on the joints that are drawn. */
import { describe, expect, it } from 'vitest';
import { rehearse, watchFeet } from './troupe.mjs';

describe.each(['fenwick', 'halloran', 'lind', 'child_plaits', 'commuter_case'])('%s', (look) => {
  it.each([0.7, 1.2, 1.8])('stands on the foot that carries, in curves at %s m/s', (speed) => {
    const play = rehearse('eight', { speed, look });
    const { found, see } = watchFeet();
    play.advance(14, see);
    expect(found.steps).toBeGreaterThan(14);
    expect(found.drift).toBeLessThan(0.02);
    expect(found.deepest).toBeGreaterThan(-0.015);
    expect(found.highest).toBeLessThan(0.02);
  });

  it.each([0.7, 1.2, 1.8])('starts, stops and turns on the spot without sliding, at %s m/s', (speed) => {
    const play = rehearse('legs', { speed, look });
    const { found, see } = watchFeet();
    play.advance(24, see);
    expect(found.steps).toBeGreaterThan(20);
    expect(found.drift).toBeLessThan(0.02);
    expect(found.deepest).toBeGreaterThan(-0.015);
    expect(found.highest).toBeLessThan(0.02);
  });
});
