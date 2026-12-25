/**
 * What one sees of somebody from the other side of the counter, in Node and without a graphics card: their real body in its
 * real pose, drawn into a small picture by depth alone. How much of the face an arm covers, how far it looks down, whether
 * all of it is in the picture. `faces.test.mjs` holds the limits; `sketch()` draws what was measured, to be looked at.
 */
import { deflateSync } from 'node:zlib';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { packages, palette, products } from '../../src/data/index.ts';
import { Actor } from '../../src/render/people/actor.ts';
import { loosenBelongings } from '../../src/render/people/belongings.ts';
import { pack } from './shop.mjs';

/** Rest pose: what is called the face, from the chin to the brows, in metres. */
const FACE = { from: 1.405, to: 1.615, wide: 0.1, ahead: 0.045 };
const ARM = /^(upperarm|lowerarm|hand|fingers_\d+|thumb|elbow)_/;
const HEAD = /^(neck|head|jaw|lid_[lr]|brow_[lr])$/;
/** What a triangle belongs to. */
export const [REST, ARMS, OTHERS, SKIN] = [0, 1, 2, 3];

/** What was drawn last, by the number of the body. */
export const poses = new Map();
const { pose } = Actor.prototype;
Actor.prototype.pose = function (target, at) {
  pose.call(this, target, at);
  poses.set(this.id, { actor: this, matrices: target, at });
};

const people = pack('people');
loosenBelongings(people);
const bodies = new Map();
/** Everything somebody wears, as one list of corners and triangles. */
export function bodyOf(who) {
  const known = bodies.get(who);
  if (known) return known;
  const { blocks: { position, joints, weights, index }, meta } = people;
  const names = meta.rig.joints;
  const [corners, triangles, belongs, inks] = [[], [], [], []];
  for (const { part, shape, inks: colours } of meta.people[who].parts) {
    const { v: [first, count], i: [start, long] } = meta.meshes[shape].lods[0];
    const base = corners.length - first;
    for (let k = first; k < first + count; k++) corners.push(k);
    for (let k = start; k < start + long; k += 3) {
      const three = [0, 1, 2].map((i) => index[k + i] + first);
      const joint = names[joints[three[0] * 4]] ?? 'eye';
      const middle = [0, 1, 2].map((axis) => three.reduce((sum, corner) => sum + position[corner * 3 + axis] / 3, 0));
      const isFace = (part === 'head' || part === 'mouth') && (HEAD.test(joint) || joint === 'eye') && middle[1] > FACE.from && middle[1] < FACE.to && Math.abs(middle[0]) < FACE.wide && middle[2] > FACE.ahead;
      triangles.push(...three.map((corner) => corner + base));
      belongs.push(isFace ? SKIN : HEAD.test(joint) || joint === 'eye' ? OTHERS : ARM.test(joint) ? ARMS : REST);
      inks.push(colours[0] ?? 'sand');
    }
  }
  const made = {
    count: corners.length, triangles, belongs, inks,
    at: Float32Array.from(corners.flatMap((k) => [...position.subarray(k * 3, k * 3 + 3)])),
    joints: Uint8Array.from(corners.flatMap((k) => [...joints.subarray(k * 4, k * 4 + 4)])),
    weights: Float32Array.from(corners.flatMap((k) => [...weights.subarray(k * 4, k * 4 + 4)].map((share) => share / 255))),
    rows: names.length, head: names.indexOf('head'),
  };
  bodies.set(who, made);
  return made;
}

/** Where all corners of a body are in the room now. */
export function placesOf(body, { actor: { place: { elements: e } }, matrices, at: from }) {
  const { count, at, joints, weights } = body;
  const places = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const [x, y, z] = [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]];
    let [px, py, pz] = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const share = weights[k * 4 + i];
      if (share === 0) continue;
      const m = from + joints[k * 4 + i] * 12;
      px += share * (matrices[m] * x + matrices[m + 1] * y + matrices[m + 2] * z + matrices[m + 3]);
      py += share * (matrices[m + 4] * x + matrices[m + 5] * y + matrices[m + 6] * z + matrices[m + 7]);
      pz += share * (matrices[m + 8] * x + matrices[m + 9] * y + matrices[m + 10] * z + matrices[m + 11]);
    }
    places[k * 3] = e[0] * px + e[4] * py + e[8] * pz + e[12];
    places[k * 3 + 1] = e[1] * px + e[5] * py + e[9] * pz + e[13];
    places[k * 3 + 2] = e[2] * px + e[6] * py + e[10] * pz + e[14];
  }
  return places;
}

/** A picture of nothing but depth, and of what is nearest at each of its points. */
export function createPicture(camera, width, height) {
  const { elements: m } = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const depth = new Float32Array(width * height).fill(-1);
  const what = new Uint32Array(width * height);
  let seen = new Float32Array(0);
  return {
    width, height, what, depth,
    /** Those triangles of which `of` says a number above 0, which is then to be found in `what`. */
    draw(places, triangles, of) {
      const count = places.length / 3;
      seen = new Float32Array(count * 3);
      for (let k = 0; k < count; k++) {
        const [x, y, z] = [places[k * 3], places[k * 3 + 1], places[k * 3 + 2]];
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        seen[k * 3] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * 0.5 * width;
        seen[k * 3 + 1] = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * height;
        seen[k * 3 + 2] = w > 0.03 ? 1 / w : -1;
      }
      for (let k = 0; k < triangles.length; k += 3) {
        const number = of(k / 3);
        if (!(number > 0)) continue;
        const [a, b, c] = [triangles[k] * 3, triangles[k + 1] * 3, triangles[k + 2] * 3];
        const [az, bz, cz] = [seen[a + 2], seen[b + 2], seen[c + 2]];
        if (az < 0 || bz < 0 || cz < 0) continue;
        const [ax, ay, bx, by, cx, cy] = [seen[a], seen[a + 1], seen[b], seen[b + 1], seen[c], seen[c + 1]];
        const whole = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(whole) < 1e-9) continue;
        const [x0, x1] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))];
        const [y0, y1] = [Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - 0.5))];
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const [px, py] = [x + 0.5, y + 0.5];
            const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / whole;
            const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / whole;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const near = u * az + v * bz + (1 - u - v) * cz;
            if (near <= depth[y * width + x]) continue;
            depth[y * width + x] = near;
            what[y * width + x] = number;
          }
        }
      }
    },
  };
}

const SIZE = 96;
/** Metres around the middle of a head that are looked at. */
const AROUND = 0.3;
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const close = new PerspectiveCamera(20, 1, 0.05, 20);

/**
 * How the face of a customer looks from an eye. Radians and shares:
 * `down`     how far it looks below that eye; `horizon` the same against the horizon
 * `aside`    how far it looks past it
 * `covered`  the part of it, chin to brows, that is behind an arm
 * `ears`     how much arm stands beside and behind the head above the chin, against the size of the face
 * `inside`   how far the whole of it is from the nearest edge of the picture, as a part of its height; below 0 it is cut off
 */
export function faceOf(id, eye) {
  const one = poses.get(id);
  if (!one) return null;
  const body = bodyOf(one.actor.who);
  const places = placesOf(body, one);
  const m = one.at + body.head * 12;
  const head = v1.set(one.matrices[m + 1] * 1.52 + one.matrices[m + 3], one.matrices[m + 5] * 1.52 + one.matrices[m + 7], one.matrices[m + 9] * 1.52 + one.matrices[m + 11]).applyMatrix4(one.actor.place);
  const ahead = v2.set(one.matrices[m + 2], one.matrices[m + 6], one.matrices[m + 10]).transformDirection(one.actor.place);
  const to = v3.copy(eye.position).sub(head);
  const [up, looks] = [Math.atan2(to.y, Math.hypot(to.x, to.z)), Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z))];
  const aside = Math.atan2(ahead.x, ahead.z) - Math.atan2(to.x, to.z);

  close.position.copy(eye.position);
  close.lookAt(head);
  close.fov = (2 * Math.atan(AROUND / to.length()) * 180) / Math.PI;
  close.updateProjectionMatrix();
  close.updateMatrixWorld();
  const picture = createPicture(close, SIZE, SIZE);
  const faceSeen = () => picture.what.reduce((sum, kind) => sum + Number(kind === SKIN), 0);
  picture.draw(places, body.triangles, (k) => (body.belongs[k] >= OTHERS ? body.belongs[k] : 0));
  const whole = faceSeen();
  let chin = 0;
  picture.what.forEach((kind, k) => {
    if (kind === SKIN) chin = Math.max(chin, Math.floor(k / SIZE));
  });
  picture.draw(places, body.triangles, (k) => (body.belongs[k] === ARMS ? ARMS : 0));
  const left = faceSeen();
  let ears = 0;
  picture.what.forEach((kind, k) => {
    if (kind === ARMS && Math.floor(k / SIZE) < chin) ears++;
  });

  let inside = 1;
  body.belongs.forEach((kind, k) => {
    if (kind !== SKIN) return;
    const corner = body.triangles[k * 3] * 3;
    const { x, y } = v2.set(places[corner], places[corner + 1], places[corner + 2]).project(eye);
    inside = Math.min(inside, (1 - Math.abs(y)) / 2, ((1 - Math.abs(x)) / 2) * eye.aspect);
  });
  return { down: up - looks, horizon: -looks, aside: Math.atan2(Math.sin(aside), Math.cos(aside)), covered: whole > 0 ? 1 - left / whole : 1, ears: ears / Math.max(1, whole), inside, whole, at: head.clone() };
}

/* ------------------------------------------------------------------ to be looked at */

const LIGHT = new Vector3(0.45, 0.8, -0.55).normalize();
const inkOf = (name) => {
  const hex = palette[name] ?? '#C9AE86';
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
};
const meshes = new Map();
export function meshOf(name) {
  if (meshes.has(name)) return meshes.get(name);
  const found = ['furniture', 'till', 'carried'].map((one) => pack(one)).find(({ meta }) => meta.meshes[name]);
  const mesh = found?.meta.meshes[name];
  const take = ({ lods, pivot = [0, 0, 0] }) => {
    const { v: [first, count], i: [start, long] } = lods[0];
    return { at: found.blocks.position.subarray(first * 3, (first + count) * 3), triangles: found.blocks.index.subarray(start, start + long), pivot };
  };
  const parts = mesh ? [take(mesh), ...Object.values(mesh.moving ?? {}).map(take)] : [];
  meshes.set(name, parts);
  return parts;
}

/** Everybody and everything at the counter, as the player sees it, without paint and light: rows of red, green and blue. */
export function sketch(shop, width, height, from = shop.eye) {
  const picture = createPicture(from, width, height);
  const paints = [null];
  const add = (places, triangles, inkFor) => {
    const base = paints.length;
    const corner = (k, target) => target.set(places[k * 3], places[k * 3 + 1], places[k * 3 + 2]);
    for (let k = 0; k < triangles.length; k += 3) {
      const [a, b, c] = [corner(triangles[k], new Vector3()), corner(triangles[k + 1], v1), corner(triangles[k + 2], v2)];
      b.sub(a);
      c.sub(a);
      const light = 0.62 + 0.38 * b.cross(c).normalize().dot(LIGHT);
      paints.push(inkFor(k / 3).map((value) => value * light));
    }
    picture.draw(places, triangles, (k) => base + k);
  };
  const solid = (name, matrix, ink) => {
    for (const { at, triangles, pivot } of meshOf(name)) {
      const places = new Float32Array(at.length);
      for (let k = 0; k < at.length; k += 3) v3.set(at[k] + pivot[0], at[k + 1] + pivot[1], at[k + 2] + pivot[2]).applyMatrix4(matrix).toArray(places, k);
      add(places, triangles, () => ink);
    }
  };
  const { counter } = shop;
  solid('dots_counter', new Matrix4().setPosition(counter.x, 0, counter.z), [205, 190, 165]);
  for (const { name, solid: { matrix }, isShown } of shop.things) if (isShown) solid(name, matrix, name.startsWith('shopping') ? inkOf('sand') : name === 'basket' ? inkOf('tomato') : inkOf('steel'));
  for (const { product, at, turn, size } of shop.units) {
    if (size !== 1 || Number.isNaN(at.x)) continue;
    const { w, h, d } = packages.get(products.get(product).package);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => v3.set(((k & 1) - 0.5) * w, ((k >> 1) & 1) * h, ((k >> 2) - 0.5) * d).applyQuaternion(turn).add(at).toArray());
    add(corners, [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3], () => inkOf('mustard'));
  }
  const ids = new Set(Object.keys(shop.state.bodies).map(Number));
  for (const [id, one] of poses) {
    if (!ids.has(id)) continue;
    const body = bodyOf(one.actor.who);
    add(placesOf(body, one), body.triangles, (k) => inkOf(body.inks[k]));
    const { hands, hasBasketOn, hasBagOn } = one.actor;
    if (hasBasketOn || hasBagOn) solid(hasBasketOn ? 'basket' : hands.load.shape, hands.basket, hasBasketOn ? inkOf('tomato') : inkOf('sand'));
  }
  const rows = Buffer.alloc(width * height * 3);
  picture.what.forEach((number, k) => rows.set(number > 0 ? paints[number].map((value) => Math.max(0, Math.min(255, value))) : [236, 226, 205], k * 3));
  return rows;
}

/** Sketches side by side, as the bytes of a PNG. */
export function joinSketches(pictures, width, height, columns) {
  const [wide, high] = [width * columns, height * Math.ceil(pictures.length / columns)];
  const rows = Buffer.alloc((wide * 3 + 1) * high, 255);
  for (let y = 0; y < high; y++) rows[y * (wide * 3 + 1)] = 0;
  for (const [k, picture] of pictures.entries()) {
    const [left, top] = [(k % columns) * width, Math.floor(k / columns) * height];
    for (let y = 0; y < height - 1; y++) picture.copy(rows, (top + y) * (wide * 3 + 1) + 1 + left * 3, y * width * 3, (y + 1) * width * 3 - 3);
  }
  const chunk = (name, data) => {
    const all = Buffer.concat([Buffer.from(name), data]);
    const [long, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    long.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc(all));
    return Buffer.concat([long, all, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(wide, 0);
  head.writeUInt32BE(high, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

function crc(bytes) {
  let sum = ~0;
  for (const byte of bytes) {
    sum ^= byte;
    for (let k = 0; k < 8; k++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return ~sum >>> 0;
}
