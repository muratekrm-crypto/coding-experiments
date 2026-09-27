import { describe, it, expect } from 'vitest';
import {
  numberWords,
  sayDigits,
  sayRunway,
  sayHeading,
  sayWind,
  sayAltitude,
  sayFlightNumber,
  sayFrequency,
  sayAltimeter,
  sayPhonetic,
} from './phonetics.js';
import {
  runwayFrames,
  reciprocalRunway,
  findRunwayAt,
  findFinal,
  runwayIntoWind,
  createAtcDirector,
  makeChatter,
  chatterFromTraffic,
  randomCallsign,
  sayCallsign,
  facilityFor,
  airportName,
  PLAYER_CALLSIGN,
} from './atc.js';
import { FALLBACK_RUNWAYS } from './runways.js';
import { SPAWNS } from '../../world/airports/spawns.js';
import { mulberry32 } from '../dsp.js';

describe('phonetics', () => {
  it('numbers, digits and phonetic letters', () => {
    expect(numberWords(0)).toBe('zero');
    expect(numberWords(42)).toBe('forty two');
    expect(numberWords(305)).toBe('three hundred five');
    expect(sayDigits('2992')).toBe('two niner niner two');
    expect(sayPhonetic('N12AB')).toBe('november one two alpha bravo');
  });

  it('runways, headings, winds', () => {
    expect(sayRunway('28R')).toBe('two eight right');
    expect(sayRunway('01L')).toBe('one left');
    expect(sayRunway('10L')).toBe('one zero left');
    expect(sayRunway('30')).toBe('three zero');
    expect(sayRunway('19C')).toBe('one niner center');
    expect(sayHeading(280)).toBe('two eight zero');
    expect(sayHeading(0)).toBe('three six zero');
    expect(sayHeading(15)).toBe('zero one five');
    expect(sayWind(8, 280)).toBe('wind two eight zero at eight');
    expect(sayWind(15, 274)).toBe('wind two seven zero at one five');
    expect(sayWind(2, 100)).toBe('wind calm');
    expect(sayWind(10, 2)).toBe('wind three six zero at one zero');
  });

  it('altitudes, flight numbers, frequencies, altimeter', () => {
    expect(sayAltitude(4000)).toBe('four thousand');
    expect(sayAltitude(3500)).toBe('three thousand five hundred');
    expect(sayAltitude(11000)).toBe('one one thousand');
    expect(sayAltitude(24000)).toBe('flight level two four zero');
    expect(sayFlightNumber(42)).toBe('forty two');
    expect(sayFlightNumber(315)).toBe('three fifteen');
    expect(sayFlightNumber(305)).toBe('three zero five');
    expect(sayFlightNumber(1452)).toBe('fourteen fifty two');
    expect(sayFlightNumber(1100)).toBe('eleven hundred');
    expect(sayFlightNumber(1205)).toBe('twelve zero five');
    expect(sayFlightNumber(2000)).toBe('two thousand');
    expect(sayFrequency(120.5)).toBe('one two zero point five');
    expect(sayFrequency(135.65)).toBe('one three five point six five');
    expect(sayFrequency(118)).toBe('one one eight point zero');
    expect(sayAltimeter(29.92)).toBe('two niner niner two');
  });
});

describe('runway geometry', () => {
  const frames = runwayFrames(FALLBACK_RUNWAYS);
  const sfo = (id) => frames.find((f) => f.airport === 'SFO' && f.id === id);
  const f28R = sfo('28R');

  it('uses every runway end (both directions) with its heading', () => {
    expect(reciprocalRunway('28R')).toBe('10L');
    expect(reciprocalRunway('01L')).toBe('19R');
    expect(reciprocalRunway('19L')).toBe('1R');
    expect(reciprocalRunway('30')).toBe('12');
    expect(reciprocalRunway('18')).toBe('36');
    expect(frames.filter((f) => f.airport === 'SFO').map((f) => f.id).sort()).toEqual(['10L', '10R', '19L', '19R', '1L', '1R', '28L', '28R']);
    expect(frames.some((f) => f.airport === 'OAK' && f.id === '30')).toBe(true);
    expect(f28R.heading).toBeCloseTo(297.8, 1);
    expect(sfo('10L').heading).toBeCloseTo(117.8, 1);
    expect(f28R.startAlong).toBeLessThan(-50); // displaced threshold
    // synthesising reciprocals when a table lists only one end
    const one = runwayFrames([{ airport: 'KSFO', id: '28R', threshold: { x: 0, z: 0 }, headingTrue: 297.8, lengthM: 3000, widthM: 60 }]);
    expect(one.map((f) => f.id)).toEqual(['28R', '10L']);
    expect(airportName('KSFO')).toBe('San Francisco');
  });

  it('every take-off spawn is recognised as "on the runway" (displaced thresholds included)', () => {
    for (const s of SPAWNS.filter((sp) => sp.onGround && sp.runway)) {
      const rw = findRunwayAt(frames, s.x, s.z, s.heading);
      expect(rw, s.id).not.toBeNull();
    }
    const r1 = SPAWNS.find((sp) => sp.id === 'sfo-01r');
    if (r1) expect(findRunwayAt(frames, r1.x, r1.z, r1.heading)?.id).toBe('1R');
  });

  it('finds the runway under the aircraft only when aligned with it', () => {
    const x = f28R.x + f28R.ux * 300;
    const z = f28R.z + f28R.uz * 300;
    expect(findRunwayAt(frames, x, z, 297)?.id).toBe('28R');
    expect(findRunwayAt(frames, x, z, 117)?.id).toBe('10L');
    expect(findRunwayAt(frames, x + 500, z + 500, 297)).toBeNull();
  });

  it('detects the final approach (4 nm out, 1300 ft) and rejects off-axis traffic', () => {
    const d = 4 * 1852;
    const x = f28R.x - f28R.ux * d;
    const z = f28R.z - f28R.uz * d;
    expect(findFinal(frames, x, z, 298, 1300 * 0.3048)?.id).toBe('28R');
    expect(findFinal(frames, x, z, 200, 1300 * 0.3048)).toBeNull(); // wrong heading
    expect(findFinal(frames, x, z, 298, 5000 * 0.3048)).toBeNull(); // way too high
    const side = { x: -f28R.uz, z: f28R.ux }; // unit vector across the centre line
    expect(findFinal(frames, x + side.x * 600, z + side.z * 600, 298, 1300 * 0.3048)?.id).toBe('28R'); // within the cone
    expect(findFinal(frames, x + side.x * 2000, z + side.z * 2000, 298, 1300 * 0.3048)).toBeNull(); // off the centre line
  });

  it('picks the runway into the wind at the nearest airport', () => {
    expect(runwayIntoWind(frames, f28R.x, f28R.z, 280).id).toMatch(/^28/);
    expect(runwayIntoWind(frames, f28R.x, f28R.z, 20).id).toMatch(/^1[LR]$/);
  });
});

describe('ATC director (player)', () => {
  const frames = runwayFrames(FALLBACK_RUNWAYS);
  const f28R = frames.find((f) => f.airport === 'SFO' && f.id === '28R');
  const wind = { speedKt: 8, fromDeg: 280 };
  const onRunway = { x: f28R.x + f28R.ux * 60, z: f28R.z + f28R.uz * 60, heading: 297.8 };
  const info = (o = {}) => ({ ...onRunway, onGround: true, altitude: 4, agl: 0, gs: 0, crashed: false, frames, wind, quiet: false, ...o });

  function run(d, seconds, o, dt = 0.1) {
    const out = [];
    for (let t = 0; t < seconds; t += dt) out.push(...d.update(dt, typeof o === 'function' ? o(t) : info(o)));
    return out;
  }

  it('spawn on 28R: takeoff clearance with runway and wind, then the departure hand-off after lift-off', () => {
    const d = createAtcDirector({ rng: mulberry32(1) });
    d.reset();
    expect(run(d, 3, {})).toEqual([]); // a short pause first
    const clr = run(d, 2, {});
    expect(clr.map((m) => m.text)).toEqual([
      `${PLAYER_CALLSIGN}, San Francisco tower, runway two eight right, wind two eight zero at eight, cleared for takeoff.`,
    ]);
    expect(clr[0]).toMatchObject({ role: 'tower', radio: true, priority: 1 });
    // take-off roll: nothing
    expect(run(d, 20, { gs: 40 }).filter((m) => m.priority > 0)).toEqual([]);
    // airborne, climbing through 500 ft
    const handoff = run(d, 5, { onGround: false, agl: 170, altitude: 175, gs: 70 }).filter((m) => m.priority > 0);
    expect(handoff.map((m) => m.text)).toEqual([`${PLAYER_CALLSIGN}, contact NorCal departure. Good day.`]);
    const radar = run(d, 15, { onGround: false, agl: 600, altitude: 600, gs: 70, quiet: true }).filter((m) => m.priority > 0);
    expect(radar.map((m) => m.text)).toEqual([`${PLAYER_CALLSIGN}, NorCal departure, radar contact.`]);
    expect(radar[0].role).toBe('departure');
  });

  it('on final: "cleared to land" once; after landing: taxi off + contact ground', () => {
    const d = createAtcDirector({ rng: mulberry32(2) });
    d.reset();
    const dist = (t) => 6000 - 70 * t;
    const pos = (t) => ({
      x: f28R.x - f28R.ux * dist(t),
      z: f28R.z - f28R.uz * dist(t),
      heading: 297.8,
      onGround: false,
      altitude: dist(t) * Math.tan((3 * Math.PI) / 180) + 4,
      agl: dist(t) * Math.tan((3 * Math.PI) / 180),
      gs: 70,
      crashed: false,
      frames,
      wind,
      quiet: true,
    });
    const msgs = run(d, 60, pos).filter((m) => m.priority > 0);
    expect(msgs.map((m) => m.text)).toEqual([
      `${PLAYER_CALLSIGN}, San Francisco tower, runway two eight right, wind two eight zero at eight, cleared to land.`,
    ]);
    const landed = run(d, 30, (t) => info({ gs: Math.max(5, 60 - 3 * t), quiet: true })).filter((m) => m.priority > 0);
    expect(landed.map((m) => m.text)).toEqual([`${PLAYER_CALLSIGN}, turn left next available taxiway, contact ground, one two one point eight.`]);
  });

  it('real spawns: 28R, 1R (displaced threshold) and Oakland 30 get their own take-off clearance', () => {
    const expectations = { 'sfo-28r': 'San Francisco tower, runway two eight right', 'sfo-01r': 'San Francisco tower, runway one right', 'oak-30': 'Oakland tower, runway three zero' };
    for (const [id, words] of Object.entries(expectations)) {
      const sp = SPAWNS.find((x) => x.id === id);
      if (!sp) continue;
      const d = createAtcDirector({ rng: mulberry32(11) });
      d.reset();
      const said = run(d, 5, { x: sp.x, z: sp.z, heading: sp.heading }).filter((m) => m.priority > 0);
      expect(said[0]?.text, id).toContain(words);
      expect(said[0].text).toMatch(/cleared for takeoff\.$/);
    }
  });

  it('no landing clearance for a gear-up, 400 kt low pass down the centre line', () => {
    const d = createAtcDirector({ rng: mulberry32(8) });
    d.reset();
    const pass = (t) => {
      const dist = 7000 - 210 * t;
      return { x: f28R.x - f28R.ux * dist, z: f28R.z - f28R.uz * dist, heading: 297.8, onGround: false, altitude: 60, agl: 60, gs: 210, gearDown: false, crashed: false, frames, wind, quiet: true };
    };
    expect(run(d, 25, pass).filter((m) => /cleared to land/.test(m.text))).toEqual([]);
  });

  it('airborne spawn away from final: approach radar contact; parked spawn: ground taxi', () => {
    const d = createAtcDirector({ rng: mulberry32(3) });
    d.reset();
    const air = run(d, 5, { x: -8000, z: -20000, onGround: false, altitude: 300, agl: 300, gs: 50, heading: 75 }).filter((m) => m.priority > 0);
    expect(air[0].text).toMatch(/NorCal approach, radar contact, altimeter two niner niner two/);
    const g = createAtcDirector({ rng: mulberry32(4) });
    g.reset();
    const gate = run(g, 5, { x: f28R.x + 400, z: f28R.z + 900, heading: 180 }).filter((m) => m.priority > 0);
    expect(gate[0].text).toMatch(/San Francisco ground, runway two eight (left|right), taxi via alpha/);
    expect(gate[0].role).toBe('ground');
  });

  it('background chatter: spaced out, never while quiet, silent after a crash', () => {
    const d = createAtcDirector({ rng: mulberry32(5) });
    d.reset();
    const cruise = { x: -8000, z: -20000, onGround: false, altitude: 900, agl: 900, gs: 60, heading: 75 };
    const msgs = run(d, 600, cruise).filter((m) => m.priority === 0);
    const controllerLines = msgs.filter((m) => m.role !== 'pilot');
    expect(controllerLines.length).toBeGreaterThanOrEqual(5);
    expect(controllerLines.length).toBeLessThanOrEqual(15);
    for (const m of msgs) expect(m.text).not.toMatch(/SF Bay/);
    const q = createAtcDirector({ rng: mulberry32(6) });
    q.reset();
    expect(run(q, 400, { ...cruise, quiet: true }).filter((m) => m.priority === 0)).toEqual([]);
    const c = createAtcDirector({ rng: mulberry32(7) });
    c.reset();
    run(c, 10, cruise);
    c.silence();
    expect(run(c, 400, cruise)).toEqual([]);
  });

  it('speaks the AI traffic callsigns and clears the aircraft actually on final', () => {
    expect(sayCallsign('BAY452')).toBe('Bayline four fifty two');
    expect(sayCallsign('CRX3107')).toBe('Coast Regional thirty one zero seven');
    expect(sayCallsign('N172SF')).toBe('november one seven two sierra foxtrot');
    const rng = mulberry32(3);
    const traffic = [
      { callsign: 'NVA1204', phase: 'cruise', runway: '', altitude: 3000 },
      { callsign: 'BAY452', phase: 'final', runway: 'SFO 28L', altitude: 250 },
      { callsign: 'GGA88', phase: 'final', runway: 'OAK 30', altitude: 250 },
    ];
    const recent = new Map();
    const [ctl, rb] = chatterFromTraffic(rng, { kind: 'tower', airport: 'SFO' }, traffic, { wind, recent, time: 10 });
    expect(ctl.text).toBe('Bayline four fifty two, San Francisco tower, runway two eight left, wind two eight zero at eight, cleared to land.');
    expect(rb).toMatchObject({ role: 'pilot', text: 'Cleared to land two eight left, Bayline four fifty two.' });
    // the same aircraft is not called again right away; nobody else suitable → null
    expect(chatterFromTraffic(rng, { kind: 'tower', airport: 'SFO' }, traffic, { wind, recent, time: 20 })).toBeNull();
    const app = chatterFromTraffic(rng, { kind: 'approach', airport: 'SFO' }, [{ callsign: 'SRA310', phase: 'approach', altitude: 6200 * 0.3048 }], { wind });
    expect(app[0].text).toBe('Sierra three ten, descend and maintain five thousand.');
    expect(app[0].role).toBe('approach');
  });

  it('chatter content: tower vs approach facility, read-backs in a pilot voice', () => {
    const rng = mulberry32(9);
    for (let i = 0; i < 40; i++) {
      const [ctl, rb] = makeChatter(rng, { kind: 'tower', airport: 'SFO' }, { frames, wind });
      expect(ctl.role).toBe('tower');
      expect(ctl.text).toMatch(/[a-z]/);
      if (rb) {
        expect(rb.role).toBe('pilot');
        expect(rb.gap).toBeGreaterThan(0.5);
      }
      const [app] = makeChatter(rng, { kind: 'approach', airport: 'SFO' }, { frames, wind });
      expect(app.role).toBe('approach');
      expect(randomCallsign(rng)).toMatch(/^[A-Z][a-zA-Z ]+ [a-z]/);
    }
    expect(facilityFor(frames, { x: f28R.x, z: f28R.z, altitude: 300 })).toEqual({ kind: 'tower', airport: 'SFO' });
    expect(facilityFor(frames, { x: f28R.x, z: f28R.z, altitude: 3000 }).kind).toBe('approach');
  });
});
