/** Draws one plate from the registry. The same code in a worker and, if there is none, in the page. */
import { Kit } from './kit.ts';
import { pack, type Packed } from './pack.ts';
import { plateDef } from './registry.ts';
import { reliefMesh, type ReliefMesh } from './relief.ts';

export interface Job { n: number; id: string; v: Record<string, unknown>; scale: number; mesh: boolean }
export interface Drawn { plate: Packed; mesh?: ReliefMesh; /** Time taken by the drawing itself and by packing it, ms. */ took: [draw: number, pack: number] }

export function drawPlate(j: Job): Drawn {
  const d = plateDef(j.id); if (!d) throw new Error(`no plate ${j.id}`);
  const t0 = performance.now(), k = new Kit(d.w, d.h, j.scale, j.id); d.draw(k, j.v); const t1 = performance.now(), H = k.smooth(), plate = pack(k, H), mesh = j.mesh ? reliefMesh(H, plate.ink, plate.tw, plate.th, d.w, d.h) : null;
  return { plate, ...(mesh ? { mesh } : {}), took: [t1 - t0, performance.now() - t1] };
}
/** The buffers of a drawing, to hand them over instead of copying them. */
export const buffers = (d: Drawn): ArrayBuffer[] => [d.plate.ink, d.plate.key, d.plate.cut, d.plate.regions.map, ...(d.plate.soft ?? []), ...(d.mesh ? Object.values(d.mesh) as Uint8Array[] : [])].map(a => a.buffer as ArrayBuffer);
