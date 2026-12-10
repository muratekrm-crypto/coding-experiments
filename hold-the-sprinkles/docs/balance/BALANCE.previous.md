# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **122 minutes** of play. Each milestone's runs reach as far as the systems built so far: the first hour with M2, two hours with M3.
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager (the completionist comes with tickets and finds, M4).
- Gated bands: **all met on every seed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv` (with the reason for each), `samples.csv` (one row a minute), `policies.csv` (the matrix against the reference), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.

## Reference player (steady), every seed

| Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|
| first sprinkle plucked within 10 s | 1.1 s | 1.1 s | 1.1 s | 1.1 s | 1.1 s | met |
| first sale within 60 s | 10.3 s | 10.3 s | 10.3 s | 10.3 s | 10.3 s | met |
| first purchase within 2 min | 11.4 s | 11.4 s | 11.4 s | 11.4 s | 11.4 s | met |
| the brush within 5 min | 2:42 | 2:34 | 3:06 | 2:33 | 2:34 | met |
| first tile finished within 6 min | 2:32 | 2:29 | 2:37 | 2:29 | 2:29 | met |
| at least 8 purchases by minute 10 | 21 | 22 | 21 | 22 | 21 | met |
| at least 25 purchases by minute 30 | 50 | 50 | 50 | 49 | 50 | met |
| first tube inlet placed by about minute 20 (22:00) | 17:55 | 18:04 | 17:52 | 18:33 | 17:54 | met |
| zone 2 certificate by about minute 20 (22:00) | 18:14 | 18:20 | 18:07 | 18:44 | 18:17 | met |
| first crew placed between minutes 18 and 30 | 20:16 | 20:23 | 20:10 | 20:46 | 20:22 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.147% | 0.146% | 0.147% | 0.140% | 0.145% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.764% | 0.892% | 0.867% | 0.847% | 0.864% | met |
| share removed at 2:00 between 4% and 10% | 6.616% | 7.280% | 7.095% | 7.220% | 6.983% | met |
| player's own work at least 40% of removal in every 30-minute window | 57.2% (from 92 min) | 56.5% (from 91 min) | 55.0% (from 92 min) | 53.6% (from 92 min) | 56.7% (from 92 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 31 s | 32 s | 33 s | 34 s | 32 s | met |
| median gap between purchases 90 s or less from 0:30 | 52 s | 47 s | 48 s | 51 s | 46 s | met |
| no gap between purchases longer than 4 minutes | 2:48 | 2:59 | 2:57 | 2:41 | 2:55 | met |
| something new: median gap 8 minutes or less *(reported)* | 5:32 | 4:32 | 5:50 | 4:55 | 5:11 | met |
| something new: no gap longer than 15 minutes *(reported)* | 20:51 | 14:40 | 14:20 | 15:00 | 16:30 | not met (reported) |
| no payback under 20 s at purchase | 34.0 s | 93.8 s | 101.5 s | 93.8 s | 93.8 s | met |
| median payback a minute or two at the start (first 5 minutes) | 77.3 s | 100.1 s | 108.2 s | 97.3 s | 106.4 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:11; 30-60: 15:26; 60-90: 21:20; 90-120: 19:55 | 0-30: 6:59; 30-60: 16:30; 60-90: 14:22; 90-120: 16:11 | 0-30: 6:30; 30-60: 16:43; 60-90: 17:25; 90-120: 18:16 | 0-30: 5:56; 30-60: 15:53; 60-90: 13:30; 90-120: 18:30 | 0-30: 7:34; 30-60: 15:01; 60-90: 17:07; 90-120: 19:52 | met |
| no level over 3x the median payback of its half hour | 0 of 65 | 0 of 65 | 0 of 65 | 0 of 65 | 0 of 65 | met |
| levels whose purpose comes later are not judged yet (colour orders (tickets), M4) *(reported)* | 7 bought | 9 bought | 10 bought | 3 bought | 10 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 5.50x, scraper 1.64x, vac 1.38x | brush 4.88x, scraper 2.52x, vac 1.51x | brush 4.47x, scraper 1.84x, vac 1.36x | brush 4.85x, scraper 1.86x, vac 1.25x | brush 4.78x, scraper 1.47x, vac 1.38x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 5.6 < 24.2 < 47.1 < 66.4 < 102.1 < 154.6 < 239.2 < 353.7 < 437.6 < 533.2 < 632.8 < 867.5 /s | 5.3 < 24.5 < 46.7 < 66.7 < 129.7 < 194.3 < 275.9 < 354.7 < 511.6 < 531.9 < 676.0 < 994.6 /s | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 189.5 < 265.5 < 369.5 < 495.7 < 552.8 < 627.9 < 949.4 /s | 5.3 < 21.9 < 46.0 < 66.8 < 118.9 < 184.8 < 269.3 < 366.4 < 508.3 < 529.7 < 688.3 < 974.9 /s | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 188.8 < 271.4 < 345.4 < 483.9 < 532.5 < 696.0 < 874.5 /s | met |

Why some bands are reported but not gated yet:

- Novelty: the beats from tickets, milestones and finds arrive in M4. (Purchase cadence is gated over the horizon of the run.)
- Payback is gated (D93, D107, D108) except for levels whose purpose comes later (tools/balance/design.ts, `LATER_PURPOSE`), which are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 2:42 | 2:32 | 18:14 | 20:16 | 41:12 | 21 / 50 | 0.147% | 0.764% | 57.2% |
| steady | 11 | 2:34 | 2:29 | 18:20 | 20:23 | 41:12 | 22 / 50 | 0.146% | 0.892% | 56.5% |
| steady | 22 | 3:06 | 2:37 | 18:07 | 20:10 | 40:05 | 21 / 50 | 0.147% | 0.867% | 55.0% |
| steady | 33 | 2:33 | 2:29 | 18:44 | 20:46 | 39:07 | 22 / 49 | 0.140% | 0.847% | 53.6% |
| steady | 44 | 2:34 | 2:29 | 18:17 | 20:22 | 38:07 | 21 / 50 | 0.145% | 0.864% | 56.7% |
| expert | house | 1:33 | 1:56 | 9:57 | 14:54 | 34:57 | 26 / 56 | 0.266% | 1.871% | 58.7% |
| expert | 11 | 1:33 | 1:48 | 10:14 | 14:44 | 34:54 | 25 / 55 | 0.269% | 1.787% | 52.6% |
| expert | 22 | 1:33 | 1:56 | 10:16 | 14:47 | 36:05 | 25 / 56 | 0.276% | 1.622% | 48.4% |
| expert | 33 | 1:33 | 1:48 | 10:13 | 14:48 | 35:10 | 25 / 57 | 0.279% | 1.738% | 56.1% |
| expert | 44 | 1:33 | 1:56 | 10:24 | 14:57 | 35:26 | 25 / 56 | 0.271% | 1.756% | 43.9% |
| casual | house | 7:42 | 4:51 | 39:51 | 43:24 | 60:47 | 13 / 36 | 0.042% | 0.238% | 54.9% |
| casual | 11 | 7:42 | 4:51 | 39:29 | 42:59 | 60:45 | 13 / 36 | 0.042% | 0.239% | 55.6% |
| casual | 22 | 7:42 | 4:51 | 39:39 | 43:15 | 60:39 | 13 / 36 | 0.041% | 0.240% | 56.2% |
| casual | 33 | 7:42 | 4:52 | 39:48 | 43:23 | 61:19 | 13 / 36 | 0.042% | 0.233% | 53.5% |
| casual | 44 | 7:42 | 4:51 | 39:45 | 43:21 | 61:42 | 13 / 36 | 0.041% | 0.231% | 54.3% |

## Policy matrix (to 2:00)

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.

| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | 16.70% (14.57% to 18.04%) | 2.29x (2.09x to 2.73x) | 0.80x (0.75x to 0.81x) | 0.78x (0.74x to 0.78x) | 2.34x (2.09x to 2.76x) | pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time) | not met (reported) |
| Casual | 1.73% (1.72% to 1.77%) | 0.25x (0.24x to 0.27x) | 1.61x (1.55x to 1.62x) | -; over 1.02x on 5 | 0.24x (0.23x to 0.26x) | pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00) | not met (reported) |
| Best payback | 5.39% (5.15% to 5.54%) | 0.75x (0.73x to 0.84x) | 1.03x (0.99x to 1.03x) | -; over 1.02x on 5 | 0.73x (0.70x to 0.81x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Cheapest first | 4.49% (4.40% to 4.60%) | 0.63x (0.61x to 0.69x) | 1.10x (1.05x to 1.12x) | -; over 1.02x on 5 | 0.61x (0.60x to 0.67x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Random purchases | 4.42% (4.38% to 4.76%) | 0.65x (0.61x to 0.67x) | 1.10x (1.07x to 1.13x) | -; over 1.02x on 5 | 0.64x (0.59x to 0.65x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Saver (hoards for the next tool) | 6.42% (6.26% to 6.72%) | 0.93x (0.86x to 0.96x) | 1.04x (0.99x to 1.08x) | 1.01x (1.01x to 1.02x); over 1.02x on 2 | 0.93x (0.86x to 0.97x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Far-zone rusher | 6.63% (6.55% to 7.08%) | 0.95x (0.91x to 1.07x) | 1.00x (0.95x to 1.02x) | 0.98x (0.98x to 0.98x); over 1.02x on 4 | 0.94x (0.90x to 1.05x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| No crew | 4.44% (4.01% to 4.51%) | 0.61x (0.61x to 0.63x) | 1.13x (1.07x to 1.16x) | -; over 1.02x on 5 | 0.60x (0.58x to 0.62x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Crew manager (no hand tools after 1:00) | 2.28% (1.85% to 2.35%) | 0.31x (0.27x to 0.33x) | 1.08x (0.97x to 1.11x) | -; over 1.02x on 5 | 0.22x (0.17x to 0.25x) | removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long) | met |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 1.1 | 0.0 | 0.60 | $0.60 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.001% | 1.6 | 0.0 | 1.80 | $2.40 | tweezers | 40 | 1 | 0 | 0 |
| 3 | 0.001% | 2.1 | 0.0 | 1.87 | $4.27 | tweezers | 40 | 1 | 0 | 0 |
| 4 | 0.002% | 3.6 | 0.0 | 2.16 | $6.43 | brush | 110 | 1 | 0 | 0 |
| 5 | 0.003% | 6.6 | 0.0 | 2.43 | $8.86 | brush | 170 | 1 | 0 | 0 |
| 10 | 0.011% | 8.2 | 0.0 | 5.68 | $37.24 | brush | 260 | 1 | 0 | 0 |
| 15 | 0.027% | 16.9 | 0.0 | 13.57 | $105 | brush | 260 | 1 | 0 | 0 |
| 20 | 0.057% | 31.5 | 0.0 | 26.57 | $238 | brush | 800 | 2 | 1 | 0 |
| 25 | 0.096% | 33.7 | 7.2 | 46.17 | $469 | brush | 1200 | 2 | 1 | 2 |
| 30 | 0.147% | 41.9 | 11.4 | 101.63 | $977 | brush | 1200 | 2 | 2 | 2 |
| 35 | 0.209% | 42.5 | 22.1 | 157.17 | $1,763 | brush | 1200 | 2 | 2 | 3 |
| 40 | 0.274% | 41.3 | 27.0 | 179.06 | $2,658 | brush | 1200 | 3 | 2 | 4 |
| 45 | 0.359% | 56.3 | 33.0 | 337.73 | $4,347 | scraper | 1700 | 3 | 3 | 4 |
| 50 | 0.469% | 68.5 | 46.5 | 408.09 | $6,387 | scraper | 3500 | 3 | 3 | 5 |
| 55 | 0.607% | 87.6 | 57.5 | 670.94 | $9,742 | scraper | 5000 | 3 | 4 | 6 |
| 60 | 0.764% | 90.9 | 73.3 | 938.26 | $14,433 | scraper | 5000 | 3 | 4 | 6 |
| 65 | 0.992% | 180.9 | 57.9 | 1633.10 | $22,599 | scraper | 7000 | 4 | 4 | 6 |
| 70 | 1.221% | 151.0 | 88.5 | 3330.59 | $39,252 | scraper | 7000 | 4 | 4 | 7 |
| 75 | 1.529% | 218.3 | 104.1 | 4312.44 | $60,814 | scraper | 7000 | 4 | 5 | 7 |
| 80 | 1.896% | 279.8 | 105.2 | 5254.97 | $87,089 | 3 | 10000 | 4 | 5 | 7 |
| 85 | 2.281% | 272.0 | 130.3 | 5747.80 | $115,828 | 3 | 10000 | 5 | 5 | 7 |
| 90 | 2.732% | 302.6 | 170.3 | 8852.64 | $160,091 | 3 | 10000 | 5 | 5 | 8 |
| 95 | 3.238% | 342.5 | 187.3 | 19240.20 | $256,292 | 3 | 14000 | 6 | 5 | 8 |
| 100 | 3.750% | 357.7 | 178.9 | 21226.39 | $362,424 | 3 | 14000 | 6 | 6 | 8 |
| 105 | 4.315% | 394.9 | 196.6 | 23387.75 | $479,363 | 3 | 14000 | 6 | 6 | 8 |
| 110 | 4.959% | 412.8 | 261.4 | 27613.07 | $617,428 | 3 | 14000 | 6 | 6 | 8 |
| 115 | 5.708% | 426.3 | 357.8 | 34576.83 | $790,312 | 3 | 14000 | 6 | 7 | 8 |
| 120 | 6.616% | 450.3 | 500.7 | 48632.08 | $1,033,473 | 3 | 14000 | 6 | 7 | 8 |

## Beats on the house seed (reference player)

- 2:32 first tile finished
- 2:42 tool: pastry brush
- 11:21 system: tube inlets
- 18:14 zone 2 certified
- 19:48 crew: ants
- 27:24 zone 1 finished
- 36:08 zone 3 certified
- 41:12 tool: bench scraper
- 47:27 system: pager
- 54:13 zone 2 finished
- 54:29 system: tube travel
- 63:14 zone 4 certified
- 66:35 zone 3 finished
- 66:35 system: hookup
- 74:48 tool: crumb vac
- 79:51 crew: busbots
- 84:17 zone 5 certified
- 90:17 system: zipline
- 91:56 zone 4 finished
- 92:43 zone 6 certified
- 113:34 crew: suction posts

Gaps: median 5:32, longest 20:51. The beat list grows with tickets, milestones and finds (M4).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 46 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:32 |
| 0:03:30 | tool.brush | tool | 0:02:42 |
| 0:06:00 | system.tickets | system | - |
| 0:10:00 | system.perks | system | - |
| 0:14:00 | system.finds | system | - |
| 0:17:00 | system.inlets | system | 0:11:21 |
| 0:19:00 | zone.2 | zone | 0:18:14 |
| 0:21:00 | crew.ants | crew | 0:19:48 |
| 0:25:00 | system.moments | system | - |
| 0:30:00 | zone.1.done | zone | 0:27:24 |
| 0:38:00 | zone.3 | zone | 0:36:08 |
| 0:39:00 | system.candy | system | - |
| 0:40:00 | tool.scraper | tool | 0:41:12 |
| 0:45:00 | tool.fork | tool | - |
| 0:50:00 | system.pager | system | 0:47:27 |
| 0:55:00 | system.tubePass | system | 0:54:29 |
| 1:01:00 | zone.4 | zone | 1:03:14 |
| 1:10:00 | system.hookup | system | 1:06:35 |
| 1:15:00 | tool.vac | tool | 1:14:48 |
| 1:20:00 | crew.bots | crew | 1:19:51 |
| 1:26:00 | zone.5 | zone | 1:24:17 |
| 1:32:00 | system.zipline | system | 1:30:17 |
| 1:42:00 | zone.6 | zone | 1:32:43 |
| 1:50:00 | crew.posts | crew | 1:53:34 |
| 1:58:00 | tool.ride | tool | - |
| 2:06:00 | zone.7 | zone | - |
| 2:20:00 | milestone.10 | milestone | - |
| 2:32:00 | zone.8 | zone | - |
| 2:40:00 | system.planner | system | - |
| 2:51:00 | milestone.20 | milestone | - |
| 3:00:00 | crew.flies | crew | - |
| 3:02:00 | zone.9 | zone | - |
| 3:12:00 | milestone.30 | milestone | - |
| 3:20:00 | system.flag | system | - |
| 3:29:00 | milestone.40 | milestone | - |
| 3:32:00 | zone.10 | zone | - |
| 3:38:00 | tool.fan | tool | - |
| 3:43:00 | milestone.50 | milestone | - |
| 3:54:00 | milestone.60 | milestone | - |
| 4:04:00 | milestone.70 | milestone | - |
| 4:14:00 | milestone.80 | milestone | - |
| 4:18:00 | system.staffParty | system | - |
| 4:22:00 | milestone.90 | milestone | - |
| 4:28:00 | milestone.countdown | milestone | - |
| 4:29:30 | system.lastCall | system | - |
| 4:30:00 | ending | ending | - |

## Purchases on the house seed (reference player)

Why it was bought: *best*, the best payback on offer; *random*, the reference player's one purchase in five of anything affordable; *gate*, a certificate or a tool unlock it saved up for; *stuck*, the next certificate when no certified zone had work left.

| Time | Item | Kind | Level | Price | Payback at purchase | Why |
|---|---|---|---|---|---|---|
| 0:11 | tweezers.speed | rate | 1 | $0.20 | 0:34 | best |
| 0:44 | carry.apron | friction | 1 | $0.30 | 6:40 | random |
| 1:12 | tweezers.speed | rate | 2 | $0.20 | 2:01 | best |
| 1:12 | carry.funnel | friction | 1 | $0.30 | 12:21 | random |
| 1:36 | tweezers.snap | convenience | 1 | $0.25 | 5:33 | best |
| 1:36 | tweezers.snap | convenience | 2 | $0.30 | 6:39 | best |
| 2:42 | brush.unlock | unlock | 1 | $2.50 | 2:37 | gate |
| 3:14 | carry.apron | friction | 2 | $0.40 | 5:37 | random |
| 3:30 | carry.apron | friction | 3 | $0.50 | 7:13 | random |
| 3:53 | carry.funnel | friction | 2 | $0.80 | 8:02 | best |
| 3:53 | legs.walk | friction | 1 | $0.50 | 27:50 | best |
| 4:39 | carry.apron | friction | 4 | $2.50 | 47:05 | random |
| 5:28 | paper.raise | value | 1 | $3.00 | 4:14 | random |
| 5:58 | brush.radius | rate | 1 | $2.50 | 6:16 | best |
| 6:24 | carry.intake | friction | 1 | $2.00 | 22:43 | best |
| 7:13 | carry.apron | friction | 5 | $4.00 | 38:03 | random |
| 7:43 | brush.radius | rate | 2 | $3.00 | 4:06 | best |
| 8:17 | brush.rate | rate | 1 | $2.50 | 4:55 | best |
| 8:43 | carry.funnel | friction | 3 | $2.50 | 8:00 | random |
| 9:14 | paper.tileBonus | value | 1 | $3.00 | 4:51 | best |
| 9:39 | brush.radius | rate | 3 | $4.00 | 5:30 | best |
| 10:07 | brush.radius | rate | 4 | $5.00 | 5:56 | best |
| 10:28 | brush.rate | rate | 2 | $3.00 | 6:11 | best |
| 10:47 | brush.rate | rate | 3 | $4.00 | 7:12 | best |
| 11:21 | legs.permits | convenience | 1 | $6.00 | 10:29 | random |
| 12:01 | carry.funnel | friction | 4 | $4.00 | 11:45 | best |
| 12:38 | carry.intake | friction | 2 | $4.00 | 38:45 | random |
| 13:08 | brush.radius | rate | 5 | $10.00 | 11:29 | best |
| 13:40 | carry.funnel | friction | 5 | $8.00 | 23:54 | random |
| 14:07 | brush.rate | rate | 4 | $8.00 | 8:21 | best |
| 14:36 | brush.rate | rate | 5 | $10.00 | 9:32 | best |
| 15:10 | carry.tub | friction | 1 | $10.00 | 8:34 | best |
| 15:33 | legs.walk | friction | 2 | $8.00 | 33:43 | random |
| 16:08 | carry.tub | friction | 2 | $12.00 | 11:28 | best |
| 16:34 | carry.intake | friction | 3 | $10.00 | 71:02 | best |
| 18:14 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 19:48 | crew.ants | unlock | 1 | $50.00 | 6:57 | gate |
| 20:57 | paper.raise | value | 2 | $15.00 | 2:50 | best |
| 21:26 | brush.radius | rate | 6 | $15.00 | 5:02 | best |
| 21:26 | paper.tileBonus | value | 2 | $15.00 | 10:57 | random |
| 22:35 | crew.colonies | rate | 1 | $50.00 | 5:29 | best |
| 23:23 | legs.skates | friction | 1 | $40.00 | 72:42 | best |
| 24:03 | carry.intake | friction | 4 | $40.00 | 117:35 | random |
| 24:46 | carry.tub | friction | 3 | $50.00 | 28:08 | random |
| 25:44 | paper.raise | value | 3 | $60.00 | 6:42 | best |
| 26:41 | legs.permits | convenience | 2 | $50.00 | 25:21 | random |
| 27:12 | crew.antRate | rate | 1 | $50.00 | 12:04 | best |
| 27:41 | paper.zoneBonus | value | 1 | $50.00 | 12:53 | best |
| 28:50 | paper.raise | value | 4 | $150 | 11:17 | best |
| 29:54 | crew.colonies | rate | 2 | $150 | 10:41 | best |
| 30:59 | crew.antRate | rate | 2 | $150 | 16:51 | best |
| 31:58 | crew.antRange | convenience | 1 | $150 | 20:39 | best |
| 32:55 | carry.instant | friction | 1 | $150 | 32:48 | best |
| 33:48 | legs.walk | friction | 3 | $150 | 152:21 | best |
| 36:08 | paper.cert | cert | 2 | $400 | gate | gate |
| 37:21 | crew.colonies | rate | 3 | $200 | 10:43 | best |
| 38:28 | legs.skates | friction | 2 | $200 | 113:40 | random |
| 39:26 | paper.tileBonus | value | 3 | $200 | 23:46 | best |
| 40:20 | carry.tub | friction | 4 | $200 | 45:43 | best |
| 41:12 | scraper.unlock | unlock | 1 | $200 | 6:48 | gate |
| 42:00 | scraper.width | rate | 1 | $200 | 21:12 | best |
| 42:41 | scraper.push | rate | 1 | $200 | 20:26 | best |
| 43:07 | legs.permits | convenience | 3 | $200 | 31:52 | best |
| 43:44 | crew.antRate | rate | 3 | $250 | 8:17 | best |
| 44:19 | scraper.push | rate | 2 | $250 | 16:24 | best |
| 44:55 | scraper.width | rate | 2 | $250 | 14:28 | best |
| 45:30 | carry.tub | friction | 5 | $250 | 25:37 | best |
| 46:01 | crew.colonies | rate | 4 | $300 | 8:17 | best |
| 46:45 | carry.hopper | friction | 1 | $250 | 26:56 | best |
| 47:27 | legs.pager | convenience | 1 | $300 | 17:16 | best |
| 48:31 | scraper.push | rate | 3 | $300 | 24:41 | best |
| 49:16 | legs.walk | friction | 4 | $300 | 181:00 | random |
| 49:47 | scraper.width | rate | 3 | $300 | 18:07 | random |
| 50:40 | scraper.width | rate | 4 | $400 | 17:36 | best |
| 51:29 | crew.antRate | rate | 4 | $600 | 10:57 | best |
| 52:29 | carry.hopper | friction | 2 | $500 | 103:03 | best |
| 53:08 | legs.permits | convenience | 4 | $500 | 95:21 | best |
| 53:45 | crew.colonies | rate | 5 | $600 | 9:39 | best |
| 54:29 | legs.tubePass | convenience | 1 | $600 | 14:40 | best |
| 55:21 | paper.zoneBonus | value | 2 | $600 | 14:02 | best |
| 56:05 | tweezers.snap | convenience | 3 | $500 | no gain measured | random |
| 56:36 | scraper.push | rate | 4 | $600 | 21:23 | random |
| 57:20 | paper.raise | value | 5 | $800 | 8:07 | best |
| 58:13 | scraper.width | rate | 5 | $600 | 14:18 | best |
| 58:13 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 59:04 | crew.antRange | convenience | 2 | $800 | 16:27 | best |
| 60:14 | paper.tileBonus | value | 4 | $1,000 | 23:32 | best |
| 60:14 | paper.premium | value | 1 | $250 | no gain measured | random |
| 61:20 | scraper.width | rate | 6 | $1,200 | 21:32 | best |
| 63:14 | paper.cert | cert | 3 | $3,000 | gate | gate |
| 64:07 | legs.skates | friction | 3 | $1,200 | 243:27 | best |
| 64:59 | carry.hopper | friction | 3 | $2,000 | 138:12 | best |
| 66:35 | carry.hookup | unlock | 1 | $6,000 | 41:49 | gate |
| 67:18 | crew.antRate | rate | 5 | $2,500 | 12:22 | best |
| 68:05 | crew.colonies | rate | 6 | $2,500 | 14:00 | best |
| 69:11 | paper.raise | value | 6 | $3,000 | 7:59 | best |
| 70:18 | tweezers.speed | rate | 4 | $2,000 | no gain measured | random |
| 70:18 | paper.premium | value | 2 | $500 | no gain measured | random |
| 70:54 | legs.permits | convenience | 5 | $4,000 | 285:57 | best |
| 72:06 | legs.walk | friction | 5 | $5,000 | 1764:28 | best |
| 74:48 | vac.unlock | unlock | 1 | $12,000 | 6:45 | gate |
| 76:05 | carry.hookupRange | convenience | 1 | $6,000 | 91:11 | random |
| 77:03 | carry.hopper | friction | 4 | $6,000 | 276:50 | best |
| 79:51 | crew.bots | unlock | 1 | $15,000 | 32:53 | gate |
| 81:41 | crew.antRate | rate | 6 | $8,000 | 21:08 | best |
| 84:17 | paper.cert | cert | 4 | $15,000 | gate | gate |
| 85:25 | tweezers.multi | rate | 1 | $3,000 | no gain measured | random |
| 85:56 | paper.tileBonus | value | 5 | $8,000 | 26:58 | random |
| 86:45 | crew.antRange | convenience | 3 | $8,000 | 20:08 | best |
| 87:47 | crew.colonies | rate | 7 | $10,000 | 24:54 | best |
| 88:41 | paper.premium | value | 3 | $4,000 | no gain measured | random |
| 89:12 | carry.hookupRange | convenience | 2 | $10,000 | 83:25 | best |
| 90:17 | legs.zipline | convenience | 1 | $12,000 | 51:47 | random |
| 91:13 | carry.hopper | friction | 5 | $10,000 | 103:50 | random |
| 92:43 | paper.cert | cert | 5 | $40,000 | gate | gate |
| 93:19 | legs.skates | friction | 4 | $10,000 | 1394:42 | best |
| 93:56 | vac.range | convenience | 1 | $12,000 | 11:50 | random |
| 94:33 | paper.raise | value | 7 | $12,000 | 5:50 | best |
| 95:21 | tweezers.snap | convenience | 4 | $8,000 | no gain measured | random |
| 95:51 | vac.suction | rate | 1 | $12,000 | 15:28 | best |
| 96:27 | tweezers.speed | rate | 5 | $12,000 | no gain measured | random |
| 96:57 | crew.antRange | convenience | 4 | $15,000 | 14:31 | best |
| 97:33 | vac.cone | convenience | 1 | $12,000 | 18:41 | best |
| 98:10 | vac.range | convenience | 2 | $15,000 | 17:18 | best |
| 98:45 | legs.permits | convenience | 6 | $12,000 | 86:25 | best |
| 99:25 | vac.cone | convenience | 2 | $15,000 | 24:01 | best |
| 100:07 | carry.hookupRange | convenience | 3 | $15,000 | 50:48 | best |
| 100:55 | crew.fleet | rate | 1 | $20,000 | 13:46 | best |
| 102:04 | vac.suction | rate | 2 | $20,000 | 14:12 | best |
| 102:46 | paper.zoneBonus | value | 3 | $20,000 | 17:08 | best |
| 103:37 | vac.range | convenience | 3 | $20,000 | 25:48 | best |
| 104:20 | vac.cone | convenience | 3 | $20,000 | 30:23 | best |
| 105:27 | crew.fleet | rate | 2 | $25,000 | 15:04 | best |
| 106:22 | crew.botSpeed | rate | 1 | $25,000 | 33:23 | best |
| 107:17 | crew.botWidth | rate | 1 | $25,000 | 38:14 | best |
| 108:09 | crew.fleet | rate | 3 | $30,000 | 19:35 | best |
| 109:24 | crew.botSpeed | rate | 2 | $30,000 | 20:15 | best |
| 110:21 | crew.botWidth | rate | 2 | $30,000 | 20:30 | random |
| 111:19 | vac.suction | rate | 3 | $30,000 | 29:22 | best |
| 113:34 | crew.posts | unlock | 1 | $80,000 | 44:27 | gate |
| 114:40 | vac.suction | rate | 4 | $40,000 | 41:01 | best |
| 115:50 | crew.fleet | rate | 4 | $50,000 | 18:18 | best |
| 116:48 | crew.botWidth | rate | 3 | $50,000 | 24:11 | best |
| 118:06 | vac.range | convenience | 4 | $50,000 | 45:32 | best |
| 119:08 | vac.suction | rate | 5 | $60,000 | 21:37 | best |
| 120:34 | carry.hookupRange | convenience | 4 | $60,000 | 179:20 | best |
| 121:41 | legs.permits | convenience | 7 | $60,000 | 362:49 | best |

Median gap between purchases: 31 s in the first 30 minutes, 52 s after. Median payback of rate and value levels: 13:46.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house share.2:00 | 6.882% | 6.616% |
| steady house player.share | 60.0% (from 92 min) | 57.2% (from 92 min) |
| steady house cadence.30+ | 50 s | 52 s |
| steady house cadence.max | 2:54 | 2:48 |
| steady house novelty.median | 6:08 | 5:32 |
| steady house novelty.max | 12:41 | 20:51 |
| steady house payback.rise | 0-30: 6:11; 30-60: 16:10; 60-90: 15:08; 90-120: 17:22 | 0-30: 6:11; 30-60: 15:26; 60-90: 21:20; 90-120: 19:55 |
| steady house payback.outliers | 0 of 66 | 0 of 65 |
| steady house payback.later | 6 bought | 7 bought |
| steady house tool.ahead | "brush 5.50x, scraper 1.66x, vac 1.17x" | brush 5.50x, scraper 1.64x, vac 1.38x |
| steady house removal.rising | 5.6 < 24.2 < 47.1 < 66.4 < 101.1 < 155.5 < 249.8 < 334.2 < 430.2 < 513.3 < 638.8 < 1037.2 /s | 5.6 < 24.2 < 47.1 < 66.4 < 102.1 < 154.6 < 239.2 < 353.7 < 437.6 < 533.2 < 632.8 < 867.5 /s |
| steady 11 share.1:00 | 0.852% | 0.892% |
| steady 11 share.2:00 | 7.107% | 7.280% |
| steady 11 player.share | 60.9% (from 30 min) | 56.5% (from 91 min) |
| steady 11 cadence.30+ | 48 s | 47 s |
| steady 11 cadence.max | 2:53 | 2:59 |
| steady 11 novelty.median | 5:00 | 4:32 |
| steady 11 novelty.max | 16:25 | 14:40 |
| steady 11 payback.rise | 0-30: 6:59; 30-60: 14:50; 60-90: 16:39; 90-120: 18:52 | 0-30: 6:59; 30-60: 16:30; 60-90: 14:22; 90-120: 16:11 |
| steady 11 payback.outliers | 0 of 66 | 0 of 65 |
| steady 11 tool.ahead | "brush 4.88x, scraper 2.50x, vac 1.25x" | brush 4.88x, scraper 2.52x, vac 1.51x |
| steady 11 removal.rising | 5.3 < 24.5 < 46.7 < 66.7 < 123.2 < 179.6 < 273.0 < 362.3 < 492.2 < 508.6 < 677.3 < 962.0 /s | 5.3 < 24.5 < 46.7 < 66.7 < 129.7 < 194.3 < 275.9 < 354.7 < 511.6 < 531.9 < 676.0 < 994.6 /s |
| steady 22 share.1:00 | 0.883% | 0.867% |
| steady 22 share.2:00 | 7.204% | 7.095% |
| steady 22 player.share | 61.7% (from 92 min) | 55.0% (from 92 min) |
| steady 22 cadence.30+ | 47 s | 48 s |
| steady 22 cadence.max | 2:41 | 2:57 |
| steady 22 novelty.median | 6:12 | 5:50 |
| steady 22 novelty.max | 16:52 | 14:20 |
| steady 22 payback.rise | 0-30: 6:30; 30-60: 16:18; 60-90: 14:41; 90-120: 19:24 | 0-30: 6:30; 30-60: 16:43; 60-90: 17:25; 90-120: 18:16 |
| steady 22 payback.outliers | 0 of 66 | 0 of 65 |
| steady 22 tool.ahead | "brush 4.47x, scraper 1.84x, vac 1.24x" | brush 4.47x, scraper 1.84x, vac 1.36x |
| steady 22 removal.rising | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 197.5 < 272.8 < 372.7 < 496.2 < 518.6 < 676.7 < 973.1 /s | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 189.5 < 265.5 < 369.5 < 495.7 < 552.8 < 627.9 < 949.4 /s |
| steady 33 share.1:00 | 0.824% | 0.847% |
| steady 33 share.2:00 | 7.521% | 7.220% |
| steady 33 player.share | 61.8% (from 90 min) | 53.6% (from 92 min) |
| steady 33 cadence.30+ | 49 s | 51 s |
| steady 33 cadence.max | 2:55 | 2:41 |
| steady 33 novelty.median | 5:35 | 4:55 |
| steady 33 novelty.max | 12:58 | 15:00 |
| steady 33 payback.rise | 0-30: 5:56; 30-60: 15:08; 60-90: 13:27; 90-120: 17:08 | 0-30: 5:56; 30-60: 15:53; 60-90: 13:30; 90-120: 18:30 |
| steady 33 payback.outliers | 0 of 66 | 0 of 65 |
| steady 33 payback.later | 4 bought | 3 bought |
| steady 33 tool.ahead | "brush 4.85x, scraper 1.61x, vac 1.37x" | brush 4.85x, scraper 1.86x, vac 1.25x |
| steady 33 removal.rising | 5.3 < 21.9 < 46.0 < 65.2 < 114.5 < 178.8 < 254.5 < 364.2 < 499.6 < 548.4 < 756.7 < 1082.8 /s | 5.3 < 21.9 < 46.0 < 66.8 < 118.9 < 184.8 < 269.3 < 366.4 < 508.3 < 529.7 < 688.3 < 974.9 /s |
| steady 44 share.1:00 | 0.842% | 0.864% |
| steady 44 share.2:00 | 7.572% | 6.983% |
| steady 44 player.share | 60.8% (from 90 min) | 56.7% (from 92 min) |
| steady 44 cadence.30+ | 48 s | 46 s |
| steady 44 cadence.max | 2:40 | 2:55 |
| steady 44 novelty.median | 4:52 | 5:11 |
| steady 44 novelty.max | 12:28 | 16:30 |
| steady 44 payback.rise | 0-30: 7:34; 30-60: 15:14; 60-90: 15:10; 90-120: 16:17 | 0-30: 7:34; 30-60: 15:01; 60-90: 17:07; 90-120: 19:52 |
| steady 44 payback.outliers | 0 of 67 | 0 of 65 |
| steady 44 tool.ahead | "brush 4.78x, scraper 1.54x, vac 1.36x" | brush 4.78x, scraper 1.47x, vac 1.38x |
| steady 44 removal.rising | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 177.3 < 271.0 < 398.1 < 478.4 < 535.7 < 717.6 < 1123.3 /s | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 188.8 < 271.4 < 345.4 < 483.9 < 532.5 < 696.0 < 874.5 /s |
| expert house share.0:30 | 0.264% | 0.266% |
| expert house share.1:00 | 1.717% | 1.871% |
| expert 11 share.1:00 | 1.748% | 1.787% |
| expert 22 share.1:00 | 1.703% | 1.622% |
| expert 33 share.0:30 | 0.278% | 0.279% |
| expert 33 share.1:00 | 1.722% | 1.738% |
| expert 44 share.1:00 | 1.653% | 1.756% |
| best house share.2:00 vs reference | 0.77x | 0.84x |
| best 11 share.2:00 vs reference | 0.79x | 0.75x |
| best 22 share.2:00 vs reference | 0.76x | 0.73x |
| best 33 share.2:00 vs reference | 0.73x | 0.75x |
| best 44 share.2:00 vs reference | 0.68x | 0.75x |
| cheapest house share.2:00 vs reference | 0.65x | 0.69x |
| cheapest 11 share.2:00 vs reference | 0.62x | 0.61x |
| cheapest 22 share.2:00 vs reference | 0.62x | 0.65x |
| cheapest 33 share.2:00 vs reference | 0.64x | 0.62x |
| cheapest 44 share.2:00 vs reference | 0.58x | 0.63x |
| random house share.2:00 vs reference | 0.66x | 0.67x |
| random 22 share.2:00 vs reference | 0.59x | 0.62x |
| random 33 share.2:00 vs reference | 0.57x | 0.61x |
| random 44 share.2:00 vs reference | 0.61x | 0.66x |
| saver house share.2:00 vs reference | 0.93x | 0.95x |
| saver 11 share.2:00 vs reference | 0.94x | 0.86x |
| saver 22 share.2:00 vs reference | 0.92x | 0.93x |
| saver 33 share.2:00 vs reference | 0.88x | 0.89x |
| saver 44 share.2:00 vs reference | 0.88x | 0.96x |
| rusher house share.2:00 vs reference | 1.03x | 1.07x |
| rusher 11 share.2:00 vs reference | 0.98x | 0.95x |
| rusher 22 share.2:00 vs reference | 0.96x | 0.93x |
| rusher 33 share.2:00 vs reference | 0.92x | 0.91x |
| rusher 44 share.2:00 vs reference | 0.98x | 0.95x |
| nocrew house share.2:00 vs reference | 0.68x | 0.61x |
| nocrew 11 share.2:00 vs reference | 0.71x | 0.61x |
| nocrew 22 share.2:00 vs reference | 0.62x | 0.63x |
| nocrew 33 share.2:00 vs reference | 0.55x | 0.63x |
| nocrew 44 share.2:00 vs reference | 0.58x | 0.61x |
| manager house share.2:00 vs reference | 0.29x | 0.28x |
| manager 11 share.2:00 vs reference | 0.29x | 0.31x |
| manager 22 share.2:00 vs reference | 0.32x | 0.33x |
| manager 33 share.2:00 vs reference | 0.29x | 0.32x |
| manager 44 share.2:00 vs reference | 0.25x | 0.27x |
