# Words

What people say is in `src/content/words/`. `node tools/words.ts` plays ten visits with the real rules and prints them. Read it after every change; `all hayri` prints everything one person has, and `thin` prints what somebody says twice within six visits, over a hundred thrown games. That list is empty. Keep it that way.

| File | |
|---|---|
| `hayri.ts`, `fikret.ts`, `street.ts` | People with their own voice, by line id |
| `common.ts` | Everybody else, and whatever a voice has nothing for |
| `scenes.ts` | What the rules don't ask for: waiting, small talk, Sabri's chalk and raps, each with a note when it fits |
| `you.ts` | What you can ask and say yourself |
| `wit.ts`, `pick.ts` | How often anybody may wink, and which of many ways it will be |
| `english.ts`, `fill.ts` | All grammar: numbers, days, parts, and what goes into the slots |
| `noise.ts` | How a mouth makes a noise. Every visit a little differently, but never so that it could be another noise |

**One string is one thing to say.** ` | ` starts a second bubble. Never more than two, never more than fourteen words in one.

```ts
'hand.pays': [
  { if: { price: { min: 1 }, siftah: true }, say: ['First money of the day? …'] },
  "They're quite flat. I keep them in the atlas. #joke",
  '(He lays the notes on the bench, one beside the other.) {price}.',
],
```

**Conditions** (`if`) ask for facts of the line (`src/sim/people/lines.ts`) or for `weather`, `siftah`, `lastSay`, `lastTea`, `lastSettled`, `own`, `back`, `moved`, `event`, `far`, `first` and `lamp`: a value, a list, `{ min, max }`, or `'known'`. Six of them push everything else aside where a group asks for them: `back: true` (they have come back about something), `moved: false` (no new number while haggling), `event: true` (the third number or a later one), `far: true` (they shake on far more than their last number), `first: true` (nothing else has been said about the car yet) and `lamp: 'last'` (they are at the car door already).

**Gestures.** What one sees with a line stands in brackets in front of it, or as `seen` for a whole group. It comes back as `seen`: show it, or play it. There may be nothing but the gesture. Then there are no bubbles, and the gesture is the answer. Give one to every line that would leave somebody lost without it.

**Slots** are `{fact.shape}`, such as `{part.the}` or `{price.brisk}`. A slot that can't be filled rules the string out, so give every case a string without it. Never write a pronoun for a part: `{part.it} {part.is}`.

**Tags** stand at the end. `#joke` is anything with a wink, a twist, an undercut, a comic picture, a dry last word. If you aren't sure whether it winks, it does. `#undercut` is "Statement. Tiny undercut." and `#tail` a comic afterthought at the end of a sentence: once a visit, and rare in the stock. `#best` has two chances where others have one. `#once` is heard once in three weeks. `#runner` is what somebody is supposed to say every time, such as "For luck.", and nobody has more than six. `#remark` is a number, a comma and something about it: once in a handshake. `#beats` is a short sentence, a pause and a shorter one that lands. `#wife`, `#baker` and the like (`MOTIFS` in `types.ts`) are what somebody keeps coming back to: once a visit, and the notebook not even that.

**The budget.** In one visit Hayri Bey winks three times at most, Fikret four times, everybody else twice between them, and whoever has come back about something once. Never two in a row. While you haggle some are kept back, so that there is one left for the door. So every case needs ways without `#joke` and without anything that is good once a visit; the tests say where one is missing. `node tools/words.ts budget` counts over a hundred thrown weeks.

**Not twice.** Nobody says the same thing again within eight of their own visits, if they have anything else, and the night after a visit still belongs to it. So count how often a line comes up. Whoever pays every time needs eight ways of paying, half of them without a wink. For gossip, for standing by and for notes there is another way out: once everything has been said, they say nothing. Two ways may not share a sentence, or it is heard twice all the same.

**Not all of one shape.** Sabri Usta has `#beats` one time in four that he turns up, counted over days and never twice in one. Every line of his with a ` | ` is one. The rest is supper, his glasses, something shouted, or a gesture (`sabri.plain`, `sabri.shouts`, `sabri.quiet`). Fikret has two commas in one breath at most every other time, so every line of his needs ways with one or none. A price is a number twice at most. From the third on something has to happen with it, or he keeps it to himself. Hayri Bey and Fikret both have `asides` that lead nowhere. They need no point.

**What to write.** Say in one plain sentence what this person wants just then and would rather not say. It stands as a comment above the line. Then write what is left over of it in a garage: "Which one?" is a good line.

**Scenes.** Use `nextScene()` with every scene that would do, and it gives you the first there is room for, or null: then nobody says anything. `spent()` asks about a single one. For an evening, pass the one that fits the day first, and then `sabri.quiet`, `sabri.shouts` and `sabri.plain`, shuffled.

**When somebody comes in,** pass all the lines of `job.open` through `arrange()` first. Nobody always tells it in the same order.

**The red lamp** as one thing among others comes first, later, at the car door, or, one visit in three, not at all. Then `telling.also` has no bubbles. Go on with the next line, and don't show that anything is missing: whoever turns the key sees the lamp. A test or a guide mustn't count on it having been mentioned. Whoever came because of the lamp (`telling.lamp`), or has come back, always says so.

**Silence.** `words()` may return no bubbles. Mostly that is while haggling, when somebody stays where they are. Show none and don't fill the gap: leave the last number standing, hold for about a second, let `mood` go to the face and `tells` to the hand, and only then let the player move.

**Names.** For captions use `called()`: "Şeref, from the tea house" the first time, then "Şeref".

**Choosing.** What hasn't been on their mind today goes first, then what hasn't been heard longest, then what asks for the most, then a number made from the facts and the seed of the game, so that two people who start on the same day don't hear the same. `words()` writes that into `told`: keep it with the save, and give the same one to `scene()`. It counts places in the list, so add new strings at the end.

**Somebody new** gets a file and a place in `VOICES` in `index.ts`. Three ways for everything they can say, or the tests complain.

**Another language** needs its own stocks, `scenes.ts`, `you.ts` and `english.ts`. Nothing else knows any grammar.
