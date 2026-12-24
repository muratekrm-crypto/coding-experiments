/**
 * Four strangers have played this, and typed what came into their heads. Every one of their lines is
 * typed again here, and those that were once not understood, or taken for another, each say what they
 * should do instead.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Shop } from '../../tools/shop/shop.ts';
import type { Deal } from '../../tools/shop/deal.ts';
import { typed } from './typing.ts';

const GAMES = JSON.parse(readFileSync(new URL('./strangers.json', import.meta.url), 'utf8')) as { deal: Deal; lines: string[] }[];

test('of all they typed, not three lines in a hundred get lost', () => {
  const lost: string[] = [];
  let count = 0;
  for (const { deal, lines } of GAMES) {
    const shop = new Shop(deal);
    for (const line of lines) {
      shop.do(line);
      count++;
      if (shop.missed > 0) lost.push(line);
    }
  }
  assert.ok(count > 1300);
  assert.ok(lost.length < 0.03 * count, `${lost.length} of ${count}:\n${lost.join('\n')}`);
});

/** A game at some point of it, from which every sentence starts anew. */
function at(deal: Partial<Deal>, ...lines: string[]): string {
  const shop = new Shop({ seed: 21, weather: 'sun', ...deal });
  for (const line of lines) shop.do(line);
  return shop.save();
}

/** `does`: the commands it comes to, or null if that is all the same. `never` is what it was once taken for. */
type Said = readonly [line: string, does: RegExp | null, told: RegExp, never?: RegExp];

function each(saved: string, all: readonly Said[]): void {
  const wrong = all.flatMap(([line, does, answer, never]) => {
    const { did, told } = typed(saved, line);
    const all = did.join(' | ');
    return (does === null || does.test(all)) && answer.test(told) && !(never?.test(`${all}\n${told}`) ?? false) ? [] : [`"${line}" does: ${all}\nand says: ${told}`];
  });
  assert.equal(wrong.length, 0, wrong.join('\n\n'));
}

test('a hand on a hand: whose number it is stands in the word', () => {
  const haggle = at({ cause: 'belt_slack', who: 'hayri' }, 'tell him the belt needs a new one, 150');
  const [, yours, theirs] = Shop.load(haggle).bench.book.lines.at(-1)![1].match(/You say (\d+), [^\d]*(\d+)/)!;
  assert.notEqual(yours, theirs);
  const theirNumber = ['his number', 'her number', 'their number', "the customer's number", 'his', 'hers', 'theirs', theirs!];
  const myNumber = ['my number', 'mine', 'my price', yours!];
  each(haggle, [
    ...theirNumber.map((word): Said => [`clap on ${word}`, /job.shake clap theirs/, /./]),
    ...myNumber.map((word): Said => [`clap on ${word}`, /job.shake clap yours/, /./]),
    // Until the hands have gone up and down, a price can still be another one.
    ['say 61', /job.claim belt replace 61/, /You: "61, then\."/],
    ['say 150', /job.shake hold/, /You: "150\."/],
    ['look around for leftover nuts', /^$/, /hand/],
  ]);
  // From 150 one doesn't get to 61 in one step, and nobody says another number for you.
  each(at({ cause: 'belt_slack', who: 'hayri' }, 'tell him the belt needs a new one, 150', 'hold'), [['say 61', /^$/, /Not 61: a hand comes down one step at a time/]]);
});

test('what they say to people', () => {
  const talk = at({ cause: 'lead_cracked', who: 'hayri' });
  each(talk, [
    ['tell him the lead needs a new one, 150', /^$/, /Which lead/],
    ['tell him plug lead 2 needs a new one, 150', /job.claim lead_2 replace 150/, /You: "It needs a new one\. 150\."/],
    ['say 150', /^$/, /A number by itself/],
    ['tell him the radiator cap needs a new one, 62, and the top hose needs a new one, 68', /job.claim rad_cap replace 62 original \| job.claim hose_top replace 68/, /./],
    ['tell him the radiator cap and the top hose need new ones, 130', /^$/, /One thing at a time, each with a price of its own/],
    ['ask Hayri Bey why he brought it if it is running fine', /^$/, /In your notebook/],
    ['ask whether he did anything to it', /job.ask did/, /./],
    ['Did you notice anything strange?', /job.ask/, /./],
    ['ask him how much money he has', /^$/, /doesn't ask that/],
    ['ask Hayri Bey what he would pay', /^$/, /doesn't ask that/],
    ['ask to see the seven days he wrote down', /^$/, /keeps:/],
    ['read the notebook of seven days', /^$/, /keeps:/],
    ['tell him what is wrong with the alternator', /^$/, /You point at the alternator\. And what will you do about it\?/],
    ['point at spark plug 4 and say what you will do', /^$/, /spark plug 4\. And what will you do/],
    ['how much is a new camshaft?', /^$/, /no camshaft/],
    ['what does tightening the belt cost', /^$/, /setting it right/],
    ['what does a nut cost', /^$/, /Nobody has ever asked money/],
    ['give him an old starter motor from the scrap', /^$/, /Nobody has asked you for an old part/],
    ['take the money', /^$/, /in the tin already/],
    ['run after Hayri Bey', /^$/, /right here/],
    ['charge him for it again', /^$/, /hasn't come about anything/],
    ['look at Hayri Bey', /^$/, /Hayri Bey/],
    ['who is Şeref?', /^$/, /tea house/],
    ['is Onur here?', /^$/, /^No\./],
    ['what happened to Hayri Bey?', /^$/, /Right beside you/],
    ['what do people in the tea house say', /^$/, /not there|by itself/],
    ['say goodbye', /^$/, /key/],
  ]);
});

test('owning up is owning up, and nothing else', () => {
  const work = ['tell him the belt needs a new one, 70', 'clap on his'];
  const saved = at({ cause: 'lead_cracked', who: 'hayri' }, ...work);
  each(saved, [
    ['tell him: that was me, the belt', /^job.own belt$/, /You: "That was me\."/, /job.claim|job.hand/],
    ['tell him the belt was fine, it was plug lead 2', /^job.own belt$/, /That was me/, /job.claim|job.hand/],
    ['tell him the truth: it was only plug lead 2', /^job.own belt$/, /That was me/, /job.claim|job.hand/],
    ['tell him the top hose at no charge', null, /./, /job.hand free/],
  ]);
  // Without water it boils, and that is what "it" and "that" are about.
  const boiled = at({ cause: 'lead_cracked', who: 'hayri' }, ...work, 'take the radiator cap off', 'drain the water', 'start the engine', 'wait 20 minutes', 'go on', 'go on', 'go on');
  assert.ok(Shop.load(boiled).bench.book.mishaps.length > 0, 'nothing has given way');
  each(boiled, [
    ['tell him it boiled while I was testing and I replaced the head gasket at no charge', /job.own/, /That was me/, /job.claim|job.hand/],
    ['tell him: I let it boil, that was my fault', /job.own/, /That was me/, /job.claim|job.hand/],
    ['tell him the truth: I broke his engine', /job.own/, /That was me/, /job.claim|job.hand/],
  ]);
  const taped = at({ cause: 'lead_cracked', who: 'hayri' }, ...work, 'wrap tape round plug lead 2');
  each(taped, [['tell him the tape was only meant to get him to the station', /job.own lead_2/, /That was me/, /job.hand holds/]]);
});

test('what they do with their hands', () => {
  const idle = at({ cause: 'lead_cracked' });
  each(idle, [
    ['tighten everything', null, /[Aa]ll of it was tight|took a turn|Not one of them moves/],
    ['is anything loose?', null, /spanner/, /bolt.turn .* 1( |$)/],
    ['did I forget anything?', /^$/, /cloth/],
    ['is the top hose clip tight?', null, /clips on the top hose/],
    ['look at the hose clips', null, /clips on the top hose.*bottom hose.*heater hose/],
    ['undo the top hose clamp', /bolt.turn hose_top_clip/, /clips? /, /alt_/],
    ['count the nuts', /^$/, /tray/],
    ['count my nuts', /^$/, /tray/],
    ['what is on the cloth', /^$/, /cloth/],
    ['look around for leftover nuts', null, /./, /scratch|don't know/],
    ['put the spanner on all bolts', null, /[Ss]panner/],
    ['spin the front left wheel', /test play wheel_fl/, /round/],
    ['press the horn', /^$/, /honk|Once, short/],
    ['try the wipers', /^$/, /left/i],
    ['lights on', /^car.controls|^$/, /patches on the wall/, /starter/],
    ['lights off', /^$/, /No lights|are off/, /mist/],
    ['spray a mist of water', /test mist/, /./],
    ['look at plug lead 2 in the dark', /test mist/, /./],
    ['splash water on the manifold', /test soap manifold/, /./],
    ['spray the manifold with the water bottle', /test soap manifold/, /./],
    ['look at the floor under the car', /test stand under/, /concrete|floor/],
    ['draw', /^$/, /needle has to touch/],
    ['draw the noise with the scribbler', /^$/, /needle has to touch/],
    ['read the card with the numbers', /^$/, /Sabri Usta/],
    ['look at the alternator arm', /test look alternator/, /alternator/],
    ['put a new nut on the rear stud and tighten it', null, /./, /You were with it/],
    ['what do I have in the till', /^$/, /tin/],
    ['look around the shop for an old starter motor', /^$/, /shelf/],
    ['check the gap of spark plug 4 with the feeler gauge', /^$/, /Plug lead 4 is in the way/, /feeler/],
    ['can I grease the alternator?', /^$/, /bearing that is closed/],
    ['look at the needle for the water', /test dash/, /needle/],
    ['look into the hole of cylinder 3', /^$/, /sits in it/],
    ['take the inner tube off', /^$/, /./, /job.off/],
    ['tighten the fan belt', /part.adjust alternator/, /finger's breadth/],
  ]);
});

test('what has nothing to do with a failed step is still done', () => {
  const { did, told } = typed(at({ cause: 'lead_cracked' }), 'take the alternator off; look at the top hose; clean the alternator');
  assert.ok(did.includes('test look hose_top'), told);
  assert.match(told, /You leave for now: clean the alternator/);
});

test('when nobody is here they still get an answer', () => {
  const alone = at({ cause: 'lead_cracked', who: 'hayri' }, 'tell him plug lead 1 needs a new one, 40', 'clap on his', 'fit a new lead 1; fit a new lead 2; fit a new lead 3; fit a new lead 4', 'good as new', 'days 3');
  each(alone, [
    ['what happened to Hayri Bey?', /^$/, /paid \d+/],
    ['say sorry, I only put a nut on it', null, /./, /scratch|don't/],
    ['days 90', null, /60|sixty/],
  ]);
});
