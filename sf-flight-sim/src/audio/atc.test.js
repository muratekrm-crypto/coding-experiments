import { describe, it, expect } from 'vitest';
import { clockPosition } from './phrases.js';
import { createAtc, runwayForSpawn, runwayForWind, runwayById, runwayGeometry, classifyTraffic, typeWords, fallbackRunways, PLAYER_CALLSIGNS, PHASE_FREQ, positionWords, altitudeInstruction, frequenciesFor } from './atc.js';
import { RUNWAYS } from '../world/airports/runways.js';
import { getSpawn } from '../world/airports/spawns.js';
import { FT, KT, latLonToLocal } from '../core/geo.js';

const REAL_AIRLINES = /\b(united|delta|american|southwest|alaska|jetblue|lufthansa|british airways|air france|klm|emirates|qantas|virgin|frontier|spirit|hawaiian|air canada|westjet|blue angels)\b/i;
const text = (out) => out.flatMap((e) => e.lines.map((l) => l.text)).join(' | ');

/** Player state for the ATC from a spawn. */
function playerAt(spawn, extra = {}) {
  return {
    x: spawn.x, z: spawn.z, altFt: spawn.alt / FT, aglFt: spawn.onGround ? 0 : spawn.alt / FT, vsFpm: 0, iasKt: (spawn.speed ?? 0) / KT,
    gsKt: (spawn.speed ?? 0) / KT, heading: spawn.heading, track: spawn.heading, onGround: !!spawn.onGround, crashed: false, gearDown: !!spawn.gearDown,
    groundType: spawn.onGround ? 'runway' : undefined, ...extra,
  };
}

/** Runs the ATC from a spawn until it says something (or `seconds` pass). */
function firstExchange(aircraftId, type, spawnId, wind = { speedKt: 8, fromDeg: 280 }) {
  const spawn = getSpawn(spawnId);
  const atc = createAtc({ seed: 7 });
  atc.reset({ aircraftId, type, spawn, runways: RUNWAYS, wind });
  const p = playerAt(spawn);
  for (let i = 0; i < 100; i++) {
    const out = atc.update(p, [], 0.1);
    if (out.length) return { atc, out, p };
  }
  return { atc, out: [], p };
}

describe('runways', () => {
  it('finds the spawn runway from RUNWAYS (spawn.runway or geometry)', () => {
    expect(runwayForSpawn(getSpawn('sfo-28r'), RUNWAYS).id).toBe('28R');
    expect(runwayForSpawn(getSpawn('sfo-28l'), RUNWAYS).id).toBe('28L');
    expect(runwayForSpawn(getSpawn('sfo-01r'), RUNWAYS).id).toBe('01R');
    expect(runwayForSpawn(getSpawn('final-28l'), RUNWAYS).id).toBe('28L');
    const oak = runwayForSpawn(getSpawn('oak-30'), RUNWAYS);
    expect(oak.airport).toBe('OAK');
    expect(oak.id).toBe('30');
    expect(runwayForSpawn(getSpawn('golden-gate'), RUNWAYS)).toBe(null);
    // geometry alone (no spawn.runway): lined up on 28R
    const s = getSpawn('sfo-28r');
    expect(runwayForSpawn({ ...s, runway: undefined }, RUNWAYS).id).toBe('28R');
  });
  it('picks the departure runway from settings.wind', () => {
    expect(runwayForWind(RUNWAYS, { speedKt: 8, fromDeg: 280 }).id).toBe('28R'); // longest of the 28s
    expect(['10L', '10R']).toContain(runwayForWind(RUNWAYS, { speedKt: 12, fromDeg: 110 }).id);
    expect(['19L', '19R']).toContain(runwayForWind(RUNWAYS, { speedKt: 12, fromDeg: 200 }).id);
    expect(runwayForWind(RUNWAYS, { speedKt: 0, fromDeg: 0 }).id).toBe('28R'); // calm: usual west flow
    expect(runwayForWind(RUNWAYS, { speedKt: 10, fromDeg: 310 }, 'OAK').id).toBe('30');
  });
  it('parses runway ids', () => {
    expect(runwayById('SFO-28R', RUNWAYS).id).toBe('28R');
    expect(runwayById('OAK-30', RUNWAYS).airport).toBe('OAK');
    expect(runwayById('1R', RUNWAYS).id).toBe('01R');
    expect(runwayById('nonsense', RUNWAYS)).toBe(null);
  });
  it('runway geometry: positive "along" on final', () => {
    const rw = RUNWAYS.find((r) => r.airport === 'SFO' && r.id === '28R');
    const g = runwayGeometry(rw, rw.threshold.x - rw.dir.x * 1000, rw.threshold.z - rw.dir.z * 1000);
    expect(g.along).toBeCloseTo(1000, 3);
    expect(Math.abs(g.cross)).toBeLessThan(1e-6);
  });
  it('fallback table is usable without the airports module', () => {
    const fb = fallbackRunways();
    expect(runwayForWind(fb, { speedKt: 8, fromDeg: 280 }).id).toMatch(/^28/);
  });
});

describe('player clearances', () => {
  it('lined up on 28R: tower take-off clearance with the runway and the wind', () => {
    const { out } = firstExchange('c172', 'piston', 'sfo-28r', { speedKt: 12, fromDeg: 300 });
    const t = text(out);
    expect(t).toMatch(/Skyhawk seven three eight Sierra Foxtrot, San Francisco Tower, runway two eight right, wind three zero zero at twelve, cleared for takeoff/);
    expect(out[0].lines[1].role).toBe('pilot');
    expect(out[0].lines[1].text).toMatch(/Cleared for takeoff runway two eight right, eight Sierra Foxtrot/);
  });
  it('on final: landing clearance; Oakland: Oakland Tower', () => {
    expect(text(firstExchange('b737', 'turbofan', 'final-28l').out)).toMatch(/Presidio two eighty-one, San Francisco Tower, runway two eight left, cleared to land/);
    expect(text(firstExchange('c172', 'piston', 'oak-30').out)).toMatch(/Oakland Tower, runway three zero, wind two eight zero at eight, cleared for takeoff/);
  });
  it('at the gate: ground taxi clearance to the runway that suits the wind', () => {
    const t = text(firstExchange('b737', 'turbofan', 'sfo-gate', { speedKt: 10, fromDeg: 110 }).out);
    expect(t).toMatch(/San Francisco Ground, runway one zero (left|right), taxi via/);
  });
  it('airborne away from the airports: NorCal radar contact with a position', () => {
    const t = text(firstExchange('fa18', 'fighter', 'golden-gate').out);
    expect(t).toMatch(/Talon one one, NorCal Approach, radar contact, (three|four|five) miles west of the Golden Gate Bridge/);
  });
  it('radar contact for the 737 below the assigned altitude is a climb clearance (both spawns)', () => {
    for (const id of ['golden-gate', 'downtown']) {
      const { out } = firstExchange('b737', 'turbofan', id);
      const [ctlLine, readback] = out[0].lines;
      expect(ctlLine.text).toMatch(/radar contact, .*, climb and maintain three thousand/);
      expect(ctlLine.text).not.toMatch(/, maintain three thousand/);
      expect(readback.text).toMatch(/^Climb and maintain three thousand/);
    }
  });
  it('position references: landmarks / areas, airports when close', () => {
    expect(positionWords(getSpawn('downtown').x, getSpawn('downtown').z)).not.toMatch(/Oakland/);
    expect(positionWords(getSpawn('downtown').x, getSpawn('downtown').z)).toMatch(/of (Hunters Point|downtown San Francisco)$/);
    expect(positionWords(getSpawn('bay-tour').x, getSpawn('bay-tour').z)).toMatch(/miles (east|southeast) of downtown San Francisco$/);
    expect(positionWords(getSpawn('final-28r').x, getSpawn('final-28r').z)).toMatch(/miles (east|southeast) of San Francisco International$/);
    const alcatraz = latLonToLocal(37.8267, -122.423);
    expect(positionWords(alcatraz.x + 300, alcatraz.z)).toBe('over Alcatraz');
  });
  it('altitude instructions say climb / descend / maintain', () => {
    expect(altitudeInstruction(3000, 1000).text).toBe('climb and maintain three thousand');
    expect(altitudeInstruction(3000, 5200).text).toBe('descend and maintain three thousand');
    expect(altitudeInstruction(3000, 2900).readback).toBe('Maintain three thousand');
  });
  it('frequencies: SFO, Oakland North Field, Oakland South Field (runway 30)', () => {
    const oak30 = runwayById('OAK-30', RUNWAYS);
    const oak28r = runwayById('OAK-28R', RUNWAYS);
    // FAA Oakland ATCT notes: RWY 30 → tower 127.2; RWY 28R/L, 33 → 118.3; ground 121.75 South
    // Field, 121.9 North Field
    expect(frequenciesFor(oak30)).toEqual({ tower: 127.2, ground: 121.75 });
    expect(frequenciesFor(oak28r)).toEqual({ tower: 118.3, ground: 121.9 });
    expect(frequenciesFor(runwayById('SFO-28R', RUNWAYS))).toEqual({ tower: 120.5, ground: 121.8 });
    expect(frequenciesFor(null, 'OAK').tower).toBe(118.3);
    // after landing on Oakland 30: "contact ground one two one point seven five"
    const spawn = getSpawn('oak-30');
    const atc = createAtc({ seed: 3 });
    atc.reset({ aircraftId: 'c172', type: 'piston', spawn: { ...spawn, onGround: false, alt: 300 }, runways: RUNWAYS });
    const said = [];
    const p = playerAt(spawn, { onGround: false, aglFt: 900, altFt: 900 });
    for (let t = 0; t < 5; t += 0.1) said.push(...atc.update(p, [], 0.1));
    for (let t = 0; t < 8; t += 0.1) said.push(...atc.update({ ...p, onGround: true, aglFt: 0, altFt: 10, gsKt: 40, groundType: 'runway' }, [], 0.1));
    expect(text(said)).toMatch(/contact ground, one two one point seven five/);
  });
  it('take-off → tower hand-off to NorCal Departure → radar contact', () => {
    const { atc, p } = firstExchange('c172', 'piston', 'sfo-28r');
    const said = [];
    // roll, lift off, climb at 700 fpm
    for (let t = 0; t < 120; t += 0.1) {
      const climbing = t > 20;
      const agl = climbing ? (t - 20) * 11.7 : 0;
      const out = atc.update({ ...p, onGround: !climbing, aglFt: agl, altFt: agl + 13, vsFpm: climbing ? 700 : 0, iasKt: 70, gsKt: 70 }, [], 0.1);
      said.push(...out);
    }
    const t = text(said);
    expect(t).toMatch(/contact NorCal Departure, one three five point one, good day/);
    expect(t).toMatch(/NorCal Departure, radar contact, climb and maintain VFR at or below three thousand five hundred/);
  });
  it('after landing: exit and contact ground', () => {
    const { atc, p } = firstExchange('b737', 'turbofan', 'final-28r');
    const said = [];
    for (let t = 0; t < 60; t += 0.1) {
      const agl = Math.max(0, 1200 - t * 50);
      const onGround = agl <= 0;
      said.push(...atc.update({ ...p, aglFt: agl, onGround, gsKt: onGround ? Math.max(20, 140 - (t - 24) * 6) : 140, groundType: 'runway' }, [], 0.1));
    }
    expect(text(said)).toMatch(/turn (left|right) next taxiway, contact ground, one two one point eight/);
  });
  it('from the gate: lining up on the runway gets the take-off clearance', () => {
    const { atc } = firstExchange('c172', 'piston', 'sfo-gate', { speedKt: 8, fromDeg: 280 });
    const rw = RUNWAYS.find((r) => r.airport === 'SFO' && r.id === '28R');
    const lined = { x: rw.threshold.x - rw.dir.x * 50, z: rw.threshold.z - rw.dir.z * 50, altFt: 13, aglFt: 0, vsFpm: 0, iasKt: 0, gsKt: 0, heading: rw.headingTrue, track: rw.headingTrue, onGround: true, crashed: false, groundType: 'runway' };
    const said = [];
    for (let t = 0; t < 12; t += 0.1) said.push(...atc.update(lined, [], 0.1));
    expect(text(said)).toMatch(/San Francisco Tower, runway two eight right, wind two eight zero at eight, cleared for takeoff/);
  });
  it('player callsigns are fictional; the 737 airline is not used by AI traffic', () => {
    expect(PLAYER_CALLSIGNS.b737.spoken).toMatch(/Presidio/);
    for (const c of Object.values(PLAYER_CALLSIGNS)) expect(REAL_AIRLINES.test(c.spoken)).toBe(false);
  });
});

describe('chatter about the visible AI traffic', () => {
  const sfo28r = RUNWAYS.find((r) => r.airport === 'SFO' && r.id === '28R');
  const traffic = [
    { x: sfo28r.threshold.x - sfo28r.dir.x * 6000, y: 300, z: sfo28r.threshold.z - sfo28r.dir.z * 6000, heading: 298, type: 'airliner', callsign: 'GGA417', airline: 'Golden Gate Airways', phase: 'final', runway: 'SFO-28R' },
    { x: 400, y: 0, z: 1200, heading: 28, type: 'regional', callsign: 'RWX88', airline: 'Redwood Express', phase: 'takeoff', runway: 'SFO-01R' },
    { x: 1500, y: 0, z: 300, heading: 120, type: 'heavy', callsign: 'TPA9', airline: 'TransPacific', phase: 'taxi', runway: 'SFO-28L' },
  ];
  it('tower frequency: lines about traffic at SFO with fictional telephony, matched to the ambient phase', () => {
    const { atc, p } = firstExchange('c172', 'piston', 'sfo-28r');
    const said = [];
    for (let t = 0; t < 400; t += 0.25) said.push(...atc.update({ ...p }, traffic, 0.25, { visible: () => true }));
    const t = text(said);
    expect(t).toMatch(/Golden Gate four seventeen, runway two eight right, cleared to land/);
    expect(t).toMatch(/Redwood eighty-eight, runway one right, wind two eight zero at eight, cleared for takeoff/);
    expect(REAL_AIRLINES.test(t)).toBe(false);
    // ground-frequency traffic isn't heard on the tower frequency
    expect(t).not.toMatch(/Transpac/);
    // AI exchanges use the AI pilot's own voice key, never the player's
    const ai = said.filter((e) => e.kind === 'atc' && e.priority === 5);
    expect(ai.length).toBeGreaterThan(1);
    for (const e of ai) expect(e.lines.find((l) => l.role === 'pilot').voiceKey).toMatch(/^ai:/);
  });
  it('nothing about traffic the player cannot see', () => {
    const { atc, p } = firstExchange('c172', 'piston', 'sfo-28r');
    const said = [];
    for (let t = 0; t < 300; t += 0.25) said.push(...atc.update({ ...p }, traffic, 0.25, { visible: () => false }));
    expect(said.filter((e) => e.priority === 5)).toEqual([]);
  });
  it('NorCal frequency hears approach/departure traffic, not the tower', () => {
    const atc = createAtc({ seed: 3 });
    expect(PHASE_FREQ.approach).toBe('norcal');
    expect(PHASE_FREQ.final).toBe('tower');
    const a = { x: 9000, y: 1200, z: 9000, heading: 300, type: 'airliner', callsign: 'FGL202', phase: 'approach', runway: 'SFO-28R' };
    const e = atc.chatterFor(a, atc.trafficPhase(a), 'norcal');
    expect(e.lines[0].role).toBe('approach');
    expect(text([e])).toMatch(/^Fogline two zero two, /);
    expect(atc.chatterFor(a, atc.trafficPhase(a), 'tower')).toBe(null);
    const ga = { x: -5000, y: 400, z: -15000, heading: 0, type: 'heli', callsign: 'N91HT', phase: 'tour' };
    expect(text([atc.chatterFor(ga, atc.trafficPhase(ga), 'norcal')])).toMatch(/Helicopter niner one Hotel Tango, proceed along the shoreline/);
    const ga2 = { x: 9000, y: 100, z: 9000, heading: 300, type: 'airliner', callsign: 'CSD5', phase: 'goaround', runway: 'SFO-28L' };
    const go = atc.chatterFor(ga2, atc.trafficPhase(ga2), 'tower');
    expect(go.lines[0].role).toBe('pilot'); // the pilot calls the go-around first
    expect(go.lines[0].text).toMatch(/Going around, Cascadia five/);
  });
  it('traffic advisory: clock position, distance, direction, type, altitude', () => {
    const spawn = getSpawn('bay-tour');
    const atc = createAtc({ seed: 9 });
    atc.reset({ aircraftId: 'c172', type: 'piston', spawn, runways: RUNWAYS });
    const p = playerAt(spawn);
    // AI airliner 3 NM east of the player (player heads ~300°), 400 ft above
    const a = [{ x: spawn.x + 3 * 1852, y: spawn.alt + 400 * FT, z: spawn.z, heading: 270, type: 'airliner', callsign: 'SRA31', phase: 'approach' }];
    const said = [];
    for (let t = 0; t < 80; t += 0.25) said.push(...atc.update(p, a, 0.25));
    const adv = said.find((e) => e.kind === 'traffic');
    expect(adv).toBeTruthy();
    const clock = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][clockPosition(90, spawn.heading)];
    expect(adv.lines[0].text).toBe(`Skyhawk eight Sierra Foxtrot, traffic, ${clock} o'clock, three miles, westbound, a seven thirty-seven, one thousand niner hundred.`);
  });
  it('fallback classification without ambient phases', () => {
    const rw = RUNWAYS.find((r) => r.airport === 'SFO' && r.id === '28R');
    const fin = classifyTraffic({ x: rw.threshold.x - rw.dir.x * 5000, z: rw.threshold.z - rw.dir.z * 5000, y: 280, heading: rw.headingTrue, vy: -3 }, RUNWAYS);
    expect(fin.phase).toBe('final');
    expect(fin.runway.id).toBe('28R');
    expect(typeWords('heavy')).toBe('a heavy triple seven');
    expect(typeWords('ga')).toBe('a Cessna');
  });
  it('goes silent after a crash', () => {
    const { atc, p } = firstExchange('c172', 'piston', 'sfo-28r');
    const said = [];
    for (let t = 0; t < 200; t += 0.25) said.push(...atc.update({ ...p, crashed: true }, traffic, 0.25, { visible: () => true }));
    expect(said).toEqual([]);
  });
});
