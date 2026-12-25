import type { Command, Game, GameEvent, Refusal } from '../../core/index.ts';
import { DISTRICTS } from '../../core/data/act4.ts';
import type { HandPose } from '../../render/hand.ts';
import { approach } from '../../engine/spring.ts';
import { printShop } from '../../render/ink.ts';
import { cityLight, CityRide, LANE, nightLight } from '../../render/scene.ts';
import type { Hud, HudPlaces } from '../../ui/hud.ts';
import type { HudModel } from '../../ui/index.ts';
import type { Hand } from '../hand.ts';
import type { Sound } from '../sound.ts';
import type { Speech } from '../speech.ts';
import type { Spot, Stage } from '../stage.ts';
import { Bangs } from './bangs.ts';
import { Board } from './board.ts';
import { CityEar } from './ear.ts';
import { Entry } from './entry.ts';
import { Feel } from './feel.ts';
import { Colossus, giantOf } from './giant.ts';
import { Grip } from './grip.ts';
import { Lead } from './lead.ts';
import { LastStop } from './last.ts';
import { Plates } from '../plates.ts';
import { Shots } from './shots.ts';
import { Talk } from './talk.ts';
import { Tools } from './tools.ts';

export interface CityHouse {
  stage: Stage;
  hud: Hud;
  hand: Hand;
  sound: Sound;
  speech: Speech;
  give: (c: Command) => Refusal | null;
}

const kindOf = (id: string): string => DISTRICTS.find((d) => d.id === id)?.kind ?? 'ferry';

/** On the screen of 1080p, at the door: where the window opens beside the lips when something has jammed, and how large it is. */
const PANE = { x: 1690, y: 520, size: 0.36 } as const;
/** The signpost, in units of `hud.scale` from the upper right corner: in a narrow window the cloud with the money hangs under it instead of behind it. */
const POST = { w: 290, h: 246 } as const;
/** "Everybody breathe out!": these two can call it, the loudest first. */
const HORNS = ['hooter', 'megaphone'] as const;

/**
 * Act IV: everything that is different in the city, in one place. The bus is the same one, in the same `Stage`, but the camera has two places for
 * it (`shots`), what waits at the stop is one giant (`giant`), and the hand does what the place wants (`grip`, `feel`). What happens is shown by
 * `bangs`, heard by `ear` and talked about by `talk`; `board` is the map. Before Act IV all of it sleeps, and `on` is false.
 */
export class City {
  readonly shots: Shots;
  readonly giant: Colossus;
  readonly grip: Grip;
  readonly feel = new Feel();
  readonly bangs: Bangs;
  readonly board: Board;
  readonly ear: CityEar;
  readonly talk: Talk;
  readonly tools: Tools;
  readonly lead: Lead;
  /** What is written over the town, on cards. */
  readonly plates: Plates;
  private readonly ride = new CityRide();
  /** The window is open: 0..1, with a little too much on the way. */
  private pane = 0;
  /** The way in from the act before. */
  readonly entry: Entry;
  /** And the way out of the game. */
  readonly last: LastStop;

  constructor(private readonly o: CityHouse, private game: Game) {
    const { stage, hud, hand, sound, speech, give } = o;
    this.shots = new Shots(stage);
    this.giant = new Colossus(stage, this.shots);
    this.grip = new Grip(stage, hand, this.giant, this.feel, give, game);
    this.lead = new Lead(this.giant, this.feel);
    this.tools = new Tools(stage, hud, this.giant, this.grip);
    this.plates = new Plates(stage.app, hud);
    this.bangs = new Bangs(stage, hud, sound, this.giant, this.feel, this.shots, this.tools, this.lead, this.plates, game);
    this.tools.under.addChildAt(this.lead.view, 0);
    this.board = new Board(stage.app, hud, sound, give);
    this.talk = new Talk(stage, hud, speech, this.giant, this.plates, game);
    this.grip.cord = () => (this.nobody && !this.inside() ? hud.cord.grip : null);
    this.lead.stand = () => ({ x: stage.app.visible.x + 480 * hud.scale, y: stage.app.visible.y + 408 * hud.scale, s: hud.scale });
    this.talk.drum = () => this.lead.beats;
    this.grip.known = this.lead.known = () => this.talk.knows;
    this.ear = new CityEar(sound, game, () => ({ giant: this.giant.mouth?.x ?? 500, door: this.shots.fit.door }));
    this.entry = new Entry(stage, hud, sound, speech, this.shots, this.giant, this.board, game);
    this.last = new LastStop({ stage, hud, sound, shots: this.shots, board: this.board, ear: this.ear, give });
    this.giant.onLand = (force) => this.bangs.land(force);
  }

  get on(): boolean {
    return this.game.city !== null;
  }

  reset(game: Game): void {
    this.game = game;
    const { stage } = this.o;
    this.entry.reset(game);
    this.grip.reset(game);
    this.feel.reset();
    this.giant.reset(game, printShop.patient);
    this.bangs.reset(game);
    this.ear.reset(game);
    this.talk.reset(game);
    this.tools.reset();
    this.lead.reset();
    this.pane = this.wish = 0;
    stage.casts.length = 0;
    this.o.hud.corner = { w: 0, h: 0 };
    if (!game.city) {
      stage.own = null;
      stage.light = null;
      if (stage.dough.belly) stage.dough.belly.cabSize = 1;
      for (const k of ['city', 'drive', 'cruise', 'lead', 'tail'] as const) delete stage.around[k];
      this.board.close();
      return;
    }
    // By night three cards hang there instead of the map.
    if (game.night) this.board.close();
    else this.board.open(printShop.patient);
    this.board.reset(game);
    this.shots.cut(game.bus.phase === 'board' ? 1 : 0);
    this.before(0);
  }

  /** While nobody sees the street yet: paint for about so many milliseconds. Returns how much of it is done, 0..1. */
  paint(ms: number): number {
    const map = this.board.map?.paint(ms) ?? 1;
    return map < 1 ? 0.4 * map : 0.4 + 0.6 * this.giant.paint(ms);
  }

  /** The act begins, in the middle of the game: everything is where it was, and wakes up. */
  private wake(): void {
    const { game } = this;
    this.grip.reset(game);
    this.feel.reset();
    this.bangs.reset(game);
    this.ear.reset(game);
    this.talk.reset(game);
    this.board.open(false);
    this.entry.begin();
    this.ear.sing();
  }

  note(e: GameEvent): void {
    if (e.type === 'act' && e.act === 'city') this.wake();
    this.entry.note(e);
    if (!this.on) return;
    const { giant } = this;
    this.bangs.note(e);
    this.grip.note(e);
    this.talk.note(e);
    if (e.type === 'swallowed' && e.whole) giant.sink();
    else if (e.type === 'burst' && e.level === 0) giant.spit();
    else if (e.type === 'emptied' && e.left > 0) this.board.emptied(e.district);
    else if (e.type === 'shoved' && e.level === 0) giant.hurry = false;
  }

  // ------------------------------------------------------------------------------------------------------------------- the hand

  /** `KeyboardEvent.code`, out in the street. */
  key(code: string): void {
    this.talk.keys = true;
    if (code === 'Space') this.press(() => this.grip.shove(true));
    else if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyF' || code === 'KeyS') this.press(() => void this.grip.trick());
  }
  down(x: number, y: number): void {
    this.talk.keys = false;
    this.press(() => this.grip.press(x, y));
  }
  private nagged = false;
  /** Whoever presses wants to go on: camera and giant come at once. */
  private press(what: () => void): void {
    this.bangs.sigh = 0;
    if (this.game.bus.phase === 'board') {
      this.shots.quick = true;
      this.giant.hurry = true;
    }
    if (this.nobody && !this.inside()) {
      this.grip.empty();
      this.talk.nobody();
      this.o.hud.cord.shake(1);
      return;
    }
    what();
  }
  pose(): HandPose | null {
    return this.grip.pose(this.game.city);
  }

  /** All who lived here are aboard, and folded: there is nothing to do but to leave. */
  get nobody(): boolean {
    const { city, bus } = this.game;
    return !!city && city.stage === 'work' && city.giant === null && !city.folding && !city.jam && bus.phase === 'board' && bus.hand === null;
  }
  /** What the signs do about it. */
  shape(m: HudModel): HudModel {
    if (this.nobody && m.mayPullAway) m.invite = 1;
    if (this.on && !this.inside()) m.horn = this.horn;
    // Only this lot has come out, and most of them turn round at once: the number shows what is lost, not the fright.
    const { city } = this.game;
    if (city && city.back > 0 && m.above.length === 0) m.count = Math.max(m.count, this.game.live().people + city.back);
    return m;
  }

  /** What can still call "Everybody breathe out!" at this stop: the hooter of the factory, or the megaphone of the old days. */
  private get horn(): string | null {
    const { bus, state, city } = this.game;
    // (In the picture of the whole bus there is a cab, and nothing to shove.)
    if (!city?.giant || city.jam || bus.phase !== 'board' || this.shots.near < 0.6) return null;
    return HORNS.find((id) => (state.parts[id] ?? 0) > 0 && !bus.trip.used[`${id}.shout`]) ?? null;
  }
  /** It is blown as soon as they do not breathe out anyway: false = it waits for that. */
  blow(): boolean {
    const id = this.horn;
    if (!id) return false;
    this.wish = 6;
    return this.call(0);
  }
  private wish = 0;
  private call(dt: number): boolean {
    if (this.wish <= 0) return false;
    this.wish -= dt;
    const { horn, game } = this;
    const { breath } = game;
    if (!horn) this.wish = 0;
    else if (breath.phase < breath.exhale && this.o.give({ type: 'use', part: horn }) === null) {
      this.wish = 0;
      return true;
    }
    return false;
  }

  /** Where they come out, on the screen. */
  lips(): Spot {
    const { stage } = this.o;
    const o = stage.crowd.opening('door')!;
    return stage.seeStreet(o.cx, o.cy);
  }

  // --------------------------------------------------------------------------------------------------------------------- places

  /** For the signs. They hang still, wherever the camera goes. */
  places(p: HudPlaces): void {
    const { stage } = this.o;
    const v = stage.app.visible;
    const wide = (v.width - 1920) * 0.15;
    Object.assign(p.door, { x: 1112 + wide, y: 440, width: 420, height: 540 });
    Object.assign(p.wheels, { rear: 740, front: 1462 });
    const head = stage.rig.bus.spot('cab.window');
    const l = stage.onBus(head.x, head.y);
    const s = stage.toScreen(l.x, l.y);
    // At the door the cab is far away to the right. One hears it from there.
    p.driver.x = Math.min(v.x + v.width - 24, s.x + 20);
    p.driver.y = s.x > v.x + v.width ? 640 : s.y - 14;
  }

  /** The window to the small bus, in units of the belly, and its size. It opens beside the lips when they call. */
  window(): (Spot & { size: number }) | null {
    const { stage } = this.o;
    const { belly } = stage.dough;
    if (!belly || !stage.own || this.pane < 0.02) return null;
    const { fit, door } = this.shots;
    return { x: belly.door.x + (PANE.x - fit.door) / door.z, y: (PANE.y - LANE) / door.z, size: (PANE.size * this.pane * stage.own.z) / door.z };
  }
  /** `wanted` = something has jammed, or somebody is in there. */
  private sash(dt: number, wanted: boolean): void {
    const speed = wanted ? 3.4 : -5;
    this.t = Math.max(0, Math.min(1, this.t + speed * dt));
    const u = this.t;
    this.pane = wanted ? 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2 : u * u;
  }
  private t = 0;
  /** Somebody is still in there, or on the way. */
  inside: () => boolean = () => false;

  // ----------------------------------------------------------------------------------------------------------------------- time

  /** Before `stage.update`: where the camera is, and what the street has to know. */
  before(dt: number): void {
    const { game, shots, bangs } = this;
    const { stage, hand } = this.o;
    const { city, bus } = game;
    if (!city) return;
    const inside = this.inside();
    this.sash(dt, city.jam || inside);
    const { phase } = bus;
    if (shots.near > 0.985) shots.quick = false;
    if (city.stage !== 'work') shots.want = 0;
    else if (phase === 'board' || phase === 'arrive' || phase === 'recover') shots.want = bus.scream !== null ? 0.86 : (bangs.sigh > 0 || this.nobody) && !hand.held && !inside ? 0 : 1;
    else shots.want = phase === 'burst' ? 0.8 : 0;
    this.entry.before();
    shots.frame(dt);
    stage.dough.belly!.cabSize = 1 + (shots.cab - 1) * this.entry.cab;
    const { drive, cruise, lead } = this.ride.at(phase, bus.since, city.choosing);
    Object.assign(stage.around, { city: game.night ? nightLight(city, game.night, phase) : cityLight(city, phase), drive, cruise, lead, tail: Shots.TAIL });
    stage.casts.length = 0;
    const cast = this.giant.shadow();
    if (cast) stage.casts.push(cast);
    stage.light = this.feel.light;
  }

  /** And after it. `real` = without slow motion. */
  frame(dt: number): void {
    const { game, giant } = this;
    const { city } = game;
    this.entry.frame(dt);
    if (!city) return;
    this.call(dt);
    this.bangs.frame(dt);
    this.grip.frame(dt);
    // Whoever has not found the cord by now is told, once at each stop.
    if (this.grip.waits < 7) this.nagged = false;
    else if (!this.nagged) {
      this.nagged = true;
      this.talk.nobody();
    }
    const mood = this.feel.pose(dt, game, city);
    giant.stuffed = city.rules.includes('whistle') ? Math.max(0, this.feel.stuffed.value) : 0;
    giant.frame(dt, game, city, mood);
    this.ahead(city);
  }
  /** The signs and the words, once everything has moved. */
  finish(dt: number, real: number): void {
    if (!this.on) return;
    if (!this.game.night) this.o.hud.corner = POST;
    this.tools.frame(dt, this.game);
    this.lead.frame(dt, this.game, this.game.city);
    this.talk.frame(dt, this.o.hand.held);
    this.plates.frame(dt);
    if (!this.entry.on) {
      this.board.wanted = !this.inside();
      // On the last ride it is held up once more, as on the first: one is still outside.
      const { city, bus } = this.game;
      this.board.centre = approach(this.board.centre, city?.stage === 'empty' && bus.phase === 'ride' && bus.since > 0.3 ? 1 : 0, 0.12, dt);
    }
    this.board.frame(real, this.game);
  }

  /** What waits at the next stop is painted while there is time: a second of work, a few ms in every frame. */
  private ahead(city: NonNullable<Game['city']>): void {
    const { giant } = this;
    if (this.o.hand.held) return;
    const { night } = this.game;
    if (night) {
      // Three come into question. Until somebody has said which, it is the first: there the bus goes by itself.
      const next = city.next ?? night.offers[0]?.district ?? null;
      if (next) giant.prepare(giantOf(kindOf(next)), 7);
      return;
    }
    if (!this.board.map?.ready) return;
    const here = city.map.find((p) => p.state === 'here');
    const open = city.map.filter((p) => p.state === 'open');
    const near = here ? here.aboard / here.people > 0.5 : true;
    const next = city.next ?? (near && open.length === 1 ? open[0]!.id : null);
    const place = city.map.find((p) => p.id === next);
    if (place && giant.kind !== giantOf(place.kind)) giant.prepare(giantOf(place.kind), 6);
  }

  state(): Record<string, unknown> {
    const { city, bus } = this.game;
    return {
      on: this.on, tools: this.tools.state(), last: this.last.state(), phase: this.game.breath.phase, bus: bus.phase, near: Math.round(this.shots.near * 100) / 100, zone: this.grip.zone, light: Math.round(this.feel.light * 100) / 100, giant: this.giant.state_(),
      mouth: this.giant.mouth, talk: this.talk.state(), plates: this.plates.state(), entry: this.entry.state(), map: this.board.state(), glance: city && { ...city, map: undefined }, places: city?.map.map((p) => ({ id: p.id, state: p.state, aboard: p.aboard, people: p.people })),
    };
  }
}
