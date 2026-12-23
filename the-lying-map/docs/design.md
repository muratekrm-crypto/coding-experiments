# Design: The Lying Map

Version 1, 23 December 2026. Written before any game code. **R1** to **R20** are the design rules at the end of
[`research.md`](research.md); every big choice here names the finding it answers (table in section 13).

Two things in this file are still open on purpose:

- **Section 2 is the leading candidate, not a verdict.** Milestone 0 sketches it against four rivals with plain shapes and
  records the result in section 2.6. If another set wins, sections 2 to 4 are rewritten before anything is built.
- **Chapters 4 to 8 each add one sentence.** A sentence goes into the game only after a plain sketch has yielded at least six
  puzzles with different points. If it does not, the chapter is cut or replaced.

---

## 1. The game in six lines

You are the new postie. In the dead-letter drawer you find a parcel nobody could deliver: a folded map and a pen.
The map is full of lies, and the land believes it.
On the left of the screen lies the paper. On the right lives the land it describes. They are never apart and never disagree.
On every panel of the map stands a red letterbox you cannot reach. Change what the map says until you can.
Rub out a river and it runs dry. Lift the word LAKE off the paper and the lake is gone. Fold the sheet and two far shores touch.
In the middle of the map is a village the mapmaker once hid from an army by writing one word over it: NOWHERE.

**The feeling we are after:** a small, wry kind of omnipotence. You are a god with a very small bottle of ink.

---

## 2. The rules of the map

### 2.1 What the player learns, in the player's words

The base game is seven sentences. They are never shown as a list; each is met alone, on a sheet where it is hard to miss.

1. **Every line stops a name.**
2. **A name fills its place, right up to the lines.**
3. **A place is everything it is called.**
4. **A river joined to a spring runs with water, and water stops you.** Any other blue line is only a dry bank.
5. **A road carries you over anything.**
6. **Ink is never lost.** What you rub out, you can draw again, in the same colour.
7. **The land never hurts you.** Whatever happens, there is dry ground under your feet.

"Lines say where. Names say what." Everything else in the game is a consequence.

### 2.2 The exact rules (this is what the code implements)

**The sheet.** `W × H` cells (4 × 3 up to 9 × 7). *Points* sit at cell corners. *Edges* join neighbouring points. The frame round
the sheet stops names and feet. The points are nudged off the square grid by a fixed amount per sheet, so nothing looks like graph
paper; topology stays square, which keeps every line drawable and every puzzle checkable by a solver.

**Lines.** Each edge holds at most one line:

| Line | Look on the map | Stops names | Stops feet | Can be fresh |
|---|---|---|---|---|
| River | blue | yes | only while *wet* | yes |
| Road | brown | yes | no, it carries them | yes |
| Hedge | thin, dotted, black | yes | no (there is always a stile) | no |
| Cliff | thick, hatched, black | yes | yes | no |

**Fresh or printed.** *Fresh* ink is wet, thick and glossy; it can be rubbed out and drawn again. *Printed* lines are flat and fine;
they stay. Only a few edges on a sheet are fresh, and the player can count them at a glance. The number of fresh edges of each colour
never changes: on the paper or in the pen.

**Wet.** A river edge is wet if a chain of river edges joins it to a printed *spring*. Everything else about flow is decoration.
Cut a river near its spring and all of it below the cut runs dry. A dry river still stops names.

**Places.** A *place* is a maximal set of cells joined without crossing a line. (Feet may cross a bank or a hedge; names may not.)

**Names.** A name sits in one cell and belongs to the whole place around it. *Printed* names stay put. *Loose* names are paper slips on
a pin: lift one and the land forgets it at once, drop it in any cell. A place may have several names.

| Name | The place becomes | Feet |
|---|---|---|
| *(none)* | bare meadow | walk |
| **LAKE** | open water | stopped |
| **WOOD** | thicket | stopped |
| **BULL** | a field with a bull in it | stopped (you are a postie, not a fool) |
| **WINTER** | frost and snow; water in or beside it freezes | walk |
| **NIGHT** | dark; what is awake falls asleep | walk |
| **HIGH** | lifted one storey, with whatever stands on it | walk, but not up or down its edges |

**Names together.** Common sense decides, and each pair is shown once where nothing is at stake before a puzzle needs it.

| Pair | Result |
|---|---|
| LAKE + WINTER | ice: you can walk |
| LAKE + WOOD | the trees float: a log-jam you can walk |
| BULL + NIGHT | the bull sleeps: you can walk |
| wet river beside WINTER | frozen: you can cross it |
| any other pair | both, side by side; if either stops you, you are stopped |

So every obstacle has a natural answer, and LAKE is both an obstacle and an answer.

**Compound names.** Two printed names in neighbouring cells are lettered as one word, as on real maps: LAKEWOOD, WINTERWOOD, HIGHLAKE.
A line between the two halves parts them. (This prepares the last puzzle of the game.)

**Feet.** You move freely inside cells. From a cell you may step to a neighbour if the edge between is not a cliff and not a wet,
unfrozen river; if the neighbour's place can be walked; and if both are at the same height. From any road edge you may step to any
walkable cell beside it, at either height (a road along a drop is a stair), and to any road edge that shares a point with it (a road
that crosses a river at a point is a bridge; one that crosses a cliff is a cutting).

**Dry ground.** If the place you stand in turns into something that stops you, you keep an islet, a clearing or a haystack exactly where
you are, and you may step off it to any neighbour the rules allow. If the ground rises, you rise with it.

**Delivery.** Step into the letterbox's cell. The sheet is done, and stays done.

**The Angler.** Every sheet also holds a man sitting on a stool with a rod. If he has water when the letter is delivered (his place is a
LAKE, frozen or not, or a wet river touches his cell) he catches a fish and you get a **stamp**. That is the only optional goal in the
game, one sentence long, and it turns most sheets into a second, harder puzzle: *cross the water without costing him his.*

### 2.3 What never happens

- No gesture is ever interpreted, no shape recognised (R8). A line is drawn on the edge that is already glowing, or not at all.
- No timing, no quick hands, no death, no damage, no enemies that chase (R12, R19).
- No sheet has a private rule (R4). If a puzzle needs one, the puzzle goes.
- No counter of moves, no par, no score.
- Ink is never given, bought, found or refilled during a sheet (R9).

### 2.4 Known "one trick for everything" dangers, and the answer to each

| Universal trick | Why it would spoil the game | Answer |
|---|---|---|
| *Bottle the word*: fence in the one cell that holds LAKE | Solves any lake | It costs four edges in the open. It gets its own sheet as a discovery; afterwards the solver proves each sheet has too little ink for it, unless it is the point |
| *The diving bell*: fence in yourself and walk the dry box across | Crosses anything | Same: one sheet makes it the solution, the rest cannot afford it |
| Endless shuffling of long rivers | Any drawing becomes possible | Only a few edges are fresh; the rest is printed |

### 2.5 The rivals that milestone 0 must beat

Each is built with plain shapes, a solver and six to eight puzzles, by a separate agent told to make *its* rules win.

| | Rules in one line | The hope |
|---|---|---|
| **A. Stamps** | The map holds marks (bridge, hill, tree, house). Where a mark is, the thing is. Move the marks | Simplest to grasp |
| **B. Lines and names** | Section 2.1 | Topology plus meaning: two simple halves that multiply |
| **C. Contours** | Every closed loop lifts what is inside it by one step; a gap lets it sink; water fills the hollows | One rule, and hills that rise the moment a loop closes |
| **D. Loose ink** | Paint and lift watercolour freehand; a fixed volume of ink; what is blue is water, brown is ground, green is wood | Total freedom of the hand |
| **E. The key** | The drawing cannot be touched. Only the legend can: change what each sign *means* | The strangest thought |

**How we choose.** For each sketch: how many sentences does it need? How many of its puzzles have a point that the others do not? Does the
solver prove that the point is needed? Does a blind player explain the rule correctly after two sheets? Is the bare toy worth playing
with? Would a stranger watching over your shoulder see what happened? The winner has the most *different* surprises per sentence. A loser's
best idea may join the winner as a chapter.

### 2.6 Result of the sketches

*To be filled in at the end of milestone 0.*

---

## 3. The pen

The most dangerous part of the game, because drawing invites the question "why didn't that count?" (R8). The answer is a pen that shows
its intention before it touches the paper.

1. **Dots come up to meet the nib.** Within about a cell and a half of the pen, faint survey dots fade in at the points. Elsewhere the
   paper is clean.
2. **The nearest edge answers.** Blank edge and ink in the pen: a pale ghost stroke lies exactly where the line will go. Fresh line: it
   glistens and the pen turns over to its rubber end. Printed line: a tiny padlocked shiver and a dry *tick*; it plainly will not move. No
   ink: the ghost is a dry scratch and the inkwell clinks.
3. **Press, and that edge commits.** Nothing waits for the button to come up. The land starts to change on the same frame.
4. **Keep dragging, and it goes on**, point to point towards the hand, bending through corners like a real stroke. Drag back over the
   last piece and it un-draws. What the first edge was (drawing or rubbing) holds until release, so a stroke never does both.
5. **Strokes are drawn as curves.** Where two edges meet, the ink rounds the corner. Any set of edges looks like a river someone drew. The
   same curve is the bank in the land, the edge of the wash, and the line your boots stop at. Nothing on screen is an approximation of
   anything else.

**Names** are lifted by their pin. While a slip is in the air the land has already forgotten it, and the outline of the place it would fill
is traced under it, on the paper *and* in the land. Let go anywhere on the sheet: it lands in the nearest free cell.

**The inkwell** in the lower margin shows the drops in hand, by colour and by shape (round drops for blue, square crumbs for brown).

**The giant pen.** Whatever the pen does on paper happens in the land at the land's own size. Hover, and the soft shadow of an enormous nib
crosses the fields and the grass bends. Press, and the nib comes down out of the sky and ploughs the river in front of you; the rubber end
descends and scrubs it away. A still picture of that explains the whole game (R2).

**Feet** are moved with WASD or arrows, or by clicking the land, or by dragging your own red HERE marker on the map; you walk there if there
is a way, at about 3.5 cells a second, running if it is far.

**Undo** is Z, or the mouse wheel rolled back, and it includes where you stood. **Reset** is R, and it can be undone.

---

## 4. The order in which ideas arrive

Nine chapters. One new sentence at a time. Every tool is met alone, used twice, then comes back only when something new has changed what it
means (R5). In the folded map each sheet is one *panel*; panels unfold as letters are delivered.

| # | Chapter | New sentence | What the player ends up thinking | Sheets |
|---|---|---|---|---|
| 0 | The parcel | *(title screen)* | "I can move the ink in the title" | 1 |
| 1 | **Waterside** | Lines stop names. Rivers need springs. Ink is never lost | "It isn't a lake. It's the *word* lake, and a shore" | 8 |
| 2 | **Loose names** | Names can be lifted; a place is everything it is called | "Two problems in one place can be one answer" | 7 |
| 3 | **Brown ink** | A road carries you over anything, and is still a line. HIGH | "The bridge is also a dam" | 7 |
| 4 | **Creases** | What is folded away isn't there | "Distance is a property of the paper" | 6 |
| 5 | **Twins** | Two places with one name are one place. BULL, NIGHT | "I can touch the sea from a puddle" | 6 |
| 6 | **The key** | The key says what the lines mean | "I can't move the cliff, but I can change what a cliff *is*" | 6 |
| 7 | **Not to scale** | The land changes size; you don't | "I was the thing that was too small" | 5 |
| 8 | **Both ways** | *(nothing new: it was always so)* | "The land has been writing on the map all along" | 7 |
| 9 | **Nowhere** | *(nothing new)* | "It says NOW HERE" | 4 + the last sheet |
| ✉ | **Dead letters** | none; the hard ones | for people who want more | about 12, spread |

About 57 sheets on the road, 12 beside it. At four to five minutes each that is four to five hours, plus stamps and dead letters.
Numbers follow the puzzles, not the other way round: a sheet nobody would miss is cut (R6).

### 4.1 Waterside, step by step (the first area)

| Sheet | The point | What teaches it |
|---|---|---|
| 1 | Rub out a river and walk through | A river of fresh ink stands between you and the box. Anything you do to it works |
| 2 | Draw a line and hold back a lake | The shore has a gap; you hold one drop; the lake lies across your path. Closing the gap dries your side |
| 3 | Cut a lake, and the half without the name dries | The lake's shore is printed: you cannot open it, only cross it with a line |
| 4 | Cut the river upstream; the dry bed still holds the lake | Rubbing the near bank floods you (and is funny); rubbing it higher up opens the whole bed |
| 5 | The same ink twice | Cross, then take the line with you |
| 6 | Bottle the word | The lake is too wide to cut; the word is small |
| 7 | The diving bell | Fence yourself in and let the lake come |
| 8 | Finale: a slip of paper reads WINTER | Everything so far, and the first loose name: do *not* keep the lake out of winter; let it in |

The exact layouts are found with the solver and changed by blind play. The *points* are what this table fixes.

### 4.2 Pairs

`docs/puzzles.md` will list every pair of tools and the sheet that owns it. A pair with no good puzzle is noted as tried.

---

## 5. What changes what you think the map is

The game has one great reversal and three small ones; all are true from the first minute (R7).

**Both ways (chapter 8).** For seven chapters the pen commands and the land obeys. But "the map and the land always agree" has no
direction. Every loose name has stood in the land all this time as a wooden signpost. In chapter 8 a tea stain covers part of the paper,
the pen cannot touch what is under it, and the player finds that the postie can simply *pick the signpost up*. Carry WINTER and winter walks
with you: the lake freezes under each step and thaws behind. On the map, the word crawls along under its own power. Go back to the
first sheets and it works there too. It always did.

**It was always one sheet (chapter 9).** The panels you solved one by one are panels of one folded map. When it lies open, the frames
between them are gone. Your own old solutions are now each other's neighbours: a lake you left against an edge pours into the next panel.

**The word (the last sheet).** The middle of the map is blank but for one long word, lettered one letter to a cell: N O W H E R E. The player
knows that a line parts a name. The player's own marker has said HERE since the first sheet. One line, between the W and the H.

**The title.** On the title screen the title is written in fresh ink. The Y of LYING is a V standing on a stem. Move the stem one
place to the left: THE LIVING MAP. Ink is never lost. It can be done in the first second of the game; the end sends you back to look.

---

## 6. World and story

**Where.** One valley, seen panel by panel: water-meadows, a beech wood, sheep, a mill, cottages with smoke, a chapel, stone bridges, a
coast far off. No century in particular; a bicycle would not surprise you. Panels of one chapter share a mood and a light.

**Who.** The **postie**: small, brisk, red cap, satchel, never named, always "they". The **Angler**: on a stool with his rod on *every*
sheet, fishing in whatever the land has become: a lake, a snowdrift, a wood, the dark. He is barefoot. He is the running joke. And the
householders whose letters you bring, each known only by an envelope.

**The envelope is the title of the sheet.** "Mr Pym, The Far Bank." "The Misses Larch, Behind the Lake." "The Occupier, Dry Cottage (formerly
Wet)." Ten words at most: a name, a joke, and a nudge towards the point.

**The notes.** In the margin of most sheets, in pencil, a line from the mapmaker: dry, fond, a little bossy. At most twelve words, never
instructions. "Rub something out. Go on." "You never could wait for a ferry." "You forgot your boots again, didn't you."

**What happened.** Long ago an army was coming up the valley. The mapmaker, Hanne, drew them a map with lies in it, and the land believed
her: a lake where the road was, winter in June. Over her own village she wrote the biggest lie, and it vanished with her in it. It worked.
Nobody has found it since. But one man was out fishing that day.

**What the player slowly sees.** The notes were never written to the postie. They were written to *him*. The parcel in the dead-letter
drawer is addressed, under forty years of rubber stamps: "To Joss, by the water." He has been sitting on every sheet since the first. The
game never says so until the end; it leaves the boots, the ferry and the water lying about for people, and their chat, to put together.

Rules for the writing (R17): never blocks play, never explains a puzzle, never longer than a glance. The whole game holds under 900 words.

---

## 7. The ending

Easy, huge and personal (R18).

1. **NOW | HERE.** The player draws one line. A bell rings, a clock starts, and round the red marker the village unfolds out of white paper: roofs, smoke,
   washing on lines, people in mid-step picking up where they stopped. Hanne looks up.
2. **Draw him the way home.** The rest of the great sheet is blank. The inkwell overflows: for the first time there is no limit, and every
   name in the game lies loose in the margin. Across the sheet sits Joss. He reels in, and for the first time he stands up. Whatever the
   player draws between him and the village is the land he walks home through. Nothing can go wrong: if you leave him a lake, he is delighted.
3. **Write its name.** Nobody remembers what the village was called. A blank slip, a cursor, the keyboard. What the player types goes up on the
   signpost. (The land believes whatever it says: type LAKE, WINTER, NIGHT or NOWHERE and see.)
4. **The whole map.** The camera rises, and there is the entire valley, every panel as *this* player left it, rivers moved, lakes cut, winters
   misplaced, all alive at once. The credits are written along its rivers. The picture can be saved.
5. **The title screen**, with one line of fresh ink in it.

After that: every sheet stays open, the missing stamps are marked, and **Spare paper**, a blank sheet with all the ink and names, waits on the
title screen for people who just want to play God.

---

## 8. The screen

One view, always (R2, R11). No map key to press, no menus between the two halves.

- **Left, 44%: the paper.** A real sheet with weight and curl, lying a little askew. Inside the frame: the map. In its margins, everything
  a game usually puts in a HUD: the envelope (title), the pencil note, the key, the inkwell, undo and reset as small pencil marks.
- **Right, 56%: the land.** A living diorama, same way up as the map, seen from the south at about 50 degrees. It runs under the paper's edge
  and fades into white, unfinished pencil at the horizon.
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
| Prussian blue | fresh river, lake | line `#1B4B8F`, wash `#6FA6C4` |
| Burnt sienna | road | line `#8E4A22`, wash `#C98F5A` |
| Sap green | wood, meadow tint | `#5E7A3B`, `#A9B772` |
| Ochre | high ground | `#D3A95A` |
| Frost | winter | `#E4EEF3`, shadow `#9FB4CF` |
| Indigo | night | `#2C3160`, lamp `#F4C35A` |
| Vermilion | you, letterbox | `#D6402B` |

Nothing is told by colour alone (R19): each name has its own pattern (wave, tree, flake, star, hachure, hoof), and wet, dry, fresh and printed
lines differ in shape.

**What must feel like magic** (each gets its own strip of frames to study at every milestone): the river draining from the cut downwards,
fish flapping; the lake bursting through a gap; the shore line closing and the far half draining to mud and then meadow; frost running over a
lake with a crackle and geese skidding; a wood pushing up tree by tree; the ground lifting with its sheep still on it; the paper folding and
the valley closing like a book.

---

## 10. Sound

Everything is synthesised in the browser with Web Audio (R19: nothing is ever told by sound alone).

- **The hand.** Nib on laid paper (filtered noise shaped by speed and direction), rubber squeak and crumbs, paper slip and pin, folds.
- **The land.** Water has size: trickle, river, lake. Ice cracks in descending pings. Trees arrive as a rustling run. Birds, sheep, a bull, owls,
  wind; each belongs to a place and is heard from where it is.
- **The post.** Boots on grass, snow, wood, stone; the letterbox flap; the *thunk* of the postmark, which should be the most satisfying sound in the game.
- **The music is the map.** One slow folk-like theme per chapter, played by plucked strings. Every name on the sheet brings its own instrument:
  LAKE a harp in broken chords, WINTER glass bells, WOOD a low reed, HIGH a far horn, NIGHT a hushed pad and crickets, BULL a bassoon with ideas above its
  station. Lift the name and its instrument leaves. The chord changes when two names meet in one place.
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
- **Wrong answers get their own theatre** (R16): flood yourself and the postie sits on an islet with an umbrella; let the bull out and they are up a haystack.
- **Access** (R19): patterns with every colour, reduced motion (waves become short fades), larger lettering, mouse-only play, remappable keys, separate
  volumes, nothing timed.

---

## 12. Numbers to start from

| Thing | Start value |
|---|---|
| First land change possible | under 10 s from "play", first sheet needs one press |
| Commit after press | same frame |
| Water wave | 7 cells/s; a drained river empties downstream at 9 |
| Frost, wood, night | 5 cells/s |
| Whole change of a sheet, longest | 1.6 s; you can walk on a spot as soon as the wave has passed it |
| Undo | the wave runs backwards at double speed; undo can be pressed again at once |
| Walk | 3.5 cells/s; run 6 when the way is longer than 4 cells |
| Letter delivered to next sheet playable | under 4 s, skippable |
| Fresh edges per sheet | 1 to 5 per colour |
| Frame time | 60 fps at 1080p on integrated graphics; a quality switch and automatic resolution below that |

---

## 13. Big choices and the findings they answer

| Choice | Answers |
|---|---|
| Paper and land side by side, never a separate map screen | R2, R11: Carto's "constantly opening the map"; "just watch the video" |
| Rub out the river on the first press of the game | R1: 14-minute median demo; long intros lose creators |
| Lines on a hidden lattice, ghost stroke first | R8: Okami's failed strokes; circles that did not close |
| A few fresh edges, ink conserved | R9: Crayon Physics' one solution for everything |
| Names fill places | R4, R10: one visible rule instead of a description to match; the result can be foreseen by following the lines |
| One new sentence per chapter, tools return in combination | R5, R6: Maquette and Superliminal, the "underused idea" charge |
| Signposts were labels all along; NOW HERE | R7: The Witness and Tunic, knowledge that rewrites what you saw |
| Postie, envelopes, pencil notes | R17: weak stories were the commonest complaint after length; Portal's voice kept people going |
| The Angler as the one optional goal | R14: too hard and too easy at once; R16: he makes wrong answers funny |
| Draw the way home; the whole map as you left it | R18: Portal's best-loved scene; a picture to show |
| Scraps as hints | R15: Can of Wormholes; Filament without hints |
| Small sheets, quick walking, wheel to undo | R11: waiting and walking complaints |
| Living engraving, own lettering | R20: "looks like a tech demo"; creators pick the visually striking |

**How this is not Carto:** no tiles, no rotating or matching of edges, no riddle that describes a place. One sheet of paper; you change its ink and its words.
**How this is not Paper Trail:** folding is one chapter, and it does only what folding does to a *map*: hides what is written and brings two far edges together.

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
| Is "a name fills its place up to the lines" as plain to others as to us? | Blind players of sketch B, milestone 0 |
| Do creases, twins, the key and scale each hold six different puzzles? | A plain sketch each, before their chapter is built |
| Is a square lattice under wobbly lines noticed or resented? | Blind players and the critic, milestone 1 |
| Is the music pleasant for four hours? | The user; we can only measure it |
