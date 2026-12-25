/**
 * What the calendar does, in words: who comes, how, and who has stopped coming. It tells what somebody
 * at the gate would see. What a car did in the dark, and who talked about it, nobody has seen.
 */
import { nextScene, scene, SCENES } from '../../src/content/words/index.ts';
import type { About, SceneId } from '../../src/content/words/index.ts';
import type { CarId, DateOf, GameEvent, Happened, PersonId } from '../../src/sim/index.ts';
import { MONTHS } from './bench.ts';
import type { Bench } from './bench.ts';
import { cap, count, list, many, together } from './vary.ts';

type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dateIn = ({ day, month, weekday }: DateOf): string => `${DAYS[weekday]} ${day} ${MONTHS[month - 1]}`;

const SKY = {
  sun: ['Sun', 'A clear sky'], grey: ['Grey', 'Clouds, and no rain yet'], rain: ['Rain', 'Rain on the tin roof'], fog: ['Fog; the other side of the street is a guess', 'Fog'], snow: ['Snow', 'It snows'],
} as const;

const WORSE: Record<Happened['then'], number> = { stranded: 3, 'got help': 2, stopped: 1, 'drove on': 0 };
const THEN: Record<Happened['then'], string> = {
  stranded: ', and doesn\'t move again', 'got help': ', and somebody has to push', stopped: ' and has to stand there for a while', 'drove on': '',
};
/** Weeks nobody works in are told in as many lines as this. */
const ROOM = 5;

/** Whom one would notice in the street, and what one would say about it. */
export class Calendar {
  private readonly bench: Bench;
  private readonly called: (who: PersonId) => string;
  constructor(bench: Bench, called: (who: PersonId) => string) {
    this.bench = bench;
    this.called = called;
  }

  /** Null: it is no business of the calendar's. */
  tell(event: GameEvent): string | null {
    const { bench } = this;
    const say = (key: string, ...shapes: readonly string[]): string => bench.say(key, ...shapes);
    switch (event.type) {
      case 'day.began': return this.began(event);
      case 'day.arrives': return this.arrives(event);
      case 'day.waits': return say('sits', `${bench.person(event.who)} sits down on a stool by the gate.`, `${bench.person(event.who)} looks for the stool that doesn't wobble, and sits.`, `${bench.person(event.who)} takes a stool.`);
      case 'day.gone': return this.gone(event);
      case 'day.across': return this.across(event);
      case 'day.mended': return event.by === 'you' ? `On a Sunday, when nobody is looking, you put right what is wrong with ${this.car(event.car)}. It costs you ${event.cost}.` : '';
      case 'day.quiet': return say('quiet', 'The street is quiet. Nobody else is coming today.', 'That was everybody for today.', 'Nobody in the street, and nobody at the gate.');
      case 'day.inspected': return say('inspected', `Rüştü Bey puts his lamp under the bonnet of ${bench.person(event.who)}. The whole queue leans over.`, `Next is ${bench.person(event.who)}. Bonnet up, lamp in, and everybody looks.`, `${bench.person(event.who)}, bonnet up. Rüştü Bey takes his time.`);
      case 'truth.out': return this.shown(event);
      case 'day.overnight': return event.stays ? `${bench.person(event.who)} leaves you the key and walks home.` : '';
      case 'day.stays': return event.here ? `${cap(this.car(event.car))} stays here for the night.` : `${bench.person(event.who)} takes the car home as it is, and will be back in the morning.`;
      case 'rent.due': return `It is Saturday, and there is a space under the glass on the table: ${event.amount} for the rent${event.owed > 0 ? `, and one from last time` : ''}.`;
      case 'rent.paid': return `${event.amount} lira under the glass. ${event.owed > 0 ? 'That was the old one. This one is still open.' : say('rent paid', 'Sabri Usta counts it with one finger, without picking it up.', 'Sabri Usta moves the glass a little, so that it stands in the middle.')}`;
      case 'rent.taken': return `Under the glass on the table lies a receipt in Sabri Usta's handwriting: ${event.amount}. The tin is lighter by as much.`;
      case 'rent.owed': return event.owed > 1 ? 'There is nothing under the glass, for the second time.' : 'There is nothing under the glass. Sabri Usta lifts it, looks, and puts it down again.';
      case 'rent.worked': return event.what === 'oil' ? 'Sabri Usta nods. You will do an oil change for it, one of his.' : 'Sabri Usta puts a crate of bolts in front of you, all sizes, all mixed. When it is sorted, the rent is forgotten.';
      case 'day.closed': return `You count the tin. ${event.took === 0 ? 'Nothing came in' : `${event.took} came in`}${event.gave === 0 ? '' : `, ${event.gave} went out`}. ${event.left > 0 ? `${event.left} lira are in it.` : event.left === 0 ? 'It is empty.' : `It is empty, and ${-event.left} stand in the parts book.`}`;
      case 'days.over': return this.over(event);
      case 'day.swapped': return '';
      default: return null;
    }
  }

  /** What has to be explained is explained the first time. */
  private once(key: string, text: string): string {
    const { turns } = this.bench.book;
    if (turns[`once ${key}`] !== undefined) return '';
    turns[`once ${key}`] = 1;
    return text;
  }

  // -- The morning -----------------------------------------------------------------------------

  private began({ number, date, weather, night }: Of<'day.began'>): string {
    const { bench } = this;
    const sky = `${bench.say(`sky ${weather.look}`, ...SKY[weather.look])}, ${weather.day < 0 ? `${-weather.day} below zero` : `${weather.day} degrees`}${weather.rain >= 0.8 ? ', and it comes down in buckets' : ''}.`;
    const seen: string[] = [];
    if (night?.shoeWas === 'thrown') seen.push(`There is a shoe on the roof. It is ${bench.person(night.shoe?.by ?? '')}'s.${this.once('shoe', ' People here throw one when they have been cheated.')}`);
    if (night?.shoeWas === 'gone') seen.push('The shoe is gone from the roof.');
    if (night?.gift) seen.push(`At the door: ${night.gift.with}, from ${bench.person(night.gift.who)}.`);
    if (night?.coin) seen.push(this.once('coin', 'Somebody has put a coin by the lock. That is for luck, and it is meant for you.') || bench.say('coin', 'A coin by the lock.', 'By the lock lies a coin again.'));
    if (night !== null && seen.length === 0) seen.push(bench.say('nothing at the door', 'Nothing lies in front of it.', 'In front of it: a leaf, and the cat.', 'The step is empty.', 'In front of it lies yesterday\'s newspaper.'));
    const stools = night === null ? '' : night.stools === 0 ? 'All five stools by the gate are empty.' : night.stools === 5 ? 'All five stools by the gate are taken, and nobody has a car with them.' : '';
    return `${number === 1 ? '' : '\n'}${dateIn(date)}. ${sky}\n${together(bench.say('shutter up', 'You pull up the shutter.', 'Shutter up.', 'You pull the chain, and the shutter rolls up.'), ...seen, stools)}`;
  }

  private arrives({ who, car, why, how, from, late }: Of<'day.arrives'>): string {
    const { bench } = this;
    const name = cap(this.called(who));
    const whole = name.includes(',') ? `${name},` : name;
    const its = this.look(car);
    const comes = {
      wheels: () => bench.say('comes wheels', `A ${its} stops at the gate. ${name}.`, `${whole} comes in a ${its}.`, `Somebody turns off the street in a ${its}: ${name}.`),
      pushed: () => bench.say('comes pushed', `A ${its} comes round the corner without a sound. ${whole} is pushing it, with two men and a boy.`, `${whole} pushes a ${its} up to the gate, with half the street behind it.`),
      towed: () => bench.say('comes towed', `The tow truck. On the hook hangs a ${its}, nose up, and out of the cab gets ${name}.`, `Yellow light on the wall: the tow truck, with a ${its} on the hook. ${name}.`),
      foot: () => `${whole} comes on foot. The car, a ${its}, stands at home and won't.`,
      here: () => `${whole} takes the sheet off the car that stands at the back.`,
    }[how]();
    const about = {
      plan: '', back: 'You know the car. You had it here.', again: 'You know the car.', asked: late === true ? 'Last time it had got too late.' : 'As agreed.', unfinished: 'For the rest of it.', lost: '',
      heard: from === null ? '' : `${bench.person(from)} has sent them.`,
      sent: 'Doktor Cengiz has sent them across the street. An oil change, 30 lira, and he can\'t be bothered.',
      rent: 'There is a note from Sabri Usta: an oil change, and it goes against the rent.',
    }[why];
    return together(comes, about);
  }

  // -- Whoever goes ----------------------------------------------------------------------------

  private gone({ who, why, late }: Of<'day.gone'>): string {
    const { bench } = this;
    const name = bench.person(who);
    // They never got as far as the door, so there is nothing to see.
    if (late) return '';
    switch (why) {
      case 'tomorrow': return bench.say('gone tomorrow', `${name} nods. Tomorrow, then.`, `"Tomorrow," says ${name}, and means it.`);
      case 'tired': return bench.say('gone tired', `${name} has sat there long enough, looks at the clock, and gets up.`, `The stool scrapes. ${name} has waited as long as they could.`);
      case 'no': return `${name} looks at the street, and at the clock. Tomorrow is no use.`;
      case 'shut': case 'late': return `${name} is still there when the shutter comes down.`;
      case 'left': return '';
    }
  }

  private across({ who, why }: Of<'day.across'>): string {
    const { bench } = this;
    const name = bench.person(who);
    if (why === 'full') return '';
    if (why === 'trust') return bench.say('across trust', `Across the street, ${name} turns in at the glass door without looking over.`, `${name} drives past you, and in at Doktor Cengiz's.`);
    return bench.say('across', `Across the street, the glass door opens for ${name}.`, `${name} goes over to Doktor Cengiz.`, `A minute later the car of ${name} stands across the street.`);
  }

  /** What the inspector's lamp has found. Everybody sees it, so you do too. */
  private shown({ job, who, owner, what, via }: Of<'truth.out'>): string {
    if (via !== 'inspector' || who !== owner) return '';
    const { bench } = this;
    const { claim, patched } = bench.game.state.jobs.find(({ id }) => id === job)!;
    const [slot, stuff] = Object.entries(patched)[0] ?? [];
    const part = claim?.slot == null ? 'part' : bench.the(claim.slot).replace(/^the /, '');
    const seen = what[0] === 'patch' && slot !== undefined ? `${bench.game.content.materials[stuff!]!.name} on ${bench.the(slot)}` : what[0] === 'loose' ? 'a nut that turns by hand' : what[0] === 'dear' ? 'a number on the back of an envelope' : `the old ${part}`;
    return `He beckons ${bench.person(owner)} closer, and shows them ${seen}. Nobody in the queue says a word.`;
  }

  private over({ tin, short, way }: Of<'days.over'>): string {
    const how = {
      paid: `You put 2500 on the table, note by note. Sabri Usta doesn't count. He gives you the key to the shutter, the one that sticks.`,
      envelope: `You are ${short} short. Then somebody knocks at the shutter. It is half the street, with an envelope that has been round every table in the tea house. What was missing is in it.`,
      partner: `You are ${short} short. Doktor Cengiz comes across the street, for the first time without his coat, and puts the rest on the table. Now there are two names on the shutter.`,
    }[way];
    return `New Year's Eve. ${tin} in the tin.\n${how}\nThat was it. (The whole of it can be read with --log.)`;
  }

  /** Between the last car and the light. Sabri Usta has a word to say, or something to do. */
  night(about: About): string {
    const { told } = this.bench.book;
    const all = (Object.keys(SCENES) as SceneId[]).filter((id) => /^sabri\.(plain|quiet)\./.test(id));
    const from = Math.floor(this.bench.chance(`evening ${about.day}`) * all.length);
    const id = nextScene([...all.slice(from), ...all.slice(0, from)], about, told);
    if (id === null) return '';
    const { how, note } = SCENES[id];
    const { bubbles } = scene(id, about, told);
    return how === 'does' ? note.replace(/^He /, 'Sabri Usta ') : `${note.replace(/^Evening\. /, '').replace(/^He /, 'Sabri Usta ')}\nSabri Usta: "${bubbles.join(' ')}"`;
  }

  // -- Weeks -----------------------------------------------------------------------------------

  /** Three weeks in a little town, in as many lines as somebody would tell them. */
  weeks(days: readonly Of<'gap.day'>[]): string {
    const { bench } = this;
    const seen = new Set<string>();
    const all = days.flatMap(({ date, happened, ended }) => [
      ...happened.map((one) => ({ date, car: one.car, key: `${one.car} ${one.what.type}`, much: (one.yours ? 4 : 0) + WORSE[one.then], text: this.trouble(one) })),
      ...ended.map(({ car, by, cost }) => ({ date, car, key: `${car} ended`, much: 5, text: by === 'you' ? `On a Sunday you see to ${this.car(car)} on the quiet. It costs you ${cost}.` : `${cap(this.car(car))} stands at Doktor Cengiz's.` })),
    ]).filter(({ key, text }) => text !== '' && !seen.has(key) && seen.add(key));
    const most = new Set([...all].sort((a, b) => b.much - a.much).slice(0, ROOM));
    const lines = all.filter((one) => most.has(one)).map(({ date, text }) => `  ${date.day} ${MONTHS[date.month - 1]}: ${text}`);
    const wet = days.filter(({ weather }) => weather.rain >= 0.3).length;
    const cold = Math.min(...days.map(({ weather }) => weather.night));
    const weather = wet === 0 ? 'It hardly rains.' : `It rains on ${many(wet, 'day')}.`;
    return [
      `\n${cap(count(Math.round(days.length / 7)))} weeks go by with the shutter down. ${weather}${cold < 0 ? ' In the night it freezes.' : ''} The cars you know drive about, and you see and hear what becomes of them.`,
      ...(lines.length === 0 ? [`  Nothing that anybody would stop for. ${bench.say('nothing in weeks', 'The leaves come down.', 'The days get shorter.')}`] : lines),
    ].join('\n');
  }

  private trouble({ car, what, then, place }: Happened): string {
    const { bench } = this;
    const name = cap(this.car(car));
    const { materials } = bench.game.content;
    const text = ((): string => {
      switch (what.type) {
        case 'engine.boiled': return `${name} boils over`;
        case 'gasket.blown': return `${name} goes up in white steam`;
        case 'hose.burst': return `under ${name} there is suddenly a lake`;
        case 'belt.thrown': return `${name} throws its belt`;
        case 'cylinder.dead': return `${name} limps`;
        case 'engine.died': return `${name} stops dead`;
        case 'start.failed': return `${name} won't start`;
        case 'thing.lost': return `something falls off ${this.car(car)}`;
        case 'patch.failed': return `${name}: ${list([`the ${materials[what.material]!.name.replace(/^an? /, '')} on ${bench.the(what.slot)}`])} ${materials[what.material]!.dies[what.why]}`;
        default: return '';
      }
    })();
    return text === '' ? '' : `${text}${place === null ? '' : `, near ${place}`}${THEN[then]}.`.replace(/, (near .*) and has/, ' $1 and has');
  }

  // -- Cars by sight ---------------------------------------------------------------------------

  /** "yellow Keklik" */
  look(car: CarId): string {
    const { content: { town, cars }, state } = this.bench.game;
    const colour = town!.cars[car]?.colour ?? town!.passers.find(({ name }) => name === state.cars[car]?.owner)?.colour ?? 'dusty';
    const model = state.cars[car]?.model;
    return `${colour} ${model === undefined ? 'car' : cars[model]!.name.split(' ')[0]}`;
  }

  /** "the car of Hayri Bey" */
  car(car: CarId): string {
    const { state } = this.bench.game;
    return `${this.bench.person(state.cars[car]?.owner ?? '')}'s car`;
  }
}
