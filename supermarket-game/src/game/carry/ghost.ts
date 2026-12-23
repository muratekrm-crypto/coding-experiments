/** The preview of what is put down: its corners, drawn in lamplight where it will stand. */
import { Mesh } from 'three';
import type { View } from '../../render/view';
import { MeshBuilder, type Paint } from '../../render/building/mesh';
import { matrixOf } from '../../render/solids/solids';
import type { Foot } from '../../render/feet';
import type { CartonPacking } from '../../shared/packing';
import type { Spot } from './spot';

const PAINT: Paint = { material: 'lamp_glass', ink: 'lamp', isLit: true };
/** Length and width of the bars at each corner, in metres. */
const LONG = 0.085;
const WIDE = 0.008;

export interface Ghost {
  /** Where it will stand; null hides it. */
  show(spot: Spot | null, size: Pick<CartonPacking, 'w' | 'd' | 'h'> | null): void;
  dispose(): void;
}

function cornersOf({ w, d, h }: Pick<CartonPacking, 'w' | 'd' | 'h'>): Mesh['geometry'] {
  const build = new MeshBuilder();
  const reach = (side: number, half: number, length: number): [number, number] => (side < 0 ? [-half, -half + length] : [half - length, half]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const isUp of [false, true]) {
        const y = isUp ? ([h - WIDE, h] as const) : ([0.003, 0.003 + WIDE] as const);
        const upright = isUp ? ([h - LONG, h - WIDE] as const) : ([0.003 + WIDE, LONG] as const);
        build.bar({ x: reach(sx, w / 2, LONG), y, z: reach(sz, d / 2, WIDE), paint: PAINT, bevel: 0.002 });
        build.bar({ x: reach(sx, w / 2, WIDE), y, z: reach(sz, d / 2 - WIDE, LONG - WIDE), paint: PAINT, bevel: 0.002 });
        build.bar({ x: reach(sx, w / 2, WIDE), y: upright, z: reach(sz, d / 2, WIDE), paint: PAINT, bevel: 0.002 });
      }
    }
  }
  return build.build();
}

export function createGhost({ world, materials, feet }: View): Ghost {
  let mesh: Mesh | null = null;
  let foot: Foot | null = null;
  let known = '';

  const hide = () => {
    if (mesh) mesh.visible = false;
    foot?.remove();
    foot = null;
  };

  return {
    show(spot, size) {
      if (!spot || !size) {
        hide();
        return;
      }
      const { w, d, h } = size;
      const key = `${w} ${d} ${h}`;
      if (!mesh || key !== known) {
        mesh?.geometry.dispose();
        mesh ??= new Mesh(cornersOf(size), materials.get({}, { uLook: { value: [0, 1, 1, 0] } }));
        if (known) mesh.geometry = cornersOf(size);
        known = key;
        mesh.name = 'put down here';
        mesh.matrixAutoUpdate = false;
        world.add(mesh);
      }
      mesh.visible = true;
      matrixOf(spot, mesh.matrixWorld);
      foot ??= feet.add();
      foot.set(spot.x, spot.z, w * 0.9, d * 0.9, spot.heading, 0.45, spot.y);
    },
    dispose() {
      hide();
      mesh?.geometry.dispose();
      mesh?.removeFromParent();
    },
  };
}
