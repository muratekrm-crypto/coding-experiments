# How to write tricks, customers and everything else with a rule

For people who write content. What the words mean is in `rules.md`; what exists is in `content.md`. You should never need to change `src/core`. If a line cannot be said with what is here, ask for a hook or an operation; do not work around it in content.

Every line of `content.md` that is played at the table is already written once in `tests/core/fixtures/`: look there first for the line nearest to yours.

| File | What is in it |
|---|---|
| `everyday.ts` | the first deck, junk, ten customers, some goods, Red, Gold and Black |
| `doorstep.ts`, `tea-tales.ts`, `crowd-patter.ts`, `sob-silence.ts`, `extras-grip-cousin.ts` | all other tricks, by set |
| `tue-wed.ts`, `thu-big.ts` | the customers from Tuesday on, and the Big Names |
| `things.ts` | the other goods and ribbons, shopkeepers, seasons |

What each of them does, in the words of its line: `proof-tricks.test.ts`, `proof-people.test.ts`, `proof-things.test.ts`.

## A trick

```ts
{ id: 'cousin', name: 'My Cousin Sells It for Double', set: 'base', type: 'PRICE', rarity: 'C',
  n: { add: { each: 20, per: (t) => t.tile, sign: 'tile' }, back: 1 },
  line: '+{add}  [back] {back}',
  text: '+{add.each} for each tile they are away (now +{add}). {back} back.',
  play(t) { t.add('add'); t.back('back') } }
```

- **Every number has a name in `n`**, and operations take the name: `t.add('add')`. So the card shows what will happen, and half strength or a Loose Thread bend the same number.
- A number is plain, or counted: `{ base, each, per }` is `base + each × per(t)`; `{ each: 1.15, per, pow: true }` is `1.15 ^ per(t)`; `grow: 30` adds 30 for every time the trick has grown; `{ base: 40, when: (t) => …, then: 120 }` is 120 as long as `when` is true (its parts: `+{add.base}`, `+{add.then}`).
- **Two ways to say it**, for tricks, habits, soft spots, gifts and goods alike. `line` is for looking at: numbers and cut signs (`view-howto.md` lists them), as few words as possible, two spaces between two things. `text` is for reading: complete sentences, literally true, corner cases included, one word per thing. Numbers are never typed into either of them if they have a name in `n`.
- In both: `+{add}` is written as coins of this moment; `×{mul}` is a factor, and one below 1 comes out as `−20%`; `+{mul}%` is the same factor as `+10%`; `{back}` and everything else is counted. Parts of a number: `+{add.each}` is what one of the counted things brings, `{closer.base}` what is there without any, `+{add.grow}` and `{mul.grow}` what it grows by. "+10% for each extra" is `{ base: 1, each: 0.1, per, sign: 'extra' }` and `+{mul.each}% for each extra (now +{mul}%)`.
- `{beads} more bead(s)` becomes "1 more bead" or "2 more beads", `{glasses} glass(es)` "2 glasses". Write it so for every number: a Loose Thread doubles them all.
- Steps are called `back` and `closer` in `n`: then the card also shows what rules make of them (the Shy One's extra step).
- A bracket that begins with `(now` disappears where there is no table (shop, album), and a counted number becomes `+20 × [tile]`, `[closer] 1 + [doubt]` or `×1.15 each [home]` there. So every counted number needs its `sign`.
- `describe` answers as if the trick were played now, so "for each trick played on this string" counts the trick itself, on the card and when it happens.
- What the corner of the card shows by itself, so leave it out of `line`: `[quick]`, `[bead] 2`, `[once]`, `[copy]`, `[grows] 2`, and `[again] 2` when something makes it happen twice.
- `quick`, `once`, `junk`, `beads: 2`, `beads: 'string'` (all that are left), `silent: true` (they pass in silence), `repeats: true` (it repeats others, so it is never "your last trick").
- **Choices:** `choose: { of: 2, flipped: 0 }`, then `t.pick[0]` is 0 or 1; `choose: { hand: 2 }` is up to two other tricks of the hand (`min: 1` for "choose a trick"), and `t.pick` holds their uids.
- **Flipped:** `flip(t)` is what happens instead in a handshake. Without it only the steps of `play` happen; you do not have to do anything for that.
- **"With this customer …", "on this string …":** put the rule into `rule` and write `play(t) { t.stays() }` or `t.stays('string')`.
- `t.callPays('pays')` ("this last call pays twice as much") and `t.string('beads')` (one more string at the end) take the name of a number as well, so a Loose Thread doubles them.

## A customer

`moves` is a list that goes round (`back(1, 'Just looking.')`, `closer(2)`, `goTo(4)`, `rest('sleep')`), or a function of the table that returns a move. A move of your own is `{ sign, n?, say?, odds?, do(h) }`; give `odds` if chance decides. `shows: 4` shows that many moves ahead. If chance decides *which* move it will be, roll in `stringStart` and keep it in `h.mem`, so that it is announced.

`habit: { line, text }` says it on the name plate (at most eight words) and on the hover card; `rule` does it. `soft: { line, text, goal, rule }` is the soft spot, its line at most four words, without the count (`h.soft()` is one step, `h.softTo(0)` starts again), `gift: { line, text, rule }` what they do from the stool, its line at most six words. Goods have `twist: { line, text }`, the same length. Rules have no `n`: a coin number in their words is typed as Monday's coins, `+{30}`, and `describeWords` writes today's. Customers made of two: `two: { at, home: 'both' | 'first', hand: 'both' | 'second' }`, `h.turn()` changes who is being moved, `h.other(tile)` moves the second one.

## A ribbon

`text` stands after the text of its trick. `play(t)` happens after the trick every time, with names of its own in `n` (`n: { add: 30 }`, `+{add} as well.`, `t.add('add')`); `rule` bends rules for its own trick; `quick`, `once`, `first`, `all` and `strength: 2` say the rest.

## Which operation for which line

`t` in a trick and `h` in a rule are the same thing and can do the same things. Numbers may be names from `n`.

| The line says | Operation |
|---|---|
| +40; ×1.4, −20%; the price becomes … | `add`; `mul`; `set` |
| cannot pass 3 times the worth; undoes what happened to the price | `cap`; `putBack(coins, mult)` |
| 2 back; 2 closer; to tile 3; home; out of the door | `back`; `closer`; `go`; `home`; `out` |
| waits one more trick on the doorstep; cannot leave on this string | `wait`; `stay` |
| skips the next move | `skip` |
| you reach one tile farther; you take their hand at once | `reach`; `grab` |
| this shake pays double; every later shake pays 10% more; the last call pays more | `pays`; `paysLater`; `callPays` |
| a tile more; the numbers shift; are shuffled; one of them changes | `lengthen`; `shift`; `shuffleNumbers`; `runner(change)` |
| glasses, empties, onlookers, extras; refill all glasses | `glasses`, `pile('empties', …)`, `onlookers`, `extras`; `refill` |
| 2 Doubts; a copy; throw away; gone | `junk('doubt', 2)`; `copy(uid, to, n)`; `move(uid, 'discard')`; `lose(uid)` |
| turn over the top trick; look at 3 and take one; a new hand; the wind takes one | `flip`; `look(3)`; `newHand`; `draught` |
| what you hold grows | `grow` |
| 2 more beads; one more string of 2; this string is the last | `beads(2)`; `string(2)`; `lastString` |
| your next (PRICE) trick happens one more time; is Quick | `more(1, 'PRICE')`; `quick` |
| the next homecoming counts one tile farther; multiplies twice | `farther`; `twice` |
| your last trick happens again; this one does; one from the hand does; only its steps | `repeat(t.last())`; `again(2)`; `happen(uid)`; `feet(uid)` |
| with this customer …; on this string … | `stays()`; `stays('string')` |
| favours | `favours` |

To read: `price`, `tile`, `lastTile`, `onDoorstep`, `canReach`, `beadsLeft`, `hand`, `around('doubt')`, `played('nod')`, `onString`, `history`, `last('PRICE')`, `first`, `types`, `card`, `pick`, `n('add')`, `wouldBe(uid)`; anything else is in `h.s`.

## Between the haggles

Some things are not said at a table. The same `rule` has hooks for them, and there `w` (a `Shop`) speaks instead of `h`: `w.favours(2)`, `w.biscuits(1)`, `w.room()`, `w.learn(id)`, `w.forget(uid)`, `w.tie(uid, ribbon)`, `w.also(uid, type)`, `w.offer(3)`, chance with `w.any(list)`, `w.trick('R')`, `w.ribbon()`, `w.dice(6)`, `w.chance(0.5)`; `w.keep` is the same memory as `h.keep`, `w.run.sales` tells what happened today, and `w.acts()` still comes first.

| The line says | Hook |
|---|---|
| you start with two biscuits | `begin` |
| every morning | `morning` |
| every evening: 1 favour for each customer who paid the rent | `evening` with `w.run.sales` of today |
| three people at the door; one more trick to choose from | `door: (n) => n + 1`; `offer: (n) => n + 1` |
| the rent | `rent` |

**Friends.** `goesWith: ['looker', 'teahouse']` on a customer names regulars and themes that their gift goes really well with, three or four at most: one of the two at the door is often chosen by this, and says whose friend they are. It works in both directions, so a pair needs only one entry. `often: 0.3` is somebody who comes rarely. Goods with `many: true` can be asked for again after they were sold.

**Ribbons** are `RibbonDef`s in `ribbons.ts`; everything in there can turn up in the offer after a Big Name and at the market, as far as the profile has unlocked it. Flags for what is always true (`quick`, `once`, `first`, `all`, `strength: 2`), `play(t)` for what happens after the trick every time, `rule` for what bends its own trick (`times`, `bring`, `broke`), with `h.first` for the first time.

**A shopkeeper** has a `deck`, the signature trick included, and a rule. `themed: true` adds one trick of each sign, any one; `hand`, `stools`, `reach`, `tiles` change the shop. Rıfat in `keepers.ts` is the example: he counts lamps in `h.keep` and puts them out in the `morning`.

**An encounter** has exactly two choices, both of them good for somebody:

```ts
{ id: 'pigeon', name: 'The Pigeon With a Letter', text: '…', until: 2,
  choices: [
    { line: 'Read it', text: 'Tomorrow you choose from three people at the door. …', rule: { door: (n) => n + 1 } },
    { line: 'Send it on', text: '2 favours.', do(w) { w.favours(2) } } ] }
```

`do` happens at once. `rule` is in force all of the next day, at the table (`h`) and around it (`w`), and is gone the morning after; "once tomorrow" is a flag in `keep`. Whatever promises something for tomorrow has `until: 2`, because nobody haggles on Thursday night. `cost` is in favours, `pick: 2` asks for tricks of the deck, `fits(card, nth)` says which ones, `may(run)` whether the choice is there at all. `do` gets the picked tricks: `do(w, [card]) { w.forget(card!.uid) }`. `w.offer(3)` puts tricks on the table to choose one from.

**A letter** has its `day` and names the neighbour who closes that evening, and the shop.

## Which hook for which line

| The line says | Hook |
|---|---|
| goods are worth more, a longer runner, starts on tile 2, more beads, reach, hand of 7 | `setup` (change `h.s`, or `h.worth(1.25)`, `h.lengthen()`, `h.cap(…)`) |
| starts with 2 glasses, 5 onlookers, a Doubt | `start` |
| at the start of every string | `stringStart` |
| does nothing / works later | `beforeTrick`: `p.struck = h.by`, `p.held = h.by` and later `h.release()` |
| happens one more time | `times`: `p.times++` (also for flipped tricks; `p.flipped` tells) |
| half the coins, 50% more, +5 each | `coin`: `c.times *= 0.5`, `c.share += 0.5`, `c.flat += 5` |
| 1 step more, 1 shorter, turned round | `steps`: `s.n`, `s.dir`, and `s.why` (trick, rule, move, pull) |
| does not come when called, cannot be sent anywhere | `goes`: `g.to = h.tile` (also for `home` and `out`; `g.why` as in `steps`) |
| is Quick, takes 1 bead more | `beads`: `b.n = 0`, `b.n++` |
| after a trick; three types in a row | `afterTrick` with `h.history`, `h.onString` |
| when you swallow a trick | `swallow` |
| when a glass is emptied; glasses stay full | `glass`; `glassStays` |
| the first time they pass a tile; stand on a tile; reach the doorstep | `pass`; `tile` (with `from`); `tile` and `h.onDoorstep` |
| cannot walk out; comes home through the wall | `leave`: `true` stays, a tile number puts them there, `false` lets them go |
| a homecoming counts farther, twice, pays 0.5 more, nothing | `bring` |
| when they come home | `home` (with the types of the trick that did it) |
| when the price passes something; falls | `price`; `fell` (its last argument says whose doing it was: `trick:loss`) |
| what the tricks in the pile or the hand count as | `h.typesOf(uid)`, with `h.s.pile`, `h.s.hand` |
| the price cannot pass this | `h.cap(…)` in `setup` or `start`; it also holds in handshakes, in their odds and at the door |
| on bead 6; a silent bead | `bead` (counts through the haggle); `silent` |
| sleeps through a move; after a move; one more string | `move`: `true` strikes it down; `moved`; `stringEnd` with `h.string(2)` |
| what you draw; what is gone | `drawn`; `gone` |
| when you take their hand | `hands` (before the price is remembered) |
| a shake pays more | `pay` for what is known before (`p.more += 0.15`, `p.times`, `p.r`, `p.whole`), `hold` for dice and for what happens because it held |
| a break holds; no "sold" yet | `broke`; `maySell` |
| a shout pays more; the haggle goes on | `lastCall` (change `h.s.last`); `back` |
| when it is sold; after every sale | `sold` (may still change the price); `over` |
| you always see the next trick of the pile | `sees`: how many |
| a button | `use`, and `usable` for when |
| they also have the habit of another customer | `setup` with `h.habit('critic')`: rule and moves |
| this string is the last one | `h.lastString()` in a move or in `stringEnd` |
| the rent | `rent`, a plain function: there is no table yet |

## Traps

- **"The first time …"** needs memory: `if (h.mem.used) return; h.mem.used = true`. `h.mem` is for this customer, `h.keep` for the whole run ("once a day": keep the day). Plain JSON only. Never keep anything in a variable of the module.
- **Say who it was:** a rule that does something calls `h.acts()` first. Rules that only bend a number do not.
- **Use operations, not the state**, for everything that happens during a haggle: only they are silent in a handshake, are told to the stage and wake other rules. Reading `h.s` is always fine; writing to it is for `setup`.
- **Chance** comes from `h.dice(6)`, `h.chance(0.25)` and `h.flip()`. The forecast stops there, so nothing hidden leaks.
- **A trick in `beforeTrick` has already left the hand** and counts as played, but nothing of it has happened.
- **What was chosen from the hand** counts only while it is in the hand. If a trick happens twice, `t.pick` can be empty the second time: loop over it.
- **Hooks run in handshakes too**, because flipped tricks happen there. If a rule is only for talking, ask `h.s.phase === 'talk'`; in `times`, `p.flipped` tells.
- **`bring` comes before `home`:** a rule that lifts the ceiling for a homecoming does it in `bring`, before the homecoming pays.
- **Quick tricks that draw or repeat** can go round for ever: a customer sits down dizzy after 99 tricks in one action, but nothing stops an endless row of actions. Give them a bead, `once`, or junk. A trick that repeats others needs `repeats: true`, or two of them repeat each other.
- **Factors:** nothing takes more than nine tenths of the price at once, whatever doubles it.
- A soft spot is counted from its own `rule`, or from the habit with `h.soft()`; the two have separate memories. A borrowed habit (Full Moon) never touches it.
- A rule of a ribbon has no memory; use `h.first` ("the first time you play it on each customer").
- `t.again(2)`: this trick happens two more times, in the same way. `h.wouldBe(uid)`: price, tile and `out` if a trick happened now, tried on a copy.
- `t.last()` is the trick before this one, never a repeater. `t.repeat(t.last(), { strength: 0.5 })`, `{ noBack: true }`.

## Tests

For everything between the haggles there is a small bazaar in `tests/core/fixtures/week.ts`: `until(week({ seasons: ['gentle'] }), 'alley', 0)` stands in Monday's alley, `told(run, action)` returns the events. `tests/content/week.test.ts` plays 200 weeks with everything that is written, by itself.

`tests/kit.ts` lays a table exactly as you say; nothing that you do not mention gets in the way.

```ts
register(everyday)
const t = table({ cust: 'looker', hand: ['silly', 'tea'], tile: 2, day: 1 })
expect(t.play('silly').gain).toBe(table({ cust: 'looker', hand: ['silly'], day: 1 }).printed('silly'))
expect(t.tile).toBe(4)
expect(t.saw({ e: 'walk', from: 2, to: 4, by: 'trick:silly' })).toBe(true)
table({ played: 1, pile: ['silly', 'tea+red'], tile: 2 }).takeHand().stack('tea').shake()
```

`gain` is what the last action changed the price by, `events` what it told, `all('walk')` those of one kind, `hand`, `pile` (next one first), `discard`, `gone` are names. `tests/core/fixtures/probe.ts` makes a small trick or rule in one line.

`tests/core/property.test.ts` plays at random with everything in `fixtures/all.ts`, in any combination. A new hook or operation is only covered when a fixture uses it, so add one. `RUNS=5000 npx vitest run tests/core/property` looks longer, `FROM=20000` looks elsewhere; a failure names its seed. Make the case as small as it gets and keep it in `found.test.ts`. `node tools/speed.ts` tells how fast the core is.
