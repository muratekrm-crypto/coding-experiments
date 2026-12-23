# Industry notes: developers, marketing, streamers, diagnosis and haggling design

Collected 23 December 2026. Conventions:
- **(inferred)** = my conclusion, not a source's.
- **(snippet)** = I only saw it in a search-result extract; the page itself was blocked or not opened. Check before quoting.
- **(est.)** = third-party estimate (SteamSpy etc.), not a developer figure.
- YouTube view counts are what youtube.com search showed on 23 Dec 2026. Titles in other languages were auto-translated by YouTube.
- Steam reviews are cited by review ID, from the app's public review feed (https://steamcommunity.com/app/2904040/reviews/). Sample: 428 reviews of the game + prologue already cached by the coordinator, searched by keyword; not a random sample.
- Steam news links are built from the news ID in Steam's news API, where I read the text.

---

## 1. Cheap Car Repair (Auto Fuszerka), Little Dog Games / Simplicity Games + PlayWay

### Facts
- Released 28 May 2026 as a full release, $19.69 (wordplay price), single player, 25% launch discount. [Steam page](https://store.steampowered.com/app/2904040/) · [price post](https://store.steampowered.com/news/app/2904040/view/1832700592791908)
- Free prologue "Welcome to Nowhere", 11 May 2026. [Steam page](https://store.steampowered.com/app/4584240/)
- Sold 100,000 in about two weeks; >6,000 peak concurrent; ~16,000 daily players. [dev post, 10 Jun](https://store.steampowered.com/news/app/2904040/view/1835236783557636)
- ~92% positive on ~3,300 reviews in August. [Univers Simu](https://en.univers-simu.com/News/cheap-car-repair-reviews-auto-mechanic-simulator-125743/)
- By late 2026 the 24 h peak was ~428 players. (est.) [TrendingGames](https://trendinggames.gg/games/cheap-car-repair) So it burned bright and short. (inferred)
- Median playtime ~7 h (420 min). (est.) [SteamSpy](https://steamspy.com/app/2904040)

### How patching works, precisely
1. **The job is a visible checklist.** The customer arrives with a list of work and a fixed price. Tasks show on the right of the screen, details under TAB; each has a % or red-yellow-green bar and yellow is enough to hand over. [Hakimodo (PL)](https://hakimodo.pl/2026/05/30/recenzja-auto-fuszerka-zycie-polskiego-wiejskiego-mechanika-z-humorem-i-fuszerka-w-tle/)
2. **You choose a substitute by physically fitting it.** You pick an object up in the world and install it where the real part goes. There is no "patch or repair?" menu in anything I read. (inferred from [Virus.hr](https://virus.hr/en/reviews/cheap-car-repair-auto-fuszerka), [guide](https://www.whisperofthehouse.com/cheap-car-repair/cars-parts-guide), reviews)
3. **The list of real substitutes is short and authored:**
   - kitchen sponge for air filter (only on some filters: review 242303755)
   - water valve for steering wheel (prologue/story)
   - pantyhose for the belt
   - petrol cut with water, dish soap for washer fluid, vegetable oil for engine oil
   - body filler and paint over rust or dents
   - a worn or stolen part in place of a new one; loose bolts; stopping early
   Sources: [Steam page](https://store.steampowered.com/app/2904040/), [Thumb Culture](https://www.thumbculture.co.uk/cheap-car-repair-pc-review), [devlog 7](https://store.steampowered.com/news/app/2904040/view/1800357164437929), reviews 227528503, 242303755
4. **Everything adds to one visible "sloppiness" bar.** Loose bolts, found parts, poor paint and leftover rust all count. More is better, up to the customer's tolerance. [Hakimodo](https://hakimodo.pl/2026/05/30/recenzja-auto-fuszerka-zycie-polskiego-wiejskiego-mechanika-z-humorem-i-fuszerka-w-tle/) · [Gaming Society (PL)](https://gamingsociety.pl/artykul/auto-fuszerka-czyli-jak-polaczenie-leciny-z-puchackim-otworzyl-warsztat-samochodowy-recenzja-1147184/)
5. **Tolerance varies by customer.** A clueless one has a wide green zone, a car-savvy one a narrow one. [Gamemeca](https://www.gamemeca.com/en/view.php?gid=1775904)
6. **It is settled once, at handover.** The game rolls the customer's acceptance, then pays: base salary + sloppiness bonus if unnoticed, or "sloppiness detected" and a penalty/lost bonus. [Hakimodo](https://hakimodo.pl/2026/05/30/recenzja-auto-fuszerka-zycie-polskiego-wiejskiego-mechanika-z-humorem-i-fuszerka-w-tle/) · [money guide](https://www.whisperofthehouse.com/cheap-car-repair/how-to-make-money)
7. Drinking before handover adds a separate "drunk" bonus. [Virus.hr](https://virus.hr/en/reviews/cheap-car-repair-auto-fuszerka)
8. **You also keep what you take off.** Swapping a customer's good battery/tyre for a bad one and keeping the good one for your own car is the main economic loop. [parts guide](https://www.whisperofthehouse.com/cheap-car-repair/cars-parts-guide) · review 226665817. Only cars on a job can be stripped, not parked ones: review 226749168.

### Do customers come back? Mostly promised, thinly delivered
- The store page and devlog 7 say so ("the customer will be back soon"). [devlog 7](https://store.steampowered.com/news/app/2904040/view/1800357164437929)
- The clearest documented case is **scripted story**: gangster Kingman's car dies, his men beat you up, trash the shop, and you wake in a boot. [Virus.hr](https://virus.hr/en/reviews/cheap-car-repair-auto-fuszerka) · [walkthrough](https://www.whisperofthehouse.com/cheap-car-repair/story-missions-walkthrough) · [dev post](https://store.steampowered.com/news/app/2904040/view/1830797770236256)
- One happy reviewer describes escalation (he returns, returns angry, shop trashed: 227192767). It matches the story beats, so it may be the same script. (inferred)
- A player who finished everything asks for police so botched jobs "don't go unpunished". [Steam thread](https://steamcommunity.com/app/2904040/discussions/0/572667123972922260/)
- I found **no** evidence of a simulation in which a specific patch wears, fails in a specific way days later, and returns as a changed car. Absence of evidence; nobody here played it.
- Same thread: bad parts and fuel hardly affected how cars drove at launch. Update 1.4 (5 Nov 2026) added wear, fluids and part-to-part dependencies, **for the player's own car**. [1.4 notes](https://store.steampowered.com/news/app/2904040/view/1848664643342407)

### How faults are found
- They mostly are not: the order names the parts. The puzzle is *where do I get this part*. Thumb Culture calls it "more of a memory puzzle". [review](https://www.thumbculture.co.uk/cheap-car-repair-pc-review)
- Clicking a part highlights its bolts and whatever blocks it. [Hakimodo](https://hakimodo.pl/2026/05/30/recenzja-auto-fuszerka-zycie-polskiego-wiejskiego-mechanika-z-humorem-i-fuszerka-w-tle/)
- "Fix X" can mean X is missing; a player lost an hour to that wording (226698128).
- Univers Simu sends anyone who wants to diagnose accurately to Car Mechanic Simulator instead. [review](https://en.univers-simu.com/News/cheap-car-repair-reviews-auto-mechanic-simulator-125743/)
- **Diagnosis by sound, smell and test drive is open ground, and so is haggling** (the price is fixed; review 233937056 asks for bargaining). (inferred)

### Structure, tools, tone
- 100+ repair jobs, story, side quests, small open village. [roadmap post](https://store.steampowered.com/news/app/2904040/view/1833968530887624) About 10 cars, 10-15 h for everything (229804738); ~7 h before boredom for Thumb Culture.
- Story: you wreck your own small car in a race; repair customers' cars to rebuild it; cross a local businessman.
- Tools: one wrench for all bolts, angle grinder, wire brush, filler, spray cans, polisher, pliers, hose, rust spray, fluid mixing table, lift.
- Outside the shop: bike, scavenging, mushrooms, potatoes, wood, moonshine, slot machine, scratch cards, goat on the roof. No day/night, no hunger, no death. [Hakimodo](https://hakimodo.pl/2026/05/30/recenzja-auto-fuszerka-zycie-polskiego-wiejskiego-mechanika-z-humorem-i-fuszerka-w-tle/)
- Tone: crude, drunk, meme-heavy, disco polo; always daytime, semi-realistic Unity look. AI-made music and voice modulation, criticised by [Thumb Culture](https://www.thumbculture.co.uk/cheap-car-repair-pc-review) and review 227192767.
- PC Gamer found the rust work "zen", comparable to PowerWash Simulator, and regretted being pushed to do it badly. [PC Gamer](https://pcgamer.com/games/sim/so-long-suckers-i-am-leaving-to-drink-heavily-and-repair-cheap-cars-in-poland) Their best anecdote: ran out of green paint, finished in yellow, customer noticed nothing.

### Free versions
- Demo, Mar 2025: story intro + 3 jobs + tutorial. [post](https://store.steampowered.com/news/app/2904040/view/1794102528299584)
- Prologue, May 2026: extended demo from the start of the story through the Kingman beating and its aftermath. [post](https://store.steampowered.com/news/app/2904040/view/1830797770236256)
- It backfired for some: durable tools and free parts in the prologue, then things "wear out very quickly" and the creative substitutes mostly vanish (227528503, 119 helpful votes).

### Weak points (each is an opening for us)
| Weakness | Source |
|---|---|
| Headline feature runs dry after the opening | [Thumb Culture](https://www.thumbculture.co.uk/cheap-car-repair-pc-review), 227528503, 226749168, [Univers Simu](https://en.univers-simu.com/News/cheap-car-repair-reviews-auto-mechanic-simulator-125743/) |
| Trailer moments are scripted, not systemic | 226749168 (119 helpful), 226825938 |
| Choices do not matter to progress | 226825938 |
| Honest work is punished or dull | 226589185, PC Gamer |
| Finite parts, no respawn, late-game hunting | Thumb Culture, [thread](https://steamcommunity.com/app/2904040/discussions/0/572667123972922260/) |
| Empty static village, no traffic, no walking NPCs | 228982729, thread |
| Fiddly holding/placing, tiny bolts lost, clutter, no storage at launch | [MKAU](https://www.mkaugaming.com/all-review-list/cheap-car-repair-steam-review/), Univers Simu, 227117424 |
| Lost saves, stutter, crashes at launch | [hotfix 1](https://store.steampowered.com/news/app/2904040/view/1833968530900951) |
| Lips do not move when NPCs talk | Hakimodo |

---

## 2. What developers said

**Teaching without pointing**
- Golden Idol: designers sat silent through at least 5-7 rounds of testing, watching people get stuck, and learned to trust them. [Game Developer](https://gamedeveloper.com/design/case-of-the-golden-idol)
- Hardspace: even a small first ship was too much. The tutorial was cut down until the first thing you cut is loose floor plates. [Game Developer](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)
- Wrench: philosophy is to let players fail, get lost and do things wrongly. (snippet) [Steam](https://store.steampowered.com/app/936720/)
- My Summer Car: hard assembly is meant to change how you feel about the car, with real accomplishment and real loss. [Inverse](https://www.inverse.com/article/24082-my-summer-car-developer-johannes-rojola-intervie)

**Tactile work and friction**
- Pacific Drive first did part swaps in a menu. Quick, efficient, dull. Director Seth Rosen moved it to walking round the car, making parts at a bench and fitting them by hand; slower, but it builds attachment. [Game Developer](https://www.gamedeveloper.com/design/did-you-know-the-car-in-pacific-drive-has-a-soul-)
- The limit: a critic counted "multi-stage, multi-button fussiness" for tyres, doors, putty and fuel as chores with no option to reduce them. [mssv](https://mssv.net/2024/02/27/pacific-drive/)
- Hardspace added breakable "cut guards" over cut points as extra challenge. Players hated them: an obstacle in front of the core pleasure is not a challenge. [Game Developer](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)
- Hardspace players liked co-workers talking to them during work. (same) → radio, apprentice and neighbour talk while the hands are busy. (inferred)
- PowerWash: near-constant feedback, maximum dirty/clean contrast, a flash and "ding" per finished part, and no timers or antagonists. (snippet) [Kotaku](https://kotaku.com/powerwash-sim-devs-on-making-cleaning-fun-advanced-cro-1847319502), [Epic](https://store.epicgames.com/news/powerwash-simulator-2-futurlab-interview-nick-mccarthy-sequel-add-leave-out)
- FuturLab's CEO enjoyed real pressure washing but not the set-up and mess, so the game cut those. (snippet; which of the interviews carried the quote is not pinned down)
- Papers, Please grew from its hands: Pope simply found moving papers around fun. (snippet) [Game Developer](https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i-)

**Fault systems: Pacific Drive quirks**
- Every quirk is one sentence: *when [part] does [action], [part] does [behaviour]*. e.g. steering dims the headlights. [Game Developer](https://www.gamedeveloper.com/design/did-you-know-the-car-in-pacific-drive-has-a-soul-) · [wiki](https://pacificdrive.wiki/view/Quirks)
- You fill in the four slots at a station. 8 guesses per run. Wrong: "x/4 correct". Right: guess refunded. Upgrades show *which* slots are right, or sell a certain slot for rising cost. [wiki](https://pacificdrive.wiki/view/Quirks)
- Quirks do not fire every time by default; settings allow 100%, free guesses, free hints, or no quirks. [wiki](https://pacificdrive.wiki/view/Quirks), [mssv](https://mssv.net/2024/02/27/pacific-drive/)
- Quirks may be neutral, harmful or useful, and you may keep one. [wiki](https://pacificdrive.wiki/view/Quirks)
- Combinations that break the core are banned: "you have to be able to drive". [Game Developer](https://www.gamedeveloper.com/design/did-you-know-the-car-in-pacific-drive-has-a-soul-)
- Source of ideas: a big spreadsheet of people's own odd-car stories. [Game Developer](https://gamedeveloper.com/design/the-secret-sauce-of-pacific-drive-s-spooky-vibes-maintaining-your-car)
- The UI was modelled on Obra Dinn. (snippet) [Unreal interview](https://www.unrealengine.com/en-US/developer-interviews/pacific-drive-is-a-run-based-driving-survival-game-with-an-ever-changing-mysterious-landscape)
- Reception split: some critics loved it, Press Start disliked a "frustrating guessing element". (snippet) [Press Start](https://press-start.com.au/reviews/ps5-reviews/2024/02/21/pacific-drive-review-a-captivating-roadlite/)
- Why it can frustrate: effects are arbitrary, so knowledge of cars does not help. Ours should be causal (heat, load, speed, wet), so reasoning beats guessing. (inferred)

**Manual-based repair: Uncle Chop's Rocket Shop**
- The printed manual is the tutorial; reviewers found it clear but daunting. Two modes: timed "frantic" and untimed "focused". One reviewer ended bored by tedious tasks and lengthy directions. [GamesCreed](https://www.gamescreed.com/reviews/uncle-chops-rocket-shop-review/)
- Roguelite resets wiped progress and felt punishing. (snippet) [Hexagon review](https://hexagon-coral-xtpn.squarespace.com/blog/uncle-chops-rocket-shop-review-space-mechanic-roguelike)
- Sales modest: 50-100k owners (est.) [SteamSpy](https://steamspy.com/app/1849790)

**Pacing and regrets**
- Hardspace: double whatever schedule buffer you think you need; new features interact with every old one. [Game Developer](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)
- CMS 2018: the team later said its launch version was too buggy to have been sold. (snippet) [VRROOM](https://archive.vrroom.studio/?p=22135)
- CMS 2027: renamed and moved to Q1 2027 for quality; now has co-op and a multiplayer demo. No diagnosis overhaul found. [Overtake](https://www.overtake.gg/news/car-mechanic-simulator-2027-due-for-2027-q1-release-as-multiplayer-demo-arrives.4973/)
- Jalopy: depth from knowing **one** car well. (snippet) [Edge via PressReader](https://www.pressreader.com/australia/edge/20200910/283600992656365)
- ReStory: licences gate harder devices; repeat customers; a slow mystery about the former owner told through customers and notes hidden in devices. Reviewer rushed jobs for the story. [COGconnected](https://cogconnected.com/review/restory-review/) Praised because it is realistic but never too fiddly. [GameSpew](https://www.gamespew.com/2026/08/restory-review/)

**Engine sound**
- Console standard: several loops at different RPM, one set under load and one off load, cross-faded and pitch-shifted. Google's Racer dropped live synthesis for samples to save CPU on phones. [web.dev](https://web.dev/case-studies/racer-sound)
- Synthesis that models ignition, pistons, intake, resonance, vibration and backfire exists and suits faults, because a misfire is one missing pulse. Paper and demos linked from [Red Blob Games](https://www.redblobgames.com/x/2147-webaudio-motor/); JS/AudioWorklet example [engine sound generator](https://github.com/SpudzzDev/en) (snippet). (suitability inferred)

**Not found:** any developer write-up on reputation systems in this genre, or a developer explaining sound-based diagnosis. The gap itself is useful. (inferred)

---

## 3. How they caught on

| Game | What happened | Source |
|---|---|---|
| Cheap Car Repair | 2.5-min announcement trailer now 890k views; TikTok from the start; 150k wishlists **before any demo**; demo: 115k players, +25k wishlists, 14k survey answers in 3 weeks; 200k at Next Fest Jun 2025; prologue 17 days before launch: 90k players; ~360k wishlists; 100k sold | [150k](https://store.steampowered.com/news/app/2904040/view/1789039014466758), [demo stats](https://store.steampowered.com/news/app/2904040/view/1796631172272233), [prologue stats](https://store.steampowered.com/news/app/2904040/view/1833334318575406), [100k](https://store.steampowered.com/news/app/2904040/view/1835236783557636), [trailer](https://www.youtube.com/watch?v=oFUdVYUkaow) |
| - its tricks | Launch discount grew with wishlists (300/310/320k); Polish YouTuber Bonkol cast as an NPC; joke price; streamer mode for music | [challenge](https://store.steampowered.com/news/app/2904040/view/1832700592791908), [creators](https://store.steampowered.com/news/app/2904040/view/1833334318575406) |
| Do No Harm | Indie studio from Azerbaijan, IGN trailer, demo festival, 105k wishlists; 44k copies / $480k gross in month 1; waiting for a publisher was a mistake | [WN Hub](https://wnhub.io/news/stores-and-publishing/item-47540) |
| Parcel Simulator | 7k wishlists in 21 months without a demo; 42k four months after demo; 50k sold in 2 weeks; solo dev | [HTMAG](https://howtomarketagame.com/2025/08/26/the-demo-effect-from-7000-wishlists-to-42000/) |
| Phasmophobia | Rose when streamers played it in Oct 2020; #6 on Twitch that month | [Wikipedia](https://en.wikipedia.org/wiki/Phasmophobia_(video_game)) |
| My Winter Car | ~21-24k peak at launch, 29 Dec 2025, vs ~5.9k for the first game | (snippet) [Outlook Respawn](https://respawn.outlookindia.com/gaming/gaming-news/amistech-games-my-winter-car-becomes-breakout-steam-hit) |
| PowerWash Simulator | 17M players incl. subscriptions | (snippet) [VGChartz](https://www.vgchartz.com/article/464291/powerwash-simulator-tops-17-million-players/) |
| Car Service Together | EA 4 Feb 2026, $19.99, co-op; ~79% positive (snippet); about 20 update posts in 6 months, then no Steam news after 4 Aug | [Steam](https://store.steampowered.com/app/3501070/) |

**Owner estimates (all est., [SteamSpy](https://steamspy.com/)):** CMS 2018 and 2021 2-5M each · My Summer Car 2-5M · Papers, Please 2-5M · Phasmophobia 10-20M · Obra Dinn 1-2M · Hardspace 1-2M · Potion Craft 1-2M · Pacific Drive 0.5-1M · Golden Idol 0.5-1M · Strange Horticulture 0.5-1M · Jalopy, Mon Bazou 200-500k · Wrench 100-200k · Car Detailing Sim 100-200k (74% positive) · Motorcycle Mechanic Sim 100-200k (69%) · Dealer's Life 20-50k · Bus Mechanic Sim under 20k (63%).

- The weak sellers copy the "remove part, fit part" loop to another vehicle without a new decision or a personality. (inferred) The Repair House's launch trailer has ~2,200 views. [video](https://www.youtube.com/watch?v=pMdR2PnO60w) I found no post-mortems from these studios.
- **The feature in the clip is always one absurd, readable image:** a sponge as air filter, a valve as steering wheel. Understood in two seconds, muted. (inferred)

---

## 4. Streamers and YouTubers

| Video | Channel | Views |
|---|---|---|
| [Getting Repeatedly Killed in My Summer Car](https://www.youtube.com/watch?v=0KBbBFjGYmQ) | martincitopants | 10.9M |
| [Gas Station Simulator](https://www.youtube.com/watch?v=5gFeKePa8c0) | Markiplier | 10.6M |
| [THE MOST SATISFYING GAME EVER MADE](https://www.youtube.com/watch?v=1PpXG_8zMeI) (PowerWash) | Markiplier | 10.3M |
| [MY ADHD NIGHTMARE](https://www.youtube.com/watch?v=W6ZSb0DdVgE) (Papers, Please) | Markiplier | 10.0M |
| [This Is What Going Insane Feels Like](https://www.youtube.com/watch?v=VbPdjKlla5c) (Mon Bazou) | Let's Game It Out | 9.9M |
| [Lamborghini Huracan restoration](https://www.youtube.com/watch?v=LuQ6HURBbM8) (CMS 2021) | Alex K | 4.7M |
| [Getting Repeatedly Killed in My Winter Car](https://www.youtube.com/watch?v=VmMOfY0kdpU) | martincitopants | 4.3M |
| [Opens a cheap auto repair shop](https://www.youtube.com/watch?v=CjGN0aStugU) (Cheap Car Repair, RU) | Kuplinov ► Play | 1.7M |
| [Committing Multiple Crimes In My Summer Car](https://www.youtube.com/watch?v=aW2Xyhx7rSI) | Ryow | 1.4M |
| [THE ENGINE BRAKE PADS](https://www.youtube.com/watch?v=F2jk_haq1S4) (Car Service Together, FR) | Sylvain Lyve, Best Of Twitch | 759k |
| [ReStory [1]](https://www.youtube.com/watch?v=zgHwf7l2Mto) | Gab Smolders | 678k |
| [100 DAYS at Cheap Car Repair](https://www.youtube.com/watch?v=n-mROdOHH3w) (RU) | Везучий Миша | 483k |
| [Selling TERRIBLE Cars to SCAM People](https://www.youtube.com/watch?v=sqF9TFaYCiA) (Car For Sale) | Camodo Gaming | 373k |
| [Ah, to be Temporary Lovecraftian Doctors](https://www.youtube.com/watch?v=HTehd4RswRU) (Do No Harm) | GameGrumps | 313k |
| [Repairing cars for as CHEAP as possible was a mistake!](https://www.youtube.com/watch?v=peSrO54gFmE) | Real Civil Engineer | 311k |
| [OB & I Opened a SCAM Car Mechanic Shop!](https://www.youtube.com/watch?v=ajF15nMsyzw) (Car Service Together) | Camodo Gaming | 195k |
| [I Opened the Sketchiest Mechanic Shop](https://www.youtube.com/watch?v=ju4EvmvOYG8) (Cheap Car Repair) | Drae | 181k |
| [Opened an Intergalactic Mechanic Shop & Regret Everything](https://www.youtube.com/watch?v=zHGl0FfQcwk) (Uncle Chop's) | Drae | 181k |
| [I PRETEND TO BE A MECHANIC AND SCAM CUSTOMERS](https://www.youtube.com/watch?v=UUZbhS1ZFMc) (Cheap Car Repair) | TheLoneGamer | 81k |

**Title patterns:** "I opened a [bad] shop", "scam", "regret/mistake", "worst mechanic", "100 days", "100%". They promise a role, a moral slide and a disaster, not repair technique. (inferred)

**Design features behind good videos** (all inferred from titles, formats and reviews; I did not watch the videos):
1. Freedom to do it wrong and be believed: comedy is the gap between your lie and what the viewer can see.
2. Delayed disaster: the streamer knows the wheel is loose, the customer does not.
3. Sudden, physical, self-inflicted failure (My Summer Car).
4. Quiet, wordless-readable work that leaves room to talk (PowerWash, supermarket games). See also [Mein-MMO](https://mein-mmo.de/en/twitch-streamers-make-strange-games-famous-for-24-hours-and-the-viewers-love-it,1096718) (snippet).
5. Persistent results for "100 days" and "100%" formats.
6. Diagnosis invites chat to argue. Phasmophobia proves viewers enjoy solving along.
7. Bonkol's Cheap Car Repair series: about 102k for episode 1, 44-45k for episodes 2-3, 71k for the November update episode. New content brought viewers back. [ep 1](https://www.youtube.com/watch?v=2VeXGYC1Uls), [ep 14](https://www.youtube.com/watch?v=DenHRVLrI6g)

---

## 5. Diagnosis as fun: techniques

| Technique | Where | Note for us (inferred) |
|---|---|---|
| Confirm only in batches of three | Obra Dinn: fates lock three at a time (last six in pairs) [Wikipedia](https://en.wikipedia.org/wiki/Return_of_the_Obra_Dinn) | A leak remains: anything *not* confirmed must be wrong, so players cycle names. [Film Stories](https://filmstories.co.uk/features/exploring-return-of-the-obra-dinns-rule-of-three/) |
| "Two or fewer slots are incorrect" | Golden Idol. All-or-nothing enraged players; per-slot answers invited brute force [Game Developer](https://gamedeveloper.com/design/case-of-the-golden-idol) | Best model for near-miss feedback |
| Fixed sentence with slots | Pacific Drive [wiki](https://pacificdrive.wiki/view/Quirks) | Job card: "[part] is [fault], shows when [condition]" |
| Limited guesses, refunded if right | Pacific Drive | Our natural cost is money, time and the customer's trust, not a guess counter |
| Pay for certainty | Pacific Drive hint costs rise each time | A paid test, or asking the old master for a favour |
| Rule out as well as rule in; harder levels hide evidence | Phasmophobia: usually three evidence types per ghost, fewer on high difficulty (snippet) [Wikipedia](https://en.wikipedia.org/wiki/Phasmophobia_(video_game)) | Notebook where the player strikes out suspects themself |
| Errors cost, but play goes on | Strange Horticulture: wrong plants raise dread; after a penalty no backtracking [Room Escape Artist](https://roomescapeartist.com/2024/06/08/strange-horticulture-review/) | Wrong diagnosis = wasted part + annoyed customer, never a fail screen |
| Reference book is the skill | Strange Horticulture, Uncle Chop's, Papers, Please | Greasy workshop manual that describes symptoms, never names this car's fault |
| Change one thing at a time | Pacific Drive wiki advice: repeat an action, isolate it, use the test track | Each test must give a repeatable result under the same condition |
| Unclear rules feel unfair | Do No Harm: criticised for unclear mechanics (snippet) [Gamepressure](https://gamepressure.com/games/do-no-harm/z46c7d) | Every clue needs one physical meaning |

**Rule set (inferred):** confirm through the world, not a tick. The noise is gone on the second test drive, or it is not. Each fault needs at least three independent clues from different senses, one look-alike fault, and one test that separates them.

---

## 6. Haggling as fun

- **Potionomics** began with Recettear-style "guess the price" and found it repetitive without dungeons between sales. It became turn-based cards: openers, closers, customer patience as the clock, new cards from friendships. [Game Developer](https://www.gamedeveloper.com/road-to-igf-2023/how-potionomics-turned-price-haggling-into-a-card-game) (first claim: snippet of the same interview). If patience ends, the customer walks unless interest is full. (snippet) [Gamepur](https://www.gamepur.com/guides/how-haggling-works-in-potionomics)
- **Recettear**: haggling worked as one half of a loop with a debt deadline; 500k+ sold by 2017. [Wikipedia](https://en.wikipedia.org/wiki/Recettear)
- **Dealer's Life 2**: reading personality was fun at first. Then the reviewer learned to open with an outrageous offer, find the range, and skip the text, because customers rarely lost patience and lies had no backlash. [GameGrin](https://gamegrin.com/reviews/dealers-life-2-review) → the exact failure to avoid.
- **Moonlighter**: some players prefer a price tag on the shelf to haggling per customer. (snippet)

**What players tire of:** same dialogue each time, one dominant opening offer, no memory, too many low-stakes haggles. (inferred)

**What to do (inferred):**
1. Two or three moves, not a slider duel.
2. Arguments come from the diagnosis: show the worn part, play the noise, and the price holds. Knowledge is the weapon.
3. An insulting offer costs trust that lasts; the street hears.
4. Regulars skip it ("usual price, usta").
5. Tea buys patience; it is culture and a mechanic.
6. The lie is a move: naming a dearer fault earns more now and is stored on the car.

---

## 7. Browser and small-team angle

- **Messenger** (Abeto): two people, three.js + Blender + Houdini, custom shaders, a hand-drawn look, a tiny planet instead of a big map, players capped at ten for calm; tested on their parents. [Communication Arts](https://www.commarts.com/webpicks/messenger)
- **Glowbit** (solo, Oct 2026): seven three.js games with no model, texture or audio files, ~900 KB each. Lessons: merge procedural geometry and reuse a few materials; metal looks black without an environment map, so use `RoomEnvironment` + `PMREMGenerator`; Web Audio is tiny and expressive; keep the simulation fixed-step and separate from rendering, so bots can test balance headless. [three.js forum](https://discourse.threejs.org/t/7-small-3d-browser-games-with-zero-model-texture-or-audio-files-900-kb-each/95438)
- **Cheap Car Repair** cut its bike and wheel meshes from 300k to 50k triangles with simple mesh optimisation. [devlog 5](https://store.steampowered.com/news/app/2904040/view/1792116353326396)
- **Common thread (inferred):** small dense place, one strong shader/colour idea, few materials, good light, animation and sound on every touch. One street and one shop fits this exactly.
- I found no commercially successful first-person *repair* game in the browser.

---

## 8. Limits of this research
- YouTube, Steam and news were read as text; no video was watched and no game was played.
- Steam's community pages rate-limited me, so the player guides for Cheap Car Repair were not read. The patching details rest on reviews, two third-party guide pages and developer posts.
- Not covered or thin: Hardspace GDC material, Moonlighter developer comments, pawn-shop games beyond Dealer's Life, Twitch figures (trackers contradicted each other), post-mortems of the flops.
