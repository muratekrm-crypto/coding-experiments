/**
 * The lamp. From the side it stops at two to five things; on one part it shows more the closer one
 * goes. It never says whether anything is the matter, and it stops at healthy things as well.
 */
import { fork, observe, runFor } from '../../src/sim/index.ts';
import type { Observation, Spot, Stain } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { grade } from './ears.ts';
import { ANY, SIGNS, USUAL } from './marks.ts';
import type { Mark } from './marks.ts';
import { theName } from './names.ts';
import { cap, count, hash, list, together } from './vary.ts';

type Looked = Extract<Observation, { test: 'look' }>;

const OF: Record<Stain['of'], string> = { water: 'something wet', crust: 'something white and dry', oil: 'something dark and shining', soot: 'black dust', dust: 'dust' };
const FRESH: Mark = ['a stripe of chalk from the shelf', 'Apart from that it is one colour all over.', 'The chalk is on the rag now.'];
const PATCHED = { good: 'smooth, with its end pressed down', tired: 'with one corner standing up', gone: 'hanging loose on one side' } as const;

/** How many things catch the eye from one side. */
const MOST = 4;

export class Lamp {
  private readonly bench: Bench;
  constructor(bench: Bench) { this.bench = bench; }

  private say(key: string, ...shapes: readonly string[]): string { return this.bench.say(key, ...shapes); }
  private roll(what: string): number { return hash(`${this.bench.game.state.seed} ${this.bench.carId} ${what}`); }

  /** What it is worth looking at, in the order in which the lamp comes past it. */
  private marks({ slot, signs, fitted }: Looked): Mark[] {
    const { bench } = this;
    const { kind, wear, dirt, damage } = bench.car.parts[slot]!;
    const own = signs.slice(0, 2).map(({ sign, much }) => SIGNS[sign][much < 0.5 ? 0 : 1]);
    if (own.length === 0 && wear < 0.05 && dirt < 0.05 && damage < 0.05) return [FRESH];
    const usual = USUAL[kind] ?? ANY;
    const from = this.roll(`mark ${slot}`);
    const more = Math.max(0, 2 - own.length);
    const others = Array.from({ length: Math.min(more, usual.length) }, (_, i) => usual[(from + i) % usual.length]!);
    // Whatever comes first isn't what counts.
    return (from >> 3) % 2 === 0 || !fitted ? [...own, ...others] : [...others, ...own];
  }

  /** What one remembers of it from further off: the plainest thing. */
  private first(one: Looked): string {
    const [sign] = one.signs;
    return (sign === undefined ? this.marks(one)[0]! : SIGNS[sign.sign][sign.much < 0.5 ? 0 : 1])[0];
  }

  /** What water, oil and dust there is about it. */
  stains(all: readonly Stain[], most = 2): string {
    const places = new Map<string, string[]>();
    for (const { of, where, much } of all.filter((one) => one.of !== 'dust' || all.length === 1).slice(0, most)) {
      places.set(where, [...(places.get(where) ?? []), `${grade(much, 'a lot of ', [0.3, 'a trace of '], [0.75, ''])}${OF[of]}`]);
    }
    return list([...places].map(([where, what]) => `${list(what)} ${where}`));
  }

  /** Bare studs, and nuts that stand at the end of their thread. Not those you have undone yourself. */
  private studs({ slot, fitted }: Looked): string {
    const { bench } = this;
    if (!fitted) return '';
    const all = bench.bolts(slot).filter((id) => !bench.isOwn(id));
    const off = all.filter((id) => bench.car.bolts[id]!.missing || (bench.car.bolts[id]!.turn < 0.02 && !bench.undone(id)));
    if (off.length === 0) return '';
    const missing = off.filter((id) => bench.car.bolts[id]!.missing);
    const [first] = missing.length > 0 ? missing : off;
    const at = all.indexOf(first!);
    const place = all.length < 3 ? '' : at === 0 ? ', at the front end,' : at === all.length - 1 ? ', at the rear end,' : `, number ${at + 1} from the front,`;
    const head = bench.head(first!);
    return missing.length > 0 ? `Along the ${all.length === 1 ? 'edge' : `${head}s`}${place} there is a thread with nothing on it.` : `One ${head}${place} stands a finger further out than the others.`;
  }

  /** One part. Every further look at the same thing brings the eye closer, and then the hand. */
  look(seen: Looked, closer = 0): string {
    const { bench } = this;
    const { name, slot, fitted, hiddenBy, stains, patch, things } = seen;
    const what = theName(name);
    if (hiddenBy.length > 0) {
      const them = list(hiddenBy.map((one) => theName(one)));
      return this.say('hidden', `You can't see ${what} from here. ${cap(them)} ${hiddenBy.length > 1 ? 'are' : 'is'} in front of it.`, `${cap(what)} sits behind ${them}. Out of sight.`, `The lamp only finds ${them}. Behind that: ${what}.`);
    }
    const marks = this.marks(seen);
    const known = bench.book.looks[`${bench.carId} ${slot}`];
    const is = `${marks.map(([far]) => far).join('; ')} ${fitted} ${this.stains(stains)}`;
    const depth = Math.max(closer, known?.is === is ? known.depth + 1 : 0);
    bench.book.looks[`${bench.carId} ${slot}`] = { is, depth: Math.min(depth, 3) };
    const lies = fitted ? '' : this.say('on the cloth', 'It lies on the cloth.', 'You pick it up from the cloth.', 'It is in your hand.');
    const round = together(
      this.studs(seen),
      patch === null ? '' : `Round it there is ${patch.name}, ${PATCHED[patch.state]}.`,
      stains.length === 0 ? '' : `${this.say('stains', 'There is', 'Beside it is', 'The lamp shows')} ${this.stains(stains)}.`,
      ...things.map((one) => bench.thing(one)),
    );
    const far = marks.map(([one]) => one).join(this.bench.say('beside', '; beside it, ', '. Next to that, ', ', and a little further on ', '; then '));
    if (known?.is !== is) {
      return together(lies, this.say('look', `${cap(what)}: ${far}.`, `The lamp on ${what}: ${far}.`, `On ${what} you see ${far}.`, `You hold the lamp to ${what}. ${cap(far)}.`), closer === 0 ? '' : this.closer(marks, closer), round);
    }
    if (depth <= 2) return together(this.closer(marks, depth), round);
    return this.say('look enough', `You have been over ${what} with eyes, rag and fingers. It is as it was: ${marks[0]![0]}.`, `Still ${marks[0]![0]}. More than that ${what} doesn't show anybody.`, `${cap(what)} has nothing new for you.`);
  }

  /** Several of a kind, in one go: each has a word of its own, and what can't be seen is said once. */
  row(all: readonly Looked[]): string {
    const { bench } = this;
    const [seen, hidden] = [all.filter(({ hiddenBy }) => hiddenBy.length === 0), all.filter(({ hiddenBy }) => hiddenBy.length > 0)];
    const front = [...new Set(hidden.flatMap(({ hiddenBy }) => hiddenBy.map(theName)))];
    const told = seen.map((one) => `${cap(bench.the(one.slot))}: ${this.first(one)}.${this.studs(one) === '' ? '' : ` ${this.studs(one)}`}`);
    const wet = this.stains(seen.flatMap(({ stains }) => stains).filter((one, i, them) => one.of !== 'dust' && them.findIndex(({ region, of }) => region === one.region && of === one.of) === i));
    return together(...told, wet === '' ? '' : `${cap(wet)}.`,
      hidden.length === 0 ? '' : `${cap(list(hidden.map(({ slot }) => bench.the(slot))))} ${hidden.length > 1 ? 'are' : 'is'} out of sight, behind ${front.length > 2 ? `${front[0]} and ${count(front.length - 1)} more like it` : list(front)}.`);
  }

  private closer(marks: readonly Mark[], depth: number): string {
    const way = depth >= 2 ? this.say('handled', 'You take the rag and your fingers to it.', 'Rag, thumb, lamp from the side.', 'You wipe it, turn it as far as it goes, and hold the lamp low.') : this.say('closer', 'You lean in.', 'Closer, with the lamp from the side.', 'You put your nose nearly on it.');
    return together(way, ...marks.map((mark) => (marks.length > 1 ? `${cap(mark[0].split(/[,;:]/)[0]!.replace(/^(a|an) /, 'the '))}: ${lowerIt(mark[depth >= 2 ? 2 : 1])}` : mark[depth >= 2 ? 2 : 1])));
  }

  /** From one side: whatever the lamp stops at. The next time it stops at something else as well. */
  side(from: Spot): string {
    const { bench } = this;
    const run = fork(runFor(bench.car, bench.game.content));
    const slots = Object.keys(bench.spec.slots).filter((slot) => bench.spots(slot)[0] === from && bench.on(slot) && bench.covers(slot).length === 0);
    const all = slots.map((slot) => observe(run, { kind: 'look', slot }) as Looked);
    const strikes = ({ signs, patch }: Looked): number => Math.max(signs[0]?.much ?? 0, patch === null ? 0 : 0.8);
    const turn = (bench.book.turns[`side ${bench.carId} ${from}`] = (bench.book.turns[`side ${bench.carId} ${from}`] ?? 0) + 1);
    const plain = all.filter((one) => strikes(one) > 0.55).sort((a, b) => strikes(b) - strikes(a)).slice(0, 2);
    const others = all.filter((one) => !plain.includes(one) && one.signs.length === 0).sort((a, b) => this.roll(`${turn} ${a.slot}`) - this.roll(`${turn} ${b.slot}`));
    // Two things of one sort would only be half a view.
    const kinds = new Set(plain.map(({ slot }) => bench.slot(slot).kind));
    const chosen = [...plain];
    for (const one of others) {
      const { kind } = bench.slot(one.slot);
      if (chosen.length >= MOST - (this.roll(`${turn} ${from}`) % 2) || kinds.has(kind)) continue;
      kinds.add(kind);
      chosen.push(one);
    }
    const told = chosen.sort((a, b) => this.roll(`order ${a.slot}`) - this.roll(`order ${b.slot}`)).map((one) => `on ${bench.the(one.slot)}, ${this.first(one).replaceAll(';', ',')}`);
    const wet = this.stains(all.flatMap(({ stains }) => stains).filter((one, i, them) => one.of !== 'dust' && them.findIndex(({ region, of }) => region === one.region && of === one.of) === i).sort((a, b) => b.much - a.much), 2);
    const things = all.flatMap((one) => one.things).filter((one, i, them) => them.findIndex(({ what, where }) => what === one.what && where === one.where) === i);
    return together(
      told.length === 0 ? '' : `${this.say('side', 'The lamp goes round, and stops', 'What catches your eye:', 'You let the lamp wander. It stops', 'You take your time, and see')} ${told.join('; ')}.`.replace(/see on/, 'see, on'),
      wet === '' ? '' : `${cap(wet)}.`, ...things.map((one) => bench.thing(one)),
    );
  }
}

const lowerIt = (text: string): string => text.replace(/^[A-Z](?!\w*[A-Z])/, (letter) => letter.toLowerCase()).replace(/^i /, 'I ');
