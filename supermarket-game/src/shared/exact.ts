/**
 * Sines, powers and lengths that are the same everywhere, to the last bit.
 *
 * The standard leaves it to each engine how it computes `Math.sin`, its relatives and `**`, and they differ in the last
 * digit. In a crowd that digit decides who goes first. What decides about the world therefore uses these functions. They
 * are made of `+ − × ÷`, `Math.sqrt`, `Math.floor` and `Math.abs`, for which there is only one right answer.
 *
 * Right to at least twelve digits. `sin`, `cos` and `atan2` are off by less than 1e-15; angles beyond a million
 * radians lose digits. To be used as `import * as exact from '…/shared/exact'`, so that one reads `exact.sin(heading)` in
 * the place of `Math.sin(heading)`.
 */

/** x². For `**` engines take different ways, even the same engine before and after it has compiled a function. */
export function square(x: number): number {
  return x * x;
}

/** How far a point of the floor is from the origin. Unlike `Math.hypot` not made for lengths beyond 1e150. */
export function length(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}

/** The same in space. */
export function length3(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

/* ------------------------------------------------------------------ angles */

/** A quarter turn in three parts. The first two are so short that their products with a whole number are exact. */
const QUARTER = 1.5707963267341256;
const QUARTER_NEXT = 6.077100506303966e-11;
const QUARTER_LAST = 2.0222662487959506e-21;
const QUARTERS_PER_RADIAN = 0.6366197723675814;

/** Taylor series, 1 / n! with alternating signs: up to an eighth of a turn what is left out is less than 1e-16. */
const S3 = -1 / 6;
const S5 = 1 / 120;
const S7 = -1 / 5040;
const S9 = 1 / 362_880;
const S11 = -1 / 39_916_800;
const S13 = 1 / 6_227_020_800;
const S15 = -1 / 1_307_674_368_000;
const C4 = 1 / 24;
const C6 = -1 / 720;
const C8 = 1 / 40_320;
const C10 = -1 / 3_628_800;
const C12 = 1 / 479_001_600;
const C14 = -1 / 87_178_291_200;
const C16 = 1 / 20_922_789_888_000;

/** For angles up to an eighth of a turn. */
function smallSin(x: number): number {
  const z = x * x;
  return x + x * z * (S3 + z * (S5 + z * (S7 + z * (S9 + z * (S11 + z * (S13 + z * S15))))));
}

function smallCos(x: number): number {
  const z = x * x;
  return 1 - (0.5 * z - z * z * (C4 + z * (C6 + z * (C8 + z * (C10 + z * (C12 + z * (C14 + z * C16)))))));
}

/** What is left of an angle after so many quarter turns. */
function without(quarters: number, angle: number): number {
  return angle - quarters * QUARTER - quarters * QUARTER_NEXT - quarters * QUARTER_LAST;
}

export function sin(angle: number): number {
  const quarters = Math.floor(angle * QUARTERS_PER_RADIAN + 0.5);
  const rest = without(quarters, angle);
  const side = quarters & 3;
  if (side === 0) return smallSin(rest);
  if (side === 1) return smallCos(rest);
  return side === 2 ? -smallSin(rest) : -smallCos(rest);
}

export function cos(angle: number): number {
  const quarters = Math.floor(angle * QUARTERS_PER_RADIAN + 0.5);
  const rest = without(quarters, angle);
  const side = quarters & 3;
  if (side === 0) return smallCos(rest);
  if (side === 1) return -smallSin(rest);
  return side === 2 ? -smallCos(rest) : smallSin(rest);
}

/** The angles whose tangents are 0, 1/8, 2/8 … 1. */
const ANGLES = [
  0, 0.12435499454676144, 0.24497866312686414, 0.35877067027057225, 0.4636476090008061, 0.5585993153435624, 0.6435011087932844, 0.7188299996216245,
  0.7853981633974483,
] as const;

/**
 * The angle whose sine and cosine are to each other as y to x, from −π to π, as `Math.atan2` gives it. The angle to
 * nowhere is 0. There is no negative zero here: a saved game would not have it any more after loading.
 */
export function atan2(y: number, x: number): number {
  const high = Math.abs(y);
  const wide = Math.abs(x);
  if (high === 0 && wide === 0) return 0;
  const tangent = high > wide ? wide / high : high / wide;
  // From the next of the known angles it is less than a sixteenth.
  const eighths = Math.floor(tangent * 8 + 0.5);
  const known = eighths / 8;
  const t = (tangent - known) / (1 + tangent * known);
  const z = t * t;
  const beyond = t - t * z * (1 / 3 - z * (1 / 5 - z * (1 / 7 - z * (1 / 9 - z * (1 / 11 - z / 13)))));
  let angle = (ANGLES[eighths] as number) + beyond;
  if (high > wide) angle = Math.PI / 2 - angle;
  if (x < 0) angle = Math.PI - angle;
  return y < 0 ? -angle : angle;
}

/* ------------------------------------------------------------------ powers */

/** The logarithm of 2 in two parts; products of the first with a whole number are exact. */
const LOG2 = 0.6931471804855391;
const LOG2_NEXT = 7.440617110012397e-11;
/** 2³². Products with it are exact. */
const MUCH = 4_294_967_296;

/** eˣ. */
export function exp(x: number): number {
  if (x > 710) return Infinity;
  if (x < -746) return 0;
  let doublings = Math.floor(x * Math.LOG2E + 0.5);
  const r = x - doublings * LOG2 - doublings * LOG2_NEXT;
  // The same series as above, all of it, from its small end; |r| is less than 0.35.
  let sum = 1;
  for (let n = 14; n > 0; n--) sum = 1 + (sum * r) / n;
  for (; doublings >= 32; doublings -= 32) sum *= MUCH;
  for (; doublings <= -32; doublings += 32) sum /= MUCH;
  for (; doublings > 0; doublings--) sum *= 2;
  for (; doublings < 0; doublings++) sum /= 2;
  return sum;
}

/** The natural logarithm. */
export function log(x: number): number {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN;
  if (x === Infinity) return x;
  let rest = x;
  let doublings = 0;
  for (; rest >= MUCH; doublings += 32) rest /= MUCH;
  for (; rest < 1 / MUCH; doublings -= 32) rest *= MUCH;
  for (; rest > Math.SQRT2; doublings++) rest /= 2;
  for (; rest < Math.SQRT1_2; doublings--) rest *= 2;
  const s = (rest - 1) / (rest + 1);
  const z = s * s;
  let sum = 0;
  for (let n = 21; n > 1; n -= 2) sum = z * (1 / n + sum);
  return doublings * LOG2 + (2 * s + 2 * s * sum + doublings * LOG2_NEXT);
}

export function log2(x: number): number {
  return log(x) / Math.LN2;
}

/** `base` to the power of anything, for bases that are not negative. For squares take `square`. */
export function pow(base: number, power: number): number {
  if (power === 0 || base === 1) return 1;
  if (base === 0) return power > 0 ? 0 : Infinity;
  return exp(power * log(base));
}
