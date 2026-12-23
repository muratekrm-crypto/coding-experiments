# Words

What people say is in `src/content/words/`. `node tools/words.ts` plays ten visits with the real rules and prints them. Read it after every change; `all hayri` prints everything one person has.

| File | |
|---|---|
| `hayri.ts`, `fikret.ts`, `street.ts` | People with their own voice, by line id |
| `common.ts` | Everybody else, and whatever a voice has nothing for |
| `scenes.ts` | What the rules don't ask for: waiting, small talk, Sabri's chalk and raps, each with a note when it fits |
| `you.ts` | What you can ask and say yourself |
| `wit.ts`, `pick.ts` | How often anybody may wink, and which of many ways it will be |
| `english.ts`, `fill.ts` | All grammar: numbers, days, parts, and what goes into the slots |
| `noise.ts` | How a mouth makes a noise |

**One string is one thing to say.** ` | ` starts a second bubble. Never more than two, never more than fourteen words in one.

```ts
'hand.pays': [
  { if: { price: { min: 1 }, siftah: true }, say: ['First money of the day? …'] },
  "They're quite flat. I keep them in the atlas. #joke",
],
```

**Conditions** (`if`) ask for facts of the line (`src/sim/people/lines.ts`) or for `weather`, `siftah`, `lastSay`, `lastTea`, `lastSettled`, `own`, `back`, `moved`, `far` and `first`: a value, a list, `{ min, max }`, or `'known'`. Four of them push everything else aside where a group asks for them: `back: true` (they have come back about something), `moved: false` (no new number while haggling), `far: true` (they shake on far more than their last number) and `first: true` (nothing else has been said about the car yet).

A group may have `seen`: what one sees with it, where the words alone would leave somebody lost. Show it, or play it.

**Slots** are `{fact.shape}`, such as `{part.the}` or `{price.brisk}`. A slot that can't be filled rules the string out, so give every case a string without it. Never write a pronoun for a part: `{part.it} {part.is}`.

**Tags** stand at the end. `#joke` is anything with a wink, a twist, an undercut, a comic picture, a dry last word. If you aren't sure whether it winks, it does. `#undercut` is "Statement. Tiny undercut." and `#tail` a comic afterthought at the end of a sentence: once a visit, and rare in the stock. `#best` goes first where there is room. `#once` is heard once in three weeks. `#wife`, `#baker` and the like (`MOTIFS` in `types.ts`) are what somebody keeps coming back to: once a visit, and the notebook not even that.

**The budget.** In one visit Hayri Bey winks three times at most, Fikret four times, everybody else twice between them, and whoever has come back about something once. Never two in a row. While you haggle some are kept back, so that there is one left for the door. So every case needs ways without `#joke` and without anything that is good once a visit; the tests say where one is missing. `node tools/words.ts budget` counts over a hundred thrown weeks.

**What to write.** Say in one plain sentence what this person wants just then and would rather not say. It stands as a comment above the line. Then write what is left over of it in a garage: "Which one?" is a good line.

**Scenes.** Use `nextScene()` with every scene that would do, and it gives you the first there is room for, or null: then nobody says anything. `spent()` asks about a single one. Every evening has one of `sabri.plain`.

**When somebody comes in,** pass all the lines of `job.open` through `arrange()` first. Hayri Bey doesn't always tell it in the same order.

**Silence.** `words()` may return no bubbles, mostly while haggling, when somebody stays where they are. Show none and don't fill the gap: leave the last number standing, hold for about a second, let `mood` go to the face and `tells` to the hand, and only then let the player move.

**Names.** For captions use `called()`: "Şeref, from the tea house" the first time, then "Şeref".

**Choosing.** What hasn't been on their mind today goes first, then what hasn't been heard longest, then what asks for the most, then a number made from the facts. `words()` writes that into `told`: keep it with the save, and give the same one to `scene()`. It counts places in the list, so add new strings at the end.

**Somebody new** gets a file and a place in `VOICES` in `index.ts`. Three ways for everything they can say, or the tests complain.

**Another language** needs its own stocks, `scenes.ts`, `you.ts` and `english.ts`. Nothing else knows any grammar.
