// Entry point: settings and language first, then the renderer (with a plain
// message if WebGL 2 is missing), the world, the saved game if there is one,
// and the loop. Nothing here decides anything about the game itself.

import './ui/fonts.css';
import './ui/hud.css';
import { HOUSE_SEED } from './content/zones.ts';
import { detectLocale, onLocaleChange, setLocale, t, type Locale } from './i18n/index.ts';
import { generateWorld } from './sim/worldgen.ts';
import { SettingsStore, browserStore } from './platform/settings.ts';
import { Input } from './platform/input.ts';
import { SaveStore } from './platform/storage.ts';
import { GameRenderer, type PresetId } from './render/renderer.ts';
import { loadSignFonts } from './render/signs.ts';
import { AudioEngine } from './audio/engine.ts';
import { Sfx } from './audio/sfx.ts';
import { Hud } from './ui/hud.ts';
import { applyScale } from './ui/scale.ts';
import { Controls } from './app/controls.ts';
import { Game } from './app/game.ts';
import { SaveManager } from './app/save.ts';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

function chooseLocale(setting: string): Locale {
  if (__TEST_HOOKS__) {
    const forced = params.get('lang');
    if (forced === 'en' || forced === 'tr' || forced === 'pseudo') return forced;
  }
  if (setting === 'en' || setting === 'tr') return setting;
  return detectLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

function softwareRenderer(r: GameRenderer): boolean {
  const gl = r.gl.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

async function boot(): Promise<void> {
  const settings = new SettingsStore(browserStore());
  setLocale(chooseLocale(settings.s.language));
  const relabelPage = (): void => {
    document.documentElement.lang = t('app.title') === 'Sade Olsun' ? 'tr' : 'en';
    document.title = t('app.title');
    canvas.setAttribute('aria-label', t('app.title'));
  };
  relabelPage();
  applyScale(settings.s.textScale);

  let renderer: GameRenderer;
  try {
    renderer = new GameRenderer(canvas, { antialias: params.get('aa') !== '0' });
    if (!renderer.gl.capabilities.isWebGL2) throw new Error('no WebGL 2');
  } catch {
    Hud.notice(ui, t('app.noWebgl'));
    return;
  }
  const forced = params.get('preset');
  const autoPreset: PresetId = __TEST_HOOKS__ && (forced === 'low' || forced === 'medium' || forced === 'high' || forced === 'test') ? forced : softwareRenderer(renderer) ? 'test' : 'high';
  renderer.applySettings(settings.s, autoPreset);
  renderer.resize(window.innerWidth, window.innerHeight);

  const seed = __TEST_HOOKS__ && params.has('seed') ? Number(params.get('seed')) >>> 0 : HOUSE_SEED;
  const world = generateWorld(seed);
  const saves = new SaveManager(await SaveStore.open());
  const loaded = params.has('fresh') ? null : await saves.load(world);
  const sim = loaded ? loaded.sim : Game.newSim(world);

  const input = new Input(canvas, {
    deadZone: () => settings.s.deadZone,
    stickCurve: () => settings.s.stickCurve,
    bindings: () => settings.s.bindings,
  });
  const controls = new Controls(input, () => settings.s);
  const hud = new Hud(ui);
  const audio = new AudioEngine();
  const sfx = new Sfx(audio);
  const game = new Game(sim, { renderer, input, controls, hud, audio, sfx, saves, settings });
  game.setSim(sim, loaded ? loaded.extras.yaw : Game.SPAWN_YAW, loaded ? loaded.extras.pitch : -0.32);

  const volumes = (): void => {
    const s = settings.s;
    audio.setVolumes({ master: s.volMaster / 100, music: s.volMusic / 100, sfx: s.volSfx / 100, ambience: s.volAmbience / 100, ui: s.volUi / 100 });
  };
  volumes();
  if (!saves.available) hud.showHint('hud.storageOff', 8);
  else if (loaded?.fromBackup) hud.showHint('hud.loadedBackup', 8);

  // Clock in: take the pointer, start the sound, hand the controls over.
  let started = false;
  hud.overlay.addEventListener('click', () => {
    audio.start();
    input.requestLock();
    if (!started) {
      started = true;
      hud.showHint('hud.pointerHint', 6);
    }
    if (input.dragLook) {
      input.setContext('play');
      hud.setOverlay('none');
      hud.showHint('hud.dragToLook', 6);
    }
  });
  input.onLock((locked) => {
    if (locked) {
      input.setContext('play');
      hud.setOverlay('none');
    } else if (!input.dragLook) {
      // Escape took the pointer: the world keeps running; a click brings the player back.
      input.setContext('menu');
      controls.release();
      hud.setOverlay('resume');
    } else {
      input.setContext('play');
      hud.setOverlay('none');
      hud.showHint('hud.dragToLook', 6);
    }
  });
  controls.onAction = (a) => {
    if (a === 'fullscreen') {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      else void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  settings.onChange((s, key) => {
    renderer.applySettings(s, autoPreset);
    volumes();
    applyScale(s.textScale);
    if (key === 'language' || key === null) setLocale(chooseLocale(s.language));
    if (key === 'bindings' || key === null) input.refreshBindings();
  });
  onLocaleChange(() => {
    relabelPage();
    hud.relabel();
    renderer.redrawSigns();
  });
  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight);
    applyScale(settings.s.textScale);
  });
  document.addEventListener('visibilitychange', () => {
    const hidden = document.visibilityState === 'hidden';
    audio.suspend(hidden);
    if (hidden) void game.save();
  });
  window.addEventListener('pagehide', () => void game.save());
  window.addEventListener('blur', () => {
    if (settings.s.pauseOnBlur) game.running = false;
  });
  window.addEventListener('focus', () => {
    game.running = true;
  });

  let lostNote: HTMLElement | null = null;
  canvas.addEventListener('webglcontextlost', () => {
    lostNote = Hud.notice(ui, t('app.contextLost'));
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.restore(game.sim);
    lostNote?.remove();
    lostNote = null;
    Hud.notice(ui, t('app.contextRestored'), 3);
  });

  void loadSignFonts().then(() => renderer.redrawSigns());
  game.start();

  if (__TEST_HOOKS__) {
    const m = await import('./testhooks/index.ts');
    m.installTestHooks({ webgl2: true, preset: renderer.preset, software: softwareRenderer(renderer), loaded: !!loaded, notices: saves.notices }, game);
  }
}

void boot();
