# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **18 missed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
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
| at least 25 purchases by minute 30 | 49 | 50 | 49 | 50 | 50 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:22 | 18:51 | 18:17 | 15:04 | 18:58 | met |
| zone 2 certificate by about minute 20 (22:00) | 19:27 | 19:00 | 20:08 | 18:27 | 19:05 | met |
| first crew placed between minutes 18 and 30 | 21:49 | 21:16 | 22:34 | 20:21 | 21:07 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.145% | 0.149% | 0.139% | 0.150% | 0.146% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.829% | 0.914% | 0.779% | 0.941% | 0.967% | met |
| share removed at 2:00 between 4% and 10% | 6.785% | 7.413% | 6.322% | 6.876% | 7.692% | met |
| share removed at 3:00 between 18% and 34% | 27.903% | 32.364% | 28.685% | 29.754% | 30.413% | met |
| share removed at 4:00 between 55% and 80% | 76.379% | 84.508% | 79.607% | 81.263% | 79.810% | **MISSED** |
| the finish (the bell) between 4:15 and 5:00 | 4:20:03 | 4:12:28 | 4:16:27 | 4:15:21 | 4:16:53 | **MISSED** |
| player's own work at least 40% of removal in every 30-minute window | 54.9% (from 29 min) | 57.8% (from 25 min) | 52.5% (from 209 min) | 58.4% (from 90 min) | 60.7% (from 208 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 32 s | 32 s | 34 s | 31 s | 33 s | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 51 s | 49 s | 55 s | 54 s | 52 s | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 102 s | 80 s | 93 s | 91 s | 96 s | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | 3:33 | 4:29 | 4:29 | 4:18 | 5:04 | not met (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 232 of 232 levels; the last at 4:09:21, 87.453% | 232 of 232 levels; the last at 4:00:28, 85.134% | 232 of 232 levels; the last at 4:05:31, 86.187% | 232 of 232 levels; the last at 4:02:27, 85.111% | 232 of 232 levels; the last at 4:05:23, 86.175% | met |
| something new: median gap 8 minutes or less | 4:24 | 3:43 | 3:59 | 3:47 | 3:20 | met |
| something new: no gap longer than 15 minutes | 17:25 | 13:25 | 12:53 | 14:19 | 14:21 | **MISSED** (open until the M5 exit, D160) |
| no payback under 20 s at purchase | 38.2 s | 99.4 s | 108.5 s | 99.4 s | 99.4 s | met |
| median payback a minute or two at the start (first 5 minutes) | 84.0 s | 106.0 s | 115.7 s | 103.2 s | 106.0 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:43; 30-60: 13:32; 60-90: 15:16; 90-120: 21:16; 120-150: 31:37; 150-180: 38:34; 180-210: 35:46; 210-240: 31:58 | 0-30: 7:02; 30-60: 14:20; 60-90: 21:16; 90-120: 19:56; 120-150: 30:31; 150-180: 39:54; 180-210: 35:51; 210-240: 27:43 | 0-30: 6:45; 30-60: 13:51; 60-90: 17:25; 90-120: 20:30; 120-150: 25:57; 150-180: 41:11; 180-210: 27:48; 210-240: 39:34 | 0-30: 8:20; 30-60: 12:09; 60-90: 17:26; 90-120: 18:27; 120-150: 34:06; 150-180: 45:46; 180-210: 33:56; 210-240: 35:22 | 0-30: 7:13; 30-60: 13:05; 60-90: 19:33; 90-120: 18:32; 120-150: 22:21; 150-180: 43:39; 180-210: 31:12; 210-240: 35:13 | **MISSED** (open until the M5 exit, D160) |
| no level over 3x the median payback of its half hour | 0 of 114 | 2 of 114: crew.postPull 3 at 170:07 3.4x, crew.botSpeed 4 at 185:23 3.1x | 1 of 114: crew.postPull 3 at 175:31 3.3x | 0 of 114 | 0 of 114 | **MISSED** |
| levels whose worth is not income are not judged by payback (hand orders and the last sprinkle: stars and tips) *(reported)* | 12 bought, 11 of them on the random fifth | 12 bought, 10 of them on the random fifth | 12 bought, 12 of them on the random fifth | 12 bought, 10 of them on the random fifth | 12 bought, 9 of them on the random fifth | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 0 bought | 0 bought | 0 bought | 0 bought | 0 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.72x, scraper 1.69x, vac 1.40x, Glazier 1.36x | brush 3.82x, scraper 1.51x, vac 1.81x, Glazier 1.50x | brush 3.79x, scraper 1.61x, vac 1.44x, Glazier 1.18x | brush 4.07x, scraper 1.72x, vac 1.59x, Glazier 1.58x | brush 3.88x, scraper 1.28x, vac 1.57x, Glazier 1.68x | not met (reported) |
| removal rate rises from each ten-minute window to the next until Last Call | 5 < 20 < 51 < 62 < 127 < 170 < 283 < 369 < 455 < 528 < 621 < 863 < 1162 < 1503 < 1641 < 1821 < 2372 < 2558 < 3178 < 3571 < 3812 < 4424 < 5645 < **4752** < 6164 /s | 5 < 22 < 52 < 70 < 123 < 207 < 289 < 421 < 544 < 590 < 703 < 856 < 1421 < 1599 < 1921 < 2382 < 2671 < 3071 < 3416 < 3664 < 4088 < 5199 < 6075 < **4861** < 6892 /s | 5 < 21 < 48 < 67 < 111 < 157 < 248 < 341 < 435 < 506 < 631 < 741 < 1094 < 1483 < 1541 < 2119 < 2685 < 2786 < 3468 < 3769 < 4003 < 5071 < **5063** < 5289 < 6668 /s | 5 < 24 < 49 < 70 < 126 < 218 < 276 < 456 < 483 < **460** < 661 < 772 < 1306 < 1619 < 1770 < 1965 < 2525 < 2795 < 3361 < 3660 < 3914 < 5198 < 5843 < **4994** < 7477 /s | 5 < 22 < 50 < 79 < 122 < 229 < 294 < 473 < 515 < 588 < 707 < 944 < 1271 < 1487 < 2024 < 2232 < 2521 < **2362** < 3328 < **3109** < 3798 < 4442 < 5008 < 6178 < 6440 /s | **MISSED** (open until the M5 exit, D160) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 260:03, one every 6:37; 34 done | 36 by 252:28, one every 6:23; 33 done | 36 by 256:27, one every 6:32; 34 done | 36 by 255:21, one every 6:28; 33 done | 36 by 256:53, one every 6:33; 33 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 24 by 260:03, one every 10:50 | 23 by 252:28, one every 10:59 | 25 by 256:27, one every 10:15 | 24 by 255:21, one every 10:38 | 24 by 256:53, one every 10:42 | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 9:58 | longest gap 13:47 | longest gap 9:18 | longest gap 12:20 | longest gap 13:30 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 14:28 | longest gap 14:09 | longest gap 13:58 | longest gap 16:11 | longest gap 13:30 | met |
| the reference earns about two thirds to three quarters of a complete run's 226 stars (over the whole run) | 169 by 260:03 (75%); 17 perks taken | 158 by 252:28 (70%); 16 perks taken | 172 by 256:27 (76%); 18 perks taken | 160 by 255:21 (71%); 16 perks taken | 160 by 256:53 (71%); 16 perks taken | **MISSED** |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- The removal rate is read in ten-minute windows that end before Last Call begins; a window that falls is shown in bold.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:00 | 2:32 | 19:27 | 21:49 | 38:59 | 20 / 49 | 0.145% | 0.829% | 27.9% | 4:19:06 | 4:20:03 | 54.9% |
| steady | 11 | 3:16 | 2:40 | 19:00 | 21:16 | 37:49 | 20 / 50 | 0.149% | 0.914% | 32.4% | 4:11:43 | 4:12:28 | 57.8% |
| steady | 22 | 3:11 | 2:40 | 20:08 | 22:34 | 38:28 | 20 / 49 | 0.139% | 0.779% | 28.7% | 4:15:41 | 4:16:27 | 52.5% |
| steady | 33 | 3:18 | 2:43 | 18:27 | 20:21 | 37:37 | 21 / 50 | 0.150% | 0.941% | 29.8% | 4:14:31 | 4:15:21 | 58.4% |
| steady | 44 | 3:16 | 2:41 | 19:05 | 21:07 | 29:17 | 21 / 50 | 0.146% | 0.967% | 30.4% | 4:15:55 | 4:16:53 | 60.7% |
| expert | house | 1:59 | 1:44 | 10:58 | 14:56 | 32:50 | 27 / 58 | 0.300% | 2.086% | 71.6% | 3:19:43 | 3:20:45 | 60.8% |
| expert | 11 | 1:59 | 1:44 | 10:47 | 15:34 | 33:19 | 26 / 56 | 0.284% | 2.299% | 66.9% | 3:22:21 | 3:23:17 | 61.5% |
| expert | 22 | 1:59 | 1:44 | 10:49 | 15:29 | 33:18 | 26 / 57 | 0.295% | 2.250% | 66.3% | 3:24:03 | 3:25:04 | 59.4% |
| expert | 33 | 1:59 | 1:45 | 11:05 | 15:24 | 32:29 | 27 / 58 | 0.303% | 2.325% | 78.0% | 3:15:21 | 3:16:32 | 61.4% |
| expert | 44 | 1:59 | 1:44 | 10:57 | 15:41 | 33:57 | 26 / 56 | 0.274% | 2.179% | 74.9% | 3:16:23 | 3:17:23 | 61.3% |
| casual | house | 11:33 | 4:56 | 39:44 | 42:25 | 56:40 | 13 / 35 | 0.031% | 0.258% | 7.0% | 6:10:35 | 6:13:49 | 33.3% |
| casual | 11 | 11:33 | 4:56 | 38:14 | 40:57 | 55:59 | 13 / 35 | 0.030% | 0.266% | 7.0% | 6:14:21 | 6:16:23 | 41.0% |
| casual | 22 | 11:33 | 4:56 | 39:59 | 42:57 | 57:34 | 13 / 35 | 0.032% | 0.246% | 7.2% | 6:10:20 | 6:12:43 | 33.9% |
| casual | 33 | 11:33 | 4:57 | 39:32 | 42:14 | 57:19 | 13 / 34 | 0.036% | 0.253% | 7.2% | 6:17:53 | 6:20:15 | 38.3% |
| casual | 44 | 11:33 | 4:57 | 40:01 | 43:28 | 58:14 | 13 / 34 | 0.031% | 0.242% | 7.0% | 6:09:23 | 6:12:22 | 33.6% |

## Policy matrix

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time.

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:20:45 (3:16:32 to 3:25:04) | 0.77x (0.77x to 0.81x) | 17.51% (16.77% to 17.75%) | 2.53x (2.26x to 2.77x) | 0.75x (0.72x to 0.78x) | 0.74x (0.71x to 0.76x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:13:49 (6:12:22 to 6:20:15) | 1.45x (1.44x to 1.49x) | 2.12% (2.07% to 2.16%) | 0.31x (0.27x to 0.34x) | 1.53x (1.48x to 1.58x) | 1.48x (1.45x to 1.54x) | finishes within 6:30 | met |
| Best payback | 4:15:00 (4:08:09 to 4:19:33) | 1.00x (0.95x to 1.01x) | 6.84% (6.53% to 7.02%) | 0.98x (0.89x to 1.03x) | 1.00x (0.96x to 1.04x) | 1.00x (0.99x to 1.03x) | finishes within twice the reference time | met |
| Cheapest first | 4:37:09 (4:33:28 to 4:38:56) | 1.08x (1.05x to 1.10x) | 5.47% (5.10% to 5.56%) | 0.81x (0.71x to 0.81x) | 1.07x (1.03x to 1.09x) | 1.07x (1.07x to 1.11x) | finishes within twice the reference time | met |
| Random purchases | 4:38:00 (4:31:48 to 4:46:00) | 1.08x (1.06x to 1.13x) | 5.11% (4.57% to 5.35%) | 0.74x (0.62x to 0.81x) | 1.08x (1.02x to 1.11x) | 1.09x (1.07x to 1.16x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:21:30 (4:15:12 to 4:27:00) | 1.02x (1.01x to 1.03x) | 6.56% (6.29% to 6.61%) | 0.95x (0.85x to 1.04x) | 1.05x (0.98x to 1.09x) | 1.01x (0.99x to 1.05x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:15:08 (4:05:43 to 4:17:05) | 1.00x (0.94x to 1.01x) | 7.21% (6.96% to 8.11%) | 1.06x (0.90x to 1.18x) | 0.98x (0.95x to 1.01x) | 0.98x (0.95x to 1.03x) | finishes within twice the reference time | met |
| No crew | 7:07:01 (6:55:08 to 8:01:18) | 1.65x (1.62x to 1.87x) | 4.56% (4.21% to 4.67%) | 0.61x (0.59x to 0.73x) | 1.09x (1.04x to 1.15x) | 1.17x (1.12x to 1.19x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 5 cut off at 10:00:00 | - | 2.43% (2.25% to 2.54%) | 0.35x (0.29x to 0.38x) | 1.02x (0.98x to 1.23x) | 1.62x (1.61x to 1.78x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:17:07 (4:06:00 to 4:18:34) | 0.99x (0.96x to 1.02x) | 7.22% (6.93% to 7.38%) | 1.04x (0.90x to 1.16x) | 0.98x (0.95x to 1.03x) | 0.99x (0.95x to 1.03x) | finishes within twice the reference time | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **MISSED** (house 3:46, 11 3:32, 22 4:11, 33 4:28, 44 5:42).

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
| forkCandy | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| stragglerGlow | 7 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| thirdHand | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| ticketRadar | 5 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| swapAnytime | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| chainSweep | 13 | Steady active (the reference), Fast expert, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| handChains | 9 | Steady active (the reference), Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| glintRange | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| rideOnPour | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| fanBounce | 12 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| swarmSplit | 12 | Casual, Cheapest first, Random purchases, Completionist (every ticket and find) |
| botFollow | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| colonyMove | 7 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| postCandy | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| luckyMug | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| earlyLastCall | 11 | Casual, Cheapest first, Random purchases, No crew |

## Second Helping

A Second Helping starts from the reference's house shift, with the 17 perks it held at the bell, on each other seed of the matrix. The reference's must ring the bell before its first shift on the same donut does (the brief: "a faster and different run"), and the no-crew policy's No Crew Second Helping within twice the reference's first shift there (the brief's band for a player who buys no crew). **MISSED** on 11.

| Seed | First shift (reference) | Second Helping (reference) | Change | No Crew (no-crew policy) | Twice the first shift |
|---|---|---|---|---|---|
| 11 | 252:28 | 252:36 **MISSED** | 0.1% | 401:01 | 504:56 |
| 22 | 256:27 | 248:16 | -3.2% | 399:51 | 512:53 |
| 33 | 255:21 | 249:17 | -2.4% | 406:59 | 510:43 |
| 44 | 256:53 | 247:50 | -3.5% | 383:20 | 513:46 |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do (theHair, refund; D178). **Every other plaque was earned.** The reference earns 30 of 33 on the house seed.

| Plaque | Runs that earn it | Players | Earliest | Reference, house seed |
|---|---|---|---|---|
| firstPluck | 55 of 55 | 11 of 11 | 0:01 | 0:01 |
| firstPour | 55 of 55 | 11 of 11 | 0:09 | 0:11 |
| firstPurchase | 55 of 55 | 11 of 11 | 0:10 | 0:12 |
| firstTile | 55 of 55 | 11 of 11 | 1:44 | 2:32 |
| brush | 55 of 55 | 11 of 11 | 1:59 | 3:00 |
| scraper | 55 of 55 | 11 of 11 | 29:17 | 38:59 |
| vac | 50 of 55 | 10 of 11 | 50:42 | 75:29 |
| ride | 50 of 55 | 10 of 11 | 88:54 | 128:12 |
| fan | 50 of 55 | 10 of 11 | 161:26 | 224:38 |
| fork | 55 of 55 | 11 of 11 | 38:14 | 47:55 |
| firstInlet | 55 of 55 | 11 of 11 | 12:06 | 19:22 |
| ants | 50 of 55 | 10 of 11 | 14:46 | 21:12 |
| bots | 50 of 55 | 10 of 11 | 59:17 | 79:53 |
| posts | 50 of 55 | 10 of 11 | 85:36 | 109:49 |
| flies | 50 of 55 | 10 of 11 | 137:18 | 182:13 |
| firstZone | 55 of 55 | 11 of 11 | 19:52 | 28:57 |
| halfZones | 55 of 55 | 11 of 11 | 87:58 | 108:49 |
| allZones | 50 of 55 | 10 of 11 | 196:29 | 259:52 |
| firstFind | 55 of 55 | 11 of 11 | 13:02 | 20:20 |
| allFinds | 22 of 55 | 7 of 11 | 234:45 | 253:13 |
| theHair | 12 of 55 | 7 of 11 | 199:35 | - |
| firstOrder | 55 of 55 | 11 of 11 | 3:36 | 5:28 |
| allOrders | 10 of 55 | 2 of 11 | 233:15 | - |
| firstChain | 55 of 55 | 11 of 11 | 26:09 | 50:53 |
| bigChain | 50 of 55 | 10 of 11 | 60:52 | 112:36 |
| firstPerk | 55 of 55 | 11 of 11 | 3:04 | 20:25 |
| refund | 0 of 55 (by choice) | 0 of 11 | - | - |
| shoo | 55 of 55 | 11 of 11 | 9:02 | 14:04 |
| halfway | 50 of 55 | 10 of 11 | 160:08 | 212:45 |
| catalogOut | 40 of 55 | 8 of 11 | 229:35 | 249:21 |
| staffParty | 40 of 55 | 8 of 11 | 230:10 | 249:36 |
| lastCall | 50 of 55 | 10 of 11 | 195:21 | 259:06 |
| bell | 50 of 55 | 10 of 11 | 196:32 | 260:03 |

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
| 25 | 0.085% | 27.5 | 6.6 | 53.53 | $481 | brush | 1200 | 2 | 1 | 2 |
| 30 | 0.145% | 44.1 | 12.0 | 123.70 | $1,099 | brush | 1200 | 3 | 2 | 2 |
| 35 | 0.195% | 32.8 | 19.2 | 163.43 | $1,916 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.263% | 34.5 | 30.1 | 256.63 | $3,199 | scraper | 1700 | 3 | 2 | 4 |
| 45 | 0.373% | 63.6 | 44.6 | 587.31 | $6,136 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.505% | 68.1 | 63.6 | 513.55 | $8,704 | tweezers | 3500 | 3 | 3 | 5 |
| 55 | 0.642% | 74.7 | 69.1 | 727.42 | $12,341 | scraper | 5000 | 3 | 4 | 6 |
| 60 | 0.829% | 112.2 | 76.6 | 1379.47 | $19,238 | scraper | 5150 | 3 | 4 | 6 |
| 65 | 1.077% | 184.1 | 75.5 | 3214.63 | $35,311 | scraper | 7210 | 4 | 4 | 6 |
| 70 | 1.370% | 199.7 | 100.7 | 4142.67 | $56,025 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.688% | 216.8 | 110.4 | 4597.22 | $79,011 | scraper | 7210 | 4 | 5 | 7 |
| 80 | 2.075% | 294.6 | 110.8 | 7601.01 | $117,016 | 3 | 10300 | 4 | 5 | 7 |
| 85 | 2.497% | 300.6 | 136.1 | 7261.46 | $153,323 | 3 | 10300 | 5 | 5 | 7 |
| 90 | 2.944% | 307.6 | 152.9 | 18516.65 | $245,906 | 3 | 14420 | 5 | 5 | 8 |
| 95 | 3.451% | 341.7 | 188.7 | 15864.15 | $325,227 | 3 | 14420 | 5 | 5 | 8 |
| 100 | 3.953% | 325.5 | 193.2 | 23403.55 | $442,245 | 3 | 14420 | 5 | 5 | 8 |
| 105 | 4.532% | 409.6 | 196.8 | 25042.16 | $567,456 | 3 | 14420 | 5 | 6 | 8 |
| 110 | 5.138% | 404.2 | 225.3 | 55676.08 | $845,836 | 3 | 14420 | 6 | 6 | 8 |
| 115 | 5.855% | 454.8 | 296.5 | 60244.09 | $1,147,056 | 3 | 14420 | 6 | 7 | 8 |
| 120 | 6.785% | 625.1 | 345.0 | 67176.87 | $1,482,941 | 3 | 14420 | 7 | 7 | 8 |
| 125 | 7.789% | 609.8 | 436.1 | 132341.92 | $2,144,650 | 3 | 14420 | 7 | 8 | 8 |
| 130 | 9.004% | 833.7 | 439.2 | 142221.24 | $2,855,757 | 4 | 14420 | 7 | 9 | 8 |
| 135 | 10.289% | 933.4 | 403.1 | 239120.66 | $4,051,360 | 4 | 14420 | 7 | 9 | 8 |
| 140 | 11.876% | 1194.1 | 467.8 | 230116.18 | $5,201,941 | 4 | 14420 | 7 | 9 | 8 |
| 145 | 13.224% | 906.3 | 497.1 | 306238.91 | $6,733,135 | 4 | 14420 | 7 | 11 | 8 |
| 150 | 15.009% | 1321.6 | 541.7 | 383338.10 | $8,649,826 | 4 | 14420 | 7 | 11 | 8 |
| 155 | 16.632% | 1132.5 | 567.0 | 607899.58 | $11,689,324 | 4 | 14852 | 8 | 11 | 8 |
| 160 | 18.488% | 1391.2 | 548.2 | 651870.80 | $14,948,678 | 4 | 14852 | 8 | 11 | 8 |
| 165 | 20.611% | 1587.6 | 628.0 | 700634.14 | $18,451,848 | 4 | 14852 | 8 | 11 | 8 |
| 170 | 23.018% | 1793.3 | 718.1 | 1706881.63 | $26,986,257 | 4 | 14852 | 9 | 11 | 8 |
| 175 | 25.096% | 1440.8 | 731.3 | 775470.48 | $30,863,609 | 4 | 14852 | 9 | 11 | 8 |
| 180 | 27.903% | 1926.3 | 1012.4 | 2489938.17 | $43,313,300 | 4 | 14852 | 9 | 11 | 8 |
| 185 | 30.927% | 2043.3 | 1117.1 | 2431432.52 | $55,470,462 | 4 | 14852 | 9 | 11 | 8 |
| 190 | 33.972% | 2149.2 | 1033.8 | 4124983.15 | $76,095,378 | 4 | 14852 | 10 | 11 | 8 |
| 195 | 37.358% | 2453.2 | 1083.9 | 3617385.78 | $94,182,307 | 4 | 14852 | 10 | 11 | 8 |
| 200 | 40.792% | 2447.9 | 1142.5 | 3985467.50 | $114,109,645 | 4 | 14852 | 10 | 11 | 8 |
| 205 | 44.635% | 2829.1 | 1183.0 | 4199824.52 | $135,108,767 | 4 | 14852 | 10 | 11 | 8 |
| 210 | 48.072% | 2304.8 | 1286.4 | 5597029.75 | $163,093,916 | 4 | 14852 | 10 | 11 | 8 |
| 215 | 51.920% | 2354.3 | 1672.6 | 9814596.56 | $212,166,899 | 4 | 14852 | 10 | 14 | 8 |
| 220 | 56.522% | 2974.3 | 1835.8 | 15035685.93 | $287,345,328 | 4 | 14852 | 10 | 14 | 8 |
| 225 | 61.207% | 2857.3 | 2042.6 | 14660190.21 | $360,646,279 | 4 | 14852 | 10 | 14 | 8 |
| 230 | 67.303% | 4219.6 | 2155.2 | 17017372.39 | $445,733,141 | 4 | 14852 | 10 | 14 | 8 |
| 235 | 71.890% | 2984.2 | 1817.3 | 17075284.25 | $531,109,563 | 4 | 14852 | 10 | 15 | 8 |
| 240 | 76.379% | 2882.3 | 1811.8 | 28296074.02 | $672,589,933 | 4 | 14852 | 10 | 16 | 8 |
| 245 | 81.037% | 2537.4 | 2323.8 | 55320572.81 | $949,192,797 | 4 | 14852 | 10 | 16 | 8 |
| 250 | 88.151% | 5125.9 | 2318.5 | 38056779.01 | $1,139,476,692 | 4 | 14852 | 10 | 16 | 8 |
| 255 | 95.401% | 5222.0 | 2362.3 | 53021161.14 | $1,404,582,497 | 4 | 14852 | 10 | 16 | 8 |
| 260 | 100.000% | 2610.4 | 2200.7 | 85013991.06 | $1,829,652,453 | 3 | 14852 | 10 | 16 | 8 |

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
- 28:57 zone 1 finished
- 29:29 zone 3 certified
- 38:59 tool: bench scraper
- 43:31 system: pager
- 47:56 tool: dowsing fork
- 50:53 system: the first popping-candy chain
- 54:23 system: tube travel
- 55:24 zone 2 finished
- 61:10 zone 4 certified
- 64:42 zone 3 finished
- 64:50 system: hookup
- 75:29 tool: crumb vac
- 79:53 crew: busbots
- 84:21 zone 5 certified
- 88:18 zone 4 finished
- 91:24 system: zipline
- 108:49 zone 5 finished
- 108:49 zone 6 certified
- 109:49 crew: suction posts
- 118:35 zone 7 certified
- 128:12 tool: the Glazier
- 133:39 milestone: 10% of the donut
- 140:12 system: route planner
- 153:16 zone 8 certified
- 159:37 zone 6 finished
- 163:10 milestone: 20% of the donut
- 168:09 zone 9 certified
- 176:13 zone 7 finished
- 182:13 crew: trained flies
- 183:18 milestone: 30% of the donut
- 188:34 zone 10 certified
- 198:17 milestone: 40% of the donut
- 206:04 system: the swarm flag
- 212:45 milestone: 50% of the donut
- 212:50 zone 8 finished
- 223:28 milestone: 60% of the donut
- 224:38 tool: fan remote
- 232:40 milestone: 70% of the donut
- 243:09 zone 9 finished
- 244:14 milestone: 80% of the donut
- 249:21 system: the catalog bought out opens the Staff Party Fund
- 251:01 milestone: 90% of the donut
- 256:31 milestone: the countdown begins
- 259:06 system: Last Call
- 259:52 zone 10 finished
- 260:03 the last sprinkle and the bell

Gaps: median 4:24, longest 17:25. The beat list grows with tickets, milestones and finds (M4).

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
| 0:30:00 | zone.1.done | zone | 0:28:57 |
| 0:38:00 | zone.3 | zone | 0:29:29 |
| 0:39:00 | system.candy | system | 0:50:53 |
| 0:40:00 | tool.scraper | tool | 0:38:59 |
| 0:45:00 | tool.fork | tool | 0:47:56 |
| 0:50:00 | system.pager | system | 0:43:31 |
| 0:55:00 | system.tubePass | system | 0:54:23 |
| 1:01:00 | zone.4 | zone | 1:01:10 |
| 1:10:00 | system.hookup | system | 1:04:50 |
| 1:15:00 | tool.vac | tool | 1:15:29 |
| 1:20:00 | crew.bots | crew | 1:19:53 |
| 1:26:00 | zone.5 | zone | 1:24:21 |
| 1:34:00 | system.zipline | system | 1:31:24 |
| 1:39:00 | zone.6 | zone | 1:48:49 |
| 1:47:00 | crew.posts | crew | 1:49:49 |
| 1:56:00 | zone.7 | zone | 1:58:35 |
| 2:06:00 | tool.ride | tool | 2:08:12 |
| 2:20:00 | system.planner | system | 2:20:12 |
| 2:20:18 | milestone.10 | milestone | 2:13:39 |
| 2:32:00 | zone.8 | zone | 2:33:16 |
| 2:46:00 | zone.9 | zone | 2:48:09 |
| 2:50:42 | milestone.20 | milestone | 2:43:10 |
| 3:00:00 | crew.flies | crew | 3:02:13 |
| 3:09:00 | zone.10 | zone | 3:08:34 |
| 3:11:54 | milestone.30 | milestone | 3:03:18 |
| 3:24:00 | system.flag | system | 3:26:04 |
| 3:29:24 | milestone.40 | milestone | 3:18:17 |
| 3:40:00 | tool.fan | tool | 3:44:38 |
| 3:43:00 | milestone.50 | milestone | 3:32:45 |
| 3:54:12 | milestone.60 | milestone | 3:43:28 |
| 4:04:18 | milestone.70 | milestone | 3:52:40 |
| 4:13:54 | milestone.80 | milestone | 4:04:14 |
| 4:18:18 | system.staffParty | system | 4:09:21 |
| 4:22:24 | milestone.90 | milestone | 4:11:01 |
| 4:27:42 | milestone.countdown | milestone | 4:16:31 |
| 4:29:36 | system.lastCall | system | 4:19:06 |
| 4:30:00 | ending | ending | 4:20:03 |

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
| 22:01 | brush.rate | rate | 5 | $10.00 | 7:54 | random |
| 22:21 | carry.tub | friction | 2 | $12.00 | 7:34 | best |
| 23:07 | paper.zoneBonus | value | 1 | $50.00 | 10:07 | best |
| 23:50 | legs.skates | friction | 1 | $40.00 | 78:54 | random |
| 24:36 | carry.tub | friction | 3 | $50.00 | 33:21 | random |
| 25:38 | paper.raise | value | 3 | $60.00 | 7:44 | best |
| 26:11 | carry.intake | friction | 4 | $40.00 | 137:55 | random |
| 26:44 | crew.antRate | rate | 1 | $50.00 | 13:16 | best |
| 27:19 | legs.permits | convenience | 2 | $50.00 | 56:46 | best |
| 29:29 | paper.cert | cert | 2 | $400 | gate | gate |
| 30:46 | paper.raise | value | 4 | $150 | 7:32 | best |
| 31:32 | crew.colonies | rate | 2 | $150 | 10:35 | best |
| 32:42 | crew.antRate | rate | 2 | $150 | 12:14 | best |
| 33:34 | crew.antRange | convenience | 1 | $150 | 20:15 | best |
| 34:28 | carry.instant | friction | 1 | $150 | 44:20 | best |
| 35:27 | legs.walk | friction | 3 | $150 | 108:43 | best |
| 35:52 | crew.colonies | rate | 3 | $200 | 7:57 | best |
| 36:37 | legs.skates | friction | 2 | $200 | 141:18 | random |
| 37:29 | paper.tileBonus | value | 3 | $200 | 17:51 | best |
| 38:10 | carry.tub | friction | 4 | $200 | 42:24 | best |
| 38:59 | scraper.unlock | unlock | 1 | $200 | 8:06 | gate |
| 39:49 | scraper.width | rate | 1 | $200 | 14:16 | best |
| 40:22 | scraper.push | rate | 1 | $200 | 12:48 | best |
| 40:56 | legs.permits | convenience | 3 | $200 | 24:48 | best |
| 41:34 | crew.antRate | rate | 3 | $250 | 7:56 | best |
| 41:58 | crew.colonies | rate | 4 | $300 | 7:49 | best |
| 42:32 | carry.tub | friction | 5 | $250 | 15:31 | best |
| 42:58 | carry.hopper | friction | 1 | $250 | 14:21 | best |
| 43:31 | legs.pager | convenience | 1 | $300 | 16:12 | best |
| 44:03 | scraper.push | rate | 2 | $250 | 17:37 | best |
| 44:33 | crew.antRate | rate | 4 | $630 | 11:27 | best |
| 45:04 | scraper.width | rate | 2 | $250 | 17:33 | best |
| 45:35 | legs.walk | friction | 4 | $300 | 162:30 | random |
| 46:05 | scraper.push | rate | 3 | $300 | 19:38 | random |
| 47:25 | scraper.width | rate | 3 | $300 | 26:57 | best |
| 47:55 | fork.unlock | convenience | 1 | $400 | 29:39 | best |
| 48:29 | scraper.width | rate | 4 | $360 | 32:33 | best |
| 48:59 | fork.range | convenience | 1 | $430 | 94:40 | best |
| 49:44 | tweezers.speed | rate | 3 | $200 | 288:50 | best |
| 50:25 | paper.premium | value | 1 | $250 | 272:15 | random |
| 50:55 | paper.zoneBonus | value | 2 | $650 | 23:09 | random |
| 51:25 | carry.hopper | friction | 2 | $530 | 253:24 | best |
| 51:58 | crew.colonies | rate | 5 | $640 | 11:17 | best |
| 52:51 | tweezers.snap | convenience | 3 | $520 | no gain measured | random |
| 53:35 | legs.permits | convenience | 4 | $520 | 208:16 | best |
| 54:23 | legs.tubePass | convenience | 1 | $620 | 17:24 | best |
| 55:25 | paper.premium | value | 2 | $520 | no gain measured | random |
| 55:25 | paper.raise | value | 5 | $840 | 7:27 | best |
| 56:09 | scraper.push | rate | 4 | $620 | 11:41 | best |
| 56:56 | scraper.width | rate | 5 | $630 | 14:25 | best |
| 57:26 | crew.antRange | convenience | 2 | $860 | 14:33 | best |
| 58:16 | paper.tileBonus | value | 4 | $1,100 | 25:41 | best |
| 59:07 | scraper.width | rate | 6 | $1,300 | 31:38 | best |
| 61:10 | paper.cert | cert | 3 | $3,300 | gate | gate |
| 61:46 | legs.skates | friction | 3 | $1,300 | 259:57 | best |
| 62:54 | tweezers.speed | rate | 4 | $2,300 | no gain measured | random |
| 63:54 | carry.hopper | friction | 3 | $2,300 | 36:22 | random |
| 64:50 | carry.hookup | unlock | 1 | $7,000 | 23:18 | gate |
| 65:28 | fork.needle | convenience | 1 | $2,500 | 30:59 | best |
| 66:14 | crew.antRate | rate | 5 | $2,900 | 12:57 | best |
| 66:49 | crew.colonies | rate | 6 | $2,900 | 15:06 | random |
| 67:38 | paper.raise | value | 6 | $3,600 | 5:28 | best |
| 68:32 | paper.tips | value | 1 | $3,900 | 24:33 | best |
| 69:38 | tweezers.multi | rate | 1 | $3,600 | no gain measured | random |
| 70:26 | legs.permits | convenience | 5 | $4,700 | 205:24 | best |
| 71:54 | paper.premium | value | 3 | $5,000 | no gain measured | random |
| 72:56 | legs.walk | friction | 5 | $6,000 | 242:52 | best |
| 75:29 | vac.unlock | unlock | 1 | $14,000 | 13:15 | gate |
| 76:52 | carry.hookupRange | convenience | 1 | $7,200 | 105:33 | best |
| 78:03 | carry.hopper | friction | 4 | $7,300 | 140:42 | random |
| 79:53 | crew.bots | unlock | 1 | $19,000 | 42:44 | gate |
| 81:40 | crew.antRange | convenience | 3 | $9,900 | 33:13 | best |
| 84:21 | paper.cert | cert | 4 | $19,000 | gate | gate |
| 85:16 | paper.tileBonus | value | 5 | $10,000 | 32:28 | random |
| 86:18 | tweezers.speed | rate | 5 | $8,000 | no gain measured | random |
| 87:06 | crew.antRate | rate | 6 | $10,000 | 15:26 | best |
| 87:49 | vac.cone | convenience | 1 | $15,000 | 44:58 | random |
| 88:19 | vac.suction | rate | 1 | $15,000 | 9:38 | best |
| 88:19 | vac.range | convenience | 1 | $15,000 | 17:53 | random |
| 88:59 | crew.colonies | rate | 7 | $13,000 | 24:44 | best |
| 89:50 | carry.hopper | friction | 5 | $13,000 | 55:20 | random |
| 90:42 | carry.hookupRange | convenience | 2 | $13,000 | 35:11 | best |
| 91:24 | legs.zipline | convenience | 1 | $16,000 | 57:30 | best |
| 93:07 | vac.range | convenience | 2 | $20,000 | 48:11 | best |
| 94:17 | vac.cone | convenience | 2 | $20,000 | 60:39 | best |
| 96:04 | paper.raise | value | 7 | $30,000 | 21:16 | best |
| 96:04 | crew.antRange | convenience | 4 | $25,000 | 39:23 | best |
| 96:59 | legs.skates | friction | 4 | $13,000 | 249:55 | best |
| 98:13 | legs.permits | convenience | 6 | $20,000 | 225:48 | best |
| 99:23 | vac.suction | rate | 2 | $26,000 | 21:28 | best |
| 100:34 | fork.range | convenience | 2 | $25,000 | 144:42 | best |
| 101:05 | paper.tips | value | 2 | $30,000 | 19:22 | best |
| 101:48 | crew.fleet | rate | 1 | $26,000 | 29:00 | best |
| 103:35 | paper.zoneBonus | value | 3 | $30,000 | 32:31 | best |
| 105:05 | crew.fleet | rate | 2 | $30,000 | 46:37 | best |
| 105:37 | vac.suction | rate | 3 | $34,000 | 27:27 | best |
| 106:47 | carry.hookupRange | convenience | 3 | $30,000 | 119:44 | random |
| 107:37 | vac.range | convenience | 3 | $30,000 | 46:14 | best |
| 108:49 | paper.cert | cert | 5 | $80,000 | gate | stuck |
| 109:49 | crew.posts | unlock | 1 | $100,000 | 54:28 | gate |
| 110:43 | vac.range | convenience | 4 | $30,000 | 31:04 | best |
| 111:26 | vac.cone | convenience | 3 | $30,000 | 34:01 | best |
| 112:17 | vac.suction | rate | 4 | $40,000 | 14:21 | best |
| 112:31 | vac.suction | rate | 5 | $40,000 | 15:09 | best |
| 113:18 | vac.suction | rate | 6 | $40,000 | 18:41 | best |
| 114:06 | crew.botSpeed | rate | 1 | $40,000 | 19:39 | best |
| 114:36 | crew.botWidth | rate | 1 | $40,000 | 19:21 | best |
| 115:07 | vac.cone | convenience | 4 | $40,000 | 33:24 | best |
| 115:58 | vac.range | convenience | 5 | $50,000 | 35:06 | best |
| 118:35 | paper.cert | cert | 6 | $150,000 | gate | gate |
| 119:18 | crew.fleet | rate | 3 | $80,000 | 27:16 | best |
| 120:14 | paper.premium | value | 4 | $20,000 | no gain measured | random |
| 120:14 | crew.postRadius | convenience | 1 | $100,000 | 24:12 | best |
| 120:54 | crew.postCount | rate | 1 | $100,000 | 22:15 | best |
| 122:03 | carry.hookupRange | convenience | 4 | $120,000 | 94:51 | best |
| 122:33 | legs.permits | convenience | 7 | $80,000 | 279:38 | best |
| 123:56 | paper.raise | value | 8 | $150,000 | 14:35 | best |
| 125:03 | fork.readout | convenience | 1 | $150,000 | 66:28 | best |
| 128:12 | ride.unlock | unlock | 1 | $400,000 | 19:31 | gate |
| 129:50 | crew.antRange | convenience | 5 | $300,000 | 41:01 | best |
| 131:35 | carry.rideHopper | friction | 1 | $400,000 | 237:05 | random |
| 133:41 | paper.seniority | value | 1 | $400,000 | 18:22 | best |
| 134:52 | paper.tips | value | 3 | $400,000 | 39:46 | random |
| 137:11 | crew.botWidth | rate | 2 | $400,000 | 38:36 | best |
| 138:54 | ride.deck | rate | 1 | $400,000 | 38:53 | best |
| 140:12 | crew.planner | convenience | 1 | $400,000 | 36:37 | best |
| 141:49 | tweezers.multi | rate | 2 | $15,000 | no gain measured | random |
| 142:26 | ride.speed | rate | 1 | $400,000 | 37:20 | best |
| 142:56 | paper.seniority | value | 2 | $500,000 | 17:13 | random |
| 143:58 | crew.postCount | rate | 2 | $400,000 | 35:35 | best |
| 145:57 | tweezers.multi | rate | 3 | $400,000 | no gain measured | random |
| 147:07 | crew.fleet | rate | 4 | $500,000 | 21:14 | random |
| 147:07 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 147:37 | carry.rideHopper | friction | 2 | $400,000 | 211:41 | best |
| 148:46 | ride.deck | rate | 2 | $500,000 | 31:37 | best |
| 150:43 | ride.speed | rate | 2 | $500,000 | 34:54 | best |
| 152:32 | crew.postRadius | convenience | 2 | $500,000 | 35:19 | best |
| 153:16 | paper.cert | cert | 7 | $1,200,000 | gate | gate |
| 154:03 | tweezers.speed | rate | 6 | $500,000 | no gain measured | random |
| 154:53 | paper.raise | value | 9 | $600,000 | 17:37 | best |
| 156:09 | paper.premium | value | 5 | $600,000 | no gain measured | random |
| 157:29 | crew.botSpeed | rate | 2 | $600,000 | 49:05 | random |
| 158:32 | crew.postPull | rate | 1 | $600,000 | 38:34 | best |
| 159:37 | crew.postRadius | convenience | 3 | $1,200,000 | 29:49 | best |
| 161:16 | ride.deck | rate | 3 | $1,500,000 | 47:13 | best |
| 164:38 | paper.seniority | value | 3 | $2,000,000 | 23:31 | best |
| 166:38 | crew.postPull | rate | 2 | $2,000,000 | 65:54 | best |
| 168:09 | paper.cert | cert | 8 | $4,000,000 | gate | gate |
| 169:17 | carry.rideHopper | friction | 3 | $2,000,000 | 283:07 | best |
| 172:18 | ride.speed | rate | 3 | $2,500,000 | 55:46 | best |
| 175:31 | crew.botSpeed | rate | 3 | $3,000,000 | 67:21 | best |
| 176:13 | crew.postPull | rate | 3 | $4,000,000 | 7:35 | random |
| 178:48 | paper.raise | value | 10 | $5,000,000 | 32:54 | best |
| 182:13 | crew.flies | unlock | 1 | $8,000,000 | 15:25 | gate |
| 185:26 | paper.seniority | value | 4 | $8,000,000 | 22:37 | best |
| 188:34 | paper.cert | cert | 9 | $12,000,000 | gate | gate |
| 190:23 | paper.seniority | value | 5 | $8,000,000 | 42:00 | best |
| 193:16 | paper.raise | value | 11 | $8,000,000 | 26:07 | best |
| 194:20 | crew.swarm | rate | 1 | $8,000,000 | 31:12 | best |
| 195:54 | crew.postRadius | convenience | 4 | $8,000,000 | 50:49 | random |
| 197:47 | carry.rideHopper | friction | 4 | $8,000,000 | 180:39 | random |
| 200:54 | crew.fleet | rate | 5 | $8,000,000 | 41:33 | best |
| 202:55 | crew.botWidth | rate | 3 | $8,000,000 | 40:48 | best |
| 206:04 | crew.flag | unlock | 1 | $15,000,000 | 78:44 | gate |
| 208:05 | crew.swarm | rate | 2 | $8,000,000 | 37:06 | best |
| 209:47 | crew.botSpeed | rate | 4 | $8,000,000 | 34:25 | best |
| 210:18 | legs.permits | convenience | 8 | $8,000,000 | 232:14 | random |
| 211:28 | fork.range | convenience | 3 | $8,000,000 | 227:02 | random |
| 212:51 | crew.swarm | rate | 3 | $10,000,000 | 10:45 | best |
| 212:51 | crew.swarm | rate | 4 | $10,000,000 | 11:48 | best |
| 213:21 | crew.postCount | rate | 3 | $8,000,000 | 29:41 | best |
| 214:24 | carry.rideHopper | friction | 5 | $10,000,000 | 34:25 | best |
| 215:47 | carry.hookupRange | convenience | 5 | $10,000,000 | 116:35 | best |
| 217:14 | crew.swarm | rate | 5 | $12,000,000 | 27:27 | best |
| 218:27 | paper.seniority | value | 6 | $20,000,000 | 16:46 | best |
| 218:27 | crew.postPull | rate | 4 | $12,000,000 | 31:58 | best |
| 219:21 | carry.rideHopper | friction | 6 | $15,000,000 | 64:17 | best |
| 221:40 | crew.swarm | rate | 6 | $30,000,000 | 62:49 | best |
| 224:38 | fan.unlock | unlock | 1 | $50,000,000 | 13:52 | gate |
| 226:57 | fan.width | rate | 1 | $50,000,000 | 79:35 | random |
| 230:29 | paper.raise | value | 12 | $40,000,000 | 45:25 | best |
| 232:42 | paper.tips | value | 4 | $40,000,000 | 39:18 | random |
| 234:41 | crew.postCount | rate | 4 | $40,000,000 | 64:53 | best |
| 238:14 | paper.seniority | value | 7 | $50,000,000 | 28:51 | best |
| 238:53 | fan.length | rate | 1 | $50,000,000 | 47:54 | best |
| 240:41 | fan.cooldown | rate | 1 | $50,000,000 | 44:45 | random |
| 241:22 | fan.cooldown | rate | 2 | $50,000,000 | 31:45 | best |
| 243:10 | paper.seniority | value | 8 | $80,000,000 | 12:22 | best |
| 243:48 | crew.postRadius | convenience | 5 | $50,000,000 | 23:35 | random |
| 245:03 | paper.raise | value | 13 | $60,000,000 | 11:53 | best |
| 245:35 | fan.width | rate | 2 | $50,000,000 | 30:53 | random |
| 246:43 | fan.length | rate | 2 | $50,000,000 | 25:55 | best |
| 249:21 | paper.seniority | value | 9 | $100,000,000 | 19:41 | best |

Median gap between purchases: 32 s in the first 30 minutes, 56 s after. Median payback of rate and value levels: 19:30.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house buys.30 | 50 | 49 |
| steady house share.0:30 | 0.147% | 0.145% |
| steady house share.1:00 | 0.857% | 0.829% |
| steady house share.2:00 | 6.483% | 6.785% |
| steady house share.3:00 | 26.734% | 27.903% |
| steady house share.4:00 | 72.234% | 76.379% |
| steady house finish | 4:27:22 | 4:20:03 |
| steady house player.share | 56.6% (from 222 min) | 54.9% (from 29 min) |
| steady house cadence.30-180 | 54 s | 51 s |
| steady house cadence.180+ | 97 s | 102 s |
| steady house cadence.max | 3:36 | 3:33 |
| steady house catalog.last | 232 of 232 levels; the last at 4:13:50, 84.580% | 232 of 232 levels; the last at 4:09:21, 87.453% |
| steady house novelty.median | 4:13 | 4:24 |
| steady house novelty.max | 15:55 | 17:25 |
| steady house payback.rise | 0-30: 6:48; 30-60: 13:14; 60-90: 18:00; 90-120: 20:54; 120-150: 22:08; 150-180: 26:27; 180-210: 27:11; 210-240: 28:27 | 0-30: 6:43; 30-60: 13:32; 60-90: 15:16; 90-120: 21:16; 120-150: 31:37; 150-180: 38:34; 180-210: 35:46; 210-240: 31:58 |
| steady house payback.later | 12 bought, 10 of them on the random fifth | 12 bought, 11 of them on the random fifth |
| steady house tool.ahead | brush 4.72x, scraper 1.35x, vac 1.61x, Glazier 1.49x | brush 4.72x, scraper 1.69x, vac 1.40x, Glazier 1.36x |
| steady house removal.rising | 5 < 20 < 52 < 68 < 111 < 192 < 272 < 405 < 452 < 511 < 639 < 668 < 1049 < 1481 < 1767 < **1545** < 2440 < **2320** < 3625 < **3107** < 3740 < **3683** < 5045 < **4624** < 4755 < 5829 /s | 5 < 20 < 51 < 62 < 127 < 170 < 283 < 369 < 455 < 528 < 621 < 863 < 1162 < 1503 < 1641 < 1821 < 2372 < 2558 < 3178 < 3571 < 3812 < 4424 < 5645 < **4752** < 6164 /s |
| steady house tickets.pace | 36 by 267:22, one every 6:45; 34 done | 36 by 260:03, one every 6:37; 34 done |
| steady house finds.pace | 24 by 267:22, one every 11:08 | 24 by 260:03, one every 10:50 |
| steady house loops.15 | longest gap 12:44 | longest gap 9:58 |
| steady house loops.45 | longest gap 14:40 | longest gap 14:28 |
| steady house stars.share | 169 by 267:22 (75%); 17 perks taken | 169 by 260:03 (75%); 17 perks taken |
| steady 11 share.1:00 | 0.915% | 0.914% |
| steady 11 share.2:00 | 6.828% | 7.413% |
| steady 11 share.3:00 | 28.950% | 32.364% |
| steady 11 share.4:00 | 74.084% | 84.508% |
| steady 11 finish | 4:25:57 | 4:12:28 |
| steady 11 player.share | 56.4% (from 167 min) | 57.8% (from 25 min) |
| steady 11 cadence.30-180 | 54 s | 49 s |
| steady 11 cadence.180+ | 107 s | 80 s |
| steady 11 cadence.max | 4:01 | 4:29 |
| steady 11 catalog.last | 232 of 232 levels; the last at 4:11:45, 85.697% | 232 of 232 levels; the last at 4:00:28, 85.134% |
| steady 11 novelty.median | 4:12 | 3:43 |
| steady 11 novelty.max | 15:35 | 13:25 |
| steady 11 payback.rise | 0-30: 7:02; 30-60: 11:37; 60-90: 19:09; 90-120: 17:34; 120-150: 20:42; 150-180: 32:25; 180-210: 26:47; 210-240: 39:27 | 0-30: 7:02; 30-60: 14:20; 60-90: 21:16; 90-120: 19:56; 120-150: 30:31; 150-180: 39:54; 180-210: 35:51; 210-240: 27:43 |
| steady 11 payback.outliers | 0 of 114 | 2 of 114: crew.postPull 3 at 170:07 3.4x, crew.botSpeed 4 at 185:23 3.1x |
| steady 11 tool.ahead | brush 3.82x, scraper 1.80x, vac 2.22x, Glazier 1.39x | brush 3.82x, scraper 1.51x, vac 1.81x, Glazier 1.50x |
| steady 11 removal.rising | 5 < 22 < 52 < 71 < 121 < 209 < 281 < 389 < 493 < 534 < 631 < 768 < 1185 < 1587 < 1730 < 2095 < 2590 < **2397** < 3621 < 3642 < **2900** < 3616 < 4503 < 5350 < **4886** < 5745 /s | 5 < 22 < 52 < 70 < 123 < 207 < 289 < 421 < 544 < 590 < 703 < 856 < 1421 < 1599 < 1921 < 2382 < 2671 < 3071 < 3416 < 3664 < 4088 < 5199 < 6075 < **4861** < 6892 /s |
| steady 11 tickets.pace | 36 by 265:57, one every 6:42; 33 done | 36 by 252:28, one every 6:23; 33 done |
| steady 11 finds.pace | 24 by 265:57, one every 11:05 | 23 by 252:28, one every 10:59 |
| steady 11 loops.15 | longest gap 9:12 | longest gap 13:47 |
| steady 11 loops.45 | longest gap 14:55 | longest gap 14:09 |
| steady 11 stars.share | 160 by 265:57 (71%); 16 perks taken | 158 by 252:28 (70%); 16 perks taken |
| steady 22 buys.30 | 50 | 49 |
| steady 22 share.0:30 | 0.135% | 0.139% |
| steady 22 share.1:00 | 0.807% | 0.779% |
| steady 22 share.2:00 | 6.686% | 6.322% |
| steady 22 share.3:00 | 28.890% | 28.685% |
| steady 22 share.4:00 | 76.061% | 79.607% |
| steady 22 finish | 4:22:09 | 4:16:27 |
| steady 22 player.share | 56.8% (from 184 min) | 52.5% (from 209 min) |
| steady 22 cadence.30-180 | 54 s | 55 s |
| steady 22 cadence.max | 4:40 | 4:29 |
| steady 22 catalog.last | 232 of 232 levels; the last at 4:07:41, 83.881% | 232 of 232 levels; the last at 4:05:31, 86.187% |
| steady 22 novelty.median | 4:05 | 3:59 |
| steady 22 novelty.max | 15:31 | 12:53 |
| steady 22 payback.rise | 0-30: 6:46; 30-60: 12:59; 60-90: 14:57; 90-120: 20:43; 120-150: 23:02; 150-180: 35:55; 180-210: 28:34; 210-240: 29:47 | 0-30: 6:45; 30-60: 13:51; 60-90: 17:25; 90-120: 20:30; 120-150: 25:57; 150-180: 41:11; 180-210: 27:48; 210-240: 39:34 |
| steady 22 payback.outliers | 0 of 114 | 1 of 114: crew.postPull 3 at 175:31 3.3x |
| steady 22 tool.ahead | brush 3.79x, scraper 1.48x, vac 1.60x, Glazier 1.33x | brush 3.79x, scraper 1.61x, vac 1.44x, Glazier 1.18x |
| steady 22 removal.rising | 5 < 21 < 45 < 70 < 113 < 169 < 273 < 390 < 503 < 532 < 615 < 766 < 1156 < 1699 < **1647** < 1945 < 2408 < 2771 < 3753 < **3129** < **3096** < 4313 < 5219 < **5189** < 5821 < 5930 /s | 5 < 21 < 48 < 67 < 111 < 157 < 248 < 341 < 435 < 506 < 631 < 741 < 1094 < 1483 < 1541 < 2119 < 2685 < 2786 < 3468 < 3769 < 4003 < 5071 < **5063** < 5289 < 6668 /s |
| steady 22 tickets.pace | 36 by 262:09, one every 6:37; 33 done | 36 by 256:27, one every 6:32; 34 done |
| steady 22 finds.pace | 24 by 262:09, one every 10:55 | 25 by 256:27, one every 10:15 |
| steady 22 loops.15 | longest gap 9:21 | longest gap 9:18 |
| steady 22 loops.45 | longest gap 14:27 | longest gap 13:58 |
| steady 22 stars.share | 161 by 262:09 (71%); 16 perks taken | 172 by 256:27 (76%); 18 perks taken |
| steady 33 first.crew | 20:20 | 20:21 |
| steady 33 share.0:30 | 0.151% | 0.150% |
| steady 33 share.1:00 | 0.874% | 0.941% |
| steady 33 share.2:00 | 7.275% | 6.876% |
| steady 33 share.3:00 | 30.997% | 29.754% |
| steady 33 share.4:00 | 76.446% | 81.263% |
| steady 33 finish | 4:22:32 | 4:15:21 |
| steady 33 player.share | 54.9% (from 205 min) | 58.4% (from 90 min) |
| steady 33 cadence.0-30 | 32 s | 31 s |
| steady 33 cadence.180+ | 107 s | 91 s |
| steady 33 cadence.max | 4:37 | 4:18 |
| steady 33 catalog.last | 232 of 232 levels; the last at 4:09:08, 86.351% | 232 of 232 levels; the last at 4:02:27, 85.111% |
| steady 33 novelty.median | 3:21 | 3:47 |
| steady 33 novelty.max | 13:34 | 14:19 |
| steady 33 payback.rise | 0-30: 7:47; 30-60: 13:23; 60-90: 22:43; 90-120: 20:57; 120-150: 20:37; 150-180: 27:46; 180-210: 26:46; 210-240: 40:08 | 0-30: 8:20; 30-60: 12:09; 60-90: 17:26; 90-120: 18:27; 120-150: 34:06; 150-180: 45:46; 180-210: 33:56; 210-240: 35:22 |
| steady 33 payback.later | 12 bought, 11 of them on the random fifth | 12 bought, 10 of them on the random fifth |
| steady 33 tool.ahead | brush 4.07x, scraper 1.65x, vac 1.53x, Glazier 1.14x | brush 4.07x, scraper 1.72x, vac 1.59x, Glazier 1.58x |
| steady 33 removal.rising | 5 < 24 < 50 < 71 < 116 < 191 < 297 < 441 < 471 < 570 < 698 < 875 < 1312 < 1843 < **1568** < 2042 < 2176 < 3480 < **3249** < 3417 < **3153** < 4186 < 4740 < 5051 < 5865 < **5447** /s | 5 < 24 < 49 < 70 < 126 < 218 < 276 < 456 < 483 < **460** < 661 < 772 < 1306 < 1619 < 1770 < 1965 < 2525 < 2795 < 3361 < 3660 < 3914 < 5198 < 5843 < **4994** < 7477 /s |
| steady 33 tickets.pace | 36 by 262:32, one every 6:36; 33 done | 36 by 255:21, one every 6:28; 33 done |
| steady 33 finds.pace | 24 by 262:32, one every 10:56 | 24 by 255:21, one every 10:38 |
| steady 33 loops.15 | longest gap 11:09 | longest gap 12:20 |
| steady 33 loops.45 | longest gap 14:54 | longest gap 16:11 |
| steady 33 stars.share | 160 by 262:32 (71%); 16 perks taken | 160 by 255:21 (71%); 16 perks taken |
| steady 44 buys.30 | 49 | 50 |
| steady 44 share.0:30 | 0.149% | 0.146% |
| steady 44 share.1:00 | 0.909% | 0.967% |
| steady 44 share.2:00 | 7.161% | 7.692% |
| steady 44 share.3:00 | 28.687% | 30.413% |
| steady 44 share.4:00 | 74.390% | 79.810% |
| steady 44 finish | 4:24:35 | 4:16:53 |
| steady 44 player.share | 55.0% (from 167 min) | 60.7% (from 208 min) |
| steady 44 cadence.30-180 | 54 s | 52 s |
| steady 44 cadence.180+ | 98 s | 96 s |
| steady 44 cadence.max | 4:15 | 5:04 |
| steady 44 catalog.last | 232 of 232 levels; the last at 4:10:42, 84.742% | 232 of 232 levels; the last at 4:05:23, 86.175% |
| steady 44 novelty.median | 4:12 | 3:20 |
| steady 44 novelty.max | 14:13 | 14:21 |
| steady 44 payback.rise | 0-30: 7:16; 30-60: 11:33; 60-90: 15:35; 90-120: 16:13; 120-150: 26:59; 150-180: 30:28; 180-210: 28:27; 210-240: 26:38 | 0-30: 7:13; 30-60: 13:05; 60-90: 19:33; 90-120: 18:32; 120-150: 22:21; 150-180: 43:39; 180-210: 31:12; 210-240: 35:13 |
| steady 44 tool.ahead | brush 3.88x, scraper 1.71x, vac 1.46x, Glazier 1.48x | brush 3.88x, scraper 1.28x, vac 1.57x, Glazier 1.68x |
| steady 44 removal.rising | 5 < 22 < 51 < 72 < 120 < 206 < 309 < 428 < 506 < 520 < 635 < 876 < 1405 < 1712 < **1345** < 2014 < 2164 < 2630 < 3679 < **2942** < 3879 < 4028 < 4275 < 5128 < **5004** < 6057 /s | 5 < 22 < 50 < 79 < 122 < 229 < 294 < 473 < 515 < 588 < 707 < 944 < 1271 < 1487 < 2024 < 2232 < 2521 < **2362** < 3328 < **3109** < 3798 < 4442 < 5008 < 6178 < 6440 /s |
| steady 44 tickets.pace | 36 by 264:35, one every 6:41; 33 done | 36 by 256:53, one every 6:33; 33 done |
| steady 44 finds.pace | 24 by 264:35, one every 11:01 | 24 by 256:53, one every 10:42 |
| steady 44 loops.15 | longest gap 10:47 | longest gap 13:30 |
| steady 44 loops.45 | longest gap 15:18 | longest gap 13:30 |
| steady 44 stars.share | 160 by 264:35 (71%); 16 perks taken | 160 by 256:53 (71%); 16 perks taken |
| expert house share.0:30 | 0.293% | 0.300% |
| expert house share.1:00 | 2.289% | 2.086% |
| expert 11 share.0:30 | 0.286% | 0.284% |
| expert 11 share.1:00 | 2.179% | 2.299% |
| expert 22 share.0:30 | 0.301% | 0.295% |
| expert 22 share.1:00 | 2.198% | 2.250% |
| expert 33 share.0:30 | 0.297% | 0.303% |
| expert 33 share.1:00 | 2.315% | 2.325% |
| expert 44 share.0:30 | 0.277% | 0.274% |
| expert 44 share.1:00 | 2.119% | 2.179% |
| casual house share.1:00 | 0.251% | 0.258% |
| casual 11 share.1:00 | 0.260% | 0.266% |
| casual 22 share.1:00 | 0.244% | 0.246% |
| casual 33 share.1:00 | 0.254% | 0.253% |
| casual 44 share.1:00 | 0.243% | 0.242% |
| expert house finish | 3:27:15 | 3:20:45 |
| expert 11 finish | 3:23:25 | 3:23:17 |
| expert 22 finish | 3:22:35 | 3:25:04 |
| expert 33 finish | 3:23:22 | 3:16:32 |
| expert 44 finish | 3:22:05 | 3:17:23 |
| casual house finish | 6:14:36 | 6:13:49 |
| casual 11 finish | 6:10:19 | 6:16:23 |
| casual 22 finish | 6:13:12 | 6:12:43 |
| casual 33 finish | 6:06:28 | 6:20:15 |
| casual 44 finish | 6:11:42 | 6:12:22 |
| best house finish | 4:22:41 | 4:08:09 |
| best house share.2:00 vs reference | 1.01x | 0.98x |
| best 11 finish | 4:25:11 | 4:12:39 |
| best 11 share.2:00 vs reference | 1.03x | 0.95x |
| best 22 finish | 4:23:56 | 4:15:07 |
| best 22 share.2:00 vs reference | 0.93x | 1.03x |
| best 33 finish | 4:16:55 | 4:15:00 |
| best 33 share.2:00 vs reference | 1.01x | 1.00x |
| best 44 finish | 4:22:36 | 4:19:33 |
| best 44 share.2:00 vs reference | 0.97x | 0.89x |
| cheapest house finish | 4:37:47 | 4:33:28 |
| cheapest house share.2:00 vs reference | 0.86x | 0.81x |
| cheapest 11 finish | 4:39:23 | 4:38:56 |
| cheapest 11 share.2:00 vs reference | 0.80x | 0.73x |
| cheapest 22 finish | 4:38:31 | 4:36:13 |
| cheapest 22 share.2:00 vs reference | 0.79x | 0.81x |
| cheapest 33 finish | 4:34:51 | 4:37:11 |
| cheapest 33 share.2:00 vs reference | 0.75x | 0.81x |
| cheapest 44 finish | 4:38:24 | 4:37:09 |
| cheapest 44 share.2:00 vs reference | 0.73x | 0.71x |
| random house finish | 4:39:01 | 4:41:50 |
| random house share.2:00 vs reference | 0.84x | 0.79x |
| random 11 finish | 4:42:57 | 4:46:00 |
| random 11 share.2:00 vs reference | 0.79x | 0.62x |
| random 22 finish | 4:39:26 | 4:38:00 |
| random 22 share.2:00 vs reference | 0.73x | 0.81x |
| random 33 finish | 4:42:10 | 4:37:30 |
| random 33 share.2:00 vs reference | 0.71x | 0.74x |
| random 44 finish | 4:39:09 | 4:31:48 |
| random 44 share.2:00 vs reference | 0.73x | 0.68x |
| saver house finish | 4:23:01 | 4:27:00 |
| saver house share.2:00 vs reference | 1.02x | 0.97x |
| saver 11 finish | 4:26:43 | 4:15:12 |
| saver 11 share.2:00 vs reference | 0.90x | 0.85x |
| saver 22 finish | 4:27:59 | 4:19:29 |
| saver 22 share.2:00 vs reference | 0.93x | 1.04x |
| saver 33 finish | 4:29:34 | 4:21:51 |
| saver 33 share.2:00 vs reference | 0.84x | 0.95x |
| saver 44 finish | 4:23:28 | 4:21:30 |
| saver 44 share.2:00 vs reference | 0.86x | 0.85x |
| rusher house finish | 4:16:08 | 4:05:43 |
| rusher house share.2:00 vs reference | 1.00x | 1.06x |
| rusher 11 finish | 4:07:10 | 4:15:08 |
| rusher 11 share.2:00 vs reference | 1.09x | 1.00x |
| rusher 22 finish | 4:15:53 | 4:15:48 |
| rusher 33 finish | 4:09:35 | 4:11:26 |
| rusher 33 share.2:00 vs reference | 1.11x | 1.18x |
| rusher 44 finish | 4:05:17 | 4:17:05 |
| rusher 44 share.2:00 vs reference | 1.12x | 0.90x |
| nocrew house finish | 7:12:08 | 7:09:09 |
| nocrew house share.2:00 vs reference | 0.72x | 0.69x |
| nocrew 11 finish | 6:53:18 | 7:07:01 |
| nocrew 11 share.2:00 vs reference | 0.67x | 0.61x |
| nocrew 22 finish | 6:42:59 | 6:55:08 |
| nocrew 22 share.2:00 vs reference | 0.69x | 0.73x |
| nocrew 33 finish | 6:45:37 | 6:59:07 |
| nocrew 33 share.2:00 vs reference | 0.58x | 0.61x |
| nocrew 44 finish | 6:47:52 | 8:01:18 |
| nocrew 44 share.2:00 vs reference | 0.63x | 0.59x |
| manager house share.2:00 vs reference | 0.39x | 0.35x |
| manager 11 share.2:00 vs reference | 0.38x | 0.33x |
| manager 22 share.2:00 vs reference | 0.37x | 0.38x |
| manager 33 share.2:00 vs reference | 0.34x | 0.37x |
| manager 44 share.2:00 vs reference | 0.31x | 0.29x |
| completionist house finish | 4:17:35 | 4:18:16 |
| completionist house share.2:00 vs reference | 1.12x | 1.06x |
| completionist 11 finish | 4:12:54 | 4:18:34 |
| completionist 11 share.2:00 vs reference | 1.09x | 1.00x |
| completionist 22 finish | 4:15:28 | 4:06:00 |
| completionist 22 share.2:00 vs reference | 1.14x | 1.16x |
| completionist 33 finish | 4:10:13 | 4:12:30 |
| completionist 33 share.2:00 vs reference | 0.99x | 1.04x |
| completionist 44 finish | 4:18:46 | 4:17:07 |
| completionist 44 share.2:00 vs reference | 1.01x | 0.90x |
