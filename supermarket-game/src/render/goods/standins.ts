/**
 * Packages nobody has modelled yet: the nearest shape there is, pulled to the right size, under the name of the missing
 * one. As soon as the pack brings the real shape, it is used and nothing here runs.
 */
import { packages } from '../../data/index';
import type { PackageId } from '../../data/types';
import type { List, Pack } from '../pack';
import type { SolidsMeta } from '../solids/shapes';

/** Which modelled package comes closest. */
const NEAREST: Partial<Record<PackageId, PackageId>> = {
  tall_tin: 'tin', canister: 'tin', pot: 'tin', tub: 'tin', tube: 'tin',
  large_jar: 'small_jar', soda_bottle: 'glass_bottle', squeeze_bottle: 'glass_bottle',
  sweet_jar_bag: 'pillow_bag',
};
const BOX: PackageId = 'medium_box';

const PRINTED = 1;

/** Which packages the pack does not have, and a pack with something in their place. */
export function standIns({ blocks, meta }: Pack<SolidsMeta>): { missing: PackageId[]; pack: Pack<SolidsMeta> } {
  const missing = packages.all.map(({ id }) => id).filter((id) => !(id in meta.meshes));
  const lists: Record<string, number[]> = { position: [], normal: [], uv: [], mat: [], index: [] };
  const meshes: SolidsMeta['meshes'] = {};
  for (const id of missing) {
    const source = NEAREST[id] ?? BOX;
    const model = meta.meshes[source];
    if (!model) continue;
    const [from, to] = [packages.get(source), packages.get(id)];
    const scale = [to.w / from.w, to.h / from.h, to.d / from.d] as const;
    const shift = fitOf(source, id);
    const lods = model.lods.map(({ v: [first, count], i, glass = 0 }) => {
      const at = (lists['position'] as number[]).length / 3;
      const start = (lists['index'] as number[]).length;
      for (let n = first; n < first + count; n++) {
        const [px, py, pz] = [0, 1, 2].map((k) => ((blocks['position'] as List)[n * 3 + k] as number) * (scale[k] as number)) as [number, number, number];
        lists['position']?.push(px, py, pz);
        const normal = [0, 1, 2].map((k) => ((blocks['normal'] as List)[n * 4 + k] as number) / (scale[k] as number)) as [number, number, number];
        const size = Math.hypot(...normal) || 1;
        lists['normal']?.push(...normal.map((value) => Math.round((value / size) * 32767)), (blocks['normal'] as List)[n * 4 + 3] as number);
        const [u, v] = [(blocks['uv'] as List)[n * 2] as number, (blocks['uv'] as List)[n * 2 + 1] as number];
        const isPrinted = (((blocks['mat'] as List)[n * 4 + 3] as number) & PRINTED) !== 0;
        lists['uv']?.push(isPrinted ? shift(u) : u, v);
        for (let k = 0; k < 4; k++) lists['mat']?.push((blocks['mat'] as List)[n * 4 + k] as number);
      }
      for (let n = i[0]; n < i[0] + i[1]; n++) lists['index']?.push((blocks['index'] as List)[n] as number);
      return { v: [at, count] as [number, number], i: [start, i[1]] as [number, number], glass };
    });
    const bounds = model.bounds.map((corner) => corner.map((value, k) => value * (scale[k] as number))) as (typeof model)['bounds'];
    meshes[id] = { bounds, lods };
  }
  return {
    missing,
    pack: {
      kind: 'solids', name: 'stand-ins', meta: { meshes },
      blocks: {
        position: new Float32Array(lists['position'] as number[]), normal: new Int16Array(lists['normal'] as number[]), uv: new Float32Array(lists['uv'] as number[]),
        mat: new Uint8Array(lists['mat'] as number[]), index: new Uint32Array(lists['index'] as number[]),
      },
    },
  };
}

/** Where a label that was drawn for one package lies on the shape of another: its front stays the front. */
function fitOf(source: PackageId, target: PackageId): (u: number) => number {
  const [from, to] = [packages.get(source), packages.get(target)];
  if (from.label.map !== 'panels') return (u) => u;
  const corner = from.w / (from.w + from.d);
  // A label for the front alone ends there, and its edge goes on around the corner.
  const next = to.label.map === 'panels' ? to.w / (to.w + to.d) : 1;
  return (u) => (u <= corner ? (u / corner) * next : next + ((u - corner) / (1 - corner)) * (1 - next));
}
