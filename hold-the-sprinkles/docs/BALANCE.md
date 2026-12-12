# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **15 missed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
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
| share removed at 2:00 between 4% and 10% | 7.040% | 7.768% | 6.200% | 6.988% | 7.753% | met |
| share removed at 3:00 between 18% and 34% | 29.078% | 32.767% | 28.665% | 28.696% | 32.607% | met |
| share removed at 4:00 between 55% and 80% | 76.963% | 85.777% | 77.656% | 80.507% | 84.751% | **MISSED** |
| the finish (the bell) between 4:15 and 5:00 | 4:19:29 | 4:12:33 | 4:21:56 | 4:15:51 | 4:13:30 | **MISSED** |
| player's own work at least 40% of removal in every 30-minute window | 54.9% (from 29 min) | 57.8% (from 25 min) | 57.1% (from 30 min) | 58.9% (from 74 min) | 59.4% (from 205 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 32 s | 32 s | 34 s | 31 s | 33 s | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 52 s | 54 s | 57 s | 55 s | 52 s | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 100 s | 83 s | 110 s | 89 s | 104 s | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | 3:53 | 5:18 | 4:12 | 4:24 | 4:26 | not met (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 232 of 232 levels; the last at 4:07:32, 85.586% | 232 of 232 levels; the last at 4:01:38, 87.548% | 232 of 232 levels; the last at 4:11:16, 88.769% | 232 of 232 levels; the last at 4:03:13, 85.218% | 232 of 232 levels; the last at 4:05:03, 91.915% | met |
| something new: median gap 8 minutes or less | 3:44 | 4:03 | 4:34 | 4:04 | 4:01 | met |
| something new: no gap longer than 15 minutes | 13:59 | 14:18 | 12:47 | 14:09 | 14:12 | met |
| no payback under 20 s at purchase | 38.2 s | 99.4 s | 108.5 s | 99.4 s | 99.4 s | met |
| median payback a minute or two at the start (first 5 minutes) | 84.0 s | 106.0 s | 115.7 s | 103.2 s | 106.0 s | met |
| median payback rises smoothly by half hour, to no more than about 40 minutes | 0-30: 6:43; 30-60: 13:32; 60-90: 15:16; 90-120: 18:56; 120-150: 29:11; 150-180: 40:14; 180-210: 36:49; 210-240: 31:45 | 0-30: 7:02; 30-60: 14:20; 60-90: 22:36; 90-120: 19:52; 120-150: 28:50; 150-180: 30:56; 180-210: 41:22; 210-240: 35:20 | 0-30: 6:45; 30-60: 13:51; 60-90: 17:25; 90-120: 21:50; 120-150: 21:17; 150-180: 40:49; 180-210: 26:02; 210-240: 43:34 | 0-30: 8:20; 30-60: 12:09; 60-90: 17:26; 90-120: 18:09; 120-150: 35:13; 150-180: 31:01; 180-210: 31:29; 210-240: 31:59 | 0-30: 7:13; 30-60: 13:05; 60-90: 19:33; 90-120: 18:14; 120-150: 20:15; 150-180: 49:12; 180-210: 23:55; 210-240: 39:38 | **MISSED** (open until the M5 exit, D160) |
| no level over 3x the median payback of its half hour | 0 of 114 | 0 of 114 | 0 of 114 | 0 of 114 | 0 of 114 | met |
| levels whose worth is not income are not judged by payback (hand orders and the last sprinkle: stars and tips) *(reported)* | 12 bought, 11 of them on the random fifth | 12 bought, 10 of them on the random fifth | 12 bought, 12 of them on the random fifth | 12 bought, 10 of them on the random fifth | 12 bought, 9 of them on the random fifth | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 0 bought | 0 bought | 0 bought | 0 bought | 0 bought | met |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.72x, scraper 1.69x, vac 1.40x, Glazier 1.21x | brush 3.82x, scraper 1.51x, vac 1.81x, Glazier 1.68x | brush 3.79x, scraper 1.61x, vac 1.44x, Glazier 1.48x | brush 4.07x, scraper 1.72x, vac 1.59x, Glazier 1.96x | brush 3.88x, scraper 1.28x, vac 1.57x, Glazier 1.50x | not met (reported) |
| removal rate rises from each ten-minute window to the next until Last Call | 5 < 20 < 51 < 62 < 127 < 170 < 283 < 369 < 455 < 541 < 698 < 905 < 1163 < 1452 < 1727 < 2057 < 2284 < 2856 < 3021 < 3449 < 3742 < 4164 < 5201 < 5495 < 6614 /s | 5 < 22 < 52 < 70 < 123 < 207 < 289 < 421 < 556 < 579 < 717 < 1028 < 1233 < 1476 < 1984 < 2546 < **2413** < 3437 < **3075** < 4123 < **3940** < 5561 < **5239** < 5818 < 6533 /s | 5 < 21 < 48 < 67 < 111 < 157 < 248 < 341 < 435 < 506 < 636 < 672 < 1096 < 1567 < 1795 < 1967 < 2491 < 2847 < 3328 < **3218** < 4054 < 4317 < 5609 < **5126** < **4695** < 6588 /s | 5 < 24 < 49 < 70 < 126 < 218 < 276 < 456 < 483 < **460** < 668 < 823 < 1229 < 1511 < 1539 < 1880 < 2546 < 2662 < 3058 < 3645 < 4173 < 4523 < 5959 < **5770** < 7104 /s | 5 < 22 < 50 < 79 < 122 < 229 < 294 < 473 < 515 < 591 < 755 < 924 < 1450 < 1753 < 1906 < 2264 < 2613 < 3027 < 3362 < 3742 < **3449** < 5643 < **5597** < **5510** < 6577 /s | **MISSED** (open until the M5 exit, D160) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 259:29, one every 6:37; 33 done | 36 by 252:33, one every 6:23; 33 done | 36 by 261:56, one every 6:35; 34 done | 36 by 255:51, one every 6:31; 33 done | 36 by 253:30, one every 6:25; 32 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 24 by 259:29, one every 10:49 | 25 by 252:33, one every 10:06 | 25 by 261:56, one every 10:29 | 24 by 255:51, one every 10:40 | 23 by 253:30, one every 11:01 | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 13:59 | longest gap 8:47 | longest gap 8:49 | longest gap 7:25 | longest gap 10:02 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 13:59 | longest gap 14:10 | longest gap 13:59 | longest gap 16:10 | longest gap 14:12 | met |
| the reference earns about two thirds to three quarters of a complete run's 226 stars (over the whole run) | 160 by 259:29 (71%); 16 perks taken | 163 by 252:33 (72%); 16 perks taken | 172 by 261:56 (76%); 18 perks taken | 160 by 255:51 (71%); 16 perks taken | 150 by 253:30 (66%); 15 perks taken | **MISSED** |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.
- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player's own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).
- The removal rate is read in ten-minute windows that end before Last Call begins; a window that falls is shown in bold.

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:00 | 2:32 | 19:27 | 21:49 | 38:59 | 20 / 49 | 0.145% | 0.829% | 29.1% | 4:18:35 | 4:19:29 | 54.9% |
| steady | 11 | 3:16 | 2:40 | 19:00 | 21:16 | 37:49 | 20 / 50 | 0.149% | 0.914% | 32.8% | 4:11:45 | 4:12:33 | 57.8% |
| steady | 22 | 3:11 | 2:40 | 20:08 | 22:34 | 38:28 | 20 / 49 | 0.139% | 0.779% | 28.7% | 4:20:42 | 4:21:56 | 57.1% |
| steady | 33 | 3:18 | 2:43 | 18:27 | 20:21 | 37:37 | 21 / 50 | 0.150% | 0.941% | 28.7% | 4:15:06 | 4:15:51 | 58.9% |
| steady | 44 | 3:16 | 2:41 | 19:05 | 21:07 | 29:17 | 21 / 50 | 0.146% | 0.967% | 32.6% | 4:12:46 | 4:13:30 | 59.4% |
| expert | house | 1:59 | 1:44 | 10:58 | 14:56 | 32:50 | 27 / 58 | 0.300% | 2.086% | 64.7% | 3:26:05 | 3:27:13 | 60.8% |
| expert | 11 | 1:59 | 1:44 | 10:47 | 15:34 | 33:19 | 26 / 56 | 0.284% | 2.300% | 62.1% | 3:26:10 | 3:27:17 | 54.6% |
| expert | 22 | 1:59 | 1:44 | 10:49 | 15:29 | 33:18 | 26 / 57 | 0.295% | 2.250% | 74.7% | 3:17:44 | 3:18:35 | 59.4% |
| expert | 33 | 1:59 | 1:45 | 11:05 | 15:24 | 32:29 | 27 / 58 | 0.303% | 2.325% | 73.6% | 3:17:18 | 3:18:14 | 61.4% |
| expert | 44 | 1:59 | 1:44 | 10:57 | 15:41 | 33:57 | 26 / 56 | 0.274% | 2.179% | 73.3% | 3:16:40 | 3:17:26 | 61.3% |
| casual | house | 11:33 | 4:56 | 39:44 | 42:25 | 56:40 | 13 / 35 | 0.031% | 0.258% | 7.0% | 6:13:44 | 6:16:40 | 40.6% |
| casual | 11 | 11:33 | 4:56 | 38:14 | 40:57 | 55:59 | 13 / 35 | 0.030% | 0.266% | 6.9% | 6:09:36 | 6:12:58 | 31.9% |
| casual | 22 | 11:33 | 4:56 | 39:59 | 42:57 | 57:34 | 13 / 35 | 0.032% | 0.246% | 7.2% | 6:06:33 | 6:09:13 | 35.7% |
| casual | 33 | 11:33 | 4:57 | 39:32 | 42:14 | 57:19 | 13 / 34 | 0.036% | 0.253% | 7.3% | 6:13:14 | 6:16:37 | 31.4% |
| casual | 44 | 11:33 | 4:57 | 40:01 | 43:28 | 58:14 | 13 / 34 | 0.031% | 0.242% | 7.0% | 6:12:25 | 6:14:30 | 40.5% |

## Policy matrix

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time.

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:18:35 (3:17:26 to 3:27:17) | 0.78x (0.76x to 0.82x) | 17.59% (15.52% to 19.25%) | 2.50x (2.00x to 2.76x) | 0.75x (0.72x to 0.78x) | 0.73x (0.71x to 0.76x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:14:30 (6:09:13 to 6:16:40) | 1.47x (1.41x to 1.48x) | 2.12% (2.07% to 2.16%) | 0.30x (0.27x to 0.34x) | 1.53x (1.48x to 1.58x) | 1.50x (1.44x to 1.55x) | finishes within 6:30 | met |
| Best payback | 4:17:59 (4:10:06 to 4:19:57) | 0.99x (0.96x to 1.03x) | 6.80% (6.60% to 6.94%) | 0.97x (0.88x to 1.06x) | 1.00x (0.96x to 1.04x) | 1.01x (0.98x to 1.04x) | finishes within twice the reference time | met |
| Cheapest first | 4:36:58 (4:33:55 to 4:43:13) | 1.08x (1.08x to 1.10x) | 5.49% (5.08% to 5.57%) | 0.78x (0.70x to 0.82x) | 1.07x (1.03x to 1.09x) | 1.08x (1.07x to 1.11x) | finishes within twice the reference time | met |
| Random purchases | 4:36:53 (4:32:27 to 4:41:24) | 1.09x (1.04x to 1.11x) | 5.12% (4.57% to 5.36%) | 0.73x (0.59x to 0.82x) | 1.08x (1.02x to 1.11x) | 1.10x (1.07x to 1.18x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:21:31 (4:16:45 to 4:26:44) | 1.03x (0.98x to 1.04x) | 6.62% (6.27% to 6.86%) | 0.94x (0.81x to 1.11x) | 1.05x (0.98x to 1.09x) | 1.02x (0.97x to 1.06x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:17:37 (4:06:56 to 4:24:07) | 0.98x (0.97x to 1.04x) | 7.39% (6.87% to 7.75%) | 0.98x (0.95x to 1.18x) | 0.98x (0.95x to 1.01x) | 1.01x (0.96x to 1.01x) | finishes within twice the reference time | met |
| No crew | 6:52:39 (6:39:00 to 7:32:20) | 1.61x (1.52x to 1.78x) | 4.49% (4.21% to 4.56%) | 0.60x (0.58x to 0.72x) | 1.09x (1.04x to 1.15x) | 1.17x (1.11x to 1.20x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 5 cut off at 10:00:00 | - | 2.43% (2.25% to 2.54%) | 0.34x (0.29x to 0.39x) | 1.02x (0.98x to 1.23x) | 1.65x (1.60x to 1.79x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:10:13 (4:08:16 to 4:11:15) | 0.98x (0.96x to 0.99x) | 7.26% (7.09% to 7.79%) | 1.01x (0.93x to 1.26x) | 0.98x (0.95x to 1.03x) | 1.00x (0.93x to 1.02x) | finishes within twice the reference time | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **MISSED** (house 3:32, 11 3:42, 22 3:38, 33 3:32, 44 4:03).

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
| forkCandy | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| stragglerGlow | 7 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| thirdHand | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| ticketRadar | 5 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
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
| earlyLastCall | 11 | Casual, Cheapest first, Random purchases, No crew |

## Second Helping

A Second Helping starts from the reference's house shift, with the 16 perks it held at the bell, on each other seed of the matrix. The reference's must ring the bell before its first shift on the same donut does (the brief: "a faster and different run"), and the no-crew policy's No Crew Second Helping within twice the reference's first shift there (the brief's band for a player who buys no crew). **Met on every seed.**

| Seed | First shift (reference) | Second Helping (reference) | Change | No Crew (no-crew policy) | Twice the first shift |
|---|---|---|---|---|---|
| 11 | 252:33 | 251:08 | -0.6% | 375:37 | 505:07 |
| 22 | 261:56 | 249:06 | -4.9% | 410:52 | 523:51 |
| 33 | 255:51 | 249:06 | -2.6% | 393:12 | 511:41 |
| 44 | 253:30 | 250:14 | -1.3% | 395:41 | 507:00 |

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
| ride | 50 of 55 | 10 of 11 | 88:54 | 127:38 |
| fan | 50 of 55 | 10 of 11 | 162:55 | 220:23 |
| fork | 55 of 55 | 11 of 11 | 38:14 | 47:55 |
| firstInlet | 55 of 55 | 11 of 11 | 12:06 | 19:22 |
| ants | 50 of 55 | 10 of 11 | 14:46 | 21:12 |
| bots | 50 of 55 | 10 of 11 | 59:17 | 79:53 |
| posts | 50 of 55 | 10 of 11 | 84:18 | 105:45 |
| flies | 50 of 55 | 10 of 11 | 139:39 | 180:49 |
| firstZone | 55 of 55 | 11 of 11 | 19:52 | 28:57 |
| halfZones | 55 of 55 | 11 of 11 | 88:14 | 119:17 |
| allZones | 50 of 55 | 10 of 11 | 197:23 | 259:26 |
| firstFind | 55 of 55 | 11 of 11 | 13:02 | 20:20 |
| allFinds | 23 of 55 | 8 of 11 | 199:24 | 246:48 |
| theHair | 12 of 55 | 5 of 11 | 203:15 | - |
| firstOrder | 55 of 55 | 11 of 11 | 3:36 | 5:28 |
| allOrders | 10 of 55 | 2 of 11 | 234:36 | - |
| firstChain | 55 of 55 | 11 of 11 | 26:09 | 50:53 |
| bigChain | 50 of 55 | 10 of 11 | 60:52 | 107:51 |
| firstPerk | 55 of 55 | 11 of 11 | 3:04 | 20:25 |
| refund | 0 of 55 (by choice) | 0 of 11 | - | - |
| shoo | 55 of 55 | 11 of 11 | 9:02 | 14:04 |
| halfway | 50 of 55 | 10 of 11 | 161:36 | 212:05 |
| catalogOut | 40 of 55 | 8 of 11 | 233:53 | 247:32 |
| staffParty | 40 of 55 | 8 of 11 | 234:14 | 247:44 |
| lastCall | 50 of 55 | 10 of 11 | 196:40 | 258:35 |
| bell | 50 of 55 | 10 of 11 | 197:26 | 259:29 |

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
| 100 | 3.978% | 351.9 | 194.2 | 26361.28 | $457,033 | 3 | 14420 | 6 | 5 | 8 |
| 105 | 4.601% | 445.0 | 207.3 | 44578.35 | $679,925 | 3 | 14420 | 6 | 6 | 8 |
| 110 | 5.311% | 448.0 | 290.5 | 39835.07 | $879,100 | 3 | 14420 | 6 | 7 | 8 |
| 115 | 6.120% | 539.4 | 307.3 | 42724.58 | $1,092,723 | 3 | 14420 | 6 | 7 | 8 |
| 120 | 7.040% | 606.9 | 352.3 | 102379.97 | $1,604,623 | 3 | 14420 | 7 | 7 | 8 |
| 125 | 8.075% | 659.7 | 422.0 | 120150.75 | $2,205,377 | 3 | 14420 | 7 | 9 | 8 |
| 130 | 9.262% | 805.6 | 436.9 | 125908.11 | $2,834,917 | 4 | 14420 | 7 | 9 | 8 |
| 135 | 10.662% | 1010.0 | 449.2 | 212244.18 | $3,896,138 | 4 | 14420 | 7 | 9 | 8 |
| 140 | 12.035% | 938.4 | 499.3 | 322601.82 | $5,509,147 | 4 | 14420 | 7 | 9 | 8 |
| 145 | 13.786% | 1331.7 | 496.6 | 293031.47 | $6,974,305 | 4 | 14420 | 7 | 11 | 8 |
| 150 | 15.332% | 1074.8 | 540.3 | 437054.63 | $9,159,578 | 4 | 14852 | 8 | 11 | 8 |
| 155 | 17.289% | 1462.8 | 583.3 | 473459.81 | $11,526,877 | 4 | 14852 | 8 | 11 | 8 |
| 160 | 19.262% | 1377.1 | 688.6 | 830994.05 | $15,681,847 | 4 | 14852 | 8 | 11 | 8 |
| 165 | 21.515% | 1668.4 | 683.9 | 1012427.42 | $20,743,984 | 4 | 14852 | 8 | 11 | 8 |
| 170 | 23.623% | 1447.0 | 752.9 | 1218890.30 | $26,838,436 | 4 | 14852 | 9 | 11 | 8 |
| 175 | 26.262% | 1944.1 | 819.2 | 1741738.48 | $35,547,128 | 4 | 14852 | 9 | 11 | 8 |
| 180 | 29.078% | 2021.8 | 918.9 | 1649316.30 | $43,793,710 | 4 | 14852 | 9 | 11 | 8 |
| 185 | 32.378% | 2349.5 | 1100.6 | 3470155.09 | $61,144,485 | 4 | 14852 | 10 | 11 | 8 |
| 190 | 34.848% | 1501.3 | 1084.2 | 2776378.28 | $75,026,377 | 4 | 14852 | 10 | 11 | 8 |
| 195 | 38.313% | 2516.9 | 1106.5 | 4039162.14 | $95,222,187 | 4 | 14852 | 10 | 11 | 8 |
| 200 | 41.436% | 2166.2 | 1099.4 | 2915298.84 | $109,798,681 | 4 | 14852 | 10 | 11 | 8 |
| 205 | 45.335% | 2912.6 | 1163.7 | 3720658.42 | $128,401,974 | 4 | 14852 | 10 | 11 | 8 |
| 210 | 48.583% | 1992.1 | 1396.3 | 4517071.74 | $150,987,332 | 4 | 14852 | 10 | 14 | 8 |
| 215 | 52.608% | 2441.7 | 1765.9 | 6622018.47 | $184,097,425 | 4 | 14852 | 10 | 14 | 8 |
| 220 | 56.535% | 2256.0 | 1851.5 | 16418973.99 | $266,192,295 | 4 | 14852 | 10 | 14 | 8 |
| 225 | 61.922% | 3498.2 | 2138.9 | 28651065.69 | $409,447,623 | 4 | 14852 | 10 | 14 | 8 |
| 230 | 66.469% | 2666.8 | 2091.5 | 12409624.79 | $471,495,747 | 4 | 14852 | 10 | 14 | 8 |
| 235 | 72.293% | 3901.8 | 2187.7 | 24002831.32 | $591,509,904 | 4 | 14852 | 10 | 16 | 8 |
| 240 | 76.963% | 2657.4 | 2230.1 | 24323178.37 | $713,125,795 | 4 | 14852 | 10 | 16 | 8 |
| 245 | 82.435% | 3601.6 | 2122.2 | 44726918.90 | $936,760,390 | 4 | 14852 | 10 | 16 | 8 |
| 250 | 89.594% | 5124.1 | 2370.0 | 69219283.97 | $1,282,856,810 | 4 | 14852 | 10 | 16 | 8 |
| 255 | 95.324% | 3642.8 | 2350.2 | 45862499.52 | $1,512,169,307 | 4 | 14852 | 10 | 16 | 8 |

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
- 97:03 zone 6 certified
- 105:45 crew: suction posts
- 117:51 zone 7 certified
- 119:17 zone 5 finished
- 127:38 tool: the Glazier
- 132:49 milestone: 10% of the donut
- 139:17 system: route planner
- 147:55 zone 8 certified
- 160:40 zone 6 finished
- 161:57 milestone: 20% of the donut
- 167:18 zone 9 certified
- 180:49 zone 7 finished
- 180:49 crew: trained flies
- 181:39 milestone: 30% of the donut
- 184:42 zone 10 certified
- 193:43 system: the swarm flag
- 198:06 milestone: 40% of the donut
- 212:05 milestone: 50% of the donut
- 218:08 zone 8 finished
- 220:23 tool: fan remote
- 223:25 milestone: 60% of the donut
- 232:55 milestone: 70% of the donut
- 242:32 milestone: 80% of the donut
- 245:05 zone 9 finished
- 247:32 system: the catalog bought out opens the Staff Party Fund
- 250:24 milestone: 90% of the donut
- 256:12 milestone: the countdown begins
- 258:35 system: Last Call
- 259:26 zone 10 finished
- 259:29 the last sprinkle and the bell

Gaps: median 3:44, longest 13:59. The beat list grows with tickets, milestones and finds (M4).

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
| 1:39:00 | zone.6 | zone | 1:37:03 |
| 1:47:00 | crew.posts | crew | 1:45:45 |
| 1:56:00 | zone.7 | zone | 1:57:51 |
| 2:06:00 | tool.ride | tool | 2:07:38 |
| 2:20:00 | system.planner | system | 2:19:17 |
| 2:20:18 | milestone.10 | milestone | 2:12:49 |
| 2:32:00 | zone.8 | zone | 2:27:55 |
| 2:46:00 | zone.9 | zone | 2:47:18 |
| 2:50:42 | milestone.20 | milestone | 2:41:57 |
| 3:00:00 | crew.flies | crew | 3:00:49 |
| 3:09:00 | zone.10 | zone | 3:04:42 |
| 3:11:54 | milestone.30 | milestone | 3:01:39 |
| 3:24:00 | system.flag | system | 3:13:43 |
| 3:29:24 | milestone.40 | milestone | 3:18:06 |
| 3:40:00 | tool.fan | tool | 3:40:23 |
| 3:43:00 | milestone.50 | milestone | 3:32:05 |
| 3:54:12 | milestone.60 | milestone | 3:43:25 |
| 4:04:18 | milestone.70 | milestone | 3:52:55 |
| 4:13:54 | milestone.80 | milestone | 4:02:32 |
| 4:18:18 | system.staffParty | system | 4:07:32 |
| 4:22:24 | milestone.90 | milestone | 4:10:24 |
| 4:27:42 | milestone.countdown | milestone | 4:16:12 |
| 4:29:36 | system.lastCall | system | 4:18:35 |
| 4:30:00 | ending | ending | 4:19:29 |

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
| 97:03 | paper.cert | cert | 5 | $70,000 | gate | gate |
| 97:39 | legs.skates | friction | 4 | $13,000 | 206:42 | best |
| 98:42 | legs.permits | convenience | 6 | $20,000 | 176:47 | best |
| 99:24 | vac.suction | rate | 2 | $26,000 | 15:35 | best |
| 100:19 | crew.antRange | convenience | 4 | $25,000 | 20:05 | best |
| 100:49 | paper.raise | value | 7 | $30,000 | 11:40 | best |
| 101:20 | paper.tips | value | 2 | $30,000 | 13:45 | best |
| 102:06 | fork.range | convenience | 2 | $25,000 | 91:48 | best |
| 102:57 | crew.fleet | rate | 1 | $26,000 | 30:14 | best |
| 104:05 | crew.fleet | rate | 2 | $30,000 | 18:48 | best |
| 105:45 | crew.posts | unlock | 1 | $100,000 | 54:28 | gate |
| 106:49 | paper.zoneBonus | value | 3 | $30,000 | 18:35 | best |
| 107:26 | vac.suction | rate | 3 | $34,000 | 19:53 | best |
| 108:07 | carry.hookupRange | convenience | 3 | $30,000 | 72:34 | random |
| 108:48 | vac.range | convenience | 3 | $30,000 | 26:30 | best |
| 109:37 | vac.range | convenience | 4 | $30,000 | 26:24 | best |
| 110:22 | vac.cone | convenience | 3 | $30,000 | 30:26 | best |
| 111:19 | vac.suction | rate | 4 | $40,000 | 18:10 | best |
| 112:33 | crew.botSpeed | rate | 1 | $40,000 | 19:03 | best |
| 113:36 | crew.botWidth | rate | 1 | $40,000 | 20:23 | best |
| 114:17 | vac.suction | rate | 5 | $40,000 | 23:35 | best |
| 115:03 | vac.suction | rate | 6 | $40,000 | 20:17 | best |
| 115:56 | vac.cone | convenience | 4 | $40,000 | 50:24 | best |
| 116:58 | vac.range | convenience | 5 | $50,000 | 40:17 | best |
| 117:51 | paper.cert | cert | 6 | $150,000 | gate | gate |
| 118:43 | crew.fleet | rate | 3 | $80,000 | 27:51 | best |
| 119:18 | paper.raise | value | 8 | $150,000 | 14:37 | best |
| 120:18 | legs.permits | convenience | 7 | $80,000 | 83:02 | best |
| 121:13 | paper.premium | value | 4 | $20,000 | no gain measured | random |
| 121:43 | crew.postRadius | convenience | 1 | $100,000 | 15:35 | best |
| 122:37 | crew.postCount | rate | 1 | $100,000 | 24:59 | best |
| 123:18 | carry.hookupRange | convenience | 4 | $120,000 | 98:44 | best |
| 124:29 | fork.readout | convenience | 1 | $150,000 | 69:04 | best |
| 127:38 | ride.unlock | unlock | 1 | $400,000 | 19:45 | gate |
| 129:59 | crew.antRange | convenience | 5 | $300,000 | 50:43 | best |
| 132:03 | paper.seniority | value | 1 | $400,000 | 21:26 | best |
| 132:03 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 133:45 | crew.botWidth | rate | 2 | $400,000 | 41:26 | best |
| 135:43 | ride.deck | rate | 1 | $400,000 | 35:15 | best |
| 136:44 | tweezers.multi | rate | 2 | $15,000 | 49:40 | random |
| 137:14 | paper.seniority | value | 2 | $500,000 | 18:21 | best |
| 138:06 | paper.tips | value | 3 | $400,000 | 29:32 | best |
| 139:17 | crew.planner | convenience | 1 | $400,000 | 40:54 | best |
| 140:44 | ride.speed | rate | 1 | $400,000 | 28:51 | best |
| 141:55 | tweezers.multi | rate | 3 | $400,000 | no gain measured | random |
| 143:20 | crew.postCount | rate | 2 | $400,000 | 39:58 | best |
| 144:51 | carry.rideHopper | friction | 1 | $400,000 | 99:31 | best |
| 145:50 | carry.rideHopper | friction | 2 | $400,000 | 57:37 | best |
| 147:55 | paper.cert | cert | 7 | $1,200,000 | gate | gate |
| 149:30 | crew.postRadius | convenience | 2 | $500,000 | 38:23 | random |
| 151:08 | crew.fleet | rate | 4 | $500,000 | 23:46 | best |
| 152:15 | ride.deck | rate | 2 | $500,000 | 21:33 | best |
| 153:16 | tweezers.speed | rate | 6 | $500,000 | no gain measured | random |
| 154:20 | crew.postPull | rate | 1 | $600,000 | 70:18 | random |
| 155:12 | ride.speed | rate | 2 | $500,000 | 21:43 | random |
| 156:39 | paper.raise | value | 9 | $600,000 | 12:17 | best |
| 157:42 | crew.botSpeed | rate | 2 | $600,000 | 26:54 | best |
| 158:16 | crew.postRadius | convenience | 3 | $1,200,000 | 46:55 | best |
| 159:38 | ride.deck | rate | 3 | $1,500,000 | 40:20 | best |
| 161:47 | carry.rideHopper | friction | 3 | $2,000,000 | no gain measured | random |
| 163:44 | paper.seniority | value | 3 | $2,000,000 | 17:45 | best |
| 166:03 | paper.premium | value | 5 | $600,000 | no gain measured | random |
| 167:18 | paper.cert | cert | 8 | $4,000,000 | gate | gate |
| 169:23 | crew.postPull | rate | 2 | $2,000,000 | 59:06 | random |
| 171:55 | ride.speed | rate | 3 | $2,500,000 | 46:04 | best |
| 174:07 | paper.raise | value | 10 | $5,000,000 | 40:14 | best |
| 175:46 | crew.botSpeed | rate | 3 | $3,000,000 | 48:05 | best |
| 178:09 | crew.postPull | rate | 3 | $4,000,000 | 90:24 | best |
| 180:49 | crew.flies | unlock | 1 | $8,000,000 | 17:09 | gate |
| 184:42 | paper.cert | cert | 9 | $12,000,000 | gate | gate |
| 187:50 | paper.seniority | value | 4 | $8,000,000 | 48:52 | best |
| 190:52 | paper.seniority | value | 5 | $8,000,000 | 26:04 | best |
| 193:43 | crew.flag | unlock | 1 | $15,000,000 | 90:35 | gate |
| 197:15 | paper.raise | value | 11 | $8,000,000 | 38:56 | best |
| 199:23 | crew.fleet | rate | 5 | $8,000,000 | 35:11 | best |
| 201:48 | legs.permits | convenience | 8 | $8,000,000 | no gain measured | random |
| 203:53 | crew.swarm | rate | 1 | $8,000,000 | 27:42 | best |
| 205:44 | crew.botWidth | rate | 3 | $8,000,000 | 37:07 | best |
| 207:40 | crew.postCount | rate | 3 | $8,000,000 | 36:31 | best |
| 209:15 | crew.botSpeed | rate | 4 | $8,000,000 | 37:44 | best |
| 210:59 | crew.postRadius | convenience | 4 | $8,000,000 | 33:45 | best |
| 212:39 | crew.swarm | rate | 2 | $8,000,000 | 41:46 | random |
| 213:29 | fork.range | convenience | 3 | $8,000,000 | 124:26 | random |
| 214:33 | carry.rideHopper | friction | 4 | $8,000,000 | 129:42 | best |
| 215:30 | crew.swarm | rate | 3 | $10,000,000 | 17:50 | best |
| 216:27 | paper.seniority | value | 6 | $20,000,000 | 18:06 | best |
| 217:19 | crew.swarm | rate | 4 | $10,000,000 | 30:47 | best |
| 220:23 | fan.unlock | unlock | 1 | $50,000,000 | 13:48 | gate |
| 220:23 | crew.postPull | rate | 4 | $12,000,000 | 21:17 | random |
| 221:12 | carry.hookupRange | convenience | 5 | $10,000,000 | 75:07 | random |
| 222:18 | carry.rideHopper | friction | 5 | $10,000,000 | 63:27 | best |
| 222:55 | crew.swarm | rate | 5 | $12,000,000 | 16:54 | best |
| 223:26 | paper.seniority | value | 7 | $50,000,000 | 28:26 | best |
| 223:26 | carry.rideHopper | friction | 6 | $15,000,000 | 99:44 | best |
| 224:47 | crew.swarm | rate | 6 | $30,000,000 | 59:59 | best |
| 228:06 | paper.raise | value | 12 | $40,000,000 | 30:55 | best |
| 230:29 | paper.tips | value | 4 | $40,000,000 | 37:12 | best |
| 232:33 | crew.postCount | rate | 4 | $40,000,000 | 54:08 | best |
| 234:57 | paper.raise | value | 13 | $60,000,000 | 32:35 | best |
| 238:20 | fan.length | rate | 1 | $50,000,000 | 53:18 | best |
| 238:57 | fan.length | rate | 2 | $50,000,000 | 53:42 | random |
| 240:15 | fan.cooldown | rate | 1 | $50,000,000 | 40:44 | best |
| 241:03 | fan.cooldown | rate | 2 | $50,000,000 | 28:28 | random |
| 242:20 | fan.width | rate | 1 | $50,000,000 | 29:01 | best |
| 242:32 | fan.width | rate | 2 | $50,000,000 | 29:21 | best |
| 245:20 | paper.seniority | value | 8 | $80,000,000 | 10:12 | best |
| 245:20 | crew.postRadius | convenience | 5 | $50,000,000 | 19:15 | random |
| 247:32 | paper.seniority | value | 9 | $100,000,000 | 10:45 | best |

Median gap between purchases: 32 s in the first 30 minutes, 55 s after. Median payback of rate and value levels: 18:56.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house share.2:00 | 6.785% | 7.040% |
| steady house share.3:00 | 27.903% | 29.078% |
| steady house share.4:00 | 76.379% | 76.963% |
| steady house finish | 4:20:03 | 4:19:29 |
| steady house cadence.30-180 | 51 s | 52 s |
| steady house cadence.180+ | 102 s | 100 s |
| steady house cadence.max | 3:33 | 3:53 |
| steady house catalog.last | 232 of 232 levels; the last at 4:09:21, 87.453% | 232 of 232 levels; the last at 4:07:32, 85.586% |
| steady house novelty.median | 4:24 | 3:44 |
| steady house novelty.max | 17:25 | 13:59 |
| steady house payback.rise | 0-30: 6:43; 30-60: 13:32; 60-90: 15:16; 90-120: 21:16; 120-150: 31:37; 150-180: 38:34; 180-210: 35:46; 210-240: 31:58 | 0-30: 6:43; 30-60: 13:32; 60-90: 15:16; 90-120: 18:56; 120-150: 29:11; 150-180: 40:14; 180-210: 36:49; 210-240: 31:45 |
| steady house tool.ahead | brush 4.72x, scraper 1.69x, vac 1.40x, Glazier 1.36x | brush 4.72x, scraper 1.69x, vac 1.40x, Glazier 1.21x |
| steady house removal.rising | 5 < 20 < 51 < 62 < 127 < 170 < 283 < 369 < 455 < 528 < 621 < 863 < 1162 < 1503 < 1641 < 1821 < 2372 < 2558 < 3178 < 3571 < 3812 < 4424 < 5645 < **4752** < 6164 /s | 5 < 20 < 51 < 62 < 127 < 170 < 283 < 369 < 455 < 541 < 698 < 905 < 1163 < 1452 < 1727 < 2057 < 2284 < 2856 < 3021 < 3449 < 3742 < 4164 < 5201 < 5495 < 6614 /s |
| steady house tickets.pace | 36 by 260:03, one every 6:37; 34 done | 36 by 259:29, one every 6:37; 33 done |
| steady house finds.pace | 24 by 260:03, one every 10:50 | 24 by 259:29, one every 10:49 |
| steady house loops.15 | longest gap 9:58 | longest gap 13:59 |
| steady house loops.45 | longest gap 14:28 | longest gap 13:59 |
| steady house stars.share | 169 by 260:03 (75%); 17 perks taken | 160 by 259:29 (71%); 16 perks taken |
| steady 11 share.2:00 | 7.413% | 7.768% |
| steady 11 share.3:00 | 32.364% | 32.767% |
| steady 11 share.4:00 | 84.508% | 85.777% |
| steady 11 finish | 4:12:28 | 4:12:33 |
| steady 11 cadence.30-180 | 49 s | 54 s |
| steady 11 cadence.180+ | 80 s | 83 s |
| steady 11 cadence.max | 4:29 | 5:18 |
| steady 11 catalog.last | 232 of 232 levels; the last at 4:00:28, 85.134% | 232 of 232 levels; the last at 4:01:38, 87.548% |
| steady 11 novelty.median | 3:43 | 4:03 |
| steady 11 novelty.max | 13:25 | 14:18 |
| steady 11 payback.rise | 0-30: 7:02; 30-60: 14:20; 60-90: 21:16; 90-120: 19:56; 120-150: 30:31; 150-180: 39:54; 180-210: 35:51; 210-240: 27:43 | 0-30: 7:02; 30-60: 14:20; 60-90: 22:36; 90-120: 19:52; 120-150: 28:50; 150-180: 30:56; 180-210: 41:22; 210-240: 35:20 |
| steady 11 payback.outliers | 2 of 114: crew.postPull 3 at 170:07 3.4x, crew.botSpeed 4 at 185:23 3.1x | 0 of 114 |
| steady 11 tool.ahead | brush 3.82x, scraper 1.51x, vac 1.81x, Glazier 1.50x | brush 3.82x, scraper 1.51x, vac 1.81x, Glazier 1.68x |
| steady 11 removal.rising | 5 < 22 < 52 < 70 < 123 < 207 < 289 < 421 < 544 < 590 < 703 < 856 < 1421 < 1599 < 1921 < 2382 < 2671 < 3071 < 3416 < 3664 < 4088 < 5199 < 6075 < **4861** < 6892 /s | 5 < 22 < 52 < 70 < 123 < 207 < 289 < 421 < 556 < 579 < 717 < 1028 < 1233 < 1476 < 1984 < 2546 < **2413** < 3437 < **3075** < 4123 < **3940** < 5561 < **5239** < 5818 < 6533 /s |
| steady 11 tickets.pace | 36 by 252:28, one every 6:23; 33 done | 36 by 252:33, one every 6:23; 33 done |
| steady 11 finds.pace | 23 by 252:28, one every 10:59 | 25 by 252:33, one every 10:06 |
| steady 11 loops.15 | longest gap 13:47 | longest gap 8:47 |
| steady 11 loops.45 | longest gap 14:09 | longest gap 14:10 |
| steady 11 stars.share | 158 by 252:28 (70%); 16 perks taken | 163 by 252:33 (72%); 16 perks taken |
| steady 22 share.2:00 | 6.322% | 6.200% |
| steady 22 share.3:00 | 28.685% | 28.665% |
| steady 22 share.4:00 | 79.607% | 77.656% |
| steady 22 finish | 4:16:27 | 4:21:56 |
| steady 22 player.share | 52.5% (from 209 min) | 57.1% (from 30 min) |
| steady 22 cadence.30-180 | 55 s | 57 s |
| steady 22 cadence.180+ | 93 s | 110 s |
| steady 22 cadence.max | 4:29 | 4:12 |
| steady 22 catalog.last | 232 of 232 levels; the last at 4:05:31, 86.187% | 232 of 232 levels; the last at 4:11:16, 88.769% |
| steady 22 novelty.median | 3:59 | 4:34 |
| steady 22 novelty.max | 12:53 | 12:47 |
| steady 22 payback.rise | 0-30: 6:45; 30-60: 13:51; 60-90: 17:25; 90-120: 20:30; 120-150: 25:57; 150-180: 41:11; 180-210: 27:48; 210-240: 39:34 | 0-30: 6:45; 30-60: 13:51; 60-90: 17:25; 90-120: 21:50; 120-150: 21:17; 150-180: 40:49; 180-210: 26:02; 210-240: 43:34 |
| steady 22 payback.outliers | 1 of 114: crew.postPull 3 at 175:31 3.3x | 0 of 114 |
| steady 22 tool.ahead | brush 3.79x, scraper 1.61x, vac 1.44x, Glazier 1.18x | brush 3.79x, scraper 1.61x, vac 1.44x, Glazier 1.48x |
| steady 22 removal.rising | 5 < 21 < 48 < 67 < 111 < 157 < 248 < 341 < 435 < 506 < 631 < 741 < 1094 < 1483 < 1541 < 2119 < 2685 < 2786 < 3468 < 3769 < 4003 < 5071 < **5063** < 5289 < 6668 /s | 5 < 21 < 48 < 67 < 111 < 157 < 248 < 341 < 435 < 506 < 636 < 672 < 1096 < 1567 < 1795 < 1967 < 2491 < 2847 < 3328 < **3218** < 4054 < 4317 < 5609 < **5126** < **4695** < 6588 /s |
| steady 22 tickets.pace | 36 by 256:27, one every 6:32; 34 done | 36 by 261:56, one every 6:35; 34 done |
| steady 22 finds.pace | 25 by 256:27, one every 10:15 | 25 by 261:56, one every 10:29 |
| steady 22 loops.15 | longest gap 9:18 | longest gap 8:49 |
| steady 22 loops.45 | longest gap 13:58 | longest gap 13:59 |
| steady 22 stars.share | 172 by 256:27 (76%); 18 perks taken | 172 by 261:56 (76%); 18 perks taken |
| steady 33 share.2:00 | 6.876% | 6.988% |
| steady 33 share.3:00 | 29.754% | 28.696% |
| steady 33 share.4:00 | 81.263% | 80.507% |
| steady 33 finish | 4:15:21 | 4:15:51 |
| steady 33 player.share | 58.4% (from 90 min) | 58.9% (from 74 min) |
| steady 33 cadence.30-180 | 54 s | 55 s |
| steady 33 cadence.180+ | 91 s | 89 s |
| steady 33 cadence.max | 4:18 | 4:24 |
| steady 33 catalog.last | 232 of 232 levels; the last at 4:02:27, 85.111% | 232 of 232 levels; the last at 4:03:13, 85.218% |
| steady 33 novelty.median | 3:47 | 4:04 |
| steady 33 novelty.max | 14:19 | 14:09 |
| steady 33 payback.rise | 0-30: 8:20; 30-60: 12:09; 60-90: 17:26; 90-120: 18:27; 120-150: 34:06; 150-180: 45:46; 180-210: 33:56; 210-240: 35:22 | 0-30: 8:20; 30-60: 12:09; 60-90: 17:26; 90-120: 18:09; 120-150: 35:13; 150-180: 31:01; 180-210: 31:29; 210-240: 31:59 |
| steady 33 tool.ahead | brush 4.07x, scraper 1.72x, vac 1.59x, Glazier 1.58x | brush 4.07x, scraper 1.72x, vac 1.59x, Glazier 1.96x |
| steady 33 removal.rising | 5 < 24 < 49 < 70 < 126 < 218 < 276 < 456 < 483 < **460** < 661 < 772 < 1306 < 1619 < 1770 < 1965 < 2525 < 2795 < 3361 < 3660 < 3914 < 5198 < 5843 < **4994** < 7477 /s | 5 < 24 < 49 < 70 < 126 < 218 < 276 < 456 < 483 < **460** < 668 < 823 < 1229 < 1511 < 1539 < 1880 < 2546 < 2662 < 3058 < 3645 < 4173 < 4523 < 5959 < **5770** < 7104 /s |
| steady 33 tickets.pace | 36 by 255:21, one every 6:28; 33 done | 36 by 255:51, one every 6:31; 33 done |
| steady 33 finds.pace | 24 by 255:21, one every 10:38 | 24 by 255:51, one every 10:40 |
| steady 33 loops.15 | longest gap 12:20 | longest gap 7:25 |
| steady 33 loops.45 | longest gap 16:11 | longest gap 16:10 |
| steady 33 stars.share | 160 by 255:21 (71%); 16 perks taken | 160 by 255:51 (71%); 16 perks taken |
| steady 44 share.2:00 | 7.692% | 7.753% |
| steady 44 share.3:00 | 30.413% | 32.607% |
| steady 44 share.4:00 | 79.810% | 84.751% |
| steady 44 finish | 4:16:53 | 4:13:30 |
| steady 44 player.share | 60.7% (from 208 min) | 59.4% (from 205 min) |
| steady 44 cadence.180+ | 96 s | 104 s |
| steady 44 cadence.max | 5:04 | 4:26 |
| steady 44 catalog.last | 232 of 232 levels; the last at 4:05:23, 86.175% | 232 of 232 levels; the last at 4:05:03, 91.915% |
| steady 44 novelty.median | 3:20 | 4:01 |
| steady 44 novelty.max | 14:21 | 14:12 |
| steady 44 payback.rise | 0-30: 7:13; 30-60: 13:05; 60-90: 19:33; 90-120: 18:32; 120-150: 22:21; 150-180: 43:39; 180-210: 31:12; 210-240: 35:13 | 0-30: 7:13; 30-60: 13:05; 60-90: 19:33; 90-120: 18:14; 120-150: 20:15; 150-180: 49:12; 180-210: 23:55; 210-240: 39:38 |
| steady 44 tool.ahead | brush 3.88x, scraper 1.28x, vac 1.57x, Glazier 1.68x | brush 3.88x, scraper 1.28x, vac 1.57x, Glazier 1.50x |
| steady 44 removal.rising | 5 < 22 < 50 < 79 < 122 < 229 < 294 < 473 < 515 < 588 < 707 < 944 < 1271 < 1487 < 2024 < 2232 < 2521 < **2362** < 3328 < **3109** < 3798 < 4442 < 5008 < 6178 < 6440 /s | 5 < 22 < 50 < 79 < 122 < 229 < 294 < 473 < 515 < 591 < 755 < 924 < 1450 < 1753 < 1906 < 2264 < 2613 < 3027 < 3362 < 3742 < **3449** < 5643 < **5597** < **5510** < 6577 /s |
| steady 44 tickets.pace | 36 by 256:53, one every 6:33; 33 done | 36 by 253:30, one every 6:25; 32 done |
| steady 44 finds.pace | 24 by 256:53, one every 10:42 | 23 by 253:30, one every 11:01 |
| steady 44 loops.15 | longest gap 13:30 | longest gap 10:02 |
| steady 44 loops.45 | longest gap 13:30 | longest gap 14:12 |
| steady 44 stars.share | 160 by 256:53 (71%); 16 perks taken | 150 by 253:30 (66%); 15 perks taken |
| expert 11 share.1:00 | 2.299% | 2.300% |
| expert house finish | 3:20:45 | 3:27:13 |
| expert 11 finish | 3:23:17 | 3:27:17 |
| expert 22 finish | 3:25:04 | 3:18:35 |
| expert 33 finish | 3:16:32 | 3:18:14 |
| expert 44 finish | 3:17:23 | 3:17:26 |
| casual house finish | 6:13:49 | 6:16:40 |
| casual 11 finish | 6:16:23 | 6:12:58 |
| casual 22 finish | 6:12:43 | 6:09:13 |
| casual 33 finish | 6:20:15 | 6:16:37 |
| casual 44 finish | 6:12:22 | 6:14:30 |
| best house finish | 4:08:09 | 4:10:06 |
| best house share.2:00 vs reference | 0.98x | 0.97x |
| best 11 finish | 4:12:39 | 4:10:48 |
| best 11 share.2:00 vs reference | 0.95x | 0.88x |
| best 22 finish | 4:15:07 | 4:17:59 |
| best 22 share.2:00 vs reference | 1.03x | 1.06x |
| best 33 finish | 4:15:00 | 4:18:44 |
| best 33 share.2:00 vs reference | 1.00x | 0.99x |
| best 44 finish | 4:19:33 | 4:19:57 |
| best 44 share.2:00 vs reference | 0.89x | 0.88x |
| cheapest house finish | 4:33:28 | 4:41:39 |
| cheapest house share.2:00 vs reference | 0.81x | 0.78x |
| cheapest 11 finish | 4:38:56 | 4:36:58 |
| cheapest 11 share.2:00 vs reference | 0.73x | 0.70x |
| cheapest 22 finish | 4:36:13 | 4:43:13 |
| cheapest 22 share.2:00 vs reference | 0.81x | 0.82x |
| cheapest 33 finish | 4:37:11 | 4:35:32 |
| cheapest 33 share.2:00 vs reference | 0.81x | 0.80x |
| cheapest 44 finish | 4:37:09 | 4:33:55 |
| random house finish | 4:41:50 | 4:33:59 |
| random house share.2:00 vs reference | 0.79x | 0.76x |
| random 11 finish | 4:46:00 | 4:41:24 |
| random 11 share.2:00 vs reference | 0.62x | 0.59x |
| random 22 finish | 4:38:00 | 4:32:27 |
| random 22 share.2:00 vs reference | 0.81x | 0.82x |
| random 33 finish | 4:37:30 | 4:39:58 |
| random 33 share.2:00 vs reference | 0.74x | 0.73x |
| random 44 finish | 4:31:48 | 4:36:53 |
| saver house finish | 4:27:00 | 4:24:49 |
| saver house share.2:00 vs reference | 0.97x | 0.94x |
| saver 11 finish | 4:15:12 | 4:21:31 |
| saver 11 share.2:00 vs reference | 0.85x | 0.81x |
| saver 22 finish | 4:19:29 | 4:16:45 |
| saver 22 share.2:00 vs reference | 1.04x | 1.11x |
| saver 33 finish | 4:21:51 | 4:26:44 |
| saver 44 finish | 4:21:30 | 4:21:10 |
| rusher house finish | 4:05:43 | 4:24:03 |
| rusher house share.2:00 vs reference | 1.06x | 0.98x |
| rusher 11 finish | 4:15:08 | 4:06:56 |
| rusher 11 share.2:00 vs reference | 1.00x | 0.95x |
| rusher 22 finish | 4:15:48 | 4:17:37 |
| rusher 22 share.2:00 vs reference | 1.13x | 1.18x |
| rusher 33 finish | 4:11:26 | 4:08:09 |
| rusher 33 share.2:00 vs reference | 1.18x | 1.11x |
| rusher 44 finish | 4:17:05 | 4:24:07 |
| rusher 44 share.2:00 vs reference | 0.90x | 0.98x |
| nocrew house finish | 7:09:09 | 7:22:52 |
| nocrew house share.2:00 vs reference | 0.69x | 0.64x |
| nocrew 11 finish | 7:07:01 | 6:39:27 |
| nocrew 11 share.2:00 vs reference | 0.61x | 0.59x |
| nocrew 22 finish | 6:55:08 | 6:39:00 |
| nocrew 22 share.2:00 vs reference | 0.73x | 0.72x |
| nocrew 33 finish | 6:59:07 | 6:52:39 |
| nocrew 33 share.2:00 vs reference | 0.61x | 0.60x |
| nocrew 44 finish | 8:01:18 | 7:32:20 |
| nocrew 44 share.2:00 vs reference | 0.59x | 0.58x |
| manager house share.2:00 vs reference | 0.35x | 0.34x |
| manager 11 share.2:00 vs reference | 0.33x | 0.32x |
| manager 22 share.2:00 vs reference | 0.38x | 0.39x |
| manager 33 share.2:00 vs reference | 0.37x | 0.36x |
| completionist house finish | 4:18:16 | 4:08:16 |
| completionist house share.2:00 vs reference | 1.06x | 1.02x |
| completionist 11 finish | 4:18:34 | 4:08:16 |
| completionist 11 share.2:00 vs reference | 1.00x | 0.93x |
| completionist 22 finish | 4:06:00 | 4:10:13 |
| completionist 22 share.2:00 vs reference | 1.16x | 1.26x |
| completionist 33 finish | 4:12:30 | 4:11:15 |
| completionist 33 share.2:00 vs reference | 1.04x | 1.01x |
| completionist 44 finish | 4:17:07 | 4:10:31 |
| completionist 44 share.2:00 vs reference | 0.90x | 0.99x |
