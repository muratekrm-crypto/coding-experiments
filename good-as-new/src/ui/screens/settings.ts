/**
 * The settings: a table a grease factory once sent to every shop, with printed scales on which you
 * mark with a red pencil how it shall be. Keys are embossed labels that are pulled off and stuck on.
 */
import { caps, h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { ACTIONS, KEYS, SETTINGS } from '../../content/ui.ts';
import { ACTION_NAMES, ACTIONS as SPECS } from '../../input/actions.ts';
import type { Action, Binding } from '../../input/actions.ts';
import type { Bindings } from '../../input/bindings.ts';
import { DEFAULT_SETTINGS, LIMITS } from '../../input/settings.ts';
import type { ControlSettings } from '../../input/settings.ts';
import { hex, stock, tapeOf } from '../look/colours.ts';
import { dice, seedOf } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import type { Pen } from '../look/sheet.ts';
import { drawing, loop, tick } from '../look/strokes.ts';
import { drops } from '../motion.ts';
import { choosable, mark } from '../papers/marks.ts';
import { SIZES } from '../papers/subtitles.ts';
import { DEFAULTS, QUALITIES, RANGES, SOUND_PAPERS } from '../settings.ts';
import type { GameSettings } from '../settings.ts';

export interface SettingsOptions {
  /** Both are changed in place. */
  game: GameSettings;
  controls: ControlSettings;
  bindings: Bindings;
  /** `Input` is one. */
  input: { nextKey(): Promise<Binding | null>; names: { label(binding: Binding): string | null } };
  /** After every change, while it is being made. False if it will be forgotten with the tab. */
  changed(what: 'game' | 'controls'): boolean;
  /** Left out where the browser doesn't allow it. */
  fullscreen?: { on(): boolean; set(on: boolean): void };
  closed(): void;
}

/** A place for a label: the first or the second key of an action. */
interface KeySlot {
  action: Action;
  at: number;
  element: HTMLElement;
}

export type TabName = keyof typeof SETTINGS.tabs;
type RowName = keyof typeof SETTINGS.rows;
const TABS = Object.keys(SETTINGS.tabs) as TabName[];

/** A hedgehog, the sign of the grease. Sits in its circle and looks pleased. */
function hedgehog(pen: Pen, x: number, y: number, r: number): void {
  pen.save();
  pen.translate(x, y);
  pen.scale(r / 50, r / 50);
  pen.strokeStyle = pen.fillStyle = hex('red');
  pen.lineWidth = 4;
  pen.beginPath();
  pen.arc(0, 0, 48, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = hex('ink');
  pen.beginPath();
  // Back with spines from tail to brow, then the face.
  for (let i = 0; i <= 15; i++) {
    const a = Math.PI * (1.02 + (i / 15) * 0.86);
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    pen.lineTo(-2 + cx * 27, 14 + cy * 27);
    pen.lineTo(-2 + Math.cos(a + 0.07) * 39, 14 + Math.sin(a + 0.07) * 39);
  }
  pen.lineTo(24, 4);
  pen.quadraticCurveTo(33, 10, 38, 18);
  pen.quadraticCurveTo(36, 23, 28, 23);
  pen.lineTo(-29, 24);
  pen.closePath();
  pen.fill();
  pen.fillStyle = stock('till');
  pen.beginPath();
  pen.arc(25, 13, 2.5, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = hex('ink');
  for (const at of [-18, 12]) {
    pen.beginPath();
    pen.ellipse(at, 26, 7, 4, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
}

/** The printed scale: a line, long and short strokes, like the edge of a ruler. */
function scale(pen: Pen, x: number, y: number, width: number, unit: number, parts: number): void {
  const roll = dice(Math.round(y));
  pen.strokeStyle = hex('ink');
  printLine(pen, x, y, x + width, y, 1.2 * unit, roll);
  for (let i = 0; i <= parts; i++) {
    const at = x + (i / parts) * width;
    const long = i % 5 === 0;
    printLine(pen, at, y - (long ? 9 : 5) * unit, at, y, (long ? 1.3 : 0.8) * unit, roll);
  }
}

export class SettingsScreen {
  readonly element = h('div.screen.settings');
  readonly #desk: Desk;
  readonly #options: SettingsOptions;
  readonly #chart: Paper;
  readonly #page = h('div.page');
  readonly #foot = h('p.pencil.foot');
  readonly #let: () => void;
  readonly #tabs = new Map<TabName, HTMLElement>();
  #tab: TabName = 'picture';
  /** What to draw again when a value has changed from elsewhere. */
  #shows: (() => void)[] = [];
  #scales: HTMLElement[] = [];
  #waits = false;

  constructor(desk: Desk, options: SettingsOptions, tab: TabName = 'picture') {
    this.#desk = desk;
    this.#options = options;
    this.element.setAttribute('aria-label', SETTINGS.title);
    desk.screens.append(this.element);
    this.#chart = new Paper(desk, {
      name: 'chart', layer: this.element, turn: 0.2, sound: 'paper.lay', weight: 0.7,
      sheet: {
        colour: stock('form'), seed: 101, lift: 1.6, rule: hex('ink'), holes: [{ x: 22, y: 20, r: 4, ring: hex('brass') }, { x: -22, y: 20, r: 4, ring: hex('brass') }],
        stains: [{ kind: 'fold-across', x: 0, y: 0.5 }, { kind: 'fold', x: 0.5, y: 0 }],
        print: (pen, width, height, unit) => {
          pen.strokeStyle = hex('ink');
          const line = dice(14);
          const m = 13 * unit;
          for (const [inset, weight] of [[m, 2.6], [m + 5 * unit, 0.9]] as const) {
            printLine(pen, inset, inset, width - inset, inset, weight * unit, line);
            printLine(pen, inset, height - inset, width - inset, height - inset, weight * unit, line);
            printLine(pen, inset, inset, inset, height - inset, weight * unit, line);
            printLine(pen, width - inset, inset, width - inset, height - inset, weight * unit, line);
          }
          hedgehog(pen, 78 * unit, 66 * unit, 32 * unit);
          for (const at of this.#scales) {
            const [x, y] = this.#offset(at);
            scale(pen, x, y + at.offsetHeight * 0.62, at.offsetWidth, unit, Number(at.dataset.parts));
          }
        },
      },
    });
    const tabs = h('nav.tabs', { role: 'tablist' });
    for (const name of TABS) {
      const text = SETTINGS.tabs[name];
      const element = h('p.sign', null, h('span', null, text));
      choosable(desk, element, text, () => this.open(name), { on: element.firstChild as HTMLElement, tool: 'pen', seed: seedOf(name), role: 'tab' });
      this.#tabs.set(name, element);
      tabs.append(element);
    }
    const back = h('p.pencil.back', null, h('span', null, SETTINGS.back));
    choosable(desk, back, SETTINGS.back, () => this.close(), { on: back.firstChild as HTMLElement, tool: 'pen', seed: 8 });
    const usual = h('p.pencil.usual', null, h('span', null, SETTINGS.usual));
    choosable(desk, usual, SETTINGS.usual, () => this.#usual(), { on: usual.firstChild as HTMLElement, tool: 'pen', seed: 9 });
    this.#chart.text.append(
      h('header', { rule: 'bottom bold' }, h('div', null, h('h2.sign', { lang: 'tr' }, caps(SETTINGS.brand)), h('p.print', null, SETTINGS.chart)), h('h1.sign', null, SETTINGS.title)),
      tabs, this.#page, h('footer', null, usual, this.#foot, back),
      h('p.print.printer', { lang: 'tr' }, SETTINGS.printer),
    );
    this.#write(tab);
    this.#chart.lay('above');
    this.#show();
    this.#let = desk.finger.take({
      element: this.element, keys: 'screen', takesMouse: true, back: () => this.close(),
      key: (event) => {
        if (event.code === 'Backspace' || event.code === 'Delete') {
          this.#unstick();
          return true;
        }
        if (event.code !== 'PageDown' && event.code !== 'PageUp') return false;
        this.open(TABS[(TABS.indexOf(this.#tab) + (event.code === 'PageDown' ? 1 : TABS.length - 1)) % TABS.length]!);
        return true;
      },
    });
    desk.finger.mark(this.#tabs.get(tab)!, desk.finger.byKey);
  }

  get tab(): TabName {
    return this.#tab;
  }

  #offset(element: HTMLElement): [number, number] {
    let [x, y] = [0, 0];
    for (let at: HTMLElement | null = element; at !== null && at !== this.#chart.element; at = at.offsetParent as HTMLElement | null) {
      x += at.offsetLeft;
      y += at.offsetTop;
    }
    return [x, y];
  }

  #show(): void {
    for (const show of this.#shows) show();
  }

  open(tab: TabName): void {
    if (tab === this.#tab) return;
    this.#desk.sound('page.turn', this.#chart.element, 0.4);
    this.#write(tab);
    this.#chart.draw();
    this.#show();
    this.#desk.motion.run(this.#page, 'turn', 110, (t) => t, (t) => { this.#page.style.opacity = String(0.2 + 0.8 * t); });
  }

  #write(tab: TabName): void {
    this.#tab = tab;
    this.#shows = [];
    this.#scales = [];
    this.#foot.replaceChildren(tab === 'keys' ? SETTINGS.keys.how : '');
    this.#foot.classList.remove('red');
    for (const [name, element] of this.#tabs) {
      element.classList.toggle('open', name === tab);
      element.setAttribute('aria-selected', String(name === tab));
    }
    this.#page.className = `page ${tab}`;
    this.#page.replaceChildren();
    const { game, controls, fullscreen } = this.#options;
    const { sizes, qualities, soundPapers, percent, times, degrees } = SETTINGS;
    if (tab === 'picture') {
      this.#choice('quality', QUALITIES.map((name) => qualities[name]), () => QUALITIES.indexOf(game.quality), (i) => { game.quality = QUALITIES[i]!; });
      this.#number('sharpness', 6, times);
      this.#number('brightness', 14, percent);
      if (fullscreen !== undefined) this.#switch('fullscreen', fullscreen.on, fullscreen.set);
    } else if (tab === 'sound') {
      this.#number('master', 20, percent);
      for (const name of ['engine', 'hands', 'voices', 'street', 'music', 'interface'] as const) this.#number(name, 15, percent);
    } else if (tab === 'mouse') {
      // The numbers are used as factors, so the scale is one of doublings.
      this.#number('sensitivity', 20, times, true);
      this.#number('cursorSpeed', 20, times, true);
      this.#switch('invertY', () => controls.invertY, (on) => { controls.invertY = on; }, 'controls');
      this.#switch('lockPointer', () => controls.lockPointer, (on) => { controls.lockPointer = on; }, 'controls');
      this.#switch('edgeTurn', () => controls.edgeTurn, (on) => { controls.edgeTurn = on; }, 'controls');
    } else if (tab === 'comfort') {
      this.#number('fov', 20, degrees);
      this.#number('shake', 10, percent);
      this.#number('headBob', 10, percent);
      this.#number('follow', 10, percent);
      this.#switch('cuts', () => controls.cuts, (on) => { controls.cuts = on; }, 'controls');
      this.#switch('calm', () => game.calm, (on) => { game.calm = on; });
      this.#switch('smooth', () => game.smooth, (on) => { game.smooth = on; });
    } else if (tab === 'reading') {
      this.#switch('subtitles', () => game.subtitles, (on) => { game.subtitles = on; });
      this.#choice('subtitleSize', sizes, () => game.subtitleSize, (i) => { game.subtitleSize = i; });
      this.#choice('paperSize', sizes, () => game.paperSize, (i) => { game.paperSize = i; });
      this.#switch('names', () => game.names, (on) => { game.names = on; });
      this.#switch('soundMarks', () => game.soundMarks, (on) => { game.soundMarks = on; });
      this.#choice('soundPaper', SOUND_PAPERS.map((name) => soundPapers[name]), () => SOUND_PAPERS.indexOf(game.soundPaper), (i) => { game.soundPaper = SOUND_PAPERS[i]!; });
      this.#switch('soundPaperLarge', () => game.soundPaperLarge, (on) => { game.soundPaperLarge = on; });
      this.#switch('hints', () => game.hints, (on) => { game.hints = on; });
      this.#example();
    } else this.#keys();
  }

  // -------------------------------------------------------------------------------------------
  // Rows
  // -------------------------------------------------------------------------------------------

  #row(name: RowName, ...right: HTMLElement[]): HTMLElement {
    const [title, about] = SETTINGS.rows[name];
    const row = h('div.set', { rule: 'bottom dots', name }, h('div.label', null, h('p.print', null, title), h('small.print', null, about)), ...right);
    this.#page.append(row);
    return row;
  }

  #tell(what: 'game' | 'controls'): void {
    const kept = this.#options.changed(what);
    this.#show();
    if (kept || this.#foot.textContent === SETTINGS.forgotten) return;
    this.#say(SETTINGS.forgotten);
  }

  #say(text: string, red = true): void {
    this.#foot.replaceChildren(text);
    this.#foot.classList.toggle('red', red);
  }

  /** `doublings`: the same way along the scale doubles the value wherever it is. */
  #number(name: Extract<RowName, keyof typeof RANGES | keyof typeof LIMITS>, parts: number, words: (value: number) => string, doublings = false): void {
    const own = name in RANGES;
    const values = (own ? this.#options.game : this.#options.controls) as unknown as Record<string, number>;
    const [low, high] = own ? RANGES[name as keyof typeof RANGES] : LIMITS[name as keyof typeof LIMITS];
    const usual = (own ? DEFAULTS : DEFAULT_SETTINGS)[name as never] as number;
    const along = (value: number) => (doublings ? Math.log(value / low) / Math.log(high / low) : (value - low) / (high - low));
    const at = (share: number) => (doublings ? low * (high / low) ** share : low + (high - low) * share);
    const bar = h('div.bar', { parts: String(parts) });
    const needle = h('i.needle');
    const value = h('span.pencil.value');
    // Where it came from the factory is printed under the scale.
    const came = h('i.came', { style: `left:${along(usual) * 100}%` });
    bar.append(came, needle);
    this.#scales.push(bar);
    const reach = h('div.reach', null, bar);
    this.#row(name, reach, value);
    const set = (share: number, by: 'drag' | 'step') => {
      let next = at(Math.min(1, Math.max(0, share)));
      // The usual value is easy to find again.
      if (by === 'drag' && Math.abs(share - along(usual)) < 0.018) next = usual;
      next = Math.round(next * 1000) / 1000;
      if (next === values[name]) return;
      const before = Math.round(along(values[name]!) * parts);
      values[name] = next;
      if (Math.round(along(next) * parts) !== before || by === 'step') this.#desk.sound('pencil.mark', bar, 0.2);
      this.#tell(own ? 'game' : 'controls');
    };
    const text = SETTINGS.rows[name][0];
    let off: (() => void) | null = null;
    this.#desk.finger.can(reach, text, {
      drag: (x, _y, phase) => {
        if (phase === 'end') return;
        const box = bar.getBoundingClientRect();
        set((x - box.left) / box.width, 'drag');
      },
      nudge: (by) => {
        const now = along(values[name]!);
        const step = 1 / parts;
        // Always onto a printed stroke, also from in between.
        set((by > 0 ? Math.floor(now / step + 1.001) : Math.ceil(now / step - 1.001)) * step, 'step');
      },
      hot: (on) => {
        off?.();
        off = on ? mark(this.#desk, reach.parentElement!.querySelector<HTMLElement>('.label p')!, 'margin', 'pen', 3) : null;
      },
    }, 'slider');
    reach.setAttribute('aria-valuemin', String(low));
    reach.setAttribute('aria-valuemax', String(high));
    this.#shows.push(() => {
      needle.style.left = `${along(values[name]!) * 100}%`;
      value.textContent = words(values[name]!);
      reach.setAttribute('aria-valuenow', String(values[name]));
      reach.setAttribute('aria-valuetext', words(values[name]!));
    });
  }

  #choice(name: RowName, words: readonly string[], get: () => number, set: (i: number) => void): void {
    const list = h('div.words');
    const options = words.map((word) => h('span.print', null, h('span', null, word)));
    list.append(...options);
    this.#row(name, list);
    let ring: SVGSVGElement | null = null;
    const rings = () => {
      ring?.remove();
      const word = options[get()]!.firstChild as HTMLElement;
      const unit = this.#chart.unit;
      ring = drawing(loop(word.offsetWidth + 22 * unit, word.offsetHeight + 10 * unit, get() * 3 + 5), 'stroke ring pen chosen');
      Object.assign(ring.style, { left: `${-11 * unit}px`, top: `${-5 * unit}px` });
      word.append(ring);
      options.forEach((option, i) => option.setAttribute('aria-checked', String(i === get())));
    };
    const choose = (i: number) => {
      if (i === get() || i < 0 || i >= words.length) return;
      set(i);
      this.#desk.sound('pencil.mark', options[i]!, 0.3);
      this.#tell('game');
    };
    options.forEach((option, i) => choosable(this.#desk, option, `${SETTINGS.rows[name][0]}: ${words[i]!}`, () => choose(i), { on: option.firstChild as HTMLElement, seed: i, role: 'radio' }));
    this.#shows.push(rings);
  }

  #switch(name: RowName, get: () => boolean, set: (on: boolean) => void, what: 'game' | 'controls' = 'game'): void {
    const box = h('i.box', { rule: 'box' });
    const word = h('span');
    const pair = h('div.pair.print', null, box, word);
    const row = this.#row(name, pair);
    const change = () => {
      set(!get());
      this.#desk.sound('pencil.mark', pair, 0.3);
      this.#tell(what);
    };
    choosable(this.#desk, pair, SETTINGS.rows[name][0], change, { on: row.querySelector<HTMLElement>('.label p')!, kind: 'margin', tool: 'pen', seed: 2, role: 'switch' });
    this.#shows.push(() => {
      const on = get();
      pair.setAttribute('aria-checked', String(on));
      word.textContent = on ? SETTINGS.on : SETTINGS.off;
      box.replaceChildren(...(on ? [drawing(tick(15 * this.#chart.unit, seedOf(name)), 'stroke tick pen chosen')] : []));
    });
  }

  #example(): void {
    const { game } = this.#options;
    const strip = new Paper(this.#desk, { name: 'strip example', layer: this.#page, turn: -0.4, sheet: { colour: stock('till'), seed: 12, edges: { left: 'torn', right: 'torn' }, lift: 0.8 } });
    strip.element.append(h('b.tape.who', { style: `--tape:${tapeOf('fikret')}`, lang: 'tr' }, caps(SETTINGS.exampleWho)));
    strip.text.append(h('p', null, SETTINGS.example));
    strip.set();
    this.#shows.push(() => {
      strip.element.style.setProperty('--text', String(SIZES[game.subtitleSize]));
      strip.element.style.visibility = game.subtitles ? '' : 'hidden';
      strip.draw();
    });
  }

  // -------------------------------------------------------------------------------------------
  // Keys
  // -------------------------------------------------------------------------------------------

  #label(binding: Binding): string {
    return KEYS[binding] ?? this.#options.input.names.label(binding) ?? binding;
  }

  #keys(): void {
    const { bindings } = this.#options;
    const { always, walking, leaning, tools, none, add: press } = SETTINGS.keys;
    const columns: [string, readonly Action[]][][] = [
      [
        [always, ACTION_NAMES.filter((name) => SPECS[name].when === undefined && !/^tool\.\d$/.test(name))],
        [leaning, ACTION_NAMES.filter((name) => SPECS[name].when === 'lean')],
      ],
      [[walking, ACTION_NAMES.filter((name) => SPECS[name].when === 'walk')]],
      [[tools, ACTION_NAMES.filter((name) => /^tool\.\d$/.test(name))]],
    ];
    const slots: KeySlot[] = [];
    for (const groups of columns) {
      const column = h('div.column');
      this.#page.append(column);
      for (const [title, names] of groups) column.append(this.#group(title, names, title === tools, slots));
    }
    this.#shows.push(() => {
      const clashing = new Set(bindings.conflicts().map(({ binding }) => binding));
      for (const { action, at, element } of slots) {
        const binding = bindings.keys(action)[at];
        const kept = [...element.children].filter((child) => child.classList.contains('stroke'));
        const label = binding === undefined ? null : this.#label(binding);
        element.replaceChildren(label === null ? h('span.none.pencil', null, press) : h(`b.tape${clashing.has(binding!) ? '.clash' : ''}`, null, label.toUpperCase()), ...kept);
        element.setAttribute('aria-label', `${ACTIONS[action]}: ${label ?? none}`);
      }
    });
  }

  /** Actions that belong together, each with the places for its labels. */
  #group(title: string, names: readonly Action[], tool: boolean, slots: KeySlot[]): HTMLElement {
    const block = h(`section${tool ? '.tools' : ''}`, null, h('h3.print', { rule: 'bottom' }, title));
    for (const action of names) {
      const row = h('div.key', null, h('span.print', null, ACTIONS[action]));
      // Two labels for each. Tools have numbers, one is enough.
      for (let at = 0; at < (tool ? 1 : 2); at++) {
        const element = h('span.slot');
        let off: (() => void) | null = null;
        this.#desk.finger.can(element, `${ACTIONS[action]}, ${at === 0 ? SETTINGS.keys.first : SETTINGS.keys.second}`, {
          pick: () => void this.#rebind(action, at, element),
          hot: (on) => {
            off?.();
            off = on ? mark(this.#desk, element, 'under', 'pen', at + 3, 80) : null;
            this.#marked = on ? { action, at, element } : null;
          },
        });
        slots.push({ action, at, element });
        row.append(element);
      }
      block.append(row);
    }
    return block;
  }

  #marked: KeySlot | null = null;

  /** Takes the label off that is marked. */
  #unstick(): void {
    if (this.#marked === null || this.#waits) return;
    const { action, at, element } = this.#marked;
    const binding = this.#options.bindings.keys(action)[at];
    if (binding === undefined) return;
    const result = this.#options.bindings.unbind(action, binding);
    if (!result.ok) return this.#say(SETTINGS.keys.last);
    this.#desk.sound('tape.peel', element, 0.4);
    this.#say(SETTINGS.keys.how, false);
    this.#show();
  }

  async #rebind(action: Action, at: number, element: HTMLElement): Promise<void> {
    if (this.#waits) return;
    this.#waits = true;
    const { bindings, input } = this.#options;
    const { finger, motion } = this.#desk;
    const { press, esc, clash, reserved, last, unknown, how } = SETTINGS.keys;
    const old = bindings.keys(action)[at];
    this.#desk.sound('tape.peel', element, 0.4);
    element.replaceChildren(h('span.press.typed', null, press));
    this.#say(`${press}. ${esc}.`, false);
    await finger.up();
    // Nothing here may take what comes now, and clicks have to reach the picture, where `Input` listens.
    finger.waiting = true;
    this.#desk.root.classList.add('waiting');
    const binding = await input.nextKey();
    finger.waiting = false;
    this.#desk.root.classList.remove('waiting');
    this.#waits = false;
    if (!this.element.isConnected) return;
    if (binding === null) {
      this.#say(how, false);
      return this.#show();
    }
    const result = old === undefined ? bindings.bind(action, binding) : bindings.replace(action, old, binding);
    this.#show();
    if (!result.ok) return this.#say({ 'reserved': reserved, 'last key': last, 'unknown key': unknown }[result.why]);
    this.#desk.sound('tape.stick', element, 0.5);
    const tape = element.querySelector<HTMLElement>('.tape');
    if (tape !== null) motion.run(tape, 'stick', 90, drops, (t) => { tape.style.scale = String(1.25 - 0.25 * t); });
    const others = result.conflicts.flatMap(({ actions }) => actions).filter((other) => other !== action);
    if (others.length === 0) this.#say(how, false);
    else this.#say(clash(this.#label(binding), others.map((other) => ACTIONS[other])));
  }

  /** Everything on this page as it came. */
  #usual(): void {
    const { game, controls, bindings } = this.#options;
    if (this.#tab === 'keys') bindings.reset();
    else {
      for (const row of this.#page.querySelectorAll<HTMLElement>('.set')) {
        const name = row.dataset.name!;
        if (name in DEFAULTS) Object.assign(game, { [name]: DEFAULTS[name as keyof GameSettings] });
        if (name in DEFAULT_SETTINGS) Object.assign(controls, { [name]: DEFAULT_SETTINGS[name as keyof ControlSettings] });
      }
      this.#options.changed('controls');
      this.#options.changed('game');
    }
    this.#desk.sound('paper.slide', this.#chart.element, 0.2);
    this.#show();
  }

  /** The browser has left full screen by itself, or the like. */
  refresh(): void {
    this.#show();
  }

  close(): void {
    if (this.#waits) return;
    this.#let();
    this.element.classList.add('answered');
    this.#chart.away('above', () => this.element.remove());
    this.#options.closed();
  }
}
