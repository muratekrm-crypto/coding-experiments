/**
 * "Good as New" in words: the whole loop of the game, played by typing. Every act goes through the
 * game's own commands, and what comes back is what somebody standing there would hear, see, feel and
 * smell. The shop never looks at a cause, at what is true about a job, or at what a hand keeps hidden.
 */
import { demirkuyu } from '../../src/content/people/index.ts';
import { page } from '../../src/content/words/index.ts';
import { createGame, loadGame, notes } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { Bench } from './bench.ts';
import type { Book } from './bench.ts';
import { deal } from './deal.ts';
import type { Deal } from './deal.ts';
import { Hands } from './hands.ts';
import { begin, distance, Line, plain, split } from './line.ts';
import { Which } from './names.ts';
import { News } from './news.ts';
import { pack, unpack } from './pack.ts';
import { RULES, Strange, Unclear } from './rules.ts';
import type { Rule, Shopful } from './rules.ts';
import { Senses } from './senses.ts';
import { Trying } from './tests.ts';
import { cap, list } from './vary.ts';
import { Visits } from './visit.ts';

/** Every first word that means something, for slips of the finger. */
const VERBS = [...new Set(RULES.flatMap(({ on }) => [...on.source.matchAll(/[a-z]{4,}/g)].map(([word]) => word)))];

const AGAIN = /^((do|try) (it|that) )?(again|once more|same again)$/;

export class Shop implements Shopful {
  readonly bench: Bench;
  readonly hands: Hands;
  readonly trying: Trying;
  readonly visits: Visits;
  private readonly news: News;
  /** What was done last, for "again". */
  private before: string | undefined;

  constructor(options: Partial<Deal> | { game: Game; book: Book }) {
    const kept = 'game' in options ? options : null;
    const dealt = kept?.book.deal ?? deal(options as Partial<Deal>);
    const book: Book = kept?.book ?? { deal: dealt, came: [], tried: [], spot: 'front', job: null, it: [], asks: null, told: {}, turns: {}, last: '', cloth: null, lines: [] };
    this.bench = new Bench(kept?.game ?? createGame(demirkuyu, dealt.seed), book);
    const senses = new Senses(this.bench);
    this.news = new News(this.bench);
    this.hands = new Hands(this.bench, senses);
    this.trying = new Trying(this.bench, this.hands, senses);
    this.visits = new Visits(this.bench, this.hands, senses, this.news);
    if (kept !== null) return;
    if (dealt.day > 1) this.bench.send({ type: 'clock.sleep', days: dealt.day - 1 });
    this.note('', this.withNews(this.visits.arrive(dealt.who, dealt.cause)));
  }

  static load(text: string): Shop {
    const { game, book } = JSON.parse(unpack(text)) as { game: string; book: Book };
    return new Shop({ game: loadGame(demirkuyu, game), book });
  }

  save(): string { return pack(JSON.stringify({ game: this.bench.game.save(), book: this.bench.book })); }

  /** How it began, for whoever has just come in. */
  get opening(): string { return `${this.bench.book.lines[0]![1]}\n${this.status()}`; }

  /** One line in, some lines out. Several things go with a semicolon between them. */
  do(line: string): string {
    const told: string[] = [];
    const steps = split(line);
    for (const [i, one] of steps.entries()) {
      this.bench.stuck = false;
      const { text, understood } = this.one(one);
      told.push(text);
      // What comes after it was meant for when this had been done.
      if (understood && !this.bench.stuck) continue;
      if (i < steps.length - 1) told.push(`(You leave the rest for now: ${steps.slice(i + 1).join('; ')}.)`);
      break;
    }
    const all = told.length === 0 ? 'You stand there and think. (Type "help" for what one can do.)' : told.join('\n');
    this.note(line, all);
    return `${all}\n${this.status()}`;
  }

  /** Everything so far, as somebody would read it. */
  transcript(): string { return `${this.bench.book.lines.map(([did, came]) => (did === '' ? came : `> ${did}\n${came}`)).join('\n\n')}\n`; }

  /** What was said since they came in. */
  notes(): string {
    const { job } = this.bench;
    if (job === null) return 'The page is empty. Nobody is here.';
    const { lines } = this.bench.book;
    const from = lines.findLastIndex(([, came]) => came.includes('gets out') || came.includes('Out gets') || came.includes('holds out the key'));
    const theirs = page(notes(this.bench.game.state, job.id), job.who);
    const speech = lines.slice(Math.max(0, from)).flatMap(([, came]) => came.split('\n')).filter((one) => /^[^\s"][^":]*: "/.test(one) && !one.startsWith('You: '));
    return `In your notebook: ${speech.length === 0 ? 'nothing yet.' : `\n${[...new Set(speech)].slice(0, 14).map((one) => `  ${one}`).join('\n')}`}${theirs.length === 0 ? '' : `\nIn the one that ${this.bench.person(job.who)} keeps:\n${theirs.map((one) => `  ${one}`).join('\n')}`}`;
  }

  /** The time, where you are, and whether it runs. */
  status(): string {
    const { bench } = this;
    const { day, minute } = bench.game.state.clock;
    const time = `Day ${day}, ${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}`;
    if (!bench.hasCar) return `[${time} · the pit is empty]`;
    return `[${time} · you are ${bench.where} · the engine ${bench.running ? 'is running' : 'is off'}]`;
  }

  // -- One thing at a time ---------------------------------------------------------------------

  private one(typed: string): { text: string; understood: boolean } {
    const { bench } = this;
    const { book } = bench;
    const line = this.answered(typed);
    book.asks = null;
    try {
      const text = this.act(line);
      if (text !== null) return { text: this.fresh(this.withNews(text)), understood: true };
      return { text: this.lost(line), understood: false };
    } catch (error) {
      if (error instanceof Which) {
        book.asks = `${line}\n${error.word}`;
        return { text: `Which ${error.word}? ${cap(list(error.options, 'or'))}.`, understood: false };
      }
      if (error instanceof Unclear) return { text: this.fresh(error.message), understood: false };
      if (error instanceof Strange) return { text: this.strange(line, error.words), understood: false };
      throw error;
    }
  }

  private act(line: string): string | null {
    const { bench } = this;
    let bare = begin(plain(line));
    if (AGAIN.test(bare)) {
      const last = this.before ?? bench.book.lines.findLast(([did]) => did !== '' && !AGAIN.test(begin(plain(did))))?.[0];
      bare = last === undefined ? '' : begin(plain(split(last).at(-1) ?? ''));
    }
    if (bare === '') return null;
    this.before = bare;
    const mended = begin(bench.names.mended(bare, VERBS));
    try {
      const told = this.tryRules(bare);
      if (told !== null) return told;
    } catch (error) {
      // Perhaps the strange word is only a slip of the finger. Nothing has been done so far.
      if (!(error instanceof Strange || error instanceof Which) || mended === bare) throw error;
    }
    return (mended === bare ? null : this.tryRules(mended)) ?? this.noun(mended);
  }

  private tryRules(text: string): string | null {
    for (const rule of RULES) {
      if (!rule.on.test(text)) continue;
      if (rule.anytime !== true && !this.bench.hasCar) return this.empty(rule);
      const told = rule.do(new Line(text), this);
      if (told !== null) return told;
    }
    return null;
  }

  /** Only the name of a part: then somebody wants to look at it. */
  private noun(text: string): string | null {
    const line = new Line(text);
    if (!this.bench.hasCar) return null;
    // "Cap off", "cap back on": short, but clear.
    const way = text.match(/ (off|back on|back|on|in)$/)?.[1];
    const near = [...this.bench.book.it, ...this.bench.onCloth];
    if (way !== undefined && this.bench.names.all(new Line(text), near).length > 0) return this.tryRules(`${way === 'off' ? 'take' : 'put'} ${text}`);
    const slots = this.bench.names.all(line, this.bench.book.it);
    if (slots.length === 0 || line.strange().length > 0) return null;
    this.bench.book.it = slots;
    return slots.map((slot) => this.trying.look(slot)).join(' ');
  }

  private empty(rule: Rule): string {
    const old = ["I'm sorry", 'give the money back', 'charge them again', "say it wasn't me"].includes(rule.say) ? rule.do(new Line('sorry'), this) : null;
    return old ?? this.bench.say('empty', 'The pit is empty. There is no car here to do that to.', 'You look round. No car, no customer, only the smell of the last one.', 'With what? There is nothing over the pit but the lamp. (next, or: days 3)', 'You reach out, and there is only air.');
  }

  /** The answer to "Which hose?", put into the line that asked for it. */
  private answered(typed: string): string {
    const { asks } = this.bench.book;
    if (asks === null) return typed;
    const [line, word] = asks.split('\n') as [string, string];
    const answer = plain(typed).replace(/^(i mean|on|at|it is|its) /, '').replace(/ (1|one)$/, (all) => (/\b(plug|lead|tappet|cylinder|hanger)$/.test(plain(typed).slice(0, -all.length)) ? all : ''));
    for (const name of [answer, `${answer} ${word}`, `${word} ${answer}`]) {
      const probe = new Line(name);
      try {
        const slots = this.bench.names.all(probe);
        if (slots.length > 0 && probe.rest === '') return plain(line).replace(new RegExp(`\\b${word}\\b`), name);
      } catch { /* Still one of several. */ }
    }
    return typed;
  }

  // -- Not understood --------------------------------------------------------------------------

  private strange(line: string, words: string): string {
    const { bench } = this;
    const near = bench.names.nearest(words);
    const verb = plain(line).split(' ')[0]!;
    return near !== null ? bench.say('strange near', `"${words}"? You don't know what that is. Did you mean ${near}?`, `There is no "${words}" here. The nearest to it is ${near}.`)
      : bench.say('strange', `You were with it until "${words}". Try it without, or in other words.`, `"${words}"? You don't know what is meant by that. (${this.closest(plain(line)) ?? verb})`);
  }

  private lost(line: string): string {
    const { bench } = this;
    const text = begin(plain(line));
    const like = this.closest(text);
    const part = (() => {
      try { return bench.hasCar ? bench.names.all(new Line(text))[0] : undefined; } catch { return undefined; }
    })();
    const say = part !== undefined
      ? `With ${bench.the(part)} you could, for example: look at it, feel it, take it off.`
      : like !== null ? `The nearest thing you know how to do: ${like}.` : 'Type "help" for what a pair of hands can do.';
    return `${bench.say('lost', `"${line}": you don't know how to do that.`, `You don't understand "${line}".`, `"${line}"? You scratch your head.`)} ${say}`;
  }

  /** The way of saying something that has most in common with this one. */
  private closest(text: string): string | null {
    const words = text.split(' ').filter((word) => word.length > 2);
    let [best, most]: [string | null, number] = [null, 0.9];
    for (const { say } of RULES) {
      const own = plain(say).split(' ');
      const score = words.reduce((sum, word) => sum + Math.max(0, ...own.map((one) => (one === word ? 1 : one.length > 3 && distance(one, word) <= 1 ? 0.8 : one.length > 3 && word.startsWith(one.slice(0, 4)) ? 0.6 : 0))), 0) / Math.sqrt(own.length);
      if (score * 2 > most) [best, most] = [say, score * 2];
    }
    return best;
  }

  // -- Telling it ------------------------------------------------------------------------------

  private withNews(text: string): string {
    this.bench.street();
    const news = this.news.tell();
    return [text, news].filter((one) => one !== '').join('\n');
  }

  /** Nothing is told twice in a row in the same words. */
  private fresh(text: string): string {
    const { bench } = this;
    const same = text === bench.book.last;
    bench.book.last = text;
    return same ? `${bench.say('once more', 'Again:', 'Once more, and no different:', 'And again:')} ${text}` : text;
  }

  private note(did: string, came: string): void { this.bench.book.lines.push([did, came]); }
}
