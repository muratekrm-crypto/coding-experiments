/** Somebody who sits in the corner for a whole game and writes down what must not happen. */
import { ACTS, SPOTS } from '../../src/content/story/index.ts';
import type { ActId } from '../../src/content/story/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { SceneId } from '../../src/content/words/index.ts';
import { belongs } from '../../src/story/mouth.ts';
import { missing } from './mentions.ts';
import type { Stage } from '../../tools/story/stage.ts';

/** Nobody stands in the same step for longer than that, except at the very end. */
const STUCK = 200;
/** Whoever is here and has something to say has said it by then. */
const WAITS = 100;
/** The same sentence from the same mouth, sooner than that, is a machine. */
const AGAIN = 240;
/** Out of sight there is room for everybody. */
const ANYWHERE = new Set(['away', 'outside', 'street', 'cat']);
const PLACES = new Set(['shop', 'street', 'cat']);
/** More often than that nobody wants to see it on one day, and not even so often if there is only one way to say it. */
const TWICE = 2;
/** The first things somebody does today are not what they did last time. */
const FIRST = 3;

export class Watch {
  readonly wrong = new Set<string>();
  /** What was played, and what was to be seen and heard. */
  readonly scenes = new Set<string>();
  readonly acts = new Set<string>();
  readonly lines = new Set<string>();
  readonly #turns = new Map<object, number>();
  readonly #said = new Map<string, number>();
  /** Today: who has left or gone out for a while, how often each act was to be seen, what everybody did by themselves, and who has gone home. */
  #day = -1;
  #gone = new Map<string, 'left' | 'out'>();
  #often = new Map<string, number>();
  #did = new Map<string, string[]>();
  #home = new Set<string>();
  /** What there was to see on the last day somebody worked. */
  #before = new Set<string>();
  #read = 0;
  #until = 0;
  #who = '';

  on(stage: Stage): Stage {
    this.#read = stage.log.length;
    stage.onBeat = () => this.#beat(stage);
    return stage;
  }

  #beat(stage: Stage): void {
    const { director, log } = stage;
    const { story, people } = director;
    for (const { id, step, time } of story.runs) {
      this.scenes.add(id);
      if (time > STUCK && step !== 'again, or on') this.wrong.add(`'${id}' is stuck in '${step}'`);
    }
    for (const turn of story.mouth.turns) {
      // With a hand in the air only the number is talked about, and it is you who lets them wait.
      if (!belongs(turn, director.facts.stage)) this.#turns.delete(turn);
      const since = this.#turns.get(turn) ?? this.#turns.set(turn, story.now).get(turn)!;
      if (story.now - since > WAITS && turn.who in story.bodies && story.bodies[turn.who]!.now.at !== 'away') this.wrong.add(`${turn.who} never gets to say ${turn.said?.line ?? turn.scene}`);
    }
    const there = new Map<string, string[]>();
    for (const { who, at } of people) if (!PLACES.has(who) && !ANYWHERE.has(at)) there.set(at, [...there.get(at) ?? [], who]);
    for (const [at, all] of there) if (all.length > (SPOTS[at as keyof typeof SPOTS].room ?? 1)) this.wrong.add(`${all.join(' and ')} stand in each other at '${at}'`);
    // Whoever is on the way out is still to be seen.
    for (const { who, at, does } of people) if (this.#gone.has(who) && at !== 'away' && ACTS[does].leaves !== true && ACTS[does].out !== true && !log.slice(this.#read).some(({ beat }) => beat.type === 'act' && beat.who === who)) this.wrong.add(`${who} has gone, and stands there`);
    for (; this.#read < log.length; this.#read++) {
      const { at, beat, day } = log[this.#read]!;
      if (day !== this.#day) this.#dawns(day);
      if (beat.type === 'act') this.#acts(beat, stage);
      if (beat.type !== 'line') continue;
      if (this.#gone.has(beat.who)) this.wrong.add(`${beat.who} has gone, and says ${beat.id}`);
      this.lines.add(beat.id);
      if (beat.since < this.#until - 1e-9) this.wrong.add(`${beat.who} talks into ${this.#who}`);
      this.#until = beat.until;
      this.#who = beat.who;
      const text = beat.bubbles.join(' ');
      if (text === '') continue;
      const key = `${beat.who}: ${text}`;
      const last = this.#said.get(key);
      const own = beat.id in SCENES;
      if (last !== undefined && !(own && SCENES[beat.id as SceneId].tags.includes('runner')) && (own || at - last < AGAIN)) this.wrong.add(`twice, ${key} (${beat.id})`);
      this.#said.set(key, at);
    }
  }

  #dawns(day: number): void {
    this.#day = day;
    this.#gone.clear();
    this.#home.clear();
    this.#did.clear();
    // Weeks go by through a gap under the shutter, and nobody in here has done anything.
    if ([...this.#often.keys()].some((does) => does.startsWith('sabri.'))) this.#before = new Set(this.#often.keys());
    this.#often.clear();
  }

  #acts({ who, does, own }: { who: string; does: ActId; own: string }, stage: Stage): void {
    this.acts.add(does);
    const { leaves, out, comes, pose, sees, row } = ACTS[does];
    const [often, gone] = [(this.#often.get(does) ?? 0) + 1, this.#gone.get(who)];
    this.#often.set(does, often);
    if (pose !== true && often > Math.min(TWICE, row === undefined ? sees.length : 1)) this.wrong.add(`${does}, ${often} times on one day`);
    for (const one of missing(does, who, stage)) this.wrong.add(one);
    if (PLACES.has(who)) return;
    if (gone !== undefined && comes !== true) this.wrong.add(`${who} has ${gone === 'left' ? 'left' : 'gone out'}, and does ${does}`);
    if (comes) this.#gone.delete(who);
    if (leaves) {
      if (who === 'sabri' && this.#home.has(who)) this.wrong.add(`${who} goes home twice`);
      this.#home.add(who);
    }
    if (leaves || out) this.#gone.set(who, leaves ? 'left' : 'out');
    if (own !== 'habit' || pose === true) return;
    const did = this.#did.get(who) ?? this.#did.set(who, []).get(who)!;
    if (did.push(does) <= FIRST && this.#before.has(does)) this.wrong.add(`${who} begins the day with ${does} again`);
  }
}

/** Everything there is to do and to say, for lists of what nobody has ever seen. */
export const allActs = Object.keys(ACTS);
