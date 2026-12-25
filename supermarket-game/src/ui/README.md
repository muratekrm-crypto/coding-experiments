# The interface kit

Everything one reads in *Small Change* is printed: on slips, tags, tickets, receipts, enamel. This folder holds the paper, the ink, the type and the parts. See all of it with

```
node tools/shot.mjs --stage interface --size 1280x720 --run "__sc.page('order'); await __sc.advance(0.5)"
```

Pages: `order order_short order_long order_all settings daysheet parts papers signs hud hud_night`; in the browser `?stage=interface&page=parts`. Their code in `samples/` is meant to be copied.

## Before you start

- `ctx.ui` (type `Ui` in `ui.ts`) is all that the rest of the game touches. Modules that use it come after `createInterface()` in `src/modules.ts`, or first touch it in `frame` or in an event.
- One loud thing per screen: `t-loud` or `t-head`, usually one word or one sum. Everything else is `body`, `small` or `title`. To the left. Rules instead of boxes. Figures in columns, to the right (`t-numbers`).
- Sizes in rem, distances `var(--s1)` to `var(--s16)`, colours `var(--ink)` and so on from the palette. The colours of a section are `var(--flat)` (ground, takes ink) and `var(--deep)` (type and main buttons, takes milk). A colour written as a number fails a test.
- Only these inks are type on paper: `ink soot cocoa walnut bottle navy plum berry sea`. `tomato teal moss clay` are too pale for it.
- Text grows to 150 %. Pages lie in a container: ask it with `@container (width < 74rem)`, not the window. For the window itself ask `@container ui (width < 48rem)`: these rem grow with the type, so large type and a small window are one case. Not `@media`, whose rem do not.
- The root size goes from 11 px on a postcard to 27 px on the largest screen; no type is smaller than 11 px (`--size-small`). Small windows: under 48rem across things stand below each other, under 34rem of height a page scrolls as a whole. The day sheet has no room for a column beside it under 51rem: there the till has a front, on which the note and the buttons lie.
- The badge of the Enter key stands on whatever that key would press: `controls.css` moves it to the button that has the focus.
- Buttons say what happens, never "OK". What is not possible says why (`unless`); it is never just grey, and never missing.
- `alert`, `confirm`, `prompt`, `window.open` and downloads by link do nothing on the host page. Use `ui.ask()`.
- Time in pages: `after(seconds, …)` from `timers.ts`, not `setTimeout`. It runs while the game is paused, and scripts can step it.
- Sounds: the parts tell `ui.onCue()` what they do (`cues.ts` has the list). For your own movements call `ui.cue('stamp')`.

| Part | File | For |
|---|---|---|
| `Paper`, `Receipt`, `Rule` | `paper/paper.tsx` | sheet, slip, tag, ticket, receipt, card, ledger, notice, plate |
| `Page`, `Setting` | `paper/page.tsx` | a page of its own; a line of a form |
| `Curlew` | `paper/curlew.tsx` | the store computer with its dividers |
| `usePrinter` | `paper/printer.ts` | lines that come one by one |
| `Button`, `IconButton` | `parts/button.tsx` | `look` main, plain, quiet; `cost`, `hotkey`, `unless`, `busy`, `first` |
| `Tabs`, `Choice`, `Toggle` | `parts/tabs.tsx`, `parts/choice.tsx` | one of a few; yes or no |
| `Stepper`, `Slider`, `Meter`, `Progress` | `parts/…` | numbers to set and to see |
| `Table`, `List`, `ScrollArea` | `parts/…` | rows and columns; things to choose from |
| `TextField`, `SearchField`, `KeyField`, `Key` | `parts/field.tsx`, `keyfield.tsx`, `key.tsx` | letters and keys |
| `Stamp`, `Dialog`, `Icon` | `parts/stamp.tsx`, `dialog.tsx`, `icons/icon.tsx` | |
| `florins`, `Sum` | `money.tsx` | `ƒ1.20`; a sum as large as its room allows |

`data-hint="…"` on any element shows a slip with that text, 70 characters at most, for pointer and keyboard.

## First person: aim, prompt, pointer

Who has the pointer is settled in `docs/architecture.md`, 9.1. The prompt may be set every frame; the same words again cost nothing. If all offers share one `unless`, it is said once, below them. What one points at in the world is registered in `src/game` (7.12 there), not here.

```tsx
import type { Module } from '../app';

export const hands: Module = {
  id: 'hands',
  init({ ui }) {
    ui.pointer.taken.subscribe((taken) => {
      if (taken) document.exitPointerLock();
    });
  },
  frame({ ui }) {
    if (ui.pointer.taken.value) return ui.prompt(null);
    ui.pointer.aim(document.pointerLockElement ? 'locked' : 'free', 640, 360);
    ui.prompt({
      title: 'Garden Peas',
      detail: '18 of 40 · ƒ0.80',
      offers: [
        { key: 'MouseLeft', verb: 'Pour', hold: true },
        { key: 'KeyQ', verb: 'Put it here', unless: 'Needs a cold shelf' },
      ],
    });
    ui.held(0.4);
    ui.hud.money.value = 12_860;
    ui.hud.carried.value = { name: 'Garden Peas', detail: '7 of 12', icon: 'carton' };
    ui.hud.counted.value = null;             // a number here is shown in place of the money, and keeps it in sight: the day sheet counts
    ui.hud.note.value = { by: 'goal', text: 'Serve five people', done: 3, of: 5 };
  },
};
```

## A page of the store computer, with a long list

Rows are drawn again only when their object changes, so change one row and keep the others. `columns` belongs outside the component or in `useMemo`. A `Stepper inTable` owns the whole cell, for clicks and for the wheel. `samples/order.tsx` is the complete page.

```tsx
import { useMemo, useState } from 'preact/hooks';
import { florins } from './money';
import { Curlew } from './paper/curlew';
import { Stepper } from './parts/stepper';
import { Table, type Column } from './parts/table';
import type { ScreenView } from './screens/stack';
import type { Ui } from './ui';

interface Price { id: string; name: string; group: string; cents: number }

function PricesPage({ close, goods }: ScreenView & { goods: Price[] }) {
  const [rows, setRows] = useState(goods);
  const columns = useMemo<Column<Price>[]>(() => {
    const set = (id: string, cents: number) => setRows((all) => all.map((row) => (row.id === id ? { ...row, cents } : row)));
    return [
      { id: 'goods', head: 'Goods', value: ({ name }) => name, cell: ({ name }) => <span class="t-strong">{name}</span> },
      {
        id: 'price', head: 'Price', align: 'right', width: '9rem', value: ({ cents }) => cents,
        cell: ({ id, name, cents }) => <Stepper inTable label={`Price of ${name}`} value={cents} min={5} max={9_995} step={5} format={(sum) => florins(sum)} onChange={(next) => set(id, next)} />,
      },
    ];
  }, []);
  return (
    <Curlew tabs={[{ id: 'prices', name: 'Prices', section: 'prices' }]} now="prices" onChoose={() => {}} onLeave={close} imprint="Price list. One copy stays in the shop">
      <h1 class="t-head">Prices</h1>
      <Table first label="Prices" rows={rows} columns={columns} keyOf={({ id }) => id} groupOf={({ group }) => group} empty="Nothing is for sale yet." />
    </Curlew>
  );
}

export const openPrices = (ui: Ui, goods: Price[]) =>
  ui.show({ id: 'prices', title: 'Prices', section: 'prices', view: (props) => <PricesPage goods={goods} {...props} /> });
```

## At the till: display, receipt, change

The game goes on behind it (`pauses: false`), the cursor is free. A press on a coin is a button like any other.

```tsx
import { useState } from 'preact/hooks';
import { florins, Sum } from './money';
import { Paper, Receipt, Rule } from './paper/paper';
import { Button } from './parts/button';
import type { Ui } from './ui';

const COINS = [200, 100, 50, 20, 10, 5];

function Till({ due, done }: { due: number; done(): void }) {
  const [given, setGiven] = useState(0);
  return (
    <div class="till">
      <Paper shape="plate" stock="soot">
        <Sum cents={due - given} room={12} />
      </Paper>
      <Receipt class="t-machine" tear="till">
        <p>Breakfast Tea 1.60</p>
        <Rule weight="double" />
        <p class="t-strong">Change {florins(due)}</p>
      </Receipt>
      {COINS.map((coin) => (
        <Button key={coin} unless={given + coin > due && 'Too much'} onPress={() => setGiven(given + coin)}>
          {florins(coin)}
        </Button>
      ))}
      <Button look="main" hotkey="Enter" first unless={given < due && `${florins(due - given)} missing`} onPress={done}>
        Hand it over
      </Button>
    </div>
  );
}

export const openTill = (ui: Ui, due: number) =>
  ui.show({ id: 'till', title: 'Till', section: 'money', kind: 'hand', walks: false, pauses: false, view: ({ close }) => <Till due={due} done={close} /> });
```

## Things pinned to the world: remarks, looks through the glasses

A pin costs one projection and one transform per picture. The camera sets `ui.pins.project` once. `pin.shift` moves one aside when two would cover each other, `pin.box` says where it is.

```tsx
import { render } from 'preact';
import { Paper } from './paper/paper';
import { after } from './timers';
import type { Ui } from './ui';

export function say(ui: Ui, words: string, head: { x: number; y: number; z: number }): void {
  const element = document.createElement('div');
  render(<Paper shape="slip" class="remark">{words}</Paper>, element);
  const pin = ui.pins.add(element, head, { sizeAt: 3, far: 9, inside: 12 });
  after(2.5, () => {
    pin.remove();
    render(null, element);
  });
}
```

`pin.at` may be written every tick for somebody who walks.

## In the hand: clipboard, notebook

```tsx
import { Paper } from './paper/paper';
import type { Ui } from './ui';

export const openNotebook = (ui: Ui) =>
  ui.show({
    id: 'notebook', title: 'Notebook', section: 'notebook', kind: 'hand',
    view: () => (
      <Paper shape="ledger">
        <h2 class="t-title">Pairs</h2>
        <p>Tea and biscuits</p>
        <p class="t-dot">Told you.</p>
      </Paper>
    ),
  });
```

## Start, settings, day sheet

`screens/settings.tsx` is the page with the settings, with every kind of control, `samples/daysheet.tsx` prints line by line, stamps and tears off. The menu puts itself behind Escape with `ui.pointer.menu = () => ui.show({ … })`. To ask before something is lost:

```tsx
import type { Ui } from './ui';

export async function leaveShop(ui: Ui, leave: () => void): Promise<void> {
  const sure = await ui.ask({ title: 'Leave the shop?', text: 'The day so far is kept.', yes: 'Leave', no: 'Stay' });
  if (sure) leave();
  else ui.slip({ text: 'Good. The kettle is on.', icon: 'heart' });
}
```

## In tests

`__sc.advance()` moves slips, stamps and sliding pages exactly as far as it says, `__sc.setting('textSize', 1.5)` changes a setting, `__sc.cues()` lists what the sounds were told. `tests/ui/browser.test.mjs` shows how to walk a page by keyboard; add your page to its list. Add it to `SCENES` in `tools/lib/windows.mjs` as well: `tests/ui/windows.test.mjs` then looks at it in every window, and `node tools/windows.mjs --only name` draws it. `__sc.ui` is `ctx.ui`.
