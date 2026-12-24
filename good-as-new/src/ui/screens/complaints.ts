/**
 * Wishes and complaints: a printed form out of a pile of five hundred that were never ordered. One
 * writes on the front. On the back stands, typed, exactly what goes along: what the diary of the
 * shop has noticed about the computer. Copying takes both, and nothing is sent.
 */
import type { Here, Page, Smooth } from '../../app/diary.ts';
import { CARD, COMPLAINTS, moment } from '../../content/ui.ts';
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { ink, stock } from '../look/colours.ts';
import { drawing, pointer } from '../look/strokes.ts';
import { drops, steady } from '../motion.ts';
import { copyOut } from '../papers/copied.ts';
import { choosable } from '../papers/marks.ts';
import { stamp } from '../papers/stamp.ts';
import type { SavesLike } from '../saving.ts';

// ---------------------------------------------------------------------------------------------
// The words
// ---------------------------------------------------------------------------------------------

/** What stands on the back is never longer than this, so that together with a letter it stays readable in a chat. */
export const LINES = 44;
const PLACES = 7;
const NOTE_LINES = 8;

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const ms = (value: number): string => (value < 9.95 ? value.toFixed(1) : String(Math.round(value)));
const seconds = (value: number | null): string => (value === null ? '?' : (value / 1000).toFixed(1));
const rate = ({ middle }: Smooth): string => ms(1000 / middle);
const sides = ([width, height]: readonly [number, number]): string => `${width} × ${height}`;
const known = (value: string | number | null): string => String(value ?? COMPLAINTS.unknown);
const placeName = (place: string): string => COMPLAINTS.places[place] ?? COMPLAINTS.dock(place.replaceAll('_', ' '));

function stood(here: Here | null): string {
  if (here === null) return COMPLAINTS.nowhere;
  return COMPLAINTS.stood(placeName(here.place), moment(here), here.x.toFixed(2), here.z.toFixed(2), String(((Math.round(here.yaw) % 360) + 360) % 360));
}

/** The back of the form, line by line, with what matters most on top. Empty lines part what doesn't belong together. */
export function inWords(page: Page): string[] {
  const { all, computer, works, loading, settling, wrong, wrongElse, notes } = page;
  const lines = [
    COMPLAINTS.game(page.build, clock(page.played)),
    stood(page.here),
    all === null ? COMPLAINTS.unseen : COMPLAINTS.smooth(rate(all), ms(all.twentieth), ms(all.hundredth), ms(all.worst)),
    COMPLAINTS.ready(seconds(loading.title), seconds(loading.letters), seconds(loading.shaders)),
    COMPLAINTS.card(known(computer.card), computer.soft),
  ];
  if (page.places.length > 0 || settling !== null) {
    lines.push('', COMPLAINTS.byPlace);
    for (const at of page.places.slice(0, PLACES)) {
      lines.push(COMPLAINTS.at(placeName(at.place), at.quality, at.sharp, rate(at), ms(at.twentieth), ms(at.hundredth), ms(at.worst), at.long, clock(at.seconds)));
    }
    if (page.places.length > PLACES) lines.push(COMPLAINTS.elsewhere(page.places.length - PLACES));
    if (settling !== null) lines.push(COMPLAINTS.settling(rate(settling), ms(settling.worst), settling.long));
  }
  lines.push(
    '',
    COMPLAINTS.computer(known(computer.browser), known(computer.system), known(computer.cores), known(computer.memory)),
    COMPLAINTS.screen(sides(computer.window), String(Math.round(computer.density * 100) / 100), sides(computer.screen), known(computer.screenRate)),
    [COMPLAINTS.sound[works.sound], COMPLAINTS.lock[works.lock], COMPLAINTS.saves(works.trouble), COMPLAINTS.fullscreen[works.fullscreen], COMPLAINTS.lost(works.lost)].join(' '),
    '',
  );
  if (wrong.length === 0) lines.push(COMPLAINTS.fine);
  else {
    lines.push(COMPLAINTS.wrong, ...wrong.map(({ times, what, where }) => COMPLAINTS.fault(times, what, where)));
    if (wrongElse > 0) lines.push(COMPLAINTS.others(wrongElse));
  }
  if (notes.length === 0) lines.push(COMPLAINTS.idle);
  else {
    lines.push('', COMPLAINTS.done);
    const beside = Math.max(4, Math.ceil(notes.length / NOTE_LINES));
    for (let i = 0; i < notes.length; i += beside) lines.push(notes.slice(i, i + beside).map(({ at, text }) => `${clock(at)} ${text}`).join(' | '));
  }
  return lines;
}

/** Everything that is copied. */
export const asText = (written: string, back: readonly string[]): string =>
  [written.trim() === '' ? COMPLAINTS.blank : written.trim(), '', COMPLAINTS.divider, ...back].join('\n');

// ---------------------------------------------------------------------------------------------
// The paper
// ---------------------------------------------------------------------------------------------

export interface ComplaintsOptions {
  page: Page;
  /** What was written before. Changed in place, so that it is still there next time. */
  written: { text: string };
  closed(): void;
}

/** Ruled lines on the front, and how far they are apart on either side, in units. */
const RULED = 15;
const PITCH = { front: 28, back: 16 } as const;

/** Something longer than its paper. It moves by whole lines, so that what is written stays on what is printed. */
class Roll {
  readonly #of: HTMLElement;
  readonly #more = ([-1, 1] as const).map((way) => ({ way, mark: h(`span.more.${way < 0 ? 'above' : 'below'}`, null, drawing(pointer(20, way + 4), 'stroke pencil')) }));
  #line = 1;

  constructor(of: HTMLElement) {
    this.#of = of;
    of.after(...this.#more.map(({ mark }) => mark));
    of.addEventListener('scroll', () => this.shows());
  }

  /** `line` is the height of one, in whole pixels, or it would drift off the print after some time. */
  fit(line: number): void {
    this.#line = line;
    this.#of.parentElement!.style.setProperty('--line', `${line}px`);
    this.shows();
  }

  by(lines: number): void {
    this.#of.scrollTop = (Math.round(this.#of.scrollTop / this.#line) + lines) * this.#line;
  }

  get longer(): boolean {
    return this.#of.scrollHeight > this.#of.clientHeight + 2;
  }

  /** A small arrow in the margin where it goes on. */
  shows(): void {
    const { scrollTop, scrollHeight, clientHeight } = this.#of;
    for (const { way, mark } of this.#more) mark.hidden = way < 0 ? scrollTop < 2 : scrollTop + clientHeight > scrollHeight - 2;
  }
}

export class ComplaintsScreen {
  readonly element = h('div.screen.complaints');
  readonly #desk: Desk;
  readonly #options: ComplaintsOptions;
  readonly #back: readonly string[];
  readonly #paper: Paper;
  readonly #field = document.createElement('textarea');
  readonly #sides: Record<'front' | 'back', { page: HTMLElement; said: HTMLElement; roll: Roll }>;
  #stamp: HTMLElement | null = null;
  #turned = false;

  constructor(desk: Desk, options: ComplaintsOptions) {
    this.#desk = desk;
    this.#options = options;
    this.#back = inWords(options.page);
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', COMPLAINTS.title);
    desk.screens.append(this.element);
    this.#paper = new Paper(desk, {
      name: 'complaint', layer: this.element, turn: -0.6, sound: 'paper.lay', weight: 0.5,
      sheet: { colour: stock('copy'), seed: 207, lift: 1.5, rule: ink('ink'), holes: [{ x: 21, y: 262, r: 5 }, { x: 21, y: -262, r: 5 }], stains: [{ kind: 'fold-across', x: 0, y: 0.52 }] },
    });
    this.#sides = { front: this.#front(), back: this.#behind() };
    this.#sides.back.page.hidden = true;
    this.#paper.text.append(this.#sides.front.page, this.#sides.back.page);

    const plain = this.#paper.draw.bind(this.#paper);
    this.#paper.draw = () => {
      for (const side of ['front', 'back'] as const) this.#sides[side].roll.fit(Math.round(PITCH[side] * this.#paper.unit));
      plain();
    };
    this.#paper.lay('below');
    this.#paper.take({
      keys: 'screen', takesMouse: true, back: () => this.#shut(),
      key: ({ code }) => {
        const way = code === 'PageDown' ? 1 : code === 'PageUp' ? -1 : 0;
        this.#side.roll.by(way * 12);
        return way !== 0;
      },
    });
    this.#write();
  }

  get #side() {
    return this.#sides[this.#turned ? 'back' : 'front'];
  }

  #front(): { page: HTMLElement; said: HTMLElement; roll: Roll } {
    const { written } = this.#options;
    const field = this.#field;
    Object.assign(field, { className: 'pencil', spellcheck: false, value: written.text });
    field.setAttribute('aria-label', COMPLAINTS.please);
    field.addEventListener('input', () => {
      written.text = field.value;
      this.#sides.front.roll.shows();
      // What has been copied is not this any more.
      this.#says('');
    });
    const lines = h('div.ruled', null, ...Array.from({ length: RULED }, () => h('i', { rule: 'bottom dots' })), field);
    const roll = new Roll(field);
    field.addEventListener('wheel', (event) => {
      event.preventDefault();
      roll.by(Math.sign(event.deltaY) * 2);
    }, { passive: false });
    choosable(this.#desk, lines, COMPLAINTS.please, () => this.#write(), { kind: 'margin', tool: 'pen', seed: 8, role: 'group' });
    const { foot, said } = this.#foot([COMPLAINTS.turn, () => this.#turn()]);
    const page = h('div.side', null,
      h('header', { rule: 'bottom bold' },
        h('div', null, h('h2.print', null, COMPLAINTS.title), h('p.print', null, h('span', { lang: 'tr' }, COMPLAINTS.turkish), ` · ${COMPLAINTS.use}`)),
        h('p.typed.serial', null, COMPLAINTS.number)),
      h('p.marker.beside', null, COMPLAINTS.sabri),
      h('p.print.please', null, COMPLAINTS.please),
      lines,
      h('p.print.honest', null, h('b', null, COMPLAINTS.honest), ` ${COMPLAINTS.along}`),
      foot, h('p.print.printer', null, COMPLAINTS.printer));
    return { page, said, roll };
  }

  #behind(): { page: HTMLElement; said: HTMLElement; roll: Roll } {
    const text = h('div.typed.along', null, ...this.#back.map((line) => h('p', null, line === '' ? '\u00a0' : line)));
    const frame = h('div.typing', null, text);
    const roll = new Roll(text);
    const { foot, said } = this.#foot([COMPLAINTS.turnBack, () => this.#turn()]);
    const page = h('div.side', null,
      h('header', null, h('div', null, h('h2.typed', null, COMPLAINTS.back), h('p.typed', null, COMPLAINTS.backAbout))),
      frame, h('p.print.honest', null, h('b', null, COMPLAINTS.honest)), foot);
    return { page, said, roll };
  }

  /** What can be done with it, the same on both sides, and a place where it is said that it was done. */
  #foot([turn, over]: readonly [string, () => void]): { foot: HTMLElement; said: HTMLElement } {
    const line = (text: string, work: () => void, seed: number) => {
      const element = h('p.pencil.answer', null, h('span', null, text));
      return choosable(this.#desk, element, text, work, { on: element.firstChild as HTMLElement, tool: 'pen', seed });
    };
    const said = h('p.typed.said');
    said.setAttribute('role', 'status');
    return { said, foot: h('div.foot-of-form', null, line(COMPLAINTS.copy, () => void this.#copy(), 61), line(turn, over, 62), line(COMPLAINTS.shut, () => this.#shut(), 63), said) };
  }

  /** The pencil is on the paper, behind the last word. */
  #write(): void {
    this.#desk.finger.mark(this.#field.parentElement, this.#desk.finger.byKey);
    this.#field.focus({ preventScroll: true });
    this.#field.setSelectionRange(this.#field.value.length, this.#field.value.length);
    this.#field.scrollTop = this.#field.scrollHeight;
  }

  #turn(): void {
    const { motion, finger } = this.#desk;
    const { byKey } = finger;
    this.#turned = !this.#turned;
    this.#desk.sound('page.turn', this.#paper.element, 0.4);
    const show = () => {
      this.#sides.front.page.hidden = this.#turned;
      this.#sides.back.page.hidden = !this.#turned;
      this.#says('');
      this.#paper.draw();
      this.#reach();
      if (byKey) finger.mark(this.#side.page.querySelectorAll<HTMLElement>('.answer')[1]!, true);
    };
    let half = false;
    motion.run(this.#paper, 'turn', 170, steady, (t) => {
      if (!half && t >= 0.5) {
        half = true;
        show();
      }
      // Edgewise there is nothing to be seen of a sheet of paper.
      this.#paper.element.style.scale = `${Math.max(0.02, Math.abs(1 - 2 * t))} 1`;
    }, () => { this.#paper.element.style.scale = ''; });
  }

  /** A back that is longer than the paper can be moved with the wheel. Only then it is something to reach for. */
  #reach(): void {
    const { roll, page } = this.#sides.back;
    const frame = page.querySelector<HTMLElement>('.typing')!;
    if (!this.#turned || !roll.longer || 'pick' in frame.dataset) return;
    choosable(this.#desk, frame, COMPLAINTS.back, () => {}, { kind: 'margin', tool: 'pen', seed: 9, role: 'group', nudge: (by) => roll.by(-2 * by) });
  }

  async #copy(): Promise<void> {
    // `copyOut` was made for saved games. All it wants from them is one text.
    const one: Partial<SavesLike> = { export: () => Promise.resolve({ ok: true, text: asText(this.#options.written.text, this.#back) }) };
    if (await copyOut(this.#desk, one as SavesLike, 'now') && !this.#paper.gone) this.#says(COMPLAINTS.copied);
  }

  /** With a stamp, as everything that has been dealt with. */
  #says(text: string): void {
    for (const { said } of Object.values(this.#sides)) said.textContent = text;
    if (text === '') {
      this.#stamp?.remove();
      this.#stamp = null;
      return;
    }
    this.#desk.sound('stamp.down', this.#paper.element, 0.7);
    if (this.#stamp !== null) return;
    const mine = this.#stamp = stamp(CARD.stamp);
    this.#side.page.append(mine);
    this.#desk.motion.run(mine, 'stamp', 70, drops, (t) => Object.assign(mine.style, { visibility: 'visible', scale: String(1.5 - 0.5 * t), opacity: String(0.9 * t) }));
  }

  #shut(): void {
    if (this.#paper.gone) return;
    this.#field.blur();
    this.element.classList.add('answered');
    this.#paper.away('below', () => this.element.remove());
    this.#options.closed();
  }

  /** Without a word, when the screen it lies on goes. */
  remove(): void {
    this.#paper.remove();
    this.element.remove();
  }
}
