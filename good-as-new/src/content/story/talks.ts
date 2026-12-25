/**
 * What somebody says without being asked, and what their body does with it. The words are the stock's
 * (`words/scenes.ts`); here is only when each of them has a reason. The director keeps the pauses: it
 * takes one of these when nobody has said anything for a while, and never more than a few a visit.
 */
import type { Bearing, Cond, Talk } from './types.ts';

const quiet: Cond = { is: 'engine', of: false };
const work: Cond = { all: [{ is: 'stage', of: ['talk', 'work'] }, { is: 'near' }, { is: 'back', of: false }] };
const busy: Cond = { all: [work, { is: 'idle', of: { max: 10 } }] };
/** You have looked at them, or they have looked at the clock for long enough. */
const long: Cond = { is: 'idle', of: { min: 18 } };
const both: Cond = { all: [work, quiet] };
const dropped: Cond = { any: [{ lately: 'thing.lost', within: 12 }, { lately: 'bolt.stripped', within: 12 }] };

/** One afternoon, and nobody else has a car to think of. */
const wedding: Cond = { all: [{ is: 'feast' }, work, quiet] };
/** He sits in the back until she drives him somewhere. */
const inTheBack: Cond = { all: [{ is: 'feast' }, { is: 'owner', of: 'bride' }, { is: 'stage', of: ['talk', 'work'] }] };

export const talks: readonly Talk[] = [
  // ---- Nilgün, who has till four, and somebody in the back seat
  { says: 'bride.waits.2', if: { all: [wedding, { any: [{ lately: 'part.off', within: 12 }, { lately: 'fluid.drained', within: 12 }, { lately: 'fluid.spilled', within: 12 }] }] }, does: 'bride.lifts', looks: 'floor' },
  { says: 'bride.waits.4', if: { all: [wedding, { lately: 'car.observed', within: 14 }, { is: 'you', of: 'engine' }] }, does: 'any.says', at: 'roof', looks: 'car' },
  { says: 'bride.waits.5', if: { all: [wedding, { is: 'hour', of: { min: 15 } }] }, does: 'bride.says', looks: 'you' },
  { says: 'bride.talks.1', if: wedding, does: 'bride.bus', at: 'calendar', looks: 'calendar' },
  { says: 'bride.talks.2', if: { all: [wedding, { played: 'bride.bus' }] }, does: 'bride.bus again', at: 'gate', looks: 'street' },
  { says: 'bride.talks.3', if: { all: [wedding, { played: 'bride.bus again' }] }, does: 'any.says', looks: 'nothing', hush: 3 },
  { says: 'father.says.3', if: { all: [inTheBack, quiet, { played: 'bride.bus' }] }, does: 'father.says', at: 'back seat', looks: 'nothing', hush: 3 },
  { says: 'father.says.2', if: { all: [inTheBack, { any: [{ lately: 'engine.started', within: 20 }, { played: 'father.clutch', within: 60 }] }] }, does: 'father.clutch', at: 'back seat', looks: 'nothing' },
  { says: 'father.says.1', if: { all: [inTheBack, quiet, { played: 'father.key' }] }, does: 'father.says', at: 'back seat', looks: 'nothing', hush: 4 },
  { says: 'bride.waits.3', if: { all: [wedding, { is: 'loud', of: false }] }, does: 'any.says', at: 'gate', looks: 'street', hush: 3 },
  { says: 'father.says.6', if: { all: [inTheBack, quiet, { is: 'silent', of: { min: 20 } }] }, does: 'father.says', at: 'back seat', looks: 'nothing' },
  { says: 'father.says.5', if: { all: [inTheBack, quiet, { is: 'silent', of: { min: 20 } }] }, does: 'father.says', at: 'back seat', looks: 'nothing' },
  { says: 'father.says.4', if: { all: [inTheBack, quiet, { is: 'silent', of: { min: 25 } }] }, does: 'father.says', at: 'back seat', looks: 'nothing' },

  // ---- Hayri Bey: to stay, and to be no trouble
  { says: 'hayri.watches.4', if: { all: [work, dropped] }, does: 'hayri.floor', looks: 'floor' },
  { says: 'hayri.watches.5', if: { all: [work, { lately: 'bolt.cracked', within: 12 }] }, does: 'hayri.handkerchief', at: 'you', with: 'handkerchief' },
  { says: 'hayri.watches.2', if: { all: [work, quiet, { lately: 'car.observed', within: 15 }] }, does: 'hayri.leans in', at: 'your side', looks: 'engine' },
  { says: 'hayri.watches.1', if: { all: [busy, { lately: 'bolt.turned', within: 20 }] }, does: 'hayri.leans in', at: 'your side', looks: 'hands' },
  { says: 'hayri.watches.3', if: { all: [busy, { is: 'cloth', of: { min: 2 } }] }, does: 'hayri.says', at: 'bench', looks: 'part' },
  { says: 'hayri.waits.8', if: { all: [busy, { lately: 'part.off', within: 20 }] }, does: 'hayri.says', at: 'you' },
  { says: 'hayri.waits.1', if: { all: [quiet, { is: 'near' }] }, does: 'hayri.calendar', at: 'calendar', looks: 'you' },
  { says: 'hayri.waits.3', if: { all: [quiet, { played: 'cat.chair', within: 40 }] }, does: 'hayri.says', at: 'chair', looks: 'cat' },
  { says: 'hayri.waits.4', if: { all: [quiet, { played: 'hayri.broom', within: 90 }] }, does: 'hayri.says' },
  { says: 'hayri.waits.7', if: { all: [quiet, { is: 'hour', of: { min: 10 } }] }, does: 'hayri.looks out', at: 'gate' },
  { says: 'hayri.waits.2', if: { all: [quiet, long] }, does: 'hayri.nods' },
  { says: 'hayri.waits.9', if: { all: [quiet, { played: 'hayri.shoe', within: 120 }] }, does: 'hayri.shoe', looks: 'floor' },
  { says: 'hayri.talks.3', if: { all: [both, { played: 'hayri.arrives' }] }, does: 'hayri.passenger door', at: 'passenger', looks: 'car' },
  { says: 'hayri.talks.2', if: { all: [both, { played: 'hayri.map' }] }, does: 'hayri.map', at: 'bench', looks: 'nothing' },
  { says: 'hayri.talks.5', if: { all: [{ is: 'near' }, { is: 'you', of: 'wheel' }, quiet] }, does: 'hayri.quiet', at: 'roof', looks: 'nothing', hush: 6 },
  { says: 'hayri.talks.1', if: both, does: 'hayri.says' },
  { says: 'hayri.talks.8', if: { all: [both, { is: 'hour', of: { min: 10 } }] }, does: 'hayri.says' },
  { says: 'hayri.talks.6', if: both, does: 'hayri.says' },
  { says: 'hayri.talks.7', if: both, does: 'hayri.says' },
  { says: 'hayri.talks.4', if: { all: [both, { played: 'hayri.bread' }, { is: 'silent', of: { min: 45 } }] }, does: 'hayri.stands', looks: 'nothing', hush: 9 },
  { says: 'hayri.talks.9', if: { all: [both, { is: 'weather', of: ['grey', 'rain', 'snow'] }] }, does: 'hayri.collar' },
  { says: 'hayri.asides.5', if: { all: [quiet, { played: 'hayri.weighs', within: 60 }] }, does: 'hayri.weighs', at: 'bench', with: 'spanner', looks: 'spanner' },
  { says: 'hayri.asides.3', if: { all: [quiet, { played: 'hayri.coat', within: 90 }] }, does: 'hayri.coat', at: 'step' },
  { says: 'hayri.asides.1', if: quiet, does: 'hayri.looks out', at: 'gate', looks: 'street' },
  { says: 'hayri.asides.2', if: quiet, does: 'hayri.sits', at: 'chair' },
  { says: 'hayri.asides.4', if: quiet, does: 'hayri.stands' },
  { says: 'hayri.asides.7', if: { all: [quiet, { played: 'fikret.arrives', within: 600 }] }, does: 'hayri.looks out', at: 'gate', looks: 'street' },
  { says: 'hayri.asides.8', if: quiet, does: 'hayri.looks out', at: 'gate', looks: 'street' },
  { says: 'hayri.asides.6', if: { all: [quiet, { is: 'weather', of: ['grey', 'rain'] }] }, does: 'hayri.looks out', at: 'gate', looks: 'street' },

  // ---- Fikret: to be back at the rank, he says
  { says: 'fikret.watches.1', if: { all: [work, { lately: 'part.off', within: 12 }] }, does: 'fikret.leans in', at: 'your side', looks: 'hands' },
  { says: 'fikret.watches.2', if: { all: [busy, { lately: 'bolt.turned', within: 12 }] }, does: 'fikret.leans in', at: 'your side', looks: 'spanner' },
  { says: 'fikret.watches.4', if: { all: [work, { lately: 'part.cleaned', within: 25 }] }, does: 'fikret.leans in', at: 'your side', looks: 'hands' },
  { says: 'fikret.watches.3', if: { all: [busy, { played: 'sabri.hums' }, { is: 'silent', of: { min: 30 } }] }, does: 'fikret.says', looks: 'sabri' },
  { says: 'fikret.watches.5', if: { all: [work, { played: 'fikret.pats' }] }, does: 'fikret.says', at: 'roof', looks: 'car' },
  { says: 'fikret.waits.1', if: quiet, does: 'fikret.wrist', looks: 'you' },
  { says: 'fikret.waits.2', if: { played: 'fikret.seeds', within: 500 }, does: 'fikret.says', at: 'post', looks: 'floor' },
  { says: 'fikret.waits.3', if: { played: 'fikret.price list', within: 200 }, does: 'fikret.says', at: 'calendar' },
  { says: 'fikret.waits.4', if: { played: 'fikret.rank', within: 200 }, does: 'fikret.rank', at: 'gate', looks: 'street' },
  { says: 'fikret.waits.6', if: { all: [quiet, { played: 'fikret.sits', within: 60 }] }, does: 'fikret.sits', at: 'chair' },
  { says: 'fikret.talks.1', if: both, does: 'fikret.says' },
  { says: 'fikret.talks.2', if: { all: [both, { played: 'fikret.arms' }] }, does: 'fikret.arms' },
  { says: 'fikret.talks.3', if: both, does: 'fikret.says' },
  { says: 'fikret.talks.6', if: { all: [work, { is: 'silent', of: { min: 30 } }] }, does: 'fikret.listens', looks: 'you' },
  { says: 'fikret.talks.4', if: { all: [both, { played: 'fikret.pocket' }, { is: 'silent', of: { min: 30 } }] }, does: 'fikret.pocket', at: 'passenger', looks: 'nothing', hush: 6 },
  { says: 'fikret.whispers.1', if: { all: [both, { played: 'fikret.mirror', within: 60 }] }, does: 'fikret.whispers', at: 'roof', looks: 'car', hush: 4 },
  { says: 'fikret.whispers.3', if: { all: [busy, quiet, { lately: 'bolt.turned', within: 15 }, { played: 'fikret.whispers' }] }, does: 'fikret.whispers', at: 'roof', looks: 'hands' },
  { says: 'fikret.whispers.2', if: { all: [both, { played: 'fikret.pats', within: 40 }] }, does: 'fikret.whispers', at: 'roof', looks: 'car', hush: 5 },
  { says: 'fikret.talks.7', if: both, does: 'fikret.pats', at: 'roof', looks: 'car' },
  { says: 'fikret.talks.8', if: both, does: 'fikret.says' },
  { says: 'fikret.talks.5', if: { is: 'hour', of: { min: 16 } }, does: 'fikret.stretches', hush: 4 },
  { says: 'fikret.asides.1', if: quiet, does: 'fikret.stands' },
  { says: 'fikret.asides.2', if: quiet, does: 'fikret.says' },
  { says: 'fikret.asides.3', if: { all: [quiet, { is: 'hour', of: { min: 12 } }] }, does: 'fikret.stretches' },
  { says: 'fikret.asides.4', if: { all: [quiet, { played: 'sabri.lunch', within: 900 }] }, does: 'fikret.listens', looks: 'bench' },
  { says: 'fikret.asides.6', if: quiet, does: 'fikret.says' },
  { says: 'fikret.asides.7', if: { all: [quiet, { is: 'weather', of: ['rain', 'grey', 'snow'] }] }, does: 'fikret.stretches' },
  { says: 'fikret.asides.8', if: { all: [quiet, { played: 'fikret.price list' }] }, does: 'fikret.price list', at: 'calendar' },

  // ---- Sabri Usta: of some use, now and then
  { says: 'sabri.shouts.1', if: { all: [quiet, { played: 'hayri.broom', within: 300 }] }, does: 'sabri.looks up' },
  { says: 'sabri.shouts.3', if: { all: [quiet, { played: 'fikret.arrives', within: 400 }] }, does: 'sabri.post', at: 'gate', looks: 'street' },
  { says: 'sabri.shouts.5', if: { all: [quiet, { played: 'cat.watches', within: 200 }] }, does: 'sabri.sits', at: 'stool', looks: 'cat' },
  { says: 'sabri.shouts.7', if: { all: [quiet, { played: 'street.radio', within: 60 }] }, does: 'sabri.sits', at: 'stool' },
  { says: 'sabri.shouts.8', if: { all: [quiet, { played: 'fikret.cloth', within: 200 }] }, does: 'sabri.looks up' },
  { says: 'sabri.aloud.7', if: { all: [quiet, { played: 'seref.puts', within: 400 }, { is: 'stage', of: ['none', 'done', 'talk'] }] }, does: 'sabri.booms', at: 'stool' },
];

/** What goes with a line the rules have given somebody: no other person would do it like that. */
export const bearings: readonly Bearing[] = [
  // ---- Hayri Bey
  { who: 'hayri', line: 'telling.noise', does: 'hayri.says', at: 'your side', looks: 'engine' },
  { who: 'hayri', line: 'telling.notes', does: 'hayri.lays book', at: 'your side', with: 'notebook', looks: 'notebook' },
  { who: 'hayri', line: ['claim.believes', 'claim.relieved', 'claim.doubts'], does: 'hayri.listens', at: 'your side' },
  { who: 'hayri', line: 'shake.usual', does: 'hayri.gives hand', at: 'you', looks: 'hands' },
  { who: 'hayri', line: 'shake.deal', does: 'hayri.other hand', at: 'you', looks: 'you', hush: 2 },
  { who: 'hayri', line: 'shake.insulted', does: 'hayri.wallet', with: 'wallet', looks: 'wallet', hush: 5 },
  { who: 'hayri', line: 'hand.pays', does: 'hayri.drops money', at: 'you', with: 'money', looks: 'nothing' },
  { who: 'hayri', line: 'hand.new', does: 'hayri.listens', at: 'your side', looks: 'engine', hush: 3 },
  { who: 'hayri', line: 'hand.old_part', does: 'hayri.hand out', at: 'you', looks: 'hands' },
  { who: 'hayri', line: 'old_part.right', does: 'hayri.wraps', at: 'you', with: 'part' },
  { who: 'hayri', line: ['old_part.wrong', 'old_part.gone'], does: 'hayri.quiet', looks: 'hands', hush: 4 },
  { who: 'hayri', line: 'own.hears', does: 'hayri.quiet', at: 'your side', looks: 'engine', hush: 3 },
  { who: 'hayri', line: 'amends.refuses', does: 'hayri.quiet', looks: 'you', hush: 5 },
  { who: 'hayri', line: 'thanks.says', does: 'hayri.hat in hands', looks: 'you', hush: 4 },

  // ---- Fikret
  { who: 'fikret', line: ['telling.noise', 'telling.limp'], does: 'fikret.says', at: 'roof', looks: 'car' },
  { who: 'fikret', line: ['claim.believes', 'claim.relieved', 'claim.doubts'], does: 'fikret.listens', at: 'your side', looks: 'you' },
  { who: 'fikret', line: ['shake.usual', 'shake.insulted'], does: 'fikret.spits', at: 'you', looks: 'you' },
  { who: 'fikret', line: 'shake.offers', does: 'fikret.enjoys', at: 'you', looks: 'you' },
  { who: 'fikret', line: 'shake.deal', does: 'fikret.enjoys', at: 'you', looks: 'you', hush: 1 },
  { who: 'fikret', line: 'hand.pays', does: 'fikret.slaps', at: 'you', with: 'money', looks: 'you' },
  { who: 'fikret', line: 'hand.new', does: 'fikret.listens', at: 'your side', looks: 'engine', hush: 3 },
  { who: 'fikret', line: 'hand.old_part', does: 'fikret.hand out', at: 'you', looks: 'hands' },
  { who: 'fikret', line: 'old_part.right', does: 'fikret.weighs it', at: 'you', with: 'part', looks: 'part' },
  { who: 'fikret', line: ['old_part.wrong', 'old_part.gone'], does: 'fikret.listens', looks: 'you', hush: 5 },
  { who: 'fikret', line: 'own.hears', does: 'fikret.listens', at: 'your side', looks: 'you', hush: 3 },
  { who: 'fikret', line: 'amends.refuses', does: 'fikret.listens', looks: 'you', hush: 5 },
  { who: 'fikret', line: 'thanks.says', does: 'fikret.says', looks: 'floor', hush: 4 },

  // ---- Everybody else
  { who: 'seref', line: 'shake.middle', does: 'seref.hand', at: 'you', looks: 'hands' },
  { who: 'seref', line: 'street.seref', does: 'seref.stays', at: 'bench', with: 'tray', hush: 2 },
  // In white, with both hands full of dress. Everything else she does like anybody.
  { who: 'bride', line: ['telling.noise', 'answer.now'], if: { is: 'feast' }, does: 'any.says', at: 'your side', looks: 'you', hush: 2 },
  { who: 'bride', line: 'hand.pays', if: { is: 'feast' }, does: 'any.says', at: 'pay', with: 'money', looks: 'hands' },
  { who: 'bride', line: ['hand.new', 'own.hears', 'claim.relieved'], if: { is: 'feast' }, does: 'any.says', looks: 'you', hush: 3 },
  { who: 'bride', line: 'answer.mine', if: { is: 'feast' }, does: 'any.says', at: 'tail', looks: 'nothing', hush: 4 },
  { who: 'anybody', line: 'shake.usual', does: 'any.hand', at: 'you', looks: 'hands' },
  { who: 'anybody', line: 'shake.offers', does: 'any.hand', at: 'you', looks: 'you' },
  { who: 'anybody', line: 'hand.pays', does: 'any.pays', at: 'you', with: 'money', looks: 'hands' },
  { who: 'anybody', line: 'hand.old_part', does: 'any.hand out', at: 'you', looks: 'hands' },
  { who: 'anybody', line: 'hand.new', does: 'any.listens', at: 'your side', looks: 'engine', hush: 3 },
  { who: 'anybody', line: 'own.hears', does: 'any.listens', looks: 'you', hush: 3 },
  { who: 'anybody', line: 'thanks.says', does: 'any.nods', looks: 'you', hush: 4 },
];
