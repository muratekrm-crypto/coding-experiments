/** What a day is like for somebody who remembers it: nothing twice, two evenings, the hours in between, and how a car leaves that won't go. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACTS, WHEN } from '../../src/content/story/index.ts';
import type { ActId } from '../../src/content/story/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { Plan } from '../../src/sim/day/types.ts';
import { plays, TEMPERS } from '../../tools/story/players.ts';
import type { Temper } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';
import { day, OPENS, tomorrow } from './cars.ts';
import { unasked } from './mentions.ts';
import { Watch } from './watch.ts';

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Every sentence of the director's, whoever it is about. */
const SENTENCES = Object.values(ACTS).flatMap(({ sees, row }) => (row === undefined ? sees : [SCENES[row].note.replace(/^He /, '{who} ')]))
  .map((text) => new RegExp(`^${escaped(text).replaceAll("\\{who\\}'s", "(?:his|.{2,20}'s)").replaceAll(/\\\{\w+\\\}/g, '.{2,20}')}$`, 'i'));

/** What was told twice on one day, by the date that stands under it. */
function twice(text: string): string[] {
  const days = new Map<string, string[]>();
  let lines: string[] = [];
  for (const line of text.split('\n')) {
    const date = /^\[(\d+ \w+), /.exec(line)?.[1] ?? (line === '[the shutter is down]' ? `in the dark, ${days.size}` : null);
    if (date === null) lines.push(line);
    else {
      days.set(date, [...days.get(date) ?? [], ...lines]);
      lines = [];
    }
  }
  return [...days].flatMap(([date, all]) => all.filter((line, i) => line.length > 12 && all.indexOf(line) < i && SENTENCES.some((one) => one.test(line))).map((line) => `${date}: ${line}`));
}

const acts = (stage: Stage, who?: string): { does: ActId; day: number; at: number }[] =>
  stage.log.flatMap(({ beat, day: on, at }) => (beat.type === 'act' && (who === undefined || beat.who === who) ? [{ does: beat.does, day: on, at }] : []));

/** What he eats out of a jar, a pot or a newspaper while the hours go by. */
const EATS = new Set<ActId>(['sabri.beans', 'sabri.simit', 'sabri.melon', 'sabri.bread', 'sabri.soup', 'sabri.egg']);

/** What he did by himself from the moment the light got flat, evening by evening. */
function evenings(stage: Stage): ActId[][] {
  const falls = stage.log.filter(({ beat }) => beat.type === 'act' && (beat.does === 'shop.evening' || beat.does === 'shop.evening, no sun'));
  return falls.map(({ at: from, day: on }) => acts(stage, 'sabri').filter(({ does, day: today, at }) => today === on && at >= from && ACTS[does].pose !== true).map(({ does }) => does));
}

/** Two days each, watched from the corner. A game is a big thing to keep: only what is asked about stays. */
const SEEDS = Number(process.env['GAN_SEEDS'] ?? 2);
/** In game 26 he was over at Vahit's when the last car left, and there was no evening. In game 43 somebody walked off in the middle of a confession. */
const seeds = new Set([...Array.from({ length: SEEDS }, (_, i) => i + 1), 26, 43]);
const lives = Object.entries(TEMPERS as Record<string, Temper>).flatMap(([name, temper]) => [...seeds].map((seed) => {
  const watch = new Watch();
  const { stage, text, ended } = plays(temper, seed, undefined, watch.on(new Stage(seed)));
  return {
    name: `${name}, seed ${seed}`, ended, wrong: [...watch.wrong], twice: twice(text), evenings: evenings(stage),
    eats: acts(stage, 'sabri').flatMap(({ does }) => (EATS.has(does) ? [does] : [])),
  };
}));

describe('two days', () => {
  it('get to the second shutter, and whoever has sat in the corner has nothing to say about them', () => {
    assert.deepEqual(lives.flatMap(({ name, ended, wrong }) => [...ended ? [] : ['never gets home'], ...wrong].map((one) => `${name}: ${one}`)), []);
  });

  it('have no sentence in them that has been told already', () => {
    assert.deepEqual(lives.flatMap(({ name, twice: again }) => again.map((one) => `${name}: ${one}`)), []);
  });

  it('don\'t end the same way', () => {
    assert.deepEqual(lives.flatMap(({ name, evenings: [one = [], other = []] }) => {
      if (one.length < 2 || other.length < 2) return [`${name}: there is no evening`];
      const same = one.filter((does) => other.includes(does));
      return [...one.at(-1) === other.at(-1) ? [`${name}: he goes as he went yesterday`] : [], ...same.length > 1 ? [`${name}, on both evenings: ${same.join(', ')}`] : []];
    }), []);
  });

  it('have hours in between, and he never eats the same thing in them', () => {
    assert.deepEqual(lives.filter(({ eats }) => eats.length < 2 || new Set(eats).size < eats.length).map(({ name, eats }) => `${name}: ${eats.join(', ')}`), []);
  });
});

describe('what is mentioned', () => {
  it('has been asked for', () => {
    assert.deepEqual((Object.keys(ACTS) as ActId[]).flatMap((id) => unasked(id, WHEN[id])), []);
  });
});

/** The second car of the day, and then these lines. */
function second(plan: Plan, lines: readonly string[]): Stage {
  const stage = new Stage(3, undefined, plan);
  stage.begin();
  for (const line of [...OPENS, 'send them home', 'wait']) stage.do(line);
  for (let i = 0; i < 6 && !stage.shop.bench.hasCar; i++) stage.do('wait');
  assert.ok(stage.shop.bench.hasCar, 'nobody came');
  for (const line of lines) stage.do(line);
  assert.ok(!stage.shop.bench.hasCar, 'still here');
  return stage;
}

describe('a car that won\'t go', () => {
  for (const [who, car] of [['fikret', 'taxi'], [null, null]] as const) for (const [how, look] of [['towed', 'rain'], ['pushed', 'sun']] as const) {
    it(`leaves the way it came: ${who ?? 'somebody'}, ${how}`, () => {
      const stage = second(day({}, { who, car, how, causes: ['clamp_dirty'] }, look), ['send them home']);
      const left = acts(stage).filter(({ does }) => ACTS[does].leaves === true && !/^(hayri|sabri|cengiz|seref)\./.test(does)).map(({ does }) => does);
      const came = stage.director.story.cars[Object.keys(stage.director.story.cars).at(-1)!]!.how;
      assert.deepEqual(left.map((does) => does.split('.')[1]), [`${came} off`]);
    });
  }

  it('drives off if somebody has got it to run', () => {
    const stage = second(day({}, { who: 'fikret', car: 'taxi', how: 'pushed', causes: ['clamp_dirty'] }), ['clean the positive clamp; tighten the positive clamp', 'start the engine', 'send them home']);
    assert.equal(stage.director.story.cars['fikret']!.runs, true, 'nobody has got it to run');
    assert.ok(acts(stage, 'fikret').some(({ does }) => /drives|hoots/.test(does)));
    assert.ok(!acts(stage).some(({ does }) => /pushed off|towed off/.test(does)));
  });
});

describe('a car that stays', () => {
  const left = (): Stage => {
    const stage = new Stage(3, undefined, tomorrow(day({})));
    new Watch().on(stage);
    stage.begin();
    for (const line of [...OPENS, 'take off the belt; can it stay here overnight?', 'wait']) stage.do(line);
    return stage;
  };

  it('is left here with its key, and its owner goes home, once', () => {
    const stage = left();
    const his = acts(stage, 'hayri').map(({ does }) => does);
    assert.equal(his.at(-1), 'hayri.leaves key');
    assert.ok(!his.includes('hayri.walks off'), 'he goes for a walk as well');
    assert.ok(stage.director.people.every(({ who }) => who !== 'hayri'));
    assert.match(stage.do('pull the chain'), /It is early/);
  });

  it('is fetched by whoever it belongs to, whatever you say about it', () => {
    for (const [line, goes] of [['start it together: no charge', /drives (off|home)$/], ['send them home', /drives (off|home)$/]] as const) {
      const stage = left();
      for (const one of ['fit a new belt; tighten the belt until it gives a finger', line, 'wait']) stage.do(one);
      const his = acts(stage, 'hayri').map(({ does }) => does).filter((does) => ACTS[does].leaves === true || ACTS[does].comes === true).slice(-3);
      assert.deepEqual(his.slice(0, 2), ['hayri.leaves key', 'hayri.comes back'], line);
      assert.match(his[2] ?? '', goes, line);
    }
  });
});

describe('you', () => {
  const morning = (): Stage => {
    const stage = new Stage(5);
    stage.begin();
    for (const line of OPENS) stage.do(line);
    return stage;
  };

  it('are out in the street until you go in again', () => {
    const stage = morning();
    for (const line of ['walk out', 'walk further down the street', 'look around', 'run after Hayri']) assert.match(stage.do(line), /\[.* · you are in the street · .*\]$/, line);
    assert.match(stage.do('look at the belt'), /^You go (back )?in/);
    assert.match(stage.status(), /you are at the front/);
    stage.do('go out');
    assert.doesNotMatch(stage.do('come back in'), /in the street/);
  });

  it('get nothing put into your hand across the street', () => {
    const stage = morning();
    const watch = new Watch();
    watch.on(stage);
    // Out you go while the light gets flat, and there you stay.
    const sees = stage.onBeat;
    stage.onBeat = () => {
      sees();
      if (!stage.outside && acts(stage).some(({ does }) => /^shop\.evening/.test(does)) && stage.game.state.days!.stage === 'open') stage.you({ type: 'you.leaves' });
    };
    for (let i = 0; i < 40 && acts(stage, 'sabri').every(({ does }) => does !== 'sabri.goes home'); i++) stage.do(stage.shop.bench.hasCar ? 'send them home' : 'wait');
    const his = acts(stage, 'sabri').map(({ does }) => does);
    assert.ok(his.indexOf('sabri.calls you in') >= 0 && his.indexOf('sabri.calls you in') < his.indexOf('sabri.gives rod'), his.slice(-8).join(', '));
    assert.ok(!his.includes('sabri.gives chain'));
    assert.deepEqual([...watch.wrong], []);
  });

  it('may say that you haven\'t found it, and nobody thanks you for how it runs', () => {
    const stage = new Stage(3, undefined, day({}));
    stage.begin();
    for (const line of [...OPENS, 'start the engine; listen']) stage.do(line);
    const walks = stage.do("I couldn't find it");
    assert.ok(walks.indexOf('Hayri Bey: "') < walks.indexOf('tea house'), `he goes before he has said so:\n${walks}`);
    const text = stage.do("I couldn't find it");
    assert.match(text, /I couldn't find it\. No charge\./);
    assert.match(text, /drives off/);
    assert.doesNotMatch(text, /tell you how it runs|You took nothing/);
  });

  it('can knock in the dark, and are heard out there', () => {
    const stage = new Stage(5);
    stage.begin();
    while (stage.director.story.acts['hayri.shoes'] === undefined) stage.do('wait');
    stage.do('knock on the shutter from inside and shout hello');
    assert.equal(stage.game.state.days!.stage === 'open', false);
    assert.equal(stage.director.story.you.pulls, 0);
    assert.ok(acts(stage).some(({ does }) => does === 'hayri.hush'));
  });

  it('drink from the lid of the thermos, and not from that of the air filter', () => {
    const stage = morning();
    assert.doesNotMatch(stage.do('take off the air filter lid'), /cinnamon/);
    assert.match(stage.do('take the lid'), /cinnamon/);
  });

  it('are shown where the long rod goes if you have had it in your ear all day', () => {
    for (const used of [true, false]) {
      const stage = morning();
      if (used) stage.do('start the engine; listen to the alternator with the rod');
      assert.equal(stage.director.story.you.rod, used);
      stage.do('send them home');
      for (let i = 0; i < 40 && !acts(stage).some(({ does }) => /^sabri\.(shows|sets) rod$/.test(does)); i++) stage.do(stage.shop.bench.hasCar ? 'send them home' : 'wait');
      const rod = acts(stage, 'sabri').filter(({ does }) => / rod$/.test(does)).map(({ does }) => does);
      assert.deepEqual(rod, used ? ['sabri.takes rod', 'sabri.sets rod'] : ['sabri.gives rod', 'sabri.shows rod']);
    }
  });
});
