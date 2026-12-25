/**
 * The theatre: the shop as one plays it, with the people of 1.30c in it. The same page as the game, the same
 * room, the same rules; only the line in `PARTS` is written here.
 *
 *     npm run dev, then bench/cast.html                 the first morning, for whoever wants to be in it
 *     node tools/play.mjs bench/cast.play.mjs           strips of it
 *
 * `send` takes everything the shop takes (src/app/shop.ts), and `you` (an event of yours, as the story knows
 * them), `skip` (seconds that go by without a picture).
 */
import { App } from '../app/app.ts';
import { handles } from '../app/handles.ts';
import { Loop } from '../app/loop.ts';
import type { Handle, Kind } from '../app/scene.ts';
import { shop } from '../app/shop.ts';
import type { YouEvent } from '../content/story/index.ts';
import { installTestApi, whenReady } from '../test/api.ts';
import { Cast } from '../world/scenes/cast.ts';
import type { Shop } from '../world/scenes/shop.ts';
import { PARTS } from '../world/scenes/shop/parts.ts';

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

/** What it knows of them, for scripts. */
function handle(app: App): Handle {
  const plain = shop.handle(app);
  return {
    ...plain,
    state: () => ({
      ...plain.state(),
      story: cast === null ? null : { now: cast.director.story.now, scenes: cast.director.story.runs.map(({ id }) => id), facts: cast.director.facts },
      people: cast === null ? [] : [...cast.troupe.all].map(([who, { person, plays: { now } }]) => ({
        who, act: now.asked?.does ?? null, at: now.asked?.at ?? null, stage: now.stage, doing: person.doing, rides: now.rides,
        where: person.puppet.moves.root.toArray().map((v) => Math.round(v * 100) / 100), yaw: Math.round(person.puppet.moves.yaw), triangles: person.puppet.triangles,
      })),
    }),
    send: (command) => {
      const { you, skip = 0 } = command as { you?: YouEvent; skip?: number };
      if (you !== undefined) cast!.does(you);
      for (let t = 0; t < skip; t += 1 / 30) (app.picture!.scene as Shop).step(1 / 30);
      plain.send(command);
    },
    point: (name) => cast?.troupe.face(name) ?? plain.point(name),
  };
}

const kind: Kind = { ...shop, handle };
const app = new App(view!, papers!, loop, { drawer: 'theatre', kind: () => kind });
handles(app);
whenReady(app.open(), 'the shop');
loop.start();
