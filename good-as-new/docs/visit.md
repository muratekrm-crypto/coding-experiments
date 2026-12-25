# A whole visit, with your own hands

`src/world/scenes/shop/visit/`. The rules (`src/sim/job`) know what a visit is, the cast (`docs/cast.md`) plays the people, the papers (`docs/ui.md`) lie before you. Here is what a click means, which one paper lies there, and what comes after it. Nothing in here decides anything: it hands a `Command` to the game and waits for what the game says.

## What you do, and what comes of it

| You | Then |
|---|---|
| click on somebody, or lean towards them | three questions (`ui.ask`). Walk away and they put them away |
| take the pad off its nail, or `C` | the job card (`ui.verdict`). A finger over the car now says what a part is called, a click means it. Nothing says whether you are warm |
| tear it off | that is said. If they have to think about it they take your hand, and the numbers lie there once they have said theirs (`shakes`) |
| agree on a new part | it lies in its box on the cloth (`brings`), and is paid for when it goes in |
| click on what hangs on the nail | what was agreed (`ui.bill`) |
| slap the roof twice | the engine is started, both of you listen, then there are six things to say (`ui.say`) |
| go to the tin | what is in it (`ui.tin`) |
| pull the chain right down, with nobody expected any more | the evening, and the calendar: one leaf by hand, the others go by themselves |
| click on the notebook on the wing | what Hayri Bey has written down (`ui.theirs`). He looks the other way |
| nothing | after two minutes the clock goes on without you, so an evening always comes (`hours.ts`) |
| bends over it for a minute, and holds no pad | the key for the pad stands on Sabri's slate, once in a lifetime (`nail.ts`) |

## What holds everywhere

- **One paper at a time**, and none opens by itself unless somebody holds it out to you: a hand, a wish for the old part.
- **You see who you talk to.** One straightens up and looks at them (`glance.ts`); if they are more than two steps away, or the car hides them down to the chin (down to the belt while they haggle), they come over first; the paper lies on the other side. Until there is money in your hand they look at you.
- **Whoever is called over is watched coming.** One looks at them, and one's eyes go along until they stand there, unless one moves the mouse or walks (`glance.ts`). Round a car it takes them up to ten seconds, and nobody waits that long with their face to a roof.
- **A whole head, and the hands under it.** Beside the board and after it the face is a little above the middle (`Glance.beside`, `Glance.answers`), so that somebody small who stands an arm's length away is all there, and one sees them pay. Whoever goes isn't stared after.
- **Whoever is called comes, whatever they are at.** Two slaps reach somebody who has just set out for a walk as well: they turn round and come straight to your side (`a word with you` and `goes for a walk` in `scenes/visit.ts`). `tests/visit/called.test.ts` calls them at every moment and from both sides of the car, and wants their face as well: an ear is for engines (`any.listens`), and whoever hears you looks at you (`any.sees you`).
- **Nobody is talked to on the ear.** Whoever has just come over still has to turn round. The board and the two numbers wait until their face is to you, two seconds at most (`Other.isTurned`).
- **The key is seen.** Sabri sets out with it while one still has a chain before one's eyes. They go along with him (`key.ts`), unless one hangs on the chain just then, and end where one moves the mouse or walks.
- **Nobody says it to an empty shop.** Whoever is out for a walk hears the two slaps on the roof and comes in, and the sentences lie there when they stand beside you.
- **Nobody answers a number that hasn't been said yet.** A paper that somebody holds out waits until they have got round to it. So that this doesn't take long, only what belongs to the number is said between the card and the handshake (`belongs` in `src/story/mouth.ts`): whatever else is on their mind comes when hands have been shaken, and nobody else begins with anything of their own because you happened to look that way.
- **What was said is said, what was only held is held again.** `keep` writes down which paper lies there and what was pointed at, ticked and priced on it. `stand` lays it there again.

## The files

| | |
|---|---|
| `visiting.ts` | what a click means, and which paper it lays |
| `table.ts` | the one paper that lies there, and what a save knows of it |
| `giving.ts` | giving a car back: engine, listening, one sentence, and what comes of it |
| `seldom.ts`, `book.ts` | the old part, somebody who has come back, a thank-you, his notebook on the wing |
| `boxes.ts` | new parts in their boxes, and when they are paid for |
| `other.ts` | whoever you have to do with: where their face is, whether you see it, whether they have finished |
| `talk.ts` | what one may say just now, and the command for it. No picture, no paper: bots play through it |
| `papers.ts` | what stands on a paper, out of the state of the game |
| `pointing.ts` | what a finger is on: the first of all the pieces of a car on the way from the eye, seen or not by the light |
| `glance.ts`, `hours.ts`, `evening.ts` | where you look, what the clock does when you do nothing, and how a day ends |
| `src/app/shop-papers.ts` | the last line, and back to the title |

## Whoever builds the real thing

Three places are held by a slip of paper or by nothing much. Take the place of one, and nothing else changes: `visit.shakes(job)`, the handshake; `visit.brings(slot, grade)`, somebody brings a box; `visit.heard({ spoken, answers })`, somebody has said something and waits for a nod.

## Trying it

```
RENDER_FIRST=1 node tools/play.mjs tools/plays/shop/visit.mjs             the slice with a mouse, honestly, up to the last line
RENDER_FIRST=1 node tools/play.mjs tools/plays/shop/visit-crooked.mjs     a price that is too high, a battery that never leaves its box, and a week later
RENDER_FIRST=1 node tools/play.mjs tools/plays/shop/visit-saved.mjs       the page closed over every paper, and in the end nobody pays
CHAPTERS=<folder> FROM=hayri UNTIL=fikret node tools/play.mjs …           one chapter, from where the one before has ended
npm test -- tests/visit                                                   no picture
```

In `tests/visit`: `bots` play three ways of living through `talk.ts` and end with the same money as without it; `papers` closes the page in the middle of every paper; `pointing` puts a finger on every part a car shows; `roof` has you talk to somebody from everywhere to everywhere; `idle` does nothing at all, and still gets to the last line.
