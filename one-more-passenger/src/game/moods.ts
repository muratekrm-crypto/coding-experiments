import type { Command, Game, GameEvent, Refusal } from '../core/index.ts';
import type { InkBatch } from '../render/ink.ts';
import { approach } from '../engine/spring.ts';
import { LANE } from '../render/scene.ts';
import { nameWidth } from '../render/street/moods/art.ts';
import { figures, MoodView, type Body, type MoodFrame, type StopId } from '../render/street/moods/view.ts';
import { coins } from '../render/street/moods/scenes.ts';
import type { Hud } from '../ui/index.ts';
import { clamp01, lerp, outBack, ramp } from '../ui/kit.ts';
import { short } from '../ui/model.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Person } from './crowd.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Spot, Stage } from './stage.ts';

/** A stop where something is going on, as long as it is in the picture. */
interface Act {
  id: StopId;
  place: number;
  stage: MoodFrame['stage'];
  since: number;
  won: number;
}

/**
 * What goes on at a stop, on the picture: the core says what happens, `render/street/moods` has the actors, and in here is what belongs to
 * all of them: the painted name as the stop comes, the pot with what there is to win, and the way of its coins into the purse.
 */
export class Moods {
  readonly view: MoodView;
  private act: Act | null = null;
  private next: Act | null = null;
  /** The board with the name: who has never been here has longer to read it. */
  private name: { id: StopId; t: number; hold: number; wide: number } | null = null;
  /** What the pot shows, how it hops, and where it was last. */
  private readonly pot = { n: 0, shown: 0, hop: 9, there: 0, lit: false, at: { x: 0, y: 0 } as Spot };
  private flight: { t: number; from: Spot; n: number } | null = null;
  private frame_: MoodFrame | null = null;
  private time = 0;
  private birds = false;
  private beat = -1;
  /** Others who have something to paint over everything. */
  more: (over: InkBatch) => void = () => {};

  constructor(
    private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech,
    private readonly give: (c: Command) => Refusal | null, private game: Game,
  ) {
    this.view = new MoodView();
    const actors = stage.room;
    actors.addChildAt(this.view.back, 0);
    actors.addChildAt(this.view.fore, actors.children.length - 1);
    stage.fx.over.addChildAt(this.view.over.view, 0);
  }

  reset(game: Game): void {
    this.game = game;
    this.view.clear();
    this.act = this.next = this.name = this.flight = null;
    this.pot.there = this.pot.n = this.pot.shown = 0;
    const { bus } = game;
    const id = bus.trip.mood as StopId | null;
    if (!id) return;
    const riding = bus.phase === 'ride';
    const act: Act = { id, place: bus.place + (riding ? 1 : 0), stage: riding ? 'comes' : 'here', since: riding ? 0 : 9, won: 0 };
    if (riding) this.next = act;
    else this.act = act;
  }

  // -------------------------------------------------------------------------------------------------------------- the core says

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (e.type === 'mood') this.next = { id: e.id as StopId, place: this.game.bus.place + 1, stage: 'comes', since: 0, won: 0 };
    else if (e.type === 'antic') this.antic(e);
    else if (e.type === 'moodOver' && this.act) {
      Object.assign(this.act, { stage: 'over', since: 0, won: e.won });
      if (e.won > 0 && e.id === 'photo') {
        this.sound.play('shutter', { x: 200 });
        this.sound.play('applause', { people: 12, time: 0.8, x: 960, delay: 0.25 });
      }
      if (e.id === 'bridge') this.under(e.won > 0);
      if (e.won > 0) this.flight = { t: 0, from: { ...this.pot.at }, n: e.won };
      this.pot.lit = false;
    } else if (e.type === 'phase' && e.phase === 'arrive') this.arrive();
  }

  /** Out from under the bridge: with a finger's breadth to spare, or without the hats. */
  private under(flat: boolean): void {
    const { stage, sound } = this;
    if (!stage.dough.on) return;
    const { fx } = stage;
    const top = stage.dough.lane(stage.dough.spot(0.5, 1));
    if (flat) return void sound.play('applause', { people: 16, time: 0.9, x: 960, delay: 0.3 });
    sound.play('glass', { force: 0.9, x: 960 });
    for (const [i, kind] of (['cap', 'spring', 'strawhat', 'hubcap', 'cap'] as const).entries()) {
      fx.rivet(top.x + 90 * (i - 2), top.y, -0.4 - 0.5 * i, { ground: LANE + 10 });
      fx.loose.throw(kind, top.x + 120 * (i - 2), top.y, -260 - 180 * i, -500 - 60 * i, LANE + 18 + 9 * i, 0.05 * i, 0.9);
    }
    sound.play('hubcap', { x: 700, delay: 0.5 });
  }

  private arrive(): void {
    if (this.next) this.act = this.next;
    else if (this.act?.stage === 'over') this.act = null;
    this.next = null;
    if (!this.act || this.act.stage !== 'comes') return;
    this.act.stage = 'here';
    this.act.since = 0;
    const { id } = this.act;
    const def = this.game.book.moods.get(id);
    if (def?.name) this.name = { id, t: 0, hold: (this.game.state.moods.seen[id] ?? 0) < 3 ? 3.1 : 1.9, wide: nameWidth(def) };
    if (id === 'school') this.sound.play('bell', { x: 180, delay: 0.2 });
    else if (id === 'pigeons') this.sound.play('flap', { count: 4, x: 260, delay: 0.3 });
    else if (id === 'rival') this.sound.play('horn', { mood: 'proud', x: 200, delay: 0.25 });
    else if (id === 'traffic') this.sound.play('horn', { mood: 'nervous', x: 60, delay: 0.3, gain: -4 });
    else if (id === 'tunnel') {
      for (let i = 0; i < 3; i++) this.sound.play('horn', { mood: 'happy', x: 1500 - 500 * i, delay: 0.1 + 0.34 * i, gain: -5 - 6 * i });
    } else if (id === 'bridge') {
      this.sound.play('thud', { force: 0.8, size: 1.7, oof: false, x: 900, delay: 0.1 });
      this.sound.play('rubber', { strain: 0.7, x: 900, delay: 0.16 });
    } else if (id === 'officer') this.sound.play('whistle', { mood: 'ready', x: 160, delay: 0.25 });
  }

  private antic(e: Extract<GameEvent, { type: 'antic' }>): void {
    const f = this.frame_;
    if (f) this.view.note(e.what, e.n, e.party?.id, f);
    const { stage, sound } = this;
    const { crowd } = stage;
    const at = stage.places().door.x;
    switch (e.what) {
      case 'honk':
        stage.shake.add(0.06);
        stage.rig.sway.kick(70);
        crowd.acting.happen(crowd.inside, crowd.body.rear, -120, 260, 'annoyed', 0.4);
        sound.play('horn', { mood: e.n % 3 === 1 ? 'nervous' : e.n % 3 === 2 ? 'proud' : 'happy', x: 60, gain: Math.min(2, e.n - 2) });
        break;
      case 'umbrella':
        stage.rig.sway.kick(120);
        sound.play('umbrella', { x: at });
        sound.play('eh', { x: at, delay: 0.12 });
        break;
      case 'dry':
        sound.play('coin', { step: Math.round(e.n * 20), value: 0.4, x: at, gain: -3, delay: 0.1 });
        break;
      case 'steal':
        sound.play('flap', { x: 300 });
        sound.play('coin', { step: 2, value: 0.2, x: 300, gain: -4 });
        sound.play('coo', { x: 260, delay: 0.3 });
        break;
      case 'shoo':
        sound.play('flap', { count: 4, x: 260 });
        sound.play('ay', { who: 'cocuk', x: 260, gain: -6 });
        stage.shake.add(0.05);
        break;
      case 'land':
        sound.play('coo', { x: 200 });
        break;
      case 'boards':
        sound.play('step', { x: 380, size: 0.9 });
        if (e.n % 4 === 0) sound.play('pop', { grade: 'good', x: 380, size: 0.8, gain: -9 });
        break;
      case 'gone':
        sound.play('horn', { mood: 'happy', x: 300 });
        sound.play('driveOff', { load: 0.7, x: 300, toX: 1900, delay: 0.1 });
        break;
      case 'chain':
        sound.play(e.n > 1 ? 'giggle' : 'hover', { ...(e.n > 1 && { who: 'cocuk' as const }), x: at - 80 * e.n, gain: -3 });
        break;
      case 'double':
        for (let i = 0; i < 4; i++) sound.play('coin', { step: 4 + 3 * e.n + i, value: 0.7, x: 300, delay: 0.05 * i, gain: -3 });
        break;
      case 'lost':
        sound.play('giggle', { who: 'dede', x: 150, gain: 3 });
        break;
      case 'looks':
        sound.play('hmm', { who: 'usta', x: 160, gain: -7 });
        break;
      case 'seen':
        sound.play('whistle', { mood: 'stop', x: 160 });
        break;
      case 'unseen':
        sound.play('coin', { step: 3 + Math.round(e.n * 12), value: 0.4, x: at, gain: -4, delay: 0.12 });
        break;
      case 'gold':
        sound.play('coin', { step: Math.round(e.n * 14), value: 0.7, x: at - 160, gain: -3, delay: 0.14 });
        break;
      case 'bride':
        sound.play('boards', { group: 'wedding', x: at, delay: 0.1 });
        break;
      case 'asks':
        sound.play('hmm', { who: 'dede', x: 900, gain: -5 });
        break;
      case 'off':
        sound.play('step', { x: at });
        break;
      case 'flies':
        sound.play('boing', { size: 0.6, x: this.wasp().x, gain: -14 });
        break;
      case 'stings': {
        const { dough } = stage;
        const p = this.wasp();
        sound.play('ay', { x: p.x, gain: 2 });
        sound.play('ay', { x: p.x + 90, who: 'cocuk', delay: 0.16, gain: -4 });
        stage.shake.add(0.2);
        if (!dough.on || !this.seat) break;
        const s = dough.spot(this.seat.x, this.seat.y);
        dough.cells!.impulse(s.x, s.y, 0, -2100 * dough.belly!.scale, 210 * dough.belly!.scale);
        dough.belly!.shove(s.x, s.y, 0, -900 * dough.belly!.scale, 200 * dough.belly!.scale);
        dough.look(s.x, s.y, 0.8);
        break;
      }
      case 'shooed':
      case 'out':
        sound.play('raspberry', { size: 0.12, x: this.wasp().x, gain: -7 });
        sound.play('coin', { step: 3 + Math.round(e.n * 8), value: 0.5, x: this.wasp().x, delay: 0.08, gain: -3 });
        if (e.what === 'out') {
          sound.play('applause', { people: 24, time: 1.1, x: 900, delay: 0.15 });
          if (stage.dough.on) stage.dough.wave = 0;
        } else sound.play('giggle', { x: this.wasp().x, delay: 0.14, gain: -5 });
        break;
      case 'echo':
        sound.play('shout', { call: 'hop', who: 2, x: 120, gain: -9 });
        for (let i = 1; i < 4; i++) sound.play('pop', { grade: 'good', size: 1.4, x: at + 180 * i, delay: 0.17 * i, gain: -7 - 5 * i });
        stage.shake.add(0.08);
        break;
      case 'stays':
        sound.play('sigh', { who: 'dede', x: 900, gain: -4 });
        break;
      default:
    }
  }

  /** Where the wasp sits, as the core names it, and on the screen. */
  private seat: Spot | null = null;
  private wasp(): Spot {
    const { dough } = this.stage;
    return this.seat && dough.on ? dough.see(dough.spot(this.seat.x, this.seat.y)) : { x: 700, y: 400 };
  }

  /** What is heard as long as it goes on. */
  private hear(f: MoodFrame | null): void {
    const { sound, view } = this;
    if (sound.audio.on) sound.sfx.rain({ force: view.gloom, x: 960 });
    if (f?.id !== 'wedding' || f.stage !== 'here') return;
    // 2 + 2 + 2 + 3, and the thin stick in between.
    const beat = Math.floor(f.phase * 9);
    if (beat !== this.beat) sound.play('davul', { deep: beat === 0 || beat === 2 || beat === 4 || beat === 6, force: beat === 6 || beat === 0 ? 1 : 0.6, x: 140 });
    this.beat = beat;
  }

  // ------------------------------------------------------------------------------------------------------------------- touch

  /** Is there something under the pointer that a hand can do something about? A hand that sweeps over the thieves chases them away. */
  move(x: number, y: number): boolean {
    this.birds = false;
    const g = this.game.mood;
    if (g?.shoo === undefined || this.game.bus.phase !== 'board' || this.game.bus.hand) return false;
    const c = this.stage.toScreen(...this.heap());
    this.birds = Math.hypot((x - c.x) * 0.72, y - c.y + 40) < 150 * this.hud.scale;
    if (this.birds && g.shoo) this.shoo();
    return this.birds;
  }
  private heap(): [number, number] {
    const c = coins({ ...this.box(), slide: 0 });
    return [c.x, c.y];
  }
  private shoo(): boolean {
    const { mood } = this.game;
    return !!mood?.shoo && this.give({ type: 'use', part: mood.id }) === null;
  }
  /** One key for whatever there is to do here. Somebody who waits to be asked is for the hand: their id. */
  help(): number | null {
    if (this.shoo()) return null;
    return this.game.mood?.guest ?? null;
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  private box(): Pick<MoodFrame, 'u' | 'left' | 'right' | 'top' | 'bottom' | 'ground'> {
    const { stage } = this;
    const v = stage.app.visible;
    const a = stage.base(v.x, v.y);
    const b = stage.base(v.x + v.width, v.y + v.height);
    return { u: 1 / stage.still, left: a.x, top: a.y, right: b.x, bottom: b.y, ground: LANE };
  }

  private look(act: Act): MoodFrame {
    const { stage, game } = this;
    const { crowd } = stage;
    const { bus } = game;
    const { bar, phase } = game.breath;
    const { fill, people } = game.live();
    const off = stage.rig.streetBox.x;
    const at = (p: Person): Body => ({ x: (p.bean.x + off) * SCALE + JOINT, y: p.bean.y * SCALE + LANE, a: p.bean.a * SCALE, id: p.id, kind: p.kind });
    const inBus = (p: Person): Body => ({ ...at(p), ...stage.lane(p.bean.x, p.bean.y) });
    const line: Body[] = [];
    for (const p of crowd.people.values()) if (p.role === 'queue') line.push(at(p));
    const held = bus.hand && crowd.person(bus.hand.party.id);
    const glance = act.stage === 'over' ? null : act.stage === 'here' ? game.mood : null;
    const asks = glance?.asks !== undefined ? crowd.person(glance.asks) : undefined;
    const door = crowd.opening('door')!;
    return {
      ...this.box(), id: act.id, glance, slide: stage.street.stopX(stage.stop(act.place)) / stage.k, stage: act.stage, since: act.since, won: act.won, bar, phase, fill, people,
      belly: stage.dough.on ? (x, y) => stage.dough.lane(stage.dough.spot(x, y)) : null,
      door: stage.lane(door.cx, door.cy), see: (x, y) => stage.toScreen(x, y), zoom: stage.zoom, line, hand: held && bus.hand ? { ...inBus(held), held: bus.hand.held } : null, asks: asks ? inBus(asks) : null, eye: stage.toLane(stage.pointer),
    };
  }

  /** After the bus and the crowd have moved. */
  frame(dt: number): void {
    this.time += dt;
    const { stage } = this;
    // Half way there the next stop takes over the stage.
    if (this.next && stage.street.trip.way > 0.5) [this.act, this.next] = [this.next, null];
    else if (this.act?.stage === 'over' && stage.street.trip.way > 0.5) this.act = null;
    if (this.act) this.act.since += dt;
    this.frame_ = this.act && this.look(this.act);
    if (this.frame_?.glance?.at) this.seat = this.frame_.glance.at;
    // A bridge leans on the roof, less and less as the air goes out.
    const { dough } = stage;
    const press = this.act?.id === 'bridge' && this.act.stage === 'here' ? 0.05 + 0.05 * (this.game.mood?.rest ?? 0) : 0;
    dough.squash = approach(dough.squash, press, 0.16, dt);
    const { over } = this.view;
    over.begin();
    this.view.update(this.frame_, dt);
    stage.gloom = this.view.gloom;
    this.hear(this.frame_);
    this.more(over);
    this.purse(dt);
    this.board(dt);
    over.end(this.time);
  }

  /** The name, on a board that drops in on its two ropes. */
  private board(dt: number): void {
    const { name, hud, stage } = this;
    if (!name) return;
    const t = (name.t += dt);
    const s = hud.scale;
    const v = stage.app.visible;
    const y = v.y + (120 - 320 * (1 - outBack(t / 0.32, 1.2)) - 330 * ramp(t, name.hold, name.hold + 0.35)) * s;
    // Beside the cord: that is what it often is about.
    const { cord, sign } = hud;
    const from = hud.tall && hud.shown.dream > 0.1 ? cord.at.x + 420 * s : cord.at.x + 66 * s;
    const room = sign.at.x - 166 * s - from;
    const k = s * Math.min(1, room / (name.wide * s));
    const x = from + Math.min(14 * s + (name.wide * s) / 2, room - (name.wide * k) / 2);
    const swing = 0.09 * Math.exp(-t * 2.4) * Math.sin(t * 11);
    this.view.over.pic(this.view.pic[`name_${name.id}`]!, { x, y, rot: swing, sx: k });
    if (t < name.hold) hud.keepOff.push({ x: x - (name.wide / 2 + 14) * k, y: v.y, width: (name.wide + 28) * k, height: 262 * s });
    if (t > name.hold + 0.45) this.name = null;
  }

  /** What there is to win. Grey as long as it would not be paid. */
  private purse(dt: number): void {
    const { pot: p, frame_: f, hud, stage, view } = this;
    const g = f?.glance ?? null;
    const s = hud.scale;
    const here = g !== null && this.game.bus.phase === 'board' && !g.lost;
    const n = here ? g.pot || (g.prize ?? 0) : 0;
    if (here) {
      if (n > p.n * 1.001) p.hop = 0;
      const lit = g.pot > 0;
      if (lit && !p.lit) p.hop = 0;
      p.lit = lit;
      p.n = n;
      p.at = stage.toScreen(view.pot(f!).x, view.pot(f!).y);
    }
    // What it is about must stay readable.
    if (here && n > 0) hud.keepOff.push({ x: p.at.x - 75 * s, y: p.at.y - 85 * s, width: 150 * s, height: 160 * s });
    const board = f && this.game.bus.phase === 'board' && view.board(f);
    if (board) {
      const c = stage.toScreen(board.x, board.y);
      hud.keepOff.push({ x: c.x - 115 * s, y: c.y - 75 * s, width: 230 * s, height: 190 * s });
    }
    p.hop += dt;
    p.shown = Math.abs(p.shown - p.n) < 1 ? p.n : lerp(p.shown, p.n, 1 - Math.pow(2, -dt / 0.05));
    p.there = clamp01(p.there + (here && n > 0 ? dt / 0.16 : -dt / 0.12));
    if (p.there > 0 && !this.flight) {
      const hop = p.hop < 0.4 ? Math.sin((p.hop / 0.4) * Math.PI) : 0;
      this.gold(p.at.x, p.at.y + 5 * Math.sin(this.time * 2.2) * s - 14 * hop * s, (outBack(p.there) + 0.22 * hop) * s, Math.round(p.shown), 0.04 * Math.sin(this.time * 1.7) + 0.12 * hop, p.lit);
    }
    const fl = this.flight;
    if (!fl) return;
    fl.t += dt;
    const { mouth } = hud.purse;
    const u = clamp01((fl.t - 0.22) / 0.5);
    const e = u * u * (3 - 2 * u);
    const x = lerp(fl.from.x, mouth.x, e);
    const y = lerp(fl.from.y, mouth.y, e) - 260 * Math.sin(u * Math.PI) * s;
    this.gold(x, y, (1.25 - 0.55 * e) * s, fl.n, 0.6 * Math.sin(u * Math.PI), true);
    if (fl.t < 0.74) return;
    stage.fx.sparkle(mouth.x, mouth.y, 110 * s);
    this.sound.play('purchase', { x: mouth.x });
    this.flight = null;
    p.there = 0;
  }
  private gold(x: number, y: number, k: number, n: number, rot: number, lit: boolean): void {
    const { over, pic } = this.view;
    over.pic(pic[lit ? 'pot' : 'pot_dim']!, { x, y, rot, sx: k });
    figures(over, pic, short(n), x - 20 * Math.sin(rot) * k, y + 31 * k, (n > 9999 ? 36 : 44) * k, rot);
  }

  state(): Record<string, unknown> {
    const { act } = this;
    return { id: act?.id ?? null, stage: act?.stage ?? null, pot: { ...this.pot.at, n: this.pot.n, lit: this.pot.lit }, heap: this.stage.toScreen(...this.heap()), birds: this.birds, glance: this.game.mood };
  }
}
