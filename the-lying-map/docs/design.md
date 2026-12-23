# Design: The Lying Map

Version 2, 23 December 2026, after the five rule sketches. **R1** to **R20** are the design rules at the end of
[`research.md`](research.md); every big choice here names the finding it answers (table in section 13).

What is settled: the rules of the first area (sections 2.1 to 2.4), chosen from five playable sketches (2.6). What is not: each later chapter adds one sentence, and a
sentence goes into the game only when at least six sheets with six different points have been found and proven for it. If they are not found, the chapter is cut or replaced.

---

## 1. The game in six lines

You are the new postie. In the dead-letter drawer you find a parcel nobody could deliver: a folded map and a pen.
The map is full of lies, and the land believes every word.
On the left of the screen lies the paper. On the right lives the land it describes. They are never apart and never disagree.
On every panel of the map stands a red letterbox you cannot reach. Change what the map says until you can.
**You have ink for one line.** Rub it out and draw it somewhere else. Push the word LAKE through the gap, and the lake goes with it.
Somewhere on it is a village the mapmaker once hid from an army, by writing one word over it and folding the paper.

**The feeling we are after:** a small, wry kind of omnipotence. You are a god with a very small bottle of ink.

---

## 2. The rules of the map

### 2.1 What the player learns, in the player's words

The first area is five sentences. They are never shown as a list; each is met alone, on a sheet where it is hard to miss.

1. **A name fills its place, right up to the lines.**
2. **You can push a name about in its place. It cannot cross a line.**
3. **You have one line.** Rub it out, draw it again anywhere. Everything thin is printed and stays.
4. **A line joined to a spring runs.** You cannot cross running water or walk into a lake. Any other line is a dry bed: step over it.
5. **The ground under your feet is always safe,** and from it you may step to any dry spot beside you.

"Lines say where. Names say what." Each later chapter adds one sentence, and each is something every map does:

| Chapter | Sentence |
|---|---|
| High ground | **HIGH lifts its place, and you with it.** You cannot climb up or down its edge. (And a hedge stops feet, nothing else) |
| Which way up | **You can turn the map. Names always read upright** |
| Creases | **What is folded away is not there** |
| Hard frost | **COLD turns the water in its place, and along its edge, to ice** |
| You are here | **HERE is a name too** |
| Namesakes | **Two places of the same name are the same place** |
| Long names | *(nothing new; it was always so)* **The land reads what stands together.** LAKESIDE is no lake |
| Nore | *(nothing new)* |

### 2.2 The exact rules (this is what the code implements)

**The sheet.** `W × H` spots (we say *cells* in code), 4 × 1 up to 6 × 4. *Points* sit at cell corners, *edges* join neighbouring points. The frame stops
everything. The points are nudged off the square grid by a fixed amount per sheet, so nothing looks like graph paper; topology stays square, which keeps
every line drawable and every puzzle checkable by a solver.

**Edges** hold one thing at most:

| | On the map | In the land | Stops names and water | Stops feet |
|---|---|---|---|---|
| **Line**, dry | a drawn line | a stony brook bed between two low banks | yes | no, one stride |
| **Line**, running | the same, blue, with moving flecks | a fast brook | yes | yes |
| **Hedge** (from chapter 2) | a line of little crosses | a hedge, chest high | no | yes |

**Fresh or printed.** Fresh ink is thick, wet and glossy, and there is one stroke of it on a sheet (two on very few). It can be rubbed out and drawn on any empty edge, as often
as you like. Printed lines are thin and stay. The number of fresh strokes never changes: on the paper or in the pen.

**Running.** A line runs if a chain of lines, printed or fresh, joins it to a printed *spring*. Cut it near the spring and everything beyond runs dry.

**Places.** A *place* is a largest set of cells joined without crossing a line.

**Names** are slips of paper, four letters and two cells wide, held by a brass pin at their first half. They read from left to right. A slip can be pushed cell by cell in any direction
as long as neither half crosses a line or lies on another slip. No line can be drawn under a slip. (A hedge does not mind.) A name belongs to the whole place it lies in:
pushing it about changes nothing, until a line shuts it out.

| Name | Its place becomes | Feet |
|---|---|---|
| *(none)* | bare meadow | walk |
| **LAKE** | open water | cannot walk in |
| **HIGH** | one storey up, with whatever stands on it | cannot climb up or down |
| **COLD** | frost and snow; a lake in it and any running line along it is ice | walk over the ice |

A place may have several names and is everything it is called: LAKE and HIGH make a lake on a hill, LAKE and COLD make ice.

**Feet.** You may step to a neighbouring cell if there is no hedge and no running, unfrozen line between, if both cells are at the same height, and if the cell you step into is not open
water. The cell you *leave* does not matter: from your dry spot in a lake you can step ashore.

**Dry ground.** If the place you stand in becomes a lake, you keep an islet exactly where you are. If the ground rises or sinks, you go with it.

**Delivery.** Step into the letterbox's cell. The sheet is done, and stays done.

**Turning** (sheets held by one pin in the middle instead of four in the corners). A quarter turn either way. Every slip swings round its own pin so that it still reads upright; so its second
half now lies over another cell. If a line, another slip or the frame is in the way of any slip, the map will not turn, and that slip shows it. The land turns with the map.

**Folding** (sheets with a pleat: two printed creases). Pull, and the strip between the creases folds away under the sheet; pull again and it opens. What is in it is not there: no land, no names, no
springs, no lines. The two creases now lie on each other and count as one edge: what is on either is on it. A slip lying over a crease stops the fold, and one lying
over the closed pleat stops it opening. You cannot fold away the spot you stand on.

**HERE** (from chapter 6, when the wax seal comes off). The red marker can be pushed like a name: anywhere in its place, water or not. Slips do not stop it. What a line stops is the
marker; what water stops is feet. So lines stop one half of you and water the other.

**Namesakes** (chapter 7). Places that share a name are one place. A name in one fills both. HERE and slips can be pushed from one into the other. This is true from the first minute too. Therefore no
sheet before chapter 7 carries the same name twice, and that is a promise to the player: the first time a word stands on a map twice, it means something.

**Printed names.** On many sheets from the first there are village names in small print: HIGHMOOR, COLDWELL, LAKESIDE. They mean nothing, as village names do. But *the land reads what stands together*: a line parts a name, and what is folded away is not
read. Draw a line in the right spot and LAKESIDE is LAKE | SIDE, and LAKE fills its place. Fold the S of SLAKE away. Draw your line right through a printed LAKE, and LA | KE is no lake at all. A name of four letters that says something counts
like a slip; it only cannot be pushed. Nobody tells the player until chapter 8. It works from the first minute.

**There, elsewhere, nowhere.** HERE hides in many words. A village called THERE, with a line between the T and the H, is a place called HERE; you are HERE; and two places of one name are one place. *"You can't get
there from here."* You can.

**The last sheet** carries a name spread wide, one letter to a cell: N O R E. It has a pleat between the O and the R. What is folded away is not there; what is folded away is W H E.

**The Angler.** Every sheet also holds a man sitting on a stool with a rod. If he has water when the letter is delivered (his place is a LAKE, frozen or not, or a running line touches
his cell) he catches a fish and you get a **stamp**. That is the only optional goal in the game, one sentence long, and it turns most sheets into a second, harder puzzle.

### 2.3 What never happens

- No gesture is ever interpreted, no shape recognised (R8). A line is drawn on the edge that is already glowing, or not at all.
- No timing, no quick hands, no death, no damage, no enemies that chase (R12, R19).
- No sheet has a private rule (R4). What a sheet allows (turning, folding, pushing HERE) can be seen on it: pins, creases, seal.
- No counter of moves, no par, no score.
- Ink is never given, bought, found or refilled during a sheet (R9).

### 2.4 Known "one trick for everything" dangers, and the answer to each

| Universal trick | Answer |
|---|---|
| *Bottle the word*: shut LAKE into the smallest room that holds it | The word is two cells wide, so it needs a room two cells wide; one line seldom makes one. One sheet is about it |
| *The diving bell*: carry a dry spot across a lake | In the open that takes three lines. One line can do it only where printed lines do the rest. One sheet is about it |
| More ink | Each extra fresh line makes good sheets three to five times rarer (measured). One line, two at most |
| Dropping names anywhere | Kills every puzzle (measured: nothing deeper than one change). Names are pushed, never lifted |
| Names that switch other names off | Measured: rubbing one line solves nearly everything. No such name |
| Fiddling | On most sheets pressing at random needs hundreds of presses; sheets where thirty do are kept only for their picture |

### 2.5 The five sketches

Each was built with plain shapes, a solver and eight sheets, by a separate builder told to make *its* rules win, and then played by someone who knew nothing. All are in `sketches/`;
diaries in `docs/playtests/m0-*.md`.

| | Rules in one line | Sentences | Proven points | Builder's guess: lasts | The blind player | Best thing in it |
|---|---|---|---|---|---|---|
| **A. Stamps** | Marks in line join up: hills into ridges, springs into rivers. Move the marks | 7, six exceptions | 14 | 1½ to 2 h | solved 8 of 8, all at the first go; "from sheet 3 on I planned on the map alone" | The river that must come back round you |
| **B. Lines and names** | Names fill places, lines stop names, one line is yours | 7, one exception | 18 | 2 to 3 h | solved 8 of 8; rules right after two sheets; first plan wrong once, and that was the best moment; "twenty more if there are new words" | Old Mill: the line that holds the lake feeds the river |
| **C. Contours** | A closed line lifts what is inside it | 5 | about 15 | 1 to 1½ h | loved the flood; worst was a ring that silently did nothing | The Long Dam |
| **D. Loose ink** | Paint and lift freely; an amount never changes | 7 and small print | 6 or 7 | 1 to 1½ h | solved 8 of 8; "I never once had to give up a first idea" | The bare toy, best of all five |
| **E. The key** | Only the legend can be changed | 8 to 9 | 17 | about 2 h | solved all, "twenty more, gladly"; close to Baba Is You | What I stop being stays behind |

### 2.6 The decision

**B is the game.** It has the most different surprises from the fewest rules, it is the only one that is plainly about *a map* (lines and lettering, a pen that matters), its sheets are
the smallest and still go deepest, and it was the only one where a clever first plan failed for a good reason. Its builder and its player agree on the weakness: with LAKE and HIGH
alone it repeats after two or three hours, in one rhythm of the hands. So every chapter must bring a new thing for the hands and for the head.

What kind of new thing? I measured it: random small sheets with one line, kept only if they cannot be solved without the new rule.

| New rule | Sheets that need it | Deepest found in half a minute | Verdict |
|---|---|---|---|
| Turn the sheet, names stay upright | 12 to 14 % | 13 changes with *one word* on 3 × 3 | the richest thing we have |
| Fold a strip away | 4 to 7 % | 9 to 14 changes on 5 × 2 | very rich |
| HERE can be pushed | 2 % | 4, with HIGH 7 | turns the obstacle into the way |
| COLD, with springs | 0.2 to 0.6 % | 10, but in many ways | worth a chapter if six points are found |
| Hedges (stop feet only) | 0.2 % | 12 | a tool for the designer: closes ways round |
| Same name, same place | 0.1 to 0.3 % | 4, with HIGH 10 | rare and strange: good |
| Two names pushed together cancel each other | 20 % | 3 | **no:** the same three presses solve everything |
| A name that cancels the others in its place | 0 to 0.3 % | 4 | **no:** an off-switch makes shallow sheets |

**The law we take from it: a good new rule moves something (you, the ground, a name, the far shore). A bad one switches something off.**

What the losers give: *you stay when the ground goes* (A) was in B already and is its heart; the way up is a flood (C); the key, amounts that never change and names as signs you carry wait in
[`ideas.md`](ideas.md), first in line if a chapter fails.

### 2.7 What the sketches taught us about the screen

1. **Say why feet stop.** Four players of five could not tell, or blamed the wrong thing. The postie walks as near as they can and then acts the reason: shakes a wet boot, looks up the cliff, peers over the edge, rattles the hedge. On the paper
   the thing that stopped them shivers. A bare refusal is a bug.
2. **A slip that does not fit strains, knocks, and shows which line is in the way.** That was the worst second *and* the best moment of B's player: the thought was right, only the paper was silent.
3. **An islet must look like somewhere to step from**, not like being stranded. Footprints show at once where you can go from it.
4. **The red letterbox stands on every sheet, the first toy included.**
5. **Fresh and running are two different things** and must differ in two different ways: thickness and gloss for *mine*, colour and movement for *running*.
6. **A slip lies in the middle of its two cells**, so that nobody tries to draw under it.
7. **A cliff is clearly taller than the postie.** Ankle-high asks for a jump.
8. **Undo takes back one thing at a time**: first the walk, then the change before it.
9. **What a stroke would do is shown the moment the pen is near**, as a thin pencil outline round the place, never as arrows, which look like something happening.
10. **Pushing LAKE changes nothing and must not feel like nothing**: the heart of the lake, its ripples and its ducks follow the word.
11. **Both halves must stay needed.** After some sheets people plan on the paper alone. So the land shows things first, and best: where the ground is high, what the Angler has got, who is asleep, what a long name woke up.
12. **Walking works everywhere**: click the land, click the paper, keys. And nothing leaves a sheet without saying whether it was delivered.

---

## 3. The pen

The most dangerous part of the game, because drawing invites the question "why didn't that count?" (R8). The answer is a pen that shows
its intention before it touches the paper.

1. **Dots come up to meet the nib.** Within about a cell and a half of the pen, faint survey dots fade in at the points. Elsewhere the paper is clean.
2. **The nearest edge answers.** Empty edge and ink in the pen: a pale ghost stroke lies exactly where the line will go, and a thin pencil outline shows the place it would shut. The fresh line: it
   glistens and the pen turns over to its rubber end. Printed line: a tiny padlocked shiver and a dry *tick*. No ink: the ghost is a dry scratch and the inkwell clinks; the fresh line gives a wink from wherever it is.
3. **Press, and that edge commits.** Nothing waits for the button to come up. The land starts to change on the same frame.
4. **One stroke, two ways to move it.** Rub it out and draw it elsewhere; or press on it and drag, and it is rubbed out here and drawn there when you let go.
5. **Strokes are drawn as curves.** Where two edges meet, the ink rounds the corner. Any set of edges looks like a brook someone drew. The same curve is the bank in the land, the edge of the
   wash, and the line your boots stop at. Nothing on screen is an approximation of anything else.
6. **A drag that starts on a corner waits** until the hand has chosen a direction. It never guesses.

**Slips** are pushed with a fingertip: press on one and it follows, sliding along lines, turning corners, stopping where it does not fit. The land's signpost goes with it.

**The inkwell** stands beside the sheet: full or empty.

**The giant pen.** Whatever the pen does on paper happens in the land at the land's own size. Hover, and the soft shadow of an enormous nib crosses the fields and the grass bends. Press, and the nib comes
down out of the sky and ploughs the brook in front of you; the rubber end descends and scrubs it away; a fingertip as big as a barn pushes the signpost. A still picture of that explains the whole game (R2).

**Turning** is a drag at a corner of the sheet, or Q and E. **Folding** is a drag at the crease, or F. Both can be held half-way to look.

**Feet** are moved with WASD or arrows (always as seen on the screen), by clicking the land or the paper, or by dragging your own red marker; you walk there if there is a way, at about 3.5 cells a second.

**Undo** is Z, or the mouse wheel rolled back. **Reset** is R, and it can be undone.

---

## 4. The order in which ideas arrive

Nine chapters. One new sentence at a time. Every tool is met alone, used twice, then comes back only when something new has changed what it means (R5).
In the folded map each sheet is one *panel*; panels unfold as letters are delivered.

| # | Chapter | What is new for the hands | What the player ends up thinking | Weather and place | Sheets |
|---|---|---|---|---|---|
| 0 | The parcel | *(title screen)* | "I can move the ink in the title" | the sorting office | 1 |
| 1 | **Waterside** | rub, draw, push a word | "It isn't a lake. It's the *word* lake" | early summer, water-meadows | 8 |
| 2 | **High ground** | – | "The question is not how to get there but where to stand when it changes" | wind, chalk downs, sheep | 7 |
| 3 | **Which way up** | turn the map | "Of course: names are always upright" | orchards, windmills, weathercocks | 7 |
| 4 | **Creases** | fold the map | "Distance is a property of the paper" | autumn, beech woods | 7 |
| 5 | **Hard frost** | – | "The river is a road" | snow | 6 |
| 6 | **You are here** | push yourself | "I am on the map as well" | harbour, islands, evening | 7 |
| 7 | **Namesakes** | go where your name is | "It says I'm in LAKE. It doesn't say which" | two villages, dusk, lamps | 6 |
| 8 | **Long names** | cut a word, fold a word | "It was printed there all the time" | village streets, first light | 8 |
| 9 | **Nore** | open the last fold | "Now. Here." | heath, then white paper | 3 + the last sheet |
| ✉ | **Dead letters** | – | for people who want more | everywhere | about 12, spread |

About 60 sheets on the road, 12 beside it. At four to five minutes each that is four to five hours, plus stamps and dead letters.
Numbers follow the puzzles, not the other way round: a sheet nobody would miss is cut (R6).

### 4.1 Waterside, step by step (the first area)

| Sheet | The point | From |
|---|---|---|
| 1 | Rub the piece by the spring and the whole bed runs dry | sketch B 1 |
| 2 | The *word* is wet, not the spot: pushing it changes nothing until a line shuts it out | sketch B 2 |
| 3 | With the wall gone two rooms are one: the lake can change rooms while you stand in it | sketch B 3 |
| 4 | Your only line keeps the letterbox dry: lend it, and give it back | sketch B 4 |
| 5 | The line that holds the lake also feeds the river | sketch B 7 |
| 6 | A river made to run for a moment, only to be stopped again behind you | solver |
| 7 | Dry spots, one after another: a lake crossed by standing in the right places when it goes | solver |
| 8 | Finale: everything so far, and the word that will not fit through the gap | to be found |

The exact layouts are found with the solver and changed by blind play. The *points* are what this table fixes.

### 4.2 Pairs

`docs/puzzles.md` lists every pair of tools and the sheet that owns it. A pair with no good puzzle is noted as tried.

---

## 5. What changes what you think the map is

Four reversals; all are true from the first minute (R7).

**You are on it (chapter 6).** The red marker has said HERE since the first sheet, under a blob of sealing wax. The wax breaks, and it is a slip like any other. For five chapters water stopped you and lines did not. Now it
turns out that half of you is ink, and for ink it is the other way round. The lake was never in your way. It was the way.

**It could be read all along (chapter 8).** Every sheet has carried village names in small print. LAKESIDE stood next to a letterbox in the first ten minutes. In chapter 8 the only thing left on the paper is such a name, and one line. Draw it between the E and the S, and there
is a lake. Then people go back to the first sheet to try it there, and it works there too. It always did.

**Nore (chapter 9).** In the middle of the big folded map, which the player sees after every sheet, stands the name of a village nobody has heard of: NORE. Letters to it come back. A stream goes into a crease beside it and comes out a little lower
down. The last sheet is the only one in the game without a red letterbox. The gesture learned in chapter 4 opens it: between the O and the R lies a strip of white paper nobody has seen for forty years, and three more letters.

N O W H E R E.

**The word (the last stroke).** By now the player has been to a village called THERE, with one line between the T and the H. HERE is a name, and it is mine. Two places of one name are one place. One line between the W and the H, and
you are standing in the village. Four chapters meet in one stroke, and nothing on that sheet has to be explained. And it does not only say HERE. It says NOW: the clocks start.

The word itself is there from the first minute, in the one place nobody looks for a place: on the parcel, as the sender's address. *From: H., Nowhere.*

**The title.** On the title screen the title is written in fresh ink. The Y of LYING is a V standing on a stem. Move the stem one
place to the left: THE LIVING MAP. It is the one line of the game. It can be done in the first second; the end sends you back to look.

---

## 6. World and story

**Where.** One valley, seen panel by panel, from the water-meadows up to the downs and out to the sea: orchards, windmills, a beech wood, sheep, cottages with smoke, a
chapel, a harbour. No century in particular; a bicycle would not surprise you. Panels of one chapter share a mood and a light (table in section 4).

**Who.** The **postie**: small, brisk, red cap, satchel, never named, always "they". The **Angler**: on a stool with his rod on *every*
sheet, fishing in whatever the land has become: a lake, a snowdrift, a hilltop, a ditch that was a river a moment ago. He is barefoot. He is the running joke. And the
householders whose letters you bring, each known only by an envelope.

**Why "lying".** The first thing in the game is the wrapping of the parcel. On it, in pencil: *"Not a word of this map is true. The land believes every one of them. Mind what you rub out. H."*
Then the map unfolds, and the first thing it says is wrong: there is a river in front of the letterbox. Two blind players of the sketches asked where the lie was. Nobody may have to ask that again.

**The envelope is the title of the sheet.** "Mr Pym, The Far Bank." "The Misses Larch, Behind the Lake." "The Occupier, Dry Cottage (formerly
Wet)." Ten words at most: a name, a joke, and a nudge towards the point.

**The notes.** In the margin of most sheets, in pencil, a line from the mapmaker: dry, fond, a little bossy. At most twelve words, never
instructions. "Rub something out. Go on." "You never could wait for a ferry." "You forgot your boots again, didn't you."

**What happened.** Long ago an army was coming up the valley. The mapmaker, Hanne, drew them a map with lies in it, and the land believed
her: a lake where the road was, frost in June, one village under two names. Over her own village she wrote the biggest lie, folded it away for good measure, and it vanished with
her in it. It worked. Nobody has found it since. But one man was out fishing that day.

**What the player slowly sees.** The notes were never written to the postie. They were written to *him*. The parcel in the dead-letter
drawer is addressed, under forty years of rubber stamps: "To Joss, by the water." He has been sitting on every sheet since the first. The
game never says so until the end; it leaves the boots, the ferry and the water lying about for people, and their chat, to put together.

Rules for the writing (R17): never blocks play, never explains a puzzle, never longer than a glance. The whole game holds under 900 words.

---

## 7. The ending

Easy, huge and personal (R18).

1. **NOW | HERE.** The player draws one line, and is there: the marker says HERE, the village says HERE, and two places of one name are one place. A bell rings, a clock starts, and round the red marker the village unfolds out of white paper: roofs, smoke,
   washing on lines, people in mid-step picking up where they stopped. Hanne looks up.
2. **Draw him the way home.** The rest of the great sheet is blank. The inkwell overflows: for the first time there is no limit, and every
   name in the game lies loose in the margin. Across the sheet sits Joss. He reels in, and for the first time he stands up. Whatever the
   player draws between him and the village is the land he walks home through. Nothing can go wrong: if you leave him a lake, he is delighted.
3. **Write its name.** Nobody remembers what the village was called. A blank slip, a cursor, the keyboard. What the player types goes up on the
   signpost. (The land believes whatever it says: type LAKE, HIGH, COLD or NOWHERE and see.)
4. **The whole map.** The camera rises, and there is the entire valley, every panel as *this* player left it, rivers moved, lakes cut, frost
   misplaced, all alive at once. The credits are written along its rivers. The picture can be saved.
5. **The title screen**, with one line of fresh ink in it.

After that: every sheet stays open, the missing stamps are marked, and **Spare paper**, a blank sheet with all the ink and names, waits on the
title screen for people who just want to play God.

---

## 8. The screen

One view, always (R2, R11). No map key to press, no menus between the two halves.

- **Left, 44%: the paper.** A real sheet with weight and curl, lying a little askew on a drawing board: four brass pins in its corners, or one in the middle if it can be turned. Around it on the
  board lies everything a game usually puts in a HUD: the envelope (title), the pencil note on a scrap, the inkwell, undo and reset as small pencil marks. The sheet turns and folds; the board stays.
- **Right, 56%: the land.** A living diorama, same way up as the map, seen at about 50 degrees. It runs under the board's edge
  and fades into white, unfinished pencil at the horizon. When the map turns, the land turns: the far side of the hill comes round to the front.
- **They answer each other.** Point at a cell on one side and the same spot stirs on the other. The postie is a red dot on both.
- Works from 1280 × 720 up; on 21:9 the land gets the extra room.

**The hub** is the folded map itself on the postie's table, growing panel by panel. Delivered panels are coloured and postmarked, open ones
are pencil with a letter lying on them, the rest are still folded under. Beside it, the stamp album.

---

## 9. Art direction: the living engraving

**One sentence:** an eighteenth-century hand-coloured map whose engraved hills, trees and people stood up and started living.

It suits the subject (maps, letters, stamps and postmarks were all engraved), nobody else looks like it, and it can be drawn entirely by code.

- **Line first.** Everything is a pen stroke with a swelling, tapering width and a slight tremble: trees, sheep, roofs, waves, letters, cursor.
  Shade is hatching, never a smooth gradient. Outlines are warm black, never pure.
- **Colour second.** Thin watercolour laid over the line, a little out of register, darker at its edges where it dried.
- **Same marks on both sides.** The tree on the map is the tree in the land, smaller and still. The wash that spreads on the paper and the water
  that spreads in the field share one shape, one colour and one clock.
- **The land has depth and light.** A real surface with banks and hollows; standing cut-outs that sway, turn and cast hatched shadows; water
  with moving engraved wavelets. Not a flat collage, not plastic 3D.
- **Red is only ever: you, your letterbox, wax seals and postmarks.** So the eye always finds where I am and where I am going.
- **Own lettering**, drawn by the same strokes: engraver's capitals for names, a slanted pencil hand for the notes, a small plain
  hand for buttons. No font files.

| Pigment | Use | Value |
|---|---|---|
| Paper | ground, sky | `#F3EAD3`, shade `#E2D3B0` |
| Iron-gall ink | printed line | `#2A2320`, hairline `#6E5E4C` |
| Prussian blue | running water, lake | line `#1B4B8F`, wash `#6FA6C4` |
| Burnt sienna | earth, banks, roofs | line `#8E4A22`, wash `#C98F5A` |
| Sap green | trees, hedges, meadow tint | `#5E7A3B`, `#A9B772` |
| Ochre | high ground | `#D3A95A` |
| Frost | COLD | `#E4EEF3`, shadow `#9FB4CF` |
| Indigo | dusk and lamps of chapter 7 | `#2C3160`, lamp `#F4C35A` |
| Vermilion | you, letterbox | `#D6402B` |

Nothing is told by colour alone (R19): each name has its own pattern (wave, hachure, flake), and running, dry, fresh and printed
lines differ in shape. **Mine** is thickness and gloss; **running** is blue and movement.

**What must feel like magic** (each gets its own strip of frames to study at every milestone): the river draining from the cut downwards,
fish flapping; the lake bursting through a gap; the shore line closing and the far half draining to mud and then meadow; frost running over a
lake with a crackle and geese skidding; the ground lifting with its sheep still on it; the lake following its word through a gap; the map turning and the whole valley with it, every signpost swinging upright; the paper folding and
the valley closing like a book; a lake standing up out of the word LAKESIDE.

---

## 10. Sound

Everything is synthesised in the browser with Web Audio (R19: nothing is ever told by sound alone).

- **The hand.** Nib on laid paper (filtered noise shaped by speed and direction), rubber squeak and crumbs, paper slip and pin, folds.
- **The land.** Water has size: trickle, river, lake. Ice cracks in descending pings. Trees arrive as a rustling run. Birds, sheep, a bull, owls,
  wind; each belongs to a place and is heard from where it is.
- **The post.** Boots on grass, snow, wood, stone; the letterbox flap; the *thunk* of the postmark, which should be the most satisfying sound in the game.
- **The music is the map.** One slow folk-like theme per chapter, played by plucked strings. Every name on the sheet has its own instrument:
  LAKE a harp in broken chords, HIGH a far horn, COLD glass bells, HERE a tin whistle: you. In your own place an instrument plays close by; with a line between, it is heard as from the next room. So pushing a word
  through a gap can be heard. The chord changes when two names meet in one place. A quarter turn of the map starts the tune from another note; a fold leaves out the bars that are folded away.
- **Waves play the map.** As a change sweeps across the land, the trees, letters and points it passes ring notes of the current chord.

---

## 11. Kindness

- **Undo and reset** are instant, unlimited and saved with the game (R12).
- **Any open letter can be put back.** After the first four sheets at least two letters are always open; a chapter opens when most of the last one is
  delivered, not all of it (R14).
- **Hints are the mapmaker's sketches** (R15). Ask, and in this order: (1) a pencil ring appears round the part of the sheet that matters, with a
  question of a few words; (2) a **scrap**, a tiny playable map of a few cells that holds only the idea; (3) one dashed pencil stroke, the first of a solution.
  After that, and only if asked again: "Send it by carrier", which marks the sheet delivered by hand and lets you move on. No penalty and no comment.
- **Never hint uninvited.** After several minutes without progress the pencil in the margin rolls a little. That is all.
- **Wrong answers get their own theatre** (R16): flood yourself and the postie sits on an islet with an umbrella; lift the wrong hill and they look down on the letterbox they were bringing the letter to.
- **Access** (R19): patterns with every colour, reduced motion (waves become short fades), larger lettering, mouse-only play, remappable keys, separate
  volumes, nothing timed.

---

## 12. Numbers to start from

| Thing | Start value |
|---|---|
| First land change possible | under 10 s from "play", first sheet needs one press |
| Commit after press | same frame |
| Water wave | 7 cells/s; a drained river empties downstream at 9 |
| Frost, rising ground | 5 cells/s |
| A quarter turn, a fold | 0.9 s, follows the hand while it is held |
| Whole change of a sheet, longest | 1.6 s; you can walk on a spot as soon as the wave has passed it |
| Undo | the wave runs backwards at double speed; undo can be pressed again at once |
| Walk | 3.5 cells/s; run 6 when the way is longer than 4 cells |
| Letter delivered to next sheet playable | under 4 s, skippable |
| Fresh lines per sheet | one; two on very few |
| Sheets | 4 × 1 to 6 × 4 cells |
| Frame time | 60 fps at 1080p on integrated graphics; a quality switch and automatic resolution below that |

---

## 13. Big choices and the findings they answer

| Choice | Answers |
|---|---|
| Paper and land side by side, never a separate map screen | R2, R11: Carto's "constantly opening the map"; "just watch the video" |
| Rub out the river on the first press of the game | R1: 14-minute median demo; long intros lose creators |
| Lines on a hidden lattice, ghost stroke first | R8: Okami's failed strokes; circles that did not close |
| **One line of ink**, never more | R9: Crayon Physics' one solution for everything; measured: each extra line makes good sheets several times rarer. And it is a sentence people can repeat |
| Names fill places, and are pushed, not placed | R4, R10: one visible rule instead of a description to match; the result can be foreseen by following the lines |
| One new sentence per chapter, each with something new for the hands; tools return in combination | R5, R6: Maquette and Superliminal, the "underused idea" charge |
| HERE, LAKESIDE, THERE, NORE, NOW HERE | R7: The Witness and Tunic, knowledge that rewrites what you saw |
| Postie, envelopes, pencil notes | R17: weak stories were the commonest complaint after length; Portal's voice kept people going |
| The Angler as the one optional goal | R14: too hard and too easy at once; R16: he makes wrong answers funny |
| Draw the way home; the whole map as you left it | R18: Portal's best-loved scene; a picture to show |
| Scraps as hints | R15: Can of Wormholes; Filament without hints |
| Small sheets, quick walking, wheel to undo | R11: waiting and walking complaints |
| Living engraving, own lettering | R20: "looks like a tech demo"; creators pick the visually striking |

**How this is not Carto:** no tiles, no matching of edges, no riddle that describes a place. One sheet of paper; you change its ink and push its words.
**How this is not Paper Trail:** folding is one chapter, and it does only what folding does to a *map*: hides what is written and brings two far edges together.
**How this is not Baba Is You:** words never form sentences and never change a rule. A word is a thing with a width that lies in a place.

---

## 14. Technology

- **TypeScript** throughout, **three.js** (MIT licence) for drawing. One canvas for paper and land, because they share the same shapes, clocks and textures; that sharing
  is the art direction. No game engine, no physics.
- **The rules are a pure module** with no screen in it: state in, state out. The game, the solver, the tests and the hint scraps all call the same code.
- **All art, lettering, sound and music are generated by code** at load time. No downloaded assets are planned; if one is used it must be CC0 and listed in `credits.md`.
- **Build:** one folder of static files that runs from any web address or from disk, published as a private artifact, and ready to wrap as a desktop app.
- **Test mode from the first build:** a script can open any sheet, read the state, move the real mouse and keys, step time by hand and take pictures.
- Saves live in the browser's own storage, with every access guarded; a save can also be copied out as text.

---

## 15. What we do not know yet

| Question | Who answers it |
|---|---|
| ~~Is "a name fills its place up to the lines" as plain to others as to us?~~ | Yes: the blind player of sketch B wrote it down unasked after two sheets |
| Do turning, folding, COLD, HERE, namesakes and long names each hold six different points? | A designer with the solver for each, then a blind player on the plain bench, before the art for it is made |
| Can the land turn by a quarter and still look drawn? | The stage and the ground, milestone 1, shown in one strip |
| Is a square lattice under wobbly lines noticed or resented? | Blind players and the critic, milestone 1 |
| Does somebody cut LAKESIDE in the first hour by accident, and what do they think? | Blind players, every milestone |
| Is the music pleasant for four hours? | The user; we can only measure it |
