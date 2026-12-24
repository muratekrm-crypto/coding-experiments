/**
 * Saying the same thing another way the next time. Every kind of sentence has a few shapes, and they
 * take turns, so nothing is ever said twice in a row alike. The word that counts (`faint`, `hot`,
 * `every second mark`) stays the same in all of them: one clue, one meaning.
 */
export type Turns = Record<string, number>;

/** A number for a text, the same today and tomorrow. */
export function hash(text: string): number {
  let sum = 2166136261;
  for (const letter of text) sum = Math.imul(sum ^ letter.codePointAt(0)!, 16777619) >>> 0;
  return sum;
}

/** Takes the next shape for this kind of sentence, and remembers in `turns` that it was used. */
export function vary(turns: Turns, seed: number, key: string, shapes: readonly string[]): string {
  const turn = turns[key] ?? 0;
  turns[key] = turn + 1;
  return shapes[(hash(`${seed} ${key}`) + turn) % shapes.length]!;
}

export const cap = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
export const lower = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

export function list(words: readonly string[], and = 'and'): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${and} ${words.at(-1)}`;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (n: number): string => NUMBERS[Math.round(n)] ?? `${Math.round(n)}`;
export const many = (n: number, thing: string): string => `${count(n)} ${thing}${Math.round(n) === 1 ? '' : 's'}`;

/** Sentences side by side. Empty ones are left out. */
export const together = (...sentences: readonly (string | false | null | undefined)[]): string =>
  sentences.filter((one): one is string => typeof one === 'string' && one !== '').join(' ');
