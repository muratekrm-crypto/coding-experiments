/** The slice as data: names that exist, waits that end, and people who have more than one idea. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { ACTS, slice, SPOTS } from '../../src/content/story/index.ts';
import type { Cond, Scene, Step } from '../../src/content/story/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { SceneId } from '../../src/content/words/index.ts';
import { HIDDEN } from '../../src/story/visible.ts';

/** Every condition in one, itself included. */
const inside = (cond: Cond): Cond[] => [cond, ...('any' in cond ? cond.any : 'all' in cond ? cond.all : 'not' in cond ? [cond.not] : []).flatMap(inside)];
const asks = ({ until, then, meanwhile }: Step): Cond[] => [until, ...(typeof then === 'object' ? then.map((one) => one.if) : []), ...(meanwhile ?? []).map(({ when }) => when)].filter((one) => one !== undefined);
const conds = (scene: Scene): Cond[] => [...(scene.if === undefined ? [] : [scene.if]), ...(scene.meanwhile ?? []).map(({ when }) => when), ...scene.steps.flatMap((step) => [...asks(step), ...(step.does ?? []).flatMap((one) => one.if ?? [])])].flatMap(inside);
const clock = (cond: Cond): boolean => 'after' in cond || 'still' in cond;

/** Whether it comes true by itself, however little anybody does. */
const ends = (cond: Cond): boolean => clock(cond) || ('any' in cond && cond.any.some(ends)) || ('all' in cond && cond.all.every(ends));
/** Something the world does, or somebody in it. */
const world = (cond: Cond): boolean => !clock(cond) && ('any' in cond ? cond.any.some(world) : 'all' in cond ? cond.all.some(world) : true);

describe('the script', () => {
  const { scenes, habits, talks, bearings } = slice;

  it('has one name for every scene and every step, and only goes where there is something', () => {
    assert.equal(new Set(scenes.map(({ id }) => id)).size, scenes.length);
    for (const { id, steps, meanwhile = [] } of scenes) {
      const names = steps.map(({ name }) => name);
      assert.equal(new Set(names).size, names.length, id);
      const goes = [...meanwhile, ...steps.flatMap((step) => [...(step.meanwhile ?? []), ...(typeof step.then === 'string' ? [{ go: step.then }] : step.then ?? [])])];
      for (const { go } of goes) assert.ok(go === undefined || go === 'end' || names.includes(go), `'${id}' goes to '${go}'`);
    }
  });

  it('never waits for something that may not come, and never only for a clock', () => {
    for (const { id, steps } of scenes) for (const { name, until } of steps) {
      if (until === undefined) continue;
      assert.ok(ends(until), `'${id}', '${name}': somebody who does nothing stands there for ever`);
      assert.ok(world(until), `'${id}', '${name}' waits for nothing but the clock`);
    }
  });

  it('only remembers scenes and acts there are', () => {
    const all = [...scenes.flatMap(conds), ...habits.flatMap((one) => (one.if === undefined ? [] : inside(one.if))), ...talks.flatMap((one) => (one.if === undefined ? [] : inside(one.if)))];
    for (const cond of all) if ('played' in cond) assert.ok(cond.played in ACTS || scenes.some(({ id }) => id === cond.played), cond.played);
  });

  it('gives everybody lines of their own', () => {
    const says = [...scenes.flatMap(({ steps }) => steps.flatMap(({ does = [] }) => does.flatMap(({ who, says: one }) => [one ?? []].flat().map((id) => [who, id] as const)))), ...talks.map(({ says: id }) => [SCENES[id].who, id] as const)];
    for (const [who, id] of says) assert.equal(SCENES[id as SceneId].who, who, id);
    for (const { does, looks } of bearings) assert.ok(does in ACTS && looks !== '');
  });

  it('gives each of the three at least eight things of their own, every one with a reason or a place, and a rest', () => {
    for (const who of ['sabri', 'hayri', 'fikret', 'anybody']) {
      const mine = habits.filter((one) => one.who === who);
      assert.ok(new Set(mine.map(({ does }) => does)).size >= 8, who);
      for (const { does, at, if: reason, rest } of mine) {
        assert.ok(rest >= 40, `${does} has no rest`);
        assert.ok(reason !== undefined || at !== undefined || does === 'any.clock', `${does} has no reason and no place`);
      }
    }
  });

  it('says in the shop what one sees, and never why', () => {
    for (const [id, { sees, row }] of Object.entries(ACTS)) {
      assert.ok(row === undefined ? sees.length > 0 : SCENES[row].say === '', id);
      for (const text of sees) assert.doesNotMatch(text, /\b(because|in order to|so as to show|he thinks|he feels|he wants to|he knows (that|how|why|what))\b|[’!]/i, id);
    }
    for (const { at } of Object.values(SPOTS)) assert.equal(at.length, 3);
  });

  it('knows nothing of a picture, a sound, the time of day outside or what is hidden', () => {
    for (const place of ['../../src/story/', '../../src/content/story/', '../../src/content/story/scenes/']) {
      const folder = new URL(place, import.meta.url);
      for (const name of readdirSync(folder).filter((one) => one.endsWith('.ts'))) {
        const text = readFileSync(new URL(name, folder), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        // A window somebody opens is no `window`.
        const code = text.replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
        assert.doesNotMatch(code, /Math\.random|\bDate\b|\bperformance\b|\bdocument\b|\bwindow\b|\bsetTimeout\b/, name);
        assert.doesNotMatch(text, /from '(three|.*\/(world|audio|app|ui|puppet|tools)\/)/, name);
        if (name === 'visible.ts') continue;
        for (const key of HIDDEN) {
          // `rest` is also what somebody does who does nothing. What is really read, saving.test.ts watches.
          if (key === 'rest') continue;
          assert.doesNotMatch(code, new RegExp(`\\.${key}\\b`), `${name} looks at ${key}`);
          // One of the movements is called `signs`: what an old man says with one hand.
          if (name !== 'acts.ts' || key !== 'signs') assert.ok(!text.includes(`'${key}'`), `${name} names ${key}`);
        }
      }
    }
  });
});
