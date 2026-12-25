/** Puts the interface over the picture: layers for pins, HUD, aim, pages, slips and hints, one above the other. */
import { signal, type Signal } from '@preact/signals';
import { createRef, render, type RefObject } from 'preact';
import type { Ctx, Module } from '../app';
import { capitalise } from '../shared/text';
import { clockText, dayOfSeason, seasonOf, weekdayOf, yearOf } from '../shared/calendar';
import type { Sim } from '../sim/types';
import type { SettingValues } from '../settings';
import './css/base.css';
import './css/paper.css';
import './css/controls.css';
import './css/screens.css';
import './css/world.css';
import { onCue, type UiCue } from './cues';
import { loadFonts } from './fonts';
import { HintLayer, watchHints } from './hint';
import { placeSprite } from './icons/icon';
import { readKeyboard } from './keys';
import { setLessMotion } from './motion';
import { ask } from './parts/dialog';
import { listenToKeys, ScreensLayer } from './screens/screens';
import { SlipsLayer } from './slips';
import { pass, passForAnimations } from './timers';
import { TillLayer } from './till/line';
import { writeTokens } from './tokens';
import { createUi, type UiState, type Ui } from './ui';
import { AimLayer } from './world/crosshair';
import { HudLayer, type HudTime } from './world/hud';
import { createWordsPlace } from './world/words';

declare module '../test/api' {
  interface TestApi {
    /** Everything the interface told the sounds since the start. */
    cues(): UiCue[];
    /** Changes a setting, such as textSize. */
    setting<K extends keyof SettingValues>(name: K, value: SettingValues[K]): void;
    /** Asks, tells and writes notes, as the rules do. */
    ui: Ui;
  }
}

const WEEKDAYS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
/** Minutes: the plate would flicker if it showed every one. */
const CLOCK_STEP = 5;
/** If the typefaces take longer than this, the game starts with their stand-ins. */
const FONTS_WAIT = 4000;

export function createInterface(): Module {
  let state: UiState | null = null;
  const place = createRef<HTMLDivElement>();
  const words = createRef<HTMLDivElement>();
  const wordsPlace = createWordsPlace();
  const heldRing = createRef<SVGCircleElement>();
  const aimHidden = signal(true);
  const time = signal<HudTime>({ time: '', weekday: '', day: '', news: 0 });
  /** Another number with every other shop that is put on the screen. */
  const shop = signal(0);
  let [width, height, last, drawnAim, drawnHeld, minutes] = [0, 0, 0, '', -1, -1];

  function wakeClock(): void {
    minutes = -1;
    time.value = { ...time.peek(), news: time.peek().news + 1 };
  }

  /** The game the plate was read in last. */
  let read: Sim | null = null;
  function readClock({ sim, day: frame }: Partial<Pick<Ctx, 'day'>> & Pick<Ctx, 'sim'>): void {
    const { day, time: seconds, phase } = sim.state.clock;
    // The clock of the simulation stands still once the shop is empty. The plate goes along with the light outside.
    const shown = phase === 'evening' ? Math.max(seconds / 60, (frame?.hour ?? 0) * 60) : seconds / 60;
    let now = day * 1440 + Math.floor(shown / CLOCK_STEP) * CLOCK_STEP;
    // It never goes back, whatever the light does at night.
    if (phase === 'evening' && read === sim && Math.floor(minutes / 1440) === day) now = Math.max(now, minutes);
    read = sim;
    if (now === minutes) return;
    minutes = now;
    const year = yearOf(day) > 1 ? `, year ${yearOf(day)}` : '';
    time.value = {
      ...time.peek(),
      time: clockText((now % 1440) * 60),
      weekday: WEEKDAYS[weekdayOf(day)],
      day: `${capitalise(seasonOf(day))} ${dayOfSeason(day)}${year}`,
    };
  }

  function drawAim({ aim, held }: UiState): void {
    const free = aim.by === 'free';
    aimHidden.value = aim.by === 'none';
    const drawn = `translate3d(${Math.round(free ? aim.x : width / 2)}px,${Math.round(free ? aim.y : height / 2)}px,0)`;
    if (drawn !== drawnAim && place.current) {
      drawnAim = drawn;
      place.current.style.transform = drawn;
    }
    if (held.share !== drawnHeld && heldRing.current) {
      drawnHeld = held.share;
      heldRing.current.style.strokeDashoffset = String(1 - held.share);
      heldRing.current.style.visibility = held.share > 0 ? 'visible' : 'hidden';
    }
  }

  return {
    id: 'interface',

    async init(ctx) {
      writeTokens();
      void readKeyboard();
      const host = document.createElement('div');
      host.className = 'ui';
      // No words before the typefaces are there: nothing moves when they arrive.
      const waited = new Promise<void>((resolve) => setTimeout(resolve, FONTS_WAIT));
      await Promise.race([loadFonts(), waited]).catch((error: unknown) => ctx.log.error('interface.fonts', error));

      const made = createUi(ctx, ask);
      state = made;
      ctx.ui = made.ui;
      ctx.settings.watch('textSize', (size) => document.documentElement.style.setProperty('--text-size', String(size)));
      ctx.settings.watch('lessMotion', setLessMotion);
      const measure = () => ([width, height] = [host.clientWidth, host.clientHeight]);

      ctx.root.append(host);
      placeSprite(host);
      const pages = document.createElement('div');
      pages.className = 'ui-pages';
      host.append(pages);
      readClock(ctx);
      render(<Layers state={made} time={time} shop={shop} aimHidden={aimHidden} place={place} words={words} held={heldRing} />, pages);
      if (words.current) wordsPlace.watch(words.current);
      measure();
      new ResizeObserver(measure).observe(host);
      watchHints(host);
      listenToKeys(made.ui, host);
      if (ctx.test) addTests(ctx, ctx.test);
      last = performance.now();
    },

    reset(ctx) {
      state?.ui.closeAll();
      if (state) state.ui.hud.money.value = null;
      shop.value++;
      wakeClock();
      readClock(ctx);
    },

    event(_ctx, event) {
      if (event.type === 'hour.struck' || event.type === 'phase.changed' || event.type === 'day.began') wakeClock();
    },

    tick: readClock,

    frame(ctx, dt) {
      if (!state) return;
      // Not `dt`: slips and stamps go on while the game is paused.
      const now = performance.now();
      if (!ctx.test) pass(Math.min(0.5, (now - last) / 1000));
      last = now;
      readClock(ctx);
      drawAim(state);
      wordsPlace.frame(state, width, height, dt);
      state.ui.pins.place(width, height);
    },
  };
}

interface LayersProps {
  state: UiState;
  time: Signal<HudTime>;
  shop: Signal<number>;
  aimHidden: Signal<boolean>;
  place: RefObject<HTMLDivElement | null>;
  words: RefObject<HTMLDivElement | null>;
  held: RefObject<SVGCircleElement | null>;
}

function Layers({ state, time, shop, aimHidden, place, words, held }: LayersProps) {
  const { ui, slips, offered, woken } = state;
  return (
    <>
      <div class="layer layer-pins" ref={(layer) => void (layer && ui.pins.mount(layer))} />
      <HudLayer hud={ui.hud} time={time} shop={shop} woken={woken} isAway={ui.pointer.taken.value} />
      <TillLayer isAway={ui.pointer.taken.value} />
      <AimLayer offered={offered} hidden={aimHidden} place={place} words={words} held={held} />
      <ScreensLayer ui={ui} />
      <SlipsLayer slips={slips} />
      <HintLayer />
    </>
  );
}

/** Scripts step the time of the page as well: slips go away, sheets slide in, exactly as far as advance() says. */
function addTests(ctx: Ctx, test: NonNullable<Ctx['test']>): void {
  const cues: UiCue[] = [];
  onCue((cue) => cues.push(cue));
  test.cues = () => cues;
  test.ui = ctx.ui;
  test.setting = (name, value) => ctx.settings.set(name, value);
  const advance = test.advance.bind(test);
  // Preact draws after the current task.
  const drawn = () => new Promise<void>((resolve) => setTimeout(resolve));
  test.advance = async (seconds, options = {}) => {
    const fps = options.fps ?? 30;
    const steps = fps > 0 ? Math.round(seconds * fps) : 0;
    await drawn();
    if (steps === 0 || steps > 600) {
      await advance(seconds, options);
      pass(seconds);
      await drawn();
      passForAnimations(seconds);
      return;
    }
    for (let i = 0; i < steps; i++) {
      await advance(1 / fps, { fps });
      pass(1 / fps);
      await drawn();
      passForAnimations(1 / fps);
    }
  };
}

