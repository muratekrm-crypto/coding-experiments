/**
 * Somebody has told you something: what Şeref brings with the tea, what is being said about you, a
 * thank you. It lies there as everything lies there that is said, and once it has been read nobody
 * talks into it for a second. In that second a corner of your filing card is laid beside it, with what
 * you could answer. It stops nothing: your hands may be in another car, and whoever says nothing
 * hasn't lied.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { KEYS } from '../../content/ui.ts';
import { mix, stock } from '../look/colours.ts';
import { choosable } from './marks.ts';
import type { Spoken, Subtitles } from './subtitles.ts';

export const QUIET = 1;
/** Seconds until they go on, if the game doesn't say it. */
const STAYS = 14;

export interface Heard<Id extends string> {
  spoken: Omit<Spoken, 'quiet' | 'ended'>;
  /** Two at most: Enter is the first and Backspace the last while the mouse turns the head. */
  answers: readonly { id: Id; text: string }[];
  /** Seconds it can be answered. `Infinity`: until the game calls `close`, because they are gone. */
  stays?: number;
}

interface Card {
  paper: Paper;
  left: number;
  answer(which: 'first' | 'last'): void;
  end(): void;
}

export class Nods {
  readonly #desk: Desk;
  readonly #subtitles: Subtitles;
  #card: Card | null = null;
  #keys = false;

  constructor(desk: Desk, subtitles: Subtitles) {
    this.#desk = desk;
    this.#subtitles = subtitles;
    const slips = desk.finger.answer;
    desk.finger.answer = (which) => {
      if (this.#card === null) return slips?.(which) ?? false;
      this.#card.answer(which);
      return true;
    };
  }

  /** Resolves with null if nobody has said anything. */
  hear<Id extends string>({ spoken, answers, stays = STAYS }: Heard<Id>): { answer: Promise<Id | null>; close(): void } {
    let settle!: (id: Id | null) => void;
    let over = false;
    let end = (id: Id | null) => {
      over = true;
      settle(id);
    };
    const answer = new Promise<Id | null>((resolve) => { settle = resolve; });
    this.#subtitles.say({
      ...spoken, quiet: QUIET,
      ended: () => {
        if (over) return;
        end = this.#lay(answers, stays, (id) => {
          over = true;
          settle(id);
        });
      },
    });
    return { answer, close: () => { if (!over) end(null); } };
  }

  #lay<Id extends string>(answers: Heard<Id>['answers'], stays: number, settle: (id: Id | null) => void): (id: Id | null) => void {
    // Two people at once: the first one goes on.
    this.#card?.end();
    const desk = this.#desk;
    const paper = new Paper(desk, {
      name: 'nod', turn: 2.2, sound: 'card.lay', weight: 0.2,
      sheet: { colour: mix(stock('manila'), stock('form'), 0.55), seed: 43, body: 'card', edges: { left: 'torn', top: 'torn' }, lift: 0.8 },
    });
    const end = (id: Id | null) => {
      if (paper.gone) return;
      desk.finger.always.delete(paper.element);
      if (this.#card === card) this.#card = null;
      paper.away('right');
      settle(id);
    };
    const row = answers.map(({ id, text }, i) => {
      const words = h('span.words', null, text);
      const line = h('p.pencil.answer', null, words, h('span.typed.with', { 'aria-hidden': 'true' }, i === 0 ? 'Enter' : KEYS.Backspace!));
      return choosable(desk, line, text, () => end(id), { on: words, seed: i + 33 });
    });
    paper.text.append(...row);
    const card: Card = {
      paper, left: stays,
      answer: (which) => end(answers.at(which === 'first' ? 0 : -1)!.id),
      end: () => end(null),
    };
    this.#card = card;
    paper.element.classList.toggle('with-keys', this.#keys);
    desk.finger.always.add(paper.element);
    paper.lay('right');
    return end;
  }

  frame(dt: number): void {
    const keys = this.#desk.finger.away;
    if (keys !== this.#keys) {
      this.#keys = keys;
      this.#card?.paper.element.classList.toggle('with-keys', keys);
      this.#card?.paper.draw();
    }
    if (this.#card === null) return;
    this.#card.left -= dt;
    if (this.#card.left <= 0) this.#card.end();
  }
}
