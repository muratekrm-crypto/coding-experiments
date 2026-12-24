# Pictures for blind readers

`engine.play.mjs` takes forty-two pictures of the engine, `engine.json` says what each of them shows. A new
agent who has seen neither gets the pictures in a folder of its own (copied there, nothing else in it) and
the letter below. Never the list, never the words before the pictures.

| When | Read right | Wrong or only half right |
|---|---|---|
| 24 December, first round of 1.07 | 36 of 42 | wrong: the cracked plug lead passed as healthy, the alternator as burnt instead of greasy, the sooty plug as rusty. Half right: the torn fuel pump ("leaks at its seam"), the fuse ("a bar in its place?"), the split hose ("sweating", no split seen) |
| 24 December, second round of 1.07 | 41 of 42 | the grease a dying alternator bearing throws out: the part lay with its back to the reader |

Counting isn't all: both readers were asked where the picture got in the way, and in the first round they had
something to say about three pictures in four. What the second one said is `docs/tasks/1.07b.md`.

## The letter

> # Forty-two photographs of an engine
>
> You have repaired old cars for thirty years. Somebody sends you photographs of an engine from the
> sixties or seventies: four cylinders, a carburettor, a distributor, a fan belt. Most were taken in the
> car, some show one part that has been taken out and laid on a cloth or on the floor. They are pictures
> of a handmade model of a car, so don't judge the workmanship: read them as you would read a photograph.
>
> The pictures are `<folder>/pictures/01.png` to `<folder>/pictures/42.png`. Look at every one of them with the Read tool, one
> at a time, in order. If you want to see something closer, cut it out and enlarge it with
> `python3 -I` and PIL, and look at that. Write nothing but your own notes, into `<folder>`.
>
> **Don't open anything else.** No other file, no folder, no source code. There is a list of what is
> really in the pictures, and the whole point is that you haven't seen it.
>
> For every picture write down, before you go on to the next:
>
> 1. **What part or place it shows.**
> 2. **What is wrong there**, in one sentence, the way you would tell its owner. Or "nothing wrong", if
>    you see nothing wrong. About one in six is a healthy part. Don't guess a fault only because one
>    is expected.
> 3. **How sure you are**, 0 to 100.
> 4. **What in the picture told you**, in a few words: colour, crack, soot, a drip, something missing.
> 5. If the picture itself gets in the way (too dark, too far, you can't tell what a coloured patch is
>    meant to be, something looks painted on or simply wrong): say exactly that, and what a real one
>    would look like.
>
> At the end, in your answer to me (not in a file):
>
> - the whole list, one line each: `NN | part | what is wrong | sure | what told you`
> - the pictures where the picture got in the way, and what would have to change
> - five things in all of them that look least like a real engine
>
> Nobody is helped by politeness. If a picture is a riddle to you, that is the most useful thing you
> can tell me.
