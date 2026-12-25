import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { happened } from './album.ts';
import { ACT1 } from './data/act1.ts';
import { ACT2 } from './data/act2.ts';
import { DISTRICTS, ENDING, RULE } from './data/act4.ts';
import * as nightly from './data/night.ts';
import { ALBUM, PAGES, STAMPS, type StampId } from './data/stamps.ts';
import { peopleIn } from './acts/cityrules.ts';
import type { GameEvent } from './events.ts';
import { Game, WHOLE } from './game.ts';
import { play } from './play/player.ts';
import { SteadyHand } from './play/steady.ts';
import { decode } from './save/base64.ts';
import { BEAT, cityScene, doughScene, DT, FULL, GOOD, insideLayer, insideScene, layerOf, letGoAt, only, record, scene, shove, sound, stepUntil, streetBus } from './testing.ts';

const has = (game: Game, id: StampId): boolean => id in game.state.album.won;
const steps = (game: Game, seconds: number): void => stepUntil(game, ((n = 0) => () => (n += DT) > seconds)(), seconds + 1);
const again = (game: Game): Game => {
  const read = Game.load(game.save(), game.book);
  assert.ok(read.ok, read.ok ? '' : `${read.why}: ${read.detail}`);
  return read.game;
};
/** Ends in a burst, whatever it takes. */
const bang = (game: Game, by = 'wasp'): void => {
  const events = record(game);
  stepUntil(game, () => (game.tamper((s) => (s.bus.scream === null && (s.bus.shock[by] = 3), s.bus.hit = { source: by, at: s.time })), only(events, 'burst').some((e) => e.level === 0)));
};
/** With this going on. */
const at = (game: Game, mood: string): Game => {
  game.tamper((s, w) => {
    s.bus.trip.mood = mood;
    w.touch();
    for (const x of w.live(streetBus(game)).effects) if (x.from === mood) x.rule.ready?.(x.effect, x, w, streetBus(game));
  });
  return game;
};
const stopInside = (mood: string, best = 16_000): Game => {
  const game = insideScene({ best });
  game.tamper((s) => {
    s.moods.seen = Object.fromEntries([...WHOLE.moods.keys()].filter((id) => id !== mood).map((id) => [id, 1]));
    insideLayer(game).turn = { last: null, wait: 0 };
  });
  dive(game);
  assert.equal(game.mood?.id, mood);
  return game;
};
const dive = (game: Game, to = game.inside!.depth + 1): void => {
  assert.equal(game.do({ type: 'dive', to }), null);
  steps(game, 1.2);
};
/** The last stop of all: an empty street. */
const theEnd = (): Game => {
  const game = cityScene({ at: 'high-rise', aboard: peopleIn(DISTRICTS.at(-1)!) - 40 });
  letGoAt(game, game.breath.bar + 1 + GOOD);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => game.city!.stage === 'empty' && game.bus.phase === 'board');
  return game;
};
const queueing = (): Game => {
  const game = theEnd();
  steps(game, ENDING.empty + ENDING.walk + 0.5);
  assert.equal(game.city!.stage, 'queue');
  return game;
};
const line = Array.from({ length: 5 }, () => 'regular');

/** How each can be won, by hand. The others are won by the bots: see `tools/bots/album.test.ts`. */
const WAYS: Partial<Record<StampId, () => Game>> = {
  bridge() {
    // One more into a full bus without air, then off, and under it.
    const game = at(doughScene({ aboard: { regular: 14 }, line, pockets: [] }), 'bridge');
    shove(game);
    assert.equal(game.do({ type: 'pullAway' }), null);
    stepUntil(game, () => has(game, 'bridge'), 60);
    return game;
  },
  hello() {
    const game = scene({ line });
    assert.ok(!has(game, 'hello'));
    shove(game);
    return game;
  },
  bang() {
    const game = scene({ aboard: { regular: 9 }, line });
    bang(game);
    return game;
  },
  bless() {
    const game = scene({ aboard: { regular: 9, hiccupper: 1 }, line });
    bang(game, 'hiccupper');
    return game;
  },
  hair() {
    const game = scene({ aboard: { regular: 9 }, line });
    shove(game);
    let end = 0;
    game.events.on('scream', (e) => (end = game.state.time + e.seconds));
    stepUntil(game, () => (game.tamper((s) => end || (s.bus.shock['wasp'] = 3)), end > 0 && end - game.state.time < 0.1));
    assert.equal(game.do({ type: 'pullAway' }), null);
    return game;
  },
  nobody() {
    const game = scene({ line });
    for (let i = 0; i < 5; i++) {
      assert.ok(!has(game, 'nobody'));
      assert.equal(game.do({ type: 'pullAway' }), 'too-empty');
    }
    return game;
  },
  cat() {
    const game = scene({ line: ['cat', 'regular'], met: ['regular', 'cat'] });
    shove(game);
    assert.equal(game.do({ type: 'pullAway' }), null);
    return game;
  },
  pigeons() {
    const game = at(scene({ line }), 'pigeons');
    steps(game, 40);
    return game;
  },
  'not-you'() {
    const game = scene({ line });
    stepUntil(game, () => game.bus.next === 0);
    for (let i = 0; i < 5; i++) for (const c of [{ type: 'beginShove' }, { type: 'aim', opening: null }, { type: 'endShove' }] as const) assert.equal(game.do(c), null);
    return game;
  },
  window() {
    const game = scene({ line, parts: { 'open-window': 1, weld: 4 } });
    const opening = game.live().openings.find((o) => o !== 'door')!;
    for (let i = 0; i < 8; i++) shove(game, GOOD, { opening });
    assert.equal(game.do({ type: 'pullAway' }), null);
    return game;
  },
  tuba() {
    // The hand has just pressed it under the vent.
    const game = doughScene({ aboard: { regular: 9 }, line, parts: { vent: 1 } });
    game.tamper((s) => layerOf(game).pockets.push({ id: s.nextId++, x: 0.62, y: 0.7, vx: 0, vy: 0, size: 5, mine: true, fly: 0 }));
    steps(game, 0.1);
    return game;
  },
  sting() {
    const game = at(doughScene({ aboard: { regular: 4 }, line }), 'wasp');
    steps(game, 14);
    return game;
  },
  relief() {
    const game = doughScene({ aboard: { regular: 4 }, line, parts: { crew: 3, cord: 1 } });
    stepUntil(game, () => has(game, 'relief'), 120);
    return game;
  },
  pin() {
    const game = doughScene({ aboard: { regular: 16 }, parts: { 'safety-pin': 1 }, pockets: [{ x: 0.7, y: 0.5, share: 0.1 }] });
    stepUntil(game, () => has(game, 'pin'));
    return game;
  },
  set() {
    const kinds = [...ACT1.kinds, ...ACT2.kinds].map((k) => k.id);
    const game = doughScene({ aboard: Object.fromEntries(kinds.filter((id) => id !== 'cat').map((id) => [id, 1])), parts: { weld: 60 }, line });
    shove(game);
    assert.equal(game.do({ type: 'pullAway' }), null);
    assert.ok(!has(game, 'set'), 'one is missing');
    const full = doughScene({ aboard: Object.fromEntries(kinds.map((id) => [id, 1])), parts: { weld: 60 }, line });
    shove(full);
    assert.equal(full.do({ type: 'pullAway' }), null);
    return full;
  },
  teams() {
    const game = doughScene({ aboard: { team: 2 }, parts: { weld: 12 }, line });
    shove(game);
    assert.equal(game.do({ type: 'pullAway' }), null);
    return game;
  },
  dive() {
    const game = insideScene();
    dive(game);
    return game;
  },
  domino() {
    // One bang in there, and it is so tight out here that this is enough.
    const game = insideScene({ fill: 1.05 });
    const events = record(game);
    dive(game);
    for (let i = 0; i < 8 && only(events, 'burst').length === 0; i++) shove(game, i % 2 ? FULL : 0.6);
    stepUntil(game, () => (game.tamper(() => only(events, 'burst').length || (insideLayer(game).decks[0]!.bus.shock['wasp'] = 3)), only(events, 'burst').some((e) => e.level === 0)));
    assert.equal(only(events, 'burst')[0]!.level, 1);
    return game;
  },
  popcorn() {
    const game = insideScene({ fill: 0.5, parts: { mattress: 1 } });
    const events = record(game);
    dive(game);
    for (let i = 1; i <= 3; i++) {
      assert.ok(!has(game, 'popcorn'));
      stepUntil(game, () => (game.tamper((s) => ((insideLayer(game).decks[0]!.bus.shock['wasp'] = 3), (s.bus.shock = {}))), only(events, 'burst').length >= i), 90);
    }
    return game;
  },
  shelf() {
    const game = insideScene({ fill: 0.3 });
    game.tamper((s, w) => {
      for (let i = 0; i < 10; i++) s.bus.riders.push({ id: s.nextId++, kind: 'parcel', people: 50, load: 5, fare: 50, season: false });
      w.touch();
    });
    assert.equal(game.do({ type: 'pullAway' }), null);
    return game;
  },
  tube() {
    const game = insideScene({ parts: { tube: 1 } });
    dive(game);
    assert.equal(game.do({ type: 'use', part: 'tube' }), null);
    return game;
  },
  lost() {
    const game = stopInside('lost-property');
    for (let i = 0; i < 24 && !has(game, 'lost'); i++) shove(game, BEAT);
    return game;
  },
  wakes() {
    const game = stopInside('cats-door');
    shove(game, BEAT, { opening: game.mood!.taken! });
    return game;
  },
  match() {
    const game = stopInside('blackout', 19_000);
    for (let i = 0; i < 4; i++) shove(game, BEAT);
    return game;
  },
  yoyo() {
    const game = insideScene({ fill: 0.5 });
    for (let i = 0; i < 10; i++) {
      assert.ok(!has(game, 'yoyo'));
      dive(game, 1);
      dive(game, 0);
    }
    return game;
  },
  sway() {
    const game = cityScene({ at: 'pier' });
    for (let i = 0; i < 12 && !has(game, 'sway'); i++) letGoAt(game, 2 * Math.ceil((game.breath.bar + 1) / 2) + BEAT);
    return game;
  },
  rug() {
    const game = cityScene({ at: 'bazaar' });
    letGoAt(game, game.breath.bar + 1 + GOOD);
    letGoAt(game, game.breath.bar + game.breath.phase + (RULE.carpet.to + RULE.carpet.gone) / 2);
    return game;
  },
  quiet() {
    const game = cityScene({ at: 'campus', aboard: 70_000 - 300 });
    for (let i = 0; i < 20 && crowdOf(game, 'campus') < 70_000; i++) letGoAt(game, game.breath.bar + 1 + BEAT);
    assert.equal(game.do({ type: 'pullAway' }), null);
    stepUntil(game, () => game.city!.district !== 'campus');
    return game;
  },
  crest() {
    const game = cityScene({ at: 'stadium' });
    stepUntil(game, () => game.bus.next === 0 && game.breath.phase < 0.2);
    letGoAt(game, game.breath.bar + 4 + BEAT);
    return game;
  },
  shift() {
    const game = cityScene({ at: 'factory' });
    stepUntil(game, () => (game.do({ type: 'beginShove' }), (game.bus.hand?.held ?? 0) > 0.12 && game.do({ type: 'endShove' }), has(game, 'shift')), 120);
    return game;
  },
  approved() {
    const game = cityScene({ at: 'ministry' });
    stepUntil(game, () => (game.do({ type: 'stamp', u: 0.5, v: 0.5 }), game.city!.rule.stamps === 9));
    return game;
  },
  lag() {
    const game = cityScene({ at: 'airport' });
    for (let i = 0; i < 30 && !has(game, 'lag'); i++) {
      const { bar } = game.breath;
      letGoAt(game, bar + 1 + ((BEAT - game.city!.rule.lag! / 24 + 1) % 1));
    }
    return game;
  },
  boing() {
    const game = cityScene({ at: 'high-rise' });
    for (let i = 0; i < RULE.floors.bites.length; i++) {
      stepUntil(game, () => game.breath.phase > BEAT && game.city!.rule.loose!);
      assert.equal(game.do({ type: 'fold' }), null);
    }
    return game;
  },
  oops() {
    const game = cityScene({ at: 'stadium', aboard: 40_000 });
    bang(game);
    return game;
  },
  pilot() {
    const game = cityScene({ at: 'pier', aboard: 52_000 - 100 });
    letGoAt(game, 2 * Math.ceil((game.breath.bar + 1) / 2) + BEAT);
    // It knows from the first district on that there will be others.
    game.tamper((s) => (s.album.memo['districts'] = 1));
    assert.equal(game.do({ type: 'pullAway' }), null);
    stepUntil(game, () => game.city!.district !== 'pier' && game.city!.district !== null);
    return game;
  },
  cord() {
    const game = theEnd();
    assert.equal(game.do({ type: 'pullAway' }), 'not-now');
    return game;
  },
  'after-you'() {
    const game = queueing();
    steps(game, 19);
    assert.ok(!has(game, 'after-you'));
    steps(game, 2);
    return game;
  },
  'cold-feet'() {
    const game = queueing();
    for (const c of [{ type: 'beginShove' }, { type: 'aim', opening: null }, { type: 'endShove' }] as const) assert.equal(game.do(c), null);
    return game;
  },
  gently() {
    const game = queueing();
    shove(game, BEAT);
    return game;
  },
};
const crowdOf = (game: Game, id: string): number => game.city!.map.find((p) => p.id === id)!.aboard;

for (const [id, way] of Object.entries(WAYS) as [StampId, () => Game][]) {
  test(`the stamp '${id}' can be won, is told once, and is still there in the next save`, () => {
    let told = 0;
    const game = way();
    assert.ok(has(game, id), Object.keys(game.state.album.won).join());
    game.watch((e) => void (e.type === 'stamp' && e.id === id && told++));
    const copy = again(game);
    assert.deepEqual(copy.state.album, game.state.album);
    copy.watch((e) => void (e.type === 'stamp' && e.id === id && told++));
    for (const g of [game, copy]) {
      if (!g.city) sound(g);
      play(g, new SteadyHand(2), { most: 15 });
    }
    assert.equal(told, 0, 'not again');
  });
}

test('it is told right after what has won it, before anybody can save, and only once', () => {
  const game = scene({ line });
  const events = record(game);
  let saved = '';
  game.events.on('shoved', () => (saved ||= game.save()));
  for (let i = 0; i < 4; i++) shove(game);
  assert.deepEqual(only(events, 'stamp').map((e) => e.id), ['hello']);
  assert.ok(events.findIndex((e) => e.type === 'stamp') > events.findIndex((e) => e.type === 'shoved'));
  const read = Game.load(saved);
  assert.ok(read.ok && has(read.game, 'hello'));
});

test('half-way to a stamp, saved and loaded: nothing is forgotten, and at the next stop it begins anew', () => {
  const game = scene({ line });
  for (let i = 0; i < 4; i++) game.do({ type: 'pullAway' });
  const copy = again(game);
  assert.ok(!has(copy, 'nobody'));
  copy.do({ type: 'pullAway' });
  assert.ok(has(copy, 'nobody'));
  shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => game.bus.phase === 'board');
  game.do({ type: 'pullAway' });
  assert.ok(!has(game, 'nobody'));
});

test('the album looks and does not touch: with all stamps, or with none, the game is the same', () => {
  const all = Object.fromEntries(STAMPS.map((s) => [s.id, 1]));
  const games = [Game.start(5, WHOLE), Game.start(5, WHOLE, all)];
  const [a, b] = games.map((g) => {
    const events = record(g);
    play(g, new SteadyHand(5), { most: 300 });
    return { events: events.filter((e) => e.type !== 'stamp'), state: { ...g.state, album: null } };
  });
  assert.deepEqual(a, b);
  assert.deepEqual(Object.keys(games[1]!.state.album.memo).length, 0);
  assert.equal(games[1]!.album.found, STAMPS.length);
});

test('old saves: what their numbers prove is in the album already, without a word', () => {
  const dir = 'src/core/save/old';
  const found: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    const text = readFileSync(`${dir}/${name}`, 'utf8');
    const { v, state } = JSON.parse(decode(text.trim().split('.')[2]!)) as { v: number; state: { best: number; time: number; stats: { bursts: number } } };
    if (v > 6) continue;
    const read = Game.load(text, WHOLE);
    assert.ok(read.ok);
    const { won } = read.game.state.album;
    assert.deepEqual(['bang' in won, 'hundred' in won, 'two-thousand' in won, 'fifty' in won, 'million' in won], [state.stats.bursts > 0, state.best >= 100, state.best >= 2000, state.best >= 50_000, state.best >= 1e6], name);
    assert.ok(Object.values(won).every((t) => t === state.time));
    const events = record(read.game);
    read.game.step(DT);
    assert.equal(only(events, 'stamp').length, 0);
    found[name] = Object.keys(won).join(' ');
  }
  assert.equal(found['v2-new.txt'], '');
  assert.match(found['v6-over.txt']!, /hello bang streak dive hundred two-thousand fifty all-but-one million/);
});

test('pages of acts that have not begun stay shut, unless an earlier game has been there', () => {
  const open = (game: Game): string[] => game.album.pages.filter((p) => p.open).map((p) => p.id);
  assert.deepEqual(open(Game.start(1, WHOLE)), ['stop']);
  assert.deepEqual(open(doughScene()), ['stop', 'dough']);
  assert.deepEqual(open(cityScene()), ['stop', 'dough', 'inside', 'city']);
  assert.deepEqual(open(theEnd()), ['stop', 'dough', 'inside', 'city', 'last']);
  assert.deepEqual(open(Game.start(1, WHOLE, { crest: 5 })), ['stop', 'city']);
});

test('the book: fifty-four of them, twelve for each act and six for the end, and no two alike', () => {
  assert.equal(STAMPS.length, 54);
  assert.deepEqual(PAGES.map((p) => STAMPS.filter((s) => s.page === p.id).length), [12, 12, 12, 12, 6]);
  for (const key of ['id', 'name', 'line', 'hint'] as const) assert.equal(new Set(STAMPS.map((s) => s[key])).size, STAMPS.length, key);
  // Whatever nobody needs is not kept: a table that grows for a whole evening would be a leak.
  const game = cityScene();
  for (const what of ['sways', 'rolls', 'rug'] as const) happened(game.state as never, { type: 'gesture', level: 0, what, n: 0 } as GameEvent);
  assert.ok(Object.keys(game.state.album.memo).length < 5);
});

test('the texts of album and night: only what our alphabet can draw, and no longer than where they go', () => {
  const listed = /\*\*Characters:\*\*[\s\S]*?\n\n/.exec(readFileSync('assets/font/README.md', 'utf8'))![0];
  const marks = /`([^`]+)`/.exec(listed)![1]!.split(' ');
  const can = new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ', ...marks]);
  const said: string[] = [];
  const walk = (x: unknown): void => {
    if (typeof x === 'string') said.push(x);
    else if (typeof x === 'object' && x !== null) for (const v of Object.values(x)) walk(v);
  };
  const { GUEST_SIGN, WITH, NOUNS, BEHIND, VISITORS, WISHES, TITLES, NIGHT_TALK } = nightly;
  walk([STAMPS, PAGES, ALBUM, { GUEST_SIGN, WITH, NOUNS, BEHIND, VISITORS, WISHES, TITLES, NIGHT_TALK }]);
  assert.ok(said.length > 250);
  for (const s of said) for (const c of s.replace('{}', '')) assert.ok(can.has(c), `no glyph for '${c}' in '${s}'`);
  for (const s of STAMPS) {
    // Two lines on the slip and in the book.
    assert.ok(s.name.length <= 26, s.name);
    assert.ok(s.line.length <= 62 && s.hint.length <= 62, s.id);
  }
});
