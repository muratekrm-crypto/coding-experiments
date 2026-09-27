// Minimal SFO runway data used ONLY until/unless the airports system provides ctx.airports.RUNWAYS
// (same record format as src/world/airports/runways.js). Thresholds from the airport layout;
// far ends derived from true heading and length.
import { latLonToLocal, dirFromHeading, localToLatLon } from '../../core/geo.js';

function runway({ id, lat, lon, headingTrue, lengthM, widthM, ils }) {
  const t = latLonToLocal(lat, lon);
  const d = dirFromHeading(headingTrue);
  const ex = t.x + d.x * lengthM;
  const ez = t.z + d.z * lengthM;
  const e = localToLatLon(ex, ez);
  return Object.freeze({
    airport: 'SFO',
    id,
    threshold: { lat, lon, x: t.x, z: t.z },
    end: { lat: e.lat, lon: e.lon, x: ex, z: ez },
    headingTrue,
    lengthM,
    widthM,
    elevation: 4,
    displacedM: 0,
    ils,
  });
}

export const FALLBACK_RUNWAYS = [
  runway({ id: '28L', lat: 37.61172, lon: -122.35827, headingTrue: 297.8, lengthM: 3469, widthM: 61, ils: { freqMHz: 109.55, ident: 'ISFO', glideslopeDeg: 3, tchM: 16 } }),
  runway({ id: '28R', lat: 37.61353, lon: -122.35714, headingTrue: 297.8, lengthM: 3618, widthM: 61, ils: { freqMHz: 111.7, ident: 'IGWQ', glideslopeDeg: 3, tchM: 16 } }),
];
