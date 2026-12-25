// Entry point: the bundled faces asked for at once, settings and language,
// then the renderer (without WebGL 2, a page that says why and what to do, and
// keeps the saves' exports), the title screen (up while the donut is made, once
// the faces are in), the world, and the loop. A shift is opened from the title
// and the shift manager saves it; nothing here decides anything about the game
// itself. A picture lost while playing is waited for, and the game goes on.

import './ui/fonts.css';
import './ui/hud.css';
import './ui/screens.css';
import './ui/title.css';
import { BRANCHES, type Branch } from './content/catalog.ts';
import { PLATE_DONUT } from './content/plates.ts';
import { HOUSE_SEED } from './content/zones.ts';
import { detectLocale, onLocaleChange, setLocale, setPlate, t, toolNameKey, type Locale } from './i18n/index.ts';
import { atCatalog } from './sim/catalog.ts';
import { lastSprinkleAt } from './sim/endgame.ts';
import { hashState } from './sim/digest.ts';
import { surfDist } from './sim/geom.ts';
import { chainParts } from './sim/tickets.ts';
import { generateWorld, type World } from './sim/worldgen.ts';
import { SettingsStore, browserStore, effectiveMusic } from './platform/settings.ts';
import { BestTimes } from './platform/best.ts';
import { drawSeed } from './platform/seed.ts';
import { Input, type Action } from './platform/input.ts';
import { isSoftware, type QualityChoice } from './platform/quality.ts';
import { WebLocks } from './platform/locks.ts';
import { IdbRecords } from './platform/storage.ts';
import { AwayWatch, absenceTicks } from './platform/away.ts';
import { allPhotos } from './render/photoshots.ts';
import type { BoothHours } from './render/photos.ts';
import { GameRenderer, openContext, type PresetId } from './render/renderer.ts';
import { AudioEngine } from './audio/engine.ts';
import { Sfx } from './audio/sfx.ts';
import { Jukebox } from './audio/jukebox.ts';
import { nextChoice } from './content/music.ts';
import { AwayReceipt, wantsReceipt } from './ui/away.ts';
import { EndingScreen } from './ui/ending.ts';
import { CatalogScreen } from './ui/catalog.ts';
import { CreditsScreen } from './ui/credits.ts';
import { Hud, type SavingState } from './ui/hud.ts';
import { MapScreen, WAYPOINT_REACHED, type PoiKind } from './ui/map.ts';
import { SettingsScreen } from './ui/settings.ts';
import { TimeClockScreen } from './ui/timeclock.ts';
import { TicketsScreen } from './ui/tickets.ts';
import { PerksScreen } from './ui/perks.ts';
import { LostFoundScreen } from './ui/lostfound.ts';
import { PlaquesScreen } from './ui/plaques.ts';
import { HandbookScreen } from './ui/handbook.ts';
import { inHandbook, issuedHint } from './ui/handbookdata.ts';
import { TitleScreen } from './ui/title.ts';
import { keepPhoto, photoWanted } from './ui/photos.ts';
import { PhotoScreen } from './ui/photomode.ts';
import { PICTURE_BACK, PICTURE_WAIT, PictureNote, type PictureState } from './ui/picture.ts';
import { fontsIn, loadFonts } from './ui/fonts.ts';
import { applyScale } from './ui/scale.ts';
import { focusFirst, keepFocus, moveFocus, padFocusRing } from './ui/focusnav.ts';
import { AskScreen } from './ui/ask.ts';
import { actionMark } from './ui/dom.ts';
import { AutoQuality } from './app/autoquality.ts';
import { Controls } from './app/controls.ts';
import { PHOTO } from './app/photomode.ts';
import { Game } from './app/game.ts';
import { Screens } from './app/screens.ts';
import { ShiftManager } from './app/shift.ts';
import { noWebglPage } from './app/nowebgl.ts';
import { Slots } from './app/slots.ts';
import { ClosingCopies } from './app/closing.ts';
import { downloadBlob, shiftFileName } from './platform/files.ts';
import { pristineParts, type UiMemory } from './app/save.ts';
import type { TrialClock } from './app/trial.ts';
import type { TrialCard, TrialLine } from './ui/trial.ts';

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

/** The graphics device's name, as far as the browser gives it. */
function deviceName(r: GameRenderer): string {
  const gl = r.gl.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}

/** Two animation frames: whatever was just put on the page has been painted. */
function painted(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

/** Do `job` while nothing much is happening, within a few seconds. */
function whenQuiet(job: () => void): void {
  const idle = (window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(job, { timeout: 4000 });
  else setTimeout(job, 2000);
}

/** Do `parts` one after another, each in a quiet moment of its own. */
function inTurn(parts: readonly (() => void)[], k = 0): void {
  if (k < parts.length)
    whenQuiet(() => {
      parts[k]();
      inTurn(parts, k + 1);
    });
}

async function boot(): Promise<void> {
  // every bundled face, asked for before anything else; no text shows until they are in (D266)
  const fonts = loadFonts();
  const settings = new SettingsStore(browserStore());
  // best times per kind of shift, on this device (platform/best.ts)
  const bestTimes = new BestTimes(browserStore());
  setLocale(chooseLocale(settings.s.language));
  const relabelPage = (): void => {
    document.documentElement.lang = t('app.title') === 'Sade Olsun' ? 'tr' : 'en';
    document.title = t('app.title');
    canvas.setAttribute('aria-label', t('app.title'));
  };
  relabelPage();
  applyScale(settings.s.textScale);

  // The canvas's WebGL 2 context, and the renderer made with it. A browser that will not start WebGL 2, or a
  // renderer that cannot be made with it, gets the page that says why and what to do and keeps the saves' exports
  // (app/nowebgl.ts); nothing of the game is made, and nothing is left half made behind it (job M7-1).
  const antialias = params.get('aa') !== '0';
  const context = openContext(canvas, antialias);
  let made: GameRenderer | null = null;
  if (context) {
    try {
      made = new GameRenderer(canvas, { antialias, context });
    } catch (e) {
      // why, for whoever looks into it; the page tells the player in plain words
      console.error('Hold the Sprinkles: the renderer could not be made.', e);
    }
  }
  if (!made) {
    await fontsIn(fonts);
    await noWebglPage({
      ui,
      language: (l) => {
        if (l === 'en' || l === 'tr') settings.set('language', l);
        setLocale(chooseLocale(settings.s.language));
      },
      relabelPage,
    });
    return;
  }
  const renderer = made;
  const forced = params.get('preset');
  // (with costs of its own, `&bench=...`, a page of the tests is a device of its own too)
  const device = __TEST_HOOKS__ && params.get('bench') ? 'the device of the tests' : deviceName(renderer);
  // What Automatic stands for (app/autoquality.ts): timed in two seconds behind the title the first time, and the
  // resolution lowered and raised at work. A page of the test and dev builds measures nothing unless it asks
  // (`&bench`): there Automatic is the preset the address names, or the test preset in software rendering.
  const fixed: PresetId | undefined = !__TEST_HOOKS__ || params.has('bench') ? undefined : forced === 'low' || forced === 'medium' || forced === 'high' || forced === 'test' ? forced : isSoftware(device) ? 'test' : 'high';
  /** What the benchmark chose while the title was not up: said once the player is at work. */
  let qualityNews: QualityChoice | null = null;
  /** What it chose with the title up: said there, under the menu, while this visit lasts and Automatic is on. */
  let qualityOnTitle: QualityChoice | null = null;
  const quality = new AutoQuality({
    store: browserStore(),
    settings: () => settings.s,
    device,
    fixed,
    lost: () => renderer.isLost,
    timePicture: (n) => renderer.timePicture(n),
    apply: (auto, scale) => renderer.applySettings(settings.s, auto, scale),
    fullRate: (on) => {
      game.fullRate = on;
    },
    chosen: (preset, place) => {
      if (place === 'title') qualityOnTitle = preset;
      // the settings say so themselves while they are up
      else if (screens.current !== settingsScreen) qualityNews = preset;
    },
  });
  renderer.applySettings(settings.s, quality.preset);
  renderer.resize(window.innerWidth, window.innerHeight);

  // The title goes up first and stays while the donut is made (about a second).
  // `?fresh` (test builds only) skips it and starts a new shift in slot 1 at once.
  const skipTitle = __TEST_HOOKS__ && params.has('fresh');
  // A new shift opens with its cold open, except on a page the browser tests stage (`?test`), whose
  // shifts start at work unless it asks for the cold open with `&coldopen` (with `?fresh`, the clock-in
  // card's click then plays it, as New Shift does).
  const coldWanted = !__TEST_HOOKS__ || !params.has('test') || params.has('coldopen');
  // the first text on the page (the title, or the heads-up display) waits for the faces
  await fontsIn(fonts);
  let shift: ShiftManager | null = null;
  // set once the screens exist; the title's buttons wait (disabled) until then
  let openFromTitle: ((which: 'settings' | 'credits') => void) | null = null;
  // the trial shift (app/trial.ts): its own build, or `?trial=1` in the dev and test builds; no other holds its code
  const trialCode = __TRIAL__ || (__TEST_HOOKS__ && params.get('trial') === '1') ? await Promise.all([import('./app/trial.ts'), import('./ui/trial.ts')]) : null;
  let trial: { clock: TrialClock; card: TrialCard; line: TrialLine; scene: () => boolean } | null = null;
  /** The trial shift is over: the world stands still, its card is up (or is coming), and nothing brings play back. */
  const shiftOver = (): boolean => (__TRIAL__ || __TEST_HOOKS__) && trial !== null && trial.clock.over;
  const title = new TitleScreen(ui, {
    continue: () => shift?.continue(),
    newShift: () => shift?.newShift(),
    settings: () => openFromTitle?.('settings'),
    credits: () => openFromTitle?.('credits'),
    language: (l) => {
      if (l === 'en' || l === 'tr') settings.set('language', l);
    },
    card: (slot, action) => shift?.card(slot, action),
    // the picture has not come back: on the title no shift is open, so there is nothing to save first
    reload: () => location.reload(),
  });
  const trialLine = trialCode ? new trialCode[1].TrialLine(title.root) : null;
  if (!skipTitle) {
    title.render({ cards: [], continueSlot: null, storage: 'ok', preparing: true });
    title.show();
    await painted();
  }

  const newSeed = __TEST_HOOKS__ && params.has('seed') ? Number(params.get('seed')) >>> 0 : HOUSE_SEED;
  const worlds = new Map<number, World>();
  const worldFor = (seed: number): World => {
    let w = worlds.get(seed);
    if (!w) {
      // one donut is kept at a time: a world is tens of megabytes of masks
      worlds.clear();
      w = generateWorld(seed);
      worlds.set(seed, w);
      inTurn(chainParts(w));
    }
    return w;
  };
  const sim = Game.newSim(worldFor(newSeed));
  const slots = new Slots(await IdbRecords.open(), WebLocks.create(), new ClosingCopies(browserStore()));
  // the parts a new shift's first save is made of, prepared a slice at a time while the title is up
  void pristineParts(sim.world).then(
    (p) => (slots.pristine = p),
    () => undefined,
  );

  // The sound: its context starts on the first gesture of any kind (a click or a key anywhere, a gamepad
  // button) and resumes on any later one while it is not running (the browser may have stopped it).
  const audio = new AudioEngine();
  const gesture = (): void => audio.start();
  window.addEventListener('pointerdown', gesture, true);
  window.addEventListener('keydown', gesture, true);
  const input = new Input(canvas, {
    deadZone: () => settings.s.deadZone,
    stickCurve: () => settings.s.stickCurve,
    bindings: () => settings.s.bindings,
    padPress: () => audio.start(),
  });
  // a focus the gamepad moves shows its ring (ui/focusnav.ts)
  padFocusRing((fn) => input.onDevice((d) => fn(d === 'pad')));
  const controls = new Controls(input, () => settings.s);
  const hud = new Hud(ui);
  /** An action's key or button, marked as the cap of the device used last (ui/dom.ts). */
  const mark = (a: Action): string => actionMark(input, a);
  const padInUse = (): boolean => input.device === 'pad';
  hud.keys = { mark, pad: padInUse };
  ui.appendChild(title.root); // the title sits above the HUD
  const sfx = new Sfx(audio);
  // the band at the jukebox: a new performance each visit (its seed drawn here, at the edge)
  const jukebox = new Jukebox(audio, Math.floor(Math.random() * 2 ** 32));
  jukebox.setChoice(effectiveMusic(settings.s));
  const game = new Game(sim, { renderer, input, controls, hud, audio, sfx, settings, music: jukebox });
  game.setSim(sim, Game.SPAWN_YAW, Game.SPAWN_PITCH);

  /** Where the player is: on the title, or at work. */
  let mode: 'title' | 'play' = 'title';
  /**
   * On a break: the break card (the pause menu) is up, or a screen opened from
   * it. The world stands still; the catalog and the map do not stop it, and
   * neither does a click-to-resume prompt (D123).
   */
  let onBreak = false;
  /** Leaving the shift: saving and handing the slot back, nothing more happens. */
  let halted = false;
  /** The window does not have the focus (stops the world only with Pause on focus loss). */
  let blurred = !document.hasFocus();
  /**
   * Test builds, `?fresh&coldopen`: the clock-in card is up and its click will play the cold open. Until
   * then, and while the cold open plays (game.coldOpen), the world waits: no tick runs before control.
   */
  let coldDue = false;
  const coldHeld = (): boolean => coldDue || game.coldOpen.active;
  const syncRunning = (): void => {
    game.running = mode === 'play' && !onBreak && !halted && !shiftOver() && !coldHeld() && game.photo === null && !(settings.s.pauseOnBlur && blurred);
  };
  game.running = false;
  game.quiet = true;
  input.setContext('menu');
  hud.setOverlay('none');
  hud.root.classList.add('title-open');

  const volumes = (): void => {
    const s = settings.s;
    audio.setVolumes({ master: s.volMaster / 100, music: s.volMusic / 100, sfx: s.volSfx / 100, ambience: s.volAmbience / 100, ui: s.volUi / 100 });
    audio.setPodcast(s.podcast);
  };
  volumes();

  // Screens over the world (the world keeps running), and what Interact and Use
  // do away from the tool: open the Supply Locker, pick up and put down.
  const screens = new Screens(input, controls, hud);
  const it = game.interact;
  const catalog = new CatalogScreen(ui, {
    sim: () => game.sim,
    send: (cmd) => controls.queue(cmd),
    glyph: (a) => input.glyph(a),
    pad: padInUse,
    paybackOn: () => settings.s.paybackEstimates,
    acceptHeld: () => input.padHeld(0),
    close: () => screens.close(),
    place: (kind) => {
      screens.close();
      it.start(kind);
    },
  });
  // the receipt of the shift: printed a few seconds after the bell, and again from the Time Clock (ui/ending.ts)
  const endingScreen = new EndingScreen(ui, {
    sim: () => game.sim,
    close: () => screens.close(),
    reducedMotion: () => settings.s.reducedMotion,
    best: (m) => bestTimes.get(m),
    seconds: () => void shift?.secondsAfterShift(),
  });
  const clock = new TimeClockScreen(ui, {
    sim: () => game.sim,
    close: () => screens.close(),
    exportLog: () => shift?.exportLog(),
    receipt: () => screens.open(endingScreen),
    pad: padInUse,
    glyph: (a) => input.glyph(a),
  });
  const tickets = new TicketsScreen(ui, {
    sim: () => game.sim,
    send: (cmd) => controls.queue(cmd),
    close: () => screens.close(),
    device: () => input.device,
    glyph: (a) => input.glyph(a),
  });
  const perks = new PerksScreen(ui, {
    sim: () => game.sim,
    send: (cmd) => controls.queue(cmd),
    close: () => screens.close(),
    device: () => input.device,
    glyph: (a) => input.glyph(a),
  });
  const lostFound = new LostFoundScreen(ui, {
    sim: () => game.sim,
    close: () => screens.close(),
    device: () => input.device,
    glyph: (a) => input.glyph(a),
  });
  const plaques = new PlaquesScreen(ui, {
    sim: () => game.sim,
    close: () => screens.close(),
    device: () => input.device,
    glyph: (a) => input.glyph(a),
  });
  const handbook = new HandbookScreen(ui, {
    sim: () => game.sim,
    close: () => screens.close(),
    device: () => input.device,
    glyph: (a) => input.glyph(a),
    mark,
    bindings: () => input.getBindings(),
    codeLabel: (code) => input.codeLabel(code),
    autoPour: () => settings.s.autoPour,
  });
  const map = new MapScreen(ui, {
    sim: () => game.sim,
    send: (cmd) => controls.queue(cmd),
    close: () => screens.close(),
    device: () => input.device,
    glyph: (a) => input.glyph(a),
    codeLabel: (code) => input.codeLabel(code),
    interactKey: (code) => input.getBindings().interact.includes(code) && !input.passThrough?.(code),
    value: (a) => input.menuValue(a),
    yaw: () => controls.yaw,
    waypoint: () => game.waypoint,
    setWaypoint: (w) => {
      game.waypoint = w;
    },
    colourBlind: () => settings.s.colourBlind,
  });
  /** Full screen from its key, the settings row and the cold open alike; the row reads the browser's own state. */
  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  const settingsScreen = new SettingsScreen(ui, settings, {
    close: () => screens.close(),
    fullscreen: () => document.fullscreenElement !== null,
    toggleFullscreen,
    captureNext: (fn, kind) => input.captureNext(fn, kind),
    cancelCapture: () => input.cancelCapture(),
    capturing: () => input.capturing,
    codeLabel: (code) => input.codeLabel(code),
    pad: () => input.device === 'pad',
    quality: () => quality.view(),
    measure: () => {
      settings.set('preset', 'auto');
      quality.ask();
    },
  });
  // the keyboard's layout changed (another layout chosen, the window back in focus): the key names follow
  input.onLayout = () => {
    settingsScreen.refresh();
    if (screens.current === handbook) handbook.relabel();
    photo.relabel();
  };
  const creditsScreen = new CreditsScreen(ui, { close: () => screens.close() });
  const awayReceipt = new AwayReceipt(ui, { close: () => screens.close() });
  // Photo mode (job S-3): the world stands still and the display steps aside, as under the title, while its camera flies.
  /** The last picture's file name and how many have had it: the shift stands still, so several can be taken in one minute. */
  let photoNamed = { name: '', n: 0 };
  const photo = new PhotoScreen(ui, {
    opened: () => {
      game.openPhoto();
      hud.root.classList.add('title-open');
      syncRunning();
    },
    closed: () => {
      game.closePhoto();
      hud.root.classList.remove('title-open');
      syncRunning();
    },
    close: () => screens.close(),
    canvas,
    left: () => game.sim.s.remaining,
    ticks: () => game.sim.s.tick,
    somebody: () => game.photo?.somebody ?? false,
    player: () => game.photo?.player ?? false,
    setPlayer: (on) => {
      if (game.photo) game.photo.player = on;
    },
    notch: (dir) => game.photo?.zoom(dir < 0 ? 1 / PHOTO.notch : PHOTO.notch),
    held: (a) => input.menuValue(a) > 0,
    mark,
    pad: padInUse,
    pointerHeld: () => input.lockHeld,
    click: () => audio.play('shutter', { bus: 'ui' }),
    save: (blob) => {
      const name = shiftFileName(shift?.slot ?? 1, game.sim.s.tick, 'photo', 'png');
      photoNamed = { name, n: name === photoNamed.name ? photoNamed.n + 1 : 1 };
      const file = photoNamed.n === 1 ? name : name.replace(/\.png$/, `-${photoNamed.n}.png`);
      downloadBlob(file, blob);
      return file;
    },
    calm: () => settings.s.reduceFlashing || settings.s.reducedMotion,
  });
  // without the pointer (the window lost the focus, say), a click on the view takes it again: the bar's keys work meanwhile
  canvas.addEventListener('mousedown', () => {
    if (screens.current === photo && !input.lockHeld && !input.dragLook) input.requestLock();
  });
  if (trialCode) {
    const [rules, page] = trialCode;
    const card = new page.TrialCard(ui, {
      sim: () => game.sim,
      export: () => shift?.exportCurrent() ?? Promise.resolve(''),
      leave: () => void shift?.leave(),
    });
    trial = { clock: new rules.TrialClock(), card, line: trialLine!, scene: () => rules.sceneOn(game) };
  }
  /**
   * The trial shift is over: the world stands still from here on, the display steps aside as under the title, the shift
   * is saved, and then its card comes up. `asItIs`: it came in over already, and nothing of it is written.
   */
  const endTrial = async (asItIs: boolean): Promise<void> => {
    if (!trial) return;
    onBreak = false;
    syncRunning();
    it.cancel();
    controls.release();
    input.setContext('menu');
    input.releaseLock();
    hud.setOverlay('none');
    hud.root.classList.add('title-open');
    trial.card.forget();
    await shift!.finishTrial(asItIs);
    if (shiftOver()) showTrialCard();
  };
  // (over the title: that is where its one way out goes)
  const showTrialCard = (): void => {
    if (trial) screens.open(trial.card, 'title');
  };
  /** When the shift was left (the page hidden), to credit the crew's time on return. */
  const awayWatch = new AwayWatch();
  // Settings and Credits open over the title or the break card and go back there; the
  // Employee Handbook opens over the break card too.
  const openOver = (screen: SettingsScreen | CreditsScreen | HandbookScreen, base: 'title' | 'pause'): void => {
    if (base === 'title') title.root.inert = true;
    screens.open(screen, base);
  };
  openFromTitle = (which) => {
    if (mode === 'title' && !title.dialog.open) openOver(which === 'settings' ? settingsScreen : creditsScreen, 'title');
  };
  // A question over the break card, which it goes back to: a shift that cannot be saved is not left without it (app/shift.ts).
  // Asked from the shift's receipt (a Second Helping), it is a break first.
  const asking = new AskScreen(ui, hud.overlay, {
    open: (q) => {
      if (!onBreak && !shiftOver()) {
        screens.close(true);
        takeBreak();
      }
      screens.open(q, 'pause');
    },
    close: (q) => {
      if (shiftOver()) showTrialCard();
      else if (screens.current === q) screens.close();
    },
  });
  // While the shift is not being saved, closing or reloading the page would lose it: the browser asks first, in its own
  // words. Listened to only then: a page that always listens cannot be kept for the browser's Back button.
  const holdPage = (e: BeforeUnloadEvent): void => {
    if (mode === 'play' && shift?.unsaved) e.preventDefault();
  };
  const showSaving = (state: SavingState): void => {
    hud.setSaving(state);
    trial?.card.setSaving(state);
    if (state === 'ok') window.removeEventListener('beforeunload', holdPage);
    else window.addEventListener('beforeunload', holdPage);
  };
  screens.onClose = (base) => {
    // back to the break card: still a break
    if (base === 'pause') {
      onBreak = true;
      syncRunning();
    }
    if (base !== 'title') return;
    title.root.inert = false;
    if (mode === 'title') title.show();
  };

  game.parts.listeners = [
    (ev, s) => {
      catalog.event(ev);
      map.event(ev);
      tickets.event(ev);
      perks.event(ev);
      shift?.log.event(ev, s);
      trial?.clock.event(ev);
      // a sprinkle plucked, or a brush stroke: how to look and pluck is known, so its hint goes, for good; the one on
      // dragging (the pointer was refused) keeps its time on the line, and does not come back from under another
      if (lookHint && (ev.t === 'pluck' || ev.t === 'stroke')) {
        lookHint = false;
        hud.dropHint('hud.pointerHint');
        hud.spendHint('hud.dragToLook');
      }
      // one thing put down per trip: placing ends when it lands
      if (ev.t === 'place') it.cancel();
      // the call home: a waypoint on the last one for those who would rather walk (unless they are there
      // already); once it is plucked, none
      if (ev.t === 'lastOne') {
        const at = lastSprinkleAt(s.world);
        if (surfDist(s.s.p.u, s.s.p.v, at.u, at.v) > WAYPOINT_REACHED) game.waypoint = at;
      }
      if (ev.t === 'cleared') game.waypoint = null;
      // the bell: the shift clock stops, and this kind of shift may have a new best time
      if (ev.t === 'ending') bestTimes.record(s.s.mode, s.s.endTick);
      // back from time away: the receipt, when the crew did something worth one; an absence
      // while it is still up is added to it rather than printed over it (D125)
      if (ev.t === 'away' && mode === 'play') {
        if (screens.current === awayReceipt) awayReceipt.add(ev);
        else if (wantsReceipt(ev)) {
          it.cancel();
          awayReceipt.fill(ev, s.d.awayMinutes);
          screens.open(awayReceipt);
        }
      }
    },
  ];
  game.parts.screenOpen = () => screens.current !== null;
  game.parts.titleCards = () => title.cardsAt();
  game.parts.uiMemory = () => {
    const w = game.waypoint;
    const m: UiMemory = { seenLocker: catalog.seenLocker, visited: [...catalog.visited], read: [...handbook.read] };
    if (w) m.waypoint = [w.u, w.v];
    return m;
  };
  game.parts.lockerSeen = () => catalog.seenLocker;

  // The picture lost (the WebGL context: a driver reset, the graphics switched, a browser short of contexts): the
  // renderer draws nothing until it is back, and everything else goes on as it was: the world runs if it was
  // running, the heads-up display and the menus work, and the saves are written when they always are. The player is
  // told so where they are looking (the card where the world was, the break card, the title). A picture not back
  // after PICTURE_WAIT seconds is said to be gone: at work the break card comes up, once, with Save and reload on
  // it, and the title offers Reload. When it comes back the renderer makes again what it needs, and the picture is
  // the world's as it is then (job M7-1).
  let picture: PictureState = 'ok';
  let goneTimer = 0;
  /**
   * Until when "The picture is back." stays up (performance.now(), ms). Infinity until the first frame that shows it again:
   * everything is made anew in that frame, and on a slow machine it can take longer than the words stand (D551).
   */
  let backUntil = 0;
  /** The break card has come up once for the picture that has not come back. */
  let goneBreak = false;
  /** Save and reload was pressed and the shift could not be saved: the page was not reloaded. */
  let notSaved = false;
  const pictureNote = new PictureNote(ui, title.root);
  const showPicture = (): void => {
    // the canvas stands aside while it has nothing to show: the browser would paint its own placeholder there (in
    // Chrome a white field with a small sad face) whenever the window or the page around it changes
    canvas.classList.toggle('lost', picture !== 'ok');
    const unsaved = picture === 'gone' && notSaved;
    hud.setPicture(picture, unsaved);
    title.setPicture(picture);
    // the card shows where nothing is over the world: at work, with no card, no screen and no cold open
    const open = mode === 'play' && !screens.current && hud.overlayShown === 'none' && !coldHeld();
    const back = picture === 'ok' && performance.now() < backUntil;
    pictureNote.show(!open ? null : picture === 'lost' ? 'picture.lost' : unsaved ? 'picture.notSaved' : picture === 'gone' ? 'picture.gone' : back ? 'picture.back' : null);
  };
  const pictureLost = (): void => {
    if (picture !== 'ok') return;
    // (there is nothing to take a picture of)
    if (screens.current === photo) screens.close();
    picture = 'lost';
    backUntil = 0;
    goneBreak = false;
    notSaved = false;
    clearTimeout(goneTimer);
    goneTimer = window.setTimeout(() => {
      if (picture !== 'lost') return;
      picture = 'gone';
      showPicture();
    }, PICTURE_WAIT * 1000);
    showPicture();
  };
  const pictureBack = (): void => {
    if (!renderer.restore(game.sim)) return;
    void renderer.compileAhead();
    clearTimeout(goneTimer);
    picture = 'ok';
    backUntil = Infinity;
    showPicture();
  };
  canvas.addEventListener('webglcontextlost', pictureLost);
  canvas.addEventListener('webglcontextrestored', pictureBack);
  // lost while the world was being made, before these listeners were there: told all the same, and taken back at
  // once should it have come back in the meantime
  if (renderer.isLost) {
    pictureLost();
    if (!renderer.gl.getContext().isContextLost()) pictureBack();
  }
  /**
   * Save and reload (the break card, the picture not back): the page is reloaded only once the shift is saved;
   * otherwise the card says so, and that the shift can still be exported from it.
   */
  const saveAndReload = async (): Promise<void> => {
    if (await game.save()) {
      location.reload();
      return;
    }
    notSaved = true;
    showPicture();
  };

  game.parts.onFrameStart = (now) => quality.begin(now);
  game.parts.onFrame = (dt) => {
    // with the gamepad, a focus whose control went away is put back where it was: on the open screen, the break
    // card, or the title (ui/focusnav.ts keepFocus; job M6-24)
    screens.frame();
    // the sound may start a moment after the press that asked for it: the title's note follows
    if (mode === 'title') soundNote();
    if (padInUse() && !screens.current) {
      if (mode === 'title' && title.open && !title.dialog.open) keepFocus(title.main);
      else if (mode === 'play' && hud.overlayShown === 'resume') keepFocus(hud.overlay);
    }
    // (first: what was drawn is on the canvas until this frame's work is over)
    photo.frame(dt);
    hud.setPauseOff('photo', !photoAllowed());
    catalog.frame(dt);
    clock.frame(dt);
    map.frame(dt);
    tickets.frame(dt);
    perks.frame(dt);
    lostFound.frame(dt);
    plaques.frame(dt);
    handbook.frame(dt);
    settingsScreen.frame();
    endingScreen.frame(dt);
    // the trial shift: over a few seconds after zone 4's certificate; a screen the player has open goes first
    if (trial && game.running && !screens.current && trial.clock.update(dt, game.sim, trial.scene)) void endTrial(false);
    if (mode === 'play' && !coldHeld() && !shiftOver()) {
      // the receipt, a few seconds after the bell (app/ending.ts); a screen the player has open goes first
      if (game.ending.receiptDue && !screens.current && game.ending.takeReceipt()) {
        it.cancel();
        screens.open(endingScreen);
      }
      shift?.log.frame(game.sim);
      // A page issued in the Employee Handbook: a dot on the break card's Handbook button until
      // it has been opened, and a notice naming it. The notice waits behind any hint about what
      // just happened, and names every page issued while it waited that is still unread. The
      // pad has no button free for the handbook, so its notice points to the break card.
      if (handbook.newlyIssued(game.sim) > 0) {
        hud.queueNotice('handbook', 6, () => {
          const pages = handbook.takeNews();
          if (pages.length === 0) return null;
          // the pages taken now; their titles (and the key's name) in the language and on the device of the moment
          return () => {
            const pad = padInUse();
            const h = issuedHint(pages, pad);
            return { key: h.key, params: { title: h.title, n: h.n, key: mark(pad ? 'pause' : 'handbook') } };
          };
        });
      }
      hud.setPauseNew('handbook', handbook.unreadCount(game.sim) > 0);
      // a waypoint walked to has done its job
      const w = game.waypoint;
      const p = game.sim.s.p;
      if (w && !screens.current && p.travelT === 0 && surfDist(p.u, p.v, w.u, w.v) <= WAYPOINT_REACHED) {
        game.waypoint = null;
        hud.showHint('hud.waypointReached', 3, 'passing');
      }
      // the picture not back: at work (a screen closed first), the break card comes up once, with Save and reload
      if (picture === 'gone' && !goneBreak && !screens.current) {
        goneBreak = true;
        if (hud.overlayShown === 'none' || hud.overlayShown === 'prompt') takeBreak();
      }
    }
    if (backUntil === Infinity) backUntil = performance.now() + PICTURE_BACK * 1000;
    showPicture();
    // last, when all the frame's own work is behind it
    quality.end(mode === 'title' ? 'title' : onBreak || shiftOver() || game.photo ? 'break' : 'work', mode === 'play' && (game.staged || coldDue || game.photo !== null), performance.now() - game.frameBegan);
    title.setQuality(quality.view().measuring ? 'measuring' : settings.s.preset === 'auto' ? qualityOnTitle : null);
    // measured on a break: said once the player is back at work
    if (qualityNews && mode === 'play' && !onBreak && !screens.current && !coldHeld()) {
      const preset = qualityNews;
      qualityNews = null;
      hud.showText(() => t('quality.chosen', { preset: t(`set.preset.${preset}`) }), 6, 'lasting', 'quality.chosen');
    }
  };
  game.parts.saveShift = () => (shift && mode === 'play' ? shift.save() : Promise.resolve(false));

  /** The first shift of this visit has been clocked into (the pointer hint shows once). */
  let started = false;
  /** A hint on how to look has been shown (hud.pointerHint, hud.dragToLook), and nothing plucked since. */
  let lookHint = false;
  /** What to say once control begins: storage is off, a backup was loaded, how to look and pluck (the first shift of the visit). */
  let hintsDue: { storage: boolean; backup: boolean; pointer: boolean } | null = null;
  /**
   * How to look and pluck: with the mouse, or with the gamepad's right stick and use trigger. The words are made
   * when they show and again if the language or the device changes while they are up (job M6-24).
   */
  const padLook = (): string => t('hud.pointerHint.pad', { use: mark('use') });
  const showLookHint = (): void => {
    lookHint = true;
    hud.showText(() => (padInUse() ? padLook() : t('hud.pointerHint')), 6, 'lasting', 'hud.pointerHint');
  };
  /** The pointer was refused: drag to look, says the hint (with the gamepad in hand, its sticks and trigger). */
  const showDragHint = (): void => {
    lookHint = true;
    hud.showText(() => (padInUse() ? padLook() : t('hud.dragToLook')), 6, 'lasting', 'hud.dragToLook');
  };
  /** The gamepad is in use, and there is no sound yet: the browser starts it at a key press or a click, not at a press of the pad. */
  const soundWaits = (): boolean => padInUse() && !audio.running;
  const sayHints = (): void => {
    const h = hintsDue;
    hintsDue = null;
    if (!h) return;
    if (h.storage) hud.showHint('hud.storageOff', 8);
    else if (h.backup) hud.showHint('hud.loadedBackup', 8);
    // unless the pointer was refused already (the drag hint says how to look then, and the pointer's would not hold);
    // with the gamepad, its sticks and trigger
    else if (h.pointer && (padInUse() || !input.dragLook)) showLookHint();
    // a shift opened with the gamepad alone is silent, as the browser starts no sound for its presses (D318): the title
    // said so, and it is gone
    if (soundWaits()) hud.queueText('title.soundPad', 8, () => t('title.soundPad'), soundWaits);
  };
  /**
   * Control begins (a shift opened, or its cold open over): at work at once when the pointer is held or not
   * needed; while it is still being asked for, nothing (it comes back through input.onLock); otherwise the
   * click-to-resume prompt. A cold open skipped with the pause key leaves the prompt, as the pause key does
   * when it ends a break: the world runs, and a second press finds no menu to close.
   */
  const takeControl = (byPause: boolean): void => {
    if (game.coldOpen.active) {
      // the cold open ends on the player's own eyes at the spawn: whatever the mouse did meanwhile is let go
      game.coldOpen.stop();
      controls.setView(Game.SPAWN_YAW, Game.SPAWN_PITCH);
      controls.release();
    }
    coldDue = false;
    syncRunning();
    // the gamepad needs no pointer: at work at once (job M6-24)
    const pad = padInUse();
    if (byPause && !input.locked && !pad) {
      input.setContext('menu');
      hud.setOverlay('prompt');
    } else if (input.locked || input.dragLook || pad) {
      input.setContext('play');
      hud.setOverlay('none');
      if (input.dragLook && !pad) showDragHint();
    } else if (!input.lockPending) hud.setOverlay('prompt');
    sayHints();
  };
  /**
   * A new shift's cold open (app/coldopen.ts): the world waits, the view is the cold open's, and any key,
   * click or button skips it. Input stays in the menu context meanwhile, so what is held when control
   * begins does nothing until it is let go: the press that skips does not also pluck.
   */
  const playColdOpen = (): void => {
    coldDue = false;
    const st = settings.s;
    game.coldOpen.start(st.reducedMotion, st.reduceFlashing);
    input.setContext('menu');
    controls.release();
    hud.setOverlay('none');
    syncRunning();
  };
  /** Skip the cold open now (nothing when none is playing). */
  const skipCold = (byPause: boolean): void => {
    if (game.coldOpen.active) takeControl(byPause);
  };
  game.parts.coldDone = () => skipCold(false);
  /** Test builds: the state a shift began with, as it came out of its save. */
  let begun: { tick: number; hash: string; fromBackup: boolean } | null = null;
  /** Called inside the click that starts or resumes work: take the pointer, start the sound. */
  const takePointer = (): void => {
    audio.start();
    // a press of the gamepad is no user activation: a request for the pointer would only be refused, and the
    // refusal would set drag-to-look for the mouse that has not been touched. The pad needs no pointer; the
    // mouse, once used, asks for it (input.onDevice below)
    if (!padInUse()) input.requestLock();
  };

  shift = new ShiftManager({
    slots,
    title,
    worldFor,
    newSeed: () => newSeed,
    // test builds: `?seed2=` fixes the Second Helping's donut
    drawSeed: () => (__TEST_HOOKS__ && params.has('seed2') ? Number(params.get('seed2')) >>> 0 : drawSeed(HOUSE_SEED)),
    newSim: (w, plate) => Game.newSim(w, plate),
    secondsSim: (prev, w, m, plate) => {
      // the finished shift's time is kept before its slot may be given to the new one
      if (prev.endTick >= 0) bestTimes.record(prev.mode, prev.endTick);
      return Game.secondsSim(prev, w, m, plate);
    },
    gesture: takePointer,
    releasePointer: () => input.releaseLock(),
    began: ({ sim: next, extras, fromBackup, savedAt, isNew }) => {
      if (__TEST_HOOKS__) begun = { tick: next.s.tick, hash: hashState(next.s), fromBackup };
      // a finished shift opened again: its time counts (it may have been finished in an earlier version)
      if (next.s.endTick >= 0) bestTimes.record(next.s.mode, next.s.endTick);
      showSaving(slots.available ? 'ok' : 'off');
      game.setSim(next, extras ? extras.yaw : Game.SPAWN_YAW, extras ? extras.pitch : Game.SPAWN_PITCH);
      // the time since the save it came from was time away: the crew worked on
      awayWatch.cancel();
      // a shift past the trial's zones opens on its card, as it is: no time away either
      const over = trial?.clock.begin(next) ?? false;
      const gone = savedAt !== null && !over ? absenceTicks(savedAt, Date.now()) : 0;
      if (gone > 0) controls.queue({ t: 'away', ticks: gone });
      it.cancel();
      catalog.seenLocker = false;
      catalog.visited.clear();
      game.waypoint = null;
      const memory = extras?.ui;
      if (memory) {
        catalog.seenLocker = memory.seenLocker;
        for (const b of memory.visited) if ((BRANCHES as readonly string[]).includes(b)) catalog.visited.add(b as Branch);
        if (memory.waypoint) game.waypoint = { u: memory.waypoint[0], v: memory.waypoint[1] };
      }
      handbook.begin(memory?.read ?? []);
      // the last shift's hints and notices, waiting or showing, are not this one's; nor is its map news (mapfx.ts:
      // an outline or wipe still waiting for the map to open; merge of job M6-21)
      hud.newShift();
      map.fx.clear();
      if (screens.current) screens.close();
      title.hide();
      hud.root.classList.remove('title-open');
      mode = 'play';
      renderer.begin();
      onBreak = false;
      halted = false;
      game.quiet = false;
      // the first shift of the visit: how to look and pluck (refused later, the pointer's hint is dropped)
      hintsDue = { storage: !slots.available, backup: fromBackup, pointer: !started && !skipTitle };
      const testCard = skipTitle && !started;
      if (!skipTitle) started = true;
      game.coldOpen.stop();
      coldDue = false;
      if (over) {
        hintsDue = null;
        void endTrial(true);
      } else if (testCard) {
        // test builds: the clock-in card, as before there was a title (with `&coldopen` its click plays the cold open)
        hud.setOverlay('start');
        coldDue = isNew && coldWanted;
        syncRunning();
        if (!coldDue) sayHints();
      } else if (isNew && coldWanted) {
        // a new shift (a first one or a Second Helping) opens with its cold open; Continue never plays it
        playColdOpen();
      } else takeControl(false);
    },
    halt: () => {
      halted = true;
      syncRunning();
    },
    stays: () => {
      halted = false;
      syncRunning();
    },
    ask: (lines, buttons) => asking.ask(lines, buttons),
    ended: () => {
      showSaving('ok');
      game.coldOpen.stop();
      coldDue = false;
      hintsDue = null;
      trial?.clock.reset();
      mode = 'title';
      onBreak = false;
      halted = false;
      awayWatch.cancel();
      syncRunning();
      game.quiet = true;
      it.cancel();
      controls.release();
      if (screens.current) screens.close();
      input.releaseLock();
      input.setContext('menu');
      hud.setOverlay('none');
      hud.root.classList.add('title-open');
      // (no shift is on screen: the title's words are the donut's)
      setPlate(PLATE_DONUT);
      title.show();
    },
    picture: (sim) => {
      if (mode === 'title') game.setSim(sim, Game.SPAWN_YAW, Game.SPAWN_PITCH, true);
    },
    painted,
    extras: () => game.extras(),
    sim: () => game.sim,
    trouble: (kind) => {
      showSaving(kind ?? 'ok');
      // (what was said of it before, on the line or waiting to come back, no longer holds)
      hud.dropHint('hud.storageFull');
      hud.dropHint('hud.saveFailed');
      if (kind === null) hud.showHint('hud.saveBack', 6, 'passing');
      else if (kind === 'full') hud.showText(() => t('hud.storageFull', { key: mark('pause') }), 10, 'lasting', 'hud.storageFull');
      else hud.showText(() => t('hud.saveFailed', { key: mark('pause') }), 10, 'lasting', 'hud.saveFailed');
    },
  });

  // The map: M (or the pad's View button) opens and closes it; at an inlet with the tube pass, Interact opens it to ride.
  const toggleMap = (): void => {
    if (screens.current === map) {
      screens.close();
      return;
    }
    it.cancel();
    screens.open(map);
  };

  const toggleTickets = (): void => {
    if (screens.current === tickets) {
      screens.close();
      return;
    }
    it.cancel();
    screens.open(tickets);
  };

  // The Employee Handbook: its key opens and closes it, at work or on the break card, where
  // it opens over the card and closing it goes back there. The break card also has a button.
  const toggleHandbook = (): void => {
    if (screens.current === handbook) {
      screens.close();
      return;
    }
    it.cancel();
    if (onBreak && !screens.current) openOver(handbook, 'pause');
    else screens.open(handbook);
  };

  // Photo mode: its key opens and closes it at work and on the break card, whose button opens it too (and is the pad's
  // way in). Only where a break could be taken, and with nothing staged or under way that a still would cut short.
  const photoAllowed = (): boolean => mode === 'play' && !halted && !shiftOver() && !coldHeld() && picture === 'ok' && game.photoAllowed;
  const togglePhoto = (): void => {
    if (screens.current === photo) {
      screens.close();
      return;
    }
    if (screens.current || !photoAllowed()) return;
    if (onBreak) screens.open(photo, 'pause');
    else if (hud.overlayShown === 'none') screens.open(photo);
  };

  const toggleCatalog = (): void => {
    if (screens.current === catalog) {
      screens.close();
      return;
    }
    if (!atCatalog(game.sim)) {
      // from another screen the key does nothing here, rather than leave a note behind it
      if (!screens.current) hud.showHint('hud.catalogFar', 4, 'passing');
      return;
    }
    it.cancel();
    screens.open(catalog);
  };

  controls.onPlayPress = (a: Action): boolean => {
    if (it.placing) {
      // put down with Use; put away with Interact. On the gamepad the face buttons do it as everywhere else:
      // South (Interact's A) puts down and East (Hop's B) puts away; the use trigger puts down too (job M6-24)
      const pad = input.device === 'pad';
      if (a === 'use' || (pad && a === 'interact')) {
        const cmd = it.confirm();
        if (cmd) controls.queue(cmd);
        else sfx.refused();
        return true;
      }
      if (pad ? a === 'hop' : a === 'interact') {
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
      case 'tickets':
        it.cancel();
        screens.open(tickets);
        return true;
      case 'perks':
        it.cancel();
        screens.open(perks);
        return true;
      case 'finds':
        it.cancel();
        screens.open(lostFound);
        return true;
      case 'plaques':
        it.cancel();
        screens.open(plaques);
        return true;
      case 'jukebox':
        // the next record: Off, then each mood there is, then Off again (remembered in the settings); with the
        // podcast preset on the jukebox stands at Off, and a mood chosen there leaves the preset
        {
          const next = nextChoice(effectiveMusic(settings.s));
          settings.set('music', next);
          if (next !== 'off') settings.set('podcast', false);
        }
        audio.play('ui', { bus: 'ui' });
        return true;
      case 'zip':
        controls.queue({ t: 'zip' });
        return true;
      case 'find':
        controls.queue({ t: 'takeFind', find: target.find });
        return true;
      case 'tube':
        it.cancel();
        screens.open(map);
        return true;
      case 'home':
        controls.queue({ t: 'home' });
        return true;
      case 'bell':
        // the silence after the last pluck is kept: a press meanwhile does nothing (D168)
        if (game.finale.hush <= 0) controls.queue({ t: 'bell' });
        return true;
      case 'pickup':
        controls.queue({ t: 'pickup', kind: target.kind, index: target.index });
        // in hand at once, though the pickup itself is applied at the next tick
        it.start(target.kind, game.sim.s.tick);
        return true;
      case 'place':
        it.start(target.kind);
        return true;
    }
    return false;
  };
  controls.onToolRefused = (tool) => hud.showText(() => t('hud.toolNotOwned', { tool: t(toolNameKey(tool)) }), 4, 'passing', 'hud.toolNotOwned');

  // The clock-in card (test builds) and the break card: a click gets back to work, and so does the gamepad's A
  // on the clock-in card (it needs no pointer).
  const clockInCard = (): void => {
    if (mode !== 'play') return;
    takePointer();
    if (coldDue) {
      // test builds, `&coldopen`: clocking in plays the cold open, as New Shift does
      started = true;
      hintsDue = { storage: hintsDue?.storage ?? false, backup: hintsDue?.backup ?? false, pointer: true };
      playColdOpen();
      return;
    }
    if (!started) {
      started = true;
      showLookHint();
    }
    if (input.dragLook || padInUse()) backToWork();
  };
  hud.overlay.addEventListener('click', clockInCard);
  hud.onPause = (a) => {
    if (mode !== 'play') return;
    if (a === 'settings') openOver(settingsScreen, 'pause');
    else if (a === 'handbook') openOver(handbook, 'pause');
    else if (a === 'photo') togglePhoto();
    else if (a === 'export') void shift?.exportCurrent();
    else if (a === 'reload') void saveAndReload();
    else void shift?.leave();
  };
  input.onLock((locked, byEscape) => {
    // photo mode holds the pointer as work does: lost to Escape, that was the pause key; lost otherwise, it waits for a click
    if (screens.current === photo) {
      if (!locked && byEscape) pausePressed();
      return;
    }
    // on the title the pointer is not used; a screen gives it back on purpose
    if (mode !== 'play' || screens.current || shiftOver()) return;
    // the cold open holds the view and hands control over when it ends; lost to Escape (the pause key), it is skipped
    if (coldHeld()) {
      if (!locked && byEscape) skipCold(true);
      return;
    }
    if (locked) {
      backToWork();
    } else if (!input.dragLook) {
      input.setContext('menu');
      controls.release();
      // Lost to Escape (the browser keeps that key from the page): the pause key, so a break,
      // and the world stops. Lost with the focus, or refused: a click-to-resume prompt, and the
      // world runs on (docs/SPEC.md, "Pointer lock"; D123).
      if (byEscape) onBreak = true;
      hud.setOverlay(onBreak ? 'resume' : 'prompt');
      syncRunning();
    } else {
      // the browser refused the pointer: dragging looks around instead, and play goes on (the pointer's
      // hint, to move the mouse to look, no longer holds: it does not come back after this one)
      backToWork();
      if (!padInUse()) {
        hud.dropHint('hud.pointerHint');
        showDragHint();
      }
    }
  });
  // The device used last changed (job M6-24): whatever names a key or a button on the heads-up display says it again
  // with the new device's caps at once, as a change of language does (the screens' footers follow in their next
  // frame); the title says when the sound waits for a key or a click (a key or a click, which starts it, also makes
  // the keyboard and mouse the device, so the note goes with it). The mouse or the keyboard taken up at work
  // after the gamepad, which needs no pointer, asks for the pointer inside that very press or click.
  const soundNote = (): void => title.setSoundNote(soundWaits());
  input.onDevice((d) => {
    hud.relabel();
    photo.relabel();
    soundNote();
    if (d === 'kbm') hud.dropHint('title.soundPad');
    if (d === 'kbm' && mode === 'play' && input.context === 'play' && !input.locked && !input.dragLook && !input.lockPending && !screens.current && !coldHeld()) takePointer();
  });
  // Menus that are forms (the title, settings, credits, dialogs, the break card)
  // leave Tab and Space to the browser: Tab moves the focus, Space presses.
  // Enter presses in every menu where something is chosen with it, whatever it does at work (Interact, say): not at
  // the clock, the shelf and the plaques, which Interact closes, nor in photo mode, whose bar has a key for everything, nor where it is a screen's own key (D547).
  const screenKeys: Action[] = ['pause', 'catalog', 'map', 'tickets', 'handbook', 'photo'];
  const enterChooses = (): boolean => input.context === 'menu' && screens.current !== photo && screens.current !== clock && screens.current !== lostFound && screens.current !== plaques;
  input.passThrough = (code) =>
    code === 'key:Enter' || code === 'key:NumpadEnter'
      ? enterChooses() && !screenKeys.some((a) => input.getBindings()[a].includes(code))
      : (code === 'key:Tab' || code === 'key:Space') &&
        (mode === 'title' || shiftOver() || screens.current === settingsScreen || screens.current === creditsScreen || screens.current === asking || (!screens.current && hud.overlayShown === 'resume'));
  // The break card: Escape (or the gamepad's Start) shows it and stops the world; a click
  // gets back to work.
  function takeBreak(): void {
    onBreak = true;
    input.releaseLock();
    input.setContext('menu');
    controls.release();
    hud.setOverlay('resume');
    syncRunning();
    // from the gamepad, the focus starts on the card's first button (back to work), with its ring
    if (padInUse()) focusFirst(hud.overlay);
  }
  // back to work at once: the pointer is held, or not needed (a gamepad, dragging to look)
  function backToWork(): void {
    onBreak = false;
    input.setContext('play');
    hud.setOverlay('none');
    syncRunning();
  }
  // The pause key again on the break card: the break is over and the world runs. A gamepad goes
  // straight back to work; from the keyboard a click-to-resume prompt is left on screen, with the
  // pointer lock (a browser gives none straight after Escape) and in drag-to-look mode alike: one
  // rule, and a second Escape finds no menu to open.
  const leaveBreak = (): void => {
    if (input.device === 'pad') {
      backToWork();
      return;
    }
    onBreak = false;
    input.setContext('menu');
    controls.release();
    hud.setOverlay('prompt');
    syncRunning();
  };
  /** A menu is open: a dialog, a screen, or the break card. The title alone is not one, nor a prompt. */
  const menuOpen = (): boolean => title.dialog.open || screens.current !== null || (mode === 'play' && hud.overlayShown === 'resume');
  // The pause key (Escape, or the gamepad's Start) once: back one level. A screen closes (over play,
  // by Escape, to the prompt); a dialog on the title is cancelled; the break card ends. On the
  // click-to-resume prompt (and the clock-in card of test builds) Escape does nothing: the prompt
  // is not a menu and the world is already running (a gamepad, which needs no pointer, goes back
  // to work from the prompt). From play with no card on screen it is a break. Under the pointer
  // lock the browser keeps Escape from the page: the lock lost with the focus kept is the pause key
  // there (input.onLock above), and it can only be lost from play with no card.
  const pauseOnce = (): void => {
    if (screens.action('pause')) return;
    if (mode === 'title') {
      title.dialog.cancel();
      return;
    }
    if (onBreak) leaveBreak();
    else if (hud.overlayShown === 'prompt') {
      if (input.device === 'pad') backToWork();
    } else if (hud.overlayShown === 'none') takeBreak();
  };
  // Every menu at once: the dialog, the screen (to what it was opened over), then the break card.
  const closeEveryMenu = (): void => {
    title.dialog.cancel();
    while (screens.current) screens.close(true);
    if (mode === 'play' && onBreak) leaveBreak();
  };
  /**
   * The last press of the pause key left a menu open: the very next one closes every menu, so two
   * presses close them all at any depth. Any other key, click or gamepad input in between clears it.
   */
  let pauseArmed = false;
  const pausePressed = (): void => {
    // the trial shift is over: the pause key answers a question over its card, and does nothing else
    if (shiftOver()) {
      screens.action('pause');
      return;
    }
    const armed = pauseArmed;
    pauseArmed = false;
    if (armed && menuOpen()) closeEveryMenu();
    else pauseOnce();
    pauseArmed = menuOpen();
  };
  const disarm = (): void => {
    pauseArmed = false;
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (!input.getBindings().pause.includes('key:' + e.code)) disarm();
    },
    true,
  );
  window.addEventListener('pointerdown', disarm, true);
  // The cold open: a key or a mouse button the game does not bind skips it too (bound ones arrive as
  // actions, above). Listened to after the input's own handlers, so a bound press has already skipped it.
  window.addEventListener('keydown', (e) => {
    if (!game.coldOpen.active || e.repeat || /^(Alt|Control|Meta|OS|F\d+)/.test(e.code)) return;
    skipCold(input.getBindings().pause.includes('key:' + e.code));
  });
  window.addEventListener('mousedown', () => skipCold(false));
  window.addEventListener('wheel', disarm, { capture: true, passive: true });
  input.onUiNav(disarm);
  input.onPress((a) => {
    if (a !== 'pause') disarm();
  });
  // The gamepad on the title and on the break card (screens take their own navigation, and
  // what a screen took is not used again here: B closing a screen opened from the break card
  // goes back to the card, not on to work).
  input.onUiNav((n) => {
    if (game.coldOpen.active) {
      if (n === 'accept' || n === 'back') skipCold(false);
      return;
    }
    if (screens.current || screens.navTaken) return;
    if (mode === 'title') {
      title.nav(n);
      return;
    }
    if (hud.overlayShown === 'prompt') {
      if (n === 'accept' || n === 'back') backToWork();
      return;
    }
    if (hud.overlayShown === 'start') {
      if (n === 'accept') clockInCard();
      return;
    }
    if (hud.overlayShown !== 'resume') return;
    const card = hud.overlay;
    if (n === 'back') backToWork();
    else if (n === 'left' || n === 'up') moveFocus(card, -1);
    else if (n === 'right' || n === 'down') moveFocus(card, 1);
    else if (n === 'accept') {
      const f = document.activeElement;
      if (f instanceof HTMLElement && card.contains(f) && f.matches('.overlay-action')) f.click();
      else backToWork();
    }
  });
  controls.onAction = (a) => {
    // the cold open: any press skips it and does nothing else (full screen still toggles)
    if (game.coldOpen.active && a !== 'fullscreen') {
      skipCold(a === 'pause');
      return;
    }
    if (a === 'pause') {
      pausePressed();
      return;
    }
    // full screen and the performance overlay work everywhere: in play, in a menu, on the title
    if (a === 'fullscreen') {
      toggleFullscreen();
      return;
    }
    if (a === 'perf') {
      settings.set('perfOverlay', !settings.s.perfOverlay);
      return;
    }
    if (screens.action(a) || shiftOver()) return;
    if (mode === 'title') {
      // the stick also arrives as navigation; the keyboard's movement keys move the focus
      if (a.startsWith('move') && input.device !== 'kbm') return;
      if (a === 'moveF') title.nav('up');
      else if (a === 'moveB') title.nav('down');
      else if (a === 'moveL') title.nav('left');
      else if (a === 'moveR') title.nav('right');
      return;
    }
    // the break card is a menu of its own: the catalog, the map, the tickets and the lane lock
    // wait for work (the handbook does not)
    if (onBreak && (a === 'catalog' || a === 'map' || a === 'tickets' || a === 'laneLock')) return;
    switch (a) {
      case 'catalog':
        toggleCatalog();
        break;
      case 'map':
        toggleMap();
        break;
      case 'tickets':
        toggleTickets();
        break;
      case 'handbook':
        toggleHandbook();
        break;
      case 'photo':
        togglePhoto();
        break;
      case 'laneLock':
        // toggled only in play; in a menu the same key or button is the menu's own (the map's X)
        if (input.context === 'play') hud.showHint(controls.laneLocked ? 'hud.laneLock.on' : 'hud.laneLock.off', 3, 'passing');
        break;
      default:
        break;
    }
  };

  settings.onChange((s, key) => {
    syncRunning();
    quality.changed(key);
    renderer.applySettings(s, quality.preset, quality.scale);
    volumes();
    jukebox.setChoice(effectiveMusic(s));
    applyScale(s.textScale);
    if (key === 'language' || key === null) setLocale(chooseLocale(s.language));
    if (key === 'bindings' || key === null) input.refreshBindings();
  });
  onLocaleChange(() => {
    relabelPage();
    hud.relabel();
    catalog.relabel();
    clock.relabel();
    map.relabel();
    tickets.relabel();
    perks.relabel();
    lostFound.relabel();
    plaques.relabel();
    handbook.relabel();
    settingsScreen.relabel();
    creditsScreen.relabel();
    awayReceipt.relabel();
    photo.relabel();
    endingScreen.relabel();
    title.relabel();
    trial?.card.relabel();
    trial?.line.relabel();
    pictureNote.relabel();
    renderer.redrawSigns();
  });
  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight);
    applyScale(settings.s.textScale);
    photo.relabel();
    quality.interrupt();
  });
  // Back on the title after a while: another tab may have opened or closed a slot.
  const refreshTitle = (): void => {
    if (mode === 'title' && shift && !shift.preparing && !title.dialog.open) void shift.refresh();
  };
  document.addEventListener('visibilitychange', () => {
    const hidden = document.visibilityState === 'hidden';
    quality.interrupt();
    audio.suspend(hidden);
    if (hidden) {
      if (mode === 'play') {
        // the player's own tools stop now, whatever was toggled or locked; the crew work on (not before
        // control has begun: the world has not started)
        controls.release();
        if (!coldHeld() && !shiftOver()) awayWatch.leave();
      }
      void game.save();
    } else {
      const gone = awayWatch.back();
      if (gone > 0 && mode === 'play') controls.queue({ t: 'away', ticks: gone });
      refreshTitle();
    }
  });
  window.addEventListener('pagehide', () => {
    if (mode === 'play') shift?.pageCloses(document.visibilityState === 'hidden');
  });
  // Losing the focus stops the world only with Pause on focus loss; getting it back never ends a break.
  window.addEventListener('blur', () => {
    blurred = true;
    syncRunning();
  });
  window.addEventListener('focus', () => {
    blurred = false;
    syncRunning();
    if (mode !== 'play') refreshTitle();
  });

  // the signs are drawn again once the faces are in, should the title not have waited for them all
  void fonts.then((ok) => {
    if (ok) renderer.redrawSigns();
  });
  // The title's picture comes up once it is known whose donut stands in it (a moment: the slots are read, and the last
  // shift's save); the buttons do not wait for it.
  if (!skipTitle) canvas.classList.add('to-come');
  game.start();
  // the map's lookup tables are built while nothing much is happening, not on its first opening
  whenQuiet(() => map.prepare(game.sim));

  await slots.migrateLegacy().catch(() => false);
  shift.preparing = false;
  if (skipTitle) await shift.startNow(1);
  else await shift.refresh();
  const pictured = shift.showing;
  void pictured.then(() => canvas.classList.replace('to-come', 'comes'));
  // the title answers from here on: what can wait until now, waited (its first click builds what is left of it)
  void audio.prepare();

  if (__TEST_HOOKS__) {
    const m = await import('./testhooks/index.ts');
    const named = { catalog, clock, map, tickets, perks, lostfound: lostFound, plaques, handbook, settings: settingsScreen, credits: creditsScreen, away: awayReceipt, ending: endingScreen, photo } as const;
    m.installTestHooks({ webgl2: true, preset: renderer.preset, software: isSoftware(deviceName(renderer)), storage: slots.available }, game, {
      open: (name) => {
        it.cancel();
        // (the trial shift's card comes up by itself, when the shift is over)
        if (name === 'trial') throw new Error("the trial shift's card is not opened by hand");
        if (name === 'settings' || name === 'credits') openOver(named[name], mode === 'title' ? 'title' : 'pause');
        else if (name === 'photo') togglePhoto();
        else if (name === 'handbook' && onBreak && !screens.current) openOver(handbook, 'pause');
        else screens.open(named[name]);
      },
      close: () => screens.close(),
      current: () => {
        for (const [k, v] of Object.entries(named)) if (screens.current === v) return k;
        if (trial && screens.current === trial.card) return 'trial';
        return null;
      },
      mapPeek: () => map.peek(),
      mapNews: () => map.fx.peek(),
      mapPoint: (x, y) => map.pointTo(x, y),
      mapFind: (kind, index) => map.find(kind as PoiKind, index),
      mapPixel: (u, v) => map.pixelOf(u, v),
      mapClient: (x, y) => map.client(x, y),
      mapPoke: (alt) => map.poke(alt),
      mapZoom: (z) => map.zoomTo(z),
      handbookPeek: () => handbook.peek(),
      handbookTurn: (id) => handbook.turnToId(id),
      photoPeek: () => photo.peek(),
    }, {
      mode: () => mode,
      card: (m) => {
        onBreak = m === 'resume';
        hud.setOverlay(m);
        syncRunning();
      },
      onBreak: () => onBreak,
      shift: () => shift!,
      begun: () => begun,
      coldDue: () => coldDue,
      slots,
      title,
    }, quality, params.get('bench'));
  }
  // the page is up, its buttons work and its picture is there: now the graphics may be timed, if they have not been on
  // this device
  void pictured.then(() => quality.ready());
  // The menus' pictures are taken behind the title and while a menu is up, never at work; in software rendering, where
  // each takes a good part of a second, only those that a menu on screen is waiting for.
  const slow = isSoftware(device);
  const boothHours = (): BoothHours => ((mode === 'play' && !screens.current && !onBreak) || screens.current === photo ? 'none' : slow ? 'wanted' : 'all');
  // once that is over (or a shift starts, if that is sooner), the shaders of what has yet to come on screen
  const compile = (): void => {
    if (mode === 'title' && quality.timing) setTimeout(compile, 100);
    // and then what the Supply Locker sells and the donut gives back has its picture taken (in a test, when it asks)
    else void renderer.compileAhead().then(() => {
      if (!__TEST_HOOKS__ || !params.has('test')) renderer.photograph(allPhotos(), { hours: boothHours, wanted: photoWanted, large: inHandbook, taken: keepPhoto });
    });
  };
  compile();
}

void boot();
