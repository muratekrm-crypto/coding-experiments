import { bringStamps, enterNight, loadNight, NIGHT_TALK, nightOpen, nightSeed, packNights, startNight, unpackNights, VISITORS, type Game, type GameEvent, type NightBook, type NightResult } from '../core/index.ts';
import { Certificate } from '../ui/night/certificate.ts';
import { Curtain } from '../ui/night/curtain.ts';
import { NightHud } from '../ui/night/hud.ts';
import { printShop } from '../render/ink.ts';
import { LANE } from '../render/scene.ts';
import type { OnTheRoad } from './index.ts';
import { KEYS, type Store } from './store.ts';

/** The three tickets with the wishes; the cloud with the fares goes so far below its place under them. */
const [CORNER, NO_CORNER] = [{ w: 344, h: 122 }, { w: 0, h: 0 }];
/** Seconds from the last fare to the certificate. */
const OVER = 1.7;
const big = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * ATTACH: the one place where the game and Night Shift (src/core/nightshift.ts) meet. While a night is on, `play.game` is the night, and the story waits here,
 * as it was: nothing of the night goes into its save but new stamps. A shutter comes down between the two. The signs of the night are in src/ui/night.
 *
 * A night has a drawer of its own. Whoever goes home before six finds it there again; whoever closes the page in the middle of it, too, and is back in it.
 */
export class NightShift {
  /** The story, while a night is on. */
  story: Game | null = null;
  book: NightBook;
  hud: NightHud | null = null;
  private readonly curtain: Curtain;
  private readonly certificate: Certificate;
  /** The certificate that belongs to this night, and seconds until it comes. */
  private result: NightResult | null = null;
  private wait = 0;
  private front = false;
  /** Seconds until the driver says it. */
  private readonly later: { at: number; text: string }[] = [];
  private time = 0;

  constructor(private readonly play: OnTheRoad, private readonly store: Store) {
    this.book = unpackNights(store.get(KEYS.nights));
    const { app } = play;
    this.curtain = new Curtain(app, (what, n) => void play.sound.play('night', { what, n }));
    this.certificate = new Certificate(app, {
      again: () => this.start(),
      home: () => this.leave(),
      sound: (what) => {
        if (what === 'light') play.sound.play('visor', { what: 'hover' });
        else if (what === 'press' || what === 'yes' || what === 'no') play.sound.play('visor', { what });
        else play.sound.play('night', { what });
      },
    });
    app.hud.addChild(this.certificate.view, this.curtain.view);
  }

  /** The page was closed in the middle of a night: that is where it goes on. `story` is what was in its own drawer. */
  wake(story: Game, text: string | null): Game | null {
    if (!text || !nightOpen(story.state)) return null;
    const got = loadNight(text);
    if (!got.ok || got.game.night?.result) return null;
    this.story = story;
    return got.game;
  }

  get on(): boolean {
    return this.story !== null;
  }
  /** There are nights for whoever has been to the end. */
  get open(): boolean {
    return nightOpen((this.story ?? this.play.game).state);
  }
  /** The night that is on, or the next one. */
  get number(): number {
    return this.book.nights + (this.result ? 0 : 1);
  }
  /** Somebody has gone home in the middle of it. */
  private get begun(): Game | null {
    const text = this.store.get(KEYS.night);
    const got = text ? loadNight(text) : null;
    return got?.ok && !got.game.night?.result && got.game.state.seed === nightSeed(this.number) ? got.game : null;
  }
  /** What the visor calls it. */
  get offer(): 'start' | 'on' | null {
    return !this.open ? null : this.store.get(KEYS.night) ? 'on' : 'start';
  }

  /** The shutter, or the certificate: neither the street nor its signs are to be touched. */
  get covers(): boolean {
    return this.curtain.on || this.certificate.isOpen;
  }
  /** The street stands still. */
  get holds(): boolean {
    return this.curtain.holds || this.certificate.isOpen;
  }

  // ------------------------------------------------------------------------------------------------------------ in and out

  /** Into the next night, or on with the one that has been left. */
  start(): void {
    if (this.curtain.on || !this.open) return;
    const { play, book } = this;
    this.result = null;
    const begun = this.on ? null : this.begun;
    const best = book.nights > 0 ? `Best so far: ${big(book.best)}` : 'Everybody wants to go home now.';
    this.curtain.change({ title: NIGHT_TALK.title, sub: `Night ${this.number}`, note: begun ? 'It is still dark. On we go.' : best, moon: true }, () => {
      const story = this.story ?? play.game;
      // As it is now, and from here on it lies still.
      if (!this.on) play.keep();
      const night = begun ?? startNight(nightSeed(this.number), story.state.album.won);
      this.away();
      this.story = story;
      this.enter(night);
      this.keep();
      if (!begun) this.say(NIGHT_TALK.start, 1.4);
    }, (ms) => this.paint(ms));
  }
  /** For tests: this night, at once. */
  now(seed: number): void {
    const story = this.story ?? this.play.game;
    this.result = null;
    this.away();
    this.story = story;
    this.make().paint(Infinity);
    this.play.begin(startNight(seed, story.state.album.won));
  }
  /** Back to the story, wherever that was. The night can be gone on with, unless it is over. */
  leave(): void {
    const { story, play } = this;
    if (this.curtain.on || !story) return;
    const over = this.result !== null;
    if (!over) this.keep();
    this.curtain.change({ title: over ? 'GOOD MORNING' : 'GOOD NIGHT', sub: 'Home, all of us', note: over ? NIGHT_TALK.over : 'The night will wait for you.', moon: !over }, () => {
      this.drop();
      const { patient } = printShop;
      printShop.patient = true;
      play.begin(story);
      printShop.patient = patient;
    }, (ms) => this.paint(ms));
  }
  /** Another story takes the place of this one: there is no night any more. Returns the story that was. */
  drop(): void {
    this.away();
    this.story = this.result = null;
    this.store.drop(KEYS.shift);
  }
  private away(): void {
    this.play.hud.corner = NO_CORNER;
    this.certificate.away();
    this.hud?.reset();
    this.later.length = 0;
    this.wait = 0;
  }
  private enter(night: Game): void {
    const { patient } = printShop;
    printShop.patient = true;
    this.make();
    this.play.begin(night);
    printShop.patient = patient;
  }
  /** Its signs, once somebody needs them. */
  make(): NightHud {
    if (this.hud) return this.hud;
    const { play } = this;
    const { app } = play;
    this.hud = new NightHud(app, {
      go: (district) => void play.give({ type: 'go', district }),
      sound: (what, n) => void (what === 'light' ? play.sound.play('visor', { what: 'hover' }) : play.sound.play('night', { what, n })),
    });
    if (!printShop.patient) this.hud.paint(Infinity);
    // Over the signs that hang there by day, under the hand. And those who run home are out in the street.
    app.hud.addChildAt(this.hud.view, app.hud.getChildIndex(play.hud.view) + 1);
    app.hud.addChildAt(this.hud.street, app.hud.getChildIndex(play.hud.view));
    return this.hud;
  }
  /** Behind the shutter, or behind the placard. How much is done, 0..1. */
  paint(ms: number): number {
    if (!this.on) return this.play.paint(ms);
    const signs = this.make().paint(ms / 2);
    return 0.3 * signs + 0.7 * this.play.paint(signs < 1 ? ms / 2 : ms);
  }

  // -------------------------------------------------------------------------------------------------------------- the drawer

  /** False if it will not be there tomorrow. */
  keep(): boolean {
    const { game } = this.play;
    if (!game.night || game.night.result) return true;
    this.store.set(KEYS.shift, '1');
    return this.store.set(KEYS.night, game.save());
  }

  // -------------------------------------------------------------------------------------------------------------- what happens

  /** Somebody at the wheel has something to say about it. */
  private say(lines: readonly string[] | string, after = 0): void {
    this.later.push({ at: this.time + after, text: typeof lines === 'string' ? lines : this.play.speech.line(`night ${lines[0]}`, lines) });
  }

  note(e: GameEvent): void {
    const { play, hud } = this;
    if (e.type === 'stamp') {
      // Won for good, whatever becomes of the night.
      if (this.story && bringStamps(this.story, play.game.state.album.won)) this.store.set(KEYS.save, this.story.save());
      return;
    }
    const { game, sound } = play;
    if (!this.on || !game.night) return;
    switch (e.type) {
      case 'hour':
        hud?.hour();
        sound.play('night', { what: 'hour', n: e.hour });
        this.say(NIGHT_TALK.hours[e.hour] ?? '', 0.5);
        break;
      case 'offers':
        this.say(NIGHT_TALK.road, 0.5);
        break;
      case 'homeward': {
        const { stage } = play;
        const at = play.city.lips();
        hud?.homeward(e.people, at.x, at.y, stage.toScreen(0, LANE).y);
        if (e.people > 0) stage.fx.fareNumber(at.x - 210, at.y - 170, e.people, { size: 0.9, coin: false, hold: 0.9 });
        break;
      }
      case 'wish': {
        hud?.wish(e.index, e.granted);
        const granted = game.night.wishes.filter((w) => w.state === 'granted').length;
        this.say(e.granted ? NIGHT_TALK.granted[Math.min(granted, 3) - 1]! : NIGHT_TALK.lost, 0.4);
        break;
      }
      case 'dawn':
        sound.play('night', { what: 'dawn' });
        this.say(NIGHT_TALK.dawn, 0.2);
        break;
      case 'nightOver':
        this.finish(e.result);
        break;
      default:
    }
  }
  private finish(result: NightResult): void {
    this.book = enterNight(this.book, result);
    this.store.set(KEYS.nights, packNights(this.book));
    this.store.drop(KEYS.night);
    this.store.drop(KEYS.shift);
    this.result = result;
    this.wait = OVER;
    this.say(this.book.record ? NIGHT_TALK.record : NIGHT_TALK.over, 0.3);
  }
  private show(result: NightResult): void {
    const { book, play } = this;
    const { night } = play.game;
    const names = (ids: readonly string[]): string[] => VISITORS.filter((v) => ids.includes(v.id)).map((v) => v.name);
    const granted = result.wishes.filter(Boolean).length;
    const n = book.nights;
    // Which one the best one was follows from its seed: they are counted from one.
    let best: number | null = null;
    for (let i = n; i > 0 && best === null; i--) if (nightSeed(i) === book.bestSeed) best = i;
    play.app.input.releaseAll();
    this.certificate.open({
      number: n, result, book, wishes: (night?.wishes ?? []).map(({ text, state }) => ({ text, state })), met: names(result.met), known: Object.keys(book.met).length, of: VISITORS.length, bestNight: best,
      share: [
        `ONE MORE PASSENGER, Night ${n}: ${result.title}`,
        `${big(result.score)} coins, ${granted} of 3 wishes.`,
        `${big(result.home)} people brought home in ${result.trips} ${result.trips === 1 ? 'stop' : 'stops'}.`,
        `Night ${n} is the same night for everybody. How is yours?`,
      ].join('\n'),
    });
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  /** Before anything else in a frame, by the clock on the wall. */
  update(real: number): void {
    const { curtain, certificate, play } = this;
    curtain.update(real);
    certificate.update(real, curtain.on || play.pause.isOpen);
    if (this.wait > 0 && this.result && !play.pause.isOpen && !play.stamps.isOpen) {
      this.wait -= real;
      if (this.wait <= 0) this.show(this.result);
    }
    const front = this.covers;
    if (!front && !this.front) return;
    // The paper, then the hand, then the shutter: it comes down before everything.
    const { hud } = play.app;
    if (certificate.isOpen && !play.pause.isOpen) hud.addChild(certificate.view, play.stage.front);
    if (curtain.on) hud.addChild(curtain.view);
    if (!front) hud.addChild(play.stage.front, play.stage.fx.over);
    this.front = front;
  }
  /** At the end of a frame of the game: its signs. */
  frame(dt: number, real: number): void {
    const { hud, play, result } = this;
    if (!hud || !this.on) return;
    this.time += dt;
    play.hud.corner = CORNER;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) play.speech.driver(this.later.splice(i, 1)[0]!.text, { hold: 2.4 });
    const { game, city } = play;
    const { night } = game;
    const inside = play.below.depth > 0;
    hud.update(real, night, { number: this.number, scale: play.hud.scale, choosing: game.city?.choosing ?? null, next: game.city?.next ?? null, who: inside || result ? null : city.talk.who, hidden: inside || play.plunge.on, riding: game.bus.phase === 'pull' || game.bus.phase === 'ride' });
  }

  // ------------------------------------------------------------------------------------------------------------------- input

  move(x: number, y: number): boolean {
    if (this.curtain.on) return true;
    return this.certificate.move(x, y);
  }
  down(x: number, y: number): boolean {
    if (this.curtain.on) return true;
    return this.certificate.down(x, y);
  }
  key(code: string): boolean {
    if (this.curtain.on) return true;
    return this.certificate.key(code);
  }

  state(): Record<string, unknown> {
    const { night } = this.play.game;
    return {
      on: this.on, open: this.open, number: this.number, offer: this.offer, covers: this.covers, curtain: this.curtain.state(), certificate: this.certificate.state(), hud: this.hud?.state() ?? null, book: this.book,
      glance: night && { ...night, offers: night.offers.map((o) => o.district) },
    };
  }
}
