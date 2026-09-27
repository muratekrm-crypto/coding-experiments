// Keeps AI traffic out of the player's way. A runway counts as "in use by the player" when the player
// is on it (or about to be, extrapolating ~60 s of ground/low-level motion), on short final to it, or
// climbing out from it. Arrivals then go around / are not spawned; departures hold or are cancelled.
import { runwayFrame } from './airfields.js';

const tmp = { along: 0, cross: 0 };
const KT = 0.514444;

/**
 * Minimal player snapshot (filled from ctx.aircraft.state each frame, no allocation).
 * @typedef {{valid:boolean, x:number, y:number, z:number, vx:number, vz:number, agl:number,
 *   heading:number, onGround:boolean}} PlayerSnapshot
 */
export function createPlayerSnapshot() {
  return { valid: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, agl: 0, heading: 0, onGround: true };
}

/** Copies the fields the conflict checks need from a flight-model state (see CONTRACTS.md). */
export function readPlayer(state, out) {
  if (!state || !state.position || state.crashed) {
    out.valid = false;
    return out;
  }
  out.valid = true;
  out.x = state.position.x;
  out.y = state.position.y;
  out.z = state.position.z;
  out.vx = state.velocity ? state.velocity.x : 0;
  out.vz = state.velocity ? state.velocity.z : 0;
  out.agl = Number.isFinite(state.altitudeAGL) ? state.altitudeAGL : state.position.y;
  out.heading = state.heading ?? 0;
  out.onGround = !!state.onGround;
  return out;
}

function inRect(r, x, z, marginAlong, marginCross) {
  runwayFrame(r, x, z, tmp);
  return tmp.along > r.startAlong - marginAlong && tmp.along < r.lda + marginAlong && Math.abs(tmp.cross) < r.width / 2 + marginCross;
}

function headingDiff(a, b) {
  const d = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return d;
}

/**
 * Is runway `r` in use by the player?
 * @param {import('./airfields.js').AmbientRunway} r
 * @param {PlayerSnapshot} p
 * @param {number} [horizon] seconds of extrapolated motion to consider (ground / low level)
 * @param {number} [minAlong] only count the player on final when they are further along the approach
 *   than this (runway-frame meters) — an AI arrival passes its own along so it ignores players behind it.
 */
export function playerUsesRunway(r, p, horizon = 60, minAlong = -Infinity) {
  if (!p || !p.valid) return false;
  const siblings = r.siblings ?? NONE;
  // low: on the ground or within ~330 ft of it — the only case where the player can physically block a runway
  if (p.agl < 100) {
    if (inRect(r, p.x, p.z, 250, 70)) return true;
    // extrapolate ground/low-level motion (taxiing onto the runway, rolling towards an intersection)
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 2 * KT) {
      for (let t = 5; t <= horizon; t += 5) {
        if (inRect(r, p.x + p.vx * t, p.z + p.vz * t, 150, 40)) return true;
      }
    }
  }
  runwayFrame(r, p.x, p.z, tmp);
  const hd = headingDiff(p.heading, r.heading);
  const cross = Math.abs(tmp.cross);
  const along = tmp.along;
  // lined up with a PARALLEL runway (28L vs 28R, 1L vs 1R) rather than this one? then it's not ours
  for (let i = 0; i < siblings.length; i++) {
    runwayFrame(siblings[i], p.x, p.z, tmp);
    if (Math.abs(tmp.cross) < cross) return false;
  }
  // on final: up to ~5 nm out, below ~2500 ft, roughly lined up and pointing at the runway
  if (along < 0 && along > Math.max(-9500, minAlong) && p.agl < 760 && hd < 50 && cross < 500 + 0.12 * -along) return true;
  // climbing out straight ahead from it
  if (along > r.lda * 0.5 && along < r.lda + 4000 && p.agl < 450 && hd < 45 && cross < 400) return true;
  return false;
}

const NONE = [];

/** Links each runway end to its parallels at the same airport (heading within 5°) — see playerUsesRunway. */
export function linkParallelRunways(runways) {
  const list = [...runways.values()];
  for (const r of list) {
    r.siblings = list.filter((o) => o !== r && o.airport === r.airport && headingDiff(o.heading, r.heading) < 5);
  }
  return runways;
}
