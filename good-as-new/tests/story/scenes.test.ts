/**
 * Every scene to its end, over fifty seeds: with somebody who does what it waits for, with somebody who
 * does all of it from the back, with somebody who does nothing, and with somebody who does two hundred
 * other things. The doors are open here, so that each scene plays, whether its evening has come or not.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACTS, slice, SPOTS } from '../../src/content/story/index.ts';
import type { Cond, On, Scene, SpotId, Step, StoryEvent } from '../../src/content/story/index.ts';
import type { Game } from '../../src/sim/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import { Director } from '../../src/story/index.ts';
import type { Story } from '../../src/story/index.ts';
import { sow, stream } from '../../src/sim/rng.ts';
import { Stage } from '../../tools/story/stage.ts';

const SEEDS = 50;
/** One seed plays every so many-th scene with everybody. In fifty of them every scene has had ten evenings. */
const SHARE = 5;
/** Longer than that no step takes, whoever is in it. */
const STEP = 200;
/** The curtain is the end, and it stays up for as long as you like. */
const CURTAIN = 'again, or on';

const inside = (cond: Cond): Cond[] => ('any' in cond ? cond.any : 'all' in cond ? cond.all : 'not' in cond ? [cond.not] : []).flatMap(inside).concat(cond);
const waits = ({ until, meanwhile = [], then }: Step): On[] =>
  [until, ...meanwhile.map(({ when }) => when), ...(typeof then === 'object' ? then.map((one) => one.if) : [])].filter((one) => one !== undefined).flatMap(inside).filter((one): one is On => 'on' in one);

/** What the condition waits for, as it would happen. */
const event = ({ on, is = {} }: On, who: string): StoryEvent =>
  ({ who, by: who, job: 1, happened: [], seen: {}, ...Object.fromEntries(Object.entries(is).map(([key, one]) => [key, Array.isArray(one) ? one[0] : one])), type: on }) as unknown as StoryEvent;
const POOL = slice.scenes.flatMap(({ steps }) => steps.flatMap(waits)).filter(({ on }) => on !== 'gap.day');

const TEMPERS = ['right', 'backwards', 'nothing', 'contrary'] as const;

/** The morning with Hayri Bey's car in it. */
function morning(seed: number): Stage {
  const stage = new Stage(seed);
  stage.begin();
  for (const line of ['pull the chain', 'pull the chain', 'pull the chain', 'wait']) stage.do(line);
  return stage;
}

function plays(scene: Scene, temper: (typeof TEMPERS)[number], seed: number, game: Pick<Game, 'state' | 'content'>, told: Told, saved: string): string[] {
  const wrong: string[] = [];
  const open: Scene = { ...scene, rank: 'start', on: { on: 'you.waits' }, again: 'never', keeps: 0 };
  delete (open as { if?: Cond }).if;
  delete (open as { needs?: unknown }).needs;
  const never: Pick<Scene, 'if' | 'again'> = { if: { is: 'number', of: 999 }, again: 'never' };
  const script = { ...slice, scenes: slice.scenes.map((one): Scene => (one === scene ? open : { ...one, ...never })) };
  const director = new Director(game, script, structuredClone(told), saved);
  const { story } = director;
  Object.assign(story, { runs: [], dues: [], comes: [], gone: [] });
  delete story.played[scene.id];
  Object.assign(story.mouth, { turns: [], now: null, free: 0 });
  const rng = stream({ hand: sow(seed, scene.id) }, 'hand');
  const owner = scene.cast.includes('fikret') ? 'fikret' : 'hayri';
  const comer = scene.cast.includes('hayri') || owner === 'fikret' ? owner : rng.pick(['fikret', 'hayri', 'seref']);
  const here = (at: SpotId): Story['bodies'][string] => ({ now: { does: 'any.stands', at, with: null, looks: null, since: story.now, until: story.now }, own: 'rest', last: null });
  for (const one of new Set(scene.cast.map((who) => (who === 'owner' ? owner : who === 'comer' ? comer : who)))) {
    if (!['shop', 'street', 'cat'].includes(one)) story.bodies[one] ??= here(one === 'sabri' ? 'stool' : 'roof');
  }
  director.hear([{ type: 'you.waits' }]);
  // Whoever begins it is who it says: nobody arrives here.
  for (const due of story.dues) Object.assign(due, { owner, comer });
  const all = scene.steps.flatMap(waits);
  const does = temper === 'backwards' ? all.toReversed() : temper === 'contrary' ? Array.from({ length: 200 }, () => rng.pick(POOL)) : [];
  let step = '';
  let since = story.now;
  const lines = new Set<string>();
  for (let beat = 0; beat < 4 * 900; beat++) {
    director.tick(0.25, null);
    for (const one of director.drain()) {
      if (one.type !== 'line' || one.bubbles.length === 0) continue;
      const text = `${one.who}: ${one.bubbles.join(' ')}`;
      if (lines.has(text)) wrong.push(`twice, ${text}`);
      lines.add(text);
    }
    director.orders();
    const run = story.runs.find(({ id }) => id === scene.id);
    if (run === undefined) return beat === 0 ? [`never began (${temper})`] : wrong;
    if (run.step !== step) [step, since] = [run.step, story.now];
    if (step === CURTAIN) return wrong;
    if (story.now - since > STEP) return [...wrong, `stands in '${step}' for ever (${temper})`];
    const there = new Map<SpotId, number>();
    for (const [who, { now: { at } }] of Object.entries(story.bodies)) if (!['shop', 'street', 'cat'].includes(who)) there.set(at, (there.get(at) ?? 0) + 1);
    for (const [at, n] of there) if (at !== 'away' && n > (SPOTS[at].room ?? 1)) wrong.push(`${n} people stand in each other at '${at}'`);
    // A second after the last thing comes the next one.
    if (beat % 4 !== 3) continue;
    const next = temper === 'right' ? scene.steps.filter(({ name }) => name === step).flatMap(waits)[beat % 3] : does.shift();
    if (next !== undefined) director.hear([event(next, comer)]);
  }
  return [...wrong, `never comes to an end (${temper})`];
}

describe('every scene', () => {
  it('comes to its end, whatever you do', () => {
    const wrong = new Set<string>();
    const played = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { game, director, shop } = morning(seed);
      const saved = director.save();
      slice.scenes.forEach((scene, i) => {
        if ((i + seed) % SHARE !== 0) return;
        played.add(scene.id);
        for (const temper of TEMPERS) for (const one of plays(scene, temper, seed, game, shop.bench.book.told as Told, saved)) wrong.add(`'${scene.id}' ${one}`);
      });
    }
    assert.deepEqual([...wrong], []);
    assert.equal(played.size, slice.scenes.length);
  });

  it('is made of things one can see', () => {
    for (const { id, steps } of slice.scenes) for (const { name, does = [], quiet, until } of steps) {
      assert.ok(does.length > 0 || quiet === true || until !== undefined || steps.length > 1, `'${id}', '${name}' is nothing`);
      for (const one of does) assert.ok(one.does in ACTS, one.does);
    }
  });
});
