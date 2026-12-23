# How to write tricks, customers and everything else with a rule

For people who write content. What the words mean is in `rules.md`; what exists is in `content.md`. You should never need to change `src/core`. If a line cannot be said with what is here, ask for a hook or an operation; do not work around it in content.

Working examples: `tests/core/fixtures/everyday.ts` (tricks, ten customers, goods, ribbons).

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
- `{beads} more bead(s)` becomes "1 more bead" or "2 more beads".
- Steps are called `back` and `closer` in `n`: then the card also shows what rules make of them (the Shy One's extra step).
- A bracket that begins with `(now` disappears where there is no table (shop, album), and a counted number becomes `+20 × [tile]`, `[closer] 1 + [doubt]` or `×1.15 each [home]` there. So every counted number needs its `sign`.
- `describe` answers as if the trick were played now, so "for each trick played on this string" counts the trick itself, on the card and when it happens.
- What the corner of the card shows by itself, so leave it out of `line`: `[quick]`, `[bead] 2`, `[once]`, `[copy]`, `[grows] 2`, and `[again] 2` when something makes it happen twice.
- `quick`, `once`, `junk`, `beads: 2`, `beads: 'string'` (all that are left), `silent: true` (they pass in silence), `repeats: true` (it repeats others, so it is never "your last trick").
- **Choices:** `choose: { of: 2, flipped: 0 }`, then `t.pick[0]` is 0 or 1; `choose: { hand: 2 }` is up to two other tricks of the hand (`min: 1` for "choose a trick"), and `t.pick` holds their uids.
- **Flipped:** `flip(t)` is what happens instead in a handshake. Without it only the steps of `play` happen; you do not have to do anything for that.
- **"With this customer …", "on this string …":** put the rule into `rule` and write `play(t) { t.stays() }` or `t.stays('string')`.

## A customer

`moves` is a list that goes round (`back(1, 'Just looking.')`, `closer(2)`, `goTo(4)`, `rest('sleep')`), or a function of the table that returns a move. A move of your own is `{ sign, n?, say?, odds?, do(h) }`; give `odds` if chance decides. `shows: 4` shows that many moves ahead. If chance decides *which* move it will be, roll in `stringStart` and keep it in `h.mem`, so that it is announced.

`habit: { line, text }` says it on the name plate (at most eight words) and on the hover card; `rule` does it. `soft: { line, text, goal, rule }` is the soft spot, its line at most four words, without the count (`h.soft()` is one step, `h.softTo(0)` starts again), `gift: { line, text, rule }` what they do from the stool, its line at most six words. Goods have `twist: { line, text }`, the same length. Rules have no `n`: a coin number in their words is typed as Monday's coins, `+{30}`, and `describeWords` writes today's. Customers made of two: `two: { at, home: 'both' | 'first', hand: 'both' | 'second' }`, `h.turn()` changes who is being moved, `h.other(tile)` moves the second one.

## A ribbon

`text` stands after the text of its trick. `play(t)` happens after the trick every time, with names of its own in `n` (`n: { add: 30 }`, `+{add} as well.`, `t.add('add')`); `rule` bends rules for its own trick; `quick`, `once`, `first`, `all` and `strength: 2` say the rest.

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
| when a glass is emptied; glasses stay full | `glass`; `glassStays` |
| the first time they pass a tile; stand on a tile; reach the doorstep | `pass`; `tile` (with `from`); `tile` and `h.onDoorstep` |
| cannot walk out; comes home through the wall | `leave`: `true` stays, a tile number puts them there, `false` lets them go |
| a homecoming counts farther, twice, pays 0.5 more, nothing | `bring` |
| when they come home | `home` (with the types of the trick that did it) |
| when the price passes something; falls | `price`; `fell` |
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
- A rule of a ribbon has no memory; use `h.first` ("the first time you play it on each customer").
- `t.again(2)`: this trick happens two more times, in the same way. `h.wouldBe(uid)`: price, tile and `out` if a trick happened now, tried on a copy.
- `t.last()` is the trick before this one, never a repeater. `t.repeat(t.last(), { strength: 0.5 })`, `{ noBack: true }`.

## Tests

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
