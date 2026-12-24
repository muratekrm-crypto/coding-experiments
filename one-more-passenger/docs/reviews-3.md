# Review: ONE MORE PASSENGER, build up to 50,000

## Verdict
**Recommended. 8.5/10. No refund.** No SERIOUS problem found. The turn at 2,000 is a real surprise and the crowd looks
enormous. What holds it back: three places where the game shows a control and then silently ignores it, a crowd texture
that smears next to big bubbles, and few new ideas between about 14,000 and 50,000.

## What I played, and limits
- Real mouse and keyboard only, from a new save to 14,649 people: 3 h 52 min of game time, about 95 min of it after 2,000.
  About 14 min of it was my script stuck at 111, and a shop-key bug of mine slowed the stretch before 2,000.
- After that, jumps with the page's test hook `reach`, then real input again from: 10,000 (several restarts), 14,000,
  20,000 (two), 30,000 (seconds only) and 40,000 (about 5.5 min; best 46,797). I did NOT reach 50,000 by real input; the hook did.
- A script moved the mouse. It read internal state to time pushes on the breath and to choose when to go, dive and buy.
  It is a clumsy player: too greedy early (many bursts), and it never used the third level by itself. **My times are slower
  than a good human's; do not use them as balance figures.** The hook's own player is quicker.
- I read internal state for some findings (which bus is open, phase). Item effects were not checked one by one.
- Not judged: sound (cannot hear) and real frame rate (no GPU, stepped clock). Odd buying order only via key mashing.
- "Measured" = numbers or pictures. "Opinion" = what I think a player feels.

## What is great (opinion, with pictures)
- First seconds: push, POP, "Wait for the exhale." Clear at once (01_first).
- Air bubbles from about 100: grab, drag to the door, PFFFT, money, BRAVO (10_airslow).
- 2,000: night, spotlight, a window opens in the crowd, "SMALL WORLD!", a bus inside your bus (19_go). It lands.
- The dive through the window (23_dive), the first fold into a parcel (25_fold), the parcel arriving outside (26_up).
  Arrow and short lines teach dive / shove / leave / surface one at a time. Click or mouse wheel both travel.
- A chain burst: inner bus bursts, you are thrown out of the window into the outer burst (44_chain). Best moment in the game.
- Third level has its own look and a sign for each bus above it (38c).
- 10,000 to 40,000: the crowd forms giant faces, each pixel a person (32end, 45_40000).
- While you are inside, the outer bus warns "COME OUT!" and then leaves by itself instead of punishing you (27_idle_inside).

## SERIOUS
None found.

## MEDIUM
1. **At 2,000 the glowing button cannot be clicked.** The sign says "THERE IS A STREET IN HERE" and a gold button glows in
   the crowd, but click, hold, drag and wheel on it do nothing; the street opens only after GO. Reproduce: reach 2,000, do not
   leave, click the button. Two different saves. Pictures 47_call, 47_after, 16_open. Feels: "the big secret is broken", until
   they happen to leave.
2. **GO inside does nothing, without a sign, until you have pushed once yourself.** On arrival the bus fills to 38% alone;
   Enter and the cord are ignored and nothing moves. Once, after Enter, a passenger said "Ding. We wait for you.", but the same
   line also comes without GO; after the cord there was nothing. (There may be a sound; I cannot hear.) One push (43%) and GO works. Seen at 135 people (six tries)
   and 808 people (key and cord). Picture 36_gorefused. Feels: a dead button.
3. **The third level is visible before it can be entered, and a click there shoves instead.** From 11,000 a small window hangs
   in the inner bus, but it only works once that bus is roughly half full (worked at 54%, not at 38-43%). Nothing says so. Clicked
   twice in different trips: a passenger was pushed instead, and the big hand then covers the window. Pictures 34a, 34_dive3,
   37_third. Feels: decoration, so many will miss the third level. The line "There is a stop here, too" comes only once it is open.
4. **The crowd smears beside big bubbles and under the roof.** Heads turn into long streaks and vertical bars like a graphics
   fault. Seen at about 11,000 (my own save), 20,853 and 33,000-37,000. Local and short, but it sits next
   to the thing you are grabbing. Also a scrambled left side after a very big push at 24,502. Around parcels heads are stretched
   too. Pictures 46z, 46_zoom, 46B, 31_zoom. No tearing seen at 111 people.
5. **Few new ideas from about 14,000 to 50,000.** Measured with the hook player: helper at about 14,000; after that only items
   (tube, wax, origami, cousin...), no new action that I saw, for about 17 game minutes. I sampled this
   stretch (about 11 min of my own play), so I may have missed something.
   My run also had long flat stretches with no new record: 9 min after 12,450, and about 14 min just after 2,000 (my clumsy player
   is partly to blame). Opinion: the loop stays pleasant, but repeats.
## SMALL
- The shop never ran empty but is often half empty: two items on four hooks at 111-134 people and again at 1,235-1,469
  (10_airslow, 13), two or three at 4,000-6,000. How long this lasts for a human I cannot say: my script was stuck for about
  14 min at 111 (it did not know the air bubble) and pressed a wrong shop key between about 6,800 and 8,000 s.
- Greedy play earns too little: 7 bursts in a row at about 60 people brought roughly 280 each against prices of 1,600 and up,
  so a player who never leaves early can sit still for minutes.
- "NOT TODAY!" (the rescue banner) lies on top of a full burst (48_50k): mixed message. Seen once.
- Shouting faces cover the count and the number plate inside when the outer bus is tight (34b, 38c).
- "272 IN HERE" with 8 heads visible; each stands for 34 and nothing explains it (23in).
- Speech bubbles overlap each other (46B, 46C, 40_14k).

## Tried to break it: held
Reload during a dive, on the way up, during arrival, in the third level, after GO: nothing lost (8 of 8 exact in the clean test).
120 mashed keys, 40 wheel spins, dragging off the window, resizing during a dive, 1024x768, 2560x1080, pause (clock stands still),
6 min idle inside, 2 min of helper working alone. No page errors, no stuck state. Quick swipes work at the door and on bubbles.

## Best five pictures
45_40000.jpg, 32end.jpg, 19_go.jpg, 44_chain.jpg, 38c.jpg
