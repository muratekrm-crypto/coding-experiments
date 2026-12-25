# Words

What people say is in `src/content/words/`. `node tools/words.ts` plays ten visits with the real rules and prints them. Read it after every change; `all hayri` prints everything one person has, and `thin` prints what somebody says twice within six visits, over a hundred thrown games. That list is empty. Keep it that way.

| File | |
|---|---|
| `hayri.ts`, `fikret.ts`, `street.ts` | People with their own voice, by line id |
| `others.ts` | The other ten customers: only what they say when it matters |
| `common.ts` | Everybody else, and whatever a voice has nothing for |
| `noticed.ts` | What you notice yourself: a smell, a knock, a bolt that gives |
| `notes.ts` | What somebody has written down, such as Hayri Bey's week |
| `scenes.ts` | What the rules don't ask for: waiting, small talk, Sabri's chalk and raps, each with a note when it fits |
| `you.ts` | What you can ask and say yourself |
| `wit.ts`, `pick.ts` | How often anybody may wink, and which of many ways it will be |
| `english.ts`, `fill.ts` | All grammar: numbers, days, parts, and what goes into the slots |
| `noise.ts` | How a mouth makes a noise. Every visit a little differently, but never so that it could be another noise |

**One string is one thing to say.** ` | ` starts a second bubble. Never more than two, never more than fourteen words in one.

```ts
'hand.pays': [
  { if: { price: { min: 1 }, siftah: true, taught: false }, say: ['Am I the first today? … #custom'] },
  "They're quite flat. I keep them in the atlas. #joke",
  '(He lays the notes on the bench, one beside the other.) {price}.',
],
```

**Conditions** (`if`) ask for facts of the line (`src/sim/people/lines.ts`) or for `weather`, `siftah`, `lastSay`, `lastTea`, `lastSettled`, `own`, `back`, `moved`, `gap`, `event`, `far`, `first`, `taught` and `lamp`: a value, a list, `{ min, max }`, or `'known'`. Some of them push everything else aside where a group asks for them: `back: true` (they have come back about something), `moved: false` (no new number while haggling), `gap: true` (your price is more than three times theirs), `siftah: true` (the first money of the day) and `taught: false` (they haven't told you yet why it falls on the floor), `event: true` (the third number or a later one), `far: true` (they shake on far more than their last number), `first: true` (nothing else has been said about the car yet) and `lamp: 'last'` (they are at the car door already).

**Gestures.** What one sees with a line stands in brackets in front of it, or as `seen` for a whole group. It comes back as `seen`: show it, or play it. There may be nothing but the gesture. Then there are no bubbles, and the gesture is the answer: show it for as long as you would a sentence, and let nobody else talk into it. It is for people who are like that: Salih never answers "That was me" in any other way, and Perihan likes to let you wait. The others say something small. Give one to every line that would leave somebody lost without it.

**Slots** are `{fact.shape}`, such as `{part.the}` or `{price.brisk}`. A slot that can't be filled rules the string out, so give every case a string without it. Never write a pronoun for a part: `{part.it} {part.is}`.

**Tags** stand at the end. `#joke` is anything with a wink, a twist, an undercut, a comic picture, a dry last word. If you aren't sure whether it winks, it does. `#undercut` is "Statement. Tiny undercut." and `#tail` a comic afterthought at the end of a sentence: once a visit, and rare in the stock. `#best` has two chances where others have one. `#once` is heard once in three weeks. `#runner` is what somebody is supposed to say every time, such as "For luck.", and nobody has more than six with words in them. A gesture may be one too: nobody quotes a gesture. `#remark` is a number, a comma and something about it: once in a handshake. `#beats` is a plain sentence, a pause and a shorter one that quietly turns it. `#drove`, `#long`, `#cool` and `#sunny` are what a sentence takes for granted: that they have come in this car today and not on the hook, that it has been like that for days, what it is like outside. Without that it isn't said. `#custom` explains why the first money of the day goes on the floor: once in a game. `#wife`, `#baker` and the like (`MOTIFS` in `types.ts`) are what somebody keeps coming back to: once a visit, and the notebook not even that.

**The budget.** In one visit Hayri Bey winks three times at most, Fikret four times, everybody else twice between them, and whoever has come back about something once. Never two in a row. While you haggle some are kept back, so that there is one left for the door. So every case needs ways without `#joke` and without anything that is good once a visit; the tests say where one is missing. `node tools/words.ts budget` counts over a hundred thrown weeks.

**Not twice.** Nobody says the same thing again within eight of their own visits, if they have anything else, and the night after a visit still belongs to it. So count how often a line comes up. Whoever pays every time needs eight ways of paying, half of them without a wink. For gossip, for standing by and for notes there is another way out: once everything has been said, they say nothing. Two ways may not share a sentence, or it is heard twice all the same. Whoever has no voice of their own doesn't say either what another of them has said in the last three days, as long as there is anything else; `node tools/words.ts thin` counts both.

**Not all of one shape.** `#beats` belongs to Sabri Usta: one time in four that he turns up, counted over days and never twice in one. Every line of his with a ` | ` is one. Hayri Bey has one in forty, which is one or two in eight visits, and Fikret one in sixty. Where it hurts, Hayri Bey asks a question that is a little beside the point, and Fikret talks past it or stops in the middle of a sentence. The rest is supper, his glasses, something shouted, or a gesture (`sabri.plain`, `sabri.shouts`, `sabri.quiet`). Fikret has two commas in one breath at most every other time, so every line of his needs ways with one or none. A price is a number twice at most. From the third on something has to happen with it, or he keeps it to himself. But after two numbers of yours without an answer somebody speaks, or does something one can see. Hayri Bey and Fikret both have `asides` that lead nowhere. They need no point.

**Answers are not forms.** "The fan belt. Is that expensive?" is a template, and so is the price said back at the handshake. One answer in six may begin with the part, and one handshake in five may name the price; `FORMS` in `wit.ts` counts them. The others look at it and say nothing, answer the price and not the part, say what they had believed it was, are relieved, ask something about you, or nod too quickly.

**When it does it.** `{when}`, `{where}` and `{also}` come from `hayriSays` and `fikretSays`: he measures in crossings and streets, the other in fares and from the rank. `english.when` is for people without a voice. There are two of each, so that nobody answers with what they have just said, and none has more than five words, or a bubble runs over.

**The gap.** Asked for 950, "Eighty-five" could be eight hundred and fifty said short. So with `gap` the number says that it is all of it, or what it is not: "Eighty-five. Not eight-fifty. Eighty-five."

**What to write.** Say in one plain sentence what this person wants just then and would rather not say. It stands as a comment above the line. Then write what is left over of it in a garage: "Which one?" is a good line.

**A thank you doesn't know whether it is deserved.** Neither do you when you write one. It is the best sentence of the day if you were honest and a stone in the stomach if you weren't, and it has to be the same sentence. So nothing in it about honesty, trust or what you told them: something small and exact out of their week. "I gave the neighbour's girl a lift to her exam. She was early." Whoever quotes you ("You said it holds") needs `say: 'holds'`, because you may have said "good as new" about tape. The tests look for both.

**"That was me."** Ask what this person does with their hands when they hear it. Nobody praises you for it, and nobody forgives you aloud. `what: TOLD` is everything there was to own up to; `what: 'nothing'` is when there was nothing. No fact says whether their car is there, so don't point at it.

**Sabri Usta's own car** comes in on one morning only. He can't hear whether it is quiet, so he thanks you with what his palm and Melek told him. What he says at the door and afterwards is his; how he tells it and how he pays are still anybody's.

**What readers heard too often,** counted by the tests. Somebody falls asleep because the car is quiet: twice in the whole game. A car that "doesn't say a word": once. "It's so quiet": once a person, and never a stranger. "And that?" as an opening belongs to Fikret. A gesture begun and taken back (he feels for it, and leaves it in his pocket): twice. The short second sentence that undercuts the first is Hayri Bey's; Şeref and Fikret have some, and strangers none.

**Strangers** (`common.ts`) come up most often, so they must not sound like Hayri Bey. They are plain people in a hurry, with something else on their mind: one sentence, a comma, and off. "The car's good, thanks, I'm late for work." Nothing cute.

**Three mouths.** The part gets lost first, then the price and whose car it was. So `whom: null` is the story as the third one tells it. Let one thing in it be wrong and the rest recognisable: "By ten there was a cliff in it. We haven't got a cliff." Nobody brings news from themselves; `{from}` rules the string out where it would.

**What a machine says** comes from `noticed(what, { seed }, told, it)`, one short string, another one each time. It is felt before it is understood: what it smells of, what the hand feels, what has stopped being there. Never what is wrong, never the name of a part, never what you ought to do. `it` is whatever is in the way, and only `hidden` needs it. Add new strings at the end here too.

**A page in a notebook** is `page(rows, who)`, a line for each. `HANDS` in `notes.ts` is how somebody writes, and whoever has none writes like anybody. A morning like the one before is "The same", so that what was different stands out.

**Scenes.** Whatever a scene takes for granted that the game knows stands at the end of its row (`{ car: true }`, `{ degrees: { max: 10 } }`, `{ said: 'free' }`): a car to pat, a cold evening, tea on the table. The list of what can be asked for is `Around` in `types.ts`; it comes with `aboutOf()`, and a scene that doesn't fit isn't offered. `tests/day/said.test.ts` reads every scene of an evening against the shop as it stands there. What only the scene can know (a spanner in your hand, glass on the floor) is in the note.

Use `nextScene()` with every scene that would do, and it gives you the first there is room for, or null: then nobody says anything. `spent()` asks about a single one. For an evening, pass the one that fits the day first, and then `sabri.quiet`, `sabri.shouts` and `sabri.plain`, shuffled.

**When somebody comes in,** pass all the lines of `job.open` through `arrange()` first. Nobody always tells it in the same order.

**The red lamp** as one thing among others comes first, later, at the car door, or, one visit in three, not at all. Then `telling.also` has no bubbles. Go on with the next line, and don't show that anything is missing: whoever turns the key sees the lamp. A test or a guide mustn't count on it having been mentioned. Whoever came because of the lamp (`telling.lamp`), or has come back, always says so.

**Silence.** `words()` may return no bubbles. Mostly that is while haggling, when somebody stays where they are. Show none and don't fill the gap: leave the last number standing, hold for about a second, let `mood` go to the face and `tells` to the hand, and only then let the player move.

**Names.** For captions use `called()`: "Şeref, from the tea house" the first time, then "Şeref".

**Choosing.** What hasn't been on their mind today goes first, then what hasn't been heard longest, then what asks for the most, then a number made from the facts and the seed of the game, so that two people who start on the same day don't hear the same. `words()` writes that into `told`: keep it with the save, and give the same one to `scene()`. It counts places in the list, so add new strings at the end.

**Somebody new** gets a file and a place in `VOICES` in `index.ts`. Three ways for everything they can say, or the tests complain. Somebody who only needs a few words of their own goes into `others.ts`: three ways for each line they have there, and the common ones for the rest.

**Another language** needs its own stocks, `scenes.ts`, `you.ts` and `english.ts`. Nothing else knows any grammar.
