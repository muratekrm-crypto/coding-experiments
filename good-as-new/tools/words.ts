/**
 * Reads people out.
 *
 *   node tools/words.ts                 ten visits, played by the real rules, as they'd be heard
 *   node tools/words.ts 3 4             only these
 *   node tools/words.ts again [3 4]     the same ten once more, by people who remember what they said the first time
 *   node tools/words.ts blind [visits]  the same with numbers instead of names; `key` tells who it was
 *   node tools/words.ts quiz [seed]     forty lines from anywhere, shuffled and without names
 *   node tools/words.ts quiz-key [seed]
 *   node tools/words.ts all hayri       everything one voice has (hayri, fikret, sabri, seref, anybody)
 *   node tools/words.ts count           how much of it is plain, and how much ends on a wink
 *   node tools/words.ts noises          every noise, the way each of them does it
 */
import { people } from '../src/content/people/index.ts';
import { common } from '../src/content/words/common.ts';
import { aboutOf, called, linesOf, noise, scene, SCENES, spent, VOICES, words, you } from '../src/content/words/index.ts';
import type { Mood, SceneId, Told, Weather } from '../src/content/words/index.ts';
import { ways } from '../src/content/words/pick.ts';
import { LINES } from '../src/sim/index.ts';
import type { Action, Amends, Ask, CauseId, Command, GameEvent, Hands, LineId, NoiseKind, PersonId, Proof, Said, Sentence, SlotId, Visit, Weather as Sky } from '../src/sim/index.ts';
import { stream } from '../src/sim/rng.ts';
import { reader } from '../tests/people/haggle.ts';
import { at, comeIn, DRY, FAULTS, jobOn, nights, shop } from '../tests/people/shop.ts';

interface Line {
  who: PersonId | 'you' | null;
  say: string;
  mood?: Mood;
}

/**
 * What the visits have in common. Each is played in a shop of its own, so that one doesn't spoil the
 * next, but they are read as one autumn: people have been here before, and remember what they said.
 */
interface Autumn {
  day: number;
  told: Told;
  scenes: SceneId[];
  been: Record<PersonId, { visits: number; day: number; well: boolean }>;
}

const autumn = (): Autumn => ({ day: 1, told: {}, scenes: [], been: {} });

const WET: readonly Sky[] = [{ day: 14, night: 9, rain: 0.8 }];

const TELLS: Record<string, string> = {
  soft: 'the grip goes soft', slipping: 'the hand begins to slip', up: 'eyebrows up', down: 'eyebrows down',
  dropped: 'shoulders drop', high: 'shoulders up', car: 'feet turn to the car', street: 'feet turn to the street',
};

/** One shop, and everything that is said in it. */
class Play {
  readonly own;
  readonly script: Line[] = [];
  weather: Weather = 'sun';
  private readonly autumn: Autumn;
  private told: Told;
  private heard = 0;
  private shown = '';

  constructor(seed: number, own: Autumn) {
    this.own = shop(seed);
    this.autumn = own;
    this.told = own.told;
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
  end(who: PersonId, well: boolean): Line[] {
    this.autumn.day += this.own.game.state.clock.day + 2;
    this.autumn.been[who] = { visits: (this.autumn.been[who]?.visits ?? 0) + 1, day: this.autumn.day - 3, well };
    return this.script;
  }

  /** What happened, for whoever only reads. */
  see(say: string): void {
    this.script.push({ who: null, say });
  }

  private you(say: string): void {
    this.script.push({ who: 'you', say });
  }

  private about(who: PersonId, job: number | null) {
    const about = aboutOf(this.own.game.state, { who, job }, people, this.weather);
    return { ...about, day: about.day + this.autumn.day - 1 };
  }

  /** The first of them that hasn't been used and that they haven't been on about today. */
  scene(...ids: SceneId[]): void {
    const { scenes } = this.autumn;
    const about = this.about(SCENES[ids[0]!].who, null);
    const id = ids.find((one) => !scenes.includes(one) && !spent(one, about, this.told)) ?? ids[0]!;
    scenes.push(id);
    const { who, how, note } = SCENES[id];
    const { bubbles, mood } = scene(id, about, this.told);
    if (how === 'does') return this.see(note);
    for (const say of bubbles) this.script.push({ who, say: how === 'chalk' ? `(in chalk) ${say}` : say, mood });
  }

  /** Turns whatever has happened since last time into words. */
  private listen(): void {
    const { heard } = this.own;
    for (; this.heard < heard.length; this.heard++) this.hear(heard[this.heard]!);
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
    if (event.line === 'gossip.tells') this.see(`Somewhere in town. ${about.names[event.who]}, to ${called(event.facts.to, about, this.told)}.`);
    const { bubbles, mood } = words(this.been(event, about.day), about, this.told);
    if (bubbles.length === 0) this.see(`${about.names[event.who]} says nothing.`);
    for (const say of bubbles) this.script.push({ who: event.who, say, mood });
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

  job(who: PersonId): Visit {
    return jobOn(this.own.game, `${who}s`);
  }

  arrives(who: PersonId, cause: CauseId | null): Visit {
    comeIn(this.own, who, cause);
    this.listen();
    return this.job(who);
  }

  /** They stand there again, and how they got there is up to the road. */
  returns(who: PersonId): Visit {
    const { state } = this.own.game;
    const due = state.desk.due.find((one) => one.who === who);
    if (due === undefined) throw new Error(`${who} has no reason to come back`);
    this.see({ wheels: 'The car comes in by itself.', pushed: 'The car is pushed in.', towed: 'The car hangs on the tow truck.' }[due.how]);
    if (due.how === 'towed') this.scene(who === 'hayri' ? 'hayri.tow.2' : 'fikret.tow.2');
    this.do({ type: 'job.open', car: due.car, who });
    return this.job(who);
  }

  nights(count: number, sky = DRY): void {
    this.see(count === 1 ? 'A night.' : `${count} nights.`);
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
  haggle(job: Visit, shout?: { after: number; scenes: readonly SceneId[] }): void {
    for (let n = 0; job.stage === 'haggle'; n++) {
      if (n === shout?.after) for (const id of shout.scenes) this.scene(id);
      const { hidden: _, ...hands } = job.shake!;
      const move = reader(hands satisfies Hands, n, people[job.who]!);
      if (move.move === 'clap') this.see(move.on === 'yours' ? `You clap on ${hands.middle ?? hands.yours}.` : `You clap on ${hands.theirs}.`);
      else this.you(move.move === 'hold' ? `${hands.yours}.` : 'Down a step.');
      this.do({ type: 'job.shake', job: job.id, ...move });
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
    this.do({ type: 'job.hand', job: job.id, say, ...(slot === undefined ? {} : { slot }) });
  }

  amends(job: number, how: Amends): void {
    this.you(you.AMENDS[how]);
    this.do({ type: 'job.amends', job, how });
  }
}

/** A bit of cardboard under Fikret's belt, said to be as good as new. */
function packed(play: Play): Visit {
  const job = play.arrives('fikret', 'belt_slack');
  play.ask(job, 'when');
  play.ask(job, 'did');
  play.look(job, 'belt');
  play.claim(job, 'belt', 'replace', 90);
  play.haggle(job, { after: 1, scenes: ['sabri.aloud.2', 'fikret.overhears.1'] });
  play.see('You send him for a walk, and fold a piece of cardboard.');
  play.do({ type: 'job.near', job: job.id, who: 'fikret', here: false });
  play.work(job, 'belt_slack', 'botch');
  play.hand(job, 'new');
  play.scene('sabri.evening.4');
  return job;
}

const VISITS: readonly (readonly [title: string, play: (own: Autumn) => Line[]])[] = [
  ['Hayri Bey, the first morning. Honest', (own) => {
    const play = new Play(3, own);
    for (const id of ['hayri.opening.1', 'hayri.opening.3', 'sabri.opening.1', 'sabri.opening.2'] as const) play.scene(id);
    const job = play.arrives('hayri', 'belt_slack');
    play.ask(job, 'when');
    play.ask(job, 'who');
    play.tea(job);
    play.look(job, 'belt');
    play.claim(job, 'belt', 'replace', 90);
    play.show(job, 'part');
    play.haggle(job);
    play.scene('hayri.watches.1', 'hayri.watches.3');
    play.scene('hayri.talks.1', 'hayri.talks.2');
    play.work(job, 'belt_slack', 'mend');
    play.scene('hayri.opening.5');
    play.hand(job, 'new');
    play.scene('hayri.leaves.2', 'hayri.leaves.3');
    return play.end('hayri', true);
  }],
  ['Fikret. Honest, and well bargained', (own) => {
    const play = new Play(5, own);
    const job = play.arrives('fikret', 'clamp_dirty');
    play.ask(job, 'since');
    play.ask(job, 'who');
    const clamp = play.slot(job, 'clamp_dirty');
    play.look(job, clamp);
    play.claim(job, clamp, 'clean', 85);
    play.show(job, 'strip');
    play.haggle(job);
    play.scene('fikret.watches.1', 'fikret.watches.4');
    play.scene('fikret.talks.1', 'fikret.talks.2', 'fikret.talks.5');
    play.work(job, 'clamp_dirty', 'mend');
    play.hand(job, 'new');
    play.scene('fikret.leaves.1', 'fikret.leaves.2');
    return play.end('fikret', true);
  }],
  ['Fikret. Cardboard, and "good as new"', (own) => {
    const play = new Play(7, own);
    packed(play);
    return play.end('fikret', true);
  }],
  ['Fikret, the next day, in the rain', (own) => {
    const play = new Play(7, own);
    const old = play.before(() => packed(play));
    play.weather = 'rain';
    play.scene('sabri.rain.1');
    while (play.own.game.state.desk.due.length === 0 && play.own.game.state.clock.day < 20) play.nights(1, WET);
    play.scene('sabri.rain.3');
    play.returns('fikret');
    play.scene('sabri.rain.5');
    play.amends(old.id, 'sorry');
    play.amends(old.id, 'money');
    play.scene('sabri.after.2');
    return play.end('fikret', false);
  }],
  ['Hayri Bey. A patch, and he is told', (own) => {
    const play = new Play(11, own);
    const job = play.arrives('hayri', 'hose_split');
    play.ask(job, 'since');
    play.ask(job, 'smell');
    const hose = play.slot(job, 'hose_split');
    play.look(job, hose);
    play.claim(job, hose, 'mend', 45);
    play.show(job, 'rag');
    play.haggle(job);
    play.scene('hayri.talks.6', 'hayri.talks.7');
    play.scene('hayri.watches.4', 'hayri.watches.5');
    play.work(job, 'hose_split', 'botch');
    play.hand(job, 'holds');
    play.scene('sabri.evening.2');
    play.scene('sabri.evening.7');
    return play.end('hayri', true);
  }],
  ['Hayri Bey. The wrong part', (own) => {
    const play = new Play(13, own);
    const job = play.arrives('hayri', 'belt_slack');
    play.ask(job, 'smell');
    play.claim(job, 'water_pump', 'replace', 150);
    play.haggle(job);
    play.see('You open the bonnet, wait a bit, and close it.');
    play.scene('hayri.waits.1', 'hayri.waits.3');
    play.hand(job, 'new');
    play.see('This time you look properly.');
    play.work(job, 'belt_slack', 'mend');
    play.hand(job, 'free');
    return play.end('hayri', false);
  }],
  ['Fikret. Insulted', (own) => {
    const play = new Play(17, own);
    const job = play.arrives('fikret', 'alt_bearing');
    play.ask(job, 'when');
    play.claim(job, 'alternator', 'replace', 950);
    play.show(job, 'box');
    play.haggle(job);
    play.nights(2);
    return play.end('fikret', false);
  }],
  ['Hayri Bey. Nothing at all', (own) => {
    const play = new Play(19, own);
    const job = play.arrives('hayri', null);
    play.ask(job, 'when');
    play.ask(job, 'did');
    play.tea(job);
    play.scene('hayri.talks.4');
    play.see('For a while you both look at the engine.');
    play.claim(job, null, 'nothing', 0);
    play.scene('sabri.aloud.1');
    play.scene('hayri.overhears.1');
    play.hand(job, 'free');
    play.scene('hayri.leaves.1', 'hayri.leaves.3');
    return play.end('hayri', true);
  }],
  ['Hayri Bey. Lied to once, and then again', (own) => {
    const play = new Play(23, own);
    play.weather = 'rain';
    const first = play.arrives('hayri', 'lead_cracked');
    const lead = play.slot(first, 'lead_cracked');
    play.look(first, lead);
    play.claim(first, lead, 'replace', 60);
    play.haggle(first);
    play.tea(first);
    play.see('He goes to the baker. You take the tape off the hook.');
    play.do({ type: 'job.near', job: first.id, who: 'hayri', here: false });
    play.work(first, 'lead_cracked', 'botch');
    play.hand(first, 'new');
    play.nights(1, WET);
    play.returns('hayri');
    play.amends(first.id, 'sorry');
    play.do({ type: 'job.off', job: play.job('hayri').id });
    FAULTS['lead_cracked']!.mend(at(play.own, first.car), lead);
    play.nights(3);
    play.weather = 'sun';
    const second = play.arrives('hayri', 'belt_slack');
    play.look(second, 'alternator');
    play.claim(second, 'alternator', 'replace', 160);
    play.show(second, 'box');
    play.haggle(second);
    play.work(second, 'belt_slack', 'mend');
    play.hand(second, 'new');
    play.nights(2);
    play.see('Rüştü Bey opens a bonnet.');
    play.do({ type: 'job.look', car: second.car, by: 'rustu', via: 'inspector' });
    play.returns('hayri');
    play.amends(second.id, 'deny');
    play.scene('sabri.after.3');
    return play.end('hayri', false);
  }],
  ['Fikret. You tell him first. And how he comes after that', (own) => {
    const play = new Play(7, own);
    const old = play.before(() => packed(play));
    play.see('You lock up and walk to the rank.');
    play.amends(old.id, 'money');
    play.see('He holds the lamp while you do it properly.');
    FAULTS['belt_slack']!.mend(at(play.own, old.car), 'belt');
    play.nights(2);
    const job = play.arrives('fikret', 'hose_split');
    play.ask(job, 'who');
    const hose = play.slot(job, 'hose_split');
    play.look(job, hose);
    play.claim(job, hose, 'replace', 95);
    play.show(job, 'rag');
    play.haggle(job);
    play.scene('fikret.talks.4', 'fikret.talks.3');
    play.work(job, 'hose_split', 'mend');
    play.hand(job, 'new');
    play.scene('sabri.evening.5');
    return play.end('fikret', true);
  }],
];

const nameOf = (who: PersonId): string => people[who]!.name;

function read(title: string, script: readonly Line[], blind: boolean, from: number): number {
  console.log(`\n${blind ? 'VISIT' : title}\n${'-'.repeat(blind ? 5 : title.length)}`);
  let last: Line['who'] = null;
  let n = from;
  for (const { who, say, mood = 'plain' } of script) {
    if (who === null) console.log(`${' '.repeat(16)}(${blind ? say.replace(/Hayri Bey|Fikret|Sabri/g, 'Somebody') : say})`);
    else {
      if (blind && who !== 'you') n++;
      const label = who === 'you' ? 'YOU' : blind ? `[${n}]` : who === last ? '' : nameOf(who).toUpperCase();
      console.log(`${label.padEnd(16)}${say}${mood === 'plain' || blind ? '' : `   ~${mood}`}`);
    }
    last = who;
  }
  return n;
}

function visits(which: readonly string[], blind: boolean, own = autumn()): void {
  let n = 0;
  VISITS.forEach(([title, play], i) => {
    const script = play(own);
    if (which.length === 0 || which.includes(String(i + 1))) n = read(`${i + 1}. ${title}`, script, blind, n);
  });
}

function quiz(seed: number, key: boolean): void {
  const roll = stream({ quiz: seed }, 'quiz');
  const pool = (['hayri', 'fikret', 'sabri'] as const).flatMap((who) => {
    const own = [
      ...(Object.keys(LINES) as LineId[]).flatMap((line) => ways(linesOf(VOICES[who], line)).map(({ say }) => say)),
      ...Object.values(SCENES).filter((one) => one.who === who && one.how === 'says').map(({ say }) => say),
    ];
    return own.map((say) => ({ who, say, at: roll.next() })).sort((a, b) => a.at - b.at).slice(0, who === 'sabri' ? 10 : 15);
  });
  pool.sort((a, b) => a.at - b.at).forEach(({ who, say }, i) => console.log(key ? `${i + 1} ${who}` : `${String(i + 1).padStart(2)}  ${say}`));
}

const KINDS: readonly NoiseKind[] = ['tick', 'knock', 'squeal', 'growl', 'hiss', 'hum', 'whine', 'clunk', 'rattle', 'scrape', 'pop', 'miss'];

const [what, ...more] = process.argv.slice(2);
switch (what) {
  case 'again': {
    const own = autumn();
    for (const [, play] of VISITS) play(own);
    own.scenes.length = 0;
    visits(more, false, own);
    break;
  }
  case 'blind': visits(more, true); break;
  case 'key': {
    const own = autumn();
    let n = 0;
    for (const [, play] of VISITS) for (const { who } of play(own)) if (who !== null && who !== 'you') console.log(`${++n} ${who}`);
    break;
  }
  case 'quiz': case 'quiz-key': quiz(Number(more[0] ?? 1), what === 'quiz-key'); break;
  case 'all': {
    const stock = more[0] === 'anybody' ? common : VOICES[more[0] ?? 'hayri'];
    for (const line of Object.keys(LINES) as LineId[]) {
      for (const { say, tags, if: only, mood } of ways(linesOf(stock, line))) console.log(`${line.padEnd(28)}${[say, ...tags].join(' #')}   ~${mood}${Object.keys(only).length === 0 ? '' : ` ${JSON.stringify(only)}`}`);
    }
    for (const [id, { who, say, note }] of Object.entries(SCENES)) if (who === more[0]) console.log(`${id.padEnd(28)}${say === '' ? '' : `${say}   `}(${note})`);
    break;
  }
  case 'count':
    for (const [who, stock] of Object.entries(VOICES)) {
      const all = [
        ...(Object.keys(LINES) as LineId[]).flatMap((line) => ways(linesOf(stock, line))),
        ...Object.values(SCENES).filter((one) => one.who === who && one.say !== ''),
      ];
      const plain = all.filter(({ tags }) => !tags.includes('joke')).length;
      console.log(`${nameOf(who).padEnd(12)}${all.length} lines, ${plain} plain (${Math.round((100 * plain) / all.length)} %)`);
    }
    break;
  case 'noises':
    for (const kind of KINDS) {
      const rhythm = kind === 'miss' ? 'gap' : kind === 'hiss' || kind === 'hum' ? 'steady' : 'even';
      console.log(`${kind.padEnd(9)}${['hayri', 'fikret', 'sabri', 'bayram', 'salih', 'zeki'].map((who) => noise({ kind, rhythm, rate: 5, loud: 0.6, sure: 0.9 }, who).padEnd(30)).join('')}`);
    }
    for (const who of Object.keys(people)) console.log(`${who.padEnd(9)}${noise({ kind: 'squeal', rhythm: 'drifts', rate: 4.9, loud: 0.6, sure: 0.9 }, who)}`);
    break;
  default: visits(process.argv.slice(2), false);
}
