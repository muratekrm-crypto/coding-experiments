/** The few things of the workplace that no pack brings: the dish, the cloth, flecks of rust. */
import { BufferAttribute, BufferGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Vector2 } from 'three';
import { SHINE_NEUTRAL, colourIndex, craftIndex } from '../world/render/vertex.ts';
import type { ColourName, CraftName } from '../world/render/vertex.ts';
import type { SlotName } from '../world/render/palette.ts';
import { DISH } from './dish.ts';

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

/** An old towel spread over the edge of the car. `ground` says how high what lies under it is. */
export function clothShape(wide: number, deep: number, ground: (x: number, z: number) => number): BufferGeometry {
  const [columns, rows] = [44, 30];
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let side = 0; side < 2; side++) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [u, v] = [i / columns, j / rows];
        const [x0, z0] = [(u - 0.5) * wide, (v - 0.5) * deep];
        const x = x0 + 0.006 * Math.sin(v * 5 + 1) + 0.004 * Math.sin(v * 11 + u * 4);
        const z = z0 + 0.005 * Math.sin(u * 6 + 2) + 0.003 * Math.sin(u * 15);
        const edge = Math.min(u, 1 - u, v * 0.7, (1 - v) * 0.7);
        const fold = 0.0035 * Math.max(0, Math.sin(u * 9 + v * 3.5 + Math.sin(v * 4))) ** 2 + 0.0045 * Math.max(0, Math.sin(v * 7 - u * 4 + 1.3)) ** 3 * Math.min(1, edge * 8);
        const curl = 0.004 * Math.max(0, 1 - edge * 14) * (0.5 + 0.5 * Math.sin(u * 13 + v * 9));
        position.push(x, ground(x, z) + (side === 0 ? 0.0034 : 0.0008) + fold + curl, z);
        uv.push(u * wide, v * deep);
      }
    }
  }
  const at = (side: number, i: number, j: number) => side * (rows + 1) * (columns + 1) + j * (columns + 1) + i;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      index.push(at(0, i, j), at(0, i, j + 1), at(0, i + 1, j), at(0, i + 1, j), at(0, i, j + 1), at(0, i + 1, j + 1));
      index.push(at(1, i, j), at(1, i + 1, j), at(1, i, j + 1), at(1, i + 1, j), at(1, i + 1, j + 1), at(1, i, j + 1));
    }
  }
  const rim = [...Array.from({ length: columns }, (_, i) => [i, 0]), ...Array.from({ length: rows }, (_, j) => [columns, j]),
    ...Array.from({ length: columns }, (_, i) => [columns - i, rows]), ...Array.from({ length: rows }, (_, j) => [0, rows - j])];
  rim.forEach(([i, j], k) => {
    const [i2, j2] = rim[(k + 1) % rim.length]!;
    index.push(at(0, i!, j!), at(0, i2!, j2!), at(1, i!, j!), at(1, i!, j!), at(0, i2!, j2!), at(1, i2!, j2!));
  });
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  const stripes = (x: number) => Math.abs(Math.abs(x) - wide * 0.36) < 0.009 || Math.abs(Math.abs(x) - wide * 0.31) < 0.003;
  const out = dressed(shape, {
    craft: 'weave', colour: 'rag_grey', grain: [1, 1],
    mask: (x, _, z) => [0.95, 0, 0.35 + 0.3 * Math.sin(x * 60 + z * 35) ** 2, Math.max(0, 0.75 - Math.hypot(x + wide * 0.12, (z - 0.02) * 1.4) * 14)],
  });
  const mat = out.getAttribute('mat') as BufferAttribute;
  for (let i = 0; i < mat.count; i++) if (stripes(position[i * 3]!)) mat.setY(i, colourIndex('rag_red'));
  return out;
}

export function fleckShape(): BufferGeometry {
  return dressed(new IcosahedronGeometry(1, 0), { craft: 'rust', colour: 'rust_light', grain: [0.01, 0.01] });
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
