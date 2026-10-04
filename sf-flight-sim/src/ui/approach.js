// Approach guidance (ILS / RNAV) for the HUD: runway geometry, LOC/GS deviations, DME and the
// selection rules from CONTRACTS.md ("Requirements learned from earlier QA rounds"):
//   guidance only when within ~12 NM of a threshold, within ±35° of the final course (ground track),
//   inside ~±15° of the extended centreline and below ~6000 ft above the threshold — or when a
//   landing mission targets that runway. Wider EXIT limits give hysteresis so the box doesn't flicker.
import { FT, NM, dirFromHeading, headingFromDir } from '../core/geo.js';
import { angleDiff } from './format.js';

export const APPROACH_RULES = Object.freeze({
  enter: Object.freeze({ distNM: 12, trackDeg: 35, offAxisDeg: 15, heightFt: 6000 }),
  exit: Object.freeze({ distNM: 13.5, trackDeg: 45, offAxisDeg: 20, heightFt: 6500 }),
  /** a landing mission's runway is shown inside this distance regardless of the angular gates */
  missionDistNM: 25,
  /** on the ground the selection survives only while rolling out faster than this (m/s) */
  rolloutSpeed: 20,
});

/** Full-scale (2-dot) deflections in degrees. */
export const LOC_FULL_SCALE_DEG = 2.5;
export const GS_FULL_SCALE_DEG = 0.7;
/** Localizer antenna beyond the stop end, metres. */
const LOC_BEYOND_END = 300;

/** Stable key for a runway entry. */
export const runwayKey = (r) => `${r.airport ?? ''}:${r.id}`;

/**
 * Unit vector of the landing direction (threshold -> far end), runway length and final course (deg true).
 * Works with `end` coordinates when present, else `headingTrue`.
 */
const frameCache = new WeakMap();

export function runwayFrame(rwy) {
  // runway entries are immutable (frozen) -> cache the derived frame per entry
  const cached = frameCache.get(rwy);
  if (cached) return cached;
  const f = computeFrame(rwy);
  if (Object.isFrozen(rwy)) frameCache.set(rwy, f);
  return f;
}

function computeFrame(rwy) {
  const t = rwy.threshold;
  let dx;
  let dz;
  if (rwy.end && Number.isFinite(rwy.end.x) && Number.isFinite(rwy.end.z)) {
    dx = rwy.end.x - t.x;
    dz = rwy.end.z - t.z;
  } else {
    const d = dirFromHeading(rwy.headingTrue ?? 0);
    dx = d.x;
    dz = d.z;
  }
  const n = Math.hypot(dx, dz) || 1;
  const ux = dx / n;
  const uz = dz / n;
  // landing distance: threshold -> far end of the pavement
  const len = rwy.end ? n : rwy.ldaM ?? rwy.lengthM ?? 3000;
  // localizer antenna: published position when known, else ~300 m beyond the stop end
  let locDist = len + LOC_BEYOND_END;
  const loc = rwy.ils?.localizer;
  if (loc && Number.isFinite(loc.x) && Number.isFinite(loc.z)) {
    const d = (loc.x - t.x) * ux + (loc.z - t.z) * uz;
    if (d > 200) locDist = d;
  }
  return { ux, uz, len, locDist, course: rwy.headingTrue ?? headingFromDir(ux, uz) };
}

/**
 * Geometry of the aircraft relative to a runway. Positions are world metres (x east, y up, z south).
 * @returns {{along:number, cross:number, distM:number, offAxisDeg:number, heightM:number,
 *   locDevDeg:number, gsDevDeg:number, gsAngleDeg:number, dmeNM:number, course:number, glideslopeDeg:number}}
 *   along  > 0 before the threshold (on final), < 0 past it;
 *   cross  > 0 when the aircraft is RIGHT of the extended centreline (looking along the landing direction);
 *   locDevDeg > 0 right of course; gsDevDeg > 0 above the glide path.
 */
export function approachGeometry(rwy, x, y, z, out = {}) {
  const f = runwayFrame(rwy);
  const t = rwy.threshold;
  const rx = x - t.x;
  const rz = z - t.z;
  const along = -(rx * f.ux + rz * f.uz);
  // right of the landing direction (ux, uz) in the x-east/z-south frame is (-uz, ux)
  const cross = rx * -f.uz + rz * f.ux;
  const distM = Math.hypot(rx, rz);
  const offAxisDeg = (Math.atan2(Math.abs(cross), along) * 180) / Math.PI;
  const elev = rwy.elevation ?? t.y ?? 0;
  const heightM = y - elev;
  // localizer: angle seen from the antenna beyond the far end
  const locAlong = along + f.locDist;
  const locDevDeg = (Math.atan2(cross, Math.max(locAlong, 1)) * 180) / Math.PI;
  // glide slope: antenna abeam the touchdown zone so the path crosses the threshold at TCH
  const gsDeg = rwy.ils?.glideslopeDeg ?? rwy.glidePathDeg ?? rwy.glideslopeDeg ?? 3;
  const tch = rwy.ils?.tchM ?? rwy.tchM ?? 15;
  const gsOffset = tch / Math.tan((gsDeg * Math.PI) / 180);
  const gsDist = along + gsOffset;
  const gsAngleDeg = (Math.atan2(heightM, Math.max(gsDist, 1)) * 180) / Math.PI;
  out.along = along;
  out.cross = cross;
  out.distM = distM;
  out.offAxisDeg = offAxisDeg;
  out.heightM = heightM;
  out.locDevDeg = locDevDeg;
  out.gsDevDeg = gsAngleDeg - gsDeg;
  out.gsAngleDeg = gsAngleDeg;
  out.dmeNM = Math.hypot(distM, heightM) / NM;
  out.course = f.course;
  out.glideslopeDeg = gsDeg;
  out.lengthM = f.len;
  return out;
}

/**
 * Does `geo` satisfy the given limits? ac: { trackDeg, onGround, groundSpeed }.
 * Entry limits require being airborne and before the threshold; exit limits keep the guidance through
 * the flare and the roll-out.
 */
export function withinLimits(rwy, geo, ac, limits, isExit = false) {
  if (ac.onGround && !(isExit && (ac.groundSpeed ?? 0) > APPROACH_RULES.rolloutSpeed)) return false;
  if (geo.distM > limits.distNM * NM) return false;
  if (geo.heightM > limits.heightFt * FT) return false;
  if (geo.along > 0) {
    if (geo.offAxisDeg > limits.offAxisDeg) return false;
  } else {
    // over the runway: only while still on it (exit) — never on entry
    if (!isExit || geo.along < -geo.lengthM || Math.abs(geo.cross) > 150) return false;
  }
  if (Math.abs(angleDiff(ac.trackDeg, geo.course)) > limits.trackDeg) return false;
  return true;
}

function missionEligible(geo, ac) {
  if (ac.onGround && (ac.groundSpeed ?? 0) <= APPROACH_RULES.rolloutSpeed) return false;
  return geo.distM <= APPROACH_RULES.missionDistNM * NM && geo.along > -geo.lengthM;
}

const _geo = {}; // scratch geometry for the selection loop (no allocation per runway)

/**
 * Picks the approach to display (or null).
 * @param {object[]} runways RUNWAYS entries ({airport, id, threshold{x,z}, end, headingTrue, lengthM, elevation, ils})
 * @param {{x:number,y:number,z:number,trackDeg:number,onGround:boolean,groundSpeed:number}} ac
 * @param {null|{key:string}} prev previous selection (hysteresis)
 * @param {{missionRunway?:string, reuse?:boolean}} [opts] runway key a landing mission targets ("SFO:28L")
 *   or bare id ("28L"); `reuse` updates `prev` in place when the same runway stays selected (no allocation)
 * @returns {null | {key, runway, kind:'ILS'|'RNAV', ident, freq, geo, locDots, gsDots}}
 */
export function selectApproach(runways, ac, prev, opts = {}) {
  if (!runways?.length || !ac) return null;
  const mission = opts.missionRunway;
  const isMission = (r) => !!mission && (runwayKey(r) === mission || r.id === mission);
  let best = null;
  let bestScore = Infinity;
  for (const r of runways) {
    if (!r?.threshold) continue;
    const geo = approachGeometry(r, ac.x, ac.y, ac.z, _geo);
    if (isMission(r) && missionEligible(geo, ac)) return makeSel(r, ac, prev, opts.reuse);
    if (prev && prev.key === runwayKey(r) && withinLimits(r, geo, ac, APPROACH_RULES.exit, true)) {
      // the current selection wins while it stays inside the exit limits
      best = r;
      bestScore = -Infinity;
      continue;
    }
    if (bestScore === -Infinity) continue;
    if (!withinLimits(r, geo, ac, APPROACH_RULES.enter, false)) continue;
    const score = geo.offAxisDeg + 0.5 * Math.abs(angleDiff(ac.trackDeg, geo.course)) + 0.5 * (geo.distM / NM);
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best ? makeSel(best, ac, prev, opts.reuse) : null;
}

function makeSel(r, ac, prev, reuse) {
  const key = runwayKey(r);
  const ils = r.ils ?? null;
  const sel =
    reuse && prev && prev.key === key && prev.runway === r
      ? prev
      : { key, runway: r, kind: ils ? 'ILS' : 'RNAV', ident: ils?.ident ?? `RW${r.id}`, freq: ils?.freqMHz ?? null, geo: {}, locDots: 0, gsDots: 0 };
  return refreshApproach(sel, ac.x, ac.y, ac.z);
}

/**
 * Updates a selection's geometry and LOC/GS deflections in place for a new aircraft position
 * (between the 10 Hz selections; no allocation). Returns `sel`.
 */
export function refreshApproach(sel, x, y, z) {
  const geo = approachGeometry(sel.runway, x, y, z, sel.geo);
  sel.locDots = (geo.locDevDeg / LOC_FULL_SCALE_DEG) * 2;
  sel.gsDots = (geo.gsDevDeg / GS_FULL_SCALE_DEG) * 2;
  return sel;
}
