import { Game, type Command, type GameEvent, type Refusal } from '../core/index.ts';
import { busBefore, hasStarted, type Before } from './before.ts';
import { BAND, ERROR } from '../core/data/text.ts';
import type { GameApp } from '../engine/app.ts';
import { Quality } from '../engine/quality.ts';
import type { Hook } from '../engine/hook.ts';
import { printShop } from '../render/ink.ts';
import { Hud, modelOf } from '../ui/index.ts';
import { CrowdView } from '../render/crowd/view.ts';
import { dusk, SceneView, noon, seaside } from '../render/scene.ts';
import { Air } from './air.ts';
import { Below } from './below.ts';
import { City } from './city/index.ts';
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
import { NightShift } from './night.ts';
import { Pause } from './pause.ts';
import type { Pilot } from './pilot.ts';
import { Plunge } from './plunge.ts';
import { Works } from './works.ts';
import { Ride } from './ride.ts';
import { SettingsBox, type SettingId } from './settings.ts';
import { Show } from './show.ts';
import { Sound } from './sound.ts';
import { Speech } from './speech.ts';
import { type Ground, Stage } from './stage.ts';
import { Stamps } from './stamps.ts';
import { KEYS, type Store } from './store.ts';
import { Usher } from './usher.ts';
import { viewOf } from './view.ts';
import { Voices } from './voices.ts';

export interface Options {
  store: Store;
  hook: Hook;
  seed: number;
  /** A saved game to go on with. */
  saved: string | null;
  /** And the night that was on when the page was closed. */
  night?: string | null;
}

/** The game: one core, and everything that shows it. */
export class OnTheRoad {
  game: Game;
  /** The same, seen from the bus in the street, wherever the hand is. What is below the street has views of its own. */
  outer: Game;
  readonly settings: SettingsBox;
  readonly quality: Quality;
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
  readonly below: Below;
  readonly plunge: Plunge;
  readonly usher: Usher;
  readonly voices: Voices;
  readonly city: City;
  readonly pause: Pause;
  readonly stamps: Stamps;
  readonly night: NightShift;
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
  /** The number that the picture showed last. */
  private heads = 0;
  /** The mouse has moved, or a key was pressed: somebody is there, and the conductors keep their hands off the cord. */
  private stirred = false;

  constructor(readonly app: GameApp, private readonly o: Options) {
    this.settings = new SettingsBox(o.store);
    this.quality = new Quality(app);
    this.quality.recall(o.store.get(KEYS.pace));
    this.quality.onPace = (pace) => void o.store.set(KEYS.pace, pace);
    // While somebody shoves, or something is in full swing, nobody changes the paper under it.
    this.quality.calm = () => this.waits || this.game.bus.phase === 'ride';
    const story = this.open(o.saved);
    this.night = new NightShift(this, o.store);
    this.game = this.night.wake(story, o.night ?? null) ?? story;
    const outer = (this.outer = viewOf(this.game, 0));
    const soft = this.game.belly !== null;
    this.crowd = new Crowd(outer);
    this.stage = new Stage(app, this.crowd, BAND[0]!, new SceneView(app, { seed: 7, setting: outer.city ? dusk : soft ? seaside : noon }), { soft });
    this.hud = new Hud(app, { pullAway: () => this.pullCord(), buy: (part) => this.give({ type: 'buy', part }) === null, pause: () => this.pause.open(), lit: () => void this.sound.play('coin', { step: 12, value: 0.6, x: 1100, gain: -5 }), out: (level) => this.below.want(level), shout: () => this.below.shout(), horn: () => this.city.blow() });
    this.sound = new Sound(this.stage, outer, this.settings.now);
    this.speech = new Speech(this.stage, this.hud, outer);
    this.hand = new Hand(this.stage, outer, (c) => this.give(c));
    this.show = new Show(this.stage, this.hud, this.sound, this.speech, outer);
    this.show.loud = () => this.finale.loud;
    this.show.helper = () => this.hand.rest;
    this.lessons = new Lessons(this.stage, this.hud, this.hand, outer);
    this.debut = new Debut(this.stage, this.hud, this.sound, this.speech, outer);
    this.finale = new Finale(this.stage, this.hud, this.sound, this.speech, outer);
    this.gadgets = new Gadgets(this.stage, this.hud, this.sound, (c) => this.give(c), outer);
    this.habits = new Habits(this.stage, this.hud, outer);
    this.moods = new Moods(this.stage, this.hud, this.sound, this.speech, (c) => this.give(c), outer);
    this.below = new Below({ app, game: this.game, home: this.stage, hud: this.hud, sound: this.sound, sheet: this.moods.view, give: (c) => this.give(c) }, this.hand, (to) => this.give({ type: 'dive', to }) === null);
    this.ride = new Ride(this.stage, this.sound, this.moods.view, outer);
    this.crew = new Crew(this.stage, this.hud, this.sound, this.speech, outer);
    this.leap = new Leap(this.stage, this.hud, this.sound, this.speech, this.show, this.finale, outer);
    this.air = new Air(this.stage, this.hud, this.sound, this.speech, (c) => this.give(c), outer);
    this.works = new Works(this.stage, this.hud, this.sound, this.speech, outer);
    this.plunge = new Plunge(this.stage, this.hud, this.sound, this.speech, this.finale, this.below);
    this.usher = new Usher(this.stage, this.hud, this.speech, this.below);
    this.voices = new Voices(this.hud, this.speech, this.below);
    this.city = new City({ stage: this.stage, hud: this.hud, hand: this.hand, sound: this.sound, speech: this.speech, give: (c) => this.give(c) }, outer);
    this.city.last.onDone = () => this.night.start();
    this.city.inside = () => this.below.depth > 0 || this.below.dive.flying;
    this.city.talk.window = () => this.below.glass(1);
    this.below.city = this.city;
    this.city.entry.up = () => this.below.depth > 0 && void this.give({ type: 'dive', to: 0 });
    this.lessons.air = this.air;
    this.hand.elsewhere = () => this.below.pose(this.hand.at) ?? (this.below.depth > 0 ? null : this.city.on ? this.city.pose() : this.air.pose());
    this.hand.belly = () => (this.below.depth > 0 || this.city.on ? null : this.air.meant(this.hand.at.x, this.hand.at.y));
    this.letGo = new LetGo(this.stage, this.sound, this.speech);
    this.moods.more = (over) => this.letGo.draw(over);
    this.pause = new Pause(this);
    this.stamps = new Stamps(this);
    this.stage.front.addChild(this.works.under, this.city.tools.under, this.hand.view);
    app.hud.addChild(this.hud.view, this.stage.front, this.stage.fx.over);
    this.crowd.hooks = {
      in: (_who, hole, slow) => this.sound.in(slow, hole),
      hit: (x, y, f) => this.sound.hit(x, y, f),
      land: (x, f) => this.sound.land(x, f),
    };
    this.hand.onRefusal = (why) => this.voice.refuse(why);
    this.hand.onDrop = (who, at) => this.below.depth === 0 && this.letGo.drop(who, this.letGo.over(at));
    this.hand.onTired = (who, step) => this.voice.tired(who, step);
    this.begin(this.game);
    if (this.night.on) this.night.make();
    this.wire();
    if (this.broken) this.speech.sorry(ERROR.broken);
  }

  /** Who speaks to the player: the driver of the bus under the hand. */
  private get voice(): Speech {
    return this.below.focus?.speech ?? this.speech;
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
    // Much is built now, and says nothing about how fast this machine is.
    this.quality.busy(3000);
    this.city.last.leave();
    // Saved while somebody was being pressed in: no finger is on the button now, and none would ever let go. They are first in line again.
    if (game.bus.hand?.down) {
      game.do({ type: 'aim', opening: null });
      game.do({ type: 'endShove' });
    }
    this.game = game;
    const outer = (this.outer = viewOf(game, 0));
    this.stage.open(outer);
    this.crowd.reset(outer);
    this.stage.begin(outer);
    this.city.reset(outer);
    this.hand.to(this.stage, outer);
    this.hand.reset(outer);
    this.sound.reset(outer);
    this.speech.reset(outer);
    this.show.reset(outer);
    this.lessons.reset(outer);
    this.debut.reset(outer);
    this.finale.reset(outer);
    this.gadgets.reset(outer);
    this.habits.reset(outer);
    this.moods.reset(outer);
    this.ride.reset(outer);
    this.air.reset(outer);
    this.leap.reset(outer);
    this.crew.reset(outer);
    this.works.reset(outer);
    this.below.reset(game, outer);
    this.plunge.reset(outer);
    this.usher.reset(outer);
    this.voices.reset(outer);
    // The end begins from a street that has been set up once, as if somebody had driven there.
    if (outer.city && outer.city.stage !== 'work' && !outer.night) this.frame(0);
    this.city.last.reset(outer);
    for (const key of Object.keys(this.settings.now) as SettingId[]) this.obey(key);
    this.unwatch = game.watch((e) => this.note(e));
  }

  /** While the street is hidden: paint for about so many milliseconds. Returns how much is done, 0..1. */
  paint(ms: number): number {
    this.ordered = Math.max(this.ordered, printShop.jobs.length);
    const own = this.city.on ? 0.5 : 1;
    if (!printShop.work(ms)) return own * (1 - printShop.jobs.length / this.ordered);
    this.ordered = 0;
    return own + (1 - own) * this.city.paint(ms);
  }
  private ordered = 0;

  /** One hidden picture, so that everything is on the graphics card before somebody looks. In steps, with a frame of the page between them. */
  *warmUp(): Generator<void, void> {
    this.below.arrive();
    this.frame(0);
    yield;
    // A crowd of many thousands needs its giants first.
    for (let i = 0; CrowdView.busy && i < 600; i++) {
      this.frame(0);
      yield;
    }
    this.app.render();
    yield;
  }

  /** The million, and the way there. In a night it waits behind it. */
  get story(): Game {
    return this.night.story ?? this.game;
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
    return busBefore(this.o.store, this.story);
  }
  /** Go on with that one. This one takes its place in the drawer. null, or why not, in words. */
  bringBack(): string | null {
    const game = this.before()?.game;
    if (!game) return ERROR.invalid;
    this.replace(game);
    return null;
  }
  /** A new game. The stamps stay in the album: they have been won. */
  startOver(): void {
    const { time, album } = this.story.state;
    this.replace(Game.start(this.o.seed + Math.floor(time * 120) + 1, undefined, album.won));
  }
  private replace(game: Game): void {
    // What was there goes to a second drawer: nobody should lose a bus by a slip of the hand.
    this.o.store.set(KEYS.spare, this.story.save());
    this.night.drop();
    this.begin(game);
    this.keep();
  }
  /** Into the drawer. The page also calls this when it goes away. */
  keep(): void {
    if (this.night.on) return void (this.lessons.homeless = !this.night.keep());
    this.lessons.homeless = !this.o.store.set(KEYS.save, this.game.save());
  }

  /** Somebody goes away, and comes back: by the clock on the wall, that the game itself never looks at. The conductors may have a sack for them. */
  leave(now: number): void {
    this.keep();
    // Nobody works on in a night that nobody plays.
    if (!this.night.on) this.o.store.set(KEYS.left, String(now));
  }
  back(now: number): void {
    const left = Number(this.o.store.get(KEYS.left) ?? NaN);
    this.o.store.drop(KEYS.left);
    this.stirred = true;
    if (left > 0 && now > left && !this.night.on) this.game.do({ type: 'away', seconds: (now - left) / 1000 });
  }

  /** A setting has changed. */
  private obey(key: SettingId): void {
    const { now } = this.settings;
    const { stage, sound } = this;
    if (key === 'music' || key === 'effects') sound.levels(now);
    else if (key === 'shake') stage.shake.strength = now.shake;
    else if (key === 'flash') stage.fx.reduceFlash = !now.flash;
    else if (key === 'print') stage.print.strength = now.print ? 1 : 0;
    else if (key === 'quality') this.quality.set(now.quality);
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
    this.stamps.note(e);
    this.night.note(e);
    // From the empty stop on there is only one who tells what happens.
    if (this.city.last.active) return this.city.last.note(e);
    // Before anybody else looks: in the next act the belly is somebody else's.
    this.leap.note(e);
    // Inside the purse only comes when something falls into it.
    if ((e.type === 'folding' && e.by === 'you' && e.receipt.tips > 0) || (e.type === 'folded' && e.coins > 0)) this.lessons.coins = 2.6;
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
    this.below.note(e);
    this.plunge.note(e);
    this.usher.note(e);
    this.voices.note(e);
    this.city.note(e);
    this.city.last.note(e);
    if (this.city.last.active) this.below.dive.set(0);
    if (e.type === 'act') this.quality.busy(5000);
    if (e.type === 'act' && e.act === 'city') {
      this.show.fit();
      // Whoever waited at the next stop of the old town waits there still.
      this.moods.reset(this.outer);
    }
  }

  private wire(): void {
    const { app, hand, hud, pause, stamps, gadgets, moods, night } = this;
    const { clock, input } = app;
    const { last } = this.city;
    this.settings.on((key) => this.obey(key));
    app.canvas.style.cursor = 'none';
    clock.onStep((dt) => this.step(dt));
    clock.onFrame((dt) => this.frame(dt));
    const point = (x: number, y: number): void => {
      hand.move(x, y);
      const { below } = this;
      // While the map lies there it is all there is. At night there are three cards instead.
      const board = !hand.held && below.depth === 0 && ((night.on && night.hud?.move(x, y)) || this.city.board.move(x, y));
      if (this.city.board.isOpen) hud.leave();
      const on = board ? 'above' : hud.move(x, y);
      // A held hand has no eyes for windows, and inside there is nothing of what hangs on the big bus.
      if (on || hand.held) hand.over = on;
      else if (below.over(x, y) !== null) hand.over = 'glass';
      else if (below.depth > 0) hand.over = below.focus?.odd.move(x, y) ? 'thing' : null;
      else if (this.city.on) {
        this.city.grip.move(x, y);
        hand.over = null;
      } else {
        this.stage.pointer = this.stage.toRoom(x, y);
        hand.over = moods.move(x, y) ? 'shoo' : gadgets.move(x, y) ? 'thing' : this.air.move(x, y) ? 'vent' : null;
      }
    };
    input.events.on('move', (p) => {
      this.stirred = true;
      if (pause.move(p.x, p.y) || night.move(p.x, p.y)) hand.move(p.x, p.y);
      else if (last.active) last.move(p.x, p.y);
      else if (stamps.move(p.x, p.y) || stamps.isOpen) {
        // It points at the booklet, and nothing behind it lights up.
        hud.leave();
        hand.move(p.x, p.y);
        hand.over = 'above';
      } else point(p.x, p.y);
    });
    input.events.on('down', (p) => {
      if (pause.down(p.x, p.y) || night.down(p.x, p.y)) return hand.move(p.x, p.y);
      if (last.active) return last.down(p.x, p.y);
      if (stamps.down(p.x, p.y)) return hand.move(p.x, p.y);
      point(p.x, p.y);
      if (this.below.depth === 0 && ((night.on && night.hud?.down(p.x, p.y)) || this.city.board.down(p.x, p.y))) return;
      if (hud.down(p.x, p.y)) {
        hand.pulls = hand.over === 'cord';
        return;
      }
      if (hand.over === 'glass') return this.below.want(this.below.over(p.x, p.y));
      if (this.below.depth > 0) return void (hand.over === 'thing' && this.below.focus?.odd.pick() ? 0 : hand.press());
      if (this.city.on) return this.city.down(p.x, p.y);
      if (hand.over === 'shoo' || (hand.over === 'thing' && gadgets.press())) return;
      if (hand.over === 'vent' && this.air.grab()) return;
      // People before dough: a press on the belly is meant for the air in it, unless somebody hangs there.
      if (!hand.press()) this.air.press(p.x, p.y);
    });
    input.events.on('up', (p) => {
      if (pause.up(p.cancelled) || night.covers) return;
      if (last.active) return last.up();
      if (stamps.up()) return;
      point(p.x, p.y);
      if (this.city.board.map?.up()) return;
      hand.pulls = false;
      hud.up();
      this.air.release(p);
      hand.release(p.cancelled);
    });
    input.events.on('wheel', (w) => {
      this.stirred = true;
      if (!pause.wheel(w.x, w.y, w.delta) && !pause.isOpen && !night.covers && !last.active && !stamps.wheel(w.delta)) this.below.wheel(w.delta);
    });
    input.events.on('leave', () => {
      pause.leave();
      stamps.leave();
      this.city.board.map?.leave();
      hud.leave();
      hand.leave();
      hand.over = null;
      this.air.over = null;
    });
    input.events.on('keydown', ({ code }) => {
      this.stirred = true;
      // While the book is open Esc shuts it, and P has nothing to say.
      if (!pause.isOpen && night.key(code)) return;
      if (stamps.isOpen ? stamps.key(code) : pause.key(code)) return;
      if (last.active) return void last.key(code, true);
      if (stamps.key(code)) return;
      if (this.below.depth === 0 && this.city.on && ((night.on && night.hud?.key(code)) || this.city.board.key(code))) return;
      if (hud.key(code)) return;
      const shift = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      if (code === 'Tab') return this.below.tab(shift);
      const inside = this.below.depth > 0;
      if (this.city.on && !inside) return code === 'KeyM' ? hud.blow() : this.city.key(code);
      // Whoever holds somebody at the door chooses with the arrows where they go in. Else they are for the dough.
      if (!hand.held && !inside && this.air.key(code, true, shift)) return;
      if (code === 'Space') hand.press(true);
      else if (code === 'ArrowUp' || code === 'ArrowRight') hand.choose(1);
      else if (code === 'ArrowDown' || code === 'ArrowLeft') hand.choose(-1);
      else if (code === 'KeyM') inside ? this.give({ type: 'use', part: 'megaphone' }) : gadgets.shout();
      else if (code === 'KeyT' && inside) this.below.shout();
      else if (code === 'KeyH' && inside) this.below.focus?.odd.pick();
      else if (code === 'KeyH') {
        // Whatever there is to do at this stop: chase the thieves away, take the one who waits to be asked.
        const guest = moods.help();
        if (guest !== null) hand.begin(guest, undefined, true);
      }
    });
    input.events.on('keyup', ({ code, cancelled }) => {
      if (last.active) return void last.key(code, false);
      if (night.covers) return;
      this.air.key(code, false, false);
      if (!pause.keyup(code) && (code === 'Space' || code === 'KeyH')) hand.release(cancelled);
    });
  }

  /** Somebody reads: the street stands still. */
  private get waits(): boolean {
    return this.pause.isOpen || this.stamps.isOpen || this.night.holds;
  }

  private step(dt: number): void {
    if (this.waits) return;
    const { cost, below } = this;
    for (let n = this.stage.warp.steps(dt); n > 0; n--) {
      cost.begin();
      this.pilot?.step();
      if (this.stirred) this.game.do({ type: 'here' });
      this.stirred = false;
      this.game.step(dt);
      cost.mark('core');
      if (this.city.last.active) continue;
      this.hand.step(dt);
      this.air.step(dt, this.hand.at);
      this.letGo.step(dt);
      this.crowd.step(dt);
      this.debut.step(dt);
      cost.mark('crowd');
      if (--this.bodies >= 0 && below.street) this.crowd.stepBodies(dt);
      below.step(dt, this.bodies + 1);
      cost.mark('bodies');
    }
  }

  private frame(real: number): void {
    // Behind the shutter another game may take the place of this one: before anybody looks at it.
    this.night.update(real);
    const { stage, outer, hud, hand, app, cost, below } = this;
    const { clock } = app;
    cost.begin();
    // Bodies are only for the eye: at high speed they get a few steps a frame, the numbers get all.
    this.bodies = clock.speed > 1.5 ? 2 : 6;
    this.pause.update(real);
    this.stamps.update(real);
    const { waits } = this;
    hand.points = waits;
    // Tools and lamps that hang with the hand do not lie on the menu.
    this.works.under.renderable = this.city.tools.under.renderable = !waits;
    const dt = waits ? 0 : real * stage.warp.speed;
    // Nobody is in the hand, nobody screams, nothing rolls: a moment in which a picture may take a little longer.
    const { bus } = outer;
    below.calm = waits || (bus.phase === 'board' && !hand.held && bus.scream === null && stage.warp.speed === 1 && below.depth === 0);
    if (this.city.last.frame(waits ? 0 : real)) {
      stage.rest(real);
      cost.mark('stage');
      this.sound.frame(real, { time: clock.time, speed: clock.speed }, false);
      cost.mark('sound');
      return cost.end();
    }
    below.begin(dt, real);
    const inside = below.depth > 0;
    stage.pointer = inside ? { x: -900, y: -420 } : stage.toRoom(hand.at.x, hand.at.y);
    // At a stop the number runs down as they get off; the new ones are in there somewhere already.
    // And most of a district that has been spat out turns round at once: neither the sign nor the plate shows the fright.
    const { people } = outer.live();
    let count = Math.max(people + stage.dough.leaving, people + (outer.city?.back ?? 0), this.crowd.leaving);
    // Between two acts nobody is aboard by the rules, and they sit there still.
    if (bus.phase === 'change') count = Math.max(count, this.heads);
    this.heads = count;
    this.finale.frame(dt);
    this.city.before(dt);
    if (below.street) stage.update(dt, outer, { rough: inside ? 0 : hand.lean, attention: null, plate: String(count) });
    if (below.street) this.city.frame(dt);
    below.update(dt, hand.at);
    const { focus } = below;
    if (focus) count = Math.max(focus.game.live().people, 0);
    this.place(focus?.stage ?? stage);
    // Words do not go under a hand.
    hud.keepOff.length = 0;
    if (hand.over === null) hud.keepOff.push({ x: hand.shown.x - 230, y: hand.shown.y - 130, width: 330, height: 260 });
    if (!inside && outer.state.parts['second-hand']) hud.keepOff.push({ x: hand.rest.x - 90, y: hand.rest.y - 90, width: 170, height: 180 });
    this.leap.frame(dt);
    this.plunge.frame(dt);
    this.lessons.clear = this.plunge.on;
    hud.bolted.unit = stage.rig.bus.unit;
    cost.mark('stage');
    // What hangs on the big bus moves only while somebody can see it.
    if (below.street) {
      this.moods.frame(dt);
      this.air.frame(dt);
      // What Acts I and II have bolted on and hired is small now, and out of the picture.
      const old = !this.city.on;
      for (const part of [this.gadgets, this.crew, this.works]) for (const v of part.views) v.renderable = old;
      if (old) {
        this.gadgets.frame(dt);
        this.habits.frame(dt);
        this.crew.frame(dt);
        this.works.frame(dt, this.air.pose());
      }
    }
    this.ride.frame(dt);
    this.show.frame(dt);
    this.speech.far = inside;
    this.speech.frame(dt);
    this.lessons.inside = inside;
    this.lessons.frame(dt);
    if (this.lessons.teaches) this.speech.hush(1);
    this.debut.frame(dt, !this.lessons.writes);
    below.finish(dt, real);
    this.usher.frame(dt, hand.held);
    this.voices.frame(dt);
    this.city.finish(dt, real);
    this.night.frame(dt, real);
    cost.mark('show');
    hud.tall = stage.dough.on;
    const model = { ...modelOf(focus?.game ?? outer), count, ...below.above() };
    // The sign speaks of the bus in the street.
    if (inside) model.goal = null;
    hud.update(real, focus ? this.usher.shape(model) : this.lessons.shape(this.finale.shape(this.city.shape(model))));
    cost.mark('hud');
    stage.finish(dt, real);
    below.lay(dt, hand.at);
    hand.frame(real);
    cost.mark('hand');
    cost.mark('fx');
    this.sound.frame(real, { time: clock.time, speed: clock.speed }, true, below.dive.deep);
    cost.mark('sound');
    cost.end();
    // The menu is painted while the game runs already.
    if (printShop.jobs.length > 0) printShop.work(2);
  }

  /** Where the signs find door, wheels and driver of the bus under the hand. */
  private place(stage: Stage<Ground>): void {
    const { places } = this.hud;
    if (this.city.on && stage === (this.stage as Stage<Ground>)) return this.city.places(places);
    const p = stage.places();
    Object.assign(places.door, p.door);
    Object.assign(places.wheels, p.wheels);
    const head = stage.rig.bus.spot('cab.window');
    const l = stage.onBus(head.x, head.y);
    const s = stage.toScreen(l.x, l.y);
    places.driver.x = s.x + 82 * stage.camera.now.zoom;
    places.driver.y = s.y - 22 * stage.camera.now.zoom;
  }
}
