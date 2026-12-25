import { AlphaFilter } from 'pixi.js';
import { behind, worst, type Command, type Game, type GameEvent, type Refusal } from '../core/index.ts';
import { apart, wayOut } from '../core/acts/air.ts';
import { AIR as RULE } from '../core/data/act2.ts';
import { approach } from '../engine/spring.ts';
import type { Bubble, Knead } from '../audio/sfx/act2.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import { SCALE } from './camera.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Spot, Stage } from './stage.ts';

type Arrow = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
const WAY: Readonly<Record<Arrow, readonly [number, number]>> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [1, 0], ArrowRight: [-1, 0] };
/** What flies out of a vent with a large one. */
const HATS = ['cap', 'strawhat', 'shoe', 'simit', 'cap', 'heel', 'strawhat', 'bag'] as const;

/** So far beside a pocket (in belly heights) a press is still meant for it; and from here on (0 = cab, 1 = door) one without air under it is meant for the door. */
const BESIDE = 0.2;
const BY_THE_DOOR = 0.68;
/** Seconds: a hand that lies still on the air so long hears what is missing; and one round of the glove that shows it. */
const STILL = 1;
const ROUND = 2.6;
const ROUNDS = 3;

/** Air on its way out, for eye and ear at once: what flutters in the sound flutters in the neck, too. */
interface Leak {
  id: number;
  vent: number | null;
  size: number;
  seconds: number;
  t: number;
  /** 0..1, how much is going out at a moment. */
  flow: (t: number) => number;
  /** Seconds until the next puff, and until the next thing flies out. */
  puff: number;
  hat: number;
  hats: number;
}

/**
 * Act II's other hand: the dough. A press on the belly goes in there, and what is dragged takes the air along, to a neck or to the door,
 * and then the belly says it. The rules move the pockets; in here are pointer, keys, the necks that can be moved, and all that is seen
 * and heard of it.
 */
export class Air {
  /** The hand is in the dough. */
  palm = false;
  /** The neck under the pointer, and the one in the hand. */
  over: number | null = null;
  held: number | null = null;
  /** Pocket by pocket that has gone out by the player's hand, since the page was opened. */
  out = 0;
  private readonly marks = new InkBatch(null, 'air marks');
  private byKey = false;
  private readonly keys = new Set<Arrow>();
  /** Seconds since the last arrow was let go: a hand does not leave the dough between two of them. */
  private rest = 0;
  /** Where the hand wants to be, as the core names it. */
  private readonly to: Spot = { x: 0.5, y: 0.5 };
  private readonly was: Spot = { x: 0, y: 0 };
  private speed = 0;
  private lean = 0;
  private kneads: Knead | null = null;
  private squeaks: Bubble | null = null;
  private leaks: Leak[] = [];
  private hint = 0;
  /** The first lesson is written there: the way is shown large, and a glove goes it. */
  teach = false;
  private readonly glove = new HandView();
  private pale: AlphaFilter | null = null;
  private shows = 0;
  private lesson1 = 0;
  /** Seconds that the hand has let some air out without moving it, and how often the driver has said what is missing. */
  private lies = 0;
  private hinted = 0;
  private time = 0;
  private wrong = 0;
  private told = 0;
  private near = 0;
  private shouted = -9;
  /** Swipes that are still seen: whose, which way, how hard, and where it will get out. */
  private readonly flicks: { pocket: number; x: number; y: number; dx: number; dy: number; k: number; to: number | null; t: number }[] = [];

  constructor(
    private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private readonly give: (c: Command) => Refusal | null, private game: Game,
  ) {}

  reset(game: Game): void {
    this.game = game;
    this.silence();
    this.palm = this.byKey = false;
    this.over = this.held = null;
    this.keys.clear();
    this.leaks = [];
    this.flicks.length = 0;
    this.hint = 0;
    this.stage.dough.flow.clear();
  }
  private silence(): void {
    this.kneads?.release();
    this.squeaks?.release(false);
    this.kneads = this.squeaks = null;
  }

  private get on(): boolean {
    return this.stage.dough.on && this.game.belly !== null;
  }
  /** A place of the screen in the belly, as the core names it. */
  private find(x: number, y: number, slack: number): Spot | null {
    const p = this.stage.toRoom(x, y);
    return this.stage.dough.place(p.x, p.y, slack);
  }
  /** Units of the belly to the lane, and to the screen. */
  private lane(p: Spot): Spot {
    return this.stage.dough.lane(p);
  }
  private see(p: Spot): Spot {
    return this.stage.dough.see(p);
  }

  // ------------------------------------------------------------------------------------------------------------------- touch

  /** The pointer has moved: is there a neck under it? */
  move(x: number, y: number): boolean {
    this.over = null;
    if (!this.on || this.palm) return false;
    if (this.held !== null) return true;
    const { belly, necks } = this.stage.dough;
    let least = 62 * Math.max(0.8, this.hud.scale);
    necks.forEach((_, v) => {
      const m = belly!.vents[v]!;
      const s = this.see({ x: m.x - Math.cos(m.angle) * 26 * belly!.scale, y: m.y - Math.sin(m.angle) * 26 * belly!.scale });
      const d = Math.hypot(x - s.x, y - s.y);
      if (d < least) [least, this.over] = [d, v];
    });
    return this.over !== null;
  }
  /** The button goes down on a neck. */
  grab(): boolean {
    if (this.over === null) return false;
    this.held = this.over;
    this.sound.play('vent', { open: true, x: this.stage.dough.on ? this.see(this.stage.dough.belly!.vents[this.held]!).x : 960 });
    return true;
  }
  /** The button goes down at this place of the screen. True = into the dough. */
  press(x: number, y: number): boolean {
    if (!this.on || this.game.bus.phase !== 'board') return false;
    const p = this.find(x, y, 0.03);
    if (!p) return false;
    Object.assign(this.to, p);
    this.byKey = false;
    return this.dig();
  }
  /**
   * What a press at this place of the screen would be for: the air (a pocket lies there, or just beside), the door (near it, and no air in the way: that is a shove
   * like any other), or only the dough. null = it is not on the belly.
   */
  meant(x: number, y: number): 'air' | 'door' | 'dough' | null {
    if (!this.on || this.palm) return null;
    const p = this.find(x, y, 0.03);
    if (!p) return null;
    if (this.game.belly!.pockets.some((q) => apart(q.x, q.y, p.x, p.y) < q.r + BESIDE)) return 'air';
    return p.x > BY_THE_DOOR ? 'door' : 'dough';
  }
  private dig(): boolean {
    if (this.give({ type: 'knead', x: this.to.x, y: this.to.y }) !== null) return false;
    this.palm = true;
    Object.assign(this.was, this.to);
    this.speed = 0;
    return true;
  }
  /** `at` = the pointer, as it was let go. */
  release(at?: Spot): void {
    if (this.held !== null) {
      this.sound.play('vent', { open: false, x: this.see(this.stage.dough.belly!.vents[this.held]!).x });
      this.held = null;
    }
    if (this.palm && !this.byKey) {
      // Where it was let go counts, too: of a quick swipe that is half of it.
      const p = at && this.find(at.x, at.y, 9);
      if (p) this.give({ type: 'knead', x: p.x, y: p.y });
      this.lift();
    }
  }
  private lift(): void {
    if (!this.palm) return;
    this.palm = false;
    this.give({ type: 'lift' });
  }

  /** Arrow keys push the largest pocket: the hand finds its back by itself. With Shift they move the nearest neck. True = it was for us. */
  key(code: string, down: boolean, shift: boolean): boolean {
    if (!(code in WAY)) return false;
    if (!down) {
      this.keys.delete(code as Arrow);
      this.rest = 0;
      return this.on;
    }
    if (!this.on) return false;
    if (shift) return this.shift(WAY[code as Arrow][0]);
    this.keys.add(code as Arrow);
    return true;
  }
  private shift(by: number): boolean {
    const { vents, pockets } = this.game.belly!;
    if (by === 0 || vents.length === 0) return true;
    const to = worst(this.game.belly!, 0)?.x ?? 0.5;
    const v = pockets.length === 0 && vents.length === 1 ? 0 : vents.reduce((a, x, i) => (Math.abs(x - to) < Math.abs(vents[a]! - to) ? i : a), 0);
    for (const step of [0.05, 0.1, 0.17]) if (this.give({ type: 'place', vent: v, x: Math.max(0.05, Math.min(0.95, vents[v]! + by * step)) }) === null) break;
    return true;
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  /** With every step of the rules. `at` = the pointer. */
  step(dt: number, at: Spot): void {
    if (!this.on) return;
    const belly = this.game.belly!;
    const board = this.game.bus.phase === 'board' && !this.game.bus.hand;
    if (this.held !== null) this.drag(at);
    this.rest += dt;
    if (this.palm && (!belly.hand || !board)) {
      // The bus has pulled away, or the hand has somebody at the door.
      this.palm = false;
      return;
    }
    if (this.palm && !this.byKey) {
      const p = this.find(at.x, at.y, 9);
      if (p) Object.assign(this.to, p);
    } else if (this.keys.size > 0 && board) {
      let [dx, dy] = [0, 0];
      for (const k of this.keys) [dx, dy] = [dx + WAY[k][0], dy + WAY[k][1]];
      const n = Math.hypot(dx, dy) || 1;
      const p = worst(belly, 0);
      if (p) {
        // At its back, seen from where it is to go; and a little further on, as an arm that leans on it.
        const back = 0.06 + 0.35 * p.r;
        this.to.x = Math.max(0.01, Math.min(0.99, p.x - ((dx / n) * back) / RULE.long));
        this.to.y = Math.max(0.01, Math.min(0.99, p.y - (dy / n) * back));
      } else if (!this.palm) Object.assign(this.to, { x: 0.5, y: 0.5 });
      else {
        this.to.x = Math.max(0.05, Math.min(0.95, this.to.x + (dx / n) * dt * 0.7));
        this.to.y = Math.max(0.08, Math.min(0.92, this.to.y + (dy / n) * dt * 1.4));
      }
      this.byKey = true;
      if (!this.palm) this.dig();
    } else if (this.palm && this.byKey && this.rest > 0.18) return this.lift();
    if (this.palm) this.give({ type: 'knead', x: this.to.x, y: this.to.y });
  }

  private drag(at: Spot): void {
    const p = this.find(at.x, at.y, 9);
    const { vents } = this.game.belly!;
    const v = this.held!;
    if (!p || v >= vents.length) return void (this.held = null);
    const x = Math.max(0.05, Math.min(0.95, p.x));
    // Two of them do not stand on one foot: this one waits next to the other, or hops over it.
    if (Math.abs(x - vents[v]!) > 0.006) this.give({ type: 'place', vent: v, x });
  }

  // -------------------------------------------------------------------------------------------------------------- the core says

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    const { stage, sound } = this;
    const { dough, fx } = stage;
    if (!dough.on) return;
    if (e.type === 'air') {
      const at = this.see(dough.spot(e.x, e.y));
      if (e.size > 0.12) sound.play('pocket', { size: e.size, x: at.x, gain: -4 });
    } else if (e.type === 'merged') {
      const at = this.see(dough.spot(e.x, e.y));
      sound.play('pocket', { size: Math.min(1, e.size * 1.2), x: at.x });
      sound.play('wobble', { size: 0.6, force: 0.4 + 0.5 * e.size, x: at.x, delay: 0.05 });
      const p = dough.spot(e.x, e.y);
      dough.cells!.impulse(p.x, p.y, 0, -500 * e.size, 200 * dough.belly!.scale);
      if (e.coins > 0) {
        // The soda siphon.
        for (let i = 0; i < 4; i++) sound.play('coin', { step: 3 + 2 * i, value: 0.3, x: at.x, delay: 0.05 * i, gain: -4 });
        fx.fareNumber(at.x, at.y - 40, e.coins, { size: 0.6, hold: 0.6 });
      }
    } else if (e.type === 'flick') this.flick(e);
    else if (e.type === 'waltz') {
      // Everybody turns round once: the left half goes up, the right half down.
      const { scale } = dough.belly!;
      for (const [x, y, dx, dy] of [[0.25, 0.5, 0, -1], [0.5, 0.8, 1, 0], [0.75, 0.5, 0, 1], [0.5, 0.2, -1, 0]] as const) {
        const p = dough.spot(x, y);
        dough.cells!.impulse(p.x, p.y, -420 * dx, 420 * dy, 260 * scale);
      }
      sound.play('patter', { count: 10, time: 0.45, x: 700, toX: 1200, gain: -4 });
    } else if (e.type === 'plugged' || e.type === 'pinned') {
      const l = this.lane(dough.spot(...this.pocketAt(e.pocket)));
      fx.pop(l.x, l.y, e.type === 'pinned' ? 'good' : 'dull', { angle: -Math.PI / 2, size: 1.2 });
      sound.play('pop', { grade: 'good', size: 1.4, x: stage.toScreen(l.x, l.y).x });
      if (e.type === 'plugged') sound.play('giggle', { who: 'cocuk', x: stage.toScreen(l.x, l.y).x, delay: 0.1 });
    } else if (e.type === 'piston') {
      const [a, b] = [dough.spot(e.x, e.y), dough.spot(e.toX, e.toY)];
      dough.cells!.impulse(a.x, a.y, (b.x - a.x) * 2.4, (b.y - a.y) * 2.4, 170 * dough.belly!.scale);
      sound.play('thud', { force: 0.6, size: 1.6, x: this.see(a).x, oof: false, gain: -5 });
    } else if (e.type === 'scrum') sound.play('shout', { call: 'heave', who: 1, x: this.see(dough.spot(0.5, 0.5)).x });
    else if (e.type === 'pfft') this.pfft(e);
    else if (e.type === 'aired') {
      const l = this.leaks.find((q) => q.id === e.pocket);
      if (l) l.t = 99;
    } else if (e.type === 'burst' || (e.type === 'phase' && e.phase === 'pull')) {
      this.keys.clear();
      this.palm = false;
      if (e.type === 'burst') this.leaks = [];
    }
  }
  private pocketAt(id: number): [number, number] {
    const p = this.game.belly?.pockets.find((q) => q.id === id);
    return p ? [p.x, p.y] : [0.5, 0.5];
  }

  /** A swipe has sent one off: those in front of it duck, and it squeaks away. While they breathe out it only wobbles, and the driver says why. */
  private flick(e: Extract<GameEvent, { type: 'flick' }>): void {
    const { stage, sound, speech } = this;
    const { dough } = stage;
    const { scale } = dough.belly!;
    const [a, b] = [dough.spot(e.x, e.y), dough.spot(e.x + e.dx / RULE.long, e.y + e.dy)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const push = (e.well ? 700 : 260) * (0.5 + 0.5 * e.hard) * (0.6 + 0.4 * e.size);
    dough.cells!.impulse(a.x, a.y, ((b.x - a.x) / d) * push, ((b.y - a.y) / d) * push, 210 * scale);
    this.flicks.push({ pocket: e.pocket, x: e.x, y: e.y, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d, k: (e.well ? 0.6 : 0.3) + 0.4 * e.hard, to: e.well ? e.to : null, t: 0 });
    const { x } = this.see(a);
    sound.play('wobble', { size: 0.4 + 0.6 * e.size, force: (e.well ? 0.5 : 0.25) + 0.5 * e.hard, x });
    if (e.well) {
      sound.play('pocket', { size: Math.min(1, 0.4 + e.size), x, gain: -2 });
      stage.shake.add(0.03 + 0.08 * e.size * e.hard);
    } else if (this.told < 3 && this.wrong > -6) {
      this.told++;
      this.wrong = -9;
      speech.wrongWay();
    }
  }

  /** The best sound in the world. */
  private pfft(e: Extract<GameEvent, { type: 'pfft' }>): void {
    const { stage, sound, speech, hud } = this;
    const { dough, fx, crowd } = stage;
    const { belly } = dough;
    const at = e.vent === null ? belly!.door : belly!.vents[e.vent]!;
    const l = this.lane(at);
    const s = stage.toScreen(l.x, l.y);
    const got = sound.play('pfft', { size: e.size, through: e.vent === null ? 'door' : 'vent', x: s.x, gain: e.mine ? 2 : -5 }) as { flow(t: number): number } | null;
    this.leaks.push({
      id: e.pocket, vent: e.vent, size: e.size, seconds: e.seconds, t: 0, puff: 0, hat: 0.1, hats: e.mine && e.size > 0.3 ? 1 + Math.round(e.size * 5) : 0,
      flow: got ? (t) => got.flow(t) : (t) => (t > e.seconds ? 0 : 0.75 + 0.25 * Math.sin(t * 38)),
    });
    if (e.mine) this.out++;
    if (e.cork) {
      // The champagne cork is in front of all of it.
      fx.pop(l.x, l.y, 'perfect', { angle: e.vent === null ? Math.PI : at.angle, size: 1.8 });
      sound.play('pop', { grade: 'perfect', size: 1.8, x: s.x, gain: 3 });
    }
    dough.look(at.x, at.y, 0.7 + e.seconds);
    stage.shake.add(0.05 + 0.2 * e.size);
    if (e.vent === null && crowd.guest) crowd.world.kick(crowd.guest.bean.id, -420 - 600 * e.size, -160 - 260 * e.size, -3 * e.size);
    if (e.size > 0.45 && e.mine) {
      stage.camera.kick(-0.8 * e.size, l.x, l.y);
      dough.wave = 0;
      // Those in the queue hold their noses, and look up.
      for (const p of crowd.people.values()) if (p.role === 'queue') this.after(0.1, () => (p.mood = 'shocked'));
    }
    const v = stage.app.visible;
    const k = hud.scale;
    // One shout at a time: two of them on each other are none. The coins are told all the same.
    const loud = e.mine && e.size > 0.16 && this.time - this.shouted > 1.1;
    if (loud) {
      this.shouted = this.time;
      const size = (0.42 + 0.5 * e.size) * Math.max(0.8, k);
      const { w, h } = fx.wordSize('PFFFT!');
      const coins = e.coins > 0 ? 110 : 0;
      const { x, y } = this.clear(s.x + (e.vent === null ? -150 : 40) * k, s.y - (e.vent === null ? 150 : 90) * k, (w * size) / 2 + 16, (h * size) / 2 + 14, coins);
      fx.blurt('PFFFT!', x, y, { size, tilt: -0.12 + 0.2 * ((e.pocket * 0.618) % 1), hold: 0.35 + 0.6 * e.seconds });
      if (e.coins > 0) this.after(0.12, () => fx.fareNumber(x + (w * size) / 2 + 54, y + 10 + 52 * (this.out % 2), e.coins, { size: 0.5 + 0.3 * e.size, hold: 0.7 }));
    } else if (e.coins > 0 && e.mine) fx.fareNumber(s.x + 40, Math.max(v.y + 60, s.y - 60), e.coins, { size: 0.46 });
    speech.pfft(e.size, e.mine, at, e.seconds);
  }
  /** The nearest free place for a word of this half width and height, with so much more to its right: neither over the cloud nor over the sign. */
  private clear(x0: number, y0: number, w: number, h: number, more: number): Spot {
    const { hud, stage } = this;
    const v = stage.app.visible;
    const boxes = hud.fixed();
    const best = { x: x0, y: y0 };
    let least = Infinity;
    for (const dy of [0, 70, -60, 130]) for (const dx of [0, -120, 120, -260, 260, -420]) {
      const x = Math.max(v.x + w + 10, Math.min(v.x + v.width - w - more - 10, x0 + dx));
      const y = Math.max(v.y + h + 10, y0 + dy);
      let cost = Math.hypot(x - x0, (y - y0) * 1.4) * 0.6;
      for (const r of boxes) {
        const over = Math.min(x + w + more, r.x + r.width) - Math.max(x - w, r.x);
        const down = Math.min(y + h, r.y + r.height) - Math.max(y - h, r.y);
        if (over > 0 && down > 0) cost += 300 + over;
      }
      if (cost < least) [least, best.x, best.y] = [cost, x, y];
    }
    return best;
  }
  private readonly later: { at: number; fn: () => void }[] = [];
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  // -------------------------------------------------------------------------------------------------------------------- view

  /** Hand in the dough, on the screen; null = not there. */
  pose(): HandPose | null {
    const { stage } = this;
    const { dough } = stage;
    const hand = this.on ? this.game.belly!.hand : null;
    if (this.held !== null && this.on) {
      const m = dough.belly!.vents[this.held];
      if (!m) return null;
      const s = this.see(m);
      return { x: s.x, y: s.y + 6, gesture: 'grab', angle: 0.5, scale: 0.8 * stage.scale };
    }
    if (!hand) return null;
    const s = this.see(dough.spot(hand.x, hand.y));
    const soft = 1 - this.game.belly!.gives;
    return { x: s.x, y: s.y, gesture: 'open', press: 0.25 + 0.6 * hand.press, angle: this.lean, strain: 0.75 * soft * hand.press, scale: 0.94 * stage.scale, warm: (this.game.state.parts['glove'] ?? 0) > 0 };
  }

  frame(dt: number): void {
    this.time += dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
    const { stage } = this;
    const { dough } = stage;
    this.marks.view.visible = this.on;
    if (!this.on) return void (this.glove.view.visible = false);
    if (this.marks.view.parent !== dough.over) dough.over.addChild(this.marks.view, this.glove.view);
    this.leak(dt);
    this.seep(dt);
    this.hear(dt);
    this.mark(dt);
  }

  /** What goes on in the necks. */
  private leak(dt: number): void {
    const { stage } = this;
    const { dough, fx } = stage;
    const { belly, flow } = dough;
    flow.clear();
    for (let i = this.leaks.length - 1; i >= 0; i--) {
      const l = this.leaks[i]!;
      l.t += dt;
      if (l.t > l.seconds + 0.1) {
        this.leaks.splice(i, 1);
        continue;
      }
      const f = Math.max(0, Math.min(1, l.flow(l.t)));
      const at = l.vent === null ? belly!.door : belly!.vents[l.vent];
      if (!at) continue;
      const p = this.lane(at);
      const angle = l.vent === null ? Math.PI : at.angle;
      if (l.vent !== null) flow.set(l.vent, Math.max(flow.get(l.vent) ?? 0, f));
      if (f < 0.05) continue;
      fx.steam(p.x, p.y, angle, 0.35 + 0.65 * f * (0.4 + 0.6 * l.size));
      l.puff -= dt * f;
      if (l.puff <= 0) {
        l.puff = 0.075;
        const side = 0.5 * Math.sin(l.t * 41);
        if (this.game.city) fx.dust(p.x, p.y, angle + 0.4 * side, (0.6 + 0.6 * l.size) * f);
        else fx.huffs([{ x: p.x + Math.cos(angle) * 12, y: p.y + Math.sin(angle) * 12, angle: angle + 0.4 * side, size: 0.55 + 0.75 * l.size }], 0.75 + 0.5 * f);
      }
      // Somebody's hat has had enough of it.
      l.hat -= dt;
      if (l.hats > 0 && l.hat <= 0) {
        const n = l.id + l.hats--;
        l.hat = 0.09 + 0.1 * ((n * 0.618) % 1);
        const a = angle + 0.7 * (((n * 0.754) % 1) - 0.5);
        const v = 700 + 700 * l.size + 300 * ((n * 0.381) % 1);
        fx.loose.throw(HATS[n % HATS.length]!, p.x, p.y, Math.cos(a) * v, Math.sin(a) * v, LANE + 14 + 40 * ((n * 0.5698) % 1), 0, 0.72);
      }
    }
  }

  /** The hand lies on the air and does not push it: a little steam at the way out says that this is the right thing to press, and the driver says what is missing. */
  private seep(dt: number): void {
    const { stage, game } = this;
    const belly = game.belly!;
    const p = belly.seeps === null ? undefined : belly.pockets.find((q) => q.id === belly.seeps);
    if (!p) return void (this.lies = 0);
    const out = wayOut(p.x, p.y, belly.vents);
    const at = out.via < 0 ? stage.dough.belly!.door : stage.dough.belly!.vents[out.via]!;
    const l = this.lane(at);
    const angle = out.via < 0 ? Math.PI : stage.dough.belly!.vents[out.via]!.angle;
    if (this.lies === 0) this.sound.play('pfft', { size: 0.05, through: out.via < 0 ? 'door' : 'vent', x: this.see(at).x, gain: -9 });
    if (out.via >= 0) stage.dough.flow.set(out.via, Math.max(stage.dough.flow.get(out.via) ?? 0, 0.25));
    stage.fx.steam(l.x, l.y, angle + 0.12 * Math.sin(this.time * 31), 0.34);
    const before = this.lies;
    this.lies += dt;
    if (before < STILL && this.lies >= STILL && this.hinted < 3 && this.out < 8) {
      this.hinted++;
      this.speech.still();
    }
  }

  /** The dough, and what is in it. */
  private hear(dt: number): void {
    const { game, sound, stage } = this;
    const belly = game.belly!;
    const { hand } = belly;
    if (!hand) {
      this.silence();
      this.speed = this.lean = 0;
      this.wrong = Math.max(0, this.wrong - dt);
      return;
    }
    const fast = dt > 0 ? apart(hand.x, hand.y, this.was.x, this.was.y) / dt : 0;
    this.speed = approach(this.speed, fast, 0.04, dt);
    const side = dt > 0 ? (this.was.x - hand.x) / dt : 0;
    this.lean = approach(this.lean, Math.max(-0.5, Math.min(0.5, side * 0.35)), 0.07, dt);
    Object.assign(this.was, { x: hand.x, y: hand.y });
    const x = this.see(stage.dough.spot(hand.x, hand.y)).x;
    const speed = Math.min(1, this.speed / 2.4);
    const now = { pressure: 0.3 + 0.7 * hand.press, speed, strain: Math.min(1, game.strain()), height: hand.y, x };
    this.kneads ??= sound.play('knead', now);
    this.kneads?.set(now);
    // The pocket under the hand.
    let best: (typeof belly.pockets)[number] | null = null;
    let far = belly.reach + 0.1;
    for (const p of belly.pockets) {
      const d = apart(p.x, p.y, hand.x, hand.y) - p.r;
      if (d < far) [far, best] = [d, p];
    }
    if (best) {
      const out = wayOut(best.x, best.y, belly.vents);
      this.near = approach(this.near, Math.max(0, 1 - apart(best.x, best.y, out.x, out.y) / 0.9), 0.05, dt);
      const says = { speed: Math.min(1, Math.hypot(best.vx * RULE.long, best.vy) / 1.7), size: Math.min(1, best.share / RULE.full), near: this.near, x };
      this.squeaks ??= sound.play('bubble', says);
      this.squeaks?.set(says);
      this.squeaks && (this.last = best.id);
    } else if (this.squeaks) {
      this.squeaks.release(!belly.pockets.some((p) => p.id === this.last));
      this.squeaks = null;
    }
    // While they breathe out it only wobbles.
    if (belly.gives < 0.4 && best && this.speed > 0.35) {
      this.wrong += dt;
      if (this.wrong > 0.7 && this.told < 3) {
        this.told++;
        this.wrong = -9;
        this.speech.wrongWay();
      }
    }
  }
  private last = -1;

  /** The way for the largest pocket, in chalk on the skin: while they breathe in, for whoever has not done it often. */
  private mark(dt: number): void {
    const { marks: b, game, stage } = this;
    const { dough } = stage;
    const belly = game.belly!;
    b.begin(0, 0);
    const p = game.bus.phase === 'board' && !game.bus.hand && game.bus.scream === null ? worst(belly, 0.012) : undefined;
    const want = p && (this.teach || (belly.gives > 0.6 && (this.out < 5 || p.share > 0.05))) ? 1 : 0;
    this.hint = approach(this.hint, want, want ? 0.12 : 0.05, dt);
    if (p && this.hint > 0.03) {
      const k = stage.k;
      const out = wayOut(p.x, p.y, belly.vents);
      const seen = dough.pockets.find((q) => q.id === p.id);
      const a = seen ? { x: seen.x / k, y: seen.y / k } : dough.toRoom(dough.spot(p.x, p.y));
      const neck = out.via >= 0 ? dough.belly!.vents[out.via] : null;
      const e = neck ? { x: neck.x / k, y: neck.y / k } : dough.toRoom(dough.belly!.door);
      const r = (seen?.r ?? 40) / k;
      const far = Math.hypot(e.x - a.x, e.y - a.y);
      const [dx, dy] = [(e.x - a.x) / far, (e.y - a.y) / far];
      const from = r + 14;
      const n = Math.max(1, Math.min(5, Math.floor((far - from - 24) / 34)));
      const color = mix(PAPER, SUNFLOWER, 0.35);
      this.guide(dt, { x: a.x, y: a.y }, { x: e.x, y: e.y });
      if (this.teach) this.arrow(a.x + dx * from, a.y + dy * from, e.x - dx * 6, e.y - dy * 6);
      else for (let i = 0; i < n; i++) {
        // They run ahead, one after the other.
        const u = (i + ((this.time * 1.7) % 1)) / n;
        const d = from + (far - from - 24) * u;
        const s = 13 * this.hint * Math.min(1, u * 5, (1 - u) * 5 + 0.2);
        const [x, y] = [a.x + dx * d, a.y + dy * d];
        const line = [x - dx * s - dy * s, y - dy * s + dx * s, x + dx * s * 0.5, y + dy * s * 0.5, x - dx * s + dy * s, y - dy * s - dx * s];
        b.ribbon(line, 13 * this.hint, INK);
        b.ribbon(line, 7 * this.hint, color);
      }
    }
    else this.guide(dt, null, null);
    this.streaks(dt);
    b.end(this.time);
  }
  /** One large arrow, from the air to the way out. It grows, and then it beckons. */
  private arrow(x0: number, y0: number, x1: number, y1: number): void {
    const { marks: b } = this;
    const grown = Math.min(1, this.lesson1 / 0.45);
    const [wx, wy] = [x1 - x0, y1 - y0];
    const long = Math.max(60, Math.hypot(wx, wy)) * grown;
    const [dx, dy] = [wx / (Math.hypot(wx, wy) || 1), wy / (Math.hypot(wx, wy) || 1)];
    const nudge = 7 * Math.sin(this.time * 5.4);
    const [ex, ey] = [x0 + dx * (long + nudge), y0 + dy * (long + nudge)];
    // A little bow, so that it does not look like a crack in the glass.
    const bow = 0.09 * long;
    const line: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const side = bow * 4 * u * (1 - u);
      line.push(x0 + (ex - x0) * u + dy * side, y0 + (ey - y0) * u - dx * side);
    }
    const s = 40 * grown;
    const head = [ex - dx * s - dy * s * 0.8, ey - dy * s + dx * s * 0.8, ex, ey, ex - dx * s + dy * s * 0.8, ey - dy * s - dx * s * 0.8];
    for (const [w, c] of [[25, INK], [13, SUNFLOWER]] as const) {
      b.ribbon(line, w * grown, c);
      b.ribbon(head, w * grown, c);
    }
  }
  /** A glove goes the way that the air should go: down on it, along, off. Whoever has a hand in there themselves needs none. */
  private guide(dt: number, from: Spot | null, to: Spot | null): void {
    const { glove } = this;
    this.lesson1 = this.teach ? this.lesson1 + dt : 0;
    if (!this.teach) this.shows = 0;
    const on = this.teach && from !== null && to !== null && !this.palm && this.shows < ROUNDS * ROUND && this.lesson1 > 0.5;
    glove.view.visible = on;
    if (!on) return;
    this.shows += dt;
    const t = this.shows % ROUND;
    const u = Math.max(0, Math.min(1, (t - 0.55) / 1.15));
    const way = u * u * (3 - 2 * u);
    const down = Math.min(1, t / 0.3);
    const off = Math.max(0, Math.min(1, (t - 1.8) / 0.3));
    const lift = 60 * ((1 - down) ** 2 + off * off);
    glove.view.visible = off < 1;
    // Clearly not the hand of whoever plays: one sees through it.
    if (!this.pale) glove.view.filters = [(this.pale = new AlphaFilter({ alpha: 0, antialias: 'inherit' }))];
    this.pale.alpha = 0.62 * Math.min(1, down * 1.5) * (1 - off);
    glove.update({ x: from.x + (to.x - from.x) * 0.94 * way + lift * 0.4, y: from.y + (to.y - from.y) * 0.94 * way + lift, gesture: 'open', press: 0.7 * down * (1 - off), angle: -0.12 - 0.3 * Math.sin(Math.PI * u), scale: 0.95 }, dt);
  }

  /** What a swipe has sent off leaves lines behind it, and where it will get out there is a light: so one knows at once that it was a good one. */
  private streaks(dt: number): void {
    const { marks: b, flicks, stage } = this;
    const { dough, k: zoom } = stage;
    for (let i = flicks.length - 1; i >= 0; i--) {
      const f = flicks[i]!;
      f.t += dt;
      const u = f.t / (0.34 + 0.3 * f.k);
      if (u >= 1) {
        flicks.splice(i, 1);
        continue;
      }
      const seen = dough.pockets.find((q) => q.id === f.pocket);
      const at = seen ? { x: seen.x / zoom, y: seen.y / zoom } : dough.toRoom(dough.spot(f.x, f.y));
      const r = (seen?.r ?? 46) / zoom;
      const fade = 1 - u * u;
      for (let j = -2; j <= 2; j++) {
        // Longest in the middle, and each of them a little late.
        const side = (j / 2.3) * r;
        const back = Math.sqrt(Math.max(0, r * r - side * side)) + 10 + 16 * u;
        const long = (70 + 120 * f.k) * (1 - 0.22 * Math.abs(j)) * Math.min(1, u * 5) * fade;
        const [x, y] = [at.x - f.dy * side - f.dx * back, at.y + f.dx * side - f.dy * back];
        const line = [x, y, x - f.dx * long * 0.5, y - f.dy * long * 0.5, x - f.dx * long, y - f.dy * long];
        b.ribbon(line, [11 * fade, 8 * fade, 3 * fade], INK);
        b.ribbon(line, [6.4 * fade, 4 * fade, 0.6 * fade], PAPER);
      }
      if (f.to === null) continue;
      const way = f.to < 0 ? dough.belly!.door : dough.belly!.vents[f.to];
      if (!way) continue;
      const m = { x: way.x / zoom, y: way.y / zoom };
      const angle = f.to < 0 ? Math.PI : dough.belly!.vents[f.to]!.angle;
      for (let j = -2; j <= 2; j++) {
        const a = angle + j * 0.42;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const from = 26 + 26 * u;
        const long = (30 + 26 * f.k) * fade * (1 - 0.14 * Math.abs(j));
        const line = [m.x + c * from, m.y + s * from, m.x + c * (from + long), m.y + s * (from + long)];
        b.ribbon(line, [13 * fade, 9 * fade], INK);
        b.ribbon(line, [7.6 * fade, 3.6 * fade], SUNFLOWER);
      }
    }
  }
  /** For the first lesson: the back of the largest pocket on the screen, and where the way out is. */
  lesson(): { pocket: Spot; middle: Spot; r: number; vent: Spot | null; size: number } | null {
    if (!this.on) return null;
    const belly = this.game.belly!;
    const p = worst(belly, 0.02);
    if (!p) return null;
    const out = wayOut(p.x, p.y, belly.vents);
    const back = behind(p, belly.vents);
    const seen = this.stage.dough.pockets.find((q) => q.id === p.id);
    return { size: p.share, r: (seen?.r ?? 60) * SCALE * this.stage.camera.now.zoom, middle: this.see(this.stage.dough.spot(p.x, p.y)), pocket: this.see(this.stage.dough.spot(back.x, back.y)), vent: out.via >= 0 ? this.see(this.stage.dough.belly!.vents[out.via]!) : null };
  }

  state(): Record<string, unknown> {
    const { game, stage } = this;
    const belly = game.belly;
    if (!belly || !stage.dough.on) return { palm: false };
    const at = (x: number, y: number): { x: number; y: number } => {
      const s = this.see(stage.dough.spot(x, y));
      return { x: Math.round(s.x), y: Math.round(s.y) };
    };
    return {
      palm: this.palm, over: this.over, held: this.held, out: this.out, gives: belly.gives, air: belly.air, units: SCALE * stage.camera.now.zoom,
      pockets: belly.pockets.map((p) => ({ id: p.id, share: Math.round(p.share * 1000) / 1000, ...at(p.x, p.y), back: ((q) => at(q.x, q.y))(behind(p, belly.vents)), out: ((q) => at(q.x, q.y))(wayOut(p.x, p.y, belly.vents)), x0: p.x, y0: p.y, r: p.r })),
      vents: belly.vents.map((_, v) => {
        const m = stage.dough.belly!.vents[v]!;
        const s = this.see(m);
        return { x: Math.round(s.x), y: Math.round(s.y) };
      }),
    };
  }
}
