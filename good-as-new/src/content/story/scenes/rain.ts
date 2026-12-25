/**
 * What comes back. Nothing in here decides who comes or how: the cars have lived those days, and the
 * rules say who stands at the gate and with what in his hand. These scenes only know how long nobody
 * says anything.
 */
import type { Cond, Scene } from '../types.ts';

const raining: Cond = { is: 'weather', of: 'rain' };
/** First he tells you what is on the roof. */
const told: Cond = { any: [{ not: raining }, { played: 'the post hums' }] };
const free: Cond = { is: 'stage', of: ['none', 'done'] };

export const rain: readonly Scene[] = [
  {
    id: 'another morning', about: 'it is dark again, and this time you know where the chain is', rank: 'start', cast: ['shop'], again: 'day', if: { all: [{ is: 'open', of: false }, { is: 'gap', of: false }, { is: 'number', of: { min: 1 } }, { not: { played: 'the last shutter' } }] },
    steps: [
      { name: 'dark', does: [{ who: 'shop', does: 'shop.dark' }, { who: 'shop', does: 'rain.first', if: raining }, { who: 'street', does: 'street.flowers', if: { is: 'flowers', of: 'morning' } }], until: { any: [{ is: 'pulls', of: { min: 1 } }, { after: 30 }] } },
      { name: 'up', order: 'open', quiet: true, does: [{ who: 'shop', does: 'shop.up' }] },
    ],
  },
  {
    id: 'the post hums', about: 'the iron tells him what is on the roof', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never', if: { all: [{ is: 'open' }, raining] },
    steps: [
      { name: 'palm', does: [{ who: 'sabri', does: 'sabri.post rain', at: 'post', looks: 'nothing' }] },
      { name: 'says', does: [{ who: 'sabri', does: 'sabri.post', at: 'post', looks: 'you', says: 'sabri.rain.1' }] },
      { name: 'and it rains', quiet: true, does: [{ who: 'street', does: 'rain.roof' }] },
    ],
  },
  {
    id: 'still raining', about: 'it has been drumming on the roof for an hour', rank: 'visit', cast: ['sabri', 'owner'], needs: ['sabri'], again: 'never',
    if: { all: [raining, { is: 'stage', of: ['talk', 'work'] }, { played: 'rain.roof' }, { is: 'engine', of: false }, { is: 'silent', of: { min: 16 } }] },
    steps: [
      { name: 'asks', does: [{ who: 'sabri', does: 'sabri.booms', at: 'you', looks: 'you', says: 'sabri.aloud.4' }] },
      { name: 'and it rains', quiet: true, does: [{ who: 'owner', does: 'any.quiet', looks: 'sabri' }], until: { any: [{ on: 'you.leaves' }, { after: 3 }] } },
    ],
  },
  {
    id: 'which one', about: 'you have stopped working', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never',
    if: { all: [raining, { is: 'idle', of: { min: 24 } }, { is: 'silent', of: { min: 14 } }, { played: 'the farewell' }, { is: 'engine', of: false }] },
    steps: [
      { name: 'asks', does: [{ who: 'sabri', does: 'sabri.post', at: 'post', looks: 'you', says: 'sabri.rain.2' }] },
      { name: 'you think', quiet: true, until: { any: [{ on: 'you.asks' }, { after: 5 }] } },
    ],
  },
  {
    id: 'the hook', about: 'he has it in his palm before you can hear it', rank: 'visit', cast: ['sabri', 'comer', 'street', 'seref'], again: 0, on: { on: 'day.arrives', is: { how: 'towed' } }, if: told, keeps: 120, tells: 'coming', instead: ['arrive.again', 'arrive.quiet'],
    steps: [
      { name: 'the floor', does: [{ who: 'sabri', does: 'sabri.floor palm', at: 'floor', looks: 'floor' }] },
      { name: 'for us', does: [{ who: 'sabri', does: 'sabri.floor palm', at: 'floor', looks: 'you', says: 'sabri.rain.3' }] },
      { name: 'the light', quiet: true, does: [{ who: 'street', does: 'tow.light, dry' }, { who: 'street', does: 'tow.light', if: raining }, { who: 'sabri', does: 'sabri.room', at: 'stool', with: 'glass' }] },
      { name: 'it stops', quiet: true, does: [{ who: 'street', does: 'tow.stops, dry' }, { who: 'street', does: 'tow.stops', if: raining }] },
      // The longest silence in the game. It is over when they get down, and not before.
      { name: 'the cab', quiet: true, does: [{ who: 'comer', does: 'any.towed in', at: 'truck', looks: 'you' }, { who: 'fikret', does: 'fikret.towed in, dry', at: 'truck', looks: 'you', if: { all: [{ role: 'comer', of: 'fikret' }, { not: raining }] } }] },
      { name: 'set down', quiet: true, does: [{ who: 'street', does: 'tow.sets down, dry' }, { who: 'street', does: 'tow.sets down', if: raining },
        { who: 'comer', does: 'any.stays in the gate', at: 'gate', looks: 'you' }, { who: 'comer', does: 'any.stays outside', at: 'gate', looks: 'you', if: raining }] },
      { name: 'in here', does: [
        { who: 'comer', does: 'any.quiet', at: 'your side', looks: 'car' },
        { who: 'fikret', does: 'fikret.patch', at: 'bench', with: 'patch', looks: 'you', if: { all: [{ role: 'comer', of: 'fikret' }, { is: 'holds', of: 'patch' }] } },
        { who: 'hayri', does: 'hayri.with soap', at: 'your side', with: 'patch', looks: 'hands', if: { all: [{ role: 'comer', of: 'hayri' }, { is: 'holds', of: 'patch' }] } },
        { who: 'hayri', does: 'hayri.hat in hands', at: 'your side', with: 'hat', looks: 'you', says: 'hayri.tow.2', if: { all: [{ role: 'comer', of: 'hayri' }, { not: { is: 'holds', of: 'patch' } }] } },
      ] },
      { name: 'nobody', quiet: true, until: { any: [{ on: 'job.opened' }, { after: 5 }] } },
      { name: 'ask him', does: [{ who: 'sabri', does: 'sabri.booms', at: 'you', looks: 'you', says: 'sabri.rain.5', if: { all: [raining, { role: 'comer', of: ['fikret', 'bayram'] }] } }] },
      { name: 'now', order: 'greet', does: [{ who: 'street', does: 'tow.goes' }] },
    ],
  },
  {
    id: 'it is about you', about: 'on their own wheels, and the engine is off before they are in', rank: 'visit', cast: ['comer', 'sabri'], again: 0,
    on: [{ on: 'day.arrives', is: { how: ['wheels', 'pushed', 'foot', 'here'], why: 'back' } }], if: told, keeps: 120, tells: 'coming', instead: ['arrive.again', 'arrive.quiet'],
    steps: [
      { name: 'stands there', quiet: true, does: [{ who: 'comer', does: 'any.no hello', at: 'outside', looks: 'you' }, { who: 'sabri', does: 'sabri.sorry', looks: 'hands' }] },
      { name: 'comes in', quiet: true, does: [
        { who: 'comer', does: 'any.quiet', at: 'your side', looks: 'you' },
        { who: 'hayri', does: 'hayri.with soap', at: 'your side', with: 'patch', looks: 'hands', if: { all: [{ role: 'comer', of: 'hayri' }, { is: 'holds', of: 'patch' }] } },
        { who: 'fikret', does: 'fikret.patch', at: 'bench', with: 'patch', looks: 'you', if: { all: [{ role: 'comer', of: 'fikret' }, { is: 'holds', of: 'patch' }] } },
      ], then: [{ if: { not: free }, go: 'end' }] },
      { name: 'now', order: 'greet' },
    ],
  },
  {
    id: 'no tea', about: 'he has something to say first', rank: 'visit', cast: ['fikret'], needs: ['fikret'], again: 'never', on: { on: 'job.tea' }, if: { all: [{ role: 'owner', of: 'fikret' }, { is: 'back' }] },
    instead: ['tea.takes'],
    steps: [{ name: 'no', does: [{ who: 'fikret', does: 'fikret.quiet', looks: 'you', says: 'fikret.tow.3' }] }],
  },
  {
    id: 'that was me', about: 'you have said it, and it is said', rank: 'start', cast: ['owner', 'sabri'], again: 0, on: { on: 'job.owned' },
    steps: [
      { name: 'nobody', quiet: true, does: [{ who: 'owner', does: 'any.quiet', looks: 'you' }, { who: 'sabri', does: 'sabri.sorry', looks: 'you' }], until: { any: [{ on: 'you.leaves' }, { after: 4 }] } },
    ],
  },
  {
    id: 'thanks', about: 'for what you said, whether you did it or not', rank: 'visit', cast: ['comer', 'sabri'], again: 0, on: { on: 'echo.thanks', is: { how: ['crosses', 'friend'] } }, keeps: 200,
    if: { is: 'open' },
    steps: [
      { name: 'comes over', does: [{ who: 'comer', does: 'any.crosses', at: 'gate', looks: 'you' }, { who: 'sabri', does: 'sabri.stands up for it', at: 'stool', looks: 'comer' }], until: { any: [{ on: 'said', is: { line: ['thanks.says', 'thanks.through'] } }, { after: 25 }] } },
      // The same sentence, whoever you were. Nobody helps you with it.
      { name: 'waits', quiet: true, does: [{ who: 'comer', does: 'any.waits for you', looks: 'you' }], until: { any: [{ on: 'echo.answered' }, { on: 'job.owned' }, { after: 14 }] }, then: [{ if: { any: [{ on: 'job.owned' }, { on: 'echo.answered', is: { how: 'own' } }] }, go: 'hears it' }, { go: 'goes on' }] },
      // You have said that it was you. Nobody walks off in the middle of that.
      { name: 'hears it', until: { any: [{ on: 'said', is: { line: 'own.hears' } }, { after: 10 }] } },
      { name: 'stands there', quiet: true, does: [{ who: 'comer', does: 'any.quiet', looks: 'you' }], until: { any: [{ on: 'you.leaves' }, { after: 4 }] } },
      { name: 'goes on', does: [{ who: 'comer', does: 'any.goes on', at: 'street' }] },
    ],
  },
  {
    id: 'thanks, in passing', about: 'twice, short', rank: 'own', cast: ['street'], again: 0, on: [{ on: 'echo.thanks', is: { how: ['hoots', 'passes'] } }], keeps: 60,
    steps: [{ name: 'goes by', does: [{ who: 'street', does: 'street.slows' }, { who: 'street', does: 'street.hoots', if: { lately: 'echo.thanks', within: 70, where: { how: 'hoots' } } }] }],
  },
  {
    id: 'thanks, among other things', about: 'they are here about the car, and there is this as well', rank: 'visit', cast: ['comer'], needs: ['comer'], again: 0, on: { on: 'said', is: { line: 'thanks.says' } }, if: { is: 'stage', of: ['talk', 'work'] },
    steps: [{ name: 'waits', quiet: true, does: [{ who: 'comer', does: 'any.waits for you', looks: 'you' }], until: { any: [{ on: 'echo.answered' }, { on: 'job.owned' }, { after: 6 }] } }],
  },
  {
    id: 'the first tea', about: 'he puts it down, and could go now', rank: 'visit', cast: ['seref'], again: 'day', on: { on: 'line.said', is: { line: 'street.seref' } }, keeps: 200,
    steps: [
      // He has been in here with all of it already. Then he only has something to say.
      { name: 'who it is', then: [{ if: { any: [{ played: 'seref.brings', day: 'today' }, { played: 'seref.comes', day: 'today' }] }, go: 'looks in' }, { go: 'comes' }] },
      { name: 'looks in', does: [{ who: 'seref', does: 'any.looks in', at: 'gate', with: 'tray', looks: 'you' }], until: { any: [{ on: 'said', is: { who: 'seref' } }, { after: 20 }] }, then: 'goes' },
      { name: 'comes', does: [{ who: 'seref', does: 'seref.comes', at: 'tea', with: 'tray' }, { who: 'seref', does: 'seref.brings', at: 'tea', with: 'tray', if: { not: { played: 'seref.brings' } } }] },
      { name: 'stays', does: [{ who: 'seref', does: 'seref.stays', at: 'bench', with: 'tray', looks: 'you' }], until: { any: [{ on: 'said', is: { who: 'seref' } }, { after: 20 }] } },
      { name: 'goes', does: [{ who: 'seref', does: 'seref.goes', at: 'away' }] },
    ],
  },
  {
    id: 'it is settled', about: 'and what the old man does with it', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'visit', on: [{ on: 'job.settled' }, { on: 'job.kept' }], keeps: 150,
    if: { is: 'stage', of: ['none', 'done'] },
    steps: [
      { name: 'the shelf', quiet: true, does: [{ who: 'sabri', does: 'sabri.shelf', at: 'shelf', if: { is: 'stuff', of: 'tape' } }] },
      { name: 'late', does: [{ who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'nothing', says: ['sabri.after.2', 'sabri.after.1'] }] },
    ],
  },
];

/** Whoever has something to say to you when you come back. Sabri Usta lets them. */
const talker: Cond = { any: [{ here: 'hayri' }, { here: 'fikret' }, { here: 'bride' }] };

/** Somebody comes back to their game. Nobody says the last thing again: they say what one says. */
export const back: readonly Scene[] = [
  {
    id: 'you are back: hayri', about: 'from wherever you have been', rank: 'start', cast: ['hayri'], needs: ['hayri'], again: 60, on: { on: 'you.wakes' },
    steps: [{ name: 'nods', does: [{ who: 'hayri', does: 'hayri.nods', looks: 'you', says: ['hayri.back.1', 'hayri.back.2', 'hayri.back.3'] }] }],
  },
  {
    id: 'you are back: fikret', about: 'from wherever you have been', rank: 'start', cast: ['fikret'], needs: ['fikret'], again: 60, on: { on: 'you.wakes' },
    steps: [{ name: 'nods', does: [{ who: 'fikret', does: 'fikret.nods', looks: 'you', says: ['fikret.back.1', 'fikret.back.2', 'fikret.back.3'] }] }],
  },
  {
    id: 'you are back: sabri', about: 'from wherever you have been', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 60, on: { on: 'you.wakes' }, if: { is: 'open' },
    steps: [{ name: 'looks up', does: [{ who: 'sabri', does: 'sabri.looks up', looks: 'you', if: talker }, { who: 'sabri', does: 'sabri.looks up', looks: 'you', says: ['sabri.back.1', 'sabri.back.2', 'sabri.back.3'], if: { not: talker } }] }],
  },
  {
    id: 'you are back: bride', about: 'from wherever you have been, and it is later', rank: 'start', cast: ['bride'], needs: ['bride'], again: 60, on: { on: 'you.wakes' }, if: { is: 'near' },
    steps: [{ name: 'looks up', does: [{ who: 'bride', does: 'bride.four', looks: 'you', says: 'bride.back.1' }] }],
  },
  {
    id: 'you are back: anybody', about: 'from wherever you have been', rank: 'start', cast: ['owner'], needs: ['owner'], again: 60, on: { on: 'you.wakes' }, if: { all: [{ is: 'near' }, { not: { is: 'owner', of: ['hayri', 'fikret', 'bride'] } }] },
    steps: [{ name: 'looks up', does: [{ who: 'owner', does: 'any.sees you', looks: 'you' }] }],
  },
];
