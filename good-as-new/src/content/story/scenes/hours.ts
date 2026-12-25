/**
 * The hours between. Nobody has to live through them, so the clock on the wall goes on by itself, but
 * whoever was here at half past nine and is still here at half past two has seen something meanwhile:
 * the street, the light on the floor, and what an old man eats and out of what. How late it is one can
 * tell from each of the three. Another part of the day is another scene, and none of them comes twice.
 */
import type { ActId } from '../acts.ts';
import type { Cond, Doing, Scene } from '../types.ts';

/** Whoever goes says goodbye first, and that may take a moment to begin. The clock has jumped to the next one already. */
const goodbye: Cond = { any: [
  { all: [{ lately: 'job.handed', within: 30 }, { not: { played: 'the farewell', within: 30 } }] },
  { lately: 'job.left', within: 2 },
] };
/** In the evening the day goes by in its own way (`the last car has gone`). */
const day: Cond = { all: [{ is: 'open' }, { not: goodbye }, { any: [{ is: 'waiting' }, { is: 'near' }, { is: 'empty', of: false }] }, { not: { played: 'the last car has gone', day: 'today' } }] };
const rain: Cond = { is: 'weather', of: 'rain' };
const dry: Cond = { not: rain };

const go = (id: string, about: string, when: readonly Cond[], out: readonly ActId[], light: readonly ActId[], eats: Doing['does']): Scene => ({
  id, about, rank: 'visit', cast: ['shop', 'street', 'sabri'], again: 'never', on: { on: 'hours' }, if: { all: [day, ...when] }, keeps: 40, tells: 'the hours',
  steps: [
    { name: 'the street', does: out.map((does) => ({ who: does.split('.')[0]!, does, at: 'street' })) },
    { name: 'the light', does: light.map((does) => ({ who: 'shop', does })) },
    { name: 'he eats', does: [{ who: 'sabri', does: eats, at: 'stool', looks: 'hands' }] },
  ],
});
const from = (min: number, max = 24): Cond => ({ is: 'hour', of: { min, max } });

export const hours: readonly Scene[] = [
  go('noon', 'half the shutters are half down', [dry, from(12, 13)], ['street.noon'], ['shop.grey light', 'shop.noon'], 'sabri.beans'),
  go('still morning', 'the pavement is wet, and then it is not', [dry, from(8, 12)], ['street.pavement'], ['shop.grey light', 'shop.stove'], 'sabri.simit'),
  go('after noon', 'the shade is on the other side now', [dry, from(12, 17)], ['street.up again', 'street.siesta'], ['shop.grey light', 'shop.climbs'], 'sabri.melon'),
  go('late', 'children, and long shadows', [dry, from(15)], ['street.school'], ['shop.dark corners', 'shop.long shadow'], 'sabri.bread'),
  go('noon, in the rain', 'one umbrella for three', [rain, from(8, 14)], ['street.umbrella'], ['shop.plop'], 'sabri.soup'),
  go('after noon, in the rain', 'the gutter is as wide as a step', [rain, from(12)], ['street.gutter'], ['shop.plink'], 'sabri.egg'),
];
