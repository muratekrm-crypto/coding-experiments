/**
 * Sounds in words: what sort, what beat, how loud from here, and what has changed. The words that
 * count are always the same, one for each step a person can tell apart; the sentence round them
 * changes. A noise is never called by what makes it.
 */
import type { Beat, Heard, Mood, NoiseKind } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { cap, lower, together } from './vary.ts';

/** The first word whose limit the value stays under, or else the last. */
export function grade(value: number, last: string, ...steps: readonly (readonly [number, string])[]): string {
  return steps.find(([limit]) => value < limit)?.[1] ?? last;
}

/** By ear, and through the rod: whether it goes with the engine, and how fast against it. */
const BEATS: Record<Beat, readonly string[]> = {
  'every mark': ['in step with the engine, once every turn', 'once for every turn of the engine'],
  'every second mark': ['in step with the engine, once every second turn', 'once for every two turns of the engine'],
  'many a mark': ['several to every turn of the engine', 'in step with the engine, several to a turn'],
  drifts: ['nearly in step with the engine, but always sliding past it', 'at a pace of its own that rises and falls with the engine'],
  steady: ['without a beat', 'in one long breath, without a beat'],
  rapid: ['rapid as a sewing machine, whatever the engine does', 'fast and even, on a clock of its own'],
  once: ['just once', 'a single time'],
  'with the wheels': ['in time with the wheels', 'once for every turn of the wheels'],
};

/** Beside the dots on the strip, one for each turn of the crank. */
const DOTS: Record<Beat, string> = {
  'every mark': 'one beside every dot', 'every second mark': 'one beside every second dot', 'many a mark': 'several between one dot and the next',
  drifts: 'sliding along against the dots', steady: 'without a gap', rapid: 'close together, without regard to the dots', once: 'just the one',
  'with the wheels': 'far apart, without regard to the dots',
};

const SHAPES: Record<NoiseKind, string> = {
  tick: 'white chips', knock: 'dark round blots', squeal: 'yellow zigzags', growl: 'brown crumbs', hiss: 'thin curls',
  hum: 'a long grey ribbon', whine: 'a thin wavy line', clunk: 'black starbursts', rattle: 'grey flakes',
  scrape: 'a torn grey strip', pop: 'red bursts', miss: 'empty outlines',
};

const GRIT: Partial<Record<NoiseKind, string>> = { tick: 'fuzzy', hiss: 'bubbling' };

/** "a faint, dry tick" */
export function noise({ kind, loud, bright, rough }: Heard): string {
  if (kind === 'miss') return 'a hole in the beat';
  const much = grade(loud, 'loud', [0.09, 'faint'], [0.16, 'light'], [0.28, 'clear'], [0.5, 'strong']);
  const colour = rough > 0.6 ? GRIT[kind] ?? 'gritty' : grade(bright, 'dry', [0.35, 'low'], [0.7, ''], [0.9, 'sharp']);
  return `a ${much}${colour === '' ? '' : `, ${colour}`} ${kind}`;
}

const definite = (one: Heard): string => noise(one).replace(/^a /, 'the ');

export class Ears {
  private readonly bench: Bench;
  constructor(bench: Bench) { this.bench = bench; }

  private say(key: string, ...shapes: readonly string[]): string { return this.bench.say(key, ...shapes); }
  beat(beat: Beat): string { return this.say(`beat ${beat}`, ...(BEATS[beat] ?? [beat])); }

  /** What the engine as a whole does. */
  engine({ runs, rpm, uneven }: Mood): string {
    if (!runs) return this.say('engine off', "The engine isn't running.", 'The engine stands still.', 'Nothing turns.');
    const how = grade(uneven, 'with a beat missing', [0.15, 'evenly'], [0.45, 'not quite evenly'], [0.9, 'roughly']);
    const pace = grade(rpm, 'roars', [620, 'only just keeps turning'], [930, 'idles'], [1400, 'idles fast'], [2600, 'runs fast']);
    return this.say('engine on', `The engine ${pace}, ${how}.`, `It ${pace}, ${how}.`, `The engine ${pace} under the bonnet, ${how}.`);
  }

  /** One noise from where it comes. */
  private from(one: Heard, first: boolean): string {
    const [what, beat] = [noise(one), this.beat(one.beat)];
    return first
      ? this.say('from', `${cap(what)} from ${one.from}, ${beat}.`, `From ${one.from} comes ${what}, ${beat}.`, `There's ${what}, ${beat}. It comes from ${one.from}.`, `You hear ${what} from ${one.from}, ${beat}.`)
      : this.say('from more', `Under it ${what} from ${one.from}, ${beat}.`, `And ${what}, ${beat}, from ${one.from}.`, `Behind that, ${what} from ${one.from}, ${beat}.`);
  }

  noises(all: readonly Heard[], most = 2): string { return all.slice(0, most).map((one, i) => this.from(one, i === 0)).join(' '); }

  /** Standing somewhere, with nothing but ears. */
  listen(mood: Mood, heard: readonly Heard[]): string {
    // What kept time with the engine has stopped with it.
    const all = mood.runs ? heard : heard.filter(({ beat }) => beat === 'steady');
    if (!mood.runs && all.length === 0) return together(this.engine(mood), this.say('silence', 'There is nothing to hear.', 'You hear the street, and somebody stirring tea.', 'Quiet.'));
    return together(this.engine(mood), all.length === 0
      ? this.say('nothing stands out', 'Nothing else stands out.', 'Beyond that, nothing you could point at.', 'No noise that asks for you.')
      : this.noises(all, 3));
  }

  /** Through metal: no place, because you know where the rod stands. */
  rod(where: string, mood: Mood, all: readonly Heard[]): string {
    const put = this.say('rod', `The rod on the ${where}, your ear on the rod.`, `You set the rod on the ${where}.`, `Rod on the ${where}.`, `The tip of the rod finds the ${where}.`);
    const [first, ...more] = all.slice(0, 3);
    if (first === undefined) return together(put, mood.runs ? this.say('rod nothing', 'Nothing but the hum of the engine.', 'A hum, and nothing in it.') : this.engine(mood));
    const main = noise(first);
    return together(
      put,
      this.say('rod heard', `${cap(main)}, ${this.beat(first.beat)}.`, `In it is ${main}, ${this.beat(first.beat)}.`, `You hear ${main}, ${this.beat(first.beat)}.`),
      ...more.map((one) => this.say('rod more', `Under it ${noise(one)}, ${this.beat(one.beat)}.`, `And ${noise(one)}, ${this.beat(one.beat)}.`)),
      first.kind === 'miss' ? '' : this.engine(mood),
    );
  }

  /** What the Scribbler's needle makes of it. */
  strip(where: string, mood: Mood, all: readonly Heard[], dead: number): string {
    if (!mood.runs) return this.say('strip off', `The needle on the ${where} draws a straight line. The engine isn't running.`, `Needle on the ${where}, engine off: a straight line.`);
    const drawn = all.slice(0, 3).map(({ kind, loud, beat }) => `${grade(loud, 'big ', [0.1, 'tiny '], [0.4, ''])}${SHAPES[kind] ?? kind}, ${DOTS[beat] ?? beat}`);
    const line = drawn.length === 0 ? 'a quiet line' : drawn.join('; ');
    return together(
      this.say('strip', `You hold the Scribbler's needle to the ${where}. It draws ${line}.`, `The strip from the ${where} shows ${line}.`, `Needle on the ${where}. On the paper: ${line}.`),
      dead === 0 ? this.say('strip whole', 'Every beat of the engine leaves its puff.', 'The puffs of the engine are all there.')
        : this.say('strip dead', `${dead === 1 ? 'One puff' : cap(`${['', '', 'two', 'three', 'four'][dead]} puffs`)} in every four ${dead === 1 ? 'is' : 'are'} only an empty outline.`,
          `Of every four puffs, ${['', 'one is', 'two are', 'three are', 'four are'][dead]} an empty outline.`),
    );
  }

  /** What has become of the noises. The ones that changed most come first. */
  changes(before: readonly Heard[], after: readonly Heard[], most = 2): string {
    const both = new Map<string, { was: Heard | null; is: Heard | null }>();
    const key = ({ kind, beat }: Heard) => `${kind}, ${beat}`;
    for (const was of before) if (!both.has(key(was))) both.set(key(was), { was, is: null });
    for (const is of after) {
      const same = both.get(key(is));
      if (same === undefined) both.set(key(is), { was: null, is });
      else same.is ??= is;
    }
    if (both.size === 0) return this.say('no change', 'Nothing joins in, and nothing goes away.', 'Only the engine itself, before and after.', 'You hear the engine, and nothing beside it.');
    return [...both.values()]
      .map(({ was, is }) => ({ was, is, much: Math.abs((is?.loud ?? 0) - (was?.loud ?? 0)) + 0.1 * Math.max(was?.loud ?? 0, is?.loud ?? 0) }))
      .sort((a, b) => b.much - a.much).slice(0, most).map(({ was, is }) => this.change(was, is)).join(' ');
  }

  private change(was: Heard | null, is: Heard | null): string {
    if (was === null) return this.say('new noise', `Now there's ${noise(is!)} from ${is!.from}, ${this.beat(is!.beat)}.`, `Something new: ${noise(is!)} from ${is!.from}, ${this.beat(is!.beat)}.`);
    const what = `${definite(was)} from ${was.from}`;
    if (is === null) return this.say('noise gone', `${cap(what)} is gone.`, `Gone: ${what}.`, `You wait for ${what}. It doesn't come.`);
    const ratio = is.loud / was.loud;
    if (ratio >= 0.75 && ratio < 1.3) return this.say('noise same', `${cap(what)} stays just as it was.`, `${cap(what)} doesn't care.`, `It changes nothing about ${what}, ${this.beat(was.beat)}.`);
    const how = grade(ratio, 'much louder', [0.4, 'almost gone'], [0.75, 'quieter'], [2, 'louder']);
    return this.say('noise changed', `${cap(what)}, ${this.beat(was.beat)}, is ${how} now.`, `${cap(how)} now: ${what}, ${this.beat(was.beat)}.`);
  }

  /** For half a sentence. */
  short(mood: Mood): string { return lower(this.engine(mood)); }
}
