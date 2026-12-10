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
| share removed at 1:00 between 0.6% and 1.6% | 0.764% | 0.852% | 0.883% | 0.824% | 0.842% | met |
| share removed at 2:00 between 4% and 10% | 6.882% | 7.107% | 7.204% | 7.521% | 7.572% | met |
| player's own work at least 40% of removal in every 30-minute window | 60.0% (from 92 min) | 60.9% (from 30 min) | 61.7% (from 92 min) | 61.8% (from 90 min) | 60.8% (from 90 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 31 s | 32 s | 33 s | 34 s | 32 s | met |
| median gap between purchases 90 s or less from 0:30 | 50 s | 48 s | 47 s | 49 s | 48 s | met |
| no gap between purchases longer than 4 minutes | 2:54 | 2:53 | 2:41 | 2:55 | 2:40 | met |
| something new: median gap 8 minutes or less *(reported)* | 6:08 | 5:00 | 6:12 | 5:35 | 4:52 | met |
| something new: no gap longer than 15 minutes *(reported)* | 12:41 | 16:25 | 16:52 | 12:58 | 12:28 | not met (reported) |
| no payback under 20 s at purchase | 34.0 s | 93.8 s | 101.5 s | 93.8 s | 93.8 s | met |
| median payback a minute or two at the start (first 5 minutes) | 77.3 s | 100.1 s | 108.2 s | 97.3 s | 106.4 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:11; 30-60: 16:10; 60-90: 15:08; 90-120: 17:22 | 0-30: 6:59; 30-60: 14:50; 60-90: 16:39; 90-120: 18:52 | 0-30: 6:30; 30-60: 16:18; 60-90: 14:41; 90-120: 19:24 | 0-30: 5:56; 30-60: 15:08; 60-90: 13:27; 90-120: 17:08 | 0-30: 7:34; 30-60: 15:14; 60-90: 15:10; 90-120: 16:17 | met |
| no level over 3x the median payback of its half hour | 0 of 66 | 0 of 66 | 0 of 66 | 0 of 66 | 0 of 67 | met |
| levels whose purpose comes later are not judged yet (colour orders (tickets), M4) *(reported)* | 6 bought | 9 bought | 10 bought | 4 bought | 10 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 5.50x, scraper 1.66x, vac 1.17x | brush 4.88x, scraper 2.50x, vac 1.25x | brush 4.47x, scraper 1.84x, vac 1.24x | brush 4.85x, scraper 1.61x, vac 1.37x | brush 4.78x, scraper 1.54x, vac 1.36x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 5.6 < 24.2 < 47.1 < 66.4 < 101.1 < 155.5 < 249.8 < 334.2 < 430.2 < 513.3 < 638.8 < 1037.2 /s | 5.3 < 24.5 < 46.7 < 66.7 < 123.2 < 179.6 < 273.0 < 362.3 < 492.2 < 508.6 < 677.3 < 962.0 /s | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 197.5 < 272.8 < 372.7 < 496.2 < 518.6 < 676.7 < 973.1 /s | 5.3 < 21.9 < 46.0 < 65.2 < 114.5 < 178.8 < 254.5 < 364.2 < 499.6 < 548.4 < 756.7 < 1082.8 /s | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 177.3 < 271.0 < 398.1 < 478.4 < 535.7 < 717.6 < 1123.3 /s | met |

Why some bands are reported but not gated yet:

- Novelty: the beats from tickets, milestones and finds arrive in M4. (Purchase cadence is gated over the horizon of the run.)
- Payback is gated (D93, D107, D108) except for levels whose purpose comes later (tools/balance/design.ts, `LATER_PURPOSE`), which are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 2:42 | 2:32 | 18:14 | 20:16 | 41:12 | 21 / 50 | 0.147% | 0.764% | 60.0% |
| steady | 11 | 2:34 | 2:29 | 18:20 | 20:23 | 41:12 | 22 / 50 | 0.146% | 0.852% | 60.9% |
| steady | 22 | 3:06 | 2:37 | 18:07 | 20:10 | 40:05 | 21 / 50 | 0.147% | 0.883% | 61.7% |
| steady | 33 | 2:33 | 2:29 | 18:44 | 20:46 | 39:51 | 22 / 49 | 0.140% | 0.824% | 61.8% |
| steady | 44 | 2:34 | 2:29 | 18:17 | 20:22 | 38:07 | 21 / 50 | 0.145% | 0.842% | 60.8% |
| expert | house | 1:33 | 1:56 | 9:57 | 14:54 | 36:26 | 26 / 54 | 0.264% | 1.717% | 55.5% |
| expert | 11 | 1:33 | 1:48 | 10:14 | 14:44 | 34:41 | 25 / 55 | 0.269% | 1.748% | 52.8% |
| expert | 22 | 1:33 | 1:56 | 10:16 | 14:47 | 36:05 | 25 / 56 | 0.276% | 1.703% | 55.9% |
| expert | 33 | 1:33 | 1:48 | 10:13 | 14:48 | 35:12 | 25 / 55 | 0.278% | 1.722% | 54.8% |
| expert | 44 | 1:33 | 1:56 | 10:24 | 14:57 | 35:26 | 25 / 56 | 0.271% | 1.653% | 53.7% |
| casual | house | 7:42 | 4:51 | 39:51 | 43:24 | 60:47 | 13 / 36 | 0.042% | 0.238% | 55.0% |
| casual | 11 | 7:42 | 4:51 | 39:29 | 42:59 | 60:45 | 13 / 36 | 0.042% | 0.239% | 56.3% |
| casual | 22 | 7:42 | 4:51 | 39:39 | 43:15 | 60:39 | 13 / 36 | 0.041% | 0.240% | 55.8% |
| casual | 33 | 7:42 | 4:52 | 39:48 | 43:23 | 61:19 | 13 / 36 | 0.042% | 0.233% | 53.6% |
| casual | 44 | 7:42 | 4:51 | 39:45 | 43:21 | 61:42 | 13 / 36 | 0.041% | 0.231% | 54.5% |

## Policy matrix (to 2:00)

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.

| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | 15.97% (14.75% to 16.89%) | 2.22x (1.95x to 2.45x) | 0.80x (0.77x to 0.81x) | 0.78x (0.76x to 0.81x) | 2.26x (1.95x to 2.48x) | pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time) | met |
| Casual | 1.73% (1.72% to 1.74%) | 0.24x (0.23x to 0.25x) | 1.60x (1.55x to 1.62x) | -; over 1.02x on 5 | 0.24x (0.22x to 0.24x) | pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00) | not met (reported) |
| Best payback | 5.49% (5.16% to 5.62%) | 0.76x (0.68x to 0.79x) | 1.03x (1.00x to 1.04x) | -; over 1.02x on 5 | 0.74x (0.65x to 0.77x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Cheapest first | 4.48% (4.42% to 4.79%) | 0.62x (0.58x to 0.65x) | 1.10x (1.07x to 1.10x) | -; over 1.02x on 5 | 0.61x (0.56x to 0.63x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Random purchases | 4.52% (4.29% to 4.62%) | 0.61x (0.57x to 0.66x) | 1.09x (1.07x to 1.15x) | -; over 1.02x on 5 | 0.59x (0.55x to 0.64x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Saver (hoards for the next tool) | 6.62% (6.37% to 6.70%) | 0.92x (0.88x to 0.94x) | 1.04x (1.00x to 1.07x) | -; over 1.02x on 5 | 0.92x (0.88x to 0.95x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Far-zone rusher | 6.95% (6.90% to 7.41%) | 0.98x (0.92x to 1.03x) | 1.00x (0.96x to 1.02x) | 1.01x (0.99x to 1.01x); over 1.02x on 1 | 0.96x (0.91x to 1.01x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| No crew | 4.49% (4.12% to 5.02%) | 0.62x (0.55x to 0.71x) | 1.15x (1.05x to 1.19x) | -; over 1.02x on 5 | 0.60x (0.53x to 0.71x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Crew manager (no hand tools after 1:00) | 2.09% (1.90% to 2.31%) | 0.29x (0.25x to 0.32x) | 1.07x (0.98x to 1.13x) | -; over 1.02x on 5 | 0.20x (0.17x to 0.24x) | removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long) | met |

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
| 55 | 0.599% | 83.6 | 55.1 | 665.16 | $9,721 | scraper | 5000 | 3 | 4 | 6 |
| 60 | 0.764% | 100.4 | 71.8 | 971.09 | $14,576 | scraper | 5000 | 3 | 4 | 6 |
| 65 | 0.980% | 159.3 | 67.3 | 1605.34 | $22,603 | scraper | 7000 | 4 | 4 | 6 |
| 70 | 1.241% | 181.7 | 91.4 | 3459.78 | $39,902 | scraper | 7000 | 4 | 4 | 7 |
| 75 | 1.525% | 192.0 | 105.8 | 4102.09 | $60,412 | scraper | 7000 | 4 | 5 | 7 |
| 80 | 1.879% | 270.7 | 99.8 | 4995.43 | $85,389 | 3 | 10000 | 4 | 5 | 7 |
| 85 | 2.257% | 277.6 | 117.8 | 5300.87 | $111,894 | 3 | 10000 | 4 | 5 | 7 |
| 90 | 2.701% | 306.8 | 158.3 | 9534.18 | $159,565 | 3 | 10000 | 5 | 5 | 8 |
| 95 | 3.189% | 322.7 | 188.2 | 18943.94 | $254,284 | 3 | 14000 | 6 | 5 | 8 |
| 100 | 3.681% | 336.1 | 179.5 | 21532.98 | $361,949 | 3 | 14000 | 6 | 6 | 8 |
| 105 | 4.282% | 438.3 | 190.6 | 26058.31 | $492,241 | 3 | 14000 | 6 | 6 | 8 |
| 110 | 4.901% | 387.0 | 261.6 | 32600.26 | $655,242 | 3 | 14000 | 6 | 7 | 8 |
| 115 | 5.744% | 519.6 | 363.4 | 42876.00 | $869,622 | 3 | 14000 | 6 | 7 | 8 |
| 120 | 6.882% | 670.2 | 521.1 | 58626.49 | $1,162,755 | 3 | 14000 | 6 | 7 | 8 |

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
- 54:29 system: tube travel
- 62:03 zone 4 certified
- 67:38 zone 3 finished
- 67:38 system: hookup
- 74:29 tool: crumb vac
- 80:48 crew: busbots
- 85:11 zone 5 certified
- 91:53 zone 4 finished
- 92:57 zone 6 certified
- 96:54 system: zipline
- 109:35 crew: suction posts
- 121:31 tool: the Glazier

Gaps: median 6:08, longest 12:41. The beat list grows with tickets, milestones and finds (M4).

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
| 0:55:00 | system.tubePass | system | 0:54:29 |
| 1:01:00 | zone.4 | zone | 1:02:03 |
| 1:10:00 | system.hookup | system | 1:07:38 |
| 1:15:00 | tool.vac | tool | 1:14:29 |
| 1:20:00 | crew.bots | crew | 1:20:48 |
| 1:26:00 | zone.5 | zone | 1:25:11 |
| 1:32:00 | system.zipline | system | 1:36:54 |
| 1:42:00 | zone.6 | zone | 1:32:57 |
| 1:50:00 | crew.posts | crew | 1:49:35 |
| 1:58:00 | tool.ride | tool | 2:01:31 |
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
| 53:49 | crew.colonies | rate | 5 | $600 | 9:57 | best |
| 54:29 | legs.tubePass | convenience | 1 | $600 | 13:33 | best |
| 55:32 | paper.zoneBonus | value | 2 | $600 | 13:33 | best |
| 56:17 | scraper.width | rate | 5 | $600 | 22:03 | random |
| 56:17 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 57:14 | scraper.push | rate | 4 | $600 | 23:39 | best |
| 58:04 | paper.raise | value | 5 | $800 | 8:55 | best |
| 58:52 | tweezers.snap | convenience | 3 | $500 | no gain measured | random |
| 59:22 | crew.antRange | convenience | 2 | $800 | 13:54 | best |
| 60:04 | paper.premium | value | 1 | $250 | no gain measured | random |
| 62:03 | paper.cert | cert | 3 | $3,000 | gate | gate |
| 62:37 | scraper.width | rate | 6 | $1,200 | 14:32 | best |
| 63:08 | paper.tileBonus | value | 4 | $1,000 | 15:43 | best |
| 63:49 | legs.skates | friction | 3 | $1,200 | 523:27 | best |
| 64:59 | carry.hopper | friction | 3 | $2,000 | 217:56 | best |
| 66:10 | crew.antRate | rate | 5 | $2,500 | 12:41 | best |
| 67:38 | carry.hookup | unlock | 1 | $6,000 | 21:20 | gate |
| 68:12 | tweezers.speed | rate | 4 | $2,000 | no gain measured | random |
| 68:12 | paper.premium | value | 2 | $500 | no gain measured | random |
| 68:50 | crew.colonies | rate | 6 | $2,500 | 13:39 | best |
| 69:41 | paper.raise | value | 6 | $3,000 | 8:22 | best |
| 70:36 | legs.permits | convenience | 5 | $4,000 | 112:56 | random |
| 71:42 | legs.walk | friction | 5 | $5,000 | 692:37 | best |
| 74:29 | vac.unlock | unlock | 1 | $12,000 | 9:08 | gate |
| 75:53 | carry.hookupRange | convenience | 1 | $6,000 | 102:51 | best |
| 77:16 | tweezers.multi | rate | 1 | $3,000 | no gain measured | random |
| 77:54 | carry.hopper | friction | 4 | $6,000 | 1427:53 | best |
| 80:48 | crew.bots | unlock | 1 | $15,000 | 33:59 | gate |
| 82:42 | crew.antRange | convenience | 3 | $8,000 | 36:05 | random |
| 85:11 | paper.cert | cert | 4 | $15,000 | gate | gate |
| 86:13 | crew.antRate | rate | 6 | $8,000 | 19:50 | best |
| 87:03 | paper.tileBonus | value | 5 | $8,000 | 23:56 | best |
| 88:05 | crew.colonies | rate | 7 | $10,000 | 25:13 | random |
| 89:09 | carry.hookupRange | convenience | 2 | $10,000 | 92:39 | best |
| 89:52 | paper.premium | value | 3 | $4,000 | no gain measured | random |
| 90:22 | carry.hopper | friction | 5 | $10,000 | 1029:55 | random |
| 91:08 | legs.skates | friction | 4 | $10,000 | 3089:28 | best |
| 92:57 | paper.cert | cert | 5 | $40,000 | gate | gate |
| 93:33 | vac.cone | convenience | 1 | $12,000 | 15:58 | random |
| 94:08 | paper.raise | value | 7 | $12,000 | 6:34 | best |
| 94:45 | vac.range | convenience | 1 | $12,000 | 18:10 | random |
| 95:16 | vac.suction | rate | 1 | $12,000 | 9:06 | best |
| 95:48 | tweezers.snap | convenience | 4 | $8,000 | no gain measured | random |
| 96:19 | vac.suction | rate | 2 | $15,000 | 12:25 | best |
| 96:54 | legs.zipline | convenience | 1 | $12,000 | 26:57 | best |
| 97:44 | legs.permits | convenience | 6 | $12,000 | 441:36 | best |
| 98:26 | crew.antRange | convenience | 4 | $15,000 | 16:00 | best |
| 98:56 | vac.range | convenience | 2 | $15,000 | 20:13 | best |
| 99:36 | vac.cone | convenience | 2 | $15,000 | 21:55 | best |
| 100:14 | carry.hookupRange | convenience | 3 | $15,000 | 41:47 | best |
| 100:56 | vac.suction | rate | 3 | $20,000 | 13:51 | best |
| 101:52 | paper.zoneBonus | value | 3 | $20,000 | 14:30 | best |
| 102:27 | vac.range | convenience | 3 | $20,000 | 18:42 | best |
| 103:08 | crew.fleet | rate | 1 | $20,000 | 23:25 | best |
| 104:06 | vac.cone | convenience | 3 | $20,000 | 27:27 | best |
| 105:03 | vac.suction | rate | 4 | $25,000 | 21:59 | best |
| 105:33 | crew.fleet | rate | 2 | $25,000 | 18:51 | best |
| 106:30 | crew.botSpeed | rate | 1 | $25,000 | 38:01 | best |
| 107:18 | crew.botWidth | rate | 1 | $25,000 | 34:58 | best |
| 109:35 | crew.posts | unlock | 1 | $80,000 | 44:27 | gate |
| 110:40 | crew.botSpeed | rate | 2 | $30,000 | 18:39 | random |
| 111:32 | crew.fleet | rate | 3 | $30,000 | 13:27 | best |
| 112:28 | vac.suction | rate | 5 | $30,000 | 17:22 | best |
| 113:03 | crew.botWidth | rate | 2 | $30,000 | 22:13 | best |
| 114:03 | vac.suction | rate | 6 | $50,000 | 11:11 | best |
| 114:55 | crew.fleet | rate | 4 | $50,000 | 15:22 | best |
| 115:46 | crew.botWidth | rate | 3 | $50,000 | 19:32 | best |
| 116:51 | vac.range | convenience | 4 | $50,000 | 45:24 | best |
| 117:49 | carry.hookupRange | convenience | 4 | $60,000 | 125:26 | best |
| 118:48 | legs.permits | convenience | 7 | $60,000 | 3184:01 | best |
| 121:31 | ride.unlock | unlock | 1 | $150,000 | 25:43 | gate |

Median gap between purchases: 31 s in the first 30 minutes, 50 s after. Median payback of rate and value levels: 12:33.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house share.1:00 | 0.747% | 0.764% |
| steady house share.2:00 | 8.043% | 6.882% |
| steady house player.share | 60.1% (from 30 min) | 60.0% (from 92 min) |
| steady house cadence.30+ | 46 s | 50 s |
| steady house cadence.max | 2:36 | 2:54 |
| steady house novelty.median | 5:50 | 6:08 |
| steady house novelty.max | 13:09 | 12:41 |
| steady house payback.rise | 0-30: 6:11; 30-60: 16:51; 60-90: 15:23; 90-120: 17:32 | 0-30: 6:11; 30-60: 16:10; 60-90: 15:08; 90-120: 17:22 |
| steady house payback.outliers | 0 of 69 | 0 of 66 |
| steady house payback.later | 7 bought | 6 bought |
| steady house tool.ahead | "brush 5.50x, scraper 1.66x, vac 1.46x, Glazier 1.54x" | brush 5.50x, scraper 1.66x, vac 1.17x |
| steady house removal.rising | 5.6 < 24.2 < 47.1 < 66.4 < 101.1 < 146.5 < 265.4 < 395.0 < 520.2 < 569.8 < 779.4 < 1290.7 /s | 5.6 < 24.2 < 47.1 < 66.4 < 101.1 < 155.5 < 249.8 < 334.2 < 430.2 < 513.3 < 638.8 < 1037.2 /s |
| steady 11 share.1:00 | 0.849% | 0.852% |
| steady 11 share.2:00 | 8.487% | 7.107% |
| steady 11 player.share | 56.6% (from 92 min) | 60.9% (from 30 min) |
| steady 11 cadence.30+ | 44 s | 48 s |
| steady 11 cadence.max | 2:39 | 2:53 |
| steady 11 novelty.median | 5:13 | 5:00 |
| steady 11 novelty.max | 11:47 | 16:25 |
| steady 11 payback.rise | 0-30: 6:59; 30-60: 15:13; 60-90: 16:18; 90-120: 15:11 | 0-30: 6:59; 30-60: 14:50; 60-90: 16:39; 90-120: 18:52 |
| steady 11 payback.outliers | 0 of 70 | 0 of 66 |
| steady 11 tool.ahead | "brush 4.88x, scraper 2.50x, vac 1.44x, Glazier 1.21x" | brush 4.88x, scraper 2.50x, vac 1.25x |
| steady 11 removal.rising | 5.3 < 24.5 < 46.7 < 66.7 < 123.2 < 178.2 < 289.6 < 427.5 < 542.8 < 584.2 < 915.3 < 1239.8 /s | 5.3 < 24.5 < 46.7 < 66.7 < 123.2 < 179.6 < 273.0 < 362.3 < 492.2 < 508.6 < 677.3 < 962.0 /s |
| steady 22 share.1:00 | 0.857% | 0.883% |
| steady 22 share.2:00 | 8.505% | 7.204% |
| steady 22 player.share | 56.8% (from 92 min) | 61.7% (from 92 min) |
| steady 22 cadence.30+ | 44 s | 47 s |
| steady 22 cadence.max | 2:23 | 2:41 |
| steady 22 novelty.median | 4:57 | 6:12 |
| steady 22 novelty.max | 13:03 | 16:52 |
| steady 22 payback.rise | 0-30: 6:30; 30-60: 16:18; 60-90: 17:03; 90-120: 16:58 | 0-30: 6:30; 30-60: 16:18; 60-90: 14:41; 90-120: 19:24 |
| steady 22 payback.outliers | 0 of 70 | 0 of 66 |
| steady 22 tool.ahead | "brush 4.47x, scraper 1.84x, vac 1.34x, Glazier 1.31x" | brush 4.47x, scraper 1.84x, vac 1.24x |
| steady 22 removal.rising | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 184.2 < 295.4 < 459.9 < 519.8 < 618.4 < 890.8 < 1220.2 /s | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 197.5 < 272.8 < 372.7 < 496.2 < 518.6 < 676.7 < 973.1 /s |
| steady 33 share.1:00 | 0.815% | 0.824% |
| steady 33 share.2:00 | 8.384% | 7.521% |
| steady 33 player.share | 58.3% (from 86 min) | 61.8% (from 90 min) |
| steady 33 cadence.30+ | 47 s | 49 s |
| steady 33 cadence.max | 2:47 | 2:55 |
| steady 33 novelty.max | 12:39 | 12:58 |
| steady 33 payback.rise | 0-30: 5:56; 30-60: 13:26; 60-90: 16:53; 90-120: 17:08 | 0-30: 5:56; 30-60: 15:08; 60-90: 13:27; 90-120: 17:08 |
| steady 33 payback.outliers | 0 of 69 | 0 of 66 |
| steady 33 payback.later | 9 bought | 4 bought |
| steady 33 tool.ahead | "brush 4.85x, scraper 1.61x, vac 1.76x, Glazier 1.01x" | brush 4.85x, scraper 1.61x, vac 1.37x |
| steady 33 removal.rising | 5.3 < 21.9 < 46.0 < 65.2 < 114.5 < 174.1 < 253.0 < 434.0 < 523.2 < 602.4 < 890.8 < 1259.5 /s | 5.3 < 21.9 < 46.0 < 65.2 < 114.5 < 178.8 < 254.5 < 364.2 < 499.6 < 548.4 < 756.7 < 1082.8 /s |
| steady 44 share.1:00 | 0.814% | 0.842% |
| steady 44 share.2:00 | 8.096% | 7.572% |
| steady 44 player.share | 58.9% (from 84 min) | 60.8% (from 90 min) |
| steady 44 cadence.30+ | 44 s | 48 s |
| steady 44 cadence.max | 2:48 | 2:40 |
| steady 44 novelty.median | 4:29 | 4:52 |
| steady 44 novelty.max | 12:34 | 12:28 |
| steady 44 payback.rise | 0-30: 7:34; 30-60: 14:53; 60-90: 16:01; 90-120: 18:29 | 0-30: 7:34; 30-60: 15:14; 60-90: 15:10; 90-120: 16:17 |
| steady 44 payback.outliers | 0 of 68 | 0 of 67 |
| steady 44 payback.later | 11 bought | 10 bought |
| steady 44 tool.ahead | "brush 4.78x, scraper 1.54x, vac 1.57x, Glazier 1.20x" | brush 4.78x, scraper 1.54x, vac 1.36x |
| steady 44 removal.rising | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 162.5 < 287.1 < 425.4 < 528.6 < 580.6 < 837.3 < 1154.2 /s | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 177.3 < 271.0 < 398.1 < 478.4 < 535.7 < 717.6 < 1123.3 /s |
| expert house share.1:00 | 1.644% | 1.717% |
| expert 11 share.1:00 | 1.660% | 1.748% |
| expert 22 share.1:00 | 1.653% | 1.703% |
| expert 33 share.1:00 | 1.862% | 1.722% |
| expert 44 share.1:00 | 1.841% | 1.653% |
| best house share.2:00 vs reference | 0.84x | 0.77x |
| best 11 share.2:00 vs reference | 0.81x | 0.79x |
| best 22 share.2:00 vs reference | 0.81x | 0.76x |
| best 33 share.2:00 vs reference | 0.80x | 0.73x |
| best 44 share.2:00 vs reference | 0.87x | 0.68x |
| cheapest house share.2:00 vs reference | 0.64x | 0.65x |
| cheapest 11 share.2:00 vs reference | 0.60x | 0.62x |
| cheapest 22 share.2:00 vs reference | 0.60x | 0.62x |
| cheapest 33 share.2:00 vs reference | 0.60x | 0.64x |
| cheapest 44 share.2:00 vs reference | 0.63x | 0.58x |
| random house share.2:00 vs reference | 0.67x | 0.66x |
| random 11 share.2:00 vs reference | 0.60x | 0.65x |
| random 22 share.2:00 vs reference | 0.57x | 0.59x |
| random 33 share.2:00 vs reference | 0.63x | 0.57x |
| random 44 share.2:00 vs reference | 0.63x | 0.61x |
| saver house share.2:00 vs reference | 1.04x | 0.93x |
| saver 11 share.2:00 vs reference | 0.92x | 0.94x |
| saver 22 share.2:00 vs reference | 0.97x | 0.92x |
| saver 33 share.2:00 vs reference | 1.01x | 0.88x |
| saver 44 share.2:00 vs reference | 1.02x | 0.88x |
| rusher house share.2:00 vs reference | 0.93x | 1.03x |
| rusher 11 share.2:00 vs reference | 0.93x | 0.98x |
| rusher 22 share.2:00 vs reference | 0.85x | 0.96x |
| rusher 44 share.2:00 vs reference | 0.99x | 0.98x |
| nocrew house share.2:00 vs reference | 0.69x | 0.68x |
| nocrew 11 share.2:00 vs reference | 0.63x | 0.71x |
| nocrew 22 share.2:00 vs reference | 0.57x | 0.62x |
| nocrew 44 share.2:00 vs reference | 0.55x | 0.58x |
| manager house share.2:00 vs reference | 0.26x | 0.29x |
| manager 11 share.2:00 vs reference | 0.27x | 0.29x |
| manager 22 share.2:00 vs reference | 0.24x | 0.32x |
| manager 33 share.2:00 vs reference | 0.25x | 0.29x |
| manager 44 share.2:00 vs reference | 0.24x | 0.25x |
