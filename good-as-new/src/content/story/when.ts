/**
 * What has to be there for an act to be seen at all: the thing, the weather, the job or the person its
 * words speak of. Whoever writes a scene needn't think of it, for it holds wherever the act is asked for:
 * a habit is passed over, and in a scene somebody else's row is taken, or he simply stands there.
 * `comer` is whoever does it.
 */
import type { ActId } from './acts.ts';
import type { Cond, Facts } from './types.ts';

const sky = (...of: readonly Facts['weather'][]): Cond => ({ is: 'weather', of });
const sun = sky('sun');
const rain = sky('rain');
const noRain = sky('sun', 'grey', 'snow');
const here = (who: string): Cond => ({ here: who });
const today = (played: ActId): Cond => ({ played, day: 'today' });
/** One stands in the pit. */
const car: Cond = { not: { is: 'stage', of: 'none' } };
const theirs: Cond = { all: [here('owner'), { is: 'near' }] };
/** Their own, and they are here with it. */
const own: Cond = { all: [{ is: 'owner', of: 'comer' }, { is: 'near' }] };
const scream: Cond = { is: 'scream' };
const steam: Cond = { any: [{ is: 'steam' }, { lately: 'engine.boiled', within: 60 }] };
/** With an engine in it that runs, or that nobody has any reason to doubt. */
const drives: Cond = { not: { any: [{ is: 'towed', of: 'comer' }, { is: 'pushed', of: 'comer' }] } };
/** You are where hands, sleeves and whispers get to, and not out in the street. */
const inHere: Cond = { not: { is: 'you', of: 'out' } };
/** She stands in here, in white. */
const white: Cond = { all: [{ is: 'feast' }, here('bride')] };
/** Her cousins have been at it, and nobody has taken them off. */
const tins: Cond = { is: 'behind', of: 'tins' };
const free = (spot: 'chair'): Cond => ({ not: { is: 'taken', of: spot } });

export const WHEN: Readonly<Partial<Record<ActId, Cond>>> = {
  'sabri.stands': inHere,
  'sabri.sits': inHere,
  'sabri.booms': inHere,
  'sabri.whispers': inHere,
  'sabri.knocks': inHere,
  'sabri.dust': inHere,
  'sabri.crowded': inHere,
  'sabri.follows': inHere,
  'sabri.lends': inHere,
  'sabri.breathes': inHere,
  'sabri.pours': inHere,
  'sabri.broom': inHere,
  'sabri.round your feet': inHere,
  'sabri.watch': inHere,
  'sabri.no fever': inHere,
  'sabri.shrugs': inHere,
  'sabri.sorry': inHere,
  'sabri.gives spanner': inHere,
  'sabri.gives rag': inHere,
  'sabri.gives tea': inHere,
  'sabri.pulls down': inHere,
  'sabri.takes you in': { is: 'you', of: 'out' },
  'sabri.lips': theirs,
  'sabri.owner': theirs,
  'sabri.tape': { lately: 'patch.put', within: 40, where: { material: 'tape' } },
  'sabri.shelf': { is: 'stuff', of: 'tape' },
  'sabri.fans': steam,
  'sabri.fly': sky('sun', 'grey'),
  'sabri.washer': { is: 'engine' },
  'sabri.page shakes': { is: 'engine' },
  'sabri.spoon': { is: 'engine' },
  'sabri.chews': { all: [inHere, today('sabri.lunch')] },
  'sabri.his glass': { all: [inHere, today('sabri.tea on wing')] },
  // There is one of yours if somebody has poured you one, and if you haven't drunk it.
  'sabri.other glass': { all: [{ any: [today('seref.puts'), today('sabri.pours'), today('sabri.gives tea')] }, { not: { lately: 'you.drinks', within: 110 } }] },
  'shop.glass empty': today('sabri.other glass'),
  'sabri.takes rod': { is: 'rod' },
  'sabri.sets rod': { is: 'rod' },
  'sabri.goes without looking': { any: [today('sabri.gives key'), today('sabri.takes down key')] },
  'sabri.goes past nail': today('sabri.hangs key'),
  'sabri.takes down key': { played: 'sabri.hangs key' },
  'shop.key on nail': { played: 'sabri.hangs key' },
  'sabri.post rain': rain,
  'sabri.goodbye': { any: [car, { lately: 'job.handed', within: 90 }] },
  'sabri.counts to four': { any: [today('sabri.counts'), today('sabri.counts again')] },
  'sabri.goes to Vahit': noRain,
  'sabri.runs to Vahit': rain,
  'sabri.back from Vahit': { any: [today('sabri.goes to Vahit'), today('sabri.runs to Vahit')] },

  'hayri.mouths': scream,
  'hayri.collar': sky('rain', 'grey', 'snow'),
  'hayri.umbrella': rain,
  'hayri.headlamp': car,
  'hayri.tail': own,
  'hayri.passenger door': own,
  'hayri.sits car': own,
  'hayri.glass back': today('hayri.empty glass'),
  'hayri.drinks it': today('hayri.offers'),
  'hayri.wipes again': { all: [inHere, today('hayri.offers')] },
  'hayri.leans in': inHere,
  'hayri.holds lamp': inHere,
  'hayri.gives hand': inHere,
  'hayri.leaves key': inHere,
  'hayri.takes book': today('hayri.lays book'),
  'hayri.takes seed': here('fikret'),
  'hayri.keeps shell': today('hayri.takes seed'),
  'hayri.gets in': drives,
  'hayri.four metres': drives,
  'hayri.drives off': drives,
  'hayri.drives home': drives,

  'fikret.with it': scream,
  'fikret.leans in': inHere,
  'fikret.crowded': inHere,
  'fikret.chain': car,
  'fikret.mirror': own,
  'fikret.whispers': own,
  'fikret.pats': own,
  'fikret.pocket': own,
  'fikret.boot': own,
  'fikret.cloth': own,
  'fikret.sign': own,
  'fikret.mat': own,
  'fikret.tyre': own,
  'fikret.roof': own,
  'fikret.to the car': { is: 'owner', of: 'comer' },
  'fikret.shell': today('fikret.seeds'),
  'fikret.offers seeds': here('hayri'),
  'fikret.sees him': here('sabri'),
  'fikret.roof again': today('fikret.roof'),
  'fikret.gets in': drives,
  'fikret.hoots': drives,
  'fikret.drives off': drives,
  'fikret.drives home': drives,

  'any.tarp': here('sabri'),
  'any.asks sabri': here('sabri'),
  'any.stays outside': rain,
  'any.waits for you': inHere,
  // It goes from hand to hand.
  'any.pays': inHere,
  'fikret.slaps': inHere,
  'any.window': own,
  'any.pit': car,
  'any.gets in': drives,
  'any.drives off': drives,
  'any.drives home': drives,

  'street.wedding stops': noRain,
  'street.wedding stops, rain': rain,
  'bride.steps out': noRain,
  'bride.steps out, rain': rain,
  'bride.holds': white,
  'bride.rustles': white,
  'bride.counts': { all: [white, today('bride.rustles')] },
  'bride.veil': white,
  'bride.chair': white,
  'bride.card': white,
  'bride.stork': white,
  'bride.lifts': white,
  'bride.ring': white,
  'bride.window': { all: [white, here('father')] },
  'bride.accuses': { all: [white, tins, { is: 'engine' }] },
  'bride.stamped': { lately: 'job.glove', within: 60, where: { black: true } },
  'bride.unstamped': { lately: 'job.glove', within: 60, where: { wiped: true } },
  'bride.makes room': { all: [rain, { is: 'you', of: 'out' }] },
  'bride.makes room, dry': { all: [noRain, { is: 'you', of: 'out' }] },
  'father.pane': sky('rain', 'grey', 'snow'),
  'father.laughs': tins,
  'sabri.to the wall': tins,
  'sabri.back to the wall': today('sabri.to the wall'),
  'sabri.left over': { all: [inHere, today('sabri.to the wall')] },
  'sabri.laughs': white,
  'sabri.pocket': today('bride.ring'),
  'sabri.pin': { all: [inHere, today('bride.looks at it')] },
  'cat.tink': tins,
  'cat.dress': white,
  'seref.stops': tins,
  'street.apron': today('seref.stops'),
  'seref.passport': today('seref.stops'),
  'street.both arms': { is: 'feast' },
  'street.one metre': { all: [{ is: 'feast' }, noRain] },
  'cengiz.whitest': white,
  'street.takes tins': tins,
  'street.convoy, tins': tins,
  'street.flowers': { is: 'flowers', of: 'morning' },

  'seref.brings': car,
  'seref.puts': here('sabri'),
  'cengiz.looks': noRain,

  'shop.sun': sun,
  'shop.dust': sun,
  'shop.stove': sun,
  'shop.noon': sun,
  'shop.grey light': sky('grey', 'snow'),
  'shop.dark corners': here('sabri'),
  'shop.climbs': sun,
  'shop.long shadow': sun,
  'shop.afternoon': sun,
  'shop.evening': sun,
  'shop.grey afternoon': sky('grey', 'snow'),
  'shop.wet afternoon': rain,
  'shop.drip': rain,
  'shop.bucket': today('shop.drip'),
  'shop.plop': rain,
  'shop.plink': today('shop.plop'),
  'cat.chair': free('chair'),
  'cat.bonnet': { is: 'waiting' },
  'street.ball': { all: [car, noRain] },
  'street.quinces': car,
  'street.umbrella': rain,
  'street.gutter': rain,
  'street.siesta': sun,
  'street.pavement': noRain,
  'gap.cloud': sky('grey', 'rain'),
  // Whoever is stuck somewhere doesn't roll by.
  'gap.cream': { not: { lately: 'passes', within: 110, where: { who: 'hayri' } } },
  'rain.first': rain,
  'rain.roof': rain,
  'rain.eases': rain,
  'tow.light': rain,
  'tow.stops': rain,
  'tow.sets down': rain,
};
