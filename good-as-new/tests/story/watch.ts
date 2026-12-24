/** Somebody who sits in the corner for a whole game and writes down what must not happen. */
import { ACTS, SPOTS } from '../../src/content/story/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { SceneId } from '../../src/content/words/index.ts';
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

export class Watch {
  readonly wrong = new Set<string>();
  /** What was played, and what was to be seen and heard. */
  readonly scenes = new Set<string>();
  readonly acts = new Set<string>();
  readonly lines = new Set<string>();
  readonly #turns = new Map<object, number>();
  readonly #said = new Map<string, number>();
  #read = 0;
  #until = 0;
  #who = '';

  on(stage: Stage): Stage {
    this.#read = 0;
    stage.onBeat = () => this.#beat(stage);
    return stage;
  }

  #beat({ director, log }: Stage): void {
    const { story, people } = director;
    for (const { id, step, time } of story.runs) {
      this.scenes.add(id);
      if (time > STUCK && step !== 'again, or on') this.wrong.add(`'${id}' is stuck in '${step}'`);
    }
    for (const turn of story.mouth.turns) {
      const since = this.#turns.get(turn) ?? this.#turns.set(turn, story.now).get(turn)!;
      if (story.now - since > WAITS && turn.who in story.bodies && story.bodies[turn.who]!.now.at !== 'away') this.wrong.add(`${turn.who} never gets to say ${turn.said?.line ?? turn.scene}`);
    }
    const there = new Map<string, string[]>();
    for (const { who, at } of people) if (!PLACES.has(who) && !ANYWHERE.has(at)) there.set(at, [...there.get(at) ?? [], who]);
    for (const [at, all] of there) if (all.length > (SPOTS[at as keyof typeof SPOTS].room ?? 1)) this.wrong.add(`${all.join(' and ')} stand in each other at '${at}'`);
    for (; this.#read < log.length; this.#read++) {
      const { at, beat } = log[this.#read]!;
      if (beat.type === 'act') this.acts.add(beat.does);
      if (beat.type !== 'line') continue;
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
}

/** Everything there is to do and to say, for lists of what nobody has ever seen. */
export const allActs = Object.keys(ACTS);
