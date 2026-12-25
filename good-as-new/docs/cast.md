# Words become people

The director (`docs/story.md`) says in words who does what, where, and what is said. The cast (`src/world/scenes/cast.ts`) has it done by somebody with a body, in the shop you stand in. It adds nothing to the story and leaves nothing out. **A new scene needs no line of code here**, only a row in `acts.ts` that says which movement its act is made of.

## How an act is played

`act('fiddles watch', 10, '{who} winds his watch …')`: *like* `fiddles`, *how* `watch`.

1. **Whoever is at something finishes it**, or as much of it as one can't leave in the air. Then they put down what they don't need any more and take what they do.
2. **They go there.** Places are in `content/story/places.ts`; what a seat, a shelf or a wing at such a place is called stands in `cast/reach.ts`. `you` is an arm's length from you, on the side they come from, where they hide nobody else from you; whoever is there already stays, unless another place is half a metre better (`withYou` in `cast/spots.ts`).
3. **They do it**, with its thing in hand. `cast/movement.ts` turns the words into a movement of `src/world/people/clips` (its README says how to write one). What one does *before* one goes (startled, caught, stepping back) comes before the way.
4. **Eyes**: what the act `looks` at, now and then whoever speaks or walks about, and their own things (`cast/eyes.ts`). Nobody looks at what is broken unless the scene says so in as many words.
5. **What they say** waits until they are there, unless it is `loud`. What is said behind a hand waits for the hand, and afterwards they step back from your face. Every sentence is on paper, clear of all faces.

The director counts seconds, a body takes as long as it takes. So the only thing it is ever told is *not yet* (`cast/patience.ts`): as long as somebody walks, or is in the middle of a gesture, or of a word, the step isn't done.

## Who is in whose way

`src/world/people/walk.ts`. They plan round furniture, cars, open doors and each other, and round you if you stand still. From the moment a car sets out for the bay the bay counts as taken: it brakes for you, and for nobody else. If the only way is through somebody, they ask with their eyebrows: whoever can, makes room, and goes back afterwards; if nobody can, they go past shoulder to shoulder, or round the other side. Whoever doesn't get a step further for nine seconds does what they came for from where they are. Nobody waits for ever, and no scene does.

Where a car drives is a lane (`cast/lanes.ts`): its way in, its way out, and whatever a truck has on its hook. Nobody chooses a place in the lane of a car that is about to come or go, as long as there is another, and whoever stands there steps aside with his eyes on it. His own car only counts once it rolls: Hayri stands before his on the first morning, and he should. A car that stands doesn't set off while somebody is right before it, for four seconds at most (`isBefore` in `shop/traffic.ts`). Whoever pushes it, gets in or sits in it is no obstacle.

You are a small car yourself (`cast/passing.ts`). Hold a key down, and whoever is within 1.35 m on that line, with his feet or his face, goes out of it at once and in quick steps, to one side or ahead of you, and does there whatever his hands were doing; only pushing, sitting down and getting in or out are finished first. Whoever comes to you doesn't choose a place that shuts you in: with him there you still get to the gate and to the back of the shop, and it isn't much farther. A head that is bent forward stops you as well as a body, so that you never see one from the inside.

## Where they come from

Whoever is here before a shutter goes up has been here all along. Everybody else comes in through the street, or out of their own door over there, or gets out of the car they came in, and goes the same way. No car leaves without the one it belongs to. The first three are fetched beside the title, all others when they are first asked for, and nobody is drawn for the first time in the middle of a step.

## In a save

`keep` and `stand`: the director, where everybody is, what they are at, for how long, and with what in their hands. A sentence that was being said is said once more from its last pause. Which leg somebody stands on, and where in a step they were, isn't kept.

## To look at it

| | |
|---|---|
| `bench/cast.html` | the first morning, as in the game |
| `node tests/cast/tape.ts honest 1` | a player in words (`honest`, `crooked`, `careless`, and a seed) lives the whole slice, and everything they do is written down |
| `bench/cast.html?tape=honest-1&scene=thirteen&fast=4` | that game in the real shop, seen from where they stood. The list on the left begins at any scene, 1 to 8 is how fast, 0 stands still, M lets you walk about in it |
| `node tools/play.mjs bench/cast.play.mjs --query "tape=honest-1&scenes=thirteen\|a drip&every=2&to=22"` | strips of scenes |
| `node tools/play.mjs tools/plays/shop/day.mjs` | the first morning by mouse and keys, saved and loaded three times |

`npm test -- tests/cast` plays without a picture. `lives` has three tempers live the slice and measures every pose of everybody: feet that slide or sink, somebody in a wall, a bench, a car, in you or in somebody else, somebody who appears, vanishes or never arrives, a sentence nobody gets to say. `gaps` has you get up and walk through every narrow place while somebody stands in it, holds something out, points, pays or talks, on an empty stage and in moments of a life: a second on two metres is the most anybody costs you, one and a half round the nose of the car. `acts` has every act done in every place a scene, a habit or a talk asks for it. `save` stops in the middle of twenty moments.

## What you can ask of them

`cast` is the part of that name: `shop.part('cast')`, there as soon as `shop.soon` is.

- **You speak to somebody.** `cast.does({ type: 'you.asks', who })` for a look and a nod; a click on a person does the same. For a question of the rules dispatch it: the line of `job.asked` goes to the mouth of whoever has it by itself, and he looks at you before the first word. *Not there yet:* he doesn't stop when you walk off, he finishes his sentence. The place for it is `#concerns` in `src/story/director.ts`, at `you.leaves`; what is said is `story.mouth.now`, what still comes is `story.mouth.turns`.
- **Somebody sits at the wheel.** `cast.asks(car, 'start' | 'stop')`. False means that nobody sits there, and then the key is yours. He does it at once; no movement goes with it yet.
- **Somebody holds something out to you.** A step whose `until` is `{ any: [{ on: 'you.takes', is: { what } }, { on: 'you.refuses' }, { after: 40 }] }`, as in `the lid` in `scenes/visit.ts`; say it with `cast.does({ type: 'you.takes', what })` or `cast.does({ type: 'you.refuses' })`. He keeps his hand out as long as the step goes on. The hand that shakes a hand is 1.26's.

## When you write a scene

- The seconds of an act are the least it takes. Where a movement goes round and round (`fiddles`, a hat brim) they say how often.
- Give two people two places. `your side` and `his wing` are on two sides of the car, `gate` has room for two.
- While something is loud somebody can cross the shop without being heard. Otherwise the way costs three to six seconds of silence, which is good before a big sentence and bad in the middle of one.
- `car.kerb` and `car.apron` belong to cars that drive in. Nobody is sent there; a test sees to it.
- An act that is `like` something nobody can do yet doesn't break anything: they stand there and say it.
