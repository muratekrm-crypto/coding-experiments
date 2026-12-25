/**
 * Living by the calendar: the shutter, who stands at the gate while you have your arms in another car,
 * the tin in the evening, and the weeks in between. Everything here is a command of `src/sim/day/`,
 * and `calendar.ts` says what came of it. Without a calendar none of these words mean anything, and
 * the line goes on to the next rule.
 */
import { aboutOf, you } from '../../src/content/words/index.ts';
import type { Caller, GameEvent, PersonId } from '../../src/sim/index.ts';
import { Bench } from './bench.ts';
import type { Weeks } from './bench.ts';
import type { Calendar } from './calendar.ts';
import type { Hands } from './hands.ts';
import { plain } from './line.ts';
import type { Line } from './line.ts';
import { isStreet } from './news.ts';
import type { News } from './news.ts';
import { rule } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { cap, list, together } from './vary.ts';
import type { Visits } from './visit.ts';

/** From here on nobody is surprised that you close. */
const LATE = 16 * 60 + 30;
/** What people put before or after a name. */
const TITLE = /^(bey|hanim|usta|madam|doktor|doctor|sergeant|teyze)$/;

export class Week {
  private readonly bench: Bench;
  private readonly hands: Hands;
  private readonly news: News;
  private readonly visits: Visits;
  private readonly calendar: Calendar;

  constructor(bench: Bench, hands: Hands, news: News, visits: Visits, calendar: Calendar) {
    this.bench = bench;
    this.hands = hands;
    this.news = news;
    this.visits = visits;
    this.calendar = calendar;
  }

  private get days() { return this.bench.game.state.days; }
  private get book(): Weeks { return this.bench.book.week!; }
  private name(who: PersonId): string { return this.bench.person(who); }
  nameOf({ who }: Caller): string { return this.name(who); }

  /** Whoever stands at the gate, and then whoever sits there. */
  get waiting(): Caller[] {
    const at = (stage: Caller['stage']) => this.days.callers.filter((one) => one.stage === stage);
    return this.days.stage === 'open' ? [...at('door'), ...at('stool')] : [];
  }

  /** Whose cars are here and not finished. */
  get inHand(): Caller[] {
    const { jobs } = this.bench.game.state;
    return this.days.stage === 'open' ? this.days.callers.filter((one) => one.stage === 'in' && jobs.find(({ id }) => id === one.job)!.stage !== 'done') : [];
  }

  private get other(): Caller | undefined { return this.inHand.find((one) => one.job !== this.bench.job?.id); }

  /** Whoever a line speaks of, among these. */
  named(line: Line, from: readonly Caller[]): Caller | undefined {
    return from.find(({ who }) => plain(this.name(who)).split(' ').some((word) => word.length > 2 && !TITLE.test(word) && line.has(new RegExp(`\\b${word}s?\\b`))));
  }

  // -- Morning ---------------------------------------------------------------------------------

  /** The shutter goes up. Whoever has nothing better to do is there already. */
  morning(): string {
    const { bench } = this;
    const { stage } = this.days;
    if (stage === 'open') return 'The shutter is up.';
    if (stage === 'over') return 'It is the first of January, and everything is shut. (That was it.)';
    const weeks = stage === 'gap' ? this.pass() : '';
    bench.book.week!.asked = 0;
    const news = bench.send({ type: 'day.begin' });
    const [began] = news.splice(news.findIndex(({ type }) => type === 'day.began'), 1) as [GameEvent];
    const first = this.calendar.tell(began)!;
    // What the night has left comes before what the day brings. The same gift isn't found twice.
    const { night } = this.days;
    const left = this.book.night.splice(0).filter((event) => event.type !== 'echo.thanks' || night?.gift == null || event.with !== night.gift.with);
    bench.heard.splice(0, Infinity, ...left, ...news);
    const [stays] = this.inHand;
    const now = stays === undefined ? this.next() : together(this.visits.take(stays.job!), `${cap(this.calendar.car(stays.car))} stands where you left it.`);
    return [weeks, first, now].filter((one) => one !== '').join('\n');
  }

  /** Nobody works, and the cars drive about with whatever you have left inside them. */
  private pass(): string {
    const { bench } = this;
    const gaps: Extract<GameEvent, { type: 'gap.day' }>[] = [];
    while (this.days.stage === 'gap') gaps.push(...Bench.of(bench.send({ type: 'day.pass' }), 'gap.day'));
    // Of the people who drove past in three weeks two are enough.
    this.book.night.push(...bench.heard.splice(0).filter(isStreet).slice(-3));
    return this.calendar.weeks(gaps);
  }

  // -- The gate --------------------------------------------------------------------------------

  /** Whoever is next: at the gate, in the pit, or not here yet. */
  next(): string {
    const { bench } = this;
    if (this.days.stage !== 'open') return this.morning();
    const [first] = this.waiting;
    if (first !== undefined) return this.turnTo(first);
    if (bench.job !== null) return `Nobody is waiting. ${this.name(bench.job.who)}'s car stands over the pit. (sit down and wait, or: close up)`;
    if (this.other !== undefined) return this.back(this.other);
    bench.street();
    const told = this.news.tell();
    const [come] = this.waiting;
    if (come === undefined && told === '') return bench.say('still nobody', 'Still nobody. (close up)', 'The street stays as it was. (close up)');
    return [told, come === undefined ? '(close up)' : this.turnTo(come, true)].filter((one) => one !== '').join('\n');
  }

  /** You wipe your hands and go to the gate. */
  turnTo(caller: Caller, fresh = false): string {
    const { bench } = this;
    if (caller.stage === 'in') return caller.job === bench.job?.id ? `${this.name(caller.who)} is the one you are busy with.` : this.back(caller);
    if (bench.job?.stage === 'haggle') return this.visits.held();
    const { id, car, who, job: old } = caller;
    const before = bench.job;
    const holds = bench.game.state.desk.due.find((one) => one.car === car)?.holds ?? null;
    const stopped = before === null ? '' : this.hands.stop();
    const told = this.news.tell();
    bench.send({ type: 'day.greet', visit: id });
    if ((caller.stage as string) !== 'in') return [`Two cars are in here already, and there is no room for a third.`, this.news.tell()].join('\n');
    const pit = this.visits.take(caller.job!, old === null);
    const comes = old !== null ? `${this.name(who)} holds out the key again.`
      : before !== null ? `${this.name(before.who)}'s car stays where it is, and the ${this.calendar.look(car)} rolls in beside it. You lift the bonnet and prop it up.`
        : bench.say('rolls in', `The ${this.calendar.look(car)} stands over the pit. You lift the bonnet and prop it up.`, 'You wave it in over the pit, and lift the bonnet.', `The ${this.calendar.look(car)} rolls over the pit. Bonnet up.`);
    const tea = this.book.tea.includes(id) && this.visits.here ? `\n${this.visits.tea()}` : '';
    return [stopped, told, together(fresh ? '' : bench.say('turns round', `You wipe your hands, and turn to ${this.name(who)}.`, `You nod to ${this.name(who)}.`), comes, this.visits.thing(holds), pit)].filter((one) => one !== '').join('\n') + tea;
  }

  /** From one car to the other. */
  back(caller: Caller): string {
    const { bench } = this;
    if (bench.job?.stage === 'haggle') return this.visits.held();
    const stopped = bench.job === null ? '' : this.hands.stop();
    return together(stopped, bench.say('other car', `You go over to ${this.calendar.car(caller.car)}.`, `Back to ${this.calendar.car(caller.car)}.`), this.visits.take(caller.job!));
  }

  /** Once the pit is empty you turn to whatever else is in here. Empty: there is nothing. */
  turnBack(): string {
    const { other } = this;
    return this.bench.job !== null || other === undefined ? '' : this.back(other);
  }

  sit(caller: Caller, tea = false): string {
    if (tea && !this.book.tea.includes(caller.id)) this.book.tea.push(caller.id);
    if (caller.stage === 'door') this.bench.send({ type: 'day.wait', visit: caller.id });
    else if (!tea) return `${this.name(caller.who)} is sitting there already.`;
    return tea ? this.bench.say('tea stool', `You call across the street for tea. ${this.name(caller.who)} takes the glass with both hands.`, `Tea for ${this.name(caller.who)}.`) : this.bench.say('one moment', 'You: "One moment. I have my hands full."', 'You: "Sit down. I will be with you."', 'You: "In a minute."');
  }

  /** Somebody whose car is in here already. */
  longer({ who }: Caller): string {
    return this.bench.say('longer', `You: "It will take a little longer." ${this.name(who)} nods, and looks at the clock only once.`, `You: "Not yet." ${this.name(who)} has seen that.`, `${this.name(who)} lifts a hand. It takes as long as it takes.`);
  }

  later(caller: Caller): string {
    this.bench.send({ type: 'day.later', visit: caller.id });
    return this.bench.say('tomorrow?', 'You: "Today I can\'t. Could you come tomorrow?"', 'You: "Tomorrow morning? Then I have time for it."');
  }

  /** Somebody whose car is in here, and who would like to drive home in it. */
  overnight(caller: Caller): string {
    const { bench } = this;
    const { stage } = bench.game.state.jobs.find(({ id }) => id === caller.job)!;
    if (stage === 'haggle') return this.visits.held();
    if (caller.stays !== undefined) return caller.stays ? `${cap(this.calendar.car(caller.car))} is staying anyway. (close up)` : `${this.name(caller.who)} has said no to that.`;
    const turned = caller.job === bench.job?.id ? '' : this.back(caller);
    bench.send({ type: 'day.overnight', visit: caller.id });
    return [turned, this.news.me(you.OVERNIGHT)].filter((one) => one !== '').join('\n');
  }

  /** The hands are idle, and the next one isn't due yet. */
  rest(): string {
    const { bench } = this;
    if (this.waiting.length > 0) return `There is no need to wait: ${this.who()}`;
    if (bench.job === null) return this.next();
    if (bench.job.stage === 'haggle') return this.visits.held();
    const stopped = this.hands.stop();
    const expected = this.days.callers.some(({ stage }) => stage === 'expected');
    bench.send(expected ? { type: 'day.rest' } : { type: 'clock.wait', minutes: 60 });
    return together(stopped, expected ? 'You sit down on the step with a glass of tea, and watch the street.' : 'You sit on the step for an hour. The street does without you.');
  }

  /** "Bayram stands at the gate. Hayri Bey sits on a stool." */
  who(): string {
    const { waiting, inHand } = this;
    if (this.days.stage !== 'open') return 'The shutter is down. Nobody.';
    const said = waiting.map(({ who, stage }) => (stage === 'door' ? `${this.name(who)} stands at the gate.` : `${this.name(who)} sits on a stool${this.book.tea.includes(this.idOf(who)) ? ', with a glass of tea' : ''}.`));
    const cars = inHand.map(({ car }) => this.calendar.car(car));
    return together(waiting.length === 0 ? 'Nobody is waiting.' : '', ...said, cars.length === 0 ? 'There is no car in here. (next)' : `In here: ${list(cars)}.`);
  }

  private idOf(who: PersonId): number { return this.waiting.find((one) => one.who === who)!.id; }

  /** What there is to do now. Null: whoever stands here with their car says more about that. */
  hint(): string | null {
    const { stage } = this.days;
    if (stage === 'over') return 'It is over.';
    if (stage !== 'open') return 'The shutter is down. (open the shutter)';
    if (this.waiting.length > 0 && this.bench.job === null) return `${this.who()} You can turn to them, let them sit, give them tea, or ask them to come tomorrow.`;
    return this.bench.job === null ? `The pit is empty. ${this.days.quiet ? 'Nobody else is coming today: close up.' : 'See who comes (next), or close up.'}` : null;
  }

  // -- Money and the evening -------------------------------------------------------------------

  owe(): string {
    const { rent, stage } = this.days;
    const said = [
      ...(rent.owed.length > 0 ? [`the rent of ${rent.owed.length > 1 ? `${rent.owed.length} Saturdays` : 'one Saturday'}, ${rent.owed.reduce((a, b) => a + b, 0)}`] : []),
      ...(rent.today > 0 && stage === 'open' ? [`today's rent, ${rent.today}`] : []),
      ...(rent.oil > 0 ? ['an oil change instead of rent'] : []),
    ];
    const { price } = this.bench.game.content.plan!;
    return `${said.length === 0 ? 'You owe Sabri Usta nothing today.' : `You owe Sabri Usta ${list(said)}. (pay the rent)`} Every Saturday it is 130, and by New Year's Eve he wants ${price} for the shop.`;
  }

  pay(line: Line): string {
    const { rent } = this.days;
    const { money } = this.bench.game.state;
    const amount = rent.owed[0] ?? rent.today;
    if (amount === 0 || amount === undefined) return 'Today nobody wants rent from you. That is on Saturdays.';
    const instead = line.has(/\boil\b/) ? 'oil' : line.has(/\b(bolts?|crate|sort|work)\b/) ? 'bolts' : null;
    if (instead !== null) return this.told({ type: 'rent.work', what: instead });
    if (money < amount) return `There are ${Math.max(0, money)} in the tin, and the rent is ${amount}. (You could sort bolts for it, or do an oil change for it.)`;
    return this.told({ type: 'rent.pay' });
  }

  private told(command: Parameters<Bench['send']>[0]): string {
    this.bench.send(command);
    return this.news.tell();
  }

  /** The shutter comes down. You are asked once a day whether you mean it, if there is a reason to. */
  evening(): string {
    const { bench, days } = this;
    const { job } = bench;
    if (days.stage !== 'open') return this.morning();
    if (this.inHand.some((one) => bench.game.state.jobs.find(({ id }) => id === one.job)!.stage === 'haggle')) return this.visits.held();
    const { money, clock: { minute } } = bench.game.state;
    const waits = this.waiting.map(({ who }) => this.name(who));
    const open = [
      ...(waits.length > 0 ? [`${list(waits)} ${waits.length === 1 ? 'is' : 'are'} still waiting`] : []),
      ...(job !== null && this.visits.here && job.stage === 'talk' ? [`${this.name(job.who)} stands there and hasn't heard yet what it is`] : []),
      ...(days.rent.today > 0 && money >= days.rent.today ? [`the space under the glass is empty, and the rent is ${days.rent.today}`] : []),
      ...(minute < LATE && !days.quiet ? [`it is only ${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}`] : []),
    ];
    if (open.length > 0 && this.book.asked !== days.number) {
      this.book.asked = days.number;
      return `You have your hand on the chain. But ${open.join(', and ')}. (close up, once more, if you mean it)`;
    }
    const stopped = bench.job === null ? '' : this.hands.stop();
    const before = this.news.tell();
    const { day } = bench.game.state.clock;
    const sky = bench.sky(day);
    bench.send({ type: 'day.end' });
    // Up to the tin it is evening. The rest is the night's, and most of that nobody sees.
    const all = bench.heard.splice(0);
    const shut = all.findIndex(({ type }) => type === 'day.closed');
    bench.heard.push(...all.slice(0, shut + 1), ...all.slice(shut + 1).filter(({ type }) => type === 'days.over'));
    const told = this.news.tell();
    this.book.night.push(...all.slice(shut + 1).filter((event) => isStreet(event) || (event.type === 'day.mended' && event.by === 'you')));
    bench.book.job = null;
    const about = aboutOf(bench.game.state, { who: 'sabri', job: null }, bench.game.content.people!, bench.weatherOn(day), undefined, { day, minute, degrees: (sky.day + sky.night) / 2 });
    const over = (days.stage as string) === 'over';
    // A Friday or a Sunday in between. The simulation passes over it without a word.
    const free = !over && bench.game.state.clock.day === day + 2 ? bench.date(day + 1).split(' ')[0] === 'Fri' ? 'Friday. On Fridays the shutter stays down, as it always has.' : 'Sunday. The shutter stays down, and you sleep until the cat has had enough of that.' : '';
    return [stopped, before, bench.say('shutter down', 'You pull down the shutter.', 'The shutter comes down.', 'Shutter down. The street goes quiet.'), told, over ? '' : this.calendar.night(about), free, over ? '' : '(open the shutter)'].filter((one) => one !== '').join('\n');
  }
}

// -- What somebody types ------------------------------------------------------------------------

const when = (does: (line: Line, week: Week, shop: Shopful) => string | null): Rule['do'] => (line, shop) => (shop.week === null ? null : does(line, shop.week, shop));

/** Who is meant: whoever is named, or whoever has waited longest at the gate. */
const meant = (line: Line, week: Week): Caller | undefined => week.named(line, week.waiting) ?? (week.named(line, week.inHand) === undefined ? week.waiting[0] : undefined);

export const WEEK: readonly Rule[] = [
  rule('who is waiting', /^(who(s| is)?( else)? (waiting|at (gate|door)|outside|next|there|here|sitting.*|in shop)|is (anybody|anyone|somebody|someone) (waiting|there|here|outside)|look (at|out|outside|into|down|up|over at|towards)( of)? ?(gate|door|street|outside)|anybody (there|waiting)|who is waiting|look outside)$/, when((line, week, { bench }) => (line.has(/\bnext\b/) && bench.job === null ? week.next() : week.who())), true),
  rule('what do I owe', /\b(what|how much|do) .*\b(owe|owed|due)\b|^(whats|how much is|when is|is) .*\brent\b|^rent$|^debts?$|\bprice (of|for) shop\b/, when((_, week) => week.owe()), true),
  rule('pay the rent', /^(pay|give|put|leave|count|hand)\b.*\b(rent|sabri|under glass)\b|\b(sort|work|oil change|bolts)\b.*\b(rent|for sabri|instead)\b|^sort (crate of )?bolts$/, when((line, week) => week.pay(line)), true),
  rule('open the shutter', /^((open|pull up|raise|lift|roll up)( up)?( shutter| shop| up| for day)*|shutter up|good morning|morning|start (next |new )?day|next (day|morning)|(wait|sleep)( until| till)? (tomorrow|(next )?morning)|get up|go to (bed|sleep)|sleep)$/, when((line, week, { bench }) =>
    (bench.game.state.days.stage === 'open' ? (line.has(/\b(sleep|bed|tomorrow|next)\b/) ? week.evening() : 'The shutter is up.') : week.morning())), true),
  rule('ask them to leave it till tomorrow', /\b(overnight|(till|until|for|to) (tomorrow|night|morning|next day)|tonight|(back|again) tomorrow|tomorrow)\b/, when((line, week, { bench }) => {
    if (!line.has(/^ ?(ask|tell|say|can|could|may|leave|keep|let|it|this|will|need|come|i|overnight)\b/) || line.has(/^ ?(overnight|(leave|keep) (it|car)( here)? overnight) *$/) && week.inHand.every(({ stays }) => stays !== undefined)) return null;
    const stays = line.has(/\b(leave|keep|stay|longer|overnight)\b/);
    const theirs = week.named(line, week.inHand) ?? (week.named(line, week.waiting) === undefined && (stays || week.waiting.length === 0) ? week.inHand.find(({ job }) => job === bench.job?.id) : undefined);
    return theirs === undefined ? null : week.overnight(theirs);
  }), true),
  rule('close up', /^(close|lock|shut)( up)?( shop| shutter)?( for (day|night|today))?$|^(good night|call it (a )?(day|night)|end( of)? day|end day|go home|pull down shutter|(lower|drop) shutter|shutter down|finish( up)?( for)? (day|today)|(days?|nights?)( \d+)?|\d+ (days?|nights?)|(wait|skip|pass)( \d+)? (days?|nights?)|1 (day|night)|(leave|keep) (it|car)( here)? overnight|overnight)$/, when((_, week) => week.evening()), true),
  rule('sit down and wait', /^((sit( down)?( and)? )?(drink|have|make( myself)?) (my |own |some |glass of )*(tea|coffee|cigarette)|sit( down)?( and)?( wait)?( for (next|somebody|someone|customer).*)?|wait for (next|somebody|someone|customer|who)\b.*|rest|take (break|rest)|drink (my |own )?tea|have (break|rest))$/, when((_, week) => week.rest()), true),
  rule('next', /^(next|new customer|call (next|another)|another (customer|car)|next (customer|car|1|one)( please)?)$/, when((_, week) => week.next()), true),
  rule('go back to the other car', /\bother (car|1|one)\b|^(go |turn |back )*(back )?(to|over to) .*|^(work on|continue( with| on)?|switch( to)?|carry on with) .*/, when((line, week, { bench }) => {
    const [one] = week.inHand.filter(({ job }) => job !== bench.job?.id);
    if (line.has(/\bother (car|1|one)\b/)) return one === undefined ? 'There is no other car in here.' : week.back(one);
    const named = week.named(line, [...week.waiting, ...week.inHand]);
    return named === undefined ? null : week.turnTo(named);
  }), true),
  rule('let them sit', /^((let|ask|tell|have|make|invite) .*\b(sit|wait|stool|seat|chair|moment|minutes?|be (right |soon )?with|right there|come soon|soon|your turn|hold on|be patient|after this|longer|(take|need) (while|bit|little|some time|more time|all day))\b.*|(ill |i will )?be right (there|with .*)|hold on.*|(1|one|just) (moment|minute|second)|(sit|take a seat|have a seat|take stool)( please)?|(offer|give|bring) .*\b(stool|chair|seat)\b|in (1|a )?minute|(ill |i will )?be with (you|\w+) .*)/, when((line, week) => {
    const theirs = week.named(line, week.inHand);
    if (theirs !== undefined) return week.longer(theirs);
    const who = meant(line, week);
    return who === undefined ? null : week.sit(who);
  }), true),
  rule('ask them to come tomorrow', /\b(tomorrow|another (day|time)|some other (day|time)|come back|no time|not today|send (\w+ )?(away|home))\b/, when((line, week) => {
    const who = meant(line, week);
    return who === undefined || !line.has(/^ ?(ask|tell|say|send|come|tomorrow|not|no|can|could|sorry|put)\b/) ? null : week.later(who);
  }), true),
  rule('tea for whoever is waiting', /\b(tea|cay)\b/, when((line, week, { bench }) => {
    if (!line.has(/^ ?(tea|cay|glass of tea|offer|give|bring|make|serve|pour|order|have|fetch|get|call for|send)\b/) || line.has(/\b(engine|motor|wing|cover|car|bonnet|block|glass on)\b/)) return null;
    const named = week.named(line, week.waiting) ?? (week.named(line, week.inHand) === undefined && (bench.job === null || bench.job.tea || line.has(/\b(gate|stool|waiting|other)\b/)) ? week.waiting[0] : undefined);
    return named === undefined ? null : week.sit(named, true);
  }), true),
  // Turning round is one thing, turning a bolt another.
  rule('turn round', /^(turn (round|around|to (gate|door|customer|him|her|them|next|new( 1| one)?|\w+( \w+)?))|greet\b.*|say (hello|hi|good (morning|day))\b.*|hello|hi|merhaba|(go|walk) to (gate|door|street)|(wave|call|let|invite|bring|ask|wave) (him|her|them|it|\w+( \w+)?)( come)? (in|over)|(see|attend|talk|speak|go) to \w+( \w+)?|welcome\b.*)$/, when((line, week, { bench }) => {
    const named = week.named(line, [...week.waiting, ...week.inHand]);
    if (named !== undefined) return named.job === bench.job?.id && !line.has(/turn|go /) ? null : week.turnTo(named);
    const [first] = week.waiting;
    if (first === undefined) return line.has(/\b(gate|door|street|round|around)\b/) ? week.who() : null;
    // "Turn to him" is about whoever has just come.
    return week.turnTo(first);
  }), true),
  rule('point at the glasses', /\bglasses\b/, when((_, __, { bench }) => bench.say('glasses', 'You tap your own chest. He looks down at his, and there they are. Neither of you laughs.', 'You lift them by the string and put them in his hand.')), true),
  // He sits there all day, and says nothing about a car. He couldn't hear the question.
  rule('ask Sabri Usta', /\b(sabri|old man)\b/, when((line, _, { bench }) => {
    if (bench.job?.who === 'sabri' || line.has(/\b(owe|rent|car)\b/)) return null;
    if (line.has(/\b(tea|cay|glass)\b/)) return bench.say('sabri tea', 'Sabri Usta takes the glass without looking, and stands it on the wing. He watches the tea, not you.', 'He lifts the glass by two fingers. That is a thank you.');
    if (!line.has(/^ ?(ask|let|have|tell|talk|speak|show|look|go|call|say|shout|wave|thank|nod|consult|get|what)\b/)) return null;
    if (line.has(/^ ?(look|what (is|does|s) \w+ do)/)) return bench.say('look at sabri', 'Sabri Usta sits on his chair with his palm on the iron post, and his eyes shut.', 'His tea stands beside him. He looks into it from time to time, as others look at a clock.');
    return bench.say('ask sabri', 'Sabri Usta watches your mouth, shrugs, and lays his palm on the wing. Then he points at yours.', 'He holds a hand behind his ear, for fun, and lets it drop again. He looks at the car, and then at you.', 'Sabri Usta taps his ear, and then yours. It is your turn, that means.');
  }), true),
  rule('sweep the floor', /^(sweep|broom|tidy|clean up( shop| garage| here| floor)?$|mop floor|clean (shop|garage|floor|windows?))\b/, when((_, __, { bench }) => bench.say('sweep', "You sweep. Three shells of sunflower seeds, one washer, and the cat, who doesn't move.", 'You sweep once round the chair of Sabri Usta. He lifts his feet.', 'The floor is as clean as a floor like this gets.')), true),
  // Whoever speaks to somebody turns to them first.
  rule('turn round', /^(tell|ask|talk to|speak to|give|show|say to|send|offer)\b/, when((line, week, shop) => {
    const there = week.named(line, [...week.waiting, ...week.inHand]);
    if (there === undefined || there.job === shop.bench.job?.id) return null;
    if (shop.bench.job?.stage === 'haggle') return shop.visits.held();
    return `${week.turnTo(there)}\n${shop.redo(line)}`;
  }), true),
];
