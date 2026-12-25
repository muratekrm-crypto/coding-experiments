/**
 * Somebody gets married at five. There are five tins behind her car, and she is the only one in the street
 * who doesn't know. Nobody tells her and nobody tells you: they turn to the wall, put a tray on the floor
 * or stand across the street with both arms in the air, and it is up to you whether you walk round the car.
 *
 * And at six they all come past. What her car does then is in the rules (`src/sim/day/convoy.ts`), and these
 * scenes only know what one sees of it from the gate.
 */
import type { ActId } from '../acts.ts';
import type { Cond, Doing, Scene, Step } from '../types.ts';
import { dead, goesDead } from './visit.ts';

const today: Cond = { is: 'feast' };
const raining: Cond = { is: 'weather', of: 'rain' };
const quiet: Cond = { is: 'engine', of: false };
const inHands: Cond = { is: 'stage', of: ['talk', 'work'] };
const free: Cond = { is: 'stage', of: ['none', 'done'] };
const out: Cond = { is: 'you', of: 'out' };
const silent = (min: number): Cond => ({ is: 'silent', of: { min } });
/** She stands in here, in the dress. */
const hers: Cond = { all: [today, { is: 'owner', of: 'bride' }, { is: 'near' }] };
const tins: Cond = { is: 'behind', of: 'tins' };
const shown: Cond = { played: 'she sees them', day: 'today' };
const stamped: Cond = { played: 'bride.stamped', day: 'today' };
const paid = (min: number, max = Infinity): Cond => ({ lately: 'job.handed', within: 90, where: { paid: { min, max } } });
/** Four things stop a street, and this is one of them. */
const coming: Cond = { is: 'convoy', of: 'due' };

const SIGHTS = ['cat.tink', 'street.both arms', 'cengiz.whitest', 'cat.dress', 'street.one metre'] as const satisfies readonly ActId[];
/** What the street does when a bride stands in number fourteen. One thing after the other, and none of it is for you. */
const sight = (id: string, does: (typeof SIGHTS)[number], who: string, at: Doing['at'], ...more: readonly Cond[]): Scene => ({
  id, about: 'a bride stands in number fourteen', rank: 'own', cast: [who], again: 'never',
  if: { all: [hers, inHands, quiet, ...more, ...SIGHTS.map((one): Cond => ({ not: { played: one, within: 24 } }))] },
  steps: [{ name: 'does it', does: [{ who, does, ...(at && { at }), looks: 'bride' }] }],
});

const tray: readonly Step[] = [
  { name: 'comes', does: [{ who: 'seref', does: 'seref.stops', at: 'tail', with: 'tray', looks: 'car' }] },
  { name: 'out there', does: [{ who: 'street', does: 'street.apron' }] },
  { name: 'again', does: [{ who: 'seref', does: 'seref.passport', at: 'bench', with: 'glass', looks: 'nothing' }], until: { any: [{ on: 'job.handed' }, { after: 7 }] } },
  { name: 'goes', does: [{ who: 'seref', does: 'seref.goes', at: 'away' }] },
];

/** Into the car with all of it, and off, if it goes. */
const off = (says: NonNullable<Doing['says']>, only?: Cond): readonly Step[] => [
  { name: 'in', does: [
    { who: 'bride', does: 'bride.folds in', at: 'seat', looks: 'you' },
    { who: 'bride', does: 'bride.folds in', at: 'seat', looks: 'you', says, ...(only && { if: only }) },
    { who: 'bride', does: 'any.tries it', at: 'seat', looks: 'hands', if: dead('owner') },
    { who: 'sabri', does: 'sabri.goodbye', at: 'his wing', looks: 'car' },
    { who: 'sabri', does: 'sabri.goodbye anyway', at: 'his wing', looks: 'car', if: dead('owner') },
  ] },
  { name: 'goes', does: [
    { who: 'bride', does: 'bride.off', at: 'street', looks: 'street' },
    { who: 'father', does: 'father.off', at: 'street', looks: 'you' },
    { who: 'father', does: 'father.goes along', at: 'street', looks: 'floor', if: dead('owner') },
    ...goesDead('owner'),
  ] },
  { name: 'the road', quiet: true, does: [
    { who: 'street', does: 'street.takes' },
    { who: 'street', does: 'street.takes noise', if: { is: 'last', of: ['squeals', 'whines'] } },
    { who: 'street', does: 'street.takes limp', if: { is: 'last', of: 'limps' } },
    { who: 'street', does: 'street.takes tins', if: tins },
    { who: 'street', does: 'street.silence', if: dead('owner') },
  ] },
];

export const bride: readonly Scene[] = [
  // ---- Half past two ------------------------------------------------------------------------------
  {
    id: 'a wedding', about: 'one hears it from the corner on, and then nothing, and then she gets out', rank: 'visit', cast: ['comer', 'father', 'sabri', 'street'], again: 'never', keeps: 120, tells: 'coming',
    on: { on: 'day.arrives', is: { who: 'bride', how: 'wheels', why: 'plan' } }, if: today,
    steps: [
      { name: 'from the corner on', does: [{ who: 'street', does: 'street.wedding' }, { who: 'sabri', does: 'sabri.looks up', looks: 'street' }] },
      { name: 'it stands', quiet: true, does: [{ who: 'street', does: 'street.wedding stops' }, { who: 'street', does: 'street.wedding stops, rain', if: raining }] },
      { name: 'in white', does: [{ who: 'comer', does: 'bride.steps out', at: 'gate', looks: 'floor' }, { who: 'comer', does: 'bride.steps out, rain', at: 'gate', looks: 'floor', if: raining }] },
      { name: 'and in the back', quiet: true, does: [{ who: 'father', does: 'father.sits', at: 'back seat', looks: 'nothing' }], then: [{ if: { not: free }, go: 'end' }] },
      { name: 'in', order: 'greet', does: [{ who: 'comer', does: 'any.nods', at: 'your side' }] },
    ],
  },

  // ---- What hangs behind it -----------------------------------------------------------------------
  {
    id: 'once round the car', about: 'he goes round every car once', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'never',
    if: { all: [hers, inHands, tins, quiet, { not: shown }, silent(3)] },
    meanwhile: [{ when: { any: [{ on: 'said', is: { who: 'bride', line: 'answer.mine' } }, { on: 'job.left' }, { on: 'job.handed' }] }, go: 'end' }],
    steps: [
      { name: 'the wall', quiet: true, does: [{ who: 'sabri', does: 'sabri.to the wall', at: 'his bench', looks: 'nothing' }] },
      { name: 'and once more', does: [{ who: 'sabri', does: 'sabri.back to the wall', at: 'his bench', looks: 'nothing' }] },
      { name: 'the rag', does: [{ who: 'sabri', does: 'sabri.eyes', at: 'stool', with: 'rag', looks: 'nothing' }] },
    ],
  },
  { id: 'the tray on the floor', about: 'he has to go out again for a moment', rank: 'visit', cast: ['seref'], again: 'never', on: { on: 'job.tea' }, if: { all: [hers, tins, { not: { played: 'five glasses, and nobody has called' } }] }, keeps: 20, tells: 'tea', steps: tray },
  {
    id: 'five glasses, and nobody has called', about: 'he comes round at this time, and has to go out again for a moment', rank: 'visit', cast: ['seref'], again: 'never',
    if: { all: [hers, inHands, tins, quiet, { not: { is: 'tea' } }, { not: { played: 'the tray on the floor' } }, { played: 'once round the car' }, { is: 'idle', of: { min: 4 } }, silent(9)] }, steps: tray,
  },
  {
    id: 'she sees them', about: 'you have asked whose they are', rank: 'visit', cast: ['father'], again: 'never', on: { on: 'said', is: { who: 'bride', line: 'answer.mine' } }, if: { all: [today, tins] },
    steps: [{ name: 'he winds the window down', does: [{ who: 'father', does: 'father.laughs', at: 'back seat', looks: 'bride' }] }],
  },
  {
    id: 'nothing at all', about: 'now he needn\'t stand at the wall for it', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never', on: { on: 'said', is: { who: 'bride', line: 'claim.relieved' } }, if: { all: [today, shown] }, keeps: 20,
    steps: [{ name: 'sits down', does: [{ who: 'sabri', does: 'sabri.laughs', at: 'stool', looks: 'bride' }] }],
  },
  {
    id: 'he reads lips', about: 'you have named her a part', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never',
    on: { on: 'job.claimed', is: { who: 'bride', action: ['replace', 'mend', 'adjust', 'clean'] } },
    // The hose is another matter, and he has smelled it himself.
    if: { all: [today, tins, { played: 'once round the car' }, { not: { lately: 'job.claimed', within: 2, where: { part: ['hose', 'coolant'] } } }] },
    steps: [{ name: 'looks', quiet: true, does: [{ who: 'sabri', does: 'sabri.left over', at: 'stool', looks: 'you' }] }],
  },

  sight('tink', 'cat.tink', 'cat', 'cat', tins, silent(5)),
  sight('with both arms', 'street.both arms', 'street', 'street', { played: 'cat.tink' }, silent(6)),
  sight('two in white', 'cengiz.whitest', 'cengiz', 'across', { is: 'stage', of: 'work' }, silent(8)),
  sight('under the hem', 'cat.dress', 'cat', 'cat', { any: [{ played: 'cat.tink' }, { not: tins }] }, { is: 'stage', of: 'work' }, silent(10)),
  sight('the same metre', 'street.one metre', 'street', 'street', silent(9)),

  // ---- What she has to show -----------------------------------------------------------------------
  {
    id: 'the ring', about: 'she holds it up to the lamp', rank: 'own', cast: ['bride', 'sabri'], needs: ['bride', 'sabri'], again: 'never',
    if: { all: [hers, inHands, quiet, { any: [{ played: 'bride.bus' }, { is: 'stage', of: 'work' }] }, silent(8)] },
    steps: [
      { name: 'the light', does: [{ who: 'bride', does: 'bride.ring', at: 'your side', looks: 'lamp' }, { who: 'sabri', does: 'sabri.looks up', looks: 'bride' }] },
      { name: 'his pocket', quiet: true, does: [{ who: 'sabri', does: 'sabri.pocket', at: 'his wing', looks: 'bride' }], until: { any: [{ on: 'engine.started' }, { on: 'job.handed' }, { after: 8 }] } },
    ],
  },
  {
    id: 'the glove', about: 'white, and it has been in your hand', rank: 'visit', cast: ['bride'], again: 'never', on: { on: 'job.glove', is: { who: 'bride', black: true } }, if: today, keeps: 20,
    steps: [{ name: 'looks at it', does: [{ who: 'bride', does: 'bride.stamped', with: 'glove', looks: 'glove', says: 'bride.glove.1' }] }],
  },
  {
    id: 'the rag', about: 'you have wiped them first, and she has seen it', rank: 'visit', cast: ['bride'], again: 'never', on: { on: 'job.glove', is: { who: 'bride', wiped: true } }, if: today, keeps: 20,
    steps: [{ name: 'looks at it', does: [{ who: 'bride', does: 'bride.unstamped', with: 'glove', looks: 'glove', says: 'bride.glove.2' }] }],
  },

  // ---- Going --------------------------------------------------------------------------------------
  {
    id: 'in with all of it', about: 'you have said it, and it is late', rank: 'visit', cast: ['bride', 'father', 'sabri', 'street'], again: 'never', keeps: 60, tells: 'goodbye', on: { on: 'job.handed', is: { who: 'bride' } }, if: today,
    steps: [
      { name: 'say it', does: [{ who: 'bride', does: 'any.comes back', at: 'your side', looks: 'you', if: { not: { here: 'bride' } } }], until: { any: [{ on: 'job.left' }, { still: 1.5 }] },
        then: [{ if: paid(1), go: 'pinholes' }, { if: { lately: 'said', within: 30, where: { who: 'bride', line: 'hand.pays' } }, go: 'how it sits' }, { go: 'one more thing' }] },
      // Nobody says anything about it.
      { name: 'pinholes', quiet: true, does: [
        { who: 'bride', does: 'bride.six holes', looks: 'hands' },
        { who: 'bride', does: 'bride.few holes', looks: 'hands', if: paid(1, 60) },
        { who: 'bride', does: 'bride.many holes', looks: 'hands', if: paid(200) },
      ], then: 'one more thing' },
      { name: 'how it sits', does: [{ who: 'bride', does: 'bride.looks at it', at: 'you', looks: 'you' }] },
      { name: 'one more thing', does: [{ who: 'bride', does: 'any.says', at: 'roof', looks: 'you', says: 'bride.talks.4', if: { all: [{ played: 'bride.bus', day: 'today' }, { not: dead('owner') }] } }] },
      ...off(['bride.leaves.1', 'bride.leaves.2']),
      { name: 'chalk', does: [{ who: 'sabri', does: 'sabri.plate, happy', at: 'post', with: 'chalk' }] },
      { name: 'the pin', does: [{ who: 'sabri', does: 'sabri.pin', at: 'you', looks: 'you', if: { played: 'bride.looks at it', day: 'today' } }] },
    ],
  },
  {
    id: 'it is four', about: 'at five she gets married, with this car or without', rank: 'visit', cast: ['bride', 'father', 'sabri', 'street'], again: 'never', keeps: 60, tells: 'goodbye', on: { on: 'job.left', is: { who: 'bride' } },
    if: { all: [today, { not: { lately: 'job.handed', within: 30 } }] },
    steps: [
      { name: 'the clock', does: [{ who: 'bride', does: 'bride.four', looks: 'you' }, { who: 'sabri', does: 'sabri.sorry', looks: 'hands' }] },
      ...off('bride.leaves.3', { is: 'hour', of: { min: 16 } }),
    ],
  },

  {
    id: 'she goes on foot', about: 'it is four, and her car lies on your cloth', rank: 'own', cast: ['father', 'sabri'], again: 'never', on: { on: 'day.overnight', is: { who: 'bride', stays: true } }, keeps: 30,
    steps: [
      { name: 'she goes', until: { any: [{ on: 'does', is: { does: 'bride.leaves key' } }, { after: 15 }] } },
      { name: 'and he goes', does: [{ who: 'father', does: 'father.goes along', at: 'street', looks: 'floor' }, { who: 'sabri', does: 'sabri.sorry', looks: 'hands' }] },
    ],
  },

  {
    id: 'a hand on the chain', about: 'you shut, and she has to go anyway', rank: 'visit', cast: ['bride'], again: 5, on: { on: 'you.pulls' }, if: { all: [hers, inHands] }, keeps: 10,
    steps: [{ name: 'the next one, please', order: 'send off', does: [{ who: 'bride', does: 'bride.nods', looks: 'you' }] }],
  },

  // ---- Six o'clock --------------------------------------------------------------------------------
  {
    // Whoever has a hand on the chain already, or somebody else's car over the pit. But she can't come past before she has gone.
    id: 'from far off', about: 'she has said six', rank: 'start', cast: ['street'], again: 'day',
    if: { all: [{ is: 'open' }, coming, { not: { here: 'bride' } }, { not: { played: 'street.hooting', day: 'today' } }, { not: { is: 'stage', of: 'haggle' } }, { any: [{ is: 'pulls', of: { min: 1 } }, { is: 'hour', of: { min: 18 } }] }] },
    steps: [{ name: 'hoots', does: [{ who: 'street', does: 'street.hooting' }] }],
  },
  {
    id: 'they come past elsewhere', about: 'nobody goes by a car that stands in pieces', rank: 'own', cast: ['street'], again: 'never',
    if: { all: [{ is: 'open' }, { played: 'bride.leaves key', day: 'today' }, { is: 'hour', of: { min: 18 } }, { not: { played: 'street.hooting, far', day: 'today' } }] },
    steps: [{ name: 'far off', quiet: true, does: [{ who: 'street', does: 'street.hooting, far' }] }],
  },
  {
    id: 'they all come past', about: 'nineteen cars at walking pace, and one of them has been in here', rank: 'start', cast: ['sabri', 'street', 'bride', 'father'], again: 'day', on: { on: 'does', is: { does: 'street.hooting' } }, if: { is: 'open' }, keeps: 60,
    steps: [
      // He means it: until they are round the corner nobody gives anybody a key.
      { name: 'one finger', order: 'convoy', quiet: true, does: [
        { who: 'sabri', does: 'sabri.back from Vahit', at: 'post', if: { not: { here: 'sabri' } } },
        { who: 'sabri', does: 'sabri.one finger', at: 'post', looks: 'street', if: { here: 'sabri' } },
      ], until: { any: [{ all: [{ on: 'convoy.passed' }, { after: 7 }] }, { after: 10 }] }, then: [{ if: { is: 'convoy', of: 'runs' }, go: 'round the corner' }, { if: { is: 'convoy', of: ['steams', 'stands'] }, go: 'without a sound' }, { go: 'end' }] },

      { name: 'round the corner', does: [{ who: 'street', does: 'street.convoy' }, { who: 'street', does: 'street.convoy, tins', if: tins }] },
      // Somebody has to do it, and she does it very well.
      { name: 'out of the window', does: [
        { who: 'father', does: 'father.waves', at: 'street', with: 'handkerchief', looks: 'you' },
        { who: 'bride', does: 'bride.hangs out', at: 'street', looks: 'you', says: 'bride.passes.1', if: { all: [shown, { not: tins }] } },
      ] },
      { name: 'she waves', quiet: true, does: [{ who: 'bride', does: 'bride.waves', at: 'street', looks: 'you' }, { who: 'bride', does: 'bride.waves, stamped', at: 'street', with: 'glove', looks: 'you', if: stamped }] },
      { name: 'over the roof', does: [{ who: 'bride', does: 'bride.throws', at: 'street', with: 'bouquet', looks: 'nothing' }] },
      { name: 'and are gone', does: [{ who: 'street', does: 'street.convoy goes' }] },
      { name: 'picks it up', does: [{ who: 'sabri', does: 'sabri.picks up', at: 'outside', with: 'bouquet', looks: 'street' }] },
      { name: 'where to', does: [{ who: 'sabri', does: 'sabri.no vase', at: 'bench', with: 'bouquet', looks: 'bouquet' }] },
      { name: 'there', quiet: true, does: [{ who: 'sabri', does: 'sabri.lays flowers', at: 'tarp', looks: 'nothing' }], until: { any: [{ on: 'you.pulls' }, { on: 'day.arrives' }, { after: 18 }] }, then: 'end' },

      { name: 'without a sound', quiet: true, does: [{ who: 'street', does: 'street.convoy, nothing' }, { who: 'street', does: 'street.convoy, steam', if: { is: 'convoy', of: 'steams' } }] },
      { name: 'two gloves', quiet: true, does: [
        { who: 'bride', does: 'bride.pushes', at: 'street', looks: 'floor' },
        { who: 'bride', does: 'bride.pushes, stamped', at: 'street', looks: 'floor', if: stamped },
        { who: 'father', does: 'father.wheel', at: 'street', looks: 'street' },
      ], then: [{ if: { is: 'flowers', of: 'morning' }, go: 'you had said so' }, { go: 'one step' }] },
      { name: 'you had said so', does: [{ who: 'bride', does: 'bride.laughs', at: 'street', looks: 'you', says: 'bride.passes.2' }], then: 'a boot lid' },
      { name: 'one step', quiet: true, does: [{ who: 'bride', does: 'bride.looks over', at: 'street', looks: 'you' }] },
      // There is room on it for more than two hands. Nobody says so.
      { name: 'a boot lid', does: [{ who: 'sabri', does: 'sabri.pushes too', at: 'away', looks: 'nothing' }], until: { any: [out, { on: 'you.leaves' }, { on: 'you.pulls' }, { after: 9 }] }, then: [{ if: out, go: 'four hands' }, { go: 'to the corner' }] },
      { name: 'four hands', does: [{ who: 'bride', does: 'bride.makes room, dry', at: 'street', looks: 'floor' }, { who: 'bride', does: 'bride.makes room', at: 'street', looks: 'floor', if: raining }] },
      { name: 'to the corner', quiet: true, does: [{ who: 'street', does: 'street.convoy goes, on foot' }] },
      { name: 'he is back', does: [{ who: 'sabri', does: 'sabri.back from the corner', at: 'stool', looks: 'hands' }] },
      { name: 'the other car', quiet: true, does: [{ who: 'sabri', does: 'sabri.asks tarp', at: 'tarp', looks: 'nothing' }, { who: 'sabri', does: 'sabri.pushes tarp', at: 'tarp', looks: 'floor', if: { played: 'sabri.asks tarp', day: 'before' } }], until: { any: [{ on: 'you.pulls' }, { on: 'day.arrives' }, { after: 11 }] } },
    ],
  },
  {
    id: 'flowers in the morning', about: 'she had no hand free for it yesterday', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never', on: { on: 'day.began' }, if: { is: 'flowers', of: 'morning' }, keeps: 120,
    steps: [
      { name: 'picks it up', does: [{ who: 'sabri', does: 'sabri.picks up', at: 'outside', with: 'bouquet', looks: 'street' }] },
      { name: 'where to', does: [{ who: 'sabri', does: 'sabri.no vase', at: 'bench', with: 'bouquet', looks: 'bouquet' }] },
      { name: 'there', quiet: true, does: [{ who: 'sabri', does: 'sabri.lays flowers', at: 'tarp', looks: 'nothing' }], until: { any: [{ on: 'day.arrives' }, { after: 14 }] } },
    ],
  },
];
