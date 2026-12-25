import { Container } from 'pixi.js';
import type { GameApp } from '../../engine/app.ts';
import { approach, Spring } from '../../engine/spring.ts';
import { ell, InkBatch, curve, type Pic, type Place } from '../../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from '../../render/palette.ts';
import { CAST, PeopleView, restRing, type Look, type PersonDraw } from '../../render/people.ts';
import { clamp01, hash, inRect, type Rect } from '../kit.ts';
import { Prints, wrap, widthOf } from '../prints.ts';
import { paintMenu, SHEET, slab, turnOf, V, type MenuArt } from './art.ts';
import { HOW } from '../../core/data/text.ts';
import type { UiArt } from '../art.ts';
import { How, LATER, PLACES } from './how.ts';
import { Field, isFullscreen, setFullscreen, type Page } from './sheet.ts';
import type { BusBefore, MenuCalls, MenuModel, MenuSettings, MenuSound, MenuSpot } from './types.ts';
import { HELP, W } from './words.ts';

type Knob = 'music' | 'effects' | 'shake';
type Lever = 'flash' | 'print' | 'wide' | 'full' | 'picture';
type OnVisor = Knob | Lever | 'export' | 'import' | 'over' | 'before' | 'night' | 'how' | 'resume';
type Item = OnVisor | 'field' | 'go' | 'no';

const KNOBS: readonly Knob[] = ['music', 'effects', 'shake'];
const LEVERS: readonly Lever[] = ['flash', 'print', 'wide', 'full', 'picture'];
const KEY = { flash: 'flash', print: 'print', wide: 'wideTiming', full: 'fullscreen', picture: 'quality' } as const;
/** The last lever has three places: down, in the middle, up. A press leads on to the next one. */
const PLACE = { low: -1, auto: 0, high: 1 } as const;
const NEXT = { auto: 'high', high: 'low', low: 'auto' } as const;
const NAME = { ...W, export: W.exportCard, import: W.importCard, resume: 'Resume' } as const;
/** The order of Tab. */
const ORDER: readonly OnVisor[] = [...KNOBS, ...LEVERS, 'export', 'import', 'over', 'before', 'resume', 'night', 'how'];
/** Where the arrows lead: left, right, up, down. Left and right turn a knob. */
const WAY: Record<OnVisor, readonly [OnVisor | '', OnVisor | '', OnVisor, OnVisor]> = {
  music: ['', '', 'how', 'effects'], effects: ['', '', 'music', 'shake'], shake: ['', '', 'effects', 'flash'],
  flash: ['shake', 'print', 'music', 'resume'], print: ['flash', 'wide', 'music', 'resume'], wide: ['print', 'full', 'effects', 'resume'], full: ['wide', 'picture', 'effects', 'resume'], picture: ['full', 'over', 'effects', 'resume'],
  export: ['how', 'export', 'resume', 'import'], import: ['effects', 'import', 'export', 'over'], over: ['picture', 'over', 'import', 'resume'],
  before: ['shake', 'resume', 'shake', 'music'], resume: ['before', 'night', 'print', 'music'], night: ['resume', 'over', 'over', 'effects'], how: ['music', 'export', 'resume', 'music'],
};
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const STEP = 0.05;
/** Seconds that the licence must be held. */
const HOLD = 2;
const FIELD: Rect = { x: -SHEET.w / 2 + 40, y: -160, width: SHEET.w - 80, height: 244 };
const SHEET_Y = 424;
const BUTTON_Y = 218;
/** How the photo was stuck on. */
const TILT = -0.045;

/**
 * The pause menu: the driver folds down the sun visor, with a radio, switches and papers on it.
 *
 *   const menu = new Menu(app, { resume: () => …, change: (key, value) => …, … });   // after the fonts are loaded
 *   app.hud.addChild(menu.view);                                  // over the Hud, under the hand
 *   clock.onFrame((dt) => menu.update(dt));                       // always; stop only the simulation while `menu.isOpen`
 *   menu.open({ settings, trips, seconds, best });
 *
 * Input: ask the menu before everybody else, and stop there if it returns true. While it is open it takes everything, and it also
 * takes the release of what was pressed on it, when it has just closed.
 *
 *   input.on('move', (p) => menu.move(p.x, p.y) …);          input.on('down', (p) => menu.down(p.x, p.y) || …);
 *   input.on('up', (p) => menu.up(p.cancelled) || …);        input.on('wheel', (w) => menu.wheel(w.x, w.y, w.delta) || …);
 *   input.on('keydown', (k) => menu.key(k.code) || …);       input.on('keyup', (k) => menu.keyup(k.code) || …);
 *   input.on('leave', () => menu.leave());
 *
 * Call `input.releaseAll()` just before `open`, so that nothing stays pressed in the game. Esc and P close the menu, but opening it is up
 * to the game. The text field for saves is an HTML element beside the canvas.
 */
export class Menu {
  readonly view = new Container({ label: 'menu', eventMode: 'none', visible: false });
  /** Size against 1080p, and the middle of the upper edge of the visor, in design units. */
  readonly at = { x: 960, y: 44, scale: 1 };
  private readonly art: MenuArt;
  private readonly prints = new Prints();
  private readonly visor = new Container({ label: 'visor' });
  private readonly under: InkBatch;
  private readonly roof: InkBatch;
  private readonly back: InkBatch;
  private readonly backPrint: InkBatch;
  private readonly front: InkBatch;
  private readonly frontPrint: InkBatch;
  private readonly photo = new PeopleView({ max: 3 });
  private readonly people: PersonDraw[];
  private readonly field: Field;
  /** Made when somebody asks. */
  private how: How | null = null;
  /** Pictures on its second page; and whether that one is up. */
  private later = 0;
  private second = false;
  private readonly off: (() => void)[] = [];

  private opened = false;
  private time = 0;
  private settings: MenuSettings = { music: 0.7, effects: 0.8, shake: 1, flash: true, print: true, wideTiming: false, fullscreen: false, quality: 'auto' };
  private numbers: readonly (readonly [string, string])[] = [];
  private before: BusBefore | null = null;
  private night: MenuModel['night'] = null;
  private focus: Item = 'resume';
  /** The keyboard was used last: show where it is. */
  private keys = false;
  private hover = false;

  // What is pressed: by the mouse, and by which key.
  private held: Item | null = null;
  private eaten = false;
  private readonly eatenKeys = new Set<string>();
  private heldKey = '';
  private turning: { knob: Knob; value: number; angle: number; x: number; y: number; linear: boolean } | null = null;
  private repeat: { dir: number; wait: number } | null = null;

  private page: Page | null = null;
  /** The last one, still to be seen while it slides away. */
  private shown: Page = 'export';
  private message = '';
  private bad = false;
  private pasted = '';
  /** What the paper shows is not this game, but one that cannot be read. */
  private wreck = false;
  private wantField = false;

  private tear = 0;
  private torn = -1;
  private tearStep = 0;
  /** A remark in the dial, and how long it stays. */
  private remark = '';
  private remarkFor = 0;

  private readonly fold = new Spring(0, { freq: 1.9, damping: 0.68 });
  private readonly dim = { value: 0 };
  private readonly slide = new Spring(0, { freq: 3.2, damping: 0.72 });
  private readonly swing = new Spring(0, { freq: 1.3, damping: 0.16 });
  private readonly nod = new Spring(0, { freq: 2.6, damping: 0.1 });
  private readonly shiver = new Spring(0, { freq: 9, damping: 0.18 });
  private readonly turn: Record<Knob, Spring>;
  private readonly lever: Record<Lever, Spring>;
  private readonly lift = new Map<Item, number>();
  private readonly needle = new Spring(0, { freq: 2.4, damping: 0.42 });

  constructor(
    private readonly app: GameApp,
    private readonly calls: MenuCalls = {},
    /** The pictures of the interface, for the page that explains it. Without them it paints its own. */
    private readonly ui?: UiArt,
  ) {
    this.art = paintMenu();
    const { source } = this.art;
    const batch = (from: typeof source, name: string, boil: number): InkBatch => {
      const b = new InkBatch(from, name);
      b.boil = boil;
      return b;
    };
    this.under = batch(source, 'menu under', 0);
    this.roof = batch(source, 'menu roof', 0.35);
    this.back = batch(source, 'menu', 0.35);
    this.backPrint = batch(this.prints.source, 'menu prints', 0);
    this.front = batch(source, 'menu front', 0.35);
    this.frontPrint = batch(this.prints.source, 'menu front prints', 0);
    this.visor.addChild(this.back.view, this.backPrint.view, this.photo.view, this.front.view, this.frontPrint.view);
    this.view.addChild(this.under.view, this.visor, this.roof.view);
    const knob = (): Spring => new Spring(0, { freq: 6, damping: 0.5 });
    const lever = (): Spring => new Spring(-1, { freq: 6.5, damping: 0.36 });
    this.turn = { music: knob(), effects: knob(), shake: knob() };
    this.lever = { flash: lever(), print: lever(), wide: lever(), full: lever(), picture: lever() };
    this.people = family();
    this.photo.view.position.set(V.photo.x, V.photo.y);
    this.photo.view.rotation = TILT;

    this.field = new Field(app);
    this.field.onKey = (key) => {
      if (key === 'Escape') this.shut();
      else if (key === 'Enter') this.press('go');
      else {
        this.keys = true;
        this.go(key === 'Tab' ? 'go' : 'no');
      }
    };
    this.field.onInput = () => {
      this.message = '';
    };
    const full = (): void => {
      if (this.settings.fullscreen === isFullscreen()) return;
      this.settings.fullscreen = isFullscreen();
      this.calls.change?.('fullscreen', this.settings.fullscreen);
    };
    document.addEventListener('fullscreenchange', full);
    this.off.push(() => document.removeEventListener('fullscreenchange', full), app.events.on('resize', () => this.layout()));
    this.layout();
  }

  destroy(): void {
    for (const f of this.off) f();
    this.field.destroy();
    for (const b of [this.under, this.roof, this.back, this.backPrint, this.front, this.frontPrint]) b.destroy();
    this.photo.destroy();
    this.how?.destroy();
    this.prints.destroy();
    this.art.texture.destroy(true);
    this.view.destroy({ children: true });
  }

  // -------------------------------------------------------------------------------------------------------- open and close

  get isOpen(): boolean {
    return this.opened;
  }

  open(m: MenuModel): void {
    if (this.opened) return;
    this.opened = true;
    this.settings = { ...m.settings, fullscreen: isFullscreen() };
    if (m.settings.fullscreen !== this.settings.fullscreen) this.calls.change?.('fullscreen', this.settings.fullscreen);
    const whole = (n: number): string => Math.floor(n).toLocaleString('en-US');
    const min = Math.floor(m.seconds / 60);
    this.before = m.before ?? null;
    this.night = m.night ?? null;
    this.later = Math.min(LATER.length - 1, m.later ?? 0);
    this.numbers = [[W.trips, whole(m.trips)], [W.time, long(min)], ...(m.best === undefined ? [] : [[W.best, whole(m.best)] as const])];
    for (const k of KNOBS) this.turn[k].snap(turnOf(this.settings[k]));
    for (const l of LEVERS) this.lever[l].snap(this.stands(l));
    this.focus = 'resume';
    this.keys = this.hover = false;
    this.held = null;
    this.page = null;
    this.slide.snap(0);
    this.tear = 0;
    this.torn = -1;
    this.remarkFor = 0;
    this.fold.target = 1;
    this.swing.kick(3.2);
    this.nod.kick(4);
    this.view.visible = true;
    this.sound('open');
  }

  /** Folds up. Input is free again at once; the picture takes a moment longer. Does not call `resume`. */
  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.page = null;
    this.held = this.turning = this.repeat = null;
    this.wantField = false;
    this.field.hide();
    this.fold.target = 0;
    this.sound('close');
  }

  private resume(): void {
    this.close();
    this.calls.resume?.();
  }

  layout(): void {
    const v = this.app.visible;
    // The same growth in small windows as the Hud, as far as it fits.
    const wish = Math.max(1, Math.min(1.36, 2 / 3 / this.app.scale));
    const s = (this.at.scale = Math.min(wish, v.width / 1556, (v.height - 48) / 1004));
    this.at.x = v.x + v.width / 2;
    this.at.y = v.y + 46 * s + Math.min(80 * s, Math.max(0, v.height - 1050 * s) * 0.4);
    this.prints.sharpen(this.app.scale * this.app.renderer.resolution * s);
  }

  // --------------------------------------------------------------------------------------------------------------- input

  /** What is under this place: for the shape of the hand. */
  over(x: number, y: number): MenuSpot | null {
    const it = this.opened ? this.find(x, y) : null;
    if (!it) return null;
    return it === 'field' ? 'text' : it === 'music' || it === 'effects' || it === 'shake' ? 'knob' : (LEVERS as readonly string[]).includes(it) ? 'switch' : 'button';
  }
  move(x: number, y: number): MenuSpot | null {
    if (!this.opened) return null;
    const t = this.turning;
    if (t) {
      const [lx, ly] = this.local(x, y);
      if (t.linear) t.value += (lx - t.x - (ly - t.y)) / 260;
      else {
        const c = V[t.knob];
        const a = Math.atan2(ly - c.y, lx - c.x);
        let d = a - t.angle;
        d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
        t.angle = a;
        t.value += d / 4.7;
      }
      [t.x, t.y] = [lx, ly];
      // A little further than the stop, so that it answers soon after turning back.
      t.value = Math.max(-0.04, Math.min(1.04, t.value));
      this.set(t.knob, t.value);
      return 'knob';
    }
    const it = this.find(x, y);
    this.hover = it !== null;
    if (it) {
      this.keys = false;
      this.go(it, true);
    }
    // Whoever slides off a button has thought better of it.
    if (this.held && this.held !== it && !this.heldKey) this.held = null;
    return this.over(x, y);
  }
  /** Returns true if the press was for the menu: always, while it is open. */
  down(x: number, y: number): boolean {
    if (!this.opened) return false;
    this.eaten = true;
    this.move(x, y);
    const it = this.find(x, y);
    this.held = it;
    if (it === 'music' || it === 'effects' || it === 'shake') {
      const [lx, ly] = this.local(x, y);
      const [dx, dy] = [lx - V[it].x, ly - V[it].y];
      this.turning = { knob: it, value: this.settings[it], angle: Math.atan2(dy, dx), x: lx, y: ly, linear: Math.hypot(dx, dy) < (it === 'shake' ? V.small : V.knob) * 0.4 };
    } else if (it) this.sound('press');
    return true;
  }
  up(cancelled = false): boolean {
    const mine = this.eaten;
    this.eaten = false;
    this.turning = null;
    const it = this.held;
    this.held = null;
    if (this.opened && it && !cancelled && it !== 'over') this.press(it);
    return mine || this.opened;
  }
  wheel(x: number, y: number, delta: number): boolean {
    if (!this.opened) return false;
    this.move(x, y);
    const f = this.find(x, y);
    if (f === 'music' || f === 'effects' || f === 'shake') this.set(f, this.settings[f] - Math.sign(delta) * STEP * Math.max(1, Math.round(Math.abs(delta))));
    return true;
  }
  leave(): void {
    this.hover = false;
  }
  /** KeyboardEvent.code. Returns true if the key was for the menu: always, while it is open. */
  key(code: string): boolean {
    if (!this.opened) return false;
    this.eatenKeys.add(code);
    const f = this.focus;
    const arrow = ARROWS.indexOf(code);
    // P opens it, so P folds it up again; on the papers there may be something to type.
    if (code === 'Escape' || (code === 'KeyP' && !this.page)) {
      if (this.page) this.shut();
      else this.resume();
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      this.keys = true;
      if (this.heldKey || this.torn >= 0) return true;
      this.heldKey = code;
      this.held = f;
      if (!this.isKnob(f)) this.sound('press');
      if (f !== 'over') this.press(f);
    } else if (code === 'Tab') {
      this.keys = true;
      const list = this.list();
      const back = this.app.input.isDown('ShiftLeft') || this.app.input.isDown('ShiftRight');
      this.go(list[(list.indexOf(f) + (back ? -1 : 1) + list.length) % list.length]!);
    } else if (arrow >= 0) {
      const was = this.keys;
      this.keys = true;
      if (this.page) {
        const list = this.list();
        this.go(list[Math.max(0, Math.min(list.length - 1, list.indexOf(f) + (arrow % 2 ? 1 : -1)))]!);
      } else if (this.isKnob(f) && arrow < 2) {
        const dir = arrow ? 1 : -1;
        this.repeat = { dir, wait: 0.36 };
        this.set(f, this.settings[f] + dir * STEP);
      } else if (!was && !this.hover && f === 'resume') this.go('resume');
      else {
        const to = WAY[f as OnVisor][arrow] as OnVisor;
        this.go(to === 'before' && !this.before ? 'shake' : to === 'night' && !this.night ? 'over' : to);
      }
    }
    return true;
  }
  keyup(code: string): boolean {
    const mine = this.eatenKeys.delete(code);
    if (code === this.heldKey) {
      this.heldKey = '';
      this.held = null;
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight') this.repeat = null;
    return mine || this.opened;
  }

  private isKnob(i: Item): i is Knob {
    return (KNOBS as readonly Item[]).includes(i);
  }
  private list(): readonly Item[] {
    if (!this.page) return ORDER.filter((i) => (i !== 'before' || this.before) && (i !== 'night' || this.night));
    return this.page === 'done' || (this.page === 'how' && this.later === 0) ? ['go'] : this.page === 'how' || this.page === 'replace' || this.page === 'before' ? ['go', 'no'] : ['field', 'go', 'no'];
  }
  private local(x: number, y: number): [number, number] {
    return [(x - this.at.x) / this.at.scale, (y - this.at.y) / this.at.scale];
  }
  private find(x: number, y: number): Item | null {
    const [lx, ly] = this.local(x, y);
    if (this.torn >= 0) return null;
    if (this.page) {
      const y0 = ly - SHEET_Y;
      if (this.list().includes('field') && inRect(FIELD, lx, y0)) return 'field';
      for (const i of ['go', 'no'] as const) if (this.list().includes(i) && Math.abs(lx - this.buttonX(i)) < 142 && Math.abs(y0 - BUTTON_Y) < 46) return i;
      return null;
    }
    for (const k of KNOBS) if (Math.hypot(lx - V[k].x, ly - V[k].y) < (k === 'shake' ? V.small : V.knob) + 24) return k;
    for (const [i, l] of LEVERS.entries()) if (Math.abs(lx - V.switches[i]!) < 60 && Math.abs(ly - V.lever - 4) < 112) return l;
    const box = (r: { x: number; y: number; w: number; h: number }): boolean => Math.abs(lx - r.x) < r.w / 2 + 6 && Math.abs(ly - r.y) < r.h / 2 + 8;
    return box(V.card) ? 'export' : box(V.envelope) ? 'import' : box(V.licence) ? 'over' : this.before && box(V.tag) ? 'before' : this.night && box(V.moon) ? 'night' : box(V.sign) ? 'resume' : box(V.how) ? 'how' : null;
  }

  // -------------------------------------------------------------------------------------------------------- what is done

  private sound(name: MenuSound, k?: number): void {
    this.calls.sound?.(name, k);
  }
  private go(to: Item, mouse = false): void {
    if (to === 'field' && !mouse) this.field.focus();
    else if (!mouse || to !== 'field') {
      if (!mouse || this.held) this.field.leave();
    }
    if (to === this.focus) return;
    this.focus = to;
    this.remarkFor = 0;
    this.sound('hover');
  }
  private say(text: string): void {
    this.remark = text;
    this.remarkFor = 5;
  }

  private set(k: Knob, value: number): void {
    const v = Math.round(clamp01(value) / STEP) * STEP;
    const now = Math.round(v * 100) / 100;
    if (Math.abs(now - this.settings[k]) < 1e-6) return;
    this.settings[k] = now;
    this.turn[k].target = turnOf(now);
    if (k === 'shake') {
      this.nod.kick(9 * now);
      this.shiver.kick(26 * now);
    }
    this.calls.change?.(k, now);
    this.sound('turn', now);
  }

  /** Where a lever stands: -1 down … 1 up; and the word for it. */
  private stands(l: Lever): number {
    return l === 'picture' ? PLACE[this.settings.quality] : this.settings[KEY[l]] ? 1 : -1;
  }
  private word(l: Lever): string {
    return l === 'picture' ? W.quality[this.settings.quality] : this.settings[KEY[l]] ? W.on : W.off;
  }

  private press(it: Item): void {
    if (this.page) return this.pressSheet(it);
    switch (it) {
      case 'resume': return this.resume();
      case 'night':
        this.resume();
        return this.calls.night?.();
      case 'how':
        if (!this.how) {
          this.how = new How(this.ui);
          this.visor.addChildAt(this.how.view, this.visor.getChildIndex(this.frontPrint.view));
        }
        // What is new comes first; the basics are one button away.
        this.second = this.later > 0;
        return this.turnTo('how');
      case 'export': {
        let text = '';
        try {
          text = this.calls.exportSave?.() ?? '';
        } catch {
          text = '';
        }
        if (!text) {
          this.say(W.failed);
          return this.sound('no');
        }
        this.field.show(W.exportTitle, text, true);
        this.wreck = false;
        return this.turnTo('export');
      }
      case 'import':
        this.field.show(W.importTitle, '', false);
        return this.turnTo('import');
      case 'before':
        if (this.before?.kind !== 'wreck') return this.turnTo('before');
        this.field.show(W.wreck, this.before.text ?? '', true);
        this.wreck = true;
        return this.turnTo('export');
      case 'full': {
        const on = !isFullscreen();
        void setFullscreen(on).then((ok) => {
          if (ok || !this.opened) return;
          this.lever.full.kick(24);
          this.say(W.noFull);
          this.sound('no');
        });
        return;
      }
      case 'picture': {
        const now = (this.settings.quality = NEXT[this.settings.quality]);
        this.calls.change?.('quality', now);
        return this.sound('switch', (PLACE[now] + 1) / 2);
      }
      case 'flash': case 'print': case 'wide': {
        const key = KEY[it];
        this.settings[key] = !this.settings[key];
        this.calls.change?.(key, this.settings[key]);
        return this.sound('switch', this.settings[key] ? 1 : 0);
      }
    }
  }

  private pressSheet(it: Item): void {
    if (it === 'field') return this.field.focus();
    if (it === 'no' && this.page === 'how') {
      this.second = !this.second;
      return this.sound('hover');
    }
    if (it === 'no') return this.shut();
    if (it !== 'go') return;
    if (this.page === 'done') return this.resume();
    if (this.page === 'how') return this.shut();
    if (this.page === 'export') {
      void this.field.copy().then((ok) => {
        if (this.page !== 'export') return;
        this.tell(ok ? W.copied : W.copyFailed, !ok);
      });
    } else if (this.page === 'import') {
      const text = this.field.el.value;
      const why = this.guard(() => this.calls.checkSave?.(text) ?? null);
      if (why !== null) {
        this.tell(why, true);
        // Not at once: this Enter would still be typed into the field.
        this.wantField = true;
        this.focus = 'field';
        return;
      }
      this.pasted = text;
      this.turnTo('replace');
    } else if (this.page === 'replace') {
      const why = this.guard(() => this.calls.loadSave?.(this.pasted) ?? null);
      if (why !== null) {
        this.field.show(W.importTitle, this.pasted, false);
        this.turnTo('import');
        return this.tell(why, true);
      }
      this.turnTo('done');
      this.sound('yes');
    } else if (this.page === 'before') {
      const why = this.guard(() => this.calls.bringBack?.() ?? null);
      if (why !== null) return this.tell(why, true);
      this.before = null;
      this.turnTo('done');
      this.sound('yes');
    }
  }
  private guard(fn: () => string | null): string | null {
    try {
      return fn();
    } catch {
      return W.failed;
    }
  }
  private tell(text: string, bad: boolean): void {
    this.message = text;
    this.bad = bad;
    if (bad) this.shiver.kick(30);
    this.sound(bad ? 'no' : 'yes');
  }

  private turnTo(page: Page): void {
    if (!this.page) this.slide.snap(0);
    else this.slide.value = Math.min(this.slide.value, 0.93);
    this.slide.target = 1;
    this.page = this.shown = page;
    this.message = '';
    this.wantField = page === 'import';
    // Nobody loses a bus by pressing Enter once too often.
    this.focus = page === 'import' ? 'field' : page === 'replace' || page === 'before' ? 'no' : 'go';
    if (page !== 'export' && page !== 'import') this.field.hide();
  }
  /** Back from the paper to the visor; from the last question, to the text. */
  private shut(): void {
    if (this.page === 'done') return this.resume();
    if (this.page === 'replace') {
      this.field.show(W.importTitle, this.pasted, false);
      return this.turnTo('import');
    }
    const from = this.page;
    this.page = null;
    this.wantField = false;
    this.slide.target = 0;
    this.field.hide();
    this.focus = from === 'how' ? 'how' : from === 'import' ? 'import' : from === 'before' || this.wreck ? 'before' : 'export';
    this.wreck = false;
    this.sound('hover');
  }

  // -------------------------------------------------------------------------------------------------------------- update

  /** Once a frame, also when it is closed: then it costs nothing. */
  update(dt: number): void {
    if (!this.view.visible) return;
    this.time += dt;
    const gone = !this.opened && this.fold.value < 0.03;
    if (gone && this.dim.value < 0.02) {
      this.fold.snap(0);
      this.view.visible = false;
      return;
    }
    // It falls open with a bounce, and goes up without one.
    this.fold.damping = this.opened ? 0.68 : 1;
    this.fold.freq = this.opened ? 1.9 : 3.4;
    this.fold.step(dt);
    this.dim.value = approach(this.dim.value, this.opened ? 1 : 0, 0.07, dt);
    this.slide.step(dt);
    this.swing.step(dt);
    this.nod.step(dt);
    this.shiver.step(dt);
    for (const l of LEVERS) {
      this.lever[l].target = this.stands(l);
      this.lever[l].step(dt);
    }
    for (const k of KNOBS) this.turn[k].step(dt);
    const f = this.focus;
    this.needle.target = this.isKnob(f) ? this.settings[f] : (LEVERS as readonly Item[]).includes(f) ? (this.stands(f as Lever) + 1) / 2 : 0.5;
    this.needle.step(dt);
    this.remarkFor -= dt;
    for (const i of [...ORDER, 'go', 'no'] as const) this.lift.set(i, approach(this.lift.get(i) ?? 0, f === i && (this.keys || this.hover) ? 1 : 0, 0.045, dt));

    if (this.repeat && this.isKnob(f)) {
      this.repeat.wait -= dt;
      while (this.repeat.wait < 0) {
        this.repeat.wait += 0.07;
        this.set(f, this.settings[f] + this.repeat.dir * STEP);
      }
    }
    this.rip(dt);
    if (!this.opened && !this.view.visible) return;
    this.pose();
    this.frame = dt;
    this.photo.update(this.people, dt);
    this.prints.draw(() => this.draw());
    this.lay();
  }

  private rip(dt: number): void {
    if (this.torn >= 0) {
      this.torn += dt;
      if (this.torn > 0.55 && this.opened) {
        this.calls.startOver?.();
        this.resume();
      }
      return;
    }
    const pulling = this.opened && !this.page && this.held === 'over';
    this.tear = clamp01(this.tear + (pulling ? dt / HOLD : -dt * 2.5));
    const step = Math.floor(this.tear * 12);
    if (pulling && this.tear < 1 && step > this.tearStep) this.sound('tear', this.tear);
    this.tearStep = step;
    if (this.tear >= 1) {
      this.torn = 0;
      this.held = null;
      this.sound('tear', 1);
    }
  }

  private pose(): void {
    const { at, visor } = this;
    const k = Math.max(0.001, this.fold.value);
    visor.position.set(at.x, at.y);
    // Coming down it swings towards the eye: short and a little wide.
    visor.scale.set(at.scale * (1 + 0.09 * Math.sin(Math.min(1, k) * Math.PI)), at.scale * k);
  }

  /** The text field follows the paper, once that lies still. */
  private lay(): void {
    const on = this.opened && (this.page === 'export' || this.page === 'import') && this.slide.value > 0.965;
    if (!on) {
      if (!this.field.focused) this.field.el.style.display = 'none';
      return;
    }
    const { x, y, scale: s } = this.at;
    this.field.place(x + FIELD.x * s, y + (SHEET_Y + FIELD.y) * s, FIELD.width * s, FIELD.height * s, s);
    if (this.wantField) {
      this.wantField = false;
      this.field.focus();
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- draw

  /** Seconds since the last picture. */
  private frame = 0;

  private draw(): void {
    const all = [this.under, this.roof, this.back, this.backPrint, this.front, this.frontPrint];
    for (const b of all) b.begin();
    this.drawRoof();
    this.drawVisor();
    this.drawPapers();
    this.drawSign();
    if (this.how) this.how.view.visible = this.shown === 'how' && this.slide.value > 0.004;
    if (this.keys && !this.page) this.ring(this.focus as OnVisor);
    if (this.slide.value > 0.004) this.drawSheet();
    for (const b of all) b.end(this.time);
  }

  private drawRoof(): void {
    const v = this.app.visible;
    const s = this.at.scale;
    const d = this.dim.value;
    const all = [v.x - 60, v.y - 60, v.x + v.width + 60, v.y - 60, v.x + v.width + 60, v.y + v.height + 60, v.x - 60, v.y + v.height + 60];
    this.under.area(all, INK, undefined, 0.66 * d);
    const up = (1 - d) * -110 * s;
    const lining = this.art.pic.lining!;
    const n = Math.ceil(v.width / 2 / (160 * s)) + 1;
    for (let i = -n; i < n; i++) this.roof.pic(lining, { x: this.at.x + i * 160 * s, y: v.y + up + 6 * s, sx: s * 1.003, sy: s });
    for (const k of [-1, 1]) {
      const [x, y] = [this.at.x + k * 500 * s, this.at.y + up];
      this.roof.ribbon([x, v.y + up - 20, x, y - 40 * s], 15 * s, INK);
      this.roof.ribbon([x, v.y + up - 20, x, y - 40 * s], 8 * s, mix(PAPER, INK, 0.1));
      this.roof.pic(this.art.pic.hinge!, { x, y, sx: s });
    }
  }

  /** A line of text, painted once. */
  private text(b: InkBatch, s: string, x: number, y: number, size: number, color: number, o: { font?: string; align?: 'left' | 'center' | 'right'; rot?: number; outline?: number; shadow?: number; scale?: number } = {}): void {
    const font = o.font ?? 'Tabela Text';
    const { align = 'center', outline = 0, shadow = 0 } = o;
    const w = widthOf(s, size, font);
    const x0 = align === 'left' ? 0 : align === 'right' ? -w : -w / 2;
    const e = 6 + outline;
    const pic = this.prints.get(`${s}|${size}|${color}|${font}|${align}|${outline}`, [x0 - e, -size - e, x0 + w + e + shadow, size * 0.34 + e + shadow], (p) => void p.text(s, 0, 0, size, color, { font, align, outline, shadow }));
    b.pic(pic, { x, y, rot: o.rot ?? 0, sx: o.scale ?? 1 });
  }

  private drawVisor(): void {
    const { back: b, backPrint: t, art: { pic }, time } = this;
    b.pic(pic.visor!, { x: 0, y: 0 });
    this.text(t, W.title, 0, 112, 92, PAPER, { font: 'Tabela Display', outline: 6, shadow: 6 });
    this.text(t, W.note, 0, 156, 27, PAPER, { outline: 3 });
    this.text(t, W.credits, 0, 765, 24, PAPER, { outline: 3 });

    // The cat on the radio.
    const amount = this.settings.shake;
    const wob = 0.055 * amount * Math.sin(time * 8.4) + 0.035 * Math.sin(time * 1.7) + this.nod.value * 0.05;
    const shiver = this.shiver.value * 1.1;
    const [cx, cy] = [-336, 180];
    b.pic(pic.catBody!, { x: cx + shiver * 0.3, y: cy });
    for (let i = 0; i < 3; i++) b.ribbon([cx - 9 + wob * 20, cy - 50 - i * 5, cx + 9 + wob * 20, cy - 52 - i * 5], 2.2, INK);
    b.pic(pic.catHead!, { x: cx + wob * 60 + shiver * 0.6, y: cy - 60 - Math.abs(wob) * 18, rot: wob * 1.6 });

    this.drawDial();
    {
      const up = this.lift.get('how') ?? 0;
      const rot = 0.03 * (1 - up);
      const s = 1 + 0.05 * up - (this.held === 'how' ? 0.06 : 0);
      b.pic(up > 0.5 ? pic.howHot! : pic.how!, { x: V.how.x, y: V.how.y, rot, sx: s });
      this.text(t, W.how, V.how.x + 20, V.how.y + 9, 25, INK, { font: 'Tabela Display', rot, scale: s });
    }
    for (const k of KNOBS) {
      const c = V[k];
      const name = k === 'shake' ? 'knobS' : 'knob';
      const r = k === 'shake' ? V.small : V.knob;
      const s = 1 + 0.05 * (this.lift.get(k) ?? 0) - (this.turning?.knob === k ? 0.03 : 0);
      const a = this.turn[k].value;
      // The ticks up to where it stands are lit.
      for (let i = 0; i <= 10; i++) if (turnOf(i / 10) <= a + 0.05 && this.settings[k] > 0) {
        const q = turnOf(i / 10) - Math.PI / 2;
        b.ribbon([c.x + Math.cos(q) * (r + 14), c.y + Math.sin(q) * (r + 14), c.x + Math.cos(q) * (r + 23), c.y + Math.sin(q) * (r + 23)], 3.4, k === 'shake' ? SUNFLOWER : TOMATO);
      }
      b.pic(pic[`${name}Skirt`]!, { ...c, sx: s });
      b.pic(pic[`${name}Ridge`]!, { ...c, sx: s, rot: a });
      b.pic(pic[`${name}Cap`]!, { ...c, sx: s });
      b.pic(pic[`${name}Mark`]!, { ...c, sx: s, rot: a });
    }
    this.text(t, W.music, V.music.x, 419, 28, INK);
    this.text(t, W.effects, V.effects.x, 419, 28, INK);
    this.text(t, W.shake, V.shake.x, 677, 26, PAPER, { outline: 3 });

    LEVERS.forEach((l, i) => {
      const x = V.switches[i]!;
      const v = this.lever[l].value;
      const on = this.stands(l) >= 0;
      const hot = this.lift.get(l) ?? 0;
      b.pic(on ? pic.lampOn! : pic.lampOff!, { x: x - 26, y: 508 });
      this.text(t, this.word(l), x + 20, 516, 25, on ? SUNFLOWER : mix(PAPER, TOMATO, 0.2), { outline: 3 });
      const tip = V.lever - v * 40;
      b.ribbon([x, V.lever, x, tip], [10, 14], INK);
      b.ribbon([x - 0.5, V.lever, x - 0.5, tip], [5, 8.5], mix(PAPER, INK, 0.08));
      b.pic(pic.ball!, { x, y: tip, sx: 1.05 + 0.13 * hot - (this.held === l ? 0.1 : 0) });
      const words = wrap(W[l], 114, 25);
      words.forEach((w, j) => this.text(t, w, x, (words.length > 1 ? 664 : 676) + j * 27, 25, PAPER, { outline: 3 }));
    });

    const p = V.photo;
    b.pic(pic.photoBack!, { x: p.x, y: p.y, rot: TILT });
    this.front.pic(pic.photoFrame!, { x: p.x, y: p.y, rot: TILT });
    const k = V.ticket;
    b.pic(pic.ticket!, { x: k.x, y: k.y });
    const row = k.h / 3;
    this.numbers.forEach(([name, value], i) => {
      const y = k.y - k.h / 2 + row * (i + 0.5);
      this.text(t, name, k.x - 124, y + 9, 25, INK, { align: 'left', font: 'Tabela Text' });
      const room = 236 - widthOf(name, 25);
      const size = Math.min(38, (38 * room) / widthOf(value, 38, 'Tabela Display'));
      this.text(t, value, k.x + 124, y + 13, Math.floor(size), INK, { align: 'right', font: 'Tabela Display' });
    });
  }

  /** The dial says what the focus is on, how it stands, and what it is for. */
  private drawDial(): void {
    const { back: b, backPrint: t, time } = this;
    const f = this.page || this.focus === 'field' || this.focus === 'go' || this.focus === 'no' ? 'resume' : this.focus;
    let title: string = NAME[f];
    if (this.isKnob(f)) title += this.settings[f] === 0 ? `: ${(f === 'shake' ? W.still : W.silent).toLowerCase()}` : ` ${Math.round(this.settings[f] * 100)}`;
    else if ((LEVERS as readonly string[]).includes(f)) title += `: ${this.word(f as Lever).toLowerCase()}`;
    const size = Math.min(40, Math.floor((40 * 318) / widthOf(title, 40, 'Tabela Display')));
    this.text(t, title, 0, 246, size, INK, { font: 'Tabela Display' });
    const lines = wrap(this.remarkFor > 0 ? this.remark : f === 'picture' ? HELP.picture[this.settings.quality] : HELP[f === 'night' && this.night === 'home' ? 'home' : f], 326, 24);
    lines.slice(0, 2).forEach((l, i) => this.text(t, l, 0, (lines.length > 1 ? 280 : 293) + i * 27, 24, this.remarkFor > 0 ? mix(TOMATO, INK, 0.35) : INK));
    const [x0, w, y] = [-146, 292, 350];
    b.ribbon([x0, y, x0 + w, y], 1.6, INK);
    for (let i = 0; i <= 20; i++) b.ribbon([x0 + (w * i) / 20, y - (i % 5 ? 7 : 13), x0 + (w * i) / 20, y], 1.4, INK);
    const x = x0 + w * Math.max(-0.03, Math.min(1.03, this.needle.value + 0.004 * Math.sin(time * 5)));
    b.ribbon([x, y - 24, x, y + 14], 4.6, INK);
    b.ribbon([x, y - 22, x, y + 12], 2.4, TOMATO);
  }

  private drawPapers(): void {
    const { back: b, backPrint: t, front, art: { pic } } = this;
    for (const [id, name, r, label] of [['export', 'card', V.card, W.exportCard], ['import', 'envelope', V.envelope, W.importCard]] as const) {
      const up = this.lift.get(id) ?? 0;
      const down = this.held === id ? 1 : 0;
      b.pic(pic[name]!, { x: r.x, y: r.y - 13 * up + 6 * down, rot: (id === 'export' ? -0.03 : 0.025) * (1 - up) });
      b.pic(pic.strap!, { x: r.x, y: r.y + 48 });
      this.text(t, label, r.x, r.y + 60, 30, PAPER, { font: 'Tabela Display' });
    }
    // The licence comes apart from its upper edge down.
    const r = V.licence;
    const k = this.tear;
    const fall = Math.max(0, this.torn);
    const hot = this.lift.get('over') ?? 0;
    const shake = k > 0 && k < 1 && this.held === 'over' ? Math.sin(this.time * 61) * 2.4 : 0;
    if (k === 0) b.pic(pic.licence!, { x: r.x, y: r.y - 6 * hot, rot: 0.012 * hot });
    else for (const side of [-1, 1]) {
      const a = side * (0.02 * hot + 0.3 * k * k + fall * 1.4);
      // They still hold together at the foot.
      const [hx, hy] = [0, r.h / 2];
      const at: Place = {
        x: r.x + hx + Math.sin(a) * hy + side * (fall * 320) + shake, y: r.y + hy - Math.cos(a) * hy - 5 * hot + fall * fall * 1500, rot: a,
      };
      (this.torn >= 0 ? front : b).pic(pic[side < 0 ? 'tearL' : 'tearR']!, at);
    }
    if (k > 0 && this.torn < 0) {
      // How long still.
      const [x, y, rr] = [r.x, r.y - r.h / 2 - 8, 25];
      front.disc(x, y, rr + 6, INK);
      front.disc(x, y, rr, PAPER);
      const n = Math.max(2, Math.ceil(k * 24));
      const pie = [x, y];
      for (let i = 0; i <= n; i++) pie.push(x + Math.sin((i / n) * k * Math.PI * 2) * (rr - 4), y - Math.cos((i / n) * k * Math.PI * 2) * (rr - 4));
      for (let i = 1; i <= n; i++) front.area([x, y, pie[i * 2]!, pie[i * 2 + 1]!, pie[i * 2 + 2]!, pie[i * 2 + 3]!], TOMATO);
    }
  }

  private drawSign(): void {
    const { back: b, backPrint: t, art: { pic }, time } = this;
    if (this.before) {
      const r = V.tag;
      const up = this.lift.get('before') ?? 0;
      const rot = -0.035 + 0.02 * Math.sin(time * 1.5 + 1) + this.swing.value * 0.04;
      const s = 1 + 0.045 * up - (this.held === 'before' ? 0.05 : 0);
      b.pic(pic.tag!, { x: r.x, y: r.y, rot, sx: s });
      const { kind, best } = this.before;
      const lines = [[kind === 'wreck' ? W.wreck : W.before, 30, -8, 'Tabela Display'], [kind === 'wreck' ? '?' : `${W.best}: ${best.toLocaleString('en-US')}`, 26, 30, 'Tabela Text']] as const;
      for (const [line, size, y, font] of lines) this.text(t, line, r.x + 20 * Math.cos(rot) - y * Math.sin(rot), r.y + 20 * Math.sin(rot) + y * Math.cos(rot), size, INK, { font, rot, scale: s });
    }
    if (this.night) {
      const r = V.moon;
      const up = this.lift.get('night') ?? 0;
      const rot = 0.02 + 0.018 * Math.sin(time * 1.4 + 2.6) + this.swing.value * 0.04;
      const s = 1 + 0.045 * up - (this.held === 'night' ? 0.05 : 0);
      b.pic(up > 0.5 ? pic.moonHot! : pic.moon!, { x: r.x, y: r.y, rot, sx: s });
      const lines = [[this.night === 'home' ? W.goHome : W.night, 31, -6, 'Tabela Display', SUNFLOWER], [W.nightNote[this.night], 23, 29, 'Tabela Text', PAPER]] as const;
      for (const [line, size, y, font, color] of lines) this.text(t, line, r.x + 42 * Math.cos(rot) - y * Math.sin(rot), r.y + 42 * Math.sin(rot) + y * Math.cos(rot), size, color, { font, rot, scale: s });
    }
    const g = V.sign;
    const a = this.swing.value * 0.05 + 0.006 * Math.sin(time * 1.3);
    const hot = this.lift.get('resume') ?? 0;
    const at = (x: number, y: number): [number, number] => [g.x + x * Math.cos(a) - y * Math.sin(a), V.h - 14 + x * Math.sin(a) + y * Math.cos(a)];
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) {
      const [x, y] = at(k * (g.w / 2 - 34), 4 + i * 21);
      b.pic(pic.link!, { x, y, rot: a + (i % 2 ? 0.35 : -0.1), sx: i % 2 ? 0.8 : 1 });
    }
    const [x, y] = at(0, g.y - V.h + 14);
    const s = 1 + 0.045 * hot - (this.held === 'resume' ? 0.05 : 0);
    b.pic(hot > 0.5 ? pic.signHot! : pic.sign!, { x, y, rot: a, sx: s });
    const [ex, ey] = at(g.w / 2 - 14, g.y - V.h + 14 + g.h / 2 - 6);
    b.pic(pic.esc!, { x: ex, y: ey, rot: a + 0.1, sx: s });
    for (const k of [-1, 1]) {
      const sway = this.swing.value * 0.16 + 0.04 * Math.sin(time * 1.6 + k);
      const [hx, hy] = [k * 640, V.h - 8];
      if (k < 0) {
        b.pic(pic.bead!, { x: hx, y: hy, rot: sway });
        b.pic(pic.tassel!, { x: hx - Math.sin(sway) * 58, y: hy + Math.cos(sway) * 58, rot: sway * 1.5, sx: 0.86 });
      } else for (const [dx, q] of [[-26, 0.86], [26, 0.9], [0, 1.08]] as const) b.pic(pic.tassel!, { x: hx + dx, y: hy, rot: sway * (1 + dx * 0.008), sx: q });
    }
  }

  /** Round the thing that the keyboard is on: a stroke of chalk that never quite rests. */
  private ring(i: Item, dy = 0): void {
    const m = 1 + 0.5 * Math.sin(this.time * 5);
    let p: number[];
    const box = (x: number, y: number, w: number, h: number): number[] => slab(x - w / 2 - 12 - m, y - h / 2 - 12 - m, w + 24 + m * 2, h + 24 + m * 2, 26);
    if (i === 'shake') p = box(V.shake.x, V.shake.y + 11, 122, 182);
    else if (this.isKnob(i)) p = ell(V[i].x, V[i].y, V.knob + 30 + m, undefined, 0, 18);
    else if (i === 'go' || i === 'no') p = box(this.buttonX(i), BUTTON_Y + dy, 272, 76);
    else if (i === 'export' || i === 'import') {
      const r = i === 'export' ? V.card : V.envelope;
      p = box(r.x, r.y - 6, r.w + 24, r.h + 8);
    } else if (i === 'over') p = box(V.licence.x, V.licence.y - 4, V.licence.w, V.licence.h);
    else if (i === 'before') p = box(V.tag.x, V.tag.y, V.tag.w, V.tag.h);
    else if (i === 'night') p = box(V.moon.x, V.moon.y, V.moon.w, V.moon.h);
    else if (i === 'how') p = box(V.how.x, V.how.y, V.how.w, V.how.h);
    else if (i === 'resume') p = box(V.sign.x, V.sign.y, V.sign.w + 16, V.sign.h);
    else if (i === 'field') return;
    else p = box(V.switches[LEVERS.indexOf(i)]!, V.lever + 5, 104, 214);
    const line = curve(p, true, 5);
    line.push(line[0]!, line[1]!, line[2]!, line[3]!);
    const w = Array.from({ length: line.length / 2 }, (_, j) => 6 + 1.1 * (hash(Math.floor(j / 3) + Math.floor(this.time * 6) * 31) - 0.5));
    this.front.ribbon(line, w.map((q) => q + 3), INK);
    this.front.ribbon(line, w.map((q) => q - 1.5), PAPER);
  }

  private buttonX(i: 'go' | 'no'): number {
    return this.shown === 'done' || (this.shown === 'how' && this.later === 0) ? 0 : i === 'go' ? -160 : 160;
  }

  private drawSheet(): void {
    const { front: b, frontPrint: t, art: { pic }, shown: page } = this;
    const k = this.slide.value;
    b.area([-3000, -400, 3000, -400, 3000, 1600, -3000, 1600], INK, undefined, 0.5 * clamp01(k));
    const dy = SHEET_Y + (1 - k) * 1000;
    const dx = this.message && this.bad ? this.shiver.value * 3 : 0;
    const rot = (1 - k) * 0.12;
    const put = (p: Pic, x: number, y: number, s = 1): void => b.pic(p, { x: x + dx, y: y + dy, rot, sx: s });
    put(pic.sheet!, 0, 0);
    const left = -SHEET.w / 2 + 46;
    const how = page === 'how' ? this.how : null;
    const asks = page === 'replace' || page === 'before' || page === 'done';
    const [title, note] = page === 'export' ? (this.wreck ? [W.wreck, W.wreckNote] : [W.exportTitle, W.exportNote]) : page === 'import' ? [W.importTitle, W.importNote] : page === 'replace' ? [W.replaceTitle, ''] : page === 'before' ? [W.beforeTitle, ''] : how ? [W.how, ''] : [W.loaded.split('. ')[0] + '!', ''];
    this.text(t, title, left + dx, dy + (note ? -230 : -212), note ? 50 : 60, INK, { font: 'Tabela Display', align: 'left', rot });
    if (note) this.text(t, note, left + dx, dy - 194, 26, INK, { align: 'left', rot });
    if (how) {
      how.view.position.set(dx, dy);
      how.view.rotation = rot;
      how.update(this.frame, (text, x, y, size, color, o = {}) => this.text(t, text, x * Math.cos(rot) - y * Math.sin(rot) + dx, y * Math.cos(rot) + x * Math.sin(rot) + dy, size, color, { font: 'Tabela Display', ...o, rot: (o.rot ?? 0) + rot }), this.second ? this.later : 0);
      // The fewer there are, the larger they are written.
      const [steps, places, wide, size] = this.second ? [HOW.acts.slice(0, this.later), LATER[this.later]!, [0, 470, 300, 256][this.later]!, [0, 36, 30, 27][this.later]!] : [HOW.steps, PLACES, 212, 27];
      steps.forEach((step, i) => wrap(step, wide, size, 'Tabela Display').forEach((l, j) => this.text(t, l, places[i]! + dx, dy + 25 + size + j * size * 1.15, size, INK, { font: 'Tabela Display', rot })));
    } else if (asks) {
      // The postcard of the other bus: it stays, or it has arrived.
      const bob = 0.03 * Math.sin(this.time * 2.2);
      const card = this.art.pic.card!;
      if (page === 'replace' || page === 'before') {
        const o = this.before;
        const lines = page === 'replace' ? W.replaceNote : !o || o.kind === 'wreck' ? [] : [`${W.best}: ${o.best.toLocaleString('en-US')}`, `${o.trips.toLocaleString('en-US')} trips, ${long(Math.floor(o.seconds / 60))}`, W.beforeKind[o.kind]];
        b.pic(card, { x: -278 + dx, y: dy - 12, rot: rot - 0.06 + bob, sx: 1.16 });
        lines.forEach((l, i) => this.text(t, l, -82 + dx, dy - 52 + i * 46, i ? 30 : 38, INK, { align: 'left', font: i ? 'Tabela Text' : 'Tabela Display', rot }));
        this.text(t, this.message || (page === 'replace' ? W.noWayBack : W.beforeSwap), -82 + dx, dy + 86, 25, mix(TOMATO, INK, 0.35), { align: 'left', rot });
      } else {
        b.pic(card, { x: dx, y: dy - 40, rot: rot - 0.03 + bob, sx: 1.25 });
        this.text(t, W.loaded.slice(W.loaded.indexOf('. ') + 2), dx, dy + 126, 34, INK, { rot });
      }
    } else if (this.message) this.text(t, this.message, dx, dy + 134, 32, this.bad ? mix(TOMATO, INK, 0.25) : mix(0x12a6a0, INK, 0.35), { font: 'Tabela Display', rot });
    const go = page === 'export' ? W.copy : page === 'import' ? W.load : page === 'replace' ? W.replace : page === 'before' ? W.bringBack : how ? W.back : W.goOn;
    const no = page === 'export' ? W.back : page === 'import' ? W.cancel : how ? (this.second ? HOW.first : HOW.more) : W.keep;
    for (const i of ['go', 'no'] as const) {
      if (i === 'no' && (page === 'done' || (how && this.later === 0))) continue;
      const hot = this.lift.get(i) ?? 0;
      const s = 1 + 0.05 * hot - (this.held === i ? 0.05 : 0);
      put(pic[`btn${i === 'go' ? 'Go' : 'No'}${hot > 0.5 ? 'Hot' : ''}`]!, this.buttonX(i), BUTTON_Y, s);
      this.text(t, i === 'go' ? go : no, this.buttonX(i) + dx, BUTTON_Y + 13 + dy, 36, i === 'go' ? PAPER : INK, { font: 'Tabela Display', outline: i === 'go' ? 3.5 : 0, rot, scale: s });
    }
    if (this.keys && this.page && (this.focus === 'go' || this.focus === 'no')) this.ring(this.focus, dy);
  }

  /** For the test hook. Places are in design units. */
  state(): Record<string, unknown> {
    const { x, y, scale: s } = this.at;
    const at = (p: { x: number; y: number }): { x: number; y: number } => ({ x: x + p.x * s, y: y + p.y * s });
    const places: Record<string, { x: number; y: number }> = {
      music: at(V.music), effects: at(V.effects), shake: at(V.shake), export: at(V.card), import: at(V.envelope), over: at(V.licence), before: at(V.tag), night: at(V.moon), resume: at(V.sign), how: at(V.how),
      go: at({ x: this.buttonX('go'), y: SHEET_Y + BUTTON_Y }), no: at({ x: this.buttonX('no'), y: SHEET_Y + BUTTON_Y }), field: at({ x: 0, y: SHEET_Y - 40 }),
    };
    LEVERS.forEach((l, i) => (places[l] = at({ x: V.switches[i]!, y: V.lever })));
    return {
      before: this.before && { ...this.before }, night: this.night ?? null, open: this.opened, visible: this.view.visible, focus: this.focus, page: this.page, message: this.message, bad: this.bad, remark: this.remarkFor > 0 ? this.remark : '', tear: this.tear,
      settings: { ...this.settings }, scale: s, places, atlas: `${this.art.source.width}x${this.art.source.height}`, uploads: this.prints.uploads, wipes: this.prints.wipes,
    };
  }
}

const long = (min: number): string => (min < 60 ? `${min} min` : `${Math.floor(min / 60).toLocaleString('en-US')} h ${min % 60} min`);

/** The driver and his aunt, on the first day of the bus. */
function family(): PersonDraw[] {
  const one = (name: string, seed: number, id: number, x: number, y: number, rest: number, mood: PersonDraw['mood']): PersonDraw => {
    const look = { ...CAST[name], seed, left: null, right: null } as unknown as Look;
    return { pose: { id, x, y, vx: 0, vy: 0, tilt: x < 0 ? 0.05 : -0.05, rest, ray: restRing(look, rest), squeeze: 0, wall: 0 }, look, mood, crowd: false, legs: 0, arms: 'none' };
  };
  return [one('driver', 0.3, 1, -58, 30, 72, 'calm'), one('auntie', 0.6, 2, 66, 52, 62, 'annoyed')];
}
