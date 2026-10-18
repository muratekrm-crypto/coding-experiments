import { describe, it, expect } from 'vitest';
import {
  pistonFiringHz, propBladePassHz, fanShaftHz, fanBladePassHz, buzzsawAmount, pistonLevels, jetLevels, windLevel, windCenterHz,
  buffetAmount, rollingLevels, touchdownIntensity, distanceGain, airAbsorptionHz, travelDelay, dopplerFactor, dopplerMoving, trafficVelocity, referenceDistance,
  equalPower, smoothstep, JET_PROFILES, INTERIOR_MIX, SPEED_OF_SOUND,
} from './curves.js';

const T = JET_PROFILES.turbofan;
const F = JET_PROFILES.fighter;

describe('physical frequencies', () => {
  it('IO-360: 4 cylinders, 4-stroke → firing = rpm/60 × 2', () => {
    expect(pistonFiringHz(1)).toBeCloseTo(90, 6); // 2700 rpm
    expect(pistonFiringHz(0.25)).toBeCloseTo(22.5, 6); // 675 rpm idle
    expect(pistonFiringHz(2400 / 2700)).toBeCloseTo(80, 6);
  });
  it('2-blade prop blade-pass = rpm/60 × 2', () => {
    expect(propBladePassHz(1)).toBeCloseTo(90, 6);
  });
  it('CFM56 fan: 24 blades, N1 100 % = 5175 rpm → BPF 2070 Hz', () => {
    expect(fanShaftHz(1, T)).toBeCloseTo(86.25, 6);
    expect(fanBladePassHz(1, T)).toBeCloseTo(2070, 6);
    expect(fanBladePassHz(0.2, T)).toBeCloseTo(414, 6);
  });
  it('F404 tones are higher-pitched than the CFM56 at the same N1', () => {
    expect(fanBladePassHz(1, F)).toBeGreaterThan(fanBladePassHz(1, T));
  });
  it('buzzsaw only once the fan tips go supersonic (~80 % N1)', () => {
    expect(buzzsawAmount(0.6, T)).toBe(0);
    expect(buzzsawAmount(0.78, T)).toBe(0);
    expect(buzzsawAmount(0.85, T)).toBeGreaterThan(0);
    expect(buzzsawAmount(0.95, T)).toBe(1);
    let prev = 0;
    for (let n = 0.7; n <= 1; n += 0.01) {
      const b = buzzsawAmount(n, T);
      expect(b).toBeGreaterThanOrEqual(prev);
      prev = b;
    }
  });
});

describe('engine level curves', () => {
  it('piston: silent when stopped, louder and brighter with rpm and power', () => {
    expect(pistonLevels(0, 0).running).toBe(0);
    expect(pistonLevels(0, 0).body).toBe(0);
    const idle = pistonLevels(0.25, 0);
    const full = pistonLevels(0.9, 1);
    expect(idle.running).toBe(1);
    for (const k of ['body', 'rasp', 'prop', 'chop', 'toneCutoff', 'propCutoff', 'drive']) expect(full[k]).toBeGreaterThan(idle[k]);
    // idle → full: the exhaust rasp grows by > 12 dB
    expect(20 * Math.log10(full.rasp / idle.rasp)).toBeGreaterThan(12);
    expect(idle.idleMix).toBe(1);
    expect(full.idleMix).toBe(0);
  });
  it('jet: roar follows thrust, afterburner terms only on the fighter', () => {
    const lo = jetLevels(0.2, 0.03, 0, T);
    const hi = jetLevels(1, 1, 0, T);
    expect(hi.roar).toBeGreaterThan(lo.roar * 5);
    expect(hi.roarCutoff).toBeGreaterThan(lo.roarCutoff);
    expect(jetLevels(1, 1.6, 1, T).abRumble).toBe(0);
    const ab = jetLevels(1, 1.6, 1, F);
    expect(ab.abRumble).toBeGreaterThan(0.9);
    expect(ab.abCrackle).toBe(1);
    expect(jetLevels(0, 0, 0, T).running).toBe(0);
  });
  it('fan tone is present at idle (the approach whine), buzzsaw is not', () => {
    const idle = jetLevels(0.2, 0.03, 0, T);
    expect(idle.fan).toBeGreaterThan(0.05);
    expect(idle.buzz).toBe(0);
  });
});

describe('airframe and ground', () => {
  it('wind grows with airspeed and is ~0 when parked', () => {
    expect(windLevel(0)).toBe(0);
    expect(windLevel(100)).toBeGreaterThan(windLevel(50));
    expect(windCenterHz(150)).toBeGreaterThan(windCenterHz(30));
  });
  it('buffet: none in normal flight, strong in the stall, scaled by dynamic pressure', () => {
    expect(buffetAmount(3, 13, false, false, 2)).toBe(0);
    expect(buffetAmount(17, 13, true, true, 1.2)).toBeGreaterThan(0.85);
    expect(buffetAmount(17, 13, true, true, 0)).toBe(0); // no airflow, no buffet
    expect(buffetAmount(12, 13, true, false, 1)).toBeGreaterThanOrEqual(0.3);
  });
  it('rolling noise depends on the surface', () => {
    const rw = rollingLevels(30, 'runway');
    const grass = rollingLevels(30, 'grass');
    const water = rollingLevels(30, 'water');
    expect(grass.rough).toBeGreaterThan(rw.rough * 3);
    expect(rw.hum).toBeGreaterThan(grass.hum);
    expect(water.water).toBeGreaterThan(0);
    expect(rw.water).toBe(0);
    expect(rw.bumpy).toBe(false);
    expect(grass.bumpy).toBe(true);
    expect(rollingLevels(0, 'runway').hum).toBe(0);
    expect(rw.joint).toBeGreaterThan(0);
  });
  it('touchdown: harder landings thump harder; the tyre chirp needs forward speed', () => {
    const soft = touchdownIntensity(0.5, 65);
    const hard = touchdownIntensity(3.5, 65);
    expect(hard.thump).toBeGreaterThan(soft.thump);
    expect(hard.chirp).toBeGreaterThan(soft.chirp);
    expect(hard.rattle).toBeGreaterThan(0.5);
    expect(soft.rattle).toBe(0);
    expect(touchdownIntensity(1.5, 0).chirp).toBe(0);
  });
});

describe('listener model', () => {
  it('distance attenuation: unity inside the reference distance, then falling', () => {
    expect(distanceGain(5, 15)).toBe(1);
    expect(distanceGain(30, 15)).toBeLessThan(1);
    expect(distanceGain(300, 15)).toBeLessThan(distanceGain(30, 15));
    expect(distanceGain(150, 15, 1)).toBeCloseTo(0.1, 6);
  });
  it('air absorption dulls distant sound', () => {
    expect(airAbsorptionHz(0)).toBe(20000);
    expect(airAbsorptionHz(2000)).toBeLessThan(airAbsorptionHz(200));
    expect(airAbsorptionHz(1e6)).toBe(900);
  });
  it('sound travel delay is physical up close and soft-capped far away', () => {
    expect(travelDelay(34.3)).toBeCloseTo(0.1, 3);
    expect(travelDelay(343 * 20)).toBeLessThan(4);
    expect(travelDelay(500)).toBeLessThan(500 / SPEED_OF_SOUND);
    // monotone, so the delay line never runs backwards
    let prev = 0;
    for (let d = 0; d < 10000; d += 50) {
      expect(travelDelay(d)).toBeGreaterThanOrEqual(prev);
      prev = travelDelay(d);
    }
  });
  it('doppler: approaching raises the pitch', () => {
    expect(dopplerFactor(-100)).toBeGreaterThan(1);
    expect(dopplerFactor(100)).toBeLessThan(1);
    expect(dopplerFactor(0)).toBe(1);
    expect(Number.isFinite(dopplerFactor(-1000))).toBe(true);
  });
  it('doppler with both ends moving; AI velocity from its published motion', () => {
    const c = SPEED_OF_SOUND;
    expect(dopplerMoving(0, 0)).toBe(1);
    expect(dopplerMoving(-60, 0)).toBeCloseTo(c / (c - 60), 12); // source approaching
    expect(dopplerMoving(0, 60)).toBeCloseTo((c + 60) / c, 12); // listener approaching
    expect(dopplerMoving(40, 40)).toBeCloseTo(1, 12); // flying the same way at the same speed: none
    const v = {};
    expect(trafficVelocity({ speed: 75, heading: 90, vs: -3.9 }, v)).toBe(true);
    expect(v.x).toBeCloseTo(Math.sqrt(75 * 75 - 3.9 * 3.9), 9);
    expect(v.y).toBe(-3.9);
    expect(Math.abs(v.z)).toBeLessThan(1e-9);
    trafficVelocity({ speed: 10, heading: 0 }, v); // north = −Z
    expect(v.z).toBeCloseTo(-10, 9);
    expect(trafficVelocity({ x: 1 }, v)).toBe(false);
  });
  it('cockpit muffling: hull low-pass well below the exterior', () => {
    for (const m of Object.values(INTERIOR_MIX)) expect(m.lp).toBeLessThan(2000);
    expect(referenceDistance(39.5)).toBeGreaterThan(referenceDistance(8.3));
  });
  it('helpers', () => {
    const [a, b] = equalPower(0.5);
    expect(a * a + b * b).toBeCloseTo(1, 9);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(1, 0, 0.25)).toBeCloseTo(smoothstep(0, 1, 0.75), 9); // falling edge
  });
});
