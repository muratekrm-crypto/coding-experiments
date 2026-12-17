# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Gated bands: **13 missed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv` (with the reason for each), `samples.csv` (one row a minute), `policies.csv` (the matrix against the reference), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.

## Reference player (steady), every seed

| Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|
| first sprinkle plucked within 10 s | 1.3 s | 1.3 s | 1.3 s | 1.3 s | 1.3 s | met |
| first sale within 60 s | 11.1 s | 11.1 s | 11.1 s | 11.1 s | 11.1 s | met |
| first purchase within 2 min | 12.1 s | 12.1 s | 12.1 s | 12.1 s | 12.1 s | met |
| the brush within 5 min | 3:44 | 3:15 | 3:10 | 3:19 | 3:15 | met |
| first tile finished within 6 min | 2:51 | 2:39 | 2:40 | 2:44 | 2:40 | met |
| at least 8 purchases by minute 10 | 20 | 20 | 20 | 21 | 21 | met |
| at least 25 purchases by minute 30 | 50 | 49 | 48 | 50 | 50 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:34 | 19:12 | 18:13 | 14:52 | 18:57 | met |
| zone 2 certificate by about minute 20 (22:00) | 19:01 | 19:31 | 20:07 | 18:25 | 18:11 | met |
| first crew placed between minutes 18 and 30 | 22:00 | 20:52 | 22:32 | 20:24 | 20:16 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.144% | 0.150% | 0.137% | 0.153% | 0.141% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.871% | 0.897% | 0.830% | 0.938% | 0.893% | met |
| share removed at 2:00 between 4% and 10% | 6.509% | 7.500% | 7.159% | 7.816% | 6.719% | met |
| share removed at 3:00 between 18% and 34% | 27.488% | 31.307% | 30.704% | 30.885% | 28.632% | met |
| share removed at 4:00 between 55% and 80% | 71.700% | 75.072% | 77.742% | 77.181% | 74.505% | met |
| the finish (the bell) between 4:15 and 5:00 | 4:25:09 | 4:23:19 | 4:18:50 | 4:20:09 | 4:22:40 | met |
| player's own work at least 40% of all sprinkles removed (crew and small moments included) in every 30-minute window | 55.8% (from 28 min) | 58.2% (from 27 min) | 57.4% (from 26 min) | 58.7% (from 26 min) | 57.2% (from 22 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 34 s | 34 s | 32 s | 32 s | 32 s | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 56 s | 53 s | 55 s | 55 s | 53 s | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 102 s | 107 s | 100 s | 101 s | 95 s | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | 4:03 | 3:57 | 4:00 | 3:32 | 4:12 | not met (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 232 of 232 levels; the last at 4:10:58, 83.555% | 232 of 232 levels; the last at 4:08:57, 84.277% | 232 of 232 levels; the last at 4:05:08, 82.862% | 232 of 232 levels; the last at 4:06:05, 83.085% | 232 of 232 levels; the last at 4:09:34, 84.954% | met |
| something new: median gap 8 minutes or less | 5:14 | 4:44 | 5:03 | 5:24 | 4:17 | met |
| something new: no gap longer than 15 minutes | 20:18 | 14:44 | 20:38 | 15:15 | 15:18 | **MISSED** (open until the M5 exit, D160) |
| a milestone at least every 15 minutes until the countdown (the shortest gap shown beside) | longest 13:54 (15% to 20%, 2:30:52 to 2:44:46); shortest 2:30 (1,000 to 2,000, 0:06:05 to 0:08:35) | longest 12:51 (50% to 60%, 3:30:33 to 3:43:24); shortest 2:25 (1,000 to 2,000, 0:05:52 to 0:08:17) | longest 12:49 (100,000 to 200,000, 0:43:00 to 0:55:49); shortest 2:33 (1,000 to 2,000, 0:05:53 to 0:08:26) | longest 14:47 (15% to 20%, 2:24:45 to 2:39:33); shortest 2:22 (1,000 to 2,000, 0:05:57 to 0:08:19) | longest 12:40 (15% to 20%, 2:29:30 to 2:42:10); shortest 2:19 (1,000 to 2,000, 0:05:54 to 0:08:13) | met |
| no gap under 5 minutes until the countdown where a threshold was chosen for the curve (the brief's own 1-2-5 rungs and tenths may come faster) | shortest 6:37 (1,250,000 to 1,500,000, 1:40:35 to 1:47:12) | shortest 6:35 (1,250,000 to 1,500,000, 1:36:53 to 1:43:28) | shortest 6:26 (1,250,000 to 1,500,000, 1:38:30 to 1:44:56) | shortest 6:38 (40% to 45%, 3:15:09 to 3:21:47) | shortest 6:17 (45% to 50%, 3:26:52 to 3:33:09) | met |
| no payback under 20 s at purchase | 37.4 s | 90.2 s | 98.5 s | 85.4 s | 90.2 s | met |
| median payback a minute or two at the start (first 5 minutes) | 102.9 s | 95.6 s | 104.3 s | 95.6 s | 95.6 s | met |
| median payback rises smoothly by half hour (none more than a fifth below the highest before it), to no more than about 40 minutes (at most 44), on this seed alone (shown: the matrix gates the five seeds pooled, D216) *(reported)* | 0-30: 6:25; 30-60: 16:01; 60-90: 20:29; 90-120: 19:18; 120-150: 26:17; 150-180: 32:48; 180-210: 30:51; 210-240: 36:15 | 0-30: 6:50; 30-60: 14:53; 60-90: 28:02; 90-120: 19:36; 120-150: 25:18; 150-180: 43:53; 180-210: 32:20; 210-240: 49:28 | 0-30: 6:23; 30-60: 10:43; 60-90: 20:24; 90-120: 19:56; 120-150: 30:58; 150-180: 37:38; 180-210: 41:37; 210-240: 42:39 | 0-30: 7:19; 30-60: 15:30; 60-90: 22:27; 90-120: 18:34; 120-150: 33:00; 150-180: 37:45; 180-210: 39:32; 210-240: 28:25 | 0-30: 7:28; 30-60: 13:29; 60-90: 20:51; 90-120: 20:06; 120-150: 33:54; 150-180: 36:38; 180-210: 35:23; 210-240: 33:12 | not met (reported) |
| no level over 3x the median payback of its half hour | 3 of 126: tweezers.speed 3 at 49:21 10.2x, paper.premium 1 at 49:51 13.2x, crew.botSpeed 4 at 191:26 5.4x | 4 of 127: tweezers.speed 3 at 48:50 7.7x, paper.premium 1 at 49:20 8.8x, paper.premium 2 at 50:27 13.2x, crew.botSpeed 4 at 191:12 3.9x | 0 of 124 | 3 of 125: paper.premium 1 at 48:51 19.2x, crew.swarm 4 at 211:50 3.2x, crew.swarm 6 at 229:16 3.1x | 5 of 127: tweezers.speed 3 at 50:15 3.9x, paper.premium 1 at 50:45 15.0x, tweezers.speed 6 at 187:29 8.1x, crew.botSpeed 4 at 192:24 3.4x, crew.swarm 6 at 231:06 3.3x | **MISSED** (open until the M5 exit, D160) |
| levels whose worth is the player's own time (friction, the hookup) are not judged by payback; their card shows the seconds a minute they save (bought; chosen and random-fifth buys; saved at purchase) *(reported)* | 41 bought, 26 chosen, 15 random; saving 0.4 s to 4.4 s a minute, median 1.2 s | 41 bought, 30 chosen, 11 random; saving 0.3 s to 7.3 s a minute, median 1.2 s | 41 bought, 28 chosen, 13 random; saving 0.2 s to 3.8 s a minute, median 1.1 s | 41 bought, 26 chosen, 15 random; saving 0.3 s to 7.3 s a minute, median 1.3 s | 41 bought, 30 chosen, 11 random; saving 0.3 s to 7.3 s a minute, median 1.3 s | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 10 bought: paper.premium 2 at 55:09 (random), tweezers.speed 4 at 64:03 (random), tweezers.multi 1 at 72:08 (random), paper.premium 3 at 74:58 (random), tweezers.multi 2 at 89:42 (random), paper.premium 4 at 123:29 (random), tweezers.speed 5 at 134:24 (random), tweezers.multi 3 at 147:23 (random), tweezers.speed 6 at 161:14 (random), paper.premium 5 at 172:21 (random) | 9 bought: tweezers.speed 4 at 62:37 (random), paper.premium 3 at 72:08 (random), tweezers.multi 1 at 81:29 (random), tweezers.multi 2 at 94:38 (random), paper.premium 4 at 102:54 (random), tweezers.speed 5 at 118:55 (random), tweezers.multi 3 at 158:08 (random), tweezers.speed 6 at 174:29 (random), paper.premium 5 at 178:26 (random) | 12 bought: tweezers.speed 3 at 40:32 (random), paper.premium 1 at 43:28 (random), tweezers.speed 4 at 68:29 (random), paper.premium 2 at 70:14 (random), tweezers.multi 1 at 71:11 (random), paper.premium 3 at 86:42 (random), paper.premium 4 at 98:37 (random), tweezers.speed 5 at 110:14 (random), tweezers.multi 2 at 116:16 (random), tweezers.multi 3 at 168:06 (random), paper.premium 5 at 168:36 (random), tweezers.speed 6 at 168:36 (random) | 11 bought: tweezers.speed 3 at 41:00 (random), paper.premium 2 at 52:33 (random), tweezers.speed 4 at 70:24 (random), tweezers.multi 1 at 114:03 (random), tweezers.speed 5 at 115:08 (random), paper.premium 3 at 115:08 (random), paper.premium 4 at 116:59 (random), tweezers.multi 2 at 117:30 (random), tweezers.multi 3 at 128:24 (random), tweezers.speed 6 at 150:08 (random), paper.premium 5 at 218:06 (random) | 9 bought: tweezers.speed 4 at 82:29 (random), paper.premium 2 at 87:49 (random), tweezers.speed 5 at 96:24 (random), tweezers.multi 1 at 101:17 (random), paper.premium 3 at 101:17 (random), paper.premium 4 at 104:14 (random), tweezers.multi 2 at 122:57 (random), tweezers.multi 3 at 133:39 (random), paper.premium 5 at 172:16 (random) | met |
| a new tool opens about 1.5 times ahead of the tool in use: its work rate as it opens against the old tool's with the levels owned then (the fan: with the Glazier against the Glazier alone), at least 1.35 | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.45x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.45x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x | met |
| never behind it in play: what the new tool takes a second at work in the 5 minutes after the minute it opens in, against the old tool in the 5 before, at least 1 (each at work 30 s or more) | brush 3.06x, scraper 2.38x, vac 1.63x, Glazier 1.49x, fan with the Glazier 1.51x | brush 3.24x, scraper 1.95x, vac 1.54x, Glazier 1.55x, fan with the Glazier 2.28x | brush 3.20x, scraper 1.76x, vac 1.31x, Glazier 1.22x, fan with the Glazier 1.65x | brush 3.72x, scraper 2.27x, vac 1.57x, Glazier 1.53x, fan with the Glazier 1.84x | brush 3.58x, scraper 1.76x, vac 1.82x, Glazier 1.51x, fan with the Glazier 2.02x | met |
| the player's own removal a second of the shift, 5 minutes from two minutes after an opening against the 5 before, at least 1.35 (D36's reading: those minutes hold the shopping, the map and the first trips as well, and chance moves it by a fifth either way) *(reported)* | brush 4.37x, scraper 1.86x, vac 1.72x, Glazier 1.32x, fan with the Glazier 1.07x | brush 3.91x, scraper 1.80x, vac 1.60x, Glazier 1.76x, fan with the Glazier 1.20x | brush 3.75x, scraper 1.54x, vac 1.62x, Glazier 1.39x, fan with the Glazier 1.00x | brush 4.12x, scraper 1.91x, vac 1.70x, Glazier 1.51x, fan with the Glazier 1.48x | brush 3.88x, scraper 1.30x, vac 2.26x, Glazier 1.37x, fan with the Glazier 1.40x | not met (reported) |
| removal rate rises from each ten-minute window to the next until Last Call | 5 < 20 < 51 < 70 < 122 < 188 < 266 < 324 < 454 < 549 < 645 < 714 < 1099 < 1408 < 1738 < **1737** < 2277 < 2724 < 3141 < **2976** < 3438 < 3703 < 4656 < 5235 < 5646 < 7059 /s | 5 < 20 < 54 < 74 < 117 < 200 < 282 < 458 < 488 < 553 < 743 < 932 < 1237 < 1581 < 1760 < 2392 < 2657 < 2837 < 3192 < **3014** < 3397 < 3697 < 4772 < 4842 < 5276 < 6989 /s | 5 < 21 < 46 < 68 < 109 < 186 < 275 < 421 < 511 < 545 < 649 < 914 < 1210 < 1615 < 1946 < 2097 < 2519 < 2942 < 3182 < 3556 < **3516** < 4708 < **4207** < 5461 < 6747 /s | 5 < 25 < 50 < 72 < 127 < 212 < 281 < 459 < **457** < 589 < 742 < 1074 < 1412 < 1558 < 1645 < 1858 < 2661 < 2944 < 3025 < 3663 < **3491** < 3703 < 4703 < 5656 < 6165 /s | 5 < 22 < 47 < 69 < 121 < 204 < 280 < 363 < 470 < **467** < 648 < 823 < 1212 < 1485 < 1671 < 2003 < 2366 < 2737 < 2946 < 3409 < 3482 < 4290 < 4727 < 5164 < 5778 < 6857 /s | **MISSED** (open until the M5 exit, D160) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 265:09, one every 6:46; 40 done | 36 by 263:19, one every 6:40; 40 done | 36 by 258:50, one every 6:35; 40 done | 36 by 260:09, one every 6:35; 40 done | 36 by 262:40, one every 6:41; 40 done | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 23 by 265:09, one every 11:32 | 24 by 263:19, one every 10:58 | 25 by 258:50, one every 10:21 | 22 by 260:09, one every 11:50 | 25 by 262:40, one every 10:30 | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 7:30 | longest gap 11:16 | longest gap 9:14 | longest gap 12:03 | longest gap 8:19 | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 11:20 | longest gap 12:51 | longest gap 11:20 | longest gap 13:19 | longest gap 12:40 | met |
| the reference earns about two thirds to three quarters of a complete run's 228 stars (over the whole run) | 167 by 265:09 (73%); 17 perks taken | 162 by 263:19 (71%); 16 perks taken | 164 by 258:50 (72%); 16 perks taken | 157 by 260:09 (69%); 16 perks taken | 164 by 262:40 (72%); 16 perks taken | met |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) for every level whose worth is income (rate and value levels, and the unlocks of tools and crew) bought with a payback in view, as the catalog card shows one (D198). Levels bought on the random fifth with no payback in view, which the card does not estimate either, are counted and shown (D136). Levels whose worth is the player's own time (friction, the hookup) are not judged by payback: their card shows the seconds a minute they save, and the band shows how many were bought, how they were chosen and what they saved, for the repricing (D198).
- A new tool about 1.5 times ahead (D212) is gated on the tools' rates, the power budget's own unit: the new tool's work rate as it opens against the tool in use with the levels owned then (the fan, a second source, with the Glazier against the Glazier alone), at least 1.35; and in play it is never behind: what the new tool takes a second at work in its first five minutes against the old tool in the five before, at least 1. The player's own removal a second of the shift in those minutes (D36's reading) is shown, not gated: they also hold the shopping, the map, the reading pause and the first trips, and on the same donut another throw of the reference's coin moves it by a fifth either way.
- The removal rate is read in ten-minute windows that end before Last Call begins; a window that falls is shown in bold.
- The payback medians' rise is gated on the five seeds pooled (D216, below); each seed's own reading is shown in the table above and not gated.

## Payback by half hour, every seed and the seeds pooled

The brief's "a median that rises smoothly from a minute or two at the start to no more than about 40 minutes in the last hour", read on the reference's levels whose payback is judged (D198), by half hour of the shift clock. The matrix gates it on the 5 seeds pooled (D216): in each half hour that every seed's run covers in full (D108), the median of all their levels together, none more than a fifth below the highest pooled median before it and none over 44:00 (D207). Each seed's own medians are shown and not gated: one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance. A cell is the median payback and, in brackets, the levels it holds; bold is more than a fifth (20%) below the highest before it in its column, or over the ceiling. Pooled: **met**.

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 6:25 (25) | 6:50 (24) | 6:23 (23) | 7:19 (25) | 7:28 (24) | 6:48 (121) |
| 0:30-1:00 | 16:01 (23) | 14:53 (25) | 10:43 (22) | 15:30 (23) | 13:29 (24) | 13:39 (117) |
| 1:00-1:30 | 20:29 (10) | 28:02 (10) | 20:24 (12) | 22:27 (9) | 20:51 (11) | 20:56 (52) |
| 1:30-2:00 | 19:18 (13) | **19:36 (15)** | 19:56 (13) | 18:34 (16) | 20:06 (13) | 19:30 (70) |
| 2:00-2:30 | 26:17 (12) | 25:18 (12) | 30:58 (13) | 33:00 (11) | 33:54 (12) | 31:34 (60) |
| 2:30-3:00 | 32:48 (12) | 43:53 (9) | 37:38 (10) | 37:45 (10) | 36:38 (10) | 36:54 (51) |
| 3:00-3:30 | 30:51 (8) | **32:20 (12)** | 41:37 (12) | 39:32 (12) | 35:23 (12) | 34:54 (56) |
| 3:30-4:00 | 36:15 (13) | **49:28 (11)** | 42:39 (13) | **28:25 (13)** | 33:12 (12) | 38:53 (62) |

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:44 | 2:51 | 19:01 | 22:00 | 39:46 | 20 / 50 | 0.144% | 0.871% | 27.5% | 4:23:34 | 4:25:09 | 55.8% |
| steady | 11 | 3:15 | 2:39 | 19:31 | 20:52 | 37:31 | 20 / 49 | 0.150% | 0.897% | 31.3% | 4:21:44 | 4:23:19 | 58.2% |
| steady | 22 | 3:10 | 2:40 | 20:07 | 22:32 | 39:11 | 20 / 48 | 0.137% | 0.830% | 30.7% | 4:17:32 | 4:18:50 | 57.4% |
| steady | 33 | 3:19 | 2:44 | 18:25 | 20:24 | 37:14 | 21 / 50 | 0.153% | 0.938% | 30.9% | 4:18:37 | 4:20:09 | 58.7% |
| steady | 44 | 3:15 | 2:40 | 18:11 | 20:16 | 37:22 | 21 / 50 | 0.141% | 0.893% | 28.6% | 4:21:29 | 4:22:40 | 57.2% |
| expert | house | 1:59 | 1:44 | 10:58 | 14:52 | 32:19 | 27 / 59 | 0.305% | 2.233% | 65.2% | 3:25:43 | 3:27:05 | 57.3% |
| expert | 11 | 1:59 | 1:44 | 10:47 | 15:34 | 33:19 | 26 / 56 | 0.284% | 2.300% | 70.1% | 3:21:50 | 3:23:07 | 58.5% |
| expert | 22 | 1:59 | 1:44 | 11:00 | 15:34 | 32:59 | 27 / 57 | 0.295% | 2.362% | 73.6% | 3:19:12 | 3:20:12 | 58.7% |
| expert | 33 | 1:59 | 1:45 | 11:06 | 15:27 | 32:28 | 27 / 59 | 0.308% | 2.255% | 64.7% | 3:25:14 | 3:26:34 | 60.4% |
| expert | 44 | 1:59 | 1:45 | 10:58 | 15:45 | 34:06 | 26 / 57 | 0.273% | 2.146% | 67.3% | 3:21:09 | 3:22:26 | 59.2% |
| casual | house | 11:42 | 4:38 | 40:11 | 42:52 | 57:30 | 12 / 34 | 0.032% | 0.247% | 7.2% | 6:21:05 | 6:23:42 | 37.5% |
| casual | 11 | 11:39 | 4:38 | 38:50 | 41:34 | 56:53 | 12 / 34 | 0.032% | 0.258% | 7.2% | 6:21:00 | 6:23:50 | 43.2% |
| casual | 22 | 11:40 | 4:38 | 39:58 | 42:59 | 57:39 | 12 / 34 | 0.032% | 0.244% | 7.0% | 6:16:34 | 6:20:16 | 44.1% |
| casual | 33 | 11:42 | 4:39 | 38:56 | 41:39 | 56:18 | 12 / 36 | 0.036% | 0.267% | 7.5% | 6:12:27 | 6:15:23 | 39.4% |
| casual | 44 | 11:42 | 4:38 | 40:31 | 43:13 | 57:38 | 12 / 34 | 0.031% | 0.240% | 7.3% | 6:12:20 | 6:15:27 | 36.8% |

## Policy matrix

Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time.

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:23:07 (3:20:12 to 3:27:05) | 0.77x (0.77x to 0.79x) | 17.91% (16.65% to 18.77%) | 2.56x (2.27x to 2.67x) | 0.75x (0.73x to 0.76x) | 0.72x (0.72x to 0.76x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:20:16 (6:15:23 to 6:23:50) | 1.45x (1.43x to 1.47x) | 2.09% (2.06% to 2.18%) | 0.29x (0.28x to 0.32x) | 1.53x (1.53x to 1.55x) | 1.51x (1.46x to 1.52x) | finishes within 6:30 | met |
| Best payback | 4:21:41 (4:18:16 to 4:22:58) | 1.00x (0.98x to 1.01x) | 6.73% (6.47% to 6.91%) | 0.93x (0.86x to 1.05x) | 1.00x (0.98x to 1.01x) | 1.02x (0.98x to 1.04x) | finishes within twice the reference time | met |
| Cheapest first | 4:42:18 (4:38:20 to 4:44:22) | 1.07x (1.06x to 1.10x) | 5.37% (5.10% to 5.48%) | 0.72x (0.70x to 0.81x) | 1.07x (1.04x to 1.07x) | 1.11x (1.07x to 1.12x) | finishes within twice the reference time | met |
| Random purchases | 4:44:19 (4:36:34 to 4:47:22) | 1.09x (1.05x to 1.10x) | 5.28% (4.88% to 5.63%) | 0.73x (0.71x to 0.81x) | 1.08x (1.06x to 1.10x) | 1.11x (1.07x to 1.11x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:24:33 (4:17:57 to 4:27:29) | 1.01x (0.98x to 1.02x) | 6.30% (6.09% to 7.10%) | 0.94x (0.79x to 0.95x) | 1.05x (1.01x to 1.06x) | 1.02x (1.01x to 1.07x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:21:09 (4:17:40 to 4:22:42) | 0.99x (0.98x to 1.01x) | 7.39% (7.06% to 7.97%) | 1.06x (0.95x to 1.18x) | 0.96x (0.93x to 0.98x) | 0.98x (0.95x to 1.02x) | finishes within twice the reference time | met |
| No crew | 7:12:58 (6:58:12 to 7:27:33) | 1.66x (1.59x to 1.73x) | 4.36% (4.06% to 4.73%) | 0.62x (0.58x to 0.63x) | 1.08x (1.07x to 1.10x) | 1.17x (1.15x to 1.19x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 5 cut off at 10:00:00 | - | 2.50% (2.23% to 2.66%) | 0.35x (0.33x to 0.35x) | 1.00x (0.99x to 1.15x) | 1.65x (1.63x to 1.68x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:19:00 (4:15:34 to 4:22:18) | 0.99x (0.97x to 1.01x) | 7.79% (7.32% to 7.87%) | 1.09x (0.98x to 1.17x) | 0.99x (0.97x to 1.00x) | 0.98x (0.96x to 1.01x) | finishes within twice the reference time | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **met on every seed** (house 3:11, 11 3:20, 22 3:33, 33 3:11, 44 3:11).

## Milestone spacing, every player

Until the countdown: the longest gap between milestones (the brief: at most 15 minutes) and, after the slash, the shortest where a threshold was chosen for the curve (at least 5; the brief's own 1-2-5 rungs and tenths may come faster). Gated for the reference (its table above), shown for the other players; bold is out of the band (D199).

| Player | house | 11 | 22 | 33 | 44 |
|---|---|---|---|---|---|
| Steady active (the reference) (gated) | 13:54 / 6:37 | 12:51 / 6:35 | 12:49 / 6:26 | 14:47 / 6:38 | 12:40 / 6:17 |
| Fast expert | 11:27 / **4:36** | 10:45 / **4:42** | 10:35 / **4:53** | 11:28 / **4:35** | 11:11 / **4:36** |
| Casual | **21:03** / 8:55 | **19:37** / 8:50 | **19:42** / 8:36 | **18:52** / 8:47 | **18:52** / 8:43 |
| Best payback | 13:33 / 6:34 | 12:54 / 5:35 | 13:06 / 6:33 | 13:31 / 6:32 | 13:37 / 5:36 |
| Cheapest first | **15:18** / 6:26 | 14:30 / 6:44 | 14:42 / 6:33 | 14:25 / 6:50 | **16:01** / 7:00 |
| Random purchases | 14:46 / 6:42 | **15:16** / 6:09 | 14:55 / 6:59 | 14:12 / 6:40 | **15:13** / 6:53 |
| Saver (hoards for the next tool) | 13:37 / 6:17 | 12:52 / 6:27 | 12:24 / 6:25 | 12:23 / 6:47 | 13:32 / 6:49 |
| Far-zone rusher | 13:36 / 5:53 | 12:24 / 5:49 | 13:36 / 5:14 | 12:37 / 6:20 | 12:28 / 5:45 |
| No crew | **51:48** / 7:07 | **43:13** / 7:43 | **39:49** / 8:08 | **37:22** / 7:10 | **41:50** / 8:10 |
| Crew manager (no hand tools after 1:00) | **61:41** / 13:49 | **65:55** / 8:23 | **67:44** / 11:29 | **69:05** / 7:40 | **63:34** / 15:09 |
| Completionist (every ticket and find) | 12:59 / 6:07 | 14:12 / 6:47 | 14:18 / 6:02 | 13:11 / 5:58 | 12:52 / 6:29 |

## Perks

Every built perk is taken by at least one player of the matrix: a perk nobody takes is filler. **Every built perk was taken.**

| Perk | Stars | Taken by |
|---|---|---|
| colourChain | 15 | Steady active (the reference), Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| earlySweep | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| candyJump | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| nightShift | 12 | Casual, Cheapest first, Random purchases, Completionist (every ticket and find) |
| sweepSpread | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| wideChute | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| glazeSkate | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| crewReports | 9 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) |
| forkCandy | 8 | Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
| stragglerGlow | 7 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) |
| thirdHand | 14 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) |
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

A Second Helping starts from the reference's house shift, with the 17 perks it held at the bell and the 20 things it had seen and read (no first sight on a second shift: D200), on each other seed of the matrix. Each shift is played 4 times on the same donut, with other throws of the reference's coin (draw 0 is the matrix's own run): one draw against one is a lottery, since the reference's bell spreads by minutes from draw to draw. The reference's Second Helping is clearly faster when every one of its draws rings the bell before every draw of its first shift there (by chance once in 70; the brief: "a faster and different run"); the change of the means is shown beside it. The no-crew policy's No Crew Second Helping must ring within twice the reference's first shift there (the brief's band for a player who buys no crew). **Met on every seed.**

| Seed | First shift (reference, 4 draws) | Second Helping (reference, 4 draws) | Mean, first shift | Mean, Second Helping | Change of the means | Fastest first shift less slowest Second Helping | No Crew (no-crew policy) | Twice the first shift |
|---|---|---|---|---|---|---|---|---|
| 11 | 263:19, 262:52, 267:32, 257:22 | 252:10, 248:09, 249:55, 248:53 | 262:46 | 249:47 | -4.9% | 5:12 | 426:50 | 526:38 |
| 22 | 258:50, 259:41, 265:23, 265:55 | 251:17, 251:35, 246:33, 252:26 | 262:27 | 250:28 | -4.6% | 6:24 | 377:27 | 517:40 |
| 33 | 260:09, 266:34, 259:56, 261:56 | 246:55, 248:11, 246:37, 248:33 | 262:09 | 247:34 | -5.6% | 11:23 | 419:35 | 520:19 |
| 44 | 262:40, 261:15, 262:55, 261:25 | 250:48, 245:52, 250:35, 247:07 | 262:04 | 248:35 | -5.1% | 10:28 | 384:23 | 525:21 |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do (theHair, refund; D178). **Every other plaque was earned.** The reference earns 30 of 33 on the house seed.

| Plaque | Runs that earn it | Players | Earliest | Reference, house seed |
|---|---|---|---|---|
| firstPluck | 55 of 55 | 11 of 11 | 0:01 | 0:01 |
| firstPour | 55 of 55 | 11 of 11 | 0:09 | 0:11 |
| firstPurchase | 55 of 55 | 11 of 11 | 0:10 | 0:12 |
| firstTile | 55 of 55 | 11 of 11 | 1:44 | 2:51 |
| brush | 55 of 55 | 11 of 11 | 1:59 | 3:44 |
| scraper | 55 of 55 | 11 of 11 | 32:19 | 39:46 |
| vac | 50 of 55 | 10 of 11 | 51:15 | 75:58 |
| ride | 50 of 55 | 10 of 11 | 90:38 | 129:15 |
| fan | 50 of 55 | 10 of 11 | 167:19 | 229:07 |
| fork | 55 of 55 | 11 of 11 | 37:34 | 46:51 |
| firstInlet | 55 of 55 | 11 of 11 | 12:06 | 19:34 |
| ants | 50 of 55 | 10 of 11 | 14:41 | 21:35 |
| bots | 50 of 55 | 10 of 11 | 59:18 | 82:13 |
| posts | 50 of 55 | 10 of 11 | 85:43 | 112:09 |
| flies | 50 of 55 | 10 of 11 | 134:02 | 179:56 |
| firstZone | 55 of 55 | 11 of 11 | 19:49 | 28:33 |
| halfZones | 55 of 55 | 11 of 11 | 87:27 | 111:49 |
| allZones | 50 of 55 | 10 of 11 | 200:08 | 265:05 |
| firstFind | 55 of 55 | 11 of 11 | 13:01 | 20:30 |
| allFinds | 22 of 55 | 9 of 11 | 201:35 | - |
| theHair | 17 of 55 | 7 of 11 | 171:41 | - |
| firstOrder | 55 of 55 | 11 of 11 | 3:37 | 5:43 |
| allOrders | 43 of 55 | 9 of 11 | 247:36 | 257:25 |
| firstChain | 55 of 55 | 11 of 11 | 24:39 | 40:19 |
| bigChain | 51 of 55 | 11 of 11 | 72:02 | 107:35 |
| firstPerk | 55 of 55 | 11 of 11 | 2:57 | 20:35 |
| refund | 0 of 55 (by choice) | 0 of 11 | - | - |
| shoo | 55 of 55 | 11 of 11 | 9:02 | 14:26 |
| halfway | 50 of 55 | 10 of 11 | 161:56 | 216:38 |
| catalogOut | 40 of 55 | 8 of 11 | 234:44 | 250:58 |
| staffParty | 40 of 55 | 8 of 11 | 235:24 | 251:12 |
| lastCall | 50 of 55 | 10 of 11 | 199:12 | 263:34 |
| bell | 50 of 55 | 10 of 11 | 200:12 | 265:09 |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 0.9 | 0.0 | 0.62 | $0.62 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.000% | 1.6 | 0.0 | 1.20 | $1.82 | tweezers | 40 | 1 | 0 | 0 |
| 3 | 0.001% | 2.1 | 0.0 | 2.33 | $4.16 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.001% | 2.3 | 0.0 | 2.10 | $6.26 | tweezers | 110 | 1 | 0 | 0 |
| 5 | 0.002% | 5.2 | 0.0 | 2.41 | $8.67 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.009% | 6.8 | 0.0 | 5.09 | $34.12 | brush | 260 | 1 | 0 | 0 |
| 15 | 0.021% | 13.2 | 0.0 | 11.73 | $92.78 | brush | 260 | 1 | 0 | 0 |
| 20 | 0.046% | 26.1 | 0.0 | 23.54 | $210 | brush | 800 | 2 | 1 | 0 |
| 25 | 0.085% | 28.7 | 6.0 | 52.66 | $474 | brush | 800 | 2 | 1 | 2 |
| 30 | 0.144% | 42.1 | 13.0 | 120.81 | $1,078 | brush | 1200 | 2 | 2 | 3 |
| 35 | 0.201% | 38.1 | 21.9 | 178.01 | $1,968 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.278% | 37.9 | 35.1 | 256.29 | $3,249 | brush | 1700 | 3 | 2 | 4 |
| 45 | 0.386% | 62.3 | 44.8 | 549.33 | $5,996 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.511% | 72.7 | 52.4 | 542.37 | $8,708 | tweezers | 3605 | 3 | 3 | 5 |
| 55 | 0.662% | 93.4 | 64.6 | 1016.30 | $13,789 | scraper | 5150 | 3 | 4 | 6 |
| 60 | 0.871% | 138.0 | 74.7 | 1439.22 | $20,985 | scraper | 5150 | 3 | 4 | 6 |
| 65 | 1.111% | 175.7 | 76.1 | 3363.22 | $37,802 | scraper | 7210 | 4 | 4 | 6 |
| 70 | 1.379% | 172.6 | 102.6 | 3858.14 | $57,092 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.653% | 169.8 | 110.3 | 5869.93 | $86,442 | scraper | 7210 | 4 | 5 | 7 |
| 80 | 1.998% | 252.8 | 109.2 | 5006.85 | $111,476 | 3 | 10300 | 4 | 5 | 7 |
| 85 | 2.412% | 302.1 | 124.4 | 6539.02 | $144,171 | 3 | 10300 | 4 | 5 | 7 |
| 90 | 2.865% | 313.6 | 160.8 | 25985.65 | $274,100 | 3 | 14420 | 5 | 5 | 8 |
| 95 | 3.343% | 302.8 | 188.6 | 13474.21 | $341,471 | 3 | 14420 | 5 | 5 | 8 |
| 100 | 3.913% | 403.8 | 187.7 | 17653.31 | $429,737 | 3 | 14420 | 5 | 5 | 8 |
| 105 | 4.496% | 406.6 | 203.4 | 25482.36 | $557,149 | 3 | 14420 | 5 | 6 | 8 |
| 110 | 5.144% | 440.3 | 234.3 | 33124.71 | $722,772 | 3 | 14420 | 6 | 6 | 8 |
| 115 | 5.745% | 362.3 | 264.0 | 62352.57 | $1,034,535 | 3 | 14420 | 6 | 7 | 8 |
| 120 | 6.509% | 469.8 | 329.4 | 55558.97 | $1,312,330 | 3 | 14420 | 6 | 7 | 8 |
| 125 | 7.537% | 681.0 | 389.1 | 121931.56 | $1,921,988 | 3 | 14420 | 7 | 8 | 8 |
| 130 | 8.607% | 682.5 | 437.8 | 125252.59 | $2,548,251 | 3 | 14420 | 7 | 8 | 8 |
| 135 | 9.990% | 1006.0 | 433.9 | 175426.54 | $3,425,384 | 4 | 14420 | 7 | 9 | 8 |
| 140 | 11.297% | 826.7 | 541.2 | 268184.38 | $4,766,305 | 4 | 14420 | 7 | 9 | 8 |
| 145 | 12.874% | 1063.1 | 581.1 | 260454.92 | $6,068,580 | 4 | 14420 | 7 | 11 | 8 |
| 150 | 14.617% | 1223.5 | 601.8 | 390985.50 | $8,023,508 | 4 | 14420 | 7 | 11 | 8 |
| 155 | 16.340% | 1211.0 | 585.1 | 353361.14 | $9,790,313 | 4 | 14420 | 7 | 11 | 8 |
| 160 | 17.935% | 995.3 | 670.6 | 501699.20 | $12,298,809 | 4 | 14420 | 8 | 11 | 8 |
| 165 | 20.037% | 1367.2 | 833.5 | 653241.50 | $15,565,017 | 4 | 14420 | 8 | 11 | 8 |
| 170 | 22.284% | 1509.8 | 839.8 | 1125909.77 | $21,194,566 | 4 | 14852 | 8 | 11 | 8 |
| 175 | 24.811% | 1785.0 | 854.1 | 1031738.13 | $26,353,256 | 4 | 14852 | 8 | 11 | 8 |
| 180 | 27.488% | 1895.9 | 899.5 | 1992111.33 | $36,313,813 | 4 | 14852 | 9 | 11 | 8 |
| 185 | 30.422% | 2162.1 | 902.5 | 1911224.36 | $45,869,935 | 4 | 14852 | 9 | 11 | 8 |
| 190 | 33.487% | 2320.0 | 881.9 | 3176751.51 | $61,753,692 | 4 | 14852 | 9 | 11 | 8 |
| 195 | 36.392% | 2077.1 | 956.0 | 2725536.85 | $75,381,377 | 4 | 14852 | 9 | 11 | 8 |
| 200 | 39.171% | 2002.0 | 899.2 | 2570197.87 | $88,232,366 | 4 | 14852 | 10 | 12 | 8 |
| 205 | 42.368% | 2172.5 | 1170.0 | 3258199.37 | $104,523,363 | 4 | 14852 | 10 | 14 | 8 |
| 210 | 45.737% | 2275.0 | 1246.7 | 4147362.86 | $125,260,177 | 4 | 14852 | 10 | 14 | 8 |
| 215 | 49.064% | 2150.0 | 1322.5 | 3801876.77 | $144,269,561 | 4 | 14852 | 10 | 14 | 8 |
| 220 | 52.809% | 2518.3 | 1394.6 | 5822126.14 | $173,380,192 | 4 | 14852 | 10 | 14 | 8 |
| 225 | 57.341% | 3322.1 | 1416.6 | 13203335.49 | $239,396,869 | 4 | 14852 | 10 | 14 | 8 |
| 230 | 61.701% | 3062.0 | 1499.0 | 13552413.45 | $307,158,936 | 4 | 14852 | 10 | 14 | 8 |
| 235 | 66.780% | 3697.9 | 1615.0 | 20771468.09 | $411,016,277 | 4 | 14852 | 10 | 16 | 8 |
| 240 | 71.700% | 3349.7 | 1794.3 | 12109207.02 | $471,562,312 | 4 | 14852 | 10 | 16 | 8 |
| 245 | 77.530% | 4215.8 | 1887.1 | 31962844.14 | $631,376,533 | 4 | 14852 | 10 | 16 | 8 |
| 250 | 82.483% | 3388.1 | 1789.4 | 40686020.54 | $834,806,635 | 4 | 14852 | 10 | 16 | 8 |
| 255 | 89.187% | 5256.6 | 1755.3 | 107399958.62 | $1,371,806,428 | 4 | 14852 | 10 | 16 | 8 |
| 260 | 95.964% | 5303.3 | 1792.8 | 72562581.23 | $1,734,619,334 | 4 | 14852 | 10 | 16 | 8 |
| 265 | 99.993% | 2483.9 | 1729.2 | 62371716.83 | $2,046,477,919 | 3 | 14852 | 10 | 16 | 8 |

## Beats on the house seed (reference player)

- 2:51 first tile finished
- 3:44 tool: pastry brush
- 5:27 system: order tickets (the first from a table)
- 13:33 system: tube inlets
- 14:20 system: the first small moment
- 19:01 zone 2 certified
- 20:30 system: the first find
- 20:35 system: the first perk
- 21:35 crew: ants
- 31:19 zone 3 certified
- 39:46 tool: bench scraper
- 40:19 system: the first popping-candy chain
- 43:45 system: pager
- 46:51 tool: dowsing fork
- 53:56 system: tube travel
- 60:15 zone 4 certified
- 64:50 system: hookup
- 75:58 tool: crumb vac
- 82:13 crew: busbots
- 85:57 zone 5 certified
- 92:14 system: zipline
- 106:45 zone 6 certified
- 112:09 crew: suction posts
- 120:36 zone 7 certified
- 129:15 tool: the Glazier
- 135:05 milestone: 10% of the donut
- 138:37 system: route planner
- 158:55 zone 8 certified
- 164:46 milestone: 20% of the donut
- 177:19 zone 9 certified
- 179:56 crew: trained flies
- 184:20 milestone: 30% of the donut
- 195:22 zone 10 certified
- 201:30 milestone: 40% of the donut
- 210:59 system: the swarm flag
- 216:38 milestone: 50% of the donut
- 227:58 milestone: 60% of the donut
- 229:07 tool: fan remote
- 237:49 milestone: 70% of the donut
- 247:20 milestone: 80% of the donut
- 250:58 system: the catalog bought out opens the Staff Party Fund
- 255:28 milestone: 90% of the donut
- 260:31 milestone: the countdown begins
- 263:34 system: Last Call
- 265:09 the last sprinkle and the bell

Gaps: median 5:14, longest 20:18. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 45 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:51 |
| 0:04:00 | tool.brush | tool | 0:03:44 |
| 0:06:00 | system.tickets | system | 0:05:27 |
| 0:10:00 | system.perks | system | 0:20:35 |
| 0:14:00 | system.finds | system | 0:20:30 |
| 0:17:00 | system.inlets | system | 0:13:33 |
| 0:19:00 | zone.2 | zone | 0:19:01 |
| 0:21:00 | crew.ants | crew | 0:21:35 |
| 0:25:00 | system.moments | system | 0:14:20 |
| 0:38:00 | zone.3 | zone | 0:31:19 |
| 0:39:00 | system.candy | system | 0:40:19 |
| 0:40:00 | tool.scraper | tool | 0:39:46 |
| 0:45:00 | tool.fork | tool | 0:46:51 |
| 0:50:00 | system.pager | system | 0:43:45 |
| 0:55:00 | system.tubePass | system | 0:53:56 |
| 1:01:00 | zone.4 | zone | 1:00:15 |
| 1:10:00 | system.hookup | system | 1:04:50 |
| 1:15:00 | tool.vac | tool | 1:15:58 |
| 1:20:00 | crew.bots | crew | 1:22:13 |
| 1:26:00 | zone.5 | zone | 1:25:57 |
| 1:34:00 | system.zipline | system | 1:32:14 |
| 1:39:00 | zone.6 | zone | 1:46:45 |
| 1:47:00 | crew.posts | crew | 1:52:09 |
| 1:56:00 | zone.7 | zone | 2:00:36 |
| 2:06:00 | tool.ride | tool | 2:09:15 |
| 2:20:00 | system.planner | system | 2:18:37 |
| 2:20:18 | milestone.10 | milestone | 2:15:05 |
| 2:32:00 | zone.8 | zone | 2:38:55 |
| 2:46:00 | zone.9 | zone | 2:57:19 |
| 2:50:42 | milestone.20 | milestone | 2:44:46 |
| 3:00:00 | crew.flies | crew | 2:59:56 |
| 3:09:00 | zone.10 | zone | 3:15:22 |
| 3:11:54 | milestone.30 | milestone | 3:04:20 |
| 3:24:00 | system.flag | system | 3:30:59 |
| 3:29:24 | milestone.40 | milestone | 3:21:30 |
| 3:40:00 | tool.fan | tool | 3:49:07 |
| 3:43:00 | milestone.50 | milestone | 3:36:38 |
| 3:54:12 | milestone.60 | milestone | 3:47:58 |
| 4:04:18 | milestone.70 | milestone | 3:57:49 |
| 4:13:54 | milestone.80 | milestone | 4:07:20 |
| 4:18:18 | system.staffParty | system | 4:10:58 |
| 4:22:24 | milestone.90 | milestone | 4:15:28 |
| 4:27:42 | milestone.countdown | milestone | 4:20:31 |
| 4:29:36 | system.lastCall | system | 4:23:34 |
| 4:30:00 | ending | ending | 4:25:09 |

## Purchases on the house seed (reference player)

Why it was bought: *best*, the best payback on offer; *random*, the reference player's one purchase in five of anything affordable; *gate*, a certificate or a tool unlock it saved up for; *stuck*, the next certificate when no certified zone had work left.

| Time | Item | Kind | Level | Price | Payback (or time saved) at purchase | Why |
|---|---|---|---|---|---|---|
| 0:12 | tweezers.speed | rate | 1 | $0.15 | 0:37 | best |
| 0:45 | carry.apron | friction | 1 | $0.30 | saves 4.0 s a minute | random |
| 1:15 | tweezers.speed | rate | 2 | $0.20 | 1:43 | best |
| 1:15 | carry.funnel | friction | 1 | $0.30 | saves 1.4 s a minute | random |
| 1:15 | tweezers.snap | convenience | 1 | $0.25 | 6:32 | best |
| 1:43 | tweezers.snap | convenience | 2 | $0.30 | 7:09 | best |
| 2:08 | carry.funnel | friction | 2 | $0.80 | saves 1.5 s a minute | random |
| 2:29 | carry.apron | friction | 2 | $0.40 | saves 3.2 s a minute | random |
| 3:44 | brush.unlock | unlock | 1 | $3.00 | 3:17 | gate |
| 3:44 | carry.apron | friction | 3 | $0.50 | saves 2.3 s a minute | best |
| 4:26 | legs.walk | friction | 1 | $0.50 | saves 0.5 s a minute | best |
| 5:09 | carry.funnel | friction | 3 | $2.50 | saves 1.2 s a minute | random |
| 5:51 | paper.raise | value | 1 | $3.00 | 5:46 | random |
| 6:16 | carry.intake | friction | 1 | $2.00 | saves 0.6 s a minute | best |
| 6:51 | carry.apron | friction | 4 | $2.50 | saves 2.3 s a minute | best |
| 7:46 | carry.apron | friction | 5 | $4.00 | saves 1.8 s a minute | random |
| 8:24 | brush.radius | rate | 1 | $3.00 | 6:48 | best |
| 8:56 | brush.radius | rate | 2 | $3.00 | 5:20 | best |
| 9:27 | carry.funnel | friction | 4 | $4.00 | saves 1.2 s a minute | random |
| 9:55 | paper.tileBonus | value | 1 | $3.00 | 5:46 | best |
| 10:27 | brush.radius | rate | 3 | $4.00 | 6:05 | best |
| 10:52 | brush.rate | rate | 1 | $3.00 | 5:47 | best |
| 11:20 | brush.rate | rate | 2 | $3.00 | 6:25 | best |
| 11:40 | brush.rate | rate | 3 | $4.00 | 6:39 | best |
| 12:16 | carry.intake | friction | 2 | $4.00 | saves 0.4 s a minute | random |
| 12:37 | brush.radius | rate | 4 | $5.00 | 4:40 | best |
| 13:00 | brush.rate | rate | 4 | $5.00 | 7:58 | random |
| 13:33 | legs.permits | convenience | 1 | $6.00 | 8:42 | best |
| 14:17 | legs.walk | friction | 2 | $8.00 | saves 0.8 s a minute | random |
| 14:36 | brush.radius | rate | 5 | $10.00 | 9:10 | best |
| 15:08 | carry.tub | friction | 1 | $10.00 | saves 4.4 s a minute | best |
| 15:43 | carry.tub | friction | 2 | $12.00 | saves 3.4 s a minute | best |
| 16:17 | paper.tileBonus | value | 2 | $9.00 | 11:45 | random |
| 16:51 | paper.raise | value | 2 | $15.00 | 5:01 | best |
| 17:26 | brush.rate | rate | 5 | $10.00 | 8:56 | best |
| 19:01 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 19:38 | carry.funnel | friction | 5 | $8.00 | saves 1.8 s a minute | best |
| 19:58 | carry.intake | friction | 3 | $10.00 | saves 0.6 s a minute | best |
| 21:35 | crew.ants | unlock | 1 | $50.00 | 5:57 | gate |
| 22:08 | crew.colonies | rate | 1 | $50.00 | 5:57 | random |
| 22:24 | brush.radius | rate | 6 | $15.00 | 6:29 | best |
| 23:07 | legs.skates | friction | 1 | $40.00 | saves 0.6 s a minute | best |
| 23:49 | carry.intake | friction | 4 | $40.00 | saves 0.4 s a minute | random |
| 24:54 | legs.permits | convenience | 2 | $50.00 | 40:26 | random |
| 25:32 | paper.zoneBonus | value | 1 | $50.00 | 9:40 | best |
| 25:53 | carry.tub | friction | 3 | $50.00 | saves 1.9 s a minute | random |
| 26:50 | paper.raise | value | 3 | $60.00 | 7:53 | best |
| 27:48 | crew.antRate | rate | 1 | $50.00 | 13:30 | best |
| 28:36 | crew.colonies | rate | 2 | $150 | 11:59 | best |
| 29:32 | paper.raise | value | 4 | $150 | 9:50 | best |
| 31:19 | paper.cert | cert | 2 | $400 | gate | gate |
| 32:17 | crew.antRate | rate | 2 | $150 | 13:22 | best |
| 33:13 | crew.antRange | convenience | 1 | $150 | 21:22 | best |
| 34:07 | carry.instant | friction | 1 | $150 | saves 2.4 s a minute | best |
| 34:59 | legs.walk | friction | 3 | $150 | saves 0.5 s a minute | best |
| 35:41 | crew.colonies | rate | 3 | $200 | 10:34 | best |
| 36:27 | legs.skates | friction | 2 | $200 | saves 0.7 s a minute | random |
| 37:20 | crew.antRate | rate | 3 | $250 | 10:54 | best |
| 38:11 | paper.tileBonus | value | 3 | $200 | 17:12 | best |
| 38:59 | carry.tub | friction | 4 | $200 | saves 2.0 s a minute | best |
| 39:46 | scraper.unlock | unlock | 1 | $200 | 7:10 | gate |
| 40:22 | scraper.width | rate | 1 | $200 | 11:01 | best |
| 40:58 | scraper.push | rate | 1 | $200 | 10:37 | best |
| 41:35 | legs.permits | convenience | 3 | $200 | 30:06 | best |
| 42:06 | scraper.push | rate | 2 | $250 | 20:05 | best |
| 42:35 | crew.colonies | rate | 4 | $300 | 9:26 | best |
| 43:10 | carry.tub | friction | 5 | $250 | saves 3.4 s a minute | best |
| 43:45 | carry.hopper | friction | 1 | $250 | saves 3.7 s a minute | best |
| 43:45 | legs.pager | convenience | 1 | $300 | 17:00 | best |
| 43:45 | scraper.width | rate | 2 | $250 | 18:00 | best |
| 44:43 | scraper.push | rate | 3 | $300 | 20:41 | best |
| 45:13 | legs.walk | friction | 4 | $300 | saves 0.9 s a minute | random |
| 45:43 | scraper.width | rate | 3 | $300 | 16:01 | random |
| 46:14 | scraper.width | rate | 4 | $360 | 16:38 | best |
| 46:51 | fork.unlock | convenience | 1 | $400 | 23:01 | best |
| 47:40 | fork.range | convenience | 1 | $430 | 75:42 | best |
| 48:51 | crew.antRate | rate | 4 | $630 | 10:38 | best |
| 49:21 | tweezers.speed | rate | 3 | $200 | 162:47 | best |
| 49:51 | paper.premium | value | 1 | $250 | 212:09 | best |
| 50:22 | carry.hopper | friction | 2 | $530 | saves 1.0 s a minute | best |
| 51:24 | legs.permits | convenience | 4 | $520 | no gain measured | random |
| 51:56 | paper.zoneBonus | value | 2 | $650 | 27:48 | random |
| 52:42 | paper.raise | value | 5 | $840 | 7:44 | best |
| 52:42 | scraper.push | rate | 4 | $620 | 10:09 | best |
| 53:13 | tweezers.snap | convenience | 3 | $520 | no gain measured | random |
| 53:56 | legs.tubePass | convenience | 1 | $620 | 10:25 | best |
| 54:30 | crew.colonies | rate | 5 | $640 | 9:55 | best |
| 55:09 | paper.premium | value | 2 | $520 | no gain measured | random |
| 55:50 | scraper.width | rate | 5 | $630 | 17:09 | best |
| 56:54 | crew.antRange | convenience | 2 | $860 | 18:38 | best |
| 57:36 | paper.tileBonus | value | 4 | $1,100 | 25:41 | best |
| 58:08 | scraper.width | rate | 6 | $1,300 | 32:47 | best |
| 60:15 | paper.cert | cert | 3 | $3,300 | gate | gate |
| 61:18 | fork.needle | convenience | 1 | $2,500 | 70:45 | best |
| 62:04 | legs.skates | friction | 3 | $1,300 | saves 0.5 s a minute | best |
| 62:54 | carry.hopper | friction | 3 | $2,300 | saves 1.4 s a minute | best |
| 64:03 | tweezers.speed | rate | 4 | $2,300 | no gain measured | random |
| 64:50 | carry.hookup | unlock | 1 | $7,000 | saves 2.2 s a minute | gate |
| 65:37 | crew.colonies | rate | 6 | $2,900 | 21:01 | random |
| 66:32 | crew.antRate | rate | 5 | $2,900 | 11:39 | best |
| 67:21 | paper.raise | value | 6 | $3,600 | 6:10 | best |
| 68:14 | paper.tips | value | 1 | $3,900 | 29:47 | random |
| 69:36 | legs.permits | convenience | 5 | $4,700 | 284:42 | best |
| 71:03 | carry.hookupRange | convenience | 1 | $7,200 | 150:48 | best |
| 72:08 | tweezers.multi | rate | 1 | $3,600 | no gain measured | random |
| 73:09 | legs.walk | friction | 5 | $6,000 | saves 1.2 s a minute | best |
| 74:58 | paper.premium | value | 3 | $5,000 | no gain measured | random |
| 75:58 | vac.unlock | unlock | 1 | $14,000 | 19:56 | gate |
| 77:48 | crew.antRange | convenience | 3 | $9,900 | 36:39 | best |
| 79:07 | carry.hopper | friction | 4 | $7,300 | saves 1.8 s a minute | best |
| 82:13 | crew.bots | unlock | 1 | $19,000 | 47:42 | gate |
| 83:57 | paper.tileBonus | value | 5 | $10,000 | 39:54 | random |
| 85:57 | paper.cert | cert | 4 | $19,000 | gate | stuck |
| 85:57 | crew.antRate | rate | 6 | $10,000 | 3:06 | best |
| 85:57 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 87:19 | carry.hookupRange | convenience | 2 | $13,000 | 115:03 | random |
| 87:49 | crew.colonies | rate | 7 | $13,000 | 7:11 | best |
| 87:49 | vac.suction | rate | 1 | $15,000 | 24:28 | random |
| 88:20 | vac.range | convenience | 1 | $15,000 | 43:53 | random |
| 89:08 | carry.hopper | friction | 5 | $13,000 | saves 1.5 s a minute | best |
| 89:42 | tweezers.multi | rate | 2 | $15,000 | no gain measured | random |
| 90:35 | vac.cone | convenience | 1 | $15,000 | 40:48 | best |
| 91:10 | legs.skates | friction | 4 | $13,000 | saves 0.5 s a minute | best |
| 92:14 | legs.zipline | convenience | 1 | $16,000 | 59:42 | best |
| 93:55 | vac.range | convenience | 2 | $20,000 | 52:59 | best |
| 95:13 | vac.cone | convenience | 2 | $20,000 | 57:56 | best |
| 96:51 | crew.antRange | convenience | 4 | $25,000 | 33:31 | best |
| 97:56 | fork.range | convenience | 2 | $25,000 | 164:47 | best |
| 99:33 | vac.suction | rate | 2 | $26,000 | 23:44 | best |
| 101:09 | legs.permits | convenience | 6 | $20,000 | 253:02 | best |
| 101:39 | paper.raise | value | 7 | $30,000 | 17:34 | best |
| 102:22 | crew.fleet | rate | 1 | $26,000 | 29:03 | best |
| 103:32 | paper.tips | value | 2 | $30,000 | 19:18 | best |
| 104:56 | paper.zoneBonus | value | 3 | $30,000 | 30:21 | best |
| 106:45 | paper.cert | cert | 5 | $70,000 | gate | gate |
| 107:53 | crew.fleet | rate | 2 | $30,000 | 30:05 | best |
| 108:48 | vac.range | convenience | 3 | $30,000 | 31:09 | best |
| 109:46 | carry.hookupRange | convenience | 3 | $30,000 | 75:27 | random |
| 110:47 | vac.range | convenience | 4 | $30,000 | 33:57 | best |
| 111:38 | vac.suction | rate | 3 | $34,000 | 20:57 | best |
| 112:09 | crew.posts | unlock | 1 | $100,000 | 54:28 | gate |
| 112:40 | vac.suction | rate | 4 | $40,000 | 6:47 | best |
| 113:11 | vac.cone | convenience | 3 | $30,000 | 13:03 | best |
| 113:51 | vac.suction | rate | 5 | $40,000 | 6:19 | best |
| 115:04 | vac.suction | rate | 6 | $40,000 | 16:52 | best |
| 115:49 | crew.botSpeed | rate | 1 | $40,000 | 18:38 | best |
| 116:31 | crew.botWidth | rate | 1 | $40,000 | 16:49 | best |
| 117:24 | vac.cone | convenience | 4 | $40,000 | 39:50 | best |
| 118:32 | vac.range | convenience | 5 | $50,000 | 36:35 | best |
| 120:36 | paper.cert | cert | 6 | $150,000 | gate | gate |
| 121:41 | crew.fleet | rate | 3 | $80,000 | 26:00 | best |
| 122:52 | crew.postRadius | convenience | 1 | $100,000 | 26:26 | best |
| 123:29 | paper.raise | value | 8 | $150,000 | 19:14 | best |
| 123:29 | paper.premium | value | 4 | $20,000 | no gain measured | random |
| 124:03 | crew.postCount | rate | 1 | $100,000 | 36:52 | best |
| 124:57 | carry.hookupRange | convenience | 4 | $120,000 | 93:15 | best |
| 126:20 | fork.readout | convenience | 1 | $150,000 | 66:26 | best |
| 129:15 | ride.unlock | unlock | 1 | $400,000 | 25:19 | gate |
| 130:34 | legs.permits | convenience | 7 | $80,000 | 299:48 | best |
| 132:17 | crew.antRange | convenience | 5 | $300,000 | 48:36 | best |
| 134:24 | paper.seniority | value | 1 | $400,000 | 18:30 | best |
| 134:24 | tweezers.speed | rate | 5 | $8,000 | no gain measured | random |
| 136:43 | crew.botWidth | rate | 2 | $400,000 | 34:06 | best |
| 138:37 | crew.planner | convenience | 1 | $400,000 | 42:49 | best |
| 139:51 | paper.seniority | value | 2 | $500,000 | 18:23 | best |
| 140:47 | paper.tips | value | 3 | $400,000 | 26:35 | random |
| 142:03 | crew.postCount | rate | 2 | $400,000 | 46:38 | best |
| 143:47 | ride.deck | rate | 1 | $400,000 | 40:18 | best |
| 145:19 | ride.speed | rate | 1 | $400,000 | 37:17 | best |
| 146:39 | carry.rideHopper | friction | 1 | $400,000 | saves 0.9 s a minute | best |
| 147:23 | tweezers.multi | rate | 3 | $400,000 | no gain measured | random |
| 148:51 | carry.rideHopper | friction | 2 | $400,000 | saves 1.0 s a minute | best |
| 149:37 | crew.fleet | rate | 4 | $500,000 | 21:45 | best |
| 150:52 | ride.deck | rate | 2 | $500,000 | 26:45 | best |
| 152:41 | crew.postRadius | convenience | 2 | $500,000 | 31:28 | random |
| 153:22 | ride.speed | rate | 2 | $500,000 | 31:45 | best |
| 155:40 | paper.raise | value | 9 | $600,000 | 18:33 | best |
| 157:22 | crew.botSpeed | rate | 2 | $600,000 | 33:51 | random |
| 158:55 | paper.cert | cert | 7 | $1,200,000 | gate | gate |
| 160:06 | crew.postPull | rate | 1 | $600,000 | 30:45 | random |
| 161:14 | tweezers.speed | rate | 6 | $500,000 | no gain measured | random |
| 162:13 | crew.postPull | rate | 2 | $1,000,000 | 43:18 | best |
| 164:03 | crew.postRadius | convenience | 3 | $1,200,000 | 39:37 | best |
| 166:08 | ride.deck | rate | 3 | $1,200,000 | 55:02 | best |
| 167:34 | crew.postPull | rate | 3 | $1,600,000 | 64:09 | best |
| 169:12 | ride.speed | rate | 3 | $1,800,000 | 44:03 | random |
| 170:25 | paper.seniority | value | 3 | $2,000,000 | 15:14 | best |
| 172:21 | paper.premium | value | 5 | $600,000 | no gain measured | random |
| 172:56 | carry.rideHopper | friction | 3 | $2,000,000 | saves 0.7 s a minute | random |
| 174:49 | crew.botSpeed | rate | 3 | $2,000,000 | 65:16 | best |
| 177:19 | paper.cert | cert | 8 | $4,000,000 | gate | gate |
| 179:56 | crew.flies | unlock | 1 | $6,000,000 | 18:36 | gate |
| 181:38 | fork.range | convenience | 3 | $3,500,000 | 159:39 | best |
| 183:28 | crew.postRadius | convenience | 4 | $4,000,000 | 36:41 | best |
| 185:34 | carry.rideHopper | friction | 4 | $4,000,000 | saves 1.3 s a minute | best |
| 188:10 | paper.raise | value | 10 | $5,000,000 | 26:20 | best |
| 189:52 | paper.seniority | value | 4 | $6,000,000 | 25:32 | best |
| 191:26 | crew.botSpeed | rate | 4 | $6,000,000 | 166:34 | best |
| 195:22 | paper.cert | cert | 9 | $12,000,000 | gate | gate |
| 196:07 | legs.permits | convenience | 8 | $3,500,000 | 168:14 | best |
| 200:10 | crew.postCount | rate | 3 | $8,000,000 | 34:20 | random |
| 202:15 | paper.seniority | value | 5 | $8,000,000 | 20:20 | best |
| 204:48 | paper.raise | value | 11 | $8,000,000 | 27:23 | best |
| 207:31 | crew.swarm | rate | 1 | $8,000,000 | 53:51 | best |
| 209:22 | crew.swarm | rate | 2 | $8,000,000 | 54:05 | best |
| 210:59 | crew.flag | unlock | 1 | $8,000,000 | 44:18 | gate |
| 212:45 | crew.botWidth | rate | 3 | $8,000,000 | 61:34 | best |
| 215:40 | crew.swarm | rate | 3 | $10,000,000 | 73:26 | random |
| 217:38 | carry.hookupRange | convenience | 5 | $10,000,000 | 207:24 | random |
| 218:42 | crew.fleet | rate | 5 | $10,000,000 | 23:57 | best |
| 220:14 | crew.swarm | rate | 4 | $10,000,000 | 32:50 | best |
| 220:56 | crew.swarm | rate | 5 | $12,000,000 | 36:15 | best |
| 221:26 | carry.rideHopper | friction | 5 | $10,000,000 | saves 0.5 s a minute | best |
| 222:34 | crew.postPull | rate | 4 | $12,000,000 | 61:19 | random |
| 223:44 | carry.rideHopper | friction | 6 | $15,000,000 | saves 1.2 s a minute | random |
| 225:20 | paper.seniority | value | 6 | $20,000,000 | 14:40 | best |
| 229:07 | fan.unlock | unlock | 1 | $50,000,000 | 13:19 | gate |
| 230:25 | paper.tips | value | 4 | $30,000,000 | 33:05 | best |
| 232:10 | crew.postCount | rate | 4 | $30,000,000 | 40:18 | best |
| 234:12 | crew.postRadius | convenience | 5 | $30,000,000 | 67:10 | best |
| 235:20 | crew.swarm | rate | 6 | $30,000,000 | 54:53 | best |
| 237:49 | paper.raise | value | 12 | $35,000,000 | 22:58 | best |
| 241:06 | paper.seniority | value | 7 | $40,000,000 | 19:19 | best |
| 243:26 | paper.seniority | value | 8 | $55,000,000 | 26:39 | best |
| 244:37 | paper.seniority | value | 9 | $65,000,000 | 29:37 | best |
| 246:32 | paper.raise | value | 13 | $50,000,000 | 26:12 | best |
| 247:20 | fan.length | rate | 1 | $50,000,000 | 38:26 | random |
| 248:44 | fan.cooldown | rate | 1 | $50,000,000 | 33:28 | best |
| 249:22 | fan.width | rate | 1 | $50,000,000 | 29:35 | random |
| 250:22 | fan.cooldown | rate | 2 | $50,000,000 | 20:34 | best |
| 250:22 | fan.length | rate | 2 | $50,000,000 | 23:26 | best |
| 250:58 | fan.width | rate | 2 | $50,000,000 | 21:20 | best |

Median gap between purchases: 34 s in the first 30 minutes, 64 s after. Median payback of the levels whose worth is income: 20:13.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house first.brush | 3:00 | 3:44 |
| steady house first.tile | 2:32 | 2:51 |
| steady house buys.30 | 49 | 50 |
| steady house first.inlet | 19:22 | 19:34 |
| steady house first.cert2 | 19:27 | 19:01 |
| steady house first.crew | 21:49 | 22:00 |
| steady house share.0:30 | 0.145% | 0.144% |
| steady house share.1:00 | 0.829% | 0.871% |
| steady house share.2:00 | 7.040% | 6.509% |
| steady house share.3:00 | 29.078% | 27.488% |
| steady house share.4:00 | 76.963% | 71.700% |
| steady house finish | 4:19:29 | 4:25:09 |
| steady house player.share | 54.9% (from 29 min) | 55.8% (from 28 min) |
| steady house cadence.0-30 | 32 s | 34 s |
| steady house cadence.30-180 | 52 s | 56 s |
| steady house cadence.180+ | 100 s | 102 s |
| steady house cadence.max | 3:53 | 4:03 |
| steady house catalog.last | 232 of 232 levels; the last at 4:07:32, 85.586% | 232 of 232 levels; the last at 4:10:58, 83.555% |
| steady house novelty.median | 3:44 | 5:14 |
| steady house novelty.max | 13:59 | 20:18 |
| steady house payback.min | 38.2 s | 37.4 s |
| steady house payback.start | 84.0 s | 102.9 s |
| steady house payback.outliers | 0 of 114 | 3 of 126: tweezers.speed 3 at 49:21 10.2x, paper.premium 1 at 49:51 13.2x, crew.botSpeed 4 at 191:26 5.4x |
| steady house payback.unseen | 0 bought | 10 bought: paper.premium 2 at 55:09 (random), tweezers.speed 4 at 64:03 (random), tweezers.multi 1 at 72:08 (random), paper.premium 3 at 74:58 (random), tweezers.multi 2 at 89:42 (random), paper.premium 4 at 123:29 (random), tweezers.speed 5 at 134:24 (random), tweezers.multi 3 at 147:23 (random), tweezers.speed 6 at 161:14 (random), paper.premium 5 at 172:21 (random) |
| steady house tool.ahead | brush 4.72x, scraper 1.69x, vac 1.40x, Glazier 1.21x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x |
| steady house removal.rising | 5 < 20 < 51 < 62 < 127 < 170 < 283 < 369 < 455 < 541 < 698 < 905 < 1163 < 1452 < 1727 < 2057 < 2284 < 2856 < 3021 < 3449 < 3742 < 4164 < 5201 < 5495 < 6614 /s | 5 < 20 < 51 < 70 < 122 < 188 < 266 < 324 < 454 < 549 < 645 < 714 < 1099 < 1408 < 1738 < **1737** < 2277 < 2724 < 3141 < **2976** < 3438 < 3703 < 4656 < 5235 < 5646 < 7059 /s |
| steady house tickets.pace | 36 by 259:29, one every 6:37; 33 done | 36 by 265:09, one every 6:46; 40 done |
| steady house finds.pace | 24 by 259:29, one every 10:49 | 23 by 265:09, one every 11:32 |
| steady house loops.15 | longest gap 13:59 | longest gap 7:30 |
| steady house loops.45 | longest gap 13:59 | longest gap 11:20 |
| steady house stars.share | 160 by 259:29 (71%); 16 perks taken | 167 by 265:09 (73%); 17 perks taken |
| steady 11 first.brush | 3:16 | 3:15 |
| steady 11 first.tile | 2:40 | 2:39 |
| steady 11 buys.30 | 50 | 49 |
| steady 11 first.inlet | 18:51 | 19:12 |
| steady 11 first.cert2 | 19:00 | 19:31 |
| steady 11 first.crew | 21:16 | 20:52 |
| steady 11 share.0:30 | 0.149% | 0.150% |
| steady 11 share.1:00 | 0.914% | 0.897% |
| steady 11 share.2:00 | 7.768% | 7.500% |
| steady 11 share.3:00 | 32.767% | 31.307% |
| steady 11 share.4:00 | 85.777% | 75.072% |
| steady 11 finish | 4:12:33 | 4:23:19 |
| steady 11 player.share | 57.8% (from 25 min) | 58.2% (from 27 min) |
| steady 11 cadence.0-30 | 32 s | 34 s |
| steady 11 cadence.30-180 | 54 s | 53 s |
| steady 11 cadence.180+ | 83 s | 107 s |
| steady 11 cadence.max | 5:18 | 3:57 |
| steady 11 catalog.last | 232 of 232 levels; the last at 4:01:38, 87.548% | 232 of 232 levels; the last at 4:08:57, 84.277% |
| steady 11 novelty.median | 4:03 | 4:44 |
| steady 11 novelty.max | 14:18 | 14:44 |
| steady 11 payback.min | 99.4 s | 90.2 s |
| steady 11 payback.start | 106.0 s | 95.6 s |
| steady 11 payback.outliers | 0 of 114 | 4 of 127: tweezers.speed 3 at 48:50 7.7x, paper.premium 1 at 49:20 8.8x, paper.premium 2 at 50:27 13.2x, crew.botSpeed 4 at 191:12 3.9x |
| steady 11 payback.unseen | 0 bought | 9 bought: tweezers.speed 4 at 62:37 (random), paper.premium 3 at 72:08 (random), tweezers.multi 1 at 81:29 (random), tweezers.multi 2 at 94:38 (random), paper.premium 4 at 102:54 (random), tweezers.speed 5 at 118:55 (random), tweezers.multi 3 at 158:08 (random), tweezers.speed 6 at 174:29 (random), paper.premium 5 at 178:26 (random) |
| steady 11 tool.ahead | brush 3.82x, scraper 1.51x, vac 1.81x, Glazier 1.68x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.45x, fan with the Glazier 1.78x |
| steady 11 removal.rising | 5 < 22 < 52 < 70 < 123 < 207 < 289 < 421 < 556 < 579 < 717 < 1028 < 1233 < 1476 < 1984 < 2546 < **2413** < 3437 < **3075** < 4123 < **3940** < 5561 < **5239** < 5818 < 6533 /s | 5 < 20 < 54 < 74 < 117 < 200 < 282 < 458 < 488 < 553 < 743 < 932 < 1237 < 1581 < 1760 < 2392 < 2657 < 2837 < 3192 < **3014** < 3397 < 3697 < 4772 < 4842 < 5276 < 6989 /s |
| steady 11 tickets.pace | 36 by 252:33, one every 6:23; 33 done | 36 by 263:19, one every 6:40; 40 done |
| steady 11 finds.pace | 25 by 252:33, one every 10:06 | 24 by 263:19, one every 10:58 |
| steady 11 loops.15 | longest gap 8:47 | longest gap 11:16 |
| steady 11 loops.45 | longest gap 14:10 | longest gap 12:51 |
| steady 11 stars.share | 163 by 252:33 (72%); 16 perks taken | 162 by 263:19 (71%); 16 perks taken |
| steady 22 first.brush | 3:11 | 3:10 |
| steady 22 buys.30 | 49 | 48 |
| steady 22 first.inlet | 18:17 | 18:13 |
| steady 22 first.cert2 | 20:08 | 20:07 |
| steady 22 first.crew | 22:34 | 22:32 |
| steady 22 share.0:30 | 0.139% | 0.137% |
| steady 22 share.1:00 | 0.779% | 0.830% |
| steady 22 share.2:00 | 6.200% | 7.159% |
| steady 22 share.3:00 | 28.665% | 30.704% |
| steady 22 share.4:00 | 77.656% | 77.742% |
| steady 22 finish | 4:21:56 | 4:18:50 |
| steady 22 player.share | 57.1% (from 30 min) | 57.4% (from 26 min) |
| steady 22 cadence.0-30 | 34 s | 32 s |
| steady 22 cadence.30-180 | 57 s | 55 s |
| steady 22 cadence.180+ | 110 s | 100 s |
| steady 22 cadence.max | 4:12 | 4:00 |
| steady 22 catalog.last | 232 of 232 levels; the last at 4:11:16, 88.769% | 232 of 232 levels; the last at 4:05:08, 82.862% |
| steady 22 novelty.median | 4:34 | 5:03 |
| steady 22 novelty.max | 12:47 | 20:38 |
| steady 22 payback.min | 108.5 s | 98.5 s |
| steady 22 payback.start | 115.7 s | 104.3 s |
| steady 22 payback.outliers | 0 of 114 | 0 of 124 |
| steady 22 payback.unseen | 0 bought | 12 bought: tweezers.speed 3 at 40:32 (random), paper.premium 1 at 43:28 (random), tweezers.speed 4 at 68:29 (random), paper.premium 2 at 70:14 (random), tweezers.multi 1 at 71:11 (random), paper.premium 3 at 86:42 (random), paper.premium 4 at 98:37 (random), tweezers.speed 5 at 110:14 (random), tweezers.multi 2 at 116:16 (random), tweezers.multi 3 at 168:06 (random), paper.premium 5 at 168:36 (random), tweezers.speed 6 at 168:36 (random) |
| steady 22 tool.ahead | brush 3.79x, scraper 1.61x, vac 1.44x, Glazier 1.48x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.45x, fan with the Glazier 1.78x |
| steady 22 removal.rising | 5 < 21 < 48 < 67 < 111 < 157 < 248 < 341 < 435 < 506 < 636 < 672 < 1096 < 1567 < 1795 < 1967 < 2491 < 2847 < 3328 < **3218** < 4054 < 4317 < 5609 < **5126** < **4695** < 6588 /s | 5 < 21 < 46 < 68 < 109 < 186 < 275 < 421 < 511 < 545 < 649 < 914 < 1210 < 1615 < 1946 < 2097 < 2519 < 2942 < 3182 < 3556 < **3516** < 4708 < **4207** < 5461 < 6747 /s |
| steady 22 tickets.pace | 36 by 261:56, one every 6:35; 34 done | 36 by 258:50, one every 6:35; 40 done |
| steady 22 finds.pace | 25 by 261:56, one every 10:29 | 25 by 258:50, one every 10:21 |
| steady 22 loops.15 | longest gap 8:49 | longest gap 9:14 |
| steady 22 loops.45 | longest gap 13:59 | longest gap 11:20 |
| steady 22 stars.share | 172 by 261:56 (76%); 18 perks taken | 164 by 258:50 (72%); 16 perks taken |
| steady 33 first.brush | 3:18 | 3:19 |
| steady 33 first.tile | 2:43 | 2:44 |
| steady 33 first.inlet | 15:04 | 14:52 |
| steady 33 first.cert2 | 18:27 | 18:25 |
| steady 33 first.crew | 20:21 | 20:24 |
| steady 33 share.0:30 | 0.150% | 0.153% |
| steady 33 share.1:00 | 0.941% | 0.938% |
| steady 33 share.2:00 | 6.988% | 7.816% |
| steady 33 share.3:00 | 28.696% | 30.885% |
| steady 33 share.4:00 | 80.507% | 77.181% |
| steady 33 finish | 4:15:51 | 4:20:09 |
| steady 33 player.share | 58.9% (from 74 min) | 58.7% (from 26 min) |
| steady 33 cadence.0-30 | 31 s | 32 s |
| steady 33 cadence.180+ | 89 s | 101 s |
| steady 33 cadence.max | 4:24 | 3:32 |
| steady 33 catalog.last | 232 of 232 levels; the last at 4:03:13, 85.218% | 232 of 232 levels; the last at 4:06:05, 83.085% |
| steady 33 novelty.median | 4:04 | 5:24 |
| steady 33 novelty.max | 14:09 | 15:15 |
| steady 33 payback.min | 99.4 s | 85.4 s |
| steady 33 payback.start | 103.2 s | 95.6 s |
| steady 33 payback.outliers | 0 of 114 | 3 of 125: paper.premium 1 at 48:51 19.2x, crew.swarm 4 at 211:50 3.2x, crew.swarm 6 at 229:16 3.1x |
| steady 33 payback.unseen | 0 bought | 11 bought: tweezers.speed 3 at 41:00 (random), paper.premium 2 at 52:33 (random), tweezers.speed 4 at 70:24 (random), tweezers.multi 1 at 114:03 (random), tweezers.speed 5 at 115:08 (random), paper.premium 3 at 115:08 (random), paper.premium 4 at 116:59 (random), tweezers.multi 2 at 117:30 (random), tweezers.multi 3 at 128:24 (random), tweezers.speed 6 at 150:08 (random), paper.premium 5 at 218:06 (random) |
| steady 33 tool.ahead | brush 4.07x, scraper 1.72x, vac 1.59x, Glazier 1.96x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x |
| steady 33 removal.rising | 5 < 24 < 49 < 70 < 126 < 218 < 276 < 456 < 483 < **460** < 668 < 823 < 1229 < 1511 < 1539 < 1880 < 2546 < 2662 < 3058 < 3645 < 4173 < 4523 < 5959 < **5770** < 7104 /s | 5 < 25 < 50 < 72 < 127 < 212 < 281 < 459 < **457** < 589 < 742 < 1074 < 1412 < 1558 < 1645 < 1858 < 2661 < 2944 < 3025 < 3663 < **3491** < 3703 < 4703 < 5656 < 6165 /s |
| steady 33 tickets.pace | 36 by 255:51, one every 6:31; 33 done | 36 by 260:09, one every 6:35; 40 done |
| steady 33 finds.pace | 24 by 255:51, one every 10:40 | 22 by 260:09, one every 11:50 |
| steady 33 loops.15 | longest gap 7:25 | longest gap 12:03 |
| steady 33 loops.45 | longest gap 16:10 | longest gap 13:19 |
| steady 33 stars.share | 160 by 255:51 (71%); 16 perks taken | 157 by 260:09 (69%); 16 perks taken |
| steady 44 first.brush | 3:16 | 3:15 |
| steady 44 first.tile | 2:41 | 2:40 |
| steady 44 first.inlet | 18:58 | 18:57 |
| steady 44 first.cert2 | 19:05 | 18:11 |
| steady 44 first.crew | 21:07 | 20:16 |
| steady 44 share.0:30 | 0.146% | 0.141% |
| steady 44 share.1:00 | 0.967% | 0.893% |
| steady 44 share.2:00 | 7.753% | 6.719% |
| steady 44 share.3:00 | 32.607% | 28.632% |
| steady 44 share.4:00 | 84.751% | 74.505% |
| steady 44 finish | 4:13:30 | 4:22:40 |
| steady 44 player.share | 59.4% (from 205 min) | 57.2% (from 22 min) |
| steady 44 cadence.0-30 | 33 s | 32 s |
| steady 44 cadence.30-180 | 52 s | 53 s |
| steady 44 cadence.180+ | 104 s | 95 s |
| steady 44 cadence.max | 4:26 | 4:12 |
| steady 44 catalog.last | 232 of 232 levels; the last at 4:05:03, 91.915% | 232 of 232 levels; the last at 4:09:34, 84.954% |
| steady 44 novelty.median | 4:01 | 4:17 |
| steady 44 novelty.max | 14:12 | 15:18 |
| steady 44 payback.min | 99.4 s | 90.2 s |
| steady 44 payback.start | 106.0 s | 95.6 s |
| steady 44 payback.outliers | 0 of 114 | 5 of 127: tweezers.speed 3 at 50:15 3.9x, paper.premium 1 at 50:45 15.0x, tweezers.speed 6 at 187:29 8.1x, crew.botSpeed 4 at 192:24 3.4x, crew.swarm 6 at 231:06 3.3x |
| steady 44 payback.unseen | 0 bought | 9 bought: tweezers.speed 4 at 82:29 (random), paper.premium 2 at 87:49 (random), tweezers.speed 5 at 96:24 (random), tweezers.multi 1 at 101:17 (random), paper.premium 3 at 101:17 (random), paper.premium 4 at 104:14 (random), tweezers.multi 2 at 122:57 (random), tweezers.multi 3 at 133:39 (random), paper.premium 5 at 172:16 (random) |
| steady 44 tool.ahead | brush 3.88x, scraper 1.28x, vac 1.57x, Glazier 1.50x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x |
| steady 44 removal.rising | 5 < 22 < 50 < 79 < 122 < 229 < 294 < 473 < 515 < 591 < 755 < 924 < 1450 < 1753 < 1906 < 2264 < 2613 < 3027 < 3362 < 3742 < **3449** < 5643 < **5597** < **5510** < 6577 /s | 5 < 22 < 47 < 69 < 121 < 204 < 280 < 363 < 470 < **467** < 648 < 823 < 1212 < 1485 < 1671 < 2003 < 2366 < 2737 < 2946 < 3409 < 3482 < 4290 < 4727 < 5164 < 5778 < 6857 /s |
| steady 44 tickets.pace | 36 by 253:30, one every 6:25; 32 done | 36 by 262:40, one every 6:41; 40 done |
| steady 44 finds.pace | 23 by 253:30, one every 11:01 | 25 by 262:40, one every 10:30 |
| steady 44 loops.15 | longest gap 10:02 | longest gap 8:19 |
| steady 44 loops.45 | longest gap 14:12 | longest gap 12:40 |
| steady 44 stars.share | 150 by 253:30 (66%); 15 perks taken | 164 by 262:40 (72%); 16 perks taken |
| expert house share.0:30 | 0.300% | 0.305% |
| expert house share.1:00 | 2.086% | 2.233% |
| expert 22 share.1:00 | 2.250% | 2.362% |
| expert 33 share.0:30 | 0.303% | 0.308% |
| expert 33 share.1:00 | 2.325% | 2.255% |
| expert 44 share.0:30 | 0.274% | 0.273% |
| expert 44 share.1:00 | 2.179% | 2.146% |
| casual house share.0:30 | 0.031% | 0.032% |
| casual house share.1:00 | 0.258% | 0.247% |
| casual 11 share.0:30 | 0.030% | 0.032% |
| casual 11 share.1:00 | 0.266% | 0.258% |
| casual 22 share.1:00 | 0.246% | 0.244% |
| casual 33 share.1:00 | 0.253% | 0.267% |
| casual 44 share.1:00 | 0.242% | 0.240% |
| expert house finish | 3:27:13 | 3:27:05 |
| expert 11 finish | 3:27:17 | 3:23:07 |
| expert 22 finish | 3:18:35 | 3:20:12 |
| expert 33 finish | 3:18:14 | 3:26:34 |
| expert 44 finish | 3:17:26 | 3:22:26 |
| casual house finish | 6:16:40 | 6:23:42 |
| casual 11 finish | 6:12:58 | 6:23:50 |
| casual 22 finish | 6:09:13 | 6:20:16 |
| casual 33 finish | 6:16:37 | 6:15:23 |
| casual 44 finish | 6:14:30 | 6:15:27 |
| best house finish | 4:10:06 | 4:22:58 |
| best house share.2:00 vs reference | 0.97x | 1.05x |
| best 11 finish | 4:10:48 | 4:22:42 |
| best 11 share.2:00 vs reference | 0.88x | 0.92x |
| best 22 finish | 4:17:59 | 4:20:40 |
| best 22 share.2:00 vs reference | 1.06x | 0.93x |
| best 33 finish | 4:18:44 | 4:21:41 |
| best 33 share.2:00 vs reference | 0.99x | 0.86x |
| best 44 finish | 4:19:57 | 4:18:16 |
| best 44 share.2:00 vs reference | 0.88x | 0.96x |
| cheapest house finish | 4:41:39 | 4:42:31 |
| cheapest house share.2:00 vs reference | 0.78x | 0.81x |
| cheapest 11 finish | 4:36:58 | 4:40:44 |
| cheapest 11 share.2:00 vs reference | 0.70x | 0.72x |
| cheapest 22 finish | 4:43:13 | 4:44:22 |
| cheapest 22 share.2:00 vs reference | 0.82x | 0.71x |
| cheapest 33 finish | 4:35:32 | 4:42:18 |
| cheapest 33 share.2:00 vs reference | 0.80x | 0.70x |
| cheapest 44 finish | 4:33:55 | 4:38:20 |
| cheapest 44 share.2:00 vs reference | 0.71x | 0.80x |
| random house finish | 4:33:59 | 4:42:28 |
| random house share.2:00 vs reference | 0.76x | 0.81x |
| random 11 finish | 4:41:24 | 4:36:34 |
| random 11 share.2:00 vs reference | 0.59x | 0.75x |
| random 22 finish | 4:32:27 | 4:44:19 |
| random 22 share.2:00 vs reference | 0.82x | 0.71x |
| random 33 finish | 4:39:58 | 4:44:27 |
| random 33 share.2:00 vs reference | 0.73x | 0.71x |
| random 44 finish | 4:36:53 | 4:47:22 |
| random 44 share.2:00 vs reference | 0.68x | 0.73x |
| saver house finish | 4:24:49 | 4:27:29 |
| saver 11 finish | 4:21:31 | 4:17:57 |
| saver 11 share.2:00 vs reference | 0.81x | 0.95x |
| saver 22 finish | 4:16:45 | 4:24:33 |
| saver 22 share.2:00 vs reference | 1.11x | 0.88x |
| saver 33 finish | 4:26:44 | 4:22:50 |
| saver 33 share.2:00 vs reference | 0.95x | 0.79x |
| saver 44 finish | 4:21:10 | 4:24:48 |
| saver 44 share.2:00 vs reference | 0.85x | 0.95x |
| rusher house finish | 4:24:03 | 4:20:32 |
| rusher house share.2:00 vs reference | 0.98x | 1.18x |
| rusher 11 finish | 4:06:56 | 4:17:40 |
| rusher 11 share.2:00 vs reference | 0.95x | 1.06x |
| rusher 22 finish | 4:17:37 | 4:21:17 |
| rusher 22 share.2:00 vs reference | 1.18x | 0.99x |
| rusher 33 finish | 4:08:09 | 4:22:42 |
| rusher 33 share.2:00 vs reference | 1.11x | 0.95x |
| rusher 44 finish | 4:24:07 | 4:21:09 |
| rusher 44 share.2:00 vs reference | 0.98x | 1.06x |
| nocrew house finish | 7:22:52 | 7:20:21 |
| nocrew house share.2:00 vs reference | 0.64x | 0.62x |
| nocrew 11 finish | 6:39:27 | 7:12:58 |
| nocrew 11 share.2:00 vs reference | 0.59x | 0.58x |
| nocrew 22 finish | 6:39:00 | 7:27:33 |
| nocrew 22 share.2:00 vs reference | 0.72x | 0.63x |
| nocrew 33 finish | 6:52:39 | 7:11:23 |
| nocrew 44 finish | 7:32:20 | 6:58:12 |
| nocrew 44 share.2:00 vs reference | 0.58x | 0.63x |
| manager house share.2:00 vs reference | 0.34x | 0.35x |
| manager 11 share.2:00 vs reference | 0.32x | 0.35x |
| manager 22 share.2:00 vs reference | 0.39x | 0.35x |
| manager 33 share.2:00 vs reference | 0.36x | 0.34x |
| manager 44 share.2:00 vs reference | 0.29x | 0.33x |
| completionist house finish | 4:08:16 | 4:19:00 |
| completionist house share.2:00 vs reference | 1.02x | 1.13x |
| completionist 11 finish | 4:08:16 | 4:22:17 |
| completionist 11 share.2:00 vs reference | 0.93x | 0.98x |
| completionist 22 finish | 4:10:13 | 4:17:25 |
| completionist 22 share.2:00 vs reference | 1.26x | 1.09x |
| completionist 33 finish | 4:11:15 | 4:22:18 |
| completionist 33 share.2:00 vs reference | 1.01x | 1.00x |
| completionist 44 finish | 4:10:31 | 4:15:34 |
| completionist 44 share.2:00 vs reference | 0.99x | 1.17x |
| steady house milestone.gap | (new) | longest 13:54 (15% to 20%, 2:30:52 to 2:44:46); shortest 2:30 (1,000 to 2,000, 0:06:05 to 0:08:35) |
| steady house milestone.floor | (new) | shortest 6:37 (1,250,000 to 1,500,000, 1:40:35 to 1:47:12) |
| steady house payback.rise.seed | (new) | 0-30: 6:25; 30-60: 16:01; 60-90: 20:29; 90-120: 19:18; 120-150: 26:17; 150-180: 32:48; 180-210: 30:51; 210-240: 36:15 |
| steady house payback.time | (new) | 41 bought, 26 chosen, 15 random; saving 0.4 s to 4.4 s a minute, median 1.2 s |
| steady house tool.ahead.play | (new) | brush 3.06x, scraper 2.38x, vac 1.63x, Glazier 1.49x, fan with the Glazier 1.51x |
| steady house tool.ahead.shift | (new) | brush 4.37x, scraper 1.86x, vac 1.72x, Glazier 1.32x, fan with the Glazier 1.07x |
| steady 11 milestone.gap | (new) | longest 12:51 (50% to 60%, 3:30:33 to 3:43:24); shortest 2:25 (1,000 to 2,000, 0:05:52 to 0:08:17) |
| steady 11 milestone.floor | (new) | shortest 6:35 (1,250,000 to 1,500,000, 1:36:53 to 1:43:28) |
| steady 11 payback.rise.seed | (new) | 0-30: 6:50; 30-60: 14:53; 60-90: 28:02; 90-120: 19:36; 120-150: 25:18; 150-180: 43:53; 180-210: 32:20; 210-240: 49:28 |
| steady 11 payback.time | (new) | 41 bought, 30 chosen, 11 random; saving 0.3 s to 7.3 s a minute, median 1.2 s |
| steady 11 tool.ahead.play | (new) | brush 3.24x, scraper 1.95x, vac 1.54x, Glazier 1.55x, fan with the Glazier 2.28x |
| steady 11 tool.ahead.shift | (new) | brush 3.91x, scraper 1.80x, vac 1.60x, Glazier 1.76x, fan with the Glazier 1.20x |
| steady 22 milestone.gap | (new) | longest 12:49 (100,000 to 200,000, 0:43:00 to 0:55:49); shortest 2:33 (1,000 to 2,000, 0:05:53 to 0:08:26) |
| steady 22 milestone.floor | (new) | shortest 6:26 (1,250,000 to 1,500,000, 1:38:30 to 1:44:56) |
| steady 22 payback.rise.seed | (new) | 0-30: 6:23; 30-60: 10:43; 60-90: 20:24; 90-120: 19:56; 120-150: 30:58; 150-180: 37:38; 180-210: 41:37; 210-240: 42:39 |
| steady 22 payback.time | (new) | 41 bought, 28 chosen, 13 random; saving 0.2 s to 3.8 s a minute, median 1.1 s |
| steady 22 tool.ahead.play | (new) | brush 3.20x, scraper 1.76x, vac 1.31x, Glazier 1.22x, fan with the Glazier 1.65x |
| steady 22 tool.ahead.shift | (new) | brush 3.75x, scraper 1.54x, vac 1.62x, Glazier 1.39x, fan with the Glazier 1.00x |
| steady 33 milestone.gap | (new) | longest 14:47 (15% to 20%, 2:24:45 to 2:39:33); shortest 2:22 (1,000 to 2,000, 0:05:57 to 0:08:19) |
| steady 33 milestone.floor | (new) | shortest 6:38 (40% to 45%, 3:15:09 to 3:21:47) |
| steady 33 payback.rise.seed | (new) | 0-30: 7:19; 30-60: 15:30; 60-90: 22:27; 90-120: 18:34; 120-150: 33:00; 150-180: 37:45; 180-210: 39:32; 210-240: 28:25 |
| steady 33 payback.time | (new) | 41 bought, 26 chosen, 15 random; saving 0.3 s to 7.3 s a minute, median 1.3 s |
| steady 33 tool.ahead.play | (new) | brush 3.72x, scraper 2.27x, vac 1.57x, Glazier 1.53x, fan with the Glazier 1.84x |
| steady 33 tool.ahead.shift | (new) | brush 4.12x, scraper 1.91x, vac 1.70x, Glazier 1.51x, fan with the Glazier 1.48x |
| steady 44 milestone.gap | (new) | longest 12:40 (15% to 20%, 2:29:30 to 2:42:10); shortest 2:19 (1,000 to 2,000, 0:05:54 to 0:08:13) |
| steady 44 milestone.floor | (new) | shortest 6:17 (45% to 50%, 3:26:52 to 3:33:09) |
| steady 44 payback.rise.seed | (new) | 0-30: 7:28; 30-60: 13:29; 60-90: 20:51; 90-120: 20:06; 120-150: 33:54; 150-180: 36:38; 180-210: 35:23; 210-240: 33:12 |
| steady 44 payback.time | (new) | 41 bought, 30 chosen, 11 random; saving 0.3 s to 7.3 s a minute, median 1.3 s |
| steady 44 tool.ahead.play | (new) | brush 3.58x, scraper 1.76x, vac 1.82x, Glazier 1.51x, fan with the Glazier 2.02x |
| steady 44 tool.ahead.shift | (new) | brush 3.88x, scraper 1.30x, vac 2.26x, Glazier 1.37x, fan with the Glazier 1.40x |
| steady pooled payback.rise | (new) | 0-30: 6:48 (121); 30-60: 13:39 (117); 60-90: 20:56 (52); 90-120: 19:30 (70); 120-150: 31:34 (60); 150-180: 36:54 (51); 180-210: 34:54 (56); 210-240: 38:53 (62) |
