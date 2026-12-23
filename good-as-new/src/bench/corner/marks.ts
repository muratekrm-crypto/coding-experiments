/** Stains, tracks and scribbles on floor and walls, cut from `marks.webp`. They follow what they lie on. */
import { BufferAttribute, BufferGeometry, Mesh, Raycaster, Vector3 } from 'three';
import type { Book } from '../../world/render/book.ts';
import { mergeStill } from '../../world/render/merge.ts';
import type { PackPart, Seams } from '../../world/render/model.ts';
import { craftIndex, colourIndex } from '../../world/render/vertex.ts';
import type { ColourName, CraftName } from '../../world/render/vertex.ts';

/** Four to a row, as in assets-src/textures/decals.py. */
const SHEET = ['oil', 'drops', 'tyre', 'damp', 'soot', 'runs', 'scuffs', 'tally'] as const;

/** What it is made of: craft, colour, and how much shinier than usual (-1 to 1). */
const INKS = {
  oil: ['enamel', 'oil_old', 0.5], old: ['paint', 'oil_old', -0.6], wet: ['enamel', 'concrete_dark', 0.9],
  rubber: ['rubber', 'rubber', -0.2], rust: ['plaster', 'rust', -0.3], soot: ['plaster', 'soot', -0.6], damp: ['plaster', 'olive', 0], pencil: ['plaster', 'carbon_blue', 0],
} as const satisfies Record<string, readonly [CraftName, ColourName, number]>;

/** On which part of the room, what of, where its middle is, width and height in metres, turn in degrees. */
type Mark = readonly [on: string, shape: (typeof SHEET)[number], ink: keyof typeof INKS, at: readonly [number, number, number], size: readonly [number, number], turn: number];

const MARKS: readonly Mark[] = [
  // The way in: two tracks, and others from cars that came in crooked.
  ['floor-slab', 'tyre', 'rubber', [-0.66, 0, 4.05], [0.17, 1.7], 0],
  ['floor-slab', 'tyre', 'rubber', [0.66, 0, 4.1], [0.17, 1.6], 1],
  ['floor-slab', 'tyre', 'rubber', [-1.05, 0, -3.0], [0.16, 1.5], -9],
  ['floor-slab', 'tyre', 'rubber', [0.95, 0, 3.4], [0.17, 1.8], 7],
  // Under the engines of thirty years.
  ['floor-slab', 'oil', 'old', [-1.12, 0, -2.75], [0.95, 0.85], 40],
  ['floor-slab', 'oil', 'oil', [0.78, 0, -2.72], [0.42, 0.4], 200],
  ['floor-slab', 'drops', 'oil', [-0.75, 0, -3.2], [0.8, 0.8], 75],
  ['floor-slab', 'drops', 'old', [1.55, 0, -1.9], [0.9, 0.9], 10],
  ['floor-slab', 'oil', 'old', [1.45, 0, 1.75], [0.8, 0.7], 130],
  ['floor-slab', 'scuffs', 'rubber', [1.85, 0, -2.2], [0.8, 0.8], 80],
  ['floor-slab', 'scuffs', 'rubber', [-1.5, 0, 1.6], [0.8, 0.8], 15],
  // Rain that came in with somebody, and the bucket by the tap.
  ['floor-slab', 'damp', 'wet', [-0.95, 0, 4.35], [1.1, 0.8], 12],
  ['floor-slab', 'damp', 'wet', [2.05, 0, 3.05], [0.8, 0.8], 160],
  // Where the stove pipe goes out, and where the roof lets water in.
  ['wall-right-plaster', 'soot', 'soot', [2.9, 3.5, 4.5], [0.7, 0.9], 0],
  ['wall-right-plaster', 'damp', 'damp', [2.9, 3.45, 1.1], [1.3, 1.0], 20],
  ['wall-left-plaster', 'damp', 'damp', [-2.6, 3.3, 2.6], [1.5, 1.2], 200],
  ['wall-back-plaster', 'damp', 'damp', [-1.4, 3.3, -5.2], [1.4, 1.1], 90],
  ['wall-right-plaster', 'tally', 'pencil', [2.9, 1.72, 2.12], [0.26, 0.2], -3],
];

/** So many squares across a mark let it follow the bumps. */
const STEPS = 6;

function lay([, shape, ink, at, [w, h], turn]: Mark, ground: Mesh, out: Vector3): BufferGeometry {
  const right = Math.abs(out.y) > 0.5 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(out);
  const up = new Vector3().crossVectors(out, right);
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const [craft, colour, shine] = INKS[ink];
  const cell = SHEET.indexOf(shape);
  const count = (STEPS + 1) ** 2;
  const position = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const place = new Float32Array(count * 2);
  const ray = new Raycaster();
  for (let i = 0; i < count; i++) {
    const [x, y] = [(i % (STEPS + 1)) / STEPS, Math.floor(i / (STEPS + 1)) / STEPS];
    const [a, b] = [(x - 0.5) * w, (y - 0.5) * h];
    const p = new Vector3(...at).addScaledVector(right, a * c - b * s).addScaledVector(up, a * s + b * c);
    ray.set(p.clone().addScaledVector(out, 0.1), out.clone().negate());
    const hit = ray.intersectObject(ground)[0];
    (hit?.point ?? p).addScaledVector(out, 0.0015).toArray(position, i * 3);
    uv.set([a + at[0], b + at[2]], i * 2);
    // The first row of the picture is its top.
    place.set([((cell % 4) + 0.004 + x * 0.992) / 4, (Math.floor(cell / 4) + 0.996 - y * 0.992) / 2], i * 2);
  }
  const index: number[] = [];
  for (let j = 0; j < STEPS; j++) {
    for (let i = 0; i < STEPS; i++) {
      const o = j * (STEPS + 1) + i;
      index.push(o, o + 1, o + STEPS + 2, o, o + STEPS + 2, o + STEPS + 1);
    }
  }
  const all = <T extends Int8Array | Uint8Array>(array: T, values: readonly number[]): T => {
    for (let i = 0; i < array.length; i++) array[i] = values[i % values.length] as number;
    return array;
  };
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(all(new Int8Array(count * 4), [...out.toArray().map((n) => n * 127), 0]), 4, true));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('mat', new BufferAttribute(all(new Uint8Array(count * 4), [craftIndex(craft), colourIndex(colour), 128 + Math.round(shine * 127), 0]), 4));
  geometry.setAttribute('mask', new BufferAttribute(all(new Uint8Array(count * 4), [255, 0, 0, 0]), 4, true));
  geometry.setAttribute('ink', new BufferAttribute(place, 2));
  return geometry.setIndex(index);
}

/** All marks as one mesh for `materials.decal`. `parts` are the lit parts of the room. */
export function layMarks(parts: readonly PackPart[], seams: Seams, book: Book): BufferGeometry {
  const outwards = { floor: [0, 1, 0], 'wall-right': [-1, 0, 0], 'wall-left': [1, 0, 0], 'wall-door': [0, 0, -1], 'wall-back': [0, 0, 1] } as const;
  const laid = MARKS.map((mark) => {
    const part = parts.find(({ name }) => name === mark[0]);
    const side = Object.entries(outwards).find(([name]) => mark[0].startsWith(name));
    if (part === undefined || side === undefined) throw new Error(`There is no lit part ${mark[0]} to put a mark on`);
    const ground = new Mesh(part.geometry);
    part.matrix.decompose(ground.position, ground.quaternion, ground.scale);
    ground.updateMatrixWorld();
    const geometry = lay(mark, ground, new Vector3(...side[1]));
    return seams.drawOn(part, geometry);
  });
  const merged = mergeStill(laid.map((geometry) => ({ geometry })), book);
  merged.setAttribute('ink', new BufferAttribute(new Float32Array(laid.flatMap((geometry) => [...geometry.getAttribute('ink').array])), 2));
  return merged;
}
