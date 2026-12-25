/** Whether one could tell two cars apart. */
import type { BufferGeometry, Mesh, Object3D, ShaderMaterial } from 'three';
import type { CarRun } from '../../src/sim/index.ts';
import type { CarView } from '../../src/world/car/view.ts';
import { frame } from '../car-view/lab.ts';
import type { Seen } from '../car-view/lab.ts';

/** Pictures without the car in them. */
const AWAY = 25;

/** How finely something is drawn hangs on what one saw before. So everybody looks away for a moment. */
export function settle(seen: Seen, run: CarRun): void {
  const { camera } = seen.stage;
  for (let i = 0; i <= AWAY; i++) {
    if (i === 0 || i === AWAY) camera.rotateY(Math.PI);
    camera.updateMatrixWorld();
    frame(seen, run, 0);
  }
}

export type Numbers = ArrayLike<number>;

/** Everything there is to see of a car, as numbers: where, in which shape and paint, lit by what, under which plate. */
export function all(view: CarView): Map<string, Numbers> {
  const seen = new Map<string, Numbers>();
  view.root.updateMatrixWorld(true);
  const look = (object: Object3D, path: string): void => {
    seen.set(`${path} is there`, [object.visible ? 1 : 0]);
    if (!object.visible) return;
    seen.set(`${path} stands`, object.matrixWorld.elements.slice());
    const { geometry, material } = object as Partial<Mesh<BufferGeometry, ShaderMaterial>>;
    // What no triangle uses may be as it likes: a crust that isn't there keeps the shape it had.
    const { index = null, attributes = {}, drawRange } = geometry ?? {};
    const corners = index === null ? null : index.array.slice(0, Number.isFinite(drawRange!.count) ? drawRange!.count : index.count);
    for (const [name, { array, itemSize }] of Object.entries(attributes) as [string, { array: Numbers; itemSize: number }][]) {
      const drawn = corners === null ? Float32Array.from(array) : new Float32Array(corners.length * itemSize);
      corners?.forEach((corner, i) => { for (let k = 0; k < itemSize; k++) drawn[i * itemSize + k] = array[corner * itemSize + k]!; });
      seen.set(`${path} ${name}`, drawn);
    }
    for (const [name, { value }] of Object.entries(material?.uniforms ?? {})) if (typeof value === 'number') seen.set(`${path} ${name}`, [value]);
    // Whatever was away for a while hangs behind the others afterwards. One doesn't see that.
    let nameless = 0;
    for (const child of object.children) look(child, `${path}/${child.name || nameless++}`);
  };
  look(view.root, '');
  return seen;
}

/** The first thing by which one could tell them apart. */
export function differs(one: Map<string, Numbers>, other: Map<string, Numbers>): string | null {
  for (const name of new Set([...one.keys(), ...other.keys()])) {
    const [a, b] = [one.get(name), other.get(name)];
    if (a === undefined || b === undefined || a.length !== b.length) return `${name}: ${a?.length} and ${b?.length}`;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 1e-5) return `${name}[${i}]: ${a[i]} and ${b[i]}`;
  }
  return null;
}
