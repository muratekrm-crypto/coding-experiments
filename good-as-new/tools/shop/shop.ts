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
import { numbers } from './grip.ts';
import { Hands } from './hands.ts';
import { leansOn } from './leans.ts';
import { begin, distance, Line, plain, split, spoken } from './line.ts';
import { Which } from './names.ts';
import { News } from './news.ts';
import { pack, unpack } from './pack.ts';
import { Strange, Unclear } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { RULES } from './rules.ts';
import { Senses } from './senses.ts';
import { Trying } from './tests.ts';
import { cap, list } from './vary.ts';
import { Visits } from './visit.ts';
import { WEEK, Week } from './week.ts';

/** Every first word that means something, for slips of the finger. */
const VERBS = [...new Set(RULES.flatMap(({ on }) => [...on.source.matchAll(/[a-z]{4,}/g)].map(([word]) => word)))];

/** What somebody has to know who has never been here. */
const FIRST = "The garage was Sabri Usta's for fifty years. He is deaf in both ears, sits on a chair at the back, and hears engines with his hands. Now it is to be yours: 130 lira rent every Saturday, and 2500 for all of it by New Year's Eve. In the tin are 120.";

const AGAIN = /^((do|try) (it|that) )?(again|once more|same again)$/;
/** "It's black." "That must be the pump." */
const THOUGHT = /^(ah |oh |ok |hm+ |so |well |right |aha )*((it|that|this|its|thats|they|theyre|there|theres|he|she|hes|shes) ?(is|was|are|were|looks?|seems?|must|might|could|has|had)?|i (think|guess|suppose|bet|wonder|see|knew|hope)|maybe|perhaps|probably|same as|like last|interesting|strange|weird|aha|a+h|o+h|hm+|ouch|damn|oops|oh no|nice|great|good|lovely|cool|wow|shame|pity)\b/;
const thinks = (line: string): boolean => THOUGHT.test(line.toLowerCase().replace(/['’,]/g, '')) && !/\d/.test(line);

export class Shop implements Shopful {
  readonly bench: Bench;
  readonly hands: Hands;
  readonly trying: Trying;
  readonly visits: Visits;
  readonly week: Week | null;
  private readonly news: News;
  /** Steps of this line that had their turn, whatever came of it. */
  private readonly tried = new Set<string>();
  /** How many steps of the last line nobody could make sense of. For whoever measures that. */
  missed = 0;
  /** What was done last, for "again". */
  private before: string | undefined;

  constructor(options: Partial<Deal> | { game: Game; book: Book }) {
    const kept = 'game' in options ? options : null;
    const dealt = kept?.book.deal ?? deal(options as Partial<Deal>);
    const book: Book = kept?.book ?? { deal: dealt, came: [], tried: [], spot: 'front', job: null, it: [], asks: null, told: {}, turns: {}, last: '', same: 0, mishaps: [], looks: {}, undone: [], open: [], hand: [], seen: null, halted: null, wanted: null, bare: [], week: dealt.week ? { tea: [], asked: 0, night: [] } : null, missed: [], lines: [] };
    this.bench = new Bench(kept?.game ?? createGame(demirkuyu, dealt.seed), book);
    const senses = new Senses(this.bench);
    this.news = new News(this.bench);
    this.hands = new Hands(this.bench, senses);
    this.trying = new Trying(this.bench, this.hands, senses);
    this.visits = new Visits(this.bench, this.hands, senses, this.news);
    this.week = book.week === null ? null : new Week(this.bench, this.hands, this.news, this.visits, this.news.calendar);
    if (kept !== null) return;
    if (this.week !== null) {
      this.note('', this.withNews(`${FIRST}\n\n${this.week.morning()}`));
      return;
    }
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
    const undone: string[] = [];
    this.missed = 0;
    this.bench.lacks = 0;
    for (const one of split(line)) {
      // Whatever has nothing to do with what didn't work is still done.
      if (undone.length > 0 && undone.some((failed) => leansOn(one, failed, this.bench))) { undone.push(one); continue; }
      this.bench.stuck = false;
      const said = this.bench.lacks;
      const { text, understood } = this.one(one);
      // That is said once, however much was to be done.
      if (this.bench.lacks === said || said === 0) told.push(text);
      if (!understood) {
        this.missed++;
        this.bench.book.missed.push(one);
      }
      if (!understood || this.bench.stuck) undone.push(one);
    }
    const left = undone.filter((one) => !this.tried.has(one));
    this.tried.clear();
    if (left.length > 0) told.push(`(You leave for now: ${left.join('; ')}.)`);
    const all = told.length === 0 ? 'You stand there and think. (Type "help" for what one can do.)' : told.join('\n').replace(/(^|\n|[.!?] )the (?=[a-z])/g, '$1The ');
    this.note(line, all);
    return `${all}\n${this.status()}`;
  }

  /** Everything so far, as somebody would read it. */
  transcript(): string { return `${this.bench.book.lines.map(([did, came]) => (did === '' ? came : `> ${did}\n${came}`)).join('\n\n')}\n`; }

  /** What was said since they came in. */
  notes(): string {
    const { job } = this.bench;
    if (job === null) return this.week !== null && this.week.waiting.length > 0 ? this.week.who() : 'The page is empty. Nobody is here.';
    const { lines } = this.bench.book;
    const theirs = page(notes(this.bench.game.state, job.id), job.who);
    const name = cap(this.bench.person(job.who));
    const speech = lines.flatMap(([, came]) => came.split('\n')).filter((one) => one.startsWith(`${name}: "`) || one.startsWith(`${name}, `) && one.includes(': "'));
    return `In your notebook: ${speech.length === 0 ? 'nothing yet.' : `\n${[...new Set(speech)].slice(-14).map((one) => `  ${one.replace(/ \([a-z][^()]*\)$/, "")}`).join('\n')}`}${theirs.length === 0 ? '' : `\nIn the one that ${this.bench.person(job.who)} keeps:\n${theirs.map((one) => `  ${one}`).join('\n')}`}`;
  }

  /** The time, where you are, and whether it runs. */
  status(): string {
    const { bench } = this;
    const { day, minute } = bench.game.state.clock;
    const time = `${bench.date(day)}, ${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}`;
    const { week } = this;
    if (week !== null && bench.game.state.days.stage !== 'open') return `[${time} · the shutter is down]`;
    const waiting = week === null ? [] : week.waiting.map((one) => week.nameOf(one));
    const waits = waiting.length === 0 ? '' : ` · ${list(waiting)} ${waiting.length === 1 ? 'is' : 'are'} waiting`;
    if (!bench.hasCar) return `[${time} · the pit is empty${waits}]`;
    const whose = week !== null && week.inHand.length > 1 ? `${bench.person(bench.job!.who)}'s car · ` : '';
    return `[${time} · ${whose}you are ${bench.where} · the engine ${bench.running ? 'is running' : 'is off'}${waits}]`;
  }

  // -- One thing at a time ---------------------------------------------------------------------

  private one(typed: string): { text: string; understood: boolean } {
    const { bench } = this;
    const { book } = bench;
    this.tried.add(typed);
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
      if (error instanceof Strange) return thinks(line) ? { text: this.thought(), understood: true } : { text: this.strange(line, error.words), understood: false };
      throw error;
    }
  }

  private act(line: string): string | null {
    const { bench } = this;
    let bare = begin(plain(line));
    let said = spoken(line);
    if (AGAIN.test(bare)) {
      const last = this.before ?? bench.book.lines.findLast(([did]) => did !== '' && !AGAIN.test(begin(plain(did))))?.[0];
      said = last === undefined ? '' : spoken(split(last).at(-1) ?? '');
      bare = begin(plain(said));
    }
    if (bare === '') return null;
    this.before = bare;
    if (bench.hasCar) bench.names.agreed = [bench.job?.claim ?? bench.job?.came, ...(bench.job?.also ?? [])].flatMap((claim) => (claim?.slot == null ? [] : [claim.slot]));
    const mended = begin(bench.names.mended(bare, VERBS));
    try {
      const told = this.tryRules(bare, said);
      if (told !== null) return told;
    } catch (error) {
      // Perhaps the strange word is only a slip of the finger. Nothing has been done so far.
      if (!(error instanceof Strange || error instanceof Which) || mended === bare) throw error;
    }
    const told = mended === bare ? null : this.tryRules(mended, said);
    if (told !== null) return told;
    if (thinks(line)) return this.thought();
    return this.noun(mended);
  }

  /** Thinking aloud isn't an order. */
  private thought(): string {
    return this.bench.say('thought', 'You think that, and nobody contradicts you.', 'Could be. The engine keeps its opinion to itself.', 'You nod to yourself. (What you want to say to somebody begins with: tell them …)');
  }

  private tryRules(text: string, said = text): string | null {
    for (const rule of RULES) {
      if (!rule.on.test(text)) continue;
      if (rule.anytime !== true && !this.bench.hasCar) return this.empty(rule);
      const told = rule.do(new Line(text, said), this);
      if (told !== null) return told;
    }
    return null;
  }

  redo({ text, said }: Line): string {
    const told = this.withNews('');
    try {
      return [told, this.tryRules(text, said) ?? this.lost(text)].filter((one) => one !== '').join('\n');
    } catch (error) {
      if (error instanceof Strange) return [told, this.strange(text, error.words)].join('\n');
      if (error instanceof Unclear) return [told, error.message].join('\n');
      throw error;
    }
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
    return this.trying.lookAll(slots);
  }

  private empty(rule: Rule): string {
    const old = ["I'm sorry", 'give the money back', 'charge them again', "say it wasn't me"].includes(rule.say) ? rule.do(new Line('sorry'), this) : null;
    if (old !== null) return old;
    if (this.week !== null) {
      if (this.bench.game.state.days.stage !== 'open') return this.bench.say('shut', 'The shutter is down, and there is no car in here. (open the shutter)', 'Tomorrow. (open the shutter)');
      const waits = this.week.waiting.length > 0;
      this.bench.lacks++;
      if (!waits && this.bench.game.state.days.quiet) return this.bench.say('empty quiet', 'The pit is empty, and nobody else is coming today. (close up)', 'There is nothing over the pit but the lamp, and nothing in the street but the cat. (close up)');
      return this.bench.say(`empty ${waits}`, `The pit is empty. (${waits ? 'next, or turn to whoever is waiting' : 'next: see who comes'})`, `There is nothing over the pit but the lamp. (next)`);
    }
    return this.bench.say('empty', 'The pit is empty. There is no car here to do that to.', 'You look round. No car, no customer, only the smell of the last one.', 'There is nothing over the pit but the lamp. (next, or: days 3)', 'You reach out, and there is only air.');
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
    // Whoever holds your hand waits for one of five things.
    if (bench.job?.stage === 'haggle' && bench.job.shake !== null) return `${bench.say('lost hand', `"${line}": that is nothing a hand can say.`, `The hand waits. "${line}" doesn't move it.`)} ${numbers(this)} You can also hold, give a step, show something, or let go.`;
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
    let [best, most]: [string | null, number] = [null, 1];
    for (const { say } of this.week === null ? RULES.filter((one) => !WEEK.includes(one)) : RULES) {
      const own = plain(say).split(' ');
      const score = words.reduce((sum, word) => sum + Math.max(0, ...own.map((one) => (one === word ? 1 : one.length > 3 && distance(one, word) <= 1 ? 0.8 : one.length > 3 && word.startsWith(one.slice(0, 4)) ? 0.6 : 0))), 0) / Math.sqrt(own.length);
      if (score * 2 > most) [best, most] = [say, score * 2];
    }
    return best;
  }

  // -- Telling it ------------------------------------------------------------------------------

  private withNews(text: string): string {
    // With an empty pit nobody comes until you look up. The last word about a car is the last word.
    if (this.week === null || this.bench.hasCar) this.bench.street();
    const news = this.news.tell();
    return [text, news, this.week?.turnBack() ?? ''].filter((one) => one !== '').join('\n');
  }

  /** The same words may come twice in a row. The third time they are short, and then somebody may want to hear them again. */
  private fresh(text: string): string {
    const { bench } = this;
    const { book } = bench;
    book.same = text === book.last ? (book.same + 1) % 3 : 0;
    book.last = text;
    if (book.same === 0) return text;
    return book.same === 1 ? `${bench.say('once more', 'Again:', 'Once more, and no different:', 'And again:')} ${text}` : bench.say('third time', 'It is the same as before.', 'No different from the last time.', 'Nothing has changed since you did that.');
  }

  private note(did: string, came: string): void { this.bench.book.lines.push([did, came]); }
}
