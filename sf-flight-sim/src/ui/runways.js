// Runway data for the HUD (ILS guidance) and the moving map.
//
// The airport agent owns src/world/airports/runways.js (export RUNWAYS). Its exact shape may
// evolve, so `normalizeRunways` accepts many shapes and reduces them to a flat list of
// landing *ends*:
//   { ident, airport, x, z, elev, heading, length, width, gsDeg, ils: {freq, ident}|null,
//     farX, farZ }        // threshold (x,z) in local meters; heading = landing course (deg true)
// If the module is missing we fall back to a built-in table of SFO's four runways.
import { latLonToLocal, headingFromDir, FT } from '../core/geo.js';

/** Built-in SFO fallback (FAA threshold coordinates, rounded). */
const SFO_FALLBACK = [
  { a: '28R', b: '10L', aLat: 37.613534, aLon: -122.357141, bLat: 37.628735, bLon: -122.393392, width: 200 * FT, ilsA: { freq: '111.70', ident: 'I-SFO', real: true } },
  { a: '28L', b: '10R', aLat: 37.611712, aLon: -122.358349, bLat: 37.626463, bLon: -122.393105, width: 200 * FT, ilsA: { freq: '109.55', ident: 'I-GWQ', real: true } },
  { a: '01R', b: '19L', aLat: 37.606329, aLon: -122.381009, bLat: 37.62693, bLon: -122.366968, width: 200 * FT, ilsB: { freq: '108.90', ident: 'I-SIA', real: true } },
  { a: '01L', b: '19R', aLat: 37.607897, aLon: -122.382919, bLat: 37.626379, bLon: -122.370296, width: 200 * FT },
];

export function fallbackRunways() {
  const ends = [];
  for (const r of SFO_FALLBACK) {
    const A = latLonToLocal(r.aLat, r.aLon);
    const B = latLonToLocal(r.bLat, r.bLon);
    const len = Math.hypot(B.x - A.x, B.z - A.z);
    const common = { airport: 'SFO', elev: 4, length: len, width: r.width, gsDeg: 3, gsOrigin: 300 };
    ends.push({ ...common, ident: r.a, x: A.x, z: A.z, farX: B.x, farZ: B.z, heading: headingFromDir(B.x - A.x, B.z - A.z), ils: r.ilsA ?? null });
    ends.push({ ...common, ident: r.b, x: B.x, z: B.z, farX: A.x, farZ: A.z, heading: headingFromDir(A.x - B.x, A.z - B.z), ils: r.ilsB ?? null });
  }
  return ends;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Extract a local {x, z} position from many possible encodings. */
function readPos(o) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o) && o.length >= 2 && num(o[0]) !== null) {
    // [x, z] local (lat/lon arrays would be tiny numbers — detect by magnitude)
    if (Math.abs(o[0]) <= 90 && Math.abs(o[1]) <= 180 && Math.abs(o[1]) > 100) return latLonToLocal(o[0], o[1]);
    return { x: o[0], z: o[1] };
  }
  if (num(o.x) !== null && num(o.z) !== null) return { x: o.x, z: o.z };
  if (num(o.lat) !== null && num(o.lon) !== null) return latLonToLocal(o.lat, o.lon);
  if (num(o.lat) !== null && num(o.lng) !== null) return latLonToLocal(o.lat, o.lng);
  for (const k of ['threshold', 'thr', 'position', 'pos', 'start', 'point']) {
    if (o[k]) {
      const p = readPos(o[k]);
      if (p) return p;
    }
  }
  return null;
}

function readIdent(o) {
  for (const k of ['ident', 'designator', 'id', 'name', 'runway', 'rwy']) {
    const m = typeof o?.[k] === 'string' ? /^(\d{1,2})([LRC]?)$/i.exec(o[k].trim()) : null;
    if (m) return m[1].padStart(2, '0') + m[2].toUpperCase();
  }
  for (const k of ['ident', 'designator', 'name', 'id']) if (typeof o?.[k] === 'string') return o[k];
  return null;
}

function readHeading(o) {
  for (const k of ['heading', 'hdg', 'trueHeading', 'headingTrue', 'course', 'bearing']) {
    if (num(o?.[k]) !== null) return o[k];
  }
  return null;
}

function readIls(o) {
  const ils = o?.ils ?? o?.ILS ?? o?.localizer ?? null;
  if (!ils) return o?.hasIls || o?.ilsFreq ? { freq: o.ilsFreq ?? '', ident: o.ilsIdent ?? '', real: true } : null;
  if (ils === true) return { freq: '', ident: '', real: true };
  const f = ils.freq ?? ils.frequency ?? ils.freqMHz ?? ils.mhz ?? '';
  return {
    freq: typeof f === 'number' ? f.toFixed(2) : f ?? '',
    ident: ils.ident ?? ils.id ?? ils.name ?? '',
    gsDeg: num(ils.glideslopeDeg) ?? num(ils.glideslope) ?? num(ils.gs) ?? num(ils.gsDeg) ?? num(ils.glideSlope) ?? num(ils.angle) ?? null,
    tch: num(ils.tchM) ?? num(ils.tch) ?? null,
    // `real: false` = synthetic guidance only (no published ILS)
    real: ils.real !== false && !!(f || ils.ident),
  };
}

function makeEnd(raw, airport, far, extra = {}) {
  const p = readPos(raw);
  if (!p) return null;
  let heading = readHeading(raw);
  const fp = far ? readPos(far) : null;
  const sp = raw.start && typeof raw.start === 'object' ? readPos(raw.start) : null;
  if (heading === null && fp) heading = headingFromDir(fp.x - p.x, fp.z - p.z);
  if (heading === null) return null;
  const length = (fp ? Math.hypot(fp.x - p.x, fp.z - p.z) : null) ?? num(raw.landingDistanceM) ?? num(raw.lengthM) ?? num(raw.length) ?? num(extra.length) ?? 3000;
  const rad = (heading * Math.PI) / 180;
  const ils = readIls(raw);
  const gsDeg = ils?.gsDeg ?? num(raw.glideslope) ?? num(raw.gsDeg) ?? 3;
  const tch = ils?.tch ?? num(raw.tchM) ?? null;
  return {
    ident: readIdent(raw) ?? '??',
    airport: raw.airport ?? extra.airport ?? 'SFO',
    x: p.x,
    z: p.z,
    elev: num(raw.elevation) ?? num(raw.elev) ?? num(raw.alt) ?? num(raw.y) ?? num(extra.elev) ?? 4,
    heading,
    length,
    width: num(raw.widthM) ?? num(raw.width) ?? num(extra.width) ?? 45,
    gsDeg,
    // distance past the threshold where the glide path meets the runway (TCH / tan(gs))
    gsOrigin: tch != null ? tch / Math.tan((gsDeg * Math.PI) / 180) : 300,
    ils: ils && ils.real ? ils : null,
    farX: fp ? fp.x : p.x + Math.sin(rad) * length,
    farZ: fp ? fp.z : p.z - Math.cos(rad) * length,
    // start of the pavement (differs from the threshold when it is displaced)
    startX: sp ? sp.x : p.x,
    startZ: sp ? sp.z : p.z,
  };
}

/**
 * Reduce any plausible RUNWAYS export to a flat list of landing ends.
 * Supported: arrays / maps of ends, runway pairs with `ends: [a, b]`, `{a, b}`, `{le, he}`,
 * `{ends: {'28R': {...}, '10L': {...}}}`, airports `{name, runways: [...]}`.
 */
export function normalizeRunways(raw) {
  const out = [];
  const visit = (node, ctx = {}) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const n of node) visit(n, ctx);
      return;
    }
    const extra = {
      airport: node.airport ?? node.icao ?? node.iata ?? ctx.airport,
      elev: num(node.elevation) ?? num(node.elev) ?? ctx.elev,
      width: num(node.width) ?? ctx.width,
      length: num(node.length) ?? ctx.length,
    };
    if (node.runways) {
      visit(node.runways, { ...extra, airport: node.iata ?? node.icao ?? node.id ?? node.name ?? extra.airport });
      return;
    }
    // pair forms
    let pair = null;
    if (Array.isArray(node.ends) && node.ends.length === 2) pair = node.ends;
    else if (node.ends && typeof node.ends === 'object') {
      const v = Object.entries(node.ends).map(([k, e]) => ({ ident: k, ...e }));
      if (v.length === 2) pair = v;
    } else if (node.a && node.b) pair = [node.a, node.b];
    else if (node.le && node.he) pair = [node.le, node.he];
    else if (node.low && node.high) pair = [node.low, node.high];
    if (pair) {
      const e0 = makeEnd({ ...pair[0] }, extra.airport, pair[1], extra);
      const e1 = makeEnd({ ...pair[1] }, extra.airport, pair[0], extra);
      if (e0) out.push(e0);
      if (e1) out.push(e1);
      return;
    }
    const e = makeEnd(node, extra.airport, node.end ?? node.far ?? node.opposite ?? null, extra);
    if (e) {
      out.push(e);
      return;
    }
    // map of ident -> end
    const vals = Object.entries(node).filter(([, v]) => v && typeof v === 'object');
    for (const [k, v] of vals) visit(Array.isArray(v) ? v : { ident: /^\d{1,2}[LRC]?$/i.test(k) ? k : undefined, ...v }, extra);
  };
  try {
    visit(raw);
  } catch {
    return [];
  }
  // de-duplicate by airport+ident
  const seen = new Set();
  return out.filter((e) => {
    const k = `${e.airport}:${e.ident}:${Math.round(e.x)}:${Math.round(e.z)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Unique runway segments (for drawing) from a list of ends. */
export function runwaySegments(ends) {
  const segs = [];
  const used = new Set();
  for (let i = 0; i < ends.length; i++) {
    if (used.has(i)) continue;
    const a = ends[i];
    // find the opposite end: its threshold is ~ at our far point
    let j = -1;
    for (let k = 0; k < ends.length; k++) {
      if (k === i || used.has(k)) continue;
      const b = ends[k];
      if (Math.hypot((b.startX ?? b.x) - a.farX, (b.startZ ?? b.z) - a.farZ) < 250) {
        j = k;
        break;
      }
    }
    used.add(i);
    if (j >= 0) used.add(j);
    segs.push({ x1: a.startX ?? a.x, z1: a.startZ ?? a.z, x2: a.farX, z2: a.farZ, width: a.width, a: a.ident, b: j >= 0 ? ends[j].ident : '', airport: a.airport });
  }
  return segs;
}

// Optional module: resolved at build time; {} when the airport agent hasn't written it yet.
const optional = import.meta.glob('../world/airports/runways.js');

/** Loads RUNWAYS from the airport module if present, else the SFO fallback. */
export async function loadRunways(ctx) {
  const fromCtx = ctx?.airports?.runways ?? ctx?.world?.runways ?? null;
  if (fromCtx) {
    const n = normalizeRunways(fromCtx);
    if (n.length) return n;
  }
  const loader = Object.values(optional)[0];
  if (loader) {
    try {
      const mod = await loader();
      const n = normalizeRunways(mod.RUNWAYS ?? mod.default ?? mod);
      if (n.length) return n;
    } catch (err) {
      console.warn('[ui] runways.js failed to load, using fallback', err);
    }
  }
  return fallbackRunways();
}
