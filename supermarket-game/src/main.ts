/**
 * Starts the page. The address can ask for something else than the game:
 *   ?stage=goods       one of the review pages in src/stages
 *   ?plan=1            the plan view for developers, see src/test/planview.ts
 *   ?test=1            no real time; a script plays through window.__sc
 *   &preset=slice      the situation to begin with, &seed=7 its seed
 *   &keep=1            with test: a script that wants the saved shops of this browser, like a player
 *   &title=1           with test: begins with the title, as the game does
 *   &blind=1           nothing in 3D, for scripts that listen, save or count and need no graphics card
 */
import './page.css';
import { createApp, type Module, type Stage } from './app';
import { prepareTitle, titleGame } from './game/day/title';
import { modules as modulesOfTheGame } from './modules';
import { beginPage } from './save/hot';
import { openIndexed } from './save/places/indexed';
import { browserStorage, createSettings } from './settings';
import type { NewGame, Sim } from './sim/types';

const stages = import.meta.glob<{ stage: Stage }>('./stages/*.ts');
const query = new URLSearchParams(location.search);
const isTest = query.has('test');

async function start(): Promise<void> {
  const root = document.getElementById('game');
  if (!root) throw new Error('The page has no element #game');

  let modules: readonly Module[] = modulesOfTheGame;
  let preset = query.get('preset');
  const stage = query.get('stage');
  if (stage) {
    const load = stages[`./stages/${stage}.ts`];
    if (!load) throw new Error(`There is no stage "${stage}"`);
    const { stage: found } = await load();
    modules = found.modules;
    preset ??= found.preset ?? null;
  }
  if (query.has('plan')) modules = [(await import('./test/planview')).planView];
  if (query.has('blind')) modules = modules.filter(({ needsView }) => !needsView);

  let game: NewGame = { seed: Number(query.get('seed') ?? (isTest ? 1 : Math.floor(Math.random() * 1e9))) };
  let play: ((sim: Sim) => void) | undefined;
  if (preset) {
    const { getPreset } = await import('./test/presets');
    const found = getPreset(preset);
    game = { ...found.game, ...game };
    play = found.play;
  }

  // Scripts begin with the usual settings, unless they come as a player does.
  const settings = isTest && !query.has('keep') ? createSettings(null) : createSettings(browserStorage(), openIndexed);
  const app = createApp({ modules, game, settings, root });
  const { ctx } = app;
  if (play) ctx.newGame(game, play);
  addEventListener('error', ({ error, message }) => ctx.log.error('page', error ?? message));
  addEventListener('pagehide', () => void settings.kept());
  addEventListener('unhandledrejection', ({ reason }) => ctx.log.error('page', reason));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx.pause('hidden');
    else ctx.resume('hidden');
  });

  if (isTest) {
    const { createTestApi } = await import('./test/api');
    // Set before the modules start, so that they can add their own functions.
    ctx.test = createTestApi(app);
    window.__sc = ctx.test;
  }
  // Everything else is a situation to look at, and leaves the player's shops alone.
  const isTheGame = !stage && !preset && !query.has('plan') && (!isTest || query.has('keep'));
  const hasTitle = isTheGame && (!isTest || query.has('title'));
  if (hasTitle) ctx.newGame(titleGame, prepareTitle);
  if (!hasTitle || query.has('blind')) root.classList.remove('starts');
  const started = app
    .start()
    // In time for the first words: nothing changes its size under the eyes.
    .then(() => settings.ready)
    .then(() => (hasTitle ? ctx.day.title() : isTheGame ? ctx.save.goOn() : undefined))
    .then(() => app.frame(0));
  if (ctx.test) ctx.test.ready = started;
  await started;
  if (!isTest) app.live(true);
}

// Not awaited: the parts loaded in start() may need code from this file, and would wait for its end for ever.
beginPage(() => void start());
