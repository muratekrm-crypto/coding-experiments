/**
 * The interface of the game: everything on paper, cardboard and chalk. How to use it stands in
 * docs/ui.md. Only this file loads the style sheet, so that everything else can be tested in Node.
 */
import './ui.css';
import type { Page } from '../app/diary.ts';
import type { Notice, Slot } from '../app/save.ts';
import type { Settings } from '../app/storage.ts';
import type { Binding } from '../input/actions.ts';
import type { Bindings } from '../input/bindings.ts';
import type { ControlSettings } from '../input/settings.ts';
import { moment, NOTICE, TWICE } from '../content/ui.ts';
import { Cursor, cursorAddress } from './cursor.ts';
import { Desk } from './desk.ts';
import type { PaperSound } from './desk.ts';
import type { GameCursor } from './finger.ts';
import { colourSheet } from './look/colours.ts';
import { filters } from './look/filters.ts';
import { loadFonts } from './look/fonts.ts';
import { bill } from './papers/form.ts';
import { WallCalendar } from './papers/calendar.ts';
import { copyOut } from './papers/copied.ts';
import { Hints } from './papers/hints.ts';
import { note } from './papers/note.ts';
import { Notebook } from './papers/notebook.ts';
import { Nods } from './papers/nod.ts';
import type { Heard } from './papers/nod.ts';
import { oldPart } from './papers/old.ts';
import type { OldPart } from './papers/old.ts';
import { theirs } from './papers/theirs.ts';
import type { Theirs } from './papers/theirs.ts';
import { Notices } from './papers/notices.ts';
import { ask } from './papers/questions.ts';
import type { Asking } from './papers/questions.ts';
import { say } from './papers/sentences.ts';
import type { Saying } from './papers/sentences.ts';
import { Subtitles } from './papers/subtitles.ts';
import { Tag } from './papers/tag.ts';
import { openTin } from './papers/tin.ts';
import type { InTin } from './papers/tin.ts';
import { verdict } from './papers/verdict.ts';
import type { Card, CardOptions } from './papers/verdict.ts';
import { ComplaintsScreen } from './screens/complaints.ts';
import { DrawerScreen } from './screens/drawer.ts';
import { FarewellScreen } from './screens/farewell.ts';
import type { FarewellOptions } from './screens/farewell.ts';
import { LoadingScreen } from './screens/loading.ts';
import { PauseScreen } from './screens/pause.ts';
import { SettingsScreen } from './screens/settings.ts';
import type { TabName } from './screens/settings.ts';
import { TitleScreen } from './screens/title.ts';
import { mayBegin, mayLeave, openFolder, Twice } from './saving.ts';
import type { Asks, SavesLike } from './saving.ts';
import { DEFAULTS, PAPER_SIZES, readGameSettings } from './settings.ts';
import type { GameSettings } from './settings.ts';

export interface UiOptions {
  /** An empty element over the whole picture, a sibling of the canvas. */
  root: HTMLElement;
  saves: SavesLike;
  settings: Pick<Settings, 'read' | 'write'>;
  controls: ControlSettings;
  /** `Input` is one. */
  input: { bindings: Bindings; names: { label(binding: Binding): string | null }; nextKey(): Promise<Binding | null>; suspend(on: boolean): void };
  /** `player.pointer`, once there is a player. */
  cursor(): GameCursor | null;
  sound?(sound: PaperSound): void;
  /** After every change, and once at the beginning. */
  changed?(game: Readonly<GameSettings>, controls: Readonly<ControlSettings>): void;
  /** Something on the title beside the game itself. */
  more?: { text: string; do(): void } | null;
  /** What the shop has noticed by itself, for the back of the form. Without it there is no form. */
  diary?(): Page;
  /** What the rest of the game does when somebody chooses something on a screen. */
  game: {
    begin(): void;
    /** The state is already the new one. */
    opened(): void;
    /** The shutter is up again. */
    resumed(): void;
    /** Back to the title. */
    left(): void;
    /** Whether another car stands behind the title than the one a new game begins with. */
    otherCar?(): boolean;
  };
}

/** Notices that stay true until saving works again. */
const LASTING: readonly string[] = ['blocked', 'full', 'slow'] satisfies Notice['code'][];

export class Ui {
  readonly desk: Desk;
  readonly subtitles: Subtitles;
  readonly tag: Tag;
  readonly notices: Notices;
  readonly #nods: Nods;
  readonly hints: Hints;
  readonly calendar: WallCalendar;
  readonly notebook: Notebook;
  readonly settings: GameSettings;
  /** When all letters have loaded. Papers drawn before that are drawn again. */
  readonly ready: Promise<void>;

  readonly #options: UiOptions;
  readonly #cursor: Cursor;
  readonly #twice: Twice;
  #title: TitleScreen | null = null;
  #pause: PauseScreen | null = null;
  #drawer: DrawerScreen | null = null;
  #chart: SettingsScreen | null = null;
  #loading: LoadingScreen | null = null;
  #complaint: ComplaintsScreen | null = null;
  /** Kept until the page is closed, so that nobody has to write it twice. */
  readonly #written = { text: '' };
  #farewell: FarewellScreen | null = null;
  #playing = false;
  readonly #off: (() => void)[] = [];

  constructor(options: UiOptions) {
    this.#options = options;
    const { root, settings, input, controls, saves, cursor } = options;
    root.style.cssText += colourSheet();
    root.style.setProperty('--cursor', cursorAddress());
    root.append(filters());
    this.desk = new Desk({
      root, cursor, sound: (sound) => options.sound?.(sound), speed: () => controls.cursorSpeed,
      means: (binding) => input.bindings.actions(binding),
    });
    const { desk } = this;
    this.subtitles = new Subtitles(desk);
    this.tag = new Tag(desk);
    this.notices = new Notices(desk);
    this.#nods = new Nods(desk, this.subtitles);
    this.calendar = new WallCalendar(desk);
    this.notebook = new Notebook(desk);
    this.hints = new Hints(desk, (binding) => input.names.label(binding), { load: () => settings.read('hints'), save: (names) => settings.write('hints', names) });
    this.#cursor = new Cursor(desk.front);
    // Who has told the whole computer to keep still doesn't have to say it again here.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.settings = readGameSettings(settings.read('game'), { ...DEFAULTS, calm: still });
    this.#apply();
    this.#off.push(saves.on('notice', (notice) => this.#notice(notice)));
    this.#twice = new Twice((others) => {
      if (others > 0) this.notices.tell({ code: 'twice', level: 'warn', text: TWICE.text });
      else this.notices.take('twice');
    });
    this.#listen(window, 'pagehide', () => this.#twice.leave());
    this.#listen(document, 'fullscreenchange', () => this.#chart?.refresh());
    this.ready = loadFonts().then(() => {
      desk.fit(undefined, true);
      this.#title?.draw(true);
    });
  }

  /** Every frame, before anything looks at `desk.finger`. */
  frame(dt: number): void {
    this.desk.frame(dt);
    this.subtitles.frame(dt);
    this.tag.frame(dt);
    this.notices.frame(dt);
    this.#nods.frame(dt);
    this.hints.frame(dt);
    this.#loading?.frame(dt);
    this.#title?.draw();
    this.#pause?.draw();
    this.#farewell?.draw();
    this.#farewell?.frame(dt);
    this.#cursor.show(this.desk.finger.own);
  }

  /** Whether a screen covers the game. The clock of the shop stands still then. */
  get covered(): boolean {
    return this.#title !== null || this.#pause !== null || this.#drawer !== null || this.#chart !== null || this.#loading !== null || this.#complaint !== null || this.#farewell !== null;
  }

  #cover(): void {
    this.#options.input.suspend(this.covered);
  }

  #apply(): void {
    const { settings } = this;
    this.desk.motion.calm = settings.calm;
    this.desk.fit(PAPER_SIZES[settings.paperSize]);
    this.subtitles.on = settings.subtitles;
    this.subtitles.marks = settings.soundMarks;
    this.subtitles.size = settings.subtitleSize;
    this.tag.on = settings.names;
    this.hints.on = settings.hints;
    if (!settings.subtitles) this.subtitles.clear();
    this.#options.changed?.(settings, this.#options.controls);
  }

  #notice(notice: Notice): void {
    // It is safe, only elsewhere, and there is nothing to do about it: no reason to disturb somebody at work.
    if (notice.code === 'second') return;
    const safe = notice.code === 'safe';
    // From here on the game is only in this tab. `saves.trouble` says so too, but a moment later.
    const only = LASTING.includes(notice.code);
    if (safe || only) for (const old of LASTING) this.notices.take(old);
    this.notices.tell(notice, only && this.#playing ? [{ text: NOTICE.copy, do: () => void this.copyOut() }] : []);
    if (safe || only) this.#pause?.trouble(only ? notice : null);
  }

  readonly #asks: Asks = (question) => note(this.desk, question);

  /** The game that is running, as text. */
  copyOut(): Promise<boolean> {
    return copyOut(this.desk, this.#options.saves, 'now');
  }

  // -------------------------------------------------------------------------------------------
  // Papers in the game
  // -------------------------------------------------------------------------------------------

  ask<Id extends string>(asking: Asking<Id>): ReturnType<typeof ask<Id>> {
    return ask(this.desk, asking);
  }

  say<Id extends string>(saying: Saying<Id>): ReturnType<typeof say<Id>> {
    return say(this.desk, saying);
  }

  verdict<Id extends string>(options: CardOptions<Id>): Card<Id> {
    return verdict(this.desk, options);
  }

  /** The card as it hangs there while the hands go up and down, and until the car is gone. */
  bill(options: Parameters<typeof bill>[1]): ReturnType<typeof bill> {
    return bill(this.desk, options);
  }

  /** They hold out a hand for the old part. */
  old(options: OldPart): ReturnType<typeof oldPart> {
    return oldPart(this.desk, options);
  }

  /** Somebody else's notebook, for as long as you hold it. */
  theirs(options: Theirs): ReturnType<typeof theirs> {
    return theirs(this.desk, options);
  }

  /** Somebody tells you something, and then there is a moment to answer. */
  hear<Id extends string>(heard: Heard<Id>): { answer: Promise<Id | null>; close(): void } {
    return this.#nods.hear(heard);
  }

  tin(inside: InTin): ReturnType<typeof openTin> {
    return openTin(this.desk, inside);
  }

  // -------------------------------------------------------------------------------------------
  // Screens
  // -------------------------------------------------------------------------------------------

  loading(): LoadingScreen {
    this.#loading = new LoadingScreen(this.desk);
    this.#cover();
    return this.#loading;
  }

  /** Away with it. When a game was going on, that is what comes from behind the shutter. */
  loaded(): void {
    if (this.#playing) this.#loading?.up();
    else this.#loading?.remove();
    this.#loading = null;
    this.#cover();
  }

  /** Shows the title, with the last game to go on with. `rising`: from the floor, because the shutter was down. */
  async title(rising = false): Promise<void> {
    const { saves, game, more } = this.#options;
    this.#playing = false;
    const entries = await saves.list();
    const last = entries.filter(({ is, save }) => is === 'held' && save !== null).sort((a, b) => b.save!.at - a.save!.at)[0];
    const stuck = last === undefined && entries.some(({ is }) => is === 'unknown');
    this.#title?.remove();
    this.#title = new TitleScreen(this.desk, {
      last: last === undefined ? null : moment(last.save!), stuck, opening: this.#loading !== null || rising, more: more ?? null,
      goOn: () => void this.#open(last?.slot ?? 'auto'),
      begin: () => void this.#once(async () => {
        if (!(await mayBegin(saves, this.#asks))) return;
        // One car doesn't turn into another before anybody's eyes.
        if (game.otherCar?.() === true) await this.#title?.shut();
        game.begin();
        this.#play();
      }),
      drawer: () => this.drawer(),
      settings: () => this.chart(),
    });
    this.#cover();
  }

  #working = false;

  /** Two clicks are still one wish. */
  async #once(work: () => Promise<void>): Promise<void> {
    if (this.#working) return;
    this.#working = true;
    try {
      await work();
    } finally {
      this.#working = false;
    }
  }

  #open(slot: Slot): Promise<void> {
    return this.#once(async () => {
      if (!(await openFolder(this.#options.saves, this.#asks, slot))) return;
      this.#options.game.opened();
      this.#play();
    });
  }

  /** Whatever hangs before the shop goes up. */
  #play(): void {
    this.#playing = true;
    this.#title?.up();
    this.#title = null;
    this.#pause?.up();
    this.#pause = null;
    this.#cover();
  }

  pause(): void {
    if (this.covered || !this.#playing) return;
    const { saves, game, diary } = this.#options;
    this.#pause = new PauseScreen(this.desk, {
      trouble: saves.trouble,
      goOn: () => {
        this.#play();
        game.resumed();
      },
      drawer: () => this.drawer(),
      settings: () => this.chart(),
      complain: diary === undefined ? undefined : () => this.complain(diary()),
      title: () => void this.#once(async () => {
        if (!(await mayLeave(saves, this.#asks, () => this.copyOut()))) return;
        this.#pause?.remove();
        this.#pause = null;
        game.left();
        await this.title();
      }),
      copyOut: () => void this.copyOut(),
    });
    this.#cover();
  }

  /** The shutter comes down behind a car that has been given back. Whoever asks for it tells the screen how it goes, and in the end how it went. `next` and `enough` find it still down, and `parted` lifts it. */
  farewell(options: FarewellOptions): FarewellScreen | null {
    if (this.covered || !this.#playing) return null;
    this.notices.take('give');
    this.#farewell = new FarewellScreen(this.desk, options);
    this.#cover();
    return this.#farewell;
  }

  /** Up it goes, and whatever is in the shop now is there. Or the day is over, and the title is painted on it. */
  async parted(day: 'goes on' | 'ends'): Promise<void> {
    const screen = this.#farewell;
    if (screen === null) return;
    if (day === 'goes on') {
      this.#farewell = null;
      this.#cover();
      screen.up();
      return;
    }
    await this.title(true);
    this.#farewell = null;
    screen.remove();
    this.#cover();
  }

  complain(page: Page): void {
    if (this.#complaint !== null) return;
    this.#complaint = new ComplaintsScreen(this.desk, {
      page, written: this.#written,
      closed: () => {
        this.#complaint = null;
        this.#cover();
      },
    });
    this.#cover();
  }

  drawer(): void {
    if (this.#drawer !== null) return;
    this.#drawer = new DrawerScreen(this.desk, {
      saves: this.#options.saves, asks: this.#asks, playing: this.#playing,
      opened: () => {
        this.#drawer = null;
        this.#options.game.opened();
        this.#play();
      },
      closed: () => {
        this.#drawer = null;
        this.#cover();
        // What was thrown away can't be gone on with.
        if (this.#title !== null) void this.title();
      },
    });
    this.#cover();
  }

  chart(tab?: TabName): void {
    if (this.#chart !== null) return;
    const { input, controls, settings } = this.#options;
    this.#chart = new SettingsScreen(this.desk, {
      game: this.settings, controls, bindings: input.bindings, input,
      changed: (what) => {
        this.#apply();
        return settings.write(what, what === 'game' ? this.settings : controls);
      },
      ...(document.fullscreenEnabled ? {
        fullscreen: {
          on: () => document.fullscreenElement !== null,
          set: (on: boolean) => void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => this.#chart?.refresh()),
        },
      } : {}),
      closed: () => {
        this.#chart = null;
        this.#cover();
      },
    }, tab);
    this.#cover();
  }

  #listen(target: EventTarget, type: string, fn: () => void): void {
    target.addEventListener(type, fn);
    this.#off.push(() => target.removeEventListener(type, fn));
  }

  dispose(): void {
    for (const off of this.#off) off();
    this.#twice.leave();
    this.desk.dispose();
  }
}
