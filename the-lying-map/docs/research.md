# Research: puzzle games built on one strong idea

Read on 23 December 2026. This file answers five questions (sections 1 to 5), then turns the answers into
numbered design rules (section 6) that `design.md` refers to as **R1** to **R20**.

**How to read it**

- Lines under **Sources say** come from a page we read. Text in "quotation marks" is that page's own wording; the
  rest is our paraphrase. Every line links its page.
- Lines under **We infer** are ours. No source says them.
- Steam review tallies such as "7 of 10" are *our* count over the ten most helpful English reviews that the page shows
  without scrolling. They show which complaints exist, not how common they are among all players. "Hours" is the figure
  Steam prints on the review.
- We take lessons, not material. No name, puzzle, picture, text or sound from these games goes into ours.

**What we could not read:** the Steam review API (redirects automated requests), and the pages of NME, Wireframe,
TouchArcade, Thinky Games, God is a Geek, Destructoid and Red Bull (blocked or empty). PC Gamer's and GamesRadar's
Viewfinder reviews arrived without their body text. We did not watch streams; the streaming section rests on articles.

## The games we looked at

| Game | One idea | Reception we saw | Why it is here |
|---|---|---|---|
| Baba Is You | Rules are words you push | Hit; IGF winner | Depth from rewriting rules, and where it exhausts people |
| Viewfinder | A photo becomes the place in it | 92% of 6,564 reviews | The strongest "wow" clip, and the "too easy, too short" ceiling |
| A Monster's Expedition | Logs roll until they stop | 94% of 1,660 | Calm open world, one rule dug deep |
| The Witness | Draw one line, learn what it means | Metacritic 86-88 | Wordless teaching; a world that hides a second layer |
| Portal | Two linked holes | Classic | Training, gating, and a finale found by playtests |
| Carto | Rearrange map tiles | 95% of 1,726 | The closest relative: must be clearly different |
| Paper Trail | Fold the level's paper | 94% of 760 | Owns "fold the play space, see its back" |
| Cocoon | Carry worlds inside worlds | Praised | Teaching with no text; polishing wrong answers |
| Patrick's Parabox | Boxes that contain themselves | Praised | Showing a system instead of stumping the player |
| Gorogoa | Rearrange living pictures | 9/10 and 6/10 | What strict limits on the player buy; length complaints |
| Tunic | A manual you find page by page | Praised | A paper object that changes what you believe |
| Can of Wormholes | Worm-pushing | 98% of 573 | Hints you *play* |
| The Pedestrian | Rewire signs | Praised | Steady new uses of one idea, and a loved finale |
| Superliminal | Size is what it looks like | Metacritic 74-80 | Viral demo, then "the same puzzle 50 times" |
| Maquette | A model that contains you | 70% of 644 | **Lukewarm**: a great idea left unused, slow to execute |
| A Fold Apart | Fold the stage | 76% of 102 | **Lukewarm**: too many ways to manipulate, few ideas |
| Storyteller | Build stories from panels | Loved idea | Refunded for length |
| Filament | Wrap a wire round pillars | 85% of 633 | Lost players to difficulty with no hints at launch |
| The Plucky Squire | A hero leaves his book | Mixed on design | Hand-holding |
| Scribblenauts, Crayon Physics, Okami | Free writing / drawing | Loved, with a catch | What freedom of input does to puzzles |

---

## 1. What hooks players in the first ten minutes, and what keeps them until the end

### Sources say: the hook

- Viewfinder began as a clip of walking into a photograph. PC Gamer's piece at the time counted "50k retweets and 150k
  likes" and opened with "just watch the video"
  ([PC Gamer, 2020](https://www.pcgamer.com/take-a-picture-then-walk-into-it-in-this-must-see-game-tech-experiment/)).
- Of the finished game: "The core puzzle mechanic of Viewfinder is immediately visually fascinating"
  ([Game Informer](https://www.gameinformer.com/review/viewfinder/short-and-smart)).
- Superliminal grew from a student demo whose post became one of the most upvoted ever in r/gaming at that time
  ([Wikipedia](https://en.wikipedia.org/wiki/Superliminal_(video_game))).
- Carto's praise names the same instant: "there's a magical feeling in seeing your makeshift terrain instantly come to
  life" ([Game Informer](https://www.gameinformer.com/review/carto/carto-review-putting-the-pieces-together)).
- In a survey of 130 Steam demos, linear games had a median playtime of 14 minutes; "Short, linear games are a harder
  sell" ([How To Market A Game, 2022](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)).
- A creator lists what makes him drop a game early: "meaningless & long tutorials", poor performance, long intros
  ([Wanderbots](https://www.wanderbots.com/blog/how-do-i-decide-what-to-cover)).
- Paper Trail players who left, left fast: refunded at 0.3 hours, "I didn't find the puzzle mechanic compelling"; others
  stopped at 0.8 and 1.1 hours ([Steam](https://steamcommunity.com/app/1889740/negativereviews/?browsefilter=toprated&filterLanguage=english)).

### Sources say: staying to the end

- Steady newness. Viewfinder "never lingers on the same mechanic for too long and introduces new ideas up to even the
  final level" ([Game Informer](https://www.gameinformer.com/review/viewfinder/short-and-smart)). Of The Pedestrian: it
  "doesn't necessarily get harder, it simply...changes"
  ([Steam](https://steamcommunity.com/app/466630/positivereviews/?browsefilter=toprated&filterLanguage=english)).
- Traynor on Parabox: the player's motivation is "to see more of the system! What new mechanic or setup is around the
  next corner?" He shipped 364 puzzles and left over 600 drafts unused
  ([GDC 2024 slides](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Traynor_Patrick_SystemCentricPuzzle.pdf)).
- Having somewhere else to go. "if you're stuck on one puzzle, there's usually another elsewhere that you can try
  instead" ([A Monster's Expedition team](https://www.gamedeveloper.com/game-platforms/the-relaxing-open-world-puzzle-design-of-i-a-monster-s-expedition-i-));
  7 of 10 top positive reviews credit that open structure
  ([Steam](https://steamcommunity.com/app/1052990/positivereviews/?browsefilter=toprated&filterLanguage=english)).
- A second layer. Witness fans: "when you think you got them all - then you discover another layer of puzzles"
  ([Steam](https://steamcommunity.com/app/210970/positivereviews/?browsefilter=toprated&filterLanguage=english)).
- Portal's team found the puzzles alone "started to get a little dry" after 15 to 30 minutes, and added a voice
  ([Game Developer, 2008](https://www.gamedeveloper.com/design/thinking-with-portals-creating-valve-s-new-ip)).
- A finale. The Pedestrian: "the ending puzzle was amazing and changed my whole opinion on the overall experience"
  ([Steam](https://steamcommunity.com/app/466630/positivereviews/?browsefilter=toprated&filterLanguage=english)).

### We infer

- The hook is not "a puzzle". It is **one impossible cause and effect that needs no explanation**, seen in the first minute.
  Ours is ready-made: rub out a river on paper, and the real river drains.
- Median demo time is about a quarter of an hour. The first map change has to come in the first *seconds*, the first
  "wait, does that mean…" within three minutes, and a second kind of map change inside ten.
- After the hook, people stay for the *next thing the idea can do*. New uses must keep arriving until the last level.

---

## 2. How rules are taught without words, combined, and retired

### Sources say: teaching

- Kim Swift's order: "teach a skill by itself, with very few distractions. Then you reinforce it", "at least twice", then
  combine for the "a-ha" ([Game Developer, 2012](https://www.gamedeveloper.com/design/10-years-of-design-lessons-from-em-portal-em-s-kim-swift)).
- Valve's *gate*: a spot where "a solid understanding of key gameplay concepts is required for success", and also "a
  mandatory pause in the action" so that players notice something
  ([Portal commentary](https://theportalwiki.com/wiki/Portal_developer_commentary)).
- "Overwhelmed players tend not to digest new information"; when Chamber 08 held too much, "we inserted two test chambers
  before this one" (same page). When players learn the wrong thing, "It's not the player's fault -- it's your fault"
  ([Swift](https://www.gamedeveloper.com/design/10-years-of-design-lessons-from-em-portal-em-s-kim-swift)).
- Cocoon "never explicitly explains anything"; its concepts form a "mental staircase", and when testers slipped the
  designer would "inject an extra step"
  ([1](https://www.gamedeveloper.com/design/the-challenges-of-laying-worlds-upon-worlds-in-puzzle-game-cocoon),
  [2](https://www.gamedeveloper.com/design/mental-staircases-and-paradoxical-suitcases-crafting-the-world-hopping-puzzles-of-cocoon)).
- An analysis of Parabox's opening: "a maximum of one new concept in a level", and a first level that is "Impossible to
  mess up" ([Siddarth RG](https://siddarthrg.substack.com/p/tutorial-design-of-patricks-parabox)).
- The Witness: puzzles teach the rules; "there is no text or dialogue directly explaining a puzzle's rules"
  ([Wikipedia](https://en.wikipedia.org/wiki/The_Witness_(2016_video_game))). Kotaku's reviewer on replaying: "The game has
  changed me" ([Kotaku](https://kotaku.com/the-witness-the-kotaku-review-1754919626)).
- The danger: "five or six puzzles deep into a chain of puzzles only to realise I didn't understand the mechanic"
  ([The Orange Duck](https://theorangeduck.com/page/witness)).

### Sources say: finding and combining

- Teikari works backwards: "I reverse-engineered a level that required the use of that interaction"
  ([Game Developer, 2019](https://www.gamedeveloper.com/design/designing-i-baba-is-you-i-s-delightfully-innovative-rule-writing-system)).
  "almost every single level I made had at least one alternative way to solve the level"
  ([MCV](https://www.mcvuk.com/development-news/when-we-made-baba-is-you/)). He blocks those, "or leave them in if I feel
  they're interesting enough" ([Road to the IGF](https://www.gamedeveloper.com/business/road-to-the-igf-hempuli-oy-s-i-baba-is-you-i-)).
- Traynor lists mechanic *pairs* and builds a puzzle from each ("Clone+Empty, Clone+Eat…"), and looks for "things almost
  happen" moments ([GDC slides](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Traynor_Patrick_SystemCentricPuzzle.pdf)).
- His rules for edge cases: natural behaviour first, then whatever makes better puzzles, then whatever is easiest to
  remember ([Game Developer, 2023](https://www.gamedeveloper.com/design/patrick-s-parabox-)).
- Cocoon's best trick needed no new code: "it's literally just a case of using the mechanics that already exist"
  ([Game Developer](https://www.gamedeveloper.com/design/mental-staircases-and-paradoxical-suitcases-crafting-the-world-hopping-puzzles-of-cocoon)).

### Sources say: retiring

- Traynor aimed for "not under-exploring, but also not overstaying its welcome"
  ([Game Developer](https://www.gamedeveloper.com/design/patrick-s-parabox-)).
- Cocoon cut a whole area; "the house of cards did not fall when removing it, which makes me ask: why is it then here to
  begin with?" ([Remap](https://remapradio.com/articles/a-house-of-cards-built-on-trust-puzzle-design-in-cocoon-2/)).
- Introducing without developing is the commonest charge of all: Superliminal 7 of 10 negative reviews, "the same puzzle 50
  times in a row" ([Steam](https://steamcommunity.com/app/1049410/negativereviews/?browsefilter=toprated&filterLanguage=english));
  Maquette 6 of 10, "the recursion mechanic is criminally underutilized"
  ([Steam](https://steamcommunity.com/app/762840/negativereviews/?browsefilter=toprated&filterLanguage=english)); Viewfinder 5 of 10,
  "It was really good bread, I enjoyed it. But I didn't have a meal."
  ([Steam](https://steamcommunity.com/app/1382070/negativereviews/?browsefilter=toprated&filterLanguage=english)).

### We infer

- There is a narrow road between two ditches: *dropped after one use* (Maquette, Viewfinder) and *repeated without change*
  (Superliminal, late Witness). The way through is **combination**: an old tool returns only when a new one changes what it means.
- A rule should be cheap to state and rich in consequences. If a puzzle needs its own special rule, the puzzle is wrong.

---

## 3. Why people get stuck, quit, refund or complain

### Sources say

| Complaint | Evidence |
|---|---|
| **Guessing instead of deducing** | Carto: "That is not a puzzle game, but a guess game" ([Steam](https://steamcommunity.com/app/1172450/negativereviews/?browsefilter=toprated&filterLanguage=english)); "I happened upon a couple of solutions by pure luck" ([Game Informer](https://www.gameinformer.com/review/carto/carto-review-putting-the-pieces-together)). Paper Trail, 5 of 10: "Try every combo to see which one forms an eligible path" ([Steam](https://steamcommunity.com/app/1889740/negativereviews/?browsefilter=toprated&filterLanguage=english)); "it can be hard to fully predict what any given fold will allow you to see and do" ([Adventure Game Hotspot](https://adventuregamehotspot.com/review/2795/paper-trail)). |
| **Knowing the answer, then waiting** | Paper Trail: "The biggest frustration factor solving puzzles was waiting for her to get where i need her to go" (Steam, as above). Maquette: "the god awful move speed" ([Steam](https://steamcommunity.com/app/762840/negativereviews/?browsefilter=toprated&filterLanguage=english)). Carto: "constantly opening the map to move a tile, take a few steps, rinse and repeat" (Game Informer, as above). |
| **Fiddly execution** | Baba: "stupid fiddly positioning challenges of pushing things around just-so" ([Steam](https://steamcommunity.com/app/736260/negativereviews/?browsefilter=toprated&filterLanguage=english)). Carto, 4 of 10 on the map controls: "only being able to move map pieces with the arrow keys is excruciating" (Steam). |
| **Not knowing if it can be solved yet** | A Monster's Expedition, 6 of 10: unclear where to go, or whether an island is solvable ([Steam](https://steamcommunity.com/app/1052990/negativereviews/?browsefilter=toprated&filterLanguage=english)). A Kotaku reviewer emailed The Witness's author to ask exactly that ([Kotaku](https://kotaku.com/the-witness-the-kotaku-review-1754919626)). |
| **Exhaustion** | Baba, 7 of 10: "I find myself increasingly reluctant to dive back in" (Steam). Its author: "I feel that I failed in a sense, as the game is still considered extremely difficult" ([MCV](https://www.mcvuk.com/development-news/when-we-made-baba-is-you/)). |
| **Too easy or too short for the price** | Viewfinder, 8 of 10 too easy, 6 of 10 too short (Steam). Storyteller refund: "it feels more like a demo, or a 5$ game, not a 20$ one" ([Steam](https://steamcommunity.com/app/1624540/negativereviews/?browsefilter=toprated&filterLanguage=english)). Gorogoa, 6 of 10 short for the price ([Steam](https://steamcommunity.com/app/557600/negativereviews/?browsefilter=toprated&filterLanguage=english)). |
| **Too many ways to act** | A Fold Apart: "I was overwhelmed by all the ways you could fold, twist, and flip a level" ([The Tech](https://thetech.com/2021/01/06/a-fold-apart-review)). |
| **No hints, or hand-holding** | Filament's reviewer stopped because it had "no in-built hint system" at launch ([Buried Treasure](https://buried-treasure.org/2020/04/filament/)). The Plucky Squire "lacks any faith in your ability to figure out solutions" ([Kotaku](https://kotaku.com/the-plucky-squire-zelda-inspiration-too-on-rails-1851653126)). |
| **Story that is weak or in the way** | Maquette 9 of 10, Superliminal 6 of 10, Paper Trail 6 of 10, Viewfinder 5 of 10 (Steam pages above). |
| **Shutting people out** | The Witness: "If you are DEAF, there will be impossible puzzles" ([Steam](https://steamcommunity.com/app/210970/negativereviews/?browsefilter=toprated&filterLanguage=english)). Superliminal: a player stopped from nausea after 40 minutes (Steam). |
| **Losing progress** | Maquette: "I was forced to reset the chapter, losing about 30 minutes of progress" ([Game Informer](https://www.gameinformer.com/review/maquette/maquette-review-put-on-your-shrinking-cap)). |

**On hints that work.** Can of Wormholes gives every stage "an optional alternative mini-stage designed to tease out the key
insight" ([Steam store](https://store.steampowered.com/app/1295320/Can_of_Wormholes/)). Paper Trail's hints replay the folds one
at a time, and reviewers liked them ([VGC](https://videogameschronicle.com/review/paper-trail-is-a-beautiful-puzzler-thatll-turn-your-brain-to-pulp)).

**On free input.** When anything can be drawn, one trick wins: Crayon Physics players were "stuck to the same solution almost
every single time"; "There is just too much freedom in this game"
([Steam](https://steamcommunity.com/app/26900/negativereviews/?browsefilter=toprated&filterLanguage=english)). When drawing must be
*recognised*, it hurts: Okami's brush had "finicky recognition" and "one improperly-drawn stroke means redoing an entire
sequence" ([Nintendo World Report](https://nintendoworldreport.com/review/16579)). A commenter there found the hidden rule the hard
way: circles counted only if the line's centre closed.

**On wrong answers.** "You have to polish those incorrect 'solutions' as much as you polish the actual solution"
([Carlsen](https://www.gamedeveloper.com/design/mental-staircases-and-paradoxical-suitcases-crafting-the-world-hopping-puzzles-of-cocoon));
the game must show "that it never will work… and why" ([Remap](https://remapradio.com/articles/a-house-of-cards-built-on-trust-puzzle-design-in-cocoon-2/)).
Superliminal's testers built sensible solutions that did not work, and the game could not tell them why
([Wikipedia](https://en.wikipedia.org/wiki/Superliminal_(video_game))).

### We infer

- Nearly every complaint is one of three gaps: between **what I did and what the game understood**, between **what I know and
  what I can do about it**, and between **what I was promised and what I got**.
- "Too hard" and "too easy" are the same problem: one difficulty for everybody. A gentle main path with clearly marked harder
  extras answers both.
- A pen is the most dangerous input we could choose. It must never need *recognising*, and it must never be *unlimited*.

---

## 4. What makes these games fun to watch

### Sources say

- Hours watched in the launch month: Blue Prince 4.5M, Inscryption 3.3M, The Talos Principle 2 1.1M. Top channels for Blue
  Prince were CohhCarnage and Northernlion ([Hatchet](https://hatchet.gg/blog/blue-prince-and-puzzle-games-on-live-streaming/)).
- That article's reasons (its own reading): viewers can help, "Receiving hints or suggestions in chat capitalizes on one of
  live streaming's strongest features"; "beating a puzzle game is a badge of honour"; new streamers keep finding old puzzle
  games. Its list of handicaps: slow pace and "little to no replayability" (same page).
- The "difficulty cliff": when a streamer is stuck, "the boisterous vibes of the stream come to a screeching halt"
  ([How To Market A Game](https://howtomarketagame.com/2024/05/22/do-steam-players-like-hard-games-or-accessible-games/); the author
  calls it gut feeling, not data).
- A creator's own filter: "I will almost always go for the most novel, visually striking, or mechanically fascinating games";
  puzzle games get "far less" coverage because of spoilers and because they can be shown once
  ([1](https://www.wanderbots.com/blog/how-do-i-decide-what-to-cover), [2](https://www.wanderbots.com/blog/escaping-game-coverage-limbo)).
- Several solutions: "no two solutions will be the same" ([TechRadar on Viewfinder](https://www.techradar.com/gaming/consoles-pc/viewfinder-review)).
- Baba's author learned solutions he did not know from watching streamers ([MCV](https://www.mcvuk.com/development-news/when-we-made-baba-is-you/)).

**On selling:** pure puzzle games "just don't seem to sell at $15+ on Steam except in outlying examples", and people will not pay
for games that "'look' short or trivial" ([Game Developer, 2020](https://www.gamedeveloper.com/business/the-five-deadly-sins-of-game-attractiveness)).
A failed 3D puzzle prototype was dropped after a tester said "it looks like a tech demo"
([9000 Dimensions](https://newsletter.9000dimensions.com/p/why-our-game-flopped-part-2)).

### We infer

- Good to watch means **legible** (a viewer joining now sees the whole puzzle on one screen), **arguable** (the chat can say "rub
  out *that* bit"), **funny when wrong**, and **quick to retry**. All four are design choices we control.
- Something should be worth spotting that the streamer has missed. That is what makes a chat shout.
- A result the player can show off at the end (their own picture) travels further than a "you win" screen.

---

## 5. Our closest neighbours, and how we stay different

### Sources say

- **Carto.** You slide, lift and rotate square pieces "as needed to change the landscape in real time", and "you can only set two
  pieces next to each other if the adjacent edges match" ([Adventure Gamers](https://adventuregamers.com/?p=186974)). Its starting
  thought was "Like Carcassonne, but you are able to travel on the tile you place" ([Wikipedia](https://en.wikipedia.org/wiki/Carto_(video_game))).
  Many puzzles match a spoken description. The map is a separate screen.
- **Paper Trail.** You fold the *level itself* from its sides and corners; "on the underside is a completely different layout"
  ([VGC](https://videogameschronicle.com/review/paper-trail-is-a-beautiful-puzzler-thatll-turn-your-brain-to-pulp)).
- **The Map Is the Thing** and **Folding Dungeon** fold a map that *is* the dungeon
  ([1](https://store.steampowered.com/app/3532990), [2](https://store.steampowered.com/app/4576650/)).
- **Map Map** is about surveying an island *accurately*; the page does not say the map changes the land
  ([Steam](https://store.steampowered.com/app/2702260/Map_Map__A_Game_About_Maps/)).
- **MAP GAME: Or Something** has you draw maps of levels to get through them; its page does not say how
  ([Steam](https://store.steampowered.com/app/1491540)).
- We found no page describing a separate map whose **lines and place names** you edit to change a land you walk in. Absence from
  our searches is not proof.
- We found no game called "The Lying Map".

### We infer: the lines we will not cross, and the ground that is free

| Already taken | Ours instead |
|---|---|
| Rearranging and rotating pre-drawn tiles with matching edges | One sheet of paper. No pieces. You change the **ink** and the **names** |
| A description to match ("the lake east of the forest") | Never a riddle. The goal is always visible and physical |
| A map screen you open and close | Map and world always on screen together |
| Folding the level to reveal a second layout on its back | Folding only does what it does to a *map*: hides what is written there and brings two far places together |
| The map as a record that should be accurate | The map as a statement that the land has to live up to |

---

## 6. The design rules we draw

Each rule names the finding it answers. `design.md` says how the game obeys it.

**The hook**

- **R1. The impossible thing first.** The player changes the map and sees the land obey within the first ten seconds of play,
  before any text, menu lesson or story. *(1: Viewfinder's clip; 14-minute median demo; creators dropping long intros.)*
- **R2. One screen explains it.** Paper and land are always visible together, in the same colours, so a still image shows cause
  and effect. *(1, 4: "just watch the video"; legibility.)*
- **R3. A toy before a puzzle.** Rubbing out and drawing must feel good with nothing to solve. *(1: Carto's "magical feeling".)*

**The rules**

- **R4. Few rules, each one sentence.** A new chapter may add one sentence. No puzzle gets a private rule. *(2: Traynor's
  edge-case principles; A Fold Apart's overload.)*
- **R5. Every tool stays in the bag.** A tool is introduced alone, reinforced twice, then returns only in combination. List all
  pairs of tools and give each good pair a puzzle. *(2: Swift; Traynor's pairs; the "underused idea" charge.)*
- **R6. Something new until the last sheet.** No chapter outstays its ideas; cut a puzzle whose removal nobody would notice.
  *(1, 2: The Pedestrian; Cocoon's cut area.)*
- **R7. One great reversal.** Late in the game the player learns something that was true all along and that changes what the map
  is. *(1: The Witness's second layer; Tunic's manual.)*

**The pen**

- **R8. Nothing to recognise.** The game never interprets a gesture. It shows, while the pen moves, exactly the line that will
  count, and the land reacts to that same line. *(3: Okami's failed strokes; the circle that did not close.)*
- **R9. Ink is scarce and conserved.** Freedom of *where*, never of *how much*. *(3: Crayon Physics' one trick for everything.)*
- **R10. Consequences can be foreseen.** The player can say what a change will do before making it. Solving is thinking, not trying
  every combination. *(3: Carto "guess game"; Paper Trail "try every combo".)*

**The player**

- **R11. From idea to result in seconds.** Small boards, brisk walking, instant undo and reset, no menu between map and world.
  *(3: waiting, walking, opening the map again and again.)*
- **R12. Nobody is ever trapped, and nothing is ever lost.** *(3: Maquette's lost half hour.)*
- **R13. Everything you need is on the sheet.** If a place cannot be solved yet, it looks closed. *(3: A Monster's Expedition's red
  herrings.)*
- **R14. A gentle road and a marked steep one.** The main path aims to be satisfying, not stumping; harder goals sit beside it in
  plain view; stuck players can go elsewhere. *(3: too hard / too easy; 1: open structure.)*
- **R15. Hints are small puzzles, not answers.** From the first release, always optional. *(3: Can of Wormholes; Filament; Plucky
  Squire.)*
- **R16. Wrong answers are worth seeing.** A failed idea gets as much care as the right one, shows *why* it fails, and is often
  funny. *(3: Carlsen; 4: fun to watch.)*

**The whole**

- **R17. Story in the margins.** Few words, never blocking play, always about what the player is doing with the map. *(3: weak
  stories; Valve: the story must "never intrude on" play,
  [GDC 2008](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf).)*
- **R18. The finale is easy, huge and personal.** Valve took four lessons from the scene its testers loved most: "Time Pressure,
  Visual Impact, High Drama, Easy Puzzle" (same talk). We keep the last three and replace the clock with something the player will
  want to show others. *(1, 4.)*
- **R19. Nobody shut out.** No puzzle depends on hearing, on telling two colours apart, or on quick hands; nothing sways the camera.
  *(3: The Witness, Superliminal.)*
- **R20. It must look like nothing else.** One hand-made style with its own lettering. If it could be mistaken for a tech demo, it is
  not finished. *(4: "looks like a tech demo"; creators choose the visually striking.)*

## 7. What we still do not know

- How players react to our *own* rules. Only blind solves and play can tell; `plan.md` schedules them at every milestone.
- Whether "names fill the land up to the lines", the rule we are leaning towards, is as obvious to others as it is to us. The rule
  sketches (plan, milestone 0) test this before anything is built.
- Real numbers on what streamers played: we have one article with figures and one creator's account, not a dataset.
