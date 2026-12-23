# Research

Collected 23 December 2026, before any design work. Four parts sit behind this document:

- **Reviews:** 10,891 unique English Steam reviews of 34 games (up to 100 each of most helpful positive, most helpful negative, most recent negative, most recent, and funniest), read from Steam's public review service. I read several hundred in full and counted the rest by keyword.
- **Industry notes:** [`research/industry.md`](research/industry.md): developers, launches, videos, diagnosis and haggling in other games.
- **Workshop notes:** [`research/diagnosis.md`](research/diagnosis.md): how mechanics find faults by sound, smell, smoke and feel, and about 40 real patches with their limits.
- **Street notes:** [`research/sanayi.md`](research/sanayi.md): what a Turkish *oto sanayi* looks, sounds and works like.

**How to read it.** *Source* means someone outside this project said or measured it, with a link or a Steam review number (`r…`; find it on the review page of that game). *Inferred* is my conclusion. Nobody here played these games or watched the videos; this is reading, not playing.

---

## 1. The field in one table

Share of positive English reviews, and hours played by the people who wrote (median of the 100 most recent negative and the 100 most helpful positive).

| Game | English reviews | Positive | Hours, negative | Hours, positive | What it teaches (inferred) |
|---|---:|---:|---:|---:|---|
| [Mon Bazou](https://store.steampowered.com/app/1520370/) | 11,780 | 97 % | 4.8 | 39.9 | A place somebody loves beats polish |
| [Car Mechanic Simulator 2021](https://store.steampowered.com/app/1190000/) | 18,244 | 96 % | 6.4 | 31.5 | Taking apart and putting back is enough of a hook; nobody lives there |
| [ReStory](https://store.steampowered.com/app/3812600/) | 9,828 | 96 % | 8.2 | 12.7 | Repair + people + nostalgia sells now; diagnosis missing |
| [My Winter Car](https://store.steampowered.com/app/4164420/) | 7,665 | 94 % | 16.2 | 17.3 | Hardship makes stories |
| [PC Building Simulator](https://store.steampowered.com/app/621060/) | 24,485 | 94 % | 5.2 | 11.4 | Orderly work calms; jobs run dry |
| [Keep Driving](https://store.steampowered.com/app/2756920/) | 3,506 | 93 % | 1.9 | 13.0 | One strong mood carries a small game |
| [My Summer Car](https://store.steampowered.com/app/516750/) | 40,715 | 93 % | 9.5 | 44.5 | The first engine start is a life event |
| [Hardspace: Shipbreaker](https://store.steampowered.com/app/1161580/) | 18,804 | 89 % | 13.2 | 31.4 | Pure tool pleasure, then fixed shifts and debt wear it out |
| [Assemble with Care](https://store.steampowered.com/app/1202900/) | 6,328 | 89 % | 1.2 | 2.0 | Lovely hands, no puzzle |
| [My Garage](https://store.steampowered.com/app/1578390/) | 2,118 | 89 % | 12.7 | 61.3 | Depth forgives a lot, bugs don't get forgiven |
| [Cheap Car Repair](https://store.steampowered.com/app/2904040/) | 745 | 87 % | 4.4 | 12.3 | The patch joke sells in a minute and runs out in an evening |
| [Uncle Chop's Rocket Shop](https://store.steampowered.com/app/1849790/) | 958 | 86 % | 7.6 | 13.3 | Mastery is thrilling, then the same job is a roadblock |
| [Pacific Drive](https://store.steampowered.com/app/1458140/) | 17,665 | 83 % | 4.7 | 30.9 | A car with odd habits becomes a character |
| [Wrench](https://store.steampowered.com/app/936720/) | 1,645 | 83 % | 3.9 | 10.1 | Accuracy alone has no pull |
| [Car For Sale Simulator 2023](https://store.steampowered.com/app/2248760/) | 5,141 | 77 % | 5.3 | 12.5 | Haggling without evidence is a slider |
| [Car Service Together](https://store.steampowered.com/app/3501070/) | 1,876 | 74 % | 5.6 | 5.5 | Co-op laughs; jobs named by the customer |
| [Jalopy](https://store.steampowered.com/app/446020/) | 5,359 | 72 % | 2.5 | 10.5 | One car known well is loved; bugs kill it |
| [Do No Harm](https://store.steampowered.com/app/3138780/) | 470 | 70 % | 3.1 | 7.3 | Diagnosis with unclear rules feels unfair |
| **Flops and near-flops** | | | | | |
| [Bus Mechanic Simulator](https://store.steampowered.com/app/1011420/) | 51 | 71 % | 0.7 | 5.5 | Another vehicle, same loop, no new decision |
| [Biker Garage](https://store.steampowered.com/app/989770/) | 218 | 68 % | 1.0 | 7.2 | same |
| [Car Detailing Simulator](https://store.steampowered.com/app/1433570/) | 482 | 67 % | 4.0 | 8.8 | Percent bars that refuse to finish |
| [Motorcycle Mechanic Simulator 2021](https://store.steampowered.com/app/1078760/) | 899 | 66 % | 1.5 | 5.2 | Unscrew, rescrew, no reason |
| [Junkyard Simulator](https://store.steampowered.com/app/671970/) | 1,111 | 63 % | 2.7 | 13.8 | Unclear and unfinished |
| [Plane Mechanic Simulator](https://store.steampowered.com/app/803980/) | 965 | 52 % | 2.1 | 8.4 | Waiting for screw animations |
| [The Repair House](https://store.steampowered.com/app/1759870/) | 82 | 49 % | 2.4 | 12.5 | Order parts, end day, repeat |

Also sampled: CMS 2018, Tank Mechanic, Gas Station Simulator, Junkyard Truck, two Truck Mechanic games, the Cheap Car Repair demo and prologue, and one tiny workshop game.

**What negative reviews complain about** (2,071 negative reviews of 17 games, keyword count, themes overlap): bugs and performance 29 %, grind and repetition 22 %, price or abandoned 21 %, money 17 %, unclear 15 %, controls and comfort 13 %, shallow or short 13 %, no diagnosis 4 %, saves 3 %, machine-made art or music 3 %, lifeless 3 %. Peaks: grind 42 % in Pacific Drive, 37 % in Uncle Chop's; unclear 39 % in CMS 2018, 37 % in Junkyard Simulator; machine-made art 29 % in ReStory; lifeless 16 % in Pacific Drive.

---

## 2. What hooks in the first repair, and what keeps people to the end

**Sources**
- The hook is doing it with your own hands. A 313-helpful review of Uncle Chop's, negative overall, still praises making actions "more atomic": open the door, then turn the key, instead of one button (r182592599). Pacific Drive first swapped parts in a menu; it was quick, efficient and dull, so the team moved it to walking round the car and fitting parts by hand ([Game Developer](https://www.gamedeveloper.com/design/did-you-know-the-car-in-pacific-drive-has-a-soul-)).
- The payoff is the first start. My Summer Car's best-loved reviews are about the engine that fires "after 20 hours of cursing" (r193129957).
- A small first task matters. Hardspace cut its tutorial until the first thing you cut is a loose floor plate ([Game Developer](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)).
- Mastery is the second hook: "The first time you…" fix something without the guidebook is the moment Uncle Chop's players describe (r233551739).
- Place and people keep them. CMS 2021 has the best mechanics and its fans still write "I haven't met a single person in this game … It is completely dead" (r215106823, 87 helpful). Cheap Car Repair is loved for being Poland "1 for 1" (r226631107) and even its best-liked reviews say the spell breaks when machine-made music plays (r238950362, 231 helpful).
- Story pulls people through repair work: a ReStory reviewer rushed jobs to learn what happened to the former owner ([COGconnected](https://cogconnected.com/review/restory-review/)).

**Inferred**
- The first ten minutes need one complete loop: hear it, find it, fix it with your hands, hear it gone.
- Nobody in this genre makes the *finding* the hook. The wish is written down everywhere: CMS is a "replace this rusty part sim" (r97462117, 308 helpful); in ReStory "the character already knows what the problem is" (r233147597, 266 helpful) and there is "no 'where is that buzzing coming from?'" (r239898543); Car Service Together players ask "Please let us search for the issue instead of having the customer tell us what to replace" (r218040877). That is the open door for this game.
- People stay for three different reasons at three different times: hands (hour 1), skill (hours 2-4), people and unfinished business (after that).

## 3. Pacing of jobs, tools and money, and where it turns into a chore

**Sources**
- The best description of the turn, from Uncle Chop's (r185962522, 112 helpful): the next few times it is satisfying to do a job without the manual, "The next hundred times, they're tedious roadblocks with no meaningful challenge or sense of mastery."
- Pacific Drive (r160777309, 351 helpful): hands-on was wonderful at first, but "your hundredth dollop of repair putty just doesn't have nearly the same appeal as the first one".
- CMS 2021 at 24 hours: "watching the same unscrewing animations over and over again" (r221523460). CMS 2018: brake check, unscrew 20 wheel bolts, put back, next car, same again (r228459604).
- Tools behind the wrong lock: Car Service Together hands out a blown-fuse job while fuses are still reputation-locked (r228990052, r233713279).
- Money traps: players of Do No Harm and Car Detailing Simulator went broke with no way back and restarted (r239205435, r117952839).
- Obstacles in front of the core pleasure are not challenge: Hardspace added breakable guards over cut points and players hated them ([Game Developer](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)).
- Hardspace players liked being talked to while working (same).

**Inferred**
- The chore starts at roughly the third identical repetition of an action, not at an hour mark. Speed-ups must arrive then, and the game must notice it by itself.
- A bolt is worth one good movement. Twenty bolts are worth one good movement and a sweep.
- A tool should open new *questions* (things you can now find out), not new permission to work.
- Honest play must always leave a way to earn tomorrow.

## 4. Why people quit, refund and complain

585 of the negative reviews are marked refunded. Median play time at refund-review: **0.8 hours**. What they mention: bugs and performance 25 %, price or abandonment 24 %, unclear 21 %, controls and comfort 20 %, grind 13 %, shallow 10 %, money 10 %.

**Sources**
- **Hands hurt.** The top comfort complaint is holding the mouse button: ReStory r232607310 (529 helpful), r232407182, Mon Bazou r135067857, the Cheap Car Repair prologue r225338361.
- **Motion sickness**, refunds in Pacific Drive (r163232547, 268 helpful) and Cheap Car Repair (r226663786); Pacific Drive is thanked for its comfort settings (r159929616, 365 helpful).
- **Can't stop when life calls.** "You cannot save and quit anytime" (Pacific Drive r183491078, 415 helpful; r158970293, 1,534 helpful).
- **Promise not kept.** Cheap Car Repair's most helpful negative (r226749168, 119 helpful) says the trailer's tricks are scripted, not a system. Another player wanted "fitting" unfitting parts "through the power of a drill, duct tape and zipties" (r226819128).
- **Unclear rules** feel unfair in Do No Harm: "I can do everything correctly and still kill someone" (r244099528).
- **Fake realism:** a car in CMS that won't start because of a 17 % bushing (r149910137).
- **Machine-made art and music** draw anger when hidden: 29 % of ReStory's negative reviews mention it.
- **Resets** that wipe progress (Uncle Chop's) and one-way economies.

**Inferred**
- The first hour decides refunds. It has to run cleanly, explain itself through people and objects, and never need the mouse button held for long.
- Be open about how the game was made, and make the art and sound so particular to this street that nobody would call it generic.

## 5. What makes these games fun to watch

**Sources**
- The big videos promise a role, a moral slide and a disaster: "Repairing cars for as CHEAP as possible was a mistake!", "I Opened the Sketchiest Mechanic Shop", "I PRETEND TO BE A MECHANIC AND SCAM CUSTOMERS", "Getting Repeatedly Killed in My Summer Car" (10.9 million views). Full table with links in [`research/industry.md`](research/industry.md#4-streamers-and-youtubers).
- PowerWash Simulator's most-watched video is called "THE MOST SATISFYING GAME EVER MADE" (10.3 million).
- Cheap Car Repair grew to 150,000 wishlists before it had a demo, on short clips ([developer post](https://store.steampowered.com/news/app/2904040/view/1789039014466758)), and sold 100,000 in two weeks ([post](https://store.steampowered.com/news/app/2904040/view/1835236783557636)). By late 2026 a tracker puts its daily peak near 430 players ([estimate](https://trendinggames.gg/games/cheap-car-repair)).

**Inferred**
- A clip needs one picture you understand muted in two seconds: a pair of tights running as a fan belt; a customer flapping their lips to imitate an exhaust.
- The best comedy is a gap: the viewer knows the wheel is held on by hope, the customer doesn't.
- Diagnosis is a gift to a live chat, because everybody can argue about what the noise is. No car game uses it.
- Things the player *caused* and forgot make the best second half of a video.

## 6. The closest game, and how ours differs

How patching works in Cheap Car Repair, from reviews, two guides and developer posts (details and links in [`research/industry.md`](research/industry.md#1-cheap-car-repair-auto-fuszerka-little-dog-games--simplicity-games--playway)):

| | Cheap Car Repair | Good as New |
|---|---|---|
| Finding the fault | The order lists the parts | The whole first half of every job, and the reason to play |
| Price | Fixed | Haggled, with the evidence you found as your argument |
| Patches | A short authored list of joke substitutes | Any of a set of materials in any place that takes it; heat, pressure, fuel, oil, current and shaking decide what happens |
| Consequence | One "sloppiness" score, settled at handover; comebacks are story scenes | Every car goes on living; the patch fails by its physics and hurts its neighbour; the car comes back with its history |
| Morality | Doing it well earns less and is less fun | What you did and what you *said* are separate; honest and crooked both pay, in different money |
| World | Static village, drinking, crude jokes | One working street with memory |
| Tone | Crude | Warm, dry, humane |

We leave its jokes alone: no sponge filter, no valve steering wheel. Tights as a fan belt is a real, old, worldwide repair (it is in our workshop notes from mechanics' own stories), so it stays available as one material among others, not as the headline.

## 7. How real diagnosis works

Everything here is sourced line by line in [`research/diagnosis.md`](research/diagnosis.md). The points the design rests on:

1. **Rhythm comes first.** Half engine speed: valve gear. Engine speed: crank, rods, pistons. Wheel speed: bearings, joints, tyres. No rhythm: suspension or something loose ([Danny's Engine Portal](https://dannysengineportal.com/engine-noises/), [ASE study guide](https://open-exam-prep.com/study-guides/ase-t2/general-engine-diagnosis-symptoms/engine-noise-vibration-diagnosis)).
2. **Every noise has an honest double.** A blowing manifold copies a tappet, a cupped tyre copies a wheel bearing, a loose bolt copies a dying big end.
3. **Cheap tests split them.** Long screwdriver to the ear; water on the belt; one plug lead off at a time; swerve left and right; wait until it's warm; hand on the hose.
4. **Tests can mislead.** A noisy bearing often has no play. The lift hides faults that need load. New parts aren't proof of good parts.
5. **Repairs move the failure.** An overtightened belt takes the water pump. A new cap on an old radiator bursts the hose.
6. **The cheapest answer is often the best story:** the golf ball in the boot, the floor mat under the pedal, corroded clamps after three new parts, the missing earth strap that made the accelerator work the starter.
7. **Patches die by their material**, not by a timer: tights by heat and stretch, soap by water and shaking, foil in a fuse box by carrying too much current.

## 8. The street

Sourced line by line in [`research/sanayi.md`](research/sanayi.md). What we take:

- **Siftah**, the first money of the day: cash, often not taken from hand to hand, never on credit ([field study, Gaziantep](https://dergipark.org.tr/en/download/article-file/2938243)). In Kastamonu shopkeepers leave each other a coin by the shutter in the morning, and phone if a shop stays shut ([Ekonomist](https://www.ekonomist.com.tr/haberler/dayanisma-kulturu-yasatiliyor-kastamonu-esnafinin-siftah-parasi-gelenegi-69206)).
- **Bargaining with locked hands.** At livestock markets buyer and seller grip hands and shake them up and down while they shout prices, often with a go-between; one buyer's fingers were broken that way ([Daily Sabah](https://www.dailysabah.com/turkey/2019/08/09/turkish-mans-fingers-accidently-broken-during-intense-handshake-to-seal-deal/amp)). A study of sheep sales in İzmir found a mediator raises the chance of a sale and not the price ([Koç University](https://research.hub.ku.edu.tr/entities/publication/b7844237-15c4-496a-8720-0249cb9540e8/full)). It belongs to the animal market, not the car street; using it here is our invention.
- **The shoe on the roof.** Told of the medieval Ahi guilds: a cheating shoemaker's shoe was thrown on the roof for all to see. Historians support guild complaints about bad shoes; the roof is folklore, and today the idiom means being eclipsed by a newcomer ([Ahilik article](https://dergipark.org.tr/tr/download/article-file/4447279), [Çiftçi 2004](https://dergipark.org.tr/en/download/article-file/214679)).
- **The mastership ceremony:** a sash tied and untied, advice whispered in the ear, the old master asking forgiveness of the new one (same article).
- **Real misdiagnoses with real prices:** a radiator fan sold as valve trouble at seven times the cost ([GZT](https://www.gzt.com/gundem/otomobil-sahipleri-dikkat-tamircinin-80-bin-lira-istedigi-aracin-sirri-ekspertizde-cozuldu-gundem-haberleri-4238324)).
- **The look:** blue folding doors, pale bathroom tiles on a workshop wall, plastic stools, tyre stacks as bollards, red pegboards, cats, plants in oil tins.
- **The pressure:** cafés and rents, few apprentices, old masters.
- **A limit:** a 15-year-old apprentice died in 2025 after a so-called air-hose prank. Our apprentice is an adult, insured, and never the butt of cruelty.

Many phrases in the notes come from general knowledge of Turkish rather than a source. The game is in English and uses few Turkish words, each clear from its context; a Turkish reader should check them.

## 9. Design rules for our game

Each rule names the finding it answers. `design.md` refers to these numbers.

| # | Rule | Because |
|---|---|---|
| **R1** | The customer describes a symptom, never a part. The game never highlights, lists or confirms the fault. | §2: the missing pleasure of the whole genre |
| **R2** | Confirmation comes from the world: the noise is gone, or it isn't. | Golden Idol and Pacific Drive notes: certainty handed out by a menu kills reasoning or invites guessing |
| **R3** | Every symptom has at least two honest causes and at least one cheap test that splits them. Every clue has one physical meaning. | §4 unclear rules feel unfair; §7 |
| **R4** | Symptoms come from a simulation of causes. Patches fail by material and place, and damage neighbours. | §6: the promise the closest game didn't keep |
| **R5** | One bolt, one good movement; no holding the button. Repetition three gets faster, repetition five can be handed over. | §3 chore curve, §4 sore hands |
| **R6** | The first loop is complete within about ten minutes, and the first repair is small. | §2, §4: refunds at 0.8 hours |
| **R7** | What you did and what you said are two different things, both remembered. Honest and crooked each have a reward the other can't get. | §5 the moral slide; §6 honest work punished |
| **R8** | Tools open questions, not permission. Never offer a job the shop can't do without saying so. | §3 fuses behind reputation |
| **R9** | Never hopeless: there is always a way to earn tomorrow, and no wiped progress. | §3, §4 |
| **R10** | People on screen, talking while you work, remembering you. | §2 "completely dead"; Hardspace |
| **R11** | Few cars, known by name, that come back older. | §6; Jalopy, Pacific Drive: one car known well |
| **R12** | Haggling is short, physical, and won with evidence; insult has a lasting price; regulars skip it. | Dealer's Life 2: one opening offer beat every customer |
| **R13** | A picture that reads muted in two seconds, at least once per job. | §5 |
| **R14** | Save anywhere, quit anywhere; full rebinding; comfort settings on day one. | §4 |
| **R15** | One art direction nobody would mistake for an asset pack; everything made for this street; say openly how it was made. | §4 machine-made art; every close relative is grey semi-realism |
| **R16** | Quiet hands, busy street: jobs leave room to talk, the street fills the silence. | §5 streamers; Hardspace |
| **R17** | Every important sound can be seen. | The brief, and it doubles as a diagnostic tool |
| **R18** | Bugs are the first complaint in the genre: test by machine every day, keep scope small. | §1: 29 % |

## 10. Limits of this research

- English reviews only; a sample chosen by helpfulness and date, not at random; keyword themes are rough and overlap.
- No game was played, no video watched, no street visited, nobody interviewed.
- No measured lifetimes exist for improvised repairs, only stories. Our numbers are game numbers.
- Good sources were missing for the daily hours of a sanayi, parts commissions and inspections. Those parts of the design are invention.
