# Moon Sweepers (DragDrop Games, Steam app 5335510, released Oct 23, 2026) — mechanics-level teardown

> Research date: December 9, 2026. Current build at that date: **1.0.7 (Dec 2, 2026)**; the promised content update 1.1 ("planned for December 2026") had **not** shipped yet.
>
> Evidence tags used on every bullet:
> - **[P] primary** = Valve/Steam data or DragDrop's own Steam posts, pulled directly on Dec 9, 2026 (store page, Steam Web API, patch notes).
> - **[W] wiki** = wikily.gg Moon Sweepers wiki, which labels itself "Data from Moon Sweepers 1.0.7". Unofficial, apparently extracted from game data; its numbers agree with the developer patch notes wherever both exist. Treat as high-quality but unofficial.
> - **[G] guide/press** = guide sites, other fan wikis (e.g. Fextralife) and news/review outlets. Many guide pages are frozen at launch-week state (75% refunds, Windows-only, no key rebinding) and are stale.
> - **[C] community** = individual Steam reviews/forum posts; anecdotal.
> - Anything I computed myself is only in the "Inferences" blocks and is labelled as computed.

## 1. Core loop: second-to-second, minute-to-minute, first 10 minutes, first hour; camera, controls, movement

### Takeaway
You walk a small low-gravity Moon in first person, hold a button to sweep a narrow strip of dust into the held tool's tiny container, pack it into 1 kg capsules, get it to a station intake, and the station launches it for $1/kg into one shared wallet. Every purchase removes one friction in that chain (wider brush, bigger container, auto-packing, belts, vehicles, robots), so within a few hours the player shifts from sweeper to logistics and factory manager.

### Cited Findings

**The pitch and the loop as sold**
- [P] Store short description: "An entire Moon to clean. One toothbrush to start. Team up with up to 16 players, collect and sell lunar dust, upgrade your tools, and unlock cleaning vehicles." — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [P] Store long description of the loop: "Fill your storage with lunar dust, deliver it to a depot and launch shipments to get paid. Spend your earnings on new cleaning tools and increased carrying capacity so you can take on bigger jobs between deliveries." — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [P] Steam user tags (20): Automation, Incremental, Co-op, Artificial Intelligence, Indie, Job Simulator, Simulation, Cleaning, Base Building, Multiplayer, Relaxing, Space, Open World, Exploration, Driving, Physics, First-Person, 3D, Space Sim, Strategy. — [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)

**Second-to-second (on foot)**
- [W] In-game Field Manual: hold the clean key to sweep with the tool in hand; a separate key locks a brush's sweep angle; each tool has its own dust container and stops picking up dust when it is full. — [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual)
- [G] The broom normally rotates as you move; pressing L locks its rotation so you can sweep back and forth in straight parallel lanes (recommended pattern: forward, turn, sweep back beside the previous lane). — [GameRant beginner tips](https://gamerant.com/moon-sweepers-beginner-tips/)
- [W] Tools are defined by four numbers: cleaning width, cleaning depth, reach and stroke time. Toothbrush: 0.12 m width, 0.06 m depth, 5.5 m reach, 0.42 s stroke. Extra wide broom: 0.99 m width, 0.1 m depth, 5.5 m reach, 1.12 s stroke. — [Wikily: Toothbrush](https://wikily.gg/moon-sweepers/cleaning-tools/toothbrush); [Wikily: Extra wide broom](https://wikily.gg/moon-sweepers/cleaning-tools/extra-wide-broom)
- [W] When the container is full: press Q to pack the dust into a capsule (tap sets it down, hold throws it). Aim at a capsule and press E to empty it back into your tool, or F to pick it up. Base pickup reach is 3.5 m. A dust capsule is 1 kg. — [Fextralife beginner's guide](https://moonsweepers.wiki.fextralife.com/Beginner's_Guide); [Wikily: Resources and capsules](https://wikily.gg/moon-sweepers/resources-and-capsules)
- [W] Selling: at a station, hold E at the deposit intake to fill its tray, then press its button to sell by the kilogram; the payment goes into the crew's single shared wallet. — [Wikily: Collector and stations](https://wikily.gg/moon-sweepers/collector-and-stations); [Fextralife beginner's guide](https://moonsweepers.wiki.fextralife.com/Beginner's_Guide)
- [P] Since 1.0.6, with dust in your tool you can aim at a belt and a blue capsule hologram shows where Q will pack a capsule directly onto it. — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)

**Minute-to-minute**
- [G] Early loop: clean dirty ground next to the station, pack with Q when full, deposit, launch a full container for payment, reinvest; guides tell players to stay close to the station because the first container holds almost nothing. — [games.gg beginner's guide](https://games.gg/moon-sweepers/guides/moon-sweepers-beginners-guide/)
- [G] Finishing a hex sector shows `SECTION COMPLETE` and pays a flat $10 on top of the dust; guides advise finishing a hex (edges first, then interior, check corners) before starting another. — [games.gg cleaning guide](https://games.gg/moon-sweepers/guides/moon-sweepers-cleaning-guide-controls-progress/); [games.gg beginner's guide](https://games.gg/moon-sweepers/guides/moon-sweepers-beginners-guide/)
- [G] Reviewer description of the pull: "I found myself constantly wanting to clear another section, earn enough money for another upgrade, or expand my operation just a little further." — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)

**First 10 minutes**
- [W] Intro is three slides (dust was discovered on the Moon; the Division exists to clean it on almost no budget; you applied) followed by a joke employment agreement. Both buttons, "SIGN & BEGIN SHIFT" and "DECLINE & BEGIN SHIFT", start the game; declining stamps "DECLINE NOTED". — [Wikily: Lore](https://wikily.gg/moon-sweepers/lore)
- [W] You start at North Station (at the north pole) with a toothbrush and no money. — [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual); [Wikily: Collector and stations](https://wikily.gg/moon-sweepers/collector-and-stations)
- [G] The free Toothbrush (0.5 kg) hangs on the station's supply wall; the first task is to clean the nearest dusty hex until the container fills. — [ShowGamer walkthrough](https://showgamer.com/en/prohozhdeniya-igr/6837-gayd-moon-sweepers-prohozhdenie-avtomatizaciya-i-luchshie-uluchsheniya)
- [P] The opening is called the "first shift" and involves a supply room with a doorway barrier (known only from a bug-fix line: "Fixed a crewmate who rejoined during the first shift getting locked outside the supply room. The doorway barrier now lets players in from outside."). — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [G] "The first few minutes are hilariously inefficient"; early sales barely cover anything useful, and the first wider brush and bigger container quickly make the work feel productive. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [G] At the start the cleaned zone is "less than a square meter". — [Yomiqo review](https://www.yomiqo.com/en/moon-sweepers-review-2026/)
- [P] Onboarding funnel from global achievement rates (Dec 9, 2026): first sweep 99.9%, first tool/container upgrade 98.3%, 10 kg collected 98.1%, first launch 98.0%, first deposit 97.8%, first region cleaned 96.5%. — [Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510)
- [G] German press summary of early player feedback: the tutorial is well received. — [PC Games Hardware](https://www.pcgameshardware.de/Steam-Software-69900/News/Mondreinigungs-Simulation-Moon-Sweepers-dreht-bei-Steam-auf-1557786/)

**First hour and the first few hours**
- [G] Walkthrough purchase order: $25 Household Broom → $50 Building Tool + $100 Packager + belt to the station intake → $250 Robot Vacuum Mk I → $500 Pressure Chamber (needs 10 kW) → $200 Garage + a vehicle → $1,000 Stone Press (18 kW) → save $20,000 for J.O.O.N.A.S. + $1,500 Capsule Catcher. — [ShowGamer walkthrough](https://showgamer.com/en/prohozhdeniya-igr/6837-gayd-moon-sweepers-prohozhdenie-avtomatizaciya-i-luchshie-uluchsheniya)
- [G] Alternative recommended order: Household Broom $25 → Building Tool $50 → Wide Broom $75 → Market Contracts I $120 → Garage $200 → Push Sweeper $300 → Ride-on Sweeper $1,000 → Market Contracts II/III $400/$1,100 → Lunar Exchange $2,500 → J.O.O.N.A.S. $20,000. — [games.gg upgrades guide](https://games.gg/moon-sweepers/guides/moon-sweepers-best-upgrades-to-unlock/)
- [G] Another guide suggests spending the first 30–60 minutes exploring for flags and survey sites (one-off cash) before buying upgrades. — [GameRant beginner tips](https://gamerant.com/moon-sweepers-beginner-tips/)
- [P] How far players get: belt used 90.0%, first structure 85.9%, earned $1,000 83.4%, cleaned with a vehicle 83.1%, 100 sectors 77.9%, earned $10,000 63.6%. — [Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510)
- [G] Reviewer pacing: hour 1 = manual scrubbing and deliveries, "surprisingly addictive and satisfying"; hours 2–5 = better tools, vans and sweeping rovers, "the strongest part"; after ~5 hours = belts, refinement, "great potential, but mechanically shallow"; 10+ hours = J.O.O.N.A.S. fleets, "the grind starts to outweigh the rewards". Coordinated groups reportedly reach the best vehicles and max personal upgrades in roughly five hours. — [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/)

**Camera and perspective**
- [P] "First-Person" is one of the Steam tags. — [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)
- [G] C cycles through third-person camera modes on foot; sweeping and interacting are blocked in those modes, so work happens in first person. — [GameRant beginner tips](https://gamerant.com/moon-sweepers-beginner-tips/)
- [G] M switches to a survey view and then a whole-Moon map. — [Fextralife beginner's guide](https://moonsweepers.wiki.fextralife.com/Beginner's_Guide)
- [P] Vehicles use a chase camera that re-centres behind the vehicle; 1.0.5 added the option "Vehicle camera follows behind" to switch that off. — [Patch 1.0.5 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973)
- [G] Camera complaints at launch: the automatic camera, "nauseating" wobble/sway (worst with the small toothbrush), motion blur, re-centring while pushing an object in third person. — [PC Games Hardware](https://www.pcgameshardware.de/Steam-Software-69900/News/Mondreinigungs-Simulation-Moon-Sweepers-dreht-bei-Steam-auf-1557786/); [moonsweepers.com motion-sickness page](https://moonsweepers.com/troubleshooting/motion-sickness/)

**Controls (defaults, 1.0.7)**
- [W] On foot: WASD move, Space jump (press again in the air = jetpack), E interact, F pick up, Q pack/drop/throw capsule, C cycle camera, M map views, N helmet lamp/night vision, G region scan, B gravity boots on/off, Tab scoreboard, H field manual, F5 hide HUD, Enter chat, hold R 0.6 s = back to base. — [Wikily: Controls](https://wikily.gg/moon-sweepers/controls)
- [W] Tools: LMB use held tool, RMB second action (build menu), L lock brush angle, 1–6 tool slots, wheel next/previous tool. — [Wikily: Controls](https://wikily.gg/moon-sweepers/controls)
- [W] Driving: W/S drive/brake/reverse, A/D steer, Shift boost, LMB cleaning on, wheel = suction level, C cruise control, L lights, T load/unload capsules, F get in/out, Z flip back onto wheels. In the air W/S flip the vehicle and A/D spin it. — [Wikily: Controls](https://wikily.gg/moon-sweepers/controls); [Wikily: Vehicle tricks](https://wikily.gg/moon-sweepers/vehicle-tricks)
- [W] Building: V build menu, X remove mode, R move mode, B lay belts, MMB pick the piece aimed at, F snap/free, Alt place freely, Ctrl + wheel lift, Z undo a belt, wheel rotates. — [Wikily: Controls](https://wikily.gg/moon-sweepers/controls)
- [P] Full rebinding (46 controls, keyboard/mouse/controller, clashes shown in red) only arrived in 1.0.6 on Nov 16, 2026. Full controller support, Steam Input, DualShock/DualSense are listed. — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031); [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)

**Movement**
- [G] Low gravity makes travel "entertaining" and "nearly as enjoyable as the cleaning itself"; vehicles "bounce around more than I'd sometimes like". — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [W] Forward Jetpack (supply-wall gear): 2 / 3 / 4 boosts per jump for $300 / $900 / $2,200. Gravity Boots ($250) toggle Earth gravity. — [Wikily: Suit gear](https://wikily.gg/moon-sweepers/suit-gear)
- [P] With gravity boots on, the jump is 1.25 m ("enough to get onto or over a belt"). — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [W] Teleporting between stations you have visited costs $50 from the crew wallet and is done from the Moon map (not from inside a vehicle). — [Wikily: Waypoints and teleporting](https://wikily.gg/moon-sweepers/waypoints-and-teleporting)

### Inferences
- (Computed from [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s) and tool prices.) One sector holds at most ~23–32 kg of dust and pays $10 on completion, so the very first hex is worth roughly $33–42. That is almost exactly the cumulative $40 needed to walk the tool chain up to the Household Broom. The first hex is effectively the tutorial and funds the first three tool purchases; the designer appears to have tuned "one hex ≈ first tier-up".
- The friction chain is the design: sweep → container full → pack → carry → deposit → launch. Each cheap early upgrade deletes or shortens exactly one link (container ×2, Tool Belt, Rapid Transfer, Capsule Tether, Auto-Packer, Packager + belt), which is why the first hours feel so rewarding.
- Because third-person modes disable work, the game is functionally first-person for cleaning and third-person for vehicles and social play.
- Manual hauling is abandoned early: 90.0% of players put a capsule on a belt, but only 55.5% ever make 100 deposits at a station and 4.2% make 1,000 ([Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510)). This assumes belt deliveries do not count toward the deposit achievements, which is not confirmed.

### Gaps
- Base walking speed, base jump height and the gravity constant were not found in any source (only percentage modifiers).
- No source documents the exact tutorial prompts or the scripted steps of the "first shift".
- Base deposit time (seconds per kg) is not documented; only its percentage reductions are.
- No sprint key appears in the controls list; unclear whether sprint exists.

## 2. How "cleaning" is represented: dust layer, sectors, percent tracking, map, and progress feedback

### Takeaway
Dust is a continuous surface layer (at most 0.1 kg per m²) on a true sphere of radius 2,000 m, divided into 163,842 geodesic cells (hexagons of about 307 m², plus 12 pentagons). Each sector tracks the share of its starting dust removed, completes at 1% or less remaining, and pays a flat bonus. Progress is shown at four scales: the ground itself, a per-sector scan, a colour-coded Moon map with a global percentage, and 1/10/50/100% achievements.

### Cited Findings

**World geometry and dust amounts**
- [W] Moon radius 2,000 m; surface 50.3 km²; 163,842 regions ("sectors" in the game's own text). — [Wikily: Interactive map](https://wikily.gg/moon-sweepers/interactive-map)
- [W] Field Manual text: "The Moon is split into hexagonal sectors", there are 163,842 of them, and "Nobody has counted twice." — [Wikily: Regions](https://wikily.gg/moon-sweepers/regions); [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual)
- [W] Sector size is 234–318 m² (average 307 m²); 12 sectors are five-sided. Dust lies at most 0.1 kg per m², so a sector holds at most 23.4–31.8 kg, less where it is bare, under boulders or under buildings. — [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)
- [P] The world is a real sphere: 1.0.3 stopped drawing "ground hidden behind the Moon's horizon", and 1.0.6 fixed lighting "on the far side of the Moon from a station". — [Patch 1.0.3 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039175); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [G] A different guide site claims a hex holds 500–2,500 kg of regolith; this contradicts the density figure above and gives no method (seen only as a search-result snippet). — [moonsweepersguide.com vehicles guide](https://moonsweepersguide.com/items/vehicles/); contradicted by [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)

**Sector state rules**
- [W] A region counts as started once 0.1% of its starting dust is cleaned, and as cleaned (and paid) when at most 1% of its starting dust is left. Regions with no dust pay nothing but count as done for the ending. — [Wikily: Regions](https://wikily.gg/moon-sweepers/regions)
- [P] Dust under a structure and right beside its footprint no longer counts toward finishing a sector (fix for sectors stuck at 97–99%). — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [P] Building on dusty ground presses the dust under the piece flat, so cleaning first is not required. — [Patch 1.0.5 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973)
- [P] Sector completion checks run at most twice a second per sector. — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)

**Feedback while cleaning**
- [P] Store copy: "Watch dusty terrain turn clean with every pass." — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [G] Cleaned ground changes colour, and the appeal is described as "this was dirty, now it's clean". — [Yomiqo review](https://www.yomiqo.com/en/moon-sweepers-review-2026/)
- [P] Finished sections get rendered "dust edges" (mentioned in a crash fix for the code "that draws the dust edges of finished sections"). — [Patch 1.0.7 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886)
- [W] Region scan (G, or D-pad down): shows the sector you are in, its five-digit number, its edges, and how clean it is as a percentage. — [Wikily: Regions](https://wikily.gg/moon-sweepers/regions)
- [G] Local percentage climbs to 100% and `SECTION COMPLETE` appears. — [games.gg cleaning guide](https://games.gg/moon-sweepers/guides/moon-sweepers-cleaning-guide-controls-progress/)

**HUD**
- [P] Dust gauge with suit icons beside it for lamp/goggles, jetpack boosts and gravity boots (1.0.4). — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [P] Compass with separately coloured icons for dust stations, crewmates, waypoints and the sector readout (1.0.3). — [Patch 1.0.3 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039175)
- [P] Money counter shows income per minute while money is coming in, with spending on its own line (1.0.6); a shortcut list sits on the right of the screen. — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [G] HUD summary from a review: overall completion percentage, money, container capacity, and sector completion. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)

**Moon map and global percentage**
- [W] The station console map shows untouched (orange), started (blue) and finished (green) areas; waypoints are placed there. It has globe and flat views. — [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual); [Wikily: Interactive map](https://wikily.gg/moon-sweepers/interactive-map)
- [P] 1.0.4 map: right-click to set waypoints, focus or teleport; every robot appears on the map with its current activity; a teleport panel lists discovered stations. — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [P] The map shows 100% only when every sector is clean (it rounded up before), and picks the exact sector under the pointer when zoomed in. — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [G] A launch-week map readout: 145 cleaned, 182 partly cleaned, 163,503 untouched (total 163,830) = 0.09% after substantial early cleaning. — [VGKami progression guide](https://vgkami.com/moon-sweepers-progression-how-to-upgrade-collect-and-finish-the-moon/)
- [G] "Watching my overall completion percentage barely move" after clearing a large area is called out as part of the experience. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [W] Up to 12 waypoints, shared by the crew, each drawn as a 150 m light beam. — [Wikily: Waypoints and teleporting](https://wikily.gg/moon-sweepers/waypoints-and-teleporting)
- [P] In co-op, 1.0.4 reworked ground synchronisation so everyone sees the same cleaned ground, including robot trails. — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)

**Milestones**
- [W] Achievement rows: regions cleaned 1 / 10 / 100 / 1,000 / 10,000; Moon cleaned 1% / 10% / 50% / 100% "of the regions that hold dust". — [Wikily: Achievements](https://wikily.gg/moon-sweepers/achievements)

**Terminology conflict**
- [G] Two guide sites say a "section" is one hex and a "region" is a group of neighbouring sections. — [VGKami progression guide](https://vgkami.com/moon-sweepers-progression-how-to-upgrade-collect-and-finish-the-moon/); contradicted by [Wikily: Regions](https://wikily.gg/moon-sweepers/regions), which treats region = sector = one hex, and by the Steam achievement texts, which use "region" and "sections" for the same 1/10/100/1,000/10,000 row ([Steam achievements page](https://steamcommunity.com/stats/5335510/achievements)).

### Inferences
- (Computed.) 163,842 = 10 × 128² + 2, the cell count of an icosahedral geodesic grid at frequency 128: 163,830 hexagons plus 12 pentagons. This matches both the "163,830" map readout and the "12 five-sided sectors" note, so the Moon is almost certainly a subdivided icosphere with per-cell dust accounting.
- (Computed.) 4π × 2,000² = 50.27 km²; divided by 163,842 gives 306.8 m² per sector, matching the wiki's 307 m². A regular hexagon of that area has a side of about 10.9 m and is about 18.8 m across flats.
- (Computed.) Total dust on the Moon is at most about 5.0 million kg (50.27 km² × 0.1 kg/m²). That is about $5.0M sold raw at base price, about $35M if all of it became moon stone, and about $45M at the maximum 1.28× multiplier. Flat sector pay adds $1.64M (163,842 × $10).
- The 1% completion tolerance plus the "dust under structures doesn't count" rule are the anti-frustration devices for a percent-complete game: the player never has to hunt for the last speck.
- Speculation: the heavy save-file problems on "heavily cleaned" worlds at launch suggest cleaned ground is stored as dense per-sector mask data, not as a simple per-sector number.

### Gaps
- No source describes the dust rendering technique, whether dust depth varies visibly, or how craters/boulders affect cleaning beyond "less dust where bare or under boulders".
- No screenshot-level description of the exact HUD layout (positions, fonts) was found.
- Whether the global percentage is permanently on the HUD or only on the map/scoreboard is not stated explicitly.

## 3. Tools and equipment: full list, tiers, stats, vehicles, robots, machines

### Takeaway
There are six handheld cleaning tools (toothbrush to a 0.99 m broom) plus a building tool, five vehicles with seven upgrade lines each, three robots, five suit-gear lines and eleven machines. Cleaning width grows from 0.12 m to 5.6 m and carried dust from 0.5 kg to 5,700 kg, with each price step costing roughly 2–3× the previous one.

### Cited Findings

**Handheld cleaning tools** — source: [Wikily: Cleaning tools](https://wikily.gg/moon-sweepers/cleaning-tools); cumulative column from [Fextralife beginner's guide](https://moonsweepers.wiki.fextralife.com/Beginner's_Guide)

| Tool | Price | Cumulative | Width | Container (base) | Container at level I / II / III |
|---|---|---|---|---|---|
| Toothbrush | Free | $0 | 0.12 m | 0.5 kg | 1 / 2 / 4 kg |
| Nail brush | $5 | $5 | 0.19 m | 0.75 kg | 1.5 / 3 / 6 kg |
| Hand brush | $10 | $15 | 0.25 m | 1 kg | 2 / 4 / 8 kg |
| Household broom | $25 | $40 | 0.44 m | 3 kg | 6 / 12 / 24 kg |
| Wide broom | $75 | $115 | 0.66 m | 6 kg | 12 / 24 / 48 kg |
| Extra wide broom | $150 | $265 | 0.99 m | 12 kg | 24 / 48 / 96 kg |
| Building tool | $50 | — | — | — | — |

- [W] Supply-wall flavour text: Toothbrush, "Where everyone starts: slow, but it reaches into every corner."; Extra wide broom, "The widest broom there is: long lanes in one pass." — [Wikily: Toothbrush](https://wikily.gg/moon-sweepers/cleaning-tools/toothbrush); [Wikily: Extra wide broom](https://wikily.gg/moon-sweepers/cleaning-tools/extra-wide-broom)
- [G] Tools appear to unlock in shop order: the Household Broom is "about $40 with prerequisites", the whole chain of cleaning and building tools totals $315, and the Wide Broom "requires the preceding broom upgrade". — [VGKami progression guide](https://vgkami.com/moon-sweepers-progression-how-to-upgrade-collect-and-finish-the-moon/); [GameRant beginner tips](https://gamerant.com/moon-sweepers-beginner-tips/). Contradicted by [games.gg beginner's guide](https://games.gg/moon-sweepers/guides/moon-sweepers-beginners-guide/), which suggests skipping the Nail Brush and Hand Brush.
- [W] Container upgrades double capacity at each of three levels (×2, ×4, ×8) and double in price each level: Toothbrush $5 / $10 / $20; Extra wide broom $120 / $240 / $480. Totals per tool: $35, $53, $70, $210, $420, $840 (all six: $1,628). — [Wikily: Toothbrush](https://wikily.gg/moon-sweepers/cleaning-tools/toothbrush); [Wikily: Extra wide broom](https://wikily.gg/moon-sweepers/cleaning-tools/extra-wide-broom); [Wikily: Upgrade matrix](https://wikily.gg/moon-sweepers/upgrade-matrix); [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)
- [G] Container upgrades are per tool and do not carry over to the next broom, which is why guides say not to invest in the toothbrush. — [VGKami progression guide](https://vgkami.com/moon-sweepers-progression-how-to-upgrade-collect-and-finish-the-moon/)
- [W] Tool Belt: starts with 1 quick slot, expands to 6 for $15 / $60 / $180 / $450 / $1,200. — [Wikily: Suit gear](https://wikily.gg/moon-sweepers/suit-gear)

**Suit gear (bought at the supply wall, shared by the whole crew)** — source: [Wikily: Suit gear](https://wikily.gg/moon-sweepers/suit-gear)

| Gear | Levels and prices | Effect |
|---|---|---|
| Tool Belt | $15 / $60 / $180 / $450 / $1,200 | 2 / 3 / 4 / 5 / 6 quick slots |
| Forward Jetpack | $300 / $900 / $2,200 | 2 / 3 / 4 boosts per jump |
| Gravity Boots | $250 | Earth gravity, toggled |
| Helmet Lamp | $60 / $180 / $500 / $1,300 | 15 m flickering work lamp / 21 m LED / 29 m floodlamp / 40 m "lunar beacon" |
| Night Vision Goggles | $350 | Nights look like daytime without shadows (added in 1.0.4) |

**Vehicles (bought and stored at a $200 Garage; each player buys their own)** — source: [Wikily: Vehicles](https://wikily.gg/moon-sweepers/vehicles)

| Vehicle | Price | Cruise / boost speed | Cleaning width | Hopper | Capsule slots | Seats |
|---|---|---|---|---|---|---|
| Push sweeper (walk-behind) | $300 | 2.8 / 3.78 m/s | 1.35 m | 100 kg | 1 | — |
| Ride-on sweeper | $1,000 | 7.2 / 9.72 m/s | 1.98 m | 500 kg | 2 | 1 |
| Crew transport (van) | $2,000 | 7 / 9.45 m/s | none | none | 4 | 8 |
| Lunar sweeper | $2,500 | 6.5 / 8.78 m/s | 2.8 m | 1,200 kg | 4 | 1 |
| Mega vacuum rover | $6,000 | 5 / 6.75 m/s | 3.7 m | 3,000 kg | 6 | 1 |

- [W] Unloading: stop on a garage's collector pad and the hopper empties into the garage silo at 600 kg/s; the silo holds 6,000 kg and feeds belts as 1 kg capsules, one every 0.35 s. — [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)
- [G] Guides list the rover's intake as "4 m" and its tank as 2,500–3,000 kg; the wiki values are 3.7 m and 3,000 kg. — [VGKami progression guide](https://vgkami.com/moon-sweepers-progression-how-to-upgrade-collect-and-finish-the-moon/); [Wikily: Vehicles](https://wikily.gg/moon-sweepers/vehicles)

**Vehicle upgrades (per vehicle, owner only, paid from crew money)** — source: [Wikily: Vehicle upgrades](https://wikily.gg/moon-sweepers/vehicle-upgrades)

| Upgrade | Effect per level | Push | Ride-on | Crew transport | Lunar | Mega rover |
|---|---|---|---|---|---|---|
| Tuned Motors (3) | +10 / 20 / 30% top speed and pull | $130 / 300 / 750 | $250 / 600 / 1,500 | $500 / 1,200 / 3,000 | $630 / 1,500 / 3,750 | $750 / 1,800 / 4,500 |
| Big Hopper (3) | +30 / 60 / 90% hopper | $100 / 250 / 600 | $200 / 500 / 1,200 | — | $500 / 1,250 / 3,000 | $600 / 1,500 / 3,600 |
| Turbo Kit (2) | boost = 150 / 165% of cruise | $200 / 600 | $400 / 1,200 | $800 / 2,400 | $1,000 / 3,000 | $1,200 / 3,600 |
| Cruise Control (1) | holds speed | $250 | $500 | $1,000 | $1,250 | $1,500 |
| Suction Control (3) | up to +25 / 50 / 75% width at reduced speed | $200 / 450 / 1,000 | $400 / 900 / 2,000 | — | $1,000 / 2,250 / 5,000 | $1,200 / 2,700 / 6,000 |
| Quick Release (2) | +50 / 100% unloading speed | $80 / 200 | $150 / 400 | — | $380 / 1,000 | $450 / 1,200 |
| Floodlights (2) | +50 / 100% brightness, +40 / 80% reach | $50 / 150 | $100 / 300 | $200 / 600 | $250 / 750 | $300 / 900 |

- [G] All Ride-on upgrades together cost $10,600; a fully upgraded Mega Vacuum Rover hopper reaches 5,700 kg; Suction Control is selected with the mouse wheel and trades speed for width. — [GamerBlurb all-upgrades guide](https://gamerblurb.com/guides/moon-sweepers-all-upgrades); [Whisper of the House guide](https://www.whisperofthehouse.com/moon-sweepers)
- [W] Vehicle tricks pay cash on a clean landing: flip or barrel roll $2 each, spin $0.50 per 180°, BIG AIR (3 s+) $0.50, HUGE AIR (6 s+) $1.50; multiplier 1 + 0.5 per extra trick kind (max ×2.5); capped at $25 per landing; not upright 0.9 s after touchdown = "WIPEOUT!", nothing paid. Crewmates see the trick name and pay. — [Wikily: Vehicle tricks](https://wikily.gg/moon-sweepers/vehicle-tricks)

**Robots** — source: [Wikily: J.O.O.N.A.S. and robot vacuums](https://wikily.gg/moon-sweepers/joonas-robots); [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)

| Robot | Price | Work area | Width | Clean / travel speed | Bin | Dock store |
|---|---|---|---|---|---|---|
| Robot vacuum Mk I | $250 | 19 hexes (2 rings round its dock) | 1.3 m | 0.9 / 1.35 m/s | 15 kg | 100 kg |
| Robot vacuum Mk II | $500 | 37 hexes (3 rings) | 2.4 m | 1.2 / 1.8 m/s | 40 kg | 300 kg |
| J.O.O.N.A.S. | $20,000 | whole Moon | 5.6 m | 2 / 3 m/s | 60 kg | none (fires 20 kg capsules) |

- [W] Robot vacuums head home at 98% bin; the dock packs 1 kg capsules onto a belt; with no belt the dock fills and the robot waits. — [Wikily: J.O.O.N.A.S. and robot vacuums](https://wikily.gg/moon-sweepers/joonas-robots); [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual)
- [W] J.O.O.N.A.S. = "Just One Overpriced Nonessential Automated Sweeper": six arms, footprint 5.1 × 5.1 m, always goes to the nearest dusty sector, about 70 s per sector (54–74 s), 51 sectors per hour, no upgrades at all, cannot be pushed, full refund on removal. — [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)
- [P] J.O.O.N.A.S. since 1.0.4: cleans one hex at a time from the outside in until 100%, launches capsules to the nearest catcher from anywhere, routes around buildings, keeps working with no players nearby ("2x faster cleaning"). Since 1.0.5 it fires at the emptiest catcher in the nearest group (catchers within 100 m), moving on when all are over 80% full. — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960); [Patch 1.0.5 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973)
- [W] About 400 J.O.O.N.A.S. clear the whole Moon in 8 hours with nobody nearby. — [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)

**Machines and logistics** — source: [Wikily: Machines](https://wikily.gg/moon-sweepers/machines); [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income); [Wikily: Buildings](https://wikily.gg/moon-sweepers/buildings); merger behaviour from [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)

| Piece | Price | Key numbers |
|---|---|---|
| Conveyor belt | $0.50 per m | 0.75–30 m per belt, 1.1 m/s, capsules spaced 0.75 m, 0.5 m grid, 45° turn steps |
| Splitter / Merger | $5 each | mergers alternate inputs (1.0.4) |
| Packager | $100 | takes dust from the held tool, holds 100 kg, outputs a 1 kg capsule every 0.35 s |
| Garage | $200 | silo 6,000 kg, intake 600 kg/s, output 1 capsule per 0.35 s |
| Capsule catcher | $1,500 | takes 20 kg J.O.O.N.A.S. capsules, holds 100 kg, outputs 1 kg capsules; with no belt it pays the dust out directly |
| Pressure chamber | $500 | 10 kW; up to 5 kg dust → 5 kg sand per 12 s (25 kg/min) |
| Stone press | $1,000 | 18 kW; 1 kg dust + 1 kg sand → one 2 kg stone block per 6 s (10 blocks/min) |
| Solar post (S) | $75 | 3 kW, no battery, 16 m range |
| Solar twin (M) | $150 | 7.5 kW, 4 kWh battery, 24 m range |
| Solar tracker (L) | $300 | 16 kW, 10 kWh battery, 34 m range, follows the Sun |
| Railing | $0.60 per m | 0.5–30 m long, 1.12 m high |

- [W] Machines stop when power falls below 8% of their requirement; batteries charge from spare power at 92% efficiency and run machines at night. — [Wikily: Machines](https://wikily.gg/moon-sweepers/machines)
- [W] The build menu has about 98–99 pieces in total: square foundations (4 m, five styles at the same price), walls ($30–$90), window walls ($55–$115), sliding-door walls ($85–$145), and (per the patch notes) catwalks, ramps, stairs and shaped platforms. — [Wikily: Buildings](https://wikily.gg/moon-sweepers/buildings); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [P] Building rules after 1.0.5/1.0.6: build anywhere including on dust; build on, under and beside foundations; move mode (R) relocates a piece with everything on it for free; removal refunds 100% (was 75%); belts snap to a grid with 45°/90°/180° turns, climb ramps and stairs, and can close into loops. — [Patch 1.0.5 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [W] World capsule limit: 90,000 capsules (loose and on belts); at the limit nothing more is packed. — [Wikily: Resources and capsules](https://wikily.gg/moon-sweepers/resources-and-capsules)

### Inferences
- (Computed from width × cruise speed, with 307 m² sectors; ignores overlap, turning and unloading.) Theoretical maximum coverage: Push sweeper 3.8 m²/s (about 44 sectors/h), Ride-on 14.3 m²/s (about 167/h), Lunar sweeper 18.2 m²/s (about 213/h), Mega rover 18.5 m²/s (about 217/h). J.O.O.N.A.S. is documented at 51 sectors/h. A human in the best vehicle is therefore about 4× one $20,000 robot, which explains reviewers calling the robot "painfully slow" for its price.
- (Computed at 0.1 kg/m².) Hopper fill times at full coverage: Push sweeper about 4 min, Ride-on about 6 min, Lunar sweeper about 11 min, Mega rover about 27 min (about 51 min with Big Hopper III). Vehicle tiers lengthen the uninterrupted "sweep trip" roughly 2× per tier, the same rhythm as the handheld container tiers.
- The Lunar sweeper and Mega rover have nearly identical coverage rates; the rover's advantage is hopper size (2.5×) and Suction Control headroom, so the top vehicle tier buys longer trips, not faster cleaning.
- The price ladder across the whole game is roughly geometric: $5, $10, $25, $75, $150, $300, $1,000, $2,500, $6,000, $20,000.

### Gaps
- Per-level container prices for the Nail brush, Hand brush and Wide broom were only available as totals ($53, $70, $420); the ×2 pattern is confirmed only for the Toothbrush, Household broom level I ($30) and Extra wide broom.
- Depth, reach and stroke time for the four middle tools were not fetched.
- How much speed each Suction Control level costs is not documented.
- Vehicle handling parameters (acceleration, grip, mass) are not documented.

## 4. Economy and upgrades: currency, payment rates, Upgrade Matrix, sharing, pacing, late game

### Takeaway
There is one currency and one shared wallet. Dust sells for $1/kg, sand $3/kg, moon stone $7/kg, with a maximum additive payout multiplier of 1.28×, plus flat bonuses ($10 per sector, $100 per flag, $250 per site). The Upgrade Matrix is a five-branch tree of 23 nodes (52 purchasable levels) costing $18,138 in total, which players exhaust in roughly 5–9 hours while under 1% of the Moon is clean. After that the only money sinks are $20,000 robots and factory pieces, and there is no prestige layer.

### Cited Findings

**Income sources** — source: [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)

| Source | Base pay |
|---|---|
| Moon dust | $1 per kg (1 kg capsule = $1; 20 kg J.O.O.N.A.S. capsule = $20) |
| Moon sand | $3 per kg |
| Moon stone | $7 per kg (2 kg block = $14) |
| Cleaned sector | $10 ($25 / $40 with Region Bounty I / II, only when credited to a single player) |
| Untangled flag | $100 each (195 flags) |
| Surveyed lunar site | $250 each (26 sites) |
| Vehicle trick | up to $25 per clean landing |

- [W] Launch payout = kg × material value × $1 × multiplier, where multiplier = 1 + 6% per Market Contracts level + 10% if Lunar Exchange is owned. The two add (they do not multiply); maximum 1.28×, so stone is at most $8.96/kg. — [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)
- [W] Payment routes: belt into a station intake is paid as capsules arrive; dust in a tool is sold at a deposit intake when its button is pressed; a capsule catcher with no outfeed belt sends its dust to the station and is "paid with the next launch". — [Wikily: Resources and capsules](https://wikily.gg/moon-sweepers/resources-and-capsules)
- [G] One guide lists flags at $200 each. — [GameRant beginner tips](https://gamerant.com/moon-sweepers-beginner-tips/); contradicted by [Wikily: Interactive map](https://wikily.gg/moon-sweepers/interactive-map) ($100).
- [W] Value added by processing at full power: one Pressure chamber converts 25 kg/min of dust (+$50/min); one Stone press makes 10 blocks/min (+$100/min). — [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)

**Upgrade Matrix: structure**
- [G] The matrix is a holographic terminal at each station with five branches (Containers, Cleaning, Suit, Logistics, Economy). It improves handheld tools only; it does not increase vehicle cleaning width or hopper capacity. — [games.gg upgrades guide](https://games.gg/moon-sweepers/guides/moon-sweepers-best-upgrades-to-unlock/)
- [W] It has a hub node, "Collector Uplink", owned from the start, from which every branch grows; 23 purchasable upgrades; every level of everything costs $18,138. To buy, aim at the hologram behind the station's service table, press E, then hold the install button. — [Wikily: Upgrade matrix](https://wikily.gg/moon-sweepers/upgrade-matrix); [Fextralife beginner's guide](https://moonsweepers.wiki.fextralife.com/Beginner's_Guide)
- [W] No matrix node affects J.O.O.N.A.S. — [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)

**Upgrade Matrix: every node** — sources: [Wikily: Upgrade matrix](https://wikily.gg/moon-sweepers/upgrade-matrix), [Upgrade calculator](https://wikily.gg/moon-sweepers/upgrade-calculator), node pages for [Wide Heads](https://wikily.gg/moon-sweepers/upgrade-matrix/wide-heads), [Deep Heads](https://wikily.gg/moon-sweepers/upgrade-matrix/deep-heads), [Long Reach](https://wikily.gg/moon-sweepers/upgrade-matrix/long-reach), [Servo Stride](https://wikily.gg/moon-sweepers/upgrade-matrix/servo-stride), [Lunar Leap](https://wikily.gg/moon-sweepers/upgrade-matrix/lunar-leap), [Rapid Transfer](https://wikily.gg/moon-sweepers/upgrade-matrix/rapid-transfer), [Capsule Tether](https://wikily.gg/moon-sweepers/upgrade-matrix/capsule-tether), [Throw Assist](https://wikily.gg/moon-sweepers/upgrade-matrix/throw-assist), and [Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)

| Branch | Node | Requires | Level I | Level II | Level III | Total | Effect by level |
|---|---|---|---|---|---|---|---|
| Containers | 6 tool containers (one per tool) | hub | see section 3 | ×2 price | ×2 price | $1,628 | capacity ×2 / ×4 / ×8 |
| Containers | Dust Compactor | a container upgrade at level I | $150 | $450 (derived) | $1,200 (derived) | $1,800 | +15 / +30 / +45% capacity, all tools |
| Containers | Auto-Packer | Dust Compactor II | $2,000 | — | — | $2,000 | full containers pack themselves into a capsule |
| Cleaning | Wide Heads | hub | $40 | $140 | $400 | $580 | +8 / +16 / +24% width |
| Cleaning | Deep Heads | Wide Heads I | $90 | $280 | — | $370 | +12 / +24% depth |
| Cleaning | Long Reach | Wide Heads I | $70 | $220 | — | $290 | +0.75 / +1.5 m reach |
| Cleaning | Surge Heads | Wide Heads III, Deep Heads II, Long Reach II | $1,500 | — | — | $1,500 | +10% width and depth, +0.5 m reach |
| Suit | Servo Stride | hub | $50 | $160 | $450 | $660 | +7 / +14 / +21% movement speed |
| Suit | Lunar Leap | Servo Stride I | $80 | $250 | — | $330 | +20 / +40% jump height |
| Suit | Exo Frame | Servo Stride III, Lunar Leap II | $1,200 | — | — | $1,200 | +8% speed, +15% jump |
| Logistics | Rapid Transfer | hub | $30 | $100 | $300 | $430 | −25 / −44 / −58% deposit time |
| Logistics | Capsule Tether | Rapid Transfer I | $60 | $200 | — | $260 | pickup reach 3.5 m → 5 / 6.5 m |
| Logistics | Throw Assist | Capsule Tether I | $80 | $240 | — | $320 | +25 / +50% throw distance |
| Logistics | Express Dock | Rapid Transfer III, Throw Assist | $900 | — | — | $900 | −50% deposit time |
| Economy | Market Contracts | hub | $120 | $400 | $1,100 | $1,620 | +6 / +12 / +18% launch payout |
| Economy | Supplier Network | Market Contracts | $250 | $700 | — | $950 | −5 / −10% on tools and container upgrades only |
| Economy | Region Bounty | Market Contracts | $200 | $600 | — | $800 | +$15 / +$30 per sector credited to a player |
| Economy | Lunar Exchange | Market Contracts III, Supplier Network II, Region Bounty | $2,500 | — | — | $2,500 | +10% launch payout |

- [W] Branch totals: Containers $5,428, Cleaning $2,740, Suit $2,190, Logistics $1,910, Economy $5,870. — [Wikily: Upgrade matrix](https://wikily.gg/moon-sweepers/upgrade-matrix)
- [W] Stacking rules: payout bonuses add (1.28× max); width adds (+24% + 10% = +34%); speed multiplies (1.21 × 1.08 = +30.68%); jump multiplies (+61%); deposit time multiplies (Rapid Transfer III with Express Dock = −78.91%). — [Wikily: Servo Stride](https://wikily.gg/moon-sweepers/upgrade-matrix/servo-stride); [Wikily: Rapid Transfer](https://wikily.gg/moon-sweepers/upgrade-matrix/rapid-transfer); [Wikily: Wide Heads](https://wikily.gg/moon-sweepers/upgrade-matrix/wide-heads)
- [W] Break-evens: Market Contracts I pays back after $2,000 of base-value launches, level II after a further $6,667, level III after a further $18,334, Lunar Exchange after $25,000. Supplier Network (cost $950) can save at most $194.30 solo and $666.80 for a full crew of 16. — [Wikily: Selling and income](https://wikily.gg/moon-sweepers/selling-and-income)
- [W] Page-internal conflicts: Dust Compactor's prerequisite is given both as "any one container upgrade at level I" and as all six; the J.O.O.N.A.S. page refers to "29 upgrade tree nodes" while the matrix page counts 23 upgrades. — [Wikily: Upgrade matrix](https://wikily.gg/moon-sweepers/upgrade-matrix); [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)

**What is shared in co-op**
- [P] Since 1.0.3 (Oct 24, one day after launch): "the whole crew uses the host's upgrade matrix, and anyone's purchase upgrades everyone". At launch each player had to buy matrix upgrades separately from the shared wallet. — [Patch 1.0.3 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039175)
- [W] Shared: money, waypoints, the upgrade matrix, container upgrades, suit gear. Personal: tools and vehicles (bought per player from crew money). — [Wikily: Multiplayer](https://wikily.gg/moon-sweepers/multiplayer)

**Late-game economy**
- [C] Station intakes are the hard cap: "You have 4 stations, with 12 belt inputs each." One player reports $23k/min with the Moon 49% done, about 180 J.O.O.N.A.S. and all belts in use; others report $17–18k, $23.7k and about $30k per minute; the original poster stalled at "just over 5.5k/min". — [Steam discussion: "Are earnings capped at 5k?"](https://steamcommunity.com/app/5335510/discussions/0/568178748713855671/)
- [C] One layout: North, East and West stations each with 4 stone belts and 8 dust belts, South with 12 belts from 12 catchers; that player asks for "faster belts or more stations". — [Steam discussion: "Are earnings capped at 5k?"](https://steamcommunity.com/app/5335510/discussions/0/568178748713855671/)
- [G] Suggested starter factory: one Capsule Catcher feeding two Pressure Chambers and five Stone Presses; two large solar panels per Pressure Chamber and three per Stone Press. — [GameRant beginner tips](https://gamerant.com/moon-sweepers-beginner-tips/)
- [G] Reviewer: "the progression system needs more depth after the first several hours"; there are few processing machines and they cannot be upgraded; J.O.O.N.A.S.'s performance does not justify its cost. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [G] Russian press summary of player criticism: the upgrade tree ends well before even 1% of the Moon is cleaned. — [PlayGround.ru post in the Steam news feed](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=5335510&count=40&maxlength=0)
- [P] Spending funnel: spent $10,000 72.2%, spent $100,000 49.8%, spent $1,000,000 26.6%; earned $100,000 42.0%, earned $1,000,000 24.9%. (Since 1.0.7, crew earnings count for every member, which inflates these.) — [Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510); [Patch 1.0.7 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886)

**Prestige / meta layers**
- [P] None exists in 1.0.7. The developers tease post-completion content: "WHAT HAPPENS WHEN THE MOON IS CLEAN? ... Spoiler alert: More work ... cleaning the Moon might only be the beginning of your career." Update 1.1 (planned December 2026) promises new production machines and chains, new materials, more tools and upgrades, better automation and "expanded progression", "especially focused on making the late game more rewarding". — ["600,000" developer post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715)

### Inferences
- (Computed.) Total cost of everything personal/shared except vehicles, robots and factory pieces: matrix $18,138 + suit gear $7,945 + tools $315 = about $26,400. All five vehicles cost $11,800 and every upgrade on all five about $83,900 more. The entire authored upgrade content is therefore about $122,000, yet half of all players have spent over $100,000 and a quarter over $1,000,000: the back half of the game's spending is repeat purchases of the same $20,000 robot.
- (Computed.) The 23 nodes contain 52 purchasable levels in total: Containers 22 (six tool containers × 3, Dust Compactor 3, Auto-Packer 1), Cleaning 8, Suit 6, Logistics 8, Economy 8.
- (Computed.) Cost growth inside the matrix: level II costs about 3.0–3.5× level I and level III about 2.7–3.0× level II, while effects grow linearly (+8% / +16% / +24%). Container upgrades are the exception (price ×2 for capacity ×2). Capstone nodes cost $900–$2,500 and require the whole branch.
- (Computed.) Belt throughput is 1.1 m/s ÷ 0.75 m ≈ 88 items per minute per belt. With 12 inputs at each of 4 stations that is 4,224 items per minute: about $5,400/min if everything is raw 1 kg dust at 1.28×, and about $75,700/min if everything is 2 kg stone blocks. The "5.5k/min" plateau one player hit is exactly the raw-dust ceiling; reported $17–30k/min figures are partial conversion to stone.
- (Computed, using the maximum dust density.) One J.O.O.N.A.S. gathers at most about 1,200–1,600 kg/h plus 51 sector bonuses: about $2,000–2,600/h selling raw dust (payback about 8–10 hours) or about $11,000–15,000/h if fully converted to stone (payback about 1.5 hours). The processing chain, not the robot, is where the money is.
- Supplier Network cannot pay for itself solo ($950 for at most $194.30 of savings); it functions as a gate on the path to Lunar Exchange.
- The design has no exponential income curve to match its exponential task size: income is capped by a fixed number of station intakes, which is why late-game play is reported as waiting.

### Gaps
- Base deposit time and the size of a station's launch container are not documented.
- The "12 belt inputs per station" figure comes from players, not from patch notes or the wiki.
- Whether capsule catchers without belts bypass the belt cap in practice (one player claims $84k/min) is unverified.
- No data on how many J.O.O.N.A.S. a typical finished save used; anecdotes range from 20 to about 1,300.

## 5. World and content: zones, landmarks, collectibles, hazards, lore, goals, ending

### Takeaway
The whole game is one persistent, uniform Moon with no biomes, no enemies and no survival meters. Content beyond dust is four fixed stations with a lounge, 195 country flags to untangle, 26 real lunar landing sites to survey, a 60-minute day/night cycle, and a satirical corporate framing. Cleaning every sector triggers a 25.4-second ending and the "Time To Go Sleep..." achievement.

### Cited Findings

**Stations and travel**
- [W] Four stations: North (start, at the north pole), South (south pole), East (0°, 90° E), West (0°, 90° W). — [Wikily: Waypoints and teleporting](https://wikily.gg/moon-sweepers/waypoints-and-teleporting)
- [W] "The Collector" is the building with the supply wall, the launcher and the intake for belts; the upgrade hologram is behind each station's service table. Steam achievement text says "depot" where the game's own text says "station". — [Wikily: Collector and stations](https://wikily.gg/moon-sweepers/collector-and-stations)
- [W] Station facilities: coffee machine (drink in 4 sips of 1.2 s; mug can be thrown), chess (against a crewmate or the computer), air hockey (first to 10), bunks, a saved whiteboard per station (marker, line, box, circle, eraser, 60-step undo), lockers that open the astronaut look editor, and a radio with tracks, a queue and crew mixes. — [Wikily: Station facilities](https://wikily.gg/moon-sweepers/station-facilities)
- [G] One guide saw "12" on the Moon Map's station counter and notes that some sources claim 12 stations. — [Whisper of the House guide](https://www.whisperofthehouse.com/moon-sweepers); contradicted by [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual) ("There are four stations").
- [P] Store copy says "place depots near your work", but 1.0.6 removed nine obsolete build pieces including "depot foundations", and players ask for "more stations". — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)

**Collectibles and landmarks**
- [W] The map has 225 markers: 195 flags (one per country, Afghanistan to Zimbabwe, $100 each to untangle and raise), 26 lunar sites ($250 each to survey) and 4 stations. — [Wikily: Interactive map](https://wikily.gg/moon-sweepers/interactive-map)
- [W] Lunar sites are real missions at their real coordinates, e.g. Apollo 11 (1° N, 23° E), Apollo 12, 14, 15, 16, Beresheet, Blue Ghost Mission 1, Chang'e 3 and Yutu, Chang'e 4 and Yutu-2, Ebb and Flow (GRAIL), Hakuto-R Mission 1. — [Wikily: Interactive map](https://wikily.gg/moon-sweepers/interactive-map)
- [W] Both are interacted with by holding a key at the object (flags "are tangled across the Moon"; sites are "landers, rovers, crash sites"). — [Wikily: Field manual](https://wikily.gg/moon-sweepers/field-manual)
- [C] A player review says flags and lunar sites "give no meaningful rewards". — [Steam top-rated reviews](https://steamcommunity.com/app/5335510/reviews/?browsefilter=toprated)

**Day/night and hazards**
- [W] A full day is 60 real minutes: 30 minutes of sun and 30 of night at every location; the Sun moves along a great circle; bunks do not skip the night. Solar panels give full output while the Sun is up. — [Wikily: Day and night](https://wikily.gg/moon-sweepers/day-and-night)
- [G] There are no enemies, survival meters or main storyline; night makes dust harder to see and solar machines unreliable when stored power runs low. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [W] The only "damage" is slapstick: a vehicle moving at 1.2 m/s or faster knocks a crewmate flying; they get up within 9 s. — [Wikily: Station facilities](https://wikily.gg/moon-sweepers/station-facilities)

**Story, tone, humour**
- [P] Framing: "The Lunar Surface Department (LSD) has sent you and your crew to clean it up. Unfortunately, the budget only covered a toothbrush." Closing line: "Stop being lazy, you've got whole Moon to clean. Better get started." — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [W] Employment agreement jokes: job title "Junior Surface Hygiene Associate, Disposable Grade"; "Your application was the cheapest."; "Your shift ends when the Moon is clean."; oxygen plan, "By breathing, you automatically enroll."; resignation needs thirty Earth years' written notice. — [Wikily: Lore](https://wikily.gg/moon-sweepers/lore)
- [W] The Field Manual (H) has nine chapters: Controls, Your job, Cleaning, Getting paid, Building, Robots, Vehicles, Exploring, Crew; reading it is "mandatory and unpaid". — [Wikily: Lore](https://wikily.gg/moon-sweepers/lore)

**Goals and achievements (33 total; global unlock rates on Dec 9, 2026)** — sources: [Wikily: Achievements](https://wikily.gg/moon-sweepers/achievements); [Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510)

| Row | Thresholds → unlock rate |
|---|---|
| Dust collected | 10 kg 98.1% · 100 kg 93.6% · 1,000 kg 83.8% · 10,000 kg 61.1% |
| Sectors cleaned | 1 → 96.5% · 10 → 90.8% · 100 → 77.9% · 1,000 → 47.8% · 10,000 ("Hex Appeal") → 23.8% |
| Deliveries to stations | 1 → 97.8% · 100 → 55.5% · 1,000 → 4.2% · 10,000 ("Do You Live Here?") → 2.3% |
| Launches | 1 → 98.0% · 10 → 90.6% |
| Money earned | $1,000 83.4% · $10,000 63.6% · $100,000 42.0% · $1,000,000 24.9% |
| Money spent | $10,000 72.2% · $100,000 49.8% · $1,000,000 26.6% |
| Moon cleaned | 1% ("You Missed a Spot") 43.8% · 10% ("Visible From Space") 22.3% · 50% ("Half Way There") 12.0% · 100% ("Time To Go Sleep...") 8.0% |
| One-offs | first sweep 99.9% · better brush 98.3% · first belt 90.0% · first structure 85.9% · first vehicle 83.1% · crew of 2+ ("OH You Have Friends?") 57.6% · belt loop ("It'll Get There Eventually", hidden) 44.6% |

**Ending**
- [W] The ending "plays by itself once every region of the Moon is cleaned" (completed regions plus dust-free regions = 163,842) and lasts 25.4 seconds. — [Wikily: Ending](https://wikily.gg/moon-sweepers/ending)
- [P] Developer on what follows: "Spoiler alert: More work." — ["600,000" developer post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715)

### Inferences
- (Computed.) The pole-to-equator distance between North Station and East or West Station is a quarter of the circumference, about 3.1 km; that is about 7 minutes in a Ride-on sweeper at cruise speed and about 10.5 minutes in the Mega rover. The whole Moon's circumference is about 12.6 km. The world is small enough to cross in minutes yet large enough that its 50 km² surface cannot be hand-cleaned.
- All flags and sites together are worth $26,000 (195 × $100 + 26 × $250), slightly more than one J.O.O.N.A.S.; exploration is a one-off early cash boost, not a system.
- The 8.0% rate for the 100% achievement is inflated: since 1.0.6 an achievement unlocked in a crew is granted to everyone present, so joining a nearly clean public Moon counts.
- The "12 stations" reading most likely confuses the 12 belt inputs per station with a station count.

### Gaps
- What the 25.4-second ending shows, and whether play continues afterwards, is not described anywhere I could reach.
- Only 11 of the 26 lunar sites were named in fetched sources; the radio track list was not retrieved.
- No source describes terrain variety (craters, maria, boulders) in any detail; there appear to be no biomes or zones beyond real-Moon coordinates.
- No random events or hazards were found; if any exist they are undocumented.

## 6. Co-op: how 16-player co-op works and why it matters

### Takeaway
Up to 16 players share the host's persistent Moon, one wallet and (since day two) one upgrade tree, while tools and vehicles stay personal. Co-op is the most consistently praised aspect: it turns a repetitive solo grind into a social hangout with physics comedy, role-splitting and station mini-games.

### Cited Findings
- [W] Crew size up to 16 including the host; three privacy settings (Friends only, Public, Invite only); five save slots, each holding one Moon that belongs to the host; if the host leaves, the game ends for everyone; joiners need the same game version. — [Wikily: Multiplayer](https://wikily.gg/moon-sweepers/multiplayer)
- [W] Shared: one wallet (starting at $0), waypoints (12), teleport costs, the upgrade matrix, container upgrades, suit gear, the Moon and the host's clock. Personal: tools and vehicles. — [Wikily: Multiplayer](https://wikily.gg/moon-sweepers/multiplayer)
- [G] The launch design combined a shared bank account with buyer-only upgrades, so one player's purchase drained a pool everyone used; this was the first thing patched. — [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/); [Patch 1.0.3 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039175)
- [P] Host tools: kick and ban (1.0.3); per-player switches for building, driving and spending (1.0.6); a first-time joiner of a Public crew starts with building and spending off; a warning before going public (1.0.5); "Friends only" restricted to the host's Steam friends (1.0.6); the Moon's owner can remove other players' vehicles (1.0.7). — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031); [Patch 1.0.5 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973); [Patch 1.0.7 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886)
- [P] 1.0.7 "Fairer Crew Money": the host prices everything a crewmate builds, changes or removes and pays for crewmates' vehicles and teleports; a crewmate can no longer change the team's money directly. — [Patch 1.0.7 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886)
- [P] Achievements unlocked while playing together unlock for the whole crew (1.0.6); crew earnings count toward everyone's money achievements (1.0.7). — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031); [Patch 1.0.7 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886)
- [P] Communication is text chat read aloud by text-to-speech (a "Chat voice" slider exists; Steam lists "Chat Text-to-speech"); messages are up to 120 characters. — [Patch 1.0.5 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973); [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english); [Wikily: Station facilities](https://wikily.gg/moon-sweepers/station-facilities)
- [P] Crewmates see each other's building-tool holograms (1.0.6), and any crewmate can add splitters and mergers to others' belts (1.0.4). — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031); [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [P] Store copy leans on the social joke: "There's enough dust to keep everyone busy. Whether everyone actually works is another matter." — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [P] 57.6% of players have been in a crew of two or more. — [Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510)
- [G] Typical roles: one player hauls, one builds conveyor lines, one runs the refinery, and "someone usually ends up riding on top of a moving truck"; chaos examples include a delivery ruined by a crater crash and a conveyor layout that becomes a group argument. — [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/)
- [G] "It gets even better when we play with friends"; co-op "turns repetitive work into a social activity". — [Steam Deck HQ](https://steamdeckhq.com/news/moon-sweepers-is-perfect-simulator-for-steam-deck/); [Yomiqo review](https://www.yomiqo.com/en/moon-sweepers-review-2026/)
- [C] Dissent: one 33-hour reviewer calls it "poor with friends" in the late game because there is nothing left for people to do. — [Steam top-rated reviews](https://steamcommunity.com/app/5335510/reviews/?browsefilter=toprated)
- [G] Public servers can expose your structures to interference. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)

### Inferences
- A cheap ($8.99), instantly explainable co-op game where up to 16 friends can drop into one persistent world is the same formula as other viral "friend-slop" hits; the price and the 16-seat lobby make it easy for one buyer to pull in a whole friend group.
- The game has no difficulty scaling with player count (none is documented), so more players simply means faster cleaning and shared upgrades; co-op is strictly an accelerator.
- Station mini-games (chess, air hockey, coffee, whiteboard, radio) give idle players something to do while robots work, which suits streaming and voice-chat hangouts.

### Gaps
- No built-in voice chat is documented; cross-play between Windows and macOS is not confirmed.
- No data on average lobby size.

## 7. Length and pacing: hours to credits and 100%, tedium, sessions, saves

### Takeaway
The authored progression lasts roughly 2–9 hours, by which point every upgrade is bought and less than 1% of the Moon is clean. Reaching 100% is an automation and waiting exercise whose length depends entirely on robot count: about 8 hours of robot time with roughly 400 J.O.O.N.A.S., versus community estimates of about 600 hours without mass automation. The most common complaint in reviews is this cliff.

### Cited Findings
- [C] "It takes about 6-8 hours to unlock all upgrades if you're efficient in single player, but if you want to clean 100% of the moon it will take about 600 hours or so." — [Steam discussion: "How long is this game in total?"](https://steamcommunity.com/app/5335510/discussions/0/570427041543905177/)
- [C] Progress reports from launch week: 0.353% (579 sectors) after 7 hours; under 1% after 18 hours solo; 1.093% after 11 hours for a 2–3 player crew with about 20 J.O.O.N.A.S. — [Steam discussion: "How long is this game in total?"](https://steamcommunity.com/app/5335510/discussions/0/570427041543905177/)
- [G] Aggregated reviewer reports: all upgrades in about 5–9 hours at under 1% cleaned; 1% of the Moon typically takes 20+ hours; one player reported 1.6% after 26 hours; one unsourced report of 100% in about 25 hours with heavy automation. — [moonsweepersguide.app](https://moonsweepersguide.app/how-long-to-beat)
- [C] Top-rated reviews: "fun for 6 hours, then a waiting game with virtually zero progression" (27.5 h); "everything unlocks in about two hours" (34.7 h); progress is good "for 1–2 hours, then plateaus below 1%" (8 h); "This game was not designed to be played after 10 hours" (33.1 h); one 54-hour reviewer says most hours came from overnight runs for an achievement. — [Steam top-rated reviews](https://steamcommunity.com/app/5335510/reviews/?browsefilter=toprated)
- [C] Late-game rate with about 300 robots: 0.125% per minute, with FPS under 30. — [Steam top-rated reviews](https://steamcommunity.com/app/5335510/reviews/?browsefilter=toprated)
- [W] About 400 J.O.O.N.A.S. clear the whole Moon in 8 hours with nobody nearby (51 sectors per hour each). — [Wikily: J.O.O.N.A.S.](https://wikily.gg/moon-sweepers/joonas-robots/j-o-o-n-a-s)
- [G]/[P] Share of players with the 100% achievement over time: 0.0% on Oct 28 and 1.8% on Nov 1 (guide-site snapshots), 8.0% on Dec 9 (Steam API). — [moonsweepersguide.app](https://moonsweepersguide.app/how-long-to-beat); [Steam global achievement API](https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=5335510)
- [G] Press framing: "The map is massive and can take tens of hours to sweep." — [GameRant](https://gamerant.com/steam-new-open-world-games-moon-sweepers-player-count/)
- [G] Reviewer: "I don't think reaching 100% completion is necessary to appreciate the game." — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)

**Anti-tedium devices that exist**
- [P] Robots keep working with no players nearby (1.0.4); a vehicle keeps cruising and sweeping while the game is tabbed out (1.0.6); cruise control and Auto-Packer remove held inputs. — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [W] Side activities that pay or entertain: vehicle tricks, flags, survey sites, chess, air hockey. — [Wikily: Vehicle tricks](https://wikily.gg/moon-sweepers/vehicle-tricks); [Wikily: Station facilities](https://wikily.gg/moon-sweepers/station-facilities)
- [G] Players requested a sweep toggle so the mouse button need not be held; a mod provides one. — [moonsweepers.com motion-sickness page](https://moonsweepers.com/troubleshooting/motion-sickness/); [projectmods.io toggle-sweep mod](https://projectmods.io/games/moon-sweepers/toggle_sweep_key_rebinding/)

**Save system and session structure**
- [W] Five save slots, one Moon each; no missions or levels, just one persistent world. — [Wikily: Multiplayer](https://wikily.gg/moon-sweepers/multiplayer)
- [P] Up to 5 automatic backups per slot, taken a minute into every session and then every 30 minutes; damaged saves self-repair; Steam Cloud is supported; building is saved 2 seconds after the last piece placed. — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [P] Steam categorises it as "Playable at your own pace" and "Playable without Timed Input". — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)

### Inferences
- (Computed.) 1% of the Moon is about 1,638 sectors. A perfect Mega-rover driver covers at most about 217 sectors per hour, so 1% is at least 7.5 hours of flawless driving and 100% is at least about 750 hours, consistent with the community's "about 600 hours" figure. The "0.125% per minute" report equals about 240 J.O.O.N.A.S. working, matching that reviewer's "about 300 robots".
- The progression content is front-loaded into roughly the first two hours (Steam's refund window) and the following evening; the achievement funnel shows the cliff: 63.6% earn $10,000 but only 43.8% reach 1% of the Moon and 22.3% reach 10%.
- The game has idle-game properties (robots work unattended, overnight runs) without idle-game scaffolding (no offline progress, no prestige, no exponential upgrades), which is the structural reason the late game reads as "waiting".
- For a successor design, the clear lesson is to keep unlock cadence alive across the whole task, or to make the task size match the upgrade content.

### Gaps
- No HowLongToBeat entry or median-playtime figure was found (Gamalytic's playtime data is behind an API key).
- It is not documented whether any progress happens while the game is closed; evidence points to none.
- No verified speedrun record; TikTok search pages mention speedruns but give no times.

## 8. Presentation: art style, UI/UX, audio, "juice"

### Takeaway
Presentation is functional and atmospheric: a grey lunar surface under a visible Earth, a calm ambient soundtrack plus an in-game radio, diegetic shops (a supply wall and a holographic upgrade terminal), and deadpan corporate humour. Sources say little about sound effects, and the camera and some assets drew criticism.

### Cited Findings
- [G] Visuals: a mostly empty grey lunar landscape with Earth overhead and a day/night cycle. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [G] The main visual reward is ground changing colour as it is cleaned and messy outposts turning into automated operations. — [Yomiqo review](https://www.yomiqo.com/en/moon-sweepers-review-2026/); [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/)
- [G] Audio: the soundtrack "complements that feeling perfectly" and suits long sessions; an "ambient soundtrack" makes solo play "pleasantly relaxing"; reviewers repeatedly praise a calm, peaceful soundtrack. — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim); [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/); [moonsweepers.com review roundup](https://moonsweepers.com/review/)
- [W] An in-station radio offers tracks, a queue and crew mixes. — [Wikily: Station facilities](https://wikily.gg/moon-sweepers/station-facilities)
- [P] English has full audio; chat is voiced by text-to-speech; stereo sound and custom volume controls are listed. — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [W] Diegetic UI: tools and gear hang on a physical supply wall; upgrades are installed at a hologram by aiming, pressing E and holding an install button; robot status panels open by aiming at a dock (4 m) or J.O.O.N.A.S. (12 m); the capsule catcher's glass shows the dust inside. — [Fextralife beginner's guide](https://moonsweepers.wiki.fextralife.com/Beginner's_Guide); [Wikily: J.O.O.N.A.S. and robot vacuums](https://wikily.gg/moon-sweepers/joonas-robots); [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [W] Juice: on-screen trick callouts (FRONTFLIP, DOUBLE BARREL ROLL, 540 SPIN, BIG AIR, HUGE AIR, WIPEOUT!) with a cash value; `SECTION COMPLETE` banners; an income-per-minute readout. — [Wikily: Vehicle tricks](https://wikily.gg/moon-sweepers/vehicle-tricks); [games.gg cleaning guide](https://games.gg/moon-sweepers/guides/moon-sweepers-cleaning-guide-controls-progress/); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031)
- [W] Player avatar: an astronaut with an editor for suit and visor colours; equipped goggles are visible on the model. — [Wikily: Station facilities](https://wikily.gg/moon-sweepers/station-facilities); [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [P] Graphics options added in 1.0.6: DLSS (DLAA/Quality/Balanced/Performance) and frame generation; DirectX 11 has been the default since 1.0.4. — [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031); [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [G] Criticism: a "dizzying" camera, sway and motion blur; build pieces awkward to snap at launch. — [moonsweepers.com review roundup](https://moonsweepers.com/review/); [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [G] Players allege AI-generated assets (illegible text on the astronaut's backpack, odd lines on vehicles, build-menu descriptions that "read like AI prompts"); the store only discloses AI-assisted translation. — [CIX Gaming analysis](https://cixgaming.com/articles/was-moon-sweepers-made-with-ai/)
- [P] 19 interface languages. — [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)

### Inferences
- The satisfaction is almost entirely visual and numerical (clean stripes, filling gauges, rising income rate); no source singles out sweeping sound effects or "ASMR" qualities, so audio feedback is probably competent but not a selling point.
- Humour is carried by text (contract, Field Manual, achievement names such as "That's Going to Take a While" and "Do You Live Here?") and by physics, not by voiced characters or cutscenes.

### Gaps
- No source describes the art style precisely (stylised versus realistic), the composer, the number of music tracks, or the sweeping/vacuum sound design.
- I did not view screenshots or video, so HUD placement and visual effects are unverified.

## 9. Reception and numbers: reviews, players, sales, price, complaints, virality, Steam Deck

### Takeaway
Moon Sweepers was a breakout hit: 600,000 players in its first week, a peak of 83,138 concurrent players nine days after launch, and a top-10 global seller for two weeks at $8.99. Reviews sat at about 76–77% positive for the first month, and the headline score rose to "Very Positive" (83.1% of 18,680) only after a burst of positive reviews that began the day the developers asked for a Steam Awards nomination. Concurrent players have since fallen to about 5,000.

### Cited Findings

**Steam reviews**
- [P] All-language totals on Dec 9, 2026: 15,519 positive, 3,161 negative, 18,680 total, 83.1% positive. — [Steam review histogram API](https://store.steampowered.com/appreviewhistogram/5335510?l=english&review_score_preference=0)
- [P] Store page display: recent (30 days) "Very Positive", 87% of 11,271; English reviews "Very Positive", 82% of 9,517. — [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)
- [P] Weekly positive share: week of Oct 23 76.5% (2,199 up / 676 down); Oct 30 76.8% (2,578 / 777); Nov 6 76.5% (1,640 / 504); Nov 13 76.8% (1,273 / 385); Nov 20 93.4% (5,294 / 373); Nov 27 88.7% (2,178 / 278); Dec 4–9 68.0% (357 / 168). — [Steam review histogram API](https://store.steampowered.com/appreviewhistogram/5335510?l=english&review_score_preference=0)
- [P] Daily view of the spike: Nov 22, 136 up / 54 down; Nov 23, 978 / 52; Nov 24, 2,040 / 98; Nov 25, 1,115 / 61; back to 104 / 34 by Dec 1 and 51–82 up / 24–41 down per day in Dec 4–8. — [Steam review histogram API](https://store.steampowered.com/appreviewhistogram/5335510?l=english&review_score_preference=0)
- [P] On Nov 23 the developers posted "We would love to see Moon Sweepers nominated for the 'This Is My Job Now' Steam Award!" — [Steam Award post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849827110443563)
- [G] Score timeline: "Mixed" 68–69% of 216–235 English reviews on Oct 24; "Mostly Positive" 76% of 985 on Oct 26; 77% of about 1,700 on Oct 28; overall "Very Positive" (82%) reached on Nov 26. — [moonsweepers.com review roundup](https://moonsweepers.com/review/); [PC Games Hardware](https://www.pcgameshardware.de/Steam-Software-69900/News/Mondreinigungs-Simulation-Moon-Sweepers-dreht-bei-Steam-auf-1557786/); [iXBT Games](https://ixbt.games/en/news/2026/10/28/dva-razrabotcika-sdelali-igru-pro-uborku-luny-moon-sweepers-ona-obosla-aaa-xity-v-steam.html); [CIX Gaming analysis](https://cixgaming.com/articles/was-moon-sweepers-made-with-ai/)

**Players and sales**
- [P] Developer, Oct 30: "Just one week after launching Moon Sweepers we have already reached 600,000 players and an incredible peak of 70,000 concurrent players!" — ["600,000" developer post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715)
- [P] All-time peak: 83,138 concurrent players on Nov 1, 2026, nine days after release. — [SteamDB post in the Steam news feed](https://steamstore-a.akamaihd.net/news/externalpost/SteamDB/1847286114046596)
- [G] Ramp: 5,208 concurrent on Oct 24 (06:49 UTC); 12,154 within 24 hours; about 36,000 on the first weekend; 51,686 on Oct 26; over 62,000 on Oct 27; 70,461 on Oct 29. — [moonsweepers.com review roundup](https://moonsweepers.com/review/); [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/); [iXBT Games](https://ixbt.games/en/news/2026/10/28/dva-razrabotcika-sdelali-igru-pro-uborku-luny-moon-sweepers-ona-obosla-aaa-xity-v-steam.html); [DLCompare](https://www.dlcompare.com/gaming-news/moon-sweepers-cleaning-has-never-been-so-popular)
- [P] Concurrent players at the time of research (Dec 9, 2026, about 09:45 UTC): 5,131. — [Steam current-players API](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=5335510)
- [P] Steam global top sellers (excluding free-to-play), as relayed by SteamDB: #4 for the week of Oct 27–Nov 3 and #8 for Nov 3–10, 2026. — [SteamDB top sellers post, week 45](https://steamstore-a.akamaihd.net/news/externalpost/SteamDB/1847920302252093); [SteamDB top sellers post, week 46](https://steamstore-a.akamaihd.net/news/externalpost/SteamDB/1848664643359669)
- [G] The game was 6th in the Steam bestseller ranking on Oct 28, five days after release. — [iXBT Games](https://ixbt.games/en/news/2026/10/28/dva-razrabotcika-sdelali-igru-pro-uborku-luny-moon-sweepers-ona-obosla-aaa-xity-v-steam.html)
- [G] Third-party sales estimates (all modelled from review counts, none from real sales data): Gamalytic about 1.4M copies (954K–1.9M) and $10.7M gross ($7.1M–$14.3M); Coilr about 1.4M (840K–2.9M); Markan 432K–2.1M; Steam Revenue Calculator about $7.9M gross; Steam Page Analyzer 351K–702K; Gamestats.ai about 540K. These figures are from search-result snippets; the pages themselves were not readable. — [Gamalytic](https://gamalytic.com/game/5335510); [Coilr](https://coilr.org/game/5335510); [Markan](https://markan.games/games/5335510-moon-sweepers/); [Steam Revenue Calculator](https://steam-revenue-calculator.com/app/5335510/moon-sweepers); [Steam Page Analyzer](https://www.steampageanalyzer.com/games/5335510); [Gamestats.ai](https://gamestats.ai/steam-sales/5335510-moon-sweepers)
- [G] PCGamesN restated the developer's "600,000 players" as "sold more than 600,000 copies". — [PCGamesN](https://www.pcgamesn.com/moon-sweepers/update-1-1-future-plans)

**Price**
- [P] $8.99 with no discount on Dec 9, 2026; no demo and no DLC are listed. Two bundles exist: "Brick by Brick x Moon Sweepers" ($12.54) and "To The Moon" with Totally Safe Moon Project ($12.73). — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english); [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)
- [G] Launch discount: 15% ($7.64, €7.64 in Europe) through Oct 30, 2026. — [moonsweepers.org release page](https://moonsweepers.org/release-date-and-price/); [PC Games Hardware](https://www.pcgameshardware.de/Steam-Software-69900/News/Mondreinigungs-Simulation-Moon-Sweepers-dreht-bei-Steam-auf-1557786/)

**Most common praise**
- [G] Satisfying progression, a relaxing pace, enjoyable automation and strong value for the price (score 8.5/10, "GREAT"). — [GamerBlurb review](https://gamerblurb.com/reviews/moon-sweepers-review-an-absurdly-addictive-cleaning-sim)
- [G] An absurd, memorable concept; excellent co-op and funny physics; satisfying early upgrades. — [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/)
- [G] Five reasons one outlet gives for the breakout: an instantly explainable, funny premise that spreads by word of mouth; a satisfying manual-to-automated progression; co-op that makes repetition fun; automation depth for factory fans; a low price and a concept that is easy to make content around. — [DLCompare](https://www.dlcompare.com/gaming-news/moon-sweepers-cleaning-has-never-been-so-popular)

**Most common complaints**
- [C] Progression runs out within 2–10 hours and the rest is waiting ("fun for 6 hours, then a waiting game"); the $20,000 J.O.O.N.A.S. is slow; the sales/intake cap; no blueprints; late-game frame rates of 3–30 FPS with about 300 robots; "This is NOT a finished game" and not marked Early Access. Six of the ten top-rated reviews are negative, including all four with more than 400 helpful votes (411–1,169); reviewers' playtimes range from 8 to 54 hours. — [Steam top-rated reviews](https://steamcommunity.com/app/5335510/reviews/?browsefilter=toprated)
- [P] The developers' own list of launch problems: "crashes, performance issues, multiplayer bugs, lack of automation and progression balancing". — ["A Message From the Developers"](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039880)
- [G] "Moon Sweepers is much better at getting you hooked than it is at keeping you hooked." — [2UpSkill review](https://2upskill.com/is-moon-sweepers-worth-it-2026-deep-dive-review-pacing-issues-and-co-op-chaos-explained/)
- [G] AI allegations: about 1 in 7 negative English reviews (195 of 1,413) mention AI; 26 use the phrase "vibe coded"; the user tag "Artificial Intelligence" rose to third place on Nov 20; the studio has not responded. — [CIX Gaming analysis](https://cixgaming.com/articles/was-moon-sweepers-made-with-ai/)
- [C] Current forum topics (Dec 2026): belt building "got SO much worse" after 1.0.6, splitter and Stone Press bugs, an AI-content thread, a thread objecting to one of the 195 flags. 466 active topics. — [Steam discussions](https://steamcommunity.com/app/5335510/discussions/)

**Critics and press**
- [G] Coverage found: PCGamesN, GameRant, Rock Paper Shotgun (news piece, seen only via a repost title: "Clean a whole planet with a toothbrush in Moon Sweepers, the PowerWash genre's latest crime against perfectionists"), PC Games Hardware, DLCompare, iXBT, Steam Deck HQ. No PC Gamer, Kotaku, Polygon or GamesRadar piece was found. — [PCGamesN](https://www.pcgamesn.com/moon-sweepers/update-1-1-future-plans); [GameRant](https://gamerant.com/steam-new-open-world-games-moon-sweepers-player-count/); [GameFAQs repost of the RPS article](https://gamefaqs.gamespot.com/news?id=247638)
- [G] Metacritic shows a user score of 6.3 and no critic reviews (search-result snippet). — [Metacritic](https://www.metacritic.com/game/moon-sweepers/)
- [G] Comparisons used by press: PowerWash Simulator, Viscera Cleanup Detail, Astroneer, Satisfactory; "feels more like a casual prototype wrapped in a lunar skin" next to Factorio. — [PCGamesN](https://www.pcgamesn.com/moon-sweepers/update-1-1-future-plans); [DLCompare](https://www.dlcompare.com/gaming-news/moon-sweepers-cleaning-has-never-been-so-popular); [Yomiqo review](https://www.yomiqo.com/en/moon-sweepers-review-2026/)

**Streaming and social**
- [G] Twitch: all-time peak of about 65,700 viewers (SteamDB) or 64,811 (SteamWatch); 39,647 peak viewers in November 2026, rank #127 for the month (search-result snippets). — [SteamDB charts](https://steamdb.info/app/5335510/charts/); [SteamWatch](https://steamwatch.info/game/5335510); [TwitchMetrics](https://www.twitchmetrics.net/games/peak?page=3)
- [G] Named creators seen in search snippets (not individually verified): LIRIK and xQc in the Twitch category's channel list; Markiplier in "Moon Sweepers w/ Mark & Wade" videos on the muyskerm YouTube channel. — [Twitch category page](https://www.twitch.tv/directory/category/moon-sweepers); [muyskerm on YouTube](https://www.youtube.com/muyskerm)
- [G] TikTok has a discovery page for the game; one of the most-liked posts (71.5K likes) shows unlocking "the BIGGEST sweeper" (search-result snippet). — [TikTok discover page](https://www.tiktok.com/discover/moon-sweepers)
- [G] A modding scene exists (Nexus Mods lists at least 40 mods, e.g. "Vehicle Camera Fix"). — [Nexus Mods](https://www.nexusmods.com/moonsweepers/mods/40)

**Steam Deck**
- [P] Valve's compatibility report on Dec 9, 2026: category code 2 (the code Steam uses for "Playable") for Steam Deck, with a warning that some interface text is not legible, while controller configuration, glyphs and performance pass; category code 3 ("Verified") for Steam Machine. — [Steam Deck compatibility API](https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=5335510&l=english)
- [G] Steam Deck HQ (Nov 25) calls it "rated Verified", reports about 60 FPS in the early game at 12–13 W (over 3.5 hours of battery), frame drops around large bases, and rank #28 on a list of most-played Deck games. — [Steam Deck HQ](https://steamdeckhq.com/news/moon-sweepers-is-perfect-simulator-for-steam-deck/); the "Verified" claim is contradicted by the [Steam Deck compatibility API](https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=5335510&l=english)
- [P] 1.0.7 (Dec 2) was "the Steam Deck update": everything works with the Deck's own controls and small-screen text is larger. — [Patch 1.0.7 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886)

**Clones (brief)**
- [C] A forum thread reports a look-alike listed on the Nintendo eShop ("Did someone steal your game?"); unverified. — [Steam discussions](https://steamcommunity.com/app/5335510/discussions/)

### Inferences
- The jump from about 77% to 93–95% positive on Nov 23–30 coincides to the day with the developers' Steam Awards nomination request. Steam's nomination event rewards reviewing a nominated game, so the most likely cause is thousands of existing owners leaving quick positive reviews. The organic rate is about 76–77%, and the most recent week (Dec 4–9) is lower still at about 68%.
- (Computed.) 600,000 players against roughly 2,900 reviews at one week is about 200 players per review, several times the multipliers that review-based estimators assume. Combined with the artificial late-November review burst, review-based sales estimates for this game are unreliable in both directions; the only hard number is the developer's 600,000 players at day 7.
- "Players" may exceed copies sold because Family Sharing is enabled, so PCGamesN's "600,000 copies" is a looser claim than the developer's.
- (Computed.) Concurrents fell about 94% from the peak (83,138) to Dec 9 (5,131) in under six weeks, consistent with a game whose content runs out in 5–10 hours.
- The Deck rating mismatch probably reflects timing: Valve's "text not legible" note matches the state before 1.0.7 fixed small-screen text.

### Gaps
- No official copies-sold or revenue figure exists; Gamalytic, SteamDB and SteamCharts pages could not be read directly.
- No refund-rate data; refund mentions in reviews are anecdotal.
- No wishlist count or pre-launch follower data was found.
- Individual creator view counts and the exact identity of the stream behind the 65.7K Twitch peak are unverified.
- Whether the game was discounted in the late-November Steam sale is unknown.

## 10. Developer and production: studio, team, engine, timeline, patches, roadmap, stated goals

### Takeaway
DragDrop Games is a self-publishing two-person studio, reported to be Finnish, with no other released game on Steam. Moon Sweepers launched as a full 1.0 release with no demo, hit serious technical and balance problems on day one, and was patched five times in six weeks; a first content update (1.1) aimed at the thin late game is promised for December 2026.

### Cited Findings

**Studio**
- [P] Developer and publisher are both DragDrop Games; support site dragdrop.games. — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [P] "We're a small development team of just two people." — ["A Message From the Developers"](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039880)
- [G] The studio is described as an independent studio from Finland. — [DLCompare](https://www.dlcompare.com/gaming-news/moon-sweepers-cleaning-has-never-been-so-popular)
- [P] Its website describes it as an "independent game studio and publisher focused on awesome co-op games", carries "© 2021-2026", lists no games ("Coming Soon…"), and offers a contact form for small teams making multiplayer games (developers "keep your IP and your creative control"). — [dragdrop.games](https://www.dragdrop.games/)
- [P] Moon Sweepers is the only game a Steam search returns for the developer name. — [Steam search by developer](https://store.steampowered.com/search/?developer=DragDrop%20Games)
- [P] Announcements are posted by a Steam account named "DuuB". — [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=5335510&count=40&maxlength=0)
- [G] A YouTube short's description reportedly says the studio was founded in 2021 in Vihti, Finland (search-result snippet; founder names were cut off). — [YouTube short](https://www.youtube.com/shorts/pnhxYZGDlg8)

**Production facts**
- [P] Released Oct 23, 2026 as a full release (not Early Access); Windows at launch, macOS added Nov 16 with 1.0.6; no Linux build, but patch notes address Proton. — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english); [Patch 1.0.6 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031); [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [P] No demo is listed on Steam. — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)
- [P] AI disclosure on the store page: generative AI was used to help translate in-game text into the supported languages. — [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)
- [P] System requirements: minimum Core i5-8400 / Ryzen 5 2600, 8 GB RAM, GTX 1650 / RX 570, 2 GB storage; recommended i5-10400 / Ryzen 5 3600, 16 GB, GTX 1660 Super / RX 5600 XT, 4 GB. — [Steam store page](https://store.steampowered.com/app/5335510/Moon_Sweepers/)
- [P] Save backups live in `AppData\LocalLow\DragDropGames\MoonSweepers\Backups`, and DirectX 12 is forced with the launch option `-force-d3d12`. — [Patch 1.0.4 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960)
- [G] A console release is something the developers are "not yet ready to announce". — [iXBT Games](https://ixbt.games/en/news/2026/10/28/dva-razrabotcika-sdelali-igru-pro-uborku-luny-moon-sweepers-ona-obosla-aaa-xity-v-steam.html)
- [G] One review says the launch fell "near the end of Steam Next Fest". This is unconfirmed, and the game had no demo. — [Yomiqo review](https://www.yomiqo.com/en/moon-sweepers-review-2026/)
- [P] The Steam page carries two videos, a "Teaser trailer" and a "Trailer", and 16 screenshots. — [Steam appdetails API](https://store.steampowered.com/api/appdetails?appids=5335510&cc=us&l=english)

**Post-launch timeline** — source: [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=5335510&count=40&maxlength=0)

| Date (2026) | Post | Headline changes |
|---|---|---|
| Oct 24 | [1.0.3](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039175) | Shared upgrade matrix; kick/ban; saves that failed to load fixed and self-repairing; about 20% higher frame rates; vehicles usable at every garage |
| Oct 24 | [A Message From the Developers](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114039880) | Apology for crashes, performance, multiplayer bugs, "lack of automation and progression balancing" |
| Oct 25 | [1.0.4](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847286114042960) | J.O.O.N.A.S. rework (2× faster, works unattended); Night Vision Goggles; map waypoints and teleport panel; near-instant saving; 5 backups per slot |
| Oct 28 | [1.0.5](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302229973) | Build anywhere; move mode; 100% refunds; capsule limit 10,000 → 90,000; freeze fix |
| Oct 30 | [600,000](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715) | Milestone; update 1.1 announced for December; post-game teaser |
| Nov 16 | [1.0.6](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702691031) | "Factory update": grid belts, railings, DLSS and frame generation, full key rebinding, crew permissions, macOS |
| Nov 23 | [Steam Award post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849827110443563) | Nomination request; "upcoming roadmap" promised |
| Dec 2 | [1.0.7](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1851095567569886) | "Steam Deck update"; crew money achievements; fix for crashes on Intel 13th/14th-gen CPUs |

**Stated goals and roadmap**
- [P] "When we started working on Moon Sweepers we never imagined that our little game about cleaning the Moon with a toothbrush would reach this many players." — ["600,000" developer post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715)
- [P] Update 1.1 plan: new production machines and chains, new materials and products, more tools and upgrades, better automation, better buildings, expanded progression, performance. "We're especially focused on making the late game more rewarding. We know many of you want more things to unlock and bigger factories to build." — ["600,000" developer post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715)
- [P] "Even though we've reached half a million players we're nowhere near finished with Moon Sweepers." — ["600,000" developer post](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302238715)
- [P] Official channels: Discord (bug reports), TikTok, Instagram, YouTube and X accounts under the game's name. — [dragdrop.games](https://www.dragdrop.games/)

### Inferences
- Engine: almost certainly Unity. The save path under `AppData\LocalLow\<Company>\<Product>` and the `-force-d3d12` switch are both Unity conventions. No source states the engine outright.
- The patch notes read as a list of what the 1.0 release lacked (shared co-op upgrades, moving buildings, key rebinding, map waypoints, save safety), which supports the common review verdict that the game shipped in an Early Access state under a 1.0 label.
- The wiki's "29 upgrade tree nodes" likely counts the 23 matrix upgrades, the hub and the five suit-gear lines.
- The developers' design intent appears to have been a small comedic co-op game; the automation and factory layer, which players now treat as the core, was thin at launch and is where almost all post-launch work has gone.

### Gaps
- The two developers' names, backgrounds and prior work were not found; "Finland" and "founded 2021 in Vihti" rest on secondary sources.
- Development duration, budget and the date the Steam page went live are unknown (SteamDB history could not be read). A search summary mentioned a release trailer dated Oct 8, 2026, but I could not trace the page it came from.
- No pre-launch marketing data (wishlists, TikTok reach, playtests) was found; the official TikTok, Instagram and YouTube accounts exist but their history was not examined.
- No interview or developer commentary on design goals exists beyond the Steam posts.
- Whether "Brick by Brick" (bundled on Steam) is connected to DragDrop Games is unknown.
- Update 1.1 had not shipped by Dec 9, 2026, and the promised roadmap had not been published.
