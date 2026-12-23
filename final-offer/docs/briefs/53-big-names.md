# Task 53: lines for the Big Names, the Cat, the Landlord and the Buyer (level 3)

Read first: `docs/writing.md` (all), the brief `16-voice.md` ("The lines"), `docs/cast.md` (Big Names, Off the list), `docs/content.md` 2.2 to 2.4, `docs/design.md` 9 (Friday, twice), `docs/rules.md` 5 to 11. Then read `node tools/lines.mjs mon tue wed` slowly: that is the level. You own `src/content/lines/{big,buyer}.ts` and `tests/content/lines-4.test.ts`; new occasions go into the table of `writing.md`.

## Big Names (`big.ts`): seven people and a cat

Madam Carat is written already (`mon.ts`). A Big Name is the last customer of a day: more of an event, longer on the stage, so each has everything in the table of `writing.md` and about half as many lines again for `back`, `home`, `high`, `absurd`, `shake`.

- **The Ambassador and the Interpreter** (`cust:envoy`). He says one endless word, she makes three short ones out of it, or the other way round. We never hear his word; we hear how long it took. She is quicker than both of you and has opinions. `habit`: what she makes of the trick you played before, now that it arrives.
- **The Matriarch** (`cust:matriarch`). You are too thin, everybody is. `habit`: you were charming, so there is another plate. `habit.back`: nobody has eaten. `habit.eat`: you ate; she watches the fork.
- **The Man of Round Numbers** (`cust:round`). Nothing may be left over: not in a price, not in a day, not in a sentence. `habit.up`, `habit.down`, `habit.same`.
- **The Duchess and the Small Dog** (`cust:duchess`). Officially she decides. `habit.back`, `habit.closer`: the dog has changed its mind. `habit.leash`: the leash is tight and she discovers that she wanted to go there anyway. The dog says one syllable at most.
- **The Retired Admiral** (`cust:admiral`). The shop is a ship, the rug is weather, and there is no sea for miles. `habit.back`, `habit.closer`: he staggers, with dignity.
- **The Philosopher** (`cust:philosopher`). Is it, though. `habit`: he has just thought about near and far, and the numbers on the carpet do not know any more where they belong.
- **The Landlord, Shopping** (`cust:landlord`). **He does not speak.** Everything about him is something he does, slowly, usually with a biscuit, or an "mm" (and which "mm" it was). His one sentence in the whole game comes on Friday.
- **The Cat** (`cust:cat`). No. It never answers anything you do; it does something else at the same moment. `habit`: it goes to a tile of its own choice. `habit.closer`: nobody said anything, so it comes. It pays with a mouse. It is never cute on purpose.

## Friday (`buyer.ts`)

This is the end of a comedy, and the one part of it that nobody laughs through. **The Buyer** (`cust:buyer`) is perfectly polite, uses few and plain words, never jokes and never threatens. They have paid the first price for everything all their life because nobody ever asked them to stay. If we read the lines a second time, knowing the end, every one of them must have been about that. Use "they". No line longer than eight words, most of them much shorter.

| Occasion | When | Lines |
|---|---|---|
| `enter` | the only customer of the day walks in | 3 |
| `act.1` `act.2` `act.3` | "How much for everything on the shelves?" "And for them?" "And the shop?" These three stay as they are; find what comes right before or after each | 1 + 1 each |
| `buys` | end of a string in act I: they buy the last trick you played | 6 |
| `chair` | end of a string in act II: one of your regulars is offered a better chair and leaves (one line for the Buyer, the regular's goodbye is not yours) | 4 |
| `stays` | the same, but the Buyer came home on that string, so nobody has to go | 3 |
| `final` | every move in act III: they double the price, hold out the hand and say it. Always with the words "Final offer", never twice the same around them | 6 |
| `back` `home` `door` `shake` | as with everybody else, but quieter each act | 5, 5, 3, 4 |
| `high` `absurd` | the price has passed the rent; the price is close to the purse | 3, 3 |
| `purse` | the price is higher than the purse: they open it, look, close it, and thank you | 3 |
| `walk` | tile by tile, on their own, to the door | 4 |
| `called` | nobody has ever called them back before. They stop. | 3 |
| `stay` | they sit down on the last stool with the glass in both hands | 3 |

**The landlord on Friday** (speaker `landlord`): he gets up for the first time in the week, holds out the plate and says: "Sit. Have a biscuit." That is `biscuit`, first line. For every further biscuit he has one more short line (5), and one for half a biscuit (2). He is gruff, embarrassed, and means it.

**The street** (speaker `street`): what one sees between the acts, without comment, one short sentence each: `empty` (5: Friday morning; all that is left of the music is Hikmet tapping on his tray), `quiet` (4: the ending in which you let them walk), `sold` (5: next Monday you stand outside your own window and ask what the lamp costs), `open` (6: shutters going up again, one shop after the other, in the third ending).

## Check

Counts and lengths as a test; `node tools/lines.mjs big buyer` prints all of them for the lead, who reads every one. Before you finish: read the Buyer's lines in the order of a whole Friday, aloud. If one of them explains what the player should feel, cut it.
