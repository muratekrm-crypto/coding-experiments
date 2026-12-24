/**
 * How a part sits: straight when it is held as it should be, a little up and askew where a bolt is
 * out, swung out on its lever, laid aside while its cable still holds it.
 */
import { Quaternion, Vector3 } from 'three';
import type { PartState } from '../../sim/index.ts';
import type { Bolt, Part } from './rig.ts';
import { chance, clamp, mix, ramp } from './sums.ts';

const DEGREE = Math.PI / 180;
/** From here on a bolt sits on its seat. Whether it is tight enough, only a spanner can tell. */
export const SEATED = 0.85;

/** Light things that give when a bolt lets go: how many degrees at most. Iron stays where it is. */
const GIVES: Readonly<Record<string, number>> = {
  cover: 0.7, housing: 2.2, dist_cap: 5, shield: 2.6, horn: 7, coil: 5, air_box: 1.2, battery: 1, fuses: 3, lamp: 3, plate: 9, bottle: 4,
  brake_master: 0, fuel_pump: 1.4, carburettor: 1, intake: 0.4, starter: 0.6, manifold: 0.5, pipe: 0.4, wiper: 6,
};
/** Degrees that something bent stands off. */
const BENT: Readonly<Record<string, number>> = { cover: 0.5, plate: 11, dipstick: 7, shield: 5, panel: 1.2, door: 0.8, trim: 8 };

const [axis, middle, loosest, way, turn] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Quaternion()];

/** How much of a bolt's way out is behind it. */
export const outBy = ({ turn: t, missing }: Bolt): number => (missing ? 1 : clamp(1 - t / SEATED));

/** Which way a bolt comes out, in the space of what it hangs on. */
export const outOf = ({ home }: Bolt, to: Vector3): Vector3 => to.set(0, 1, 0).applyQuaternion(home.turn);

/** Works out `part.seat`. */
export function seat(part: Part, state: PartState): void {
  const { home, bolts, seat: { at, turn: to }, spec: { kind } } = part;
  at.copy(home.at);
  to.copy(home.turn);
  let [n, sum] = [0, 0];
  middle.setScalar(0);
  loosest.setScalar(0);
  axis.setScalar(0);
  for (const bolt of bolts) {
    if (bolt.home.parent !== home.node) continue;
    const out = outBy(bolt);
    if (bolt.piece === null) {
      // The part is its own bolt: it comes out itself.
      outOf(bolt, way).applyQuaternion(home.turn);
      at.addScaledVector(way, out * bolt.travel);
      to.premultiply(turn.setFromAxisAngle(way, out * 2.6));
      continue;
    }
    n++;
    sum += out;
    middle.add(bolt.home.at);
    loosest.addScaledVector(bolt.home.at, out);
    axis.add(outOf(bolt, way));
  }
  const most = (GIVES[kind] ?? 0) * DEGREE;
  if (sum > 0.02 && most > 0 && kind !== 'clamp') {
    axis.normalize();
    middle.divideScalar(n);
    loosest.divideScalar(sum).sub(middle);
    loosest.addScaledVector(axis, -loosest.dot(axis));
    // Evenly loose: no side is worse than another, so it falls to one it likes.
    if (loosest.length() < 0.004) loosest.set(chance(part.id) - 0.5, chance(part.id, 1) - 0.5, chance(part.id, 2) - 0.5).addScaledVector(axis, -loosest.dot(axis)).normalize().multiplyScalar(0.02);
    const reach = loosest.length();
    const angle = most * clamp((1.6 * sum) / n);
    way.crossVectors(loosest, axis).normalize().negate();
    lean(part, way, -angle, middle, axis, angle * reach * 0.8);
  }
  const bent = BENT[kind];
  if (bent !== undefined && state.damage > 0.2) {
    way.set(chance(part.id, 3) - 0.5, 0, chance(part.id, 4) - 0.5).normalize();
    to.multiply(turn.setFromAxisAngle(way, bent * DEGREE * ramp(0.2, 1, state.damage)));
  }
  if (kind === 'clamp') clampSits(part, state);
  if (kind === 'alternator') {
    const { swing = [-6, 7] } = home.node.userData as { swing?: readonly [number, number] };
    const { adjust } = state;
    to.multiply(turn.setFromAxisAngle(way.set(0, 0, 1), DEGREE * (adjust < 1 ? mix(swing[0], 0, adjust) : mix(0, swing[1], ramp(1, 2.6, adjust)))));
  }
}

/** Turns a seat about an axis through a point of the part, and lifts it a little. All in the part's own space. */
function lean({ seat: { at, turn: to } }: Part, about: Vector3, angle: number, through: Vector3, up: Vector3, lift: number): void {
  offset.copy(through).applyQuaternion(to);
  at.add(offset).addScaledVector(up2.copy(up).applyQuaternion(to), lift);
  to.multiply(turn.setFromAxisAngle(about, angle));
  at.sub(offset.copy(through).applyQuaternion(to));
}
const [offset, up2] = [new Vector3(), new Vector3()];

/**
 * A clamp that never sat well, or whose nut was never done up, stands crooked on its pole. Taken off
 * it lies beside it, as far as its cable lets it.
 */
function clampSits(part: Part, state: PartState): void {
  const { home, bolts, seat: { at, turn: to } } = part;
  const loose = bolts.reduce((most, bolt) => Math.max(most, outBy(bolt)), 0);
  const askew = clamp(0.35 * (1 - state.adjust) + 0.75 * loose);
  const side = Math.sign(home.at.x - (home.parent.getObjectByName('slot:battery')?.position.x ?? 0)) || 1;
  if (state.fitted) {
    to.multiply(turn.setFromAxisAngle(way.set(0, 1, 0), side * 13 * DEGREE * askew));
    to.multiply(turn.setFromAxisAngle(way.set(0.5, 0, side).normalize(), -6 * DEGREE * askew));
    at.y += 0.0035 * askew;
    return;
  }
  at.x += side * 0.026;
  at.y += 0.016;
  at.z -= 0.042;
  to.multiply(turn.setFromAxisAngle(way.set(0, 1, 0), side * 34 * DEGREE));
  to.multiply(turn.setFromAxisAngle(way.set(1, 0, 0.3 * side).normalize(), 24 * DEGREE));
}
