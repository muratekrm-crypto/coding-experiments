/**
 * Writes down a game that somebody lives in words, so that the theatre can play it in the real shop: what
 * they did and when, and at the beginning of every scene all there is to know, so that one can begin there.
 *
 *     node tests/cast/tape.ts honest 1            shots/tapes/honest-1.json, for bench/cast.html?tape=honest-1
 *     node tests/cast/tape.ts wait "pull the chain" …
 *
 * `honest`, `crooked` and `careless` live a whole slice (tools/story/players.ts); anything else is typed line
 * by line. Nothing on it says what people do: that is what the theatre is for.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Command } from '../../src/sim/index.ts';
import type { YouEvent } from '../../src/content/story/index.ts';
import { TEMPERS, plays } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare } from './bare.ts';
import type { Bookmark, Done, Tape } from '../../src/bench/theatre.ts';

/** What the shop does by itself, or somebody who isn't you. */
const NOT_YOURS: ReadonlySet<string> = new Set(['day.begin', 'day.greet', 'day.wait', 'day.pass', 'car.age', 'car.world', 'car.wake']);

export async function records(seed: number, lives: (stage: Stage) => void): Promise<Tape> {
  const stage = new Stage(seed);
  const bare = await Bare.on(stage);
  const { game, director, shop } = stage;
  const done: Done[] = [];
  const scenes: Bookmark[] = [];
  const now = (): number => Math.round(director.story.now * 100) / 100;
  let last: Command | null = null;
  const dispatch = game.dispatch.bind(game);
  game.dispatch = (command) => {
    last = command;
    if (!NOT_YOURS.has(command.type)) done.push({ at: now(), command: structuredClone(command) });
    dispatch(command);
  };
  const you = stage.you.bind(stage);
  stage.you = (...events: YouEvent[]) => {
    for (const event of events) done.push({ at: now(), you: event });
    you(...events);
  };
  const beat = stage.onBeat;
  const known = new Set<number>();
  let spot = '';
  stage.onBeat = () => {
    beat();
    const { bench } = shop;
    const where = game.state.days.stage !== 'open' ? 'chain' : stage.outside ? 'out' : bench.hasCar ? bench.book.spot : 'waits';
    if (where !== spot) done.push({ at: now(), spot: spot = where });
    for (const run of director.story.runs) {
      if (known.has(run.key)) continue;
      known.add(run.key);
      const all = { game: game.save(), story: director.save(), told: bench.book.told, troupe: bare.troupe.save(), spot, bay: bench.hasCar ? bench.carId : null };
      scenes.push({ id: run.id, at: now(), next: done.length, kept: gzipSync(JSON.stringify(all)).toString('base64') });
    }
  };
  lives(stage);
  return { seed, last: now(), done, scenes, ...(last === null && { empty: true as const }) };
}

if (process.argv[1] === import.meta.filename) {
  const [first = 'honest', ...rest] = process.argv.slice(2);
  const temper = TEMPERS[first as keyof typeof TEMPERS];
  const seed = temper === undefined ? 1 : Number(rest[0] ?? 1);
  const tape = await records(seed, (stage) => {
    if (temper !== undefined) plays(temper, seed, () => {}, stage);
    else {
      stage.begin();
      for (const line of [first, ...rest]) stage.do(line);
    }
  });
  mkdirSync('shots/tapes', { recursive: true });
  const file = join('shots/tapes', `${temper === undefined ? 'typed' : `${first}-${seed}`}.json`);
  writeFileSync(file, JSON.stringify(tape));
  console.log(`${file}: ${tape.last.toFixed(0)} s, ${tape.done.length} things done, ${tape.scenes.map(({ id, at }) => `${id} (${at.toFixed(0)})`).join(', ')}`);
}
