import assert from 'node:assert/strict';
import { Track, SURFACE } from '../src/track/Track.js';
import { LAIS } from '../src/data/trackdef.js';

const track = new Track(LAIS);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b} ±${tol}, got ${a}`);

export const tests = {
  'lap length is a ~2.0 mile superspeedway (Auto Club Speedway style)'() {
    const mi = track.length / 1609.344;
    console.log('       length', track.length.toFixed(1), 'm =', mi.toFixed(3), 'mi; samples', track.N);
    assert.ok(mi > 1.9 && mi < 2.15, 'length ' + mi);
  },
  'centre line closes smoothly (no tangent kink at s=0)'() {
    const a = track.sample(track.length - 0.01), b = track.sample(0.01);
    near(Math.hypot(a.x - b.x, a.z - b.z), 0, 0.1, 'closure');
    near(a.tx, b.tx, 1e-3, 'tx'); near(a.tz, b.tz, 1e-3, 'tz');
  },
  'turns the correct way (counter-clockwise, curvature > 0 in turns)'() {
    let tot = 0; for (let i = 0; i < track.N; i++) tot += track.K[i] * track.ds;
    near(tot, 2 * Math.PI, 0.02, 'total turning');
    const kmax = Math.max(...track.K), kmin = Math.min(...track.K);
    console.log('       min turn radius', (1 / kmax).toFixed(0), 'm; max negative curvature (front-stretch curve) radius', (1 / -kmin).toFixed(0), 'm');
    assert.ok(1 / kmax > 250 && 1 / kmax < 360);
  },
  'start/finish line is on the front stretch heading east'() {
    const c = track.sample(0);
    assert.ok(c.tx > 0.99, 'heading east');
    assert.ok(c.z > 250, 'south side z=' + c.z);
  },
  'project() round-trips worldFromTrack()'() {
    for (let k = 0; k < 400; k++) {
      const s = Math.random() * track.length, n = (Math.random() * 2 - 1) * 14;
      const w = track.worldFromTrack(s, n);
      const p = track.project(w.x, w.z, s + (Math.random() - 0.5) * 20);
      near(track.deltaS(s, p.s), 0, 0.05, 's'); near(p.n, n, 0.05, 'n');
      const g = track.project(w.x, w.z); // global
      near(track.deltaS(s, g.s), 0, 0.05, 'global s');
    }
  },
  'banked surface normal tilts toward the infield by the bank angle'() {
    // find mid-turn
    let iMax = 0; for (let i = 0; i < track.N; i++) if (track.BANK[i] > track.BANK[iMax]) iMax = i;
    const s = iMax * track.ds; const c = track.sample(s);
    const w = track.worldFromTrack(s, 0); const g = track.groundAt(w.x, w.z, s);
    near(g.y, w.y, 0.02, 'height');
    const tilt = Math.acos(g.ny);
    near(tilt, c.bank, 0.01, 'tilt');
    // normal should lean toward left (infield) vector
    assert.ok(g.nx * c.lx + g.nz * c.lz > 0.2, 'leans toward infield');
    near(c.bank * 180 / Math.PI, LAIS.bankTurns, 1.0, 'bank deg');
  },
  'walls: outer contact depth and normal point back to the track'() {
    const s = 1000; const c = track.sample(s);
    const x = c.x - c.lx * (track.hw + LAIS.wallGap + 0.3), z = c.z - c.lz * (track.hw + LAIS.wallGap + 0.3);
    const w = track.wallContact(x, z, s);
    assert.ok(w && w.wall === 'outer'); near(w.depth, 0.3, 0.02, 'depth');
    assert.ok(w.nx * c.lx + w.nz * c.lz > 0.99);
    assert.equal(track.wallContact(c.x, c.z, s), null);
  },
  'surface classification'() {
    const s = 1500; const c = track.sample(s);
    const at = (n) => { const w = track.worldFromTrack(s, n); return track.groundAt(w.x, w.z, s).surface; };
    assert.equal(at(0), SURFACE.ASPHALT); assert.equal(at(track.hw + 2), SURFACE.APRON); assert.equal(at(track.hw + 12), SURFACE.GRASS);
  },
  'project() is fast enough for the physics loop'() {
    const t0 = performance.now(); let s = 0; const out = {};
    for (let i = 0; i < 200000; i++) { s = (s + 0.3) % track.length; const w = track.worldFromTrack(s, -3); track.groundAt(w.x, w.z, s, out); }
    const dt = performance.now() - t0; console.log('       200k groundAt:', dt.toFixed(0), 'ms');
    assert.ok(dt < 4000);
  },
};

Object.assign(tests, {
  'pit road: surface, wall sides, stalls'() {
    const p = track.pit;
    near(p.boxes.length, LAIS.pit.stallCount, 0, 'stalls');
    const s = track.wrapS(LAIS.pit.sLaneStart + 200);
    const g = (n) => { const w = track.worldFromTrack(s, n); return track.groundAt(w.x, w.z, s); };
    assert.equal(g(p.nLane).surface, SURFACE.PIT);
    assert.equal(g(track.hw + 3).surface, SURFACE.APRON);
    // wall: car on the track side vs lane side get opposite normals
    const w1 = track.worldFromTrack(s, p.nWall - 0.1), c = track.sample(s);
    const a = track.wallContact(w1.x, w1.z, s, {}, p.nWall - 3); assert.ok(a && a.wall === 'pit' && a.nx * c.lx + a.nz * c.lz < 0, 'track-side normal points to the track');
    const w2 = track.worldFromTrack(s, p.nWall + 0.1);
    const b = track.wallContact(w2.x, w2.z, s, {}, p.nWall + 3); assert.ok(b && b.wall === 'pit' && b.nx * c.lx + b.nz * c.lz > 0, 'lane-side normal points to the lane');
    // no wall at the entry connector
    const sE = track.wrapS(LAIS.pit.sLaneStart - 100); const w3 = track.worldFromTrack(sE, p.nWall);
    assert.equal(track.wallContact(w3.x, w3.z, sE, {}), null);
    assert.ok(!Number.isNaN(track.pitCenterN(sE)) && Number.isNaN(track.pitCenterN(track.wrapS(1200))));
  },
});
