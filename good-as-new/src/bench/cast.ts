/**
 * The theatre: the shop as one plays it, with the people of 1.30c in it. The same page as the game, the same
 * room, the same rules; only the line in `PARTS` is written here.
 *
 *     npm run dev, then bench/cast.html                 the first morning, for whoever wants to be in it
 *     …?tape=honest-1                                   a game that has been lived in words, from the beginning
 *     …&scene=he is back&nth=1&fast=4                   from the second time that scene begins, four times as fast
 *     node tests/cast/tape.ts honest 1                  writes the tape
 *     node tools/play.mjs bench/cast.play.mjs           strips of it
 *
 * While a tape plays: 1 to 8 how fast, 0 stands still, M walk about in it yourself, and the names on the
 * left are where one can begin. `send` takes everything the shop takes (src/app/shop.ts), and `you` (an
 * event of yours, as the story knows them), `skip` (seconds that go by without a picture), `scene`, `nth`.
 */
import { App } from '../app/app.ts';
import { handles } from '../app/handles.ts';
import { Loop } from '../app/loop.ts';
import type { Handle, Kind } from '../app/scene.ts';
import { shop } from '../app/shop.ts';
import type { YouEvent } from '../content/story/index.ts';
import { installTestApi, testing, whenReady } from '../test/api.ts';
import { Cast } from '../world/scenes/cast.ts';
import type { Shop } from '../world/scenes/shop.ts';
import { PARTS } from '../world/scenes/shop/parts.ts';
import { Theatre } from './theatre.ts';
import type { Tape } from './theatre.ts';

const [view, papers] = ['view', 'ui'].map((id) => document.getElementById(id)!);
const loop = new Loop('real');
installTestApi(loop);

let cast: Cast | null = null;
const joins = async (scene: Shop): Promise<Cast> => {
  const { subtitles } = app.ui;
  const loading = Cast.join(scene, { shows: (caption) => subtitles.say(caption), avoid: (faces) => subtitles.avoid(faces) });
  whenReady(loading, 'the cast');
  return cast = await loading;
};
Object.assign(PARTS, { cast: joins });

// ---- The tape

const asked = new URLSearchParams(location.search);
const STEP = 1 / 30;
let theatre: Theatre | null = null;
let fast = Number(asked.get('fast') ?? 1);

async function begins(scene: string | null, nth = 0): Promise<void> {
  if (theatre === null) return;
  await theatre.goes(scene ?? theatre.tape.scenes[0]!.id, nth);
}

async function opens(name: string): Promise<void> {
  const found = await fetch(new URL(`../shots/tapes/${name}.json`, location.href));
  if (!found.ok || !(found.headers.get('content-type') ?? '').includes('json')) throw new Error(`There is no tape "${name}". Write it with: node tests/cast/tape.ts ${name.replace('-', ' ')}`);
  const tape = await found.json() as Tape;
  theatre = new Theatre(tape, app.picture!.scene as Shop, cast!);
  await begins(asked.get('scene'), Number(asked.get('nth') ?? 0));
  if (!testing) lists(tape);
}

/** The names of the scenes, down the left side. */
function lists(tape: Tape): void {
  const list = document.createElement('div');
  list.className = 'scenes';
  const seen = new Map<string, number>();
  for (const { id, at } of tape.scenes) {
    const nth = seen.get(id) ?? 0;
    seen.set(id, nth + 1);
    const button = document.createElement('button');
    button.textContent = `${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')} ${id}`;
    button.onclick = () => void begins(id, nth);
    list.append(button);
  }
  document.body.append(list);
  addEventListener('keydown', ({ key }) => {
    if (/^[0-8]$/.test(key)) fast = Number(key);
    if (key === 'm') theatre!.walks = !theatre!.walks;
  });
}

/** What goes by besides the seconds of the clock on the wall. */
function plays(dt: number): void {
  if (theatre === null) return;
  const scene = app.picture!.scene as Shop;
  for (let i = 1; i < fast; i++) {
    theatre.step(dt);
    scene.step(dt);
  }
  theatre.step(dt);
}

/** What it knows of them, for scripts. */
function handle(app: App): Handle {
  const plain = shop.handle(app);
  return {
    ...plain,
    state: () => ({
      ...plain.state(),
      missed: theatre?.missed ?? [], over: theatre?.over ?? false,
      story: cast === null ? null : { now: cast.director.story.now, scenes: cast.director.story.runs.map(({ id }) => id), facts: cast.director.facts },
      people: cast === null ? [] : [...cast.troupe.all].map(([who, { person, plays: { now } }]) => ({
        who, act: now.asked?.does ?? null, at: now.asked?.at ?? null, stage: now.stage, doing: person.doing, rides: now.rides,
        where: person.puppet.moves.root.toArray().map((v) => Math.round(v * 100) / 100), yaw: Math.round(person.puppet.moves.yaw), triangles: person.puppet.triangles,
      })),
    }),
    send: (command) => {
      const { you, skip = 0, scene, nth = 0 } = command as { you?: YouEvent; skip?: number; scene?: string; nth?: number };
      if (you !== undefined) cast!.does(you);
      for (let t = 0; t < skip; t += STEP) {
        theatre?.step(STEP);
        (app.picture!.scene as Shop).step(STEP);
      }
      plain.send(command);
      if (scene !== undefined) whenReady(begins(scene, nth), `"${scene}"`);
    },
    point: (name) => cast?.troupe.face(name) ?? plain.point(name),
  };
}

const kind: Kind = { ...shop, handle };
const app = new App(view!, papers!, loop, { drawer: 'theatre', kind: () => kind });
handles(app);
loop.on('sim', plays);
const tape = asked.get('tape');
whenReady(app.open().then(() => (tape === null ? undefined : opens(tape))), 'the shop');
loop.start();
