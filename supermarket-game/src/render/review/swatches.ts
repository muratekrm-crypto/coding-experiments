/** A board with a block of every material, in the order of materials.json. */
import { Mesh, type BufferGeometry, type Scene } from 'three';
import { materials as specs } from '../../data/index';
import { MeshBuilder } from '../building/mesh';
import type { Materials } from '../material/materials';
import type { Exhibit } from './exhibit';

const COLUMNS = 16;
const SIDE = 0.23;
const STEP = 0.275;
const LEFT = 3.25;

/** Skin reads its first coordinate as warmth: from none at the left of its block to all of it at the right. */
function showWarmth({ attributes: { position, uv, mat } }: BufferGeometry): void {
  const skins = new Set(specs.all.filter(({ grain }) => grain === 'skin').map(({ number }) => number));
  for (let i = 0; i < (position?.count ?? 0); i++) {
    if (skins.has(mat?.getX(i) ?? 0)) uv?.setX(i, (((position?.getX(i) ?? 0) - LEFT + SIDE / 2) % STEP) / SIDE);
  }
}

/** Upright, facing the shop window, so that sun and sky fall on it. */
export function createSwatches(materials: Materials, world: Scene, casters: Scene): Exhibit {
  const [solid, glass, shadow] = [new MeshBuilder(), new MeshBuilder(), new MeshBuilder()];
  const rows = Math.ceil(specs.all.length / COLUMNS);
  const [left, z] = [LEFT, -4];
  const names: Exhibit['names'] = [];
  specs.all.forEach(({ id, opacity }, i) => {
    const x = left + (i % COLUMNS) * STEP;
    const y = 0.25 + (rows - 1 - Math.floor(i / COLUMNS)) * STEP;
    const block = { x: [x - SIDE / 2, x + SIDE / 2], y: [y, y + SIDE], z: [z - 0.06, z + 0.04], paint: { material: id }, bevel: 0.03, along: 0 } as const;
    (opacity === undefined ? solid : glass).bar(block);
    names.push({ text: id.replaceAll('_', ' '), at: [x - SIDE / 2, y - 0.004, z + 0.05] });
  });
  const board = { x: [left - SIDE / 2 - 0.05, left + (COLUMNS - 1) * STEP + SIDE / 2 + 0.05], y: [0.1, 0.3 + rows * STEP], z: [z - 0.12, z - 0.09], paint: { material: 'wall_paint', ink: 'steel' } } as const;
  solid.bar(board);
  shadow.bar(board);

  const blocks = solid.build();
  showWarmth(blocks);
  const meshes = [
    new Mesh(blocks, materials.get({})), new Mesh(glass.build(), materials.get({ glass: true })), new Mesh(shadow.build(), materials.get({ depth: true })),
  ] as const;
  meshes.forEach((mesh, i) => {
    mesh.name = 'swatches';
    mesh.matrixAutoUpdate = false;
    (i === 2 ? casters : world).add(mesh);
  });
  const middle = left + ((COLUMNS - 1) / 2) * STEP;
  return {
    camera: { pos: [middle, 1.4, z + 2.6], look: [middle, 0.13 + (rows * STEP) / 2, z], fov: 56 },
    names,
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
    },
  };
}
