/** What is being said about you, and how it gets to you: with the first tea, or from somebody at the door. */
import { lineFor } from '../job/bill.ts';
import type { Gap, Job } from '../job/types.ts';
import type { Facts } from './lines.ts';
import { characterOf } from './opinion.ts';
import type { Told } from './talk.ts';
import { drives, forgetFor, jobOf, leftOf, note, said } from './tally.ts';
import type { Here } from './tally.ts';
import { TUNE } from './tune.ts';
import type { Echo, Hearsay, PersonId, Story, StoryKind } from './types.ts';

// ——— What is being said ———

const GOOD: readonly StoryKind[] = ['held', 'free', 'amends', 'praise'];
export const isGood = ({ kind }: Pick<Story, 'kind'>): boolean => GOOD.includes(kind);

/** That it runs like new, about a car that doesn't: nobody says that today. */
const isBelied = (game: Here, { kind, job }: Pick<Story, 'kind' | 'job'>): boolean => (kind === 'praise' || kind === 'held') && !drives(game, jobOf(game, job).car);

/** Whether the owner has told them, or somebody the owner told, how content they are. */
export const knowsOf = ({ state }: Here, id: PersonId, job: number): boolean => (state.people[id]?.heard ?? []).some(({ story, from }) =>
  from !== null && state.talk.stories.some((one) => one.id === story && one.job === job && (one.kind === 'praise' || one.kind === 'free')));

/** How much a story does to whoever has it. */
function weightOf(game: Here, { kind, settled }: Story, { from, detail }: Pick<Hearsay, 'from' | 'detail'>): number {
  const [hands, word] = TUNE.rumours[kind];
  const credit = from === null ? 1 : characterOf(game.state, game.content, from).credit;
  return Math.max(Math.abs(hands), Math.abs(word)) * detail * credit * (settled && !isGood({ kind }) ? TUNE.talk.settled : 1);
}

/** Whatever has got lost on the way isn't said, and nobody says more about a lie than was found. */
function hearsay(game: Here, { kind, job: id, whom, settled: _, thanked }: Story, from: PersonId, detail: number): Facts['arrive.heard'] {
  const { loses } = TUNE.talk;
  const job = jobOf(game, id);
  const { claim, paid, truth, patched, before, removed } = job;
  const bad = kind === 'lie' || kind === 'danger' || kind === 'denied';
  const all = truth.filter(({ known }) => known.includes(whom));
  const found = !bad || all.length === 0 ? null : all.reduce((a, b) => (rank(b.what) < rank(a.what) ? b : a));
  const knows = detail >= loses.part;
  const names = detail >= loses.price;
  const slot = found?.slot ?? null;
  const kindOf = slot === null || slot === claim?.slot ? claim?.part ?? null : (before.bad[slot] ?? removed[slot])?.kind ?? null;
  return {
    story: kind, from, whom: names ? whom : null, part: knows ? kindOf : null, price: names && kind !== 'free' && kind !== 'unfound' ? (kind === 'insult' ? claim!.price : paid) : null,
    what: knows ? found?.what ?? null : null, material: knows && found?.what === 'patch' && slot !== null ? patched[slot] ?? null : null,
    action: knows ? lineFor(job, slot)?.action ?? claim?.action ?? null : null, grade: knows ? found?.grade ?? null : null,
    denied: kind === 'denied', thanked: thanked === true,
  };
}

const WORST: readonly Gap[] = ['danger', 'patch', 'unchanged', 'used', 'needless', 'invented', 'dear', 'loose'];
const rank = (what: Gap): number => (WORST.includes(what) ? WORST.indexOf(what) : WORST.length);

type Kept = Echo['tea'][number];

/**
 * A night's talk. He keeps the one thing in mind that you don't know yet: what is bad for you before what is good.
 * If there was something bad about another car as well, that waits for the morning after, and no longer: then it's old.
 */
export function listen(game: Here, told: readonly Told[]): void {
  const { state } = game;
  const { echo } = state;
  const worth = ({ story, from, detail, waited }: Kept): number => {
    // What you have put right while it waited he keeps to himself.
    if (story.yours !== undefined || (waited && story.settled) || detail * characterOf(state, game.content, from).credit < TUNE.talk.stops * 0.5) return 0;
    if (!isGood(story)) return 1 + weightOf(game, story, { from, detail });
    // That somebody is content is news as long as you haven't heard of them.
    return leftOf(game, story.job) === undefined ? 0 : 0.5 + weightOf(game, story, { from, detail }) + (detail >= TUNE.talk.loses.part ? 0.1 : 0);
  };
  const best = (some: readonly Kept[]): Kept | null => some.reduce<Kept | null>((a, b) => (worth(b) > (a === null ? 0 : worth(a)) ? b : a), null);
  const all: Kept[] = [...echo.tea.map((one) => ({ ...one, story: asItIs(game, one.story) })), ...told.map(({ story, from, detail }) => ({ story, from, detail, waited: false }))];
  const first = best(all);
  const next = best(all.filter(({ story, waited }) => !waited && story.job !== first?.story.job && !isGood(story) && !story.settled));
  echo.tea = [first, next].flatMap((one) => (one === null ? [] : [{ ...one, story: { ...one.story } }]));
}

/** Between two of your weeks the street forgets things. He doesn't: he has kept it for you. */
const asItIs = ({ state: { talk } }: Here, kept: Story): Story => talk.stories.find(({ job, kind }) => job === kept.job && kind === kept.kind) ?? kept;

/** He puts the glass down, and doesn't go at once. After two such mornings he does: he has a street to serve. What he had for you he still has tomorrow. */
export function overTea(game: Here): void {
  const { state } = game;
  const { number, lately } = state.echo;
  const talked = (ago: number): boolean => lately.some((one) => one.what === 'tea' && one.number === number - ago);
  if (Array.from({ length: TUNE.echo.mornings }, (_, i) => i + 1).every(talked)) return;
  const [tea, ...later] = state.echo.tea;
  state.echo.tea = later.map((one) => ({ ...one, waited: true }));
  if (tea === undefined || state.people['seref'] === undefined) return;
  const story = asItIs(game, tea.story);
  if (isGood(story) && (leftOf(game, story.job) === undefined || isBelied(game, story) || talked(1) || !game.rng('echo').chance(TUNE.echo.tea))) return;
  tell(game, 'seref', 'street.seref', story, tea.from, tea.detail, story.job);
}

function tell(game: Here, by: PersonId, line: 'street.seref' | 'arrive.heard', story: Story, from: PersonId, detail: number, job: number): void {
  const facts = hearsay(game, story, from, detail);
  // Whoever hears whose car it was has heard of that car.
  if (facts.whom !== null) {
    story.yours = (story.yours ?? 0) + 1;
    forgetFor(game, story.job);
  }
  note(game, line === 'street.seref' ? 'tea' : `heard ${by}`);
  game.emit({ type: 'echo.heard', job: story.job, by, at: line === 'street.seref' ? 'tea' : 'door', story: story.kind, whom: facts.whom });
  said(game, by, line, facts, job);
}

type Heard = { story: Story; has: Hearsay };

export function news(game: Here, who: PersonId): Heard[] {
  const { state } = game;
  return (state.people[who]?.heard ?? []).flatMap((has) => {
    const story = state.talk.stories.find(({ id }) => id === has.story);
    return story === undefined || has.from === null || has.said || story.whom === who || isBelied(game, story) || (story.yours ?? 0) >= TUNE.echo.mouths ? [] : [{ story, has }];
  });
}

export const heaviest = (game: Here, all: readonly Heard[], from: number): Heard | null =>
  all.reduce<{ one: Heard | null; by: number }>((most, one) => {
    const by = weightOf(game, one.story, one.has);
    return by >= from && by > most.by ? { one, by } : most;
  }, { one: null, by: 0 }).one;

/** What has cost you some of their trust. They don't let you guess. Those who show nothing don't show that either. */
export function worst(game: Here, who: PersonId): Heard | null {
  if (characterOf(game.state, game.content, who).poker) return null;
  const all = news(game, who).filter(({ story }) => !isGood(story));
  // Whoever knows that you denied it has nothing to add about what it was.
  const denied = new Set(all.filter(({ story }) => story.kind === 'denied').map(({ story }) => story.job));
  return heaviest(game, all.filter(({ story }) => story.kind === 'denied' || !denied.has(story.job)), TUNE.echo.weighs.bad);
}

export function mention(game: Here, who: PersonId, { story, has }: Heard, job: number): void {
  has.said = true;
  tell(game, who, 'arrive.heard', story, has.from!, has.detail, job);
}

/** Somebody they know has praised what you said you did. Now they need one, too. */
export function wants(game: Here, { id, who, car }: Job): boolean {
  const { state, content } = game;
  const { echo, jobs, days } = state;
  const { chance, knows } = TUNE.echo.wants;
  if (characterOf(state, content, who).cars >= knows || echo.lately.some(({ what }) => what === 'wants')) return false;
  // Whoever has been sent to you has been told why.
  const sent = days?.callers.find((one) => one.car === car && one.stage !== 'gone')?.from ?? null;
  const last = sent === null ? undefined : jobs.findLast((one) => one.who === sent && one.said !== null && one.claim?.part != null);
  const told = news(game, who).find(({ story, has }) => isGood(story) && has.detail >= TUNE.talk.loses.part && jobOf(game, story.job).claim?.part != null);
  const about = last ?? (told === undefined ? undefined : jobOf(game, told.story.job));
  if (about === undefined || !game.rng('echo').chance(sent === null ? chance : 2 * chance)) return false;
  const { part, action } = about.claim!;
  const from = about.who;
  note(game, 'wants');
  forgetFor(game, about.id);
  game.emit({ type: 'echo.wants', job: about.id, who, from, part: part!, action });
  said(game, who, 'telling.wants', { part: part!, action, from }, id);
  return true;
}
