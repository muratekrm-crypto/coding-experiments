# Writing a case, a day, a find

A case is two files: `src/cases/c01/case.ts` with the logic and `strings/en/c01.json` with every word. The logic never contains a word the player reads; the strings are found by their names. All types with their comments are in `src/story/types.ts`. A larger example that uses every mechanic is in `src/story/sample/` with `tests/strings/story.json`.

## A complete small case

```ts
import type { Case, Day, FindLine } from '../types.ts';

export const x01: Case = {
  id: 'x01', day: 1, article: 'x01.umbrella', owner: 'pell',
  things: [{ id: 'x01.umbrella', parts: { canopy: { shows: ['inside'] } } }],
  facts: {
    'umbrella.chewed': 'x01.umbrella#handle',
    'umbrella.hairs': { src: 'x01.umbrella#inside', low: true },
    'pell.dog': { src: 'line:x01.pell.ask.marks', spoiledBy: ['umbrella.chewed'] },
    'pell.hairs': 'pell#trousers',
    'pell.address': 'slip:x01.pell#name',
    'quill.new': 'line:x01.quill.ask.marks',
    'quill.sneezes': 'line:x01.quill.show.pell.hairs',
  },
  claimants: [
    { who: 'quill', refused: [['quill.new', 'umbrella.chewed'], ['quill.sneezes', 'umbrella.hairs']] },
    { who: 'pell', released: [['pell.dog', 'umbrella.chewed'], ['pell.hairs', 'umbrella.hairs']] },
  ],
  traps: [{ who: 'pell', verdict: 'refused', fact: 'umbrella.chewed', say: 'x01.trap.teeth' }],
  hints: [{ id: 'who' }],
  news: [{ id: 'thanks', by: 'letter', when: q => q.with('x01.umbrella') === 'pell' }],
};

export const collar: FindLine = {
  thing: 'find.collar', day: 1,
  facts: { 'collar.plate': 'find.collar#plate', 'collar.hairs': 'find.collar#strap' },
  fields: { owner: { must: true, values: [{ value: 'pell', pairs: [['collar.plate', 'pell.address'], ['collar.hairs', 'pell.hairs']] }] } },
  hints: [{ id: 'owner' }],
};

export const dx1: Day = {
  id: 'dx1', n: 1, date: '1926-11-01', weather: 'rain',
  open: [{ put: 'find.collar', from: 'post' }],
  run: [{ case: 'x01' }],
  close: [{ clock: '18:00' }],
};
```

```json
{
  "x01.umbrella": {
    "tag": "Umbrella, black. Line 4, Sat 30 Oct.",
    "handle": "The handle has been chewed. Small teeth, and patient.",
    "inside": "Black silk, seven ribs, one bend.",
    "inside.low": "Short white hairs, a whole evening’s worth."
  },
  "x01.quill": {
    "slip": { "name": "Miss Quill", "article": "Umbrella", "where": "Line 4", "when": "Saturday", "marks": "None" },
    "hello": "I believe you have my umbrella. It’s raining, so I should like it now.",
    "ask": {
      "name": "Quill. Miss.",
      "article": "An umbrella. One holds it up.",
      "where": "On the 4. I left it on the seat to keep the seat.",
      "when": "Saturday. It was dry on Saturday, or I’d have noticed.",
      "marks": "None at all. It’s new."
    },
    "show": { "pell.hairs": "Is that dog? Please take it away. I come up in lumps." },
    "good": "Then I shall wait for a tram that stops nearer.",
    "weak": "“Refused.” I don’t follow that, but I’ve been refused in better places.",
    "wrong": "Thank you. …Has something been eating this?",
    "late": "Dear Sir, It turned up in the hall stand. It had been there since August. E. Quill.",
    "settled": "Oh, it’s his. It did look rather worn."
  },
  "x01.pell": {
    "slip": { "name": "H. Pell, 4 Mill Lane", "article": "Umbrella", "where": "The 4", "when": "Saturday night", "marks": "You’ll see" },
    "hello": "Evening. Umbrella, please, if there’s any of it left.",
    "ask": {
      "name": "Pell. Mill Lane, the one that barks.",
      "article": "An umbrella. It’s mostly for the dog.",
      "where": "On the 4. I had the dog in one hand and the fare in the other.",
      "when": "Saturday, after the show. She came third.",
      "marks": "She’s had the handle. She does it when I talk to people."
    },
    "good": "That’s Duchess all over. …She’s outside. She thinks you’re the vet.",
    "after": "She’ll be pleased. She’d only done the one end.",
    "weak": "“Released.” How did you know? …No, don’t tell me, she’ll want to come in.",
    "wrong": "No? She’ll have to start on another one.",
    "late": "Dear Sir, One umbrella received, and eaten. H. Pell."
  },
  "x01.trap.teeth": "HAS THE LADY BEEN SEEN TO CHEW?",
  "x01.topic.who": "The umbrella",
  "x01.hint.who": [
    "One of them says it is new. Is it?",
    "Look at the handle. Then open it, with the lamp low.",
    "The handle, and what Mr Pell says about his dog. Ask him before you show him."
  ],
  "x01.news.thanks": "Dear Sir, It has rained since Monday and we are both dry. H. Pell.",
  "find.collar": {
    "tag": "Collar, small. Swept up on Sun 31 Oct.",
    "plate": "DUCHESS. 4 MILL LANE.",
    "strap": "Red leather with short white hairs in the stitching.",
    "topic.owner": "The collar: whose",
    "hint.owner": ["Somebody has had it engraved.", "Who has written an address today?", "The plate, and the name on Mr Pell’s slip."]
  },
  "dx1.notyet": "REGISTER OPEN AT TODAY. OWNER?",
  "people": {
    "pell": {
      "name": "Mr Pell",
      "look.trousers": "Short white hairs up to the knee.",
      "shrug": ["Couldn’t say.", "Would it hurt a dog?", "I’d give that to somebody dry."],
      "own": ["I said that, yes. She heard me.", "Word for word. I’d no idea I was so dull."],
      "said": ["She’d have barked at that.", "I wouldn’t know. I only walk behind."],
      "no": "She’d only have it.", "keep": "I’m attached to it. So is she."
    },
    "quill": {
      "name": "Miss Quill",
      "look.gloves": "Dry gloves. She has been indoors since August.",
      "shrug": ["How should I know?", "Is it clean?", "I came about an umbrella."],
      "own": ["I know what I said. I was there.", "Kindly read it back to yourself."],
      "said": ["I never discuss other people’s umbrellas.", "Some people talk because it’s raining."],
      "no": "I couldn’t. Is it raining still?", "keep": "Certainly not. It’s mine."
    }
  }
}
```

A test reads these two blocks and plays them, so they are right as they stand. (The types import has another path in a real case: `../../story/types.ts`.)

**Enter it once:** strings file, case, day, find, people, shelf, phones all go into the lists in `src/story/content.ts`.
**Try it:** `node tools/text.mjs --case c01` to play, add `--tidy` to read along while it solves itself. `npm run lint` finds nearly every mistake there is. `npm test` must stay green.

## Facts and pairs

A **fact** is what one spot shows. It gets an id, `owner.what`, and one or more addresses:

| Address | What it is |
|---|---|
| `c01.teeth#gold` | a region of a thing, a paper, a tag |
| `c01.letter#*` | any region of it (for handwriting) |
| `sidney#mouth` | a region of a person |
| `slip:c01.sidney#marks` | a field of a claim slip |
| `line:c01.sidney.ask.marks` | something said (any line of that name); `.1` at the end: only its second line |
| `line:c03.letter` | the same for letters and the paper |
| `room#clock` | something in the room |
| `try:c05.hat@rook` | the thing on a person; `+band` at the end if the thing has that flag |

- `low: true`: it counts only if noted under a low lamp. In other light the note carries nothing and Registry says TOO MUCH LIGHT.
- Facts are global. Another case may use them as long as they can still be seen or were noted. Never define the same fact in two files.
- **Regions exist because they have a string**: `c01.teeth.gold` is a spot. On papers, words marked inside a text are spots too: `{end|and I}` in `c02.letter.p4` is `c02.letter#end`. Therefore call remarks that belong to a thing `find.tram.say.x`, not `find.tram.x`.

A **pair** is two facts, in any order. A side may be a list: any of these will do. `{ pair, as: 'aloud' }` gives the grounds a name. Every claimant needs two pairs or more. Good pairs join two different kinds of evidence: what somebody says and what a thing shows.

**You do not write:** the owner's pairs again as refusals of rivals. Whatever is accepted for RELEASED to the owner is accepted for REFUSED to every rival who has no RELEASED pairs of their own.

**A verdict is right if it has pairs.** A claimant with only `refused` pairs is wrongly released. Both lists, or `open: true`: neither verdict is wrong.

**Spoiled lines.** `spoiledBy` lists the facts that would let the speaker know the answer. If they have seen one of them (shown to anybody in the room, or tried on somebody) *before* they say the line, the line does not count for them: not for RELEASED to them, not for REFUSED to a rival. Against them it counts as before; the engine tells the two apart, one fact is enough. For a witness without a slip, spoiled is spoiled. Slips and things are never spoiled. What people merely hear others say does not count as seen; if it should, write a rule: `{ on: 'said:c01.nora.ask.marks', do: [{ fact: 'teeth.gold' }] }`.

**What Registry says**, in this order: a trap · YOU SHOWED THEM THAT · TOO MUCH LIGHT · grounds good, verdict odd · both bear, they do not meet · ground 1 (2) does not bear · neither. A note bears if one of its facts is in any pair of this claimant, for either verdict. Traps wait for the second query, unless they say `first: true`. Any remark can be replaced for one slip or one case: `c01.sidney.registry.light`, `c01.registry.none`. The kinds: filed, stands, spoiled, light, opposite, apart, ground1, ground2, none, letter, notall, allcorrect; in the register also value, pending, ditto.

**Traps** are for the one or two mistakes a clever player will make. `fact` (one of the two notes shows it) or `pair`; plus `who` and `verdict`. Not a pair that is accepted anywhere for the same verdict.

## Strings

`"c01.sidney": { "ask": { "marks": … } }` and `"c01.sidney.ask.marks": …` are the same. A list is several lines. After `ask`, `show`, `try`, `hand` and `waits` they come one at a time, and the last one again and again; `shrug`, `own`, `said`, `idle`, `no` and `keep` go round; everywhere else all lines come in a row.

| Name after `c01.sidney.` | When |
|---|---|
| `slip.name` `.article` `.where` `.when` `.marks` | on the slip. All five, always |
| `hello` | hands in the slip, at the hatch for the first time |
| `back` | comes back after having left |
| `ask.name` … `ask.marks` | the five questions. All five |
| `show.FACT` `show.THING` `show.ADDRESS` | is shown a note. The address wins over the fact, the fact over the thing; then `own` (their own words, spoken or on their slip), `said` (somebody else’s words), and last a `shrug` |
| `try.THING`, `try.THING+flag` | has it on |
| `good` `weak` `wrong` | after the verdict: filed · right without grounds · wrong. In `weak` they read the slip and do not follow |
| `good.NAME`, `good.FACT` | the same, if these grounds were given. Never let anybody quote a ground in plain `good` |
| `after` | the article has been handed over |
| `late` | the slip was filed late: the truth, as a letter or (with `late: 'visit'`) in person |
| `settled` | somebody else has got it |
| `waits` | does not take it yet |
| `idle` | the bell is rung while they stand there without an answer. Good for a person who has to wait; without it nothing is said |
| `give.THING` · `offer.THING` | takes a gift · their own no to this gift |
| `form9.THING` · `keep.THING` | signs · their own no to this request |
| `hand.THING` `hand.right` `hand.wrong` | is given a thing without a slip |
| `look.REGION` | a region of the person in this case only |

A name is looked for in the slip (`c01.sidney`), the case (`c01.PERSON`, for companions and second slips), the day (`d01.sidney`), then `people.sidney`. Every person has `people.ID.name`, `.shrug` (three or more), `.no` (to gifts), `.keep` (to Form 9), `.look.REGION`; whoever comes in person also has `.own` and `.said` (two or more each). These general lines are heard more often than any other. They must be as good as the best line of the case, and none may sound like a hint: play-testers read a dull one as "there is nothing here" and stop asking.

Things: `THING.REGION`, and `THING.REGION.low` for what the low lamp adds; `THING.on.PERSON` (`+flag`) for how it looks on somebody.
Case, find, day: `c01.topic.ID` (what the matter is) and `c01.hint.ID` (exactly three steps: look again · where · the two grounds), `c01.news.ID`, `c01.sent`, `d01.notyet`.
Typographic quotes, `…`, no straight ones. Dates with a weekday are checked against 1926; for another year write the year, or enter the beginning of the key in `years` of the book. A word that must stay secret until a flag is set goes into `forbidden` of the book.

## Claimants

The first in the list goes to the hatch, the others sit on the bench. In the order of the list, `when` brings somebody in later, at the moment it becomes true.

| You want | You write |
|---|---|
| a companion without a slip | `{ who: 'mother', claims: false }` |
| a second slip under another name | another entry: `{ id: 'halloway', who: 'mrsalbert', when: q => q.verdict('c12', 'albert') === 'refused', … }`; strings under `c12.halloway` |
| a different answer once something has happened | `asks: { marks: [{ if: q => q.said('c01.nora.hello'), say: 'c01.sidney.marks2' }] }` |
| a slip that asks for a correction | `request: true`. RELEASED grants it; nothing is handed over |
| frames already filled by somebody | `frames: ['c08.scale#dial', 'line:…']` |
| different articles in one case | `article: 'c06.b'` for each. One matter per article |
| not in front of him | `waits: q => q.here('silas') !== 'away'` and the line `waits` |
| leaves it here when released without grounds | `declines: true` |
| an old slip in the drawer | `old: true`, and a beat `{ slip: 'ID' }` that brings it out. No `ask`, no `hello`. Its person need not be here |
| a refused slip has to go into the drawer by hand | `letter: 'R'` |
| no third stamp | `stands: false`. Needs one pair of papers and things only |
| more than lines after a verdict | `scenes: { good: [ … ] }`. Then the person stays until a beat or the end of the case sends them away |

If nobody gets the article, it stays here, the owner's slip can be filed any later day, and the outcome is wrong until then. `sent: 7`: on the morning of day 7 the owner has it anyway (line `c03.sent`); the outcome stays wrong. **Later cases ask `q.with('c03.boot') === 'nora'` for who has it, and `q.outcome('c03')` for how well it was done.** Outcomes: open, good, weak, wrong, mended (was wrong, filed later).

**Without a slip:** `hand: { 'c16.ring': 'oriel', 'c16.pipe': null }`. Things go straight from the desk to people; null belongs to nobody here. When everything has gone, ALL CORRECT or NOT ALL CORRECT, never which one. A case with neither slip nor `hand` needs `until`.

## Rules and beats

A rule reacts to what the player does: `{ on: 'show:silas:boot.nail', do: [ … ] }`. The list of triggers is at `Rule` in types.ts. `if`, `once`, and `instead: true` to replace the usual answer. Without `instead` its beats come after it.

```
{ say: 'c01.nora.gasps' }  { arrive: 'nora', at: 'bench' }  { leave: 'nora' }  { put: 'c01.box' }  { take: 'c01.box', by: 'nora' }
{ set: 'nora.knows' }  { mark: 'c01.box', flag: 'broken' }  { fact: 'boot.nail', who: 'silas' }  { mood: 'caught' }  { act: 'taps', who: 'tom' }
{ if: q => q.used('c01').includes('teeth.gold'), then: [ … ], else: [ … ] }
```

The speaker is found in the key; otherwise add `who`. Nobody speaks who is not there: check with `q.here`. Conditions name facts, slips and flags as plain strings in quotes, so that the lint can check them.

## Everything else

- **Find.** Fields: owner, lostby, loston (`'11-05'`), lostat, damagedby. Values are ids, not words. `pending: q => …` with `wait`: accepted now, HELD OVER, files itself when it comes true. "Ditto" in lostby is noted, not checked, and never counts. Nothing in the register ever stands without grounds. `must: true`: the lamp stays on without it, so **one of its pairs must need only papers and things**, because people go home. One hint per field, with the field's name as its id.
- **Gift.** `gifts: [{ thing: 'shelf.scarf', to: 'tom', when }]`. Everybody else has their `no`.
- **Form 9.** `form9: [{ who, thing, because: ['fact', …] }]`: one note that shows one of these persuades. `because: null`: no reason needed.
- **Telephone.** `phones: [{ number: '31', who, when, do: [{ say: 'c01.hotel', by: 'phone' }] }]`. The first one whose `when` holds answers. `hints: true` marks the number that gives hints.
- **Hints.** One or more per case, for each question the player can be stuck at; `when` hides those that would tell too much. A solved case has none.
- **News.** `{ id, by: 'paper' | 'letter' | 'visit', after: 2, when: q => … }`: `after` days later or as soon as there is time. For a visit, `who`, and `do`/`end` for more than one line.
- **Day.** `open`, `run`, `close`. Next in `run` is the first item that has not been and whose `when` holds. A scene is `{ scene: 'tilda', when, do, until, end }`: it ends when everybody who came has left, or when the player goes on; `end` is played then; `until` keeps the player from going on.
- **What the tidy player does not guess** (opening a drawer that starts something): `tidy: [{ do: 'open', … }]` on the case or scene.

## Checklist

1. Can it be solved without showing anybody anything? Is there one pair that nothing can spoil?
2. Read each accepted pair aloud as a sentence: "He says …, but the … shows …". Would a sceptic accept it? Is there a third pair just as good that is missing?
3. Is every slip vague where the answer is? Slip fields are never spoiled.
4. Does `good` quote only what the player has shown? Otherwise `good.FACT`.
5. Show every fact to everybody in the case, and also what the others have said: who should have something to say? The rest shrug.
6. Low lamp: does the string without `.low` admit that there is nothing to see in this light?
7. What does each outcome change later? Refuse everybody once, and play on.
8. Three hint steps: the third gives both grounds in plain words.
9. `npm run lint`, `npm test`, `npx tsc --noEmit`. Then play it with `node tools/text.mjs --case c01`, once well and once badly.

## For the desk

```ts
const story = new Story(game, readSave(new Index(game), text), { strict: false }); // no save: null. strict (default): errors in the data throw
story.save.unplayed         // events still to be played after loading, or after opening the first day
const events = story.do(a)  // play them in order, stop at each 'line'; at each click: story.do({ do: 'next' })
file.write(story.save)      // openFile() in src/core/state.ts; after every action, also after each click
```

`next` with nothing unplayed means: next caller, please. Any other action drops what has not been played. `story.q` is what conditions see. `story.nextItem()`, `.canStamp(slip)`, `.canLeave(case)`, `.topics()`, `.present()` tell what is possible; `src/story/look.ts` puts everything in front of the clerk into words, for the transcript. An action that cannot be done gives `{ ev: 'nothing', why }` and changes nothing. `jump(game, 'd05', () => 'weak')` gives a game at that day or case.
