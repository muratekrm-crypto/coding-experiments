// Scenic camera positions around the Bay for the tower / spotter camera. agl = eye height above
// the ground (Coit Tower: the top of the tower). Heights come from ctx.world at runtime.
import { latLonToLocal } from '../core/geo.js';

const RAW = [
  { id: 'battery-spencer', name: 'Battery Spencer', lat: 37.82765, lon: -122.48172, agl: 2 },
  { id: 'gg-vista-north', name: 'Golden Gate Vista Point', lat: 37.83248, lon: -122.47955, agl: 2 },
  { id: 'fort-point', name: 'Fort Point', lat: 37.81065, lon: -122.47708, agl: 4 },
  { id: 'crissy-field', name: 'Crissy Field', lat: 37.80395, lon: -122.46405, agl: 2 },
  { id: 'lands-end', name: 'Lands End', lat: 37.78745, lon: -122.50515, agl: 2 },
  { id: 'ocean-beach', name: 'Ocean Beach', lat: 37.7598, lon: -122.51075, agl: 2 },
  { id: 'twin-peaks', name: 'Twin Peaks', lat: 37.75205, lon: -122.44765, agl: 2 },
  { id: 'coit-tower', name: 'Coit Tower', lat: 37.80239, lon: -122.40582, agl: 64 },
  { id: 'embarcadero', name: 'Embarcadero', lat: 37.79555, lon: -122.39245, agl: 4 },
  { id: 'alcatraz', name: 'Alcatraz', lat: 37.82673, lon: -122.42297, agl: 4 },
  { id: 'treasure-island', name: 'Treasure Island', lat: 37.82372, lon: -122.37065, agl: 3 },
  { id: 'yerba-buena', name: 'Yerba Buena Island', lat: 37.80948, lon: -122.36405, agl: 3 },
  { id: 'bernal-heights', name: 'Bernal Heights', lat: 37.74305, lon: -122.41475, agl: 2 },
  { id: 'san-bruno-mtn', name: 'San Bruno Mountain', lat: 37.68835, lon: -122.43545, agl: 2 },
  { id: 'bayfront-park', name: 'Bayfront Park (SFO spotting)', lat: 37.5993, lon: -122.3812, agl: 2 },
  { id: 'coyote-point', name: 'Coyote Point', lat: 37.59095, lon: -122.31895, agl: 2 },
  { id: 'oyster-point', name: 'Oyster Point', lat: 37.66495, lon: -122.37975, agl: 2 },
  { id: 'mt-tam', name: 'Mount Tamalpais', lat: 37.92365, lon: -122.59655, agl: 2 },
  { id: 'sausalito', name: 'Sausalito', lat: 37.8559, lon: -122.47845, agl: 3 },
  { id: 'grizzly-peak', name: 'Grizzly Peak', lat: 37.88205, lon: -122.23405, agl: 2 },
  { id: 'oakland-shore', name: 'Oakland shoreline', lat: 37.72995, lon: -122.20515, agl: 2 },
  { id: 'port-of-oakland', name: 'Port of Oakland', lat: 37.79785, lon: -122.31525, agl: 4 },
];

/** Vista points in local coordinates: [{ id, name, x, z, agl }]. */
export const VISTAS = RAW.map((v) => ({ ...v, ...latLonToLocal(v.lat, v.lon) }));

/** Nearest vista to (x, z) within maxDist (m), or null. */
export function nearestVista(x, z, maxDist = Infinity, exclude = null) {
  let best = null;
  let bd = maxDist;
  for (const v of VISTAS) {
    if (v === exclude) continue;
    const d = Math.hypot(v.x - x, v.z - z);
    if (d < bd) {
      bd = d;
      best = v;
    }
  }
  return best;
}
