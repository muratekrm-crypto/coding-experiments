// Normalisation of the data agent's buildings / roads objects into the city's array layout
// (pure, no DOM: shared by the main thread, the decode worker and the tests).
import { kindFromString, roadClassFromString } from './data.js';
import { KIND, ROAD, RF } from './config.js';

const asF32 = (a) => (a instanceof Float32Array ? a : Float32Array.from(a ?? []));

/** Data-agent building kinds (src/data/buildings.js BUILDING_KINDS) → city KIND. */
const DATA_KIND = [KIND.UNKNOWN, KIND.RESIDENTIAL, KIND.COMMERCIAL, KIND.INDUSTRIAL, KIND.CIVIC, KIND.INDUSTRIAL, KIND.OTHER];

/**
 * Normalises the data agent's buildings object (src/data/buildings.js: xs/zs/start/length/height/
 * minHeight/kind/roof/names Map/cx/cz/area) into the city's interleaved arrays. Other plausible
 * layouts are accepted defensively (tests, mocks).
 */
export function normalizeBuildings(raw) {
  if (!raw) return null;
  if (raw.ringStart && raw.xz && raw.height) return raw; // already normalised (mock)
  const count = raw.count ?? raw.height?.length ?? raw.heights?.length ?? 0;
  if (!count) return null;
  let xz;
  if (raw.xs && raw.zs) {
    const n = raw.xs.length;
    xz = new Float32Array(2 * n);
    for (let i = 0; i < n; i++) {
      xz[2 * i] = raw.xs[i];
      xz[2 * i + 1] = raw.zs[i];
    }
  } else xz = asF32(raw.xz ?? raw.coords ?? raw.positions ?? raw.vertices);
  let ringStart = raw.ringStart ?? raw.start ?? raw.offsets ?? raw.vertexStart;
  if (ringStart && ringStart.length === count) {
    const r = new Uint32Array(count + 1);
    r.set(ringStart);
    r[count] = xz.length / 2;
    ringStart = r;
  } else if (!(ringStart instanceof Uint32Array)) ringStart = Uint32Array.from(ringStart ?? []);
  const height = asF32(raw.height ?? raw.heights);
  let roof = raw.roof ?? raw.roofColor ?? raw.roofRGB ?? raw.roofs ?? null;
  if (roof && !(roof instanceof Uint8Array)) roof = Uint8Array.from(roof);
  let kind = null;
  const k = raw.kind ?? raw.class ?? raw.classes ?? raw.type;
  const kNames = raw.kindNames ?? raw.classNames ?? raw.classTable;
  if (k && k.length === count) {
    kind = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const v = k[i];
      kind[i] = typeof v === 'string' ? kindFromString(v) : kNames ? kindFromString(kNames[v]) : (DATA_KIND[v] ?? KIND.OTHER);
    }
  }
  let names = raw.names ?? null;
  let nameIdx = raw.nameIdx ?? raw.nameIndex ?? null;
  if (names instanceof Map) {
    const arr = [];
    nameIdx = new Int32Array(count).fill(-1);
    for (const [i, s] of names) nameIdx[i] = arr.push(s) - 1;
    names = arr;
  } else if (names && !Array.isArray(names) && typeof names === 'object') {
    const arr = [];
    nameIdx = new Int32Array(count).fill(-1);
    for (const [i, s] of Object.entries(names)) nameIdx[Number(i)] = arr.push(s) - 1;
    names = arr;
  }
  const out = { count, xz, ringStart, height, roof, kind, names, nameIdx };
  if (raw.minHeight && raw.minHeight.length === count) out.minHeight = raw.minHeight;
  if (raw.id && raw.id.length === count) out.id = raw.id;
  if (raw.cx && raw.cz && raw.area && raw.cx.length === count) {
    out.cx = raw.cx;
    out.cz = raw.cz;
    out.area = raw.area;
  }
  return out;
}

/**
 * Normalises the data agent's roads object (src/data/roads.js: xs/zs/start/length/cls/isBridge/
 * isTunnel/isLink/oneway/lanes/level/names) into { count, xz, start(count+1), cls, flags, lanes,
 * level (Int8Array | null), names }.
 */
export function normalizeRoads(raw) {
  if (!raw) return null;
  if (raw.start && raw.xz && raw.cls && raw.start.length === raw.count + 1) return raw;
  const count = raw.count ?? raw.cls?.length ?? raw.class?.length ?? 0;
  if (!count) return null;
  let xz;
  if (raw.xs && raw.zs) {
    const n = raw.xs.length;
    xz = new Float32Array(2 * n);
    for (let i = 0; i < n; i++) {
      xz[2 * i] = raw.xs[i];
      xz[2 * i + 1] = raw.zs[i];
    }
  } else xz = asF32(raw.xz ?? raw.coords ?? raw.positions ?? raw.vertices);
  let start = raw.start ?? raw.offsets ?? raw.vertexStart;
  if (start && start.length === count) {
    const r = new Uint32Array(count + 1);
    r.set(start);
    r[count] = xz.length / 2;
    start = r;
  } else if (!(start instanceof Uint32Array)) start = Uint32Array.from(start ?? []);
  const c = raw.cls ?? raw.class ?? raw.classes;
  const cNames = raw.classNames ?? raw.classTable;
  const cls = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const v = c?.[i];
    cls[i] = typeof v === 'string' ? roadClassFromString(v) : cNames ? roadClassFromString(cNames[v]) : Math.min(v ?? ROAD.UNCLASSIFIED, ROAD.PATH);
  }
  const flags = new Uint8Array(count);
  if (raw.flags && !raw.isBridge) flags.set(raw.flags);
  const bridge = raw.isBridge ?? raw.bridge;
  const tunnel = raw.isTunnel ?? raw.tunnel;
  const link = raw.isLink ?? raw.link;
  const oneway = raw.oneway;
  for (let i = 0; i < count; i++) {
    flags[i] |= (bridge?.[i] ? RF.BRIDGE : 0) | (tunnel?.[i] ? RF.TUNNEL : 0) | (oneway?.[i] ? RF.ONEWAY : 0) | (link?.[i] ? RF.LINK : 0);
  }
  const lanes = raw.lanes ? Uint8Array.from(raw.lanes) : new Uint8Array(count);
  // Overture z-order level (0 ground, 1 above, -1 below): elevated decks / landmark matching
  const level = raw.level && raw.level.length === count ? (raw.level instanceof Int8Array ? raw.level : Int8Array.from(raw.level)) : null;
  return { count, xz, start, cls, flags, lanes, level, names: raw.names ?? null };
}

