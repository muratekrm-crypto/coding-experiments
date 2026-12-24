/** What is to be given lies on the open hand: no skin comes through it, no note prints through the next one, and coins lie on top. */
import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { describeOnce } from '../lib/once.mjs';
import { NEEDS, openTill, pack, PRACTISED, SEVEN } from './shop.mjs';

/** Half the size of each: across, and along the fingers. */
const NOTES = { 500: [0.031, 0.059], 1000: [0.033, 0.062], 2000: [0.035, 0.065], 5000: [0.037, 0.068] };
const [ROW, COIN] = [[0.029, 0.0028], 0.013];
/** As high as print, and as the ends of a note that has been folded once, for each metre from its crease. */
const [PRINTED, FOLDED] = [0.0019, 0.045];

/** The skin of the left arm in the last picture, as triangles in the room. */
function skinOf({ joints: turns, depth, seen }) {
  const { meta, blocks: { position, joints, weights, index } } = pack('hands');
  const [first, count] = meta.arms.left.i;
  const points = new Map();
  const pointOf = (i) => {
    if (points.has(i)) return points.get(i);
    const [x, y, z] = [-position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
    const sum = [0, 0, 0, 0];
    for (let k = i * 4; k < i * 4 + 4; k++) {
      const m = (joints[k] * 12) % turns.length;
      sum[3] += weights[k];
      for (let row = 0; row < 3; row++) sum[row] += weights[k] * (turns[m + row * 4] * x + turns[m + row * 4 + 1] * y + turns[m + row * 4 + 2] * z + turns[m + row * 4 + 3]);
    }
    const point = new Vector3(-sum[0], sum[1], sum[2]).multiplyScalar(depth / sum[3]).applyMatrix4(seen);
    points.set(i, point);
    return point;
  };
  return Array.from({ length: count / 3 }, (_, t) => [0, 1, 2].map((k) => pointOf(index[first + t * 3 + k])));
}

/** Millimetres of skin that come through something flat; `isInside` is asked with a place on it. */
function cutBy(skin, place, isInside) {
  const back = place.clone().invert();
  const at = new Vector3().setFromMatrixPosition(place);
  let long = 0;
  for (const points of skin) {
    if (points[0].distanceTo(at) > 0.15) continue;
    const three = points.map((point) => point.clone().applyMatrix4(back));
    const [from, to] = three.flatMap((a, i) => {
      const b = three[(i + 1) % 3];
      return a.y * b.y < 0 ? [a.clone().lerp(b, a.y / (a.y - b.y))] : [];
    });
    if (to && isInside(from.clone().lerp(to, 0.5))) long += from.distanceTo(to) * 1000;
  }
  return long;
}

const placeOf = ({ at, turn }) => new Matrix4().compose(at, turn, new Vector3(1, 1, 1));
const within = ([w, d]) => ({ x, z }) => Math.abs(x) < w && Math.abs(z) < d;

describeOnce('in the open hand', NEEDS, () => {
  it.each([
    ['the receipt alone', []],
    ['coins', [200, 100, 50, 20, 20, 10, 5]],
    ['notes, and coins on them', [2000, 1000, 100, 20]],
    ['a note that comes last', [50, 20, 500]],
  ])('lies %s', async (_, pieces) => {
    const shop = await openTill();
    shop.visitor(SEVEN, { way: 'round' });
    shop.sweep();
    shop.until('the money', () => shop.stage() === 'cash');
    shop.run(1.2);
    shop.count(PRACTISED.coin, pieces);
    shop.run(1);
    const skin = skinOf(shop.arms.left);
    const palm = shop.hands.placeOf('left', 'palm', new Matrix4());
    const middle = new Vector3().setFromMatrixPosition(palm);
    const lying = [...shop.things].filter(({ at }) => at.distanceTo(middle) < 0.12);
    const slip = lying.filter(({ name }) => name === 'receipt_line');
    const notes = lying.flatMap((one) => (one.name.startsWith('note_') ? [{ place: placeOf(one), size: NOTES[one.name.slice(5)] }] : []));
    const coins = lying.filter(({ name }) => name.startsWith('coin_'));
    expect(slip.length).toBeGreaterThan(8);
    expect([notes.length, coins.length]).toEqual([pieces.filter((piece) => piece >= 500).length, pieces.filter((piece) => piece < 500).length]);

    // A line of the receipt stands upright in its own space.
    const flat = new Matrix4().makeRotationX(Math.PI / 2);
    expect(slip.reduce((sum, one) => sum + cutBy(skin, placeOf(one).multiply(flat), within(ROW)), 0)).toBeLessThan(1);
    for (const { place, size } of notes) expect(cutBy(skin, place, within(size))).toBeLessThan(1);
    for (const one of coins) expect(cutBy(skin, placeOf(one), ({ x, z }) => Math.hypot(x, z) < COIN)).toBeLessThan(1);

    // The paper of every note is over the print of the one before it and over the receipt, and every coin over both.
    const spot = new Vector3();
    const overNote = ({ place, size }, point) => {
      spot.copy(point).applyMatrix4(place.clone().invert());
      return within(size)(spot) ? spot.y - Math.abs(spot.z) * FOLDED : null;
    };
    for (const [i, note] of notes.entries()) {
      for (let x = -0.9; x <= 0.9; x += 0.3) for (let z = -0.9; z <= 0.9; z += 0.3) {
        const point = new Vector3(x * note.size[0], 0.0005 + Math.abs(z) * note.size[1] * FOLDED, z * note.size[1]).applyMatrix4(note.place);
        for (const lower of notes.slice(0, i)) expect(overNote(lower, point) ?? 1).toBeGreaterThan(PRINTED);
      }
      for (const { at } of slip) expect(overNote(note, at) ?? -1).toBeLessThan(0);
    }
    for (const { at } of coins) for (const note of notes) expect(overNote(note, at) ?? 1).toBeGreaterThan(0);
  });
});
