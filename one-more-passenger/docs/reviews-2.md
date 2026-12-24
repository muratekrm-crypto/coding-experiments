# One More Passenger: strict review of the 100 to 2,000 stretch

**Verdict: 6.5/10. Not recommended yet; yes once the smearing crowd is fixed. I would not refund.**
The joke, the drawing and the shove-and-stop gamble are excellent. But the new verb, pushing the air out, visibly wrecks the crowd it is meant to show off, and the last third of the stretch is mostly money and rubber strips.

## What I played
- First minutes blind on a new save, from pictures and real mouse.
- 0 to 100 people: 35 min of game time, 35 trips, 7 bursts.
- 100 to 2,000: about 50 min of game time, about 52 trips, then 10 min more, to 3,533 people. No test hook used to skip ahead.
- A second run from 100 that never pushed air (11 min), plus about 25 short side tests from saved games.
- Input was real mouse and keys, sent by a script. **The script read internal state** for the breath, the bubble position, fullness and prices. It plays more steadily than a person, so times are for a competent player.
- About 5.5 min of idling near 1,900 people came from a mistake in my script and is left out of the 50 min.

## Limits
- I could not hear anything.
- I could not judge frame rate or stutter (software drawing, about 3 frames a second here).
- "Change per frame" below is my own rough pixel measure, taken in the middle of the belly.
- An audio exception (`cancelScheduledValues ... non-finite`) stopped one step at about 280 people. The game went on afterwards. Two attempts to repeat it failed, so it is **unconfirmed** and not counted.

## First minutes
- "Hold." with an arrow to the passenger: understood at once. Pressing elsewhere gets "Wait your turn!" (s/a02.jpg).
- "Wait for the exhale." came at about 15 s, "Pull the cord." at about 20 s. I ignored both, burst at about 30 s, and the driver told me why (s/a04.jpg). Very good teaching.

## What is great
- **The act change lands.** Burst at 125, "IT GIVES!", the town wiped into a seaside, gulls, a rubber belly, and crew handing you everything "on the house" (s/c01.jpg).
- **The new verb is shown before it is told.** A conductor does it first ("Do as he does!"), then "Press the air out." (s/c02.jpg). The first push gives PFFFT! and money (s/c05.jpg).
- **The verb matters.** Pushing took me to 402 people in 15 min. Without it I was stuck at 194 after 11 min.
- **The crowd looks enormous** when it is drawn properly: 452 (s/rt.jpg), 542 (s/k01.jpg), 2,235 (s/end0.jpg).
- **The burst** is readable, funny and quick: about 3 s from bang to boarding again (s/o3-burst.jpg, s/o4-burst.jpg).
- There is always a next sign: 160, 370, 500, 870, 1,500, 2,000. The visitors (pigeons, officer, rival, low bridge) break up the trips.
- **It is hard to break.** Reloads during boarding, ride and burst kept people, money and record. 250 random clicks and keys, dragging off the window, and 1024x768, 2560x1080 and 800x1200 all held (s/m4.jpg).

## SERIOUS

### S1. Pushing air tears and smears the crowd, and it stays that way
- **See:** s/z4-30s.jpg, s/smear-crop.jpg (400 people), s/e06.jpg (consecutive frames), s/w-p-96-74-3055.jpg (3,000), s/k02.jpg (1,468).
- **What happens:** faces stretch into long streaks. A hard, jagged line cuts the belly, with giant heads on one side and tiny ones on the other. During boarding the streaks change every frame and flicker.
- **Reproduce:** at about 400 people make about 16 pushes from the floor upwards. The scar was there 10 s later and still there 30 s later with nobody touching anything.
- **How common:** often, from about 100 people up, but not always. It shows clearly in about half of eleven sampled trips above 870 people (s/mp.jpg). One short pushing test from 100 to 140 people stayed clean (s/ab.jpg). In the run without any pushing, all eight pictures I compared were clean (s/mr.jpg). After a burst the belly is clean again (s/z6.jpg).
- **Measured:** change per frame was mostly 12 to 25 in my normal play with pushing, against 1 to 3 for a calm belly. Shoving alone can also reach about 15, so the pictures are the proof, not the number.
- **Not caused by my way of filming:** drawing every frame gave the same picture as skipping frames (s/mont3.jpg).
- **Player feels:** "my graphics card is broken", in the exact place the game wants me to stare, for doing what it told me to do.

## MEDIUM

### M1. A quick push does nothing, and the game does not say why
- **See:** s/d02.jpg (the hand runs through the bubble; the bubble stays).
- **Reproduce:** on a mid-size bubble about 500 px from the door, drag in a straight line to the door. I tried 400 to 3,000 ms, twice each: 11 of 12 failed. Only one 3 s drag worked.
- A hand that stays right behind the bubble clears it in about 0.7 s, and near the door a quicker push can work, so the rule is fair. It is just hidden: the hand slips past with no sound cue I can vouch for, no word and no resistance shown.
- **Player feels:** the verb is unreliable; the natural fast swipe is the wrong one.

### M2. From about 900 people the shop runs dry
- **See:** s/k01.jpg, s/k02.jpg, s/n1.jpg.
- "One more strip" was 5 of my 12 purchases between 870 and 2,000. Most of the rest were repeats too (vent, crew, panels, revolving door). The only new things were the organ, hose and piston. After 2,000 only strips are left.
- Longest waits: about 3.3 min without a purchase (around 1,400 people) and about 4.5 min without a new record (1,406 to 1,764).
- **Player feels:** the same 50 s trip again, for a bigger number.

### M3. The hired crew never lets you rest
- **See:** s/x-idle.jpg, s/x-hold.jpg.
- With four men, leaving the game open filled the bus from 354 to 410 in 30 s. Then nothing for 2.5 min: no trip, no money. Holding the button for 40 s stalled at 354 in the same way. Eight hours away paid nothing (tested once).
- **Player feels:** genre fans expect helpers to earn something. If this is meant, the game should say so.

### M4. Above about 2,000 the bus outgrows the screen
- **See:** s/end0.jpg, s/k03.jpg.
- The roof is cut off at the top. The money cloud, sign, sack, speech bubbles and queue lie over the bus and each other. The full-bus warning is hard to pick out.
- **Player feels:** impressive for a second, then tiring to read.

## SMALL
- The golden button in the belly after 2,000 ("Somebody is calling from inside.") answers a long press only with "Did you hear that?" (s/end1.jpg). The rest is still being made, but a line saying so would stop people hunting.
- Any damage to the stored save starts a new bus: "Your save broke. New bus!" (s/xg.jpg). A copy is kept in browser storage, but the pause menu shows no way to get it back.
- At the low bridge, the bridge hides the roof and the bubbles near it (s/o2-full.jpg).
- Speech bubbles cover the shop sign and the air bubble you are trying to push (s/end0.jpg, s/mont3.jpg).
- In a tall window (800x1200) the bottom half is empty pavement (s/m4.jpg).

## Best pictures to show the game
1. s/end0.jpg: 2,235 on board, chaos at full size
2. s/k01.jpg: 542, clean and readable
3. s/off1.jpg: 476 with one fat air bubble
4. s/c01.jpg: the act change (choose a frame at 1.5 to 3 s)
5. s/o3-burst.jpg: the big burst (choose a frame at 0.4 to 0.9 s)
