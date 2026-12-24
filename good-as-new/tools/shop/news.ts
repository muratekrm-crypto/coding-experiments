/**
 * What happens without your doing, and what people say. The shop reads the events of the game here
 * and puts them into sentences. What is internal to the rules (`truth.out`, `job.sensed`) isn't told:
 * nobody would notice it.
 */
import { aboutOf, called, words } from '../../src/content/words/index.ts';
import type { Mood } from '../../src/content/words/index.ts';
import type { GameEvent, Hands as Grip, PersonId, Said, SlotId } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { Calendar } from './calendar.ts';
import { SHOWS } from './stops.ts';
import { cap, list, together } from './vary.ts';

const TONE: Record<Mood, string> = { plain: '', warm: ', warmly', cross: ', not amused', sad: ', quietly sad', sly: ', with a sideways look', loud: ', loudly', quiet: ', quietly' };

const BODY = {
  grip: { firm: '', soft: 'the grip goes soft', slipping: 'the hand begins to slip out of yours' },
  brows: { level: '', up: 'the eyebrows go up', down: 'the eyebrows come down' },
  shoulders: { level: '', dropped: 'the shoulders drop', high: 'the shoulders are up at the ears' },
  feet: { you: '', car: 'the feet turn to the car', street: 'the feet point to the street' },
} as const;

/** What the street hears isn't said in the shop. Only what is said in front of you can be heard. */
const AWAY: readonly Said['line'][] = ['gossip.tells'];

/** What gets to you without a car over the pit: somebody drives past, or stands in the door for a moment. */
export const isStreet = (event: GameEvent): boolean => event.type === 'echo.thanks' || (event.type === 'line.said' && /^(thanks|street)\./.test(event.line));

export class News {
  private readonly bench: Bench;
  readonly calendar: Calendar;
  constructor(bench: Bench) {
    this.bench = bench;
    this.calendar = new Calendar(bench, (who) => this.called(who));
  }

  /** Everything that has happened since the last time, in order. Speech stands on lines of its own. */
  tell(): string {
    const heard = this.bench.heard.splice(0);
    // A beat that drops out and comes back while you do one thing is a stumble.
    const back = heard.findLastIndex(({ type }) => type === 'cylinder.back');
    if (back > heard.findLastIndex(({ type }) => type === 'cylinder.dead')) for (let i = back - 1; i >= 0; i--) if (heard[i]!.type === 'cylinder.dead') { heard.splice(back, 1); heard.splice(i, 1); break; }
    // Whatever they still have to say, they say before they drive off.
    const leaves = (when: string) => heard.filter(({ type }) => type === when);
    const gone = [...leaves('job.handed'), ...leaves('job.left'), ...(leaves('job.left').length > 0 ? leaves('day.across') : [])];
    const events = [...heard.filter((event) => !gone.includes(event)), ...gone];
    const out: string[] = [];
    for (const event of events) {
      // Whoever says something else in the same breath isn't silent.
      const more = event.type === 'line.said' && events.some((one) => one !== event && one.type === 'line.said' && one.who === event.who);
      const line = this.one(event, more);
      // The same twice in one breath is once.
      if (line !== '' && out.at(-1) !== line) out.push(line);
    }
    return out.join('\n');
  }

  /** Of a day on which nobody was here, what the street had for you. What the cars did out there nobody has seen. */
  street(): string {
    this.bench.heard.splice(0, Infinity, ...this.bench.heard.filter(isStreet));
    return this.tell();
  }

  says(who: PersonId, bubbles: readonly string[], mood: Mood): string {
    return `${cap(this.bench.person(who))}${TONE[mood]}: "${bubbles.join(' ')}"`;
  }

  me(text: string): string { return `You: "${text}"`; }

  private one(event: GameEvent, more: boolean): string {
    const { bench } = this;
    const say = (key: string, ...shapes: readonly string[]) => bench.say(key, ...shapes);
    if (event.type === 'echo.thanks') return this.thanks(event);
    const day = bench.book.week === null ? null : this.calendar.tell(event);
    if (day !== null) return day;
    if ('car' in event && (!bench.hasCar || event.car !== bench.carId)) return '';
    this.remember(event);
    switch (event.type) {
      case 'line.said': return AWAY.includes(event.line) ? '' : this.speech(event, more);
      case 'engine.died': return say('died', 'The engine coughs and dies.', 'The engine stumbles, shakes and stops.');
      case 'engine.boiled': return !bench.on(event.slot) ? 'It boils over. Water and steam shoot out of the open filler, and you step back.' : say('boiled', `It boils. Steam and water shoot out of ${bench.the(event.slot)}, and you step back.`, `With a roar, water and steam come out of ${bench.the(event.slot)}.`);
      case 'engine.baked': return say('baked', 'The iron ticks, and there is a smell of hot paint.', 'It smells like a stove on the first cold day: paint, getting too hot.');
      case 'engine.laboured': return say('laboured', 'The engine groans, and turns as if through honey.', 'It drags, as if somebody had put the brakes on inside.');
      case 'cylinder.back': return say('beat back', 'The missing beat is back.', 'All four are there again.');
      case 'fluid.runs': return event.litres < 0.1 ? '' : `${bench.on(event.slot) ? `At ${bench.the(event.slot)}` : `Where ${bench.the(event.slot)} should be`}, ${{ coolant: 'water', oil: 'oil', fuel: 'petrol', brake: 'brake fluid' }[event.fluid]} runs out ${event.litres < 0.5 ? 'and drips on the floor' : event.litres < 1.5 ? 'in a thin stream' : 'as from a tap'}.`;
      case 'thing.struck': return `A bang under the bonnet. Something has flown against ${bench.the(event.slot)}.`;
      case 'thing.lost': return 'Something falls on the floor, and rolls away.';
      case 'car.stopped': return `While you are busy, Şeref looks in, and turns the key: ${SHOWS[event.why]}.`;
      case 'gasket.blown': return 'Something gives with a dull thump, deep inside. White vapour comes out of the exhaust.';
      case 'hose.burst': return `${cap(bench.the(event.slot))} bursts. For a moment there is nothing but steam.`;
      case 'belt.thrown': return 'A slap against the metal: the belt has jumped off, and hangs in rags.';
      case 'cylinder.dead': return say('stumbles', 'The engine stumbles, and goes on with a beat missing.', 'Something drops out of the beat, and stays out.');
      case 'patch.failed': return `The ${bench.game.content.materials[event.material]!.name.replace(/^an? /, '')} on ${bench.the(event.slot)} ${bench.game.content.materials[event.material]!.dies[event.why]}.`;
      case 'fluid.spilled': return event.litres < 0.1 ? '' : 'Something runs out onto the floor.';
      case 'job.shaken': return this.hands(event.who, event.hands);
      case 'job.left': return say('left', `${bench.person(event.who)} takes the key and goes. The car is gone with them.`, `The key, the door, the engine: ${bench.person(event.who)} is gone, and the car too.`);
      case 'job.agreed': return event.price > 0 ? say('agreed', `You have shaken on ${event.price}.`, `${event.price} it is. The hands come apart.`) : '';
      case 'job.handed': return together(
        event.paid > 0 ? `${event.paid} lira on the wing.` : '', say('drives off', `${bench.person(event.who)} drives off.`, `${bench.person(event.who)} gets in and rolls out of the gate.`),
      );
      case 'job.refused': return say('refused', 'Nobody reaches for the key. The car stays where it is.', 'The key stays on the wing.');
      // What is back in its place and only lacks its bolts looks finished to whoever put it there.
      case 'job.whole': return event.missing.length > 0 || event.loose.length === 0 ? '' : `(${cap(list(bench.boltList(event.loose)))}: not done up yet.)`;
      case 'money.moved': return event.what === 'back' ? `You count ${-event.amount} lira out of the tin.` : '';
      default: return '';
    }
  }

  /** What has broken in front of you. That is what "that was me" is about, later. */
  private remember(event: GameEvent): void {
    const { bench } = this;
    if (!bench.hasCar) return;
    const broke = (slot: SlotId, bad: number): void => { bench.book.mishaps.push({ car: bench.carId, slot, bad }); };
    switch (event.type) {
      case 'gasket.blown': return broke(event.slot, 5);
      case 'engine.baked': case 'engine.laboured': return broke(event.slot, 4);
      case 'hose.burst': case 'belt.thrown': return broke(event.slot, 3);
      case 'bolt.stripped': return broke(bench.spec.bolts[event.bolt]!.slot, 2);
      case 'engine.boiled': return broke(event.slot, 1);
      default:
    }
  }

  /** They let you know that it went well. Whoever says so in words does it in a line of their own. */
  private thanks({ who, by, how, with: gift }: Extract<GameEvent, { type: 'echo.thanks' }>): string {
    const { bench } = this;
    const name = bench.person(who);
    switch (how) {
      case 'passes': return bench.say('passes', `Outside, ${name} drives past.`, `${name} drives past the gate.`);
      case 'hoots': return bench.say('hoots', `Outside, ${name} drives past, and hoots.`, `A horn, twice. It is ${name}, going past.`);
      case 'leaves': return gift === null ? '' : `At the door lies ${gift}. From ${name}.`;
      case 'crosses': return `${bench.say('crosses', `${name} comes across the street, and stops beside you.`, `Somebody stands in the gate. It is ${name}.`)} (nod, or: that was me)`;
      case 'friend': return bench.say('friend', `${bench.person(by)} looks in.`, `${bench.person(by)} stops at the gate.`);
      case 'visit': return '';
    }
  }

  private speech(event: Said, more: boolean): string {
    const { bench } = this;
    const { state, content } = bench.game;
    const about = aboutOf(state, event, content.people!, bench.weatherOn(state.clock.day));
    const { bubbles, mood, seen } = words(event, about, bench.book.told);
    const name = bench.person(event.who);
    if (seen !== undefined) return bubbles.length === 0 ? seen : `${seen}\n${this.says(event.who, bubbles, mood)}`;
    if (bubbles.length === 0) return more ? '' : bench.say('says nothing', `${name} says nothing.`, `${name} looks at you, and is silent.`, `Not a word from ${name}.`);
    return `${this.says(event.who, bubbles, mood)}${event.line === 'claim.old_part' || event.line === 'hand.old_part' ? ' (give them the old one, or any one from the box, or: I threw it away)' : ''}`;
  }

  /** What a hand can be seen and felt to do. */
  private hands(who: PersonId, { tells, end, yours, theirs, middle, count }: Grip): string {
    if (end !== 'none') return '';
    const { bench } = this;
    const shown = [BODY.grip[tells.grip], BODY.brows[tells.brows], BODY.shoulders[tells.shoulders], BODY.feet[tells.feet]].filter((one) => one !== '');
    const name = bench.person(who);
    const numbers = middle !== null ? `Three hands on top of each other. Yours says ${yours}, theirs ${theirs}, and the one on top ${middle}.` : `You say ${yours}, ${name} ${theirs}.`;
    const body = shown.length > 0 ? `${cap(list(shown))}.`
      : bench.say('body calm', 'The grip is firm, the eyebrows level, the feet point at you.', 'A firm, dry hand. Nothing moves in the face, and the feet stay where they are.', 'Hand firm, shoulders level, feet towards you.');
    return together(count === 1 ? bench.say('takes hand', `${name} takes your hand.`, 'Two hands meet.') : bench.say('shake', 'Up and down.', 'The hands go up and down.', 'One more shake.', 'Down, and up again.'), numbers, body);
  }

  /** Somebody by the name others use for them. */
  called(who: PersonId): string {
    const { state, content } = this.bench.game;
    const passer = content.town?.passers.find(({ name }) => name === who);
    if (passer !== undefined) {
      const { told } = this.bench.book;
      const key = `called~${who}`;
      if (told[key] !== undefined) return who;
      told[key] = [state.clock.day];
      return passer.as;
    }
    return called(who, aboutOf(state, { who, job: null }, content.people!, this.bench.weatherOn(state.clock.day)), this.bench.book.told);
  }

  /** The same, however often the name has come up. */
  known(who: PersonId): string {
    const { state, content } = this.bench.game;
    return called(who, aboutOf(state, { who, job: null }, content.people!, this.bench.weatherOn(state.clock.day)), {});
  }
}
