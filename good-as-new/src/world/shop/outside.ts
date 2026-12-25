/**
 * The street, from the arch to the bend and the hills behind it. It comes after the shop, in pieces,
 * because nobody sees it before the shutter goes up.
 */
import { Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import type { Bunch } from '../render/bunch.ts';
import type { Daylight } from '../render/daylight.ts';
import { Sight } from '../render/detail.ts';
import type { SceneMaterial } from '../render/materials.ts';
import type { Model, Mould, PackPart } from '../render/model.ts';
import { Place } from '../render/place.ts';
import type { Regions } from '../render/regions.ts';
import type { Stage } from '../render/stage.ts';
import { gather } from './gather.ts';
import type { Gathered } from './gather.ts';
import { isDark } from './hours.ts';
import { streetLight } from './street-light.ts';

export const STREET_PACK = 'street_front';

/** How bright a lamp's glass is by day and when it is needed. Cengiz pays for his cross round the clock. */
const LAMPS: readonly (readonly [start: string, day: number, night: number])[] = [
  ['lamp:neon', 3, 7], ['lamp:rival', 1.4, 3.4], ['lamp:front', 0, 12], ['lamp:', 0, 2.6],
];
/** A wall and a board that are lit, and not panes. */
const SHEETS: ReadonlySet<string> = new Set(['glow:rival', 'glow:sign']);

/** What lies behind each other from the door is one mesh, so that whoever looks to the left doesn't draw the right. */
function groupOf({ name, geometry: { boundingBox }, matrix }: PackPart): string {
  const kind = name.split(/[-:]/)[0]!;
  if (['ground', 'front', 'far', 'tree', 'air'].includes(kind)) return kind;
  const { x, z } = boundingBox!.getCenter(new Vector3()).applyMatrix4(matrix);
  return `${z > 12 ? 'across' : 'ours'} ${x < -9.5 ? 'west' : x > 9.8 ? 'east' : ''}`;
}

export class Outside {
  readonly model: Model;
  readonly #stage: Stage;
  readonly #bunches: readonly Bunch[];
  readonly #lamps: readonly { readonly mesh: Mesh & { material: SceneMaterial }; readonly day: number; readonly night: number }[];
  readonly #homes: readonly Object3D[];

  static async build(stage: Stage, regions: Regions, mould: Mould): Promise<Outside> {
    return new Outside(stage, regions, await gather(mould, stage, groupOf, () => new Promise((again) => setTimeout(again, 8))));
  }

  private constructor(stage: Stage, regions: Regions, { model, groups }: Gathered) {
    this.#stage = stage;
    this.model = model;
    this.#bunches = [...groups.values()];
    for (const one of [...this.#bunches, model]) {
      stage.join(one, { still: true, mirrored: true });
      regions.put('street', one);
    }
    const shining = (start: string) => model.mould.pack.nodes.flatMap(({ name }) => {
      const mesh = name.startsWith(start) ? model.meshOf(name) as (Mesh & { material: SceneMaterial }) | null : null;
      return mesh === null ? [] : [{ name, mesh }];
    });
    this.#homes = shining('glow:').map(({ name, mesh }) => {
      mesh.material = stage.materials.set({ glow: SHEETS.has(name) ? 0.4 : 1.5 });
      return mesh;
    });
    this.#lamps = shining('lamp:').map(({ name, mesh }) => {
      mesh.material = stage.materials.set();
      const [, day, night] = LAMPS.find(([start]) => name.startsWith(start))!;
      return { mesh, day, night };
    });
    stage.outside.dispose();
    stage.outside = new Place('street', {
      low: [-60, -1, -60], high: [60, 40, 60], openAir: true, mirrorAt: [-0.2, 1.5, 7.2], mirrorBox: [[-14, 0, 5.2], [14, 12, 19.8]],
    }, streetLight());
  }

  set lit(light: Daylight) {
    const dark = isDark(light);
    for (const { mesh, day, night } of this.#lamps) mesh.material.glow = dark ? night : day;
    for (const home of this.#homes) home.visible = dark;
  }

  refine(): void {
    const { camera, quality, renderer } = this.#stage;
    const { height } = renderer.domElement;
    this.model.refine(camera, height, quality);
    const sight = new Sight(camera, height, quality);
    for (const bunch of this.#bunches) bunch.refine(sight);
  }
}
