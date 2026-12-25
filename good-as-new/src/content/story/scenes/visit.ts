/**
 * One visit, whoever it is: how they come in, what they do about what you do, and how they go. None of
 * this has to happen for the next thing to happen. A visit is a string of small scenes that each have a
 * reason, and a player who does the last thing first simply gives other reasons.
 */
import type { ActId } from '../acts.ts';
import type { Cond, Doing, Meanwhile, Scene } from '../types.ts';

const inHands: Cond = { is: 'stage', of: ['talk', 'work'] };
const free: Cond = { is: 'stage', of: ['none', 'done'] };
/** On the first morning he has been standing out there since eight. */
const fresh: Cond = { any: [{ not: { role: 'comer', of: 'hayri' } }, { is: 'number', of: { min: 2 } }] };
/** Nobody who has come about your work comes in as if they were out for a walk. */
const calm: Cond = { all: [fresh, { not: { lately: 'day.arrives', within: 90, where: { why: 'back' } } }] };

/** In at the gate, and into the pit if it is free. Who does it how is in the acts: `any.arrives` is `hayri.arrives` for him. */
const comes = (id: string, about: string, how: Doing['does'], is: { readonly how: 'wheels' | 'pushed' | 'foot' | 'here' }, keeps = 90): Scene => ({
  id, about, rank: 'visit', cast: ['comer', 'sabri'], again: 0, on: { on: 'day.arrives', is }, if: calm, keeps, tells: 'coming',
  steps: [
    { name: 'comes', does: [{ who: 'comer', does: how, at: 'gate', looks: 'you' }, { who: 'sabri', does: 'sabri.looks up', looks: 'comer' }], then: [{ if: { not: free }, go: 'end' }] },
    { name: 'in', order: 'greet', does: [{ who: 'comer', does: 'any.nods', at: 'your side' }] },
  ],
});

/** Once is enough today, and then something else. */
const today = (played: ActId | 'backgammon' | 'the last car has gone'): Cond => ({ played, day: 'today' });
/** The hook, a shoulder at the door post, or its own wheels: it leaves as it has come, unless it runs now. */
const hooked = (who: 'owner' | 'comer'): Cond => ({ is: 'towed', of: who });
export const dead = (who: 'owner' | 'comer'): Cond => ({ any: [hooked(who), { is: 'pushed', of: who }] });
export const goesDead = (who: 'owner' | 'comer'): readonly Doing[] => [
  { who, does: 'any.pushed off', at: 'street', looks: 'you', if: { is: 'pushed', of: who } },
  { who, does: 'any.towed off', at: 'street', looks: 'street', if: hooked(who) },
];
/** On the first morning he has a sentence of his own for it. */
const firstVisit: Cond = { all: [{ is: 'number', of: 1 }, { is: 'owner', of: 'hayri' }, { is: 'back', of: false }] };
/** Long enough for a hand on a wing. */
const felt: Cond = { any: [{ is: 'engine', of: false }, { all: [{ after: 3 }, { is: 'ear', of: ['quiet', 'chirps', 'squeals', 'whines', 'limps', 'eased'] }] }, { after: 12 }] };
/** An old man, and nothing is making a noise any more. It has nothing to do with you. */
const oldMan: readonly Doing[] = [
  { who: 'sabri', does: 'sabri.paper again', at: 'stool', with: 'newspaper', looks: 'newspaper' },
  { who: 'sabri', does: 'sabri.folds paper', at: 'stool', with: 'newspaper', looks: 'you', says: ['sabri.plain.4', 'sabri.plain.9'], if: { not: today('sabri.folds paper') } },
  { who: 'sabri', does: 'sabri.other hand', at: 'his wing', with: 'glass', looks: 'glass', if: { not: today('sabri.other hand') } },
];

const goesOn: Meanwhile = { when: { any: [{ on: 'engine.started' }, { on: 'job.handed' }] }, go: 'end' };

export const visit: readonly Scene[] = [
  // ---- Coming --------------------------------------------------------------------------------------
  {
    ...comes('he limps in', 'you hear it from the corner on', 'fikret.limps in', { how: 'wheels' }),
    on: { on: 'day.arrives', is: { how: 'wheels', who: 'fikret', why: ['plan', 'again'] } },
  },
  {
    id: 'asks the wrong one', about: 'they have heard of you, and take the old man for you', rank: 'visit', cast: ['comer', 'sabri'], again: 'never', keeps: 90, tells: 'coming',
    on: { on: 'day.arrives', is: { how: 'wheels', why: ['heard', 'lost', 'sent'] } },
    if: calm,
    steps: [
      { name: 'comes', does: [{ who: 'comer', does: 'any.arrives', at: 'gate' }] },
      { name: 'tells him', does: [{ who: 'comer', does: 'any.asks sabri', at: 'chair', looks: 'sabri' }, { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'comer' }], until: { any: [{ on: 'job.opened' }, { after: 5 }] } },
      { name: 'points', does: [{ who: 'sabri', does: 'sabri.points at you', with: 'glass', looks: 'you' }] },
      { name: 'you', order: 'greet', does: [{ who: 'comer', does: 'any.turns to you', at: 'your side', looks: 'you' }] },
    ],
  },
  comes('comes in', 'a car, and somebody in it', 'any.arrives', { how: 'wheels' }),
  comes('pushed in', 'it won\'t, and whoever happened to be about has a hand on it', 'any.pushed in', { how: 'pushed' }),
  comes('on foot', 'with a key and no car', 'any.on foot', { how: 'foot' }),
  {
    id: 'the next one', about: 'the pit is free, and it is their turn', rank: 'visit', cast: ['comer'], again: 8, tells: 'coming',
    if: { all: [{ is: 'open' }, { is: 'waiting' }, free, { is: 'silent', of: { min: 2 } }, { not: { lately: 'day.arrives', within: 95 } }] },
    steps: [{ name: 'gets up', order: 'greet', does: [{ who: 'comer', does: 'any.gets up', at: 'your side', looks: 'you' }] }],
  },
  {
    id: 'gives up', about: 'they have sat there long enough, or tomorrow has to do', rank: 'visit', cast: ['comer'], needs: ['comer'], again: 0, keeps: 30,
    on: { on: 'day.gone' },
    if: { not: { lately: 'job.handed', within: 60 } },
    steps: [{ name: 'goes', does: [{ who: 'comer', does: 'any.drives off', at: 'street' }, ...goesDead('comer')] }],
  },
  {
    id: 'over there', about: 'you see them turn in at the glass door', rank: 'own', cast: ['cengiz'], again: 'day', keeps: 60,
    on: { on: 'day.across' }, if: { not: { here: 'comer' } },
    steps: [{ name: 'waves', does: [{ who: 'cengiz', does: 'cengiz.waves', at: 'across', looks: 'you' }] }],
  },

  {
    id: 'the key stays', about: 'the car sleeps here, and they go home without it', rank: 'visit', cast: ['comer'], needs: ['comer'], again: 0, on: { on: 'day.overnight', is: { stays: true } }, keeps: 20,
    steps: [
      { name: 'says so', until: { any: [{ on: 'said', is: { line: 'claim.overnight' } }, { after: 6 }] } },
      { name: 'goes', does: [{ who: 'comer', does: 'any.leaves key', at: 'gate', looks: 'car' }] },
    ],
  },

  // ---- Walks --------------------------------------------------------------------------------------
  {
    id: 'goes for a walk', about: 'you have sent them for one', rank: 'visit', cast: ['comer'], needs: ['comer'], again: 0, on: { on: 'went' },
    // Two slaps on a roof carry as far as the gate.
    meanwhile: [{ when: { on: 'back' }, go: 'end' }],
    steps: [
      // "I'll walk", and then they walk.
      { name: 'says so', until: { any: [{ not: { lately: 'line.said', within: 8, where: { line: 'claim.waits' } } }, { on: 'said', is: { line: 'claim.waits' } }, { after: 6 }] } },
      { name: 'goes', does: [{ who: 'comer', does: 'any.walks off', at: 'away', looks: 'street' }] },
    ],
  },
  {
    id: 'is back', about: 'from the walk', rank: 'visit', cast: ['comer'], again: 0, on: { on: 'back' },
    // Whoever is called goes straight to you, and not to where they stood before.
    if: { not: { lately: 'you.tells', within: 3 } }, meanwhile: [{ when: { on: 'you.tells', is: { across: true } }, go: 'end' }],
    steps: [{ name: 'comes', does: [{ who: 'comer', does: 'any.comes back', at: 'your side', looks: 'you' }] }],
  },

  // ---- While you work -----------------------------------------------------------------------------
  {
    id: 'the lid', about: 'he has only one, and wipes it twice', rank: 'own', cast: ['hayri'], needs: ['hayri'], again: 'never',
    if: { all: [inHands, { is: 'owner', of: 'hayri' }, { is: 'near' }, { is: 'back', of: false }, { is: 'engine', of: false }, { played: 'now find out why' }, { is: 'silent', of: { min: 7 } }] },
    // His hand is in yours now, and the tea can wait.
    meanwhile: [{ when: { is: 'stage', of: 'haggle' }, go: 'end' }],
    steps: [
      { name: 'wipes', does: [{ who: 'hayri', does: 'hayri.lid', at: 'your side', with: 'thermos', looks: 'thermos' }] },
      {
        name: 'offers', does: [{ who: 'hayri', does: 'hayri.offers', at: 'calendar', looks: 'calendar', says: 'hayri.flask.1' }],
        until: { any: [{ on: 'you.drinks' }, { on: 'you.takes', is: { what: 'thermos' } }, { on: 'job.handed' }, { after: 40 }] },
        then: [{ if: { any: [{ on: 'you.drinks' }, { on: 'you.takes', is: { what: 'thermos' } }] }, go: 'drunk' }],
      },
      { name: 'cold', does: [{ who: 'hayri', does: 'hayri.drinks it', at: 'your side', with: 'thermos', looks: 'nothing' }], then: 'end' },
      { name: 'drunk', does: [{ who: 'hayri', does: 'hayri.wipes again', at: 'your side', with: 'thermos', looks: 'you', says: 'hayri.flask.2' }] },
    ],
  },
  {
    id: 'the house is empty', about: 'next door the compressor stops in the middle of a sentence', rank: 'visit', cast: ['sabri', 'hayri', 'shop'], needs: ['sabri', 'hayri'], again: 'never',
    if: { all: [{ is: 'stage', of: 'work' }, { is: 'owner', of: 'hayri' }, { is: 'near' }, { is: 'tea', of: false }, { is: 'back', of: false }, { is: 'engine', of: false }, { played: 'the lid' }, { is: 'silent', of: { min: 8 } }] },
    steps: [
      { name: 'the pump', does: [{ who: 'shop', does: 'shop.pump on' }, { who: 'sabri', does: 'sabri.whispers', at: 'you', looks: 'you' }], until: { any: [{ on: 'engine.started' }, { on: 'job.handed' }, { after: 4 }] }, then: [{ if: { any: [{ on: 'engine.started' }, { on: 'job.handed' }] }, go: 'end' }] },
      { name: 'stops', does: [{ who: 'shop', does: 'shop.pump off' }, { who: 'sabri', does: 'sabri.booms', at: 'you', looks: 'you', says: 'sabri.aloud.1' }] },
      { name: 'both', quiet: true, does: [{ who: 'hayri', does: 'hayri.hears him', with: 'hat', looks: 'hat' }, { who: 'sabri', does: 'sabri.sits down', at: 'stool' }] },
      { name: 'he says it', does: [{ who: 'hayri', does: 'hayri.says', looks: 'you', says: 'hayri.overhears.1' }] },
      { name: 'and then nothing', quiet: true, does: [{ who: 'hayri', does: 'hayri.empty page', with: 'notebook', looks: 'notebook' }] },
    ],
  },
  {
    id: 'look at his feet', about: 'in the middle of the handshake', rank: 'visit', cast: ['sabri', 'fikret'], needs: ['sabri', 'fikret'], again: 'never',
    // His hand has to be in yours by then, or one looks at his feet instead of at his hand.
    if: { all: [{ is: 'stage', of: 'haggle' }, { is: 'owner', of: 'fikret' }, { is: 'feet', of: 'car' }, { is: 'silent', of: { min: 5 } }] },
    steps: [
      { name: 'aloud', does: [{ who: 'sabri', does: 'sabri.booms', at: 'you', looks: 'you', says: 'sabri.aloud.2' }] },
      { name: 'feet', quiet: true, does: [{ who: 'fikret', does: 'fikret.moves feet', looks: 'floor' }] },
      { name: 'and what of them', does: [{ who: 'fikret', does: 'fikret.sees him', looks: 'sabri', says: 'fikret.overhears.1' }, { who: 'sabri', does: 'sabri.sits down', at: 'stool', looks: 'nothing' }] },
    ],
  },
  {
    id: 'one seed', about: 'two people wait, and have nothing to do with each other', rank: 'own', cast: ['hayri', 'fikret'], needs: ['hayri', 'fikret'], again: 'never',
    if: { all: [{ is: 'silent', of: { min: 6 } }, { is: 'engine', of: false }] },
    steps: [
      { name: 'offers', does: [{ who: 'hayri', does: 'hayri.sits', at: 'chair' }, { who: 'fikret', does: 'fikret.offers seeds', at: 'tail', with: 'seeds', looks: 'street' }] },
      { name: 'takes one', does: [{ who: 'hayri', does: 'hayri.takes seed', with: 'shell', looks: 'hands' }] },
      { name: 'and the shell', does: [{ who: 'hayri', does: 'hayri.keeps shell', with: 'notebook', looks: 'notebook' }] },
    ],
  },
  {
    id: 'the tray', about: 'he comes by himself, twice a day, with five glasses', rank: 'visit', cast: ['seref'], again: 'day', keeps: 30,
    if: { all: [inHands, { not: { any: [today('seref.brings'), today('seref.comes')] } }, { here: 'fikret' }, { is: 'number', of: 1 }, { is: 'owner', of: 'fikret' }, { is: 'engine', of: false }, { any: [{ is: 'stage', of: 'work' }, { is: 'silent', of: { min: 20 } }] }, { is: 'silent', of: { min: 7 } }] },
    steps: [
      { name: 'in the gate', does: [{ who: 'seref', does: 'seref.comes', at: 'tea', with: 'tray', looks: 'car' }, { who: 'seref', does: 'seref.brings', at: 'tea', with: 'tray', looks: 'car', if: { not: { played: 'seref.brings' } } }] },
      { name: 'whose boy', does: [{ who: 'sabri', does: 'sabri.looks up', looks: 'seref', says: 'sabri.shouts.6' }] },
      { name: 'puts', does: [{ who: 'seref', does: 'seref.puts', at: 'bench', with: 'glass', looks: 'you', says: 'seref.first.1' }, { who: 'sabri', does: 'sabri.sits', looks: 'seref' }] },
      { name: 'strokes', does: [{ who: 'seref', does: 'seref.strokes', at: 'gate', with: 'chalk' }] },
      { name: 'goes', does: [{ who: 'seref', does: 'seref.goes', at: 'away' }] },
    ],
  },
  {
    id: 'you call for tea', about: 'for them', rank: 'visit', cast: ['seref'], again: 0, on: { on: 'job.tea' }, keeps: 20, tells: 'tea',
    steps: [
      // All of him once a day. After that it is a glass.
      { name: 'who brings it', then: [{ if: { any: [today('seref.brings'), today('seref.comes')] }, go: 'a hand' }, { go: 'comes' }] },
      { name: 'comes', does: [{ who: 'seref', does: 'seref.comes', at: 'tea', with: 'tray' }, { who: 'seref', does: 'seref.brings', at: 'tea', with: 'tray', if: { not: { played: 'seref.brings' } } }], until: { any: [{ on: 'job.handed' }, { after: 5 }] } },
      { name: 'puts', does: [{ who: 'seref', does: 'seref.glass', at: 'bench', with: 'glass', looks: 'owner' }, { who: 'seref', does: 'seref.glass', at: 'bench', with: 'glass', looks: 'you', says: 'seref.first.2', if: { not: { played: 'seref.glass' } } }] },
      { name: 'goes', does: [{ who: 'seref', does: 'seref.goes', at: 'away' }, { who: 'hayri', does: 'hayri.rim', with: 'glass', says: 'hayri.tea.1', if: { all: [{ is: 'owner', of: 'hayri' }, { is: 'near' }, inHands] } }], then: 'end' },
      { name: 'a hand', does: [{ who: 'seref', does: 'seref.only a hand', at: 'gate', with: 'glass', looks: 'street' }] },
    ],
  },
  {
    id: 'say so, the pair of you', about: 'a hand on top of both of yours', rank: 'visit', cast: ['seref'], again: 0, on: { on: 'line.said', is: { line: 'shake.middle' } },
    steps: [
      { name: 'comes', does: [{ who: 'seref', does: 'seref.hand', at: 'you', looks: 'hands' }], until: { any: [{ on: 'said', is: { who: 'seref' } }, { after: 12 }] } },
      { name: 'goes', does: [{ who: 'seref', does: 'seref.goes', at: 'away' }] },
    ],
  },
  {
    id: 'he had it in his hand', about: 'you take his notebook from the wing', rank: 'own', cast: ['hayri'], needs: ['hayri'], again: 'visit', on: { on: 'you.takes', is: { what: 'notebook' } },
    steps: [{ name: 'looks away', does: [{ who: 'hayri', does: 'hayri.hat', with: 'hat', looks: 'hat' }] }],
  },

  // ---- What nobody has asked for ------------------------------------------------------------------
  {
    id: 'steam', about: 'white, and everybody at once', rank: 'visit', cast: ['sabri', 'owner'], again: 'visit',
    if: { is: 'steam' },
    steps: [
      { name: 'back', does: [{ who: 'sabri', does: 'sabri.lifts', at: 'his wing', with: 'glass', looks: 'glass' }, { who: 'owner', does: 'any.back', at: 'gate', looks: 'engine' }] },
      { name: 'fans', does: [{ who: 'sabri', does: 'sabri.fans', with: 'newspaper' }] },
    ],
  },
  {
    id: 'an expensive one', about: 'a thread has gone, and he can tell by your shoulders', rank: 'visit', cast: ['sabri', 'owner'], needs: ['owner'], again: 'never',
    on: { on: 'bolt.stripped' }, if: { is: 'near' },
    steps: [
      { name: 'aloud', does: [{ who: 'sabri', does: 'sabri.booms', at: 'you', looks: 'you', says: 'sabri.aloud.5' }] },
      { name: 'the customer', quiet: true, does: [{ who: 'owner', does: 'any.listens', looks: 'sabri' }] },
    ],
  },
  {
    id: 'for your hands', about: 'after the third that would not come', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'never',
    on: { on: 'bolt.cracked' }, if: { all: [{ is: 'owner', of: 'fikret' }, { is: 'silent', of: { min: 3 } }] },
    steps: [{ name: 'gives', does: [{ who: 'sabri', does: 'sabri.gives tea', at: 'you', with: 'glass', says: 'sabri.hands.4' }] }],
  },
  {
    id: 'not yet', about: 'a spanner before anybody has listened', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never',
    on: [{ on: 'bolt.turned' }, { on: 'bolt.cracked' }, { on: 'part.off' }],
    if: { all: [{ is: 'stage', of: 'talk' }, { is: 'last', of: 'none' }, { is: 'engine', of: false }] },
    steps: [{ name: 'writes', does: [{ who: 'sabri', does: 'sabri.writes', at: 'floor', with: 'chalk', looks: 'floor', says: 'sabri.chalk.1' }] }],
  },
  {
    id: 'whose is this', about: 'it is all back, and something is left over', rank: 'visit', cast: ['sabri'], needs: ['sabri'], again: 'never', on: { on: 'job.whole' }, keeps: 20,
    steps: [{ name: 'writes', does: [{ who: 'sabri', does: 'sabri.writes', at: 'floor', with: 'chalk', looks: 'floor', says: 'sabri.chalk.3' }] }],
  },
  {
    id: 'half a turn', about: 'the compressor runs, and all one gets of it is his moustache', rank: 'visit', cast: ['sabri', 'shop'], needs: ['sabri'], again: 'never',
    if: { all: [{ is: 'stage', of: 'work' }, { is: 'number', of: 1 }, { is: 'owner', of: 'fikret' }, { is: 'engine', of: false }, { is: 'idle', of: { max: 12 } }, { is: 'silent', of: { min: 10 } }] },
    steps: [
      { name: 'the pump', does: [{ who: 'shop', does: 'shop.pump on' }, { who: 'sabri', does: 'sabri.whispers', at: 'you', looks: 'you', says: 'sabri.aloud.3' }], until: { any: [{ on: 'engine.started' }, { still: 3 }] } },
      // He has said it. You didn't get it, and he has no idea.
      { name: 'stops', does: [{ who: 'shop', does: 'shop.pump off' }, { who: 'sabri', does: 'sabri.sits down', at: 'stool', looks: 'nothing' }] },
    ],
  },
  {
    id: 'his rag', about: 'yours is new', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'never', on: { on: 'part.cleaned' }, keeps: 20, if: { is: 'engine', of: false },
    steps: [{ name: 'gives', does: [{ who: 'sabri', does: 'sabri.gives rag', at: 'you', with: 'rag', says: 'sabri.hands.2' }] }],
  },
  {
    id: 'a chair', about: 'you have put parts down on it', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'never',
    if: { all: [{ is: 'stage', of: 'work' }, { is: 'cloth', of: { min: 4 } }, { is: 'engine', of: false }, { is: 'silent', of: { min: 6 } }] },
    steps: [{ name: 'writes', does: [{ who: 'sabri', does: 'sabri.writes', at: 'floor', with: 'chalk', looks: 'floor', says: 'sabri.chalk.9' }] }],
  },
  {
    id: 'tape', about: 'his thumbnail along the edge of it', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'visit', on: { on: 'patch.put' }, if: { all: [{ is: 'engine', of: false }, { lately: 'patch.put', within: 25, where: { material: 'tape' } }] },
    steps: [{ name: 'feels it', does: [{ who: 'sabri', does: 'sabri.tape', at: 'you', looks: 'hands' }] }],
  },
  {
    id: 'too close', about: 'closer than one stands to people', rank: 'own', cast: ['comer'], needs: ['comer'], again: 45, on: { on: 'you.crowds' },
    steps: [{ name: 'moves', does: [{ who: 'comer', does: 'any.crowded', looks: 'you' }] }],
  },
  {
    id: 'you walk out', about: 'in the middle of it', rank: 'visit', cast: ['owner', 'sabri'], again: 'visit', on: { on: 'you.leaves' }, if: { all: [inHands, { is: 'near' }] },
    steps: [{
      name: 'your place', does: [
        { who: 'hayri', does: 'hayri.guards', at: 'your side', looks: 'engine', if: { role: 'owner', of: 'hayri' } },
        { who: 'fikret', does: 'fikret.your place', at: 'your side', looks: 'engine', if: { role: 'owner', of: 'fikret' } },
        { who: 'sabri', does: 'sabri.other glass', at: 'bench', with: 'glass' },
      ],
      until: { any: [{ on: 'you.returns' }, { after: 45 }] },
      then: [{ if: { on: 'you.returns' }, go: 'as if nothing had been' }, { go: 'end' }],
    }, {
      name: 'as if nothing had been', does: [
        { who: 'hayri', does: 'hayri.steps back to his place', at: 'roof', looks: 'you', if: { role: 'owner', of: 'hayri' } },
        { who: 'fikret', does: 'fikret.back off', at: 'post', looks: 'nothing', if: { role: 'owner', of: 'fikret' } },
        { who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'nothing' },
      ],
    }],
  },
  {
    id: 'your glass', about: 'you are back, and it was full', rank: 'street', cast: ['shop'], again: 1200, on: { on: 'you.returns' }, if: { played: 'sabri.other glass', within: 300 },
    steps: [{ name: 'empty', does: [{ who: 'shop', does: 'shop.glass empty' }] }],
  },
  {
    id: 'a word with you', about: 'one doesn\'t say that sort of thing across a roof, or a shop', rank: 'visit', cast: ['owner'], again: 0,
    // Whoever is just on their way out of the gate, or busy with something else, comes all the same.
    on: { on: 'you.tells', is: { across: true } }, if: { all: [{ is: 'near' }, { is: 'stage', of: ['talk', 'haggle', 'work'] }] }, keeps: 20,
    steps: [{ name: 'comes over', does: [
      { who: 'owner', does: 'any.comes back', at: 'you', looks: 'you', if: { not: { here: 'owner' } } },
      { who: 'owner', does: 'any.waits for you', at: 'you', looks: 'you', if: { here: 'owner' } },
    ], until: { any: [{ on: 'job.handed' }, { on: 'job.shaken' }, { after: 20 }] } }],
  },
  {
    id: 'all ears', about: 'he has heard it run, and now he wants to hear you', rank: 'visit', cast: ['owner'], needs: ['owner'], again: 0, on: { on: 'you.tells', is: { across: false } },
    if: { all: [{ is: 'near' }, { is: 'stage', of: ['talk', 'haggle', 'work'] }] }, keeps: 4,
    // Not `any.listens`: that is an ear for an engine, and one would say it to his profile.
    steps: [{ name: 'looks at you', does: [{ who: 'owner', does: 'any.sees you', looks: 'you' }], until: { any: [{ on: 'job.handed' }, { on: 'job.refused' }, { after: 60 }] } }],
  },
  {
    id: 'two hands', about: 'you have a hand in yours, and have forgotten it', rank: 'visit', cast: ['owner'], needs: ['owner'], again: 'visit',
    if: { all: [{ is: 'stage', of: 'haggle' }, { is: 'idle', of: { min: 40 } }, { is: 'silent', of: { min: 12 } }] },
    steps: [{ name: 'once more', does: [{ who: 'owner', does: 'any.shakes again', looks: 'hands' }] }],
  },
  {
    // You may think for as long as you like. But not into the night.
    id: 'one hand', about: 'nobody holds a hand for that long', rank: 'visit', cast: ['owner'], needs: ['owner'], again: 5,
    if: { all: [{ is: 'stage', of: 'haggle' }, { any: [{ is: 'idle', of: { min: 420 } }, { all: [{ is: 'hour', of: { min: 19 } }, { is: 'idle', of: { min: 60 } }] }] }, { is: 'silent', of: { min: 12 } }] },
    steps: [{ name: 'takes it back', order: 'let go', does: [{ who: 'owner', does: 'any.hand back', looks: 'hands' }] }],
  },
  {
    id: 'nobody moves', about: 'you stand there, and he has all the time in the world, for a while', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'visit',
    if: { all: [inHands, { is: 'idle', of: { min: 50 } }, { is: 'silent', of: { min: 5 } }, { is: 'engine', of: false }] },
    steps: [
      { name: 'raps', does: [{ who: 'sabri', does: 'sabri.knocks', at: 'stool', looks: 'you' }], until: { any: [{ on: 'bolt.turned' }, { on: 'car.observed' }, { on: 'engine.started' }, { on: 'you.asks' }, { after: 5 }] } },
    ],
  },
  {
    id: 'nobody has moved', about: 'and now he has things to do', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'visit',
    if: { all: [inHands, { played: 'nobody moves' }, { is: 'idle', of: { min: 130 } }, { is: 'silent', of: { min: 5 } }, { is: 'engine', of: false }] },
    steps: [
      { name: 'the broom', does: [{ who: 'sabri', does: 'sabri.broom', at: 'you', with: 'broom', looks: 'you' }] },
    ],
  },

  // ---- It runs, and it runs quietly ---------------------------------------------------------------
  // The palm lies there twice: when somebody first turns the key, and when you have been in there since.
  // From the noise alone he knows as much as you do, and what he thinks of it he keeps to himself.
  {
    id: 'the first start', about: 'he can\'t hear it, so he feels what there is', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'visit', tells: 'a palm',
    on: { on: 'engine.started' }, if: { all: [inHands, { not: firstVisit }] },
    steps: [
      { name: 'palm', does: [{ who: 'sabri', does: 'sabri.palm', at: 'his wing', looks: 'nothing' }], until: felt, then: [{ if: { is: 'engine', of: false }, go: 'end' }, { if: { is: 'ear', of: 'limps' }, go: 'counts' }, { go: 'end' }] },
      { name: 'counts', does: [{ who: 'sabri', does: 'sabri.counts', at: 'his wing', looks: 'nothing' }] },
    ],
  },
  {
    id: 'it runs again', about: 'you have been in there, and it may have changed its mind', rank: 'own', cast: ['sabri'], needs: ['sabri'], again: 'visit', tells: 'a palm',
    on: { on: 'engine.started' }, if: { all: [inHands, { is: 'worked' }] },
    steps: [
      { name: 'palm', does: [{ who: 'sabri', does: 'sabri.palm again', at: 'his wing', looks: 'calendar' }], until: felt,
        then: [{ if: { is: 'engine', of: false }, go: 'end' }, { if: { is: 'ear', of: 'squeals' }, go: 'no' }, { if: { is: 'ear', of: ['whines', 'chirps'] }, go: 'so-so' }, { if: { is: 'ear', of: 'limps' }, go: 'counts' }, { go: 'end' }] },
      { name: 'no', does: [{ who: 'sabri', does: 'sabri.hurts', looks: 'you' }], then: 'end' },
      { name: 'so-so', does: [{ who: 'sabri', does: 'sabri.tips', looks: 'you' }], then: 'end' },
      { name: 'counts', does: [{ who: 'sabri', does: 'sabri.counts', at: 'his wing', looks: 'nothing' }, { who: 'sabri', does: 'sabri.counts again', at: 'his wing', looks: 'nothing', if: today('sabri.counts') }] },
    ],
  },
  {
    id: 'quiet', about: 'it has been making that noise, and now it doesn\'t', rank: 'visit', cast: ['sabri', 'owner'], again: 'visit',
    if: { all: [inHands, { is: 'relief' }] },
    steps: [
      {
        name: 'nobody', quiet: true,
        does: [
          { who: 'owner', does: 'any.quiet', at: 'your side', looks: 'engine', if: { is: 'near' } },
          { who: 'fikret', does: 'fikret.stops drumming', at: 'roof', looks: 'nothing', if: { all: [{ role: 'owner', of: 'fikret' }, { is: 'near' }, { lately: 'cylinder.back', within: 60 }] } },
          { who: 'sabri', does: 'sabri.counts to four', at: 'his wing', looks: 'hands', if: { all: [{ lately: 'cylinder.back', within: 60 }, { not: { role: 'owner', of: 'fikret' } }] } },
        ],
        until: { any: [{ is: 'engine', of: false }, { after: 5 }] },
      },
      { name: 'a breath', does: [{ who: 'owner', does: 'any.breath', looks: 'engine', if: { is: 'near' } }], then: [{ if: { all: [{ is: 'owner', of: 'hayri' }, { is: 'near' }] }, go: 'asks' }, { go: 'an old man' }] },
      { name: 'asks', does: [{ who: 'hayri', does: 'hayri.says', looks: 'you', says: 'hayri.opening.5' }] },
      { name: 'an old man', does: oldMan },
    ],
  },

  // ---- Going --------------------------------------------------------------------------------------
  {
    id: 'the farewell', about: 'you have said it, and now it has to drive', rank: 'visit', cast: ['owner', 'sabri'], again: 0, on: { on: 'job.handed' }, keeps: 40, tells: 'goodbye',
    steps: [
      { name: 'called back', does: [
        { who: 'owner', does: 'any.comes back', at: 'your side', looks: 'you', if: { not: { here: 'owner' } } },
        { who: 'sabri', does: 'sabri.back from Vahit', at: 'his wing', if: { all: [{ not: { here: 'sabri' } }, today('backgammon'), { not: today('the last car has gone') }] } },
      ] },
      // Everybody listens to the same thing, and each of them hears something else. Until there is money in your hand the owner looks at you, and at nothing else.
      { name: 'listen', quiet: true, does: [{ who: 'owner', does: 'any.listens', looks: 'you' }, { who: 'sabri', does: 'sabri.stands', at: 'his wing', looks: 'owner' }], until: { any: [{ on: 'engine.died' }, { after: 3.5 }] } },
      { name: 'say it', does: [{ who: 'owner', does: 'hayri.takes book', with: 'notebook', if: { all: [{ role: 'owner', of: 'hayri' }, { played: 'hayri.lays book' }, { not: { played: 'hayri.takes book' } }] } }], until: { any: [{ on: 'job.left' }, { still: 1.5 }] } },
      { name: 'two raps', does: [
        { who: 'sabri', does: 'sabri.goodbye', at: 'his wing', looks: 'car' },
        { who: 'sabri', does: 'sabri.goodbye anyway', at: 'his wing', looks: 'car', if: dead('owner') },
        { who: 'owner', does: 'any.gets in', at: 'seat', looks: 'you' },
        { who: 'hayri', does: 'hayri.gets in', at: 'seat', looks: 'you', says: ['hayri.leaves.4', 'hayri.leaves.1', 'hayri.leaves.2'], if: { all: [{ role: 'owner', of: 'hayri' }, { is: 'back', of: false }, { not: dead('owner') }] } },
        // It runs as it has run all the time, and he needn't come by to say so.
        { who: 'hayri', does: 'hayri.gets in', at: 'seat', looks: 'you', says: ['hayri.leaves.1', 'hayri.leaves.2'], if: { all: [{ role: 'owner', of: 'hayri' }, { is: 'today', of: 'unfound' }, { not: dead('owner') }] } },
        { who: 'fikret', does: 'fikret.gets in', at: 'seat', looks: 'you', says: ['fikret.leaves.4', 'fikret.leaves.1', 'fikret.leaves.3', 'fikret.leaves.5'], if: { all: [{ role: 'owner', of: 'fikret' }, { is: 'back', of: false }, { not: dead('owner') }] } },
        { who: 'owner', does: 'any.tries it', at: 'seat', looks: 'hands', if: dead('owner') },
        { who: 'street', does: 'tow.comes for it', if: hooked('owner') },
      ] },
      { name: 'goes', does: [
        { who: 'owner', does: 'any.drives off', at: 'street', looks: 'street' },
        { who: 'hayri', does: 'hayri.four metres', at: 'street', looks: 'you', if: { all: [{ role: 'owner', of: 'hayri' }, { played: 'hayri.drives off' }, { not: { played: 'hayri.four metres' } }, { not: dead('owner') }] } },
        { who: 'fikret', does: 'fikret.hoots', at: 'street', if: { all: [{ role: 'owner', of: 'fikret' }, { not: { played: 'fikret.hoots' } }, { not: dead('owner') }] } },
        ...goesDead('owner'),
      ] },
      { name: 'the road', quiet: true, does: [
        { who: 'street', does: 'street.takes', if: { is: 'last', of: ['none', 'wait', 'quiet', 'eased', 'chirps'] } },
        { who: 'street', does: 'street.takes noise', if: { is: 'last', of: ['squeals', 'whines'] } },
        { who: 'street', does: 'street.takes limp', if: { is: 'last', of: 'limps' } },
        { who: 'street', does: 'street.silence', if: dead('owner') },
      ] },
      { name: 'chalk', does: [{ who: 'sabri', does: 'sabri.plate', at: 'post', with: 'chalk' }, { who: 'shop', does: 'shop.seeds', if: { lately: 'said', within: 60, where: { line: 'fikret.leaves.3' } } }] },
    ],
  },
  {
    id: 'fetches it', about: 'you have given it up, and they have walked home already', rank: 'visit', cast: ['comer'], again: 0, on: { on: 'job.left' }, keeps: 20,
    if: { all: [{ played: 'the key stays' }, { not: { here: 'comer' } }] },
    steps: [{ name: 'comes', does: [{ who: 'comer', does: 'any.comes back', at: 'gate', looks: 'car' }] }],
  },
  {
    id: 'without a word', about: 'they have had enough of you', rank: 'visit', cast: ['comer', 'sabri', 'shop'], needs: ['comer'], again: 0, on: { on: 'job.left' }, keeps: 40, tells: 'goodbye',
    if: { not: { lately: 'job.handed', within: 30 } },
    steps: [
      { name: 'say it', until: { any: [{ on: 'job.opened' }, { still: 1 }] }, does: [{ who: 'sabri', does: 'sabri.sorry', looks: 'hands' }] },
      { name: 'the hook', does: [{ who: 'street', does: 'tow.comes for it', if: hooked('comer') }] },
      { name: 'goes', quiet: true, does: [{ who: 'comer', does: 'any.drives home', at: 'street', looks: 'street' }, ...goesDead('comer')] },
      { name: 'nothing', quiet: true, does: [{ who: 'street', does: 'street.silence' }], then: [{ if: { role: 'comer', of: 'hayri' }, go: 'a hat' }, { go: 'sweep' }] },
      { name: 'a hat', does: [{ who: 'shop', does: 'shop.hat' }, { who: 'sabri', does: 'sabri.writes', at: 'floor', with: 'chalk', says: 'sabri.chalk.6' }], then: 'end' },
      { name: 'sweep', does: [{ who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'floor', says: 'sabri.after.3' }] },
    ],
  },
  {
    id: 'the old one', about: 'somebody wants what you have taken out, and holds out a hand for it', rank: 'visit', cast: ['owner'], needs: ['owner'], again: 'visit',
    if: { all: [{ is: 'old', of: 'waits' }, { is: 'silent', of: { min: 1 } }] },
    steps: [{ name: 'hand', does: [{ who: 'owner', does: 'any.hand out', at: 'you', looks: 'hands' }], until: { any: [{ on: 'job.old_part' }, { not: { is: 'old', of: 'waits' } }, { after: 60 }] }, meanwhile: [goesOn] }],
  },
];
