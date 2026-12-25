/** How far a basket on an arm is inside the coat of whoever carries it, in Node: their real body in its real pose, cut through at several heights. */
import { Vector3 } from 'three';
import { BASKET } from '../../src/render/people/contents.ts';
import { ARMS, bodyOf, placesOf, poses } from '../till/faces.mjs';

const { w, h, d } = BASKET;
/** Points on the wires: the four sides at some heights, wider at the rim than at the foot. */
const HEIGHTS = [0.02, 0.08, 0.14, h];
const POINTS = [];
for (const y of HEIGHTS) {
  const wide = BASKET.slim + (1 - BASKET.slim) * (y / h);
  const [x, z] = [(w / 2) * wide, (d / 2) * wide];
  for (let k = -5; k <= 5; k++) {
    const part = k / 5;
    POINTS.push([part * x, y, z], [part * x, y, -z], [x, y, part * z], [-x, y, part * z]);
  }
}
const ANGLES = 72;
const ROWS = 28;
const point = new Vector3();

/** Metres that the basket is inside, and the part of its wires that is. An arm does not count: that is where it hangs. */
export function insideOf(id) {
  const one = poses.get(id);
  const body = bodyOf(one.actor.who);
  const places = placesOf(body, one);
  const all = POINTS.map(([x, y, z]) => new Vector3(x, y, z).applyMatrix4(one.actor.hands.basket));
  const [low, high] = [Math.min(...all.map(({ y }) => y)) - 0.01, Math.max(...all.map(({ y }) => y)) + 0.01];
  const step = (high - low) / ROWS;
  const { place: { elements: e } } = one.actor;
  // What is cut at each height, as pieces of lines.
  const cuts = Array.from({ length: ROWS + 1 }, () => []);
  for (let k = 0; k < body.belongs.length; k++) {
    if (body.belongs[k] === ARMS) continue;
    const corners = [0, 1, 2].map((i) => body.triangles[k * 3 + i] * 3);
    const ys = corners.map((corner) => places[corner + 1]);
    const [from, to] = [Math.max(0, Math.ceil((Math.min(...ys) - low) / step)), Math.min(ROWS, Math.floor((Math.max(...ys) - low) / step))];
    for (let row = from; row <= to; row++) {
      const y = low + row * step;
      const ends = [];
      for (let i = 0; i < 3; i++) {
        const [a, b] = [corners[i], corners[(i + 1) % 3]];
        const [ya, yb] = [places[a + 1], places[b + 1]];
        if (ya < y === yb < y) continue;
        const part = (y - ya) / (yb - ya);
        ends.push([places[a] + part * (places[b] - places[a]), places[a + 2] + part * (places[b + 2] - places[a + 2])]);
      }
      if (ends.length === 2) cuts[row].push(ends);
    }
  }
  const outlines = cuts.map((pieces) => {
    if (pieces.length === 0) return null;
    const xs = pieces.flat().map(([x]) => x);
    const zs = pieces.flat().map(([, z]) => z);
    const middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    const far = new Float32Array(ANGLES);
    for (const [a, b] of pieces) {
      for (let i = 0; i <= 6; i++) {
        const [dx, dz] = [a[0] + ((b[0] - a[0]) * i) / 6 - middle[0], a[1] + ((b[1] - a[1]) * i) / 6 - middle[1]];
        const angle = Math.floor(((Math.atan2(dz, dx) / Math.PI + 1) / 2) * ANGLES) % ANGLES;
        far[angle] = Math.max(far[angle], Math.hypot(dx, dz));
      }
    }
    return { middle, far };
  });
  let [deepest, inside, where] = [0, 0, null];
  for (const [k, { x, y, z }] of all.entries()) {
    const outline = outlines[Math.round((y - low) / step)];
    if (!outline) continue;
    const [dx, dz] = [x - outline.middle[0], z - outline.middle[1]];
    const depth = outline.far[Math.floor(((Math.atan2(dz, dx) / Math.PI + 1) / 2) * ANGLES) % ANGLES] - Math.hypot(dx, dz);
    if (depth > 0.004) inside++;
    if (depth > deepest) [deepest, where] = [depth, POINTS[k]];
  }
  const handles = point.set(0, 0.3285, 0).applyMatrix4(one.actor.hands.basket);
  return { deepest, share: inside / all.length, where, heading: Math.atan2(e[8], e[10]), handles: handles.clone() };
}
