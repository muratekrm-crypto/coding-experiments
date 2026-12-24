/** What the player was promised: stop at any moment, come back to it, and never lose the last save. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from '../../src/app/save.ts';
import { disk, visit } from './host.ts';
import type { DatabaseTrouble, Disk, Visit } from './host.ts';

const later = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Plays so many steps and saves each of them. */
async function play(here: Visit, slot: Slot, ...steps: number[]): Promise<void> {
  for (const step of steps) {
    here.game!.step = step;
    const saved = await here.saves.save(slot);
    assert.ok(saved.ok, `step ${step} is saved`);
  }
}

/** What a player finds who opens the game again and loads this slot. */
async function comeBack(on: Disk, slot: Slot, options?: { spare?: boolean }): Promise<{ step: unknown; codes: string[]; spare: boolean; here: Visit }> {
  const here = visit(on);
  here.game = null;
  const loaded = await here.saves.load(slot, options);
  assert.equal(loaded.ok, here.game !== null);
  return { step: (here.game as Record<string, unknown> | null)?.step, codes: here.codes(), spare: loaded.ok && loaded.spare, here };
}

/** Changes everything stored in IndexedDB that begins with this. */
function harm({ database }: Disk, how: (text: string, key: string) => unknown, only: (key: string) => boolean = () => true): void {
  for (const [key, text] of database.texts) if (only(key)) database.texts.set(key, how(text as string, key));
}

const half = (text: string) => text.slice(0, text.length / 2);
/** The key of the last save of a slot. */
function last(on: Disk, slot: Slot): string {
  const time = (text: unknown) => (JSON.parse(atob((text as string).split('.')[3]!)) as { at: number }).at;
  const [first] = [...on.database.texts].filter(([key]) => key.startsWith(slot)).sort((a, b) => time(b[1]) - time(a[1]));
  return first![0];
}

test('a save comes back after the tab was closed, and the one before it too', async () => {
  const on = disk();
  await play(visit(on), '1', 1, 2, 3);
  assert.deepEqual([(await comeBack(on, '1')).step, (await comeBack(on, '1', { spare: true })).step], [3, 2]);
  assert.equal(on.database.texts.size, 2, 'and nothing older takes up room');
  assert.equal(on.small.texts.size, 0);
});

test('a save is the moment of the call, not of the writing', async () => {
  const on = disk();
  const here = visit(on);
  here.game!.step = 5;
  const saving = here.saves.save('1');
  here.game!.step = 6;
  await saving;
  assert.equal((await comeBack(on, '1')).step, 5);
});

test('slots know nothing of each other', async () => {
  const on = disk();
  const here = visit(on);
  await play(here, '1', 1);
  await play(here, '2', 2);
  await play(here, 'auto', 3);
  assert.ok((await here.saves.remove('2')).ok);
  const entries = await here.saves.list();
  assert.deepEqual(entries.map(({ slot, is, save }) => [slot, is, save?.day, save?.money]), [
    ['auto', 'held', 3, 7], ['1', 'held', 1, 7], ['2', 'empty', undefined, undefined], ['3', 'empty', undefined, undefined],
  ]);
  const gone = await here.saves.load('2');
  assert.equal(!gone.ok && gone.notice.code, 'empty');
});

test('views come back, late ones as soon as they are there', async () => {
  const on = disk();
  const first = visit(on);
  first.saves.registerView('hand', () => ({ bolt: 'alt_arm', done: 0.4 }), () => {});
  first.saves.registerView('place', () => [1, 2], () => {});
  first.saves.registerView('faulty', () => { throw new Error('made up'); }, () => {});
  await play(first, '1', 1);

  const second = visit(on);
  const got: unknown[] = [];
  second.saves.registerView('hand', () => null as unknown, (kept) => { got.push(kept); });
  second.saves.registerView('new', () => null, (kept) => { got.push(kept); });
  assert.ok((await second.saves.load('1')).ok);
  assert.deepEqual([...got], [{ bolt: 'alt_arm', done: 0.4 }, undefined]);
  // Saved before the last system has arrived: its share must not be lost on the way.
  await play(second, '2', 2);
  second.saves.registerView('place', () => null, (kept) => { got.push(kept); });
  assert.deepEqual([...got].at(2), [1, 2]);

  const third = visit(on);
  assert.ok((await third.saves.load('2')).ok);
  third.saves.registerView('place', () => null, (kept) => { got.push(kept); });
  assert.deepEqual([...got].at(3), [1, 2]);
  third.saves.begin();
  third.saves.registerView('hand', () => null, () => assert.fail('a new game holds nothing of the old one'));
});

// ---------------------------------------------------------------------------------------------
// Damage
// ---------------------------------------------------------------------------------------------

const DAMAGE: Record<string, (text: string, key: string) => unknown> = {
  'half written': half,
  empty: () => '',
  'not a text': () => ({ surprise: true }),
  'one letter changed': (text) => text.slice(0, -40) + (text.at(-40) === 'A' ? 'B' : 'A') + text.slice(-39),
  'something else': () => '{"hello":"world"}',
};

for (const [name, how] of Object.entries(DAMAGE)) {
  test(`${name}: the spare is loaded, and saving goes on beside it`, async () => {
    const on = disk();
    await play(visit(on), '1', 1, 2);
    const hurt = last(on, '1');
    harm(on, how, (key) => key === hurt);
    const { step, codes, spare, here } = await comeBack(on, '1');
    assert.deepEqual([step, spare], [1, true]);
    assert.deepEqual(codes, ['spare']);
    // The next save has to replace the broken one, not the only good one.
    await play(here, '1', 3);
    assert.deepEqual([(await comeBack(on, '1')).step, (await comeBack(on, '1', { spare: true })).step], [3, 1]);
  });
}

test('everything damaged: a message, the old game goes on, and the slot can be used again', async () => {
  const on = disk();
  await play(visit(on), '1', 1, 2);
  harm(on, half);
  const here = visit(on);
  here.game!.step = 77;
  assert.equal((await here.saves.list())[1]!.is, 'damaged');
  const loaded = await here.saves.load('1');
  assert.ok(!loaded.ok && loaded.notice.level === 'warn' && loaded.notice.text.includes('damaged'));
  assert.equal(here.game!.step, 77);
  await play(here, '1', 3);
  assert.equal((await comeBack(on, '1')).step, 3);
});

test('a whole save the game chokes on: the spare is loaded, and the other is never written over', async () => {
  const on = disk();
  await play(visit(on), '1', 1, 2);
  const picky = visit(on, {
    give: (state) => {
      const game = JSON.parse(state) as Record<string, unknown>;
      if (game.step === 2) throw new Error('made up: the game can’t read this');
      picky.game = game;
    },
  });
  assert.ok((await picky.saves.load('1')).ok);
  assert.equal(picky.game!.step, 1);
  assert.deepEqual(picky.codes(), ['spare']);
  await play(picky, '1', 3, 4, 5, 6);
  assert.ok([...on.database.texts.values()].length === 3, 'the last two, and the one that may be read some day');
  assert.equal((await comeBack(on, '1')).step, 6);
});

test('stopped in the middle of any write, there is always a whole save', async () => {
  const on = disk();
  const here = visit(on);
  await play(here, '1', 1, 2);
  for (let step = 3; step < 12; step++) {
    on.database.trouble = 'aborts';
    on.small.trouble = 'blocked';
    here.game!.step = step;
    await here.saves.save('1');
    on.database.trouble = on.small.trouble = null;
    // Everything the other tab has only in memory is gone.
    assert.equal((await comeBack(on, '1')).step, 2);
  }
});

// ---------------------------------------------------------------------------------------------
// Another version
// ---------------------------------------------------------------------------------------------

test('a save from a newer version is announced, never opened and never written over', async () => {
  const on = disk();
  await play(visit(on, { version: 2 }), '1', 1, 2);
  const kept = new Map(on.database.texts);

  const old = visit(on);
  assert.equal((await old.saves.list())[1]!.is, 'newer');
  const loaded = await old.saves.load('1');
  assert.ok(!loaded.ok && loaded.notice.code === 'newer' && loaded.notice.text.includes('newer version'));
  await play(old, '1', 3, 4, 5, 6);
  for (const [key, text] of kept) assert.equal(on.database.texts.get(key), text, `${key} is as it was`);
  assert.equal((await comeBack(on, '1')).step, 6);
});

test('a save in a form nobody knows yet is left alone as well', async () => {
  const on = disk();
  await play(visit(on), '1', 1, 2);
  harm(on, (text) => text.replace(/^gan1/, 'gan2'));
  const kept = new Map(on.database.texts);
  const { step, codes, here } = await comeBack(on, '1');
  assert.deepEqual([step, codes], [undefined, ['newer']]);
  here.game = { v: 1, step: 0 };
  await play(here, '1', 3, 4, 5);
  for (const [key, text] of kept) assert.equal(on.database.texts.get(key), text);
  const again = await comeBack(on, '1');
  assert.deepEqual([again.step, again.codes], [5, ['older']]);
});

test('after going back to an older version the spare from before can still be asked for', async () => {
  const on = disk();
  await play(visit(on), '1', 1);
  await play(visit(on, { version: 2 }), '1', 2);
  assert.deepEqual((await comeBack(on, '1')).codes, ['newer']);
  assert.equal((await comeBack(on, '1', { spare: true })).step, 1);
});

// ---------------------------------------------------------------------------------------------
// Places that don't work
// ---------------------------------------------------------------------------------------------

const TROUBLES: [DatabaseTrouble, string[]][] = [
  // A browser without the big store is nothing to worry anybody about.
  ['missing', []], ['blocked', []], ['private', []],
  ['full', ['second']], ['full-late', ['second']], ['silent-open', ['second']], ['silent', ['second']], ['aborts', ['second']],
];

for (const [trouble, codes] of TROUBLES) {
  test(`IndexedDB ${trouble}: the small store takes over, with its own spare`, async () => {
    const on = disk();
    on.database.trouble = trouble;
    const here = visit(on);
    await play(here, '1', 1, 2, 3);
    assert.deepEqual(here.codes(), codes, 'said once, not at every save');
    assert.equal(here.saves.trouble, null);
    assert.equal((await comeBack(on, '1')).step, 3);
    assert.equal((await comeBack(on, '1', { spare: true })).step, 2);
    assert.equal(on.small.texts.size, 2);

    on.database.trouble = null;
    assert.equal((await comeBack(on, '1')).step, 3, 'also when the database is back');
    await later(5); // Nobody opens a new tab while the last one is still saving.
    await play(visit(on), '1', 4, 5);
    assert.deepEqual([(await comeBack(on, '1')).step, (await comeBack(on, '1', { spare: true })).step], [5, 4]);
    assert.equal(on.small.texts.size, 0, 'the small store is empty again');
  });

  test(`IndexedDB ${trouble}, and no small store: the game goes on in memory and says so until that is over`, async () => {
    const on = disk();
    await play(visit(on), '1', 1);
    on.database.trouble = trouble;
    on.small.trouble = 'blocked';
    const here = visit(on);
    await later(2); // Nobody opens a new tab within the same millisecond.
    await play(here, '1', 2, 3);
    await play(here, '2', 4);
    assert.equal(here.saves.trouble?.level, 'warn');
    assert.ok(here.saves.trouble!.text.length > 60);
    assert.equal(here.codes().length, 1, 'said once');
    assert.ok((await here.saves.load('1')).ok);
    assert.equal(here.game!.step, 3);
    here.codes();

    on.database.trouble = on.small.trouble = null;
    await later(160);
    await play(here, 'auto', 9);
    assert.equal(here.saves.trouble, null);
    assert.deepEqual(here.codes(), ['safe']);
    const found = [];
    for (const slot of ['1', '2', 'auto'] as const) found.push((await comeBack(on, slot)).step);
    assert.deepEqual(found, [3, 4, 9], 'what was only in memory has been written after all');
    assert.equal((await comeBack(on, '1', { spare: true })).step, 2);
  });
}

test('full everywhere: the message says so, and the last save on the disk stays', async () => {
  const on = disk();
  await play(visit(on), '1', 1, 2);
  on.database.trouble = 'full';
  on.small.trouble = 'full';
  const here = visit(on);
  await play(here, '1', 3);
  assert.equal(here.saves.trouble?.code, 'full');
  assert.deepEqual([(await comeBack(on, '1')).step, (await comeBack(on, '1', { spare: true })).step], [2, 1]);
});

test('a small store that keeps nothing is found out', async () => {
  const on = disk();
  on.database.trouble = 'missing';
  on.small.trouble = 'forgetful';
  const here = visit(on);
  await play(here, '1', 1);
  assert.equal(here.saves.trouble?.code, 'blocked');
});

test('a storage that doesn’t answer is never shown as empty slots', async () => {
  const on = disk();
  await play(visit(on), '1', 1);
  on.database.trouble = 'silent';
  const here = visit(on);
  const opened = on.database.opened;
  assert.deepEqual((await here.saves.list()).map(({ is }) => is), ['unknown', 'unknown', 'unknown', 'unknown']);
  assert.equal(on.database.opened, opened + 1, 'and it is asked only once');
  assert.deepEqual((await comeBack(on, '1')).codes, ['unreachable']);
});

test('a page that is busy itself doesn’t blame the storage', async () => {
  const on = disk();
  await play(visit(on), '1', 1);
  on.database.trouble = 'busy';
  const here = visit(on);
  assert.deepEqual((await here.saves.list()).map(({ is }) => is), ['empty', 'held', 'empty', 'empty']);
  assert.deepEqual(here.codes(), []);
});

test('a connection the browser has closed is opened again', async () => {
  const on = disk();
  const here = visit(on);
  await play(here, '1', 1);
  on.database.dropped = true;
  await play(here, '1', 2);
  assert.equal(on.database.opened, 2);
  assert.deepEqual(here.codes(), []);
  assert.equal((await comeBack(on, '1')).step, 2);
});

test('with the clock turned back, the last save is still the last', async (t) => {
  const on = disk();
  await play(visit(on), '1', 1);
  t.mock.method(Date, 'now', () => 1000);
  await play(visit(on), '1', 2, 3);
  assert.deepEqual([(await comeBack(on, '1')).step, (await comeBack(on, '1', { spare: true })).step], [3, 2]);
});

test('what can’t be taken away is said', async () => {
  const on = disk();
  await play(visit(on), '1', 1);
  on.database.trouble = 'aborts';
  const removed = await visit(on).saves.remove('1');
  assert.ok(!removed.ok && removed.notice.code === 'stuck');
  on.database.trouble = null;
  assert.equal((await comeBack(on, '1')).step, 1);
});

test('mistakes of others don’t stop a save', async () => {
  const on = disk();
  const here = visit(on, { picture: () => { throw new Error('made up'); } });
  here.saves.on('saved', () => { throw new Error('made up'); });
  await play(here, '1', 1);
  assert.equal((await comeBack(on, '1')).step, 1);
  const silent = visit(on, { take: () => { throw new Error('made up'); } });
  const saved = await silent.saves.save('1');
  assert.ok(!saved.ok && saved.notice.code === 'unsaved');
  assert.equal((await comeBack(on, '1')).step, 1);
});

// ---------------------------------------------------------------------------------------------
// By itself
// ---------------------------------------------------------------------------------------------

/** A page that can be hidden and closed. */
function page() {
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const window = new EventTarget();
  return {
    document: document as unknown as Document,
    window: window as unknown as Window,
    hide() {
      document.visibilityState = 'hidden';
      document.dispatchEvent(new Event('visibilitychange'));
    },
    close() {
      this.hide();
      window.dispatchEvent(new Event('pagehide'));
    },
  };
}

test('many finished actions give few saves, and the last of them is never forgotten', async () => {
  const on = disk();
  const here = visit(on);
  let written = 0;
  here.saves.on('saved', () => written++);
  const began = performance.now();
  for (let step = 1; step <= 20; step++) {
    here.game!.step = step;
    here.saves.autosave();
    await later(5);
  }
  // One at once, one after the last action, and in between one every 60 ms, however long a busy machine takes.
  const most = 2 + (performance.now() - began) / 60;
  for (let n = 0; n < 100 && (await comeBack(on, 'auto')).step !== 20; n++) await later(20);
  assert.equal((await comeBack(on, 'auto')).step, 20);
  assert.ok(written >= 2 && written <= most, `${written} saves, and ${most.toFixed(1)} at most`);
});

test('nothing is saved before there is a game', async () => {
  const on = disk();
  await play(visit(on), 'auto', 1);
  const kept = new Map(on.database.texts);
  const here = visit(on);
  const { document, window, close } = page();
  here.game = null;
  here.saves.watch(document, window);
  here.saves.autosave();
  close.call({ hide: () => {} });
  await later(20);
  assert.deepEqual([...on.database.texts], [...kept]);
  assert.deepEqual(here.codes(), []);
});

test('closing the page saves at once, before anything has had time to answer', async () => {
  const on = disk();
  const here = visit(on);
  await play(here, 'auto', 1, 2);
  const tab = page();
  here.saves.watch(tab.document, tab.window);
  here.game!.step = 3;
  tab.close();
  // The tab is gone in this very moment: only what is on the disk now counts.
  const left = disk();
  for (const [key, text] of on.database.texts) left.database.texts.set(key, text);
  for (const [key, text] of on.small.texts) left.small.texts.set(key, text);
  assert.equal(left.small.texts.size, 1, 'hidden and closed are one save, not two');
  assert.deepEqual([(await comeBack(left, 'auto')).step, (await comeBack(left, 'auto', { spare: true })).step], [3, 2]);

  // If the tab lives on, the same save lies in both places and counts once.
  await later(30);
  assert.deepEqual([(await comeBack(on, 'auto')).step, (await comeBack(on, 'auto', { spare: true })).step], [3, 2]);
  await play(here, 'auto', 4, 5);
  assert.equal(on.small.texts.size, 0);
});

test('closing while an earlier save still waits for a dead storage keeps the later one', async () => {
  const on = disk();
  const here = visit(on);
  const tab = page();
  here.saves.watch(tab.document, tab.window);
  on.database.trouble = 'silent';
  here.game!.step = 1;
  const slow = here.saves.save('auto');
  await later(5);
  here.game!.step = 2;
  tab.close();
  assert.ok((await slow).ok);
  await later(100);
  on.database.trouble = null;
  assert.equal((await comeBack(on, 'auto')).step, 2);
});

// ---------------------------------------------------------------------------------------------
// As text
// ---------------------------------------------------------------------------------------------

test('a save goes from one browser to another as text, however it was mangled on the way', async () => {
  const [here, there] = [disk(), disk()];
  const first = visit(here);
  first.game!.name = 'Gülizar’ın “Keklik” ı İ ş';
  await play(first, '1', 4);
  const written = await first.saves.export('1');
  assert.ok(written.ok);
  assert.doesNotMatch(written.text, /\s/);
  const wrapped = `Here is my game:\r\n“${written.text.replace(/(.{76})/g, '$1\r\n  ')}”\nHave fun!`;

  const second = visit(there);
  await play(second, '2', 1);
  assert.ok((await second.saves.import(wrapped, '2')).ok);
  assert.equal(second.game!.step, 1, 'importing loads nothing');
  assert.ok((await second.saves.load('2')).ok);
  assert.deepEqual(second.game, first.game);
  assert.equal((await comeBack(there, '2', { spare: true })).step, 1, 'what was there is the spare');
});

test('the running game can be copied out when nothing else works', async () => {
  const on = disk();
  on.database.trouble = 'blocked';
  on.small.trouble = 'blocked';
  const here = visit(on);
  here.game!.step = 8;
  const written = await here.saves.export('now');
  const elsewhere = disk();
  assert.ok(written.ok && (await visit(elsewhere).saves.import(written.text, '3')).ok);
  assert.equal((await comeBack(elsewhere, '3')).step, 8);
});

test('text that is no save changes nothing', async () => {
  const on = disk();
  const here = visit(on);
  await play(here, '1', 1);
  const written = await here.saves.export('now');
  assert.ok(written.ok);
  const newer = await visit(disk(), { version: 9 }).saves.export('now');
  assert.ok(newer.ok);
  const kept = new Map(on.database.texts);
  for (const [text, code] of [
    ['', 'nosave'], ['hello', 'nosave'], [written.text.slice(0, -5), 'nosave'], [written.text.slice(9), 'nosave'],
    [written.text.replace('gan1', 'gan7'), 'newer'], [newer.text, 'newer'],
  ] as const) {
    const saved = await here.saves.import(text, '1');
    assert.equal(!saved.ok && saved.notice.code, code, text.slice(0, 20));
  }
  assert.deepEqual([...on.database.texts], [...kept]);
});
