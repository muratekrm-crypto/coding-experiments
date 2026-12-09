# Build brief: "Hold the Sprinkles"

You are going to design, build, balance, polish and verify a complete original game, from an empty directory to a finished release, working on your own. The game is **Hold the Sprinkles**: a first-person 3D "one absurd chore" incremental game in which the player removes exactly 31,415,926 sprinkles from a giant donut, starting with a pair of tweezers.

You are the owner and long-term maintainer of this codebase, and its design is up to you inside the fixed points this brief names. Treat it as flagship work: go well beyond a minimal implementation, and spend your effort on feel, pacing and coherence rather than on feature count. The result should be something a small studio would be proud to put on a store page, not a prototype or a tech demo.

How this brief is organised: background first (why this game, what the genre has learned), then the design, the presentation, the technology, how the work is verified, how to work, and at the very end what to do first. Read all of it before you start, because later sections constrain earlier ones.

<context>

## What you are making and for whom

- **The game.** A single-player, first-person 3D game that runs in a desktop browser from a static build. A normal first playthrough takes about 4 to 5 hours and has a real ending.
- **The genre.** In 2025 and 2026 a wave of short games took over the under-$10 shelf on Steam: one visible, finite, absurd quantity of work (clean an entire moon with a toothbrush, find a needle among millions of straws, dig one very deep hole), a weak starting tool, a carry-sell-upgrade loop, an automation layer, and a finish line. Players call them relaxing, "brain-off", "podcast games"; they also enjoy optimising them. This game is an original entry in that genre. It is not a copy of any of them.
- **The player.** Someone who wants a low-stress game they can play with a podcast on, who enjoys watching a huge number go down, and who likes asking "what should I buy next to go faster?". A second group plays it as an optimisation puzzle. Both should be served: the first by zero friction, the second by honest numbers and visible rates.
- **The arc you are aiming for.** Minute 1: the joke lands and the first sale happens. Minute 30: a small clean circle, a handful of upgrades, the first helpers. Hour 2: driving clean lanes, a crew working, the map visibly changing. The last half hour: the player is overpowered and clears the donut in great swaths. The very last sprinkle is removed by hand, with the tweezers. Then the punchline.
- **Why craft matters here.** This genre is flooded with quick clones, and players now read generic UI, over-long tooltips, upgrade lists that do not fit together and prices that make no sense as signs of a careless product. A distinct identity, tight text, coherent systems and working comfort options are what separate the well-reviewed games from the rest. Treat every one of those as part of the job.

## Your situation

- You are working autonomously. Nobody is watching in real time and nobody can answer questions, so make the routine decisions yourself, record the important ones, and keep going. The section "How to work" says how.
- You have a shell, Node.js and a package manager, and probably a headless Chromium with Playwright. Check what is installed before installing anything; if a browser is already there, use it rather than downloading another one.
- Start in a new top-level directory named `hold-the-sprinkles/` (use the repository root instead if it is empty). If the repository also contains folders named `research_notes/` or `reports/`, they hold the longer research behind this brief. You may read them for background; nothing in them overrides this brief.
- Library APIs may have changed since your training. Read the installed version's types and documentation instead of relying on memory.

## What is fixed and what is yours

Fixed points (change one only for a clear reason, and record the change and the reason in `docs/DECISIONS.md`):

1. The premise and the honest counter: exactly 31,415,926 sprinkles, each one individually tracked, and a counter that never goes up.
2. The design pillars.
3. The pacing and balance bands.
4. No fail states, timers, meters or upkeep.
5. The comfort, accessibility and save requirements.
6. The originality rules and the out-of-scope list.
7. The verification gates and the evidence rule.

Everything else is yours: names, jokes, exact numbers, layouts, code structure, how you reach the targets. Where this brief gives numbers labelled "starting values", they are a coherent first guess for you to tune; where it gives "bands" or "budgets", they are targets your checks must measure.

If something has to give, it gives in this order, and you record it instead of letting it slip:

- **Core** (must exist and be good): the honest donut and its counter; movement and the camera; the six tools and the dowsing fork; pouch, tube inlets, hookup and tube travel; the catalog; the ten zones and their certifications; tiles, Clean Sweep, Last Call, the last sprinkle and the ending; ants and busbots; the map; the Time Clock's rates; order tickets and milestones; Gold Stars and perks; finds; saves and away progress; the title screen and settings; the comfort and accessibility set; the feedback table with its sounds, and one music mood; English and Turkish; achievements; Second Helping; the performance overlay and the run log; the pacing bands; the verification stack.
- **Supporting** (build once the core is solid; may be simplified with a recorded reason, not dropped silently): suction posts and trained flies; popping candy; the small moments; the time-of-day stages; payback estimates and the efficiency report; the tube-ride animation; the other two jukebox moods; Second Helping's modifier; the Staff Party Fund; the customer at Table 7; tilt-shift; the Employee Handbook beyond a controls page. If one of these is simplified or cut, remove or replace everything that refers to it (catalog rows, tickets, perks, feedback rows, bands) in the same change, so that nothing in the game points at a system that is not there.
- **Stretch** (only after everything else is verified): listed under "Out of scope".

</context>

<genre_research>

## What the genre has learned (digest of the research behind this brief)

Use this to make the many small decisions the brief does not spell out.

**What players reward**

- The first hours' power curve: a ridiculous first tool, then visibly bigger tools. This is the most-praised thing in every game of the wave.
- Relaxation: no enemies, no timers, no stamina or oxygen, attention left over for a podcast or a friend. One study of a cleaning game found most of the mood lift arrives within about 15 minutes, so a 15 to 45 minute session should feel complete.
- A countable, enormous task with a remainder that is always on screen, and many small closable loops inside it (a tile, a zone, a milestone), each with its own "done" signal.
- The moment manual work hands over to machines, as long as the player then gets a new job.
- Short, dense, finishable: the best-reviewed short incrementals run 3 to 5 hours, end on purpose while the game is still accelerating, and let every achievement be earned in one normal playthrough.
- Many hidden finds with small permanent bonuses, and a signal to hunt them with (hot/cold detectors), instead of one needle and blind luck.
- Legible income: a money-per-minute readout, machines that show what they earn.

**What players punish**

- Upgrades that run out long before the task does. In the moon-cleaning hit, players bought every upgrade in 5 to 9 hours with under 1% of the moon clean and estimated hundreds of hours for the rest; 48 of 50 sampled negative reviews named this.
- Automation that turns play into waiting, or that makes the title verb irrelevant ("I've completely forgotten about searching for a needle"; "abandons its premise of actually peeling potatoes").
- Linear growth in a game sold as incremental, and hard throughput caps (a single sell point that limits income).
- Extra chores stacked on the chore: manual refuelling, energy bars, daily quotas and upkeep were all removed by their developers within days of launch.
- The last few percent: leftover scraps that are tedious to find. Several games had to patch in glow effects, locators and auto-collection.
- Dishonest numbers: a game named after a quadrillion that contained about a million.
- Endings that switch genre or disable the mechanics the player bought, and games with no reason to continue after the ending. The most-helpful review of the dig-a-hole game asks for an endless mode.
- Performance collapse caused by the game's own automation (players report falling from 144 fps to single digits as their robot fleets grew), memory leaks over long sessions, lost saves.
- Missing comfort options on day one: no hold/toggle choice (hand strain is a running joke in reviews), camera motion that causes nausea, no field-of-view slider, no key rebinding, broken controller menus, a forced pause when the window loses focus, text too small on a handheld.
- A "disable flashing" option that does not disable flashing.
- Filler upgrades: bonuses too small to notice (0.5%), duplicate perks, a later node that costs less than an earlier one, a 25% bonus priced like a 0.25% one, trap choices that secretly weaken the player.
- An upgrade screen that players never find. One developer discovered people played for hours without buying anything.

**Numbers worth remembering**

- The best short incrementals deliver a purchase every 20 to 90 seconds and a new zone, tool or system every 7 to 15 minutes. A tree that is too sparse feels grindy; one developer rebuilt a tree from 22 nodes to 222 for this reason.
- If prices grow by a factor r per purchase and income by a factor m, the wait for the next purchase drifts by q = r/m per purchase, and over N purchases q = (last wait / first wait)^(1/N). Waits that grow from about 15 seconds to about 2 minutes over this game's 240 or so purchases need q less than 1% above 1 (a catalog of 60 purchases could afford 3 to 4%). The 7 to 15% price growth familiar from idle games produces a wall within a few dozen purchases unless income keeps pace.
- A change from 100 to 101 is invisible; 100 to 120 is clearly felt. Each purchase should move something visible by roughly 10 to 20% or add something new on screen.
- One hay-searching game cut its prices after launch until the first automation arrived about 30 minutes in, half the time it had taken, and made that first machine out-earn working by hand.

</genre_research>

<design_pillars>

## Design pillars

When the brief is silent, choose the option that serves these.

1. **The number only goes down, and it is honest.** 31,415,926 means 31,415,926. Every sprinkle on screen is one of them: it can be removed individually once its zone is certified, and it stays removed. Nothing ever adds sprinkles back.
2. **Every purchase is felt.** It changes what your hands do, deletes one named annoyance, or moves a number the player is watching by an amount they can see. New verbs and removed friction lead; plain pay rises are a minority of the catalog.
3. **The verb stays yours.** Automation carries, reaches and multiplies; it does not replace the player. An active player is always the largest single contributor.
4. **No chores on top of the chore.** No stamina, fuel, durability, timers, quotas, upkeep, fall damage or fail states.
5. **Always a few minutes from something new, and always something affordable soon.**
6. **Deadpan, brief, handmade.** Jokes live in one-line flavour text; mechanics are stated in plain words.
7. **End on a high.** Finish while the game is still accelerating, stage the ending, then offer seconds.
8. **Comfortable for hours.** Everything that strains hands, eyes or stomach has an option, available from the first minute.

</design_pillars>

<game_design>

## Fiction and tone

*The Tall Order* is a diner whose customers are giants and whose staff are human-sized. Table 7 ordered one glazed donut and said "hold the sprinkles". The kitchen sent it out with all of them: 31,415,926. Remaking it would mean admitting a mistake, so the newest hire (the player) is given a pair of plating tweezers and the instruction to remove them. Management pays one cent per sprinkle. The fancier toppings farther out pay specialist rates that come with each certification, so the contract's arithmetic is a joke that the real numbers soon leave behind.

The voice is deadpan workplace comedy: management speaks only through printed order tickets, an employment contract and an Employee Handbook, and treats all of it as perfectly normal. Keep it family-friendly and dry. No voice acting, no fourth-wall jokes, no jokes about the game being software. Sample lines to set the register (write your own in this spirit):

- Order ticket: `TABLE 7 · 1 DONUT, GLAZED · HOLD THE SPRINKLES`, stamped in red: `SPRINKLES NOT HELD`.
- Contract: "Compensation: $0.01 per sprinkle. There are 31,415,926 sprinkles. We have done the arithmetic so you do not have to: $314,159.26, before deductions."
- Handbook: "Rule 4. Anything on the frosting is a sprinkle. Rule 5. This includes things that are not sprinkles."
- Crew description: "Independent contractors. Six legs each. Do not call them ants in front of the inspector."
- Milestone: "1,000,000 removed. Management has noticed. Management has no further comment."

The Turkish title is **Sade Olsun**. Both languages ship (see "Writing and localisation").

## Glossary (use these terms consistently in code, UI and docs)

- **Sprinkle**: any single topping unit. All ten topping types count as sprinkles and toward the total.
- **The Pass**: the home station on top of the donut. Sell chute, Supply Locker, ticket rail, Time Clock, Lost & Found shelf, jukebox, service bell.
- **Pouch**: what the player carries sprinkles in. Has a capacity.
- **Tube inlet**: a place to pour sprinkles for money. The Pass has one; the player places more.
- **Catalog**: the shop, paid in dollars.
- **Crew**: automation (ants, busbots, suction posts, flies).
- **Tile**: 8 x 8 grid cells, roughly 2 m across. The smallest unit of "done".
- **Zone**: one of ten topping regions. Each needs a certification before it can be worked.
- **Gold Star (★)**: the second currency, earned from milestones, orders and finds, spent on perks.
- **Find**: a hidden object under the sprinkles, collected into Lost & Found.

## The world

**The donut is a torus the player walks on.** Starting values: major radius R = 170 m, tube radius r = 57 m. Parametrise it with u (around the ring) and v (around the tube, 0 at the crest, positive toward the outside):

```
P(u, v) = ((R + r sin v) cos u,  r cos v,  (R + r sin v) sin u)
N(u, v) = (sin v cos u,  cos v,  sin v sin u)
ds^2 = (R + r sin v)^2 du^2 + r^2 dv^2
```

The frosting covers |v| up to 110 degrees; below that line a wavy drip edge is decoration that holds no sprinkles, and then come bare dough and the plate. Gravity is along the surface normal ("the glaze is sticky"), so the player can walk over the crest, down the outer side and into the wall of the hole, and the world reads as a tiny planet with a very near horizon across the tube. Movement is therefore two-dimensional on a parametric surface: no physics engine is needed. The player cannot leave the frosting; the edge is a soft stop with a sign.

**Scale and movement.** The player is a person of ordinary size: eye height 1.7 m, walking at 5 m/s (brisk on purpose), with a sprint and a small hop that exist only because they feel good. A jimmy is about 9 cm long and 2 cm thick at that scale, the size of a hot dog. Sprinkles lie at about 134 per square metre, so several hundred are within a few steps and the ground reads as thickly covered without hiding the glaze. Sprinkles do not block movement. Keep the camera's up vector on the surface normal and measure the heading in the tangent plane against the local u and v directions, so that "straight ahead" follows the grid and lanes stay parallel; on a donut this size the difference from a true straight line cannot be felt. A full loop around the ring must bring the camera back to its starting orientation with no accumulated roll or drift, and so must a full loop around the tube (the frosting edge stops a player from walking under the donut, so test that one on the movement code with the edge stop switched off).

**The sprinkles are a grid of bits.** Suggested model, which satisfies pillar 1 cheaply: a grid of 4096 x 1024 cells over the frosting, each cell holding up to 16 sprinkle slots in a 16-bit mask. A seeded generator fills the masks so that the grand total is exactly 31,415,926 and the density looks even (cells are larger on the outer side, so give them proportionally more). The position, rotation and variant of each slot are derived from a hash of (cell, slot), so they need no storage. Every tool and helper removes sprinkles by clearing bits. Saves record what has been swept and rebuild the rest from the seed (the field notes under "Technology" say why). You may choose a different representation if it keeps the same guarantees: exact total, per-sprinkle identity, determinism from a seed, cost proportional to what changed, and small saves.

**The house donut.** A player's first shift always uses the same seed, so that it can be tested exhaustively and so that players can compare notes about where things are hidden. Second Helping draws a new seed each time. The fairness rules in this brief hold for every seed, and the tests check them across many.

**Tiles** are 8 x 8 cells: 65,536 of them, holding about 480 sprinkles on average (from about 320 on the hole side, where cells are narrow, to about 640 on the outside). A tile is the smallest thing the game celebrates as finished. Anything paid per tile is paid in proportion to the sprinkles the tile started with.

**Clean Sweep.** When a tile that the player or crew is working drops to 3% or less of its starting count, the stragglers jump into the collector and are paid for, and the tile is marked done. This rule exists because hunting the last scraps is the most-hated part of every game in this genre. The same idea applies at the end of the game (see "Last Call").

**Zones.** Ten zones are laid out by distance from the Pass. A zone is a set of whole tiles, so that every tile has one topping, one rate and one certificate; warp which tiles belong to which zone with noise so that the outlines look organic, and soften the colour boundary in the shader. Their sizes grow geometrically because the player's power does: early zones take as long to clear as late ones. The shares below are targets; the exact count in each zone falls out of the seed, and the grand total stays exact. Starting values:

| Zone | Name | Share of all sprinkles | Topping (distinct shape) | Base value each |
|---|---|---|---|---|
| 1 | The Classic | 0.1% | Rainbow jimmies, six colours | $0.01 |
| 2 | Chocolate Side | 0.3% | Chocolate jimmies | $0.02 |
| 3 | Confetti Row | 0.6% | Confetti quins (flat discs) | $0.04 |
| 4 | Hundreds & Thousands | 1.5% | Nonpareil beads | $0.08 |
| 5 | Star Quarter | 2.5% | Sugar stars | $0.15 |
| 6 | Pearl District | 5% | Sugar pearls | $0.30 |
| 7 | The Crunch | 10% | Crushed nuts | $0.60 |
| 8 | Coconut Flats | 20% | Toasted coconut curls | $1.25 |
| 9 | Rock Candy Ridge | 30% | Rock-candy crystals | $2.50 |
| 10 | The Gilded End | 30% | Gold-leaf flakes | $5.00 |

Every topping comes in three to six variants: the six colours of the jimmies; dark, milk and white chocolate; almond, hazelnut and pistachio; and so on. Variants are what colour orders ask for and what a same-colour perk chains through, and they keep the tweezers' precision useful in every zone.

Zone 1 is a patch about 9 m in radius around the Pass; zone 10 is the far side of the donut. Each zone has its own frosting colour so the player can read the map from the ground. A zone can only be worked after its **certification** is bought in the catalog ("Certified Nut Handler. You are now legally permitted to touch nuts."). Certificates are bought in zone order, but a zone does not have to be finished before the next one is certified. One rule holds at the line for everything: nothing removes, pays for or points at anything in an uncertified zone. Hand tools bounce off with a "not certified" stamp; crew, popping-candy chains, gusts and the small moments stop at the border; the dowsing fork ignores finds beyond it. Certifications are the game's gates; they are plain purchases so that a player can never be locked out by a missing item. If every certified zone is finished and the player cannot afford the next certificate, management issues it on credit and takes the fee out of the earnings that follow, half of each payment until it is settled ("deducted from future pay"). The game therefore cannot be stuck, and being broke is not a trick.

**Popping candy.** From zone 3 onward, seeded veins of popping candy run through the toppings. Removing one piece sets off a chain reaction along the vein that also knocks out the sprinkles around it, paid in full. A piece of popping candy is one of the 31,415,926 like any other sprinkle and is worth what its zone's topping is worth; only its look and its fuse differ. A chain counts as the work of whoever set it off. Chains are the game's "screen-clearing" moments; they respect the reduced-flashing setting.

**The diner** around the donut is backdrop only: the counter, a coffee mug the size of a silo, a napkin dispenser, a window with a neon sign, pendant lamps, and the giant customer at Table 7 as a soft silhouette who sometimes lifts the mug. Keep it out of focus and low in contrast so the rotating horizon stays comfortable.

**Time of day follows progress, not the clock.** Morning light for the first 1% of sprinkles, lunch until 10%, golden hour until 50%, closing time with neon after that. Sprinkles must stay easy to see in every stage; there is no darkness to manage.

## The core loop and the friction chain

Pluck sprinkles -> the pouch fills -> carry it to a tube inlet -> pour (money arrives as it pours) -> buy something -> go back out. There is no separate "sell" step.

Pouring starts by itself when the player stands at an inlet with something in the pouch (a setting can ask for a key press instead). When the pouch is full the tool stops and the game says why. Sprinkles collected by Clean Sweep, by a popping-candy chain or by crew are paid at once and need no pouch space, and nothing the crew uses ever has to be emptied by hand.

The opening is deliberately full of small frictions, and each early purchase removes exactly one of them. This chain is the heart of the progression, so keep each link visible to the player:

| Friction | What removes it |
|---|---|
| Hitting one small sprinkle | Wider snap radius on the tweezers |
| One sprinkle at a time | The pastry brush (an area), later double and triple plucks |
| A tiny pouch | Apron pockets, bus tub, backpack hopper |
| Walking back to the Pass | Placeable tube inlets, then riding the tubes between them |
| Slow pouring | A wider funnel, then instant deposit |
| Having to pour at all | Hookup: within range of an inlet, collected sprinkles go straight down the tube |
| Shopping only at the Pass | A pager that opens the catalog anywhere |
| Slow legs | Non-slip shoes, skates, the ride-on |
| Short arms | The crumb vac's range |
| Doing all of it yourself | Crew |
| Finding the leftovers | Clean Sweep, straggler glow, Last Call |
| Finding hidden things | The dowsing fork |

Holding a button down is not on this list on purpose: hold or toggle is a setting from the first second, not an upgrade.

No inlet is ever a hard cap on income. An inlet has an intake rate only as an early friction link; it is cheap to upgrade, more inlets can be placed, and the heads-up display says so when one is saturated.

## Tools (each one is a new verb)

Starting values and intended arrival times for the reference player. Raw rate is sprinkles a second while the tool is actually working, before walking, pouring and shopping are taken off:

| Tool | Verb | Arrives | Raw rate, new to fully upgraded | Notes |
|---|---|---|---|---|
| Plating Tweezers | Click or hold to pluck the sprinkle under the reticle | Start | 3 to 25 | About one pluck per 0.35 s, within 2.5 m. The sprinkle that will be taken is highlighted before the click, with a forgiving snap radius. Upgrades: speed, snap radius, multi-pluck. Hand-plucked sprinkles earn a premium that later upgrades increase, so the first tool stays worth picking up for the whole run. |
| Pastry Brush | Hold to paint: each stroke clears a small disc | 3 to 5 min | 17 to 100 | Starts at about one stroke a second and a disc of 0.2 m radius; both grow. |
| Bench Scraper | Walk forward to clear a strip | 40 to 50 min | 150 to 500 | Lane work with a blade about 0.9 m wide. A loaded blade slows the walk to about a quarter at first, and its levels win the speed back. Offer a lane-lock key that holds the heading and a faint guide showing the edge of the previous lane. |
| Crumb Vac | Hold to pull sprinkles through the air in a cone | 70 to 80 min | 500 to 1,500 | Ranged; good for walls, edges and stragglers. |
| The Glazier (ride-on) | Drive to clear a wide deck | About 2 h | 1,500 to 4,000 | A deck about 2.5 m wide at 4.5 m/s to start. Choosing it mounts it where the player stands, and choosing another tool steps off; it is never left behind in the world, and it rides the tubes with its driver. Has its own hopper and unloads itself near an inlet. The hand tools are put away while driving; the fork still works from the seat. Third-person camera by default, first-person optional, no automatic recentring unless the player turns it on. |
| Fan Remote | Point and call a gust from the diner's ceiling fan that scours a long swath | About 3 h 40 | 3,000 to 8,000, averaged over its cooldown | The late-game spectacle. A cooldown, not a resource. It is a second source used alongside the ride-on, so make calling a gust from the seat effortless. |
| Dowsing Fork | Hold to feel for hidden finds | About 45 min | None | A dinner fork. Not a removal tool. See "Finds". |

Rules for tools:

- Plan power as a budget. Over the run the player's own raw rate grows roughly a thousandfold, from about 3 sprinkles a second to several thousand: five jumps of about four times each, counting a tool's unlock together with all of its levels. A new tool opens clearly ahead of what the player was using at the time (about 1.5 times), never behind it. After each jump, capacity or logistics becomes the bottleneck and the next purchases fix that; the bottleneck should rotate between tool, pouch, legs and inlets.
- Area tools obey the surface: raw rate is swept width times speed times about 134 per square metre. A 0.7 m brush dragged at walking pace would take 470 sprinkles a second, more than a hundred times the tweezers, so the early area tools work in strokes or slow the walk, and only the ride-on and the fan sweep at speed. Check every tool's numbers against this arithmetic before tuning anything else.
- Old tools stay useful for something: tweezers for precision, colour orders and the premium; the brush for edges; the vac for finishing.
- Area tools show their footprint on the surface before and while they act.

## Crew (automation that leaves the player a job)

| Crew | What it does | The player's job | Arrives |
|---|---|---|---|
| Ant colony | Lines of ants carry sprinkles from the nearest unfinished tiles within range back to the colony box | Place colonies well; move them when the area is done | 18 to 30 min |
| Busbot | Sweeps an assigned block of tiles in lanes and unloads at the nearest tube inlet | Assign blocks on the map and keep inlets close to the work; a later upgrade lets bots pick the next block themselves | About 1 h 20 |
| Suction post | A fixed post that slowly clears a circle and also acts as a tube inlet | Placement | About 1 h 50 |
| Trained flies | A swarm that follows the player and multiplies whatever the player's current tool removes; can be parked on a flag instead | Work where you want the swarm | About 3 h |

Rules for crew:

- Crew are simulated as rates over tiles, not as thousands of objects. What the player sees (ant lines, bots sweeping, a swarm) is decoration driven by the real rates, and the count of visible things is capped.
- Everything placeable can be moved for free with a full refund, from the map or in the world, and shows its coverage while being placed.
- Crew never pick up finds and never remove the last sprinkle.
- Counts are capped (in the starting skeleton: 8 placed inlets, 8 colonies, 8 busbots, 8 posts, one swarm) so that the late game stays readable and inside the performance budgets. Growth after the cap comes from rate and range, not from more units.
- Each crew source shows what it is removing and earning per minute.

## Economy

**Dollars** come only from sprinkles (base value x multipliers), order tips and a few finds. Because the donut is finite, lifetime income is finite; with the starting values the whole donut is worth about $81 million before multipliers, most of it in the last zones. Prices therefore run from $0.25 at the start to millions at the end. Design the catalog as a budget against that curve.

**The catalog** is the spine of the game: about 240 purchases in five branches. A starting skeleton follows, with the number of levels in brackets. Rename, merge, split and re-count freely while tuning, as long as every row stays tied to a verb or to a friction the player has felt.

| Branch | Items (levels) |
|---|---|
| **Hands** | Tweezers: pluck speed (6), snap radius (4), multi-pluck of 2, 3, 5 (3). Brush: unlock, radius (6), stroke rate (5). Scraper: unlock, blade width (6), no slowdown while pushing (4). Vac: unlock, range (5), cone width (4), suction (6). Ride-on: unlock, deck width (6), top speed (5). Fan: unlock, gust length (4), gust width (4), cooldown (5). Fork: unlock, range (3), direction needle (1), distance readout (1). |
| **Carry** | Pouch in three generations: apron pockets (5), bus tub (5), backpack hopper (5). Funnel: pour rate (5), then instant deposit (1). Hookup: unlock (1), range (5). Ride-on hopper (5). Inlet intake (4). |
| **Legs** | Walking speed (5). Skates: sprint speed (4). Tube inlet permits: how many can be placed (8). Tube pass: ride between inlets (1). Pager: the catalog anywhere (1). Zipline across the hole (1). |
| **Crew** | Ants: unlock, colonies (7), marching rate (6), range (5). Busbots: unlock, fleet (7), sweep width (5), speed (5), route planner (1). Suction posts: unlock, posts (7), radius (5), pull (5). Flies: unlock, swarm size (6), flag training (1). |
| **Paperwork** | Certifications for zones 2 to 10 (9). Raises: value per sprinkle (8). Tile bonus (5). Zone-completion bonus (3). Order tips (4). Hand-plucked premium (5). |

Rules for the catalog (each one answers a documented failure of the genre):

- Every level changes a number the player can see by at least 10%, or adds something new. No level is a trade-off; dollars only ever make the player stronger.
- Inside one item, levels add; across items, effects multiply. Cap most items at 3 to 8 levels and move the player on to a bigger item rather than stretching one item to 30 levels.
- On any path, a later level never costs less than an earlier one, and price follows benefit.
- The catalog can be bought out completely by a normal player before the donut is finished, and the last purchase arrives late (see the bands). After that, spare dollars go to a cosmetic sink (the Staff Party Fund, which decorates the ending).
- Each item's card shows the current and the next value and the price. Where it can be computed honestly (anything that changes a rate or a value), it also shows a payback estimate from the player's own last two minutes of play ("pays for itself in about 1 min 40 s"); convenience items show none. The estimate can be turned off.
- Show the player what is affordable, what is nearly affordable, what is maxed and what is locked, using shape and icon as well as colour. Show only the next one or two locked items in each group.
- Buying is one input. Holding the input buys repeatedly. The catalog remembers its page and scroll position.
- The Supply Locker blinks until it has been opened once, and the tab for any newly unlocked branch blinks until it has been visited.

**The Time Clock** at the Pass (and a small heads-up panel) shows sprinkles per second and dollars per minute, split into "you" and each crew type, with up and down arrows, and an **efficiency report**: the share of the last few minutes spent plucking, walking, pouring and waiting with a full pouch, with one plain suggestion ("You spend 38% of your time walking. A tube inlet would help."). This is the game's nod to its optimisation-minded players and its hint system for everyone else.

**Gold Stars and perks.** Stars come from milestones, zone completions, orders and finds. They buy about 24 perks. A perk changes a rule rather than a number, for example: plucks chain to touching sprinkles of the same colour; Clean Sweep triggers at 6% instead of 3%; popping-candy chains jump small gaps; crew keep working twice as long while the player is away. Perks can be refunded for free at the Pass at any time, so no choice is a trap. Price them from the star totals your simulator measures: all the perks together cost what a complete run earns (every ticket in the deck and every find), and the reference run earns about two thirds to three quarters of that. Choosing which to run, and when to swap, is the game's build-making layer.

**Order tickets.** A ticket rail at the Pass, mirrored on the heads-up display, offers small optional jobs: 200 red sprinkles for a birthday at Table 3, clear four tiles, hand-pluck 50, pop a chain of 30, bring back a find. They come from a fixed deck (about 40 in a run) that is dealt by progress, not by the clock, at a pace that gives the reference player a new one about every 5 to 8 minutes; playing slowly therefore earns no extra tickets, and "every ticket" is a number. One active ticket early, up to three later. The reward (a star, plus a tip worth 30 to 60 seconds of the player's income averaged over the ten minutes before it prints) is printed on the ticket. Tickets never expire, can be swapped for free once a minute (the swapped ticket returns to the deck), and never gate an upgrade or a zone. A ticket only ever asks for something that exists in a certified zone, and one whose target has since run out is replaced at no cost. The first four tickets are the tutorial (see "Onboarding").

**Milestones.** Round numbers on the counter: 1,000 removed, 2,000, 5,000, 10,000 and on up the 1-2-5 ladder while progress is exponential; then every tenth of the donut through the middle and late game, where progress is steadier; then a countdown of what is left (1,000,000, 100,000, 10,000, 1,000, 100, 10). Choose the thresholds from the measured progress curve so that one lands every 5 to 15 minutes until the countdown, which is allowed to come fast. Each pays stars and gets a short ceremony, shrinking to a flourish on the counter when two land within a minute of each other.

## Finds (the needle-in-a-haystack layer)

About 24 objects are hidden under the sprinkles, placed by the seed with fairness rules: at least two per zone, a minimum spacing, none inside the first few metres. Examples: a contact lens, a fortune-cookie slip, the cook's wedding ring, a birthday candle, a raisin ("allegedly"). Each one, when picked up, shows a card with one dry line, pays stars and a small permanent bonus, and appears on the Lost & Found shelf at the Pass.

The **dowsing fork** turns hunting into reading a signal: it ticks and trembles faster as the player nears the closest unfound object in a certified zone, and its upgrades go from vague warmth to a direction and a distance. If the player uses it for a long time without success, quietly widen its range.

A find is uncovered when the sprinkles over it are cleared, by anyone, and is collected by walking up to it and picking it up. An uncovered find lies on the glaze with a small glint that can be seen from a few metres away, and it gets a map marker once the player has come that close or has pinned it with the fork. Crew do not report what they uncover, so once a crew is at work the fork is how finds, with their stars and bonuses, arrive early instead of at the end. Nothing is missable: at Last Call every find still out there is marked (all but The Hair, below).

**The Hair.** One extra find is nearly invisible, gets no marker and can only be located with a fully upgraded fork. If the player has it when the game ends, the customer's review card is five stars; if not, the customer finds it and the card is four stars. Neither outcome is a failure, and a player who finds it after the ending receives an amended review.

## Small moments

Three or four ambient events, positive only, on a cadence of several minutes: the giant hand lifts the coffee mug and a drip dissolves a cluster of tiles in a certified zone near the player, paid at that zone's rate; a housefly lands and drops a tip when shooed; the lunch rush makes the next order ticket pay double. They exist to give the world a pulse and to make clips. They never take anything away and never start a countdown.

## Endgame, ending and after

- **Last Call.** When fewer than 0.5% of sprinkles remain, every unfinished tile gets a beacon, stragglers glow, crew retarget themselves, and the map lists what is left, nearest first.
- **The last sprinkle.** One particular red sprinkle next to the Pass carries a tiny sign from the first minute: `DO NOT REMOVE YET. - Mgmt.` Nothing can remove it until it is the only one left. It is one of the 31,415,926 and sits in the grid like any other, but it is protected and left out of its tile's and its zone's counts, so they complete without it. When it is the only one left, everything else stops, the pouch is emptied and paid, and the player is called back to the Pass (one tube ride, or a waypoint for those who would rather walk). There the light narrows to a spotlight, the counter reads 1, and the player plucks it with the tweezers.
- **The ending.** The player rings the service bell. The giant hand takes the plate; a new ticket prints: `TABLE 7 · "Actually... could I get sprinkles on that?"`. Credits roll over a receipt of the run: time, sprinkles by type and by source, money, distance walked, a graph of progress over time, the review card. Stage this with the mechanics intact: no genre switch, nothing taken away.
- **After the ending** the save continues on the clean donut so the player can finish finds and achievements, and a **Second Helping** opens: a new seed with perks kept and the catalog reset, which makes for a faster and different run, optionally with the No Crew modifier. Best times are kept per mode on the device. Add further modifiers only if every pillar stays true under them; a longer donut with the same catalog, for example, would break pillar 5.

## Achievements

About 30, shown as plaques at the Pass. All of them can be earned in one normal first playthrough, and none asks for speed, perfection, raw repetition counts or idle hours, because players answer those with macros and resentment. Second Helping modes get their own separate badges.

## Onboarding

A new shift opens with a wordless cold open of at most 20 seconds, which can be skipped: the ticket prints, the red stamp lands, the camera lifts to show the donut while the counter rolls up to 31,415,926, and a pair of tweezers is put in the player's hand. Control begins at the Pass, one step from the nearest sprinkles, with the chute and the Supply Locker in view.

No tutorial screens. The first four order tickets teach the loop one step at a time (pluck ten; pour them down the chute; buy something from the Supply Locker; finish a tile), each with a one-line prompt that disappears once the action has been done. The Employee Handbook (a help page) explains every system in a few lines each and unlocks its pages as systems appear. The game has a proper title screen, with Continue, New Shift (three save slots, shown as time cards), Settings, Credits and a language switch.

</game_design>

<pacing_and_balance>

## Pacing and balance bands

These are targets your balance simulator must measure and your tuning must hit. Every band is measured against a model player, so the model is part of the specification. Treat the numbers below as a fixed yardstick: bending the yardstick until a band passes proves nothing about the game. Change one only to correct a plain error, and record it. A person's run log (see `docs/PLAYTEST.md`) is what will eventually replace them.

| | Steady active (the reference) | Fast expert | Casual |
|---|---|---|---|
| Share of a tool's raw rate actually achieved (aim, reach, moving between patches) | 75% | 95% | 60% |
| Width lost to overlap between lanes and strokes | 15% | 5% | 25% |
| Extra distance walked over the shortest path | 10% | None | 25% |
| A visit to the catalog | 5 s plus 3 s per purchase | 2 s plus 1 s per purchase | 10 s plus 5 s per purchase |
| Pause to read at the first sight of a new tool, crew type or system | 15 s | 5 s | 30 s |
| Idle time | 5% | None | 15% |
| What it buys | The best payback among affordable items four times in five, otherwise any affordable item; it saves only for an unlock or a certificate that is under 90 s away | Always the best payback; it will save up to 3 minutes for a better buy | The cheapest affordable item |
| Tickets and finds | Tickets that lie in the area being worked; the fork when a find is within about 60 m | Only those that pay for their time | Every ticket offered; finds as they turn up |

No policy leaves the page, so none receives away progress. "The reference policy" below always means the steady active player.

**First minutes**

- First sprinkle plucked within 10 s of gaining control; first sale within 60 s; first purchase within 2 min; the brush within 5 min; first tile finished within 6 min; at least 8 purchases by minute 10 and 25 by minute 30.
- First tube inlet and the zone 2 certificate by about minute 20. First crew between minutes 18 and 30.

**Cumulative share of sprinkles removed (steady active policy)**

| Time | Band |
|---|---|
| 0:30 | 0.1% to 0.3% (zone 1 is finished around here) |
| 1:00 | 0.6% to 1.6% |
| 2:00 | 4% to 10% |
| 3:00 | 18% to 34% |
| 4:00 | 55% to 80% |
| Finish | 4:15 to 5:00 |

Averaged over ten-minute windows, the removal rate keeps rising until Last Call begins. The fast expert does not finish in under 3:15, and the casual player finishes within 6:30.

**Cadence**

- Purchases, until the catalog is bought out: a median gap of 60 s or less in the first 30 minutes, 90 s or less from there to hour 3, and 120 s or less after that, with no gap longer than 4 minutes for a policy that buys the best affordable item.
- Something new (a tool, a crew type, a zone, a system, a major milestone): a median gap of 8 minutes or less and no gap longer than 15. Plan about 40 such beats and list them, with their target times, in the balance report. The stretch after the catalog is bought out still needs its share: the tenths of the donut, the Staff Party Fund opening, Last Call and the countdown are there for that.
- An order ticket about every 5 to 8 minutes; a find, on average, every 10 to 12 minutes for a player who uses the fork.
- Any 15 minutes of play contain at least one closed loop bigger than a tile (a completed ticket, a find, a milestone, a tool unlocked, a zone finished), and any 45 minutes contain a milestone, a new tool or a finished zone.

**The player stays the point**

- For the reference policy, in every 30-minute window the player's own work accounts for at least 40% of sprinkles removed. The player's own work is what their tools remove, the stragglers and chains those tools set off, and the fly swarm while it follows them. A swarm parked on a flag counts as crew, and the small moments count for nobody.
- A "crew manager" policy that stops using hand tools at 1:00 and from then on only buys, places and reassigns crew takes at least twice as long to finish as the reference policy.
- With no input at all the game does not finish itself: certificates have to be bought, most crew have to be placed or assigned, and the last sprinkle needs a hand.
- A player who buys no crew at all can still finish, within twice the reference time.
- Away progress: crew keep working while the page is hidden or closed, for at most 30 minutes of crew time per absence, and the player gets a "while you were away" receipt on return. The player's own tools stop the moment the page is hidden, whatever is toggled or locked. Credited away time is added to the shift clock, so stepping away is never a faster way to finish.

**Economy health**

- Every catalog level is bought by the best-payback policy before 95% progress, and every perk is picked by at least one policy: an item nobody buys is filler. Give the policies a stated worth for purchases whose benefit is not income (the fork, the pager, tube travel, inlet permits), for example the seconds they save per minute, so that these are bought at a sensible moment and not by accident.
- Payback, for levels that change a rate or a value, at the moment the reference policy buys them: never under 20 seconds; a median that rises smoothly from a minute or two at the start to no more than about 40 minutes in the last hour; and no level with more than about three times the median payback of the half hour it is bought in. Certificates are gates and are exempt. The arithmetic behind this band: everything the player has earned so far, divided by what they earn per minute now, is the average payback the catalog has to offer if money is to stay scarce. On these bands that figure is roughly 5 to 15 minutes in the first hour, 20 to 25 around 2:00 and 25 to 55 after 3:00, so a flat ceiling of a few minutes would leave most of the late money with nothing to buy. Certificates can soak up a good part of it.
- The whole catalog is affordable by about 92% progress; the last catalog purchase lands between 75% and 92%.
- The fast expert finishes in no less than 75% of the reference policy's time. Every policy that has the reference player's hands and only buys differently (random purchases, cheapest first, hoarding for the next tool, rushing the far zones, no crew) finishes within twice the reference time. The crew manager is the one policy that is meant to be slower.
- There is no order of purchases that leaves the player stuck: hand work in a certified zone always pays, and when no certified zone has work left the next certificate is there, on credit if need be.

</pacing_and_balance>

<presentation>

## Art direction

**Look.** Macro food photography crossed with a toy diorama: thick glossy glaze with soft highlights and a hint of translucency, sprinkles as chunky saturated candy with a soft sheen, dough as warm matte sponge. Warm key light from pendant lamps, cool fill from the window, filmic tone mapping, correct colour space, an environment made of gradients and emissive lamp shapes so the glaze has something to reflect, light fog for depth, and a subtle tilt-shift blur at the top and bottom of the frame to sell the scale (off on the low preset). The clean glaze left behind must look markedly better than the sprinkled surface: glossier, smoother, with a visible edge where work stopped. That contrast is the reward.

**Everything is made in code.** Geometry, materials, textures, icons and sounds are procedural or authored by you; fonts are open-licence and bundled. No downloaded models, textures, music or icon packs. This keeps the game legally clean, small and visually consistent, and it lets the honest-disclosure note at the end be simple.

**In the hand.** The current tool is visible in first person as a simple, chunky model with a short, snappy use animation; no arms are needed. The third-person ride-on view and the ending do need a body, so a plain staff figure (apron, paper hat) is in scope; keep it as simple as the tools. Tools are ordinary kitchen and diner equipment pressed into service: a pastry brush used as a broom, a bench scraper pushed like a snow shovel, a table-crumb vacuum, a ride-on floor machine. Each tool has its own silhouette, colour accent and sound so that the player knows what they are holding without reading.

**Readable work.** In every zone and at every time of day the sprinkles stand out from the frosting, the cleaned glaze stands out from the sprinkled, and the edge of the last pass is visible from a distance. The far field has to agree with the near field: no popping, no sprinkles that vanish as the player approaches, no clean-looking ground that turns out to be covered.

**Palette (starting values).** Glaze pink `#FF9EC0`; dough `#D9A05B` with shadow `#B5793A`; counter mint `#BFE3D0`; booth teal `#1F7A78`; cherry red `#D7263D`; butter yellow `#FFD25A`; chocolate (text and dark interface) `#3B2218`; guest-check green `#DCEBD3`; receipt white `#FAFAF7`; chrome `#C9CED6`; neon aqua `#3FE0D0` and neon pink `#FF4FA3`. Rainbow jimmies: `#E8364F`, `#FF8A2B`, `#FFD23F`, `#3DBE6C`, `#3D8BFF`, `#9B5DE5`. Give each zone's frosting its own colour drawn from the same family.

## Interface

The interface is made of things found in a diner, and this is what gives the game its own face:

- **Order tickets** are pale green guest checks with red rules, a zigzag torn edge and typewritten text. They print in from the top with a stepped animation.
- **The catalog** is a laminated menu: one page per branch, items as rows with a small picture, level pips, the current and next value and a price tag.
- **The sprinkle counter** is a mechanical counter with rolling digits. It is the largest element on the heads-up display and it is always visible.
- **Receipts** (sales, away progress, the ending) are thermal paper with a dot-matrix face.
- **The map** is a paper placemat with the donut drawn as a ring. It is the frosting unrolled, not a true top view: distance across the ring's width is proportional to v, so that the frosting below each equator, and every tile, has real area on it. It shows real coverage, zone outlines, inlets, crew ranges, the finds the player has marked, and waypoints.
- **Buttons** look like enamel key tags: rounded rectangle, 10 px radius, 3 px chocolate outline, hard 4 px offset shadow; they shift 1 px on hover and press 3 px into their shadow.

Avoid the generic looks this genre is criticised for and that interface generators fall into by default: dark-blue dashboard panels, purple gradients, glassy blur cards, pill buttons everywhere, a cream page with a serif headline, numbered "01 / 02 / 03" labels.

**Type.** Three roles, all bundled open-licence fonts: a heavy condensed signage face for numerals and headings (for example Big Shoulders Display), a highly legible sans for body text (for example Atkinson Hyperlegible Next), and a monospace for tickets and receipts (for example IBM Plex Mono). Before settling, check with a script that each font covers the Turkish letters ç ğ ı İ ö ş ü in both cases and has tabular numerals for the counters; choose another if it does not. Do not fall back to system fonts, Inter or Roboto.

**Motion.** Interface transitions 120 to 180 ms, ease-out. Counter digits roll in about 400 ms with a slight overshoot. Ticket printing 250 ms in six steps. Nothing in the interface loops forever except the two "blink until visited" hints.

**Heads-up display.** Counter and progress percentage (top centre); dollars and dollars per minute; pouch fill; current tool and its footprint; active ticket; a compass strip with markers for the Pass, inlets, the waypoint and the ticket target; contextual prompts. It is laid out for 1280 x 800 first, and it scales as described under "Eyes".

**Screens.** Title; pause; settings; catalog; map; tickets; Lost & Found; achievements; Time Clock (stats, graphs, efficiency report); Employee Handbook; away receipt; ending and credits. Every screen can be left with one press of Escape or the gamepad's back button, and two presses from anywhere close every menu. In a browser, Escape also takes the pointer lock (and fullscreen) away before the page hears about the key, so "back in play" means that no menu is open and the world is running, with at most a click-to-resume prompt on screen. Closing the catalog or the map with the key that opened it returns straight to play. The credits name the tools, libraries and fonts used and leave a clearly marked placeholder for the maker's name; do not invent a studio or a person. The page has a proper title and its own icon.

## Feedback ("juice") by event

Feedback is proportional to how much the event matters, and it is aggregated when events become frequent. Build this table in; extend it in the same spirit.

| Event | What the player sees | What the player hears |
|---|---|---|
| Pluck one sprinkle | It pops off the surface, spins, and arcs into the pouch in under 180 ms; the reticle pulses; a tiny shine is left on the glaze | A soft tick that climbs one step of a pentatonic scale per pluck inside 0.6 s, resets after a pause, wraps after 12 |
| Brush, scraper, vac | Sprinkles skitter a short way before lifting; a clean glossy trail is left | A granular texture whose density follows sprinkles per second, not one sound per sprinkle |
| Pouch nearly full, full | The pouch icon swells, then bounces and turns solid; the tool gives a dull response | A rising fill tone, then a short thump |
| Pouring at an inlet | A stream into the funnel as wide as the pour rate; the inlet's own counter spins | A rain-stick rattle and tally ticks that speed up, closed by a cash-register ring scaled to the amount |
| Purchase | The item is stamped PAID at a slight angle with a 140 ms overshoot; the stat it changed flashes its new value on the heads-up display for 2 s | Cash drawer and stamp; pitch rises on purchases made within 3 s of each other |
| Tile finished | Stragglers leap to the collector; a gloss wipe crosses the tile in 300 ms | A three-note rising figure; above four per second these merge into one shimmer whose brightness follows the rate |
| Ticket arrives, completes | It prints onto the rail; when complete it is spiked on the check spindle | Printer chatter; a bell |
| Milestone | Counter digits flip with overshoot; a ticket banner; the light shifts if a time-of-day step was crossed; an 80 ms hit-pause | A short fanfare |
| Zone certified | A colour wave rolls once across the new zone; its outline draws itself on the map | A chord swell |
| Zone finished | A gloss wipe across the whole zone, visible on the map; confetti | The longest jingle in the game |
| Find collected | Time slows to 60% for 0.6 s; the object rises and turns; its card slides in | A discovery sting |
| Popping-candy chain | Cells pop in a spreading wave, about 40 ms per ring; sparks are capped | Crackle whose density follows pops per second |
| The last sprinkle | Everything else stops; a spotlight; the counter reads 1 | After the pluck, 1.2 s of silence, then the bell |

Caps: particles, pop-up numbers and simultaneous sounds all have hard limits, and when a limit is reached events are merged rather than dropped. Screen shake is small (2, 4, 8 px tiers) and is scaled by a setting that goes to zero. No full-screen flashes anywhere.

## Sound and music

All audio is synthesised at run time with the Web Audio API; there are no audio files. A tiny, permissively licensed synthesis library is acceptable for effects. Keep audio behind a small interface so that the simulation and the Node tests do not depend on it, and build every sound at load time so that the first play does not stall a frame.

- **Mix.** Separate volume controls for master, music, effects, ambience and interface. A limiter on the master. Nothing peaks above -1 dBFS. About 24 voices at most. Start (or resume) the audio context on the first user gesture, and recover it when the page returns from the background.
- **Effects.** One sound per event only for hand plucks; everything faster uses textures tied to rates. Frequent sounds get small random variations in pitch and timing.
- **Music.** A generative late-night diner band at 70 to 84 beats per minute: brushed-noise drums, a walking bass over a slow chord cycle, electric-piano chords with tremolo, an occasional vibraphone figure. Layers enter as progress grows. Three moods chosen at the jukebox (Morning Shift, Lunch Rush, Closing Time) and Off. It must bear hours of looping and it must be original, which also makes the game safe to stream.
- **Podcast preset.** One setting that turns music off, lowers effects and keeps only the cues that carry information, because many players will be listening to something else.

## Writing and localisation

- English and Turkish ship complete. Every string goes through a key-based table; no text is built by joining fragments.
- Turkish is written as natural Turkish, not translated word for word. The title is **Sade Olsun**, the way one orders a coffee with no sugar, and the whole joke can lean on that pair of phrases: sprinkles are simply "şeker", the opening ticket reads `MASA 7 · 1 DONUT · SADE OLSUN` and is stamped `SADE OLMADI`, and the last ticket reads `MASA 7 · "Aslında... şekerli olsun."` The achievement for finding The Hair should play on the idiom "samanlıkta iğne aramak". Find equivalents of this kind for the other jokes instead of carrying English puns across.
- Numbers use the locale's own formatting (31,415,926 in English, 31.415.926 in Turkish). Above ten thousand, money takes a compact form such as $12.4K, written the way players of each language know it from other games (in Turkish, K and M with a decimal comma). Upper-casing respects Turkish dotted and dotless i.
- Text is short. An item name fits in 22 characters, a description in two lines of about 60 characters, a flavour line in one. Mechanics are stated exactly ("Brush radius 0.35 m -> 0.45 m"), and the joke goes in the flavour line. If a string does not fit, shorten the string rather than shrinking the font.
- The language is chosen from the browser on first run and can be changed on the title screen and in settings.

</presentation>

<comfort_and_accessibility>

## Comfort, accessibility, controls and saves

All of this is available from the first minute, in settings, and none of it is an unlock. Each item is here because its absence drew complaints or refunds in the reference games.

**Hands**

- Hold or toggle for the tool action, separately for on-foot tools and for the ride-on's throttle. Auto-walk. Lane lock.
- Look: mouse sensitivity; stick sensitivity, horizontal and vertical; invert Y for each device; stick dead zone and response curve; a separate sensitivity for Steady Hands. No aim smoothing or acceleration unless the player turns it on.
- Full rebinding for keyboard, mouse and gamepad, with conflict warnings and reset to defaults. Bindings follow physical key positions, so the defaults work on keyboards that are not QWERTY.
- Mouse and gamepad work at the same time and add together, because handheld PCs send both.
- There is no text entry anywhere in the game.
- Complete gamepad play, including every menu, the catalog, the map and placement. Glyphs follow the device last used.

**Stomach**

- **Steady Hands mode**: while held (or toggled), the camera stays still and the mouse or stick moves the tool's reticle across the screen; the view pans slowly only when the reticle reaches the edge. Players of these games ask for this by name, pointing at the washing game that has it; it is what lets motion-sensitive people play for hours.
- Field of view 60 to 110 degrees (default 80), correct on ultrawide. No head bob, no motion blur, no camera sway by default. A persistent centre dot option.
- A movement-speed limiter, so that speed upgrades can be turned back down. Ride-on camera recentring is off by default.
- Travelling by tube is a two-second ride with the option of a plain fade; with reduced motion on it is always a fade.
- Screen shake 0 to 100%. Reduced motion (removes slow-motion, hit-pause, tilt-shift, confetti and camera moves in menus). Brightness and bloom controls.

**Eyes**

- Reduce flashing: when on, nothing the game does changes brightness quickly over a large area, including popping-candy chains and the fan. Hold it to the published web-accessibility flash threshold: no more than three flashes in any second, where a flash is a pair of opposite swings of 10% or more of full relative luminance across more than a quarter of a 10-degree field of view (about 341 x 256 px on a 1024 x 768 view). Test it on captured frames, with the camera still, while a chain and a gust fire.
- Colour is never the only carrier of meaning. A colour-blind option gives every topping variant a safe palette and its own pattern; colour orders also name the colour, and the reticle names the variant it is on.
- Text scale 80 to 150%. At 100% text scale, body text is at least 16 CSS px and nothing is smaller than 12 px at every window size in the screenshot matrix (the handheld platform's own floor of 9 px is too small to read in comfort). The interface is designed at 1280 x 800 and grows with larger windows, by the smaller of width / 1280 and height / 800; in a smaller or shorter window it reflows or scrolls and does not shrink. The 3D view always fills the window, including ultrawide.
- A high-contrast reticle option.

**Attention**

- The game does not pause when the window loses focus (a setting can turn pausing on). Crew keep working in the background and catch up when the tab returns.
- The catalog and the map do not stop the world; the pause menu does.
- No information is carried by sound alone or by voice.
- An optional on-screen shift clock. It counts time played plus any away time that was credited, and best times use it.

**Controls (defaults; all rebindable)**

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move / look | W A S D / mouse | Left stick / right stick |
| Use tool | Left button | Right trigger |
| Steady Hands | Right button | Left trigger |
| Interact, pour, pick up | E | South button |
| Hop / sprint | Space / Shift | East button / left stick click |
| Choose tool | 1 to 6, wheel | Bumpers |
| Dowsing fork | F | D-pad up |
| Lane lock / auto-walk | C / Z | West button / D-pad down |
| Catalog / map | Tab / M | North button / View |
| Pause | Escape | Menu |

Mouse look uses pointer lock, with a click-to-resume overlay when the lock is lost and a drag-to-look fallback when it is unavailable. Menus release the lock themselves and take it back when they close, which a browser allows without a new click only when the page, and not the Escape key, released it. There is a fullscreen toggle in settings and on a key.

**Saves**

- Three slots. Autosave every 30 s, on every purchase and milestone, and when the page is hidden. Do not count on a save at the moment the page closes: storage is asynchronous, so "hidden" is the last reliable point.
- A versioned format with migrations and a checksum. Because the world is rebuilt from the seed, each save records the version of the world generator and of the tables it reads (zone shares, find placement), and after release a change to any of them comes with a migration or keeps the old generator beside the new one. During this build a version bump may simply invalidate development saves; ship with the mechanism in place and one migration that is tested.
- Three backups per slot of different ages: the previous save, one about ten minutes old, and one from the start of the session, so that a fault that spoils the newest save has not spoiled them all. A damaged save is detected, the newest good backup is offered, and the player is told plainly what happened. A save is never silently discarded.
- One slot, one tab: a slot that is already open in another tab is refused with a plain message (a Web Lock per slot is enough). If storage is unavailable or full, say so on the title screen and keep export working.
- Export to and import from a file. Reset asks for confirmation. In a browser the export is a real safeguard, because browsers can clear a site's storage.
- Settings are stored apart from progress, so that a save moved to another machine does not carry the first machine's graphics and controls with it.
- Ask the browser for persistent storage. Do not register a service worker: stale caches cause more harm here than offline support is worth.

</comfort_and_accessibility>

<technology>

## Technology and architecture

**Stack.** TypeScript in strict mode, Vite, three.js with its classic `WebGLRenderer` on WebGL 2, the interface in HTML and CSS over the canvas, the Web Audio API, IndexedDB for saves, Vitest for unit tests and Playwright for browser tests. Stay on WebGL 2: in late 2026 three's WebGPU renderer was still called experimental by its own manual, WebGPU was not on by default for AMD graphics on Linux (which is what handheld PCs use), and WebGL 2 is the path a headless browser renders and screenshots without special flags. Keep dependencies few, pin exact versions, and list their licences in `docs/CREDITS.md`. The production build is static files with relative paths that run from any static host with no server and no network requests, so that it can later be wrapped as a desktop application without changes.

At the time of writing (December 2026) the current releases were three r187, Vite 8, TypeScript 7 (the native compiler; it has no JavaScript API, so lint tooling either avoids the compiler or needs the TypeScript 6 package beside it), Vitest 5 and Playwright 1.65. Check what is current and installed instead of trusting this list.

**Browsers.** Current desktop Chromium, Firefox and Safari. Test in what is installed, avoid features only one engine has unless there is a fallback, and list anything untested in `docs/KNOWN_ISSUES.md`. If a WebGL 2 context cannot be created, or is lost while playing, the game says so in plain words and recovers where it can; it does not show a blank page.

**Architecture invariants.** These exist so that the game can be tested without a screen and so that the balance can be simulated quickly.

1. **A pure simulation core** (`src/sim/`). No DOM, no three.js, no wall-clock time, no `Math.random`. It advances in fixed ticks (60 Hz suggested, so that a pluck answers within a frame; crew can update less often), changes only in response to serialisable commands, and emits events. Given a seed and a command log it always reaches the same state; prove this with a state hash compared between Node and the browser. Keep seed-dependent and saved values away from floating-point functions whose results differ between engines, and give purely visual effects their own random source so that they cannot disturb the game's.
2. **Content as data** (`src/content/`). Tools, catalog items, toppings, zones, crew, perks, tickets, finds, achievements and strings are typed tables that a person can retune by hand. Game rules read them; nothing about a specific item is written into the rules.
3. **Rendering reads, never decides** (`src/render/`). The scene draws simulation state and plays effects from events. Camera look runs at display rate; simulation state is interpolated.
4. **Interface** (`src/ui/`), **audio** (`src/audio/`) and **platform** (`src/platform/`: input, storage, settings, visibility) each listen to events and send commands. None of them changes simulation state directly. One input state is written by keyboard, mouse and gamepad together and read as abstract actions; only the prompts on screen depend on which device was used last.
5. **Tools for you** (`tools/`): the balance simulator, the bots, the report generator.

**Numbers.** Sprinkle counts are integers. Keep money in integer units small enough for every multiplier (for example thousandths of a cent), or otherwise guarantee that totals cannot drift. Amounts on screen are rounded down, never up, so the game never shows more than the player has. Ordinary double-precision numbers are enough for this economy.

**Time away.** Away progress is computed in bounded time with coarse steps or closed-form rates, gives the same result on every machine, and treats a clock that went backwards or jumped by days as zero or as the cap.

**Test hooks.** In development and test builds only (for example behind `?test=1`, with the seed also settable from the address), expose one object on `window` with: a compact JSON view of the state, a plain-text description of what is on screen, a way to send any command, a way to advance simulated time by a number of milliseconds without waiting, a way to set the seed, and loaders for fixtures (5 minutes in, 30 minutes, 2 hours, 4 hours, one sprinkle left). Build the fixtures by replaying the reference policy's command log to those points, not from stored files, so that they survive every retune. The production build contains none of this; a test proves it.

**For the person with real hardware.** Two things ship in every build, because you cannot see a real screen or sit through a real session:

- A performance overlay behind a key and a setting: frame time (median and 95th percentile), tick time, draw calls, triangles, live instances, long frames.
- A local run log: the time of every purchase, unlock, zone and milestone, and the rates once a minute. It feeds the Time Clock's graphs and can be exported as a file. It is what a human playtester sends back; nothing is transmitted anywhere.

**Drawing tens of millions of sprinkles.** Nothing in the reference games keeps millions of physics objects alive, and neither should you. The millions live in the grid and the counter; the screen shows a faithful sample.

- Near the player (roughly 12 to 20 m), draw real geometry per sprinkle, instanced or merged per chunk, rebuilt only when a chunk's tiles change, with simpler shapes farther out.
- Beyond that, draw the sprinkles in the frosting's shader from a density texture with one texel per cell, updated in place as cells change. The far field must still show honestly where sprinkles remain.
- The map uses the per-tile counts.
- Removed sprinkles become short-lived pooled particles; nothing accumulates.
- No per-frame allocation in the hot paths, and no code whose cost grows with lifetime totals. Keep visible mesh objects in the low hundreds; everything numerous goes into instanced, merged or texture-driven draws.

**Field notes.** These were measured in a GPU-less Linux container in December 2026 with the versions above. They are here to save you hours; confirm them in your own environment.

- Headless Chromium started by Playwright renders WebGL 2 through a software rasteriser with its default arguments, and a page screenshot captures the canvas correctly. Reading pixels from outside the frame callback returns zeros unless the drawing buffer is preserved; do not turn that on in production for the sake of tests.
- Software rendering charges per instance: about 20 microseconds each in one measurement, so 100,000 instances took about two seconds a frame, while merged geometry and point sprites were 10 to 30 times cheaper for the same count. Make the near-field radius and density a parameter, run browser tests at a low setting, and judge the full-density path by counts and CPU timers. Frame rate in a headless browser means nothing: the frame callback keeps its rhythm while the real work falls seconds behind.
- Writing instance data straight into the typed array was about 13 times faster than moving a helper object and copying its matrix for each instance.
- A custom shader that leaves out the renderer's output colour-space conversion draws too dark. Sampling a pixel of known colour in a screenshot is a cheap regression test for it.
- Playwright's page clock can pause and fast-forward main-thread time (timers, animation frames, the date), which makes long sessions and time away testable in milliseconds. It does not reach workers, which is one more reason to keep the simulation on the main thread.
- Script evaluated in the page by a test counts as a user gesture. Audio unlock, pointer lock and fullscreen therefore have to be tested with real mouse and keyboard events.
- Pointer lock: the request for unaccelerated movement can be refused, so fall back to the plain request. Relative mouse movement under pointer lock reached the page only in the full browser's new headless mode, not in the lightweight headless shell. The Escape key releases the lock before the page sees the key, and a new lock straight after that needs a fresh click; treat "lock lost while the window still has focus" as the pause key and "lock lost because the window lost focus" as not a pause.
- Gamepads do not exist in a headless browser. Replace `navigator.getGamepads` with a stub pad from an init script to test controller play.
- IndexedDB stores typed arrays directly. In one measurement a bitset of 16.7 million cells deflated to about 80 KB in about 30 ms, and packing to bits before compressing made it ten times faster. Write the summary record and the changed world data in one transaction so that a crash cannot leave them mismatched.
- Seeded masks are close to random, so they barely compress. In one measurement on this grid the untouched world deflated from 8.4 MB to 7.3 MB, and the remaining-sprinkle masks of a half-cleared world to 3.2 MB. Record which slots have been swept instead (a fully swept cell is all ones whether or not every slot held a sprinkle) and derive what remains from the seed: the same half-cleared world, crew nibbling included, deflated to about 0.2 MB in 20 to 60 ms. That is longer than the autosave budget allows on the main thread, so compress in a worker (`CompressionStream` is available there) or write only the regions that changed. Generating the whole seeded grid with its exact total took about 0.75 s in Node, so do it in a worker or while the title screen is up, not in a frame.
- An audio context created before a gesture stays suspended until it is resumed from an input handler. Rendering audio offline is fast (a second of sound in a few milliseconds), so sounds can be checked without speakers.
- TypeScript written with erasable syntax only (no `enum`, no constructor parameter properties) and explicit `.ts` import extensions ran unchanged under Vite, Vitest and plain Node, which lets the balance tools import the simulation directly.

**Budgets (measure them; they are part of "done")**

| What | Budget |
|---|---|
| Simulation tick with every crew type maxed and the fan firing | 1.5 ms average in Node |
| One simulated playthrough of the reference policy | Under 3 minutes of wall time, so that tuning can iterate; the whole policy-by-seed matrix in under an hour using all cores |
| 30 minutes of time away | Computed in under 250 ms |
| Draw calls / triangles / live instances in the densest view at the High preset | 200 / 1.2 million / 150,000 |
| Script time per frame (update plus render submission, timed on the CPU) in a scripted late-game scene at the Low preset | 95th percentile under 8 ms |
| Memory | Heap after a second simulated 30 minutes of late game within 10% of the heap after the first |
| Save | Under 1 MB compressed at any point in a run; an autosave blocks the main thread for at most 8 ms |
| Build | Under 1.5 MB of JavaScript after gzip; playable within 3 s of opening the page on localhost, with no loading screen to sit through |

Timings are noisy, above all in a software-rendered browser. Take the median of several runs. Read the Node figures as targets for a current laptop-class core: if your machine is clearly slower, time a fixed loop once, record the factor and scale them. Count a browser-side timing as failed only when it misses by more than double, and record smaller misses in `docs/KNOWN_ISSUES.md`.

If you add a faster, coarser mode to the simulator to meet its budget, show that it agrees with the exact mode on every band to within 5%, and produce the final balance report in the exact mode.

Provide Low, Medium and High presets, choose one on first run from a two-second benchmark, and scale the resolution down automatically if frames run long. The hardware floor to design for is a handheld PC: a four-core laptop-class processor with integrated graphics at 1280 x 800, where 30 frames per second is the least acceptable and 60 is the aim. You cannot measure real frame rates on real graphics hardware from a headless machine; say so in the final report and rely on the counts above as proxies.

</technology>

<out_of_scope>

## Out of scope

Leave these out. Each one is either a known way for this kind of project to end up broad and shallow, or something an unattended build cannot verify.

- Multiplayer or co-op of any kind. (Co-op helps games in this genre when progress is shared and sinks them when it is not or when the netcode fails; it is a project of its own. Keeping all changes as serialisable commands on a deterministic core leaves the door open.)
- Accounts, servers, leaderboards, analytics, telemetry, advertising, in-app purchases.
- Free-form factory building: conveyor belts, machines to wire together, blueprints. The crew and tube inlets are the whole logistics layer.
- Combat, enemies, health, any way to lose.
- Touch controls and phone layouts. (The layout must not break on small windows, but phones are not a target.)
- Store-platform integration, mod support, voice acting.
- Any asset you did not make, other than open-licence fonts.

**Stretch goals**, in this order, only after every check in "Verification" passes: a demo build flag that ends after zone 3 (about an hour) with a "shift's over" card and carries its save into the full game; a desktop wrapper smoke test (prefer a shell that bundles its own Chromium; shells that use the system web view can drop WebGL onto a slow path on Linux); a photo mode; a second, re-skinned order ("one everything bagel, hold everything").

</out_of_scope>

<originality>

## Originality

This is a new game in an existing genre. Genre conventions are free to use: a counted chore, carry and sell, upgrades, automation, hidden finds. The expression must be your own.

- Do not use the name, characters, setting, art, interface layout, text, music, level layout or number tables of any existing game. Do not recreate a recognisable moment from one.
- Before fixing any proper name (the game, the diner, tools, crew, achievements), consider whether it is a trademark or the name of a known game or product, and pick another if it is. "Hold the Sprinkles" is a working title; keep it unless you find a clash, and record the check.
- Write every line of text yourself, in both languages.
- Keep a short, honest record of how the game was made (`docs/DISCLOSURE.md`): what was generated by an AI system (in this build: the code, text, procedural art and audio) and what was not. Players in this genre punish undisclosed AI use far more than disclosed use.

</originality>

<verification>

## Verification

You cannot play this game the way a person does, so the definition of "done" is a set of checks you can run. Build them early and use them while you work, not only at the end. `npm run verify` runs all of them and exits non-zero if any fails; it is allowed to take a long time, and it is the gate for every milestone exit and for done. `npm run check` is the quick subset for every commit: the static layer, the rules, the content checks, one seed of the reference policy, and the first five minutes through real input.

**The evidence rule.** A requirement counts as done only when you can point to a command and its output, a test name, or an image file you have actually opened and looked at. "It should work" is not evidence. If you cannot verify something (how a sound feels, real frame rate on real hardware, whether a joke is funny), say so plainly and list it for the human playtest.

**The layers**

1. **Static.** Type check, lint and production build with no errors and no warnings.
2. **Rules.** Unit and property tests on the simulation: the counter never increases; removed plus remaining always equals 31,415,926; a new game's masks sum to exactly that; no currency goes negative; no NaN or Infinity anywhere in the state; prices rise along every path; save, load and save again produce identical bytes; number formatting in both locales; the same seed and command log give the same state hash in Node and in the browser; a full loop around the ring, and around the tube with the edge stop off, returns the player and the camera to where they started; the placement rules for finds hold on a thousand seeds.
3. **Content.** Every table row is reachable and used: every item can be unlocked and bought, every flag that is set is read somewhere, every unlock has a trigger, every string key exists in both languages and none is unused, every achievement can be earned, every find can be reached. Text length limits are enforced. A row for a system that is not built yet may be marked planned and skipped; the run at the last milestone fails if any row is still planned.
4. **Balance.** A headless simulator runs scripted player policies against the real simulation core across at least five seeds: steady active (the reference), fast expert, casual, best payback, cheapest first, random purchases, saver (hoards for the next tool), far-zone rusher (buys each certificate as soon as it can and works the newest zone), no crew, crew manager (no hand tools after 1:00) and completionist (every ticket and find). The three model players are defined under "Pacing and balance bands"; the other policies have the reference player's hands and differ only in what they buy and where they work. The simulator writes a report (`docs/BALANCE.md` plus CSV) and fails if any band in "Pacing and balance bands" is missed: time to each first, share removed at each checkpoint, finish time, purchase gaps, novelty gaps, the player's share of removal, payback range, items never bought, policies that finish too fast or too slowly. Keep the previous report and show what changed.
5. **Real input.** A browser test plays the first 15 minutes through the actual interface with mouse and keyboard events only (no commands injected), follows the tutorial tickets, buys from the real catalog, and checks the first-minutes bands. Time may be advanced with the browser's fake clock, but every action goes through real input events, in a browser mode where pointer lock delivers mouse movement. Sprinkles removed, dollars earned and purchases made at minutes 5, 10 and 15 must agree with the headless reference policy to within 20%; if they do not, the simulator's model of the player is wrong and its conclusions cannot be trusted. A second test completes the same opening with a stub gamepad, menus included.
6. **Whole game.** A test drives a full run to the ending through the command interface with time advanced, then checks the last sprinkle, the bell, the ending, credits, the continued save and a Second Helping start. A random-action test runs for several simulated hours and confirms the game is never stuck: at every moment there is a removable sprinkle the player is allowed to work and a way to be paid for it, or a certificate on offer that opens one. An interface monkey test clicks and presses at random for several minutes and confirms there are no uncaught errors and that two presses of Escape, sent as real key events, always leave no menu open.
7. **Screens.** Screenshots at 1280 x 720, 1280 x 800, 1366 x 768, 1920 x 1080, 2560 x 1440 and 3440 x 1440, in English, Turkish and a pseudo-locale 40% longer, of every screen and of the fixture moments. Automated checks: no text overflows its box, no two interactive elements overlap, nothing sits off-screen, minimum text sizes hold. Check also that the picture is honest: the sprinkles drawn near the player are exactly the grid's bits for those cells, and the far field's density matches the grid's counts. Then open a representative set of the images and look at them against the art direction: every screen at 1280 x 800 in both languages, the heads-up display at every size, and the fixture moments.
8. **Performance and soak.** Measure every budget in the table. Run the late-game fixture for 30 simulated minutes twice and compare memory.
9. **Console.** Any console error, warning or unhandled rejection during a browser test fails that test, apart from a short written allowlist of messages the headless browser itself produces.
10. **Feedback and sound.** For every row of the feedback table, trigger the event and check through recording interfaces that its visual cue and its sound cue both fired, and that merging and caps hold at late-game event rates. Render every effect and each music mood offline and check that it is not silent, does not clip, has no constant offset and lasts as long as intended.
11. **Settings.** For each comfort option, a test that shows it changes what it claims to change (reduce flashing, shake at zero, reduced motion, hold versus toggle, speed limiter, no pause on focus loss, text scale, colour-blind mode).

**Known ways this kind of build goes wrong.** Check for each one deliberately:

- A mechanic in this brief that was quietly left out, or exists as a menu entry with nothing behind it.
- Data that is defined and never used; an upgrade that changes a number nothing reads.
- A feature that works alone and breaks in combination (crew plus saves, tube travel plus the ride-on, perks plus refunds).
- Something that worked at an earlier milestone and stopped working after a refactor.
- Input that is reversed, laggy or lost when the pointer lock changes; a menu with no way back.
- A game that is far too easy or far too slow because nobody measured it.
- Away progress that trusts a clock that has jumped backwards or forwards by a year.
- Sound that never starts because the audio context was created before a user gesture.
- A layout that only works at the size you developed it in.
- A blank page when WebGL is missing or its context is lost.
- Something that passes when a test calls it directly and fails with a real click or key press.
- Ground that looks clean from afar and is covered up close, or the reverse.

**Independent review.** At three points (after the economy milestone, after the full-arc milestone, and at the end) have the work reviewed against `docs/SPEC.md` by a reviewer that has not seen how it was built: a fresh subagent if your environment offers one, otherwise a separate pass in which you read only the specification and exercise only the running build. Ask for every requirement to be checked against the build and for gaps that affect correctness or the fixed points; ask it to skip matters of style. Give screenshots to the reviewer as images. Fix what it finds, or record why not.

</verification>

<milestones>

## Milestones

Each milestone ends with something playable, with its checks green, a commit, and the progress file updated. A band is checked at a milestone's exit only over the span of play that the content built so far can cover, and every earlier band is checked again at each later exit, because each new system moves the balance. Build feel in from the first milestone; the presentation milestone is for consistency, not for first-time polish. If a milestone's checks cannot be made to pass, do not move on by weakening them: find the cause, or record the problem and the evidence and choose the smallest change of plan that keeps the fixed points.

- **M0. Ground.** Save this brief as `docs/SPEC.md`. Set up the project, the scripts, the test runners, the test hook skeleton, `npm run check` and `npm run verify`. Confirm the headless browser renders WebGL 2 and that screenshots capture the canvas; if not, record what you can and cannot verify. Extract the requirements ledger.
- **M1. The toy.** Walk on the donut; pluck sprinkles with the tweezers; fill the pouch; pour at the Pass; watch money rise and the counter fall. The grid, the exact total, determinism, and the pluck feedback row of the table at finished quality. Lay four foundations now, because retrofitting them is expensive: one input layer that turns keyboard, mouse and gamepad into abstract actions (with hold or toggle and the look settings); the string table, keyed for both languages from the first string; the settings store; and the save skeleton. *Exit:* rule tests for the counter and total; a real-input test that plucks, pours and sees the state change; screenshots you have looked at.
- **M2. The economy.** Content tables for the whole game with first values (rows for systems not built yet are marked planned); the catalog; brush and scraper; carry, legs and paperwork branches; tube inlets; ants; tiles and Clean Sweep; zones and certifications; the Time Clock; saves; the balance simulator with the three model players. *Exit:* the first-minutes bands and the share bands to 1:00 met in simulation; content checks on the rows built so far; save round-trip. *First independent review.*
- **M3. Logistics and crew.** Hookup, tube travel, moving what has been placed; busbots and suction posts; the vac and the ride-on; the map; away progress; the rest of the policy matrix. *Exit:* bands to 2:00; the player's-share rule; a soak of crew at scale inside the tick budget.
- **M4. Systems.** Tickets and the tutorial; milestones; stars and perks with refunds; finds and the dowsing fork; popping candy; small moments. *Exit:* content reachability; the never-stuck test; the novelty-gap band so far; the earlier bands again, since tips, perks and chains all move the economy.
- **M5. The full arc.** The fan and the flies; the last zones at full scale; time of day; Last Call; the last sprinkle; ending and credits; continued save; Second Helping; achievements. *Exit:* every band met for every policy across seeds; the whole-game test. *Second independent review.*
- **M6. Presentation.** Art direction applied everywhere; the diner; interface polish; the full feedback table; music moods; the Turkish text complete and read through; the whole comfort set; gamepad through every menu; the 1280 x 800 layout. *Exit:* screenshot matrix clean; settings tests; sound checks; real-input and gamepad tests green.
- **M7. Hardening.** Budgets; soak; migrations; the known-failure list; the final review; the documents in "Deliverables". *Exit:* `npm run verify` green from a clean clone; the ledger complete.

</milestones>

<how_to_work>

## How to work

**Keep the work recoverable.** This run is long and your context will be summarised along the way, so the repository has to hold everything you need to continue.

- `docs/SPEC.md`: this brief, saved unchanged, before anything else.
- `CLAUDE.md` (or the equivalent file your environment reads at the start of every session), under about 150 lines: how to install, run, test and verify; the architecture invariants; the pillars in one line each; the full paths of the progress files; and the instruction to read `docs/PROGRESS.md` first after any restart. Put it in the directory your sessions start in. When the project lives in `hold-the-sprinkles/` inside a larger repository, that is the repository root, not the project directory; if a file is already there, add a section to it instead of replacing it.
- `docs/requirements.json`: every requirement in this brief as one entry with an id, the section it came from, a status (todo, doing, done, cut) and an evidence field. Nothing is "done" without evidence that exists. Nothing is "cut" without a reason, and the fixed points are not cut.
- `docs/PROGRESS.md`: the current milestone, what was finished, what is next, open problems. Update it at the end of every block of work.
- `docs/DECISIONS.md`: numbered decisions with one or two sentences of reasoning each, for anything a maintainer would otherwise have to guess.
- Commit whenever `npm run check` is green after a meaningful change, with messages that say what changed and why. Follow your environment's own rules about branches, pushing and pull requests.

**Decide, record, continue.** You are operating autonomously. The user is not watching in real time and cannot answer questions mid-task, so asking "Want me to...?" or "Shall I...?" will block the work. When this brief is silent or two parts of it pull against each other, choose what best serves the pillars, write the decision down, and carry on. If you come to believe a fixed point is mistaken, say so in `docs/DECISIONS.md` with your evidence, keep measuring against the original, and continue with the smallest deviation that lets you proceed.

**Finish the list.** There is no deadline and no budget to stay inside; the job is complete when the definition of done is met. A message with no tool call ends your turn, so do not end a turn on a plan, a summary of what comes next, an offer to continue, or a milestone report. Put status notes in the same message as your next action. Stop only when the work is complete or when nothing can move without a person.

**Write real solutions.** The tests exist to tell you whether the game is right; they do not define it. Implement the general behaviour rather than special cases that satisfy a check, do not tune a policy or a fixture to pass a band the real game would miss, and do not loosen a band or delete a check to get to green. If a check is itself wrong, fix the check and record why.

**Scope.** Build what this brief describes at the quality it describes. Do not add systems it does not ask for, and do not design for futures it rules out. When choosing between a new feature and making an existing one feel better, choose the existing one.

**Use help where it pays.** If your environment can run subagents, use them for independent review and for work that is truly separate (for example writing Turkish strings against a finished English table, or looking over a screenshot set). Keep work that depends on shared context for yourself. Run independent commands in parallel.

**Report honestly.** Before you report progress or completion, audit each claim against a tool result from this session. Only report work you can point to evidence for; if something is not yet verified, say so explicitly. If tests fail, say so with the output; if a step was skipped, say that; when something is done and verified, state it plainly without hedging.

</how_to_work>

<deliverables>

## Deliverables and the final report

In the repository when you finish:

- The game: source, content tables, tests, tools, and a production build command.
- `README.md`: what the game is, how to install, run, build and verify, the controls, and where everything lives.
- `docs/SPEC.md`, `docs/requirements.json` (complete), `docs/PROGRESS.md`, `docs/DECISIONS.md`.
- `docs/BALANCE.md`: the bands, the measured results per policy and seed, the charts or tables behind them, the assumptions about player speed, and what you changed while tuning.
- `docs/KNOWN_ISSUES.md`: everything that is imperfect, unverified or cut, without softening.
- `docs/PLAYTEST.md`: a one-page checklist for a human first session covering what only a person can judge: how plucking feels in the first minute, motion comfort in each camera mode, whether the first upgrade was found without help, the first moment of boredom, whether the mix sits under a podcast, whether the jokes land in both languages, frame rate on their machine. It says how to open the performance overlay and export the run log, and which numbers to send back.
- `docs/CREDITS.md` (dependencies, fonts, licences) and `docs/DISCLOSURE.md`.
- `docs/STORE_PAGE_DRAFT.md`: a one-line hook, a short description, five feature bullets, the honest expected playtime, and the comfort features, written in the game's voice.
- `docs/screenshots/`: the matrix, plus a gallery of about a dozen moments that show the game at its best (first pluck, first clean tile, ants at work, the map mid-game, a popping-candy chain, the ride-on leaving a clean lane, the fan, the last sprinkle, the ending).

Your final message is for a reader who has not seen any of your work. Write it in plain, complete sentences, lead with what exists and how to run it, and keep it self-contained. It should give: what was built; the exact commands to play and to verify; the result of `npm run verify` with its output; the balance results against the bands; which requirements were cut or left unverified and why; and what you would do next. Do not describe anything as working that you did not see work.

**Definition of done**

1. `npm ci` and `npm run verify` succeed from a clean clone.
2. Every entry in `docs/requirements.json` is done with evidence, or cut with a reason, and no fixed point is cut.
3. Every pacing and balance band is met by the stated policies across at least five seeds, as shown in `docs/BALANCE.md`.
4. The first 15 minutes pass through real input, and a full run reaches the ending, Second Helping included, in automated tests.
5. The screenshot matrix has been looked at and the final independent review has no open finding that affects correctness or a fixed point.
6. The documents above exist and are true.

</deliverables>

<start_here>

## Start here

1. Save this entire brief, unchanged, as `docs/SPEC.md` in the project directory, and commit it. If the brief already exists as a file in the repository, copy that file; otherwise write it out in full. Do not shorten or paraphrase it: later sessions will rely on the exact wording.
2. Check your environment: Node and package-manager versions, whether a headless browser is present, whether it can create a WebGL 2 context and screenshot a canvas. Write what you find at the top of `docs/PROGRESS.md`.
3. Write `CLAUDE.md` and create `docs/requirements.json` from this brief, `docs/DECISIONS.md` and `docs/PROGRESS.md`.
4. Set up the project with `npm run check` and `npm run verify`, with one trivial passing test in each layer so the pipeline is real from the beginning.
5. Begin milestone M1, and keep going through M7 without waiting for anyone.

</start_here>
