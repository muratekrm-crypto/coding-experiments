# One More Passenger: design

**The goal in one sentence:** fit one million people into one minibus, all at the same time.

`R1`–`R12` are the rules in `research.md` §8. This file says what the game is; `plan.md` says how it gets built.
Numbers here are targets. The tuned values live in `src/core/data/` and the balance bots have the last word.

## 1. What I changed in the idea, and why

- **All at once, not in total.** The brief ends on "the 1,000,000th passenger". Counted over a lifetime, that is a
  statistic. A million people in *one* bus at *one* moment is a picture and a dare. It is also a promise that players will
  check: a new hit is being called a cheat for ending at 707,777 carrots (R3).
- **The bus never gets replaced.** The cab at the front stays the same tiny minibus, with the same worried face, from the
  first minute to the last. Only the belly behind it grows. The joke gets bigger because the cab doesn't.
- **The name stays.** It is the rule of the game and the thing chat will shout.

## 2. The toy: shove on the breath

Side view of the minibus at a stop, its body cut away like a doll's house. People are soft beans packed against each other
and the glass. A big gloved hand is your cursor.

1. **Take** someone from the front of the queue. **Hold** to press them into the doorway: they squash, the crowd inside
   ripples away from the push, the far wall bulges. **Release** to pop them in.
2. **The crowd breathes**, all together, once per bar of the music. On the exhale everyone gets thinner and there is room.
   A shove that lands on the exhale goes in with a cork-pop and hardly strains the bus. On the inhale it is like pushing a
   mattress into a mailbox. Both work. One is much safer.
3. **Pull away** when you dare (pull the horn cord, or Enter). Fares come forward from hand to hand, clinking up a scale.
   The tighter the crowd, the more *each* of them pays.
4. **Or it bursts.** A rubbery raspberry; people, hats and groceries rain on the street, sit up and complain. The driver
   is left holding the wheel. About 3 seconds, then you go again.

**Strain** = steady pressure (people ÷ room) + shock (from each shove, fading in 2–3 s). Full strain gives a last-chance
scream of about 0.6 s, in which pulling away still saves it. There is no hidden dice roll.

What strain looks like, in order (R2): springs sag → seams stretch → headlight eyes widen, brows tilt → faces flatten on
the glass → rivets ping off → bus trembles, whistles like a kettle, eyes bulge → burst.

*Answers:* R1, R2, R10. Skill is timing plus nerve, learned with no text.

**Invariant for the whole game:** a trip has about 12–25 interesting shoves. Whatever is routine walks in by itself.

### The takes to prototype (brief §4)

- **A, Shove:** hold and release at the door. One axis, all timing.
- **B, Stuff:** drag people with a springy hand into any opening (door, windows, hatch); where the gap is matters.
- **C, Press:** people pile up in the doorway; you lean on the door and pump it shut.

They share one soft-body engine. The winner is chosen on strips of frames, response time and how much it gives to do;
good parts of the losers may be folded in. The choice is recorded in §12.

## 3. Four acts (R4, R5)

| Act | At once | About | What you do | What is new |
|---|---|---|---|---|
| I. The Stop | 10 → 100 | 30 min | Shove on the breath, pull away | Passenger kinds, cram bonus, patches |
| II. The Dough | 100 → 2,000 | 45 min | + **knead** the belly on the inhale to press out trapped air | Rubber body, groups, conductors, belly vents |
| III. The Bus Inside the Bus | 2,000 → 50,000 | 60 min | **Dive in** and drive the tiny dolmuş that runs inside yours | Folding, nested bursts, a third level |
| IV. The City | 50,000 → 1,000,000 | 65 min | Shove ferries, stadiums and tower blocks; nobody gets off any more | Ten districts, each with its own rule |

### Act II: the dough
The body is patched with rubber and becomes a belly. Each shove drags **air** in with it, and air takes room. Pockets show as
pale bubbles among the people. Push them along with the hand to a vent or the door and they leave with a long, rude *pfffft*.
Shove on the exhale, knead on the inhale: the waiting half of the breath becomes the second verb. Conductors arrive and
do the routine shoving, so your hand is freed just as there is something new for it to do.

### Act III: the big idea
Passenger 2,000 looks around inside and finds a street. There is a stop on it. **A smaller dolmuş, exactly like yours, pulls in.**

- Outside, conductors keep filling the bus, and strain climbs by itself.
- Inside, you play the first act again, now with loose passengers. When the inner bus pulls away, its load is **folded**: it
  takes a fraction of the room. Outside, the belly visibly sighs and sinks.
- An inner **burst** hiccups through the outer bus as shock. Close to the limit, one burst sets off the other.
- Later there is a third, in the second. Each level you have mastered can be handed to an apprentice.
- You go in through a window and out again without a cut, by wheel, Tab or a click.

It turns "fill until it's full" into a race between two pressures, makes the toy from Act I the engine of the middle, and
is a sight nobody expects. *Answers:* R4, R5, and the wish for surprise in research §3.

### Act IV: the city
The city has exactly 1,000,000 inhabitants, the driver included, and the map counts them down. From here **the load stays on
board**. A burst only spits out the current district's people. Shoving, breathing and kneading return at giant size, on
things that are as soft as everybody else; apprentices do the folding, and call you down when something jams.

| District | Giant thing | Its rule |
|---|---|---|
| Pier | Ferry | Sloshes: the crowd leans left and right; shove with the lean |
| Bazaar | Covered market | Carpets slide: two shoves per exhale |
| Stadium | Stadium | The crowd does the wave; ride it |
| Campus | Lecture hall | Everyone is asleep: long slow breath, wake them and it halves |
| Wedding Street | Wedding hall | The band plays faster and faster |
| Bathhouse | Hamam | Soap: things slip back out unless you hold them |
| Factory | Shift of workers | Everything waits for the whistle, then goes in at once |
| Ministry | Office block | Needs stamping before it may board |
| Airport | Airliner | Jet-lagged: breathes in while the rest breathe out |
| High-Rise | Tower block | Fold it floor by floor |

Start of act at 50,000; districts bring 949,999; the last person makes 1,000,000.

## 4. The ending

999,999. The music stops. The street is empty: a cat, a plastic bag, the wind. The driver looks at the mirror, at the stop,
at you. The driver climbs down, walks round the enormous bus and stands in the queue.

You shove. **1,000,000.** The camera pulls back, and back, past every one of them, to a tiny minibus carrying a city.
Silence. The bus rolls off with nobody at the wheel. Then, from very deep inside, one small voice:

> "Inecek var!" *(This is my stop.)*

Everybody has to get out to let them off. The credits run over a million people pouring from one door.

After that: **Night Shift**, an endless mode with every rule mixed, and the stamp album (R11).

## 5. People

Beans with big noses, brows, moustaches and scarves. Faces react to being squeezed: cheeks flatten, eyes pop or shut, hats
tip. Seen in Act I one at a time, each kind introduced alone, by doing (R7). They give the front three of the queue meaning:
you may take any of them, and order matters.

| Kind | Effect |
|---|---|
| Regular | – |
| Student | Thin; pays half |
| Auntie with bags | Two people's room, pays triple, scolds the neighbours into order (shock −) |
| Sleeper | Limp: no shock at all; snores and slows the breath |
| Baker with a tray | Everybody sighs at the smell: the next exhale is long |
| Oil wrestler | Huge; the next three shoves slide in |
| Musician | Breath quickens, fares rise |
| Hiccupper | Jolts now and then; pays well |
| Balloon seller | Lifts the bus: more room, much more shock |
| Cat | Pays nothing; everyone makes room for the cat |

Groups come later as single soft bundles: a family, a football team, a wedding party, a brass band.

## 6. Money and upgrades (R6, R8)

One currency, **fares**, drawn as a coin. `trip = Σ fares × cram bonus × act multiplier`. The cram bonus runs from ×1 when
comfortably full to ×3 at the edge, so nerve is worth more than grinding, though never required.

A burst returns 30% of the plain fares as dropped coins and leaves a **patch** on the bus: +3% room, up to five per body. Careless play is its
own catch-up.

**What it looks like.** The cloud over the driver says what the bus is worth *if you GO now*; its star is the cram bonus and is labelled TIGHT until
that has been understood, and while there is no star yet the board under the cloud says "Full pays more". The stroke under the big number fills with
red as the bus fills up (an auntie takes two places of it, a new part makes it shorter again), up to FULL! After a burst a paper slip beside the purse
says LOST, with the number that the cloud showed a moment ago, struck out, and FOUND, which counts up with the coins that are picked up.

**The shelf.** Upgrades hang as real parts on a low rail at the foot of the window: four hooks, and a silhouette of what comes next. On the rail stand
the key and two to four words for what the part does ("+3 places", "First 4 slide in"); the price tag has a tube that fills with coins and becomes a
red BUY when there is enough. The name, a sentence and the price are on a card that opens under the pointer. Buying a part bolts it on to the bus,
where it stays visible, and the first few times that this makes the bus larger the driver says "Room for more. Fill it!", because the same people pay
less in it. Whoever buys nothing for a while is haggled with: all prices come down step by step, a board says "SALE until you buy", and the seller
says why. On view are three or four parts that you can nearly afford. No web of nodes (R9). About 70 parts:

- **Body:** roof rack, bench removal, accordion joint, rubber panels, suspenders, corset, second belly
- **Door:** wider door, greased sill, shoehorn, revolving door, funnel
- **Hands:** second hand, conductor, conductor's whistle, foot, plunger, piston
- **Breath:** mint gum, open window, "everybody breathe out!" megaphone, yoga teacher
- **Fares:** change tray, fare chain, tip jar, contactless oddity, sing-along
- **Oddities:** tea service, evil-eye charm (one saved burst per trip), disco ball, goat

At most a fifth are plain percentages. Costs grow so that the next part is 1–3 trips away in Act I and 3–6 trips later;
nobody waits more than about 5 minutes.

**Next goal, always visible:** the number plate shows how many are aboard. A painted road sign shows the next milestone, how
many are still missing on this trip, and who waits there. When it is reached the sign turns round and says NEW! with the name of who or what has come.

## 7. Pace

| Time | Arrives |
|---|---|
| 0:00 | A hand, a door, a queue. No menu: the title is painted on the scene |
| 0:15 | First pop. 0:45 first fares. By 2:00 the first part, and usually the first burst |
| to 0:27 | A new kind, stop or part about every minute; 100 people, the body splits its seams |
| 0:27–1:11 | Air, kneading, conductors, vents, groups; 2,000 people |
| 1:11–2:08 | The dive; folding; apprentice; the third level; the roof, the rope and the clock; 50,000 people |
| 2:08–3:10 | A new district rule every ~6 min |
| 3:10 | The ending |

These are the times of the average bot. The whole evening, middle of twelve games: average 3:08 (2:57 to 3:15), expert 2:36 (2:28 to 2:40), careless 4:52
(4:33 to 5:07). Whoever hammers needs over 5 h, and whoever bursts at every stop about 8 h, and both get there.

Bots must land here: expert at about 2.6 h or more, average 3–3¾ h, careless about 5 h at most. Without anything new: average 5 min, careless 8.
Without a purchase: average 3 min. The middle game keeps the first two nearly; the longest waits are named by
`node tools/bots/report.mjs --all`. Whoever has seen nothing new for 200 s meets the next kind, stop or trick early.

## 8. Look (R9)

**Hot street poster:** thick, slightly uneven aubergine ink over flat screen-print colour, with the colour plates printed a
touch out of register, halftone dots for shade and paper grain. Inks: tomato `#E8432E`, sunflower `#FFC42E`,
turquoise `#12A6A0`, pink `#FF8FA3`, paper `#FFF3DC`, ink `#2B1638`. No other hues without a reason; no blue-black.

Each act owns a dominant field: I sunflower noon, II turquoise seaside, III pink-and-tomato plush interior (fringe,
curtains, carpets), IV a tomato dusk that empties, window by window, to paper.

The bus is a character: headlight eyes, bumper mouth, a number plate for a chin, tassels, a painted band on its side. Lettering is our
own alphabet, drawn in code after hand-painted signs, with Turkish letters. No real brands, plates or places.

Signature picture: a tiny worried cab dragging a colossal belly of squashed faces.

## 9. Showing a million

- **To ~150 people:** soft beans. Each is a ring of rays clipped by its neighbours and walls, so that contact edges match and
  there are no gaps. Rays have springs, which gives the wobble.
- **Above:** a crowd shader. A jittered cell pattern gives each person a cell with colour, hat and face, simplified by size. Cell
  size is set so that the count drawn is the count aboard. A coarse soft-body grid moves the pattern, so one shove
  ripples through thousands. Cost depends on pixels, not people.
- Beans stay in front where the hand is, so touch always feels soft.
- The final pull-back draws all 1,000,000.

Target: 60 fps at 1080p on integrated graphics; quality steps down by itself.

## 10. Sound

All synthesised. Everything answers within a frame.

- **Shove:** a wet squeeze that tightens in pitch with strain; exhale gives a cork-pop, inhale a dull thud and an "oof".
- **Crowd:** babble from formant voices, one voice to a stadium. It breathes with the picture.
- **Strain:** spring creaks, rivet pings, then the kettle whistle.
- **Burst:** raspberry, slide whistle, a rain of soft landings, one late hubcap.
- **Fares:** coin clinks climbing a scale.
- **Music:** 9/8, counted 2+2+2+3, plucked lute, clarinet, hand drum, bass. **The long beat is the exhale**: you can play
  with your ears. Layers join as the bus fills, and thin out as it strains. Each act has its own mode and tempo.

## 11. Controls and comfort

Mouse: hold and release on a person or the door; drag the belly; click the cord. Keys: Space shoves, Enter pulls away, arrows
knead, Tab dives, Esc pauses. Settings: music, effects, shake, flashes, a wider timing window, fullscreen. The game saves at every
trip and purchase to the browser, with export and import as text. It pauses when hidden.

## 12. Decisions log

- 2026-12-23: At once, not lifetime (§1). One persistent cab. No prestige reset: each act transforms the bus instead (R8).
- 2026-12-23: PixiJS 8 on WebGL2, everything on one canvas including UI, so print effects and shake cover all of it.
- 2026-12-23: Own alphabet instead of a font from the web: the brief allows CC0 or code, and most free fonts are OFL.
- 2026-12-23: **Squeeze: the mix of A and B won** (`src/proto`, key 4). Hold and release at the door is the whole verb on day
  one; dragging a person of your choice to the opening of your choice is there for whoever tries it. Shove alone was crisp but
  asks only "when"; Stuff alone blurs the timing while you carry; Press was the funniest with a crowd in the doorway, but it is
  indirect and mashing nearly beats it. Press returns as an upgrade (the plunger door). Judged on strips and well-timed bots;
  no person has played it yet.
- 2026-12-24: **The city is crossed in the player's order.** The waterfront first, the high-rise last, and in between a choice of two or three
  places on the map, on the road out of each empty district. Nobody has to choose: after 11 s the bus goes on. The bazaar and Wedding
  Street are short (2 to 5 min), the stadium is one single passenger of 150,000, and what one has learnt comes back as a guest: a band at half-time.
