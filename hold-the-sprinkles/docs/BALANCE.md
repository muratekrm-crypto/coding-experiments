# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **14 missed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv` (with the reason for each), `samples.csv` (one row a minute), `policies.csv` (the matrix against the reference), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.

## Reference player (steady), every seed

| Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|
| first sprinkle plucked within 10 s | 1.3 s | 1.3 s | 1.3 s | 1.3 s | 1.3 s | met |
| first sale within 60 s | 11.1 s | 11.1 s | 11.1 s | 11.1 s | 11.1 s | met |
| first purchase within 2 min | 12.1 s | 12.1 s | 12.1 s | 12.1 s | 12.1 s | met |
| the brush within 5 min | 3:00 | 3:16 | 3:11 | 3:18 | 3:16 | met |
| first tile finished within 6 min | 2:32 | 2:40 | 2:40 | 2:43 | 2:41 | met |
| at least 8 purchases by minute 10 | 20 | 20 | 20 | 21 | 21 | met |
| at least 25 purchases by minute 30 | 50 | 50 | 50 | 50 | 49 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:22 | 18:51 | 18:17 | 15:04 | 18:58 | met |
| zone 2 certificate by about minute 20 (22:00) | 19:27 | 19:00 | 20:08 | 18:27 | 19:05 | met |
| first crew placed between minutes 18 and 30 | 21:49 | 21:16 | 22:34 | 20:20 | 21:07 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.147% | 0.149% | 0.135% | 0.151% | 0.149% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.857% | 0.915% | 0.807% | 0.874% | 0.909% | met |
| share removed at 2:00 between 4% and 10% | 6.483% | 6.828% | 6.686% | 7.275% | 7.161% | met |
| share removed at 3:00 between 18% and 34% | 26.734% | 28.950% | 28.890% | 30.997% | 28.687% | met |
| share removed at 4:00 between 55% and 80% | 72.234% | 74.084% | 76.061% | 76.446% | 74.390% | met |
| the finish (the bell) between 4:15 and 5:00 | 4:27:22 | 4:25:57 | 4:22:09 | 4:22:32 | 4:24:35 | met |
| player's own work at least 40% of removal in every 30-minute window | 56.6% (from 222 min) | 56.4% (from 167 min) | 56.8% (from 184 min) | 54.9% (from 205 min) | 55.0% (from 167 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 32 s | 32 s | 34 s | 32 s | 33 s | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 54 s | 54 s | 54 s | 54 s | 54 s | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 97 s | 107 s | 93 s | 107 s | 98 s | met |
| no gap between purchases longer than 4 minutes until the catalog is bought out | 3:36 | 4:01 | 4:40 | 4:37 | 4:15 | **MISSED** (open until the M5 exit, D160) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 232 of 232 levels; the last at 4:13:50, 84.580% | 232 of 232 levels; the last at 4:11:45, 85.697% | 232 of 232 levels; the last at 4:07:41, 83.881% | 232 of 232 levels; the last at 4:09:08, 86.351% | 232 of 232 levels; the last at 4:10:42, 84.742% | met |
| something new: median gap 8 minutes or less | 4:13 | 4:12 | 4:05 | 3:21 | 4:12 | met |
| something new: no gap longer than 15 minutes | 15:55 | 15:35 | 15:31 | 13:34 | 14:13 | **MISSED** (open until the M5 exit, D160) |
| no payback under 20 s at purchase | 38.2 s | 99.4 s | 108.5 s | 99.4 s | 99.4 s | met |
| median payback a minute or two at the start (first 5 minutes) | 84.0 s | 106.0 s | 115.7 s | 103.2 s | 106.0 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:48; 30-60: 13:14; 60-90: 18:00; 90-120: 20:54; 120-150: 22:08; 150-180: 26:27; 180-210: 27:11; 210-240: 28:27 | 0-30: 7:02; 30-60: 11:37; 60-90: 19:09; 90-120: 17:34; 120-150: 20:42; 150-180: 32:25; 180-210: 26:47; 210-240: 39:27 | 0-30: 6:46; 30-60: 12:59; 60-90: 14:57; 90-120: 20:43; 120-150: 23:02; 150-180: 35:55; 180-210: 28:34; 210-240: 29:47 | 0-30: 7:47; 30-60: 13:23; 60-90: 22:43; 90-120: 20:57; 120-150: 20:37; 150-180: 27:46; 180-210: 26:46; 210-240: 40:08 | 0-30: 7:16; 30-60: 11:33; 60-90: 15:35; 90-120: 16:13; 120-150: 26:59; 150-180: 30:28; 180-210: 28:27; 210-240: 26:38 | **MISSED** (open until the M5 exit, D160) |
| no level over 3x the median payback of its half hour | 0 of 114 | 0 of 114 | 0 of 114 | 0 of 114 | 0 of 114 | met |
| levels whose worth is not income are not judged by payback (hand orders and the last sprinkle: stars and tips) *(reported)* | 12 bought, 10 of them on the random fifth | 12 bought, 10 of them on the random fifth | 12 bought, 12 of them on the random fifth | 12 bought, 11 of them on the random fifth | 12 bought, 9 of them on the random fifth | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 0 bought | 0 bought | 0 bought | 0 bought | 0 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.72x, scraper 1.35x, vac 1.61x, Glazier 1.49x | brush 3.82x, scraper 1.80x, vac 2.22x, Glazier 1.39x | brush 3.79x, scraper 1.48x, vac 1.60x, Glazier 1.33x | brush 4.07x, scraper 1.65x, vac 1.53x, Glazier 1.14x | brush 3.88x, scraper 1.71x, vac 1.46x, Glazier 1.48x | not met (reported) |
| removal rate rises from each ten-minute window to the next until Last Call | 5 < 20 < 52 < 68 < 111 < 192 < 272 < 405 < 452 < 511 < 639 < 668 < 1049 < 1481 < 1767 < **1545** < 2440 < **2320** < 3625 < **3107** < 3740 < **3683** < 5045 < **4624** < 4755 < 5829 /s | 5 < 22 < 52 < 71 < 121 < 209 < 281 < 389 < 493 < 534 < 631 < 768 < 1185 < 1587 < 1730 < 2095 < 2590 < **2397** < 3621 < 3642 < **2900** < 3616 < 4503 < 5350 < **4886** < 5745 /s | 5 < 21 < 45 < 70 < 113 < 169 < 273 < 390 < 503 < 532 < 615 < 766 < 1156 < 1699 < **1647** < 1945 < 2408 < 2771 < 3753 < **3129** < **3096** < 4313 < 5219 < **5189** < 5821 < 5930 /s | 5 < 24 < 50 < 71 < 116 < 191 < 297 < 441 < 471 < 570 < 698 < 875 < 1312 < 1843 < **1568** < 2042 < 2176 < 3480 < **3249** < 3417 < **3153** < 4186 < 4740 < 5051 < 5865 < **5447** /s | 5 < 22 < 51 < 72 < 120 < 206 < 309 < 428 < 506 < 520 < 635 < 876 < 1405 < 1712 < **1345** < 2014 < 2164 < 2630 < 3679 < **2942** < 3879 < 4028 < 4275 < 5128 < **5004** < 6057 /s | **MISSED** (open until the M5 exit, D160) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 267:22, one every 6:45; 34 done | 36 by 265:57, one every 6:42; 33 done | 36 by 262:09, one every 6:37; 33 done | 36 by 262:32, one every 6:36; 33 done | 36 by 264:35, one every 6:41; 33 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 24 by 267:22, one every 11:08 | 24 by 265:57, one every 11:05 | 24 by 262:09, one every 10:55 | 24 by 262:32, one every 10:56 | 24 by 264:35, one every 11:01 | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 12:44 | longest gap 9:12 | longest gap 9:21 | longest gap 11:09 | longest gap 10:47 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 14:40 | longest gap 14:55 | longest gap 14:27 | longest gap 14:54 | longest gap 15:18 | met |
| the reference earns about two thirds to three quarters of a complete run's 226 stars (over the whole run) | 169 by 267:22 (75%); 17 perks taken | 160 by 265:57 (71%); 16 perks taken | 161 by 262:09 (71%); 16 perks taken | 160 by 262:32 (71%); 16 perks taken | 160 by 264:35 (71%); 16 perks taken | met |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- The removal rate is read in ten-minute windows that end before Last Call begins; a window that falls is shown in bold.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:00 | 2:32 | 19:27 | 21:49 | 39:58 | 20 / 50 | 0.147% | 0.857% | 26.7% | 4:26:39 | 4:27:22 | 56.6% |
| steady | 11 | 3:16 | 2:40 | 19:00 | 21:16 | 39:05 | 20 / 50 | 0.149% | 0.915% | 29.0% | 4:24:59 | 4:25:57 | 56.4% |
| steady | 22 | 3:11 | 2:40 | 20:08 | 22:34 | 39:09 | 20 / 50 | 0.135% | 0.807% | 28.9% | 4:20:52 | 4:22:09 | 56.8% |
| steady | 33 | 3:18 | 2:43 | 18:27 | 20:20 | 37:58 | 21 / 50 | 0.151% | 0.874% | 31.0% | 4:21:27 | 4:22:32 | 54.9% |
| steady | 44 | 3:16 | 2:41 | 19:05 | 21:07 | 36:38 | 21 / 49 | 0.149% | 0.909% | 28.7% | 4:23:55 | 4:24:35 | 55.0% |
| expert | house | 1:59 | 1:44 | 10:58 | 14:56 | 33:20 | 27 / 58 | 0.293% | 2.289% | 64.4% | 3:26:07 | 3:27:15 | 59.4% |
| expert | 11 | 1:59 | 1:44 | 10:47 | 15:33 | 33:32 | 26 / 56 | 0.286% | 2.179% | 69.8% | 3:22:17 | 3:23:25 | 58.8% |
| expert | 22 | 1:59 | 1:44 | 10:49 | 15:28 | 32:51 | 26 / 58 | 0.301% | 2.198% | 70.3% | 3:21:35 | 3:22:35 | 57.9% |
| expert | 33 | 1:59 | 1:45 | 11:05 | 15:23 | 29:57 | 27 / 60 | 0.297% | 2.315% | 70.1% | 3:22:29 | 3:23:22 | 61.0% |
| expert | 44 | 1:59 | 1:44 | 10:57 | 15:41 | 34:06 | 26 / 57 | 0.277% | 2.119% | 68.5% | 3:21:18 | 3:22:05 | 59.0% |
| casual | house | 11:33 | 4:56 | 39:44 | 42:25 | 56:42 | 13 / 35 | 0.031% | 0.251% | 7.0% | 6:12:08 | 6:14:36 | 44.2% |
| casual | 11 | 11:33 | 4:56 | 38:14 | 40:56 | 56:00 | 13 / 35 | 0.030% | 0.260% | 7.2% | 6:05:31 | 6:10:19 | 41.1% |
| casual | 22 | 11:33 | 4:56 | 39:59 | 42:57 | 57:39 | 13 / 35 | 0.032% | 0.244% | 7.0% | 6:10:57 | 6:13:12 | 39.8% |
| casual | 33 | 11:33 | 4:57 | 39:32 | 42:14 | 57:18 | 13 / 34 | 0.036% | 0.254% | 7.3% | 6:03:25 | 6:06:28 | 42.3% |
| casual | 44 | 11:33 | 4:57 | 40:01 | 43:28 | 57:52 | 13 / 34 | 0.031% | 0.243% | 7.0% | 6:08:07 | 6:11:42 | 39.6% |

## Policy matrix

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time.

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:23:22 (3:22:05 to 3:27:15) | 0.77x (0.76x to 0.78x) | 17.91% (16.32% to 18.82%) | 2.59x (2.46x to 2.81x) | 0.74x (0.73x to 0.76x) | 0.73x (0.72x to 0.75x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:11:42 (6:06:28 to 6:14:36) | 1.40x (1.39x to 1.42x) | 2.12% (2.04% to 2.21%) | 0.30x (0.28x to 0.33x) | 1.52x (1.50x to 1.55x) | 1.48x (1.46x to 1.51x) | finishes within 6:30 | met |
| Best payback | 4:22:41 (4:16:55 to 4:25:11) | 0.99x (0.98x to 1.01x) | 6.95% (6.22% to 7.31%) | 1.01x (0.93x to 1.03x) | 1.00x (0.99x to 1.02x) | 1.00x (0.99x to 1.02x) | finishes within twice the reference time | met |
| Cheapest first | 4:38:24 (4:34:51 to 4:39:23) | 1.05x (1.04x to 1.06x) | 5.44% (5.25% to 5.57%) | 0.79x (0.73x to 0.86x) | 1.05x (1.05x to 1.07x) | 1.08x (1.05x to 1.10x) | finishes within twice the reference time | met |
| Random purchases | 4:39:26 (4:39:01 to 4:42:57) | 1.06x (1.04x to 1.07x) | 5.25% (4.90% to 5.44%) | 0.73x (0.71x to 0.84x) | 1.07x (1.03x to 1.09x) | 1.10x (1.05x to 1.12x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:26:43 (4:23:01 to 4:29:34) | 1.00x (0.98x to 1.03x) | 6.17% (6.13% to 6.64%) | 0.90x (0.84x to 1.02x) | 1.03x (1.01x to 1.07x) | 1.03x (0.99x to 1.05x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:09:35 (4:05:17 to 4:16:08) | 0.95x (0.93x to 0.98x) | 7.58% (6.49% to 8.06%) | 1.11x (1.00x to 1.13x) | 0.96x (0.92x to 0.98x) | 0.97x (0.96x to 1.00x) | finishes within twice the reference time | met |
| No crew | 6:47:52 (6:42:59 to 7:12:08) | 1.55x (1.54x to 1.62x) | 4.56% (4.21% to 4.67%) | 0.67x (0.58x to 0.72x) | 1.09x (1.05x to 1.11x) | 1.15x (1.11x to 1.19x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 5 cut off at 10:00:00 | - | 2.48% (2.22% to 2.59%) | 0.37x (0.31x to 0.39x) | 1.02x (0.99x to 1.20x) | 1.66x (1.55x to 1.73x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:15:28 (4:10:13 to 4:18:46) | 0.96x (0.95x to 0.98x) | 7.25% (7.18% to 7.65%) | 1.09x (0.99x to 1.14x) | 0.98x (0.95x to 1.01x) | 0.97x (0.96x to 1.00x) | finishes within twice the reference time | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **MISSED**: house: crew.flag#1; 11: crew.flag#1; 22: crew.flag#1; 33: crew.flag#1; 44: crew.flag#1.

## Perks

Every built perk is taken by at least one player of the matrix: a perk nobody takes is filler. **Every built perk was taken.**

| Perk | Stars | Taken by |
|---|---|---|
| colourChain | 14 | Steady active (the reference), Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| earlySweep | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| candyJump | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| nightShift | 12 | Casual, Best payback, Cheapest first, Random purchases, Completionist (every ticket and find) |
| sweepSpread | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| wideChute | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| glazeSkate | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| crewReports | 9 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| forkCandy | 8 | Fast expert, Casual, Best payback, Cheapest first, Random purchases, Far-zone rusher, No crew, Completionist (every ticket and find) |
| stragglerGlow | 7 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| thirdHand | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| ticketRadar | 5 | Casual, Best payback, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| swapAnytime | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| chainSweep | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| handChains | 9 | Steady active (the reference), Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| glintRange | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| rideOnPour | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| fanBounce | 12 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| swarmSplit | 12 | Casual, Cheapest first, Random purchases, Completionist (every ticket and find) |
| botFollow | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| colonyMove | 7 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| postCandy | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| luckyMug | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| earlyLastCall | 11 | Casual, Cheapest first, Random purchases |

## Second Helping

A Second Helping starts from the reference's house shift, with the 17 perks it held at the bell, on each other seed of the matrix. The reference's must ring the bell before its first shift on the same donut does (the brief: "a faster and different run"), and the no-crew policy's No Crew Second Helping within twice the reference's first shift there (the brief's band for a player who buys no crew). **Met on every seed.**

| Seed | First shift (reference) | Second Helping (reference) | Change | No Crew (no-crew policy) | Twice the first shift |
|---|---|---|---|---|---|
| 11 | 265:57 | 247:33 | -6.9% | 394:47 | 531:55 |
| 22 | 262:09 | 250:06 | -4.6% | 380:37 | 524:18 |
| 33 | 262:32 | 246:47 | -6.0% | 374:54 | 525:03 |
| 44 | 264:35 | 251:20 | -5.0% | 374:56 | 529:10 |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do (theHair, refund; D178). **Every other plaque was earned.** The reference earns 30 of 33 on the house seed.

| Plaque | Runs that earn it | Players | Earliest | Reference, house seed |
|---|---|---|---|---|
| firstPluck | 55 of 55 | 11 of 11 | 0:01 | 0:01 |
| firstPour | 55 of 55 | 11 of 11 | 0:09 | 0:11 |
| firstPurchase | 55 of 55 | 11 of 11 | 0:10 | 0:12 |
| firstTile | 55 of 55 | 11 of 11 | 1:44 | 2:32 |
| brush | 55 of 55 | 11 of 11 | 1:59 | 3:00 |
| scraper | 55 of 55 | 11 of 11 | 29:57 | 39:58 |
| vac | 50 of 55 | 10 of 11 | 51:10 | 72:52 |
| ride | 50 of 55 | 10 of 11 | 86:49 | 130:43 |
| fan | 50 of 55 | 10 of 11 | 164:21 | 224:22 |
| fork | 55 of 55 | 11 of 11 | 38:19 | 48:35 |
| firstInlet | 55 of 55 | 11 of 11 | 12:06 | 19:22 |
| ants | 50 of 55 | 10 of 11 | 14:46 | 21:12 |
| bots | 50 of 55 | 10 of 11 | 58:09 | 78:27 |
| posts | 50 of 55 | 10 of 11 | 87:16 | 111:22 |
| flies | 50 of 55 | 10 of 11 | 141:28 | 187:27 |
| firstZone | 55 of 55 | 11 of 11 | 19:44 | 29:05 |
| halfZones | 55 of 55 | 11 of 11 | 84:52 | 111:17 |
| allZones | 50 of 55 | 10 of 11 | 202:03 | 267:19 |
| firstFind | 55 of 55 | 11 of 11 | 13:02 | 20:20 |
| allFinds | 35 of 55 | 9 of 11 | 199:58 | 256:01 |
| theHair | 14 of 55 | 7 of 11 | 209:23 | - |
| firstOrder | 55 of 55 | 11 of 11 | 3:36 | 5:28 |
| allOrders | 10 of 55 | 2 of 11 | 229:22 | - |
| firstChain | 55 of 55 | 11 of 11 | 28:08 | 57:41 |
| bigChain | 50 of 55 | 10 of 11 | 53:19 | 127:34 |
| firstPerk | 55 of 55 | 11 of 11 | 3:04 | 20:25 |
| refund | 0 of 55 (by choice) | 0 of 11 | - | - |
| shoo | 55 of 55 | 11 of 11 | 9:02 | 14:04 |
| halfway | 50 of 55 | 10 of 11 | 163:37 | 215:39 |
| catalogOut | 35 of 55 | 7 of 11 | 219:49 | 253:50 |
| staffParty | 35 of 55 | 7 of 11 | 220:14 | 254:09 |
| lastCall | 50 of 55 | 10 of 11 | 201:18 | 266:39 |
| bell | 50 of 55 | 10 of 11 | 202:05 | 267:22 |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 1.0 | 0.0 | 0.62 | $0.62 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.000% | 1.6 | 0.0 | 1.20 | $1.82 | tweezers | 70 | 1 | 0 | 0 |
| 3 | 0.001% | 3.0 | 0.0 | 3.23 | $5.06 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.002% | 3.0 | 0.0 | 1.72 | $6.78 | brush | 110 | 1 | 0 | 0 |
| 5 | 0.003% | 4.7 | 0.0 | 2.52 | $9.30 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.009% | 7.0 | 0.0 | 5.09 | $34.73 | brush | 260 | 1 | 0 | 0 |
| 15 | 0.022% | 13.7 | 0.0 | 12.13 | $95.40 | brush | 260 | 1 | 0 | 0 |
| 20 | 0.047% | 25.8 | 0.0 | 23.50 | $213 | brush | 500 | 2 | 1 | 0 |
| 25 | 0.087% | 28.5 | 7.1 | 53.38 | $480 | brush | 1200 | 2 | 1 | 2 |
| 30 | 0.147% | 41.8 | 14.3 | 132.54 | $1,142 | brush | 1200 | 2 | 2 | 3 |
| 35 | 0.201% | 35.3 | 21.7 | 172.02 | $2,003 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.277% | 38.0 | 35.0 | 244.66 | $3,226 | brush | 1700 | 3 | 2 | 4 |
| 45 | 0.369% | 49.2 | 41.0 | 456.14 | $5,507 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.490% | 71.4 | 50.4 | 489.46 | $7,954 | scraper | 3605 | 3 | 3 | 5 |
| 55 | 0.623% | 69.5 | 69.4 | 911.26 | $12,510 | scraper | 3605 | 3 | 4 | 6 |
| 60 | 0.857% | 161.2 | 76.5 | 1562.97 | $20,325 | scraper | 5150 | 4 | 4 | 6 |
| 65 | 1.098% | 175.0 | 77.7 | 2306.67 | $31,858 | scraper | 7210 | 4 | 4 | 6 |
| 70 | 1.376% | 180.3 | 105.5 | 4904.84 | $56,383 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.736% | 259.6 | 110.3 | 7135.84 | $92,062 | 3 | 7210 | 4 | 5 | 7 |
| 80 | 2.149% | 316.3 | 115.6 | 5951.69 | $121,820 | 3 | 7210 | 4 | 5 | 7 |
| 85 | 2.569% | 302.6 | 130.3 | 12873.19 | $186,186 | 3 | 14420 | 5 | 5 | 7 |
| 90 | 3.011% | 285.5 | 177.4 | 15679.26 | $264,583 | 3 | 14420 | 5 | 5 | 8 |
| 95 | 3.445% | 266.5 | 182.4 | 12134.61 | $325,256 | 3 | 14420 | 5 | 5 | 8 |
| 100 | 3.988% | 383.2 | 185.7 | 16659.69 | $408,554 | 3 | 14420 | 5 | 5 | 8 |
| 105 | 4.574% | 414.4 | 195.9 | 24863.93 | $532,874 | 3 | 14420 | 5 | 5 | 8 |
| 110 | 5.207% | 439.7 | 214.7 | 44913.70 | $757,442 | 3 | 14420 | 6 | 6 | 8 |
| 115 | 5.859% | 427.4 | 254.8 | 63525.92 | $1,075,072 | 3 | 14420 | 7 | 7 | 8 |
| 120 | 6.483% | 349.1 | 297.0 | 58457.66 | $1,367,360 | 3 | 14420 | 7 | 7 | 8 |
| 125 | 7.458% | 664.2 | 351.4 | 121887.83 | $1,976,799 | 3 | 14420 | 7 | 8 | 8 |
| 130 | 8.487% | 630.8 | 446.9 | 130820.06 | $2,630,900 | 3 | 14852 | 7 | 11 | 8 |
| 135 | 9.859% | 906.7 | 527.1 | 173387.51 | $3,497,837 | 4 | 14852 | 7 | 11 | 8 |
| 140 | 11.316% | 955.7 | 570.1 | 239431.92 | $4,694,997 | tweezers | 14852 | 7 | 11 | 8 |
| 145 | 12.928% | 1125.6 | 559.2 | 354938.58 | $6,469,690 | 4 | 14852 | 7 | 11 | 8 |
| 150 | 14.691% | 1201.0 | 644.4 | 344236.78 | $8,190,874 | 4 | 14852 | 7 | 11 | 8 |
| 155 | 15.917% | 666.5 | 613.0 | 233792.90 | $9,359,838 | 3 | 14852 | 7 | 11 | 8 |
| 160 | 17.642% | 1160.7 | 643.6 | 514800.94 | $11,933,843 | 4 | 14852 | 8 | 11 | 8 |
| 165 | 19.799% | 1560.6 | 699.1 | 690188.21 | $15,384,784 | 4 | 14852 | 8 | 11 | 8 |
| 170 | 22.302% | 1806.3 | 809.4 | 1296726.59 | $21,868,417 | 4 | 14852 | 8 | 13 | 8 |
| 175 | 23.853% | 773.1 | 843.0 | 1380547.73 | $28,771,155 | 4 | 14852 | 9 | 13 | 8 |
| 180 | 26.734% | 1933.6 | 1070.0 | 2407194.11 | $40,807,126 | 4 | 14852 | 9 | 13 | 8 |
| 185 | 30.199% | 2325.2 | 1303.5 | 2616552.06 | $53,889,886 | 4 | 14852 | 9 | 13 | 8 |
| 190 | 33.657% | 2224.2 | 1392.3 | 3760683.71 | $72,693,305 | 4 | 14852 | 9 | 13 | 8 |
| 195 | 36.852% | 1806.6 | 1535.8 | 5934845.71 | $102,367,533 | 4 | 14852 | 10 | 13 | 8 |
| 200 | 39.591% | 1372.7 | 1490.7 | 2938346.71 | $117,059,267 | 4 | 14852 | 10 | 13 | 8 |
| 205 | 43.443% | 2601.9 | 1420.7 | 3994022.43 | $137,029,379 | 4 | 14852 | 10 | 13 | 8 |
| 210 | 46.733% | 2126.0 | 1310.9 | 4037635.85 | $157,217,558 | 4 | 14852 | 10 | 13 | 8 |
| 215 | 49.567% | 1585.0 | 1373.6 | 10457346.81 | $209,504,292 | 4 | 14852 | 10 | 13 | 8 |
| 220 | 53.768% | 2982.2 | 1409.7 | 9426673.18 | $256,637,658 | 4 | 14852 | 10 | 14 | 8 |
| 225 | 57.875% | 2738.9 | 1553.4 | 17664322.87 | $344,959,273 | 4 | 14852 | 10 | 14 | 8 |
| 230 | 63.403% | 3537.5 | 2241.7 | 23800828.65 | $463,963,416 | 4 | 14852 | 10 | 16 | 8 |
| 235 | 67.518% | 2101.3 | 2207.6 | 14996915.69 | $538,947,994 | 4 | 14852 | 10 | 16 | 8 |
| 240 | 72.234% | 2928.4 | 2006.1 | 13417115.39 | $606,033,571 | 4 | 14852 | 10 | 16 | 8 |
| 245 | 76.594% | 2166.5 | 2386.4 | 37782261.12 | $794,944,877 | 4 | 14852 | 10 | 16 | 8 |
| 250 | 81.316% | 3048.3 | 1896.8 | 25679877.03 | $923,344,262 | 3 | 14852 | 10 | 16 | 8 |
| 255 | 86.538% | 3569.6 | 1891.8 | 60491788.18 | $1,225,803,203 | 4 | 14852 | 10 | 16 | 8 |
| 260 | 92.448% | 3878.7 | 2302.5 | 49334733.57 | $1,472,476,871 | 4 | 14852 | 10 | 16 | 8 |
| 265 | 98.343% | 3987.0 | 2177.2 | 51063956.52 | $1,727,796,654 | 4 | 14852 | 10 | 16 | 8 |

## Beats on the house seed (reference player)

- 2:32 first tile finished
- 3:00 tool: pastry brush
- 5:15 system: order tickets (the first from a table)
- 13:23 system: tube inlets
- 14:00 system: the first small moment
- 19:27 zone 2 certified
- 20:20 system: the first find
- 20:25 system: the first perk
- 21:12 crew: ants
- 29:05 zone 1 finished
- 31:09 zone 3 certified
- 39:58 tool: bench scraper
- 45:02 system: pager
- 48:35 tool: dowsing fork
- 53:11 zone 2 finished
- 54:12 system: tube travel
- 57:41 system: the first popping-candy chain
- 59:11 zone 4 certified
- 65:07 zone 3 finished
- 65:16 system: hookup
- 72:52 tool: crumb vac
- 78:27 crew: busbots
- 83:55 zone 4 finished
- 83:56 zone 5 certified
- 93:28 system: zipline
- 105:21 zone 6 certified
- 111:17 zone 5 finished
- 111:22 crew: suction posts
- 114:48 zone 7 certified
- 130:43 tool: the Glazier
- 135:24 milestone: 10% of the donut
- 144:48 system: route planner
- 155:42 zone 6 finished
- 157:37 zone 8 certified
- 165:23 milestone: 20% of the donut
- 170:24 zone 9 certified
- 174:36 zone 7 finished
- 184:37 milestone: 30% of the donut
- 187:27 crew: trained flies
- 190:23 zone 10 certified
- 194:42 system: the swarm flag
- 200:27 milestone: 40% of the donut
- 213:11 zone 8 finished
- 215:39 milestone: 50% of the donut
- 224:22 tool: fan remote
- 227:02 milestone: 60% of the donut
- 237:57 milestone: 70% of the donut
- 247:56 milestone: 80% of the donut
- 250:52 zone 9 finished
- 253:50 system: the catalog bought out opens the Staff Party Fund
- 258:04 milestone: 90% of the donut
- 263:15 milestone: the countdown begins
- 266:39 system: Last Call
- 267:19 zone 10 finished
- 267:22 the last sprinkle and the bell

Gaps: median 4:13, longest 15:55. The beat list grows with tickets, milestones and finds (M4).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 46 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:32 |
| 0:04:00 | tool.brush | tool | 0:03:00 |
| 0:06:00 | system.tickets | system | 0:05:15 |
| 0:10:00 | system.perks | system | 0:20:25 |
| 0:14:00 | system.finds | system | 0:20:20 |
| 0:17:00 | system.inlets | system | 0:13:23 |
| 0:19:00 | zone.2 | zone | 0:19:27 |
| 0:21:00 | crew.ants | crew | 0:21:12 |
| 0:25:00 | system.moments | system | 0:14:00 |
| 0:30:00 | zone.1.done | zone | 0:29:05 |
| 0:38:00 | zone.3 | zone | 0:31:09 |
| 0:39:00 | system.candy | system | 0:57:41 |
| 0:40:00 | tool.scraper | tool | 0:39:58 |
| 0:45:00 | tool.fork | tool | 0:48:35 |
| 0:50:00 | system.pager | system | 0:45:02 |
| 0:55:00 | system.tubePass | system | 0:54:12 |
| 1:01:00 | zone.4 | zone | 0:59:11 |
| 1:10:00 | system.hookup | system | 1:05:16 |
| 1:15:00 | tool.vac | tool | 1:12:52 |
| 1:20:00 | crew.bots | crew | 1:18:27 |
| 1:26:00 | zone.5 | zone | 1:23:56 |
| 1:34:00 | system.zipline | system | 1:33:28 |
| 1:39:00 | zone.6 | zone | 1:45:21 |
| 1:47:00 | crew.posts | crew | 1:51:22 |
| 1:56:00 | zone.7 | zone | 1:54:48 |
| 2:06:00 | tool.ride | tool | 2:10:43 |
| 2:20:00 | system.planner | system | 2:24:48 |
| 2:20:18 | milestone.10 | milestone | 2:15:24 |
| 2:32:00 | zone.8 | zone | 2:37:37 |
| 2:46:00 | zone.9 | zone | 2:50:24 |
| 2:50:42 | milestone.20 | milestone | 2:45:23 |
| 3:00:00 | crew.flies | crew | 3:07:27 |
| 3:09:00 | zone.10 | zone | 3:10:23 |
| 3:11:54 | milestone.30 | milestone | 3:04:37 |
| 3:24:00 | system.flag | system | 3:14:42 |
| 3:29:24 | milestone.40 | milestone | 3:20:27 |
| 3:40:00 | tool.fan | tool | 3:44:22 |
| 3:43:00 | milestone.50 | milestone | 3:35:39 |
| 3:54:12 | milestone.60 | milestone | 3:47:02 |
| 4:04:18 | milestone.70 | milestone | 3:57:57 |
| 4:13:54 | milestone.80 | milestone | 4:07:56 |
| 4:18:18 | system.staffParty | system | 4:13:50 |
| 4:22:24 | milestone.90 | milestone | 4:18:04 |
| 4:27:42 | milestone.countdown | milestone | 4:23:15 |
| 4:29:36 | system.lastCall | system | 4:26:39 |
| 4:30:00 | ending | ending | 4:27:22 |

## Purchases on the house seed (reference player)

Why it was bought: *best*, the best payback on offer; *random*, the reference player's one purchase in five of anything affordable; *gate*, a certificate or a tool unlock it saved up for; *stuck*, the next certificate when no certified zone had work left.

| Time | Item | Kind | Level | Price | Payback at purchase | Why |
|---|---|---|---|---|---|---|
| 0:12 | tweezers.speed | rate | 1 | $0.20 | 0:38 | best |
| 0:45 | carry.apron | friction | 1 | $0.30 | 5:15 | random |
| 1:14 | tweezers.speed | rate | 2 | $0.20 | 2:10 | best |
| 1:14 | carry.funnel | friction | 1 | $0.30 | 13:06 | random |
| 1:39 | tweezers.snap | convenience | 1 | $0.25 | 5:42 | best |
| 1:39 | carry.apron | friction | 2 | $0.40 | 6:33 | best |
| 3:00 | brush.unlock | unlock | 1 | $3.00 | 3:38 | gate |
| 3:00 | tweezers.snap | convenience | 2 | $0.30 | 4:29 | random |
| 3:39 | carry.apron | friction | 3 | $0.50 | 7:54 | random |
| 4:00 | carry.funnel | friction | 2 | $0.80 | 12:18 | best |
| 4:00 | legs.walk | friction | 1 | $0.50 | 33:37 | best |
| 4:49 | carry.funnel | friction | 3 | $2.50 | 32:52 | random |
| 5:33 | paper.raise | value | 1 | $3.00 | 5:51 | random |
| 6:12 | carry.apron | friction | 4 | $2.50 | 20:44 | best |
| 6:41 | carry.intake | friction | 1 | $2.00 | 52:35 | best |
| 7:36 | carry.apron | friction | 5 | $4.00 | 33:44 | random |
| 8:14 | brush.radius | rate | 1 | $3.00 | 6:48 | best |
| 8:46 | brush.radius | rate | 2 | $3.00 | 5:11 | best |
| 9:18 | carry.funnel | friction | 4 | $4.00 | 37:07 | random |
| 9:47 | paper.tileBonus | value | 1 | $3.00 | 5:43 | best |
| 10:17 | brush.radius | rate | 3 | $4.00 | 6:31 | best |
| 10:44 | brush.rate | rate | 1 | $3.00 | 6:10 | best |
| 11:12 | brush.rate | rate | 2 | $3.00 | 6:43 | best |
| 11:33 | brush.rate | rate | 3 | $4.00 | 7:00 | best |
| 12:09 | carry.intake | friction | 2 | $4.00 | 70:31 | random |
| 12:34 | brush.radius | rate | 4 | $5.00 | 5:07 | best |
| 12:52 | brush.rate | rate | 4 | $5.00 | 8:42 | random |
| 13:23 | legs.permits | convenience | 1 | $6.00 | 8:09 | best |
| 14:09 | legs.walk | friction | 2 | $8.00 | 49:00 | random |
| 14:28 | paper.tileBonus | value | 2 | $9.00 | 16:52 | best |
| 15:00 | brush.radius | rate | 5 | $10.00 | 8:05 | best |
| 15:25 | carry.funnel | friction | 5 | $8.00 | 26:16 | best |
| 15:57 | carry.intake | friction | 3 | $10.00 | 80:08 | random |
| 16:37 | carry.tub | friction | 1 | $10.00 | 8:39 | best |
| 17:14 | paper.raise | value | 2 | $15.00 | 5:05 | best |
| 17:53 | brush.radius | rate | 6 | $15.00 | 7:46 | best |
| 19:27 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 21:12 | crew.ants | unlock | 1 | $50.00 | 5:57 | gate |
| 21:39 | crew.colonies | rate | 1 | $50.00 | 5:57 | best |
| 22:01 | brush.rate | rate | 5 | $10.00 | 7:39 | random |
| 22:21 | carry.tub | friction | 2 | $12.00 | 7:57 | best |
| 23:01 | legs.skates | friction | 1 | $40.00 | 86:01 | best |
| 23:47 | crew.antRate | rate | 1 | $50.00 | 15:19 | random |
| 24:33 | carry.tub | friction | 3 | $50.00 | 30:55 | random |
| 25:31 | paper.raise | value | 3 | $60.00 | 7:00 | best |
| 25:31 | carry.intake | friction | 4 | $40.00 | 141:44 | random |
| 26:34 | paper.zoneBonus | value | 1 | $50.00 | 7:37 | best |
| 27:08 | legs.permits | convenience | 2 | $50.00 | 44:34 | best |
| 28:41 | crew.colonies | rate | 2 | $150 | 11:38 | best |
| 29:16 | paper.raise | value | 4 | $150 | 10:51 | best |
| 31:09 | paper.cert | cert | 2 | $400 | gate | gate |
| 32:02 | crew.antRate | rate | 2 | $150 | 12:31 | best |
| 32:52 | crew.antRange | convenience | 1 | $150 | 20:27 | best |
| 33:44 | carry.instant | friction | 1 | $150 | 38:53 | best |
| 34:35 | legs.walk | friction | 3 | $150 | 111:52 | best |
| 35:31 | crew.colonies | rate | 3 | $200 | 7:55 | best |
| 36:26 | legs.skates | friction | 2 | $200 | 127:30 | random |
| 37:34 | crew.antRate | rate | 3 | $250 | 9:58 | best |
| 38:17 | paper.tileBonus | value | 3 | $200 | 22:43 | best |
| 39:12 | carry.tub | friction | 4 | $200 | 50:56 | best |
| 39:58 | scraper.unlock | unlock | 1 | $200 | 7:50 | gate |
| 40:46 | scraper.width | rate | 1 | $200 | 16:03 | best |
| 41:17 | scraper.push | rate | 1 | $200 | 13:14 | best |
| 41:41 | legs.permits | convenience | 3 | $200 | 26:13 | best |
| 42:12 | carry.tub | friction | 5 | $250 | 23:57 | best |
| 42:52 | scraper.push | rate | 2 | $250 | 22:06 | best |
| 43:24 | carry.hopper | friction | 1 | $250 | 20:00 | best |
| 44:03 | scraper.width | rate | 2 | $250 | 22:03 | best |
| 44:36 | crew.colonies | rate | 4 | $300 | 8:45 | best |
| 45:02 | legs.pager | convenience | 1 | $300 | 22:56 | best |
| 46:03 | legs.walk | friction | 4 | $300 | 98:36 | random |
| 46:35 | scraper.width | rate | 3 | $300 | 25:28 | random |
| 47:22 | scraper.push | rate | 3 | $300 | 31:12 | best |
| 47:59 | scraper.width | rate | 4 | $360 | 29:08 | best |
| 48:35 | fork.unlock | convenience | 1 | $400 | 28:35 | best |
| 49:52 | crew.antRate | rate | 4 | $630 | 11:56 | best |
| 50:22 | tweezers.speed | rate | 3 | $200 | 123:25 | best |
| 50:52 | paper.premium | value | 1 | $250 | 192:10 | best |
| 51:22 | fork.range | convenience | 1 | $430 | 86:45 | random |
| 51:53 | paper.premium | value | 2 | $520 | 288:17 | random |
| 52:41 | crew.colonies | rate | 5 | $640 | 11:43 | best |
| 53:11 | paper.raise | value | 5 | $840 | 10:28 | best |
| 53:41 | tweezers.snap | convenience | 3 | $520 | no gain measured | random |
| 54:12 | legs.tubePass | convenience | 1 | $620 | 12:20 | best |
| 54:49 | legs.permits | convenience | 4 | $520 | 53:45 | best |
| 55:19 | paper.zoneBonus | value | 2 | $650 | 11:18 | random |
| 55:49 | scraper.push | rate | 4 | $620 | 9:41 | best |
| 56:19 | scraper.width | rate | 5 | $630 | 16:38 | best |
| 56:49 | carry.hopper | friction | 2 | $530 | 138:06 | best |
| 57:20 | crew.antRange | convenience | 2 | $860 | 13:49 | best |
| 59:11 | paper.cert | cert | 3 | $3,300 | gate | gate |
| 59:41 | paper.tileBonus | value | 4 | $1,100 | 17:03 | best |
| 60:20 | scraper.width | rate | 6 | $1,300 | 17:49 | best |
| 61:19 | legs.skates | friction | 3 | $1,300 | 122:55 | best |
| 62:07 | tweezers.speed | rate | 4 | $2,300 | no gain measured | random |
| 63:25 | carry.hopper | friction | 3 | $2,300 | 56:15 | random |
| 64:37 | crew.antRate | rate | 5 | $2,900 | 14:50 | best |
| 65:16 | carry.hookup | unlock | 1 | $7,000 | 42:39 | gate |
| 65:57 | fork.needle | convenience | 1 | $2,500 | 31:29 | best |
| 66:40 | crew.colonies | rate | 6 | $2,900 | 16:05 | random |
| 67:29 | paper.raise | value | 6 | $3,600 | 5:38 | best |
| 68:20 | paper.tips | value | 1 | $3,900 | 28:25 | best |
| 69:37 | tweezers.multi | rate | 1 | $3,600 | no gain measured | random |
| 70:23 | legs.permits | convenience | 5 | $4,700 | 214:08 | best |
| 72:52 | vac.unlock | unlock | 1 | $14,000 | 13:14 | gate |
| 72:52 | legs.walk | friction | 5 | $6,000 | no gain measured | random |
| 74:05 | carry.hookupRange | convenience | 1 | $7,200 | 104:43 | best |
| 75:27 | crew.antRange | convenience | 3 | $9,900 | 32:15 | best |
| 78:27 | crew.bots | unlock | 1 | $19,000 | 47:08 | gate |
| 79:56 | paper.premium | value | 3 | $5,000 | no gain measured | random |
| 80:52 | carry.hopper | friction | 4 | $7,300 | 164:09 | best |
| 82:04 | paper.tileBonus | value | 5 | $10,000 | 42:01 | random |
| 83:56 | paper.cert | cert | 4 | $19,000 | gate | stuck |
| 83:56 | carry.hopper | friction | 5 | $13,000 | no gain measured | random |
| 84:35 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 85:15 | crew.antRate | rate | 6 | $10,000 | 18:00 | best |
| 86:13 | carry.hookupRange | convenience | 2 | $13,000 | 38:28 | random |
| 87:09 | crew.colonies | rate | 7 | $13,000 | 25:19 | best |
| 87:53 | tweezers.multi | rate | 2 | $15,000 | no gain measured | random |
| 88:38 | vac.suction | rate | 1 | $15,000 | 24:47 | best |
| 89:29 | legs.skates | friction | 4 | $13,000 | 111:29 | best |
| 90:49 | vac.range | convenience | 1 | $15,000 | 46:37 | best |
| 92:07 | vac.cone | convenience | 1 | $15,000 | 63:32 | best |
| 93:28 | legs.zipline | convenience | 1 | $16,000 | 69:13 | best |
| 94:51 | vac.range | convenience | 2 | $20,000 | 46:16 | best |
| 96:15 | vac.cone | convenience | 2 | $20,000 | 53:18 | best |
| 97:29 | crew.antRange | convenience | 4 | $25,000 | 33:17 | best |
| 99:12 | fork.range | convenience | 2 | $25,000 | 160:48 | best |
| 100:29 | paper.raise | value | 7 | $30,000 | 16:32 | best |
| 100:59 | vac.suction | rate | 2 | $26,000 | 19:36 | best |
| 102:04 | crew.fleet | rate | 1 | $26,000 | 25:35 | best |
| 103:26 | paper.tips | value | 2 | $30,000 | 28:05 | best |
| 104:41 | legs.permits | convenience | 6 | $20,000 | 264:34 | best |
| 105:21 | paper.cert | cert | 5 | $80,000 | gate | gate |
| 106:26 | paper.zoneBonus | value | 3 | $30,000 | 30:46 | best |
| 107:37 | crew.fleet | rate | 2 | $30,000 | 30:51 | random |
| 108:34 | vac.suction | rate | 3 | $34,000 | 20:10 | best |
| 109:19 | vac.range | convenience | 3 | $30,000 | 35:47 | best |
| 110:08 | vac.range | convenience | 4 | $30,000 | 30:10 | best |
| 110:52 | vac.cone | convenience | 3 | $30,000 | 32:49 | best |
| 111:22 | crew.posts | unlock | 1 | $100,000 | 54:28 | gate |
| 111:22 | carry.hookupRange | convenience | 3 | $30,000 | 23:01 | best |
| 114:48 | paper.cert | cert | 6 | $150,000 | gate | gate |
| 115:42 | vac.suction | rate | 4 | $40,000 | 17:30 | best |
| 116:12 | vac.suction | rate | 5 | $40,000 | 20:53 | best |
| 116:42 | vac.suction | rate | 6 | $40,000 | 14:04 | best |
| 117:13 | crew.botSpeed | rate | 1 | $40,000 | 20:55 | best |
| 118:06 | crew.botWidth | rate | 1 | $40,000 | 22:11 | best |
| 118:41 | vac.cone | convenience | 4 | $40,000 | 23:12 | best |
| 119:46 | vac.range | convenience | 5 | $50,000 | 38:36 | best |
| 120:49 | paper.premium | value | 4 | $20,000 | no gain measured | random |
| 121:19 | crew.postCount | rate | 1 | $100,000 | 20:37 | best |
| 121:53 | crew.fleet | rate | 3 | $80,000 | 30:33 | best |
| 122:35 | paper.raise | value | 8 | $150,000 | 18:43 | best |
| 123:26 | legs.permits | convenience | 7 | $80,000 | 95:56 | best |
| 124:20 | crew.postRadius | convenience | 1 | $100,000 | 20:10 | best |
| 125:12 | carry.hookupRange | convenience | 4 | $100,000 | 80:46 | best |
| 126:28 | tweezers.speed | rate | 5 | $8,000 | no gain measured | random |
| 126:58 | fork.readout | convenience | 1 | $120,000 | 55:02 | best |
| 128:07 | crew.postCount | rate | 2 | $200,000 | 17:19 | best |
| 130:43 | ride.unlock | unlock | 1 | $400,000 | 28:39 | gate |
| 132:40 | crew.botWidth | rate | 2 | $300,000 | 34:05 | best |
| 134:20 | crew.antRange | convenience | 5 | $300,000 | 42:45 | random |
| 136:36 | paper.seniority | value | 1 | $400,000 | 18:32 | best |
| 138:11 | ride.deck | rate | 1 | $400,000 | 38:50 | best |
| 139:09 | ride.speed | rate | 1 | $400,000 | 39:19 | best |
| 140:19 | paper.seniority | value | 2 | $500,000 | 19:01 | best |
| 141:47 | tweezers.multi | rate | 3 | $500,000 | 141:11 | random |
| 143:22 | carry.rideHopper | friction | 1 | $400,000 | 186:17 | best |
| 144:48 | crew.planner | convenience | 1 | $500,000 | 37:12 | best |
| 146:20 | crew.postRadius | convenience | 2 | $500,000 | 33:33 | best |
| 147:17 | paper.tips | value | 3 | $600,000 | 23:39 | random |
| 149:21 | carry.rideHopper | friction | 2 | $500,000 | 101:51 | best |
| 151:42 | crew.fleet | rate | 4 | $600,000 | 26:20 | best |
| 154:08 | ride.deck | rate | 2 | $600,000 | 54:01 | random |
| 157:37 | paper.cert | cert | 7 | $1,500,000 | gate | gate |
| 158:27 | ride.speed | rate | 2 | $600,000 | 25:01 | random |
| 159:57 | tweezers.speed | rate | 6 | $500,000 | no gain measured | random |
| 161:09 | paper.raise | value | 9 | $600,000 | 12:52 | best |
| 162:05 | crew.botSpeed | rate | 2 | $700,000 | 26:34 | best |
| 163:05 | crew.postPull | rate | 1 | $800,000 | 34:18 | best |
| 164:29 | crew.postRadius | convenience | 3 | $1,200,000 | 28:56 | best |
| 166:28 | ride.deck | rate | 3 | $1,500,000 | 20:11 | random |
| 167:28 | crew.postCount | rate | 3 | $1,500,000 | 39:28 | best |
| 170:24 | paper.cert | cert | 8 | $4,000,000 | gate | gate |
| 174:00 | paper.seniority | value | 3 | $2,000,000 | 22:47 | random |
| 174:36 | crew.botSpeed | rate | 3 | $3,500,000 | 62:47 | random |
| 175:48 | crew.postPull | rate | 2 | $2,000,000 | 32:35 | best |
| 176:58 | carry.rideHopper | friction | 3 | $2,000,000 | 24:02 | best |
| 178:29 | ride.speed | rate | 3 | $2,500,000 | 22:01 | best |
| 178:29 | paper.raise | value | 10 | $4,000,000 | 23:02 | best |
| 179:47 | crew.botWidth | rate | 3 | $2,500,000 | 29:23 | best |
| 181:57 | crew.postPull | rate | 3 | $5,000,000 | 62:55 | best |
| 184:07 | crew.postRadius | convenience | 4 | $6,000,000 | 51:40 | best |
| 187:27 | crew.flies | unlock | 1 | $10,000,000 | 25:14 | gate |
| 190:23 | paper.cert | cert | 9 | $12,000,000 | gate | gate |
| 192:45 | paper.seniority | value | 4 | $8,000,000 | 18:06 | best |
| 192:45 | paper.premium | value | 5 | $1,000,000 | no gain measured | random |
| 194:42 | crew.flag | unlock | 1 | $15,000,000 | no gain measured | gate |
| 196:32 | carry.rideHopper | friction | 4 | $8,000,000 | 266:56 | best |
| 199:39 | paper.seniority | value | 5 | $10,000,000 | 27:11 | best |
| 201:54 | paper.raise | value | 11 | $10,000,000 | 24:51 | best |
| 204:32 | crew.fleet | rate | 5 | $10,000,000 | 26:59 | best |
| 207:24 | crew.swarm | rate | 1 | $10,000,000 | 37:12 | best |
| 209:37 | crew.swarm | rate | 2 | $10,000,000 | 54:18 | random |
| 212:40 | fork.range | convenience | 3 | $10,000,000 | no gain measured | random |
| 213:11 | paper.seniority | value | 6 | $20,000,000 | 10:31 | best |
| 213:41 | legs.permits | convenience | 8 | $8,000,000 | 36:44 | best |
| 214:53 | crew.swarm | rate | 3 | $10,000,000 | 25:29 | best |
| 215:23 | carry.rideHopper | friction | 5 | $12,000,000 | 29:03 | best |
| 216:51 | carry.hookupRange | convenience | 5 | $10,000,000 | 144:01 | random |
| 218:23 | crew.botSpeed | rate | 4 | $12,000,000 | 38:21 | random |
| 219:21 | crew.swarm | rate | 4 | $12,000,000 | 22:28 | best |
| 220:27 | crew.swarm | rate | 5 | $12,000,000 | 22:09 | best |
| 221:55 | crew.swarm | rate | 6 | $15,000,000 | 23:55 | best |
| 222:59 | crew.postPull | rate | 4 | $15,000,000 | 31:25 | best |
| 224:22 | fan.unlock | unlock | 1 | $50,000,000 | 12:09 | gate |
| 225:59 | crew.postCount | rate | 4 | $20,000,000 | 25:29 | best |
| 226:57 | carry.rideHopper | friction | 6 | $20,000,000 | 86:13 | best |
| 228:22 | paper.raise | value | 12 | $50,000,000 | 33:29 | best |
| 231:39 | paper.tips | value | 4 | $50,000,000 | 50:21 | best |
| 234:49 | fan.length | rate | 1 | $50,000,000 | 62:40 | best |
| 238:21 | fan.cooldown | rate | 1 | $50,000,000 | 52:53 | best |
| 240:43 | fan.length | rate | 2 | $50,000,000 | 52:45 | random |
| 242:14 | paper.seniority | value | 7 | $60,000,000 | 29:53 | best |
| 243:48 | fan.cooldown | rate | 2 | $50,000,000 | 27:29 | random |
| 245:07 | fan.width | rate | 1 | $50,000,000 | 28:27 | best |
| 245:51 | crew.postRadius | convenience | 5 | $50,000,000 | 57:57 | best |
| 248:09 | fan.width | rate | 2 | $60,000,000 | 34:46 | best |
| 250:53 | paper.seniority | value | 8 | $80,000,000 | 11:14 | random |
| 251:28 | paper.seniority | value | 9 | $100,000,000 | 13:25 | best |
| 253:50 | paper.raise | value | 13 | $80,000,000 | 10:58 | best |

Median gap between purchases: 32 s in the first 30 minutes, 60 s after. Median payback of rate and value levels: 20:24.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house first.inlet | 19:18 | 19:22 |
| steady house first.cert2 | 19:23 | 19:27 |
| steady house first.crew | 21:46 | 21:49 |
| steady house share.0:30 | 0.143% | 0.147% |
| steady house share.1:00 | 0.889% | 0.857% |
| steady house share.2:00 | 8.050% | 6.483% |
| steady house player.share | 54.2% (from 92 min) | 56.6% (from 222 min) |
| steady house cadence.0-30 | 34 s | 32 s |
| steady house cadence.max | 2:11 | 3:36 |
| steady house novelty.median | 3:25 | 4:13 |
| steady house novelty.max | 12:17 | 15:55 |
| steady house payback.rise | 0-30: 6:43; 30-60: 13:46; 60-90: 23:09; 90-120: 19:30 | 0-30: 6:48; 30-60: 13:14; 60-90: 18:00; 90-120: 20:54; 120-150: 22:08; 150-180: 26:27; 180-210: 27:11; 210-240: 28:27 |
| steady house payback.outliers | 0 of 72 | 0 of 114 |
| steady house payback.later | 8 bought, 7 of them on the random fifth | 12 bought, 10 of them on the random fifth |
| steady house tool.ahead | brush 4.72x, scraper 1.77x, vac 1.54x, Glazier 1.45x | brush 4.72x, scraper 1.35x, vac 1.61x, Glazier 1.49x |
| steady house removal.rising | 4.8 < 18.8 < 51.3 < 69.2 < 118.1 < 203.1 < 280.6 < 401.8 < 521.9 < 562.4 < 823.8 < 1158.9 /s | 5 < 20 < 52 < 68 < 111 < 192 < 272 < 405 < 452 < 511 < 639 < 668 < 1049 < 1481 < 1767 < **1545** < 2440 < **2320** < 3625 < **3107** < 3740 < **3683** < 5045 < **4624** < 4755 < 5829 /s |
| steady house tickets.pace | 18 by 122:00, one every 6:43; 22 done | 36 by 267:22, one every 6:45; 34 done |
| steady house finds.pace | 12 by 122:00, one every 10:10 | 24 by 267:22, one every 11:08 |
| steady house loops.15 | longest gap 8:20 | longest gap 12:44 |
| steady house loops.45 | longest gap 13:54 | longest gap 14:40 |
| steady house stars.share | 69 by 122:00 (45%); 10 perks taken | 169 by 267:22 (75%); 17 perks taken |
| steady 11 buys.30 | 51 | 50 |
| steady 11 first.inlet | 16:09 | 18:51 |
| steady 11 first.cert2 | 19:22 | 19:00 |
| steady 11 first.crew | 21:08 | 21:16 |
| steady 11 share.0:30 | 0.150% | 0.149% |
| steady 11 share.1:00 | 0.968% | 0.915% |
| steady 11 share.2:00 | 8.558% | 6.828% |
| steady 11 player.share | 56.6% (from 92 min) | 56.4% (from 167 min) |
| steady 11 cadence.0-30 | 34 s | 32 s |
| steady 11 cadence.max | 2:50 | 4:01 |
| steady 11 novelty.median | 3:09 | 4:12 |
| steady 11 novelty.max | 11:01 | 15:35 |
| steady 11 payback.rise | 0-30: 6:59; 30-60: 13:49; 60-90: 20:21; 90-120: 19:26 | 0-30: 7:02; 30-60: 11:37; 60-90: 19:09; 90-120: 17:34; 120-150: 20:42; 150-180: 32:25; 180-210: 26:47; 210-240: 39:27 |
| steady 11 payback.outliers | 0 of 74 | 0 of 114 |
| steady 11 payback.later | 9 bought, 7 of them on the random fifth | 12 bought, 10 of them on the random fifth |
| steady 11 tool.ahead | brush 3.82x, scraper 2.09x, vac 1.60x, Glazier 1.25x | brush 3.82x, scraper 1.80x, vac 2.22x, Glazier 1.39x |
| steady 11 removal.rising | 4.7 < 20.3 < 53.8 < 72.7 < 133.1 < 222.0 < 305.0 < 426.3 < 528.4 < 623.0 < 898.9 < 1193.0 /s | 5 < 22 < 52 < 71 < 121 < 209 < 281 < 389 < 493 < 534 < 631 < 768 < 1185 < 1587 < 1730 < 2095 < 2590 < **2397** < 3621 < 3642 < **2900** < 3616 < 4503 < 5350 < **4886** < 5745 /s |
| steady 11 tickets.pace | 18 by 122:00, one every 6:42; 21 done | 36 by 265:57, one every 6:42; 33 done |
| steady 11 finds.pace | 12 by 122:00, one every 10:10 | 24 by 265:57, one every 11:05 |
| steady 11 loops.15 | longest gap 8:13 | longest gap 9:12 |
| steady 11 loops.45 | longest gap 11:56 | longest gap 14:55 |
| steady 11 stars.share | 70 by 122:00 (45%); 10 perks taken | 160 by 265:57 (71%); 16 perks taken |
| steady 22 first.inlet | 19:47 | 18:17 |
| steady 22 first.cert2 | 18:50 | 20:08 |
| steady 22 first.crew | 20:48 | 22:34 |
| steady 22 share.0:30 | 0.137% | 0.135% |
| steady 22 share.1:00 | 0.856% | 0.807% |
| steady 22 share.2:00 | 7.538% | 6.686% |
| steady 22 player.share | 55.5% (from 91 min) | 56.8% (from 184 min) |
| steady 22 cadence.0-30 | 35 s | 34 s |
| steady 22 cadence.max | 2:14 | 4:40 |
| steady 22 novelty.median | 3:17 | 4:05 |
| steady 22 novelty.max | 11:46 | 15:31 |
| steady 22 payback.rise | 0-30: 6:53; 30-60: 12:46; 60-90: 18:03; 90-120: 19:08 | 0-30: 6:46; 30-60: 12:59; 60-90: 14:57; 90-120: 20:43; 120-150: 23:02; 150-180: 35:55; 180-210: 28:34; 210-240: 29:47 |
| steady 22 payback.outliers | 0 of 71 | 0 of 114 |
| steady 22 payback.later | 11 bought, 11 of them on the random fifth | 12 bought, 12 of them on the random fifth |
| steady 22 tool.ahead | brush 3.79x, scraper 2.03x, vac 2.03x | brush 3.79x, scraper 1.48x, vac 1.60x, Glazier 1.33x |
| steady 22 removal.rising | 4.6 < 19.8 < 47.1 < 67.5 < 124.9 < 184.2 < 249.1 < 395.6 < 478.3 < 574.5 < 736.1 < 1065.1 /s | 5 < 21 < 45 < 70 < 113 < 169 < 273 < 390 < 503 < 532 < 615 < 766 < 1156 < 1699 < **1647** < 1945 < 2408 < 2771 < 3753 < **3129** < **3096** < 4313 < 5219 < **5189** < 5821 < 5930 /s |
| steady 22 tickets.pace | 17 by 122:00, one every 7:16; 21 done | 36 by 262:09, one every 6:37; 33 done |
| steady 22 finds.pace | 12 by 122:00, one every 10:10 | 24 by 262:09, one every 10:55 |
| steady 22 loops.15 | longest gap 7:41 | longest gap 9:21 |
| steady 22 loops.45 | longest gap 12:25 | longest gap 14:27 |
| steady 22 stars.share | 68 by 122:00 (44%); 10 perks taken | 161 by 262:09 (71%); 16 perks taken |
| steady 33 first.inlet | 14:51 | 15:04 |
| steady 33 first.cert2 | 18:42 | 18:27 |
| steady 33 first.crew | 20:23 | 20:20 |
| steady 33 share.0:30 | 0.154% | 0.151% |
| steady 33 share.1:00 | 0.900% | 0.874% |
| steady 33 share.2:00 | 8.017% | 7.275% |
| steady 33 player.share | 52.2% (from 85 min) | 54.9% (from 205 min) |
| steady 33 cadence.0-30 | 31 s | 32 s |
| steady 33 cadence.max | 2:13 | 4:37 |
| steady 33 novelty.median | 2:43 | 3:21 |
| steady 33 novelty.max | 11:32 | 13:34 |
| steady 33 payback.rise | 0-30: 7:49; 30-60: 13:18; 60-90: 20:07; 90-120: 18:38 | 0-30: 7:47; 30-60: 13:23; 60-90: 22:43; 90-120: 20:57; 120-150: 20:37; 150-180: 27:46; 180-210: 26:46; 210-240: 40:08 |
| steady 33 payback.outliers | 0 of 72 | 0 of 114 |
| steady 33 tool.ahead | brush 4.07x, scraper 1.83x, vac 1.52x, Glazier 1.20x | brush 4.07x, scraper 1.65x, vac 1.53x, Glazier 1.14x |
| steady 33 removal.rising | 4.8 < 25.1 < 50.7 < 70.5 < 128.0 < 192.2 < 300.2 < 415.6 < 527.0 < 641.6 < 790.9 < 1051.0 /s | 5 < 24 < 50 < 71 < 116 < 191 < 297 < 441 < 471 < 570 < 698 < 875 < 1312 < 1843 < **1568** < 2042 < 2176 < 3480 < **3249** < 3417 < **3153** < 4186 < 4740 < 5051 < 5865 < **5447** /s |
| steady 33 tickets.pace | 18 by 122:00, one every 6:43; 22 done | 36 by 262:32, one every 6:36; 33 done |
| steady 33 finds.pace | 11 by 122:00, one every 11:05 | 24 by 262:32, one every 10:56 |
| steady 33 loops.15 | longest gap 8:56 | longest gap 11:09 |
| steady 33 loops.45 | longest gap 10:20 | longest gap 14:54 |
| steady 33 stars.share | 69 by 122:00 (45%); 10 perks taken | 160 by 262:32 (71%); 16 perks taken |
| steady 44 buys.30 | 50 | 49 |
| steady 44 first.inlet | 19:14 | 18:58 |
| steady 44 first.cert2 | 19:39 | 19:05 |
| steady 44 first.crew | 21:29 | 21:07 |
| steady 44 share.0:30 | 0.138% | 0.149% |
| steady 44 share.1:00 | 0.819% | 0.909% |
| steady 44 share.2:00 | 7.639% | 7.161% |
| steady 44 player.share | 56.1% (from 92 min) | 55.0% (from 167 min) |
| steady 44 cadence.0-30 | 34 s | 33 s |
| steady 44 cadence.max | 115.1 s | 4:15 |
| steady 44 novelty.median | 3:18 | 4:12 |
| steady 44 novelty.max | 13:09 | 14:13 |
| steady 44 payback.rise | 0-30: 8:10; 30-60: 12:53; 60-90: 18:01; 90-120: 18:45 | 0-30: 7:16; 30-60: 11:33; 60-90: 15:35; 90-120: 16:13; 120-150: 26:59; 150-180: 30:28; 180-210: 28:27; 210-240: 26:38 |
| steady 44 payback.outliers | 0 of 71 | 0 of 114 |
| steady 44 payback.later | 11 bought, 9 of them on the random fifth | 12 bought, 9 of them on the random fifth |
| steady 44 tool.ahead | brush 3.88x, scraper 1.29x, vac 1.55x, Glazier 0.81x | brush 3.88x, scraper 1.71x, vac 1.46x, Glazier 1.48x |
| steady 44 removal.rising | 4.7 < 19.9 < 47.8 < 70.9 < 110.9 < 174.4 < 271.5 < 413.2 < 502.5 < 605.3 < 716.9 < 1061.7 /s | 5 < 22 < 51 < 72 < 120 < 206 < 309 < 428 < 506 < 520 < 635 < 876 < 1405 < 1712 < **1345** < 2014 < 2164 < 2630 < 3679 < **2942** < 3879 < 4028 < 4275 < 5128 < **5004** < 6057 /s |
| steady 44 tickets.pace | 18 by 122:00, one every 6:51; 20 done | 36 by 264:35, one every 6:41; 33 done |
| steady 44 finds.pace | 10 by 122:00, one every 12:12 | 24 by 264:35, one every 11:01 |
| steady 44 loops.15 | longest gap 9:20 | longest gap 10:47 |
| steady 44 loops.45 | longest gap 11:00 | longest gap 15:18 |
| steady 44 stars.share | 65 by 122:00 (42%); 10 perks taken | 160 by 264:35 (71%); 16 perks taken |
| expert house share.0:30 | 0.294% | 0.293% |
| expert house share.1:00 | 2.278% | 2.289% |
| expert 11 share.0:30 | 0.301% | 0.286% |
| expert 11 share.1:00 | 2.366% | 2.179% |
| expert 22 share.0:30 | 0.310% | 0.301% |
| expert 22 share.1:00 | 2.156% | 2.198% |
| expert 33 share.0:30 | 0.316% | 0.297% |
| expert 33 share.1:00 | 2.247% | 2.315% |
| expert 44 share.0:30 | 0.288% | 0.277% |
| expert 44 share.1:00 | 2.260% | 2.119% |
| casual house share.0:30 | 0.032% | 0.031% |
| casual house share.1:00 | 0.255% | 0.251% |
| casual 11 share.0:30 | 0.038% | 0.030% |
| casual 11 share.1:00 | 0.263% | 0.260% |
| casual 22 share.0:30 | 0.033% | 0.032% |
| casual 22 share.1:00 | 0.253% | 0.244% |
| casual 33 share.1:00 | 0.260% | 0.254% |
| casual 44 share.0:30 | 0.032% | 0.031% |
| casual 44 share.1:00 | 0.251% | 0.243% |
| best house share.2:00 vs reference | 0.90x | 1.01x |
| best 11 share.2:00 vs reference | 0.96x | 1.03x |
| best 22 share.2:00 vs reference | 0.95x | 0.93x |
| best 33 share.2:00 vs reference | 0.90x | 1.01x |
| best 44 share.2:00 vs reference | 1.03x | 0.97x |
| cheapest house share.2:00 vs reference | 0.65x | 0.86x |
| cheapest 11 share.2:00 vs reference | 0.62x | 0.80x |
| cheapest 22 share.2:00 vs reference | 0.75x | 0.79x |
| cheapest 33 share.2:00 vs reference | 0.76x | 0.75x |
| cheapest 44 share.2:00 vs reference | 0.69x | 0.73x |
| random house share.2:00 vs reference | 0.65x | 0.84x |
| random 11 share.2:00 vs reference | 0.59x | 0.79x |
| random 22 share.2:00 vs reference | 0.75x | 0.73x |
| random 33 share.2:00 vs reference | 0.64x | 0.71x |
| random 44 share.2:00 vs reference | 0.65x | 0.73x |
| saver house share.2:00 vs reference | 0.92x | 1.02x |
| saver 11 share.2:00 vs reference | 0.89x | 0.90x |
| saver 22 share.2:00 vs reference | 1.06x | 0.93x |
| saver 33 share.2:00 vs reference | 0.97x | 0.84x |
| saver 44 share.2:00 vs reference | 1.00x | 0.86x |
| rusher house share.2:00 vs reference | 0.93x | 1.00x |
| rusher 11 share.2:00 vs reference | 0.94x | 1.09x |
| rusher 22 share.2:00 vs reference | 1.03x | 1.13x |
| rusher 33 share.2:00 vs reference | 1.02x | 1.11x |
| rusher 44 share.2:00 vs reference | 1.05x | 1.12x |
| nocrew house share.2:00 vs reference | 0.63x | 0.72x |
| nocrew 11 share.2:00 vs reference | 0.66x | 0.67x |
| nocrew 22 share.2:00 vs reference | 0.58x | 0.69x |
| nocrew 33 share.2:00 vs reference | 0.65x | 0.58x |
| nocrew 44 share.2:00 vs reference | 0.66x | 0.63x |
| manager house share.2:00 vs reference | 0.33x | 0.39x |
| manager 11 share.2:00 vs reference | 0.33x | 0.38x |
| manager 33 share.2:00 vs reference | 0.33x | 0.34x |
| manager 44 share.2:00 vs reference | 0.35x | 0.31x |
| completionist house share.2:00 vs reference | 0.95x | 1.12x |
| completionist 11 share.2:00 vs reference | 0.86x | 1.09x |
| completionist 22 share.2:00 vs reference | 1.10x | 1.14x |
| completionist 33 share.2:00 vs reference | 0.94x | 0.99x |
| steady house share.3:00 | (new) | 26.734% |
| steady house share.4:00 | (new) | 72.234% |
| steady house finish | (new) | 4:27:22 |
| steady house cadence.30-180 | (new) | 54 s |
| steady house cadence.180+ | (new) | 97 s |
| steady house catalog.last | (new) | 232 of 232 levels; the last at 4:13:50, 84.580% |
| steady 11 share.3:00 | (new) | 28.950% |
| steady 11 share.4:00 | (new) | 74.084% |
| steady 11 finish | (new) | 4:25:57 |
| steady 11 cadence.30-180 | (new) | 54 s |
| steady 11 cadence.180+ | (new) | 107 s |
| steady 11 catalog.last | (new) | 232 of 232 levels; the last at 4:11:45, 85.697% |
| steady 22 share.3:00 | (new) | 28.890% |
| steady 22 share.4:00 | (new) | 76.061% |
| steady 22 finish | (new) | 4:22:09 |
| steady 22 cadence.30-180 | (new) | 54 s |
| steady 22 cadence.180+ | (new) | 93 s |
| steady 22 catalog.last | (new) | 232 of 232 levels; the last at 4:07:41, 83.881% |
| steady 33 share.3:00 | (new) | 30.997% |
| steady 33 share.4:00 | (new) | 76.446% |
| steady 33 finish | (new) | 4:22:32 |
| steady 33 cadence.30-180 | (new) | 54 s |
| steady 33 cadence.180+ | (new) | 107 s |
| steady 33 catalog.last | (new) | 232 of 232 levels; the last at 4:09:08, 86.351% |
| steady 44 share.3:00 | (new) | 28.687% |
| steady 44 share.4:00 | (new) | 74.390% |
| steady 44 finish | (new) | 4:24:35 |
| steady 44 cadence.30-180 | (new) | 54 s |
| steady 44 cadence.180+ | (new) | 98 s |
| steady 44 catalog.last | (new) | 232 of 232 levels; the last at 4:10:42, 84.742% |
| expert house finish | (new) | 3:27:15 |
| expert 11 finish | (new) | 3:23:25 |
| expert 22 finish | (new) | 3:22:35 |
| expert 33 finish | (new) | 3:23:22 |
| expert 44 finish | (new) | 3:22:05 |
| casual house finish | (new) | 6:14:36 |
| casual 11 finish | (new) | 6:10:19 |
| casual 22 finish | (new) | 6:13:12 |
| casual 33 finish | (new) | 6:06:28 |
| casual 44 finish | (new) | 6:11:42 |
| best house finish | (new) | 4:22:41 |
| best 11 finish | (new) | 4:25:11 |
| best 22 finish | (new) | 4:23:56 |
| best 33 finish | (new) | 4:16:55 |
| best 44 finish | (new) | 4:22:36 |
| cheapest house finish | (new) | 4:37:47 |
| cheapest 11 finish | (new) | 4:39:23 |
| cheapest 22 finish | (new) | 4:38:31 |
| cheapest 33 finish | (new) | 4:34:51 |
| cheapest 44 finish | (new) | 4:38:24 |
| random house finish | (new) | 4:39:01 |
| random 11 finish | (new) | 4:42:57 |
| random 22 finish | (new) | 4:39:26 |
| random 33 finish | (new) | 4:42:10 |
| random 44 finish | (new) | 4:39:09 |
| saver house finish | (new) | 4:23:01 |
| saver 11 finish | (new) | 4:26:43 |
| saver 22 finish | (new) | 4:27:59 |
| saver 33 finish | (new) | 4:29:34 |
| saver 44 finish | (new) | 4:23:28 |
| rusher house finish | (new) | 4:16:08 |
| rusher 11 finish | (new) | 4:07:10 |
| rusher 22 finish | (new) | 4:15:53 |
| rusher 33 finish | (new) | 4:09:35 |
| rusher 44 finish | (new) | 4:05:17 |
| nocrew house finish | (new) | 7:12:08 |
| nocrew 11 finish | (new) | 6:53:18 |
| nocrew 22 finish | (new) | 6:42:59 |
| nocrew 33 finish | (new) | 6:45:37 |
| nocrew 44 finish | (new) | 6:47:52 |
| manager house finish | (new) | not by 10:00:00 |
| manager 11 finish | (new) | not by 10:00:00 |
| manager 22 finish | (new) | not by 10:00:00 |
| manager 33 finish | (new) | not by 10:00:00 |
| manager 44 finish | (new) | not by 10:00:00 |
| completionist house finish | (new) | 4:17:35 |
| completionist 11 finish | (new) | 4:12:54 |
| completionist 22 finish | (new) | 4:15:28 |
| completionist 33 finish | (new) | 4:10:13 |
| completionist 44 finish | (new) | 4:18:46 |
