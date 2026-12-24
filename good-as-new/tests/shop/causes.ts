/**
 * Two mechanics who type. One finds each fault by what the shop tells them, mends it, says so and
 * means it. The other does what looks quickest and says it is as good as new. Both know only what
 * stands on the screen: a number they need, they read there.
 */
import type { CauseId } from '../../src/sim/index.ts';

/** `find` reads something out of what a line brought, and `@` stands for it from then on. */
export interface Step { type: string; reads?: RegExp; find?: RegExp }
export interface Play { well: readonly Step[]; badly: readonly Step[] }

const step = (type: string, reads?: RegExp, find?: RegExp): Step => ({ type, ...(reads === undefined ? {} : { reads }), ...(find === undefined ? {} : { find }) });
const START = step('start the engine; listen');

/** Off with the old belt, on with a new one, and a finger's breadth of play. */
/** As long as nothing holds the alternator the thumb feels no belt, and it ends up so tight that it sings. */
const NIPPED = 'tighten the alternator bolts; slacken the alternator bolts';
const TIGHT = 'tighten the belt until it gives a finger; tighten the alternator bolts';
/** Steam, so: along the hoses with the lamp. */
const SPLIT = step('look at the hoses', /split/, /(top hose|bottom hose|heater hose)[^.]*split/i);
const FILL = 'take the radiator cap off; fill up the radiator with water; put the radiator cap back on';

export const PLAYS: Record<CauseId, Play> = {
  belt_slack: {
    well: [
      START, step('press the belt', /two fingers|no belt|hangs loose/), step('tell them the belt needs a new one, 70'), step('<haggle>'),
      step(`stop the engine; slacken the alternator bolts; fit a new belt; ${TIGHT}`), step('press the belt', /finger's breadth/), step('start it together: good as new'),
    ],
    badly: [step('tell them the belt needs to be set, 60'), step('<haggle>'), step('rub soap on the belt'), step('good as new')],
  },
  alt_bearing: {
    well: [
      START, step('rod on the water pump'), step('rod on the alternator', /gravel|grind|rumble|growl|grumble|coarse|rough|deep/i), step('spin the alternator', /grit|grind|gravel|rough|sand/i),
      step('tell them the alternator needs a new one, 180'), step('<haggle>'),
      step(`slacken the alternator bolts; let the alternator back a lot; take the belt off; undo the alternator bolts; fit a new alternator; put the belt back on; ${NIPPED}; ${TIGHT}`),
      step('start it together: good as new'),
    ],
    badly: [step('tell them the alternator needs a new one, 180'), step('<haggle>'), step('put Engine Molasses into the gap of the alternator'), step('good as new')],
  },
  pump_bearing: {
    well: [
      START, step('rod on the alternator; rod on the water pump'), step('spin the water pump', /grit|grind|gravel|rough|sand/i), step('tell them the water pump needs a new one, 160'), step('<haggle>'),
      step(`slacken the alternator bolts; let the alternator back a lot; take the belt off; take the fan off; take the bottom hose off; fit a new water pump; tighten the water pump; put the bottom hose back on and tighten it; put the fan back on and tighten it; put the belt back on; ${TIGHT}; ${FILL}`),
      step('start it together: good as new'),
    ],
    badly: [step('tell them the water pump needs a new one, 160'), step('<haggle>'), step('put Engine Molasses into the gap of the water pump'), step('good as new')],
  },
  clamp_dirty: {
    well: [
      step('start the engine', /click|slowly|lazily/), step('look at the battery clamps', /white|crust/), step('jump lead across the clamps', /briskly/),
      step('tell them the positive clamp needs cleaning, 40'), step('<haggle>'),
      step('undo the negative clamp; take the negative clamp off; undo the positive clamp; take the positive clamp off; clean the battery clamps; put the positive clamp back on; tighten the positive clamp; put the negative clamp back on; tighten the negative clamp'),
      step('start it together: good as new'),
    ],
    badly: [step('tell them the positive clamp needs cleaning, 40'), step('<haggle>'), step('put foil on the positive clamp'), step('good as new')],
  },
  plug_fouled: {
    well: [
      START, step('pull the leads one by one', /except with lead \d|Pulling lead \d/, /(?:except with|Pulling) lead (\d)/), step('stop; take lead @ off; unscrew plug @; look at plug @', /soot|black/),
      step('tell them plug @ needs cleaning, 40'), step('<haggle>'), step('clean plug @; set plug @ to 0.7; put plug @ back and tighten it; put lead @ back on'), step('start it together: good as new'),
    ],
    badly: [step('tell them plug 1 needs cleaning, 60'), step('<haggle>'), step('wrap tape round lead 1'), step('good as new')],
  },
  lead_cracked: {
    well: [
      START, step('spray mist on the leads in the dark', /spark|blue/i, /lead (\d)/), step('look at lead @'), step('tell them lead @ needs a new one, 40'), step('<haggle>'),
      step('stop; fit a new lead @'), step('start it together: good as new'),
    ],
    badly: [START, step('spray mist on the leads in the dark', undefined, /lead (\d)/), step('tell them lead @ needs a new one, 40'), step('<haggle>'), step('stop; wrap tape round lead @, quickly'), step('good as new')],
  },
  hose_split: {
    well: [
      START, SPLIT, step('tell them the @ needs a new one, 60'), step('<haggle>'),
      step(`stop; let it cool down; fit a new @; tighten the clips on the @; ${FILL}`), step('start it together: good as new'),
    ],
    badly: [START, SPLIT, step('tell them the @ needs a new one, 60'), step('<haggle>'), step('stop; wrap inner tube round the @, tied with wire'), step('good as new')],
  },
  cap_weak: {
    well: [
      START, step('warm it up'), step('stop; let it cool down; check the water', /ring/), step('look at the hoses', /brittle|swollen/), step('tell them the radiator cap needs a new one, 40'), step('<haggle>'),
      step(`fit a new radiator cap; fit a new top hose; tighten the clips on the top hose; fit a new bottom hose; tighten the clips on the bottom hose; fit a new heater hose; tighten the clips on the heater hose; ${FILL}`), step('start it together: good as new'),
    ],
    badly: [step('tell them the radiator cap needs a new one, 40'), step('<haggle>'), step('put inner tube in the joint of the radiator cap'), step('good as new')],
  },
  manifold_leak: {
    well: [
      step('start the engine; listen on the right', /tick/), step('warm it up; listen on the right'), step('tell them the manifold gasket needs a new one, 90'), step('<haggle>'),
      step('stop; take the heat shield off; check the manifold nuts', /missing|bare/),
      step('take the downpipe off; take the manifold off; fit a new manifold gasket; put the manifold back; put a new nut on the manifold; tighten the manifold nuts; put the downpipe back and tighten it; put the heat shield back and tighten it'),
      step('start it together: good as new'),
    ],
    badly: [step('tell them the manifold gasket needs a new one, 90'), step('<haggle>'), step('take the heat shield off; put the tin can in the joint of the manifold gasket; put the heat shield back'), step('good as new')],
  },
  tappet_loose: {
    well: [
      START, step('rod on the rocker cover', /tick/), step('go through the valve gaps with the feeler gauge', /tappet (\d)/, /tappet (\d)/), step('tell them tappet @ needs to be set, 50'), step('<haggle>'),
      step('stop; take the rocker cover off; set tappet @ to 0.3; put the rocker cover back on and tighten it'), step('start it together: good as new'),
    ],
    badly: [START, step('feeler gauge', undefined, /tappet (\d)/), step('tell them tappet @ needs to be set, 50'), step('<haggle>'), step('stop; take the rocker cover off; smear Engine Molasses in the gap of tappet @; put the rocker cover back on and tighten it'), step('good as new')],
  },
};
