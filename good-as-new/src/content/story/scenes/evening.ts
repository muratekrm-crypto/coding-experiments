/**
 * Between the last car and the shutter, and the weeks after it. He gives you the rod. He goes over to
 * the car nobody asks about, raps twice, and waits: that is what the two raps are for, on every other
 * wing as well, and nobody will ever say so.
 */
import type { ActId } from '../acts.ts';
import type { Cond, Doing, Scene, Step } from '../types.ts';

/** Their car stays here tonight, they have gone home without it, and it is too late for anybody else. */
const left: Cond = { all: [{ is: 'stays' }, { is: 'hour', of: { min: 17 } }, { not: { is: 'waiting' } }] };
/** The last car has gone, or it is so late that whoever still sits there goes home on foot. */
const over: Cond = { all: [{ is: 'open' }, { any: [{ all: [{ is: 'empty' }, { is: 'stage', of: ['none', 'done'] }, { not: { is: 'waiting' } }] }, left, { is: 'hour', of: { min: 19 } }] }] };
/** They are still going to come past this evening, or she is still in here, and nobody shuts before that. */
const coming: Cond = { any: [{ is: 'convoy', of: 'due' }, { all: [{ is: 'feast' }, { is: 'stage', of: ['talk', 'work'] }, { not: { is: 'stays' } }] }] };
/** Whoever pulls at the chain while somebody is expected finds them in the gate, and the day goes on. */
const enough: Cond = { any: [{ is: 'empty' }, left, { is: 'hour', of: { min: 18 } }] };
const wet: Cond = { is: 'weather', of: 'rain' };
/** The same farewell two evenings running is a habit, and then it is nothing any more. */
const lately = (played: ActId): Cond => ({ played, day: 'before' });
const used: Cond = { is: 'rod' };
const out: Cond = { is: 'you', of: 'out' };
/** He puts nothing into your hand across the street. Whoever stays out there all the same gets it in the gate. */
const calls: Step = { name: 'in here', does: [{ who: 'sabri', does: 'sabri.calls you in', at: 'gate', looks: 'you', if: out }], until: { any: [{ not: out }, { is: 'pulls', of: { min: 1 } }, { after: 40 }] } };
const today = (one: 'new' | 'holds' | 'more' | 'free' | 'tape' | 'new over tape' | 'dear' | 'own' | 'denied' | 'settled' | 'left'): Cond => ({ is: 'today', of: one });

/** Something somebody can't have missed who has sat there all day. What else there was he keeps to himself. */
const missed: Cond = { any: [
  today('denied'), today('new over tape'), today('left'), { played: 'bride.leaves key', day: 'today' },
  // He had stood with his face to the wall because of those tins, and then you named her a part.
  { all: [{ played: 'sabri.left over', day: 'today' }, { any: (['bride.few holes', 'bride.six holes', 'bride.many holes'] as const).map((played): Cond => ({ played, day: 'today' })) }, { not: { played: 'she sees them', day: 'today' } }] },
] };
const hangs: Cond = { all: [{ played: 'sabri.hangs key' }, { not: { played: 'sabri.takes down key' } }] };
/** In his jacket, and out of the gate. */
const goesHome: readonly Doing[] = [
  { who: 'sabri', does: 'sabri.goes home', at: 'gate', with: 'jacket' }, { who: 'sabri', does: 'sabri.goes without looking', at: 'gate', with: 'jacket', if: lately('sabri.goes home') },
  { who: 'sabri', does: 'sabri.goes past nail', at: 'gate', with: 'jacket' },
];

export const evening: readonly Scene[] = [
  {
    id: 'the last car has gone', about: 'a word, two raps for the one that never answers, and a rod', rank: 'visit', cast: ['sabri', 'shop', 'owner'], again: 'day', if: over,
    // Whoever pulls the shutter down now gets everything that hasn't been given, and quickly.
    meanwhile: [{ when: { all: [{ is: 'pulls', of: { min: 1 } }, { is: 'number', of: 1 }, { not: { played: 'sabri.gives rod' } }, { not: { played: 'sabri.takes rod' } }] }, go: 'the rod' }],
    steps: [
      { name: 'home on foot', does: [{ who: 'owner', does: 'any.walks home', at: 'gate', looks: 'street', if: { all: [{ is: 'near' }, { not: { is: 'only' } }] } }] },
      { name: 'sits', does: [{ who: 'sabri', does: 'sabri.sits down', at: 'stool' }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { still: 4 }] }, then: [{ if: { is: 'hour', of: { min: 17 } }, go: 'flat light' }, { go: 'nobody else' }] },
      // The rest of the day goes by at once. Nobody has to stand there and watch it.
      { name: 'nobody else', order: 'rest', quiet: true, does: [{ who: 'shop', does: 'shop.afternoon' }, { who: 'shop', does: 'shop.grey afternoon' }, { who: 'shop', does: 'shop.wet afternoon' }] },
      { name: 'flat light', does: [{ who: 'shop', does: 'shop.evening' }, { who: 'shop', does: 'shop.evening, no sun', if: { not: { is: 'weather', of: 'sun' } } }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { on: 'you.asks' }, { still: 4 }] } },
      // The last car may have gone while he was over there, losing.
      { name: 'from over there', does: [{ who: 'sabri', does: 'sabri.back from Vahit', at: 'stool', if: { not: { here: 'sabri' } } }] },
      {
        name: 'a word', does: [
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'nothing', says: ['sabri.plain.2', 'sabri.plain.8', 'sabri.plain.5'] },
          { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'hands', says: ['sabri.plain.8', 'sabri.plain.5'], if: { played: 'the last car has gone', day: 'before' } },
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
      ], then: [{ if: coming, go: 'somebody hoots' }, { if: { is: 'number', of: 1 }, go: 'in here' }, { if: lately('sabri.asks tarp'), go: 'the lamp' }, { go: 'the tarpaulin' }] },
      calls,
      // Whoever has had it in their ear since noon is shown where it goes.
      { name: 'the rod', does: [{ who: 'sabri', does: 'sabri.gives rod', at: 'you', with: 'rod', looks: 'you' }, { who: 'sabri', does: 'sabri.takes rod', at: 'you', with: 'rod', looks: 'you', if: used }] },
      { name: 'how one holds it', does: [
        { who: 'sabri', does: 'sabri.shows rod', at: 'you', with: 'rod', looks: 'nothing', says: 'sabri.hands.1' },
        { who: 'sabri', does: 'sabri.sets rod', at: 'you', with: 'rod', looks: 'you', says: 'sabri.hands.1', if: used },
      ], then: [{ if: { is: 'pulls', of: { min: 1 } }, go: 'end' }] },
      { name: 'the tarpaulin', quiet: true, does: [{ who: 'sabri', does: 'sabri.asks tarp', at: 'tarp', looks: 'nothing' }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { on: 'day.arrives' }, { after: 11 }] },
        // The second evening ends with a key, and he doesn't go before that.
        then: [{ if: { any: [{ is: 'pulls', of: { min: 1 } }, { is: 'number', of: { min: 2 } }] }, go: 'end' }] },
      // And with that he has gone. Pull it now or in an hour: it is your chain.
      { name: 'the chain', does: [{ who: 'sabri', does: 'sabri.gives chain', at: 'chain', looks: 'you' }, { who: 'sabri', does: 'sabri.hangs chain', at: 'chain', looks: 'street', if: out }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { on: 'day.arrives' }, { after: 14 }] } },
      { name: 'home', does: [{ who: 'sabri', does: 'sabri.goes home', at: 'gate', with: 'jacket' }], then: 'end' },
      // Another evening. He doesn't go before you do.
      { name: 'the lamp', does: [{ who: 'sabri', does: 'sabri.lamp', at: 'his bench', looks: 'nothing', says: 'sabri.plain.3' }], then: 'end' },
      // She has said six. What comes round the corner is a story of its own (`bride.ts`), and it brings him to that car as well.
      { name: 'somebody hoots', does: [{ who: 'street', does: 'street.hooting' }] },
    ],
  },
  {
    id: 'still open', about: 'nobody has a hand on the chain, and it is night', rank: 'visit', cast: ['sabri', 'shop'], again: 'day',
    if: { all: [over, { played: 'the last car has gone' }, { is: 'hour', of: { min: 17 } }, { is: 'pulls', of: 0 }, { is: 'idle', of: { min: 130 } }, { is: 'silent', of: { min: 40 } }, { not: coming }] },
    // An open garage at night. The first time he has got as far as the corner.
    steps: [
      { name: 'the chain', does: [{ who: 'sabri', does: 'sabri.at the chain', at: 'chain', with: 'jacket', looks: 'you', if: { is: 'number', of: { min: 2 } } }], then: [{ if: { is: 'number', of: { min: 2 } }, go: 'end' }] },
      { name: 'he comes back for it', order: 'close', does: [{ who: 'sabri', does: 'sabri.pulls down', at: 'chain' }, { who: 'sabri', does: 'sabri.takes you in', at: 'chain', if: out }] },
    ],
  },
  {
    id: 'the shutter comes down', about: 'the street goes out, from the top', rank: 'visit', cast: ['shop', 'sabri'], again: 'day', keeps: 40, on: { on: 'you.pulls' }, if: { all: [{ is: 'open' }, enough, { is: 'number', of: 1 }, { not: { is: 'stage', of: 'haggle' } }] },
    steps: [
      { name: 'wait for him', until: { any: [{ on: 'day.closed' }, { not: { played: 'the last car has gone', within: 400 } }, { played: 'sabri.shows rod' }, { played: 'sabri.sets rod' }, { played: 'sabri.goes home' }, { after: 25 }] } },
      // Nobody stays behind in the dark. Whoever is still here goes first.
      { name: 'out', does: [{ who: 'owner', does: 'any.leaves', at: 'gate', if: { here: 'owner' } }, { who: 'sabri', does: 'sabri.goes home', at: 'gate', with: 'jacket', if: { here: 'sabri' } }] },
      { name: 'down', order: 'close', quiet: true, does: [{ who: 'shop', does: 'shop.shutter down' }] },
      // Whoever has it up again at once sees no last light.
      { name: 'last light', quiet: true, does: [{ who: 'shop', does: 'shop.last light', if: { not: { is: 'open' } } }] },
    ],
  },
  {
    id: 'the last shutter', about: 'he puts a warm key into your hand, and out there somebody begins again', rank: 'start', cast: ['sabri', 'shop', 'hayri'], again: 'never',
    on: [{ on: 'you.pulls' }, { on: 'does', is: { does: 'sabri.at the chain' } }], if: { all: [{ is: 'open' }, enough, { is: 'number', of: { min: 2 } }, { not: { is: 'stage', of: 'haggle' } }, { not: coming }] },
    steps: [
      { name: 'from over there', does: [{ who: 'sabri', does: 'sabri.back from Vahit', at: 'gate', if: { not: { here: 'sabri' } } }] },
      calls,
      { name: 'the key', does: [
        { who: 'sabri', does: 'sabri.gives key', at: 'you', with: 'shutter key', looks: 'you', says: 'sabri.hands.3' },
        { who: 'sabri', does: 'sabri.hangs key', at: 'chain', with: 'shutter key', looks: 'hands', says: 'sabri.hands.6', if: missed },
      ] },
      { name: 'the other chair', does: [{ who: 'owner', does: 'any.leaves', at: 'gate', if: { here: 'owner' } }, { who: 'sabri', does: 'sabri.other chair', at: 'stool', if: { all: [{ any: [today('own'), today('settled')] }, { not: { played: 'sabri.hangs key', day: 'today' } }] } }] },
      { name: 'his jacket', does: goesHome, until: { any: [{ on: 'you.pulls' }, { after: 7 }] } },
      { name: 'down', order: 'close', quiet: true, does: [{ who: 'shop', does: 'shop.shutter down' }] },
      { name: 'dark', quiet: true, does: [{ who: 'shop', does: 'shop.last light' }] },
      { name: 'in the strip of light', quiet: true, does: [
        { who: 'street', does: 'street.flowers', if: { is: 'flowers', of: 'morning' } },
        // Her car is still in here.
        { who: 'street', does: 'street.hooting, far', if: { all: [{ played: 'bride.leaves key', day: 'today' }, { not: { played: 'street.hooting, far', day: 'today' } }] } },
      ] },
      { name: 'and outside', quiet: true, does: [{ who: 'hayri', does: 'hayri.new noise', at: 'outside', looks: 'nothing' }] },
      { name: 'again, or on', order: 'over', until: { any: [{ on: 'you.chooses' }, { after: 600 }] } },
    ],
  },
  // For whoever goes on after that second evening, and hadn't got it then.
  {
    id: 'on the nail', about: 'the first thing one sees of the wall when the shutter goes up', rank: 'own', cast: ['shop'], again: 'day', on: { on: 'day.began' }, if: hangs, keeps: 30,
    steps: [{ name: 'hangs there', does: [{ who: 'shop', does: 'shop.key on nail' }] }],
  },
  {
    id: 'off the nail', about: 'he takes it down himself, and nobody has asked him to', rank: 'start', cast: ['sabri', 'shop'], needs: ['sabri'], again: 'never',
    on: [{ on: 'you.pulls' }, { on: 'does', is: { does: 'sabri.at the chain' } }], if: { all: [{ is: 'open' }, enough, hangs, { not: missed }, { any: [today('new'), today('holds'), today('more'), today('free')] }, { not: { is: 'stage', of: 'haggle' } }, { not: coming }] },
    steps: [
      calls,
      { name: 'the key', does: [{ who: 'sabri', does: 'sabri.takes down key', at: 'you', with: 'shutter key', looks: 'you', says: 'sabri.hands.3' }] },
      { name: 'his jacket', does: goesHome, until: { any: [{ on: 'you.pulls' }, { after: 7 }] } },
      { name: 'down', order: 'close', quiet: true, does: [{ who: 'shop', does: 'shop.shutter down' }] },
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
