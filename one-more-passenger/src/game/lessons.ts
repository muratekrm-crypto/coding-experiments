import { ERROR, PROMPT, SHOP } from '../core/data/text.ts';
import { DOUGH_PROMPT } from '../core/data/text2.ts';
import type { Game, GameEvent } from '../core/index.ts';
import { Spring } from '../engine/spring.ts';
import { Chalk, type ChalkOpts } from '../ui/chalk.ts';
import type { Rect } from '../ui/kit.ts';
import { HUD_PIECES, type Hud, type HudModel, type HudPiece } from '../ui/index.ts';
import type { Air } from './air.ts';
import { BREATHES } from './coach.ts';
import type { Hand } from './hand.ts';
import { PINK, SUNFLOWER } from '../render/palette.ts';
import { SCALE } from './camera.ts';
import type { Stage } from './stage.ts';
import { TITLE, Title } from './title.ts';

type Lesson = 'hold' | 'let go' | 'exhale' | 'cord' | 'knead' | 'place';

/** Whoever has bought so many parts knows how that is done. */
const BUYER = 3;
/** Seconds: how long somebody who has bought before may leave the light on; from one word of the mechanic to the next. */
const PATIENCE = 20;
const TALKS = 9;

/**
 * The first minutes. Nothing hangs in the picture but the title; every sign comes in at the moment it is of use, and stays. A few
 * short lines of chalk may appear, each only if the player has not found out by themselves. The stall explains itself: the mechanic says hello,
 * and at the first thing that the purse can pay for a small hand shows what to do, until it has been done. All of it follows from the state of
 * the game: whoever loads a game has learnt this already.
 */
export class Lessons {
  private title: Title | null = null;
  private readonly springs = Object.fromEntries(HUD_PIECES.map((k) => [k, new Spring(0, { freq: 2.1, damping: 0.62 })])) as Record<HudPiece, Spring>;
  private line: Lesson | null = null;
  /** Seconds that something has been the case, by name. */
  private readonly age: Record<string, number> = {};
  private time = 0;
  /** Lines written so far. */
  written = 0;
  /** The browser keeps no save. Said once, at a quiet moment. */
  homeless = false;
  private warned = -1;
  private readonly done = new Set<Lesson>();
  /** Shoves without an ear since the last one that went well, and well ones since the last one without. */
  private deaf = 0;
  private well = 0;
  private waited = 0;
  /** The bus has left, or burst, while the two lines about the breath were there. */
  private unread = false;
  /** Where they stand: they do not wander about. */
  private spot: { x: number; y: number; for: string } | null = null;
  /** How often each line has been written: nobody is told anything a third time. */
  private readonly told: Partial<Record<Lesson, number>> = {};

  /** The player is inside, and the street does not speak to them: only what is of use in there hangs in the picture. */
  inside = false;
  /** Something large happens in the picture: all signs make way. */
  clear = false;
  /** The purse shows itself for so long: something is thrown into it. */
  coins = 0;
  /** The dough, for the two lines that are about it. */
  air: Air | null = null;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly hand: Hand, private game: Game) {}

  /** Nobody has gone in yet, ever. */
  private get fresh(): boolean {
    const { stats } = this.game.state;
    // Whoever has the night shift has done this for a million people.
    if (this.game.night) return false;
    return stats.perfect + stats.good + stats.dull + stats.trips + stats.bursts === 0;
  }
  private get novice(): boolean {
    const { stats } = this.game.state;
    return stats.trips + stats.bursts === 0 && !this.game.night;
  }

  reset(game: Game): void {
    this.game = game;
    this.hud.chalk.wipeAll();
    this.line = null;
    this.deaf = 0;
    this.well = 0;
    this.waited = 0;
    this.unread = false;
    this.spot = null;
    this.done.clear();
    for (const k in this.age) delete this.age[k];
    for (const k in this.told) delete this.told[k as Lesson];
    this.said.hello = this.said.now = undefined;
    this.hud.shelf.guide = -1;
    this.title?.destroy();
    this.title = null;
    if (this.fresh) {
      this.title = new Title();
      this.stage.room.addChildAt(this.title.view, 0);
    }
    const want = this.want();
    for (const k of HUD_PIECES) this.springs[k].snap(want[k]);
    this.hang();
  }

  /** The title is still there: nobody has touched anything. */
  get still(): boolean {
    return this.title !== null && this.fresh;
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (e.type === 'shoved' && e.shove.by === 'you') {
      this.title?.leave();
      this.done.add('hold').add('let go');
      const dull = e.shove.grade === 'dull';
      this.deaf = dull ? this.deaf + 1 : 0;
      this.well = dull ? 0 : this.well + 1;
      // One that goes well may be luck, and so may two. Three, after it has been said: understood.
      if (this.well > 2 && this.line === 'exhale') this.finish('exhale');
      this.wipe('hold');
      this.wipe('let go');
    } else if (e.type === 'phase' && e.phase !== 'board') {
      this.wipe('cord');
      // It is not learnt yet: at the next stop it comes back.
      if (this.line === 'exhale') this.unread = true;
      this.wipe('exhale');
      this.wipe('knead');
      this.wipe('place');
      if (e.phase === 'pull') this.done.add('cord');
    } else if (e.type === 'bought') {
      this.hud.shelf.guide = -1;
      this.age.light = 0;
    } else if (e.type === 'took') this.wipe('hold');
    else if (e.type === 'pfft' && e.mine) this.finish('knead');
    else if (e.type === 'placed') this.finish('place');
  }

  // ------------------------------------------------------------------------------------------------------------ what hangs there

  private want(): Record<HudPiece, number> {
    const { game, fresh, novice } = this;
    if (this.clear) return { count: 0, cord: 0, dream: 0, purse: 0, shelf: 0, sign: 0 };
    if (this.inside) return { count: 1, cord: 1, dream: 0, purse: this.coins > 0 ? 1 : 0, shelf: 0, sign: 1 };
    const { bus } = game;
    const { stats } = game.state;
    const away = bus.phase === 'pull' || bus.phase === 'ride' || bus.phase === 'burst';
    const out = novice || (stats.trips + stats.bursts === 1 && away && !game.night);
    // Whoever flies through the picture needs all of it: the board with the parts goes down until they have landed.
    const clear = bus.phase === 'burst' && bus.since < 1.75;
    // One thing after the other: the number when the title has gone, the cord when there is something to win.
    const cord = !novice || (game.mayPullAway && stats.perfect + stats.good + stats.dull >= 3);
    return { count: fresh || this.title ? 0 : 1, cord: cord ? 1 : 0, dream: cord ? 1 : 0, purse: novice ? 0 : 1, shelf: out || clear ? 0 : 1, sign: 1 };
  }

  /** The picture is explaining something about the dough: nobody else should talk. */
  get teaches(): boolean {
    return this.line === 'knead' || this.line === 'place';
  }
  /** There is a line on the road. (The two about the breath hang in the sky, and are in nobody's way.) */
  get writes(): boolean {
    return (this.line !== null && this.line !== 'exhale') || this.hud.chalk.has('store');
  }

  /** The board is in its place, or on its way there. */
  get board(): boolean {
    return this.springs.shelf.value > 0.3;
  }

  /** The disc for the pause hangs there from the beginning; the sign round it comes after the first trip. */
  shape(m: HudModel): HudModel {
    const { stats, parts } = this.game.state;
    const { phase } = this.game.bus;
    const first = !this.game.night && stats.trips + stats.bursts === 1 && phase !== 'board' && Object.keys(parts).length === 0;
    if (this.novice || first) m.goal = null;
    return m;
  }

  private hang(): void {
    for (const k of HUD_PIECES) this.hud.shown[k] = Math.max(0, this.springs[k].value);
  }

  // ------------------------------------------------------------------------------------------------------------------- the chalk

  private write(id: Lesson, text: string, x: number, y: number, to: { x: number; y: number }, bow = 0.2, size = 46, more: Partial<ChalkOpts> = {}): void {
    if (this.line !== id) {
      if (this.line) this.wipe(this.line);
      this.line = id;
      this.written++;
      this.told[id] = (this.told[id] ?? 0) + 1;
      this.waited = 0;
    }
    this.hud.chalk.write(id, text, x, y, { size: size * this.hud.scale, to, bow, ...more });
  }
  private finish(id: Lesson): void {
    this.done.add(id);
    this.wipe(id);
  }
  private wipe(id: Lesson): void {
    if (this.line === id) this.line = null;
    this.hud.chalk.wipe(id);
    if (id === 'exhale') this.hud.chalk.wipe('inhale');
  }

  /** The faces in the picture, on the screen: nothing is written on them if there is another place. */
  private faces(): Rect[] {
    const { stage } = this;
    const out: Rect[] = [];
    for (const p of stage.crowd.people.values()) {
      if (p.role !== 'queue') continue;
      const b = p.bean;
      const at = stage.seeStreet(b.x, b.y);
      const r = b.a * 1.15 * SCALE * stage.zoom;
      out.push({ x: at.x - r, y: at.y - r, width: 2 * r, height: 2 * r });
    }
    // The bus, down to its wheels.
    const { body } = stage.crowd;
    const a = stage.see(body.rear, -body.h - 260);
    const c = stage.see(420, 0);
    out.push({ x: a.x, y: a.y, width: c.x - a.x, height: c.y - a.y });
    return out;
  }

  /** They breathe in: wait. They breathe out: now! Two lines beside the door, each with a face, and the one that is true at this moment is lit. */
  private breathe(lip: { x: number; y: number }, patient = true): void {
    const { hud, stage, game } = this;
    const s = hud.scale;
    const size = 40 * s;
    const [a, b] = [`[full] ${PROMPT.inhale}`, `[blow] ${PROMPT.exhale}`];
    const wide = Math.max(Chalk.width(a, size), Chalk.width(b, size)) * 1.07 + size * 0.7;
    const key = `${Math.round(stage.app.visible.width)}:${Math.round(stage.app.visible.height)}`;
    if (this.line !== 'exhale' || this.spot?.for !== key) {
      hud.chalk.wipe('exhale');
      hud.chalk.wipe('inhale');
      const at = hud.free(wide + 20 * s, size * 3.5, { x: lip.x - 400 * s, y: lip.y - 330 * s }, this.faces(), patient);
      // In the sky beside the door, always there: rather a moment later than anywhere else.
      if (at.busy && patient) return;
      this.spot = { x: at.x + 10 * s + size * 0.3, y: at.y + size * 1.35, for: key };
    }
    const { x, y } = this.spot;
    const { phase, exhale } = game.breath;
    const out = phase >= exhale - 0.02 ? Math.min(1, (phase - exhale + 0.02) / 0.03) : Math.max(0, 1 - phase / 0.04);
    // In the colours that the lips of the door have at the same moment: whoever looks there needs no words any more.
    this.write('exhale', b, x, y + size * 1.62, { x: lip.x - 6 * s, y: lip.y }, -0.18, 40, { align: 'left', lit: out, plate: SUNFLOWER });
    hud.chalk.write('inhale', a, x, y, { size, align: 'left', lit: 1 - out, plate: PINK });
  }
  /** For how long this has been so. */
  private since(name: string, on: boolean, dt: number): number {
    return (this.age[name] = on ? (this.age[name] ?? 0) + dt : 0);
  }

  frame(dt: number): void {
    const { game, hud, hand, stage, done } = this;
    const { bus } = game;
    this.time += dt;
    this.waited += dt;
    this.coins -= dt;
    if (this.title) {
      const at = stage.base(TITLE.x, TITLE.y);
      this.title.update(dt, at.x, at.y, 1 / stage.still);
      if (this.title.gone) {
        this.title.destroy();
        this.title = null;
      }
    }
    const want = this.want();
    for (const k of HUD_PIECES) {
      const s = this.springs[k];
      s.target = want[k];
      if (k === 'shelf' && want.shelf === 0) s.value = Math.max(0, s.value);
      s.step(dt);
    }
    this.hang();
    if (this.inside) {
      if (this.line) this.wipe(this.line);
      return;
    }

    const board = bus.phase === 'board';
    const v = stage.app.visible;
    const foot = hud.road.foot - 34 * hud.scale;
    const door = stage.crowd.opening('door')!;
    const lip = stage.seeStreet(door.cx - 10, door.cy + door.gap / 2 + 40);
    const guest = stage.crowd.guest ?? hand.guest;
    const there = guest ? stage.seeStreet(guest.bean.x - 20, guest.bean.y + guest.bean.a + 46) : lip;
    const mouth = stage.seeStreet(door.cx - 26, door.cy - door.gap / 2 + 6);
    const left = Math.max(v.x + 250 * hud.scale, there.x - 300);

    // Hold.
    const idle = this.since('idle', board && !hand.held && !!stage.crowd.guest && !done.has('hold') && this.novice, dt);
    if (idle > 1.1 && !done.has('hold')) this.write('hold', '[hold] Hold.', left, foot, there);
    // Let go. Only for those who keep holding.
    const holds = this.since('holds', board && hand.held && game.charge > 0.5 && !done.has('let go') && this.novice, dt);
    if (holds > 0.25) this.write('let go', '[let-go] Let go.', left, foot, there);
    // The breath, on which everything hangs: as soon as the first one is in, or later for whoever loses the beat again. It stays until three in a row have
    // gone well, and comes back at the next stop if that has not happened.
    const { stats } = game.state;
    const often = this.told.exhale ?? 0;
    const shoves = stats.perfect + stats.good + stats.dull;
    if (this.line === 'exhale' && board) {
      if (this.waited > 40) this.finish('exhale');
      else this.breathe(mouth);
    } else if (board && this.line === null && !done.has('exhale') && stats.trips + stats.bursts < 6 && often < 4 && !game.belly && !game.night && bus.scream === null) {
      // Somebody new is being introduced in that place: one thing after the other.
      const due = hud.chalk.has('debut') ? false : often === 0 ? shoves >= 1 && stats.perfect + stats.good < BREATHES : this.unread || this.deaf >= 3;
      const long = this.since('breath', due, dt);
      if (long > 0.35) {
        this.breathe(mouth, long < 10);
        if (this.line === 'exhale') this.unread = false;
      }
    }
    // The cord: when it is time to go, and nobody has ever pulled it. It stays until the bus is gone, one way or the other.
    const strain = game.strain();
    const tight = board && stats.trips === 0 && !game.night && game.mayPullAway && (strain > (stats.bursts > 0 ? 0.42 : 0.52) || bus.queue.length === 0 || bus.scream !== null);
    if (this.since('tight', tight, dt) > 0.12 || (board && this.line === 'cord')) {
      const { x, y } = hud.cord.grip;
      this.write('cord', PROMPT.pullAway, x - 250 * hud.scale, y + 190 * hud.scale, { x: x - 34 * hud.scale, y: y + 52 * hud.scale }, 0.24);
    }
    this.stall(dt, board);
    this.dough(dt, board);
    this.warn(dt, board, left, foot);
  }

  /** Parts bought so far. */
  private get bought(): number {
    let n = 0;
    for (const k in this.game.state.parts) n += this.game.state.parts[k]!;
    return n;
  }

  /** What the money is for. The mechanic introduces the stall, and a small hand goes to the tag that is lit until somebody does the same. */
  private stall(dt: number, board: boolean): void {
    const { game, hud } = this;
    const { shelf } = hud;
    const { stats } = game.state;
    const { bought } = this;
    // What the cloud means, as long as nobody has seen it come true a few times and spent it.
    hud.dream.tell = !game.night && (stats.trips < 4 || bought < 2);
    // From the second trip on the sign says what makes it grow, until a star does. After a purchase the bus is less full, and that is when one has to know.
    hud.dream.coax = !game.night && stats.trips > 0 && (stats.trips < 9 || bought < 4) && !game.belly;
    if (game.night || bought >= BUYER) {
      shelf.guide = -1;
      return;
    }
    const there = board && this.springs.shelf.value > 0.95;
    if (this.since('stall', there && bought === 0, dt) > 0.5 && !this.said.hello && !this.hand.held) {
      this.said.hello = 1;
      if (shelf.lit < 0) return hud.sell(SHOP.hello);
    }
    // Only what can be seen counts: the light goes on when the coins have landed.
    const lit = there ? shelf.lit : -1;
    if (!there) return;
    const wait = this.since('light', lit >= 0, dt);
    const shows = lit >= 0 && wait > (bought === 0 ? 0.7 : PATIENCE);
    shelf.guide = shows ? lit : -1;
    if (!shows) return;
    const n = this.said.now ?? 0;
    if (n < (bought === 0 ? SHOP.now.length : 1) && wait > (bought === 0 ? 1.1 + n * TALKS : PATIENCE) && !this.hand.held) {
      this.said.now = n + 1;
      hud.sell(SHOP.now[bought === 0 ? n : SHOP.now.length - 1]!, lit);
    }
  }
  private readonly said: { hello?: number; now?: number } = {};

  /** The two of Act II, in the sky: the belly is full of faces, and the road is not where one has to look. */
  private dough(dt: number, board: boolean): void {
    const { hud, hand, stage, done, game } = this;
    const at = board && (!hand.held || this.line === 'knead') && game.bus.scream === null ? (this.air?.lesson() ?? null) : null;
    const v = stage.app.visible;
    const s = hud.scale;
    // Once found, the place stays: the bus sways, the words do not.
    const spot = (id: Lesson, text: string, to: { x: number; y: number }): { x: number; y: number } => {
      const key = `${id} ${text} ${Math.round(v.width)}:${Math.round(v.height)}`;
      if (this.line !== id || this.spot?.for !== key) {
        const wide = Chalk.width(text, 50 * s) + 30 * s;
        const at = hud.free(wide, 74 * s, { x: to.x - 40 * s, y: v.y + 130 * s }, this.faces(), true);
        this.spot = { x: at.x + wide / 2, y: at.y + 56 * s, for: key };
      }
      return this.spot;
    };
    const { pffts } = game.state.stats;
    // Whoever has let air out before, in this game or another day, knows.
    const big = at !== null && at.size > 0.045 && (this.air?.out ?? 0) === 0 && pffts < 12;
    const waits = this.since('knead', big && !done.has('knead') && (this.line === null || this.line === 'knead'), dt);
    // Whoever is just speaking has the word: their bubble would lie on the arrow.
    const quiet = this.line === 'knead' || waits > 4 || hud.bubbles.boxes().length === 0;
    if (at && waits > 0.8 && quiet && (this.told.knead ?? 0) < 3) {
      const words = at.vent ? DOUGH_PROMPT.vent : DOUGH_PROMPT.knead;
      const p = spot('knead', words, at.middle);
      this.write('knead', words, p.x, p.y, { x: at.middle.x + 0.62 * at.r, y: at.middle.y - 0.62 * at.r }, 0.2, 50);
      if (this.waited > 16) this.finish('knead');
    } else if (this.line === 'knead' && !big) this.wipe('knead');
    if (this.air) this.air.teach = this.line === 'knead';
    // It hangs, and it can be moved: said once, when the air is somewhere else.
    const far = at !== null && at.vent !== null && Math.abs(at.vent.x - at.pocket.x) > 240 * s && (this.air?.out ?? 0) > 1;
    const hangs = this.since('place', far && !done.has('place') && !this.air?.palm && (this.line === null || this.line === 'place'), dt);
    if (at?.vent && hangs > 0.7 && (this.told.place ?? 0) < 1) {
      const p = spot('place', DOUGH_PROMPT.place, at.vent);
      this.write('place', DOUGH_PROMPT.place, p.x, p.y, { x: at.vent.x, y: at.vent.y - 30 * s }, 0.2, 50);
    } else if (this.line === 'place') {
      const p = at?.vent && spot('place', DOUGH_PROMPT.place, at.vent);
      if (p && at?.vent && this.waited < 7) this.write('place', DOUGH_PROMPT.place, p.x, p.y, { x: at.vent.x, y: at.vent.y - 30 * s }, 0.2, 50);
      else this.finish('place');
    }
  }

  /** The one line that is no lesson: whoever closes this page loses the bus. */
  private warn(dt: number, board: boolean, x: number, y: number): void {
    const { hud, game } = this;
    if (!this.homeless || this.warned > 9) return;
    if (this.warned < 0 && (!board || this.line || game.state.stats.trips < 2 || game.bus.trip.shoves > 0)) return;
    this.warned = Math.max(0, this.warned) + dt;
    if (this.warned > 9 || this.line) hud.chalk.wipe('store');
    else hud.chalk.write('store', ERROR.store, x + 60 * hud.scale, y, { size: 30 * hud.scale });
  }

  state(): Record<string, unknown> {
    return { title: this.title !== null, line: this.line, guide: this.hud.shelf.guide, told: { ...this.said }, written: this.written, homeless: this.homeless, shown: Object.fromEntries(HUD_PIECES.map((k) => [k, Math.round(this.springs[k].value * 100) / 100])) };
  }
}
