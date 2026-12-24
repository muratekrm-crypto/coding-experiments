/**
 * What goes on whether anybody looks or not: the street, the light, the cat, next door. These never
 * take anybody away from anything, and none of them comes twice in a day. Together with the habits
 * they are why it is worth waiting ten minutes and doing nothing.
 */
import type { ActId } from '../acts.ts';
import type { Cond, Scene } from '../types.ts';

const hush: Cond = { all: [{ is: 'open' }, { is: 'engine', of: false }] };
const dry: Cond = { is: 'weather', of: ['sun', 'grey'] };
const since = (min: number): Cond => ({ is: 'silent', of: { min } });

/** One look out of the gate. The director leaves a good minute between two of them. */
const sight = (id: string, does: ActId, cond: readonly Cond[], who = does.split('.')[0]!): Scene => ({
  id, about: 'out there', rank: 'street', cast: [who], again: 'day',
  if: { all: [hush, ...cond] },
  steps: [{ name: 'goes by', does: [{ who, does, at: who === 'cat' ? 'cat' : 'street' }] }],
});

export const street: readonly Scene[] = [
  {
    id: 'the hammer', about: 'two doors down, and then the small one doesn\'t come', rank: 'street', cast: ['shop', 'sabri'], again: 'never',
    if: { all: [hush, { is: 'stage', of: 'work' }, { played: 'the farewell' }, since(12)] },
    steps: [
      { name: 'beats', does: [{ who: 'shop', does: 'shop.hammer' }], until: { any: [{ on: 'engine.started' }, { after: 10 }] }, then: [{ if: { on: 'engine.started' }, go: 'end' }] },
      { name: 'stops', quiet: true, does: [{ who: 'shop', does: 'shop.hammer stops' }], until: { any: [{ on: 'engine.started' }, { after: 5 }] } },
      { name: 'the small one', does: [{ who: 'shop', does: 'shop.small one' }] },
      { name: 'he looks up', does: [{ who: 'sabri', does: 'sabri.looks up', looks: 'street' }] },
    ],
  },
  {
    id: 'a ball', about: 'under the car, and the gate full of nobody', rank: 'street', cast: ['street'], again: 'never',
    if: { all: [hush, dry, { is: 'stage', of: ['talk', 'work'] }, { is: 'hour', of: { min: 11 } }, since(15)] },
    steps: [
      { name: 'rolls in', does: [{ who: 'street', does: 'street.ball' }], until: { any: [{ on: 'you.takes', is: { what: 'ball' } }, { on: 'engine.started' }, { after: 26 }] } },
      { name: 'gone', does: [{ who: 'street', does: 'street.ball gone' }] },
    ],
  },
  {
    id: 'the white coat', about: 'he stands behind his glass door', rank: 'own', cast: ['cengiz'], again: 'day',
    if: { all: [hush, { is: 'number', of: 1 }, { played: 'the farewell', within: 240 }, since(6)] },
    steps: [{ name: 'wipes', does: [{ who: 'cengiz', does: 'cengiz.wipes', at: 'across', looks: 'hands' }] }, { name: 'and in again', does: [{ who: 'cengiz', does: 'cengiz.goes in', at: 'across', looks: 'nothing' }] }],
  },
  {
    id: 'the white coat again', about: 'he reads your sign, and then his own', rank: 'own', cast: ['cengiz'], again: 'day',
    if: { all: [hush, dry, { is: 'number', of: { min: 2 } }, { played: 'the farewell', within: 240 }, since(6)] },
    steps: [{ name: 'reads', does: [{ who: 'cengiz', does: 'cengiz.looks', at: 'across', looks: 'street' }] }, { name: 'and in again', does: [{ who: 'cengiz', does: 'cengiz.goes in', at: 'across', looks: 'nothing' }] }],
  },
  sight('cat on the chair', 'cat.chair', [{ is: 'stage', of: ['talk', 'work'] }, since(9)]),
  sight('a lorry', 'street.lorry', [{ is: 'hour', of: { min: 9 } }, since(14)]),
  sight('two dogs', 'street.dogs', [since(16)]),
  sight('the square of sun', 'shop.sun', [{ is: 'weather', of: 'sun' }, { is: 'hour', of: [10, 11, 12] }, since(14)]),
  sight('forty-one', 'street.wrong way', [dry, since(18)]),
  sight('quinces', 'street.quinces', [dry, { is: 'stage', of: ['talk', 'work'] }, since(16)]),
  sight('cat, washing', 'cat.washes', [{ played: 'cat.chair' }, since(20)]),
  sight('two boys', 'street.boys', [dry, { is: 'hour', of: { min: 13 } }, since(14)]),
  sight('a wardrobe', 'street.handcart', [dry, { is: 'hour', of: { min: 12 } }, since(18)]),
  sight('a radio', 'street.radio', [since(24)]),
  sight('cat and pit', 'cat.watches', [{ is: 'stage', of: 'work' }, { played: 'cat.washes' }, since(18)]),
  sight('the sign', 'shop.squeak', [since(26)]),
  sight('dust', 'shop.dust', [{ is: 'weather', of: 'sun' }, since(30)]),
  sight('cat on the bonnet', 'cat.bonnet', [{ is: 'waiting' }, since(12)]),
  sight('rain on tin', 'rain.roof', [{ is: 'weather', of: 'rain' }, { played: 'the post hums' }, since(20)], 'street'),
  sight('a drip', 'shop.drip', [{ is: 'weather', of: 'rain' }, since(12)]),
  sight('the bucket', 'shop.bucket', [{ played: 'shop.drip' }, since(20)]),
  sight('it eases', 'rain.eases', [{ is: 'weather', of: 'rain' }, { is: 'hour', of: { min: 15 } }, { played: 'the farewell' }, since(12)], 'street'),
  {
    id: 'the cat jumps', about: 'somebody has turned a key', rank: 'street', cast: ['cat'], again: 'day', on: { on: 'engine.started' },
    if: { any: [{ played: 'cat.chair', within: 60 }, { played: 'cat.bonnet', within: 60 }, { played: 'cat.watches', within: 60 }] },
    steps: [{ name: 'gone', does: [{ who: 'cat', does: 'cat.jumps', at: 'cat' }] }],
  },
];
