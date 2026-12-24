/**
 * Visits as they'd be heard: the real rules raise the lines, the real choosing finds the words, and
 * what comes out is a script. `tools/words.ts` prints ten of them, the tests count in hundreds.
 */
import { people } from '../../src/content/people/index.ts';
import { common } from '../../src/content/words/common.ts';
import { aboutOf, arrange, called, linesOf, nextScene, scene, SCENES, VOICES, words, you } from '../../src/content/words/index.ts';
import type { About, Mood, SceneId, Told, Weather } from '../../src/content/words/index.ts';
import { ways } from '../../src/content/words/pick.ts';
import type { Tag } from '../../src/content/words/types.ts';
import type { Action, Amends, Ask, CauseId, Command, GameEvent, Hands, LineId, Move, PersonId, Proof, Said, Sentence, SlotId, Visit, Weather as Sky } from '../../src/sim/index.ts';
import { reader } from '../people/haggle.ts';
import { at, comeIn, DRY, FAULTS, jobOn, nights, shop } from '../people/shop.ts';

/** One thing somebody says, does or keeps to themselves. */
export interface Heard {
  /** `you`, or null for what one only sees. */
  who: PersonId | null;
  /** None: they were asked for a number, and say nothing. */
  bubbles: string[];
  /** What they do with it, or instead of it. */
  seen: string | null;
  mood: Mood;
  /** Which line or scene it is, for those who are counting. */
  line: LineId | SceneId | null;
  tags: readonly Tag[];
  /** As it stands in the stock, slots and all. */
  way: string;
  visit: number;
  back: boolean;
}

/**
 * What the visits have in common. Each is played in a shop of its own, so that one doesn't spoil the
 * next, but they are read as one autumn: people have been here before, and remember what they said.
 */
export interface Autumn {
  day: number;
  /** How many shops there have been. */
  shops: number;
  told: Told;
  been: Record<PersonId, { visits: number; day: number; well: boolean }>;
}

export const autumn = (): Autumn => ({ day: 1, shops: 0, told: {}, been: {} });

export const WET: readonly Sky[] = [{ day: 14, night: 9, rain: 0.8 }];

const TELLS: Record<string, string> = {
  soft: 'the grip goes soft', slipping: 'the hand begins to slip', up: 'eyebrows up', down: 'eyebrows down',
  dropped: 'shoulders drop', high: 'shoulders up', car: 'feet turn to the car', street: 'feet turn to the street',
};

/** What was chosen: how it stands in the stock, and what is noted about it. */
function chosen({ who, line }: Said, told: Told): Pick<Heard, 'tags' | 'way'> {
  const own = linesOf(VOICES[who], line);
  const id = told[`${who}/${line}`]?.at(-1);
  const theirs = id === undefined ? undefined : ways(own)[id];
  const { tags, say } = theirs ?? ways(linesOf(common, line))[told[`${who}/${line}*`]!.at(-1)!]!;
  return { tags, way: say };
}

/** One shop, and everything that is said in it. */
export class Play {
  readonly own;
  readonly script: Heard[] = [];
  weather: Weather = 'sun';
  private readonly autumn: Autumn;
  private told: Told;
  private heard = 0;
  private shown = '';
  /** Whose visit it is. */
  private job: Visit | null = null;

  constructor(seed: number, own: Autumn) {
    this.own = shop(seed);
    this.autumn = own;
    this.told = own.told;
    own.shops++;
  }

  /** Something the reader knows already. Nobody hears it a second time. */
  before<T>(play: () => T): T {
    this.told = {};
    const result = play();
    this.told = this.autumn.told;
    this.script.length = 0;
    return result;
  }

  /** Good evening. How it ended for them decides how they come back. */
  end(who: PersonId, well: boolean): Heard[] {
    this.autumn.day += this.own.game.state.clock.day + 2;
    this.autumn.been[who] = { visits: (this.autumn.been[who]?.visits ?? 0) + 1, day: this.autumn.day - 3, well };
    return this.script;
  }

  private push(heard: Partial<Heard>, about?: About): void {
    this.script.push({ who: null, bubbles: [], seen: null, mood: 'plain', line: null, tags: [], way: '', visit: about?.visit ?? 0, back: about?.back ?? false, ...heard });
  }

  /** What happened, for whoever only reads. */
  see(say: string): void {
    this.push({ bubbles: [say] });
  }

  private you(say: string): void {
    this.push({ who: 'you', bubbles: [say] });
  }

  private about(who: PersonId, job: number | null): About {
    const about = aboutOf(this.own.game.state, { who, job }, people, this.weather);
    return { ...about, day: about.day + this.autumn.day - 1, visit: about.visit === null ? null : about.visit + 1000 * this.autumn.shops };
  }

  /** The first of them there is room for. If there is none, it stays quiet. */
  scene(...ids: SceneId[]): void {
    const about = this.about(SCENES[ids[0]!].who, this.job?.id ?? null);
    const id = nextScene(ids, about, this.told);
    if (id === null) return;
    const { who, how, note, tags, say } = SCENES[id];
    const { bubbles, mood } = scene(id, about, this.told);
    this.see(note);
    if (how === 'does') return this.push({ who, seen: note, line: id, tags }, about);
    this.push({ who, bubbles: how === 'chalk' ? bubbles.map((say) => `(in chalk) ${say}`) : bubbles, mood, line: id, tags, way: say }, about);
  }

  /** Turns whatever has happened since last time into words. */
  private listen(): void {
    const { heard } = this.own;
    const events = heard.slice(this.heard);
    this.heard = heard.length;
    const said = events.filter((event) => event.type === 'line.said');
    const told = said.some(({ line }) => line.startsWith('telling.'));
    for (const event of told ? arrange(said, this.about(said[0]!.who, said[0]!.job)) : events) this.hear(event);
  }

  private hear(event: GameEvent): void {
    if (event.type === 'job.shaken') {
      const { grip, brows, shoulders, feet } = event.hands.tells;
      const shown = [grip, brows, shoulders, feet].flatMap((tell) => TELLS[tell] ?? []).join(', ');
      if (shown !== '' && shown !== this.shown && event.hands.end === 'none') this.see(`Hands up and down: ${shown}.`);
      this.shown = shown;
      return;
    }
    if (event.type !== 'line.said' || (event.line === 'gossip.tells' && event.who !== 'fikret' && event.who !== 'sabri')) return;
    const about = this.about(event.who, event.job);
    const to = event.line === 'gossip.tells' ? called(event.facts.to, about, this.told) : null;
    const said = this.been(event, about.day);
    const { bubbles, mood, seen } = words(said, about, this.told);
    // Whoever has run out of things to tell about you isn't shown telling them.
    if (to !== null && bubbles.length > 0) this.see(`Somewhere in town. ${about.names[event.who]}, to ${to}.`);
    if (seen !== undefined) this.see(seen);
    this.push({ who: event.who, bubbles, seen: seen ?? null, mood, line: said.line, ...(bubbles.length + (seen ?? '').length > 0 ? chosen(said, this.told) : {}) }, about);
  }

  /** Every shop here is new, but not everybody who comes in is. */
  private been(event: Said, day: number): Said {
    const last = this.autumn.been[event.who];
    if (event.line !== 'arrive.first' || last === undefined) return event;
    return { ...event, line: 'arrive.again', facts: { visits: last.visits, days: day - last.day, well: last.well } };
  }

  do(command: Command): void {
    this.own.do(command);
    this.listen();
  }

  jobOf(who: PersonId): Visit {
    this.job = jobOn(this.own.game, `${who}s`);
    return this.job;
  }

  arrives(who: PersonId, cause: CauseId | null, days = 1): Visit {
    comeIn(this.own, who, cause, { days });
    this.see(`${people[who]!.name} comes in.`);
    this.listen();
    return this.jobOf(who);
  }

  /** They stand there again, and how they got there is up to the road. */
  returns(who: PersonId): Visit {
    const { state } = this.own.game;
    const due = state.desk.due.find((one) => one.who === who);
    if (due === undefined) throw new Error(`${who} has no reason to come back`);
    this.job = null;
    const { name } = people[who]!;
    this.see({ wheels: `${name} drives in, and stays at the wheel for a moment.`, pushed: `${name} is at the wheel, and the car is being pushed in.`, towed: `${name} comes in the tow truck. The car hangs behind it.` }[due.how]);
    if (due.how === 'towed') this.scene(who === 'hayri' ? 'hayri.tow.2' : 'fikret.tow.2');
    this.do({ type: 'job.open', car: due.car, who });
    return this.jobOf(who);
  }

  nights(count: number, sky = DRY): void {
    this.see(count === 1 ? 'A night.' : `${count} nights.`);
    this.job = null;
    nights(this.own, count, sky);
    this.listen();
  }

  ask(job: Visit, ask: Ask): void {
    this.you(you.ASK[ask]);
    this.do({ type: 'job.ask', job: job.id, ask });
  }

  tea(job: Visit): void {
    this.you(you.TEA);
    this.do({ type: 'job.tea', job: job.id });
  }

  claim(job: Visit, slot: SlotId | null, action: Action, price: number): void {
    const { model } = this.own.game.state.cars[job.car]!;
    const { content } = this.own.game;
    if (slot !== null) this.see(`You point at the ${content.kinds[content.cars[model]!.slots[slot]!.kind]!.name}.`);
    this.you(price > 0 ? `${you.CLAIM[action]} ${price}.` : you.CLAIM[action]);
    this.do({ type: 'job.claim', job: job.id, slot, action, price });
  }

  show(job: Visit, what: Proof): void {
    if (job.stage !== 'haggle') return;
    this.you(you.SHOW[what]);
    this.do({ type: 'job.show', job: job.id, what });
  }

  /** Shakes until it is over. After `shout` shakes Sabri says something. */
  haggle(job: Visit, { shout, player = reader }: { shout?: { after: number; scenes: readonly SceneId[] }; player?: typeof reader } = {}): void {
    for (let n = 0; job.stage === 'haggle'; n++) {
      if (n === shout?.after) for (const id of shout.scenes) this.scene(id);
      const { hidden: _, ...hands } = job.shake!;
      const move: Move = player(hands satisfies Hands, n, people[job.who]!);
      if (move.move === 'clap') this.see(move.on === 'yours' ? `You clap on ${hands.middle ?? hands.yours}.` : `You clap on ${hands.theirs}.`);
      this.own.do({ type: 'job.shake', job: job.id, ...move });
      // Whoever gives says the new number, and only then do they answer.
      if (move.move === 'hold' || move.move === 'give') this.you(`${job.shake?.yours ?? hands.yours}.`);
      this.listen();
    }
  }

  /** The right thing, or the other. */
  work(job: Visit, cause: CauseId, how: 'mend' | 'botch'): void {
    const hands = at(this.own, job.car);
    const fault = FAULTS[cause]!;
    fault[how](hands, fault.slot(hands));
    this.listen();
  }

  look(job: Visit, slot: SlotId): void {
    this.do({ type: 'car.test', car: job.car, by: 'you', test: { kind: 'look', slot } });
  }

  slot(job: Visit, cause: CauseId): SlotId {
    return FAULTS[cause]!.slot(at(this.own, job.car));
  }

  hand(job: Visit, say: Sentence, slot?: SlotId): void {
    this.see('You start it together.');
    this.you(you.SAY[say]);
    const command = { type: 'job.hand', job: job.id, say, ...(slot === undefined ? {} : { slot }) } as const;
    this.do(command);
    // They wanted to see the old part first. If it lies there they can have it.
    if (job.old?.how === 'waits') this.do(command);
  }

  amends(job: number, how: Amends): void {
    this.you(you.AMENDS[how]);
    this.do({ type: 'job.amends', job, how });
  }
}
