// TEMP scratch (deleted after use): ASCII map of SFO pavement beside 28R/28L (exit side) to find exits
import { AIRPORT_DATA } from '../../world/airports/airfield.js';
import { RUNWAYS } from '../../world/airports/runways.js';
import { createAirportSurface } from '../../world/airports/surfaces.js';
import { getAmbientRunways } from '../airfield.js';
const surf = createAirportSurface(AIRPORT_DATA.SFO, RUNWAYS.filter((r) => r.airport === 'SFO'));
const R = getAmbientRunways(null);
const ch = (x, z) => { const s = surf.sample(x, z); return !s ? '.' : s.type === 'runway' ? 'R' : s.type === 'taxiway' ? 'T' : 'A'; };
for (const [key, side] of [['SFO-28R', 1], ['SFO-28L', -1]]) {
  const rw = R[key];
  console.log(`\n${key}: rows = lateral offset (m, exit side ${side > 0 ? 'right' : 'left'}), cols = along from the start, 25 m per char from 900 m`);
  for (let lat = 300; lat >= -60; lat -= 20) {
    let line = `${String(lat).padStart(4)} `;
    for (let a = 900; a <= 2700; a += 25) {
      const off = side * lat;
      line += ch(rw.x + rw.dx * a - rw.dz * off, rw.z + rw.dz * a + rw.dx * off);
    }
    console.log(line);
  }
  let marks = '     ';
  for (let a = 900; a <= 2700; a += 25) marks += a % 250 === 0 ? '|' : ' ';
  console.log(marks + '  (| every 250 m: 1000, 1250, ...)');
}
// precise connector runs at several lateral offsets
for (const [key, side] of [['SFO-28R', 1], ['SFO-28L', -1]]) {
  const rw = R[key];
  for (const lat of [70, 90, 110]) {
    const runs = [];
    let st = -1;
    for (let a = 400; a <= 3000; a += 2) {
      const off = side * lat;
      const s = surf.sample(rw.x + rw.dx * a - rw.dz * off, rw.z + rw.dz * a + rw.dx * off);
      const on = !!s && s.type !== 'apron';
      if (on && st < 0) st = a;
      if (!on && st >= 0) { runs.push(`${st}-${a - 2} (c ${((st + a - 2) / 2).toFixed(0)}, w ${a - st})`); st = -1; }
    }
    console.log(key, 'lat', lat, runs.join('  '));
  }
}
