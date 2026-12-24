/**
 * Between the last car and the shutter, and the weeks after it. He gives you the rod. He goes over to
 * the car nobody asks about, raps twice, and waits: that is what the two raps are for, on every other
 * wing as well, and nobody will ever say so.
 */
import type { Cond, Doing, Scene } from '../types.ts';

/** The last car has gone, or it is so late that whoever still sits there goes home on foot. */
const over: Cond = { all: [{ is: 'open' }, { any: [{ all: [{ is: 'empty' }, { is: 'stage', of: ['none', 'done'] }, { not: { is: 'waiting' } }] }, { is: 'hour', of: { min: 19 } }] }] };
const wet: Cond = { is: 'weather', of: 'rain' };
const today = (one: 'new' | 'holds' | 'more' | 'free' | 'tape' | 'new over tape' | 'dear' | 'own' | 'denied' | 'settled' | 'left'): Cond => ({ is: 'today', of: one });

export const evening: readonly Scene[] = [
  {
    id: 'the last car has gone', about: 'a word, two raps for the one that never answers, and a rod', rank: 'visit', cast: ['sabri', 'shop', 'owner'], needs: ['sabri'], again: 'day', if: over,
    // Whoever pulls the shutter down now gets everything that hasn't been given, and quickly.
    meanwhile: [{ when: { all: [{ is: 'pulls', of: { min: 1 } }, { is: 'number', of: 1 }, { not: { played: 'sabri.gives rod' } }] }, go: 'the rod' }],
    steps: [
      { name: 'home on foot', does: [{ who: 'owner', does: 'any.walks home', at: 'gate', looks: 'street', if: { is: 'near' } }] },
      { name: 'sits', does: [{ who: 'sabri', does: 'sabri.sits down', at: 'stool' }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { still: 4 }] }, then: [{ if: { is: 'hour', of: { min: 17 } }, go: 'flat light' }, { go: 'nobody else' }] },
      // The rest of the day goes by at once. Nobody has to stand there and watch it.
      { name: 'nobody else', order: 'rest', quiet: true, does: [{ who: 'shop', does: 'shop.afternoon' }, { who: 'shop', does: 'shop.wet afternoon', if: wet }] },
      { name: 'flat light', does: [{ who: 'shop', does: 'shop.evening' }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { on: 'you.asks' }, { still: 4 }] } },
      {
        name: 'a word', does: [
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'nothing', says: ['sabri.plain.2', 'sabri.plain.8', 'sabri.plain.9', 'sabri.plain.5'] },
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'street', says: 'sabri.evening.1', if: { all: [today('new'), { is: 'last', of: ['squeals', 'whines', 'limps'] }] } },
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'you', says: 'sabri.evening.5', if: today('dear') },
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'you', says: 'sabri.evening.3', if: today('free') },
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'you', says: 'sabri.evening.2', if: today('holds') },
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'street', says: 'sabri.evening.4', if: { all: [today('new over tape'), { not: wet }] } },
        ],
      },
      { name: 'and nothing after it', quiet: true, does: [
        { who: 'sabri', does: 'sabri.cold tea', at: 'stool', with: 'glass' },
        { who: 'sabri', does: 'sabri.closer', at: 'stool', looks: 'nothing', if: { any: [today('holds'), today('own')] } },
        { who: 'sabri', does: 'sabri.turns away', at: 'stool', with: 'newspaper', if: today('new over tape') },
      ], then: [{ if: { is: 'number', of: 1 }, go: 'the rod' }, { go: 'the tarpaulin' }] },
      { name: 'the rod', does: [{ who: 'sabri', does: 'sabri.gives rod', at: 'you', with: 'rod', looks: 'you' }] },
      { name: 'how one holds it', does: [{ who: 'sabri', does: 'sabri.shows rod', at: 'you', with: 'rod', looks: 'nothing', says: 'sabri.hands.1' }], then: [{ if: { is: 'pulls', of: { min: 1 } }, go: 'end' }] },
      { name: 'the tarpaulin', quiet: true, does: [{ who: 'sabri', does: 'sabri.asks tarp', at: 'tarp', looks: 'nothing' }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { on: 'day.arrives' }, { after: 11 }] }, then: [{ if: { any: [{ is: 'pulls', of: { min: 1 } }, { is: 'number', of: { min: 2 } }] }, go: 'end' }] },
      { name: 'the chain', does: [{ who: 'sabri', does: 'sabri.gives chain', at: 'chain', looks: 'you' }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { on: 'day.arrives' }, { after: 14 }] } },
      { name: 'home', does: [{ who: 'sabri', does: 'sabri.goes home', at: 'gate', with: 'jacket' }] },
    ],
  },
  {
    id: 'still open', about: 'nobody has a hand on the chain, and it is night', rank: 'visit', cast: ['sabri', 'shop'], again: 'day',
    if: { all: [over, { played: 'the last car has gone' }, { is: 'hour', of: { min: 17 } }, { is: 'pulls', of: 0 }, { is: 'idle', of: { min: 130 } }, { is: 'silent', of: { min: 40 } }] },
    // An open garage at night. The first time he has got as far as the corner.
    steps: [
      { name: 'the chain', does: [{ who: 'sabri', does: 'sabri.at the chain', at: 'chain', with: 'jacket', looks: 'you', if: { is: 'number', of: { min: 2 } } }], then: [{ if: { is: 'number', of: { min: 2 } }, go: 'end' }] },
      { name: 'he comes back for it', order: 'close', does: [{ who: 'sabri', does: 'sabri.pulls down', at: 'chain' }] },
    ],
  },
  {
    id: 'the shutter comes down', about: 'the street goes out, from the top', rank: 'visit', cast: ['shop'], again: 'day', keeps: 40, on: { on: 'you.pulls' }, if: { all: [{ is: 'open' }, { is: 'number', of: 1 }, { not: { is: 'stage', of: 'haggle' } }] },
    steps: [
      { name: 'wait for him', until: { any: [{ on: 'day.closed' }, { not: { played: 'the last car has gone', within: 400 } }, { played: 'sabri.shows rod' }, { played: 'sabri.goes home' }, { after: 25 }] } },
      // Nobody stays behind in the dark. Whoever is still here goes first.
      { name: 'out', does: [{ who: 'owner', does: 'any.leaves', at: 'gate', if: { here: 'owner' } }, { who: 'sabri', does: 'sabri.goes home', at: 'gate', with: 'jacket', if: { here: 'sabri' } }] },
      { name: 'down', order: 'close', quiet: true, does: [{ who: 'shop', does: 'shop.shutter down' }] },
      { name: 'last light', quiet: true, does: [{ who: 'shop', does: 'shop.last light' }] },
    ],
  },
  {
    id: 'the last shutter', about: 'he puts a warm key into your hand, and out there somebody begins again', rank: 'start', cast: ['sabri', 'shop', 'hayri'], again: 'never',
    on: [{ on: 'you.pulls' }, { on: 'does', is: { does: 'sabri.at the chain' } }], if: { all: [{ is: 'open' }, { is: 'number', of: { min: 2 } }, { not: { is: 'stage', of: 'haggle' } }] },
    steps: [
      { name: 'the key', does: [{ who: 'sabri', does: 'sabri.gives key', at: 'you', with: 'shutter key', looks: 'you', says: 'sabri.hands.3' }] },
      { name: 'his jacket', does: [{ who: 'owner', does: 'any.leaves', at: 'gate', if: { here: 'owner' } }, { who: 'sabri', does: 'sabri.goes home', at: 'gate', with: 'jacket' }, { who: 'sabri', does: 'sabri.other chair', at: 'stool', if: { any: [today('own'), today('settled')] } }], until: { any: [{ on: 'you.pulls' }, { after: 7 }] } },
      { name: 'down', order: 'close', quiet: true, does: [{ who: 'shop', does: 'shop.shutter down' }] },
      { name: 'dark', quiet: true, does: [{ who: 'shop', does: 'shop.last light' }] },
      { name: 'and outside', quiet: true, does: [{ who: 'hayri', does: 'hayri.new noise', at: 'outside', looks: 'nothing' }] },
      { name: 'again, or on', order: 'over', until: { any: [{ on: 'you.chooses' }, { after: 600 }] } },
    ],
  },
];

/** One look through the gap: what goes by on that day, the first that fits. */
const looks = (...all: readonly (Omit<Doing, 'who'> & { who?: string })[]): readonly Doing[] => all.map((one) => ({ who: 'street', at: 'street', ...one }));
const later: Cond = { is: 'number', of: { min: 2 } };
const day = (min: number): Cond => ({ is: 'leaves', of: min });
const passes = (how: 'limps' | 'towed' | 'pushed' | 'stands'): Cond => ({ lately: 'passes', within: 1.5, where: { how } });

export const gap: readonly Scene[] = [
  {
    id: 'weeks', about: 'a hand\'s breadth of street under the shutter, and the leaves of a calendar', rank: 'start', cast: ['shop', 'street'], again: 0, if: { all: [{ is: 'gap' }, { not: { played: 'shop.shutter down', within: 11 } }] },
    steps: [
      { name: 'a leaf', order: 'pass', does: [{ who: 'shop', does: 'shop.leaf' }], until: { any: [{ on: 'gap.day' }, { after: 3 }] } },
      {
        name: 'what goes by', does: looks(
          { does: 'gap.gap' },
          { does: 'gap.cream', if: day(2) },
          { does: 'gap.shoes', if: day(3) },
          { does: 'gap.taxi', if: day(4) },
          { does: 'gap.white', if: day(5) },
          { does: 'gap.leaves', if: day(6) },
          { does: 'gap.cloud', if: day(7) },
          // Other weeks have other feet.
          { does: 'gap.dogs', if: { all: [later, day(2)] } },
          { does: 'gap.broom', if: { all: [later, day(3)] } },
          { does: 'gap.tray', if: { all: [later, day(4)] } },
          { does: 'gap.ball', if: { is: 'leaves', of: { min: 8 } } },
          { does: 'gap.limps', if: passes('limps') },
          { does: 'gap.stands', if: passes('stands') },
          { does: 'gap.pushes', if: passes('pushed') },
          { does: 'gap.tow', if: passes('towed') },
        ),
        until: { any: [{ on: 'you.pulls' }, { on: 'you.waits' }, { after: 4.5 }] },
        then: [{ if: { all: [{ is: 'gap' }, { not: { played: 'shop.shutter down', within: 11 } }] }, go: 'a leaf' }, { go: 'end' }],
      },
    ],
  },
];
