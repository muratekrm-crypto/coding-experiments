/** Beats of the director as somebody would tell them who stood there: what one sees between what is said. */
import { ACTS } from '../../src/content/story/index.ts';
import type { ActId } from '../../src/content/story/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { PersonId } from '../../src/sim/index.ts';
import type { Beat, Speech } from '../../src/story/index.ts';

/** Those the reader has met. For everybody else there is a name, and no guess. */
const HE: ReadonlySet<PersonId> = new Set(['sabri', 'hayri', 'fikret', 'seref', 'cengiz']);
/** Seconds before the same movement is worth a sentence again. */
const AGAIN = 400;
/** And before it is worth one in other words. */
const SOON = 45;
export const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export class Teller {
  /** Whom the last sentence was about, and how often each act has been told. */
  #last: PersonId | null = null;
  readonly #count: Record<string, number>;
  readonly #name: (who: PersonId) => string;
  /** "Şeref, from the tea house", once, and nothing after that. */
  readonly #first: (who: PersonId) => string;

  constructor(name: (who: PersonId) => string, first: (who: PersonId) => string, count: Record<string, number>) {
    this.#name = name;
    this.#first = first;
    this.#count = count;
  }

  /** What one sees. Something done twice is told in other words. */
  act(who: PersonId, does: ActId, owner: PersonId | null, at: number, asked = false): string {
    const { sees, row, pose } = ACTS[does];
    // Somebody sits. One says so once.
    if (pose === true && !asked && (this.#count[does] ?? 0) > 0) return '';
    const told = `did ${does}`;
    if (!asked && at - (this.#count[told] ?? -Infinity) < SOON) return '';
    this.#count[told] = at;
    const n = this.#count[does] = (this.#count[does] ?? 0) + 1;
    const text = row === undefined ? sees[(n - 1) % sees.length]! : named(SCENES[row].note);
    const same = this.#last === who && HE.has(who);
    this.#last = who;
    return cap(text.replaceAll("{who}'s", same ? 'his' : `${this.#name(who)}'s`).replace('{who}', () => (same ? 'he' : HE.has(who) ? this.#first(who) : this.#name(who))).replaceAll('{who}', HE.has(who) ? 'he' : this.#name(who))
      .replaceAll('{owner}', owner === null ? 'the customer' : this.#name(owner)).replace(/([.!?] )he\b/g, '$1He'));
  }

  line({ who, how, bubbles, mood, seen, since }: Speech, acted: Beat | null): string[] {
    const name = this.#name(who);
    const said = bubbles.join(' … ');
    this.#last = who;
    // What the rules see somebody do, and what one has just seen him do, is one and the same.
    const same = acted?.type === 'act' && acted.who === who && acted.at === since;
    const again = seen !== undefined && since - (this.#count[`at ${seen}`] ?? -Infinity) < AGAIN;
    if (seen !== undefined) this.#count[`at ${seen}`] = since;
    return [
      ...(seen === undefined || same || again ? [] : [cap(seen)]),
      ...(bubbles.length === 0 ? [] : [how === 'chalk' ? `On the floor, in chalk: ${said}` : `${cap(name)}${mood === 'plain' || mood === 'loud' ? '' : `, ${ADVERB[mood]}`}: "${said}"`]),
    ];
  }

  /** Something of yours stands between them, so the next one needs a name again. */
  turn(): void { this.#last = null; }
}

const ADVERB = { warm: 'warmly', cross: 'crossly', sad: 'sadly', sly: 'slyly', quiet: 'quietly' } as const;

/** Notes in the stock begin with "He", and so does what somebody has just been seen doing. */
const named = (note: string): string => note.replace(/^He /, '{who} ');

export const isFunny = (beat: Beat): boolean => (beat.type === 'act' ? ACTS[beat.does].funny === true : false);
