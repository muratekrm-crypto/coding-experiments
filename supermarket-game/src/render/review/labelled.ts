/**
 * A shelf full of packages with their labels: the material as goods use it, instanced and with an array of labels. The
 * places come from the same rules that the game sells by.
 */
import {
  DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, Quaternion, SRGBColorSpace, Vector3, type IUniform, type WebGLRenderer,
} from 'three';
import { furniture, packages, products } from '../../data/index';
import type { PackageId, ProductId } from '../../data/types';
import { pack, slotSpace } from '../../shared/packing';
import { inkNumber } from '../material/inks';
import { loadPack } from '../pack';
import type { PassHook } from '../passes';
import { createCopies, createRows } from '../solids/copies';
import { createShapes, type SolidsMeta } from '../solids/shapes';
import type { View } from '../view';
import type { Exhibit } from './exhibit';

const [WIDE, HIGH] = [512, 256];
const PER_SHEET = 4;

interface Index {
  labels: { sheets: string[]; places: Record<ProductId, [sheet: number, cell: number]> };
}

/** All labels there are, one layer each. */
async function loadLabels(renderer: WebGLRenderer): Promise<{ ids: ProductId[]; texture: DataArrayTexture }> {
  const { labels: { sheets, places } } = (await (await fetch('labels/index.json')).json()) as Index;
  const pictures = await Promise.all(sheets.map(async (file) => createImageBitmap(await (await fetch(`labels/${file}`)).blob())));
  const ids = Object.keys(places);
  const data = new Uint8Array(ids.length * WIDE * HIGH * 4);
  const pen = new OffscreenCanvas(WIDE, HIGH).getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  ids.forEach((id, layer) => {
    const [sheet, cell] = places[id] as [number, number];
    // Row 0 of a texture is its lower edge.
    pen.setTransform(1, 0, 0, -1, 0, HIGH);
    pen.drawImage(pictures[sheet] as ImageBitmap, (cell % PER_SHEET) * WIDE, Math.floor(cell / PER_SHEET) * HIGH, WIDE, HIGH, 0, 0, WIDE, HIGH);
    data.set(pen.getImageData(0, 0, WIDE, HIGH).data, layer * WIDE * HIGH * 4);
  });
  for (const picture of pictures) picture.close();
  const texture = new DataArrayTexture(data, WIDE, HIGH, ids.length);
  texture.name = 'labels';
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return { ids, texture };
}

export async function createLabelled({ renderer, materials, world, solids, feet, passes }: View): Promise<Exhibit> {
  const shapes = createShapes();
  const [{ ids, texture }, goods] = await Promise.all([loadLabels(renderer), loadPack<SolidsMeta>('packs/goods.wasm')]);
  shapes.add(goods);
  const models = packages.all.map(({ id }) => id).filter((id) => shapes.has(id));
  const uniforms: Record<string, IUniform> = { uLabels: { value: texture } };
  const solid = materials.get({ instanced: true, labels: true }, uniforms);
  const glass = materials.get({ instanced: true, labels: true, glass: true }, uniforms);

  // Two shelves side by side, and one product after the other in their slots.
  const spec = furniture.get('wall_shelf');
  const levels = spec.levels ?? [];
  const [x0, z] = [3.4, -3.2];
  const stands = [0, 1].map((n) => {
    const x = x0 + n * spec.w;
    const foot = feet.add();
    foot.set(x, z, spec.w, spec.d, 0, 0.85);
    return { x, solid: solids.add('wall_shelf', { x, z }), foot };
  });
  const places = new Map<PackageId, { at: Vector3; turn: Quaternion; depth: number; layer: number }[]>();
  const up = new Vector3(0, 1, 0);
  let slot = 0;
  for (const level of levels) {
    for (const { x } of stands) {
      for (let index = 0; index < (level.slots ?? 0); index++, slot++) {
        const layer = slot % ids.length;
        const { package: usual } = products.get(ids[layer] as ProductId);
        // A package without a model yet lends its label to one that has one.
        const shape = models.includes(usual) ? usual : (models[slot % models.length] as PackageId);
        const { places: units, lean } = pack(slotSpace(level), packages.get(shape));
        const middle = x - level.w / 2 + ((index + 0.5) * level.w) / (level.slots ?? 1);
        const list = places.get(shape) ?? [];
        places.set(shape, list);
        units.forEach((unit, i) => {
          const turn = new Quaternion().setFromAxisAngle(up, (((i * 47 + slot * 13) % 9) - 4) * 0.008);
          turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -lean));
          list.push({ at: new Vector3(middle + unit.x, level.y + unit.y, z + level.front + unit.z), turn, depth: -unit.z / level.d, layer });
        });
      }
    }
  }

  const meshes = [...places].flatMap(([name, list]) => {
    const shape = shapes.get(name);
    const rows = createRows(list.length);
    list.forEach(({ at, turn, depth, layer }, i) => {
      rows.iPlace.setXYZW(i, at.x, at.y, at.z, 1);
      rows.iTurn.setXYZW(i, turn.x, turn.y, turn.z, turn.w);
      rows.iInks.setXYZW(i, inkNumber(i % 2 ? 'tomato' : 'bottle'), -1, -1, 0);
      rows.iLook.setXYZW(i, 0, 0, 1 - 0.7 * Math.min(1, depth), layer);
    });
    const [near] = shape.lods;
    if (!near) return [];
    const made = [createCopies(name, shapes, near.solid, rows, solid)];
    if (near.glass.count > 0) made.push(createCopies(`${name} glass`, shapes, near.glass, rows, glass));
    for (const mesh of made) {
      mesh.geometry.instanceCount = list.length;
      if (mesh.material === glass) mesh.renderOrder = 201;
      world.add(mesh);
    }
    return made;
  });

  // In the tiny picture that polished things mirror nobody misses them.
  const hook: PassHook = (_camera, pass) => meshes.forEach((mesh) => (mesh.visible = pass === 'eye'));
  passes.add(hook);

  return {
    camera: { pos: [x0 + 0.62, 1.52, z + 1.75], look: [x0 + 0.5, 1.1, z], fov: 50 },
    dispose() {
      passes.delete(hook);
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      for (const { solid: shelf, foot } of stands) {
        shelf.remove();
        foot.remove();
      }
      solid.dispose();
      glass.dispose();
      texture.dispose();
      shapes.dispose();
    },
  };
}
