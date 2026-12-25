/** Lines that are about people and doors and not about cars, so the shop in words has no rule for them. */
import type { Thing } from '../../src/content/story/index.ts';
import type { PersonId } from '../../src/sim/index.ts';
import { commandOf } from '../../src/story/orders.ts';
import type { Stage } from './stage.ts';
import { cap } from './tell.ts';

const WHO: readonly (readonly [RegExp, PersonId])[] = [[/\b(sabri|old man|usta)\b/, 'sabri'], [/\b(hayri|bey|teacher|hat)\b/, 'hayri'], [/\b(fikret|taxi driver)\b/, 'fikret'], [/\b(seref|şeref|tea man)\b/, 'seref']];
const meant = (line: string): PersonId | null => WHO.find(([word]) => word.test(line))?.[1] ?? null;

/** Seconds in which one more pull is one too many, and no evening. */
const JUST_UP = 20;
/** Minutes on the wall for every time you do nothing. */
const WAITS = 5;
/** From then on nobody is expected any more, minutes of the day, and from five on nobody comes while somebody's car stays in the bay. */
const [FIVE, SIX] = [17 * 60, 18 * 60] as const;

/** Whoever is out there and does something that one can do out there. Null: for that one has to be in here. */
export function outside(line: string, stage: Stage): string | null {
  const text = line.toLowerCase().replace(/[.!?]+$/, '').trim();
  const { shop, director } = stage;
  const who = meant(text);
  const { bench } = shop;
  if (/^(come|go|walk|step|turn) (back|in|inside|home)\b|^(back|in|return)$/.test(text)) return stage.goesIn();
  if (/^(go|step|walk|get) (out|outside)\b|^(stay|leave|wait) (out|outside|out here|there)?$/.test(text)) return 'You are out there already.';
  if (who !== null && /^(run|go|walk|hurry|follow|call|shout|wave|look)\b/.test(text)) {
    const at = director.people.find((one) => one.who === who)?.at;
    if (at === undefined || at === 'away') {
      stage.pass(6);
      return bench.say('after them', 'You get as far as the corner. From there one sees a great many cars, and not that one.', 'At the corner you stop. Nobody turns round.');
    }
  }
  if (/^(look|watch|listen)( (around|round|about|on|up|down|back)| (at|to|into) the (street|sky|sign|shop|people|tea house|rain))*$/.test(text)) {
    stage.pass(3);
    return bench.say('from out here', 'From out here it is a gate with a lamp in it, and over it a sign: GOOD AS NEW.', 'The street goes on to both sides. On one of them there is a tea house.', 'Somebody looks at you as one looks at somebody who has left the tap running.');
  }
  if (/^(go|walk|run|step|stroll|continue|cross|wander|turn|head|follow)\b/.test(text) && !/\b(engine|car|pit|bench|wheel|shop|sabri|front|under)\b/.test(text)) {
    stage.pass(8);
    return bench.say('further', 'You go as far as the corner. One can still read your sign from there, and so one goes back a little.', 'Past the tea house, and past a shop with nothing but buttons in it. Then you are in front of number fourteen again.', 'Once round the block. It is a small block.');
  }
  return null;
}

/** What comes of it is for the director to say. Null: it is about the car, or about the day. */
export function typed(line: string, stage: Stage): string | null {
  const text = line.toLowerCase().replace(/[.!?]+$/, '').trim();
  const { shop, game, director } = stage;
  const { stage: day } = game.state.days;
  const who = meant(text);
  if (stage.over) {
    if (!/^(again|on|go on|once more|begin|yes)/.test(text)) return '';
    stage.you({ type: 'you.chooses', what: /^(again|once|begin)/.test(text) ? 'again' : 'on' });
    return /^(again|once|begin)/.test(text) ? 'Once more, then. (A new game: new.)' : 'The street is still there in the morning. (This is where the slice ends.)';
  }

  const raps = /^(rap|knock|tap|bang|hammer|drum)\b/.test(text);
  // Behind a shutter that is down one can only knock, and be heard.
  if (day !== 'open' && (raps || /^(shout|call|yell|say|hello|good morning|whistle|cough)\b/.test(text))) {
    stage.you({ type: 'you.raps' });
    stage.pass(4);
    return raps ? 'You knock on the shutter, from inside. It is a good deal louder than you had meant it.' : 'You say something to the shutter, from inside. It rattles.';
  }
  if (/\b(chain|shutter)\b|^(open|open up|close|close up|lock up|pull)$/.test(text) && !/look/.test(text) && !raps) {
    if (day === 'over') return '';
    if (day === 'open') {
      if ((/\b(open|up)\b/.test(text) && !/close|lock/.test(text)) || director.story.now - (director.story.acts['shop.up'] ?? 0) < JUST_UP) return 'It is up.';
      const asks = stage.meansIt();
      const held = shop.bench.job?.stage === 'haggle';
      if (asks !== null) return held ? `There is a hand in yours. ${asks}` : asks;
      // The chain takes both hands.
      if (held) shop.do('let go');
      // Somebody would still have come. In the shop itself the shutter is down now, and the day goes by outside.
      // But whoever gets married at five sees a hand on the chain and is off before six.
      const { days: { quiet }, clock: { minute } } = game.state;
      const { stays, waiting } = director.facts;
      const enough = quiet || (stays && waiting.length === 0 && minute >= FIVE) || minute >= SIX;
      if (!enough && commandOf({ what: 'send off', who: null }, game.state) === null) shop.bench.send({ type: 'clock.wait', minutes: SIX - minute });
    }
    stage.you({ type: 'you.pulls' });
    stage.pass(4);
    if (day === 'open') stage.settle(40), stage.pass(14);
    return 'You pull the chain.';
  }
  // While the shutter is down there is nothing in here but the dark, and whoever is in it.
  if (day !== 'open') {
    stage.you({ type: 'you.waits' });
    stage.pass(day === 'gap' ? 9 : 7);
    return /^(wait|look|listen|stand|)$/.test(text) || text === '' ? '' : 'It is too dark for that. (One could wait, or feel about for a chain.)';
  }

  if (text === '' || /^(wait|stand (there|still)|do nothing|watch|look on|listen to (them|him|her|sabri|hayri|fikret|the (street|rain))|say nothing|nothing$)\b(?!.*\d)/.test(text)) {
    stage.you({ type: 'you.waits' });
    const before = stage.log.length;
    shop.bench.send({ type: 'clock.wait', minutes: WAITS });
    // Whoever had till four looks at the clock whether you do anything or not.
    if (shop.bench.hasCar) shop.bench.street();
    for (let waited = 0; waited < 16 && (stage.log.length === before || waited < 4); waited += 1) stage.pass(1);
    return '';
  }
  if (/^(next|who is next|turn to|greet|let (him|her|them) in|call (him|her|them) in)\b/.test(text) && !shop.bench.hasCar && !game.state.days.quiet) {
    stage.you({ type: 'you.waits' });
    stage.somebody();
    for (let waited = 0; waited < 30 && !shop.bench.hasCar; waited += 1) stage.pass(1);
    if (shop.bench.hasCar) return '';
  }
  if (/^(look (around|round|about|at (them|everybody|everyone|people|the shop))|who is here|what (is|are) (everybody|everyone|they) doing)\b/.test(text)) return stage.round();
  if (/^look\b.*\b(tarp|tarpaulin|turna|dark bay)\b/.test(text)) {
    stage.you({ type: 'you.looks', at: 'tarp' });
    stage.pass(3);
    return 'A small car under a tarpaulin, at the very back. The tarpaulin is cleaner than anything else in here.';
  }
  if (/^(look at|watch) /.test(text) && who !== null && who in director.story.bodies) {
    const now = stage.round(who);
    stage.you({ type: 'you.looks', at: who });
    stage.pass(3);
    return now;
  }
  if (/^(go|step|walk|run|hurry) (out|outside|into the street|away|for a walk|(down|up|along) the street)\b|^leave( the shop)?$/.test(text) || (who !== null && /^(run|hurry|go|walk) after\b/.test(text))) {
    if (shop.bench.job?.stage === 'haggle') return 'There is a hand in yours. (hold, give, clap on theirs, or: let go)';
    stage.you({ type: 'you.leaves' });
    if (who !== null) return outside(line, stage) ?? '';
    stage.pass(9);
    const { weather } = director.facts;
    return `You go out into the street, and let the ${weather === 'sun' ? 'sun' : weather === 'rain' ? 'rain' : 'wind'} on your face.`;
  }
  if (/^(come|go|walk) (back|in|inside)( in| inside)?$/.test(text)) return 'You are in here already.';
  const thing: Thing | null = /\bnotebook\b/.test(text) ? 'notebook' : /\bthermos\b/.test(text) || (/\blid\b/.test(text) && !/\b(filter|cleaner|air|radiator|tank|tin|pot|box|oil|distributor)\b/.test(text)) ? 'thermos' : /\bball\b/.test(text) ? 'ball' : null;
  if (thing !== null && /^(take|read|open|look|pick|drink|accept|roll|throw|give)/.test(text)) {
    stage.you({ type: 'you.takes', what: thing });
    stage.pass(3);
    return thing === 'notebook' ? shop.notes() : thing === 'thermos' ? 'It is still hot, and has cinnamon in it.' : 'You roll it out into the street with one foot.';
  }
  if (/^(drink|have|take|sip)\b.*\b(tea|glass)\b|^drink( it)?$/.test(text) && !/\b(for|give|on)\b/.test(text)) {
    stage.you({ type: 'you.drinks' });
    stage.pass(3);
    return 'You drink.';
  }
  if (who === 'sabri' && /^(ask|show|talk|speak|consult|point|call|shout|tell)\b/.test(text) && !/\brent\b/.test(text)) {
    const here = director.story.bodies[who];
    if (here === undefined || here.now.at === 'away') return `${shop.bench.person(who)} isn't here.`;
    stage.you({ type: 'you.asks', who });
    stage.pass(3);
    return '';
  }
  // They are going, and wait for the last bolt. What it is and what it costs nobody asks any more.
  const { job } = shop.bench;
  if (job?.going !== undefined && job.stage === 'talk' && /\b(good as new|will hold|no charge|as new)\b/.test(text)) {
    return `There is nothing more to be said about it. ${cap(shop.bench.person(job.who))} would drive off, if everything in there were done up again. (is anything loose?)`;
  }
  if (raps) {
    stage.you({ type: 'you.raps' });
    stage.pass(2);
    return shop.bench.hasCar ? 'You knock on the wing, twice.' : 'You knock on the bench, twice.';
  }
  if (/^nod\b/.test(text) && game.state.echo.here === null) {
    stage.you({ type: 'you.nods' });
    stage.pass(1);
    return 'You nod.';
  }
  if (who !== null && /^(stand|go|get|step|lean)\b.*\b(close|closer|near|next|in front|to)\b/.test(text) && who in director.story.bodies) {
    stage.you({ type: 'you.crowds', who });
    stage.pass(3);
    return '';
  }
  return null;
}
