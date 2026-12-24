/**
 * What the saving has to say, on a slip from the till. An `aside` goes away by itself. A `warn`
 * stays until somebody has read it. What is wrong for good stays pinned to the shutter; see `pause.ts`.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { KEYS, NOTICE } from '../../content/ui.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { dice, seedOf } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import { choosable } from './marks.ts';
import { readingTime } from './subtitles.ts';

export interface Said {
  code: string;
  level: 'aside' | 'warn';
  text: string;
}

export interface NoticeAction {
  text: string;
  do(): void;
}

/** More than three at once would be a wall. The rest waits. */
const MOST = 3;

interface Slip {
  said: Said;
  paper: Paper;
  /** What can be answered, from left to right. The last one only takes the slip away. */
  answers: readonly HTMLElement[];
  /** Seconds it still lies there, or null until it is read. */
  left: number | null;
}

export class Notices {
  readonly #desk: Desk;
  readonly #pile: HTMLElement;
  #slips: Slip[] = [];
  #waiting: { said: Said; actions: readonly NoticeAction[]; last: string }[] = [];
  /** The keys are typed over the answers. */
  #keys = false;

  constructor(desk: Desk) {
    this.#desk = desk;
    this.#pile = h('div.notices', { 'aria-live': 'assertive' });
    desk.front.append(this.#pile);
    desk.finger.always.add(this.#pile);
    desk.finger.answer = (which) => {
      const answers = this.#slips.findLast(({ left }) => left === null)?.answers;
      const one = which === 'first' ? answers?.[0] : answers?.at(-1);
      if (one === undefined) return false;
      desk.sound('pencil.mark', one, 0.3);
      desk.finger.choose(one);
      return true;
    };
  }

  get shown(): readonly Said[] {
    return this.#slips.map(({ said }) => said);
  }

  get waiting(): number {
    return this.#waiting.length;
  }

  /** `last` is the answer that does nothing but take the slip away. */
  tell(said: Said, actions: readonly NoticeAction[] = [], last: string = NOTICE.read): void {
    // The same thing said again is the same slip, for a little longer.
    const same = this.#slips.find((slip) => slip.said.code === said.code && slip.said.text === said.text);
    if (same !== undefined) {
      if (same.left !== null) same.left = Math.max(same.left, readingTime(said.text) + 1);
      return;
    }
    if (this.#waiting.some((other) => other.said.text === said.text)) return;
    if (this.#slips.length >= MOST) {
      this.#waiting.push({ said, actions, last });
      return;
    }
    const desk = this.#desk;
    const warn = said.level === 'warn';
    const seed = seedOf(said.text);
    const paper = new Paper(desk, {
      name: `slip notice ${said.level}`, layer: this.#pile, turn: dice(seed)() * 2 - 1, sound: 'paper.slide', weight: warn ? 0.5 : 0.25,
      sheet: {
        colour: stock(warn ? 'copy' : 'till'), seed, edges: { top: 'teeth', bottom: 'teeth' }, lift: 0.9,
        print(pen, width, height, unit) {
          if (!warn) return;
          pen.strokeStyle = clear(hex('red'), 0.9);
          const line = dice(3);
          printLine(pen, 0, 11 * unit, width, 11 * unit, 2.4 * unit, line);
          printLine(pen, 0, height - 11 * unit, width, height - 11 * unit, 2.4 * unit, line);
        },
      },
    });
    paper.text.append(h('p.typed', null, said.text));
    const answers: HTMLElement[] = [];
    const slip: Slip = { said, paper, answers, left: warn ? null : readingTime(said.text) + 1.5 };
    if (warn) {
      const row = h('p.answers');
      const all = [...actions, { text: last, do: () => {} }];
      for (const [i, { text, do: work }] of all.entries()) {
        const words = h('span', null, text);
        // Typed above it is the key that says so, for as long as the mouse turns the head.
        const key = i === 0 ? 'Enter' : i === all.length - 1 ? KEYS.Backspace! : null;
        const answer = h('span.pencil.answer', null, ...(key === null ? [] : [h('span.typed.with', { 'aria-hidden': 'true' }, key)]), words);
        choosable(desk, answer, text, () => {
          this.take(slip);
          work();
        }, { on: words, tool: 'pen', seed: i + 60 });
        answers.push(answer);
        row.append(answer);
      }
      paper.text.append(row);
    }
    this.#slips.push(slip);
    paper.lay('right');
  }

  /** Read, or no longer true. */
  take(slip: Slip | string): void {
    for (const one of this.#slips.filter((other) => (typeof slip === 'string' ? other.said.code === slip : other === slip))) {
      this.#slips = this.#slips.filter((other) => other !== one);
      this.#desk.sound('paper.crumple', one.paper.element, 0.3);
      one.paper.away('right');
    }
    const next = this.#waiting.shift();
    if (next !== undefined) this.tell(next.said, next.actions, next.last);
  }

  frame(dt: number): void {
    const keys = this.#desk.finger.away;
    if (keys !== this.#keys) {
      this.#keys = keys;
      this.#pile.classList.toggle('with-keys', keys);
      // The keys take a line of their own, so the paper is cut again.
      for (const { paper, answers } of this.#slips) if (answers.length > 0) paper.draw();
    }
    for (const slip of this.#slips) {
      if (slip.left === null) continue;
      slip.left -= dt;
      if (slip.left <= 0) this.take(slip);
    }
  }
}
