import { Game, type Command, type GameEvent, type Refusal } from '../core/index.ts';
import { busBefore, hasStarted, type Before } from './before.ts';
import { BAND, ERROR } from '../core/data/text.ts';
import type { GameApp } from '../engine/app.ts';
import type { Hook } from '../engine/hook.ts';
import { printShop } from '../render/ink.ts';
import { Hud, modelOf } from '../ui/index.ts';
import { Air } from './air.ts';
import { Cost } from './cost.ts';
import { Crowd } from './crowd.ts';
import { Crew } from './crew.ts';
import { Debut } from './debut.ts';
import { Finale } from './finale.ts';
import { Gadgets } from './gadgets.ts';
import { Habits } from './habits.ts';
import { Hand } from './hand.ts';
import { Lessons } from './lessons.ts';
import { Leap } from './leap.ts';
import { LetGo } from './letgo.ts';
import { Moods } from './moods.ts';
import { Pause } from './pause.ts';
import type { Pilot } from './pilot.ts';
import { Works } from './works.ts';
import { Ride } from './ride.ts';
import { SettingsBox, type SettingId } from './settings.ts';
import { Show } from './show.ts';
import { Sound } from './sound.ts';
import { Speech } from './speech.ts';
import { Stage } from './stage.ts';
import { KEYS, type Store } from './store.ts';

export interface Options {
  store: Store;
  hook: Hook;
  seed: number;
  /** A saved game to go on with. */
  saved: string | null;
}

/** The game: one core, and everything that shows it. */
export class OnTheRoad {
  game: Game;
  readonly settings: SettingsBox;
  readonly crowd: Crowd;
  readonly stage: Stage;
  readonly hud: Hud;
  readonly hand: Hand;
  readonly sound: Sound;
  readonly speech: Speech;
  readonly show: Show;
  readonly lessons: Lessons;
  readonly debut: Debut;
  readonly finale: Finale;
  readonly gadgets: Gadgets;
  readonly habits: Habits;
  readonly moods: Moods;
  readonly letGo: LetGo;
  readonly air: Air;
  readonly leap: Leap;
  readonly crew: Crew;
  readonly works: Works;
  readonly ride: Ride;
  readonly pause: Pause;
  readonly cost = new Cost();
  /** A bot that plays instead of the player. */
  pilot: Pilot | null = null;
  /** Commands so far, and why the last one did nothing. */
  given = 0;
  refusal: Refusal | null = null;
  /** What was in the drawer at the start could not be read. */
  private broken = false;
  private unwatch: () => void = () => {};
  private bodies = 0;
  /** The mouse has moved, or a key was pressed: somebody is there, and the conductors keep their hands off the cord. */
  private stirred = false;

  constructor(readonly app: GameApp, private readonly o: Options) {
    this.settings = new SettingsBox(o.store);
    this.game = this.open(o.saved);
    this.crowd = new Crowd(this.game);
    this.stage = new Stage(app, this.crowd, BAND[0]!, this.game.belly !== null);
    this.hud = new Hud(app, { pullAway: () => this.pullCord(), buy: (part) => this.give({ type: 'buy', part }) === null, pause: () => this.pause.open() });
    this.sound = new Sound(this.stage, this.game, this.settings.now);
    this.speech = new Speech(this.stage, this.hud, this.game);
    this.hand = new Hand(this.stage, this.game, (c) => this.give(c));
    this.show = new Show(this.stage, this.hud, this.sound, this.speech, this.game);
    this.show.helper = () => this.hand.rest;
    this.lessons = new Lessons(this.stage, this.hud, this.hand, this.game);
    this.debut = new Debut(this.stage, this.hud, this.sound, this.speech, this.game);
    this.finale = new Finale(this.stage, this.hud, this.sound, this.speech, this.game);
    this.gadgets = new Gadgets(this.stage, this.hud, this.sound, (c) => this.give(c), this.game);
    this.habits = new Habits(this.stage, this.hud, this.game);
    this.moods = new Moods(this.stage, this.hud, this.sound, this.speech, (c) => this.give(c), this.game);
    this.ride = new Ride(this.stage, this.sound, this.moods.view, this.game);
    this.crew = new Crew(this.stage, this.hud, this.sound, this.speech, this.game);
    this.leap = new Leap(this.stage, this.hud, this.sound, this.speech, this.show, this.finale, this.game);
    this.air = new Air(this.stage, this.hud, this.sound, this.speech, (c) => this.give(c), this.game);
    this.works = new Works(this.stage, this.hud, this.sound, this.speech, this.game);
    this.lessons.air = this.air;
    this.hand.elsewhere = () => this.air.pose();
    this.letGo = new LetGo(this.stage, this.sound, this.speech);
    this.moods.more = (over) => this.letGo.draw(over);
    this.pause = new Pause(this);
    this.stage.front.addChild(this.works.under, this.hand.view);
    app.hud.addChild(this.hud.view, this.stage.front, this.stage.fx.over);
    this.crowd.hooks = {
      in: (_who, hole, slow) => this.sound.in(slow, hole),
      hit: (x, y, f) => this.sound.hit(x, y, f),
      land: (x, f) => this.sound.land(x, f),
    };
    this.hand.onRefusal = (why) => this.speech.refuse(why);
    this.hand.onDrop = (who, at) => this.letGo.drop(who, this.letGo.over(at));
    this.hand.onTired = (who, step) => this.speech.tired(who, step);
    this.begin(this.game);
    this.wire();
    if (this.broken) this.speech.sorry(ERROR.broken);
  }

  private open(saved: string | null): Game {
    if (saved) {
      const got = Game.load(saved);
      if (got.ok) {
        hasStarted(this.o.store, got.game, saved);
        return got.game;
      }
      // Whatever it is, it is not thrown away: somebody may still be able to mend it.
      this.o.store.set(KEYS.spare, saved);
      this.broken = true;
    }
    return Game.start(this.o.seed);
  }

  /** Go on with this game: a new one, a loaded one. The picture is built anew from its state. */
  begin(game: Game): void {
    this.unwatch();
    this.game = game;
    this.stage.open(game);
    this.crowd.reset(game);
    this.stage.begin(game);
    this.hand.reset(game);
    this.sound.reset(game);
    this.speech.reset(game);
    this.show.reset(game);
    this.lessons.reset(game);
    this.debut.reset(game);
    this.finale.reset(game);
    this.gadgets.reset(game);
    this.habits.reset(game);
    this.moods.reset(game);
    this.ride.reset(game);
    this.air.reset(game);
    this.leap.reset(game);
    this.crew.reset(game);
    this.works.reset(game);
    for (const key of Object.keys(this.settings.now) as SettingId[]) this.obey(key);
    this.unwatch = game.watch((e) => this.note(e));
  }

  /** One hidden picture, so that everything is on the graphics card before somebody looks. */
  warmUp(): void {
    this.frame(0);
    this.app.render();
  }

  /** Put this save in the place of the game. null, or why not, in words. */
  load(text: string): string | null {
    const got = Game.load(text);
    if (!got.ok) return ERROR[got.why];
    this.replace(got.game);
    return null;
  }
  /** Is there another bus in the drawer? */
  before(): Before | null {
    return busBefore(this.o.store, this.game);
  }
  /** Go on with that one. This one takes its place in the drawer. null, or why not, in words. */
  bringBack(): string | null {
    const game = this.before()?.game;
    if (!game) return ERROR.invalid;
    this.replace(game);
    return null;
  }
  startOver(): void {
    this.replace(Game.start(this.o.seed + Math.floor(this.game.state.time * 120) + 1));
  }
  private replace(game: Game): void {
    // What was there goes to a second drawer: nobody should lose a bus by a slip of the hand.
    this.o.store.set(KEYS.spare, this.game.save());
    this.begin(game);
    this.keep();
  }
  /** Into the drawer. The page also calls this when it goes away. */
  keep(): void {
    this.lessons.homeless = !this.o.store.set(KEYS.save, this.game.save());
  }

  /** Somebody goes away, and comes back: by the clock on the wall, that the game itself never looks at. The conductors may have a sack for them. */
  leave(now: number): void {
    this.keep();
    this.o.store.set(KEYS.left, String(now));
  }
  back(now: number): void {
    const left = Number(this.o.store.get(KEYS.left) ?? NaN);
    this.o.store.drop(KEYS.left);
    this.stirred = true;
    if (left > 0 && now > left) this.game.do({ type: 'away', seconds: (now - left) / 1000 });
  }

  /** A setting has changed. */
  private obey(key: SettingId): void {
    const { now } = this.settings;
    const { stage, sound } = this;
    if (key === 'music' || key === 'effects') sound.levels(now);
    else if (key === 'shake') stage.shake.strength = now.shake;
    else if (key === 'flash') stage.fx.reduceFlash = !now.flash;
    else if (key === 'print') stage.print.strength = now.print ? 1 : 0;
    else if (key === 'wideTiming') this.game.do({ type: 'assist', window: now.wideTiming ? 2 : 1 });
  }

  /** The cord: off we go; and when we are off, faster. */
  private pullCord(): boolean {
    const { phase } = this.game.bus;
    return this.give({ type: phase === 'pull' || phase === 'ride' ? 'rush' : 'pullAway' }) === null;
  }

  /** Every command goes through here. */
  give(c: Command): Refusal | null {
    this.given++;
    this.refusal = this.game.do(c);
    if (c.type === 'rush' && this.refusal === null) this.ride.hurry();
    return this.refusal;
  }

  private note(e: GameEvent): void {
    if (e.type === 'save') return this.keep();
    // Before anybody else looks: in the next act the belly is somebody else's.
    this.leap.note(e);
    this.lessons.note(e);
    this.crowd.note(e);
    this.hand.note(e);
    this.show.note(e);
    this.sound.note(e);
    this.speech.note(e);
    this.debut.note(e);
    this.finale.note(e);
    this.gadgets.note(e);
    this.habits.note(e);
    this.moods.note(e);
    this.air.note(e);
    this.crew.note(e);
    this.works.note(e);
  }

  private wire(): void {
    const { app, hand, hud, pause, gadgets, moods } = this;
    const { clock, input } = app;
    this.settings.on((key) => this.obey(key));
    app.canvas.style.cursor = 'none';
    clock.onStep((dt) => this.step(dt));
    clock.onFrame((dt) => this.frame(dt));
    const point = (x: number, y: number): void => {
      hand.move(x, y);
      this.stage.pointer = this.stage.toRoom(x, y);
      hand.over = hud.move(x, y) ?? (hand.held ? null : moods.move(x, y) ? 'shoo' : gadgets.move(x, y) ? 'thing' : this.air.move(x, y) ? 'vent' : null);
    };
    input.events.on('move', (p) => {
      this.stirred = true;
      if (pause.move(p.x, p.y)) hand.move(p.x, p.y);
      else point(p.x, p.y);
    });
    input.events.on('down', (p) => {
      if (pause.down(p.x, p.y)) return hand.move(p.x, p.y);
      point(p.x, p.y);
      if (hud.down(p.x, p.y)) {
        hand.pulls = hand.over === 'cord';
        return;
      }
      if (hand.over === 'shoo' || (hand.over === 'thing' && gadgets.press())) return;
      if (hand.over === 'vent' && this.air.grab()) return;
      // People before dough: a press on the belly is meant for the air in it, unless somebody hangs there.
      if (!hand.press()) this.air.press(p.x, p.y);
    });
    input.events.on('up', (p) => {
      if (pause.up(p.cancelled)) return;
      point(p.x, p.y);
      hand.pulls = false;
      hud.up();
      this.air.release(p);
      hand.release();
    });
    input.events.on('wheel', (w) => void pause.wheel(w.x, w.y, w.delta));
    input.events.on('leave', () => {
      pause.leave();
      hud.leave();
      hand.leave();
      hand.over = null;
      this.air.over = null;
    });
    input.events.on('keydown', ({ code }) => {
      this.stirred = true;
      if (pause.key(code) || hud.key(code)) return;
      const shift = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      // Whoever holds somebody at the door chooses with the arrows where they go in. Else they are for the dough.
      if (!hand.held && this.air.key(code, true, shift)) return;
      if (code === 'Space') hand.press(true);
      else if (code === 'ArrowUp' || code === 'ArrowRight') hand.choose(1);
      else if (code === 'ArrowDown' || code === 'ArrowLeft') hand.choose(-1);
      else if (code === 'KeyM') gadgets.shout();
      else if (code === 'KeyH') {
        // Whatever there is to do at this stop: chase the thieves away, take the one who waits to be asked.
        const guest = moods.help();
        if (guest !== null) hand.begin(guest, undefined, true);
      }
    });
    input.events.on('keyup', ({ code }) => {
      this.air.key(code, false, false);
      if (!pause.keyup(code) && (code === 'Space' || code === 'KeyH')) hand.release();
    });
  }

  private step(dt: number): void {
    if (this.pause.isOpen) return;
    const { cost } = this;
    for (let n = this.stage.warp.steps(dt); n > 0; n--) {
      cost.begin();
      this.pilot?.step();
      if (this.stirred) this.game.do({ type: 'here' });
      this.stirred = false;
      this.game.step(dt);
      cost.mark('core');
      this.hand.step(dt);
      this.air.step(dt, this.hand.at);
      this.letGo.step(dt);
      this.crowd.step(dt);
      this.debut.step(dt);
      cost.mark('crowd');
      if (this.bodies-- > 0) this.crowd.stepBodies(dt);
      cost.mark('bodies');
    }
  }

  private frame(real: number): void {
    const { stage, game, hud, hand, app, cost } = this;
    const { clock } = app;
    cost.begin();
    // Bodies are only for the eye: at high speed they get a few steps a frame, the numbers get all.
    this.bodies = clock.speed > 1.5 ? 2 : 6;
    this.pause.update(real);
    const dt = this.pause.isOpen ? 0 : real * stage.warp.speed;
    stage.pointer = stage.toRoom(hand.at.x, hand.at.y);
    // At a stop the number runs down as they get off; the new ones are in there somewhere already.
    const count = Math.max(game.live().people + stage.dough.leaving, this.crowd.leaving);
    this.finale.frame(dt);
    stage.update(dt, game, { rough: hand.lean, attention: null, plate: String(count) });
    const p = stage.places();
    Object.assign(hud.places.door, p.door);
    Object.assign(hud.places.wheels, p.wheels);
    const head = stage.rig.bus.spot('cab.window');
    const l = stage.onBus(head.x, head.y);
    const s = stage.toScreen(l.x, l.y);
    hud.places.driver.x = s.x + 82 * stage.camera.now.zoom;
    hud.places.driver.y = s.y - 22 * stage.camera.now.zoom;
    // Words do not go under a hand.
    hud.keepOff.length = 0;
    if (hand.over === null) hud.keepOff.push({ x: hand.shown.x - 230, y: hand.shown.y - 130, width: 330, height: 260 });
    if (game.state.parts['second-hand']) hud.keepOff.push({ x: hand.rest.x - 90, y: hand.rest.y - 90, width: 170, height: 180 });
    this.leap.frame(dt);
    hud.bolted.unit = stage.rig.bus.unit;
    cost.mark('stage');
    this.gadgets.frame(dt);
    this.habits.frame(dt);
    this.moods.frame(dt);
    this.air.frame(dt);
    this.crew.frame(dt);
    this.works.frame(dt, this.air.pose());
    this.ride.frame(dt);
    this.show.frame(dt);
    this.speech.frame(dt);
    this.lessons.frame(dt);
    if (this.lessons.teaches) this.speech.hush(1);
    this.debut.frame(dt, !this.lessons.writes);
    cost.mark('show');
    hud.update(real, this.lessons.shape(this.finale.shape({ ...modelOf(game), count })));
    cost.mark('hud');
    hand.frame(real);
    cost.mark('hand');
    stage.finish(dt, real);
    cost.mark('fx');
    this.sound.frame(real, { time: clock.time, speed: clock.speed }, true);
    cost.mark('sound');
    cost.end();
    // The menu is painted while the game runs already.
    if (printShop.jobs.length > 0) printShop.work(2);
  }
}
