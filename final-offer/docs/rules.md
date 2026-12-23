# Final Offer: the exact rules

`design.md` says what the game is. This file says what happens, in which order, down to the corner cases. The core implements it, the tests quote it, the hover cards agree with it. If code and this file differ, one of them is a bug.

Numbers in `CAPS` live in one table, `src/core/tune.ts`.

---

## 1. Setting the table

1. **Worth** = goods' Monday worth × `INFLATION`^day (2.5), then the rules that change worth, rounded.
2. **Price** = `max(1, round(coins × mult))`; at the start `coins = worth`, `mult = 1`.
3. **Runner:** `TILES` = 1, 1.1, 1.25, 1.5, 2, 3. Tile 0 is the counter, the last tile is the doorstep. Rules may lengthen it (next values 4, 5, 6 …) or change numbers. "One tile farther than the doorstep" is worth the doorstep's number + 1, and so on.
4. The customer stands on tile 0, the **slipper** too, unless a rule says otherwise. Whoever starts farther out has the slipper under their feet.
5. **Beads:** the customer's strings (default 3, 3, 3, 3), then the rules that change them.
6. **Tricks:** the deck is shuffled into the pile, and the hand is filled to `HAND` (5). Then, if the deck has any, the hand is made to hold at least one PRICE and at least one CHARM trick (by swapping with the first of that type in the pile). Slip-Knot tricks come first.
7. `start` of every rule, in the order of section 9. Then `stringStart`.

## 2. Playing a trick

1. The trick leaves the hand. It counts as played (in this haggle, on this string), and its type joins the history. "For each trick played on this string" includes the trick itself; "already played" does not.
2. `beforeTrick`: a rule may cancel it (it still counts, and it takes its bead), hold it back for later, or have it happen more often.
3. **How often:** once, plus everything that says "one more time": all of these add up. Marks such as "your next PRICE trick" are used up by the first trick that fits, even if that trick is then cancelled.
4. Each time, the trick does what its text says, from left to right, then what its ribbon says. If the customer is out of the door, or the haggle is over, the rest does not happen.
5. `afterTrick`, once.
6. The trick goes to the discard; *Once* tricks and junk are gone until the next customer (junk for good).
7. The hand is filled up to `HAND`. The new trick takes the place of the old one. If the pile is empty, the discard is shuffled into a new pile first. A hand with more tricks than `HAND` is simply not filled.
8. Unless the trick is Quick, beads fall: one, or as many as it says.

**"Your last trick happens again"** (and the parrot, the uncle, the silence): the trick before this one does what it says one time, with its ribbon, with no extra times of its own, no bead, and it does not count as played. Tricks that repeat are never the last trick themselves.

**Choices** are made when the trick is played. When a trick with a choice happens again, it uses the same choice; if that is impossible, nothing.

**Marks** wait until used: *skip the next move*, *your next PRICE trick*, *your next trick is Quick*, *the next homecoming …*. Playing the same mark twice before it is used: numbers add up; *skip* does not.

**On this string** ends after the customer's move at the end of that string. **With this customer** ends with the haggle.

## 3. Coins and multipliers

- "+40" adds `40 × INFLATION^day` to `coins`, after the rules that change coin numbers (`coin`): shares are added together first, then applied (`+50%` and `half` make 75%), then flat bonuses such as onlookers.
- "×1.4", "+10%", "−20%" and homecomings change `mult`. So a coin number that is printed on a card is `n × INFLATION^day × mult`, after rules, and that is what the price changes by (give or take rounding).
- "+5% for each onlooker" is one multiplication by 1 + 0.05 × onlookers. "×1.08 each" is one multiplication per onlooker.
- **The price falls** whenever an effect lowers it. Each such effect counts once. In a handshake the price never falls: the lowering part of a trick does nothing.
- "Halved" effects (Mr. Half-Price): coins × 0.5, a multiplier ×1.4 becomes ×1.2, steps are halved and rounded up.
- A price that is *set* (turned around, rounded, capped) is reached by changing `coins`; `mult` stays.

## 4. Walking

1. **Back n:** rules change n (`steps`), then:
   - full glasses hold one step each and are empty afterwards;
   - the rest is walked in one go. The slipper moves along if this is the farthest yet.
   - A step past the doorstep is **leaving**: rules may stop it, in order: *cannot leave* (they stay on the doorstep), the customer's own habit, regulars. Otherwise they are out of the door.
2. **Closer n:** rules change n, then they walk, at most to tile 0. Arriving at tile 0 from anywhere else is a **homecoming**.
3. "They go to tile 3" is a walk of the needed length in the needed direction; it is not changed by `steps` and not held by glasses.
4. A rule about *standing* on a tile looks at the tile where a walk ends; a rule about *passing* looks at every tile on the way.
5. **Homecoming:** first the extras (+15 each), then `mult ×=` the slipper's tile (plus tiles farther, if anything says so; twice, if anything says so), then the slipper lies on tile 0, then `home`.
6. Reversed walking (the Contrarian) turns *back* into *closer* and the other way round, for tricks and gifts, not for leaving.
7. Customers made of two (the Couple, the Duchess and the dog) have two places. Tricks speak about the one who is being moved. The slipper marks the farthest of both. Who has to be home, and whose hand you shake, is part of their habit.

## 5. Beads and moves

1. When a bead falls, `bead` happens. When it was the last one of the string, **the customer moves:**
   - if a mark says so, the move is skipped;
   - else, if they stand on the doorstep, they **leave** instead of making their announced move. This is one step back: a glass, *cannot leave*, or a regular can stop it;
   - else they make their announced move.
2. Then everything "on this string" ends, tricks in the hand that **grow** grow, the free swallow is back, and the next string begins (`stringStart`).
3. If that was the last string: with the customer within reach, the hands meet (section 7); otherwise they leave.
4. Moves are announced from the start of their string, chance included ("2 back or 2 closer: 1 in 2"). While the customer stands on the doorstep, the bubble shows leaving.
5. Beads added to a string count for that string only. A string may be longer than it was; it is never shorter than the beads already fallen.

## 6. Swallowing

The trick goes to the discard, the hand is filled. The first swallow on a string (`FREE_SWALLOWS`) takes no bead. Any other takes one, and that is a **silent bead**: it counts as silence, `silent` happens, then the bead falls. Beads that a trick lets pass in silence are silent beads as well.

## 7. The handshake

1. Allowed when the customer is within `REACH` (tiles 0 to 2) and at least one trick was played or swallowed; happens by itself after the last string.
2. **The price you shook on** is remembered, with `coins` and `mult`. Marks waiting for a next trick are gone. Everything that is not gone is shuffled into one pile.
3. **A shake** flips the top trick. It does what its *Flipped* text says, or else what its normal text says, without choices (a trick with a choice takes the one marked in its data), without beads, without Quick, without counting as played. Rules that change how often tricks happen still do.
4. If the customer is then farther than reach, or out of the door, **the grip breaks**: the price goes back to what you shook on, and the last call begins. If something says that the break holds, they are put on the farthest tile within reach instead.
5. If it holds, you gain `r ×` the price you shook on. With `N` tricks in the pile before the flip and `b` of them that would have broken the grip: `r = 1.15 × N ÷ (N − b) − 1`, rounded to 5%, at most 2; if `b = 0`, `r = 0.05`; if `b = N`, `r = 2`. The gain is a plain amount of coins; later multipliers apply to it.
6. `b` is counted by trying every trick in the pile on a copy of the table. It is shown before every decision, with the names of the breakers and the reason (which step takes them out of reach).
7. As long as `b = 0`, shakes run by themselves. Otherwise the player says *shake* or *sold*. An empty pile means sold.
8. **Risky shake:** a shake with `b > 0`.

## 8. The last call, the sale

1. It begins when they leave (**through the door**) or when the grip breaks (**broken grip**). Everything that is not gone is shuffled into one pile.
2. **Half price:** only before the first flip, always works. The price is halved: of the price at that moment through the door, of the price you shook on after a broken grip.
3. **Full price:** the next trick is flipped; it does nothing but show its type. CHARM: they come back and pay, through the door × `DOOR` (3), after a broken grip × 1. Otherwise they keep walking.
4. After a miss: another flip for a favour, or let them go. Flipped tricks do not return, so the odds are always right.
5. **A favour deals it again:** new hand, three other tricks, two other people, another flip. On one customer the first favour costs 1, every further one twice as much as the one before, whatever it is spent on. Outside a haggle: 1, 2, 4 within the same offer.
6. **Sold:** `sold` rules change the price, then coins go into the till. For every step reached on the ladder ×5, ×10, ×20, ×40 … of the worth: 1 favour.
7. If the soft spot was touched and the sale was made, the customer takes a stool. If all are taken, you choose who gives up their place (that person leaves 2 favours) or thank them (1 favour).
8. **Dizzy:** when tricks have happened 99 times within one action, the customer sits down and buys at the price of that moment, without a handshake.

## 9. Order

Rules act in this order, always: the customer, the goods, the shopkeeper, stools from left to right, the season, lasting tricks from oldest to newest, the ribbon of the trick itself.

If two rules want to stop the same thing, the first one does and the second one is not used up.

## 10. Chance

Everything random comes from five streams kept in the save: who comes, goods, offers, the table, the night. A stream is only advanced by its own events. Nothing random is decided before the player can no longer react to its odds, and nothing that was decided is ever re-rolled by saving and loading.
