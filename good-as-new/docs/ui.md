# The paper interface

Code: `src/ui/`, words: `src/content/ui.ts`, letters: `public/assets/fonts/`. Try it: `npm run dev`, then `/bench/ui.html` (`?texts=long`, `?size=3`, `?saves=real&wrong=full`; `?still=1` for pictures of several scenes at once; the scenes are the keys of `SCENES` in `src/bench/ui.ts`).

Everything the player reads was made by somebody on this street with what lay there. Before you add a paper, answer two questions: **who made it, and what for?** If the answer is "the game, to tell the player", put it on a paper that exists.

| Paper | Who made it | What for |
|---|---|---|
| Strip from the till, embossed label with a name | the till; Zeyno has the label maker | subtitles |
| Tag on a wire | the parts shop | what a part is called |
| Back of a filing card, pencil | you | what you can ask |
| Job card with carbon copy, stamp, price on cardboard | Mürekkep Balığı Printing House; Sabri's stamp | what's wrong, what you'll do, what it costs |
| The same card, with the lower half gone | you, and Nurten or Rıza in pencil | what everything on it costs you and leaves you; what you have owned up to is crossed out |
| Side of a grease box, felt pen | you | the four sentences at the end; below the fold the two one can always say |
| Tag on a wire, flap of a box, corner of a filing card | the parts shop; you | what you can put into an open hand |
| Small notebook, squared paper, rubber band | Hayri Bey, who has corrected exercise books for forty years | his week. You hold it, turn it to the light, give it back |
| Corner of a filing card, pencil | you | a nod, or what you'd rather say, once somebody has told you something |
| Wall calendar | Topaç Tyres, for good customers | the day, with a saying and a dish of its own for each of the 97 (`src/content/leaves.ts`) |
| Cash tin with slips | everybody who owes something | money |
| Exercise book | you | notes; others fill its pages |
| Slate | Sabri | a key, the first time somebody hesitates |
| Slip with teeth, pinned with tape | the typewriter in the office | saving |
| Shutter with paint and chalk; "Gone for tea" | Kemal the sign painter; the shop; whoever has pulled it down | title, pause, loading, a car that goes home |
| Drawer with folders and photos | you | saved games; what can be done with one is written on its folder |
| Chart from a crate of grease | Kirpi Grease | settings |
| Form No. 000001, yellow, two sides | Mürekkep Balığı, by mistake; the back is typed by the shop | wishes and complaints |

The three brands are invented. A search on the web (23 Dec 2026) found no company of the trade with these names.

## Putting it together

```ts
const ui = new Ui({ root, saves, settings, controls, input,      // root: an empty element over the canvas, not inside it
  cursor: () => player.pointer,
  sound: ({ name, pan, weight }) => …,                           // names: SOUNDS in src/ui/desk.ts
  changed: (game, controls) => …,                                // once at the start, then after every change
  game: { begin, opened, resumed, left } });                     // begin: make a new game. opened: the state is already the loaded one
await ui.ready;                                                  // letters; papers drawn before are drawn again
loop.on('view', (dt) => ui.frame(dt));
if (ui.covered) …                                                // a screen is up: the clock stands, input is suspended by itself
if (input.pressed('pause')) ui.pause();
```

- **The cursor:** while the mouse is locked, `ui.desk.finger.own` says where the interface draws a pencil. Hide the hand of the game while it isn't null.
- **Clicks:** the interface listens before everybody else and keeps what was meant for paper. The world never sees a click on a question.
- **Cash tin:** the player shuts it (strip of tape, or the key that puts things down) or the game does (`close()`); `await ui.tin(…).shut` says when. While it is open the keys belong to it.
- `const { answer, close } = ui.ask({ questions, enough })`, `ui.say({ sentences })`, `ui.tin({ money, before, owed })`, `ui.calendar.show(today, tomorrow)`, `ui.notebook.show({ sections })`. Promises give an id, or null when the paper was put away.
- **What a part costs:** `card.part(name, cost)` with Nurten's price for new and copied and Rıza's for used, or null if nobody has told you. It stands on the card at once, before any price. `actions` say with `buys` whether they need a part and with `short` what is written on the bill; `lines` are what is on it already; the answer has `grade` if a part is needed. Without a part to buy the card says "nothing to buy", which isn't the same as not knowing.
- `ui.bill({ job, lines })` hangs the card up. `own(nth, now, cost?)` crosses a line out by hand; `now` is what they still pay for it.
- **Sentences** are data in `src/ui/papers/door.ts`: `goodbyes(claim)`, `amends()`, and `ALWAYS`, which `ui.say` adds by itself, so nobody can leave them out where there is nothing to own up to. One more is one more line there. A sentence with `points` waits for a part: call `board.part(name)` as with the job card, and take the part you named last when `said` gives its id.
- `ui.old({ part, cloth })` gives `'cloth'`, `'box'`, `'gone'` or null, as `job.old_part` wants it. The hand itself belongs to the world.
- `ui.theirs({ lines: page(notes(state, job), 'hayri') })`. **Nothing on that page or beside it may say that it matters**: no mark, no colour, no remark, and the rows that mean nothing are written like all others.
- `ui.hear({ spoken, answers })` puts the words up as `ui.subtitles` does, leaves the last strip there for a second of quiet (`QUIET`) and lays the answers beside it as that second begins; they stay a while longer (`stays`). It never stops the game; null means that nobody answered.
- **Job card:** `const card = ui.verdict({ job, actions, usual })`. Call `card.part(name)` whenever the player points at something, and `card.hold(true)` after that if they walk with a locked mouse.
- **Subtitles:** `ui.subtitles.say({ who, name, text, seconds })`; ` | ` starts a second strip. `avoid(boxes)` moves them away from faces. `mark('a rap on metal')` writes down a sound.
- **Hints:** `ui.hints.wait({ name, keys, gesture })` when something could be done, `did(name)` when it has been, `never(name)` when the chance is gone. Each is shown once in a lifetime.
- **A car goes home:** `const farewell = ui.farewell({ plate, out, paint, seed, hurry, next, enough })` lets the shutter down, writes plate and hour on it and draws the street behind it, with a car in the colour `paint`. `farewell.moves(going)` is called with every step of its way (`Going` in `street.ts`: how far it is, how loud the belt screams, whether it has stopped), so that whoever hears nothing sees all of it. `farewell.ends({ line, thanks, back })` once it is clear how it goes: `line` says what it *sounds* like, never what the matter is; `thanks` pushes a scrap of paper and banknotes under the shutter; `back` is the hour at which the same car stands at the door again. There are no answers before that. Whoever clicks while they wait calls `hurry`: drive faster then, but let it end. Then `ui.parted('goes on')` and the shutter goes up again, or `ui.parted('ends')` and the title is there.
- **A slip with two answers:** `ui.notices.tell(said, actions, last)`; `last` is what the answer says that changes nothing. It covers nothing of the world. While the mouse is locked for walking there is no cursor to click it with, so it says which keys answer it: Enter the first, Backspace the last. With a cursor to be seen Enter only goes to the first answer, left and right to the others, and Enter again takes the one that is underlined.
- **Loading:** `const strip = ui.loading()`, `strip.progress(0…1)`, `strip.failed(again)`, `ui.loaded()`.

## Words

- What can be chosen says plainly what it does: "Continue", "Saved games", "Delete". Somebody who has never seen the game has to understand it at once. The charm goes beside it: "up with the shutter" in small chalk, the small print of the printer, the thing itself.
- A tick means yes, everywhere. An empty box means no; nothing is ever crossed for "no".
- What somebody added by hand gets a box drawn by hand, or nobody knows that it can be chosen.

## Rules

- **Nothing takes longer than 200 ms**, and everything can be used from the first frame. Movement goes through `desk.motion` with the time of the loop, never through CSS. With "Still paper" (or the computer's own setting) things are simply there.
- Sizes are in `--u`: one pixel at 1280 × 720. Papers grow with their text and shrink when the window is too low for them.
- Whatever can be chosen goes through `choosable()`: then mouse, keyboard, locked mouse, mark and name for screen readers all work.
- **Marks of use are rare and never twice the same**: one thumb and one tea ring in the whole notebook, oil on the felt-pen cardboard, folds where a paper was folded. A stain that comes back gives the machine away.
- Colours come from `src/ui/look/colours.ts`; text needs a contrast of 4.5. Tests check that, and the times, the words and the weight.
- Paper is drawn once on a canvas when its size changes (`look/sheet.ts`), with a fixed seed: the same sheet has the same tear every time.

## Keyboard

Arrows go to the next thing in that direction, Tab through all, Enter or Space takes it, Escape goes back. On scales ← → change the value, a box is ticked with Enter. Page Up and Page Down turn pages and tabs. Numbers pick a question. In the world up and down belong to the open paper and everything else to the game.

## Saving

`src/ui/saving.ts` has every question and no paper in it. Nothing saved is ever covered, emptied or given up without a yes, and the last answer always changes nothing.

- `aside` notices go away by themselves, `warn` stays until it is read. While a game is only in the tab, a slip with "Copy as text" hangs on the pause screen too, and "Close the shop" no longer says that the game is saved.
- Empty, damaged, sealed by a newer version and stuck look different from across the room.
- A new shop asks when there is an old one, and offers a free folder or the oldest. If the drawer sticks, it says that nobody can see whether there is one.
- Copying goes to the clipboard after a click. If the browser refuses, the text lies there marked. Putting in is a field to paste into. No dialogs of the browser, no downloads.
- Two tabs find each other through a `BroadcastChannel`. Without one nobody is warned, and the last one to save wins.

## Wishes and complaints

Whoever plays writes what bothered them on the front; on the back stands what their computer did, and "Copy it" takes both. How to read what comes out: *What a player copies* in [`testing.md`](testing.md).

- `src/app/diary.ts` counts and has no words. `inWords(page)` in `src/ui/screens/complaints.ts` makes the back out of it, `asText()` what is copied; both run in Node. The paper shows the same lines that are copied, so nothing goes along that could not be read. A new number needs a place in `Page`, a line in `inWords` and words in `COMPLAINTS`; together at most `LINES`.
- `new ComplaintsScreen(desk, { page: diary.page(), written, closed })`. `written` is one object for as long as the page is open: what was typed is still there next time.
- Writing stands on printed lines, so both sides move by whole lines, with the wheel, Page Up and Page Down. An arrow in the margin says that it goes on.
- Scenes on the bench: `complaints`, `complaints-back`, with `?texts=long` the worst day anybody could have.

## Letters

Five open fonts, listed in `docs/credits.md`, cut down with `pyftsubset` (no hinting; features `kern,liga,lnum,tnum,mark,mkmk,locl,ccmp`) to `U+20-7E, A0-FF, 100-17F, 218-21B, 2013, 2014, 2018-201A, 201C-201E, 2026, 2039, 203A, 2212`. That covers Turkish and the languages of Western and Central Europe; Greek and Cyrillic need other fonts. Capitals of names go through `caps()`, because the Turkish i keeps its dot.

## Known weaknesses

- Nobody with a mouse alone can pause: something in the world, like the cord of the shutter, has to call `ui.pause()`.
- The notebook is a frame. Drawings and handwriting on its pages belong to whoever fills it.
- Tested in Chromium only.
