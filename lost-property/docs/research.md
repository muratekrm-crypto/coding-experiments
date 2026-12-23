# Research

What the best deduction games do, where others failed, and the rules we draw from it.

**How to read this.** `[S]` = a source says it, link next to it. `[I]` = our inference. "Count" means a rough count of
patterns in the top-rated English Steam reviews that were read, not a rate for all players. Steam figures were read on
23 December 2026. Seven researchers read about 2,500 reviews of some 60 games, plus devlogs, interviews and period
sources. Nobody played the games for this, and no streams were watched. Lessons only: no names, art, text, sound or
puzzles are taken from any of these games.

---

## 1. The field

| Game | English reviews, positive | Price | What it teaches us |
|---|---|---|---|
| Return of the Obra Dinn | 96% of 19,107 | $20 | Confirm in groups; one clear book; friction in revisiting is its top complaint |
| The Case of the Golden Idol | 98% of 6,681 | $18 | Tiny first case; "nearly right" signals; short and dense |
| The Rise of the Golden Idol | 94% of 2,592 | $20 | More content, less love: judged on wording, weaker thread |
| The Roottrees are Dead | 96% of 5,357 | $20 | Best hints; searching is not deducing; AI suspicion costs refunds |
| Papers, Please | 97% of 39,990 | $10 | Pair two facts to accuse; the desk itself is the pleasure |
| Her Story | 87% of 5,131 | $10 | Player closes the case; many wanted to be told the truth |
| Strange Horticulture / Antiquities | 95% of 10,210 / 95% of 2,476 | $16 / $18 | A counter with visitors works; matching is not deducing |
| The Incident at Galley House (was *Type Help*) | 97% of 3,355 | $20 | A right answer opens a new scene |
| No Case Should Remain Unsolved | 97% of 1,896 | $7 | The player does the re-reading; care, not a villain, moves people |
| Lost But Found | 68% of 1,080, 300,000+ sold | $7 | Demand for this job outruns the quality on offer |

**Crowding [S].** At least twelve lost-property-themed games came out or were announced around 2026. Five already say "the
claimant may lie, check the object, decide", among them
[Don't Forget Your Belongings](https://store.steampowered.com/app/5630840/) and
[Emanet](https://store.steampowered.com/app/5335500/), both from this month.
[Lost and Found Co.](https://store.steampowered.com/app/2101390/) (hidden object, 98%) shows how well the theme sells.

**[I]** "Catch the liar at the counter" is not enough of an idea any more. What none of them has:
objects that prove things about *each other* across cases, questions that can give the answer away, and a verdict that must be
argued.

### Lost But Found, and how ours differs

[Lost But Found](https://store.steampowered.com/app/3204250/) is a sorting game seen from above: a belt brings objects, a
traveller names a noun, you drag over the matching picture before a patience bar runs out, and earn money for upgrades. Nobody
lies and nothing has a back or an inside. **[S]** Its refunds cluster around 1.4 hours: "You'll have seen almost everything before
the 2 hours mark" ([2.3 h](https://steamcommunity.com/id/Adelnoor/recommended/3204250/)); one refunder asks outright for "a story
mode, like papers please" ([1.8 h](https://steamcommunity.com/id/cellyxd13/recommended/3204250/)).

| It does | We do |
|---|---|
| Noun matched to picture | Ownership proved from evidence |
| Faceless, honest travellers | Few people, each with a voice and a reason; honest people get things wrong too |
| Flat stickers | Objects with a back, an inside, wear and a past |
| Timers, a mugger, 60 jittering items | No clock, no interruptions, one to three things on the desk |
| Money and upgrades that clutter the table | Understanding is the only progress |
| Theft without consequence, hints of a story that go nowhere | What you hand out comes back to matter; every oddity is paid off |
| Everything seen in an hour | A new kind of reasoning every day |

---

## 2. What hooks players in the first case, and what keeps them

- **[S]** Golden Idol's first case exists because a mentor said: "Make something completely trivial." The five-minute result worked
  even on people who never play games ([Fold](https://fold.lv/en/?p=109290)). 96.6% of the sequel's players solve theirs
  ([stats](https://steamcommunity.com/stats/2716400/achievements/)).
- **[S]** Small cases hold players, one big puzzle loses them early. Golden Idol goes from 93.7% (case 1) to 60.8% (finale), about
  3 points a case, no cliff ([stats](https://steamcommunity.com/stats/1677770/achievements/)). In Obra Dinn only 61.7% ever confirm six
  fates, but nearly everyone who gets to 45 finishes ([stats](https://steamcommunity.com/stats/653530/achievements/)).
- **[S]** "Within the first twenty or so minutes you know it's got its hooks sunk into you"
  ([Obra Dinn, 8.1 h](https://steamcommunity.com/id/dinoracha/recommended/653530/)).
- **[S]** Median refund time in the counter games is one to two hours
  ([Lost But Found](https://steamcommunity.com/app/3204250/negativereviews/), [Strange Antiquities](https://steamcommunity.com/app/2885870/negativereviews/)).
- **[S]** "Nobody reads hints, even when shown large, unskippable, against a black screen"
  ([Lucas Pope, after about 100 play tests](https://dukope.com/devlogs/obra-dinn/tig-25/)).
- **[S]** Small cases need a thread. Little Problems: "no intrigue, no mystery"
  ([review](https://steamcommunity.com/profiles/76561199048804519/recommended/2653470/)). But a thread needs small cases too: players of
  The Operator missed its "filler cases" ([review](https://steamcommunity.com/profiles/76561198741066880/recommended/1771980/)).
- **[S]** Obra Dinn's question changed late, from *how did they die* to *who are they*, because watching a death made the first one obvious
  ([PC Gamer](https://www.pcgamer.com/everything-changed-between-return-of-the-obra-dinns-demo-and-launch)).
- **[I]** For us, *is this person lying* may be just as obvious. *Whose is it, how do I know, and why would they lie* is richer.
- **[I]** The first hour has to contain one rule turned upside down and the first link between two cases.

---

## 3. How a right answer is confirmed without guessing

| Method | Who | Works because | Leaks because |
|---|---|---|---|
| Three at a time | Obra Dinn, Roottrees | "Cheating" three takes more work than solving ([Pope](https://dukope.com/devlogs/obra-dinn/tig-30/)) | After a lock, everything still open is known to be wrong, so players rotate names ([Film Stories](https://filmstories.co.uk/features/exploring-return-of-the-obra-dinns-rule-of-three/)) |
| "Two or fewer are wrong" | Golden Idol | Per-slot checks invited brute force, all-or-nothing frustrated testers ([Game Developer](https://www.gamedeveloper.com/design/case-of-the-golden-idol)) | The makers admit it "reduced the difficulty and length" |
| Pairing two facts | Papers, Please | About 35 facts make "almost 600 unique fact pairs" ([Pope](https://dukope.com/devlogs/papers-please/tig-01/)) | Valid pairs must *all* be accepted ([Pope](https://dukope.com/devlogs/papers-please/tig-02/)) |
| A new scene opens | Galley House | "Progress is a new file" ([Zarf](https://blog.zarfhome.com/2025/02/type-help)) | Needs answers that cannot be listed |
| Instant yes or no on one answer | TR-49, Strange Horticulture | Fast | "A little too easy to cheat" ([PC Gamer](https://www.pcgamer.com/uk/games/puzzle/tr-49-review/)); brute force ([review](https://steamcommunity.com/profiles/76561198080158196/recommended/1574580/)) |
| No confirmation | Her Story | Mystique | About 15 of 60 negatives: "It asked me if I felt like I had won, then took me at my word" ([review](https://steamcommunity.com/id/claiminglight/recommended/368370/)) |

- **[S]** Giving the reason must matter. Papers, Please beta players asked whether they had to interrogate at all, so Pope added a
  "reason for denial" stamp that only works after a contradiction was shown ([post-mortem](https://dukope.com/devlogs/papers-please/tig-10/)).
- **[S]** Never judge wording: the sequel to Golden Idol is hated for knowing the answer but not its accepted synonym
  ([21.7 h](https://steamcommunity.com/profiles/76561198043171418/recommended/2716400/)).
- **[S]** Do not punish players for being "smarter than the script" ([Phoenix Wright](https://steamcommunity.com/id/jimlet/recommended/787480/)).
- **[S]** Success needs its own sound; a critic simply missed it in Galley House
  ([AGH](https://adventuregamehotspot.com/review/7017/the-incident-at-galley-house)).
- **[I]** With two claimants a verdict alone is a coin toss. A verdict **and** the two facts that settle it is not.

---

## 4. Clues, difficulty and revelations

- **[S]** "If a player understands the main mystery immediately and then is stuck for thirty minutes on some technicality, that's bad"
  ([Color Gray](https://www.gamedeveloper.com/road-to-igf-2023/-the-case-of-the-golden-idol-i-used-frequent-testing-to-improve-its-mystery-solving)).
- **[S]** They cut "lived-in" clutter and kept only what is needed or an interesting misdirection; a third of the work was testing
  ([Game Developer](https://www.gamedeveloper.com/design/case-of-the-golden-idol), [Fold](https://fold.lv/en/?p=109290)).
- **[S]** Pope drew the clue graph with tools and flagged people without an incoming clue
  ([Automaton, JP](https://automaton-media.com/articles/interviewsjp/20190719-97599/2/)). His portraits sharpen when someone *can* be identified:
  tell players **when** they can solve, not what.
- **[S]** Progression was the hardest part of Papers, Please "by far": one attention-heavy event a day, and each new tool needs a reason in the
  story ([post-mortem](https://dukope.com/devlogs/papers-please/tig-10/)).
- **[S]** Spread the reveal: "it wouldn't work if there was one golden clip" ([Sam Barlow](https://www.pcgamer.com/the-story-behind-her-story/2/)).
- **[S]** Never leave players working on something that cannot be solved yet
  ([Strange Antiquities, quit at the last puzzle](https://steamcommunity.com/profiles/76561198098113145/recommended/2885870/)).
- **[S]** Order changes meaning: in Unpacking a dark bottle read as wine until it came out right after olive oil
  ([Game Developer](https://gamedeveloper.com/design/intimacy-from-the-inanimate-in-house-moving-puzzler-unpacking)).
- **[S]** More rules are not more depth: "Not a puzzle, just admin" ([review](https://steamcommunity.com/id/Celbhi/recommended/2885870/)).

### Twists and the impossible

- **[S]** Players feel cheated when the rule arrives together with the solution
  ([Galley House, 19.4 h](https://steamcommunity.com/id/LunaShroom/recommended/3641000/)), when magic has no stated limits
  ([GamingTrend](https://gamingtrend.com/reviews/the-seance-of-blake-manor-review/)), when the hero hid what they must have known
  ([Twelve Minutes, 5.8 h](https://steamcommunity.com/id/kraedy/recommended/1097200/)), and when earlier events stop mattering
  ([The Sexy Brutale, 6.7 h](https://steamcommunity.com/profiles/76561198966682333/recommended/552590/)).
- **[S]** They are delighted when a rule is set up early and followed to the end
  ([12.4 h](https://steamcommunity.com/profiles/76561198121680515/recommended/3641000/)), when the truth is fixed: "If that truth exists, the player can
  trust the game" ([Paradise Killer's designer](https://vice.com/en/article/akdzvp/ritual-sacrifice-and-punk-skeletons-the-story-behind-paradise-killer)),
  and when the player performs the re-reading: it threw "my entire board into disarray"
  ([No Case Should Remain Unsolved](https://steamcommunity.com/id/armuresorbet/recommended/2676840/)).
- **[S]** Takumi starts from the ending and works backwards
  ([Game Informer](https://gameinformer.com/interview/2023/06/14/it-would-be-difficult-to-create-a-sequel-and-more-details-from-the-creator-of)).
- **[I]** People accept the impossible as a premise and reject it as a solution. A good twist leaves every earlier fact true and makes it mean more.
  Some players will call it early, so the ending has to be about what they *do* with it.

### Endings

- **[S]** An ending can sour the whole game: a sudden confession and threads saved for a sequel
  ([Contradiction](https://steamcommunity.com/id/jackcos/recommended/373390/)); a last puzzle that ends before the climax, so there is no triumph
  ([Zarf on Dimhaven](https://blog.zarfhome.com/2026/07/games-ive-been-waiting-for)); 28 of 40 negatives of Jenny LeClue are about the ending
  ([one](https://steamcommunity.com/profiles/76561198433261542/recommended/319870/)).
- **[I]** The games people cry over (Outer Wilds, Ghost Trick, No Case Should Remain Unsolved) turn on care, not on catching a villain.
- **[I]** Best shape for us: the last deduction and the last feeling are **one action**, a handover across the desk; one true ending, coloured by
  earlier verdicts.

---

## 5. Why people get stuck, quit, refund or complain

From 29 games that flopped or split their audience, 1,147 negative reviews (rough keyword shares, they overlap):

| # | Failure | Share | Example |
|---|---|---|---|
| 1 | The evidence does not reach the answer | 11% (43% in Scene Investigators) | "It just turned into a guessing game" ([6.1 h](https://steamcommunity.com/profiles/76561198845093353/recommended/1159830/)) |
| 2 | The player knows, the game will not accept it | 5% | "needs you to make the exact same connections it expects" ([Murder Mystery Machine](https://steamcommunity.com/id/nathip/recommended/930280/)) |
| 3 | Trying everything beats thinking | 4% | "almost as fast as a deduction" ([Lucifer Within Us](https://steamcommunity.com/id/aurthem/recommended/717560/)) |
| 4 | The game does the deducing | 14% | "absolutely 0 decision as to the outcome" ([Forensics, refunded](https://steamcommunity.com/id/TGLunas/recommended/3765010/)) |
| 5 | The ending does not pay | 20% | "not even a motive" ([Jenny LeClue](https://steamcommunity.com/profiles/76561198433261542/recommended/319870/)) |
| 6 | No truth, no verdict | 4% | "like a shooting game in which you can't miss" ([Sherlock Holmes Chapter One](https://steamcommunity.com/profiles/76561198008465665/recommended/1137300/)) |
| 7 | Saves, bugs, interface | 23% | "only one autosave per case" ([refunded](https://steamcommunity.com/id/nekator/recommended/1172190/)) |
| 8 | Too thin for the price | 24% | "a great $5 game… a bad $20 game" ([2.3 h](https://steamcommunity.com/profiles/76561198154210868/recommended/717560/)) |
| 9 | Repetition, padding, finding known facts again | 24% | "What kind of detective is forgetting his suspects??" ([refunded](https://steamcommunity.com/id/PetrifiedJello/recommended/2797960/)) |
| 10 | Accidental contradictions, visible AI | 6%, about 20% of refunds | [Homicide Desk, refunded](https://steamcommunity.com/profiles/76561197970720235/recommended/4935210/) |

- **[S]** Patches rarely rescue the score: Scene Investigators went 77 → 70 → 83 → 70% after adding case reports
  ([histogram](https://store.steampowered.com/appreviewhistogram/1159830?l=english)).
- **[S]** Getting back to evidence is Obra Dinn's top complaint: "friction upon friction upon friction"
  ([12.2 h](https://steamcommunity.com/id/ProjectPybro/recommended/653530/)). One Contradiction player calls hiding needed facts during
  questioning a "cardinal sin" ([review](https://steamcommunity.com/id/teraman/recommended/373390/)).
- **[S]** Hidden moving parts become "guess what the developer made clickable"
  ([Strange Antiquities](https://steamcommunity.com/id/murfbard/recommended/2885870/)).
- **[S]** Clocks and survival meters fight reading: 18 of 30 negatives of Do Not Feed the Monkeys
  ([one](https://steamcommunity.com/id/junkieclub/recommended/658850/)). Auto-advancing text is the top complaint in
  [No Umbrellas Allowed](https://steamcommunity.com/app/1301390/negativereviews/).
- **[S]** Not being allowed to refuse a suspicious customer is the most upvoted complaint about
  [Strange Horticulture](https://steamcommunity.com/profiles/76561198007307152/recommended/1574580/).
- **[S]** Buttons must be named after what the player will do. L.A. Noire was written as coax / force / lie and shipped as truth / doubt / lie
  ([Shacknews](https://www.shacknews.com/article/71015/why-cole-is-psychotic-in-la-noire)).
- **[S]** Art that merely *looks* AI-made costs refunds, even when drawn by hand
  ([Roottrees, 1.7 h](https://steamcommunity.com/id/TheCircleK/recommended/2754380/)).
- **[S]** Accents as clues without captions lock deaf players out ([Obra Dinn](https://steamcommunity.com/id/vampirecoffee/recommended/653530/)).

### Hints

- **[S]** Loved: free, inside the world, from vague to exact, like the rubber duck in Roottrees. Hated: switched off for the finale
  ([GameLuster](https://gameluster.com/the-roottrees-are-dead-review-all-in-the-family/)), a toll puzzle before every hint
  ([RPGFan](https://www.rpgfan.com/review/the-case-of-the-golden-idol/)), hints that push themselves: "needs to shut up"
  ([TR-49](https://steamcommunity.com/id/scaTerry/recommended/3838370/)).

---

## 6. Questioning: a gap

- **[S]** We found no desk or interrogation game whose main system is that *the way you ask teaches a liar the answer*. (Not finding one is no proof.)
  Real offices live by it: describe first, view later; notices stay vague ("a purse containing cash"); once a description is printed, a matching
  description proves nothing.
- **[S]** Lab studies support holding evidence back: observers judged correctly 61.7% of the time when evidence was disclosed late, 42.9% when early
  ([Hartwig 2005](https://ojp.gov/ncjrs/virtual-library/abstracts/detecting-deception-strategic-disclosure-evidence)).
- **[S]** Owners are bad witnesses. In the penny study the median person got 3 of 8 features right; only 1 of 85 people drew the Apple logo correctly.
  They remember what they *use*, correct themselves and admit gaps. Nervousness means almost nothing
  (Nickerson and Adams 1979; [Blake, Nazarian and Castel 2015](https://castel.psych.ucla.edu/wp-content/uploads/sites/111/2016/11/BlakeNazarianCastel2015-AppleQJEP.pdf)).
- **[I]** So: the impostor is right about everything visible and lists what such a bag *should* contain. The owner is wrong about the colour and knows
  who mended the clasp. That is our core reading skill. But a slip or a manner may never decide a case; only knowledge that could have come by one route.

---

## 7. The desk as a pleasure

- **[S]** "A nice solid THUNK when pressing the mouse down": stamp on press, never on release. Stamping every paper became busywork, so Pope limited it
  ([devlog](https://dukope.com/devlogs/papers-please/tig-01/)).
- **[S]** Unpacking's feel rests on more than 14,000 sound files ([Kotaku](https://kotaku.com/hit-puzzle-game-unpacking-features-14-000-audio-fil-1848000220)).
- **[S]** *Unpacking*'s pick-up takes one frame; a slow sound on it "felt laggy" ([Game Developer](https://www.gamedeveloper.com/marketing/auditory-tales-from-the-making-of-zen-puzzler-unpacking)).
- **[S]** Forced repeats of a nice animation are a complaint for both The Room and Obra Dinn. Constant dragging "hurts physically" ([a ReStory review](https://steamcommunity.com/id/WhaleMenace/recommended/3812600/)).
- **[S]** A Little to the Left leaked its answers by snapping and sounding when a piece was right. **[I]** Our objects may only ever snap to furniture.
- **[S]** Several of the most upvoted reviews of Strange Horticulture say only "You can pet the cat".
- **[S]** About 100 ms for small feedback, 200 to 300 ms for big changes; 500 ms is "a real drag" ([NN/g](https://www.nngroup.com/articles/animation-duration/)). People
  notice sound that comes 45 ms early or 125 ms late (ITU-R BT.1359).
- **[S]** Obra Dinn's screen-fixed dither caused discomfort until Pope fixed it to the world
  ([devlog](https://dukope.com/devlogs/obra-dinn/tig-32/)). **[I]** Our engraved lines are fixed to the object.

## 8. On camera

- **[S]** Door-verdict games explode on Twitch: No, I'm not a Human peaked at about 124,000 viewers
  ([StreamsCharts](https://streamscharts.com/games/no-im-not-a-human)), yet a top review calls it "Excellent Experience, Terrible Game"
  ([review](https://steamcommunity.com/id/Generalsaitam/recommended/3180070/)).
- **[S]** Quarantine Zone's recipe: the streamer can ask chat, loops last a minute, everything important is in the middle of the screen
  ([PC Gamer](https://www.pcgamer.com/games/sim/quarantine-zone-creator-reveals-3-reasons-the-zombie-sim-went-viral-on-tiktok/)).
- **[S]** Big streamers did not sell Obra Dinn or Roottrees. What spreads them is people who want to forget the game and play it again
  ([PCGamesN](https://www.pcgamesn.com/return-of-the-obra-dinn/steam-sale-2025),
  [How To Market A Game](https://howtomarketagame.com/2025/04/28/how-an-itch-io-game-became-a-million-dollar-hit-the-roottrees-are-dead/)).
- **[I]** Good for us: a face in view, one large object in the middle, cases of 5 to 12 minutes, text readable at 720p, a clear moment to commit out
  loud, a laugh in every case. Bad: long silent reading, waiting, and a game that says the answer before chat does.

## 9. Length and price

- **[S]** $20 for 3 to 4 hours draws constant complaints (Unpacking); $18 for five hours draws some
  ([Golden Idol](https://steamcommunity.com/id/SubGalactic/recommended/1677770/)).
- **[I]** 5 to 7 hours supports $12 to 15 if nothing repeats.

---

## 10. Our rules

Everything in `docs/design.md` points back to these.

| Rule | |
|---|---|
| **R1** | The player states the conclusion first. No character, note or tooltip ever does. Record facts, never meanings. |
| **R2** | A verdict is a person **and** the two facts that settle it. Objects and marks, never typed or worded answers. |
| **R3** | Every logically valid pair is accepted. If a blind solver can defend it, it counts. |
| **R4** | Limited tries, no dead ends. After them the player's decision stands, right or wrong, and the city answers later. |
| **R5** | Every essential fact has at least two routes, and no other answer can be defended. |
| **R6** | One truth, fixed before we build. Ambiguity only in motives and in what is right to do. |
| **R7** | First case: about five minutes, one object, one liar, all the basic verbs, no tutorial text. |
| **R8** | Within the first hour a rule is turned upside down and two cases touch. |
| **R9** | Each day changes what a case is *about*. At most one new tool or form a day, with a reason in the story. |
| **R10** | Every small case pays twice: a human secret now, one visible piece of the large mystery. |
| **R11** | How you ask matters. A question can give the answer away, the notes show who said it first, and a leak makes a case harder, never unwinnable. |
| **R12** | Honest people misremember and hide things. A slip or a nervous manner never decides a case. |
| **R13** | Object, statements and notes are visible together. Anything seen is back in the hand in one click. |
| **R14** | Everything can be touched, every touch says something, and one consistent sign shows what moves. No pixel hunting. |
| **R15** | Hints: free, in the world, pulled by the player, vague to exact, never switched off. |
| **R16** | No clock, no meters, no money, no interruptions while reading. |
| **R17** | The impossible is a premise with one short rule, visible early, followed to the end. It never excuses a case. |
| **R18** | A re-reading leaves every earlier fact true. Many will guess part of it, so the ending is about what they do. |
| **R19** | The last deduction and the last feeling are the same action. |
| **R20** | Art must look authored: one hand, one print process, steady anatomy, sharp text, honest credits. |
| **R21** | Save at any moment, skip what was read, no clue by sound or colour alone, readable text. |
| **R22** | Facts are linted: dates, names, clue graph. The only contradictions are the planted ones. |

### Do not ship if

1. any verdict needs a fact that is not in the case;
2. a blind solver can defend a second answer;
3. a player who knows the truth cannot act on it at once;
4. clicking through every option is as quick as reasoning;
5. the game states a conclusion before the player does;
6. a wrong verdict has no consequence, or the truth is never shown;
7. any date, name or drawing contradicts another by accident;
8. the rule of the impossible is not visible well before it is needed;
9. the last twist voids earlier verdicts, or hides what the player character knew;
10. the mystery ends on a cliffhanger or in someone else's speech;
11. the first 30 minutes contain no real decision;
12. progress can be lost, read text cannot be skipped, or a sound-only clue has no caption.
