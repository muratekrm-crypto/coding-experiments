/**
 * The drawer with the saved games: three folders of yours and the one the game keeps by itself. They
 * stand in it one behind the other, and the chosen one is pulled up, with what can be done with it
 * written on its lower half. What is wrong with a folder can be seen from across the room, and none
 * looks lost that isn't: a sealed one is sealed, a stuck one comes out only half way.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import type { Entry, Slot } from '../../app/save.ts';
import { DRAWER, lira, moment } from '../../content/ui.ts';
import { clear, hex, mix, stock } from '../look/colours.ts';
import { between, dice, wander } from '../look/dice.ts';
import type { Dice } from '../look/dice.ts';
import { printLine, teaRing } from '../look/sheet.ts';
import type { Pen, SheetSpec } from '../look/sheet.ts';
import { lands } from '../motion.ts';
import { copyOut } from '../papers/copied.ts';
import { choosable } from '../papers/marks.ts';
import { folderName, keepIn, openFolder, pasteInto, throwAway } from '../saving.ts';
import type { Asks, SavesLike } from '../saving.ts';

export interface DrawerOptions {
  saves: SavesLike;
  asks: Asks;
  /** Whether a game is running that could be put into a folder. */
  playing: boolean;
  /** A folder has been opened; the drawer has gone. */
  opened(slot: Slot): void;
  closed(): void;
}

/** Boards of oak, or the dark behind them. */
function plank(pen: Pen, x: number, y: number, width: number, height: number, unit: number, roll: Dice): void {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, width, height);
  pen.clip();
  pen.fillStyle = mix(hex('oak'), hex('brown'), 0.35);
  pen.fillRect(x, y, width, height);
  for (let i = 0; i < 40; i++) {
    pen.strokeStyle = clear(hex('walnut'), between(roll, 0.06, 0.3));
    pen.lineWidth = between(roll, 0.4, 1.8) * unit;
    const at = y + roll() * height;
    const bend = () => at + between(roll, -7, 7) * unit;
    pen.beginPath();
    pen.moveTo(x, at);
    pen.bezierCurveTo(x + width * 0.3, bend(), x + width * 0.6, bend(), x + width, at + between(roll, -3, 3) * unit);
    pen.stroke();
  }
  pen.restore();
}

/** What one sees behind the folders: the far board, the sides that run towards it, and the dark. */
function inside(pen: Pen, width: number, height: number, unit: number): void {
  const roll = dice(31);
  const far = 34 * unit;
  pen.fillStyle = mix(hex('walnut'), hex('soot'), 0.6);
  pen.fillRect(0, 0, width, height);
  plank(pen, far, 0, width - far * 2, 20 * unit, unit, roll);
  for (const [outer, inner] of [[0, far], [width, width - far]] as const) {
    pen.save();
    pen.beginPath();
    pen.moveTo(inner, 0);
    pen.lineTo(outer, 34 * unit);
    pen.lineTo(outer, height);
    pen.lineTo(inner, height);
    pen.closePath();
    pen.clip();
    plank(pen, Math.min(outer, inner), 0, far, height, unit, roll);
    const deep = pen.createLinearGradient(outer, 0, inner, 0);
    deep.addColorStop(0, clear(hex('soot'), 0.25));
    deep.addColorStop(1, clear(hex('soot'), 0.72));
    pen.fillStyle = deep;
    pen.fillRect(Math.min(outer, inner), 0, far, height);
    pen.restore();
  }
  const falls = pen.createLinearGradient(0, 20 * unit, 0, 90 * unit);
  falls.addColorStop(0, clear(hex('soot'), 0.2));
  falls.addColorStop(1, clear(hex('soot'), 0.7));
  pen.fillStyle = falls;
  pen.fillRect(far, 20 * unit, width - far * 2, height);
}

/** The board one pulls at, with a handle worn bright in the middle. */
function board(pen: Pen, width: number, height: number, unit: number): void {
  const roll = dice(32);
  plank(pen, 0, 0, width, height, unit, roll);
  // The edge on top catches the light, and hands have darkened the wood round the handle.
  pen.fillStyle = clear(hex('cream'), 0.28);
  pen.fillRect(0, 0, width, 3 * unit);
  pen.fillStyle = clear(hex('soot'), 0.32);
  pen.fillRect(0, 15 * unit, width, 1.6 * unit);
  const [x, y] = [width / 2, 98 * unit];
  const hands = pen.createRadialGradient(x, y, 0, x, y, 210 * unit);
  hands.addColorStop(0, clear(hex('soot'), 0.42));
  hands.addColorStop(1, clear(hex('soot'), 0));
  pen.fillStyle = hands;
  pen.fillRect(0, 0, width, height);
  for (const at of [x - 78 * unit, x + 78 * unit]) {
    pen.fillStyle = hex('iron');
    pen.beginPath();
    pen.arc(at, y, 8 * unit, 0, Math.PI * 2);
    pen.fill();
  }
  const bow = (colour: string, wide: number, down: number) => {
    pen.strokeStyle = colour;
    pen.lineWidth = wide * unit;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(x - 78 * unit, y + down * unit);
    pen.bezierCurveTo(x - 70 * unit, y + (22 + down) * unit, x + 70 * unit, y + (22 + down) * unit, x + 78 * unit, y + down * unit);
    pen.stroke();
  };
  bow(clear(hex('soot'), 0.55), 9, 5);
  bow(hex('steel'), 8, 0);
  bow(clear(hex('white'), 0.55), 2, -2);
}

const AT = { auto: 0, 1: 1, 2: 2, 3: 3 } as const;

/** What a folder looks like, by what is the matter with it. */
function cover({ slot, is }: Entry): SheetSpec {
  const own = slot === 'auto';
  const seed = 300 + AT[slot];
  const colour = own ? mix(hex('sanayi_blue'), stock('form'), 0.62) : mix(stock('manila'), hex('mustard'), 0.13);
  if (is === 'newer') {
    return {
      colour: mix(hex('brown'), stock('manila'), 0.62), seed, body: 'card', lift: 1.1,
      over(pen, width, _height, unit) {
        // An envelope: its flap, and red tape across it.
        const line = dice(seed);
        pen.strokeStyle = clear(hex('walnut'), 0.55);
        printLine(pen, 0, 0, width / 2, 104 * unit, 1.3 * unit, line);
        printLine(pen, width / 2, 104 * unit, width, 0, 1.3 * unit, line);
        pen.fillStyle = clear(hex('red'), 0.92);
        pen.save();
        pen.translate(width / 2, 101 * unit);
        pen.rotate(0.05);
        pen.fillRect(-width * 0.6, -12 * unit, width * 1.2, 24 * unit);
        pen.fillStyle = clear(hex('white'), 0.14);
        pen.fillRect(-width * 0.6, -9 * unit, width * 1.2, 4 * unit);
        pen.restore();
      },
    };
  }
  return {
    colour: is === 'empty' ? mix(colour, hex('walnut'), 0.12) : colour, seed, body: 'card', lift: is === 'empty' ? 0.35 : 1.25,
    print(pen, width, _height, unit) {
      if (is === 'empty') {
        // Where a photo was, the card has kept its colour, and the clip has left its rust.
        pen.fillStyle = clear(hex('cream'), 0.3);
        pen.fillRect(26 * unit, 22 * unit, width - 52 * unit, 148 * unit);
        pen.strokeStyle = clear(hex('rust'), 0.55);
        pen.lineWidth = 1.8 * unit;
        pen.strokeRect(38 * unit, 12 * unit, 8 * unit, 30 * unit);
      }
      if (is === 'damaged') {
        const roll = dice(66);
        const tea = mix(hex('tea'), hex('walnut'), 0.5);
        // It ran down from the top and dried from the outside in, more than once.
        for (const [x, y, r, dark] of [[0.42, 34, 122, 0.2], [0.36, 44, 95, 0.16], [0.8, 12, 62, 0.2]] as const) {
          const shore = wander(roll, 1);
          // Asked for along a ring, so that the end meets the beginning.
          const far = (a: number) => r * unit * (1 + 0.15 * (shore(10 + 1.7 * Math.cos(a)) + shore(20 + 1.7 * Math.sin(a))) + 0.03 * shore(40 + 6 * Math.cos(a) + 4 * Math.sin(2 * a)));
          pen.beginPath();
          for (let a = 0; a < Math.PI * 2; a += 0.07) {
            pen.lineTo(x * width + Math.cos(a) * far(a), y * unit + Math.sin(a) * far(a));
          }
          pen.closePath();
          pen.fillStyle = clear(tea, dark);
          pen.fill();
          pen.strokeStyle = clear(tea, 0.3);
          pen.lineWidth = 1.7 * unit;
          pen.stroke();
        }
        teaRing(pen, width * 0.72, 108 * unit, 34 * unit, roll);
      }
    },
  };
}

function clip(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'clip');
  svg.setAttribute('viewBox', '0 0 20 52');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<path d="M5 18V42q0 6 5 6t5-6V10q0-7-6-7T3 10v27" class="under"/><path d="M5 18V42q0 6 5 6t5-6V10q0-7-6-7T3 10v27"/>';
  return svg;
}

interface Doing {
  text: string;
  do(): unknown;
}

/** How far a folder comes up when it is pulled, in units. One that sticks comes only half way. */
const RISE = 250;
const STUCK = 118;

interface Folder {
  entry: Entry;
  paper: Paper;
  head: HTMLElement;
  /** Where the things are written that can be done with it. */
  doing: HTMLElement;
  up: number;
}

export class DrawerScreen {
  readonly element = h('div.screen.drawer');
  readonly #desk: Desk;
  readonly #options: DrawerOptions;
  readonly #box: Paper;
  readonly #row = h('div.row');
  readonly #back: Paper;
  readonly #front: Paper;
  readonly #strips: Paper[] = [];
  readonly #let: () => void;
  #folders: Folder[] = [];
  #chosen: Slot = 'auto';
  #busy = false;
  #shut = false;

  constructor(desk: Desk, options: DrawerOptions) {
    this.#desk = desk;
    this.#options = options;
    this.element.setAttribute('aria-label', DRAWER.title);
    this.element.append(h('div.veil'));
    desk.screens.append(this.element);
    this.#box = new Paper(desk, { name: 'chest', layer: this.element, sheet: null, sound: 'drawer.open', weight: 0.8 });
    this.#back = new Paper(desk, { name: 'inside', layer: this.#box.text, sheet: { colour: hex('walnut'), seed: 2, lift: 1.2, print: inside } });
    this.#front = new Paper(desk, { name: 'front', layer: this.#box.text, sheet: { colour: hex('oak'), seed: 3, lift: 1.4, print: board } });
    this.#box.lay('below');
    this.#back.set();
    this.#box.text.append(this.#row, h('p.wait.chalk', null, DRAWER.wait));
    this.#front.text.append(h('p.label.print', null, DRAWER.title));
    this.#front.set();
    if (options.playing) this.#strip('left', DRAWER.copyNow, () => void this.copy('now'));
    this.#strip('right', DRAWER.shut, () => this.close());
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: true, back: () => this.close() });
    void this.refresh();
  }

  /** Masking tape on the front, with what belongs to the drawer and not to a folder. */
  #strip(side: 'left' | 'right', text: string, work: () => void): void {
    const strip = new Paper(this.#desk, {
      name: `strip-${side}`, layer: this.#front.text, turn: side === 'left' ? -1.1 : 1.4,
      sheet: { colour: stock('copy'), seed: side === 'left' ? 83 : 84, edges: { left: 'torn', right: 'torn' }, lift: 0.3 },
    });
    const line = h('p.pencil', null, h('span', null, text));
    choosable(this.#desk, line, text, work, { on: line.firstChild as HTMLElement, tool: 'pen', seed: text.length });
    strip.text.append(line);
    strip.set();
    this.#strips.push(strip);
  }

  get chosen(): Slot {
    return this.#chosen;
  }

  /** Looks into the drawer again, for example after something was saved. */
  async refresh(): Promise<void> {
    const entries = await this.#options.saves.list();
    if (this.#shut) return;
    this.element.classList.add('open');
    const first = this.#folders.length === 0;
    // A folder that was up stays up while its content changes.
    const up = new Map(this.#folders.map((folder) => [folder.entry.slot, folder.up]));
    for (const { paper } of this.#folders) paper.remove();
    this.#folders = entries.map((entry) => this.#folder(entry, up.get(entry.slot) ?? 0));
    if (first) {
      const held = entries.filter(({ save }) => save !== null).sort((a, b) => b.save!.at - a.save!.at)[0];
      this.#chosen = held?.slot ?? '1';
    }
    this.#choose(this.#chosen, first);
    if (first && this.#desk.finger.byKey) this.#toFolder();
  }

  #folder(entry: Entry, up: number): Folder {
    const { slot, is, save, spare } = entry;
    const paper = new Paper(this.#desk, { name: `folder ${is} f${slot}`, layer: this.#row, turn: [-0.9, 0.7, -0.4, 1.1][AT[slot]]!, sheet: cover(entry) });
    const name = h('p.name', null, h('span.pencil', null, folderName(slot)));
    const head = h('div.head', null, name);
    const lines: HTMLElement[] = [];
    if (save !== null && is === 'held') {
      const photo = h('div.photo');
      if (save.picture !== null) {
        const image = document.createElement('img');
        image.alt = '';
        image.src = save.picture;
        photo.append(image);
      } else photo.append(h('span.pencil', null, DRAWER.noPicture));
      head.append(photo, clip());
      lines.push(h('p.pencil.when', null, moment(save)));
      if (save.money !== null) lines.push(h('p.pencil.money', null, h('small.print', null, DRAWER.money), ` ${lira(save.money)}`));
    }
    const say = (first: string, second: string) => lines.push(h('p.pencil.what', null, first), h('p.pencil.more', null, second));
    if (is === 'empty') lines.push(h('p.pencil.what', null, DRAWER.empty));
    if (is === 'damaged') say(DRAWER.damaged, spare === null ? DRAWER.damagedNone : DRAWER.damagedSpare(moment(spare)));
    if (is === 'newer') say(DRAWER.newer, DRAWER.newerSafe);
    if (is === 'unknown') say(DRAWER.unknown, DRAWER.unknownSafe);
    head.append(h('div.lines', null, ...lines));
    const doing = h('div.doing');
    paper.text.append(head, doing);
    const about = [folderName(slot), ...lines.map((line) => line.textContent)].join(', ');
    choosable(this.#desk, head, about, () => {
      this.#choose(slot, true);
      this.#toActions();
    }, { on: name.firstChild as HTMLElement, kind: 'under', tool: 'pen', seed: AT[slot] + 4, sound: 'paper.slide', role: 'radio' });
    paper.set();
    const folder = { entry, paper, head, doing, up };
    this.#lift(folder, up);
    return folder;
  }

  #lift(folder: Folder, up: number): void {
    folder.up = up;
    // What sticks comes out crooked.
    folder.paper.pose(0, -up * folder.paper.unit, folder.entry.is === 'unknown' ? (up / STUCK) * 2.6 : 0);
  }

  /** Pulls a folder up and lets the others down. */
  #choose(slot: Slot, sounds: boolean): void {
    const before = this.#chosen;
    this.#chosen = slot;
    for (const folder of this.#folders) {
      const { entry, paper, head, doing, up } = folder;
      const on = entry.slot === slot;
      paper.element.classList.toggle('chosen', on);
      head.setAttribute('aria-checked', String(on));
      if (!on) doing.replaceChildren();
      const goal = !on ? 0 : entry.is === 'unknown' ? STUCK : RISE;
      if (goal !== up) this.#desk.motion.run(paper, 'pose', 140, lands, (t) => this.#lift(folder, up + (goal - up) * t));
    }
    if (sounds && before !== slot) this.#desk.sound(this.#at(slot).entry.is === 'unknown' ? 'drawer.stuck' : 'folder.lift', this.#at(slot).paper.element, 0.5);
    this.#list();
  }

  #at(slot: Slot): Folder {
    return this.#folders.find(({ entry }) => entry.slot === slot)!;
  }

  #toFolder(): void {
    this.#desk.finger.mark(this.#at(this.#chosen).head, true);
  }

  #toActions(): void {
    if (!this.#desk.finger.byKey) return;
    this.#desk.finger.mark(this.#desk.finger.choices([this.#at(this.#chosen).doing])[0] ?? null, true);
  }

  #list(said = ''): void {
    const { entry } = this.#at(this.#chosen);
    const { slot, is, spare } = entry;
    const { saves, asks, playing } = this.#options;
    const own = slot === 'auto';
    const doing: Doing[] = [];
    const open = (one: boolean) => async () => {
      if (await openFolder(saves, asks, slot, { spare: one, playing })) this.#leave(() => this.#options.opened(slot));
    };
    const keep = { text: DRAWER.keep, do: async () => (await keepIn(saves, asks, entry))?.ok === true && this.#done(DRAWER.kept, 'folder.drop') };
    const paste = { text: DRAWER.paste, do: () => this.#field(entry) };
    const copy = { text: DRAWER.copy, do: () => this.copy(slot) };
    const away = { text: DRAWER.away, do: async () => await throwAway(saves, asks, entry) && this.#done(DRAWER.thrown, 'paper.crumple') };
    if (is === 'held') doing.push({ text: DRAWER.open, do: open(false) });
    if (!own && playing && (is === 'held' || is === 'empty' || is === 'damaged')) doing.push(keep);
    if (spare !== null && (is === 'held' || is === 'damaged')) doing.push({ text: DRAWER.before(moment(spare)), do: open(true) });
    if (is === 'held') doing.push(copy);
    if (!own && (is === 'held' || is === 'empty')) doing.push(paste);
    if (is === 'unknown') doing.push({ text: DRAWER.again, do: () => this.#again() });
    if (is === 'held' || is === 'damaged' || is === 'newer') doing.push(away);
    this.#write(...doing.map((one) => this.#line(one)), h('p.typed.said', { 'aria-live': 'polite' }, said));
  }

  /** On the lower half of the folder that is up. */
  #write(...lines: HTMLElement[]): void {
    const { paper, doing } = this.#at(this.#chosen);
    doing.replaceChildren(...lines);
    paper.draw();
  }

  #line({ text, do: work }: Doing, always = false): HTMLElement {
    const line = h('p.pencil.do', null, h('span', null, text));
    return choosable(this.#desk, line, text, () => {
      if (always) return void work();
      // One thing after the other: storage takes its time.
      if (this.#busy) return;
      this.#busy = true;
      void Promise.resolve(work()).finally(() => { this.#busy = false; });
    }, { on: line.firstChild as HTMLElement, tool: 'pen', seed: text.length });
  }

  async #done(text: string, sound: 'folder.drop' | 'paper.crumple'): Promise<void> {
    this.#desk.sound(sound, this.#at(this.#chosen).paper.element, 0.5);
    await this.refresh();
    if (this.#shut) return;
    this.#list(text);
    this.#toActions();
  }

  async #again(): Promise<void> {
    this.#desk.sound('drawer.stuck', this.#box.element, 0.6);
    this.#write(h('p.pencil.do', null, DRAWER.wait));
    await this.refresh();
    if (!this.#shut) this.#toActions();
  }

  async copy(what: Slot | 'now'): Promise<void> {
    const works = await copyOut(this.#desk, this.#options.saves, what);
    if (this.#shut) return;
    if (works) this.#desk.sound('paper.slide', this.#at(this.#chosen).paper.element, 0.4);
    this.#list(works ? DRAWER.copied : '');
    this.#toActions();
  }

  #field(entry: Entry): void {
    const field = document.createElement('textarea');
    field.className = 'typed';
    field.spellcheck = false;
    field.placeholder = DRAWER.pasteHint;
    field.dataset.rule = 'box';
    const title = DRAWER.pasteTitle(folderName(entry.slot));
    field.setAttribute('aria-label', title);
    const put = async () => {
      const { saves, asks } = this.#options;
      if (field.value.trim() === '') return field.focus();
      if ((await pasteInto(saves, asks, entry, field.value))?.ok === true) await this.#done(DRAWER.pasted, 'folder.drop');
    };
    this.#write(
      h('p.pencil.title', null, title), field, this.#line({ text: DRAWER.pasteDo, do: put }),
      this.#line({ text: DRAWER.leaveIt, do: () => { this.#list(); this.#toActions(); } }, true),
    );
    this.#desk.finger.mark(null);
    field.focus();
  }

  #leave(done: () => void): void {
    if (this.#shut) return;
    this.#shut = true;
    this.#let();
    this.element.classList.add('answered');
    this.#desk.sound('drawer.shut', this.#box.element, 0.8);
    this.#box.away('below', () => {
      for (const paper of [...this.#folders.map((folder) => folder.paper), ...this.#strips, this.#front, this.#back]) paper.remove();
      this.element.remove();
    });
    done();
  }

  close(): void {
    this.#leave(() => this.#options.closed());
  }
}
