/** Beats of the director as somebody would tell them who stood there: what one sees between what is said. */
import { ACTS } from '../../src/content/story/index.ts';
import type { ActId } from '../../src/content/story/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { PersonId } from '../../src/sim/index.ts';
import type { Beat, Speech } from '../../src/story/index.ts';

/** Those the reader has met. For everybody else there is a name, and no guess. */
const HE: ReadonlySet<PersonId> = new Set(['sabri', 'hayri', 'fikret', 'seref', 'cengiz']);
/** Seconds before the same movement is worth one in other words. */
const SOON = 45;
/** Somebody asks what they are doing, and they are doing what has been told. */
const STILL = ['{who} is still at it.', '{who} has not finished with that yet.', '{who} is where {who} was a moment ago.', 'Nothing new about {who}.'] as const;
export const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export class Teller {
  /** Whom the last sentence was about, and how often each act has been told. */
  #last: PersonId | null = null;
  #day = 0;
  readonly #count: Record<string, number>;
  readonly #name: (who: PersonId) => string;
  /** "Şeref, from the tea house", once, and nothing after that. */
  readonly #first: (who: PersonId) => string;

  constructor(name: (who: PersonId) => string, first: (who: PersonId) => string, count: Record<string, number>) {
    this.#name = name;
    this.#first = first;
    this.#count = count;
  }

  /** The day the next sentences are about. What was told yesterday may be told again. */
  day(day: number): void { this.#day = day; }

  /** Whether that has been told today. From now on it has. */
  #known(text: string): boolean {
    const known = this.#count[`today ${text}`] === this.#day;
    this.#count[`today ${text}`] = this.#day;
    return known;
  }

  /** What one sees. Something done twice is told in other words, and where there are none it isn't told. */
  act(who: PersonId, does: ActId, owner: PersonId | null, at: number, asked = false): string {
    const { sees, row, pose } = ACTS[does];
    // Somebody sits. One says so once.
    if (pose === true && !asked && (this.#count[does] ?? 0) > 0) return '';
    const told = `did ${does}`;
    if (!asked && at - (this.#count[told] ?? -Infinity) < SOON) return '';
    this.#count[told] = at;
    const n = this.#count[does] = (this.#count[does] ?? 0) + 1;
    let text: string = row === undefined ? sees[(n - 1) % sees.length]! : named(SCENES[row].note);
    if (this.#known(text)) {
      if (!asked) return '';
      text = STILL[(this.#count['still'] = (this.#count['still'] ?? -1) + 1) % STILL.length]!;
    }
    const same = this.#last === who && HE.has(who);
    this.#last = who;
    return cap(text.replaceAll("{who}'s", same ? 'his' : `${this.#name(who)}'s`).replace('{who}', () => (same ? 'he' : HE.has(who) ? this.#first(who) : this.#name(who))).replaceAll('{who}', HE.has(who) ? 'he' : this.#name(who))
      .replaceAll('{owner}', owner === null ? 'the customer' : this.#name(owner)).replace(/([.!?] )(\p{Ll})/gu, (_, stop: string, first: string) => `${stop}${first.toUpperCase()}`));
  }

  line({ who, how, bubbles, mood, seen, since }: Speech, acted: Beat | null): string[] {
    const name = this.#name(who);
    const said = bubbles.join(' … ');
    this.#last = who;
    // What the rules see somebody do, and what one has just seen him do, is one and the same. How he stands there isn't.
    const same = acted?.type === 'act' && ACTS[acted.does].pose !== true && acted.who === who && acted.at === since;
    const again = seen !== undefined && this.#known(seen);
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
