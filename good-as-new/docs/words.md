# Words

What people say is in `src/content/words/`. `node tools/words.ts` plays ten visits with the real rules and prints them. Read it after every change; `all hayri` prints everything one person has.

| File | |
|---|---|
| `hayri.ts`, `fikret.ts`, `street.ts` | People with their own voice, by line id |
| `common.ts` | Everybody else, and whatever a voice has nothing for |
| `scenes.ts` | What the rules don't ask for: waiting, small talk, Sabri's chalk and raps, each with a note when it fits |
| `you.ts` | What you can ask and say yourself |
| `english.ts`, `fill.ts` | All grammar: numbers, days, parts, and what goes into the slots |
| `noise.ts` | How a mouth makes a noise |

**One string is one thing to say.** ` | ` starts a second bubble. Never more than two, never more than fourteen words in one.

```ts
'hand.pays': [
  { if: { price: { min: 1 }, siftah: true }, say: ['First money of the day? …'] },
  "They're quite flat. I keep them in the atlas. #joke",
],
```

**Conditions** (`if`) ask for facts of the line (`src/sim/people/lines.ts`) or for `weather`, `siftah`, `lastSay`, `lastTea`, `own`, `back` and `moved`: a value, a list, `{ min, max }`, or `'known'`. For somebody who has come back about something, or whose number hasn't moved, only groups with `back: true` or `moved: false` count, if there are any.

**Slots** are `{fact.shape}`, such as `{part.the}` or `{price.brisk}`. A slot that can't be filled rules the string out, so give every case a string without it. Never write a pronoun for a part: `{part.it} {part.is}`.

**Tags** stand at the end. `#joke` is anything with a wink: a third of what anybody says has to do without, and after two in a row a plain line goes first. `#once` is heard once in three weeks. `#wife`, `#baker` and the like (`MOTIFS` in `types.ts`) are what somebody keeps coming back to: once a day, if there is anything else to say. Before you play a scene, ask `spent()`.

**Silence.** `words()` may return no bubbles, mostly while haggling, when somebody stays where they are. Show none and don't fill the gap: leave the last number standing, hold for about a second, let `mood` go to the face and `tells` to the hand, and only then let the player move.

**Names.** For captions use `called()`: "Şeref, from the tea house" the first time, then "Şeref".

**Choosing.** What hasn't been on their mind today goes first, then what hasn't been heard longest, then what asks for the most, then a number made from the facts. `words()` writes that into `told`: keep it with the save, and give the same one to `scene()`. It counts places in the list, so add new strings at the end.

**Somebody new** gets a file and a place in `VOICES` in `index.ts`. Three ways for everything they can say, or the tests complain.

**Another language** needs its own stocks, `scenes.ts`, `you.ts` and `english.ts`. Nothing else knows any grammar.
