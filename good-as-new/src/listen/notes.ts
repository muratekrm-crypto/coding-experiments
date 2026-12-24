/** What whoever listens thinks of it: kept in the browser, and written out to be sent. */
import { MARKS, PAGE, SHELVES } from '../content/listen.ts';
import type { Lang, MarkId, Tape } from '../content/listen.ts';
import { codeOf } from './causes.ts';

export interface Note {
  mark: MarkId | null;
  line: string;
}

const PLACE = 'gan.listening-room';
const ORDER = ['wrong', 'nearly', 'right'] as const satisfies readonly MarkId[];

/** `belt_slack/clear`, or only `ratchet` for what has no versions. */
export const keyOf = (tape: Tape, choice: string): string => (choice ? `${codeOf(tape.id)}/${choice}` : codeOf(tape.id));

/** Every key there is, in the order of the shelves. */
export const KEYS: readonly string[] = SHELVES.flatMap(({ tapes }) => (tapes as readonly Tape[]).flatMap((tape) => tape.choices?.map(({ id }) => keyOf(tape, id)) ?? [keyOf(tape, '')]));

export class Notes {
  readonly #notes = new Map<string, Note>();
  readonly #heard = new Set<string>();

  constructor() {
    try {
      const kept = JSON.parse(localStorage.getItem(PLACE) ?? '{}') as { notes?: Record<string, Note>; heard?: string[] };
      for (const [key, { mark, line }] of Object.entries(kept.notes ?? {})) if (KEYS.includes(key)) this.#notes.set(key, { mark: mark !== null && mark in MARKS ? mark : null, line: String(line ?? '') });
      for (const key of kept.heard ?? []) if (KEYS.includes(key)) this.#heard.add(key);
    } catch {
      // Forbidden or damaged. Then the notes live as long as the page does.
    }
  }

  of(key: string): Note {
    return this.#notes.get(key) ?? { mark: null, line: '' };
  }

  get marked(): number { return this.#notes.size; }
  get heard(): number { return this.#heard.size; }
  wasHeard(key: string): boolean { return this.#heard.has(key); }

  hear(key: string): void {
    if (this.#heard.has(key)) return;
    this.#heard.add(key);
    this.#keep();
  }

  write(key: string, change: Partial<Note>): void {
    const note = { ...this.of(key), ...change };
    if (note.mark === null && note.line.trim() === '') this.#notes.delete(key);
    else this.#notes.set(key, note);
    this.#keep();
  }

  /** Short, and the worst first. What is right needs no more than its names. */
  text(lang: Lang): string {
    const lines = [`${PAGE.game[lang]} · ${PAGE.title[lang]} · ${PAGE.heard[lang]} ${this.#heard.size}/${KEYS.length}, ${PAGE.marked[lang]} ${this.#notes.size}`];
    for (const mark of [...ORDER, null]) {
      const blocks: string[] = [];
      for (const { name: shelf, tapes } of SHELVES) {
        const rows: string[] = [];
        for (const tape of tapes as readonly Tape[]) {
          for (const choice of tape.choices ?? [null]) {
            const key = keyOf(tape, choice?.id ?? '');
            const note = this.#notes.get(key);
            if (!note || note.mark !== mark) continue;
            const line = note.line.trim();
            rows.push(`- ${tape.name[lang]}${choice ? ` (${choice.name[lang]})` : ''} [${key}]${line ? `: ${line}` : ''}`);
          }
        }
        if (rows.length > 0) blocks.push(`${shelf[lang]}\n${rows.join('\n')}`);
      }
      if (blocks.length > 0) lines.push('', (mark === null ? PAGE.unmarked : MARKS[mark])[lang].toLocaleUpperCase(lang), ...blocks);
    }
    return lines.join('\n');
  }

  #keep(): void {
    try {
      localStorage.setItem(PLACE, JSON.stringify({ notes: Object.fromEntries(this.#notes), heard: [...this.#heard] }));
    } catch {
      // The notes are still here to be copied.
    }
  }
}
