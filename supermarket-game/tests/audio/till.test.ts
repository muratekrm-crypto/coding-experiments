/** The checkout as one hears it: real mornings at Dot's counter go through all maps, as in the game but without a loudspeaker. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/app';
import type { Played } from '../../src/audio/diary';
import { till as tillSounds } from '../../src/audio/map/till';
import { maps } from '../../src/audio/maps';
import { HOME, toNote, type Harmony } from '../../src/audio/notes';
import { createPlayer } from '../../src/audio/player';
import type { AnyRule, Hit } from '../../src/audio/rules';
import { createHouse } from '../../src/audio/space';
import { sounds } from '../../src/audio/table';
import { rangeOf } from '../../src/audio/takes';
import { PIECES, isNote } from '../../src/shared/coins';
import { servedAt } from '../../src/sim/state/tills';
import { nextMove } from '../../src/sim/till/clerk';
import type { Command, Sim, SimEvent } from '../../src/sim/types';
import { must } from '../sim/shop-helpers';
import { BISCUITS, JAM, join, onBelt, openShop, PEAS, SUGAR, sellLoose, setOdds, shopFor, stand, TEA, TOMATOES } from '../sim/till-helpers';
import bossa from '../../public/audio/music/low-tide-bossa.json';
import cashUp from '../../public/audio/music/cash-up.json';

sellLoose(SUGAR, TEA);
beforeEach(() => {
  setOdds();
  tillSounds.reset?.({} as Ctx);
});

interface Heard {
  event: SimEvent;
  hit: Hit;
  /** What became of it. 'blocked' stands for "would be heard": there is no loudspeaker here. */
  played: Played;
}

/** Sits in the shop like the module in the game: gets every event, looks at every tick. */
function listenTo(sim: Sim) {
  const player = createPlayer(1);
  player.house(createHouse((room) => sim.state.shop.rooms[room] !== undefined), new Set());
  const ctx = { sim } as Ctx;
  const heard: Heard[] = [];
  const look = () => {
    const { tick, player: body } = sim.state;
    player.frame(tick / 10, tick, { x: body.x, y: 1.62, z: body.z, heading: body.heading });
  };
  const give = (event: SimEvent): Heard[] => {
    look();
    const now = maps.flatMap((map) => {
      const hits = (map.events?.[event.type] as AnyRule | undefined)?.(event, ctx, player) ?? [];
      return (Array.isArray(hits) ? hits : [hits as Hit]).flatMap((hit) => {
        const { sound, ...options } = hit;
        if (options.at === null) return [];
        player.play(sound, options, event.type);
        return [{ event, hit, played: player.diary.read().at(-1)! }];
      });
    });
    heard.push(...now);
    return now;
  };
  return {
    player,
    heard,
    give,
    /** Gives a command, as the player does, and returns what is heard of it. */
    do(command: Command): Heard[] {
      must(sim, command);
      return sim.drain().flatMap(give);
    },
    tick(count = 1) {
      for (let i = 0; i < count; i++) {
        sim.tick();
        for (const event of sim.drain()) give(event);
        for (const map of maps) map.tick?.(ctx, player);
      }
    },
    belts: () => tillSounds.loops!(ctx),
  };
}

type Listener = ReturnType<typeof listenTo>;

const reaches = ({ played }: Heard) => played.not === 'blocked';
const of = (heard: readonly Heard[], type: string) => heard.filter(({ event }) => event.type === type);
/** What should have been heard and was not, in short. */
const lost = (heard: readonly Heard[]) => heard.filter((each) => !reaches(each)).map(({ event, played }) => `${event.type}: ${played.id} at ${played.time} + ${played.delay} ${played.not}`);
const names = (heard: readonly Heard[]) => heard.map(({ hit }) => hit.sound);
const noteOf = ({ hit, played }: Heard) => Math.round(toNote(sounds[hit.sound].pitch![played.take]! * played.rate));

/** Somebody comes to the counter. How they went shopping is not what is listened to here. */
function comes(sim: Sim, goods: string[], body: Parameters<typeof shopFor>[2] = {}, payer: Parameters<typeof join>[2] = {}): number {
  const customer = shopFor(sim, goods, body);
  sim.drain();
  join(sim, customer, payer);
  return customer;
}

/** The next right move of whoever serves, or a tick if the customer is busy. Returns what the move sounded like. */
function goOn(sim: Sim, ears: Listener, till: ReturnType<typeof openShop>['till'], every = 4): Heard[] | null {
  const command = nextMove(sim.state, till);
  const heard = command && ears.do(command);
  ears.tick(command ? every : 1);
  return heard;
}

/** Every sound that a move of the player makes comes at once. */
function expectAnswer(heard: readonly Heard[], what: string) {
  const first = heard.filter(reaches).filter(({ played }) => played.delay < 0.02);
  expect(first.length, `${what} is not heard at once: ${JSON.stringify(heard.map(({ played }) => played))}`).toBeGreaterThan(0);
}

function serve(sim: Sim, ears: Listener, till: ReturnType<typeof openShop>['till']): void {
  for (let i = 0; i < 400 && till.visits.length > 0; i++) {
    const command = nextMove(sim.state, till);
    const heard = goOn(sim, ears, till);
    if (command && heard) expectAnswer(heard, command.type);
  }
  expect(till.visits).toEqual([]);
}

describe('a morning at the counter', () => {
  it('cash: every move answers, and the whole is told in the right order', () => {
    setOdds({ tips: 10 });
    const { sim, till } = openShop({ cash: 10_000 });
    const ears = listenTo(sim);
    expectAnswer(ears.do({ type: 'till.enter', till: till.id }), 'stepping in');
    comes(sim, [PEAS, PEAS, TOMATOES, JAM], { purse: [1000, 100, 50, 20, 10, 5] }, { way: 'round', generous: 1 });
    serve(sim, ears, till);

    const { heard } = ears;
    expect(names(of(heard, 'till.laid'))).toEqual(['belt_tin', 'belt_tin', 'belt_tin', 'belt_glass']);
    // The note, a line of the receipt, and the bag when it is in there.
    expect(names(of(heard, 'till.rung'))).toEqual(Array.from({ length: 4 }, () => ['scan', 'ui_print', 'into_bag']).flat());
    expect(names(of(heard, 'till.totalled'))).toEqual(['switch_on', 'ui_print', 'ui_print', 'ui_print', 'purse_open']);
    expect(names(of(heard, 'till.tendered'))).toEqual(['note', 'tag_down', 'drawer_open', 'ui_tear']);
    // 6.45 of change: a note and four coins, one click each.
    expect(names(of(heard, 'till.given'))).toEqual(['note', 'coin', 'coin', 'coin', 'coin']);
    // Out of the hand, the stamp, their note from the tray, and the drawer.
    const paid = of(heard, 'till.paid');
    expect(names(paid)).toEqual(['rustle', 'note', 'coin', 'coin', 'coin', 'coin', 'ui_stamp', 'note', 'drawer_close', 'purse_shut']);
    const delays = paid.slice(6, 9).map(({ hit }) => hit.delay!);
    expect(delays).toEqual(delays.toSorted((a, b) => a - b));
    expect(names(of(heard, 'till.tipped'))).toEqual(['coin_tray']);
    expect(names(of(heard, 'till.bagTaken'))).toEqual(['bag_up']);
    expect(lost(heard)).toEqual([]);
  });

  it('card: ka-chunk, the pen, the slip', () => {
    const { sim, till } = openShop();
    const ears = listenTo(sim);
    ears.do({ type: 'till.enter', till: till.id });
    comes(sim, [BISCUITS, JAM], {}, { way: 'card' });
    serve(sim, ears, till);
    const card = ears.heard.filter(({ event }) => /card|lever|signed|slip/i.test(event.type));
    expect(names(card)).toEqual(['tag_up', 'tag_down', 'imprint_there', 'imprint_back', 'ui_tear', 'ui_write', 'tag_up', 'slip_torn']);
    expect(names(ears.heard)).not.toContain('drawer_open');
    // The pen is still when it is laid down.
    const [write, laid] = [card[5]!, card[6]!];
    expect(write.played.time + write.played.delay + sounds.ui_write.at[0]![1] / 44100).toBeLessThan(laid.played.time + 0.12);
  });

  it('scale, torn bars, second thoughts, and mistakes of the player', () => {
    setOdds({ torn: 1 });
    const { sim, till } = openShop();
    const ears = listenTo(sim);
    ears.do({ type: 'till.enter', till: till.id });
    comes(sim, [SUGAR, PEAS, SUGAR, SUGAR, JAM], { purse: [1000, 1000] });
    ears.tick(30);
    // A wrong picture: the key clicks, but the note is low, and no melody begins.
    const wrong = ears.do({ type: 'till.weigh', unit: onBelt(till, SUGAR), as: TEA });
    expect(names(wrong)).toEqual(['scan_miss', 'switch_on']);
    expect(wrong[0]?.hit.caption).toMatch(/picture/);
    const right = ears.do({ type: 'till.weigh', unit: onBelt(till, SUGAR), as: SUGAR });
    expect(names(right)).toEqual(['scan', 'switch_on', 'ui_print', 'into_bag', 'into_bag', 'into_bag']);
    expect(lost(right)).toEqual([]);
    till.belt.find(({ unit }) => unit.product === JAM)!.doubts = sim.state.tick + 1;
    ears.tick(2);
    expect(names(of(ears.heard, 'till.declined'))).toEqual(['rustle']);
    while (servedAt(till)?.stage !== 'cash') goOn(sim, ears, till);
    expect(names(of(ears.heard, 'till.setAside'))).toEqual(['take_glass', 'pour_glass']);
    expect(names(ears.do({ type: 'till.handOver' }))).toEqual(['scan_miss']);
    expect(names(ears.do({ type: 'till.give', piece: 200 }))).toEqual(['coin']);
    expect(names(ears.do({ type: 'till.takeBack', piece: 200 }))).toEqual(['coin_tray']);
    serve(sim, ears, till);
  });

  it('impatience is heard, and so is the basket that stays behind and goes back', () => {
    const { sim, till } = openShop();
    const ears = listenTo(sim);
    comes(sim, [PEAS, JAM], { purse: [500] }, { patience: 25 });
    ears.tick(300);
    expect(till.visits).toEqual([]);
    const signs = of(ears.heard, 'till.waited');
    expect(new Set(names(signs))).toEqual(new Set(['rustle', 'tread_leather_wood']));
    expect(signs.every(({ hit }) => hit.caption)).toBe(true);
    expect(names(of(ears.heard, 'till.abandoned'))).toEqual(['basket_slam']);
    expect(lost(ears.heard)).toEqual([]);
    expectAnswer(ears.do({ type: 'till.collect', till: till.id }), 'taking the basket');
    expectAnswer(ears.do({ type: 'till.deposit', till: till.id }), 'putting it down');
    ears.do({ type: 'till.collect', till: till.id });
    const thrown = ears.do({ type: 'goods.discard', what: 'all' });
    expect(names(thrown)).toEqual(expect.arrayContaining(['throw', 'basket_down']));
  });

  it('what a customer keeps to themselves is not given away', () => {
    const { sim, till } = openShop();
    const ears = listenTo(sim);
    ears.do({ type: 'till.enter', till: till.id });
    comes(sim, [PEAS], { purse: [500] }, { honest: false });
    while (servedAt(till)?.stage !== 'cash') goOn(sim, ears, till);
    ears.do({ type: 'till.give', piece: 500 });
    const paid = ears.do({ type: 'till.handOver' });
    expect(of(paid, 'till.mistaken')).toEqual([]);
    expect(names(paid).filter((name) => name === 'coin_tray')).toEqual([]);
  });
});

/** Seconds from which to which something sounds. */
const spanOf = ({ hit, played }: Heard) => {
  const from = played.time + played.delay;
  return [from, from + sounds[hit.sound].at[played.take]![1] / 44100 / played.rate] as const;
};

function mostAtOnce(heard: readonly Heard[]): number {
  const spans = heard.filter(reaches).map(spanOf);
  return Math.max(...spans.map(([at]) => spans.filter(([from, to]) => from <= at && to > at).length));
}

/** Chords of a real song, as the clock of the music tells them. */
const chordAt = (seconds: number): Harmony => bossa.chords.findLast(({ t }) => t <= seconds) ?? HOME;

describe('an expert', () => {
  const BASKET = [PEAS, JAM, TOMATOES, BISCUITS, PEAS, JAM, TOMATOES, BISCUITS, PEAS, JAM, TOMATOES, BISCUITS, PEAS, JAM, TOMATOES, BISCUITS, PEAS, JAM, TOMATOES, PEAS];

  /** Twenty goods in eight seconds, then six pieces of change in two, while the song goes on. */
  function rush(alongside?: (ears: Listener, sim: Sim, i: number) => void) {
    const { sim, till } = openShop({ cash: 10_000 });
    const ears = listenTo(sim);
    ears.do({ type: 'till.enter', till: till.id });
    comes(sim, BASKET, { purse: [5000] }, { secondsPerUnit: 0.1 });
    ears.tick(12);
    const start = sim.state.tick;
    const chords: Harmony[] = [];
    for (let i = 0; i < 20; i++) {
      ears.player.harmony = chordAt((sim.state.tick - start) / 10 + 20);
      chords.push(ears.player.harmony);
      const move = nextMove(sim.state, till)!;
      expect(move.type).toBe('till.scan');
      expectAnswer(ears.do(move), `scan ${i}`);
      alongside?.(ears, sim, i);
      if (i < 19) ears.tick(4);
    }
    expect(sim.state.tick - start).toBeLessThanOrEqual(80);
    while (servedAt(till)?.stage !== 'cash') ears.tick();
    const change = sim.state.tick;
    for (let i = 0; i < 6; i++) {
      ears.do({ type: 'till.give', piece: ([1000, 1000, 200, 100, 50, 20] as const)[i]! });
      ears.tick(3);
    }
    expect(sim.state.tick - change).toBeLessThanOrEqual(20);
    return { ears, chords, scans: of(ears.heard, 'till.rung').filter(({ hit }) => hit.sound === 'scan') };
  }

  it('hears each thing and each coin at once, and nothing piles up', () => {
    const { ears, scans } = rush();
    expect(scans).toHaveLength(20);
    expect(lost(ears.heard)).toEqual([]);
    const coins = of(ears.heard, 'till.given');
    expect(names(coins)).toEqual(['note', 'note', 'coin', 'coin', 'coin', 'coin']);
    for (const { played } of [...scans, ...coins]) expect(played.delay).toBe(0);
    expect(mostAtOnce(ears.heard)).toBeLessThanOrEqual(10);
  });

  it('makes a melody that follows the chords of the song and ends on one', () => {
    const { chords, scans } = rush();
    const notes = scans.map(noteOf);
    const fits = (note: number, tones: readonly number[]) => tones.includes(note % 12);
    expect(new Set(chords).size).toBeGreaterThan(2);
    for (const [i, note] of notes.entries()) {
      const { tones, scale } = chords[i]!;
      expect(fits(note, i % 2 === 0 ? tones : [...scale, ...tones]), `note ${i} is ${note}`).toBe(true);
      if (i > 0) expect(note).not.toBe(notes[i - 1]);
    }
    expect(fits(notes.at(-1)!, chords.at(-1)!.tones)).toBe(true);
    const ups = notes.filter((note, i) => i > 0 && note > notes[i - 1]!);
    expect(ups.length).toBeGreaterThan(11);
  });

  it('is not disturbed by staff at another till', () => {
    const alone = rush().scans.map(noteOf);
    const { ears, scans } = rush((listener, sim, i) => {
      // Mr Fenwick serves at a second counter, and his scanner speaks in the same moment.
      const rung = listener.heard.findLast(({ event }) => event.type === 'till.rung')!.event as Extract<SimEvent, { type: 'till.rung' }>;
      const counter = sim.state.shop.furniture[rung.till]!;
      sim.state.shop.furniture[900] = { ...counter, id: 900, x: counter.x - 3 };
      listener.give({ ...rung, till: 900, by: 77, left: 19 - i });
    });
    const [mine, his] = [0, 77].map((by) => scans.filter(({ event }) => (event as { by?: number }).by === by));
    expect(mine!.map(noteOf)).toEqual(alone);
    expect(his).toHaveLength(20);
    expect(lost([...mine!, ...his!])).toEqual([]);
    expect(Math.max(...his!.map(noteOf))).toBeLessThanOrEqual(rangeOf('scan')[0] + 13);
    for (const [i, { hit }] of his!.entries()) {
      expect(hit.db).toBeLessThanOrEqual(-5);
      expect(hit.weight).toBeLessThan(mine![i]!.hit.weight!);
    }
    expect(mostAtOnce(ears.heard)).toBeLessThanOrEqual(14);
  });

  it('may sweep over five things in the same moment', () => {
    const { sim, till } = openShop();
    const ears = listenTo(sim);
    ears.do({ type: 'till.enter', till: till.id });
    comes(sim, [PEAS, PEAS, TOMATOES, JAM, PEAS, TOMATOES], { purse: [5000] }, { secondsPerUnit: 0.1 });
    ears.tick(12);
    const swept = Array.from({ length: 5 }, () => ears.do(nextMove(sim.state, till)!)).flat();
    expect(lost(swept)).toEqual([]);
    const starts = swept.filter(({ hit }) => hit.sound === 'scan').map((each) => spanOf(each)[0]);
    for (let i = 1; i < 5; i++) expect(starts[i]! - starts[i - 1]!).toBeCloseTo(0.075, 2);
  });
});

it('a new customer gets a new melody, even at once', () => {
  const player = createPlayer(1);
  const range = rangeOf('scan');
  player.frame(1, 10, { x: 0, y: 0, z: 0, heading: 0 });
  const first = [player.next('scan', range), player.next('scan', range), player.next('scan', range, true)];
  expect(first[2]).toBeGreaterThan(first[0]!);
  expect(player.next('scan', range)).toBe(first[0]);
});

it('coins are told apart by their notes, the big ones low, over every chord', () => {
  const coins = PIECES.filter((piece) => !isNote(piece));
  const { sim, till } = openShop();
  for (const harmony of [HOME, ...bossa.chords, ...cashUp.chords]) {
    const ears = listenTo(sim);
    ears.player.harmony = harmony;
    const notes = coins.map((piece) => {
      const [hit] = tillSounds.events!['till.given']!({ type: 'till.given', till: till.id, by: 0, piece } as never, { sim } as Ctx, ears.player) as Hit[];
      return hit!.note!;
    });
    expect(notes).toEqual([...new Set(notes)].toSorted((a, b) => a - b));
    for (const note of notes) expect([...harmony.scale, ...harmony.tones]).toContain(note % 12);
    for (const note of notes) expect(note).toBeLessThanOrEqual(rangeOf('coin')[1]);
  }
});

it('a child who pays with thirty coins makes a short rattle of it', () => {
  const { sim, till } = openShop();
  const ears = listenTo(sim);
  const pieces = Array.from({ length: 30 }, () => 5 as const);
  const heard = ears.give({ type: 'till.tendered', till: till.id, customer: 0, way: 'small', pieces, sum: 150, total: 150, change: 0, point: { x: 1, y: 1, z: -1 } } as unknown as SimEvent);
  // Nine of them, and the card for good visits, the drawer and the receipt.
  expect(heard.length).toBeLessThanOrEqual(12);
  expect(Math.max(...heard.map(({ played }) => played.delay))).toBeLessThan(0.8);
});

it('the belt hums while it runs, and not when it stands', () => {
  const { sim, till } = openShop();
  const ears = listenTo(sim);
  ears.tick(3);
  expect(ears.belts()).toEqual([]);
  ears.do({ type: 'till.enter', till: till.id });
  comes(sim, [PEAS, JAM, TOMATOES, BISCUITS, PEAS, JAM], { purse: [1000] });
  let [ran, stood, hummed, stops] = [0, 0, 0, 0];
  for (let i = 0; i < 80; i++) {
    const before = till.run;
    // Goods are laid down at the scanner: the belt has to run when one of them is gone.
    const move = i % 12 === 11 ? nextMove(sim.state, till) : null;
    if (move?.type === 'till.scan') ears.do(move);
    ears.tick();
    const runs = till.run !== before;
    stood = runs ? 0 : stood + 1;
    if (stood === 1) stops++;
    const loops = ears.belts();
    if (runs && i > 0) expect(loops).toMatchObject([{ sound: 'belt' }]);
    if (stood > 3) expect(loops).toEqual([]);
    ran += runs ? 1 : 0;
    hummed += loops.length;
  }
  expect(ran).toBeGreaterThan(10);
  expect(hummed).toBeLessThanOrEqual(ran + 3 * stops);
});

it('staff serve the same customers more softly, from behind their counter', () => {
  const { sim, till } = openShop();
  const { id: fenwick } = must(sim, { type: 'body.place', body: { role: 'staff' } });
  stand(sim, fenwick, 'operator');
  must(sim, { type: 'till.enter', till: till.id, by: fenwick, clerk: { secondsPerUnit: 1, secondsPerPiece: 0.5, mistakes: 0, neat: 1 } });
  must(sim, { type: 'player.pose', x: 2, z: -4, heading: 0, pitch: 0, crouched: false });
  sim.drain();
  const ears = listenTo(sim);
  comes(sim, [PEAS, JAM], { purse: [1000] });
  ears.tick(200);
  expect(till.visits).toEqual([]);
  const atTill = ears.heard.filter(({ event }) => event.type.startsWith('till.'));
  expect(names(atTill)).toEqual(expect.arrayContaining(['scan', 'into_bag', 'drawer_open', 'note', 'coin', 'drawer_close']));
  for (const { hit, played } of atTill) {
    expect(hit.at).toBeTruthy();
    expect(played.db).toBeLessThan(sounds[hit.sound].kind === 'interface' || hit.sound === 'rustle' ? 9 : 0);
  }
  // Nobody has to be told about it in words, except that a till is no secret.
  expect(atTill.filter(({ hit }) => hit.caption)).toEqual([]);
});
