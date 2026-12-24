/** Lines that are about people and doors and not about cars, so the shop in words has no rule for them. */
import type { Thing } from '../../src/content/story/index.ts';
import type { PersonId } from '../../src/sim/index.ts';
import type { Stage } from './stage.ts';

const WHO: readonly (readonly [RegExp, PersonId])[] = [[/\b(sabri|old man|usta)\b/, 'sabri'], [/\b(hayri|bey|teacher|hat)\b/, 'hayri'], [/\b(fikret|taxi driver)\b/, 'fikret'], [/\b(seref|şeref|tea man)\b/, 'seref']];
const meant = (line: string): PersonId | null => WHO.find(([word]) => word.test(line))?.[1] ?? null;

/** Seconds in which one more pull is one too many, and no evening. */
const JUST_UP = 20;
/** Minutes on the wall for every time you do nothing. */
const WAITS = 5;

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

  if (/\b(chain|shutter)\b|^(open|open up|close|close up|lock up|pull)$/.test(text) && !/look/.test(text)) {
    if (day === 'over') return '';
    if (day === 'open') {
      if ((/\b(open|up)\b/.test(text) && !/close|lock/.test(text)) || director.story.now - (director.story.acts['shop.up'] ?? 0) < JUST_UP) return 'It is up.';
      const asks = stage.meansIt();
      const held = shop.bench.job?.stage === 'haggle';
      if (asks !== null) return held ? `There is a hand in yours. ${asks}` : asks;
      // The chain takes both hands.
      if (held) shop.do('let go');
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
  if (/^(go|step|walk) (out|outside|into the street|away|for a walk)\b|^leave( the shop)?$/.test(text)) {
    if (shop.bench.job?.stage === 'haggle') return 'There is a hand in yours. (hold, give, clap on theirs, or: let go)';
    stage.you({ type: 'you.leaves' });
    stage.pass(9);
    const { weather } = director.facts;
    return `You go out into the street, and let the ${weather === 'sun' ? 'sun' : weather === 'rain' ? 'rain' : 'wind'} on your face.`;
  }
  if (/^(come|go|walk) (back|in|inside)( in| inside)?$/.test(text)) {
    stage.you({ type: 'you.returns' });
    stage.pass(4);
    return 'You go back in.';
  }
  const thing: Thing | null = /\bnotebook\b/.test(text) ? 'notebook' : /\b(lid|thermos)\b/.test(text) ? 'thermos' : /\bball\b/.test(text) ? 'ball' : null;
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
  if (/^(rap|knock|tap)\b/.test(text)) {
    stage.you({ type: 'you.raps' });
    stage.pass(2);
    return 'You knock on the wing, twice.';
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
