/** One thing for every way in which the material can be drawn, on the pavement in front of the shop. */
import { Mesh, Quaternion, Vector3, type Object3D } from 'three';
import type { Ink } from '../../data/types';
import { MeshBuilder } from '../building/mesh';
import { inkNumber, NO_INK } from '../material/inks';
import type { Variant } from '../material/materials';
import { changeRows, createCopies, createRows, type Copies } from '../solids/copies';
import type { View } from '../view';
import type { Exhibit } from './exhibit';
import { createSkittles } from './skittles';

const Z = 1.75;
const BENCH = 0.46;

export function createVariants(view: View): Exhibit {
  const { materials, world, casters, solids } = view;
  const meshes: Mesh[] = [];
  const copies: Copies[] = [];
  const names: Exhibit['names'] = [];
  const name = (text: string, x: number) => names.push({ text, at: [x, 0.02, Z + 0.34] });
  const put = (mesh: Mesh, scene: Object3D, order = 0) => {
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    meshes.push(mesh);
  };

  // Plain meshes: a bench, and a sheet of paper that curls, so that one sees both of its sides.
  const [bench, shadow, sheet] = [new MeshBuilder(), new MeshBuilder(), new MeshBuilder()];
  const board = { x: [0.35, 3.05], y: [BENCH - 0.04, BENCH], z: [Z - 0.2, Z + 0.2], paint: { material: 'wood_oak' } } as const;
  const legs = [0.5, 2.9].map((x) => ({ x: [x - 0.02, x + 0.02], y: [0, BENCH - 0.04], z: [Z - 0.16, Z + 0.16], paint: { material: 'wood_paint_teal' } }) as const);
  for (const part of [board, ...legs]) {
    bench.bar(part);
    shadow.bar(part);
  }
  const STRIPS = 24;
  const [radius, middle] = [0.13, 0.75];
  for (let i = 0; i < STRIPS; i++) {
    const [from, to] = [i, i + 1].map((k) => 2.4 + (k / STRIPS) * 4.4) as [number, number];
    const at = (turn: number) => new Vector3(middle - Math.cos(turn) * radius, BENCH + 0.002, Z + Math.sin(turn) * radius);
    const along = at(to).sub(at(from));
    const width = along.length();
    sheet.panel({ at: at(from).toArray(), u: along.normalize().toArray(), v: [0, 1, 0], size: [width, 0.36], paint: { material: 'wallpaper', ink: 'paper', second: 'teal' } });
  }
  put(new Mesh(bench.build(), materials.get({})), world);
  put(new Mesh(shadow.build(), materials.get({ depth: true })), casters);
  put(new Mesh(sheet.build(), materials.get({ twoSided: true })), world);
  name('two sided', 0.6);

  /** Copies of a package, all that belongs to them, and their shadows. */
  function heap(shape: string, places: readonly (readonly [x: number, y: number, z: number])[], inks: readonly Ink[]): void {
    const { lods } = solids.shapes.get(shape);
    const [near, far] = [lods[0], lods.at(-1)];
    if (!near || !far) return;
    const rows = createRows(places.length);
    const turn = new Quaternion();
    places.forEach(([x, y, z], i) => {
      turn.setFromAxisAngle(new Vector3(0, 1, 0), i * 1.3);
      rows.iPlace.setXYZW(i, x, y, z, 1);
      rows.iTurn.setXYZW(i, turn.x, turn.y, turn.z, turn.w);
      rows.iInks.setXYZW(i, inkNumber(inks[i % inks.length] as Ink), NO_INK, NO_INK, 0);
    });
    const draw = (part: typeof near.solid, variant: Variant, scene: Object3D, order?: number) => {
      const mesh = createCopies(shape, solids.shapes, part, rows, materials.get({ instanced: true, ...variant }));
      mesh.geometry.instanceCount = places.length;
      put(mesh, scene, order);
      copies.push(mesh);
    };
    draw(near.solid, {}, world);
    if (near.glass.count > 0) draw(near.glass, { glass: true }, world, 201);
    draw(far.solid, { depth: true }, casters);
  }
  const { max, min } = solids.shapes.get('tin');
  const [wide, high] = [max.x - min.x + 0.002, max.y - min.y];
  const pyramid = [4, 3, 2, 1].flatMap((count, level) => Array.from({ length: count }, (_, i) => [1.45 + (i - (count - 1) / 2) * wide, BENCH + level * high, Z] as const));
  heap('tin', pyramid, ['tomato', 'mustard', 'teal']);
  name('instanced', 1.3);
  heap('glass_bottle', Array.from({ length: 8 }, (_, i) => [2.1 + (i % 4) * 0.14, BENCH, Z - 0.08 + Math.floor(i / 4) * 0.16] as const), ['bottle', 'coral']);
  name('instanced glass', 2.1);

  const carton = solids.add('carton', { x: 3.65, z: Z, heading: 0.35 });
  name('batched', 3.5);
  const door = solids.add('shop_door', { x: 4.9, z: Z }, { inks: ['teal'] });
  name('batched glass', 4.6);
  const skittles = createSkittles([
    { x: 6.2, z: Z, heading: -0.25, inks: ['sea', 'milk', 'navy'], pattern: 'cloth_stripe' },
    { x: 6.95, z: Z - 0.1, heading: 0, inks: ['mustard', 'cocoa', 'oak'], pattern: null },
    { x: 7.7, z: Z, heading: 0.3, inks: ['tomato', 'bottle', 'ink'], pattern: 'cloth_tartan' },
  ], view);
  name('skinned, one of them marked', 6.2);
  door.highlight(true);
  skittles.highlight(2);

  return {
    camera: { pos: [4.1, 1.35, 6.5], look: [4.1, 0.75, Z], fov: 52 },
    names,
    frame(time) {
      const open = 0.5 - 0.5 * Math.cos(time);
      for (const solid of [carton, door]) for (const { name: part, limits: [least, most] } of solid.shape.moving) solid.move(part, least + (most - least) * open);
      skittles.frame(time);
      view.touch(Z, 0.5);
    },
    dispose() {
      carton.remove();
      door.remove();
      skittles.dispose();
      for (const mesh of copies) changeRows(mesh, null);
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
    },
  };
}
