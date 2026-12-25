import type { Game, GameEvent } from '../core/index.ts';
import { type BusState, Dive, type Place } from '../render/dive.ts';
import { DiveNews } from './depths.ts';
import type { HandPose } from '../render/hand.ts';
import { printShop } from '../render/ink.ts';
import { Floor, type House } from './floor.ts';
import type { Knock } from './knock.ts';
import { ParcelPrints } from './parcels.ts';
import { Plates } from './plates.ts';
import { Tricks } from './tricks.ts';
import { ABOVE } from '../core/data/text3.ts';
import type { AboveView, HudModel } from '../ui/index.ts';
import type { Rect } from '../render/street/types.ts';
import type { Hand } from './hand.ts';
import type { Spot } from './stage.ts';

/** The window in the belly, as the core names places there; and how large it is. */
export const PANE = { x: 0.43, y: 0.56, size: 0.3 } as const;
/** From so many people on the rooms are made ready: long before anybody can go there. A minute of painting each, a little in every frame. */
const AHEAD = [1300, 7000] as const;

/** What is said at once when somebody reaches for what cannot be yet. (Words of Act III: at home in `core/data/text3.ts`.) */
const ANSWERS = {
  /** From behind the little light, after two thousand: whoever presses it has asked for the next stop. */
  knock: ['Next stop, please!', 'We get out here!', 'Ding! In here!'],
  /** From behind the curtain, before there are enough people in the belly for a bus. */
  curtain: ['Not yet! We are dressing.', 'More people first!', 'Knock when it is full!'],
  /** Through the smallest window of all nobody fits, not even we. */
  speck: ['That one is for ants.', 'Not even one leg.', 'Only for looking.'],
  /** The driver, when the cord is pulled before anybody was shoved. */
  first: ['One shove first. Then we go.', 'Not without a shove!', 'Shove one in, then pull.'],
} as const;

/** Not a level, but something to take: see `over` and `want`. */
const PARCEL = -1;

const NOBODY: Pick<HudModel, 'above' | 'callsUp'> = { above: [], callsUp: 0 };

/**
 * Act III: everything below the street. One camera that dives through windows (`render/dive.ts`), and behind each window a `Floor` with a bus
 * of its own. It knows where the hand is, which worlds have to be drawn, and who is spoken to: `focus` is the floor under the hand, null = the
 * street, and then all is as it was.
 *
 * The core decides who may go where. What it says is `dived`, and the camera follows from wherever it is.
 */
export class Below {
  readonly dive: Dive;
  /** By level; 0 is the street, which is no floor. */
  readonly floors: (Floor | null)[] = [null, null, null];
  private game: Game;
  private outer!: Game;
  private frames = 0;
  /** The bus of this level has its window. The first one is cut in as the act begins: see `plunge.ts`. */
  open = false;
  /** In Act IV the window has another place, and is only there when somebody calls. */
  city: { readonly on: boolean; window(): (Spot & { size: number }) | null } | null = null;
  /** Nothing moves that an eye follows: time for the heavy work. */
  calm = true;
  private waited = 0;
  readonly news: DiveNews;
  /** The three tricks: a parcel on the roof, one rope for two, and the one that ticks. */
  readonly tricks: Tricks;
  /** What is advised in Act III hangs on cards beside the crowd. */
  readonly plates: Plates;
  /** The little light of Act II, where the first window will be. */
  knock: Knock | null = null;
  /** How often each answer was given: they take turns. */
  private readonly given = new Map<keyof typeof ANSWERS, number>();

  constructor(readonly house: House, private readonly hand: Hand, private readonly dove: (to: number) => boolean) {
    this.game = house.game;
    const { app, home } = house;
    this.dive = new Dive(app);
    this.dive.world(0).addChild(home.street.view);
    app.scene.addChild(this.dive.view);
    home.bend = (aim) => this.dive.bend(0, aim);
    this.news = new DiveNews(this, house);
    this.plates = new Plates(app, house.hud);
    this.tricks = new Tricks(house, this, hand);
    house.sound.within = (level) => this.floors[level] ?? null;
    // Whoever pulls the cord in vain hears why, and sees whom to shove.
    const { cord } = house.hud;
    const { onPull } = cord;
    cord.onPull = () => {
      const goes = onPull();
      if (goes === false) this.stays();
      return goes;
    };
  }

  /** `street` = the view of the bus out there. */
  reset(game: Game, street: Game): void {
    this.game = game;
    this.outer = street;
    this.house.game = game;
    const { inside } = game;
    this.open = inside !== null;
    for (const f of this.floors) f?.reset(game);
    this.dive.set(inside?.depth ?? 0);
    this.dive.curtain.snap((inside?.deepest ?? 0) > 0 ? 1 : 0);
    this.waited = 99;
    this.turn();
    this.plates.clear();
    this.tricks.reset(game);
    // Whoever comes back finds everything as it was, at once: while the page opens the rooms are painted with all the rest, behind the paper.
    if (this.wanted === 0) return;
    this.dive.order(this.wanted);
    if (!printShop.patient) this.arrive();
  }
  /** All that can be wanted soon is there, now. */
  arrive(): void {
    if (this.wanted === 0) return;
    this.dive.rush(this.wanted);
    const prints = (this.house.home.dough.prints ??= new ParcelPrints());
    while (!prints.work());
    for (let level = 1; level <= this.wanted; level++) this.build(level);
  }
  /** Down to this level the rooms have to be there, by what the player has reached. */
  private get wanted(): number {
    const { best } = this.game.state;
    return Math.max(this.game.inside?.deepest ?? 0, AHEAD.filter((n) => best >= n && this.game.belly).length);
  }

  /** Whoever shouts into the speaking tube in here is heard by the driver out there, and off they go. */
  shout(): void {
    const { hud, give, sound } = this.house;
    if (this.depth === 0 || !this.game.state.parts['tube']) return;
    hud.above.speak();
    sound.play('press', { down: true, x: hud.above.plates[0].at.x });
    give({ type: 'use', part: 'tube' });
  }

  /** The floor under the hand. */
  get focus(): Floor | null {
    return this.floors[this.game.inside?.depth ?? 0] ?? null;
  }
  get depth(): number {
    return this.game.inside?.depth ?? 0;
  }
  /** What one looks at is the street, or a part of it. */
  get street(): boolean {
    return this.dive.sees(0) > 0;
  }
  floor(level: number): Floor | null {
    return this.floors[level] ?? null;
  }

  /** The hand, the voices and the signs go where the player is. */
  private turn(): void {
    const { house, floors, focus, hand } = this;
    for (const f of floors) f?.quiet(f !== focus);
    const [stage, game] = focus ? [focus.stage, focus.game] : [house.home, this.outer];
    hand.to(stage, game);
  }
  // ---------------------------------------------------------------------------------------------------------------------- the core

  note(e: GameEvent): void {
    if (e.type === 'dived') {
      this.build(e.to);
      // What was said stays where it was said.
      this.house.hud.bubbles.hush();
      this.dive.go(e.to, e.seconds);
      this.turn();
    } else if (e.type === 'act' && e.act === 'inside') this.reopen();
    for (const f of this.floors) f?.note(e);
    this.house.home.dough.parcels?.note(e);
    this.tricks.note(e);
    this.news.note(e);
  }
  private reopen(): void {
    for (const f of this.floors) f?.reset(this.game);
  }

  // --------------------------------------------------------------------------------------------------------------------- the player

  /** Go there: in, out, or bump against the glass, and somebody behind it says why. */
  want(to: number | null): void {
    if (to === null) return;
    if (to === PARCEL) return this.tricks.grab();
    if (!this.open) return this.ring(true);
    if (this.dove(to)) return;
    const { dive } = this;
    const { to: here } = dive.way;
    dive.bump(to > here ? 'in' : 'out');
    if (to > here && to > dive.deepest) this.answer(to === 1 ? 'curtain' : 'speck', this.glass(to));
  }
  wheel(delta: number): void {
    if (this.open) this.want(this.dive.wheel(delta));
    else if (delta < 0) this.ring(false);
  }
  /** Tab, and with shift back. */
  tab(back: boolean): void {
    if (this.open) this.want(this.dive.toggle(back));
    else this.ring(false);
  }
  /** What a press here would do: go to that level, or take the parcel; null = nothing of ours. */
  over(x: number, y: number): number | null {
    if (this.open) return this.dive.tap(x, y) ?? (this.tricks.over(x, y) ? PARCEL : null);
    const { knock } = this;
    if (!knock) return null;
    return (knock.hot = knock.hit(x, y)) ? 1 : null;
  }

  /**
   * The light after the two thousandth is a bell push, as in any bus: whoever presses it wants to get out at the next stop. So the cord is pulled,
   * off we go, and at the end of that ride there is a street in there. Without `go` they only knock back.
   */
  private ring(go: boolean): void {
    const { knock, house: { hud, sound } } = this;
    if (!knock?.on || !knock.answer()) return;
    const { x, y } = knock.at;
    sound.play('press', { down: true, x });
    if (go) hud.cord.pull();
    // After the pull, for then everybody else falls silent.
    this.answer('knock', { x, y, size: 0.2 });
  }
  /** One of their lines, from this place of the screen. */
  private answer(what: keyof typeof ANSWERS, at: (Spot & { size: number }) | null): void {
    if (at) this.house.hud.say(this.line(what), at.x + 6, at.y - 14 * at.size, { who: what, hold: 1.9, head: 200 * at.size });
  }
  private line(what: keyof typeof ANSWERS): string {
    const n = this.given.get(what) ?? 0;
    this.given.set(what, n + 1);
    return ANSWERS[what][n % ANSWERS[what].length]!;
  }
  /** The bus does not leave a stop before anybody was shoved: the driver says so, and the first in line hops. */
  private stays(): void {
    const { focus, house: { home, hud } } = this;
    const game = focus?.game ?? this.outer;
    const { bus } = game;
    if (bus.phase !== 'board' || bus.trip.last !== null || (bus.queue.length === 0 && !bus.hand) || (!focus && this.city?.on)) return;
    const { x, y } = hud.places.driver;
    hud.say(this.line('first'), x - 34, y - 4, { who: 'driver', hold: 1.7, head: 66 * (focus?.stage ?? home).scale });
    (focus?.crowd ?? home.crowd).beckon();
  }

  /** The hand on its way through the window: it goes first. */
  pose(at: Spot): HandPose | null {
    if (!this.dive.flying) return this.tricks.pose(at);
    const p = this.dive.hand(at.x, at.y);
    return { x: p.x, y: p.y, gesture: 'push', angle: 0, press: 0.2, scale: 0.82 * p.scale };
  }

  // ------------------------------------------------------------------------------------------------------------------------ time

  step(dt: number, bodies: number): void {
    const { dive } = this;
    for (let level = 1; level < this.floors.length; level++) {
      const f = this.floors[level];
      if (!f) continue;
      // Whoever is seen through a window gets by with a third of the care.
      f.step(dt, f.own ? bodies > 0 : dive.sees(level) > 0 && bodies > 4);
    }
  }

  /** Rooms are ordered long before, and one after the other. */
  private stock(real: number): void {
    const { best } = this.game.state;
    const { inside } = this.game;
    const deepest = this.wanted;
    this.waited = this.calm || this.waited > 90 || (best >= 2000 && !this.ready) ? 0 : this.waited + real;
    this.dive.heavy = this.waited === 0;
    this.dive.stock(deepest);
    this.clear();
    this.dive.paint(3);
    if (deepest > 0 && this.dive.ready(1)) (this.house.home.dough.prints ??= new ParcelPrints()).work();
    this.dive.deepest = this.open ? (inside?.deepest ?? 0) : 0;
    // Until somebody in there wants a bus the curtain stays shut, but for one look.
    this.dive.curtain.target = (inside?.deepest ?? 0) > 0 || this.dive.way.peek > 0 ? 1 : 0;
    for (const level of [1, 2] as const) if (this.dive.heavy && this.dive.ready(level) && !this.floors[level]) {
      this.build(level);
      break;
    }
  }
  /** A new game knows nothing of windows, and its rooms are given back: with them goes whatever stood in there. */
  private clear(): void {
    this.floors.forEach((f, level) => {
      if (!f || this.dive.room(level) === f.stage.street) return;
      f.leave();
      this.floors[level] = null;
    });
  }
  private build(level: number): void {
    const room = level > 0 ? this.dive.room(level as 1 | 2) : null;
    if (!room || this.floors[level]) return;
    const f = (this.floors[level] = new Floor(level as 1 | 2, room, this.house));
    f.stage.bend = (aim) => this.dive.bend(level, aim);
    f.reset(this.game);
    this.turn();
  }

  /** Before anything is drawn: where is the camera? */
  begin(dt: number, real: number): void {
    this.frames++;
    this.stock(real);
    this.dive.step(dt);
    this.lens();
    this.news.heard(this.dive.takeNews());
  }
  /** Where each world is on the screen, for whoever asks its stage. */
  private lens(): void {
    const { dive, house, floors } = this;
    for (let level = 0; level < floors.length; level++) {
      const stage = level === 0 ? house.home : floors[level]?.stage;
      if (!stage) continue;
      const { x, y } = dive.toScreen(level, 0, 0);
      Object.assign(stage.lens, { x, y, k: Math.max(1e-3, dive.scale(level)) });
    }
  }

  /** The worlds below the street, as far as they are seen. After the street. */
  update(dt: number, pointer: Spot): void {
    const { dive, floors } = this;
    for (const level of [1, 2] as const) {
      const room = dive.room(level);
      if (!room?.ready) continue;
      const sees = dive.sees(level);
      if (sees === 0) continue;
      const f = floors[level];
      const own = f?.own ?? false;
      if (f) f.frame(dt, own ? this.hand.lean : 0, own ? pointer : null);
      else {
        // Nobody has built a bus there yet: a street that waits.
        Object.assign(room.camera, { x: 960, y: 540, zoom: 1 });
        dive.bend(level, room.camera);
        room.update(dt, { place: 0, drive: 0, breath: this.lungs, strain: 0 });
      }
    }
    const speck = dive.room(3);
    if (speck?.ready && dive.sees(3) > 0) speck.update(dt, { outerStrain: floors[2]?.stage.shown ?? 0, outerBreath: this.lungs, breath: this.lungs });
  }
  private get lungs(): number {
    return Math.acos(-this.game.breath.air) / (2 * Math.PI);
  }

  /** Last: everything has moved, and it is known where the windows are. */
  lay(dt: number, pointer: Spot): void {
    const { house, floors, dive } = this;
    const { home } = house;
    const { state, breath } = this.game;
    const windows: (Place | null)[] = [this.pane, floors[1]?.window() ?? null, floors[2]?.window() ?? null];
    const bus = (level: number): BusState | undefined => {
      const b = level === 0 ? state.bus : this.game.inside?.buses[level - 1]?.bus;
      if (!b) return undefined;
      const stage = level === 0 ? home : floors[level]?.stage;
      const board = b.phase === 'board';
      return { strain: board ? Math.min(1, this.game.strain(b)) : Math.min(0.3, stage?.shown ?? 0), breath: breath.air, scream: b.scream !== null };
    };
    dive.lay(dt, { windows, buses: [bus(0), bus(1), bus(2)], pointer: this.hand.held || this.tricks.drags ? null : pointer, keep: this.signs });
  }
  /** What one wants to read in there, whoever pushes in: how many, on which bus, and the plate. */
  private get signs(): readonly Rect[] {
    const { focus, house: { hud } } = this;
    if (!focus) return [];
    const { stage } = focus;
    const { plate } = stage.rig.bus;
    const l = stage.onBus(plate.x, plate.y);
    const { x, y } = stage.toScreen(l.x, l.y);
    const k = stage.scale;
    const pause = hud.sign.pauseAt;
    const r = 44 * hud.scale;
    return [hud.count.rect, ...hud.above.rects, { x: pause.x - r, y: pause.y - r, width: 2 * r, height: 2 * r }, { x: x - 92 * k, y: y - 40 * k, width: 184 * k, height: 80 * k }];
  }
  /** The window of the belly: sewn in when the act begins, gone with a burst. */
  private get pane(): Place | null {
    const { home } = this.house;
    const { dough } = home;
    if (!this.open || !dough.on || this.game.state.bus.phase === 'burst') return null;
    const own = this.city?.on ? this.city.window() : null;
    if (this.city?.on && !own) return null;
    const l = dough.lane(own ?? dough.spot(PANE.x, PANE.y));
    return { ...home.toPicture(l.x, l.y), size: own?.size ?? PANE.size };
  }
  /** Its middle, in units of the belly. */
  get spot(): Spot {
    return (this.city?.on ? this.city.window() : null) ?? this.house.home.dough.spot(PANE.x, PANE.y);
  }
  /** The pictures behind the first window are there. */
  get ready(): boolean {
    return this.dive.ready(1);
  }
  /** Only look: stand so near before the window, 0..1. */
  peep(k: number): void {
    this.dive.way.peek = k;
  }
  /** The window to this level on the screen, and how large it is there; null = nobody can see it. */
  glass(level: number): (Spot & { size: number }) | null {
    const { dive, floors } = this;
    const place = level === 1 ? this.pane : (floors[level - 1]?.window() ?? null);
    if (!place || dive.sees(level - 1) === 0) return null;
    return { ...dive.toScreen(level - 1, place.x, place.y), size: place.size * dive.scale(level - 1) };
  }
  /** On the screen. */
  get at(): Spot | null {
    const { pane } = this;
    return pane && this.dive.toScreen(0, pane.x, pane.y);
  }

  /** For the signs: how the buses around the player are, the outermost first, and how much they want somebody back. */
  above(): Pick<HudModel, 'above' | 'callsUp'> {
    const { game, depth, floors } = this;
    const { inside } = game;
    if (!inside || depth === 0) return NOBODY;
    const above: AboveView[] = [];
    for (let level = 0; level < depth; level++) {
      const bus = level === 0 ? game.state.bus : inside.buses[level - 1]?.bus;
      if (!bus) continue;
      const { people, fill } = game.live(bus);
      const board = bus.phase === 'board';
      const at = level === 0 ? this.house.home : floors[level]?.stage;
      above.push({ level, name: ABOVE[level]!, count: people, fill, strain: board ? Math.min(1, game.strain(bus)) : Math.min(0.4, at?.shown ?? 0), scream: bus.scream !== null, riding: !board, tube: level === 0 && game.state.parts['tube'] ? (board ? Math.min(1, Math.max(0.01, (fill - 0.62) / 0.2)) : 0) : null });
    }
    const worst = Math.max(...above.map((a) => (a.scream ? 1.2 : a.strain)));
    return { above, callsUp: inside.guide === 'surface' ? 1 : Math.min(1, Math.max(0, (worst - 0.88) / 0.1)) };
  }

  finish(dt: number, real: number): void {
    for (const f of this.floors) if (f) f.finish(dt, real);
    this.tricks.frame(dt);
    this.house.hud.keepOff.push(...this.plates.boxes());
    this.plates.frame(dt);
  }

  state(): Record<string, unknown> {
    const { inside } = this.game;
    return {
      open: this.open, depth: this.depth, deepest: inside?.deepest ?? null, guide: inside?.guide ?? null, resting: inside?.resting ?? null, at: this.at,
      buses: inside?.buses.map((b) => ({ level: b.level, away: b.away, driver: b.driver, size: b.size, folding: b.folding, loose: b.loose, dense: Math.round(b.dense * 100) / 100, parcels: b.parcels, pile: Math.round(b.pile * 100) / 100, sky: Math.round(b.sky * 100) / 100, phase: b.bus.phase, people: this.game.live(b.bus).people, strain: this.game.strain(b.bus), fill: this.game.live(b.bus).fill, helper: b.helper })) ?? [],
      floors: this.floors.map((f) => f?.state() ?? null), tricks: this.tricks.state(), outer: { strain: this.game.strain(this.game.state.bus), people: this.game.live(this.game.state.bus).people, phase: this.game.state.bus.phase, scream: this.game.state.bus.scream },
    };
  }
}
