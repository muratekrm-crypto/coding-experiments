/** The table of materials as a texture: one row per material number, read once per vertex. */
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { grains, materials } from '../../data/index';
import type { MaterialSpec } from '../../data/types';
import { inkNumber, NO_INK } from './inks';

/** Columns of four numbers each. The order is known to `surfaceOf` in shaders/vertex.ts. */
export const TABLE_COLUMNS = 4;
/** Metres after which nobody sees a grain any more, unless the material says otherwise. */
const REACH = 5;
/** What a label keeps of its gloss, unless the material says otherwise. */
const SHEEN = 0.3;
const ROWS = 256;

/** How the shader treats the grain of a material. A drawing lies on skin: sixteen fields in one layer, one is chosen per piece. */
export const GRAIN = { plain: 0, pattern: 1, warmth: 2, drawing: 3 } as const;

export interface MaterialTable {
  readonly texture: DataTexture;
  /** Writes all rows anew. `change` is the way a look adjusts materials. */
  fill(change?: (spec: MaterialSpec) => MaterialSpec): void;
}

export function createTable(): MaterialTable {
  const data = new Float32Array(ROWS * TABLE_COLUMNS * 4);
  const texture = new DataTexture(data, TABLE_COLUMNS, ROWS, RGBAFormat, FloatType);
  texture.name = 'materials';
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;

  return {
    texture,
    fill(change = (spec) => spec) {
      for (const spec of materials.all) data.set(rowOf(change(spec)), spec.number * TABLE_COLUMNS * 4);
      texture.needsUpdate = true;
    },
  };
}

export function rowOf(spec: MaterialSpec): number[] {
  const layer = grains.indexOf(spec.grain);
  if (layer < 0) throw new Error(`${spec.id} wants the grain "${spec.grain}", which does not exist`);
  return [
    inkNumber(spec.ink), spec.second ? inkNumber(spec.second) : NO_INK, spec.roughness, spec.metal,
    spec.coat, spec.glow ?? 0, layer, grainKind(spec),
    1 / spec.grainSize, spec.grainStrength, spec.opacity ?? 1, 1 / (spec.grainReach ?? REACH),
    spec.sheen ?? SHEEN, 0, 0, 0,
  ];
}

function grainKind({ grain, second }: MaterialSpec): number {
  if (!second) return GRAIN.plain;
  return grain === 'skin' ? GRAIN.warmth : grain === 'mouth' ? GRAIN.drawing : GRAIN.pattern;
}
