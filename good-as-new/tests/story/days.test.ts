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
import { day, OPENS } from './cars.ts';
import { unasked } from './mentions.ts';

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

const lives = Object.entries(TEMPERS as Record<string, Temper>).flatMap(([name, temper]) => [1, 2].map((seed) => ({ name: `${name}, seed ${seed}`, ...plays(temper, seed) })));

describe('two days', () => {
  it('have no sentence in them that has been told already', () => {
    for (const { name, text } of lives) assert.deepEqual(twice(text), [], name);
  });

  it('don\'t end the same way', () => {
    for (const { name, stage } of lives) {
      const evenings = new Map<number, ActId[]>();
      const from = stage.log.flatMap(({ beat, at }) => (beat.type === 'act' && /^shop\.(evening|evening, no sun)$/.test(beat.does) ? [at] : []));
      assert.equal(from.length, 2, name);
      for (const { does, day: on, at } of acts(stage, 'sabri')) if (at >= from[evenings.size === 2 || on === stage.director.story.day ? 1 : 0]! && ACTS[does].pose !== true) evenings.set(on, [...evenings.get(on) ?? [], does]);
      const [one = [], other = []] = [...evenings.values()];
      assert.ok(one.length > 1 && other.length > 1, `${name}: nobody goes home`);
      assert.notEqual(one.at(-1), other.at(-1), `${name}: he goes as he went yesterday`);
      const same = one.filter((does) => other.includes(does));
      assert.ok(same.length <= 1, `${name}, on both evenings: ${same.join(', ')}`);
    }
  });

  it('have hours in between, and something to see in each of them that says how late it is', () => {
    for (const { name, stage } of lives) {
      const eats = acts(stage, 'sabri').filter(({ does }) => /^sabri\.(simit|beans|melon|bread|soup|egg)$/.test(does)).map(({ does }) => does);
      assert.ok(eats.length >= 2, `${name}: he has eaten ${eats.length} times`);
      assert.equal(new Set(eats).size, eats.length, name);
    }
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
