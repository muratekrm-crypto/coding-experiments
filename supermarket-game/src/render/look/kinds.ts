/**
 * Materials that take light in a way of their own. A surface tells the shader only numbers, so its kind travels in front
 * of the point: `metal` runs from 0 to 1, and an even number is added to it.
 */
import type { MaterialSpec } from '../../data/types';

export const KIND = { cloth: 2, floor: 4, hair: 6, matt: 8, eye: 10, paint: 12, lamp: 14 } as const;

const KINDS: readonly (readonly [RegExp, number])[] = [
  [/^(cotton|wool|denim|cloth_|felt|fabric|canvas|fur_)/, KIND.cloth],
  [/^(wood_boards|wood_floor)$/, KIND.floor],
  [/^hair_/, KIND.hair],
  [/^(paper|card|plaster|wall_paint|wallpaper|newsprint|chalk|cork)/, KIND.matt],
  [/^eye$/, KIND.eye],
  [/^lamp_glass$/, KIND.lamp],
  [/^(enamel_|wood_paint_|plastic_)/, KIND.paint],
];

/** Wax on the boards; floor.ts takes some of the roughness away where feet have been, and solid.ts reads that as wear. */
export const FLOOR = { roughness: 0.5, coat: 0.02 } as const;
/** Below 0.5, or the socket no longer takes it for paint that comes off in chips. The shader gives it back what is missing. */
export const PAINT = { coat: 0.45 } as const;

export function material(spec: MaterialSpec): MaterialSpec {
  const kind = KINDS.find(([names]) => names.test(spec.id))?.[1];
  if (kind === undefined) return spec;
  const more = kind === KIND.floor ? FLOOR : spec.id.startsWith('wood_paint') ? { ...PAINT, grainStrength: 1, grainSize: 0.8, grainReach: 9 } : kind === KIND.cloth ? { grainStrength: 1, grainReach: 6 } : {};
  return { ...spec, ...more, metal: spec.metal + kind };
}
