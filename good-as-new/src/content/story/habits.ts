/**
 * What people do when nothing asks anything of them. Every row has a reason (`if`), a place and a rest,
 * and nobody does the same thing twice running. What has just happened pulls hardest: whoever saw you
 * drop a bolt looks at the floor, and not at the calendar. How often on one day the act itself knows
 * (`acts.ts`), so a long day needs many of them, and in between somebody may just sit there.
 */
import type { Cond, Habit } from './types.ts';

const quiet: Cond = { is: 'engine', of: false };
const runs: Cond = { is: 'engine' };
const dropped: Cond = { any: [{ lately: 'bolt.stripped', within: 14 }, { lately: 'thing.lost', within: 14 }, { lately: 'thing.struck', within: 14 }] };
/** The car they came in stands in here, and they are allowed to be fond of it. */
const theirs: Cond = { is: 'near' };
const nobodyWorks: Cond = { any: [{ is: 'idle', of: { min: 15 } }, { is: 'stage', of: ['none', 'done'] }] };
const youWork: Cond = { all: [{ is: 'stage', of: ['talk', 'work'] }, { is: 'idle', of: { max: 12 } }] };

const sabri: readonly Habit[] = [
  { who: 'sabri', does: 'sabri.rings', at: ['his wing'], with: 'glass', if: runs, looks: 'glass', rest: 150, pull: 2 },
  { who: 'sabri', does: 'sabri.washer', at: ['his bench'], if: { all: [runs, { is: 'runs', of: { min: 10 } }] }, looks: 'part', rest: 9000, pull: 2 },
  { who: 'sabri', does: 'sabri.page shakes', at: ['his wing'], with: 'newspaper', if: { all: [runs, { is: 'runs', of: { min: 8 } }] }, looks: 'newspaper', rest: 9000, pull: 2 },
  { who: 'sabri', does: 'sabri.spoon', at: ['his wing'], if: { all: [runs, { is: 'runs', of: { min: 12 } }, { played: 'the farewell' }] }, looks: 'nothing', rest: 9000, pull: 2.5 },
  { who: 'sabri', does: 'sabri.sole', at: ['his wing'], if: { all: [runs, { is: 'runs', of: { min: 25 } }] }, rest: 2400, pull: 3 },
  { who: 'sabri', does: 'sabri.shoe', at: ['stool'], if: dropped, looks: 'floor', rest: 40, pull: 9 },
  { who: 'sabri', does: 'sabri.cold tea', at: ['stool'], with: 'glass', if: quiet, looks: 'glass', rest: 500 },
  { who: 'sabri', does: 'sabri.paper', at: ['stool'], with: 'newspaper', if: quiet, looks: 'newspaper', rest: 330, pull: 1.4 },
  { who: 'sabri', does: 'sabri.glasses', at: ['stool'], if: { all: [quiet, { played: 'sabri.paper', within: 900 }] }, rest: 1500 },
  { who: 'sabri', does: 'sabri.nuts', at: ['his bench'], if: quiet, looks: 'you', rest: 320 },
  { who: 'sabri', does: 'sabri.hangs', at: ['spanners'], with: 'spanner', if: quiet, looks: 'spanner', rest: 420 },
  { who: 'sabri', does: 'sabri.post', at: ['post'], if: quiet, looks: 'street', rest: 480 },
  { who: 'sabri', does: 'sabri.tarp', at: ['tarp'], if: { all: [quiet, nobodyWorks, { not: { played: 'sabri.asks tarp', day: 'today' } }] }, rest: 1500, pull: 0.8 },
  { who: 'sabri', does: 'sabri.cat', at: ['stool'], if: { all: [quiet, { is: 'hour', of: { min: 9 } }] }, looks: 'nothing', rest: 2600, pull: 0.8 },
  { who: 'sabri', does: 'sabri.lunch', at: ['his bench'], if: { all: [{ is: 'hour', of: [12, 13] }, { not: { any: [{ played: 'sabri.beans', day: 'today' }, { played: 'sabri.soup', day: 'today' }] } }] }, rest: 9000, pull: 6 },
  { who: 'sabri', does: 'sabri.chews', at: ['stool'], if: { all: [{ played: 'sabri.lunch', within: 300 }, youWork] }, looks: 'hands', rest: 9000, pull: 8 },
  { who: 'sabri', does: 'sabri.dust', at: ['you'], if: { all: [quiet, { is: 'idle', of: { min: 20 } }] }, looks: 'you', rest: 2600 },
  { who: 'sabri', does: 'sabri.lips', at: ['stool'], if: { all: [quiet, theirs, { is: 'silent', of: { max: 10 } }] }, looks: 'owner', rest: 700, pull: 2 },
  { who: 'sabri', does: 'sabri.dozes', at: ['stool'], if: { all: [quiet, { is: 'hour', of: { min: 14 } }] }, looks: 'nothing', rest: 2000 },
  { who: 'sabri', does: 'sabri.hums', at: ['stool'], if: { all: [quiet, youWork, { is: 'silent', of: { min: 25 } }] }, looks: 'hands', rest: 1500, pull: 1.5 },
  { who: 'sabri', does: 'sabri.hook', at: ['spanners'], with: 'spanner', if: { all: [quiet, { is: 'number', of: { min: 2 } }] }, looks: 'spanner', rest: 9000 },
  { who: 'sabri', does: 'sabri.short leg', at: ['his bench'], with: 'newspaper', if: { all: [quiet, { played: 'sabri.paper' }, { is: 'hour', of: { min: 10 } }] }, rest: 9000 },
  { who: 'sabri', does: 'sabri.round your feet', at: ['you'], with: 'broom', if: { all: [quiet, { is: 'stage', of: 'work' }, { is: 'idle', of: { min: 10 } }] }, looks: 'floor', rest: 9000, pull: 1.5 },
  { who: 'sabri', does: 'sabri.apple', at: ['bench'], if: { all: [quiet, { is: 'hour', of: { min: 14 } }] }, rest: 9000, pull: 1.5 },
  { who: 'sabri', does: 'sabri.shares tea', at: ['you'], with: 'glass', if: { all: [quiet, { is: 'stage', of: 'work' }, { is: 'idle', of: { min: 12 } }] }, looks: 'glass', rest: 9000, pull: 1.5 },
  { who: 'sabri', does: 'sabri.wire', at: ['his bench'], with: 'part', if: quiet, looks: 'part', rest: 900 },
  { who: 'sabri', does: 'sabri.sugar', at: ['stool'], with: 'glass', if: quiet, looks: 'glass', rest: 1000 },
  { who: 'sabri', does: 'sabri.winds', at: ['stool'], if: { all: [quiet, { is: 'silent', of: { min: 6 } }] }, looks: 'nothing', rest: 9000 },
  { who: 'sabri', does: 'sabri.label', at: ['his bench'], if: quiet, looks: 'hands', rest: 2600 },
  { who: 'sabri', does: 'sabri.fly', at: ['stool'], if: { all: [quiet, { is: 'silent', of: { min: 10 } }, { is: 'weather', of: ['sun', 'grey'] }] }, looks: 'nothing', rest: 2600 },
  { who: 'sabri', does: 'sabri.salutes', at: ['gate'], if: quiet, looks: 'street', rest: 3600 },
  { who: 'sabri', does: 'sabri.bulb', at: ['his bench'], if: quiet, looks: 'hands', rest: 9000, pull: 0.8 },
  { who: 'sabri', does: 'sabri.leaf', at: ['calendar'], if: { all: [quiet, { is: 'hour', of: { max: 12 } }] }, looks: 'calendar', rest: 9000 },
  { who: 'sabri', does: 'sabri.string', at: ['his bench', 'stool'], if: quiet, looks: 'hands', rest: 9000 },
  { who: 'sabri', does: 'sabri.button', at: ['stool'], if: { all: [quiet, { is: 'silent', of: { min: 8 } }] }, looks: 'hands', rest: 9000 },
  { who: 'sabri', does: 'sabri.vice', at: ['his bench'], if: quiet, looks: 'hands', rest: 9000 },
  { who: 'sabri', does: 'sabri.biscuits', at: ['his bench', 'shelf'], if: quiet, looks: 'hands', rest: 9000 },
  { who: 'sabri', does: 'sabri.wall', at: ['spanners'], if: { all: [quiet, { is: 'silent', of: { min: 6 } }] }, looks: 'nothing', rest: 9000 },
  { who: 'sabri', does: 'sabri.cushion', at: ['stool'], if: quiet, looks: 'hands', rest: 9000 },
  { who: 'sabri', does: 'sabri.file', at: ['his bench'], if: { all: [quiet, youWork] }, looks: 'hands', rest: 9000 },
  { who: 'sabri', does: 'sabri.tyre leans', at: ['shelf'], if: quiet, looks: 'nothing', rest: 9000 },
  { who: 'sabri', does: 'sabri.sits', at: ['stool'], if: quiet, looks: 'hands', rest: 45, pull: 0.7 },
];

const hayri: readonly Habit[] = [
  { who: 'hayri', does: 'hayri.floor', if: dropped, looks: 'floor', rest: 40, pull: 9 },
  { who: 'hayri', does: 'hayri.steadies', at: ['roof', 'passenger'], if: { all: [theirs, { is: 'loud' }] }, looks: 'engine', rest: 120, pull: 7 },
  { who: 'hayri', does: 'hayri.leans in', at: ['your side'], if: { all: [theirs, youWork] }, looks: 'hands', rest: 70, pull: 2 },
  { who: 'hayri', does: 'hayri.listens', at: ['your side'], if: { all: [theirs, runs] }, looks: 'engine', rest: 45, pull: 4 },
  { who: 'hayri', does: 'hayri.hat', if: quiet, with: 'hat', looks: 'hat', rest: 640 },
  { who: 'hayri', does: 'hayri.empty glass', at: ['chair'], with: 'glass', if: { all: [quiet, { is: 'tea' }] }, looks: 'glass', rest: 800, pull: 2 },
  { who: 'hayri', does: 'hayri.writes', with: 'notebook', if: { any: [{ lately: 'engine.started', within: 25 }, { lately: 'car.stopped', within: 25 }, { is: 'silent', of: { min: 20 } }] }, looks: 'notebook', rest: 400, pull: 2 },
  { who: 'hayri', does: 'hayri.thermos', at: ['chair', 'step'], with: 'thermos', if: quiet, rest: 900 },
  { who: 'hayri', does: 'hayri.map', at: ['bench'], if: { all: [quiet, { is: 'silent', of: { min: 10 } }] }, looks: 'nothing', rest: 1800 },
  { who: 'hayri', does: 'hayri.shoe', if: quiet, looks: 'floor', rest: 700 },
  { who: 'hayri', does: 'hayri.laces', at: ['step'], if: quiet, rest: 900 },
  { who: 'hayri', does: 'hayri.calendar', at: ['calendar'], if: quiet, looks: 'calendar', rest: 800 },
  { who: 'hayri', does: 'hayri.broom', at: ['tail'], with: 'broom', if: { all: [quiet, { is: 'silent', of: { min: 15 } }] }, rest: 1100 },
  { who: 'hayri', does: 'hayri.lips', if: { all: [quiet, theirs, { is: 'stage', of: 'talk' }] }, looks: 'engine', rest: 600, pull: 1.5 },
  { who: 'hayri', does: 'hayri.bread', at: ['gate'], with: 'bread', if: quiet, looks: 'street', rest: 2400 },
  { who: 'hayri', does: 'hayri.makes way', at: ['tail', 'roof'], if: { all: [quiet, { is: 'idle', of: { max: 8 } }] }, rest: 900 },
  { who: 'hayri', does: 'hayri.passenger door', at: ['passenger'], if: { all: [quiet, theirs, { is: 'silent', of: { min: 20 } }] }, rest: 2600, pull: 0.8 },
  { who: 'hayri', does: 'hayri.tail', at: ['tail'], with: 'handkerchief', if: theirs, rest: 1600 },
  { who: 'hayri', does: 'hayri.sits car', at: ['seat'], if: { all: [quiet, theirs, { is: 'silent', of: { min: 25 } }] }, looks: 'nothing', rest: 9000 },
  { who: 'hayri', does: 'hayri.holds lamp', at: ['your side'], with: 'lamp', if: { all: [theirs, youWork, { is: 'you', of: ['under', 'engine'] }, { is: 'stage', of: 'work' }] }, looks: 'nothing', rest: 9000, pull: 2 },
  { who: 'hayri', does: 'hayri.glass back', at: ['step', 'gate'], with: 'glass', if: { all: [quiet, { played: 'hayri.empty glass', within: 400 }] }, looks: 'street', rest: 9000, pull: 1.5 },
  { who: 'hayri', does: 'hayri.weighs', at: ['bench'], with: 'spanner', if: quiet, rest: 1200 },
  { who: 'hayri', does: 'hayri.sits', at: ['chair', 'tyres'], if: quiet, looks: 'hands', rest: 440 },
  { who: 'hayri', does: 'hayri.collar', at: ['step', 'gate'], if: { all: [quiet, { is: 'weather', of: ['rain', 'grey', 'snow'] }] }, rest: 700 },
  { who: 'hayri', does: 'hayri.looks out', at: ['gate'], if: quiet, looks: 'street', rest: 420 },
  { who: 'hayri', does: 'hayri.coat', at: ['step', 'gate'], if: quiet, rest: 1500 },
  { who: 'hayri', does: 'hayri.headlamp', at: ['tail'], if: { all: [quiet, theirs] }, looks: 'car', rest: 9000 },
  { who: 'hayri', does: 'hayri.edge', at: ['tail', 'roof'], if: { all: [quiet, { is: 'silent', of: { min: 8 } }] }, looks: 'floor', rest: 9000 },
  { who: 'hayri', does: 'hayri.tins', at: ['bench', 'calendar'], if: quiet, looks: 'nothing', rest: 9000 },
  { who: 'hayri', does: 'hayri.washer', at: ['bench'], if: { all: [quiet, { is: 'idle', of: { max: 25 } }] }, looks: 'hands', rest: 9000 },
  { who: 'hayri', does: 'hayri.peppermint', if: { all: [quiet, { is: 'silent', of: { min: 14 } }] }, looks: 'hands', rest: 9000, pull: 1.5 },
  { who: 'hayri', does: 'hayri.umbrella', at: ['bench'], with: 'umbrella', if: { all: [quiet, { is: 'weather', of: 'rain' }] }, rest: 9000, pull: 1.5 },
  { who: 'hayri', does: 'hayri.stands', at: ['roof'], looks: 'hands', rest: 40, pull: 0.6 },
];

const fikret: readonly Habit[] = [
  { who: 'fikret', does: 'fikret.floor', if: dropped, looks: 'floor', rest: 40, pull: 9 },
  // Twice, and each time in another way. If it should ever come round, his fingers are up there (`quiet`).
  { who: 'fikret', does: 'fikret.roof', at: ['roof'], if: { all: [theirs, runs, { is: 'limps' }] }, looks: 'nothing', rest: 90, pull: 6 },
  { who: 'fikret', does: 'fikret.roof again', at: ['roof'], if: { all: [theirs, runs, { is: 'limps' }, { not: { played: 'fikret.roof', within: 90 } }] }, looks: 'engine', rest: 90, pull: 5 },
  { who: 'fikret', does: 'fikret.with it', at: ['gate', 'post'], if: { is: 'scream' }, looks: 'engine', rest: 600, pull: 6 },
  { who: 'fikret', does: 'fikret.to the car', if: { all: [quiet, theirs, { is: 'silent', of: { min: 8 } }] }, looks: 'car', rest: 2600 },
  { who: 'fikret', does: 'fikret.whistles', if: { lately: 'bolt.cracked', within: 10 }, looks: 'hands', rest: 200, pull: 6 },
  { who: 'fikret', does: 'fikret.leans in', at: ['your side'], if: { all: [theirs, youWork] }, looks: 'hands', rest: 75, pull: 2 },
  { who: 'fikret', does: 'fikret.seeds', at: ['post', 'gate', 'chair'], with: 'seeds', if: quiet, looks: 'hands', rest: 300, pull: 1.4 },
  { who: 'fikret', does: 'fikret.shell', at: ['post', 'bench'], with: 'shell', if: { all: [quiet, { played: 'fikret.seeds', within: 400 }] }, rest: 800, pull: 1.5 },
  { who: 'fikret', does: 'fikret.counts', at: ['gate', 'post'], with: 'wallet', if: { is: 'stage', of: ['talk', 'work'] }, looks: 'street', rest: 900 },
  { who: 'fikret', does: 'fikret.wrist', if: { is: 'silent', of: { min: 15 } }, looks: 'nothing', rest: 420 },
  { who: 'fikret', does: 'fikret.chain', at: ['roof'], if: quiet, rest: 1100 },
  { who: 'fikret', does: 'fikret.tyre', at: ['tail'], if: { all: [quiet, theirs] }, looks: 'you', rest: 1400 },
  { who: 'fikret', does: 'fikret.mirror', at: ['roof'], if: { all: [quiet, theirs] }, looks: 'car', rest: 420, pull: 1.6 },
  { who: 'fikret', does: 'fikret.pats', at: ['roof', 'tail'], if: { all: [quiet, theirs, { is: 'stage', of: 'work' }] }, looks: 'car', rest: 700 },
  { who: 'fikret', does: 'fikret.pocket', at: ['passenger'], if: { all: [quiet, theirs] }, rest: 2600, pull: 1.3 },
  { who: 'fikret', does: 'fikret.rank', at: ['gate'], if: quiet, looks: 'street', rest: 500 },
  { who: 'fikret', does: 'fikret.stretches', at: ['post', 'tail'], if: quiet, looks: 'nothing', rest: 800 },
  { who: 'fikret', does: 'fikret.arms', at: ['step', 'post'], if: { is: 'weather', of: ['sun', 'grey'] }, rest: 1800, pull: 0.8 },
  { who: 'fikret', does: 'fikret.price list', at: ['calendar'], if: { all: [quiet, { is: 'stage', of: ['talk', 'work'] }] }, rest: 1500 },
  { who: 'fikret', does: 'fikret.sits', at: ['chair', 'tyres'], if: quiet, looks: 'hands', rest: 440 },
  { who: 'fikret', does: 'fikret.boot', at: ['tail'], if: { all: [quiet, theirs] }, rest: 1500 },
  { who: 'fikret', does: 'fikret.cloth', at: ['tail'], with: 'rag', if: { all: [quiet, theirs] }, rest: 2000 },
  { who: 'fikret', does: 'fikret.sign', at: ['roof'], if: { all: [quiet, theirs] }, looks: 'car', rest: 9000 },
  { who: 'fikret', does: 'fikret.comb', at: ['roof', 'post'], with: 'comb', if: quiet, looks: 'nothing', rest: 9000 },
  { who: 'fikret', does: 'fikret.coin', at: ['bench'], with: 'money', if: quiet, looks: 'hands', rest: 9000 },
  { who: 'fikret', does: 'fikret.mat', at: ['gate'], if: { all: [quiet, theirs] }, looks: 'street', rest: 9000 },
  { who: 'fikret', does: 'fikret.rocks chair', at: ['chair'], if: { all: [quiet, { is: 'silent', of: { min: 8 } }] }, looks: 'chair', rest: 9000 },
  { who: 'fikret', does: 'fikret.yawns', at: ['post', 'gate'], if: { all: [quiet, { is: 'hour', of: { min: 13 } }] }, looks: 'nothing', rest: 9000 },
  { who: 'fikret', does: 'fikret.pushups', at: ['bench'], if: { all: [quiet, { is: 'silent', of: { min: 14 } }] }, looks: 'you', rest: 9000 },
  { who: 'fikret', does: 'fikret.shifts', at: ['post', 'gate'], rest: 60, looks: 'hands', pull: 0.6 },
];

/** In the dress. She can't sit down in it, and she can't lean on anything in here. */
const white: Cond = { all: [{ is: 'feast' }, { is: 'near' }] };
const inWhite: Cond = { all: [quiet, white] };
const bride: readonly Habit[] = [
  { who: 'bride', does: 'bride.lifts', if: { all: [white, { any: [dropped, { lately: 'part.off', within: 14 }, { lately: 'fluid.drained', within: 14 }] }] }, looks: 'floor', rest: 60, pull: 9 },
  { who: 'bride', does: 'bride.accuses', at: ['your side'], if: { all: [white, runs, { is: 'behind', of: 'tins' }] }, looks: 'car', rest: 9000, pull: 6 },
  { who: 'bride', does: 'bride.rustles', if: { all: [inWhite, { is: 'silent', of: { min: 3 } }] }, looks: 'nothing', rest: 9000, pull: 3 },
  { who: 'bride', does: 'bride.holds', at: ['roof', 'your side'], if: inWhite, looks: 'floor', rest: 9000, pull: 2 },
  { who: 'bride', does: 'bride.clock', if: inWhite, looks: 'nothing', rest: 240, pull: 1.6 },
  { who: 'bride', does: 'bride.window', at: ['passenger', 'roof'], if: { all: [inWhite, { is: 'silent', of: { min: 6 } }] }, looks: 'car', rest: 9000, pull: 2 },
  { who: 'bride', does: 'bride.stork', at: ['roof', 'gate'], if: inWhite, looks: 'nothing', rest: 9000 },
  { who: 'bride', does: 'bride.chair', at: ['chair', 'step'], if: inWhite, looks: 'chair', rest: 9000 },
  { who: 'bride', does: 'bride.counts', if: inWhite, looks: 'hands', rest: 9000, pull: 1.5 },
  { who: 'bride', does: 'bride.card', at: ['your side'], if: inWhite, looks: 'car', rest: 9000 },
  { who: 'bride', does: 'bride.today', at: ['calendar'], if: inWhite, looks: 'calendar', rest: 9000 },
  { who: 'bride', does: 'bride.prices', at: ['calendar'], if: inWhite, looks: 'nothing', rest: 9000 },
  { who: 'bride', does: 'bride.veil', if: inWhite, looks: 'nothing', rest: 9000 },
];
/** He has come along, and he stays in there. */
const father: readonly Habit[] = [
  { who: 'father', does: 'father.cries', at: ['back seat'], with: 'handkerchief', looks: 'nothing', rest: 90, pull: 1.2 },
  { who: 'father', does: 'father.clutch', at: ['back seat'], if: { any: [runs, { is: 'silent', of: { min: 8 } }] }, looks: 'nothing', rest: 9000, pull: 1.5 },
  { who: 'father', does: 'father.pane', at: ['back seat'], if: quiet, looks: 'you', rest: 9000 },
  { who: 'father', does: 'father.ashtray', at: ['back seat'], if: { all: [quiet, { is: 'silent', of: { min: 6 } }] }, looks: 'hands', rest: 9000 },
  { who: 'father', does: 'father.key', at: ['back seat'], with: 'key', if: quiet, looks: 'hands', rest: 9000 },
];

/** For people who come once, and for all who have none of their own. */
const anybody: readonly Habit[] = [
  { who: 'anybody', does: 'any.floor', if: dropped, looks: 'floor', rest: 40, pull: 9 },
  { who: 'anybody', does: 'any.engine', at: ['your side'], if: { all: [theirs, youWork] }, looks: 'engine', rest: 110, pull: 2 },
  { who: 'anybody', does: 'any.listens', at: ['roof', 'your side'], if: { all: [theirs, runs] }, looks: 'engine', rest: 90, pull: 3 },
  { who: 'anybody', does: 'any.clock', looks: 'nothing', rest: 300 },
  { who: 'anybody', does: 'any.keys', with: 'key', if: quiet, rest: 420 },
  { who: 'anybody', does: 'any.street', at: ['gate', 'step'], if: quiet, looks: 'street', rest: 300 },
  { who: 'anybody', does: 'any.calendar', at: ['calendar'], if: quiet, looks: 'calendar', rest: 700 },
  { who: 'anybody', does: 'any.sleeve', at: ['bench', 'roof'], if: quiet, rest: 1300 },
  { who: 'anybody', does: 'any.tarp', at: ['post'], if: quiet, looks: 'tarp', rest: 1600 },
  { who: 'anybody', does: 'any.cat', at: ['step', 'tail'], if: quiet, rest: 1500 },
  { who: 'anybody', does: 'any.shows', at: ['chair', 'step'], if: quiet, rest: 1100 },
  { who: 'anybody', does: 'any.sits', at: ['chair', 'tyres'], if: quiet, looks: 'hands', rest: 440 },
  { who: 'anybody', does: 'any.price list', at: ['calendar'], if: quiet, rest: 9000 },
  { who: 'anybody', does: 'any.spanners', at: ['bench'], if: quiet, looks: 'spanner', rest: 9000 },
  { who: 'anybody', does: 'any.wipes hands', with: 'handkerchief', if: quiet, looks: 'hands', rest: 9000 },
  { who: 'anybody', does: 'any.pit', at: ['tail'], if: quiet, looks: 'floor', rest: 9000 },
  { who: 'anybody', does: 'any.soles', at: ['step', 'roof'], if: quiet, looks: 'floor', rest: 9000 },
  { who: 'anybody', does: 'any.hums', at: ['chair', 'step'], if: { all: [quiet, { is: 'silent', of: { min: 12 } }] }, looks: 'nothing', rest: 9000 },
  { who: 'anybody', does: 'any.window', at: ['tail', 'passenger'], if: { all: [quiet, theirs] }, looks: 'car', rest: 9000 },
  { who: 'anybody', does: 'any.stands', at: ['roof', 'gate', 'step'], looks: 'hands', rest: 45, pull: 0.6 },
];

/** Weeks later she is somebody with a car, like anybody else. */
const inJumper: readonly Habit[] = anybody.map((one) => ({ ...one, who: 'bride', if: { all: [{ is: 'feast', of: false }, ...(one.if === undefined ? [] : [one.if])] } }));

export const habits: readonly Habit[] = [...sabri, ...hayri, ...fikret, ...bride, ...father, ...anybody, ...inJumper];
