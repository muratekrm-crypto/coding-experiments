/** The street as far as the house needs it: pavement, kerb, cobbles, and a plain row of houses on the other side. */
import { street } from '../../data/index';
import type { Ink } from '../../data/types';
import type { Span } from '../../shared/grid';
import type { Shell } from './front';
import type { MeshBuilder, Paint } from './mesh';
import { besides } from './rooms';

const LENGTH: Span = [-34, 48];
const TRIM: Paint = { material: 'wood_paint_milk' };
const KERB = 0.12;

/** The houses on the other side, from left to right. */
const HOUSES: { x: Span; top: number; ink: Ink; door: number; windows: number }[] = [
  { x: [-34, -24], top: 8.2, ink: 'sand', door: -29, windows: 4 },
  { x: [-24, -15.5], top: 7.4, ink: 'blush', door: -17, windows: 3 },
  { x: [-15.5, -8.5], top: 8.6, ink: 'oat', door: -14, windows: 3 },
  { x: [-8.5, -1.5], top: 7.6, ink: 'mint', door: -3, windows: 3 },
  { x: [-1.5, 6.5], top: 8.8, ink: 'paper', door: 0.5, windows: 3 },
  { x: [6.5, 12.5], top: 7.3, ink: 'apricot', door: 11.2, windows: 2 },
  { x: [12.5, 21.5], top: 8.3, ink: 'butter', door: 14, windows: 4 },
  { x: [26, 35], top: 8, ink: 'sand', door: 27.6, windows: 3 },
  { x: [35, 48], top: 7.2, ink: 'sky', door: 40, windows: 5 },
];

export interface Outside {
  solid: MeshBuilder;
  /** Windows somebody sits behind, seen only when it is dark. */
  lit: MeshBuilder;
}

export function buildOutside({ solid, lit }: Outside): void {
  const { pavement, cobbles, farPavement, farFronts, sideStreet } = street;
  const slab: Paint = { material: 'paving' };
  const road: Paint = { material: 'cobble' };
  const wall = 0.5;
  const nearWall = (_x: number, _y: number, z: number) => besides(Math.max(0, z - wall), 0.7);
  const cuts = { z: [wall + 0.08, wall + 0.25, wall + 0.6, wall + 1.3] };
  const ground = (x: Span, z: Span, y: number, paint: Paint) => solid.face({ axis: 1, sign: 1, at: y, x, z, paint, grain: 0, cuts, shade: z[0] === wall ? nearWall : undefined });

  ground([LENGTH[0], sideStreet[0]], pavement, 0, slab);
  ground([sideStreet[1], LENGTH[1]], pavement, 0, slab);
  ground(LENGTH, cobbles, -KERB, road);
  ground(sideStreet, [-22, cobbles[0]], -KERB, road);
  ground(LENGTH, farPavement, 0, slab);
  const kerb = (x: Span, z: Span) => solid.bar({ x, y: [-KERB - 0.02, 0.012], z, paint: { material: 'stone', ink: 'steel' }, bevel: 0.02 });
  for (const x of [[LENGTH[0], sideStreet[0]], [sideStreet[1], LENGTH[1]]] as Span[]) kerb(x, [cobbles[0] - 0.16, cobbles[0]]);
  kerb(LENGTH, [farPavement[0], farPavement[0] + 0.16]);

  let number = 0;
  for (const house of HOUSES) {
    const { x, top, ink, door, windows } = house;
    const near = (_x: number, y: number) => 0.4 + 0.6 * besides(y, 1);
    solid.face({ axis: 2, sign: -1, at: farFronts, x, y: [0, top], paint: { material: 'plaster', ink }, cuts: { y: [0.15, 0.4, 0.9] }, shade: near });
    solid.bar({ x, y: [0, 0.45], z: [farFronts - 0.05, farFronts], paint: { material: 'stone', ink: 'sand' }, bevel: 0.02, shade: (_x, y) => 0.5 + y });
    solid.bar({ x, y: [top - 0.05, top + 0.22], z: [farFronts - 0.28, farFronts + 0.1], paint: { material: 'plaster', ink: 'milk' }, bevel: 0.06 });
    solid.panel({ at: [x[1], top + 0.2, farFronts - 0.2], u: [-1, 0, 0], v: [0, 0.6, 0.8], size: [x[1] - x[0], 5], paint: { material: 'roof_tile', ink: number % 3 === 1 ? 'steel' : 'clay' } });
    const wide = (x[1] - x[0]) / windows;
    for (let i = 0; i < windows; i++) {
      const middle = x[0] + (i + 0.5) * wide;
      for (const sill of [1.05, 4.5]) {
        if (sill < 2 && Math.abs(middle - door) < 1.25) continue;
        number++;
        const [across, up] = [[middle - 0.55, middle + 0.55], [sill, sill + 1.65]] as [Span, Span];
        farWindow(solid, across, up, farFronts);
        if (number % 4 === 1) lit.face({ axis: 2, sign: -1, at: farFronts - 0.016, x: across, y: up, paint: { material: 'lamp_glass', ink: number % 8 === 1 ? 'lamp' : 'apricot', isLit: true } });
      }
    }
    solid.bar({ x: [door - 0.5, door + 0.5], y: [0.02, 2.2], z: [farFronts - 0.05, farFronts], paint: { material: 'wood_paint_milk', ink: (['bottle', 'navy', 'tomato', 'teal'] as const)[number % 4] } });
    for (const side of [door - 0.62, door + 0.5]) solid.bar({ x: [side, side + 0.12], y: [0, 2.32], z: [farFronts - 0.09, farFronts], paint: TRIM });
    solid.bar({ x: [door - 0.62, door + 0.62], y: [2.2, 2.34], z: [farFronts - 0.11, farFronts], paint: TRIM });
  }
}

function farWindow(solid: MeshBuilder, x: Span, y: Span, front: number): void {
  solid.face({ axis: 2, sign: -1, at: front - 0.012, x, y, paint: { material: 'enamel_navy', ink: 'navy' } });
  const frame = (along: Span, up: Span, proud = 0.05) => solid.bar({ x: along, y: up, z: [front - proud, front], paint: TRIM });
  const middle = (x[0] + x[1]) / 2;
  frame([x[0] - 0.09, x[0]], [y[0], y[1] + 0.09]);
  frame([x[1], x[1] + 0.09], [y[0], y[1] + 0.09]);
  frame(x, [y[1], y[1] + 0.09]);
  frame([middle - 0.025, middle + 0.025], y, 0.035);
  frame(x, [y[0] + 0.62 * (y[1] - y[0]), y[0] + 0.62 * (y[1] - y[0]) + 0.05], 0.035);
  solid.bar({ x: [x[0] - 0.14, x[1] + 0.14], y: [y[0] - 0.08, y[0]], z: [front - 0.13, front], paint: { material: 'stone', ink: 'oat' }, bevel: 0.015 });
}

/** Everything that keeps the sun out of the house but the walls between our rooms: roofs, and what stands above them. */
export function coverRoofs({ casters }: Shell, open: readonly { x: Span; z: Span }[], ceiling: number): void {
  const plain: Paint = { material: 'plaster' };
  casters.face({ axis: 1, sign: 1, at: ceiling + 0.05, x: [-0.5, 21.5], z: [-22, 0.5], paint: plain, holes: open.map(({ x, z }) => ({ x, z })) });
  casters.face({ axis: 1, sign: 1, at: ceiling + 0.05, x: [-8, -0.5], z: [-22, 0.5], paint: plain });
  casters.face({ axis: 2, sign: 1, at: 0.5, x: [-8, -0.5], y: [0, ceiling + 0.05], paint: plain });
}
