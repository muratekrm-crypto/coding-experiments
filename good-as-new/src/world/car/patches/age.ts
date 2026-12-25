/**
 * What the weeks do to a patch. The rules keep how much life there is left and what has used it up; here that
 * becomes something one sees: water makes foam and rust, heat makes brown and then black, shaking lets go.
 */
import type { Limit, MaterialId, PatchState } from '../../../sim/index.ts';
import { clamp, mix, smooth } from '../sums.ts';
import type { Look } from './clay.ts';

const LIMITS: readonly Limit[] = ['heat', 'pressure', 'water', 'petrol', 'oil', 'shaking'];

export interface Age {
  /** How old it looks, 0 as it was put on, 1 at its end. Nobody waits for the last hour to see any of it. */
  readonly old: number;
  /** What did that, as shares of it. */
  readonly by: Readonly<Record<Limit, number>>;
  /** How hard it has set, for what does. */
  readonly hard: number;
  /** What ended it, and how far that end has got. */
  readonly gone: { readonly why: Limit; readonly t: number } | null;
  /** How dirty it was where it went. */
  readonly dirt: number;
}

const NOTHING = { heat: 0, pressure: 0, water: 0, petrol: 0, oil: 0, shaking: 0 } as const;
export const FRESH: Age = { old: 0, by: NOTHING, hard: 0, gone: null, dirt: 0 };

/** What has worn it most. */
export function worstOf(spent: Readonly<Record<Limit, number>>): Limit {
  return LIMITS.reduce((worst, one) => (spent[one] > spent[worst] ? one : worst), 'heat');
}

/** `ended`: how far its end has got, for whoever watches it. Whoever comes later finds it over. */
export function ageOf({ life, spent, hours, clean }: Pick<PatchState, 'life' | 'spent' | 'hours' | 'clean'>, sets: number | undefined, ended = 1): Age {
  const all = LIMITS.reduce((sum, one) => sum + spent[one], 0);
  const by = all <= 0 ? NOTHING : Object.fromEntries(LIMITS.map((one) => [one, spent[one] / all])) as Record<Limit, number>;
  return {
    old: clamp(1 - life) ** 0.72, by, hard: sets === undefined ? 0 : clamp(hours / sets),
    gone: life > 0 ? null : { why: worstOf(spent), t: ended }, dirt: 1 - clamp(clean),
  };
}

/** In so many steps something gets older before one's eyes. Finer ones nobody could tell apart. */
const STEPS = 14;

/** The same for two that look the same. */
export function lookOf({ old, by, hard, gone, dirt }: Age): string {
  return `${Math.round(old * STEPS)} ${LIMITS.map((one) => Math.round(by[one] * 4)).join('')} ${Math.round(hard * 6)} ${gone === null ? '-' : `${gone.why} ${Math.round(gone.t * 40)}`} ${Math.round(dirt * 6)}`;
}

/** What a thing is made of: fresh, a little old, and at its end. */
interface Colours {
  readonly fresh: Look;
  readonly old: Look;
  readonly burnt: Look;
  /** In the wet. */
  readonly wet?: Look;
}

const COLOURS: Readonly<Record<MaterialId, Colours>> = {
  tape: { fresh: ['vinyl', 'wire_blue'], old: ['vinyl', 'navy', 116], burnt: ['vinyl', 'charcoal', 150] },
  tube: { fresh: ['rubber', 'hose'], old: ['rubber', 'grey_dark', 96], burnt: ['rubber', 'soot', 80] },
  wire: { fresh: ['steel', 'zinc'], old: ['steel', 'grey_warm', 100], burnt: ['steel', 'purple', 120], wet: ['rust', 'rust'] },
  tie: { fresh: ['bakelite', 'cream'], old: ['bakelite', 'paper_yellow'], burnt: ['bakelite', 'brown', 150] },
  tights: { fresh: ['knit', 'brown'], old: ['knit', 'felt_brown', 110], burnt: ['bakelite', 'oil_black', 160] },
  rope: { fresh: ['rope', 'beige'], old: ['rope', 'grey_warm'], burnt: ['rope', 'soot'] },
  soap: { fresh: ['bakelite', 'plaster_green', 134], old: ['plaster', 'plaster_green'], burnt: ['plaster', 'chalk'], wet: ['bakelite', 'white', 150] },
  gum: { fresh: ['bakelite', 'pink', 141], old: ['bakelite', 'lip', 126], burnt: ['bakelite', 'brown', 165] },
  tin: { fresh: ['sheet', 'zinc'], old: ['sheet', 'grey_warm', 104], burnt: ['rust', 'rust'], wet: ['rust', 'rust_light'] },
  card: { fresh: ['cardboard', 'card'], old: ['cardboard', 'brown'], burnt: ['cardboard', 'soot'], wet: ['cardboard', 'walnut', 150] },
  foil: { fresh: ['foil', 'aluminium'], old: ['foil', 'grey_cool', 104], burnt: ['foil', 'grey_dark', 90] },
  egg: { fresh: ['porcelain', 'cream'], old: ['porcelain', 'paper_yellow', 104], burnt: ['porcelain', 'brown', 90] },
  putty: { fresh: ['plaster', 'grey_warm'], old: ['plaster', 'grey_cool'], burnt: ['plaster', 'grey_dark'] },
  honey: { fresh: ['lens', 'walnut'], old: ['bakelite', 'bakelite_brown', 150], burnt: ['bakelite', 'oil_black', 170] },
};

/** What it is made of by now. `where` from 0 to 1 says which bits are the first to look old. */
export function lookNow(stuff: MaterialId, { old, by, gone }: Age, where = 0.5): Look {
  const { fresh, old: aged, burnt, wet } = COLOURS[stuff] ?? COLOURS['putty']!;
  const at = old * 1.25 - where * 0.62;
  const charred = gone !== null && gone.why === 'heat' ? gone.t : 0;
  if (at * by.heat > 0.62 || charred > 0.25 + where * 0.6) return burnt;
  if (wet !== undefined && at * by.water > 0.3) return wet;
  return at > 0.16 ? aged : fresh;
}

/** How much hangs, slides or has let go, 0 to 1 and more once it is over. */
export const slackOf = ({ old, gone }: Age): number => 0.7 * smooth(0.12, 1, old) + (gone === null ? 0 : 0.5 * gone.t);

/** Dirt gathers wherever something sticks, and in every hollow. */
export const dirtOf = ({ old, dirt }: Age, sticky: number): number => clamp(0.35 * dirt + mix(0.35, 1, sticky) * 0.75 * old);

/** Oil on it, or water. */
export const wetOf = ({ old, by }: Age): number => clamp(old * (0.9 * by.oil + 0.5 * by.water + 0.3 * by.petrol));
