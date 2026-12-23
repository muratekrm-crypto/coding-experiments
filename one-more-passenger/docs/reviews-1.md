# One More Passenger, part 1 (about 10 to 100 passengers): review

**Verdict: Recommended. 7.5 / 10. I would not refund it.** I found no SERIOUS problem. What keeps it off 9: a flat stretch in the middle, one gesture repeated for 45 trips, and layouts that get cut off or covered once the bus is big.

## What I played
- Main save: 48 game minutes, 51 trips, 7+ bursts, record 119. It first passed 100 at about minute 39.
- Second save at 1280x720: keyboard, pause menu, reloads, odd drags, 60 s hold, mashing, start over. Also one short run with the clock running normally.
- No time jumps by `__omp` actions. No console errors, warnings or crashes in any session.

## Limits of this review (read before trusting the numbers)
- After about 26 s of play I printed the whole `h.state()` once. It holds internal names (strain, breath, offers), so from then on I was not a pure "knows nothing" player. The first-minute judgement rests on the pictures from before that.
- From then on a script timed the shoves from the state's breath value, so it hit almost only perfect shoves (716 perfect, 73 good). A person will earn less, so the pacing times are probably a best case.
- My script kept the mouse on one spot, and that caused a stall of about 5 minutes right after passing 100 (M2).
- Buying order was mine: mostly the dearest affordable part, with some preferences. Another order may shorten the flat stretch.
- Sound not judged. Frame rate and flicker cannot be judged here (no GPU).

## Great
- **First minute.** "Hold." / "Let go." with an arrow, then "Pull the cord.", then "Buy a part.", each when it is needed. No text wall. `s/a3.jpg`, `s/mR.jpg`
- **Shoving is funny by itself.** Flat palm, squashed cheeks, a waving hand, a burst star, the whole bus wincing. `s/mb.jpg`
- **Failure is the best joke.** The bus pops, people and simit fly, the driver sits on half a cab: "One too many. It happens." The bus is whole again in about 3 s and you keep your money. `s/o1.jpg`
- **Danger is readable without a meter**: sky goes orange, roof bends, faces panic, GO! shakes, the driver begs. `s/u20a.jpg`
- **Upgrades change the picture**, not just a number: roof riders, running board, chimney hatch, second hand, megaphone ("NOT TODAY!"). `s/K3.jpg`
- **Timing matters.** After 100, timed trips earned 60-62 coins/s in two runs; mashing gave 4-18/s in five runs and 58-101/s in three. So mashing is unreliable, not useless.
- **One art style everywhere**, pause menu included. It does not look like stock or generated art.
- **Sturdy.** Reloading while holding, driving, bursting and late in the game lost nothing. Bad save text is refused politely. Space, Enter, 1-4, M, Esc and Tab cover what I tried.

## Problems

### SERIOUS
None confirmed.

### MEDIUM
**M1. Flat middle: about 14 minutes from 28 to 43 passengers.**
Best load per trip: 28 at 4:12, 29 at 7:38, 36 at 11:07, 41 at 13:43, 43 at 17:54. From 13:43 to 17:54 it moved by two. Then the running board took it from 43 to 57 in one trip. Parts bought in the gap mostly pay more or lengthen the bus slightly, so trips look alike.
Reproduce: play normally from minute 4 to 18. Pictures: `s/mv.jpg` (minutes 11-14), `s/mw.jpg`. Depends partly on my buying order.

**M2. Pressing on the bus silently does nothing, and the working area shrinks as the bus grows.**
The open hand is still drawn, but a press gives no shove, wobble or line. Early on, pressing up to x=960 worked (door at x=640). Late, with the door at x=165, x=330 worked and x=420 did not; with the door at x=378, 560 worked and 620-960 did not. A spot that worked for 40 minutes goes dead because the bus grew under the cursor. My script lost about 5 minutes to it; a person would move the hand after a few tries, so not SERIOUS. Space always works.
Reproduce: 100+ aboard, press at 420,560. Seen in two trips, 14 dead shoves in a row in one. Pictures: `s/L0.jpg`, `s/DP.jpg`

**M3. One gesture, one rhythm, for 45 trips.**
A well-timed shove takes about 2.5 s, a full trip 40-60 s, nearly all of it "hold, wait for the breath, let go". New passenger kinds and parts change pay and pictures more than what your hand does. The real decision is "one more or GO?", and "stop when the sky is orange" answers it nearly every time. I felt it from about minute 12. The megaphone is the first new verb, and I got it around minute 33.

**M4. The shop covers the bus late in the game.**
At 16:9 the shelf hides the lower middle of the bus: a wheel, the ROOM FOR ONE MORE sign, sometimes the bottom row of faces. Running-board riders cover more of the sign. The most important picture in the game is partly behind a menu.
Reproduce: 70+ aboard at 1920x1080 or 1280x720. Pictures: `s/u44b.jpg`, `s/Z1.jpg`. Fine at 1024x768 (`s/Z2.jpg`).

**M5. The biggest praise word is cut off.**
"OH, STOP IT!" loses the left part of its O at the screen edge. Seen in three separate trips, at 28, 61 and 90 aboard. It is the reward for playing well and it looks like a mistake.
Reproduce: long run of perfect shoves, mouse at 420,560, 1920x1080. Pictures: `s/u2a.jpg`, `s/mx.jpg` (top right), `s/mI.jpg` (bottom right)

**M6. The second line on the price tags is cut and tiny.**
The row under the price (little buses, "x11", or the old price struck out) is sliced by the tag's lower edge. At 1280x720 it is a few pixels high. It also happens at 1024x768 with free space below, so it is the tag, not the screen. I also saw no explanation that the little buses mean "trips until you can pay".
Reproduce: open the shop at any size. Picture: `s/crop3.jpg` (rows 1-3)

**M7. Discounts are not explained, and get extreme.**
Prices fall on some trips and go back to full after a purchase. The driver says "Fine. For you, cheaper." and a CHEAPER! banner shows, but not why, or that buying resets it. After 100, a part went 8,000 > 4,800 > 2,400 > 1,600 while I bought nothing. The rule looks like "wait and it gets cheaper", which rewards not shopping. The rule is my guess from prices; the prices are what I saw.
Pictures: `s/mI.jpg`, `s/J0.jpg`, `s/DP.jpg`

### SMALL
- **S1.** Swinging price tags overlap and hide a digit ("2,660" under "2,170"). `s/crop3.jpg` row 3, `s/DP.jpg`
- **S2.** When the bus bulges, roof riders are cut by the top of the screen and the pay cloud covers others. `s/u20a.jpg`
- **S3.** The rolling counter is hard to read in stills right after a shove (old and new digits together). Probably fine in motion. `s/mx.jpg`
- **S4.** "Print dots" off still leaves nearly all the dots; only the paper grain seems to go. Compared twice. `s/Tc.jpg` (left on, right off)
- **S5.** Holding for 60 s does nothing: no strain, no joke, no arm getting tired. A missed gag. `s/mE.jpg`
- **S6.** The big hand covers what is under it: the shop icon and price you point at, menu buttons, faces late in the game. `s/crop2.jpg`, `s/D2.jpg`
- **S7.** Letting go of a person over the driver's cab, the sky or the shop still shoves them in through the door. Forgiving, but it reads as the game ignoring you. `s/mG.jpg`
- **S8.** With 100 aboard, faces near the door are small and heads overlap into a texture. Acceptable as the joke, but single characters stop mattering. `s/ST1.jpg`

## Answers
- **First minute clear without reading?** Nearly: it takes two words, and the arrow does the rest.
- **Shoving satisfying?** Yes, the best thing here together with the burst.
- **Real decisions?** One good one (go or one more), one light one (which part). Not enough for 40 minutes.
- **Failure readable and funny?** Yes to both, and cheap enough to laugh at.
- **Do upgrades excite?** Those that add bodies or hands, yes. Another hand's width, bought eight times, no.
- **Dead time?** The ride and arrival take 4-5 s every trip. Fine at first, noticeable by trip 30.
- **A still?** Very strong up to about 60 aboard, crowded but recognisable after.

All picture paths are under `/tmp/critic1/`.
