/** Nothing that was saved goes away without a question, whatever the browser's storage does. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from '../../src/app/save.ts';
import { copyInto, keepIn, mayBegin, mayLeave, openFolder, pasteInto, roomFor, throwAway, Twice } from '../../src/ui/saving.ts';
import type { Asks, Channel } from '../../src/ui/saving.ts';
import { disk, visit } from '../save/host.ts';
import type { Disk, Visit } from '../save/host.ts';

/** Somebody who has decided beforehand. Also checks that every question can be left without harm. */
function person(...will: string[]): { asks: Asks; asked: string[][] } {
  const asked: string[][] = [];
  return {
    asked,
    asks: async ({ text, answers }) => {
      assert.ok(text.length > 20);
      assert.equal(answers.at(-1)!.id, 'cancel');
      asked.push(answers.map(({ id }) => id));
      const answer = will.shift();
      assert.ok(answer !== undefined && answers.some(({ id }) => id === answer), `nobody expected ${text}`);
      return answer;
    },
  };
}

/** A tab with saves of these days in these slots. */
async function shop(on: Disk, held: Partial<Record<Slot, number>>): Promise<Visit> {
  const here = visit(on);
  for (const [slot, step] of Object.entries(held)) {
    here.game = { v: 1, step };
    assert.ok((await here.saves.save(slot as Slot)).ok);
  }
  here.codes();
  return here;
}
const days = async ({ saves }: Visit) => Object.fromEntries((await saves.list()).map(({ slot, is, save }) => [slot, save?.day ?? is]));

test('an empty drawer asks nothing', async () => {
  const { asks, asked } = person();
  assert.equal(await mayBegin(visit(disk()).saves, asks), true);
  assert.deepEqual(asked, []);
});

test('a new shop offers to put the old one away, into a free folder first', async () => {
  const here = await shop(disk(), { auto: 5, 1: 2, 3: 3 });
  const { asks, asked } = person('cancel', 'keep');
  assert.equal(await mayBegin(here.saves, asks), false);
  assert.deepEqual(await days(here), { auto: 5, 1: 2, 2: 'empty', 3: 3 });
  assert.equal(await mayBegin(here.saves, asks), true);
  assert.deepEqual(await days(here), { auto: 5, 1: 2, 2: 5, 3: 3 });
  assert.deepEqual(asked, [['keep', 'lose', 'cancel'], ['keep', 'lose', 'cancel']]);
});

test('when all folders are full, the one filled longest ago is offered', async () => {
  const here = await shop(disk(), { 2: 1 });
  await new Promise((done) => setTimeout(done, 5));
  for (const slot of ['1', '3', 'auto'] as const) await here.saves.save(slot);
  assert.equal(roomFor(await here.saves.list())?.slot, '2');
});

test('nothing begins when the old shop could not be put away', async () => {
  const on = disk();
  const here = await shop(on, { auto: 5 });
  // Tea on both copies of the game's own folder, after the list was read.
  const { asks } = person('keep');
  const spilling: Asks = async (question) => {
    for (const texts of [on.database.texts, on.small.texts] as Map<string, unknown>[]) for (const key of texts.keys()) texts.set(key, 'tea');
    return asks(question);
  };
  assert.equal(await mayBegin(here.saves, spilling), false);
  assert.ok(here.told.some(({ level }) => level === 'warn'));
});

test('a drawer that sticks is asked about, can be pulled again, and is not taken for empty', async () => {
  const on = disk();
  await shop(on, { auto: 5 });
  on.small.texts.clear();
  on.database.trouble = 'silent';
  const here = visit(on);
  const first = person('cancel');
  assert.equal(await mayBegin(here.saves, first.asks), false);
  assert.deepEqual(first.asked, [['again', 'lose', 'cancel']]);
  const { asks } = person('again', 'lose');
  const repaired: Asks = async (question) => {
    const answer = await asks(question);
    on.database.trouble = null;
    await new Promise((done) => setTimeout(done, 200));
    return answer;
  };
  assert.equal(await mayBegin(here.saves, repaired), true);
});

test('what can’t be opened is still worth a question', async () => {
  const on = disk();
  const here = await shop(on, { auto: 5 });
  for (const texts of [on.database.texts, on.small.texts] as Map<string, unknown>[]) for (const key of texts.keys()) texts.set(key, 'tea');
  const { asks, asked } = person('cancel');
  assert.equal(await mayBegin(here.saves, asks), false);
  assert.deepEqual(asked, [['lose', 'cancel']]);
});

test('opening a folder in the middle of a game offers to keep that game', async () => {
  const here = await shop(disk(), { 1: 2 });
  here.game = { v: 1, step: 9 };
  const { asks } = person('cancel', 'keep');
  assert.equal(await openFolder(here.saves, asks, '1', { playing: true }), false);
  assert.equal(here.game!['step'], 9);
  assert.equal(await openFolder(here.saves, asks, '1', { playing: true }), true);
  assert.equal(here.game!['step'], 2);
  assert.equal((await days(here))['2'], 9);
  // From the title there is no game to lose.
  assert.equal(await openFolder(here.saves, person().asks, '2'), true);
});

test('a folder with something in it is never covered or emptied without a yes', async () => {
  const here = await shop(disk(), { auto: 7, 1: 2 });
  const entry = async (slot: Slot) => (await here.saves.list()).find((one) => one.slot === slot)!;
  here.game = { v: 1, step: 8 };
  const { asks, asked } = person('cancel', 'cancel', 'cancel', 'yes', 'yes');
  const text = await here.saves.export('auto');
  assert.ok(text.ok);
  assert.equal(await keepIn(here.saves, asks, await entry('1')), null);
  assert.equal(await pasteInto(here.saves, asks, await entry('1'), text.text), null);
  assert.equal(await throwAway(here.saves, asks, await entry('1')), false);
  assert.equal((await days(here))['1'], 2);
  assert.ok((await pasteInto(here.saves, asks, await entry('1'), text.text))?.ok);
  assert.equal((await days(here))['1'], 7);
  assert.equal(await throwAway(here.saves, asks, await entry('1')), true);
  assert.equal((await days(here))['1'], 'empty');
  assert.equal(asked.length, 5);
  assert.ok((await keepIn(here.saves, person().asks, await entry('2')))?.ok, 'an empty folder needs no question');
});

test('half a text is refused and changes nothing', async () => {
  const here = await shop(disk(), { auto: 7 });
  const text = await here.saves.export('auto');
  assert.ok(text.ok);
  const empty = (await here.saves.list()).find(({ slot }) => slot === '3')!;
  assert.equal((await pasteInto(here.saves, person().asks, empty, text.text.slice(0, -9)))?.ok, false);
  assert.deepEqual(here.codes(), ['nosave']);
  assert.equal((await days(here))['3'], 'empty');
  assert.ok(await copyInto(here.saves, 'auto', '3'));
});

test('closing the shop asks only when the game is nowhere but in this tab', async () => {
  const here = await shop(disk(), {});
  assert.equal(await mayLeave(here.saves, person().asks, async () => {}), true);
  for (const wrong of ['full', 'aborts', 'blocked'] as const) {
    const on = disk();
    on.database.trouble = wrong;
    on.small.trouble = wrong === 'full' ? 'full' : 'blocked';
    const broken = visit(on);
    let copies = 0;
    const { asks } = person('copy', 'cancel');
    assert.equal(await mayLeave(broken.saves, asks, async () => { copies++; }), false, wrong);
    assert.equal(copies, 1);
    assert.ok(broken.codes().includes(wrong === 'full' ? 'full' : 'blocked'));
  }
});

test('two tabs find each other, and the second one closing is good news', () => {
  const open = new Set<Channel>();
  const make = (): Channel => {
    const mine: Channel = {
      onmessage: null,
      postMessage(message) { for (const other of [...open]) if (other !== mine) other.onmessage?.({ data: message }); },
      close: () => void open.delete(mine),
    };
    open.add(mine);
    return mine;
  };
  const told: [string, number][] = [];
  const tab = (name: string) => new Twice((others) => told.push([name, others]), make, name);
  const a = tab('a');
  assert.deepEqual(told, []);
  tab('b').leave();
  assert.deepEqual(told, [['b', 1], ['a', 1], ['a', 0]]);
  // One that crashes says no goodbye. As long as it answers it is there, and after three hellos into nothing it isn't.
  told.length = 0;
  const [c, d] = [tab('c'), tab('d')];
  a.leave();
  told.length = 0;
  for (let i = 0; i < 9; i++) c.ask();
  assert.deepEqual(told, []);
  for (const one of [...open].slice(-1)) open.delete(one);
  for (let i = 0; i < 3; i++) c.ask();
  assert.deepEqual(told, []);
  c.ask();
  assert.deepEqual(told, [['c', 0]]);
  c.leave();
  d.leave();
  // A browser without channels, or one that forbids them.
  new Twice(() => assert.fail(), () => { throw new Error('no'); }).leave();
});
