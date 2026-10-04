// Scenic ground vantage points for the tower camera when the aircraft is not near SFO's tower.
// lat/lon are real places; `above` is the eye height above the local ground (m).
import { latLonToLocal } from '../core/geo.js';

const RAW = [
  ['SFO tower (fallback)', 37.6166, -122.3836, 67],
  ['Bayfront Park, Millbrae', 37.6045, -122.38, 3],
  ['Coyote Point', 37.5925, -122.317, 4],
  ['Twin Peaks', 37.7544, -122.4477, 6],
  ['Hawk Hill, Marin Headlands', 37.8254, -122.4994, 4],
  ['Battery Spencer', 37.8277, -122.4836, 3],
  ['Fort Point', 37.8106, -122.4771, 4],
  ['Crissy Field', 37.8039, -122.4637, 2],
  ['Lands End', 37.7801, -122.5113, 8],
  ['Coit Tower', 37.8024, -122.4058, 64],
  ['Alcatraz', 37.8267, -122.423, 12],
  ['Treasure Island', 37.8235, -122.3707, 3],
  ['Bernal Heights', 37.7432, -122.4145, 4],
  ['Sausalito', 37.859, -122.4852, 3],
  ['Tiburon', 37.8735, -122.4566, 3],
  ['Berkeley Marina', 37.8664, -122.315, 3],
  ['Jack London Square', 37.7955, -122.279, 3],
  ['Mount Tamalpais', 37.9235, -122.5965, 3],
  ['Candlestick Point', 37.7125, -122.38, 3],
  ['Oakland airport shore', 37.7055, -122.2385, 3],
  ['Pacifica', 37.6138, -122.4869, 15],
];

/** [{ name, x, z, above }] in local meters. */
export const VISTAS = RAW.map(([name, lat, lon, above]) => {
  const p = latLonToLocal(lat, lon);
  return Object.freeze({ name, x: p.x, z: p.z, above });
});
