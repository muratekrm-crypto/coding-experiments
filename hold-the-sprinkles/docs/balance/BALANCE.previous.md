# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **122 minutes** of play. Each milestone's runs reach as far as the systems built so far: the first hour with M2, two hours with M3.
- Played with the rows of M3 as built (`HTS_UNPLAN=m3`): their rules are done and their cards and screens are still being made, so the shipped tables still mark them planned.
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
| share removed at 1:00 between 0.6% and 1.6% | 0.747% | 0.849% | 0.857% | 0.815% | 0.814% | met |
| share removed at 2:00 between 4% and 10% | 8.087% | 8.625% | 8.721% | 8.262% | 8.144% | met |
| player's own work at least 40% of removal in every 30-minute window | 58.6% (from 92 min) | 58.5% (from 92 min) | 56.3% (from 92 min) | 56.3% (from 91 min) | 58.1% (from 92 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 31 s | 32 s | 33 s | 34 s | 32 s | met |
| median gap between purchases 90 s or less from 0:30 | 46 s | 44 s | 45 s | 46 s | 45 s | met |
| no gap between purchases longer than 4 minutes | 2:37 | 3:17 | 2:23 | 2:47 | 2:47 | met |
| something new: median gap 8 minutes or less *(reported)* | 5:47 | 4:36 | 5:12 | 5:23 | 4:29 | met |
| something new: no gap longer than 15 minutes *(reported)* | 13:17 | 12:51 | 15:03 | 12:46 | 12:16 | not met (reported) |
| no payback under 20 s at purchase | 34.0 s | 93.8 s | 101.5 s | 93.8 s | 93.8 s | met |
| median payback a minute or two at the start (first 5 minutes) | 77.3 s | 100.1 s | 108.2 s | 97.3 s | 106.4 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:11; 30-60: 16:51; 60-90: 15:23; 90-120: 15:40 | 0-30: 6:59; 30-60: 15:13; 60-90: 15:59; 90-120: 16:41 | 0-30: 6:30; 30-60: 16:18; 60-90: 16:39; 90-120: 15:46 | 0-30: 5:56; 30-60: 13:26; 60-90: 16:39; 90-120: 16:12 | 0-30: 7:34; 30-60: 14:53; 60-90: 16:08; 90-120: 19:03 | met |
| no level over 3x the median payback of its half hour | 0 of 68 | 0 of 69 | 0 of 70 | 0 of 68 | 0 of 68 | met |
| levels whose purpose comes later are not judged yet (colour orders (tickets), M4) *(reported)* | 7 bought | 9 bought | 9 bought | 8 bought | 10 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 5.50x, scraper 1.66x, vac 1.46x, Glazier 1.58x | brush 4.88x, scraper 2.50x, vac 1.44x, Glazier 1.36x | brush 4.47x, scraper 1.84x, vac 1.34x, Glazier 1.30x | brush 4.85x, scraper 1.61x, vac 1.76x, Glazier 1.06x | brush 4.78x, scraper 1.54x, vac 1.57x, Glazier 1.28x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 5.6 < 24.2 < 47.1 < 66.4 < 101.1 < 146.5 < 265.4 < 394.8 < 519.5 < 594.4 < 870.7 < 1198.4 /s | 5.3 < 24.5 < 46.7 < 66.7 < 123.2 < 178.2 < 289.6 < 436.7 < 542.0 < 617.9 < 959.4 < 1225.8 /s | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 184.2 < 295.4 < 461.0 < 516.4 < 622.6 < 1034.7 < 1187.4 /s | 5.3 < 21.9 < 46.0 < 65.2 < 114.5 < 174.1 < 253.0 < 434.1 < 511.8 < 620.6 < 920.0 < 1159.4 /s | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 162.5 < 287.1 < 426.3 < 529.8 < 582.5 < 760.9 < 1251.7 /s | met |

Why some bands are reported but not gated yet:

- Novelty: the beats from tickets, milestones and finds arrive in M4. (Purchase cadence is gated over the horizon of the run.)
- Payback is gated (D93, D107, D108) except for levels whose purpose comes later (tools/balance/design.ts, `LATER_PURPOSE`), which are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 2:42 | 2:32 | 18:14 | 20:16 | 41:12 | 21 / 50 | 0.147% | 0.747% | 58.6% |
| steady | 11 | 2:34 | 2:29 | 18:20 | 20:23 | 41:12 | 22 / 50 | 0.146% | 0.849% | 58.5% |
| steady | 22 | 3:06 | 2:37 | 18:07 | 20:10 | 40:05 | 21 / 50 | 0.147% | 0.857% | 56.3% |
| steady | 33 | 2:33 | 2:29 | 18:44 | 20:46 | 39:51 | 22 / 49 | 0.140% | 0.815% | 56.3% |
| steady | 44 | 2:34 | 2:29 | 18:17 | 20:22 | 38:07 | 21 / 50 | 0.145% | 0.814% | 58.1% |
| expert | house | 1:33 | 1:56 | 9:57 | 14:54 | 42:04 | 26 / 54 | 0.264% | 1.644% | 54.6% |
| expert | 11 | 1:33 | 1:48 | 10:14 | 14:44 | 34:41 | 25 / 55 | 0.269% | 1.660% | 56.0% |
| expert | 22 | 1:33 | 1:56 | 10:16 | 14:47 | 36:05 | 25 / 56 | 0.276% | 1.653% | 55.7% |
| expert | 33 | 1:33 | 1:48 | 10:13 | 14:48 | 35:12 | 25 / 55 | 0.278% | 1.862% | 50.2% |
| expert | 44 | 1:33 | 1:56 | 10:24 | 14:57 | 35:26 | 25 / 56 | 0.271% | 1.841% | 53.5% |
| casual | house | 7:42 | 4:51 | 39:51 | 43:24 | 60:47 | 13 / 36 | 0.042% | 0.238% | 57.0% |
| casual | 11 | 7:42 | 4:51 | 39:29 | 42:59 | 60:45 | 13 / 36 | 0.042% | 0.239% | 56.3% |
| casual | 22 | 7:42 | 4:51 | 39:39 | 43:15 | 60:39 | 13 / 36 | 0.041% | 0.240% | 56.2% |
| casual | 33 | 7:42 | 4:52 | 39:48 | 43:23 | 61:19 | 13 / 36 | 0.042% | 0.233% | 54.4% |
| casual | 44 | 7:42 | 4:51 | 39:45 | 43:21 | 61:42 | 13 / 36 | 0.041% | 0.231% | 54.9% |

## Policy matrix (to 2:00)

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.

| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | 19.33% (18.66% to 20.64%) | 2.29x (2.14x to 2.55x) | 0.79x (0.78x to 0.82x) | 0.78x (0.77x to 0.80x) | 2.30x (2.16x to 2.59x) | pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time) | met |
| Casual | 1.70% (1.67% to 1.71%) | 0.21x (0.19x to 0.21x) | 1.59x (1.54x to 1.61x) | -; over 1.02x on 5 | 0.20x (0.18x to 0.20x) | pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00) | not met (reported) |
| Best payback | 6.84% (6.45% to 7.18%) | 0.79x (0.78x to 0.88x) | 1.02x (0.99x to 1.03x) | -; over 1.02x on 5 | 0.78x (0.77x to 0.88x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Cheapest first | 5.09% (5.04% to 5.18%) | 0.62x (0.59x to 0.63x) | 1.08x (1.06x to 1.10x) | -; over 1.02x on 5 | 0.59x (0.57x to 0.61x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Random purchases | 5.07% (4.87% to 5.44%) | 0.62x (0.56x to 0.67x) | 1.09x (1.06x to 1.14x) | -; over 1.02x on 5 | 0.60x (0.55x to 0.65x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Saver (hoards for the next tool) | 8.44% (8.26% to 8.50%) | 1.01x (0.97x to 1.05x) | 1.04x (0.99x to 1.05x) | 0.99x (0.99x to 1.01x) | 1.03x (0.97x to 1.05x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Far-zone rusher | 7.94% (7.03% to 8.27%) | 0.95x (0.81x to 1.02x) | 1.00x (0.96x to 1.03x) | 1.01x (1.00x to 1.02x); over 1.02x on 2 | 0.94x (0.79x to 1.00x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| No crew | 4.84% (4.42% to 5.51%) | 0.56x (0.54x to 0.68x) | 1.16x (1.05x to 1.19x) | -; over 1.02x on 5 | 0.54x (0.52x to 0.66x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Crew manager (no hand tools after 1:00) | 2.06% (1.98% to 2.32%) | 0.25x (0.23x to 0.27x) | 1.07x (0.98x to 1.15x) | -; over 1.02x on 5 | 0.17x (0.16x to 0.19x) | removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long) | met |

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
| 45 | 0.361% | 58.1 | 32.9 | 326.71 | $4,292 | scraper | 1700 | 3 | 3 | 4 |
| 50 | 0.467% | 66.2 | 45.0 | 420.68 | $6,395 | scraper | 3500 | 3 | 3 | 5 |
| 55 | 0.612% | 99.6 | 52.5 | 733.68 | $10,063 | scraper | 5000 | 3 | 4 | 5 |
| 60 | 0.747% | 70.2 | 70.7 | 794.26 | $14,035 | scraper | 5000 | 3 | 4 | 6 |
| 65 | 0.969% | 162.3 | 70.9 | 1603.69 | $22,053 | scraper | 5000 | 4 | 4 | 6 |
| 70 | 1.253% | 201.7 | 95.9 | 3638.95 | $40,248 | 3 | 7000 | 4 | 4 | 7 |
| 75 | 1.601% | 255.5 | 107.9 | 4696.23 | $63,729 | 3 | 10000 | 4 | 5 | 7 |
| 80 | 2.007% | 297.1 | 129.1 | 6525.98 | $96,359 | 3 | 10000 | 5 | 5 | 7 |
| 85 | 2.488% | 347.9 | 155.0 | 9885.53 | $145,787 | 3 | 14000 | 5 | 5 | 7 |
| 90 | 3.000% | 373.9 | 162.2 | 10869.59 | $200,134 | 3 | 14000 | 5 | 6 | 8 |
| 95 | 3.523% | 353.2 | 194.9 | 18443.88 | $292,354 | 3 | 14000 | 6 | 6 | 8 |
| 100 | 4.135% | 403.9 | 236.8 | 26146.09 | $423,084 | 3 | 14000 | 6 | 7 | 8 |
| 105 | 4.866% | 386.7 | 378.5 | 38429.23 | $615,230 | 3 | 14000 | 6 | 7 | 8 |
| 110 | 5.798% | 580.0 | 396.2 | 46761.52 | $849,038 | 4 | 14000 | 6 | 7 | 8 |
| 115 | 6.998% | 823.3 | 433.0 | 57242.06 | $1,135,248 | 4 | 14000 | 6 | 8 | 8 |
| 120 | 8.087% | 613.0 | 527.6 | 66227.61 | $1,466,386 | 4 | 14000 | 6 | 9 | 8 |

## Beats on the house seed (reference player)

- 2:32 first tile finished
- 2:42 tool: pastry brush
- 11:21 system: tube inlets
- 18:14 zone 2 certified
- 19:48 crew: ants
- 27:24 zone 1 finished
- 36:08 zone 3 certified
- 41:12 tool: bench scraper
- 47:35 system: pager
- 53:43 zone 2 finished
- 55:32 system: hookup
- 56:54 system: tube travel
- 61:51 zone 4 certified
- 67:41 zone 3 finished
- 68:45 tool: crumb vac
- 74:46 crew: busbots
- 78:36 zone 5 certified
- 90:17 system: zipline
- 92:50 zone 4 finished
- 93:30 zone 6 certified
- 99:17 crew: suction posts
- 108:43 tool: the Glazier

Gaps: median 5:47, longest 13:17. The beat list grows with tickets, milestones and finds (M4).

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
| 0:50:00 | system.pager | system | 0:47:35 |
| 0:55:00 | system.tubePass | system | 0:56:54 |
| 1:01:00 | zone.4 | zone | 1:01:51 |
| 1:10:00 | system.hookup | system | 0:55:32 |
| 1:15:00 | tool.vac | tool | 1:08:45 |
| 1:20:00 | crew.bots | crew | 1:14:46 |
| 1:26:00 | zone.5 | zone | 1:18:36 |
| 1:32:00 | system.zipline | system | 1:30:17 |
| 1:42:00 | zone.6 | zone | 1:33:30 |
| 1:50:00 | crew.posts | crew | 1:39:17 |
| 1:58:00 | tool.ride | tool | 1:48:43 |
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
| 43:12 | legs.permits | convenience | 3 | $200 | 29:32 | best |
| 43:47 | crew.antRate | rate | 3 | $250 | 8:17 | best |
| 44:23 | scraper.push | rate | 2 | $250 | 14:20 | best |
| 45:00 | scraper.width | rate | 2 | $250 | 15:28 | best |
| 45:32 | carry.tub | friction | 5 | $250 | 21:10 | best |
| 46:09 | carry.hopper | friction | 1 | $250 | 23:25 | best |
| 46:52 | crew.colonies | rate | 4 | $300 | 7:50 | best |
| 47:35 | legs.pager | convenience | 1 | $300 | 18:21 | best |
| 48:39 | scraper.push | rate | 3 | $300 | 23:21 | best |
| 49:17 | legs.walk | friction | 4 | $300 | 241:25 | random |
| 49:48 | scraper.width | rate | 3 | $300 | 19:53 | random |
| 50:41 | scraper.width | rate | 4 | $400 | 22:02 | best |
| 51:56 | carry.hopper | friction | 2 | $500 | 193:47 | best |
| 52:39 | legs.permits | convenience | 4 | $500 | 132:42 | best |
| 53:19 | crew.antRate | rate | 4 | $600 | 9:44 | best |
| 55:32 | carry.hookup | unlock | 1 | $2,000 | 183:17 | gate |
| 56:10 | crew.colonies | rate | 5 | $600 | 8:41 | best |
| 56:54 | legs.tubePass | convenience | 1 | $600 | 17:23 | best |
| 57:45 | scraper.width | rate | 5 | $600 | 42:51 | random |
| 58:45 | paper.zoneBonus | value | 2 | $600 | 16:30 | random |
| 59:16 | crew.antRange | convenience | 2 | $600 | 14:55 | best |
| 59:49 | scraper.push | rate | 4 | $600 | 20:50 | best |
| 61:51 | paper.cert | cert | 3 | $2,500 | gate | gate |
| 62:22 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 62:55 | paper.raise | value | 5 | $800 | 5:04 | best |
| 62:55 | paper.premium | value | 1 | $250 | no gain measured | random |
| 63:25 | paper.tileBonus | value | 4 | $1,000 | 16:08 | best |
| 63:55 | legs.skates | friction | 3 | $1,000 | 435:51 | best |
| 64:27 | scraper.width | rate | 6 | $1,200 | 16:12 | best |
| 65:10 | carry.hopper | friction | 3 | $1,500 | 357:45 | best |
| 66:16 | crew.antRate | rate | 5 | $2,500 | 13:06 | best |
| 67:14 | crew.colonies | rate | 6 | $2,500 | 15:23 | best |
| 68:45 | vac.unlock | unlock | 1 | $8,000 | 6:21 | gate |
| 69:31 | carry.hookupRange | convenience | 1 | $2,500 | 32:24 | best |
| 70:04 | tweezers.speed | rate | 4 | $2,000 | no gain measured | random |
| 70:04 | tweezers.snap | convenience | 3 | $500 | no gain measured | random |
| 70:37 | legs.permits | convenience | 5 | $2,500 | 462:12 | best |
| 71:11 | legs.walk | friction | 5 | $2,500 | 355:33 | best |
| 71:56 | paper.raise | value | 6 | $3,000 | 5:25 | random |
| 72:34 | carry.hopper | friction | 4 | $3,000 | 216:41 | best |
| 74:46 | crew.bots | unlock | 1 | $12,000 | 25:11 | gate |
| 75:59 | crew.antRange | convenience | 3 | $5,000 | 23:13 | best |
| 78:36 | paper.cert | cert | 4 | $15,000 | gate | gate |
| 79:33 | vac.range | convenience | 1 | $8,000 | 31:35 | random |
| 80:19 | vac.suction | rate | 1 | $8,000 | 14:52 | best |
| 81:08 | legs.skates | friction | 4 | $8,000 | 5257:55 | random |
| 82:03 | crew.antRate | rate | 6 | $8,000 | 16:04 | best |
| 82:38 | paper.tileBonus | value | 5 | $8,000 | 18:36 | random |
| 83:34 | vac.cone | convenience | 1 | $8,000 | 28:49 | best |
| 84:26 | paper.premium | value | 2 | $500 | no gain measured | random |
| 84:26 | tweezers.multi | rate | 1 | $3,000 | no gain measured | random |
| 84:56 | carry.hopper | friction | 5 | $10,000 | 501:16 | random |
| 85:32 | carry.hookupRange | convenience | 2 | $8,000 | 50:20 | best |
| 86:21 | vac.suction | rate | 2 | $10,000 | 13:03 | random |
| 87:17 | vac.range | convenience | 2 | $10,000 | 21:59 | best |
| 88:12 | legs.permits | convenience | 6 | $10,000 | 430:09 | random |
| 89:13 | crew.colonies | rate | 7 | $10,000 | 22:24 | best |
| 90:17 | legs.zipline | convenience | 1 | $10,000 | 48:13 | best |
| 91:30 | paper.raise | value | 7 | $12,000 | 10:25 | best |
| 92:26 | crew.fleet | rate | 1 | $12,000 | 11:48 | best |
| 93:30 | paper.cert | cert | 5 | $40,000 | gate | gate |
| 94:08 | crew.antRange | convenience | 4 | $12,000 | 9:09 | best |
| 94:52 | vac.range | convenience | 3 | $12,000 | 21:22 | best |
| 95:29 | vac.cone | convenience | 2 | $12,000 | 26:57 | best |
| 96:15 | vac.suction | rate | 3 | $15,000 | 21:10 | best |
| 96:46 | crew.fleet | rate | 2 | $15,000 | 23:27 | best |
| 97:30 | crew.botSpeed | rate | 1 | $15,000 | 41:30 | best |
| 99:17 | crew.posts | unlock | 1 | $60,000 | 33:20 | gate |
| 100:03 | crew.botWidth | rate | 1 | $15,000 | 17:36 | best |
| 100:33 | carry.hookupRange | convenience | 3 | $15,000 | 44:42 | best |
| 101:04 | crew.fleet | rate | 3 | $20,000 | 10:09 | best |
| 101:43 | paper.zoneBonus | value | 3 | $20,000 | 12:34 | best |
| 102:21 | crew.botWidth | rate | 2 | $20,000 | 14:51 | best |
| 102:51 | vac.suction | rate | 4 | $20,000 | 15:40 | best |
| 102:51 | paper.premium | value | 3 | $4,000 | no gain measured | random |
| 103:32 | crew.botSpeed | rate | 2 | $25,000 | 10:56 | best |
| 104:09 | vac.cone | convenience | 3 | $25,000 | 33:44 | best |
| 104:43 | vac.suction | rate | 5 | $30,000 | 10:19 | best |
| 105:30 | vac.range | convenience | 4 | $40,000 | 34:12 | best |
| 106:22 | carry.hookupRange | convenience | 4 | $40,000 | 72:16 | best |
| 108:43 | ride.unlock | unlock | 1 | $120,000 | 7:21 | gate |
| 109:57 | vac.suction | rate | 6 | $45,000 | 20:20 | best |
| 111:04 | crew.fleet | rate | 4 | $50,000 | 19:39 | best |
| 111:54 | crew.antRange | convenience | 5 | $50,000 | 19:22 | best |
| 112:44 | crew.botWidth | rate | 3 | $50,000 | 23:53 | best |
| 113:47 | legs.permits | convenience | 7 | $50,000 | 1264:11 | best |
| 114:38 | crew.postRadius | convenience | 1 | $60,000 | 18:40 | best |
| 115:41 | crew.postCount | rate | 1 | $60,000 | 38:34 | best |
| 116:51 | carry.hookupRange | convenience | 5 | $80,000 | 110:44 | best |
| 118:26 | paper.raise | value | 8 | $100,000 | 14:32 | best |
| 119:33 | paper.premium | value | 4 | $15,000 | no gain measured | random |
| 119:33 | vac.cone | convenience | 4 | $60,000 | 8040:21 | best |
| 120:36 | crew.postRadius | convenience | 2 | $100,000 | 24:20 | best |

Median gap between purchases: 31 s in the first 30 minutes, 46 s after. Median payback of rate and value levels: 12:19.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house first.brush | 3:21 | 2:42 |
| steady house first.tile | 2:50 | 2:32 |
| steady house buys.10 | 19 | 21 |
| steady house buys.30 | 48 | 50 |
| steady house first.inlet | 19:26 | 17:55 |
| steady house first.cert2 | 19:43 | 18:14 |
| steady house first.crew | 21:46 | 20:16 |
| steady house share.0:30 | 0.128% | 0.147% |
| steady house share.1:00 | 0.705% | 0.747% |
| steady house player.share | 59.6% (from 32 min) | 58.6% (from 92 min) |
| steady house cadence.0-30 | 33 s | 31 s |
| steady house cadence.max | 2:16 | 2:37 |
| steady house novelty.median | 7:04 | 5:47 |
| steady house novelty.max | 11:17 | 13:17 |
| steady house payback.min | 99.9 s | 34.0 s |
| steady house payback.start | 0-30 min: 10:57; 30-60 min: 20:33; 60-90 min: 22:59 | 77.3 s |
| steady house payback.outliers | 15 of 76 | 0 of 68 |
| steady house tool.ahead | "brush 4.48x, scraper 1.59x" | brush 5.50x, scraper 1.66x, vac 1.46x, Glazier 1.58x |
| steady house removal.rising | 4.6 < 19.8 < 42.6 < 63.1 < 92.1 < 147.0 /s | 5.6 < 24.2 < 47.1 < 66.4 < 101.1 < 146.5 < 265.4 < 394.8 < 519.5 < 594.4 < 870.7 < 1198.4 /s |
| steady 11 first.brush | 3:22 | 2:34 |
| steady 11 first.tile | 2:57 | 2:29 |
| steady 11 buys.10 | 20 | 22 |
| steady 11 buys.30 | 49 | 50 |
| steady 11 first.inlet | 19:04 | 18:04 |
| steady 11 first.cert2 | 19:16 | 18:20 |
| steady 11 first.crew | 21:32 | 20:23 |
| steady 11 share.0:30 | 0.131% | 0.146% |
| steady 11 share.1:00 | 0.805% | 0.849% |
| steady 11 player.share | 61.2% (from 31 min) | 58.5% (from 92 min) |
| steady 11 cadence.0-30 | 35 s | 32 s |
| steady 11 cadence.30+ | 42 s | 44 s |
| steady 11 cadence.max | 2:49 | 3:17 |
| steady 11 novelty.median | 6:15 | 4:36 |
| steady 11 novelty.max | 10:16 | 12:51 |
| steady 11 payback.min | 99.9 s | 93.8 s |
| steady 11 payback.start | 0-30 min: 8:56; 30-60 min: 18:18; 60-90 min: 23:43 | 100.1 s |
| steady 11 payback.outliers | 15 of 77 | 0 of 69 |
| steady 11 tool.ahead | "brush 5.01x, scraper 1.94x" | brush 4.88x, scraper 2.50x, vac 1.44x, Glazier 1.36x |
| steady 11 removal.rising | 4.8 < 20.2 < 43.8 < 64.8 < 109.6 < 178.2 /s | 5.3 < 24.5 < 46.7 < 66.7 < 123.2 < 178.2 < 289.6 < 436.7 < 542.0 < 617.9 < 959.4 < 1225.8 /s |
| steady 22 first.brush | 3:45 | 3:06 |
| steady 22 first.tile | 3:04 | 2:37 |
| steady 22 buys.10 | 19 | 21 |
| steady 22 buys.30 | 48 | 50 |
| steady 22 first.inlet | 19:53 | 17:52 |
| steady 22 first.cert2 | 20:06 | 18:07 |
| steady 22 first.crew | 21:56 | 20:10 |
| steady 22 share.0:30 | 0.121% | 0.147% |
| steady 22 share.1:00 | 0.757% | 0.857% |
| steady 22 player.share | 62.1% (from 31 min) | 56.3% (from 92 min) |
| steady 22 cadence.0-30 | 35 s | 33 s |
| steady 22 cadence.30+ | 44 s | 45 s |
| steady 22 cadence.max | 2:34 | 2:23 |
| steady 22 novelty.median | 6:59 | 5:12 |
| steady 22 novelty.max | 11:32 | 15:03 |
| steady 22 payback.min | 2:39 | 101.5 s |
| steady 22 payback.start | 0-30 min: 8:45; 30-60 min: 15:12; 60-90 min: 41:54 | 108.2 s |
| steady 22 payback.outliers | 14 of 77 | 0 of 70 |
| steady 22 tool.ahead | "brush 4.80x, scraper 1.79x" | brush 4.47x, scraper 1.84x, vac 1.34x, Glazier 1.30x |
| steady 22 removal.rising | 4.2 < 19.5 < 39.5 < 61.6 < 102.0 < 169.6 /s | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 184.2 < 295.4 < 461.0 < 516.4 < 622.6 < 1034.7 < 1187.4 /s |
| steady 33 first.brush | 3:50 | 2:33 |
| steady 33 first.tile | 3:05 | 2:29 |
| steady 33 buys.10 | 20 | 22 |
| steady 33 buys.30 | 48 | 49 |
| steady 33 first.inlet | 19:24 | 18:33 |
| steady 33 first.cert2 | 19:44 | 18:44 |
| steady 33 first.crew | 21:52 | 20:46 |
| steady 33 share.0:30 | 0.126% | 0.140% |
| steady 33 share.1:00 | 0.790% | 0.815% |
| steady 33 player.share | 61.5% (from 31 min) | 56.3% (from 91 min) |
| steady 33 cadence.30+ | 45 s | 46 s |
| steady 33 cadence.max | 2:49 | 2:47 |
| steady 33 novelty.median | 6:47 | 5:23 |
| steady 33 novelty.max | 11:35 | 12:46 |
| steady 33 payback.min | 99.9 s | 93.8 s |
| steady 33 payback.start | 0-30 min: 10:19; 30-60 min: 17:52; 60-90 min: n/a | 97.3 s |
| steady 33 payback.outliers | 13 of 76 | 0 of 68 |
| steady 33 tool.ahead | "brush 4.93x, scraper 1.42x" | brush 4.85x, scraper 1.61x, vac 1.76x, Glazier 1.06x |
| steady 33 removal.rising | 4.4 < 19.8 < 41.6 < 62.1 < 100.6 < 185.0 /s | 5.3 < 21.9 < 46.0 < 65.2 < 114.5 < 174.1 < 253.0 < 434.1 < 511.8 < 620.6 < 920.0 < 1159.4 /s |
| steady 44 first.brush | 3:22 | 2:34 |
| steady 44 first.tile | 2:57 | 2:29 |
| steady 44 buys.10 | 20 | 21 |
| steady 44 buys.30 | 49 | 50 |
| steady 44 first.inlet | 19:10 | 17:54 |
| steady 44 first.cert2 | 19:19 | 18:17 |
| steady 44 first.crew | 21:07 | 20:22 |
| steady 44 share.0:30 | 0.132% | 0.145% |
| steady 44 share.1:00 | 0.761% | 0.814% |
| steady 44 player.share | 61.7% (from 32 min) | 58.1% (from 92 min) |
| steady 44 cadence.0-30 | 34 s | 32 s |
| steady 44 cadence.30+ | 44 s | 45 s |
| steady 44 cadence.max | 2:13 | 2:47 |
| steady 44 novelty.median | 6:17 | 4:29 |
| steady 44 novelty.max | 15:56 | 12:16 |
| steady 44 payback.min | 99.9 s | 93.8 s |
| steady 44 payback.start | 0-30 min: 10:12; 30-60 min: 16:06; 60-90 min: n/a | 106.4 s |
| steady 44 payback.outliers | 15 of 76 | 0 of 68 |
| steady 44 tool.ahead | "brush 4.83x, scraper 1.17x" | brush 4.78x, scraper 1.54x, vac 1.57x, Glazier 1.28x |
| steady 44 removal.rising | 4.7 < 21.4 < 43.2 < 66.7 < 107.3 < 155.3 /s | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 162.5 < 287.1 < 426.3 < 529.8 < 582.5 < 760.9 < 1251.7 /s |
| expert house share.0:30 | 0.227% | 0.264% |
| expert house share.1:00 | 1.040% | 1.644% |
| expert 11 share.0:30 | 0.226% | 0.269% |
| expert 11 share.1:00 | 1.065% | 1.660% |
| expert 22 share.0:30 | 0.219% | 0.276% |
| expert 22 share.1:00 | 1.074% | 1.653% |
| expert 33 share.0:30 | 0.224% | 0.278% |
| expert 33 share.1:00 | 1.072% | 1.862% |
| expert 44 share.0:30 | 0.221% | 0.271% |
| expert 44 share.1:00 | 1.062% | 1.841% |
| casual house share.0:30 | 0.033% | 0.042% |
| casual house share.1:00 | 0.212% | 0.238% |
| casual 11 share.0:30 | 0.033% | 0.042% |
| casual 11 share.1:00 | 0.215% | 0.239% |
| casual 22 share.0:30 | 0.033% | 0.041% |
| casual 22 share.1:00 | 0.214% | 0.240% |
| casual 33 share.0:30 | 0.033% | 0.042% |
| casual 33 share.1:00 | 0.208% | 0.233% |
| casual 44 share.0:30 | 0.033% | 0.041% |
| casual 44 share.1:00 | 0.207% | 0.231% |
| steady house share.2:00 | (new) | 8.087% |
| steady house payback.rise | (new) | 0-30: 6:11; 30-60: 16:51; 60-90: 15:23; 90-120: 15:40 |
| steady house payback.later | (new) | 7 bought |
| steady 11 share.2:00 | (new) | 8.625% |
| steady 11 payback.rise | (new) | 0-30: 6:59; 30-60: 15:13; 60-90: 15:59; 90-120: 16:41 |
| steady 11 payback.later | (new) | 9 bought |
| steady 22 share.2:00 | (new) | 8.721% |
| steady 22 payback.rise | (new) | 0-30: 6:30; 30-60: 16:18; 60-90: 16:39; 90-120: 15:46 |
| steady 22 payback.later | (new) | 9 bought |
| steady 33 share.2:00 | (new) | 8.262% |
| steady 33 payback.rise | (new) | 0-30: 5:56; 30-60: 13:26; 60-90: 16:39; 90-120: 16:12 |
| steady 33 payback.later | (new) | 8 bought |
| steady 44 share.2:00 | (new) | 8.144% |
| steady 44 payback.rise | (new) | 0-30: 7:34; 30-60: 14:53; 60-90: 16:08; 90-120: 19:03 |
| steady 44 payback.later | (new) | 10 bought |
| best house share.2:00 vs reference | (new) | 0.82x |
| best 11 share.2:00 vs reference | (new) | 0.79x |
| best 22 share.2:00 vs reference | (new) | 0.79x |
| best 33 share.2:00 vs reference | (new) | 0.78x |
| best 44 share.2:00 vs reference | (new) | 0.88x |
| cheapest house share.2:00 vs reference | (new) | 0.63x |
| cheapest 11 share.2:00 vs reference | (new) | 0.59x |
| cheapest 22 share.2:00 vs reference | (new) | 0.59x |
| cheapest 33 share.2:00 vs reference | (new) | 0.62x |
| cheapest 44 share.2:00 vs reference | (new) | 0.62x |
| random house share.2:00 vs reference | (new) | 0.67x |
| random 11 share.2:00 vs reference | (new) | 0.59x |
| random 22 share.2:00 vs reference | (new) | 0.56x |
| random 33 share.2:00 vs reference | (new) | 0.64x |
| random 44 share.2:00 vs reference | (new) | 0.62x |
| saver house share.2:00 vs reference | (new) | 1.05x |
| saver 11 share.2:00 vs reference | (new) | 0.98x |
| saver 22 share.2:00 vs reference | (new) | 0.97x |
| saver 33 share.2:00 vs reference | (new) | 1.03x |
| saver 44 share.2:00 vs reference | (new) | 1.01x |
| rusher house share.2:00 vs reference | (new) | 0.98x |
| rusher 11 share.2:00 vs reference | (new) | 0.95x |
| rusher 22 share.2:00 vs reference | (new) | 0.81x |
| rusher 33 share.2:00 vs reference | (new) | 0.93x |
| rusher 44 share.2:00 vs reference | (new) | 1.02x |
| nocrew house share.2:00 vs reference | (new) | 0.68x |
| nocrew 11 share.2:00 vs reference | (new) | 0.62x |
| nocrew 22 share.2:00 vs reference | (new) | 0.56x |
| nocrew 33 share.2:00 vs reference | (new) | 0.56x |
| nocrew 44 share.2:00 vs reference | (new) | 0.54x |
| manager house share.2:00 vs reference | (new) | 0.25x |
| manager 11 share.2:00 vs reference | (new) | 0.27x |
| manager 22 share.2:00 vs reference | (new) | 0.23x |
| manager 33 share.2:00 vs reference | (new) | 0.25x |
| manager 44 share.2:00 vs reference | (new) | 0.24x |
