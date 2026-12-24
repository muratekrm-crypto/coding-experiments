/** Floors of boards, laid one by one, with the nails that hold them and the path that feet have worn. Other floors are flat. */
import type { RoomId } from '../../data/types';
import type { Point, Span } from '../../shared/grid';
import { createRng, random } from '../../shared/rng';
import type { OurRoom, Side } from './house';
import { thinned, type MeshBuilder, type Paint, type Shade, type Vec3 } from './mesh';

const UP: Vec3 = [0, 1, 0];
/** Width of a board, about. */
const WIDE = 0.178;
/** Its edges are soft and run down into the gap to the next one. */
const EDGE = 0.005;
const GAP = -0.004;
/** So far each edge goes on under its neighbour. Edges that only met would let the sky shine through, a pixel here and there. */
const LAP = 0.0015;
/** They are nailed to joists this far from each other, and end on one. The shortest spans two of them, the longest four. */
const JOIST = 0.96;
/** Boards are cut where the shade or the path may change. */
const STEP = 0.42;
/** No two trees are alike: how far each kind of board is on the way to the paler ink, and how much darker it stays. */
const TONES = [[0, 0.8], [0, 0.94], [0.06, 1], [0.14, 1], [0.02, 0.88]] as const;
/** They go on, level, under the skirting and past the plaster, and as far under every sill: nobody can look in between. */
const UNDER = 0.032;

/** A way many have gone, and how far to its sides it shows. */
interface Path {
  points: readonly Point[];
  wide: number;
  worn: number;
}

/** Where people have walked and stood for forty years. The counter may move, the path stays. */
const PATHS: Partial<Record<RoomId, readonly Path[]>> = {
  shop: [
    { points: [{ x: 6.5, z: 0 }, { x: 6.42, z: -1.2 }, { x: 6.2, z: -2.2 }, { x: 6.1, z: -2.75 }], wide: 0.4, worn: 0.86 },
    { points: [{ x: 5.7, z: -2.85 }, { x: 6.9, z: -2.85 }], wide: 0.34, worn: 0.86 },
    { points: [{ x: 5.8, z: -2.85 }, { x: 5.05, z: -3.3 }, { x: 4.85, z: -4.4 }, { x: 5.3, z: -5.05 }, { x: 6.6, z: -5.25 }, { x: 7, z: -6 }], wide: 0.26, worn: 0.74 },
    // Along the shelves.
    { points: [{ x: 4.95, z: -3.6 }, { x: 3.4, z: -4.6 }, { x: 1.4, z: -4.8 }], wide: 0.2, worn: 0.34 },
  ],
  back: [
    { points: [{ x: 7, z: -6.5 }, { x: 6.2, z: -7.6 }, { x: 3.4, z: -8 }, { x: 1, z: -8.9 }, { x: 1, z: -9.5 }], wide: 0.5, worn: 0.6 },
    { points: [{ x: 1.8, z: -8.3 }, { x: 0, z: -8 }], wide: 0.36, worn: 0.5 },
  ],
};

/** Where something stood for thirty years: from and to along x and z. Nobody walked there, no polish and no dust got under it. */
interface Stood {
  x: Span;
  z: Span;
}
const STOOD: Partial<Record<RoomId, Stood>> = {
  // The chest for ice, at the wall between the baskets and the counter. It hummed until the summer in which it did not.
  shop: { x: [7.28, 8], z: [-2.96, -1.84] },
};

/** Crates that were pulled from the back room to the shelves, always the same way: the lines they left on the boards. */
const PULLED: Partial<Record<RoomId, readonly (readonly (readonly [x: number, z: number])[])[]>> = {
  shop: [
    [[6.34, -5.42], [5.7, -5.33], [5.02, -5.3], [4.4, -5.16]],
    [[6.3, -5.72], [5.74, -5.64], [5.1, -5.6], [4.52, -5.48], [4.1, -5.36]],
    [[4.16, -5.02], [3.72, -4.86], [3.3, -4.76]],
    [[4.02, -4.72], [3.5, -4.56], [3.06, -4.48]],
  ],
};
/** Black heels, where people turn round to go and where they stand and wait: the middle of each short bow, and which way it runs. */
const HEELS: Partial<Record<RoomId, readonly (readonly [x: number, z: number, turn: number])[]>> = {
  shop: [[6.0, -2.9, 0.4], [6.38, -3.06, 0.9], [6.42, -2.98, 1.3], [6.79, -2.94, 2.4], [6.17, -2.35, 1.2], [5.34, -3.28, 2.2], [6.59, -1.3, 1.8], [4.74, -4.28, 1.6], [5.1, -4.95, 0.2], [6.9, -5.6, 1.1]],
};

/** This one always creaks: src/audio/map/walking.ts knows where it is. One of its nails has come up. */
const LOOSE: Partial<Record<RoomId, Point>> = { shop: { x: 6.35, z: -1.55 } };

export function buildFloor(mesh: MeshBuilder, { spec, floor }: OurRoom, sides: readonly Side[], shade: Shade, cuts: { x: number[]; z: number[] }): void {
  const paint: Paint = floor ? { material: floor.material, ink: floor.ink, second: floor.second } : { material: 'stone' };
  const [x, z] = [spec.x, spec.z].map(([from, to]): Span => [from - UNDER, to + UNDER]) as [Span, Span];
  if (floor?.material !== 'wood_boards') {
    mesh.face({ axis: 1, sign: 1, at: 0, x, z, grain: 2, paint, rings: [0.05, 0.14, 0.32, 0.65, 1.2], cuts, shade });
    return;
  }
  const worn: Paint = { ...paint, isWorn: true };
  const paths = PATHS[spec.id] ?? pathsBetween(sides);
  const stood = STOOD[spec.id] ?? null;
  const rows = Math.round((spec.x[1] - spec.x[0]) / WIDE);
  const wide = (spec.x[1] - spec.x[0]) / rows;
  const rng = createRng(rows * 7, spec.id);
  const loose = LOOSE[spec.id];
  let before = 0;
  const first = spec.z[0] - JOIST * 0.4;
  const joists = Array.from({ length: Math.ceil((spec.z[1] - spec.z[0]) / JOIST) + 1 }, (_, i) => first + i * JOIST);
  for (let row = 0; row < rows; row++) {
    const left = spec.x[0] + row * wide;
    const across: Span = [row === 0 ? x[0] : left, row === rows - 1 ? x[1] : left + wide];
    // Joints of neighbours never lie side by side.
    let start = z[0];
    let spans = 1 + Math.floor(random(rng) * 4);
    if (spans === before) spans = (spans % 4) + 1;
    before = spans;
    let joist = 0;
    while (start < z[1] - 0.001) {
      joist += spans;
      let end = Math.min(z[1], first + joist * JOIST);
      if (z[1] - end < 0.5) end = z[1];
      const isLoose = loose !== undefined && loose.x > across[0] && loose.x < across[1] && loose.z > start && loose.z < end;
      layBoard(mesh, worn, across, x, [start, end], shade, paths, [random(rng), random(rng), random(rng)], end < z[1], isLoose, joists, stood);
      start = end;
      spans = 2 + Math.floor(random(rng) * 3);
    }
  }
  if (stood) feet(mesh, stood, shade);
  for (const points of PULLED[spec.id] ?? []) mark(mesh, points, 0.009, { ...paint, mix: 0.42 }, shade);
  for (const [a, b, turned] of HEELS[spec.id] ?? []) {
    const bow = Array.from({ length: 6 }, (_, i) => [a + 0.24 * (Math.cos(turned + i * 0.08) - Math.cos(turned + 0.2)), b + 0.24 * (Math.sin(turned + i * 0.08) - Math.sin(turned + 0.2))] as const);
    mark(mesh, bow, 0.011, { material: 'wood_boards', ink: 'clay', second: 'cocoa', mix: 0.35 }, shade);
  }
}

function layBoard(mesh: MeshBuilder, paint: Paint, [left, right]: Span, floor: Span, [start, end]: Span, shade: Shade, paths: readonly Path[], [tone, shift, turn]: [number, number, number], hasJoint: boolean, isLoose: boolean, joists: readonly number[], stood: Stood | null): void {
  const steps = Math.max(1, Math.round((end - start) / STEP));
  // Each board shows another piece of the grain.
  const kind = Math.floor(tone * TONES.length);
  const [own, dark] = TONES[kind] as (typeof TONES)[number];
  const lift = isLoose ? 0.0016 : 0;
  const slope = 0.76;
  const sections: [across: number, height: number, normal: Vec3, edge: number][] = [
    left === floor[0] ? [left, 0, UP, 1] : [left - LAP, GAP, [-slope, 0.65, 0], 0.34],
    [left + EDGE, lift, UP, 1], [right - EDGE, lift, UP, 1],
    right === floor[1] ? [right, 0, UP, 1] : [right + LAP, GAP, [slope, 0.65, 0], 0.34],
  ];
  const ends = [start, ...Array.from({ length: steps - 1 }, (_, i) => start + ((end - start) * (i + 1)) / steps), end];
  // At a joint the board ends in a fine line.
  if (hasJoint) ends.splice(-1, 0, end - 0.003);
  const follows = joists.some((z) => Math.abs(z - start) < 0.001);
  if (follows) ends.splice(1, 0, start + 0.003);
  const middle = (left + right) / 2;
  // The edge of what stood here is sharp, and goes across the boards.
  const isUnder = stood !== null && middle > stood.x[0] && middle < stood.x[1];
  const edges = isUnder ? stood.z.flatMap((z, i) => [z, i === 0 ? z - 0.008 : z + 0.008, i === 0 ? z - 0.09 : z + 0.09]).filter((z) => z > start + 0.01 && z < end - 0.01) : [];
  if (edges.length > 0) {
    ends.push(...edges);
    ends.sort((a, b) => a - b);
  }
  // Every board has worn in its own way, so the edge of a path jumps from one to the next.
  const offset = (turn - 0.5) * 0.08;
  const use = (x: number, z: number): [paint: Paint, wear: number] => {
    const side = stood && isUnder ? besideStood(stood, z) : 1;
    if (side <= 0) return [paint, 0.44];
    const share = shareAt(paths, x, z, offset);
    const dirt = Math.max(isUnder ? 1.3 * Math.max(0, 1 - side / 0.09) : 0, GRIME * 4 * share * (1 - share) * (0.7 + 0.3 * Math.sin(z * 5 + left * 3)));
    const worn = wornAt(paths, x, z, offset);
    return dirt > worn * 0.8 + 0.02 ? [{ ...paint, second: 'cocoa' }, Math.min(0.75, dirt * 0.55)] : [paint, Math.min(0.96, own + worn * (0.86 + 0.1 * turn))];
  };
  // Cuts between which neither shade nor path changes are left out.
  const isJointAt = (i: number) => (hasJoint && i >= ends.length - 2) || (follows && i <= 1);
  const kept = new Set(thinned(ends, (i) => {
    const z = ends[i] as number;
    return [left, middle, right].flatMap((x) => [shade(x, 0, z), wornAt(paths, x, z, offset)]);
  }, (z) => isJointAt(ends.indexOf(z)) || edges.includes(z)));
  const rows = ends.filter((_, i) => kept.has(i)).map((z) => {
    const i = ends.indexOf(z);
    const isJoint = (hasJoint && i === ends.length - 1) || (follows && i === 0);
    return sections.map(([x, y, normal, edge]) => {
      const open = shade(x, 0, z) * (isJoint ? 0.42 : edge) * dark;
      const [ink, wear] = use(x, z);
      const uv = [z + shift * 7, (turn > 0.5 ? x : -x) + tone * 5] as const;
      return mesh.vertex([x, isJoint ? Math.min(y, GAP / 2) : y, z], normal, open, uv, ink, edge < 1 ? wear * 0.5 : wear);
    });
  });
  for (let i = 1; i < rows.length; i++) {
    const [near, far] = [rows[i] as number[], rows[i - 1] as number[]];
    for (let k = 0; k < 3; k++) mesh.quad(near[k] as number, near[k + 1] as number, far[k + 1] as number, far[k] as number);
  }
  // Two nails side by side on every joist it crosses, and at both of its ends.
  const pair = (z: number, isUp = false) => {
    for (const x of [left + 0.036, right - 0.036]) nail(mesh, x + (shift - 0.5) * 0.008, z + (tone - 0.5) * 0.006, shade, isUp && x > left + 0.05);
  };
  if (follows) pair(start + 0.026);
  if (hasJoint) pair(end - 0.026);
  for (const z of joists) if (z > start + 0.2 && z < end - 0.2) pair(z, isLoose);
}

/** Nails of that time were cut from a sheet and have square heads. Each lies a little turned; one has worked itself up. */
function nail(mesh: MeshBuilder, x: number, z: number, shade: Shade, isUp: boolean): void {
  const radius = 0.0062;
  const y = isUp ? 0.0045 : 0.0007;
  // Dull with age: a glint on every one of them would make the floor sparkle.
  const paint: Paint = { material: 'slate', ink: 'soot' };
  const open = shade(x, 0, z) * 0.8;
  const turn = Math.sin(x * 91 + z * 57);
  const [a, b, c, d] = Array.from({ length: 4 }, (_, i) => {
    const angle = (-i / 4) * 2 * Math.PI + turn;
    return mesh.vertex([x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)], UP, open, [x, z], paint);
  }) as [number, number, number, number];
  mesh.quad(a, b, c, d);
}

/** What shoes bring in stays at the edge of a path. */
const GRIME = 0.26;

/** How far before the edge of what stood here, in metres. Below 0 under it. */
const besideStood = ({ z: [from, to] }: Stood, z: number) => Math.max(from - z, z - to);

/** 0 where nobody goes, up to 1 where everybody did. `more`: so much wider the paths are here. */
function wornAt(paths: readonly Path[], x: number, z: number, more: number): number {
  let clear = 1;
  for (const path of paths) clear *= 1 - path.worn * trodden(path, x, z, more);
  return 1 - clear;
}

/** 1 in the middle of the nearest path, 0 beside all of them. */
const shareAt = (paths: readonly Path[], x: number, z: number, more: number) => paths.reduce((most, path) => Math.max(most, trodden(path, x, z, more)), 0);

function trodden({ points, wide }: Path, x: number, z: number, more: number): number {
  let near = Infinity;
  for (let i = 1; i < points.length; i++) near = Math.min(near, away(points[i - 1] as Point, points[i] as Point, x, z));
  // Even where everybody stepped, and a soft edge a hand wide.
  const share = Math.min(1, Math.max(0, 1 - (near - wide * 0.4 - more) / 0.24));
  return share * share * (3 - 2 * share);
}

/** Four round dents in the wood, where it stood on its feet. */
function feet(mesh: MeshBuilder, { x, z }: Stood, shade: Shade): void {
  const paint: Paint = { material: 'wood_boards', ink: 'cocoa' };
  for (const a of [x[0] + 0.07, x[1] - 0.09]) {
    for (const b of [z[0] + 0.07, z[1] - 0.07]) {
      const ring = Array.from({ length: 8 }, (_, i) => {
        const angle = (-i / 8) * 2 * Math.PI;
        return mesh.vertex([a + 0.017 * Math.cos(angle), 0.0007, b + 0.017 * Math.sin(angle)], UP, shade(a, 0, b) * 0.8, [a, b], paint);
      });
      for (let i = 2; i < 8; i++) mesh.triangle(ring[0] as number, ring[i - 1] as number, ring[i] as number);
    }
  }
}

/** A line that begins and ends in nothing. */
function mark(mesh: MeshBuilder, points: readonly (readonly [number, number])[], wide: number, paint: Paint, shade: Shade): void {
  const rows = points.map(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]] as [readonly [number, number], readonly [number, number]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const half = (i === 0 || i === points.length - 1 ? 0.12 : 0.5) * (wide / Math.hypot(dx, dz));
    return [-half, half].map((k) => mesh.vertex([x + k * dz, 0.0006, z - k * dx], UP, shade(x, 0, z), [z, x], paint)) as [number, number];
  });
  for (let i = 1; i < rows.length; i++) {
    const [[a, b], [c, d]] = [rows[i - 1], rows[i]] as [[number, number], [number, number]];
    mesh.quad(a, c, d, b);
  }
}

function away(a: Point, b: Point, x: number, z: number): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}

/** In rooms without a story people went from door to door, straight. */
function pathsBetween(sides: readonly Side[]): Path[] {
  const doors = sides.flatMap(({ axis, at, gaps }) => gaps.filter(({ opening }) => opening.sill === 0).map(({ span }): Point => {
    const middle = (span[0] + span[1]) / 2;
    return axis === 0 ? { x: at, z: middle } : { x: middle, z: at };
  }));
  return doors.slice(1).map((door, i) => ({ points: [doors[i] as Point, door], wide: 0.5, worn: 0.55 }));
}
