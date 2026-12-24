import { Container } from 'pixi.js';
import type { CityGlance, Place } from '../core/index.ts';
import type { RuleId } from '../core/acts/cityrules.ts';
import { DISTRICTS } from '../core/data/act4.ts';
import { MAP, RULE_PROMPT } from '../core/data/text4.ts';
import type { GameApp } from '../engine/app.ts';
import { approach, Spring } from '../engine/spring.ts';
import type { GiantKind } from '../render/giants/index.ts';
import { InkBatch, printShop, rrect, type Painter } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from '../render/palette.ts';
import { FUSE, LAND, MAP_KEY, paintMap, type MapArt } from './map/art.ts';
import { drawCount } from './map/outside.ts';
import { choices, SHEET, spotAt, spotOf, SPOTS, towards } from './map/spots.ts';
import { clamp01, hash, lerp, outBack, ramp, smooth } from './kit.ts';
import { Prints, widthOf } from './prints.ts';

export { MAP_KEY, paintMap, type MapArt } from './map/art.ts';
export { OutsidePlate } from './map/outside.ts';

export interface MapCalls {
  /** That one next: send `go`. The flag is planted as soon as `city.next` or `city.district` says so. */
  go?(district: string): void;
  /** A click beside the map while the bus waits for a word: send `rush`. */
  rush?(): void;
  /** For the ear. `unfold`, `fold`; `light` = the pointer or an arrow is on another one; `pick`; `no` = that one is not open; `stamp` = a district is struck off. */
  sound?(what: 'unfold' | 'fold' | 'light' | 'pick' | 'no' | 'stamp'): void;
}

const RULES: Readonly<Record<string, RuleId>> = Object.fromEntries(DISTRICTS.map((d) => [d.id, d.rule]));
/** The map calls the wedding by the name that the giants have. */
const giantOf = (p: Place): GiantKind => (p.kind === 'wedding-hall' ? 'wedding' : p.kind) as GiantKind;
/** Seconds: to unfold; before a click counts, for whoever is still hammering at the door; how long a map stays that has nothing to ask; and after an answer. */
const UNFOLD = 0.5;
const DEAF = 0.4;
const LOOK = 2.8;
const AFTER = 0.7;
const MUTED = mix(LAND, INK, 0.62);
const people = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * The map of the city: who is still out there, and where to go next.
 *
 *   const map = new CityMap(app, { go: (district) => game.send({ type: 'go', district }), rush: () => game.send({ type: 'rush' }) });
 *   app.hud.addChild(map.view);                   // over the Hud, under the hand
 *   on('emptied', (e) => map.emptied(e.district));   // the light goes out before their eyes; the map folds itself if there is no choice
 *   clock.onFrame((dt) => map.update(dt, game.city));   // always. It opens by itself while `city.choosing` is not null
 *   map.toggle();                                 // MAP_KEY (C), or a click on the plate
 *
 * Input as for the menu: ask it before the game, and stop there if it returns true.
 *   move(x, y) → true = over something that can be clicked;  down(x, y);  up();  key(code);  leave();
 * Keys: 1 2 3 go there at once; arrows and Tab move the light; Enter or Space goes there; C and Esc fold it, if nobody waits for an answer.
 *
 * Its pictures are made by `update`, a step in each frame, or at once if it has to open before that; `ready` tells when, and the plate must wait
 * for it. Sheet and small things cost next to nothing, but the ten giants are ten steps of about 50 ms: build it behind something that hides them (the
 * leap into the city), or with `{ patient: false }` where half a second does not matter.
 */
export class CityMap {
  readonly view = new Container({ label: 'map', eventMode: 'none', visible: false });
  readonly art: MapArt;
  private readonly prints = new Prints();
  private readonly table: InkBatch;
  private readonly giants: InkBatch;
  private readonly words: InkBatch;
  private readonly front: InkBatch;
  private readonly off: () => void;

  private readonly jobs: (() => void)[];
  private readonly steps: number;
  private done = false;
  /** The longest frame that the painting has cost, ms. */
  private slice = 0;
  private city: CityGlance | null = null;
  private opened = false;
  /** `road`: the bus waits for an answer; `look`: a light has gone out, and that is all; `hand`: somebody wants to see it. */
  private why: 'road' | 'look' | 'hand' = 'hand';
  private since = 0;
  private time = 0;
  /** Seconds until it folds by itself. */
  private leaving = Infinity;
  /** 0 folded, 1 flat. */
  private unfold = 0;
  private focus: string | null = null;
  private keys = false;
  private picked: string | null = null;
  private fresh: string | null = null;
  private stamped = false;
  private last: string | null = null;
  private shown = NaN;
  private eaten = false;
  private readonly grow = new Map<string, number>();
  private readonly shake = new Spring(0, { freq: 5, damping: 0.2 });
  private shaken = '';
  private readonly flag = new Spring(0, { freq: 4.5, damping: 0.35 });
  private readonly pin = { x: 0, y: 0, set: false };
  private readonly at = { x: 960, y: 540, scale: 1 };

  constructor(
    private readonly app: GameApp,
    private readonly calls: MapCalls = {},
    opts: { patient?: boolean } = {},
  ) {
    const { made, jobs } = printShop.apart(() => paintMap());
    this.art = made;
    this.jobs = jobs;
    this.steps = jobs.length;
    if (opts.patient === false) this.paint(Infinity);
    const batch = (from: ConstructorParameters<typeof InkBatch>[0], name: string, boil: number): InkBatch => {
      const b = new InkBatch(from, name);
      b.boil = boil;
      this.view.addChild(b.view);
      return b;
    };
    this.table = batch(this.art.source, 'map', 0);
    this.giants = batch(this.art.giants, 'map giants', 0.35);
    this.words = batch(this.prints.source, 'map words', 0);
    this.front = batch(this.art.source, 'map front', 0.35);
    this.off = app.events.on('resize', () => this.layout());
    this.layout();
  }
  destroy(): void {
    this.off();
    for (const b of [this.table, this.giants, this.words, this.front]) b.destroy();
    this.prints.destroy();
    this.art.destroy();
    this.view.destroy({ children: true });
  }
  /** Paints for about so many milliseconds. `update` does it by itself; behind a curtain somebody else may give it more. Returns how much is done, 0..1. */
  paint(ms: number): number {
    if (this.done) return 1;
    const t = performance.now();
    while (this.jobs.length > 0 && performance.now() < t + ms) this.jobs.shift()!();
    if (ms < 1000) this.slice = Math.max(this.slice, performance.now() - t);
    if (this.jobs.length > 0) return 1 - this.jobs.length / this.steps;
    this.done = true;
    this.art.source.update();
    this.art.giants.update();
    return 1;
  }
  layout(): void {
    const v = this.app.visible;
    this.at.scale = Math.min(1.16, (v.width - 70) / SHEET.w, (v.height - 70) / SHEET.h);
    this.at.x = v.x + v.width / 2;
    this.at.y = v.y + v.height / 2;
    this.prints.sharpen(this.app.scale * this.app.renderer.resolution * this.at.scale);
  }

  // -------------------------------------------------------------------------------------------------------- open and close

  /** All of it is painted: plate and map may be drawn. */
  get ready(): boolean {
    return this.done;
  }
  /** It takes the input now. */
  get isOpen(): boolean {
    return this.opened;
  }
  /** Also while it is still folding. */
  get isVisible(): boolean {
    return this.view.visible;
  }
  /** The bus has got away with the last of them. */
  emptied(district: string): void {
    this.fresh = district;
    this.stamped = false;
    if (!this.opened) this.open('look');
  }
  toggle(): void {
    if (this.opened) this.fold();
    else if (this.city && this.city.stage === 'work') this.open('hand');
  }
  private open(why: CityMap['why']): void {
    // It should have been painted long ago. If not, now.
    this.paint(Infinity);
    this.why = why;
    this.opened = true;
    this.since = 0;
    this.leaving = why === 'look' ? LOOK : Infinity;
    this.picked = null;
    this.keys = false;
    this.flag.snap(0);
    this.focus = null;
    this.view.visible = true;
    this.grow.clear();
    this.calls.sound?.('unfold');
  }
  /** Does nothing while the bus waits for an answer. */
  fold(): void {
    if (this.opened && !this.asks) this.close();
  }
  private close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.leaving = Infinity;
    this.fresh = null;
    this.calls.sound?.('fold');
  }
  private get asks(): boolean {
    return this.city?.choosing != null;
  }

  // --------------------------------------------------------------------------------------------------------------- input

  private local(x: number, y: number): [number, number] {
    return [(x - this.at.x) / this.at.scale, (y - this.at.y) / this.at.scale];
  }
  private get open_(): Place[] {
    return choices(this.city?.map ?? []);
  }
  move(x: number, y: number): boolean {
    if (!this.opened) return false;
    const id = spotAt(...this.local(x, y));
    const good = id !== null && this.open_.some((p) => p.id === id);
    if (good) {
      this.keys = false;
      this.light(id);
    } else if (!this.keys) this.focus = null;
    return good;
  }
  private light(id: string): void {
    if (this.focus === id) return;
    this.focus = id;
    this.calls.sound?.('light');
  }
  /** True: the press was for the map. While it is open they all are. */
  down(x: number, y: number): boolean {
    if (!this.opened) return false;
    this.eaten = true;
    if (this.since < DEAF || this.picked) return true;
    const [lx, ly] = this.local(x, y);
    const id = spotAt(lx, ly);
    if (id) this.pick(id);
    else if (Math.abs(lx) > SHEET.w / 2 || Math.abs(ly) > SHEET.h / 2) {
      if (this.asks) this.calls.rush?.();
      else this.close();
    }
    return true;
  }
  up(): boolean {
    const mine = this.eaten;
    this.eaten = false;
    return mine;
  }
  leave(): void {
    if (!this.keys) this.focus = null;
  }
  /** KeyboardEvent.code. True: it was for the map. Esc goes on to the game while the bus waits: there it means the pause. */
  key(code: string): boolean {
    if (!this.opened) return false;
    const list = this.open_;
    const digit = /^(?:Digit|Numpad)([1-3])$/.exec(code);
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[code];
    if (digit) {
      const p = list[Number(digit[1]) - 1];
      if (p && !this.picked) this.pick(p.id);
    } else if (arrow || code === 'Tab') {
      if (list.length === 0) return true;
      this.keys = true;
      if (!this.focus) this.light(list[0]!.id);
      else if (arrow) this.light(towards(this.focus, arrow[0]!, arrow[1]!, list));
      else this.light(list[(list.findIndex((p) => p.id === this.focus) + 1) % list.length]!.id);
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      if (this.since < DEAF || this.picked) return true;
      this.keys = true;
      // The first press shows what the second would do.
      if (this.focus) this.pick(this.focus);
      else if (list[0]) this.light(list[0].id);
    } else if (code === MAP_KEY || code === 'Escape') {
      if (this.asks) return code === MAP_KEY;
      this.close();
    } else return false;
    return true;
  }
  private pick(id: string): void {
    if (this.open_.some((p) => p.id === id)) {
      this.picked = id;
      this.focus = id;
      this.flag.snap(0);
      this.flag.target = 1;
      this.calls.sound?.('pick');
      this.calls.go?.(id);
    } else {
      this.shaken = id;
      this.shake.kick(9);
      this.calls.sound?.('no');
    }
  }

  // -------------------------------------------------------------------------------------------------------------- update

  update(dt: number, city: CityGlance | null): void {
    this.city = city;
    this.time += dt;
    this.paint(3);
    if (city?.district) this.last = city.district;
    if (!city) {
      this.opened = this.view.visible = false;
      return;
    }
    if (Number.isNaN(this.shown)) this.shown = city.outside;
    if (this.asks && !(this.opened && this.why === 'road') && city.stage === 'work') {
      // A map that has just been opened to show the light stays as it is, and now it asks.
      if (this.opened) [this.why, this.leaving] = ['road', Infinity];
      else this.open('road');
    }
    if (this.opened) {
      this.since += dt;
      // Answered, by the player or by the clock: a moment to see where it goes.
      if (this.leaving === Infinity && (this.why === 'road' ? !this.asks : this.picked !== null && city.next === this.picked)) this.leaving = AFTER;
      this.leaving -= dt;
      if (this.leaving <= 0) this.close();
    }
    if (!this.view.visible) return;
    this.unfold = Math.max(0, Math.min(1, this.unfold + (this.opened ? dt / UNFOLD : -dt / 0.28)));
    if (!this.opened && this.unfold <= 0) {
      this.view.visible = false;
      this.shown = city.outside;
      return;
    }
    if (this.opened && this.since > 0.6) this.shown = Math.abs(this.shown - city.outside) < 1 ? city.outside : approach(this.shown, city.outside, 0.16, dt);
    if (this.fresh && !this.stamped && this.since > 0.85) {
      this.stamped = true;
      this.calls.sound?.('stamp');
    }
    this.shake.step(dt);
    this.flag.step(dt);
    for (const p of city.map) {
      const want = this.picked === p.id ? 1.3 : p.state === 'open' ? (this.focus === p.id ? 1.3 : this.picked ? 0.96 : 1.1) : p.state === 'here' ? 0.98 : 0.74;
      this.grow.set(p.id, approach(this.grow.get(p.id) ?? want, want, 0.06, dt));
    }
    // The pin travels to wherever the bus goes.
    const to = spotOf(city.district ?? this.last ?? 'pier');
    // Beside a giant that is still there, with a foot on a place that is empty.
    const here = city.map.some((p) => p.state === 'here' && p.id !== this.fresh);
    const x = to.x + (here ? (to.x < 300 ? 152 : -152) : -84);
    if (!this.pin.set) Object.assign(this.pin, { x, y: to.y, set: true });
    this.pin.x = approach(this.pin.x, x, 0.12, dt);
    this.pin.y = approach(this.pin.y, to.y, 0.12, dt);
    this.prints.draw(() => this.draw(city));
  }

  /** 0 … 1: how far a district has come up out of the paper. */
  private popped(id: string): number {
    const s = spotOf(id);
    const wait = 0.26 + 0.2 * ((s.x + SHEET.w / 2) / SHEET.w);
    return this.opened ? outBack(clamp01((this.since - wait) / 0.24), 2) : smooth((this.unfold - 0.35) / 0.5);
  }

  private draw(city: CityGlance): void {
    const { table, giants, words, front, art, time } = this;
    const v = this.app.visible;
    const { x: ox, y: oy, scale: k } = this.at;
    for (const b of [table, giants, words, front]) b.begin();
    const flat = smooth(this.unfold);
    const c = lerp(0.08, 1, flat);
    const slant = Math.sqrt(Math.max(0, 1 - c * c));
    const X = (x: number): number => ox + x * k * c;
    /** In the folds the paper goes down and up. */
    const bend = (x: number): number => {
      const f = ((x + SHEET.w / 2) / SHEET.w) * SHEET.panels;
      const i = Math.floor(f);
      return (i % 2 ? 1 - (f - i) : f - i) * 46 * slant;
    };
    const lift = (1 - flat) * 300;
    const Y = (x: number, y: number): number => oy + (y + bend(x) + lift) * k;

    // The street goes on behind it, in the shade.
    const dim = 0.34 * flat;
    table.area([v.x, v.y, v.x + v.width, v.y, v.x + v.width, v.y + v.height, v.x, v.y + v.height], INK, undefined, dim);
    const [hw, hh] = [SHEET.w / 2, SHEET.h / 2];
    table.area([X(-hw) + 16, Y(-hw, -hh) + 20, X(hw) + 16, Y(hw, -hh) + 20, X(hw) + 16, Y(hw, hh) + 20, X(-hw) + 16, Y(-hw, hh) + 20], INK, undefined, 0.45);
    table.bent(art.pic.sheet!, SHEET.panels * 2, 1, (x, y, out) => {
      out.x = X(x);
      out.y = Y(x, y);
    });
    if (slant > 0.02) for (let i = 1; i < SHEET.panels; i += 2) {
      const [a, b] = [-hw + (SHEET.w * i) / SHEET.panels, -hw + (SHEET.w * (i + 1)) / SHEET.panels];
      table.area([X(a), Y(a, -hh), X(b), Y(b, -hh), X(b), Y(b, hh), X(a), Y(a, hh)], INK, undefined, 0.3 * slant);
    }
    if (flat > 0.96) drawCount(front, art, this.shown, X(-74), Y(-74, -hh + 143), 104 * k, (i) => (Math.abs(this.shown - city.outside) > 30 ? 5 * k * Math.abs(Math.sin(time * 16 + i)) : 0));

    const list = this.open_;
    for (const p of [...city.map].sort((a, b) => spotOf(a.id).y - spotOf(b.id).y)) {
      const s = SPOTS[p.id];
      if (!s) continue;
      const up = this.popped(p.id);
      if (up <= 0.01) continue;
      const jolt = this.shaken === p.id ? this.shake.value * 14 : 0;
      this.district(p, X(s.x) + jolt * k, Y(s.x, s.y), k * up, list.indexOf(p) + 1, up);
    }

    // The pin stands over the place where they are, or where nobody is any more.
    if (this.unfold > 0.8) {
      const up = this.opened ? outBack(clamp01((this.since - 0.6) / 0.3)) : this.unfold;
      const [px, py] = [X(this.pin.x), Y(this.pin.x, this.pin.y)];
      const hop = 7 * Math.abs(Math.sin(time * 2.4));
      front.pic(art.pic.pin!, { x: px, y: py - hop * k - (1 - up) * 200 * k, sx: 0.8 * k * Math.max(0.01, up), rot: 0.04 * Math.sin(time * 2.4) });
    }

    // Until it goes by itself.
    if (this.asks && this.unfold >= 1) {
      const t = clamp01(1 - (city.choosing ?? 0) / 11);
      front.pic(art.pic.fuse!, { x: X(0), y: Y(0, FUSE.y), sx: k });
      front.pic(art.pic.toy!, { x: X(lerp(FUSE.x0, FUSE.x1, t)), y: Y(0, FUSE.y - 2) + Math.sin(time * 26) * k, sx: 0.95 * k, rot: 0.03 * Math.sin(time * 13) });
    }
    for (const b of [table, giants, words, front]) b.end(time);
  }

  private district(p: Place, x: number, y: number, k: number, key: number, up: number): void {
    const { table, giants, words, front, art, time } = this;
    const grow = this.grow.get(p.id) ?? 1;
    // The chosen one is glad until the map is folded, also when the bus is there already in the books.
    const lit = p.state === 'open' || (this.picked === p.id && p.state !== 'empty');
    const focus = lit && (this.focus === p.id || this.picked === p.id);
    const phase = hash(p.people) * 6;
    const goes = this.fresh === p.id ? ramp(this.since, 0.7, 0.95) : 1;
    const empty = p.state === 'empty';
    if (lit) table.pic(art.pic.shine!, { x, y: y - 46 * k, sx: k * (focus ? 1.12 : 0.84) * (1 + 0.03 * Math.sin(time * 3 + phase)), rot: time * (focus ? 0.5 : 0.16) }, focus ? 1 : 0.62);
    if (empty) table.pic(art.pic.gone!, { x, y, sx: k * 0.94 });
    if (!empty || goes < 1) {
      // It breathes; and it hops when one looks at it.
      const beat = Math.sin(time * (focus ? 9 : 2.6) + phase);
      const s = k * grow * (p.kind === 'tower' ? 1.12 : 1) * (empty ? 1 - goes : 1);
      const hop = focus ? 9 * Math.abs(Math.sin(time * 4.5 + phase)) * k : 0;
      giants.wash = p.state === 'locked' ? { color: LAND, k: 0.74, keep: 0.42 } : null;
      const amp = lit ? 0.035 : p.state === 'here' ? 0.02 : 0;
      giants.pic(art.giant[giantOf(p)], { x, y: y - hop, sx: s * (1 + amp * beat), sy: s * (1 - amp * beat), rot: focus ? 0.03 * Math.sin(time * 4.5 + phase) : 0 });
      giants.wash = null;
    }
    const plate = this.plate(p);
    words.pic(plate, { x, y: y + 12 * k, sx: k * (focus ? 1.08 : 1) });
    if (lit && key >= 1 && key <= 3) front.pic(art.pic[`key${key}`]!, { x: x - (this.ribbon(p) / 2 + 12) * k * (focus ? 1.08 : 1), y: y + 20 * k, sx: k * (focus ? 1.15 : 1) });
    if (empty && (goes >= 1 || this.fresh !== p.id)) {
      const hit = this.fresh === p.id ? clamp01((this.since - 0.95) / 0.12) : 1;
      if (hit > 0) front.pic(art.pic.empty!, { x: x + 34 * k, y: y - 34 * k, rot: -0.16 + 0.1 * (hash(p.people + 3) - 0.5), sx: k * (0.82 + 1.3 * (1 - hit)) }, hit * up > 1 ? 1 : hit * clamp01(up));
    }
    const next = this.picked ?? (this.city?.choosing == null ? this.city?.next : null);
    if (next === p.id && p.state !== 'empty') {
      const f = this.picked === p.id ? this.flag.value : 1;
      front.pic(art.pic.flag!, { x: x + 62 * k, y: y - 34 * k - (1 - f) * 160 * k, sx: k * 0.95 * Math.max(0.05, Math.min(1, f + 0.3)), rot: 0.05 * Math.sin(time * 3) });
    }
  }

  private readonly wide = new Map<string, number>();
  /** Width of the red ribbon with the name. */
  private ribbon(p: Place): number {
    let w = this.wide.get(p.id);
    if (w === undefined) this.wide.set(p.id, (w = Math.max(168, Math.min(272, widthOf(p.name, 29, 'Tabela Display') + 40))));
    return w;
  }
  /** The name of a district, and as much more as its state needs. Painted once. */
  private plate(p: Place) {
    const left = p.state === 'here' ? Math.max(0, p.people - p.aboard) : p.people;
    const lines = p.state === 'open' ? RULE_PROMPT[RULES[p.id]!] : '';
    return this.prints.get(`${p.id} ${p.state} ${left}`, [-190, -12, 190, 92], (o: Painter) => {
      const quiet = p.state === 'locked' || p.state === 'empty';
      const size = quiet ? 23 : 29;
      const w = this.ribbon(p);
      if (quiet) {
        o.text(p.name, 0, 21, size, MUTED);
        if (p.state === 'locked') o.text(people(left), 0, 45, 21, MUTED, { font: 'Tabela Text' });
        return;
      }
      if (p.state === 'open') {
        // Under the name how many, and the one thing that one has to know.
        const long = Math.max(widthOf(lines, 24) + 30, 220);
        o.solid(rrect(-long / 2, 20, long, 64, 8), PAPER, 4.5, { shade: 0, slip: 0.4 });
        o.text(lines, 0, 53, 24, mix(TOMATO, INK, 0.42), { font: 'Tabela Text' }).text(people(left), 0, 76, 20, INK);
      } else o.solid(rrect(-62, 20, 124, 37, 8), PAPER, 4.5, { shade: 0, slip: 0.4 }).text(people(left), 0, 50, 21, INK);
      o.solid(rrect(-w / 2, -8, w, 37, 9), p.state === 'open' ? TOMATO : SUNFLOWER, 5, { shade: 0.3, slip: 0.6 });
      o.text(p.name, 0, 20, size, p.state === 'open' ? PAPER : INK, p.state === 'open' ? { shadow: 2.4 } : {});
    }, 1.08);
  }
  /** For tests. */
  state(): Record<string, unknown> {
    return { ready: this.done, slice: this.slice, open: this.opened, why: this.why, focus: this.focus, picked: this.picked, unfold: this.unfold, shown: Math.round(this.shown), at: { ...this.at }, choices: this.open_.map((p) => ({ id: p.id, x: this.at.x + spotOf(p.id).x * this.at.scale, y: this.at.y + (spotOf(p.id).y - 50) * this.at.scale })), says: MAP.title };
  }
}
