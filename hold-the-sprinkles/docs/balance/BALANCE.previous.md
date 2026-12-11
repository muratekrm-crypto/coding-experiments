# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **122 minutes** of play. Each milestone's runs reach as far as the systems built so far: the first hour with M2, two hours with M3.
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **all met on every seed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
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
| at least 25 purchases by minute 30 | 50 | 51 | 50 | 50 | 50 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:18 | 16:09 | 19:47 | 14:51 | 19:14 | met |
| zone 2 certificate by about minute 20 (22:00) | 19:23 | 19:22 | 18:50 | 18:42 | 19:39 | met |
| first crew placed between minutes 18 and 30 | 21:46 | 21:08 | 20:48 | 20:23 | 21:29 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.143% | 0.150% | 0.137% | 0.154% | 0.138% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.889% | 0.968% | 0.856% | 0.950% | 0.819% | met |
| share removed at 2:00 between 4% and 10% | 8.050% | 8.558% | 7.538% | 8.792% | 7.835% | met |
| player's own work at least 40% of removal in every 30-minute window | 54.2% (from 92 min) | 56.6% (from 92 min) | 55.5% (from 91 min) | 58.0% (from 92 min) | 58.0% (from 30 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 34 s | 34 s | 35 s | 31 s | 34 s | met |
| median gap between purchases 90 s or less from 0:30 | 47 s | 42 s | 43 s | 40 s | 46 s | met |
| no gap between purchases longer than 4 minutes | 2:11 | 2:50 | 2:14 | 2:19 | 2:08 | met |
| something new: median gap 8 minutes or less | 3:25 | 3:09 | 3:17 | 3:28 | 3:36 | met |
| something new: no gap longer than 15 minutes | 12:17 | 11:01 | 11:46 | 12:03 | 13:18 | met |
| no payback under 20 s at purchase | 38.2 s | 99.4 s | 108.5 s | 99.4 s | 99.4 s | met |
| median payback a minute or two at the start (first 5 minutes) | 84.0 s | 106.0 s | 115.7 s | 103.2 s | 106.0 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:43; 30-60: 13:46; 60-90: 23:09; 90-120: 19:30 | 0-30: 6:59; 30-60: 13:49; 60-90: 20:21; 90-120: 19:26 | 0-30: 6:53; 30-60: 12:46; 60-90: 18:03; 90-120: 19:08 | 0-30: 7:49; 30-60: 13:38; 60-90: 19:03; 90-120: 18:01 | 0-30: 8:10; 30-60: 12:53; 60-90: 18:01; 90-120: 20:51 | met |
| no level over 3x the median payback of its half hour | 0 of 72 | 0 of 74 | 0 of 71 | 0 of 74 | 0 of 72 | met |
| levels whose worth is not income are not judged by payback (hand orders and the last sprinkle: stars and tips) *(reported)* | 8 bought, 7 of them on the random fifth | 9 bought, 7 of them on the random fifth | 11 bought, 11 of them on the random fifth | 11 bought, 10 of them on the random fifth | 11 bought, 9 of them on the random fifth | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 0 bought | 0 bought | 0 bought | 0 bought | 0 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.72x, scraper 1.77x, vac 1.54x, Glazier 1.45x | brush 3.82x, scraper 2.09x, vac 1.60x, Glazier 1.25x | brush 3.79x, scraper 2.03x, vac 2.03x | brush 4.07x, scraper 1.83x, vac 1.70x, Glazier 1.45x | brush 3.88x, scraper 1.29x, vac 1.55x, Glazier 1.19x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 4.8 < 18.8 < 51.3 < 69.2 < 118.1 < 203.1 < 280.6 < 401.8 < 521.9 < 562.4 < 823.8 < 1158.9 /s | 4.7 < 20.3 < 53.8 < 72.7 < 133.1 < 222.0 < 305.0 < 426.3 < 528.4 < 623.0 < 898.9 < 1193.0 /s | 4.6 < 19.8 < 47.1 < 67.5 < 124.9 < 184.2 < 249.1 < 395.6 < 478.3 < 574.5 < 736.1 < 1065.1 /s | 4.8 < 25.1 < 50.7 < 70.5 < 128.0 < 218.6 < 319.5 < 417.5 < 534.7 < 610.1 < 984.5 < 1239.7 /s | 4.7 < 19.9 < 47.8 < 70.9 < 110.9 < 174.4 < 271.5 < 413.2 < 506.2 < 597.9 < 761.6 < 1123.5 /s | met |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 18 by 122:00, one every 6:43; 22 done | 18 by 122:00, one every 6:42; 21 done | 17 by 122:00, one every 7:16; 21 done | 18 by 122:00, one every 6:35; 21 done | 18 by 122:00, one every 6:46; 21 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (an average over the whole run: reported until M5) *(reported)* | 12 by 122:00, one every 10:10 | 12 by 122:00, one every 10:10 | 12 by 122:00, one every 10:10 | 12 by 122:00, one every 10:10 | 10 by 122:00, one every 12:12 | not met (reported) |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 8:20 | longest gap 8:13 | longest gap 7:41 | longest gap 7:06 | longest gap 9:02 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 13:54 | longest gap 11:56 | longest gap 12:25 | longest gap 12:34 | longest gap 11:29 | met |
| the reference earns about two thirds to three quarters of a complete run's 154 stars (over the whole run: reported until M5) *(reported)* | 69 by 122:00 (45%); 10 perks taken | 70 by 122:00 (45%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken | 68 by 122:00 (44%); 10 perks taken | 64 by 122:00 (42%); 10 perks taken | not met (reported) |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:00 | 2:32 | 19:23 | 21:46 | 39:16 | 20 / 50 | 0.143% | 0.889% | 54.2% |
| steady | 11 | 3:16 | 2:40 | 19:22 | 21:08 | 37:27 | 20 / 51 | 0.150% | 0.968% | 56.6% |
| steady | 22 | 3:11 | 2:40 | 18:50 | 20:48 | 38:26 | 20 / 50 | 0.137% | 0.856% | 55.5% |
| steady | 33 | 3:18 | 2:43 | 18:42 | 20:23 | 37:31 | 21 / 50 | 0.154% | 0.950% | 58.0% |
| steady | 44 | 3:16 | 2:41 | 19:39 | 21:29 | 39:43 | 21 / 50 | 0.138% | 0.819% | 58.0% |
| expert | house | 1:59 | 1:44 | 10:49 | 14:48 | 33:28 | 27 / 58 | 0.294% | 2.278% | 51.5% |
| expert | 11 | 1:59 | 1:44 | 10:47 | 15:13 | 32:37 | 26 / 58 | 0.301% | 2.366% | 55.5% |
| expert | 22 | 1:59 | 1:44 | 10:50 | 15:24 | 32:17 | 26 / 58 | 0.310% | 2.156% | 58.2% |
| expert | 33 | 1:59 | 1:45 | 11:01 | 15:03 | 29:57 | 27 / 61 | 0.316% | 2.247% | 52.4% |
| expert | 44 | 1:59 | 1:44 | 11:04 | 15:01 | 33:24 | 27 / 58 | 0.288% | 2.260% | 55.4% |
| casual | house | 11:33 | 5:40 | 39:23 | 42:55 | 56:54 | 13 / 35 | 0.032% | 0.255% | 52.6% |
| casual | 11 | 11:33 | 5:40 | 38:16 | 41:24 | 55:47 | 13 / 35 | 0.038% | 0.263% | 52.0% |
| casual | 22 | 11:33 | 5:40 | 39:29 | 42:22 | 57:16 | 13 / 35 | 0.033% | 0.253% | 52.6% |
| casual | 33 | 11:33 | 5:41 | 38:55 | 42:34 | 56:32 | 13 / 36 | 0.036% | 0.260% | 51.3% |
| casual | 44 | 11:33 | 5:41 | 39:35 | 43:36 | 57:13 | 13 / 35 | 0.032% | 0.251% | 51.3% |

## Policy matrix (to 2:00)

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.

| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | 26.82% (23.98% to 27.62%) | 3.19x (3.05x to 3.43x) | 0.74x (0.73x to 0.75x) | 0.73x (0.71x to 0.74x) | 3.28x (3.13x to 3.54x) | pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time) | not met (reported) |
| Casual | 2.01% (1.96% to 2.08%) | 0.25x (0.23x to 0.28x) | 1.55x (1.51x to 1.58x) | -; over 1.02x on 5 | 0.24x (0.22x to 0.27x) | pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00) | not met (reported) |
| Best payback | 7.21% (7.20% to 7.92%) | 0.93x (0.82x to 1.00x) | 0.99x (0.96x to 1.00x) | 1.00x (1.00x to 1.00x); over 1.02x on 4 | 0.92x (0.80x to 0.98x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Cheapest first | 5.29% (5.22% to 6.06%) | 0.67x (0.62x to 0.75x) | 1.05x (1.04x to 1.07x) | -; over 1.02x on 5 | 0.64x (0.59x to 0.74x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Random purchases | 5.24% (5.00% to 5.62%) | 0.64x (0.59x to 0.75x) | 1.08x (1.05x to 1.12x) | -; over 1.02x on 5 | 0.62x (0.56x to 0.73x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Saver (hoards for the next tool) | 7.76% (7.39% to 7.98%) | 0.92x (0.88x to 1.06x) | 1.04x (0.99x to 1.07x) | 1.00x (0.99x to 1.01x); over 1.02x on 3 | 0.93x (0.89x to 1.06x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Far-zone rusher | 8.00% (7.76% to 8.54%) | 1.00x (0.93x to 1.03x) | 0.95x (0.93x to 0.99x) | 1.00x (0.99x to 1.01x); over 1.02x on 1 | 0.98x (0.90x to 1.01x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| No crew | 5.10% (4.40% to 5.65%) | 0.63x (0.58x to 0.66x) | 1.09x (1.05x to 1.10x) | -; over 1.02x on 5 | 0.62x (0.57x to 0.64x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |
| Crew manager (no hand tools after 1:00) | 2.76% (2.64% to 2.83%) | 0.33x (0.32x to 0.37x) | 1.01x (0.98x to 1.07x) | -; over 1.02x on 5 | 0.25x (0.24x to 0.27x) | removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long) | met |
| Completionist (every ticket and find) | 7.69% (7.35% to 8.26%) | 0.95x (0.86x to 1.10x) | 1.00x (0.97x to 1.04x) | 1.00x (0.98x to 1.01x); over 1.02x on 2 | 0.94x (0.85x to 1.09x) | pace at 1:00 at most 2 (finishes within twice the reference time) | met |

## Perks (to 2:00)

Every built perk should be taken by at least one player of the matrix: a perk nobody takes is filler. Read over the whole game (M5), so reported, not gated: not taken by anyone yet: colourChain, nightShift.

| Perk | Stars | Taken by |
|---|---|---|
| colourChain | 10 | - |
| earlySweep | 8 | Steady active (the reference), Fast expert, Best payback, Cheapest first, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| candyJump | 8 | Steady active (the reference), Fast expert, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| nightShift | 8 | - |
| sweepSpread | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| wideChute | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| glazeSkate | 8 | Fast expert, Random purchases |
| crewReports | 6 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| forkCandy | 5 | Casual, Cheapest first, Random purchases |
| stragglerGlow | 5 | Casual, Cheapest first, Random purchases |
| thirdHand | 9 | Steady active (the reference), Fast expert, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| ticketRadar | 4 | Casual, Cheapest first, Random purchases |
| swapAnytime | 3 | Fast expert, Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| chainSweep | 9 | Steady active (the reference), Fast expert, Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| handChains | 6 | Cheapest first, Random purchases |
| glintRange | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| rideOnPour | 5 | Fast expert |
| botFollow | 8 | Fast expert, Best payback, Random purchases, Crew manager (no hand tools after 1:00) |
| colonyMove | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| postCandy | 5 | Fast expert |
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
| 20 | 0.045% | 26.0 | 0.0 | 21.87 | $195 | brush | 800 | 2 | 1 | 0 |
| 25 | 0.086% | 30.4 | 5.9 | 55.17 | $471 | brush | 1200 | 2 | 1 | 2 |
| 30 | 0.143% | 40.9 | 12.8 | 119.46 | $1,068 | brush | 1200 | 2 | 2 | 3 |
| 35 | 0.201% | 38.8 | 21.7 | 181.62 | $1,976 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.275% | 40.2 | 30.7 | 219.37 | $3,073 | scraper | 1700 | 3 | 2 | 4 |
| 45 | 0.381% | 62.9 | 41.6 | 461.31 | $5,380 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.501% | 68.2 | 50.7 | 445.62 | $7,608 | scraper | 3605 | 3 | 3 | 5 |
| 55 | 0.662% | 100.5 | 68.4 | 1119.84 | $13,207 | scraper | 5150 | 3 | 4 | 6 |
| 60 | 0.889% | 155.2 | 76.6 | 1804.13 | $22,228 | scraper | 5150 | 4 | 4 | 6 |
| 65 | 1.119% | 155.0 | 86.4 | 2619.89 | $35,327 | scraper | 7210 | 4 | 4 | 7 |
| 70 | 1.425% | 202.9 | 111.6 | 5391.89 | $62,287 | 3 | 7210 | 4 | 4 | 7 |
| 75 | 1.839% | 293.9 | 133.8 | 8239.90 | $103,486 | 3 | 7210 | 4 | 4 | 7 |
| 80 | 2.192% | 218.8 | 150.8 | 10238.54 | $154,679 | 3 | 10300 | 5 | 5 | 7 |
| 85 | 2.689% | 337.0 | 176.7 | 13771.90 | $223,538 | 3 | 14420 | 5 | 5 | 8 |
| 90 | 3.189% | 342.6 | 180.7 | 13707.32 | $292,075 | 3 | 14420 | 5 | 5 | 8 |
| 95 | 3.727% | 363.3 | 195.4 | 27188.42 | $428,017 | 3 | 14420 | 6 | 5 | 8 |
| 100 | 4.263% | 336.5 | 224.8 | 24609.88 | $551,066 | 3 | 14420 | 6 | 6 | 8 |
| 105 | 4.937% | 371.1 | 328.4 | 48242.67 | $792,280 | 3 | 14420 | 6 | 7 | 8 |
| 110 | 5.837% | 507.8 | 430.0 | 51619.54 | $1,050,377 | 3 | 14420 | 6 | 7 | 8 |
| 115 | 6.883% | 589.5 | 505.9 | 74419.59 | $1,422,475 | 4 | 14420 | 6 | 8 | 8 |
| 120 | 8.050% | 601.3 | 611.6 | 118116.56 | $2,013,058 | 4 | 14420 | 7 | 9 | 8 |

## Beats on the house seed (reference player)

- 2:32 first tile finished
- 3:00 tool: pastry brush
- 5:15 system: order tickets (the first from a table)
- 13:12 system: the first perk
- 13:46 system: tube inlets
- 14:00 system: the first small moment
- 19:23 zone 2 certified
- 20:28 system: the first find
- 21:21 crew: ants
- 28:48 zone 1 finished
- 31:17 zone 3 certified
- 39:16 tool: bench scraper
- 42:54 system: the first popping-candy chain
- 45:21 system: pager
- 48:50 tool: dowsing fork
- 52:27 zone 2 finished
- 54:05 system: tube travel
- 58:20 zone 4 certified
- 65:20 zone 3 finished
- 65:21 system: hookup
- 67:59 tool: crumb vac
- 71:19 crew: busbots
- 75:22 zone 5 certified
- 86:07 system: zipline
- 90:14 zone 4 finished
- 91:15 zone 6 certified
- 103:32 crew: suction posts
- 112:32 tool: the Glazier
- 119:25 zone 7 certified

Gaps: median 3:25, longest 12:17. The beat list grows with tickets, milestones and finds (M4).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 46 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:32 |
| 0:03:30 | tool.brush | tool | 0:03:00 |
| 0:06:00 | system.tickets | system | 0:05:15 |
| 0:10:00 | system.perks | system | 0:13:12 |
| 0:14:00 | system.finds | system | 0:20:28 |
| 0:17:00 | system.inlets | system | 0:13:46 |
| 0:19:00 | zone.2 | zone | 0:19:23 |
| 0:21:00 | crew.ants | crew | 0:21:21 |
| 0:25:00 | system.moments | system | 0:14:00 |
| 0:30:00 | zone.1.done | zone | 0:28:48 |
| 0:38:00 | zone.3 | zone | 0:31:17 |
| 0:39:00 | system.candy | system | 0:42:54 |
| 0:40:00 | tool.scraper | tool | 0:39:16 |
| 0:45:00 | tool.fork | tool | 0:48:50 |
| 0:50:00 | system.pager | system | 0:45:21 |
| 0:55:00 | system.tubePass | system | 0:54:05 |
| 1:01:00 | zone.4 | zone | 0:58:20 |
| 1:10:00 | system.hookup | system | 1:05:21 |
| 1:15:00 | tool.vac | tool | 1:07:59 |
| 1:20:00 | crew.bots | crew | 1:11:19 |
| 1:26:00 | zone.5 | zone | 1:15:22 |
| 1:32:00 | system.zipline | system | 1:26:07 |
| 1:42:00 | zone.6 | zone | 1:31:15 |
| 1:50:00 | crew.posts | crew | 1:43:32 |
| 1:58:00 | tool.ride | tool | 1:52:32 |
| 2:06:00 | zone.7 | zone | 1:59:25 |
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
| 14:49 | paper.tileBonus | value | 2 | $9.00 | 17:14 | best |
| 15:16 | legs.walk | friction | 2 | $8.00 | 46:07 | best |
| 15:49 | brush.radius | rate | 5 | $10.00 | 8:12 | best |
| 16:27 | carry.intake | friction | 3 | $10.00 | 110:00 | random |
| 16:51 | carry.tub | friction | 1 | $10.00 | 7:50 | best |
| 17:31 | brush.rate | rate | 5 | $10.00 | 11:05 | best |
| 19:23 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 19:58 | carry.tub | friction | 2 | $12.00 | 12:55 | best |
| 21:21 | crew.ants | unlock | 1 | $50.00 | 6:57 | gate |
| 21:52 | paper.raise | value | 2 | $15.00 | 2:14 | best |
| 21:52 | brush.radius | rate | 6 | $15.00 | 5:52 | random |
| 22:23 | crew.colonies | rate | 1 | $50.00 | 6:05 | best |
| 23:17 | paper.zoneBonus | value | 1 | $50.00 | 9:51 | best |
| 24:01 | legs.skates | friction | 1 | $40.00 | 89:44 | random |
| 24:51 | carry.tub | friction | 3 | $50.00 | 30:23 | random |
| 25:46 | paper.raise | value | 3 | $60.00 | 7:40 | best |
| 26:23 | carry.intake | friction | 4 | $40.00 | 130:55 | random |
| 27:23 | crew.antRate | rate | 1 | $50.00 | 11:40 | best |
| 27:56 | legs.permits | convenience | 2 | $50.00 | 38:34 | best |
| 28:51 | crew.colonies | rate | 2 | $150 | 11:20 | best |
| 29:27 | paper.raise | value | 4 | $150 | 8:48 | best |
| 31:17 | paper.cert | cert | 2 | $400 | gate | gate |
| 32:17 | crew.antRate | rate | 2 | $150 | 13:18 | best |
| 33:14 | crew.antRange | convenience | 1 | $150 | 20:02 | best |
| 33:57 | carry.instant | friction | 1 | $150 | 56:18 | best |
| 34:52 | legs.walk | friction | 3 | $150 | 236:28 | best |
| 35:31 | crew.colonies | rate | 3 | $200 | 10:46 | best |
| 36:31 | legs.skates | friction | 2 | $200 | 184:41 | random |
| 37:20 | paper.tileBonus | value | 3 | $200 | 21:03 | best |
| 38:29 | carry.tub | friction | 4 | $200 | 47:39 | best |
| 39:16 | scraper.unlock | unlock | 1 | $200 | 6:55 | gate |
| 40:34 | scraper.width | rate | 1 | $200 | 14:14 | best |
| 41:01 | scraper.push | rate | 1 | $200 | 11:18 | best |
| 41:32 | legs.permits | convenience | 3 | $200 | 30:57 | best |
| 42:06 | crew.antRate | rate | 3 | $250 | 10:40 | best |
| 42:30 | crew.colonies | rate | 4 | $300 | 10:44 | best |
| 42:56 | scraper.push | rate | 2 | $250 | 16:53 | best |
| 43:30 | carry.tub | friction | 5 | $250 | 14:28 | best |
| 44:06 | carry.hopper | friction | 1 | $250 | 14:03 | best |
| 44:26 | scraper.width | rate | 2 | $250 | 15:35 | best |
| 45:21 | legs.pager | convenience | 1 | $300 | 15:48 | best |
| 45:59 | legs.walk | friction | 4 | $300 | 69:32 | random |
| 46:32 | scraper.width | rate | 3 | $300 | 20:02 | random |
| 47:17 | scraper.push | rate | 3 | $300 | 23:33 | best |
| 48:08 | scraper.width | rate | 4 | $350 | 32:23 | best |
| 48:50 | fork.unlock | convenience | 1 | $400 | 39:04 | best |
| 49:41 | fork.range | convenience | 1 | $400 | 103:48 | best |
| 50:19 | crew.antRate | rate | 4 | $600 | 11:26 | best |
| 50:50 | carry.hopper | friction | 2 | $500 | 38:45 | best |
| 51:32 | tweezers.snap | convenience | 3 | $500 | no gain measured | random |
| 52:03 | legs.permits | convenience | 4 | $500 | 61:26 | random |
| 52:33 | paper.raise | value | 5 | $800 | 7:20 | best |
| 53:04 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 53:04 | crew.colonies | rate | 5 | $600 | 9:45 | best |
| 53:35 | paper.premium | value | 1 | $250 | no gain measured | random |
| 54:05 | legs.tubePass | convenience | 1 | $600 | 10:03 | best |
| 54:35 | paper.zoneBonus | value | 2 | $600 | 9:46 | best |
| 55:06 | scraper.push | rate | 4 | $600 | 11:10 | best |
| 55:36 | scraper.width | rate | 5 | $600 | 15:03 | best |
| 56:13 | crew.antRange | convenience | 2 | $800 | 14:46 | best |
| 56:59 | paper.tileBonus | value | 4 | $1,000 | 20:17 | best |
| 58:20 | paper.cert | cert | 3 | $3,000 | gate | gate |
| 58:51 | scraper.width | rate | 6 | $1,200 | 21:15 | best |
| 59:59 | legs.skates | friction | 3 | $1,200 | 132:16 | random |
| 59:59 | paper.premium | value | 2 | $500 | no gain measured | random |
| 60:50 | fork.needle | convenience | 1 | $2,000 | 54:17 | best |
| 61:30 | carry.hopper | friction | 3 | $2,000 | 57:09 | best |
| 62:44 | crew.colonies | rate | 6 | $2,500 | 21:20 | random |
| 63:51 | crew.antRate | rate | 5 | $2,500 | 11:03 | best |
| 65:21 | carry.hookup | unlock | 1 | $6,000 | 35:05 | gate |
| 65:21 | paper.raise | value | 6 | $3,000 | 5:47 | best |
| 66:19 | tweezers.speed | rate | 4 | $2,000 | no gain measured | random |
| 67:59 | vac.unlock | unlock | 1 | $12,000 | 9:00 | gate |
| 68:49 | paper.tips | value | 1 | $3,000 | 25:07 | best |
| 69:25 | paper.tips | value | 2 | $3,000 | 31:41 | random |
| 70:18 | fork.range | convenience | 2 | $5,000 | 98:05 | best |
| 71:19 | crew.bots | unlock | 1 | $15,000 | 41:42 | gate |
| 72:27 | carry.hookupRange | convenience | 1 | $6,000 | 83:23 | best |
| 73:18 | paper.premium | value | 3 | $4,000 | no gain measured | random |
| 75:22 | paper.cert | cert | 4 | $15,000 | gate | gate |
| 75:52 | tweezers.multi | rate | 1 | $3,000 | 8:13 | best |
| 75:52 | legs.permits | convenience | 5 | $4,000 | no gain measured | random |
| 76:38 | legs.walk | friction | 5 | $5,000 | 264:32 | random |
| 77:24 | carry.hopper | friction | 4 | $6,000 | 54:59 | best |
| 78:29 | crew.antRate | rate | 6 | $8,000 | 17:06 | random |
| 79:26 | crew.antRange | convenience | 3 | $8,000 | 20:17 | best |
| 79:56 | vac.suction | rate | 1 | $12,000 | 44:23 | random |
| 80:27 | paper.tileBonus | value | 5 | $8,000 | 24:59 | best |
| 81:17 | carry.hopper | friction | 5 | $10,000 | 41:56 | random |
| 82:06 | crew.colonies | rate | 7 | $10,000 | 27:05 | best |
| 83:06 | carry.hookupRange | convenience | 2 | $10,000 | 71:02 | best |
| 83:36 | paper.raise | value | 7 | $12,000 | 9:03 | best |
| 84:12 | vac.range | convenience | 1 | $12,000 | 31:23 | best |
| 85:06 | vac.cone | convenience | 1 | $12,000 | 40:12 | best |
| 86:07 | legs.zipline | convenience | 1 | $12,000 | 49:20 | best |
| 87:04 | legs.skates | friction | 4 | $10,000 | 289:33 | best |
| 87:51 | legs.permits | convenience | 6 | $12,000 | 281:17 | best |
| 88:33 | crew.antRange | convenience | 4 | $15,000 | 24:11 | best |
| 89:42 | vac.range | convenience | 2 | $15,000 | 43:43 | best |
| 91:15 | paper.cert | cert | 5 | $55,000 | gate | gate |
| 92:11 | vac.cone | convenience | 2 | $15,000 | 18:40 | best |
| 93:04 | carry.hookupRange | convenience | 3 | $15,000 | 73:18 | best |
| 93:34 | crew.fleet | rate | 1 | $20,000 | 19:45 | best |
| 94:30 | paper.zoneBonus | value | 3 | $20,000 | 22:22 | best |
| 95:21 | vac.suction | rate | 2 | $20,000 | 20:39 | best |
| 96:15 | crew.fleet | rate | 2 | $25,000 | 19:03 | best |
| 97:09 | fork.readout | convenience | 1 | $20,000 | 48:29 | random |
| 98:07 | vac.range | convenience | 3 | $20,000 | 35:36 | best |
| 98:51 | vac.cone | convenience | 3 | $20,000 | 38:22 | best |
| 99:40 | crew.botSpeed | rate | 1 | $25,000 | 22:51 | best |
| 100:21 | vac.suction | rate | 3 | $25,000 | 19:30 | best |
| 101:04 | crew.botWidth | rate | 1 | $25,000 | 27:05 | best |
| 102:12 | crew.fleet | rate | 3 | $30,000 | 14:28 | best |
| 102:47 | crew.botSpeed | rate | 2 | $30,000 | 14:38 | best |
| 103:32 | crew.posts | unlock | 1 | $80,000 | 43:34 | gate |
| 104:28 | crew.botWidth | rate | 2 | $30,000 | 15:44 | best |
| 105:03 | paper.tips | value | 3 | $30,000 | 17:44 | best |
| 105:48 | vac.suction | rate | 4 | $30,000 | 20:40 | best |
| 106:50 | vac.suction | rate | 5 | $50,000 | 14:46 | best |
| 107:49 | crew.fleet | rate | 4 | $50,000 | 16:00 | best |
| 108:26 | crew.botWidth | rate | 3 | $50,000 | 17:42 | best |
| 109:27 | paper.premium | value | 4 | $15,000 | no gain measured | random |
| 109:57 | vac.range | convenience | 4 | $50,000 | 41:24 | best |
| 111:08 | carry.hookupRange | convenience | 4 | $60,000 | 159:43 | best |
| 112:32 | ride.unlock | unlock | 1 | $150,000 | 17:07 | gate |
| 113:50 | legs.permits | convenience | 7 | $60,000 | 220:39 | best |
| 114:38 | crew.postCount | rate | 1 | $80,000 | 31:15 | best |
| 115:50 | crew.postCount | rate | 2 | $80,000 | 29:53 | best |
| 117:14 | fork.range | convenience | 3 | $80,000 | 125:29 | best |
| 119:25 | paper.cert | cert | 6 | $300,000 | gate | gate |
| 119:55 | crew.antRange | convenience | 5 | $100,000 | 26:44 | random |
| 120:25 | paper.raise | value | 8 | $100,000 | 11:37 | best |
| 121:00 | paper.premium | value | 5 | $80,000 | no gain measured | random |
| 121:33 | crew.botSpeed | rate | 3 | $100,000 | 16:39 | best |

Median gap between purchases: 34 s in the first 30 minutes, 47 s after. Median payback of rate and value levels: 13:46.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house buys.30 | 49 | 50 |
| steady house first.inlet | 19:12 | 19:18 |
| steady house first.cert2 | 19:17 | 19:23 |
| steady house first.crew | 21:11 | 21:46 |
| steady house share.0:30 | 0.144% | 0.143% |
| steady house share.1:00 | 0.905% | 0.889% |
| steady house share.2:00 | 8.001% | 8.050% |
| steady house player.share | 57.0% (from 82 min) | 54.2% (from 92 min) |
| steady house cadence.max | 2:22 | 2:11 |
| steady house novelty.median | 3:46 | 3:25 |
| steady house novelty.max | 11:28 | 12:17 |
| steady house payback.rise | 0-30: 6:21; 30-60: 17:49; 60-90: 18:58; 90-120: 16:41 | 0-30: 6:43; 30-60: 13:46; 60-90: 23:09; 90-120: 19:30 |
| steady house payback.outliers | 0 of 71 | 0 of 72 |
| steady house payback.later | 8 bought, 8 of them on the random fifth | 8 bought, 7 of them on the random fifth |
| steady house tool.ahead | brush 4.72x, scraper 1.78x, vac 1.75x, Glazier 1.73x | brush 4.72x, scraper 1.77x, vac 1.54x, Glazier 1.45x |
| steady house removal.rising | 4.8 < 19.9 < 50.8 < 65.9 < 130.4 < 201.7 < 267.7 < 362.2 < 496.4 < 584.8 < 802.5 < 1202.1 /s | 4.8 < 18.8 < 51.3 < 69.2 < 118.1 < 203.1 < 280.6 < 401.8 < 521.9 < 562.4 < 823.8 < 1158.9 /s |
| steady house tickets.pace | 18 by 122:00, one every 6:44; 21 done | 18 by 122:00, one every 6:43; 22 done |
| steady house loops.15 | longest gap 7:39 | longest gap 8:20 |
| steady house loops.45 | longest gap 11:41 | longest gap 13:54 |
| steady house stars.share | 68 by 122:00 (44%); 10 perks taken | 69 by 122:00 (45%); 10 perks taken |
| steady 11 buys.30 | 50 | 51 |
| steady 11 first.inlet | 16:07 | 16:09 |
| steady 11 first.cert2 | 19:17 | 19:22 |
| steady 11 first.crew | 21:15 | 21:08 |
| steady 11 share.0:30 | 0.151% | 0.150% |
| steady 11 share.1:00 | 1.003% | 0.968% |
| steady 11 share.2:00 | 8.616% | 8.558% |
| steady 11 player.share | 54.4% (from 92 min) | 56.6% (from 92 min) |
| steady 11 cadence.0-30 | 33 s | 34 s |
| steady 11 cadence.max | 2:15 | 2:50 |
| steady 11 novelty.median | 2:49 | 3:09 |
| steady 11 novelty.max | 10:26 | 11:01 |
| steady 11 payback.rise | 0-30: 7:02; 30-60: 14:37; 60-90: 21:01; 90-120: 18:02 | 0-30: 6:59; 30-60: 13:49; 60-90: 20:21; 90-120: 19:26 |
| steady 11 payback.outliers | 0 of 75 | 0 of 74 |
| steady 11 payback.later | 8 bought, 7 of them on the random fifth | 9 bought, 7 of them on the random fifth |
| steady 11 tool.ahead | brush 3.82x, scraper 1.71x, vac 1.66x, Glazier 1.21x | brush 3.82x, scraper 2.09x, vac 1.60x, Glazier 1.25x |
| steady 11 removal.rising | 4.7 < 20.9 < 53.5 < 69.4 < 147.9 < 228.8 < 267.0 < 421.7 < 552.3 < 612.4 < 896.1 < 1236.5 /s | 4.7 < 20.3 < 53.8 < 72.7 < 133.1 < 222.0 < 305.0 < 426.3 < 528.4 < 623.0 < 898.9 < 1193.0 /s |
| steady 11 tickets.pace | 18 by 122:00, one every 6:35; 22 done | 18 by 122:00, one every 6:42; 21 done |
| steady 11 finds.pace | 11 by 122:00, one every 11:05 | 12 by 122:00, one every 10:10 |
| steady 11 loops.15 | longest gap 7:54 | longest gap 8:13 |
| steady 11 loops.45 | longest gap 12:25 | longest gap 11:56 |
| steady 11 stars.share | 67 by 122:00 (44%); 10 perks taken | 70 by 122:00 (45%); 10 perks taken |
| steady 22 share.1:00 | 0.926% | 0.856% |
| steady 22 share.2:00 | 8.305% | 7.538% |
| steady 22 player.share | 55.5% (from 92 min) | 55.5% (from 91 min) |
| steady 22 cadence.max | 2:16 | 2:14 |
| steady 22 novelty.median | 4:12 | 3:17 |
| steady 22 novelty.max | 10:34 | 11:46 |
| steady 22 payback.rise | 0-30: 6:52; 30-60: 12:09; 60-90: 21:14; 90-120: 17:54 | 0-30: 6:53; 30-60: 12:46; 60-90: 18:03; 90-120: 19:08 |
| steady 22 payback.outliers | 0 of 72 | 0 of 71 |
| steady 22 payback.later | 10 bought, 9 of them on the random fifth | 11 bought, 11 of them on the random fifth |
| steady 22 tool.ahead | brush 3.79x, scraper 1.79x, vac 1.44x, Glazier 1.41x | brush 3.79x, scraper 2.03x, vac 2.03x |
| steady 22 removal.rising | 4.6 < 19.8 < 47.1 < 66.6 < 138.5 < 208.0 < 297.1 < 426.2 < 540.4 < 595.3 < 858.7 < 1146.2 /s | 4.6 < 19.8 < 47.1 < 67.5 < 124.9 < 184.2 < 249.1 < 395.6 < 478.3 < 574.5 < 736.1 < 1065.1 /s |
| steady 22 tickets.pace | 18 by 122:00, one every 6:37; 21 done | 17 by 122:00, one every 7:16; 21 done |
| steady 22 loops.15 | longest gap 7:28 | longest gap 7:41 |
| steady 22 loops.45 | longest gap 10:34 | longest gap 12:25 |
| steady 33 first.inlet | 19:07 | 14:51 |
| steady 33 first.cert2 | 19:18 | 18:42 |
| steady 33 first.crew | 20:21 | 20:23 |
| steady 33 share.0:30 | 0.152% | 0.154% |
| steady 33 share.1:00 | 0.924% | 0.950% |
| steady 33 share.2:00 | 8.243% | 8.792% |
| steady 33 player.share | 52.6% (from 90 min) | 58.0% (from 92 min) |
| steady 33 cadence.0-30 | 33 s | 31 s |
| steady 33 cadence.30+ | 43 s | 40 s |
| steady 33 cadence.max | 2:36 | 2:19 |
| steady 33 novelty.median | 3:18 | 3:28 |
| steady 33 novelty.max | 18:48 | 12:03 |
| steady 33 payback.rise | 0-30: 7:25; 30-60: 16:04; 60-90: 18:40; 90-120: 21:27 | 0-30: 7:49; 30-60: 13:38; 60-90: 19:03; 90-120: 18:01 |
| steady 33 payback.outliers | 1 of 70: paper.tileBonus 2 at 14:22 3.1x | 0 of 74 |
| steady 33 tool.ahead | brush 4.07x, scraper 1.62x, vac 1.25x, Glazier 1.23x | brush 4.07x, scraper 1.83x, vac 1.70x, Glazier 1.45x |
| steady 33 removal.rising | 4.8 < 22.1 < 52.8 < 69.6 < 131.6 < 202.8 < 324.1 < 428.6 < 525.4 < 636.3 < 876.9 < 1040.9 /s | 4.8 < 25.1 < 50.7 < 70.5 < 128.0 < 218.6 < 319.5 < 417.5 < 534.7 < 610.1 < 984.5 < 1239.7 /s |
| steady 33 tickets.pace | 18 by 122:00, one every 6:43; 21 done | 18 by 122:00, one every 6:35; 21 done |
| steady 33 loops.15 | longest gap 9:03 | longest gap 7:06 |
| steady 33 loops.45 | longest gap 9:46 | longest gap 12:34 |
| steady 44 buys.30 | 49 | 50 |
| steady 44 first.inlet | 19:26 | 19:14 |
| steady 44 first.cert2 | 18:58 | 19:39 |
| steady 44 first.crew | 20:45 | 21:29 |
| steady 44 share.0:30 | 0.144% | 0.138% |
| steady 44 share.1:00 | 0.952% | 0.819% |
| steady 44 share.2:00 | 8.382% | 7.835% |
| steady 44 player.share | 54.8% (from 92 min) | 58.0% (from 30 min) |
| steady 44 cadence.max | 2:34 | 2:08 |
| steady 44 novelty.median | 2:56 | 3:36 |
| steady 44 novelty.max | 12:58 | 13:18 |
| steady 44 payback.rise | 0-30: 8:15; 30-60: 13:33; 60-90: 18:57; 90-120: 20:49 | 0-30: 8:10; 30-60: 12:53; 60-90: 18:01; 90-120: 20:51 |
| steady 44 payback.later | 10 bought, 7 of them on the random fifth | 11 bought, 9 of them on the random fifth |
| steady 44 tool.ahead | brush 3.86x, scraper 1.69x, vac 1.23x, Glazier 0.98x | brush 3.88x, scraper 1.29x, vac 1.55x, Glazier 1.19x |
| steady 44 removal.rising | 4.7 < 21.7 < 49.1 < 67.6 < 134.7 < 220.9 < 334.7 < 424.6 < 581.8 < 629.5 < 881.6 < 1037.8 /s | 4.7 < 19.9 < 47.8 < 70.9 < 110.9 < 174.4 < 271.5 < 413.2 < 506.2 < 597.9 < 761.6 < 1123.5 /s |
| steady 44 tickets.pace | 18 by 122:00, one every 6:35; 22 done | 18 by 122:00, one every 6:46; 21 done |
| steady 44 finds.pace | 11 by 122:00, one every 11:05 | 10 by 122:00, one every 12:12 |
| steady 44 loops.15 | longest gap 9:29 | longest gap 9:02 |
| steady 44 loops.45 | longest gap 9:29 | longest gap 11:29 |
| steady 44 stars.share | 67 by 122:00 (44%); 10 perks taken | 64 by 122:00 (42%); 10 perks taken |
| expert house share.0:30 | 0.301% | 0.294% |
| expert house share.1:00 | 2.279% | 2.278% |
| expert 11 share.0:30 | 0.296% | 0.301% |
| expert 11 share.1:00 | 2.024% | 2.366% |
| expert 22 share.0:30 | 0.302% | 0.310% |
| expert 22 share.1:00 | 2.062% | 2.156% |
| expert 33 share.0:30 | 0.334% | 0.316% |
| expert 33 share.1:00 | 2.276% | 2.247% |
| expert 44 share.0:30 | 0.292% | 0.288% |
| expert 44 share.1:00 | 2.254% | 2.260% |
| casual house share.1:00 | 0.254% | 0.255% |
| casual 11 share.0:30 | 0.037% | 0.038% |
| casual 11 share.1:00 | 0.260% | 0.263% |
| casual 22 share.0:30 | 0.032% | 0.033% |
| casual 22 share.1:00 | 0.249% | 0.253% |
| casual 33 share.0:30 | 0.038% | 0.036% |
| casual 33 share.1:00 | 0.246% | 0.260% |
| casual 44 share.0:30 | 0.033% | 0.032% |
| casual 44 share.1:00 | 0.259% | 0.251% |
| best house share.2:00 vs reference | 1.02x | 0.90x |
| best 11 share.2:00 vs reference | 0.97x | 0.93x |
| best 22 share.2:00 vs reference | 0.98x | 0.95x |
| best 33 share.2:00 vs reference | 0.90x | 0.82x |
| best 44 share.2:00 vs reference | 0.84x | 1.00x |
| cheapest house share.2:00 vs reference | 0.69x | 0.65x |
| cheapest 11 share.2:00 vs reference | 0.66x | 0.62x |
| cheapest 22 share.2:00 vs reference | 0.62x | 0.75x |
| cheapest 33 share.2:00 vs reference | 0.67x | 0.69x |
| cheapest 44 share.2:00 vs reference | 0.64x | 0.67x |
| random house share.2:00 vs reference | 0.68x | 0.65x |
| random 11 share.2:00 vs reference | 0.56x | 0.62x |
| random 22 share.2:00 vs reference | 0.65x | 0.75x |
| random 33 share.2:00 vs reference | 0.63x | 0.59x |
| random 44 share.2:00 vs reference | 0.59x | 0.64x |
| saver house share.2:00 vs reference | 1.12x | 0.92x |
| saver 11 share.2:00 vs reference | 0.90x | 0.92x |
| saver 22 share.2:00 vs reference | 0.99x | 1.06x |
| saver 33 share.2:00 vs reference | 1.02x | 0.88x |
| saver 44 share.2:00 vs reference | 0.94x | 0.97x |
| rusher house share.2:00 vs reference | 1.05x | 0.96x |
| rusher 11 share.2:00 vs reference | 1.01x | 1.00x |
| rusher 22 share.2:00 vs reference | 0.97x | 1.03x |
| rusher 33 share.2:00 vs reference | 1.02x | 0.93x |
| rusher 44 share.2:00 vs reference | 1.03x | 1.02x |
| nocrew house share.2:00 vs reference | 0.67x | 0.63x |
| nocrew 11 share.2:00 vs reference | 0.57x | 0.66x |
| nocrew 22 share.2:00 vs reference | 0.61x | 0.58x |
| nocrew 33 share.2:00 vs reference | 0.61x | 0.62x |
| nocrew 44 share.2:00 vs reference | 0.61x | 0.64x |
| manager house share.2:00 vs reference | 0.35x | 0.33x |
| manager 22 share.2:00 vs reference | 0.31x | 0.37x |
| manager 33 share.2:00 vs reference | 0.34x | 0.32x |
| manager 44 share.2:00 vs reference | 0.30x | 0.34x |
| completionist house share.2:00 vs reference | 1.03x | 0.95x |
| completionist 11 share.2:00 vs reference | 0.89x | 0.86x |
| completionist 22 share.2:00 vs reference | 1.01x | 1.10x |
| completionist 33 share.2:00 vs reference | 0.96x | 0.88x |
| completionist 44 share.2:00 vs reference | 0.91x | 0.98x |
