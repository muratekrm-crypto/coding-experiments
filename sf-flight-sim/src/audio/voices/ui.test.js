import { describe, it, expect } from 'vitest';
import { nextRingStep, ringHz, RING_STEPS, RING_RESET_S, UI_SOUNDS } from './ui.js';

describe('mission ring chime scale', () => {
  it('consecutive rings climb the major pentatonic, cap at the top, reset after a pause', () => {
    let prev = null;
    const steps = [];
    for (let i = 0; i < 10; i++) {
      prev = nextRingStep(prev, i * 3);
      steps.push(prev.step);
    }
    expect(steps).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 7, 7]);
    expect(nextRingStep(prev, 27 + RING_RESET_S + 0.1).step).toBe(0);
    expect(nextRingStep(null, 5).step).toBe(0);
  });

  it('pitches: E5 upwards in pentatonic steps (root, 2nd, 3rd, 5th, 6th, octave …)', () => {
    expect(ringHz(0)).toBeCloseTo(659.25, 2);
    expect(ringHz(3) / ringHz(0)).toBeCloseTo(2 ** (7 / 12), 6); // a fifth
    expect(ringHz(5) / ringHz(0)).toBeCloseTo(2, 6); // octave
    expect(ringHz(99)).toBeCloseTo(ringHz(RING_STEPS.length - 1), 6);
    expect(UI_SOUNDS).toEqual(['ring', 'missionComplete', 'missionFail']);
  });
});
