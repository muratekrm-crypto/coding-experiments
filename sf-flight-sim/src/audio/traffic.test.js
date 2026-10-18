import { describe, it, expect } from 'vitest';
import { TrafficVoice, SPOOL_TAU, trafficKind } from './voices/traffic.js';

/** Just enough of an AudioContext for the fly-by voice's own state (no audio is rendered). */
function fakeAc() {
  const param = () => ({ value: 0, setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {} });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), connect() {}, disconnect() {} });
  return { currentTime: 0, createGain: node, createBiquadFilter: node, createStereoPanner: node };
}

describe('AI fly-by voice', () => {
  it('engine power spools across phase flips; a new aircraft starts at its own power', () => {
    const ac = fakeAc();
    const v = new TrafficVoice({ ac, random: () => 0.5, counters: { wakes: 0 } }, {}, 0);
    v.build();
    const used = [];
    v._params = () => used.push(v.spool); // the tones/roar are driven by the spooled power
    const t = { active: true, kind: 'jet', distance: 500, pan: 0, doppler: 1, power: 0.45, alpha: 1 };
    v.snapParams(t); // the slot was handed this aircraft: no spool from the previous one
    expect(v.spool).toBe(0.45);
    // landing → rollout with reversers (0.45 → 0.8): a spool-up, not a 50 ms jump of the whine
    t.power = 0.8;
    ac.currentTime = 0.5;
    v.lastT = 0;
    v.apply(t);
    expect(v.spool).toBeCloseTo(0.45 + 0.35 * (1 - Math.exp(-0.5 / SPOOL_TAU)), 9);
    expect(used.at(-1)).toBe(v.spool);
    // a camera cut keeps the same aircraft's spool; a cut that hands the voice to another one does not
    const s = v.spool;
    v.jumpTo(t);
    expect(v.spool).toBe(s);
    v.jumpTo({ ...t, power: 0.25 }, true);
    expect(v.spool).toBe(0.25);
  });

  it('sound kinds from the ambient aircraft type', () => {
    expect(trafficKind('airliner')).toBe('jet');
    expect(trafficKind('helicopter')).toBe('heli');
    expect(trafficKind('c172')).toBe('prop');
  });
});
