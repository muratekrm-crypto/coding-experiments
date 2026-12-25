import { Container } from 'pixi.js';
import { SHOP } from '../core/data/text.ts';
import type { GameApp } from '../engine/app.ts';
import { approach } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import { Above } from './above.ts';
import { hookX, paintUi, WALL, type UiArt } from './art.ts';
import { Bubbles, type SayOpts } from './bubbles.ts';
import { Chalk } from './chalk.ts';
import { Cord } from './cord.ts';
import { Count } from './count.ts';
import { Dream } from './dream.ts';
import { Horn } from './horn.ts';
import { overlapOf, placeFor } from './place.ts';
import { inRect, type Desk, type Rect } from './kit.ts';
import { short, type HudModel } from './model.ts';
import { PartsOnBus } from './parts/index.ts';
import { Prints } from './prints.ts';
import { Purse } from './purse.ts';
import { Shelf } from './shelf.ts';
import { Sign } from './sign.ts';

/** What the player wants. The Hud decides nothing: it asks, and shows the answer. */
export interface HudCalls {
  /** Pull away. Return false if the bus stays: the cord then only twitches. */
  pullAway?: () => boolean | void;
  /** Buy this part. Return false if it was not sold: the part shakes its head. */
  buy?: (id: string) => boolean | void;
  pause?: () => void;
  /** The light over a part has gone on: the money is enough now. */
  lit?: () => void;
  /** Out to the bus of this level. */
  out?: (level: number) => void;
  /** Into the speaking tube: the outermost bus shall pull away. */
  shout?: () => void;
  /** The horn at the edge. Return false if it stays silent. */
  horn?: () => boolean;
}

/** What is where in the scene, in design units, while the bus stands at its stop. For the layout and the bubbles. */
export interface HudPlaces {
  /** The opening where people are pressed in, with room for the hand. */
  door: Rect;
  /** Between these two the board with the parts has room: the wheels. */
  wheels: { rear: number; front: number };
  /** Head of the driver. Follow the bus with it. */
  driver: { x: number; y: number };
}

/** Under this line there is only road and the feet of the wheels, whatever bus stands there. */
const ROAD = 940;
/** So much of the foot of the window, at the left edge, belongs to the booklet of the album. */
const BOOKLET = 118;

export type HudSpot = 'cord' | 'part' | 'pause' | 'above' | 'horn';
export const HUD_PIECES = ['count', 'cord', 'sign', 'purse', 'dream', 'shelf'] as const;
export type HudPiece = (typeof HUD_PIECES)[number];

/**
 * The interface of the game, all of it things of this street (T15).
 *
 *   const hud = new Hud(app, { pullAway: () => game.do({ type: 'pullAway' }) === null, buy: (part) => game.do({ type: 'buy', part }) === null });
 *   app.hud.addChild(hud.view);                      // fonts must be loaded before `new Hud`
 *   clock.onFrame((dt) => hud.update(dt, modelOf(game)));
 *
 * Input: ask the Hud first. `down` returns true if it took the press; then the hand must not shove.
 *
 *   input.on('move', (p) => hud.move(p.x, p.y));       input.on('up', () => hud.up());
 *   input.on('down', (p) => hud.down(p.x, p.y) || hand.down(p));    input.on('keydown', (k) => hud.key(k.code) || …);
 *
 * Events of the game (ATTACH, T17):
 *   paid    hud.purse.expect(receipt.total); fx.pay({ to: hud.purse.mouth, onArrive: (n) => hud.purse.land(n), onDone: () => hud.purse.settle() })
 *   bought  hud.purchase(part, () => hud.bolted.spot(bus, part, slot) on the screen, () => { hud.bolted.bolt(bus, part, slot); sound of metal })
 *   shoved  hud.shake(0.3 … 1)          burst  hud.burst()          barks, NO and WHY  hud.say(text, x, y, { who })
 */
export class Hud {
  /** For `app.hud`. Children from back to front; the hand of the player may go on top. */
  readonly view = new Container({ label: 'hud', eventMode: 'none' });
  /**
   * What somebody has to read: bubbles and chalk. It hangs in `view`; the game hangs it over hand and coins (`Show`), for words that lie under a glove
   * teach nobody anything.
   */
  readonly words = new Container({ label: 'hud words', eventMode: 'none' });
  readonly count = new Count();
  readonly sign = new Sign();
  readonly purse = new Purse();
  readonly dream = new Dream();
  readonly cord = new Cord();
  readonly shelf = new Shelf();
  readonly horn = new Horn();
  /** The buses around, for whoever is inside. */
  readonly above = new Above();
  readonly bubbles = new Bubbles();
  readonly chalk: Chalk;
  readonly bolted: PartsOnBus;
  readonly art: UiArt;
  /** More places where no bubble may stand: whatever else the game hangs in the picture. */
  readonly keepOff: Rect[] = [];
  readonly places: HudPlaces = {
    door: { x: 400, y: 400, width: 200, height: 340 },
    wheels: { rear: 740, front: 1462 },
    driver: { x: 1545, y: 318 },
  };
  /**
   * How far each piece has come into the picture: 0 = still outside, and nobody can touch it, 1 = in its place. In the first minute they
   * come one by one, when they are of use. Write it whenever you like; the next `update` moves them.
   */
  readonly shown: Record<HudPiece, number> = { count: 1, cord: 1, sign: 1, purse: 1, dream: 1, shelf: 1 };
  /** Something else hangs in the upper corner on the right, so big (in units of `scale`): where the cloud would touch it, that goes below. */
  corner = { w: 0, h: 0 };
  /** The bus has grown into the sky over the cab: what pulling away would bring hangs at the cord then. */
  tall = false;
  /** 0 = in the street, 1 = in a bus: there people push in at the corners of the picture, and the number moves up to the cord. */
  private within = 0;
  /** Size of everything against 1080p: grows in small windows, where letters would get too small. */
  scale = 1;

  private readonly prints = new Prints();
  private readonly desk: Desk;
  private readonly off: () => void;
  /** What the layout was made for: places and pieces. */
  private readonly laid = new Float64Array(8 + HUD_PIECES.length);

  constructor(
    private readonly app: GameApp,
    private readonly calls: HudCalls = {},
  ) {
    this.art = paintUi();
    const { source } = this.art;
    const desk: Desk = (this.desk = {
      art: this.art, prints: this.prints, time: 0,
      back: new InkBatch(source, 'hud'), backPrint: new InkBatch(this.prints.source, 'hud prints'), front: new InkBatch(source, 'hud front'), frontPrint: new InkBatch(this.prints.source, 'hud front prints'), words: new InkBatch(this.prints.source, 'hud words'),
    });
    desk.back.boil = desk.front.boil = 0.35;
    desk.backPrint.boil = desk.frontPrint.boil = desk.words.boil = 0;
    this.chalk = new Chalk(this.prints);
    this.bolted = new PartsOnBus(this.art);
    this.words.addChild(this.chalk.view, desk.words.view);
    this.view.addChild(this.sign.people.view, desk.back.view, desk.backPrint.view, desk.front.view, desk.frontPrint.view, this.words);
    this.cord.onPull = () => this.calls.pullAway?.();
    this.shelf.onBuy = (id) => this.calls.buy?.(id);
    this.shelf.onShort = (missing) => {
      this.purse.short();
      // While the card lies open it says the same, and shakes its head.
      if (!this.shelf.card) this.sell(SHOP.need(short(Math.max(1, Math.ceil(missing)))), this.shelf.asked);
    };
    this.shelf.onLit = () => {
      this.purse.lean();
      this.calls.lit?.();
    };
    this.off = app.events.on('resize', () => this.layout());
    this.layout();
  }

  destroy(): void {
    this.off();
    for (const b of this.batches) b.destroy();
    this.chalk.destroy();
    this.sign.people.destroy();
    this.prints.destroy();
    this.art.texture.destroy(true);
    this.view.destroy();
    if (!this.words.destroyed) this.words.destroy();
  }
  private get batches(): InkBatch[] {
    const { back, backPrint, front, frontPrint, words } = this.desk;
    return [back, backPrint, front, frontPrint, words];
  }

  // ------------------------------------------------------------------------------------------------------------- places

  /** Have the places or the pieces moved since the last layout? Then once more: the bus grows, the camera follows it. */
  private follow(): void {
    const { places, laid, shown } = this;
    const now = [places.door.x, places.wheels.rear, places.wheels.front, places.driver.x, this.corner.h, this.within * 400, this.above.plates[1].there.value * 400, this.tall ? 1 : 0, ...HUD_PIECES.map((k) => shown[k] * 400)];
    let moved = false;
    for (let i = 0; i < now.length; i++) if (Math.abs(now[i]! - laid[i]!) > 0.25) moved = true;
    if (!moved) return;
    laid.set(now);
    this.layout();
  }

  /** Everything finds its place in the window. `update` calls it by itself when `places` or `shown` have changed. */
  layout(): void {
    const v = this.app.visible;
    const { scale, renderer } = this.app;
    const [left, right, top, foot] = [v.x, v.x + v.width, v.y, v.y + v.height];
    // 24 units are 16 px at 1280 × 720. Below that size things grow, and windows that are taller have the room for it.
    const s = (this.scale = Math.max(1, Math.min(1.36, 2 / 3 / scale)));
    const { count, cord, sign, purse, dream, shelf, places } = this;

    // Over the door: how many, and the cord, both near the hand.
    const out = (piece: HudPiece): number => 1 - Math.min(1.1, this.shown[piece]);
    const spare = Math.max(0, -top);
    // However long the bus is, there is room for three digits to the left of the cord.
    const [cordX, cordY, long] = [Math.max(left + 332 * s, places.door.x + 108), top - 4 - 190 * s * out('cord'), 92 + (spare / s) * 0.75];
    // Only a jump makes the rope hang still again: when it moves a little it swings along.
    if (cord.at.scale !== s || Math.hypot(cord.at.x - cordX, cord.at.y - cordY) > 40) cord.place();
    cord.at.scale = s;
    cord.at.x = cordX;
    cord.at.y = cordY;
    cord.at.length = long;
    const { within } = this;
    const small = (count.at.scale = s * (1 - 0.36 * within));
    const edge = Math.max(left + 150 * s * within, cord.at.x - 62 * s - 560);
    count.at.width = Math.min(620, cord.at.x - 62 * s - edge - 26);
    count.at.x = cord.at.x - 62 * s - count.at.width / 2;
    count.at.y = top + 208 * small - 330 * s * out('count');

    sign.at.scale = s;
    // Inside only its disc is left, beside the boards of the buses around: the corner belongs to somebody's face.
    const two = Math.min(1, Math.max(0, this.above.plates[1].there.value));
    sign.at.x = right - 164 * s + (left + v.width * 0.56 + 156 * s + 170 * two * s - right + 164 * s) * within;
    sign.at.y = top + (198 - 142 * within) * s - 420 * s * out('sign');
    sign.at.top = Math.min(top, sign.at.y - 198 * s);
    // Over the small bus: those around it, side by side.
    this.above.plates.forEach((p, i) => {
      p.at.scale = s * (1 - 0.14 * two);
      p.at.x = left + v.width * 0.56 + (i === 0 ? -170 * two : 164) * s;
      p.at.y = top + (86 - 9 * two) * s;
    });
    dream.at.scale = s;
    dream.left = this.tall;
    dream.at.x = this.tall ? cordX + 236 * s : Math.min(places.driver.x - 40, sign.at.x - 312 * s);
    const under = this.tall && dream.at.x + 172 * s > right - this.corner.w * s ? this.corner.h : 0;
    dream.at.y = top + ((this.tall ? 104 : 112) + under) * s + spare * 0.42 - 300 * s * out('dream');

    // At the foot: the parts before the wheels, the purse in front of the bus.
    const low = Math.max(0, foot - 1080);
    purse.at.scale = s;
    purse.at.x = Math.min(right - 316 * s, places.wheels.front + 154 * s + Math.max(0, right - 1920) * 0.5);
    purse.at.y = foot - 14 * s + 260 * s * out('purse');
    purse.room = right - purse.at.x - 104 * s;
    // The rail stands in the road and hides no more of the wheels than their feet: a taller window lets it grow. To its left the road stays free for
    // chalk and for the slip of the album; only where there is much road over it, that is where they go, and it may take all but the booklet.
    const deep = foot - ROAD > 260;
    const edge0 = left + (deep ? BOOKLET + 8 : 420 * s);
    const edge1 = purse.at.x - 84 * s;
    const lowest = foot - (low > 20 ? 10 * s : 3);
    shelf.at.scale = Math.max(0.9, Math.min(1.45, (lowest - ROAD) / WALL.h, (edge1 - edge0) / (WALL.w + 24)));
    const half = (WALL.w / 2 + 12) * shelf.at.scale;
    shelf.at.x = Math.max(edge0 + half, Math.min(edge1 - half, (places.wheels.rear + places.wheels.front) / 2));
    shelf.at.y = lowest + 400 * s * out('shelf');
    Object.assign(shelf.view, v);
    Object.assign(this.horn.at, { x: right - 118 * s, y: top + 452 * s + spare * 0.3, scale: s });
    this.prints.sharpen(scale * renderer.resolution * s, true);
    shelf.crisp = Math.ceil((shelf.at.scale / s) * 10) / 10;
    this.bubbles.scale = s;
    this.chalk.visible = v;
  }

  // -------------------------------------------------------------------------------------------------------------- input

  /** What is under this place, if it belongs to the interface: for the shape of the hand. */
  over(x: number, y: number): HudSpot | null {
    const { shown } = this;
    if (shown.sign > 0.5 && this.sign.hitPause(x, y)) return 'pause';
    if (this.above.hit(x, y) !== null) return 'above';
    if (shown.cord > 0.5 && this.cord.hit(x, y)) return 'cord';
    if (this.horn.hit(x, y)) return 'horn';
    return shown.shelf > 0.5 && this.shelf.hit(x, y) >= 0 ? 'part' : null;
  }
  move(x: number, y: number): HudSpot | null {
    const spot = this.over(x, y);
    this.sign.pauseHot = spot === 'pause';
    this.cord.hot = spot === 'cord';
    this.horn.hot = spot === 'horn';
    if (spot === 'part' || (spot === null && this.shown.shelf > 0.5)) this.shelf.point(x, y);
    else this.shelf.point(-1e5, -1e5);
    this.cord.drag(x, y);
    return spot;
  }
  /** Returns true if the press was for the interface. */
  down(x: number, y: number): boolean {
    const spot = this.move(x, y);
    if (spot === 'cord') this.cord.grab(x, y);
    else if (spot === 'part') this.shelf.press(this.shelf.hit(x, y));
    else if (spot === 'pause') this.calls.pause?.();
    else if (spot === 'horn') this.blow();
    else if (spot === 'above') this.above.tube.hot ? this.calls.shout?.() : this.calls.out?.(this.above.hit(x, y)!);
    // The board is a thing: nobody reaches through it.
    return spot !== null || (this.shown.shelf > 0.5 && inRect(this.shelf.rect, x, y));
  }
  up(): void {
    this.cord.release();
  }
  /** The horn at the edge, by mouse or key. */
  blow(): void {
    if (!this.horn.there) return;
    if (this.calls.horn?.() === false) this.horn.twitch();
  }
  /** The mouse has left the window. */
  leave(): void {
    this.move(-1e5, -1e5);
  }
  /** KeyboardEvent.code. Enter pulls the cord, 1 to 4 buy. Returns true if it was one of these. */
  key(code: string): boolean {
    if (code === 'Enter' || code === 'NumpadEnter') {
      if (this.shown.cord > 0.5) this.cord.pull();
      return true;
    }
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(code);
    if (!n) return false;
    if (this.shown.shelf <= 0.5) return true;
    this.shelf.press(Number(n[1]) - 1, true);
    return true;
  }

  // ------------------------------------------------------------------------------------------------------- what happened

  /** Somebody speaks. `x, y` = the mouth, in design units. At most three at once. */
  say(text: string, x: number, y: number, o?: SayOpts): void {
    this.fence();
    this.bubbles.say(text, x, y, o);
  }
  /** The part flies from its hook to `to` (the anchor, in design units; `scale` = that of the bus), then `clank` runs. */
  purchase(id: string, to: () => { x: number; y: number; scale?: number }, clank: () => void = () => {}): void {
    const tag = this.shelf.tagOf(id);
    this.purse.spend(tag.x, tag.y);
    this.shelf.fly(id, to, () => {
      this.shelf.shake(0.8);
      clank();
    });
  }
  /** The street shakes, 0..1: everything that hangs swings. */
  shake(k: number): void {
    this.shelf.shake(k * 1.6);
    this.cord.shake(k);
    this.sign.shake(k * 1.4);
  }
  /** The seller comes up behind what hangs on `hook`, or the first thing there is, and speaks. */
  sell(words: string, hook?: number): void {
    this.shelf.sell(() => {
      // Over an open card nobody speaks: the seller would talk across it.
      if (this.shelf.card) return;
      const { x, y } = this.shelf.mouth;
      this.say(words, x, y, { who: 'seller', hold: 2.4, head: 60 * this.scale });
    }, hook);
  }
  burst(): void {
    this.shake(1.8);
    this.purse.lose(this.dream.tear());
    this.bubbles.hush();
  }

  /** Where there is room to write on the road, from `x0` to `x1` and up from `foot`: left of the board, or over it where that is too narrow. */
  get road(): { x0: number; x1: number; foot: number } {
    const { shelf, shown, scale: s } = this;
    const v = this.app.visible;
    const x0 = v.x + BOOKLET + 8 * s;
    const foot = v.y + v.height;
    if (shown.shelf < 0.1) return { x0, x1: v.x + v.width - 30 * s, foot };
    const x1 = shelf.rect.x - 26 * s;
    return x1 - x0 > 260 * s ? { x0, x1, foot } : { x0, x1: v.x + v.width - 30 * s, foot: shelf.at.y - (WALL.h + 14) * shelf.at.scale };
  }

  /** What hangs there for good and must stay readable: the number, the cord, the board, the signpost, the dream. */
  fixed(): Rect[] {
    const { cord, shown, scale: s } = this;
    const out: Rect[] = [...this.above.rects, ...this.shelf.tells];
    if (shown.count > 0.1) out.push(this.count.rect);
    if (shown.dream > 0.1 && this.dream.rect.width > 0) out.push({ x: this.dream.rect.x - 12 * s, y: this.dream.rect.y, width: this.dream.rect.width + 24 * s, height: this.dream.rect.height + 14 * s });
    if (shown.shelf > 0.1) out.push(this.shelf.rect);
    if (shown.shelf > 0.1 && this.shelf.sale) out.push(this.shelf.sale);
    if (shown.cord > 0.1) out.push({ x: cord.grip.x - 60 * s, y: cord.grip.y - 200 * s, width: 120 * s, height: 270 * s });
    if (this.horn.there) out.push({ x: this.horn.at.x - 130 * s, y: this.horn.at.y - 90 * s, width: 260 * s, height: 210 * s });
    if (shown.sign > 0.1) out.push({ x: this.sign.at.x - 160 * s, y: this.sign.at.y - 200 * s, width: 320 * s, height: 370 * s });
    return out;
  }
  /** The corners at the foot of the window: the booklet of the album, and the purse with what is written beside it. */
  private corners(): Rect[] {
    const { purse, shown, scale: s } = this;
    const v = this.app.visible;
    const foot = v.y + v.height;
    const out: Rect[] = [{ x: v.x, y: foot - BOOKLET - 8, width: BOOKLET + 8, height: BOOKLET + 8 }];
    if (shown.purse > 0.1) out.push({ x: purse.at.x - 84 * s, y: foot - 190 * s, width: v.x + v.width - purse.at.x + 84 * s, height: 190 * s });
    return out;
  }
  /**
   * A place for something that teaches, so large and as near as possible to (x, y): not under or over anything that hangs here, nor at the door, nor under the
   * hand where it is now, nor on what somebody says. `faces`: rather not on these either. Returns its upper left corner. `patient`: it can wait until the hand
   * has gone and the others have said what they say, so it takes the best place whatever is there now; `busy` says whether something is.
   */
  free(w: number, h: number, near: { x: number; y: number }, faces: readonly Rect[] = [], patient = false): { x: number; y: number; covers: number; busy: boolean } {
    // The number, the cord and the cloud may come only while it stands there.
    const { cord, count, scale: s } = this;
    const { y: top } = this.app.visible;
    const soon = [
      { x: count.at.x - 190 * s, y: top, width: 380 * s, height: 270 * s },
      { x: cord.at.x - 70 * s, y: top, width: 140 * s, height: (cord.at.length + 130) * s },
      { x: this.dream.at.x - 185 * s, y: top, width: 385 * s, height: Math.max(210 * s, this.dream.rect.y + this.dream.rect.height - top) },
    ];
    const { door } = this.places;
    const words = [...this.keepOff, ...this.bubbles.boxes(), ...this.chalk.boxes()];
    // The upper half of the door is sky over their heads.
    const walls = [{ ...door, y: door.y + door.height * 0.5, height: door.height * 0.5 }, ...soon, ...this.fixed(), ...this.corners()];
    const at = placeFor(w, h, near, this.app.visible, patient ? walls : [...walls, ...words], faces);
    return { ...at, busy: words.some((r) => overlapOf({ x: at.x, y: at.y, width: w, height: h }, r) > 0) };
  }
  /** Where bubbles must not go. */
  private fence(): void {
    this.bubbles.visible = this.app.visible;
    const { clear } = this.bubbles;
    clear.length = 0;
    clear.push(this.places.door, ...this.keepOff, ...this.fixed(), ...this.corners(), ...this.chalk.boxes());
    if (this.shelf.card) clear.push(this.shelf.card);
  }

  // ------------------------------------------------------------------------------------------------------------- update

  /** Once a frame, after the bus: the model is read, nothing else is asked. */
  update(dt: number, m: HudModel): void {
    const { desk, shown } = this;
    desk.time += dt;
    this.prints.settle(dt);
    this.within = approach(this.within, m.above.length > 0 ? 1 : 0, 0.13, dt);
    if (Math.abs(this.within - Math.round(this.within)) < 0.002) this.within = Math.round(this.within);
    this.above.update(dt, m.above, m.callsUp);
    this.follow();
    this.sign.people.view.visible = shown.sign > 0.01;
    const { grip } = this.cord;
    this.dream.head.x = this.tall ? grip.x + 62 * this.scale : this.places.driver.x;
    this.dream.head.y = this.tall ? grip.y - 10 * this.scale : this.places.driver.y;
    this.count.update(dt, m);
    this.cord.update(dt, m);
    this.sign.update(dt, m, { x: this.places.door.x + 120, y: this.places.door.y + 200 });
    this.purse.update(dt, m);
    this.dream.update(dt, m);
    this.shelf.nextAt = m.nextAt;
    this.shelf.till.x = this.purse.mouth.x;
    this.shelf.till.y = this.purse.mouth.y;
    this.shelf.update(dt, m, this.purse.landed);
    this.horn.update(dt, m);
    if (this.shelf.card) this.bubbles.hush('seller');
    this.bubbles.update(dt);
    this.chalk.update(dt);
    this.bolted.update(dt);
    const { batches } = this;
    this.prints.draw(() => {
      const t = desk.time;
      for (const b of batches) b.begin();
      if (shown.shelf > 0.01) this.shelf.draw(desk);
      if (shown.purse > 0.01) this.purse.draw(desk);
      if (shown.sign > 0.01) this.sign.draw(desk);
      if (shown.dream > 0.01) this.dream.draw(desk);
      this.above.draw(desk);
      if (shown.cord > 0.01) this.cord.draw(desk);
      this.horn.draw(desk);
      if (shown.count > 0.01) this.count.draw(desk);
      this.bubbles.draw(desk);
      for (const b of batches) b.end(t);
      this.chalk.draw(t);
    });
  }

  /** For the test hook. */
  state(): Record<string, unknown> {
    const { desk } = this;
    const views = [this.chalk.view, this.sign.people.view, ...this.batches.map((b) => b.view)];
    const at = (p: { x: number; y: number }): { x: number; y: number } => ({ x: Math.round(p.x), y: Math.round(p.y) });
    return {
      draws: views.filter((v) => v.visible).length, uploads: this.prints.uploads, wipes: this.prints.wipes, scale: this.scale, atlas: `${this.art.source.width}x${this.art.source.height}`,
      cord: at(this.cord.grip), horn: this.horn.there ? at(this.horn.at) : null, purse: at(this.purse.mouth), pause: at(this.sign.pauseAt), tags: [0, 1, 2, 3].map((i) => at({ x: this.shelf.at.x + (hookX(i) + 20) * this.shelf.at.scale, y: this.shelf.at.y - 50 * this.shelf.at.scale })),
      above: this.above.plates.map((p) => (p.there.value > 0.05 && p.view ? { ...at(p.at), level: p.view.level, count: p.view.count, strain: Math.round(p.view.strain * 100) / 100 } : null)),
      hover: this.shelf.hover, focus: this.shelf.focus, loose: this.bolted.loose,
    };
  }
}
