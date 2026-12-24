import displayFont from '../assets/font/TabelaDisplay.woff2';
import textFont from '../assets/font/TabelaText.woff2';
import { ERROR } from './core/data/text.ts';
import { GameApp } from './engine/app.ts';
import { installHook } from './engine/hook.ts';
import { OnTheRoad } from './game/index.ts';
import { Placard } from './game/placard.ts';
import { KEYS, openStore } from './game/store.ts';
import { installTests } from './game/testing.ts';
import { printShop } from './render/ink.ts';
import { SUNFLOWER } from './render/palette.ts';

/** What a republished page hands over to the next one. See `hot` below. */
interface Hot {
  data?: unknown;
  ready?: (start: (data: unknown) => void) => void;
  snapshot?: (take: () => unknown) => void;
}
declare global {
  interface Window {
    claude?: { hot?: Hot };
  }
}

/** Milliseconds of painting in one frame while the bus drives in. */
const WORK = 13;
const nextFrame = (): Promise<number> => new Promise((done) => requestAnimationFrame(done));

const parent = document.getElementById('game')!;
let placard: Placard | null = null;

/** No game today. It is said in the picture, in whatever size the window gets. */
function sorry(...lines: string[]): void {
  const sign = (placard ??= new Placard(parent));
  const show = (): void => sign.message(lines);
  show();
  window.addEventListener('resize', show);
}

async function main(handed: unknown): Promise<void> {
  // Tests want the game at once, and the same in every run.
  const test = new URLSearchParams(location.search).get('test') === '1';
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  if (!test) placard = new Placard(parent);
  placard?.draw(0, 0, 0);

  let app: GameApp;
  try {
    app = await GameApp.create({ parent, background: SUNFLOWER });
  } catch {
    return sorry(ERROR.graphics, ERROR.graphicsHelp);
  }
  const { hook, markReady } = installHook(app);
  const store = openStore();
  const { save, night } = (handed ?? {}) as { save?: unknown; night?: unknown };
  printShop.patient = !test;
  const game = new OnTheRoad(app, { store, hook, seed: test ? 1 : Math.floor(Math.random() * 2 ** 31), saved: typeof save === 'string' ? save : store.get(KEYS.save), night: typeof night === 'string' ? night : store.get(KEYS.shift) && store.get(KEYS.night) });
  printShop.patient = false;
  installTests(hook, game);
  window.claude?.hot?.snapshot?.(() => ({ save: game.story.save(), ...(game.night.on && { night: game.game.save() }) }));
  // A tab may be closed at any time, and a phone never says when.
  document.addEventListener('visibilitychange', () => (document.hidden ? game.leave(Date.now()) : game.back(Date.now())));
  window.addEventListener('pagehide', () => game.leave(Date.now()));

  if (placard) {
    // One picture after the other, a few in each frame, and the bus shows how far it has got.
    const start = await nextFrame();
    let last = start;
    const sign = placard;
    const turn = async (done: number): Promise<void> => {
      const now = await nextFrame();
      sign.draw(done, Math.min(0.1, (now - last) / 1000), (now - start) / 1000);
      last = now;
    };
    for (let done = 0; done < 1; ) {
      done = game.night.paint(WORK);
      await turn(done);
    }
    // The pictures go to the graphics card behind the paper, where nobody sees the hitch.
    for (const _ of game.warmUp()) await turn(1);
    for (let i = 0; i < 20; i++) await turn(1);
    placard.open();
    markReady();
    while (!placard.gone) {
      const now = await nextFrame();
      placard.draw(1, Math.min(0.05, (now - last) / 1000), (now - start) / 1000);
      last = now;
    }
    placard.destroy();
    game.pause.prepare();
    game.stamps.prepare();
    game.back(Date.now());
  } else {
    game.stamps.prepare();
    markReady();
    game.back(Date.now());
  }
}

const hot = window.claude?.hot;
const boot = (data: unknown): void => void main(data).catch((e: unknown) => {
  // Whatever it was: better a word than an empty page. The console gets the rest.
  sorry(ERROR.start, ERROR.startHelp);
  throw e;
});
if (hot?.ready) hot.ready(boot);
else boot(hot?.data ?? null);
