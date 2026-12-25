/**
 * Reads people out.
 *
 *   node tools/words.ts                 ten visits, played by the real rules, as they'd be heard
 *   node tools/words.ts 3 4             only these
 *   node tools/words.ts again [3 4]     the same ten a month later, by people who remember what they said the first time
 *   node tools/words.ts blind [visits]  the same with numbers instead of names; `key` tells who it was
 *   node tools/words.ts quiz [seed]     forty lines from anywhere, shuffled and without names
 *   node tools/words.ts quiz-key [seed]
 *   node tools/words.ts weeks [seed]    eight visits nobody has written, thrown with dice
 *   node tools/words.ts all hayri       everything one voice has (hayri, fikret, sabri, seref, anybody)
 *   node tools/words.ts count           how much of it is plain, and how much ends on a wink
 *   node tools/words.ts budget [seeds]  how many winks a visit has, over that many weeks
 *   node tools/words.ts thin [seeds]    what somebody says twice within six visits, over that many weeks: there is too little of it;
 *                                       and what a stranger says that another has said within three days, although there was something else
 *   node tools/words.ts noises          every noise, the way each of them does it
 *
 * A `*` in front of a line is a wink. Blind, nobody sees it.
 */
import { people } from '../src/content/people/index.ts';
import { common } from '../src/content/words/common.ts';
import { linesOf, noise, SCENES, VOICES } from '../src/content/words/index.ts';
import { ways } from '../src/content/words/pick.ts';
import { LINES } from '../src/sim/index.ts';
import type { LineId, NoiseKind, PersonId, Visit } from '../src/sim/index.ts';
import { stream } from '../src/sim/rng.ts';
import { at, FAULTS } from '../tests/people/shop.ts';
import { borrowed, twice, visitsIn, weeks, winks } from '../tests/words/chance.ts';
import { autumn, Play, WET } from '../tests/words/play.ts';
import type { Autumn, Heard } from '../tests/words/play.ts';

/** Soap on Fikret's belt, said to be as good as new. */
function packed(play: Play): Visit {
  const job = play.arrives('fikret', 'belt_slack');
  play.ask(job, 'when');
  play.ask(job, 'did');
  play.look(job, 'belt');
  play.claim(job, 'belt', 'replace', 90);
  play.haggle(job, { shout: { after: 1, scenes: ['sabri.aloud.2', 'fikret.overhears.1'] } });
  play.see('You send him for a walk, and rub a piece of soap along the old belt.');
  play.do({ type: 'job.near', job: job.id, who: 'fikret', here: false });
  play.work(job, 'belt_slack', 'botch');
  play.hand(job, 'new');
  play.scene('sabri.evening.4');
  play.scene('sabri.plain.1');
  return job;
}

const VISITS: readonly (readonly [title: string, play: (own: Autumn) => Heard[]])[] = [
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
    play.scene('hayri.watches.1');
    play.scene('hayri.asides.4');
    play.scene('hayri.talks.1');
    play.work(job, 'belt_slack', 'mend');
    play.scene('hayri.opening.5');
    play.hand(job, 'new');
    play.scene('hayri.leaves.2');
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
    play.scene('fikret.watches.1');
    play.scene('fikret.talks.2');
    play.scene('fikret.watches.3');
    play.work(job, 'clamp_dirty', 'mend');
    play.hand(job, 'new');
    play.scene('fikret.leaves.1');
    return play.end('fikret', true);
  }],
  ['Fikret. Soap, and "good as new"', (own) => {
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
    play.scene('hayri.watches.4');
    play.scene('hayri.talks.4');
    play.work(job, 'hose_split', 'botch');
    play.hand(job, 'holds');
    play.scene('sabri.evening.2');
    play.scene('sabri.plain.4');
    play.scene('sabri.evening.7');
    return play.end('hayri', true);
  }],
  ['Hayri Bey. The wrong part', (own) => {
    const play = new Play(13, own);
    const job = play.arrives('hayri', 'tappet_loose');
    play.ask(job, 'smell');
    play.claim(job, 'water_pump', 'replace', 150);
    play.haggle(job);
    play.see('You open the bonnet, wait a bit, and close it. You have done nothing.');
    play.scene('hayri.waits.1', 'hayri.waits.4');
    play.hand(job, 'new');
    play.see('This time you listen properly, and set one valve.');
    play.work(job, 'tappet_loose', 'mend');
    play.hand(job, 'free');
    play.scene('hayri.leaves.4');
    return play.end('hayri', false);
  }],
  ['Fikret. Insulted', (own) => {
    const play = new Play(17, own);
    const job = play.arrives('fikret', 'alt_bearing');
    play.ask(job, 'when');
    play.scene('fikret.talks.7');
    play.claim(job, 'alternator', 'replace', 950);
    play.see('You take an old one out of the box of broken parts.');
    play.show(job, 'box');
    play.haggle(job);
    play.scene('sabri.plain.2');
    play.nights(2);
    return play.end('fikret', false);
  }],
  ['Hayri Bey. Nothing at all', (own) => {
    const play = new Play(19, own);
    const job = play.arrives('hayri', null);
    play.ask(job, 'when');
    play.ask(job, 'did');
    play.tea(job);
    play.scene('hayri.waits.2');
    play.see('For a while you both look at the engine.');
    play.claim(job, null, 'nothing', 0);
    play.scene('sabri.aloud.1');
    play.scene('hayri.overhears.1');
    play.hand(job, 'free');
    play.scene('hayri.leaves.1');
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
    play.do({ type: 'job.off', job: play.jobOf('hayri').id });
    play.see('You put in a new lead, and he goes home.');
    FAULTS['lead_cracked']!.mend(at(play.own, first.car), lead);
    play.nights(3);
    play.weather = 'sun';
    const second = play.arrives('hayri', 'manifold_leak');
    play.look(second, 'alternator');
    play.claim(second, 'alternator', 'replace', 160);
    play.see('You take an old one out of the box of broken parts.');
    play.show(second, 'box');
    play.haggle(second);
    play.see('You put in a new gasket, and say nothing about it. The alternator stays where it is.');
    play.work(second, 'manifold_leak', 'mend');
    play.hand(second, 'new');
    play.nights(2);
    play.see('At the yearly inspection, Rüştü Bey opens the bonnet and tells him.');
    play.do({ type: 'job.look', car: second.car, by: 'rustu', via: 'inspector' });
    play.returns('hayri');
    play.amends(second.id, 'deny');
    play.scene('sabri.after.3');
    return play.end('hayri', false);
  }],
  ['Fikret. You tell him first. And how he comes after that', (own) => {
    const play = new Play(7, own);
    const old = play.before(() => packed(play));
    play.see('There is soap on his belt, and he does not know. You lock up and walk to the rank.');
    play.amends(old.id, 'money');
    play.see('He holds the lamp while you do it properly.');
    FAULTS['belt_slack']!.mend(at(play.own, old.car), 'belt');
    play.nights(2);
    const job = play.arrives('fikret', 'plug_fouled');
    play.ask(job, 'who');
    const plug = play.slot(job, 'plug_fouled');
    play.look(job, plug);
    play.claim(job, plug, 'clean', 45);
    play.show(job, 'part');
    play.haggle(job);
    play.scene('fikret.waits.6');
    play.scene('fikret.asides.5');
    play.work(job, 'plug_fouled', 'mend');
    play.hand(job, 'new');
    play.scene('fikret.leaves.3');
    play.scene('sabri.evening.5');
    play.scene('sabri.quiet.9');
    return play.end('fikret', true);
  }],
];

const nameOf = (who: PersonId): string => people[who]!.name;

function read(title: string, script: readonly Heard[], blind: boolean, from: number): number {
  console.log(`\n${blind ? 'VISIT' : title}\n${'-'.repeat(blind ? 5 : title.length)}`);
  let last: PersonId | null = null;
  let n = from;
  for (const { who, bubbles, seen, mood, tags, line } of script) {
    // It has just been said what they do.
    if (bubbles.length === 0 && seen !== null) continue;
    if (who === null || bubbles.length === 0) {
      // Whoever leaves something out doesn't say so. Only in a handshake is it an answer.
      if (who !== null && line !== 'shake.offers') continue;
      const what = who === null ? bubbles[0]! : `${nameOf(who)} says nothing.`;
      console.log(`${' '.repeat(16)}(${blind ? what.replace(/Hayri Bey|Fikret|Sabri|Şeref/g, 'Somebody') : what})`);
      if (who === null) last = null;
      continue;
    }
    for (const say of bubbles) {
      if (blind && who !== 'you') n++;
      const label = who === 'you' ? 'YOU' : blind ? `[${n}]` : who === last ? '' : nameOf(who).toUpperCase();
      const wink = !blind && say === bubbles[0] && tags.includes('joke');
      console.log(`${label.padEnd(wink ? 14 : 16)}${wink ? '* ' : ''}${say}${mood === 'plain' || blind ? '' : `   ~${mood}`}`);
      last = who;
    }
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

/** One game of eight visits each per seed, and the memory goes along. */
function thin(seeds: number): void {
  const all = new Map<string, number>();
  for (let seed = 1; seed <= seeds; seed++) for (const [say, n] of twice(weeks(seed, 8))) all.set(say, (all.get(say) ?? 0) + n);
  const street = new Map<string, number>();
  for (let seed = 1; seed <= seeds; seed++) for (const say of borrowed(seed)) street.set(say, (street.get(say) ?? 0) + 1);
  for (const [say, n] of [...street].sort(([, a], [, b]) => b - a)) console.log(`${String(n).padStart(5)}  strangers: ${say}`);
  const list = [...all].sort(([, a], [, b]) => b - a);
  for (const [say, n] of list) console.log(`${String(n).padStart(5)}  ${say}`);
  console.log(`${list.length} sentences, ${list.reduce((sum, [, n]) => sum + n, 0)} times, in ${seeds} games; strangers borrow ${street.size}`);
}

function budget(seeds: number): void {
  const all = Array.from({ length: seeds }, (_, seed) => visitsIn(weeks(seed + 1))).flat();
  const others = (who: PersonId) => who !== 'hayri' && who !== 'fikret';
  for (const [title, is, whose] of [
    ['Hayri Bey', (who: PersonId) => who === 'hayri', 'hayri'], ['Fikret', (who: PersonId) => who === 'fikret', 'fikret'], ['everybody else', others, null],
  ] as const) {
    for (const back of whose === null ? [null] : [false, true]) {
      const some = all.filter((one) => one.some(({ who }) => whose === null || who === whose) && (back === null || one.some((line) => line.back) === back) && one.length > 2);
      const counts = some.map((one) => winks(one, is));
      const lines = some.flat().filter(({ who, bubbles }) => is(who!) && bubbles.length > 0).length;
      const spread = [0, 1, 2, 3, 4].map((n) => `${n}: ${counts.filter((one) => one === n).length}`).join('  ');
      const sum = counts.reduce((a, b) => a + b, 0);
      console.log(`${(title + (back === true ? ', back' : '')).padEnd(18)}${some.length} visits, ${spread}   at most ${Math.max(...counts)}, ${(sum / some.length).toFixed(1)} on average, ${Math.round((100 * sum) / lines)} % of the lines`);
    }
  }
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
    own.day += 28;
    visits(more, false, own);
    break;
  }
  case 'blind': visits(more, true); break;
  case 'key': {
    const own = autumn();
    let n = 0;
    for (const [, play] of VISITS) for (const { who, bubbles } of play(own)) if (who !== null && who !== 'you') for (const _ of bubbles) console.log(`${++n} ${who}`);
    break;
  }
  case 'weeks': read(`Weeks, seed ${more[0] ?? 1}`, weeks(Number(more[0] ?? 1)), false, 0); break;
  case 'thin': thin(Number(more[0] ?? 100)); break;
  case 'budget': budget(Number(more[0] ?? 100)); break;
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
