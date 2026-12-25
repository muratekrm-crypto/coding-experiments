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
const SHAKE = step('<haggle>');
const GOOD = step('start it together: good as new');
const BOTCHED = step('good as new');
/** For nothing, and no hand has to go up and down for it. */
const FREE = (what: string) => step(`tell them it was only ${what}, no charge`);

const TIGHT = 'tighten the belt until it gives a finger';
/** White and wet, so: along the hoses with the lamp. The oldest of them, and then with the nose on it. */
const SPLIT = [step('look for leaks', /white and dry|wet/), step('look at the hoses', /lines all over/, /(top hose|bottom hose|heater hose): lines all over/i), step('look at the @', /dark line across it/)];
const FILL = 'take the radiator cap off; fill up the radiator with water; put the radiator cap back on';

export const PLAYS: Record<CauseId, Play> = {
  belt_slack: {
    well: [
      START, step('press the belt', /two fingers|hangs/), step('look at the belt', /bright as a wet street|a shade brighter/), step('tell them the belt needs a new one, 70'), SHAKE,
      step(`fit a new belt; ${TIGHT}`), step('press the belt', /finger's breadth/), GOOD,
    ],
    badly: [step('tell them the belt needs to be set, 60'), SHAKE, step('rub soap on the belt'), BOTCHED],
  },
  alt_bearing: {
    well: [
      START, step('rod on the water pump'), step('rod on the alternator', /gravel|grind|rumble|growl|grumble|coarse|rough|deep/i), step('spin the alternator', /grit|grind|gravel|rough|sand/i),
      step('tell them the alternator needs a new one, 180'), SHAKE,
      step(`slacken the alternator bolts; let the alternator back a lot; take the belt off; undo the alternator bolts; fit a new alternator; put the belt back on; ${TIGHT}`), GOOD,
    ],
    badly: [step('tell them the alternator needs a new one, 180'), SHAKE, step('put Engine Molasses into the gap of the alternator'), BOTCHED],
  },
  pump_bearing: {
    well: [
      START, step('rod on the alternator; rod on the water pump'), step('spin the water pump', /grit|grind|gravel|rough|sand/i), step('tell them the water pump needs a new one, 160'), SHAKE,
      step(`slacken the alternator bolts; let the alternator back a lot; take the belt off; take the fan off; take the bottom hose off; fit a new water pump; tighten the water pump; put the bottom hose back on and tighten it; put the fan back on and tighten it; put the belt back on; ${TIGHT}; ${FILL}`), GOOD,
    ],
    badly: [step('tell them the water pump needs a new one, 160'), SHAKE, step('put Engine Molasses into the gap of the water pump'), BOTCHED],
  },
  clamp_dirty: {
    well: [
      step('start the engine', /click|slowly|lazily|go dim/), step('look at the battery clamps', /greenish white/), step('jump lead across the clamps', /briskly/),
      step('tell them the positive clamp needs cleaning, 40'), SHAKE,
      step('undo the negative clamp; take the negative clamp off; undo the positive clamp; take the positive clamp off; clean the battery clamps; put the positive clamp back on; tighten the positive clamp; put the negative clamp back on; tighten the negative clamp'), GOOD,
    ],
    badly: [step('tell them the positive clamp needs cleaning, 40'), SHAKE, step('put foil on the positive clamp'), BOTCHED],
  },
  plug_fouled: {
    well: [
      START, step('pull the leads one by one', /except with lead \d|Pulling lead \d/, /(?:except with|Pulling) lead (\d)/), step('stop; take lead @ off; unscrew plug @; look at plug @', /black/i),
      step('tell them plug @ needs cleaning, 40'), SHAKE, step('clean plug @; set plug @ to 0.7; put plug @ back and tighten it; put lead @ back on'), GOOD,
    ],
    badly: [step('tell them plug 1 needs cleaning, 60'), SHAKE, step('wrap tape round lead 1'), BOTCHED],
  },
  lead_cracked: {
    well: [
      START, step('spray mist on the leads in the dark', /spark|blue/i, /lead (\d)/), step('look at lead @'), step('tell them lead @ needs a new one, 40'), SHAKE,
      step('stop; fit a new lead @'), GOOD,
    ],
    badly: [START, step('spray mist on the leads in the dark', undefined, /lead (\d)/), step('tell them lead @ needs a new one, 40'), SHAKE, step('stop; wrap tape round lead @, quickly'), BOTCHED],
  },
  points_worn: {
    well: [
      step('start the engine'), step('take the distributor cap off'), step('look at the points', /black place|brown edge/), step('look closer at the points'), step('check the gap of the points', /0\.\d/),
      step('tell them the points need new ones, 50'), SHAKE, step('take the rotor off; fit new points; set the points to 0.4; put the rotor back on; put the distributor cap back on; start the engine'), step('warm it up'), GOOD,
    ],
    badly: [step('tell them the points need new ones, 50'), SHAKE, step('take the distributor cap off; set the points to 0.4; put the distributor cap back on'), BOTCHED],
  },
  vacuum_leak: {
    well: [
      START, step('listen on the left', /hiss/), step('pinch the vacuum pipe', /It doesn't come|gone|stops|quiet/), step('look closer at the vacuum pipe', /dark line/), step('tell them the vacuum pipe needs a new one, 45'), SHAKE,
      step('stop; fit a new vacuum pipe'), GOOD,
    ],
    badly: [step('tell them the vacuum pipe needs a new one, 45'), SHAKE, step('put chewing gum on the vacuum pipe'), BOTCHED],
  },
  hose_split: {
    well: [START, ...SPLIT, step('tell them the @ needs a new one, 60'), SHAKE, step(`stop; let it cool down; fit a new @; tighten the clips on the @; ${FILL}`), GOOD],
    badly: [START, ...SPLIT, step('tell them the @ needs a new one, 60'), SHAKE, step(`stop; wrap inner tube round the @, tied with wire; let it cool down; ${FILL}`), BOTCHED],
  },
  cap_weak: {
    well: [
      START, step('warm it up'), step('stop; let it cool down; check the water', /ring/), step('take the radiator cap off; look closely at it', /groove|notch/), step('look at the hoses', /lines all over/),
      step('tell them the radiator cap needs a new one, 40'), SHAKE,
      step(`fit a new radiator cap; fit a new top hose; tighten the clips on the top hose; fit a new bottom hose; tighten the clips on the bottom hose; fit a new heater hose; tighten the clips on the heater hose; ${FILL}`), GOOD,
    ],
    badly: [step('tell them the radiator cap needs a new one, 40'), SHAKE, step('put inner tube in the joint of the radiator cap'), BOTCHED],
  },
  manifold_leak: {
    well: [
      step('start the engine; listen on the right', /tick/), step('warm it up; listen on the right'), step('tell them the manifold gasket needs a new one, 90'), SHAKE,
      step('stop; take the heat shield off; check the manifold nuts', /missing|bare|all the way out/),
      step('take the downpipe off; take the manifold off; fit a new manifold gasket; put the manifold back; put a new nut on the manifold; tighten the manifold nuts; put the downpipe back and tighten it; put the heat shield back and tighten it'), GOOD,
    ],
    badly: [step('tell them the manifold gasket needs a new one, 90'), SHAKE, step('take the heat shield off; put the tin can in the joint of the manifold gasket; put the heat shield back'), BOTCHED],
  },
  tappet_loose: {
    well: [
      START, step('rod on the rocker cover', /tick/), step('go through the valve gaps with the feeler gauge', /tappet (\d)/, /tappet (\d)/), step('tell them tappet @ needs to be set, 50'), SHAKE,
      step('stop; take the rocker cover off; set tappet @ to 0.3; put the rocker cover back on and tighten it'), GOOD,
    ],
    badly: [START, step('feeler gauge', undefined, /tappet (\d)/), step('tell them tappet @ needs to be set, 50'), SHAKE, step('stop; take the rocker cover off; smear Engine Molasses in the gap of tappet @; put the rocker cover back on and tighten it'), BOTCHED],
  },
  hanger_broken: {
    well: [
      step('take it over the railway', /clunk|knock|bang|thud/), step('stop; shake the exhaust', /knocks|swings/), step('look at the exhaust hangers', /two ends/, /(front|middle|rear) exhaust hanger: two ends/i),
      step('tell them the @ exhaust hanger needs a new one, 35'), SHAKE, step('fit a new @ exhaust hanger'), GOOD,
    ],
    badly: [step('look at the exhaust hangers', undefined, /(front|middle|rear) exhaust hanger: two ends/i), step('tell them the @ exhaust hanger needs a new one, 35'), SHAKE, step('tie the @ exhaust hanger with tights'), BOTCHED],
  },
  boot_roller: {
    well: [step('take it for a test drive', /boot/), step('look in the boot', /lying|lies/, /(bottle|melon|marble|tin of paint)/), step('take it out; give it back'), FREE('the @ in the boot'), GOOD],
    badly: [step('tell them the rear left damper needs a new one, 90'), SHAKE, BOTCHED],
  },
  loose_tin: {
    well: [step('drive round the block'), step('is anything loose?', /give when you lean/, /on the ([a-z ]+) give when/), step('tell them the @ needs to be tightened, 30'), SHAKE, step('stop; tighten everything'), GOOD],
    badly: [step('tell them the heat shield needs to be tightened, 30'), SHAKE, step('put gum behind the heat shield'), BOTCHED],
  },
  tool_left: {
    well: [step('take it round the quince', /clunk|scrape|slides|knock/), step('look round the engine', /spanner|screwdriver|loose bolt/), step('take it out; ask whose it is; give it back'), FREE('a tool that somebody had left'), GOOD],
    badly: [step('tell them the left engine mount needs a new one, 90'), SHAKE, BOTCHED],
  },
};
