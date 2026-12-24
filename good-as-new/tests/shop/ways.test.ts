/**
 * A hundred ways of saying things, and what the hands do then. Read them as a list of what strangers
 * type: when somebody finds another one that doesn't work, it belongs here.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shop } from '../../tools/shop/shop.ts';
import { typed } from './typing.ts';

/** The first things it does, without stopping an engine that is in the way. */
const WAYS: readonly (readonly [typed: string, does: string])[] = [
  ['listen', 'test listen front'],
  ['what do i hear?', 'test listen front'],
  ['How does it sound', 'test listen front'],
  ['listen from inside the car', 'test listen cabin'],
  ['Sit in the car and listen.', 'test stand cabin | test listen cabin'],
  ['listen at the back', 'test listen rear'],
  ['listen under the car', 'test listen under'],
  ['is there any noise at the back', 'test listen rear'],
  ['listen to the alternator', 'test rod alternator'],
  ['put my ear to the alternator', 'test rod alternator'],
  ['hold the rod against the water pump', 'test rod pump'],
  ['listen to the rocker cover with the screwdriver', 'test rod rocker'],
  ['use the stethoscope on the exhaust manifold', 'test rod manifold'],
  ['Could I please put the rod on the valve cover?', 'test rod rocker'],
  ['rod: pump', 'test rod pump'],
  ['rod on the starter motor', 'test rod starter'],
  ['put the scribbler on the rocker cover', 'test strip rocker'],
  ['scribbler on the engine block', 'test strip block'],
  ['draw a strip at the manifold', 'test strip manifold'],
  ['stand a tea glass on the rocker cover and watch the ripples', 'test tea'],
  ['feel the alternator for vibration', 'test buzz alternator'],
  ['is the radiator hot?', 'test heat radiator'],
  ['how hot is the top hose', 'test heat hose_top'],
  ['feel around the water pump for wetness', 'test wet water_pump'],
  ['is the pump leaking', 'test wet water_pump'],
  ['rock the fan', 'test play water_pump'],
  ['wiggle the fan back and forth', 'test play water_pump'],
  ['does the water pump have any play', 'test play water_pump'],
  ['is the alternator loose', 'test play alternator'],
  ['sniff', 'test smell'],
  ['what does it smell like', 'test smell'],
  ['does anything smell', 'test smell'],
  ['inspect the fan belt', 'test look belt'],
  ['look at the belt for cracks', 'test look belt'],
  ['shine the lamp on the battery terminals', 'test look clamp_pos | test look clamp_neg'],
  ['examine plug 2', 'test look plug_2'],
  ['look at the third lead', 'test look lead_3'],
  ['lamp on the hoses', 'test look hose_top | test look hose_bottom | test look hose_heater'],
  ['check the water pump for damage', 'test look water_pump'],
  ['wipe everything dry and run it until something gets wet', 'test wipe'],
  ['clean everything, run it and watch where it gets wet first', 'test wipe'],
  ['splash some water on the belt', 'test splash'],
  ["spray water on the belt while it's running", 'test splash'],
  ['spray the leads with water in the dark', 'test mist'],
  ['turn off the lights and spray water on the leads', 'test mist'],
  ['pull the leads one by one', 'test pull'],
  ['pull plug lead 3', 'test pull'],
  ['disconnect the leads one at a time while it runs', 'test pull'],
  ['swap plugs 2 and 3', 'part.off lead_2 | part.off lead_3 | bolt.turn plug_2_thread 0'],
  ['exchange leads two and three', 'part.off lead_2 | part.off lead_3 | part.swap lead_2 lead_3'],
  ['press the belt', 'test press'],
  ['push on the belt with my thumb', 'test press'],
  ['how tight is the belt?', 'test press'],
  ['run it without the belt', 'test beltoff'],
  ['take the belt off and run the engine', 'test beltoff'],
  ['spin the alternator pulley by hand', 'test spin alternator'],
  ['squeeze the top hose', 'test squeeze hose_top'],
  ['is the top hose soft', 'test squeeze hose_top'],
  ['twist the battery clamps', 'test twist clamp_pos | test twist clamp_neg'],
  ['use a jump lead from the engine to the battery', 'test jump strap'],
  ['try another battery', 'test jump battery'],
  ['jump lead across the clamps', 'test jump clamps'],
  ['rev the engine', 'test rev'],
  ['hold it at 3000 rpm', 'test rev'],
  ['step on the gas', 'test rev'],
  ['let the engine warm up', 'test warm'],
  ["run it till it's hot", 'test warm'],
  ['wait 5 minutes', 'test wait 5 false'],
  ['wait for half an hour', 'test wait 30 false'],
  ['let it cool down', 'clock.wait 45'],
  ['check the oil', 'test dip'],
  ['is there enough water in the radiator', 'test heat rad_cap | test dip'],
  ['handbrake on and let the clutch in', 'test clutch'],
  ['put it under load', 'test clutch'],
  ['take it for a test drive', 'test drive false'],
  ['take it over the railway', 'test drive grating false'],
  ['up the hill', 'test drive hill_up false'],
  ['brake hard at the light', 'test drive light false'],
  ['switch the lights on', 'test lights'],
  ['measure the valve gaps', 'test feeler'],
  ['check the tappets with a feeler gauge', 'test feeler'],
  ['what do the gauges say', 'test dash'],
  ['walk around the car', 'test stand left | test stand rear | test stand right'],
  ['crawl under the car', 'test stand under'],
  ['stop it', 'key off'],
  ['turn the engine off', 'key off'],
  ['unscrew the radiator cap', 'part.off rad_cap | bolt.turn rad_cap_thread 0 | part.off rad_cap'],
  ['take the spark plug leads off', 'part.off lead_1 | part.off lead_2 | part.off lead_3'],
  ['undo the nuts on the rocker cover', 'bolt.turn cover_nut_1 0 | bolt.turn cover_nut_2 0 | bolt.turn cover_nut_3 0'],
  ['loosen the two bolts of the alternator bracket a little bit', 'bolt.turn alt_pivot 0.4 | bolt.turn alt_arm 0.4'],
  ['slacken the arm nut', 'bolt.turn alt_arm 0.4'],
  ['undo the clamp bolt of the positive terminal', 'bolt.turn clamp_pos_nut 0'],
  ['loosen the clamp on the positive terminal', 'bolt.turn clamp_pos_nut 0.4'],
  ['tighten the alternator bolts', 'bolt.turn alt_pivot 1 | bolt.turn alt_arm 1'],
  ['tighten the wheel nuts on the rear left wheel hard', 'bolt.turn wheel_rl_nut_1 1.2'],
  ['finger-tighten the rocker cover nuts', 'bolt.turn cover_nut_1 0.15 | bolt.turn cover_nut_2 0.15 | bolt.turn cover_nut_3 0.15'],
  ['tighten the manifold nuts until they creak', 'bolt.turn manifold_nut_1 1.4'],
  ['nip up the alternator arm nut gently', 'bolt.turn alt_arm 0.7'],
  ['pull the alternator away from the engine', 'part.adjust alternator 1.62'],
  ['let the alternator back a bit', 'part.adjust alternator 1.34'],
  ['replace the top hose', 'part.off hose_top | bolt.turn hose_top_clip_1 0 | bolt.turn hose_top_clip_2 0'],
  ['fit a new plug lead 3', 'part.off lead_3 | part.fit lead_3 original | money.move -12 part'],
  ['scrape the battery terminals clean', 'part.clean clamp_pos 1 | part.clean clamp_neg 1'],
  ['wipe the bulkhead', 'car.wipe bulkhead 0.9'],
  ['wrap insulating tape around lead 2', 'patch.put lead_2 tape tube 0.8'],
  ['tape up the top hose', 'patch.put hose_top tape tube 0.8'],
  ['wrap some tape round plug lead 3 very carefully', 'patch.put lead_3 tape tube 0.97'],
  ['wrap the inner tube around the bottom hose, held down with wire', 'patch.put hose_bottom tube tube wire 0.8'],
  ['stuff a piece of cardboard behind the belt', 'patch.put belt card gap 0.8'],
  ['put foil on the positive clamp', 'patch.put clamp_pos foil contact 0.8'],
  ['crack an egg into the radiator', 'fluid.stir coolant egg'],
  ['when does it happen', 'job.ask when'],
  ["does it happen when it's cold?", 'job.ask when'],
  ['how long has it been doing that', 'job.ask since'],
  ['Has anyone else worked on it?', 'job.ask who'],
  ['did you change anything yourself', 'job.ask did'],
  ['any smell?', 'job.ask smell'],
  ['offer him a glass of tea', 'job.tea'],
  ['Send him away for an hour', 'job.near false'],
  ["I don't know yet, leave it with me", 'job.claim null later 0'],
  ['point at plug 1 and say it needs cleaning, 50', 'job.claim plug_1 clean 50'],
  ['the belt needs replacing, 90', 'job.claim belt replace 90 original'],
  ['charge him ninety for a new belt', 'job.claim belt replace 90 original'],
  ['new belt, 90 lira', 'job.claim belt replace 90 original'],
  ["say it's plug 1 that is dirty, I'll clean it for 50", 'job.claim plug_1 clean 50'],
  ["there's nothing wrong with the car", 'job.claim null nothing 0'],
  ['no charge', 'test listen front | job.hand free'],
  ['send him home', 'job.off'],
  ['look at the altrnator', 'test look alternator'],
  ['take the radiater cap off', 'part.off rad_cap | bolt.turn rad_cap_thread 0 | part.off rad_cap'],
];

/** Nothing happens, and the answer has this in it. */
const LOST: readonly (readonly [typed: string, answer: RegExp])[] = [
  ['polish the flux capacitor', /flux capacitor/],
  ['xyzzy', /don't|scratch/],
  ['take the cap off', /Which cap\? The radiator cap, the oil filler cap or the distributor cap\./],
  ['fit a new plug', /Which plug\?/],
  ['sing me a song', /don't|scratch/],
  ['look at the spoiler', /spoiler/],
  ['put the rod on something', /something/],
  ['clean', /Clean what\?/],
  ['hold', /holding your hand/],
];

const shop = new Shop({ seed: 3, cause: 'plug_fouled', who: 'fikret', weather: 'sun' });
shop.do('start the engine');
const saved = shop.save();

test('a hundred ways of saying it', () => {
  assert.ok(WAYS.length >= 100);
  const wrong = WAYS.flatMap(([line, does]) => {
    const { did, told } = typed(saved, line);
    const all = did.length === 1 ? did : did.filter((one) => one !== 'key off');
    return all.slice(0, 3).join(' | ') === does ? [] : [`"${line}" should: ${does}\n  does: ${all.join(' | ')}\n  says: ${told}`];
  });
  assert.equal(wrong.length, 0, wrong.join('\n'));
});

test("what isn't understood is said, and nothing is done", () => {
  for (const [line, answer] of LOST) {
    const { did, told } = typed(saved, line);
    assert.deepEqual(did, [], `"${line}" does something`);
    assert.match(told, answer);
  }
});

test('one word settles which one was meant', () => {
  const asked = Shop.load(saved);
  asked.do('stop; take the cap off');
  assert.match(asked.do('the radiator cap'), /radiator cap (comes|is off)|take the radiator cap off/i);
  asked.do('look at the lead');
  assert.match(asked.do('3'), /lead 3/i);
});

test('what comes after something that is in the way is left alone', () => {
  const { did, told } = typed(saved, 'stop; take the alternator off; clean the alternator');
  assert.ok(!did.some((one) => one.startsWith('part.clean')));
  assert.match(told, /belt is in the way|belt sits|belt/i);
  assert.match(told, /You leave for now/);
});
