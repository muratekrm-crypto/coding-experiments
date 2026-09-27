// Mission scoring (pure, unit-tested): landing score, ring-course score, stars, grades, ring crossing.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Linear falloff: full marks up to `good`, zero at `bad` (both >= 0, bad > good). */
function falloff(value, good, bad) {
  return clamp01((bad - value) / (bad - good));
}

/** Touchdown quality from the sink rate (fpm, positive number). */
export function touchdownGrade(sinkFpm) {
  const v = Math.abs(sinkFpm);
  if (v < 100) return 'butter';
  if (v < 240) return 'smooth';
  if (v < 420) return 'good';
  if (v < 650) return 'firm';
  return 'hard';
}

export function starsFor(score) {
  if (score >= 85) return 3;
  if (score >= 60) return 2;
  if (score >= 35) return 1;
  return 0;
}

export function gradeFor(score) {
  if (score >= 95) return 'S';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

/**
 * Landing score, four parts of 25 points:
 *   rate        sink rate at touchdown: ≤ 120 fpm full, 0 at ≥ 700 fpm
 *   centreline  |lateral offset|: ≤ 1.5 m full, 0 at half the runway width
 *   aim         |distance from the aiming point|: ≤ 40 m full, 0 at ≥ 500 m
 *   speed       touchdown IAS vs Vref: within −8…+5 kt full, 0 at 25 kt off
 * @param {{sinkFpm:number, lateralM:number, fromAimM:number, speedKt:number, vrefKt:number, widthM?:number}} p
 */
export function scoreLanding(p) {
  const half = Math.max(10, (p.widthM ?? 45) / 2);
  const rate = 25 * falloff(Math.abs(p.sinkFpm), 120, 700);
  const centreline = 25 * falloff(Math.abs(p.lateralM), 1.5, half);
  const aim = 25 * falloff(Math.abs(p.fromAimM), 40, 500);
  const dv = p.speedKt - p.vrefKt; // flare usually bleeds a few knots below Vref
  const speedErr = dv < -8 ? -8 - dv : dv > 5 ? dv - 5 : 0;
  const speed = 25 * falloff(speedErr, 0, 20);
  const total = Math.round(rate + centreline + aim + speed);
  return {
    total,
    parts: { rate: Math.round(rate), centreline: Math.round(centreline), aim: Math.round(aim), speed: Math.round(speed) },
    stars: starsFor(total),
    grade: gradeFor(total),
  };
}

export const MISSED_RING_PENALTY_S = 5;

/**
 * Ring course score from the completion time against par (+5 s per missed ring):
 * 100 at or under par, −50 points per extra par, −8 points per missed ring, never below 10 for a
 * finished course. A missed ring also caps the result at two stars.
 */
export function scoreRings({ timeS, parS, missed = 0 }) {
  const eff = timeS + missed * MISSED_RING_PENALTY_S;
  const ratio = eff / Math.max(parS, 1);
  const total = Math.round(Math.max(10, Math.min(100, 100 - 50 * Math.max(0, ratio - 1) - 8 * missed)));
  let stars = starsFor(total);
  if (missed > 0) stars = Math.min(stars, 2);
  return { total, stars, grade: gradeFor(total), effectiveTimeS: eff };
}

/**
 * Did the segment p0 -> p1 cross the ring's plane, and where?
 * ring: {x, y, z, nx, ny, nz (unit normal), radius}
 * @returns {null | {dist:number, forward:boolean}} distance of the crossing point from the centre
 */
export function ringCrossing(p0, p1, ring) {
  const d0 = (p0.x - ring.x) * ring.nx + (p0.y - ring.y) * ring.ny + (p0.z - ring.z) * ring.nz;
  const d1 = (p1.x - ring.x) * ring.nx + (p1.y - ring.y) * ring.ny + (p1.z - ring.z) * ring.nz;
  if ((d0 < 0 && d1 < 0) || (d0 > 0 && d1 > 0) || d0 === d1) return null;
  const f = d0 / (d0 - d1);
  const qx = p0.x + (p1.x - p0.x) * f - ring.x;
  const qy = p0.y + (p1.y - p0.y) * f - ring.y;
  const qz = p0.z + (p1.z - p0.z) * f - ring.z;
  return { dist: Math.hypot(qx, qy, qz), forward: d1 > d0 };
}

/** Is `candidate` a better result than `best` (higher score, then faster)? */
export function isBetter(candidate, best) {
  if (!best) return true;
  if (candidate.total !== best.total) return candidate.total > best.total;
  return (candidate.timeS ?? Infinity) < (best.timeS ?? Infinity);
}
