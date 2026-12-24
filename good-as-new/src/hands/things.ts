/** The few things of the workplace that no pack brings: the dish, the cloth, flecks of rust. */
import { BufferAttribute, BufferGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Vector2, Vector3 } from 'three';
import { SHINE_NEUTRAL, colourIndex, craftIndex } from '../world/render/vertex.ts';
import type { ColourName, CraftName } from '../world/render/vertex.ts';
import type { SlotName } from '../world/render/palette.ts';
import { DISH } from './dish.ts';
import { clamp } from './ease.ts';

export interface Skin {
  readonly craft: CraftName;
  readonly colour: ColourName | SlotName;
  readonly shine?: number;
  /** Openness, rubbed edge, dirt in hollows, oil: 0 to 1, for a vertex. */
  readonly mask?: (x: number, y: number, z: number) => readonly [number, number, number, number];
  /** Metres of detail for one unit of the shape's own coordinates. */
  readonly grain?: readonly [number, number];
}

/** Gives a plain shape what the set shader wants of every vertex. */
export function dressed(shape: BufferGeometry, { craft, colour, shine = SHINE_NEUTRAL, mask = () => [1, 0, 0.2, 0], grain = [0.1, 0.1] }: Skin): BufferGeometry {
  const [p, n, t] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getAttribute('uv')];
  const count = p.count;
  const [normal, uv, mat, masks] = [new Int8Array(count * 4), new Float32Array(count * 2), new Uint8Array(count * 4), new Uint8Array(count * 4)];
  const kind = [craftIndex(craft), colourIndex(colour), shine, 0];
  for (let i = 0; i < count; i++) {
    normal.set([n.getX(i) * 127, n.getY(i) * 127, n.getZ(i) * 127], i * 4);
    uv.set([t.getX(i) * grain[0], t.getY(i) * grain[1]], i * 2);
    mat.set(kind, i * 4);
    masks.set(mask(p.getX(i), p.getY(i), p.getZ(i)).map((share) => Math.round(share * 255)), i * 4);
  }
  const out = new BufferGeometry();
  out.setAttribute('position', p);
  out.setAttribute('normal', new BufferAttribute(normal, 4, true));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  out.setAttribute('mat', new BufferAttribute(mat, 4));
  out.setAttribute('mask', new BufferAttribute(masks, 4, true));
  out.setIndex(shape.index);
  return out;
}

/** A pressed tin dish, years of bolts in its middle. */
export function dishShape(): BufferGeometry {
  const inside = DISH.slice(0, 5).map(([r, y]) => new Vector2(Math.max(r, 1e-5), y));
  // More rings on the bottom than its shape needs, for the stains on it.
  const [middle, foot] = [inside[0]!, inside[1]!];
  inside.splice(1, 0, ...[0.2, 0.4, 0.6, 0.8].map((t) => middle.clone().lerp(foot, t)));
  const outside = [new Vector2(0.0758, 0.0202), new Vector2(0.0738, 0.0194), new Vector2(0.0672, 0.0026), new Vector2(0.06, -0.0012), new Vector2(1e-5, -0.0012)];
  const points: Vector2[] = [];
  // Rounded a little at every corner, or the light would fold it like paper.
  const line = [...inside, ...outside];
  line.forEach((at, i) => {
    const [before, after] = [line[i - 1], line[i + 1]];
    if (before === undefined || after === undefined) return void points.push(at);
    const near = (to: Vector2) => at.clone().lerp(to, Math.min(0.4, 0.0014 / at.distanceTo(to)));
    points.push(near(before), at.clone().lerp(near(before).lerp(near(after), 0.5), 0.5), near(after));
  });
  const shape = new LatheGeometry(points.reverse(), 56);
  const p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // It has been dropped once or twice.
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x);
    const dent = Math.max(0, y / 0.02) * (0.0011 * Math.sin(a * 2 + 0.6) + 0.0006 * Math.sin(a * 5 + 2));
    const out = Math.hypot(x, z) || 1;
    p.setXYZ(i, x * (1 + dent / out), y + dent * 0.5, z * (1 + dent / out));
  }
  shape.computeVertexNormals();
  const done = dressed(shape, {
    craft: 'sheet', colour: 'zinc', shine: 150, grain: [0.45, 0.12],
    mask: (x, y, z) => {
      const out = Math.hypot(x, z);
      const inHere = y > -0.001 && out < 0.07;
      // Where a wet can once stood, and what has run together at the lower side.
      const ring = Math.max(0, 1 - Math.abs(Math.hypot(x + 0.022, z - 0.012) - 0.024) / 0.009);
      const pool = Math.max(0, 1 - Math.hypot(x - 0.024, z + 0.02) / 0.034);
      return [inHere ? 0.72 + 0.28 * Math.min(1, y / 0.02) : 0.9, y > 0.019 ? 0.6 : 0, out > 0.05 && y < 0.006 ? 0.65 : 0.22 + 0.45 * ring, inHere ? 0.7 * pool : 0];
    },
  });
  // The bottom was cut from one sheet, so its grain runs straight across.
  const [n, uv] = [done.getAttribute('normal'), done.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) if (Math.abs(n.getY(i)) > 0.8 && Math.hypot(p.getX(i), p.getZ(i)) < 0.068) uv.setXY(i, p.getX(i), p.getZ(i));
  return done;
}

/** Metres from one thread of a cloth to where the next patch of its picture begins, as shares of what a floor cloth would have: this one is a fine old kitchen towel. */
const FINE = 3.2;
/** Where its stripes begin and end, as shares of half its width. */
const STRIPES = [[0.6, 0.63], [0.675, 0.775]] as const;
const HEM = { wide: 0.0032, high: 0.0017, round: 6 } as const;

/** What a towel was before it came into the shop. */
export interface Towel {
  readonly cloth: ColourName;
  readonly stripes: ColourName;
}
export const TOWEL: Towel = { cloth: 'rag_grey', stripes: 'rag_red' };

/**
 * An old towel spread over the edge of the car. `ground` says how high what lies under it is; from one high place to the
 * next it is taut. Its threads follow it over every fold, a stripe ends where a thread does, and all round it has a hem.
 */
export function clothShape(wide: number, deep: number, ground: (x: number, z: number) => number, { cloth, stripes }: Towel = TOWEL): BufferGeometry {
  const ends = STRIPES.flat();
  /** Across, with a line of points at both sides of every stripe. */
  const across = [...new Set([...Array.from({ length: 33 }, (_, i) => i / 32).filter((t) => ends.every((end) => Math.abs(end - t) > 0.012)), ...ends])].sort((a, b) => a - b);
  const us = [...across.slice(1).map((t) => -t).reverse(), ...across];
  const vs = Array.from({ length: 35 }, (_, j) => j / 17 - 1);
  const [columns, rows] = [us.length, vs.length];
  const at = (i: number, j: number) => j * columns + i;
  // Nothing about it is straight any more, and its corners least of all.
  const flat = vs.flatMap((v) => us.map((u) => {
    const corner = 1 - 0.055 * Math.abs(u * v) ** 5;
    return [
      (u * corner * wide) / 2 + 0.004 * Math.sin(v * 2.3 + 1) + 0.0016 * Math.sin(v * 6 + u * 2),
      (v * corner * deep) / 2 + 0.0035 * Math.sin(u * 2.8 + 2) + 0.0014 * Math.sin(u * 8),
    ] as const;
  }));
  const under = flat.map(([x, z]) => ground(x, z) + 0.0031);
  let [high, next] = [Float64Array.from(under), new Float64Array(under.length)];
  for (let n = 0; n < 90; n++) {
    for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < columns; i++, k++) {
      let [sum, beside] = [0, 0];
      if (i > 0) { sum += high[k - 1]!; beside++; }
      if (i < columns - 1) { sum += high[k + 1]!; beside++; }
      if (j > 0) { sum += high[k - columns]!; beside++; }
      if (j < rows - 1) { sum += high[k + columns]!; beside++; }
      next[k] = Math.max(under[k]!, sum / beside - 0.00002);
    }
    [high, next] = [next, high];
  }
  const points = flat.map(([x, z], k) => {
    const [u, v] = [us[k % columns]!, vs[Math.floor(k / columns)]!];
    const rim = Math.min(1 - Math.abs(u), (1 - Math.abs(v)) * 0.5);
    const ridge = (t: number) => Math.max(0, Math.sin(t)) ** 3;
    const fold = 0.0042 * ridge(u * 5.1 + v * 1.9 + 0.6 * Math.sin(v * 2) + 0.7) + 0.0034 * ridge(v * 3.4 - u * 2.6 + 2.2) * Math.min(1, rim * 7);
    const curl = 0.0035 * Math.max(0, 1 - rim * 9) ** 2 * (0.5 + 0.5 * Math.sin(u * 6 + v * 4));
    return new Vector3(x, high[k]! + fold + curl, z);
  });
  /** Metres of thread from the middle, one way and the other. */
  const threads = points.map((_, k) => {
    const [i, j] = [k % columns, Math.floor(k / columns)];
    const [ci, cj] = [(columns - 1) / 2, (rows - 1) / 2];
    let [a, b] = [0, 0];
    for (let n = Math.min(i, ci); n < Math.max(i, ci); n++) a += points[at(n, j)]!.distanceTo(points[at(n + 1, j)]!);
    for (let n = Math.min(j, cj); n < Math.max(j, cj); n++) b += points[at(i, n)]!.distanceTo(points[at(i, n + 1)]!);
    return [Math.sign(i - ci) * a, Math.sign(j - cj) * b] as const;
  });
  const normals = points.map((_, k) => {
    const [i, j] = [k % columns, Math.floor(k / columns)];
    const slope = points[at(Math.min(columns - 1, i + 1), j)]!.clone().sub(points[at(Math.max(0, i - 1), j)]!);
    return points[at(i, Math.min(rows - 1, j + 1))]!.clone().sub(points[at(i, Math.max(0, j - 1))]!).cross(slope).normalize();
  });

  const [position, normal, uv, index, red, open]: [number[], number[], number[], number[], boolean[], number[]] = [[], [], [], [], [], []];
  const put = (p: Vector3, n: Vector3, a: number, b: number, isRed: boolean, light: number): number => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    uv.push(a * FINE, b * FINE);
    red.push(isRed);
    open.push(light);
    return red.length - 1;
  };
  const striped = (u: number) => STRIPES.some(([from, to]) => Math.abs(u) > from && Math.abs(u) < to);
  const light = points.map(({ y }, k) => {
    const [i, j] = [k % columns, Math.floor(k / columns)];
    // Darker where its neighbours stand higher.
    let sum = 0;
    for (const [a, b] of [[-3, 0], [3, 0], [0, -2], [0, 2]]) sum += points[at(clamp(i + a!, 0, columns - 1), clamp(j + b!, 0, rows - 1))]!.y - y;
    return clamp(0.97 - sum * 32, 0.55, 1);
  });
  for (let i = 0; i + 1 < columns; i++) {
    const isRed = striped((us[i]! + us[i + 1]!) / 2);
    // Of its own, so that no colour runs into the next.
    const own = vs.map((_, j) => [0, 1].map((d) => {
      const k = at(i + d, j);
      return put(points[k]!, normals[k]!, ...threads[k]!, isRed, light[k]!);
    }));
    for (let j = 0; j + 1 < rows; j++) {
      const [[a, b], [c, d]] = [own[j]! as [number, number], own[j + 1]! as [number, number]];
      index.push(a, c, b, b, c, d);
    }
  }

  // The hem: the edge turned in twice and sewn, thicker than the rest.
  const rim = [
    ...us.slice(0, -1).map((_, i) => at(i, 0)), ...vs.slice(0, -1).map((_, j) => at(columns - 1, j)),
    ...us.slice(0, -1).map((_, i) => at(columns - 1 - i, rows - 1)), ...vs.slice(0, -1).map((_, j) => at(0, rows - 1 - j)),
  ];
  let run = 0;
  const loops: number[][] = [];
  for (let n = 0; n <= rim.length; n++) {
    const k = rim[n % rim.length]!;
    const [before, after] = [points[rim[(n + rim.length - 1) % rim.length]!]!, points[rim[(n + 1) % rim.length]!]!];
    const here = points[k]!;
    if (n > 0) run += here.distanceTo(points[rim[n - 1]!]!);
    const way = after.clone().sub(before).normalize();
    const up = normals[k]!.clone().addScaledVector(way, -normals[k]!.dot(way)).normalize();
    const side = way.clone().cross(up);
    const isRed = striped(us[k % columns]!);
    loops.push(Array.from({ length: HEM.round + 1 }, (_, r) => {
      const t = (r / HEM.round) * Math.PI * 2;
      const [a, b] = [Math.cos(t), Math.sin(t)];
      const p = here.clone().addScaledVector(side, a * HEM.wide).addScaledVector(up, b * HEM.high);
      return put(p, side.clone().multiplyScalar(a / HEM.wide).addScaledVector(up, b / HEM.high).normalize(), run, (r / HEM.round) * 0.013, isRed, b < -0.3 ? 0.5 : 1);
    }));
  }
  for (let n = 0; n < rim.length; n++) for (let r = 0; r < HEM.round; r++) {
    const [a, b, c, d] = [loops[n]![r]!, loops[n]![r + 1]!, loops[n + 1]![r]!, loops[n + 1]![r + 1]!];
    index.push(a, c, b, b, c, d);
  }

  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  shape.setIndex(index);
  let n = 0;
  const out = dressed(shape, {
    craft: 'weave', colour: cloth, grain: [1, 1],
    // Grey from many hands, and black where the last ones were wiped.
    mask: (x, _, z) => [open[n++]!, 0, 0.22 + 0.2 * Math.sin(x * 41 + z * 27) ** 2, Math.max(0, 0.7 - Math.hypot(x + wide * 0.12, (z - 0.02) * 1.4) * 15)],
  });
  const mat = out.getAttribute('mat') as BufferAttribute;
  for (let i = 0; i < mat.count; i++) if (red[i]) mat.setY(i, colourIndex(stripes));
  return out;
}

export function fleckShape(): BufferGeometry {
  const shape = dressed(new IcosahedronGeometry(1, 0), { craft: 'rust', colour: 'extra', grain: [0.01, 0.01] });
  // Dark where it was the skin of the iron, and light where it has broken.
  const mat = shape.getAttribute('mat') as BufferAttribute;
  for (let i = 0; i < mat.count; i++) if (Math.floor(i / 3) % 3 === 0) mat.setY(i, colourIndex('trim'));
  return shape;
}

/**
 * What a thread leaves behind when it goes: a curl of bare metal that has come up beside the head.
 * It winds out along its own +y and gets wider as it goes.
 */
export function curlShape(): BufferGeometry {
  const steps = 96;
  const [turns, long, wide, thick] = [3.2, 0.02, 0.0031, 0.0005];
  const [p, n, uv, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  const middle = (t: number) => {
    const [angle, r] = [t * turns * Math.PI * 2, 0.0018 + 0.0036 * t];
    return new Vector3(Math.cos(angle) * r + 0.004 * t * t, long * t ** 0.8, Math.sin(angle) * r);
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const at = middle(t);
    const along = middle(Math.min(1, t + 0.004)).sub(middle(Math.max(0, t - 0.004))).normalize();
    const out = new Vector3(at.x, 0, at.z).addScaledVector(along, -along.dot(new Vector3(at.x, 0, at.z))).normalize();
    const across = along.clone().cross(out);
    // It ends in a point, and begins in one.
    const w = wide * Math.min(1, t * 9, (1 - t) * 7 + 0.08);
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => at.clone().addScaledVector(across, (a! * w) / 2).addScaledVector(out, (b! * thick) / 2));
    const sides = [across, out.clone().negate(), across.clone().negate(), out];
    sides.forEach((side, k) => {
      for (const corner of [corners[k]!, corners[(k + 1) % 4]!]) {
        p.push(...corner.toArray());
        n.push(...side.toArray());
        uv.push(t, k / 4);
      }
      if (i === steps) return;
      const [a, b] = [i * 8 + k * 2, (i + 1) * 8 + k * 2];
      index.push(a, b, a + 1, a + 1, b, b + 1);
    });
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  shape.setIndex(index);
  // Bare inside and out, nobody has touched it yet.
  return dressed(shape, { craft: 'steel', colour: 'steel', grain: [0.05, 0.01], mask: () => [1, 0.9, 0, 0] });
}

/** The threaded end left standing in the engine when a nut has come off. */
export function studShape(r: number, long: number): BufferGeometry {
  const shape = new CylinderGeometry(r * 0.96, r, long, 14, Math.ceil(long / 0.0012));
  const p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const out = Math.hypot(x, z);
    if (out < r * 0.5) continue;
    const k = 1 + 0.07 * (Math.round((y / long) * Math.ceil(long / 0.0012)) % 2 === 0 ? 1 : -1);
    p.setXYZ(i, x * k, y, z * k);
  }
  shape.computeVertexNormals();
  return dressed(shape, { craft: 'steel', colour: 'steel', grain: [0.03, 0.02], mask: () => [0.7, 0, 0.6, 0.3] });
}
