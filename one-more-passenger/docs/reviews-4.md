# One More Passenger: critic 4 (The City, 50,000 to 1,000,000, and the ending)

## Verdict
**Recommended. 8.5/10. No refund.** The ending is the best thing I have seen in an incremental game. The city is ten real toys, not ten skins. It loses points because three districts do not teach their rule, one teaches a rule that is worse than ignoring it, and the last screen invites you to click a sign that does nothing.

No SERIOUS problem found: no crash, console error, lost save or dead end before the credits.

## What I played
- New save, about 11 game minutes by real input (first part blind, then with a script that times shoves). 2 to 32 aboard.
- `reach` to 44,000, then over 50,000 by real input.
- Entirely by scripted real input: Waterfront, Bazaar, Wedding Street, Campus, Bathhouse, Factory (50,000 to 415,000).
- Partly: Stadium 415,000 to 460,000 (3 of 10 folds). Ministry, Airport, High-Rise: about a minute or two each from their first bus. The rest skipped with `reach`.
- 992,000 to the last picture by real input, credits filmed once in full and twice in part.
- Broken on purpose: reload on the map, in 3 districts and at 7 points of the ending; mashing, wheel, drag off the window, 1024x768, 2560x1080, pause, 10 minutes idle, start over.

## Limits
- I cannot hear the game or judge real frame rate. The clock was stepped.
- First tries in every district were decided from pictures. After that my script read internal state for timing, so it shoves better than a person. For Ministry, Airport and Stadium I only understood the rule after looking at state.
- Pay figures below are single 45 to 65 s runs per method (Campus: two saves). Treat them as size, not precision.
- **I never got a jam**, in about 300 badly timed shoves over six districts. Untested, including reload in a jam.
- Some of my runs were spoiled by my own scripts (two running at once; the map left open; pointer moves blocked after a reload). I threw those out and repeated the ones used here.

## Great
- **The ending.** Everybody is in, the counter says 1 still outside, and it is the driver. You shove him in, 1,000,000 lands, the camera dives through the crowd to his face: "It is quite roomy, actually." Then somebody wants to get off. `s/F1.jpg`, `s/E2.jpg`, `s/F3.jpg`
- Credits walk back through all ten districts with a million people in the street, and with jokes. Holding the mouse or Space hurries them. `s/G1.jpg`, `s/H1.jpg`
- Buildings with faces being stuffed through a door. The tower folding floor by floor is the best toy. `s/AD1.jpg`
- "Still outside" plus "on board" is exactly 1,000,000 whenever both have stopped rolling (checked at 185,000, 415,000, 809,999, 999,999).
- A burst is cheap and funny: 211,563 to 206,828, "The others have not noticed." `s/T1.jpg`
- A named goal is always close (Both shores, Half the city, The last lights, All but one).
- Very robust: every reload came back at the same count, in every part of the ending too.

## Problems

### SERIOUS
None.

### MEDIUM
1. **The last screen's "ONE MORE?" sign does nothing.** It is the brightest thing on screen and reads as the button for another round. Click, 3 s hold, Enter, Space, a shove at the bus: no reaction. The glove and pause button are gone too. The only way on is Esc, which nothing says. Confirmed 8+ times, also on the real clock. A player clicks for a while, then thinks it hung. `s/H2.jpg`, `s/AF.jpg`
2. **Campus says "Tap softly. Shh." and tapping pays half.** Tapping 5,429 and 5,673 against 14,090 and 11,151 for the ordinary shove (0.3 s hold on the breath out), which did not wake anybody. Very short taps never score a perfect. The player who obeys is punished. `s/o4.jpg`, `s/o12.jpg`
3. **Ministry: "Stamp on the beat" does not say where.** You must click the building itself. Click where you have shoved for two hours and it is a shove that spends your stamps. I made dozens of presses and thought the rule was broken. Done right it pays about double (8,531 against 4,706). `s/z3.jpg` (wrong), `s/z4.jpg` (right)
4. **High-Rise hint is cut off.** "Fold it. Then shove..." prints over "Block A 1/4" and runs under the big counter, at 1280x720 and 1920x1080. It also comes only after several shoves, when the tower is already lying down. The best rule in the game is the one you cannot read. `s/AC1.jpg`
5. **Stadium: "Ride the wave" does not say to let it go round more than once.** I let go at the first crest: 463 people. Two rounds 2,392, three 4,726, four 7,690. Misread, 45,000 people took 7 game minutes, and the district has 150,000. It becomes the one chore. `s/x1.jpg`, `s/v3.jpg`
6. **Airport: "Follow their breath" is hard to see.** The plane breathes against the bus and its own breathing is very faint, while the bus door still shows the old rhythm. The normal shove collapses to 2,127, mashing gives 16,886, the rule 30,729. A newcomer learns to mash. `s/B.jpg`, `s/A2.jpg`

### SMALL
- Shop goes quiet: the `reach` player bought 77 parts up to 50,000 (109 min) and 17 from there to the end (63 min). Tags sit at "4 trips" to "7 trips" for long. `s/key2.jpg`
- High-Rise: folding first paid no more over 50 s than ordinary shoving (10,174 against 12,007). Fun, but not needed. My script may fold badly.
- Factory: mashing beat timed shoves (9,798 against 6,243). It fits the rule, but the skill you learned is worthless there.
- In a burst the counter drops to 185,000 for about two seconds, then jumps to 206,828. Looks like a far bigger loss than it is. `s/T1.jpg`
- Credits card "BURSTS 0, all of them on purpose" misses when you never burst. `s/R1.jpg`
- Credits said 2 h 52 min on a run whose own clock was past 3 h. Probably stops at 999,999; the pause card does not. `s/R1.jpg`
- The line that turns the ending is in Turkish ("İnecek var!", somebody is getting off), small, about 3 seconds, while the speech around it is English. Without Turkish you miss why everybody pours out, unless the game taught it earlier in a part I skipped. `s/c2.jpg`, `s/F3.jpg`
- Left alone at 995,000, helpers finished the last 5,000 in under 10 minutes. The run-up to the finale can happen without you.

## The ten districts
Pay = people gained in about 45 s (Stadium 60, High-Rise 50): mashing / ordinary timed shove / the district's rule.

| District | Rule understood? | Fun? | Pay |
|---|---|---|---|
| Waterfront | Yes, from the hint, few tries | Good start | 7,796 / 9,510 / 11,115 |
| Bazaar | Mostly; shove, then a quick second | Fine; 9 short buses, a bit long | 7,446 / 8,844 / 9,168 |
| Wedding Street | Yes; keep the rhythm, the band grows | Yes, over quickly | 8,105 / 17,212 / same as timed |
| Campus | Yes, but the rule is bad advice | Very funny, badly paid | 11,630 / 14,090 / 5,429 |
| Bathhouse | Yes, from "Hold until they fill" | Yes, clear and different | 6,269 / 5,656 / 16,834 |
| Factory | Yes; mash, then the whistle | Yes, loud relief | 9,798 / 6,243 / same as mashing |
| Stadium | Half; let go one wave too soon | Great once understood, a chore before | 4,976 / 8,723 / 20,550 |
| Ministry | No, needed experiments | Good joke, bad teaching | 1,513 / 4,706 / 8,531 |
| Airport | No, needed internal state | Weakest, hard to see | 16,886 / 2,127 / 30,729 |
| High-Rise | Yes, once I could read the hint | Best toy | 9,353 / 12,007 / 10,174 |

## What chat would say (opinion)
"IT'S THE DRIVER", "quite roomy LMAO", "oh no, they are ALL getting off", then "click the sign", "click it", "is it frozen?"

## Opinion on pace
50,000 to the end took the quick player 63 minutes. That is right for ten toys. The scale does feel absurd, best when the camera pulls back and the bus is a hill above the city.
