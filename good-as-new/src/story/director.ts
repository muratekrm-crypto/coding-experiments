/**
 * The director. It hears what happens in the shop, knows the scenes, and gives everybody one thing to do
 * at a time: `people` is all a view has to read. What is important goes before what is a habit, and a
 * habit before standing about. It never waits for the player with nothing to do, and never holds them up:
 * it can't, for it has no say in the rules beyond a few orders (`orders`).
 *
 * Time comes in beats of a quarter of a second. Everything it knows is `story`, plain JSON; chance comes
 * from a stream of its own, so a scene never changes what a car does.
 */
import { ACTS } from '../content/story/acts.ts';
import { SPOTS } from '../content/story/places.ts';
import { WHEN } from '../content/story/when.ts';
import type { Cond, Doing as Asked, Facts, Habit, Meanwhile, Order, Says, Scene, Script, Step, StoryEvent, Talk } from '../content/story/types.ts';
import { aboutOf, arrange, fits, nextScene, noticed, scene as sceneWords, SCENES } from '../content/words/index.ts';
import type { About, Noticed, Told, Weather } from '../content/words/index.ts';
import { skyOf } from '../sim/index.ts';
import type { Game, GameEvent, LineId, PersonId, Said, Signals } from '../sim/index.ts';
import { sow, stream } from '../sim/rng.ts';
import { happened, hits, holds, whoIs } from './cond.ts';
import type { Cast, Now } from './cond.ts';
import { deaf, hear as listen, touch } from './ear.ts';
import { expected, factsOf } from './facts.ts';
import { belongs, shut, speak } from './mouth.ts';
import type { ActId, SceneId, SpotId, Thing } from './names.ts';
import { noticeOf } from './notices.ts';
import type { Body, Doing, Due, Run, Speech, Story, Turn } from './state.ts';
import { seen } from './visible.ts';
import type { SeenState } from './visible.ts';

export const BEAT = 0.25;

/** One person, one thing. `says`: only while they do. */
export interface Intent {
  who: PersonId;
  does: ActId;
  at: SpotId;
  with: Thing | null;
  looks: string | null;
  says: Speech | null;
  /** Of the story's own time. */
  since: number;
}

/** What is new, in order: for captions, for the shop in words and for whoever counts. */
export type Beat =
  | { type: 'act'; at: number; who: PersonId; does: ActId; spot: SpotId; own: 'scene' | 'habit' }
  | ({ type: 'line' } & Speech)
  | { type: 'notice'; at: number; what: Noticed; text: string };

/** They have no legs and are never in the way: the light, the street and the cat. */
const PLACES: ReadonlySet<string> = new Set(['shop', 'street', 'cat']);
const RANKS = { street: 0, own: 1, visit: 2, start: 3 } as const;
/** Metres a second, for people who aren't in a hurry. */
const PACE = 1.3;
/** Above this a habit doesn't wait until somebody has finished doing nothing. */
const LOUDEST = 4;
/** Seconds between two things of one's own. */
const REST = [8, 24] as const;
/** Seconds of quiet before somebody says something about nothing, more with everything they have said, and how much they have in them. */
const SMALL = { first: 16, more: 13, most: 75, reason: 7, visit: 6 } as const;
/** Seconds between two things that go by out there. */
const STREET = 65;
/** Events are remembered so long. */
const MEMORY = 120;
/** Seconds one knows for certain that one has said something. */
const REMEMBERS = 300;
/** Whoever has come and finds nobody to show them in comes in all the same. */
const LINGERS = 150;
/** What you say yourself ends any silence. */
const WORDS: ReadonlySet<string> = new Set(['job.asked', 'job.claimed', 'job.shaken', 'job.tea', 'job.handed', 'job.owned', 'echo.answered', 'you.asks', 'you.raps', 'you.chooses', 'day.closed', 'day.began']);
/** Seconds until one knows whether an engine runs round. */
const ROUND = 1.5;
/** What people tell each other about you. You weren't there. */
const BEHIND: ReadonlySet<LineId> = new Set<LineId>(['gossip.tells']);
/** Seconds anybody would stand there for, without thinking that it is their turn. */
const MOMENT = 5;
/** Seconds in which something has only just been done. */
const JUST = 120;
/** Whoever talks about nothing takes one of the next few things on their mind. */
const CHOICE = 4;
/** Every so many beats it looks for scenes that begin by themselves. */
const LOOKS = 4;
/** Steps one scene may take at once. More than that is a circle. */
const HASTE = 12;
/** From then on it cools down. */
const DUSK = 17 * 60;
/** So often a day one can see somebody do the same thing. The third time it is a cuckoo clock. */
const TWICE = 2;
/** With so many things of their own nobody begins who began like that on the last day. */
const ANEW = 3;
/** Minutes that go by at once, and somebody ought to say so. */
const HOURS = 60;

const has = (id: string): id is ActId => id in ACTS;
const actOf = (who: PersonId, what: string): ActId => (has(`${who}.${what}`) ? `${who}.${what}` as ActId : `any.${what}` as ActId);
const SEATS: ReadonlySet<SpotId> = new Set(['stool', 'chair', 'tyres', 'step']);

function begun(seed: number): Story {
  return {
    now: 0, rest: 0, chance: { story: sow(seed, 'story') }, next: 1, bodies: {}, runs: [], dues: [], played: {}, acts: {} as Story['acts'],
    day: 0, dawn: 0, minute: 0, often: {}, before: [], works: false, did: {}, cars: {},
    mouth: { now: null, speaks: null, hush: 0, turns: [], free: 0, last: 0, said: [], small: {} }, lately: [], street: 0,
    you: { job: null, at: 'door', idle: 0, pulls: 0, leaves: 0, rod: false, hands: -1, off: -1 }, ear: deaf(), round: null, comes: [], gone: [], out: [], orders: [],
  };
}

export class Director {
  readonly story: Story;
  readonly #game: Pick<Game, 'state' | 'content'>;
  readonly #script: Script;
  readonly #told: Told;
  /** Scenes by what sets them off, and habits by whose they are: nobody has to read the whole script four times a second. */
  readonly #sets = new Map<string, Scene[]>();
  readonly #ways = new Map<string, Habit[]>();
  #facts: Facts | null = null;
  #beats: Beat[] = [];

  /** `told` is what has been said so far: the one of the save, shared with everybody who calls `words()`. */
  constructor(game: Pick<Game, 'state' | 'content'>, script: Script, told: Told, saved?: string) {
    this.#game = game;
    this.#script = script;
    this.#told = told;
    for (const scene of script.scenes) for (const { on } of [scene.on ?? []].flat()) this.#sets.set(on, [...new Set([...this.#sets.get(on) ?? [], scene])]);
    for (const habit of script.habits) this.#ways.set(habit.who, [...this.#ways.get(habit.who) ?? [], habit]);
    this.story = saved === undefined ? begun(game.state.seed) : JSON.parse(saved) as Story;
  }

  save(): string {
    return JSON.stringify(this.story);
  }

  /** What everybody is doing. */
  get people(): Intent[] {
    const { bodies, mouth } = this.story;
    return Object.entries(bodies).map(([who, { now }]) => ({
      who, does: now.does, at: now.at, with: now.with, looks: now.looks, since: now.since, says: mouth.now?.who === who ? mouth.now : null,
    }));
  }

  get facts(): Facts {
    return this.#facts ??= this.#look(null);
  }

  drain(): Beat[] {
    const beats = this.#beats;
    this.#beats = [];
    return beats;
  }

  /** What the rules have to be told, by the names in `Order`. Whoever hosts this makes commands of them. */
  orders(): { what: Order; who: PersonId | null }[] {
    return this.story.orders.splice(0) as { what: Order; who: PersonId | null }[];
  }

  /** Whether anybody still has something to say, or a scene is in the middle of one. For a host without a clock. */
  get busy(): boolean {
    const { mouth, now, runs } = this.story;
    return mouth.now !== null || mouth.turns.some((turn) => turn.who in this.story.bodies && belongs(turn, this.facts.stage)) || mouth.free > now || runs.some((run) => this.#acts(run));
  }

  /** Whether they are going to say something now that they haven't begun with yet. */
  hasMore(who: PersonId): boolean {
    return this.story.mouth.turns.some((turn) => turn.who === who && belongs(turn, this.facts.stage));
  }

  /** Somebody is in the middle of something, and it isn't the cat. */
  #acts(run: Run): boolean {
    return RANKS[this.#scene(run.id).rank] >= RANKS.visit && !this.#paused(run) && this.#moves(run);
  }

  /** Everything that has happened, in order: what the game drained and what you did besides. */
  hear(events: readonly (GameEvent | StoryEvent)[]): void {
    const lines = events.filter((one): one is Said => one.type === 'line.said' && !BEHIND.has(one.line));
    const opened = events.find((one) => one.type === 'job.opened');
    // Whoever comes in says things in the order in which they come to them, and not in that of the rules.
    const order = opened === undefined || lines.length === 0 ? lines : arrange(lines.filter(({ job }) => job === opened.job), this.#about(lines[0]!));
    // Whatever happens now happens this late.
    this.#hours();
    for (const event of events) if (event.type !== 'line.said') this.#happens(event as StoryEvent);
    for (const said of opened === undefined ? lines : [...lines.filter(({ job }) => job !== opened.job), ...order]) {
      this.#happens(said);
      if (!this.#instead(said.line)) this.#turn({ who: said.who, said, scene: null, run: null, hush: 0 });
    }
    this.#facts = null;
  }

  /** Lets time pass. `signals` of the car before you, or null if there is none or it is far away. */
  tick(dt: number, signals: Signals | null): void {
    this.story.rest += dt;
    while (this.story.rest >= BEAT - 1e-9) {
      this.story.rest -= BEAT;
      this.#beat(signals);
    }
  }

  // ---- One beat -------------------------------------------------------------------------------------

  #beat(signals: Signals | null): void {
    const { story } = this;
    story.now += BEAT;
    this.#hours();
    const ran = story.ear.runs > 0;
    story.ear = listen(story.ear, BEAT, signals);
    if (ran && story.ear.runs === 0) story.you.off = story.now;
    story.lately = story.lately.filter(({ at }) => story.now - at < MEMORY);
    this.#facts = this.#look(signals);
    this.#gather();
    if (story.round !== null && story.now - story.round >= ROUND) {
      if (this.facts.engine && !this.facts.limps) this.#notices({ what: 'cylinder.back' });
      story.round = null;
    }
    this.#speaks();
    for (const run of [...story.runs]) if (story.runs.includes(run)) this.#goesOn(run);
    this.#begins();
    this.#says();
    this.#chats();
    if (Math.round(story.now / BEAT) % 2 === 0) this.#own();
    this.#facts = null;
  }

  #look(signals: Signals | null): Facts {
    return factsOf(this.#state, this.story, signals, this.#weather);
  }

  get #state(): SeenState {
    return seen(this.#game.state);
  }

  get #weather(): Weather {
    const { content: { plan }, state: { clock } } = this.#game;
    const look = plan === undefined ? 'sun' : skyOf(plan, clock.day).look;
    return look === 'fog' ? 'grey' : look;
  }

  /** Undefined: it is an ordinary day under such a sky. */
  get #degrees(): number | undefined {
    const { content: { plan }, state: { clock } } = this.#game;
    if (plan === undefined) return undefined;
    const { day, night } = skyOf(plan, clock.day);
    return clock.minute < DUSK ? day : (day + night) / 2;
  }

  #about(said: Pick<Said, 'who' | 'job'>): About {
    const degrees = this.#degrees;
    return aboutOf(this.#game.state, said, this.#game.content.people ?? {}, this.#weather, undefined, degrees === undefined ? {} : { degrees });
  }

  /** Whether everything is there that a row of the stock takes for granted. Most take nothing. */
  #fits(row: SceneId, who: PersonId): boolean {
    return Object.keys(SCENES[row].if).length === 0 || fits(row, this.#about({ who, job: this.story.you.job }));
  }

  #now(cast: Cast, time = 0, heard: readonly string[] = []): Now {
    return { ...cast, facts: this.facts, story: this.story, time, since: 0, heard };
  }

  /** A day begins, and nobody has done anything yet. Or it is suddenly an hour later. */
  #hours(): void {
    const { story } = this;
    const { clock: { day, minute } } = this.#state;
    const passed = minute - story.minute;
    story.minute = minute;
    if (day !== story.day) {
      if (story.works) story.before = [...Object.keys(story.often), ...Object.keys(story.played).filter((id) => story.played[id]!.at >= story.dawn)];
      Object.assign(story, { day, dawn: story.now, often: {}, did: {}, works: false });
    } else if (passed >= HOURS && this.#state.days?.stage === 'open') this.#happens({ type: 'hours', passed: Math.floor(passed / 60), hour: Math.floor(minute / 60) });
  }

  // ---- What happens ---------------------------------------------------------------------------------

  #happens(event: StoryEvent): void {
    const { story } = this;
    this.#concerns(event);
    const of = Object.fromEntries(Object.entries(event).filter(([key, value]) => key !== 'type' && (value === null || typeof value !== 'object')));
    story.lately.push({ type: event.type, at: story.now, of });
    for (const run of story.runs) {
      const scene = this.#scene(run.id);
      const step = this.#step(run);
      for (const [cond, at] of this.#waitsFor(scene, step)) for (const hit of hits(cond, event, run, at)) if (!run.heard.includes(hit)) run.heard.push(hit);
      if (step.quiet === true && run.time > 0 && WORDS.has(event.type)) run.heard.push('spoken');
    }
    const comer = 'who' in event && typeof event.who === 'string' ? event.who : null;
    const job = 'job' in event && typeof event.job === 'number' ? event.job : story.you.job;
    const owner = this.#ownerOf(job);
    for (const { id, on } of this.#sets.get(event.type) ?? []) {
      if ((Array.isArray(on) ? on : [on]).some((one) => happened(one, event, { owner, comer }))) story.dues.push({ id, at: story.now, owner, comer, job });
    }
    // What somebody was in the middle of, and will come back to, is over when his car is let go. What comes now is his goodbye.
    if ((event.type === 'job.handed' || event.type === 'job.left') && owner !== null) {
      for (const run of [...story.runs]) if (this.#paused(run) && this.#castOf(this.#scene(run.id), run).includes(owner)) this.#ends(run);
    }
    // Whether it runs round now or only less badly one hears in a moment, and not from this.
    if (event.type === 'cylinder.back') {
      story.round = story.now;
      return;
    }
    this.#notices(noticeOf(event));
  }

  #notices(notice: ReturnType<typeof noticeOf>): void {
    // Behind a shutter that is down there is nobody to notice anything.
    if (notice !== null && this.#state.days?.stage === 'open') {
      const text = noticed(notice.what, this.#game.state, this.#told, notice.it);
      this.#beats.push({ type: 'notice', at: this.story.now, what: notice.what, text });
    }
  }

  /** What of it is about you, about what somebody hears, or about who is here. */
  #concerns(event: StoryEvent): void {
    const { story } = this;
    const { you } = story;
    const { type } = event;
    if (/^(bolt|part|patch|fluid|region|tool|act|job)\.|^(car\.observed|echo\.answered|day\.greet)$|^you\.(?!waits)/.test(type)) you.idle = story.now;
    if (/^(bolt|part|patch)\./.test(type)) {
      touch(story.ear);
      you.at = 'engine';
      you.hands = story.now;
    }
    switch (type) {
      case 'job.opened':
        this.#turnsTo(event.job);
        break;
      case 'you.turns':
        this.#turnsTo(event.job);
        break;
      case 'you.pulls':
        // It hangs in here.
        if (you.at === 'out') you.at = 'door';
        you.pulls += 1;
        break;
      case 'day.closed':
        // What nobody has got round to today, nobody does or says tomorrow.
        story.dues = [];
        story.mouth.turns = [];
        story.gone = [];
        if (you.at === 'out') you.at = 'door';
        you.pulls = 0;
        for (const who of Object.keys(story.bodies)) if (!PLACES.has(who) && !this.#held(who)) delete story.bodies[who];
        break;
      case 'day.began':
        you.pulls = you.leaves = 0;
        story.works = true;
        break;
      case 'you.leaves':
        you.at = 'out';
        break;
      case 'you.returns':
        you.at = 'door';
        break;
      case 'day.arrives':
        story.gone = story.gone.filter((one) => one !== event.who);
        if (!story.comes.includes(event.who)) story.comes.push(event.who);
        story.cars[event.who] = { how: event.how, runs: null };
        break;
      case 'engine.started':
        this.#turned(event.car, true);
        break;
      case 'echo.thanks':
        story.gone = story.gone.filter((one) => one !== event.by);
        if (event.how !== 'visit' && !(event.by in story.bodies)) story.comes.push(event.by);
        break;
      case 'car.observed': {
        const from = 'from' in event.seen ? event.seen.from : null;
        you.at = from === 'under' ? 'under' : from === 'cabin' || event.seen.test === 'dash' || event.seen.test === 'drive' ? 'wheel' : 'engine';
        if (event.seen.test === 'rod') you.rod = true;
        if (event.seen.test === 'key') this.#turned(event.car, event.seen.key.starts);
        break;
      }
      case 'gap.day':
        you.leaves += 1;
        for (const { who, what, then } of event.happened) {
          const how = then === 'stranded' ? 'towed' : then === 'got help' ? 'pushed' : then === 'stopped' ? 'stands' : what.type === 'cylinder.dead' ? 'limps' : null;
          if (how !== null) this.#happens({ type: 'passes', who, how });
        }
        break;
      case 'you.wakes':
        // Whatever was being said has been said.
        if (story.mouth.now !== null) this.#done(0);
        break;
    }
  }

  /** The key, and what came of it. */
  #turned(car: string, runs: boolean): void {
    const who = this.#state.jobs.findLast((one) => one.car === car)?.who;
    if (who !== undefined && this.story.cars[who] !== undefined) this.story.cars[who]!.runs = runs;
  }

  #turnsTo(job: number): void {
    const { story } = this;
    if (story.you.job === job) return;
    story.you.job = job;
    story.you.hands = story.you.off = story.now;
    story.ear = deaf();
  }

  #ownerOf(job: number | null): PersonId | null {
    return this.#state.jobs.find(({ id }) => id === job)?.who ?? null;
  }

  // ---- Who is here ----------------------------------------------------------------------------------

  #gather(): void {
    const { story } = this;
    const should = expected(this.#state, this.#game.content.people);
    const { jobs, days } = this.#state;
    story.comes = story.comes.filter((who) => !(who in story.bodies)
      && story.lately.some(({ type, at, of }) => (type === 'day.arrives' || type === 'echo.thanks') && (of['who'] === who || of['by'] === who) && story.now - at < LINGERS));
    for (const { who, as } of should) {
      // They have gone home and left you the key, and now you have called them.
      const called = as === 'owner' && days?.callers.some((one) => one.who === who && one.stays === true) === true;
      if (who in story.bodies || (story.gone.includes(who) && !called) || story.comes.includes(who) || this.#waitedFor(who)) continue;
      const at: SpotId = as === 'sabri' ? 'stool' : as === 'owner' ? 'roof' : as === 'back seat' ? as : as === 'stool' ? 'chair' : 'door';
      story.bodies[who] = this.#body(who, at);
      if (!called) continue;
      story.gone = story.gone.filter((one) => one !== who);
      this.#does(who, { does: this.#can(actOf(who, 'comes back'), who) ?? 'any.comes', at, with: null, looks: 'you' }, 'scene');
    }
    for (const { who, stage, job, stays } of days?.callers ?? []) {
      const visit = jobs.find(({ id }) => id === job);
      // Whoever has left you the key for the night isn't out for a walk.
      if (stage !== 'in' || stays === true || visit === undefined || visit.stage === 'done' || !(who in story.bodies)) continue;
      const near = visit.near.includes(who);
      const out = story.out.includes(who);
      if (near === out) {
        story.out = near ? story.out.filter((one) => one !== who) : [...story.out, who];
        this.#happens({ type: near ? 'back' : 'went', who });
      }
      const body = story.bodies[who]!;
      const speaks = story.mouth.now?.who === who || story.mouth.turns.some((one) => one.who === who);
      if (speaks || this.#held(who) || story.dues.some(({ comer }) => comer === who) || (body.now.at === 'away') !== near) continue;
      // Nobody has staged it, but nobody is here again, or gone, from one moment to the next.
      this.#does(who, { does: this.#can(actOf(who, near ? 'comes back' : 'walks off'), who) ?? (near ? 'any.comes' : 'any.goes out'), at: near ? 'roof' : 'away', with: null, looks: null }, 'scene');
    }
    for (const [who, body] of Object.entries(story.bodies)) {
      if (PLACES.has(who) && !this.#held(who) && story.now >= body.now.until) {
        delete story.bodies[who];
        continue;
      }
      const left = has(body.now.does) && ACTS[body.now.does].leaves === true;
      if (left && story.now >= body.now.until) {
        delete story.bodies[who];
        // Whoever goes home after the shutter has come down is back in the morning.
        if (!PLACES.has(who) && days?.stage === 'open') story.gone.push(who);
        story.out = story.out.filter((one) => one !== who);
        continue;
      }
      if (left || PLACES.has(who) || this.#held(who) || should.some((one) => one.who === who) || story.out.includes(who) || this.#waitedFor(who) || this.#isCast(who)) continue;
      // Whoever has only gone by out there doesn't have to go.
      if (body.now.at === 'street') {
        delete story.bodies[who];
        continue;
      }
      // Nobody has staged it, and they have no business here any more.
      this.#does(who, { does: this.#can(actOf(who, who === 'sabri' ? 'goes home' : 'leaves'), who) ?? 'any.goes', at: 'away', with: null, looks: null }, 'scene');
    }
  }

  /** Something is about to happen with them, as soon as others are done. */
  #waitedFor(who: PersonId): boolean {
    return this.story.dues.some(({ owner, comer, id }) => (comer === who || owner === who) && (this.#scene(id).keeps ?? 0) > 0);
  }

  /** Has a part by name in something that is about to begin. */
  #isCast(who: PersonId): boolean {
    return this.story.dues.some(({ id }) => { const { cast, keeps = 0 } = this.#scene(id); return keeps > 0 && cast.includes(who); });
  }

  #body(who: PersonId, at: SpotId): Body {
    const { now } = this.story;
    const place = this.#room(who, at, false);
    return { now: { does: this.#restOf(who, place), at: place, with: null, looks: null, since: now, until: now + 2 }, own: 'rest', last: null };
  }

  #place(who: PersonId, at: SpotId): void {
    const body = this.story.bodies[who]!;
    this.story.bodies[who] = { ...this.#body(who, at), last: body.last };
  }

  #restOf(who: PersonId, at: SpotId): ActId {
    return actOf(who, SEATS.has(at) && at !== 'step' ? 'sits' : 'stands');
  }

  /** A place for them there, or beside it. `first`: whoever stands there without a reason makes way. */
  #room(who: PersonId, at: SpotId, first: boolean): SpotId {
    const { bodies } = this.story;
    let place = at;
    for (let tries = 0; tries < 6; tries++) {
      const spot = SPOTS[place];
      const there = Object.keys(bodies).filter((one) => one !== who && !PLACES.has(one) && bodies[one]!.now.at === place);
      if (there.length < (spot.room ?? 1)) return place;
      const idle = there.find((one) => bodies[one]!.own !== 'scene');
      if (first && idle !== undefined) {
        this.#place(idle, (spot.or ?? 'gate') as SpotId);
        return place;
      }
      place = (spot.or ?? 'outside') as SpotId;
    }
    return place;
  }

  // ---- What they do ---------------------------------------------------------------------------------

  #does(who: PersonId, what: Pick<Doing, 'does' | 'at' | 'with' | 'looks'>, own: 'scene' | 'habit' | 'rest', lasts = ACTS[what.does].takes): void {
    const { story } = this;
    const before = story.bodies[who];
    const at = PLACES.has(who) ? what.at : this.#room(who, what.at, own === 'scene');
    const way = before === undefined || PLACES.has(who) || before.now.at === 'away' || at === 'away' ? 0 : distance(before.now.at, at) / PACE;
    const now: Doing = { ...what, at, since: story.now, until: story.now + way + lasts };
    story.bodies[who] = { now, own, last: own === 'rest' || ACTS[what.does].like === 'talks' ? before?.last ?? null : what.does };
    if (own === 'rest') return;
    // Whoever goes on doing the same thing isn't doing anything new.
    if (before?.now.does === what.does && before.own === own) return;
    const { row } = ACTS[what.does];
    if (row !== undefined) sceneWords(row, this.#about({ who, job: story.you.job }), this.#told);
    story.acts[what.does] = story.now;
    story.often[what.does] = (story.often[what.does] ?? 0) + 1;
    if (own === 'habit' && !ACTS[what.does].pose) story.did[who] = (story.did[who] ?? 0) + 1;
    this.#beats.push({ type: 'act', at: story.now, who, does: what.does, spot: at, own });
    if (own === 'scene') this.#happens({ type: 'does', who, does: what.does });
  }

  /**
   * Whether one could see that today: what it speaks of is there, and nobody has seen it so often already
   * that there are no other words left for it. Null: not today.
   */
  #can(does: ActId, who: PersonId, cast: Cast = { owner: this.facts.owner || null, comer: who }): ActId | null {
    const { sees, row, pose } = ACTS[does];
    const when = WHEN[does];
    if (when !== undefined && !holds(when, this.#now(cast))) return null;
    if (row !== undefined && !this.#fits(row, who)) return null;
    return pose === true || (this.story.often[does] ?? 0) < Math.min(TWICE, row === undefined ? sees.length : 1) ? does : null;
  }

  /** Of several things for the same person the last one that fits is meant. */
  #together(run: Run, all: readonly Asked[], aside: boolean): void {
    const now = this.#now(run, run.time, run.heard);
    const each = new Map<PersonId, Asked>();
    for (const doing of all) {
      const who = whoIs(doing.who, run);
      if (who === null || (doing.if !== undefined && !holds(doing.if, now))) continue;
      // What takes something for granted that isn't so leaves it to the row above.
      if (typeof doing.says === 'string' && each.has(who) && !this.#fits(doing.says, who)) continue;
      if (doing.says !== undefined || !each.has(who) || this.#can(own(doing.does, who), who, run) !== null) each.set(who, doing);
    }
    for (const [who, doing] of each) this.#performs(run, who, doing, aside);
  }

  /** What a scene asks of somebody. Whoever isn't here and isn't told where to be stays away, and whoever has gone until something brings them back. */
  #performs(run: Run, who: PersonId, doing: Asked, aside: boolean): void {
    const { story } = this;
    const body = story.bodies[who];
    if (body === undefined && doing.at === undefined && !PLACES.has(who)) return;
    const asked = own(doing.does, who);
    const { comes, leaves, out } = ACTS[asked];
    if (comes !== true && (story.gone.includes(who) || body?.now.at === 'away' || (body !== undefined && this.#going(body) && body.now.does !== asked))) return;
    const goesOn = body !== undefined && body.own === 'scene' && body.now.does === asked;
    // What nobody wants to see a third time they do without anybody having to look. The light and the street needn't.
    const does = goesOn ? asked : this.#can(asked, who, run)
      ?? (PLACES.has(who) ? null : leaves ? 'any.goes' : out ? 'any.goes out' : comes ? 'any.comes' : this.#restOf(who, doing.at ?? body?.now.at ?? 'gate'));
    if (does === null) return;
    if (comes === true) story.gone = story.gone.filter((one) => one !== who);
    const what = { does, at: doing.at ?? body?.now.at ?? 'street', with: doing.with ?? null, looks: this.#eyes(doing, run) };
    // Not even stand there: then they do it without anybody being told.
    this.#does(who, what, goesOn || this.#can(does, who, run) !== null ? 'scene' : 'rest');
    const { at, until } = story.bodies[who]!.now;
    if (!aside) run.does[who] = { ...what, at, until: run.time + until - story.now };
    const line = this.#line(who, doing.says);
    if (line === null) return;
    if (this.#turn({ who, said: null, scene: line, run: run.key, hush: 0 })) run.open += 1;
  }

  /** On the way out. Whatever else there was to do, they have left it. */
  #going({ now: { does } }: Body): boolean {
    return ACTS[does].leaves === true || ACTS[does].out === true;
  }

  #eyes({ looks, says }: Pick<Asked, 'looks' | 'says'>, cast: Cast): string | null {
    return looks === undefined ? (says === undefined ? null : 'you') : whoIs(looks, cast);
  }

  /** The first of these nobody has heard. One alone is said, unless it has been. */
  #line(who: PersonId, says: Says | undefined): SceneId | null {
    if (says === undefined) return null;
    if (typeof says !== 'string') return nextScene(says, this.#about({ who, job: this.story.you.job }), this.#told);
    return this.#fits(says, who) && (this.#told[`${says}~scene`] === undefined || SCENES[says].tags.includes('runner')) ? says : null;
  }

  // ---- Scenes ---------------------------------------------------------------------------------------

  /** Whether it goes on by itself in a moment. Otherwise it is waiting for you, and so nobody has to wait for it. */
  #moves(run: Run): boolean {
    const { until } = this.#step(run);
    return until === undefined || soon(until);
  }

  #scene(id: string): Scene {
    const found = this.#script.scenes.find((one) => one.id === id);
    if (found === undefined) throw new Error(`There is no scene '${id}'`);
    return found;
  }

  #step({ id, step }: Run): Step {
    const found = this.#scene(id).steps.find(({ name }) => name === step);
    if (found === undefined) throw new Error(`The scene '${id}' has no step '${step}'`);
    return found;
  }

  /** Every condition this run is waiting for, and where it stands. */
  *#waitsFor(scene: Scene, step: Step): Generator<[Cond, string]> {
    if (step.until !== undefined) yield [step.until, 'until'];
    if (typeof step.then === 'object') for (const [i, one] of step.then.entries()) if (one.if !== undefined) yield [one.if, `then${i}`];
    for (const [i, { when }] of (step.meanwhile ?? []).entries()) yield [when, `aside${i}`];
    for (const [i, { when }] of (scene.meanwhile ?? []).entries()) yield [when, `scene${i}`];
  }

  #castOf(scene: Scene, cast: Cast): PersonId[] {
    return scene.cast.map((one) => whoIs(one, cast)).filter((one) => one !== null);
  }

  #held(who: PersonId): boolean {
    return this.story.runs.some((run) => this.#castOf(this.#scene(run.id), run).includes(who));
  }

  /** Whether another scene has taken somebody of theirs away. One that comes later was let in for a reason. */
  #paused(run: Run): boolean {
    const mine = this.#castOf(this.#scene(run.id), run);
    return this.story.runs.some((other) => other.key > run.key && this.#castOf(this.#scene(other.id), other).some((one) => mine.includes(one)));
  }

  #begins(): void {
    const { story } = this;
    for (const due of [...story.dues]) {
      const scene = this.#scene(due.id);
      // What another scene has told meanwhile is told.
      if (!story.dues.includes(due)) continue;
      if (this.#may(scene, due)) this.#starts(scene, due);
      // Once a visit is once a visit: what has been played doesn't wait for its turn again.
      else if (story.now - due.at < (scene.keeps ?? 0) && this.#again(scene, due.job)) continue;
      story.dues = story.dues.filter((one) => one !== due);
    }
    // Nobody notices whether something begins now or in a moment.
    if (Math.round(story.now / BEAT) % LOOKS !== 0) return;
    const { owner, waiting: [comer = null] } = this.facts;
    const due = { at: story.now, owner: owner === '' ? null : owner, comer, job: story.you.job };
    for (const scene of this.#script.scenes) if (scene.on === undefined && scene.rank !== 'street' && this.#may(scene, { id: scene.id, ...due })) this.#starts(scene, { id: scene.id, ...due });
    // What goes by out there goes by in no order.
    if (story.now - story.street < STREET) return;
    const street = this.#script.scenes.filter((scene) => scene.on === undefined && scene.rank === 'street' && this.#may(scene, { id: scene.id, ...due }));
    if (street.length === 0) return;
    const scene = stream(story.chance, 'story').pick(street);
    this.#starts(scene, { id: scene.id, ...due });
  }

  /** Whoever has their hand in yours goes nowhere, and wipes no number plates. */
  get #shakes(): boolean {
    return this.facts.stage === 'haggle';
  }

  #again({ id, again }: Scene, job: number | null): boolean {
    const last = this.story.played[id];
    if (last === undefined) return true;
    if (typeof again === 'number') return this.story.now - last.at >= again;
    return again === 'day' ? last.day !== this.#state.days?.number : again === 'visit' && last.visit !== job;
  }

  #may(scene: Scene, due: Due): boolean {
    const { runs, bodies } = this.story;
    if (!this.#again(scene, due.job) || runs.some(({ id }) => id === scene.id)) return false;
    // While the shutter is down only what is about the shutter goes on.
    if (!this.facts.open && scene.rank !== 'start') return false;
    if ((scene.needs ?? []).some((one) => { const who = whoIs(one, due); return who === null || bodies[who] === undefined || bodies[who].now.at === 'away'; })) return false;
    if (scene.if !== undefined && !holds(scene.if, this.#now(due))) return false;
    // The street doesn't put itself between two sentences, and it doesn't perform.
    if (scene.rank === 'street' && scene.on === undefined && runs.some((run) => this.#acts(run))) return false;
    const mine = this.#castOf(scene, due);
    if (this.#shakes) {
      // What is between the two of you may begin, and besides that only what you ask for or what comes in by the gate.
      const ofItself = [scene.on ?? []].flat().every(({ on }) => on === 'you.looks');
      if (mine.includes(this.facts.owner) ? RANKS[scene.rank] < RANKS.visit : ofItself && RANKS[scene.rank] < RANKS.start) return false;
    }
    return !runs.some((run) => {
      const other = this.#scene(run.id);
      // Whoever only waits for you has time for whatever you do instead.
      const waits = scene.on !== undefined && !this.#moves(run) && this.#step(run).quiet !== true;
      return RANKS[other.rank] >= RANKS[scene.rank] && !waits && this.#castOf(other, run).some((one) => mine.includes(one));
    });
  }

  #starts(scene: Scene, { owner, comer, job }: Due): void {
    const { story } = this;
    story.played[scene.id] = { at: story.now, visit: job, day: this.#state.days?.number ?? 0 };
    if (scene.tells !== undefined) story.dues = story.dues.filter((one) => one.comer !== comer || this.#scene(one.id).tells !== scene.tells);
    const run: Run = { key: story.next++, id: scene.id, step: '', time: 0, owner, comer, job, heard: [], aside: [], does: {}, open: 0 };
    story.runs.push(run);
    if (scene.rank === 'street') story.street = story.now;
    // What it says in its own way nobody says again.
    if (scene.instead !== undefined) story.mouth.turns = story.mouth.turns.filter(({ said }) => said === null || !scene.instead!.includes(said.line));
    this.#enters(run, scene.steps[0]!);
  }

  #instead(line: LineId): boolean {
    return this.story.runs.some(({ id }) => this.#scene(id).instead?.includes(line) === true);
  }

  #enters(run: Run, step: Step): void {
    const { story } = this;
    story.mouth.turns = story.mouth.turns.filter((one) => one.run !== run.key);
    Object.assign(run, { step: step.name, time: 0, heard: run.heard.filter((one) => one.startsWith('scene')), aside: run.aside.filter((one) => one.startsWith('scene')), does: {}, open: 0 });
    if (step.order !== undefined) story.orders.push({ what: step.order, who: run.comer });
    this.#together(run, step.does ?? [], false);
  }

  #goesOn(run: Run): void {
    const scene = this.#scene(run.id);
    if (this.#paused(run)) {
      // The street doesn't wait until somebody has time to look.
      if (scene.rank === 'street') this.#ends(run);
      return;
    }
    run.time += BEAT;
    this.#gaveUp(run);
    for (let steps = 0; steps < HASTE; steps++) {
      const step = this.#step(run);
      // Null is the end of the scene, and undefined is nothing yet.
      let next = this.#aside(run, step.meanwhile ?? [], 'aside');
      if (next === undefined) next = this.#aside(run, scene.meanwhile ?? [], 'scene');
      if (next === undefined && this.#over(run, step)) next = this.#next(run, scene, step);
      if (next === undefined) return this.#holdOn(run);
      if (next === null) return this.#ends(run);
      this.#enters(run, next);
      // Whatever a step waits for has to have happened after it began, so it begins with a look round.
    }
  }

  /** Whoever has gone out with a sentence on their lips has not said it, and nobody waits for it. */
  #gaveUp(run: Run): void {
    const { bodies, mouth } = this.story;
    if (run.open === 0 || mouth.speaks === run.key) return;
    mouth.turns = mouth.turns.filter((one) => one.run !== run.key || (one.who in bodies && bodies[one.who]!.now.at !== 'away'));
    run.open = mouth.turns.filter((one) => one.run === run.key).length;
  }

  #over(run: Run, { until }: Step): boolean {
    const step = this.#step(run);
    if (step.quiet === true && run.heard.includes('spoken')) return true;
    if (until !== undefined) return holds(until, this.#now(run, run.time, run.heard), 'until');
    return run.open === 0 && Object.values(run.does).every((one) => run.time >= one.until);
  }

  #aside(run: Run, all: readonly Meanwhile[], kind: 'aside' | 'scene'): Step | null | undefined {
    for (const [i, { when, does, go }] of all.entries()) {
      const id = `${kind}${i}`;
      if (run.aside.includes(id) || !holds(when, this.#now(run, run.time, run.heard), id)) continue;
      run.aside.push(id);
      this.#together(run, does ?? [], true);
      if (go !== undefined) return this.#named(run, go);
    }
    return undefined;
  }

  #next(run: Run, scene: Scene, step: Step): Step | null {
    const { then } = step;
    if (typeof then === 'string') return this.#named(run, then);
    const go = then?.find((one, i) => one.if === undefined || holds(one.if, this.#now(run, run.time, run.heard), `then${i}`))?.go;
    if (go !== undefined) return this.#named(run, go);
    return scene.steps[scene.steps.indexOf(step) + 1] ?? null;
  }

  #named(run: Run, name: string): Step | null {
    if (name === 'end') return null;
    return this.#step({ ...run, step: name });
  }

  /** Whoever was called away for a moment goes back to what the step had asked of them, unless they have gone out meanwhile. */
  #holdOn(run: Run): void {
    const { story } = this;
    for (const [who, what] of Object.entries(run.does)) {
      const body = story.bodies[who];
      if (body === undefined || body.now.does === what.does || story.now < body.now.until || story.mouth.now?.who === who || body.now.at === 'away' || this.#going(body)) continue;
      const { does, at, with: thing, looks } = what;
      story.bodies[who] = { ...body, own: 'scene', now: { does, at, with: thing, looks, since: story.now, until: story.now } };
    }
  }

  #ends(run: Run): void {
    const { story } = this;
    story.runs = story.runs.filter((one) => one !== run);
    story.mouth.turns = story.mouth.turns.filter((one) => one.run !== run.key);
    for (const who of this.#castOf(this.#scene(run.id), run)) {
      const body = story.bodies[who];
      if (body === undefined || ACTS[body.now.does].leaves === true) continue;
      if (PLACES.has(who)) delete story.bodies[who];
      else body.own = 'rest';
    }
  }

  // ---- What they say --------------------------------------------------------------------------------

  #turn(turn: Turn): boolean {
    this.story.mouth.turns.push(turn);
    return true;
  }

  /** Whether a silence is part of a scene right now. */
  get hushed(): boolean {
    return this.story.runs.some((run) => this.#step(run).quiet === true && !run.heard.includes('spoken') && !this.#paused(run));
  }

  /** The line that is being said comes to its end. */
  #speaks(): void {
    const { mouth, now } = this.story;
    if (mouth.now === null || now < mouth.now.until) return;
    this.#done(mouth.hush);
  }

  #done(hush: number): void {
    const { story } = this;
    const { who, id } = story.mouth.now!;
    shut(story, hush);
    const run = story.runs.find((one) => one.key === story.mouth.speaks);
    if (run !== undefined) run.open = Math.max(0, run.open - 1);
    story.mouth.speaks = null;
    this.#happens({ type: 'said', who, line: id });
  }

  #says(): void {
    const { story } = this;
    const { mouth } = story;
    if (mouth.now !== null || mouth.turns.length === 0 || story.now < mouth.free || this.hushed) return;
    // Whoever is out for a walk and has something to say about their car puts their head in.
    for (const { who, said } of mouth.turns) if (said !== null && story.out.includes(who) && story.bodies[who]?.now.at === 'away') this.#does(who, { does: this.#can('any.looks in', who) ?? 'any.comes', at: 'gate', with: null, looks: 'you' }, 'scene');
    const at = mouth.turns.findIndex((turn) => turn.who in story.bodies && story.bodies[turn.who]!.now.at !== 'away' && belongs(turn, this.facts.stage));
    if (at < 0) return;
    const [turn] = mouth.turns.splice(at, 1);
    this.#opens(turn!);
  }

  #opens(turn: Turn): void {
    const { story } = this;
    const { who, said } = turn;
    const speech = speak(turn, story.now, this.#about({ who, job: said?.job ?? story.you.job }), this.#told);
    const again = said !== null && this.#repeats(speech);
    if (again) Object.assign(speech, { bubbles: [], until: story.now + ACTS['any.said so'].takes });
    story.mouth.now = speech;
    story.mouth.speaks = turn.run;
    if (again && !this.#going(story.bodies[who]!)) this.#does(who, { does: this.#can('any.said so', who) ?? actOf(who, 'says'), at: story.bodies[who]!.now.at, with: null, looks: 'you' }, 'scene');
    else if (said !== null) turn.hush += this.#bears(who, said.line, speech);
    story.mouth.hush = turn.hush;
    this.#beats.push({ type: 'line', ...speech });
  }

  /** Whether they have said exactly that a moment ago. You have asked twice, and they answer once. */
  #repeats({ who, bubbles }: Speech): boolean {
    const { mouth, now } = this.story;
    const text = bubbles.join(' ');
    if (text === '') return false;
    mouth.said = mouth.said.filter(({ at }) => now - at < REMEMBERS);
    const again = mouth.said.some((one) => one.who === who && one.text === text);
    mouth.said.push({ who, text, at: now });
    return again;
  }

  /** What the body does with it. */
  #bears(who: PersonId, line: LineId, speech: Speech): number {
    const { story } = this;
    const cast: Cast = { owner: who, comer: who };
    const found = [who, 'anybody'].flatMap((one) => this.#script.bearings.filter((bearing) => bearing.who === one && (Array.isArray(bearing.line) ? bearing.line.includes(line) : bearing.line === line)))
      .find((one) => one.if === undefined || holds(one.if, this.#now(cast)));
    const seen = found === undefined ? null : this.#can(found.does, who);
    const body = story.bodies[who]!;
    if (this.#going(body)) return found?.hush ?? 0;
    const what = { does: seen ?? actOf(who, 'says'), at: found?.at ?? body.now.at, with: found?.with ?? null, looks: found?.looks ?? 'you' };
    const lasts = Math.max(speech.until - story.now, seen === null ? 0 : ACTS[what.does].takes);
    // Somebody who only opens their mouth isn't doing anything worth telling.
    if (seen === null) story.bodies[who] = { ...body, now: { ...what, since: story.now, until: story.now + lasts } };
    else this.#does(who, what, 'scene', lasts);
    return found?.hush ?? 0;
  }

  // ---- Of their own accord --------------------------------------------------------------------------

  /** Something about nothing, when nobody has said anything for a while. */
  #chats(): void {
    const { story, facts } = this;
    const { mouth, you } = story;
    // Whoever has just been shown in says first what they have come for.
    if (mouth.now !== null || mouth.turns.length > 0 || story.orders.length > 0 || facts.loud || this.hushed || facts.shakes > 0 && facts.stage === 'haggle') return;
    if (facts.silent < SMALL.reason) return;
    const key = `${you.job}`;
    const said = mouth.small[key] ?? 0;
    if (said >= SMALL.visit) return;
    const bored = facts.silent >= Math.min(SMALL.most, SMALL.first + SMALL.more * said);
    const idle: Talk[] = [];
    let next: Talk | null = null;
    for (const talk of this.#script.talks) {
      const { who } = SCENES[talk.says];
      const body = story.bodies[who];
      if (body === undefined || body.now.at === 'away' || this.#held(who) || (body.own === 'scene' && story.now < body.now.until)) continue;
      const reason = pressing(talk.if);
      if (!reason && !bored) continue;
      if (talk.if !== undefined && !holds(talk.if, this.#now({ owner: who, comer: null }))) continue;
      if (this.#line(who, [talk.says]) === null) continue;
      if (reason) {
        next = talk;
        break;
      }
      if (idle.push(talk) >= CHOICE) break;
    }
    if (next === null && idle.length === 0) return;
    next ??= stream(story.chance, 'story').pick(idle);
    const { says, does, at, with: thing, looks, hush } = next;
    const { who } = SCENES[says];
    mouth.small[key] = said + 1;
    const body = story.bodies[who]!;
    // What they have just done they need not do again to talk about it.
    if (does !== undefined && does !== body.last && story.now - (story.acts[does] ?? -Infinity) > JUST && this.#anew(who, does) && this.#can(does, who) !== null) this.#does(who, { does, at: at ?? body.now.at, with: thing ?? null, looks: looks ?? 'you' }, 'habit');
    this.#opens({ who, said: null, scene: says, run: null, hush: hush ?? 0 });
  }

  #own(): void {
    const { story } = this;
    const hushed = this.hushed;
    for (const [who, body] of Object.entries(story.bodies)) {
      if (PLACES.has(who) || body.now.at === 'away' || this.#held(who) || story.mouth.now?.who === who || story.mouth.turns.some((one) => one.who === who)) continue;
      if (story.now < body.now.until && body.own === 'scene' || (this.#shakes && who === this.facts.owner)) continue;
      const rng = stream(story.chance, 'story');
      if (body.own !== 'rest' && story.now >= body.now.until) {
        this.#rests(who, body, rng.range(...REST));
        continue;
      }
      // Nobody turns a page in the middle of a silence.
      if (hushed && body.own !== 'rest') continue;
      const rests = story.now < body.now.until;
      const all = hushed ? [] : this.#habits(who, body, rests ? LOUDEST : 0);
      const loud = all.filter(({ pull = 1 }) => pull >= LOUDEST);
      if (loud.length === 0 && rests) continue;
      const from = loud.length > 0 ? loud : all;
      if (from.length === 0) {
        this.#rests(who, body, rng.range(...REST));
        continue;
      }
      let roll = rng.next() * from.reduce((sum, { pull = 1 }) => sum + pull, 0);
      const { does, at, with: thing, looks } = from.find(({ pull = 1 }) => (roll -= pull) < 0) ?? from.at(-1)!;
      this.#does(who, { does: own(does, who), at: at === undefined ? body.now.at : this.#free(who, at)!, with: thing ?? null, looks: whoIs(looks ?? 'nothing', { owner: this.facts.owner || null, comer: null }) }, 'habit');
    }
  }

  #rests(who: PersonId, body: Body, seconds: number): void {
    const { now } = this.story;
    body.own = 'rest';
    body.now = { does: this.#restOf(who, body.now.at), at: body.now.at, with: null, looks: 'hands', since: now, until: now + seconds };
  }

  /** Nobody leans on a car that isn't there. */
  #free(who: PersonId, places: readonly SpotId[]): SpotId | undefined {
    const car = this.facts.stage !== 'none';
    return places.find((one) => (car || SPOTS[one].car !== true) && this.#room(who, one, false) === one);
  }

  /** Nobody begins a day with what they did on the last one. */
  #anew(who: PersonId, does: ActId): boolean {
    const { did, before } = this.story;
    return (did[who] ?? 0) >= ANEW || ACTS[does].pose === true || !before.includes(does);
  }

  /** What they could do now. `least`: only what pulls at least so hard. */
  #habits(who: PersonId, body: Body, least: number): Habit[] {
    const { story, facts } = this;
    const mine = (this.#ways.get(who) ?? this.#ways.get('anybody') ?? []).filter(({ pull = 1 }) => pull >= least);
    if (mine.length === 0) return [];
    // To each person it is their own car, or it isn't.
    const car = facts.owner === who;
    const theirs = Object.create(facts, { near: { value: car && facts.near }, tea: { value: car && facts.tea } }) as Facts;
    const now: Now = { ...this.#now({ owner: facts.owner || null, comer: who }), facts: theirs };
    return mine.filter(({ does: any, at, rest, if: reason }) => {
      const does = own(any, who);
      return does !== body.last && story.now - (story.acts[does] ?? -Infinity) >= rest && this.#anew(who, does)
        && (at === undefined || this.#free(who, at) !== undefined) && (reason === undefined || holds(reason, now)) && this.#can(does, who) !== null;
    });
  }
}

const own = (does: ActId, who: PersonId): ActId => (does.startsWith('any.') ? actOf(who, does.slice(4)) : does);

function distance(from: SpotId, to: SpotId): number {
  const [[x, , z], [u, , w]] = [SPOTS[from].at, SPOTS[to].at];
  return Math.hypot(u - x, w - z);
}

/** A clock that has nearly run down, or a silence that is nearly long enough. */
function soon(cond: Cond): boolean {
  if ('any' in cond) return cond.any.some(soon);
  if ('all' in cond) return cond.all.every(soon);
  return ('after' in cond && cond.after <= MOMENT) || ('still' in cond && cond.still <= MOMENT);
}

/** Whether a row asks for something that has only just happened. Then it doesn't wait for a silence. */
function pressing(cond: Cond | undefined): boolean {
  if (cond === undefined) return false;
  if ('all' in cond) return cond.all.some(pressing);
  if ('any' in cond) return cond.any.every(pressing);
  return 'lately' in cond || ('played' in cond && (cond.within ?? Infinity) < 200);
}

