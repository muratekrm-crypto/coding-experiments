/**
 * Twenty days as somebody would tell them who stood beside you, knew what was in the cars, and kept
 * their mouth shut. It hears the same events as a scene and looks into the same state. What people
 * say is what they'll say in the game.
 */
import { materials } from '../../src/content/materials.ts';
import { people } from '../../src/content/people/index.ts';
import { things } from '../../src/content/things.ts';
import { town } from '../../src/content/town.ts';
import { aboutOf, called, page, words } from '../../src/content/words/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import type { CarId, CauseId, DateOf, Game, GameEvent, Happened, KindId, PersonId, Said, SlotId, Visit } from '../../src/sim/index.ts';
import type { Trouble } from '../../src/sim/car/age.ts';
import { notes } from '../../src/sim/index.ts';
import { comes } from '../../src/sim/people/opinion.ts';
import { lookOver } from '../../tests/day/faults.ts';
import type { Found } from '../../tests/day/faults.ts';
import { at } from '../../tests/people/shop.ts';

type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKS = ['The first week', 'The second week', 'The third week', 'The last week'];
const SKY = { sun: 'Sun', grey: 'Grey', rain: 'Rain', fog: 'Fog', snow: 'Snow' };

const WRONG: Record<CauseId, string> = {
  belt_slack: 'a slack belt', alt_bearing: 'a dry bearing in the alternator', pump_bearing: 'a water pump on its last legs', hose_split: 'a split hose',
  cap_weak: 'a radiator cap that holds nothing back', lead_cracked: 'a cracked plug lead', manifold_leak: 'a leak at the manifold', tappet_loose: 'a loose tappet',
  clamp_dirty: 'a filthy battery clamp', plug_fouled: 'a sooty plug', head_gasket: 'a blown head gasket', plug_wet: 'plugs swimming in petrol', oil: 'old oil', nut_loose: 'a loose nut',
  choke_rusty: 'a rusty choke', guide_worn: 'a valve that lets oil past',
  points_worn: 'burnt points', vacuum_leak: 'a split vacuum pipe', hanger_broken: 'an exhaust that hangs by a thread', trim_bent: 'a wheel trim that has lost its grip',
};
/** What is done about it without a new part. */
const DONE: Record<CauseId, string> = {
  points_worn: 'set the points by a matchbox',
  choke_rusty: 'clean the choke',
  tappet_loose: 'set the tappet', clamp_dirty: 'clean the clamp', plug_fouled: 'clean the plug', plug_wet: 'dry the plugs', belt_slack: 'tighten the belt', nut_loose: 'tighten a nut',
};
const PART: Record<KindId, string> = { dist_cap: 'distributor cap', rad_cap: 'radiator cap', lead: 'plug lead', clamp: 'battery clamp' };
const KIND: Record<CarId, string> = { taxi: 'taxi', pickup: 'pickup', minibus: 'minibus', van: 'van' };

const COUNT: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };

const list = (all: readonly string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)!}`);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const of = (name: string): string => `${name}’s`;
const dateIn = ({ day, month, weekday }: DateOf): string => `${DAYS[weekday]!} ${day} ${MONTHS[month - 1]!}`;

export class Diary {
  readonly lines: string[] = [];
  private readonly told: Told = {};
  /** What was wrong with the car of each job when it came in. */
  private readonly found = new Map<number, Found[]>();
  /** One paragraph for each visit, in the order they came. `page`: out of their own notebook. */
  private visits: { job: number | null; dull: boolean; text: string[]; page: string[] }[] = [];
  private morning: string[] = [];
  private evening: string[] = [];
  /** Whose bonnet the inspector has had open today. */
  private queue: string[] = [];
  /** After the shutter has come down. */
  private dark: string[] | null = null;
  /** Work of yours that has lasted until today. */
  private held: string[] = [];
  /** Who has driven past your door this morning. */
  private past: string[] = [];
  private rumour: { text: string; bad: boolean } | null = null;
  private shaken = 0;
  private sent = 0;
  /** Old parts that were sold as new ones. */
  private kept = 0;
  private coin = false;
  /** Of the weeks between two weeks: what has been told already. */
  private old = new Set<string>();
  /** What has come out, and to whom. */
  private out = new Set<string>();
  private stools = 5;

  hear(event: GameEvent, game: Game): void {
    switch (event.type) {
      case 'day.began': return this.begins(event, game);
      case 'day.arrives': return this.arrives(event, game);
      case 'job.opened': return this.opens(event, game);
      case 'job.claimed': return this.claims(event, game);
      case 'line.said': return this.says(event, game);
      case 'echo.thanks': return this.thanks(event, game);
      case 'echo.answered': return this.meanwhile(event.how === 'nod' ? 'You nod.' : 'You tell them what you really did.');
      case 'job.shaken': return void (this.shaken = event.hands.count);
      case 'job.agreed': return this.agrees(event, game);
      case 'job.handed': return this.hands(event, game);
      case 'job.refused': return this.add(event.job, 'They start it, listen, and shake their head.');
      case 'job.sensed': return this.add(event.job, 'They look at you a moment too long.');
      case 'job.settled': return this.settles(event, game);
      case 'job.sorry': return this.add(event.job, 'You say that you are sorry. It isn’t enough.');
      case 'job.denied': return this.add(this.backTo(game, event.job), 'You say that you know nothing about it.');
      case 'job.left': return this.leaves(event, game);
      case 'day.waits': return void this.visits.at(-1)?.text.push('They sit down on a stool.');
      case 'day.gone': return this.goes(event, game);
      case 'day.across': return this.crosses(event, game);
      case 'day.stays': return void this.evening.push(event.here ? `${of(this.name(event.who, game))} car stays with you, in pieces.` : `${this.name(event.who, game)} takes the car home as it is, and will be back in the morning.`);
      case 'day.inspected': return void this.queue.push(this.name(event.who, game));
      case 'day.mended': return this.mended(event, game);
      case 'car.aged': return this.ages(event, game);
      case 'truth.out': return this.comesOut(event, game);
      case 'job.held': return this.holds(event, game);
      case 'rent.due': return void this.morning.push(event.owed > 0 ? `Rent day, and you still owe Sabri Usta ${event.owed}.` : 'Rent day.');
      case 'rent.paid': return void this.evening.push(`${event.amount} for the rent, on the table under the glass.`);
      case 'rent.taken': return void this.morning.push(`A receipt under the glass, in Sabri Usta’s handwriting: ${event.amount}.`);
      case 'rent.owed': return void this.evening.push(event.owed > event.amount ? 'You can’t pay the rent, again. There are bolts to be sorted, says Sabri Usta.' : 'You can’t pay the rent. “Next time,” says Sabri Usta.');
      case 'rent.worked': return void this.evening.push('You sort bolts until your eyes close, and the rent is forgotten.');
      case 'money.moved': return event.what === 'tool' ? void this.evening.push('You buy a tool.') : undefined;
      case 'day.closed': return this.closes(event, game);
      case 'gap.day': return this.passes(event, game);
      case 'days.over': return this.ends(event, game);
      default:
    }
  }

  // Who, and what

  private about(game: Game, who: PersonId, job: number | null) {
    const look = game.content.plan!.sky[game.state.clock.day - 1]?.look ?? 'grey';
    return aboutOf(game.state, { who, job }, people, look === 'fog' ? 'grey' : look);
  }

  private name(who: PersonId, game: Game): string {
    return (this.about(game, who, null).names[who] ?? who).split(',')[0]!;
  }

  /** The first time somebody comes up the reader wants to know who that is. */
  private known(who: PersonId, game: Game): string {
    const passer = town.passers.find(({ name }) => name === who);
    if (passer === undefined) return this.told[`called~${who}`] === undefined ? called(who, this.about(game, who, null), this.told) : this.name(who, game);
    const key = `passer~${who}`;
    if (this.told[key] !== undefined) return who;
    this.told[key] = [game.state.clock.day];
    return passer.as;
  }

  private carOf(car: CarId, game: Game): string {
    const owner = game.state.cars[car]?.owner ?? '';
    return `${of(this.name(owner, game))} ${KIND[car] ?? 'car'}`;
  }

  private slot(game: Game, slot: SlotId): string {
    const { name } = game.content.cars['keklik']!.slots[slot]!;
    return name.charAt(0).toLowerCase() + name.slice(1);
  }

  private quote(said: Said, game: Game): string {
    const { bubbles } = words(said, this.about(game, said.who, said.job), this.told);
    return bubbles.length === 0 ? '' : `“${bubbles.join(' ')}”`;
  }

  private add(job: number | null, text: string): void {
    const visit = this.visits.findLast((one) => one.job === job) ?? this.visits.at(-1);
    if (text !== '') visit?.text.push(text);
  }

  private jobOf = (game: Game, id: number): Visit => game.state.jobs.find((one) => one.id === id)!;
  private backTo = (game: Game, id: number): number | null => game.state.jobs.findLast(({ back }) => back === id)?.id ?? null;

  // The morning

  private begins({ number, date, weather, night }: Of<'day.began'>, game: Game): void {
    this.sleeps();
    const { days } = game.content.plan!;
    if (number === 1 || days[number - 1]!.on - days[number - 2]!.on > 2) this.lines.push('', `── ${WEEKS[days.slice(0, number).filter(({ on }, i) => i === 0 || on - days[i - 1]!.on > 2).length - 1]!} ──`);
    this.lines.push('', `${number}. ${dateIn(date)}. ${SKY[weather.look]}, ${weather.day}°.${weather.rain >= 0.8 ? ' It comes down in buckets.' : ''}`);
    const seen: string[] = [];
    if (night?.shoeWas === 'thrown') seen.push(`There is a shoe on your roof. It is ${of(this.name(night.shoe?.by ?? '', game))}.`);
    if (night?.shoeWas === 'gone') seen.push('The shoe is gone from your roof.');
    if (night?.gift) seen.push(`At the door: ${night.gift.with}, from ${this.name(night.gift.who, game)}.`);
    else if (night?.coin && !this.coin) seen.push('Somebody has put a coin by the lock.');
    this.coin = night?.coin ?? false;
    if (night !== null && night.stools < this.stools && night.stools <= 1) seen.push(night.stools === 0 ? 'All five stools are empty.' : 'One stool is taken. The others aren’t.');
    this.stools = night?.stools ?? this.stools;
    this.morning = seen;
  }

  private arrives({ who, car, why, how, from }: Of<'day.arrives'>, game: Game): void {
    const name = capital(this.known(who, game));
    const its = KIND[car] === undefined ? 'car' : KIND[car];
    const comes = { wheels: '', pushed: `, pushing`, towed: ', on the hook of the tow truck', foot: ', on foot', here: '' }[how];
    const again = {
      plan: how === 'here' ? `${name.includes(',') ? `${name},` : name} takes the sheet off the car at the back.` : `${name}${comes}.`,
      back: `${name} is back${comes}.`, again: `${name}${comes}.`, asked: `${name}, as agreed${comes}.`, unfinished: `${name}, for the rest of it.`,
      heard: `${name}${comes}. ${from === null ? '' : `${this.name(from, game)} has sent them.`}`,
      lost: `${name}${comes}.`, sent: this.sent === 0 ? `Doktor Cengiz sends somebody over whom he can’t be bothered with: ${name}. An oil change, for thirty.`
        : `Another oil change from across the street: ${name}.`,
      rent: `${name}, with a note from Sabri Usta. An oil change, and it goes against the rent.`,
    }[why];
    if (why === 'sent') this.sent++;
    this.visits.push({ job: null, page: [], dull: why === 'sent' && this.sent > 1, text: [again.trim().replace(', pushing.', `, pushing the ${its}.`)] });
  }

  /** Of what comes back from the street whatever isn't said. Words have a line of their own. */
  private thanks({ who, by, how, with: gift }: Of<'echo.thanks'>, game: Game): void {
    const name = capital(this.known(who, game));
    if (how === 'leaves') return void this.morning.push(`At the door: ${gift ?? 'nothing you could name'}, from ${name}.`);
    // Whoever has brought a car has come in already.
    const isHere = game.state.jobs.some((one) => one.who === by && one.stage !== 'done');
    const text = { passes: `${name} drives past.`, hoots: `${name} drives past, and hoots.`, crosses: `${name} comes over the street.`, friend: isHere ? '' : `${capital(this.name(by, game))} looks in.`, visit: '' }[how];
    if (text !== '') this.meanwhile(text);
  }

  /** While you have your arms in the last car that came. */
  private meanwhile(text: string): void {
    (this.visits.at(-1)?.text ?? this.morning).push(text);
  }

  private says(said: Of<'line.said'>, game: Game): void {
    const { line, job, who } = said;
    if (line === 'street.seref') return void this.morning.push(`${capital(this.name(who, game))}, with the tea: ${this.quote(said, game)}`);
    if (line === 'thanks.says' || line === 'thanks.through') return this.meanwhile(this.quote(said, game));
    if (line === 'gossip.tells') {
      const { story, to, whom, part } = said.facts;
      if (to === whom) return;
      const thing = part === null ? '' : ` the ${PART[part] ?? part.replace('_', ' ')}`;
      const bad = story === 'lie' || story === 'danger';
      const about = whom === null || whom === who ? (thing === '' ? '' : ` about${thing}`) : ` about ${this.name(whom, game)}${thing === '' ? '' : ` and${thing}`}`;
      const good = { held: 'that it held', free: 'that you took nothing for it', amends: 'that you made it good' }[story as string];
      if (bad ? about === '' : good === undefined) return;
      const text = `${capital(this.name(who, game))} tells ${this.name(to, game)}${bad ? about : ` ${good}`}.`;
      // A lie is the better story.
      if (this.rumour === null || (bad && !this.rumour.bad)) this.rumour = { text, bad };
      return;
    }
    const visit = this.visits.findLast((one) => one.job === job);
    if (visit === undefined) return;
    const first = line.startsWith('telling.') && !visit.dull && !visit.text.some((text) => text.startsWith('“'));
    if (first || (line.startsWith('comeback.') && line !== 'comeback.wants') || line === 'amends.surprised' || line === 'shake.leaves' || line === 'arrive.heard' || line === 'telling.wants' || line === 'own.hears') visit.text.push(this.quote(said, game));
  }

  // The work

  private opens({ job, car }: Of<'job.opened'>, game: Game): void {
    this.found.set(job, lookOver(at({ game } as Parameters<typeof at>[0], car)));
    const visit = this.visits.at(-1);
    if (visit === undefined) return;
    visit.job = job;
    visit.page = page(notes(game.state, job), game.state.jobs.find(({ id }) => id === job)!.who);
  }

  /** What it is, and what you say it is. */
  private claims({ job: id }: Of<'job.claimed'>, game: Game): void {
    const job = this.jobOf(game, id);
    const { slot, action, grade, price } = job.claim!;
    const { parts } = game.state.cars[job.car]!;
    const found = this.found.get(id)!.filter((one, _, all) => one.id !== 'plug_wet' || all.length === 1);
    const what = found.map(({ id: cause, slot: on, where }) => {
      if (on === null) return `${things[cause]!.name} ${game.content.cars['keklik']!.regions[where!]!.where}`;
      const { patch } = parts[on]!;
      return patch === null ? WRONG[cause]! : `your ${materials[patch.material]!.name} on the ${this.slot(game, on)}`;
    });
    this.add(id, what.length === 0 ? 'There is nothing wrong with it.' : `It is ${list(what)}.`);
    if (action === 'nothing') return this.add(id, `You say so${price === 0 ? '' : `, and ask ${price} for looking`}.`);
    const part = this.slot(game, slot!);
    const right = this.found.get(id)!.some((one) => one.slot === slot);
    const say = !right ? `You say it’s the ${part}` : action === 'mend' ? 'You say that you can patch it for now' : grade === 'original' ? 'You say so' : `You say so, and that a ${grade === 'used' ? 'used one' : 'copy'} would do`;
    this.add(id, `${say}, and ask ${price}.`);
  }

  private agrees({ job: id, price }: Of<'job.agreed'>, game: Game): void {
    const { claim } = this.jobOf(game, id);
    if (this.shaken > 0) this.add(id, `${this.shaken > 5 ? `${capital(COUNT[this.shaken] ?? String(this.shaken))} shakes, and it is ${price}` : `You shake on ${price}`}.`);
    else if (claim !== null && price > 0 && claim.action !== 'nothing' && price !== game.content.plan!.errand.price) this.add(id, 'They don’t even haggle.');
    this.shaken = 0;
  }

  private hands({ job: id, say, paid }: Of<'job.handed'>, game: Game): void {
    const job = this.jobOf(game, id);
    const { log } = game.state.cars[job.car]!;
    const since = log.filter(({ by, day, minute }) => by === 'you' && (day > job.opened.day || (day === job.opened.day && minute >= job.opened.minute)));
    const fitted = [...new Set(since.filter(({ act }) => act === 'part.fit').map(({ on }) => on!))].filter((slot) => job.patched[slot] === undefined);
    const patched = Object.entries(job.patched).map(([slot, material]) => `${materials[material]!.name} on the ${this.slot(game, slot)}`);
    const small = this.found.get(id)!.filter(({ slot }) => slot === null || (job.patched[slot] === undefined && !fitted.includes(slot)))
      .flatMap(({ id: cause, slot }) => (slot === null ? `take out ${things[cause]!.name}` : DONE[cause] ?? []));
    const did = [
      ...(fitted.length > 0 ? [`put in ${job.claim?.grade === 'used' ? 'a used' : 'a new'} ${list(fitted.map((slot) => this.slot(game, slot)))}`] : []),
      ...(patched.length > 0 ? [`put ${list(patched)}`] : []), ...small,
    ];
    if (did.length > 0) this.add(id, `You ${list(did)}.`);
    const gap = (what: string) => job.truth.find((one) => one.what === what);
    const old = gap('unchanged')?.slot ?? null;
    if (old !== null) this.add(id, [`The old ${this.slot(game, old)} stays where it is.`, 'The old one stays in.', `The ${this.slot(game, old)} you don’t touch.`][this.kept++ % 3]!);
    if (gap('needless') !== undefined) this.add(id, `There was nothing wrong with the old ${this.slot(game, gap('needless')!.slot!)}.`);
    if (gap('loose') !== undefined) this.add(id, 'One nut is still lying on the bench.');
    if (this.visits.some((one) => one.job === id && one.dull)) return;
    const word = job.claim?.action === 'nothing' ? '“Nothing. Really.”' : { new: '“Good as new.”', holds: '“It’ll hold. Not for ever.”', more: '“There’s something else.”', free: '“No charge.”' }[say];
    this.add(id, job.owed ? 'This time it costs nothing.' : paid > 0 && job.price !== null && paid < job.price ? `${word} You get ${paid} in money, and the rest some other way.` : word);
  }

  private settles({ job, how }: Of<'job.settled'>, game: Game): void {
    if (how === 'fix') return;
    const { paid } = this.jobOf(game, job);
    this.add(this.backTo(game, job), how === 'money' ? `You count ${paid} back into their hand.` : 'You say that you are sorry, and it is enough.');
  }

  private leaves({ job: id }: Of<'job.left'>, game: Game): void {
    if (this.shaken > 0) this.add(id, 'They take their hand back.');
    const back = this.jobOf(game, this.jobOf(game, id).back ?? -1) as Visit | undefined;
    if (back?.outcome === 'settled' && back.sorry && Object.keys(back.patched).length > 0) this.add(id, 'They drive home with it, the way it is.');
    this.shaken = 0;
  }

  private goes({ who, why, late }: Of<'day.gone'>, game: Game): void {
    if (late) return;
    const text = { tomorrow: 'You ask them to come back tomorrow, and they will.', tired: 'They have sat there long enough, and go.', no: 'You ask them to come back tomorrow. They won’t.', shut: 'The shutter comes down in front of them.', left: '', late: '' }[why];
    if (text !== '') this.visits.at(-1)?.text.push(`${why === 'tired' ? this.name(who, game) : ''}${why === 'tired' ? text.slice(4) : text}`);
  }

  private crosses({ who, why }: Of<'day.across'>, game: Game): void {
    if (why === 'trust') this.past.push(this.name(who, game));
    else if (why === 'no' && this.visits.at(-1)?.text.length !== 0 && !this.visits.some(({ text }) => text.some((one) => one.startsWith('You ask them to come back tomorrow. They')))) this.past.push(this.name(who, game));
    else if (why === 'full') this.later(`${this.name(who, game)} can’t wait for you any longer.`);
    else this.visits.at(-1)?.text.push('They go across the street.');
  }

  // The night

  private mended({ who, by, parts, cost }: Of<'day.mended'>, game: Game): void {
    const what = parts.length === 0 ? '' : `: ${list(parts.map((slot) => this.slot(game, slot)))}`;
    if (by === 'you') this.later(`On a Sunday, when nobody is looking, you put ${of(this.name(who, game))} car right${what}. It costs you ${cost}.`);
    else if (parts.length > 0) this.later(`Doktor Cengiz prints out what he has done to ${of(this.name(who, game))} car${what}.`);
  }

  /** A repair that holds is what anybody expects. A piece of tape is another matter. */
  private holds({ job: id }: Of<'job.held'>, game: Game): void {
    const { car, patched, said } = this.jobOf(game, id);
    const [slot, material] = Object.entries(patched)[0] ?? [];
    if (slot !== undefined && game.state.cars[car]?.parts[slot]!.patch != null) this.held.push(`The ${materials[material!]!.name} on the ${this.slot(game, slot)} of ${this.carOf(car, game)} has held ${said?.say === 'holds' ? 'as long as you said' : 'so far'}.`);
  }

  private comesOut({ job: id, who, owner, what, via }: Of<'truth.out'>, game: Game): void {
    if (who !== owner) return;
    const job = this.jobOf(game, id);
    const name = this.name(owner, game);
    const seen = what[0] === 'patch' ? `the ${materials[Object.values(job.patched)[0] ?? 'tape']!.name}` : what[0] === 'loose' ? 'a loose nut' : what[0] === 'dear' ? 'what it should have cost' : `the old ${job.claim?.slot == null ? 'part' : this.slot(game, job.claim.slot)}`;
    const how = { look: `${name} has opened the bonnet and found ${seen}`, price: `Somebody has told ${name} what the ${job.claim?.slot == null ? 'work' : this.slot(game, job.claim.slot)} should have cost`, mechanic: `Doktor Cengiz has shown ${name} ${seen}`, road: `${name} stands at the roadside and has ${seen} in front of them`, seen: `${name} has seen it`, told: '', inspector: `Rüştü Bey shows ${name} ${seen}, and everybody can see it`, 'own hand': `${name} has undone it with their own hands and knows` }[via];
    if (how === '' || this.out.has(how)) return;
    this.out.add(how);
    if (via === 'seen') this.add(id, `${how}.`);
    else this.later(`${how}.`);
  }

  /** While the light is on it is part of the evening, and then of the night. */
  private later(text: string): void {
    const where = this.dark ?? this.evening;
    if (!where.includes(capital(text))) where.push(capital(text));
  }

  private ages({ car, troubles }: Of<'car.aged'>, game: Game): void {
    if (this.dark === null || game.state.days.stage === 'gap') return;
    const bad = troubles.filter(({ what, then }) => what.type === 'patch.failed' || then !== 'drove on');
    const last = bad.at(-1);
    if (last !== undefined) this.dark.unshift(this.trouble(car, bad.find(({ what }) => what.type === 'patch.failed') ?? last, null, game));
  }

  /** What was heard in the dark, and what it leads to in the morning. */
  private sleeps(): void {
    const all = [...this.dark ?? [], ...this.held.splice(0), ...(this.rumour === null ? [] : [this.rumour.text])];
    // From Thursday to Saturday is two days on the road.
    const text = [...new Set(all)].map((one) => (all.indexOf(one) === all.lastIndexOf(one) ? one : `${one} And the day after, again.`));
    if (text.length > 0) this.lines.push(`   At night: ${text.join(' ')}`);
    this.dark = null;
    this.rumour = null;
  }

  private trouble(car: CarId, { what, then, km }: Pick<Trouble, 'what' | 'then' | 'km'>, place: string | null, game: Game): string {
    const name = this.carOf(car, game);
    const where = place === null ? (km > 0.5 ? ` after ${Math.round(km)} km` : '') : ` near ${place}`;
    const patch = what.type === 'patch.failed' ? `${name}:${where} the ${materials[what.material]!.name} on the ${this.slot(game, what.slot)} ${materials[what.material]!.dies[what.why]}` : null;
    const text = patch ?? {
      'engine.boiled': `${name} boils over${where}`, 'gasket.blown': `${name} blows its head gasket${where}`, 'hose.burst': `${name} bursts a hose${where}`,
      'belt.thrown': `${name} throws its belt${where}`, 'cylinder.dead': `${name} runs on three cylinders`, 'engine.died': `${name} dies${where}`,
      'start.failed': what.type === 'start.failed' && what.cranks ? `${name} turns over and won’t catch` : `${name} doesn’t even turn over`,
      'thing.lost': what.type === 'thing.lost' ? `${name} loses ${things[what.what]!.name}${where}` : '',
      'thing.struck': what.type === 'thing.struck' ? `In ${name} ${things[what.what]!.name} gets into the ${this.slot(game, what.slot)}${where}` : '',
      'engine.started': '', 'fluid.topped': '', 'patch.failed': '',
    }[what.type];
    return `${text}${{ 'drove on': '', stopped: ' and has to stand there until it has cooled down', 'got help': ', and somebody has to push', stranded: ', and that is that' }[then]}.`;
  }

  /** What still drives about with something of yours inside it. */
  private outThere(game: Game): string {
    const { jobs, cars } = game.state;
    const all = Object.entries(cars).flatMap(([car, { parts }]) => {
      const patches = Object.entries(parts).flatMap(([slot, { patch }]) => (patch === null || !jobs.some((job) => job.car === car && job.patched[slot] !== undefined) ? [] : [`${materials[patch.material]!.name} on the ${this.slot(game, slot)}`]));
      return patches.length === 0 ? [] : [`${this.carOf(car, game)} (${list(patches)})`];
    });
    return all.length === 0 ? '' : `Out there, with something of yours inside: ${list(all)}.`;
  }

  private closes({ number, left }: Of<'day.closed'>, game: Game): void {
    const { queue, past } = this;
    if (past.length > 0) this.morning.push(`${list(past)} ${past.length === 1 ? 'turns' : 'turn'} in at the glass door across the street without slowing down.`);
    if (this.morning.length > 0) this.lines.push(`   ${this.morning.join(' ')}`);
    for (const { text, page: rows } of this.visits) this.lines.push(`   ${text.filter((one) => one !== '').join(' ')}`, ...rows.map((row) => `      | ${row}`));
    if (queue.length > 0) this.evening.unshift(`Rüştü Bey and his lamp. ${list(queue)} ${queue.length === 1 ? 'stands' : 'stand'} in the queue and ${queue.length === 1 ? 'leans' : 'lean'} over every bonnet.${this.evening.some((one) => one.startsWith('Rüştü Bey shows')) ? '' : ` ${capital(COUNT[queue.length] ?? String(queue.length))} times he finds nothing.`}`);
    this.lines.push(`   ${[...this.evening, `${left} in the tin.`].join(' ')}`);
    [this.morning, this.visits, this.queue, this.past, this.evening, this.dark] = [[], [], [], [], [], []];
    const { days } = game.content.plan!;
    if (number < days.length && days[number]!.on - days[number - 1]!.on > 2) {
      const out = this.outThere(game);
      if (out !== '') this.lines.push(`   ${out}`);
      this.old = new Set();
    }
  }

  private passes({ date, left, happened, ended }: Of<'gap.day'>, game: Game): void {
    // What a car does every day for a week is told once.
    const news = this.worst(happened).filter(({ car, what }) => {
      const key = `${car}/${what.type}`;
      return !this.old.has(key) && this.old.add(key);
    });
    const text = [
      ...news.map((one) => this.trouble(one.car, one, one.place, game)),
      ...ended.map(({ car, by, cost }) => (by === 'you' ? `You see to ${this.carOf(car, game)} on the quiet, and it costs you ${cost}.` : `${this.carOf(car, game)} ends up at Doktor Cengiz’s.`)),
    ];
    this.dark = [];
    text.push(...this.held.splice(0));
    this.rumour = null;
    if (text.length > 0) this.lines.push(`   ${dateIn(date)}. ${text.join(' ')}`);
    else if (left === 0 && this.old.size === 0) this.lines.push('   Weeks go by, and nobody needs you.');
  }

  /** Of everything that befalls a car in a day the last word. */
  private worst(all: readonly Happened[]): Happened[] {
    const REACTIONS = ['drove on', 'stopped', 'got help', 'stranded'];
    const cars = new Set(all.map(({ car }) => car));
    return [...cars].flatMap((car) => {
      const own = all.filter((one) => one.car === car);
      const patch = own.find(({ what }) => what.type === 'patch.failed');
      const last = own.reduce((a, b) => (REACTIONS.indexOf(b.then) > REACTIONS.indexOf(a.then) ? b : a));
      return patch === undefined || patch === last ? [last] : [patch, last];
    });
  }

  private ends({ tin, short, way }: Of<'days.over'>, game: Game): void {
    const { state, content } = game;
    const lost = [...new Set(state.jobs.filter(({ car }) => content.town!.cars[car] !== undefined).map(({ who }) => who))].filter((who) => !comes(state, content, who)).map((who) => this.name(who, game));
    const out = this.outThere(game);
    const street = lost.length === 0 ? 'There is nobody among them who wouldn’t come to you again.' : `${list(lost)} would rather push than come to you again.`;
    this.lines.push('', `   Everybody’s cars drive through the town behind Zeki’s wedding. ${street}${out === '' ? '' : ` ${out}`}`);
    this.lines.push(`   There are ${tin} in the tin, and Sabri Usta wants ${game.content.plan!.price}. ${{
      paid: 'You put it on the table.', envelope: `${short} are missing. In the evening an envelope goes round the street, and comes back to you.`,
      partner: `${short} are missing. Nobody says anything. Then Doktor Cengiz pulls up a stool and offers to be your partner.`,
    }[way]}`);
  }
}
