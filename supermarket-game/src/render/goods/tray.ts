/** The wooden tray a slot is swept into: low sides, so that one sees what stands on it, and a grip at either end. */
import { MeshBuilder, type Bar } from '../building/mesh';
import type { List, Pack } from '../pack';
import type { SolidsMeta } from '../solids/shapes';

export const TRAY = 'goods_tray';
/** Inside, as in src/data/fitting.ts, and the thickness of its bottom there. */
const [W, D, FLOOR] = [0.47, 0.43, 0.004];
const WALL = 0.009;
const RIM = 0.062;
const GRIP = 0.105;

export function trayPack(): Pack<SolidsMeta> {
  const paint = { material: 'wood_pine' } as const;
  const [x, z] = [W / 2, D / 2];
  const bars: Omit<Bar, 'paint'>[] = [
    { x: [-x, x], y: [-0.002, FLOOR - 0.0005], z: [-z, z], bevel: 0 },
    { x: [-x - WALL, x + WALL], y: [0, RIM], z: [z, z + WALL] },
    { x: [-x - WALL, x + WALL], y: [0, RIM], z: [-z - WALL, -z] },
  ];
  for (const side of [-1, 1]) {
    const at = (from: number, to: number): [number, number] => (side > 0 ? [from, to] : [-to, -from]);
    bars.push({ x: at(x, x + WALL), y: [0, RIM + 0.012], z: [-z, z] });
    // The grip: two short posts and a bar between them.
    bars.push({ x: at(x, x + WALL), y: [RIM + 0.012, GRIP - 0.016], z: [-0.075, -0.055] }, { x: at(x, x + WALL), y: [RIM + 0.012, GRIP - 0.016], z: [0.055, 0.075] });
    bars.push({ x: at(x - 0.003, x + WALL + 0.003), y: [GRIP - 0.018, GRIP], z: [-0.082, 0.082] });
  }
  const mesh = new MeshBuilder();
  // Between its sides it is darker near the bottom.
  const shade = (px: number, py: number, pz: number) => (Math.abs(px) < x + 0.001 && Math.abs(pz) < z + 0.001 ? 0.55 + 0.45 * Math.min(1, Math.max(0, py) / RIM) : 1);
  for (const bar of bars) mesh.bar({ bevel: 0.0015, ...bar, paint, shade });
  const geometry = mesh.build();
  const list = (name: string) => geometry.getAttribute(name).array as List;
  const index = Uint32Array.from(geometry.getIndex()?.array ?? []);
  const edge = x + WALL + 0.003;
  return {
    kind: 'solids', name: 'tray',
    blocks: { position: list('position'), normal: list('normal'), uv: list('uv'), mat: list('mat'), index },
    meta: { meshes: { [TRAY]: { bounds: [[-edge, -0.002, -z - WALL], [edge, GRIP, z + WALL]], lods: [{ v: [0, mesh.vertices], i: [0, index.length] }] } } },
  };
}
