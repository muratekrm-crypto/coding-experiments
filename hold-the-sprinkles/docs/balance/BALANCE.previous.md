# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **122 minutes** of play. Each milestone's runs reach as far as the systems built so far: the first hour with M2, two hours with M3.
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **2 missed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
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
| at least 25 purchases by minute 30 | 49 | 50 | 50 | 50 | 49 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:12 | 16:07 | 19:47 | 19:07 | 19:26 | met |
| zone 2 certificate by about minute 20 (22:00) | 19:17 | 19:17 | 18:50 | 19:18 | 18:58 | met |
| first crew placed between minutes 18 and 30 | 21:11 | 21:15 | 20:48 | 20:21 | 20:45 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.144% | 0.151% | 0.137% | 0.152% | 0.144% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.905% | 1.003% | 0.926% | 0.924% | 0.952% | met |
| share removed at 2:00 between 4% and 10% | 8.001% | 8.616% | 8.305% | 8.243% | 8.382% | met |
| player's own work at least 40% of removal in every 30-minute window | 57.0% (from 82 min) | 54.4% (from 92 min) | 55.5% (from 92 min) | 52.6% (from 90 min) | 54.8% (from 92 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 34 s | 33 s | 35 s | 33 s | 34 s | met |
| median gap between purchases 90 s or less from 0:30 | 47 s | 42 s | 43 s | 43 s | 46 s | met |
| no gap between purchases longer than 4 minutes | 2:22 | 2:15 | 2:16 | 2:36 | 2:34 | met |
| something new: median gap 8 minutes or less | 3:46 | 2:49 | 4:12 | 3:18 | 2:56 | met |
| something new: no gap longer than 15 minutes | 11:28 | 10:26 | 10:34 | 18:48 | 12:58 | **MISSED** |
| no payback under 20 s at purchase | 38.2 s | 99.4 s | 108.5 s | 99.4 s | 99.4 s | met |
| median payback a minute or two at the start (first 5 minutes) | 84.0 s | 106.0 s | 115.7 s | 103.2 s | 106.0 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:21; 30-60: 17:49; 60-90: 18:58; 90-120: 16:41 | 0-30: 7:02; 30-60: 14:37; 60-90: 21:01; 90-120: 18:02 | 0-30: 6:52; 30-60: 12:09; 60-90: 21:14; 90-120: 17:54 | 0-30: 7:25; 30-60: 16:04; 60-90: 18:40; 90-120: 21:27 | 0-30: 8:15; 30-60: 13:33; 60-90: 18:57; 90-120: 20:49 | met |
| no level over 3x the median payback of its half hour | 0 of 71 | 0 of 75 | 0 of 72 | 1 of 70: paper.tileBonus 2 at 14:22 3.1x | 0 of 72 | **MISSED** |
| levels whose worth is not income are not judged by payback (hand orders and the last sprinkle: stars and tips) *(reported)* | 8 bought, 8 of them on the random fifth | 8 bought, 7 of them on the random fifth | 10 bought, 9 of them on the random fifth | 11 bought, 10 of them on the random fifth | 10 bought, 7 of them on the random fifth | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 0 bought | 0 bought | 0 bought | 0 bought | 0 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.72x, scraper 1.78x, vac 1.75x, Glazier 1.73x | brush 3.82x, scraper 1.71x, vac 1.66x, Glazier 1.21x | brush 3.79x, scraper 1.79x, vac 1.44x, Glazier 1.41x | brush 4.07x, scraper 1.62x, vac 1.25x, Glazier 1.23x | brush 3.86x, scraper 1.69x, vac 1.23x, Glazier 0.98x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 4.8 < 19.9 < 50.8 < 65.9 < 130.4 < 201.7 < 267.7 < 362.2 < 496.4 < 584.8 < 802.5 < 1202.1 /s | 4.7 < 20.9 < 53.5 < 69.4 < 147.9 < 228.8 < 267.0 < 421.7 < 552.3 < 612.4 < 896.1 < 1236.5 /s | 4.6 < 19.8 < 47.1 < 66.6 < 138.5 < 208.0 < 297.1 < 426.2 < 540.4 < 595.3 < 858.7 < 1146.2 /s | 4.8 < 22.1 < 52.8 < 69.6 < 131.6 < 202.8 < 324.1 < 428.6 < 525.4 < 636.3 < 876.9 < 1040.9 /s | 4.7 < 21.7 < 49.1 < 67.6 < 134.7 < 220.9 < 334.7 < 424.6 < 581.8 < 629.5 < 881.6 < 1037.8 /s | met |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 18 by 122:00, one every 6:44; 21 done | 18 by 122:00, one every 6:35; 22 done | 18 by 122:00, one every 6:37; 21 done | 18 by 122:00, one every 6:43; 21 done | 18 by 122:00, one every 6:35; 22 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (an average over the whole run: reported until M5) *(reported)* | 12 by 122:00, one every 10:10 | 11 by 122:00, one every 11:05 | 12 by 122:00, one every 10:10 | 12 by 122:00, one every 10:10 | 11 by 122:00, one every 11:05 | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 7:39 | longest gap 7:54 | longest gap 7:28 | longest gap 9:03 | longest gap 9:29 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 11:41 | longest gap 12:25 | longest gap 10:34 | longest gap 9:46 | longest gap 9:29 | met |
| the reference earns about two thirds to three quarters of a complete run's 154 stars (over the whole run: reported until M5) *(reported)* | 68 by 122:00 (44%); 10 perks taken | 67 by 122:00 (44%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken | 67 by 122:00 (44%); 10 perks taken | not met (reported) |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:00 | 2:32 | 19:17 | 21:11 | 39:20 | 20 / 49 | 0.144% | 0.905% | 57.0% |
| steady | 11 | 3:16 | 2:40 | 19:17 | 21:15 | 39:19 | 20 / 50 | 0.151% | 1.003% | 54.4% |
| steady | 22 | 3:11 | 2:40 | 18:50 | 20:48 | 38:23 | 20 / 50 | 0.137% | 0.926% | 55.5% |
| steady | 33 | 3:18 | 2:43 | 19:18 | 20:21 | 38:54 | 21 / 50 | 0.152% | 0.924% | 52.6% |
| steady | 44 | 3:16 | 2:41 | 18:58 | 20:45 | 36:52 | 21 / 49 | 0.144% | 0.952% | 54.8% |
| expert | house | 1:59 | 1:44 | 10:48 | 14:51 | 32:17 | 26 / 58 | 0.301% | 2.279% | 59.3% |
| expert | 11 | 1:59 | 1:44 | 10:47 | 15:00 | 34:43 | 26 / 58 | 0.296% | 2.024% | 60.4% |
| expert | 22 | 1:59 | 1:44 | 10:55 | 15:09 | 33:05 | 27 / 58 | 0.302% | 2.062% | 53.4% |
| expert | 33 | 1:59 | 1:45 | 10:53 | 14:49 | 26:25 | 27 / 65 | 0.334% | 2.276% | 58.0% |
| expert | 44 | 1:59 | 1:44 | 11:04 | 14:55 | 33:31 | 27 / 58 | 0.292% | 2.254% | 60.8% |
| casual | house | 11:33 | 5:40 | 39:02 | 41:50 | 56:54 | 13 / 35 | 0.032% | 0.265% | 49.3% |
| casual | 11 | 11:33 | 5:40 | 38:19 | 40:20 | 55:39 | 13 / 35 | 0.037% | 0.272% | 49.5% |
| casual | 22 | 11:33 | 5:40 | 38:50 | 42:12 | 56:11 | 13 / 35 | 0.032% | 0.257% | 49.1% |
| casual | 33 | 11:33 | 5:41 | 38:40 | 40:58 | 55:43 | 13 / 36 | 0.038% | 0.264% | 50.4% |
| casual | 44 | 11:33 | 5:41 | 38:43 | 42:30 | 56:24 | 13 / 35 | 0.033% | 0.262% | 50.4% |

## Policy matrix (to 2:00)

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.

| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | 25.61% (24.51% to 28.77%) | 3.11x (2.85x to 3.49x) | 0.77x (0.73x to 0.78x) | 0.74x (0.71x to 0.75x) | 3.18x (2.95x to 3.62x) | pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time) | not met (reported) |
| Casual | 2.19% (2.09% to 2.22%) | 0.26x (0.25x to 0.27x) | 1.52x (1.51x to 1.56x) | -; over 1.02x on 5 | 0.26x (0.25x to 0.26x) | pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00) | not met (reported) |
| Best payback | 8.16% (7.03% to 8.36%) | 0.97x (0.84x to 1.02x) | 1.00x (0.98x to 1.02x) | 1.00x (1.00x to 1.01x); over 1.02x on 2 | 0.97x (0.83x to 1.01x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Cheapest first | 5.98% (5.80% to 6.50%) | 0.72x (0.71x to 0.75x) | 1.05x (1.05x to 1.07x) | -; over 1.02x on 5 | 0.71x (0.70x to 0.74x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Random purchases | 5.92% (5.67% to 6.34%) | 0.71x (0.66x to 0.77x) | 1.06x (1.02x to 1.08x) | -; over 1.02x on 5 | 0.70x (0.65x to 0.75x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Saver (hoards for the next tool) | 8.23% (7.77% to 8.94%) | 0.99x (0.90x to 1.12x) | 1.06x (1.04x to 1.09x) | 0.99x (0.97x to 1.00x); over 1.02x on 2 | 1.00x (0.91x to 1.14x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Far-zone rusher | 8.44% (8.08% to 8.67%) | 1.02x (0.97x to 1.05x) | 0.97x (0.97x to 1.00x) | 0.99x (0.99x to 1.01x) | 1.01x (0.97x to 1.05x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| No crew | 5.10% (4.90% to 5.39%) | 0.61x (0.57x to 0.67x) | 1.10x (1.07x to 1.12x) | -; over 1.02x on 5 | 0.60x (0.55x to 0.65x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Crew manager (no hand tools after 1:00) | 2.77% (2.48% to 2.81%) | 0.33x (0.30x to 0.35x) | 1.07x (0.98x to 1.14x) | -; over 1.02x on 5 | 0.25x (0.23x to 0.26x) | removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long) | met |
| Completionist (every ticket and find) | 7.93% (7.63% to 8.37%) | 0.96x (0.89x to 1.03x) | 1.02x (0.99x to 1.03x) | 1.00x (0.99x to 1.01x); over 1.02x on 2 | 0.97x (0.89x to 1.03x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |

## Perks (to 2:00)

Every built perk should be taken by at least one player of the matrix: a perk nobody takes is filler. Read over the whole game (M5), so reported, not gated: not taken by anyone yet: colourChain.

| Perk | Stars | Taken by |
|---|---|---|
| colourChain | 10 | - |
| earlySweep | 8 | Steady active (the reference), Fast expert, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| candyJump | 8 | Steady active (the reference), Fast expert, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| nightShift | 8 | Random purchases |
| sweepSpread | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| wideChute | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| glazeSkate | 8 | Fast expert, Random purchases |
| crewReports | 6 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| forkCandy | 5 | Casual, Cheapest first, Random purchases |
| thirdHand | 9 | Steady active (the reference), Fast expert, Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| swapAnytime | 3 | Fast expert, Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| chainSweep | 9 | Steady active (the reference), Fast expert, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| handChains | 6 | Casual, Cheapest first, Random purchases |
| glintRange | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| rideOnPour | 5 | Fast expert |
| botFollow | 8 | Fast expert |
| colonyMove | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| postCandy | 5 | Fast expert, Cheapest first, Random purchases |
| luckyMug | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 1.0 | 0.0 | 0.62 | $0.62 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.000% | 1.6 | 0.0 | 1.20 | $1.82 | tweezers | 70 | 1 | 0 | 0 |
| 3 | 0.001% | 3.0 | 0.0 | 3.23 | $5.06 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.002% | 3.0 | 0.0 | 1.72 | $6.78 | brush | 110 | 1 | 0 | 0 |
| 5 | 0.003% | 4.7 | 0.0 | 2.52 | $9.30 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.009% | 7.0 | 0.0 | 5.09 | $34.73 | brush | 260 | 1 | 0 | 0 |
| 15 | 0.020% | 11.6 | 0.0 | 10.19 | $85.70 | brush | 260 | 1 | 0 | 0 |
| 20 | 0.047% | 28.2 | 0.0 | 24.45 | $208 | brush | 500 | 2 | 1 | 0 |
| 25 | 0.087% | 31.9 | 4.0 | 52.70 | $472 | brush | 1200 | 2 | 1 | 1 |
| 30 | 0.144% | 42.8 | 11.2 | 121.52 | $1,079 | brush | 1200 | 2 | 2 | 2 |
| 35 | 0.198% | 37.3 | 19.3 | 171.02 | $1,934 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.270% | 39.0 | 30.5 | 220.73 | $3,038 | scraper | 1700 | 3 | 2 | 4 |
| 45 | 0.379% | 64.9 | 41.5 | 481.69 | $5,446 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.519% | 89.2 | 50.9 | 746.79 | $9,180 | scraper | 5150 | 3 | 3 | 5 |
| 55 | 0.673% | 86.9 | 73.7 | 940.42 | $13,882 | scraper | 5150 | 3 | 4 | 6 |
| 60 | 0.905% | 160.5 | 76.7 | 1940.09 | $23,583 | scraper | 5150 | 4 | 4 | 6 |
| 65 | 1.163% | 177.3 | 93.0 | 2882.78 | $37,997 | scraper | 7210 | 4 | 4 | 6 |
| 70 | 1.416% | 149.7 | 109.5 | 4721.15 | $61,602 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.715% | 194.5 | 111.3 | 6321.07 | $93,208 | 3 | 7210 | 4 | 5 | 7 |
| 80 | 2.108% | 284.8 | 126.6 | 7327.77 | $129,847 | 3 | 10300 | 5 | 5 | 7 |
| 85 | 2.539% | 269.2 | 175.6 | 14203.95 | $200,866 | 3 | 14420 | 5 | 5 | 8 |
| 90 | 3.056% | 333.3 | 202.0 | 14524.98 | $273,491 | 3 | 14420 | 5 | 5 | 8 |
| 95 | 3.592% | 357.7 | 203.6 | 23438.29 | $390,683 | 3 | 14420 | 6 | 6 | 8 |
| 100 | 4.172% | 386.8 | 217.0 | 34884.98 | $565,108 | 3 | 14420 | 6 | 6 | 8 |
| 105 | 4.883% | 420.1 | 318.7 | 38862.72 | $759,421 | 3 | 14420 | 6 | 7 | 8 |
| 110 | 5.705% | 416.8 | 439.4 | 42443.81 | $971,640 | 3 | 14420 | 6 | 7 | 8 |
| 115 | 6.837% | 707.8 | 470.3 | 65167.83 | $1,297,479 | 4 | 14420 | 6 | 7 | 8 |
| 120 | 8.001% | 749.4 | 462.6 | 134739.32 | $1,971,176 | 4 | 14420 | 7 | 7 | 8 |

## Beats on the house seed (reference player)

- 2:32 first tile finished
- 3:00 tool: pastry brush
- 5:15 system: order tickets (the first from a table)
- 13:12 system: the first perk
- 13:46 system: tube inlets
- 14:00 system: the first small moment
- 19:17 zone 2 certified
- 20:12 system: the first find
- 20:42 crew: ants
- 28:41 zone 1 finished
- 30:34 zone 3 certified
- 39:20 tool: bench scraper
- 43:36 system: the first popping-candy chain
- 44:55 system: pager
- 48:13 tool: dowsing fork
- 52:07 system: tube travel
- 52:54 zone 2 finished
- 57:29 zone 4 certified
- 63:43 system: hookup
- 65:14 zone 3 finished
- 73:18 tool: crumb vac
- 77:08 crew: busbots
- 79:30 zone 5 certified
- 88:36 system: zipline
- 92:27 zone 4 finished
- 92:28 zone 6 certified
- 103:56 crew: suction posts
- 111:25 tool: the Glazier
- 118:17 zone 7 certified

Gaps: median 3:46, longest 11:28. The beat list grows with tickets, milestones and finds (M4).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 46 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:32 |
| 0:03:30 | tool.brush | tool | 0:03:00 |
| 0:06:00 | system.tickets | system | 0:05:15 |
| 0:10:00 | system.perks | system | 0:13:12 |
| 0:14:00 | system.finds | system | 0:20:12 |
| 0:17:00 | system.inlets | system | 0:13:46 |
| 0:19:00 | zone.2 | zone | 0:19:17 |
| 0:21:00 | crew.ants | crew | 0:20:42 |
| 0:25:00 | system.moments | system | 0:14:00 |
| 0:30:00 | zone.1.done | zone | 0:28:41 |
| 0:38:00 | zone.3 | zone | 0:30:34 |
| 0:39:00 | system.candy | system | 0:43:36 |
| 0:40:00 | tool.scraper | tool | 0:39:20 |
| 0:45:00 | tool.fork | tool | 0:48:13 |
| 0:50:00 | system.pager | system | 0:44:55 |
| 0:55:00 | system.tubePass | system | 0:52:07 |
| 1:01:00 | zone.4 | zone | 0:57:29 |
| 1:10:00 | system.hookup | system | 1:03:43 |
| 1:15:00 | tool.vac | tool | 1:13:18 |
| 1:20:00 | crew.bots | crew | 1:17:08 |
| 1:26:00 | zone.5 | zone | 1:19:30 |
| 1:32:00 | system.zipline | system | 1:28:36 |
| 1:42:00 | zone.6 | zone | 1:32:28 |
| 1:50:00 | crew.posts | crew | 1:43:56 |
| 1:58:00 | tool.ride | tool | 1:51:25 |
| 2:06:00 | zone.7 | zone | 1:58:17 |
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
| 13:45 | legs.permits | convenience | 1 | $6.00 | 8:31 | best |
| 14:31 | carry.funnel | friction | 5 | $8.00 | 39:09 | random |
| 14:49 | legs.walk | friction | 2 | $8.00 | 53:29 | best |
| 15:25 | brush.radius | rate | 5 | $10.00 | 8:28 | best |
| 15:56 | carry.tub | friction | 1 | $10.00 | 10:52 | best |
| 16:22 | carry.intake | friction | 3 | $10.00 | 105:10 | random |
| 16:58 | brush.rate | rate | 5 | $10.00 | 10:47 | best |
| 17:36 | paper.raise | value | 2 | $15.00 | 5:03 | best |
| 19:17 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 20:42 | crew.ants | unlock | 1 | $50.00 | 5:57 | gate |
| 21:29 | brush.radius | rate | 6 | $15.00 | 5:17 | best |
| 21:29 | paper.tileBonus | value | 2 | $12.00 | 5:53 | best |
| 21:29 | paper.zoneBonus | value | 1 | $50.00 | 11:09 | random |
| 21:54 | carry.tub | friction | 2 | $12.00 | 11:57 | best |
| 22:40 | legs.skates | friction | 1 | $40.00 | 126:22 | best |
| 23:25 | carry.intake | friction | 4 | $40.00 | 224:34 | random |
| 24:32 | carry.tub | friction | 3 | $50.00 | 28:39 | random |
| 25:28 | crew.colonies | rate | 1 | $50.00 | 5:25 | best |
| 26:33 | legs.permits | convenience | 2 | $50.00 | 43:31 | random |
| 27:07 | crew.antRate | rate | 1 | $50.00 | 12:48 | best |
| 27:56 | paper.raise | value | 3 | $60.00 | 6:59 | best |
| 28:43 | paper.raise | value | 4 | $150 | 11:55 | best |
| 30:34 | paper.cert | cert | 2 | $400 | gate | gate |
| 31:27 | crew.colonies | rate | 2 | $150 | 9:55 | best |
| 32:29 | crew.antRate | rate | 2 | $150 | 13:38 | best |
| 33:26 | crew.antRange | convenience | 1 | $150 | 20:11 | best |
| 34:18 | carry.instant | friction | 1 | $150 | 54:41 | best |
| 35:08 | legs.walk | friction | 3 | $150 | 228:12 | best |
| 35:34 | crew.colonies | rate | 3 | $200 | 10:42 | best |
| 36:39 | legs.skates | friction | 2 | $200 | 201:35 | random |
| 37:28 | paper.tileBonus | value | 3 | $200 | 19:56 | best |
| 38:36 | carry.tub | friction | 4 | $200 | 46:30 | best |
| 39:20 | scraper.unlock | unlock | 1 | $200 | 6:27 | gate |
| 40:18 | scraper.width | rate | 1 | $200 | 18:25 | best |
| 40:49 | scraper.push | rate | 1 | $200 | 19:45 | best |
| 41:28 | legs.permits | convenience | 3 | $200 | 37:48 | best |
| 41:54 | crew.antRate | rate | 3 | $250 | 9:06 | best |
| 42:44 | crew.colonies | rate | 4 | $300 | 8:41 | best |
| 43:07 | scraper.push | rate | 2 | $250 | 20:03 | best |
| 43:38 | scraper.width | rate | 2 | $250 | 17:02 | best |
| 43:38 | carry.tub | friction | 5 | $250 | 18:53 | best |
| 44:20 | carry.hopper | friction | 1 | $250 | 21:45 | best |
| 44:55 | legs.pager | convenience | 1 | $300 | 16:29 | best |
| 45:52 | legs.walk | friction | 4 | $300 | 116:26 | random |
| 46:30 | scraper.width | rate | 3 | $300 | 17:49 | random |
| 47:03 | scraper.push | rate | 3 | $300 | 19:35 | best |
| 47:43 | scraper.width | rate | 4 | $400 | 21:52 | best |
| 48:13 | fork.unlock | convenience | 1 | $400 | 24:01 | best |
| 48:45 | fork.range | convenience | 1 | $400 | 71:50 | best |
| 49:26 | carry.hopper | friction | 2 | $500 | 108:31 | best |
| 49:57 | crew.antRate | rate | 4 | $600 | 10:12 | best |
| 49:57 | legs.permits | convenience | 4 | $500 | 170:10 | best |
| 50:42 | scraper.push | rate | 4 | $600 | 22:48 | random |
| 51:22 | crew.colonies | rate | 5 | $600 | 10:55 | random |
| 52:07 | legs.tubePass | convenience | 1 | $600 | 16:01 | best |
| 52:54 | paper.raise | value | 5 | $800 | 7:12 | best |
| 52:54 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 53:24 | paper.zoneBonus | value | 2 | $600 | 11:58 | best |
| 54:18 | scraper.width | rate | 5 | $600 | 19:50 | best |
| 55:05 | paper.premium | value | 1 | $250 | no gain measured | random |
| 55:36 | crew.antRange | convenience | 2 | $800 | 14:04 | best |
| 56:06 | paper.tileBonus | value | 4 | $1,000 | 19:56 | best |
| 57:29 | paper.cert | cert | 3 | $3,000 | gate | gate |
| 58:06 | scraper.width | rate | 6 | $1,200 | 19:47 | best |
| 58:44 | legs.skates | friction | 3 | $1,200 | 189:05 | best |
| 59:30 | tweezers.snap | convenience | 3 | $500 | no gain measured | random |
| 59:30 | tweezers.speed | rate | 4 | $2,000 | no gain measured | random |
| 60:39 | crew.antRate | rate | 5 | $2,500 | 14:23 | best |
| 61:28 | fork.needle | convenience | 1 | $2,000 | 46:36 | best |
| 62:16 | paper.premium | value | 2 | $500 | no gain measured | random |
| 63:43 | carry.hookup | unlock | 1 | $6,000 | 80:45 | gate |
| 64:18 | carry.hopper | friction | 3 | $2,000 | 45:48 | best |
| 65:08 | crew.colonies | rate | 6 | $2,500 | 14:42 | best |
| 65:16 | legs.permits | convenience | 5 | $4,000 | 205:59 | random |
| 66:03 | paper.raise | value | 6 | $3,000 | 6:10 | best |
| 66:42 | paper.tips | value | 1 | $3,000 | 22:23 | random |
| 67:32 | paper.tips | value | 2 | $4,000 | 33:55 | best |
| 68:49 | fork.range | convenience | 2 | $5,000 | 137:26 | best |
| 70:14 | paper.premium | value | 3 | $4,000 | no gain measured | random |
| 71:14 | legs.walk | friction | 5 | $5,000 | 176:34 | best |
| 72:18 | carry.hookupRange | convenience | 1 | $6,000 | 135:33 | random |
| 73:18 | vac.unlock | unlock | 1 | $12,000 | 19:12 | gate |
| 74:30 | tweezers.multi | rate | 1 | $3,000 | no gain measured | random |
| 75:05 | carry.hopper | friction | 4 | $6,000 | 76:54 | best |
| 77:08 | crew.bots | unlock | 1 | $15,000 | 35:18 | gate |
| 79:30 | paper.cert | cert | 4 | $15,000 | gate | gate |
| 80:15 | crew.antRate | rate | 6 | $8,000 | 18:08 | random |
| 81:03 | crew.antRange | convenience | 3 | $8,000 | 19:42 | best |
| 81:42 | tweezers.snap | convenience | 4 | $8,000 | no gain measured | random |
| 82:28 | paper.tileBonus | value | 5 | $8,000 | 19:48 | best |
| 83:23 | vac.suction | rate | 1 | $12,000 | 26:23 | random |
| 83:32 | crew.colonies | rate | 7 | $10,000 | 24:36 | best |
| 84:18 | paper.raise | value | 7 | $12,000 | 10:44 | best |
| 84:51 | carry.hopper | friction | 5 | $10,000 | 47:32 | best |
| 85:33 | carry.hookupRange | convenience | 2 | $10,000 | 68:14 | best |
| 86:13 | legs.skates | friction | 4 | $10,000 | 140:45 | best |
| 87:19 | vac.range | convenience | 1 | $12,000 | 33:12 | best |
| 87:49 | vac.cone | convenience | 1 | $12,000 | 41:31 | best |
| 88:36 | legs.zipline | convenience | 1 | $12,000 | 49:41 | best |
| 89:45 | crew.antRange | convenience | 4 | $15,000 | 22:59 | best |
| 90:43 | vac.range | convenience | 2 | $15,000 | 37:11 | best |
| 91:41 | vac.cone | convenience | 2 | $15,000 | 43:25 | best |
| 92:28 | paper.cert | cert | 5 | $40,000 | gate | gate |
| 92:58 | legs.permits | convenience | 6 | $12,000 | 213:47 | best |
| 93:43 | carry.hookupRange | convenience | 3 | $15,000 | 35:13 | best |
| 94:48 | vac.suction | rate | 2 | $20,000 | 12:59 | best |
| 95:36 | paper.zoneBonus | value | 3 | $20,000 | 12:25 | best |
| 96:07 | crew.fleet | rate | 1 | $20,000 | 18:18 | best |
| 96:44 | fork.readout | convenience | 1 | $20,000 | 40:12 | random |
| 97:14 | vac.range | convenience | 3 | $20,000 | 21:36 | best |
| 97:44 | vac.suction | rate | 3 | $25,000 | 19:09 | best |
| 98:15 | vac.cone | convenience | 3 | $20,000 | 27:45 | best |
| 98:53 | crew.fleet | rate | 2 | $25,000 | 19:13 | best |
| 99:52 | crew.botSpeed | rate | 1 | $25,000 | 27:02 | best |
| 100:47 | crew.botWidth | rate | 1 | $25,000 | 25:02 | best |
| 101:33 | crew.fleet | rate | 3 | $30,000 | 12:49 | best |
| 102:30 | crew.botSpeed | rate | 2 | $30,000 | 14:07 | best |
| 103:56 | crew.posts | unlock | 1 | $80,000 | 43:34 | gate |
| 104:55 | crew.botWidth | rate | 2 | $30,000 | 16:37 | best |
| 105:57 | paper.tips | value | 3 | $30,000 | 21:51 | best |
| 106:39 | vac.suction | rate | 4 | $30,000 | 35:32 | best |
| 107:51 | crew.fleet | rate | 4 | $50,000 | 15:23 | best |
| 108:53 | crew.botWidth | rate | 3 | $50,000 | 16:14 | best |
| 109:55 | paper.premium | value | 4 | $15,000 | no gain measured | random |
| 111:25 | ride.unlock | unlock | 1 | $150,000 | 10:20 | gate |
| 112:45 | vac.suction | rate | 5 | $50,000 | 16:46 | best |
| 113:35 | vac.range | convenience | 4 | $50,000 | 59:06 | best |
| 114:17 | carry.hookupRange | convenience | 4 | $60,000 | 89:50 | best |
| 115:41 | legs.permits | convenience | 7 | $60,000 | 83:16 | best |
| 116:29 | paper.raise | value | 8 | $100,000 | 15:17 | best |
| 118:17 | paper.cert | cert | 6 | $300,000 | gate | gate |
| 119:15 | fork.range | convenience | 3 | $80,000 | 99:34 | best |
| 119:50 | crew.antRange | convenience | 5 | $100,000 | 23:26 | random |
| 120:21 | crew.botSpeed | rate | 3 | $100,000 | 15:07 | best |
| 121:19 | crew.postRadius | convenience | 1 | $100,000 | 21:41 | best |
| 121:19 | tweezers.speed | rate | 5 | $12,000 | no gain measured | random |
| 121:57 | crew.postCount | rate | 1 | $100,000 | 24:30 | best |

Median gap between purchases: 34 s in the first 30 minutes, 47 s after. Median payback of rate and value levels: 13:38.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house first.pluck | 1.1 s | 1.3 s |
| steady house first.sale | 10.3 s | 11.1 s |
| steady house first.purchase | 11.4 s | 12.1 s |
| steady house first.brush | 3:37 | 3:00 |
| steady house first.tile | 2:45 | 2:32 |
| steady house buys.10 | 21 | 20 |
| steady house buys.30 | 50 | 49 |
| steady house first.inlet | 18:28 | 19:12 |
| steady house first.cert2 | 18:35 | 19:17 |
| steady house first.crew | 20:35 | 21:11 |
| steady house share.0:30 | 0.158% | 0.144% |
| steady house share.1:00 | 0.906% | 0.905% |
| steady house share.2:00 | 8.235% | 8.001% |
| steady house player.share | 56.7% (from 91 min) | 57.0% (from 82 min) |
| steady house cadence.0-30 | 32 s | 34 s |
| steady house cadence.30+ | 45 s | 47 s |
| steady house cadence.max | 2:53 | 2:22 |
| steady house novelty.median | 4:16 | 3:46 |
| steady house novelty.max | 12:44 | 11:28 |
| steady house payback.min | 34.0 s | 38.2 s |
| steady house payback.start | 77.3 s | 84.0 s |
| steady house payback.rise | 0-30: 7:35; 30-60: 16:42; 60-90: 20:05; 90-120: 20:55 | 0-30: 6:21; 30-60: 17:49; 60-90: 18:58; 90-120: 16:41 |
| steady house payback.outliers | 0 of 73 | 0 of 71 |
| steady house payback.later | "7 bought, 7 of them on the random fifth" | 8 bought, 8 of them on the random fifth |
| steady house tool.ahead | "brush 4.40x, scraper 1.57x, vac 1.45x, Glazier 1.84x" | brush 4.72x, scraper 1.78x, vac 1.75x, Glazier 1.73x |
| steady house removal.rising | 5.0 < 23.0 < 54.6 < 65.9 < 122.2 < 203.7 < 290.8 < 418.8 < 508.5 < 566.3 < 782.5 < 1270.5 /s | 4.8 < 19.9 < 50.8 < 65.9 < 130.4 < 201.7 < 267.7 < 362.2 < 496.4 < 584.8 < 802.5 < 1202.1 /s |
| steady house tickets.pace | "18 by 122:00, one every 6:41; 22 done" | 18 by 122:00, one every 6:44; 21 done |
| steady house finds.pace | "12 by 122:00, one every 10:10" | 12 by 122:00, one every 10:10 |
| steady house loops.15 | longest gap 8:02 | longest gap 7:39 |
| steady house loops.45 | longest gap 14:05 | longest gap 11:41 |
| steady house stars.share | 69 by 122:00 (45%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken |
| steady 11 first.pluck | 1.1 s | 1.3 s |
| steady 11 first.sale | 10.3 s | 11.1 s |
| steady 11 first.purchase | 11.4 s | 12.1 s |
| steady 11 first.brush | 3:12 | 3:16 |
| steady 11 first.tile | 2:36 | 2:40 |
| steady 11 buys.10 | 21 | 20 |
| steady 11 buys.30 | 52 | 50 |
| steady 11 first.inlet | 18:40 | 16:07 |
| steady 11 first.cert2 | 18:51 | 19:17 |
| steady 11 first.crew | 20:23 | 21:15 |
| steady 11 share.0:30 | 0.161% | 0.151% |
| steady 11 share.1:00 | 1.034% | 1.003% |
| steady 11 share.2:00 | 8.679% | 8.616% |
| steady 11 player.share | 54.9% (from 92 min) | 54.4% (from 92 min) |
| steady 11 cadence.0-30 | 35 s | 33 s |
| steady 11 novelty.median | 3:05 | 2:49 |
| steady 11 novelty.max | 11:39 | 10:26 |
| steady 11 payback.min | 93.8 s | 99.4 s |
| steady 11 payback.start | 100.1 s | 106.0 s |
| steady 11 payback.rise | 0-30: 6:44; 30-60: 16:24; 60-90: 18:31; 90-120: 18:20 | 0-30: 7:02; 30-60: 14:37; 60-90: 21:01; 90-120: 18:02 |
| steady 11 payback.outliers | 0 of 74 | 0 of 75 |
| steady 11 payback.later | "8 bought, 6 of them on the random fifth" | 8 bought, 7 of them on the random fifth |
| steady 11 tool.ahead | "brush 3.96x, scraper 2.05x, vac 1.64x, Glazier 1.12x" | brush 3.82x, scraper 1.71x, vac 1.66x, Glazier 1.21x |
| steady 11 removal.rising | 5.0 < 25.6 < 53.5 < 77.3 < 144.8 < 235.0 < 310.8 < 437.2 < 519.6 < 598.9 < 956.0 < 1180.7 /s | 4.7 < 20.9 < 53.5 < 69.4 < 147.9 < 228.8 < 267.0 < 421.7 < 552.3 < 612.4 < 896.1 < 1236.5 /s |
| steady 11 tickets.pace | "18 by 122:00, one every 6:34; 21 done" | 18 by 122:00, one every 6:35; 22 done |
| steady 11 finds.pace | "12 by 122:00, one every 10:10" | 11 by 122:00, one every 11:05 |
| steady 11 loops.15 | longest gap 8:29 | longest gap 7:54 |
| steady 11 loops.45 | longest gap 11:04 | longest gap 12:25 |
| steady 11 stars.share | 68 by 122:00 (44%); 10 perks taken | 67 by 122:00 (44%); 10 perks taken |
| steady 22 first.pluck | 1.1 s | 1.3 s |
| steady 22 first.sale | 10.3 s | 11.1 s |
| steady 22 first.purchase | 11.4 s | 12.1 s |
| steady 22 first.brush | 3:06 | 3:11 |
| steady 22 first.tile | 2:37 | 2:40 |
| steady 22 first.inlet | 19:10 | 19:47 |
| steady 22 first.cert2 | 18:11 | 18:50 |
| steady 22 first.crew | 20:05 | 20:48 |
| steady 22 share.0:30 | 0.146% | 0.137% |
| steady 22 share.1:00 | 0.930% | 0.926% |
| steady 22 share.2:00 | 8.145% | 8.305% |
| steady 22 player.share | 55.9% (from 92 min) | 55.5% (from 92 min) |
| steady 22 cadence.30+ | 38 s | 43 s |
| steady 22 cadence.max | 2:33 | 2:16 |
| steady 22 novelty.median | 2:59 | 4:12 |
| steady 22 novelty.max | 13:11 | 10:34 |
| steady 22 payback.min | 101.5 s | 108.5 s |
| steady 22 payback.start | 108.2 s | 115.7 s |
| steady 22 payback.rise | 0-30: 6:56; 30-60: 14:23; 60-90: 18:46; 90-120: 18:58 | 0-30: 6:52; 30-60: 12:09; 60-90: 21:14; 90-120: 17:54 |
| steady 22 payback.outliers | 0 of 71 | 0 of 72 |
| steady 22 payback.later | "10 bought, 9 of them on the random fifth" | 10 bought, 9 of them on the random fifth |
| steady 22 tool.ahead | "brush 3.95x, scraper 1.63x, vac 1.36x, Glazier 1.37x" | brush 3.79x, scraper 1.79x, vac 1.44x, Glazier 1.41x |
| steady 22 removal.rising | 4.9 < 20.7 < 50.6 < 68.4 < 131.4 < 210.8 < 273.6 < 407.0 < 518.0 < 580.4 < 774.8 < 1224.1 /s | 4.6 < 19.8 < 47.1 < 66.6 < 138.5 < 208.0 < 297.1 < 426.2 < 540.4 < 595.3 < 858.7 < 1146.2 /s |
| steady 22 tickets.pace | "18 by 122:00, one every 6:42; 21 done" | 18 by 122:00, one every 6:37; 21 done |
| steady 22 finds.pace | "12 by 122:00, one every 10:10" | 12 by 122:00, one every 10:10 |
| steady 22 loops.15 | longest gap 9:03 | longest gap 7:28 |
| steady 22 loops.45 | longest gap 13:53 | longest gap 10:34 |
| steady 22 stars.share | 70 by 122:00 (45%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken |
| steady 33 first.pluck | 1.1 s | 1.3 s |
| steady 33 first.sale | 10.3 s | 11.1 s |
| steady 33 first.purchase | 11.4 s | 12.1 s |
| steady 33 first.brush | 3:13 | 3:18 |
| steady 33 first.tile | 2:39 | 2:43 |
| steady 33 first.inlet | 14:42 | 19:07 |
| steady 33 first.cert2 | 18:21 | 19:18 |
| steady 33 first.crew | 20:09 | 20:21 |
| steady 33 share.0:30 | 0.165% | 0.152% |
| steady 33 share.1:00 | 0.974% | 0.924% |
| steady 33 share.2:00 | 8.571% | 8.243% |
| steady 33 player.share | 55.9% (from 82 min) | 52.6% (from 90 min) |
| steady 33 cadence.0-30 | 32 s | 33 s |
| steady 33 cadence.30+ | 45 s | 43 s |
| steady 33 cadence.max | 2:20 | 2:36 |
| steady 33 novelty.median | 3:09 | 3:18 |
| steady 33 novelty.max | 11:40 | 18:48 |
| steady 33 payback.min | 93.8 s | 99.4 s |
| steady 33 payback.start | 97.3 s | 103.2 s |
| steady 33 payback.rise | 0-30: 6:59; 30-60: 14:50; 60-90: 19:41; 90-120: 17:01 | 0-30: 7:25; 30-60: 16:04; 60-90: 18:40; 90-120: 21:27 |
| steady 33 payback.outliers | 0 of 71 | 1 of 70: paper.tileBonus 2 at 14:22 3.1x |
| steady 33 payback.later | "11 bought, 9 of them on the random fifth" | 11 bought, 10 of them on the random fifth |
| steady 33 payback.unseen | 1 bought: vac.suction 6 at 121:27 (random) | 0 bought |
| steady 33 tool.ahead | "brush 4.23x, scraper 1.65x, vac 1.26x, Glazier 1.54x" | brush 4.07x, scraper 1.62x, vac 1.25x, Glazier 1.23x |
| steady 33 removal.rising | 5.2 < 25.6 < 55.8 < 69.8 < 137.8 < 216.0 < 305.0 < 431.2 < 503.8 < 621.1 < 887.6 < 1229.2 /s | 4.8 < 22.1 < 52.8 < 69.6 < 131.6 < 202.8 < 324.1 < 428.6 < 525.4 < 636.3 < 876.9 < 1040.9 /s |
| steady 33 tickets.pace | "18 by 122:00, one every 6:35; 21 done" | 18 by 122:00, one every 6:43; 21 done |
| steady 33 finds.pace | "11 by 122:00, one every 11:05" | 12 by 122:00, one every 10:10 |
| steady 33 loops.15 | longest gap 7:44 | longest gap 9:03 |
| steady 33 loops.45 | longest gap 13:25 | longest gap 9:46 |
| steady 33 stars.share | 66 by 122:00 (43%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken |
| steady 44 first.pluck | 1.1 s | 1.3 s |
| steady 44 first.sale | 10.3 s | 11.1 s |
| steady 44 first.purchase | 11.4 s | 12.1 s |
| steady 44 first.brush | 3:12 | 3:16 |
| steady 44 first.tile | 2:37 | 2:41 |
| steady 44 buys.30 | 50 | 49 |
| steady 44 first.inlet | 18:39 | 19:26 |
| steady 44 first.cert2 | 18:06 | 18:58 |
| steady 44 first.crew | 19:47 | 20:45 |
| steady 44 share.0:30 | 0.151% | 0.144% |
| steady 44 share.1:00 | 0.997% | 0.952% |
| steady 44 share.2:00 | 8.265% | 8.382% |
| steady 44 player.share | 55.7% (from 92 min) | 54.8% (from 92 min) |
| steady 44 cadence.0-30 | 32 s | 34 s |
| steady 44 cadence.30+ | 40 s | 46 s |
| steady 44 cadence.max | 2:56 | 2:34 |
| steady 44 novelty.median | 2:37 | 2:56 |
| steady 44 novelty.max | 13:38 | 12:58 |
| steady 44 payback.min | 93.8 s | 99.4 s |
| steady 44 payback.start | 100.1 s | 106.0 s |
| steady 44 payback.rise | 0-30: 8:02; 30-60: 14:32; 60-90: 20:53; 90-120: 18:16 | 0-30: 8:15; 30-60: 13:33; 60-90: 18:57; 90-120: 20:49 |
| steady 44 payback.outliers | 0 of 71 | 0 of 72 |
| steady 44 payback.later | "10 bought, 7 of them on the random fifth" | 10 bought, 7 of them on the random fifth |
| steady 44 tool.ahead | "brush 4.23x, scraper 1.18x, vac 1.25x, Glazier 0.69x" | brush 3.86x, scraper 1.69x, vac 1.23x, Glazier 0.98x |
| steady 44 removal.rising | 5.2 < 22.4 < 51.2 < 83.5 < 143.9 < 215.6 < 291.9 < 431.1 < 514.5 < 621.9 < 878.0 < 1068.1 /s | 4.7 < 21.7 < 49.1 < 67.6 < 134.7 < 220.9 < 334.7 < 424.6 < 581.8 < 629.5 < 881.6 < 1037.8 /s |
| steady 44 tickets.pace | "18 by 122:00, one every 6:36; 21 done" | 18 by 122:00, one every 6:35; 22 done |
| steady 44 finds.pace | "10 by 122:00, one every 12:12" | 11 by 122:00, one every 11:05 |
| steady 44 loops.15 | longest gap 10:08 | longest gap 9:29 |
| steady 44 loops.45 | longest gap 13:49 | longest gap 9:29 |
| steady 44 stars.share | 64 by 122:00 (42%); 10 perks taken | 67 by 122:00 (44%); 10 perks taken |
| expert house share.0:30 | 0.325% | 0.301% |
| expert house share.1:00 | 2.233% | 2.279% |
| expert 11 share.0:30 | 0.314% | 0.296% |
| expert 11 share.1:00 | 2.242% | 2.024% |
| expert 22 share.0:30 | 0.323% | 0.302% |
| expert 22 share.1:00 | 2.332% | 2.062% |
| expert 33 share.0:30 | 0.313% | 0.334% |
| expert 33 share.1:00 | 2.158% | 2.276% |
| expert 44 share.0:30 | 0.306% | 0.292% |
| expert 44 share.1:00 | 2.130% | 2.254% |
| casual house share.0:30 | 0.035% | 0.032% |
| casual house share.1:00 | 0.271% | 0.265% |
| casual 11 share.0:30 | 0.041% | 0.037% |
| casual 11 share.1:00 | 0.285% | 0.272% |
| casual 22 share.0:30 | 0.037% | 0.032% |
| casual 22 share.1:00 | 0.264% | 0.257% |
| casual 33 share.0:30 | 0.041% | 0.038% |
| casual 33 share.1:00 | 0.279% | 0.264% |
| casual 44 share.0:30 | 0.036% | 0.033% |
| casual 44 share.1:00 | 0.265% | 0.262% |
| best house share.2:00 vs reference | 0.81x | 1.02x |
| best 11 share.2:00 vs reference | 0.77x | 0.97x |
| best 22 share.2:00 vs reference | 0.84x | 0.98x |
| best 33 share.2:00 vs reference | 0.78x | 0.90x |
| best 44 share.2:00 vs reference | 0.87x | 0.84x |
| cheapest house share.2:00 vs reference | 0.68x | 0.73x |
| cheapest 11 share.2:00 vs reference | 0.67x | 0.75x |
| cheapest 22 share.2:00 vs reference | 0.69x | 0.72x |
| cheapest 33 share.2:00 vs reference | 0.71x | 0.72x |
| cheapest 44 share.2:00 vs reference | 0.70x | 0.71x |
| random house share.2:00 vs reference | 0.65x | 0.75x |
| random 11 share.2:00 vs reference | 0.68x | 0.66x |
| random 22 share.2:00 vs reference | 0.76x | 0.71x |
| random 33 share.2:00 vs reference | 0.63x | 0.77x |
| random 44 share.2:00 vs reference | 0.66x | 0.68x |
| saver house share.2:00 vs reference | 0.93x | 1.12x |
| saver 11 share.2:00 vs reference | 0.96x | 0.90x |
| saver 22 share.2:00 vs reference | 0.94x | 0.99x |
| saver 33 share.2:00 vs reference | 0.98x | 1.02x |
| saver 44 share.2:00 vs reference | 0.89x | 0.94x |
| rusher house share.2:00 vs reference | 1.09x | 1.05x |
| rusher 11 share.2:00 vs reference | 0.94x | 1.01x |
| rusher 22 share.2:00 vs reference | 1.03x | 0.97x |
| rusher 33 share.2:00 vs reference | 1.07x | 1.02x |
| rusher 44 share.2:00 vs reference | 1.05x | 1.03x |
| nocrew house share.2:00 vs reference | 0.54x | 0.67x |
| nocrew 11 share.2:00 vs reference | 0.55x | 0.57x |
| nocrew 22 share.2:00 vs reference | 0.62x | 0.61x |
| nocrew 33 share.2:00 vs reference | 0.54x | 0.61x |
| nocrew 44 share.2:00 vs reference | 0.47x | 0.61x |
| manager house share.2:00 vs reference | 0.34x | 0.35x |
| manager 11 share.2:00 vs reference | 0.30x | 0.33x |
| manager 22 share.2:00 vs reference | 0.33x | 0.31x |
| manager 33 share.2:00 vs reference | 0.32x | 0.34x |
| manager 44 share.2:00 vs reference | 0.31x | 0.30x |
| completionist house share.2:00 vs reference | 0.97x | 1.03x |
| completionist 11 share.2:00 vs reference | 0.93x | 0.89x |
| completionist 22 share.2:00 vs reference | 1.04x | 1.01x |
| completionist 33 share.2:00 vs reference | 0.91x | 0.96x |
| completionist 44 share.2:00 vs reference | 0.95x | 0.91x |
