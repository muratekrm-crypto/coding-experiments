/**
 * What Sabri Usta answers when you ask him. He is the one you live with, so it is never the same twice
 * running, and it never is an answer: he shows you how he would find out, or who knows, or that it is
 * time for tea. The first row that fits and has rested is taken.
 */
import type { Cond, Doing, Scene } from '../types.ts';

const runs: Cond = { is: 'engine' };
const off: Cond = { is: 'engine', of: false };
const working: Cond = { is: 'stage', of: ['talk', 'work'] };
const idle: Cond = { is: 'stage', of: ['none', 'done'] };
/** There was something to hear when it last ran. Whoever waits for you to find what isn't there has misled you. */
const heardIt: Cond = { is: 'last', of: ['chirps', 'squeals', 'whines', 'limps'] };

/** Half an hour of playing before he does the same again. */
const RESTS = 1900;
const answer = (id: string, does: Doing['does'], cond: Cond | undefined, more: Partial<Doing> = {}, rest = RESTS): Scene => ({
  id: `asked: ${id}`, about: 'you have asked him', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: rest, keeps: 9, tells: 'an answer',
  on: [{ on: 'you.asks', is: { who: 'sabri' } }, { on: 'you.looks', is: { at: 'sabri' } }],
  ...(cond === undefined ? {} : { if: cond }),
  steps: [{ name: 'answers', does: [{ who: 'sabri', does, looks: 'you', ...more }] }],
});

export const asked: readonly Scene[] = [
  answer('while it runs', 'sabri.lends', runs, { at: 'his wing' }),
  answer('hands, two of them', 'sabri.owner', { is: 'stage', of: 'haggle' }, { looks: 'owner' }),
  answer('the key', 'sabri.turns key', { all: [off, working, { is: 'last', of: 'none' }] }),
  answer('he knows', 'sabri.stands', { all: [off, working, heardIt] }, { at: 'you', says: 'sabri.aloud.6' }),
  answer('eyes shut', 'sabri.shuts eyes', runs),
  answer('the card', 'sabri.taps card', { all: [off, working] }, { at: 'calendar' }),
  answer('your eyes', 'sabri.follows', { all: [working, { is: 'near' }] }),
  answer('quietly', 'sabri.breathes', runs),
  answer('nothing to do', 'sabri.pours', idle, { with: 'glass' }),
  answer('black', 'sabri.shows palms', off),
  answer('the broom', 'sabri.broom', idle, { at: 'you', with: 'broom' }),
  answer('not him', 'sabri.not him', { all: [working, off] }),
  answer('ear', 'sabri.ear', undefined),
  answer('his watch', 'sabri.watch', off, { at: 'you' }),
  answer('tea', 'sabri.pours', off, { with: 'glass' }),
  answer('no fever', 'sabri.no fever', undefined, { at: 'you' }),
  answer('his chair', 'sabri.his chair', off, { at: 'stool' }),
  answer('a drawing', 'sabri.draws', off, { at: 'his bench' }),
  answer('shrugs', 'sabri.shrugs', undefined),
  // Whoever has got as far as this has asked him fifteen times in half an hour.
  answer('goes on', 'sabri.sees you coming', undefined, {}, 0),
];

export const sabri: readonly Scene[] = [
  {
    id: 'that one is mine', about: 'you have looked at the car under the tarpaulin', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never', on: { on: 'you.looks', is: { at: 'tarp' } }, keeps: 20,
    steps: [
      { name: 'says so', does: [{ who: 'sabri', does: 'sabri.tarp', at: 'tarp', says: 'sabri.evening.6' }] },
      { name: 'and that is that', quiet: true, until: { any: [{ on: 'you.turns' }, { after: 3 }] } },
    ],
  },
  {
    id: 'two raps from you', about: 'as he does it', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 15, on: { on: 'you.raps' },
    steps: [{ name: 'back', does: [{ who: 'sabri', does: 'sabri.raps back', looks: 'you' }] }],
  },
  {
    id: 'his glass', about: 'you have drunk the tea he left on the wing', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'never', on: { on: 'you.drinks' },
    if: { all: [{ played: 'sabri.tea on wing', within: 500 }, { not: { played: 'hayri.offers', within: 45 } }] },
    steps: [{ name: 'feels about', does: [{ who: 'sabri', does: 'sabri.his glass', at: 'his wing', with: 'glass', looks: 'you' }] }],
  },
  {
    id: 'backgammon', about: 'one of them can\'t see the dice, the other can\'t hear them', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'day',
    // Not with a bride in the shop.
    if: { all: [{ is: 'open' }, { not: { is: 'feast' } }, { is: 'number', of: { min: 2 } }, { is: 'hour', of: [13, 14, 15, 16] }, { is: 'engine', of: false }, { is: 'silent', of: { min: 20 } }] },
    steps: [
      { name: 'writes it down', does: [{ who: 'sabri', does: 'sabri.writes', at: 'floor', with: 'chalk', looks: 'floor', says: 'sabri.chalk.5' }],
        // If the evening has come in between, he has had his say, and stays.
        then: [{ if: { played: 'the last car has gone', day: 'today' }, go: 'end' }, { go: 'is there' }] },
      // From over there he sees who turns in at the gate, and that your bonnet is shut. He hears nothing.
      { name: 'is there', does: [{ who: 'sabri', does: 'sabri.goes to Vahit', at: 'away' }, { who: 'sabri', does: 'sabri.runs to Vahit', at: 'away', if: { is: 'weather', of: 'rain' } }], until: { any: [{ on: 'does', is: { does: 'sabri.back from Vahit' } }, { on: 'day.arrives' }, { on: 'you.pulls' }, { after: 150 }] },
        then: [{ if: { here: 'sabri' }, go: 'end' }, { go: 'comes back' }] },
      { name: 'comes back', does: [{ who: 'sabri', does: 'sabri.back from Vahit', at: 'stool' }] },
    ],
  },
];
