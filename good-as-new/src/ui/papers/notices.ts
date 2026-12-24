/**
 * What the saving has to say, on a slip from the till. An `aside` goes away by itself. A `warn`
 * stays until somebody has read it. What is wrong for good stays pinned to the shutter; see `pause.ts`.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { NOTICE } from '../../content/ui.ts';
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
  /** Seconds it still lies there, or null until it is read. */
  left: number | null;
}

export class Notices {
  readonly #desk: Desk;
  readonly #pile: HTMLElement;
  #slips: Slip[] = [];
  #waiting: { said: Said; actions: readonly NoticeAction[]; last: string }[] = [];

  constructor(desk: Desk) {
    this.#desk = desk;
    this.#pile = h('div.notices', { 'aria-live': 'assertive' });
    desk.front.append(this.#pile);
    desk.finger.always = this.#pile;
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
    const slip: Slip = { said, paper, left: warn ? null : readingTime(said.text) + 1.5 };
    if (warn) {
      const row = h('p.answers');
      for (const [i, { text, do: work }] of [...actions, { text: last, do: () => {} }].entries()) {
        const answer = h('span.pencil.answer', null, h('span', null, text));
        choosable(desk, answer, text, () => {
          this.take(slip);
          work();
        }, { on: answer.firstChild as HTMLElement, tool: 'pen', seed: i + 60 });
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

  /** Reads the newest one that is still waiting for it. False if there is none. */
  read(): boolean {
    const slip = this.#slips.findLast(({ left }) => left === null);
    if (slip !== undefined) this.take(slip);
    return slip !== undefined;
  }

  frame(dt: number): void {
    for (const slip of this.#slips) {
      if (slip.left === null) continue;
      slip.left -= dt;
      if (slip.left <= 0) this.take(slip);
    }
  }
}
