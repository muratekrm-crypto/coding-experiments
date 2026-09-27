// Dev tool (Node only): builds every runtime boat track and checks the hull footprint (bow, stern, both
// beams, centre) against the real water mask + bridge piers. Prints dry stretches per route.
//
//   node src/ambient/tools/check-boat-routes.mjs
import { loadWaterGrid } from './watermask.mjs';
import { localToLatLon } from '../../core/geo.js';
import { createBoatTraffic, BOAT_TYPES } from '../boats.js';

const G = await loadWaterGrid({ cell: 10 });
const wet = (x, z) => {
  const [i, j] = G.toCell(x, z);
  if (i < 0 || j < 0 || i >= G.W || j >= G.H) return true; // off-grid = open ocean
  return G.water[j * G.W + i] === 1;
};
const bt = createBoatTraffic({ seed: 1 });
const seen = new Set();
let totalDry = 0;
for (const m of bt.members) {
  if (seen.has(m.track)) continue;
  seen.add(m.track);
  const tr = m.track;
  const scale = m.type === 'smallferry' ? 0.74 : 1;
  const half = (BOAT_TYPES[m.type].length / 2) * scale * 0.9;
  const beam = (BOAT_TYPES[m.type].beam / 2) * scale * 0.9;
  const bad = [];
  const o = {};
  // sample in time (so holds/backing are covered with the real heading), every ~5 m of travel
  const dt = Math.max(0.25, 5 / Math.max(1, m.cruise));
  for (let t = 0; t < tr.duration; t += dt) {
    tr.sample(t, o);
    const h = (o.heading * Math.PI) / 180;
    const fx = Math.sin(h);
    const fz = -Math.cos(h);
    // aground = centre on land, or 3+ of the 5 footprint points (a berthed bow touching its pier is fine)
    let dry = 0;
    let centreDry = false;
    for (const [a, b] of [[0, 0], [half, 0], [-half, 0], [0, beam], [0, -beam]]) {
      if (!wet(o.x + fx * a - fz * b, o.z + fz * a + fx * b)) {
        dry++;
        if (a === 0 && b === 0) centreDry = true;
      }
    }
    if (centreDry || dry >= 3) bad.push([t, o.x, o.z]);
  }
  const label = `${m.name} (${m.type})`;
  if (!bad.length) {
    console.log('OK  ', label);
    continue;
  }
  totalDry += bad.length;
  const groups = [];
  for (const b of bad) {
    const g = groups.at(-1);
    if (g && b[0] - g[1][0] <= dt * 3) g[1] = b;
    else groups.push([b, b]);
  }
  console.log('DRY ', label, groups.length, 'stretches');
  for (const [a, b] of groups.slice(0, 6)) {
    const p = localToLatLon(a[1], a[2]);
    const q = localToLatLon(b[1], b[2]);
    console.log(`      t ${a[0].toFixed(0)}–${b[0].toFixed(0)} s  ${p.lat.toFixed(5)},${p.lon.toFixed(5)} → ${q.lat.toFixed(5)},${q.lon.toFixed(5)}`);
  }
}
console.log(totalDry ? `\n${totalDry} dry samples` : '\nall boats stay on the water');
