import { describe, it, expect } from 'vitest';
import { NM, KT, headingFromDir } from '../core/geo.js';
import { getAmbientRunways, runwayIntersection } from './airfield.js';
import { PERF, F, FLAG, PHASE_CODE, STRIDE, DT, buildArrival, buildDeparture, buildGoAround, buildLoop, arrivalHeight, sampleTemplate } from './flightpaths.js';
import { createAirTraffic, LOOPS } from './airTraffic.js';

const R = getAmbientRunways(null);
const row = (tpl, i) => tpl.data.subarray(i * STRIDE, (i + 1) * STRIDE);

describe('runways', () => {
  it('has the five runways with sane geometry', () => {
    expect(Object.keys(R).sort()).toEqual(['OAK-30', 'SFO-01L', 'SFO-01R', 'SFO-28L', 'SFO-28R']);
    expect(R['SFO-28R'].x).toBeCloseTo(1930, -2);
    expect(R['SFO-28R'].z).toBeCloseTo(862, -2);
    // 01L crosses 28R mid-field
    const s = runwayIntersection(R['SFO-28R'], R['SFO-01L']);
    expect(s).toBeGreaterThan(1000);
    expect(s).toBeLessThan(2500);
  });
});

describe('ILS arrival', () => {
  const rw = R['SFO-28R'];
  const arr = buildArrival(rw, PERF.airliner, { exitAt: 1500 });
  const ltx = rw.x + rw.dx * rw.displaced;
  const ltz = rw.z + rw.dz * rw.displaced;

  it('flies a 3° glide path inside 10 nm', () => {
    let checked = 0;
    for (let i = 0; i < arr.count; i++) {
      const r = row(arr, i);
      const along = (r[F.X] - ltx) * rw.dx + (r[F.Z] - ltz) * rw.dz; // < 0 before the threshold
      const lat = -(r[F.X] - ltx) * rw.dz + (r[F.Z] - ltz) * rw.dx;
      const d = -along;
      if (d > 1 * NM && d < 10 * NM) {
        const h = r[F.Y] - rw.elevation;
        const angle = (Math.atan2(h - rw.tch, d) * 180) / Math.PI;
        expect(Math.abs(angle - 3)).toBeLessThan(0.08);
        expect(Math.abs(lat)).toBeLessThan(3); // on the localizer
        expect(Math.abs(((r[F.HDG] - rw.hdg + 540) % 360) - 180)).toBeLessThan(0.5);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('starts ~13–20 nm out, gear and flaps down before 5 nm, lights on', () => {
    const r0 = row(arr, 0);
    const d0 = Math.hypot(r0[F.X] - ltx, r0[F.Z] - ltz);
    expect(d0).toBeGreaterThan(13 * NM);
    expect(d0).toBeLessThan(20 * NM);
    for (let i = 0; i < arr.count; i++) {
      const r = row(arr, i);
      const d = Math.hypot(r[F.X] - ltx, r[F.Z] - ltz);
      if (d < 5 * NM && !(r[F.FLAGS] & FLAG.GROUND)) {
        expect(r[F.GEAR]).toBe(1);
        expect(r[F.FLAPS]).toBeGreaterThan(0.95);
        expect(r[F.FLAGS] & FLAG.LANDING).toBeTruthy();
      }
    }
  });

  it('has a believable timeline: threshold → flare → touchdown → rollout → exit', () => {
    const m = arr.marks;
    expect(m.threshold).toBeGreaterThan(300); // > 5 min from 12+ nm
    expect(m.threshold).toBeLessThan(600);
    expect(m.touchdown - m.threshold).toBeGreaterThan(3);
    expect(m.touchdown - m.threshold).toBeLessThan(9);
    expect(m.exit - m.touchdown).toBeGreaterThan(15);
    expect(m.exit - m.touchdown).toBeLessThan(60);
    expect(arr.duration - m.exit).toBeGreaterThan(8);
    // touchdown is gentle: sink rate under 1.5 m/s, nose up
    const td = sampleTemplate(arr, m.touchdown - 0.5, {});
    expect(td.vs).toBeGreaterThan(-1.6);
    expect(td.pitch).toBeGreaterThan(2);
    const atThr = sampleTemplate(arr, m.threshold, {});
    expect(atThr.y - rw.elevation).toBeGreaterThan(10);
    expect(atThr.y - rw.elevation).toBeLessThan(20);
    expect(atThr.speed / KT).toBeGreaterThan(130);
    // rollout decelerates to taxi speed and turns off
    const exit = sampleTemplate(arr, m.exit + 1, {});
    expect(exit.speed).toBeLessThan(17);
    expect(exit.phase).toBe(PHASE_CODE.taxi);
  });

  it('banks in the intercept turn and is wings level on final', () => {
    let maxBank = 0;
    for (let i = 0; i < arr.count; i++) maxBank = Math.max(maxBank, Math.abs(row(arr, i)[F.ROLL]));
    expect(maxBank).toBeGreaterThan(12);
    expect(maxBank).toBeLessThan(31);
    const fin = sampleTemplate(arr, arr.marks.threshold - 60, {});
    expect(Math.abs(fin.roll)).toBeLessThan(0.5);
  });

  it('glide-path height function: 3° slope, flare to zero', () => {
    expect(arrivalHeight(5 * NM)).toBeCloseTo(15 + 5 * NM * Math.tan((3 * Math.PI) / 180), 0);
    expect(arrivalHeight(-500)).toBe(0);
    let prev = Infinity;
    for (let d = 12000; d > -500; d -= 25) {
      const h = arrivalHeight(d);
      expect(h).toBeLessThanOrEqual(prev + 1e-9);
      prev = h;
    }
  });

  it('go-around branch climbs away and cleans up', () => {
    const ga = buildGoAround(arr, PERF.airliner, arr.marks.goAround[1]);
    const b = sampleTemplate(ga, arr.marks.goAround[1], {});
    const a = sampleTemplate(arr, arr.marks.goAround[1], {});
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1);
    const end = sampleTemplate(ga, ga.duration, {});
    expect(end.y).toBeGreaterThan(450);
    expect(end.gear).toBe(0);
    for (let t = arr.marks.goAround[1]; t < ga.duration; t += 1) expect(sampleTemplate(ga, t, {}).y).toBeGreaterThan(rw.elevation + 20);
  });
});

describe('departure', () => {
  const rw = R['SFO-01R'];
  const dep = buildDeparture(rw, PERF.airliner, { side: -1, turnDeg: 55 });
  it('lines up, holds, rolls, lifts off inside the runway and climbs out', () => {
    const m = dep.marks;
    expect(m.lineup).toBeGreaterThan(5);
    expect(m.roll - m.lineup).toBeGreaterThan(10);
    expect(m.liftoff - m.roll).toBeGreaterThan(25);
    expect(m.liftoff - m.roll).toBeLessThan(50);
    const lo = sampleTemplate(dep, m.liftoff, {});
    const along = (lo.x - rw.x) * rw.dx + (lo.z - rw.z) * rw.dz;
    expect(along).toBeLessThan(rw.length - 300);
    expect(lo.pitch).toBeGreaterThan(6);
    const later = sampleTemplate(dep, m.liftoff + 60, {});
    expect(later.y).toBeGreaterThan(300);
    expect(later.gear).toBe(0);
    // stationary on the runway while lined up
    const h1 = sampleTemplate(dep, m.lineup + 2, {});
    const h2 = sampleTemplate(dep, m.roll - 1, {});
    expect(Math.hypot(h1.x - h2.x, h1.z - h2.z)).toBeLessThan(0.5);
    expect(Math.abs(((h1.hdg - rw.hdg + 540) % 360) - 180)).toBeLessThan(2);
    // turn-out happens
    const end = sampleTemplate(dep, dep.duration, {});
    expect(Math.abs(((end.hdg - (rw.hdg + 55) + 540) % 360) - 180)).toBeLessThan(3);
  });
  it('never descends after lift-off', () => {
    let prev = -Infinity;
    for (let t = dep.marks.liftoff + 1; t < dep.duration; t += DT) {
      const y = sampleTemplate(dep, t, {}).y;
      expect(y).toBeGreaterThanOrEqual(prev - 0.05);
      prev = y;
    }
  });
});

describe('tour loops', () => {
  it('are closed and seamless', () => {
    for (const l of LOOPS) {
      const tpl = buildLoop(l.points, { speed: l.speed, aoa: l.aoa });
      const a = sampleTemplate(tpl, 0, {});
      const b = sampleTemplate(tpl, tpl.duration - 1e-3, {});
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(l.speed * 0.01 + 1);
      const c = sampleTemplate(tpl, tpl.duration * 3.25, {});
      const d = sampleTemplate(tpl, tpl.duration * 0.25, {});
      expect(Math.hypot(c.x - d.x, c.z - d.z)).toBeLessThan(0.5);
    }
  });
});

describe('air traffic schedule', () => {
  const mk = () => createAirTraffic({ runways: R, seed: 7 });

  it('is deterministic for a given seed and clock', () => {
    const a = mk();
    const b = mk();
    const oa = {};
    const ob = {};
    for (let T = 1000; T < 1600; T += 0.5) {
      a.setPlayer(null);
      b.setPlayer(null);
      a.update(T);
      b.update(T);
    }
    const sa = a.slots.filter((s) => s.active);
    const sb = b.slots.filter((s) => s.active);
    expect(sa.length).toBe(sb.length);
    expect(sa.length).toBeGreaterThan(3);
    for (let i = 0; i < sa.length; i++) {
      a.sample(sa[i], oa);
      b.sample(sb[i], ob);
      expect(sa[i].callsign).toBe(sb[i].callsign);
      expect(oa.x).toBe(ob.x);
      expect(oa.y).toBe(ob.y);
    }
  }, 60000); // both controllers build every template lazily over the 1200 steps (slow on a loaded machine)

  it('a warm start equals a long run (seekable schedule)', () => {
    const a = mk();
    for (let T = 600; T <= 2400; T += 0.5) a.update(T);
    const b = mk();
    b.update(2400);
    const ka = a.slots.filter((s) => s.active).map((s) => `${s.callsign}@${s.local.toFixed(2)}`).sort();
    const kb = b.slots.filter((s) => s.active).map((s) => `${s.callsign}@${s.local.toFixed(2)}`).sort();
    expect(kb).toEqual(ka);
  }, 60000);

  it('keeps ≥ 2 min between arrivals on the same SFO runway and ~2–3 min overall spacing', () => {
    const tr = mk();
    const si = tr.streamIndex.sfoArr;
    const byRw = {};
    const thr = [];
    for (let k = 10; k < 70; k++) {
      const p = tr.plan(si, k);
      const t = p.start + tr.templateFor(p).marks.threshold;
      (byRw[p.runway] ??= []).push(t);
      thr.push(t);
    }
    for (const list of Object.values(byRw)) {
      list.sort((x, y) => x - y);
      for (let i = 1; i < list.length; i++) expect(list[i] - list[i - 1]).toBeGreaterThan(120);
    }
    thr.sort((x, y) => x - y);
    const mean = (thr[thr.length - 1] - thr[0]) / (thr.length - 1);
    expect(mean).toBeGreaterThan(100);
    expect(mean).toBeLessThan(180);
    for (let i = 1; i < thr.length; i++) expect(thr[i] - thr[i - 1]).toBeGreaterThan(40); // parallel runways
  });

  it('keeps a lively sky: arrivals, departures and OAK traffic at once', () => {
    const tr = mk();
    let minActive = Infinity;
    const kinds = new Set();
    for (let T = 1500; T < 3300; T += 1) {
      tr.update(T);
      const act = tr.slots.filter((s) => s.active);
      minActive = Math.min(minActive, act.length);
      for (const s of act) kinds.add(`${s.kind}:${s.runway}`);
    }
    expect(minActive).toBeGreaterThanOrEqual(4);
    expect(kinds.has('arr:SFO-28R') && kinds.has('arr:SFO-28L') && kinds.has('arr:OAK-30')).toBe(true);
    expect([...kinds].some((k) => k.startsWith('dep:SFO-01'))).toBe(true);
    expect([...kinds].some((k) => k.startsWith('dep28:SFO-28'))).toBe(true);
  }, 60000);

  it("never spawns a movement onto the player's runway (swap / skip / go-around)", () => {
    const tr = mk();
    const rw = R['SFO-28R'];
    // player sitting at the 28R threshold
    const pl = { x: rw.x + rw.dx * 60, y: 4, z: rw.z + rw.dz * 60, vx: 0, vz: 0, agl: 0 };
    const o = {};
    for (let T = 1000; T < 3000; T += 0.5) {
      tr.setPlayer(pl);
      tr.update(T);
      if (T === 1000) tr.purge(); // the player has just spawned (index.js does the same)
      for (const s of tr.slots) {
        if (!s.active) continue;
        tr.sample(s, o);
        if (o.flags & FLAG.GROUND) expect(s.runway).not.toBe('SFO-28R');
        // nothing ever comes close to the player
        expect(Math.hypot(o.x - pl.x, o.y - pl.y, o.z - pl.z)).toBeGreaterThan(150);
      }
    }
    expect(tr.blocked['SFO-28R']).toBe(true);
    expect(tr.blocked['SFO-28L']).toBe(false);
    expect(tr.stats.swapped).toBeGreaterThan(5);
  }, 60000);

  it('arrivals go around when the player lines up on their runway late', () => {
    const tr = mk();
    let T = 1000;
    for (; T < 1400; T += 0.5) tr.update(T);
    // find an arrival on short final
    let target = null;
    for (; T < 2400 && !target; T += 0.5) {
      tr.update(T);
      target = tr.slots.find((s) => s.active && s.kind === 'arr' && s.runway.startsWith('SFO') && s.local > s.tpl.marks.goAround[0] + 2 && s.local < s.tpl.marks.goAround[1] - 5);
    }
    expect(target).toBeTruthy();
    const rw = R[target.runway];
    const pl = { x: rw.x + rw.dx * 300, y: 4, z: rw.z + rw.dz * 300, vx: 0, vz: 0, agl: 0 };
    const o = {};
    let minD = Infinity;
    for (let i = 0; i < 240; i++, T += 0.5) {
      tr.setPlayer(pl);
      tr.update(T);
      if (!target.active) break;
      tr.sample(target, o);
      minD = Math.min(minD, Math.hypot(o.x - pl.x, o.y - pl.y, o.z - pl.z));
    }
    expect(target.goAround).toBe(1);
    expect(minD).toBeGreaterThan(25);
    expect(tr.stats.goArounds).toBeGreaterThan(0);
  }, 60000);
});
