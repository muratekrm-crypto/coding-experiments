# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **122 minutes** of play. Each milestone's runs reach as far as the systems built so far: the first hour with M2, two hours with M3.
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **all met on every seed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv` (with the reason for each), `samples.csv` (one row a minute), `policies.csv` (the matrix against the reference), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.

## Reference player (steady), every seed

| Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|
| first sprinkle plucked within 10 s | 1.1 s | 1.1 s | 1.1 s | 1.1 s | 1.1 s | met |
| first sale within 60 s | 10.3 s | 10.3 s | 10.3 s | 10.3 s | 10.3 s | met |
| first purchase within 2 min | 11.4 s | 11.4 s | 11.4 s | 11.4 s | 11.4 s | met |
| the brush within 5 min | 3:37 | 3:12 | 3:06 | 3:13 | 3:12 | met |
| first tile finished within 6 min | 2:45 | 2:36 | 2:37 | 2:39 | 2:37 | met |
| at least 8 purchases by minute 10 | 21 | 21 | 20 | 21 | 21 | met |
| at least 25 purchases by minute 30 | 50 | 52 | 50 | 50 | 50 | met |
| first tube inlet placed by about minute 20 (22:00) | 18:28 | 18:40 | 19:10 | 14:42 | 18:39 | met |
| zone 2 certificate by about minute 20 (22:00) | 18:35 | 18:51 | 18:11 | 18:21 | 18:06 | met |
| first crew placed between minutes 18 and 30 | 20:35 | 20:23 | 20:05 | 20:09 | 19:47 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.158% | 0.161% | 0.146% | 0.165% | 0.151% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.906% | 1.034% | 0.930% | 0.974% | 0.997% | met |
| share removed at 2:00 between 4% and 10% | 8.235% | 8.679% | 8.145% | 8.571% | 8.265% | met |
| player's own work at least 40% of removal in every 30-minute window | 56.7% (from 91 min) | 54.9% (from 92 min) | 55.9% (from 92 min) | 55.9% (from 82 min) | 55.7% (from 92 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 32 s | 35 s | 35 s | 32 s | 32 s | met |
| median gap between purchases 90 s or less from 0:30 | 45 s | 42 s | 38 s | 45 s | 40 s | met |
| no gap between purchases longer than 4 minutes | 2:53 | 2:15 | 2:33 | 2:20 | 2:56 | met |
| something new: median gap 8 minutes or less | 4:16 | 3:05 | 2:59 | 3:09 | 2:37 | met |
| something new: no gap longer than 15 minutes | 12:44 | 11:39 | 13:11 | 11:40 | 13:38 | met |
| no payback under 20 s at purchase | 34.0 s | 93.8 s | 101.5 s | 93.8 s | 93.8 s | met |
| median payback a minute or two at the start (first 5 minutes) | 77.3 s | 100.1 s | 108.2 s | 97.3 s | 100.1 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 7:35; 30-60: 16:42; 60-90: 20:05; 90-120: 20:55 | 0-30: 6:44; 30-60: 16:24; 60-90: 18:31; 90-120: 18:20 | 0-30: 6:56; 30-60: 14:23; 60-90: 18:46; 90-120: 18:58 | 0-30: 6:59; 30-60: 14:50; 60-90: 19:41; 90-120: 17:01 | 0-30: 8:02; 30-60: 14:32; 60-90: 20:53; 90-120: 18:16 | met |
| no level over 3x the median payback of its half hour | 0 of 73 | 0 of 74 | 0 of 71 | 0 of 71 | 0 of 71 | met |
| levels whose worth is not income are not judged by payback (hand orders and the last sprinkle: stars and tips) *(reported)* | 7 bought, 7 of them on the random fifth | 8 bought, 6 of them on the random fifth | 10 bought, 9 of them on the random fifth | 11 bought, 9 of them on the random fifth | 10 bought, 7 of them on the random fifth | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes) are random buys only | 0 bought | 0 bought | 0 bought | 1 bought: vac.suction 6 at 121:27 (random) | 0 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.40x, scraper 1.57x, vac 1.45x, Glazier 1.84x | brush 3.96x, scraper 2.05x, vac 1.64x, Glazier 1.12x | brush 3.95x, scraper 1.63x, vac 1.36x, Glazier 1.37x | brush 4.23x, scraper 1.65x, vac 1.26x, Glazier 1.54x | brush 4.23x, scraper 1.18x, vac 1.25x, Glazier 0.69x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 5.0 < 23.0 < 54.6 < 65.9 < 122.2 < 203.7 < 290.8 < 418.8 < 508.5 < 566.3 < 782.5 < 1270.5 /s | 5.0 < 25.6 < 53.5 < 77.3 < 144.8 < 235.0 < 310.8 < 437.2 < 519.6 < 598.9 < 956.0 < 1180.7 /s | 4.9 < 20.7 < 50.6 < 68.4 < 131.4 < 210.8 < 273.6 < 407.0 < 518.0 < 580.4 < 774.8 < 1224.1 /s | 5.2 < 25.6 < 55.8 < 69.8 < 137.8 < 216.0 < 305.0 < 431.2 < 503.8 < 621.1 < 887.6 < 1229.2 /s | 5.2 < 22.4 < 51.2 < 83.5 < 143.9 < 215.6 < 291.9 < 431.1 < 514.5 < 621.9 < 878.0 < 1068.1 /s | met |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 18 by 122:00, one every 6:41; 22 done | 18 by 122:00, one every 6:34; 21 done | 18 by 122:00, one every 6:42; 21 done | 18 by 122:00, one every 6:35; 21 done | 18 by 122:00, one every 6:36; 21 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (an average over the whole run: reported until M5) *(reported)* | 12 by 122:00, one every 10:10 | 12 by 122:00, one every 10:10 | 12 by 122:00, one every 10:10 | 11 by 122:00, one every 11:05 | 10 by 122:00, one every 12:12 | not met (reported) |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 8:02 | longest gap 8:29 | longest gap 9:03 | longest gap 7:44 | longest gap 10:08 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 14:05 | longest gap 11:04 | longest gap 13:53 | longest gap 13:25 | longest gap 13:49 | met |
| the reference earns about two thirds to three quarters of a complete run's 154 stars (over the whole run: reported until M5) *(reported)* | 69 by 122:00 (45%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken | 70 by 122:00 (45%); 10 perks taken | 66 by 122:00 (43%); 10 perks taken | 64 by 122:00 (42%); 10 perks taken | not met (reported) |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:37 | 2:45 | 18:35 | 20:35 | 39:05 | 21 / 50 | 0.158% | 0.906% | 56.7% |
| steady | 11 | 3:12 | 2:36 | 18:51 | 20:23 | 37:12 | 21 / 52 | 0.161% | 1.034% | 54.9% |
| steady | 22 | 3:06 | 2:37 | 18:11 | 20:05 | 38:57 | 20 / 50 | 0.146% | 0.930% | 55.9% |
| steady | 33 | 3:13 | 2:39 | 18:21 | 20:09 | 38:02 | 21 / 50 | 0.165% | 0.974% | 55.9% |
| steady | 44 | 3:12 | 2:37 | 18:06 | 19:47 | 29:21 | 21 / 50 | 0.151% | 0.997% | 55.7% |
| expert | house | 1:53 | 1:37 | 10:23 | 14:09 | 32:03 | 27 / 59 | 0.325% | 2.233% | 53.4% |
| expert | 11 | 1:53 | 1:37 | 10:22 | 14:30 | 34:16 | 26 / 58 | 0.314% | 2.242% | 61.9% |
| expert | 22 | 1:53 | 1:37 | 10:23 | 14:23 | 32:08 | 27 / 59 | 0.323% | 2.332% | 52.5% |
| expert | 33 | 1:53 | 1:38 | 10:29 | 14:07 | 33:03 | 26 / 58 | 0.313% | 2.158% | 55.0% |
| expert | 44 | 1:53 | 1:37 | 10:31 | 14:16 | 32:48 | 27 / 58 | 0.306% | 2.130% | 57.8% |
| casual | house | 11:24 | 5:35 | 38:41 | 41:11 | 56:11 | 13 / 35 | 0.035% | 0.271% | 50.5% |
| casual | 11 | 11:24 | 5:35 | 37:35 | 39:46 | 55:17 | 13 / 37 | 0.041% | 0.285% | 49.2% |
| casual | 22 | 11:24 | 5:35 | 38:17 | 41:15 | 56:16 | 13 / 35 | 0.037% | 0.264% | 49.0% |
| casual | 33 | 11:24 | 5:36 | 38:25 | 40:16 | 55:11 | 13 / 37 | 0.041% | 0.279% | 50.0% |
| casual | 44 | 11:24 | 5:35 | 38:16 | 41:46 | 56:21 | 13 / 35 | 0.036% | 0.265% | 50.2% |

## Policy matrix (to 2:00)

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.

| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | 26.30% (24.35% to 28.12%) | 3.18x (2.84x to 3.42x) | 0.76x (0.74x to 0.77x) | 0.73x (0.72x to 0.76x) | 3.32x (2.92x to 3.54x) | pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time) | not met (reported) |
| Casual | 2.12% (2.07% to 2.20%) | 0.26x (0.25x to 0.26x) | 1.53x (1.52x to 1.59x) | -; over 1.02x on 5 | 0.25x (0.24x to 0.26x) | pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00) | not met (reported) |
| Best payback | 6.73% (6.69% to 7.21%) | 0.81x (0.77x to 0.87x) | 1.01x (1.00x to 1.05x) | -; over 1.02x on 5 | 0.79x (0.76x to 0.88x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Cheapest first | 5.76% (5.62% to 6.11%) | 0.69x (0.67x to 0.71x) | 1.05x (1.03x to 1.06x) | -; over 1.02x on 5 | 0.67x (0.65x to 0.69x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Random purchases | 5.46% (5.36% to 6.20%) | 0.66x (0.63x to 0.76x) | 1.05x (1.03x to 1.10x) | -; over 1.02x on 5 | 0.65x (0.60x to 0.74x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Saver (hoards for the next tool) | 7.69% (7.38% to 8.37%) | 0.94x (0.89x to 0.98x) | 1.07x (1.04x to 1.10x) | 1.01x (1.01x to 1.02x); over 1.02x on 3 | 0.95x (0.90x to 0.99x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Far-zone rusher | 8.65% (8.16% to 9.20%) | 1.05x (0.94x to 1.09x) | 0.97x (0.96x to 1.00x) | 0.99x (0.98x to 1.02x) | 1.05x (0.93x to 1.09x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| No crew | 4.62% (3.88% to 5.03%) | 0.54x (0.47x to 0.62x) | 1.11x (1.06x to 1.17x) | -; over 1.02x on 5 | 0.52x (0.45x to 0.59x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Crew manager (no hand tools after 1:00) | 2.73% (2.58% to 2.78%) | 0.32x (0.30x to 0.34x) | 1.02x (0.98x to 1.14x) | -; over 1.02x on 5 | 0.24x (0.22x to 0.25x) | removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long) | met |
| Completionist (every ticket and find) | 8.00% (7.79% to 8.50%) | 0.95x (0.91x to 1.04x) | 1.01x (0.99x to 1.04x) | 1.00x (0.99x to 1.01x); over 1.02x on 3 | 0.95x (0.91x to 1.05x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |

## Perks (to 2:00)

Every built perk should be taken by at least one player of the matrix: a perk nobody takes is filler. Read over the whole game (M5), so reported, not gated: not taken by anyone yet: colourChain.

| Perk | Stars | Taken by |
|---|---|---|
| colourChain | 10 | - |
| earlySweep | 8 | Steady active (the reference), Fast expert, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| candyJump | 8 | Steady active (the reference), Fast expert, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| nightShift | 8 | Cheapest first, Random purchases |
| sweepSpread | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| wideChute | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| glazeSkate | 8 | Fast expert, Random purchases, No crew |
| crewReports | 6 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| forkCandy | 5 | Casual, Cheapest first, Random purchases |
| thirdHand | 9 | Steady active (the reference), Fast expert, Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| swapAnytime | 3 | Fast expert, Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| chainSweep | 9 | Steady active (the reference), Fast expert, Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| handChains | 6 | Casual, Cheapest first, Random purchases |
| glintRange | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| rideOnPour | 5 | Fast expert |
| botFollow | 8 | Fast expert, Far-zone rusher, Crew manager (no hand tools after 1:00) |
| colonyMove | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| postCandy | 5 | Fast expert, Random purchases |
| luckyMug | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 1.1 | 0.0 | 0.62 | $0.62 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.001% | 1.6 | 0.0 | 1.80 | $2.42 | tweezers | 40 | 1 | 0 | 0 |
| 3 | 0.001% | 2.4 | 0.0 | 1.74 | $4.16 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.001% | 1.9 | 0.0 | 2.10 | $6.26 | tweezers | 110 | 1 | 0 | 0 |
| 5 | 0.002% | 5.8 | 0.0 | 3.49 | $9.75 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.010% | 7.5 | 0.0 | 5.57 | $37.60 | brush | 170 | 1 | 0 | 0 |
| 15 | 0.023% | 13.6 | 0.0 | 11.79 | $96.53 | brush | 500 | 1 | 0 | 0 |
| 20 | 0.053% | 32.4 | 0.0 | 26.76 | $230 | brush | 800 | 2 | 1 | 0 |
| 25 | 0.097% | 30.2 | 8.7 | 63.06 | $546 | brush | 1200 | 2 | 1 | 2 |
| 30 | 0.158% | 43.2 | 14.5 | 138.22 | $1,237 | brush | 1200 | 3 | 2 | 3 |
| 35 | 0.215% | 37.7 | 22.2 | 159.50 | $2,034 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.284% | 35.6 | 30.3 | 216.08 | $3,115 | scraper | 1700 | 3 | 2 | 4 |
| 45 | 0.395% | 62.8 | 47.6 | 525.88 | $5,744 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.517% | 72.5 | 55.8 | 527.69 | $8,382 | scraper | 5150 | 3 | 3 | 5 |
| 55 | 0.684% | 94.0 | 73.1 | 1027.81 | $13,522 | scraper | 5150 | 3 | 4 | 6 |
| 60 | 0.906% | 156.6 | 76.5 | 1731.81 | $22,181 | scraper | 5150 | 4 | 4 | 6 |
| 65 | 1.169% | 174.5 | 93.6 | 4031.26 | $42,337 | scraper | 7210 | 4 | 4 | 6 |
| 70 | 1.462% | 190.4 | 109.7 | 4449.35 | $64,584 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.842% | 269.0 | 129.4 | 6524.80 | $97,208 | 3 | 7210 | 4 | 5 | 7 |
| 80 | 2.261% | 269.1 | 162.5 | 7513.43 | $134,775 | 3 | 10300 | 5 | 5 | 7 |
| 85 | 2.741% | 317.1 | 177.7 | 10654.77 | $188,049 | 3 | 14420 | 5 | 5 | 8 |
| 90 | 3.233% | 323.1 | 191.5 | 20608.81 | $291,093 | 3 | 14420 | 6 | 5 | 8 |
| 95 | 3.740% | 336.6 | 191.4 | 22280.14 | $402,493 | 3 | 14420 | 6 | 5 | 8 |
| 100 | 4.314% | 389.2 | 212.1 | 33973.20 | $572,359 | 3 | 14420 | 6 | 6 | 8 |
| 105 | 5.001% | 397.7 | 317.4 | 41415.92 | $779,439 | 3 | 14420 | 6 | 7 | 8 |
| 110 | 5.809% | 367.2 | 478.2 | 85675.79 | $1,207,818 | 3 | 14420 | 6 | 7 | 8 |
| 115 | 7.120% | 878.6 | 482.4 | 73146.49 | $1,573,550 | 4 | 14420 | 6 | 7 | 8 |
| 120 | 8.235% | 606.9 | 555.6 | 106669.95 | $2,106,900 | 4 | 14420 | 6 | 7 | 8 |

## Beats on the house seed (reference player)

- 2:45 first tile finished
- 3:37 tool: pastry brush
- 5:22 system: order tickets (the first from a table)
- 12:41 system: the first perk
- 13:16 system: tube inlets
- 14:08 system: the first small moment
- 18:35 zone 2 certified
- 19:26 system: the first find
- 20:10 crew: ants
- 27:55 zone 1 finished
- 29:51 zone 3 certified
- 39:05 tool: bench scraper
- 40:39 system: the first popping-candy chain
- 41:57 system: pager
- 47:17 tool: dowsing fork
- 51:46 zone 2 finished
- 52:59 system: tube travel
- 58:09 zone 4 certified
- 63:29 zone 3 finished
- 63:30 system: hookup
- 71:12 tool: crumb vac
- 75:28 crew: busbots
- 79:53 zone 5 certified
- 88:33 zone 4 finished
- 89:41 zone 6 certified
- 90:54 system: zipline
- 102:19 crew: suction posts
- 109:16 tool: the Glazier

Gaps: median 4:16, longest 12:44. The beat list grows with tickets, milestones and finds (M4).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 46 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:45 |
| 0:03:30 | tool.brush | tool | 0:03:37 |
| 0:06:00 | system.tickets | system | 0:05:22 |
| 0:10:00 | system.perks | system | 0:12:41 |
| 0:14:00 | system.finds | system | 0:19:26 |
| 0:17:00 | system.inlets | system | 0:13:16 |
| 0:19:00 | zone.2 | zone | 0:18:35 |
| 0:21:00 | crew.ants | crew | 0:20:10 |
| 0:25:00 | system.moments | system | 0:14:08 |
| 0:30:00 | zone.1.done | zone | 0:27:55 |
| 0:38:00 | zone.3 | zone | 0:29:51 |
| 0:39:00 | system.candy | system | 0:40:39 |
| 0:40:00 | tool.scraper | tool | 0:39:05 |
| 0:45:00 | tool.fork | tool | 0:47:17 |
| 0:50:00 | system.pager | system | 0:41:57 |
| 0:55:00 | system.tubePass | system | 0:52:59 |
| 1:01:00 | zone.4 | zone | 0:58:09 |
| 1:10:00 | system.hookup | system | 1:03:30 |
| 1:15:00 | tool.vac | tool | 1:11:12 |
| 1:20:00 | crew.bots | crew | 1:15:28 |
| 1:26:00 | zone.5 | zone | 1:19:53 |
| 1:32:00 | system.zipline | system | 1:30:54 |
| 1:42:00 | zone.6 | zone | 1:29:41 |
| 1:50:00 | crew.posts | crew | 1:42:19 |
| 1:58:00 | tool.ride | tool | 1:49:16 |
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
| 2:00 | carry.funnel | friction | 2 | $0.80 | 25:00 | random |
| 2:23 | carry.apron | friction | 2 | $0.40 | 7:44 | random |
| 3:37 | brush.unlock | unlock | 1 | $3.00 | 3:06 | gate |
| 3:37 | carry.apron | friction | 3 | $0.50 | 9:41 | best |
| 4:18 | legs.walk | friction | 1 | $0.50 | 46:23 | best |
| 4:57 | carry.funnel | friction | 3 | $2.50 | 51:55 | random |
| 5:41 | paper.raise | value | 1 | $3.00 | 5:55 | random |
| 6:19 | brush.radius | rate | 1 | $3.00 | 16:39 | best |
| 6:53 | paper.tileBonus | value | 1 | $3.00 | 8:33 | best |
| 7:29 | brush.rate | rate | 1 | $3.00 | 13:26 | random |
| 7:54 | carry.apron | friction | 4 | $2.50 | 15:11 | best |
| 8:25 | brush.radius | rate | 2 | $3.00 | 6:24 | best |
| 8:43 | carry.intake | friction | 1 | $2.00 | 39:24 | random |
| 9:18 | brush.radius | rate | 3 | $4.00 | 7:28 | best |
| 9:49 | brush.rate | rate | 2 | $3.00 | 8:06 | best |
| 10:28 | brush.radius | rate | 4 | $5.00 | 6:51 | best |
| 10:51 | brush.rate | rate | 3 | $4.00 | 7:13 | best |
| 11:08 | carry.apron | friction | 5 | $4.00 | 13:46 | best |
| 11:38 | carry.intake | friction | 2 | $4.00 | 36:29 | random |
| 12:01 | brush.rate | rate | 4 | $5.00 | 8:43 | best |
| 12:21 | carry.funnel | friction | 4 | $4.00 | 11:06 | random |
| 13:16 | legs.permits | convenience | 1 | $6.00 | 9:13 | best |
| 13:58 | legs.walk | friction | 2 | $8.00 | 57:37 | random |
| 14:20 | brush.radius | rate | 5 | $10.00 | 10:26 | best |
| 14:49 | carry.tub | friction | 1 | $10.00 | 11:08 | best |
| 15:26 | brush.rate | rate | 5 | $10.00 | 13:10 | best |
| 15:49 | carry.intake | friction | 3 | $10.00 | 66:06 | random |
| 16:14 | carry.funnel | friction | 5 | $8.00 | 20:32 | best |
| 16:47 | carry.tub | friction | 2 | $12.00 | 18:37 | best |
| 18:35 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 20:10 | crew.ants | unlock | 1 | $50.00 | 6:57 | gate |
| 20:42 | paper.raise | value | 2 | $15.00 | 3:46 | best |
| 20:58 | crew.colonies | rate | 1 | $50.00 | 6:13 | best |
| 20:58 | paper.tileBonus | value | 2 | $15.00 | 7:41 | random |
| 21:26 | brush.radius | rate | 6 | $15.00 | 6:38 | best |
| 22:12 | paper.zoneBonus | value | 1 | $50.00 | 19:03 | best |
| 22:56 | legs.skates | friction | 1 | $40.00 | 121:33 | random |
| 23:44 | carry.tub | friction | 3 | $50.00 | 31:20 | random |
| 24:41 | paper.raise | value | 3 | $60.00 | 7:21 | best |
| 25:16 | carry.intake | friction | 4 | $40.00 | 139:58 | random |
| 26:14 | crew.antRate | rate | 1 | $50.00 | 11:41 | best |
| 26:45 | legs.permits | convenience | 2 | $50.00 | 51:54 | best |
| 27:58 | crew.colonies | rate | 2 | $150 | 11:12 | best |
| 29:51 | paper.cert | cert | 2 | $400 | gate | gate |
| 30:54 | paper.raise | value | 4 | $150 | 7:17 | best |
| 31:55 | crew.antRate | rate | 2 | $150 | 14:18 | best |
| 32:50 | crew.antRange | convenience | 1 | $150 | 23:05 | best |
| 33:40 | carry.instant | friction | 1 | $150 | 56:08 | best |
| 34:32 | legs.walk | friction | 3 | $150 | 224:52 | best |
| 35:42 | crew.colonies | rate | 3 | $200 | 10:39 | best |
| 36:22 | legs.skates | friction | 2 | $200 | 205:09 | random |
| 37:07 | paper.tileBonus | value | 3 | $200 | 21:22 | best |
| 38:06 | carry.tub | friction | 4 | $200 | 50:00 | best |
| 39:05 | scraper.unlock | unlock | 1 | $200 | 7:31 | gate |
| 40:11 | scraper.width | rate | 1 | $200 | 18:10 | best |
| 40:41 | crew.antRate | rate | 3 | $250 | 9:28 | best |
| 40:41 | crew.colonies | rate | 4 | $300 | 9:34 | best |
| 41:26 | scraper.push | rate | 1 | $200 | 18:03 | best |
| 41:57 | legs.pager | convenience | 1 | $300 | 20:45 | best |
| 42:27 | legs.permits | convenience | 3 | $200 | 23:58 | best |
| 42:57 | scraper.push | rate | 2 | $250 | 21:58 | best |
| 43:28 | scraper.width | rate | 2 | $250 | 16:47 | best |
| 43:58 | scraper.push | rate | 3 | $300 | 19:08 | best |
| 44:29 | carry.tub | friction | 5 | $250 | 31:12 | best |
| 44:59 | carry.hopper | friction | 1 | $250 | 30:57 | best |
| 45:39 | legs.walk | friction | 4 | $300 | 161:20 | random |
| 46:24 | scraper.width | rate | 3 | $300 | 32:03 | random |
| 47:17 | fork.unlock | convenience | 1 | $400 | 35:01 | best |
| 47:57 | crew.antRate | rate | 4 | $600 | 10:26 | best |
| 48:48 | scraper.width | rate | 4 | $400 | 39:53 | best |
| 49:26 | carry.hopper | friction | 2 | $500 | 74:59 | best |
| 50:16 | fork.range | convenience | 1 | $400 | 71:33 | best |
| 50:55 | legs.permits | convenience | 4 | $500 | 69:25 | best |
| 51:25 | crew.colonies | rate | 5 | $600 | 10:02 | best |
| 51:55 | scraper.push | rate | 4 | $600 | 19:15 | random |
| 51:55 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 52:25 | paper.zoneBonus | value | 2 | $600 | 12:31 | best |
| 52:59 | legs.tubePass | convenience | 1 | $600 | 11:56 | best |
| 54:11 | tweezers.snap | convenience | 3 | $500 | no gain measured | random |
| 54:41 | paper.raise | value | 5 | $800 | 6:11 | best |
| 54:41 | paper.premium | value | 1 | $250 | no gain measured | random |
| 55:21 | scraper.width | rate | 5 | $600 | 15:44 | best |
| 55:58 | crew.antRange | convenience | 2 | $800 | 13:52 | best |
| 56:33 | paper.tileBonus | value | 4 | $1,000 | 21:05 | best |
| 58:09 | paper.cert | cert | 3 | $3,000 | gate | gate |
| 58:43 | scraper.width | rate | 6 | $1,200 | 16:42 | best |
| 59:20 | legs.skates | friction | 3 | $1,200 | 531:31 | best |
| 60:26 | crew.antRate | rate | 5 | $2,500 | 16:03 | best |
| 61:13 | fork.needle | convenience | 1 | $2,000 | 49:42 | best |
| 61:55 | tweezers.speed | rate | 4 | $2,000 | no gain measured | random |
| 62:45 | carry.hopper | friction | 3 | $2,000 | 47:24 | random |
| 63:30 | carry.hookup | unlock | 1 | $6,000 | 37:23 | gate |
| 64:00 | paper.raise | value | 6 | $3,000 | 6:47 | best |
| 64:40 | paper.premium | value | 2 | $500 | no gain measured | random |
| 65:10 | crew.colonies | rate | 6 | $2,500 | 13:13 | best |
| 65:41 | paper.tips | value | 1 | $3,000 | 20:27 | best |
| 66:28 | tweezers.multi | rate | 1 | $3,000 | no gain measured | random |
| 67:12 | legs.permits | convenience | 5 | $4,000 | 116:02 | best |
| 68:19 | legs.walk | friction | 5 | $5,000 | 454:47 | random |
| 71:12 | vac.unlock | unlock | 1 | $12,000 | 17:23 | gate |
| 71:57 | crew.antRate | rate | 6 | $8,000 | 20:59 | best |
| 72:41 | fork.range | convenience | 2 | $5,000 | 109:28 | best |
| 73:39 | paper.premium | value | 3 | $4,000 | no gain measured | random |
| 75:28 | crew.bots | unlock | 1 | $15,000 | 35:25 | gate |
| 76:19 | paper.tips | value | 2 | $6,000 | 28:27 | best |
| 77:23 | carry.hookupRange | convenience | 1 | $6,000 | 85:26 | random |
| 78:08 | carry.hopper | friction | 4 | $6,000 | 107:52 | random |
| 79:53 | paper.cert | cert | 4 | $15,000 | gate | gate |
| 80:34 | crew.antRange | convenience | 3 | $8,000 | 21:18 | best |
| 81:27 | tweezers.snap | convenience | 4 | $8,000 | no gain measured | random |
| 82:17 | paper.tileBonus | value | 5 | $8,000 | 21:13 | best |
| 83:10 | carry.hookupRange | convenience | 2 | $10,000 | 69:12 | random |
| 84:08 | crew.colonies | rate | 7 | $10,000 | 25:36 | best |
| 84:54 | carry.hopper | friction | 5 | $10,000 | 186:40 | random |
| 85:40 | legs.skates | friction | 4 | $10,000 | 578:57 | best |
| 86:32 | paper.raise | value | 7 | $12,000 | 8:33 | best |
| 87:11 | vac.suction | rate | 1 | $12,000 | 19:44 | best |
| 87:41 | crew.antRange | convenience | 4 | $15,000 | 21:58 | best |
| 88:19 | vac.range | convenience | 1 | $12,000 | 25:53 | best |
| 89:41 | paper.cert | cert | 5 | $40,000 | gate | gate |
| 90:17 | vac.cone | convenience | 1 | $12,000 | 16:36 | best |
| 90:54 | legs.zipline | convenience | 1 | $12,000 | 24:22 | best |
| 91:37 | legs.permits | convenience | 6 | $12,000 | 57:33 | best |
| 92:14 | vac.range | convenience | 2 | $15,000 | 20:08 | best |
| 93:06 | vac.cone | convenience | 2 | $15,000 | 25:43 | best |
| 93:41 | carry.hookupRange | convenience | 3 | $15,000 | 54:46 | best |
| 94:29 | paper.zoneBonus | value | 3 | $20,000 | 19:50 | best |
| 95:17 | vac.suction | rate | 2 | $20,000 | 16:23 | best |
| 95:47 | vac.range | convenience | 3 | $20,000 | 24:27 | best |
| 96:18 | vac.suction | rate | 3 | $25,000 | 22:26 | best |
| 96:18 | crew.fleet | rate | 1 | $20,000 | 24:42 | best |
| 97:12 | fork.readout | convenience | 1 | $20,000 | 43:15 | random |
| 98:03 | vac.cone | convenience | 3 | $20,000 | 32:33 | best |
| 98:46 | crew.fleet | rate | 2 | $25,000 | 30:06 | best |
| 99:47 | crew.botSpeed | rate | 1 | $25,000 | 35:12 | best |
| 100:23 | crew.botWidth | rate | 1 | $25,000 | 34:53 | best |
| 102:19 | crew.posts | unlock | 1 | $80,000 | 43:34 | gate |
| 103:16 | crew.fleet | rate | 3 | $30,000 | 12:58 | best |
| 103:46 | crew.botSpeed | rate | 2 | $30,000 | 19:19 | best |
| 104:26 | crew.botWidth | rate | 2 | $30,000 | 14:42 | best |
| 105:14 | paper.tips | value | 3 | $30,000 | 24:46 | best |
| 105:47 | vac.suction | rate | 4 | $30,000 | 23:55 | best |
| 106:55 | crew.fleet | rate | 4 | $50,000 | 13:49 | best |
| 108:15 | crew.botWidth | rate | 3 | $50,000 | 17:59 | best |
| 108:59 | vac.suction | rate | 5 | $50,000 | 18:28 | best |
| 109:16 | ride.unlock | unlock | 1 | $150,000 | 20:54 | gate |
| 109:16 | vac.range | convenience | 4 | $50,000 | 51:47 | best |
| 109:16 | paper.premium | value | 4 | $15,000 | no gain measured | random |
| 110:35 | carry.hookupRange | convenience | 4 | $60,000 | 167:46 | best |
| 111:25 | legs.permits | convenience | 7 | $60,000 | 270:04 | best |
| 112:37 | fork.range | convenience | 3 | $80,000 | 156:17 | best |
| 113:43 | paper.raise | value | 8 | $100,000 | 15:16 | best |
| 115:27 | crew.botSpeed | rate | 3 | $100,000 | 21:47 | best |
| 116:55 | crew.antRange | convenience | 5 | $100,000 | 33:44 | best |
| 117:51 | crew.fleet | rate | 5 | $120,000 | 20:55 | best |
| 118:54 | crew.postRadius | convenience | 1 | $100,000 | 28:10 | best |
| 119:24 | crew.botSpeed | rate | 4 | $150,000 | 21:47 | best |
| 120:31 | vac.cone | convenience | 4 | $80,000 | no gain measured | random |
| 121:27 | crew.postCount | rate | 1 | $100,000 | 36:01 | best |

Median gap between purchases: 32 s in the first 30 minutes, 45 s after. Median payback of rate and value levels: 15:44.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house first.brush | 2:42 | 3:37 |
| steady house first.tile | 2:32 | 2:45 |
| steady house first.inlet | 17:55 | 18:28 |
| steady house first.cert2 | 18:14 | 18:35 |
| steady house first.crew | 20:16 | 20:35 |
| steady house share.0:30 | 0.147% | 0.158% |
| steady house share.1:00 | 0.764% | 0.906% |
| steady house share.2:00 | 6.616% | 8.235% |
| steady house player.share | 57.2% (from 92 min) | 56.7% (from 91 min) |
| steady house cadence.0-30 | 31 s | 32 s |
| steady house cadence.30+ | 52 s | 45 s |
| steady house cadence.max | 2:48 | 2:53 |
| steady house novelty.median | 5:32 | 4:16 |
| steady house novelty.max | 20:51 | 12:44 |
| steady house payback.rise | 0-30: 6:11; 30-60: 15:26; 60-90: 21:20; 90-120: 19:55 | 0-30: 7:35; 30-60: 16:42; 60-90: 20:05; 90-120: 20:55 |
| steady house payback.outliers | 0 of 65 | 0 of 73 |
| steady house payback.later | 7 bought | 7 bought, 7 of them on the random fifth |
| steady house tool.ahead | "brush 5.50x, scraper 1.64x, vac 1.38x" | brush 4.40x, scraper 1.57x, vac 1.45x, Glazier 1.84x |
| steady house removal.rising | 5.6 < 24.2 < 47.1 < 66.4 < 102.1 < 154.6 < 239.2 < 353.7 < 437.6 < 533.2 < 632.8 < 867.5 /s | 5.0 < 23.0 < 54.6 < 65.9 < 122.2 < 203.7 < 290.8 < 418.8 < 508.5 < 566.3 < 782.5 < 1270.5 /s |
| steady 11 first.brush | 2:34 | 3:12 |
| steady 11 first.tile | 2:29 | 2:36 |
| steady 11 buys.10 | 22 | 21 |
| steady 11 buys.30 | 50 | 52 |
| steady 11 first.inlet | 18:04 | 18:40 |
| steady 11 first.cert2 | 18:20 | 18:51 |
| steady 11 share.0:30 | 0.146% | 0.161% |
| steady 11 share.1:00 | 0.892% | 1.034% |
| steady 11 share.2:00 | 7.280% | 8.679% |
| steady 11 player.share | 56.5% (from 91 min) | 54.9% (from 92 min) |
| steady 11 cadence.0-30 | 32 s | 35 s |
| steady 11 cadence.30+ | 47 s | 42 s |
| steady 11 cadence.max | 2:59 | 2:15 |
| steady 11 novelty.median | 4:32 | 3:05 |
| steady 11 novelty.max | 14:40 | 11:39 |
| steady 11 payback.rise | 0-30: 6:59; 30-60: 16:30; 60-90: 14:22; 90-120: 16:11 | 0-30: 6:44; 30-60: 16:24; 60-90: 18:31; 90-120: 18:20 |
| steady 11 payback.outliers | 0 of 65 | 0 of 74 |
| steady 11 payback.later | 9 bought | 8 bought, 6 of them on the random fifth |
| steady 11 tool.ahead | "brush 4.88x, scraper 2.52x, vac 1.51x" | brush 3.96x, scraper 2.05x, vac 1.64x, Glazier 1.12x |
| steady 11 removal.rising | 5.3 < 24.5 < 46.7 < 66.7 < 129.7 < 194.3 < 275.9 < 354.7 < 511.6 < 531.9 < 676.0 < 994.6 /s | 5.0 < 25.6 < 53.5 < 77.3 < 144.8 < 235.0 < 310.8 < 437.2 < 519.6 < 598.9 < 956.0 < 1180.7 /s |
| steady 22 buys.10 | 21 | 20 |
| steady 22 first.inlet | 17:52 | 19:10 |
| steady 22 first.cert2 | 18:07 | 18:11 |
| steady 22 first.crew | 20:10 | 20:05 |
| steady 22 share.0:30 | 0.147% | 0.146% |
| steady 22 share.1:00 | 0.867% | 0.930% |
| steady 22 share.2:00 | 7.095% | 8.145% |
| steady 22 player.share | 55.0% (from 92 min) | 55.9% (from 92 min) |
| steady 22 cadence.0-30 | 33 s | 35 s |
| steady 22 cadence.30+ | 48 s | 38 s |
| steady 22 cadence.max | 2:57 | 2:33 |
| steady 22 novelty.median | 5:50 | 2:59 |
| steady 22 novelty.max | 14:20 | 13:11 |
| steady 22 payback.rise | 0-30: 6:30; 30-60: 16:43; 60-90: 17:25; 90-120: 18:16 | 0-30: 6:56; 30-60: 14:23; 60-90: 18:46; 90-120: 18:58 |
| steady 22 payback.outliers | 0 of 65 | 0 of 71 |
| steady 22 payback.later | 10 bought | 10 bought, 9 of them on the random fifth |
| steady 22 tool.ahead | "brush 4.47x, scraper 1.84x, vac 1.36x" | brush 3.95x, scraper 1.63x, vac 1.36x, Glazier 1.37x |
| steady 22 removal.rising | 5.5 < 24.4 < 47.2 < 66.2 < 121.4 < 189.5 < 265.5 < 369.5 < 495.7 < 552.8 < 627.9 < 949.4 /s | 4.9 < 20.7 < 50.6 < 68.4 < 131.4 < 210.8 < 273.6 < 407.0 < 518.0 < 580.4 < 774.8 < 1224.1 /s |
| steady 33 first.brush | 2:33 | 3:13 |
| steady 33 first.tile | 2:29 | 2:39 |
| steady 33 buys.10 | 22 | 21 |
| steady 33 buys.30 | 49 | 50 |
| steady 33 first.inlet | 18:33 | 14:42 |
| steady 33 first.cert2 | 18:44 | 18:21 |
| steady 33 first.crew | 20:46 | 20:09 |
| steady 33 share.0:30 | 0.140% | 0.165% |
| steady 33 share.1:00 | 0.847% | 0.974% |
| steady 33 share.2:00 | 7.220% | 8.571% |
| steady 33 player.share | 53.6% (from 92 min) | 55.9% (from 82 min) |
| steady 33 cadence.0-30 | 34 s | 32 s |
| steady 33 cadence.30+ | 51 s | 45 s |
| steady 33 cadence.max | 2:41 | 2:20 |
| steady 33 novelty.median | 4:55 | 3:09 |
| steady 33 novelty.max | 15:00 | 11:40 |
| steady 33 payback.rise | 0-30: 5:56; 30-60: 15:53; 60-90: 13:30; 90-120: 18:30 | 0-30: 6:59; 30-60: 14:50; 60-90: 19:41; 90-120: 17:01 |
| steady 33 payback.outliers | 0 of 65 | 0 of 71 |
| steady 33 payback.later | 3 bought | 11 bought, 9 of them on the random fifth |
| steady 33 tool.ahead | "brush 4.85x, scraper 1.86x, vac 1.25x" | brush 4.23x, scraper 1.65x, vac 1.26x, Glazier 1.54x |
| steady 33 removal.rising | 5.3 < 21.9 < 46.0 < 66.8 < 118.9 < 184.8 < 269.3 < 366.4 < 508.3 < 529.7 < 688.3 < 974.9 /s | 5.2 < 25.6 < 55.8 < 69.8 < 137.8 < 216.0 < 305.0 < 431.2 < 503.8 < 621.1 < 887.6 < 1229.2 /s |
| steady 44 first.brush | 2:34 | 3:12 |
| steady 44 first.tile | 2:29 | 2:37 |
| steady 44 first.inlet | 17:54 | 18:39 |
| steady 44 first.cert2 | 18:17 | 18:06 |
| steady 44 first.crew | 20:22 | 19:47 |
| steady 44 share.0:30 | 0.145% | 0.151% |
| steady 44 share.1:00 | 0.864% | 0.997% |
| steady 44 share.2:00 | 6.983% | 8.265% |
| steady 44 player.share | 56.7% (from 92 min) | 55.7% (from 92 min) |
| steady 44 cadence.30+ | 46 s | 40 s |
| steady 44 cadence.max | 2:55 | 2:56 |
| steady 44 novelty.median | 5:11 | 2:37 |
| steady 44 novelty.max | 16:30 | 13:38 |
| steady 44 payback.start | 106.4 s | 100.1 s |
| steady 44 payback.rise | 0-30: 7:34; 30-60: 15:01; 60-90: 17:07; 90-120: 19:52 | 0-30: 8:02; 30-60: 14:32; 60-90: 20:53; 90-120: 18:16 |
| steady 44 payback.outliers | 0 of 65 | 0 of 71 |
| steady 44 payback.later | 10 bought | 10 bought, 7 of them on the random fifth |
| steady 44 tool.ahead | "brush 4.78x, scraper 1.47x, vac 1.38x" | brush 4.23x, scraper 1.18x, vac 1.25x, Glazier 0.69x |
| steady 44 removal.rising | 5.5 < 24.7 < 45.9 < 66.1 < 121.3 < 188.8 < 271.4 < 345.4 < 483.9 < 532.5 < 696.0 < 874.5 /s | 5.2 < 22.4 < 51.2 < 83.5 < 143.9 < 215.6 < 291.9 < 431.1 < 514.5 < 621.9 < 878.0 < 1068.1 /s |
| expert house share.0:30 | 0.266% | 0.325% |
| expert house share.1:00 | 1.871% | 2.233% |
| expert 11 share.0:30 | 0.269% | 0.314% |
| expert 11 share.1:00 | 1.787% | 2.242% |
| expert 22 share.0:30 | 0.276% | 0.323% |
| expert 22 share.1:00 | 1.622% | 2.332% |
| expert 33 share.0:30 | 0.279% | 0.313% |
| expert 33 share.1:00 | 1.738% | 2.158% |
| expert 44 share.0:30 | 0.271% | 0.306% |
| expert 44 share.1:00 | 1.756% | 2.130% |
| casual house share.0:30 | 0.042% | 0.035% |
| casual house share.1:00 | 0.238% | 0.271% |
| casual 11 share.0:30 | 0.042% | 0.041% |
| casual 11 share.1:00 | 0.239% | 0.285% |
| casual 22 share.0:30 | 0.041% | 0.037% |
| casual 22 share.1:00 | 0.240% | 0.264% |
| casual 33 share.0:30 | 0.042% | 0.041% |
| casual 33 share.1:00 | 0.233% | 0.279% |
| casual 44 share.0:30 | 0.041% | 0.036% |
| casual 44 share.1:00 | 0.231% | 0.265% |
| best house share.2:00 vs reference | 0.84x | 0.81x |
| best 11 share.2:00 vs reference | 0.75x | 0.77x |
| best 22 share.2:00 vs reference | 0.73x | 0.84x |
| best 33 share.2:00 vs reference | 0.75x | 0.78x |
| best 44 share.2:00 vs reference | 0.75x | 0.87x |
| cheapest house share.2:00 vs reference | 0.69x | 0.68x |
| cheapest 11 share.2:00 vs reference | 0.61x | 0.67x |
| cheapest 22 share.2:00 vs reference | 0.65x | 0.69x |
| cheapest 33 share.2:00 vs reference | 0.62x | 0.71x |
| cheapest 44 share.2:00 vs reference | 0.63x | 0.70x |
| random house share.2:00 vs reference | 0.67x | 0.65x |
| random 11 share.2:00 vs reference | 0.65x | 0.68x |
| random 22 share.2:00 vs reference | 0.62x | 0.76x |
| random 33 share.2:00 vs reference | 0.61x | 0.63x |
| saver house share.2:00 vs reference | 0.95x | 0.93x |
| saver 11 share.2:00 vs reference | 0.86x | 0.96x |
| saver 22 share.2:00 vs reference | 0.93x | 0.94x |
| saver 33 share.2:00 vs reference | 0.89x | 0.98x |
| saver 44 share.2:00 vs reference | 0.96x | 0.89x |
| rusher house share.2:00 vs reference | 1.07x | 1.09x |
| rusher 11 share.2:00 vs reference | 0.95x | 0.94x |
| rusher 22 share.2:00 vs reference | 0.93x | 1.03x |
| rusher 33 share.2:00 vs reference | 0.91x | 1.07x |
| rusher 44 share.2:00 vs reference | 0.95x | 1.05x |
| nocrew house share.2:00 vs reference | 0.61x | 0.54x |
| nocrew 11 share.2:00 vs reference | 0.61x | 0.55x |
| nocrew 22 share.2:00 vs reference | 0.63x | 0.62x |
| nocrew 33 share.2:00 vs reference | 0.63x | 0.54x |
| nocrew 44 share.2:00 vs reference | 0.61x | 0.47x |
| manager house share.2:00 vs reference | 0.28x | 0.34x |
| manager 11 share.2:00 vs reference | 0.31x | 0.30x |
| manager 44 share.2:00 vs reference | 0.27x | 0.31x |
| steady house payback.unseen | (new) | 0 bought |
| steady house tickets.pace | (new) | 18 by 122:00, one every 6:41; 22 done |
| steady house finds.pace | (new) | 12 by 122:00, one every 10:10 |
| steady house loops.15 | (new) | longest gap 8:02 |
| steady house loops.45 | (new) | longest gap 14:05 |
| steady house stars.share | (new) | 69 by 122:00 (45%); 10 perks taken |
| steady 11 payback.unseen | (new) | 0 bought |
| steady 11 tickets.pace | (new) | 18 by 122:00, one every 6:34; 21 done |
| steady 11 finds.pace | (new) | 12 by 122:00, one every 10:10 |
| steady 11 loops.15 | (new) | longest gap 8:29 |
| steady 11 loops.45 | (new) | longest gap 11:04 |
| steady 11 stars.share | (new) | 68 by 122:00 (44%); 10 perks taken |
| steady 22 payback.unseen | (new) | 0 bought |
| steady 22 tickets.pace | (new) | 18 by 122:00, one every 6:42; 21 done |
| steady 22 finds.pace | (new) | 12 by 122:00, one every 10:10 |
| steady 22 loops.15 | (new) | longest gap 9:03 |
| steady 22 loops.45 | (new) | longest gap 13:53 |
| steady 22 stars.share | (new) | 70 by 122:00 (45%); 10 perks taken |
| steady 33 payback.unseen | (new) | 1 bought: vac.suction 6 at 121:27 (random) |
| steady 33 tickets.pace | (new) | 18 by 122:00, one every 6:35; 21 done |
| steady 33 finds.pace | (new) | 11 by 122:00, one every 11:05 |
| steady 33 loops.15 | (new) | longest gap 7:44 |
| steady 33 loops.45 | (new) | longest gap 13:25 |
| steady 33 stars.share | (new) | 66 by 122:00 (43%); 10 perks taken |
| steady 44 payback.unseen | (new) | 0 bought |
| steady 44 tickets.pace | (new) | 18 by 122:00, one every 6:36; 21 done |
| steady 44 finds.pace | (new) | 10 by 122:00, one every 12:12 |
| steady 44 loops.15 | (new) | longest gap 10:08 |
| steady 44 loops.45 | (new) | longest gap 13:49 |
| steady 44 stars.share | (new) | 64 by 122:00 (42%); 10 perks taken |
| completionist house share.2:00 vs reference | (new) | 0.97x |
| completionist 11 share.2:00 vs reference | (new) | 0.93x |
| completionist 22 share.2:00 vs reference | (new) | 1.04x |
| completionist 33 share.2:00 vs reference | (new) | 0.91x |
| completionist 44 share.2:00 vs reference | (new) | 0.95x |
