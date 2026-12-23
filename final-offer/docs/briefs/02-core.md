# Tasks 02 and 02b: the core of a haggle (level 5, then 4)

**02 builds** items 1 to 4 and 6 to 8 below, with tests for every section of `rules.md` and the everyday fixtures: tricks Special, Silly, Tea, Sit, Loss, Come Back, Stitching, For You My Friend, Walk With Me, Say It Again, Fine. Go.; customers Looker, Phone, Half-Price, Contrarian, Napper, Critic, Gambler, Auntie, Kid, Shy One; goods Backgammon Set, Clock; three ribbons.
**02b builds** items 5 and 9, the property tests, the speed, and finishes `docs/content-howto.md`, starting from the merged result of 02.

## How to work (read this twice)

Two earlier builders planned the whole engine in their heads, were cut off after an hour, and nothing was left. So: **write early, in small steps.** Think about the next file only. Have the first file on disk within your first few minutes. No single answer longer than about 20,000 tokens, thinking included; when you catch yourself planning further ahead, put the thought into the code or a note in your scratch folder and go on. Commit after every step:

1. `tune.ts`, `types.ts` (state, actions, events, definitions, hooks). Run `tsc`. Commit: others start from it.
2. `rng.ts`, `state.ts` (`newRun`, `startHaggle`, `clone`), the operations a trick may use, playing, coins, walking, beads, moves, swallowing; `tests/kit.ts` and the tests for sections 1 to 6. Commit.
3. Handshake, last call, sale, landlord; sections 7, 8, 11. Commit.
4. Hooks and order (section 9), glasses, onlookers, Doubts, extras, marks, lasting tricks, copies, growth, with the everyday fixtures. Commit.
5. `preview`, `odds`, `moveInfo`, complete events. Commit.
6. Read `rules.md` once more from the top with your tests beside it; fill the gaps; bring `architecture.md` 3 in line. Commit.

If you have to choose between two good designs, take the simpler one and write one line about why.

Read all of `docs/rules.md` (normative), `docs/content.md` (every line of it must be expressible), `docs/design.md` sections 1 to 9, `docs/architecture.md` sections 2, 3, 9, 10.

You own `src/core/**` and `tests/core/**`, `tests/kit.ts`, and you write `docs/content-howto.md`.

## Goal

A small, exact, fast engine that the whole game stands on. Forty customers, 116 tricks, 28 goods, 12 ribbons, 5 shopkeepers, 8 seasons will be written against it by other people who should never need to change it. Balance bots will call it millions of times. The stage will be animated from nothing but its events.

## What to build

1. **Contract** (`types.ts`, `index.ts`): state, actions, events, definitions, rule hooks, as sketched in `architecture.md` 3. Improve the sketch where you find something better, then bring that document in line. State is plain JSON. Everything the haggle reads from the run (day, inflation, rent, biscuits, favours, deck, stools, shopkeeper, season, memory) is part of `RunState` from the start, even though the phases of the week are built later by task 11 (`src/core/run.ts` and `week.ts` will be theirs; you provide `newRun`, `startHaggle(run, cust, goods)` and the routing in `act` and `legal` so that a run can consist of a list of haggles for now).
2. **The haggle**, exactly as `rules.md` says: tricks and repeats, coins and multipliers, walking with glasses and everybody who can stop a departure, homecomings, beads, moves, the doorstep, swallowing, handshake with its odds by trial, last call, favours that deal again, sale, rent, biscuits and favours, soft spots, dizzy.
3. **Everything that piles up:** glasses and empties, onlookers, Doubts and other junk, extras, copies, growth, marks, lasting tricks.
4. **Rules with hooks.** One `Rule` type for customers' habits, goods, gifts, shopkeepers, seasons, ribbons and lasting tricks. Decide the hook list by going through `content.md` line by line; write down in `docs/content-howto.md` which hook serves which kind of line. Rules keep their memory in the state (`mem`), never in closures. A rule that acts announces itself (`acts`), so that the stage can make its owner hop and the receipt can name it.
5. **Words from numbers** (`src/core/describe.ts`, task 02b). Tricks carry two templates, `line` and `text`; `docs/content-howto.md` says how they are written (read it, it is the contract).

   ```ts
   interface Described { line: string; text: string; badges: string[] }
   describe(run, uid, money): Described                      // this trick at this table, now
   describeTrick(id, { ribbon?, day? }, money): Described    // shop, offer, album: no table to count on
   ```

   `money: (n: number) => string` writes coins and comes from the view. Everything that changes a number is in it: inflation, the multiplier so far, half price, onlookers, growth, ribbons (Loose Thread doubles every number; Red makes it Quick), half strength, counted numbers with their value now. The ribbon adds its own sentence at the end of `text`. Badges are cut signs for the corner: `[quick]` if it takes no bead now, `[once]`, `[copy]`, `[grows]` with the growth so far. The number on the card and the change of the price come from the same function, and a test proves it for every trick.
6. **Seeing ahead.** `preview(run, action)` (place, price, who stops them, leaves, comes home for ×n, and the price if they came home from there) without spending anything and without giving away hidden information; `odds(run)` for the handshake (count, names, reason per breaker, pay, resulting price) and the last call; `moveInfo(run)` for the bubble, including replaced moves (leaving from the doorstep, skipped) and customers who show more than one move.
7. **Events** complete and in order, with before and after values and a cause, so that a listener never needs the state. Think about what an animator wants: which card went where, which glass was emptied, which step was blocked by whom, how long the walk is, which repeat this is.
8. **`tests/kit.ts`**: a table for tests that makes content tests one-liners, for example

   ```ts
   const t = table({ cust: 'looker', hand: ['silly', 'tea'], tile: 2, day: 1 })
   t.play('silly'); expect(t.tile).toBe(4); expect(t.gain).toBe(t.printed('silly'))
   ```

   It can set hand, pile order, tile, carried number, beads, mult, piles, marks, stools, goods, ribbons, season, and expects events by pattern.
9. **Proof that the hooks are enough.** As fixtures in `tests/core/`, implement at least these lines of `content.md` and test them: customers Contrarian, Critic, Gambler, Auntie, Kid, Shy One, Parrot, Strong Man, White Gloves, Fortune Teller, Tour Guide (gift with a button), Judge, Hiccupper, Couple, Parents, Waiting Man, Twins, Magician, Ghost, Rival, Madam Carat, Ambassador, Matriarch, Duchess, Admiral, Philosopher; tricks Walk With Me, Say It Again, Read the Coffee Grounds, The Whole Street Heard, And Don't Come Back!, The Samovar, Too Hot to Drink, There Is Another Buyer, The Truth, Auction!, Fast Talk, Where Was I?, The Speech, Take It It's Free!, A Broken Man, Polish Something, A Silence Between Friends, Everything Must Go, Shake on It!, Never Let Go, I Have Eleven Cousins, The Twin Brother; goods Backgammon Set, Clock, Reading Glasses, Chess Set, Rolled-Up Carpet, Map, Half a Chandelier, Suitcase; all twelve ribbons. Write them the way content files will look; other tasks will move them there.

## Tests

One test at least for every sentence of `rules.md` (group them under its section numbers). Property tests with random legal play over all fixtures and random combinations of rules: price at least 1 and finite, tiles in range, every card in exactly one place, printed coin number equals real change within rounding, `legal` never empty before the end and every legal action works, `odds` equal what really happens when every possible top card is tried, `clone` and JSON round trip give identical futures, same seed and actions give identical runs, no action above 99 executions. Keep the whole suite under 20 seconds.

## Speed

At least 1,000 careless haggles a second on one core with `emit` off; `clone` of a haggle under 5 µs is a good sign. Bots will search with it.

## Watch out

- No classes with hidden state, no closures in the state, no `Math.random`, no `Date`.
- Do not special-case ids in the core. If a line of content needs something, it gets a hook or an operation that others can use as well.
- Relative imports end in `.ts` and only erasable TypeScript is used, so `node file.ts` runs it.
- `tune.ts` holds every number of `rules.md` that is written in CAPS and the thresholds of section 7 and 8.
