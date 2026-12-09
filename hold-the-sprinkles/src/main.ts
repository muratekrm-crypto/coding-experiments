// Entry point: settings and language first, then the renderer (with a plain
// message if WebGL 2 is missing), the world, the saved game if there is one,
// and the loop. Nothing here decides anything about the game itself.

import './ui/fonts.css';
import './ui/hud.css';
import './ui/screens.css';
import { BRANCHES, type Branch } from './content/catalog.ts';
import { HOUSE_SEED } from './content/zones.ts';
import { detectLocale, onLocaleChange, setLocale, t, toolNameKey, type Locale } from './i18n/index.ts';
import { atCatalog } from './sim/catalog.ts';
import { generateWorld } from './sim/worldgen.ts';
import { SettingsStore, browserStore } from './platform/settings.ts';
import { Input, type Action } from './platform/input.ts';
import { SaveStore } from './platform/storage.ts';
import { GameRenderer, type PresetId } from './render/renderer.ts';
import { loadSignFonts } from './render/signs.ts';
import { AudioEngine } from './audio/engine.ts';
import { Sfx } from './audio/sfx.ts';
import { CatalogScreen } from './ui/catalog.ts';
import { Hud } from './ui/hud.ts';
import { TimeClockScreen } from './ui/timeclock.ts';
import { applyScale } from './ui/scale.ts';
import { Controls } from './app/controls.ts';
import { Game } from './app/game.ts';
import { SaveManager } from './app/save.ts';
import { Screens } from './app/screens.ts';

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

  // Screens over the world (the world keeps running), and what Interact and Use
  // do away from the tool: open the Supply Locker, pick up and put down.
  const screens = new Screens(input, controls, hud);
  const it = game.interact;
  const catalog = new CatalogScreen(ui, {
    sim: () => game.sim,
    send: (cmd) => controls.queue(cmd),
    glyph: (a) => input.glyph(a),
    paybackOn: () => settings.s.paybackEstimates,
    acceptHeld: () => input.padHeld(0),
    close: () => screens.close(),
    place: (kind) => {
      screens.close();
      it.start(kind);
    },
  });
  const clock = new TimeClockScreen(ui, { sim: () => game.sim, close: () => screens.close() });
  const memory = loaded?.extras.ui;
  if (memory) {
    catalog.seenLocker = memory.seenLocker;
    for (const b of memory.visited) if ((BRANCHES as readonly string[]).includes(b)) catalog.visited.add(b as Branch);
  }
  game.parts.listeners = [
    (ev) => {
      catalog.event(ev);
      // one thing put down per trip: placing ends when it lands
      if (ev.t === 'place') it.cancel();
    },
  ];
  game.parts.screenOpen = () => screens.current !== null;
  game.parts.uiMemory = () => ({ seenLocker: catalog.seenLocker, visited: [...catalog.visited] });
  game.parts.onFrame = (dt) => {
    catalog.frame(dt);
    clock.frame(dt);
  };

  const toggleCatalog = (): void => {
    if (screens.current === catalog) {
      screens.close();
      return;
    }
    if (!atCatalog(game.sim)) {
      hud.showHint('hud.catalogFar', 4);
      return;
    }
    it.cancel();
    screens.open(catalog);
  };

  controls.onPlayPress = (a: Action): boolean => {
    if (it.placing) {
      if (a === 'use') {
        const cmd = it.confirm();
        if (cmd) controls.queue(cmd);
        else sfx.refused();
        return true;
      }
      if (a === 'interact') {
        it.cancel();
        return true;
      }
      // switching tools puts the thing away; the switch itself goes ahead
      if (a.startsWith('tool')) it.cancel();
      return false;
    }
    if (a !== 'interact') return false;
    const target = it.target;
    if (!target) return false; // pouring, or nothing here: Interact is the pour button
    switch (target.t) {
      case 'catalog':
        toggleCatalog();
        return true;
      case 'clock':
        it.cancel();
        screens.open(clock);
        return true;
      case 'pickup':
        controls.queue({ t: 'pickup', kind: target.kind, index: target.index });
        it.start(target.kind);
        return true;
      case 'place':
        it.start(target.kind);
        return true;
    }
    return false;
  };
  controls.onToolRefused = (tool) => hud.showText(t('hud.toolNotOwned', { tool: t(toolNameKey(tool)) }), 4);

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
    // a screen gives the pointer back on purpose: nothing to resume
    if (screens.current) return;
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
    if (screens.action(a)) return;
    switch (a) {
      case 'catalog':
        toggleCatalog();
        break;
      case 'laneLock':
        hud.showHint(controls.laneLocked ? 'hud.laneLock.on' : 'hud.laneLock.off', 3);
        break;
      case 'fullscreen':
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
        else void document.documentElement.requestFullscreen().catch(() => undefined);
        break;
      default:
        break;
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
    catalog.relabel();
    clock.relabel();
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
    m.installTestHooks({ webgl2: true, preset: renderer.preset, software: softwareRenderer(renderer), loaded: !!loaded, notices: saves.notices }, game, {
      open: (name) => {
        it.cancel();
        screens.open(name === 'catalog' ? catalog : clock);
      },
      close: () => screens.close(),
      current: () => (screens.current === catalog ? 'catalog' : screens.current === clock ? 'clock' : null),
    });
  }
}

void boot();
