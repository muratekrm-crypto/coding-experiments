/**
 * First light (docs/design/days.md, 0:00 to 5:00): a dark shop, a noise behind the shutter, three pulls
 * at a chain. After that nothing in here waits for anything but the world, and whoever knows better
 * than all of them does the last thing first.
 */
import type { Cond, Scene } from '../types.ts';

const pulls = (min: number): Cond => ({ is: 'pulls', of: { min } });
const firstVisit: Cond = { all: [{ is: 'number', of: 1 }, { is: 'owner', of: 'hayri' }, { is: 'back', of: false }] };

/** Whoever has their hands in there already, or somebody's hand in theirs, needs nobody to point at the key. */
const knows: readonly Cond[] = [{ on: 'engine.started' }, { on: 'bolt.turned' }, { on: 'bolt.cracked' }, { is: 'stage', of: ['haggle', 'work'] }];

/** What wants a ten, and what wants a seventeen. Not what holds the belt: there the thirteen has its moment, and nothing comes before it. */
const SMALL = ['clamp_pos_nut', 'clamp_neg_nut', 'coil_nut_1', 'coil_nut_2', 'cover_nut_1', 'cover_nut_2', 'cover_nut_3', 'cover_nut_4', 'shield_screw_1', 'shield_screw_2', 'shield_screw_3'];
const THICK = ['starter_bolt_1', 'starter_bolt_2', 'starter_bolt_3', 'mount_l_bolt_1', 'mount_l_bolt_2', 'mount_r_bolt_1', 'mount_r_bolt_2'];

export const opening: readonly Scene[] = [
  {
    id: 'first light',
    about: 'somebody practises a noise in front of a shutter that is down',
    rank: 'start',
    cast: ['shop', 'sabri', 'hayri'],
    again: 'never',
    if: { all: [{ is: 'open', of: false }, { is: 'gap', of: false }, { is: 'number', of: 0 }] },
    // He has been caught, and has said the date. He doesn't come in and say good morning on top of it.
    instead: ['arrive.first'],
    meanwhile: [
      { when: pulls(3), go: 'up' },
      // Or in one go, and then nobody has counted.
      { when: { all: [{ on: 'day.began' }, { not: { played: 'shop.up' } }] }, go: 'up' },
      // Let go before anybody has said a word about the key: then nobody says it to an empty bay.
      { when: { any: [{ on: 'job.handed' }, { on: 'job.left' }] }, go: 'end' },
      // Whoever knocks from in here is heard out there, and he is the last person who would knock back.
      { when: { all: [{ on: 'you.raps' }, { played: 'hayri.shoes' }, { is: 'pulls', of: 0 }] }, does: [{ who: 'hayri', does: 'hayri.hush', at: 'outside', looks: 'nothing' }] },
    ],
    steps: [
      { name: 'dark', does: [{ who: 'shop', does: 'shop.dark' }], until: { any: [pulls(1), { after: 5 }] }, then: [{ if: pulls(1), go: 'knee' }] },
      { name: 'card', does: [{ who: 'shop', does: 'shop.card' }], until: { any: [pulls(1), { after: 6 }] }, then: [{ if: pulls(1), go: 'knee' }] },
      { name: 'a noise', does: [{ who: 'hayri', does: 'hayri.practises', at: 'outside', says: 'hayri.opening.1', looks: 'nothing' }], then: [{ if: pulls(1), go: 'knee' }] },
      { name: 'shoes', does: [{ who: 'hayri', does: 'hayri.shoes', at: 'outside', looks: 'floor' }], until: { any: [pulls(1), { after: 7 }] }, then: [{ if: pulls(1), go: 'knee' }] },
      { name: 'higher', does: [{ who: 'hayri', does: 'hayri.higher', at: 'outside', says: 'hayri.opening.2', looks: 'nothing' }], then: [{ if: pulls(1), go: 'knee' }] },
      { name: 'raps', does: [{ who: 'sabri', does: 'sabri.raps in the dark', at: 'stool', looks: 'you' }], until: { any: [pulls(1), { after: 12 }] }, then: [{ if: pulls(1), go: 'knee' }] },
      { name: 'the chain', does: [{ who: 'sabri', does: 'sabri.shows chain', at: 'chain', looks: 'you' }, { who: 'shop', does: 'shop.knee' }], until: { any: [pulls(1), { after: 12 }] }, then: [{ if: pulls(1), go: 'belt' }, { go: 'he does it' }] },
      { name: 'knee', does: [{ who: 'shop', does: 'shop.knee' }], until: { any: [pulls(2), { after: 9 }] }, then: [{ if: pulls(2), go: 'belt' }, { go: 'raps again' }] },
      { name: 'raps again', does: [{ who: 'sabri', does: 'sabri.raps', at: 'stool', looks: 'you' }], until: { any: [pulls(2), { after: 9 }] }, then: [{ if: pulls(2), go: 'belt' }, { go: 'he does it' }] },
      { name: 'belt', does: [{ who: 'shop', does: 'shop.belt' }], until: { any: [pulls(3), { after: 10 }] }, then: 'up' },
      { name: 'he does it', does: [{ who: 'sabri', does: 'sabri.pulls', at: 'chain', looks: 'nothing' }] },

      // The title goes up with the shutter. Nobody talks into it: he stands there, and takes three seconds too long.
      { name: 'up', order: 'open', quiet: true, does: [{ who: 'shop', does: 'shop.up' }, { who: 'hayri', does: 'hayri.caught', at: 'gate', looks: 'you' }, { who: 'sabri', does: 'sabri.heard nothing', at: 'stool', looks: 'hands' }] },
      { name: 'caught', does: [{ who: 'hayri', does: 'hayri.hat in hands', at: 'gate', with: 'hat', says: 'hayri.opening.3' }] },
      { name: 'who he is', does: [{ who: 'hayri', does: 'hayri.stands', at: 'gate', with: 'hat', says: 'hayri.opening.4' }] },
      { name: 'the pump', does: [{ who: 'shop', does: 'shop.pump on' }, { who: 'sabri', does: 'sabri.raps', at: 'stool', looks: 'you' }], until: { any: [{ on: 'engine.started' }, { after: 4 }] } },
      // It is loud, so nobody hears him come.
      { name: 'he comes', does: [{ who: 'sabri', does: 'sabri.stands', at: 'you', looks: 'you' }] },
      { name: 'the pump stops', does: [{ who: 'shop', does: 'shop.pump off' }, { who: 'sabri', does: 'sabri.booms', at: 'you', says: 'sabri.opening.2' }] },
      { name: 'both have heard it', quiet: true, does: [{ who: 'hayri', does: 'hayri.hears him', with: 'hat', looks: 'hat' }] },
      { name: 'in', order: 'greet', quiet: true, does: [{ who: 'hayri', does: 'hayri.pushes', at: 'tail', looks: 'car' }] },
      // He says what it does, and the old man has got up meanwhile.
      { name: 'he tells it', does: [{ who: 'hayri', does: 'hayri.stands', at: 'your side', with: 'hat', looks: 'engine' }], until: { any: [{ on: 'engine.started' }, { still: 2 }] } },
      { name: 'the key', does: [{ who: 'sabri', does: 'sabri.tea on wing', at: 'his wing', with: 'glass', looks: 'you' }], until: { any: [...knows, { still: 9 }] }, then: [{ if: { any: knows }, go: 'end' }] },
      { name: 'before the key', does: [{ who: 'sabri', does: 'sabri.says', at: 'his wing', says: 'sabri.opening.3' }] },
    ],
  },
  {
    id: 'what does it say',
    about: 'the first engine runs, and his palm lies on the wing',
    rank: 'visit',
    cast: ['sabri'],
    again: 'never',
    if: { all: [firstVisit, { is: 'engine' }, { is: 'stage', of: 'talk' }] },
    steps: [
      { name: 'palm', does: [{ who: 'sabri', does: 'sabri.palm', at: 'his wing', says: 'sabri.opening.4' }], until: { any: [{ on: 'said', is: { who: 'sabri', line: 'sabri.opening.4' } }, { on: 'engine.died' }, { after: 12 }] } },
      // He has said it: listen. So nobody has anything to say for as long as it runs, or until you do.
      { name: 'listen', quiet: true, until: { any: [{ is: 'engine', of: false }, { after: 8 }] } },
    ],
  },
  {
    id: 'that is the one',
    about: 'it does it, and he is nearly proud of it',
    rank: 'own',
    cast: ['owner'],
    needs: ['hayri'],
    again: 'never',
    if: { all: [firstVisit, { is: 'scream' }, { is: 'near' }] },
    steps: [{ name: 'nods', does: [{ who: 'hayri', does: 'hayri.mouths', at: 'roof' }] }],
  },
  {
    id: 'now find out why',
    about: 'you have listened, and switched it off',
    rank: 'visit',
    cast: ['sabri'],
    again: 'never',
    if: { all: [firstVisit, { played: 'what does it say' }, { is: 'engine', of: false }, { is: 'last', of: ['quiet', 'chirps', 'squeals', 'whines', 'limps', 'eased'] }, { is: 'stage', of: 'talk' }] },
    steps: [{ name: 'why', does: [{ who: 'sabri', does: 'sabri.sits', at: 'stool', looks: 'you', says: 'sabri.opening.5' }] }],
  },
  {
    id: 'thirteen',
    about: 'your first nut, and he has had the spanner in his pocket all the time',
    rank: 'visit',
    cast: ['sabri'],
    again: 'never',
    on: [{ on: 'bolt.turned', is: { bolt: 'alt_arm' } }, { on: 'bolt.cracked', is: { bolt: 'alt_arm' } }],
    needs: ['sabri'],
    if: { is: 'number', of: 1 },
    keeps: 12,
    steps: [{ name: 'holds it out', does: [{ who: 'sabri', does: 'sabri.gives spanner', at: 'you', with: 'spanner', says: 'sabri.opening.6' }] }],
  },
  {
    id: 'ten', about: 'a small nut, and he has that one in his pocket as well', rank: 'visit', cast: ['sabri'], again: 'never', needs: ['sabri'], keeps: 12,
    on: [{ on: 'bolt.turned', is: { bolt: SMALL } }, { on: 'bolt.cracked', is: { bolt: SMALL } }], if: { is: 'stage', of: ['talk', 'work'] },
    steps: [{ name: 'holds it out', does: [{ who: 'sabri', does: 'sabri.gives spanner', at: 'you', with: 'spanner', says: 'sabri.spanners.1' }] }],
  },
  {
    id: 'seventeen', about: 'a thick one', rank: 'visit', cast: ['sabri'], again: 'never', needs: ['sabri'], keeps: 12,
    on: [{ on: 'bolt.turned', is: { bolt: THICK } }, { on: 'bolt.cracked', is: { bolt: THICK } }], if: { is: 'stage', of: ['talk', 'work'] },
    steps: [{ name: 'holds it out', does: [{ who: 'sabri', does: 'sabri.gives spanner', at: 'you', with: 'spanner', says: 'sabri.spanners.2' }] }],
  },
];
