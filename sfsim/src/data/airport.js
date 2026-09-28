// A1 — SFO base data (ARCHITECTURE §4.5), built by tools/A1/airport.py from apt.dat (X-Plane Scenery Gateway, GPL).
// engine.data.airport = { icao, name, elevation, tower, beacon, runways[], pavements[], others: { KOAK: {...} } }
import { fetchJSON } from '../core/net.js';

export async function loadAirport(engine, manifest = engine?.data?.manifest) {
  const path = manifest?.airport || null;
  if (!path) return null;
  const a = await fetchJSON(path);
  // convenience lookups (non-enumerable so JSON.stringify(airport) stays the documented shape)
  const ends = new Map();
  for (const rw of a.runways || []) for (const e of rw.ends || []) ends.set(e.ident, { ...e, width: rw.width, length: rw.length, runway: rw.id });
  Object.defineProperty(a, 'runwayEnd', { value: (ident) => ends.get(String(ident).toUpperCase()) || null, enumerable: false });
  return a;
}
