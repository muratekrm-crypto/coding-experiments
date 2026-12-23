# Final Offer: the exact rules

`design.md` says what the game is. This file says what happens, in which order, down to the corner cases. The core implements it, the tests quote it, the hover cards agree with it. If code and this file differ, one of them is a bug.

Numbers in `CAPS` live in one table, `src/core/tune.ts`.

---

## 1. Setting the table

1. **Worth** = goods' Monday worth × `INFLATION`^day (2.5), then the rules that change worth, rounded.
2. **Price** = `max(1, round(coins × mult))`; at the start `coins = worth`, `mult = 1`.
3. **Runner:** `TILES` = 1, 1.2, 1.4, 1.7, 2, 2.5. Tile 0 is the counter, the last tile is the doorstep. Every other tile has a **number**, and each number can be brought home once (4.5). Rules may lengthen the runner (next values 3, 4, 5 …), change, move or take away numbers (a number that moves and has been passed stays passed). When the last number is gone, **the good carpet** is rolled out: every number is back, and 1 higher than it was; this can happen any number of times. "One tile farther" takes the value of the next tile, whether its number is still there or not; past the doorstep ×3, then ×4, and so on. It is never less than the number they bring, wherever rules have put the others.
4. **Rent:** the number the landlord wants from this customer (section 11). It is known before you call them in and does not change during the haggle.
5. The customer stands on their first tile: `at` in their data, 0 for most, then the rules that change it. **They carry** the best number they have passed since they were last at the counter and that is still on the runner: the one they would bring home now. The number of their first tile counts as passed. (A number they carry still belongs to its tile: it is gone from the runner only when it has been brought home.)
6. **Beads:** the customer's strings (default 3, 3, 3, 3), then the rules that change them.
7. **Tricks:** the deck is shuffled into the pile, and the hand is filled to `HAND` (5). Then, if the deck has any, the hand is made to hold at least one PRICE and at least one CHARM trick (by swapping with the first of that type in the pile). Slip-Knot tricks come first.
8. `start` of every rule, in the order of section 9. Then `stringStart`.

## 2. Playing a trick

1. The trick leaves the hand. It counts as played (in this haggle, on this string), and its type joins the history. "For each trick played on this string" includes the trick itself; "already played" does not.
2. `beforeTrick`: a rule may cancel it (it still counts, and it takes its bead), hold it back for later, or have it happen more often.
3. **How often:** once, plus everything that says "one more time": all of these add up. Marks such as "your next PRICE trick" are used up by the first trick that fits, even if that trick is then cancelled.
4. Each time, the trick does what its text says, from left to right, then what its ribbon says. If the customer is out of the door, or the haggle is over, the rest does not happen.
5. `afterTrick`, once.
6. The trick goes to the discard; *Once* tricks and junk are gone until the next customer (junk for good).
7. The hand is filled up to `HAND`. The new trick takes the place of the old one. If the pile is empty, the discard is shuffled into a new pile first. A hand with more tricks than `HAND` is simply not filled. Whatever else takes tricks out of your hand (Auntie Pockets, the wind): it is full again before your next decision.
8. Unless the trick is Quick, beads fall: one, or as many as it says.

**"Your last trick happens again"** (and the parrot, the uncle, the silence): the trick before this one does what it says one time, with its ribbon, with no extra times of its own, no bead, and it does not count as played. Tricks that repeat are never the last trick themselves. A trick that has grown is back to its first value by then; one that was held back happens as strong as it was when it was played. Tricks you chose from your hand for it only count if they are in your hand at that moment.

**Choices** are made when the trick is played. When a trick with a choice happens again, it uses the same choice; if that is impossible, nothing. A trick that happens without being played (The Speech) takes the choice marked in its data.

**What a repeated trick asks of you** (a look at the pile, their hand) happens as soon as it is your turn again, without a bead, even if the string has ended in the meantime.

**Marks** wait until used: *skip the next move*, *your next PRICE trick*, *your next trick is Quick*, *the next homecoming …*. Playing the same mark twice before it is used: numbers add up; *skip* does not.

**On this string** ends after the customer's move at the end of that string. **With this customer** ends with the haggle.

## 3. Coins and multipliers

- "+40" adds `40 × INFLATION^day` to `coins`, after the rules that change coin numbers (`coin`): shares are added together first, then applied (`+50%` and `half` make 75%), then flat bonuses such as onlookers. Onlookers join a PRICE trick once each time it happens, with its first coin number; a PRICE trick without a coin number gets nothing from them.
- "×1.4", "+10%", "−20%" and homecomings change `mult`. So a coin number that is printed on a card is `n × INFLATION^day × mult`, after rules, and that is what the price changes by (give or take rounding).
- "+5% for each onlooker" is one multiplication by 1 + 0.05 × onlookers. "×1.08 each" is one multiplication per onlooker.
- **The price falls** whenever an effect lowers it. Each such effect counts once. In a handshake the price never falls: the lowering part of a trick does nothing.
- "Halved" effects (Mr. Half-Price): coins × 0.5, a multiplier ×1.4 becomes ×1.2, steps are halved and rounded up, and so is everything that is counted (glasses, tricks, beads). "Every number doubled" (Loose Thread) is the same the other way: coins × 2, ×1.4 becomes ×1.8, −20% becomes −40%, steps and counted things × 2. In "×1.15 for each" every single one is bent. No single factor takes more than nine tenths of the price (`LEAST_FACTOR`).
- A price that is *set* (turned around, rounded, capped) is reached by changing `coins`; `mult` stays.
- **A ceiling** (Madam Carat, the Kid's one coin) holds everywhere: homecomings, shakes, and what they pay when they are called back. The odds show what is left under it.

## 4. Walking

1. **Back n:** rules change n (`steps`), then:
   - full glasses hold one step each and are empty afterwards;
   - the rest is walked in one go. If there is a better number on the way, they carry that one from now on.
   - A step past the doorstep is **leaving**: rules may stop it, in order: *cannot leave* (they stay on the doorstep), the customer's own habit, regulars. Otherwise they are out of the door.
2. **Closer n:** rules change n, then they walk, at most to tile 0. Arriving at tile 0 from anywhere else is a **homecoming**.
3. "They go to tile 3" is a walk of the needed length in the needed direction; it is not changed by `steps` and not held by glasses. Only a rule about being sent somewhere (`goes`: the Cat) can change it, and "they go out the door" as well.
4. A rule about *standing* on a tile looks at the tile where a walk ends; a rule about *passing* looks at every tile on the way.
5. **Homecoming:** first the extras (+15 each), then `mult ×=` the number they carry (of a tile farther, if anything says so; twice, if anything says so). That number is now gone from the runner. If they carry none, the homecoming counts, but multiplies by nothing. If a rule lets the homecoming pay nothing, the number stays on the runner. Then their hands are empty, then `home`, then, if the runner is bare, the good carpet.
6. Reversed walking (the Contrarian) turns *back* into *closer* and the other way round, for tricks and gifts, not for leaving.
7. Customers made of two (the Couple, the Duchess and the dog) have two places. Tricks speak about the one who is being moved. They share one number: the best either of them has passed. Who has to be home, and whose hand you shake, is part of their habit. On the doorstep each of them waits for a trick of their own: one leaves only when the trick that moves them has left them standing there.

## 5. Beads and moves

1. **Nobody waits on a doorstep.** When a trick (or a swallow) is about to take its first bead, and the customer already stood on the doorstep before it and has not left that tile since, they **leave**: one step back, before the bead falls. A glass, *cannot leave*, or a regular can stop it; then the bead falls as usual, and the same question comes back with the next one. Whoever has only just stepped onto the doorstep, by this trick or by their own move, waits for one more. Quick tricks and free swallows take no bead and do not make anybody leave.
2. When a bead falls, `bead` happens. When it was the last one of the string, **the customer moves:**
   - if a mark says so, the move is skipped;
   - else they make their announced move.
3. Then everything "on this string" ends, tricks in the hand that **grow** grow, the free swallow is back, and the next string begins (`stringStart`).
4. If that was the last string: with the customer within reach, the hands meet (section 7); otherwise they leave, and nobody can stop that.
5. Moves are announced from the start of their string, chance included ("2 back or 2 closer: 1 in 2"). While the customer stands on the doorstep, a second bubble with a door says that the next bead sends them off.
6. Beads added to a string count for that string only. A string may be longer than it was; it is never shorter than the beads already fallen; shortened to exactly those, it is over once the trick is.

## 6. Swallowing

The trick goes to the discard, the hand is filled. The first swallow on a string (`FREE_SWALLOWS`) takes no bead. Any other takes one, and that is a **silent bead**: it counts as silence, `silent` happens, then the bead falls. Beads that a trick lets pass in silence are silent beads as well. With no trick left in your hand, you can let a silent bead pass.

## 7. The handshake

1. Allowed when the customer is within `REACH` (tiles 0 to 2) and at least one trick was played or swallowed; happens by itself after the last string.
2. **The price you shook on** is remembered, with `coins` and `mult`. Marks waiting for a next trick are gone, and so is what was held back and has not happened yet. Everything that is not gone, nor in somebody's pocket, is shuffled into one pile.
3. **A shake:** first the customer **pulls**: one step back (`PULL`), like any other step, but not a step of your trick (the Contrarian does not turn it round). Then the top trick is flipped. The talking is over: a flipped trick does what its *Flipped* text says, or else **only its steps** (back, closer, home, to a tile), as often as rules say it happens. Everything else in its text stays silent: coins, multipliers, piles, marks, beads, cards. A trick with a choice takes the one marked in its data. A flip does not count as played. What follows from the steps counts in full: glasses hold, tiles are stood on, and **a homecoming brings its number** and the extras, on the whole price.
4. If the customer is then, after the pull and the trick, farther than reach, or out of the door, **the grip breaks**: the price goes back to what you shook on, and the last call begins. If something says that the break holds, they are put on the farthest tile within reach instead; that is not a walk, so no rule and no number reacts to it.
5. If it holds, you gain `r ×` the price you shook on. With `N` tricks in the pile before the flip and `b` of them that would have broken the grip, the odds are fair: `r = b ÷ (N − b)`, rounded to 5%, at least 0.05 (`SAFE`), at most 2 (`SHAKE_CAP`); if `b = N`, `r = 2`. The gain is a plain amount of coins; later multipliers apply to it.
6. `b` is counted by trying every trick in the pile on a copy of the table, so a break that would be held does not count. It is shown before every decision, with the names of the breakers and the reason (which step takes them out of reach).
7. As long as `b = 0`, shakes run by themselves. Otherwise the player says *shake* or *sold*. An empty pile means sold.
8. **Risky shake:** a shake with `b > 0`.

## 8. The last call, the sale

1. It begins when they leave (**through the door**) or when the grip breaks (**broken grip**). Everything that is not gone is shuffled into one pile.
2. **Half price:** only before the first flip, always works. The price is halved: of the price at that moment through the door, of the price you shook on after a broken grip.
3. **Full price:** the next trick is flipped; it does nothing but show its type. CHARM: they come back and pay, through the door × `DOOR` (3), after a broken grip × 1. Otherwise they keep walking. If something says that the haggle goes on instead (The Whole Street Heard), they walk home from where they left, your hand is filled, and the string goes on where it stopped: the bead of the trick that drove them out is not taken. If no bead of that string is left, the next one begins, or the hands meet.
4. After a miss: another flip for a favour, or let them go. Flipped tricks do not return, so the odds are always right.
5. **A favour deals it again:** new hand, three other tricks, two other people, another flip. On one customer the first favour costs 1, every further one twice as much as the one before, whatever it is spent on. Outside a haggle: 1, 2, 4 within the same offer.
6. **Sold:** `sold` rules change the price. Then the landlord holds out his hand (section 11).
7. If the soft spot was touched and the sale was made, the customer takes a stool. If all are taken, you choose who gives up their place (that person leaves 2 favours) or thank them (1 favour).
8. **Dizzy:** when tricks have happened 99 times within one action (flips in a handshake do not count), the customer sits down and buys at the price of that moment, without a handshake.

## 9. Order

Rules act in this order, always: the customer, the goods, the shopkeeper, stools from left to right, the season, what the night before has promised for today, lasting tricks from oldest to newest, the ribbon of the trick itself.

If two rules want to stop the same thing, the first one does and the second one is not used up.

## 10. Chance

Everything random comes from five streams kept in the save: who comes, goods, offers, the table, the night. A stream is only advanced by its own events. Nothing random is decided before the player can no longer react to its odds, and nothing that was decided is ever re-rolled by saving and loading.

## 11. The landlord

1. Every customer has a **rent**, a plain number that depends only on the day and on whether they are the first, second or third (`RENT` in `tune.ts`, then rules that change it). It is shown at the door, on the tag, and on every choice that ends a haggle.
2. **Price at least the rent:** he takes it. You get 1 favour, and 1 more for every full doubling: `1 + floor(log2(price / rent))`.
3. **Price at least half the rent:** he breaks a **biscuit** in two, eats one half and puts the other back. No favours.
4. **Price below half the rent, or no sale:** he eats a whole biscuit. No favours.
5. You start with 3 biscuits; the plate has room for 4. Halves count: what is left is a number like 2.5. If less is left than he wants, he eats that. **No biscuit left:** the shop is his, the run is over.
6. A sale below the rent is still a sale: soft spots, memory and receipts count.
7. Some customers bring no rent (`rent: 0`): no favours for the price, and no biscuit lost.
8. Nothing else keeps the money. All sales of a run are added up for the last curtain.

So there is one ladder, and every rung is a doubling: half the rent (half a biscuit saved), the rent (all of it, and 1 favour), twice the rent (2 favours), four times (3) … *Half price* is exactly one rung down.

## 12. The week

Between two haggles nothing happens by itself: one phase waits for one decision. The order of a day is morning, door, haggle, offer, door, haggle, offer, door of the Big Name, haggle, ribbon, evening, market, alley.

1. **Morning.** Everything that was promised for today is in force until the end of the evening. The Big Name is drawn now, from those who may come on this day and have not been there.
2. **The door.** `DOOR_ROOM` (2) people, each wants something else. Everybody may come from their own day on; who is new today, and goods that are new today, turn up `NEWS` (3) times as often as the rest.
   - Nobody stands at your door twice in a run, called in or not. Only when everybody has been there, those come again who were never called in; if nobody at all is left, the day is over.
   - What is sold does not come back, unless there are more of them (the spoon). What was not sold may be wanted by somebody else.
   - With a chance of `FRIEND` (0.6) one of the two places is kept for somebody whose gift goes with a regular or with one of the four signs, if there is such a person: *friend of*. Never both.
   - The Big Name comes alone, and no favour brings anybody else.
3. **Memory** (`content.md` 2.4) works when they are called in. If several things are true of the last time, the first one counts: walked out, sat on your stool, paid 25 times the worth, paid less than the rent or brought none.
4. **Offers.** Three different tricks from the base set and the four signs; how rare each one is depends on the day (`RARITY`), and those of the signs turn up `SIGNED` (2) times as often as those of the base set. After the Big Name three different ribbons; a ribbon needs a trick that has none and is not junk. Either can be left where it is for `SKIPPED` (1) favour.
5. **A favour deals again** what is on the table: other people, other tricks, other ribbons, the whole stand, what was sold included. 1, 2, 4 … for the same door, offer or market; every new one begins at 1.
6. **The market.** Four different tricks: two of any kind, one that is not common, one rare; 3, 4 or 6 favours. Two ribbons for 4, tied at once. Forgetting a trick costs 2, every further one of the same night 1 more; the last `DECK_LEAST` (5) stay, and the shopkeeper's signature trick always does. A biscuit costs 5, and 2 more for each one bought before in this run; it fills the plate up to 4, and a full plate takes none. One more stool for 8, once in a run.
7. **The alley.** One encounter a night, none twice in a run. A choice that you cannot pay, or that needs a trick you do not have, is not there; if none is left, you walk on.
8. The week is won when the last night is over. Friday has rules of its own.
